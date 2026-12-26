// Gas Lift Quick Design, Gas Deliverability & AOF and Oil Well IPR in the layout of release 6.5 (docs/UI-PLAN.md 4.4; 48-calc-perfkit.js, 49-calc-gaslift.js,
// 41-calc-gasdeliv.js, 42-calc-oilipr.js). Known answers: the worked cases of the engines (calc-gaslift, calc-new1, calc-new2) and hand sums named at the line.
//   PP1 every id of the page of 6.4 stands on the new page exactly once; tabs, menus and answers are there
//   PP2 the answers show the numbers of the worked cases, in both unit systems, and a mark where a check fails
//   PP3 the report, the CSV table and the saved page do not depend on the tab that is open, in both unit systems and with a comma as the decimal mark
//   PP4 a value out of its range is refused in words and the old one stays, in the strip, in the rows and in the table; a value that fits calculates once
//   PP5 Example, Clear the test points and Import: Undo gives every value back to the last digit, in both unit systems; with nothing to clear nothing happens
//   PP6 Take from Test Data Sheet and Take from Nodal Analysis bring the numbers of their engines, Undo gives the old ones back
//   PP7 Send to Nodal Analysis: gas and oil inflow, lift gas and valves arrive with the numbers of the page; Undo
//   PP8 the list of errors leads to the field, also on a closed tab; nothing of the last result stands beside it
'use strict';
const F = require('./_ui63-frame.js'), WP = 'WPV65C2';
const OLD = {
  gaslift: 'gl_root gl_qo gl_qw gl_gor gl_api gl_sgg gl_sgw gl_pr gl_pi gl_dperf gl_dmax gl_tub gl_rough gl_pwh gl_twh gl_bht gl_sginj gl_pko gl_pso gl_glr gl_dpv gl_dpdrop gl_gs gl_ftub gl_minsp gl_R gl_calc gl_res gl_chart',
  gasdeliv: 'gd_root gd_type gd_pr gd_pb gd_nass gd_pwfd gd_qt gd_pts gd_csv_host gd_go gd_res gd_chart ' + [1, 2, 3, 4, 5, 6].map((i) => ['k', 'q', 'pwf', 'pws'].map((k) => 'gd_' + k + i).join(' ')).join(' '),
  oilipr: 'oi_root oi_method oi_pr oi_pb oi_fe oi_pwfd oi_qt oi_prf oi_pts oi_csv_host oi_go oi_res oi_tbl oi_chart ' + [1, 2, 3, 4].map((i) => 'oi_q' + i + ' oi_pwf' + i).join(' ')
};
const R = Object.keys(OLD), T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim(), J = (o) => JSON.parse(JSON.stringify(o));
const ans = (app) => { const o = {}; app.findAll('.wts-ans .wts-a').forEach((a) => { const s = a.querySelectorAll('span,b,strong,div'), l = T(s[0]).replace(/^[✓⚠✗] /, ''); o[l] = T(a).replace(/^[✓⚠✗] /, '').slice(l.length).trim(); }); return o; };
const user = (app, id, v) => { const e = app.el(id); e.focus(); e.value = String(v); app.fire(e, 'input'); e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(30); return e; };
const canon = (app, ids) => { const o = {}; app.win.WTS_units.runCanonical(() => ids.forEach((id) => { o[id] = app.el(id).value; })); return J(o); };
const menu = (app, id, words) => { app.click(id); app.flush(20); const b = Array.from(app.el(id).nextElementSibling.querySelectorAll('button')).filter((x) => T(x).indexOf(words) === 0)[0]; if (!b) throw new Error(id + ' has no row ' + words + ': ' + T(app.el(id).nextElementSibling)); app.click(b); app.flush(200); return b; };
const note = (app) => app.findAll('.wts-msg').map(T).join(' | ');
const undo = (app) => { const b = app.findAll('.wts-msg button').filter((x) => T(x) === 'Undo')[0]; if (!b) throw new Error('no Undo: ' + note(app)); app.click(b); app.flush(50); };
const take = (app) => { const b = app.findAll('.wts-take-f button').filter((x) => /^Take/.test(T(x)))[0]; if (!b) throw new Error('no box'); const rows = app.findAll('.wts-take-r').map(T); app.click(b); app.flush(200); return rows; };
const near = (assert, a, b, tol, m) => assert.ok(Math.abs(+a - b) <= tol, m + ': ' + a + ', expected ' + b);
const imperial = (app) => app.win.WTS_units.setSystem('imperial'), both = (app, fn) => ['imperial', 'metric'].forEach((s) => { app.win.WTS_units.setSystem(s); fn(s); imperial(app); });

