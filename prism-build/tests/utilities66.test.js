// Release 6.6, lane P2 (docs/UI-PLAN.md 5.5): the form of Fluid Properties, Gas PVT, Scale, Vessel, Pump Sizing, ARC Valve, Air Compressor, Generator, Cable, Voltage Drop,
// Electrical & Pumps, Analog Signal (48-calc-pk-utilities.js) and the reference rows of Unit Conversions.
//   UT1  every page: each field once and named in the table, result beside it on opening, report and tables equal to those of the page without the frame, both unit systems, 1,5
//   UT2  Fluid Properties: the report holds the calculators that were used; the other ones say so; the pair SG and API follows by itself, a value that cannot be moves nothing
//   UT3  Pump Sizing, Cable, Voltage Drop: heads, lengths and temperatures in the unit of the header, stored in m and °C; result lines in ft on the screen, in m in the report
//   UT4  Generator: a motor more or less is worked out at once, Undo brings it back with its place
//   UT5  Cable: the first size that fits with its neighbours, all at a press; the report holds every size
//   UT6  Voltage Drop says why; Analog Signal: a fault of the loop is a check line beside the result
//   UT7  every number field changes the result or is refused in words; Temperature of Pump Sizing says that it counts for water only
//   UT8  Unit Conversions: a press on a row of the reference copies its number, an emptied field gets its number back, also after a swap
//   UT9  Fluid Properties: an example of the help that came and went leaves the calculators nobody used out of the report
'use strict';
const F = require('./_ui63-frame'), WP = 'V66P2';
const go = (app, r) => { app.hook.nav(r); app.flush(1200); };
const press = (app) => { Array.from(app.$('pgBody').querySelectorAll('button[onclick]')).filter((b) => /^\s*(window\.)?(calc[A-Z]|kwToHP)/.test(b.getAttribute('onclick'))).forEach((b) => app.click(b)); app.flush(1200); };
const model = (app) => { const m = JSON.parse(JSON.stringify(app.win.WTS_reportModel.page({}))); return JSON.stringify([m.title, m.inputs, m.results], (k, v) => (k === 'src' || k === 'w' || k === 'h' || k === 'series' ? undefined : v)); };
const ids = (app) => Array.from(app.$('pgBody').querySelectorAll('input[id],select[id]'), (e) => e.id).filter((id) => !/^(wts_|gm_on$)/.test(id));      // gm_on: the mark that the conversion of Gas PVT was used
const enter = (app, id, v) => { const e = app.$(id); if (e.tagName === 'SELECT') { e.value = v; e.dispatchEvent(new app.win.Event('change', { bubbles: true })); } else { F.type(app, e, v); e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); } app.flush(50); };
const shown = (app, id) => app.win.WTS_units.displayValue(app.$(id));
const text = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const row = (app, res, label) => { const y = Array.from(app.$(res).querySelectorAll('.rrow')).filter((r) => !r.classList.contains('wts-pane-off')).find((r) => text(r.querySelector('.rl')).indexOf(label) === 0); return y ? text(y.querySelector('.rv')) : null; };
const said = (app) => text(Array.from(app.findAll('.wts-ue')).pop());
const undo = (app) => { app.click(Array.from(app.findAll('.wts-msg button')).find((x) => text(x) === 'Undo')); app.flush(50); };
const titles = (app) => { const m = app.win.WTS_reportModel.page({}); return Array.from(m.inputs, (s) => s.title).concat(Array.from(m.results, (s) => s.title)); };
const ROUTES = ['vessel', 'pumpsz', 'arc', 'aircomp', 'gensz', 'cablesz', 'vdrop', 'elec', 'analogsig', 'gaspvt', 'scale'];

