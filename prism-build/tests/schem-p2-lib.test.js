// Release 6.0 lane P2 — the library rail of the Well Schematic Builder (prism-build/49-calc-schem-ui-lib.js; docs/WELL-SCHEMATIC-PLAN.md §15 P2).
//   PL1 the module: one rail, no input with an id that is saved, every control named, nothing stored on open; no imperial token in Metric
//   PL2 a click adds below the selected row, at the string end above its end item, an end item after it; one undo step; blank sizes
//   PL3 the choice panel (the touch and keyboard twin of the drag): below the row, at the end, at a depth; a refused depth; a finger tap asks first
//   PL4 drag with the mouse: slop, the depth under the pointer, one undo step, Esc and a drop outside change nothing, a finger never drags
//   PL5 search: words, a size kept as the nominal size, "did you mean", nothing found; a casing tab lists the casing entries; recently used
//   PL6 pipe form (joints, length, another size), line form (only suitable tools), start form, surface equipment
//   PL7 kept assemblies: keep, conflict and replace, insert as one group (a second one is another group), at a depth exactly, rename, remove, export / import
//   PL8 templates: templateKeys() only, the reason a template does not suit, replace asks and lists what goes; own templates fitted to a bottom depth
//   PL9 hostile names are text everywhere
'use strict';

const WP = 'WSB-P2';
const FT = 0.3048;
const LIBKEY = 'wtspref_schem_lib';
const HOSTILE = '<img src=x onerror=alert(1)>';
// the token list of the metric sweep (tests/units-f47.test.js UA10)
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|°F|ft\/s|ft³|ft²|ft|bbls?|BPD|STB|MMSCFD|MSCFD|MMSCF|MMscf|Mscf|MSCF|scf|SCF|gpm|lbm|lb|inH2O|mph|in²|Btu|BTU)(?![A-Za-z0-9_])/g;
const P = (app) => app.win.WTS_schem_page;
const stored = (app) => app.win.localStorage.getItem('wts_schematic');
const tubing = (M) => M.strings.filter((s) => s.role === 'tubing')[0];
const casing = (M) => M.strings.filter((s) => s.role === 'casing' && s.kind === 'production')[0];
const kinds = (s) => Array.from(s.rows).map((r) => r.kind).join(' ');
const rowOf = (M, kind) => tubing(M).rows.filter((r) => r.kind === kind)[0];
const topOf = (app, id) => { const S = app.win.WTS_schem, M = P(app).model(), f = S.find(M, id); return S.depths(M).byString[f.sid].rows[f.i].top; };
const botOf = (app, sid) => app.win.WTS_schem.depths(P(app).model()).byString[sid].bot;
const near = (a, b) => Math.abs(a - b) <= 1e-6;
function open(app, k) {
  app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300);
  if (k) { P(app).load(app.win.WTS_schem_lib.SAMPLES[k].build(), 'test'); app.flush(20); }
}
function ptr(app, el, type, o) {
  el.dispatchEvent(new app.win.PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1 }, o)));
}
function noErrors(app, assert) { app.flush(3000); assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); assert.deepStrictEqual(app.consoleErrors(), [], 'no console error'); }
const msg = (app) => app.el('wsb_msg').textContent;
const rail = (app, q) => app.find('#wsb_rail ' + q);
const click = (app, q) => { const b = rail(app, q); if (!b) throw new Error('no ' + q); app.click(b); app.flush(10); };
const put = (app, k, v) => { app.input(rail(app, '[data-k="' + k + '"]'), v, { change: false }); app.flush(5); };
const T = (app) => app.win.WTS_schem_ext.lib.test.state();

