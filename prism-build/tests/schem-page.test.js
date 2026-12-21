// Release 6.0 Wave 0 — the page shell of the Well Schematic Builder (route schematic, prism-build/49-calc-schem.js;
// docs/WELL-SCHEMATIC-PLAN.md D1–D15 and section 9; frozen contract tests/_schem-shapes.js API.WTS_schem_page, EXT_*).
//   SP1  registry entry: key / title / navTitle / group / icon / hooks {silent, after, store} / status(), no pinned search word, the last row
//        of Production & Reservoir, a dashboard tile; the WTS_schem_page names of the fixture
//   SP2  first open with empty storage: one render, one calc, WTS_state.schematic, nothing stored; the markup contract (editor rp-skip /
//        data-rp-nosnap / data-no-persist, the command box, the drawing container, Notes); clicks in the editor write no record; no timer
//   SP3  "Load the example" (A-1): every row, string and item drawn by id; wts_schematic written once (and no page record); KPIs, state,
//        status, the five report blocks; Undo goes back to "nothing stored", Redo forward
//   SP4  the command box: Enter previews (nothing applied), Enter again applies; "packer at 2500 m" lands at exactly 2500 m; Undo / Redo
//        restore the exact stored texts; Escape, an edit after the preview, a failing entry, the Apply button, "undo" typed
//   SP5  Metric with a sample, a row selected and both views: no imperial unit token (the UA10 token list) and 2,500.00 m shown; a unit switch
//        repaints the page
//   SP6  decimal comma: the command box is never rewritten ("2500,5" stays), "packer at 2500,5 m" lands at 2500.5 m; the CSV Number column
//        is the same with 1,5 off and on
//   SP7  a reload restores the drawing from storage (reading writes nothing; the undo steps do not survive)
//   SP8  project New clears the schematic and the undo steps
//   SP9  a second well has its own schematic: Undo never writes the other well's model; switching back restores; project round trip
//   SP10 hostile text (row name, string name, title) is escaped in the drawing, the panel, the tally, the tabs and the report
//   SP11 the WTS_schem_ext host: side / view / dialog / menu slots, an unknown slot ignored, html / bind / render / act / onModel calls,
//        the api keys of the fixture
//   SP12 the report model (collectPageReport with an XMLSerializer shim): figure, Summary, Casing programme, String tally, Checks, Notes;
//        the figure is at most 1.3 times as high as wide for both samples; nothing of the editor in it
//   SP13 the drawing: click selects, arrows step, Delete with Ctrl+Z / Ctrl+Y, keys in a field are left alone, "/" focuses the box;
//        mouse drag of a selected tool → op.moveTo at the depth under the pointer; a touch swipe scrolls, a held touch drags
//   SP14 the row panel: untagged text cells converted when edited (Metric length and OD exact), a bad length refused, Move up / down,
//        Duplicate, Delete, Move to depth
//   SP15 phone 390 px: one column, a sticky toolbar, tables scroll sideways (data-no-stack), no fixed overlay
'use strict';

const fs = require('fs');
const path = require('path');
const FX = require('./_schem-shapes.js');

const WP = 'WSB-W0';
const KEY = FX.STORE.KEY;
const FT = 0.3048;
const HOSTILE = '<img src=x onerror=alert(1)>';
// the UA10 metric sweep's own token list (tests/units-f47.test.js); SP5 checks that the two literals are the same text
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|°F|ft\/s|ft³|ft²|ft|bbls?|BPD|STB|MMSCFD|MSCFD|MMSCF|MMscf|Mscf|MSCF|scf|SCF|gpm|lbm|lb|inH2O|mph|in²|Btu|BTU)(?![A-Za-z0-9_])/g;
const XMLS = { XMLSerializer: function () { this.serializeToString = (n) => n.outerHTML; } };

