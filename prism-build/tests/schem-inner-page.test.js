// schem-inner-page.test.js — Well Schematic Builder: a string inside the tubing on the page, in the exports and in the hand-off (docs/WELL-SCHEMATIC-PLAN.md
// sections 19.6, 19.8 to 19.10; base models and hand numbers tests/_schem-inner.js). Controls that MAKE such a string are there only with
// FEATURES.velocityTemplate; what a stored `in` shows does not depend on it. The typed commands themselves are tests of schem-inner-cmd.
//   ING1  add, change and remove through the dialog, one undo step each; presets; the shoe stays with its nipple when the end moves
//   ING2  refusals in the form: too wide, no size, no depth, inside a valve, overlap; nothing is changed
//   ING3  the library card opens the form; a string inside takes the template of its own kind only
//   ING4  a drop goes to the active string of the pair where it reaches that depth; the hang-off row moves the top; a press in the True view
//   ING5  tile, report, tally, CSV, workbook and sheet; without `in` the old words
//   ING6  Metric: no imperial unit in the form, the report block, the sheet and the workbook
//   ING7  the hand-off question: a choice first, then two presses; the choice goes with the schematic it was given for
//   ING8  with the feature off nothing offers a string inside another one
'use strict';
const UI = require('./_schem-ui.js');      // where the tools stand since 6.4
const I = require('./_schem-inner.js');
const { plain } = require('./_schem-env.js');
const WP = 'WSB-INNER', T = I.TBG, V = 's100';
const K = 0.000971426;                                        // bbl/ft per in² (plan 19.4)
const cap = (d) => d * d * K;
const go = (app, r) => { app.win.WTS_nav(r); app.flush(300); };
const P = (app) => app.win.WTS_schem_page;
const q = (app, s) => app.win.document.querySelector(s);
const qa = (app, s) => Array.from(app.win.document.querySelectorAll(s));
const S = (app) => app.win.WTS_schem;
const D = '#wsb_dlg ';
const env = (app) => ({ S: app.win.WTS_schem, L: app.win.WTS_schem_lib });
const open = (app, M, off) => { S(app).FEATURES.velocityTemplate = !off; go(app, 'home'); go(app, 'schematic'); if (M) { P(app).load(plain(M), 't'); app.flush(20); } };
const click = (app, el) => { if (!el) throw new Error('no such control'); el.dispatchEvent(new app.win.MouseEvent('click', { bubbles: true, cancelable: true })); app.flush(5); };
const act = (app, name, v, scope) => click(app, q(app, (scope || '#wsb_root ') + '[data-act="' + name + '"]' + (v == null ? '' : '[data-v="' + v + '"]')));
const type = (app, k, v) => { const e = q(app, D + '[data-k="' + k + '"]'); if (!e) throw new Error('no field ' + k); e.value = v; e.dispatchEvent(new app.win.Event('input', { bubbles: true })); app.flush(2); };
const pick = (app, k, v) => { const e = q(app, D + '[data-k="' + k + '"]'); if (!e) throw new Error('no list ' + k); e.value = v; if (e.value !== v) throw new Error('no option ' + v + ' in ' + k); e.dispatchEvent(new app.win.Event('change', { bubbles: true })); app.flush(2); };
const val = (app, k) => (q(app, D + '[data-k="' + k + '"]') || {}).value;
const live = (app) => q(app, D + '[data-wsb-live]').textContent;
const msg = (app) => q(app, '#wsb_msg').textContent;
const strs = (app) => P(app).model().strings;
const str = (app, name) => strs(app).filter((s) => s.name === name)[0];
const dep = (app, id) => S(app).depths(P(app).model(), null).byString[id];
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b);
const a1 = (app) => app.win.WTS_schem_lib.SAMPLES.a1.build();
const row = (app, box, label) => { const r = qa(app, box + ' .rrow').filter((x) => x.querySelector('.rl').textContent === label)[0]; return r ? r.querySelector('.rv').textContent : null; };
const boxOf = (app, title) => qa(app, '#wsb_res .rbox').filter((b) => (b.querySelector('.rbox-title') || {}).textContent === title)[0];
const TITLE = 'Velocity string \u2014 inside Tubing';

