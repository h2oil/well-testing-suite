// Release 6.0 wave 2, lane P3 — the tally view and "Paste a tally" of the Well Schematic Builder (prism-build/49-calc-schem-ui-tally.js;
// docs/WELL-SCHEMATIC-PLAN.md section 15 P3).
//   TA1  the grid of every sample string: rows, codes, depths and cumulative length agree with the engine; TVD only with a survey; totals
//   TA2  edit in place: exact metres, sizes, top of a tool = move to depth, joints; a refused value stays marked and Esc restores it;
//        looking at a field changes nothing; one undo step per edit
//   TA3  selection by click, Ctrl, Shift and the tick boxes; Move up / down, Duplicate, Delete; grip drag; Tab to the next row, arrows
//   TA4  a run listed joint by joint; the table as text reads back to the same string (in both unit systems and with a decimal comma)
//   TA5  paste: replace, below, fill; headings under a title, a units row, unknown names answered once for all the same, single joints → one
//        measured run, depth shift said, nothing applied while a line needs attention, a new string in an empty schematic, names remembered
//   TA8  replace carries over what a tally does not hold; a copied table pasted back is no change; losses are said first; names such as constructor
//   TA6  Metric: no imperial token in the grid and the paste dialog; hostile text is escaped; reading writes nothing; no timer
'use strict';
const UI = require('./_schem-ui.js');      // where the tools stand since 6.4

const FX = require('./_schem-shapes.js');
const WP = 'WSB-P3', KEY = FX.STORE.KEY, FT = 0.3048;
const HOSTILE = '<img src=x onerror=alert(1)>';
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|°F|ft\/s|ft³|ft²|ft|bbls?|BPD|STB|MMSCFD|MSCFD|MMSCF|MMscf|Mscf|MSCF|scf|SCF|gpm|lbm|lb|inH2O|mph|in²|Btu|BTU)(?![A-Za-z0-9_])/g;

const P = (app) => app.win.WTS_schem_page;
const plain = (x) => JSON.parse(JSON.stringify(x));
const M = (app) => plain(P(app).model());
const near = (assert, a, b, m, t) => assert.ok(Math.abs(a - b) <= (t || 1e-9), m + ': ' + a + ' vs ' + b);
const tub = (m) => m.strings.filter((s) => s.role === 'tubing')[0];
function open(app, k) {
  app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300);
  if (k) { P(app).load(app.win.WTS_schem_lib.SAMPLES[k].build(), 'test'); P(app).view('tally'); app.flush(10); }
}
const V = (app) => app.find('[data-wsb-ext="tally"]');
// what was taken for granted is confirmed by one press whose text says it, then the rows go in (rule R-CLOSED, plan section 17.9)
const ok = (app, d, re) => { const b = d.querySelector('[data-act="ptgo"]'), t = b.textContent; if (!/: correct$/.test(t) || !re.test(t)) throw new Error('the button says: ' + t); act(app, d, 'ptgo'); };
// 'copy' and 'paste' of the tally stand in the tool row
const act = (app, root, name, v) => { const b = root.querySelector('[data-act="' + name + '"]' + (v != null ? '[data-v="' + v + '"]' : '')) || app.find('#wsb_tb [data-wsb-to="tally"][data-act="' + name + '"]'); if (!b) throw new Error('no button ' + name + ' ' + v); app.click(b); app.flush(10); };
const F = (root, k) => { const a = Array.from(root.querySelectorAll('[data-k]')).filter((x) => x.getAttribute('data-k') === k)[0]; if (!a) throw new Error('no field ' + k); return a; };
const put = (app, root, k, v) => { const el = F(root, k); if (String(el.tagName).toUpperCase() === 'SELECT') app.select(el, v); else app.input(el, v); app.flush(10); };
const row = (app, i) => tub(M(app)).rows[i];
const pickRow = (app, id) => { P(app).select([id]); app.flush(5); };
const undoN = (app) => P(app).state().undo;
const dlg = (app) => app.el('wsb_dlg');
const paste = (app, text, arg) => { P(app).api().open('tallypaste', arg || {}); app.flush(5); put(app, dlg(app), 'p.text', text); };
const vtext = (root) => Array.from(root.querySelectorAll('.wsb-v')).map((x) => x.textContent).join(' | ');
const off = (el) => el.getAttribute('aria-disabled') === 'true';
function sys(app, metric) { app.win.WTS_units.setSystem(metric ? 'metric' : 'imperial'); app.flush(20); }

