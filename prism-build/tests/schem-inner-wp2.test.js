// A string inside the tubing in the released well engines (docs/WELL-SCHEMATIC-PLAN.md sections 19.9 and 19.13, step 10; base models tests/_schem-inner.js).
// This file goes with the one commit that changes 49-calc-wp-well / -integ-loads / -integ-tsf / -system.js and is dropped with it.
//
//   INW2b no load case for the inner string and a warning that says so; loads, string forces and annulus temperatures equal to those of the tubing alone, also for
//         a tapered tubing, without a packer depth and with an end below the tubing
//   INW6  wells without an inner row: innerTubing is [], and the results are byte for byte those recorded on the engines before the change; the texts for an
//         inner row; the tubing-size study says why it does not run
'use strict';

const crypto = require('crypto');
const I = require('./_schem-inner.js');
const F52 = require('./_v5x-52-shapes.js');
const { plain, canon } = require('./_schem-env.js');

const WP = 'WSB-INNER';
const env = (app) => ({ S: app.win.WTS_schem, L: app.win.WTS_schem_lib });
const sha = (o) => crypto.createHash('sha256').update(JSON.stringify(plain(o))).digest('hex').slice(0, 16);
const STEPS = [{ id: 'set', kind: 'set', thp_psig: 0, csg_psig: 0, source: 'user' }, { id: 'inj', kind: 'inject', thp_psig: 3000, csg_psig: 500, fluid_ppg: 9, tht_F: 70, q_bpd: 2000, source: 'user' }, { id: 'si', kind: 'shutin', thp_psig: 2500, csg_psig: 0, source: 'user' }];
// the well model with the strings of a schematic (as the page sends them); pk: packer depth or null
function model(app, assert, M, pk, grade) {
  const W = app.win, rec = JSON.parse(JSON.stringify(F52.FIXTURE_RECORD)), r = W.WTS_schem.wp.exportTo(M); assert.ok(r.ok, JSON.stringify(r.error));
  rec.strings = plain(r.patch.strings); if (pk) rec.integrity.packer.md = pk; else delete rec.integrity.packer.md; if (!pk && rec.lift && rec.lift.gl) delete rec.lift.gl.packerMd;
  const cas = rec.strings.findIndex((s) => s.kind === 'casing' && s.od === 9.625), Y = { grade: 'L80', Yp_psi: 80000, burst_psi: null, collapse_psi: 10000, source: 'user' };
  rec.integrity.ratings = rec.strings.map((s, i) => (s.kind === 'tubing' || i === cas ? Object.assign({ str: i }, Y) : null)).filter(Boolean);
  app.storage.setItem('wts_wellperf_model', JSON.stringify(rec)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: Object.assign({}, F52.FIXTURE_SCALARS, { wp_perfTop: 9850, wp_perfBot: 9910 }) }));
  return plain(W.WTS_wp_model.read());
}
const codes = (r) => (r.warnings || []).map((w) => w.code);
// results without the row number of a string in the list (the casing rows stand one lower in it) and without the one warning about the inner string
const bare = (r, shift) => { const f = (s) => String(s).replace(/^((?:casing|tubing):)(\d+)$/, (m, a, n) => a + (+n >= shift ? +n - 1 : +n)); const w = plain(r); w.warnings = (w.warnings || []).filter((x) => x.code !== 'INNER_STRING' && x.code !== 'STRING_OVERLAP').map((x) => ({ code: x.code })); return JSON.parse(JSON.stringify(w), (k, v) => ((k === 'string' || k === 'governing') && typeof v === 'string' ? f(v) : (/^(idx|str|strIdx|production)$/.test(k) ? undefined : v))); };

