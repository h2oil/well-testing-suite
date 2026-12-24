// Release 6.1, lane L4 (docs/V61-PLAN.md section 10, items 4.1 and 4.2): coiled tubing sizes and the hanging check, engine only. The numbers of FIX are
// worked out by hand: 1.5 x 0.125 in, 80 ksi, 10,000 ft vertical, 8.6 ppg inside and outside.
//   A = π·0.125·1.375 = 0.539961; w = 0.2833·12·A = 1.83565; Ai = 1.227185, Ao = 1.767146; wb = w − 0.4472·0.539961 = 1.59418
'use strict';
const WP = 'V61-L4', J = (x) => JSON.parse(JSON.stringify(x));
const REC = { use: 'job', src: 'user', topMd: 0, botMd: 10000, sec: [{ od_in: 1.5, wall_in: 0.125, len_ft: null }], grade: 'CT80', Yp_psi: 80000, collapse_psi: 8000, hostId_in: 2.441, end: 'open', inPpg: 8.6, outPpg: 8.6, pIn_psig: 0, whp_psig: 0, bha_lbf: 0, test: null };
const run = (app, p, o) => app.win.WTS_wp_integrity.ct(Object.assign(J(REC), p), o);
const pct = (assert, a, b, m) => assert.ok(Math.abs(a - b) <= 0.001 * Math.abs(b), m + ': ' + a + ' vs ' + b);
const good = (assert, r) => { assert.ok(r.ok, JSON.stringify(r.errors)); return r; };