module.exports = [
  {
    name: 'PL1 one rail module; no id on a control, every control named, nothing stored on open; no imperial unit token in Metric',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app);
      assert.ok(P(app).state().modules.indexOf('lib') !== -1 && rail(app, '.wsb-lib'), 'mounted in the rail');
      assert.ok(rail(app, '[data-act="libstart"]'), 'no string yet: the start form');
      assert.strictEqual(stored(app), null, 'nothing stored on open'); assert.strictEqual(W.localStorage.getItem(LIBKEY), null);
      W.WTS_units.setSystem('metric');
      try {
        P(app).load(W.WTS_schem_lib.SAMPLES.b2.build(), 'test'); app.flush(20);
        const bad = [], named = [];
        ['', 'pipe', 'line', 'tpl', 'asm'].forEach((p) => {
          if (p) click(app, '.wsb-l-t[data-act="libpane"][data-v="' + p + '"]');
          app.findAll('#wsb_rail button, #wsb_rail input, #wsb_rail select, #wsb_rail textarea').forEach((e) => {
            if (e.id && !(/^wsb_[a-z]_\w+$/.test(e.id) && e.closest('[data-no-persist]'))) bad.push(p + ': id ' + e.id);      // since 6.4 a used field carries an id for the help panel; nothing of it is saved
            if (!(e.getAttribute('aria-label') || e.textContent.trim())) named.push(p + ': ' + e.outerHTML.slice(0, 80));
          });
          const t = app.el('wsb_rail').textContent; UA10.lastIndex = 0; let m; while ((m = UA10.exec(t))) bad.push(p + ': ' + m[1]);
          if (p === 'pipe') assert.ok(/kg\/m/.test(rail(app, '[data-k="p_size"]').textContent), 'weights in kg/m');
        });
        assert.deepStrictEqual(bad, []); assert.deepStrictEqual(named, []);
        // refused entries carry no imperial unit either
        const clean = (w) => { const t = app.el('wsb_rail').textContent + ' ' + msg(app); UA10.lastIndex = 0; const m = UA10.exec(t); assert.ok(!m, w + ': ' + (m && t.slice(Math.max(0, m.index - 60), m.index + 20))); };
        click(app, '.wsb-l-t[data-act="libcat"][data-v="testing"]'); click(app, '[data-act="libpick"][data-v="e:jar"]'); put(app, 'at', 'deep'); click(app, '[data-act="libat"]'); clean('at a depth');
        click(app, '.wsb-l-t[data-v="tpl"]'); put(app, 't_bot', 'x'); app.key(rail(app, '[data-k="t_bot"]'), 'Enter'); app.flush(10); clean('template bottom');
        click(app, '.wsb-l-t[data-v="pipe"]'); ['x', '10 jts', '900000'].forEach((v) => { put(app, 'p_jt', ''); put(app, 'p_len', v); click(app, '[data-act="libpipego"]'); clean('pipe ' + v); });
        app.findAll('#wsb_rail button').forEach((b) => assert.ok(!/^(calculate|calc|compute|run|solve)/i.test(b.textContent.trim()), b.textContent));
      } finally { W.WTS_units.setSystem('imperial'); }
      noErrors(app, assert);
    },
  },
  {
    name: 'PL2 a click adds below the selected row; at the string end above its end item; an end item goes last; one undo step, blank sizes, entry options kept',
    wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const sid = tubing(P(app).model()).id, u = P(app).state().undo, bot = botOf(app, sid);
      assert.ok(/above row 10, Wireline entry guide, which ends the string/.test(rail(app, '.wsb-l-w').textContent), rail(app, '.wsb-l-w').textContent);
      click(app, '.wsb-l-t[data-v="nipple"]');
      let s = tubing(P(app).model());
      assert.ok(/nipple guide$/.test(kinds(s)) && P(app).state().undo === u + 1, 'above the entry guide: ' + kinds(s));
      const r = s.rows[s.rows.length - 2];
      assert.ok(r.lenNom === true && r.od_in === undefined && r.id_in === undefined, 'a placeholder length, blank sizes (D7)');
      assert.strictEqual(P(app).state().sel[0], r.id, 'the new row is selected');
      P(app).undo(); app.flush(10);
      P(app).select([rowOf(P(app).model(), 'sssv').id]); app.flush(10);
      assert.ok(/below row 2,/.test(rail(app, '.wsb-l-w').textContent), 'the line follows the selection');
      click(app, '.wsb-l-t[data-v="sleeve"]');
      s = tubing(P(app).model());
      assert.ok(/^tubing sssv sleeve tubing/.test(kinds(s)) && near(botOf(app, sid), bot), 'below the selected row, the string bottom stays (Keep depths): ' + kinds(s));
      assert.ok(/^Add Sliding sleeve below row 2/.test(msg(app)) && /gave/.test(msg(app)), msg(app));
      // an end item goes after the last row, with its own drawing option
      P(app).select([]); app.flush(10);
      put(app, 'libq', 'mule shoe'); click(app, '.wsb-l-list [data-act="libadd"][data-v="muleshoe"]');
      s = tubing(P(app).model());
      assert.ok(/guide muleshoe$/.test(kinds(s)) && s.rows[s.rows.length - 1].opts.style === 'mule', kinds(s));
      // a hanger with nothing selected goes to the top
      P(app).select([]); app.flush(10); put(app, 'libq', 'tubing hanger'); click(app, '.wsb-l-list [data-act="libadd"][data-v="thanger"]');
      assert.ok(/^thanger /.test(kinds(tubing(P(app).model()))), 'a hanger at the top');
      noErrors(app, assert);
    },
  },
  {
    name: 'PL3 the choice panel: where it goes and the depths it takes, at the end, at a depth (exact in Metric), a refused depth; a finger tap asks before it adds',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app, 'a1');
      const sl = rowOf(P(app).model(), 'sleeve').id;
      P(app).select([sl]); app.flush(10);
      const b = rail(app, '.wsb-l-t[data-v="nipple"]'), t0 = stored(app);
      ptr(app, b, 'pointerdown', { pointerType: 'touch' }); ptr(app, b, 'pointerup', { pointerType: 'touch' }); app.click(b); app.flush(10);
      assert.strictEqual(stored(app), t0, 'a tap changes nothing yet');
      assert.strictEqual(T(app).pick, 'e:nipple');
      const S = W.WTS_schem, d = S.depths(P(app).model()).byString[tubing(P(app).model()).id].rows, F = W.WTS_schem_fmt, i = S.find(P(app).model(), sl).i;
      assert.ok(rail(app, '[data-b="pane"]').textContent.includes('There it reaches from ' + F.depth(d[i].bot) + ' to ' + F.depth(d[i].bot + 2)), rail(app, '[data-b="pane"]').textContent);
      click(app, '[data-act="libhere"]');
      assert.ok(/sleeve nipple/.test(kinds(tubing(P(app).model()))) && T(app).pick === null, 'below the sleeve');
      // by mouse the "…" button asks too; the end of the string
      click(app, '.wsb-l-t[data-act="libcat"][data-v="testing"]');
      const jar = rail(app, '[data-act="libpick"][data-v="e:jar"]'); assert.ok(jar, 'the test tools list is open');
      app.click(jar); app.flush(10); click(app, '[data-act="libend"]');
      assert.ok(/jar guide$/.test(kinds(tubing(P(app).model()))), kinds(tubing(P(app).model())));
      // at a depth
      app.click(rail(app, '[data-act="libpick"][data-v="e:jar"]')); app.flush(10);
      put(app, 'at', 'deep'); click(app, '[data-act="libat"]');
      assert.ok(/Give the depth as a number/.test(rail(app, '[data-b="pane"]').textContent) && /Give the depth/.test(msg(app)), 'a refused depth, in place and in the message');
      put(app, 'at', '1500 m'); app.key(rail(app, '[data-k="at"]'), 'Enter'); app.flush(10);
      assert.strictEqual(topOf(app, P(app).state().sel[0]), 1500 / FT, '1500 m typed in Imperial');
      assert.strictEqual(T(app).pick, null, 'the panel closed');
      app.click(rail(app, '[data-act="libpick"][data-v="e:jar"]')); app.flush(10); app.key(rail(app, '[data-k="at"]'), 'Escape'); app.flush(10);
      assert.strictEqual(T(app).pick, null, 'Esc closes it');
      noErrors(app, assert);
    },
  },
  {
    name: 'PL4 drag with the mouse: 6 px slop, dropped at the depth under the pointer on a 0.1 step, one undo step; Esc or a drop outside changes nothing; a finger never drags',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app, 'a1');
      const api = P(app).api(), md0 = api.mdAt, src = rail(app, '.wsb-l-t[data-v="nipple"]'), root = rail(app, '.wsb-ext-b'), sid = tubing(P(app).model()).id;
      let at = { sid, md: 4000.04 };
      api.mdAt = () => at;
      try {
        const u = P(app).state().undo;
        ptr(app, src, 'pointerdown', { clientX: 10, clientY: 10 }); ptr(app, src, 'pointermove', { clientX: 12, clientY: 11 });
        assert.strictEqual(T(app).dragging, false, 'inside the slop');
        ptr(app, src, 'pointermove', { clientX: 200, clientY: 100 });
        assert.strictEqual(T(app).dragging, true);
        const chip = app.find('.wsb-l-chip'); assert.ok(chip && /Landing nipple at 4,000\.00 ft on Tubing/.test(chip.textContent), 'the chip says where');
        ptr(app, src, 'pointerup', { clientX: 200, clientY: 100 }); ptr(app, root, 'lostpointercapture', {}); app.click(src); app.flush(10);
        assert.strictEqual(P(app).state().undo, u + 1, 'one step; the click that ends the drag adds nothing');
        assert.strictEqual(topOf(app, P(app).state().sel[0]), 4000);
        assert.ok(!app.find('.wsb-l-chip'), 'the chip is gone');
        // outside the drawing, and Esc
        const t = stored(app); at = null;
        ptr(app, src, 'pointerdown', { clientX: 10, clientY: 10 }); ptr(app, src, 'pointermove', { clientX: 200, clientY: 100 }); ptr(app, src, 'pointerup', {}); ptr(app, root, 'lostpointercapture', {}); app.click(src); app.flush(10);
        assert.strictEqual(stored(app), t, 'dropped outside');
        at = { sid, md: 3000 };
        ptr(app, src, 'pointerdown', { clientX: 10, clientY: 10 }); ptr(app, src, 'pointermove', { clientX: 200, clientY: 100 }); app.key(src, 'Escape'); ptr(app, src, 'pointerup', {}); app.flush(10);
        assert.ok(stored(app) === t && !T(app).dragging && !app.find('.wsb-l-chip'), 'Esc');
        ptr(app, src, 'pointerdown', { clientX: 10, clientY: 10, pointerType: 'touch' }); ptr(app, src, 'pointermove', { clientX: 200, clientY: 100, pointerType: 'touch' });
        assert.strictEqual(T(app).dragging, false, 'a finger scrolls');
      } finally { api.mdAt = md0; }
      noErrors(app, assert);
    },
  },
  {
    name: 'PL5 search: words, a size kept as the nominal size, "did you mean", nothing found, Enter adds the first hit but never a guess; the casing tab lists casing entries; recently used',
    wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const L = app.win.WTS_schem_lib, names = () => app.findAll('#wsb_rail .wsb-l-list [data-act="libadd"]').map((x) => x.getAttribute('data-v'));
      const q = rail(app, '[data-k="libq"]');
      put(app, 'libq', '7 packer');
      assert.ok(rail(app, '[data-k="libq"]') === q, 'the search field is not replaced while typing');
      assert.ok(names()[0] === 'packer' && /nominal size 7"/.test(rail(app, '.wsb-l-list').textContent));
      app.key(q, 'Enter'); app.flush(10);
      const r = app.win.WTS_schem.find(P(app).model(), P(app).state().sel[0]).obj;
      assert.ok(r.kind === 'packer' && r.opts.size_in === 7 && r.od_in === undefined, 'the size is the nominal size, the OD stays blank');
      const t = stored(app);
      put(app, 'libq', 'packet'); assert.ok(/Did you mean/.test(rail(app, '.wsb-l-list').textContent) && names().indexOf('packer') !== -1, 'did you mean');
      app.key(q, 'Enter'); app.flush(10); assert.strictEqual(stored(app), t, 'Enter does not take a guess');
      put(app, 'libq', 'zzzz'); assert.ok(/Nothing found/.test(rail(app, '.wsb-l-list').textContent) && names().join() === 'tool');
      put(app, 'libq', '');
      assert.strictEqual(T(app).recent[0], 'packer'); assert.ok(/Recently used/.test(rail(app, '.wsb-l-list').textContent));
      // the casing tab
      P(app).api().setSid(casing(P(app).model()).id); app.flush(10);
      assert.ok(!/Recently used/.test(rail(app, '.wsb-l-list').textContent), 'a packer is no casing item');
      L.CATS.forEach((c) => {
        const b = rail(app, '.wsb-l-cat[data-v="' + c.key + '"]'); if (!b) return;
        if (b.getAttribute('aria-expanded') !== 'true') click(app, '.wsb-l-cat[data-v="' + c.key + '"]');
        app.findAll('#wsb_rail .wsb-l-in [data-act="libadd"]').forEach((x) => { const e = L.entry(x.getAttribute('data-v')); assert.ok(!e.roles.length || e.roles.indexOf('casing') !== -1, e.key + ' on a casing string'); });
      });
      click(app, '.wsb-l-t[data-v="collar"]');
      assert.ok(/collar shoe$/.test(kinds(casing(P(app).model()))), 'a float collar goes above the shoe: ' + kinds(casing(P(app).model())));
      noErrors(app, assert);
    },
  },
  {
    name: 'PL6 pipe form: joints, a length, another size with its table ID. Line form: suitable tools only. Start form; surface equipment',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app);
      // start a string from nothing
      click(app, '[data-act="libstart"]'); assert.ok(/Pick the size/.test(rail(app, '[data-b="pane"]').textContent) && stored(app) === null);
      const sz = rail(app, '[data-k="s_size"]'), opt = Array.from(sz.querySelectorAll('option')).filter((o) => o.value.indexOf('3.5|9.3') === 0)[0];
      app.select(sz, opt.value); put(app, 's_bot', '3000 m'); click(app, '[data-act="libstart"]');
      let s = tubing(P(app).model());
      assert.ok(s.rows.length === 1 && s.rows[0].len_ft === 3000 / FT && s.pipe.id_in === 2.992 && P(app).state().undo === 1, 'tubing 3-1/2" to 3000 m, one step');
      // pipe
      open(app, 'a1');
      const sid = tubing(P(app).model()).id, b0 = botOf(app, sid);
      click(app, '.wsb-l-t[data-v="pipe"]');
      assert.strictEqual(rail(app, '[data-k="p_size"]').value, 'same', 'the size of the string is offered first');
      click(app, '[data-act="libpipego"]'); assert.ok(/number of joints written as 10 jts/.test(rail(app, '[data-b="pane"]').textContent));
      put(app, 'p_len', '10 jts'); click(app, '[data-act="libpipego"]');
      assert.ok(near(botOf(app, sid), b0 + 310), '10 joints of 31 ft at the end: ' + botOf(app, sid));
      P(app).select([rowOf(P(app).model(), 'tubing').id]); app.flush(10);
      const v0 = topOf(app, rowOf(P(app).model(), 'sssv').id); put(app, 'p_len', '100'); click(app, '[data-act="libpipego"]');
      assert.ok(tubing(P(app).model()).rows[0].len_ft === 410 && topOf(app, rowOf(P(app).model(), 'sssv').id) === v0 + 100 && /slid down/.test(msg(app)), 'more of the same pipe joins its run; what slid is said');
      P(app).undo(); app.flush(10); P(app).select([rowOf(P(app).model(), 'tubing').id]); app.flush(10); put(app, 'p_len', '100');
      app.select(rail(app, '[data-k="p_size"]'), Array.from(rail(app, '[data-k="p_size"]').querySelectorAll('option')).filter((o) => /^4\.5\|/.test(o.value))[0].value); click(app, '[data-act="libpipego"]');
      const r = W.WTS_schem.find(P(app).model(), P(app).state().sel[0]).obj, ps = W.WTS_schem_lib.pipeSpec(4.5, r.wt_ppf, 'tubing');
      assert.ok(r.od_in === 4.5 && r.id_in === ps.id_in && r.len_ft === 100, '4-1/2" from the pipe table');
      // a line: the valve is the one tool that takes a hydraulic line; no tool takes a cable
      click(app, '.wsb-l-t[data-v="line"]');
      app.select(rail(app, '[data-k="ln_kind"]'), 'elec'); assert.ok(/Nothing on Tubing takes this kind of line/.test(rail(app, '[data-b="pane"]').textContent) && !rail(app, '[data-act="liblinego"]'));
      app.select(rail(app, '[data-k="ln_kind"]'), 'hyd');
      assert.strictEqual(rail(app, '[data-k="ln_to"]').querySelectorAll('option').length, 1);
      put(app, 'ln_ch', '0'); click(app, '[data-act="liblinego"]'); assert.ok(/whole number from 1 to 12/.test(rail(app, '[data-b="pane"]').textContent));
      put(app, 'ln_ch', '2'); const n = P(app).model().lines.length; click(app, '[data-act="liblinego"]');
      const l = P(app).model().lines; assert.ok(l.length === n + 1 && l[n].ch === 2 && l[n].toRow === rowOf(P(app).model(), 'sssv').id, 'the line ends at the valve');
      // surface equipment is no row
      put(app, 'libq', 'flowhead'); const k0 = kinds(tubing(P(app).model())); click(app, '.wsb-l-list [data-act="libadd"][data-v="flowhead"]');
      assert.ok(P(app).model().surface.kind === 'flowhead' && kinds(tubing(P(app).model())) === k0, 'drawn above the datum');
      noErrors(app, assert);
    },
  },
  {
    name: 'PL7 kept assemblies: keep, conflict, insert as one group and a second one as another, at a depth exactly with true notes, rename, remove; export and import with a conflict',
    wp: WP,
    run(app, assert) {
      const W = app.win, U = W.WTS_schem_lib.userLib;
      open(app, 'a1');
      const s0 = tubing(P(app).model()), i = s0.rows.findIndex((r) => r.kind === 'packer'), ids = Array.from(s0.rows).slice(i, i + 3).map((r) => r.id), L = 6 + 54 + 2, sid = s0.id, bot = botOf(app, sid);
      click(app, '.wsb-l-t[data-v="asm"]'); assert.ok(/select its rows/.test(rail(app, '[data-b="pane"]').textContent));
      P(app).select(ids); app.flush(10);
      click(app, '[data-act="libsave"]'); assert.ok(/Give it a name first/.test(rail(app, '[data-b="pane"]').textContent));
      put(app, 'save_asm', 'Tail set'); app.key(rail(app, '[data-k="save_asm"]'), 'Enter'); app.flush(10);
      assert.strictEqual(U.list('asm').length, 1);
      put(app, 'save_asm', 'tail SET'); click(app, '[data-act="libsave"]'); assert.ok(U.list('asm').length === 1 && rail(app, '[data-act="libsaverep"]'), 'the same name asks');
      click(app, '[data-act="libsaverep"]'); assert.ok(U.list('asm').length === 1 && U.list('asm')[0].name === 'tail SET', 'replaced');
      const id = U.list('asm')[0].id;
      // insert twice: two groups, one undo step each
      P(app).select([rowOf(P(app).model(), 'sssv').id]); app.flush(10);
      const u = P(app).state().undo;
      click(app, '[data-act="libadd"][data-v="u:' + id + '"]');
      assert.ok(/^tubing sssv packer tubing nipple tubing/.test(kinds(tubing(P(app).model()))) && P(app).state().undo === u + 1 && near(botOf(app, sid), bot), kinds(tubing(P(app).model())));
      // at a depth: the top of the set at the depth, the bottom of the string stays, the notes name the rows as they are now
      app.click(rail(app, '[data-act="libpick"][data-v="u:' + id + '"]')); app.flush(10); put(app, 'at', '4000'); click(app, '[data-act="libat"]');
      const M = P(app).model(), sel = Array.from(P(app).state().sel), S = W.WTS_schem, d = S.depths(M).byString[sid];
      assert.ok(sel.length === 3 && topOf(app, sel[0]) === 4000 && near(d.rows.filter((r) => r.id === sel[2])[0].bot, 4000 + L) && near(d.bot, bot), 'the set stands at 4,000 ft');
      assert.deepStrictEqual(Array.from(new Set(Array.from(tubing(M).rows).map((r) => r.grp).filter(Boolean))), ['tail SET', 'tail SET (2)'], 'two groups');
      const m = /([A-Za-z ]+) \(row (\d+)\) gave/.exec(msg(app)), giver = tubing(M).rows[+m[2] - 1];
      assert.ok(giver && giver.kind === 'tubing' && S.find(M, sel[2]).i + 1 === +m[2] - 1, 'the run below the set gave the length: ' + msg(app));
      // rename, remove (asks once)
      click(app, '[data-act="libedit"]'); put(app, 'ren', 'Tail pipe'); click(app, '[data-act="librename"]'); assert.strictEqual(U.get(id).name, 'Tail pipe');
      const file = U.exportText();
      click(app, '[data-act="libedit"]'); click(app, '[data-act="libremove"]'); assert.strictEqual(U.list().length, 1, 'asks'); click(app, '[data-act="libremove"]'); assert.strictEqual(U.list().length, 0);
      // import the text back; a second import of the same file asks
      put(app, 'libtext', 'nonsense'); click(app, '[data-act="libimport"]'); assert.ok(/not a library file/.test(rail(app, '[data-b="pane"]').textContent));
      put(app, 'libtext', file); click(app, '[data-act="libimport"]'); assert.strictEqual(U.list().length, 1);
      put(app, 'libtext', file); click(app, '[data-act="libimport"]'); assert.ok(U.list().length === 1 && /already holds Tail pipe/.test(rail(app, '[data-b="pane"]').textContent));
      // the library file goes out through the host's save dialog (an anchor download here)
      click(app, '.wsb-l-d [data-act="libexport"]'); assert.ok(!/cannot be saved/.test(msg(app)), msg(app));
      click(app, '[data-act="libimpans"][data-v="both"]'); assert.deepStrictEqual(Array.from(U.list()).map((x) => x.name), ['Tail pipe', 'Tail pipe (2)']);
      noErrors(app, assert);
    },
  },
  {
    name: 'PL8 templates: templateKeys() only; a reason for each that does not suit; replacing asks and lists what goes; the bottom depth is met; an own template is fitted; a refused depth',
    wp: WP,
    run(app, assert) {
      const W = app.win, L = W.WTS_schem_lib;
      open(app, 'a1');
      const sid = tubing(P(app).model()).id, t0 = stored(app);
      click(app, '.wsb-l-t[data-v="tpl"]');
      const shown = app.findAll('#wsb_rail [data-act="libtpl"]').map((x) => x.getAttribute('data-v').slice(2)).sort();
      assert.deepStrictEqual(shown, Array.from(L.templateKeys()).filter((k) => k !== 'velocity').sort(), 'exactly the offered ones');
      assert.strictEqual(app.findAll('#wsb_rail [data-act="libinner"]').length, 1, 'the velocity string opens the form: it never replaces the rows of the tubing (plan 19.10)');
      const oh = rail(app, '[data-v="t:ohtest"]'); assert.ok(oh.getAttribute('aria-disabled') === 'true' && oh.textContent.includes(L.fits('ohtest', P(app).model(), { sid }).text), 'with its reason');
      app.click(oh); app.flush(10); assert.strictEqual(stored(app), t0);
      put(app, 't_bot', '7000'); app.key(rail(app, '[data-k="t_bot"]'), 'Enter'); app.flush(10);
      click(app, '[data-v="t:gaslift"]');
      const ask = rail(app, '.wsb-l-ask').textContent;
      assert.ok(stored(app) === t0 && /Production packer/.test(ask) && /1 line or cable/.test(ask) && /Stays:.*perforations/.test(ask), ask);
      click(app, '[data-act="libtplno"]'); assert.ok(!rail(app, '.wsb-l-ask') && stored(app) === t0);
      const u = P(app).state().undo; click(app, '[data-v="t:gaslift"]'); click(app, '[data-act="libtplgo"]');
      assert.ok(P(app).state().undo === u + 1 && near(botOf(app, sid), 7000) && /spm/.test(kinds(tubing(P(app).model()))), kinds(tubing(P(app).model())));
      // keep it, then fit it to another depth
      click(app, '.wsb-l-t[data-v="tpl"]'); put(app, 'save_tpl', 'My lift string'); click(app, '[data-act="libsave"][data-v="tpl"]');
      const id = L.userLib.list('tpl')[0].id, k = kinds(tubing(P(app).model())), spm = Array.from(tubing(P(app).model()).rows).filter((r) => r.kind === 'spm').map((r) => r.len_ft);
      put(app, 't_bot', '6000'); app.key(rail(app, '[data-k="t_bot"]'), 'Enter'); app.flush(10);
      click(app, '[data-act="libtpl"][data-v="' + id + '"]'); click(app, '[data-act="libtplgo"]');
      const s = tubing(P(app).model());
      assert.ok(near(botOf(app, sid), 6000) && kinds(s) === k && !s.rows.some((r) => r.grp), 'fitted to 6,000 ft, no group left: ' + kinds(s));
      assert.deepStrictEqual(Array.from(s.rows).filter((r) => r.kind === 'spm').map((r) => r.len_ft), spm, 'the tools keep their lengths');
      click(app, '.wsb-l-t[data-v="tpl"]'); put(app, 't_bot', 'x'); app.key(rail(app, '[data-k="t_bot"]'), 'Enter'); app.flush(10); assert.ok(/That is not a depth/.test(rail(app, '[data-b="pane"]').textContent));
      noErrors(app, assert);
    },
  },
  {
    name: 'PL9 hostile library and row names are text in the rail, the choice panel, the message and the drawing ghost',
    wp: WP,
    run(app, assert) {
      const W = app.win, U = W.WTS_schem_lib.userLib;
      open(app, 'a1');
      assert.ok(U.save(app.toWin({ type: 'asm', name: HOSTILE, rows: [{ kind: 'nipple', name: HOSTILE, len_ft: 2 }] })).ok); assert.ok(U.save(app.toWin({ type: 'tpl', name: HOSTILE, rows: [{ kind: 'tubing', name: HOSTILE, len_ft: 2 }] })).ok);
      const id = U.list('asm')[0].id;
      click(app, '.wsb-l-t[data-v="tpl"]'); click(app, '[data-act="libtpl"][data-v="' + U.list('tpl')[0].id + '"]');
      click(app, '.wsb-l-t[data-v="asm"]'); click(app, '[data-act="libedit"]');
      app.click(rail(app, '[data-act="libpick"][data-v="u:' + id + '"]')); app.flush(10); click(app, '[data-act="libhere"]');
      put(app, 'libq', 'img'); click(app, '.wsb-l-t[data-v="line"]');
      assert.strictEqual(app.findAll('#pgBody img').length, 0); assert.ok(app.el('wsb_rail').textContent.includes(HOSTILE));
      assert.ok(!app.dialogs.some((d) => d.type === 'alert')); noErrors(app, assert);
    },
  },
];
