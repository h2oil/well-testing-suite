// Help of Build-up Surveillance: the numbers in the texts of the fields ("half of it gives 0.35 less skin") against the engine, and where ? opens.
//   HB1 one input changed at a time on the oil example: each sentence that names an effect
//   HB2 the same for the gas example and for the settings
//   HB3 what a file does without a word (day-first, bare unit, gauge unit), as the topic Data says it
//   HB4 ? in every card, result box and dialog opens the topic of its tab, also when the dialog was opened from another tab
'use strict';
const WP = 'WPHELP', J = (x) => JSON.parse(JSON.stringify(x));
const P = (app) => app.win.WTS_buildup.page, T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const open = (app, k) => { app.hook.nav('home'); app.hook.nav('buildup'); app.flush(60); if (k) { P(app).menus.example()[k === 'gas' ? 1 : 0].run(); app.flush(60); } };
const set = (app, id, v) => { const e = app.el(id); if (e.type === 'checkbox') app.check(id, v); else if (e.localName === 'select') app.select(id, v); else app.input(id, String(v)); app.flush(20); };
function run(app) { const W = app.win, i = P(app).gather().input, a = J(W.WTS_buildup.run.analyse(i)), st = P(app).state(); st.analysis = app.toWin(a); st.review = null; st.pageHash = P(app).pageHash(i); st.input = app.toWin(J(Object.assign({}, i, { record: { hash: i.record.hash } }))); W.calcBuildup(); app.flush(20);
  const t = a.tests.filter((x) => x.result), l = t[t.length - 1], tr = a.trend || {}, al = tr.alerts || {}; return { n: t.length, k: l.result.final.k, S: l.result.final.S, p: l.pExtDatum, low: t.filter((x) => x.result.confidence.ks === 'low').length, base: tr.baseline && tr.baseline.S, abs: al.absolute, delta: al.delta }; }
const near = (assert, a, b, e, m) => assert.ok(Math.abs(a - b) <= e, m + ': ' + a + ', the help says ' + b);
// change, look, change back
function tryOut(app, list, fn) { const was = list.map(([id]) => [id, app.el(id).type === 'checkbox' ? app.el(id).checked : app.el(id).value]); list.forEach(([id, v]) => set(app, id, v)); const r = run(app); fn(r); was.forEach(([id, v]) => set(app, id, v)); }
const says = (app, id, text, assert) => { const C = app.win.WTS_help.load(), t = C.guides.buildup.topics.filter((x) => x.id === id)[0]; assert.ok(JSON.stringify(t).indexOf(text) >= 0, 'the topic ' + id + ' says "' + text + '"'); };
const quiet = (app, assert) => { app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.deepStrictEqual(app.consoleErrors(), []); };

