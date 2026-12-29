// Release 6.6, lane T2: Well Kill, Casing & Tubing, Integrity, Bottoms Up, Cement & Fluids, Chemical & Dosage in the form of 6.6 (docs/UI-PLAN.md 5.3, 5.6).
//   WP1 every field of the six pages has its place, the tabs are those of the chapter, no id stands twice
//   WP2 the pages that calculate by themselves have their result on opening and after one entry, with numbers worked out by hand
//   WP3 a value that cannot be is refused with its limits, the one before comes back
//   WP4 Chemical & Dosage: a dosage changed in the table changes rate, report table and saved page; a product comes back with Undo
//   WP5 Bottoms Up: Circulate and Trip show their numbers without the tick, the tick alone puts them into the report; "+ Add" brings the next line; volume for Quick time
//   WP6 Cement & Fluids: the lines of a fit are printed under the heading of its fields
//   WP7 Integrity: each tab shows its own results only; "Every depth" is a view, not a change of the report; an emptied design factor shows its default
//   WP8 Well Kill: an empty Dynamic kill tab says what it is for; driving values on all five tabs
//   WP9 Integrity, Test string: the list of steps for the annulus temperatures follows the table of the steps
'use strict';
const F52 = require('./_v5x-52-shapes.js'), { type, saved } = require('./_ui63-frame.js');
const go = (app, r) => { app.hook.nav('home'); app.flush(10); app.hook.nav(r); app.flush(300); return app.win.WTS_pageKit.get(r); };
const near = (assert, a, b, t, m) => assert.ok(Math.abs(a - b) <= t, m + ': ' + a + ' against ' + b);
const row = (app, box, label) => { const r = app.findAll('#' + box + ' .rrow').find((x) => x.querySelector('.rl').textContent.trim() === label); if (!r) throw new Error('no row ' + label); return parseFloat(r.querySelector('.rv').textContent.replace(/,/g, '')); };
const model = (app) => app.win.collectPageReport(app.el('pgBody'), { charts: false });
const enter = (app, id, v) => { type(app, app.el(id), v); app.el(id).dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(50); };
const note = (app) => app.findAll('#pgBody [class*=note], body [class*=note]').map((e) => e.textContent).join(' | ');
const closed = (e) => !!(e && e.closest('.wts-pane-off'));
const TABS = { wellkill: 'sheet pump dynamic gradient brines', bottomsup: 'quick circ trip', complfluids: 'cement brine rheo', integrity: '1 2 3 4 5 6' };
function well(app) { app.storage.setItem('wts_wellperf_model', JSON.stringify(F52.FIXTURE_RECORD)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F52.FIXTURE_SCALARS })); }

