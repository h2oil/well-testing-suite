// A string inside the tubing and the Well Performance well model (docs/WELL-SCHEMATIC-PLAN.md section 19.9; base models tests/_schem-inner.js; contract
// tests/_schem-shapes.js key INNER.wp). The engine half: what the schematic sends and reads. INW2b and INW6 belong to the commit that changes the
// released engines (section 19.13, step 10).
//
//   INW1  whole rows, the tubing first, then the string inside it, then the casing; through the real well model the flow bore by depth is the tubing, the
//         string, the tubing; for the tapered tubing too
//   INW2a (released engines unchanged) annulus A and every load case of the tubing's own rows are those of the tubing alone
//   INW3  which way the well flows: ASK_FLOW and its choices, a choice, a sealed hang-off without a question, a job string, ANNULUS_PATH, a missing size,
//         a string whose host is not sent
//   INW4  export and import: `in` comes back with the same depths, also in a tapered tubing; two inside at one depth; a tubing alone as before
//   INW5  a work string is the path only when there is no other string
'use strict';

const I = require('./_schem-inner.js');
const F52 = require('./_v5x-52-shapes.js');
const FX = require('./_schem-shapes.js');
const { plain, canon, freeze } = require('./_schem-env.js');

const X = FX.INNER.wp, WP = 'WSB-INNER', T = I.TBG, V = 's100';
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b);
const env = (app) => ({ S: app.win.WTS_schem, L: app.win.WTS_schem_lib });
const rows = (r) => plain(r.patch.strings).map((x) => [x.kind, x.od, x.id, Math.round(x.topMd * 1e6) / 1e6, Math.round(x.botMd * 1e6) / 1e6]);
const CAS = [['liner', 7, 6.184, 7700, 10180], ['casing', 9.625, 8.681, 0, 8000], ['casing', 13.375, 12.415, 0, 2000], ['casing', 20, 19.124, 0, 320]];
const ok = (assert, r, m) => { assert.ok(r.ok, (m || '') + ' ' + JSON.stringify(r.error)); return r; };

