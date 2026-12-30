// Release 6.6, W0 (docs/UI-PLAN.md 5.0 and the guide at the end of chapter 5): WTS_pageKit (48-calc-pagekit.js) puts the page a render function has drawn into
// the new form by a table. Shown on the three model pages (AGA-3, Tank, Flowline) and on one field of Heater.
//   PK1  moves, never writes again: every id once, none lost; report, CSV and JSON equal to those of the same page without the frame, both unit systems, 1,5
//   PK2  a page that calculates by itself: result on opening, nothing written, not "calculated"; one calculation per finished entry; no mark "Inputs changed"
//   PK3  a value that cannot be is refused in words and the one before comes back exact; an error of the calculation stands at the right and leads to its field
//   PK4  saved values come back; a number that is being typed when the page is left counts, exact in Metric
//   PK5  several small calculators: an entry works out its own card; start, end, weigh hand a volume over, with Undo
//   PK6  tabs: the report is the same from each; verdicts first, checks passed folded; blank rows, + Add segment, short tables
//   PK7  a field that stores °C and shows °F: saved, calculated and reported in °C; typed units, unit button, Undo, both unit systems
//   PK8  a block from a spreadsheet: right and down, its heading left out, one calculation, Undo; what is no number is said
//   PK10 every number field of a page that calculates by itself: an entry changes the result or is refused; nothing is ever marked "Inputs changed"
//   PK9  Take from and Send to of the table; the part of a page in a box over it
//   PK12 an error line leads to its field also when the calculation marks none; the tab of a field that is not right says so; the help lights a field of a later table row
//   PK13 a press on a tile on top shows the line of the results its number stands in: tab open, lit for a moment; every tile with a number has one
//   PK14 a menu longer than the room under its button: as high as the room, or upwards where there is little; back to the style sheet at the next opening
//   PK15 form B with groups named in the table: no field is lost; the check lines stand before the result and leave what the page wrote there
//   PK11 phone: the main result stays in sight while one types, says an entry that is not right, leads to the results; not in the report; hints that fit their field
'use strict';
const F = require('./_ui63-frame'), WP = 'V66W0';
const go = (app, r) => { app.hook.nav(r); app.flush(1200); };
const plain = (app, r) => { const P = app.win.WTS_pageKit, m = P.mount; P.mount = () => null; try { app.hook.nav(r); } finally { P.mount = m; } app.flush(1200); };
const press = (app) => { Array.from(app.$('pgBody').querySelectorAll('button[onclick]')).filter((b) => /^\s*(window\.)?calc[A-Z]/.test(b.getAttribute('onclick')) && !/UseZ/.test(b.getAttribute('onclick'))).forEach((b) => app.click(b)); app.flush(1200); };
const model = (app) => { const m = JSON.parse(JSON.stringify(app.win.WTS_reportModel.page({}))); return JSON.stringify([m.title, m.inputs, m.results].concat([[]]), (k, v) => (k === 'src' || k === 'w' || k === 'h' || k === 'series' ? undefined : v)); };
const tables = (app) => { const d = app.win.WTS_pageResults(); return JSON.stringify([d.inputs, d.results]) + app.win.WTS_resultsToCSV(d).replace(/\d{4}-\d\d-\d\d[ T][\d:.Z]*/g, ''); };
const ids = (app) => Array.from(app.$('pgBody').querySelectorAll('input[id],select[id],textarea[id]'), (e) => e.id).filter((id) => !/^wts_/.test(id));
const enter = (app, id, v) => { const e = app.$(id); F.type(app, e, v); e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(50); };
const shown = (app, id) => app.win.WTS_units.displayValue(app.$(id));
const store = (app, k) => app.storage.getItem(k);
const text = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');

