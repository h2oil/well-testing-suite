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
//        Duplicate, Delete, Move to depth; repaints patch the panel in place (focus and pressed button kept); a commit made by the blur
//        of a press repaints when the press ends (its click, a release outside the page, a key)
//   SP15 phone 390 px: one column, a sticky toolbar, tables scroll sideways (data-no-stack), no fixed overlay
//   SP16 the wave-0 review: example chips in the display unit from the active string (every one runs), the command line's own class,
//        the File menu and New pressed twice, a refused value on the note line under its field (Metric size text without "in"), no
//        "move to depth" for a run of pipe, the full first line of a typed change as the message and no doubled full stop after Undo,
//        Undo puts back exactly a stored text this version could not read, the report (Summary line first = Quick Report key line,
//        formation tops, weights with two decimals, a tally block per string, placeholder lengths as numbers, Checks without a ✓,
//        figure at most 680 px high at its own size), the iOS rule for the menu buttons
//   SP17 plan v2 Keep depths (schem-3): the toolbar toggle (aria-pressed from view.keep, one undo step, disabled while nothing is drawn,
//        no record for it), typed commands / the row panel / dropAt in the model's mode (an explicit dropAt mode wins), every moved row
//        named in the preview and in the message (more than three note lines), asked and achieved depths in the message
'use strict';
const UI = require('./_schem-ui.js');      // where the tools stand since 6.4

const fs = require('fs');
const path = require('path');
const FX = require('./_schem-shapes.js');

