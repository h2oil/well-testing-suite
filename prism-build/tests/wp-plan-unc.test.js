// Release 5.4 lane 5.4/L1 — position uncertainty and the separation factor (provisional, off by default; docs/V5X-PLAN.md section 5.4 §3.2, §5,
// rule V1; fixture tests/_v5x-54-shapes.js PL-U1, PL-SF1…SF3; owner decisions P-O2, P-O5, P-O8, P-O10).
//
//   PU1 PL-U1 horizontal hold: σ_n 1.0000, σ_e 9.3989, σ_v 3.4907, 2σ east semi-axis 18.7978; provisional labels
//   PU2 PL-SF1 / SF2: two vertical wells 100 ft apart (surveys): r 34.9066 / 20.9440, SF 1.4324 ⚠ / 2.3873; screening label
//   PU3 PL-SF3: the offset is a vertical well with no survey and no uncertainty inputs → a line from its slot, UNC_FROM_REF, same SF
//   PU4 closest approach = a 0.1 ft brute-force scan on a curved offset (several reference points)
//   PU5 exclusions SAME_WELL, NO_SLOT, NO_DATUM, DATUM_MISMATCH, DATUM_CHANGED, TVD_SURVEY, NO_DEPTH, OTHER_PAD
//   PU6 off by default: no SF without the switch, UNC_OFF / UNC_NO_K / UNC_EMPTY, planOptions / DEFAULTS.planOpts unc false
//   PU7 rule V1: datum elevations shift the vertical coordinate (RKB 100 ft vs GL 20 ft wells meet at the same z, offMd = refMd − 80)
//   PU8 separation of 20 wells of 150 stations ≤ 50 ms; the Job (one offset per step) = the direct result; cancel
//   PU9 5.5 hierarchy (P-O5): the scan takes the pad siblings; "all wells" or a well with no pad takes every well
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-54-shapes.js'));

const WP = 'V54L1';
const J = (o) => JSON.parse(JSON.stringify(o));
const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want + ' (tol ' + tol + ')');
const UNC = { sigSurf_ft: 0, misalign_deg: 0.2, azi_deg: 0, depthScale: 0.001, k: 2 };   // PL-SF user inputs (not paper values)
const MSL = { wp_datum: 'MSL' };
function well(id, active, rec, f) { return { id, name: 'Well ' + id, active: !!active, keys: { wts_wellperf_model: JSON.stringify(Object.assign({ v: 1 }, rec)), wts_page_wellperf: JSON.stringify({ f: f || MSL }) } }; }
const plan = (slot, extra) => Object.assign({ slot, datumAt: { datum: 'MSL', datumOffset_ft: 0 } }, extra || {});
const vertical = (d) => [[0, 0, 0], [d, 0, 0]];
const built = (W, assert) => assert.ok(W.WTS_wp_plan && !W.WTS_wp_plan.NOT_BUILT, 'WTS_wp_plan is built (not the Wave-0 stub)');
function readM(W, w) { return W.WTS_wp_model.read({ storage: { getItem: (k) => (k in w.keys ? w.keys[k] : null), setItem() {}, removeItem() {} } }); }
const at = (row, md) => row.ladder.find((x) => Math.abs(x[0] - md) < 1e-9);

