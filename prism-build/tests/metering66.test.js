// Release 6.6, lane M1: the six metering pages in the new form (docs/UI-PLAN.md 5.1, 5.6). Reports and numbers are compared with the old page by ui-check --compare; here
// stands what is new on them, with known answers.
//   MT1  a pasted block: heading in another order, units over the columns, the run number in front, decimal comma, what is refused and what is named as not read
//   MT2  Meter Proving: a block goes from its cell to the right and down, one Undo brings all of it back; Clear and Example; the averages are a fold and stay in the report
//   MT3  Sampling & GOR QC: every line on its own tab, the box stays one in the report; the bottle tile judges bottles only; the orifice budget goes with the well
//   MT4  Oil & Gas Rate: Next reading moves the reading, waits without an error, comes back with Undo
//   MT5  MCF & Shrinkage hands its shrinkage over as a factor; nothing of it is in a file, and it goes with the well
//   MT6  Orifice Plate Selection: a button per plate, its table is the same in the report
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
      assert.strictEqual(tile('Bottles').value, '4 of 4 good'); assert.strictEqual(tile('Bottles').st, 'ok'); assert.strictEqual(tile('Correction').st, 'warn'); assert.match(say('rates'), /change the gas rate by -3\.09 %/); assert.ok(!/change the gas rate/.test(say('bottles'))); assert.match(say('mpfm'), /standard conditions agree/); assert.match(say('unc'), /Screening estimate/);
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
];
