// Release 6.0 lane P2 — the row panel and the row menu of the Well Schematic Builder (prism-build/49-calc-schem-ui-row.js;
// docs/WELL-SCHEMATIC-PLAN.md §15 P2). The panel's plain editing is also held by schem-page.test.js SP10, SP14, SP16, SP17.
//   PR1 modules row / rowmenu / asmsave; the shell's own panel is not registered; text cells untagged and named; no imperial token in Metric
//   PR2 bounds and refusals: OD > ID, limits, one reason under the field, Esc restores; typed units and fractions; an unchanged text is no edit
//   PR3 pipe: size and weight from the pipe table, joints × joint length, "10 jts" as a length, for the whole string, a new OD drops a wrong weight
//   PR4 fit card: the verdict and text of WTS_schem.fitAt, all four outcomes, the drawing to scale
//   PR5 the entry's own fields (row and opts), state, barrier, label, note, group, part and serial number; suggestions, never a default
//   PR6 lines through a row: protectors and channels, count on a run, add and remove; a line selected in the drawing
//   PR7 measured joints: a pasted list with a unit, the sum is the length, refusals, forget
//   PR8 several rows: group, barrier, order; copy, paste below on another string (no serial numbers), save as assembly with a conflict
//   PR9 the row menu: items(api) states, every action through act, the menu closes
//   PR10 open sections stay open over a repaint; a message under a field waits for the end of a press; focus kept when the fit card changes shape
//   PR11 Esc in the note puts back the stored note; a refused text is named when another row is selected and kept when the
//        same press changes its row; one unit note for pasted joints; no automatic group tag as the name of an assembly

'use strict';
const UI = require('./_schem-ui.js');      // where the tools stand since 6.4

const WP = 'WSB-P2';
const FT = 0.3048;
// the token list of the metric sweep (tests/units-f47.test.js UA10)
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|°F|ft\/s|ft³|ft²|ft|bbls?|BPD|STB|MMSCFD|MSCFD|MMSCF|MMscf|Mscf|MSCF|scf|SCF|gpm|lbm|lb|inH2O|mph|in²|Btu|BTU)(?![A-Za-z0-9_])/g;
const P = (app) => app.win.WTS_schem_page;
const stored = (app) => app.win.localStorage.getItem('wts_schematic');
const tubing = (M) => M.strings.filter((s) => s.role === 'tubing')[0];
const casing = (M) => M.strings.filter((s) => s.role === 'casing' && s.kind === 'production')[0];
const kinds = (s) => Array.from(s.rows).map((r) => r.kind).join(' ');
const rowOf = (M, kind) => tubing(M).rows.filter((r) => r.kind === kind)[0];
const near = (a, b) => Math.abs(a - b) <= 1e-6;
function open(app, k) {
  app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300);
  if (k) { P(app).load(app.win.WTS_schem_lib.SAMPLES[k].build(), 'test'); app.flush(20); }
}
function ptr(app, el, type, o) {
  el.dispatchEvent(new app.win.PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1 }, o)));
}
function noErrors(app, assert) { app.flush(3000); assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); assert.deepStrictEqual(app.consoleErrors(), [], 'no console error'); }
const msg = UI.msg;
const side = (app, q) => app.find('#wsb_side ' + q);
const click = (app, q) => { const b = side(app, q); if (!b) throw new Error('no ' + q); app.click(b); app.flush(10); };
const set = (app, k, v) => { const el = side(app, '[data-k="' + k + '"]'); if (!el) throw new Error('no field ' + k); if (el.tagName === 'SELECT') app.select(el, v); else app.input(el, v); app.flush(10); return side(app, '[data-k="' + k + '"]'); };
const note = (el) => el.closest('.wsb-f').querySelector('.wsb-f-n').textContent;
const pick = (app, kind) => { const r = rowOf(P(app).model(), kind); P(app).select([r.id]); app.flush(10); return r.id; };
const row = (app, id) => app.win.WTS_schem.find(P(app).model(), id).obj;