module.exports = [
  {
    name: 'PU1 PL-U1 horizontal hold: σ_n 1.0000, σ_e 9.3989, σ_v 3.4907, 2σ east semi-axis 18.7978; provisional, user coefficients',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan, u1 = F.PL_U1_horizontalHold; built(W, assert);
      const U = P.uncertainty(app.toWin([[0, 90, 0], [1000, 90, 0]]), app.toWin({ sigSurf_ft: 0, misalign_deg: 0.2, azi_deg: 0.5, depthScale: 0.001, k: 2 }));
      assert.ok(U.ok, JSON.stringify(U.errors));
      const s = U.stations[U.stations.length - 1];
      near(assert, s.sigma.n, u1.sigma.n, 1e-4, 'σ_n'); near(assert, s.sigma.e, u1.sigma.e, 1e-4, 'σ_e'); near(assert, s.sigma.v, u1.sigma.v, 1e-4, 'σ_v');
      near(assert, s.horiz.a, u1.horizSemiE_2sig, 1e-4, '2σ semi-major (east)'); near(assert, s.horiz.angDeg, 90, 1e-9, 'major axis east'); near(assert, s.horiz.b, 2 * u1.sigma.n, 1e-4, '2σ semi-minor (north)');
      assert.strictEqual(s.provisional, u1.provisional); assert.strictEqual(U.verified, false); assert.strictEqual(U.label, 'provisional — not verified against a published example');
      assert.deepStrictEqual(J(U.stations[0].sigma), { n: 0, e: 0, v: 0 }, 'zero at the surface with σ_s 0');
      // σ_s adds on N and E only
      const U2 = P.uncertainty(app.toWin([[0, 90, 0], [1000, 90, 0]]), app.toWin({ sigSurf_ft: 3, misalign_deg: 0.2, azi_deg: 0.5, depthScale: 0.001, k: 2 })), s2 = U2.stations[1];
      near(assert, s2.sigma.n, Math.sqrt(1 + 9), 1e-9, 'σ_n with σ_s'); near(assert, s2.sigma.v, u1.sigma.v, 1e-4, 'σ_v unchanged');
    },
  },
  {
    name: 'PU2 PL-SF1 / SF2: two vertical wells 100 ft apart: r 34.9066 / 20.9440, SF 1.4324 ⚠ at 5,000 ft / 2.3873 at 3,000 ft; screening label',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan, sf = F.PL_SF; built(W, assert);
      const wells = [well('a', true, { survey: vertical(6000), plan: plan({ n_ft: 0, e_ft: 0, datumElev_ft: null }, { unc: UNC }) }),
                     well('b', false, { survey: vertical(6000), plan: plan({ n_ft: 0, e_ft: 100, datumElev_ft: null }, { unc: UNC }) })];
      const of = P.offsets(app.toWin({ wells }));
      assert.ok(of.ok); assert.deepStrictEqual(J(of.offsets.map((x) => [x.id, x.excluded || x.kind])), [['a', 'SAME_WELL'], ['b', 'mc']]);
      const ref = P.reference(readM(W, wells[0]), { id: 'a' });
      assert.ok(ref.ok && ref.kind === 'mc' && ref.Zd === 0, 'reference (MSL: Z_d 0)');
      const S = P.separation(ref, of.offsets, { unc: true });
      assert.ok(S.ok && S.unc && S.provisional); assert.strictEqual(S.label, 'screening, not an anti-collision approval');
      const r = S.rows.find((x) => x.id === 'b');
      assert.strictEqual(r.uncFrom, 'own');
      const a5 = at(r, 5000), a3 = at(r, 3000);
      near(assert, a5[1], sf.at5000.cc, 1e-6, 'cc 5,000'); near(assert, a5[2], sf.at5000.sf, 1e-4, 'SF 5,000'); near(assert, sf.at5000.cc / (2 * a5[2]), sf.at5000.r, 1e-4, 'r 5,000');
      near(assert, a3[2], sf.at3000.sf, 1e-4, 'SF 3,000'); near(assert, sf.at3000.cc / (2 * a3[2]), sf.at3000.r, 1e-4, 'r 3,000');
      assert.ok(a5[2] < sf.sfWarn && a5[2] >= sf.sfFail && a3[2] >= sf.sfWarn, 'bands (P-O8)');
      near(assert, r.ccMin_ft, 100, 1e-6, 'cc min'); near(assert, r.sfMin, 100 / (2 * 2 * 6000 * 0.2 * Math.PI / 180), 1e-6, 'SF min at TD'); assert.strictEqual(r.atMd, 6000);
      assert.strictEqual(r.verdict, 'warn', 'SF min 1.194 at 6,000 ft: inside the 1.0–1.5 band'); assert.ok(S.warnings.some((w) => w.code === 'PROVISIONAL'));
      // the verdict at the fixture depth: a 5,000 ft pair is ⚠ (warn band)
      const w5 = well('a', true, { survey: vertical(5000), plan: plan({ n_ft: 0, e_ft: 0, datumElev_ft: null }, { unc: UNC }) });
      const S5 = P.separation(P.reference(readM(W, w5)), app.toWin([{ id: 'b', name: 'b', kind: 'mc', rows: vertical(5000), slot: { n_ft: 0, e_ft: 100 }, Zd: 0, unc: UNC }]), { unc: true });
      assert.strictEqual(S5.rows[0].verdict, sf.at5000.verdict); near(assert, S5.rows[0].sfMin, sf.at5000.sf, 1e-4, 'SF min 5,000 ft wells');
    },
  },
  {
    name: 'PU3 PL-SF3: a vertical offset with no survey and no uncertainty inputs is a line from its slot and uses this well\'s coefficients (UNC_FROM_REF): SF 1.4324 / 2.3873',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan, sf = F.PL_SF.SF3_verticalNoSurveyNoUnc; built(W, assert);
      const wells = [well('a', true, { survey: vertical(6000), plan: plan({ n_ft: 0, e_ft: 0, datumElev_ft: null }, { unc: UNC }) }),
                     well('c', false, { strings: [{ kind: 'tubing', id: 2.441, od: 2.875, topMd: 0, botMd: 6000 }], plan: plan({ n_ft: 0, e_ft: 100, datumElev_ft: null }) })];
      const of = P.offsets(app.toWin({ wells })), c = of.offsets.find((x) => x.id === 'c');
      assert.strictEqual(c.kind, sf.offsetKind); assert.strictEqual(c.depth, 6000, 'depth = the deepest string bottom'); assert.strictEqual(c.unc, null);
      const S = P.separation(P.reference(readM(W, wells[0])), of.offsets, { unc: true }), r = S.rows.find((x) => x.id === 'c');
      assert.strictEqual(r.uncFrom, sf.uncFrom); assert.ok(S.warnings.some((w) => w.code === sf.warning), sf.warning);
      assert.strictEqual(r.label, 'offset uncertainty taken from this well\'s inputs');
      near(assert, at(r, 5000)[2], sf.at5000, 1e-4, 'SF 5,000'); near(assert, at(r, 3000)[2], sf.at3000, 1e-4, 'SF 3,000');
    },
  },
  {
    name: 'PU4 closest approach = a 0.1 ft brute-force scan on a curved offset (several reference points; distance within 0.01 ft)',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      const offRows = [[0, 0, 0], [1000, 0, 0], [1500, 15, 60], [2000, 30, 75], [2500, 45, 85], [4000, 45, 85]];
      const off = { id: 'o', name: 'o', kind: 'mc', rows: offRows, slot: { n_ft: 50, e_ft: -40 }, Zd: 0 };
      const refRows = [[0, 0, 0], [800, 0, 0], [1600, 20, 30], [3500, 40, 40]];
      const S = P.separation(app.toWin({ kind: 'mc', rows: refRows, slot: { n_ft: 0, e_ft: 0 }, Zd: 0 }), app.toWin([off]), { step: 100 }), r = S.rows[0];
      assert.ok(!S.unc && r.sfMin === null, 'no SF without the switch');
      const mo = W.WTS_wellbore.surveyMC(offRows), mr = W.WTS_wellbore.surveyMC(refRows);
      [400, 1200, 1700, 2300, 3000, 3500].forEach((m) => {
        const p = mr.at(m), P0 = [p.n, p.e, p.tvd];
        let best = Infinity;
        for (let x = 0; x <= mo.tdMd + 1e-9; x += 0.1) { const q = mo.at(x), d = Math.hypot(50 + q.n - P0[0], -40 + q.e - P0[1], q.tvd - P0[2]); if (d < best) best = d; }
        const l = at(r, m); assert.ok(l, 'ladder row at ' + m);
        assert.ok(Math.abs(l[1] - best) <= 0.01, 'cc at ' + m + ': ' + l[1] + ' vs brute force ' + best);
      });
      near(assert, r.ccMin_ft, Math.min(...r.ladder.map((x) => x[1])), 1e-12, 'ccMin = the ladder minimum');
    },
  },
  {
    name: 'PU5 exclusions: SAME_WELL, NO_SLOT, NO_DATUM, DATUM_MISMATCH, DATUM_CHANGED, TVD_SURVEY, NO_DEPTH, OTHER_PAD (each with a reason; passed through separation)',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      const s0 = { n_ft: 0, e_ft: 300, datumElev_ft: null };
      const wells = [
        well('me', true, { survey: vertical(5000), plan: plan({ n_ft: 0, e_ft: 0, datumElev_ft: null }) }),
        well('noslot', false, { survey: vertical(5000) }),
        well('nodatum', false, { survey: vertical(5000), plan: { slot: s0, datumAt: { datum: 'RKB', datumOffset_ft: 0 } } }, { wp_datum: 'RKB' }),
        well('mismatch', false, { survey: vertical(5000), plan: plan({ n_ft: 0, e_ft: 300, datumElev_ft: 85 }) }),
        well('changed', false, { survey: vertical(5000), plan: { slot: { n_ft: 0, e_ft: 300, datumElev_ft: 30 }, datumAt: { datum: 'RKB', datumOffset_ft: 0 } } }, { wp_datum: 'GL' }),
        well('tvd', false, { survey: [[0, 0], [5000, 4900]], plan: plan(s0) }),
        well('nodepth', false, { plan: plan(s0) }),
        well('ok', false, { survey: vertical(5000), plan: plan(s0) }),
        well('far', false, { survey: vertical(5000), plan: plan(s0) })
      ];
      const of = P.offsets(app.toWin({ wells, siblings: ['noslot', 'nodatum', 'mismatch', 'changed', 'tvd', 'nodepth', 'ok'] }));
      assert.strictEqual(of.scope, 'pad');
      const ex = {}; of.offsets.forEach((x) => { ex[x.id] = x.excluded || x.kind; if (x.excluded) assert.ok(x.reason, x.id + ' has a reason'); });
      assert.deepStrictEqual(ex, { me: 'SAME_WELL', noslot: 'NO_SLOT', nodatum: 'NO_DATUM', mismatch: 'DATUM_MISMATCH', changed: 'DATUM_CHANGED', tvd: 'TVD_SURVEY', nodepth: 'NO_DEPTH', ok: 'mc', far: 'OTHER_PAD' });
      const S = P.separation(P.reference(readM(W, wells[0])), of.offsets, {});
      assert.strictEqual(S.rows.length, 9, 'excluded wells listed'); assert.strictEqual(S.rows.find((x) => x.id === 'far').excluded, 'OTHER_PAD');
      near(assert, S.rows.find((x) => x.id === 'ok').ccMin_ft, 300, 1e-6, 'the one scanned well');
      // datumCheck codes on the live datum (rule V1)
      const dc = P.datumCheck(readM(W, wells[3]));
      assert.ok(!dc.ok && dc.codes.some((c) => c.code === 'DATUM_MISMATCH' && c.sev === 'error'), 'DATUM_MISMATCH ✗');
      const ch = P.datumCheck(readM(W, wells[4]));
      assert.ok(ch.ok && ch.codes.some((c) => c.code === 'DATUM_CHANGED' && c.sev === 'warn' && /entered below RKB/.test(c.msg)), 'DATUM_CHANGED ⚠ names the old datum'); assert.strictEqual(ch.Zd, 30);
    },
  },
  {
    name: 'PU6 off by default: no SF without the switch; UNC_OFF / UNC_NO_K / UNC_EMPTY; planOptions and DEFAULTS.planOpts unc false; no coefficient defaults',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      assert.strictEqual(W.WTS_wp_model.DEFAULTS.planOpts.unc, false); assert.strictEqual(P.planOptions({ planOpts: { unc: null } }).unc, false);
      assert.strictEqual(P.OPT_DEF.unc, false);
      assert.strictEqual(P.uncertainty([[0, 0, 0], [100, 0, 0]], null).code, 'UNC_OFF');
      assert.strictEqual(P.uncertainty([[0, 0, 0], [100, 0, 0]], app.toWin({ misalign_deg: 0.2 })).code, 'UNC_NO_K', 'k is never defaulted');
      assert.strictEqual(P.uncertainty([[0, 0, 0], [100, 0, 0]], app.toWin({ k: 2 })).code, 'UNC_EMPTY', 'no coefficient defaults');
      const ref = app.toWin({ kind: 'mc', rows: vertical(3000), slot: { n_ft: 0, e_ft: 0 }, Zd: 0, unc: UNC }), off = app.toWin([{ id: 'b', name: 'b', kind: 'mc', rows: vertical(3000), slot: { n_ft: 0, e_ft: 100 }, Zd: 0, unc: UNC }]);
      const S0 = P.separation(ref, off);
      assert.ok(!S0.unc && !S0.provisional && S0.rows[0].sfMin === null && S0.rows[0].verdict === null && S0.rows[0].ladder.every((x) => x[2] === null), 'centre-to-centre only');
      const S1 = P.separation(app.toWin({ kind: 'mc', rows: vertical(3000), slot: { n_ft: 0, e_ft: 0 }, Zd: 0, unc: null }), off, { unc: true });
      assert.ok(!S1.unc && S1.warnings.some((w) => w.code === 'UNC_INPUTS'), 'switch on without this well\'s inputs → distances only');
      // the first ladder row (both at the surface, σ_s 0) has r = 0: no SF there
      const S2 = P.separation(ref, off, { unc: true });
      assert.strictEqual(S2.rows[0].ladder[0][2], null, 'r_ref + r_off = 0 at the surface → no SF');
    },
  },
  {
    name: 'PU7 rule V1: z = TVD − Z_d — an RKB well (elevation 100 ft) and a GL well (20 ft) meet the same z at offMd = refMd − 80',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      const a = well('a', true, { survey: vertical(4000), plan: { slot: { n_ft: 0, e_ft: 0, datumElev_ft: 100 }, datumAt: { datum: 'RKB', datumOffset_ft: 0 } } }, { wp_datum: 'RKB' });
      const b = well('b', false, { survey: vertical(4000), plan: { slot: { n_ft: 60, e_ft: 80, datumElev_ft: 20 }, datumAt: { datum: 'GL', datumOffset_ft: 0 } } }, { wp_datum: 'GL' });
      const ref = P.reference(readM(W, a)); assert.strictEqual(ref.Zd, 100);
      const of = P.offsets(app.toWin({ wells: [a, b] })), ob = of.offsets.find((x) => x.id === 'b');
      assert.strictEqual(ob.Zd, 20);
      const r = P.separation(ref, of.offsets, {}).rows.find((x) => x.id === 'b');
      near(assert, r.ccMin_ft, 100, 1e-6, 'horizontal distance 100 ft (60, 80)');
      const l = at(r, 2000); near(assert, l[1], 100, 1e-6, 'same z at 2,000 ft');
      near(assert, r.offMd - r.atMd, -80, 0.06, 'offMd = refMd − 80 at the closest approach');
      // MSL well: Z_d = 0 (an elevation on MSL is DATUM_MISMATCH, PU5)
      assert.strictEqual(P.datumCheck(readM(W, well('m', true, { plan: plan({ n_ft: 0, e_ft: 0, datumElev_ft: null }) }))).Zd, F.DATUM_V1.msl.Zd);
    },
  },
  {
    name: 'PU8 separation of 20 wells of 150 stations (budget 50 ms, fail line 100 ms); the Job (one offset per step) = the direct result; cancel',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      const rows = []; for (let i = 0; i < 150; i++) rows.push([i * 80, Math.min(60, i * 0.8), 30 + i * 0.2]);
      const offs = []; for (let k = 0; k < 20; k++) offs.push({ id: 'o' + k, name: 'Offset ' + k, kind: 'mc', rows, slot: { n_ft: 30 * k, e_ft: 20 * k }, Zd: 0, unc: UNC });
      const ref = app.toWin({ kind: 'mc', rows, slot: { n_ft: 15, e_ft: -10 }, Zd: 0, unc: UNC }), O = app.toWin(offs);
      P.separation(ref, O, { unc: true });
      const ms = []; let S;
      for (let k = 0; k < 5; k++) { const t0 = process.hrtime.bigint(); S = P.separation(ref, O, { unc: true }); ms.push(Number(process.hrtime.bigint() - t0) / 1e6); }
      ms.sort((a, b) => a - b);
      assert.ok(ms[0] <= 100, 'separation 20 × 150: best of 5 ' + ms[0].toFixed(1) + ' ms (budget 50 ms; fail line 2 × the budget, as the repo --time gates)');
      assert.strictEqual(S.rows.length, 20);
      const job = P.job(app.toWin({ ref, offsets: offs, unc: true }));
      let n = 0, s; do { s = job.step(); n++; } while (!s.done && n < 100);
      assert.strictEqual(n, 20, 'one offset per step');
      assert.deepStrictEqual(J(job.result().rows), J(S.rows), 'Job = direct');
      const j2 = P.job(app.toWin({ ref, offsets: offs })); j2.step(); j2.cancel();
      assert.ok(j2.done() && j2.result() === null, 'cancelled: no result');
    },
  },
  {
    name: 'PU9 5.5 hierarchy (P-O5): the scan takes the pad siblings of the active well; "all wells" or a well with no pad takes every well',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan, WS = W.WTS_wells; built(W, assert);
      app.storage.setItem('wts_wellperf_model', JSON.stringify({ v: 1, survey: vertical(3000), plan: plan({ n_ft: 0, e_ft: 0, datumElev_ft: null }) }));
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: MSL }));
      const a = WS.active(), b = WS.create('B'); app.flush(60); const c = WS.create('C'); app.flush(60);
      assert.ok(b.ok && c.ok, 'wells');
      assert.ok(WS.switchTo(a).ok); app.flush(60);
      const scope0 = P.offsets(); assert.strictEqual(scope0.scope, 'all', 'no pad: all wells');
      assert.deepStrictEqual(J(scope0.offsets.map((x) => x.excluded || 'in').sort()), ['NO_INPUTS', 'NO_INPUTS', 'SAME_WELL'], 'the other wells are read (no inputs yet)');
      assert.ok(WS.addNode('field', 'Field A').ok && WS.addNode('pad', 'Pad 1', 'f1').ok, 'field and pad');
      assert.ok(WS.move(a, 'p1').ok && WS.move(b.id, 'p1').ok, 'a and b on the pad');
      const pad = P.offsets(); assert.strictEqual(pad.scope, 'pad');
      assert.strictEqual(pad.offsets.find((x) => x.id === c.id).excluded, 'OTHER_PAD', 'c is not on the pad');
      assert.strictEqual(pad.offsets.find((x) => x.id === b.id).excluded, 'NO_INPUTS', 'b is scanned');
      const all = P.offsets({ allWells: true }); assert.strictEqual(all.scope, 'all');
      assert.strictEqual(all.offsets.find((x) => x.id === c.id).excluded, 'NO_INPUTS', 'all wells: c is scanned');
    },
  },
];
