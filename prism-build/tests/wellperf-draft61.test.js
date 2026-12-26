// Release 6.1 — Well Performance step ③: the survey station that is still being typed stays when the page is left (item 6.4 of
// docs/V61-PLAN.md section 12). In 6.0 render() threw it away. The draft belongs to one well and one survey, is never stored and never solved.
'use strict';
const WP = 'V61L6';
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const go = (app, p) => { app.hook.nav(p); app.flush(60); };
const rowsOf = (app) => app.findAll('#wp_tbl_survey tbody tr').map((tr) => Array.from(tr.querySelectorAll('input')).map((e) => e.value));
const survey = (app) => JSON.parse(JSON.stringify(app.win.WTS_wellperf_page.state().M.well.survey || []));
const example = (app, k) => { app.click(app.find('[data-act="example"][data-ex="' + k + '"]')); app.flush(100); };
// types a new station with its depth only
function half(app, md) {
  const t = '#wp_tbl_survey';
  if (rowsOf(app).every((r) => r[0] !== '')) { app.click(app.find('[data-act="add"][data-t="survey"]') || app.find('[data-t="survey"][data-act]')); app.flush(20); }
  const tr = app.findAll(t + ' tbody tr').filter((x) => x.querySelector('input').value === '')[0];
  app.input(tr.querySelector('input'), String(md)); app.flush(60);
}

module.exports = [
  {
    name: 'WD1 a half-typed station is there again after another page, with its "missing" line; the model and the solve never see it',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      go(app, 'wellperf'); example(app, 'oil');
      const n = survey(app).length, q = W.WTS_state.wellperf.op && W.WTS_state.wellperf.op.q;
      half(app, 12345);
      const before = rowsOf(app); assert.ok(before.some((r) => r[0] === '12345' && r[1] === ''), JSON.stringify(before.slice(-3)));
      assert.ok(/missing — not used until it is complete/.test(txt(app.el('wp_tblw_survey'))));
      go(app, 'home'); go(app, 'wellperf');
      assert.deepStrictEqual(rowsOf(app).filter((r) => r[0] !== ''), before.filter((r) => r[0] !== ''), 'the row stands there');
      assert.ok(/missing — not used until it is complete/.test(txt(app.el('wp_tblw_survey'))), txt(app.el('wp_tblw_survey')));
      assert.strictEqual(survey(app).length, n, 'not in the model');
      assert.ok(!/12345/.test(W.localStorage.getItem('wts_wellperf_model')), 'not stored');
      W.calcWellPerf(); app.flush(100); assert.rel(W.WTS_state.wellperf.op.q, q, 1e-9, 'the same operating point');
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'WD2 two wells with the same survey do not share a draft; it is back with its own well; a new project or an example drops it',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_wells, has = () => rowsOf(app).some((r) => r[0] === '12345');
      go(app, 'wellperf'); example(app, 'oil'); half(app, 12345); assert.ok(has());
      const a = M.active(), c = M.create('Well B', app.toWin({ duplicate: true })), ids = () => M.list().map((x) => x.id);
      app.flush(60);
      const b = ids().filter((x) => x !== a)[0]; assert.ok(b, 'a second well: ' + JSON.stringify(c));
      if (M.active() !== b) M.switchTo(b); app.flush(100); go(app, 'wellperf');
      assert.strictEqual(M.active(), b); assert.ok(survey(app).length > 2, 'the copy has the same survey'); assert.ok(!has(), 'the draft of the other well is not shown here');
      M.switchTo(a); app.flush(100); go(app, 'wellperf');
      assert.ok(has(), 'back with its own well');
      example(app, 'gas'); assert.ok(has() && /Press again/.test(app.find('[data-ex="gas"]').textContent), 'a station that is being typed is work: the example asks first (6.5)'); example(app, 'gas'); assert.ok(!has(), 'another survey takes its place');
      half(app, 12345); assert.ok(has());
      app.document.dispatchEvent(new W.CustomEvent('wts:project-new', { detail: {} })); go(app, 'home'); go(app, 'wellperf'); assert.ok(!has(), 'a new project drops it');
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
];