module.exports = [
  {
    name: 'INW2b the string inside gets no load case and changes nothing in the loads, the string forces and the temperatures of the tubing',
    wp: WP,
    run(app, assert) {
      const E = env(app), G = app.win.WTS_wp_integrity, MS = I.models(E), noIn = (M) => { const r = E.S.op.removeString(M, 's100'); assert.ok(r.ok); return r.M; };
      [['IN1', 7510], ['IN10', 7510], ['IN1', null], ['IN6', null], ['IN6', 7510]].forEach(([k, pk]) => {
        const at = k + (pk ? '' : ' without a packer depth'), m0 = model(app, assert, noIn(MS[k]), pk), n = m0.well.strings.filter((s) => s.kind === 'tubing').length, L0 = plain(G.loads(m0, { solve: false })), F0 = plain(G.stringForces(m0, STEPS)), T0 = plain(G.annulusTemps(m0, STEPS[1]));
        const m1 = model(app, assert, MS[k], pk); assert.strictEqual(m1.well.strings.length, m0.well.strings.length + 1, at); assert.deepStrictEqual(Array.from(app.win.WTS_wp_well.innerTubing(m1.well.strings)), [n], at + ': the row it is');
        const L1 = plain(G.loads(m1, { solve: false })), F1 = plain(G.stringForces(m1, STEPS)), T1 = plain(G.annulusTemps(m1, STEPS[1]));
        assert.ok(L0.ok && L1.ok && F0.ok && F1.ok, at + ' ' + JSON.stringify([L1.errors, F1.errors])); assert.ok(L1.cases.length >= 2 && L1.cases.every((c) => c.string !== 'tubing:' + n), at + ': ' + L1.cases.map((c) => c.string).join());
        assert.ok(codes(L1).includes('INNER_STRING') && codes(F1).includes('INNER_STRING') && !codes(L0).includes('INNER_STRING')); assert.strictEqual(L1.warnings.filter((w) => w.code === 'INNER_STRING')[0].msg, 'The inner string is not load-checked.');
        assert.strictEqual(canon(bare(L1, n)), canon(bare(L0, 99)), at + ': loads'); assert.strictEqual(canon(bare(F1, n)), canon(bare(F0, 99)), at + ': string forces'); assert.strictEqual(T1.ok, T0.ok); assert.strictEqual(canon(bare(T1, n)), canon(bare(T0, 99)), at + ': temperatures');
        if (!pk) assert.ok(Math.abs(L1.packer.md - 7600) < 1e-6, at + ': the packer is taken at the end of the tubing, ' + JSON.stringify(L1.packer));
      });
    },
  },
  {
    name: 'INW6 wells without an inner row are as recorded before the change; with one, the overlap, the annulus path and the size study say what it is',
    wp: WP,
    run(app, assert) {
      const E = env(app), W = app.win, G = W.WTS_wp_integrity, inn = (s) => Array.from(W.WTS_wp_well.innerTubing(s)), MS = I.models(E), SP = E.L.SAMPLES, out = {};
      const run1 = (Md) => sha([W.WTS_wp_well.build(Md.well, { res: Md.res }), G.loads(Md, { solve: false }), G.stringForces(Md, STEPS), G.annulusTemps(Md, STEPS[1])]);
      Object.keys(REC).filter((k) => SP[k]).forEach((k) => { const Md = model(app, assert, SP[k].build(), null); assert.deepStrictEqual(inn(Md.well.strings), [], k); out[k] = run1(Md); });
      out.tapered = run1(model(app, assert, E.S.op.removeString(MS.IN10, 's100').M, 7510));
      assert.deepStrictEqual(out, REC);
      // two rows at one depth, neither inside the other; end to end; a liner; damaged rows
      const t = (od, id, a, b, kind) => ({ kind: kind || 'tubing', od, id, topMd: a, botMd: b });
      assert.deepStrictEqual([inn([t(3.5, 2.992, 0, 7600), t(3.5, 2.992, 100, 7000)]), inn([t(4.5, 3.958, 0, 4000), t(3.5, 2.992, 4000, 7600)]), inn([t(3.5, 2.992, 0, 7600), t(1.9, 1.61, 7599.8, 8000)]), inn([t(7, 6.184, 0, 9000, 'liner'), t(3.5, 2.992, 0, 7600)]), inn(null), inn([null, {}, t(1.9, 1.61, 0, 10), t('x', null, 0, 10)])], [[], [], [], [], [], []]);
      assert.deepStrictEqual([inn([t(3.5, 2.992, 0, 7600), t(1.9, 1.61, 330, 7000)]), inn([t(4.5, 3.958, 0, 4000), t(3.5, 2.992, 4000, 7600), t(1.9, 1.61, 330, 7000)])], [[1], [2]]);
      const m = model(app, assert, MS.IN1, 7510), b = (p) => plain(W.WTS_wp_well.build(Object.assign({}, m.well, { path: p }), {})).warnings, one = (w, c) => w.filter((x) => x.code === c).map((x) => x.msg);
      const f0 = (v) => W.WTS_schem_fmt.fmt(v, 0, 0); assert.deepStrictEqual(one(b('tubing'), 'STRING_OVERLAP').map((x) => x.replace('7000', '7,000')), ['The 1.900 in string runs inside the 3.500 in tubing between 330 and ' + f0(7000) + ' ft MD: the flow is up the inner string there.']);
      assert.deepStrictEqual(one(b('tubing'), 'ANNULUS_INNER'), []); assert.deepStrictEqual(one(b('annulus'), 'ANNULUS_INNER'), ['Annulus flow is worked out between the casing and the inner string: the tubing around it is left out.']);
      const same = plain(W.WTS_wp_well.build({ strings: [t(3.5, 2.992, 0, 7600), t(3.5, 2.992, 100, 7000)], midPerfMd: 9000 }, {})).warnings; assert.ok(/^Tubing rows overlap between 100 and/.test(one(same, 'STRING_OVERLAP')[0]), 'two rows of one size keep the old text');
const J = W.WTS_wp_system.designFor(m, { tubingId: 1000 }); for (let i = 0; i < 50 && !J.done(); i++) J.step(); const r = plain(J.result()); assert.deepStrictEqual([r.ok, r.code, r.errors[0]], [false, 'NO_TUBING', 'The tubing-size study does not size a string inside the tubing.']);
    },
  },
];
// recorded on the engines of commit bc8e366 (before the change): build, loads, string forces and annulus temperatures of each well as the page sends it
const REC = { a1: 'dd65073d7a893990', b2: 'e33fcee77680ab72', c3: '6d3cc9858c10a2c6', d4: 'b937c41671a9a6bb', e5: 'd8673855fa3ca72a', f6: '26ad0bc6276f1498', g7: '64045915d8bfb078', h8: '254fa51730c9dff8', tapered: 'bba74e8112eede17' };