module.exports = [
  { name: 'WP1 every field has its place, the tabs of the chapter, no id twice', wp: 'V66T2', run(app, assert) {
    well(app);
    ['wellkill', 'casing', 'integrity', 'bottomsup', 'complfluids', 'chem'].forEach((r) => {
      const F = go(app, r); if (r !== 'integrity') assert.ok(F && F.lost.length === 0, r + ': ' + (F && Array.from(F.lost).join(' ')));
      const l = app.win.WTS_panes.list().find((x) => x.key === r); assert.strictEqual(l ? Array.from(l.ids).join(' ') : '', TABS[r] || '', r + ' tabs');
      const ids = app.findAll('#pgBody [id]').map((e) => e.id), two = ids.filter((x, i) => ids.indexOf(x) !== i); assert.deepStrictEqual(two, [], r + ' ids twice');
    }); assert.strictEqual(app.consoleErrors().length, 0, app.consoleErrors().join(' | '));
  } },
  { name: 'WP2 results without a press, by hand: bottoms-up time, annulus, slurry, blend, chloride', wp: 'V66T2', run(app, assert) {
    go(app, 'bottomsup'); near(assert, row(app, 'bu_res', 'Bottoms Up Time'), 7.2, 1e-9, '25 bbl at 5,000 BPD'); enter(app, 'bu_q', '10000'); near(assert, row(app, 'bu_res', 'Bottoms Up Time'), 3.6, 1e-9, 'twice the rate, half the time');
    go(app, 'casing'); const A = () => app.findAll('#ct_res .rrow').map((x) => x.textContent).join(' '); assert.ok(/Total Annular Volume105\.55 bbls/.test(A()), A()); app.select('ct_tub', String(+app.el('ct_tub').value + 5)); app.flush(50); assert.ok(!/Total Annular Volume105\.55 bbls/.test(A()), 'another tubing, another annulus at once');
    go(app, 'complfluids'); near(assert, row(app, 'cmf_cres', 'Total slurry'), ((8.5 ** 2 - 49) / 1029.4 * 2000) * 1.2 + 6.276 ** 2 / 1029.4 * 80, 0.05, 'slurry'); near(assert, row(app, 'cmf_bres', 'Blend density'), 12.9, 1e-9, 'half 14.2, half 11.6');
    go(app, 'chem'); near(assert, row(app, 'cl_res', 'Chlorides (ppm Cl⁻)'), 29.3 * 0.1 * 35450, 1, 'chlorides'); enter(app, 'cl_d', '10'); near(assert, row(app, 'cl_res', 'Chlorides (ppm Cl⁻)'), 2.93 * 3545, 1, 'ten times the sample');
  } },
  { name: 'WP3 a value that cannot be is refused with its limits, the one before comes back', wp: 'V66T2', run(app, assert) {
    [['bottomsup', 'bu_vol', '-3', '25', /Tubing volume.*0 bbl/], ['casing', 'ct_cl', '-5', '10000', /Casing length.*0 ft or more/], ['complfluids', 'cmf_sgc', '9', '3.14', /Cement specific gravity goes from 2 to 4/], ['chem', 'cl_d', '0', '1', /Sample volume has to be above 0/], ['wellkill', 'wk_fg', '40', null, /Fracture gradient at the perforations goes from 6 to 25 ppg/]].forEach(([r, id, bad, was, say]) => {
      go(app, r); const v = was || app.el(id).value; enter(app, id, bad); assert.strictEqual(app.el(id).value, v, r + ' ' + id); assert.ok(say.test(app.win.document.body.textContent), r + ': says ' + say);
    });
  } },
  { name: 'WP4 Chemical & Dosage: a dosage in the table, a product removed and brought back, saved with the page', wp: 'V66T2', run(app, assert) {
    const F = go(app, 'chem'), q = (i, k) => app.find('#ch_edit [data-i="' + i + '"][data-k="' + k + '"]'), rate = (i) => parseFloat(app.findAll('#ch_edit tbody tr')[i].cells[2].textContent), tbl = () => Array.from(Array.from(model(app).inputs).find((s) => s.title === 'Chemical Injection Rate').items).find((i) => i.type === 'table');
    assert.ok(F); near(assert, rate(1), 12000 * 10 * 158987 / 1e6 / 1440, 0.005, 'demulsifier'); const e = q(1, 'ppm'); e.focus(); e.value = '25'; e.dispatchEvent(new app.win.Event('change', { bubbles: true })); app.flush(50);
    assert.strictEqual(q(1, 'ppm'), e, 'the field stays, so Tab goes on from it'); near(assert, rate(1), 33.12, 0.005, 'new rate'); assert.strictEqual(tbl().rows[1][2].t, '33.12', 'the report has it'); assert.deepStrictEqual(Array.from(tbl().head), ['Product', 'Dosage (ppm)', 'Rate (cc/min)', ''], 'columns as before');
    e.value = '-2'; e.dispatchEvent(new app.win.Event('change', { bubbles: true })); assert.strictEqual(e.value, '25', 'refused');
    enter(app, 'ch_q', '6000'); near(assert, rate(1), 16.56, 0.005, 'half the flow'); app.win.removeChem(0); app.flush(20); assert.strictEqual(app.findAll('#ch_edit tbody tr').length, 2); assert.strictEqual(q(0, 'prod').value, 'Demulsifier');
    const undo = app.findAll('button').find((b) => b.textContent.trim() === 'Undo'); assert.ok(undo, 'Undo offered'); app.click(undo); app.flush(20); assert.deepStrictEqual(app.findAll('#ch_edit [data-k=prod]').map((x) => x.value), ['Antifoam', 'Demulsifier', 'Scale Inhibitor']);
    app.flush(1000); go(app, 'chem'); assert.strictEqual(q(1, 'ppm').value, '25', 'comes back with the page'); assert.strictEqual(app.findAll('#ch_tbl tr').length, 4, 'and stands in the table of the report');
  } },
  { name: 'WP5 Bottoms Up: numbers without the tick, the tick for the report, + Add, the volume for Quick time', wp: 'V66T2', run(app, assert) {
    const F = go(app, 'bottomsup'), n = () => JSON.stringify(model(app)); assert.ok(closed(app.el('circ_root')) && !closed(app.el('bu_q'))); F.tab('circ'); app.flush(20);
    const c = app.win.WTS_state.hydraulics.circulate; assert.ok(c && c.ok && !closed(app.el('circ_q')) && closed(app.el('bu_q')) && /Pump pressure/.test(app.el('circ_res').textContent)); near(assert, c.bottomsUp.string_bbl, 2.992 ** 2 / 1029.4 * 10000, 1e-9, 'string volume'); assert.ok(!/Pump pressure/.test(n()), 'not ticked: not in the report');
    const line = (k) => app.find('[data-circ-row="' + k + '"]'); assert.ok(line('s2').classList.contains('wts-pane-off')); app.click(app.find('[data-circ-add="s"]')); assert.ok(!line('s2').classList.contains('wts-pane-off') && line('s3').classList.contains('wts-pane-off'), 'one line more');
    F.tab('trip'); app.flush(20); assert.ok(/Surge EMW/.test(app.el('circ_sres').textContent) && closed(app.el('circ_res')) && app.el('circ_t1').style.display === 'none'); app.check('circ_on', true); app.flush(20); assert.ok(/Pump pressure/.test(n()) && /Surge EMW/.test(n()), 'ticked: both in the report');
    app.click('circ_usevol'); app.flush(20); assert.strictEqual(app.el('bu_vol').value, '86.96'); near(assert, row(app, 'bu_res', 'Bottoms Up Time'), 86.96 / 5000 * 1440, 0.005, 'Quick time counts with it');
    F.tab('circ'); enter(app, 'circ_rho', '-1'); assert.strictEqual(app.el('circ_rho').value, '10', 'refused');
  } },
  { name: 'WP6 Cement & Fluids: the lines of a fit are printed under the heading of its fields', wp: 'V66T2', run(app, assert) {
    const F = go(app, 'complfluids'); F.tab('rheo'); app.flush(20); app.check('cmf_rh_on', true); app.change('cmf_rh_r3', ''); app.flush(20);
    const m = model(app), s = Array.from(m.inputs).find((x) => /^Fluid Rheology/.test(x.title)), c = Array.from(m.inputs).find((x) => x.title === 'Cement Slurry'); assert.ok(s && Array.from(s.items).some((i) => i.type === 'note' && /Herschel-Bulkley/.test(i.text)), 'under Fluid Rheology'); assert.ok(!Array.from(c.items).some((i) => i.type === 'note'), 'nothing of it under the cement'); assert.strictEqual(Array.from(s.items).filter((i) => i.kind === 'input').length, 7);
  } },
  { name: 'WP7 Integrity: each tab its own results, Every depth is a view, a design factor shows its default again', wp: 'V66T2', run(app, assert) {
    well(app); go(app, 'integrity'); const box = (t) => app.findAll('#ig_res .rbox').find((b) => b.querySelector('.rbox-title').textContent.replace(/Every depth$/, '') === t), vis = (t) => !closed(box(t)), rep = () => JSON.stringify([model(app).results]);
    const T = { 1: 'Pipe ratings', 2: 'Load cases — casing', 3: 'Triaxial check', 6: 'Integrity summary' }; Object.keys(T).forEach((n) => { app.click('ig_tab_' + n); app.flush(20); Object.keys(T).forEach((k) => assert.strictEqual(vis(T[k]), k === n, 'tab ' + n + ', ' + T[k])); });
    app.click('ig_tab_2'); const a = rep(), t = box(T[2]).querySelector('.ig-every'), b = box(T[2]).querySelector('[data-act=every]'); assert.ok(t.classList.contains('wts-pane-off')); app.click(b); app.flush(20); assert.ok(!t.classList.contains('wts-pane-off') && rep() === a, 'the report does not change');
    app.change('ig_df_burst', '1.2'); app.flush(50); assert.strictEqual(app.win.WTS_wp_model.read().integrity.df.burst, 1.2); app.change('ig_df_burst', ''); app.flush(50); assert.strictEqual(app.el('ig_df_burst').value, '1.1', 'the default stands there again');
  } },
  { name: 'WP8 Well Kill: an empty Dynamic kill tab says what it is for; driving values on every tab', wp: 'V66T2', run(app, assert) {
    const F = go(app, 'wellkill'), w = app.el('wk_dk_what'); F.tab('dynamic'); app.flush(20); assert.ok(!closed(w) && w.style.display !== 'none' && /cannot be shut in/.test(w.textContent) && /screening/.test(w.textContent)); assert.ok(!/cannot be shut in/.test(JSON.stringify(model(app))), 'not in the report');
    ['sheet', 'pump', 'dynamic', 'gradient', 'brines'].forEach((t) => { F.tab(t); app.flush(10); ['wk_pres', 'wk_kwo', 'wk_spm'].forEach((id) => assert.ok(!closed(app.el(id)), id + ' on ' + t)); assert.ok(app.findAll('.wts-ans button, .wts-ans > *').length >= 6, 'answers on ' + t); });
    F.tab('dynamic'); app.check('wk_dk_on', true); app.flush(50); assert.strictEqual(w.style.display, 'none');
  } },
  { name: 'WP9 Integrity: the list "Step" of the annulus temperatures follows the table of the steps', wp: 'V66T2', run(app, assert) {
    well(app); go(app, 'integrity'); app.click('ig_tab_4'); app.flush(20);
    const act = (a) => { app.click(app.find('#ig_tsf_steps_card [data-act=' + a + ']')); app.flush(50); }, ids = () => app.findAll('#ig_tsf_annstep option').map((o) => o.value), rows = () => app.findAll('#ig_tsf_steps tbody input[id$="_id"]').map((e) => e.value);
    act('tsf-defaults'); const two = rows(); assert.ok(two.length >= 2, 'the two standard steps'); assert.deepStrictEqual(ids(), two);
    act('tsf-add'); assert.strictEqual(rows().length, two.length + 1); assert.deepStrictEqual(ids(), rows(), 'a new step stands in the list at once');
    app.change('ig_tsf_s' + two.length + '_id', 'flow'); app.flush(50); assert.ok(ids().includes('flow'), 'a new name too');
    app.select('ig_tsf_s' + two.length + '_kind', 'flow'); app.change('ig_tsf_s' + two.length + '_thp_psig', '300'); app.change('ig_tsf_s' + two.length + '_q', '1000'); app.flush(50);
    const used = app.findAll('#ig_res .rrow').filter((r) => r.querySelector('.rl').textContent.trim() === 'Step')[0].querySelector('.rv').textContent.trim(); assert.ok(/^flow/.test(used), used); assert.strictEqual(app.el('ig_tsf_annstep').value, 'flow', 'the list names the step the result is worked out for');
  } },
];
