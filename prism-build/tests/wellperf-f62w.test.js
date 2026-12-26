// Fault fixes on release 6.2, lane W — Well Performance.
//   W1 a survey without azimuth keeps its stations (one plane, said in words); nothing usable keeps the old survey; "solved as a vertical well"
//   W2 the middle of the perforations is the mid-perforation depth when that box is empty: no "is needed" line
'use strict';
const WP = 'F62W';
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const go = (app, p) => { app.hook.nav(p); app.flush(60); };
// 6.5: a well with entries of the user asks first, the second press loads
const example = (app, k) => { const b = () => app.find('[data-act="example"][data-ex="' + k + '"]'); app.click(b()); app.flush(100); if (/Press again/.test(b().textContent)) { app.click(b()); app.flush(100); } };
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
  // ── repair round: the reading of a pasted survey, what may replace a good one, filled-in directions ──
  {
    name: 'F62R-13 thousands commas with spaces or commas between the columns: 2,000 is two thousand feet, never two',
    wp: WP,
    run(app, assert) {
      go(app, 'wellperf'); example(app, 'gas');
      const E2 = [[2000, 0, 0], [3000, 20, 0], [10000, 30, 0]], E3 = [[2000, 0, 90], [3000, 20, 90], [10000, 30, 90]];
      paste(app, '2000\t0\n3000\t20\n10000\t30'); const tvd = S(app).W.nodes.midPerfTvd, q = app.win.WTS_state.wellperf.op.q; assert.near(tvd, 9272.6, 0.1);
      [['2,000 0\n3,000 20\n10,000 30', E2], ['2,000 0 90\n3,000 20 90\n10,000 30 90', E3], ['2,000, 0, 90\n3,000, 20, 90\n10,000, 30, 90', E3], ['2,000,0,90\n3,000,20,90\n10,000,30,90', E3],
        ['2,000,0\n3,000,20\n10,000,30', E2], ['2,000 ft 0°\n3,000 ft 20°\n10,000 ft 30°', E2], ['2000,0,090\n3000,20,090\n10000,30,090', E3], ['2 000\t0\t90\n3 000\t20\t90\n10 000\t30\t90', E3],
      ].forEach(([t, want]) => { example(app, 'gas'); const m = paste(app, t); assert.deepStrictEqual(survey(app), want, t + ' → ' + m); assert.ok(/^✓ 3 station/.test(m), t + ' → ' + m); });
      example(app, 'gas'); paste(app, '2,000 0\n3,000 20\n10,000 30'); assert.near(S(app).W.nodes.midPerfTvd, tvd, 1e-9); assert.strictEqual(app.win.WTS_state.wellperf.op.q, q);
      paste(app, '2,000 0\n3,000 20\n3,500 30\n10,000 30'); assert.deepStrictEqual(survey(app).map((r) => r[0]), [2000, 3000, 3500, 10000]);
    },
  },
  {
    name: 'F62R-14 a paste that can be read in two ways, or with depths a thousand times too small, is refused and the survey stays',
    wp: WP,
    run(app, assert) {
      go(app, 'wellperf'); example(app, 'gas'); const sv = survey(app), q = app.win.WTS_state.wellperf.op.q;
      [['2000 30,5 90\n10000 30,5 90', /two ways in row 1 \("2000 30,5 90"\), row 2/], ['2 000 0 90\n10 000 30 90', /two ways/], ['2\t0\t0\n3\t20\t0\n10\t30\t0', /deepest station is at 10 ft and the perforations are at 9,950 ft/]].forEach(([t, re]) => {
        const m = paste(app, t); assert.ok(/^⚠ Nothing was pasted; the survey in the table stays/.test(m) && re.test(m), m);
        assert.deepStrictEqual(survey(app), sv); assert.strictEqual(app.win.WTS_state.wellperf.op.q, q); assert.strictEqual(app.el('wp_pastet_survey').value, t, 'the pasted text stays');
      });
    },
  },
  {
    name: 'F62R-15 MD and TVD pasted into MD · Inc · Azi, or the deepest / only inclined / most rows unusable: the good survey stays; an azimuth of −15 is 345',
    wp: WP,
    run(app, assert) {
      go(app, 'wellperf'); example(app, 'gas'); const sv = survey(app), q = app.win.WTS_state.wellperf.op.q, tvd = S(app).W.nodes.midPerfTvd;
      [['0 0\n100 100\n5000 4800\n9000 8100', /looks like a TVD.*choose "MD · TVD" first/], ['0 0\n50 50\n100 100\n150 150\n170 170\n1000 980\n5000 4800\n9950 8500', /looks like a TVD/], ['0 0\n50 50\n100 100\n150 150', /looks like a TVD/],
        ['0 0 0\n2000 0 0\n3000 20 90\n10000 300 90', /deepest station cannot be used: row 4 \(10,000 ft\): inclination 300° is not between/],
        ['0 0 0\n2000 0 0\n3000 20 400\n4000 0 0\n10000 0 0', /inclined stations cannot be used: row 3 \(3,000 ft\): azimuth 400°/],
        ['0 0 0\n30000 20 90\n3500 30 90\n4000 30 90\n10000 30 90', /Too many rows cannot be used/]].forEach(([t, re]) => {
        const m = paste(app, t); assert.ok(/^⚠ Nothing was pasted; the survey in the table stays/.test(m) && re.test(m), m);
        assert.deepStrictEqual(survey(app), sv, t); assert.strictEqual(app.win.WTS_state.wellperf.op.q, q); assert.strictEqual(S(app).W.nodes.midPerfTvd, tvd);
      });
      paste(app, '0 0 0\n2000 0 0\n3000 20 -15\n10000 30 -15'); assert.deepStrictEqual(survey(app), [[0, 0, 0], [2000, 0, 0], [3000, 20, 345], [10000, 30, 345]]);
      assert.near(S(app).W.nodes.midPerfTvd, 2000 + arc(1000, 0, 20) + (arc(7000, 20, 30)) - (() => { const i = (20 + 10 * 6950 / 7000); return arc(7000, 20, 30) - arc(6950, 20, i); })(), 1e-6);
      // rows with an empty first column (cells copied with the column on the left)
      paste(app, '\t2000\t0\t0\n\t3000\t20\t90\n\t10000\t30\t90'); assert.deepStrictEqual(survey(app), [[2000, 0, 0], [3000, 20, 90], [10000, 30, 90]]);
    },
  },
  {
    name: 'F62R-16 an azimuth entered afterwards runs down through the stations that had none (also after a reload); a given one stays',
    wp: WP,
    run(app, assert) {
      go(app, 'wellperf'); example(app, 'gas'); paste(app, '0 0\n2000 0\n3000 20\n3500 30\n10000 30'); const tvd = S(app).W.nodes.midPerfTvd; assert.near(tvd, 9018.258, 0.001);
      const cell = (r, c) => app.findAll('#wp_tbl_survey tbody tr')[r].querySelector('[data-c="' + c + '"]');
      const type = (r, v) => { app.input(cell(r, 2), v); app.fire(cell(r, 2), 'change'); app.flush(400); };
      assert.strictEqual(cell(3, 2).value, '', 'a direction that was not given is not shown as 0');
      go(app, 'home'); go(app, 'wellperf'); assert.strictEqual(cell(3, 2).value, ''); assert.ok(/direction \(azimuth\) is not given/.test(txt(app.el('wp_tblw_survey'))));
      type(2, '135'); assert.deepStrictEqual(survey(app), [[0, 0, 0], [2000, 0, 0], [3000, 20, 135], [3500, 30, 135], [10000, 30, 135]]);
      assert.near(S(app).W.nodes.midPerfTvd, tvd, 1e-9); assert.ok(/No azimuth in rows 4, 5/.test(txt(app.el('wp_tblw_survey'))));
      type(2, '45'); assert.deepStrictEqual(survey(app).map((r) => r[2]), [0, 0, 45, 45, 45]); assert.near(S(app).W.nodes.midPerfTvd, tvd, 1e-9);
      go(app, 'home'); go(app, 'wellperf'); type(3, '45'); type(4, '60'); assert.strictEqual(txt(app.el('wp_tblw_survey')), ''); type(2, '50'); assert.deepStrictEqual(survey(app).map((r) => r[2]), [0, 0, 50, 45, 60]);
    },
  },
  {
    name: 'F62R-17 the line "direction is not given" belongs to its survey and its well: gone on an example, on a new well; back on the first well',
    wp: WP,
    run(app, assert) {
      const W = app.win, L = () => txt(app.el('wp_tblw_survey')); go(app, 'wellperf'); example(app, 'gas'); paste(app, '0 0\n2000 0\n3000 20\n10000 30'); assert.ok(/not given/.test(L()));
      example(app, 'oil'); assert.strictEqual(L(), '');
      example(app, 'gas'); paste(app, '0 0\n2000 0\n3000 20\n10000 30'); app.flush(400); const w1 = W.WTS_wells.active();
      W.WTS_wells.create('Well 2'); app.flush(400); go(app, 'home'); go(app, 'wellperf'); assert.notStrictEqual(W.WTS_wells.active(), w1); assert.deepStrictEqual(survey(app), []); assert.strictEqual(L(), '');
      W.WTS_wells.switchTo(w1); app.flush(400); go(app, 'home'); go(app, 'wellperf'); assert.strictEqual(survey(app).length, 4); assert.ok(/not given/.test(L()));
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'F62R-18 inclined stations typed but not usable beside a vertical survey: Checks says that the well is solved as vertical',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'wellperf'); example(app, 'gas'); W.WTS_wp_model.write(app.toWin({ survey: [[0, 0, 0], [2000, 0, 0]] })); go(app, 'home'); go(app, 'wellperf');
      assert.ok(!/vertical well/.test(txt(app.el('wp_verd'))));
      app.click(app.find('[data-act="add"][data-t="survey"]'));
      const cell = (r, c) => app.findAll('#wp_tbl_survey tbody tr')[r].querySelector('[data-c="' + c + '"]');
      app.input(cell(2, 0), '1500'); app.input(cell(2, 1), '20'); app.fire(cell(2, 1), 'change'); W.calcWellPerf(); app.flush(100);
      assert.ok(/⚠ solved as a vertical well: the 1 inclined station\(s\)/.test(txt(app.el('wp_verd'))), txt(app.el('wp_verd')).slice(0, 200));
    },
  },
  // ── repair round 2 ──
  {
    name: 'R622-3 the header of a pasted survey: columns by their names, depths in the unit it names (ft page and m page), or refused in words',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'wellperf'); example(app, 'gas');
      const V = [[0, 0, 0], [3000, 0, 45], [6000, 30, 45], [8000, 40, 45], [10200, 40, 45]];
      assert.ok(/^✓ 5 station\(s\) pasted\.$/.test(paste(app, 'MD (ft)\tInc (deg)\tAzi (deg)\n' + V.map((r) => r.join('\t')).join('\n')))); assert.deepStrictEqual(survey(app), V);
      const q = W.WTS_state.wellperf.op.q, az = V.map((r) => [r[0], r[2], r[1]]);
      const ok = (t, want, re) => { example(app, 'gas'); const m = paste(app, t), s = survey(app); assert.strictEqual(s.length, want.length, m); s.forEach((r, i) => r.forEach((v, j) => assert.near(v, want[i][j], 1e-6, t.slice(0, 40)))); assert.ok(/^✓/.test(m) && re.test(m), m); };
      ok('MD (ft)\tAzimuth (deg)\tInclination (deg)\n' + az.map((r) => r.join('\t')).join('\n'), V, /MD = column 1, Inc = column 3, Azi = column 2/); assert.strictEqual(W.WTS_state.wellperf.op.q, q);
      ok('MD,Azi,Inc\n' + az.map((r) => r.join(',')).join('\n'), V, /Inc = column 3/);
      ok('MD Azi Inc\nft deg deg\n' + az.map((r) => [r[0].toLocaleString('en-US'), r[1], r[2]].join(' ')).join('\n'), V, /Inc = column 3/);
      ok('Station\tMeasured Depth\tTVD\tInc\tAzi\tDLS\n\tft\tft\tdeg\tdeg\t\n' + V.map((r, i) => [i + 1, r[0], r[0] * 0.9, r[1], r[2], 1.5].join('\t')).join('\n'), V, /MD = column 2, Inc = column 4, Azi = column 5/);
      // metres on the ft page
      const m0 = [[0, 0, 0], [1000, 0, 45], [2000, 30, 45], [3109, 40, 45]], F = m0.map((r) => [r[0] / 0.3048, r[1], r[2]]);
      for (const h of ['MD (m)\tInc\tAzi', 'MD\tInc\tAzi\nm\tdeg\tdeg', 'MD m\tInc\tAzi', 'Measured Depth [mRKB]\tInclination\tAzimuth']) ok(h + '\n' + m0.map((r) => r.join('\t')).join('\n'), F, /depths were pasted in m and are shown in ft/);
      ok('1000 m 0° 45°\n2000 m 30° 45°\n3109 m 40° 45°', F.slice(1), /pasted in m/);
      // refused, and the survey stays
      example(app, 'gas'); const sv = survey(app);
      [['MD\tTVD\n0\t0\n5000\t4900\n10200\t9000', /names a TVD and no inclination.*choose "MD · TVD" first/], ['MD\tInc (rad)\tAzi\n0\t0\t0\n10200\t0.5\t45', /another unit than degrees/], ['Azi\tInc\n0\t0\n45\t30', /does not name the measured depth/],
        ['MD\tAzi\tInc\n0\t0\t0\n3000\t45\t0\t9\n10200\t45\t40', /Row 2 .*does not have the 3 columns/], ['MD (ft)\tInc\tAzi\n1000 m\t0\t0\n3109 m\t30\t0', /named in ft and in m/]].forEach(([t, re]) => {
        const m = paste(app, t); assert.ok(/^⚠ Nothing was pasted; the survey in the table stays/.test(m) && re.test(m), m); assert.deepStrictEqual(survey(app), sv);
      });
      // feet on the metric page; no unit = the page's
      W.WTS_units.setSystem('metric'); app.flush(100);
      ok('MD (ft)\tInc\tAzi\n' + V.map((r) => r.join('\t')).join('\n'), V, /pasted in ft and are shown in m/);
      ok('MD\tInc\tAzi\n' + m0.map((r) => r.join('\t')).join('\n'), F, /pasted\.$/);
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'R622-4 degrees and minutes in a pasted survey: 30°15\' is 30.25; what cannot be read is named, never cut to its first number',
    wp: WP,
    run(app, assert) {
      go(app, 'wellperf'); example(app, 'gas'); const E = [[0, 0, 0], [3000, 0, 0], [6000, 30.25, 45], [10200, 45.5, 45]];
      ["0\t0\t0\n3000\t0\t0\n6000\t30°15'\t45\n10200\t45°30'\t45", "0 0 0\n3000 0 0\n6000 30° 15' 45\n10200 45°30'0\" 45", '0,0,0\n3000,0,0\n6000,30°15,45°\n10200,45º30′,45°'].forEach((t) => { example(app, 'gas'); const m = paste(app, t); assert.deepStrictEqual(survey(app), E, t + ' → ' + m); assert.ok(/^✓ 4/.test(m), m); });
      const m = paste(app, "0\t0\t0\n3000\t0\t0\n6000\t30°75'\t45\n7000\t30 15\t45\n8000\t30\t45\n10200\t45\t45"); assert.ok(/2 row\(s\) not used: row 3 \(6,000 ft\): no inclination; row 4/.test(m), m);
      app.win.WTS_a11y.decimalComma(true); example(app, 'gas'); paste(app, "0\t0\t0\n3000\t0\t0\n6000\t30°7'30\"\t45\n10200\t45°30'\t45"); assert.deepStrictEqual(survey(app).map((r) => r[1]), [0, 0, 30.125, 45.5]); app.win.WTS_a11y.decimalComma(false);
    },
  },
];
