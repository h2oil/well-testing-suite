// Build-up Surveillance on the page kit (6.5, docs/UI-PLAN.md 4.6): six tabs, key results, typical values, the picked test, alert limits, example and Undo.
//   BV1  tabs and marks before and after the analysis; every result box stands in its tab; the report is the same whichever tab is open
//   BV2  the first Analyse with values nobody typed: ② with six marks, one press more, the trend with the six named; h typed leaves five; never asked twice
//   BV3  an impossible value goes back with the reason, Esc gives the old one back; value and "typical" as before; net pay back at its value: the results count again
//   BV4  a press on a row, ↓ and Enter: numbers and plots of that test, nothing else is drawn again (known answers of B5)
//   BV5  a changed alert limit runs the analysis by itself after 600 ms; not after a sign-off, not together with another change
//   BV6  the example and its Undo, before and after the analysis; own data takes the example out and leaves what the user typed
//   BV7  a read that ends after a change of the well lands nowhere; a new well shows nothing of the old one
//   BV8  fields that moved are printed under their old headings; the settings box; the printed twin of "Inputs changed"
//   BV9  menus: what is grey says why; Cancel is not the second press of a double click; no timer left
//   BV11 the same file a second time; "Read again" without a file in the field; a file that is gone; a failed read says what is in use and keeps its columns; a rate column that is not there
//   BV12 after an example the six values are typical again, also those the example had set to the usual number
//   BV13 an entry with a unit is set like a plain one: marked, and the next press marks it again; a workover date in another form is refused, and an old one stops the analysis; an emptied limit comes back
//   BV14 no build-up interpreted: the reason, the events open, no empty plots, no ✓, PRiSM grey; the report as before
//   BV15 a test taken out: grey, "excluded", counted apart; other actions in words; the report keeps its numbers and labels
//   BV16 missing rates come before the question; one message, one full stop; the lines of ⑥ Report are said on the other tabs too; the line of the last run after a stopped check
//   BV17 one list of findings; the evidence of an answer; the mark after the sign-off; the settings are found while their box is closed
//   BV18 an alert nobody could judge (trend off, no counted build-up) is no green "none" on the page, in the report or in the text for the assistant
//   BV19 "Water column is condensed water" counts in the wet-gas rate (until 6.4 nothing read the tick); without the tick the inputs are what they were
//   BV20 a test picked while the page is still being drawn: the plots of the trend are drawn all the same
//   BV10 plots: round steps, whole skin numbers, legend above the plot, twice the pixels for the report
'use strict';
const WP = 'WP6V', J = (x) => JSON.parse(JSON.stringify(x));
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const P = (app) => app.win.WTS_buildup.page;
const DEF = { bu_h: '50', bu_phi: '0.15', bu_mu: '1', bu_B: '1.2', bu_ct: '12', bu_rw: '0.3' };
const go = (app) => { app.hook.nav('home'); app.hook.nav('buildup'); app.flush(60); };
const user = (app, e, type) => { e.dispatchEvent(new app.win.CustomEvent(type, { bubbles: true, cancelable: true, detail: { user: true } })); };      // what a person does (the kit marks its own events the same way)
const press = (app, sel) => { const e = typeof sel === 'string' ? app.el(sel) || app.find(sel) : sel; if (!e) throw new Error('not on the page: ' + sel); user(app, e, 'click'); app.flush(20); };
const type = (app, id, v) => { const e = app.el(id); if (app.document.activeElement === e) e.blur(); e.focus(); e.value = v; user(app, e, 'input'); user(app, e, 'change'); app.flush(20); };
async function idle(app) { for (let i = 0; i < 8000; i++) { await app.flushAsync(1); if (!P(app).isRunning()) { for (let k = 0; k < 4; k++) await app.flushAsync(1); return; } } throw new Error('the analysis did not end'); }
const example = (app, k) => { P(app).menus.example()[k === 'gas' ? 1 : 0].run(); app.flush(60); };
async function analysed(app, k) { go(app); example(app, k); app.click('bu_run'); await idle(app); }
const ans = (app) => app.findAll('#bu_ans .wts-a').map((a) => T(a.children[0]) + ': ' + T(a.children[1]));
const typical = (app) => app.findAll('#bu_card_well .bu-typ').map((w) => w.querySelector('input').id);
const quiet = (app, assert) => { app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); assert.deepStrictEqual(app.errors.map((e) => e.message), []); };
// the oil example without the well values and the completion that come with it: the data of a user who has not looked at ② yet
const bare = (app) => {
  go(app); example(app); const st = P(app).state(); app.el('bu_cmp_on').checked = false; app.el('bu_hist_mode').value = 'unknown'; Object.keys(DEF).forEach((id) => { app.el(id).value = DEF[id]; delete st.touched[id]; }); ['bu_pb', 'bu_rs'].forEach((id) => { app.el(id).value = ''; }); app.win.calcBuildup(); app.flush(20);
};

