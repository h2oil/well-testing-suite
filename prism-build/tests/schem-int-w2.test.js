// Release 6.0 wave-2 merge — the page modules, the sheet, the exports and the assembly records together (plan section 17.5)
//   IX1  the diameter factor and the drawing choice of the sheet are kept with the model: one undo step each, back after a reload; the report shows
//        the drawings chosen for the sheet
//   IX2  typed "export csv" and "print" act at the first Enter through the sheet module, and are not offered while the sheet is switched off
//   IX3  the maker of a row: typed, in the row panel, in the tally CSV beside the type or model, a change since the last revision
//   IX4  the row menu at the row and in the toolbar are one list; "Insert below" unfolds the library
//   IX5  an example keeps the issued revisions and the assembly records of the well
//   IX6  "/" goes to the box of the view that is shown; a perforation opens its section of the well data
//   IX7  one flow path to the well model: a short string is left out by name; the question "press again" holds for one schematic only
//   IX8  the axis title of the True view and the note of the labels left out never overlap
//   IX9  every example in every view, Imperial and Metric: no console error, no timer, no imperial unit in Metric
//   IX10 a cut text never ends in half a character pair; the fix of a check speaks the display unit; a stand-alone view hides the string tools
//   IX11 a text still being typed never reaches another schematic (load, outside write); a record of an earlier build reads without a repair;
//        a stand-alone view and the sheet hide the Row menu and Select
'use strict';
const UI = require('./_schem-ui.js');      // where the tools stand since 6.4

const WP = 'WSB-INT2';
const env = require('./_schem-env.js');
const { engines, plain } = env;
const KEY = 'wts_schematic';
const go = (app, r) => { app.click(app.find('#sidebar .nav-btn[data-p="' + r + '"]')); app.flush(300); };
const open = (app) => go(app, 'schematic');
const P = (app) => app.win.WTS_schem_page;
const errs = (app, assert) => { app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.deepStrictEqual(app.consoleErrors(), []); };
const load = (app, k) => { assert2(P(app).load(app.win.WTS_schem_lib.SAMPLES[k].build(), 'test')); app.flush(20); };
const assert2 = (x) => { if (!x) throw new Error('the example was not loaded'); };
const tub = (app) => P(app).model().strings.filter((s) => s.role === 'tubing')[0];
const type = (app, t) => { const c = app.el('wsb_cmd'); c.value = t; app.fire(c, 'input'); app.key(c, 'Enter'); app.flush(20); };
const wait = () => new Promise((r) => setTimeout(r, 0));
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|°F|ft\/s|ft³|ft²|ft|bbls?|lbf|lb|in²)(?![A-Za-z0-9_])/;

