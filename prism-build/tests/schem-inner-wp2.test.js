// A string inside the tubing in the released well engines (docs/WELL-SCHEMATIC-PLAN.md sections 19.9 and 19.13, step 10; base models tests/_schem-inner.js).
// This file goes with the one commit that changes 49-calc-wp-well / -integ-loads / -integ-tsf / -system.js and is dropped with it.
//
//   INW2b no load case for the inner string and a warning that says so; loads, string forces and annulus temperatures equal to those of the tubing alone, also for
//         a tapered tubing, without a packer depth and with an end below the tubing
//   INW6  wells without an inner row: innerTubing is [], and the results are byte for byte those recorded on the engines before the change; the texts for an
//         inner row; the tubing-size study says why it does not run
//   INW7  annulus pressure build-up: annulus A is that of the tubing alone, also without a packer depth and with an end below the tubing
//   INW8  Circulation hydraulics: "take the strings" takes the tubing without the string inside it and says so (IN1, IN6, IN10)
//   INW9  the sentence stands with the results: it comes back with the saved card, is in the report, follows the units, and goes when the sections are typed over or
//         taken from a well without a string inside (re-3)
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
  const cas = rec.strings.findIndex((s) => s.kind === 'casing' && s.od === 9.625), Y = { grade: 'L80', Yp_psi: 80000, burst_psi: null, collapse_psi: 10000, source: 'user' };       // 9-5/8 in casing: 6.6 does not use a rating the pipe cannot have
  rec.integrity.ratings = rec.strings.map((s, i) => (s.kind === 'tubing' || i === cas ? Object.assign({ str: i }, Y, i === cas ? { collapse_psi: 5000 } : {}) : null)).filter(Boolean);
  app.storage.setItem('wts_wellperf_model', JSON.stringify(rec)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: Object.assign({}, F52.FIXTURE_SCALARS, { wp_perfTop: 9850, wp_perfBot: 9910 }) }));
  return plain(W.WTS_wp_model.read());
}
// 6.6 (E1): what the loads and the string forces have more since then is taken off before the comparison: the flags, the annulus test on the tubing (it also changes the order of the missing ratings), the sections of a step
const before66 = (r) => { const w = plain(r); delete w.flags; if (w.needs) w.needs.sort((x, y) => (x.text < y.text ? -1 : 1)); if (w.cases) w.cases = w.cases.filter((c) => !(c.id === 'test' && /^tubing/.test(c.string))); if (w.steps) w.steps.forEach((s) => { delete s.sections; }); (w.annuli || []).forEach((x) => { delete x.unsure; if (x.limit) { delete x.limit.collapseHead; delete x.limit.burstHead; delete x.limit.innerEmpty; } }); if (w.worst) { delete w.worst.unsure; delete w.worst.open; } return w; };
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
      const run1 = (Md) => sha([W.WTS_wp_well.build(Md.well, { res: Md.res }), before66(G.loads(Md, { solve: false })), before66(G.stringForces(Md, STEPS)), G.annulusTemps(Md, STEPS[1])]);
      Object.keys(REC).filter((k) => SP[k]).forEach((k) => { const Md = model(app, assert, SP[k].build(), null); assert.deepStrictEqual(inn(Md.well.strings), [], k); out[k] = run1(Md); });
      out.tapered = run1(model(app, assert, E.S.op.removeString(MS.IN10, 's100').M, 7510));
      assert.deepStrictEqual(out, REC);
      // two rows at one depth, neither inside the other; end to end; a liner; damaged rows
      const t = (od, id, a, b, kind) => ({ kind: kind || 'tubing', od, id, topMd: a, botMd: b });
      assert.deepStrictEqual([inn([t(3.5, 2.992, 0, 7600), t(3.5, 2.992, 100, 7000)]), inn([t(4.5, 3.958, 0, 4000), t(3.5, 2.992, 4000, 7600)]), inn([t(3.5, 2.992, 0, 7600), t(1.9, 1.61, 7599.8, 8000)]), inn([t(7, 6.184, 0, 9000, 'liner'), t(3.5, 2.992, 0, 7600)]), inn(null), inn([null, {}, t(1.9, 1.61, 0, 10), t('x', null, 0, 10)])], [[], [], [], [], [], []]);
      assert.deepStrictEqual([inn([t(3.5, 2.992, 0, 7600), t(1.9, 1.61, 330, 7000)]), inn([t(4.5, 3.958, 0, 4000), t(3.5, 2.992, 4000, 7600), t(1.9, 1.61, 330, 7000)])], [[1], [2]]);
      const m = model(app, assert, MS.IN1, 7510), b = (p) => plain(W.WTS_wp_well.build(Object.assign({}, m.well, { path: p }), {})).warnings, one = (w, c) => w.filter((x) => x.code === c).map((x) => x.msg);
      const f0 = (v) => W.WTS_schem_fmt.fmt(v, 0, 0); assert.deepStrictEqual(one(b('tubing'), 'STRING_OVERLAP').map((x) => x.replace('7000', '7,000')), ['The 1.900 in string runs inside the 3.500 in tubing between 330 and ' + f0(7000) + ' ft MD: the flow is up the inner string there.']);
      assert.deepStrictEqual(one(b('tubing'), 'ANNULUS_INNER'), []); assert.deepStrictEqual(one(b('annulus'), 'ANNULUS_INNER'), ['Annulus flow is worked out between the casing and the tubing: the string inside the tubing is not in the flow path.']);
      const same = plain(W.WTS_wp_well.build({ strings: [t(3.5, 2.992, 0, 7600), t(3.5, 2.992, 100, 7000)], midPerfMd: 9000 }, {})).warnings; assert.ok(/^Tubing rows overlap between 100 and/.test(one(same, 'STRING_OVERLAP')[0]), 'two rows of one size keep the old text');