module.exports = [
  {
    name: 'UT1 every page of the lane: each field once and named in the table, the result beside it on opening, the report equal to that of the page without the frame', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win;
      [['imperial', false], ['metric', true]].forEach(([sys, comma]) => {
        if (comma) app.storage.setItem('wtspref_decimal_comma', '1'); W.WTS_units.setSystem(sys);
        ROUTES.forEach((r) => {
          F.bare(app, r); W.WTS_utilityForms._neat(app.$('pgBody')); press(app); const old = [ids(app).sort(), model(app).replace(/,?"unit":"(m|°C)"/g, '')]; assert.ok(old[1].length > 300, r + ' has a report');
          go(app, r); const K = W.WTS_pageKit.get(r); assert.ok(K, r + ' has the frame'); assert.deepStrictEqual(Array.from(K.lost), [], r); assert.ok(K.res[0].querySelector('.rrow,table'), r + ' has its result on opening'); press(app);
          const now = ids(app); assert.strictEqual(new Set(now).size, now.length, r + ': no id twice'); assert.deepStrictEqual(now.sort(), old[0], r); assert.strictEqual(model(app).replace(/,?"unit":"(m|°C)"/g, ''), old[1], r + ' ' + sys);
          assert.ok(app.find('.pgk').getAttribute('data-help'), r + ' names its help topic');
        });
      });
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'UT2 Fluid Properties: four calculators in sight, the report holds the used ones; SG and API follow each other', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'fluid'); const hints = () => Array.from(app.findAll('.pk-not')).filter((n) => !n.hidden).length;
      ['fp_res', 'bp_res', 'sf_res'].forEach((r) => assert.ok(app.$(r).querySelector('.rrow'), r)); assert.strictEqual(hints(), 2);
      assert.deepStrictEqual(titles(app), ['Oil Gravity Conversion', 'Quick SG ↔ API Conversion', 'Corrected to 60°F'], 'nothing used: the first pair, as before'); assert.strictEqual(app.storage.getItem('wts_fluid_bp'), null, 'opening writes nothing');
      enter(app, 'bp_gor', '650'); assert.deepStrictEqual(titles(app), ['Bubble Point Pressure Estimation', 'Bubble Point Results'], 'used alone: alone in the report'); assert.strictEqual(hints(), 3);
      enter(app, 'fp_api', '35'); assert.deepStrictEqual(titles(app), ['API Gravity — Oil Gravity Conversion', 'Bubble Point — Bubble Point Pressure Estimation', 'API Gravity — Corrected to 60°F', 'Bubble Point — Bubble Point Results']);
      go(app, 'home'); go(app, 'fluid'); assert.strictEqual(shown(app, 'bp_gor'), '650'); assert.strictEqual(titles(app).filter((t) => /Bubble Point/.test(t)).length, 2, 'own values that come back are in the report');
      enter(app, 'fp_sg', '0.85'); assert.strictEqual(parseFloat(shown(app, 'fp_api2')), 35); assert.match(text(app.$('fp_res2')), /API Gravity35/); enter(app, 'fp_api2', '10'); assert.strictEqual(parseFloat(shown(app, 'fp_sg')), 1);
      enter(app, 'fp_sg', '-1'); assert.strictEqual(parseFloat(shown(app, 'fp_sg')), 1, 'refused'); assert.match(said(app), /Specific gravity has to be above 0/); assert.strictEqual(parseFloat(shown(app, 'fp_api2')), 10, 'and nothing moved');
      const n = Array.from(app.findAll('.pk-not')).find((x) => !x.hidden); assert.strictEqual(text(n), 'typical values, not in the report'); app.click(n); app.flush(20); assert.ok(titles(app).some((t) => /Shrinkage Factor Estimate/.test(t)), 'a press on the words puts a calculator with typical values in'); assert.strictEqual(hints(), 1, 'the way out again'); assert.match(text(app.find('.wts-msg')), /Shrinkage Factor Estimate is in the report now/);
      go(app, 'elec'); enter(app, 'el_kw2', '75'); assert.strictEqual(shown(app, 'el_hp'), '100.6'); enter(app, 'el_hp', '200'); assert.strictEqual(shown(app, 'el_kw2'), '149.1'); assert.match(text(app.$('el_res2')), /200 HP =149\.1 kW/);
      assert.ok(W);
    },
  },
  {
    name: 'UT3 Pump Sizing, Cable, Voltage Drop: heads, lengths, temperatures in the unit of the header, stored in m and °C; ft on the screen, m in the report', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, sav = (r) => F.saved(app, r); go(app, 'pumpsz');
      assert.strictEqual(shown(app, 'ps_hs'), '6.562'); assert.strictEqual(F.stored(app, app.$('ps_hs')), '2'); assert.strictEqual(shown(app, 'ps_t'), '104'); const tdh = row(app, 'ps_res', 'Total Dynamic Head'), m = parseFloat(/\(([\d.]+) m\)/.exec(tdh)[1]); assert.ok(Math.abs(parseFloat(tdh) * 0.3048 - m) < 0.05, tdh);
      const rep = W.WTS_reportModel.page({}).results[0].items.find((x) => /^Total Dynamic/.test(x.label)); assert.match(rep.value, /^[\d.]+ m$/); assert.strictEqual(parseFloat(rep.value), m); assert.strictEqual(W.WTS_reportModel.page({}).results[0].items.filter((x) => x.type === 'kv').length, 11, 'every line once');
      enter(app, 'ps_hd', '100'); assert.ok(Math.abs(parseFloat(sav('pumpsz').ps_hd) - 30.48) < 1e-9, 'saved in m'); assert.strictEqual(W.WTS_reportModel.page({}).inputs[1].items.find((x) => /Discharge \(m\)/.test(x.label)).value, '30.48');
      W.WTS_units.setSystem('metric'); app.flush(50); assert.strictEqual(shown(app, 'ps_hd'), '30.48'); assert.match(row(app, 'ps_res', 'NPSHa'), /^[\d.]+ m$/); assert.ok(!app.find('.pk-twin'));
      go(app, 'cablesz'); assert.strictEqual(shown(app, 'cs_l'), '100'); assert.strictEqual(shown(app, 'cs_amb'), '40'); W.WTS_units.setSystem('imperial'); app.flush(50); assert.strictEqual(shown(app, 'cs_amb'), '104'); enter(app, 'cs_amb', '150'); assert.match(text(app.$('cs_res')), /Ambient above 60 °C \(140 °F\)/);
      go(app, 'vdrop'); enter(app, 'vd_l', '1000'); assert.ok(Math.abs(parseFloat(sav('vdrop').vd_l) - 304.8) < 1e-9);
    },
  },
  {
    name: 'UT4 Generator: a motor more or less is worked out at once and Undo brings it back', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; W._genMotors = app.toWin([{ kw: 30, method: 'dol', qty: 1 }, { kw: 15, method: 'sd', qty: 2 }]); go(app, 'gensz'); const load = () => row(app, 'gs_res', 'Running Load'); assert.match(load(), /^110 kW/);
      app.click(app.find('.pk-mot .pgk-add')); app.flush(50); assert.match(load(), /^120 kW/); assert.strictEqual(app.$('gs_motors').children.length, 3);
      app.click(app.$('gs_motors').children[0].querySelector('button')); app.flush(50); assert.match(load(), /^90 kW/); assert.match(text(app.find('.wts-msg')), /Motor 1 \(30 kW\) is gone/); undo(app); assert.match(load(), /^120 kW/); assert.strictEqual(app.$('gs_motors').children[0].querySelector('input').value, '30');
      const q = app.$('gs_motors').children[1].querySelectorAll('input')[1]; q.value = '4'; q.dispatchEvent(new W.Event('input', { bubbles: true })); q.dispatchEvent(new W.Event('change', { bubbles: true })); app.flush(50); assert.match(load(), /^150 kW/);
      assert.ok(!app.$('pgBody').querySelector('.wts-stale') && !app.$('pgStaleChip')); go(app, 'home'); go(app, 'gensz'); assert.match(load(), /^150 kW/);
    },
  },
  {
    name: 'UT5 Cable: the first size that fits with three on each side, all sizes at a press; the report holds every size', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'cablesz'); const seen = () => Array.from(app.$('cs_res').querySelectorAll('tr')).slice(1).filter((r) => !r.cells[0].classList.contains('pgk-x')).map((r) => text(r.cells[0])).join(' '), all = () => app.$('cs_res').querySelector('.pgk-col');
      assert.strictEqual(seen(), '4 6 10 16 25 35 50'); app.click(all()); assert.strictEqual(seen().split(' ').length, 16); assert.strictEqual(all().getAttribute('aria-pressed'), 'true'); enter(app, 'cs_i', '51'); assert.strictEqual(seen().split(' ').length, 16, 'stays open'); app.click(all());
      enter(app, 'cs_i', '900'); assert.match(text(app.$('cs_res')), /None fit/); assert.strictEqual(seen(), '95 120 150 185 240 300'.replace('95', '70 95'), 'none fits: the largest ones'); enter(app, 'cs_i', '5'); enter(app, 'cs_l', '10'); assert.strictEqual(seen(), '1.5 2.5 4 6 10 16 25', 'the smallest one fits');
      const t = W.WTS_reportModel.page({}).results[0].items.find((x) => x.type === 'table'); assert.strictEqual(t.rows.length, 16);
    },
  },
  {
    name: 'UT6 Voltage Drop says why in a line; a fault of the loop is a check line beside the result of Analog Signal', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, say = () => text(app.find('.pgk-say')); go(app, 'vdrop'); assert.match(say(), /✓ 1 check passed/); enter(app, 'vd_i', '190'); assert.match(say(), /⚠ The drop of [\d.]+ % is just over the limit of 5%/); enter(app, 'vd_i', '400'); assert.match(say(), /✗ The drop of [\d.]+ % is over the limit/); enter(app, 'vd_pf', '1.2'); assert.match(said(app), /Power factor has to be above 0 and at most 1/);
      go(app, 'analogsig'); assert.strictEqual(text(app.find('.pk-u')), 'mA'); enter(app, 'as_val', '3.5'); assert.match(say(), /^✗ 3\.5 mA is in the NAMUR NE 43 failure band/); assert.match(text(app.find('.pgk-now')), /Process Value/, 'the result stays the main line on the phone'); assert.ok(!app.$('as_res').querySelector('.val-error'));
      enter(app, 'as_val', '3.9'); assert.match(say(), /^⚠ Signal is outside/); enter(app, 'as_type', 'PV'); assert.strictEqual(text(app.find('.pk-u')), ''); enter(app, 'as_hi', '0'); assert.match(text(app.$('as_res')), /Hi range must differ/); assert.ok(W);
    },
  },
  {
    name: 'UT7 every entry in a number field changes the result or is refused in words; what counts for nothing says so', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, quiet = [];
      ROUTES.concat('fluid').forEach((r) => {
        if (r === 'gaspvt') W.WTS_gascomp.set({ x: { c1: 60, c2: 30, c7: 10 }, m7: 120, sg7: 0.74 }); go(app, r); const K = W.WTS_pageKit.get(r), res = () => K.res.map(text).join('|') + text(app.find('.pgk-say'));
        Array.from(app.$('pgBody').querySelectorAll('input[type=number][id]')).filter((e) => !e.closest('.rp-skip.wts-pane-off')).map((e) => e.id).forEach((id) => { const was = shown(app, id), a = res(); enter(app, id, String(+((parseFloat(was) || 90) * 1.5 + 1).toPrecision(5))); if (res() === a && shown(app, id) !== was) quiet.push(r + ' ' + id); enter(app, id, was); });
        assert.ok(!app.$('pgBody').querySelector('.wts-stale'), r);
      });
      assert.deepStrictEqual(quiet, ['pumpsz ps_t', 'arc av_api', 'gaspvt gm_sg'], 'no other'); go(app, 'gaspvt'); assert.match(app.$('gm_sg').closest('.pgk-dim').getAttribute('title'), /Counts only when the gas is taken from its gravity/);
      go(app, 'arc'); assert.match(app.$('av_api').closest('.pgk-dim').getAttribute('title'), /For the report only/); go(app, 'aircomp'); assert.ok(!app.$('ac_p').closest('.pgk-dim'));
      go(app, 'pumpsz'); assert.match(app.$('ps_t').closest('.pgk-dim').getAttribute('title'), /water only/); assert.ok(!app.$('ps_api').closest('.pgk-dim')); enter(app, 'ps_liq', 'water'); assert.ok(!app.$('ps_t').closest('.pgk-dim')); assert.match(app.$('ps_api').closest('.pgk-dim').getAttribute('title'), /crude oil only/);
    },
  },
  {
    name: 'UT8 Unit Conversions: a press on a row of the reference copies its number; an emptied field gets its number back', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; let clip = null; Object.defineProperty(W.navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { clip = t; } } }); go(app, 'units'); enter(app, 'uc_val', '5000000'); const c = Array.from(app.$('uc_ref').querySelectorAll('tr')).find((r) => /^MSCF\/D/.test(text(r)));
      app.click(c.cells[0]); assert.strictEqual(clip, '5000'); assert.match(text(app.find('.wts-msg')), /5000 MSCF\/D is on the clipboard/); const b = c.querySelector('[role=button]'); assert.strictEqual(b.getAttribute('tabindex'), '0'); clip = null; b.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); assert.strictEqual(clip, '5000');
      enter(app, 'uc_val', ''); assert.strictEqual(app.$('uc_val').value, '5000000'); assert.match(text(app.$('uc_ref')), /5,000/);
      app.click('uc_swap'); app.flush(20); const n = app.$('uc_val').value; assert.notStrictEqual(n, '5000000'); enter(app, 'uc_val', ''); assert.strictEqual(app.$('uc_val').value, n, 'after a swap the number of now, not the one before');
    },
  },
  {
    name: 'UT9 Fluid Properties: an example of the help that came and went is no entry of the user', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'fluid'); const D = app.win.WTS_help.dock, a = titles(app), n = () => Array.from(app.findAll('.pk-not')).filter((x) => !x.hidden).length, b = () => app.find('#help_dock [data-help-ex]'); assert.strictEqual(n(), 2);
      assert.ok(D.open('fluid')); app.flush(50); app.click(b()); app.flush(400); assert.ok(titles(app).some((t) => /Bubble Point/.test(t)), 'while it stands there the report has what the page shows'); app.click(b()); app.flush(400);
      assert.deepStrictEqual(titles(app), a); assert.strictEqual(n(), 2, 'the words are back'); D.close();
    },
  },
];
