// Release 6.6, repairs of the user test, group R3: Casing & Tubing Integrity, Well Kill & Bullhead, Bottoms Up Time and the way out of the Well Schematic Builder.
// One test per finding; the name begins with its id. The numbers beside the page are worked out here, never with the function under test.
'use strict';
const F52 = require('./_v5x-52-shapes.js'), { type } = require('./_ui63-frame.js'), UI = require('./_schem-ui.js');
const WP = 'V66R3', J = (o) => JSON.parse(JSON.stringify(o));
const text = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const go = (app, r) => { app.hook.nav('home'); app.flush(20); app.hook.nav(r); app.flush(400); };
const enter = (app, id, v) => {
  const e = app.el(id); if (!e) throw new Error('no field ' + id);
  if (e.type === 'checkbox') { e.checked = !!v; e.dispatchEvent(new app.win.Event('input', { bubbles: true })); } else if (e.tagName === 'SELECT') e.value = String(v); else type(app, e, v);
  e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(80);
};
const all = (app, o) => Object.keys(o).forEach((k) => enter(app, k, o[k]));
const press = (app, q, n) => { const b = app.findAll(q)[n || 0]; if (!b) throw new Error('no button ' + q); app.click(b); app.flush(80); };
const tiles = (app) => app.findAll('#pgBody .wts-ans > *');
const tile = (app, n) => { const t = tiles(app).filter((x) => text(x).indexOf(n) === 0)[0]; if (!t) throw new Error('no tile ' + n + ': ' + tiles(app).map(text).join(' | ')); return { t: text(t), st: (t.className.match(/is-(ok|warn|bad)/) || [])[1] || '', title: t.title }; };
const tab = (app, n) => { const t = app.findAll('#pgBody .wts-tabs [role=tab]').filter((x) => text(x).indexOf(n) !== -1)[0]; if (!t) throw new Error('no tab ' + n); return t; };
const mark = (app, n) => (text(tab(app, n)).match(/^[⚠✗]/) || [''])[0];
const open = (app, n) => { app.click(tab(app, n)); app.flush(200); };
const row = (app, l) => { const r = app.findAll('#pgBody .rrow').filter((x) => text(x.querySelector('.rl')).indexOf(l) === 0)[0]; return r ? text(r.querySelector('.rv')) : null; };
const lines = (app, q) => app.findAll((q || '#pgBody') + ' *').map(text).filter((x) => /^[✓⚠✗]/.test(x) && x.length < 420);
const says = (assert, app, re, q) => { const l = lines(app, q); assert.ok(l.some((x) => re.test(x)), re + ' | ' + l.slice(0, 40).join(' | ')); };
const silent = (assert, app, re, q) => { const l = lines(app, q).filter((x) => re.test(x)); assert.ok(!l.length, l.join(' | ')); };
const metric = (app) => { app.win.WTS_units.setSystem('metric'); app.flush(500); };
const near = (assert, a, b, tol, why) => assert.ok(Math.abs(a - b) <= tol, why + ': ' + a + ' against ' + b);
const num = (s) => parseFloat((String(s).match(/-?[\d,]+(\.\d+)?/) || ['x'])[0].replace(/,/g, ''));
// a well with ratings for both strings; more(record) changes it before the page opens
const well = (app, more) => {
  const r = J(F52.FIXTURE_RECORD); r.integrity.ratings[1].collapse_psi = 5410; if (more) more(r);
  app.storage.setItem('wts_wellperf_model', JSON.stringify(r)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F52.FIXTURE_SCALARS })); go(app, 'integrity');
};
const model = (app) => J(app.win.WTS_wp_model.read());
// an example drawing in the store, and the menus
const draw = (app, k, f) => { const L = app.win.WTS_schem_lib; let M = J(L.SAMPLES[k].build()); if (f) M = f(M) || M; app.win.WTS_schem.store.write(app.toWin(M)); return M; };
const menu = (app, r, id) => Array.from(app.win.WTS_takeFrom.menu(r)).filter((x) => x.id === id)[0];
const take = (app, r, id) => { const m = menu(app, r, id); if (!m || m.why) throw new Error(id + ': ' + (m && m.why)); m.run(); app.flush(500); if (app.el('wk_take_yes')) { app.click('wk_take_yes'); app.flush(300); } };
const schem = (app, k) => { app.hook.nav('schematic'); app.flush(300); app.win.WTS_schem_page.load(app.win.WTS_schem_lib.SAMPLES[k].build(), 'test'); app.flush(20); app.win.WTS_schem_page.api().open('well', { sec: 'wp' }); app.flush(10); };
const send = (app) => { [1, 2].forEach(() => { app.win.WTS_schem_page.api().open('well', { sec: 'wp' }); const b = Array.from(UI.dlg(app).querySelectorAll('[data-act="wpout"]'))[0]; if (!b || b.disabled) throw new Error('sending is not offered: ' + text(UI.dlg(app)).slice(0, 600)); app.click(b); app.flush(20); }); };

