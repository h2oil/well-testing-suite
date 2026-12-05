// Release 5.2 "Test string and well integrity" — Wave 0 (docs/V5X-PLAN.md §5.2.9, records §5.2.14; fixture tests/_v5x-52-shapes.js).
//
//   X52-1 the fixture is pinned (SHA-256 of the LF text + VERSION; a change goes through the lead: record + VERSION bump + new pin, also in
//         v5-shapes.test.js V5S8) and is plain data with unique case ids.
//   X52-2 amendment A52-1 (XR-8, O52-9): 'integrity' is in WTS_wp_model.TABLE_KEYS; write → read → project payload → open → read keeps the 5.2
//         sub-keys and v52; the 5.0 Well Performance card's save keeps them; WTS_integrity_page.write replaces only its sub-keys, keeps the 5.0
//         annuli and fires wts:wellperf-model-changed then wts:integrity-changed {keys} (W0-C4).
//   X52-3 FIXTURE_RECORD + FIXTURE_SCALARS → WTS_wp_model.read() = FIXTURE_MODEL (W0-C1); the shipped well builder gives TVD = MD, the tubing
//         shoe 10,000 ft and the mid-perforation 10,150 ft; the PIPES keys are WTS_tubulars rows with the fixture dimensions.
//   X52-4 shipped shapes the 5.2 contracts assume (W52-C2 … C7, W0-C2 / C3 / C5 / C6): the 5.0 namespace is a merge (not NOT_BUILT) with GRADES /
//         rating / compute; M52-MAASP-A through the shipped compute(); rating() of the casing = Barlow 7,240, collapse null; shutIn(M).sithp on the
//         fixture well; WTS_testlog.periods() rows are indices of computed rows with whp_psig / csg_psig / wht_F; the k / U unit categories; the
//         5.1 wellintegrity built-in has the anchor section; WTS_tubulars has no rating fields.
//   X52-5 every 5.2 function exists — built, or a Wave-0 stub (fn.NOT_BUILT, answers NOT_BUILT, its file's name in __V5_STUBS); the page registry
//         entry (route integrity, group Well Test & Flowlines) and the extension host WTS_integrity_ext.
//   X52-6 every engineering value of CASES re-computed by hand arithmetic (independent of any engine) within its tolerance.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WP = 'V52W0';
const DIR = __dirname;
const FILE = '_v5x-52-shapes.js';
const PIN = { version: 'v5x-52-4', sha256: '2e757342cf5ed254cb0d9ab3eb5941f0b122856d3baf4a90e7462626b172a54f' };
const F = require(path.join(DIR, FILE));
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
const J = (o) => JSON.parse(JSON.stringify(o));
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');
const caseOf = (id) => F.CASES.find((c) => c.id === id);
// 5.2 functions per Wave-0 stub name (the lane's file; the name is listed in __V5_STUBS while any of them is a stub)
const FNS52 = {
  'WTS_wp_integrity:loads': { file: '49-calc-wp-integ-loads.js', lane: '5.2/L1', fns: ['ratings', 'sithp', 'bendingStress', 'loads', 'triaxial'] },
  'WTS_wp_integrity:tsf': { file: '49-calc-wp-integ-tsf.js', lane: '5.2/L2', fns: ['stringForces', 'annulusTemps', 'steps.fromTestlog'] },
  'WTS_wp_integrity:apb': { file: '49-calc-wp-integ-apb.js', lane: '5.2/L3', fns: ['apb'] }
};
const EXT52 = { tsf: { file: '49-calc-integ-tsfui.js', lane: '5.2/L2', tab: 4 }, apb: { file: '49-calc-integ-apbui.js', lane: '5.2/L3', tab: 5 } };
const fnAt = (ns, dotted) => dotted.split('.').reduce((o, k) => (o == null ? o : o[k]), ns);