const WP = 'WSB-W0';
// the modules of the other page lanes take the place of the shell's own small panels and dialogs: the tests of those load without them
const ALONE = { sourceOverrides: ['ui-lib', 'ui-row', 'ui-tally', 'ui-well', 'ui-sheet', 'ui-shop'].reduce((o, k) => { o['49-calc-schem-' + k + '.js'] = null; return o; }, {}) };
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
  UI.sample(app, k);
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
    opts: ALONE,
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
      const skips = ['#wsb_root .wts-top', '#wsb_root .wsb-work'].map((q) => app.find(q)); assert.ok(ed && skips.every((e) => e.classList.contains('rp-skip') && e.hasAttribute('data-rp-nosnap')), 'the lines on top and the working area out of reports and snapshots; the report block is the only thing beside them (6.4)');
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
      // (2026-12-21 wave-0 review: the chips are typed text in the display unit, feet with Imperial; with a string they come from it, SP16)
      assert.deepStrictEqual(app.findAll('#wsb_root .wsb-chip').map((x) => x.getAttribute('data-v')), ['tubing 3-1/2" to 9800 ft', 'packer at 7200 ft', 'add landing nipple at 7400 ft', 'sliding sleeve at 6900 ft and 7050 ft', 'undo'], 'example chips');
      // toolbar (views, undo / redo, zoom, theme, the examples menu)
      assert.deepStrictEqual(app.findAll('#wsb_tb_views [role="tab"]').map((x) => x.getAttribute('data-v')), ['drawing', 'tally', 'report'], 'Drawing | Tally | Report (6.4: the report has a tab; the other tabs come from the modules)');
      ['undo', 'redo'].forEach((a) => assert.ok(app.find('#wsb_tb [data-act="' + a + '"]'), a)); ['zoomout', 'zoomin', 'zoom100', 'fit'].forEach((a) => assert.ok(app.find('#wsb_view_drawing [data-act="' + a + '"]'), a + ': on the corner of the drawing'));
      assert.deepStrictEqual(app.findAll('#wsb_tb [data-act="theme"]').map((x) => x.getAttribute('data-v')), ['dark', 'paper'], 'theme dark | paper');
      assert.deepStrictEqual(app.findAll('#wsb_empty [data-act="sample"]').map((x) => x.getAttribute('data-v')), ['a1', 'b2', 'c3', 'd4', 'e5', 'f6', 'g7', 'h8', 'i9'], 'the samples');
      assert.ok(UI.rows(app, 'file').some((r) => r.label === 'New schematic'), 'New, in the menu of Save');
      assert.strictEqual(app.el('wsb_facts').style.display, 'none', 'no facts line without a well');
      // empty state and Notes (v3-ux: a div whose first element child is <b>Notes</b>)
      // (2026-12-21 wave-0 review: the typed hint is in the display unit)
      assert.ok(app.find('#wsb_empty [data-act="sample"]') && /tubing 3-1\/2" to 9800 ft/.test(app.el('wsb_empty').textContent), 'Load the example + a typed hint');
      const notes = app.findAll('#wsb_res div').filter((d) => d.firstElementChild && d.firstElementChild.tagName === 'B' && d.firstElementChild.textContent === 'Notes');
      assert.strictEqual(notes.length, 1, 'one Notes box');
      assert.ok(notes[0].textContent.length <= 600 && /screening value/.test(notes[0].textContent), 'screening wording, ≤ 600 characters');
      // every control has a name
      const bad = app.findAll('#pgBody input, #pgBody select, #pgBody textarea').filter((x) => !(x.getAttribute('aria-label') || x.getAttribute('title') || x.closest('label') || (x.id && app.find('label[for="' + x.id + '"]'))));
      assert.deepStrictEqual(bad.map((x) => x.id || x.outerHTML.slice(0, 60)), [], 'every control named');
      assert.deepStrictEqual(app.findAll('#pgBody button').filter((x) => !((x.textContent || '').trim() || x.getAttribute('aria-label'))).length, 0, 'every button named');
      // clicks in the editor write nothing (no page record: hooks.store; no model write)
      ['zoomin', 'zoomout', 'fit'].forEach((a) => app.click(app.find('#wsb_view_drawing [data-act="' + a + '"]')));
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
      assert.ok(/10,400\.00 ft/.test(app.el('wsb_kpis').textContent) && app.find('#wsb_fit [data-k="bottom"]').value === '7600' && app.findAll('#wsb_facts .kpi').length === 5, 'facts: total depth, shoe, reference, checks, packers and the bottom of the string');
      const s = W.WTS_calcRegistry.schematic.status();
      assert.ok(s.state === 'result' && /5 strings, 16 rows/.test(s.text) && s.text.length <= 80 && !isNaN(Date.parse(s.at)), JSON.stringify(s));
      // (2026-12-21 wave-0 review WSB-M10: the tally block of each inner string carries its name)
      // (wave-1 merge, 2026-12-22: the engineering checks are in the build; nothing is open on A-1, and the KPI counts what stats() counts)
      assert.deepStrictEqual(app.findAll('#wsb_res .rbox-title').map((x) => x.textContent), ['Well schematic', 'Summary', 'Casing programme', 'Depths in the well', 'String tally \u2014 Tubing', 'Checks'], 'report blocks (D11; Depths in the well: plan 17.6)');
      const ok = app.findAll('#wsb_res .rbox div').filter((d) => /^[✓✗⚠]/.test(d.textContent));
      assert.deepStrictEqual(ok.map((d) => d.textContent), ['\u2713 No open checks.'], 'one verdict line');
      assert.strictEqual(app.findAll('#wsb_kpis .kpi').filter((k) => k.querySelector('.kpi-l').textContent === 'Checks')[0].querySelector('.kpi-v').textContent, String(W.WTS_schem.stats(P(app).model()).checksOpen), 'the KPI is the engine count');
      assert.strictEqual(W.WTS_schem.stats(P(app).model()).checksOpen, 0);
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
        assert.strictEqual(app.find('#wsb_side [data-k="moveto"]').value, '2500', 'the row panel shows its depth in the field Top');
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
    opts: ALONE,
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
      // 2026-12-21 wave-0 review: EXT_API.w0 gained mdAt and dropAt (fixture D-n)
      // 2026-12-22 lane P1: the shell adds names (plan section 15 allows it) and keeps every frozen one
      assert.deepStrictEqual(FX.EXT_API.w0.filter((k) => !(k in api)), [], 'every key of EXT_API.w0');
      assert.deepStrictEqual(Object.keys(api).filter((k) => !FX.EXT_API.w0.includes(k)).sort(), ['asLoaded', 'askOver', 'checks', 'drag', 'fill', 'mode', 'openRow', 'rail', 'reveal'], 'and the names P1 and 6.4 added');
      assert.deepStrictEqual(Object.keys(api.ui).sort(), FX.EXT_UI.slice().sort(), 'api.ui keys = EXT_UI');
      assert.strictEqual(api.fmt, W.WTS_schem_fmt); assert.strictEqual(api.lib, W.WTS_schem_lib);
      app.click(sec.querySelector('[data-act="ping"]')); app.flush(10);
      assert.deepStrictEqual(calls.act, [['ping', '1', 'function']], 'act(name, target, api)');
      // menu slot inside the examples menu; the view slot is a view tab; the dialog opens in flow and closes
      UI.press(app, 'file', /^Probe item/);      // the slot menu:file: rows in the menu of Save
      assert.strictEqual(menuActs, 1, 'menu module act');
      assert.deepStrictEqual(app.findAll('#wsb_tb_views [role="tab"]').map((x) => x.getAttribute('data-v')), ['drawing', 'tally', 'zv', 'report'], 'a view tab');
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
      // 2026-12-21 wave-0 review (fixture D-n): the depth under a pointer and the drop entry, for a library rail's drag and drop
      const L = P(app).test.layout(), tb = tubing(P(app).model()), it = L.items.filter((z) => z.type === 'row' && z.sid === tb.id && z.kind === 'tubing')[0];
      const at = api.mdAt((it.x0 + it.x1) / 2, L.map.yOf(5000));
      assert.ok(at && at.sid === tb.id && Math.abs(at.md - 5000) < 1e-6, 'mdAt: the inner string and the depth under the pointer: ' + JSON.stringify(at));
      assert.strictEqual(api.mdAt(-10, -10), null, 'outside the drawing: null'); assert.strictEqual(api.mdAt(NaN, 5), null);
      const dr = api.dropAt({ kind: 'nipple' }, at.md, { sid: at.sid });
      assert.ok(dr.ok && Math.abs(topOf(W, P(app).model(), dr.sel[0]) - at.md) < 1e-9 && W.WTS_schem.find(P(app).model(), dr.sel[0]).obj.kind === 'nipple', 'dropAt places the item there and commits it');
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
      // (2026-12-21 wave-0 review: "String tally — <name>" per inner string; Checks is a titled note, not a verdict)
      const tal = sec['String tally \u2014 Tubing'].items.filter((i) => i.type === 'table')[0];
      assert.ok(tal && tal.rows.length >= 10 && tal.rows.length <= 60, 'string tally rows: ' + (tal && tal.rows.length));
      assert.ok(sec.Checks.items.some((i) => i.type === 'note' && i.verdict && /No open checks\./.test(i.text)), 'the Checks verdict: ' + JSON.stringify(sec.Checks.items));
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
      // a click in the open bore of the packer lands on the drawing background: the row is found by its layout box; a click in an
      // annulus selects nothing and leaves the active string alone (inner-string rows only)
      P(app).select([]); app.flush(5);
      const Lh = P(app).test.layout(), ip = Lh.items.filter((z) => z.id === pk)[0];
      // the background rectangle of the drawing as painted now (a selection repaints the drawing)
      const clickAt = (cx, cy) => { app.find('#wsb_canvas svg > rect').dispatchEvent(new W.MouseEvent('click', { bubbles: true, cancelable: true, button: 0, clientX: cx, clientY: cy })); app.flush(5); };
      clickAt((ip.x0 + ip.x1) / 2, (ip.y0 + ip.y1) / 2);
      assert.deepStrictEqual(plain(P(app).state().sel), [pk], 'a click in the bore of the packer selects it');
      const tr = Lh.items.filter((z) => z.type === 'row' && z.sid === T.id && z.kind === 'tubing')[0];
      clickAt(tr.x1 + 2, (tr.y0 + tr.y1) / 2);
      assert.deepStrictEqual(plain(P(app).state().sel), [], 'a click in the annulus selects nothing');
      assert.strictEqual(P(app).state().sid, T.id, 'and the active string stays the tubing');
      P(app).select([pk]); app.flush(5);
      keyOn(app, draw, 'ArrowDown');
      assert.deepStrictEqual(plain(P(app).state().sel), [T.rows[i0 + 1].id], 'ArrowDown');
      keyOn(app, draw, 'ArrowUp');
      assert.deepStrictEqual(plain(P(app).state().sel), [pk], 'ArrowUp');
      const before = stored(app), u0 = P(app).state().undo;
      const del = keyOn(app, draw, 'Delete');
      assert.ok(del.defaultPrevented && !S.find(P(app).model(), pk) && P(app).state().undo === u0 + 1, 'Delete removes the row, one undo step');
      const afterDel = stored(app);
      app.input(app.el('wsb_cmd'), 'pack', { change: false }); keyOn(app, app.el('wsb_cmd'), 'z', { ctrlKey: true });
      assert.strictEqual(stored(app), afterDel, 'Ctrl+Z on a text being typed is the field\'s own');
      app.input(app.el('wsb_cmd'), '', { change: false }); assert.ok(keyOn(app, app.el('wsb_cmd'), 'z', { ctrlKey: true }).defaultPrevented); assert.strictEqual(stored(app), before, 'Ctrl+Z in the empty box undoes');
      keyOn(app, app.el('wsb_cmd'), 'y', { ctrlKey: true }); assert.strictEqual(stored(app), afterDel, 'and Ctrl+Y brings it back');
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
      app.click(app.el('wsb_zoom')); app.flush(5);      // at 100 % (6.4 opens a well as a whole, where a pixel is many feet)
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
      const cT = P(app).test.counts().calcs;
      ptr(app, draw, 'pointerup', { clientX: x, clientY: L.map.yOf(6000) + 3, pointerType: 'touch', timeStamp: 2500 }); app.flush(10);
      assert.strictEqual(topOf(W, P(app).model(), pk), 6000, 'a held touch drags');
      assert.ok(P(app).test.counts().calcs > cT, 'and the drop repaints at once (no click follows a finger drag)');
      // a finger on a tool that is not selected scrolls; a mouse drag selects it and moves it (plan 17.8, user-9)
      const nip = rowOf(P(app).model(), 'nipple').id, gn = app.find('#wsb_draw [data-wsb="row"][data-id="' + nip + '"]'), t2 = stored(app);
      L = P(app).test.layout();
      const yn = L.map.yOf(topOf(W, P(app).model(), nip)) + 3, to = topOf(W, P(app).model(), pk) + 200;
      ptr(app, gn, 'pointerdown', { clientX: x, clientY: yn, pointerType: 'touch', timeStamp: 3000 });
      ptr(app, draw, 'pointermove', { clientX: x, clientY: yn + 60, pointerType: 'touch', timeStamp: 3050 });
      ptr(app, draw, 'pointerup', { clientX: x, clientY: yn + 60, pointerType: 'touch', timeStamp: 3090 }); app.click(gn); app.flush(10);
      assert.strictEqual(stored(app), t2, 'a finger does not drag an unselected row');
      P(app).select([]); app.flush(10); L = P(app).test.layout();
      ptr(app, app.find('#wsb_draw [data-wsb="row"][data-id="' + nip + '"]'), 'pointerdown', { clientX: x, clientY: L.map.yOf(topOf(W, P(app).model(), nip)) + 3, pointerType: 'mouse', buttons: 1 });
      ptr(app, draw, 'pointermove', { clientX: x, clientY: L.map.yOf(to) + 3, pointerType: 'mouse', buttons: 1 });
      ptr(app, draw, 'pointerup', { clientX: x, clientY: L.map.yOf(to) + 3, pointerType: 'mouse', buttons: 0 }); app.flush(10);
      assert.ok(Math.abs(topOf(W, P(app).model(), nip) - to) < 25, 'the mouse moved it to ' + topOf(W, P(app).model(), nip) + ', not ' + to); assert.deepStrictEqual(plain(P(app).state().sel), [nip], 'and it is selected');
      // a tool of a casing string is not moved by accident: the drag says what to do first
      P(app).load(W.WTS_schem_lib.SAMPLES.a1.build(), 't'); app.flush(10); P(app).select([]); app.flush(10); L = P(app).test.layout();
      const shoe = P(app).model().strings.filter((s) => s.role === 'casing').map((s) => s.rows.filter((r) => r.kind === 'shoe')[0]).filter(Boolean)[0], sy = L.map.yOf(topOf(W, P(app).model(), shoe.id)) + 1, t3 = stored(app);
      ptr(app, app.find('#wsb_draw [data-wsb="row"][data-id="' + shoe.id + '"]'), 'pointerdown', { clientX: x, clientY: sy, pointerType: 'mouse', buttons: 1 });
      ptr(app, draw, 'pointermove', { clientX: x, clientY: sy - 60, pointerType: 'mouse', buttons: 1 });
      ptr(app, draw, 'pointerup', { clientX: x, clientY: sy - 60, pointerType: 'mouse', buttons: 0 }); app.click(app.find('#wsb_draw [data-wsb="casing"]') || app.find('#wsb_draw svg')); app.flush(10);
      assert.deepStrictEqual(plain(P(app).state().sel), [], 'the click that ends it selects nothing'); assert.ok(/first, then drag it/.test(app.el('wsb_msg').textContent) && stored(app) === t3, app.el('wsb_msg').textContent);
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left after leaving');
      noErrors(app, assert);
    },
  },
  {
    name: 'SP14 row panel: untagged text cells converted only when edited (Metric length and OD exact), a bad length refused; Move up / down, Duplicate, Delete, Move to depth',
    wp: WP,
    opts: ALONE,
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
        assert.strictEqual(f('len_ft').value, '1.83', 'the placeholder length shown in metres, two decimals (6 ft = 1.8288 m)');
        assert.ok(/placeholder/.test(app.find('#wsb_side .wsb-f-n').textContent), 'the placeholder note');
        let u = P(app).state().undo;
        // the first real length empties the note under the field: the panel is still patched, not replaced (Tab → OD, a click on
        // Move down right after the edit — both nodes taken before the edit)
        const lenEl0 = f('len_ft'), odEl0 = f('od_in'), downEl0 = app.find('#wsb_side [data-act="rowdown"]');
        lenEl0.focus();
        app.input(lenEl0, '2', { change: false }); app.change(lenEl0); app.flush(10);
        let r = S.find(P(app).model(), pk).obj;
        assert.strictEqual(r.len_ft, 2 / FT, '2 m stored as 2 / 0.3048 ft');
        assert.ok(!r.lenNom, 'a real length clears the placeholder mark');
        assert.strictEqual(P(app).state().undo, u + 1, 'one undo step');
        assert.ok(lenEl0.isConnected && odEl0.isConnected && downEl0.isConnected, 'patched in place although the note emptied');
        assert.strictEqual(app.find('#wsb_side .wsb-f-n').textContent, '', 'the note is empty');
        const css = app.el('wsb_css').textContent;
        assert.ok(/\.wsb-f-n\{[^}]*min-height:/.test(css) && !/#wsb_root \.wsb-f-n:empty/.test(css), 'and its line stays reserved, so nothing below it moves');
        // a field with the focus never outlives its row: a selection made elsewhere replaces the panel, and the pending edit of
        // the old field reaches no row
        const nip = rowOf(P(app).model(), 'nipple').id, nameP = f('name'), t0 = stored(app);
        nameP.focus();
        app.input(nameP, 'Typed for the packer', { change: false });
        P(app).select([nip]); app.flush(10);
        assert.ok(!nameP.isConnected && app.find('#wsb_side [data-row]').getAttribute('data-row') === nip, 'another row: the panel was replaced');
        app.change(nameP); app.flush(10);
        assert.strictEqual(stored(app), t0, 'neither the nipple nor the packer was renamed');
        P(app).select([pk]); app.flush(10);
        app.input(f('od_in'), '88.9'); app.flush(10);
        assert.strictEqual(S.find(P(app).model(), pk).obj.od_in, 3.5, '88.9 mm → 3.5 in exactly');
        const t = stored(app);
        app.input(f('len_ft'), 'abc'); app.flush(10);
        assert.strictEqual(f('len_ft').getAttribute('aria-invalid'), 'true', 'a bad length is marked');
        assert.strictEqual(stored(app), t, 'and changes nothing');
        app.input(f('len_ft'), '2'); app.flush(10);
        assert.strictEqual(stored(app), t, 'the same length again is no change');
        // an edit commits on blur and repaints; the field Tab moves to and the button pressed right after (mousedown → blur → change →
        // click) must be the same nodes afterwards, or the browser loses the focus or the click (seen in a real browser before the fix)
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
        // the order of a real press on a button while a field has the focus: pointerdown → mousedown (blur → change) → pointerup →
        // mouseup → click. The commit made by the blur is stored at once but repainted only when the press ends, so nothing moves
        // under the pointer between mousedown and mouseup (a real browser lost the click when the panel moved under it)
        P(app).select([pk]); app.flush(10);
        const rowd = () => app.find('#wsb_side .wsb-rowd').textContent, calcs = () => P(app).test.counts().calcs;
        const lenH = f('len_ft'), dnH = app.find('#wsb_side [data-act="rowdown"]');
        const c0 = calcs(), d0 = rowd(), u0 = P(app).state().undo, tp0 = topOf(W, P(app).model(), pk);
        lenH.focus();
        app.input(lenH, '3', { change: false });
        ptr(app, dnH, 'pointerdown');
        app.change(lenH); app.flush(10);
        assert.strictEqual(S.find(P(app).model(), pk).obj.len_ft, 3 / FT, 'the blur stored the length at once');
        assert.strictEqual(P(app).state().undo, u0 + 1, 'as one undo step');
        assert.ok(calcs() === c0 && rowd() === d0, 'but nothing was repainted during the press');
        ptr(app, dnH, 'pointerup'); app.flush(10);
        assert.strictEqual(calcs(), c0, 'nor at pointerup (its click follows)');
        app.click(dnH); app.flush(10);
        assert.ok(calcs() > c0 && rowd() !== d0, 'the click repainted first');
        assert.ok(dnH.isConnected && topOf(W, P(app).model(), pk) > tp0 && P(app).state().undo === u0 + 2, 'then moved the row with the button pressed');
        // a press released outside the page gets no click there: the held repaint runs at that release; a key ends one too
        const c1 = calcs(), tp1 = topOf(W, P(app).model(), pk), nm = f('name'), upH = app.find('#wsb_side [data-act="rowup"]');
        nm.focus(); app.input(nm, 'Packer B', { change: false });
        ptr(app, upH, 'pointerdown');
        app.change(nm); app.flush(10);
        assert.ok(S.find(P(app).model(), pk).obj.name === 'Packer B' && calcs() === c1, 'renamed, the repaint held during the press');
        ptr(app, W.document.body, 'pointerup');
        W.document.body.dispatchEvent(new W.MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 })); app.flush(10);
        assert.ok(calcs() > c1, 'repainted at the release outside the page');
        assert.ok(P(app).state().undo === u0 + 3 && topOf(W, P(app).model(), pk) === tp1, 'and nothing was moved');
        const c2 = calcs(), idH = f('id_in');
        idH.focus(); app.input(idH, '63.5', { change: false });
        ptr(app, upH, 'pointerdown');
        app.change(idH); app.flush(10);
        assert.ok(Math.abs(S.find(P(app).model(), pk).obj.id_in - 2.5) <= 1e-9 && calcs() === c2, 'ID 63.5 mm stored, the repaint held again');
        keyOn(app, idH, 'Shift');
        assert.strictEqual(calcs(), c2, 'a modifier held for Shift-click is part of the press');
        keyOn(app, idH, 'End');
        assert.ok(calcs() > c2, 'any other key ends the held repaint');
        ptr(app, upH, 'pointerup'); app.flush(10);
        assert.ok(P(app).state().undo === u0 + 4 && topOf(W, P(app).model(), pk) === tp1, 'a press with no click moves nothing');
        // the click of a button that changes no model (Zoom in) runs the held repaint too
        const c3 = calcs(), nm2 = f('name'), zin = app.find('#wsb_view_drawing [data-act="zoomin"]');
        nm2.focus(); app.input(nm2, 'Packer C', { change: false });
        ptr(app, zin, 'pointerdown'); app.change(nm2); app.flush(10);
        ptr(app, zin, 'pointerup'); app.flush(10);
        assert.strictEqual(calcs(), c3, 'held until the click');
        app.click(zin); app.flush(10);
        assert.ok(calcs() > c3 && S.find(P(app).model(), pk).obj.name === 'Packer C', 'a click on Zoom in runs it');
        // a finger tap: the blur (its compatibility mousedown) and its click come after pointerup, so that press lasts until the click;
        // the drawing node tapped is still the one the click reaches
        const c4 = calcs(), nm3 = f('name'), nipG = app.find('#wsb_draw [data-wsb="row"][data-id="' + nip + '"]');
        nm3.focus(); app.input(nm3, 'Packer D', { change: false });
        ptr(app, nipG, 'pointerdown', { pointerType: 'touch', pointerId: 9 });
        ptr(app, nipG, 'pointerup', { pointerType: 'touch', pointerId: 9 });
        app.change(nm3); app.flush(10);
        assert.ok(S.find(P(app).model(), pk).obj.name === 'Packer D' && calcs() === c4, 'held after the finger lifts, until its click');
        app.click(nipG); app.flush(10);
        assert.ok(calcs() > c4 && P(app).state().sel.join(',') === nip, 'the tap selected the row it was on and the page repainted');
        // a long press (context menu, no click) ends it too
        P(app).select([pk]); app.flush(10);
        const c5 = calcs(), nm4 = f('name');
        nm4.focus(); app.input(nm4, 'Packer E', { change: false });
        ptr(app, nipG.isConnected ? nipG : app.find('#wsb_draw [data-wsb="row"][data-id="' + nip + '"]'), 'pointerdown', { pointerType: 'touch', pointerId: 9 });
        app.change(nm4); app.flush(10);
        assert.strictEqual(calcs(), c5, 'held during the long press');
        app.find('#wsb_draw').dispatchEvent(new W.MouseEvent('contextmenu', { bubbles: true, cancelable: true })); app.flush(10);
        assert.ok(calcs() > c5, 'the context menu ends the held repaint');
        ptr(app, app.find('#wsb_draw'), 'pointerup', { pointerType: 'touch', pointerId: 9 }); app.flush(10);
        // a value refused during a press: the field is marked at once, its message waits for the end of the press too (a message line
        // that appears pushes the page down under the pointer)
        P(app).select([pk]); app.flush(10);
        const lenR = f('len_ft'), m0 = app.el('wsb_msg').textContent, zin2 = app.find('#wsb_view_drawing [data-act="zoomin"]'), sR = stored(app);
        lenR.focus(); app.input(lenR, 'abc', { change: false });
        ptr(app, zin2, 'pointerdown'); app.change(lenR); app.flush(10);
        assert.ok(lenR.getAttribute('aria-invalid') === 'true' && app.el('wsb_msg').textContent === m0 && stored(app) === sR, 'a refused value is marked at once, its message held');
        ptr(app, W.document.body, 'pointerup');
        W.document.body.dispatchEvent(new W.MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 })); app.flush(10);
        assert.ok(/not a length in the number format/.test(app.el('wsb_msg').textContent), 'and shown when the press ends (here a release outside the page)');
        P(app).select([nip]); app.flush(10); P(app).select([pk]); app.flush(10);
        for (let i = 0; i < 7; i++) P(app).undo();
        app.flush(10);
        assert.strictEqual(stored(app), t, 'seven undo steps back');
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
        // (schem-3, 2026-12-21: plan v2 Keep depths, on by default — a pipe run takes up the deleted copy's length, so the bottom stays;
        // the tally-mode delete, where the rows below move up, is SP17)
        assert.ok(!S.find(P(app).model(), copy) && Math.abs(botOf(W, P(app).model(), sid) - bot) <= 1e-9, 'Delete: a pipe run takes up the gap (Keep depths)');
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
      // (6.4: the form of the page kit decides, not a media query; the lines on top stay in view by the kit)
      assert.ok(/\.wsb-main\{[^}]*grid-template-columns:minmax\(0,1fr\)/.test(css) || /data-form="s"\][^{]*\.wsb-main\{grid-template-columns:minmax\(0,1fr\)/.test(css), 'one column unless there is room');
      assert.ok(app.find('#wsb_root .wsb-ed > .wts-top > .wts-bar'), 'the lines on top are those of the page kit');
      assert.strictEqual((css.match(/position:fixed/g) || []).length, 1, 'one fixed layer'); assert.ok(/\.wsb-ed\.wsb-full\{position:fixed;/.test(css), 'full screen');
      const wraps = app.findAll('#wsb_root table').map((t) => t.closest('.wsb-tw'));
      assert.ok(wraps.length >= 2 && wraps.every((w) => w && w.hasAttribute('data-no-stack')), 'every table sits in a data-no-stack wrapper');
      assert.ok(/\.wsb-tw\{max-width:100%;overflow-x:auto/.test(css), 'that scrolls sideways');
      assert.strictEqual(app.findAll('#wsb_root table.wts-stack').length, 0, 'no table turned into cards');
      assert.ok(/\.wsb-draw\{overflow:auto/.test(css), 'the drawing scrolls inside its own box');
      noErrors(app, assert);
    },
  },
  {
    name: 'SP16 the wave-0 review: chips from the active string, command line class, New twice, refusals under the field, report fixes',
    wp: WP,
    opts: ALONE,
    opts: { globals: XMLS },
    run(app, assert) {
      const W = app.win, S = W.WTS_schem, REPO = path.resolve(__dirname, '..', '..');
      const chips = () => app.findAll('#wsb_root .wsb-chip').map((x) => x.getAttribute('data-v'));
      open(app); sample(app, 'a1');
      // the chips run on the active string, in the display unit; every one plans
      assert.deepStrictEqual(chips(), ['packer at 5700 ft', 'add landing nipple at 6100 ft', 'sliding sleeve at 4600 ft and 4900 ft', 'move row 2 to 500 ft', 'delete row 2', 'undo'], 'Imperial A-1');
      chips().forEach((t) => assert.strictEqual(P(app).run(t).ok, true, 'the chip "' + t + '" runs'));
      P(app).run(''); app.flush(5);
      assert.strictEqual(app.el('wsb_cmd').getAttribute('placeholder'), 'packer at 8200 ft');
      W.WTS_units.setSystem('metric'); app.flush(20);
      try {
        sample(app, 'b2');
        assert.deepStrictEqual(chips(), ['packer at 1900 m', 'add landing nipple at 2050 m', 'sliding sleeve at 1550 m and 1650 m', 'move row 2 to 150 m', 'delete row 2', 'undo'], 'Metric B-2');
        chips().forEach((t) => assert.strictEqual(P(app).run(t).ok, true, 'the chip "' + t + '" runs'));
        P(app).run(''); app.flush(5);
        assert.strictEqual(app.el('wsb_cmd').getAttribute('placeholder'), 'packer at 2500 m');
        // a refused size: on the page and on the note line under the field, in Metric without the inch word
        const pk = rowOf(P(app).model(), 'packer').id;
        P(app).select([pk]); app.flush(10);
        const od = app.find('#wsb_side [data-k="od_in"]'); app.input(od, 'abc'); app.flush(10);
        const note = od.closest('.wsb-f').querySelector('.wsb-f-n');
        assert.ok(/88\.9 mm or 3-1\/2"/.test(note.textContent) && note.classList.contains('wsb-f-err') && od.getAttribute('aria-invalid') === 'true', 'the refusal under the field: ' + note.textContent);
        assert.ok(!/\b\d+(?:[.,]\d+)?\s+in\b/.test(app.el('wsb_msg').textContent) && /88\.9 mm/.test(app.el('wsb_msg').textContent), 'and on the page, without the inch word');
        const mv = app.find('#wsb_side [data-k="moveto"]'); app.input(mv, 'deep', { change: false }); app.key(mv, 'Enter'); app.flush(10);
        assert.ok(/Give the depth as a number/.test(mv.closest('.wsb-f').querySelector('.wsb-f-n').textContent), 'a refused depth under its field');
        app.key(app.find('#wsb_side [data-k="len_ft"]'), '2'); app.input(app.find('#wsb_side [data-k="len_ft"]'), '2'); app.flush(10);
        assert.strictEqual(app.find('#wsb_side [data-k="od_in"]').closest('.wsb-f').querySelector('.wsb-f-n').textContent, '', 'the next change clears the note');
        assert.ok(!app.find('#wsb_side .wsb-f-err'), 'and its colour');
      } finally { W.WTS_units.setSystem('imperial'); app.flush(20); }
      assert.ok(/3-1\/2, 3\.5 in or 88\.9 mm/.test((() => { sample(app, 'a1'); P(app).select([rowOf(P(app).model(), 'packer').id]); app.flush(10); const od = app.find('#wsb_side [data-k="od_in"]'); app.input(od, 'abc'); app.flush(10); return app.el('wsb_msg').textContent; })()), 'Imperial size text');
      // a run of pipe: no "move to depth" field, a hint instead
      P(app).select([tubing(P(app).model()).rows[0].id]); app.flush(10);
      assert.ok(!app.find('#wsb_side [data-k="moveto"]') && /not moved to a depth/.test(app.el('wsb_side').textContent), 'no move to depth for a pipe run');
      // the command line has its own class: the selected tally row is not styled by it (review WSB-M1)
      const css = app.el('wsb_css').textContent;
      assert.ok(app.el('wsb_cmd_on').classList.contains('wsb-cmd-on') && /\.wsb-cmd-on\{/.test(css) && !/#wsb_root \.wsb-on\{/.test(css), 'the command line class');
      // the typed change: the message is the full first line (the undo label may be cut); Undo adds no second full stop
      // (schem-3, 2026-12-21: the delete line no longer says that the rows below move up — with Keep depths on they keep their depths;
      // what moved, if anything, is named by the engine's notes on the lines after it)
      type(app, 'delete row 4'); enter(app);
      assert.ok(/^Delete row 4 \(Sliding sleeve\) of Tubing\./.test(app.el('wsb_msg').textContent), 'the full first line: ' + app.el('wsb_msg').textContent);
      P(app).undo(); app.flush(10);
      assert.ok(!/\.\.|\u2026\./.test(app.el('wsb_msg').textContent) && /^Undone: /.test(app.el('wsb_msg').textContent), 'no doubled full stop: ' + app.el('wsb_msg').textContent);
      // the File menu; New asks for a second press, any other click takes the question back; the second press clears, Undo brings it back
      // (6.4: the entries of the File menu stand in the menu of Save in the header)
      const t0 = stored(app), nw = () => UI.rows(app, 'file').filter((r) => /^New schematic|^Press again to clear/.test(r.label))[0];
      let r = nw(); assert.ok(/^New schematic/.test(r.label) && r.stay !== undefined); r.run(); app.flush(10);
      assert.ok(stored(app) === t0 && /^Press again to clear/.test(nw().label), 'the first press asks, the menu stays open');
      assert.ok(/^New schematic/.test(nw().label), 'opened again, the question is gone');
      nw().run(); nw().run(); app.flush(10);
      assert.strictEqual(stored(app), null, 'the second press clears');
      P(app).undo(); app.flush(10);
      assert.strictEqual(stored(app), t0, 'Undo brings it back');
      // Undo puts back exactly a stored text this version could not read (review m9)
      const odd = '{"v":1,"strings":"not a list","kept":"<b>as it was</b>"}';
      W.WTS_lsSet(KEY, odd); app.flush(5);
      sample(app, 'a1');
      assert.ok(stored(app) !== odd && P(app).undo() === true, 'replaced, then undone'); app.flush(10);
      assert.strictEqual(stored(app), odd, 'the exact earlier text');
      sample(app, 'a1');
      // the report: a summary line first (the Quick Report key line), formation tops, weights with two decimals, placeholder lengths as numbers
      const m = W.collectPageReport(app.el('pgBody')), sec = {}; m.results.forEach((x) => { sec[x.title] = x; });
      const kv = sec.Summary.items.filter((i) => i.type === 'kv');
      assert.deepStrictEqual([kv[0].label, kv[0].value], ['Schematic', '5 strings, 16 rows, 7 tools'], 'the summary line first');
      // (wave-1 merge: the checks are in the build, so the one verdict is theirs)
      assert.strictEqual([].concat(...m.results.map((x) => x.items.filter((i) => i.type === 'note' && i.verdict))).length, 1, 'one verdict: no open checks');
      assert.ok(kv.some((i) => i.label === 'Formation top: Cap shale' && i.value === '9,400.00 ft') && kv.some((i) => i.label === 'Formation top: Example sand' && i.value === '9,820.00 ft'), 'formation tops');
      const cas = sec['Casing programme'].items.filter((i) => i.type === 'table')[0], wi = cas.head.findIndex((h) => /^Weight/.test(h));
      assert.ok(cas.rows.every((r) => /^(\d[\d,]*\.\d\d|\u2014)$/.test(r[wi].t)), 'weights with two decimals: ' + cas.rows.map((r) => r[wi].t).join(' | '));
      const tal = sec['String tally \u2014 Tubing'].items.filter((i) => i.type === 'table')[0], li = tal.head.findIndex((h) => /^Length/.test(h));
      assert.ok(tal.rows.every((r) => /^\d[\d,]*\.\d\d$/.test(r[li].t)), 'every length a plain number');
      assert.ok(tal.rows.some((r) => / \(\u2248 length\)$/.test(r[1].t)), 'a placeholder marked in the item');
      assert.ok(!/colspan/.test(app.el('wsb_res').innerHTML), 'no spanning row in the report tables');
      // two inner strings: two named blocks
      const M2 = S.clone(P(app).model()), s2 = S.clone(tubing(M2)); s2.id = 's90'; s2.name = 'Short string'; s2.kind = 'short'; s2.rows = s2.rows.slice(0, 2).map((r, i) => Object.assign({}, r, { id: 'r9' + i })); M2.strings.push(s2); M2.next = 200;
      P(app).load(M2, 'test'); app.flush(10);
      assert.deepStrictEqual(app.findAll('#wsb_res .rbox-title').map((x) => x.textContent).filter((t) => /^String tally/.test(t)), ['String tally \u2014 Tubing', 'String tally \u2014 Short string']);
      const M3 = S.clone(P(app).model()); M3.strings.filter((x) => x.id === 's90')[0].name = 'Tubing';
      P(app).load(M3, 'test'); app.flush(10);
      assert.deepStrictEqual(app.findAll('#wsb_res .rbox-title').map((x) => x.textContent).filter((t) => /^String tally/.test(t)), ['String tally \u2014 Tubing', 'String tally \u2014 Tubing (2)'], 'two strings of one name are told apart');
      // the figure: at its own size, at most 680 px high (one PDF page with the report header)
      ['a1', 'b2'].forEach((k) => { sample(app, k); const svg = app.find('#wsb_res .wsb-fig svg'); assert.ok(+svg.getAttribute('height') <= 680 && +svg.getAttribute('width') <= 640, k + ': ' + svg.getAttribute('width') + ' x ' + svg.getAttribute('height')); });
      // 2026-12-22 lane P1: the figure fits the screen (max-width 100 %); on a phone it is laid out 480 px wide, so its text stays readable
      assert.ok(/\.wsb-fig svg\{display:block;margin:0 auto;[^}]*max-width:100%;height:auto\}/.test(css), 'the figure fits the column');
      // the iOS rule for the menu buttons (a summary is not a button)
      const ios = fs.readFileSync(path.join(REPO, 'ios-app', 'ios-additions', 'ios-styles.css'), 'utf8');
      assert.ok(/html\.ios-app #wsb_root \.wsb-menu > summary \{ min-height: 44px;/.test(ios), 'the iOS 44 pt menu rule');
      noErrors(app, assert);
    },
  },
  {
    name: 'SP17 plan v2 Keep depths (schem-3): the toolbar toggle (aria-pressed, one undo step, disabled with nothing drawn); every entry in its mode; every moved row named in the message and the preview; asked and achieved depths',
    wp: WP,
    run(app, assert) {
      const W = app.win, S = W.WTS_schem;
      open(app);
      const kb = () => app.find('#wsb_l2 [data-act="keep"]'), msg = () => UI.msg(app);
      const tops = (M) => { const s = tubing(M), d = S.depths(M).byString[s.id], o = {}; s.rows.forEach((r, i) => { o[r.id] = d.rows[i].top; }); return o; };
      // named every row from index i0 on, as "Name (row k)", in a text
      const namedFrom = (t, M, i0) => Array.from(tubing(M).rows).slice(i0).filter((r, k) => t.indexOf(r.name + ' (row ' + (i0 + k + 1) + ')') === -1).map((r) => r.id);
      assert.ok(kb() && kb().textContent === 'Keep depths', 'the toggle and its name');
      assert.strictEqual(kb().getAttribute('aria-pressed'), 'true', 'on by default');
      assert.strictEqual(kb().getAttribute('aria-disabled'), 'true', 'nothing drawn: disabled');
      app.click(kb()); app.flush(1200);
      assert.strictEqual(stored(app), null, 'a click with nothing drawn makes no record');
      sample(app, 'a1');
      assert.ok(kb().getAttribute('aria-disabled') === 'false' && kb().getAttribute('aria-pressed') === 'true', 'enabled and on with a drawing');
      // on: a nipple typed inside the long tubing run (316 to 7,440 ft) — the run's lower part gives its length, no row moves
      let M0 = P(app).model(), sid = tubing(M0).id, t0 = tops(M0), bot0 = botOf(W, M0, sid);
      type(app, 'landing nipple at 4000 ft'); enter(app);
      let M1 = P(app).model(), t1 = tops(M1);
      assert.ok(Math.abs(botOf(W, M1, sid) - bot0) <= 1e-9, 'Keep depths: the bottom stays');
      assert.deepStrictEqual(Object.keys(t0).filter((id) => Math.abs(t1[id] - t0[id]) > 1e-9), [], 'every row keeps its depth');
      assert.ok(app.findAll('#wsb_msg .wsb-msg-n').length >= 1 && /\(row \d+\)/.test(msg()), 'the giving run is named: ' + msg());
      // off: one undo step, pressed false, the stored model's view.keep
      const u = P(app).state().undo;
      app.click(kb()); app.flush(10);
      assert.strictEqual(kb().getAttribute('aria-pressed'), 'false', 'off');
      assert.strictEqual(JSON.parse(stored(app)).view.keep, false, 'view.keep stored');
      assert.strictEqual(P(app).state().undo, u + 1, 'one undo step');
      assert.ok(/^Keep depths is off/.test(msg()), msg());
      P(app).undo(); app.flush(10);
      assert.ok(kb().getAttribute('aria-pressed') === 'true' && JSON.parse(stored(app)).view.keep === true, 'Undo turns it back on');
      P(app).redo(); app.flush(10);
      assert.strictEqual(kb().getAttribute('aria-pressed'), 'false', 'Redo turns it off again');
      // off: a typed nipple pushes the rows below; the preview and then the message name every one of them
      M0 = P(app).model(); bot0 = botOf(W, M0, sid);
      type(app, 'landing nipple at 5000 ft');
      const R = P(app).run('landing nipple at 5000 ft');          // the same dry run as the typed one, for its model
      assert.ok(R.ok && R.M2, 'a dry run');
      const i0 = tubing(R.M2).rows.findIndex((r) => r.kind === 'nipple' && Math.abs(tops(R.M2)[r.id] - 5000) <= 1e-9);
      assert.ok(i0 > 0 && tubing(R.M2).rows.length - i0 - 1 >= 6, 'the nipple at 5000 ft with rows below it');
      assert.deepStrictEqual(namedFrom(app.el('wsb_cmd_pv').textContent, R.M2, i0 + 1), [], 'the preview names every row that moves: ' + app.el('wsb_cmd_pv').textContent);
      enter(app);
      M1 = P(app).model();
      assert.ok(Math.abs(botOf(W, M1, sid) - (bot0 + tubing(M1).rows[i0].len_ft)) <= 1e-9, 'tally: the bottom moved by the nipple');
      assert.deepStrictEqual(namedFrom(msg(), M1, i0 + 1), [], 'the message names every row that moved: ' + msg());
      // the row panel and dropAt follow the setting; an explicit mode wins
      P(app).select([rowOf(M1, 'sleeve').id]); app.flush(10);
      const b1 = botOf(W, M1, sid), len = rowOf(M1, 'sleeve').len_ft;
      UI.rowMenu(app, 'rowdel');
      assert.ok(Math.abs(botOf(W, P(app).model(), sid) - (b1 - len)) <= 1e-9, 'tally: Delete moves the rows below up');
      let b2 = botOf(W, P(app).model(), sid);
      P(app).dropAt({ kind: 'nipple' }, 2000); app.flush(10);
      assert.ok(botOf(W, P(app).model(), sid) > b2 + 1e-6, 'dropAt in tally mode pushes');
      b2 = botOf(W, P(app).model(), sid);
      P(app).dropAt({ kind: 'nipple' }, 3000, { mode: 'fit' }); app.flush(10);
      assert.ok(Math.abs(botOf(W, P(app).model(), sid) - b2) <= 1e-9, 'an explicit mode wins');
      // a string of 60 tools with no free run below: more notes than the wave-0 page showed (three), every tool named
      const big = S.blank(), rows = [{ id: 'r2', kind: 'tubing', name: 'Tubing', len_ft: 100, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 30, count: 3 }];
      for (let i = 0; i < 60; i++) rows.push({ id: 'r' + (i + 3), kind: 'nipple', name: 'Landing nipple ' + (i + 1), len_ft: 2 });
      big.strings.push({ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: Object.assign({}, FX.PLACE.PIPE), hole_in: null, toc_ft: null, rows }); big.next = 100;
      P(app).load(big, 'test'); app.flush(10);
      assert.strictEqual(kb().getAttribute('aria-pressed'), 'true', 'a loaded model without view.keep: on');
      type(app, 'production packer at 100 ft');
      const R2 = P(app).run('production packer at 100 ft');
      assert.deepStrictEqual(namedFrom(app.el('wsb_cmd_pv').textContent, R2.M2, 2), [], 'the preview names all 60');
      enter(app);
      assert.ok(app.findAll('#wsb_msg .wsb-msg-n').length > 3, 'more than three note lines');
      assert.deepStrictEqual(namedFrom(msg(), P(app).model(), 2), [], 'the message names all 60');
      assert.ok(P(app).state().message.text.length > 600, 'state().message carries the whole text');
      // a toggle while a preview waits: the second Enter previews again in the new mode, it never applies what was not shown
      const pipeRow = (id, len) => ({ id, kind: 'tubing', name: 'Tubing', len_ft: len, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 30, count: Math.round(len / 30) });
      const small = S.blank();
      small.strings.push({ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: Object.assign({}, FX.PLACE.PIPE), hole_in: null, toc_ft: null,
        rows: [pipeRow('r2', 1000), { id: 'r3', kind: 'packer', name: 'Production packer', len_ft: 10 }, pipeRow('r4', 490)] });
      small.next = 10;
      P(app).load(small, 'test'); app.flush(10);
      type(app, 'landing nipple at 1004 ft');
      const u2 = P(app).state().undo;
      app.click(kb()); app.flush(10);
      assert.ok(P(app).state().undo === u2 + 1 && kb().getAttribute('aria-pressed') === 'false', 'Keep depths off while the preview waits: its own step');
      enter(app);
      assert.ok(P(app).state().undo === u2 + 1 && app.el('wsb_cmd_pv').style.display !== 'none' && P(app).state().pending, 'previewed again, nothing applied');
      enter(app);
      assert.ok(P(app).state().undo === u2 + 2 && Math.abs(botOf(W, P(app).model(), 's1') - 1502) <= 1e-9, 'applied in tally mode: the bottom moved by the nipple');
      // asked and achieved: inside the packer, so the note line says both depths (asked 1,004.00 ft, placed at 1,010.00 ft)
      assert.ok(app.findAll('#wsb_msg .wsb-msg-n').some((n) => /1,004\.00 ft/.test(n.textContent) && /1,010\.00 ft/.test(n.textContent)), 'one note line with both depths: ' + msg());
      noErrors(app, assert);
    },
  },
];