module.exports = [
  { name: 'CTE1 sizes: two lists, grades and the properties of 1.5 x 0.125 in; bad sizes refused', wp: WP, run(app, assert) {
    const C = app.win.WTS_ctpipe; assert.strictEqual(C.ODS.length, 10); assert.strictEqual(C.WALLS.length, 15); assert.strictEqual(C.GRADES.CT110, 110000); assert.strictEqual(C.status, 'assumption');
    const p = C.props(1.5, 0.125); pct(assert, p.area_in2, 0.539961, 'A'); pct(assert, p.wt_ppf, 1.8357, 'w'); assert.strictEqual(p.id_in, 1.25); pct(assert, p.inertia_in4, Math.PI / 64 * (5.0625 - 2.44140625), 'I');
    assert.deepStrictEqual([C.props(1.5, 0.75).code, C.props(null, 0.1).code, C.props(1.5, '').code], ['BAD_WALL', 'NO_OD', 'NO_WALL']);
  } },
  { name: 'CTE2 hanging in 8.6 ppg: 15,941.8 lbf; 3,000 psig at the wellhead: balance at 3,325.5 ft, 10,640.4 lbf at the injector; hung: the same force at the hang-off', wp: WP, run(app, assert) {
    const a = good(assert, run(app)); pct(assert, a.sections[0].wb, 1.5942, 'wb'); pct(assert, a.surface.Feff, 15941.8, 'hanging'); pct(assert, a.surface.Fa, 15941.8, 'no pressure'); pct(assert, a.injector_lbf, 15941.8, 'injector'); assert.strictEqual(a.balance_ft, 0); assert.strictEqual(a.verdict, 'ok');
    const b = good(assert, run(app, { whp_psig: 3000, pIn_psig: 3000 })); pct(assert, b.balance_ft, 3325.5, 'balance'); pct(assert, b.injector_lbf, 10640.4, 'injector'); assert.strictEqual(b.verdict, 'ok');
    const h = good(assert, run(app, { use: 'hung' })); assert.strictEqual(h.injector_lbf, null); assert.strictEqual(h.balance_ft, null); pct(assert, h.surface.Fa, 15941.8, 'hung');
    const c = good(assert, run(app, { botMd: 3000, whp_psig: 3000, pIn_psig: 3000 })); assert.ok(c.injector_lbf < 0 && c.balance_ft === null); assert.strictEqual(c.verdict, 'warn', 'pushed in: no pass'); assert.ok(c.warnings.some((w) => /pushed in/.test(w.msg)));
  } },
  { name: 'CTE3 5,000 psig inside only, closed end: 22,077.7 lbf, VME 40,926 psi, pull left 11,150.6 lbf; the end bled off is checked too', wp: WP, run(app, assert) {
    const r = good(assert, run(app, { end: 'closed', pIn_psig: 5000 })); pct(assert, r.surface.Fa, 22077.7, 'Fa'); pct(assert, r.surface.vme, 40926, 'vme'); pct(assert, r.pull.left, 11150.6, 'pull left'); assert.strictEqual(r.pull.md, 0);
    pct(assert, r.checks.tension.sf, 80000 * 0.539961 / 22077.7, 'SF tension'); pct(assert, r.checks.burst.sf, 0.875 * 2 * 80000 * 0.125 / 1.5 / 5000, 'SF burst'); assert.ok(r.bled && r.checks.collapse.sf === null, 'same fluid both sides: no outside excess when bled');
    // 10 ppg outside, 8.6 inside, bled: 0.052·1.4·10,000 = 728 psi at the end
    const b = good(assert, run(app, { end: 'closed', pIn_psig: 5000, outPpg: 10 })); pct(assert, b.checks.collapse.dp, 728, 'collapse load'); assert.strictEqual(b.checks.collapse.state, 'bled'); assert.strictEqual(b.checks.collapse.md, 10000);
    // 10,000 psi inside a 100-ft string: hoop 55,455, radial -10,000; the axial stress at the limit 64,000 is 22,727 + sqrt(64,000² - 0.75·65,455²) = 52,435 psi, below 80,000 / 1.3
    const v = good(assert, run(app, { botMd: 100, end: 'closed', pIn_psig: 10000 })); assert.strictEqual(v.pull.md, 0); pct(assert, v.pull.left, 52435 * 0.539961 - v.surface.Fa, 'von Mises limit'); pct(assert, v.pull.left, 52435 * 0.539961 - (159.418 + 12271.85), 'by hand');
    const w = good(assert, run(app, { botMd: 100, end: 'closed', pIn_psig: 13000 })); assert.strictEqual(w.pull.left, null); assert.strictEqual(w.checks.burst.verdict, 'fail'); assert.strictEqual(w.verdict, 'fail');
  } },
  { name: 'CTE4 collapse without a rating is never a pass; an open end out of balance gives no pass', wp: WP, run(app, assert) {
    const r = good(assert, run(app, { collapse_psi: null })); assert.strictEqual(r.verdict, 'needsRating'); assert.strictEqual(r.governing.kind, 'collapse'); assert.ok(r.warnings.some((w) => /Collapse rating needed/.test(w.msg)));
    assert.strictEqual(run(app, { collapse_psi: null, Yp_psi: 20000, grade: null }).verdict, 'fail', 'a failed check is said first');
    const o = good(assert, run(app, { inPpg: 9.2 })); pct(assert, o.endDp, 312, 'at the end'); assert.strictEqual(o.verdict, 'warn'); assert.strictEqual(run(app, { inPpg: 9.2, end: 'closed' }).verdict, 'ok');
    assert.strictEqual(run(app, { end: 'closed', outPpg: 18, collapse_psi: 4000 }).verdict, 'fail', '4,888 psi against 4,000');
  } },
  { name: 'CTE8 a job string is checked above the stripper too: 11,000 psig inside against the atmosphere, burst SF 1.06; a hung one is not', wp: WP, run(app, assert) {
    const P = { end: 'closed', pIn_psig: 11000, whp_psig: 5000 }, r = good(assert, run(app, P)), b = r.checks.burst;
    pct(assert, b.sf, 11666.67 / 11000, 'SF'); assert.deepStrictEqual([b.verdict, b.state, b.md, r.verdict], ['fail', 'stripper', 0, 'fail']);
    // the force in the wall is the one just below the stripper: 15,941.8 + 11,000·1.227185 - 5,000·1.767146 = 20,605.1 lbf; with p_o = 0 the pressure part is the end cap force
    pct(assert, r.surface.Fa, 20605.1, 'Fa'); const V = app.win.WTS_wp_integrity.vme(20605.1 / 0.539961, 11000, 0, 1.5, 1.25); pct(assert, r.checks.triaxial.vme, V.vme, 'von Mises above the stripper'); assert.strictEqual(r.checks.triaxial.state, 'stripper');
    const h = good(assert, run(app, Object.assign({ use: 'hung' }, P))); pct(assert, h.checks.burst.sf, 11666.67 / 6000, 'hung'); assert.notStrictEqual(h.checks.burst.state, 'stripper');
    assert.strictEqual(good(assert, run(app, { end: 'closed', pIn_psig: 5000 })).checks.burst.state, 'entered', 'no wellhead pressure: the same point');
  } },
  { name: 'CTE9 values outside any sensible range are refused with the reason', wp: WP, run(app, assert) {
    [[{ inPpg: 8600 }, /density inside is out of range/], [{ outPpg: 25.1 }, /density outside is out of range/], [{ pIn_psig: 30001 }, /pressure inside at surface is out of range/], [{ whp_psig: 206843 }, /wellhead pressure is out of range/], [{ grade: null, Yp_psi: 551581 }, /yield strength is out of range/]]
      .forEach(([p, re]) => { const r = run(app, p); assert.ok(!r.ok && r.code === 'REFUSED' && re.test(r.errors.join(' ')), String(re)); });
    assert.ok(run(app, { inPpg: 0, end: 'closed' }).ok, 'gas or air as 0'); assert.ok(run(app, { inPpg: 25, end: 'closed' }).ok);
  } },
  { name: 'CTE5 blanks are named, wrong values refused with the reason, grade and yield asked', wp: WP, run(app, assert) {
    [[{ sec: [{ od_in: 1.5, wall_in: null }] }, 'wall'], [{ Yp_psi: null }, 'yield strength'], [{ botMd: null }, 'end depth'], [{ inPpg: null }, 'fluid density inside'], [{ outPpg: null }, 'fluid density outside'], [{ end: null }, 'end type'], [{ hostId_in: null }, 'smallest bore'], [{ use: 'hung', topMd: null }, 'hang-off depth']]
      .forEach(([p, n]) => { const r = run(app, p); assert.ok(!r.ok && r.code === 'INCOMPLETE' && r.errors[0].indexOf(n) !== -1, n + ': ' + JSON.stringify(r.errors)); });
    [[{ sec: [{ od_in: 1.5, wall_in: 0.75, len_ft: null }] }, /less than half/], [{ use: 'hung', topMd: 10000 }, /below the top/], [{ hostId_in: 1.5 }, /does not pass/], [{ sec: [{ od_in: 1.5, wall_in: 0.125, len_ft: 9990 }] }, /do not add up/], [{ topMd: 500 }, /starts at the wellhead/]]
      .forEach(([p, re]) => { const r = run(app, p); assert.ok(!r.ok && r.code === 'REFUSED' && re.test(r.errors[0]), String(re) + JSON.stringify(r.errors)); });
    assert.match(run(app, {}, { survey: [[0, 0, 0], [9000, 0, 0]] }).errors[0], /last survey station/); assert.strictEqual(run(app, { Yp_psi: 75000 }).code, 'GRADE_YIELD'); assert.ok(run(app, { Yp_psi: 75000, grade: null }).ok);
    assert.match(run(app, {}, { deepest: 9500 }).errors[0], /deepest string/); assert.ok(run(app, {}, { deepest: 10000 }).ok); assert.ok(run(app, {}, { survey: [[0, 0, 0], [12000, 0, 0]], deepest: 9500 }).ok, 'the survey says the depth');
    assert.ok(run(app, { sec: [{ od_in: 1.5, wall_in: 0.125, len_ft: 9999.5 }] }).ok, 'half a foot is no error');
  } },
  { name: 'CTE6 a deviated well counts the vertical depth and bends the pipe; two walls: the force is the sum, continuous over the change', wp: WP, run(app, assert) {
    // 60 degrees from the surface: TVD 5,000, half the weight
    const d = good(assert, run(app, {}, { survey: [[0, 60, 10], [10000, 60, 10]] })); pct(assert, d.surface.Feff, 15941.8 / 2, 'half'); assert.ok(d.incMax > 59 && d.survey);
    const b = good(assert, run(app, {}, { survey: [[0, 0, 0], [1000, 0, 0], [2000, 30, 0], [10000, 30, 0]] })), p = b.pts.find((x) => x.md === 1500); assert.near(p.dls, 3, 0.01);
    const V = app.win.WTS_wp_integrity.vme(p.Fa / 0.539961 + 218.166 * 1.5 * 3, p.pi, p.po, 1.5, 1.25); pct(assert, p.vme, V.vme, 'with bending');
    const two = good(assert, run(app, { sec: [{ od_in: 1.5, wall_in: 0.156, len_ft: 4000 }, { od_in: 1.5, wall_in: 0.125, len_ft: null }] })), A2 = Math.PI * 0.156 * 1.344, wb2 = 0.2833 * 12 * A2 - 0.4472 * A2;
    pct(assert, two.surface.Feff, 6000 * 1.59418 + 4000 * wb2, 'sum'); const q = two.pts.filter((x) => x.md === 4000); assert.strictEqual(q.length, 2); assert.near(q[0].Feff, q[1].Feff, 1e-9);
    pct(assert, good(assert, run(app, { bha_lbf: 500 })).surface.Feff, 16441.8, 'with tools');
  } },
  { name: 'CTE7 stretch 55.47 in; 30 in for 5,000 lbf more pull = 8,099 ft free; longer than the string, deviated, incomplete, two walls', wp: WP, run(app, assert) {
    const T = (F1_lbf, F2_lbf, stretch_in) => ({ test: { F1_lbf, F2_lbf, stretch_in } });
    pct(assert, good(assert, run(app)).stretch_in, 55.47, 'stretch'); assert.strictEqual(run(app).test, null);
    // with 3,000 psig inside and outside the axial strain also takes -3,000·0.4·12·10,000 / 30e6 in = -4.8 in
    pct(assert, run(app, { whp_psig: 3000, pIn_psig: 3000 }).stretch_in, 55.47 - 4.8, 'with pressure');
    const a = run(app, T(16000, 21000, 30)).test; assert.ok(a.ok && !a.short); pct(assert, a.free_ft, 8099, 'free');
    const l = run(app, T(16000, 21000, 40)).test; assert.ok(!l.ok && !('free_ft' in l) && /more than the string/.test(l.text)); assert.match(run(app, T(16000, null, 30)).test.text, /second pull/); assert.ok(!run(app, T(5, 5, 1)).test.ok);
    assert.strictEqual(run(app, T(16000, 21000, 30), { survey: [[0, 0, 0], [2000, 0, 0], [3000, 25, 0], [10000, 25, 0]] }).test.short, true);
    // 0.156 in over the first 4,000 ft: 12·4,000·5,000 / (30e6·0.658677) = 12.146 in, the other 17.854 in on 0.539961 in²: 4,819.8 ft
    pct(assert, run(app, Object.assign({ sec: [{ od_in: 1.5, wall_in: 0.156, len_ft: 4000 }, { od_in: 1.5, wall_in: 0.125, len_ft: null }] }, T(16000, 21000, 30))).test.free_ft, 8819.8, 'two walls');
  } },
];
