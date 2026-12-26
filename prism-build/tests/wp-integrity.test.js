// Release 5.0 lane L5 — well integrity screening (docs/V5-PLAN.md §3.5, §4.5; fixture tests/_v5-l5-shapes.js INTEGRITY_CASES,
// TUBULAR_RATING_FIELDS, A52_1).
//
//   WI1 L5-BURST-1: Barlow 87.5 % wall on 13-3/8" 68 lb/ft (wall from WTS_tubulars) at 80 ksi = 5,024.3 psi (5,020 rounded); rating()
//       returns the TUBULAR_RATING_FIELDS (source 'barlow'; an entered value → 'table'); table / collapse values stay null (O2).
//   WI2 L5-MAASP-1: shoe 1,410 / burst 4,563.64 / wellhead 5,000 → governing shoe, MAASP 1,410; every limit listed with a basis;
//       verified:false, the provisional label and "screening — not a design certification".
//   WI3 hydrostatic terms (hand): burst with a back-up gradient at the annulus bottom, collapse of an evacuated inner string, DFIT
//       closure gradient as the shoe FG (provisional), negative MAASP warned, refusals without a gradient / any limit.
//   WI4 sustained casing pressure log: bleed-down Δp, build-up rate, p at 24 h (interpolated), recovered fraction (hand arithmetic).
//   WI5 A52-1: TABLE_KEYS appends 'integrity' after 'dyn'; a record without it validates / reads byte-identically (L5-A52-ID); write →
//       read → project payload → open → read keeps it incl. an unknown sub-key v52 (L5-A52-RT); > 24 kB dropped with INTEGRITY_TOO_BIG.
//   WI6 the card on Well Performance step ①: inputs, a write into the integrity key, results with the governing limit, provisional
//       verdict, report capture of the rbox, Metric labels.
'use strict';

const S = require('./_v5-l5-shapes.js');
const WP = 'V5L5';
const PROV = 'provisional — not verified against a published example';
const near = (a, b, tol, m, assert) => assert.ok(Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b);
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();

