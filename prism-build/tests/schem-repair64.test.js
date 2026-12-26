// Release 6.4, lane D: the findings of the check, one test each
//   RQ1 full screen ends where the help panel stands, in both orders of opening
//   RQ2 bottom of the string: the other unit picked and nothing typed changes nothing; "Keep them" brings the old depth back
//   RQ3 "At depth": the unit system and the decimal mark carry what is typed; a good depth takes the red line away; below the total depth it says so
//   RQ4 "Paste a tally": the last button of the form stands in the bar and works there
//   RQ5 the help follows the row panel and a form that opened
//   RQ6 the words of the help lead through the step on a narrow page; the closed lists say the kind in one word; the role is a hint
'use strict';
const UI = require('./_schem-ui.js');
const WP = 'WSB-UI64', FT = 0.3048;
const P = (app) => app.win.WTS_schem_page, W = (app) => app.win, all = (r, q) => Array.from(r.querySelectorAll(q));
const tub = (app) => P(app).model().strings.filter((s) => s.role === 'tubing')[0];
const botOf = (app) => W(app).WTS_schem.depths(P(app).model(), null).byString[tub(app).id].bot;
function open(app, k) { app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); if (k) { P(app).load(W(app).WTS_schem_lib.SAMPLES[k].build(), 'test'); app.flush(20); } }
const field = (app) => app.find('#wsb_fit [data-k="bottom"]'), at = (app) => app.find('#wsb_rail [data-k="libmd"]');
const put = (app, v) => { app.input(at(app), v, { change: false }); app.flush(5); }, tile = (app, k) => { app.click(app.find('#wsb_rail .wsb-l-t[data-v="' + k + '"]')); app.flush(10); };
function quiet(app, assert) { app.flush(3000); assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); assert.deepStrictEqual(app.consoleErrors(), []); }

