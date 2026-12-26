// Release 5.2 lane 5.2/L1 — legacy identity (docs/V5X-PLAN.md §5.2.8 integ-identity, V52-D2 / D3 / D11; X-D7).
//
// The reference values were produced on the 5.1 tree (branch v52/w0 = 70725a1 + Wave 0) with the SAME harness calls as below, by loading the
// base copies of 49-calc-wp-integrity.js, 49-calc-wp-integ-loads.js, 49-calc-integrity.js and 49-calc-reptpl.js as sourceOverrides; each is
// the first 16 hex of SHA-256 over the JSON (or the HTML) and the same calls on this lane's tree give the same bytes. Identity tests pass on the
// base by nature, so each test also asserts that the lane is built (it fails on the Wave-0 stubs).
//
//   ID1 the host Casing & Tubing page: #ct_res byte-identical for three inputs (the page is not edited; the hub only adds #hubTabs).
//   ID2 5.0 WTS_wp_integrity: L5-MAASP-1 through compute(); a 5.0 record (annuli, SCP log, an unknown sub-key) through validateRec(), read()
//       and compute(model) — no 5.2 ratings sub-key, so the 5.0 path is untouched.
//   ID3 Well Performance with a 5.0 integrity record: the step-① card results (#wpv_int_res) and the whole page report model are unchanged
//       (the 5.2 link / verdict row sit in an .rp-skip box and add no row before the integrity page has run).
'use strict';

const F = require('./_v5x-52-shapes.js');
const S5 = require('./_v5-l5-shapes.js');
const crypto = require('crypto');
const WP = 'V52L1';
const J = (o) => JSON.parse(JSON.stringify(o));
const h = (o) => crypto.createHash('sha256').update(typeof o === 'string' ? o : JSON.stringify(o)).digest('hex').slice(0, 16);
const BASE = { maasp1: '8a6af98ec3c51268', validate50: '67fbf01800184aa6', read50: '8b8d6c288794a136', compute50: 'dd31c1f0be291114',
  wpReport: '4cb1bb20ead753e5' /* 6.5: the report holds the inputs of every step, not only of the open one (docs/UI-PLAN.md 4.4); ui-check --compare compares every heading and row with 6.4 */, wpCardRes: 'c98bace50ecd55a3', casing0: '5839d0d01b907439', casing1: '5d71c3758df5c1f1', casing2: 'e85963785a8bd223' };
const REC50 = { v: 1, survey: F.FIXTURE_RECORD.survey, strings: F.FIXTURE_RECORD.strings,
  integrity: { annuli: [{ name: 'A', G_ann_psi_ft: 0.4472, G_back_psi_ft: 0.465, bottom_tvd_ft: 10000, outer_key: 'casing-7-26', outer_grade: 'L80', inner_collapse_psi: '10000', wellhead_psi: 10000, shoe_tvd_ft: 10300, FG_psi_ft: 0.8 }],
    scp: [{ t_h: 0, p_psig: 850 }, { t_h: 0.5, p_psig: 120, event: 'bleed' }, { t_h: 24, p_psig: 610 }], v52x: { a: 1 } } };
function built(app, assert) {
  const W = app.win, I = W.WTS_wp_integrity;
  assert.ok(typeof I.loads === 'function' && !I.loads.NOT_BUILT && W.WTS_calcRegistry.integrity && !W.WTS_calcRegistry.integrity.NOT_BUILT, 'lane 5.2/L1 built (not the Wave-0 stubs)');
}
function seed50(app) {
  app.storage.setItem('wts_wellperf_model', JSON.stringify(REC50));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
}

module.exports = [
  {
    name: 'ID1 host Casing & Tubing page: #ct_res byte-identical to the 5.1 tree for three inputs',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const W = app.win;
      app.hook.nav('casing'); app.flush(200);
      [['3', '2', '9000', '8800'], ['5', '1', '10300', '10000'], ['0', '4', '5000', '4900']].forEach((v, k) => {
        app.change('ct_cas', v[0]); app.change('ct_tub', v[1]); app.change('ct_cl', v[2]); app.change('ct_tl', v[3]); W.calcCasing(); app.flush(50);
        assert.strictEqual(h(app.el('ct_res').innerHTML), BASE['casing' + k], 'casing page input set ' + k);
      });
    },
  },
  {
    name: 'ID2 5.0 WTS_wp_integrity unchanged without the 5.2 ratings: L5-MAASP-1, validateRec / read / compute of a 5.0 record',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const W = app.win, I = W.WTS_wp_integrity;
      const c = S5.INTEGRITY_CASES.find((x) => x.id === 'L5-MAASP-1');
      assert.strictEqual(h(J(I.compute(null, c.input))), BASE.maasp1, 'L5-MAASP-1');
      assert.strictEqual(h(J(I.validateRec(REC50.integrity))), BASE.validate50, 'validateRec of a 5.0 record');
      seed50(app);
      const M = W.WTS_wp_model.read();
      assert.strictEqual(h(J(M)), BASE.read50, 'a model without integrity.v52 reads exactly as on 5.1');
      assert.ok(!('v52' in M.integrity), 'no v52 added by a read');
      assert.strictEqual(h(J(I.compute(M))), BASE.compute50, 'compute(model) of a 5.0 record');
    },
  },
  {
    name: 'ID3 Well Performance with a 5.0 integrity record: the step-① card results and the page report model are unchanged',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const W = app.win;
      seed50(app);
      app.hook.nav('wellperf'); app.flush(300);
      assert.strictEqual(h(app.el('wpv_int_res').innerHTML.replace(/ (role="heading"|aria-level="\d")/g, '')), BASE.wpCardRes, 'card results');      // 6.3: the titles of result boxes are headings for screen readers
      const rep = W.collectPageReport(app.el('pgBody'), { charts: false }); rep.date = '';
      assert.strictEqual(h(J(rep)), BASE.wpReport, 'Well Performance report model');
      assert.ok(app.el('wpv_int_link') && app.el('wpv_int_link').classList.contains('rp-skip'), 'the 5.2 link box exists and is rp-skip');
      assert.ok(!/Well Integrity \(load cases\)/.test(app.el('wpv_int_link').textContent), 'no verdict row before the integrity page has run');
    },
  },
];
