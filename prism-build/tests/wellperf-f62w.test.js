// Fault fixes on release 6.2, lane W — Well Performance.
//   W1 a survey without azimuth keeps its stations (one plane, said in words); nothing usable keeps the old survey; "solved as a vertical well"
//   W2 the middle of the perforations is the mid-perforation depth when that box is empty: no "is needed" line
'use strict';
const WP = 'F62W';
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const go = (app, p) => { app.hook.nav(p); app.flush(60); };
const example = (app, k) => { app.click(app.find('[data-act="example"][data-ex="' + k + '"]')); app.flush(100); };
const S = (app) => app.win.WTS_wellperf_page.state();
const survey = (app) => JSON.parse(JSON.stringify(S(app).M.well.survey || []));
const paste = (app, t) => { app.el('wp_pastet_survey').value = t; app.click(app.find('[data-act="pasteok"][data-t="survey"]')); app.flush(100); return txt(app.el('wp_pastemsg_survey')); };
const D = Math.PI / 180;
// TVD of a build 0 → i2 in one plane from md1 to md2 (minimum curvature: a circular arc), worked by hand
const arc = (L, i1, i2) => L / ((i2 - i1) * D) * (Math.sin(i2 * D) - Math.sin(i1 * D));

module.exports = [
  {
    name: 'F62W-1 MD and inclination pasted without azimuth: every station is used, the TVD is the one of a well in one plane, and the page says so',
    wp: WP,
    run(app, assert) {
      go(app, 'wellperf'); example(app, 'gas');
      const m = paste(app, 'MD\tInc\n0\t0\n2000\t0\n3000\t20\n3500\t30\n10000\t30');
      assert.deepStrictEqual(survey(app), [[0, 0, 0], [2000, 0, 0], [3000, 20, 0], [3500, 30, 0], [10000, 30, 0]]);
      const tvd = 2000 + arc(1000, 0, 20) + arc(500, 20, 30) + (9950 - 3500) * Math.cos(30 * D);
      assert.near(S(app).W.nodes.midPerfTvd, tvd, 1e-6, 'TVD at the perforations'); assert.near(tvd, 9018.258, 0.001);
      assert.ok(/^✓ 5 station\(s\) pasted/.test(m), m);
      assert.ok(/direction \(azimuth\) is not given: the well is taken in one plane/.test(txt(app.el('wp_tblw_survey'))));
      assert.ok(!/vertical well/.test(txt(app.el('wp_verd'))));
      // the full survey has no such line
      paste(app, '0\t0\t120\n2000\t0\t120\n3000\t20\t120\n10000\t20\t120'); assert.strictEqual(txt(app.el('wp_tblw_survey')), '');
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'F62W-2 a blank azimuth takes the direction above; dropped rows are named; an empty inclination never takes the azimuth',
    wp: WP,
    run(app, assert) {
      go(app, 'wellperf'); example(app, 'gas');
      const m = paste(app, '0 0\n2000 0\n3000 20 120\n2500 20 120\n3500 30\n10000 30');
      assert.deepStrictEqual(survey(app), [[0, 0, 0], [2000, 0, 0], [3000, 20, 120], [3500, 30, 120], [10000, 30, 120]]);
      assert.ok(/1 row\(s\) not used: row 4 \(2,500 ft\): not deeper than the row above/.test(m), m);
      assert.ok(/No azimuth in rows 4, 5/.test(txt(app.el('wp_tblw_survey'))));
      const m2 = paste(app, '0;0;0\n2000;;120\n10000;20;120');
      assert.deepStrictEqual(survey(app), [[0, 0, 0], [10000, 20, 120]]); assert.ok(/row 2 \(2,000 ft\): no inclination/.test(m2), m2);
    },
  },
  {
    name: 'F62W-3 nothing usable: the old survey and the rate stay, and the message says why',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'wellperf'); example(app, 'gas');
      const sv = survey(app), q = W.WTS_state.wellperf.op.q; assert.rel(q, 7491.2795, 1e-6);
      ['4000\tx\t90\n5000\t\t90', 'only words', '0 0 0', '0 0\n1000 1000\n5000 4800\n9000 8100'].forEach((t) => {
        const m = paste(app, t); assert.ok(/^⚠ Nothing was pasted; the survey in the table stays/.test(m), m);
        assert.deepStrictEqual(survey(app), sv); assert.strictEqual(W.WTS_state.wellperf.op.q, q);
      });
      assert.ok(/choose "MD · TVD" first/.test(txt(app.el('wp_pastemsg_survey'))));
    },
  },
  {
    name: 'F62W-4 typed: MD and inclination are enough; a depth alone on an empty survey gives the ⚠ "solved as a vertical well" in Checks',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'wellperf'); example(app, 'gas');
      W.WTS_wp_model.write(app.toWin({ survey: [] })); go(app, 'home'); go(app, 'wellperf');
      const cell = (r, c) => app.findAll('#wp_tbl_survey tbody tr')[r].querySelector('[data-c="' + c + '"]');
      app.input(cell(0, 0), '9000'); W.calcWellPerf(); app.flush(100);
      assert.ok(/⚠ solved as a vertical well: 1 station\(s\) were typed/.test(txt(app.el('wp_verd'))), txt(app.el('wp_verd')).slice(0, 200));
      app.input(cell(0, 1), '30'); W.calcWellPerf(); app.flush(100);
      assert.deepStrictEqual(survey(app), [[9000, 30, 0]]);
      assert.ok(!/vertical well/.test(txt(app.el('wp_verd')))); assert.ok(/direction \(azimuth\) is not given/.test(txt(app.el('wp_tblw_survey'))));
    },
  },
  {
    name: 'F62W-5 mid-perforation empty with top and bottom given: the solve and the check both use the middle',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'wellperf'); example(app, 'oil');
      const q = W.WTS_state.wellperf.op.q, M = S(app).M, mid = (M.well.perfTopMd + M.well.perfBotMd) / 2;
      app.input(app.el('wp_midPerf'), ''); app.flush(200);
      assert.strictEqual(S(app).W.nodes.midPerfMd, mid); assert.strictEqual(W.WTS_state.wellperf.op.q, q);
      assert.ok(!(S(app).chk.items || []).some((i) => /^MIDPERF/.test(i.code)), JSON.stringify(S(app).chk.items));
      app.input(app.el('wp_perfTop'), ''); app.flush(200);
      assert.ok(S(app).chk.items.some((i) => i.code === 'MIDPERF'), 'without both depths it is still asked for');
    },
  },
];
