// Release 5.4 lane 5.4/L1 — the well model side of the planner (prism-build/49-calc-wp-model.js; docs/V5X-PLAN.md section 5.4 §3.1, §3.5, XR-7,
// Wave-0 correction W0-C4; fixture tests/_v5x-54-shapes.js DATUM_V1, DFIT_SURVEY_CAP).
//
//   PM1 'plan' appended after 'wcd' (XR-7); write({plan}) / read → M.plan, M.planOpts; wp_pl_* scalars; a record without plan reads with neither
//       key and stores no plan (W0-C4, lane record: M.planOpts only with a plan or a wp_pl_* scalar)
//   PM2 _planClean (planClean): caps (≤ 20 legs, ≤ 10 targets), ROWS_DROPPED, unusable legs / targets, tie forms, unc / adopted cleaning,
//       idempotent; the largest cleanable plan stays below the 16 kB cap
//   PM3 rule V1 inside the record: DATUM_MISMATCH (MSL datum with a slot elevation ≠ 0) — kept, warned on validate and write
//   PM4 toDfitSurvey: [[md, tvd]] below the model datum ≤ 2,000 rows (decimated above), the datum named, NO_SURVEY for a vertical well; round
//       trip fromDfit(toDfitSurvey) on a deviated well: TVD at every station ±0.01 ft
//   PM5 project round trip (payload → clear → open) keeps the plan
//   PM6 the live page without a plan: its model has no plan / planOpts
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-54-shapes.js'));

const WP = 'V54L1';
const J = (o) => JSON.parse(JSON.stringify(o));
const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want + ' (tol ' + tol + ')');
const PLAN = { tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: 2000 }, { type: 'toTarget', target: 'T1', dls: 3 }],
               targets: [{ id: 'T1', label: 'Top reservoir', n_ft: 2121.32, e_ft: 2121.32, tvd_ft: 9000, r_ft: 50 }],
               datumAt: { datum: 'RKB', datumOffset_ft: 0 }, slot: { n_ft: 10, e_ft: -20, datumElev_ft: 95 }, unc: null, adopted: null };
function mem() { const d = {}; return { getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, removeItem: (k) => { delete d[k]; } }; }
const built = (W, assert) => assert.ok(W.WTS_wp_plan && !W.WTS_wp_plan.NOT_BUILT && typeof W.WTS_wp_model.toDfitSurvey === 'function', '5.4/L1 built');

