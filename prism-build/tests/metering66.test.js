// Release 6.6, lane M1: the six metering pages in the new form (docs/UI-PLAN.md 5.1, 5.6). Reports and numbers are compared with the old page by ui-check --compare; here
// stands what is new on them, with known answers.
//   MT1  a pasted block: heading in another order, units over the columns, the run number in front, decimal comma, what is refused and what is named as not read
//   MT2  Meter Proving: a block goes from its cell to the right and down, one Undo brings all of it back; Clear and Example; the averages are a fold and stay in the report
//   MT3  Sampling & GOR QC: every line on its own tab, the box stays one in the report; the bottle tile judges bottles only; the orifice budget goes with the well
//   MT4  Oil & Gas Rate: Next reading moves the reading, waits without an error, comes back with Undo
//   MT5  MCF & Shrinkage hands its shrinkage over as a factor; nothing of it is in a file, and it goes with the well
//   MT6  Orifice Plate Selection: a button per plate, its table is the same in the report
// Repairs after the check of the pages (M1C-1 to M1C-15):
//   MT7  Example twice, Clear and then Example: the Undo of the first press stays or comes back; what was typed before an Undo is named and can come back
//   MT8  a pasted sheet: the line of averages is no run; the type of a bottle never stays from the row before
//   MT9  a gas bottle that failed: the page says that its gravity still counts, on both tabs; a line that is always there is no warning mark
//   MT10 a wrong entry: red field, line that leads to it, ✗ on its tab, and the refusal names the field; MT11 the message of Next reading goes with the new reading
//   MT12 Orifice and Meter Proving: closed lines of the folds, hint of the site pressure, names of two rows of Take from
'use strict';
const WP = 'V66M1';
const go = (app, r) => { app.hook.nav(r); app.flush(300); };
const frame = (app, r) => app.win.WTS_pageKit.get(r);
const vals = (app, ids) => ids.map((i) => app.win.WTS_units.runCanonical(() => app.el(i).value));
const pasteInto = (app, id, text) => { const W = app.win, e = new W.Event('paste', { bubbles: true, cancelable: true }); Object.defineProperty(e, 'clipboardData', { value: { getData: () => text } }); app.el(id).focus(); app.el(id).dispatchEvent(e); app.flush(50); };
const undo = (app) => { const b = app.findAll('.wts-msg button').find((x) => /Undo/.test(x.textContent)); if (!b) throw new Error('no Undo'); app.click(b); app.flush(50); };
const RUN = ['iv', 'tp', 'pp', 'tm', 'pm'], run = (k) => RUN.map((x) => 'pv_' + x + k);
const model = (app, r) => JSON.stringify(app.win.WTS_reportModel.page({ route: r }).results);