module.exports = [
  { name: 'IX1 the diameter factor and the drawing choice of the sheet live in the model; the report shows the chosen drawings', wp: WP, run(app, assert) {
    open(app); load(app, 'd4'); const p = P(app), figs = () => app.el('wsb_res').querySelectorAll('.wsb-fig').length;
    app.click(app.find('#wsb_tb [data-act="mode"][data-v="true"]')); app.flush(20);
    const n = p.state().undo, ex = app.find('#wsb_vm [data-vw="exag"]'); ex.value = '50'; app.fire(ex, 'change'); app.flush(20);
    assert.strictEqual(p.model().view.exag, 50); assert.strictEqual(p.state().undo, n + 1); assert.strictEqual(p.state().exag, 50);
    assert.strictEqual(figs(), 1); p.view('sheet'); app.flush(20);
    const v = app.find('[data-wsb-view="sheet"] [data-k="views"]'); assert.strictEqual(v.value, 'true', 'the sheet follows the view'); v.value = 'both'; app.fire(v, 'change'); app.flush(50);
    assert.strictEqual(p.model().sheet.views, 'both'); assert.strictEqual(figs(), 2); assert.ok(/Well along its path/.test(app.el('wsb_res').textContent) && /Well schematic/.test(app.el('wsb_res').textContent));
    const M = plain(p.model()); assert.deepStrictEqual([JSON.parse(app.win.localStorage.getItem(KEY)).view.exag, M.sheet.survey], [50, true]);
    p.undo(); app.flush(20); assert.strictEqual(p.model().sheet.views, ''); assert.strictEqual(figs(), 1); p.undo(); app.flush(20); assert.strictEqual(p.model().view.exag, null); errs(app, assert);
  } },
  { name: 'IX2 typed export and print through the sheet module at the first Enter', wp: WP, async run(app, assert) {
    open(app); load(app, 'a1'); const n = app.downloads.length, raw = app.win.localStorage.getItem(KEY);
    type(app, 'export csv'); await wait(); assert.strictEqual(app.downloads.length, n + 1); assert.ok(/_tally\.csv$/.test(app.downloads[n].filename));
    const w = app.opened.length; type(app, 'print'); assert.strictEqual(app.opened.length, w + 1); type(app, 'save as pdf'); assert.notStrictEqual(P(app).state().message, null);
    assert.strictEqual(app.win.localStorage.getItem(KEY), raw, 'nothing is changed');
    app.win.WTS_schem.FEATURES.sheet = false; go(app, 'home'); open(app); type(app, 'export csv'); assert.ok(/File menu/.test(app.el('wsb_cmd_pv').textContent)); assert.ok(!app.find('#wsb_vt_sheet')); app.win.WTS_schem.FEATURES.sheet = true;
    assert.deepStrictEqual(app.consoleErrors(), []);
  } },
  { name: 'IX3 the maker of a row in every module', wp: WP, run(app, assert) {
    open(app); load(app, 'a1'); const W = app.win, p = P(app), S = W.WTS_schem, id = tub(app).rows.filter((r) => r.kind === 'packer')[0].id;
    p.commit(S.rev.issue(p.model(), { rev: 'A' }), 'issue'); p.select([id]); app.flush(5);
    const f = app.find('#wsb_side [data-k="f:maker"]'); app.input(f, 'Example Tools'); app.fire(f, 'change'); app.flush(20);
    assert.strictEqual(S.find(p.model(), id).obj.maker, 'Example Tools'); assert.ok(plain(S.rev.diff(p.model())).changed.includes(id), 'a change since revision A');
    const c = String(W.WTS_schem_io.csv(p.model(), p.api().ctx(), {}).text || W.WTS_schem_io.csv(p.model(), p.api().ctx(), {})), rows = c.split(/\r?\n/), at = rows[0].split(',').indexOf('Maker');
    assert.ok(at > 0 && rows[0].split(',')[at + 1] === 'Type or model', rows[0]); assert.ok(rows.some((r) => r.split(',')[at] === 'Example Tools'), 'in the tally file');
    const r = W.WTS_schem_cmd.plan(p.model(), 'landing nipple at 5000 ft, maker Example Tools, serial N-9', { fmt: W.WTS_schem_fmt, sid: tub(app).id }); assert.ok(r.ok && plain(r.M2.strings.filter((s) => s.role === 'tubing')[0].rows).some((x) => x.serial === 'N-9' && x.maker === 'Example Tools')); errs(app, assert);
  } },
  { name: 'IX4 one row menu in both places; Insert below unfolds the library', wp: WP, run(app, assert) {
    open(app); load(app, 'a1'); const p = P(app), id = tub(app).rows.filter((r) => r.kind === 'packer')[0].id; p.select([id]); app.flush(5);
    const texts = (sel) => app.el('wsb_root').querySelector(sel).querySelectorAll('button').map((b) => b.textContent), bar = (() => { app.click(app.find('#wsb_side [data-act="rowmenu"]')); app.flush(5); const t = texts('#wsb_ctx'); app.key(app.find('#wsb_ctx button'), 'Escape'); app.flush(5); return t; })();      // the dots of the row panel
    app.click(app.find('#wsb_handle [aria-haspopup]')); app.flush(5); assert.strictEqual(p.state().menu, id); assert.deepStrictEqual(texts('#wsb_ctx'), bar); assert.ok(bar.length >= 10);
    app.click(app.el('wsb_ctx').querySelectorAll('button').filter((b) => /Insert below/.test(b.textContent))[0]); app.flush(5);
    assert.ok(app.find('#wsb_root .wsb-ed').classList.contains('wsb-rail-on'), 'the library is unfolded on a narrow window'); assert.strictEqual(app.win.WTS_schem_ext.lib.test.state().open, true); errs(app, assert);
  } },
  { name: 'IX5 an example keeps the revisions and the assembly records of the well', wp: WP, run(app, assert) {
    open(app); load(app, 'a1'); const W = app.win, p = P(app);
    p.commit(W.WTS_schem.rev.issue(p.model(), { rev: 'A' }), 'issue'); p.commit(W.WTS_schem_shop.create(p.model(), { name: 'Tail' }), 'record'); const a = plain(p.model());
    UI.sample(app, 'b2');
    const m = plain(p.model()); assert.notDeepStrictEqual(m.strings, a.strings); assert.deepStrictEqual([m.revs, m.asm, m.asmNext], [a.revs, a.asm, a.asmNext]); errs(app, assert);
  } },
  { name: 'IX6 the "/" key and the way from an item to the well data', wp: WP, run(app, assert) {
    open(app); load(app, 'a1'); const p = P(app), d = app.win.document, slash = () => { app.key(d.body, '/'); app.flush(5); return d.activeElement ? d.activeElement.id : ''; };
    assert.strictEqual(slash(), 'wsb_cmd'); p.view('assemblies'); app.flush(20); d.activeElement.blur(); assert.notStrictEqual(slash(), 'wsb_cmd', 'the box of the drawing is hidden here');
    app.click(app.find('#wsb_tb [data-act="sh-new"]')); app.flush(20); d.activeElement.blur(); assert.strictEqual(slash(), 'wsb_sh_cmd');
    p.view('drawing'); const pf = p.model().perfs[0]; p.select([pf.id]); app.flush(5); app.click(app.find('#wsb_side [data-act="rowwell"]')); app.flush(20);
    assert.strictEqual(p.view(), 'well'); assert.ok(app.find('#wsb_views [data-v="perfs"][aria-selected="true"]'), 'at the perforations'); errs(app, assert);
  } },
  { name: 'IX7 one flow path to the well model; the question before sending holds for one schematic', wp: WP, run(app, assert) {
    const W = app.win; assert.strictEqual(W.WTS_schem.FEATURES.wpSend, true); open(app); load(app, 'e5'); const p = P(app), x = plain(W.WTS_schem.wp.exportTo(p.model(), { fmt: W.WTS_schem_fmt }));
    assert.strictEqual(x.patch.strings.filter((s) => s.kind === 'tubing').length, 1); assert.ok(x.said.some((t) => /one flow path: Short string is left out/.test(t)), x.said.join(' | '));
    const b = () => UI.well(app).querySelector('[data-act="wpout"]'), say = () => b().textContent, sent = () => { const m = W.WTS_wp_model.read(); return m && m.well && m.well.strings ? m.well.strings.length : 0; };
    p.api().open('well', { sec: 'wp' }); app.flush(20); app.click(b()); app.flush(20); assert.ok(/Press again/.test(say())); load(app, 'a1'); p.api().open('well', { sec: 'wp' }); app.flush(20);
    assert.ok(!/Press again/.test(say()), 'another schematic asks again'); app.click(b()); app.flush(20); assert.strictEqual(sent(), 0); app.click(b()); app.flush(20); assert.strictEqual(sent(), 5); assert.deepStrictEqual(app.consoleErrors(), []);
  } },
  { name: 'IX8 the axis title of the True view and the note of the labels left out do not overlap', wp: WP, opts: false, run(app, assert) {
    const E = engines({ files: require('fs').readdirSync(env.BUILD).filter((f) => /^4\d-calc-(schem-[a-z0-9]+|tubulars|wellbore)\.js$/.test(f)).sort() }), S = E.S; let seen = 0;
    ['a1', 'd4', 'c3', 'h8'].forEach((k) => [420, 480, 600, 700, 760, 1000].forEach((w) => [420, 640, 900].forEach((h) => {
      const M = E.L.SAMPLES[k].build(), r = E.D.trueView(M, S.ctxOf(M), { width: w, height: h, zoom: 1 }), s = r.svg, t = /data-part="axis-title"><text x="([\d.-]+)"[^>]*>([^<]*)</.exec(s), m = /data-label-more="1"><text x="([\d.-]+)"[^>]*font-size="([\d.]+)"[^>]*>([^<]*)</.exec(s);
      assert.ok(t, k + ' has its axis title'); if (!m) return; seen++;
      assert.ok(+t[1] + t[2].length * 5 <= +m[1] - m[3].length * +m[2] * 0.5, k + ' ' + w + ' x ' + h + ': ' + t[2] + ' | ' + m[3]);
    }))); assert.ok(seen > 3, 'cases with labels left out: ' + seen);
  } },
  { name: 'IX9 every example in every view, both unit systems: no error, no timer, no imperial unit in Metric', wp: WP, run(app, assert) {
    const W = app.win; open(app); const p = P(app);
    [['imperial', ['a1', 'd4', 'e5']], ['metric', Object.keys(W.WTS_schem_lib.SAMPLES)]].forEach(([sys, ks]) => { W.WTS_units.setSystem(sys); app.flush(50); ks.forEach((k) => { load(app, k); const r = tub(app).rows.filter((x) => x.kind !== 'tubing')[0]; p.select([r.id]);
      Array.from(p.state().views).forEach((v) => { p.view(v); app.flush(20); const t = app.el('wsb_root').textContent; assert.ok(!/NaN|undefined|\[object/.test(t), sys + ' ' + k + ' ' + v); if (sys === 'metric') { const seen = (v === 'drawing' ? ['#wsb_view_drawing', '#wsb_rail', '#wsb_side', '#wsb_kpis', '#wsb_fit'] : (v === 'report' ? [] : ['[data-wsb-view="' + v + '"]'])).concat(['#wsb_tb', '#wsb_res']).map((q) => app.find(q).textContent).join(' | '), x = UA10.exec(seen.replace(/laid out in feet|Feet, inches|\bft or m\b/g, '')); assert.ok(!x, k + ' ' + v + ': "' + (x && x[1]) + '" near ' + (x && x.input.slice(Math.max(0, x.index - 40), x.index + 30))); } }); p.view('drawing'); }); });
    errs(app, assert);
  } },
  { name: 'IX10 half a character pair, the display unit of a fix, the shell of a view that stands alone', wp: WP, run(app, assert) {
    const W = app.win, S = W.WTS_schem; open(app); load(app, 'a1'); const p = P(app), t = 'x'.repeat(39) + '\ud83d\ude00', by = S.op.setDoc(p.model(), { by: t }); assert.ok(by.ok); assert.ok(!/[\ud800-\udbff]$/.test(by.M.doc.by), 'the cut keeps whole characters');
    W.WTS_units.setSystem('metric'); app.flush(20); const M = plain(p.model()), sid = M.strings.filter((s) => s.role === 'tubing')[0].id, pk = M.strings.filter((s) => s.role === 'tubing')[0].rows.filter((r) => r.kind === 'packer')[0].id;
    const c = { key: 'x', fixes: [{ label: 'x', op: 'updateRow', args: [sid, pk, { len_ft: 20 }] }] }, a = S.applyFix(M, c, { fmt: W.WTS_schem_fmt }); assert.ok(a.ok && a.notes.length && a.notes.every((n) => !/\bft\b/.test(n.text)), JSON.stringify(plain(a.notes))); assert.deepStrictEqual(c.fixes[0].args.length, 3, 'the check is not changed');
    const ed = app.find('#wsb_root .wsb-ed'); assert.ok(!ed.classList.contains('wsb-solo')); p.view('assemblies'); assert.ok(ed.classList.contains('wsb-solo')); p.view('tally'); assert.ok(!ed.classList.contains('wsb-solo')); errs(app, assert);
  } },
  { name: 'IX11 a typed text stays with its schematic; a record without the new keys; the string tools of the toolbar', wp: WP, run(app, assert) {
    open(app); load(app, 'a1'); const W = app.win, p = P(app), S = W.WTS_schem, typing = () => { p.select([tub(app).rows.filter((r) => r.kind !== 'tubing')[2].id]); app.flush(5); const f = app.find('#wsb_side [data-k="len_ft"]'); f.focus(); f.value = '77'; app.fire(f, 'input'); return f; };
    const want = plain(S.normalize(W.WTS_schem_lib.SAMPLES.d4.build()).M.strings); let f = typing(); load(app, 'd4'); app.flush(20); assert.deepStrictEqual(plain(p.model().strings), want); assert.strictEqual(f.value !== '77' || !f.isConnected, true);
    load(app, 'a1'); f = typing(); W.localStorage.setItem(KEY, JSON.stringify(W.WTS_schem_lib.SAMPLES.d4.build())); app.win.document.dispatchEvent(new W.CustomEvent('wts:schematic-changed', { detail: { reason: 'x' } })); app.flush(20); assert.deepStrictEqual(plain(p.model().strings), want);
    const old = plain(p.model()); delete old.view.exag; delete old.sheet.views; delete old.sheet.survey; const n = plain(S.normalize(old)); assert.deepStrictEqual(n.fixes, []); assert.deepStrictEqual([n.M.view.exag, n.M.sheet.views, n.M.sheet.survey], [null, '', true]);
    // the string tools belong to the drawing and the tally: refused with the reason on the other tabs, the line of the strings gone
    p.view('sheet'); app.flush(10); const no = UI.rows(app, '#wsb_moreb').filter((b) => /^Select several/.test(b.textContent))[0]; assert.strictEqual(no.getAttribute('aria-disabled'), 'true'); assert.ok(/on Drawing and Tally/.test(no.textContent + no.title)); assert.ok(/:not\(\[data-view="drawing"\]\):not\(\[data-view="tally"\]\) \.wsb-strs\{display:none\}/.test(app.el('wsb_css').textContent)); errs(app, assert);
  } },
];