module.exports = [
  { name: 'TA1 the grid agrees with the engine for every sample; TVD only with a survey; totals', wp: WP, run(app, assert) {
    open(app);
    const W = app.win, S = W.WTS_schem, Fm = W.WTS_schem_fmt;
    Object.keys(W.WTS_schem_lib.SAMPLES).forEach((k) => {
      P(app).load(W.WTS_schem_lib.SAMPLES[k].build(), 't'); P(app).view('tally'); app.flush(5);
      const m = P(app).model(), s = tub(m), t = S.tally(m, s.id, {}), codes = S.codes(m), tr = Array.from(V(app).querySelectorAll('tr.wsb-tr'));
      assert.strictEqual(tr.length, t.length, k + ' rows');
      const heads = Array.from(V(app).querySelectorAll('thead th')).map((x) => x.textContent);
      assert.strictEqual(heads.indexOf('Top TVD (ft)') !== -1, !!m.survey, k + ' TVD column only with a survey');
      tr.forEach((r, i) => {
        const c = Array.from(r.querySelectorAll('td')).map((x) => x.textContent), at = (h) => c[heads.indexOf(h)];
        assert.strictEqual(c[1], codes[t[i].id]); assert.strictEqual(at('Item'), t[i].name);
        assert.strictEqual(at('Top (ft)'), Fm.fmt(t[i].top, 2, 2)); assert.strictEqual(at('Bottom (ft)'), Fm.fmt(t[i].bot, 2, 2)); assert.strictEqual(at('Cumulative (ft)'), Fm.fmt(t[i].cum, 2, 2));
      });
      const T = S.totals(m, s.id, {}), tiles = Array.from(V(app).querySelectorAll('.wsb-tile')).map((x) => x.textContent).join('|');
      assert.ok(tiles.includes('Joints' + Fm.fmt(T.joints, 0, 0)) && tiles.includes('Length' + Fm.len(T.len_ft)), k + ' totals: ' + tiles);
    });
    put(app, V(app), 'fluid', '9');
    const m = P(app).model(), T = S.totals(m, P(app).state().sid, { fluid_ppg: 9 });
    assert.ok(V(app).textContent.includes('Buoyed weight, ' + T.noWeight + ' rows left out' + Fm.fmt(T.wtBuoy_lb, 0, 0) + ' lb'), 'buoyed weight with a fluid');
  } },
  { name: 'TA2 edit in place: exact metres, sizes, move to depth, joints, refusals and Esc; a look at a field changes nothing', wp: WP, run(app, assert) {
    open(app, 'b2');                                    // laid out in metres: stored feet with many digits
    const m0 = M(app), pk = tub(m0).rows.findIndex((r) => r.kind === 'packer'), id = row(app, pk).id, k = 'r.' + id + '.', D0 = app.win.WTS_schem.depths(m0, null).byString[tub(m0).id];
    pickRow(app, id);
    const u = undoN(app), raw = app.win.localStorage.getItem(KEY);
    ['name', 'od', 'idc', 'len', 'top', 'grp'].forEach((c) => { const e = F(V(app), k + c); e.dispatchEvent(new app.win.Event('change', { bubbles: true })); });
    assert.strictEqual(app.win.localStorage.getItem(KEY), raw, 'leaving a field as it is stores nothing'); assert.strictEqual(undoN(app), u);
    put(app, V(app), k + 'len', '2.5 m'); near(assert, row(app, pk).len_ft, 2.5 / FT, 'metres typed in feet mode'); assert.strictEqual(undoN(app), u + 1); assert.ok(!row(app, pk).lenNom, 'a real length');
    put(app, V(app), k + 'od', '8-1/4'); assert.strictEqual(row(app, pk).od_in, 8.25);
    put(app, V(app), k + 'idc', '9'); assert.ok(row(app, pk).id_in === undefined, 'an ID above the OD is refused');
    assert.strictEqual(F(V(app), k + 'idc').getAttribute('aria-invalid'), 'true'); assert.strictEqual(F(V(app), k + 'idc').value, '9', 'the typed text stays');
    assert.ok(/larger than the ID/.test(V(app).querySelector('.wsb-why').textContent), 'one plain reason');
    app.key(F(V(app), k + 'idc'), 'Escape'); app.flush(5);
    assert.strictEqual(F(V(app), k + 'idc').value, ''); assert.ok(!V(app).querySelector('.wsb-why'), 'Esc puts the old value back');
    put(app, V(app), k + 'top', '2400 m');
    const m1 = M(app), i1 = tub(m1).rows.findIndex((r) => r.id === id); near(assert, app.win.WTS_schem.depths(m1, null).byString[tub(m1).id].rows[i1].top, 2400 / FT, 'the top of a tool moves it', 1e-6);
    near(assert, app.win.WTS_schem.depths(m1, null).stringBot, D0.bot, 'the string bottom stays (Keep depths)', 1e-6);
    ['abc', '0', '-3'].forEach((t) => { put(app, V(app), k + 'len', t); assert.strictEqual(F(V(app), k + 'len').getAttribute('aria-invalid'), 'true', t); });
    app.key(F(V(app), k + 'len'), 'Escape'); app.flush(5);
    // a placeholder is confirmed by Enter, not by leaving the field
    const nm = tub(M(app)).rows.filter((r) => r.lenNom)[0]; pickRow(app, nm.id); const e = F(V(app), 'r.' + nm.id + '.len');
    e.dispatchEvent(new app.win.Event('change', { bubbles: true })); app.flush(5); assert.ok(app.win.WTS_schem.find(P(app).model(), nm.id).obj.lenNom, 'still a placeholder');
    app.key(F(V(app), 'r.' + nm.id + '.len'), 'Enter'); app.flush(5);
    const q = app.win.WTS_schem.find(P(app).model(), nm.id).obj; assert.ok(!q.lenNom && q.len_ft === nm.len_ft, 'Enter confirms it at full precision');
    // joints of a run; the top of a run is no field
    const run = tub(M(app)).rows.filter((r) => r.kind === 'tubing' && r.count > 5)[0]; pickRow(app, run.id);
    assert.ok(!Array.from(V(app).querySelectorAll('[data-k]')).some((x) => x.getAttribute('data-k') === 'r.' + run.id + '.top'), 'a run has no depth of its own');
    put(app, V(app), 'r.' + run.id + '.jts', String(run.count - 1)); const r2 = app.win.WTS_schem.find(P(app).model(), run.id).obj; assert.strictEqual(r2.count, run.count - 1); near(assert, r2.len_ft, r2.count * r2.jt_ft, 'length from the joints', 1e-6);
    put(app, V(app), 'r.' + run.id + '.jts', '2.5'); assert.ok(V(app).querySelector('.wsb-why'), 'part of a joint is refused');
  } },
  { name: 'TA3 selection, row buttons, grip drag, Tab and arrows', wp: WP, run(app, assert) {
    open(app, 'a1');
    const ids = tub(M(app)).rows.map((r) => r.id), tr = (i) => app.find('tr.wsb-tr[data-id="' + ids[i] + '"]'), sel = () => plain(P(app).state().sel);
    const clk = (el, o) => { el.dispatchEvent(new app.win.MouseEvent('click', Object.assign({ bubbles: true, cancelable: true }, o))); app.flush(5); };
    clk(tr(1)); assert.deepStrictEqual(sel(), [ids[1]]);
    clk(tr(4), { shiftKey: true }); assert.deepStrictEqual(sel(), ids.slice(1, 5), 'Shift takes the range');
    clk(tr(2), { ctrlKey: true }); assert.deepStrictEqual(sel(), [ids[1], ids[3], ids[4]], 'Ctrl takes one out');
    P(app).select([]); P(app).view('tally'); UI.more(app, /^Select several/); app.flush(5);
    app.check(F(V(app), 'sel.' + ids[3]), true); app.check(F(V(app), 'sel.' + ids[5]), true); app.flush(5); assert.deepStrictEqual(sel().sort(), [ids[3], ids[5]].sort(), 'tick boxes');
    act(app, V(app), 'del'); assert.strictEqual(tub(M(app)).rows.filter((r) => r.id === ids[3] || r.id === ids[5]).length, 0, 'delete the picked rows'); P(app).undo(); app.flush(5);
    UI.more(app, /Select several/); app.flush(5);
    const at = (id) => tub(M(app)).rows.findIndex((r) => r.id === id);
    pickRow(app, ids[5]); act(app, V(app), 'up'); assert.strictEqual(at(ids[5]), 4); act(app, V(app), 'down'); assert.strictEqual(at(ids[5]), 5);
    act(app, V(app), 'dup'); assert.strictEqual(tub(M(app)).rows.length >= ids.length, true); P(app).undo(); app.flush(5);
    P(app).load(app.win.WTS_schem_lib.SAMPLES.a1.build(), 't'); app.flush(5);          // moving rows merges runs: start again from the known rows
    // Tab from the last field goes to the first field of the next row; ArrowUp keeps the column
    pickRow(app, ids[5]); const last = F(V(app), 'r.' + ids[5] + '.grp'); last.focus(); app.key(last, 'Tab'); app.flush(5);
    assert.deepStrictEqual(sel(), [ids[6]]); assert.strictEqual(app.win.document.activeElement.getAttribute('data-k'), 'r.' + ids[6] + '.name');
    const ln = F(V(app), 'r.' + ids[6] + '.len'); ln.focus(); app.key(ln, 'ArrowUp'); app.flush(5); assert.strictEqual(app.win.document.activeElement.getAttribute('data-k'), 'r.' + ids[5] + '.len');
    // grip: boxes are laid out by hand here
    Array.from(V(app).querySelectorAll('tr.wsb-tr')).forEach((x, i) => { x.getBoundingClientRect = () => ({ top: i * 30, bottom: i * 30 + 30, left: 0, right: 500, width: 500, height: 30 }); });
    const g = app.find('[data-grip="' + ids[7] + '"]'), pe = (t, y, el) => el.dispatchEvent(new app.win.PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 3, pointerType: 'mouse', button: 0, buttons: t === 'pointerup' ? 0 : 1, clientX: 5, clientY: y }));
    pe('pointerdown', 7 * 30 + 10, g); pe('pointermove', 5 * 30 + 3, g); assert.ok(app.find('tr.wsb-drop'), 'where it lands is marked'); pe('pointerup', 5 * 30 + 3, g); clk(g); app.flush(5);
    assert.strictEqual(at(ids[7]), 5, 'the grip drag moved the row'); assert.ok(/^Move /.test((P(app).state().message || {}).text || ''), 'the click that ends the drag leaves the message'); clk(tr(1)); assert.deepStrictEqual(sel(), [ids[1]], 'the next click picks again');
    // by touch there is no click after the drag: the grid shows the new order at once, and the next tap is not swallowed
    P(app).load(app.win.WTS_schem_lib.SAMPLES.a1.build(), 't'); app.flush(5);
    Array.from(V(app).querySelectorAll('tr.wsb-tr')).forEach((x, i) => { x.getBoundingClientRect = () => ({ top: i * 30, bottom: i * 30 + 30, left: 0, right: 500, width: 500, height: 30 }); });
    const g2 = app.find('[data-grip="' + ids[7] + '"]'), te = (t, y) => g2.dispatchEvent(new app.win.PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 5, pointerType: 'touch', button: 0, buttons: t === 'pointerup' ? 0 : 1, clientX: 5, clientY: y }));
    te('pointerdown', 7 * 30 + 10); te('pointermove', 5 * 30 + 3); te('pointerup', 5 * 30 + 3);
    assert.strictEqual(at(ids[7]), 5); assert.deepStrictEqual(Array.from(V(app).querySelectorAll('tr.wsb-tr')).map((x) => x.getAttribute('data-id')), tub(M(app)).rows.map((x) => x.id), 'the grid follows without a tap'); assert.ok(/^Move /.test(app.el('wsb_msg').textContent)); clk(tr(1)); assert.deepStrictEqual(sel(), [ids[1]]);
  } },
  { name: 'TA4 joints listed; the copied table reads back to the same string (feet, metres, decimal comma)', wp: WP, run(app, assert) {
    open(app, 'b2');
    const run = tub(M(app)).rows.filter((r) => r.count > 5)[0]; app.click(app.find('[data-act="exp"][data-id="' + run.id + '"]')); app.flush(5);
    assert.strictEqual(V(app).querySelectorAll('tr.wsb-jt').length, run.count, 'a line per joint'); app.click(app.find('[data-act="exp"][data-id="' + run.id + '"]')); app.flush(5);
    assert.strictEqual(V(app).querySelectorAll('tr.wsb-jt').length, 0);
    const T = app.win.WTS_schem_ext.tally.test, m0 = tub(M(app));
    [[false, false], [true, false], [true, true]].forEach(([metric, dc]) => {
      sys(app, metric); app.win.WTS_a11y.decimalComma(dc); app.flush(10);
      const tsv = T.tsv(P(app).api(), m0.id), R = app.win.WTS_schem_cmd.readTable(tsv, { metric, dc: dc });
      assert.strictEqual(app.win.WTS_schem_fmt.dc(), dc);
      assert.strictEqual(R.rows.length, m0.rows.length);
      R.rows.forEach((r, i) => { assert.ok(r.issues.filter((q) => q.code !== 'NOTE').length === 0, JSON.stringify(r.issues)); assert.strictEqual(r.kind, m0.rows[i].kind, r.name); near(assert, r.len_ft, m0.rows[i].len_ft, 'length ' + i, 1e-5); });
      assert.ok(R.check.length === 0, 'the depths agree');
    });
    app.win.WTS_a11y.decimalComma(false); sys(app, false);
    // no clipboard: the text is shown to copy
    app.win.navigator.clipboard = undefined; act(app, V(app), 'copy'); assert.ok(F(V(app), 'copyout').textContent.length > 50 || F(V(app), 'copyout').value.length > 50, 'the text to copy');
  } },
  { name: 'TA5 paste a tally: replace, below, fill, new string; questions answered once; nothing applied while a line needs attention', wp: WP, run(app, assert) {
    open(app, 'a1');
    const W = app.win, s0 = tub(M(app)), lines = ['Rig tally of the day', 'Item\tOD\tID\tLength\tSerial no', '\tin\tin\tm\t', 'Tubing hanger\t\t\t0.30\tH-1'];
    for (let i = 1; i <= 12; i++) lines.push('Joint ' + i + '\t3.5\t2.992\t' + (9.4 + i / 100).toFixed(2) + '\t');
    lines.push('Odd thing\t4.5\t2.8\t1.10\tM-7', 'Landing nipple\t4.5\t2.81\t0.42\tN-9', 'Rig thing\t\t\t115.00\t', 'Total\t\t\t230.00\t');
    const u = undoN(app); paste(app, lines.join('\n'));
    let d = dlg(app), go = () => d.querySelector('[data-act="ptgo"]');
    assert.ok(off(go()), 'blocked'); act(app, d, 'ptgo'); assert.strictEqual(undoN(app), u, 'nothing is applied while a line needs attention');
    const asks = Array.from(d.querySelectorAll('.wsb-ask select')).map((x) => x.getAttribute('data-k')); assert.deepStrictEqual(asks, ['p.kind.joint #', 'p.kind.odd thing', 'p.kind.rig thing'], 'one question for all the joints, none for the total (type2-13)');
    put(app, d, 'p.kind.joint #', 'tubing'); put(app, d, 'p.kind.odd thing', 'sleeve'); assert.ok(off(go()));
    const skip = Array.from(d.querySelectorAll('[data-k^="p.skip."]')).pop(); app.check(skip, true); app.flush(5); assert.ok(!off(go()), vtext(d)); assert.strictEqual(undoN(app), u);
    ok(app, d, /rows are right, not the total/); act(app, d, 'ptgo');
    let s = tub(M(app)); assert.strictEqual(undoN(app), u + 1, 'one undo step'); assert.strictEqual(P(app).state().dialog, null);
    assert.deepStrictEqual(s.rows.map((r) => r.kind), ['thanger', 'tubing', 'sleeve', 'nipple']); assert.strictEqual(s.rows[1].lens_ft.length, 12); near(assert, s.rows[1].lens_ft[2], 9.43 / FT, 'measured joint', 1e-6);
    assert.ok(s.rows.every((r) => !r.grp), 'no group is made'); assert.strictEqual(s.rows[2].name, 'Odd thing'); assert.strictEqual(s.rows[0].serial, 'H-1'); assert.strictEqual(s.id, s0.id);
    const al = W.WTS_schem_lib.userLib.alias.list().map((x) => x.name); assert.ok(al.includes('odd thing') && !al.some((x) => /joint/.test(x)), 'the name is remembered, a numbered one is not: ' + al);
    P(app).undo(); app.flush(5); assert.deepStrictEqual(tub(M(app)), s0, 'Undo brings the whole string back');
    // below the picked row, in Keep depths: the string bottom stays; the remembered name is known now
    const bot = W.WTS_schem.depths(P(app).model(), null).stringBot; pickRow(app, s0.rows[2].id);
    paste(app, 'Item\tLength (ft)\nOdd thing\t3\nPup joint\t10', { mode: 'below' }); d = dlg(app); assert.strictEqual(d.querySelectorAll('.wsb-ask').length, 0); act(app, d, 'ptgo');
    s = tub(M(app)); assert.deepStrictEqual(s.rows.slice(3, 5).map((r) => r.kind), ['sleeve', 'pup']); near(assert, W.WTS_schem.depths(P(app).model(), null).stringBot, bot, 'bottom', 1e-6);
    // fill: no length column needed; a line without a row is an open question
    paste(app, 'Item\tMaker\tPart no\tSerial no\nProduction packer\tOwn stock\tPK-7\tS1\nLanding nipple\t\t\tS2\nWhat is this\t\tX\t', { mode: 'fill' }); d = dlg(app); assert.ok(off(d.querySelector('[data-act="ptgo"]')), vtext(d));
    app.check(Array.from(d.querySelectorAll('[data-k^="p.skip."]')).pop(), true); app.flush(5); act(app, d, 'ptgo');
    s = tub(M(app)); const pk = s.rows.filter((r) => r.kind === 'packer')[0]; assert.deepStrictEqual([pk.maker, pk.partNo, pk.serial], ['Own stock', 'PK-7', 'S1']); assert.strictEqual(s.rows.filter((r) => r.kind === 'nipple')[0].serial, 'S2');
    UI.press(app, '#wsb_cb', /^Maker/); app.flush(5); assert.ok(V(app).textContent.includes('Own stock'), 'the maker column');
    // a shift of all depths is said once
    paste(app, 'Item\tTop (ft)\tBottom (ft)\nTubing hanger\t30\t31\nPup joint\t31\t41', { mode: 'replace' }); assert.ok(/Every pasted depth is 30\.00 ft deeper/.test(vtext(dlg(app))), vtext(dlg(app)));
    P(app).api().close();
    // an empty schematic: a new string
    P(app).load(null); app.flush(5); P(app).view('tally'); act(app, V(app), 'paste'); put(app, dlg(app), 'p.text', 'Item\tOD\tWeight (lb/ft)\tJoints\tLength (ft)\nTubing\t3.5\t9.3\t100\t3100\nPacker\t\t\t\t6'); ok(app, dlg(app), /^Sizes are in inches: correct$/); act(app, dlg(app), 'ptgo');
    s = tub(M(app)); assert.strictEqual(s.rows.length, 2); assert.strictEqual(s.rows[0].count, 100); assert.strictEqual(s.pipe.id_in, 2.992, 'the ID from the pipe table'); assert.strictEqual(s.pipe.od_in, 3.5);
  } },
  { name: 'TA8 replace keeps what a tally does not carry: a copied table pasted back changes nothing; what goes is said before the button; built-in names are asked about', wp: WP, run(app, assert) {
    open(app); const W = app.win, S = W.WTS_schem, bare = (m) => { const no = {}; m.strings.forEach((s) => s.rows.forEach((r, i) => { no[r.id] = s.id + '/' + i; })); return { strings: m.strings.map((s) => Object.assign({}, s, { rows: s.rows.map((r) => Object.assign({}, r, { id: 0 })) })), lines: m.lines.map((l) => Object.assign({}, l, { id: 0, toRow: no[l.toRow] })) }; };
    Object.keys(W.WTS_schem_lib.SAMPLES).forEach((k) => [[false, false], [true, true]].forEach(([met, dc]) => {
      sys(app, met); W.WTS_a11y.decimalComma(dc); app.flush(5); let m = W.WTS_schem_lib.SAMPLES[k].build(), s = tub(m), i = s.rows.findIndex((r) => r.kind !== 'tubing' && r.kind !== 'dp');
      m = S.op.updateRow(m, s.id, s.rows[i].id, { note: 'Set 12 Jan', barrier: 'P', rating_psi: 5000, topEnd: 'box', label: 'Main', grp: 'Lower' }, {}).M; P(app).load(m, 't'); app.flush(5); P(app).api().setSid(s.id); app.flush(5);
      const was = M(app); paste(app, W.WTS_schem_ext.tally.test.tsv(P(app).api(), s.id), { mode: 'replace' }); const d = dlg(app); assert.ok(!/goes/.test(vtext(d)), k + ' ' + vtext(d)); act(app, d, 'ptgo'); assert.strictEqual(P(app).state().dialog, null, k);
      assert.deepStrictEqual(bare(M(app)), bare(was), k + (met ? ' metric' : ''));
    }));
    W.WTS_a11y.decimalComma(false); sys(app, false);
    // a row that is not in the paste, and a line on it
    P(app).load(W.WTS_schem_lib.SAMPLES.a1.build(), 't'); app.flush(5); let m = P(app).model(), s = tub(m), pk = s.rows.filter((r) => r.kind === 'packer')[0], ln = m.lines[0], end = S.find(m, ln.toRow).obj; m = S.op.updateRow(m, s.id, pk.id, { note: 'n', rating_psi: 5000 }, {}).M; P(app).load(m, 't'); app.flush(5);
    paste(app, 'Item\tLength (ft)\nLanding nipple\t2\nOther packer\t9', { mode: 'replace' }); let d = dlg(app); Array.from(d.querySelectorAll('.wsb-ask select')).forEach((x) => put(app, d, x.getAttribute('data-k'), 'packer'));
    let t = vtext(d); assert.ok(t.includes(pk.name + ' (note, rating)') && t.includes('A line goes with the row it ended on: ' + ln.name), t); act(app, d, 'ptgo'); s = tub(M(app)); assert.ok(s.rows.every((r) => !r.note && !r.rating_psi), 'nothing of one packer goes to another'); assert.strictEqual(M(app).lines.length, 0); P(app).undo(); app.flush(5); assert.ok(end);
    // two pipe runs meet when the tool between them is left out and become one: lines and groups below still go to their own rows
    let ran = 0; ['a1', 'd4', 'e5'].forEach((k) => {
      let q = W.WTS_schem_lib.SAMPLES[k].build(), z = tub(q); const pipe = (x) => W.WTS_schem_lib.entry(x.kind).pipe, on = q.lines.filter((l) => l.sid === z.id).map((l) => z.rows.findIndex((x) => x.id === l.toRow)), spec = (x) => [x.kind, x.od_in, x.wt_ppf].join(), low = Math.max.apply(null, on);
      const cut = z.rows.findIndex((x, i) => i && i < low && !pipe(x) && on.indexOf(i) === -1 && z.rows[i + 1] && pipe(z.rows[i - 1]) && pipe(z.rows[i + 1]) && spec(z.rows[i - 1]) === spec(z.rows[i + 1])); if (cut < 0) return; ran++;
      const g = z.rows.map((x, i) => i).filter((i) => i > cut + 1 && !pipe(z.rows[i])).slice(-2).map((i) => z.rows[i]), g0 = z.rows.filter((x) => x.grp && g.indexOf(x) === -1).length; if (!g0) q = S.op.group(q, z.id, g.map((x) => x.id), 'Tail').M; P(app).load(q, 't'); app.flush(5); P(app).api().setSid(z.id); app.flush(5); z = tub(M(app)); const ends = M(app).lines.filter((l) => l.sid === z.id).map((l) => { const x = z.rows.filter((y) => y.id === l.toRow)[0]; return l.name + '>' + x.kind + '/' + x.name; }), grps = z.rows.filter((x, i) => x.grp && !pipe(x) && i !== cut).map((x) => x.name + '>' + x.grp);
      paste(app, W.WTS_schem_ext.tally.test.tsv(P(app).api(), z.id).split('\n').filter((l, i) => i !== cut + 1).join('\n'), { mode: 'replace' }); ok(app, dlg(app), /lengths are right, not the depths/); act(app, dlg(app), 'ptgo'); const z2 = tub(M(app)); assert.ok(z2.rows.length < z.rows.length - 1, k + ': two runs became one');
      assert.deepStrictEqual(M(app).lines.filter((l) => l.sid === z.id).map((l) => { const x = z2.rows.filter((y) => y.id === l.toRow)[0]; return l.name + '>' + x.kind + '/' + x.name; }), ends, k + ' lines'); assert.deepStrictEqual(z2.rows.filter((x) => x.grp && !pipe(x)).map((x) => x.name + '>' + x.grp), grps, k + ' groups');
    }); assert.ok(ran, 'a sample with a tool to leave out');
    P(app).load(m, 't'); app.flush(5);
    // an edited length: the row is the same tool, its length is real now
    paste(app, W.WTS_schem_ext.tally.test.tsv(P(app).api(), tub(M(app)).id).split('\n').map((l) => l.split('\t').filter((c, i) => i < 9).map((c, i, a) => i === 8 && a[1] === pk.name ? '7.5' : c).join('\t')).join('\n'), { mode: 'replace' }); act(app, dlg(app), 'ptgo');
    const p2 = tub(M(app)).rows.filter((r) => r.kind === 'packer')[0]; assert.deepStrictEqual([p2.note, p2.rating_psi, p2.len_ft, p2.lenNom], ['n', 5000, 7.5, undefined]); assert.strictEqual(M(app).lines.length, 1);
    // names that are built-in properties
    paste(app, 'Item\tLength (ft)\nconstructor\t3\nwidget\t4\n__proto__\t5', { mode: 'replace' }); d = dlg(app); assert.deepStrictEqual(Array.from(d.querySelectorAll('.wsb-ask select')).map((x) => x.getAttribute('data-k')), ['p.kind.constructor', 'p.kind.widget', 'p.kind.__proto__']);
    ['constructor', 'widget', '__proto__'].forEach((q) => put(app, d, 'p.kind.' + q, 'nipple')); assert.ok(/3 rows ready/.test(vtext(d)), vtext(d)); act(app, d, 'ptgo'); assert.deepStrictEqual(tub(M(app)).rows.map((r) => r.name), ['constructor', 'widget', '__proto__']);
  } },
  { name: 'TA6 Metric without imperial tokens, hostile text escaped, reading writes nothing, no timer', wp: WP, run(app, assert) {
    open(app, 'd4');
    const raw = app.win.localStorage.getItem(KEY); sys(app, true);
    const clean = (root, what) => { const t = Array.from(root.querySelectorAll('*')).map((n) => Array.from(n.childNodes).filter((c) => c.nodeType === 3).map((c) => c.textContent).join(' ') + ' ' + (n.getAttribute('placeholder') || '')).join(' ').replace(/Feet, inches/, ''); const hit = t.match(UA10); assert.ok(!hit && !/NaN|undefined|null|Infinity/.test(t), what + ': ' + hit); };
    pickRow(app, row(app, 7).id); clean(V(app), 'grid'); assert.ok(V(app).textContent.includes('Length (m)'));
    P(app).api().open('tallypaste', {}); app.flush(5); clean(dlg(app), 'paste, empty'); put(app, dlg(app), 'p.text', 'Item\tOD\tLength\n' + HOSTILE + '\t88.9\t3\nTubing\t88.9\t1200'); clean(dlg(app), 'paste');
    assert.strictEqual(dlg(app).querySelectorAll('img').length, 0); assert.strictEqual(app.win.localStorage.getItem(KEY), raw, 'nothing was written');
    put(app, dlg(app), 'p.kind.' + HOSTILE.replace('1', '#'), 'packer'); act(app, dlg(app), 'ptgo'); assert.ok(/Press again to replace/.test(dlg(app).textContent), 'another pipe size is asked about'); act(app, dlg(app), 'ptgo'); assert.ok(V(app).textContent.includes(HOSTILE)); assert.strictEqual(V(app).querySelectorAll('img').length, 0, 'escaped in the grid');
    near(assert, tub(M(app)).rows[1].len_ft, 1200 / FT, 'metres', 1e-6);
  } },
  { name: 'TA7 the grid patched row by row is the grid drawn anew, after 60 mixed changes', wp: WP, run(app, assert) {
    open(app, 'a1');
    const W = app.win, S = W.WTS_schem, api = P(app).api(), X = W.WTS_schem_ext.tally, d = W.document; let x = 7; const rnd = (n) => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor(x / 65536) % n; };
    const snap = (tb) => Array.from(tb.children).map((tr) => tr.outerHTML + Array.from(tr.querySelectorAll('input')).map((q) => q.value + '/' + q.checked).join());
    for (let i = 0; i < 60; i++) {
      const m = P(app).model(), s = tub(m); if (!s) break; const id = s.rows[rnd(s.rows.length)].id, o = { fmt: api.fmt, mode: rnd(2) ? 'fit' : 'push' }; let r = null;
      switch (rnd(8)) {
        case 0: P(app).select([id]); break;
        case 1: r = S.op.moveBy(m, s.id, [id], rnd(5) - 2, o); break;
        case 2: if (s.rows.length > 6) r = S.op.deleteRows(m, s.id, [id], o); break;
        case 3: r = S.op.duplicate(m, s.id, [id], o); break;
        case 4: r = S.op.placeAt(m, s.id, { kind: ['nipple', 'packer', 'pup', 'sleeve'][rnd(4)] }, 200 + rnd(7000), o); break;
        case 5: { const b = app.find('[data-act="exp"]'); if (b && !(s.rows.some((q) => q.count > 60))) app.click(b); break; }
        case 6: P(app).undo(); break;
        default: P(app).api().setSid(m.strings[rnd(m.strings.length)].id);
      }
      if (r && r.ok) P(app).commit(r, 'x'); app.flush(2);
      const tb = V(app).querySelector('tbody'); if (!tb) continue; const live = snap(tb), t = d.createElement('div'); t.innerHTML = X.html(api); assert.deepStrictEqual(live, snap(t.querySelector('tbody')), 'step ' + i);
      if (P(app).api().sid() !== s.id) { P(app).api().setSid(s.id); app.flush(2); }
    }
  } },
];