module.exports = [
  { name: 'PP1 every id of the page of 6.4 stands on the new page once; tabs, menus and answers are there; the tab of the hub has the name of the page', wp: WP, run(app, assert) {
    R.forEach((r) => { F.go(app, r); OLD[r].split(' ').forEach((id) => assert.strictEqual(app.findAll('[id="' + id + '"]').length, 1, r + ' #' + id));
      assert.ok(app.findAll('#pgBody [role="tab"]').every((t) => t.getAttribute('data-help')), r + ': tabs name their help'); assert.ok(app.findAll('.wts-ans .wts-a').length >= 3); });
    F.go(app, 'gaslift'); assert.deepStrictEqual(app.findAll('#pgBody [role="tab"]').map(T), ['Well and fluids', 'Lift system', 'Chart', 'Valve schedule', 'Numbers']);
    assert.strictEqual(T(app.el('pgTitle')), 'Gas Lift Quick Design'); assert.ok(app.findAll('.hub-tab').some((t) => T(t) === 'Gas Lift Quick Design'));
    app.hook.nav('home'); app.flush(3000); assert.strictEqual(app.pendingTimers(), 0);
  } },
  { name: 'PP2 the answers show the worked cases of the engines, in both unit systems; a failed check carries its mark', wp: WP, run(app, assert) {
    F.go(app, 'gaslift'); assert.deepStrictEqual(ans(app), { 'Injection point': '4,002 ft', 'Lift gas': '0.72 MMSCFD', 'Min GLR': '331 scf/STB', Valves: '3', BHP: '2,400 psig' });      // 3,000 − 1,200 / 2 = 2,400
    F.go(app, 'gasdeliv'); assert.deepStrictEqual(ans(app), { 'AOF C-n': '9,034 MSCFD', 'AOF LIT': '8,682 MSCFD', n: '0.870', C: '1.700e-2', 'q at 1,000 psia': '6,932 MSCFD', 'pwf at 5,000': '1,371 psia' });
    F.go(app, 'oilipr'); assert.deepStrictEqual(ans(app), { 'q max (AOF)': '250 BPD', 'q at 1,200 psia': '175 BPD', 'pwf at 150': '1,423 psia' });      // Vogel at x = 0.75: 1 − 0.15 − 0.45 = 0.4, 100 / 0.4 = 250
    app.win.WTS_units.setSystem('metric'); app.flush(50); const m = ans(app); assert.strictEqual(m['q max (AOF)'], '40 m³/d'); assert.strictEqual(m['q at 8,274 kPa(a)'], '28 m³/d');      // 250 × 0.158987 = 39.7
    imperial(app); user(app, 'oi_qt', 300); assert.strictEqual(ans(app)['pwf at 300'], 'above q max'); assert.ok(/✗ Target rate exceeds the maximum rate 250/.test(T(app.el('oi_res')).replace('250.0', '250')));
    F.go(app, 'gaslift'); user(app, 'gl_glr', 210); assert.ok(app.findAll('.wts-ans .wts-a').some((a) => /Lift gas/.test(T(a)) && /bad|✗/.test(a.className + a.innerHTML)), 'a GLR that does not lift is marked'); assert.ok(/does not lift/.test(T(app.el('gl_said'))));
  } },
  { name: 'PP3 report, CSV and saved page are the same from every tab, in both unit systems and with a comma as the decimal mark', wp: WP, timeoutMs: 120000, run(app, assert) {
    app.storage.setItem('wtspref_decimal_comma', '1'); const W = app.win, TABS = { gaslift: ['gaslift_chart', 'gaslift_valves', 'gaslift_numbers', 'gaslift_in_lift', 'gaslift_in_well'], gasdeliv: ['gasdeliv_plot', 'gasdeliv_table'], oilipr: ['oilipr_plot', 'oilipr_table'] };
    both(app, (sys) => R.forEach((r) => {
      F.go(app, r); const say = () => { const m = J(W.collectPageReport(app.el('pgBody'), { charts: false })); delete m.date; return JSON.stringify([m, W.WTS_resultsToCSV(W.WTS_pageResults()).replace(/Exported,[^\r\n]*/, ''), F.saved(app, r)]); };
      const first = say(); assert.ok(first.length > 1500 && !/NaN|undefined/.test(first)); TABS[r].forEach((t) => { app.click('wts_t_' + t); app.flush(30); assert.strictEqual(say(), first, sys + ' ' + t); });
    }));
  } },
  { name: 'PP4 a value out of its range is refused in words and the old one stays; a value that fits calculates once', wp: WP, run(app, assert) {
    const W = app.win, said = () => Array.from(app.document.body.children).filter((e) => !/^(script|style)$/i.test(e.tagName)).map(T).join(' ');
    F.go(app, 'gaslift'); user(app, 'gl_pwh', 99999); assert.strictEqual(canon(app, ['gl_pwh']).gl_pwh, '120'); assert.ok(/Wellhead pressure goes from 0 to 3,000 psig/.test(said()), 'strip'); assert.strictEqual(ans(app)['Injection point'], '4,002 ft');
    user(app, 'gl_pi', -3); assert.strictEqual(canon(app, ['gl_pi']).gl_pi, '2'); assert.ok(/Productivity index has to be above 0 and at most 1,000/.test(said()), 'row');
    let n = 0; const own = W.calcGasLift; W.calcGasLift = function () { n++; return own.apply(this, arguments); }; user(app, 'gl_pwh', 200); W.calcGasLift = own; assert.strictEqual(n, 1, 'one calculation'); assert.strictEqual(ans(app)['Injection point'], '3,911 ft'); assert.strictEqual(ans(app)['Min GLR'], '570 scf/STB');
    F.go(app, 'gasdeliv'); user(app, 'gd_pwf2', 40000); assert.strictEqual(canon(app, ['gd_pwf2']).gd_pwf2, '1500'); assert.ok(/pwf of point 2 has to be above 0 and at most 30,000 psia/.test(said()), 'table');
    W.WTS_units.setSystem('metric'); F.go(app, 'oilipr'); user(app, 'oi_pr', 1e6); near(assert, canon(app, ['oi_pr']).oi_pr, 2400, 1e-6, 'metric'); assert.ok(/Average reservoir pressure goes from 345 to 206,842.7|Average reservoir pressure goes from 344.7\d* to 206,84\d/.test(said()), 'the limits in the unit of the screen: ' + (/Average reservoir pressure goes[^.]*/.exec(said()) || [''])[0]);
  } },
  { name: 'PP5 Example, Clear and Import with a complete Undo in both unit systems; with nothing to clear no step', wp: WP, run(app, assert) {
    const W = app.win, ids = { gasdeliv: OLD.gasdeliv.split(' ').filter((x) => /^gd_(type|pr|pb|nass|pwfd|qt|(k|q|pwf|pws)\d)$/.test(x)), oilipr: OLD.oilipr.split(' ').filter((x) => /^oi_(method|pr|pb|fe|pwfd|qt|prf|(q|pwf)\d)$/.test(x)), gaslift: OLD.gaslift.split(' ').filter((x) => !/root|calc|res|chart/.test(x)) };
    both(app, (sys) => {
      F.go(app, 'gasdeliv'); user(app, 'gd_q1', 2500.75); user(app, 'gd_pr', 2010.123); const was = canon(app, ids.gasdeliv);
      menu(app, 'gd_more', 'Clear the test points'); assert.ok(/Test points cleared/.test(note(app))); assert.strictEqual(canon(app, ['gd_q1']).gd_q1, ''); assert.ok(!app.find('#gd_res .rrow') && !app.find('#gd_chart') && !/[✓⚠✗]/.test(app.findAll('.wts-ans .wts-a').map(T).join('')), 'nothing of the old result stands'); undo(app); assert.deepStrictEqual(canon(app, ids.gasdeliv), was, sys + ' clear');
      menu(app, 'gd_more', 'Example'); near(assert, W.WTS_state.gasdeliv.aofCn, 9033.5, 0.1, 'example'); undo(app); assert.deepStrictEqual(canon(app, ids.gasdeliv), was, sys + ' example');
      menu(app, 'gd_imp', 'Paste a table'); const h = app.el('gd_csv_host'); assert.ok(!app.el('gd_impbox').hidden); app.input(h.querySelector('textarea'), 'type,q (MMSCFD),pwf (psia)\nstab,2.6246,1700\nstab,4.1547,1500\nstab,5.4251,1300'); app.click(h.querySelector('[data-csv="import"]')); app.click(app.find('#gd_impbox [data-pk-x]')); app.flush(50);
      near(assert, canon(app, ['gd_q3']).gd_q3, 5425.1, 1e-6, 'MMSCFD read as thousands'); assert.ok(/Imported 3 test points/.test(note(app)), note(app)); undo(app); assert.deepStrictEqual(canon(app, ids.gasdeliv), was, sys + ' import');
      F.go(app, 'oilipr'); user(app, 'oi_q2', 120.5); const o = canon(app, ids.oilipr); menu(app, 'oi_more', 'Clear the test points'); assert.strictEqual(canon(app, ['oi_q2']).oi_q2, ''); undo(app); assert.deepStrictEqual(canon(app, ids.oilipr), o);
      F.go(app, 'gaslift'); user(app, 'gl_qo', 612.5); const g = canon(app, ids.gaslift); menu(app, 'gl_more', 'Example'); assert.strictEqual(+canon(app, ['gl_qo']).gl_qo, 800); undo(app); assert.deepStrictEqual(canon(app, ids.gaslift), g, sys + ' gas lift');
    });
    F.go(app, 'gasdeliv'); menu(app, 'gd_more', 'Clear the test points'); menu(app, 'gd_more', 'Clear the test points'); assert.ok(/There are no test points/.test(note(app))); assert.ok(!app.findAll('.wts-msg button').some((b) => T(b) === 'Undo'), 'no step for nothing');
  } },
  { name: 'PP6 Take from: the test points of the Test Data Sheet, the well of Nodal Analysis; greyed with the reason while there is nothing', wp: WP, run(app, assert) {
    const W = app.win, rows = [{ t: 0, whp_psig: 2000, event: { type: 'close', text: '' } }]; let t = 1;
    F.go(app, 'gasdeliv'); let m = J(W.WTS_takeFrom.menu('gasdeliv').map((x) => [x.label, x.why || ''])); assert.deepStrictEqual(m, [['Test Data Sheet', 'no gas period with a WHP on the sheet']]);
    [[3000, 1800], [5000, 1550], [7000, 1250]].forEach((s, k) => { for (let i = 0; i < 4; i++) { const r = { t: t++, choke_64: 24 + 8 * k, whp_psig: s[1], gas: { mode: 'rate', rate_mscfd: s[0] } }; if (!i) r.event = { type: k ? 'choke' : 'open', text: '' }; rows.push(r); } });
    app.storage.setItem('wts_testlog_rows', JSON.stringify({ v: 1, rows })); F.go(app, 'gasdeliv'); const all = OLD.gasdeliv.split(' ').filter((x) => /^gd_(k|q|pwf|pws)\d$/.test(x)), was = canon(app, all), want = W.WTS_testlog.toGasdeliv(null, {}); assert.ok(want.ok && want.rows.length === 3, JSON.stringify(want).slice(0, 200));
    menu(app, 'gd_take', 'Test Data Sheet'); const c = canon(app, ['gd_q1', 'gd_pwf1', 'gd_q3', 'gd_pwf3', 'gd_q4']); near(assert, c.gd_q1, 3000, 1e-6, 'q1'); near(assert, c.gd_pwf1, 1814.696, 1e-3, 'WHP 1,800 + 14.696'); near(assert, c.gd_q3, 7000, 1e-6, 'q3'); near(assert, c.gd_pwf3, 1264.696, 1e-3, 'pwf3'); assert.strictEqual(c.gd_q4, '');
    undo(app); assert.deepStrictEqual(canon(app, all), was);
    F.go(app, 'gaslift'); m = J(W.WTS_takeFrom.menu('gaslift').map((x) => [x.label, x.why || ''])); assert.deepStrictEqual(m, [['Nodal Analysis', 'no well is entered there yet']]);
    F.go(app, 'wellperf'); app.click(app.find('.wp-exs [data-ex=oil]')); app.flush(800); F.go(app, 'gaslift'); menu(app, 'gl_take', 'Nodal Analysis'); const M = W.WTS_wp_model.read ? W.WTS_wp_model.read().M || W.WTS_wp_model.read() : null, box = take(app); assert.ok(box.length >= 8, box.join('\n'));
    if (M && M.res) near(assert, canon(app, ['gl_pr']).gl_pr, M.res.pr - 14.696, 0.02, 'gauge reservoir pressure'); assert.ok(/values taken from Nodal Analysis/.test(note(app)), note(app)); undo(app); assert.strictEqual(canon(app, ['gl_pr']).gl_pr, '3000');
  } },
  { name: 'PP7 Send to Nodal Analysis: gas and oil inflow, lift gas and valves arrive there; Undo', wp: WP, run(app, assert) {
    const W = app.win, val = (id) => canon(app, [id])[id];
    F.go(app, 'gasdeliv'); menu(app, 'gd_send', 'Nodal Analysis: C and n'); take(app); assert.strictEqual(T(app.el('pgTitle')).indexOf('Well Performance') === 0 || /Nodal/.test(T(app.el('pgTitle'))), true); assert.strictEqual(val('wp_ftype'), 'gas'); assert.strictEqual(val('wp_ipr'), 'backPressure'); near(assert, val('wp_pr'), 1952, 1e-6, 'pr'); near(assert, val('wp_ip_C'), 0.0170002, 1e-6, 'C'); near(assert, val('wp_ip_n'), 0.87, 1e-4, 'n');
    F.go(app, 'gasdeliv'); menu(app, 'gd_send', 'Nodal Analysis: a and b'); take(app); assert.strictEqual(val('wp_ipr'), 'litP2'); near(assert, val('wp_ip_a'), 313.7, 0.05, 'a'); near(assert, val('wp_ip_b'), 0.014415, 1e-5, 'b');
    F.go(app, 'oilipr'); menu(app, 'oi_send', 'Nodal Analysis'); take(app); assert.strictEqual(val('wp_ftype'), 'oil'); assert.strictEqual(val('wp_ipr'), 'vogel'); near(assert, val('wp_pr'), 2400, 1e-6, 'pr'); near(assert, val('wp_ip_qmax'), 250, 1e-6, 'q max'); undo(app); assert.strictEqual(val('wp_ipr'), 'litP2');
    F.go(app, 'oilipr'); user(app, 'oi_pb', 1500); menu(app, 'oi_send', 'Nodal Analysis'); take(app); assert.strictEqual(val('wp_ipr'), 'composite'); near(assert, val('wp_ip_J'), 100 / 600, 1e-6, 'J = 100 / (2,400 − 1,800)'); near(assert, val('wp_respb'), 1500, 1e-6, 'bubble point');
    F.go(app, 'gaslift'); menu(app, 'gl_send', 'Nodal Analysis: lift gas'); take(app); assert.strictEqual(val('wp_lift'), 'gaslift'); near(assert, val('wp_gl_qinj'), 720, 1e-6, '1,200 × (800 − 200) = 720,000 scf/d'); near(assert, val('wp_gl_pinj'), 1000, 1e-6, 'P inj');
    F.go(app, 'gaslift'); menu(app, 'gl_send', 'Nodal Analysis: valves'); const v = () => J(((W.WTS_wp_model.readRaw() || {}).rec || {}).glValves || []); assert.deepStrictEqual(v().map((x) => [Math.round(x.md), x.ptro, x.kind]), [[2240, 944, 'ipo'], [3299, 932, 'ipo'], [4002, 916, 'ipo']]); undo(app); assert.strictEqual(v().length, 0);
  } },
  { name: 'PP8 the list of errors leads to the field, also on a closed tab; no result, answer or plot of before stands beside it; a new well starts clean', wp: WP, run(app, assert) {
    F.go(app, 'gaslift'); app.click('wts_t_gaslift_in_well'); const e = app.el('gl_minsp'); e.value = ''; app.fire(e, 'input'); app.fire(e, 'change'); app.flush(30); const b = app.find('#gl_res [data-go]'); assert.ok(b, T(app.el('gl_res'))); assert.ok(!app.find('#gl_res .rrow') && !app.find('#gl_chart')); assert.ok(app.findAll('.wts-ans .wts-a').every((a) => /—$/.test(T(a))));
    assert.strictEqual(T(app.el('gl_said')), ''); assert.ok(/✗|bad/.test(app.el('wts_t_gaslift_in_lift').outerHTML), 'the closed tab is marked'); app.click(b); app.flush(50); assert.strictEqual(app.el('wts_t_gaslift_in_lift').getAttribute('aria-selected'), 'true'); assert.strictEqual(app.document.activeElement.id, 'gl_minsp');
    user(app, 'gl_minsp', 300); assert.strictEqual(ans(app).Valves, '3'); assert.ok(!/✗/.test(T(app.el('wts_t_gaslift_in_lift'))));
    const id = app.win.WTS_wells.create ? app.win.WTS_wells.create('Second') : app.win.WTS_wells.add('Second'); if (app.win.WTS_wells.switchTo && id) { try { app.win.WTS_wells.switchTo(id.id || id); } catch (x) { /* create may switch by itself */ } } app.flush(300); F.go(app, 'gaslift'); assert.strictEqual(+canon(app, ['gl_minsp']).gl_minsp, 250, 'the value of the first well did not come along'); app.hook.nav('home'); app.flush(3000);
  } }
];
