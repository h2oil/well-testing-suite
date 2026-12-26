// Release 6.0 lane P5 — the Assemblies view (prism-build/49-calc-schem-ui-shop.js) in the app, and the pictures of the records.
//   SU1  registered before the shell and kept by it; an empty list; a record made, typed (preview, then apply) and undone; nothing stored by looking
//   SU2  fields: Metric and decimal comma read exactly, a unit typed with the number, a refused value stays with its reason; a select follows an undo
//   SU2c a refused value stays with its reason until it is corrected; what the delete question says about serial numbers
//   SU3b a release taken back by Undo is journalled; a released record shows its release; a rise is no pass
//   SU3  release: the form, the lock (no field left), one journal entry, viewing a release; delete asks
//   SU4  hostile text escaped in the view; Metric shows no imperial token; every field and button has a name; no pinned wording
//   SU5  pictures: only a valid JPEG of the right name is stored; the model holds the name; project round trip into an empty device; New removes them; a
//        well copy shares them; an Undo of a removal finds the picture; a damaged file is refused; a picture not on the device is said
//   SU6  no store, a store that fails: no reference is made; the project module is null without pictures
//   SU7  the iPhone app: no picture button, the sheet goes to the PDF path of the app with the QR as a picture; the style rules that hide the string tools
'use strict';
const crypto = require('crypto');
const { settle } = require('./_store-helpers');
const KEY = 'wts_schematic', BAD = '<img src=x onerror=alert(1)>', FT = 0.3048;
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|°F|ft\/s|ft³|ft²|ft|bbls?|lbm|lb|in²)(?![A-Za-z0-9_])/;
const plain = (x) => JSON.parse(JSON.stringify(x));
const P = (app) => app.win.WTS_schem_page, N = (app) => app.win.WTS_schem_shop, M = (app) => P(app).model();
const rec = (app, i) => N(app).list(M(app))[i || 0], raw = (app) => app.win.localStorage.getItem(KEY);
const view = (app) => app.find('[data-wsb-ext="shop"] .wsb-ext-b');
function open(app) { app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); app.click(app.find('[data-act="view"][data-v="assemblies"]')); app.flush(20); }
// 'new' stands in the tool row (its main button on this tab)
function act(app, name, v) { const b = (name === 'new' ? app.el('wsb_tb') : view(app)).querySelectorAll('[data-act="sh-' + name + '"]').filter((x) => v == null || x.getAttribute('data-v') === String(v))[0]; if (!b) throw new Error('no button sh-' + name + ' ' + v); app.click(b); app.flush(20); }
function fld(app, at) { const e = view(app).querySelectorAll('[data-at]').filter((x) => x.getAttribute('data-at') === at)[0]; if (!e) throw new Error('no field ' + at); return e; }
function set(app, at, v) { app.input(fld(app, at), v); app.flush(20); }
function say(app, t) { const el = app.el('wsb_sh_cmd'); app.input(el, t, { change: false }); app.key(el, 'Enter'); app.flush(10); }
function make(app) { act(app, 'new'); say(app, 'pup joint 10 ft; landing nipple 2 ft; pup joint 4 ft'); app.key(app.el('wsb_sh_cmd'), 'Enter'); app.flush(20); return rec(app); }
const jpeg = (n, seed) => { const b = Buffer.alloc(n); for (let i = 0; i < n; i++) b[i] = (i * 31 + seed) & 255; b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[3] = 0xe0; return 'data:image/jpeg;base64,' + b.toString('base64'); };
const errs = (app, assert) => assert.deepStrictEqual(app.consoleErrors(), []);
async function addPic(app, d) { const r = await N(app).pics.put(d); if (!r.ok) return r; P(app).commit(N(app).addPic(M(app), rec(app).id, { id: r.id, name: 'x', kind: 'photo', w: 4, h: 3 }), 'picture'); return r; }
module.exports = [
  { name: 'SU1 the view: list, a new record typed and undone, one key', wp: 'WSB-P5', run(app, assert) {
    open(app); assert.strictEqual(app.win.WTS_schem_ext.shop.slot, 'view:assemblies'); assert.ok(/No assembly records yet/.test(view(app).textContent)); assert.strictEqual(raw(app), null, 'looking stores nothing');
    act(app, 'new'); assert.strictEqual(rec(app).no, 1); const before = raw(app); say(app, 'pup joint 10 ft; landing nipple'); assert.strictEqual(raw(app), before, 'the first Enter shows a preview'); assert.ok(/Add Pup joint, 10\.00 ft, as item 1/.test(app.el('wsb_sh_pv').textContent));
    app.key(app.el('wsb_sh_cmd'), 'Enter'); app.flush(20); assert.deepStrictEqual(plain(rec(app).rows.map((r) => r.kind)), ['pup', 'nipple']); assert.strictEqual(app.el('wsb_sh_cmd').value, '');
    say(app, 'blorp'); assert.ok(/no item called/.test(app.el('wsb_sh_pv').textContent)); P(app).undo(); app.flush(20); assert.strictEqual(rec(app).rows.length, 0); P(app).undo(); app.flush(20); assert.strictEqual(raw(app), null); assert.ok(/No assembly records yet/.test(view(app).textContent), 'the editor of a record that is gone closes');
    assert.deepStrictEqual(Array.from(Object.keys(app.win.localStorage)).filter((k) => /schem|shop/.test(k) && k !== 'wtspref_tab_schematic'), []); errs(app, assert);
  } },
  { name: 'SU2 fields in Metric, refusals, selects after an undo', wp: 'WSB-P5', run(app, assert) {
    open(app); make(app); const id = rec(app).rows[0].id, row = () => rec(app).rows[0];
    set(app, 'row|' + id + '|meas_ft|length', '3 m'); assert.ok(Math.abs(row().meas_ft - 3 / FT) < 1e-12);
    app.win.WTS_units.setSystem('metric'); app.flush(50); assert.strictEqual(fld(app, 'row|' + id + '|len_ft|length').value, '3.05', 'two decimals shown'); assert.strictEqual(row().len_ft, 10, 'and the stored length kept'); set(app, 'row|' + id + '|len_ft|length', '3.06'); assert.strictEqual(row().len_ft, 3.06 / FT);
    set(app, 'row|' + id + '|meas_ft|length', 'abc'); assert.strictEqual(fld(app, 'row|' + id + '|meas_ft|length').getAttribute('aria-invalid'), 'true'); assert.ok(Math.abs(row().meas_ft - 3 / FT) < 1e-12);
    act(app, 'pane', 'made'); set(app, 'conn|' + id + '|app|torque', '3000'); assert.ok(Math.abs(rec(app).rows[0].tqApp - 3000 / 1.35582) < 0.02);
    act(app, 'pane', 'drifted'); set(app, 'drift||special_in|size', '70'); assert.ok(Math.abs(rec(app).drift.special_in - 70 / 25.4) < 1e-9);
    app.input(fld(app, 'drift||result|text'), 'pass'); app.flush(20); assert.strictEqual(rec(app).drift.result, 'pass'); P(app).undo(); app.flush(20); assert.strictEqual(rec(app).drift.result, ''); assert.strictEqual(fld(app, 'drift||result|text').value, '');
    act(app, 'pane', 'items'); set(app, 'row|' + id + '|meas_ft|length', ''); assert.strictEqual(row().meas_ft, undefined); set(app, 'row|' + id + '|len_ft|length', ''); assert.strictEqual(row().len_ft, 3.06 / FT); errs(app, assert);
  } },
  { name: 'SU2b the decimal comma: fields and typed items', wp: 'WSB-P5', run(app, assert) {
    const W = app.win; open(app); W.WTS_units.setSystem('metric'); W.WTS_a11y.decimalComma(true); app.flush(50); assert.strictEqual(W.WTS_schem_fmt.dc(), true); act(app, 'new');
    const m = (r) => +(r.len_ft * FT).toFixed(9), t = (x) => { say(app, x); app.key(app.el('wsb_sh_cmd'), 'Enter'); app.flush(20); return plain(rec(app).rows.map((r) => [r.kind, r.lenNom ? null : m(r)])); };
    assert.deepStrictEqual(t('pup joint 3,5 m; landing nipple'), [['pup', 3.5], ['nipple', null]]); P(app).undo(); app.flush(20);
    assert.deepStrictEqual(t('2 pup joint 1,5 m, sliding sleeve'), [['pup', 1.5], ['pup', 1.5], ['sleeve', null]]); P(app).undo(); app.flush(20);
    assert.deepStrictEqual(t('pup joint 3,5 metres, 2 landing nipple, pup joint, length 2,25 m'), [['pup', 3.5], ['nipple', null], ['nipple', null], ['pup', 2.25]]);
    const id = rec(app).rows[0].id; assert.strictEqual(fld(app, 'row|' + id + '|len_ft|length').value, '3,5'); set(app, 'row|' + id + '|meas_ft|length', '3,05'); assert.strictEqual(rec(app).rows[0].meas_ft, 3.05 / FT); assert.ok(/0,45/.test(view(app).textContent)); set(app, 'row|' + id + '|meas_ft|length', '3.05'); assert.strictEqual(rec(app).rows[0].meas_ft, 3.05 / FT, 'refused or read the same, never 305');
    act(app, 'pane', 'tested'); act(app, 'tadd'); set(app, 'rec||lim_pct|num', '1,5'); assert.strictEqual(rec(app).lim_pct, 1.5); assert.strictEqual(fld(app, 'rec||lim_pct|num').value, '1,5'); errs(app, assert);
  } },
  { name: 'SU2c a refused value stays until it is corrected; ID and OD; the delete question', wp: 'WSB-P5', run(app, assert) {
    open(app); make(app); const [a, b] = rec(app).rows.map((r) => r.id), at = 'row|' + a + '|meas_ft|length', err = () => fld(app, at).parentNode.querySelector('.wsa-e').textContent;
    set(app, at, '1o.5'); assert.ok(/not a number/.test(err())); set(app, 'row|' + b + '|serial|text', 'S9'); assert.strictEqual(rec(app).rows[1].serial, 'S9');
    assert.deepStrictEqual([fld(app, at).value, fld(app, at).getAttribute('aria-invalid')], ['1o.5', 'true']); assert.ok(/not a number/.test(err())); act(app, 'pane', 'made'); act(app, 'pane', 'released'); assert.ok(/1 typed value was not accepted/.test(view(app).textContent) && /Measured length of item 1/.test(view(app).textContent));
    act(app, 'pane', 'items'); assert.strictEqual(fld(app, at).value, '1o.5'); set(app, at, ''); assert.deepStrictEqual([fld(app, at).value, fld(app, at).getAttribute('aria-invalid'), err()], ['', null, ''], 'corrected to what is stored'); set(app, at, '-3'); set(app, at, '10.5'); assert.strictEqual(rec(app).rows[0].meas_ft, 10.5); assert.strictEqual(err(), '');
    set(app, at, '99999999'); assert.ok(/between 0 and/.test(err())); act(app, 'back'); act(app, 'open', rec(app).id); assert.strictEqual(fld(app, at).value, '10.5', 'closing the record drops it');
    act(app, 'pane', 'tested'); act(app, 'tadd'); set(app, 'test|t1|p_psi|pressure', 'x'); assert.strictEqual(fld(app, 'test|t1|p_psi|pressure').value, 'x'); act(app, 'tdel', 't1'); act(app, 'tadd'); assert.strictEqual(fld(app, 'test|t1|p_psi|pressure').value, '', 'a new test under the same number'); act(app, 'pane', 'items');
    act(app, 'row', a); set(app, 'row|' + a + '|od_in|size', '3.5'); set(app, 'row|' + a + '|id_in|size', '4'); assert.ok(/not smaller than the OD/.test(view(app).querySelector('.wsa-det').textContent)); set(app, 'row|' + a + '|serial|text', 's9'); assert.ok(/2 items have a serial number that is used twice/.test(view(app).querySelector('.wsa-open').textContent));
    const S = app.win.WTS_schem; let r = S.op.addString(M(app), { role: 'tubing', name: 'Work string' }); assert.ok(r.ok, JSON.stringify(r.error)); P(app).commit(r, 'string'); const sid = M(app).strings[0].id; P(app).commit(N(app).insert(M(app), rec(app).id, sid, null, {}), 'in'); app.flush(20);
    act(app, 'back'); act(app, 'del', rec(app).id); assert.ok(/Its rows stay in Work string and get 2 serial numbers back/.test(view(app).textContent), view(app).textContent); act(app, 'del2'); assert.deepStrictEqual(plain(M(app).strings[0].rows.map((x) => [x.serial || '', x.grp || ''])), [['s9', ''], ['S9', ''], ['', '']]); errs(app, assert);
  } },
  { name: 'SU3b a release taken back by Undo, a released record changed outside, a rise', wp: 'WSB-P5', run(app, assert) {
    open(app); make(app); act(app, 'pane', 'tested'); act(app, 'tadd'); set(app, 'rec||lim_pct|num', '1'); set(app, 'test|t1|p_psi|pressure', '500'); set(app, 'test|t1|end_psi|pressure', '5000'); assert.ok(/rise over 1 %/.test(view(app).textContent) && !/within 1 %/.test(view(app).textContent));
    const J = () => app.win.WTS_audit.list({ kind: 'well' }).map((e) => e.text), rel = () => { act(app, 'pane', 'released'); app.input(fld(app, 'form||by|text'), 'K. Brown'); app.input(fld(app, 'form||role|text'), 'Supervisor'); act(app, 'rel'); return rec(app).rels[0].fp; };
    const f1 = rel(), n = J().length; P(app).undo(); app.flush(20); assert.strictEqual(rec(app).state, 'draft'); assert.strictEqual(J().length, n + 1); assert.ok(/Rev A.*taken back/.test(J()[n]) && J()[n].includes(f1) && !/Brown/.test(J()[n])); assert.ok(/taken back/.test(view(app).textContent));
    P(app).redo(); app.flush(20); assert.strictEqual(rec(app).state, 'released'); assert.strictEqual(J().length, n + 2); P(app).undo(); app.flush(20); assert.strictEqual(J().length, n + 3); act(app, 'pane', 'items'); set(app, 'row|r1|serial|text', 'Q'); const f2 = rel(); assert.notStrictEqual(f1, f2); assert.strictEqual(J().length, n + 4);
    const X = plain(JSON.parse(raw(app))); X.asm[0].rows[0].serial = 'TAMPERED'; app.win.WTS_lsSet(KEY, JSON.stringify(X)); P(app).view('drawing'); P(app).view('assemblies'); app.flush(20); app.win.WTS_schem_ext.shop.test.open(X.asm[0].id, 'items'); app.flush(20); assert.ok(!/TAMPERED/.test(view(app).textContent)); assert.ok(/changed outside this page/.test(view(app).textContent)); errs(app, assert);
  } },
  { name: 'SU3 release, lock, journal, viewing a release, delete asks', wp: 'WSB-P5', run(app, assert) {
    open(app); make(app); const n0 = app.win.WTS_audit.list({ kind: 'well' }).length; act(app, 'pane', 'released'); act(app, 'rel'); assert.ok(/who releases/.test(view(app).textContent)); assert.strictEqual(rec(app).state, 'draft');
    app.input(fld(app, 'form||by|text'), 'K. Brown'); app.input(fld(app, 'form||role|text'), 'Supervisor'); act(app, 'rel'); const a = rec(app); assert.strictEqual(a.rev, 'A'); assert.strictEqual(N(app).verify(a, 0), true);
    const J = app.win.WTS_audit.list({ kind: 'well' }); assert.strictEqual(J.length, n0 + 1); assert.ok(J[J.length - 1].text.includes(a.rels[0].fp) && !/Brown/.test(J[J.length - 1].text));
    ['items', 'made', 'drifted', 'tested', 'more'].forEach((p) => { act(app, 'pane', p); assert.strictEqual(view(app).querySelectorAll('.wsa-pane input, .wsa-pane select, .wsa-pane textarea').length, 0, p + ' is locked'); });
    act(app, 'rev'); assert.strictEqual(rec(app).state, 'draft'); act(app, 'pane', 'items'); set(app, 'row|' + a.rows[0].id + '|len_ft|length', '11'); act(app, 'pane', 'released'); act(app, 'view', 0); assert.ok(/This is Rev A as released/.test(view(app).textContent)); assert.ok(/10\.00/.test(view(app).textContent)); act(app, 'cur');
    act(app, 'back'); act(app, 'del', a.id); assert.ok(/Its number is not used again/.test(view(app).textContent)); assert.strictEqual(N(app).list(M(app)).length, 1); act(app, 'del2', a.id); assert.strictEqual(N(app).list(M(app)).length, 0); act(app, 'new'); assert.strictEqual(rec(app).no, 2); errs(app, assert);
  } },
  { name: 'SU4 hostile text, Metric tokens, names of the controls', wp: 'WSB-P5', run(app, assert) {
    open(app); make(app); const id = rec(app).rows[0].id, aid = rec(app).id; set(app, 'rec||name|text', BAD); set(app, 'row|' + id + '|serial|text', BAD); set(app, 'row|' + id + '|tag|text', BAD); act(app, 'pane', 'tested'); act(app, 'tadd'); act(app, 'fadd'); set(app, 'test|t1|p_psi|pressure', '5000'); set(app, 'test|t1|end_psi|pressure', '4990'); act(app, 'pane', 'more'); set(app, 'rec||note|long', BAD);
    app.win.WTS_units.setSystem('metric'); app.flush(50);
    const check = (w) => { const v = view(app); assert.strictEqual(v.querySelectorAll('img').filter((i) => i.getAttribute('src') === 'x').length, 0, w); assert.ok(!UA10.test(v.textContent), w + ': ' + (v.textContent.match(UA10) || [])[0]); assert.ok(!/NaN|undefined|Infinity/.test(v.textContent), w);
      v.querySelectorAll('input, select, textarea').forEach((e) => { assert.ok(e.getAttribute('aria-label') || (e.id && v.querySelector('label[for="' + e.id + '"]')), w + ' ' + e.outerHTML.slice(0, 90)); }); v.querySelectorAll('button').forEach((b) => { assert.ok(b.textContent.trim()); assert.ok(!/^(Calc|Compute|Run|Solve)/.test(b.textContent.trim())); }); assert.ok(!v.closest('.rbox')); };
    ['items', 'made', 'drifted', 'tested', 'more', 'well', 'released'].forEach((p) => { act(app, 'pane', p); check(p); }); act(app, 'pane', 'items'); act(app, 'row', id); check('details'); act(app, 'back'); check('list'); act(app, 'open', aid); errs(app, assert);
  } },
  { name: 'SU5 pictures: stored by content, project round trip, New, a well copy, Undo', wp: 'WSB-P5', opts: { idb: 'fake' }, async run(app, assert, ctx) {
    open(app); make(app); const S = N(app), W = app.win, d = jpeg(3000, 1), d2 = jpeg(4001, 2); await S.pics.load(); await settle(app);
    assert.strictEqual(W.WTS_project.payload ? W.WTS_project.payload().modules.schem_pics : undefined, undefined);
    ['data:image/png;base64,AAAA', 'data:image/svg+xml;base64,' + 'A'.repeat(200), d + '"onerror="x', jpeg(200100, 3), 5, null].forEach((x) => assert.strictEqual(S.pics.valid(x), false));
    const r = await addPic(app, d); assert.ok(r.ok && r.kept); assert.strictEqual(r.id, 'wsbp' + crypto.createHash('sha256').update(d).digest('hex').slice(0, 24)); assert.strictEqual(S.pics.get(r.id), d); assert.ok(!raw(app).includes('base64'), 'the model holds the name only'); assert.strictEqual(S.addPic(M(app), rec(app).id, { id: r.id }).ok, false, 'twice');
    act(app, 'pane', 'more'); assert.strictEqual(view(app).querySelectorAll('.wsa-pic img').length, 1); act(app, 'pdel', r.id); assert.strictEqual(rec(app).pics.length, 0); assert.strictEqual(S.pics.get(r.id), d); P(app).undo(); app.flush(20); assert.strictEqual(view(app).querySelectorAll('.wsa-pic img').length, 1, 'Undo finds it');
    const w1 = W.WTS_wells.active(), aid = rec(app).id, cr = W.WTS_wells.create('Second'); assert.ok(cr); await settle(app); app.flush(50); assert.notStrictEqual(W.WTS_wells.active(), w1); open(app); assert.strictEqual(N(app).list(M(app)).length, 0);
    assert.deepStrictEqual(Object.keys(S.pics.refs()), [r.id], 'the picture of the parked well is referred to'); assert.strictEqual(await S.pics.sweep(), 0); make(app); assert.strictEqual(rec(app).pics.length, 0); await addPic(app, d2);
    W.WTS_wells.switchTo(w1); await settle(app); app.flush(50); open(app); assert.ok(/Assembly records/.test(view(app).textContent), 'another well opens at its list'); act(app, 'open', aid); act(app, 'pane', 'more'); assert.strictEqual(view(app).querySelectorAll('.wsa-pic img').length, 1);
    const file = plain(W.WTS_project.payload()); assert.strictEqual(Object.keys(file.modules.schem_pics.pics).length, 2); assert.deepStrictEqual(file.modules.schem_pics.missing, []);
    W.WTS_project['new'](); await settle(app); await settle(app); app.flush(50); assert.strictEqual((await W.WTS_store.list('schem/')).length, 0, 'New removes the pictures');
    const b = ctx.loadApp({ idb: 'fake' }), hostile = plain(file), x = r.id; hostile.modules.schem_pics.pics['wsbp' + '0'.repeat(24)] = d; hostile.modules.schem_pics.pics['../x'] = d;
    await b.win.WTS_store.init(); const L = b.win.WTS_project.loadFromObject(hostile); await L.ready; await settle(b); assert.ok(L.loaded.includes('schem_pics')); assert.strictEqual(b.win.WTS_schem_shop.pics.get(x), d, 'the picture came with the file'); assert.strictEqual((await b.win.WTS_store.list('schem/')).length, 2, 'only pictures whose name is that of their content');
    delete file.modules.schem_pics; const L2 = b.win.WTS_project.loadFromObject(file); await L2.ready; await settle(b); assert.strictEqual(b.win.WTS_schem_shop.pics.get(x), d, 'a file without the module does not remove what its records refer to');
    const c = ctx.loadApp({ idb: 'fake' }); await c.win.WTS_store.init(); await c.win.WTS_project.loadFromObject(file).ready; await settle(c); c.click(c.find('#sidebar .nav-btn[data-p="schematic"]')); c.flush(300); c.click(c.find('[data-act="view"][data-v="assemblies"]')); c.flush(20); c.win.WTS_schem_ext.shop.test.open(rec(c).id, 'more'); assert.ok(/not on this device/.test(view(c).textContent)); assert.deepStrictEqual(plain(c.win.WTS_project.payload().modules.schem_pics.missing).length > 0, true); errs(app, assert);
  } },
  { name: 'SU6 pictures without a store', wp: 'WSB-P5', async run(app, assert) {
    open(app); make(app); const S = N(app), W = app.win, keep = W.WTS_store, put = keep.put;
    W.WTS_store = null; let r = await addPic(app, jpeg(3000, 1)); assert.strictEqual(r.ok, false); W.WTS_store = keep;
    keep.put = () => app.win.Promise.resolve({ ok: false, code: 'QUOTA' }); r = await addPic(app, jpeg(3000, 1)); assert.strictEqual(r.ok, false); assert.strictEqual(rec(app).pics.length, 0); keep.put = put;
    assert.strictEqual(W.WTS_project.payload().modules.schem_pics, undefined); r = await addPic(app, jpeg(3000, 1)); assert.strictEqual(r.kept, false); act(app, 'pane', 'more'); assert.ok(/only while the page is open/.test(view(app).textContent));
  } },
  { name: 'SU7 the iPhone app and the style rules', wp: 'WSB-P5', run(app, assert) {
    open(app); make(app); const W = app.win, X = W.WTS_schem_ext.shop; act(app, 'pane', 'more'); assert.strictEqual(view(app).querySelectorAll('input').filter((i) => i.getAttribute('type') === 'file').length, 1);
    let sent = null; W.__reportOverride = (t, h) => { sent = [t, h, W.__reportKicker]; }; act(app, 'print', ''); assert.ok(sent && /A-001 draft/.test(sent[0]) && /class="wsa-sh"/.test(sent[1])); assert.strictEqual(sent[2], 'Assembly record');
    P(app).view('drawing'); P(app).view('assemblies'); app.flush(20); assert.strictEqual(view(app).querySelectorAll('input').filter((i) => i.getAttribute('type') === 'file').length, 1, 'the app declares its camera use, so a picture can be added (plan 17.6, L-2)');
    assert.strictEqual(view(app).querySelectorAll('input').filter((i) => i.getAttribute('type') === 'file')[0].getAttribute('accept'), 'image/*', 'pictures only: a video would need a microphone text'); const N = W.WTS_schem_shop; N.iosPics = false; P(app).view('drawing'); P(app).view('assemblies'); app.flush(20); assert.strictEqual(view(app).querySelectorAll('input').filter((i) => i.getAttribute('type') === 'file').length, 0, 'the switch'); N.iosPics = true; delete W.__reportOverride;
    const css = X.test.css; assert.ok(!/position:fixed/.test(css)); assert.strictEqual(X.solo, true); assert.ok(app.find('#wsb_root .wsb-ed').classList.contains('wsb-solo'), 'the shell steps aside'); errs(app, assert);
  } }
];