module.exports = [
  {
    name: 'X52-1 the 5.2 fixture is pinned (SHA-256 + VERSION v5x-52-4) and is plain data with unique case ids',
    wp: WP,
    opts: false,
    run(app, assert) {
      assert.strictEqual(sha(FILE), PIN.sha256, FILE + ' changed: a contract change needs a §5.2.14 record, a VERSION bump and a new pin (here and in v5-shapes V5S8)');
      assert.strictEqual(F.VERSION, PIN.version);
      const hasFn = (o) => typeof o === 'function' || (o && typeof o === 'object' && Object.keys(o).some((k) => hasFn(o[k])));
      assert.ok(!hasFn(F), 'plain data');
      const ids = F.CASES.map((c) => c.id);
      assert.strictEqual(new Set(ids).size, ids.length, 'unique case ids');
      assert.deepStrictEqual(F.STORAGE.subKeys, ['df', 'ratings', 'fluids', 'packer', 'loads', 'steps', 'apb', 'annT']);
      assert.strictEqual(F.RBOX_TITLES.length, 10, 'ten frozen result boxes (§5.2.5)');
      assert.deepStrictEqual(F.TEMPLATE.section.blocks.include, F.RBOX_TITLES, 'the template block list = the frozen rbox titles (XR-1)');
    },
  },
  {
    name: 'X52-2 A52-1: integrity in TABLE_KEYS; the 5.2 sub-keys survive write / read / project round trip and the 5.0 card save; the sub-key writer and its events',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model, P = W.WTS_integrity_page;
      assert.ok(Mm.TABLE_KEYS.indexOf('integrity') >= 0, 'A52-1: integrity in TABLE_KEYS (' + Mm.TABLE_KEYS.join(',') + ')');
      // write → read keeps the 5.2 record (the 5.0 delegate keeps unknown sub-keys and v52)
      const w = Mm.write(J(F.FIXTURE_RECORD));
      assert.ok(w.ok, JSON.stringify(w.errors));
      const I1 = J(Mm.read().integrity);
      assert.deepStrictEqual(I1, J(F.FIXTURE_MODEL.integrity), 'read keeps integrity incl. v52 and every 5.2 sub-key');
      // project payload → clear → open → read
      const pay = J(W.WTS_project._buildPayload());
      app.storage.removeItem('wts_wellperf_model');
      assert.ok(!Mm.read().integrity, 'cleared');
      W.WTS_project.loadFromObject(app.toWin(pay)); app.flush(50);
      assert.deepStrictEqual(J(Mm.read().integrity), I1, 'project round trip keeps it');
      // the 5.0 Well Performance step ① card writes one annulus field by cloning the stored record → the 5.2 sub-keys stay
      const card = W.WTS_wellperf_ext.integrity;
      const el = { id: 'wpv_int_A_G_ann_psi_ft', value: '0.4472', getAttribute: (k) => ({ 'data-int': 'A', 'data-f': 'G_ann_psi_ft' })[k] || null };
      assert.strictEqual(card.change(el), true, 'the 5.0 card handles its control');
      const I2 = J(Mm.read().integrity);
      assert.strictEqual(I2.annuli[0].G_ann_psi_ft, 0.4472, 'the 5.0 card wrote its field');
      ['v52'].concat(F.STORAGE.subKeys).forEach((k) => assert.deepStrictEqual(I2[k], I1[k], 'the 5.0 card keeps ' + k));
      // WTS_integrity_page.write: only the named sub-keys, the 5.0 annuli kept, events in order
      assert.strictEqual(typeof P.write, 'function', 'WTS_integrity_page.write (final at Wave 0)');
      const ev = [];
      app.document.addEventListener('wts:wellperf-model-changed', (e) => ev.push(['model', J(e.detail)]));
      app.document.addEventListener('wts:integrity-changed', (e) => ev.push(['integrity', J(e.detail)]));
      const r = P.write({ apb: { annuli: [{ name: 'A', V_bbl: 200 }], chain: [] }, nonsense: 1 });
      assert.ok(r.ok, JSON.stringify(r.errors));
      assert.deepStrictEqual(J(r.keys), ['apb'], 'only 5.2 sub-keys are written');
      const I3 = J(Mm.read().integrity);
      assert.deepStrictEqual(I3.apb, { annuli: [{ name: 'A', V_bbl: 200 }], chain: [] });
      assert.deepStrictEqual(I3.annuli, I2.annuli, '5.0 annuli kept');
      assert.ok(!('nonsense' in I3), 'unknown patch keys ignored');
      F.STORAGE.subKeys.filter((k) => k !== 'apb').forEach((k) => assert.deepStrictEqual(I3[k], I2[k], k + ' kept'));
      assert.deepStrictEqual(ev.map((x) => x[0]), ['model', 'integrity'], 'wts:wellperf-model-changed, then wts:integrity-changed');
      assert.deepStrictEqual(ev[1][1], { keys: ['apb'] });
      // null removes a sub-key; nothing to write → NO_KEYS and no event
      assert.ok(P.write({ apb: null }).ok);
      assert.ok(!('apb' in J(Mm.read().integrity)), 'null removes the sub-key');
      const n = ev.length;
      assert.strictEqual(P.write({ v52: 2 }).code, 'NO_KEYS');
      assert.strictEqual(ev.length, n, 'no event without a write');
      // W0-C8: above the 24 kB cap the writer refuses — the stored record (5.0 annuli included) stays, no event
      const before = JSON.stringify(Mm.read().integrity);
      const big = P.write({ steps: [{ id: 's1', kind: 'custom', note: 'x'.repeat(25000) }] });
      assert.strictEqual(big.ok, false); assert.strictEqual(big.code, 'INTEGRITY_TOO_BIG');
      assert.strictEqual(JSON.stringify(Mm.read().integrity), before, 'nothing written');
      assert.strictEqual(ev.length, n, 'no event on a refusal');
    },
  },
  {
    name: 'X52-3 FIXTURE_RECORD + FIXTURE_SCALARS → read() = FIXTURE_MODEL; the shipped well builder and the PIPES catalogue rows',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model;
      app.storage.setItem('wts_wellperf_model', JSON.stringify(F.FIXTURE_RECORD));
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
      const M = J(Mm.read());
      assert.strictEqual(M.meta.status, 'ok');
      assert.deepStrictEqual(M.well.survey, F.FIXTURE_MODEL.well.survey, 'survey rows [md, inc, azi]');
      assert.deepStrictEqual(M.well.strings, F.FIXTURE_MODEL.well.strings, 'strings');
      assert.strictEqual(M.well.perfTopMd, F.FIXTURE_MODEL.well.perfTopMd);
      assert.strictEqual(M.well.perfBotMd, F.FIXTURE_MODEL.well.perfBotMd);
      Object.keys(F.FIXTURE_MODEL.well.heat).forEach((k) => assert.strictEqual(M.well.heat[k], F.FIXTURE_MODEL.well.heat[k], 'heat.' + k));
      assert.strictEqual(M.res.pr, F.FIXTURE_MODEL.res.pr, 'p̄r psia');
      near(assert, M.res.pr - F.PATM, 5000, 1e-9, 'p̄r = 5,000 psig with PATM 14.696');
      assert.deepStrictEqual(M.integrity, J(F.FIXTURE_MODEL.integrity), 'integrity');
      // the shipped validate() drops object survey rows — the v5x-52-2 shape (W0-C1)
      assert.strictEqual(Mm.validate({ v: 1, survey: [{ md: 0, inc: 0, azi: 0 }, { md: 10300, inc: 0, azi: 0 }] }).rec.survey.length, 0, 'object rows are not the model shape');
      const Wb = W.WTS_wp_well.build(Mm.read().well, { res: Mm.read().res, fluidType: 'oil' });
      assert.ok(Wb.ok, JSON.stringify(Wb.errors));
      assert.strictEqual(Wb.tvdAt(10000), 10000, 'vertical: TVD = MD at the packer');
      assert.strictEqual(Wb.nodes.tubingShoeMd, 10000);
      assert.strictEqual(Wb.nodes.midPerfMd, 10150);
      Object.keys(F.PIPES).forEach((k) => {
        const p = F.PIPES[k], e = W.WTS_tubulars.find(p.key);
        assert.ok(e, p.key + ' in WTS_tubulars');
        assert.deepStrictEqual([e.od, e.id, e.wall], [p.od_in, p.id_in, p.wall_in], p.key + ' dimensions');
      });
    },
  },
  {
    name: 'X52-4 shipped shapes: 5.0 namespace merge, M52-MAASP-A on compute(), rating(), shutIn, testlog periods, k / U categories, template anchor, tubulars',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_wp_integrity;
      // W52-C2 / W0-C3: the 5.0 file merged into the namespace the 5.2 stubs created; GRADES / validateRec are the 5.0 ones
      assert.ok(!I.NOT_BUILT, 'the namespace never carries NOT_BUILT');
      ['compute', 'sustained', 'validateRec', 'barlow', 'rating'].forEach((f) => assert.strictEqual(typeof I[f], 'function', '5.0 ' + f));
      assert.deepStrictEqual(J(I.GRADES), { H40: 40000, J55: 55000, K55: 55000, N80: 80000, L80: 80000, C90: 90000, T95: 95000, C110: 110000, P110: 110000, Q125: 125000 }, '5.0 GRADES = the §5.2.4 table');
      assert.ok(!(W.__V5_STUBS || []).includes('WTS_wp_integrity'), 'the 5.0 module is built');
      // W0-C2: M52-MAASP-A through the shipped compute
      const m = caseOf('M52-MAASP-A'), C = I.compute(null, { annuli: [J(m.computeSpec)] }), a = C.annuli[0];
      assert.deepStrictEqual(J(a.limits.map((l) => l.kind)), Object.keys(m.expected.limits), 'one limit per kind');
      a.limits.forEach((l) => near(assert, l.psi, m.expected.limits[l.kind], m.tol, 'limit ' + l.kind));
      assert.strictEqual(a.governing, m.expected.governing);
      near(assert, a.maasp_psi, m.expected.maasp, m.tol, 'MAASP');
      // W52-C4: rating() of the fixture casing; WTS_tubulars rows carry no rating fields
      const r = I.rating({ key: F.PIPES.cas7_26_L80.key, grade: 'L80' });
      near(assert, r.burst_psi, caseOf('R52-BARLOW-C').expected.burst_psi, 0.05, 'Barlow casing');
      assert.strictEqual(r.source, 'barlow'); assert.strictEqual(r.collapse_psi, null, 'no catalogue collapse (O52-2)');
      assert.strictEqual(I.rating({ key: F.PIPES.cas7_26_L80.key, burst_psi: 7000 }).source, 'table', '5.0: an entered value is "table" → 5.2 "user" (RATING_SOURCE)');
      assert.strictEqual(F.RATING_SOURCE.fromRating50.table, 'user');
      const row = W.WTS_tubulars.find(F.PIPES.cas7_26_L80.key);
      ['burst_psi', 'collapse_psi', 'Yp_psi', 'grade'].forEach((k) => assert.ok(!(k in row), 'WTS_tubulars has no ' + k));
      assert.ok(Array.isArray(W.WTS_tubulars.hostCasingKeys) && Array.isArray(W.WTS_tubulars.hostTubingKeys), 'host casing-page key maps');
      // W0-C8 SOURCES.casingPage: the casing page stores the option INDEX; index → hostCasingKeys
      app.hook.nav('casing'); app.change('ct_cas', '5'); app.flush(2000);
      const pc = JSON.parse(app.storage.getItem('wts_page_casing'));
      assert.strictEqual(pc.f.ct_cas, '5', 'wts_page_casing f.ct_cas = the option index (string)');
      ['ct_tub', 'ct_cl', 'ct_tl'].forEach((k) => assert.ok(k in pc.f, 'wts_page_casing f.' + k));
      const opt = app.el('ct_cas').options[5], ck = W.WTS_tubulars.find(W.WTS_tubulars.hostCasingKeys[5]);
      assert.ok(ck && opt.textContent.indexOf(String(ck.id)) !== -1 && opt.textContent.indexOf(String(ck.wt)) !== -1, 'index 5 → ' + W.WTS_tubulars.hostCasingKeys[5] + ' = "' + opt.textContent + '"');
      app.hook.nav('wellperf'); app.flush(50);
      // V52-D12: shutIn(M) on the fixture well — field sithp (psig)
      app.storage.setItem('wts_wellperf_model', JSON.stringify(F.FIXTURE_RECORD));
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
      const si = W.WTS_wp_system.shutIn(W.WTS_wp_model.read());
      assert.ok(si.ok && typeof si.sithp === 'number' && si.sithp > 0 && si.sithp < 5000, 'shutIn(M).sithp psig: ' + si.sithp);
      // W52-C6: testlog PERIOD rows are indices of the computed rows; the row fields
      const TL = W.WTS_testlog;
      const rows = [{ t: 0, whp_psig: 900, csg_psig: 40, wht_F: 110, period: 'F1' }, { t: 1, whp_psig: 950, csg_psig: 40, wht_F: 112, period: 'F1' },
        { t: 2, whp_psig: 1400, csg_psig: 40, wht_F: 95, period: 'S1' }, { t: 3, whp_psig: 1600, csg_psig: 41, wht_F: 90, period: 'S1' }];
      const per = TL.periods(rows, { setup: { periodKinds: { S1: 'shutin' } } });
      assert.ok(Array.isArray(per) && per.length === 2, 'two periods: ' + JSON.stringify(per.map((p) => p.id)));
      const R = TL.compute(rows, {}).rows, last = per[1].rows[per[1].rows.length - 1];
      assert.ok(Number.isInteger(last), 'PERIOD.rows are indices');
      assert.strictEqual(per[1].kind, 'shutin');
      assert.deepStrictEqual([R[last].whp_psig, R[last].csg_psig, R[last].wht_F], [1600, 41, 90], 'last row fields');
      // W52-C7: the k / U categories (registered add-if-absent by 49-calc-wellperf.js _cats())
      const U = W.WTS_units;
      ['thermalConductivity', 'heatTransferCoef', 'pressureGradient', 'tempDiff'].forEach((c) => assert.ok(U.CATEGORIES && U.CATEGORIES[c], 'unit category ' + c));
      assert.strictEqual(U.CATEGORIES.thermalConductivity.imperial.factor, 1.730735, 'k: Btu/hr·ft·°F → W/m·K');
      assert.strictEqual(U.CATEGORIES.heatTransferCoef.imperial.factor, 5.678263, 'U: Btu/hr·ft²·°F → W/m²·K');
      assert.notStrictEqual(F.UNITS.k, F.UNITS.never); assert.notStrictEqual(F.UNITS.U, F.UNITS.never);
      // W52-C5 / W0-C5: the 5.1 built-in has exactly one anchor section and no integrity section yet
      const T = (W.WTS_reportTpl.BUILTINS || []).find((t) => t.id === F.TEMPLATE.id);
      assert.ok(T, 'wellintegrity built-in (49-calc-reptpl.js)');
      assert.strictEqual(T.sections.filter((s) => s.heading === F.TEMPLATE.insertAfterHeading).length, 1, 'one anchor section');
    },
  },
  {
    name: 'X52-5 every 5.2 function exists (built, or a Wave-0 stub listed in __V5_STUBS); the integrity route and the extension host',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_wp_integrity, stubs = Array.isArray(W.__V5_STUBS) ? W.__V5_STUBS : [];
      Object.keys(FNS52).forEach((name) => {
        const N = FNS52[name];
        assert.ok(fs.existsSync(path.join(DIR, '..', N.file)), N.file + ' exists');
        let anyStub = false;
        N.fns.forEach((f) => {
          const fn = fnAt(I, f);
          assert.strictEqual(typeof fn, 'function', 'WTS_wp_integrity.' + f + ' (' + N.lane + ')');
          if (fn.NOT_BUILT) {
            anyStub = true;
            const r = fn();
            assert.ok(r && r.ok === false && r.code === 'NOT_BUILT', f + '() → NOT_BUILT');
          }
        });
        assert.strictEqual(stubs.indexOf(name) !== -1, anyStub, name + (anyStub ? ' stub listed in __V5_STUBS' : ' built: not listed'));
      });
      const X = W.WTS_integrity_ext;
      assert.ok(X && typeof X === 'object', 'WTS_integrity_ext');
      Object.keys(EXT52).forEach((k) => {
        const e = X[k], N = EXT52[k];
        assert.ok(e, 'WTS_integrity_ext.' + k + ' (' + N.lane + ')');
        ['tabHtml', 'render', 'act', 'change', 'notes', 'csv', 'reset'].forEach((f) => assert.strictEqual(typeof e[f], 'function', k + '.' + f));
        assert.strictEqual(stubs.indexOf('WTS_integrity_ext.' + k) !== -1, !!e.NOT_BUILT, 'WTS_integrity_ext.' + k + ' stub listing');
      });
      const E = W.WTS_calcRegistry.integrity;
      assert.ok(E && typeof E.render === 'function', 'registry entry integrity');
      assert.deepStrictEqual([E.key, E.title, E.navTitle, E.group, E.icon], ['integrity', 'Well Integrity', 'Integrity', F.ROUTE.group, '&#9636;']);
      assert.strictEqual(stubs.indexOf('integrity page') !== -1, !!E.NOT_BUILT, 'page stub listing');
      app.hook.nav('integrity');
      assert.strictEqual(app.hook.page(), 'integrity');
      assert.ok(app.el('ig_root'), '#ig_root mounted');
      assert.ok(W.WTS_state && W.WTS_state.integrity, 'WTS_state.integrity published');
      const tabs = app.findAll('#hubTabs [role="tab"]').map((t) => t.getAttribute('data-hub-go'));
      assert.deepStrictEqual(tabs, ['casing', 'integrity'], 'hub tab strip');
    },
  },
  {
    name: 'X52-6 every engineering value of the fixture re-computed by hand arithmetic (no engine) within its tolerance',
    wp: WP,
    opts: false,
    run(app, assert) {
      const P = Math.PI, E = 30e6, nu = 0.3, beta = 6.9e-6, Y = 80000;
      const tolOf = (c, k) => (typeof c.tol === 'number' ? c.tol : (c.tol && c.tol[k] != null ? c.tol[k] : 0.05));
      const ck = (id, k, got, exp) => { const c = caseOf(id); near(assert, got, exp === undefined ? c.expected[k] : exp, tolOf(c, k), id + ' ' + k); };
      const gpk = 0.052 * 8.6, gbk = 0.465, gm = 0.052 * 9;
      // ratings
      ck('R52-BARLOW-C', 'burst_psi', 0.875 * 2 * Y * 0.362 / 7);
      ck('R52-BARLOW-T', 'burst_psi', 0.875 * 2 * Y * 0.254 / 3.5);
      const As = P / 4 * (49 - 6.276 * 6.276);
      ck('R52-AXIAL-C', 'As_in2', As); ck('R52-AXIAL-C', 'bodyYield_lbf', As * Y);
      const Dt = 7 / 0.362; ck('R52-LAME-FIELD', 'Dt', Dt); ck('R52-LAME-FIELD', 'lameYield_psi', 2 * Y * (Dt - 1) / (Dt * Dt));
      const ell = (sa) => { const r = sa / Y; return (Math.sqrt(1 - 0.75 * r * r) - r / 2) * Y; };
      ck('R52-ELLIPSE', 'YpA_psi', ell(30653.99));
      // load cases
      const tl = caseOf('L52-TLEAK').expected;
      near(assert, 4000 + gpk * 10000 - gbk * 10000, tl.dp[1], 0.01, 'L52-TLEAK dp at the packer'); near(assert, 7240 / 4000, tl.sf, 0.01, 'L52-TLEAK sf');
      near(assert, 3000 + gpk * 10000 - gbk * 10000, caseOf('L52-TEST').expected.dp[1], 0.01, 'L52-TEST'); near(assert, 7240 / 3000, caseOf('L52-TEST').expected.sf, 0.01, 'L52-TEST sf');
      near(assert, 5000 - gpk * 10000, caseOf('L52-GTS').expected.dp[1], 0.01, 'L52-GTS'); near(assert, 10160 / 4000, caseOf('L52-GTS').expected.sf, 0.01, 'L52-GTS sf');
      const inj = caseOf('L52-INJ').expected, cb = (z) => 9472 + gpk * (z - 10000) - gbk * z;
      near(assert, cb(10000), inj.casBelowDp[0], 0.01, 'L52-INJ 10,000'); near(assert, cb(10300), inj.casBelowDp[1], 0.01, 'L52-INJ shoe');
      near(assert, 7240 / 4822, inj.casBelowSf, 0.01, 'L52-INJ sf'); near(assert, 10160 / 5000, inj.tubSf, 0.01, 'L52-INJ tubing');
      const sh = caseOf('L52-SHUT');
      near(assert, sh.input.pr_psig - 0.35 * sh.input.prDatumTvd, sh.expected.pi[0], 0.01, 'L52-SHUT SITHP (datum at the packer)');
      near(assert, (F.FIXTURE_MODEL.res.pr - F.PATM) - 0.35 * 10150, sh.expected.sithpAtMidPerfDatum, 0.01, 'L52-SHUT SITHP (mid-perforation datum)');
      near(assert, F.FIXTURE_MODEL.res.pr - F.PATM, sh.input.pr_psig, 1e-9, 'p̄r psig = res.pr − PATM');
      ck('L52-EVAC', 'pc', gm * 10300); ck('L52-EVAC', 'sf', 5000 / (gm * 10300));
      const Ftop = 26 * 10300 - gm * 10300 * As, Fpk = 26 * 300 - gm * 10300 * As;
      ck('L52-AXIAL', 'Ftop_lbf', Ftop); ck('L52-AXIAL', 'sigmaAtop_psi', Ftop / As); ck('L52-AXIAL', 'sfAxial', As * Y / Ftop);
      ck('L52-AXIAL', 'Fpk_lbf', Fpk); ck('L52-AXIAL', 'sigmaApk_psi', Fpk / As); ck('L52-AXIAL', 'BF', 1 - 9 / 65.5); ck('L52-AXIAL', 'FeffTop_lbf', 267800 * (1 - 9 / 65.5));
      const lameT = (pi, po, ri, ro) => (pi * ri * ri - po * ro * ro) / (ro * ro - ri * ri) + (pi - po) * ro * ro / (ro * ro - ri * ri);
      const vme = (sa, st, sr) => Math.sqrt(0.5 * ((sa - st) ** 2 + (st - sr) ** 2 + (sr - sa) ** 2));
      let st = lameT(4000, 0, 3.138, 3.5);
      ck('L52-VME-TOP', 'st', st); ck('L52-VME-TOP', 'vme', vme(30653.99, st, -4000)); ck('L52-VME-TOP', 'sf', Y / vme(30653.99, st, -4000));
      st = lameT(8472, 4650, 3.138, 3.5);
      const v1 = vme(-3787.17, st, -8472), st2 = lameT(3822, 0, 3.138, 3.5);
      ck('L52-VME-PACKER', 'st', st); ck('L52-VME-PACKER', 'vme', v1); ck('L52-VME-PACKER', 'vmeShifted', vme(-3787.17 + 4650, st2, -3822)); ck('L52-VME-PACKER', 'sf', Y / v1);
      // test string
      const Ao = P / 4 * 3.5 * 3.5, Ai = P / 4 * 2.992 * 2.992, Ap = P / 4 * 16, Ast = Ao - Ai, I = P / 64 * (3.5 ** 4 - 2.992 ** 4), rc = (6.276 - 3.5) / 2;
      const w = 9.3 / 12 + gpk / 12 * Ai - gpk / 12 * Ao;
      ck('T52-AREAS', 'Ao', Ao); ck('T52-AREAS', 'Ai', Ai); ck('T52-AREAS', 'Ap', Ap); ck('T52-AREAS', 'As', Ast); ck('T52-AREAS', 'I_in4', I); ck('T52-AREAS', 'rc_in', rc); ck('T52-AREAS', 'w_lbin', w);
      const L = 120000, R2 = (3.5 / 2.992) ** 2;
      const dL1 = -L / (E * Ast) * (Ap - Ai) * 5000, dL3 = -2 * nu / E * 5000 / (R2 - 1) * L, dL4 = beta * L * -30;
      const dL2 = (F) => { if (F <= 0) return 0; const n = F / w; return n <= L ? -rc * rc * F * F / (8 * E * I * w) : -rc * rc * F / (8 * E * I) * L * (2 - w * L / F); };
      const bis = (f, a, b) => { let fa = f(a); for (let k = 0; k < 300; k++) { const m = (a + b) / 2, fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; };
      const Ff = Ap * 5000, s1 = dL1 + dL3 + dL4;
      ck('T52-STEP1', 'dL1', dL1); ck('T52-STEP1', 'dL3', dL3); ck('T52-STEP1', 'dL4', dL4); ck('T52-STEP1', 'Ff', Ff); ck('T52-STEP1', 'nFt', Ff / w / 12);
      ck('T52-STEP1', 'dL2', dL2(Ff)); ck('T52-STEP1', 'dLfree', s1 + dL2(Ff));
      ck('T52-STEP1', 'F1', -E * Ast * dL1 / L); ck('T52-STEP1', 'F3', -E * Ast * dL3 / L); ck('T52-STEP1', 'F4', -E * Ast * dL4 / L);
      const FpkA = bis((F) => s1 + L * F / (E * Ast) + dL2(Ff - F), 0, 2e5);
      ck('T52-STEP1', 'FpkAnchored', FpkA); ck('T52-STEP1', 'dL2Anchored', dL2(Ff - FpkA));
      const FbF = -9472 * (Ap - Ai) + 4472 * (Ap - Ao), Fb = FbF + FpkA, stb = lameT(9472, 4472, 1.496, 1.75), vb = vme(Fb / Ast, stb, -9472);
      ck('T52-STEP1-BOTTOM', 'FbFree', FbF); ck('T52-STEP1-BOTTOM', 'FbAnchored', Fb); ck('T52-STEP1-BOTTOM', 'sigmaA', Fb / Ast); ck('T52-STEP1-BOTTOM', 'st', stb);
      ck('T52-STEP1-BOTTOM', 'vme', vb); ck('T52-STEP1-BOTTOM', 'sf', Y / vb); ck('T52-STEP1-BOTTOM', 'FpackerToCasing', FpkA + 5000 * (P / 4 * 6.276 * 6.276 - Ap));
      ck('T52-HEAT-FREE', 'dL4', beta * L * 60); ck('T52-HEAT-FREE', 'dLfree', beta * L * 60);
      const FpkL = bis((F) => 49.68 + L * F / (E * Ast) + dL2(-F), -2e5, 0);
      ck('T52-HEAT-LANDED', 'FpkLanded', FpkL); ck('T52-HEAT-LANDED', 'dL2', dL2(-FpkL)); ck('T52-HEAT-LANDED', 'nFt', -FpkL / w / 12); ck('T52-HEAT-LANDED', 'F4restraint', -E * Ast * 49.68 / L);
      const so = caseOf('T52-SPACEOUT').expected, up = -(s1 + dL2(Ff));
      near(assert, up, so.free.upMax_in, 1e-3, 'space-out up'); near(assert, (up + 49.68) / 12 + 2, so.free.need_ft, 1e-4, 'space-out free need');
      near(assert, -L * 20000 / (E * Ast), so.landedSo20k.dLsoHooke, 1e-3, 'slack-off Hooke'); near(assert, dL2(20000), so.landedSo20k.dLsoBuck, 1e-3, 'slack-off buckling');
      const rel = s1 + (dL2(Ff) - dL2(20000)) - so.landedSo20k.dLsoHooke;
      near(assert, -rel, so.landedSo20k.upMax_in, 1e-3, 'landed step 1 relative'); near(assert, -rel / 12 + 2, so.landedSo20k.need_ft, 1e-4, 'landed need');
      near(assert, bis((F) => 49.68 + L * (F + 20000) / (E * Ast) + (dL2(-F) - dL2(20000)), -2e5, 0), so.landedSo20k.FpkHeat, 0.5, 'heating with the slack-off');
      const Fs = 2 * Math.sqrt(E * I * w * Math.sin(P / 6) / rc);
      ck('T52-BUCKLE-CRIT', 'Fsin', Fs); ck('T52-BUCKLE-CRIT', 'Fhel', Fs * Math.SQRT2);
      ck('T52-BEND', 'sigmaB', E * 3.5 * 3 * P / 180 / 1200); ck('T52-BEND', 'k', E * 0.5 * P / 180 / 1200);
      // annulus temperature network
      const rwb = 8.5 / 24, tD = 0.04 * 720 / (rwb * rwb), fTD = (0.4063 + 0.5 * Math.log(tD)) * (1 + 0.6 / tD);
      ck('A52-NET', 'tD', tD); ck('A52-NET', 'fTD', fTD);
      const r = [2.992 / 24, 3.5 / 24, 6.276 / 24, 7 / 24, rwb], k = [26, 0.36, 26, 0.5], RR = [];
      for (let j = 0; j < 4; j++) RR.push(Math.log(r[j + 1] / r[j]) / (2 * P * k[j]));
      RR.push(fTD / (2 * P * 1.4));
      const net = caseOf('A52-NET');
      RR.forEach((x, j) => near(assert, x, net.expected.R[j], net.tol.R, 'A52-NET R' + j));
      const Rt = RR.reduce((s, x) => s + x, 0), q = 50 / Rt, T = [250];
      RR.forEach((x) => T.push(T[T.length - 1] - q * x));
      ck('A52-NET', 'Rtot', Rt); ck('A52-NET', 'q_Btu_hr_ft', q);
      T.forEach((x, j) => near(assert, x, net.expected.T[j], net.tol.T, 'A52-NET T' + j));
      const Uto = 1 / (r[1] * 2 * P * (Rt - RR[4]));
      ck('A52-NET', 'TannA', (T[1] + T[2]) / 2); ck('A52-NET', 'Uto', Uto); ck('A52-NET', 'UtoMetric_W_m2K', Uto * 5.678263);
      // APB
      const cf = 3.125e-6, al = 2.5e-4, cA = (6.276 ** 3 / 0.362 + 3.5 ** 3 / 0.254) / (E * (6.276 ** 2 - 3.5 ** 2)), dpb = al * 100 / (cf + cA);
      ck('P52-RIGID', 'dp', al * 100 / cf); ck('P52-BALLOON', 'cAnn', cA); ck('P52-BALLOON', 'dp', dpb);
      const ch = caseOf('P52-CHAIN').expected;
      near(assert, 200 * (cf + cA) * (dpb - 1000), ch.bleed_bbl, 1e-4, 'P52-CHAIN bleed'); near(assert, 1000 - dpb, ch.unfloored3, 1e-2, 'P52-CHAIN unfloored'); near(assert, dpb, ch.p[0], 1e-2, 'P52-CHAIN p0');
      ck('P52-GASCAP', 'dVl', 190 * al * 100); ck('P52-GASCAP', 'pIdeal_psia', 14.7 * (10 / (10 - 4.75)) * (659.67 / 559.67));
      ck('P52-GASCAP', 'pFull_psia', bis((p) => { const d = p - 14.7; return p * (200 * (1 + cA * d) - 190 * (1 + al * 100 - cf * d)) / 659.67 - 14.7 * 10 / 559.67; }, 14.8, 100));
      const Bw = (Pp, Tt) => (1 - 1.0001e-2 + 1.33391e-4 * Tt + 5.50654e-7 * Tt * Tt) * (1 - 1.95301e-9 * Pp * Tt - 1.72834e-13 * Pp * Pp * Tt - 3.58922e-7 * Pp - 2.25341e-10 * Pp * Pp);
      ck('P52-WPROPS', 'alphaW', (Bw(5000, 151) - Bw(5000, 149)) / 2 / Bw(5000, 150)); ck('P52-WPROPS', 'cW', -(Bw(5001, 150) - Bw(4999, 150)) / 2 / Bw(5000, 150));
      near(assert, 6528 - dpb, caseOf('P52-MAASP-CHECK').expected.margin_psi, 0.01, 'P52-MAASP-CHECK margin');
      // the source text of the water correlation is the one in 48-calc-wellbore.js (_BwLocal)
      const wb = fs.readFileSync(path.join(DIR, '..', '48-calc-wellbore.js'), 'utf8');
      assert.ok(/var dT = -1\.0001e-2 \+ 1\.33391e-4 \* T \+ 5\.50654e-7 \* T \* T;/.test(wb) && /-1\.95301e-9 \* P \* T - 1\.72834e-13 \* P \* P \* T - 3\.58922e-7 \* P - 2\.25341e-10 \* P \* P/.test(wb), '_BwLocal coefficients');
    },
  },
];