module.exports = [
  { name: 'ING1 add, change and remove a string inside the tubing through the dialog', wp: WP, run(app, assert) {
    open(app, a1(app)); const p = P(app), before = JSON.stringify(p.model()), n0 = strs(app).length;
    act(app, 'addstr', 'inner'); assert.strictEqual(q(app, D + '.wsb-ext-t').textContent, 'String inside the tubing');
    assert.deepStrictEqual([val(app, 'what'), val(app, 'host'), val(app, 'hang'), val(app, 'top'), val(app, 'eq')], ['vel', T, 'sealed', '316', 'tpl'], 'presets: below the valve, in a hang-off packer');
    const sizes = qa(app, D + '[data-k="size"] option').map((o) => o.value); assert.ok(sizes.includes('1.9|2.9') && !sizes.some((s) => /^(3\.5|2\.875)\|/.test(s)), 'only sizes below 2.867 in: ' + sizes.join(' '));
    assert.ok(/no size yet/.test(live(app)));
    pick(app, 'size', '1.9|2.9'); assert.ok(/Pipe \(Velocity string, row 1\) against Tubing: OD 1\.9 in, tightest known bore 2\.867 in/.test(live(app)), live(app)); assert.ok(!/cannot close/.test(live(app)));
    pick(app, 'hang', 'wellhead'); assert.ok(/cannot close on it/.test(live(app)), live(app)); assert.ok(!q(app, D + '[data-k="top"]')); pick(app, 'hang', 'sealed');
    type(app, 'top', '330'); type(app, 'bot', '7000'); assert.strictEqual(val(app, 'size'), '1.9|2.9', 'what was picked stays');
    act(app, 'addgo', null, D); const s = str(app, 'Velocity string'); assert.ok(s, msg(app)); assert.strictEqual(s.in, T); assert.strictEqual(q(app, '#wsb_dlg').style.display, 'none');
    assert.deepStrictEqual([s.kind, s.rows[0].kind, s.pipe.od_in, s.pipe.id_in, s.pipe.kind], ['tubing', 'hangpack', 1.9, 1.61, 'tubing']); near(assert, dep(app, s.id).top, 330, 1e-6, 'top'); near(assert, dep(app, s.id).bot, 7000, 1e-6, 'end');
    assert.strictEqual(p.api().sid(), s.id, 'the new string is active'); p.undo(); assert.strictEqual(JSON.stringify(p.model()), before, 'one undo step'); p.redo();
    // change: a new end keeps nipple, joint and shoe as they are; the hang-off keeps the end
    const tail = () => str(app, 'Velocity string').rows.slice(-3).map((r) => r.kind + ' ' + r.len_ft).join(), t0 = tail();
    p.api().setSid(s.id); act(app, 'chstr'); assert.strictEqual(q(app, D + '.wsb-ext-t').textContent, 'Change Velocity string'); assert.strictEqual(val(app, 'in'), T); assert.ok(/Hang-off depth/.test(q(app, D + '.wsb-form').textContent));
    type(app, 'bot', '6500'); act(app, 'addgo', null, D); near(assert, dep(app, s.id).bot, 6500, 1e-6, 'a shallower end'); near(assert, dep(app, s.id).top, 330, 1e-6, 'top stays'); assert.strictEqual(tail(), t0, 'the shoe track is the same');
    act(app, 'chstr'); type(app, 'name', 'Siphon'); type(app, 'top', '400'); type(app, 'bot', '7200'); act(app, 'addgo', null, D);
    const x = str(app, 'Siphon'); assert.ok(x && x.in === T, msg(app)); near(assert, dep(app, x.id).top, 400, 1e-6, 'hang-off'); near(assert, dep(app, x.id).bot, 7200, 1e-6, 'end'); assert.strictEqual(tail.call ? x.rows.slice(-3).map((r) => r.kind + ' ' + r.len_ft).join() : '', t0);
    act(app, 'chstr'); act(app, 'addgo', null, D); assert.ok(/Nothing was changed/.test(msg(app))); 
    type(app, 'dia', '1.66'); assert.ok(val(app, 'idi') !== '1.61', 'the ID follows the size: ' + val(app, 'idi')); act(app, 'addgo', null, D); assert.strictEqual(str(app, 'Siphon').pipe.od_in, 1.66); assert.notStrictEqual(str(app, 'Siphon').pipe.id_in, 1.61); p.undo();
    act(app, 'chstr'); pick(app, 'in', ''); act(app, 'addgo', null, D); assert.ok(!('in' in str(app, 'Siphon')), 'taken out of the tubing'); p.undo();
    // the bar under the figures lands it the same way
    UI.land(app, '6900'); near(assert, dep(app, x.id).bot, 6900, 1e-6, 'land here'); assert.strictEqual(str(app, 'Siphon').rows.slice(-3).map((r) => r.kind + ' ' + r.len_ft).join(), t0); p.undo();
    // remove: the string alone at once; the tubing asks
    p.api().setSid(x.id); act(app, 'rmstr'); assert.strictEqual(strs(app).length, n0); p.undo();
    p.api().setSid(T); act(app, 'rmstr'); assert.strictEqual(strs(app).length, n0 + 1, 'asked first'); assert.ok(/Siphon hangs inside Tubing\. Remove it too\?/.test(q(app, '#wsb_ask').textContent)); act(app, 'cutno'); assert.strictEqual(q(app, '#wsb_ask').style.display, 'none'); assert.strictEqual(strs(app).length, n0 + 1);
    act(app, 'rmstr'); act(app, 'rmkeep'); assert.ok(!str(app, 'Tubing') && str(app, 'Siphon') && !str(app, 'Siphon').in); assert.ok(/was inside Tubing, which is gone/.test(msg(app)), msg(app)); p.undo();
    p.api().setSid(T); act(app, 'chstr'); act(app, 'rmstr2', null, D); act(app, 'rmboth'); assert.ok(!str(app, 'Tubing') && !str(app, 'Siphon')); p.undo(); assert.ok(str(app, 'Tubing') && str(app, 'Siphon').in === T, 'one undo step');
    // coiled tubing: a job, bare pipe from the wellhead, typed sizes in any unit
    act(app, 'rmstr'); act(app, 'cutno'); p.api().setSid(str(app, 'Siphon').id); act(app, 'rmstr'); act(app, 'addstr', 'inner'); pick(app, 'what', 'ct');
    assert.deepStrictEqual([val(app, 'size'), val(app, 'hang'), val(app, 'eq')], [app.win.WTS_ctpipe ? 'ctp' : 'other', 'wellhead', 'bare']); pick(app, 'size', 'other'); type(app, 'dia', '50 mm'); type(app, 'idi', '40 mm'); type(app, 'bot', '2100 m'); act(app, 'addgo', null, D);
    const c = str(app, 'Coiled tubing'); assert.ok(c, msg(app)); assert.deepStrictEqual([c.kind, c.pipe.kind, c.rows.length], ['work', 'ct', 1]); near(assert, c.pipe.od_in, 50 / 25.4, 1e-9, 'OD'); near(assert, c.pipe.id_in, 40 / 25.4, 1e-9, 'ID'); near(assert, dep(app, c.id).bot, 2100 / 0.3048, 1e-6, 'end');
  } },
  { name: 'ING2 what the form refuses, with its reason; nothing is changed', wp: WP, run(app, assert) {
    open(app, a1(app)); const p = P(app), before = JSON.stringify(p.model()), same = (m) => assert.strictEqual(JSON.stringify(p.model()), before, m);
    act(app, 'addstr', 'inner'); act(app, 'addgo', null, D); same('no size'); assert.ok(/Pick a size/.test(msg(app)));
    pick(app, 'size', 'other'); act(app, 'addgo', null, D); assert.ok(/Give the OD/.test(msg(app))); type(app, 'dia', '3.5'); assert.ok(/3-1\/2" does not go inside Tubing \(tightest bore 2\.867 in\)\. Pick a smaller size\./.test(live(app)), live(app));
    type(app, 'bot', '7000'); act(app, 'addgo', null, D); same('too wide'); assert.ok(/does not go inside Tubing/.test(msg(app))); assert.strictEqual(q(app, D + '[data-k="dia"]').getAttribute('aria-invalid'), 'true');
    type(app, 'dia', '1.9'); type(app, 'idi', '2'); act(app, 'addgo', null, D); same('ID'); assert.ok(/ID must be smaller/.test(msg(app))); type(app, 'idi', '1.61');
    type(app, 'top', '312'); act(app, 'addgo', null, D); same('inside the valve'); assert.ok(/first depth below it is 316\.00 ft/.test(msg(app)), msg(app));
    type(app, 'top', '330'); type(app, 'bot', ''); act(app, 'addgo', null, D); same('no end'); assert.ok(/depth of its end/.test(msg(app))); type(app, 'bot', '300'); act(app, 'addgo', null, D); same('end above'); assert.ok(/deeper than the top/.test(msg(app)));
    type(app, 'bot', '7000'); act(app, 'addgo', null, D); assert.ok(str(app, 'Velocity string')); act(app, 'addstr', 'inner'); pick(app, 'size', 'none'); type(app, 'bot', '6000'); assert.ok(/already inside Tubing from 330/.test(live(app)), live(app)); const b2 = JSON.stringify(p.model()); act(app, 'addgo', null, D); assert.strictEqual(JSON.stringify(p.model()), b2); assert.ok(/already inside Tubing/.test(msg(app)));
    open(app); P(app).load(null, 't'); assert.strictEqual(q(app, '#wsb_addin').getAttribute('aria-disabled'), 'true'); assert.ok(/add the tubing first/.test(q(app, '#wsb_addin').textContent)); 
  } },
  { name: 'ING3 the library card opens the form; a string inside gets what belongs in there', wp: WP, run(app, assert) {
    open(app, a1(app)); const R = '[data-wsb-ext="lib"] ', tb = JSON.stringify(str(app, 'Tubing'));
    P(app).api().setSid(T); act(app, 'libpane', 'tpl', R); const c = q(app, R + '[data-act="libinner"]'); assert.ok(c && /Adds a new string inside Tubing/.test(c.textContent)); assert.ok(!q(app, R + '[data-v="t:velocity"]'), 'never a replacement of the tubing');
    click(app, c); assert.strictEqual(q(app, D + '.wsb-ext-t').textContent, 'String inside the tubing'); assert.strictEqual(val(app, 'host'), T); pick(app, 'size', '1.9|2.9'); type(app, 'bot', '7000'); act(app, 'addgo', null, D); assert.ok(str(app, 'Velocity string')); assert.strictEqual(JSON.stringify(str(app, 'Tubing')), tb, 'the tubing is untouched');
    assert.deepStrictEqual(qa(app, R + '[data-act="libtpl"]').map((x) => x.getAttribute('data-v')).filter((v) => v !== 't:velocity' && v !== 't:ctclean'), []); assert.ok(q(app, R + '[data-v="t:velocity"]'));
    // the template on a string that is inside already keeps the way it hangs
    [['hangslip', 'hangslip'], ['hangpack', 'hangpack'], ['pup', 'pipe']].forEach(([k, want]) => {
      const M = plain(I.models(env(app)).IN1); I.rowOf(M, 'r101').kind = k; P(app).load(M, 't'); P(app).api().setSid(V); app.flush(5); if (!q(app, R + '[data-act="libtpl"]')) act(app, 'libpane', 'tpl', R); act(app, 'libtpl', 't:velocity', R); act(app, 'libtplgo', null, R);
      const s = str(app, 'Velocity string'); assert.strictEqual(s.rows[0].kind, want === 'pipe' ? 'tubing' : want, k); assert.strictEqual(s.in, T); near(assert, dep(app, V).top, 330, 1e-6, k + ' top'); near(assert, dep(app, V).bot, 7000, 1e-6, k + ' end');
    });
    P(app).load(plain(I.models(env(app)).IN1), 't'); P(app).api().setSid(V);
    const quick = qa(app, R + '.wsb-l-t').map((x) => x.getAttribute('data-v')); assert.ok(quick.includes('hangpack') && quick.includes('nipple') && !quick.includes('packer') && !quick.includes('sleeve'), quick.join());
    const chips = qa(app, '#wsb_chips [data-v]').map((x) => x.getAttribute('data-v')); assert.ok(chips.some((x) => /^velocity string to \d+ ft$/.test(x)) && chips.includes('pull the velocity string') && !chips.some((x) => /packer|sleeve/.test(x)), chips.join(' | '));
    // the other forms leave the template out, which makes a string inside another one
    act(app, 'addstr', 'tubing'); assert.ok(!qa(app, D + '[data-k="tpl"] option').some((o) => o.value === 'velocity')); assert.ok(!qa(app, D + '[data-v="velocity"]').length);
    app.win.WTS_schem_ext.start && P(app).api().open('start', { path: 'string' }); assert.ok(!q(app, D + '[data-v="velocity"]'), 'the start wizard');
  } },
  { name: 'ING4 a drop, a drag of the hang-off and a press follow the active string of the pair', wp: WP, run(app, assert) {
    open(app, I.models(env(app)).IN1); const p = P(app), on = (r) => S(app).find(p.model(), r.sel[0]).sid;
    p.api().setSid(T); let r = p.dropAt({ kind: 'nipple' }, 5000, { sid: V }); assert.strictEqual(on(r), T, 'the tubing is active'); p.undo();
    p.api().setSid(V); r = p.dropAt({ kind: 'nipple' }, 5000, { sid: T }); assert.strictEqual(on(r), V, 'the string inside is active'); p.undo(); r = p.dropAt({ kind: 'nipple' }, 200, { sid: V }); assert.strictEqual(on(r), T, 'above the hang-off there is only the tubing'); p.undo();
    p.api().setSid(V); assert.strictEqual(p.api().drag.on(T, 7300), T, 'below its end too'); const c = strs(app).filter((s) => s.role === 'casing')[0].id; assert.strictEqual(p.api().drag.on(c, 100), c, 'another string is not of the pair');
    p.dropAt({ id: 'r101' }, 500); near(assert, dep(app, V).top, 500, 1e-6, 'the hang-off row moves the top'); near(assert, dep(app, V).bot, 7000, 1e-6, 'its end stays'); assert.strictEqual(str(app, 'Velocity string').rows[0].kind, 'hangpack'); p.undo();
    r = p.dropAt({ id: 'r103' }, 6000); assert.ok(r.ok); near(assert, dep(app, V).top, 330, 1e-6, 'another row moves as before'); p.undo();
    // the fit box of a row names the string it stands in; below the tubing it is the casing
    const ttl = () => (q(app, '[data-wsb-ext="row"] .wsb-r-fh') || {}).textContent; p.select(['r102']); app.flush(10); assert.ok(/^Fit in Tubing/.test(ttl()), ttl()); assert.ok(/not fully checked/.test(ttl())); p.select(['r15']); app.flush(10); assert.ok(/^Fit in the casing/.test(ttl()), ttl());
    P(app).load(plain(I.models(env(app)).IN6), 't'); app.flush(10); p.select(['r103']); app.flush(10); assert.ok(/^Fit in the casing/.test(ttl()), 'the packer below the tubing: ' + ttl());
    // True view: a press at a depth is for the active string where it has that depth, else for the other one, whichever of the two is under the pointer
    P(app).load(plain(I.models(env(app)).IN1), 't'); p.commit(S(app).op.setView(p.model(), { mode: 'true' }), 'x'); app.flush(20);
    const cv = app.el('wsb_canvas'), svg = q(app, '#wsb_canvas svg'), w = +svg.getAttribute('width'), h = +svg.getAttribute('height'); cv.getBoundingClientRect = () => ({ left: 0, top: 0, right: w, bottom: h, width: w, height: h, x: 0, y: 0 });
    const at = (md) => { let b = null; for (let y = 4; y < h; y += 3) for (let x = 4; x < w; x += 6) { const z = p.api().mdAt(x, y), d = z ? Math.abs(z.md - md) : 1e9; if (!b || d < b.d) b = { x, y, d }; } return b; };
    const press = (md, on, under) => { p.api().setSid(on); p.select([]); app.flush(5); const b = at(md), g = under ? q(app, '#wsb_canvas [data-wsb="row"][data-id="' + under + '"]') : q(app, '#wsb_canvas svg'); g.dispatchEvent(new app.win.MouseEvent('click', { bubbles: true, cancelable: true, clientX: b.x, clientY: b.y })); app.flush(5); const id = p.api().sel()[0]; return id ? S(app).find(p.model(), id).sid : null; };
    assert.deepStrictEqual([press(5000, T, 'r102'), press(5000, V, 'r102'), press(5000, V, 'r16'), press(5000, T, 'r16')], [T, V, V, T]); assert.deepStrictEqual([press(150, V, 'r14'), press(7300, V, 'r16'), press(5000, V, null)], [T, T, V]);
  } },
  { name: 'ING5 the numbers and names in the tiles, the report, the tally and the files; without such a string everything reads as before', wp: WP, run(app, assert) {
    open(app, I.models(env(app)).IN1, true); const p = P(app), kpi = () => q(app, '#wsb_fit .wsb-f-l').textContent + q(app, '#wsb_fit [data-k="bottom"]').value;      // the field of the facts line
    p.api().setSid(V); assert.strictEqual(kpi(), 'Bottom of Velocity string7000'); p.api().setSid(T); assert.strictEqual(kpi(), 'Bottom of Tubing7600');
    assert.strictEqual(row(app, '#wsb_res', 'Bottom of the tubing'), '7,600.00 ft'); assert.strictEqual(row(app, '#wsb_res', 'Bottom of the inner string'), null);
    const b = boxOf(app, TITLE); assert.ok(b, 'the block'); const R = Array.from(b.querySelectorAll('.rrow')).map((x) => [x.querySelector('.rl').textContent, x.querySelector('.rv').textContent]), v = (k) => (R.filter((x) => x[0] === k)[0] || [])[1];
    const L = 6670, inn = cap(1.61) * L, ann = (cap(2.992) - cap(1.9)) * L, up = cap(2.992) * 330, low = cap(2.992) * 600, f2 = (x) => x.toFixed(2) + ' bbl';
    assert.deepStrictEqual(R.slice(0, 2), [['Liquid in the tubing with the string in', f2(inn + ann + up + low)], ['Pipe metal displaced', f2((cap(1.9) - cap(1.61)) * L)]]);
    assert.deepStrictEqual([v('Inside the string'), v('Between the string and Tubing'), v('Tubing above the string'), v('Tubing below the string'), v('Bore of Tubing without the string')], [f2(inn), f2(ann), f2(up), f2(low), f2(cap(2.992) * 7600)]);
    const A = (d) => Math.PI / 4 * d * d; assert.deepStrictEqual([v('Flow area in the string'), v('Flow area between the strings')], [A(1.61).toFixed(3) + ' in\u00b2', (A(2.992) - A(1.9)).toFixed(3) + ' in\u00b2']);
    assert.ok(v('Hangs') === 'at 330.00 ft, sealed hang-off'); assert.deepStrictEqual([v('Ends'), v('End above the top perforation')], ['at 7,000.00 ft', '2,850.00 ft']); assert.strictEqual(v('Weight carried by'), 'Tubing at 330.00 ft'); assert.ok(/screening/.test(b.textContent));
    assert.ok(boxOf(app, 'String tally \u2014 Velocity string, inside Tubing') && boxOf(app, 'String tally \u2014 Tubing'));
    p.api().setSid(V); p.view('tally'); assert.ok(/Velocity string, inside Tubing/.test(q(app, '[data-wsb-ext="tally"]').textContent));
    const X = app.win.WTS_schem_io, F = app.win.WTS_schem_fmt, ctx = p.api().ctx(), csv = X.csv(p.model(), ctx, {}).trim().split('\r\n').map((l) => l.split(',')), wb = plain(X.book(p.model(), ctx, { fmt: F, client: {} }));
    assert.strictEqual(csv[0][csv[0].length - 1], 'Inside'); assert.ok(csv.filter((l) => l[0] === 'Velocity string').every((l) => l[l.length - 1] === 'Tubing') && csv.filter((l) => l[0] === 'Tubing').every((l) => l[l.length - 1] === ''));
    const info = wb.sheets.filter((s) => s.name === 'Information')[0].rows, get = (k) => (info.filter((r) => r[0] === k)[0] || [])[1]; near(assert, get('Liquid in the tubing with the string in').v, inn + ann + up + low, 1e-4, 'workbook'); near(assert, get('Bottom of Velocity string, inside Tubing, MD').v, 7000, 1e-6, 'workbook'); assert.strictEqual(get('Inner string bottom MD'), undefined); assert.ok(get('Volume of the tubing bore (screening)'));
    const sh = app.win.WTS_schem_sheet.build(p.model(), ctx, { fmt: F, date: '2026-12-22', client: {} }), tx = sh.sheets.map((s) => s.svg).join('').replace(/<[^>]+>/g, '|'); ['Velocity string \u2014 inside Tubing', 'Tubing bottom', 'Tubing bore volume', 'inside Tubing'].forEach((t) => assert.ok(tx.includes(t), t)); assert.ok(!tx.includes('Inner string bottom'));
    // a pasted CSV of it reads back
    const back = app.win.WTS_schem_cmd.readTable(X.csv(p.model(), ctx, {}).split('\r\n').filter((l, i) => i === 0 || /^Velocity string/.test(l)).join('\n'), { fmt: F }); assert.strictEqual(back.rows.length, str(app, 'Velocity string').rows.length, JSON.stringify(back.warnings || back.error));
    // no size: the block says which one is missing; a job from the wellhead; two names of one kind
    P(app).load(plain(I.models(env(app)).IN4), 't'); assert.ok(/No volumes or flow areas: Velocity string has no outside diameter \(row 2\)/.test(boxOf(app, TITLE).textContent), boxOf(app, TITLE).textContent);
    P(app).load(plain(I.models(env(app)).IN5), 't'); assert.ok(/from the wellhead/.test(boxOf(app, 'Coiled tubing \u2014 inside Tubing').textContent));
    // without `in` the words are the old ones
    P(app).load(plain(a1(app)), 't'); assert.strictEqual(kpi(), 'Bottom of Tubing7600'); assert.strictEqual(row(app, '#wsb_res', 'Bottom of the inner string'), '7,600.00 ft'); assert.ok(!qa(app, '#wsb_res .rbox-title').some((x) => /inside/.test(x.textContent))); assert.ok(!/Inside/.test(X.csv(p.model(), p.api().ctx(), {}).split('\r\n')[0]));
  } },
  { name: 'ING6 Metric: no imperial unit in the form, the block, the sheet and the workbook', wp: WP, run(app, assert) {
    app.win.WTS_units.setSystem('metric'); open(app, I.models(env(app)).IN1); const p = P(app), X = app.win.WTS_schem_io, F = app.win.WTS_schem_fmt;
    const IMP = /\d\s*(ft|in|lb|bbl|psi|lb\/ft)(?![A-Za-z])|\((ft|in|lb|bbl|psi|lb\/ft)[,)]|in\u00b2/, clean = (t, m) => { const h = IMP.exec(t); assert.ok(!h, m + ': ' + (h && t.slice(Math.max(0, h.index - 60), h.index + 40))); };
    [['IN1', TITLE], ['IN3', TITLE], ['IN5', 'Coiled tubing \u2014 inside Tubing'], ['IN6', TITLE]].forEach(([k, title]) => {
      p.load(plain(I.models(env(app))[k]), 't'); app.flush(5); const t = boxOf(app, title).textContent; clean(t, k + ' block'); assert.ok(/mm\u00b2/.test(t) && /m\u00b3/.test(t), k);
      const sh = app.win.WTS_schem_sheet.build(p.model(), p.api().ctx(), { fmt: F, date: '2026-12-22', client: {} }), tx = sh.sheets.map((s) => s.svg).join('').replace(/<[^>]+>/g, '|'); assert.ok(tx.includes(title), k + ' sheet'); clean(tx, k + ' sheet');
      const wb = plain(X.book(p.model(), p.api().ctx(), { fmt: F, client: {} })); clean(wb.sheets.map((s) => s.rows.map((r) => (r || []).map((c) => (c && typeof c === 'object' ? c.v : c)).join('|')).join('|')).join('|'), k + ' workbook');
      const info = wb.sheets.filter((s) => s.name === 'Information')[0].rows, r = info.filter((x) => x[0] === 'Liquid in the tubing with the string in')[0]; assert.strictEqual(r[2], 'm\u00b3', k);
    });
    p.load(plain(I.models(env(app)).IN5), 't'); assert.strictEqual(row(app, '#wsb_res', 'Size'), '50.0 mm, ID 40.0 mm', 'a coil that is no named size');
    p.load(plain(I.models(env(app)).IN1), 't');
    p.api().setSid(V); act(app, 'chstr'); const f = q(app, D + '.wsb-form').textContent; assert.ok(!/\((ft|in|lb\/ft)[,)]/.test(f) && /\(m\)/.test(f), f); assert.strictEqual(val(app, 'top'), (330 * 0.3048).toFixed(2)); type(app, 'top', '110'); act(app, 'addgo', null, D); near(assert, dep(app, V).top, 110 / 0.3048, 1e-6, 'typed in metres');
    p.undo(); act(app, 'rmstr'); act(app, 'addstr', 'inner'); pick(app, 'size', 'other'); type(app, 'dia', '50'); assert.ok(!/\d\s*in\b/.test(live(app)), live(app)); assert.ok(/mm/.test(live(app)));
    type(app, 'bot', '2100'); app.win.WTS_units.setSystem('imperial'); app.flush(20); near(assert, parseFloat(val(app, 'bot').replace(',', '')), 2100 / 0.3048, 0.01, 'a unit switch keeps the depth'); act(app, 'addgo', null, D); near(assert, dep(app, str(app, 'Velocity string').id).bot, 2100 / 0.3048, 1e-6, 'and its exact value');
  } },
  { name: 'ING7 which way the well flows: asked before the strings can be sent', wp: WP, run(app, assert) {
    const W = app.win, Wd = '[data-wsb-view="well"] ', sent = () => plain((W.WTS_wp_model.read().well.strings || []).filter((s) => s.kind === 'tubing').map((s) => s.od)), wpo = () => q(app, Wd + '[data-act="wpout"]');
    open(app, I.models(env(app)).IN2); const p = P(app); p.api().open('well', { sec: 'wp' }); app.flush(5);
    assert.ok(/Which way does the well flow/.test(q(app, Wd).textContent)); const rad = () => qa(app, Wd + '[data-act="wpflow"]'); assert.deepStrictEqual(rad().map((r) => [r.getAttribute('type'), r.getAttribute('data-v'), r.checked]), [['radio', V, false], ['radio', 'host', false]]); assert.strictEqual(wpo().getAttribute('aria-disabled'), 'true');
    click(app, rad()[1]); assert.strictEqual(rad()[1].checked, true); assert.notStrictEqual(wpo().getAttribute('aria-disabled'), 'true'); assert.ok(/left out: the flow is up Tubing/.test(q(app, Wd).textContent));
    click(app, rad()[0]); assert.ok(/shut in at surface/.test(q(app, Wd).textContent)); click(app, wpo()); assert.ok(/Press again/.test(wpo().textContent)); click(app, wpo()); assert.deepStrictEqual(sent(), [3.5, 1.9]);
    // another schematic: the answer is gone
    p.commit(S(app).op.updateString(p.model(), V, { name: 'VS 2' }), 'x'); app.flush(5); assert.ok(rad().length === 2 && rad().every((r) => !r.checked)); 
    // sealed: no question; annulus flow is sent too, and the dialog says that this string is not in its path (model2-3)
    p.load(plain(I.models(env(app)).IN1), 't'); p.api().open('well', { sec: 'wp' }); assert.strictEqual(rad().length, 0); assert.notStrictEqual(wpo().getAttribute('aria-disabled'), 'true');
    app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: { wp_path: 'annulus' } })); p.api().open('well', { sec: 'wp' }); assert.ok(/set to annulus flow/.test(q(app, Wd).textContent)); assert.notStrictEqual(wpo().getAttribute('aria-disabled'), 'true');
    app.storage.removeItem('wts_page_wellperf'); p.load(plain(I.models(env(app)).IN4), 't'); p.api().open('well', { sec: 'wp' }); assert.deepStrictEqual(rad().map((r) => r.getAttribute('data-v')), ['host']); assert.ok(/no OD and ID/.test(q(app, Wd).textContent));
  } },
  { name: 'ING8 with the feature off nothing offers a string inside another one; a stored one is still shown and can be changed', wp: WP, run(app, assert) {
    open(app, a1(app), true); assert.strictEqual(q(app, '#wsb_addin').style.display, 'none'); act(app, 'chstr'); assert.ok(!q(app, D + '[data-k="in"]')); act(app, 'dlgclose');
    act(app, 'libpane', 'tpl', '[data-wsb-ext="lib"] '); assert.ok(!q(app, '[data-act="libinner"]'));
    P(app).load(plain(I.models(env(app)).IN1), 't'); P(app).api().setSid(V); assert.ok(!qa(app, '#wsb_chips [data-v]').some((x) => /velocity/.test(x.getAttribute('data-v')))); act(app, 'chstr'); assert.strictEqual(val(app, 'in'), T);
    P(app).load(plain(I.models(env(app)).SZ1), 't'); const fix = () => qa(app, '[data-wsb-ext="checks"] [data-act="chkfix"]').filter((x) => /^Set inside/.test(x.textContent)); assert.strictEqual(fix().length, 0, 'the fix that nests it is not offered'); open(app, I.models(env(app)).SZ1); assert.strictEqual(fix().length, 1); click(app, fix()[0]); assert.strictEqual(str(app, 'Velocity string').in, T);
  } },
  { name: 'ING9 the string the typed line works on: picked from the button of the strings', wp: WP, run(app, assert) {
    open(app, I.models(env(app)).IN1); P(app).api().setSid(T); const on = () => q(app, '#wsb_cmd_on'); assert.strictEqual(on().textContent, 'Commands work on: Tubing'); const b = UI.rows(app, '#wsb_strb'); assert.strictEqual(b.length, strs(app).length); assert.strictEqual(b.filter((x) => x.getAttribute('aria-checked') === 'true').length, 1);
    click(app, b.filter((x) => /^\W*Velocity string/.test(x.textContent))[0]); assert.strictEqual(P(app).api().sid(), V); assert.strictEqual(on().textContent, 'Commands work on: Velocity string', 'the list closes');
  } },
  { name: 'ING10 Esc in a field closes the panel and changes nothing; the panel of a removed string closes', wp: WP, run(app, assert) {
    open(app, I.models(env(app)).IN1); const p = P(app), before = JSON.stringify(p.model());
    p.api().setSid(V); act(app, 'chstr'); assert.strictEqual(p.state().dialog, 'addstring'); type(app, 'top', '500');
    const e = q(app, D + '[data-k="top"]'); e.dispatchEvent(new app.win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); app.flush(5);
    assert.strictEqual(p.state().dialog, null, 'Esc closes'); assert.strictEqual(JSON.stringify(p.model()), before, 'nothing changed');
    act(app, 'chstr'); assert.strictEqual(p.state().dialog, 'addstring');
    const r = S(app).op.removeString(p.model(), V); p.api().commit(r, 'Remove'); app.flush(20);
    assert.ok(!str(app, 'Velocity string')); assert.strictEqual(p.state().dialog, null, 'the panel of the removed string closes');
  } },
];
