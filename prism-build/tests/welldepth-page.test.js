// Release 6.8, page Well Depths (49-calc-welldepth.js).
//   DW1 opens empty; example D3 marked and out of the report · DW2 pairs D2 typed; the last digit in the unit typed; look up with ± · DW3 a wrong row: red field, line that leads to it · DW4 paste: heading in any order, TVD column compared, LAS, a bad cell refuses the whole table
//   DW5 a long list is one record; edit as a table; reload · DW6 send to Nodal Analysis with Undo; pairs send the entered depths · DW7 send to the Well Schematic: angles checked against the depths, too far refused · DW8 Metric and 1,5 · DW9 look up both ways, subsea · DW10 take from both
'use strict';
const X = require('./_v68-a-shapes.js'), WP = 'V68A', plain = (x) => JSON.parse(JSON.stringify(x));
const go = (app) => { app.hook.nav('welldepth'); app.flush(300); };
const F = (app) => app.win.WTS_pageKit.get('welldepth');
const last = (app) => app.win.WTS_welldepth_page.last();
const put = (app, v) => { app.win.WTS_perfkit.put(app.toWin(v)); app.flush(50); };
const more = (app, t) => { F(app).table.bar.more(F(app)).find((x) => x.label.indexOf(t) === 0).run(); app.flush(100); };
const tile = (app, l) => { const t = app.findAll('.wts-ans .wts-a').find((x) => x.firstChild.textContent === l); return t && t.lastChild.textContent; };
const text = (app) => app.el('wdp_out_res').textContent;
const val = (app, id) => app.win.WTS_units.runCanonical(() => app.el(id).value);
const model = (app) => app.win.WTS_reportModel.page({ route: 'welldepth' });
const paste = (app, t) => { F(app).table.bar.imp()[0].run(); app.flush(20); const b = app.el('wdp_pastebox'); b.querySelector('textarea').value = t; app.click(b.querySelector('[data-gp=go]')); app.flush(100); return b.querySelector('[role=alert]').textContent; };
const send = (app, l) => { F(app).table.bar.send(F(app)).find((x) => x.label === l).run(); app.flush(20); const b = app.findAll('.wts-take-ov').pop(); return { t: b ? b.textContent : '', go() { app.click(b.querySelector('.wts-b--main')); app.flush(50); } }; };
const undo = (app) => { app.click(app.findAll('.wts-msg button').find((x) => /Undo/.test(x.textContent))); app.flush(50); };
const D2 = () => { const v = { wdp_mode: 'tvd' }; X.D2.md.forEach((m, i) => { v['wdp_md_' + (i + 1)] = m; v['wdp_tvd_' + (i + 1)] = X.D2.tvd[i]; }); return v; };
module.exports = [
  { name: 'DW1 opens empty; the example is the horizontal well and stays out of the report', wp: WP, run(app, assert) {
    go(app); assert.strictEqual(F(app).lost.length, 0, F(app).lost.join()); assert.match(text(app), /Enter the rows/); assert.strictEqual(model(app).results.length, 0); more(app, 'Fill in'); assert.strictEqual(tile(app, 'Deepest'), '7,909.9 ft'); assert.strictEqual(tile(app, 'Inclination, max'), '94.0°'); assert.strictEqual(tile(app, 'Last MD, TVD'), '10,000, 7,883.7 ft'); assert.strictEqual(model(app).results.length, 0); put(app, { wdp_md_5: 10100 }); assert.ok(model(app).results.some((s) => s.title === 'Stations')); assert.deepEqual(app.consoleErrors(), []);
  } },
  { name: 'DW2 depth pairs: averages, range, smooth angle, last digit as entered; between two rows ±', wp: WP, run(app, assert) {
    go(app); put(app, D2()); const P = last(app).P; assert.near(P.res, 0.1, 1e-9); assert.near(P.stations[3].avg, X.D2.avg[2], 1e-4); assert.match(text(app), /Depths taken as given to0\.1 ft \(as entered\)/); assert.match(text(app), /At|Notes Depths alone say nothing about the azimuth/); assert.match(text(app), /For tool passage use the survey/); assert.strictEqual(tile(app, 'Smooth path'), 'within 0.08 ft'); assert.strictEqual(app.el('wdp_inc_1').closest('td').style.display, 'none');
    put(app, { wdp_q_1: 1750 }); assert.match(text(app), /1,750\.00.*± \d\.\d\d/); put(app, { wdp_digit: 1 }); assert.strictEqual(last(app).P.res, 1); assert.match(text(app), /given to1 ft/);
  } },
  { name: 'DW3 an impossible row: the words of the refusal, the red field, the way to it', wp: WP, run(app, assert) {
    go(app); put(app, D2()); put(app, { wdp_tvd_4: 2100 }); const li = app.find('#wdp_out_res .val-error li'); assert.match(li.textContent, /Row 4: the TVD goes 602\.5 ft deeper than the row above, the measured depth only 500\.0 ft/); assert.ok(app.el('wdp_tvd_4').classList.contains('input-err')); F(app).tab('lookup'); app.click(li); app.flush(20); assert.strictEqual(app.document.activeElement.id, 'wdp_tvd_4'); assert.strictEqual(app.win.WTS_state.welldepth.ok, false);
  } },
  { name: 'DW4 paste: columns in any order, metres, the TVD of the file compared, LAS; a bad cell refuses the table', wp: WP, run(app, assert) {
    go(app); assert.strictEqual(paste(app, 'Azimuth\tMD (m)\tIncl\n20\t0\t0\n20\t1000\t15\n45\t1030.48\t25'), ''); assert.rel(+val(app, 'wdp_md_2'), 3280.84, 1e-5); assert.strictEqual(val(app, 'wdp_azi_3'), '45'); assert.strictEqual(last(app).P.stations.length, 3);
    assert.strictEqual(paste(app, 'MD;Inc;Azi;TVD\n0;0;0;0\n6000;0;0;6000\n9000;90;0;7909.2\n10000;90;0;7909.9'), ''); assert.match(text(app), /TVD column of the fileup to 0\.66 ft away, row 3/); assert.match(app.find('.wts-msg').textContent, /with the inclination; its TVD column is compared/);
    assert.match(paste(app, 'MD;Inc;Azi\n0;0;0\n500;1o;3'), /Nothing was taken\. Not a number: row 2, Inclination/); assert.strictEqual(last(app).P.stations.length, 4, 'what stood there stays'); app.click(app.find('#wdp_pastebox [data-gp=x]'));
    assert.strictEqual(paste(app, '~Version\nVERS. 2.0 :\nWRAP. NO :\n~Well\nNULL. -999.25 :\n~Curve\nDEPT.F :\nINCL.DEG :\nAZIM.DEG :\n~A\n0 0 0\n3500 15 20\n3600 25 45\n'), ''); assert.near(last(app).P.stations[2].dogleg, X.D1.dl, 1e-4); assert.strictEqual(paste(app, 'md,tvd\n0,0\n1000,999'), ''); assert.strictEqual(last(app).mode, 'tvd');
  } },
  { name: 'DW5 1,500 rows are kept as one record, thinned in the table, whole after a reload; a short one can be edited', wp: WP, run(app, assert) {
    go(app); const l = ['MD;Inc;Azi']; for (let i = 0; i < 1500; i++) l.push(i * 10 + ';' + Math.min(60, i / 10).toFixed(1) + ';30'); assert.strictEqual(paste(app, l.join('\n')), ''); assert.strictEqual(last(app).n, 1500); assert.match(text(app), /One of every 5 of 1500 stations/); assert.match(app.el('wdp_long').textContent, /1500 rows/); assert.ok(!/Edit as a table/.test(app.el('wdp_long').textContent)); app.flush(1000);
    const b = app.reload(); go(b); assert.strictEqual(last(b).n, 1500); more(b, 'Clear'); assert.ok(last(b).empty); undo(b); assert.strictEqual(last(b).n, 1500); paste(b, 'MD;Inc;Azi;TVD\n0;0;0;0\n500;0;0;500'); b.click(b.find('[data-wdp=edit]')); b.flush(50); assert.strictEqual(val(b, 'wdp_md_2'), '500'); assert.strictEqual(b.el('wdp_rec').value, '');
  } },
  { name: 'DW6 send to Nodal Analysis: now and new, Undo; depth pairs go as they were entered, never the worked out angles', wp: WP, run(app, assert) {
    const M = app.win.WTS_wp_model; M.write(app.toWin({ survey: [[0, 0, 0], [5000, 10, 20]] })); go(app); put(app, { wdp_md_1: 0, wdp_inc_1: 0, wdp_md_2: 3000, wdp_inc_2: 20, wdp_azi_2: 45, wdp_md_3: 6000, wdp_inc_3: 30 }); let s = send(app, 'Nodal Analysis'); assert.match(s.t, /2 rows to 5,000 ft/); assert.match(s.t, /3 rows to 6,000 ft/); assert.match(s.t, /has to be the same on both pages/); assert.match(s.t, /filled in 1 rows? from the station above/); s.go(); assert.strictEqual(JSON.stringify(M.read().well.survey), '[[0,0,45],[3000,20,45],[6000,30,45]]'); undo(app); assert.strictEqual(JSON.stringify(M.read().well.survey), '[[0,0,0],[5000,10,20]]');
    more(app, 'Clear'); put(app, D2()); s = send(app, 'Nodal Analysis'); assert.match(s.t, /no worked out angles/); s.go(); assert.strictEqual(JSON.stringify(M.read().well.survey), JSON.stringify(X.D2.md.map((m, i) => [m, X.D2.tvd[i]])));
  } },
  { name: 'DW7 send to the Well Schematic: blank azimuths stay blank; angles from depths are held against the depths first', wp: WP, run(app, assert) {
    go(app); const row = () => F(app).table.bar.send(F(app)).find((x) => x.label === 'Well Schematic'); put(app, D2()); assert.match(row().why, /No schematic/); app.win.WTS_schem.store.write(app.win.WTS_schem_lib.SAMPLES.a1.build(), app.toWin({ reason: 'test' })); assert.strictEqual(row().why, null); let s = send(app, 'Well Schematic'); assert.match(s.t, /worked out from the depths \(provisional\): the TVD there can be up to 0\.\d\d ft away/); s.go();
    const M = app.win.WTS_schem.store.read(), mc = app.win.WTS_wellbore.surveyMC(app.toWin(M.survey.rows.map((r) => [r.md_ft, r.inc_deg, 0]))); mc.stations.forEach((q, i) => assert.near(q.tvd, X.D2.tvd[i], 0.5)); undo(app); assert.ok(!app.win.WTS_schem.store.read().survey);
    more(app, 'Clear'); put(app, { wdp_mode: 'tvd', wdp_md_1: 0, wdp_tvd_1: 0, wdp_md_2: 1000, wdp_tvd_2: 1000, wdp_md_3: 1200, wdp_tvd_3: 1000, wdp_md_4: 1400, wdp_tvd_4: 1200, wdp_md_5: 1600, wdp_tvd_5: 1200 }); s = send(app, 'Well Schematic'); if (/Not sent/.test(app.find('.wts-msg') ? app.find('.wts-msg').textContent : '')) assert.match(app.find('.wts-msg').textContent, /would be up to .* away/); else assert.match(s.t, /can be up to/);
    more(app, 'Clear'); put(app, { wdp_mode: 'inc', wdp_md_1: 0, wdp_inc_1: 0, wdp_md_2: 3000, wdp_inc_2: 20, wdp_azi_2: 45, wdp_md_3: 6000, wdp_inc_3: 30 }); app.findAll('.wts-take-ov').forEach((x) => x.remove()); s = send(app, 'Well Schematic'); assert.match(s.t, /stays empty in 1 rows/); s.go(); assert.strictEqual(app.win.WTS_schem.store.read().survey.rows[2].azi_deg, null);
  } },
  { name: 'DW8 Metric and 1,5: depths in metres, the last digit counted in metres, no feet left', wp: WP, run(app, assert) {
    const W = app.win; W.WTS_units.setSystem('metric'); W.WTS_a11y.decimalComma(true); go(app); paste(app, 'MD;TVD\n0;0\n300,0;300,0\n400,0;399,5\n500,0;495,2'); assert.rel(last(app).P.res, 0.1 / 0.3048, 1e-9); assert.match(text(app), /given to0,1 m \(as entered\)/); assert.strictEqual(tile(app, 'Last MD, TVD'), '500, 495,2 m'); assert.ok(!/\d ft\b/.test(text(app).replace(/one foot, 100 ft/, '')), text(app)); W.WTS_units.setSystem('imperial'); app.flush(50); assert.match(tile(app, 'Last MD, TVD'), /^1[.,]?640, 1[.,]?624[.,]7 ft$/);
  } },
  { name: 'DW9 look up both ways, more than one answer, subsea, below the last station', wp: WP, run(app, assert) {
    go(app); more(app, 'Fill in'); put(app, { wdp_md_1: 0, wdp_azi_1: 45, wdp_elev: 85, wdp_q_1: 8350, wdp_q_2: 10500, wdp_q_3: 12000 }); assert.match(text(app), /Subsea TVD/); assert.match(text(app), /below the last station/); assert.match(text(app), /more than 1,000 ft below the last station/); const t = last(app); put(app, { wdp_dir: 'tvd', wdp_q_1: 7890, wdp_q_2: '', wdp_q_3: 9000 }); assert.match(text(app), /this TVD is passed twice/); assert.match(text(app), /The deepest is 7,909\.9 ft/); assert.ok(t);
  } },
  { name: 'DW10 take the survey of the Well Schematic and of Nodal Analysis (two columns open the depths)', wp: WP, run(app, assert) {
    go(app); const m = (l) => app.win.WTS_takeFrom.menu('welldepth').find((x) => x.label === l); assert.ok(m('Well Schematic').why && m('Nodal Analysis').why); app.win.WTS_wp_model.write(app.toWin({ survey: [[0, 0], [1000, 1000], [2000, 1900]] })); m('Nodal Analysis').run(); app.flush(50); assert.strictEqual(last(app).mode, 'tvd'); assert.strictEqual(val(app, 'wdp_tvd_3'), '1900');
    const S = app.win.WTS_schem, r = S.op.setSurvey(app.win.WTS_schem_lib.SAMPLES.a1.build(), app.toWin({ rows: [[0, 0, null], [5000, 12, 80]], source: 'pasted' })); S.store.write(r.M, app.toWin({ reason: 'test' })); m('Well Schematic').run(); app.flush(50); assert.strictEqual(last(app).mode, 'inc'); assert.strictEqual(val(app, 'wdp_azi_2'), '80'); assert.strictEqual(val(app, 'wdp_azi_1'), ''); assert.deepEqual(app.consoleErrors(), []);
  } },
];