module.exports = [
  {
    name: 'PR1 the modules; the shell registers no panel of its own; every cell an untagged, named text cell without an id; no imperial unit token in Metric, on every kind of row',
    wp: WP,
    run(app, assert) {
      const W = app.win, X = W.WTS_schem_ext;
      assert.ok(X.row && !X.row.builtin && X.row.slot === 'side' && X.rowmenu.slot === 'menu:row' && X.asmsave.slot === 'dialog');
      open(app); assert.ok(/Select a row/.test(app.el('wsb_side').textContent));
      W.WTS_units.setSystem('metric');
      try {
        P(app).load(W.WTS_schem_lib.SAMPLES.b2.build(), 'test'); app.flush(20);
        const M = P(app).model(), bad = [];
        M.strings.forEach((s) => s.rows.forEach((r) => {
          P(app).select([r.id]); app.flush(5);
          const box = app.el('wsb_side'), t = box.textContent; UA10.lastIndex = 0; let m; while ((m = UA10.exec(t))) bad.push(r.name + ': ' + m[1]);
          app.findAll('#wsb_side input, #wsb_side select, #wsb_side textarea').forEach((e) => {
            const at = ['aria-label', 'placeholder'].map((n) => e.getAttribute(n) || '').join(' '); UA10.lastIndex = 0; if (UA10.test(at)) bad.push(r.name + ' attribute: ' + at);
            if (e.id || e.hasAttribute('data-wts-unit-cat') || !e.getAttribute('aria-label')) bad.push(r.name + ': ' + e.outerHTML.slice(0, 90));
          });
          if (/NaN|undefined|null/.test(t)) bad.push(r.name + ': ' + t);
        }));
        assert.deepStrictEqual(bad, []);
      } finally { W.WTS_units.setSystem('imperial'); }
      noErrors(app, assert);
    },
  },
  {
    name: 'PR2 bounds and refusals: OD above ID, a limit that catches a wrong unit, one reason under the field, Esc puts back; 9-1/2, 88.9 mm, 350 bar; a millimetre value stays what was typed',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app, 'a1');
      const id = pick(app, 'packer');
      set(app, 'od_in', '8-1/4'); assert.strictEqual(row(app, id).od_in, 8.25);
      let t = stored(app), el = set(app, 'id_in', '9');
      assert.ok(stored(app) === t && el.getAttribute('aria-invalid') === 'true' && /smaller than the outside diameter \(8\.25 in\)/.test(note(el)), note(el));
      assert.strictEqual(el.value, '9', 'the refused text stays');
      app.key(el, 'Escape'); app.flush(5);
      assert.ok(el.value === '' && !el.hasAttribute('aria-invalid') && note(el) === '', 'Esc puts back what is stored');
      set(app, 'id_in', '88.9 mm'); assert.ok(near(row(app, id).id_in, 3.5));
      el = set(app, 'od_in', '3'); assert.ok(/larger than the inside diameter/.test(note(el)));
      app.key(el, 'Escape');
      t = stored(app);
      [['len_ft', '900000', /beyond 60,000 ft/], ['len_ft', '-3', /cannot be below 0/], ['len_ft', '3 psi', /not a length/], ['od_in', '400', /not a size/], ['f:rating_psi', '9999999', /beyond 100,000 psi/], ['f:setMin_in', 'x', /not a size/], ['f:pen', 'two', /Start with the number/]].forEach((c) => {
        const e = set(app, c[0], c[1]); assert.ok(c[2].test(note(e)) && stored(app) === t, c[0] + ' ' + c[1] + ': ' + note(e)); app.key(e, 'Escape');
      });
      set(app, 'f:rating_psi', '350 bar'); assert.ok(near(row(app, id).rating_psi, 35000 / 6.89476), '350 bar');
      set(app, 'f:setMin_in', '8.6'); el = set(app, 'f:setMax_in', '8.4'); assert.ok(/smallest bore .* above the largest/.test(note(el)), note(el)); app.key(el, 'Escape');
      // an empty box clears; the name is never empty
      set(app, 'f:rating_psi', ''); assert.strictEqual(row(app, id).rating_psi, undefined);
      el = set(app, 'name', ''); assert.ok(row(app, id).name === 'Production packer' && el.value === 'Production packer');
      W.WTS_units.setSystem('metric'); app.flush(20);
      try {
        set(app, 'id_in', '75'); assert.ok(near(row(app, id).id_in, 75 / 25.4) && side(app, '[data-k="id_in"]').value === '75', '75 mm shows 75');
        t = stored(app); set(app, 'od_in', side(app, '[data-k="od_in"]').value); assert.strictEqual(stored(app), t, 'the text as painted is no edit');
      } finally { W.WTS_units.setSystem('imperial'); }
      noErrors(app, assert);
    },
  },
  {
    name: 'PR3 pipe: size and weight from the pipe table, joints and joint length, "20 jts" as a length, the whole string, an OD typed over drops the weight of the old size',
    wp: WP,
    run(app, assert) {
      const L = app.win.WTS_schem_lib;
      open(app, 'a1');
      const id = tubing(P(app).model()).rows[2].id, sz = () => side(app, '[data-k="size"]');
      P(app).select([id]); app.flush(10);
      assert.strictEqual(sz().value, '3.5|9.3', 'its own size is shown');
      assert.strictEqual(side(app, '[data-act="rowpipe"]').getAttribute('aria-disabled'), 'true', 'it is the pipe of the string');
      set(app, 'size', '2.875|6.5'); const ps = L.pipeSpec(2.875, 6.5, 'tubing');
      assert.ok(row(app, id).od_in === 2.875 && row(app, id).id_in === ps.id_in && row(app, id).wt_ppf === 6.5);
      click(app, '[data-act="rowpipe"]');
      const s = tubing(P(app).model()); assert.ok(s.pipe.od_in === 2.875 && s.rows.filter((r) => r.kind === 'tubing').every((r) => r.od_in === 2.875), 'every run of the old pipe');
      set(app, 'count', '100'); assert.ok(near(row(app, id).len_ft, 3100) && row(app, id).count === 100);
      set(app, 'len_ft', '20 jts'); assert.ok(near(row(app, id).len_ft, 620) && row(app, id).count === 20, '20 jts of 31 ft');
      set(app, 'jt_ft', '30'); assert.ok(row(app, id).count === 21 && near(row(app, id).len_ft, 620), 'the joints are counted again, the length stays');
      let el = set(app, 'count', '2.5'); assert.ok(/whole number/.test(note(el))); app.key(el, 'Escape');
      set(app, 'od_in', '3'); assert.ok(row(app, id).od_in === 3 && row(app, id).wt_ppf === undefined, 'no weight of another size'); assert.strictEqual(sz().value, '');
      assert.ok(!side(app, '[data-k="moveto"]'), 'a run of pipe is not moved to a depth');
      noErrors(app, assert);
    },
  },
  {
    name: 'PR4 the fit card: verdict words and text of WTS_schem.fitAt; passes, close fit, too wide, outside the setting range, not entered; OD | drift | ID drawn to scale',
    wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const S = app.win.WTS_schem, id = pick(app, 'packer'), card = () => side(app, '[data-s="fit"]').textContent;
      const says = () => { const x = S.fitAt(P(app).model(), id, P(app).api().ctx(), { fmt: app.win.WTS_schem_fmt }); assert.ok(card().includes(x.text) && card().includes(x.words), x.words + ' | ' + card()); return x.verdict; };
      assert.strictEqual(says(), 'noSize'); assert.ok(/size not entered/.test(card()));
      set(app, 'od_in', '8.25'); assert.strictEqual(says(), 'passes');
      const w = Array.from(side(app, '.wsb-r-g').querySelectorAll('rect')).map((r) => +r.getAttribute('width')); assert.ok(Math.abs(w[1] / w[0] - 8.25 / 8.681) < 0.002, 'to scale');
      set(app, 'od_in', '8.5'); assert.strictEqual(says(), 'close');
      set(app, 'od_in', '8.6'); assert.strictEqual(says(), 'tooWide'); assert.ok(/\u2717/.test(card()));
      set(app, 'od_in', '8.25'); set(app, 'f:setMin_in', '6'); set(app, 'f:setMax_in', '7'); assert.strictEqual(says(), 'outsideRange');
      assert.ok(/above the shoe/i.test(card()) && /perforations/.test(card()));
      noErrors(app, assert);
    },
  },
  {
    name: 'PR5 the entry\'s own fields (row and opts), state, barrier, label, note, group, part and serial numbers; grades and words are suggestions only',
    wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const L = app.win.WTS_schem_lib, id = pick(app, 'packer');
      L.entry('packer').fields.forEach((k) => assert.ok(side(app, '[data-k="f:' + k + '"]'), 'field ' + k));
      assert.ok(Array.from(app.el('wsb_dl_setMethod').querySelectorAll('option')).map((o) => o.getAttribute('value')).indexOf('hydraulic') !== -1, 'suggestions');
      assert.strictEqual(side(app, '[data-k="f:setMethod"]').value, '', 'not a default');
      set(app, 'f:setMethod', 'hydraulic'); set(app, 'f:pen', '2'); set(app, 'state', 'set'); set(app, 'barrier', 'P'); set(app, 'f:label', 'Main packer'); set(app, 'note', 'Set at a collar-free depth'); set(app, 'f:grp', 'Tail'); set(app, 'f:partNo', 'PN-1'); set(app, 'f:serial', 'SN-1');
      const r = row(app, id);
      assert.deepStrictEqual([r.opts.setMethod, r.pen, r.state, r.barrier, r.label, r.note, r.grp, r.partNo, r.serial], ['hydraulic', '2', 'set', 'P', 'Main packer', 'Set at a collar-free depth', 'Tail', 'PN-1', 'SN-1']);
      assert.ok(app.el('wsb_draw').textContent.includes('Main packer'), 'the label is the text on the drawing');
      set(app, 'f:setMethod', ''); set(app, 'state', ''); assert.ok(row(app, id).opts === undefined && row(app, id).state === undefined, 'cleared, no empty record');
      // a grade outside the list is kept as text and said
      const p = tubing(P(app).model()).rows[2].id; P(app).select([p]); app.flush(10);
      const el = set(app, 'f:grade', 'X-99'); assert.ok(row(app, p).grade === 'X-99' && /not in the grade list/.test(note(el)));
      noErrors(app, assert);
    },
  },
  {
    name: 'PR6 lines: protectors and channels of the lines passing a row, the count on a run, add and remove; a line picked in the drawing is edited and stays selected',
    wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const M = P(app).model(), l = M.lines[0], top = tubing(M).rows[0].id;
      P(app).select([top]); app.flush(10);
      assert.ok(/On this run: 10 protectors/.test(side(app, '[data-s="lines"]').textContent), side(app, '[data-s="lines"]').textContent);
      set(app, 'ln_clamp:' + l.id, 'both'); assert.ok(P(app).model().lines[0].clamp === 'both' && P(app).state().sel[0] === top && /On this run: 20/.test(side(app, '[data-s="lines"]').textContent));
      set(app, 'ln_ch:' + l.id, '2'); assert.strictEqual(P(app).model().lines[0].ch, 2);
      const el = set(app, 'ln_ch:' + l.id, '99'); assert.ok(/from 1 to 12/.test(note(el))); app.key(el, 'Escape');
      click(app, '[data-act="rowlndel"]'); assert.ok(P(app).model().lines.length === 0 && !side(app, '[data-d="lines"]'), 'removed');
      pick(app, 'sssv'); assert.ok(/No hydraulic control line ends here/.test(side(app, '[data-s="lines"]').textContent));
      click(app, '[data-act="rowline"]'); assert.strictEqual(app.win.WTS_schem_ext.lib.test.state().pane, 'line');
      P(app).undo(); app.flush(10); P(app).select([l.id]); app.flush(10);
      set(app, 'ln_name:' + l.id, 'Valve line'); set(app, 'ln_side:' + l.id, 'R');
      assert.ok(P(app).model().lines[0].name === 'Valve line' && P(app).model().lines[0].side === 'R' && P(app).state().sel[0] === l.id);
      noErrors(app, assert);
    },
  },
  {
    name: 'PR7 measured joints: a pasted list in metres, the sum is the length and the count, the length is then refused, a word is refused, forget',
    wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const id = tubing(P(app).model()).rows[2].id; P(app).select([id]); app.flush(10);
      const put = (t) => { const e = side(app, '[data-k="joints"]'); app.input(e, t, { change: false }); click(app, '[data-act="rowjoints"]'); return side(app, '[data-k="joints"]'); };
      let t = stored(app), e = put('9.45 abc 9.5'); assert.ok(stored(app) === t && /abc/.test(note(e)), note(e));
      e = put('945 950 m'); assert.ok(stored(app) === t && /check the unit/.test(note(e)));
      put('9.45 9.52 9.48 m');
      const r = row(app, id); assert.ok(r.lens_ft.length === 3 && r.count === 3 && near(r.len_ft, 28.45 / FT), String(r.len_ft));
      assert.strictEqual(side(app, '[data-k="joints"]').value, '', 'the box is empty again');
      assert.ok(/3 measured joints/.test(side(app, '[data-s="joints"]').textContent));
      e = set(app, 'len_ft', '500'); assert.ok(/measured joints/.test(note(e))); app.key(e, 'Escape');
      e = set(app, 'count', '4'); assert.ok(/measured joints/.test(note(e))); app.key(e, 'Escape');
      // decimal comma: a cell reads and shows it, a list too
      app.win.WTS_a11y.decimalComma(true); app.flush(50);
      try {
        const pk = pick(app, 'packer'); set(app, 'od_in', '8,25'); assert.ok(row(app, pk).od_in === 8.25 && side(app, '[data-k="od_in"]').value === '8,25', 'comma mode');
        set(app, 'len_ft', '7,5'); assert.strictEqual(row(app, pk).len_ft, 7.5); P(app).select([id]); app.flush(10);
        const e2 = side(app, '[data-k="joints"]'); app.input(e2, '9,45\n9,5', { change: false }); click(app, '[data-act="rowjoints"]'); assert.ok(!near(row(app, id).len_ft, 18.95) && /read in feet/.test(note(side(app, '[data-k="joints"]'))), 'no unit: asked first (plan 17.9)'); assert.strictEqual(side(app, '[data-act="rowjoints"]').textContent, 'Lengths are in feet: correct'); app.input(e2, '9,45\n9,51', { change: false }); assert.strictEqual(side(app, '[data-act="rowjoints"]').textContent, 'Use these joints', 'another text takes it back'); app.input(e2, '9,45\n9,5', { change: false }); click(app, '[data-act="rowjoints"]'); click(app, '[data-act="rowjoints"]'); assert.ok(near(row(app, id).len_ft, 18.95), String(row(app, id).len_ft));
      } finally { app.win.WTS_a11y.decimalComma(false); app.flush(50); }
      put('9.45 9.52 9.48 m');
      // a list left in the box belongs to this schematic only
      app.input(side(app, '[data-k="joints"]'), '9 9 9', { change: false });
      click(app, '[data-act="rowjclear"]'); assert.ok(row(app, id).lens_ft === undefined && near(row(app, id).len_ft, 28.45 / FT), 'the length stays');
      P(app).load(app.win.WTS_schem_lib.SAMPLES.a1.build(), 'test'); app.flush(10); P(app).select([id]); app.flush(10); assert.strictEqual(side(app, '[data-k="joints"]').value, '', 'gone with the other schematic');
      noErrors(app, assert);
    },
  },
  {
    name: 'PR8 several rows: group and name, barrier, order; copy and paste below on another string without serial numbers; save as assembly, a conflict asks for a second press',
    wp: WP,
    run(app, assert) {
      const W = app.win, U = W.WTS_schem_lib.userLib;
      open(app, 'a1');
      const s = tubing(P(app).model()), i = s.rows.findIndex((r) => r.kind === 'packer'), ids = Array.from(s.rows).slice(i, i + 3).map((r) => r.id);
      P(app).select([ids[0]]); app.flush(10); set(app, 'f:serial', 'SN-7');
      P(app).select(ids); app.flush(10);
      assert.ok(/3 rows selected on Tubing/.test(side(app, '.wsb-rowh').textContent));
      set(app, 'grpname', 'Tail'); assert.ok(ids.every((x) => row(app, x).grp === 'Tail') && P(app).state().sel.length === 3);
      set(app, 'barriers', 'S'); assert.ok(ids.every((x) => row(app, x).barrier === 'S'));
      UI.rowMenu(app, 'rowungroup'); assert.ok(ids.every((x) => !row(app, x).grp));
      UI.rowMenu(app, 'rowcopy'); assert.ok(/serial numbers stay with the original/.test(msg(app)));
      const c = casing(P(app).model()), n = c.rows.length; P(app).api().setSid(c.id); P(app).select([c.rows[0].id]); app.flush(10);
      UI.rowMenu(app, 'rowpaste');
      const c2 = casing(P(app).model()); assert.ok(c2.rows.length === n + 3 && c2.rows[1].kind === 'packer' && !c2.rows[1].serial && !c2.rows.some((r) => r.grp), kinds(c2));
      P(app).undo(); app.flush(10); P(app).select(ids); app.flush(10);
      const save = (nm) => { app.input(app.find('#wsb_dlg [data-k="asmname"]'), nm, { change: false }); app.click(app.find('#wsb_dlg [data-act="asmkeep"]')); app.flush(10); };
      UI.rowMenu(app, 'rowasm'); assert.ok(P(app).state().dialog === 'asmsave' && W.document.activeElement.getAttribute('data-k') === 'asmname', 'open, the cursor in the name');
      save(''); assert.strictEqual(U.list().length, 0); save('Tail set'); assert.ok(U.list('asm').length === 1 && P(app).state().dialog === null && U.list('asm')[0].rows.length === 3 && !U.list('asm')[0].rows[0].serial);
      UI.rowMenu(app, 'rowasm'); save('Tail set'); assert.ok(U.list().length === 1 && P(app).state().dialog === 'asmsave' && /press again to replace/.test(app.el('wsb_dlg').textContent));
      save('Tail set'); assert.ok(U.list().length === 1 && P(app).state().dialog === null);
      noErrors(app, assert);
    },
  },
  {
    name: 'PR9 the row menu: items(api) with their states, for the dots of the row panel and a right press; every item acts and closes the menu',
    wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const X = app.win.WTS_schem_ext.rowmenu, api = P(app).api(), it = (k) => X.items(api).filter((x) => x.act === k)[0];
      P(app).select([]); app.flush(10); assert.ok(['rowcopy', 'rowdel', 'rowup', 'rowgroup'].every((k) => it(k).disabled), 'nothing selected');
      P(app).select([tubing(P(app).model()).rows[0].id]); app.flush(10); assert.ok(it('rowup').disabled && !it('rowdown').disabled && it('rowtodepth').disabled, 'the first row, a run of pipe');
      const id = pick(app, 'sleeve'); assert.ok(!it('rowtodepth').disabled && it('rowpaste').disabled === !app.win.WTS_schem_ext.row.clipboard());
      const go = (k) => { UI.rowMenu(app, k); assert.strictEqual(P(app).state().menu, null, k + ' closes the menu'); };
      go('rowbarP'); assert.ok(row(app, id).barrier === 'P' && it('rowbarP').disabled); go('rowbar0'); assert.ok(!row(app, id).barrier);
      go('rowtodepth'); assert.strictEqual(app.win.document.activeElement.getAttribute('data-k'), 'moveto');
      go('rowins'); assert.strictEqual(app.win.document.activeElement.getAttribute('data-k'), 'libq');
      go('rowcopy'); go('rowpaste'); assert.ok(/sleeve sleeve/.test(kinds(tubing(P(app).model()))));
      go('rowdel'); assert.ok(!/sleeve sleeve/.test(kinds(tubing(P(app).model()))));
      X.act('rowdup', null, api); app.flush(10); noErrors(app, assert);
    },
  },
  {
    name: 'PR10 open sections stay open over a repaint and a selection; a message under a field waits for the end of a press; the focus stays when the fit card changes shape; previous / next',
    wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const id = pick(app, 'packer'), d = side(app, 'details[data-d="make"]');
      d.open = true; d.setAttribute('open', ''); d.dispatchEvent(new app.win.Event('toggle')); app.flush(5);
      const f = side(app, '[data-k="f:material"]'); f.focus(); set(app, 'od_in', '8.6');      // the card gains its outline: another shape
      assert.ok(f.isConnected && app.win.document.activeElement === f, 'the field with the focus was not replaced');
      assert.ok(side(app, 'details[data-d="make"]').hasAttribute('open'));
      click(app, '[data-act="rownext"]'); assert.ok(P(app).state().sel[0] !== id && side(app, 'details[data-d="make"]').hasAttribute('open')); click(app, '[data-act="rowprev"]'); assert.strictEqual(P(app).state().sel[0], id);
      const el = side(app, '[data-k="len_ft"]'), dn = side(app, '[data-act="rowmenu"]');      // 6.4: the actions of a row stand in the menu of the dots
      el.focus(); app.input(el, 'abc', { change: false }); ptr(app, dn, 'pointerdown'); app.change(el); app.flush(5);
      assert.ok(el.getAttribute('aria-invalid') === 'true' && !/not a length/.test(note(el)), 'marked at once, nothing moves under the pointer');
      ptr(app, dn, 'pointerup'); app.click(dn); app.flush(5); app.key(app.find('#wsb_ctx button'), 'Escape'); app.flush(5); assert.ok(/not a length/.test(note(el)), 'then said under the field');
      noErrors(app, assert);
    },
  },
  {
    name: 'PR11 Esc in the note puts back the stored note (also after a second edit); a refused text is named when the selection moves on, kept when the same press changes its row; one unit note for pasted joints; an automatic group tag is not offered as a name',
    wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const id = pick(app, 'packer'), box = () => side(app, '[data-k="note"]');
      ['Torque checked on 3 May', 'Second'].forEach((n) => {
        const el = box(); el.focus(); set(app, 'note', n); assert.strictEqual(row(app, id).note, n);
        const t = stored(app), u = P(app).state().undo;
        app.input(box(), n + 'x', { change: false }); app.key(box(), 'Escape'); assert.strictEqual(box().value, n, 'the stored note is back');
        app.change(box()); app.flush(10); assert.ok(stored(app) === t && P(app).state().undo === u, 'leaving the field changes nothing');
      });
      P(app).undo(); app.flush(10); app.key(box(), 'Escape'); assert.strictEqual(box().value, 'Torque checked on 3 May', 'after undo too');
      // refused, then the next row in the same press; then a row picked in the drawing
      const leave = (k, v, go) => {
        P(app).select([id]); app.flush(10); const t = stored(app), el = side(app, '[data-k="' + k + '"]');
        el.focus(); app.input(el, v, { change: false }); go(() => app.change(el)); app.flush(10);
        assert.ok(P(app).state().sel[0] !== id && stored(app) === t); return msg(app);
      };
      assert.strictEqual(leave('len_ft', '6..5', (blur) => { const b = side(app, '[data-act="rownext"]'); ptr(app, b, 'pointerdown'); blur(); ptr(app, b, 'pointerup'); app.click(b); }), 'Length of Production packer was not changed: That is not a length in the number format of the app.');
      const other = tubing(P(app).model()).rows[0].id;
      assert.ok(/^Outside diameter of Production packer was not changed: That is not a size/.test(leave('od_in', '8.x', (blur) => { blur(); P(app).select([other]); })));
      assert.ok(/Outside diameter of Production packer was not changed/.test(side(app, '[data-s="head"] .wsb-f-err').textContent), 'in the panel too');
      P(app).select([id]); app.flush(10); assert.ok(msg(app) === '' && !side(app, '[data-s="head"] .wsb-f-err'), 'said once');
      let el = set(app, 'od_in', '8.x'); app.key(el, 'Escape'); P(app).select([other]); app.flush(10); assert.strictEqual(msg(app), '', 'nothing after Esc');
      P(app).select([id]); app.flush(10); set(app, 'od_in', '8.x'); set(app, 'od_in', '8.25'); P(app).select([other]); app.flush(10); assert.strictEqual(msg(app), '', 'nothing after a good value');
      P(app).select([id]); app.flush(10); app.input(side(app, '[data-k="moveto"]'), 'deep'); assert.ok(/Give the depth/.test(msg(app)));
      app.key(side(app, '[data-k="moveto"]'), 'Shift'); P(app).select([other]); app.flush(10); assert.ok(/^Top depth of Production packer was not changed: Give the depth/.test(msg(app)), 'the top is a field like the others (6.4): ' + msg(app));
      // the press that leaves the field changes the same row
      P(app).select([id]); app.flush(10); el = side(app, '[data-k="id_in"]'); el.focus(); app.input(el, '4.x', { change: false });
      const at = () => tubing(P(app).model()).rows.findIndex((r) => r.id === id), was = at(), up = side(app, '[data-act="rowmenu"]');
      ptr(app, up, 'pointerdown'); app.change(el); ptr(app, up, 'pointerup'); app.click(up); app.flush(10); app.click(app.find('#wsb_ctx [data-act="rowup"]')); app.flush(10); el = side(app, '[data-k="id_in"]');
      assert.ok(at() < was && el.value === '4.x' && el.getAttribute('aria-invalid') === 'true' && /not a size/.test(note(el)), 'the refused text and its reason stay');
      set(app, 'id_in', '4'); el = side(app, '[data-k="id_in"]'); assert.ok(row(app, id).id_in === 4 && !el.hasAttribute('aria-invalid') && note(el) === '');
      // the same with a button outside the panel, and with one that writes the refused field itself: the panel's head says what was not changed (plan 17.6, L-3)
      const head = () => { const e = side(app, '[data-s="head"] .wsb-f-err'); return e ? e.textContent : ''; }, S = app.win.WTS_schem, tb = app.el('wsb_tb');
      [['id_in', '4.x', { note: 'n1' }], ['len_ft', '6..5', { len_ft: 7 }], ['id_in', '4.y', { id_in: 3.9 }]].forEach(([k, v, patch]) => {
        P(app).select([id]); app.flush(10); const e = side(app, '[data-k="' + k + '"]'); e.focus(); app.input(e, v, { change: false });
        ptr(app, tb, 'pointerdown'); app.change(e); ptr(app, tb, 'pointerup'); const M = P(app).model(), sid = tubing(M).id;
        assert.ok(P(app).commit(S.op.updateRow(M, sid, id, patch, {}), 'Another change')); app.flush(10);
        const f = side(app, '[data-k="' + k + '"]');      // the text and its reason stay where the change left the field alone; else the head says it
        if (!(k in patch)) assert.ok(f.value === v && f.getAttribute('aria-invalid') === 'true' && /not a size/.test(note(f)), 'kept: ' + note(f));
        else assert.ok(/was not changed: That is not a/.test(head()) && !f.hasAttribute('aria-invalid'), k + ' ' + JSON.stringify(patch) + ': ' + head());
        ptr(app, tb, 'pointerdown'); ptr(app, tb, 'pointerup'); const M2 = P(app).model(); P(app).commit(S.op.updateRow(M2, sid, id, { note: 'n' + v }, {}), 'Yet another'); app.flush(10); assert.strictEqual(head(), '', 'said once');
      });
      set(app, 'id_in', '4');
      // joints
      const pipe = tubing(P(app).model()).rows[2].id; P(app).select([pipe]); app.flush(10);
      app.input(side(app, '[data-k="joints"]'), '31.1 31.2 31.3', { change: false }); click(app, '[data-act="rowjoints"]'); click(app, '[data-act="rowjoints"]');
      assert.strictEqual((msg(app).match(/No unit was given/g) || []).length, 1, msg(app));
      // assembly name
      const ids = Array.from(tubing(P(app).model()).rows).slice(0, 2).map((r) => r.id), nm = () => { UI.rowMenu(app, 'rowasm'); return app.find('#wsb_dlg [data-k="asmname"]'); };
      P(app).select(ids); app.flush(10); UI.rowMenu(app, 'rowgroup'); assert.ok(/^g\d+$/.test(row(app, ids[0]).grp)); assert.strictEqual(nm().value, '');
      set(app, 'grpname', 'Tail'); assert.strictEqual(nm().value, 'Tail', 'a name the user gave is offered');
      noErrors(app, assert);
    },
  },
  {
    name: 'PR12 a no-go nipple with its seal bore and no ID: the panel says the bore can be less, in the unit of the page; an ID ends it',
    wp: 'V61-L2',
    run(app, assert) {
      const M = JSON.parse(JSON.stringify(app.win.WTS_schem_lib.SAMPLES.a1.build())), r = M.strings.filter((s) => s.role === 'tubing')[0].rows.filter((x) => x.kind === 'nipple')[0], has = () => (/No-go bore not entered[^.]*\.?[^.]*\./.exec(app.el('wsb_side').textContent) || [''])[0];
      open(app, 'a1'); P(app).select([r.id]); app.flush(10); assert.strictEqual(has(), '');
      Object.assign(r, { kind: 'nogo', sealBore_in: 2.75, id_in: null }); P(app).load(M, 'test'); app.flush(20); P(app).select([r.id]); app.flush(10);
      assert.strictEqual(has(), 'No-go bore not entered: the smallest bore can be less than 2.75 in.');
      app.win.WTS_units.setSystem('metric'); app.flush(20); try { assert.ok(/less than 69\.[89]\d* mm/.test(app.el('wsb_side').textContent), has()); } finally { app.win.WTS_units.setSystem('imperial'); app.flush(20); }
      set(app, 'id_in', '2.6'); assert.strictEqual(has(), ''); noErrors(app, assert);
    },
  },
];