module.exports = [
  { name: 'BV1 six tabs, four of them wait for the analysis; marks; every result box in its tab; the report does not know which tab is open', wp: WP, timeoutMs: 120000, async run(app, assert) {
    go(app); const tabs = () => app.findAll('#bu_bar .wts-tab').map((t) => t.getAttribute('data-wts-tab') + (t.getAttribute('aria-disabled') === 'true' ? ' off' : '') + (t.querySelector('.wts-mk') ? ' ' + T(t.querySelector('.wts-mk')) : ''));
    assert.deepStrictEqual(tabs(), ['data', 'well ⚠', 'tests off', 'trend off', 'review off', 'report off']); assert.deepStrictEqual(ans(app), []);
    assert.strictEqual(P(app).open('trend'), undefined); assert.strictEqual(P(app).view(), 'data', 'a tab that waits does not open');
    example(app); assert.deepStrictEqual(tabs().slice(0, 2), ['data ✓', 'well ✓']); app.click('bu_run'); await idle(app);
    assert.strictEqual(P(app).view(), 'trend', 'nine build-ups: the trend opens'); assert.deepStrictEqual(tabs(), ['data ✓', 'well ✓', 'tests ✓', 'trend ✓', 'review ⚠', 'report ✓']);
    assert.strictEqual(T(app.find('[data-wts-tab="review"] .wts-n')), '5', 'five findings wait for a decision');
    assert.deepStrictEqual(ans(app).slice(0, 4), ['Skin: 7.55 ± 0.2', 'Skin change: +6.64', 'k: 44.1 md', 'Status: Draft'], 'the key results');
    const at = {}; app.findAll('#bu_res .rbox').forEach((b) => { at[b.id.slice(5)] = b.getAttribute('data-wts-pane'); });
    assert.deepStrictEqual(at, { S1: 'report', S2: 'report', S3: 'tests', S4: 'tests', S5: 'trend', S6: 'report', S7: 'review', S8: 'review', S9: 'review', S10: 'report', S11: 'review', S12: 'report' });
    const model = () => JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false })), seen = {}; ['data', 'well', 'tests', 'trend', 'review', 'report'].forEach((id) => { P(app).open(id); app.flush(20); assert.strictEqual(P(app).view(), id); seen[model()] = id; });
    assert.strictEqual(Object.keys(seen).length, 1, 'the same report from every tab'); quiet(app, assert);
  } },
  { name: 'BV2 values nobody typed: the first Analyse shows them, the second press goes on; named over every tab; typing takes one away; asked once', wp: WP, timeoutMs: 120000, async run(app, assert) {
    bare(app); assert.deepStrictEqual(typical(app), Object.keys(DEF)); press(app, 'bu_run');
    assert.strictEqual(P(app).isRunning(), false, 'nothing runs yet'); assert.strictEqual(P(app).view(), 'well'); assert.strictEqual(T(app.el('bu_run')), 'Analyse with 6 typical values'); assert.strictEqual(app.document.activeElement.id, 'bu_h', 'at the first of them');
    assert.match(T(app.el('pgNote')), /6 values are typical, nobody typed them: h, φ, μ, B, ct, rw/);
    press(app, 'bu_run'); await idle(app); assert.strictEqual(P(app).view(), 'trend'); assert.ok(!/typical/.test(T(app.el('pgNote'))), 'the question is gone');
    assert.deepStrictEqual(ans(app).slice(0, 4), ['Skin: 7.38 ± 0.2', 'Skin change: +5.96', 'k: 44.3 md', '6 typical values: h, φ, μ, B, ct, rw']);
    press(app, app.findAll('#bu_ans .wts-a')[3]); assert.strictEqual(P(app).view(), 'well', 'a press on it opens them'); type(app, 'bu_h', '84');
    assert.deepStrictEqual(typical(app), ['bu_phi', 'bu_mu', 'bu_B', 'bu_ct', 'bu_rw']); assert.ok(ans(app).some((a) => a === '5 typical values: φ, μ, B, ct, rw')); assert.strictEqual(app.win.WTS_ui.staleWhy(), 'Net pay h 50 → 84 ft');
    press(app, 'bu_run'); assert.ok(P(app).isRunning(), 'not asked a second time'); await idle(app); assert.strictEqual(app.win.WTS_ui.staleWhy(), null); quiet(app, assert);
  } },
  { name: 'BV3 refused, taken back, back at the old value: the number, its "typical" and the state of the results', wp: WP, timeoutMs: 120000, async run(app, assert) {
    bare(app); app.click('bu_run'); await idle(app); P(app).open('well'); const S = () => P(app).stale();
    type(app, 'bu_phi', '9'); assert.strictEqual(app.el('bu_phi').value, '0.15', 'porosity 9 goes back'); assert.strictEqual(T(app.el('wts_say')), 'Porosity φ must be 0.01 to 0.5.'); assert.ok(typical(app).includes('bu_phi')); assert.strictEqual(S(), false);
    type(app, 'bu_h', ''); assert.strictEqual(app.el('bu_h').value, '50', 'a needed value is not blank'); assert.match(T(app.el('wts_say')), /^Net pay h is needed\. Net pay h must be 1 to 2,000 ft\.$/);
    const mu = app.el('bu_mu'); mu.focus(); mu.value = '3'; user(app, mu, 'input'); assert.strictEqual(S(), true, 'marked while it is typed'); app.key(mu, 'Escape'); app.flush(20); assert.strictEqual(mu.value, '1'); assert.ok(typical(app).includes('bu_mu')); assert.strictEqual(S(), false);
    type(app, 'bu_h', '84'); assert.strictEqual(S(), true); assert.ok(app.findAll('#bu_res .rbox').every((b) => b.classList.contains('wts-old')), 'every result box is marked'); assert.ok(app.findAll('#bu_ans .is-old').length > 5); assert.ok(app.el('bu_run').classList.contains('wts-b--main'));
    type(app, 'bu_h', '50'); assert.strictEqual(S(), false, 'back at 50 ft the results count'); assert.strictEqual(app.findAll('#bu_res .wts-old, #bu_ans .is-old').length, 0);
    app.win.WTS_units.setSystem('metric'); app.flush(60); assert.strictEqual(S(), false); type(app, 'bu_h', '1000'); assert.match(T(app.el('wts_say')), /^Net pay h must be 0\.305 to 609\.6 m\.$/, 'the limits in the unit of the page'); app.win.WTS_units.setSystem('imperial'); app.flush(60); assert.strictEqual(app.el('bu_h').value, '50'); quiet(app, assert);
  } },
  { name: 'BV4 the picked test: its own numbers beside its own plots, only they are made again; arrows and Enter', wp: WP, timeoutMs: 120000, async run(app, assert) {
    await analysed(app); P(app).open('tests'); app.flush(20); const s1 = app.el('bu_s_S1'), skin = app.canvasLog('bu_ch_skin').length, tr = (id) => app.find('#bu_tbl_tests tr[data-test="' + id + '"]'), says = () => T(app.find('#bu_s_S4 .bu-det .rv')) + ' | ' + T(app.find('#bu_s_S4 .bu-note'));
    assert.match(says(), /^B11: interpreted, shut-in 66 h.*S 7\.55/); press(app, tr('B5').children[1]);
    assert.match(says(), /^B5: interpreted, shut-in 30 h, Δq 794\.4 BPD.*Final k 45\.5 md, S 1\.59 ± 0\.2/); assert.match(app.el('bu_ch_ll').getAttribute('aria-label'), /diagnostic of B5/); assert.strictEqual(app.el('bu_test_sel').value, 'B5');
    assert.ok(app.el('bu_s_S1') === s1 && app.canvasLog('bu_ch_skin').length === skin, 'the rest of the page stays as it is'); assert.deepStrictEqual(app.findAll('#bu_tbl_tests [aria-selected="true"]').map((r) => r.getAttribute('data-test')), ['B5']);
    app.key(tr('B5'), 'ArrowDown'); app.flush(20); assert.match(says(), /^B7:/); assert.strictEqual(app.document.activeElement, tr('B7')); app.key(tr('B7'), 'End'); app.flush(20); assert.match(says(), /^B11:/);
    app.key(tr('B11'), 'Enter'); assert.ok(app.el('bu_dlg').hasAttribute('open')); assert.strictEqual(T(app.el('bu_dlg_title')), 'Build-up B11'); app.click('bu_dlg_cancel');
    app.select('bu_rep_detail', 'all'); app.flush(60); press(app, tr('B2').children[1]); const open = app.findAll('#bu_s_S4 .bu-grp').filter((g) => !g.classList.contains('wts-pane-off')); assert.deepStrictEqual(open.map((g) => g.getAttribute('data-grp')), ['B2'], 'all nine are in the report, one on the screen'); assert.strictEqual(app.findAll('#bu_s_S4 .bu-grp').length, 9);
    const seen = app.findAll('#bu_tbl_tests thead th').filter((h) => !h.hasAttribute('data-c') && !h.classList.contains('bu-evc')).map((h) => h.getAttribute('data-short') || T(h)); assert.deepStrictEqual(seen, ['Test', 'Date', 'Hours', 'Δq (BPD)', 'IARF', 'k (md)', 'S', '±', 'Label k/S · test']); quiet(app, assert);
  } },
  { name: 'BV5 an alert limit runs the analysis by itself, once, 600 ms later; not with another change, not after a sign-off', wp: WP, timeoutMs: 180000, async run(app, assert) {
    await analysed(app); const lim = app.el('bu_t_abs'); assert.ok(app.el('bu_s_S5').contains(lim), 'the limits stand beside the trend'); type(app, 'bu_t_abs', '9'); app.flush(400); assert.strictEqual(P(app).isRunning(), false); app.flush(250); assert.strictEqual(P(app).isRunning(), true, 'after 600 ms'); await idle(app);
    assert.match(T(app.el('bu_s_S5')), /threshold 9/); assert.strictEqual(P(app).stale(), false); assert.ok(app.el('bu_t_abs') === lim && app.el('bu_s_S5').contains(lim), 'the same field, never thrown away'); assert.strictEqual(P(app).view(), 'trend');
    type(app, 'bu_h', '60'); type(app, 'bu_t_abs', '5'); app.flush(2000); assert.strictEqual(P(app).isRunning(), false, 'net pay changed too: the user presses Analyse'); type(app, 'bu_h', '50'); type(app, 'bu_t_abs', '9'); app.flush(1000); assert.strictEqual(P(app).stale(), false);
    const rv = P(app).state().review; rv.findings.forEach((f) => { f.decision = { d: 'accept', note: '', who: 'A', at: '' }; }); app.input('bu_so_name', 'A. Tester'); app.check('bu_so_ok', true); app.check('bu_so_ack', true); app.click('bu_so_sign'); app.flush(60); assert.strictEqual(P(app).status(), 'SIGNED', T(app.el('bu_so_status')));
    type(app, 'bu_t_abs', '7'); app.flush(3000); assert.strictEqual(P(app).isRunning(), false, 'what is signed is not worked out again by itself'); assert.strictEqual(P(app).stale(), true); quiet(app, assert);
  } },
  { name: 'BV6 the example over own work and its Undo; own data after an example', wp: WP, timeoutMs: 180000, async run(app, assert) {
    await analysed(app); type(app, 'bu_h', '61'); app.click('bu_run'); await idle(app); const now = () => J([P(app).state().analysis.resultHash, P(app).mem().record.hash, app.el('bu_h').value, app.el('bu_fluid').value, T(app.el('bu_g_status')), ans(app), P(app).stale()]), was = now(), undo = () => { const b = app.findAll('.wts-msg button').filter((x) => T(x) === 'Undo')[0]; assert.ok(b, 'a message with Undo'); app.click(b); app.flush(60); };
    example(app, 'gas'); assert.strictEqual(app.el('bu_fluid').value, 'gas'); assert.strictEqual(P(app).stale(), true); assert.match(T(app.find('.wts-msg')), /Undo brings your data back/); undo(); assert.deepStrictEqual(now(), was, 'before the analysis');
    example(app, 'gas'); app.click('bu_run'); await idle(app); assert.notDeepStrictEqual(now(), was); undo(); for (let i = 0; i < 6; i++) await app.flushAsync(1); assert.deepStrictEqual(now(), was, 'after it: record and results together, in one press');
    // own table over an example
    example(app, 'gas'); type(app, 'bu_phi', '0.21'); app.select('bu_src', 'paste'); app.input('bu_g_paste', 'time,pressure (psia)\n' + Array.from({ length: 40 }, (x, i) => new Date(Date.UTC(2026, 0, 1, i)).toISOString().slice(0, 16) + ',' + (3000 - i)).join('\n')); app.click('bu_g_load'); for (let i = 0; i < 20; i++) await app.flushAsync(1);
    assert.match(T(app.el('bu_g_status')), /Loaded 40 samples/); assert.strictEqual(P(app).mem().allocation, null, 'the rates of the example are gone'); assert.strictEqual(app.el('bu_fluid').value, 'oil'); assert.strictEqual(app.el('bu_h').value, '61', 'the value from before the example'); assert.strictEqual(app.el('bu_phi').value, '0.21', 'typed by the user: stays'); assert.strictEqual(app.el('bu_cmp_on').checked, false, 'the completion data of the examples are out too'); quiet(app, assert);
  } },
  { name: 'BV7 a read that ends in another well lands nowhere; the other well shows nothing of this one', wp: WP, timeoutMs: 120000, async run(app, assert) {
    await analysed(app); let done; const f = { name: 'late.csv', text: () => new Promise((r) => { done = r; }) }, inp = app.el('bu_g_file'); app.select('bu_src', 'file'); Object.defineProperty(inp, 'files', { value: [f], configurable: true }); user(app, inp, 'change'); await app.flushAsync(1);
    const W = app.win.WTS_wells; W.create('Second'); app.flush(60); go(app); assert.deepStrictEqual(ans(app), []); assert.strictEqual(T(app.el('bu_progress')), ''); assert.strictEqual(P(app).view(), 'data'); assert.ok(!app.find('.wts-msg'), 'no message of the old well');
    done('time,pressure\n2026-01-01T00:00,3000\n2026-01-01T01:00,2990\n2026-01-01T02:00,2980'); for (let i = 0; i < 10; i++) await app.flushAsync(1); assert.strictEqual(P(app).mem().record, null, 'nothing arrives'); assert.strictEqual(T(app.el('bu_g_status')), ''); quiet(app, assert);
  } },
  { name: 'BV8 the report: moved fields under their old headings, the settings box, "Inputs changed" in words', wp: WP, timeoutMs: 120000, async run(app, assert) {
    await analysed(app); app.input('bu_eng', 'A. Tester'); app.flush(20); const M = () => J(app.win.collectPageReport(app.el('pgBody'), { charts: false })), sec = (m, t) => m.inputs.filter((s) => s.title === t)[0].items.map((i) => i.label || i.text), m = M();
    assert.deepStrictEqual(m.inputs.map((s) => s.title), ['Data sources', 'Well and fluid', 'Gauge depth & completion (optional)', 'Settings']); assert.strictEqual(sec(m, 'Data sources')[0], 'Engineer'); assert.deepStrictEqual(sec(m, 'Settings'), ['Show advanced settings', 'Test detail in the report', 'Trend and alerts', 'Delta skin alert (skin units)', 'Absolute skin alert (skin units)']);
    P(app).settings(true); app.flush(20); const box = app.el('bu_card_set'); assert.strictEqual(box.getAttribute('role'), 'dialog'); assert.ok(!box.hasAttribute('inert')); assert.notStrictEqual(app.el('bu_adv_box').style.display, 'none', 'all settings are there'); assert.deepStrictEqual(M(), m, 'an open box prints nothing more');
    type(app, 'bu_i_band', '99'); assert.strictEqual(app.el('bu_i_band').value, '10', 'refused like every other field'); app.key('bu_i_band', 'Escape'); app.flush(20); assert.ok(box.hasAttribute('inert'), 'Esc closes it'); app.check('bu_adv', true); app.flush(20); assert.ok(sec(M(), 'Settings').length > 20, 'with the tick they are printed');
    app.check('bu_adv', false); type(app, 'bu_h', '70'); const r = M().results; assert.ok(r[0].items.some((i) => i.text === '⚠ Inputs changed since the last analysis — press Analyse'), 'an old result says so on paper'); quiet(app, assert);
  } },
  { name: 'BV9 what is grey in a menu says why; Cancel; no timer', wp: WP, timeoutMs: 120000, async run(app, assert) {
    go(app); const why = (l) => J(l.filter((r) => r.label).map((r) => r.label + (r.why ? ' — ' + r.why : ''))); assert.deepStrictEqual(why(P(app).menus.send()), ['PRiSM — Press Analyse first']); assert.ok(why(P(app).menus.more()).includes('Add a missed shut-in… — Press Analyse first')); assert.ok(why(P(app).menus.pdf()).every((x) => / — Press Analyse first$/.test(x)));
    press(app, 'bu_run'); assert.match(T(app.el('pgNote')), /Load gauge data first/); assert.strictEqual(P(app).view(), 'data'); example(app); assert.ok(!/Load gauge data first/.test(T(app.el('pgNote'))), 'gone as soon as there is data');
    press(app, 'bu_run'); assert.strictEqual(T(app.el('bu_run')), 'Cancel'); assert.ok(!app.el('bu_progress').hasAttribute('data-brief'), 'the kit would write an old text back'); press(app, 'bu_run'); assert.ok(P(app).isRunning(), 'the second press of a double click does not cancel'); app.click('bu_run'); await idle(app); assert.match(T(app.el('bu_progress')), /Cancelled/); assert.strictEqual(P(app).state().analysis, null); assert.strictEqual(T(app.el('bu_run')), 'Analyse');
    app.click('bu_run'); await idle(app); assert.deepStrictEqual(why(P(app).menus.send()), ['PRiSM']); assert.ok(why(P(app).menus.pdf()).every((x) => !/ — /.test(x))); app.win.PRiSM_setWell({ h: 77 }, { source: 'user' }); app.document.activeElement.blur(); /* a browser takes the focus out of a closed pane */ P(app).menus.take()[0].run(); app.flush(20);
    const rows = app.findAll('.wts-take-r').map((r) => T(r)); assert.ok(rows.some((r) => /^Net pay h50 ft77 ft$/.test(r)), rows.join(' | ')); assert.ok(rows.some((r) => /not known there/.test(r)), 'what PRiSM only assumes is not taken'); app.click(app.find('.wts-take .wts-b--main')); app.flush(60); assert.strictEqual(app.el('bu_h').value, '77'); assert.strictEqual(P(app).view(), 'well'); quiet(app, assert);
  } },
  { name: 'BV11 the same file again, a file that is gone, a read that fails: what is in use stays and is named', wp: WP, timeoutMs: 120000, async run(app, assert) {
    go(app); const inp = app.el('bu_g_file'), row = (h) => h + '\n' + Array.from({ length: 40 }, (x, i) => new Date(Date.UTC(2026, 0, 1, i)).toISOString().slice(0, 16) + ',' + (3000 - i)).join('\n'), tick = async () => { for (let i = 0; i < 20; i++) await app.flushAsync(1); };
    // a file window: it hands a file over only when the field does not hold the same name already, as a browser does
    let next = null; const st = { v: '', f: [] }; Object.defineProperty(inp, 'value', { configurable: true, get: () => st.v, set: (v) => { st.v = v; if (!v) st.f = []; } }); Object.defineProperty(inp, 'files', { configurable: true, get: () => st.f });
    inp.click = () => { if (!next || st.v === next.name) return; st.v = next.name; st.f = [next]; user(app, inp, 'change'); }; const choose = async (name, text) => { next = { name, text: () => (text === null ? Promise.reject(new Error('gone')) : Promise.resolve(text)) }; P(app).menus.gauge()[0].run(); await tick(); };
    await choose('fix.csv', 'time,pressure (psia)\nx,3000\ny,2999'); assert.match(T(app.el('bu_g_status')), /^✗ The gauge data could not be read: [^.]+\.$/, 'one full stop'); await choose('fix.csv', row('time,pressure (psia)')); assert.match(T(app.el('bu_g_status')), /Loaded 40 samples from fix\.csv/, 'the corrected file under the same name is read'); assert.strictEqual(T(app.el('bu_g_name')), 'fix.csv');
    example(app); assert.match(T(app.el('bu_g_status')), /Demo oil/); await choose('fix.csv', row('time,pressure (psia)')); assert.match(T(app.el('bu_g_status')), /Loaded 40 samples from fix\.csv/, 'and after an example'); assert.strictEqual(P(app).mem().record.source, 'csv');
    P(app).menus.gauge()[0].run(); /* the same file: the browser closes the window without a word when nothing is chosen */ st.v = ''; st.f = []; app.select('bu_g_punit', 'psig'); app.click('bu_g_load'); await tick(); assert.match(T(app.el('bu_g_status')), /psig is chosen and was used.*Loaded 40 samples from fix\.csv/, 'Read again has the text');
    const hash = P(app).mem().record.hash, cols = () => app.findAll('#bu_g_map select').map((s) => s.options.length + ':' + s.value).join(), c0 = cols(); await choose('gone.csv', null); assert.match(T(app.el('bu_g_status')), /changed or moved after it was chosen/); assert.strictEqual(T(app.el('bu_g_have')), 'In use: fix.csv, 40 samples');
    app.select('bu_src', 'paste'); app.input('bu_g_paste', 'hello world'); app.click('bu_g_load'); await tick(); assert.match(T(app.el('bu_g_status')), /no numbers were found/); assert.strictEqual(T(app.el('bu_g_have')), 'In use: fix.csv, 40 samples'); assert.strictEqual(P(app).mem().record.hash, hash); assert.strictEqual(cols(), c0, 'the columns of the table in use'); app.input('bu_g_paste', '');
    app.el('bu_a_paste').value = 'date,oil\n' + Array.from({ length: 5 }, (x, i) => '2026-01-0' + (i + 1) + ',800').join('\n'); app.click('bu_a_load'); app.flush(20); assert.match(T(app.el('bu_a_status')), /^✓ Loaded 5 days/); assert.strictEqual(P(app).menus.rates()[2].why, 'The gauge data has no rate column');
    app.select('bu_rate_mode', 'table'); app.flush(20); assert.match(T(app.el('bu_a_status')), /^✗ The gauge data has no rate column/); assert.match(T(app.find('[data-wts-tab="data"]')), /⚠/); app.select('bu_rate_mode', 'daily'); app.flush(20); assert.match(T(app.el('bu_a_status')), /^✓ Loaded 5 days/); quiet(app, assert);
  } },
  { name: 'BV12 own files after an example: six typical values, not three', wp: WP, timeoutMs: 120000, async run(app, assert) {
    go(app); example(app); assert.deepStrictEqual(J(P(app).defaulted()), []); app.select('bu_src', 'paste'); app.input('bu_g_paste', 'time,pressure (psia)\n' + Array.from({ length: 40 }, (x, i) => new Date(Date.UTC(2026, 0, 1, i)).toISOString().slice(0, 16) + ',' + (3000 - i)).join('\n')); app.click('bu_g_load'); for (let i = 0; i < 20; i++) await app.flushAsync(1);
    assert.deepStrictEqual(J(P(app).defaulted()), ['h', 'phi', 'mu', 'B', 'ct', 'rw']); assert.deepStrictEqual(typical(app), Object.keys(DEF)); Object.keys(DEF).forEach((id) => assert.strictEqual(app.el(id).value, DEF[id])); app.input('bu_g_paste', ''); quiet(app, assert);
  } },
  { name: 'BV13 a number with its unit, a workover date, an emptied limit', wp: WP, timeoutMs: 120000, async run(app, assert) {
    await analysed(app); P(app).open('well'); const mu = app.el('bu_mu'); let marked = 0; mu.select = () => { marked++; }; mu.focus(); mu.__again = false; mu.dispatchEvent(new app.win.CustomEvent('wts:entry-enter', { bubbles: true })); app.flush(20); assert.ok(marked >= 1 && mu.__again === true, 'after the box of a typed unit: marked, and the next press marks it again'); mu.blur();
    const wo = app.el('bu_wo'), say = () => T(app.el('wts_say')); type(app, 'bu_wo', '20.04.2026'); assert.strictEqual(wo.value, ''); assert.strictEqual(say(), 'Workover dates: write 2026-04-20, with a comma between dates. Not understood: 20.04.2026.'); assert.strictEqual(P(app).stale(), false);
    type(app, 'bu_wo', '2026-04-20, 2026-02-30'); assert.strictEqual(wo.value, ''); assert.match(say(), /Not understood: 2026-02-30\.$/, 'only the wrong piece is named'); type(app, 'bu_wo', '2026-04-20 ; 2026-03-01'); assert.deepStrictEqual(J(P(app).gather().input.workovers), ['2026-03-01', '2026-04-20']); assert.strictEqual(P(app).stale(), true);
    wo.value = '2026-04-20, soon'; /* as an old project may hold it */ press(app, 'bu_run'); assert.strictEqual(P(app).isRunning(), false, 'never analysed with a part left out'); assert.match(T(app.el('pgNote')), /Not understood: soon/); assert.strictEqual(P(app).view(), 'well'); wo.value = '';
    P(app).open('trend'); type(app, 'bu_t_delta', ''); assert.strictEqual(app.el('bu_t_delta').value, '2'); assert.strictEqual(say(), 'The delta alert limit is needed. The delta alert limit must be 0.5 to 10.'); type(app, 'bu_t_abs', '500'); assert.strictEqual(say(), 'The absolute alert limit must be 0 to 50.'); quiet(app, assert);
  } },
  { name: 'BV14 nothing could be interpreted: the page says why and shows nothing empty', wp: WP, timeoutMs: 180000, async run(app, assert) {
    await analysed(app); P(app).open('data'); const st = P(app).state(), a = st.analysis; a.events.forEach((e) => { e.status = 'not_confirmed'; }); a.tests = app.toWin([]); a.trend = app.toWin({}); st.review = null; app.win.calcBuildup(); app.flush(60); P(app).open('tests'); app.flush(20);
    assert.match(T(app.el('bu_none_t')), /^⚠ 11 shut-ins were found, none could be interpreted: not confirmed by the rates\./); assert.match(T(app.el('bu_none_d')), /none could be interpreted/); assert.strictEqual(app.find('#bu_f_S3 .wts-fold-b').getAttribute('aria-expanded'), 'true', 'the events are open');
    assert.ok(app.findAll('#bu_s_S4 .bu-grp, #bu_s_S5 .bu-tl').every((g) => g.classList.contains('wts-pane-off')), 'no empty plot on the screen'); assert.ok(app.findAll('#bu_s_S4 canvas').length >= 2, 'they stay in the page for the report'); const tab = (id) => T(app.find('[data-wts-tab="' + id + '"]')); assert.match(tab('tests'), /^⚠/); assert.match(tab('trend'), /^⚠/); assert.ok(!/✓/.test(tab('report')));
    assert.strictEqual(app.el('bu_open_prism').disabled, true); assert.strictEqual(P(app).menus.send()[0].why, 'No build-up could be interpreted'); st.analysis = null; app.win.calcBuildup(); app.flush(20); assert.strictEqual(T(app.el('bu_none_t')), ''); quiet(app, assert);
  } },
  { name: 'BV15 a test taken out and a model set by hand, in words; the report has what it had', wp: WP, timeoutMs: 180000, async run(app, assert) {
    await analysed(app); P(app).open('tests'); const act = async (t, k) => { app.click(app.find('#bu_tbl_tests [data-act="menu"][data-test="' + t + '"]')); app.select('bu_dlg_act', k); app.input('bu_dlg_reason', 'valve moved early'); app.input('bu_dlg_who', 'A. Tester'); app.click('bu_dlg_ok'); app.flush(20); }; await act('B11', 'exclude'); await act('B8', 'model'); app.click('bu_run'); await idle(app);
    const tr = (id) => app.find('#bu_tbl_tests tr[data-test="' + id + '"]'), say = (id) => [...tr(id).children].map((c) => c.getAttribute('data-say')).filter(Boolean); assert.ok(tr('B11').classList.contains('bu-out')); assert.deepStrictEqual(say('B11'), ['excluded', 'excluded', 'excluded'], 'date (phone), label, action'); assert.deepStrictEqual(say('B8'), ['model set']); assert.deepStrictEqual(say('B9'), []); assert.ok(!tr('B8').classList.contains('bu-out'));
    assert.strictEqual(T(app.el('bu_progress')), '8 build-ups, 1 excluded'); assert.ok(app.el('bu_s_S4').classList.contains('c-ov')); const tb = JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false })); assert.ok(/medium · medium/.test(tb) && /"O1"/.test(tb) && !/model set/.test(tb), 'printed as before'); quiet(app, assert);
  } },
  { name: 'BV16 rates first, one message; words of a closed tab; the line after a stopped check', wp: WP, timeoutMs: 180000, async run(app, assert) {
    go(app); app.select('bu_src', 'paste'); app.input('bu_g_paste', 'time,pressure (psia)\n' + Array.from({ length: 40 }, (x, i) => new Date(Date.UTC(2026, 0, 1, i)).toISOString().slice(0, 16) + ',' + (3000 - i)).join('\n')); app.click('bu_g_load'); for (let i = 0; i < 20; i++) await app.flushAsync(1); press(app, 'bu_run');
    assert.match(T(app.el('pgNote')), /^Load the rates first: a daily allocation, or gauge data with a rate column\./); assert.strictEqual(P(app).view(), 'data'); assert.strictEqual(T(app.el('bu_run')), 'Analyse', 'no question about typical values yet'); assert.match(T(app.find('[data-wts-tab="data"]')), /✗.*Rates are missing/); assert.strictEqual(app.document.activeElement.id, 'bu_a_imp'); assert.strictEqual(T(app.el('bu_progress')), ''); app.input('bu_g_paste', '');
    await analysed(app); P(app).open('trend'); app.win.navigator.clipboard = { writeText: () => Promise.resolve() }; P(app).menus.pdf()[0].run(); await app.flushAsync(5); assert.match(T(app.find('.wts-msg')), /^(Copied|Clipboard not available)/, 'said on the open tab'); assert.match(T(app.el('bu_ai_status')), /^✓ /);
    app.click('bu_val_run'); assert.ok(P(app).isRunning()); assert.match(T(app.el('bu_progress')), /^Checking… \d+ %$/); app.click('bu_run'); await idle(app); assert.strictEqual(T(app.el('bu_progress')), '9 build-ups'); assert.match(T(app.find('.wts-msg')), /Check cancelled/); quiet(app, assert);
  } },
  { name: 'BV17 one list of findings, the tags of an answer, the mark after the sign-off, settings in the search box', wp: WP, timeoutMs: 180000, async run(app, assert) {
    await analysed(app); P(app).open('review'); const L = app.findAll('#bu_tbl_review .bu-fl button'); assert.strictEqual(L.length, 5, 'every finding once'); assert.match(T(L[0]), /^Confirmed delta alert at B9/); const kv = app.findAll('#bu_s_S9 .rrow'); assert.strictEqual(kv.length, 5, 'printed as rows'); assert.ok(kv.every((r) => r.closest('.wts-vh')), 'not a second list on the screen');
    const cell = JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false })); assert.ok(cell.indexOf('"Stimulation-candidate review"') > 0, 'the cell prints its title only'); app.click(L[1]); app.flush(20); assert.strictEqual(T(app.el('bu_dlg_title')), 'Review findings F2'); app.click('bu_dlg_cancel');
    app.input('bu_qa_q', 'what if h is 20 % higher?'); app.click('bu_qa_go'); app.flush(20); const ev = app.find('#bu_qa_out .bu-ev'); assert.ok(ev && /^\[U2/.test(T(ev)), 'the tags stand in the part that "Show evidence" opens'); assert.ok(P(app).menus.more().some((r) => r.label === 'Show evidence'));
    app.input('bu_so_name', 'A. Tester'); app.check('bu_so_ok', true); app.check('bu_so_ack', true); app.click('bu_so_sign'); app.flush(60); assert.match(T(app.find('[data-wts-tab="review"]')), /^✓/); assert.strictEqual(T(app.find('[data-wts-tab="review"] .wts-n')), '5');
    const box = app.el('bu_adv_box'); assert.notStrictEqual(box.style.display, 'none', 'closed with its card, not hidden by itself: the search box finds the fields'); assert.ok(box.classList.contains('rp-skip'), 'and nothing of it is printed without the tick'); app.win.WTS_panes.reveal(app.el('bu_i_L'), { focus: true }); app.flush(20); assert.ok(app.el('bu_card_set').classList.contains('is-open')); assert.strictEqual(app.document.activeElement.id, 'bu_i_L'); P(app).settings(false); quiet(app, assert);
  } },
  { name: 'BV10 plots: round steps, whole skin numbers, the legend above the plot, the picture for the report', wp: WP, timeoutMs: 120000, async run(app, assert) {
    const L = app.win.WTS_buildup.plot, tk = (a, b, n, w) => J(L.ticks(a, b, n, w)); assert.deepStrictEqual(tk(-3.5, 119, 7), { v: [0, 20, 40, 60, 80, 100], dec: 0 }); assert.deepStrictEqual(tk(0.4, 8.1, 9, true), { v: [1, 2, 3, 4, 5, 6, 7, 8], dec: 0 }); assert.deepStrictEqual(tk(0.4, 1.9, 6, true), { v: [1], dec: 0 }); assert.deepStrictEqual(tk(4201, 4204, 5), { v: [4201, 4202, 4203, 4204], dec: 0 }); assert.deepStrictEqual(tk(0, 0.6, 5), { v: [0, 0.2, 0.4, 0.6].map((x, i) => i * 0.2), dec: 1 });
    await analysed(app); const t = app.canvasLog('bu_ch_skin', 'fillText'), y = (s) => t.filter((e) => e[0] === s)[0][2], x = t.filter((e) => /^\d+$/.test(e[0]) && e[2] > 120 && +e[0] % 20 === 0).map((e) => e[0]); assert.ok(y('Skin S') < 32 && y('Baseline') < 60, 'names above the plot'); assert.deepStrictEqual(x.slice(0, 6), ['0', '20', '40', '60', '80', '100']);
    const cv = app.el('bu_ch_skin'); assert.strictEqual(typeof cv.__h2oilSnapshot, 'function'); const v = cv.__buView; assert.ok(v && v.s === 1 && cv.width === v.w && cv.height === v.h, 'drawn in the size of its box'); assert.match(String(cv.__h2oilSnapshot()), /^data:image\/png/, 'the report gets a picture of its own'); assert.ok(cv.width === v.w && cv.__buView === v, 'the one on the screen stays'); quiet(app, assert);
  } },
  { name: 'BV18 an alert that was not judged says so: trend off, no counted build-up; judged ones as before', wp: WP, timeoutMs: 180000, async run(app, assert) {
    const RV = app.win.WTS_buildup.review, lines = () => { const st = P(app).state(), m = RV.report(st.analysis, st.review, [], null, P(app).fmt), b = [].concat(...J(m.sections).filter((s) => s.id === 'S1' || s.id === 'S5').map((s) => s.blocks)); return { v: b.filter((x) => x.kind === 'verdict' && /skin alert/.test(x.template)).map((x) => x.template.slice(0, 1) + ' ' + x.template), n: b.filter((x) => x.kind === 'notes').map((x) => x.template).join(' | ') }; };
    await analysed(app); const a = P(app).state().analysis; assert.strictEqual(RV.notJudged(a), '', 'the example is judged'); let r = lines(); assert.strictEqual(r.v.length, 4); assert.ok(!r.v.some((x) => /not judged/.test(x)), r.v.join(' / '));
    // the trend switched off
    app.select('bu_t_enabled', 'off'); app.flush(700); if (P(app).isRunning()) await idle(app); else { app.click('bu_run'); await idle(app); } r = lines();
    assert.deepStrictEqual(r.v.map((x) => x.slice(0, 1)), ['⚠', '⚠', '⚠', '⚠']); r.v.forEach((x) => assert.match(x, /not judged, the trend and alerts are switched off\.$/)); assert.match(r.n, /the change is not judged/); assert.ok(!/near the baseline/.test(r.n), r.n);
    P(app).show ? P(app).show('trend') : 0; app.flush(50); assert.ok(!/✓ (Delta|Absolute) skin alert/.test(T(app.el('bu_root'))), 'no green tick on the page');
    // the words for the other two reasons, from the numbers of the engine
    const t = (o) => RV.notJudged(app.toWin(Object.assign({}, J(P(app).state().analysis), { trend: Object.assign({}, J(P(app).state().analysis.trend), o) })));
    assert.match(t({ enabled: false, disabledReason: 'No test is labelled medium or high, so there is no trend.' }), /^no build-up has a medium or high k\/S label$/); assert.match(t({ enabled: true, disabledReason: null, baseline: { S: null } }), /since the latest workover counts yet$/); assert.strictEqual(t({ enabled: true, disabledReason: null }), '');
    quiet(app, assert);
  } },
  { name: 'BV20 a test picked while the page is still being drawn leaves no plot empty', wp: WP, timeoutMs: 120000, async run(app, assert) {
    await analysed(app); const ids = ['bu_ch_skin', 'bu_ch_k', 'bu_ch_pi', 'bu_ch_ov', 'bu_ch_rate', 'bu_ch_ll', 'bu_ch_sl'], ink = () => ids.filter((id) => !(app.el(id) && app.el(id)._log && app.el(id)._log.length > 20));
    assert.deepStrictEqual(ink(), [], 'all drawn after the analysis');
    app.win.calcBuildup(); const cv = app.el('bu_ch_skin'); assert.ok(!cv._log || cv._log.length < 5, 'new, not drawn yet'); const ts = P(app).state().analysis.tests.filter((x) => x.status === 'interpreted'); app.el('bu_test_sel').value = ts[1].id; user(app, app.el('bu_test_sel'), 'change');
    for (let k = 0; k < 40; k++) await app.flushAsync(20);
    assert.strictEqual(app.el('bu_ch_skin'), cv, 'the trend was not made new by the pick'); assert.deepStrictEqual(ink(), [], 'every plot is drawn');
    quiet(app, assert);
  } },
  { name: 'BV19 the tick for condensed water reaches the rates: 7.4 Mscf per bbl in the wet-gas rate, nothing for a dry gas', wp: WP, timeoutMs: 120000, async run(app, assert) {
    go(app); example(app, 'gas'); assert.ok(!('wcond' in J(P(app).gather().input.well.gas)), 'no tick: the inputs, and so their hash, are those of before'); app.check('bu_a_wcond', true); const inp = P(app).gather().input; assert.strictEqual(inp.well.gas.wcond, true);
    const D = app.win.WTS_buildup.data, rate = (cond, wcond) => { const rows = J(inp.allocation.rows).slice(0, 5).map((r) => Object.assign(r, { oil: cond, water: 20 })), r = D.rates(inp.record, app.toWin([]), app.toWin(rows), app.toWin({ fluid: 'gas', gas: { sg: 0.7, T_F: 200, apiCond: 50, Mo: 138, wcond } })); assert.ok(r.ok !== false, JSON.stringify(r.errors)); return [r.phaseBasis.used, r.steps[0].q]; };
    const rich = rate(1000, false), wet = rate(1000, true), dry = rate(0, true); assert.strictEqual(rich[0], 'gasEq'); assert.ok(Math.abs(wet[1] - rich[1] - 7.4 * 20) < 0.5, rich[1] + ' -> ' + wet[1]); assert.deepStrictEqual(dry, rate(0, false));
    quiet(app, assert);
  } },
];
