// A string inside the tubing in the well engines, without any schematic (docs/WELL-SCHEMATIC-PLAN.md section 19.16 R).
//   IR1  what counts as a string inside the tubing: a joint overlap never does; 100 ft and half of the length; a tapered host; the mark; the piece below
//   IR2  tapered tubings with rows that overlap by 0 to 99 ft and a tailpipe: results and texts are those recorded on release 5.6.8 (commit 978955a), with
//        Circulation hydraulics
//   IR3  Tubing ID in the sensitivity (one, two, three variables), the tornado and the tubing-size study: refused with the reason, on the page as well
//   IR4  the annulus path (Well Performance, worst-case discharge, dynamic kill) runs around the tubing, not around the string inside it
//   IR5  gas lift is refused everywhere; an ESP is refused only where the string reaches the pump
//   IR6  readers of "the tubing": annulus limits, bending in the path plan, the column volume, the bore of the correlation range, heat, the drawing
//   IR8  every other reader takes the flow path by depth: a string hung in the tubing gives the numbers of the same bores written end to end (solve, loading and
//        erosion, shut-in, tuning, lift table, envelope, forecast, all wells, Well Dynamics); a restriction is checked against the bore with the flow
//   IR7  the mark is kept in the well model and in the strings table until the row becomes another pipe
'use strict';

const crypto = require('crypto');
const F = require('./_wellperf-shapes.js');
const D = require('./_welldyn-shapes.js').FIX;
const I52 = require('./_v5x-52-shapes.js');

const WP = 'WSB-INNER', clone = (o) => JSON.parse(JSON.stringify(o));
const plain = (o) => JSON.parse(JSON.stringify(o, (k, v) => (/^(ts|ms|solveMs)$/.test(k) ? undefined : typeof v === 'number' && !isFinite(v) ? String(v) : v)));
// 6.5: the warning NO_MAASP names the new place of the annulus limits; the frozen hashes hold its words of 5.6.8
const sha = (o) => crypto.createHash('sha256').update(JSON.stringify(plain(o)).replace(/Nodal Analysis, Annuli —/g, 'Well Performance ① —')).digest('hex').slice(0, 16);
const run = (j) => { let s, n = 0; do { s = j.step(); n++; } while (!s.done && n < 3000); return plain(j.result()); };
const t = (od, id, a, b, more) => Object.assign({ kind: 'tubing', od, id, wall: (od - id) / 2, rough: 0.0006, topMd: a, botMd: b }, more || {});
const CAS = (bot) => ({ kind: 'casing', od: 9.625, id: 8.681, wall: 0.472, rough: 0.0006, topMd: 0, botMd: bot });
const STEPS = [{ id: 'set', kind: 'set', thp_psig: 0, csg_psig: 0, source: 'user' }, { id: 'inj', kind: 'inject', thp_psig: 3000, csg_psig: 500, fluid_ppg: 9, tht_F: 70, q_bpd: 2000, source: 'user' }];
// 6.6 (E1): what the loads and the string forces have more since then is taken off before the comparison: the flags, the annulus test on the tubing (it also changes the order of the missing ratings), the sections of a step
const before66 = (r) => { const w = plain(r); delete w.flags; if (w.needs) w.needs.sort((x, y) => (x.text < y.text ? -1 : 1)); if (w.cases) w.cases = w.cases.filter((c) => !(c.id === 'test' && /^tubing/.test(c.string))); if (w.steps) w.steps.forEach((s) => { delete s.sections; }); (w.annuli || []).forEach((x) => { delete x.unsure; if (x.limit) { delete x.limit.collapseHead; delete x.limit.burstHead; delete x.limit.innerEmpty; } }); if (w.worst) { delete w.worst.unsure; delete w.worst.open; } return w; };
const codes = (r) => (r.warnings || []).map((w) => w.code);