module.exports = [
  {
    name: 'MT1 pasted tables: heading, units and the number in front are understood; a unit or a heading that is not known is refused in words',
    wp: WP,
    run(app, assert) {
      const R = app.win.WTS_gridPaste.read, C = app.toWin([{ name: 'Volume', cat: 'volumeReading', names: ['ivm'] }, { name: 'Prover T', cat: 'temperature', names: ['tp'] }, { name: 'Prover P', cat: 'pressureG', names: ['pp'] }]);
      let r = R('Run\tPp (bar)\tIVm (m3)\tTp (°C)\n1\t10\t1\t20\n2\t-\t2\t100', C);
      assert.strictEqual(r.error, ''); assert.rel(r.rows[0][2], 145.0377, 1e-5, '10 bar in psi'); assert.rel(r.rows[0][0], 6.289811, 1e-5, '1 m³ in bbl'); assert.near(r.rows[0][1], 68, 1e-6); assert.near(r.rows[1][1], 212, 1e-6); assert.strictEqual(r.rows[1][2], null, 'a dash is an empty cell');
      r = R('1 49.95 78.2 95\n2 49.96 78.3 96', C); assert.strictEqual(JSON.stringify(r.rows), '[[49.95,78.2,95],[49.96,78.3,96]]', 'the run number in front');
      r = R('49.95;25 °C;95 psig', C); assert.near(r.rows[0][1], 77, 1e-6, 'a unit behind the number');
      r = R('IVm\tTp\tPp\n(m³)\t(°C)\t(kPa)\n1\t20\t100', C); assert.rel(r.rows[0][2], 14.50377, 1e-5, 'a line of units under the heading');
      assert.match(R('IVm;Tp (furlong)\n1;2', C).error, /furlong.*Prover T.*not a unit/); assert.match(R('one;two;three\n1;2;3', C).error, /heading was not understood.*Volume, Prover T, Prover P/); assert.match(R('IVm;Tp;Tp\n1;2;3', C).error, /Two columns/);
      r = R('49.95;abc;95', C); assert.strictEqual(r.bad.length, 1); assert.match(r.bad[0], /row 1, Prover T: “abc”/); assert.strictEqual(r.rows[0][0], 49.95);
      r = R('IVm;Tp;Density\n1;2;3', C); assert.match(r.notes.join(), /density.*not used/);
      assert.match(R('  \n', C).error, /nothing to read/);
      app.win.WTS_a11y.decimalComma(true); r = R('49,95\t78,2\t95', C); assert.strictEqual(r.rows[0][0], 49.95); app.win.WTS_a11y.decimalComma(false);
    },
  },
  {
    name: 'MT2 Meter Proving: paste, Clear, Example and their Undo in both unit systems; averages and factors as a fold, the same rows in the report',
    wp: WP,
    run(app, assert) {
      const W = app.win, S = () => W.WTS_state.proving; go(app, 'proving'); const F = frame(app, 'proving'); assert.ok(F); assert.strictEqual(F.lost.length, 0, F.lost.join());
      assert.match(model(app, 'proving'), /Prover base volume.*ISVm.*Meter factor \(average data method\)/); assert.ok(app.findAll('#pv_res .wts-fold .rrow').some((x) => /Average IVm/.test(x.textContent)));
      for (const sys of ['imperial', 'metric']) {
        W.WTS_units.setSystem(sys); app.flush(20); const was = vals(app, run(2).concat(run(3), run(4)));
        pasteInto(app, 'pv_pp2', 'Pp (bar)\tTm (°F)\n6\t77\n7\t79'); assert.rel(+vals(app, ['pv_pp2'])[0], 87.0226, 1e-5); assert.near(+vals(app, ['pv_tm3'])[0], 79, 1e-6, sys); assert.strictEqual(vals(app, ['pv_iv2', 'pv_tp3']).join(), [was[0], was[6]].join(), 'cells beside the block stay');
        undo(app); assert.deepStrictEqual(vals(app, run(2).concat(run(3), run(4))).map(Number), was.map(Number), sys + ': exact way back');
      }
      W.WTS_units.setSystem('imperial'); app.flush(20);
      const all = [].concat(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(run)), rows = () => F.table.bar.more(F), before = vals(app, all).join(); rows().find((x) => /Clear/.test(x.label)).run(); app.flush(20);
      assert.ok(vals(app, all).every((x) => x === '')); assert.strictEqual(S().mf, null); assert.strictEqual(vals(app, ['pv_api'])[0], '32.5', 'the liquid stays'); assert.match(rows().find((x) => /Clear/.test(x.label)).why, /No run/); undo(app); assert.strictEqual(vals(app, all).map((x) => (x === '' ? '' : +x)).join(), before.split(',').map((x) => (x === '' ? '' : +x)).join());
      app.input('pv_iv1', '49.90'); app.flush(20); rows().find((x) => x.label === 'Example').run(); app.flush(20); assert.near(S().mf, 1.0012, 1e-9); undo(app); assert.strictEqual(vals(app, ['pv_iv1'])[0], '49.90');
      app.input('pv_iv2', ''); app.input('pv_pm3', ''); app.flush(20); const li = app.find('#pv_res .val-error li'); assert.strictEqual(li.getAttribute('data-k'), 'run3'); F.tab('chain'); app.click(li); app.flush(50); assert.strictEqual(app.document.activeElement.id, 'pv_pm3'); assert.strictEqual(F.panes.id(), 'runs', 'the line opens the tab of its field');
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'MT3 Sampling & GOR QC: lines on their tabs, one box in the report, the tile judges the bottles, the budget of another page goes with the well',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'aga3'); app.input('a_oD', '2.125'); app.flush(1000); go(app, 'sepqc'); const F = frame(app, 'sepqc'); assert.strictEqual(F.lost.length, 0, F.lost.join());
      const tile = (n) => W.WTS_pageKit.get('sepqc').table.answers().find((a) => a.label === n), say = (t) => app.findAll('.pgk-say').find((x) => x.getAttribute('data-wts-pane') === t).textContent;
      assert.strictEqual(tile('Bottles').value, '4 of 4 good'); assert.strictEqual(tile('Bottles').st, 'ok'); assert.strictEqual(tile('Correction').st, 'warn'); assert.match(say('rates'), /change the gas rate by -3\.09 %/); assert.ok(!/change the gas rate/.test(say('bottles'))); assert.match(say('mpfm'), /standard conditions agree/); assert.strictEqual(say('unc'), '', 'the note of the estimate is no warning (MT9)');
      assert.match(app.el('sq_unc').textContent, /No rate of the multiphase meter is entered/); assert.ok(!/No rate of the multiphase/.test(model(app, 'sepqc'))); assert.strictEqual((model(app, 'sepqc').match(/"title":"Rate Uncertainty/g) || []).length, 1);
      app.input('sq_bpo1', '300'); app.flush(20); assert.strictEqual(tile('Bottles').st, 'bad'); assert.strictEqual(tile('Bottles').value, '3 of 4 good'); assert.match(say('bottles'), /possible leak or lost gas/); app.input('sq_bpo1', '495'); app.flush(20);
      const was = vals(app, ['sq_ugas'])[0]; W.WTS_takeFrom.menu('sepqc').find((x) => x.id === 'sepqc_agaU').run(); app.flush(50); assert.ok(W.WTS_state.uncert.sepqc.gas.ok); assert.match(app.el('sq_unc').textContent, /Orifice gas budget/); assert.strictEqual(F.panes.id(), 'unc'); undo(app); assert.strictEqual(vals(app, ['sq_ugas'])[0], was); assert.ok(!/Orifice gas budget/.test(app.el('sq_unc').textContent), 'and the budget goes with it');
      W.sepqcGasFromAga3(); assert.match(app.el('sq_unc').textContent, /Orifice gas budget/); W.document.dispatchEvent(new W.CustomEvent('wts:well-changed', { detail: {} })); W.calcSepQC(); assert.ok(!/Orifice gas budget/.test(app.el('sq_unc').textContent), 'nothing of the last well');
      pasteInto(app, 'sq_bid1', 'ID;Type;Opening pressure (bar)\nS-1;gas;30\nS-2;oil;31'); assert.strictEqual(vals(app, ['sq_bid1', 'sq_bk1', 'sq_bid2', 'sq_bk2']).join(), 'S-1,gas,S-2,oil'); assert.rel(+vals(app, ['sq_bpo1'])[0], 435.113, 1e-5); undo(app); assert.strictEqual(vals(app, ['sq_bid1', 'sq_bk1', 'sq_bpo1']).join(), 'A-101,oil,495');
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'MT4 Oil & Gas Rate: Next reading, its waiting text and its Undo; a second press changes nothing',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'oilgas'); const F = frame(app, 'oilgas'), next = () => { app.click('og_next'); app.flush(20); }, res = () => app.el('og_res').textContent;
      app.input('og_m1', '1031.2'); app.flush(20); const oil = W.WTS_state.oilgas.oil_stbd; next(); assert.strictEqual(vals(app, ['og_m0', 'og_m1']).join(), '1031.2,'); assert.match(res(), /as soon as the current meter reading is typed\. Last reading: oil 677\.\d BPD/); assert.ok(!app.find('#og_res .val-error'));
      assert.strictEqual(app.document.activeElement.id, 'og_m1'); next(); assert.strictEqual(vals(app, ['og_m0', 'og_m1']).join(), '1031.2,'); undo(app); assert.strictEqual(vals(app, ['og_m0', 'og_m1']).join(), '1000,1031.2'); assert.strictEqual(W.WTS_state.oilgas.oil_stbd, oil);
      next(); app.input('og_m1', '900'); app.flush(20); assert.match(res(), /must not be below the previous/, 'a real mistake is still said'); app.input('og_m1', ''); app.input('og_api', ''); app.flush(20); assert.ok(app.findAll('#og_res .val-error').length >= 1);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'MT5 MCF & Shrinkage: 15 % shrinkage is the factor 0.85 on Oil & Gas Rate; the kept result is in no file and goes with the well',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'mcfshr'); const why = () => W.WTS_takeFrom.menu('oilgas').find((x) => x.id === 'oilgas_mcfshr').why; assert.ok(/MCF[\s\S]*Shrinkage %/.test(app.el('ms_res').textContent)); go(app, 'oilgas'); assert.strictEqual(why(), null);
      W.WTS_takeFrom.menu('oilgas').find((x) => x.id === 'oilgas_mcfshr').run(); app.flush(20); app.click(app.find('.wts-take-ov:not([hidden]) .wts-b--main')); app.flush(20); assert.near(+vals(app, ['og_sf'])[0], 0.85, 1e-9); undo(app); assert.strictEqual(vals(app, ['og_sf'])[0], '0.95');
      assert.ok(!/mcfshr/.test(JSON.stringify(W.WTS_state))); W.WTS_state = {}; assert.match(why(), /No result there yet/);
    },
  },
  {
    name: 'MT6 Orifice Plate Selection: the button of a plate asks on the AGA-3 page; the report holds the table without it',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'orifice'); const b = app.findAll('#op_res .op-go'); assert.strictEqual(b.length, 7); assert.ok(!/Use →/.test(model(app, 'orifice'))); assert.match(model(app, 'orifice'), /"t":"1\.875"/);
      app.click(b[4]); app.flush(300); assert.strictEqual(app.hook.page(), 'aga3'); assert.strictEqual(vals(app, ['a_oD'])[0], '2.0', 'nothing is taken without a press'); const box = app.find('.wts-take-ov:not([hidden])'); if (box) app.click(box.querySelectorAll('.wts-take-f .wts-b')[0]);
      go(app, 'orifice'); app.click(app.findAll('#op_res .op-go')[2]); app.flush(300); app.click(app.find('.wts-take-ov:not([hidden]) .wts-b--main')); app.flush(20); assert.strictEqual(+vals(app, ['a_oD'])[0], 1.75);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'MT7 Example pressed twice, Clear before it, a value typed before Undo: nothing of the user is lost without a word',
    wp: WP,
    run(app, assert) {
      const W = app.win, msg = () => app.findAll('.wts-msg').map((x) => x.textContent).join(), more = (r, l) => { frame(app, r).table.bar.more(frame(app, r)).find((x) => x.label.indexOf(l) === 0).run(); app.flush(30); };
      for (const [r, own] of [['proving', { pv_iv1: '51.111', pv_api: '41' }], ['sepqc', { sq_qg: '6100', sq_bpo1: '481' }]]) {
        go(app, r); const ids = Object.keys(own); ids.forEach((i) => app.input(i, own[i])); app.flush(30); more(r, 'Example'); assert.notStrictEqual(vals(app, ids).join(), Object.values(own).join()); const was = msg(); more(r, 'Example'); assert.strictEqual(msg(), was, r + ': the first message stays'); undo(app); assert.strictEqual(vals(app, ids).join(), Object.values(own).join());
      }
      go(app, 'proving'); app.input('pv_iv1', '51.111'); app.flush(20); more('proving', 'Clear'); more('proving', 'Example'); undo(app); assert.strictEqual(vals(app, ['pv_iv1'])[0], ''); assert.match(msg(), /runs are cleared.*Undo/); undo(app); assert.strictEqual(vals(app, ['pv_iv1'])[0], '51.111', 'two steps back');
      more('proving', 'Example'); app.input('pv_iv2', '50.5'); app.flush(20); undo(app); assert.strictEqual(vals(app, ['pv_iv1'])[0], '51.111'); assert.match(msg(), /Typed after it and out again: Run 2 meter volume 50\.5/); undo(app); assert.strictEqual(vals(app, ['pv_iv1', 'pv_iv2']).join(), '49.950,50.5', 'and back');
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'MT8 pasted sheets: averages and totals are no rows; the type of a bottle comes from its values or is called a guess',
    wp: WP,
    run(app, assert) {
      const W = app.win, msg = () => app.findAll('.wts-msg').map((x) => x.textContent).join(), box = (p, t) => { const b = app.el(p + '_pastebox'); b.hidden = false; b.querySelector('textarea').value = t; app.click(b.querySelector('[data-gp=go]')); app.flush(60); };
      const R = W.WTS_gridPaste.read, C = app.toWin([{ name: 'Volume', cat: 'volumeReading', names: ['ivm'] }, { name: 'Prover T', cat: 'temperature', names: ['tp'] }]), rows = (t) => JSON.stringify(R(t, C, app.toWin({ what: 'run' })).rows);
      assert.strictEqual(rows('1;49.95;78\n2;49.96;78\nMean of 2 runs;49.955;78'), '[[49.95,78],[49.96,78]]', 'without a heading'); assert.strictEqual(rows('1 49.95 78\n2 49.96 78\nAvg. 49.955 78'), '[[49.95,78],[49.96,78]]', 'spaces'); assert.strictEqual(rows('49.95;78\n;Total;99.9'), '[[49.95,78]]'); assert.strictEqual(rows('Run;Volume;Tp\nMax;1;2'), '[]');
      go(app, 'proving'); box('pv', 'Run\tMeter volume\tProver T\tProver P\tMeter T\tMeter P\n1\t49.95\t78.2\t95\t78\t100\n2\t49.96\t78.2\t95\t78\t100\nAverage\t49.955\t78.2\t95\t78\t100');
      assert.match(msg(), /^2 runs filled in\. Line “Average” left out: not a run\./); assert.strictEqual(vals(app, ['pv_iv3'])[0], ''); assert.strictEqual(W.WTS_state.proving.mf, null); assert.match(app.el('pv_res').textContent, /At least three prover runs/);
      go(app, 'sepqc'); const k = (n) => vals(app, Array.from({ length: n }, (x, i) => 'sq_bk' + (i + 1))).join();
      box('sq', 'A-1\tseparator oil\t495\t100\t505\nA-2\tSeparator gas\t400\t90'); assert.strictEqual(k(3), 'oil,gas,gas'); assert.ok(!/check it|Not read/.test(msg())); box('sq', 'Sample,Pb\n1,505\n2,498'); assert.strictEqual(k(2), 'oil,oil', 'a saturation pressure is of oil'); assert.match(msg(), /Type taken from the values: check it/);
      box('sq', 'A-1\tgas\t400\t90\nA-2\twater\t400\t90\nA-3\t\t400\t90'); assert.strictEqual(k(3), 'gas,oil,gas'); assert.match(msg(), /Not read: row 2, Type: “water”\. Type of bottles 2, 3 is a guess: check it/); assert.ok(app.findAll('#sq_bk1').length);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'MT9 Sampling & GOR QC: a gas bottle that failed still counts and the page says so; no mark for the note of the estimate; the closing line stands in the report only',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'sepqc'); const F = frame(app, 'sepqc'), say = (t) => app.findAll('.pgk-say').find((x) => x.getAttribute('data-wts-pane') === t).textContent, mark = (t) => F.panes.marked(t).st;
      assert.strictEqual(mark('unc'), null); assert.strictEqual(mark('rates'), 'warn'); assert.ok(!/No check failed/.test(say('rates') + say('bottles'))); assert.match(model(app, 'sepqc'), /No check failed; review the 1 warning/); assert.match(model(app, 'sepqc'), /⚠ Screening estimate/); assert.match(app.el('sq_unc').textContent, /Screening estimate, provisional⚠ Screening estimate/);
      assert.ok(!/still counts/.test(say('bottles'))); app.input('sq_shr', '0.91'); /* an own value under Rates that counts for nothing here: beside own bottles the untouched example rates go to no other page (s3) */ app.input('sq_bpo4', '200'); app.input('sq_bsg4', '0.9'); app.flush(20); assert.near(W.WTS_state.sepqc.gorSepCorr, 2329.3, 0.1, 'the calculation is the old one');
      assert.match(say('bottles'), /Bottle 4 failed, but its gravity still counts in the mean/); assert.match(say('rates'), /bottle 4 failed but still counts/); assert.ok(!/still count/.test(model(app, 'sepqc'))); app.input('sq_sgl', '0.75'); app.flush(20); assert.ok(!/still counts/.test(say('bottles') + say('rates')), 'a typed gravity ends it');
      go(app, 'proving'); assert.strictEqual(frame(app, 'proving').panes.marked('unc').st, null); assert.match(model(app, 'proving'), /⚠ Screening estimate/);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'MT10 an entry that is not right: red field, a line that leads to it, ✗ on its tab; a refusal names its field',
    wp: WP,
    run(app, assert) {
      const W = app.win, red = () => app.findAll('#pgBody .input-err').map((e) => e.id).join(), first = (r) => app.find('#' + r + ' .val-error'), at = () => app.document.activeElement.id;
      for (const [r, res, id, v] of [['oilgas', 'og_res', 'og_m1', '900'], ['oilgas', 'og_res', 'og_plate', '6'], ['mcfshr', 'ms_res', 'ms_tf', '900'], ['mcfshr', 'ms_res', 'ms_ss', '70']]) { go(app, r); const was = vals(app, [id])[0]; app.input(id, v); app.flush(30); assert.strictEqual(red(), id); app.el(r === 'oilgas' ? 'og_api' : 'ms_ti').focus(); app.click(first(res)); app.flush(30); assert.strictEqual(at(), id); app.input(id, was); app.flush(30); assert.strictEqual(red(), ''); }
      go(app, 'mcfshr'); app.input('ms_tm', '120'); app.flush(30); const l = app.findAll('#ms_res .val-error'); assert.match(l[0].textContent, /all three blank/); assert.strictEqual(l.map((x) => x.getAttribute('data-f')).join(), 'ms_api,ms_api,ms_tt'); app.input('ms_tm', '');
      go(app, 'proving'); const P = frame(app, 'proving').panes; app.input('pv_iv6', '49.95'); app.flush(30); assert.strictEqual(red(), 'pv_tp6,pv_pp6,pv_tm6,pv_pm6'); assert.strictEqual(P.marked('runs').st, 'bad'); assert.strictEqual(P.marked('ticket').st, null); app.input('pv_iv6', ''); app.flush(30); assert.strictEqual(P.marked('runs').st, null);
      go(app, 'sepqc'); const S = frame(app, 'sepqc').panes; app.input('sq_bsg3', ''); app.input('sq_bsg4', ''); app.flush(30); assert.strictEqual(red(), 'sq_sgl'); assert.strictEqual(S.marked('rates').st, 'bad');
      const no = (r, id) => { go(app, r); return W.WTS_pageKit.get(r).table.rules(app.el(id))[0]; };
      assert.deepStrictEqual([no('sepqc', 'sq_ugas'), no('sepqc', 'sq_ua_cd'), no('sepqc', 'sq_mpg'), no('sepqc', 'sq_sqw'), no('proving', 'pv_u_bsw')], ['Gas rate U95', 'U95 of Cd', 'Gas rate of the multiphase meter', 'Water rate of the separator', 'BS&W U95']);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'MT11 Oil & Gas Rate: the message of Next reading goes when the new reading is typed, so its Undo cannot throw it away',
    wp: WP,
    run(app, assert) {
      go(app, 'oilgas'); app.click('og_next'); app.flush(20); assert.strictEqual(app.findAll('.wts-msg button').length, 2); app.input('og_dp', '55'); app.flush(20); assert.strictEqual(app.findAll('.wts-msg button').length, 2, 'another entry leaves it'); app.input('og_m1', '1009.1'); app.flush(20);
      assert.strictEqual(app.findAll('.wts-msg').length, 0); assert.strictEqual(vals(app, ['og_m0', 'og_m1', 'og_dp']).join(), '1004.5,1009.1,55'); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'MT12 closed lines say what matters, the hint of the site pressure fits, two rows of Take from have two names',
    wp: WP,
    run(app, assert) {
      const W = app.win, line = (id) => app.el(id).closest('.wts-fold').querySelector('.wts-fold-v').textContent; go(app, 'orifice'); assert.strictEqual(line('op_Tb'), '60 °F · 14.696 psia'); assert.strictEqual(app.el('op_patm').placeholder, 'site'); assert.match(app.el('op_patm').title, /site setting/); assert.match(app.el('op_sgb').title, /^Real \(/);
      app.select('op_sgb', 'ideal'); app.flush(20); assert.match(line('op_Tb'), /^ideal gravity · 60 °F$/); assert.strictEqual(app.findAll('#op_res tr')[4].cells[6].querySelectorAll('.op-go').length, 1, 'the button stands at the end of the row'); app.select('op_sgb', 'real');
      go(app, 'proving'); assert.strictEqual(line('pv_bpv'), '50 bbl · limit 0.25 %'); app.input('pv_mft', '0.3'); app.flush(20); assert.strictEqual(line('pv_bpv'), '50 bbl · limit 0.3 %');
      go(app, 'sepqc'); const l = W.WTS_takeFrom.menu('sepqc').map((x) => x.label); assert.strictEqual(new Set(l).size, l.length, l.join()); assert.ok(l.includes('AGA-3 Gas Metering, uncertainty'));
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
];
