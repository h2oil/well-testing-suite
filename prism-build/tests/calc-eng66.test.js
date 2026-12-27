// Release 6.6, corrections of the engineering check of all calculators: places where a page passed something that cannot be, or judged at the wrong state,
// without a word. Every number here is worked out in the test on its own way, not with the function under test.
//   EG1 Tank Calculator: a level above the tank is worked out as the full tank and says so, in the unit of the header, on the page and in its report
'use strict';
const F = require('./_ui63-frame');
const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const enter = (app, id, v) => { const e = app.$(id); F.type(app, e, v); e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(400); };
const report = (app) => JSON.stringify(app.win.WTS_reportModel.page({}));
const lines = (app) => Array.from(app.$('pgBody').querySelectorAll('.pgk-l')).map(txt);

module.exports = [
  {
    name: 'EG1 tank: a level above the tank says that the full tank is shown, a level at the top does not', wp: 'V66G',
    run(app, assert) {
      F.go(app, 'tank');
      enter(app, 'tr_fl', '60'); enter(app, 'tv_fl', '200'); enter(app, 'tc_fl', '50');
      const said = lines(app).filter((l) => /above the/.test(l));
      assert.deepStrictEqual(said, [
        '⚠ The level of 60 in is above the height of the tank, 48 in. Shown is the full tank: check the reading and its unit.',
        '⚠ The level of 200 in is above the height of the tank, 180 in. Shown is the full tank: check the reading and its unit.',
        '⚠ The level of 50 in is above the diameter of the tank, 42 in. Shown is the full tank: check the reading and its unit.']);
      assert.ok(txt(app.$('tr_res')).indexOf((48 * 120 * 60 / 9702).toFixed(3)) > 0, 'the volume is still the full tank');
      assert.match(report(app), /The level of 60 in is above the height of the tank, 48 in\./, 'the report has the line');
      app.win.WTS_units.setSystem('metric'); app.flush(400);
      assert.ok(lines(app).some((l) => l.indexOf('The level of 152.4 cm is above the height of the tank, 121.9 cm.') > 0), 'in the unit of the header: ' + lines(app).join(' | '));
      app.win.WTS_units.setSystem('imperial'); app.flush(400);
      enter(app, 'tr_fl', '48'); enter(app, 'tv_fl', '180'); enter(app, 'tc_fl', '42');
      assert.strictEqual(lines(app).filter((l) => /above the/.test(l)).length, 0, 'full to the top is no fault');
      app.win.WTS_units.setSystem('metric'); app.flush(400); enter(app, 'tr_h', '121.92'); enter(app, 'tr_fl', '121.92');
      assert.strictEqual(lines(app).filter((l) => /above the/.test(l)).length, 0, 'no line from the conversion of the same number');
    },
  },
];
