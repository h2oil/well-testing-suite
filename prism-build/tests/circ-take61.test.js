// Release 6.1, lane L3 (docs/V61-PLAN.md section 8, item 3.2): Circulation hydraulics takes its strings from the well schematic.
//
//   CT1  the known well: 66.09 bbl for the tubing alone (with the 6.0 sentence), 24.88 bbl through the string inside; asked before, also over a reload; equal to a
//        direct engine call bit for bit; Trip says which string moves
//   CT2  no survey: the old TVD is not left and TVD = MD is not filled in; the second press fills it, a typed TVD counts too; asked again when the string end moves
//   CT3  the survey of the schematic: two wells with another survey each, each button gives the pressure of its own; an edited section keeps the survey, a string
//        that ends below it is refused
//   CT4  edited and changed: the source line and the result say so; a unit switch and a reload are no change
//   CT5  four sections show row 4, and older releases are named; more than five are refused with the exact volumes and nothing is written
//   CT6  the button of the well model takes 5 sections and clears what the schematic left
//   CT7  a card of release 6.0 (saved, open) gives the numbers and the report rows of 6.0; a record that cannot be read is refused
//   CT8  a gap in the casing leaves the hole rows; an injection string is named with the results; no schematic: nothing is taken
//   CT9  hole rows that are not of the drawing, a survey that ends above the string and a packer or a closed plug are said with the results: after the choice of the
//        flow, after a reload and in the report; the notes of the take stay when the flow is chosen
//   CT11 a tubing that stands inside another: the annulus is around the outer pipe
//   CT10 a TVD typed for the string end before is named when the flow moves that end; no survey in the well model is said as that
'use strict';
const I = require('./_schem-inner.js');
const { plain } = require('./_schem-env.js');
const WP = 'V61-L3', P53 = { hostPatches: ['v53'] };
const near = (assert, a, b, t, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= t, (m || '') + ' ' + a + ' vs ' + b);
const open = (app) => { app.hook.nav('home'); app.flush(50); app.hook.nav('bottomsup'); app.flush(100); };
const card = (app) => { open(app); app.check('circ_on', true); app.flush(20); };
const v = (app, id) => app.win.WTS_units.runCanonical(() => app.el(id).value);
const rows = (app, c, f) => [1, 2, 3, 4, 5].map((i) => f.map((x) => { const t = v(app, 'circ_' + c + i + '_' + x); return t === '' ? null : +t; })).filter((r) => r[0] !== null);
const sec = (app) => rows(app, 's', ['md', 'id', 'od']), hol = (app) => rows(app, 'h', ['md', 'id']);
const put = (app, M) => { const r = app.win.WTS_schem.store.write(app.toWin(plain(M)), { reason: 'test' }); if (!r.ok) throw new Error(JSON.stringify(r)); };
const take = (app) => { app.click('circ_take_schem'); app.flush(700); };
const pick = (app, f) => { app.select('circ_flow', f); app.flush(700); };
const res = (app) => app.el('circ_res').textContent, src = (app) => app.el('circ_src').textContent, msg = (app) => app.el('circ_msg').textContent;
const st = (app) => { const h = app.win.WTS_state.hydraulics; return h && h.circulate ? plain(h.circulate) : null; };
const shown = (app, sel) => { const e = app.find(sel); return e.style.display !== 'none' && !/rp-skip/.test(e.className); };
const report = (app) => JSON.stringify(plain(app.win.WTS_reportModel.page('bottomsup').inputs));
const env = (app) => ({ S: app.win.WTS_schem, L: app.win.WTS_schem_lib });
const survey = (app, M, rowsS) => { const r = app.win.WTS_schem.op.setSurvey(app.toWin(plain(M)), app.toWin(rowsS)); if (!r.ok) throw new Error(JSON.stringify(r.error)); return plain(r.M); };
const VERT = [[0, 0, 0], [10000, 0, 0]], DEV = [[0, 60, 10], [9000, 60, 10]];      // 60 degrees from the surface: TVD = MD / 2
const T3 = [[330, 2.992, 3.5], [7000, 1.61, 3.5], [7600, 2.992, 3.5]];
// a tubing of n sizes, 1,000 ft each
const taper = (app, n) => { const M = plain(app.win.WTS_schem_lib.SAMPLES.a1.build()), s = I.string(M, I.TBG); s.rows = []; for (let i = 0; i < n; i++) s.rows.push({ id: 'q' + i, kind: 'tubing', name: 'Tubing', len_ft: 1000, od_in: +(3.5 + (n - i) * 0.1).toFixed(3), id_in: +(2.9 + (n - i) * 0.1).toFixed(3) }); M.lines = []; return M; };

