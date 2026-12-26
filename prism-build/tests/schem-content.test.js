// Release 6.4, lane D: what stands in the tabs of the Well Schematic (docs/UI-PLAN.md 4.2)
//   CN1 the row panel: top, length, bottom on one line; the top moves the row on Enter and on leaving; the actions stand in the menu; the closed folds say what is inside
//   CN2 the library: "At depth" on top; one number and one press put an item exactly there, in feet, in metres and with a comma; a wrong depth is refused in words
//   CN3 the casing table: one heading row, a tick at the end of the line with its sentence, a warning and the sections under the line
//   CN4 the start form in two steps: the first press on "Draw this well" gives the same well from both steps
//   CN5 the tally: the table in a box of its own, the totals outside it, what is left out of them in one list
//   CN6 names: the page is called Nodal Analysis in this module
'use strict';
const UI = require('./_schem-ui.js');
const WP = 'WSB-UI64', FT = 0.3048;
const P = (app) => app.win.WTS_schem_page, W = (app) => app.win, all = (r, q) => Array.from(r.querySelectorAll(q));
const tub = (app) => P(app).model().strings.filter((s) => s.role === 'tubing')[0], cas = (app) => P(app).model().strings.filter((s) => s.role === 'casing');
const rowOf = (app, kind) => tub(app).rows.filter((r) => r.kind === kind)[0];
const topOf = (app, id) => { const s = tub(app), i = s.rows.findIndex((r) => r.id === id); return W(app).WTS_schem.depths(P(app).model(), null).byString[s.id].rows[i].top; };
const botOf = (app) => W(app).WTS_schem.depths(P(app).model(), null).byString[tub(app).id].bot;
function open(app, k) { app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); if (k) { P(app).load(W(app).WTS_schem_lib.SAMPLES[k].build(), 'test'); app.flush(20); } }
const side = (app, q) => app.find('#wsb_side ' + q), rail = (app, q) => app.find('#wsb_rail ' + q), dlg = UI.dlg;
const near = (assert, a, b, m) => assert.ok(Math.abs(a - b) <= 1e-6, m + ': ' + a + ' vs ' + b);
const enter = (app, el, v) => { app.input(el, v, { change: false }); app.key(el, 'Enter'); app.flush(10); };
const both = (app, fn) => { try { W(app).WTS_units.setSystem('metric'); app.flush(20); fn('m'); W(app).WTS_a11y.decimalComma(true); app.flush(50); fn('m,'); } finally { W(app).WTS_a11y.decimalComma(false); W(app).WTS_units.setSystem('imperial'); app.flush(50); } };
function quiet(app, assert) { app.flush(3000); assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); assert.deepStrictEqual(app.consoleErrors(), []); }