module.exports = [
  {
    name: 'PK1 the frame moves the fields and results of a page and changes nothing in its report, tables and ids, in both unit systems and with 1,5', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win;
      [['imperial', false], ['metric', true]].forEach(([sys, comma]) => {
        if (comma) app.storage.setItem('wtspref_decimal_comma', '1'); W.WTS_units.setSystem(sys);
        ['aga3', 'tank', 'flowline', 'gascalc', 'turbmeter'].forEach((r) => {
          plain(app, r); press(app); assert.ok(!W.WTS_pageKit.get(r)); const old = [ids(app).sort(), model(app), tables(app)]; assert.ok(old[1].length > 800, r + ' has a report');
          go(app, r); press(app); const K = W.WTS_pageKit.get(r); assert.ok(K, r + ' has the frame'); assert.deepStrictEqual(Array.from(K.lost), [], r + ': the table names every field');
          if (K.table.unmet) K.table.unmet = false;      // the lines for checks that are not met are added on purpose (repair66-r1, s9)
          const now = ids(app); assert.strictEqual(new Set(now).size, now.length, r + ': no id twice'); assert.deepStrictEqual(now.sort(), old[0], r);
          assert.strictEqual(model(app), old[1], r + ' ' + sys + ': report'); assert.strictEqual(tables(app), old[2], r + ' ' + sys + ': CSV and JSON');
        });
      });
    },
  },
  {
    name: 'PK2 a page that calculates by itself shows its result on opening, writes nothing and does not count as calculated; then one calculation per finished entry', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; const before = Object.keys(app.storage.dump ? app.storage.dump() : {}); go(app, 'aga3');
      assert.match(text(app.$('a_res')), /Gas Rate \(MSCF\/D\)4,122\.54/); assert.strictEqual(store(app, 'wts_aga3'), null, 'opening writes no record'); assert.strictEqual(store(app, 'wts_page_aga3'), null);
      go(app, 'home'); assert.ok(!/"aga3"/.test(store(app, 'wts_report_snapshots') || ''), 'opened only: not in the Quick Report'); assert.strictEqual(W.WTS_shell.status('aga3').state, 'empty');
      go(app, 'aga3'); let n = 0; const real = W.WTS_aga3_compute; W.WTS_aga3_compute = function (x) { n++; return real(x); };
      F.type(app, app.$('a_dP'), '60'); app.flush(1200); assert.strictEqual(n, 0, 'nothing is worked out while someone types'); assert.ok(!app.$('pgBody').querySelector('.wts-stale') && !app.$('pgStaleChip'), 'and nothing is marked');
      assert.ok(!/"aga3"/.test(store(app, 'wts_report_snapshots') || ''), 'nor captured: the number beside the old result');
      app.$('a_dP').dispatchEvent(new W.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(1200); assert.strictEqual(n, 1, 'one calculation'); W.WTS_aga3_compute = real;
      const s = JSON.parse(store(app, 'wts_report_snapshots')).aga3; assert.ok(s && JSON.stringify(s).indexOf('"60"') > 0, 'an entry counts'); assert.notStrictEqual(W.WTS_shell.status('aga3').state, 'empty'); assert.ok(store(app, 'wts_aga3'));
      go(app, 'home'); const at = JSON.parse(store(app, 'wts_report_snapshots')).aga3.at; app.flush(5000); go(app, 'aga3'); assert.strictEqual(shown(app, 'a_dP'), '60'); go(app, 'home'); assert.strictEqual(JSON.parse(store(app, 'wts_report_snapshots')).aga3.at, at, 'opened again with saved values: the captured result keeps its time');
      go(app, 'aga3'); const calc = app.$('pgBody').querySelector('button[onclick="calcAGA3()"]'); assert.ok(calc.closest('.wts-pane-off') && calc.closest('.rp-skip'), 'the old button is out of sight and still there'); assert.ok(before);
    },
  },
  {
    name: 'PK3 a value out of its range is refused in words and the one before comes back to the last digit; an error of the calculation stands at the right and leads to its field', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win;
      ['imperial', 'metric'].forEach((sys) => {
        W.WTS_units.setSystem(sys); go(app, 'aga3'); const was = F.stored(app, app.$('a_Patm')), res = text(app.$('a_res')); enter(app, 'a_Patm', sys === 'metric' ? '300' : '30');
        assert.strictEqual(F.stored(app, app.$('a_Patm')), was); const note = Array.from(app.findAll('.wts-ue')).pop(); assert.match(text(note), sys === 'metric' ? /Atmospheric pressure goes from 27\.579 to 110\.32 kPa\(a\)/ : /Atmospheric pressure goes from 4 to 16 psia/); assert.strictEqual(text(app.$('a_res')), res);
        enter(app, 'a_dP', '-5'); assert.match(text(Array.from(app.findAll('.wts-ue')).pop()), /Differential pressure has to be above 0/);
        enter(app, 'a_CO2', '120'); assert.strictEqual(shown(app, 'a_CO2'), '0.5');
        const D = shown(app, 'a_oD'); enter(app, 'a_oD', sys === 'metric' ? '200' : '8'); assert.match(text(app.$('a_res')), /Orifice diameter must be smaller/); assert.strictEqual(shown(app, 'a_oD'), sys === 'metric' ? '200' : '8', 'what was typed stays'); enter(app, 'a_oD', D);
        enter(app, 'a_SG', ''); assert.strictEqual(shown(app, 'a_SG'), '0.65', 'its rule asks for a number'); enter(app, 'a_Tf', ''); assert.match(text(app.$('a_res')), /Flowing Temperature is required/); app.click(app.$('a_res').querySelector('.val-error li')); assert.strictEqual(W.document.activeElement.id, 'a_Tf'); enter(app, 'a_Tf', sys === 'metric' ? '26.67' : '80'); assert.match(text(app.$('a_res')), /Flow Results/);
      });
    },
  },
  {
    name: 'PK4 saved values come back into the frame, and a number that is being typed when the page is left counts, exact in Metric', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; W.WTS_units.setSystem('metric'); go(app, 'aga3'); enter(app, 'a_Ps', '4000'); app.$('a_tap').value = 'pipe'; app.$('a_tap').dispatchEvent(new W.Event('change', { bubbles: true })); app.flush(500); const p = F.stored(app, app.$('a_Ps')), out = text(app.$('a_res')).slice(0, 300);
      F.type(app, app.$('a_Tf'), '30'); go(app, 'tank'); go(app, 'aga3'); assert.strictEqual(shown(app, 'a_Ps'), '4000'); assert.strictEqual(F.stored(app, app.$('a_Ps')), p); assert.strictEqual(app.$('a_tap').value, 'pipe'); assert.strictEqual(shown(app, 'a_Tf'), '30'); assert.ok(Math.abs(parseFloat(F.stored(app, app.$('a_Tf'))) - 86) < 1e-9);
      assert.notStrictEqual(text(app.$('a_res')).slice(0, 300), out, 'worked out with it'); W.WTS_units.setSystem('imperial'); assert.strictEqual(shown(app, 'a_Tf'), '86'); assert.match(text(app.find('#pgk_aga3 .wts-fold:last-child .wts-fold-v')), /14\.696 psia · 60 °F · 14\.696 psia/);
    },
  },
  {
    name: 'PK5 several small calculators: an entry works out its own card only; start, end and weigh hand a volume to the other cards, with Undo', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'tank'); const K = W.WTS_pageKit.get('tank'); assert.strictEqual(K.form, 'B'); assert.strictEqual(app.findAll('.pgk-cards>.card').length, 5);
      app.findAll('.pgk-cards>.card').forEach((c) => { assert.ok(c.querySelector('.wts-in .fg-item') && c.querySelector('.wts-out .rrow'), 'fields left, result right'); });
      const other = app.$('tv_res').firstElementChild; enter(app, 'tr_fl', '48'); assert.match(text(app.$('tr_res')), /Fill %100%/); assert.strictEqual(app.$('tv_res').firstElementChild, other, 'the other cards are not touched');
      const row = Array.from(app.$('tr_res').querySelectorAll('.rrow')).find((r) => /^Fluid Volume/.test(text(r))), b = Array.from(row.querySelectorAll('button')); assert.deepStrictEqual(b.map(text), ['Rate: start', 'Rate: end', 'Weight']);
      const was = [F.stored(app, app.$('tk_v2')), F.stored(app, app.$('tw_gal'))]; app.click(b[1]); app.flush(50); const bbl = 48 * 120 * 60 / 9702; assert.ok(Math.abs(parseFloat(F.stored(app, app.$('tk_v2'))) - bbl) < 1e-4); assert.match(text(app.$('tk_res')), /35\.622 BPH/);
      app.click(Array.from(app.findAll('.wts-msg button')).find((x) => text(x) === 'Undo')); app.flush(50); assert.strictEqual(F.stored(app, app.$('tk_v2')), was[0]); assert.match(text(app.$('tk_res')), /5\.2 BPH/);
      app.click(app.$('tr_res').querySelectorAll('.pgk-give button')[2]); app.flush(50); assert.ok(Math.abs(parseFloat(F.stored(app, app.$('tw_gal'))) - 48 * 120 * 60 / 231) < 1e-2);
    },
  },
  {
    name: 'PK6 a page with tabs: the same report from each; what needs a look first, the checks that passed folded; blank rows out of sight, "+ Add segment"; short tables with all columns at a press', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'flowline'); const K = W.WTS_pageKit.get('flowline'), P = K.panes, M = model(app); assert.strictEqual(P.ids().join(' '), 'well flare fluid');
      ['flare', 'fluid', 'well'].forEach((t) => { P.open(t); app.flush(20); assert.strictEqual(model(app), M, t); });
      assert.ok(app.$('fl_w1_len').closest('[data-wts-pane]').getAttribute('data-wts-pane') === 'well' && app.$('fl_dptip').closest('.card').getAttribute('data-wts-pane') === 'flare' && app.$('fl_api').closest('.card').getAttribute('data-wts-pane') === 'fluid' && app.$('fl_pwh').closest('.wts-strip'));
      const say = K.say.well, L = Array.from(say.children); assert.ok(/^⚠/.test(text(L[0])) && L[L.length - 1].matches('.wts-fold') && /✓ 2 checks passed/.test(text(L[L.length - 1].querySelector('.wts-fold-b'))), text(say)); assert.ok(say.classList.contains('rp-skip'));
      assert.strictEqual(text(app.find('.wts-ans .wts-a:last-child b')), '2 to look at'); enter(app, 'fl_pwh', '260'); assert.ok(/^✗/.test(text(K.say.well.firstElementChild))); assert.match(text(app.find('.wts-ans')), /ChokeCannot deliver/); enter(app, 'fl_pwh', '600');
      const rows = () => Array.from(app.$('fl_w1_len').closest('table').querySelectorAll('tbody tr')).map((r) => (r.classList.contains('wts-row-off') ? 0 : 1)).join(''), n0 = rows(); assert.ok(/^1110+$/.test(n0), n0);
      app.click(app.$('fl_w1_len').closest('.card').querySelector('.pgk-add')); assert.ok(/^1111/.test(rows())); assert.strictEqual(W.document.activeElement.id, 'fl_w4_name'); go(app, 'home'); go(app, 'flowline'); assert.strictEqual(rows(), n0, 'left blank: out of sight again');
      const box = () => Array.from(app.$('fl_res').querySelectorAll('.rbox')).find((b) => /^Segments: Choke/.test(text(b))), cols = () => Array.from(box().querySelectorAll('thead th')).filter((c) => !c.classList.contains('pgk-x')).length; assert.strictEqual(cols(), 6); app.click(box().querySelector('.pgk-col')); assert.strictEqual(cols(), 15); enter(app, 'fl_qg', '4'); assert.strictEqual(cols(), 15, 'also after the next calculation');
      assert.ok(/Counts only with/.test(text(Array.from(app.findAll('.pgk-why'))[0]))); app.$('fl_tmode').value = 'heat'; app.$('fl_tmode').dispatchEvent(new W.Event('change', { bubbles: true })); app.flush(50); assert.strictEqual(text(app.find('.pgk-why')), '');
    },
  },
  {
    name: 'PK7 a field that stores °C shows the unit of the header; saved value, calculation and report stay in °C; typed units, its unit button and Undo work in both unit systems', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, U = W.WTS_units; go(app, 'heater'); const e = () => app.$('ih_ti'), lab = () => text(e().closest('.fg-item').querySelector('label'));
      assert.strictEqual(shown(app, 'ih_ti'), '68'); assert.strictEqual(F.stored(app, e()), '20'); assert.match(lab(), /\(°F\)$/); assert.strictEqual(text(e().nextElementSibling), '°F'); assert.ok(!('temperature@degC' in Object.fromEntries(Object.keys(U.CATEGORIES).map((k) => [k, 1]))), 'no new quantity in the lists');
      const say = () => { const m = W.WTS_reportModel.page({}); return JSON.stringify(m.inputs[0].items.find((x) => /^Inlet/.test(x.label))); }, first = say(); assert.match(first, /"label":"Inlet Temperature \(°C\)","value":"20"/);
      app.win.calcHeater(); app.flush(50); const duty = text(app.$('ih_res')); W.WTS_units.setSystem('metric'); app.flush(50); assert.strictEqual(shown(app, 'ih_ti'), '20'); assert.match(lab(), /\(°C\)$/); assert.strictEqual(say(), first); W.WTS_units.setSystem('imperial'); app.flush(50); assert.strictEqual(shown(app, 'ih_ti'), '68'); assert.strictEqual(text(app.$('ih_res')), duty);
      enter(app, 'ih_ti', '77'); assert.ok(Math.abs(parseFloat(F.stored(app, e())) - 25) < 1e-9); assert.ok(Math.abs(parseFloat(F.saved(app, 'heater').ih_ti) - 25) < 1e-9, 'saved in °C'); assert.ok(Math.abs(parseFloat(JSON.parse(store(app, 'wts_heater')).ih_ti) - 25) < 1e-9); assert.match(say(), /"value":"25"/);
      go(app, 'home'); go(app, 'heater'); assert.strictEqual(shown(app, 'ih_ti'), '77'); assert.ok(Math.abs(parseFloat(F.stored(app, e())) - 25) < 1e-9);
      ['imperial', 'metric'].forEach((sys) => {
        U.setSystem(sys); app.flush(20); app.click(e().nextElementSibling); const inp = app.find('.wts-ue input'); assert.ok(inp, 'the unit button opens the box'); inp.value = '300 K'; inp.dispatchEvent(new W.Event('input', { bubbles: true })); inp.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); app.flush(50);
        assert.ok(Math.abs(parseFloat(F.stored(app, e())) - 26.85) < 1e-6, sys + ' ' + F.stored(app, e())); assert.strictEqual(shown(app, 'ih_ti'), sys === 'metric' ? '26.85' : '80.33');
        const b = U.entryNow(e()); F.type(app, e(), '5'); U.entryBack(e(), false, b); assert.ok(Math.abs(parseFloat(F.stored(app, e())) - 26.85) < 1e-9, 'Undo of the box, exact'); assert.strictEqual(U.applyCanonical(e(), 25), true); assert.strictEqual(shown(app, 'ih_ti'), sys === 'metric' ? '25' : '77');
      });
      W.WTS_units.setSystem('imperial'); W.WTS_units.runCanonical(() => { e().value = '10'; }); assert.strictEqual(shown(app, 'ih_ti'), '50', 'a value a page writes is the stored one');
    },
  },
  {
    name: 'PK8 a block of cells goes in from the focused cell to the right and down, its heading left out, with one calculation and Undo; what is no number is said', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'flowline'); let n = 0; const real = W.calcFlowline, paste = (id, t) => { const e = app.$(id), v = new W.Event('paste', { bubbles: true, cancelable: true }); v.clipboardData = { getData: () => t }; e.focus(); e.dispatchEvent(v); app.flush(50); return v.defaultPrevented; };
      const root = app.$('fl_root'); root.addEventListener('change', () => { n++; }); const was = ['fl_w1_name', 'fl_w1_len', 'fl_w4_len'].map((i) => shown(app, i));
      assert.strictEqual(paste('fl_w1_name', 'Segment\tLength\tID\tdz\r\nChoke to heater\t160\t2.9\t0\r\nHeater to riser\t240\t2.9\t2\r\nRiser\t25\t2.9\t18\r\nLast bend\t12\t2.4\t0\r\n'), true); assert.strictEqual(n, 1, 'one change');
      assert.deepStrictEqual(['fl_w1_name', 'fl_w1_len', 'fl_w4_name', 'fl_w4_len', 'fl_w4_id'].map((i) => shown(app, i)), ['Choke to heater', '160', 'Last bend', '12', '2.4']); assert.match(text(app.$('fl_res')), /Last bend/); assert.match(text(app.find('.wts-msg')), /Pasted 4 rows of segments, without its heading/); assert.ok(!app.$('fl_w4_len').closest('tr').classList.contains('wts-row-off'));
      app.click(Array.from(app.findAll('.wts-msg button')).find((x) => text(x) === 'Undo')); app.flush(50); assert.deepStrictEqual(['fl_w1_name', 'fl_w1_len', 'fl_w4_len'].map((i) => shown(app, i)), was); assert.ok(real);
      paste('fl_w2_len', '300\tabc'); assert.strictEqual(shown(app, 'fl_w2_len'), '300'); assert.strictEqual(shown(app, 'fl_w2_id'), '2.9'); assert.match(text(app.find('.wts-msg')), /Left out: abc/); assert.strictEqual(paste('fl_w2_len', '310'), false, 'one number: the browser pastes it');
      W.WTS_units.setSystem('metric'); app.flush(50); paste('fl_w1_len', '50;75'); assert.strictEqual(shown(app, 'fl_w1_len'), '50'); assert.ok(Math.abs(parseFloat(F.stored(app, app.$('fl_w1_len'))) - 164.042) < 0.01, 'the unit on the screen');
    },
  },
  {
    name: 'PK9 Take from and Send to of the table: a source without a result says why, values go over in one box; a part of the page in a box over it keeps its fields', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'flowline'); const M = () => Array.from(W.WTS_takeFrom.menu('flowline')); assert.deepStrictEqual(M().map((x) => x.label), ['Well Test Simulator', 'Test Data Sheet', 'Line Heat Loss', 'Gas composition']); assert.match(M()[2].why, /No result there yet/);
      go(app, 'lineheat'); go(app, 'flowline'); assert.ok(!M()[2].why); M()[2].run(); assert.ok(app.find('.wts-take-ov')); app.click(app.find('.wts-take-f .wts-b--main')); app.flush(50); const s = W.WTS_state.lineheat; assert.ok(Math.abs(parseFloat(F.stored(app, app.$('fl_t0'))) - s.tIn) < 1e-3 && Math.abs(parseFloat(F.stored(app, app.$('fl_t1'))) - s.tArr) < 1e-3);
      enter(app, 'fl_qo', '1234'); app.click(app.$('pgk_flowline_send')); app.click(app.$('pgk_flowline_send').nextElementSibling.querySelector('button')); app.flush(300); assert.ok(app.$('lh_qo') && app.find('.wts-take-ov')); app.click(app.find('.wts-take-f .wts-b--main')); app.flush(50); assert.strictEqual(F.stored(app, app.$('lh_qo')), '1234');
      go(app, 'aga3'); const d = app.$('a_ps_t').closest('.wts-take-ov'); assert.strictEqual(d.hidden, true); assert.ok(d.classList.contains('rp-skip')); W.WTS_pageKit.get('aga3').open('prism'); assert.strictEqual(d.hidden, false); assert.strictEqual(W.document.activeElement.id, 'a_ps_t'); d.firstElementChild.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); assert.strictEqual(d.hidden, true);
    },
  },
  {
    name: 'PK10 on a page that calculates by itself every entry in a number field changes the result or is refused in words; no result is ever marked as out of date', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; const quiet = [];
      ['aga3', 'tank', 'gascalc', 'turbmeter'].forEach((r) => {
        go(app, r); const K = W.WTS_pageKit.get(r), res = () => K.res.map(text).join('|'), F0 = Array.from(app.$('pgBody').querySelectorAll('input[type=number][id]')).filter((e) => !e.closest('.wts-pane-off.rp-skip') && !e.disabled); assert.ok(F0.length >= 6, r);
        F0.map((e) => e.id).forEach((id) => {
          const el = app.$(id), was = shown(app, id), before = res(), v = was === '' ? '1.1' : String(+(parseFloat(was) * 0.97 + (parseFloat(was) ? 0 : 1)).toPrecision(4));
          enter(app, id, v); app.flush(1200); const refused = shown(app, id) !== v; if (res() === before && !refused) quiet.push(r + ' ' + id);
          assert.ok(!app.$('pgBody').querySelector('.wts-stale') && !app.$('pgStaleChip'), r + ' ' + id + ': marked'); if (!refused) { enter(app, id, was); app.flush(1200); assert.strictEqual(res(), before, r + ' ' + id + ': back to the first result'); }
          assert.ok(el.isConnected);
        });
      });
      assert.deepStrictEqual(quiet, ['aga3 a_N2', 'aga3 a_ps_t', 'gascalc gv_sg'], 'an entry that changes nothing: N2 (pale, says that it needs the Sutton pseudo-criticals), the duration in the PRiSM box, the gravity "for Z"');
      go(app, 'aga3'); const N = app.$('a_N2').closest('.fg-item'), pale = () => /Sutton/.test(N.title + app.$('a_N2').title + text(N)); assert.ok(pale(), 'the reason stands at the field'); const c = app.$('a_pc'); c.value = 'sutton'; c.dispatchEvent(new W.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(1200); const r0 = text(app.$('a_res')); enter(app, 'a_N2', '9'); app.flush(1200); assert.notStrictEqual(text(app.$('a_res')), r0, 'with Sutton it counts'); assert.ok(!pale());
    },
  },
  {
    name: 'PK11 the line of the main result (phone): named row, follows every entry, says a mistake, leads to the results, stays out of report and save; none in form B or beside answers; short hints', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, now = () => app.find('.pgk-now'); go(app, 'aga3'); const e = now(), said = () => text(e.children[0]) + ' = ' + text(e.children[1]); assert.ok(e && !e.hidden && e.classList.contains('rp-skip')); assert.strictEqual(said(), 'Gas Rate (MMSCF/D) = ' + W.WTS_pageKit.get('aga3').val('Gas Rate (MMSCF/D)'));
      const was = said(); enter(app, 'a_dP', '80'); app.flush(1200); assert.notStrictEqual(said(), was); assert.ok(!e.classList.contains('is-bad')); assert.ok(!/go to the results/.test(JSON.stringify(W.WTS_reportModel.page({}))));
      app.$('a_dP').value = ''; app.change('a_dP'); app.flush(1200); if (app.find('#a_res .val-error')) { assert.match(said(), /✗ (1 entry is|\d+ entries are) not right/); assert.ok(e.classList.contains('is-bad')); }
      let to = 0; const r = app.$('a_res'); r.scrollIntoView = () => to++; r.getClientRects = () => [1]; enter(app, 'a_dP', '50'); app.flush(1200); app.click(e); assert.strictEqual(to, 1);
      go(app, 'turbmeter'); assert.match(text(now()), /^Selected Meter ?\d/); assert.match(now().getAttribute('aria-label'), /to look at/); const h = app.$('tm_dp'); assert.ok(h.placeholder.length <= 12 && /blank/i.test(h.title), h.placeholder + ' / ' + h.title);
      go(app, 'tank'); assert.strictEqual(now(), null); go(app, 'flowline'); assert.strictEqual(now(), null);
    },
  },
  {
    name: 'PK12 an error line that marks no field leads to the one it names or the one just edited; a tab with a field that is not right says so; the help lights a field of a later table row', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, at = () => W.document.activeElement.id, line = (id) => app.$(id).querySelector('.val-error li') || app.$(id).querySelector('.val-error');
      go(app, 'aga3'); enter(app, 'a_oD', '8'); app.flush(1200); assert.match(text(line('a_res')), /Orifice diameter must be smaller/); assert.ok(line('a_res').classList.contains('is-go')); assert.strictEqual(app.findAll('#pgBody .input-err').length, 0, 'the calculation marks none');
      app.$('a_SG').focus(); app.click(line('a_res')); assert.strictEqual(at(), 'a_oD'); assert.strictEqual(app.findAll('.wts-ue').length, 0, 'on a wide page the line stands beside the field');
      enter(app, 'a_oD', '2'); app.flush(1200); assert.match(text(app.$('a_res')), /Flow Results/);
      go(app, 'tank'); enter(app, 'tk_t1', '10'); enter(app, 'tk_t2', '5'); app.flush(1200); const l = line('tk_res'); assert.match(text(l), /End time must be after start time/); assert.ok(l.classList.contains('is-go')); app.$('tr_h').focus(); app.click(l); assert.ok(/^tk_t[12]$/.test(at()), at());
      go(app, 'flowline'); const tab = () => app.find('#wts_t_flowline_well'), was = text(tab()); enter(app, 'fl_w2_len', ''); app.flush(1200); assert.ok(app.$('fl_w2_len').classList.contains('input-err')); W.WTS_panes.open('flowline', 'flare'); assert.match(text(tab()), /^✗/, 'seen from another tab, before: ' + was);
      const D = W.WTS_help.dock; W.WTS_panes.open('flowline', 'well'); D.open(null); app.$('fl_w3_dz').focus(); app.click(app.$('fl_w3_dz')); app.flush(50); assert.strictEqual(app.find('#help_dock .is-lit').getAttribute('data-help-f'), 'fl_w1_dz'); D.close();
    },
  },
  {
    name: 'PK13 a press on a tile on top shows where its number stands: the line comes into view and is lit for a moment, on another tab too; a rounded number finds its line', wp: WP,
    run(app, assert) {
      app.flush(5); const lit = () => app.findAll('#pgBody .is-lit'), press = (r, n) => { if (r) go(app, r); app.click(app.findAll('#pgBody .wts-ans .wts-a').find((b) => text(b.firstChild) === n)); app.flush(30); const l = lit(); assert.strictEqual(l.length, 1, n + ': ' + l.length); assert.ok(!l[0].closest('.wts-pane-off'), n + ' on an open tab'); return l[0]; };
      assert.match(text(press('oilgas', 'Gas')), /^Gas Rate ?3,792\.554/); app.flush(2500); assert.strictEqual(lit().length, 0, 'for a moment only');
      let e = press('lineheat', 'T after choke'); assert.strictEqual(e.tagName, 'TD'); assert.match(text(e.parentNode), /^Choke manifold to heater/); assert.match(text(press(null, 'Hydrate margin')), /-22\.7/); assert.strictEqual(lit().length, 1, 'one line at a time');
      e = press('flowline', 'Flare header P'); assert.match(text(e), /flare header/i); assert.strictEqual(app.win.WTS_pageKit.get('flowline').panes.id(), 'flare'); assert.match(text(press(null, 'Checks')), /erosional velocity/);
      e = press('pipelife', 'Shortest life'); assert.strictEqual(e.tagName, 'TR'); assert.match(text(e), /^Choke → Heater.*5\.4 days/); assert.match(text(press('hydrate', 'Hydrate T there')), /^Separator BPV/);
      assert.ok(!/is-lit/.test(JSON.stringify(app.win.WTS_reportModel.page({})))); go(app, 'home'); app.flush(2500); assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'PK14 a menu that is longer than the room under its button gets the height that is there; with little room it opens upwards, not above the page body; a short one stays as it is', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, D = W.document, body = app.$('pgBody'), box = D.createElement('span'); go(app, 'aga3'); box.innerHTML = '<button type="button">Lines</button><div class="wts-p"><button type="button">a</button></div>'; body.appendChild(box);
      const b = box.firstChild, p = box.lastChild, H = W.innerHeight, rect = (e, t, h) => { e.getBoundingClientRect = () => ({ top: t, bottom: t + h, left: 20, right: 300, width: 280, height: h }); }; body.getBoundingClientRect = () => ({ top: 56, bottom: H, left: 0, right: 1000, width: 1000, height: H - 56 });
      const open = (at, high) => { rect(b, at, 28); rect(p, at + 34, high); const M = W.WTS_ui.menu(b, p, {}); M.open(); const r = [p.style.top || '', p.style.bottom || '', p.style.maxHeight || '']; M.close(); return r; };
      assert.deepStrictEqual(open(100, 300), ['', '', '']); assert.deepStrictEqual(open(H - 200, 700), ['auto', 'calc(100% + 6px)', H - 200 - 8 - 56 + 'px'], 'upwards'); assert.deepStrictEqual(open(100, H), ['', '', H - 8 - 134 + 'px'], 'downwards, as high as the room'); assert.deepStrictEqual(open(100, 200), ['', '', ''], 'the style sheet again'); delete body.getBoundingClientRect; box.remove();
    },
  },
  {
    name: 'PK15 several small calculators with groups named in the table: the fields go into their groups, none is lost; a check line stands before the result and leaves what the page wrote there', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, D = W.document; go(app, 'home'); const el = D.createElement('div'); el.id = 'px_root';
      el.innerHTML = '<div class="card"><div class="card-title">One</div><div class="fg"><div class="fg-item"><label>A</label><input id="px_a" type="number" value="1"></div><div class="fg-item"><label>B</label><input id="px_b" type="number" value="2"></div><div class="fg-item"><label>C</label><input id="px_c" type="number" value="3"></div></div><div id="px_res"><div class="rbox"><div class="rrow"><span class="rl">Sum</span><span class="rv">6</span></div></div></div></div>';
      app.$('pgBody').appendChild(el); const K = W.WTS_pageKit.mount('pkx', el, { form: 'B', res: ['px_res'], checks: () => [{ st: 'warn', res: 'px_res', text: 'Look at A' }], card: { One: { left: [{ head: 'First two', ids: ['px_a', 'px_b'] }, { fold: 'More', ids: ['px_c'] }] } } });
      assert.deepStrictEqual(Array.from(K.lost), []); const box = app.find('#px_root .pgk-box'); assert.strictEqual(text(box.querySelector('.fg-head')), 'First two'); assert.deepStrictEqual(Array.from(box.querySelectorAll('input')).map((e) => e.id), ['px_a', 'px_b', 'px_c']); assert.ok(app.$('px_c').closest('.wts-fold')); assert.strictEqual(app.findAll('#px_root .pgk-rest').length, 0);
      const r = app.$('px_res'), own = D.createElement('p'); own.textContent = 'A picture of the page'; r.parentNode.insertBefore(own, r); r.innerHTML = '<div class="rbox"><div class="rrow"><span class="rl">Sum</span><span class="rv">7</span></div></div>'; app.flush(1200);
      assert.strictEqual(text(own), 'A picture of the page'); const say = app.findAll('#px_root .pgk-say'); assert.strictEqual(say.length, 1); assert.ok(say[0].classList.contains('rp-skip')); assert.match(text(say[0]), /⚠ Look at A/); assert.strictEqual(r.parentNode.querySelectorAll('p').length, 1);
    },
  },
  { name: 'PK16 a style name of one page file is not given another shape by a second one (two charts were drawn at half their width)', wp: 'WPV66K', opts: false, run(app, assert) {
    const fs = require('fs'), dir = require('path').join(__dirname, '..'), m = {};
    fs.readdirSync(dir).filter((x) => /^4\d-calc-.*\.js$/.test(x)).forEach((f) => { const l = new Set(); for (const x of fs.readFileSync(require('path').join(dir, f), 'utf8').matchAll(/\.((?:pk|pu)-[a-z0-9]+)[^'"`{},]{0,60}\{([^}]*)\}/g)) if (/display:|flex:|grid-template/.test(x[2])) l.add(x[1]); l.forEach((c) => { (m[c] = m[c] || []).push(f); }); });
    assert.deepStrictEqual(Object.keys(m).filter((c) => m[c].length > 1).map((c) => c + ': ' + m[c].join(', ')), []);
  } },
];