module.exports = [
  {
    name: 'PM1 plan appended after wcd; write({plan}) → M.plan + M.planOpts; wp_pl_* scalars; a record without plan reads without plan / planOpts and stores none',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model; built(W, assert);
      const TK = Mm.TABLE_KEYS; assert.deepStrictEqual(J(TK.slice(-3)), ['integrity', 'wcd', 'plan'], 'TABLE_KEYS tail');
      assert.deepStrictEqual(J(Mm.DEFAULTS.planOpts), { step: 100, dlsMax: 10, dlsEquip: null, vsAzi: null, unc: false, allWells: false, sfWarn: 1.5, od: null }, 'DEFAULTS.planOpts (P-O3, P-O8)');
      ['wp_pl_step', 'wp_pl_dlsMax', 'wp_pl_dlsEquip', 'wp_pl_vsAzi', 'wp_pl_unc', 'wp_pl_allWells', 'wp_pl_sfWarn', 'wp_pl_od'].forEach((id) => assert.ok(Mm.SCALARS[id] && /^planOpts\./.test(Mm.SCALARS[id].path), id));
      // without a plan: identical shape (no plan, no planOpts) and nothing stored
      const w0 = Mm.write(app.toWin({ survey: [[0, 0, 0], [5000, 10, 45]] }));
      assert.ok(w0.ok); const s0 = app.storage.getItem('wts_wellperf_model');
      assert.ok(!/"plan"/.test(s0), 'no plan key written'); const M0 = Mm.read();
      assert.ok(!('plan' in M0) && !('planOpts' in M0), 'read() of a record without plan: no plan, no planOpts');
      assert.ok(!('plan' in Mm.validate(JSON.parse(s0)).rec), 'validate adds no plan');
      // with a plan
      const w = Mm.write(app.toWin({ plan: PLAN }));
      assert.ok(w.ok, JSON.stringify(w.errors)); assert.deepStrictEqual(J(w.keys), ['plan']);
      const M = Mm.read();
      assert.deepStrictEqual(J(M.plan), J(Object.assign({ v: 1 }, PLAN)), 'the plan reads back cleaned (already clean)');
      assert.deepStrictEqual(J(M.planOpts), J(Mm.DEFAULTS.planOpts), 'planOpts defaults with a plan');
      assert.deepStrictEqual(J(M.well.survey), [[0, 0, 0], [5000, 10, 45]], 'other keys untouched');
      assert.ok(Object.isFrozen(M.plan), 'frozen like the rest of M');
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: { wp_pl_dlsMax: '8', wp_pl_unc: 'true', wp_pl_step: '', wp_pl_sfWarn: '1.2', wp_pl_od: '2.875' } }));
      const M2 = Mm.read(), po = W.WTS_wp_plan.planOptions(M2);
      assert.strictEqual(M2.planOpts.dlsMax, 8); assert.strictEqual(M2.planOpts.unc, true); assert.strictEqual(M2.planOpts.step, null, 'blank → null');
      assert.strictEqual(po.step, 100, 'blank → the engine default'); assert.strictEqual(po.sfWarn, 1.2); assert.strictEqual(po.od, 2.875);
      // a wp_pl_* scalar alone (plan deleted) still gives planOpts; WTS_wp_batch.key ignores it (not in fluid / res / well / surface / system / lift)
      Mm.write(app.toWin({ plan: null }));
      const M3 = Mm.read(); assert.ok(!('plan' in M3) && M3.planOpts.dlsMax === 8, 'plan removed, options kept');
    },
  },
  {
    name: 'PM6 the live Well Performance page without a plan: its model has neither plan nor planOpts (a wp_pl_* key without a value does not add them)',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model; built(W, assert);
      app.hook.nav('wellperf'); app.flush(30);
      assert.ok(app.el('wp_root'), 'page open');
      const M = W.WTS_wellperf_page.state().M;
      assert.ok(M && !('plan' in M) && !('planOpts' in M), 'page model: no plan, no planOpts');
      assert.ok(!('planOpts' in Mm.read({ scalars: { wp_pl_step: undefined, wp_pl_unc: undefined } })), 'undefined wp_pl_* values add nothing');
      assert.ok('planOpts' in Mm.read({ scalars: { wp_pl_step: '50' } }) && Mm.read({ scalars: { wp_pl_step: '50' } }).planOpts.step === 50, 'a value adds planOpts');
    },
  },
  {
    name: 'PM2 _planClean: ≤ 20 legs, ≤ 10 targets, ROWS_DROPPED, unusable legs / targets, tie forms, unc / adopted; idempotent; the largest plan < 16 kB',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model; built(W, assert);
      const legs = [];
      for (let i = 0; i < 22; i++) legs.push({ type: 'hold', len: 100 + i });
      legs.splice(3, 0, { type: 'curve', dls: 3 }, { type: 'warp' }, null, { type: 'toTarget', target: '', dls: 3 }, { type: 'sTarget', target: 'T1', dls: 2, dropDls: 2, incEnd: 95 });
      const targets = [];
      for (let i = 0; i < 13; i++) targets.push({ id: 'T' + (i % 12 + 1), n_ft: i, e_ft: 0, tvd_ft: 1000 + i });
      targets.push({ id: 'TX', n_ft: 'a', e_ft: 0, tvd_ft: 10 });
      const c = Mm.planClean(app.toWin({ tie: { fromSurveyMd: '1500' }, legs, targets, unc: { misalign_deg: '0.2', k: -1, extra: 5 }, adopted: { at: 1, hash16: 'xyz', n: 5 } }));
      assert.ok(c.rec, 'kept');
      assert.strictEqual(c.rec.legs.length, 20, '≤ 20 legs'); assert.ok(c.rec.legs.every((l) => l.type === 'hold'), 'unusable legs dropped');
      assert.strictEqual(c.rec.targets.length, 10, '≤ 10 targets'); assert.deepStrictEqual(J(c.rec.targets.map((t) => t.id)), ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10']);
      assert.strictEqual(c.rec.targets[0].r_ft, 0, 'r missing → 0 (hit at 0.5 ft)');
      assert.ok(c.warnings.filter((w) => w.code === 'ROWS_DROPPED').length === 2, 'ROWS_DROPPED for legs and targets');
      assert.deepStrictEqual(J(c.rec.tie), { fromSurveyMd: 1500 }, 'tie at a survey MD');
      assert.deepStrictEqual(J(c.rec.unc), { sigSurf_ft: null, misalign_deg: 0.2, azi_deg: null, depthScale: null, k: null }, 'unc: numbers ≥ 0 or null, no defaults, no extra keys');
      assert.strictEqual(c.rec.adopted, null, 'an adopted entry needs a 16-hex hash');
      const again = Mm.planClean(J(c.rec)); assert.deepStrictEqual(J(again.rec), J(c.rec), 'idempotent'); assert.strictEqual(again.warnings.length, 0, 'no warning the second time');
      const st = Mm.planClean(app.toWin({ tie: { md: 0, inc: 200, azi: 400 } }));
      assert.deepStrictEqual(J(st.rec.tie), { md: 0, inc: 0, azi: 40 }, 'surface tie: inclination 0–180, azimuth mod 360');
      const sl = Mm.planClean(app.toWin({ slot: { n_ft: 5, e_ft: 6 } })); assert.deepStrictEqual(J(sl.rec.slot), { n_ft: 5, e_ft: 6, datumElev_ft: null }, 'a plan with only a slot (vertical offset)');
      const ad = Mm.planClean(app.toWin({ adopted: { at: '2026-12-11T10:00:00Z', hash16: '0123456789abcdef', n: 85.7, prevHash16: 'nope' } }));
      assert.deepStrictEqual(J(ad.rec.adopted), { at: '2026-12-11T10:00:00Z', hash16: '0123456789abcdef', n: 85, prevHash16: null });
      // the largest plan the cleaner keeps (20 sTarget legs with 16-character ids, 10 targets with 40-character labels and 16-character ids)
      const big = { tie: { fromSurveyMd: 123456.789 }, legs: [], targets: [], unc: { sigSurf_ft: 1.23456789, misalign_deg: 1.23456789, azi_deg: 1.23456789, depthScale: 1.23456789e-3, k: 2.5758293 },
                    datumAt: { datum: 'RKB', datumOffset_ft: 12345.6789 }, slot: { n_ft: -123456.789123, e_ft: -123456.789123, datumElev_ft: 1234.56789 }, adopted: { at: 'x'.repeat(40), hash16: 'f'.repeat(16), n: 2000, prevHash16: 'e'.repeat(16) } };
      for (let i = 0; i < 20; i++) big.legs.push({ type: 'sTarget', target: 'ABCDEFGHIJKLMN' + String(i).padStart(2, '0'), dls: 1.23456789012345, dropDls: 1.23456789012345, incEnd: 12.3456789012345 });
      for (let i = 0; i < 10; i++) big.targets.push({ id: 'ABCDEFGHIJKLMN' + String(i).padStart(2, '0'), label: 'L'.repeat(60), n_ft: -123456.7891234567, e_ft: -123456.7891234567, tvd_ft: 23456.7891234567, r_ft: 123.456789012345 });
      const bc = Mm.planClean(app.toWin(big));
      assert.ok(bc.rec && JSON.stringify(bc.rec).length < Mm.PLAN_CAP, 'largest plan ' + JSON.stringify(bc.rec).length + ' B < 16 kB (PLAN_TOO_BIG is a guard only)');
      assert.strictEqual(bc.rec.targets[0].label.length, 40, 'labels ≤ 40 characters');
    },
  },
  {
    name: 'PM3 rule V1 inside the record: DATUM_MISMATCH for an MSL datum with a slot elevation ≠ 0 (kept, warned on validate and write); none otherwise',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model; built(W, assert);
      const bad = Object.assign({}, PLAN, { datumAt: { datum: 'MSL', datumOffset_ft: 0 }, slot: { n_ft: 0, e_ft: 0, datumElev_ft: 85 } });
      const v = Mm.validate(app.toWin({ v: 1, plan: bad }));
      assert.ok(v.warnings.some((x) => x.code === F.DATUM_V1.mslWithElev), 'validate warns ' + F.DATUM_V1.mslWithElev);
      assert.ok(v.rec.plan && v.rec.plan.slot.datumElev_ft === 85, 'kept (no silent change)');
      const w = Mm.write(app.toWin({ plan: bad })); assert.ok(w.ok && w.warnings.some((x) => x.code === 'DATUM_MISMATCH'), 'write warns');
      assert.ok(!Mm.validate(app.toWin({ v: 1, plan: PLAN })).warnings.length, 'RKB with an elevation: no warning');
      assert.ok(!Mm.validate(app.toWin({ v: 1, plan: Object.assign({}, PLAN, { datumAt: { datum: 'MSL', datumOffset_ft: 0 }, slot: { n_ft: 0, e_ft: 0, datumElev_ft: 0 } }) })).warnings.length, 'MSL with 0: no warning');
    },
  },
  {
    name: 'PM4 toDfitSurvey: [[md, tvd]] ≤ 2,000 rows below the model datum, NO_SURVEY when vertical; fromDfit(toDfitSurvey) round trip: TVD at every station ±0.01 ft',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model, P = W.WTS_wp_plan; built(W, assert);
      assert.strictEqual(Mm.toDfitSurvey().code, 'NO_SURVEY', 'vertical well');
      const D = P.design(app.toWin({ legs: P.templates.buildHold({ kopMd: 2000, bur: 3, target: 'T1' }), targets: [J(F.PL_F1_buildHold.input.target)] }));
      const A = P.adoptRows(D); assert.ok(Mm.write(app.toWin({ survey: A.rows })).ok);
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: { wp_datum: 'GL', wp_datumOff: '25' } }));
      const R = Mm.toDfitSurvey();
      assert.ok(R.ok); assert.strictEqual(R.n, A.rows.length); assert.strictEqual(R.decimated, 0); assert.ok(R.n <= F.DFIT_SURVEY_CAP);
      assert.deepStrictEqual(J(R.datum), { datum: 'GL', datumOffset_ft: 25 }, 'the model datum is named, not converted');
      assert.ok(R.rows.every((r) => r.length === 2), '[md, tvd]');
      const mc = W.WTS_wellbore.surveyMC(J(A.rows));
      R.rows.forEach((r, i) => { assert.strictEqual(r[0], A.rows[i][0], 'MD ' + i); near(assert, r[1], mc.stations[i].tvd, 1e-3, 'TVD ' + i); });
      near(assert, R.rows[R.rows.length - 1][1], 9000, 0.01, 'TD TVD');
      // round trip: DFIT test inputs → fromDfit → a second model → TVD at every station
      const fd = Mm.fromDfit(app.toWin({ id: 'd1', inputs: { survey: R.rows, strings: [{ id: 6.276, od: 7, topMd: 0, botMd: 9700 }], datumMd: 9600 } }));
      assert.ok(fd.ok); const s2 = mem(); assert.ok(Mm.write(fd.patch, { storage: s2 }).ok);
      const M2 = Mm.read({ storage: s2, scalars: fd.scalars }), Wb = W.WTS_wp_well.build(M2.well, { res: M2.res });
      assert.strictEqual(Wb.survey.kind, 'tvd');
      mc.stations.forEach((s) => near(assert, Wb.tvdAt(s.md), s.tvd, 0.01, 'round trip TVD at ' + s.md));
      // an MD·TVD survey passes through; a raw record above 2,000 MC rows is reduced to the DFIT cap
      const s3 = mem(); s3.setItem('wts_wellperf_model', JSON.stringify({ v: 1, survey: [[0, 0], [1000, 1000], [3000, 2900]] }));
      assert.deepStrictEqual(J(Mm.toDfitSurvey({ storage: s3 }).rows), [[0, 0], [1000, 1000], [3000, 2900]]);
      const big = []; for (let i = 0; i < 2500; i++) big.push([i * 4, Math.min(60, i * 0.03), 45]);
      const s4 = mem(); s4.setItem('wts_wellperf_model', JSON.stringify({ v: 1, survey: big }));
      const B = Mm.toDfitSurvey({ storage: s4 });
      assert.ok(B.ok && B.n === F.DFIT_SURVEY_CAP && B.decimated === 500 && B.warnings.some((w) => w.code === 'SURVEY_DECIMATED'), 'capped at 2,000');
      // a survey starting below 0 ft (inclined): its own MDs, no prepended surface row
      const s5 = mem(); s5.setItem('wts_wellperf_model', JSON.stringify({ v: 1, survey: [[1000, 5, 30], [2000, 15, 30]] }));
      assert.deepStrictEqual(J(Mm.toDfitSurvey({ storage: s5 }).rows.map((r) => r[0])), [1000, 2000]);
    },
  },
  {
    name: 'PM5 project round trip: the plan travels in the project file (payload → clear → open)',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model; built(W, assert);
      assert.ok(Mm.write(app.toWin({ plan: PLAN })).ok);
      const pay = JSON.parse(JSON.stringify(W.WTS_project._buildPayload()));
      app.storage.removeItem('wts_wellperf_model');
      assert.ok(!Mm.read().plan, 'cleared');
      W.WTS_project.loadFromObject(app.toWin(pay)); app.flush(100);
      assert.deepStrictEqual(J(Mm.read().plan), J(Object.assign({ v: 1 }, PLAN)), 'project round trip');
    },
  },
];
