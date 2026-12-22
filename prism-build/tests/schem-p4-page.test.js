// schem-p4-page.test.js — Well Schematic Builder lane P4: the Sheet view and the export entries in the app, docs/WELL-SCHEMATIC-PLAN.md sections 9, 10.
//   PP1 the view and the File entries are there; FEATURES.sheet false hides both (D12)
//   PP2 an empty model: a hint, no sheet, nothing written, an export says why
//   PP3 settings: paper, orientation and parts are undo steps; Drawing is kept; typed "paper a3 landscape" works; Metric redraws the sheets
//   PP4 title block and notes; issue a revision (one journal entry), changes since, bring back
//   PP5 file, CSV, open a file (one undo step; a bad file changes nothing); print; no button word the empty-page sweep clicks; nothing autosaved
'use strict';
const go = (app, r) => { app.win.WTS_nav(r); app.flush(300); };
const open = (app) => { go(app, 'schematic'); if (!app.el('wsb_root')) throw new Error('no page'); };
const P = (app) => app.win.WTS_schem_page;
const q = (app, s) => app.win.document.querySelector(s);
const V = '[data-wsb-ext="sheet"] ';
const load = (app, k) => { P(app).load(app.win.WTS_schem_lib.SAMPLES[k || 'd4'].build(), 't'); };
const change = (app, el, v) => { if (el.type === 'checkbox') el.checked = v; else el.value = v; el.dispatchEvent(new app.win.Event('change', { bubbles: true })); };
const click = (app, el) => el.dispatchEvent(new app.win.MouseEvent('click', { bubbles: true, cancelable: true }));
const msg = (app) => q(app, '#wsb_msg').textContent;
module.exports = [
  { name: 'PP1 the view, the File entries, the feature switch', wp: 'WSB', run(app, assert) {
    open(app); load(app); assert.ok(q(app, '#wsb_vt_sheet') && q(app, '[data-wsb-ext="sheetfile"] [data-act="sh-open"]')); assert.strictEqual(app.win.WTS_schem.FEATURES.sheet, true);
    P(app).view('sheet'); assert.ok(app.win.document.querySelectorAll(V + '.wsh-p svg').length >= 1);
    app.win.WTS_schem.FEATURES.sheet = false; go(app, 'home'); open(app); assert.ok(!q(app, '#wsb_vt_sheet') && !q(app, '[data-act="sh-pdf"]')); assert.strictEqual(app.win.WTS_schem_ext.sheet.exportAs('csv', P(app).api()), false);
  } },
  { name: 'PP2 an empty model', wp: 'WSB', run(app, assert) {
    open(app); P(app).view('sheet'); assert.ok(/No sheet yet/.test(q(app, V + '.wsh-empty').textContent)); assert.strictEqual(q(app, V + '.wsh-all').style.display, 'none');
    assert.strictEqual(app.win.WTS_schem_ext.sheet.exportAs('pdf', P(app).api()), false); assert.ok(/nothing to export/.test(msg(app))); assert.strictEqual(app.win.localStorage.getItem('wts_schematic'), null); assert.strictEqual(app.win.localStorage.getItem('wtspref_schem_sheet'), null);
  } },
  { name: 'PP3 settings', wp: 'WSB', run(app, assert) {
    open(app); load(app); P(app).view('sheet'); const cap = () => q(app, V + '.wsh-pages .wsb-cap').textContent;
    change(app, q(app, V + '[data-k="paper"]'), 'A3'); assert.strictEqual(P(app).model().sheet.paper, 'A3'); assert.ok(/A3 portrait/.test(cap()));
    change(app, q(app, V + '[data-k="land"]'), '1'); assert.ok(/A3 landscape/.test(cap())); P(app).undo(); assert.ok(/A3 portrait/.test(cap()));
    change(app, q(app, V + '[data-k="part-rows"]'), false); assert.strictEqual(P(app).model().sheet.parts.rows, false); assert.ok(!/String tally/.test(q(app, V + '.wsh-pages').textContent));
    change(app, q(app, V + '[data-k="views"]'), 'both'); assert.ok(/Along the well path/.test(q(app, V + '.wsh-pages').textContent)); assert.strictEqual(q(app, V + '[data-k="views"]').value, 'both');
    change(app, q(app, V + '[data-k="survey"]'), false); assert.ok(!/Survey \(minimum/.test(q(app, V + '.wsh-pages').textContent));
    const p = P(app), r = app.win.WTS_schem_cmd.plan(p.model(), 'paper letter landscape', { fmt: app.win.WTS_schem_fmt }); p.commit(r, 'x'); assert.ok(/Letter landscape/.test(cap()));
    app.win.WTS_units.setSystem('metric'); assert.ok(/\(m\)/.test(q(app, V + '.wsh-pages').textContent) && !/\(ft\)/.test(q(app, V + '.wsh-pages').textContent)); app.win.WTS_units.setSystem('imperial');
  } },
  { name: 'PP4 title block, notes, revisions', wp: 'WSB', run(app, assert) {
    open(app); load(app); P(app).view('sheet'); const p = P(app);
    change(app, q(app, V + '[data-k="doc-no"]'), 'WS-<1>'); change(app, q(app, V + '[data-k="doc-notes"]'), 'one\n\n two '); assert.strictEqual(p.model().doc.no, 'WS-<1>'); assert.deepStrictEqual(JSON.parse(JSON.stringify(p.model().doc.notes)), ['one', 'two']); assert.ok(q(app, V + '.wsh-pages').innerHTML.includes('WS-&lt;1&gt;'));
    const J = () => app.win.WTS_audit.list({ kind: 'well' }).length, j0 = J(); q(app, V + '[data-k="rev-desc"]').value = 'First'; click(app, q(app, V + '[data-act="sh-issue"]')); assert.strictEqual(p.model().revs.length, 1); assert.strictEqual(p.model().revs[0].desc, 'First'); assert.strictEqual(J(), j0 + 1);
    const before = JSON.stringify(p.model().strings), s = p.model().strings.filter((x) => x.role === 'tubing')[0]; p.commit(app.win.WTS_schem.op.placeAt(p.model(), s.id, { kind: 'nipple', len_ft: 2 }, 3000), 'n'); assert.ok(/1 change since revision A/.test(q(app, V + '.wsh-rev').textContent)); assert.ok(/Pending: 1 change/.test(q(app, V + '.wsh-pages').textContent));
    click(app, q(app, V + '[data-act="sh-restore"]')); assert.strictEqual(JSON.stringify(p.model().strings), before); assert.strictEqual(p.model().revs.length, 1);
  } },
  { name: 'PP5 files, print, words, autosave', wp: 'WSB', async run(app, assert) {
    open(app); load(app); P(app).view('sheet'); const p = P(app), X = app.win.WTS_schem_ext.sheet, wait = async () => { for (let i = 0; i < 6; i++) await app.flushAsync(100); };
    X.exportAs('file', p.api()); await wait(); const f = app.downloads[app.downloads.length - 1]; assert.strictEqual(f.filename, 'Example-well-D-4_schematic.wsb.json'); assert.ok(/Saved as/.test(msg(app)), msg(app));
    X.exportAs('csv', p.api()); await wait(); const c = app.downloads[app.downloads.length - 1]; assert.ok(/_tally\.csv$/.test(c.filename) && /Top MD \(ft\)/.test(String(c.content)));
    const txt = app.win.WTS_schem_io.toFile(p.model()), full = JSON.stringify(p.model()); load(app, 'a1'); const a1 = JSON.stringify(p.model());
    assert.strictEqual(X.openText('{"format":"wts-schematic","version":1,"model":{"v":1}}x', p.api()), false); assert.strictEqual(JSON.stringify(p.model()), a1); assert.strictEqual(X.openText(txt, p.api()), true); assert.strictEqual(JSON.stringify(p.model()), full); p.undo(); assert.strictEqual(JSON.stringify(p.model()), a1);
    const n = app.opened.length; X.exportAs('print', p.api()); assert.strictEqual(app.opened.length, n + 1); assert.ok(/@page\{size:210mm 297mm/.test(app.opened[n].html()));
    app.win.document.querySelectorAll('[data-wsb-ext="sheet"] button,[data-wsb-ext="sheetfile"] button').forEach((b) => assert.ok(!/^(calculate|calc|compute|run|solve)/i.test(b.textContent.trim())));
    app.win.document.querySelectorAll(V + 'input,' + V + 'select,' + V + 'textarea').forEach((e) => assert.ok(!e.id && e.closest('[data-no-persist]') && e.closest('.rp-skip') && (e.getAttribute('aria-label') || e.closest('label'))));
  } },
];
