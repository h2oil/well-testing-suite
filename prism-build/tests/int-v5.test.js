// Release 5.0 integration — the seams between lanes that each lane tested only against fakes or stubs of the others
// (docs/V5-PLAN.md §5.5, record §10.9).
//   IV1 no Wave-0 stub is left (__V5_STUBS empty) and the methods register has no warning with every lane's entries queued
//   IV2 Test Data Sheet period ±U95 through the real WTS_uncert: orifice gas, liquid meter (R-NET → audit-trail shape) and GOR non-null
//   IV3 Test Data Sheet Import… through the real WTS_import: importer keys (oil_rate_stbd, bs_w_pct) land in the grid columns
//   IV4 the methods register opens from Settings (reached from the command palette's Settings action; the ACTIONS list is frozen)
//   IV5 the project journal is a job-wide key (R55-C1)
'use strict';

const WP = 'V5INT';

module.exports = [
  {
    name: 'IV1 no Wave-0 stub left; methods register without warnings',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const stubs = Array.isArray(W.__V5_STUBS) ? W.__V5_STUBS.slice() : [];
      assert.strictEqual(stubs.length, 0, '__V5_STUBS empty: ' + stubs.join(', '));
      ['WTS_testlog', 'WTS_uncert', 'WTS_import', 'WTS_methods', 'WTS_wp_integrity', 'WTS_store', 'WTS_docx', 'WTS_audit', 'PRiSM_rtaTC', 'PRiSM_design', 'PRiSM_matbal']
        .forEach((n) => assert.ok(W[n] && !W[n].NOT_BUILT, n + ' built'));
      const M = W.WTS_methods;
      assert.ok(M.list().length >= 100, 'register lists every lane: ' + M.list().length);
      assert.strictEqual(JSON.stringify(M.warnings()), '[]', 'no register warning');
      const pd = M.list().filter((e) => e.status === 'provisional' && e.isDefault === true && /^(uncert|testlog|design|matbal|rtatc|prism\.(design|matbal|rta)|integrity)/.test(String(e.key)));
      assert.strictEqual(pd.map((e) => e.key).join(', '), '', 'no provisional 5.0 method is a default (D17)');
    },
  },
  {
    name: 'IV2 Test Data Sheet ±U95 through the real budget engine (orifice gas, liquid meter, GOR)',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_testlog;
      const rows = [];
      for (let i = 0; i < 6; i++) {
        rows.push({ t: i, whp_psig: 900, bsw_pct: 2,
          oil: { mode: 'meter', m1_bbl: 1000 + 50 * i, interval_min: 60, mf: 1.002, api_obs: 35, t_hyd_F: 80, t_line_F: 80, shrink: 0.95 },
          gas: { mode: 'orifice', D_in: 4.026, d_in: 2, hw_inH2O: 50, ps_psig: 500, tf_F: 80, sg: 0.65 } });
      }
      rows[0].oil.m0_bbl = 950; rows[0].event = { type: 'open', text: '' };
      const P = JSON.parse(JSON.stringify(T.periods(app.toWin(rows), {})));
      const u = P[0].u95;
      assert.ok(u, 'period u95 present');
      [['oil_pct', 0.2, 2], ['gas_pct', 0.3, 2], ['gor_pct', 0.3, 3]].forEach(([k, lo, hi]) =>
        assert.ok(typeof u[k] === 'number' && u[k] > lo && u[k] < hi, k + ' = ' + u[k]));
      assert.ok(Math.abs(u.gor_pct - Math.hypot(u.oil_pct, u.gas_pct)) < 1e-9, 'GOR = RSS of the phases');
      assert.strictEqual(u.verified, false, 'screening estimate');
    },
  },
  {
    name: 'IV3 Test Data Sheet Import… through the real WTS_import: rates and BS&W land in their grid columns',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      app.click(app.find('.nav-btn[data-p="testlog"]')); app.flush(50);
      app.select('tl_gasmode', 'rate'); app.flush(10);
      if (app.el('tl_oilmode')) { app.select('tl_oilmode', 'rate'); app.flush(10); }
      const csv = 'Date/Time,WHP (psig),Oil rate (STB/d),Gas rate (Mscf/d),BS&W (%),Flare tip colour\n' +
        '2026-12-01 08:00,900,1200,600,2,x\n2026-12-01 09:00,905,1210,610,2,y\n';
      const res = W.WTS_import.map(W.WTS_import.table(csv), null);
      assert.ok(res.ok, 'mapped');
      const n = W.WTS_testlog_page.imported(res);
      assert.strictEqual(n, 2, 'two rows');
      const r = JSON.parse(JSON.stringify(W.WTS_testlog_page.state().rows));
      const last = r[r.length - 1];
      assert.strictEqual(last.whp_psig, 905);
      assert.strictEqual(last.oil && last.oil.rate_stbd, 1210, 'oil rate in oil.rate_stbd: ' + JSON.stringify(last));
      assert.strictEqual(last.gas && last.gas.rate_mscfd, 610, 'gas rate in gas.rate_mscfd');
      assert.strictEqual(last.bsw_pct, 2, 'BS&W in bsw_pct');
      assert.ok(r[r.length - 1].t - r[r.length - 2].t === 1, 'one hour apart');
    },
  },
  {
    name: 'IV4 the methods register opens from Settings ("Settings" is a palette action)',
    wp: WP,
    opts: { hostPatches: ['v5-shell'] },   // a no-op once the integrator applied it
    run(app, assert) {
      const W = app.win, S = W.WTS_shell;
      assert.ok(S, 'shell present');
      S.openSettings(); app.flush(5);
      app.click('wtsSetMethods'); app.flush(5);
      const box = app.el('wtsSetMethodsBox');
      assert.ok(box && box.innerHTML && box.innerHTML.length > 200, 'register rendered in Settings');
    },
  },
  {
    name: 'IV5 the project journal is a job-wide key',
    wp: WP,
    run(app, assert) {
      const src = require('fs').readFileSync(require('path').join(__dirname, '..', '29-multiwell.js'), 'utf8');
      assert.ok(/JOB_KEYS = \{[^}]*wts_audit_journal: 1/.test(src), 'wts_audit_journal in JOB_KEYS');
    },
  },
];