// the wells of IR2: [strings, packer]
function lapped(ov) { return [t(3.5, 2.992, 0, 5000), t(2.875, 2.441, 5000 - ov, 7950), CAS(8100)]; }
const WELLS = { ov0: lapped(0), 'ov0.4': lapped(0.4), ov1: lapped(1), ov10: lapped(10), ov60: lapped(60), ov99: lapped(99),
  tail: [t(3.5, 2.992, 0, 7600), t(2.375, 1.995, 7600, 7800), CAS(8100)], tailLap: [t(3.5, 2.992, 0, 7600), t(2.375, 1.995, 7580, 7640), CAS(8100)], tailLap50: [t(3.5, 2.992, 0, 7600), t(2.375, 1.995, 7550, 7750), CAS(8100)] };
function record(app, k) {
  const W = app.win, G = W.WTS_wp_integrity, m = clone(F.FIX.oilWell); m.well.strings = clone(WELLS[k]);
  const n = clone(I52.FIXTURE_MODEL); n.well.strings = clone(WELLS[k]); n.integrity.packer.md = 7500; n.integrity.ratings = []; [m, n].forEach((x) => { x.well.midPerfMd = 8000; });
  const M = app.toWin(m), N = app.toWin(n);
  return { well: sha([W.WTS_wp_well.build(M.well, { res: M.res }), W.WTS_wp_system.solve(M)]),
    integ: sha([before66(G.loads(N, { solve: false })), before66(G.stringForces(N, STEPS)), G.annulusTemps(N, STEPS[1]), before66(G.apb(N, [{ kind: 'heat', dT: 60, to_psig: null, stepId: null }], { annuli: [{ name: 'A', fluid: 'custom', alpha: 2.5e-4, c: 3.125e-6 }] })), G.apb.geometry(N, 'A')]),
    kill: sha(['tubing', 'annulus'].map((p) => { const r = plain(W.WTS_wk_dynamic.fromWcd(null, M, p)); return [r.ok, r.errors, r.warnings, r.input]; })),
    vary: sha([run(W.WTS_wp_sens.tornado(M, { vars: [{ key: 'tubingId' }] })), run(W.WTS_wp_system.designFor(M, { tubingId: 200 })).rows.length]) };
}
// base wells with a string inside: a 1.05 in string 300 to 7,700 ft in 2.875 in tubing to 7,950 ft, 9.625 in casing around it
function pair(base, more) {
  const a = clone(base || F.FIX.oilWell); a.well.strings = a.well.strings.filter((s) => s.kind === 'tubing').concat(CAS(a.well.midPerfMd + 100));
  const b = clone(a); b.well.strings.push(t(1.05, 0.824, 300, 7700, more)); return { a, b };
}