module.exports = [
  { name: 'w1 one verdict for the annulus: tile, tab, table and closing line of the Summary all carry the mark of the annulus tab', wp: WP, run(app, assert) {
    well(app); press(app, '#pgBody [data-act="apb-add"]'); enter(app, 'ig_apb_v_0', 41);
    says(assert, app, /^⚠ Annulus A: the build-up .* is within the allowable .*Check the warnings/); assert.strictEqual(tile(app, 'Annulus A').st, 'warn'); assert.strictEqual(mark(app, 'Annulus pressure'), '⚠');
    assert.match(row(app, 'Annulus pressure build-up'), / ⚠$/); says(assert, app, /^⚠ Every check that was worked out holds; Annulus A only with warnings, read them on Annulus pressure/); silent(assert, app, /^✓ every load case is within/);
    assert.strictEqual(J(app.win.WTS_state.integrity).verdict, 'warn');
  } },
  { name: 'w2 a string without a grade keeps Burst and Triaxial open: the tiles say which string is not checked and are not green', wp: WP, run(app, assert) {
    well(app); assert.strictEqual(tile(app, 'Burst SF').st, 'ok'); const was = num(tile(app, 'Triaxial SF').t.replace('Triaxial SF', ''));
    well(app, (r) => { r.integrity.ratings[0] = { str: 0, grade: null, Yp_psi: null, burst_psi: null, collapse_psi: null, source: 'barlow' }; });
    ['Burst SF', 'Triaxial SF'].forEach((n) => { const t = tile(app, n); assert.strictEqual(t.st, 'warn', n); assert.match(t.t, /String 1 not checked/); assert.match(t.title, /type its grade or rating on Well & pipe/); }); assert.ok(was > 1);
  } },
  { name: 'w3 a ticked load case without a pressure: a line on Load cases, a mark, no green tile, and the Inputs row names only what ran', wp: WP, run(app, assert) {
    well(app, (r) => { delete r.integrity.loads.pTest_psig; delete r.integrity.loads.pInj_psig; });
    says(assert, app, /^⚠ Annulus pressure test: not checked, type the annulus test pressure or take off its tick\.$/); says(assert, app, /^⚠ Injection: not checked, type the injection pressure or take off its tick\.$/);
    ['Governing', 'Burst SF', 'Triaxial SF'].forEach((n) => assert.strictEqual(tile(app, n).st, 'warn', n)); assert.strictEqual(mark(app, 'Load cases'), '⚠'); assert.strictEqual(app.el('ig_ld_pinj').placeholder, 'needed');
    assert.match(row(app, 'Inputs — load cases'), /cases Tubing leak, Gas to surface, Shut-in on oil, Full evacuation, Tubing evacuated; not checked, no pressure typed: Annulus pressure test, Injection$/);
    says(assert, app, /^⚠ Every check that was worked out holds; not checked, because the pressure is not typed: Annulus pressure test, Injection/);
    // both typed: everything is judged; a tick that is off asks for nothing
    all(app, { ig_ld_ptest: 3000, ig_ld_pinj: 5000 }); assert.strictEqual(tile(app, 'Burst SF').st, 'ok'); assert.strictEqual(mark(app, 'Load cases'), ''); silent(assert, app, /not checked/);
    enter(app, 'ig_ld_pinj', ''); assert.strictEqual(tile(app, 'Governing').st, 'warn'); enter(app, 'ig_use_inj', false); assert.strictEqual(tile(app, 'Governing').st, 'ok'); silent(assert, app, /not checked/);
  } },
  { name: 'w4 Send to Nodal Analysis takes the survey along, asks before another one is replaced, Undo brings it back; Integrity says when there is none', wp: WP, run(app, assert) {
    well(app, (r) => { r.survey = []; }); assert.strictEqual(row(app, 'Well path'), 'no survey: vertical well assumed');
    app.storage.removeItem('wts_wellperf_model'); schem(app, 'd4'); const D = J(app.win.WTS_schem_lib.SAMPLES.d4.build()).survey.rows; assert.ok(D.length > 5);
    assert.match(text(UI.dlg(app)), /The survey goes along: 10 stations to/); send(app);
    let s = model(app).well.survey; assert.strictEqual(s.length, D.length); D.forEach((r, i) => { near(assert, s[i][0], r.md_ft, 1e-6, 'MD ' + i); near(assert, s[i][1], r.inc_deg, 1e-6, 'inc ' + i); }); assert.match(app.win.WTS_schem_page.state().message.text, /, the survey, grades and the packer depth were sent|the survey.*were sent/);
    go(app, 'integrity'); assert.strictEqual(row(app, 'Well path'), null, 'a well with a survey needs no line');
    // another survey stands there: said first, and Undo
    const other = [[0, 0, 0], [5000, 10, 90], [9000, 20, 90]]; app.win.WTS_wp_model.write({ survey: other }); schem(app, 'd4'); assert.match(text(UI.dlg(app)), /⚠ The survey there, 3 stations to 9,000(\.00)? ft, is replaced by the one of this drawing, 10 stations to/);
    send(app); assert.strictEqual(model(app).well.survey.length, D.length); const u = app.findAll('button').filter((b) => text(b) === 'Undo' && b.parentNode.textContent.indexOf('were sent') !== -1)[0]; assert.ok(u, 'Undo: ' + app.findAll('button').filter((b) => text(b) === 'Undo').map((b) => b.parentNode.outerHTML.slice(0, 200)).join(' ')); app.click(u); app.flush(60); assert.deepStrictEqual(model(app).well.survey.map((r) => r.slice(0, 3)), other);
    // a drawing without a survey leaves the one that is there
    schem(app, 'a1'); assert.match(text(UI.dlg(app)), /This drawing has no survey: the one there, 3 stations to/); send(app); assert.strictEqual(model(app).well.survey.length, 3);
  } },
  { name: 'w5 the kill fluid tile is red at or above the fracture gradient, at the perforations and at the shoe', wp: WP, run(app, assert) {
    go(app, 'wellkill'); assert.strictEqual(tile(app, 'Kill fluid').st, 'ok');      // 10.8 ppg against 15
    enter(app, 'wk_fg', 10.7); let t = tile(app, 'Kill fluid'); assert.strictEqual(t.st, 'bad'); assert.match(t.title, /fracture gradient at the perforations: expect losses/);
    all(app, { wk_fg: 15, wk_stvd: 7000, wk_sfg: 10.8 }); t = tile(app, 'Kill fluid'); assert.strictEqual(t.st, 'bad'); says(assert, app, /^✗ Kill fluid, 10\.80 ppg.*, is at or above the fracture gradient at the casing shoe, 10\.80 ppg/);
    enter(app, 'wk_sfg', 10.9); assert.strictEqual(tile(app, 'Kill fluid').st, 'ok'); silent(assert, app, /fracture gradient at the casing shoe/);
    metric(app); enter(app, 'wk_sfg', '1.28'); assert.strictEqual(tile(app, 'Kill fluid').st, 'bad'); assert.match(tile(app, 'Kill fluid').t, /1,294 kg\/m³/);      // 10.8 x 119.826
  } },
  { name: 'w6 the drawing changed after the take: the line with Take again stands over every tab, and the button takes it', wp: WP, run(app, assert) {
    const M = draw(app, 'c3'); go(app, 'wellkill'); take(app, 'wellkill', 'wellkill_schematic'); assert.match(text(app.el('wk_src')), /^Sections from the well schematic/); assert.ok(!app.el('wk_src_again'));
    const T = M.strings.filter((s) => s.role === 'tubing')[0]; T.pipe.id_in = 3.9; T.rows.forEach((r) => { if (r.id_in != null && Math.abs(r.id_in - 3.958) < 1e-9) r.id_in = 3.9; }); app.win.WTS_schem.store.write(app.toWin(M)); go(app, 'wellkill');
    ['Kill sheet', 'Pump schedule', 'Dynamic kill'].forEach((n) => { open(app, n); const e = app.el('wk_src'); assert.ok(!e.closest('.wts-pane-off') && /⚠ The well schematic was changed since the sections were taken/.test(text(e)), n); assert.ok(app.el('wk_src_again'), n); });
    press(app, '#wk_src_again'); if (app.el('wk_take_yes')) press(app, '#wk_take_yes'); assert.ok(!app.el('wk_src_again')); assert.match(text(app.el('wk_src')), /^Sections from/); open(app, 'Kill sheet'); assert.match(app.findAll('.wk-is').map(text).join(' '), /3\.9/);
  } },
  { name: 'w7 4-1/2 tubing of 12.6 lb/ft: the listed pipe of the same bore, said as an assumption; a take that fails leaves no green tile', wp: WP, run(app, assert) {
    const L = app.win.WTS_schem_lib, p = J(L.pipeSpec(4.5, 12.6, 'tubing')); assert.strictEqual(p.id_in, 3.958); assert.strictEqual(p.wt_ppf, 12.6);
    near(assert, 2.67 * (4.5 * 4.5 - 3.958 * 3.958), 12.23, 0.01, 'steel of that bore, plain end: 12.6 with its couplings'); assert.ok(!L.pipeSpec(4.5, 11.6, 'tubing') && !L.pipeSpec(4.5, 12.6, 'casing'), 'no other weight, no casing');
    app.hook.nav('schematic'); app.flush(300); const P = app.win.WTS_schem_page; P.load(null, 't'); app.flush(10);
    const C = app.win.WTS_schem_cmd, x = C.plan(null, 'tubing 4-1/2" 12.6# L80 to 9000 ft', {}); assert.match(JSON.stringify(J(x)), /12\.6 lb\/ft 4-1\/2\\" tubing is taken with the bore of the listed 12\.75 lb\/ft pipe, ID 3\.958 in \(assumed\)/);
    // a drawing without a packer brings nothing
    draw(app, 'a1', (M) => { M.strings.forEach((s) => { s.rows = s.rows.filter((q) => !/packer/i.test(q.kind)); }); }); go(app, 'wellkill'); assert.strictEqual(tile(app, 'Kill fluid').st, 'ok');
    const m = menu(app, 'wellkill', 'wellkill_schematic'); m.run(); app.flush(400); says(assert, app, /Nothing was taken/); assert.ok(!tiles(app).some((t) => /is-ok/.test(t.className)), tiles(app).map((t) => t.className + text(t)).join(' | '));
    enter(app, 'wk_ob', 210); assert.ok(tiles(app).some((t) => /is-ok/.test(t.className)), 'own values are judged again');
  } },
  { name: 'w8 the limit plot opens on the string nearest to its limit; one outside its envelope marks the tab and is named', wp: WP, run(app, assert) {
    well(app, (r) => { r.integrity.loads.pInj_psig = 9500; }); assert.strictEqual(mark(app, 'Limit plot'), '✗'); const first = app.el('ig_plotStr').value; says(assert, app, /^✗ a load-case point lies outside the von Mises envelope/);
    const u = num(row(app, 'Highest utilisation')); enter(app, 'ig_plotStr', first === '1' ? '0' : '1'); assert.ok(num(row(app, 'Highest utilisation')) < u, 'the other string has more room'); says(assert, app, /^✗ String [12] \((tubing|casing)\) lies outside its own envelope: \d\.\d+ of the limit\. Pick it above\.$/);
    go(app, 'integrity'); enter(app, 'ig_ld_pinj', 5000); assert.strictEqual(mark(app, 'Limit plot'), ''); silent(assert, app, /outside/);
  } },
  { name: 'w9 Dynamic kill takes the sizes of a drawing with one size on the way, and says the true reason when there are several', wp: WP, run(app, assert) {
    draw(app, 'g7'); go(app, 'wellkill'); take(app, 'wellkill', 'wellkill_schematic'); open(app, 'Dynamic kill'); all(app, { wk_dk_on: true, wk_dk_ppg: 12 });
    assert.deepStrictEqual(['wk_dk_d2', 'wk_dk_d1', 'wk_dk_injd'].map((i) => app.el(i).value + '|' + app.el(i).placeholder), ['|8.681', '|3.5', '|2.992']); assert.match(row(app, 'Blowout path'), /8\.681 in × 3\.5 in.*from the schematic: casing ID, tubing OD/); silent(assert, app, /Missing/, '#wk_dkres');
    // the same numbers typed in give the same result
    const was = text(app.el('wk_dkres')), keep = row(app, 'Static kill density'); all(app, { wk_dk_d2: 8.681, wk_dk_d1: 3.5, wk_dk_injd: 2.992 }); assert.strictEqual(row(app, 'Static kill density'), keep); assert.strictEqual(text(app.el('wk_dkres')).replace(/^.*?Static kill/, ''), was.replace(/^.*?Static kill/, ''));
    // two sizes of casing around the tubing: none is chosen, and the line says why
    all(app, { wk_dk_d2: '', wk_dk_d1: '', wk_dk_injd: '' }); draw(app, 'c3'); go(app, 'wellkill'); press(app, '#wk_src_again'); if (app.el('wk_take_yes')) press(app, '#wk_take_yes'); open(app, 'Dynamic kill'); assert.match(text(app.el('wk_dkres')), /the casing has several sizes\. Missing: casing ID/); assert.strictEqual(app.el('wk_dk_d1').placeholder, '4.5');
  } },
  { name: 'w10 the grades and the packer depth go with the strings; Well Kill judges the burst with the grade of the drawing or of the list', wp: WP, run(app, assert) {
    schem(app, 'a1'); send(app); const m = model(app), t = m.well.strings.findIndex((s) => s.kind === 'tubing'), g = m.integrity.ratings.filter((r) => r.str === t)[0]; assert.strictEqual(g.grade, 'L80'); assert.strictEqual(g.Yp_psi, 80000); assert.ok(m.integrity.packer.md > 1000);
    const pk = J(app.win.WTS_schem_take.path(app.win.WTS_schem_page.model(), { flow: 'host' })).packers.filter((p) => p.set); assert.strictEqual(pk.length, 1); near(assert, m.integrity.packer.md, pk[0].md, 1e-6, 'the packer of the drawing'); assert.match(text(UI.dlg(app)), /Not sent:.*collapse ratings/);
    // Barlow by hand: 0.875 x 2 x Yp x wall / OD
    const barlow = (y, od, id) => 0.875 * y * (od - id) / od; app.storage.removeItem('wts_schematic'); go(app, 'wellkill'); let b = row(app, 'Burst of this tubing'); near(assert, num(b.replace(/^.*?J55\D*/, '')), barlow(55000, 2.875, 2.441), 30, 'J55 when nothing is known: ' + b);
    assert.ok(app.el('wk_grade').closest('.fg-item').classList.contains('rp-skip'), 'a blank grade is no input of the report'); enter(app, 'wk_grade', 'L80'); near(assert, num(row(app, 'Burst of this tubing')), barlow(80000, 2.875, 2.441), 30, 'L80 picked');
    draw(app, 'c3'); go(app, 'wellkill'); take(app, 'wellkill', 'wellkill_schematic'); near(assert, num(row(app, 'Burst of this tubing')), barlow(80000, 4.5, 3.958), 30, 'L80 of the drawing'); silent(assert, app, /J55/);
  } },
  { name: 'w11 after a take the pipe of the drawing stands in place of the two lists', wp: WP, run(app, assert) {
    draw(app, 'c3'); go(app, 'wellkill'); take(app, 'wellkill', 'wellkill_schematic'); const t = app.findAll('.wk-is').map(text).join(' | '); assert.match(t, /4\.5.*3\.958.*from the schematic/); assert.match(t, /6\.184.*from the schematic/); ['wk_tub', 'wk_cas'].forEach((id) => assert.ok(app.el(id).closest('.wk-has'), id));
    press(app, '#wk_src_clear'); assert.ok(!app.findAll('.wk-has').length, 'the lists are back');
  } },
  { name: 'w12 on Dynamic kill the strip answers its own question', wp: WP, run(app, assert) {
    go(app, 'wellkill'); open(app, 'Dynamic kill'); all(app, { wk_dk_on: true, wk_dk_ppg: 9.6, wk_dk_injd: 4.276, wk_dk_curve: '200 5000\n400 4500\n600 3500\n800 2500' });
    const g = tile(app, 'Kill rate'); near(assert, num(g.t.replace(/^.*ppg/, '')), num(row(app, 'Minimum kill rate')), 0.6, 'the rate of the result'); assert.strictEqual(tile(app, 'Pump pressure').st, 'ok'); assert.match(tile(app, 'Static kill density').t, /10\.38 ppg/);
    enter(app, 'wk_dk_injd', ''); assert.strictEqual(tile(app, 'Pump pressure').st, 'bad'); open(app, 'Kill sheet'); assert.match(tile(app, 'Kill fluid').t, /10\.80 ppg/); metric(app); open(app, 'Dynamic kill'); near(assert, num(tile(app, 'Static kill density').t.replace('Static kill density', '')), 10.3846 * 119.826, 1.5, 'kg/m³');
  } },
  { name: 'w13 an empty fracture EMW on Trip is the one of Circulate, said in the field; the trip tile and mark are there when the page opens', wp: WP, run(app, assert) {
    go(app, 'bottomsup'); open(app, 'Circulate'); enter(app, 'circ_frac', 10.02); open(app, 'Trip'); assert.strictEqual(app.el('circ_tfrac').value, ''); assert.match(app.el('circ_tfrac').placeholder, /^10\.02/); assert.match(app.el('circ_tfrac').title, /of Circulate is taken/);
    const s = tile(app, 'Trip EMW'); assert.ok(num(s.t.split('/')[1]) > 10.02, s.t); assert.strictEqual(s.st, 'bad'); says(assert, app, /^✗ Surge EMW .*above the fracture EMW 10\.02 ppg/, '#circ_sres');
    enter(app, 'circ_tfrac', 12); assert.strictEqual(tile(app, 'Trip EMW').st, 'ok', 'its own value goes first'); enter(app, 'circ_tfrac', ''); assert.strictEqual(tile(app, 'Trip EMW').st, 'bad');
    open(app, 'Circulate'); app.flush(1500); go(app, 'bottomsup'); assert.strictEqual(tile(app, 'Trip EMW').st, 'bad', 'worked out at opening'); assert.strictEqual(mark(app, 'Trip'), '✗');
    metric(app); open(app, 'Trip'); assert.match(app.el('circ_tfrac').placeholder, /^1\.20/); assert.strictEqual(tile(app, 'Trip EMW').st, 'bad');
  } },
  { name: 'w14 the Quick time tile stands on its own tab only', wp: WP, run(app, assert) {
    go(app, 'bottomsup'); open(app, 'Quick time'); assert.match(tile(app, 'Quick time').t, /7\.2 min/);
    draw(app, 'd4'); take(app, 'bottomsup', 'bottomsup_schematic'); assert.ok(!tiles(app).some((t) => /^Quick time/.test(text(t))), 'not beside the numbers of the well'); assert.ok(num(tile(app, 'Bottoms-up').t.replace('Bottoms-up', '')) > 20);
    open(app, 'Trip'); assert.ok(!tiles(app).some((t) => /^Quick time/.test(text(t)))); open(app, 'Quick time'); assert.match(tile(app, 'Quick time').t, /7\.2 min/); open(app, 'Circulate'); assert.ok(!tiles(app).some((t) => /^Quick time/.test(text(t))));
  } },
  { name: 'w16 Take from Nodal Analysis is grey with the reason while that well is not complete', wp: WP, run(app, assert) {
    go(app, 'wellkill'); const m = menu(app, 'wellkill', 'wellkill_wcd'); assert.match(m.why, /^Nodal Analysis has no well yet: enter strings and perforations there/);
    app.storage.setItem('wts_wellperf_model', JSON.stringify(F52.FIXTURE_RECORD)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F52.FIXTURE_SCALARS })); go(app, 'wellkill'); assert.ok(!menu(app, 'wellkill', 'wellkill_wcd').why, menu(app, 'wellkill', 'wellkill_wcd').why);
  } },
  { name: 'w17 Every depth says that the table slides, only while it is wider than its box', wp: WP, run(app, assert) {
    const E = app.win.Element.prototype, wide = { on: true }; ['scrollWidth', 'clientWidth'].forEach((k) => Object.defineProperty(E, k, { configurable: true, get() { return k === 'clientWidth' ? 400 : wide.on && this.classList && this.classList.contains('ig-every') ? 760 : 400; } }));
    well(app); open(app, 'Load cases'); assert.ok(!app.findAll('.ig-hint').length); press(app, '#pgBody [data-act="every"], #pgBody .ig-ev button, #pgBody button[aria-pressed]'); const h = app.findAll('.ig-hint'); assert.ok(h.length && h.every((x) => /^Slide the table to the left for stresses and safety factors/.test(text(x)) && x.classList.contains('rp-skip')), app.findAll('#ig_res button').map((b) => b.outerHTML.slice(0, 120)).join(' '));
  } },
  { name: 'n2 the profile of the solved well stands in for the flow on Test string, with its rate; without a solve the page says so', wp: WP, opts: { console: 'capture' }, run(app, assert) {
    const step = (a) => { go(a, 'integrity'); open(a, 'Test string'); if (a.findAll('#pgBody [data-act="tsf-defaults"]').length && !a.el('ig_tsf_s1_id')) press(a, '#pgBody [data-act="tsf-defaults"]'); if (!a.el('ig_tsf_s2_id')) press(a, '#pgBody [data-act="tsf-add"]'); all(a, { ig_tsf_s2_id: 'flow', ig_tsf_s2_kind: 'flow', ig_tsf_s2_thp_psig: 300, ig_tsf_s2_q: 1000 }); };
    const free = () => { const t = app.findAll('#ig_res tr').filter((r) => text(r.cells[0]) === 'flow')[0]; return num(text(t.cells[t.cells.length - 1])); };
    well(app); step(app); says(assert, app, /^⚠ Step flow: the well is not solved, so a plain column of .* stands in for the flow\. Press Solve in Nodal Analysis/); const plain = free();
    // the oil example there, solved
    app.hook.nav('wellperf'); app.flush(200); const b = app.find('[data-ex="oil"]'); app.click(b); app.flush(100); if (/Press again/.test(b.textContent)) app.click(b); app.flush(600); step(app);
    near(assert, app.win.WTS_state.wellperf.op.q, 914, 1, 'the solve'); says(assert, app, /^⚠ Step flow: the pressure profile is that of the well solved in Nodal Analysis at 914 BPD, set on the tubing head pressure of the step\. The step has 1,000 BPD/);
    enter(app, 'ig_tsf_s2_q', 914); silent(assert, app, /at that rate is not worked out/); assert.ok(free() !== plain);
    // the well changes there: the old profile is not used for it
    const m = model(app); const st = m.well.strings.map((s) => Object.assign({}, s)); st[0].id = +(st[0].id - 0.05).toFixed(3); app.win.WTS_wp_model.write({ strings: st }); step(app); says(assert, app, /^⚠ Step flow: the well is not solved/);
  } },
  { name: 'n6 the depth warning stands on the Kill sheet, where the depths are typed', wp: WP, run(app, assert) {
    go(app, 'wellkill'); open(app, 'Kill sheet'); const e = app.el('wk_deep'); assert.ok(e && !e.closest('.wts-pane-off'), 'on the Kill sheet'); assert.match(text(e), /grows more than the measured depth/); assert.ok(e.classList.contains('rp-skip'));
    enter(app, 'wk_ptvd', 9655); assert.ok(!app.el('wk_deep') || !text(app.el('wk_deep')), 'possible depths');
  } },
  { name: 'n10 the empty seal margin shows the 2 ft it counts with', wp: WP, run(app, assert) {
    well(app, (r) => { delete r.integrity.packer.margin_ft; }); assert.strictEqual(app.el('ig_pk_margin').value, ''); assert.strictEqual(app.el('ig_pk_margin').placeholder, '2'); metric(app); go(app, 'integrity'); assert.match(app.el('ig_pk_margin').placeholder, /^0\.6/);
  } },
  { name: 'n12 the headings of the Test string tables wrap, so that the unit can be read', wp: WP, run(app, assert) {
    well(app); open(app, 'Test string'); assert.ok(app.findAll('style').some((s) => /#ig_res_tsf[^{}]*th[^{}]*\{[^}]*white-space:\s*normal/.test(s.textContent)), 'the rule for the headings');
  } },
];