const J = W.WTS_wp_system.designFor(m, { tubingId: 1000 }); for (let i = 0; i < 50 && !J.done(); i++) J.step(); const r = plain(J.result()); assert.deepStrictEqual([r.ok, r.code, r.errors[0]], [false, 'NO_TUBING', 'The tubing-size study does not size a string inside the tubing.']);
    },
  },
  {
    name: 'INW7 annulus pressure build-up: annulus A ends where the tubing ends and has its volume, with or without a string inside',
    wp: WP,
    run(app, assert) {
      const E = env(app), G = app.win.WTS_wp_integrity, MS = I.models(E), K = app.win.WTS_tubulars.capacity(1), noIn = (M) => E.S.op.removeString(M, 's100').M;
      // annulus A by hand: the 9-5/8" casing (ID 8.681) around the tubing to 7,600 ft, or to the packer
      const hand = { IN1: [7600, (8.681 ** 2 - 3.5 ** 2) * K * 7600], IN6: [7600, (8.681 ** 2 - 3.5 ** 2) * K * 7600], IN10: [7600, (8.681 ** 2 - 4.5 ** 2) * K * 4000 + (8.681 ** 2 - 3.5 ** 2) * K * 3600] };
      Object.keys(hand).forEach((k) => [null, 7510].forEach((pk) => {
        const at = k + (pk ? '' : ' without a packer depth'), a0 = plain(G.apb.geometry(model(app, assert, noIn(MS[k]), pk), 'A')), a1 = plain(G.apb.geometry(model(app, assert, MS[k], pk), 'A'));
        assert.ok(a0.ok && a1.ok, at); assert.strictEqual(a1.botMd, a0.botMd, at + ': its end'); assert.ok(Math.abs(a1.V_bbl - a0.V_bbl) < 1e-9, at + ': ' + a1.V_bbl + ' vs ' + a0.V_bbl);
        assert.strictEqual(a1.c_ann, a0.c_ann, at + ': ballooning'); if (!pk) { assert.strictEqual(a1.botMd, hand[k][0], at); assert.ok(Math.abs(a1.V_bbl - hand[k][1]) < 0.05, at + ': by hand ' + a1.V_bbl + ' vs ' + hand[k][1]); }
      }));
      // a coil that ends 300 ft below the tubing does not carry the annulus with it
      const t = (kind, od, id, a, b) => ({ kind, od, id, topMd: a, botMd: b }), two = [t('tubing', 2.875, 2.441, 0, 8000), t('casing', 9.625, 8.681, 0, 9000)], g = (s) => plain(G.apb.geometry({ well: { strings: s } }, 'A'));
      const x0 = g(two), x1 = g([two[0], t('tubing', 1.75, 1.482, 0, 8300), two[1]]); assert.strictEqual(x1.botMd, 8000); assert.ok(Math.abs(x1.V_bbl - x0.V_bbl) < 1e-9 && Math.abs(x1.V_bbl - (8.681 ** 2 - 2.875 ** 2) * K * 8000) < 0.05, x1.V_bbl + '');
    },
  },
  {
    name: 'INW8 Circulation hydraulics takes the tubing without the string inside it and says that the numbers are for the tubing alone',
    wp: WP, opts: { hostPatches: ['v53'] },
    run(app, assert) {
      const E = env(app), W = app.win, MS = I.models(E), K = W.WTS_tubulars.capacity(1);
      const v = (id) => W.WTS_units.runCanonical(() => app.el(id).value), sec = () => [1, 2, 3].map((i) => ['md', 'id', 'od'].map((f) => { const t = v('circ_s' + i + '_' + f); return t === '' ? null : +t; })).filter((r) => r[0] !== null);
      const want = { IN1: [[7600, 2.992, 3.5]], IN6: [[7600, 2.992, 3.5]], IN10: [[4000, 3.958, 4.5], [7600, 2.992, 3.5]] };
      Object.keys(want).forEach((k) => {
        const got = [null, 's100'].map((sid) => {
          const M = sid ? MS[k] : E.S.op.removeString(MS[k], 's100').M, r = E.S.wp.exportTo(M); assert.ok(r.ok, k); W.WTS_wp_model.write(app.toWin(plain(r.patch)));
          app.hook.nav('home'); app.flush(10); app.hook.nav('bottomsup'); app.flush(60); app.check('circ_on', true); app.flush(10);
          const q = plain(W.WTS_circUi.take()); app.flush(10); assert.ok(q.ok, k + JSON.stringify(q)); const c = plain(W.WTS_state.hydraulics.circulate); assert.ok(c.ok, k);
          return { sec: sec(), pump: c.pump_psi, str: c.bottomsUp.string_bbl, ann: c.bottomsUp.annulus_bbl, said: app.el('circ_res').textContent };
        });
        assert.deepStrictEqual(got[1].sec, want[k], k + ': the sections of the tubing, end to end'); ['pump', 'str', 'ann'].forEach((f) => assert.ok(Math.abs(got[1][f] - got[0][f]) < 1e-9, k + ' ' + f));
        const hand = want[k].reduce((a, s, i) => a + s[1] ** 2 * K * (s[0] - (i ? want[k][i - 1][0] : 0)), 0); assert.ok(Math.abs(got[1].str - hand) < 0.05, k + ': string volume ' + got[1].str + ' by hand ' + hand);
        assert.ok(/The string inside the tubing \(1\.9 in to 7,(?:000|650) ft MD\) is not taken: these numbers are for the tubing alone\. With that string in place the pump pressure is higher and the string volume is smaller\./.test(got[1].said), k + ': ' + got[1].said);
        assert.ok(!/inside the tubing/.test(got[0].said), k + ': nothing is said without one');
      });
    },
  },
  {
    name: 'INW9 the sentence about the tubing alone stays with the numbers: reload, report, units, typed over, taken again',
    wp: WP, opts: { hostPatches: ['v53'] },
    run(app, assert) {
      const E = env(app), W = app.win, MS = I.models(E), SAY = /The string inside the tubing \((.*?) MD\) is not taken: these numbers are for the tubing alone\. With that string in place the pump pressure is higher and the string volume is smaller\./;
      const send = (M) => { const r = E.S.wp.exportTo(M); assert.ok(r.ok); W.WTS_wp_model.write(app.toWin(plain(r.patch))); }, res = () => app.el('circ_res').textContent, open = () => { app.hook.nav('home'); app.flush(50); app.hook.nav('bottomsup'); app.flush(100); };
      const n = (s) => s.split('is not taken').length - 1, report = () => JSON.stringify(plain(W.WTS_reportModel.page('bottomsup').inputs));
      open(); app.check('circ_on', true); app.flush(10); assert.ok(!SAY.test(res()), 'nothing taken yet'); assert.ok(!SAY.test(report()));
      send(MS.IN10); app.click('circ_take'); app.flush(700); assert.strictEqual(n(res()), 1, res().slice(0, 300)); assert.ok(SAY.exec(res())[0].length < 300); assert.strictEqual(n(report()), 1, 'in the report, once'); assert.ok(!/circ_inner|"sec"|inner&quot;/.test(report()), 'what is kept is not shown');
      // another page and back: the numbers and the sentence come back together
      const pump = W.WTS_state.hydraulics.circulate.pump_psi; open(); assert.ok(Math.abs(W.WTS_state.hydraulics.circulate.pump_psi - pump) < 1e-9); assert.strictEqual(n(res()), 1, 'after the page was left'); assert.strictEqual(n(report()), 1);
      W.WTS_units.setSystem('metric'); app.flush(100); assert.ok(/^48\.3 mm to /.test(SAY.exec(res())[1]) && / m$/.test(SAY.exec(res())[1]), res().slice(0, 200)); open(); assert.strictEqual(n(res()), 1, 'metric, after the page was left'); W.WTS_units.setSystem('imperial'); app.flush(100); assert.strictEqual(n(res()), 1);
      // another rate, density or hole leaves it; another string section takes it out, also after a reload
      app.change('circ_q', '60'); app.flush(700); assert.strictEqual(n(res()), 1); app.change('circ_s1_id', '1.61'); app.flush(700); assert.strictEqual(n(res()), 0, 'typed over'); open(); assert.strictEqual(n(res()), 0); assert.strictEqual(n(report()), 0);
      app.click('circ_take'); app.flush(700); assert.strictEqual(n(res()), 1, 'taken again'); send(E.S.op.removeString(MS.IN10, 's100').M); app.click('circ_take'); app.flush(700); assert.strictEqual(n(res()), 0, 'a well without one'); open(); assert.strictEqual(n(res()), 0); assert.strictEqual(app.el('circ_inner').value, '');
    },
  },
];
// recorded on the engines of commit bc8e366 (before the change): build, loads, string forces and annulus temperatures of each well as the page sends it
const REC = { a1: '85d9be83d9990a59', b2: '9d125d40d0baa5f6', c3: '3973485c5aff9326', d4: 'a694fb3be43547c4', e5: 'cebca03b08316188', f6: '48dffa2b9d0a52b1', g7: '4d2b811f9ef47a5d', h8: '9b37f507e97b1789', tapered: '83a6f5a161294e54' };       // 6.6 (E1): recorded again with the casing rating above, on the page before the change (8ed2587) and after it: the same