module.exports = [
  { name: 'RQ1 full screen and help: the full screen ends at the left edge of the panel, whichever was opened first, and takes the whole window again when the help is closed', wp: WP, run(app, assert) {
    open(app, 'a1'); const ed = () => app.find('#wsb_root .wsb-ed'), H = W(app).WTS_help.dock, size = () => { app.el('help_dock').getBoundingClientRect = () => ({ left: 1040, right: 1440, top: 0, bottom: 900, width: 400, height: 900 }); }, resized = () => { W(app).dispatchEvent(new (W(app).Event)('resize')); app.flush(20); };
    const full = () => { app.click(app.find('#wsb_tb [data-act="full"]')); app.flush(20); };
    full(); assert.ok(P(app).state().full && !ed().style.right); H.open('schematic:drawing', { focus: false }); size(); resized(); assert.strictEqual(ed().style.right, '400px', 'help opened in full screen');
    H.close(); resized(); assert.ok(!ed().style.right, 'closed: the whole window'); H.open('schematic:drawing', { focus: false }); app.flush(20); full(); assert.ok(!P(app).state().full && !ed().style.right, 'not in full screen: no margin'); full(); assert.ok(P(app).state().full); assert.strictEqual(ed().style.right, '400px', 'full screen with the help open');
    full(); H.close(); quiet(app, assert);
  } },
  { name: 'RQ2 bottom of the string: the other unit picked, then Enter: nothing moves, no undo step, the field shows the bottom again; another number in that unit counts; "Keep them" brings the depth back at once', wp: WP, run(app, assert) {
    open(app, 'a1'); UI.land(app, '7613'); assert.strictEqual(botOf(app), 7613);
    const u = P(app).state().undo, k = W(app).localStorage.getItem('wts_schematic'), pick = (re) => { app.click(app.el('wsb_ub')); app.flush(10); const r = UI.rows(app, '#wsb_ub').filter((x) => re.test(x.textContent))[0]; app.click(r); app.flush(10); };
    pick(/^Metres/); assert.strictEqual(field(app).value, '2320.44 m'); UI.land(app); assert.ok(botOf(app) === 7613 && P(app).state().undo === u && W(app).localStorage.getItem('wts_schematic') === k, 'nothing typed, nothing changed'); assert.ok(field(app).value === '7613' && /already/.test(UI.msg(app)), field(app).value + ' / ' + UI.msg(app));
    pick(/^Metres/); UI.land(app, '2320 m'); assert.ok(Math.abs(botOf(app) - 2320 / FT) < 1e-6 && P(app).state().undo === u + 1, 'a number that was typed counts'); P(app).undo(); app.flush(10); UI.land(app, '7600');
    UI.land(app, '7000'); assert.ok(/these 6 rows have to go/.test(app.el('wsb_ask').textContent) && field(app).value === '7000'); app.click(app.find('#wsb_ask [data-act="cutno"]')); app.flush(10);
    assert.ok(field(app).value === '7600' && botOf(app) === 7600 && app.el('wsb_ask').style.display === 'none', 'kept: ' + field(app).value);
    UI.land(app, '7000'); app.input(app.el('wsb_cmd'), 'packer', { change: false }); app.flush(10); assert.strictEqual(field(app).value, '7600', 'the question given up for the typed line'); quiet(app, assert);
  } },
  { name: 'RQ3 At depth: 5000 ft reads 1524 in metric, 1524,5 with a comma, and goes back as typed; a good number takes the red line away; far below the well the first line of the message says it in yellow, once', wp: WP, run(app, assert) {
    open(app, 'a1'); const U = W(app).WTS_units, C = W(app).WTS_a11y; put(app, '5000'); at(app).focus();
    try { U.setSystem('metric'); app.flush(50); assert.strictEqual(at(app).value, '1524'); put(app, '1524.5'); C.decimalComma(true); app.flush(50); assert.strictEqual(at(app).value, '1524,5'); C.decimalComma(false); app.flush(50); put(app, '5000 ft'); } finally { C.decimalComma(false); U.setSystem('imperial'); app.flush(50); }
    assert.strictEqual(at(app).value, '5000 ft', 'a depth with its own unit stays'); put(app, 'abc'); tile(app, 'nipple'); assert.ok(/Give the depth as a number/.test(UI.msg(app))); put(app, '6000'); assert.strictEqual(UI.msg(app), '', 'the red line went with the bad text');
    put(app, '12000'); tile(app, 'nipple'); const m = P(app).state().message; assert.ok(m.kind === 'warn' && /^Add Landing nipple at 12,000\.00 ft on Tubing\. Tubing now ends at 12,004\.00 ft, below the total depth of the well \(10,400\.00 ft\)\./.test(m.text), m.text); assert.ok(!/below the total depth/.test(W(app).document.getElementById('wsb_tb').querySelector('[data-act="undo"]').title), 'the name of the undo step stays short');
    put(app, '5000'); tile(app, 'nipple'); assert.ok(P(app).state().message.kind === 'ok' && !/below the total depth/.test(UI.msg(app)), 'said once: the string was that deep before'); P(app).undo(); P(app).undo(); app.flush(10); app.input(app.el('wsb_cmd'), 'nipple at 12000 ft', { change: false }); [0, 1].forEach(() => { app.click(app.find('[data-act="cmdgo"]')); app.flush(10); }); assert.ok(botOf(app) > 12000 && (UI.msg(app).match(/below the total depth/g) || []).length <= 1, 'the typed line says it in its preview: ' + UI.msg(app));
    quiet(app, assert);
  } },
  { name: 'RQ4 paste a tally: the orange button in the bar takes the words of the last button of the form, grey without rows; pressed there the rows go in; the foot of the form stays in sight', wp: WP, run(app, assert) {
    open(app, 'a1'); P(app).view('tally'); app.flush(10); const main = () => all(app.el('wsb_tb'), '.wts-b--main').filter((b) => { for (let e = b; e && e.id !== 'wsb_tb'; e = e.parentNode) if (e.style && e.style.display === 'none') return false; return true; });
    app.click(main()[0]); app.flush(10); assert.strictEqual(P(app).state().dialog, 'tallypaste'); assert.strictEqual(main().length, 1); assert.ok(main()[0].id === 'wsb_dlgb' && main()[0].getAttribute('aria-disabled') === 'true' && !/Paste a tally/.test(main()[0].textContent), main()[0].textContent);
    const n0 = tub(app).rows.length, box = app.find('#wsb_dlg textarea'); app.input(box, 'Item\tLength (ft)\tOD (in)\nTubing hanger\t1\t11\nTubing\t5000\t3.5\nPacker\t6\t8.2', { change: true }); app.flush(20); const go = app.find('#wsb_dlg [data-act="ptgo"]'); assert.ok(go && go.closest('.wsb-foot-s'), 'the foot stays in sight'); assert.strictEqual(main()[0].textContent, go.textContent); assert.strictEqual(main()[0].getAttribute('aria-disabled'), 'false');
    for (let i = 0; i < 4 && P(app).state().dialog; i++) { app.click(main()[0]); app.flush(20); } assert.ok(P(app).state().dialog == null && tub(app).rows.length === 3 && n0 !== 3, 'the rows are in: ' + tub(app).rows.map((r) => r.name).join()); assert.ok(/Paste/.test(main()[0].textContent), 'the bar has its own button again'); quiet(app, assert);
  } },
  { name: 'RQ5 help: a row picked in the drawing with its panel beside it names the panel Row, a press on nothing the drawing; a form that opened names its own topic although another panel was used before', wp: WP, run(app, assert) {
    open(app, 'a1'); const H = W(app).WTS_help, key = () => { app.flush(50); return H.resolve().key; }, id = tub(app).rows.filter((r) => r.kind === 'packer')[0].id, dv = () => app.el('wsb_view_drawing').getAttribute('data-help'); assert.strictEqual(dv(), 'drawing');
    H.dock.open('schematic:drawing', { focus: false }); P(app).select([id]); app.flush(10); assert.strictEqual(P(app).state().side, 'row'); assert.strictEqual(dv(), 'row'); P(app).select([]); app.flush(10); assert.strictEqual(dv(), 'drawing');
    app.click(app.find('#wsb_side [data-wts-tab="checks"]')); assert.strictEqual(key(), 'schematic:checks'); P(app).api().open('addstring', 'inner'); assert.strictEqual(key(), 'schematic:inside', 'the form'); assert.strictEqual(W(app).document.activeElement.getAttribute('data-k'), 'what');
    P(app).api().close(); H.dock.close(); quiet(app, assert);
  } },
  { name: 'RQ6 words: the steps on a narrow page, the survey, the release; one word for a kind in the casing table; the role is a hint, not a value', wp: WP, run(app, assert) {
    open(app, 'a1'); const g = W(app).WTS_help.load().guides.schematic, T = (id) => g.topics.filter((t) => t.id === id)[0], Q = (id) => T(id).quick.join(' ');
    ['drawing', 'row'].forEach((id) => assert.ok(/\*\*Edit row\*\*/.test(Q(id)), id)); assert.ok(/Paste a survey….*Put them in the table.*Use this survey/.test(Q('well'))); assert.ok(/\*\*Role\*\*/.test(Q('assemblies')));
    // the short names the bar shows on a narrow page stand beside the long ones
    [['sheet', 'sh-pdf'], ['tally', 'paste']].forEach((x) => { const b = app.find('#wsb_tb [data-act="' + x[1] + '"]'); assert.ok(Q(x[0]).includes('narrow page: ' + b.getAttribute('data-brief')), x[0]); }); assert.ok(T('add').problems.some((p) => /narrow page: Add\)/.test(JSON.stringify(p))));
    P(app).api().open('well', { sec: 'casing' }); app.flush(5); assert.deepStrictEqual(all(UI.dlg(app), '.wsb-cg').map((l) => { const s = l.querySelector('[data-k$=".kind"]'); return s.options[s.selectedIndex].textContent; }), ['Conductor', 'Surface', 'Production', 'Liner']);
    P(app).view('assemblies'); app.flush(5); app.click(app.find('#wsb_tb [data-act="sh-new"]')); app.flush(10); app.click(app.el('wsb_sh_released')); app.flush(10); const r = all(app.find('[data-wsb-view="assemblies"]'), 'input').filter((e) => /Role of the person/.test(e.getAttribute('aria-label') || ''))[0]; assert.ok(!r || (r.value === '' && /^for example/.test(r.getAttribute('placeholder'))));
    quiet(app, assert);
  } },
];