module.exports = [
  {
    name: 'IR1 a string inside the tubing shares at least 100 ft and half of its length with tubing it fits into, or carries the mark; a joint overlap never counts',
    wp: WP,
    run(app, assert) {
      const inn = (s) => Array.from(app.win.WTS_wp_well.innerTubing(app.toWin(s))), H = t(3.5, 2.992, 0, 5000);
      [0, 0.4, 0.6, 1, 10, 60, 99, 99.9].forEach((ov) => assert.deepStrictEqual(inn([H, t(2.875, 2.441, 5000 - ov, 9850)]), [], 'taper, overlap ' + ov));
      assert.deepStrictEqual([inn([H, t(2.875, 2.441, 4000, 9850)]), inn([H, t(1.9, 1.61, 4900, 5000)]), inn([H, t(1.9, 1.61, 4900.1, 5000)]), inn([H, t(1.9, 1.61, 4900, 5100)]), inn([H, t(1.9, 1.61, 4900, 5100.1)])], [[], [1], [], [1], []], 'more than 100 ft but less than half; the two limits');
      assert.deepStrictEqual([inn([H, t(1.9, 1.61, 330, 4800)]), inn([t(1.9, 1.61, 0, 4800), H]), inn([H, t(3.068, 2.5, 0, 4800)])], [[1], [0], []], 'a real one, the order of the rows, one that does not fit');
      // three host sections with less than half of the string in each
      const host = [t(5.5, 4.892, 0, 3000), t(4.5, 3.958, 3000, 6000), t(3.5, 2.992, 6000, 9000)];
      assert.deepStrictEqual(inn(host.concat(t(1.9, 1.61, 100, 8900))), [3]); assert.deepStrictEqual(inn(host), []);
      // sections of the host that overlap are counted once: 60 ft shared, not 120
      assert.deepStrictEqual(inn([t(5.5, 4.892, 0, 5000), t(4.5, 3.958, 4940, 5000), t(1.9, 1.61, 4940, 5020)]), []);
      // the mark of the hand-off, for a short string; it means nothing without tubing around it
      assert.deepStrictEqual([inn([H, t(1.9, 1.61, 4972, 4998)]), inn([H, t(1.9, 1.61, 4972, 4998, { inner: true })]), inn([H, t(1.9, 1.61, 5000, 5100, { inner: true })]), inn([H, t(3.5, 2.992, 100, 200, { inner: true })])], [[], [1], [], []]);
      // a tapered inner string with a short last piece; the tubing below it is not one
      assert.deepStrictEqual(inn([H, t(1.9, 1.61, 330, 4900), t(1.66, 1.38, 4900, 4960)]), [1, 2]); assert.deepStrictEqual(inn([H, t(1.9, 1.61, 330, 5000), t(2.875, 2.441, 4999, 9850)]), [1]);
      assert.deepStrictEqual([inn(null), inn([null, {}, t('x', null, 0, 10)]), app.win.WTS_wp_well.tubingEnd(app.toWin([H, t(1.9, 1.61, 330, 5200)])), app.win.WTS_wp_well.tubingEnd([])], [[], [], 5000, null]);
    },
  },
  {
    name: 'IR2 a tapered tubing whose rows overlap, and a tailpipe, give the results and texts of release 5.6.8',
    wp: WP, opts: { hostPatches: ['v53'] },
    run(app, assert) {
      const W = app.win, v = (id) => W.WTS_units.runCanonical(() => app.el(id).value);
      Object.keys(WELLS).forEach((k) => {
        assert.deepStrictEqual(record(app, k), REC[k], k);
        W.WTS_wp_model.write(app.toWin({ strings: WELLS[k], survey: [] })); app.hook.nav('home'); app.flush(20); app.hook.nav('bottomsup'); app.flush(60); app.check('circ_on', true); app.flush(20);
        const q = plain(W.WTS_circUi.take()); app.flush(20); assert.deepStrictEqual([q.strings, q.notes, +v('circ_s1_md'), +v('circ_s2_md'), v('circ_inner')], [2, [], WELLS[k][0].botMd, WELLS[k][1].botMd, ''], k + ': both sections are taken');
      });
    },
  },
  {
    name: 'IR3 the tubing ID is not varied for a well with a string inside the tubing, and every study says so',
    wp: WP,
    run(app, assert) {
      const W = app.win, S = W.WTS_wp_sens, P = pair(), A = app.toWin(P.a), B = app.toWin(P.b), WHY = 'Tubing ID: not varied for a well with a string inside the tubing', row = (M) => plain(S.vars(M)).filter((x) => x.key === 'tubingId')[0];
      assert.deepStrictEqual([row(A).applicable, row(B).applicable, 'Tubing ID: ' + row(B).why], [true, false, WHY]);
      const ID = { key: 'tubingId', values: [1.995, 2.441] }, T = { key: 'thp', values: [100, 150] }, Q = { key: 'psep', values: [50, 60] };
      [[ID], [ID, T], [T, ID], [T, Q, ID]].forEach((l) => { const r = run(S.job(B, app.toWin(l))); assert.deepStrictEqual([r.ok, r.code, r.errors], [false, 'NOT_APPLICABLE', [WHY]], l.map((x) => x.key).join()); });
      assert.ok(run(S.job(A, app.toWin([ID]))).ok); const same = JSON.stringify(P.b.well.strings), c = app.toWin(P.b); assert.strictEqual(S.VARS.tubingId.apply(c, 2.441), WHY + '.'); assert.strictEqual(JSON.stringify(c.well.strings), same, 'no row is changed');
      const t0 = run(S.tornado(A)), t1 = run(S.tornado(B)), keys = (r) => r.bars.map((b) => b.key).sort(); assert.deepStrictEqual(keys(t1), keys(t0).filter((k) => k !== 'tubingId')); assert.ok(keys(t0).includes('tubingId'));
      assert.deepStrictEqual([t0.warnings, t1.warnings.map((w) => [w.code, w.msg])], [[], [['TUBING_INNER', WHY + '.']]]);
      const d = run(W.WTS_wp_system.designFor(B, { tubingId: 100 })); assert.deepStrictEqual([d.ok, d.errors[0]], [false, 'The tubing-size study does not size a string inside the tubing.']);
    },
  },
  {
    name: 'IR4 annulus flow, the annulus worst case and the dynamic kill run between the casing and the tubing; the tubing path says that it is up the inner string',
    wp: WP,
    run(app, assert) {
      const W = app.win, WW = W.WTS_wp_well, P = pair(), segs = (M, path) => plain(WW.build(app.toWin(Object.assign({}, M.well, { path })), { res: M.res })).segments.map((s) => [s.kind, Math.round(s.md0), Math.round(s.md1), +s.id.toFixed(3), s.area ? +s.area.toFixed(3) : null]);
      const at = (l, md) => l.filter((s) => s[1] >= md && s[2] <= md)[0], hand = +(Math.PI / 4 * (8.681 ** 2 - 2.875 ** 2)).toFixed(3);
      const g = segs(P.b, 'annulus'); [100, 5000, 7900].forEach((md) => assert.deepStrictEqual([at(g, md)[0], at(g, md)[3], at(g, md)[4]], ['annulus', 5.806, hand], md + ' ft'));
      const u = segs(P.b, 'tubing'); assert.deepStrictEqual([at(u, 100)[3], at(u, 5000)[3], at(u, 7900)[3]], [2.441, 0.824, 2.441]);
      // the string ends below the tubing: around it is the casing there
      const low = clone(P.b); low.well.strings[low.well.strings.length - 1].botMd = 7990; const gl = segs(low, 'annulus'); assert.deepStrictEqual([at(gl, 7000)[3], at(gl, 7970)[3]], [5.806, +(8.681 - 1.05).toFixed(3)]);
      const qa = (M) => plain(W.WTS_wp_system.solve(app.toWin(Object.assign(clone(M), { well: Object.assign(clone(M.well), { path: 'annulus' }) })))), r0 = qa(P.a), r1 = qa(P.b); assert.strictEqual(r1.ok, r0.ok); assert.ok(r0.ok ? Math.abs(r1.op.q - r0.op.q) < 1e-6 * r0.op.q : r1.code === r0.code, 'the rate of the annulus is that without the string');
      const wn = (M, p) => plain(W.WTS_wp_wcd.model(app.toWin(M), p, {})).notes.map((n) => n.code), K = (M, p) => plain(W.WTS_wk_dynamic.fromWcd(null, app.toWin(M), p));
      assert.deepStrictEqual([wn(P.a, 'tubing'), wn(P.b, 'tubing'), wn(P.b, 'annulus'), wn(P.b, 'openhole')], [[], ['WCD_INNER'], [], ['WCD_NO_HOLE']]);
      const oh = plain(W.WTS_wp_wcd.model(app.toWin(P.b), 'openhole', {})).M.well; assert.deepStrictEqual([oh.path, oh.strings.map((s) => s.kind)], ['tubing', ['casing']]);
      const k0 = K(P.a, 'annulus'), k1 = K(P.b, 'annulus'); assert.ok(k0.ok && k1.ok, JSON.stringify(k1.errors)); const area = (k) => k.input.path.segments.filter((s) => s.kind === 'annulus').map((s) => s.area); area(k1).forEach((x) => assert.ok(Math.abs(x - area(k0)[0]) < 1e-9, 'the blowout path is that of the tubing'));
      assert.ok(k1.input.inj.segments.some((s) => s.id === 0.824), 'the kill goes down the inner string'); assert.deepStrictEqual([codes(k0), codes(k1), codes(K(P.b, 'tubing')), codes(K(P.b, 'openhole'))], [['NO_WCD_RUN'], ['INNER_STRING', 'NO_WCD_RUN'], ['INNER_STRING', 'NO_WCD_RUN'], ['NO_WCD_RUN']]);
    },
  },
  {
    name: 'IR5 gas lift is refused with a string inside the tubing; an ESP only when the string reaches the pump',
    wp: WP,
    run(app, assert) {
      const W = app.win, SY = W.WTS_wp_system, P = pair(), gl = (M, q) => app.toWin(Object.assign(clone(M), { lift: { type: 'gaslift', gl: { pinj_psig: 1000, qinj_Mscfd: q } } })), TX = /^Gas lift is not worked out with a string inside the tubing: /;
      [500, 0].forEach((q) => { const r = plain(SY.solve(gl(P.b, q))); assert.strictEqual(r.code, 'GL_INNER', 'q ' + q); assert.ok(TX.test(r.errors[0])); assert.notStrictEqual(plain(SY.solve(gl(P.a, q))).code, 'GL_INNER'); });
      const ck = (M) => plain(W.WTS_wp_check(M)).items.filter((x) => /_INNER$/.test(x.code)).map((x) => x.code); assert.deepStrictEqual([ck(gl(P.a, 500)), ck(gl(P.b, 500)), ck(app.toWin(P.b))], [[], ['GL_INNER'], []]);
      assert.strictEqual(run(W.WTS_wp_gl.glpc(gl(P.b, 500))).code, 'GL_INNER'); const ds = run(W.WTS_wp_gl.design(gl(P.b, 500), null)); assert.strictEqual(ds.code, 'GL_INNER'); assert.ok(TX.test(ds.errors[0]));
      const wd = clone(D.gasLift); wd.well.strings.push(t(1.05, 0.824, 300, 5000)); const cr = plain(W.WTS_wd_engine.create(app.toWin(wd), {})); assert.strictEqual(cr.ok, false); assert.ok(TX.test(cr.errors[0]), JSON.stringify(cr.errors));
      // the pump: default depth = the end of the tubing, not of the string inside it
      const e = (bot, md) => { const m = clone(D.esp); m.lift.esp.pumpMd = md; m.well.strings.push(t(1.66, 1.38, 100, bot)); return app.toWin(m); }, base = plain(SY.solve(app.toWin(clone(D.esp))));
      const r1 = plain(SY.solve(e(7000, 7500))); assert.ok(base.ok && r1.ok, JSON.stringify(r1.errors)); assert.ok(r1.op.q < base.op.q, 'less through the smaller bore');
      [[7600, 7500], [7990, null]].forEach(([b, md]) => { const r = plain(SY.solve(e(b, md))); assert.strictEqual(r.code, 'ESP_INNER', b + ' / ' + md); assert.ok(/reaches the pump depth/.test(r.errors[0])); assert.deepStrictEqual(ck(e(b, md)), ['ESP_INNER']); });
      const m = e(7000, null), pr = W.WTS_wp_esp.prepare(m, W.WTS_wp_well.build(m.well, { res: m.res })); assert.deepStrictEqual([pr.ok, pr.md], [true, 7950]);
    },
  },
  {
    name: 'IR6 annulus limits, the bending OD, the column, the correlation range, the heat transfer and the drawing take the right pipe',
    wp: WP,
    run(app, assert) {
      const W = app.win, WW = W.WTS_wp_well, P = pair(), K = W.WTS_tubulars.capacity(1);
      // limits: an inner string from the surface is not the inside of annulus A
      const n0 = clone(I52.FIXTURE_MODEL), n1 = clone(n0); n1.well.strings.push(t(1.05, 0.824, 0, 6000)); const lim = (M) => { const r = plain(W.WTS_wp_integrity.compute(app.toWin(M), {})); return r.annuli; };
      [n0, n1].forEach((m) => { m.integrity = { annuli: [{ name: 'A', ann_ppg: 9 }, { name: 'B', ann_ppg: 9 }], ratings: m.well.strings.map((x, i) => ({ str: i, grade: 'L80', Yp_psi: 80000, burst_psi: null, collapse_psi: 5000 + 1000 * i, source: 'user' })) }; }); assert.ok(lim(n0)[0].limits.length >= 2, JSON.stringify(lim(n0))); assert.deepStrictEqual(lim(n1), lim(n0));
      const b = (M) => plain(W.WTS_wp_plan.bendingAt(app.toWin(M), 4000)); const deep = clone(P.b); deep.well.strings[deep.well.strings.length - 1].botMd = 7990; assert.deepStrictEqual(b(deep), b(P.a));
      const Wb = WW.build(app.toWin(P.b.well), { res: P.b.res }), hand = K * (2.441 ** 2 * (300 + 250) + 0.824 ** 2 * 7400 + 8.681 ** 2 * 50); assert.ok(Math.abs(Wb.column.Vw - hand) < 0.02, Wb.column.Vw + ' by hand ' + hand);
      assert.deepStrictEqual([Wb.nodes.tubingEndMd, 'tubingEndMd' in WW.build(app.toWin(P.a.well), { res: P.a.res }).nodes], [7950, false]);
      const dr = plain(WW.schematic(Wb, null)).strings.map((s) => [s.od, s.inFlow]); assert.ok(dr.some((x) => x[0] === 1.05 && x[1]) && dr.some((x) => x[0] === 2.875 && x[1]));
      const full = clone(P.b); Object.assign(full.well.strings[full.well.strings.length - 1], { topMd: 0, botMd: 7990 }); assert.deepStrictEqual(plain(WW.schematic(WW.build(app.toWin(full.well), { res: full.res }), null)).strings.filter((s) => s.kind === 'tubing').map((s) => [s.od, s.inFlow]).sort(), [[1.05, true], [2.875, false]], 'the tubing around a string over its whole length carries nothing');
      const hot = (M) => { const m = clone(M); m.well.heat = Object.assign({}, m.well.heat, { mode: 'relax' }); return plain(W.WTS_wp_system.solve(app.toWin(m))); }, h0 = hot(P.a), h1 = hot(P.b);
      assert.ok(h0.ok && h1.ok); assert.deepStrictEqual([codes(h0).includes('INNER_HEAT'), codes(h1).filter((c) => c === 'INNER_HEAT').length, codes(plain(W.WTS_wp_system.solve(app.toWin(P.b)))).includes('INNER_HEAT')], [false, 1, false]);
      const rti = (0.824 * 7400 + 2.441 * 550) / 7950 / 24; assert.ok(Math.abs(plain(WW.relax(WW.build(app.toWin(P.b.well), { res: P.b.res }), W.WTS_wp_fluid.build(app.toWin(P.b.fluid), { T_F: P.b.res.T_F }), 200)).r_ti - rti) < 1e-6);
      const big = clone(full); big.well.strings[0].id = 6.2; big.well.strings[0].od = 7; big.system.corr = { well: 'hb' }; const REG = W.WTS_flowline_corr.hb, val = (M) => plain(W.WTS_wp_check(app.toWin(M))).validity.filter((v) => v.corr === 'hb')[0].msg;
      if (REG.range && REG.range.dMaxIn && REG.range.dMaxIn < 6.2) assert.ok(!/tubing ID/.test(val(big)), 'the range is that of the bore with the flow: ' + val(big));
    },
  },
  {
    name: 'IR7 the mark of a string inside the tubing stays in the well model and in the strings table until the row is another pipe',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model; app.hook.nav('wellperf'); app.flush(50); app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(100);
      const s0 = plain(Mm.read().well.strings); assert.ok(s0.every((s) => !('inner' in s)), 'no new field without a mark'); const tb = s0.filter((s) => s.kind === 'tubing')[0], bot = tb.botMd;
      assert.ok(Mm.write(app.toWin({ strings: s0.concat(t(1.05, 0.824, bot - 30, bot - 2, { inner: true }), t(1.05, 0.824, bot, bot + 10, { inner: 'yes' })) })).ok); app.flush(50);
      const now = () => plain(Mm.read().well.strings).map((s) => s.inner === true), n = s0.length; assert.deepStrictEqual(now().slice(n), [true, false]); assert.deepStrictEqual(Array.from(W.WTS_wp_well.innerTubing(Mm.read().well.strings)), [n]);
      app.hook.nav('home'); app.flush(20); app.hook.nav('wellperf'); app.flush(50); const cell = (i, c) => app.win.document.getElementById('wp_tbl_strings').querySelectorAll('tbody tr')[i].querySelector('[data-c="' + c + '"]');
      const set = (i, c, v) => { const e = cell(i, c); e.value = String(v); app.fire(e, 'input'); app.fire(e, 'change'); app.flush(400); };
      set(n, 'topMd', bot - 40); assert.strictEqual(plain(Mm.read().well.strings)[n].topMd, bot - 40); assert.strictEqual(now()[n], true, 'another depth'); set(n, 'od', 1.315); assert.strictEqual(now()[n], false, 'another pipe');
    },
  },
  {
    name: 'IR8 loading, erosion, shut-in, tuning, lift table, envelope, forecast, all wells and Well Dynamics give the numbers of the same bores end to end',
    wp: WP, timeoutMs: 120000,
    run(app, assert) {
      const W = app.win, SY = W.WTS_wp_system, near = (a, b, at) => {       // the same tree, numbers to 1e-9; labels and row numbers of the strings may differ
        if (typeof a === 'number' && typeof b === 'number') { assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)), at + ': ' + a + ' / ' + b); return; }
        if (a && b && typeof a === 'object' && typeof b === 'object') { assert.deepStrictEqual(Object.keys(a), Object.keys(b), at); Object.keys(a).forEach((k) => { if (!/^(idx|label|strings|warnings|evals)$/.test(k)) near(a[k], b[k], at + '.' + k); }); return; }
        assert.strictEqual(a, b, at);
      };
      [['oilWell', 300, 7700], ['gasWell', 400, 9000]].forEach(([w, top, bot]) => {
        const oil = w === 'oilWell', P = pair(F.FIX[w]), hung = clone(P.a), flat = clone(P.a), tub = P.a.well.strings.filter((s) => s.kind === 'tubing').sort((x, y) => x.topMd - y.topMd), cas = P.a.well.strings.filter((s) => s.kind !== 'tubing');
        hung.well.strings.push(t(1.9, 1.61, top, bot));
        flat.well.strings = [].concat(...tub.map((s) => [[s.topMd, Math.min(s.botMd, top)], [Math.max(s.topMd, bot), s.botMd]].filter(([a, b]) => b > a).map(([a, b]) => Object.assign(clone(s), { topMd: a, botMd: b }))), tub.map((s) => [Math.max(s.topMd, top), Math.min(s.botMd, bot)]).filter(([a, b]) => b > a).map(([a, b]) => t(1.9, 1.61, a, b)), cas);       // cut at the joints of the tubing: the same steps
        const A = app.toWin(hung), B = app.toWin(flat), INN = (M) => Array.from(W.WTS_wp_well.innerTubing(M.well.strings)).length; assert.deepStrictEqual([INN(A), INN(B)], [1, 0], w);
        const both = (n, f, pick) => { const a = plain(f(A)), b = plain(f(B)); assert.ok(a.ok !== false, w + ' ' + n + ' ' + JSON.stringify(a.errors || a.code)); near(pick ? pick(a) : a, pick ? pick(b) : b, w + ' ' + n); return a; };
        const r = both('solve', (M) => SY.solve(M), (x) => [x.op, x.rates, x.qs, x.traverse.profile.map((y) => [y.md, y.p, y.vm, y.hl]), x.loading && [x.loading.margin, x.loading.qc, x.loading.md], x.erosion]);
        assert.ok(r.op.q < plain(SY.solve(app.toWin(P.a))).op.q * 0.999, w + ': the string changes the rate, so the comparison sees it');
        both('shut-in', (M) => SY.shutIn(M));
        const test = Object.assign(clone(F.FIX.test1), oil ? { q_o: r.rates.qo * 0.8, q_w: r.rates.qw * 0.8, q_g: r.rates.qg * 0.8 } : { q_o: 100, q_w: 100, q_g: r.op.q * 0.8, thp_psig: 800 });
        both('tuning', (M) => W.WTS_wp_match.tune(M, app.toWin([test]), 'bb', { scan: false, profiles: false }), (x) => [x.mult, x.rows]);
        both('lift table', (M) => W.WTS_wp_export.liftTable(M, app.toWin(oil ? { flo: { type: 'OIL', values: [200, 500] }, thp: [150, 300], wfr: { type: 'WCT', values: [0.3] }, gfr: { type: 'GOR', values: [0.6] }, alq: { type: '', values: [0] } }
          : { flo: { type: 'GAS', values: [2000, 4000] }, thp: [500, 800], wfr: { type: 'WGR', values: [0.005] }, gfr: { type: 'OGR', values: [0] }, alq: { type: '', values: [0] } })), (x) => [x.status, x.bhp]);
        both('envelope', (M) => run(W.WTS_wp_envelope.job(M)), (x) => [x.window, x.curve.map((y) => [y.q, y.thp, y.pwf])]);
        both('forecast', (M) => run(W.WTS_wp_forecast.job(M, app.toWin({ mode: 'steps', steps: [hung.res.pr, hung.res.pr * 0.97] }))), (x) => x.rows.map((y) => [y.q, y.pwf]));
        both('all wells', (M) => run(W.WTS_wp_batch.job(app.toWin({ wells: [{ id: 'w', name: 'W', keys: W.WTS_wp_batch.storedFrom(M) }] }))), (x) => x.rows.map((y) => [y.status, y.q, y.pwf, y.loadingMargin]));
        both('Well Dynamics', (M) => { const s = W.WTS_wd_engine.create(M, { cells: 40 }); if (!s.ok) return s; for (let i = 0; i < 3; i++) s.step(10); return { bores: s.grid.cells.map((c) => [c.md0, c.md1, c.id]), top: s.state.surface, bottom: s.state.bottom }; });
        const chk = (M, id) => { const m = clone(M); m.well.restrictions = [{ kind: 'nipple', md: 5000, id, k: null, label: 'N' }]; return plain(W.WTS_wp_check(app.toWin(m))).items.filter((x) => x.code === 'RESTR_ID').length; };
        assert.deepStrictEqual([chk(hung, 1.5), chk(hung, 2.0), chk(P.a, 2.0)], [0, 1, 0], w + ': a nipple wider than the inner string is said');
      });
    },
  },
];
module.exports.record = record; module.exports.WELLS = WELLS;
// recorded on release 5.6.8 (commit 978955a) with record() above; integ again in 6.6 (E1), because the water data of the annulus changed: on the page before the
// change (8ed2587) and after it, with entered fluid values and without what the results have more: the same
const REC = {
  ov0: { well: 'f05ec5f2f24f7213', integ: 'edb24a7ecfdb2e2a', kill: '154c0f851ae422ea', vary: 'a35ac774728e85a3' },
  'ov0.4': { well: 'c134ed524383f2c2', integ: '2e02ca47232e1704', kill: '3920caf06afddf17', vary: '1f83f57347889ee9' },
  ov1: { well: 'f72e3c1133c40bcc', integ: '93c18dcf93883e3d', kill: '108a49775b838f1c', vary: '43d586ab6f2e8400' },
  ov10: { well: 'dd6090fe9292219a', integ: 'af2a7fffcdb5241a', kill: 'd8887095a33cc232', vary: 'b8bace5b04f46748' },
  ov60: { well: '98530d260f1b937a', integ: '60abccd37714c5d4', kill: '4383860755a8eddd', vary: 'ece3cfb4725bd2ee' },
  ov99: { well: 'dc68cbb081b17569', integ: '11f42a048cb62915', kill: 'dfbef341a731fbed', vary: 'efac91b8633008d7' },
  tail: { well: '99d2dc950ff98d16', integ: '07e33ae64143080c', kill: '06c77363eebf3a4d', vary: '08910660eeff431f' },
  tailLap: { well: '0a8028d7858d3455', integ: '735814d7a03906c5', kill: 'dec5df403217145b', vary: '7ae1446e2b2f8315' },
  tailLap50: { well: '2cf68bd02754fd1c', integ: '02dc3cbd0f62b7c0', kill: '4ff7820758844475', vary: 'd2e4e11992388d8f' },
};