module.exports = [
  {
    name: 'INW1 the tubing whole, then the string whole, then the casing; the flow bore by depth in the real well model: 2.992 in, 1.610 in, 2.992 in',
    wp: WP,
    run(app, assert) {
      const E = env(app), S = E.S, MS = I.models(E), W = app.win;
      const r = ok(assert, S.wp.exportTo(freeze(MS.IN1)));
      assert.deepStrictEqual(rows(r), [['tubing', 3.5, 2.992, 0, 7600], ['tubing', 1.9, 1.61, 330, 7000]].concat(CAS)); assert.ok(r.patch.strings.every((x) => Object.keys(x).filter((k) => k !== 'inner').join() === FX.L1.wpRow.join() && (x.inner === undefined || (x.inner === true && x.kind === 'tubing'))));
      assert.strictEqual(r.said[0], 'The flow is up Velocity string: Tubing to 7,000.00 ft, Velocity string from 7,000.00 ft to 330.00 ft, Tubing above it.');
      const t = ok(assert, S.wp.exportTo(MS.IN10)); assert.deepStrictEqual(rows(t).slice(0, 3), [['tubing', 4.5, 3.958, 0, 4000], ['tubing', 3.5, 2.992, 4000, 7600], ['tubing', 1.9, 1.61, 330, 7000]], 'the tapered tubing is not cut by it');
      assert.deepStrictEqual(rows(ok(assert, S.wp.exportTo(MS.IN8))).slice(0, 2), [['tubing', 3.5, 2.992, 0, 7600], ['tubing', 1.9, 1.61, 7570, 7598]]);
      const six = ok(assert, S.wp.exportTo(MS.IN6)); assert.deepStrictEqual(rows(six)[1], ['tubing', 1.9, 1.61, 330, 7650], 'below the tubing too'); assert.strictEqual(six.said[0], 'The flow is up Velocity string: Velocity string from 7,650.00 ft to 330.00 ft, Tubing above it.');
      // the flow bores: at the middle of each interval by hand
      const bores = (patch) => { const b = W.WTS_wp_well.build({ survey: [[0, 0, 0], [10000, 0, 0]], strings: patch.strings, path: 'tubing', midPerfMd: 9880, perfTopMd: 9850, perfBotMd: 9910 }, {}); assert.ok(b.ok, JSON.stringify(b.errors)); const g = W.WTS_wp_well.segmentsFor(b, {}); assert.ok(g.length > 3, JSON.stringify(g)); return (md) => g.filter((q) => Math.min(q.md0, q.md1) <= md && Math.max(q.md0, q.md1) >= md).map((q) => q.id)[0]; };
      const at = bores(r.patch); [[7300, 2.992], [5000, 1.61], [400, 1.61], [100, 2.992]].forEach(([md, id]) => near(assert, at(md), id, 1e-9, 'flow bore at ' + md + ' ft'));
      const a10 = bores(t.patch); [[7300, 2.992], [5000, 1.61], [1000, 1.61], [100, 3.958]].forEach(([md, id]) => near(assert, a10(md), id, 1e-9, 'tapered: flow bore at ' + md + ' ft'));
    },
  },
  {
    name: 'INW2a annulus A and every load case of the tubing itself are those of the tubing alone, with the released engines as they are',
    wp: WP,
    run(app, assert) {
      const E = env(app), S = E.S, W = app.win, G = W.WTS_wp_integrity, MS = I.models(E);
      const model = (M) => {
        const rec = JSON.parse(JSON.stringify(F52.FIXTURE_RECORD)), strings = plain(ok(assert, S.wp.exportTo(M)).patch.strings), cas = strings.findIndex((s) => s.kind === 'casing' && s.od === 9.625);
        rec.strings = strings; rec.integrity.packer.md = 7510; rec.integrity.ratings = [{ str: 0, grade: 'L80', Yp_psi: 80000, burst_psi: null, collapse_psi: 10000, source: 'user' }, { str: cas, grade: 'L80', Yp_psi: 80000, burst_psi: null, collapse_psi: 5000, source: 'user' }];
        app.storage.setItem('wts_wellperf_model', JSON.stringify(rec)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: Object.assign({}, F52.FIXTURE_SCALARS, { wp_perfTop: 9850, wp_perfBot: 9910 }) }));
        return plain(W.WTS_wp_model.read());
      };
      const A = E.L.SAMPLES.a1.build(), m0 = model(A), m1 = model(MS.IN1);
      assert.deepStrictEqual([m0.well.strings.length, m1.well.strings.length], [5, 6], 'one row more');
      const vol = (m) => G.apb(m, [], { annuli: [{ name: 'A' }] }).annuli[0], v0 = vol(m0), v1 = vol(m1);
      const pick = (o) => { let f = null; (function walk(x) { if (f !== null || !x || typeof x !== 'object') return; Object.keys(x).forEach((k) => { if (f === null && /^V(0)?_bbl$/.test(k) && typeof x[k] === 'number') f = x[k]; else walk(x[k]); }); })(o); return f; };
      near(assert, pick(v0), W.WTS_tubulars.annularCapacity(8.681, 3.5) * 7510, 0.01, 'annulus A by hand: 9-5/8" by 3-1/2" to the packer'); near(assert, pick(v1), pick(v0), 1e-9, 'annulus A with the string inside');
      const L0 = plain(G.loads(m0, { solve: false })), L1 = plain(G.loads(m1, { solve: false })); assert.ok(L0.ok && L1.ok, JSON.stringify(L1.errors));
      const own = (L) => L.cases.filter((c) => c.string === 'tubing' || c.string === 'tubing:0'); const a = own(L0), b = own(L1);
      assert.ok(a.length >= 2, 'the tubing has load cases: ' + L0.cases.map((c) => c.id + ' ' + c.string).join(', ')); assert.deepStrictEqual(b.map((c) => c.id), a.map((c) => c.id));
      a.forEach((c, i) => { assert.strictEqual(canon(b[i].governing), canon(c.governing), c.id + ': what governs');
        const own0 = c.pts.filter((p) => p.md <= 7600), byMd = {}; b[i].pts.forEach((p) => { byMd[p.md] = p; }); assert.ok(own0.length > 5); own0.forEach((p) => { assert.ok(byMd[p.md], c.id + ' ' + p.md + ' ft'); assert.strictEqual(canon(byMd[p.md]), canon(p), c.id + ' at ' + p.md + ' ft'); }); });
    },
  },
  {
    name: 'INW3 the flow path: the question and its choices, an answer, no question for a sealed hang-off, a job string, an annulus path, a missing size, a host that is not sent',
    wp: WP,
    run(app, assert) {
      const E = env(app), S = E.S, MS = I.models(E), x = (M, o) => plain(S.wp.exportTo(M, o));
      const only = [['tubing', 3.5, 2.992, 0, 7600]].concat(CAS), both = (top) => [['tubing', 3.5, 2.992, 0, 7600], ['tubing', 1.9, 1.61, top, 7000]].concat(CAS);
      let r = x(MS.IN2); assert.deepStrictEqual([r.ok, r.error.code], [false, 'ASK_FLOW']); assert.ok(X.errors.includes(r.error.code));
      assert.strictEqual(r.error.text, 'Which way does the well flow: up Velocity string, or up Tubing as if Velocity string were not there? Flow up the space between them cannot be sent.');
      assert.deepStrictEqual(r.error.choices.map((c) => c.flow), [V, X.flowHost]); r.error.choices.forEach((c) => assert.deepStrictEqual(Object.keys(c), X.choice)); assert.ok(!('patch' in r));
      r = x(MS.IN2, { flow: V }); assert.ok(r.ok); assert.deepStrictEqual(rows(r), both(0)); assert.strictEqual(r.said[0], 'The flow is up Velocity string: Tubing to 7,000.00 ft, Velocity string from 7,000.00 ft to 0.00 ft. The space between the strings is taken as shut in at surface.');
      r = x(MS.IN2, { flow: 'host' }); assert.deepStrictEqual(rows(r), only); assert.ok(/^Velocity string is left out: the flow is up Tubing\.$/.test(r.said[0]), r.said[0]);
      // an open hang-off and none at all are asked too; a sealed one is not, but the host can be chosen
      const open = plain(MS.IN1); I.rowOf(open, 'r101').kind = 'hangslip'; assert.strictEqual(x(open).error.code, 'ASK_FLOW'); const none = plain(MS.IN1); I.rowOf(none, 'r101').kind = 'pup'; assert.strictEqual(x(none).error.code, 'ASK_FLOW');
      assert.ok(/shut in at surface\.$/.test(x(open, { flow: V }).said[0])); assert.deepStrictEqual(rows(x(MS.IN1)), both(330)); assert.ok(!/shut in/.test(x(MS.IN1).said.join())); assert.deepStrictEqual(rows(x(MS.IN1, { flow: 'host' })), only);
      // a job string: out, and said; in when it is chosen
      r = x(MS.IN5); assert.deepStrictEqual(rows(r), only); assert.strictEqual(r.said[0], 'Coiled tubing is a job string and is left out: the flow is up Tubing. With it in place the flow area is smaller.');
      r = x(MS.IN5, { flow: V }); assert.strictEqual(r.patch.strings.length, 6); assert.strictEqual(r.patch.strings[1].tubKey, null, 'no pipe of the table is guessed for it');
      // the well model set to annulus flow: sent, and said that the string inside is not in the flow path
      const wp = { well: { path: 'annulus' } }; r = x(MS.IN1, { wp }); assert.ok(r.ok, 'model2-3: the well model works it out, so it is sent'); assert.strictEqual(r.said[0], 'The well model is set to annulus flow, between the casing and Tubing: Velocity string is not in its flow path.'); assert.strictEqual(r.patch.strings.filter((q) => q.inner).length, 1);
      assert.ok(x(MS.IN1, { wp, flow: 'host' }).ok); assert.ok(x(MS.IN5, { wp }).ok); assert.ok(x(E.L.SAMPLES.a1.build(), { wp }).ok); assert.ok(x(MS.IN1, { wp: { well: { path: 'tubing' } } }).ok);
      // the same through the stored well model
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: { wp_path: 'annulus' } })); assert.ok(/set to annulus flow/.test(x(MS.IN1, { wp: app.win.WTS_wp_model.read() }).said[0]), 'the path as the well model has it');
      // no size: never sent as the bare tubing without a word
      r = x(MS.IN4); assert.deepStrictEqual([r.error.code, r.error.choices.map((c) => c.flow)], ['NO_STRING', ['host']]); assert.ok(/^Velocity string 330\.00 ft to 7,000\.00 ft has no OD and ID entered/.test(r.error.text), r.error.text); assert.deepStrictEqual(rows(x(MS.IN4, { flow: 'host' })), only);
      const noId = plain(MS.IN5); I.string(noId, V).rows.forEach((q) => { delete q.id_in; }); I.string(noId, V).pipe.id_in = null; assert.strictEqual(x(noId, { flow: V }).error.code, 'NO_STRING');
      // the short string of a dual well is not sent, nor is what hangs in it; choosing it makes its host the path
      r = x(MS.IN7); assert.deepStrictEqual(rows(r)[0].slice(0, 3), ['tubing', 2.875, 2.441]); assert.strictEqual(r.patch.strings.filter((q) => q.kind === 'tubing').length, 1); assert.ok(r.said.includes('Velocity string is left out: it is inside Short string, which is not sent.'), r.said.join(' | '));
      r = x(MS.IN7, { flow: V }); assert.deepStrictEqual(rows(r).slice(0, 2), [['tubing', 2.875, 2.441, 0, 8902], ['tubing', 1.9, 1.61, 460, 8000]]); assert.ok(r.said.some((t) => /Long string is left out, it runs beside Short string/.test(t)));
      ['s99', T, 's5', 7].forEach((f) => assert.strictEqual(x(MS.IN1, { flow: f }).error.code, 'NO_STRING', 'flow ' + f)); assert.strictEqual(x(MS.IN1, { wp: { integrity: { ratings: [{ str: 0 }] } } }).error.code, 'LOCKED');
    },
  },
  {
    name: 'INW4 export and import: the string comes back inside the tubing with its depths, also when the tubing is tapered; two at one depth; the tubing alone as before',
    wp: WP,
    run(app, assert) {
      const E = env(app), S = E.S, MS = I.models(E), empty = S.blank(), back = (M, o) => ok(assert, S.wp.importFrom(empty, { well: { strings: plain(ok(assert, S.wp.exportTo(M, o))).patch.strings } }));
      [['IN1', undefined, 330, 7000, 1], ['IN2', { flow: V }, 0, 7000, 1], ['IN6', undefined, 330, 7650, 1], ['IN10', undefined, 330, 7000, 3]].forEach(([k, o, top, bot, n]) => {
        const r = back(MS[k], o), M = plain(r.M), tub = M.strings.filter((s) => s.role === 'tubing'), D = S.depths(M);
        assert.strictEqual(tub.length, 2, k + ': the tubing in one piece and the string'); assert.deepStrictEqual([tub[1].in, tub[1].name, 'in' in tub[0]], [tub[0].id, X.importName, false], k); near(assert, D.byString[tub[1].id].top, top, 1e-6, k + ' top'); near(assert, D.byString[tub[1].id].bot, bot, 1e-6, k + ' end');
        near(assert, D.byString[tub[0].id].bot, 7600, 1e-6, k + ' tubing'); assert.strictEqual(tub[0].rows.length, n, k + ': sections of the tubing (and a crossover)'); assert.ok(/inner string 1\.9" .* to .*, inside the tubing/.test(r.notes.filter((x) => x.code === 'IMPORTED')[0].text), r.notes[0].text);
        assert.deepStrictEqual(rows(S.wp.exportTo(M, { flow: tub[1].id })), rows(S.wp.exportTo(MS[k], o)), k + ': sent again, the same rows'); assert.deepStrictEqual(M.strings.filter((s) => s.role === 'casing').length, 4, k + ': the casing');
      });
      // two rows inside at one depth: the second stands on its own, never a failed import
      const st = plain(S.wp.exportTo(MS.IN1)).patch.strings; st.splice(2, 0, Object.assign({}, st[1], { id: 0.8, od: 1.2, topMd: 500, botMd: 6000 }));
      const two = ok(assert, S.wp.importFrom(empty, { well: { strings: st } })).M; assert.strictEqual(two.strings.filter((s) => s.role === 'tubing').length, 3); assert.strictEqual(two.strings.filter((s) => s.in).length, 1);
      const a = back(E.L.SAMPLES.a1.build()).M; assert.ok(!a.strings.some((s) => 'in' in s)); assert.strictEqual(a.strings.filter((s) => s.role === 'tubing').length, 1);
    },
  },
  {
    name: 'INW5 a work string beside the tubing is not the path, however deep; it is when it is the only string',
    wp: WP,
    run(app, assert) {
      const E = env(app), S = E.S, pipe = { kind: 'dp', od_in: 3.5, id_in: 2.764 }, A = E.L.SAMPLES.a1.build();
      const M = ok(assert, S.op.addString(A, { role: 'tubing', kind: 'work', name: 'Work string', pipe, bot_ft: 7650 })).M, r = plain(S.wp.exportTo(M));
      assert.deepStrictEqual(rows(r)[0], ['tubing', 3.5, 2.992, 0, 7600], 'the tubing'); assert.strictEqual(r.patch.strings.filter((x) => x.kind === 'tubing').length, 1); assert.ok(r.said.some((t) => /Work string is left out, it runs beside Tubing/.test(t)), r.said.join(' | '));
      const W = ok(assert, S.op.removeString(M, T)).M; assert.deepStrictEqual(rows(S.wp.exportTo(W))[0], ['tubing', 3.5, 2.764, 0, 7650], 'on its own it is sent');
      assert.deepStrictEqual(rows(S.wp.exportTo(A)), [['tubing', 3.5, 2.992, 0, 7600]].concat(CAS));
    },
  },
];