module.exports = [
  { name: 'CT1 the known well: asked, 66.09 bbl for the tubing alone, 24.88 bbl through the string inside, equal to the engine bit for bit', wp: WP, opts: P53, run(app, assert) {
    const W = app.win, M = survey(app, I.models(env(app)).IN1, VERT); card(app); assert.ok(!shown(app, '#circ_flow_box')); assert.strictEqual(src(app), '');
    put(app, M); const K = W.WTS_schem.store.KEY, stored = app.storage.getItem(K); assert.ok(stored && /Velocity string/.test(stored)); take(app); assert.ok(shown(app, '#circ_flow_box')); assert.strictEqual(app.el('circ_flow').value, ''); assert.ok(/choose "Flow with the string inside"/.test(res(app)), res(app).slice(0, 200)); assert.strictEqual(st(app), null, 'no old number is left'); assert.ok(/7000/.test(v(app, 'circ_inner')), 'release 6.0 opens it with its sentence');
    app.click('circ_calc'); app.flush(50); assert.strictEqual(st(app), null); open(app); assert.ok(/choose/.test(res(app)) && st(app) === null, 'asked after a reload too'); assert.ok(shown(app, '#circ_flow_box'));
    pick(app, 'host'); assert.deepStrictEqual(sec(app), [[7600, 2.992, 3.5]]); assert.deepStrictEqual(hol(app), [[7600, 8.681]]); near(assert, st(app).bottomsUp.string_bbl, 66.09, 0.01); assert.ok(/The string inside the tubing \(1\.9 in to 7,000 ft MD\) is not taken: these numbers are for the tubing alone/.test(res(app)), res(app).slice(0, 300));
    app.click('circ_tab2'); app.flush(50); app.click('circ_scalc'); app.flush(50); assert.ok(/String that movesthe tubing alone, without/.test(app.el('circ_sres').textContent), app.el('circ_sres').textContent.slice(0, 200));
    pick(app, 'in'); assert.deepStrictEqual(sec(app), T3); near(assert, st(app).bottomsUp.string_bbl, 24.88, 0.01); assert.ok(!/is not taken/.test(res(app)) && /through the string inside, the space around it is shut/.test(res(app))); assert.ok(/the tubing, together with the string inside it/.test(app.el('circ_sres').textContent));
    pick(app, ''); assert.strictEqual(app.el('circ_flow').value, 'in', 'a choice is changed, not taken back'); assert.deepStrictEqual([sec(app), v(app, 'circ_inner')], [T3, '']);
    // the same call by hand
    const p = W.WTS_schem_take.path(W.WTS_schem.store.read(), app.toWin({ flow: 's100' })), H = W.WTS_hydraulics; assert.ok(p.ok, JSON.stringify(p));
    const d = plain(H.circulate(app.toWin({ mode: 'forward', q_gpm: 84, rho_ppg: 10, rheo: H.rheo(app.toWin({ model: 'newtonian', mu_cp: 1.5 })), survey: plain(p.survey).map((x) => ({ md: x[0], tvd: x[1] })), string: T3.map((r, i) => ({ md0: i ? T3[i - 1][0] : 0, md1: r[0], d_in: r[1], od_in: r[2] })), hole: [{ md0: 0, md1: 7600, d_in: 8.681 }] })));
    ['pump_psi', 'bhp_psi', 'ecd_ppg', 'dpString', 'dpAnnulus', 'tvd_ft'].forEach((f) => assert.strictEqual(st(app)[f], d[f], f)); assert.deepStrictEqual(st(app).bottomsUp, d.bottomsUp);
    const was = st(app); open(app); assert.deepStrictEqual(sec(app), T3); assert.strictEqual(app.el('circ_flow').value, 'in'); assert.strictEqual(st(app).pump_psi, was.pump_psi, 'after a reload'); assert.ok(/Flow with the string inside/.test(report(app)) && !/circ_schem|"tub"|tub&quot;/.test(report(app)));
    app.click('circ_usevol'); app.flush(50); assert.strictEqual(v(app, 'bu_vol'), '24.88'); assert.strictEqual(app.storage.getItem(K), stored, 'the schematic is only read'); assert.strictEqual(app.consoleErrors().length, 0, app.consoleErrors().join(' | '));
  } },
  { name: 'CT2 without a survey the TVD is asked: no old value, no TVD = MD', wp: WP, opts: P53, run(app, assert) {
    const W = app.win; put(app, env(app).L.SAMPLES.a1.build()); card(app); assert.strictEqual(+v(app, 'circ_tvd'), 10000); take(app);
    assert.strictEqual(v(app, 'circ_tvd'), ''); assert.strictEqual(app.el('circ_tvdsrc').value, 'linear'); assert.strictEqual(st(app), null); assert.ok(/no survey/.test(res(app)), res(app)); assert.ok(/Is the well vertical to 7,600 ft\?/.test(src(app)), src(app)); assert.ok(!shown(app, '#circ_flow_box'));
    app.click('circ_calc'); app.flush(50); app.click('circ_tab2'); app.flush(50); assert.ok(st(app) === null && /no survey/.test(app.el('circ_sres').textContent)); open(app); assert.ok(/no survey/.test(res(app)) && st(app) === null, 'after a reload'); assert.ok(app.el('circ_vert'));
    app.click('circ_vert'); app.flush(700); assert.strictEqual(+v(app, 'circ_tvd'), 7600); near(assert, st(app).bhp_psi, 0.052 * 10 * 7600 + st(app).dpAnnulus, 1e-9); assert.ok(!/vertical/.test(src(app)));
    take(app); assert.strictEqual(v(app, 'circ_tvd'), '', 'asked again on a new take'); app.change('circ_tvd', '6000'); app.flush(700); near(assert, st(app).tvd_ft, 6000, 1e-9);
    // a string that ends below the tubing: the TVD was that of another depth
    put(app, I.models(env(app)).IN6); take(app); pick(app, 'host'); app.click('circ_vert'); app.flush(700); assert.strictEqual(+v(app, 'circ_tvd'), 7600); pick(app, 'in'); assert.deepStrictEqual(sec(app).pop(), [7650, 1.61, 1.9]); assert.deepStrictEqual(hol(app), [[7650, 8.681]]); assert.strictEqual(v(app, 'circ_tvd'), ''); assert.strictEqual(st(app), null);
    W.WTS_units.setSystem('metric'); app.flush(100); assert.ok(/vertical to 2,331\.7 m/.test(src(app)), src(app)); app.click('circ_vert'); app.flush(700); near(assert, st(app).tvd_ft, 7650, 1e-6);
  } },
  { name: 'CT3 each button uses the survey of its own well', wp: WP, opts: P53, run(app, assert) {
    const W = app.win, A = plain(env(app).L.SAMPLES.a1.build()), x = plain(W.WTS_schem.wp.exportTo(app.toWin(A))); W.WTS_wp_model.write(app.toWin({ strings: x.patch.strings, survey: [[0, 0], [10000, 10000]] })); put(app, survey(app, A, DEV)); card(app);
    app.click('circ_take'); app.flush(700); const w = st(app); near(assert, w.tvd_ft, 7600, 0.01); assert.strictEqual(app.el('circ_tvdsrc').value, 'model');
    take(app); const s = st(app); assert.strictEqual(app.el('circ_tvdsrc').value, 'schem'); near(assert, s.tvd_ft, 3800, 1e-6); near(assert, +v(app, 'circ_tvd'), 3800, 0.05); near(assert, w.bhp_psi - s.bhp_psi, 0.052 * 10 * 3800, 0.01, 'half of the column'); assert.strictEqual(w.pump_psi, s.pump_psi); assert.ok(/by the survey of the well schematic/.test(res(app)) && !/well model survey/.test(res(app)));
    app.change('circ_s1_md', '5000'); app.flush(700); near(assert, st(app).tvd_ft, 2500, 2e-3, 'the survey still counts'); assert.ok(/edited/.test(src(app)) && /edited/.test(res(app)));
    app.change('circ_s1_md', '9500'); app.change('circ_h1_md', '9500'); app.flush(700); assert.ok(/below the survey/.test(res(app)) && st(app) === null, res(app).slice(0, 200)); app.select('circ_tvdsrc', 'linear'); app.flush(700); near(assert, st(app).tvd_ft, 3800, 0.05);
    app.click('circ_take'); app.flush(700); assert.strictEqual(st(app).bhp_psi, w.bhp_psi); assert.strictEqual(src(app), '');
    app.select('circ_tvdsrc', 'schem'); app.flush(700); assert.ok(/No survey was taken from the well schematic/.test(res(app)), res(app).slice(0, 200));
  } },
  { name: 'CT4 edited and changed are said; units and a reload are neither', wp: WP, opts: P53, run(app, assert) {
    const W = app.win, M = survey(app, I.models(env(app)).IN1, VERT); put(app, M); card(app); take(app); pick(app, 'in'); const p = st(app).pump_psi, same = (m) => { assert.ok(/Source: Well schematic ".*"\.$/.test(src(app)), m + ': ' + src(app)); near(assert, st(app).pump_psi, p, 1e-9, m); assert.ok(shown(app, '#circ_flow_box'), m); };
    same('taken'); W.WTS_units.setSystem('metric'); app.flush(700); same('metric'); open(app); same('metric, reload'); W.WTS_units.setSystem('imperial'); app.flush(700); same('imperial'); open(app); same('reload');
    const N = plain(M); N.doc.title = 'Renamed'; N.perfs = []; put(app, N); app.click('circ_calc'); app.flush(50); assert.ok(!/changed since/.test(src(app) + res(app)), 'the title is no geometry');
    put(app, survey(app, M, DEV)); app.click('circ_calc'); app.flush(50); assert.ok(/changed since/.test(src(app)) && /changed since/.test(res(app))); near(assert, st(app).tvd_ft, 7600, 1e-6, 'the numbers stay those of the taken survey'); app.click('circ_again'); app.flush(700); assert.ok(!/changed since/.test(src(app))); assert.strictEqual(app.el('circ_flow').value, '', 'asked again'); pick(app, 'in'); near(assert, st(app).tvd_ft, 3800, 1e-6);
    app.change('circ_s2_id', '1.5'); app.flush(700); assert.ok(/, edited/.test(src(app)) && !shown(app, '#circ_flow_box')); assert.ok(/not in them/.test(res(app))); open(app); assert.ok(/, edited/.test(src(app))); assert.strictEqual(sec(app)[1][1], 1.5, 'a reload does not put the taken size back'); app.change('circ_s2_id', '1.61'); app.flush(700); assert.ok(!/, edited/.test(src(app)) && shown(app, '#circ_flow_box'));
    W.WTS_schem.store.write(null, { reason: 'test' }); app.click('circ_calc'); app.flush(50); assert.ok(/changed since/.test(src(app)), 'the schematic is gone');
  } },
  { name: 'CT5 four and five sections fit; more are refused with the exact volumes', wp: WP, opts: P53, run(app, assert) {
    const M = survey(app, I.models(env(app)).IN10, VERT); card(app); ['s4', 's5', 'h4', 'h5'].forEach((k) => assert.ok(!shown(app, '[data-circ-row="' + k + '"]'), k)); put(app, M); take(app); assert.ok(!/only the first three/.test(msg(app))); pick(app, 'in');
    assert.deepStrictEqual(sec(app), [[330, 3.958, 4.5], [4000, 1.61, 4.5], [7000, 1.61, 3.5], [7600, 2.992, 3.5]]); assert.ok(shown(app, '[data-circ-row="s4"]') && !shown(app, '[data-circ-row="s5"]') && !shown(app, '[data-circ-row="h4"]')); assert.ok(/Release 6\.0 and older show only the first three/.test(msg(app)), msg(app));
    near(assert, st(app).bottomsUp.string_bbl, (330 * 3.958 ** 2 + 6670 * 1.61 ** 2 + 600 * 2.992 ** 2) / 1029.4, 1e-9); assert.ok(/String section 4/.test(app.find('[data-circ-row="s4"]').getAttribute('aria-label'))); open(app); assert.ok(shown(app, '[data-circ-row="s4"]') && sec(app).length === 4);
    // the size list of row 4 is there once the row is, and the size chosen in it comes back
    const o = Array.from(app.el('circ_s4_tub').options).map((x) => x.value).filter(Boolean); assert.ok(o.length > 20, o.length); assert.strictEqual(app.el('circ_s4_tub').options.length, app.el('circ_s1_tub').options.length); assert.strictEqual(app.el('circ_s5_tub').options.length, 1); app.select('circ_s4_tub', o[3]); app.flush(700); const id4 = sec(app)[3][1]; assert.strictEqual(id4, app.win.WTS_tubulars.find(o[3]).id); open(app); assert.strictEqual(app.el('circ_s4_tub').value, o[3]); assert.strictEqual(sec(app)[3][1], id4); take(app); pick(app, 'in');
    pick(app, 'host'); assert.deepStrictEqual(sec(app), [[4000, 3.958, 4.5], [7600, 2.992, 3.5]]); assert.ok(!shown(app, '[data-circ-row="s4"]'));
    put(app, survey(app, taper(app, 5), VERT)); take(app); assert.strictEqual(sec(app).length, 5); assert.ok(st(app) && shown(app, '[data-circ-row="s5"]')); near(assert, st(app).bottomsUp.string_bbl, [3.4, 3.3, 3.2, 3.1, 3].reduce((a, d) => a + d * d * 1000 / 1029.4, 0), 1e-9);
    const was = JSON.stringify([sec(app), hol(app), v(app, 'circ_schem'), v(app, 'circ_tvd')]); put(app, taper(app, 6)); const r = plain(app.win.WTS_circUi.takeSchem()); app.flush(50); assert.ok(!r.ok && r.code === 'TOO_MANY'); assert.strictEqual(JSON.stringify([sec(app), hol(app), v(app, 'circ_schem'), v(app, 'circ_tvd')]), was, 'no part is taken');
    const sv = [3.5, 3.4, 3.3, 3.2, 3.1, 3].reduce((a, d) => a + d * d * 1000 / 1029.4, 0), an = [4.1, 4, 3.9, 3.8, 3.7, 3.6].reduce((a, d) => a + (8.681 ** 2 - d * d) * 1000 / 1029.4, 0); near(assert, r.string_bbl, sv, 1e-9); near(assert, r.annulus_bbl, an, 1e-9); assert.ok(msg(app).includes(sv.toFixed(2)) && msg(app).includes(an.toFixed(2)) && /6 string sections/.test(msg(app)), msg(app));
  } },
  { name: 'CT6 the button of the well model takes five sections and clears what the schematic left', wp: WP, opts: P53, run(app, assert) {
    const W = app.win, tb = (n) => Array.from({ length: n }, (_, i) => ({ kind: 'tubing', od: 4 - i * 0.2, id: 3.4 - i * 0.2, topMd: i * 1000, botMd: (i + 1) * 1000 })), write = (n) => W.WTS_wp_model.write(app.toWin({ survey: [[0, 0], [9000, 9000]], strings: tb(n).concat([{ kind: 'casing', od: 7, id: 6.276, topMd: 0, botMd: 9000 }]) }));
    card(app); put(app, I.models(env(app)).IN1); take(app); assert.ok(v(app, 'circ_schem')); write(5); app.click('circ_take'); app.flush(700); assert.strictEqual(sec(app).length, 5); assert.deepStrictEqual([v(app, 'circ_schem'), app.el('circ_flow').value, src(app), app.el('circ_tvdsrc').value], ['', '', '', 'model']); assert.ok(!shown(app, '#circ_flow_box'));
    near(assert, st(app).bottomsUp.string_bbl, tb(5).reduce((a, s) => a + s.id * s.id * 1000 / 1029.4, 0), 1e-6); assert.ok(/only the first three/.test(msg(app))); write(6); app.click('circ_take'); app.flush(700); assert.ok(/6 tubing sections; the first 5 were taken/.test(msg(app)), msg(app)); write(3); app.click('circ_take'); app.flush(700); assert.ok(!/first three/.test(msg(app)) && sec(app).length === 3);
  } },
  { name: 'CT7 a card saved by release 6.0: its numbers, its report rows and its sentence; a record that cannot be read is refused', wp: WP, opts: P53, run(app, assert) {
    // three sections and a blank TVD (6.0 takes it as the MD): the numbers were recorded on the card of release 6.0
    const f = { circ_on: true, circ_q: '100', circ_rho: '9.2', circ_mu: '1.2', circ_tvdsrc: 'linear', circ_tvd: '', circ_s1_md: '3000', circ_s1_id: '3.958', circ_s1_od: '4.5', circ_s2_md: '6000', circ_s2_id: '2.992', circ_s2_od: '3.5', circ_s2_rough: '0.0018', circ_s3_md: '7600', circ_s3_id: '2.441', circ_s3_od: '2.875', circ_h1_md: '7600', circ_h1_id: '8.681',
      circ_inner: JSON.stringify({ inner: [[1.9, 7000]], sec: [[3000, 3.958, 4.5], [6000, 2.992, 3.5], [7600, 2.441, 2.875]] }) };
    app.storage.setItem('wts_page_bottomsup', JSON.stringify({ f })); put(app, env(app).L.SAMPLES.a1.build()); open(app); const c = st(app); assert.ok(c && c.ok, res(app)); assert.strictEqual(c.tvd_ft, 7600);
    ['pump_psi', 'bhp_psi', 'ecd_ppg'].forEach((k) => assert.strictEqual(c[k], REC[k], k)); assert.ok(/1\.9 in to 7,000 ft MD\) is not taken/.test(res(app)));
    const m = plain(app.win.collectPageReport(app.el('pgBody'), { charts: false })), txt = JSON.stringify([m.inputs, m.results.filter((s) => s.title !== 'Results'), m.notes]);      // 6.6: the quick time above stands there without a press now ('Results'), the rest is the report of 6.0 assert.strictEqual(require('crypto').createHash('sha256').update(txt).digest('hex').slice(0, 16), REC.report, 'the report of 6.0'); assert.ok(!/section [45]|Flow with|schematic/.test(txt));
    ['{', '{"v":2}', JSON.stringify({ v: 1, h: 'x', n: 'a', tub: [[0, 'a', 1, 2]], inn: [], cas: [], inj: [], sv: null, flow: 'host', sec: [], hol: null })].forEach((bad) => { app.el('circ_schem').value = bad; app.click('circ_calc'); app.flush(20); assert.ok(/cannot be read any more/.test(res(app)) && st(app) === null, bad); });
  } },
  { name: 'CT8 a gap in the casing, an injection string, a roughness typed before, no schematic', wp: WP, opts: P53, run(app, assert) {
    const E = env(app), S = E.S; card(app); take(app); assert.ok(/no well schematic/.test(msg(app))); assert.strictEqual(v(app, 'circ_schem'), ''); assert.strictEqual(+v(app, 'circ_s1_md'), 10000); assert.ok(st(app).ok);
    const e5 = plain(E.L.SAMPLES.e5.build()); put(app, e5); take(app); assert.ok(/Nothing was taken\..*side by side/.test(msg(app)) && +v(app, 'circ_s1_md') === 10000, msg(app));
    const A = survey(app, E.L.SAMPLES.a1.build(), VERT), G = plain(A); G.strings = G.strings.filter((s) => s.role !== 'casing' || s.kind === 'surface'); put(app, G); app.change('circ_s1_rough', '0.004'); take(app); assert.ok(/no casing of known size around the string between 2,000 ft and 7,600 ft/.test(msg(app)), msg(app)); assert.ok(/roughness typed before \(0\.004 in\)/.test(msg(app)), msg(app)); assert.deepStrictEqual(hol(app), [[10000, 6.276]]); assert.ok(st(app).ok);
    const r = S.op.addInner(app.toWin(A), app.toWin({ in: I.TBG, kind: 'work', name: 'DHCI <b>', inject: { set_psi: null }, pipe: { kind: 'ct', od_in: 0.25, id_in: 0.152 }, top_ft: 0, bot_ft: 7000, hang: 'none', equip: false })); assert.ok(r.ok, JSON.stringify(r.error)); put(app, r.M); take(app); assert.ok(!shown(app, '#circ_flow_box')); near(assert, st(app).bottomsUp.string_bbl, 66.09, 0.01);
    assert.ok(/injection string DHCI <b> \(0 ft to 7,000 ft MD\) is not taken: it takes up 0\.4[23] bbl/.test(res(app)), res(app).slice(0, 300)); assert.ok(!app.find('#circ_res b b') && !/<b>\s*\(0 ft/.test(app.el('circ_res').innerHTML)); open(app); assert.ok(/injection string DHCI/.test(res(app)));
  } },
  { name: 'CT9 what is not from the drawing, or against it, is said with the results and in the report', wp: WP, opts: P53, run(app, assert) {
    const E = env(app), W = app.win, sres = () => app.el('circ_sres').textContent, rep = () => JSON.stringify(plain(W.collectPageReport(app.el('pgBody'), { charts: false })));
    const all = (re, m) => { assert.ok(re.test(res(app)), m + ': ' + res(app).slice(0, 400)); assert.ok(re.test(sres()), m + ' (trip): ' + sres().slice(0, 300)); assert.ok(re.test(rep()), m + ' (report)'); }, none = (re, m) => assert.ok(!re.test(res(app) + sres() + rep()), m);
    const HOLE = /The hole \/ casing sections are those of this card, not of the well schematic \(no casing of known size between 2,000 ft and 7,600 ft MD\): check them/, SV = /The survey of the well schematic ends at 5,000 ft MD: below it the TVD is worked out with its last direction carried on/;
    card(app); app.click('circ_tab2'); app.flush(50);
    // no casing below 2,000 ft: the card keeps its hole of 6.276 in to 10,000 ft
    const G = survey(app, I.models(E).IN1, VERT); G.strings = G.strings.filter((s) => s.role !== 'casing' || s.kind === 'surface'); put(app, G); app.change('circ_s1_rough', '0.004'); take(app); assert.ok(/left as they were/.test(msg(app))); pick(app, 'host');
    near(assert, st(app).bottomsUp.annulus_bbl, (6.276 ** 2 - 3.5 ** 2) / 1029.4 * 7600, 1e-6); all(HOLE, 'chosen'); assert.ok(/left as they were/.test(msg(app)) && /roughness typed before/.test(msg(app)), 'the notes of the take stay: ' + msg(app)); assert.ok(!/string section\(s\)/.test(msg(app)), 'its summary goes'); assert.ok(/casing sections fromthis card, not the well schematic/.test(res(app)));
    pick(app, 'in'); all(HOLE, 'the other way'); assert.strictEqual(msg(app).split('left as they were').length, 2, 'not twice'); open(app); app.click('circ_scalc'); app.flush(50); assert.strictEqual(msg(app), ''); all(HOLE, 'after a reload');
    // casing all the way: nothing to say; a hole row changed by hand is called edited
    put(app, survey(app, I.models(E).IN1, VERT)); take(app); pick(app, 'host'); none(/not of the well schematic|survey of the well schematic ends/, 'casing all the way'); assert.ok(/casing sections fromWell schematic ".*?"Flow/.test(res(app)), res(app)); app.change('circ_h1_id', '8.5'); app.flush(700); assert.ok(/casing sections fromWell schematic ".*?", edited/.test(res(app)));
    // 2,000 + 1,000 ft of build to 60 degrees + 2,000 and 2,600 ft at 60 degrees
    const tvd = 2000 + 3000 / Math.PI * Math.sin(Math.PI / 3) + 1000 + 1300; put(app, survey(app, I.models(E).IN1, [[0, 0, 0], [2000, 0, 0], [3000, 60, 0], [5000, 60, 0]])); take(app); pick(app, 'in'); near(assert, st(app).tvd_ft, tvd, 0.02); all(SV, 'chosen'); assert.ok(/below it its last direction is carried on/.test(msg(app)));
    open(app); app.click('circ_scalc'); app.flush(50); all(SV, 'after a reload'); app.select('circ_tvdsrc', 'linear'); app.flush(700); all(SV, 'the same TVD, linear'); app.change('circ_tvd', '5000'); app.flush(700); none(SV, 'a TVD of the reader'); app.select('circ_tvdsrc', 'schem'); app.change('circ_s1_md', '330'); app.change('circ_s2_md', '4000'); app.change('circ_s3_md', '4900'); app.flush(700); none(SV, 'the string ends above the last station');
    // the closed plug at 5,000 ft and the production packer
    put(app, survey(app, I.models(E).IN9, VERT)); take(app); pick(app, 'host'); const P = W.WTS_schem_take.path(W.WTS_schem.store.read(), app.toWin({ flow: 'host' })), c = plain(P.closed); assert.strictEqual(c.length, 1); assert.strictEqual(c[0].inner, false);
    const OP = /shows a set packer at 7,510 ft MD\. These numbers are for a way that is open past it/, OB = /shows a plug, check valve or closed valve in the tubing at 5,000 ft MD\. These numbers/; near(assert, c[0].md, 5000, 0.5); all(OP, 'packer'); all(OB, 'plug'); near(assert, st(app).bottomsUp.string_bbl, 66.09, 0.01); app.change('circ_s1_md', '4000'); app.flush(700); none(/shows a set packer|shows a plug/, 'both below the string end');
    const U = survey(app, E.L.SAMPLES.a1.build(), VERT); I.string(U, I.TBG).rows.forEach((r) => { if (r.kind === 'packer') r.state = 'unset'; }); put(app, U); app.click('circ_calc'); app.flush(20); assert.ok(/changed since/.test(res(app)), 'the plug is gone and the packer is not set'); take(app); assert.ok(st(app).ok); none(/shows a set packer/, 'a packer that is not set');
    // metric, over a reload; a flow that moves the string end takes the TVD of the survey for no typed one
    const G6 = survey(app, I.models(E).IN6, [[0, 0, 0], [2000, 0, 0], [3000, 60, 0], [5000, 60, 0]]); G6.strings = G6.strings.filter((s) => s.role !== 'casing' || s.kind === 'surface'); W.WTS_units.setSystem('metric'); app.flush(700); put(app, G6); app.change('circ_h1_md', '3000'); app.flush(700); take(app); pick(app, 'host'); open(app); app.click('circ_scalc'); app.flush(50);
    all(/ends at 1,524 m MD: below it/, 'metric'); all(/between 609\.6 m and 2,316\.5 m MD/, 'metric'); pick(app, 'in'); assert.ok(!/TVD of/.test(msg(app)), msg(app)); near(assert, st(app).tvd_ft, tvd + 25, 0.1); all(/ends at 1,524 m MD: below it/, 'metric, the other way'); W.WTS_units.setSystem('imperial'); app.flush(700); put(app, U); take(app);
    // a record with a bad value in the new keys is refused, one without them is read
    const k = JSON.parse(v(app, 'circ_schem')); assert.ok(!('to' in k) && !('obs' in k)); [{ to: 'x' }, { to: null }, { obs: 5 }, { obs: [[1, 'z']] }].forEach((x) => { app.el('circ_schem').value = JSON.stringify(Object.assign({}, k, x)); app.click('circ_calc'); app.flush(20); assert.ok(/cannot be read any more/.test(res(app)), JSON.stringify(x)); });
  } },
  { name: 'CT10 a TVD typed for the string end before is named when it goes; no survey in the well model is said as that', wp: WP, opts: P53, run(app, assert) {
    const W = app.win, IN6 = I.models(env(app)).IN6; put(app, survey(app, IN6, VERT)); card(app); take(app); pick(app, 'host'); app.select('circ_tvdsrc', 'linear'); app.change('circ_tvd', '5000'); app.flush(700); near(assert, st(app).tvd_ft, 5000, 1e-9);
    pick(app, 'in'); assert.ok(/TVD of 5,000 ft was for the string end at 7,600 ft MD\. The string ends at 7,650 ft MD now: it is replaced by 7,650 ft from the survey of the well schematic/.test(msg(app)), msg(app)); near(assert, st(app).tvd_ft, 7650, 1e-6);
    pick(app, 'host'); assert.ok(!/TVD of/.test(msg(app)), 'the TVD of the survey is no typed one: ' + msg(app)); near(assert, st(app).tvd_ft, 7600, 1e-6);
    put(app, IN6); take(app); pick(app, 'host'); app.change('circ_tvd', '6000'); app.flush(700); pick(app, 'in'); assert.ok(/TVD of 6,000 ft was for .*: enter the TVD again/.test(msg(app)), msg(app)); assert.strictEqual(st(app), null);
    // the well model is asked for a survey that it does not have
    W.WTS_wp_model.write(app.toWin({ survey: [], strings: [] })); const was = W.WTS_wp_well.build; W.WTS_wp_well.build = () => ({ ok: false }); app.select('circ_tvdsrc', 'model'); app.flush(700);
    assert.ok(/not known: the Well Performance well model has no usable survey\. Enter the TVD/.test(res(app)), res(app)); assert.ok(!/schematic has no survey/.test(res(app) + src(app)), src(app)); assert.ok(!app.find('#circ_vert')); W.WTS_wp_well.build = was;
    app.select('circ_tvdsrc', 'linear'); app.flush(700); assert.ok(/schematic has no survey/.test(res(app)) && app.find('#circ_vert'));
  } },
  { name: 'CT11 one tubing that stands inside another: the bore of the inner pipe, the annulus around the outer one, and the fracture check on it (review of 6.1, N1)', wp: WP, opts: P53, run(app, assert) {
    const one = (up, lo) => { const M = survey(app, env(app).L.SAMPLES.a1.build(), VERT), t = I.string(M, I.TBG), S = (id, name, top, od, bore, len, k) => Object.assign({}, plain(t), { id, name, top_ft: top, pipe: { kind: 'tubing', od_in: od, id_in: bore, wt_ppf: null, grade: '', conn: '', jt_ft: null }, rows: [{ id: k, kind: 'tubing', name: 'Tubing', len_ft: len, od_in: od, id_in: bore }] }); M.lines = []; M.strings = M.strings.filter((x) => x.id !== t.id).concat([S('s901', 'Upper', 0, up[0], up[1], up[2], 'r901'), S('s902', 'Lower', lo[2], lo[0], lo[1], lo[3], 'r902')]); M.next = 1000; return M; };
    card(app); const run = (M) => { put(app, M); take(app); app.change('circ_q', '336'); app.change('circ_rho', '10'); app.change('circ_mu', '1.5'); app.change('circ_frac', '11'); app.flush(700); app.click('circ_calc'); app.flush(50); return st(app); };
    const cap = (h, od, L) => (h * h - od * od) / 1029.4 * L, M = one([2.875, 2.441, 8800], [5, 4.276, 7800, 2300]), r = run(M); assert.deepStrictEqual(sec(app), [[7800, 2.441, 2.875], [8800, 2.441, 5], [10100, 4.276, 5]]);
    near(assert, r.bottomsUp.annulus_bbl, cap(8.681, 2.875, 7700) + cap(6.184, 2.875, 100) + cap(6.184, 5, 2300), 0.01); near(assert, r.bottomsUp.annulus_bbl, 534.37, 0.01); near(assert, r.bottomsUp.string_bbl, 74.03, 0.01); near(assert, r.dpAnnulus, 650.4, 0.5); near(assert, r.ecd_ppg, 11.238, 0.002);
    assert.ok(/\u2717[^\u2713]*above the fracture EMW/.test(res(app)), res(app).slice(0, 600)); assert.ok(/Upper stands 1,000\.00 ft inside Lower/.test(msg(app)), msg(app));
    near(assert, app.win.WTS_schem.stats(app.toWin(M)).capTbg_bbl, 74.03, 0.01, 'the drawing gives the same volume');
    near(assert, run(one([2.875, 2.441, 7899], [5, 4.276, 7800, 2300])).bottomsUp.annulus_bbl, 534.37, 0.01, 'the outside of the well is the same however far the upper string goes in');
    // the same completion through the well model (NUM2-1): a row there holds one pipe, so the annulus is that of the inner one. Said in the message, the results, the trip and the report
    const W = app.win, x = plain(W.WTS_schem.wp.exportTo(app.toWin(M), app.toWin({}))); assert.ok(x.ok, JSON.stringify(x)); put(app, M); W.WTS_wp_model.write(app.toWin({ strings: x.patch.strings, survey: [[0, 0], [11000, 11000]] }));
    const say = /Upper stands 1,000 ft inside Lower: the annulus there is taken around the smaller pipe\. The annulus loss, ECD and EMW read too low/, trip = () => { app.click('circ_tab2'); app.flush(50); app.click('circ_scalc'); app.flush(50); return app.el('circ_sres').textContent; };
    app.click('circ_take'); app.flush(700); assert.deepStrictEqual(sec(app), [[8800, 2.441, 2.875], [10100, 4.276, 5]]); near(assert, st(app).dpAnnulus, 390.7, 0.5); near(assert, st(app).ecd_ppg, 10.744, 0.002);
    // the fracture check passes on numbers that read too good: no green tick
    assert.ok(!/\u2713/.test(res(app)) && /\u26a0 Not assessed, because the annulus is taken around the smaller pipe: EMW at bottom/.test(res(app)), res(app).slice(0, 900));
    assert.ok(say.test(msg(app)), msg(app)); assert.ok(say.test(res(app)), res(app).slice(0, 500)); assert.ok(say.test(trip()), 'trip'); app.click('circ_tab1'); app.flush(50); assert.ok(say.test(JSON.stringify(plain(W.WTS_reportModel.page('bottomsup')))), 'report');
    open(app); assert.ok(say.test(res(app)), 'after a reload'); app.change('circ_s1_od', '3.5'); app.flush(700); assert.ok(!say.test(res(app)), 'sections typed since are not those');
    // take from the schematic: right and not said; a well model that is not this drawing: one general line
    take(app); assert.ok(!say.test(res(app) + msg(app))); near(assert, st(app).dpAnnulus, 650.4, 0.5);
    put(app, env(app).L.SAMPLES.a1.build()); app.click('circ_take'); app.flush(700); assert.ok(!say.test(res(app)) && /A row there holds one pipe/.test(msg(app)), msg(app));
  } },
];
// recorded on the card and the engine of release 6.0 (commit 939d766)
const REC = { pump_psi: 107.88828413736961, bhp_psi: 3638.0359048231594, ecd_ppg: 9.205556439329857, report: '6791ed83c648e3f2' };