const P = (app) => app.win.WTS_schem_page;
const stored = (app) => app.win.localStorage.getItem(KEY);
const plain = (x) => JSON.parse(JSON.stringify(x));
function open(app) {
  const b = app.find('#sidebar .nav-btn[data-p="schematic"]');
  if (!b) throw new Error('no schematic nav button');
  app.click(b); app.flush(300);
  if (!app.el('wsb_root')) throw new Error('the schematic page did not render');
}
function sample(app, k) {
  const b = app.find('#wsb_tb_menus [data-act="sample"][data-v="' + k + '"]');
  if (!b) throw new Error('no sample item ' + k);
  app.click(b); app.flush(50);
}
function type(app, text) { const el = app.el('wsb_cmd'); app.input(el, text, { change: false }); app.key(el, 'Enter'); app.flush(10); }
function enter(app) { app.key(app.el('wsb_cmd'), 'Enter'); app.flush(10); }
function keyOn(app, el, key, mods) {
  const ev = new app.win.KeyboardEvent('keydown', Object.assign({ key, bubbles: true, cancelable: true }, mods || {}));
  el.dispatchEvent(ev); app.flush(10);
  return ev;
}
function ptr(app, el, type, o) {
  el.dispatchEvent(new app.win.PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1 }, o)));
}
const textOf = (root) => {
  const parts = [];
  (function walk(n) {
    if (!n) return;
    if (n.nodeType === 3) { parts.push(n.textContent); return; }
    const tn = String(n.tagName || '').toUpperCase();
    if (tn === 'STYLE' || tn === 'SCRIPT') return;
    (n.childNodes || []).forEach(walk);
  })(root);
  return parts.join(' ').replace(/\s+/g, ' ');
};
function tokens(t) { const c = {}; let m; UA10.lastIndex = 0; while ((m = UA10.exec(t))) c[m[1]] = (c[m[1]] || 0) + 1; return c; }
const tubing = (M) => M.strings.filter((s) => s.role === 'tubing')[0];
const rowOf = (M, kind) => tubing(M).rows.filter((r) => r.kind === kind)[0];
function topOf(W, M, id) { const f = W.WTS_schem.find(M, id); return W.WTS_schem.depths(M).byString[f.sid].rows[f.i].top; }
function botOf(W, M, sid) { return W.WTS_schem.depths(M).byString[sid].bot; }
function csvNums(app) {
  const csv = app.win.WTS_resultsToCSV(app.win.WTS_pageResults()), o = {}, seen = {};
  csv.split('\r\n').filter(Boolean).forEach((l) => {
    const r = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (q) { if (c === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { r.push(cur); cur = ''; } else cur += c;
    }
    r.push(cur);
    if (r[0] !== 'Results' || r[5] === '' || r[5] == null) return;
    let k = r.slice(0, 4).join('|'); seen[k] = (seen[k] || 0) + 1; k += '#' + seen[k]; o[k] = Number(r[5]);
  });
  return o;
}
function noErrors(app, assert) { assert.deepStrictEqual(app.consoleErrors(), [], 'no console error'); }

module.exports = [
  {
    name: 'SP1 registry entry (D1): key, titles, group, icon, hooks {silent, after, store}, status(); no pinned search word; the last row of Production & Reservoir; a tile; the page API names',
    wp: WP,
    run(app, assert) {
      const W = app.win, e = W.WTS_calcRegistry.schematic;
      assert.ok(e && e.key === 'schematic' && e.title === 'Well Schematic Builder' && e.navTitle === 'Well Schematic' && e.group === 'Production & Reservoir', 'D1 names');
      assert.ok(/^&#\d+;$/.test(e.icon), 'one numeric entity: ' + e.icon);
      assert.ok(typeof e.render === 'function' && typeof e.status === 'function', 'render, status');
      assert.ok(e.hooks && e.hooks.silent === true && typeof e.hooks.after === 'function' && typeof e.hooks.store === 'function', 'one calc on open, no page record');
      assert.ok(typeof e.sub === 'string' && e.sub.length > 10 && e.sub.length <= 80 && typeof e.desc === 'string' && e.desc.length > 10, 'sub and desc');
      assert.ok(!/safety|electrical|voltage|kill|vogel|deliverab|meter proving/i.test([e.title, e.navTitle, e.sub, e.desc].join(' ')), 'no word the search tests pin');
      assert.strictEqual(typeof W.calcSchematic, 'function', 'window.calcSchematic');
      const api = FX.API.WTS_schem_page;
      api.fn.w0.concat(api.fn.w1).forEach((n) => assert.strictEqual(typeof W.WTS_schem_page[n], 'function', 'WTS_schem_page.' + n));
      assert.strictEqual(typeof W.WTS_schem_page.test, 'object', 'test hook');
      const b = app.find('#sidebar .nav-btn[data-p="schematic"]');
      assert.ok(b && !b.classList.contains('nav-hub-member'), 'its own sidebar row');
      assert.ok(/Well Schematic/.test(b.textContent), 'sidebar label = navTitle');
      const rows = Array.from(b.closest('.nav-group').querySelectorAll('.nav-btn')).filter((x) => !x.classList.contains('nav-hub-member')).map((x) => x.getAttribute('data-p') || 'hub:' + x.getAttribute('data-hub'));
      assert.deepStrictEqual(rows.slice(-2), ['buildup', 'schematic'], 'appended after Build-up Surveillance: ' + rows.join(','));
      assert.ok(rows.length <= 8, 'group within 8 rows');
      app.hook.nav('home'); app.flush(30);
      assert.ok(app.find('#pgBody .dc-fav[data-fav="schematic"]'), 'dashboard tile');
      const s = e.status();
      assert.deepStrictEqual(Object.keys(s).sort(), ['at', 'next', 'state', 'text']);
      assert.strictEqual(s.state, 'empty');
      noErrors(app, assert);
    },
  },
  {
    name: 'SP2 first open, empty storage: one render + one calc, WTS_state.schematic, nothing stored; editor / command box / drawing markup; Notes; editor clicks write no record; no timer',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app);
      assert.deepStrictEqual(plain(P(app).test.counts()), { renders: 1, calcs: 1 }, 'one render and one calc on open (hooks.silent + after)');
      const st = W.WTS_state.schematic;
      assert.ok(st && st.ok === false && st.strings === 0 && st.rows === 0 && st.checksOpen === null && typeof st.ts === 'number', 'state: ' + JSON.stringify(st));
      assert.deepStrictEqual(Object.keys(st).sort(), ['checksOpen', 'ok', 'rev', 'rows', 'strings', 'td_ft', 'tools', 'ts'], 'plan section 9 fields only');
      assert.strictEqual(stored(app), null, 'reading never writes');
      // editor contract (D4, D11)
      const root = app.el('wsb_root'), ed = app.find('#wsb_root .wsb-ed');
      assert.ok(root.hasAttribute('data-no-persist'), '#wsb_root data-no-persist');
      assert.ok(ed.classList.contains('rp-skip') && ed.hasAttribute('data-rp-nosnap'), 'editor out of reports and snapshots');
      const draw = app.el('wsb_draw');
      assert.ok(draw.getAttribute('role') === 'application' && draw.classList.contains('rp-skip') && /schematic/i.test(draw.getAttribute('aria-label')), 'drawing container');
      assert.ok(!draw.closest('.rbox'), 'the interactive drawing is outside .rbox');
      // the command box (D5)
      const c = app.el('wsb_cmd');
      assert.strictEqual(c.getAttribute('type'), 'text');
      assert.ok(c.hasAttribute('data-no-decimal-comma'), 'data-no-decimal-comma');
      assert.strictEqual(c.getAttribute('autocomplete'), 'off'); assert.strictEqual(c.getAttribute('spellcheck'), 'false'); assert.strictEqual(c.getAttribute('autocapitalize'), 'off');
      const lab = app.find('#wsb_root label[for="wsb_cmd"]');
      assert.ok(lab && lab.textContent.trim().length > 5, 'a visible label');
      assert.ok(app.find('#wsb_root [data-act="cmdgo"]') && /Apply/.test(app.find('#wsb_root [data-act="cmdgo"]').textContent), 'Apply button');
      assert.strictEqual(app.el('wsb_cmd_pv').getAttribute('role'), 'status', 'preview list is a status region');
      assert.deepStrictEqual(app.findAll('#wsb_root .wsb-chip').map((x) => x.getAttribute('data-v')), plain(W.WTS_schem_cmd.EXAMPLES), 'example chips');
      // toolbar (views, undo / redo, zoom, theme, the examples menu)
      assert.deepStrictEqual(app.findAll('#wsb_tb_views [role="tab"]').map((x) => x.getAttribute('data-v')), ['drawing', 'tally'], 'Drawing | Tally');
      ['undo', 'redo', 'zoomout', 'zoomin', 'fit'].forEach((a) => assert.ok(app.find('#wsb_tb [data-act="' + a + '"]'), a));
      assert.deepStrictEqual(app.findAll('#wsb_tb [data-act="theme"]').map((x) => x.getAttribute('data-v')), ['dark', 'paper'], 'theme dark | paper');
      assert.deepStrictEqual(app.findAll('#wsb_tb_menus [data-act="sample"]').map((x) => x.getAttribute('data-v')), ['a1', 'b2'], 'the two samples');
      assert.ok(app.find('#wsb_tb_menus [data-act="new"]'), 'New');
      assert.strictEqual(app.findAll('#wsb_kpis .kpi').length, 6, 'six KPIs');
      // empty state and Notes (v3-ux: a div whose first element child is <b>Notes</b>)
      assert.ok(app.find('#wsb_empty [data-act="sample"]') && /tubing 3-1\/2" to 3000 m/.test(app.el('wsb_empty').textContent), 'Load the example + a typed hint');
      const notes = app.findAll('#wsb_res div').filter((d) => d.firstElementChild && d.firstElementChild.tagName === 'B' && d.firstElementChild.textContent === 'Notes');
      assert.strictEqual(notes.length, 1, 'one Notes box');
      assert.ok(notes[0].textContent.length <= 600 && /screening value/.test(notes[0].textContent), 'screening wording, ≤ 600 characters');
      // every control has a name
      const bad = app.findAll('#pgBody input, #pgBody select, #pgBody textarea').filter((x) => !(x.getAttribute('aria-label') || x.getAttribute('title') || x.closest('label') || (x.id && app.find('label[for="' + x.id + '"]'))));
      assert.deepStrictEqual(bad.map((x) => x.id || x.outerHTML.slice(0, 60)), [], 'every control named');
      assert.deepStrictEqual(app.findAll('#pgBody button').filter((x) => !((x.textContent || '').trim() || x.getAttribute('aria-label'))).length, 0, 'every button named');
      // clicks in the editor write nothing (no page record: hooks.store; no model write)
      ['zoomin', 'zoomout', 'fit'].forEach((a) => app.click(app.find('#wsb_tb [data-act="' + a + '"]')));
      app.click(app.find('#wsb_tb_views [data-v="tally"]')); app.click(app.find('#wsb_tb_views [data-v="drawing"]'));
      app.click(app.find('#wsb_tb [data-act="theme"][data-v="paper"]'));
      app.flush(1200);
      assert.strictEqual(stored(app), null, 'no model written by view clicks (the theme has nothing to be set on yet)');
      assert.strictEqual(W.localStorage.getItem('wts_page_schematic'), null, 'no page record');
      app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left');
      noErrors(app, assert);
    },
  },
  {
    name: 'SP3 Load the example (A-1): every row, string and item drawn by id; one write of wts_schematic, no page record; KPIs, state, status, report blocks; Undo / Redo',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app);
      let writes = 0;
      W.document.addEventListener('wts:ls-write', (ev) => { if (ev.detail && ev.detail.key === KEY) writes++; });
      sample(app, 'a1');
      assert.strictEqual(writes, 1, 'wts_schematic written once');
      const txt = stored(app), M = P(app).model();
      assert.ok(txt && M && M.doc.title === 'Example well A-1', 'stored and read back');
      M.strings.forEach((s) => {
        if (s.role === 'casing') assert.ok(app.find('#wsb_draw [data-wsb="casing"][data-id="' + s.id + '"]'), 'casing ' + s.id);
        s.rows.forEach((r) => assert.ok(app.find('#wsb_draw [data-wsb="row"][data-id="' + r.id + '"][data-sid="' + s.id + '"]'), 'row ' + r.id + ' drawn'));
      });
      [['perfs', 'perf'], ['plugs', 'plug'], ['forms', 'form'], ['marks', 'mark'], ['lines', 'line']].forEach(([k, t]) => M[k].forEach((x) => assert.ok(app.find('#wsb_draw [data-wsb="' + t + '"][data-id="' + x.id + '"]'), t + ' ' + x.id)));
      assert.strictEqual(app.findAll('#wsb_draw [onclick]').length, 0, 'no onclick attributes');
      const st = W.WTS_state.schematic;
      assert.ok(st.ok === true && st.strings === 5 && st.rows === 16 && st.tools === 7 && st.td_ft === 10400, JSON.stringify(st));
      assert.ok(/10,400\.00 ft/.test(app.el('wsb_kpis').textContent) && /7,600\.00 ft/.test(app.el('wsb_kpis').textContent), 'KPIs: total depth, string bottom');
      const s = W.WTS_calcRegistry.schematic.status();
      assert.ok(s.state === 'result' && /5 strings, 16 rows/.test(s.text) && s.text.length <= 80 && !isNaN(Date.parse(s.at)), JSON.stringify(s));
      assert.deepStrictEqual(app.findAll('#wsb_res .rbox-title').map((x) => x.textContent), ['Well schematic', 'Summary', 'Casing programme', 'String tally', 'Checks'], 'report blocks (D11)');
      const ok = app.findAll('#wsb_res .rbox div').filter((d) => /^✓/.test(d.textContent));
      assert.ok(ok.length === 1 && /var\(--green\)/.test(ok[0].getAttribute('style')), 'one ✓ line, green');
      const rr = {}; app.findAll('#wsb_res .rrow').forEach((r) => { rr[r.querySelector('.rl').textContent] = r.querySelector('.rv').textContent; });
      assert.strictEqual(rr['Total depth'], '10,400.00 ft', 'number space unit');
      assert.strictEqual(rr['Reference elevation'], '85.00 ft');
      assert.ok(/loaded/.test(app.el('wsb_msg').textContent), 'message');
      app.flush(1200);
      assert.strictEqual(writes, 1, 'reading and repainting write nothing more');
      assert.strictEqual(W.localStorage.getItem('wts_page_schematic'), null, 'no page record');
      assert.strictEqual(P(app).state().undo, 1, 'one undo step');
      assert.strictEqual(P(app).undo(), true); app.flush(10);
      assert.strictEqual(stored(app), null, 'Undo: nothing stored again');
      assert.ok(app.el('wsb_empty').style.display !== 'none', 'the empty state is back');
      assert.strictEqual(P(app).redo(), true); app.flush(10);
      assert.strictEqual(stored(app), txt, 'Redo: the same stored text');
      noErrors(app, assert);
    },
  },
  {
    name: 'SP4 command box: Enter previews, Enter again applies; "packer at 2500 m" lands at exactly 2500 m; Undo / Redo exact; Escape, an edit after the preview, a failing entry, Apply, "undo" typed',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      W.WTS_units.setSystem('metric');
      try {
        open(app); sample(app, 'b2');
        const before = stored(app), n0 = P(app).state().undo;
        type(app, 'packer at 2500 m');
        const pv = app.el('wsb_cmd_pv');
        assert.ok(pv.style.display !== 'none' && app.findAll('#wsb_cmd_pv li.wsb-pv-do').some((li) => /2,500\.00 m/.test(li.textContent)), 'a do line in display units: ' + pv.textContent);
        assert.strictEqual(stored(app), before, 'the preview applies nothing');
        assert.strictEqual(P(app).state().pending, true, 'held for the second Enter');
        enter(app);
        const after = stored(app), M = P(app).model(), sel = P(app).state().sel;
        assert.notStrictEqual(after, before, 'applied');
        assert.strictEqual(app.el('wsb_cmd').value, '', 'the box is cleared');
        assert.strictEqual(pv.style.display, 'none', 'the preview is cleared');
        assert.strictEqual(P(app).state().undo, n0 + 1, 'one entry = one undo step');
        assert.strictEqual(sel.length, 1, 'the new row is selected');
        assert.strictEqual(W.WTS_schem.find(M, sel[0]).obj.kind, 'packer');
        assert.ok(Math.abs(topOf(W, M, sel[0]) - 2500 / FT) <= 1e-9, 'lands at exactly 2500 m: ' + topOf(W, M, sel[0]) * FT);
        assert.ok(/2,500\.00 m/.test(app.el('wsb_side').textContent), 'the row panel shows its depth');
        assert.strictEqual(P(app).undo(), true); app.flush(10);
        assert.strictEqual(stored(app), before, 'Undo restores the previous model text');
        assert.strictEqual(P(app).redo(), true); app.flush(10);
        assert.strictEqual(stored(app), after, 'Redo restores the applied text');
        // Escape clears the entry and the preview
        type(app, 'packer at 2400 m');
        app.key(app.el('wsb_cmd'), 'Escape'); app.flush(10);
        assert.ok(app.el('wsb_cmd').value === '' && pv.style.display === 'none' && P(app).state().pending === false, 'Escape clears');
        // the entry changed after its preview: Enter previews the new text, nothing applied
        type(app, 'packer at 2400 m');
        app.input(app.el('wsb_cmd'), 'packer at 2410 m', { change: false });
        assert.strictEqual(pv.style.display, 'none', 'an edit drops the old preview');
        enter(app);
        assert.strictEqual(stored(app), after, 'nothing applied');
        assert.ok(/2,410\.00 m/.test(pv.textContent), 'the new text is previewed');
        app.click(app.find('#wsb_root [data-act="cmdgo"]')); app.flush(10);
        assert.notStrictEqual(stored(app), after, 'Apply = the second Enter');
        const after2 = stored(app);
        // a failing entry previews its error and the second Enter applies nothing
        type(app, 'thingamajig at 2000 m');
        assert.ok(app.find('#wsb_cmd_pv li.wsb-pv-error'), 'error line');
        enter(app);
        assert.strictEqual(stored(app), after2, 'not applied');
        // "undo" typed: previewed, then undone
        app.key(app.el('wsb_cmd'), 'Escape'); app.flush(5);
        type(app, 'undo');
        assert.strictEqual(stored(app), after2, 'the preview of undo changes nothing');
        enter(app);
        assert.strictEqual(stored(app), after, 'undone');
        noErrors(app, assert);
      } finally { W.WTS_units.setSystem('imperial'); }
    },
  },
  {
    name: 'SP5 Metric with a sample, a selected row and both views: no imperial unit token (UA10 list) and 2,500.00 m shown; a unit switch repaints everything',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const src = fs.readFileSync(path.join(__dirname, 'units-f47.test.js'), 'utf8');
      assert.ok(src.includes('const RE = ' + UA10.toString() + ';'), 'the same token list as UA10');
      open(app); sample(app, 'a1');
      W.WTS_units.setSystem('metric'); app.flush(50);
      try {
        const pk = rowOf(P(app).model(), 'packer').id;
        P(app).select([pk]); app.flush(10);
        const check = (what) => {
          const t = textOf(app.el('pgBody'));
          assert.ok(!/\bNaN\b|\bundefined\b|\[object Object\]/.test(t), what + ': no NaN / undefined');
          assert.deepStrictEqual(tokens(t), {}, what + ': imperial unit text in Metric');
          return t;
        };
        let t = check('A-1, drawing view');
        assert.ok(/Length \(m\)/.test(app.el('wsb_side').textContent) && /OD \(mm\)/.test(app.el('wsb_side').textContent), 'panel labels in metric');
        assert.ok(/Weight \(kg\/m\)/.test(t), 'casing weights in kg/m');
        P(app).view('tally'); app.flush(10);
        check('A-1, tally view');
        sample(app, 'b2');
        P(app).view('drawing'); app.flush(10);
        t = check('B-2, drawing view');
        assert.ok(t.includes('2,500.00 m'), '2,500.00 m shown');
        W.WTS_units.setSystem('imperial'); app.flush(50);
        assert.ok(/ ft/.test(app.el('wsb_kpis').textContent) && / ft/.test(app.el('wsb_res').textContent), 'repainted in feet');
        assert.ok(/MD \(ft\)/.test(app.el('wsb_draw').textContent), 'the drawing ruler in feet');
        noErrors(app, assert);
      } finally { W.WTS_units.setSystem('imperial'); }
    },
  },
  {
    name: 'SP6 decimal comma: the command box is not rewritten ("2500,5" stays), "packer at 2500,5 m" lands at 2500.5 m; the CSV Number column is the same with 1,5 off and on',
    wp: WP,
    run(app, assert) {
      const W = app.win, A = W.WTS_a11y;
      W.WTS_units.setSystem('metric'); A.decimalComma(true);
      try {
        open(app);
        const c = app.el('wsb_cmd');
        app.input(c, '2500,5'); app.flush(5);
        assert.strictEqual(c.value, '2500,5', 'the comma layer leaves the command box alone');
        app.key(c, 'Escape'); app.flush(5);
        type(app, 'tubing 3-1/2" to 3000 m'); enter(app);
        type(app, 'packer at 2500,5 m');
        assert.ok(/2500,50 m/.test(app.el('wsb_cmd_pv').textContent), 'previewed with the decimal comma: ' + app.el('wsb_cmd_pv').textContent);
        enter(app);
        const M = P(app).model(), sel = P(app).state().sel;
        assert.ok(sel.length === 1 && Math.abs(topOf(W, M, sel[0]) - 2500.5 / FT) <= 1e-9, 'lands at 2500.5 m');
        sample(app, 'b2');
        const on = csvNums(app);
        A.decimalComma(false); app.flush(50);
        const off = csvNums(app);
        assert.ok(Object.keys(off).length >= 20, 'numbers in the CSV: ' + Object.keys(off).length);
        assert.deepStrictEqual(on, off, 'the Number column does not depend on 1,5');
        noErrors(app, assert);
      } finally { A.decimalComma(false); W.WTS_units.setSystem('imperial'); }
    },
  },
  {
    name: 'SP7 a reload restores the drawing from storage; reading writes nothing; the undo steps do not survive',
    wp: WP,
    run(app, assert) {
      open(app); sample(app, 'a1');
      type(app, 'landing nipple at 5000 ft'); enter(app);
      const txt = stored(app), rows = app.findAll('#wsb_draw [data-wsb="row"]').length;
      const b = app.reload();
      let writes = 0;
      b.win.document.addEventListener('wts:ls-write', (ev) => { if (ev.detail && ev.detail.key === KEY) writes++; });
      open(b);
      assert.strictEqual(b.win.localStorage.getItem(KEY), txt, 'the same stored text');
      assert.strictEqual(b.findAll('#wsb_draw [data-wsb="row"]').length, rows, 'every row drawn again');
      assert.strictEqual(writes, 0, 'opening wrote nothing');
      assert.strictEqual(b.win.WTS_schem_page.state().undo, 0, 'no undo steps after a reload');
      assert.strictEqual(b.win.WTS_schem_page.undo(), false);
      assert.strictEqual(b.win.localStorage.getItem(KEY), txt, 'and Undo changed nothing');
      noErrors(b, assert);
    },
  },
  {
    name: 'SP8 project New clears the schematic and its undo steps',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app); sample(app, 'a1');
      assert.ok(stored(app));
      // opening a project whose schematic text is byte-identical still drops the undo steps (they belong to the session before it)
      const txt = stored(app), payload = JSON.parse(JSON.stringify(W.WTS_project._buildPayload()));
      assert.strictEqual(P(app).state().undo, 1);
      W.WTS_project.loadFromObject(app.toWin(payload)); app.flush(50);
      if (!app.el('wsb_root')) open(app);
      assert.strictEqual(stored(app), txt, 'the same text');
      assert.strictEqual(P(app).state().undo, 0, 'project Open drops the undo steps even when the text is the same');
      W.WTS_project['new'](); app.flush(50);
      assert.strictEqual(stored(app), null, 'New removes wts_schematic');
      if (W.WTS_pageAutosave.page() !== 'schematic') open(app);
      assert.ok(app.el('wsb_root') && app.el('wsb_empty').style.display !== 'none', 'the empty state');
      assert.strictEqual(P(app).state().undo, 0, 'no undo steps');
      assert.strictEqual(P(app).undo(), false);
      assert.strictEqual(stored(app), null, 'Undo cannot bring the old project back into the new one');
      assert.ok(!W.WTS_state.schematic || W.WTS_state.schematic.ok === false, 'state cleared');
      noErrors(app, assert);
    },
  },
  {
    name: 'SP9 a second well has its own schematic: Undo never writes the other well\'s model; switching back restores it; project save → new → open',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app); sample(app, 'a1');
      const a = stored(app), w1 = W.WTS_wells.active();
      const c = W.WTS_wells.create('Second well');
      const w2 = (c && (c.id || (c.well && c.well.id))) || null;
      assert.ok(w2, 'second well: ' + JSON.stringify(c));
      const sw = W.WTS_wells.switchTo(w2); app.flush(50);
      assert.ok(sw && sw.ok !== false, 'switched');
      assert.strictEqual(stored(app), null, 'the new well has no schematic');
      if (!app.el('wsb_root')) open(app);
      assert.ok(app.el('wsb_empty').style.display !== 'none', 'the page shows the empty state');
      assert.strictEqual(P(app).state().undo, 0, 'the undo steps belonged to the other well');
      assert.strictEqual(P(app).undo(), false);
      assert.strictEqual(stored(app), null, 'Undo wrote nothing into the second well');
      sample(app, 'b2');
      const b = stored(app);
      assert.ok(b && b !== a);
      W.WTS_wells.switchTo(w1); app.flush(50);
      assert.strictEqual(stored(app), a, 'switching back restores the first well\'s schematic');
      if (!app.el('wsb_root')) open(app);
      assert.strictEqual(P(app).model().doc.title, 'Example well A-1', 'and the page reads it');
      assert.strictEqual(P(app).undo(), false, 'no undo steps carried over');
      const payload = JSON.parse(JSON.stringify(W.WTS_project._buildPayload()));
      W.WTS_project['new'](); app.flush(20);
      assert.strictEqual(stored(app), null, 'New clears it');
      W.WTS_project.loadFromObject(app.toWin(payload)); app.flush(50);
      assert.strictEqual(stored(app), a, 'Open brings it back');
      noErrors(app, assert);
    },
  },
  {
    name: 'SP10 hostile text (row name, string name, title) is escaped in the drawing, the panel, the tally, the tabs, the message and the report',
    wp: WP,
    opts: { globals: XMLS },
    run(app, assert) {
      const W = app.win, S = W.WTS_schem;
      open(app); sample(app, 'a1');
      const M0 = P(app).model(), pk = rowOf(M0, 'packer').id, sid = tubing(M0).id;
      P(app).select([pk]); app.flush(10);
      app.input(app.find('#wsb_side [data-k="name"]'), HOSTILE); app.flush(10);
      assert.strictEqual(S.find(P(app).model(), pk).obj.name, HOSTILE, 'stored as typed');
      assert.ok(P(app).commit(S.op.updateString(P(app).model(), sid, { name: HOSTILE }), 'string name'), 'string renamed');
      assert.ok(P(app).commit(S.op.setDoc(P(app).model(), { title: HOSTILE }), 'title'), 'title set');
      P(app).select([pk]); app.flush(10);
      assert.strictEqual(app.findAll('#pgBody img').length, 0, 'no element made from the text');
      assert.ok(app.el('wsb_draw').textContent.includes(HOSTILE), 'the drawing shows it as text');
      assert.strictEqual(app.find('#wsb_side [data-k="name"]').value, HOSTILE, 'the panel field holds it as text');
      assert.ok(app.el('wsb_side').textContent.includes(HOSTILE), 'the panel heading shows it as text');
      assert.ok(app.el('wsb_tb_strs').textContent.includes(HOSTILE), 'the string tab shows it as text');
      P(app).view('tally'); app.flush(10);
      assert.ok(app.el('wsb_views').textContent.includes(HOSTILE), 'the tally shows it as text');
      assert.ok(app.el('wsb_res').textContent.includes(HOSTILE), 'the report blocks show it as text');
      const m = W.collectPageReport(app.el('pgBody')), flat = JSON.stringify(m);
      assert.ok(flat.includes(HOSTILE.replace(/"/g, '\\"')), 'the report model carries it as text');
      assert.strictEqual(app.findAll('#pgBody img').length, 0);
      assert.ok(!app.dialogs.some((d) => d.type === 'alert'), 'nothing ran');
      noErrors(app, assert);
    },
  },
  {
    name: 'SP11 WTS_schem_ext host: side / view / dialog / menu slots, unknown slot ignored; html / bind / render / act / onModel; api keys = fixture EXT_API / EXT_UI',
    wp: WP,
    run(app, assert) {
      const W = app.win, X = W.WTS_schem_ext;
      const calls = { html: 0, bind: [], render: [], act: [], onModel: [], api: null };
      X.zprobe = { key: 'zprobe', order: 5, slot: 'side', title: 'Probe <b>panel</b>',
        html(api) { calls.html++; calls.api = api; return '<button type="button" data-act="ping" data-v="1">Ping</button>'; },
        bind(root) { calls.bind.push(root); },
        render(api, why) { calls.render.push(why); },
        act(name, el, api) { calls.act.push([name, el.getAttribute('data-v'), typeof api.commit]); return name === 'ping'; },
        onModel(api, reason) { calls.onModel.push(reason); } };
      X.zbad = { slot: 'nowhere', title: 'Ignored', html: () => '<p id="zbad_p">x</p>' };
      X.zview = { slot: 'view:zv', title: 'Probe view', html: (api) => '<p class="zv-p">view ' + api.view() + '</p>' };
      X.zdlg = { slot: 'dialog', title: 'Probe dialog', html: (api, arg) => '<p class="zd-p">dialog ' + arg + '</p>' };
      let menuActs = 0;
      X.zmenu = { slot: 'menu:file', title: 'Probe menu', html: () => '<button type="button" data-act="zm">Probe item</button>', act: (n) => { if (n === 'zm') menuActs++; return n === 'zm'; } };
      open(app);
      const sec = app.find('#wsb_side [data-wsb-ext="zprobe"]');
      assert.ok(sec, 'mounted in the side slot');
      assert.strictEqual(app.findAll('#wsb_side [data-wsb-ext]').map((x) => x.getAttribute('data-wsb-ext'))[0], 'zprobe', 'order 5 before the row panel (10)');
      assert.ok(!sec.querySelector('b') && /Probe <b>panel<\/b>/.test(sec.textContent), 'the title is text');
      assert.strictEqual(calls.html, 1, 'html once at mount');
      assert.strictEqual(calls.bind.length, 1, 'bind once at mount');
      assert.strictEqual(calls.bind[0], sec.querySelector('.wsb-ext-b'), 'bind gets the module\'s own root');
      assert.ok(calls.render.includes('mount'), 'render(api, "mount")');
      assert.strictEqual(app.el('zbad_p'), null, 'an unknown slot is ignored');
      const api = calls.api;
      assert.deepStrictEqual(Object.keys(api).sort(), FX.EXT_API.w0.slice().sort(), 'api keys = EXT_API.w0');
      assert.deepStrictEqual(Object.keys(api.ui).sort(), FX.EXT_UI.slice().sort(), 'api.ui keys = EXT_UI');
      assert.strictEqual(api.fmt, W.WTS_schem_fmt); assert.strictEqual(api.lib, W.WTS_schem_lib);
      app.click(sec.querySelector('[data-act="ping"]')); app.flush(10);
      assert.deepStrictEqual(calls.act, [['ping', '1', 'function']], 'act(name, target, api)');
      // menu slot inside the examples menu; the view slot is a view tab; the dialog opens in flow and closes
      app.click(app.find('#wsb_tb_menus [data-wsb-ext="zmenu"] [data-act="zm"]')); app.flush(10);
      assert.strictEqual(menuActs, 1, 'menu module act');
      assert.deepStrictEqual(app.findAll('#wsb_tb_views [role="tab"]').map((x) => x.getAttribute('data-v')), ['drawing', 'tally', 'zv'], 'a view tab');
      assert.strictEqual(P(app).view('zv'), 'zv'); app.flush(10);
      assert.ok(/view zv/.test(app.find('[data-wsb-view="zv"] .zv-p').textContent) && app.el('wsb_view_drawing').style.display === 'none', 'the view is shown');
      P(app).view('drawing'); app.flush(5);
      assert.strictEqual(api.open('zdlg', 'A'), true);
      assert.ok(app.el('wsb_dlg').style.display !== 'none' && /dialog A/.test(app.el('wsb_dlg').textContent), 'dialog open, in flow');
      assert.strictEqual(P(app).state().dialog, 'zdlg');
      assert.strictEqual(api.close(), true);
      assert.ok(app.el('wsb_dlg').style.display === 'none' && P(app).state().dialog === null, 'dialog closed');
      // model and selection changes reach the module
      sample(app, 'a1');
      assert.deepStrictEqual(calls.onModel, ['sample'], 'onModel(api, reason)');
      assert.ok(calls.render.includes('model'), 'render(api, "model")');
      const pk = rowOf(P(app).model(), 'packer').id;
      api.select([pk]); app.flush(5);
      assert.ok(calls.render.includes('select'), 'render(api, "select")');
      assert.deepStrictEqual(plain(api.sel()), [pk]);
      assert.strictEqual(api.commit(W.WTS_schem.op.updateRow(api.M(), api.sid(), pk, { name: 'Probe packer' }), 'Rename'), true, 'commit through the api');
      assert.deepStrictEqual(calls.onModel, ['sample', 'edit']);
      assert.strictEqual(api.busy(() => 7), 7, 'busy(fn) returns its value');
      assert.ok(!app.el('wsb_root').hasAttribute('aria-busy'), 'and clears aria-busy');
      noErrors(app, assert);
    },
  },
  {
    name: 'SP12 report model: figure, Summary, Casing programme, String tally (≤ 60 rows), Checks, Notes; figure height / width ≤ 1.3 for both samples; no editor content',
    wp: WP,
    opts: { globals: XMLS },
    run(app, assert) {
      const W = app.win;
      open(app);
      ['a1', 'b2'].forEach((k) => {
        sample(app, k);
        const svg = app.find('#wsb_res .wsb-fig svg'), w = +svg.getAttribute('width'), h = +svg.getAttribute('height');
        assert.ok(w >= 80 && h >= 40 && h / w <= 1.3, k + ': figure ' + w + ' × ' + h);
        assert.ok(svg.getAttribute('role') === 'img' && /Example well/.test(svg.getAttribute('aria-label')), k + ': labelled figure');
        assert.ok(/fill="#ffffff"/.test(svg.outerHTML), k + ': paper theme with its own background');
      });
      sample(app, 'a1');
      const m = W.collectPageReport(app.el('pgBody'));
      const sec = {}; m.results.forEach((s) => { sec[s.title] = s; });
      assert.ok(sec['Well schematic'] && sec['Well schematic'].items.some((i) => i.type === 'chart' && i.svg), 'the figure');
      const kv = {}; sec.Summary.items.forEach((i) => { if (i.type === 'kv') kv[i.label] = i.value; });
      assert.strictEqual(kv['Total depth'], '10,400.00 ft'); assert.strictEqual(kv.Title, 'Example well A-1');
      const cas = sec['Casing programme'].items.filter((i) => i.type === 'table')[0];
      assert.ok(cas && cas.rows.length === 4 && /Weight \(lb\/ft\)/.test(cas.head.join('|')), 'casing programme: 4 strings');
      const tal = sec['String tally'].items.filter((i) => i.type === 'table')[0];
      assert.ok(tal && tal.rows.length >= 10 && tal.rows.length <= 61, 'string tally rows: ' + (tal && tal.rows.length));
      assert.ok(sec.Checks.items.some((i) => i.type === 'note' && i.verdict && /^✓/.test(i.text)), 'a ✓ check line');
      assert.ok(m.results.some((s) => s.items.some((i) => i.type === 'note' && i.title === 'Notes')), 'Notes');
      const flat = JSON.stringify(m);
      assert.ok(!/Open checks|Type what to add|Load the example/.test(flat), 'nothing of the editor in the report');
      assert.strictEqual(m.inputs.length, 0, 'no input section');
      noErrors(app, assert);
    },
  },
  {
    name: 'SP13 drawing: click selects, arrows step, Delete + Ctrl+Z / Ctrl+Y, keys in a field left alone, "/" focuses the box; mouse drag → moveTo; touch swipe vs held press',
    wp: WP,
    run(app, assert) {
      const W = app.win, S = W.WTS_schem;
      open(app); sample(app, 'a1');
      const draw = app.el('wsb_draw'), M0 = P(app).model(), T = tubing(M0), pk = rowOf(M0, 'packer').id, i0 = T.rows.findIndex((r) => r.id === pk);
      app.click(app.find('#wsb_draw [data-wsb="row"][data-id="' + pk + '"]')); app.flush(10);
      assert.deepStrictEqual(plain(P(app).state().sel), [pk], 'click selects');
      assert.strictEqual(P(app).state().sid, T.id, 'the active string follows');
      keyOn(app, draw, 'ArrowDown');
      assert.deepStrictEqual(plain(P(app).state().sel), [T.rows[i0 + 1].id], 'ArrowDown');
      keyOn(app, draw, 'ArrowUp');
      assert.deepStrictEqual(plain(P(app).state().sel), [pk], 'ArrowUp');
      const before = stored(app), u0 = P(app).state().undo;
      const del = keyOn(app, draw, 'Delete');
      assert.ok(del.defaultPrevented && !S.find(P(app).model(), pk) && P(app).state().undo === u0 + 1, 'Delete removes the row, one undo step');
      const afterDel = stored(app);
      keyOn(app, app.el('wsb_cmd'), 'z', { ctrlKey: true });
      assert.strictEqual(stored(app), afterDel, 'Ctrl+Z in the command box is the field\'s own');
      keyOn(app, draw, 'z', { ctrlKey: true });
      assert.strictEqual(stored(app), before, 'Ctrl+Z on the drawing undoes');
      keyOn(app, draw, 'y', { ctrlKey: true });
      assert.strictEqual(stored(app), afterDel, 'Ctrl+Y redoes');
      keyOn(app, draw, 'z', { ctrlKey: true, shiftKey: false });
      assert.strictEqual(stored(app), before);
      keyOn(app, draw, 'Z', { ctrlKey: true, shiftKey: true });
      assert.strictEqual(stored(app), afterDel, 'Shift+Ctrl+Z redoes');
      keyOn(app, draw, 'z', { metaKey: true });
      assert.strictEqual(stored(app), before, 'Cmd+Z');
      // keys typed in a field never act on the drawing
      P(app).select([pk]); app.flush(5);
      keyOn(app, app.el('wsb_cmd'), 'Delete');
      assert.ok(S.find(P(app).model(), pk), 'Delete in the command box deletes no row');
      keyOn(app, draw, '/');
      assert.strictEqual(W.document.activeElement, app.el('wsb_cmd'), '"/" focuses the command box');
      // mouse drag of the selected packer to 5000 ft (the depth under the pointer, from the drawing's own map)
      P(app).select([pk]); app.flush(5);
      let L = P(app).test.layout(), it = L.items.filter((x) => x.id === pk)[0];
      const top0 = topOf(W, P(app).model(), pk), x = (it.x0 + it.x1) / 2, y = L.map.yOf(top0) + 3, g = app.find('#wsb_draw [data-wsb="row"][data-id="' + pk + '"]');
      ptr(app, g, 'pointerdown', { clientX: x, clientY: y });
      ptr(app, draw, 'pointermove', { clientX: x, clientY: y + 3 });
      assert.strictEqual(P(app).state().dragging, false, 'within the 6 px slop: no drag yet');
      ptr(app, draw, 'pointermove', { clientX: x, clientY: L.map.yOf(5000) + 3 });
      assert.strictEqual(P(app).state().dragging, true, 'dragging');
      ptr(app, draw, 'pointerup', { clientX: x, clientY: L.map.yOf(5000) + 3 }); app.flush(10);
      assert.strictEqual(topOf(W, P(app).model(), pk), 5000, 'op.moveTo to the depth under the pointer');
      assert.ok(/5,000\.00 ft/.test(app.el('wsb_msg').textContent), 'the message names the depth');
      app.click(g); app.flush(5);
      assert.deepStrictEqual(plain(P(app).state().sel), [pk], 'the click that ends a drag changes nothing');
      // touch: a swipe before 400 ms is a scroll (no drag, no default prevented); a press held 400 ms drags
      const t1 = stored(app);
      P(app).select([pk]); app.flush(5);
      L = P(app).test.layout(); it = L.items.filter((z) => z.id === pk)[0];
      const y1 = L.map.yOf(5000) + 3, g1 = app.find('#wsb_draw [data-wsb="row"][data-id="' + pk + '"]');
      ptr(app, g1, 'pointerdown', { clientX: x, clientY: y1, pointerType: 'touch', timeStamp: 1000 });
      const tm = new W.TouchEvent('touchmove', { bubbles: true, cancelable: true, timeStamp: 1100, touches: [{ clientX: x, clientY: y1 + 40, identifier: 0 }] });
      draw.dispatchEvent(tm);
      assert.strictEqual(tm.defaultPrevented, false, 'an early touch move scrolls');
      ptr(app, draw, 'pointermove', { clientX: x, clientY: y1 + 40, pointerType: 'touch', timeStamp: 1100 });
      ptr(app, draw, 'pointerup', { clientX: x, clientY: y1 + 40, pointerType: 'touch', timeStamp: 1150 }); app.flush(10);
      assert.strictEqual(stored(app), t1, 'a swipe moves nothing');
      ptr(app, g1, 'pointerdown', { clientX: x, clientY: y1, pointerType: 'touch', timeStamp: 2000 });
      const tm2 = new W.TouchEvent('touchmove', { bubbles: true, cancelable: true, timeStamp: 2450, touches: [{ clientX: x, clientY: y1 + 40, identifier: 0 }] });
      draw.dispatchEvent(tm2);
      assert.strictEqual(tm2.defaultPrevented, true, 'after a 400 ms still press the move is the drag');
      ptr(app, draw, 'pointermove', { clientX: x, clientY: L.map.yOf(6000) + 3, pointerType: 'touch', timeStamp: 2450 });
      ptr(app, draw, 'pointerup', { clientX: x, clientY: L.map.yOf(6000) + 3, pointerType: 'touch', timeStamp: 2500 }); app.flush(10);
      assert.strictEqual(topOf(W, P(app).model(), pk), 6000, 'a held touch drags');
      // a press on a row that is not selected never drags (the first tap selects)
      const nip = rowOf(P(app).model(), 'nipple').id, gn = app.find('#wsb_draw [data-wsb="row"][data-id="' + nip + '"]'), t2 = stored(app);
      L = P(app).test.layout();
      ptr(app, gn, 'pointerdown', { clientX: x, clientY: 10 });
      ptr(app, draw, 'pointermove', { clientX: x, clientY: 200 });
      ptr(app, draw, 'pointerup', { clientX: x, clientY: 200 }); app.flush(10);
      assert.strictEqual(stored(app), t2, 'an unselected row is not dragged');
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left after leaving');
      noErrors(app, assert);
    },
  },
  {
    name: 'SP14 row panel: untagged text cells converted only when edited (Metric length and OD exact), a bad length refused; Move up / down, Duplicate, Delete, Move to depth',
    wp: WP,
    run(app, assert) {
      const W = app.win, S = W.WTS_schem;
      W.WTS_units.setSystem('metric');
      try {
        open(app); sample(app, 'b2');
        const pk = rowOf(P(app).model(), 'packer').id, sid = tubing(P(app).model()).id;
        P(app).select([pk]); app.flush(10);
        const f = (k) => app.find('#wsb_side [data-k="' + k + '"]');
        ['name', 'len_ft', 'od_in', 'id_in', 'moveto'].forEach((k) => {
          const el = f(k);
          assert.ok(el && el.getAttribute('type') === 'text' && !el.id && !el.hasAttribute('data-wts-unit-cat') && el.hasAttribute('data-no-decimal-comma') && el.getAttribute('aria-label'), k + ': an untagged, named text cell');
        });
        assert.strictEqual(f('len_ft').value, '1.8288', 'the placeholder length shown in metres (6 ft = 1.8288 m)');
        let u = P(app).state().undo;
        app.input(f('len_ft'), '2'); app.flush(10);
        let r = S.find(P(app).model(), pk).obj;
        assert.strictEqual(r.len_ft, 2 / FT, '2 m stored as 2 / 0.3048 ft');
        assert.ok(!r.lenNom, 'a real length clears the placeholder mark');
        assert.strictEqual(P(app).state().undo, u + 1, 'one undo step');
        app.input(f('od_in'), '88.9'); app.flush(10);
        assert.strictEqual(S.find(P(app).model(), pk).obj.od_in, 3.5, '88.9 mm → 3.5 in exactly');
        const t = stored(app);
        app.input(f('len_ft'), 'abc'); app.flush(10);
        assert.strictEqual(f('len_ft').getAttribute('aria-invalid'), 'true', 'a bad length is marked');
        assert.strictEqual(stored(app), t, 'and changes nothing');
        app.input(f('len_ft'), '2'); app.flush(10);
        assert.strictEqual(stored(app), t, 'the same length again is no change');
        // an edit commits on blur and repaints; the field Tab moves to and the button pressed right after (mousedown → blur → change →
        // click) must be the same nodes afterwards, or the browser loses the focus or the click (seen in Chromium before the fix)
        const nameEl = f('name'), lenEl = f('len_ft'), downBtn = app.find('#wsb_side [data-act="rowdown"]');
        nameEl.focus();
        app.input(nameEl, 'Packer A', { change: false });
        app.change(nameEl); app.flush(10);
        assert.strictEqual(S.find(P(app).model(), pk).obj.name, 'Packer A', 'renamed on change');
        assert.ok(nameEl.isConnected && lenEl.isConnected && downBtn.isConnected, 'the panel was patched, not replaced');
        assert.strictEqual(W.document.activeElement, nameEl, 'the focus stays where it was');
        const topR = topOf(W, P(app).model(), pk), uR = P(app).state().undo;
        app.click(downBtn); app.flush(10);
        assert.ok(topOf(W, P(app).model(), pk) > topR && P(app).state().undo === uR + 1, 'the click on the button node taken before the edit moved the row');
        P(app).undo(); app.flush(10);
        assert.strictEqual(S.find(P(app).model(), pk).obj.name, 'Packer A', 'undo of the move keeps the rename');
        P(app).undo(); app.flush(10);
        assert.strictEqual(stored(app), t, 'and a second undo the rename');
        P(app).select([pk]); app.flush(10);
        const top0 = topOf(W, P(app).model(), pk);
        u = P(app).state().undo;
        app.click(app.find('#wsb_side [data-act="rowup"]')); app.flush(10);
        const top1 = topOf(W, P(app).model(), pk);
        assert.ok(top1 < top0 && P(app).state().undo === u + 1, 'Move up');
        // the tubing runs on both sides of the packer are now one run (rule 8), so Move down passes all of it
        app.click(app.find('#wsb_side [data-act="rowdown"]')); app.flush(10);
        assert.ok(topOf(W, P(app).model(), pk) > top1 && P(app).state().undo === u + 2, 'Move down');
        const n = tubing(P(app).model()).rows.length;
        app.click(app.find('#wsb_side [data-act="rowdup"]')); app.flush(10);
        assert.strictEqual(tubing(P(app).model()).rows.length, n + 1, 'Duplicate');
        const copy = P(app).state().sel[0];
        assert.ok(copy && copy !== pk && S.find(P(app).model(), copy).obj.kind === 'packer', 'the copy is selected');
        const bot = botOf(W, P(app).model(), sid);
        app.click(app.find('#wsb_side [data-act="rowdel"]')); app.flush(10);
        assert.ok(!S.find(P(app).model(), copy) && Math.abs(botOf(W, P(app).model(), sid) - (bot - 2 / FT)) <= 1e-9, 'Delete closes the gap');
        P(app).select([pk]); app.flush(10);
        app.input(f('moveto'), '2000', { change: false }); app.key(f('moveto'), 'Enter'); app.flush(10);
        assert.strictEqual(topOf(W, P(app).model(), pk), 2000 / FT, 'Move to depth: 2000 m');
        app.flush(1200);
        assert.strictEqual(W.localStorage.getItem('wts_page_schematic'), null, 'edits in the panel make no page record (hooks.store; wts_schematic is the one key)');
        noErrors(app, assert);
      } finally { W.WTS_units.setSystem('imperial'); }
    },
  },
  {
    name: 'SP15 phone 390 px: one column below 760 px, a sticky toolbar, tables scroll sideways (data-no-stack, not stacked), no fixed overlay',
    wp: WP,
    opts: { viewport: { width: 390, height: 844 } },
    run(app, assert) {
      open(app); sample(app, 'a1');
      const css = app.el('wsb_css').textContent;
      assert.ok(/@media \(max-width:760px\)\{[^@]*\.wsb-main[^{]*\{grid-template-columns:minmax\(0,1fr\)\}/.test(css), 'one column below 760 px');
      assert.ok(/\.wsb-tb\{position:sticky;/.test(css), 'sticky toolbar');
      assert.ok(!/position:fixed/.test(css), 'no fixed overlay (no iOS safe-area rule needed)');
      assert.ok(/@media \(max-width:760px\)\{[^@]*\.wsb-tx\{display:none\}/.test(css), 'short toolbar labels on a phone');
      const wraps = app.findAll('#wsb_root table').map((t) => t.closest('.wsb-tw'));
      assert.ok(wraps.length >= 2 && wraps.every((w) => w && w.hasAttribute('data-no-stack')), 'every table sits in a data-no-stack wrapper');
      assert.ok(/\.wsb-tw\{max-width:100%;overflow-x:auto/.test(css), 'that scrolls sideways');
      assert.strictEqual(app.findAll('#wsb_root table.wts-stack').length, 0, 'no table turned into cards');
      assert.ok(/\.wsb-draw\{overflow:auto/.test(css), 'the drawing scrolls inside its own box');
      noErrors(app, assert);
    },
  },
];