module.exports = [
  { name: 'CN1 row panel: top, length and bottom on one line; the top moves the row on Enter and on leaving, a run of pipe has none; the row actions stand in the menu; a closed fold says what is inside', wp: WP, run(app, assert) {
    open(app, 'a1');
    const id = rowOf(app, 'packer').id, line = () => side(app, '.wsb-r-3'), bot0 = botOf(app); P(app).select([id]); app.flush(10);
    assert.deepStrictEqual(all(line(), '.wsb-f-l').map((x) => x.textContent), ['Top (ft)', 'Length (ft)', 'Bottom (ft)']);
    assert.deepStrictEqual(all(app.el('wsb_side'), '.wsb-rowp > .wsb-r-s').map((s) => s.getAttribute('data-s')).slice(0, 5), ['head', 'main', 'size', 'fit', 'name'], 'the order of plan 4.2');
    const top = () => side(app, '[data-k="moveto"]'), out = () => line().querySelector('output').textContent, len = rowOf(app, 'packer').len_ft;
    assert.strictEqual(top().value, String(Math.round(topOf(app, id) * 100) / 100), 'the field shows where the row is');
    const u = P(app).state().undo, k0 = W(app).localStorage.getItem('wts_schematic'); app.key(top(), 'Enter'); app.change(top()); app.flush(5);
    assert.ok(P(app).state().undo === u && W(app).localStorage.getItem('wts_schematic') === k0, 'the text as it was painted moves nothing');
    enter(app, top(), '6500'); near(assert, topOf(app, id), 6500, 'Enter moves it'); assert.strictEqual(out(), String(6500 + len)); near(assert, botOf(app), bot0, 'the string stays on depth'); assert.strictEqual(P(app).state().undo, u + 1);
    app.input(top(), '2000 m'); app.flush(10); near(assert, topOf(app, id), 2000 / FT, 'leaving the field moves it too, in the unit typed');
    app.input(top(), 'deep'); app.flush(10); near(assert, topOf(app, id), 2000 / FT, 'a word moves nothing'); assert.ok(top().getAttribute('aria-invalid') === 'true' && /Give the depth/.test(line().querySelector('.wsb-f-n').textContent)); app.key(top(), 'Escape');
    both(app, (sys) => { const t = sys === 'm,' ? '1980,5' : '1990.5'; enter(app, top(), t); near(assert, topOf(app, id), Number(t.replace(',', '.')) / FT, sys); assert.strictEqual(top().value, t); assert.ok(/\(m\)/.test(line().textContent)); });
    ['rowup', 'rowdown', 'rowdup', 'rowcopy', 'rowins', 'rowgroup', 'rowasm', 'rowdel', 'rowmove'].forEach((a) => assert.ok(!side(app, '[data-act="' + a + '"]'), a + ' has no button of its own'));
    app.click(side(app, '[data-act="rowmenu"]')); app.flush(5); assert.strictEqual(all(app.el('wsb_ctx'), '[data-act^="row"]').length, 13, 'all 13 entries of the Row menu'); app.key(app.find('#wsb_ctx button'), 'Escape');
    // the folds
    const sum = (k) => side(app, 'details[data-d="' + k + '"] summary small').textContent; app.input(side(app, '[data-k="f:material"]'), '13Cr'); app.flush(5); app.select(side(app, '[data-k="barrier"]'), 'P'); app.flush(5); app.input(side(app, '[data-k="f:serial"]'), 'SN-7'); app.flush(5);
    assert.ok(/primary barrier/.test(sum('make')) && /13Cr/.test(sum('make')) && sum('use') === 'SN-7', sum('make') + ' / ' + sum('use'));
    P(app).select([tub(app).rows.filter((r) => r.kind === 'tubing')[0].id]); app.flush(10); assert.ok(!top() && all(line(), 'output').length === 2 && /not moved to a depth/.test(line().querySelector('.wsb-r-ro').getAttribute('title')), 'a run of pipe: its top is only shown');
    quiet(app, assert);
  } },
  { name: 'CN2 library: At depth stands on top; one number and one press put an item exactly there and empty the field; metres, a comma, an item of the list, a kept assembly; a depth that cannot be read is refused in words and stays', wp: WP, run(app, assert) {
    open(app, 'a1');
    const at = () => rail(app, '[data-k="libmd"]'), says = () => rail(app, '.wsb-l-w').textContent, put = (v) => { app.input(at(), v, { change: false }); app.flush(5); }, bot0 = botOf(app);
    assert.strictEqual(all(app.el('wsb_rail'), 'input')[0], at(), 'the first field of the panel'); assert.ok(/^Adds above row 10, Wireline entry guide/.test(says()), 'empty: the rule in words');
    put('5000'); assert.ok(/its top goes to 5,000\.00 ft on Tubing/.test(says()), says());
    app.click(rail(app, '.wsb-l-t[data-v="packer"]')); app.flush(10); const id = P(app).state().sel[0]; near(assert, topOf(app, id), 5000, 'the packer'); near(assert, botOf(app), bot0, 'the string stays on depth'); assert.ok(at().value === '' && /^Adds below row/.test(says()), 'the field is empty again: ' + says());
    app.click(rail(app, '.wsb-l-t[data-v="packer"]')); app.flush(10); assert.ok(topOf(app, P(app).state().sel[0]) > 5000, 'without a depth the rule holds');
    P(app).undo(); app.flush(5); put('1000 m'); app.input(rail(app, '[data-k="libq"]'), 'nipple', { change: false }); app.flush(5); assert.strictEqual(at().value, '1000 m', 'searching keeps the depth'); app.click(rail(app, '.wsb-l-list [data-act="libadd"][data-v="nipple"]')); app.flush(10); near(assert, topOf(app, P(app).state().sel[0]), 1000 / FT, 'an entry of the list');
    // refused
    const n = tub(app).rows.length; app.input(rail(app, '[data-k="libq"]'), '', { change: false }); app.flush(5); put('six'); assert.ok(at().getAttribute('aria-invalid') === 'true' && /Give the depth as a number/.test(says())); app.click(rail(app, '.wsb-l-t[data-v="packer"]')); app.flush(10); assert.ok(tub(app).rows.length === n && at().value === 'six' && /Give the depth/.test(UI.msg(app)));
    app.key(at(), 'Escape'); app.flush(5); assert.ok(at().value === '' && !at().hasAttribute('aria-invalid'));
    const L = W(app).WTS_schem_lib, k = L.userLib.save({ type: 'asm', name: 'Tail set', rows: [{ kind: 'nipple', name: 'Landing nipple', len_ft: 2 }, { kind: 'sleeve', name: 'Sliding sleeve', len_ft: 4 }], size_in: null, kind: 'tubing' }, {}); assert.ok(k.ok); P(app).select([]); app.flush(5);
    app.click(rail(app, '.wsb-l-t[data-v="asm"]')); app.flush(5); put('4000'); app.click(rail(app, '[data-act="libadd"][data-v="u:' + k.item.id + '"]')); app.flush(10); near(assert, topOf(app, P(app).state().sel[0]), 4000, 'a kept assembly by its top');
    both(app, (sys) => { const t = sys === 'm,' ? '1500,5' : '1400.5'; put(t); assert.ok(new RegExp(sys === 'm,' ? '1500,50 m' : '1,400\\.50 m').test(says()), says()); app.click(rail(app, '.wsb-l-t[data-v="packer"]')); app.flush(10); near(assert, topOf(app, P(app).state().sel[0]), Number(t.replace(',', '.')) / FT, sys); });
    quiet(app, assert);
  } },
  { name: 'CN3 casing: one heading row, one line per string; a tick with the clearance at its end, the sentence on a press; a string that does not pass says it under its line; the sections of a mixed string; no drawing beside it', wp: WP, run(app, assert) {
    open(app, 'a1'); P(app).api().open('well', { sec: 'casing' }); app.flush(5);
    const box = () => dlg(app), line = (i) => box().querySelector('[data-cs="' + cas(app)[i].id + '"]'), F = (i, f) => line(i).querySelector('[data-k$=".' + f + '"]');
    assert.strictEqual(all(box(), '.wsb-cgh').length, 1); assert.strictEqual(all(box(), '.wsb-cgh span').length, 13); assert.strictEqual(all(box(), '.wsb-cg').length, cas(app).length);
    const b = line(1).querySelector('.wsb-cg-f'), S = W(app).WTS_schem_lib.pipeSpec(cas(app)[0].pipe.od_in, cas(app)[0].pipe.wt_ppf, 'casing');
    assert.strictEqual(b.textContent, '\u2713 ' + (S.drift_in - cas(app)[1].pipe.od_in).toFixed(3), 'the drift less the outside diameter'); assert.ok(/^Passes /.test(b.getAttribute('title')) && !line(1).querySelector('.wsb-v'), 'nothing under the line of a string that passes');
    app.click(b); app.flush(5); assert.ok(box().querySelector('.wsb-cg-n').textContent.includes(b.getAttribute('title')), 'in full under the table');
    F(0, 'name').focus(); app.flush(5); assert.ok(box().querySelector('.wsb-cg-n b').textContent === cas(app)[0].name, 'the line follows the string that is edited');
    const u0 = P(app).state().undo; app.click(line(1).querySelector('[data-act="csrm"]')); app.flush(5); assert.ok(/Undo brings it back/.test(line(1).textContent) && line(1).querySelector('[data-act="csdel"]')); app.click(line(0).querySelector('.wsb-cg-f')); app.flush(5); assert.ok(!box().querySelector('[data-act="csdel"]') && P(app).state().undo === u0, 'another press takes the question away');
    // a second weight below a depth: its sections under the line
    const s = cas(app)[2]; app.click(box().querySelector('[data-act="addkind"][data-v="section"]')); app.flush(5); const f = (k) => box().querySelector('[data-k="a.' + k + '"]'); app.select(f('sid'), s.id); app.flush(5); app.input(f('at'), '3000'); app.flush(5); const w = all(f('wt'), 'option').map((o) => o.value).filter((v) => v && Number(v) && Number(v) !== s.pipe.wt_ppf)[0]; app.select(f('wt'), w); app.flush(5); app.click(box().querySelector('[data-act="addgo"]')); app.flush(10); assert.ok(/Sections: .* to 3,000\.00 ft/.test(line(2).textContent), line(2).textContent);
    // a string that is too wide
    app.select(F(1, 'size'), '9.625'); app.flush(5); app.select(F(0, 'size'), '9.625'); app.flush(5); const bad = all(box(), '.wsb-cg > .wsb-v-bad, .wsb-cg > .wsb-v-warn').map((x) => x.textContent); assert.ok(bad.length > 0, 'a warning stands under its line: ' + bad.join(' | '));
    assert.ok(box().querySelector('.wsb-wl').style.display === 'none', 'the table has the whole width'); P(app).api().open('well', { sec: 'perfs' }); app.flush(5); assert.ok(box().querySelector('.wsb-wl').style.display !== 'none', 'another section has the drawing beside it');
    quiet(app, assert);
  } },
  { name: 'CN4 start form: casing, then string; drawn from the first step or from the second gives the same well; three depths and five presses; Back keeps what was typed; with a string there is no second step', wp: WP, run(app, assert) {
    open(app); const go = () => { P(app).load(null); P(app).api().open('start', { path: 'casing' }); app.flush(5); }, act = (n, v) => { const b = all(dlg(app), '[data-act="' + n + '"]').filter((x) => v == null || x.getAttribute('data-v') === v)[0]; assert.ok(b, n + ' ' + v); app.click(b); app.flush(5); }, lay = W(app).WTS_schem_lib.LAYOUTS.land4.inputs.slice(0, 3).map((q) => 's.d.' + q.k), F = (k) => all(dlg(app), '[data-k]').filter((x) => x.getAttribute('data-k') === k)[0];
    const fill = () => { act('lay', 'land4'); ['400', '2200', '8200'].forEach((v, i) => { app.input(F(lay[i]), v); app.flush(5); }); }; let u = 0;
    go(); fill(); assert.ok(!dlg(app).querySelector('[data-act="tub"]') && dlg(app).querySelectorAll('[data-act="lay"]').length === 8, 'step 1 holds the casing only'); app.click(app.el('wsb_dlgb')); app.flush(10); const one = JSON.stringify(P(app).model());
    go(); fill(); act('ststep', '2'); assert.ok(dlg(app).querySelectorAll('[data-act="tub"]').length === W(app).WTS_schem_lib.templateKeys().filter((k) => { const t = W(app).WTS_schem_lib.TEMPLATES[k]; return t.kind !== 'work' && k !== 'dualshort' && !(t.needs || {}).inTubing; }).length + 1); act('ststep', '1'); assert.strictEqual(F(lay[2]).value, '8200', 'Back keeps the depths'); act('ststep', '2'); u = P(app).state().undo; app.click(app.el('wsb_dlgb')); app.flush(10);
    assert.strictEqual(JSON.stringify(P(app).model()), one, 'the same well'); assert.strictEqual(P(app).state().dialog, null); near(assert, W(app).WTS_schem.depths(P(app).model(), null).byString[cas(app)[2].id].bot, 8200, 'the third shoe'); assert.strictEqual(P(app).state().undo, u + 1, 'one undo step');
    P(app).api().open('start', { path: 'casing' }); app.flush(5); assert.ok(!dlg(app).querySelector('[data-act="ststep"]') && /strings inside stay/.test(dlg(app).textContent), 'the string that is drawn stays');
    quiet(app, assert);
  } },
  { name: 'CN5 tally: the table stands in a box of its own, the totals and the fluid outside it; what is left out of them is one list; the report of the page does not know the tabs', wp: WP, run(app, assert) {
    open(app, 'a1'); const V = () => app.find('#wsb_views [data-wsb-view="tally"]'), rep = () => JSON.stringify(W(app).WTS_reportModel.page({})).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, 'time');
    const r0 = rep(); P(app).view('tally'); app.flush(10);
    const b = V().querySelector('.wsb-tbox'), t = V().querySelector('.wsb-tot'); assert.ok(b && t && !b.contains(t) && b.querySelector('thead') && b.querySelectorAll('tr.wsb-tr').length === tub(app).rows.length);
    const T = W(app).WTS_schem.totals(P(app).model(), tub(app).id, {}), F = W(app).WTS_schem_fmt; assert.ok(t.textContent.includes('Rows' + T.rows) && t.textContent.includes('Length' + F.len(T.len_ft)), t.textContent);
    const li = all(t, '.wsb-tnt li').map((x) => x.textContent); assert.strictEqual(t.querySelector('.wsb-tnt summary').textContent, 'Notes ' + li.length); assert.ok(li.some((x) => /marks a placeholder length/.test(x)) && li.some((x) => /No survey/.test(x)) && li.some((x) => /screening values/.test(x)), li.join(' | '));
    ['tally', 'sheet', 'well', 'assemblies', 'report'].forEach((v) => { P(app).view(v); app.flush(10); { const r = rep(); if (r !== r0) { let i = 0; while (r[i] === r0[i]) i++; assert.fail(v + ': ' + r.slice(i - 80, i + 120) + ' <> ' + r0.slice(i - 80, i + 120)); } } });
    quiet(app, assert);
  } },
  { name: 'CN6 names: Nodal Analysis in every tab, menu and form of the module; the group name of the left menu is not used for the page', wp: WP, run(app, assert) {
    open(app); const bad = [], look = (n, e) => { if (/Well Performance/.test(e.textContent)) bad.push(n + ': ' + e.textContent.match(/.{0,40}Well Performance.{0,20}/)[0]); };
    look('empty page', app.el('wsb_empty')); P(app).load(W(app).WTS_schem_lib.SAMPLES.d4.build(), 't'); app.flush(10);
    ['ref', 'casing', 'perfs', 'survey', 'wp'].forEach((s) => { P(app).api().open('well', { sec: s }); app.flush(5); look(s, dlg(app)); }); ['', 'wp'].forEach((p) => { P(app).api().open('start', { path: p }); app.flush(5); look('start ' + p, app.el('wsb_dlg')); });
    P(app).api().close(); ['#wsb_takeb', '#wsb_sendb'].forEach((b) => UI.rows(app, b).forEach((r) => look(b, r))); assert.deepStrictEqual(bad, []); assert.ok(/Nodal Analysis/.test(UI.rows(app, '#wsb_sendb').map((r) => r.textContent).join()));
    quiet(app, assert);
  } },
];