module.exports = [
  { name: 'HB1 the effect of each well value, as the help names it (oil example)', wp: WP, opts: { console: 'capture' }, timeoutMs: 180000, run(app, assert) {
    open(app, 'oil'); const o = run(app), eff = (text, list, fn) => { says(app, 'well', text, assert); tryOut(app, list, (r) => fn(r)); }, dS = (r) => r.S - o.S, fk = (r) => r.k / o.k; near(assert, o.S, 7.55, 0.005, 'skin of B11'); near(assert, o.k, 44.1, 0.05, 'k of B11');
    eff('Twice the h gives half the k and 0.35 more skin', [['bu_h', 100]], (r) => { near(assert, fk(r), 0.5, 0.01, 'h'); near(assert, dS(r), 0.35, 0.02, 'h'); }); eff('Half of it gives 0.35 less skin, k stays', [['bu_phi', 0.1]], (r) => { near(assert, dS(r), -0.35, 0.02, 'φ'); near(assert, fk(r), 1, 0.002, 'φ'); });
    eff('Twice the value gives twice the k, the skin stays', [['bu_mu', 2]], (r) => { near(assert, fk(r), 2, 0.01, 'μ'); near(assert, dS(r), 0, 0.01, 'μ'); }); eff('10 % more gives 10 % more k and 0.05 less skin', [['bu_B', 1.32]], (r) => { near(assert, fk(r), 1.1, 0.005, 'B'); near(assert, dS(r), -0.05, 0.01, 'B'); });
    eff('Twice the value gives 0.35 more skin', [['bu_ct', 20]], (r) => near(assert, dS(r), 0.35, 0.02, 'ct')); eff('gives 0.7 more skin', [['bu_rw', 0.708]], (r) => near(assert, dS(r), 0.7, 0.02, 'rw')); eff('k and skin do not need it', [['bu_re', 2000]], (r) => { near(assert, dS(r), 0, 0.001, 're'); near(assert, fk(r), 1, 0.001, 're'); });
    eff('k and skin stay', [['bu_dep_on', true], ['bu_dep_g', 9000], ['bu_dep_d', 9500]], (r) => { near(assert, r.p - o.p, 175, 0.5, 'p* at the datum'); near(assert, dS(r), 0, 0.001, 'depth'); });
    eff('4.37 of the skin of the example is then well shape', [['bu_cmp_hp', 25]], (r) => { assert.match(T(app.el('bu_s_S5')), /geometric pseudo-skin 4\.37/); assert.strictEqual(r.abs.status, 'none'); }); eff('45 degrees gives about 0.5 less skin', [['bu_cmp_theta', 45]], () => assert.match(T(app.el('bu_s_S5')), /geometric pseudo-skin -0\.48/));
    says(app, 'data', '5 h too many make a skin of 11.25', assert); tryOut(app, [['bu_pd_tz', 'fixed'], ['bu_pd_tzoff', 5]], (r) => { near(assert, r.S, 11.25, 0.01, 'wrong zone'); assert.strictEqual(r.low, 9, 'every label low'); assert.match(T(app.el('bu_s_S3')), /The offset scan prefers 5 h/); });
    says(app, 'data', '6 h instead of 0 reads 7.40', assert); tryOut(app, [['bu_pd_start', 6]], (r) => { near(assert, r.S, 7.4, 0.01, 'start hour'); assert.match(T(app.el('bu_s_S3')), /The offset scan prefers 0 h/); assert.match(T(app.el('bu_s_S11')), /10 findings need a decision/); });
    quiet(app, assert);
  } },
  { name: 'HB2 gas well and analysis settings: the effects the help names', wp: WP, opts: { console: 'capture' }, timeoutMs: 180000, run(app, assert) {
    open(app, 'gas'); const g = run(app); says(app, 'well', 'In a gas well the μ and B you type do not move k and skin', assert); tryOut(app, [['bu_mu', 0.03], ['bu_B', 0.8]], (r) => { assert.strictEqual(r.k, g.k); assert.strictEqual(r.S, g.S); }); says(app, 'well', 'A few degrees change k by less than 1 %', assert); tryOut(app, [['bu_tres', 226]], (r) => near(assert, r.k / g.k, 1, 0.01, 'temperature'));
    says(app, 'data', 'Gas wells with much condensate', assert); tryOut(app, [['bu_a_wcond', true]], (r) => assert.strictEqual(r.k, g.k));      // a dry gas: no change (the wet one: buildup-views BV19)
   
    open(app, 'oil'); const o = run(app), eff = (text, list, fn) => { says(app, 'alerts', text, assert); tryOut(app, list, fn); }; assert.strictEqual(o.delta.confirmedAt, 'B9');
    eff('1 confirms at B8 instead of B9', [['bu_t_delta', 1]], (r) => assert.strictEqual(r.delta.confirmedAt, 'B8')); eff('with 0.3 five of nine tests lose it', [['bu_i_L', 0.3]], (r) => assert.strictEqual(r.low, 5)); eff('With 1 only one test of the example is left', [['bu_i_mincyc', 1]], (r) => assert.strictEqual(r.n - r.low, 1)); eff('Immediate confirms at the first test above the limit', [['bu_t_confirm', 'immediate']], (r) => assert.strictEqual(r.delta.confirmedAt, 'B8'));
    says(app, 'alerts', 'The answer gives the value', assert); tryOut(app, [['bu_t_price', 70]], () => { app.input('bu_qa_q', 'how much production is at stake?'); app.click('bu_qa_go'); app.flush(20); assert.match(T(app.el('bu_qa_out')), /Value [\d,]+ at the entered price/); });
    says(app, 'trend', 'No test was good enough for a baseline', assert); tryOut(app, [['bu_pd_tz', 'fixed'], ['bu_pd_tzoff', 5]], () => { const t = T(app.el('bu_s_S5')); assert.match(t, /BaselineS — .*from none/); assert.match(t, /⚠ Delta skin alert: not judged, no build-up has a medium or high k\/S label\./); assert.ok(!/✓ (Delta|Absolute) skin alert/.test(t)); }); quiet(app, assert);
  } },
  { name: 'HB3 dates and units a file does not name', wp: WP, opts: { console: 'capture' }, timeoutMs: 60000, async run(app, assert) {
    open(app); const D = app.win.WTS_buildup.data, al = (df) => J(D.parseAllocation('date;oil\n05/03/2026;800', { dayFirst: df })).rows[0].date; says(app, 'data', 'Without the tick the page reads 3 May', assert); assert.strictEqual(al(false), '2026-05-03'); assert.strictEqual(al(true), '2026-03-05');
    says(app, 'data', '03/01/2026 is read as 3 January', assert); assert.strictEqual(D.sniff('time,p\n03/01/2026 00:00,1\n03/01/2026 01:00,2').timeFormat, 'dmy'); assert.strictEqual(D.sniff('time,p\n03/01/2026 00:00,1\n03/25/2026 01:00,2').timeFormat, 'mdy');
    const rows = Array.from({ length: 8 }, (x, i) => '2026-01-01T0' + i + ':00,300' + i).join('\n'), read = async (h) => { app.select('bu_src', 'paste'); app.input('bu_g_paste', h + '\n' + rows); app.click('bu_g_load'); for (let i = 0; i < 10; i++) await app.flushAsync(1); return T(app.el('bu_g_status')); }, C = app.win.WTS_help.load(), row = (l) => J(C.guides.buildup.topics[0].verdicts).filter((v) => l.indexOf(v.mark) === 0 && l.indexOf(v.match) > 0)[0];
    for (const [h, m] of [['time,pressure', '⚠ No unit'], ['time,pressure (psi)', '⚠ Pressure read as psia from a bare'], ['time,pressure (psig)', '✓ Pressure read as psig'], ['time,P (kg/cm2)', '⚠ No unit']]) { const l = await read(h); assert.strictEqual(l.indexOf(m), 0, h + ': ' + l); assert.ok(row(l), 'the help has a line for: ' + l); }
    app.input('bu_g_paste', ''); quiet(app, assert);
  } },
  { name: 'HB4 ? in a card, a result box or a form opens the topic of its tab', wp: WP, opts: { console: 'capture' }, timeoutMs: 60000, run(app, assert) {
    open(app, 'oil'); run(app); const H = app.win.WTS_help, C = H.load(), g = C.guides.buildup, at = () => H.resolve().key;
    app.findAll('#bu_body [data-wts-pane]').forEach((e) => { const p = e.getAttribute('data-wts-pane'), k = e.getAttribute('data-help'); assert.strictEqual(k, p === 'settings' ? 'alerts' : p, '#' + e.id + ' names ' + k); assert.ok(H.topicOfKey(g, k)); });
    P(app).open('trend'); app.flush(20); assert.strictEqual(at(), 'buildup:trend'); app.el('bu_t_abs').focus(); assert.strictEqual(at(), 'buildup:alerts', 'in the field of a limit'); app.el('bu_t_abs').blur();
    app.click('bu_ev_add'); app.flush(20); assert.strictEqual(at(), 'buildup:tests', 'a missed shut-in, opened from the trend'); app.click('bu_dlg_cancel'); app.flush(20); P(app).open('review'); app.flush(20); app.click(app.find('#bu_s_S9 [data-act="menu"]')); app.flush(20); assert.strictEqual(at(), 'buildup:review'); app.click('bu_dlg_cancel'); app.flush(20);
    P(app).settings(true); app.flush(20); assert.strictEqual(at(), 'buildup:alerts'); P(app).settings(false); quiet(app, assert);
  } }
];