module.exports = [
  {
    name: 'WI1 L5-BURST-1: Barlow 87.5 % wall, 13-3/8" 68 lb/ft at 80 ksi = 5,024.3 psi (5,020 rounded); rating() fields and sources',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity, c = S.INTEGRITY_CASES.find((x) => x.id === 'L5-BURST-1');
      assert.ok(I && !I.NOT_BUILT && !(app.win.__V5_STUBS || []).includes('WTS_wp_integrity'), 'built, not the stub');
      const b = I.barlow(c.input.od_in, c.input.wall_in, c.input.Yp_psi);
      near(b, c.expected.burst_psi, c.tol, 'Barlow', assert);
      assert.strictEqual(Math.round(b / 10) * 10, c.expected.burst_round10_psi);
      // hand: 0.875 · 2 · 80,000 · 0.480 / 13.375
      near(b, 0.875 * 2 * 80000 * 0.48 / 13.375, 1e-9, 'hand formula', assert);
      const r = I.rating({ key: 'casing-13.375-68', grade: 'N80' });
      Object.keys(S.TUBULAR_RATING_FIELDS).forEach((k) => assert.ok(k in r, 'rating field ' + k));
      assert.strictEqual(r.wall_in, 0.48, 'wall from WTS_tubulars');
      assert.strictEqual(r.Yp_psi, 80000); assert.strictEqual(r.source, 'barlow'); near(r.burst_psi, 5024.3, 0.1, 'rating burst', assert);
      assert.strictEqual(r.collapse_psi, null, 'collapse null until API TR 5C3 (L5-COLLAPSE expected:null)');
      // the ratings live in WTS_wp_integrity.rating, not on WTS_tubulars: wellperf-identity FI6 compares the whole catalogue namespace with
      // the frozen v4.2 copy, so neither entry fields nor a new member can be added there (plan §3.5 deviation, recorded in §10.5)
      assert.ok(!('burst_psi' in app.win.WTS_tubulars.find('casing-13.375-68')) && !('rating' in app.win.WTS_tubulars), 'catalogue unchanged (FI6)');
      const t = I.rating({ key: 'casing-13.375-68', grade: 'N80', burst_psi: 5020 });
      assert.strictEqual(t.source, 'table'); assert.strictEqual(t.burst_psi, 5020);
      assert.strictEqual(I.barlow(0, 0.5, 80000), null, 'refuses a bad pipe');
      assert.strictEqual(S.INTEGRITY_CASES.find((x) => x.id === 'L5-BURST-TABLE').expected, null, 'the table case stays open (O2)');
    },
  },
  {
    name: 'WI2 L5-MAASP-1: shoe 1,410 · burst 4,563.64 · wellhead 5,000 → shoe governs, MAASP 1,410; every limit with a basis; provisional screening',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity, c = S.INTEGRITY_CASES.find((x) => x.id === 'L5-MAASP-1');
      const R = I.compute(null, c.input);
      assert.ok(R.ok, JSON.stringify(R.errors));
      assert.strictEqual(R.verified, false); assert.strictEqual(R.provisional, PROV); assert.strictEqual(R.label, 'screening — not a design certification');
      const A = R.annuli[0];
      assert.deepStrictEqual(JSON.parse(JSON.stringify(A.limits.map((l) => l.kind))).sort(), Object.keys(c.expected.limits).sort(), 'every limit listed');
      Object.keys(c.expected.limits).forEach((k) => near(A.limits.find((l) => l.kind === k).psi, c.expected.limits[k], c.tol, k, assert));
      A.limits.forEach((l) => assert.ok(l.basis && l.basis.length > 10, 'basis text ' + l.kind));
      assert.strictEqual(A.governing, c.expected.governing);
      near(A.maasp_psi, c.expected.maasp_psi, c.tol, 'MAASP', assert);
      // hand: 9.0 ppg × 0.052 = 0.468 psi/ft; (0.75 − 0.468) × 5,000 = 1,410; 5,020 / 1.1 = 4,563.64
      near((0.75 - 9.0 * 0.052) * 5000, 1410, 1e-9, 'hand shoe', assert);
      assert.ok(R.warnings.some((w) => w.code === 'NO_BACKUP'), 'surface-only burst is said');
      // the same case with the density in ppg
      const R2 = I.compute(null, Object.assign({}, c.input, { G_ann_psi_ft: undefined, ann_ppg: 9.0 }));
      near(R2.annuli[0].maasp_psi, 1410, 1e-6, 'ppg input', assert);
    },
  },
  {
    name: 'WI3 hydrostatic terms, DFIT closure gradient as the shoe FG, negative MAASP and refusals (hand arithmetic)',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_wp_integrity;
      // burst at the bottom: G_ann 0.468, back-up 0.433 over 8,000 ft → 5,020/1.1 − 0.035·8,000 = 4,283.64
      let R = I.compute(null, { G_ann_psi_ft: 0.468, G_back_psi_ft: 0.433, bottom_tvd_ft: 8000, outer_burst_psi: 5020, DF_burst: 1.1 });
      near(R.annuli[0].limits[0].psi, 5020 / 1.1 - 0.035 * 8000, 0.01, 'burst at depth', assert);
      // back-up heavier than the annulus fluid: the surface governs (no negative hydrostatic credit)
      R = I.compute(null, { G_ann_psi_ft: 0.40, G_back_psi_ft: 0.465, bottom_tvd_ft: 8000, outer_burst_psi: 5020, DF_burst: 1.1 });
      near(R.annuli[0].limits[0].psi, 4563.64, 0.01, 'burst at surface', assert);
      // collapse of an evacuated inner string (G_in 0): 7,500 − 0.468·8,000 = 3,756
      R = I.compute(null, { G_ann_psi_ft: 0.468, bottom_tvd_ft: 8000, inner_collapse_psi: 7500 });
      near(R.annuli[0].limits.find((l) => l.kind === 'collapse').psi, 7500 - 0.468 * 8000, 0.01, 'collapse', assert);
      // DFIT closure gradient (provisional lower bound)
      W.WTS_state = W.WTS_state || {}; W.WTS_state.dfit = { ok: true, closureGrad: 0.70 };
      R = I.compute(null, { G_ann_psi_ft: 0.468, shoe_tvd_ft: 5000, FG_psi_ft: 0.75, FG_source: 'dfit' });
      near(R.annuli[0].maasp_psi, (0.70 - 0.468) * 5000, 0.01, 'DFIT FG', assert);
      assert.ok(/DFIT closure gradient/.test(R.annuli[0].limits[0].basis) && /provisional/.test(R.annuli[0].limits[0].basis));
      delete W.WTS_state.dfit;
      R = I.compute(null, { G_ann_psi_ft: 0.468, shoe_tvd_ft: 5000, FG_psi_ft: 0.75, FG_source: 'dfit' });
      assert.ok(R.warnings.some((w) => w.code === 'NO_DFIT_FG'));
      near(R.annuli[0].maasp_psi, 1410, 0.01, 'falls back to the entered FG', assert);
      R = I.compute(null, { G_ann_psi_ft: 0.80, shoe_tvd_ft: 5000, FG_psi_ft: 0.75 });
      assert.ok(R.warnings.some((w) => w.code === 'MAASP_NEGATIVE') && R.annuli[0].maasp_psi < 0);
      R = I.compute(null, { annuli: [{ name: 'A' }] });
      assert.ok(!R.ok && /gradient/.test(R.errors[0]), 'no gradient refused');
      R = I.compute(null, { G_ann_psi_ft: 0.468 });
      assert.ok(!R.ok && /no limit/.test(R.errors[0]), 'no limit refused');
      assert.ok(!I.compute(null, {}).ok, 'nothing entered');
    },
  },
  {
    name: 'WI4 sustained casing pressure: bleed-down Δp, build-up rate, p at 24 h, recovered fraction (hand arithmetic)',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity;
      const R = I.sustained([{ t_h: 0, p_psig: 850 }, { t_h: 0.5, p_psig: 100, event: 'bleed', vol_bbl: 2.5 }, { t_h: 12.5, p_psig: 400 }, { t_h: 36.5, p_psig: 820 }]);
      assert.ok(R.ok);
      assert.strictEqual(R.bleed[0].dp_psi, 750); assert.strictEqual(R.bleed[0].vol_bbl, 2.5); assert.strictEqual(R.bleed[0].hours, 0.5);
      const b = R.buildUp[0];
      near(b.rate_psi_h, (820 - 100) / 36, 0.01, 'rate', assert);
      near(b.p24_psig, 400 + (820 - 400) * (24.5 - 12.5) / 24, 0.01, 'p at 24 h', assert);   // = 610
      near(b.recovered_frac, (820 - 100) / (850 - 100), 0.001, 'recovered', assert);
      assert.ok(R.warnings.some((w) => w.code === 'SCP_REBUILDS'), '96 % rebuild = sustained casing pressure');
      assert.ok(I.sustained([{ t_h: 0, p_psig: 1 }]).ok === false);
      assert.ok(I.sustained([{ t_h: 0, p_psig: 100 }, { t_h: 1, p_psig: 120 }]).warnings.some((w) => w.code === 'NO_BLEED'));
    },
  },
  {
    name: 'WI5 A52-1: integrity appended after dyn; a record without it reads byte-identically; round trip with an unknown sub-key; 24 kB cap',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model;
      const TK = Mm.TABLE_KEYS, i = TK.indexOf('integrity');
      // appended after dyn; only the keys of later releases follow it, in order (XR-7: 5.3 'wcd', then 5.4 'plan')
      assert.ok(i === TK.indexOf('dyn') + 1 && TK.slice(i + 1).every((k, j) => k === ['wcd', 'plan'][j]), 'appended after dyn: ' + TK.join(','));
      // L5-A52-ID: a 4.8.1 record (no integrity) validates and reads the same as without the amendment
      const rec = { v: 1, survey: [[0, 0], [8000, 8000]], strings: [{ kind: 'tubing', id: 2.441, od: 2.875, topMd: 0, botMd: 7900 }], flowline: [], tests: [] };
      const v = Mm.validate(rec);
      assert.ok(!('integrity' in v.rec), 'validate adds no integrity key');
      app.storage.setItem('wts_wellperf_model', JSON.stringify(rec));
      const noMeta = (m) => JSON.stringify(Object.assign({}, JSON.parse(JSON.stringify(m)), { meta: undefined, integrity: undefined }));
      const M0 = JSON.stringify(Mm.read());
      assert.ok(!/"integrity"/.test(M0), 'read() has no integrity key');
      // write → read → project payload → open → read (L5-A52-RT), with an unknown sub-key of a later release
      const integ = { v: 1, annuli: [{ name: 'A', G_ann_psi_ft: 0.468, shoe_tvd_ft: 5000, FG_psi_ft: 0.75 }], v52: { loads: [1, 2, 3] } };
      const w = Mm.write({ integrity: integ });
      assert.ok(w.ok, JSON.stringify(w.errors));
      const M1 = Mm.read();
      assert.deepStrictEqual(JSON.parse(JSON.stringify(M1.integrity)), integ, 'read keeps it (v52 passes through)');
      assert.strictEqual(noMeta(M1), noMeta(JSON.parse(M0)), 'the rest of the model is unchanged');
      const pay = JSON.parse(JSON.stringify(W.WTS_project._buildPayload()));
      app.storage.removeItem('wts_wellperf_model');
      assert.ok(!Mm.read().integrity, 'cleared');
      W.WTS_project.loadFromObject(app.toWin(pay)); app.flush(50);
      assert.deepStrictEqual(JSON.parse(JSON.stringify(Mm.read().integrity)), integ, 'project round trip keeps integrity');
      // over 24 kB: dropped with INTEGRITY_TOO_BIG; the other keys are written
      const big = { v: 1, annuli: [{ name: 'A', G_ann_psi_ft: 0.468, wellhead_psi: 5000 }], pad: 'x'.repeat(25000) };
      const w2 = Mm.write({ integrity: big });
      assert.ok(w2.ok && w2.warnings.some((x) => x.code === 'INTEGRITY_TOO_BIG'), 'TOO_BIG warning');
      assert.ok(!Mm.read().integrity, 'dropped');
      assert.strictEqual(S.A52_1.capBytes, 24576);
      // the delegate shape: validateRec cleans numbers and passes unknown keys
      const vr = W.WTS_wp_integrity.validateRec({ annuli: [{ name: 'A<b>', G_ann_psi_ft: '0.5' }], v52: 1 });
      assert.ok(vr.ok && vr.rec.annuli[0].G_ann_psi_ft === 0.5 && vr.rec.v52 === 1 && !/</.test(vr.rec.annuli[0].name));
    },
  },
  {
    name: 'WI6 the Well Performance annuli card (step ③ since 6.5): inputs → integrity key → governing limit, provisional verdict, Metric labels',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      app.storage.removeItem('wts_wellperf_model');
      app.hook.nav('wellperf'); app.flush(60);
      const card = app.el('wpv_int_card');
      assert.ok(card, 'the card is mounted');
      assert.ok(card.closest('#wp_step_3 [data-wts-sub="annuli"]'), 'step ③ Well, Annuli (6.5)');
      const set = (id, v) => { const e = app.el(id); e.value = String(v); app.fire(e, 'change'); app.flush(10); };
      set('wpv_int_A_G_ann_psi_ft', 0.468); set('wpv_int_A_shoe_tvd_ft', 5000); set('wpv_int_A_FG_psi_ft', 0.75);
      set('wpv_int_A_outer_burst_psi', 5020); set('wpv_int_A_DF_burst', 1.1); set('wpv_int_A_wellhead_psi', 5000);
      const M = W.WTS_wp_model.read();
      assert.ok(M.integrity && M.integrity.annuli[0].shoe_tvd_ft === 5000, 'written to the integrity key');
      const res = txt(app.el('wpv_int_res'));
      assert.match(res, /shoe \(governing\)/); assert.match(res, /MAASP annulus A\s*1,?410/);
      assert.ok(res.indexOf(PROV) !== -1 && /not a design certification/.test(res), 'provisional screening verdict');
      // Metric: the pressure labels follow the unit system
      W.WTS_units.setSystem('metric'); app.flush(40);
      app.hook.nav('home'); app.flush(10); app.hook.nav('wellperf'); app.flush(60);
      assert.match(txt(app.el('wpv_int_res')), /kPa/);
      W.WTS_units.setSystem('imperial'); app.flush(40);
    },
  },
  {
    name: 'WI7 the card writes only the edited field: a unit switch in place or a record changed underneath (well switch / project open) never re-reads stale text; not autosaved twice',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model;
      app.storage.removeItem('wts_wellperf_model');
      app.hook.nav('home'); app.flush(10); app.hook.nav('wellperf'); app.flush(60);
      const set = (id, v) => { const e = app.el(id); e.value = String(v); app.fire(e, 'change'); app.flush(10); };
      set('wpv_int_A_G_ann_psi_ft', 0.468); set('wpv_int_A_shoe_tvd_ft', 5000); set('wpv_int_A_FG_psi_ft', 0.75); set('wpv_int_A_wellhead_psi', 5000);
      // unit switch on the page (no revisit), then one edit: the shoe TVD and the MAASP stay as stored
      W.WTS_units.setSystem('metric'); app.flush(80);
      assert.ok(Math.abs(parseFloat(app.el('wpv_int_A_shoe_tvd_ft').value) - 1524) < 0.01, 'the input is refilled in m: ' + app.el('wpv_int_A_shoe_tvd_ft').value);
      set('wpv_int_A_wellhead_psi', 34473.8);   // kPa
      const a = Mm.read().integrity.annuli[0];
      assert.strictEqual(a.shoe_tvd_ft, 5000, 'shoe TVD unchanged (was re-read as 5,000 m)');
      assert.ok(Math.abs(a.wellhead_psi - 34473.8 / 6.89476) < 0.01, 'the edited field from kPa');
      assert.ok(Math.abs(W.WTS_wp_integrity.compute(Mm.read()).annuli[0].maasp_psi - 1410) < 1e-6, 'MAASP unchanged');
      // the SCP log and the gradients read the display units: 5,860.5 kPa(g) = 850 psig; 10.587 kPa/m = 0.468 psi/ft
      const ta = app.el('wpv_int_scp'); ta.value = '0 5860.546\n0.5 689.476 bleed'; app.fire(ta, 'change'); app.flush(10);
      const sc = Mm.read().integrity.scp;
      assert.ok(Math.abs(sc[0].p_psig - 850) < 0.01 && Math.abs(sc[1].p_psig - 100) < 0.01 && sc[1].event === 'bleed', 'SCP from kPa(g): ' + JSON.stringify(sc));
      assert.ok(Math.abs(parseFloat(app.el('wpv_int_A_G_ann_psi_ft').value) - 0.468 * 6.894757293168361 / 0.3048) < 1e-3, 'gradient shown in kPa/m');
      W.WTS_units.setSystem('imperial'); app.flush(80);
      // the record changes underneath (another well / a project): the card refills from it; an edit keeps the new record's fields
      Mm.write({ integrity: { v: 1, annuli: [{ name: 'A', G_ann_psi_ft: 0.5, shoe_tvd_ft: 8000, FG_psi_ft: 0.8 }] } }); app.flush(80);
      assert.strictEqual(app.el('wpv_int_A_shoe_tvd_ft').value, '8000', 'refilled from the new record');
      set('wpv_int_A_wellhead_psi', 6000);
      const b = Mm.read().integrity.annuli[0];
      assert.ok(b.shoe_tvd_ft === 8000 && b.G_ann_psi_ft === 0.5 && b.FG_psi_ft === 0.8 && b.wellhead_psi === 6000, 'the other fields are the new record\'s: ' + JSON.stringify(b));
      // the card is not page-autosaved (the model key is its one store)
      if (W.WTS_pageAutosave && typeof W.WTS_pageAutosave.flush === 'function') W.WTS_pageAutosave.flush();
      app.flush(1200);
      assert.ok(!/wpv_int_/.test(app.storage.getItem('wts_page_wellperf') || ''), 'no wpv_int_ control in wts_page_wellperf');
    },
  },
];
