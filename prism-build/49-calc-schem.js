// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 plug-in page — Well Schematic Builder (route schematic, ids wsb_*), release 6.0: the page shell and the canvas
// docs/WELL-SCHEMATIC-PLAN.md sections 2 (D1 to D15), 9, 15 P1 and 17.3. Frozen contract: tests/_schem-shapes.js (API.WTS_schem_page, EXT_*).
//
// PURPOSE
//   The page of the Well Schematic Builder: toolbar, typed-command box, KPI strip, interactive drawing, the host of the
//   WTS_schem_ext modules (library rail, row panel, tally, sheet … arrive as modules) and the report blocks. The engines
//   (WTS_schem model and operations, WTS_schem_draw, WTS_schem_cmd, WTS_schem_lib, WTS_schem_fmt) are read at call time.
//
// RULES
//   - Storage is the one source (plan D3, D4). The model is read from WTS_schem.store.read(); the page keeps a frozen copy
//     only while the stored text is unchanged, so another well, a project file or another writer is always seen. One writer:
//     WTS_schem.store.write. Reading never writes: no default record, no marker. The page has no page scalars: every control
//     sits under data-no-persist and the host's page record is switched off (hooks.store), so wts_schematic is its only key.
//   - One commit path: commit(result, label) takes an operation result ({ok, M, sel, notes}) or a dry run of the command
//     box ({ok, M2, sel, lines}); the store is written first and the model is adopted only when that write succeeded.
//   - Undo / redo: at most 50 stored texts in memory, lost on a reload and with the well (the house convention).
//   - A typed command is previewed first (Enter or Apply), applied by the second Enter or Apply, and planned again on the
//     model as it is at that moment. One entry = one undo step.
//   - Display units only at this boundary: every number is printed and read through WTS_schem_fmt. Cells are untagged text
//     inputs converted only when edited. No timers, no polling, no function wrapping.
//   - A repaint patches the module boxes and the tab strips in place when only texts, attributes and values changed (_morph): an
//     edit commits on blur, so the field Tab moves to and the button pressed right after the edit must keep their nodes. An
//     element holding text only is patched as a whole. RULE for module authors: mark what a block edits with data-wsb-key="…"
//     (the row panel: data-wsb-key="row:<id>" and data-row="<id>"); a block whose key changed is replaced, so a focused field never
//     outlives the item it edits (fields of a form that stores nothing before its button go under data-wsb-form: they keep what was typed), and a field commits to the item it was drawn for, never to "whatever is selected now".
//   - A commit made by the blur of a press (a field left by pressing a button or the drawing) is stored at once; it is repainted,
//     and a message (a refused value) shown, when the press ends: at its click (the click target is read first), at a release
//     outside the page, at a key, a context menu or a cancel. A finger tap lasts until its click (its blur comes after pointerup); a finger drag ends at pointerup. Nothing on the
//     page moves between mousedown and mouseup, so the browser delivers the click to what was pressed. A field note keeps its line.
//   - Room: the drawing box is never taller than what the scrolling page body shows under the sticky toolbar (measured at each paint
//     and on a resize); "Whole well" draws the well for that height. The drawing is laid out for the width of its column (the narrow
//     layout of the drawing below 480 px). The report figure is drawn at its own size (640 px wide, at most 680 px high: one PDF page
//     with the report header) in a box that scrolls sideways on a phone.
//   - The example chips are typed text in the display unit, taken from the active string once it has rows; every one is a command
//     that runs on what is drawn. A refused value is shown on the page and on the note line under its field.
//   - Keep depths (plan v2 section 4.3, fixture D-r): every operation and typed command runs with mode 'fit' while the model's
//     view.keep is on (the default; the nearest free pipe run gives or takes the length, so the rows below keep their depths) and
//     'push' (a plain tally) while it is off. The toolbar toggle flips view.keep through op.setView as one undo step; with nothing
//     drawn it is disabled (no record is made for a setting). The message after a change and the command preview carry every
//     engine note, so every row that moved is named, with the asked and the achieved depth where they differ.
//   - Two drawings of one model (plan section 17.3): Simple | True in the toolbar (view.mode). Selection, typed commands, the preview line,
//     the drag to a depth, the handle and the probe work in both: a depth is drawn at map.yOf (Simple) or map.xyOf (True), and a pointer
//     becomes a depth through map.mdOf or mdAt; in the True view a point more than TV_NEAR px (TV_DRAG during a drag) from the path has none.
//     Without a survey the True view offers to add or import one. The report shows the drawing chosen for the sheet (sheet.views:
//     simple, true or both), else the view the model is in. The diameter factor is view.exag of the model.
//   - The overlay of the drawing (#wsb_marks preview lines, #wsb_ghost drag line, #wsb_hair probe line, #wsb_handle grip and menu of the
//     selected row) is separate from the SVG: a pointer move changes only these and the probe text, never a panel.
//   - A drag says where the tool really lands (a dry run of op.moveTo) and stops exactly on the edge between two rows within SNAP_PX (Alt:
//     no stop). A mouse drags a selected tool or the grip; a finger the grip, or any tool of an inner string after a held press. A held
//     press without a move, a right click and the handle open the row menu (modules of the slot menu:row, else the shell's own items).
//   - Remove the bottom rows (17.2 (4)): a string bottom refused with WOULD_CUT (the fit bar, a check's fix, "tubing to …") asks in #wsb_ask
//     with the rows by name; the answer removes exactly those rows and lands the string, one undo step.
//   - select, zoom and view commands change nothing, so they act at the first Enter. Ctrl + Enter applies at once and keeps the text; the up
//     and down arrows bring back the last HIST_MAX entries (this session only).
//   - The drawing: a click or press in the open part of a symbol (the bore of a tool or a tubing run) finds the row by the drawing's
//     own layout boxes (inner strings only: a press in an annulus selects nothing); a part is revealed by scrolling the drawing box
//     only (the page scroll would slide it under the sticky toolbar).
//     Touch: a swipe scrolls, a press held 400 ms (event time stamps) drags, two fingers zoom; every drag has a button twin.
//
// MARKUP   #wsb_root[data-no-persist] > .wsb-ed.rp-skip[data-rp-nosnap] (toolbar with the File menu, #wsb_cmd, #wsb_cmd_pv, #wsb_chips,
//          KPI strip, #wsb_draw [role=application], the module slots) + #wsb_res (.rbox report blocks: figure, Summary — its first row
//          "Schematic" is the Quick Report key line —, Casing programme, "String tally — <name>" per inner string, Checks, Notes). The editor is never in a report; the
//          report never depends on the tab, zoom or selection.
//
// PUBLIC API
//   window.calcSchematic()        re-renders #wsb_res from the stored model, publishes WTS_state.schematic
//                                 {ok, strings, rows, tools, checksOpen, rev, td_ft, ts}
//   window.WTS_schem_page         {api(), state(), model(), load(M | null, reason), run(text) → dry run (previewed, held),
//                                  commit(result, label) → bool, select(ids, {add}), view(name?), undo(), redo(),
//                                  dropAt(item | {id}, md_ft, {sid, mode}) → operation result (mode 'fit' | 'push'; default from
//                                  the model's view.keep), test:{…}}
//   window.WTS_schem_ext.<key>    {key, order, slot:'rail'|'side'|'view:<name>'|'dialog'|'menu:<name>', title,
//                                  html(api, arg) → string, bind(root, api, arg), render(api, why, arg), act(name, target, api),
//                                  onModel(api, reason)} — read when the page renders, so a module may load before or after
//                                 this file. A slot that is none of the five is ignored. html() fills the module's own root,
//                                 bind() runs once per mount (the module puts its listeners on that root); on every change the
//                                 host calls render(api, why) or, without one, fills the root from html() again. A click on a
//                                 [data-act] element inside a module goes to its act(); a falsy answer leaves it to the page.
//                                 why: mount | model | select | view | zoom | units | open.  A dialog module is shown by
//                                 api.open(key, arg) in an in-flow sheet (no fixed overlay) and hidden by api.close().
//   api = {M(), ctx(), fmt, lib, sid(), setSid(id), sel(), select(ids, {add}), view(), setView(name), commit(result, label),
//          preview(lines), clearPreview(), run(text), flash(text, kind), open(key, arg), close(), busy(fn),
//          ui:{esc, btn, field, table}, mdAt(clientX, clientY) → {sid, md} | null, dropAt(item | {id}, md, {sid, mode})}
//          mdAt / dropAt (wave-0 review, fixture D-n): the depth under a pointer on the drawing as painted and the one drop entry, so a
//          library rail can drag an item onto the drawing
//          added by lane P1: mode() 'fit' | 'push', checks(), reveal(id), openRow(id), fill(text) (command box), drag {over(clientX, clientY,
//          name) → {sid, md} | null (shows the line), end()} for a drag that starts in the library
//   Slot menu:row = a toolbar menu that is also the row menu at the pointer (there html / bind get arg {id, sid, ids}); menu:view, menu:add and menu:file add to the page's own menus. A dialog
//   module may bring a card of the start panel: start {title, text, order, arg} (a card with the title of a built-in one replaces it).
//   A view module with solo: true is shown without the command box, the figures, the rail and the side. The start panel, the build checklist
//   and the survey offer open the dialogs start ({path: casing | string | test | describe}) and well ({sec: 'survey'}) when they exist.
//   Modules of this file, registered only when no other file has taken the key: row (side), tally (view:tally), checks and steps (side),
//   and the dialogs addstring (arg tubing | long | work | casing | liner | tieback | openhole | inner, or {inner: host id, bot}: a string inside the tubing, or
//   {edit: string id}: change a tubing or work string), startcasing, describe, survey. A dialog may give its title by its arg: titleOf(api, arg).
//   A string inside the tubing (S.in, plan section 19): the controls that make one are there only with FEATURES.velocityTemplate; drag.on(sid, md) says which
//   string of the pair a drop at a depth is for (the active one where it reaches that depth).
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var UNDO_MAX = 50, DRAG_SLOP = 6, LONG_MS = 400, TALLY_MAX = 60, ZOOM_MIN = 0.25, ZOOM_MAX = 8, ZOOMS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8], TV_NEAR = 24, TV_DRAG = 90, SNAP_PX = 4, HIST_MAX = 20;      // TV_NEAR: px from the path within which a press in the True view has a depth; TV_DRAG: the same while a tool is dragged
    // PV_MAX: the preview names every moved row, so its cap is far above any real entry (200 commands; schem-3, 2026-12-21: was 40)
    var FIG_W = 640, FIG_W_PHONE = 480, FIG_H = 680, FIG_RATIO = 1.3, PV_MAX = 4000, DASH = '\u2014';
    var KEY_RE = /^[a-z][a-z0-9_]{0,31}$/, SLOT_RE = /^(rail|side|dialog)$|^(view|menu):([a-z][a-z0-9_-]{0,23})$/;
    // the first sentence says what the figure of the report is: the Simple or the True view
    var NOTES_TRUE = 'The drawing is in the page PDF, the PNG and the Sheet view; the short reports hold the tables. It follows the well path: lengths to scale, diameters enlarged by the factor printed on it. ',
        NOTES_SIMPLE = 'The drawing is in the page PDF, the PNG and the Sheet view; the short reports hold the tables. It is not to scale across, and break marks show where depth is compressed. ';
    var NOTES_REST =
        'Depths are measured depths from the stated reference; each row starts where the rows above it end. ' +
        'A length marked \u2248 is a placeholder until the real one is entered. Pipe sizes come from the pipe table; ' +
        'tool sizes and ratings are blank until entered. Every number is a screening value \u2014 ' +
        'not a design check or a certification. Undo lasts while this page stays open.';
    var NOTES = NOTES_SIMPLE + NOTES_REST;

    // session state: nothing here is stored. raw / M = the stored text last seen and its model (frozen).
    var ST = { known: false, raw: null, M: null, sid: null, sel: [], view: 'drawing', zoom: 1, fit: true, undo: [], redo: [], pend: null, pv: false,
               msg: null, drag: null, eat: false, dlg: null, writing: 0, busyN: 0, lay: null, ctx: null, ctxM: null, w: 0, mounted: [], renders: 0, calcs: 0,
               down: false, later: false, msgLater: false,     // down: a pointer press inside the page; later / msgLater: a repaint / a message held until it ends
               kept: '', noteLater: null, armNew: null, tabSid: null, h: 0,    // a field note held during a press; the File entry (New, an example) that waits for its second press; the tab last scrolled to; the room measured
               selMode: false, probe: false, full: false, rail: null, side: false, anchor: null,      // touch select and probe modes; full screen; the library (null: open by itself where it has a column of its own); the row and checks panel where it lies over the page; where a range starts
               seen: false, quiet: false, ask: null, askNow: false, stay: false, msgAll: false, said: false,      // seen: a tab was open before (it opens again); ask: the row of a header menu that waits for its second press; stay: the side panel keeps its tab; msgAll: the message in full; said: it stands in the layer of the kit
               why: '', fresh: null, sv: null, add: {},      // the paint running; the text of an example as loaded; what the survey box and the add form hold, in ft
               hist: [], histAt: -1, marks: [], cut: null, ctx2: null, hold: null, pinch: null, chk: null, chkM: null, chkU: '', full1: null, showIgn: false, helpOn: false, figW: 0 };
    // hist: typed entries, oldest first; marks: the depths a preview would change; cut: the question "remove the bottom rows"; ctx2: the open row menu

    function _doc() { return (typeof document !== 'undefined' && document) ? document : null; }
    function $(id) { var d = _doc(); return (d && typeof d.getElementById === 'function') ? d.getElementById(id) : null; }
    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _px(v) { return String(Math.round(v * 10) / 10) + 'px'; }
    function _cnt(n) { var F = _F(); return (F && typeof F.fmt === 'function') ? F.fmt(n, 0, 0) : String(n); }      // a count, grouped as the app groups numbers
    function _plural(n, one, many) { return _cnt(n) + ' ' + (n === 1 ? one : many); }
    function _log(what, e) { try { if (typeof console !== 'undefined' && console && typeof console.error === 'function') console.error('[schematic] ' + what, e); } catch (x) { /* no console */ } }

    // ── the engines, at call time ──────────────────────────────────────────────────────────────────────────
    function _S() { var s = G.WTS_schem; return (s && s.op && s.store && typeof s.store.read === 'function' && typeof s.normalize === 'function') ? s : null; }
    function _F() { var f = G.WTS_schem_fmt; return (f && typeof f.depth === 'function' && typeof f.num === 'function') ? f : null; }
    function _L() { var l = G.WTS_schem_lib; return (l && typeof l.entry === 'function') ? l : null; }
    function _D() { var d = G.WTS_schem_draw; return (d && typeof d.svg === 'function') ? d : null; }
    function _C() { var c = G.WTS_schem_cmd; return (c && typeof c.plan === 'function') ? c : null; }
    function _ready() { return !!(_S() && _F() && _L() && _D()); }

    // ── the model: storage is the one source ───────────────────────────────────────────────────────────────
    function _ls() {
        try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; } catch (e) { /* no storage */ }
        try { return G.localStorage || null; } catch (e2) { return null; }
    }
    function _rawText() {
        var S = _S(), st = _ls();
        if (!S || !st || typeof st.getItem !== 'function') return null;
        try { var t = st.getItem(S.store.KEY); return typeof t === 'string' ? t : null; } catch (e) { return null; }
    }
    function _freeze(x) { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.keys(x).forEach(function (k) { _freeze(x[k]); }); } return x; }
    function _readStore() { var S = _S(), M = null; try { M = S ? S.store.read() : null; } catch (e) { M = null; } return M ? _freeze(M) : null; }
    // another model is about to take the place of this one: a text still being typed belonged to the old one. It is dropped here, because a browser
    // blurs a field it removes, and the commit of that blur would reach the row with the same id in the new model
    function _dropField() {
        var d = _doc(), a = d ? d.activeElement : null, r = $('wsb_root');
        if (!a || !r || a === d.body || !r.contains(a) || a.id === 'wsb_cmd' || !/^(INPUT|TEXTAREA)$/.test(a.tagName) || /^(checkbox|radio|file)$/.test(a.type || '')) return;
        try { a.value = a.defaultValue; a.blur(); } catch (e) { /* ignore */ }
    }
    function _forget() { _dropField(); ST.undo = []; ST.redo = []; ST.sel = []; ST.sid = null; ST.pend = null; ST.drag = null; ST.dlg = null; ST.msg = null; ST.marks = []; ST.cut = null; ST.ctx2 = null; ST.anchor = null; ST.known = false; ST.raw = null; ST.M = null; ST.fit = true; ST.zoom = 1; }
    function _M() {
        if (!_S()) return null;
        var raw = _rawText();
        if (ST.known && raw === ST.raw) return ST.M;
        if (ST.known) _forget();          // the stored text changed under the page: the undo steps, selection and preview belonged to the other model
        ST.M = raw === null ? null : _readStore();
        ST.raw = raw; ST.known = true;
        return ST.M;
    }
    function _hasContent(M) {
        return !!(M && ((M.strings && M.strings.length) || M.openHole || (M.perfs && M.perfs.length) || (M.plugs && M.plugs.length) || (M.forms && M.forms.length) || (M.marks && M.marks.length)));
    }
    // the ctx of every engine, from the survey of the model (WTS_schem.ctxOf): made once per stored model. Without a survey the depths are
    // measured depths and the well is drawn vertical
    function _ctx() {
        var S = _S(), M = _M();
        if (!M || !S || typeof S.ctxOf !== 'function') return { tvdAt: null, incAt: null, path: null, fluid_ppg: null };
        if (ST.ctxM !== M) { ST.ctx = S.ctxOf(M); ST.ctxM = M; }
        return ST.ctx;
    }
    // the drawing in use (plan section 17.3): true = the well along its path (WTS_schem_draw.trueView)
    function _isTrue(M) { var D = _D(); return !!(M && M.view && M.view.mode === 'true' && D && typeof D.trueView === 'function'); }
    // the diameter factor of the True view (view.exag), or null = automatic
    function _exag(M) { return (M && M.view && _fin(M.view.exag) && M.view.exag > 0) ? M.view.exag : null; }
    // the engineering checks of the stored model, made once per model and unit setting; the dismissed ones are marked
    function _checks(M) {
        var S = _S(), F = _F(), u = F ? String(F.metric()) + F.dc() : '';
        if (!M || !S || typeof S.checks !== 'function') return null;
        if (ST.chkM !== M || ST.chkU !== u) { ST.chk = S.checks(M, _ctx(), { fmt: F, ignored: true }) || []; ST.chkM = M; ST.chkU = u; }
        return ST.chk;
    }
    function _str(M, sid) { var a = (M && M.strings) || []; for (var i = 0; i < a.length; i++) if (a[i].id === sid) return a[i]; return null; }
    // the active string: the one picked (a tab, a click in the drawing), else the first inner string. Never the first casing string by
    // default: a typed "packer at 2500 m" must not land on the conductor.
    function _sid(M) {
        if (!M) return null;
        if (ST.sid && _str(M, ST.sid)) return ST.sid;
        var a = M.strings || [];
        for (var i = 0; i < a.length; i++) if (a[i].role === 'tubing') return a[i].id;
        return null;
    }
    function _isPipe(kind) { var L = _L(), e = L ? L.entry(kind) : null; return !!(e && e.pipe); }
    // ── a string inside the tubing (plan section 19): S.in names the string around it. Shown wherever it is stored; made here only while the feature is on
    function _canInject() { var S = _S(); return !!(S && S.INJECT === 1); }      // injection strings and line sizes (release 6.1), asked at call time
    function _canInner() { var S = _S(); return !!(S && S.FEATURES && S.FEATURES.velocityTemplate === true); }
    function _nested(M) { return ((M && M.strings) || []).some(function (s) { return !!s.in; }); }
    function _hosts(M) { return ((M && M.strings) || []).filter(function (s) { return s.role === 'tubing' && !s.in && s.rows.length > 0; }); }
    // the other strings of the pair: the one around it, or the ones inside it
    function _mates(M, sid) { var s = _str(M, sid); return !s ? [] : (s.in ? [s.in] : ((M && M.strings) || []).filter(function (x) { return x.in === sid; }).map(function (x) { return x.id; })); }
    // which string of the pair a press or a drop at a depth is for: the active one where it has that depth, else the other one (sid = the string under the pointer)
    function _pairSid(M, sid, md) {
        var S = _S(), a = _sid(M), m = _mates(M, a), has = function (x) { return !!S.at(M, x, md); }, hit;
        if (!m.length || (sid !== a && m.indexOf(sid) === -1)) return sid;
        if (has(a)) return a;
        if (sid !== a && has(sid)) return sid;
        hit = m.filter(has)[0];
        return hit || sid;
    }
    // the row a string inside the tubing hangs by: moving it moves the top of the string, and its end stays
    function _hangRow(M, f) { var s = f && f.type === 'row' ? _str(M, f.sid) : null; if (s && !s.in && f.i === 0 && s.role === 'tubing' && (f.obj.kind === 'hangpack' || f.obj.kind === 'hangslip')) return true;      // its tubing was removed: it still hangs by it
        var h = s && s.in && f.i === 0 && !_isPipe(f.obj.kind) ? _S().innerOf(M, s.id, null) : null; return !!h && h.hang.rowId === f.obj.id && h.hang.how !== 'wellhead'; }
    function _moveRow(M, f, md, o) {
        if (!_hangRow(M, f)) return _S().moveItem(M, f.sid, f.obj.id, md, o);
        var r = _S().op.updateString(M, f.sid, { top_ft: md }, { fmt: o.fmt, mode: 'fit' });
        return r.ok ? { ok: true, M: r.M, sel: [f.obj.id], notes: r.notes } : r;      // the row stays selected, as for every other row that is moved
    }
    // a string inside the tubing ends in a short joint and its shoe: its long run gives or takes the length, so what ends the string stays together
    function _endAt(M, sid, md) {
        return _S().op.setEnd(M, sid, md, { fmt: _F() });
    }
    function _title(M) { return (M && M.doc && M.doc.title) ? String(M.doc.title) : ''; }
    function _theme(M) { return (M && M.view && M.view.theme === 'paper') ? 'paper' : 'dark'; }
    function _cleanSel(M, ids) {
        var S = _S(), out = [];
        (Array.isArray(ids) ? ids : (ids == null ? [] : [ids])).forEach(function (id) { if (typeof id === 'string' && out.indexOf(id) === -1 && M && S && S.find(M, id)) out.push(id); });
        return out;
    }
    function _selRows(M, sid) {       // the selected rows of a string, top to bottom
        var s = sid ? _str(M, sid) : null;
        return s ? s.rows.filter(function (r) { return ST.sel.indexOf(r.id) !== -1; }).map(function (r) { return r.id; }) : [];
    }
    function _follow(M) {             // the active string follows the selection
        var S = _S(), i, f, sid;
        for (i = ST.sel.length - 1; S && i >= 0; i--) {
            f = S.find(M, ST.sel[i]);
            sid = !f ? null : (f.type === 'row' || f.type === 'string' ? f.sid : (f.type === 'line' ? f.obj.sid : null));
            if (sid) { ST.sid = sid; return; }
        }
    }

    // ── writing, undo, redo ────────────────────────────────────────────────────────────────────────────────
    // raw: put back exactly a text the key held before (undo / redo), whatever its content
    function _write(M2, reason, raw) {
        var S = _S(), w = null;
        ST.writing++;
        try { w = (M2 === null && typeof raw === 'string' && raw !== '') ? S.store.write(null, { reason: reason, raw: raw }) : S.store.write(M2, { reason: reason }); } catch (e) { w = null; } finally { ST.writing--; }
        if (!w || !w.ok) return { ok: false, error: (w && w.error) || { code: 'STORAGE', text: 'The schematic could not be saved on this device.' } };
        ST.raw = _rawText(); ST.known = true; ST.M = ST.raw === null ? null : _readStore();
        return w;
    }
    function _snap(label) { return { raw: ST.raw, sel: ST.sel.slice(), sid: ST.sid, label: String(label || '') }; }
    // after every model change made here: the modules, the editor, the report and the Quick Report snapshot
    function _changed(reason) {
        _ext('onModel', reason);
        ST.pend = null; ST.cut = null;
        // a press is in progress: the blur of a field committed while a button was being pressed. Repaint when the press ends (the
        // click, or a release outside the page), so nothing moves between mousedown and mouseup and the click reaches its button.
        if (ST.down && $('wsb_root')) { ST.later = true; return; }
        _repaint();
    }
    function _repaint() {
        ST.later = false; ST.msgLater = false;
        if ($('wsb_root')) { _clearPreview(); _paint('model'); }
        try { G.calcSchematic(); } catch (e) { _log('calc', e); }
        if ($('wsb_root')) { try { if (typeof G.WTS_snapshotNow === 'function') G.WTS_snapshotNow(); } catch (e2) { /* the snapshot is a convenience */ } }
    }
    function _release() {
        ST.down = false;
        if (ST.later) _repaint(); else if (ST.msgLater) { ST.msgLater = false; _showMsg(); }
        if (ST.noteLater) { var nl = ST.noteLater; ST.noteLater = null; _noteAt(nl.el, nl.text); }
    }
    function _held() { return ST.later || ST.msgLater; }
    function _adopt(M2, o) {
        o = o || {};
        _M();                               // settle on what the store holds now
        // a change that names no rows and leaves the strings as they are (the view, a dismissed check, the survey) keeps the selection
        var keep = !(o.sel && o.sel.length) && ST.M && M2 && ST.sel.length && JSON.stringify(M2.strings) === JSON.stringify(ST.M.strings) ? ST.sel.slice() : null;
        var had = _hasContent(ST.M), before = _snap(o.label), w = _write(M2, o.reason || 'edit');
        if (!w.ok) { _flash(w.error.text, 'error'); return false; }
        ST.undo.push(before);
        if (ST.undo.length > UNDO_MAX) ST.undo.shift();
        ST.redo = [];
        if (o.resetSid) ST.sid = null;
        if (o.resetSid || !had) { ST.fit = true; ST.zoom = 1; }      // another well, or the first thing drawn: the whole well
        ST.sel = _cleanSel(ST.M, keep || o.sel || []);
        _follow(ST.M);
        if (!ST.stay && !keep && ST.sel.length) _sideTab('row');
        ST.msg = o.msg ? _msgOf(o.msg, o.kind || 'ok', o.more) : null;
        if (ST.msg) ST.msg.undo = true;
        _changed(o.reason || 'edit');
        return true;
    }
    function _restore(e, reason) {
        var w = _write(null, reason, e.raw);          // the exact earlier text, also one this version could not read (review m9)
        if (!w.ok) { _flash(w.error.text, 'error'); return false; }
        ST.sid = e.sid; ST.sel = _cleanSel(ST.M, e.sel);
        return true;
    }
    function _step2(from, to, reason, word) {
        if (!_S()) return false;
        _M();
        if (!from.length) { _flash('Nothing to ' + reason + '.', 'info'); return false; }
        var e = from[from.length - 1], now = _snap(e.label);
        if (!_restore(e, reason)) return false;
        from.pop(); to.push(now);
        if (to.length > UNDO_MAX) to.shift();
        var lab = String(e.label || '').replace(/[.\s]+$/, '');
        ST.msg = { text: word + (lab ? ': ' + lab : '') + (/[\u2026!?]$/.test(lab) ? '' : '.'), kind: 'info', change: true };
        _changed(reason);
        return true;
    }
    function undo() { return _step2(ST.undo, ST.redo, 'undo', 'Undone'); }
    function redo() { return _step2(ST.redo, ST.undo, 'redo', 'Done again'); }

    // commit(result, label): an operation result ({ok, M, sel, notes}) or a dry run of the command box ({ok, M2, sel, lines})
    function commit(res, label) { return _commit(res, label, null, _belowTd(res)); }
    // a change that takes a string below the total depth of the well says so, in the words of the typed line (its preview has the sentence already)
    function _belowTd(res) {
        var S = _S(), F = _F(), M = _M(), M2 = res && res.ok !== false ? res.M : null, out = [], a, b;
        if (!M2 || !M || !S || !Array.isArray(M2.strings)) return '';
        try { a = S.depths(M, null).byString; b = S.depths(M2, null); } catch (e) { return ''; }
        if (!_fin(b.td)) return '';
        M2.strings.forEach(function (s) {
            var n = b.byString[s.id], o = a[s.id];
            if (s.role === 'tubing' && s.rows.length && n && n.bot > b.td + 0.005 && !(o && o.bot >= n.bot - 0.005)) out.push(s.name + ' now ends at ' + F.depth(n.bot) + ', below the total depth of the well (' + F.depth(b.td) + ').');
        });
        return out.join(' ');
    }
    // said: the message shown after the change (the command box passes its full "do" lines; the label is cut for the undo title)
    // deep: the sentence about the total depth, on the first line in the colour of a warning
    function _commit(res, label, said, deep) {
        if (!res || typeof res !== 'object' || !_S()) return false;
        var M2 = res.M || res.M2;
        if (res.ok === false || !M2) {
            var t = (res.error && res.error.text) || (Array.isArray(res.errors) && res.errors[0] && res.errors[0].text) || 'Nothing was changed.';
            _flash(t, 'error');
            return false;
        }
        if (res.page) return false;         // undo and redo are page commands: the command box runs them, nothing is committed
        var notes = Array.isArray(res.notes) ? res.notes.map(function (n) { return n && n.text; })
            : (Array.isArray(res.lines) ? res.lines.filter(function (l) { return l && l.kind === 'note'; }).map(function (l) { return l.text; }) : []);
        var lab = String(label || res.label || 'Edit'), first = (typeof said === 'string' && said) ? said : lab, text = first + (/[.!?\u2026]$/.test(first) ? '' : '.') + (deep ? ' ' + deep : '');
        // every note, one line each: the rows that moved are all named (plan v2; schem-3, 2026-12-21: was the first three, 600 characters)
        return _adopt(M2, { label: lab, sel: res.sel, reason: 'edit', msg: text, more: notes.filter(function (n) { return typeof n === 'string' && n !== ''; }), kind: deep ? 'warn' : 'ok' });
    }
    // a message: its first line (at most 600 characters) and the engine's notes, one line each; text = all of it, for state() and a field note
    function _msgOf(first, kind, more) {
        var head = String(first == null ? '' : first).slice(0, 600), lines = [head].concat(Array.isArray(more) ? more.map(String) : []);
        return { text: lines.join(' '), kind: kind || 'info', lines: lines };
    }
    function _keep(M) { return !(M && M.view && M.view.keep === false); }
    // the mode of every operation and typed command: Keep depths ('fit') unless the model's view.keep is off ('push', a plain tally)
    function _mode(M) { return _keep(M) ? 'fit' : 'push'; }
    function load(M2, reason) {
        var S = _S();
        if (!S) return false;
        if (M2 == null) {
            if (_M() === null && ST.raw === null) { _flash('There is nothing to clear.', 'info'); return false; }
            _dropField();
            return _adopt(null, { label: 'New schematic', sel: [], reason: reason || 'new', resetSid: true, msg: 'The schematic was cleared. Undo brings it back while this page stays open.', kind: 'info' });
        }
        if (typeof M2 !== 'object' || M2.v !== 1 || !Array.isArray(M2.strings)) { _flash('That is not a schematic of this app.', 'error'); return false; }
        var name = _title(M2);
        _dropField();
        return _adopt(M2, { label: 'Load ' + (name || 'a schematic'), sel: [], reason: reason || 'load', resetSid: true,
                            msg: (name ? name + ' was loaded.' : 'The schematic was loaded.') + ' Undo brings back what was here before.', kind: 'ok' });
    }
    // dropAt: the one entry for drag and drop, the library click and "move to depth" (plan D6). A row id → op.moveTo; anything else is
    // an item to add on the active string → op.placeAt. Depth in ft (canonical).
    function dropAt(item, md, o) {
        var S = _S(), F = _F(), M = _M();
        o = o || {};
        if (!S || !F) return { ok: false, error: { code: 'NO_STRING', text: 'The schematic engine is not loaded.' } };
        var id = typeof item === 'string' ? item : (item && typeof item.id === 'string' ? item.id : null), f = (id && M) ? S.find(M, id) : null, r, label;
        var mode = (o.mode === 'push' || o.mode === 'fit') ? o.mode : _mode(M);
        if (f && f.type === 'row') {
            r = _moveRow(M, f, md, { fmt: F, mode: mode });
            label = 'Move ' + f.obj.name + ' to ' + F.depth(md);
        } else {
            var sid = (typeof o.sid === 'string' && _str(M, o.sid)) ? _pairSid(M, o.sid, md) : _pairSid(M, _sid(M), md), spec = (item && typeof item === 'object') ? item : { kind: String(item) };
            if (!sid) r = { ok: false, error: { code: 'NO_STRING', text: 'There is no string to put it on yet. Start one first, for example: ' + _exStart() + '.' } };
            else {
                var s = _str(M, sid), L = _L(), e = (L && spec.kind) ? L.entry(spec.kind) : null;
                r = S.op.placeAt(M, sid, spec, md, { fmt: F, mode: mode });
                label = 'Add ' + ((e && e.name) || spec.name || 'an item') + ' at ' + F.depth(md) + ' on ' + s.name;
            }
        }
        commit(r, label);
        return r;
    }

    // ── messages and the command preview ───────────────────────────────────────────────────────────────────
    var KIND_VAR = { ok: '--green', warn: '--yellow', error: '--red', info: '--text2' };
    // the message of the page stands in the status line under the working area: one line, in full on a press. On a tab without that line it stands in the layer of the kit
    function _showMsg() {
        var el = $('wsb_msg'), st = $('wsb_status'), UIK = G.WTS_ui;
        if (!el) return;
        var m = ST.msg, off = ST.view === 'report';
        if (ST.said) { ST.said = false; if (UIK && UIK.done) UIK.done(null); }
        if (!m || !m.text) { ST.msgAll = false; el.innerHTML = ''; el.style.display = 'none'; if (st && st.classList) st.classList.remove('has-msg', 'is-open'); return; }
        var lines = (Array.isArray(m.lines) && m.lines.length) ? m.lines : [m.text];
        // the first line in the colour of its kind, then the engine's notes (the rows that moved), one line each
        var note = function (l) { return '<div class="wsb-msg-n"> ' + esc(l) + '</div>'; }, rest = lines.slice(1), few = rest.length <= 3;
        el.innerHTML = '<div class="wsb-msg-b" data-act="msgmore" title="' + esc(lines.join(' ').slice(0, 600)) + '"><div style="color:var(' + (KIND_VAR[m.kind] || KIND_VAR.info) + ')">' + esc(lines[0]) + '</div>' + (few ? rest : rest.slice(0, 2)).map(note).join('') +
            (few ? '' : '<details><summary>' + esc('and ' + _plural(rest.length - 2, 'more note', 'more notes')) + '</summary>' + rest.slice(2).map(note).join('') + '</details>') + '</div>' +
            '<button type="button" class="wsb-btn wsb-msg-a" data-act="msgmore" aria-expanded="' + ST.msgAll + '" aria-label="Show the whole message">' + (ST.msgAll ? 'Less' : 'All') + '</button>' +
            (m.run ? '<button type="button" class="wsb-btn" data-act="msgundo" aria-label="Undo this change">Undo</button>' : m.undo && ST.undo.length ? '<button type="button" class="wsb-btn" data-act="undo" aria-label="Undo this change">Undo</button>' : '') +
            '<button type="button" class="wsb-btn wsb-msg-x" data-act="msgclose" aria-label="Hide the message"></button>';
        el.style.display = '';
        if (off && UIK && UIK.done) { ST.said = true; UIK.done(lines.join(' '), m.undo && ST.undo.length ? { undo: undo } : {}); }
        if (!st || !st.classList) return;
        st.classList.add('has-msg'); st.classList[ST.msgAll ? 'add' : 'remove']('is-open');
        var b = el.querySelector('.wsb-msg-b'), a = el.querySelector('.wsb-msg-a');
        if (a) a.style.display = ST.msgAll || rest.length || (b && b.scrollWidth > b.clientWidth + 1) ? '' : 'none';
    }
    // a message of the app ("Results copied") takes the same one place (WTS_ui.done): one message at a time. On a tab without the line the kit shows it itself
    function _sayApp(text, o) {
        if (ST.view === 'report') return false;
        if (text == null) { if (ST.msg && ST.msg.app) { ST.msg = null; _showMsg(); } return true; }
        ST.msg = { text: String(text), kind: 'info', app: true, run: (o && typeof o.undo === 'function') ? o.undo : null }; ST.msgAll = false; _showMsg();
        return true;
    }
    // the page or the well is left with a line that was typed and never applied: it is said on the next page, and it stands in the line again when the same well comes
    // back in the same units
    function _well() { try { var a = G.WTS_wells && G.WTS_wells.active ? G.WTS_wells.active() : ''; return String((a && a.id) || a || ''); } catch (e) { return ''; } }
    function _leave(ev) {
        var inp = $('wsb_cmd'), t = inp ? String(inp.value == null ? '' : inp.value).trim() : '', F = _F();
        if (!$('wsb_root')) return;                      // another page is left: the text waits on
        ST.left = null;
        if (!t) return;
        ST.left = { text: t, well: _well(), metric: !!(F && F.metric()) };
        if (ev && ev.detail && Array.isArray(ev.detail.left)) ev.detail.left.push('\u201c' + (t.length > 90 ? t.slice(0, 88) + '\u2026' : t) + '\u201d');
    }
    function _lineBack() {
        var L = ST.left, inp = $('wsb_cmd'), F = _F();
        ST.left = null;
        if (L && inp && L.well === _well() && L.metric === !!(F && F.metric())) inp.value = L.text;
    }
    function _flash(text, kind) {
        ST.msg = { text: String(text == null ? '' : text).slice(0, 600), kind: kind || 'info' }; ST.msgAll = false;
        if (ST.down && $('wsb_root')) { ST.msgLater = true; return; }     // a press: shown when it ends (it would push the page down under the pointer)
        _showMsg();
    }
    function _clearPreview() { ST.pv = false; if (ST.marks.length) { ST.marks = []; _paintMarks(); } var el = $('wsb_cmd_pv'); if (el) { el.innerHTML = ''; el.style.display = 'none'; } }
    var PV_HEAD = { ok: 'Preview \u2014 press Enter again, or Apply, to make this change:', many: 'Preview \u2014 press Enter again, or Apply, to make these changes:',
                    ask: 'Please check, then press Enter again, or Apply, to confirm:', error: 'Nothing was changed:', info: '' };
    function _preview(lines, mode) {
        var el = $('wsb_cmd_pv');
        var list = (Array.isArray(lines) ? lines : []).map(function (l) { return typeof l === 'string' ? { kind: 'note', text: l } : l; })
            .filter(function (l) { return l && typeof l.text === 'string' && l.text !== ''; });
        if (!el) return;
        if (!list.length) { _clearPreview(); return; }
        var more = list.length - PV_MAX, head = PV_HEAD[mode] != null ? PV_HEAD[mode] : '';
        if (mode === 'ok' && list.filter(function (l) { return l.kind === 'do'; }).length > 1) head = PV_HEAD.many;
        el.innerHTML = (head ? '<div class="wsb-pv-h">' + esc(head) + '</div>' : '') + '<ul class="wsb-pv-l">' +
            list.slice(0, PV_MAX).map(function (l) { return '<li class="wsb-pv-' + (/^(do|note|ask|error)$/.test(l.kind) ? l.kind : 'note') + '">' + esc(l.text) + '</li>'; }).join('') +
            (more > 0 ? '<li class="wsb-pv-note">' + esc('\u2026 and ' + _plural(more, 'more line', 'more lines') + '.') + '</li>' : '') + '</ul>';
        el.style.display = '';
        ST.pv = true;
    }
    function _env(M) { var F = _F(); return { model: M, metric: !!(F && F.metric()), sid: _sid(M), sel: ST.sel.slice(), ctx: _ctx(), fmt: F, mode: _mode(M), pageCmds: ['select', 'view', 'zoom'].concat(_sheetExt() ? ['export'] : []) }; }
    // the export commands are offered while the sheet module is there and switched on (plan D12)
    function _sheetExt() { var m = _X().sheet; return (m && m.slot && typeof m.exportAs === 'function') ? m : null; }
    // run(text): a dry run on the current model, shown in the preview list and held for the second Enter. Nothing is applied.
    function run(text) {
        var C = _C(), M = _M(), t = String(text == null ? '' : text);
        if (!C || !_ready()) return { ok: false, M2: null, lines: [{ kind: 'error', text: 'The command box is not available.' }], sel: [], label: '', errors: [{ code: 'UNKNOWN_VERB', text: 'The command box is not available.', at: 0, candidates: [] }] };
        var P;
        try { P = C.plan(M, t, _env(M)); } catch (e) { _log('plan', e); P = { ok: false, M2: null, lines: [{ kind: 'error', text: 'This command could not be read.' }], sel: [], label: '', errors: [] }; }
        ST.pend = P.ok ? { text: t } : null;
        ST.msg = null; _showMsg();
        _preview(P.lines, P.ok ? (P.ask ? 'ask' : 'ok') : 'error');
        _offerCut(P, M);
        ST.marks = P.ok ? _marksOf(M, P) : [];
        _paintMarks(true);
        return P;
    }
    // what a dry run would put at a new depth: a dashed line with its depth tag on the drawing (rows that are new or move, perforations,
    // plugs, formations, reference depths, and a string whose bottom moves)
    function _marksOf(M, P) {
        var S = _S(), F = _F(), out = [], M2 = P.M2;
        if (!M2 || P.page || M2 === M) return out;
        var a = M ? S.depths(M, _ctx()).byString : {}, b = S.depths(M2, _ctx()).byString;
        // what the last command selected, and everything the entry adds (an entry of several commands selects only its last item)
        var ids = (P.sel || []).slice(), add = function (o) { if (ids.indexOf(o.id) === -1 && !(M && S.find(M, o.id))) ids.push(o.id); };
        M2.strings.forEach(function (s) { s.rows.forEach(function (r) { if (!_isPipe(r.kind)) add(r); }); });
        [M2.perfs, M2.plugs, M2.forms, M2.marks].forEach(function (l) { l.forEach(add); });
        ids.forEach(function (id) {
            var f = S.find(M2, id), g = M ? S.find(M, id) : null, o = f ? f.obj : null, d;
            if (!f) return;
            if (f.type === 'row') {
                d = b[f.sid].rows[f.i];
                if (g && g.type === 'row' && a[g.sid] && Math.abs(a[g.sid].rows[g.i].top - d.top) < 0.005 && Math.abs(a[g.sid].rows[g.i].bot - d.bot) < 0.005) return;
                if (_isPipe(o.kind)) out.push({ md: d.bot, text: o.name + ' to ' + F.depth(d.bot) }); else out.push({ md: d.top, text: o.name + ' ' + F.depth(d.top) });
            } else if (g && JSON.stringify(g.obj) === JSON.stringify(o)) return;
            else if (f.type === 'string') { if (o.rows.length) out.push({ md: b[o.id].bot, text: o.name + ' to ' + F.depth(b[o.id].bot) }); }
            else if (_fin(o.md_ft)) out.push({ md: o.md_ft, text: o.name + ' ' + F.depth(o.md_ft) });
            else if (_fin(o.top_ft)) {
                var nm = o.name || { perf: 'Perforations', plug: 'Plug', form: 'Formation' }[f.type] || '';
                out.push({ md: o.top_ft, text: nm + ' ' + F.depth(o.top_ft) });
                if (_fin(o.bot_ft) && o.bot_ft > o.top_ft) out.push({ md: o.bot_ft, text: nm + ' to ' + F.depth(o.bot_ft) });
            }
        });
        return out.length > 30 ? [] : out.sort(function (x, y) { return x.md - y.md; });      // a whole new well: the list says it, lines would only cover the drawing
    }
    // ── remove the bottom rows (plan section 17.2 (4)): a bottom that would cut through rows is refused by the engine with the rows in the
    // way; the page names them, asks once, removes exactly those rows and lands the string, as one undo step ──
    function _offerCut(P, M) {
        var c = (P && !P.ok && P.cmds && P.cmds.length === 1) ? P.cmds[0] : null, sid = _sid(M);
        ST.cut = null;
        if (c && c.op === 'stringTo' && c.args && _fin(c.args.md) && c.args.size_in == null && sid && P.errors[0] && P.errors[0].code === 'WOULD_CUT') _askCut(M, sid, c.args.md);
        else _paintAsk();
    }
    function _askCut(M, sid, md, res) {      // res: the refused result the caller will show when there is nothing to ask
        var S = _S(), r = res || S.op.setBottom(M, sid, md, { fmt: _F() }), ids = (!r.ok && r.error.code === 'WOULD_CUT' && Array.isArray(r.error.rows)) ? r.error.rows : null;
        ST.cut = (ids && ids.length) ? { sid: sid, md: md, ids: ids, raw: ST.raw } : null;
        var dry = ST.cut ? _cutDry(M, ST.cut) : null;
        if (dry && !dry.ok) { ST.cut = null; if (r.error) r.error.text = dry.error.text; }      // what is left would still not fit: nothing to ask, and this is the reason
        if (ST.cut) { ST.msg = null; _showMsg(); }                // the message of an earlier value is not about this question
        _paintAsk();
        return !!ST.cut;
    }
    // the freed length goes to the pipe above, so what ends the string stays where it is until the bottom moves: each note says a real move
    function _cutDry(M, c) {
        var S = _S(), F = _F(), a = S.op.deleteRows(M, c.sid, c.ids, { fmt: F, mode: 'fit' }), b = a.ok ? S.op.setBottom(a.M, c.sid, c.md, { fmt: F }) : a;
        return b.ok ? { ok: true, M: b.M, sel: b.sel, notes: a.notes.concat(b.notes) } : b;
    }
    function _paintAsk() {
        var el = $('wsb_ask'), c = ST.cut, M = _M(), F = _F(), s = c ? _str(M, c.sid) : null;
        if (!el) return;
        if (!s || c.raw !== ST.raw) { ST.cut = null; el.innerHTML = ''; el.style.display = 'none'; return; }
        if (c.inner) {
            var kid = _list(c.inner.map(function (id) { return _str(M, id).name; })), one = c.inner.length === 1;
            el.innerHTML = '<div class="wsb-ask-t">' + esc(kid + (one ? ' hangs' : ' hang') + ' inside ' + s.name + '. Remove ' + (one ? 'it' : 'them') + ' too?') + '</div><div class="wsb-ask-l">' + esc('Kept, ' + (one ? 'it stands' : 'they stand') + ' on ' + (one ? 'its' : 'their') + ' own until you say what ' + (one ? 'it hangs' : 'they hang') + ' in.') + '</div>' +
                '<div class="wsb-btns">' + UI.btn(one ? 'Remove both' : 'Remove them all', 'rmboth') + UI.btn('Keep ' + kid, 'rmkeep') + UI.btn('Cancel', 'cutno') + '</div>';
            el.style.display = '';
            return;
        }
        var names = [];
        s.rows.forEach(function (r, i) { if (c.ids.indexOf(r.id) !== -1) names.push(r.name + ' (row ' + (i + 1) + ')'); });
        el.innerHTML = '<div class="wsb-ask-t">' + esc('To land ' + s.name + ' at ' + F.depth(c.md) + ', ' + (names.length === 1 ? 'this row has' : 'these ' + _cnt(names.length) + ' rows have') + ' to go:') + '</div><div class="wsb-ask-l">' + esc(names.join(', ')) + '</div>' +
            '<div class="wsb-btns"><button type="button" class="wsb-btn wsb-pri" data-act="cutgo">' + esc('Remove ' + (names.length === 1 ? 'it' : 'the ' + _cnt(names.length) + ' rows') + ' and land the string') + '</button><button type="button" class="wsb-btn" data-act="cutno">Keep them</button></div>';
        el.style.display = '';
    }
    function _list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
    // remove a string; a string inside it is asked about first (plan section 19.6)
    function _rmString(sid) {
        var S = _S(), M = _M(), s = _str(M, sid), kids = s && !s.in ? _mates(M, sid) : [];
        if (!s) return;
        if (kids.length) { ST.cut = { sid: sid, inner: kids, raw: ST.raw }; ST.msg = null; _showMsg(); _paintAsk(); _scrollAsk(); try { $('wsb_ask').querySelector('button').focus({ preventScroll: true }); } catch (e) { /* a convenience */ } return; }
        commit(S.op.removeString(M, sid, { fmt: _F() }), 'Remove ' + s.name);
    }
    function _rmGo(inner) {
        var c = ST.cut, M = _M(), s = c && c.inner ? _str(M, c.sid) : null;
        ST.cut = null;
        if (!s || c.raw !== ST.raw) { _paintAsk(); return; }
        commit(_S().op.removeString(M, s.id, { inner: inner, fmt: _F() }), 'Remove ' + s.name + (inner === 'remove' ? ' and what hangs in it' : ''));
    }
    // the rows are kept: the question goes, and the field shows again where the string ends
    function _cutNo() {
        var i = $('wsb_fit') ? $('wsb_fit').querySelector('[data-k="bottom"]') : null;
        ST.cut = null; ST.landed = null; _paintAsk();
        if (i && i.value !== (i.getAttribute('value') || '')) { i.value = i.getAttribute('value') || ''; i.removeAttribute('aria-invalid'); _noteAt(i, ''); }
    }
    function _cutGo() {
        var c = ST.cut, F = _F(), M = _M(), s = c ? _str(M, c.sid) : null;
        ST.cut = null;
        if (!s || c.inner || c.raw !== ST.raw) { _paintAsk(); return false; }
        var b = _cutDry(M, c);
        if (!b.ok) { _cutNo(); _flash(b.error.text, 'error'); return false; }
        var inp = $('wsb_cmd'); if (inp) inp.value = '';
        var lab = 'Remove ' + _plural(c.ids.length, 'row', 'rows') + ' and land ' + s.name + ' at ' + F.depth(c.md);
        return commit(b, lab);
    }
    function _land(sid, text) {      // the string-bottom field: the bottom of a string at a depth
        var S = _S(), F = _F(), M = _M(), s = _str(M, sid), t = String(text == null ? '' : text).trim(), q = t === '' ? null : F.qty(t, 'length');
        if (ST.cut) { ST.cut = null; _paintAsk(); }      // a question still open was about the value before
        if (!s) return 'Pick a string first.';
        if (!q || q.cat !== 'length' || !_fin(q.v) || q.v < 0) return 'Give the depth as a number, with its unit if you like (' + (F.metric() ? 'm' : 'ft or m') + ').';
        var r = _endAt(M, sid, q.v);
        if (!r.ok && r.error.code === 'WOULD_CUT' && _askCut(M, sid, q.v, r)) return '';
        return commit(r, 'Land ' + s.name + ' at ' + F.depth(q.v)) ? '' : ((ST.msg && ST.msg.text) || 'Nothing was changed.');
    }
    // the commands the page runs itself: select, a view, the zoom. They change nothing in the model, so they act at the first Enter
    var VIEW_ALIAS = { assemblies: ['assemblies', 'shop', 'asm', 'records'], sheet: ['sheet'], tally: ['tally'], drawing: ['drawing'] };
    function _pageCmd(P) {
        var a = P.pageArg || {};
        if (P.page === 'select') { _setView('drawing'); _select(a.ids || []); if (ST.sel.length) _show(ST.sel[0]); return true; }
        if (P.page === 'export') { var sh = _sheetExt(); return !!sh && sh.exportAs(a.kind, api()) !== false; }
        if (P.page === 'zoom') {
            _setView('drawing');
            if (a.zoom === 'in') _zoomStep(1); else if (a.zoom === 'out') _zoomStep(-1); else if (a.zoom === 'fit') { ST.fit = true; _paint('zoom'); } else if (_fin(a.pct)) _zoomTo(a.pct / 100);
            return true;
        }
        var have = _views().map(function (v) { return v.name; }), want = (VIEW_ALIAS[a.view] || [a.view]).filter(function (n) { return have.indexOf(n) !== -1; })[0];
        if (!want) { _flash('The ' + String(a.view) + ' view is not available.', 'info'); return false; }
        _setView(want);
        return true;
    }
    function _remember(t) {
        t = String(t).trim();
        ST.histAt = -1;
        if (!t || ST.hist[ST.hist.length - 1] === t) return;
        ST.hist.push(t); if (ST.hist.length > HIST_MAX) ST.hist.shift();
    }
    function _recall(step) {      // up: the entry before; down: the one after, past the last one the box is empty again
        var n = ST.hist.length, inp = $('wsb_cmd'), k = ST.histAt < 0 ? (step < 0 ? n - 1 : -1) : ST.histAt + step;
        if (!inp || !n || k < 0) return false;
        ST.histAt = k >= n ? -1 : k;
        inp.value = k >= n ? '' : ST.hist[k];
        ST.pend = null; _clearPreview();
        try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) { /* no caret */ }
        return true;
    }
    function _apply(text, keepText) {        // the second Enter: planned again on the model as it is now, then committed
        var C = _C(), M = _M(), P;
        ST.pend = null;
        try { P = C.plan(M, text, _env(M)); } catch (e) { _log('plan', e); P = null; }
        if (!P || !P.ok) { _preview(P ? P.lines : [{ kind: 'error', text: 'This command could not be read.' }], 'error'); if (P) _offerCut(P, M); return false; }
        _remember(text);
        var dos = (P.lines || []).filter(function (l) { return l && l.kind === 'do' && typeof l.text === 'string' && l.text; }).map(function (l) { return l.text; });
        var said = dos.length ? dos[0].replace(/[.\s]+$/, '') + (dos.length > 1 ? ', and ' + _plural(dos.length - 1, 'more change', 'more changes') : '') + '.' : null;
        var ok = P.page === 'undo' ? undo() : (P.page === 'redo' ? redo() : (P.page ? _pageCmd(P) : _commit(P, P.label, said)));
        if (ok) { var inp = $('wsb_cmd'); if (inp && !keepText) inp.value = ''; ST.kept = inp ? inp.value : ''; _clearPreview(); }
        return ok;
    }
    function _cmdGo(now) {      // now: Ctrl / Cmd + Enter applies at once and keeps the text (a name that has to be confirmed is still asked)
        var inp = $('wsb_cmd'), text = inp ? String(inp.value == null ? '' : inp.value) : '';
        if (text.trim() === '') { _clearPreview(); ST.pend = null; _flash('Type what to add or change, for example: packer at 2500 m.', 'info'); return false; }
        if (ST.pend && ST.pend.text === text) return _apply(text);
        var P = run(text);
        if (P.ok && (now ? !P.ask : (P.page === 'select' || P.page === 'view' || P.page === 'zoom' || P.page === 'export'))) return _apply(text, now === true);
        return false;
    }
    function _cmdClear() { ST.cut = null; ST.histAt = -1; _paintAsk(); var inp = $('wsb_cmd'); if (inp) inp.value = ''; ST.pend = null; _clearPreview(); ST.msg = null; _showMsg(); }

    // ── selection, view, active string ─────────────────────────────────────────────────────────────────────
    function _select(ids, o) {
        var M = _M(), next = _cleanSel(M, ids);
        ST.sel = (o && o.add) ? _cleanSel(M, ST.sel.concat(next)) : next;
        if (!o || !o.range) ST.anchor = ST.sel.length ? ST.sel[ST.sel.length - 1] : null;
        _follow(M);
        ST.msg = null;
        _sideTab(ST.sel.length ? 'row' : 'checks');
        _paint('select');
        return ST.sel.slice();
    }
    // the tabs in the order of the work: well data, drawing, tally, sheet, assemblies (each a module), the report last
    function _views() {
        var out = [], seen = { drawing: 1, report: 1 };
        _mods().forEach(function (x) { if (x.slot === 'view' && !seen[x.name]) { seen[x.name] = 1; out.push({ name: x.name, title: String(x.m.title || x.name) }); } });
        return out.filter(function (v) { return v.name === 'well'; }).concat([{ name: 'drawing', title: 'Drawing' }], out.filter(function (v) { return v.name !== 'well'; }), [{ name: 'report', title: 'Report' }]);
    }
    var P0 = null, SP = null, SEG = {};      // the tabs of the page, the two tabs of the side panel, the switches in the bar (29-ui-kit)
    function _setView(name) {
        if (!_views().some(function (v) { return v.name === name; })) return ST.view;
        if (ST.view === name) { if (ST.dlg && !_dlgSmall(ST.dlg.key)) _close(true, true); return ST.view; }
        if (P0 && $('wsb_root')) P0.open(name); else _viewTo(name);
        return ST.view;
    }
    function _viewTo(name) {      // the tab is open: the page follows
        // a small panel (add a string) stays with what was typed in it while the drawing and the tally are looked at; a large one would cover the tab that was asked for
        if (ST.dlg && !(_dlgSmall(ST.dlg.key) && /^(?:drawing|tally)$/.test(name))) _close(true);
        ST.helpOn = false; ST.side = false; ST.sideHelp = false; ST.rail = null; ST.view = name; ST.seen = true;
        _paint('view');
        _pdfTip();
    }
    // the PDF button of the header saves the drawing sheet, on the tab Report the page report: its tooltip says which
    function _pdfTip() { var d = _doc(), b = d ? d.querySelector('#exportBtns [data-pdf]') : null; if (b && $('wsb_root')) b.title = ST.view === 'report' || !_sheetExt() ? 'Report as PDF' : 'Sheet as PDF'; }
    // the side panel: Checks until a row is picked, then Row
    function _sideTab(id) { if (SP && $('wsb_side')) SP.open(id); }
    function _setSid(id) {
        var M = _M(), s = _str(M, id);
        if (!s) return _sid(M);
        ST.sid = id;
        ST.sel = ST.sel.filter(function (x) { return x === id || s.rows.some(function (r) { return r.id === x; }); });
        ST.pend = null; _clearPreview();
        _paint('select');
        return id;
    }
    function _setTheme(t) {
        var S = _S(), M = _M();
        if (!S || (t !== 'dark' && t !== 'paper') || _theme(M) === t || !_hasContent(M)) return;
        commit(S.op.setView(M, { theme: t }), t === 'paper' ? 'Paper drawing theme' : 'Dark drawing theme');
    }
    // Simple | True: a setting of the stored model (view.mode), one undo step as the theme
    function _setMode(v) {
        var S = _S(), M = _M();
        if (!S || (v !== 'simple' && v !== 'true') || !_hasContent(M) || M.view.mode === v) return;
        commit(S.op.setView(M, { mode: v }), v === 'true' ? 'True view' : 'Simple view');
    }
    // the View menu: every setting of it is a setting of the stored model (view.<k>), one undo step
    var VIEW_SAID = { labels: 'Labels', line2: 'Second label line', shoes: 'Casing shoes', marks: 'Reference depths', rock: 'Formations', numbers: 'Row numbers', tvd: 'TVD ruler', barriers: 'Barriers', scale: 'Depth scale', planInset: 'Plan view' };
    function _setOpt(k, v) {
        var S = _S(), M = _M(), p = {};
        if (!S || !_hasContent(M) || !Object.prototype.hasOwnProperty.call(VIEW_SAID, k) || M.view[k] === v) return false;
        p[k] = v;
        return commit(S.op.setView(M, p), VIEW_SAID[k] + (v === true ? ' shown' : (v === false ? ' hidden' : ' changed')));
    }
    function _setExag(v) {
        var S = _S(), M = _M(), n = (_fin(+v) && +v > 0) ? +v : null;
        if (S && _hasContent(M) && _exag(M) !== n) commit(S.op.setView(M, { exag: n }), 'Diameter factor');
    }
    // Keep depths: a setting of the stored model (view.keep), flipped through the engine as one undo step; nothing to set it on while
    // nothing is drawn (no record is made for it, as for the theme)
    var KEEP_SAID = { on: 'Keep depths is on: a change takes its length from the nearest pipe run below, so the rows below keep their depths.',
                      off: 'Keep depths is off: a change moves the rows below it, as in a plain tally.' };
    function _setKeep() {
        var S = _S(), M = _M();
        if (!S || !_hasContent(M)) return;
        var on = !_keep(M);
        _commit(S.op.setView(M, { keep: on }), on ? 'Keep depths on' : 'Keep depths off', on ? KEEP_SAID.on : KEEP_SAID.off);
    }
    // what a schematic holds apart from how it is shown
    function _work(M) { var c = Object.assign({}, M); delete c.view; delete c.rev; delete c.ts; return JSON.stringify(c); }
    function _loadSample(key) {
        var L = _L(), s = (L && L.SAMPLES && typeof key === 'string' && Object.prototype.hasOwnProperty.call(L.SAMPLES, key)) ? L.SAMPLES[key] : null, M2 = null;
        try { M2 = s ? s.build() : null; } catch (e) { _log('sample', e); M2 = null; }
        if (!M2) { _flash('The example could not be built (the pipe table is not loaded).', 'error'); return false; }
        // the issued revisions and the assembly records of this well are not part of an example: they stay
        var M = _M();
        if (M && ((M.revs || []).length || (M.asm || []).length)) { M2.revs = _S().clone(M.revs || []); M2.asm = _S().clone(M.asm || []); M2.asmNext = Math.max(M.asmNext || 1, M2.asmNext || 1); }
        if (!load(M2, 'sample')) return false;
        ST.fresh = _work(ST.M);
        return true;
    }

    // ── the extension host ─────────────────────────────────────────────────────────────────────────────────
    // merged, never replaced; read at call time, so a module that loads before or after this file is found when the page renders
    var X0 = G.WTS_schem_ext = G.WTS_schem_ext || {};
    function _X() { var x = G.WTS_schem_ext; return (x && typeof x === 'object') ? x : X0; }
    function _mods() {
        var out = [], X = _X();
        Object.keys(X).forEach(function (k) {
            var m = X[k];
            if (!KEY_RE.test(k) || !m || typeof m !== 'object') return;
            var mt = SLOT_RE.exec(typeof m.slot === 'string' ? m.slot : '');
            if (!mt) return;                                             // a slot that is none of the five is ignored
            out.push({ key: k, m: m, slot: mt[1] || mt[2], name: mt[3] || null, order: _fin(+m.order) ? +m.order : 100 });
        });
        return out.sort(function (a, b) { return (a.order - b.order) || (a.key < b.key ? -1 : (a.key > b.key ? 1 : 0)); });
    }
    function _ext(hook, a) {
        _mods().forEach(function (x) {
            if (typeof x.m[hook] !== 'function') return;
            try { x.m[hook](api(), a); } catch (e) { _log('module "' + x.key + '" ' + hook, e); }
        });
    }
    // Fill a box again without replacing what stays. When the new markup has the same elements (tags and nesting) as what is shown,
    // only texts, attributes and the values of fields without the focus are updated: a field being left with Tab, or a button pressed
    // right after an edit (the edit commits on blur, which repaints the page between mousedown and click), keeps its node and so its
    // focus or its click. Anything else is replaced.
    // An element that holds text only is a leaf: it has the same shape whatever its text (an empty note and a filled one), and its
    // text is patched as a whole. data-wsb-key names what a block stands for (the row a panel edits): a block whose key changed is
    // replaced, never patched, so a field with the focus can never outlive the thing it edits.
    // Under [data-wsb-form] (a form that stores nothing before its button) a field keeps what was typed in it through every repaint; on a
    // unit or number-format change the module writes the typed value again in the new unit (_addRender, _svRender).
    function _leaf(n) { var c = n.childNodes || []; for (var i = 0; i < c.length; i++) if (c[i].nodeType === 1) return false; return true; }
    function _sameShape(a, b) {
        var x = a.childNodes || [], y = b.childNodes || [];
        if (x.length !== y.length) return false;
        for (var i = 0; i < x.length; i++) {
            var p = x[i], q = y[i];
            if (p.nodeType !== q.nodeType) return false;
            if (p.nodeType !== 1) continue;
            if (p.tagName !== q.tagName || p.getAttribute('type') !== q.getAttribute('type') || p.getAttribute('data-wsb-key') !== q.getAttribute('data-wsb-key')) return false;
            if (!(_leaf(p) && _leaf(q)) && !_sameShape(p, q)) return false;
        }
        return true;
    }
    function _patch(a, b, act) {
        var x = a.childNodes || [], y = b.childNodes || [];
        for (var i = 0; i < x.length; i++) {
            var p = x[i], q = y[i];
            if (p.nodeType !== 1) { if (p.nodeValue !== q.nodeValue) p.nodeValue = q.nodeValue; continue; }
            var want = {}, was = p.tagName === 'INPUT' ? p.getAttribute('value') : null;
            var draft = p.tagName === 'INPUT' && p.value !== (was == null ? '' : was) && typeof p.closest === 'function' && !!p.closest('[data-wsb-form]');      // typed in a form and not used yet
            Array.prototype.slice.call(q.attributes || []).forEach(function (at) { want[at.name] = 1; if (p.getAttribute(at.name) !== at.value) p.setAttribute(at.name, at.value); });
            Array.prototype.slice.call(p.attributes || []).forEach(function (at) { if (!want[at.name]) p.removeAttribute(at.name); });
            if (p.tagName === 'INPUT' && p !== act) {
                var ty = String(p.getAttribute('type') || 'text').toLowerCase();
                if (ty === 'checkbox' || ty === 'radio') p.checked = q.hasAttribute('checked');
                else { var v = q.getAttribute('value'); v = v == null ? '' : v; if (p.value !== v && !draft) p.value = v; }
            }
            if (_leaf(p) && _leaf(q)) { if (p.textContent !== q.textContent) p.textContent = q.textContent; }
            else _patch(p, q, act);
        }
    }
    function _morph(el, h) {
        var d = _doc(), tmp = null;
        if (!el) return;
        if (d && typeof d.createElement === 'function' && el.firstChild) { tmp = d.createElement('div'); tmp.innerHTML = h; }
        if (tmp && _sameShape(el, tmp)) _patch(el, tmp, ST.why === 'units' ? null : d.activeElement);      // units: the label changes, so the field with the focus is written again too
        else el.innerHTML = h;
    }
    function _fill(x, el, arg, keep) {
        var h = '';
        try { h = typeof x.m.html === 'function' ? x.m.html(api(), arg) : ''; } catch (e) { _log('module "' + x.key + '" html', e); h = ''; }
        h = (typeof h === 'string') ? h : '';
        if (keep) _morph(el, h); else el.innerHTML = h;
    }
    function _bind(x, el, arg) { if (typeof x.m.bind !== 'function') return; try { x.m.bind(el, api(), arg); } catch (e) { _log('module "' + x.key + '" bind', e); } }
    function _box(x, withTitle) {
        var title = String(x.m.title || '');
        return '<section class="wsb-ext" data-wsb-ext="' + x.key + '"' + (title ? ' aria-label="' + esc(title) + '"' : '') + '>' +
            (withTitle && title ? '<div class="wsb-ext-t">' + esc(title) + '</div>' : '') + '<div class="wsb-ext-b"></div></section>';
    }
    // a module in the slot menu:row is a toolbar menu as any other, and it also fills the menu of a row (right click, long press, the row's handle)
    function _isCtx(x) { return x.slot === 'menu' && x.name === 'row'; }
    var ADD_ITEMS = [['tubing', 'Tubing string'], ['inner', 'String inside the tubing'], ['long', 'Second tubing string, side by side'], ['work', 'Work or test string'], ['casing', 'Casing string'], ['liner', 'Liner'], ['tieback', 'Tie-back'], ['openhole', 'Open hole']];
    // a menu of the bar for the modules of a slot menu:<name> that are not the page's own: button and panel of the kit; a press on an entry closes it first
    function _menuHtml(name, title, inner) {
        return '<span class="wts-m" data-wsb-menu="' + name + '" data-wsb-for="drawing" data-wsb-more=""><button type="button" class="wts-b">' + esc(title) + ' \u25be</button><div class="wts-p wts-p--l">' + inner + '</div></span>';
    }
    function _menu(btn, o) { var UIK = G.WTS_ui, p = btn && btn.nextElementSibling; if (btn && p && UIK && typeof UIK.menu === 'function') UIK.menu(btn, p, o); }
    var NEW_ASK = 'Press again to clear the schematic (Undo brings it back)', SAMPLE_ASK = 'Press again to replace this schematic (Undo brings it back)';
    // a button that takes the schematic away asks for a second press; true = asked just now, nothing is done yet
    function _arm(b, text) {
        if (ST.armNew && ST.armNew.b === b) { _disarmNew(); return false; }
        _disarmNew();
        ST.armNew = { b: b, was: b.textContent }; b.textContent = text;
        return true;
    }
    function _disarmNew() { var A = ST.armNew || null; ST.armNew = null; if (A && A.b) A.b.textContent = A.was; }
    // the same question on a row of a header menu: the first press writes it into the row and keeps the menu open. The rows are made new at every opening, so a
    // question nobody answered is gone the next time
    function _askRow(key, label, text, need, run) {
        if (ST.ask === key) return { label: text, run: function () { ST.ask = null; run(); } };
        return need ? { label: label, stay: true, run: function () { ST.ask = key; ST.askNow = true; } } : { label: label, run: run };
    }
    // the entries of the modules in the slot menu:file. where 'file' (Save menu) or 'export' (PDF menu); a module without rows() has its buttons read (Save menu)
    function _modRows(where) {
        var out = [];
        _mods().forEach(function (x) {
            if (x.slot !== 'menu' || x.name !== 'file') return;
            try {
                if (typeof x.m.rows === 'function') { out = out.concat(x.m.rows(api(), where, _askRow) || []); return; }
                var d = _doc(), t = where === 'file' && d ? d.createElement('div') : null;
                if (!t) return;
                t.innerHTML = typeof x.m.html === 'function' ? String(x.m.html(api()) || '') : '';
                Array.prototype.slice.call(t.querySelectorAll('button[data-act]')).forEach(function (b) { out.push({ label: b.textContent, id: b.getAttribute('data-act'), run: function () { if (typeof x.m.act === 'function') x.m.act(b.getAttribute('data-act'), b, api()); } }); });
            } catch (e) { _log('module "' + x.key + '" rows', e); }
        });
        return out;
    }
    function _ownWork() { return _hasContent(_M()) && _work(_M()) !== ST.fresh; }      // an example as it was loaded holds no work: the next one replaces it at once
    // the rows of this page in the menus of the header (docs/UI-PLAN.md 3.2, 4.0)
    function _fileRows() {
        if (ST.askNow) ST.askNow = false; else ST.ask = null;
        return [{ head: 'This schematic' }, _askRow('new', 'New schematic', NEW_ASK, _hasContent(_M()), function () { _setView('drawing'); load(null, 'new'); }),
            { label: 'Start\u2026', hint: 'casing, string, words, examples', run: function () { _setView('drawing'); if (_dlg('start')) _open('start', { path: '' }); } }].concat(_modRows('file'));
    }
    function _firstRows() { var X = _sheetExt(); return X ? [{ label: 'Sheet as PDF', hint: '.pdf', why: _hasContent(_M()) ? null : 'Nothing is drawn yet', run: function () { X.exportAs('pdf', api()); } }] : []; }
    function _exportRows() { return [{ head: 'This drawing' }].concat(_modRows('export'), [{ label: 'Page report as PDF', hint: '.pdf', run: _pageReport }]); }
    function _pageReport() {      // the report of the page, past the page's own PDF
        var E = G.WTS_pageExport, own = E ? E.schematic : null;
        if (typeof G.exportPagePDF !== 'function') return;
        try { if (E) delete E.schematic; G.exportPagePDF(); } finally { if (E && own) E.schematic = own; }
    }
    function _mount(root) {
        var mods = _mods(), rail = '', side = '', view = {}, menu = {}, menuTitle = {}, UIK = G.WTS_ui, PN = G.WTS_panes;
        ST.mounted = [];
        mods.forEach(function (x) {
            if (x.slot === 'rail') rail += _box(x, true);
            else if (x.slot === 'side') side += _box(x, true).replace('<section', '<section data-wts-sub="' + (x.key === 'row' ? 'row' : (/^(checks|steps)$/.test(x.key) ? 'checks' : 'row checks')) + '"');
            else if (x.slot === 'view') view[x.name] = (view[x.name] || '') + _box(x, false);
            else if (x.slot === 'menu') { menu[x.name] = (menu[x.name] || '') + _box(x, false); if (!menuTitle[x.name]) menuTitle[x.name] = String(x.m.title || x.name); }
        });
        var eRail = $('wsb_rail'), eSide = $('wsb_side'), eViews = $('wsb_views'), eMenus = $('wsb_tb_menus'), eTabs = $('wsb_tb_views');
        if (eTabs) eTabs.innerHTML = _views().map(function (v) { return '<button type="button" id="wsb_vt_' + v.name + '" class="wts-tab" data-act="view" data-v="' + v.name + '"><span class="wts-tab-l">' + esc(v.title) + '</span></button>'; }).join('');
        if (eRail) eRail.innerHTML = rail ? '<button type="button" class="wsb-ovx" data-act="rail" aria-label="Close the equipment list" title="Close">\u00d7</button>' + rail : '';
        if (eSide) eSide.innerHTML = side ? '<button type="button" class="wsb-ovx" data-act="side" aria-label="Close the panel" title="Close">\u00d7</button>' + side : '';
        if (eViews) eViews.innerHTML = Object.keys(view).map(function (n) { return '<div class="wsb-view" data-wsb-view="' + n + '" data-wts-pane="' + n + '" data-help="' + n + '" style="display:none">' + view[n] + '</div>'; }).join('');
        // the menu "Well" is the tab Well data, the menu "Row" the button with the dots in the row panel and the right press on a row, "File" stands in the header
        if (eMenus) eMenus.innerHTML = Object.keys(menu).filter(function (n) { return !/^(?:file|view|add|well|row)$/.test(n); }).map(function (n) { return _menuHtml(n, menuTitle[n], menu[n]); }).join('');
        if ($('wsb_vx')) $('wsb_vx').innerHTML = menu.view || '';
        if ($('wsb_addp')) $('wsb_addp').innerHTML = ADD_ITEMS.map(function (a) { return '<button type="button" class="wts-row" data-act="addstr" data-v="' + a[0] + '"' + (a[0] === 'inner' ? ' id="wsb_addin"' : '') + '>' + esc(a[1]) + '</button>'; }).join('') + '<hr class="wts-sep">' +
            '<button type="button" class="wts-row" data-act="chstr" id="wsb_chstr" aria-label="Change the string" style="display:none">Change the string\u2026</button>' +
            '<button type="button" class="wts-row" data-act="rmstr" id="wsb_rmstr" aria-label="Remove the string" style="display:none">Remove the string</button>' + (menu.add || '');
        mods.forEach(function (x) {
            if (x.slot === 'dialog') return;
            var sec = root.querySelector('[data-wsb-ext="' + x.key + '"]'), el = sec ? sec.querySelector('.wsb-ext-b') : null;
            if (!el) return;
            _fill(x, el, undefined); _bind(x, el, undefined);
            ST.mounted.push({ key: x.key, m: x.m, slot: x.slot, name: x.name, el: el, arg: undefined });
        });
        // ── the controls of the kit ──
        P0 = null; SP = null; SEG = {};
        if (UIK && typeof UIK.menu === 'function') {
            _menu($('wsb_vb'), { group: true });
            _menu($('wsb_addb'), { pick: '.wts-row' });
            _menu($('wsb_strb'), { rows: function () { var M = _M(), sid = _sid(M); return ((M && M.strings) || []).map(function (s) { return { label: s.name, checked: s.id === sid, view: true, run: function () { _setSid(s.id); } }; }); } });
            _menu($('wsb_ub'), { rows: _unitRows });
            _menu($('wsb_pkb'), { group: true, pick: '.wsb-lk' });
            _menu($('wsb_takeb'), { rows: function () { return G.WTS_takeFrom ? G.WTS_takeFrom.menu('schematic') : []; } });
            _menu($('wsb_sendb'), { rows: _sendRows });
            _menu($('wsb_moreb'), { rows: _moreRows });
            _menu($('wsb_mw'), { rows: function () { return ADD_ITEMS.filter(function (a) { return a[0] !== 'inner' || _canInner(); }).map(function (a) { return { label: a[1], why: a[0] === 'inner' && !_hosts(_M()).length ? 'add the tubing first' : null, run: function () { _open('addstring', a[0]); } }; }); } });
            _menu($('wsb_cb'), { rows: function () { var T = _X().tally; return T && typeof T.columns === 'function' ? T.columns(api()) : []; } });
            Array.prototype.slice.call(eMenus ? eMenus.querySelectorAll('.wts-b') : []).forEach(function (b) { _menu(b, { pick: '[data-act]' }); });
            _segs();
        }
        if (typeof PN === 'function' && eTabs) {
            ST.quiet = true;
            P0 = PN(root, { key: 'schematic', panel: $('wsb_body'), label: 'Schematic views', start: 'drawing', first: ST.seen ? ST.view : null,
                tabs: _views().map(function (v) { return { id: v.name, label: v.title, help: v.name, el: $('wsb_vt_' + v.name) }; }), onOpen: function (id) { if (ST.quiet) ST.view = id; else _viewTo(id); } });
            if (eSide && side) SP = PN(eSide, { key: 'schematic_side', sub: true, attr: 'data-wts-sub', host: eSide, remember: false, start: ST.sel.length ? 'row' : 'checks', label: 'Row and checks',
                tabs: [{ id: 'row', label: 'Row', help: 'row' }, { id: 'checks', label: 'Checks', help: 'checks' }] });
            ST.quiet = false; ST.seen = true;
        }
    }
    // the switches of the bar: which drawing (Drawing), how large the sheet is shown (Sheet)
    function _segs() {
        var d = _doc(), UIK = G.WTS_ui, put = function (at, act, view, o) {
            var tmp = d.createElement('div'), e = $(at), s; if (!e || !e.parentNode) return null;
            s = UIK.seg(tmp, o); s.el.setAttribute('data-wsb-for', view); s.el.setAttribute('data-wsb-more', ''); s.el.setAttribute('data-help', view === 'sheet' ? 'sheet' : 'views'); s.el.id = at;
            Array.prototype.slice.call(s.el.querySelectorAll('[role="radio"]')).forEach(function (b) { b.setAttribute('data-act', act); if (view === 'sheet') b.setAttribute('data-wsb-to', 'sheet'); });
            e.parentNode.replaceChild(s.el, e); return s; };
        SEG.mode = put('wsb_sg_mode', 'mode', 'drawing', { label: 'Drawing', short: true, value: 'simple', items: [{ id: 'simple', label: 'Simple', title: 'The schematic: long pipe intervals are shortened' }, { id: 'true', label: 'True', title: 'The well along its real path, lengths to scale' }],
            onPick: function (v) { if (_hasContent(_M())) _setMode(v); } });
        var X = _X().sheet;
        SEG.zoom = X && X.zooms ? put('wsb_sg_zoom', 'sh-zoom', 'sheet', { label: 'Size of the sheet', short: true, value: X.zooms()[0].id, items: X.zooms(), onPick: function (v) { X.zoom(v, api()); _syncBar(_M()); } }) : null;
    }
    // the unit beside the bottom of the string: another unit writes the depth of now in it, ready to be typed over. The field reads feet and metres in both unit systems
    function _unitRows() {
        var F = _F(), M = _M(), sid = _sid(M), s = sid ? _str(M, sid) : null, b = s && s.rows.length ? _S().depths(M, _ctx()).byString[sid].bot : null, inp = $('wsb_fit') ? $('wsb_fit').querySelector('[data-k="bottom"]') : null;
        return [['ft', 1], ['m', 0.3048]].map(function (u) {
            var own = (F.metric() ? 'm' : 'ft') === u[0], t = _fin(b) ? F.cellText(Math.round(b * u[1] * 100) / 100, 'none') : '';
            return { label: u[0] === 'ft' ? 'Feet' : 'Metres', hint: t ? t + ' ' + u[0] : '', checked: own, view: true, run: function () { if (!inp) return; inp.value = own ? inp.getAttribute('value') || '' : t + ' ' + u[0]; ST.other = { t: inp.value, was: inp.getAttribute('value') || '' }; ST.landed = null; try { inp.focus(); inp.setSelectionRange(0, t.length); } catch (e) { /* a convenience */ } } };
        });
    }
    function _sendRows() {
        var M = _M(), has = !!(M && (M.strings || []).length);
        return [{ label: 'Nodal Analysis', hint: 'strings, survey, grades, packer', why: has ? null : 'Nothing is drawn yet', run: function () { _open('well', { sec: 'wp' }); } }];
    }
    function _moreRows() {
        var M = _M(), has = _hasContent(M), F = _F(), v = ST.view, T = _X().tally, many = v === 'tally' && T && T.test && T.test.state ? !!T.test.state.many : ST.selMode, f = _form(), s = has ? _sum(M) : null, out = [];
        out.push({ label: 'Select several', checked: many, view: true, why: v === 'drawing' || v === 'tally' ? null : 'on Drawing and Tally', run: function () { if (v === 'tally' && T && typeof T.many === 'function') T.many(api()); else _selMode(); } });
        out.push({ label: 'Probe', hint: 'read a depth', checked: ST.probe, view: true, why: v === 'drawing' ? null : 'on Drawing', run: _probeMode });
        out.push({ label: 'What can be typed', checked: ST.helpOn, view: true, why: _hasLine(v) ? null : 'where the typed line stands', run: function () { ST.helpOn = !ST.helpOn; _paintHelp(); } });
        // a phone: the bar has no room for the size of the sheet, and Keep depths would stand on a line of its own where no string is picked
        if (f === 's' && (v === 'well' || v === 'sheet')) out.push({ label: 'Keep depths', hint: 'the string stays on depth', checked: _keep(M), view: true, why: has ? null : 'nothing is drawn yet', run: _setKeep });
        if (f === 's' && v === 'sheet' && SEG.zoom) { out.push({ head: 'Size of the sheet' }); _X().sheet.zooms().forEach(function (z) { out.push({ label: z.label, checked: _X().sheet.zoom() === z.id, view: true, run: function () { _X().sheet.zoom(z.id, api()); _syncBar(_M()); } }); }); }
        if (v === 'tally' && _mods().some(function (x) { return x.slot === 'rail'; })) out.push({ label: 'Add equipment', hint: 'the list at the left', checked: _railIs(M), view: true, run: function () { _railOn(!_railIs(_M())); } });
        if (has && (f === 'm' || f === 's')) [['Total depth', F.depth(s.td)], ['Deepest shoe', F.depth(s.deepestShoe)], ['Depth reference', _refText(M, F)]].forEach(function (x, i) { if (!i) out.push({ head: 'This well' }); out.push({ label: x[0], hint: x[1], view: true, run: function () { _setView('report'); } }); });
        return out;
    }
    function _hasLine(v) { return /^(?:well|drawing|tally|sheet)$/.test(v); }
    function _hasFacts(v) { return /^(?:well|drawing|tally)$/.test(v); }
    function _refText(M, F) { return M.ref.datum + (_fin(M.ref.elev_ft) ? ' ' + F.len(M.ref.elev_ft) : ''); }
    function _extRender(why) {
        ST.mounted.forEach(function (x) {
            if (x.slot === 'view' && x.name !== ST.view) return;          // a hidden view is painted when it is shown
            try {
                if (typeof x.m.render === 'function') x.m.render(api(), why, x.arg);
                else if (why !== 'mount') _fill(x, x.el, x.arg, true);
            } catch (e) { _log('module "' + x.key + '" render', e); }
        });
    }
    // a small panel lies over the left side of the working area, so the drawing stays in sight; every other one takes the working area while it is open
    function _dlgSmall(key) { var m = _X()[key]; return !!m && (m.small === true || key === 'addstring' || key === 'asmsave'); }
    function _open(key, arg) {
        var m = (typeof key === 'string' && KEY_RE.test(key)) ? _X()[key] : null, box = $('wsb_dlg'), d = _doc(), tab;
        if (!m || m.slot !== 'dialog' || !box) return false;
        // a panel that has a tab of its own opens as that tab ("well": the tab Well data at the section asked for)
        tab = _mods().filter(function (x) { return x.slot === 'view' && x.name === key && typeof x.m.openAt === 'function'; })[0];
        if (tab) { _close(true); _setView(key); try { tab.m.openAt(api(), arg); } catch (e) { _log('module "' + tab.key + '" openAt', e); } return true; }
        if (!_hasLine(ST.view)) _setView('drawing');
        _close(true);
        var x = { key: key, m: m, slot: 'dialog', name: null, arg: arg }, title = String((typeof m.titleOf === 'function' && m.titleOf(api(), arg)) || m.title || '');
        box.innerHTML = '<section class="wsb-ext" data-wsb-ext="' + key + '" data-help="' + _dlgHelp(key, arg) + '"><div class="wsb-dlg-h"><div class="wsb-ext-t">' + esc(title) + '</div>' +
            '<button type="button" class="wsb-btn" data-act="dlgclose" aria-label="Close ' + esc(title || 'the panel') + '">Close</button></div><div class="wsb-ext-b"></div></section>';
        box.setAttribute('aria-label', title || 'Panel');
        box.style.display = '';
        x.el = box.querySelector('.wsb-ext-b'); ST.sv = null; ST.add = {};
        ST.sideHelp = false;
        ST.dlg = { key: key, arg: arg, back: (d && d.activeElement && d.activeElement !== d.body) ? d.activeElement : null };
        _fill(x, x.el, arg); _bind(x, x.el, arg);
        ST.mounted.push(x);
        _syncToolbar(_M()); _frame(); box.scrollTop = 0;
        try { if (typeof m.render === 'function') m.render(api(), 'open', arg); } catch (e) { _log('module "' + key + '" render', e); }
        var first = x.el ? x.el.querySelector('input, select, textarea') : null;
        if (first) box.removeAttribute('data-help'); else box.setAttribute('data-help', _dlgHelp(key, arg));      // without a field the box itself has the focus
        _tellHelp(first || box);
        try { (first || box).focus({ preventScroll: true }); } catch (e2) { /* focus is a convenience */ }
        return true;
    }
    // the form was opened by a press somewhere else, and the help goes by the last press: once that press is over, the field that has the focus is named again
    function _tellHelp(el) {
        var d = _doc(), h = $('help_dock');
        if (!h || h.hidden || typeof G.requestAnimationFrame !== 'function' || typeof G.Event !== 'function') return;
        G.requestAnimationFrame(function () { if (d.activeElement === el && el.isConnected !== false) el.dispatchEvent(new G.Event('focusin', { bubbles: true })); });
    }
    // redraw: nothing is painted after this call, and the drawing was covered
    function _close(quiet, redraw) {
        var box = $('wsb_dlg'), dlg = ST.dlg;
        ST.dlg = null;
        ST.mounted = ST.mounted.filter(function (x) { return x.slot !== 'dialog'; });
        if (box) { box.innerHTML = ''; box.style.display = 'none'; }
        if (dlg && $('wsb_root')) { _syncToolbar(_M()); _frame(); if (!_dlgSmall(dlg.key) && (redraw || !quiet)) _paint('zoom'); }
        if (dlg && !quiet && dlg.back && dlg.back.isConnected !== false && typeof dlg.back.focus === 'function') { try { dlg.back.focus(); } catch (e) { /* ignore */ } }
        return !!dlg;
    }

    // ── small builders the modules share (api.ui) ──────────────────────────────────────────────────────────
    var UI = {
        esc: esc,
        // btn(label, act, {v, pri, aria, title, disabled, cls})
        btn: function (label, act, o) {
            o = o || {};
            return '<button type="button" class="wsb-btn' + (o.pri ? ' wsb-pri' : '') + (o.cls ? ' ' + esc(o.cls) : '') + '" data-act="' + esc(act) + '"' + (o.v != null ? ' data-v="' + esc(o.v) + '"' : '') +
                (o.aria ? ' aria-label="' + esc(o.aria) + '"' : '') + (o.title ? ' title="' + esc(o.title) + '"' : '') + (o.disabled ? ' aria-disabled="true"' : '') + '>' + esc(label) + '</button>';
        },
        // field(label, text, {k, type:'text'|'num'|'size'|'depth', maxlength, placeholder, note}) — an untagged text cell: the caller converts on change.
        // note: a line under the field; pass '' (not null) to keep an empty line in place, so a repaint can update it without replacing the field
        field: function (label, value, o) {
            o = o || {};
            return '<label class="wsb-f"><span class="wsb-f-l">' + esc(label) + '</span><input type="text" class="wsb-in"' + (o.k ? ' data-k="' + esc(o.k) + '"' : '') + (o.type === 'num' ? ' inputmode="decimal"' : '') +
                ' data-no-decimal-comma autocomplete="off" spellcheck="false" autocapitalize="off" maxlength="' + (_fin(+o.maxlength) && +o.maxlength > 0 ? Math.floor(+o.maxlength) : 80) + '" aria-label="' + esc(o.aria || label) + '"' +
                (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + ' value="' + esc(value == null ? '' : value) + '">' + (o.note != null ? '<span class="wsb-f-n">' + esc(o.note) + '</span>' : '') + '</label>';
        },
        // table(head, rows, {cls, id}) — rows: arrays of cells, or {cells, cls, attr:{name: value}}; a cell is text or {html}, {num:true} right-aligns
        table: function (head, rows, o) {
            o = o || {};
            var cell = function (c) {
                if (c && typeof c === 'object') return '<td' + (c.num ? ' class="wsb-n"' : '') + (c.span ? ' colspan="' + Math.floor(+c.span) + '"' : '') + '>' + (c.html != null ? String(c.html) : esc(c.text)) + '</td>';
                return '<td>' + esc(c) + '</td>';
            };
            return '<div class="wsb-tw" data-no-stack><table class="dtable' + (o.cls ? ' ' + esc(o.cls) : '') + '"' + (o.id ? ' id="' + esc(o.id) + '"' : '') + '><thead><tr>' +
                // a heading stands over its column: to the right where the cells are numbers
                (head || []).map(function (h, i) { var c = (rows || []).map(function (r) { return (Array.isArray(r) ? r : (r && r.cells) || [])[i]; }).filter(function (x) { return x && typeof x === 'object'; }); return '<th' + (c.length && c.every(function (x) { return x.num; }) ? ' class="wsb-n"' : '') + '>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
                (rows || []).map(function (r) {
                    var cells = Array.isArray(r) ? r : ((r && r.cells) || []), at = '';
                    if (r && !Array.isArray(r) && r.attr) Object.keys(r.attr).forEach(function (k) { if (/^[a-z][a-z0-9-]*$/.test(k)) at += ' ' + k + '="' + esc(r.attr[k]) + '"'; });
                    return '<tr' + (r && !Array.isArray(r) && r.cls ? ' class="' + esc(r.cls) + '"' : '') + at + '>' + cells.map(cell).join('') + '</tr>';
                }).join('') + '</tbody></table></div>';
        }
    };
    var API = null;
    function api() {
        if (!API) {
            API = {
                M: function () { return _M(); }, ctx: function () { return _ctx(); }, fmt: null, lib: null,
                sid: function () { return _sid(_M()); }, setSid: function (id) { return _setSid(id); },
                sel: function () { _M(); return ST.sel.slice(); }, select: function (ids, o) { return _select(ids, o); },
                view: function () { return ST.view; }, setView: function (name) { return _setView(name); },
                commit: function (res, label) { return commit(res, label); },
                preview: function (lines) { ST.pend = null; _preview(lines, 'info'); }, clearPreview: function () { ST.pend = null; _clearPreview(); },
                run: function (text) { return run(text); },
                flash: function (text, kind) { _flash(text, kind); },
                open: function (key, arg) { return _open(key, arg); }, close: function () { return _close(false); },
                // the depth under a pointer (client px) on the drawing as painted, and the string there: {sid, md} | null outside the
                // drawing (sid = the inner string under the pointer, else the active one). With dropAt a library rail can drag an item
                // onto the drawing (plan D6; fixture D-n).
                mdAt: function (clientX, clientY) { return _mdAt(clientX, clientY); },
                dropAt: function (item, md, o) { return dropAt(item, md, o); },
                // added by the shell lane (P1); the names above are the frozen ones
                mode: function () { return _mode(_M()); },                    // 'fit' | 'push': the mode for an operation of a module
                checks: function () { return (_checks(_M()) || []).slice(); },   // the checks as listed, the dismissed ones marked ignored
                reveal: function (id) { return _reveal(id); },                // scroll the drawing box to an item
                // an entry of the File menu that replaces what is drawn: true = the question was asked just now (the button shows it), nothing is done yet; an untouched example asks nothing
                asLoaded: function () { ST.fresh = _work(ST.M); },      // what is drawn now is an example, untouched: the next one may take its place without a question
                askOver: function (b, only) { return only === true ? _ownWork() : (!!b && _ownWork() && _arm(b, SAMPLE_ASK)); },      // only: just tell whether it has to be asked
                openRow: function (id) { return _openRow(id); },              // select a row and put the focus in the row panel
                rail: function (on) { return _railOn(on !== false); },        // open or close the library (it is there by itself where it has a column of its own)
                fill: function (text) { return _fillCmd(text); },             // put a text in the command box (nothing is run)
                // a drag that starts outside the drawing (the library): over(clientX, clientY, name) shows the line where it would land and
                // returns {sid, md} | null; end() takes the line away. Drop with dropAt(item, md). done(): a finger drag of a module ended — no click follows it, so the held repaint runs now
                drag: { over: function (x, y, name) { return _dragOver(x, y, name); }, end: function () { _ghostOff(); }, done: function () { _release(); },
                    on: function (sid, md) { return _pairSid(_M(), sid, md); } },      // the string a drop at this depth lands on (the tubing or the string inside it: the active one first)
                busy: function (fn) {
                    var done = function () { ST.busyN = Math.max(0, ST.busyN - 1); var r = $('wsb_root'); if (r && !ST.busyN) r.removeAttribute('aria-busy'); };
                    var root = $('wsb_root'), out;
                    ST.busyN++;
                    if (root) root.setAttribute('aria-busy', 'true');
                    try { out = typeof fn === 'function' ? fn() : undefined; } catch (e) { done(); throw e; }
                    if (out && typeof out.then === 'function') { out.then(done, done); return out; }
                    done();
                    return out;
                },
                ui: UI
            };
        }
        API.fmt = _F(); API.lib = _L();
        return API;
    }

    // ── painting the editor ────────────────────────────────────────────────────────────────────────────────
    function _focusSig(root) {
        var d = _doc(), a = d ? d.activeElement : null;
        if (!a || a === d.body || !root.contains(a) || typeof a.getAttribute !== 'function') return null;
        var sec = typeof a.closest === 'function' ? a.closest('[data-wsb-ext]') : null;
        return { el: a, id: a.id || '', ext: sec ? sec.getAttribute('data-wsb-ext') : '', k: a.getAttribute('data-k'), act: a.getAttribute('data-act'), v: a.getAttribute('data-v'), did: a.getAttribute('data-id') };
    }
    function _refocus(root, sig) {       // a repaint replaced the focused control: put the focus on the control that took its place
        if (!sig || sig.el.isConnected !== false) return;
        var el = null;
        if (sig.id) el = $(sig.id);
        else {
            var scope = sig.ext ? root.querySelector('[data-wsb-ext="' + sig.ext + '"]') : root, all = scope ? scope.querySelectorAll(sig.k ? '[data-k]' : '[data-act]') : [];
            for (var i = 0; i < all.length && !el; i++) {
                var c = all[i];
                if (sig.k ? c.getAttribute('data-k') === sig.k : (c.getAttribute('data-act') === sig.act && c.getAttribute('data-v') === sig.v && c.getAttribute('data-id') === sig.did)) el = c;
            }
        }
        if (el && typeof el.focus === 'function') { try { el.focus(); } catch (e) { /* ignore */ } }
    }
    function _tabInView(ss) {
        var b = ss.querySelector('[aria-selected="true"]'), cw = ss.clientWidth || 0;
        if (!b || !(cw > 0) || !(ss.scrollWidth > cw)) return;
        var x0 = (b.offsetLeft || 0) - (b.offsetParent === ss ? 0 : ss.offsetLeft || 0), x1 = x0 + (b.offsetWidth || 0);
        if (x0 < ss.scrollLeft) ss.scrollLeft = Math.max(0, x0 - 8);
        else if (x1 > ss.scrollLeft + cw) ss.scrollLeft = x1 - cw + 8;
    }
    function _press(sel, on) { var root = $('wsb_root'), b = root ? root.querySelector(sel) : null; if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    // ── the frame: what stands where, by the width of the page column (docs/UI-PLAN.md 4.0, 4.2) ──
    // the same four forms as the page kit; in full screen the width is the window's
    // the full screen ends where the help panel stands (beside it, on a phone above it), so both are in sight
    function _fullBox(ed) {
        var h = $('help_dock'), r = null, sh = false;
        if (ST.full && h && !h.hidden && h.classList && !h.classList.contains('is-over')) { sh = h.classList.contains('is-sheet'); try { r = h.getBoundingClientRect(); } catch (e) { r = null; } }
        ed.style.right = r && !sh && r.width > 0 ? _px(r.width) : '';
        ed.style.bottom = r && sh && r.height > 0 ? _px(r.height) : '';
    }
    function _form() {
        var d = _doc(), m = d ? d.querySelector('.main') : null, ed = ST.full && $('wsb_root') ? $('wsb_root').querySelector('.wsb-ed') : null, w = ed ? ed.clientWidth || 0 : 0;
        if (w > 0) return w >= 1160 ? 'xl' : (w >= 1000 ? 'l' : (w >= 600 ? 'm' : 's'));
        return (m && m.getAttribute('data-w')) || 'xl';
    }
    // is the library open: as asked for, else by itself beside the Simple view of a wide page
    function _railIs(M) {
        if (!_mods().some(function (x) { return x.slot === 'rail'; }) || (ST.view !== 'drawing' && ST.view !== 'tally')) return false;
        return ST.rail === null ? (ST.view === 'drawing' && _form() === 'xl' && _hasContent(M) && !_isTrue(M)) : ST.rail;
    }
    function _sideIs(M) {      // the row and checks panel: beside the drawing where there is room, else when asked for
        if (!_mods().some(function (x) { return x.slot === 'side'; }) || !_hasContent(M)) return false;
        var f = _form();
        return ST.view === 'drawing' ? (f === 'xl' || f === 'l' || ST.side) : (ST.view === 'tally' && ST.side);
    }
    function _syncMain(M) {
        var root = $('wsb_root'), ed = root ? root.querySelector('.wsb-ed') : null, main = $('wsb_main'), eR = $('wsb_rail'), eS = $('wsb_side'), f, r, s, rDock, sDock, big = !!ST.dlg && !_dlgSmall(ST.dlg.key);
        if (!ed || !main) return;
        _fullBox(ed); f = _form(); r = _railIs(M); s = _sideIs(M); rDock = f === 'xl'; sDock = f === 'xl' || f === 'l';
        main.className = 'wsb-main' + (r && rDock ? ' wsb-has-rail' : '') + (s && sDock ? ' wsb-has-side' : '');
        if (eR) { eR.style.display = r ? '' : 'none'; eR.classList[rDock ? 'remove' : 'add']('wsb-over'); }
        if (eS) { eS.style.display = s ? '' : 'none'; eS.classList[sDock ? 'remove' : 'add']('wsb-over'); eS.classList[ST.view === 'tally' ? 'add' : 'remove']('wsb-canx'); }
        ed.setAttribute('data-view', ST.view); ed.setAttribute('data-form', f);
        [['wsb-nar', f === 'm' && (ed.clientWidth || 999) < 760], ['wsb-full', ST.full],      // a tablet with the left menu beside the page
            ['wsb-rail-on', r], ['wsb-side-on', s], ['wsb-tv', _isTrue(M) && _hasContent(M) && ST.view === 'drawing'], ['wsb-none', !_hasContent(M)], ['wsb-dlg-on', big], ['wsb-dlg-s', !!ST.dlg && !big],
            ['wsb-solo', _mods().some(function (x) { return x.slot === 'view' && x.name === ST.view && x.m.solo === true; })]].forEach(function (c) { ed.classList[c[1] ? 'add' : 'remove'](c[0]); });
        var rb = $('wsb_railb'); if (rb) { rb.setAttribute('aria-expanded', r ? 'true' : 'false'); rb.style.display = ''; }
        // over the drawing the panel opens with a press; the button is there all the time, so nothing moves when a row is picked
        var sb = $('wsb_sideb'), pk = ST.sel.length > 0; if (sb) { sb.style.display = _hasContent(M) && !sDock && ST.view === 'drawing' ? '' : 'none'; sb.setAttribute('aria-disabled', pk ? 'false' : 'true'); sb.setAttribute('aria-expanded', s ? 'true' : 'false'); sb.title = pk ? 'Depth, length, sizes and make-up of the picked row' : 'Pick a row in the drawing first'; }
    }
    // the tools of the open tab; one that is not of this tab is not there, and never in More either
    function _syncBar(M) {
        var root = $('wsb_root'), bar = $('wsb_tb'), start = !!ST.dlg && !!DLG_GO[ST.dlg.key], has = _hasContent(M), X = _X().sheet;
        if (!root || !bar) return;
        Array.prototype.slice.call(root.querySelectorAll('[data-wsb-for]')).forEach(function (e) {
            var on = (' ' + e.getAttribute('data-wsb-for') + ' ').indexOf(' ' + ST.view + ' ') !== -1 && !(start && e.hasAttribute('data-wsb-main'));
            e.style.display = on ? '' : 'none';
            if (e.hasAttribute('data-wsb-more')) { if (on) e.setAttribute('data-more', e.getAttribute('data-wsb-more')); else e.removeAttribute('data-more'); }
        });
        var why = function (S, v, t) { if (!S) return; S.items.forEach(function (i) { i.why = t; }); Array.prototype.slice.call(S.el.querySelectorAll('[role="radio"]')).forEach(function (b, k) { if (t) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); b.title = t || (S.items[k] && S.items[k].title) || ''; }); if (S.value() !== v) S.set(v); };
        why(SEG.mode, _isTrue(M) ? 'true' : 'simple', has ? null : 'Nothing is drawn yet');
        if (SEG.zoom && X) {
            why(SEG.zoom, X.zoom(), has ? null : 'Nothing is drawn yet');
            var pg = has ? X.pages(api()) : { at: 0, n: 0 }, t = $('wsb_pgt'); if (t) t.textContent = pg.n ? pg.at + ' of ' + pg.n : '\u2013';
            [['wsb_pg0', pg.at > 1], ['wsb_pg1', pg.at < pg.n]].forEach(function (p) { var b = $(p[0]); if (b) b.setAttribute('aria-disabled', p[1] ? 'false' : 'true'); });
        }
        var tk = $('wsb_takeb'); if (tk && tk.parentNode) tk.parentNode.style.display = G.WTS_takeFrom ? '' : 'none';
        _syncDlg();
    }
    // while a long form is open (Start, Paste a tally) its last button stands in the bar, where it is always in sight
    var DLG_GO = { start: 'stgo', tallypaste: 'ptgo' };
    function _dlgGoB() { var a = ST.dlg ? DLG_GO[ST.dlg.key] : null, x = $('wsb_dlg'); return a && x ? x.querySelector('[data-act="' + a + '"]') : null; }
    function _syncDlg() {
        var b = $('wsb_dlgb'), on = !!ST.dlg && !!DLG_GO[ST.dlg.key], paste = on && ST.dlg.key !== 'start', go = on ? _dlgGoB() : null, UIK = G.WTS_ui;
        if (!b) return;
        b.style.display = on ? '' : 'none';
        if (!on) return;
        var t = go ? go.textContent : (paste ? 'Use the rows' : 'Draw this well'), off = !go || go.getAttribute('aria-disabled') === 'true';
        if (UIK && typeof UIK.text === 'function') UIK.text(b, t, /^Press again/.test(t) ? 'Press again' : paste ? (/: correct$/.test(t) ? 'Correct' : t.replace(/ (?:the|in the) .*$/, '')) : (t.length > 18 ? 'Draw it' : 'Draw')); else b.textContent = t;
        b.setAttribute('aria-disabled', off ? 'true' : 'false');
    }
    function _dlgGo() {
        var box = $('wsb_dlg'), go = _dlgGoB(), paste = !!ST.dlg && ST.dlg.key !== 'start', bad = box ? box.querySelector('.wsb-v-bad, .wsb-pv-error, .wsb-pv-ask') : null, m = ST.dlg ? _X()[ST.dlg.key] : null;
        if (go && go.getAttribute('aria-disabled') !== 'true') { if (m && typeof m.act === 'function') m.act(DLG_GO[ST.dlg.key], go, api()); }
        else _flash(go ? (bad ? bad.textContent.replace(/^\u2717\s*/, '') : 'Fill in the form first.') : (paste ? 'Paste the tally into the box first.' : 'Pick a way to start first.'), 'info');
        _syncDlg();
    }
    // the string tabs fold into one button when they need more than half of the line, and on a narrow page
    function _foldStrs() {
        var box = $('wsb_strs'), t = $('wsb_tb_strs'), l = $('wsb_l2'), b = $('wsb_strb'), M = _M(), s = _str(M, _sid(M)), f = _form(), need = 0, W = l ? l.clientWidth || 0 : 0;
        if (!box || !t || !b) return;
        box.classList.remove('is-fold');
        Array.prototype.slice.call(t.children || []).forEach(function (c) { need += (c.offsetWidth || 0) + 4; });
        box.classList[f === 's' || f === 'm' || (W > 0 && need > W * 0.5) ? 'add' : 'remove']('is-fold');
        b.textContent = (s ? s.name : 'Strings') + ' \u25be'; b.setAttribute('aria-label', 'String: ' + (s ? s.name : 'none'));
    }
    // after something on the top came or went: the lines fit again, and the free height under them is measured
    function _frame() {
        var UIK = G.WTS_ui, rt = $('wsb_root'), h;
        if (!rt) return;
        _foldStrs();
        if (UIK && typeof UIK.layout === 'function') UIK.layout();
        h = _room();
        if (rt.style && typeof rt.style.setProperty === 'function') { if (h) rt.style.setProperty('--wsb-h', _px(h)); else rt.style.removeProperty('--wsb-h'); }
    }
    function _selMode() { ST.selMode = !ST.selMode; if (ST.selMode) ST.probe = false; _paint('select'); if (ST.selMode) _flash('Select is on: each press on a row adds it to the selection or takes it out.', 'info'); }
    function _probeMode() { ST.probe = !ST.probe; if (ST.probe) ST.selMode = false; _syncToolbar(_M()); _probeSay(ST.probe ? PROBE_TOUCH : _probeHint(), !ST.probe); if (!ST.probe && $('wsb_hair')) $('wsb_hair').style.display = 'none'; }
    function _syncToolbar(M) {
        var root = $('wsb_root'), ss = $('wsb_tb_strs'), views = _views();
        if (!views.some(function (v) { return v.name === ST.view; })) ST.view = 'drawing';
        var sid = _sid(M), strs = (M && M.strings) || [];
        if (ss) {
            _morph(ss, strs.map(function (s, i) {
                var on = s.id === sid;
                return '<button type="button" role="tab" id="wsb_st_' + esc(s.id) + '" class="wts-tab wsb-tab" data-act="sid" data-v="' + esc(s.id) + '" data-help="' + ST.view + '" aria-selected="' + on + '" tabindex="' + ((on || (!sid && i === 0)) ? 0 : -1) + '">' + esc(s.name) + '</button>';
            }).join(''));
            ss.style.display = strs.length ? '' : 'none';
            var tabs = sid + '|' + strs.map(function (s) { return s.id + s.name; }).join('|');      // another well with the same ids counts too; a strip that is not shown yet is looked at again
            if (tabs !== ST.tabSid) { _tabInView(ss); ST.tabSid = ss.clientWidth > 0 ? tabs : null; }
        }
        if ($('wsb_strm')) $('wsb_strm').style.display = strs.length ? '' : 'none';
        [['undo', ST.undo, 'Undo', 'Nothing to undo'], ['redo', ST.redo, 'Redo', 'Nothing to do again']].forEach(function (p) {
            var b = $('wsb_tb').querySelector('[data-act="' + p[0] + '"]'), last = p[1].length ? p[1][p[1].length - 1] : null;
            if (!b) return;
            b.setAttribute('aria-disabled', last ? 'false' : 'true');
            b.setAttribute('title', last ? p[2] + (last.label ? ': ' + last.label : '') : p[3]);
        });
        _press('[data-act="fit"]', ST.fit);
        var has = _hasContent(M), tv = _isTrue(M), zb = $('wsb_zoom');
        if (zb) zb.textContent = _cnt(Math.round(_effZoom(M) * 100)) + ' %';
        var fb = root.querySelector('[data-act="full"]'), S = _S();
        if (fb) { fb.style.display = (S.FEATURES && S.FEATURES.fullscreen === true) ? '' : 'none'; fb.setAttribute('title', ST.full ? 'Leave full screen (Esc)' : 'Full screen'); fb.setAttribute('aria-label', ST.full ? 'Leave full screen' : 'Full screen'); fb.setAttribute('aria-pressed', ST.full ? 'true' : 'false'); }
        _syncMain(M); _syncBar(M);
        var rm = $('wsb_rmstr'), as = sid ? _str(M, sid) : null;
        if (rm) { rm.style.display = as ? '' : 'none'; rm.textContent = as ? 'Remove ' + as.name : 'Remove the string'; rm.setAttribute('aria-label', rm.textContent); }
        var cg = $('wsb_chstr'), ai = $('wsb_addin'), noHost = !_hosts(M).length;
        if (cg) { cg.style.display = as && as.role === 'tubing' ? '' : 'none'; cg.textContent = as ? 'Change ' + as.name + '\u2026' : 'Change the string\u2026'; cg.setAttribute('aria-label', cg.textContent); }
        if (ai) { ai.style.display = _canInner() ? '' : 'none'; ai.setAttribute('aria-disabled', noHost ? 'true' : 'false'); ai.textContent = 'String inside the tubing' + (noHost ? ' (add the tubing first)' : ''); }
        _paintViewMenu(M, has, tv);
        // Keep depths: pressed while view.keep is on (the default); a setting of the stored model, so disabled while nothing is drawn
        var kb = root.querySelector('[data-act="keep"]'), keep = _keep(M);
        if (kb) {
            kb.setAttribute('aria-pressed', keep ? 'true' : 'false');
            kb.setAttribute('aria-disabled', has ? 'false' : 'true');
            kb.setAttribute('title', !has ? 'Nothing is drawn yet' : (keep ? 'On: a change takes its length from the pipe run below; the rows below keep their depths. At the end of a string there is no pipe below to give or take: the string gets longer or shorter'
                : 'Off: a change moves the rows below it (a plain tally)'));
        }
    }
    function _paintViewMenu(M, has, tv) {
        var el = $('wsb_vm'), V = (M && M.view) || {}, off = has ? '' : ' disabled';
        if (!el) return;
        var sel = function (label, k, cur, opts) {
            return '<label class="wsb-vr"><span>' + esc(label) + '</span><select data-vw="' + k + '" data-cur="' + esc(cur) + '" aria-label="' + esc(label) + '"' + off + '>' +
                opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>';
        };
        var chk = function (label, k, on, dis) { return '<label class="wsb-vr wsb-vc"><input type="checkbox" data-vw="' + k + '"' + (on ? ' checked' : '') + (dis ? ' disabled' : off) + '><span>' + esc(label) + '</span></label>'; };
        var ex = _exag(M), xs = [1, 2, 5, 10, 20, 50, 100, 200, 300, 500];
        if (_fin(ex) && xs.indexOf(ex) === -1) { xs.push(ex); xs.sort(function (a, b) { return a - b; }); }
        var th = _theme(M);
        _morph(el, '<div class="wsb-vh">True view</div>' + chk('Plan view (north up)', 'planInset', V.planInset !== false, !tv) +
            '<label class="wsb-vr"><span>Diameter factor</span><select data-vw="exag" data-cur="' + (_fin(ex) ? ex : '') + '" aria-label="Diameter factor"' + (tv ? off : ' disabled') + '><option value=""' + (_fin(ex) ? '' : ' selected') + '>Automatic</option>' +
                xs.map(function (x) { return '<option value="' + x + '"' + (x === ex ? ' selected' : '') + '>\u00d7 ' + esc(_cnt(x)) + '</option>'; }).join('') + '</select></label>' +
            '<button type="button" class="wsb-item" data-act="survey"' + off + '>' + (M && M.survey ? 'Survey\u2026 (' + esc(_plural(M.survey.rows.length, 'row', 'rows')) + ')' : 'Add a survey\u2026') + '</button>' +
            '<div class="wsb-vh">Simple view</div>' + sel('Depth scale', 'scale', V.scale || 'fit', [['fit', 'Long runs shortened'], ['true', 'Lengths to scale']]) + chk('Row numbers', 'numbers', V.numbers !== false) + chk('TVD ruler (needs a survey)', 'tvd', V.tvd === true, !(M && M.survey)) +
            '<div class="wsb-vh">Both views</div>' + sel('Labels', 'labels', V.labels || 'tools', [['tools', 'Tools'], ['all', 'All rows'], ['off', 'Off']]) +
            sel('Second line', 'line2', V.line2 || 'md', [['md', 'Depth'], ['tvd', 'True vertical depth'], ['size', 'Size'], ['len', 'Length'], ['rating', 'Rating'], ['none', 'None']]) +
            chk('Casing shoes', 'shoes', V.shoes !== false) + chk('Reference depths', 'marks', V.marks !== false) + chk('Formations', 'rock', V.rock !== false) + chk('Barriers', 'barriers', V.barriers === true) +
            '<div class="wsb-vr"><span>Drawing colours</span><span class="wsb-seg" role="group" aria-label="Drawing theme"><button type="button" class="wsb-btn" data-act="theme" data-v="dark" aria-pressed="' + (th === 'dark') + '" aria-disabled="' + !has + '" title="' + (has ? 'Draw on the dark page background' : 'Nothing is drawn yet') + '">Dark</button>' +
                '<button type="button" class="wsb-btn" data-act="theme" data-v="paper" aria-pressed="' + (th === 'paper') + '" aria-disabled="' + !has + '" title="' + (has ? 'Draw on white, as printed' : 'Nothing is drawn yet') + '">Paper</button></span></div>');
        Array.prototype.slice.call(el.querySelectorAll('select') || []).forEach(function (x) { var c = x.getAttribute('data-cur'); if (x.value !== c) x.value = c; });
    }
    function _syncCmd(M) {
        var on = $('wsb_cmd_on'), ch = $('wsb_chips'), inp = $('wsb_cmd'), sid = _sid(M), s = sid ? _str(M, sid) : null, F = _F();
        if (on) on.textContent = s ? 'Commands work on: ' + s.name : 'No string is active: start one, for example with \u201c' + _exStart() + '\u201d.';
        if (ch) _paintChips(M);
        if (inp && typeof inp.setAttribute === 'function') inp.setAttribute('placeholder', (s && s.in ? 'landing nipple' : 'packer') + ((F && F.metric()) ? ' at 2500 m' : ' at 8200 ft'));
    }
    // under the box: what the typed text may become (at most eight, a press puts it in the box), else the examples
    function _paintChips(M) {
        var ch = $('wsb_chips'), inp = $('wsb_cmd'), C = _C(), t = inp ? String(inp.value == null ? '' : inp.value) : '', list = [];
        if (!ch) return;
        if (t.trim() !== '' && !ST.pend && C && typeof C.complete === 'function') { try { list = C.complete(t, _env(M)) || []; } catch (e) { list = []; } }
        ch.setAttribute('aria-label', list.length ? 'Suggestions' : 'Examples to try');
        _morph(ch, list.length ? list.slice(0, 8).map(function (c) { return '<button type="button" class="wsb-chip wsb-sug" data-act="fill" data-v="' + esc(c.text) + '">' + esc(c.label || c.text) + '</button>'; }).join('')
            : _chipList(M).map(function (p) { return '<button type="button" class="wsb-chip" data-act="chip" data-v="' + esc(p) + '">' + esc(p) + '</button>'; }).join(''));
    }
    function _fillCmd(text) {
        var inp = $('wsb_cmd');
        if (!inp) return false;
        inp.value = String(text == null ? '' : text); ST.pend = null; _clearPreview();
        _paintChips(_M());
        try { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) { /* no caret */ }
        return true;
    }
    function _paintHelp() {
        var el = $('wsb_help'), C = _C();
        if (!el) return;
        el.style.display = ST.helpOn ? '' : 'none';
        _press('[data-act="cmdhelp"]', ST.helpOn);
        if (ST.helpOn && C && !el.firstChild) el.innerHTML = (C.HELP || []).map(function (h) { return '<div class="wsb-hb"><b>' + esc(h.title) + '</b><ul>' + h.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul></div>'; }).join('') +
            '<p class="wsb-hint">Enter shows a preview, Enter again makes the change. Ctrl + Enter makes it at once and keeps the text. The up and down arrows bring back earlier entries.</p>';
    }
    // examples are typed text: whole numbers without grouping, which the command box reads with either number format
    var EX_FT = ['tubing 3-1/2" to 9800 ft', 'packer at 7200 ft', 'add landing nipple at 7400 ft', 'sliding sleeve at 6900 ft and 7050 ft', 'undo'];
    function _exStart() { var F = _F(); return (F && F.metric()) ? 'tubing 3-1/2" to 3000 m' : 'tubing 3-1/2" to 9800 ft'; }
    // the example chips: in the display unit, and taken from the active string once it has rows (a chip shows a preview; Enter or
    // Apply makes the change), so every chip is a command that runs on what is drawn (review: chips in metres on a well in feet)
    function _chipList(M) {
        var C = _C(), F = _F(), S = _S(), ex = (C && Array.isArray(C.EXAMPLES)) ? C.EXAMPLES.slice() : [];
        if (!F || !S) return ex;
        var met = F.metric(), u = met ? ' m' : ' ft', sid = _sid(M), s = sid ? _str(M, sid) : null, d = null;
        try { d = s ? S.depths(M, _ctx()).byString[sid] : null; } catch (e) { d = null; }
        var T = d ? F.dv(d.top, 'length') : 0, B = d ? F.dv(d.bot, 'length') : 0;
        if (!s || !d || !s.rows.length || !(B - T >= 50)) return met ? ex : EX_FT.slice();
        var LAD = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000], st = LAD[LAD.length - 1], i, k = -1;
        for (i = 0; i < LAD.length; i++) if (LAD[i] >= (B - T) / 80) { st = LAD[i]; break; }      // depths 0.05 of the string apart stay apart
        var dep = function (v) { return String(Math.round(Math.max(T + st, Math.min(B - st, v)) / st) * st) + u; };
        var at = function (fr) { return dep(T + fr * (B - T)); };
        var out = s.role === 'casing' ? ['float collar at ' + at(0.95), 'cement top ' + at(0.3)] : s.in ? _innerChips(s, at) : ['packer at ' + at(0.75), 'add landing nipple at ' + at(0.8), 'sliding sleeve at ' + at(0.6) + ' and ' + at(0.65)];
        s.rows.forEach(function (r, j) { if (k < 0 && !_isPipe(r.kind) && !(s.in && j === 0)) k = j; });
        if (k >= 0 && d.rows[k]) out.push('move row ' + (k + 1) + ' to ' + dep(F.dv(d.rows[k].top, 'length') + 2 * st), 'delete row ' + (k + 1));
        out.push('undo');
        return out;
    }
    // for a string inside the tubing: its end, a nipple, and taking it out again; never a production packer or a sleeve
    function _innerChips(s, at) {
        var n = s.inject && !/^Injection string(?: \d+)?$/.test(s.name) ? s.name : s.name.charAt(0).toLowerCase() + s.name.slice(1), say = _canInner();
        return (say ? [n + ' to ' + at(0.95)] : []).concat(s.kind === 'work' ? [] : ['add landing nipple at ' + at(0.8)], say ? ['pull the ' + n] : []);
    }
    function _kpi(label, value) { return '<div class="kpi wsb-kpi"><div class="kpi-l">' + esc(label) + '</div><div class="kpi-v">' + esc(value) + '</div></div>'; }
    function _sum(M) {
        var S = _S(), st = S.stats(M, _ctx()), rows = 0, strings = 0;
        ((M && M.strings) || []).forEach(function (s) { strings++; rows += s.rows.length; });
        var revs = (M && Array.isArray(M.revs)) ? M.revs : [], last = revs.length ? revs[revs.length - 1] : null;
        return { has: _hasContent(M), strings: strings, rows: rows, tools: st.tools, lines: st.lines, checksOpen: _fin(st.checksOpen) ? st.checksOpen : null,
                 td: _fin(st.td) ? st.td : null, stringBot: _fin(st.stringBot) ? st.stringBot : null, deepestShoe: _fin(st.deepestShoe) ? st.deepestShoe : null,
                 rev: (last && typeof last.rev === 'string' && last.rev) ? last.rev : null };
    }
    // with a string inside the tubing the tile is the bottom of the active string, by its name (the deepest one of several would not say which)
    function _botKpi(M, F, s) {
        var a = _nested(M) ? _str(M, _sid(M)) : null;
        return a ? _kpi('Bottom of ' + a.name, a.rows.length ? F.depth(_S().depths(M, null).byString[a.id].bot) : DASH) : _kpi('String bottom', F.depth(s.stringBot));
    }
    // the deepest bottom of the strings that hang in no other one
    function _tubBot(M) { var D = _S().depths(M, null), b = null; M.strings.forEach(function (x) { if (x.role === 'tubing' && !x.in && x.rows.length && (b === null || D.byString[x.id].bot > b)) b = D.byString[x.id].bot; }); return b; }
    // the facts line: the bottom of the active string as a field, total depth, deepest shoe, depth reference, the open checks and how the packers sit
    function _paintKpis(M) {
        var el = $('wsb_kv'), F = _F(), cb = $('wsb_ckb');
        if (!el) return;
        var s = _sum(M);
        el.innerHTML = _kpi('Total depth', F.depth(s.td)) + _kpi('Deepest shoe', F.depth(s.deepestShoe)) + (s.has ? _kpi('Depth reference', _refText(M, F)).replace('wsb-kpi', 'wsb-kpi wsb-kref') : '');
        if ($('wsb_facts')) $('wsb_facts').title = s.has ? 'Depth reference: ' + _refText(M, F) : '';
        if (cb) { cb.classList[s.checksOpen > 0 ? 'add' : 'remove']('wsb-warn'); cb.querySelector('.kpi-v').textContent = s.checksOpen === null ? DASH : _cnt(s.checksOpen); }
        if (SP) SP.badge('checks', s.checksOpen || 0);
        _paintFit(M);
    }
    var FIT_WORD = [['tooWide', 'too wide', 2], ['outsideRange', 'out of range', 2], ['noSize', 'no size', 1], ['partial', 'not known', 1], ['close', 'tight', 1], ['passes', 'OK', 0]];
    function _paintFit(M) {
        var el = $('wsb_fit'), ul = $('wsb_pkl'), pb = $('wsb_pkb'), S = _S(), F = _F(), sid = _sid(M), st = sid ? _str(M, sid) : null, has = _hasContent(M), list = [], h = '';
        if (!el || !ul || !pb) return;
        if ($('wsb_facts')) $('wsb_facts').style.display = has ? '' : 'none';
        if (!st || !has) { el.innerHTML = ''; el.style.display = 'none'; }
        else {
            var d = S.depths(M, _ctx()).byString[sid];
            el.style.display = '';
            _morph(el, '<div class="wsb-land" data-wsb-key="land:' + esc(sid) + '">' + UI.field(_form() === 's' ? 'Bottom' : 'Bottom of ' + st.name, st.rows.length && d ? F.cellDepth(d.bot) : '', { k: 'bottom', type: 'depth', maxlength: 24, note: '', aria: 'Bottom of ' + st.name + ' (' + F.lab('length', 'ft') + ')' }) + '</div>');
        }
        var ub = $('wsb_ub'); if (ub) { ub.textContent = F.lab('length', 'ft'); ub.parentNode.style.display = st && has ? '' : 'none'; }
        if (has && typeof S.fitAt === 'function') (S.stats(M, _ctx()).fit || { list: [] }).list.slice(0, 8).forEach(function (x) { var f = S.fitAt(M, x.rowId, _ctx(), { fmt: F }), o = S.find(M, x.rowId); if (f && o) list.push({ f: f, o: o.obj }); });
        var IO = G.WTS_schem_io, inF = st && st.in && st.rows.length && IO && typeof IO.innerFit === 'function' ? IO.innerFit(M, sid, _ctx(), { fmt: F }) : null;
        var bad = function (v) { return v === 'tooWide' || v === 'outsideRange'; };
        h = (inF ? '<li class="' + (bad(inF.verdict) ? 'wsb-bad' : (inF.verdict === 'passes' ? 'wsb-ok' : 'wsb-mid')) + '">' + esc(inF.text) + '</li>' : '') + (list.length ? list.map(function (x) {
            var f = x.f, c = f.casing, t = c ? (c.open ? 'in open hole' : 'in ' + F.sizeName(c.od_in) + ' casing') : 'not inside casing';
            t += ', ' + f.words + (_fin(f.clearDrift_in) ? ', ' + F.dia(f.clearDrift_in) + ' to the drift' : '');
            if (_fin(f.aboveShoe_ft)) t += '; ' + F.len(Math.abs(f.aboveShoe_ft)) + (f.aboveShoe_ft < 0 ? ' below the shoe' : ' above the shoe');
            if (_fin(f.aboveTopPerf_ft)) t += '; ' + F.len(Math.abs(f.aboveTopPerf_ft)) + (f.aboveTopPerf_ft < 0 ? ' below the next perforations' : ' above the next perforations');
            return '<li class="' + (bad(f.verdict) ? 'wsb-bad' : (f.verdict === 'passes' ? 'wsb-ok' : 'wsb-mid')) + '"><button type="button" class="wsb-lk" data-act="goto" data-id="' + esc(x.o.id) + '">' + esc(x.o.name) + '</button> ' + esc(t) + '</li>';
        }).join('') : (inF ? '' : '<li>No packer in the inner strings yet.</li>'));
        _morph(ul, h);
        // one word for all of them: the worst, with how many
        var w = null, all = list.map(function (x) { return x.f.verdict; }).concat(inF ? [inF.verdict] : []), n = 0;
        FIT_WORD.forEach(function (x) { if (!w && all.indexOf(x[0]) !== -1) { w = x; n = all.filter(function (v) { return v === x[0]; }).length; } });
        pb.querySelector('.kpi-l').textContent = inF && !list.length ? 'Fit' : 'Packers';
        pb.querySelector('.kpi-v').textContent = !all.length ? 'none' : ((inF && !list.length) || (_form() === 's' && n >= all.length) ? '' : _cnt(list.length) + ' ') + (w ? (n < all.length ? '\u00b7 ' + _cnt(n) + ' ' : '') + w[1] : 'no casing');
        ['wsb-warn', 'wsb-badv'].forEach(function (c, i) { pb.classList[w && w[2] === i + 1 ? 'add' : 'remove'](c); });
    }
    function _availW() { var b = $('wsb_stage'), w = b ? (b.clientWidth || 0) : 0; return w > 0 ? Math.max(280, Math.min(_isTrue(_M()) ? 1200 : 760, Math.floor(w) - 4)) : 0; }      // a deviated well needs the width
    // the height of the working area: from the lower edge of the lines on top to the status line at the foot of the page (the kit measures; 0 = not laid out).
    // The panels at the sides have it, and the drawing box is never taller, so the whole well and the scroll bars of the box are in sight
    function _room() {
        var pg = $('pgBody'), h = pg ? (pg.clientHeight || 0) : 0, st = $('wsb_status'), UIK = G.WTS_ui, low = ($('wsb_root') && st && st.offsetHeight) || 0, d = _doc(), m = d ? d.querySelector('.main') : null;
        low = (low || 28) + 6;
        if (ST.full) {                                                       // full screen: from the top of the working area to the bottom edge
            var ed = $('wsb_root') ? $('wsb_root').querySelector('.wsb-full') : null, eh = ed ? (ed.clientHeight || 0) : 0, c = $('wsb_body');
            if (eh > 0 && c) return Math.max(200, Math.floor(eh - (c.getBoundingClientRect().top - ed.getBoundingClientRect().top + (ed.scrollTop || 0)) - low - 8));
        }
        if (!(h > 0) || !$('wsb_root') || !pg.contains($('wsb_root')) || !UIK || typeof UIK.room !== 'function' || !$('wsb_body')) return 0;
        return UIK.room({ below: low, min: m && m.getAttribute('data-h') === 'min' ? 150 : 220 });
    }
    function _drawRoom() { var h = _room(), nv = $('wsb_nosv'); return h ? Math.max(150, h - (nv && nv.style.display !== 'none' ? (nv.offsetHeight || 0) + 6 : 0)) : 0; }
    function _availH() {
        var r = _drawRoom();
        if (r) return Math.max(146, r - 4);                                   // the box border
        var h = _fin(G.innerHeight) ? G.innerHeight : 800;
        return Math.max(320, Math.min(900, Math.round(h * 0.72) - 8));
    }
    function _coarse() { try { return typeof G.matchMedia === 'function' && !!G.matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } }
    function _drawOpts(M) {
        var o = { theme: _theme(M), sel: ST.sel.slice(), fmt: _F(), uid: 'wsbe-', sid: _sid(M) }, w = _availW(), ex = _exag(M);
        if (_fin(ex)) o.exag = ex;
        ST.w = w; ST.h = _drawRoom();
        if (w) o.width = w;
        // where the zoom buttons would lie on a title or a label (the True view of a phone, a narrow drawing between two panels) they get a strip of their own
        var strip = _form() === 's' ? _isTrue(M) : (w > 0 && w < 440), rt = $('wsb_root') ? $('wsb_root').querySelector('.wsb-ed') : null; if (rt) rt.classList[strip ? 'add' : 'remove']('wsb-zpad');
        // the buttons are larger for a finger: a little head room, or they lie on the label of the first tool
        var tall = !strip && (_coarse() || _form() === 's'); if (rt) rt.classList[tall ? 'add' : 'remove']('wsb-zpt');
        if (ST.fit) o.height = _availH() - (strip ? 44 : (tall ? 20 : 0)); else o.zoom = ST.zoom;
        return o;
    }
    function _emptyHtml() {
        var F = _F(), key = (F && F.metric()) ? 'b2' : 'a1', L = _L(), has = !!(L && L.SAMPLES && L.SAMPLES[key]);
        var more = Object.keys((L && L.SAMPLES) || {}).filter(function (k) { return k !== key && KEY_RE.test(k) && typeof L.SAMPLES[k].build === 'function'; });
        return '<div class="wsb-empty-in"><div class="wsb-empty-t">Start a schematic</div>' +
            (ST.raw !== null && ST.M === null ? '<p>The schematic stored for this well could not be read by this version of the app. It is kept as it is until you replace it.</p>' : '') +
            '<div class="wsb-cards">' + _startCards().map(function (c) {
                return '<button type="button" class="wsb-card" data-act="' + c.act + '" data-v="' + esc(c.v) + '"' + (c.id != null ? ' data-id="' + esc(c.id) + '"' : '') + '><b>' + esc(c.t) + '</b><span>' + esc(c.d) + '</span></button>';
            }).join('') + '</div>' +
            '<p class="wsb-hint">Or type it in the box above, one item after the other: <span class="wsb-code">' + esc(_exStart()) + '</span>, then <span class="wsb-code">' + ((F && F.metric()) ? 'packer at 2500 m' : 'packer at 8200 ft') + '</span>.</p>' +
            (has ? '<div class="wsb-btns wsb-mid2"><button type="button" class="wsb-btn wsb-pri" data-act="sample" data-v="' + key + '">Example well</button></div>' : '') +
            (more.length ? '<details class="wsb-det"><summary>More example wells</summary><div class="wsb-cards">' + more.map(function (k) { return '<button type="button" class="wsb-card" data-act="sample" data-v="' + k + '"><b>' + esc(L.SAMPLES[k].name + (L.SAMPLES[k].what ? ' \u2014 ' + L.SAMPLES[k].what : '')) + '</b><span>' + esc(L.SAMPLES[k].desc || '') + '</span></button>'; }).join('') + '</div></details>' : '') + '</div>';
    }
    function _paintDraw(M) {
        var box = $('wsb_draw'), empty = $('wsb_empty'), D = _D();
        if (!box || !empty) return;
        var nosv = $('wsb_nosv'), noPath = _hasContent(M) && _isTrue(M) && !M.survey;
        if (nosv) {
            nosv.style.display = noPath ? '' : 'none';
            nosv.innerHTML = noPath ? '<span>No survey yet, so the well is drawn vertical.</span> ' + UI.btn('Add a survey', 'survey') + (_wpSurvey() ? ' ' + UI.btn('Take it from Nodal Analysis', 'svimport') : '') : '';
        }
        if ($('wsb_probe')) { $('wsb_probe').style.display = _hasContent(M) ? '' : 'none'; if (/^(?:Press|Move over|Not to scale|Depth to scale|$)/.test($('wsb_probe').textContent)) _probeSay(_probeHint(), true); }
        if (!_hasContent(M)) {
            box.innerHTML = ''; box.style.display = 'none'; ST.lay = null;
            empty.innerHTML = _emptyHtml(); empty.style.display = '';
            return;
        }
        var o = _drawOpts(M), tv = _isTrue(M), r = tv ? D.trueView(M, _ctx(), o) : D.svg(M, _ctx(), o), name = _title(M);
        ST.lay = { map: r.map, width: r.width, height: r.height, o: o, items: null, tv: tv, mdAt: tv ? r.mdAt : null };      // items: the layout boxes, made on the first hit test
        empty.innerHTML = ''; empty.style.display = 'none';
        box.style.display = ''; box.style.background = o.theme === 'paper' ? '#ffffff' : '#0d1117';
        box.style.maxHeight = ST.h ? _px(ST.h) : '';                         // the measured room, else the stylesheet's share of the window
        box.setAttribute('aria-label', (tv ? 'Well along its path' : 'Well schematic') + (name ? ' of ' + name : '') + '. Click or tap a part to select it; the arrow keys move the selection along the active string, Enter opens the row to edit it, Alt with an arrow moves it and Delete removes it.');
        box.innerHTML = '<div class="wsb-canvas" id="wsb_canvas" style="position:relative;width:' + _px(r.width) + ';height:' + _px(r.height) + '">' + r.svg +
            '<div id="wsb_marks" aria-hidden="true"></div><div id="wsb_hair" class="wsb-ghost wsb-hair" aria-hidden="true" style="display:none"><i></i><span></span></div>' +
            '<div id="wsb_ghost" class="wsb-ghost" aria-hidden="true" style="display:none"><span></span><i></i></div>' + _handleHtml(M) + '</div>';
        // the words "Not to scale" of the drawing would lie under the zoom buttons: they open the line under the drawing
        var sh = r.svg.match(/<text[^>]*data-head="1"[^>]*>([^<]*)</);
        ST.lay.head = sh ? (/^Not/.test(sh[1]) ? 'Not to scale' : sh[1]) : '';
        if ($('wsb_probe') && /^(?:Press|Move over|Not to scale|Depth to scale|$)/.test($('wsb_probe').textContent)) _probeSay(_probeHint(), true);
        _placeHandle(M);
        _paintMarks();
        // a selected tool can be dragged along its string: only that part takes the touch away from scrolling
        var S = _S();
        ST.sel.forEach(function (id) {
            var f = S.find(M, id);
            if (!f || f.type !== 'row' || _isPipe(f.obj.kind)) return;
            var g = box.querySelector('[data-wsb="row"][data-id="' + id + '"]');
            if (g && g.classList) g.classList.add('wsb-grab');
        });
    }
    // ── the overlay of the drawing: preview lines, the drag line, the probe line and the handle of the selected row. In the Simple view a
    // line lies across the drawing at its depth; in the True view it crosses the path there ──
    function _ov(g, md, text) {
        var L = ST.lay, sp = g ? g.querySelector('span') : null, i = g ? g.querySelector('i') : null, x0 = 0, y0 = 0;
        if (!g || !L || !_fin(md)) return false;
        if (sp) sp.textContent = text || '';
        if (L.tv) {
            var q = L.map.xyOf(md), st = Math.max(1, 6 / Math.max(1e-6, _tvScale())), a = L.map.xyOf(Math.max(0, md - st)), b = L.map.xyOf(md + st);
            if (!q || !a || !b) return false;
            g.style.left = _px(q.x); g.style.top = _px(q.y); g.style.right = 'auto';
            if (g.classList) { g.classList.add('wsb-tvl'); g.classList[q.x > L.width * 0.55 ? 'add' : 'remove']('wsb-tl'); }
            x0 = q.x; y0 = q.y;
            if (i) i.style.transform = 'rotate(' + (Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90) * 10) / 10) + 'deg)';
        } else {
            var y = L.map.yOf(md);
            g.style.left = ''; g.style.right = ''; g.style.top = _px(y);
            if (g.classList) g.classList[y < 26 ? 'add' : 'remove']('wsb-tb0');
            y0 = y;
        }
        g.style.display = '';
        if (sp && text) _ovTag(sp, x0, y0, L.tv);
        return true;
    }
    // the tag of a line stands wholly in the part of the drawing that is in sight: beside the line (True view: right of the path, else left),
    // above it or, under the upper edge, below it; a long text wraps. x0, y0: where the line has its origin. Without a layout the classes place it
    function _ovTag(sp, x0, y0, tv) {
        var box = $('wsb_draw'), cw = box ? (box.clientWidth || 0) : 0, l = cw ? (box.scrollLeft || 0) + 4 : 0, t = cw ? (box.scrollTop || 0) : 0, gap = tv ? 11 : 5, w, h, x, up;
        if (!(cw > 0)) return;
        sp.style.whiteSpace = 'normal'; sp.style.width = 'max-content'; sp.style.maxWidth = _px(cw - 8);
        w = sp.offsetWidth || 0; h = sp.offsetHeight || 0;
        x = !tv ? l + 4 : (x0 + 14 + w <= l + cw - 8 ? x0 + 14 : x0 - 14 - w);
        x = Math.max(l, Math.min(l + cw - 8 - w, x));
        up = y0 - gap - h >= (y0 >= t ? t : 0);
        sp.style.left = _px(x - x0); sp.style.right = 'auto';
        sp.style.top = up ? _px(-gap - h) : _px(gap + 2);
    }
    function _tvScale() { var L = ST.lay, a = L.map.xyOf(0), b = L.map.xyOf(1000); return (a && b) ? Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)) / 1000 : 1; }
    function _ghostOff() { var g = $('wsb_ghost'); if (g) g.style.display = 'none'; }
    function _paintMarks(show) {
        var el = $('wsb_marks'), d = _doc(), L = ST.lay;
        if (!el) return;
        el.innerHTML = '';
        if (!L || !ST.marks.length || !d) return;
        var end = L.map.mdOf(1e9), first = null, put = [];
        ST.marks.forEach(function (m) {
            var g = d.createElement('div'), below = _fin(end) && m.md > end + 0.01;
            g.className = 'wsb-ghost wsb-mk'; g.innerHTML = '<i></i><span></span>';
            el.appendChild(g);
            put.push([g, m.md, m.text + (below ? ' \u2014 below what is drawn now' : '')]);
            var q = L.tv ? L.map.xyOf(m.md) : { x: 0, y: L.map.yOf(m.md) };
            if (q && (first === null || q.y < first.y)) first = q;
        });
        if (show && first) _scrollTo(L.tv ? first.x : null, first.y);
        put.forEach(function (a) { _ov(a[0], a[1], a[2]); });      // after the scroll: the tags stand in what is in sight
    }
    function _scrollTo(x, y) {       // inside the drawing box only
        var box = $('wsb_draw'), h = box ? (box.clientHeight || 0) : 0, w = box ? (box.clientWidth || 0) : 0;
        if (!(h > 0)) return;
        if (y - 40 < (box.scrollTop || 0) || y + 40 > (box.scrollTop || 0) + h) box.scrollTop = Math.max(0, y - h / 2);
        if (x !== null && (x - 40 < (box.scrollLeft || 0) || x + 40 > (box.scrollLeft || 0) + w)) box.scrollLeft = Math.max(0, x - w / 2);
    }
    // the handle beside the selected row: a grip to drag it (one tool) and its menu. Every drag has a twin in the menu and the row panel
    function _handleHtml(M) {
        var S = _S(), id = ST.sel.length ? ST.sel[ST.sel.length - 1] : null, f = id ? S.find(M, id) : null;
        if (!f || f.type !== 'row') return '';
        var one = ST.sel.length === 1 && !_isPipe(f.obj.kind), nm = ST.sel.length > 1 ? _plural(ST.sel.length, 'row', 'rows') : f.obj.name;
        return '<div id="wsb_handle" class="wsb-handle">' + (one ? '<button type="button" class="wsb-hbtn wsb-grip" data-grip="' + esc(id) + '" data-act="rowmenu" data-id="' + esc(id) + '" tabindex="-1" aria-label="Drag ' + esc(nm) + ' to a depth" title="Drag to a depth">&#8597;</button>' : '') +
            '<button type="button" class="wsb-hbtn" data-act="rowmenu" data-id="' + esc(id) + '" aria-haspopup="menu" aria-label="Menu for ' + esc(nm) + '" title="More for ' + esc(nm) + '">&#8943;</button></div>';
    }
    // where the handle stands: beside the row (Simple view), beside its label or the path (True view). It never covers the end of a string, a label,
    // the depth scale or the zoom buttons: when it would, it takes the free place nearest to the row
    function _placeHandle(M) {
        var h = $('wsb_handle'), L = ST.lay, id = ST.sel[ST.sel.length - 1], S = _S(), f = h ? S.find(M, id) : null, D = f ? S.depths(M, _ctx()).byString : null, d = D ? D[f.sid].rows[f.i] : null, cv = $('wsb_canvas'), box = $('wsb_draw');
        if (!h || !L || !d) return;
        var hw = (h.offsetWidth || 72) + 4, hh = (h.offsetHeight || 34) / 2, all = [], own = null, cand = [], q = null, me = null, x = null, y = null, best = 1e9;      // finger-sized in the iPhone app
        var c0 = null; try { c0 = cv ? cv.getBoundingClientRect() : null; } catch (e) { c0 = null; }
        var add = function (e, w) { var b = null; try { b = e.getBoundingClientRect(); } catch (e2) { b = null; } if (!b || !(b.width > 0) || !c0) return null; b = { x0: b.left - c0.left - 1, y0: b.top - c0.top - 1, x1: b.right - c0.left + 1, y1: b.bottom - c0.top + 1 }; all.push([b, w]); return b; };
        Array.prototype.slice.call(cv && c0 && c0.width > 0 ? cv.querySelectorAll('svg text') : []).forEach(function (t) {
            var g = typeof t.closest === 'function' ? t.closest('[data-label-for]') : null, mine = !!g && g.getAttribute('data-label-for') === id, b = add(t, mine ? 3 : 1);
            if (b && mine) own = own ? { x0: Math.min(own.x0, b.x0), y0: Math.min(own.y0, b.y0), x1: Math.max(own.x1, b.x1), y1: Math.max(own.y1, b.y1) } : b;
        });
        var zb = $('wsb_root') ? $('wsb_root').querySelector('.wsb-zoom') : null; if (zb && all.length) add(zb, 5);
        var lows = M.strings.filter(function (s) { return s.role === 'tubing' && s.rows.length; });
        if (L.tv) {
            q = L.map.xyOf((d.top + d.bot) / 2);
            lows.forEach(function (s) { var e = L.map.xyOf(D[s.id].bot); if (e) all.push([{ x0: e.x - 16, y0: e.y - 26, x1: e.x + 16, y1: e.y + 12 }, 5]); });
            var pb = D[f.sid].bot, pi, pt; if (all.length) for (pi = 0; pi <= 60; pi++) { pt = L.map.xyOf(pb * pi / 60); if (pt) all.push([{ x0: pt.x - 11, y0: pt.y - 11, x1: pt.x + 11, y1: pt.y + 11 }, 0.5]); }      // the well itself stays in sight too
            if (own) { var my = (own.y0 + own.y1) / 2, lf = q && (own.x0 + own.x1) / 2 < q.x; cand.push([lf ? own.x0 - hw : own.x1 + 4, my], [lf ? own.x1 + 4 : own.x0 - hw, my], [own.x0, own.y1 + hh + 2], [own.x0, own.y0 - hh - 2]); }
            if (q) { me = { x0: q.x - 14, x1: q.x + 14, y0: q.y - 14, y1: q.y + 14 }; cand.push([q.x - hw - 24, q.y], [q.x + 34, q.y]); }
        } else {
            var its = _items() || [], ends = lows.map(function (s) { return s.rows[s.rows.length - 1].id; });
            its.forEach(function (b) { if (!b) return; if (b.id === id) me = b; if (ends.indexOf(b.id) !== -1) all.push([b, 5]); });
            if (me) { q = { x: (me.x0 + me.x1) / 2, y: (me.y0 + me.y1) / 2 }; cand.push([me.x0 - hw, q.y], [me.x1 + 6, q.y]); }
        }
        var vx0 = box ? box.scrollLeft || 0 : 0, vx1 = box && box.clientWidth ? vx0 + box.clientWidth : L.width, vy0 = box ? box.scrollTop || 0 : 0, vy1 = box && box.clientHeight ? vy0 + box.clientHeight : L.height;
        if (q && all.length) {      // the free place nearest to the row, never on the row itself
            var gr = [], gx, gy, w0 = Math.min(q.x - me.x0, 60);
            for (gy = q.y - 240; gy <= q.y + 240; gy += 10) for (gx = vx0 + 4; gx + hw <= vx1; gx += 10) if (gx > q.x + w0 || gx + hw < q.x - w0 || Math.abs(gy - q.y) > hh + 14) gr.push([gx, gy, Math.abs(gx + (gx < q.x ? hw : 0) - q.x) + 1.5 * Math.abs(gy - q.y)]);
            gr.sort(function (a, b) { return a[2] - b[2]; }); cand = cand.concat(gr);
        }
        cand.forEach(function (c, i) {
            var out = c[0] < vx0 + 2 || c[0] + hw > vx1 + 4 || c[1] - hh < vy0 || c[1] + hh > vy1, s = (out && all.length ? 50 : 0) + i * 0.0001;
            if (s >= best) return;
            all.forEach(function (l) { if (c[0] < l[0].x1 && c[0] + hw - 4 > l[0].x0 && c[1] - hh < l[0].y1 && c[1] + hh > l[0].y0) s += l[1]; });
            if (s < best) { best = s; x = c[0]; y = c[1]; }
        });
        if (x === null) { h.style.display = 'none'; return; }
        h.style.left = _px(Math.max(2, Math.min(L.width - hw + 2, x))); h.style.top = _px(Math.max(hh, Math.min(L.height - hh, y)));
    }
    // ── the depth probe: what is at the depth under the pointer (a hover, or a tap in probe mode) ──
    var NO_HOVER = (function () { try { return typeof G.matchMedia === 'function' && G.matchMedia('(hover: none)').matches; } catch (e) { return false; } })();
    function _probeSay(t, hint) { var e = $('wsb_probe'); if (!e) return; e.textContent = t; e.title = t; if (e.classList) e.classList[hint ? 'add' : 'remove']('is-hint'); }      // hint: how to use it, not a reading
    function _probeHint() { return (ST.lay && ST.lay.head ? ST.lay.head + '. ' : '') + (NO_HOVER ? 'Press More and then Probe, then tap the drawing to read the depth and what is there.' : 'Move over the drawing to read the depth and what is there.'); }
    var PROBE_TOUCH = 'Probe is on: tap the drawing to read the depth and what is there.', PROBE_NONE = 'No depth here: tap nearer to the well.';
    function _probeText(md) {
        var D = _D(), F = _F(), p = (D && typeof D.probe === 'function') ? D.probe(_M(), _ctx(), md) : null, out = [], inner, cas;
        if (!p) return '';
        out.push(F.depth(p.md) + (p.survey ? ' MD, ' + F.depth(p.tvd) + ' TVD, ' + (_fin(p.inc) ? F.fmt(p.inc, 1, 1) + '\u00b0' : '') : ''));
        inner = (p.strings || []).filter(function (x) { return x.role === 'tubing' && x.row; }).map(function (x) { var h = x.inside ? _str(_M(), x.inside) : null; return x.name + (h ? ', inside ' + h.name : '') + ': ' + x.row.name + ' (row ' + x.row.n + ')'; });
        if (inner.length) out.push(inner.join(', '));
        cas = (p.casing || []).slice().reverse().map(function (c) { return (_fin(c.od_in) ? F.sizeName(c.od_in) : c.name) + (c.cement ? ' cemented' : ''); });
        if (cas.length) out.push('inside ' + cas.join(', ')); else if (p.open) out.push('open hole' + (_fin(p.open.dia_in) ? ' ' + F.sizeName(p.open.dia_in) : ''));
        if (p.perf) out.push((p.perf.name || 'Perforations') + ' ' + p.perf.status);
        if (p.plug) out.push(p.plug.name || 'Plug');
        if (p.form) out.push(p.form.name);
        return out.filter(Boolean).join(' \u00b7 ');
    }
    function _probeAt(ev) {
        var el = $('wsb_probe'), box = $('wsb_draw'), hair = $('wsb_hair'), t = ev ? ev.target : null, q = null;
        if (!el || !ST.lay) return false;
        if (box && t && typeof box.contains === 'function' && box.contains(t)) q = _mdAt(ev.clientX, ev.clientY);
        if (!q) { if (hair) hair.style.display = 'none'; if (ev && (ev.type === 'click' || ev.pointerType !== 'touch')) _probeSay(ev.type === 'click' ? PROBE_NONE : (ST.probe ? PROBE_TOUCH : _probeHint()), ev.type !== 'click' && !ST.probe); return false; }
        _probeSay(_probeText(q.md), false);
        _ov(hair, q.md, '');
        return true;
    }
    // the zoom on the drawing now; the whole-well drawing has the height of the room, so its zoom is measured against the drawing at 100 %
    function _effZoom(M) {
        if (!ST.fit || !ST.lay || !_hasContent(M)) return ST.zoom;
        var D = _D(), o = _drawOpts(M), h = 0, k = [_isTrue(M), o.width, o.exag].join();
        if (ST.full1 && ST.full1.M === M && ST.full1.k === k) return ST.full1.h > 0 ? Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, ST.lay.height / ST.full1.h)) : 1;
        delete o.height; o.zoom = 1;
        try { h = _isTrue(M) ? D.trueView(M, _ctx(), o).height : D.map(M, _ctx(), o).height; } catch (e) { h = 0; }
        ST.full1 = { M: M, k: k, h: h };      // once per model and width
        return h > 0 ? Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, ST.lay.height / h)) : 1;
    }
    // zoom to z with the depth under (cx, cy) client px (left out: the middle of the box) kept where it is
    function _zoomTo(z, cx, cy) {
        var box = $('wsb_draw'), L = ST.lay, r = null, md = null, p;
        if (box && L) { try { r = box.getBoundingClientRect(); } catch (e) { r = null; } }
        if (r && r.height > 0) {
            if (!_fin(cx) || !_fin(cy)) { cx = r.left + (box.clientWidth || r.width) / 2; cy = r.top + (box.clientHeight || r.height) / 2; }
            p = _ptXY(cx, cy, false);
            md = p ? (L.tv ? L.mdAt(p.x, p.y) : L.map.mdOf(p.y)) : null;
        }
        ST.fit = false; ST.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
        _paint('zoom');
        if (r && _fin(md) && ST.lay) {
            var q = ST.lay.tv ? ST.lay.map.xyOf(md) : { x: null, y: ST.lay.map.yOf(md) };
            if (q) { box.scrollTop = Math.max(0, q.y - (cy - r.top)); if (q.x !== null) box.scrollLeft = Math.max(0, q.x - (cx - r.left)); }
        }
    }
    function _zoomStep(k) {
        var z = _effZoom(_M()), i;
        if (k > 0) { for (i = 0; i < ZOOMS.length; i++) if (ZOOMS[i] > z * 1.001) return _zoomTo(ZOOMS[i]); return _zoomTo(ZOOM_MAX); }
        for (i = ZOOMS.length - 1; i >= 0; i--) if (ZOOMS[i] < z * 0.999) return _zoomTo(ZOOMS[i]);
        return _zoomTo(ZOOM_MIN);
    }
    function _showViews() {
        var d = $('wsb_view_drawing'), v = $('wsb_views');
        if (d) d.style.display = ST.view === 'drawing' ? '' : 'none';
        if (v) Array.prototype.slice.call(v.children || []).forEach(function (p) { p.style.display = p.getAttribute('data-wsb-view') === ST.view ? '' : 'none'; });
    }
    // ── what the help beside the page reads (docs/UI-PLAN.md 3.13) ──
    // A field of this page has a data mark instead of an id. The help knows fields by their id, so each gets one from its place and its mark; the repeated fields of
    // a table or a list are counted: wsb_w_c_shoe_2 is the shoe of the second string. The painters drop an id again, so it is set when a field is used or looked for.
    var ZONES = [['#wsb_side', 'r'], ['#wsb_rail', 'l'], ['#wsb_dlg', 'd'], ['#wsb_facts', 'b'], ['[data-wsb-view="well"]', 'w'], ['[data-wsb-view="tally"]', 't'], ['[data-wsb-view="sheet"]', 's'], ['[data-wsb-view="assemblies"]', 'a'], ['#wsb_vm', 'v']];
    var NEW_IDS = { ck: 'c.kind', kind: 'c.kind', size: 'c.size', pipe: 'c.size', wt: 'c.wt', grade: 'c.grade', top: 'c.top', shoe: 'c.shoe', bot: 'c.shoe', hole: 'c.hole', toc: 'c.toc', dia: 'oh.dia', td: 'oh.td' };
    function _names() {
        var root = $('wsb_root'), n = {}, plain = ST.dlg && ST.dlg.key === 'addstring' && $('wsb_dlg') && !$('wsb_dlg').querySelector('[data-k="what"]') ? $('wsb_dlg') : null;
        if (!root || typeof root.querySelectorAll !== 'function') return;
        Array.prototype.slice.call(root.querySelectorAll('[data-k],[data-at],[data-vw]')).forEach(function (e) {
            if (!/^(?:input|select|textarea)$/i.test(e.tagName) || (e.id && !/^wsb_[a-z]_/.test(e.id))) return;
            var z = ZONES.filter(function (x) { return e.closest(x[0]); })[0], k = e.getAttribute('data-k'), at = (e.getAttribute('data-at') || '').split('|'), many = false, id;
            if (!z) return;
            if (k === null) { k = e.getAttribute('data-vw') || at[0] + (at[2] ? '.' + at[2] : ''); many = /^(?:row|conn|test|func|pic|sign)$/.test(at[0]); }
            // a form for one more string, line or interval: its fields go with those of the table, which stand in the help
            if (z[1] === 'w') k = k.replace(/^n\./, function () { many = true; return 'l.'; }).replace(/^nl\./, function () { many = true; return 'ln.'; }).replace(/^a\.(\w+)$/, function (m, w) { return NEW_IDS.hasOwnProperty(w) ? NEW_IDS[w] : m; });
            else if (z[1] === 'd' && plain) k = k === 'bot' && plain.querySelector('[data-k="dia"]') ? 'oh.td' : (NEW_IDS.hasOwnProperty(k) ? NEW_IDS[k] : k);
            if (/^(?:c|oh)\./.test(k) && !/^c\.s\d/.test(k)) { z = ['', 'w']; if (/^c/.test(k)) { many = true; n['wsb_w_' + k.replace('.', '_')] = n['wsb_w_' + k.replace('.', '_')] || 1; } }
            id = 'wsb_' + z[1] + '_' + k.split(/[.:]/).filter(function (p) { var i = /^(?:[a-z]{1,2})?\d+$/.test(p); if (i) many = true; return !i; }).join('_').replace(/[^\w]+/g, '_');
            n[id] = (n[id] || 0) + 1;
            if (many || n[id] > 1) id += '_' + n[id];
            if (e.id !== id) e.id = id;
        });
        _dlgMark();
    }
    // the form for a string inside the tubing also makes the injection string, which has its own help
    function _dlgMark() {
        var dlg = $('wsb_dlg'), what = dlg && ST.dlg && ST.dlg.key === 'addstring' ? dlg.querySelector('[data-k="what"]') : null;
        if (what && dlg.firstChild) dlg.firstChild.setAttribute('data-help', what.value === 'inj' ? 'injection' : 'inside');
    }
    // The page opens the list of checks beside the drawing by itself: until the side panel is used, ? means the drawing
    function _helpMarks(own) {
        if (own !== undefined) ST.sideHelp = own;
        var side = $('wsb_side'), strs = $('wsb_strs'), dt = $('wsb_vt_drawing'), dv = $('wsb_view_drawing'), at = ST.view, M = _M();
        // a row was picked in the drawing and its panel stands beside it: that panel is what the user goes on with
        var row = at === 'drawing' && !ST.dlg && SP && SP.id() === 'row' && _selRows(M, _sid(M)).length > 0 && _sideIs(M);
        if (dv) dv.setAttribute('data-help', row ? 'row' : 'drawing');
        if (dt) dt.setAttribute('data-help', _hasContent(_M()) ? 'drawing' : 'quick');      // an empty well: the first steps
        if (strs) strs.setAttribute('data-help', at);
        if (row) at = 'row';
        if (side) Array.prototype.slice.call(side.querySelectorAll('[role="tab"]')).forEach(function (b) { b.setAttribute('data-help', ST.sideHelp ? b.getAttribute('data-wts-tab') : at); });
    }
    function _dlgHelp(key, arg) {
        var e = key === 'addstring' && arg && arg.edit ? _str(_M(), arg.edit) : null;
        if (e) return e.inject ? 'injection' : (e.in ? 'inside' : 'well');
        return key === 'addstring' ? (arg === 'inner' || (arg && arg.inner) ? 'inside' : 'well') : ({ start: 'quick', describe: 'quick', startcasing: 'quick', tallypaste: 'tally', asmsave: 'add' })[key] || 'well';
    }

    function _paint(why) {
        var root = $('wsb_root');
        if (!root || !_ready() || !$('wsb_tb')) return;
        var sig = _focusSig(root), M = _M();
        ST.why = why;
        try {
            _syncToolbar(M); _syncCmd(M);
            if (why !== 'zoom') { if ((why !== 'select' && why !== 'view') || (why === 'select' && _nested(M))) _paintKpis(M); else _paintFit(M); }
            _paintAsk(); _paintHelp();
            _showViews();
            if (why !== 'zoom' && why !== 'select') _frame(); else if (why === 'select') _foldStrs();
            _paintDraw(M);
            if (ST.fit && $('wsb_zoom')) $('wsb_zoom').textContent = _cnt(Math.round(_effZoom(M) * 100)) + ' %';
        } catch (e) { _log('paint', e); ST.msg = { text: 'The schematic could not be drawn. Nothing was lost: the stored schematic is unchanged.', kind: 'error' }; }
        _extRender(why);
        ST.why = '';
        _showMsg(); _helpMarks();
        _refocus(root, sig);
    }

    // ── the default modules of this wave: the row panel and the Tally view ─────────────────────────────────
    function _sizeIn(text, F) {       // a diameter typed in a cell: a bare number is in the display unit, anything else must read as a size
        var v = F.num(text), p = (v !== null && _fin(v)) ? F.parseSize(text + (F.metric() ? ' mm' : ' in')) : F.parseSize(text);
        return p ? p.in : null;
    }
    // the panel's rows: the row a field was drawn for (rowId), else the selection
    function _rowInfo(a, rowId) {
        var S = _S(), M = a.M(), sel = a.sel(), id = rowId || (sel.length ? sel[0] : null), f = (M && id) ? S.find(M, id) : null;
        if (!f) return null;
        if (f.type !== 'row') return { f: f, M: M };
        var d = S.depths(M, a.ctx()).byString[f.sid], s = _str(M, f.sid), ids = rowId ? [rowId] : _selRows(M, f.sid);
        return { f: f, M: M, s: s, d: d ? d.rows[f.i] : null, ids: ids.length ? ids : [f.obj.id] };
    }
    // a refused value: the message goes to the page message and to the note line under the field, which is in sight where the edit was
    // made (the page message may be scrolled away on a phone; review WSB-M2). During a press both wait for its end (_release).
    function _refuse(el, text, shown) {
        if (!text) return;
        if (!shown) _flash(text, 'error');
        if (ST.down && $('wsb_root')) { ST.noteLater = { el: el, text: String(text) }; return; }
        _noteAt(el, String(text));
    }
    function _noteAt(el, text) {
        var fl = (el && el.isConnected !== false && typeof el.closest === 'function') ? el.closest('.wsb-f') : null, n = fl ? fl.querySelector('.wsb-f-n') : null;
        if (!n) return;
        n.textContent = text.length > 300 ? text.slice(0, 297) + '\u2026' : text;
        if (n.classList) n.classList[text ? 'add' : 'remove']('wsb-f-err');
    }
    // the row a control in the panel belongs to (data-row on the panel block), or null when the panel shows no single row
    function _rowOf(el) { var b = (el && typeof el.closest === 'function') ? el.closest('[data-row]') : null; return b ? b.getAttribute('data-row') : null; }
    function _rowHtml(a) {
        var I = _rowInfo(a), key = !I ? 'none' : (I.f.type !== 'row' ? 'item:' + I.f.obj.id : (I.ids.length > 1 ? 'rows:' + I.ids.join(',') : 'row:' + I.f.obj.id));
        return '<div class="wsb-rowp" data-wsb-key="' + esc(key) + '"' + (key.indexOf('row:') === 0 ? ' data-row="' + esc(I.f.obj.id) + '"' : '') + '>' + _rowBody(a, I) + '</div>';
    }
    function _rowBody(a, I) {
        var F = a.fmt, ui = a.ui;
        if (!I) return '<p class="wsb-hint">Select a row in the drawing or in the tally to edit it here.</p>';
        var f = I.f, o = f.obj;
        if (f.type !== 'row') {
            var what = { string: 'String', perf: 'Perforation interval', plug: 'Plug', form: 'Formation', mark: 'Reference depth', line: 'Line', asm: 'Assembly record' }[f.type] || 'Item';
            var at = f.type === 'mark' ? o.md_ft : o.top_ft;
            return '<div class="wsb-rowh">' + esc(what) + ': ' + esc(o.name || o.kind || o.id) + '</div>' + (_fin(at) ? '<div class="wsb-rowd">' + esc(f.type === 'string' ? 'Top' : 'Depth') + ' ' + esc(F.depth(at)) + '</div>' : '') +
                '<p class="wsb-hint">' + (f.type === 'string' ? 'The rows of this string are in the tally; pick one to edit it.' : 'Its depths and name are edited with the well data.') + '</p>' + (DEL_OP[f.type] ? '<div class="wsb-btns">' + ui.btn('Delete', 'itemdel') + '</div>' : '');
        }
        var L = _L(), e = L ? L.entry(o.kind) : null, lu = F.lab('length', 'ft'), su = F.lab('lengthSmall', 'in'), many = I.ids.length > 1;
        var h = '<div class="wsb-rowh">' + (many ? esc(_plural(I.ids.length, 'row', 'rows') + ' selected on ' + I.s.name) : 'Row ' + (f.i + 1) + ' of ' + esc(I.s.name) + ': ' + esc((e && e.name) || o.kind)) + '</div>';
        if (!many) {
            h += (I.d ? '<div class="wsb-rowd">' + esc(F.depth(I.d.top)) + ' to ' + esc(F.depth(I.d.bot)) + '</div>' : '') +
                ui.field('Name', o.name, { k: 'name', maxlength: 80 }) +
                ui.field('Length (' + lu + ')', F.cellDepth(o.len_ft), { k: 'len_ft', type: 'num', maxlength: 24, note: o.lenNom ? '\u2248 a placeholder: enter the real length' : (o.lens_ft ? 'the sum of its measured joints' : '') }) +
                ui.field('OD (' + su + ')', _fin(o.od_in) ? F.cellNum(o.od_in, 'lengthSmall') : '', { k: 'od_in', type: 'size', maxlength: 24, aria: 'Outside diameter (' + su + ')', placeholder: 'blank', note: '' }) +
                ui.field('ID (' + su + ')', _fin(o.id_in) ? F.cellNum(o.id_in, 'lengthSmall') : '', { k: 'id_in', type: 'size', maxlength: 24, aria: 'Inside diameter (' + su + ')', placeholder: 'blank', note: '' });
        }
        h += '<div class="wsb-btns">' + ui.btn('Move up', 'rowup') + ui.btn('Move down', 'rowdown') + ui.btn('Duplicate', 'rowdup') + ui.btn('Delete', 'rowdel') + '</div>';
        if (!many && _isPipe(o.kind)) h += '<p class="wsb-hint">A run of pipe fills the space between other rows, so it is not moved to a depth: change its length, or move the rows around it.</p>';
        else if (!many) h += '<div class="wsb-moveto">' + ui.field('Move to depth (' + lu + ')', '', { k: 'moveto', type: 'depth', maxlength: 24, placeholder: I.d ? F.cellDepth(I.d.top) : '', note: '' }) + ui.btn('Move', 'rowmove') + '</div>';
        return h;
    }
    function _rowMove(a, el) {
        var F = a.fmt, rid = _rowOf(el), I = rid ? _rowInfo(a, rid) : null, blk = rid ? el.closest('[data-row]') : null, inp = blk ? blk.querySelector('[data-k="moveto"]') : null;
        if (!I || I.f.type !== 'row' || !inp) return true;
        var txt = String(inp.value == null ? '' : inp.value).trim(), q = txt === '' ? null : F.qty(txt, 'length');
        if (!q || q.cat !== 'length' || !_fin(q.v) || q.v < 0) { inp.setAttribute('aria-invalid', 'true'); _refuse(inp, 'Give the depth as a number, with its unit if you like (' + (F.metric() ? 'm' : 'ft or m') + ').'); return true; }
        var r = dropAt({ id: I.f.obj.id }, q.v);
        if (r && r.ok === false) { inp.setAttribute('aria-invalid', 'true'); _refuse(inp, ST.msg && ST.msg.text, true); }
        return true;
    }
    function _rowAct(name, el, a) {
        var S = _S(), F = a.fmt, I = _rowInfo(a);
        if (name === 'itemdel') { _delSel(); return true; }
        if (!/^row(up|down|dup|del|move)$/.test(name)) return false;
        if (!I || I.f.type !== 'row') return true;
        var M = I.M, sid = I.f.sid, ids = I.ids, nm = ids.length > 1 ? _plural(ids.length, 'row', 'rows') : I.f.obj.name, o = { fmt: F, mode: _mode(M) };
        if (name === 'rowup') a.commit(S.op.moveBy(M, sid, ids, -1, o), 'Move ' + nm + ' up');
        else if (name === 'rowdown') a.commit(S.op.moveBy(M, sid, ids, 1, o), 'Move ' + nm + ' down');
        else if (name === 'rowdup') a.commit(S.op.duplicate(M, sid, ids, o), 'Duplicate ' + nm);
        else if (name === 'rowdel') a.commit(S.op.deleteRows(M, sid, ids, o), 'Delete ' + nm);
        else _rowMove(a, el);
        return true;
    }
    function _rowBind(root, a) {
        if (!root || typeof root.addEventListener !== 'function') return;
        root.addEventListener('change', function (ev) {
            var t = ev && ev.target, k = t && typeof t.getAttribute === 'function' ? t.getAttribute('data-k') : null;
            if (!k || k === 'moveto') return;
            // the row the field was drawn for, never "whatever is selected now" (a selection change replaces the panel: data-wsb-key)
            var S = _S(), F = a.fmt, rid = _rowOf(t), I = rid ? _rowInfo(a, rid) : null;
            if (!I || I.f.type !== 'row') return;
            var o = I.f.obj, txt = String(t.value == null ? '' : t.value).trim(), patch = {}, v, what = 'the name';
            var bad = function (msg) { t.setAttribute('aria-invalid', 'true'); _refuse(t, msg); };
            var same = function (x, y) { return _fin(x) && _fin(y) && Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y)); };
            t.removeAttribute('aria-invalid');
            if (k === 'name') { if (txt === o.name) return; patch.name = txt.slice(0, 80); }
            else if (k === 'len_ft') {
                v = F.num(txt); what = 'the length';
                if (txt === t.getAttribute('value') && txt !== '') { if (!o.lenNom) return; v = F.dv(o.len_ft, 'length'); }
                if (v === null) return bad('A row needs a length: type a number.');
                if (!_fin(v) || v < 0) return bad('That is not a length in the number format of the app.');
                patch.len_ft = F.fromDisp(v, 'length');
                if (same(patch.len_ft, o.len_ft) && !o.lenNom) return;      // retyping a placeholder length confirms it, anything else equal is no change
            } else if (k === 'od_in' || k === 'id_in') {
                what = k === 'od_in' ? 'the outside diameter' : 'the inside diameter';
                if (txt === '') { if (!_fin(o[k])) return; patch[k] = null; }
                else { v = _sizeIn(txt, F); if (v === null) return bad('That is not a size: write it as ' + (F.metric() ? '88.9 mm or 3-1/2".' : '3-1/2, 3.5 in or 88.9 mm.')); if (same(v, o[k])) return; patch[k] = v; }
            } else return;
            if (!a.commit(S.op.updateRow(I.M, I.f.sid, o.id, patch, { fmt: F, mode: _mode(I.M) }), 'Change ' + what + ' of ' + o.name)) { t.setAttribute('aria-invalid', 'true'); _refuse(t, ST.msg && ST.msg.text, true); }
        });
        root.addEventListener('keydown', function (ev) {
            var t = ev && ev.target;
            if (ev.key === 'Enter' && t && typeof t.getAttribute === 'function' && t.getAttribute('data-k') === 'moveto') { ev.preventDefault(); _rowMove(a, t); }
        });
    }
    function _num(F, v, cat, lo, hi) { return _fin(v) ? F.fmt(F.dv(v, cat), lo, hi) : DASH; }
    function _dia(F, v) { return _fin(v) ? (F.metric() ? F.fmt(F.dv(v, 'lengthSmall'), 1, 1) : F.fmt(v, 0, 3)) : DASH; }
    // rep: the report's cells (a placeholder length is a plain number, marked in the item text, so an export reads it as a number)
    function _tallyCells(F, r, first, rep) {
        return [first, { text: r.name + (rep && r.lenNom ? ' (\u2248 length)' : '') }, { text: _num(F, r.top, 'length', 2, 2), num: true }, { text: _num(F, r.bot, 'length', 2, 2), num: true },
                { text: (r.lenNom && !rep ? '\u2248 ' : '') + _num(F, r.len, 'length', 2, 2), num: true }, { text: _dia(F, r.od), num: true }, { text: _dia(F, r.id_in), num: true }, { text: r.jointsText || '' }];
    }
    function _tallyHead(F) {
        var lu = F.lab('length', 'ft'), su = F.lab('lengthSmall', 'in');
        return ['#', 'Item', 'Top (' + lu + ')', 'Bottom (' + lu + ')', 'Length (' + lu + ')', 'OD (' + su + ')', 'ID (' + su + ')', 'Joints'];
    }
    function _tallyHtml(a) {
        var S = _S(), F = a.fmt, ui = a.ui, M = a.M(), sid = a.sid(), s = sid ? _str(M, sid) : null, sel = a.sel();
        if (!s) return '<p class="wsb-hint">' + (_hasContent(M) ? 'Pick a string above to see its tally.' : 'The tally lists the rows of the active string once there is one.') + '</p>';
        var rows = S.tally(M, sid, { joints: false });
        if (!rows.length) return '<p class="wsb-hint">' + esc(s.name) + ' has no rows yet.</p>';
        return '<div class="wsb-cap">' + esc(s.name) + ': ' + esc(_plural(rows.length, 'row', 'rows')) + ', bottom at ' + esc(F.depth(rows[rows.length - 1].bot)) + '</div>' +
            ui.table(_tallyHead(F), rows.map(function (r) {
                var on = sel.indexOf(r.id) !== -1;
                return { cls: 'wsb-tr' + (on ? ' wsb-on' : ''), attr: { 'data-act': 'pick', 'data-id': r.id },
                         cells: _tallyCells(F, r, { html: '<button type="button" class="wsb-lnk" data-act="pick" data-id="' + esc(r.id) + '" aria-pressed="' + on + '" aria-label="Select row ' + r.n + ': ' + esc(r.name) + '">' + r.n + '</button>' }) };
            }), { cls: 'wsb-tally' });
    }
    function _tallyAct(name, el, a) {
        if (name !== 'pick') return false;
        var id = el.getAttribute('data-id');
        if (id) a.select([id]);
        return true;
    }
    // ── the checks list (side): by severity, with the fixes of the engine, dismiss and "show dismissed" ──
    var SEV = [['error', 'Errors', 'wsb-bad', '\u2717'], ['warn', 'Warnings', 'wsb-mid', '\u26a0'], ['note', 'Notes', '', '\u2022']];
    function _fixes(c) { if (c.code === 'INNER_ASK' && !_canInner()) return []; return Array.isArray(c.fixes) && c.fixes.length ? c.fixes : (c.fix ? [c.fix] : []); }
    function _checkItem(a, c) {
        var F = a.fmt, ui = a.ui, k = esc(c.key), h = '<li class="wsb-ck' + (c.ignored ? ' wsb-ign' : '') + '" data-wsb-key="ck:' + k + '">';
        h += (c.rows && c.rows.length) || (c.at && c.at.id) ? '<button type="button" class="wsb-lk" data-act="chkgo" data-id="' + k + '">' + esc(c.text) + '</button>' : '<span>' + esc(c.text) + '</span>';
        var fx = _fixes(c), ask = fx.filter(function (f) { return f.ask && f.ask.what === 'distance'; });
        if (!c.ignored && fx.length) {
            h += '<div class="wsb-ckf">' + (ask.length ? ui.field('Distance above (' + F.lab('length', 'ft') + ')', F.cellDepth(ask[0].ask.default_ft), { k: 'dist', type: 'num', maxlength: 16, note: '' }) : '') +
                fx.map(function (f, i) { return ui.btn(f.ask ? String(f.label).replace(/ [\d.,\s\u00a0\u202f]+(ft|m) above /, ' this far above ').replace(/ \(a default.*\)$/, '') : f.label, 'chkfix', { v: String(i), cls: 'wsb-sm' }).replace('data-act', 'data-id="' + k + '" data-act'); }).join(' ') + '</div>';
        }
        return h + '<button type="button" class="wsb-lk wsb-dis" data-act="' + (c.ignored ? 'chkback' : 'chkoff') + '" data-id="' + k + '" aria-label="' + esc((c.ignored ? 'Bring back: ' : 'Dismiss: ') + c.text) + '">' + (c.ignored ? 'Bring back' : 'Dismiss') + '</button></li>';
    }
    function _checksHtml(a) {
        var M = a.M(), all = _checks(M), h = '';
        if (!_hasContent(M)) return '<p class="wsb-hint">The checks appear here once there is a string.</p>';
        if (!all) return '<p class="wsb-hint">The checks are not available.</p>';
        var live = all.filter(function (c) { return !c.ignored; }), ig = all.filter(function (c) { return c.ignored; });
        var igT = _ignText(M);
        if (!live.some(function (c) { return c.sev !== 'note'; })) h += igT ? '<p class="wsb-hint">' + esc('No other check is open. ' + igT) + '</p>' : '<p class="wsb-ok">\u2713 No open checks.</p>';
        SEV.forEach(function (s) {
            var L = live.filter(function (c) { return c.sev === s[0]; });
            if (!L.length) return;
            var ul = '<ul class="wsb-cks">' + L.slice(0, 60).map(function (c) { return _checkItem(a, c); }).join('') + '</ul>' + (L.length > 60 ? '<p class="wsb-hint">' + esc('and ' + _plural(L.length - 60, 'more', 'more')) + '</p>' : '');
            h += s[0] === 'note' ? '<details class="wsb-det" data-wsb-det="notes"' + (ST.det && ST.det.notes ? ' open' : '') + '><summary>' + esc(_plural(L.length, 'note', 'notes')) + '</summary>' + ul + '</details>'
                : '<div class="wsb-ckh ' + s[2] + '">' + s[3] + ' ' + esc(s[1] + ' (' + _cnt(L.length) + ')') + '</div>' + ul;
        });
        if (ig.length) h += '<button type="button" class="wsb-lk" data-act="chkshow" aria-expanded="' + ST.showIgn + '">' + esc((ST.showIgn ? 'Hide ' : 'Show ') + _plural(ig.length, 'dismissed check', 'dismissed checks')) + '</button>' + (ST.showIgn ? '<ul class="wsb-cks">' + ig.map(function (c) { return _checkItem(a, c); }).join('') + '</ul>' : '');
        return h;
    }
    function _checksAct(name, el, a) {
        if (!/^chk/.test(name)) return false;
        var S = _S(), M = a.M(), key = el.getAttribute('data-id'), c = (_checks(M) || []).filter(function (x) { return x.key === key; })[0];
        if (name === 'chkshow') { ST.showIgn = !ST.showIgn; _paint('view'); return true; }
        if (!c) return true;
        if (name === 'chkgo') { var ids = (c.rows && c.rows.length) ? c.rows : [c.at.id]; a.setView('drawing'); a.select(ids); _show(ids[0]); }
        else if (name === 'chkoff') a.commit(S.ignoreCheck(M, key, true, { ctx: _ctx() }), 'Dismiss a check');
        else if (name === 'chkback') a.commit(S.ignoreCheck(M, key, false), 'Bring back a check');
        else if (name === 'chkfix') {
            var i = Number(el.getAttribute('data-v')) || 0, f = _fixes(c)[i], inp = el.closest('.wsb-ckf') ? el.closest('.wsb-ckf').querySelector('[data-k="dist"]') : null;
            if (f && f.ask && inp) {
                var q = a.fmt.qty(String(inp.value).trim(), 'length');
                if (!q || q.cat !== 'length' || !(q.v >= 0)) { inp.setAttribute('aria-invalid', 'true'); _refuse(inp, 'Give the distance as a number of 0 or more.'); return true; }
                if (f.op === 'setBottom') { _landR(_endAt(M, f.args[0], f.ask.ref_ft - q.v), f.args[0], f.ask.ref_ft - q.v); return true; }
            }
            ST.stay = true;
            try { a.commit(_applyFix(M, c, i, a.fmt), f ? String(f.label).replace(/ \(a default.*\)$/, '') : 'Fix'); } finally { ST.stay = false; }
        }
        return true;
    }
    function _applyFix(M, c, i, F) { return _S().applyFix(M, c, { fix: i, fmt: F }); }
    function _landR(r, sid, md) {
        var M = _M(), s = _str(M, sid);
        if (!r.ok && r.error.code === 'WOULD_CUT' && _askCut(M, sid, md, r)) { _scrollAsk(); return; }
        commit(r, 'Land ' + (s ? s.name : 'the string') + ' at ' + _F().depth(md));
    }
    function _scrollAsk() { var e = $('wsb_ask'); try { if (e && typeof e.scrollIntoView === 'function') e.scrollIntoView({ block: 'center' }); } catch (x) { /* a convenience */ } }

    // ── the build checklist (side): what a finished schematic has, and the next step ──
    function _steps(M) {
        var S = _S(), F = _F(), m = F.metric(), cs = _checks(M) || [], strs = (M && M.strings) || [], cas = strs.filter(function (s) { return s.role === 'casing' && s.rows.length; }), inn = strs.filter(function (s) { return s.role === 'tubing' && s.rows.length; });
        var tools = 0, nom = [], blank = cs.filter(function (c) { return c.code === 'ROW_NO_SIZE'; }), open = cs.filter(function (c) { return !c.ignored && c.sev !== 'note'; }), bare = inn.filter(function (s) { return !s.inject && !(typeof S.endAssembly !== 'function' || S.endAssembly(s) > 0); })[0], ends = !bare;      // an injection string ends in its valve
        strs.forEach(function (s) { s.rows.forEach(function (r) { if (s.role === 'tubing' && !_isPipe(r.kind)) tools++; if (r.lenNom) nom.push(r.id); }); });
        var bot = inn.length ? S.depths(M, _ctx()).byString[inn[0].id].bot : null, endAt = inn.length ? (bare && bare !== inn[0] ? S.depths(M, _ctx()).byString[bare.id].bot : bot) : null, at = function (fr) { var v = Math.round(F.dv(bot * fr, 'length') / 10) * 10; return v + (m ? ' m' : ' ft'); };
        return [
            { ok: cas.length > 0, t: 'Casing strings with their shoes', b: 'Casing layouts', act: 'start', v: 'casing' },
            { ok: inn.length > 0, t: 'The tubing or test string', b: 'Add a string', act: 'addstr', v: 'tubing' },
            { ok: tools > 0, t: 'Equipment in the string', b: 'Type the first item', act: 'fill', v: bot ? 'packer at ' + at(0.9) : 'packer at ' },
            { ok: inn.length > 0 && ends, t: 'An end on every inner string (entry guide, shoe or plug)', b: 'Type it', act: 'fill', v: bot ? 'wireline entry guide at ' + Math.round(F.dv(endAt, 'length') * 100) / 100 + (m ? ' m' : ' ft') + (bare && bare !== inn[0] ? ' on string ' + (strs.indexOf(bare) + 1) : '') : '' },
            { ok: !!(M && (M.perfs.length || M.openHole)), t: 'Perforations or open hole', b: 'Type them', act: 'fill', v: 'perforate ' },
            { ok: strs.length > 0 && !nom.length, t: 'Real lengths' + (nom.length ? ': ' + _plural(nom.length, 'is still a placeholder', 'are still placeholders') : ''), b: 'Show the first', act: 'goto', id: nom[0] },
            { ok: strs.length > 0 && !blank.length, t: 'Diameters' + (blank.length ? ': ' + _plural(blank.length, 'row has', 'rows have') + ' none' : ''), b: 'Show the first', act: 'goto', id: blank.length ? blank[0].at.rowId : '' },
            { ok: !!(M && _fin(M.ref.elev_ft)), t: 'Elevation of the depth reference', b: 'Type it', act: 'fill', v: 'datum rkb ' },
            { ok: !!(M && M.doc.title && M.doc.no && M.doc.by), t: 'Title, drawing number and who drew it', b: 'Type them', act: 'fill', v: (M && !M.doc.title) ? 'title ' : ((M && !M.doc.no) ? 'drawing no ' : 'drawn by ') },
            { ok: strs.length > 0 && !open.length && !_ignText(M), t: _ignText(M) ? 'No other open check. ' + _ignText(M) : 'No open checks', b: 'Show the checks', act: 'gochecks' }];
    }
    function _stepsHtml(a) {
        var M = a.M();
        if (!_hasContent(M)) return '<p class="wsb-hint">Start with the casing or with the string; this list then shows what is still missing.</p>';
        var L = _steps(M), done = L.filter(function (x) { return x.ok; }).length, next = L.filter(function (x) { return !x.ok; })[0];
        return '<p class="wsb-rowd">' + esc(_cnt(done) + ' of ' + _cnt(L.length) + ' done' + (next ? '. Next: ' + next.t.charAt(0).toLowerCase() + next.t.slice(1) + '.' : '. The schematic is complete.')) + '</p>' +
            (next ? '<div class="wsb-btns"><button type="button" class="wsb-btn" data-act="' + next.act + '"' + (next.v != null ? ' data-v="' + esc(next.v) + '"' : '') + (next.id ? ' data-id="' + esc(next.id) + '"' : '') + '>' + esc(next.b) + '</button></div>' : '') +
            '<ul class="wsb-steps">' + L.map(function (x) { return '<li class="' + (x.ok ? 'wsb-ok' : (x === next ? 'wsb-next' : '')) + '">' + (x.ok ? '\u2713 ' : '\u25cb ') + '<span>' + esc(x.t) + '</span></li>'; }).join('') + '</ul>';
    }
    function _stepsAct() { return false; }        // its buttons are page actions

    // ── small dialogs of the shell. The wizards of the well-data module replace them by taking the same names ──
    var ADD = { tubing: ['tubing', 'tubing', 'Tubing string'], long: ['tubing', 'short', 'Second tubing string'], work: ['tubing', 'work', 'Work or test string'], casing: ['casing', 'production', 'Casing string'], liner: ['casing', 'liner', 'Liner'], tieback: ['casing', 'tieback', 'Tie-back'] };
    var CAS_KINDS = [['surface', 'Surface casing'], ['conductor', 'Conductor'], ['intermediate', 'Intermediate casing'], ['production', 'Production casing'], ['slotted', 'Slotted liner']];
    function _opt(v, t, on) { return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(t) + '</option>'; }
    function _selF(label, k, opts) { return '<label class="wsb-f"><span class="wsb-f-l">' + esc(label) + '</span><select class="wsb-in" data-k="' + k + '" aria-label="' + esc(label) + '">' + opts + '</select></label>'; }
    function _pipeOpts(types, od, wt) {
        var L = _L(), F = _F(), out = '';
        types.forEach(function (ty) {
            var o = (L.sizes(ty) || []).map(function (z) { return z.weights.map(function (w) { return _opt(ty + '|' + z.od_in + '|' + w, z.name + ', ' + _num(F, w, 'linearMass', 1, 2) + ' ' + F.lab('linearMass', 'lb/ft'), z.od_in === od && w === wt); }).join(''); }).join('');
            out += types.length > 1 ? '<optgroup label="' + (ty === 'drillpipe' ? 'Drill pipe' : 'Tubing') + '">' + o + '</optgroup>' : o;
        });
        return out;
    }
    // what the dialog is for: a kind of string (text), {inner: the string around the new one, bot} or {edit: string id}
    function _addWhat(what) { return what === 'inner' ? { inner: true } : (what && typeof what === 'object' ? what : null); }
    function _addTitle(a, what) { var w = _addWhat(what), s = w && w.edit ? _str(a.M(), w.edit) : null; return w ? (w.edit ? 'Change ' + (s ? s.name : 'the string') : 'String inside the tubing') : ''; }
    // ── a string inside the tubing: the form (plan section 19.10). ST.add holds what was typed or picked ({text, v}); a field nobody touched has its preset.
    // Limits, valves, fit and refusals are the engine's own answers to a dry run (op.addInner, innerOf, fitAt)
    function _dv(k, dflt) { var d = ST.add[k]; return d ? d.text : dflt; }
    function _innHost(M, w) { var H = _hosts(M), id = _dv('host', typeof w.inner === 'string' ? w.inner : (_sid(M) || '')), s = _str(M, id); if (s && s.in) id = s.in; return H.filter(function (x) { return x.id === id; })[0] || H[0] || null; }
    // the space inside the host over its whole length: {lim: the tightest known bore, valves: the ones that cannot close, low: the bottom of the lowest one}
    function _innRoom(M, H) {
        var S = _S(), D = S.depths(M, null).byString[H.id], base = M, r, x, f, out = { lim: null, valves: [], low: null };
        M.strings.forEach(function (s) { if (s.in === H.id) { var q = S.op.removeString(base, s.id); if (q.ok) base = q.M; } });
        r = S.op.addInner(base, { in: H.id, kind: 'work', pipe: { kind: 'ct', od_in: 0.01 }, top_ft: D.top, bot_ft: D.bot, hang: 'none', equip: false });
        if (!r.ok) return out;
        x = S.innerOf(r.M, r.sel[0], null); f = S.fitAt(r.M, _str(r.M, r.sel[0]).rows[0].id);
        if (f && f.pass) out.lim = _fin(f.pass.drift_in) ? f.pass.drift_in : f.pass.id_in;
        // pipe without a bore entered: nothing as wide as its own OD goes in (flow3-4)
        H.rows.forEach(function (q) { if (_isPipe(q.kind) && !_fin(q.id_in) && _fin(q.od_in) && (out.lim === null || q.od_in < out.lim)) out.lim = q.od_in; });
        out.valves = x.valves; D.rows.forEach(function (d) { if (x.valves.indexOf(d.id) !== -1) out.low = d.bot; });
        return out;
    }
    // the coiled tubing sizes of the coiled tubing data (WTS_ctpipe, release 6.1), read at call time; without them OD and ID are typed, as in 6.0
    function _ct() { var C = G.WTS_ctpipe; return C && Array.isArray(C.ODS) && Array.isArray(C.WALLS) && typeof C.props === 'function' ? C : null; }
    function _ctPipe(o) { var C = _ct(), p = C && o.cod && o.cwl ? C.props(Number(o.cod), Number(o.cwl)) : null; return p && p.ok && _fin(p.id_in) ? { kind: 'ct', od_in: Number(o.cod), id_in: p.id_in, wt_ppf: _fin(p.wt_ppf) ? p.wt_ppf : null } : { kind: 'ct' }; }
    function _bore3(F, v) { return F.fmt(F.dv(v, 'lengthSmall'), 0, 3) + ' ' + F.lab('lengthSmall', 'in'); }      // a wall or a small bore: 1.245 mm, not 1.2
    // the capillary sizes of Chemical Injection (WTS_chemlib), read at call time: [{key, od, id, wall, label}]
    function _caps() { var C = G.WTS_chemlib; return C && Array.isArray(C.capillary) ? C.capillary.filter(function (c) { return c && _fin(c.od) && _fin(c.id) && c.id < c.od; }) : []; }
    // the keys that make the string of the form: its kind and, for an injection string, the mark with the valve setting
    function _innKind(o) { return o.inj ? { kind: 'work', inject: { set_psi: _fin(o.set) ? o.set : null } } : { kind: o.job ? 'work' : 'tubing' }; }
    // everything the form says now: {H, room, what, size, od, id, wt, hang, top, bot, eq}
    function _innNow(M, w) {
        var H = _innHost(M, w); if (!H) return null;
        var o = { H: H, room: _innRoom(M, H) }, z, v = function (k) { return ST.add[k] ? ST.add[k].v : null; };
        o.what = _dv('what', 'vel'); if (o.what === 'inj' && !_canInject()) o.what = 'vel';
        o.job = o.what === 'ct'; o.inj = o.what === 'inj';      // an injection string is a permanent string: stored as a job string with the mark `inject`
        var ctd = _ct() ? 'ctp' : 'other';
        o.size = _dv('size', o.job ? ctd : '');
        if (o.inj ? /\||^ctp$/.test(o.size) : (/^cap:/.test(o.size) || (o.size === 'ctp' && !(o.job && _ct())))) o.size = o.job ? ctd : '';      // a size picked for another kind of string
        o.cod = _dv('cod', ''); o.cwl = _dv('cwl', '');
        z = o.size.split('|');
        o.pipe = /\|/.test(o.size) ? Object.assign({ kind: 'tubing' }, (function (p) { return p ? { od_in: p.od_in, id_in: p.id_in, wt_ppf: p.wt_ppf } : {}; })(_L().pipeSpec(Number(z[0]), Number(z[1]), 'tubing')))
            : (o.size === 'other' ? { kind: 'ct', od_in: v('dia'), id_in: v('idi'), wt_ppf: o.inj ? null : v('wt') } : (/^cap:/.test(o.size) ? (function (c) { return c ? { kind: 'ct', od_in: c.od, id_in: c.id } : {}; })(_caps().filter(function (c) { return 'cap:' + c.key === o.size; })[0]) : (o.inj ? { kind: 'ct' } : {})));
        if (o.size === 'ctp') o.pipe = _ctPipe(o);
        o.set = o.inj ? v('set') : null;
        o.hang = _dv('hang', !o.job && !o.inj && o.room.low !== null ? 'sealed' : 'wellhead');
        o.top = o.hang === 'wellhead' ? H.top_ft : (ST.add.top ? ST.add.top.v : (o.room.low !== null && !o.job ? o.room.low : null));
        o.bot = v('bot'); o.eq = o.inj ? 'bare' : _dv('eq', o.job ? 'bare' : 'tpl');
        return o;
    }
    function _innHtml(a, w) {
        var F = a.fmt, ui = a.ui, L = _L(), M = a.M(), lu = F.lab('length', 'ft'), su = F.lab('lengthSmall', 'in'), o = M ? _innNow(M, w) : null, z, lim;
        if (!o) return '<p class="wsb-hint">Add the tubing first: a velocity string, coiled tubing or an injection string hangs inside it.</p>';
        lim = o.room.lim; if (!ST.add.bot && _fin(w.bot)) { ST.add.bot = { text: F.cellDepth(w.bot), v: w.bot }; o.bot = w.bot; }
        z = (L.sizes('tubing') || []).filter(function (x) { return lim === null || x.od_in < lim - 1e-6; }).map(function (x) { return x.weights.map(function (q) { var k = x.od_in + '|' + q; return _opt(k, x.name + ', ' + _num(F, q, 'linearMass', 1, 2) + ' ' + F.lab('linearMass', 'lb/ft'), k === o.size); }).join(''); }).join('');
        if (o.inj) z = _caps().filter(function (c) { return lim === null || c.od < lim - 1e-6; }).map(function (c) { return _opt('cap:' + c.key, F.sizeName(c.od) + ' x ' + _bore3(F, c.wall) + ', ID ' + _bore3(F, c.id), 'cap:' + c.key === o.size); }).join('');
        return '<div class="wsb-form" data-wsb-form data-what="inner" data-wsb-key="inner:' + esc(o.what + o.size.replace(/^.*\|.*$|^cap:.*$/, 'list') + o.hang) + '">' +
            _selF('What', 'what', _opt('vel', 'Velocity string (permanent)', !o.job && !o.inj) + _opt('ct', 'Coiled tubing (a job)', o.job) + (_canInject() ? _opt('inj', 'Injection string (small bore)', o.inj) : '')) +
            _selF('Inside', 'host', _hosts(M).map(function (h) { return _opt(h.id, h.name, h.id === o.H.id); }).join('')) +
            _selF('Size', 'size', _opt('', 'Pick a size\u2026', o.size === '') + (o.job && _ct() ? _opt('ctp', 'Coiled tubing: pick OD and wall', o.size === 'ctp') : '') + z + _opt('other', 'Other size: type OD and ID', o.size === 'other') + _opt('none', 'Not known yet', o.size === 'none')) +
            (o.size === 'ctp' ? _selF('OD', 'cod', _opt('', 'Pick\u2026', o.cod === '') + _ct().ODS.filter(function (d) { return lim === null || d < lim - 1e-6; }).map(function (d) { return _opt(String(d), F.sizeName(d), String(d) === o.cod); }).join('')) +
                _selF('Wall', 'cwl', _opt('', 'Pick\u2026', o.cwl === '') + _ct().WALLS.map(function (t) { return _opt(String(t), _bore3(F, t), String(t) === o.cwl); }).join('')) : '') +
            (o.size === 'other' ? ui.field('OD (' + su + ')', _dv('dia', ''), { k: 'dia', type: 'size', maxlength: 24, note: '' }) + ui.field('ID (' + su + ', optional)', _dv('idi', ''), { k: 'idi', type: 'size', maxlength: 24, note: '' }) +
                (o.inj ? '' : ui.field('Weight (' + F.lab('linearMass', 'lb/ft') + ', optional)', _dv('wt', ''), { k: 'wt', type: 'num', maxlength: 24, note: '' })) : '') +
            _selF('Hangs', 'hang', [['wellhead', 'From the wellhead'], ['sealed', 'Hang-off packer, seals'], ['open', 'Hang-off tool, no seal'], ['none', 'Nothing entered']].map(function (x) { return _opt(x[0], x[1], x[0] === o.hang); }).join('')) +
            (o.hang === 'wellhead' ? '' : ui.field((o.hang === 'none' ? 'Top (' : 'Hang-off depth (') + lu + ')', _dv('top', _fin(o.top) ? F.cellDepth(o.top) : ''), { k: 'top', type: 'depth', maxlength: 24, note: '' })) +
            ui.field('End depth (' + lu + ')', _dv('bot', ''), { k: 'bot', type: 'depth', maxlength: 24, note: '' }) +
            (o.inj ? ui.field('Injection valve opens at (' + F.lab('pressure', 'psi') + ', optional)', _dv('set', ''), { k: 'set', type: 'num', maxlength: 24, note: '' }) : _selF('Equipment', 'eq', _opt('tpl', 'Velocity string template', o.eq === 'tpl') + _opt('bare', 'Bare pipe', o.eq === 'bare'))) + '</div>' +
            '<div data-wsb-live role="status">' + _innLive(a, w, o) + '</div><div class="wsb-btns">' + ui.btn('Add it', 'addgo', { pri: true }) + '</div><p class="wsb-hint">' + (o.inj ? 'Sizes in the list are the capillary sizes of the Chemical Injection page that pass the tightest known bore. The string stays in the well; the well does not flow up it.' : 'Sizes in the list are the listed tubing sizes that pass the tightest known bore. ' + (o.job && _ct() ? 'Coiled tubing ODs and walls are two lists, not a catalogue of made pipe: confirm the size against the pipe certificate. The weight is worked out from them.' : _ct() ? 'Coiled tubing has its own lists: pick it under What.' : 'Coiled tubing sizes are not listed: type OD and ID.')) + ' Undo takes the string away again.</p>';
    }
    function _innTooWide(F, M, o, f) {
        var p = f.pass || {}, by = _str(M, p.sid), lim = _fin(p.drift_in) ? p.drift_in : p.id_in;
        return (G.WTS_schem_io && G.WTS_schem_io.odName ? G.WTS_schem_io.odName(o.pipe.od_in, F) : F.sizeName(o.pipe.od_in)) + ' does not go inside ' + (by ? by.name : o.H.name) + ' (tightest bore ' + F.dia(lim) + '). Pick a smaller size.';
    }
    // the string as bare pipe between the depths given so far, for its fit and the valves it passes: {f, x, M} | {error}
    function _innDry(M, o) {
        var S = _S(), D = S.depths(M, null).byString[o.H.id], top = _fin(o.top) ? o.top : D.top, r;
        r = S.op.addInner(M, Object.assign(_innKind(o), { in: o.H.id, pipe: Object.assign({}, o.pipe, { kind: 'ct' }), top_ft: top, bot_ft: _fin(o.bot) && o.bot > top + 1 ? o.bot : Math.max(D.bot, top + 1), hang: 'none', equip: false }), { fmt: _F() });
        if (!r.ok) return { error: r.error };
        _str(r.M, r.sel[0]).rows[0].name = 'Pipe';       // the dry run's own copy: "Pipe (Velocity string, row 1)"
        return { M: r.M, x: S.innerOf(r.M, r.sel[0], null), f: S.fitAt(r.M, _str(r.M, r.sel[0]).rows[0].id, _ctx(), { fmt: _F() }) };
    }
    function _innLive(a, w, o) {
        var F = a.fmt, M = a.M(), q, h = '', say = function (kind, t) { h += '<div class="wsb-live" style="color:var(' + { bad: '--red', warn: '--yellow', ok: '--green', note: '--text2' }[kind] + ')">' + esc((kind === 'bad' ? '\u2717 ' : (kind === 'warn' ? '\u26a0 ' : (kind === 'ok' ? '\u2713 ' : ''))) + t) + '</div>'; };
        o = o || _innNow(M, w); if (!o) return '';
        q = _innDry(M, o);
        if (q.error) { if (_fin(o.top) && _fin(o.bot)) say('bad', q.error.text); else say('note', 'Fit not checked until the depths are given.'); return h; }
        if (o.size === 'ctp' && _fin(o.pipe.id_in)) say('note', 'ID ' + _bore3(F, o.pipe.id_in) + ', ' + _num(F, o.pipe.wt_ppf, 'linearMass', 2, 2) + ' ' + F.lab('linearMass', 'lb/ft') + ' (worked out from OD and wall).');
        if (!_fin(o.pipe.od_in)) say('note', 'Fit not checked: no size yet.');
        else if (q.f.verdict === 'tooWide') say('bad', _innTooWide(F, M, o, q.f));
        else say(q.f.verdict === 'passes' ? 'ok' : 'warn', q.f.text);
        if (o.size === 'other' && _fin(o.pipe.od_in) && !_fin(o.pipe.id_in)) say('note', 'No inside diameter: volumes and the flow path cannot be worked out.');
        q.x.valves.forEach(function (id) { var r = _S().find(M, id); if (r) say(o.job ? 'note' : 'warn', r.obj.name + ' (row ' + (r.i + 1) + ') cannot close on it' + (o.job ? ' while it is in.' : '.')); });
        q.x.blocks.forEach(function (id) { var r = _S().find(M, id); if (r) say('bad', r.obj.name + ' (row ' + (r.i + 1) + ') closes the bore of ' + o.H.name + ': the string cannot be run through it.'); });
        return h;
    }
    function _innGo(a, w, fm) {
        var S = _S(), F = a.fmt, M = a.M(), o = M ? _innNow(M, w) : null, bad = false, q, r, get = function (k) { return fm.querySelector('[data-k="' + k + '"]'); };
        var no = function (k, msg) { var e = get(k); if (bad) return; bad = true; if (e) e.setAttribute('aria-invalid', 'true'); _refuse(e, msg); };
        if (!o) return;
        ['size', 'cod', 'cwl', 'dia', 'idi', 'wt', 'set', 'top', 'bot'].forEach(function (k) { var e = get(k); if (e) { e.removeAttribute('aria-invalid'); _noteAt(e, ''); } });
        if (o.size === '') no('size', 'Pick a size, or \u201cNot known yet\u201d.');
        if (o.size === 'ctp') { if (!o.cod) no('cod', 'Pick the OD.'); if (!o.cwl) no('cwl', 'Pick the wall.'); if (!_fin(o.pipe.id_in)) no('cwl', 'That wall does not go with that OD.'); }
        if (o.size === 'other') {
            if (!_fin(o.pipe.od_in)) no('dia', 'Give the OD, for example ' + (o.inj ? (F.metric() ? '6.35 mm.' : '0.25 in.') : F.metric() ? '50 mm.' : '1.9 in or 50 mm.'));
            if (_dv('idi', '') !== '' && !_fin(o.pipe.id_in)) no('idi', 'That is not a diameter.');
            if (_fin(o.pipe.id_in) && !(o.pipe.id_in < o.pipe.od_in)) no('idi', 'The ID must be smaller than the OD.');
            if (!o.inj && _dv('wt', '') !== '' && !_fin(o.pipe.wt_ppf)) no('wt', 'That is not a weight.');
        }
        if (o.inj && _dv('set', '') !== '' && !_fin(o.set)) no('set', 'That is not a pressure above 0.');
        if (!_fin(o.top)) no('top', 'Give the depth it hangs at.');
        else o.room.valves.forEach(function (id) { var f = S.find(M, id), d = S.depths(M, null).byString[o.H.id].rows[f.i]; if (o.top > d.top + 1e-6 && o.top < d.bot - 1e-6) no('top', 'That depth is inside ' + f.obj.name + ': the first depth below it is ' + F.depth(d.bot) + '.'); });
        if (!_fin(o.bot)) no('bot', 'Give the depth of its end.');
        else if (_fin(o.top) && !(o.bot > o.top)) no('bot', 'The end has to be deeper than the top.');
        if (bad) return;
        q = _innDry(M, o);
        if (!q.error && _fin(o.pipe.od_in) && q.f.verdict === 'tooWide') { no(o.size === 'other' ? 'dia' : (o.size === 'ctp' ? 'cod' : 'size'), _innTooWide(F, M, o, q.f)); return; }
        r = S.op.addInner(M, Object.assign(_innKind(o), { in: o.H.id, pipe: o.pipe, top_ft: o.top, bot_ft: o.bot, hang: o.hang, equip: o.eq === 'tpl' }), { fmt: F });
        if (a.commit(r, 'Add ' + (o.job ? 'coiled tubing' : (o.inj ? 'injection string' : 'velocity string')) + ' inside ' + o.H.name + ' to ' + F.depth(o.bot))) a.close();
    }
    // ── change a tubing or work string: its name, what it hangs in, its ends and its pipe, in one step ──
    // a diameter of the form: an injection string in mm shows three decimals (ID 3.861 mm, not 3.9), as a line does
    function _diaCell(F, v, inj) { return inj && F.metric() && _fin(v) ? F.cellText(Math.round(F.dv(v, 'lengthSmall') * 1000) / 1000, 'none') : F.cellNum(v, 'lengthSmall'); }
    function _chShown(F, s) {
        var D = _S().depths(_M(), null).byString[s.id], P = s.pipe || {};
        return { name: s.name, in: s.in || '', top: F.cellDepth(s.top_ft), bot: s.rows.length ? F.cellDepth(D.bot) : '', dia: _fin(P.od_in) ? _diaCell(F, P.od_in, s.inject) : '', idi: _fin(P.id_in) ? _diaCell(F, P.id_in, s.inject) : '', wt: _fin(P.wt_ppf) ? F.cellNum(P.wt_ppf, 'linearMass') : '', grade: P.grade || '', set: s.inject && _fin(s.inject.set_psi) ? F.cellNum(s.inject.set_psi, 'pressure') : '' };
    }
    function _chHtml(a, w) {
        var F = a.fmt, ui = a.ui, M = a.M(), s = M ? _str(M, w.edit) : null, lu = F.lab('length', 'ft'), su = F.lab('lengthSmall', 'in'), v, H, x, hung;
        if (!s || s.role !== 'tubing') return '<p class="wsb-hint">That string is no longer there.</p>';
        v = _chShown(F, s); x = s.in ? _S().innerOf(M, s.id, null) : null; hung = x && x.hang.how !== 'wellhead' && !!x.hang.rowId;
        H = _hosts(M).filter(function (h) { return h.id !== s.id; });
        var f = function (label, k, ty) { return ui.field(label, _dv(k, v[k]), { k: k, type: ty, maxlength: ty ? 24 : 80, note: '' }); };
        return '<div class="wsb-form" data-wsb-form data-what="edit" data-wsb-key="edit:' + esc(s.id) + '">' + f('Name', 'name') +
            (s.in || (_canInner() && s.kind !== 'long' && s.kind !== 'short' && H.length && !_mates(M, s.id).length) ? _selF('Inside', 'in', _opt('', 'Not inside another string', _dv('in', v.in) === '') + H.map(function (h) { return _opt(h.id, h.name, _dv('in', v.in) === h.id); }).join('')) : '') +
            f((hung ? 'Hang-off depth (' : 'Top (') + lu + ')', 'top', 'depth') + f((s.in ? 'End depth (' : 'Bottom (') + lu + ')', 'bot', 'depth') + f('OD (' + su + ')', 'dia', 'size') + f('ID (' + su + ')', 'idi', 'size') + f('Weight (' + F.lab('linearMass', 'lb/ft') + ')', 'wt', 'num') + f('Grade', 'grade') + (s.inject ? f('Injection valve opens at (' + F.lab('pressure', 'psi') + ')', 'set', 'num') : '') + '</div>' +
            '<div class="wsb-btns">' + ui.btn('Change it', 'addgo', { pri: true }) + ui.btn('Remove ' + s.name, 'rmstr2', { v: s.id }) + '</div><p class="wsb-hint">' + esc('A new ' + (hung ? 'hang-off depth' : 'top') + ' keeps the end where it is' + (s.in ? ', and a new end keeps the shoe and the nipple together: the long run of pipe takes up the length' : '') + '. A new size goes to the runs of pipe that have the size of the string now. Undo takes it back.') + '</p>';
    }
    function _chGo(a, w, fm) {
        var S = _S(), F = a.fmt, M = a.M(), s = _str(M, w.edit), bad = false, patch = {}, v, P, pp, r, r2, bot = null, any = false, get = function (k) { return fm.querySelector('[data-k="' + k + '"]'); };
        if (!s) return;
        v = _chShown(F, s); P = s.pipe || {}; pp = Object.assign({}, P);
        var no = function (k, msg) { var e = get(k); if (bad) return; bad = true; if (e) e.setAttribute('aria-invalid', 'true'); _refuse(e, msg); };
        var ch = function (k) { var d = ST.add[k]; return !!d && d.text !== v[k]; };
        ['name', 'top', 'bot', 'dia', 'idi', 'wt', 'set'].forEach(function (k) { var e = get(k); if (e) { e.removeAttribute('aria-invalid'); _noteAt(e, ''); } });
        if (ch('name')) { if (!ST.add.name.text) no('name', 'A string needs a name.'); patch.name = ST.add.name.text; }
        if (ch('in')) patch.in = ST.add.in.text || null;
        if (ch('top')) { if (!_fin(ST.add.top.v)) no('top', 'Give the depth of the top.'); patch.top_ft = ST.add.top.v; }
        if (ch('bot')) { if (!_fin(ST.add.bot.v)) no('bot', 'Give the depth of the end.'); bot = ST.add.bot.v; }
        [['dia', 'od_in'], ['idi', 'id_in'], ['wt', 'wt_ppf']].forEach(function (x) { if (!ch(x[0])) return; if (ST.add[x[0]].text !== '' && !_fin(ST.add[x[0]].v)) no(x[0], x[0] === 'wt' ? 'That is not a weight.' : 'That is not a diameter.'); pp[x[1]] = ST.add[x[0]].v; patch.pipe = pp; });
        if (s.inject && ch('set')) { if (ST.add.set.text !== '' && !_fin(ST.add.set.v)) no('set', 'That is not a pressure above 0.'); patch.inject = { set_psi: ST.add.set.v }; }
        if (ch('grade')) { pp.grade = ST.add.grade.text; patch.pipe = pp; }
        if (_fin(pp.od_in) && _fin(pp.id_in) && !(pp.id_in < pp.od_in)) no('idi', 'The ID must be smaller than the OD.');
        any = Object.keys(patch).length > 0;
        if (bad) return;
        if (!any && bot === null) { a.flash('Nothing was changed.', 'info'); return; }
        r = any ? S.op.updateString(M, s.id, patch, { fmt: F, mode: 'fit' }) : { ok: true, M: M, sel: [s.id], notes: [] };
        if (r.ok && bot !== null) {
            r2 = _endAt(r.M, s.id, bot);
            if (r2.ok && s.in) { var again = S.op.updateString(r2.M, s.id, { in: _str(r.M, s.id).in || null }, { fmt: F }); if (!again.ok && again.error.code === 'OVERLAP') r2 = again; }      // a new end can meet another string in there
            r = r2.ok ? { ok: true, M: r2.M, sel: [s.id], notes: r.notes.concat(r2.notes) } : r2;
        }
        if (!r.ok && ch('top') && r.error.code === 'BAD_DEPTH') { no('top', r.error.text); return; }
        if (a.commit(r, 'Change ' + s.name)) a.close();
    }
    function _addHtml(a, what) {
        var w0 = _addWhat(what); if (w0) return w0.edit ? _chHtml(a, w0) : _innHtml(a, w0);
        var F = a.fmt, ui = a.ui, L = _L(), lu = F.lab('length', 'ft'), W = ADD[what] ? what : (what === 'openhole' ? 'openhole' : 'tubing'), A = ADD[W], h;
        if (W === 'openhole') {
            var oh = (a.M() && a.M().openHole) || {};
            if (_fin(oh.td_ft) && !ST.add.bot) ST.add.bot = { text: F.cellDepth(oh.td_ft), v: oh.td_ft };
            if (_fin(oh.dia_in) && !ST.add.dia) ST.add.dia = { text: F.cellNum(oh.dia_in, 'lengthSmall'), v: oh.dia_in };      // untouched, the field is the stored depth
            return '<div class="wsb-form" data-wsb-form data-what="openhole">' + ui.field('Hole size (' + F.lab('lengthSmall', 'in') + ')', _fin(oh.dia_in) ? F.cellNum(oh.dia_in, 'lengthSmall') : '', { k: 'dia', type: 'size', maxlength: 24, note: '' }) +
                ui.field('Total depth (' + lu + ')', _fin(oh.td_ft) ? F.cellDepth(oh.td_ft) : '', { k: 'bot', type: 'depth', maxlength: 24, note: '' }) + '</div><div class="wsb-btns">' + ui.btn('Add the open hole', 'addgo', { pri: true }) + '</div>';
        }
        var cas = A[0] === 'casing', tp = '';
        if (!cas) (L.templateKeys ? L.templateKeys() : []).forEach(function (k) { var t = L.TEMPLATES[k], kd = t.kind || 'tubing'; if (W === 'long' ? kd === 'short' : (W === 'work' ? kd === 'work' : (kd !== 'work' && kd !== 'short' && !(t.needs && t.needs.inTubing)))) tp += _opt(k, t.name); });
        h = '<div class="wsb-form" data-wsb-form data-what="' + W + '"><div class="wsb-rowh">' + esc(A[2]) + '</div>' +
            (W === 'casing' ? _selF('Kind', 'kind', CAS_KINDS.map(function (k) { return _opt(k[0], k[1], k[0] === 'production'); }).join('')) : '') +
            _selF('Size and weight', 'pipe', _pipeOpts(cas ? ['casing'] : (W === 'work' ? ['drillpipe', 'tubing'] : ['tubing']), cas ? (W === 'liner' ? 7 : 9.625) : (W === 'long' ? 2.375 : 3.5), cas ? (W === 'liner' ? 29 : 47) : (W === 'work' ? 13.3 : (W === 'long' ? 4.7 : 9.3)))) +
            ui.field('Top (' + lu + ')', W === 'liner' ? '' : F.cellText(0, 'length'), { k: 'top', type: 'depth', maxlength: 24, note: '' }) +
            ui.field((cas ? 'Shoe' : 'Bottom') + ' (' + lu + ')', '', { k: 'bot', type: 'depth', maxlength: 24, note: '' }) +
            ui.field('Joint length (' + lu + ', optional)', '', { k: 'jt', type: 'num', maxlength: 24, note: '' }) +
            (tp ? _selF('Equipment', 'tpl', _opt('', 'Bare pipe', true) + tp) : '') + '</div>' +
            '<div class="wsb-btns">' + ui.btn('Add it', 'addgo', { pri: true }) + '</div><p class="wsb-hint">Sizes and weights are the listed ones. Undo takes the string away again.</p>';
        return h;
    }
    // what a field of the form means, kept as it is typed: after a unit or number-format change the text can no longer be read as it was meant
    function _addRead(k, t) {
        var F = _F(), d = ST.add[k], q;
        if (d && d.text === t) return d.v;
        if (t === '') return null;
        if (k === 'dia' || k === 'idi') {
            // coiled tubing is named by its exact size: 50 mm stays 50 mm, it is not taken for the nearest inch size
            var w = _addWhat(ST.dlg && ST.dlg.arg), es = w && w.edit ? _str(_M(), w.edit) : null;
            if (w && (!w.edit || (es && es.pipe && es.pipe.kind === 'ct'))) { q = F.qty(t, 'lengthSmall'); if (q) return q.cat === 'lengthSmall' && _fin(q.v) && q.v > 0 && q.v <= 60 ? q.v : null; }
            return _sizeIn(t, F);
        }
        if (k === 'wt') { q = F.qty(t, 'linearMass'); return q && q.cat === 'linearMass' && _fin(q.v) && q.v > 0 ? q.v : null; }
        if (k === 'set') { q = F.qty(t, 'pressure'); return q && q.cat === 'pressure' && _fin(q.v) && q.v > 0 ? q.v : null; }
        if (!/^(top|bot|jt)$/.test(k)) return t;
        q = F.qty(t, 'length');
        return q && q.cat === 'length' && _fin(q.v) ? q.v : null;
    }
    function _addRender(a, why, arg) {
        var sec = $('wsb_dlg') ? $('wsb_dlg').querySelector('[data-wsb-ext="addstring"] .wsb-ext-b') : null;
        if (!sec || why === 'open') return;
        var gone = _addWhat(arg);
        if (gone && gone.edit && !_str(_M(), gone.edit)) { _close(true); return; }      // the string of the panel was removed
        _fill({ key: 'addstring', m: _X().addstring }, sec, arg, true);
        var inj = gone && (gone.edit ? !!_str(_M(), gone.edit).inject : _dv('what', '') === 'inj');
        if (why === 'units') Object.keys(ST.add).forEach(function (k) {
            var e = sec.querySelector('[data-k="' + k + '"]'), d = ST.add[k];
            if (e && String(e.value).trim() === d.text && _fin(d.v)) { e.value = d.text = k === 'dia' || k === 'idi' ? _diaCell(a.fmt, d.v, inj) : (k === 'wt' || k === 'set' ? a.fmt.cellNum(d.v, k === 'wt' ? 'linearMass' : 'pressure') : a.fmt.cellDepth(d.v)); }
        });
    }
    function _addBind(root, a, what) {
        var w = _addWhat(what), live = function () { var e = w && !w.edit ? root.querySelector('[data-wsb-live]') : null; if (e) e.innerHTML = _innLive(a, w); };
        if (!root || typeof root.addEventListener !== 'function') return;
        root.addEventListener('input', function (ev) {
            var t = ev.target, k = t && typeof t.getAttribute === 'function' ? t.getAttribute('data-k') : null, v;
            if (!(w ? /^(top|bot|dia|idi|wt|name|grade|set)$/ : /^(top|bot|jt|dia)$/).test(k || '')) return;
            v = String(t.value).trim(); delete ST.add[k];
            ST.add[k] = { text: v, v: _addRead(k, v) };
            if (w && w.edit && k === 'dia') _chSize(root, a, w);
            live();
        });
        if (w) root.addEventListener('change', function (ev) {      // a pick can show or hide fields, so the form is painted again with what was typed
            var t = ev.target, k = t && typeof t.getAttribute === 'function' ? t.getAttribute('data-k') : null;
            if (!t || t.tagName !== 'SELECT' || !k) return;
            ST.add[k] = { text: String(t.value), v: null };
            if (w.edit) return;
            _fill({ key: 'addstring', m: _X().addstring }, root, what, false);
            var e = root.querySelector('[data-k="' + k + '"]'); try { if (e) e.focus({ preventScroll: true }); } catch (x) { /* a convenience */ }
        });
        root.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target && /^(INPUT)$/.test(ev.target.tagName)) { ev.preventDefault(); _addAct('addgo', ev.target, a); } });
    }
    // another OD: the inside diameter and the weight nobody typed follow the pipe table, or are blank
    function _chSize(root, a, w) {
        var s = _str(a.M(), w.edit), F = a.fmt, od = ST.add.dia.v, t = _fin(od) ? _L().pipeSpec(od, null, s && s.pipe && s.pipe.kind === 'dp' ? 'drillpipe' : 'tubing') : null;
        [['idi', 'id_in', 'lengthSmall'], ['wt', 'wt_ppf', 'linearMass']].forEach(function (x) {
            var e = root.querySelector('[data-k="' + x[0] + '"]'), d = ST.add[x[0]], v = t && _fin(t[x[1]]) ? t[x[1]] : null;
            if (!e || (d && !d.auto)) return;
            e.value = v === null ? '' : F.cellNum(v, x[2]);
            ST.add[x[0]] = { text: e.value, v: v, auto: true };
        });
    }
    function _addAct(name, el, a) {
        if (name === 'rmstr2') { var sid2 = el.getAttribute('data-v'); a.close(); _rmString(sid2); return true; }
        if (name !== 'addgo') return false;
        var S = _S(), F = a.fmt, sec = el.closest('[data-wsb-ext]'), fm = sec ? sec.querySelector('.wsb-form') : null, W = fm ? fm.getAttribute('data-what') : '', bad = null, M = a.M() || S.blank();
        if (!fm) return true;
        if (W === 'inner') { _innGo(a, _addWhat(ST.dlg && ST.dlg.arg) || {}, fm); return true; }
        if (W === 'edit') { _chGo(a, ST.dlg.arg, fm); return true; }
        var get = function (k) { return fm.querySelector('[data-k="' + k + '"]'); }, val = function (k) { var e = get(k); return e ? String(e.value == null ? '' : e.value).trim() : ''; };
        var dep = function (k, need, msg) {
            var e = get(k), t = val(k), q = _addRead(k, t);
            if (e) e.removeAttribute('aria-invalid');
            if (t === '' && !need) return null;
            if (!_fin(q) || q < 0) { if (!bad) { bad = msg; e.setAttribute('aria-invalid', 'true'); _refuse(e, msg); } return null; }
            return q;
        };
        if (W === 'openhole') {
            var td = dep('bot', true, 'Give the depth the hole is drilled to.'), dia = _addRead('dia', val('dia'));
            if (!bad && dia === null) { bad = 1; get('dia').setAttribute('aria-invalid', 'true'); _refuse(get('dia'), 'Give the hole size, for example ' + (F.metric() ? '215.9 mm or 8-1/2".' : '8-1/2 or 8.5 in.')); }
            if (!bad && a.commit(S.op.setOpenHole(M, { dia_in: dia, td_ft: td }, { fmt: F }), 'Open hole to ' + F.depth(td))) a.close();
            return true;
        }
        var A = ADD[W], p = val('pipe').split('|'), L = _L(), ps = L.pipeSpec(Number(p[1]), Number(p[2]), p[0]), top = dep('top', true, 'Give the depth of the top.'), bot = dep('bot', true, A[0] === 'casing' ? 'Give the depth of the shoe.' : 'Give the depth of the bottom.'), jt = dep('jt', false, 'That is not a length.'), kind = W === 'casing' ? val('kind') : A[1], tpl = val('tpl');
        if (bad || !ps) return true;
        if (!(bot > top)) { get('bot').setAttribute('aria-invalid', 'true'); _refuse(get('bot'), 'The bottom has to be deeper than the top.'); return true; }
        // the second string stands beside the first: the pair is a long and a short string
        var W2 = M, notes = [];
        if (W === 'long') { var one = M.strings.filter(function (s) { return s.role === 'tubing' && s.kind === 'tubing' && !s.in; })[0]; if (one) { var u = S.op.updateString(M, one.id, { kind: 'long' }, { fmt: F }); if (u.ok) { W2 = u.M; notes = u.notes; } } }
        var spec = { role: A[0], kind: kind, top_ft: top, bot_ft: bot, pipe: { kind: p[0] === 'drillpipe' ? 'dp' : (W === 'liner' ? 'liner' : p[0]), od_in: ps.od_in, id_in: ps.id_in, wt_ppf: ps.wt_ppf, jt_ft: jt } };
        var r = S.op.addString(W2, spec, { fmt: F });
        if (r.ok && tpl) { var f0 = S.find(r.M, r.sel[0]), t = S.op.applyTemplate(r.M, f0.sid, tpl, { bottom_ft: bot, fmt: F, mode: _mode(M) }); if (t.ok) { t.notes = r.notes.concat(t.notes); if (!t.sel.length) t.sel = [f0.sid]; } r = t; }
        if (r.ok) r.notes = notes.concat(r.notes || []);
        if (a.commit(r, 'Add ' + A[2].charAt(0).toLowerCase() + A[2].slice(1) + ' to ' + F.depth(bot))) a.close();
        return true;
    }
    function _layHtml(a) {
        var L = _L(), Y = L.LAYOUTS || {}, n = ((a.M() && a.M().strings) || []).filter(function (s) { return s.role === 'casing'; }).length;
        return '<p class="wsb-hint">Pick the layout nearest to your well; its depths are examples to change afterwards.' + (n ? ' ' + esc('It replaces the ' + _plural(n, 'casing string', 'casing strings') + ' drawn now.') : '') + '</p><div class="wsb-cards">' +
            Object.keys(Y).map(function (k) { return '<button type="button" class="wsb-card" data-act="layuse" data-v="' + esc(k) + '"><b>' + esc(Y[k].name) + '</b><span>' + esc(Y[k].desc || '') + '</span></button>'; }).join('') + '</div>';
    }
    function _layAct(name, el, a) {
        if (name !== 'layuse') return false;
        var S = _S(), F = a.fmt, k = el.getAttribute('data-v'), y = _L().LAYOUTS[k];
        if (y && a.commit(S.op.applyLayout(a.M() || S.blank(), k, { fmt: F, metric: F.metric() }), 'Casing layout: ' + y.name)) a.close();
        return true;
    }
    function _descHtml(a) {
        var m = a.fmt.metric();
        return '<p class="wsb-hint">One item per line, as you would say it. Nothing is changed until you have seen the preview.</p><textarea class="wsb-in wsb-ta" data-k="desc" rows="8" maxlength="12000" spellcheck="false" data-no-decimal-comma aria-label="Description of the well" placeholder="' +
            esc(m ? '13-3/8" surface casing to 600 m\n9-5/8" production casing to 3000 m\ntubing 3-1/2" to 2800 m\npacker at 2700 m\nperforate 2850 to 2880 m' : '13-3/8" surface casing to 2000 ft\n9-5/8" production casing to 9800 ft\ntubing 3-1/2" to 9000 ft\npacker at 8900 ft\nperforate 9300 to 9400 ft') + '"></textarea>' +
            '<div class="wsb-btns">' + a.ui.btn('Preview', 'descgo', { pri: true }) + '</div>';
    }
    function _descAct(name, el, a) {
        if (name !== 'descgo') return false;
        var t = el.closest('[data-wsb-ext]').querySelector('textarea'), parts = String(t ? t.value : '').split(/\r\n|\r|\n/).map(function (x) { return x.trim(); }).filter(Boolean), inp = $('wsb_cmd');
        if (!parts.length) { a.flash('Type at least one line.', 'info'); return true; }
        if (inp) inp.value = parts.join('; ');
        var P = a.run(parts.join('; '));
        if (P.ok) a.close();
        return true;
    }
    // The survey box is text, and a bare depth in it means the unit it was written in. ST.sv keeps the station of every line as it is written or
    // typed (known: line text -> station; items: the lines of the box): a unit or number-format change writes the box again from these, and a
    // line nobody touched gives back its exact station, whatever the text rounds to.
    function _svLine(r) { var F = _F(), t = [F.cellText(r.md_ft, 'length'), F.fmt(r.inc_deg, 0, 6), _fin(r.azi_deg) ? F.fmt(r.azi_deg, 0, 6) : ''].join('\t'); ST.sv.known[t] = r; return t; }
    function _svRead(text) {
        var F = _F(), any = false;
        return String(text == null ? '' : text).split(/\r\n|\r|\n/).map(function (line) {
            if (!line.trim()) return { line: line };
            if (Object.prototype.hasOwnProperty.call(ST.sv.known, line)) { any = true; return { line: line, r: ST.sv.known[line] }; }
            var p = /[\t;]/.test(line) ? line.split(/[\t;]/) : line.trim().split(/\s+/);
            if (p.length === 1 && !F.dc()) p = line.split(',');
            var v = p.slice(0, 3).map(function (x) { x = x.trim(); return x === '' ? null : F.num(x); });
            if (!any && !_fin(v[0]) && /[a-z]/i.test(line)) return { line: line };      // a heading above the first station
            if (!_fin(v[0]) || !_fin(v[1]) || (v.length > 2 && v[2] !== null && !_fin(v[2]))) return { line: line, bad: true };
            any = true;
            return { line: line, r: { md_ft: F.fromDisp(v[0], 'length'), inc_deg: v[1], azi_deg: v.length > 2 ? v[2] : null } };
        });
    }
    function _svBox() { return $('wsb_dlg') ? $('wsb_dlg').querySelector('[data-wsb-ext="survey"] textarea') : null; }
    function _svHtml(a) {
        var F = a.fmt, M = a.M(), sv = M && M.survey, lu = F.lab('length', 'ft'), rows = sv ? sv.rows : [];
        if (!ST.sv) ST.sv = { known: {}, items: [] };
        return '<p class="wsb-hint">' + esc('Paste or type one station per line: measured depth (' + lu + '), inclination and azimuth (degrees). A blank azimuth takes the nearest one known.') + '</p>' +
            '<textarea class="wsb-in wsb-ta" data-k="survey" rows="10" spellcheck="false" data-no-decimal-comma aria-label="Survey stations: measured depth, inclination, azimuth">' +
            esc(rows.map(_svLine).join('\n')) + '</textarea>' +
            '<div class="wsb-btns">' + a.ui.btn('Use this survey', 'svgo', { pri: true }) + (_wpSurvey() ? a.ui.btn('Take it from Nodal Analysis', 'svimport') : '') + (sv ? a.ui.btn('Remove the survey', 'svdel') : '') + '</div>';
    }
    function _svBind(root) {
        if (root && typeof root.addEventListener === 'function') root.addEventListener('input', function (ev) { if (ev.target && ev.target === _svBox()) ST.sv.items = _svRead(ev.target.value); });
    }
    function _svRender(a, why) {
        var t = _svBox(), same = t && t.value === t.defaultValue, items = ST.sv ? ST.sv.items : [];
        if (!t || why === 'open') return;
        if (why === 'units') ST.sv = { known: {}, items: [] };      // a line written in the other unit means nothing now
        _fill({ key: 'survey', m: _X().survey }, t.closest('.wsb-ext-b'), undefined, true);
        t = _svBox();
        if (same) t.value = t.defaultValue;
        else if (why === 'units') {
            // a heading is left out: it may name the unit the depths are no longer in
            items = items.filter(function (x) { return x.r || x.bad; }).map(function (x) { return x.r ? { line: _svLine(x.r), r: x.r } : x; });
            t.value = items.map(function (x) { return x.line; }).join('\n'); ST.sv.items = items;
        }
    }
    function _svAct(name, el, a) {
        var S = _S(), M = a.M(), key = function (r) { return JSON.stringify([r.md_ft, r.inc_deg, _fin(r.azi_deg) ? r.azi_deg : null]); };
        if (name === 'svdel') { if (a.commit(S.op.setSurvey(M, null), 'Remove the survey')) a.close(); return true; }
        if (name !== 'svgo') return false;
        var t = el.closest('[data-wsb-ext]').querySelector('textarea'), rows = [], bad = null;
        _svRead(t ? t.value : '').forEach(function (x, i) {
            if (x.bad && !bad) bad = 'Line ' + (i + 1) + ' is not a station: ' + x.line.trim().slice(0, 60);
            if (x.r) rows.push({ md_ft: x.r.md_ft, inc_deg: x.r.inc_deg, azi_deg: x.r.azi_deg });
        });
        if (!bad && !rows.length) bad = 'Give at least one station.';
        if (bad) { a.flash(bad, 'error'); return true; }
        if (M && M.survey && rows.map(key).join() === M.survey.rows.map(key).join()) { a.flash('The survey is unchanged.', 'info'); a.close(); return true; }
        if (a.commit(S.op.setSurvey(M, { rows: rows, source: 'pasted' }), 'Survey of ' + _plural(rows.length, 'station', 'stations'))) a.close();
        return true;
    }
    // the survey of the Well Performance model of this well (read only), or null
    function _wpModel() { var W = G.WTS_wp_model; try { return (W && typeof W.read === 'function') ? W.read() : null; } catch (e) { return null; } }
    function _wpSurvey() { var m = _wpModel(), r = m && m.well && Array.isArray(m.well.survey) ? m.well.survey : []; return r.length ? r : null; }
    function _svImport() {
        var S = _S(), M = _M(), r = _wpSurvey();
        if (!r || !M) { _flash('The Nodal Analysis model of this well has no survey.', 'info'); return; }
        if (!r.every(function (x) { return x.length >= 3; })) { _flash('That survey is a list of measured and true vertical depths without inclinations, so the path cannot be drawn from it. Paste the stations instead.', 'error'); return; }
        if (commit(S.op.setSurvey(M, { rows: r, source: 'wellperf' }), 'Survey from Nodal Analysis')) _close(false);
    }
    function _wpImport() {
        var S = _S(), F = _F(), m = _wpModel();
        if (!m || !S.wp || typeof S.wp.importFrom !== 'function') { _flash('There is no Nodal Analysis model to read.', 'info'); return; }
        commit(S.wp.importFrom(_M() || S.blank(), m, { fmt: F }), 'Take the strings from Nodal Analysis');
    }
    // the ways to start: the wizard of the well-data module (dialog start, arg {path}) when it is loaded, else the small dialogs of this file
    var START = { casing: ['startcasing', undefined], string: ['addstring', 'tubing'], test: ['addstring', 'work'], describe: ['describe', undefined] };
    function _dlg(k) { var m = _X()[k]; return !!(m && m.slot === 'dialog'); }
    function _start(path) { if (_dlg('start')) return _open('start', { path: path }); var d = START[path]; return d ? _open(d[0], d[1]) : false; }
    // the survey editor: the well-data module (dialog well, arg {sec: 'survey'}) when it is loaded, else the dialog of this file
    function _openSurvey() { return _dlg('well') ? _open('well', { sec: 'survey' }) : _open('survey'); }
    // the start panel of an empty schematic. A dialog module may bring its own card: start: {title, text, order, arg}
    function _startCards() {
        var X = _X(), L = _L(), out = [{ o: 10, t: 'From the casing', d: 'Pick a casing layout, then add the string', act: 'start', v: 'casing' }, { o: 20, t: 'From the string', d: 'Size, weight and depth, with or without a completion', act: 'start', v: 'string' },
            { o: 30, t: 'From a test string', d: 'Drill pipe or tubing with downhole test tools', act: 'start', v: 'test' }, { o: 40, t: 'Describe it', d: 'Write or paste the well in plain words', act: 'start', v: 'describe' }];
        var m = _wpModel();
        if (m && m.well && Array.isArray(m.well.strings) && m.well.strings.length) out.push({ o: 50, t: 'From Nodal Analysis', d: 'Read the strings of the well model', act: 'wpimport', v: '' });
        _mods().forEach(function (x) {
            var s = x.slot === 'dialog' && x.m.start && typeof x.m.start === 'object' ? x.m.start : null;
            if (!s) return;
            out = out.filter(function (c) { return !(c.t === s.title || (c.act === 'dlg' && c.v === x.key) || (c.act === 'start' && START[c.v] && START[c.v][0] === x.key && !START[c.v][1])); });
            out.push({ o: _fin(s.order) ? s.order : 60, t: String(s.title || x.m.title || x.key), d: String(s.text || ''), act: 'dlg', v: x.key, id: s.arg });
        });
        return out.sort(function (a, b) { return a.o - b.o; });
    }
    // a module is registered only when no other file has taken its key (the lanes' own files load before this one)
    function _default(k, m) { var X = _X(); if (!X[k]) { m.key = k; m.builtin = true; X[k] = m; } }
    _default('row', { order: 10, slot: 'side', title: 'Selected row', html: _rowHtml, bind: _rowBind, act: _rowAct });
    _default('tally', { order: 10, slot: 'view:tally', title: 'Tally', html: _tallyHtml, act: _tallyAct });
    _default('checks', { order: 20, slot: 'side', title: 'Checks', html: _checksHtml, act: _checksAct });
    _default('steps', { order: 30, slot: 'side', title: 'Build checklist', html: _stepsHtml, act: _stepsAct });
    _default('addstring', { order: 10, slot: 'dialog', title: 'Add a string', titleOf: _addTitle, html: _addHtml, bind: _addBind, render: _addRender, act: _addAct });
    _default('startcasing', { order: 11, slot: 'dialog', title: 'Start from the casing', html: _layHtml, act: _layAct });
    _default('describe', { order: 12, slot: 'dialog', title: 'Describe the well', html: _descHtml, act: _descAct });
    _default('survey', { order: 13, slot: 'dialog', title: 'Survey', html: _svHtml, bind: _svBind, render: _svRender, act: _svAct });

    // ── the report blocks (#wsb_res) and WTS_state.schematic ───────────────────────────────────────────────
    function _rrow(label, value) { return '<div class="rrow"><span class="rl">' + esc(label) + '</span><span class="rv">' + esc(value) + '</span></div>'; }
    function _notesHtml(M) { return '<div class="info-bar" style="margin-top:8px"><b>Notes</b> ' + esc((_hasContent(M) && _figs(M).indexOf(true) !== -1 ? NOTES_TRUE : NOTES_SIMPLE) + NOTES_REST) + '</div>'; }
    // the figure follows the view that is chosen (Simple | True). On a phone it is laid out for a narrower sheet, so its text stays readable
    // when the box scales it to the screen; an export takes it at its own proportions
    function _figW() { var r = $('wsb_res'), w = r ? (r.clientWidth || 0) : 0; return (w > 0 && w < 560) ? FIG_W_PHONE : FIG_W; }
    // which drawings the report shows: the choice made for the drawing sheet (sheet.views), else the view the model is in
    function _figs(M) {
        var v = (M.sheet && M.sheet.views) || (_isTrue(M) ? 'true' : 'simple'), D = _D();
        if (!D || typeof D.trueView !== 'function') return [false];
        return v === 'both' ? [false, true] : [v === 'true'];
    }
    function _figure(M, F, tv) {
        var D = _D(), name = _title(M), W = ST.figW = _figW(), o = { theme: 'paper', compact: true, scale: 'fit', zoom: 1, width: W, height: Math.min(FIG_H, Math.floor(FIG_RATIO * W)), sel: [], fmt: F, uid: tv ? 'wsbt-' : 'wsbr-', aria: (tv ? 'Well along its path' : 'Well schematic') + (name ? ': ' + name : '') };
        if (tv && _fin(_exag(M))) o.exag = _exag(M);
        var draw = function () { return tv ? D.trueView(M, _ctx(), o) : D.svg(M, _ctx(), o); }, r = draw();
        if (r.height > FIG_RATIO * r.width) { o.height = Math.floor(FIG_RATIO * r.width); r = draw(); }
        // the shortened runs that are too low for a break mark of the drawing get the small one on the depth axis, as on the drawing sheet
        var H = G.WTS_schem_sheet;
        if (!tv && H && typeof H.rulerBreaks === 'function') { try { r = Object.assign({}, r, { svg: H.rulerBreaks(r, M, _ctx(), o) }); } catch (e) { _log('break marks', e); } }
        return r;
    }
    // "1 check was dismissed by the user and is not listed.", in the words of the drawing sheet; '' when no error or warning is dismissed
    function _ignText(M) {
        var H = G.WTS_schem_sheet, L = _checks(M), n = (L || []).filter(function (c) { return c.ignored && c.sev !== 'note'; }).length;
        return n ? (H && typeof H.ignText === 'function' ? H.ignText(n, _cnt) : _plural(n, 'check was', 'checks were') + ' dismissed by the user.') : '';
    }
    function _checkLines(M) {
        var S = _S(), out = [], col = { ok: '--green', warn: '--yellow', bad: '--red' };
        var line = function (k, t) { t = String(t); out.push('<div style="color:var(' + col[k] + ')">' + esc((k === 'ok' ? '\u2713 ' : (k === 'bad' ? '\u2717 ' : '\u26a0 ')) + (t.length > 290 ? t.slice(0, 287) + '\u2026' : t)) + '</div>'); };
        if (typeof S.checks === 'function') {
            var list = [], ran = true, igT = _ignText(M);
            try { list = _checks(M).filter(function (c) { return c && c.sev !== 'note' && !c.ignored; }); } catch (e) { _log('checks', e); list = []; ran = false; }
            if (!ran) line('warn', 'The checks could not be made.');
            else if (!list.length && !igT) line('ok', 'No open checks.');      // never a plain tick while an error or a warning is dismissed (flow2-3)
            list.slice(0, 12).forEach(function (c) { line(c.sev === 'error' ? 'bad' : 'warn', c.text); });
            if (list.length > 12) line('warn', _plural(list.length - 12, 'more check is', 'more checks are') + ' open.');
            if (ran && igT) line('warn', (list.length ? '' : 'No other check is open. ') + igT);
            return out.join('');
        }
        // this build has no engineering checks yet: say what was checked (the stored text reads without a repair) and what was not
        var v = null, n = 0, k = 0;
        try { v = S.validate(JSON.parse(ST.raw)); } catch (e2) { v = null; }
        (M.strings || []).forEach(function (s) { k++; n += s.rows.length; });
        var rest = ' The fit, order and missing-size checks are not part of this build yet.';
        if (v && v.ok) out.push('<div style="color:var(--text2)"><b>Note</b> ' + esc('No engineering checks in this build: the fit, order and missing-size checks come with a later update. The stored schematic reads without a repair (' + _plural(n, 'row', 'rows') + ' on ' + _plural(k, 'string', 'strings') + ').') + '</div>');
        else line('warn', (v ? _plural(v.errors.length, 'item was', 'items were') + ' repaired when the stored schematic was read' + (v.errors[0] ? ': ' + v.errors[0].text : '.') : 'The stored schematic could not be checked.') + rest);
        return out.join('');
    }
    // the well path in numbers: a changed survey is a changed result, whichever view is printed (review chk-3)
    function _pathHtml(M, F, s) {
        var sv = M.survey && Array.isArray(M.survey.rows) ? M.survey.rows : [], P = _ctx().path, h = '', deg = function (v) { return F.fmt(v, 0, 2) + '\u00b0'; };
        if (!sv.length) return '';
        var top = sv.reduce(function (a, r) { return r.inc_deg > a.inc_deg ? r : a; }, sv[0]), noAzi = sv.filter(function (r) { return !_fin(r.azi_deg); }).length, bot = Math.max(s.td || 0, s.stringBot || 0, s.deepestShoe || 0) || sv[sv.length - 1].md_ft;
        h = '<div class="rbox"><div class="rbox-title">Well path</div>' + _rrow('Survey stations', _cnt(sv.length)) + _rrow('Last station', F.depth(sv[sv.length - 1].md_ft)) +
            _rrow('Largest inclination', deg(top.inc_deg) + ' at ' + F.depth(top.md_ft)) + (noAzi ? _rrow('Stations with no azimuth', _cnt(noAzi)) : '');
        if (P && typeof P.tvdAt === 'function') {
            var tv = function (label, md) { var v = _fin(md) ? P.tvdAt(md) : null; return _fin(v) ? _rrow(label, F.depth(v)) : ''; }, end = typeof P.at === 'function' ? P.at(bot) : null;
            h += tv('True vertical depth at total depth', s.td) + tv('True vertical depth at the deepest shoe', s.deepestShoe) + (_nested(M) ? tv('True vertical depth at the bottom of the tubing', _tubBot(M)) : tv('True vertical depth at the bottom of the inner string', s.stringBot)) + tv('True vertical depth at the last station', sv[sv.length - 1].md_ft);
            if (end) { var c = Math.sqrt(end.n * end.n + end.e * end.e), az = Math.atan2(end.e, end.n) * 180 / Math.PI; h += _rrow('Horizontal distance from the wellhead at ' + F.depth(bot), F.len(c) + (c >= 0.5 && P.anyAzi ? ', direction ' + deg((az + 360) % 360) : '')) ; }
        } else h += '<div class="wsb-cap">The survey could not be used: depths are measured depths.</div>';
        return h + '</div>';
    }
    // one block per string inside another one (plan section 19.10): the rows are those of the sheet and the workbook (WTS_schem_io.innerRows)
    function _innerHtml(M, F) {
        var IO = G.WTS_schem_io;
        if (!_nested(M) || !IO || typeof IO.innerRows !== 'function') return '';
        return M.strings.filter(function (s) { return !!s.in && s.rows.length; }).map(function (s) {
            var t = IO.innerRows(M, s.id, _ctx(), { fmt: F });
            return t ? '<div class="rbox"><div class="rbox-title">' + esc(t.title) + '</div>' + t.rows.map(function (r) { return _rrow(r.k, r.t); }).join('') + (t.notes.length ? '<div class="wsb-cap"><b>Notes</b> ' + esc(t.notes.join(' ')) + '</div>' : '') + '</div>' : '';      // a Notes box: the reports take it, a caption they do not
        }).join('');
    }
    // a short code of everything stored of the well, so that a change that is in no table of the report (a grade, a serial number, a note) still changes the report, its
    // fingerprint and a run snapshot. Left out: how it is shown (view, sheet), the kept revisions, dismissed checks and the id counters; ids count by their
    // order only. Letters without vowels: never read as a number, a unit or a word, so it is the same in every unit system and number format
    var CODE_SKIP = { v: 1, next: 1, asmNext: 1, view: 1, sheet: 1, revs: 1, ignore: 1 }, CODE_IDS = { id: 1, 'in': 1, sid: 1, toRow: 1, grp: 1 }, CODE_ABC = 'BCDFGHJKLMNPRSTV';
    function _contentCode(M) {
        var N = G.WTS_schem_shop, ids = {}, n = 0, hex;
        if (!M || !N || typeof N.fingerprint !== 'function') return '';
        // two passes: the ids in the order the lists have, then the copy with their numbers in place of them
        (function walk(x) { if (!x || typeof x !== 'object') return; if (!Array.isArray(x)) ['id', 'grp'].forEach(function (k) { if (typeof x[k] === 'string' && !ids['$' + x[k]]) ids['$' + x[k]] = ++n; }); Object.keys(x).sort().forEach(function (k) { walk(x[k]); }); })(['strings', 'perfs', 'plugs', 'forms', 'marks', 'lines'].map(function (k) { return M[k]; }));
        function copy(x, top) {
            if (Array.isArray(x)) return x.map(function (y) { return copy(y, false); });
            if (!x || typeof x !== 'object') return x;
            var o = {};
            Object.keys(x).forEach(function (k) { if (top && CODE_SKIP[k] === 1) return; o[k] = CODE_IDS[k] === 1 && typeof x[k] === 'string' && ids['$' + x[k]] ? '#' + ids['$' + x[k]] : copy(x[k], false); });
            return o;
        }
        hex = N.fingerprint(copy(M, true));
        return /^[0-9a-f]{12}/.test(hex) ? hex.slice(0, 12).replace(/./g, function (c) { return CODE_ABC.charAt(parseInt(c, 16)); }).replace(/(....)(?=.)/g, '$1-') : '';
    }
    // the revision in the words of the drawing sheet: "A", or "A + changes, not issued"
    function _revText(M, rev) {
        var H = G.WTS_schem_sheet, X = (G.WTS_schem_ext || {}).sheet;
        try { return H.revText(M, X && typeof X.client === 'function' ? X.client() : {}).text; } catch (e) { return rev; }
    }
    function _resHtml(M) {
        var S = _S(), F = _F(), ui = UI, h = '';
        if (!_hasContent(M)) {
            return '<div class="rbox"><div class="rbox-title">Summary</div><div class="info-bar">No schematic yet: load the example or type a description in the box above.</div></div>' + _notesHtml();
        }
        var s = _sum(M), name = _title(M), lu = F.lab('length', 'ft'), code = _contentCode(M);
        _figs(M).forEach(function (tv) { h += '<div class="rbox"><div class="rbox-title">' + (tv ? 'Well along its path' : 'Well schematic') + '</div><div class="wsb-fig">' + _figure(M, F, tv).svg + '</div></div>'; });
        h += '<div class="rbox"><div class="rbox-title">Summary</div>' + _rrow('Schematic', _plural(s.strings, 'string', 'strings') + ', ' + _plural(s.rows, 'row', 'rows') + ', ' + _plural(s.tools, 'tool', 'tools')) +
            (name ? _rrow('Title', name) : '') + _rrow('Depth reference', M.ref.datum + (M.ref.name ? ' \u2014 ' + M.ref.name : '')) +
            (_fin(M.ref.elev_ft) ? _rrow('Reference elevation', F.len(M.ref.elev_ft)) : '') +
            (s.td !== null ? _rrow('Total depth', F.depth(s.td)) : '') + (s.deepestShoe !== null ? _rrow('Deepest casing shoe', F.depth(s.deepestShoe)) : '') +
            (_nested(M) ? (_tubBot(M) !== null ? _rrow('Bottom of the tubing', F.depth(_tubBot(M))) : '') : (s.stringBot !== null ? _rrow('Bottom of the inner string', F.depth(s.stringBot)) : '')) +
            _rrow('Strings', _cnt(s.strings)) + _rrow('Rows', _cnt(s.rows)) + _rrow('Tools', _cnt(s.tools)) + _rrow('Lines and cables', _cnt(s.lines)) +
            (M.perfs.length ? _rrow('Perforation intervals', _cnt(M.perfs.length)) : '') +
            M.forms.slice(0, 12).map(function (fo) { return _rrow('Formation top: ' + (fo.name || 'Formation'), F.depth(fo.top_ft)); }).join('') +
            (M.forms.length > 12 ? _rrow('More formation tops', _cnt(M.forms.length - 12)) : '') + (s.rev ? _rrow('Revision', _revText(M, s.rev)) : '') + (code ? _rrow('Content code, changes with any detail of the well', code) : '') + '</div>';
        // casing programme
        var cas = M.strings.filter(function (x) { return x.role === 'casing'; }), D = S.depths(M, _ctx());
        h += '<div class="rbox"><div class="rbox-title">Casing programme</div>';
        if (!cas.length) h += '<div class="wsb-cap">No casing strings yet.</div>';
        else {
            h += ui.table(['String', 'Size', 'Weight (' + F.lab('linearMass', 'lb/ft') + ')', 'Grade', 'Top (' + lu + ')', 'Shoe (' + lu + ')', 'Hole', 'Cement top (' + lu + ')'], cas.map(function (c) {
                var P = S.mainPipe(c), d = D.byString[c.id];
                return [{ text: c.name }, { text: _fin(P.od_in) ? F.sizeName(P.od_in) : DASH }, { text: _num(F, P.wt_ppf, 'linearMass', 2, 2), num: true }, { text: P.grade || DASH },
                        { text: _num(F, c.top_ft, 'length', 2, 2), num: true }, { text: (d && c.rows.length) ? _num(F, d.bot, 'length', 2, 2) : DASH, num: true },
                        { text: _fin(c.hole_in) ? F.sizeName(c.hole_in) : DASH }, { text: _num(F, c.toc_ft, 'length', 2, 2), num: true }];
            }), { id: 'wsb_casing' });
        }
        h += '</div>';
        // everything drawn by its depth that is in no table of rows: a change of one of them is a change of the results (review system-1)
        var WD = [], pn = S.perfNames(M), PLUG = { bridge: 'Bridge plug', cement: 'Cement plug', retainer: 'Cement retainer', sand: 'Sand fill', pbtd: 'PBTD', fish: 'Fish' }, PST = { open: 'open', squeezed: 'squeezed', planned: 'planned' }, LK = { hyd: 'Hydraulic line', elec: 'Electric cable', fibre: 'Fibre-optic line', chem: 'Chemical line' };
        var shots = function (p) { return [PST[p.status] || '', _fin(p.spf) ? F.fmt(F.metric() ? p.spf / 0.3048 : p.spf, 0, 2) + (F.metric() ? ' shots per m' : ' shots per ft') : '', _fin(p.phase) ? F.fmt(p.phase, 0, 1) + '\u00b0 phasing' : ''].filter(Boolean).join(', '); };
        var RK = (_L() && _L().ROCKS) || [], rock = function (k) { var e = Array.isArray(RK) ? RK.filter(function (x) { return x && x.key === k; })[0] : null; return (e && e.name) || k || ''; };
        M.forms.forEach(function (f) { WD.push([f.top_ft, 'Formation', f.name || '', f.bot_ft, rock(f.rock)]); });
        M.perfs.forEach(function (p) { WD.push([p.top_ft, 'Perforations', p.name || pn[p.id] || '', p.bot_ft, shots(p)]); });
        M.plugs.forEach(function (p) { WD.push([p.top_ft, PLUG[p.kind] || 'Plug', p.name || '', p.bot_ft, p.note || '']); });
        M.marks.forEach(function (p) { WD.push([p.md_ft, 'Reference depth', p.name || '', null, '']); });
        if (M.openHole && (typeof S.openHoleShown !== 'function' || S.openHoleShown(M))) WD.push([Math.min(s.deepestShoe || 0, M.openHole.td_ft), 'Open hole', _fin(M.openHole.dia_in) ? F.sizeName(M.openHole.dia_in) : '', M.openHole.td_ft, '']);
        cas.forEach(function (c) { var d = D.byString[c.id]; c.rows.forEach(function (r, i) { if (!_isPipe(r.kind)) WD.push([d.rows[i].top, r.name, 'on ' + c.name, d.rows[i].bot, r.state || '']); }); });
        M.lines.forEach(function (l) { var p = typeof S.linePath === 'function' ? S.linePath(M, l.id) : null; WD.push([p && _fin(p.top_ft) ? p.top_ft : 0, LK[l.kind] || 'Line', l.name || '', p && _fin(p.end_ft) ? p.end_ft : null, (l.side === 'R' ? 'right side' : 'left side') + ', ' + (l.clamp === 'none' ? 'no protectors' : l.clamp === 'both' ? 'protectors across couplings and at mid-joint' : l.clamp === 'mid' ? 'protectors at mid-joint' : 'protectors across couplings') + (l.ch > 1 ? ', ' + _cnt(l.ch) + ' channels' : '') + (typeof S.sizeText === 'function' && S.sizeText(l, F) ? ', ' + S.sizeText(l, F) : '')]); });
        M.strings.forEach(function (x) { if (x.inject && x.rows.length && typeof S.sizeText === 'function') { var mp = S.mainPipe(x), d = D.byString[x.id]; WD.push([d.top, 'Injection string', x.name, d.bot, S.sizeText({ od_in: mp.od_in, id_in: mp.id_in, set_psi: x.inject.set_psi }, F) || 'size not entered']); } });
        // an inner tool drawn open or closed, or with a label of its own, says so here (its sizes and depths are in the tally)
        M.strings.forEach(function (x) { if (x.role !== 'casing') x.rows.forEach(function (r, i) { if (!_isPipe(r.kind) && (r.state || r.label)) WD.push([D.byString[x.id].rows[i].top, r.name, 'on ' + x.name, D.byString[x.id].rows[i].bot, [r.state, r.label].filter(Boolean).join(', ')]); }); });
        WD.sort(function (a, b) { return a[0] - b[0]; });
        if (WD.length) h += '<div class="rbox"><div class="rbox-title">Depths in the well</div>' + ui.table(['Item', 'Name', 'Top (' + lu + ')', 'Bottom (' + lu + ')', 'State or note'], WD.slice(0, 200).map(function (x) {
            return [{ text: x[1] }, { text: x[2] || DASH }, { text: _num(F, x[0], 'length', 2, 2), num: true }, { text: _num(F, x[3], 'length', 2, 2), num: true }, { text: String(x[4] || DASH).slice(0, 120) }];
        }), { id: 'wsb_depths' }) + (WD.length > 200 ? '<div class="wsb-cap"><b>Note</b> ' + esc(_plural(WD.length - 200, 'more item is', 'more items are') + ' on the drawing.') + '</div>' : '') + '</div>';
        h += _pathHtml(M, F, s) + _innerHtml(M, F);
        // tally of the inner strings: at most TALLY_MAX rows in all, pipe runs not expanded
        // one block per inner string, named in its title (no spanning header row inside the table: an export gets plain rows of numbers
        // and each table keeps the name of its string; review WSB-M10)
        var inner = M.strings.filter(function (x) { return x.role === 'tubing'; }), left = TALLY_MAX, cut = 0, boxes = [];
        inner.forEach(function (st) {
            var t = S.tally(M, st.id, { joints: false }), rows = [];
            if (!t.length) return;
            t.forEach(function (r) { if (left > 0) { rows.push(_tallyCells(F, r, { text: String(r.n), num: true }, true)); left--; } else cut++; });
            if (!rows.length) { boxes.push({ st: st, t: t, html: '' }); return; }
            boxes.push({ st: st, t: t, html: ui.table(_tallyHead(F), rows, { id: boxes.length ? 'wsb_tally_' + (boxes.length + 1) : 'wsb_tally' }) });
        });
        if (!boxes.length) h += '<div class="rbox"><div class="rbox-title">String tally</div><div class="wsb-cap">No inner string yet.</div></div>';
        var seen = {};      // two strings of one name: the second block is "<name> (2)", so every block and export section is told apart
        boxes.forEach(function (b, i) {
            var nm = b.st.name, k = (seen[nm.toLowerCase()] = (seen[nm.toLowerCase()] || 0) + 1);
            h += '<div class="rbox"><div class="rbox-title">String tally \u2014 ' + esc(nm + (k > 1 ? ' (' + k + ')' : '') + (b.st.in && _str(M, b.st.in) ? ', inside ' + _str(M, b.st.in).name : '')) + '</div>' +
                '<div class="wsb-cap">' + esc(_plural(b.t.length, 'row', 'rows') + ', bottom at ' + F.depth(b.t[b.t.length - 1].bot)) + '</div>' + (b.html || '') +
                (i === boxes.length - 1 && cut ? '<div class="wsb-cap"><b>Note</b> ' + esc(_plural(cut, 'more row is', 'more rows are') + ' in the Tally view (this report lists ' + _cnt(TALLY_MAX) + ').') + '</div>' : '') + '</div>';
        });
        h += '<div class="rbox"><div class="rbox-title">Checks</div>' + _checkLines(M) + '</div>';
        return h + _notesHtml(M);
    }
    G.calcSchematic = function () {
        ST.calcs++;
        G.WTS_state = G.WTS_state || {};
        var res = $('wsb_root') ? $('wsb_res') : null;
        try {
            if (!_ready()) { if (res) res.innerHTML = '<div class="val-error">The Well Schematic Builder is not loaded.</div>' + _notesHtml(); return; }
            var M = _M(), s = _sum(M);
            G.WTS_state.schematic = { ok: s.has, strings: s.strings, rows: s.rows, tools: s.tools, checksOpen: s.checksOpen, rev: s.rev, td_ft: s.td, ts: Date.now() };
            if (res) res.innerHTML = _resHtml(M);
        } catch (e) {
            _log('calc', e);
            if (res) res.innerHTML = '<div class="val-error">The report of this schematic could not be built. The stored schematic is unchanged.</div>' + _notesHtml();
        }
    };

    // ── pointer drag of a selected tool along its string (plan D10: 6 px slop, a 400 ms still press on touch, no timers) ──
    function _ptXY(cx, cy, inside) {
        var c = $('wsb_canvas'), L = ST.lay, r = null;
        if (!c || !L || !_fin(cx) || !_fin(cy)) return null;
        try { r = c.getBoundingClientRect(); } catch (e) { r = null; }
        if (!r || !(r.width > 0) || !(r.height > 0)) return null;
        if (inside && (cx < r.left || cx > r.left + r.width || cy < r.top || cy > r.top + r.height)) return null;
        return { x: (cx - r.left) * L.width / r.width, y: (cy - r.top) * L.height / r.height };
    }
    function _pt(ev) { return ev ? _ptXY(ev.clientX, ev.clientY, false) : null; }
    // api.mdAt: the depth under a pointer and the inner string there (else the active one); null outside the drawing as painted
    function _mdAt(cx, cy) {
        var p = _ptXY(cx, cy, true), M = _M();
        if (!p || !M || !ST.lay) return null;
        if (ST.lay.tv) { var q = _tvMd(p); return q === null ? null : { sid: _sid(M), md: q }; }
        var md = ST.lay.map.mdOf(p.y), it = _items() || [], inner = {}, sid = null;
        (M.strings || []).forEach(function (s) { if (s.role === 'tubing') inner[s.id] = 1; });
        it.forEach(function (b) { if (b && b.type === 'row' && inner[b.sid] === 1 && p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 - 2 && p.y <= b.y1 + 2) sid = b.sid; });
        return { sid: sid || _sid(M), md: _fin(md) ? Math.max(0, md) : 0 };
    }
    // True view: the depth of the nearest point of the path, only near the well (a far press has no depth): the drawing's height is no depth here
    function _tvMd(p) {
        var L = ST.lay, md = L && typeof L.mdAt === 'function' ? L.mdAt(p.x, p.y) : null, q = _fin(md) ? L.map.xyOf(md) : null;
        return q && Math.sqrt((q.x - p.x) * (q.x - p.x) + (q.y - p.y) * (q.y - p.y)) <= TV_NEAR ? Math.max(0, md) : null;
    }
    // the boxes of the drawing as painted (same model and options → the same layout as the SVG), in drawing order
    function _items() {
        var L = ST.lay, D = _D(), M = _M();
        if (!L || L.tv) return null;                                          // the boxes belong to the simple drawing
        if (!L.items) { try { L.items = (D && M) ? (D.layout(M, _ctx(), L.o).items || []) : []; } catch (e) { _log('layout', e); L.items = []; } }
        return L.items;
    }
    // a press in the open part of a symbol (the bore of a tool or of a tubing run) finds the row by its box: the last one drawn is on
    // top. Only rows of the inner strings: a press in an annulus selects nothing (it never makes a casing the active string unasked).
    function _hitRow(ev) {
        if (!_S()) return null;
        var p = _pt(ev), it = p ? _items() : null, M = _M(), inner = {}, id = null;
        if (p && M && ST.lay && ST.lay.tv) { var md = _tvMd(p), at = md === null ? null : _S().at(M, _pairSid(M, _sid(M), md), md); return at ? at.id : null; }
        if (!it || !M) return null;
        (M.strings || []).forEach(function (s) { if (s.role === 'tubing') inner[s.id] = 1; });
        for (var i = 0; i < it.length; i++) {
            var x = it[i];
            if (x && x.id && x.type === 'row' && inner[x.sid] === 1 && p.x >= x.x0 && p.x <= x.x1 && p.y >= x.y0 && p.y <= x.y1) id = x.id;
        }
        return id;
    }
    // True view: the string inside the tubing is a thin line under a wide press band, so a press on either of the two is for the active one where it has that depth
    function _tvPick(ev, id) {
        var S = _S(), M = _M(), f = id && ST.lay && ST.lay.tv && M ? S.find(M, id) : null, md, sid, at;
        if (!f || f.type !== 'row' || !_mates(M, f.sid).length) return id;
        md = _tvMd(_pt(ev) || { x: NaN, y: NaN }); if (md === null) return id;
        sid = _pairSid(M, f.sid, md); at = sid === f.sid ? null : S.at(M, sid, md);
        return at ? at.id : id;
    }
    // bring a part into view inside the drawing box only (scrolling the page would slide it under the sticky toolbar)
    function _reveal(id) {
        var box = $('wsb_draw'), it = _items(), x = null, i;
        if (box && ST.lay && ST.lay.tv) {
            var f = _S().find(_M(), id), d = f && f.type === 'row' ? _S().depths(_M(), null).byString[f.sid].rows[f.i] : null, o = f ? f.obj : null;
            var md = d ? (d.top + d.bot) / 2 : (o && _fin(o.md_ft) ? o.md_ft : (o && _fin(o.top_ft) ? o.top_ft : null)), q = md === null ? null : ST.lay.map.xyOf(md);
            if (q) _scrollTo(q.x, q.y);
            return;
        }
        if (!box || !it) return;
        for (i = 0; i < it.length; i++) if (it[i] && it[i].id === id) x = it[i];
        var h = box.clientHeight || 0, top = box.scrollTop || 0, pad = 24;
        if (!x || !(h > 0)) return;
        if (x.y0 - pad < top) box.scrollTop = Math.max(0, x.y0 - pad);
        else if (x.y1 + pad > top + h) box.scrollTop = x.y1 + pad - h;
    }
    // a link of the page to a part of the drawing: scrolled to in the drawing box, and the box brought into the window on a page that scrolls (a phone)
    function _show(id) {
        _reveal(id);
        var box = $('wsb_draw'), pg = $('pgBody'), h = $('wsb_handle'), g = null, r, p;
        try {
            if (!box || !pg || !(box.clientHeight > 0)) return;
            g = box.querySelector('[data-wsb][data-id="' + id + '"]') || h;
            r = (h && h.offsetHeight ? h : g).getBoundingClientRect(); p = pg.getBoundingClientRect();
            if (r.top < p.top + 4 || r.bottom > Math.min(p.bottom, _fin(G.innerHeight) ? G.innerHeight : p.bottom) - 4) box.scrollIntoView({ block: 'nearest' });
        } catch (e) { /* a convenience */ }
    }
    // ── the row menu (a right click, a held press, or the handle): a small list at the pointer, closed by Esc or a press elsewhere ──
    function _ctxHtml(id) {
        var S = _S(), M = _M(), f = S.find(M, id), out = '', pipe = f && _isPipe(f.obj.kind), many = ST.sel.length > 1;
        var it = function (t, act) { return '<button type="button" role="menuitem" class="wsb-item" data-act="' + act + '">' + esc(t) + '</button>'; };
        _mods().forEach(function (x) { if (_isCtx(x)) out += '<section class="wsb-ext" data-wsb-ext="' + x.key + '"><div class="wsb-ext-b"></div></section>'; });
        if (out) return out;
        return (many ? '' : it('Edit this row', 'cxedit')) + it('Move up', 'cxup') + it('Move down', 'cxdown') + (many || pipe ? '' : it('Move to a depth\u2026', 'cxdepth')) + it('Duplicate', 'cxdup') + it('Delete', 'cxdel');
    }
    function _ctxOpen(id, cx, cy) {
        var el = $('wsb_ctx'), S = _S(), M = _M(), f = id ? S.find(M, id) : null, root = $('wsb_root'), ed = root ? root.querySelector('.wsb-ed') : null;
        if (!el || !f || f.type !== 'row' || !ed) return false;
        if (ST.sel.indexOf(id) === -1) _select([id]);
        ST.ctx2 = { id: id };
        el.innerHTML = _ctxHtml(id);
        el.style.display = '';
        _mods().forEach(function (x) {
            if (!_isCtx(x)) return;
            var sec = el.querySelector('[data-wsb-ext="' + x.key + '"]'), b = sec ? sec.querySelector('.wsb-ext-b') : null, arg = { id: id, sid: f.sid, ids: ST.sel.slice() };
            if (b) { _fill(x, b, arg); _bind(x, b, arg); }
        });
        var r = null; try { r = ed.getBoundingClientRect(); } catch (e) { r = null; }
        if (r) {
            // inside what is seen of the page: below its header (and the notch), above its lower edge; a longer menu scrolls
            var pg = ST.full ? ed : $('pgBody'), q = null, vh = _fin(G.innerHeight) ? G.innerHeight : 800, y0 = 0, y1 = vh, w, h, cs;
            try { q = pg ? pg.getBoundingClientRect() : null; if (q && q.height > 0) { y0 = Math.max(0, q.top); y1 = Math.min(vh, q.bottom); } if (ST.full && q && typeof G.getComputedStyle === 'function') { cs = G.getComputedStyle(ed); y0 += parseFloat(cs.paddingTop) || 0; y1 -= parseFloat(cs.paddingBottom) || 0; } } catch (e3) { y0 = 0; y1 = vh; }
            el.style.maxHeight = y1 - y0 > 120 ? _px(y1 - y0 - 16) : '';
            w = el.offsetWidth || 200; h = el.offsetHeight || 200;
            if (cy + h > y1 - 8) cy = y1 - 8 - h;
            cy = Math.max(y0 + 8, cy);
            el.style.left = _px(Math.max(6, Math.min((ed.clientWidth || r.width) - w - 6, cx - r.left))); el.style.top = _px(cy - r.top + (ed.scrollTop || 0));
        }
        var b1 = el.querySelector('button'); try { if (b1) b1.focus({ preventScroll: true }); } catch (e2) { /* ignore */ }
        return true;
    }
    function _ctxClose() { var el = $('wsb_ctx'), d = _doc(), had = el && d && el.contains(d.activeElement); ST.ctx2 = null; if (el) { el.innerHTML = ''; el.style.display = 'none'; } if (had) _focusDraw(); }
    function _focusDraw() { var b = $('wsb_draw'); try { if (b) b.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    function _ctxAct(name, b) {
        var c = ST.ctx2, sec = b.closest('[data-wsb-ext]'), key = sec ? sec.getAttribute('data-wsb-ext') : null, m = key ? _X()[key] : null, done = false;
        if (m && typeof m.act === 'function') { try { done = !!m.act(name, b, api()); } catch (e) { _log('module "' + key + '" act', e); done = true; } }
        _ctxClose();
        if (done || !c) return;
        if (name === 'cxedit') _openRow(c.id);
        else if (name === 'cxup' || name === 'cxdown') _rowsOp('move', name === 'cxup' ? -1 : 1);
        else if (name === 'cxdup') _rowsOp('dup');
        else if (name === 'cxdel') _delSel();
        else if (name === 'cxdepth') { _openRow(c.id); var i = $('wsb_side') ? $('wsb_side').querySelector('[data-k="moveto"]') : null; try { if (i) i.focus(); } catch (e2) { /* ignore */ } }
        else _act(name, b);
    }
    function _ctxKey(k, t) {
        if (k === 'Escape') { _ctxClose(); return true; }
        var el = $('wsb_ctx');
        if ((k !== 'ArrowDown' && k !== 'ArrowUp') || !el || !el.contains(t)) return false;
        var a = Array.prototype.slice.call(el.querySelectorAll('button')), i = a.indexOf(t) + (k === 'ArrowDown' ? 1 : -1);
        try { a[(i + a.length) % a.length].focus(); } catch (e) { /* ignore */ }
        return true;
    }
    function _dragEnd() {
        var D = ST.drag, box = $('wsb_draw');
        ST.drag = null;
        _ghostOff();
        if (box && box.classList) box.classList.remove('wsb-dragging');
        if (D && D.cap && box) { try { if (typeof box.releasePointerCapture === 'function') box.releasePointerCapture(D.pid); } catch (e) { /* already released */ } }
    }
    // the depth of a drawing point for a drag: the depth map in the Simple view, the nearest point of the path (within reach) in the True view
    function _dragMd(p, reach) {
        var L = ST.lay, md, q;
        if (!L.tv) return L.map.mdOf(p.y);
        md = L.mdAt(p.x, p.y); q = _fin(md) ? L.map.xyOf(md) : null;
        return q && Math.sqrt((q.x - p.x) * (q.x - p.x) + (q.y - p.y) * (q.y - p.y)) <= reach ? md : null;
    }
    function _yAt(md) { var L = ST.lay, q; if (!L.tv) return { x: 0, y: L.map.yOf(md) }; q = L.map.xyOf(md); return q || { x: 1e9, y: 1e9 }; }
    // where the tool would really land (the operation's own answer) and the boundary the line sits on
    function _dragSay(D) {
        var S = _S(), F = _F(), M = _M(), r = _moveRow(M, S.find(M, D.id), D.md, { fmt: F, mode: _mode(M) }), f, got = null, t = D.name + ' to ' + F.depth(D.md);
        if (!r.ok) return { text: t + ': ' + r.error.text, bad: true };
        f = S.find(r.M, D.id);
        if (f) got = S.depths(r.M, null).byString[f.sid].rows[f.i].top;
        if (_fin(got) && Math.abs(got - D.md) > 0.005) t += ', lands at ' + F.depth(got);
        return { text: t + (D.snap ? ' (' + D.snap + ')' : ''), bad: false };
    }
    function _pDown(ev) {
        ST.down = true;                                // a commit made by the blur of this press repaints when the press ends (_changed)
        if (ST.drag) _dragEnd();                       // a drag whose release was lost never carries over to this press
        ST.eat = false; ST.hold = null; ST.tell = null;
        var t = ev && ev.target;
        if (!t || typeof t.closest !== 'function' || !t.closest('#wsb_draw') || (ev.button != null && ev.button !== 0)) return;
        var grip = t.closest('[data-grip]'), touch = ev.pointerType === 'touch';
        if (!grip && t.closest('#wsb_handle')) return;
        if (ST.probe) return;
        var g = t.closest('[data-wsb="row"]'), id = grip ? grip.getAttribute('data-grip') : (g ? _tvPick(ev, g.getAttribute('data-id')) : (t.closest('[data-wsb]') ? null : _hitRow(ev))), S = _S(), M = _M();
        if (!id || !S || !M) return;
        var f = S.find(M, id), p = _pt(ev);
        if (!f || f.type !== 'row' || !p || !ST.lay) return;
        if (touch && !grip) ST.hold = { id: id, x: ev.clientX, y: ev.clientY, t0: ev.timeStamp || 0, pid: ev.pointerId };      // a held press without a move opens the row menu when it ends
        // with a mouse or a pen a tool of an inner string is dragged at once (the drag selects it); with a finger only a selected one, else the page scrolls, or after a
        // held press. A row of a casing string only when it is selected, so a casing is not moved by accident: that is said when a drag starts on it
        if (_isPipe(f.obj.kind)) return;
        if (ST.sel.indexOf(id) === -1 && _str(M, f.sid).role !== 'tubing') { if (!touch) ST.tell = { x: ev.clientX || 0, y: ev.clientY || 0, name: f.obj.name }; return; }
        var d = S.depths(M, _ctx()).byString[f.sid], row = d ? d.rows[f.i] : null, m0 = row ? _dragMd(p, 1e9) : null;
        if (!row) return;
        ST.drag = { id: id, sid: f.sid, name: f.obj.name, top: _hangRow(M, f) ? (_str(M, _str(M, f.sid).in) || {}).top_ft || 0 : d.top, md0: row.top, md: row.top, pid: ev.pointerId, grip: !!grip, free: !!grip || !touch || ST.sel.indexOf(id) !== -1, said: null, snap: '', out: false,
                    // the grab point: in the Simple view the distance on the drawing, in the True view the distance along the path (by the grip: none, the line is under the finger); in the Simple view the grip keeps its distance too, so a small slip never moves the tool the other way
                    dy: ST.lay.tv ? 0 : p.y - ST.lay.map.yOf(row.top), dm: (ST.lay.tv && !grip && _fin(m0)) ? row.top - m0 : 0,
                    edges: d.rows.filter(function (r) { return r.id !== id; }).map(function (r) { return r.top; }).concat([d.bot]),
                    rows: d.rows, x0: ev.clientX, y0: ev.clientY, t0: ev.timeStamp || 0, touch: touch, on: false, cap: false };
    }
    function _pMove(ev) {
        if (ST.down && ev && ev.pointerType !== 'touch' && ev.buttons === 0) _release();   // a press whose release never reached the page
        var D = ST.drag, F = _F(), H = ST.hold, Q = ST.tell;
        if (Q && ev && ev.buttons !== 0 && Math.abs((ev.clientX || 0) - Q.x) + Math.abs((ev.clientY || 0) - Q.y) >= DRAG_SLOP) { ST.tell = null; ST.eat = true; _flash('Select ' + Q.name + ' first, then drag it: a tool of a casing string is not moved by accident.', 'info'); }
        if (H && ev && (H.pid == null || ev.pointerId == null || ev.pointerId === H.pid) && Math.abs((ev.clientX || 0) - H.x) + Math.abs((ev.clientY || 0) - H.y) >= DRAG_SLOP) ST.hold = null;
        if (!D && ev && ev.pointerType !== 'touch' && !ST.down) { _probeAt(ev); return; }      // a hover: the line of the probe, nothing else is painted
        if (!D || !ST.lay || (D.pid != null && ev.pointerId != null && ev.pointerId !== D.pid)) return;
        if (ev.pointerType === 'mouse' && ev.buttons === 0) { _dragEnd(); return; }        // released outside the window
        var box = $('wsb_draw');
        if (!D.on) {
            var dist = Math.abs((ev.clientX || 0) - D.x0) + Math.abs((ev.clientY || 0) - D.y0), held = (ev.timeStamp || 0) - D.t0 >= LONG_MS;
            if (dist < DRAG_SLOP) return;
            if (D.touch && !held && !D.grip) { ST.drag = null; return; }                    // a swipe: the drawing scrolls
            D.on = true;
            if ($('wsb_hair')) $('wsb_hair').style.display = 'none';
            if (box) {
                if (box.classList) box.classList.add('wsb-dragging');
                try { if (typeof box.setPointerCapture === 'function' && D.pid != null) { box.setPointerCapture(D.pid); D.cap = true; } } catch (e) { D.cap = false; }
            }
        }
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        // near the edge of the drawing box the drawing moves along (with the pointer: no timer)
        if (box) {
            var r = null; try { r = box.getBoundingClientRect(); } catch (e3) { r = null; }
            if (r && r.height > 120) {
                if (ev.clientY > r.top + r.height - 28) box.scrollTop = (box.scrollTop || 0) + 14; else if (ev.clientY < r.top + 28) box.scrollTop = Math.max(0, (box.scrollTop || 0) - 14);
                if (ST.lay.tv) { if (ev.clientX > r.left + r.width - 28) box.scrollLeft = (box.scrollLeft || 0) + 14; else if (ev.clientX < r.left + 28) box.scrollLeft = Math.max(0, (box.scrollLeft || 0) - 14); }
            }
        }
        var p = _pt(ev), g = $('wsb_ghost');
        if (!p) return;
        var raw = _dragMd({ x: p.x, y: p.y - D.dy }, D.grip ? TV_DRAG + 60 : TV_DRAG);
        D.out = !_fin(raw);
        if (D.out) { _ghostOff(); return; }                                                 // True view: too far from the well to mean a depth; a release here changes nothing
        // the depth under the pointer on a step of 0.1 display unit, never above the string top; on the edge between two rows, exactly there
        var md = Math.max(D.top, F.fromDisp(Math.round(F.dv(raw + D.dm, 'length') * 10) / 10, 'length'));
        D.snap = '';
        if (!ev.altKey) {
            var q = _yAt(md), best = SNAP_PX + 0.01, own = _yAt(D.md0);
            if (Math.sqrt((own.x - q.x) * (own.x - q.x) + (own.y - q.y) * (own.y - q.y)) > SNAP_PX) D.edges.forEach(function (e) {
                var z = _yAt(e), k = Math.sqrt((z.x - q.x) * (z.x - q.x) + (z.y - q.y) * (z.y - q.y));
                if (k < best) { best = k; md = e; D.snap = 'between rows'; }
            });
        }
        if (D.said === null || D.md !== md) { D.md = md; D.said = _dragSay(D); }
        _ov(g, D.md, D.said.text);
        if (g && g.classList) g.classList[D.said.bad ? 'add' : 'remove']('wsb-gbad');
    }
    // a drag from outside the drawing (api.drag): the line where a new item would land
    function _dragOver(cx, cy, name) {
        var q = _mdAt(cx, cy), F = _F();
        if (!q) { _ghostOff(); return null; }
        q.md = F.fromDisp(Math.round(F.dv(q.md, 'length') * 10) / 10, 'length');
        _ov($('wsb_ghost'), q.md, (name ? String(name) + ' ' : '') + F.depth(q.md));
        return q;
    }
    function _pUp(ev) {
        var D = ST.drag, H = ST.hold, ty = ev ? ev.type : '';
        // the press ends. A cancelled one gets no click: repaint now. A mouse or pen release is followed by its click, which runs the held
        // repaint. A finger tap gets its compatibility mouse events (the blur of a field) and its click only after pointerup, so for a
        // tap the press lasts until that click; a finger drag gets no click, so it ends here
        if (ty === 'pointercancel') { ST.hold = null; _release(); }
        else if (ty === 'pointerup' && (ev.pointerType !== 'touch' || (D && D.on))) ST.down = false;
        if (ty === 'pointerup' && H && (ev.timeStamp || 0) - H.t0 >= LONG_MS && !(D && D.on)) {       // held still: the row menu
            ST.hold = null; _dragEnd(); _release(); ST.eat = true;
            _ctxOpen(H.id, ev.clientX || H.x, (ev.clientY || H.y) + 8);
            return;
        }
        if (ty === 'pointerup') ST.hold = null;
        if (!D || (D.pid != null && ev && ev.pointerId != null && ev.pointerId !== D.pid)) return;
        if (ev && ev.type === 'lostpointercapture' && (ev.target !== $('wsb_draw') || !D.cap)) return;
        _dragEnd();
        if (!D.on) return;
        ST.eat = true;                                 // the click that ends a drag selects nothing
        if (ev && (ev.type === 'pointercancel' || ev.type === 'lostpointercapture')) return;
        if (ST.sel.indexOf(D.id) === -1) _select([D.id]);
        if (!D.out && Math.abs(D.md - D.md0) > 1e-6) dropAt({ id: D.id }, D.md);
    }
    function _tDist(ev) { var a = ev.touches[0], b = ev.touches[1], x = a.clientX - b.clientX, y = a.clientY - b.clientY; return Math.max(1, Math.sqrt(x * x + y * y)); }
    function _tMove(ev) {      // touch: once the press was held, or a drag runs, the move is the drag and not a scroll; two fingers zoom
        var D = ST.drag, P = ST.pinch, c = $('wsb_canvas');
        if (ev.touches && ev.touches.length === 2) {
            if (ev.cancelable !== false && typeof ev.preventDefault === 'function') ev.preventDefault();
            if (!P) {
                if (D) _dragEnd();
                ST.hold = null;
                var cx = (ev.touches[0].clientX + ev.touches[1].clientX) / 2, cy = (ev.touches[0].clientY + ev.touches[1].clientY) / 2, r = c ? c.getBoundingClientRect() : { left: 0, top: 0 };
                ST.pinch = { d0: _tDist(ev), z0: _effZoom(_M()), k: 1, cx: cx, cy: cy };
                if (c) c.style.transformOrigin = _px(cx - r.left) + ' ' + _px(cy - r.top);
                return;
            }
            P.k = Math.max(ZOOM_MIN / P.z0, Math.min(ZOOM_MAX / P.z0, _tDist(ev) / P.d0));
            if (c) c.style.transform = 'scale(' + Math.round(P.k * 1000) / 1000 + ')';      // the picture follows the fingers; it is drawn again when they lift
            return;
        }
        if (D && (D.on || D.grip || (ev.timeStamp || 0) - D.t0 >= LONG_MS) && ev.cancelable !== false && typeof ev.preventDefault === 'function') ev.preventDefault();
    }
    function _tEnd(ev) {
        var P = ST.pinch, c = $('wsb_canvas');
        if (!P || (ev.touches && ev.touches.length > 1)) return;
        ST.pinch = null; ST.eat = true;
        if (c) { c.style.transform = ''; c.style.transformOrigin = ''; }
        _release();                                    // no click follows a pinch: the press ends here
        if (Math.abs(P.k - 1) > 0.02) _zoomTo(P.z0 * P.k, P.cx, P.cy);
    }
    function _onWheel(ev) {    // Ctrl + wheel (and the pinch of a touchpad): zoom at the pointer
        if (!(ev.ctrlKey || ev.metaKey) || !ST.lay || !_fin(ev.deltaY)) return;
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        var px = ev.deltaMode === 1 ? ev.deltaY * 30 : ev.deltaY;
        _zoomTo(_effZoom(_M()) * Math.exp(-Math.max(-200, Math.min(200, px)) * 0.002), ev.clientX, ev.clientY);
    }

    // ── clicks and keys (one listener each on #wsb_root) ───────────────────────────────────────────────────
    function _editable(t) {
        if (!t || t.nodeType !== 1) return false;
        var n = String(t.localName || t.tagName || '').toLowerCase();
        return n === 'input' || n === 'textarea' || n === 'select' || t.isContentEditable === true;
    }
    function _act(name, b) {
        var v = b.getAttribute('data-v');
        if (name === 'view') _setView(v);
        else if (name === 'sid') _setSid(v);
        else if (name === 'undo') undo();
        else if (name === 'redo') redo();
        else if (name === 'zoomin') _zoomStep(1);
        else if (name === 'zoomout') _zoomStep(-1);
        else if (name === 'zoom100') _zoomTo(1);
        else if (name === 'full') _setFull(!ST.full);
        else if (name === 'selmode') _selMode();
        else if (name === 'probe') _probeMode();
        else if (name === 'dlgmain') _dlgGo();
        else if (name === 'msgmore') { ST.msgAll = !ST.msgAll; _showMsg(); }
        else if (name === 'side') { ST.side = !_sideIs(_M()); if (ST.side && _form() !== 'xl') ST.rail = false; _paint('view'); }
        else if (name === 'rail') _railOn(!_railIs(_M()));
        else if (name === 'cmdhelp') { ST.helpOn = !ST.helpOn; _paintHelp(); }
        else if (name === 'fill') _fillCmd(v);
        else if (name === 'msgclose') { ST.msg = null; _showMsg(); }
        else if (name === 'msgundo') { var mr = ST.msg && ST.msg.run; ST.msg = null; _showMsg(); if (mr) mr(); }
        else if (name === 'cutgo') _cutGo();
        else if (name === 'cutno') _cutNo();
        else if (name === 'land') _landGo(b);
        else if (name === 'goto') { var gid = b.getAttribute('data-id'); _setView('drawing'); _select([gid]); _show(gid); }
        else if (name === 'gochecks') {
            // nothing open: the notes are what the list holds, so they open
            var kS = _sum(_M()); if (!(kS.checksOpen > 0)) { ST.det = Object.assign({}, ST.det, { notes: true }); _paint('view'); }
            _goSide('checks');
            var nd = kS.checksOpen > 0 || !$('wsb_side') ? null : $('wsb_side').querySelector('[data-wsb-det="notes"]'); if (nd) { nd.open = true; try { nd.scrollIntoView({ block: 'nearest' }); nd.querySelector('summary').focus({ preventScroll: true }); } catch (e5) { /* ignore */ } }
        }
        else if (name === 'survey') _openSurvey();
        else if (name === 'start') _start(v);
        else if (name === 'svimport') _svImport();
        else if (name === 'dlg') _open(v, b.getAttribute('data-id') || undefined);
        else if (name === 'wpimport') _wpImport();
        else if (name === 'addstr') _open('addstring', v);
        else if (name === 'rmstr') _rmString(_sid(_M()));
        else if (name === 'chstr') { var cs = _str(_M(), _sid(_M())); if (cs && cs.role === 'tubing') _open('addstring', { edit: cs.id }); }
        else if (name === 'rmboth') _rmGo('remove');
        else if (name === 'rmkeep') _rmGo('keep');
        else if (name === 'rowmenu') { var bx = null; try { bx = b.getBoundingClientRect(); } catch (e2) { bx = null; } _ctxOpen(b.getAttribute('data-id'), bx ? bx.left : 0, bx ? bx.top + bx.height + 4 : 0); }
        else if (name === 'fit') { ST.fit = !ST.fit; ST.zoom = 1; _paint('zoom'); }

        else if (name === 'theme') _setTheme(v);
        else if (name === 'mode') _setMode(v);
        else if (name === 'keep') _setKeep();
        else if (name === 'sample') { if (_ownWork() && _arm(b, SAMPLE_ASK)) return true; _loadSample(v); }      // an example as it was loaded, in any view, holds no work: the next one replaces it at once
        else if (name === 'new') { if (_hasContent(_M()) && _arm(b, NEW_ASK)) return true; load(null, 'new'); }
        else if (name === 'cmdgo') _cmdGo();
        else if (name === 'chip') { var inp = $('wsb_cmd'); if (inp) { inp.value = String(v || ''); ST.pend = null; _cmdGo(); try { inp.focus(); } catch (e) { /* ignore */ } } }
        else if (name === 'dlgclose') _close(false);
        else return false;
        return true;
    }
    function _onMouseDown(ev) { var t = ev && ev.target; if (t && typeof t.closest === 'function' && t.closest('.wsb-cmdx') && typeof ev.preventDefault === 'function') ev.preventDefault(); }      // some browsers move the focus off the box otherwise
    function _onClick(ev) {
        var root = $('wsb_root'), t = ev && ev.target;
        if (!root || !t || typeof t.closest !== 'function') { _release(); return; }
        // the click that ends a drag by the grip, or a held press that opened the row menu under the finger, is not a press on what is there now
        if (ST.eat && t.closest('#wsb_draw, #wsb_ctx')) { ST.eat = false; _release(); return; }
        // what was clicked is read first: the repaint held during the press (_changed) runs next and may replace the clicked node
        var b = t.closest('[data-act]');
        if (ST.armNew && b !== ST.armNew.b) _disarmNew();      // any other click takes the question back
        if (ST.ctx2 && !t.closest('#wsb_ctx') && !(b && b.getAttribute('data-act') === 'rowmenu')) _ctxClose();
        if (b && root.contains(b)) {
            var name = b.getAttribute('data-act'), sec = b.closest('[data-wsb-ext]'), key = b.getAttribute('data-wsb-to') || ((sec && root.contains(sec)) ? sec.getAttribute('data-wsb-ext') : null), m = key ? _X()[key] : null;      // data-wsb-to: a tool in the bar that belongs to a module
            var off = b.getAttribute('aria-disabled') === 'true' && name !== 'undo' && name !== 'redo';
            _release();
            if (off) return;
            if (ST.ctx2 && t.closest && b.closest('#wsb_ctx')) { _ctxAct(name, b); return; }
            if (m && typeof m.act === 'function') {
                var done = false;
                try { done = !!m.act(name, b, api()); } catch (e) { _log('module "' + key + '" act', e); done = true; }
                if (done) { _syncDlg(); return; }
            }
            _act(name, b);
            _syncDlg(); if (b.hasAttribute('data-wsb-to')) _syncBar(_M());      // a tool of a module in the bar: its number or switch follows
            return;
        }
        var inDraw = !!t.closest('#wsb_draw'), eat = ST.eat, g = null, lab = null, id = null;
        if (inDraw && !eat) {
            g = t.closest('[data-wsb]'); lab = g ? null : t.closest('[data-label-for]');
            id = g ? _tvPick(ev, g.getAttribute('data-id')) : (lab ? lab.getAttribute('data-label-for') : _hitRow(ev));
        }
        _release();
        if (!inDraw) return;
        if (eat) { ST.eat = false; return; }
        if (ST.probe) { _probeAt(ev); return; }
        if (!id) { if (ST.sel.length && !ST.selMode) _select([]); return; }
        if (ev.shiftKey && _range(id)) return;
        if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ST.selMode) _select(ST.sel.indexOf(id) === -1 ? ST.sel.concat([id]) : ST.sel.filter(function (x) { return x !== id; }));
        else _select([id]);
    }
    // Shift + click: every row between where the selection started and this row, on one string
    function _range(id) {
        var S = _S(), M = _M(), a = ST.anchor ? S.find(M, ST.anchor) : null, b = S.find(M, id);
        if (!a || !b || a.type !== 'row' || b.type !== 'row' || a.sid !== b.sid) return false;
        _select(_str(M, a.sid).rows.slice(Math.min(a.i, b.i), Math.max(a.i, b.i) + 1).map(function (r) { return r.id; }), { range: true });
        return true;
    }
    function _stepSel(k, more) {
        var M = _M(), sid = _sid(M), s = sid ? _str(M, sid) : null;
        if (!s || !s.rows.length) return false;
        var n = s.rows.length, first = -1, last = -1;
        s.rows.forEach(function (r, i) { if (ST.sel.indexOf(r.id) !== -1) { if (first < 0) first = i; last = i; } });
        var to = k === 'Home' ? 0 : (k === 'End' ? n - 1 : (k === 'ArrowDown' ? (last < 0 ? 0 : Math.min(n - 1, last + 1)) : (first < 0 ? n - 1 : Math.max(0, first - 1))));
        if (more && _range(s.rows[to].id)) { _reveal(s.rows[to].id); return true; }
        _select([s.rows[to].id]);
        _reveal(s.rows[to].id);
        return true;
    }
    var DEL_OP = { perf: 'removePerf', plug: 'removePlug', form: 'removeForm', mark: 'removeMark', line: 'removeLine' };
    function _rowsOp(op, n) {        // move the selected rows by n places, or duplicate them
        var S = _S(), M = _M(), sid = _sid(M), ids = _selRows(M, sid), o = { fmt: _F(), mode: _mode(M) };
        if (!ids.length) return false;
        var nm = ids.length === 1 ? S.find(M, ids[0]).obj.name : _plural(ids.length, 'row', 'rows');
        if (op === 'dup') return commit(S.op.duplicate(M, sid, ids, o), 'Duplicate ' + nm) || true;
        return commit(S.op.moveBy(M, sid, ids, n, o), 'Move ' + nm + (n < 0 ? ' up' : ' down')) || true;
    }
    function _openRow(id) {
        if (id) { _setView(ST.view === 'tally' ? 'tally' : 'drawing'); if (ST.sel.length !== 1 || ST.sel[0] !== id) _select([id]); }
        return _goSide('row');
    }
    // bring a module of the side into sight and put the focus on its first field or button
    function _goSide(key) {
        var root = $('wsb_root'), sec = root ? root.querySelector('[data-wsb-ext="' + key + '"]') : null, el = sec ? (sec.querySelector('input, select, textarea') || sec.querySelector('button')) : null;
        if (!sec) return false;
        _sideTab(key === 'row' ? 'row' : 'checks');
        if (!_sideIs(_M())) { ST.side = true; if (_form() !== 'xl') ST.rail = false; _paint('view'); }
        try { if (typeof sec.scrollIntoView === 'function' && !/^(?:row|checks)$/.test(key)) sec.scrollIntoView({ block: 'nearest' }); } catch (e) { /* a convenience */ }
        try { if (el) el.focus({ preventScroll: true }); } catch (e2) { /* ignore */ }
        return true;
    }
    // the bottom of the active string: Enter or leaving the field sets it. A refused depth is taken back, with the reason at the field and in the status line
    function _landGo(b, enter) {
        var w = b.closest('.wsb-land'), inp = w ? w.querySelector('[data-k="bottom"]') : null, bad, was;
        if (!inp || inp.value === ST.landed) return;      // dealt with at Enter: leaving the field afterwards says nothing new
        was = inp.getAttribute('value') || '';
        // the text the page wrote itself: the string ends there already, and reading the rounded text back would move it by its rounding
        // (also the text the unit button wrote: the same bottom in the other unit)
        if (inp.value !== '' && (inp.value === was || (ST.other && ST.other.was === was && ST.other.t === inp.value))) { inp.value = was; if (ST.cut) { ST.cut = null; _paintAsk(); } inp.removeAttribute('aria-invalid'); _noteAt(inp, ''); if (enter) _flash('The string ends at this depth already.', 'info'); return; }
        bad = _land(_sid(_M()), inp.value);
        if (bad) { inp.setAttribute('aria-invalid', 'true'); _refuse(inp, bad); inp.value = inp.getAttribute('value') || ''; }
        else { inp.removeAttribute('aria-invalid'); _noteAt(inp, ''); if (!ST.cut) inp.value = inp.getAttribute('value') || ''; }
        ST.landed = inp.value;
    }
    function _railOn(on) {
        if (on && ST.view !== 'drawing' && ST.view !== 'tally') _setView('drawing');
        if (_railIs(_M()) !== !!on) { ST.rail = !!on; if (on && _form() !== 'xl') ST.side = false; _paint('zoom'); }      // over the drawing one panel at a time
        return _railIs(_M());
    }
    function _setFull(on) {
        var S = _S();
        ST.full = !!on && !!(S && S.FEATURES && S.FEATURES.fullscreen === true);
        if (ST.full && ST.msg && ST.msg.kind !== 'error') ST.msg = null;
        _syncToolbar(_M());
        _paint('view');
    }
    function _delSel() {
        var S = _S(), M = _M(), sid = _sid(M), ids = _selRows(M, sid), f = (!ids.length && ST.sel.length === 1) ? S.find(M, ST.sel[0]) : null;
        if (f && DEL_OP[f.type]) return commit(S.op[DEL_OP[f.type]](M, f.obj.id, { fmt: _F() }), 'Delete ' + (f.obj.name || { perf: 'the perforations', plug: 'the plug', form: 'the formation', mark: 'the reference depth', line: 'the line' }[f.type]));
        if (!ids.length) return false;
        var s = _str(M, sid), one = ids.length === 1 ? S.find(M, ids[0]).obj.name : _plural(ids.length, 'row', 'rows');
        commit(S.op.deleteRows(M, sid, ids, { fmt: _F(), mode: _mode(M) }), 'Delete ' + one + ' from ' + s.name);
        return true;
    }
    // Esc with the help of the typed line open closes that first and gives the focus back to its button (a menu closes by the kit)
    function _escMenu() {
        var root = $('wsb_root'), b;
        if (!ST.helpOn) return false;
        ST.helpOn = false; _paintHelp(); b = root ? root.querySelector('[data-act="cmdhelp"]') : null;
        try { if (b) b.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
        return true;
    }
    function _onKey(ev) {
        var t = ev && ev.target, k = ev ? ev.key : '';
        // a key is never part of a press: a repaint still held from one runs before the key acts (a modifier held for Shift-click is part of it)
        if ((ST.down || _held()) && !/^(Shift|Control|Alt|Meta|AltGraph|CapsLock)$/.test(k)) _release();
        if (k === 'Escape' && _escMenu()) { ev.preventDefault(); return; }
        if (t && t.id === 'wsb_cmd') {
            // Ctrl + Z in the empty box, or on the text it was left with after a change, takes the last change back: typing is the main way to work
            if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && /^[zy]$/i.test(k) && (t.value === '' || t.value === ST.kept)) {
                ev.preventDefault();
                if (/^y$/i.test(k) || ev.shiftKey) redo(); else undo();
                return;
            }
            if (k === 'Enter') { ev.preventDefault(); _cmdGo(!!(ev.ctrlKey || ev.metaKey)); }
            else if ((k === 'ArrowUp' || k === 'ArrowDown') && !ev.altKey && !ev.ctrlKey && !ev.metaKey) { if (_recall(k === 'ArrowUp' ? -1 : 1)) ev.preventDefault(); }
            else if (k === 'Escape') { ev.preventDefault(); _cmdClear(); }
            return;
        }
        if (ST.ctx2 && _ctxKey(k, t)) { ev.preventDefault(); return; }
        if (k === 'Enter' && t && typeof t.getAttribute === 'function' && t.getAttribute('data-k') === 'bottom') { ev.preventDefault(); ST.landed = null; _landGo(t, true); return; }
        // right after a landing the keys take it back, as in the empty typed line; while another depth is being typed they undo the typing
        if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && /^[zy]$/i.test(k) && t && typeof t.getAttribute === 'function' && t.getAttribute('data-k') === 'bottom' && t.value === (t.getAttribute('value') || '')) {
            ev.preventDefault(); if (/^y$/i.test(k) || ev.shiftKey) redo(); else undo(); return;
        }
        if (k === 'Escape' && t && typeof t.getAttribute === 'function' && t.getAttribute('data-k') === 'bottom' && t.value !== (t.getAttribute('value') || '')) {      // the depth that is set comes back
            ev.preventDefault(); t.value = t.getAttribute('value') || ''; t.removeAttribute('aria-invalid'); _noteAt(t, ''); if (ST.cut) { ST.cut = null; _paintAsk(); } if (typeof t.select === 'function') t.select(); return;
        }
        // Esc closes an open panel also from one of its fields; a large text box keeps what was pasted into it
        if (k === 'Escape' && ST.dlg && t && typeof t.closest === 'function' && t.closest('#wsb_dlg') && String(t.tagName).toUpperCase() !== 'TEXTAREA') { _close(false); ev.preventDefault(); return; }
        if (_editable(t)) return;                      // a field keeps its own keys: text undo, Delete, the arrows
        if (ev.ctrlKey || ev.metaKey) {
            var kl = String(k).toLowerCase();
            if (ev.altKey) return;
            if (kl === 'z' && !ev.shiftKey) { if (undo()) ev.preventDefault(); }
            else if (kl === 'y' || (kl === 'z' && ev.shiftKey)) { if (redo()) ev.preventDefault(); }
            else if (kl === 'a' && ST.view === 'drawing') { var Ma = _M(), sa = _str(Ma, _sid(Ma)); if (sa && sa.rows.length) { _select(sa.rows.map(function (r) { return r.id; })); ev.preventDefault(); } }
            else if (kl === 'd') { if (_rowsOp('dup')) ev.preventDefault(); }
            return;
        }
        if (ev.altKey) { if ((k === 'ArrowUp' || k === 'ArrowDown') && _rowsOp('move', k === 'ArrowUp' ? -1 : 1)) ev.preventDefault(); return; }
        if (k === 'Escape') {
            if (ST.armNew) _disarmNew(true);
            if (ST.drag) { _dragEnd(); ST.hold = null; ST.eat = true; ev.preventDefault(); }      // eat: the click of the release that follows selects nothing
            else if (ST.dlg) { _close(false); ev.preventDefault(); }
            else if (ST.sel.length) { _select([]); ev.preventDefault(); }
            else if (ST.full) { _setFull(false); ev.preventDefault(); }
            return;
        }
        if (t && typeof t.closest === 'function' && t.closest('button, a, summary, [role="tab"]')) return;      // a focused control keeps Enter, Space and the arrows
        if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Home' || k === 'End') { if (_stepSel(k, ev.shiftKey)) ev.preventDefault(); }
        else if (k === 'Enter') { if (ST.sel.length && _openRow(ST.sel[ST.sel.length - 1])) ev.preventDefault(); }
        else if (k === 'Delete' || k === 'Backspace') { if (_delSel()) ev.preventDefault(); }
    }
    function _onInput(ev) {
        var t = ev && ev.target;
        if (ST.down || _held()) _release();           // typing is never part of a press (a list box that kept the release ends it here)
        if (ST.dlg) _syncDlg();
        if (t && typeof t.getAttribute === 'function' && t.getAttribute('data-k') === 'bottom') ST.landed = null;
        if (!t || t.id !== 'wsb_cmd') return;
        ST.histAt = -1;
        if (ST.cut) _cutNo();
        if (ST.pend || ST.pv) { ST.pend = null; _clearPreview(); }     // the entry changed: the preview no longer describes it
        if (ST.msg) { ST.msg = null; _showMsg(); }
        _paintChips(_M());
    }
    function _onChange(ev) {         // the View menu, and the bottom of the string when its field is left
        var t = ev && ev.target, k = (t && typeof t.getAttribute === 'function') ? t.getAttribute('data-vw') : null;
        if (ST.dlg) _syncDlg();
        if (t && typeof t.getAttribute === 'function' && t.getAttribute('data-k') === 'bottom' && t.closest('.wsb-land')) { _landGo(t); return; }
        if (!k) return;
        if (k === 'exag') _setExag(t.value);
        else _setOpt(k, String(t.getAttribute('type')) === 'checkbox' ? !!t.checked : t.value);
    }
    function _onPaste(ev) {       // a pasted description of several lines becomes one entry: the lines are joined with semicolons
        var t = ev && ev.target;
        if (!t || t.id !== 'wsb_cmd' || ev.defaultPrevented) return;
        var cd = ev.clipboardData || G.clipboardData, text = '';
        try { text = (cd && typeof cd.getData === 'function') ? String(cd.getData('text/plain') || cd.getData('text') || '') : ''; } catch (e) { text = ''; }
        if (!/[\r\n]/.test(text)) return;
        var parts = text.split(/\r\n|\r|\n/).map(function (x) { return x.trim(); }).filter(Boolean);
        if (!parts.length) return;
        ev.preventDefault();
        var cur = String(t.value == null ? '' : t.value), a = typeof t.selectionStart === 'number' ? t.selectionStart : cur.length, b = typeof t.selectionEnd === 'number' ? t.selectionEnd : a;
        t.value = cur.slice(0, a) + parts.join('; ') + cur.slice(b);
        ST.pend = null; _clearPreview();
    }
    function _onCtx(ev) {
        var t = ev && ev.target, inD = t && typeof t.closest === 'function' && !!t.closest('#wsb_draw');
        // a finger held on a row: the browser's own menu stays away; the row menu opens when the finger lifts, a move drags the tool
        if (inD && (ST.hold || ST.drag) && typeof ev.preventDefault === 'function') { ev.preventDefault(); if (_held() && !(ST.drag && ST.drag.on)) _release(); return; }
        if (!ST.drag && (ST.down || _held())) _release();         // a long press or a right click: no click follows it
        var tr = !inD && t && typeof t.closest === 'function' ? t.closest('tr[data-act="pick"][data-id]') : null;
        if (tr && !_editable(t)) { if (_ctxOpen(tr.getAttribute('data-id'), ev.clientX, ev.clientY)) ev.preventDefault(); return; }
        if (!inD) return;
        var g = t.closest('[data-wsb]'), lab = g ? null : t.closest('[data-label-for]'), id = g ? g.getAttribute('data-id') : (lab ? lab.getAttribute('data-label-for') : _hitRow(ev));
        if (id && _ctxOpen(id, ev.clientX, ev.clientY)) ev.preventDefault();
    }

    function _onDbl(ev) {            // a double click on a row opens it in the row panel
        var t = ev && ev.target;
        if (!t || typeof t.closest !== 'function' || !t.closest('#wsb_draw') || t.closest('#wsb_handle') || ST.probe || ST.selMode) return;
        var f = ST.sel.length === 1 ? _S().find(_M(), ST.sel[0]) : null;
        if (f && f.type === 'row') _openRow(ST.sel[0]);
    }
    function _onToggle(ev) {      // a folded part stays as it was left when the page is painted again
        var d = ev && ev.target;
        if (d && typeof d.getAttribute === 'function' && d.getAttribute('data-wsb-det')) { var dn = {}; dn[d.getAttribute('data-wsb-det')] = !!d.open; ST.det = Object.assign({}, ST.det, dn); }
    }

    // ── the page ───────────────────────────────────────────────────────────────────────────────────────────
    var CSS = [
        // ── the frame: bar, second line and facts line stand in .wts-top of the page kit; the working area is one box with the status line at its foot ──
        '#wsb_root{--wsb-gap:8px}#wsb_root .wsb-ed{position:relative}#wsb_root .wsb-work{position:relative;display:flex;flex-direction:column;min-height:calc(var(--wsb-h,0px) + 34px)}#wsb_root .wsb-work>*{flex:0 0 auto}#wsb_root .wsb-work>.wsb-main{flex:1 0 auto}#wsb_root #wsb_tb_menus{display:contents}#wsb_root .wsb-grp{display:inline-flex;gap:4px;align-items:center}',
        '#wsb_root .wsb-l2{display:flex;align-items:center;gap:6px;min-height:39px;padding:0 0 6px;box-sizing:border-box}#wsb_root .wsb-strs{display:inline-flex;align-items:center;gap:4px;flex:0 1 auto;min-width:0}#wsb_root .wsb-strs>.wts-tabs{margin:0;max-width:100%}#wsb_root .wsb-strs .wsb-tab{height:32px}#wsb_root .wsb-strs>#wsb_strm{display:none}#wsb_root .wsb-strs.is-fold>.wts-tabs{display:none}#wsb_root .wsb-strs.is-fold>#wsb_strm{display:inline-flex}',
        '#wsb_root .wsb-cmd{position:relative;flex:1 1 260px;min-width:0}#wsb_root .wsb-cmdin{display:flex;gap:6px;align-items:center}#wsb_root .wsb-cmdin .wsb-in{flex:1 1 auto;height:32px;padding:4px 10px;font-size:13.5px}#wsb_root .wsb-cmdin .wts-b{flex:none}',
        // preview, examples, what can be typed and a question open as a layer under the typed line: nothing on the page moves
        '#wsb_root .wsb-under{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:40;max-height:min(62vh,560px);overflow:auto;background:var(--bg2);border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.5)}#wsb_root .wsb-under>*{padding:8px 12px;border:1px solid var(--border-light)}#wsb_root .wsb-under>*+*{border-top:0}#wsb_root .wsb-cmdx{display:none}#wsb_root .wsb-cmd:focus-within .wsb-cmdx{display:block}',
        '#wsb_root .wsb-ed:not([data-view="well"]):not([data-view="drawing"]):not([data-view="tally"]):not([data-view="sheet"]) .wsb-l2,#wsb_root .wsb-ed:not([data-view="well"]):not([data-view="drawing"]):not([data-view="tally"]) .wsb-facts{display:none!important}#wsb_root .wsb-ed:not([data-view="drawing"]):not([data-view="tally"]) .wsb-strs{display:none}',
        '#wsb_root .wsb-facts{display:flex;align-items:center;gap:0 14px;height:32px;padding:0 10px;margin:0;border:1px solid var(--border);border-radius:6px;background:var(--bg2);font-size:12px;white-space:nowrap;box-sizing:border-box}#wsb_root .wsb-fit{flex:none}#wsb_root .wsb-land .wsb-f{position:relative;display:flex;align-items:center;gap:7px;margin:0}#wsb_root .wsb-land .wsb-f-l{margin:0;font-size:12px;font-weight:500}#wsb_root .wsb-land .wsb-in{width:92px;height:24px;padding:1px 7px;font-weight:600;font-variant-numeric:tabular-nums}',
        '#wsb_root .wsb-land .wsb-f-n{position:absolute;left:0;top:calc(100% + 6px);z-index:41;min-height:0;margin:0;padding:6px 10px;background:var(--bg2);border:1px solid var(--red);border-radius:6px;font-size:12px;box-shadow:0 8px 20px rgba(0,0,0,.45)}#wsb_root .wsb-land .wsb-f-n:empty{display:none}#wsb_root .wsb-um{margin-left:-9px}#wsb_root .wsb-um .wts-u{margin:0}',
        '#wsb_root .wsb-kpis{display:flex;align-items:center;gap:0 14px;min-width:0}#wsb_root .wsb-kv{display:contents}#wsb_root .wsb-kpi{display:inline-flex;align-items:baseline;gap:5px;min-width:0}#wsb_root .wsb-kpi .kpi-l{font-size:12px;font-weight:500;color:var(--text2);text-transform:none;letter-spacing:0;margin:0}#wsb_root .wsb-kpi .kpi-v{font-size:12.5px;font-weight:600;color:var(--text);margin:0;font-variant-numeric:tabular-nums}',
        '#wsb_root button.wsb-kpi{font:inherit;height:24px;align-items:center;background:none;border:1px solid transparent;border-radius:5px;padding:0 6px;margin:0 -6px;cursor:pointer}#wsb_root button.wsb-kpi .kpi-v::after{content:" \\25be";font-weight:400;color:var(--text2)}#wsb_root button.wsb-kpi[aria-expanded="true"]{border-color:var(--accent)}#wsb_root .wsb-warn .kpi-v{color:var(--yellow)}#wsb_root .wsb-badv .kpi-v{color:var(--red)}#wsb_root .wsb-pkp{max-width:min(460px,calc(100vw - 32px));white-space:normal;padding:10px 12px}',
        '#wsb_root .wsb-ed:is([data-form="l"],[data-form="m"],[data-form="s"]) .wsb-kref,#wsb_root .wsb-ed:is([data-form="m"],[data-form="s"]) .wsb-kv{display:none}',
        // the working area: the library, the drawing, the row and checks panel, each to the foot of the page with its own scroll box; under the wide form the library, under the next one the panel too lie over the drawing
        '#wsb_root .wsb-main{position:relative;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--wsb-gap);align-items:start}#wsb_root .wsb-main.wsb-has-side{grid-template-columns:minmax(0,1fr) 300px}#wsb_root .wsb-main.wsb-has-rail{grid-template-columns:240px minmax(0,1fr)}#wsb_root .wsb-main.wsb-has-rail.wsb-has-side{grid-template-columns:240px minmax(0,1fr) 300px}',
        '#wsb_root .wsb-stage{min-width:0}#wsb_root .wsb-rail,#wsb_root .wsb-side,#wsb_root .wsb-dlg{position:relative;background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:8px 10px;min-width:0;box-sizing:border-box}#wsb_root .wsb-rail,#wsb_root .wsb-side{height:var(--wsb-h,auto);overflow:auto;overscroll-behavior:contain}#wsb_root .wsb-canx{position:sticky;top:calc(var(--wts-stick,0px) + 4px)}',
        '#wsb_root .wsb-ovx{display:none;position:absolute;right:6px;top:6px;z-index:2;width:28px;height:28px;border:1px solid var(--border);border-radius:6px;background:var(--bg3);color:var(--text);font:inherit;font-size:15px;line-height:1;cursor:pointer}#wsb_root .wsb-rail.wsb-over{padding-top:44px}#wsb_root .wsb-rail.wsb-over>.wsb-ext:first-of-type>.wsb-ext-t{margin-top:-28px;padding-right:36px;min-height:28px}#wsb_root .wsb-ed:not(.wsb-rail-on) .wsb-l-gh{display:none}#wsb_root .wsb-over>.wsb-ovx,#wsb_root .wsb-canx>.wsb-ovx{display:block}#wsb_root .wsb-over{position:absolute;top:0;z-index:12;border-color:var(--border-light);box-shadow:0 12px 32px rgba(0,0,0,.5)}#wsb_root .wsb-rail.wsb-over{left:0;width:264px}#wsb_root .wsb-side.wsb-over{right:0;width:300px}',
        '#wsb_root .wsb-ed[data-form="s"] .wsb-over{left:0;right:0;width:auto;top:auto;bottom:0;height:62%;height:calc(var(--wsb-h,480px)*.66)}#wsb_root .wsb-side>.wts-tabs{margin:0 0 8px}#wsb_root .wsb-side>:is([data-wsb-ext="row"],[data-wsb-ext="checks"])>.wsb-ext-t{display:none}',
        // a panel over the left side of the area (add a string), or one that takes all of it (start, paste, describe)
        '#wsb_root .wsb-dlg-h{display:flex;justify-content:space-between;align-items:center;gap:8px}#wsb_root .wsb-dlg-on .wsb-main{display:none}#wsb_root .wsb-dlg-on .wsb-dlg{min-height:var(--wsb-h,0);max-height:var(--wsb-h,none);overflow:auto;overscroll-behavior:contain}#wsb_root .wsb-dlg-s .wsb-dlg{position:absolute;left:0;top:0;z-index:14;width:min(440px,100%);max-height:var(--wsb-h,none);overflow:auto;border-color:var(--border-light);box-shadow:0 12px 32px rgba(0,0,0,.5)}#wsb_root .wsb-dlg [data-act="stgo"]{display:none}#wsb_root .wsb-dlg .wsb-prev{top:0}',
        '#wsb_root .wsb-ed[data-form="s"] .wsb-dlg{max-height:none;overflow:visible}',
        // the status line: the last message in one line, or what is at the depth under the pointer; it stays at the foot of the page on a tab that scrolls
        '#wsb_root .wsb-status{position:sticky;bottom:-6px;z-index:11;height:28px;gap:10px;margin:6px 0 0;background:var(--bg1);overflow:visible}#wsb_root .wsb-msg{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:6px;font-size:12px}#wsb_root .wsb-msg .wsb-btn{flex:none;height:24px;padding:0 8px;font-size:11.5px;font-weight:500;background:var(--bg3)}#wsb_root .wsb-msg-x:before{content:"\\00d7"}#wsb_root .wsb-msg-b{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}#wsb_root .wsb-msg-b>div{display:inline}#wsb_root .wsb-msg-n{color:var(--text2)}#wsb_root .wsb-msg-b>details{display:none}',
        '#wsb_root .is-open .wsb-msg{align-items:flex-end}#wsb_root .is-open .wsb-msg-b{position:absolute;left:-1px;right:-1px;bottom:calc(100% - 1px);max-height:min(46vh,380px);overflow:auto;white-space:normal;background:var(--bg2);border:1px solid var(--border-light);border-radius:8px;padding:8px 12px;font-size:12.5px;line-height:1.45;box-shadow:0 -8px 24px rgba(0,0,0,.45)}#wsb_root .is-open .wsb-msg-b>div,#wsb_root .is-open .wsb-msg-b>details{display:block;margin-top:2px}#wsb_root .is-open .wsb-msg-b{order:-1}#wsb_root .is-open .wsb-msg-a{margin-left:auto}',
        '#wsb_root .wsb-probe{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:var(--text2);font-variant-numeric:tabular-nums}#wsb_root .has-msg .wsb-probe{flex:0 1 44%;text-align:right}#wsb_root .has-msg .wsb-probe.is-hint{display:none}#wsb_root .wsb-ed:not([data-view="drawing"]) .wsb-probe{display:none!important}#wsb_root .wsb-ed:not([data-view="drawing"]) .wsb-status:not(.has-msg){visibility:hidden}#wsb_root .wsb-ed[data-view="report"] .wsb-work{display:none}',
        // zoom in the corner of the drawing
        '#wsb_tb .wts-b--ic[aria-pressed="true"]::after{content:none}#wsb_root .wsb-dbox{position:relative}#wsb_root .wsb-zoom{position:absolute;right:8px;top:8px;z-index:4;display:flex;gap:4px}#wsb_root .wsb-zoom .wts-b{height:28px;padding:0 8px;background:var(--bg2)}#wsb_root .wsb-zoom .wts-b--ic{width:28px;padding:0}#wsb_root .wsb-zm{min-width:54px;font-variant-numeric:tabular-nums}#wsb_root .wsb-none .wsb-zoom{display:none}#wsb_draw text[data-head="1"]{visibility:hidden}#wsb_root .wsb-ed[data-form="s"] .wsb-strs .wts-m>.wts-b{max-width:112px;overflow:hidden;text-overflow:ellipsis}',
        '#wsb_root .wts-b--main:is([aria-expanded="true"],[aria-pressed="true"]){color:var(--on-accent)}#wsb_root .wsb-pgt{min-width:46px;text-align:center;font-size:12px;color:var(--text2);font-variant-numeric:tabular-nums}',
        // ── what stands in the tabs and panels ──
        '#wsb_root .wsb-seg{display:inline-flex;flex-wrap:wrap;gap:4px;align-items:center;background:var(--bg0);border:1px solid var(--border);border-radius:8px;padding:2px}',
        '#wsb_root .wsb-tab:not(.wts-tab),#wsb_root .wsb-btn,#wsb_root .wsb-chip,#wsb_root .wsb-item,#wsb_root .wsb-lnk{font:inherit;font-size:12px;font-weight:600;line-height:1.2;color:var(--text);background:var(--bg4);border:1px solid var(--border);border-radius:6px;padding:6px 10px;cursor:pointer}',
        '#wsb_root .wsb-tab:not(.wts-tab){background:transparent;border-color:transparent;color:var(--text2)}',
        '#wsb_root .wsb-tab:not(.wts-tab)[aria-selected="true"],#wsb_root .wsb-btn[aria-pressed="true"]{background:var(--bg4);border-color:var(--accent);color:var(--accent)}#wsb_root .wsb-pri{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}',
        '#wsb_root .wsb-btn:hover,#wsb_root .wsb-chip:hover,#wsb_root .wsb-item:hover{border-color:var(--border-light)}',
        '#wsb_root .wsb-btn[aria-disabled="true"]{opacity:.45;cursor:default}',
        '#wsb_root :is(.wsb-tab,.wsb-btn,.wsb-chip,.wsb-item,.wsb-lnk,.wsb-in,.wsb-draw,.wsb-kpi,.wsb-ovx,summary):focus-visible{outline:2px solid var(--focus);outline-offset:1px}',
        '#wsb_root .wsb-item{text-align:left;background:transparent;border-color:transparent;font-weight:500}#wsb_root .wsb-lab{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}',
        '#wsb_root .wsb-in{font:inherit;font-size:13px;color:var(--text);background:var(--bg1);border:1px solid var(--border);border-radius:6px;padding:7px 9px;width:100%;min-width:0;box-sizing:border-box}',
        '#wsb_root .wsb-in[aria-invalid="true"]{border-color:var(--red)}',
        '#wsb_root .wsb-cmd-on{font-size:11.5px;color:var(--text3);margin-bottom:6px}#wsb_root .wsb-live{font-size:12.5px;line-height:1.45;margin:0 0 4px}',
        '#wsb_root .wsb-chips{display:flex;flex-wrap:wrap;gap:6px}#wsb_root .wsb-chip{font-weight:500;font-size:11.5px;color:var(--text2);background:var(--bg1);border-radius:14px;padding:4px 10px}',
        '#wsb_root .wsb-pv{font-size:12.5px}#wsb_root .wsb-pv-h{font-weight:700;color:var(--text2);margin-bottom:4px}',
        '#wsb_root .wsb-pv-l{margin:0;padding-left:18px;color:var(--text)}#wsb_root .wsb-pv-l li{margin:2px 0}#wsb_root .wsb-pv-note{color:var(--text2)}#wsb_root .wsb-pv-ask{color:var(--yellow);font-weight:600}#wsb_root .wsb-pv-error{color:var(--red)}',
        '#wsb_root .wsb-draw{overflow:auto;max-height:72vh;border:1px solid var(--border);border-radius:8px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-overflow-scrolling:touch}',
        '#wsb_root .wsb-canvas{margin:0 auto}#wsb_root .wsb-canvas svg{display:block}#wsb_root .wsb-draw [data-wsb],#wsb_root .wsb-draw [data-label-for]{cursor:pointer}',
        // no touch-action:none on the grabbed part: a swipe there still scrolls the drawing; a held press becomes the drag (the touchmove listener)
        '#wsb_root .wsb-draw .wsb-grab{cursor:grab}#wsb_root .wsb-draw.wsb-dragging,#wsb_root .wsb-draw.wsb-dragging .wsb-grab{cursor:grabbing}',
        '#wsb_root .wsb-ghost{position:absolute;left:0;right:0;height:0;border-top:2px dashed #58a6ff;pointer-events:none}',
        '#wsb_root .wsb-ghost span{position:absolute;left:8px;top:-22px;background:#58a6ff;color:#0d1117;font-size:11px;font-weight:700;padding:2px 7px;border-radius:4px;white-space:nowrap}',
        '#wsb_root .wsb-ghost i{display:none}#wsb_root .wsb-ghost.wsb-tb0 span{top:4px}#wsb_root .wsb-ghost.wsb-gbad{border-color:#f85149}#wsb_root .wsb-ghost.wsb-gbad span{background:#f85149}',
        '#wsb_root .wsb-empty{border:1px dashed var(--border-light);border-radius:10px;padding:26px 18px;text-align:center;color:var(--text2);font-size:13px}#wsb_root .wsb-empty p{margin:6px auto;max-width:520px}',
        '#wsb_root .wsb-empty-t{font-size:16px;font-weight:700;color:var(--text);margin-bottom:6px}#wsb_root .wsb-empty .wsb-btn{margin-top:10px}',
        '#wsb_root .wsb-code{font-family:"Courier New",monospace;color:var(--text);background:var(--bg1);border:1px solid var(--border);border-radius:4px;padding:1px 5px;white-space:nowrap}',
        '#wsb_root .wsb-hint,#wsb_root .wsb-cap{font-size:12px;color:var(--text3);margin:6px 0}',
        '#wsb_root .wsb-ext+.wsb-ext:not([data-wsb-ext="checks"]){margin-top:12px;border-top:1px solid var(--border);padding-top:10px}#wsb_root .wsb-ext-t{font-size:12px;font-weight:800;color:var(--accent);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px}',
        '#wsb_root .wsb-rowh{font-size:13px;font-weight:700;color:var(--text);margin-bottom:2px}#wsb_root .wsb-rowd{font-size:12px;color:var(--text2);margin-bottom:8px;font-variant-numeric:tabular-nums}',
        '#wsb_root .wsb-f{display:block;margin:0 0 8px}#wsb_root .wsb-f-l{display:block;font-size:11px;font-weight:600;color:var(--text2);margin-bottom:3px}#wsb_root .wsb-f-n{display:block;font-size:11px;line-height:1.35;min-height:1.35em;color:var(--text3);margin-top:2px}#wsb_root .wsb-f-n.wsb-f-err{color:var(--red)}',     // the note line keeps its place when it empties (no shift under a pointer)
        '#wsb_root .wsb-btns{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}#wsb_root .wsb-moveto{display:flex;gap:6px;align-items:flex-end}#wsb_root .wsb-moveto .wsb-f{flex:1 1 auto;margin:0}',
        '#wsb_root .wsb-tw{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}#wsb_root .wsb-tw table{white-space:nowrap}#wsb_root th.wsb-n,#wsb_root td.wsb-n{text-align:right;font-variant-numeric:tabular-nums}',
        '#wsb_root .wsb-tr{cursor:pointer}#wsb_root .wsb-tr.wsb-on td{background:rgba(88,166,255,.12)}#wsb_root .wsb-lnk{padding:2px 9px;min-width:34px}#wsb_root .wsb-lnk[aria-pressed="true"]{background:var(--blue);border-color:var(--blue);color:var(--on-accent)}',
        '#wsb_root .wsb-fig{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;border-radius:8px}#wsb_root .wsb-fig svg{display:block;margin:0 auto;border-radius:8px;max-width:100%;height:auto}',
        // preview lines (orange) and the probe line; in the True view a line crosses the path at its depth
        '#wsb_root .wsb-mk{border-top-color:#f0883e;z-index:1}#wsb_root .wsb-mk span{background:#f0883e}#wsb_root .wsb-hair{border-top:1px solid #8b949e;z-index:1}#wsb_root .wsb-hair span{display:none}#wsb_root #wsb_ghost{z-index:3}',
        '#wsb_root .wsb-ghost.wsb-tvl{width:0;border:0}#wsb_root .wsb-tvl i{display:block;position:absolute;left:-36px;top:-1px;width:72px;border-top:2px dashed #58a6ff;transform-origin:50% 50%}#wsb_root .wsb-mk.wsb-tvl i{border-color:#f0883e}#wsb_root .wsb-hair.wsb-tvl i{border-top:1px solid #8b949e}#wsb_root .wsb-gbad.wsb-tvl i{border-color:#f85149}',
        '#wsb_root .wsb-ghost.wsb-tvl span{top:-28px;left:14px}#wsb_root .wsb-ghost.wsb-tvl.wsb-tl span{left:auto;right:14px}',
        '#wsb_root .wsb-handle{position:absolute;z-index:2;display:flex;gap:2px;transform:translateY(-50%);background:var(--bg2);border:1px solid var(--accent);border-radius:8px;padding:2px;box-shadow:0 2px 8px rgba(0,0,0,.4)}',
        '#wsb_root .wsb-hbtn{flex:none;font:inherit;font-size:15px;font-weight:700;line-height:1;width:32px;height:28px;padding:0;color:var(--text);background:var(--bg4);border:0;border-radius:6px;cursor:pointer}#wsb_root .wsb-hbtn.wsb-grip{cursor:grab;touch-action:none;width:32px;height:28px;margin:0;line-height:1;letter-spacing:0;text-indent:0;color:var(--text)}',
        '#wsb_root .wsb-ctx{position:absolute;z-index:20;min-width:190px;max-width:calc(100% - 12px);max-height:70vh;overflow:auto;display:flex;flex-direction:column;gap:2px;background:var(--bg2);border:1px solid var(--border-light);border-radius:8px;padding:5px;box-shadow:0 8px 24px rgba(0,0,0,.5)}',
        '#wsb_root .wsb-vm{display:flex;flex-direction:column;gap:4px;min-width:250px}#wsb_root .wsb-vh{font-size:10.5px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.4px;margin:6px 4px 0}',
        '#wsb_root .wsb-vr{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;color:var(--text);padding:2px 4px}#wsb_root .wsb-vc{justify-content:flex-start;cursor:pointer}#wsb_root .wsb-vr select{font:inherit;font-size:12px;color:var(--text);background:var(--bg1);border:1px solid var(--border);border-radius:6px;padding:4px 6px;max-width:170px}#wsb_root .wsb-vr :disabled{opacity:.5}',
        '#wsb_root .wsb-help{font-size:12.5px;color:var(--text2);columns:2 300px;column-gap:24px}#wsb_root .wsb-hb{break-inside:avoid;margin-bottom:8px}#wsb_root .wsb-hb b{color:var(--text)}#wsb_root .wsb-hb ul{margin:2px 0 0;padding-left:18px}',
        '#wsb_root .wsb-sug{border-style:dashed;color:var(--text)}',
        '#wsb_root .wsb-ask{font-size:13px;border-color:var(--yellow)!important;border-radius:8px}#wsb_root .wsb-ask-t{font-weight:700;color:var(--text)}#wsb_root .wsb-ask-l{color:var(--text2);margin-top:3px}#wsb_root .wsb-ask .wsb-btns{margin-bottom:0}#wsb_root summary{cursor:pointer}',
        '#wsb_root .wsb-fits{list-style:none;margin:0;padding:0;font-size:12.5px;color:var(--text2)}#wsb_root .wsb-fits li{margin:0 0 5px}#wsb_root .wsb-lk{font:inherit;color:var(--blue);background:none;border:0;padding:0;text-align:left;cursor:pointer}#wsb_root .wsb-lk:hover{text-decoration:underline}#wsb_root .wsb-lk:focus-visible{outline:2px solid var(--focus);outline-offset:1px}',
        '#wsb_root p.wsb-ok{font-size:12.5px;margin:4px 0}#wsb_root #wsb_res .rrow{gap:12px}#wsb_root .wsb-ok{color:var(--green)}#wsb_root .wsb-bad{color:var(--red)}#wsb_root .wsb-mid{color:var(--text2)}#wsb_root .wsb-ckh.wsb-mid{color:var(--yellow)}#wsb_root .wsb-ckh{font-size:12.5px;font-weight:700;margin:8px 0 4px}',
        '#wsb_root .wsb-cks,#wsb_root .wsb-steps{list-style:none;margin:0;padding:0;font-size:12.5px}#wsb_root .wsb-ck{border-top:1px solid var(--border);padding:6px 0;color:var(--text2)}#wsb_root .wsb-ck .wsb-lk{color:var(--text)}#wsb_root .wsb-ck .wsb-dis{display:block;color:var(--text3);font-size:11.5px;margin-top:3px}#wsb_root .wsb-ign{opacity:.7}#wsb_root .wsb-ckf{display:flex;flex-wrap:wrap;gap:6px;align-items:flex-end;margin:6px 0 2px}#wsb_root .wsb-ckf .wsb-f{margin:0;flex:1 1 100%}#wsb_root .wsb-sm{font-size:11.5px;padding:5px 8px;text-align:left}',
        '#wsb_root .wsb-det{margin:6px 0;font-size:12.5px;color:var(--text2)}#wsb_root .wsb-det>summary{padding:5px 0}#wsb_root .wsb-steps li{padding:3px 0;color:var(--text2)}#wsb_root .wsb-steps .wsb-ok{color:var(--green)}#wsb_root .wsb-steps .wsb-ok span{color:var(--text3)}#wsb_root .wsb-steps .wsb-next{color:var(--text);font-weight:600}',
        '#wsb_root .wsb-nosv{background:var(--bg2);border:1px solid var(--yellow);border-radius:10px;padding:8px 12px;margin-bottom:8px;font-size:12.5px;color:var(--text)}#wsb_root .wsb-nosv .wsb-btn{margin:2px 0 2px 6px}',
        '#wsb_root .wsb-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;margin:12px 0;text-align:left}#wsb_root .wsb-card{font:inherit;text-align:left;color:var(--text2);background:var(--bg3);border:1px solid var(--border);border-radius:8px;padding:10px 12px;cursor:pointer;font-size:12px}#wsb_root .wsb-card b{display:block;font-size:13px;color:var(--text);margin-bottom:2px}#wsb_root .wsb-card:hover{border-color:var(--accent)}#wsb_root .wsb-card:focus-visible{outline:2px solid var(--focus);outline-offset:1px}#wsb_root .wsb-mid2{justify-content:center}',
        '#wsb_root .wsb-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:4px 12px}#wsb_root .wsb-form .wsb-rowh{grid-column:1 / -1}#wsb_root .wsb-ta{font-family:"Courier New",monospace;resize:vertical;white-space:pre;overflow-x:auto}',
        // full screen: one fixed layer over the page (the safe areas of the iPhone app are in ios-styles.css, section 15)
        '#wsb_root .wsb-ed.wsb-full{position:fixed;inset:0;z-index:1000;overflow:auto;background:var(--bg1);padding:10px 12px 8px;box-sizing:border-box}',
        // a phone: the string button, + and Keep depths on one line, the typed line under them; only the bar stays in view (page kit), the panels come up from below
        '#wsb_root .wsb-ed[data-form="s"] .wsb-l2{flex-wrap:wrap}#wsb_root .wsb-ed[data-form="s"] .wsb-cmd{order:3;flex:1 1 100%}#wsb_root .wsb-ed[data-form="s"] .wsb-keep{margin-left:auto}#wsb_root .wsb-ed[data-form="s"] .wsb-facts{justify-content:space-between;gap:0 6px;padding:0 8px}#wsb_root .wsb-ed[data-form="s"] .wsb-kpis{gap:0 8px}#wsb_root .wsb-ed[data-form="s"] .wsb-land .wsb-f{gap:5px}#wsb_root .wsb-ed[data-form="s"] .wsb-land .wsb-in{width:84px;padding:1px 4px;letter-spacing:-.4px}#wsb_root .wsb-ed[data-form="s"] .wsb-facts{position:relative;margin-bottom:6px}#wsb_root .wsb-ed.wsb-zpad .wsb-draw{padding-top:44px;box-sizing:border-box}#wsb_root .wsb-zpt .wsb-draw{padding-top:20px;box-sizing:border-box}#wsb_root .wsb-ed[data-form="s"] :is([data-wsb-menu="view"],.wsb-kpis>.wts-m){position:static}#wsb_root .wsb-ed[data-form="s"] :is([data-wsb-menu="view"],.wsb-kpis>.wts-m)>.wts-p{left:0;right:0;width:auto;max-width:none}#wsb_root .wsb-ed[data-form="s"] :is(#wsb_sg_zoom,#wsb_pgt),#wsb_root .wsb-ed[data-form="s"]:is([data-view="well"],[data-view="sheet"]) .wsb-keep{display:none!important}#wsb_root .wsb-ed[data-form="s"] .wsb-cmdin .wsb-in{font-size:16px}#wsb_root .wsb-ed[data-form="s"] .wsb-chips{flex-wrap:nowrap;overflow-x:auto}#wsb_root .wsb-ed[data-form="s"] .wsb-chip{flex:0 0 auto}',
        // fingers: controls of 40 px (review phone-10); the zoom steps go on a phone (two fingers zoom the drawing)
        '#wsb_root .dtable th{font-size:11px}@media (max-width:359px){#wsb_root#wsb_root .wsb-ed[data-form="s"] .wsb-facts{height:auto;flex-wrap:wrap;padding-top:2px;padding-bottom:2px}}' +
        '@media (pointer:coarse){#wsb_root .wsb-in{font-size:16px}#wsb_root .wsb-btn,#wsb_root .wsb-chip,#wsb_root .wsb-lnk,#wsb_root .wsb-exp{min-height:40px;box-sizing:border-box}#wsb_root .wsb-lnk{min-width:40px}#wsb_root .wsb-hbtn.wsb-hbtn{min-width:36px;min-height:36px}#wsb_root .wsb-handle{gap:0;padding:1px}#wsb_root .wsb-chip{border-radius:20px}#wsb_root .wsb-det>summary,#wsb_root .wsb-fold>summary{padding:13px 0}#wsb_root .wsb-fits .wsb-lk,#wsb_root .wsb-ck .wsb-lk{padding:13px 0;min-width:40px}#wsb_root .wsb-ck .wsb-lk+.wsb-dis,#wsb_root .wsb-ck .wsb-dis{margin:0}#wsb_root .wsb-strs .wsb-tab,#wsb_root .wsb-cmdin .wsb-in{height:36px}#wsb_root .wsb-facts{height:40px}#wsb_root .wsb-land .wsb-in{height:34px;font-size:16px}#wsb_root button.wsb-kpi{height:36px}#wsb_root .wsb-status{height:40px}#wsb_root .wsb-msg .wsb-btn{height:36px;min-height:36px}#wsb_root .wsb-zoom .wts-b{height:36px}#wsb_root .wsb-zoom .wts-b--ic,#wsb_root .wsb-ovx{width:36px;height:36px}}',
        // every field of every tab for a finger: 36 px high and 16 px letters (smaller ones make the phone zoom the page)
        '@media (pointer:coarse){#wsb_root#wsb_root .wsb-in{font-size:16px;min-height:36px}#wsb_root#wsb_root :is(.wsb-tick,.wsh-x label,.wsb-tnt>summary){min-height:36px;box-sizing:border-box}#wsb_root#wsb_root .wsb-cn{padding-left:3px;padding-right:3px;letter-spacing:-.6px}#wsb_root#wsb_root .wsb-exp{min-height:36px}#wsb_root#wsb_root .wsh-l .wsh-d>summary{padding:11px 0}#wsb_root#wsb_root .wsb-svt .wsb-ci{min-width:84px}#wsb_root .wts-tabs--sub .wts-tab{min-height:36px}#wsb_root .wsb-land .wsb-in{height:36px}}',
        '@media (pointer:coarse){#wsb_root .wsb-ed[data-form="s"] .wsb-zoom :is([data-act="zoomin"],[data-act="zoomout"]){display:none}}'
    ].join('\n');
    function _css() {
        var d = _doc();
        if (!d || typeof d.createElement !== 'function' || d.getElementById('wsb_css')) return;
        var s = d.createElement('style');
        s.id = 'wsb_css'; s.textContent = CSS;
        (d.head || d.documentElement || d.body).appendChild(s);
    }
    function _shell() {
        var ic = function (act, sym, name, o) { return '<button type="button" class="wts-b wts-b--ic" data-act="' + act + '" aria-label="' + name + '"' + (o || '') + '><span aria-hidden="true">' + sym + '</span></button>'; };
        var men = function (id, label, o) { return '<span class="wts-m"' + (o || '') + '><button type="button" class="wts-b" id="' + id + '">' + label + ' \u25be</button><div class="wts-p"></div></span>'; };
        return '<div id="wsb_root" data-no-persist data-help="quick"><div class="wsb-ed" data-view="drawing">' +
            '<div class="wts-top rp-skip" data-rp-nosnap>' +
            '<div class="wts-bar" id="wsb_tb" role="group" aria-label="Schematic tools">' +
                '<div class="wts-tabs" id="wsb_tb_views" role="tablist" aria-label="Schematic views"></div>' +
                ic('undo', '&#8630;', 'Undo', ' aria-disabled="true" title="Nothing to undo"') + ic('redo', '&#8631;', 'Redo', ' aria-disabled="true" title="Nothing to do again"') +
                // the tools of the open tab (_syncBar). Simple | True: the two drawings of one model (plan section 17.3)
                '<span id="wsb_sg_mode"></span>' +
                '<span class="wts-m" data-wsb-menu="view" data-wsb-for="drawing" data-wsb-more="" data-help="views"><button type="button" class="wts-b" id="wsb_vb">View \u25be</button><div class="wts-p wts-p--l"><div id="wsb_vm" class="wsb-vm"></div><div id="wsb_vx"></div></div></span>' +
                '<button type="button" class="wts-b" data-wsb-for="tally" data-wsb-more="" data-wsb-to="tally" data-act="copy">Copy the table</button>' + men('wsb_cb', 'Columns', ' data-wsb-for="tally" data-wsb-more=""').replace('"wts-p"', '"wts-p wts-p--l"') +
                '<span id="wsb_sg_zoom"></span>' +
                '<span class="wsb-grp" data-wsb-for="sheet"><button type="button" class="wts-b wts-b--ic" id="wsb_pg0" data-wsb-to="sheet" data-act="sh-page" data-v="-1" aria-label="Sheet before" title="Sheet before"><span aria-hidden="true">\u2039</span></button><span class="wsb-pgt" id="wsb_pgt" aria-live="polite"></span>' +
                    '<button type="button" class="wts-b wts-b--ic" id="wsb_pg1" data-wsb-to="sheet" data-act="sh-page" data-v="1" aria-label="Next sheet" title="Next sheet"><span aria-hidden="true">\u203a</span></button></span>' +
                '<span id="wsb_tb_menus"></span>' +
                '<span class="wts-sp"></span>' +
                men('wsb_takeb', 'Take from', ' data-more="rare"') + men('wsb_sendb', 'Send to', ' data-more="rare"') +
                ic('full', '\u2922', 'Full screen', ' aria-pressed="false" data-more="" style="display:none"') +
                men('wsb_moreb', 'More').replace('"wts-b"', '"wts-b wts-more"') +
                // the main button of the open tab
                '<span class="wts-m" data-wsb-for="well" data-wsb-main><button type="button" class="wts-b wts-b--main" id="wsb_mw" data-brief="Add \u25be">Add a string \u25be</button><div class="wts-p"></div></span>' +
                '<button type="button" class="wts-b wts-b--main" id="wsb_railb" data-help="add" data-wsb-for="drawing" data-wsb-main data-act="rail" data-brief="Add" aria-controls="wsb_rail" aria-expanded="false" title="The list of equipment to add">Add equipment</button>' +
                '<button type="button" class="wts-b wts-b--main" data-wsb-for="tally" data-wsb-main data-wsb-to="tally" data-act="paste" data-brief="Paste\u2026">Paste a tally\u2026</button>' +
                '<button type="button" class="wts-b wts-b--main" data-wsb-for="sheet" data-wsb-main data-wsb-to="sheet" data-act="sh-pdf" data-brief="Save PDF" title="A PDF with one picture per sheet and its text, which you can search and copy">Save the sheet as PDF</button>' +
                '<button type="button" class="wts-b wts-b--main" data-wsb-for="assemblies" data-wsb-main data-wsb-to="shop" data-act="sh-new" data-brief="New">New record</button>' +
                '<button type="button" class="wts-b wts-b--main" id="wsb_dlgb" data-act="dlgmain" style="display:none">Draw this well</button>' +
            '</div>' +
            '<div class="wsb-l2" id="wsb_l2" data-help="typing">' +
                '<div class="wsb-strs" id="wsb_strs"><div class="wts-tabs wts-tabs--sub" id="wsb_tb_strs" role="tablist" aria-label="Active string" style="display:none"></div>' +
                    '<span class="wts-m" id="wsb_strm"><button type="button" class="wts-b" id="wsb_strb">Strings \u25be</button><div class="wts-p wts-p--l"></div></span>' +
                    '<span class="wts-m" id="wsb_tb_add" data-wsb-menu="add"><button type="button" class="wts-b wts-b--ic" id="wsb_addb" aria-label="Add a string" title="Add, change or remove a string">+</button><div class="wts-p wts-p--l" id="wsb_addp" data-help="well"></div></span>' +
                    // where the row panel has no column of its own it opens over the drawing with this button
                    '<button type="button" class="wts-b wsb-edit" id="wsb_sideb" data-act="side" style="display:none">Edit row</button></div>' +
                '<div class="wsb-cmd"><label class="wsb-lab" for="wsb_cmd">Type what to add or change</label>' +
                    '<div class="wsb-cmdin"><input type="text" id="wsb_cmd" class="wsb-in" data-no-decimal-comma autocomplete="off" spellcheck="false" autocapitalize="off" autocorrect="off" enterkeyhint="go" maxlength="12000" ' +
                        'aria-label="Type what to add or change, then press Enter" aria-describedby="wsb_cmd_pv" placeholder="packer at 2500 m">' +
                        '<button type="button" class="wts-b" data-act="cmdgo" title="Shows a preview first; press it again to make the change">Apply</button>' +
                        '<button type="button" class="wts-b wts-b--ic" data-act="cmdhelp" aria-expanded="false" aria-controls="wsb_help" aria-label="What can be typed" title="What can be typed">?</button></div>' +
                    // one layer under the typed line: a question, the preview, what can be typed, the examples
                    '<div class="wsb-under"><div id="wsb_ask" class="wsb-ask" role="alert" style="display:none"></div><div id="wsb_cmd_pv" class="wsb-pv" role="status" aria-live="polite" style="display:none"></div>' +
                        '<div id="wsb_help" class="wsb-help" role="region" aria-label="What can be typed" style="display:none"></div>' +
                        '<div class="wsb-cmdx"><div class="wsb-cmd-on" id="wsb_cmd_on"></div><div class="wsb-chips" id="wsb_chips" role="group" aria-label="Examples to try"></div></div></div></div>' +
                '<button type="button" class="wts-b wsb-keep" data-act="keep" data-help="keep" aria-pressed="true" aria-disabled="true" title="Nothing is drawn yet">Keep depths</button>' +
            '</div>' +
            '<div class="wsb-facts" id="wsb_facts" role="group" aria-label="This well"><div class="wsb-fit" id="wsb_fit" data-help="drawing" style="display:none"></div>' +
                '<span class="wts-m wsb-um"><button type="button" class="wts-u" id="wsb_ub" tabindex="-1" aria-label="Another unit for the bottom of the string" title="Type the depth in feet or metres">ft</button><div class="wts-p wts-p--l"></div></span>' +
                '<div class="wsb-kpis" id="wsb_kpis"><span class="wsb-kv" id="wsb_kv"></span>' +
                    '<button type="button" class="kpi wsb-kpi" id="wsb_ckb" data-act="gochecks" data-help="checks" title="Show the list of checks"><span class="kpi-l">Checks</span><span class="kpi-v"></span></button>' +
                    '<span class="wts-m" data-help="drawing"><button type="button" class="kpi wsb-kpi" id="wsb_pkb" title="How each packer sits in its casing"><span class="kpi-l">Packers</span><span class="kpi-v"></span></button><div class="wts-p wts-p--l wsb-pkp"><ul class="wsb-fits" id="wsb_pkl"></ul></div></span></div></div>' +
            '</div>' +
            '<div class="wts-body" id="wsb_body"><div class="wsb-work rp-skip" data-rp-nosnap>' +
            '<div id="wsb_dlg" class="wsb-dlg" role="dialog" aria-modal="false" tabindex="-1" style="display:none"></div>' +
            '<div class="wsb-main" id="wsb_main"><div id="wsb_rail" class="wsb-rail" data-help="add" style="display:none"></div>' +
                '<div id="wsb_stage" class="wsb-stage"><div id="wsb_view_drawing" class="wsb-view" data-wts-pane="drawing" data-help="drawing"><div id="wsb_nosv" class="wsb-nosv" style="display:none"></div>' +
 '<div class="wsb-dbox"><div class="wsb-zoom" role="group" aria-label="Zoom">' + ic('zoomout', '&#8722;', 'Zoom out', ' title="Zoom out"') + '<button type="button" class="wts-b wsb-zm" id="wsb_zoom" data-act="zoom100" title="Zoom to 100 %">100 %</button>' + ic('zoomin', '+', 'Zoom in', ' title="Zoom in"') +
                        '<button type="button" class="wts-b" data-act="fit" aria-pressed="false" title="Fit the whole well in the window">Whole well</button></div>' +
                    '<div id="wsb_draw" class="wsb-draw rp-skip" role="application" tabindex="0" aria-label="Well schematic" style="display:none"></div></div>' +
                    '<div id="wsb_empty" class="wsb-empty" data-help="quick"></div></div><div id="wsb_views"></div></div>' +
                '<div id="wsb_side" class="wsb-side" style="display:none"></div></div>' +
            '<div class="wts-status wsb-status" id="wsb_status"><div id="wsb_msg" class="wsb-msg" role="status" aria-live="polite" style="display:none"></div><div id="wsb_probe" class="wsb-probe is-hint" style="display:none">' + esc(_probeHint()) + '</div></div></div>' +
            '<div id="wsb_res" data-wts-pane="report" data-help="report"></div></div>' +
            '<div id="wsb_ctx" class="wsb-ctx rp-skip" data-rp-nosnap tabindex="-1" role="menu" aria-label="Row menu" style="display:none"></div></div></div>';
    }
    function render(body) {
        ST.renders++;
        ST.drag = null; ST.pend = null; ST.pv = false; ST.dlg = null; ST.mounted = []; ST.eat = false; ST.lay = null; ST.down = false; ST.later = false; ST.msgLater = false;
        ST.noteLater = null; ST.armNew = null; ST.tabSid = null; ST.full = false; ST.ctx2 = null; ST.cut = null; ST.marks = []; ST.hold = null; ST.pinch = null; ST.histAt = -1; ST.helpOn = false; ST.side = false; ST.rail = null; ST.ask = null; ST.askNow = false; ST.landed = null; ST.said = false;
        _css();
        if (!_ready()) {
            body.innerHTML = '<div id="wsb_root" data-no-persist data-help="quick"><div class="val-error">The Well Schematic Builder is not loaded.</div><div id="wsb_res">' + _notesHtml() + '</div></div>';
            return;
        }
        body.innerHTML = _shell();
        if ($('wsb_status')) $('wsb_status').__say = _sayApp;
        var root = $('wsb_root'), box = $('wsb_draw');
        if (root && typeof root.addEventListener === 'function') {
            // the page kit keeps the click of its menu buttons to itself, so a repaint held during that press ends here
            root.addEventListener('click', function (ev) { if ((ST.down || _held()) && ev.target && typeof ev.target.closest === 'function' && ev.target.closest('.wts-m,.wts-tabs-n')) _release(); }, true);
            root.addEventListener('click', _onClick);
            root.addEventListener('mousedown', _onMouseDown);
            root.addEventListener('keydown', _onKey);
            root.addEventListener('input', _onInput);
            root.addEventListener('change', _onChange);
            root.addEventListener('dblclick', _onDbl);
            root.addEventListener('toggle', _onToggle, true);
            root.addEventListener('paste', _onPaste);
            root.addEventListener('contextmenu', _onCtx);
            root.addEventListener('pointerdown', _pDown);
            root.addEventListener('pointermove', _pMove);
            ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { root.addEventListener(t, _pUp); });
            root.addEventListener('change', _dlgMark, true);      // a form keeps its change to itself
            // after the page's own handlers: the field in use has its id for the help, and the side panel its own help once it is used
            ['focusin', 'change', 'click'].forEach(function (t) { root.addEventListener(t, function (ev) {
                var e = ev.target; if (e && typeof e.closest === 'function' && t !== 'change') { if (e.closest('#wsb_side,[data-act="gochecks"],[data-act="side"]')) _helpMarks(true); else if (e.closest('#wsb_draw,#wsb_rail,.wts-tabs')) _helpMarks(false); }
                _names();
            }); });
        }
        if (box && typeof box.addEventListener === 'function') {
            box.addEventListener('touchmove', _tMove, { passive: false });
            box.addEventListener('wheel', _onWheel, { passive: false });
            box.addEventListener('touchend', _tEnd); box.addEventListener('touchcancel', _tEnd);
            box.addEventListener('pointerleave', function () { if (!ST.drag && !ST.probe) _probeAt(null); });
        }
        try { _mount(root); } catch (e) { _log('mount', e); }
        _lineBack();
        _paint('mount');
        // one calc per open: the host's restore runs hooks.after right after this; without the host the page calculates itself
        var AS = G.WTS_pageAutosave, hostRestores = false;
        try { hostRestores = !!(AS && typeof AS.page === 'function' && AS.page() === 'schematic' && typeof AS.enabled === 'function' && AS.enabled('schematic') && body.id === 'pgBody'); } catch (e2) { hostRestores = false; }
        if (!hostRestores) G.calcSchematic();
    }

    function _status() {
        var F = _F(), s = (G.WTS_state && G.WTS_state.schematic && typeof G.WTS_state.schematic === 'object') ? G.WTS_state.schematic : null;
        if (!s && _ready()) { try { var M = _M(), x = _sum(M); s = { ok: x.has, strings: x.strings, rows: x.rows, checksOpen: x.checksOpen, td_ft: x.td, ts: null }; } catch (e) { s = null; } }
        if (!s || !s.ok || !(s.strings > 0)) return { state: 'empty', at: null, text: 'No schematic yet', next: null };
        var text = _plural(s.strings, 'string', 'strings') + ', ' + _plural(s.rows, 'row', 'rows') + ((F && _fin(s.td_ft)) ? ', total depth ' + F.depth(s.td_ft) : '');
        return { state: (_fin(s.checksOpen) && s.checksOpen > 0) ? 'warn' : 'result', at: _fin(s.ts) ? new Date(s.ts).toISOString() : null, text: text.slice(0, 80), next: null };
    }

    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    // What the search box of the app (Ctrl+K) finds on this page besides the tabs: the parts of Well data, and the fields that stand there only while their part is open.
    // [tab, part of Well data, name, data-k]
    var FIND = [['well', 'ref', 'Depths are measured from', 'ref.datum'], ['well', 'ref', 'Rig or reference name', 'ref.name'], ['well', 'ref', 'Elevation above sea level', 'ref.elev_ft'], ['well', 'ref', 'Ground level', 'ref.gl_ft'],
        ['well', 'ref', 'Offshore well', 'ref.offshore'], ['tally', '', 'Density of the fluid in the well', 'fluid'], ['sheet', '', 'Paper', 'paper'], ['sheet', '', 'Orientation', 'land'], ['sheet', '', 'Simple or true view on the sheet', 'views'],
        ['sheet', '', 'Title of the drawing', 'doc-title'], ['sheet', '', 'Drawing number', 'doc-no'], ['sheet', '', 'Status of the drawing', 'doc-status'], ['sheet', '', 'Drawn by', 'doc-by'], ['sheet', '', 'Checked by', 'doc-chk'],
        ['sheet', '', 'Approved by', 'doc-app'], ['sheet', '', 'Notes on the drawing', 'doc-notes'], ['sheet', '', 'New revision', 'rev-label'], ['sheet', '', 'Issued by', 'rev-by']];
    function _goField(view, sec, k) {
        if (view === 'well') _open('well', { sec: sec }); else _setView(view);
        var r = $('wsb_root'), e = r ? r.querySelector(k ? '[data-k="' + k + '"]' : '.wsb-secs [data-v="' + sec + '"]') : null;      // a part of Well data: its small tab gets the focus
        if (e && G.WTS_panes && G.WTS_panes.reveal) G.WTS_panes.reveal(e, { focus: true, ring: true }); else if (e) e.focus();
    }
    function _findList() {
        var M = _M(), sea = !!(M && M.ref && M.ref.offshore), secs = (_X().wellview && _X().wellview.secs) || [], title = {}, out = [];
        _views().forEach(function (v) { title[v.name] = v.title || v.name; });
        secs.forEach(function (x) { var n = x[0] === 'wp' ? 'Strings from and to ' + x[1] : x[1]; title['well ' + x[0]] = x[1]; out.push({ id: '#' + x[0], label: n + ' · ' + title.well, names: [n], run: function () { _goField('well', x[0], ''); } }); });
        FIND.concat(sea ? [['well', 'ref', 'Water depth', 'ref.water_ft']] : []).forEach(function (f) {
            var n = f[3] === 'ref.gl_ft' && sea ? 'Seabed elevation' : f[2];
            if (title[f[0]]) out.push({ id: { well: 'wsb_w_', tally: 'wsb_t_', sheet: 'wsb_s_' }[f[0]] + f[3].replace(/[.-]/g, '_'), label: n + ' · ' + (title[f[0] + ' ' + f[1]] || title[f[0]]), names: [n], run: function () { _goField(f[0], f[1], f[3]); } });
        });
        return out;
    }

    G.WTS_calcRegistry.schematic = {
        key: 'schematic',
        title: 'Well Schematic Builder',
        navTitle: 'Well Schematic',
        sub: 'Casing, tubing and downhole equipment drawn to depth, with a tally',
        group: 'Production & Reservoir',
        icon: '&#8214;',
        desc: 'Build a completion or test-string schematic row by row, or by typing plain words: drawing, tally and report',
        status: _status,
        // silent + after: one calc per open. store: the page has no page scalars (every control is model-backed), so no page record is kept.
        hooks: { silent: true, store: function () { return true; }, after: function () { if ($('wsb_root')) G.calcSchematic(); } },
        find: _findList,
        render: render
    };

    G.WTS_schem_page = {
        api: api,
        state: function () {
            var M = _M();
            return { mounted: !!$('wsb_root'), sid: _sid(M), sel: ST.sel.slice(), view: ST.view, zoom: ST.zoom, fit: ST.fit, theme: _theme(M), undo: ST.undo.length, redo: ST.redo.length,
                     pending: !!ST.pend, dialog: ST.dlg ? ST.dlg.key : null, dragging: !!(ST.drag && ST.drag.on), message: ST.msg ? { text: ST.msg.text, kind: ST.msg.kind } : null,
                     mode: _isTrue(M) ? 'true' : 'simple', exag: _exag(M), full: ST.full, rail: !!$('wsb_root') && _railIs(M), side: SP ? SP.id() : null, selMode: ST.selMode, probe: ST.probe, marks: ST.marks.map(function (m) { return { md: m.md, text: m.text }; }), cut: ST.cut && !ST.cut.inner ? { sid: ST.cut.sid, md: ST.cut.md, ids: ST.cut.ids.slice() } : null, menu: ST.ctx2 ? ST.ctx2.id : null,
                     views: _views().map(function (v) { return v.name; }), modules: ST.mounted.map(function (x) { return x.key; }) };
        },
        model: function () { return _M(); },
        load: load, run: run, commit: commit,
        select: function (ids, o) { return _select(ids, o); },
        view: function (name) { return name == null ? ST.view : _setView(name); },
        undo: undo, redo: redo, dropAt: dropAt,
        test: {
            counts: function () { return { renders: ST.renders, calcs: ST.calcs }; },
            // the layout of the drawing as it is painted now (boxes in drawing px = client px of #wsb_canvas when it is not scaled)
            layout: function () { var D = _D(), M = _M(); return (D && _hasContent(M) && !_isTrue(M)) ? D.layout(M, _ctx(), _drawOpts(M)) : null; },
            notes: NOTES, notesTrue: NOTES_TRUE + NOTES_REST, checksCached: function () { return _checks(_M()); }, limits: { undo: UNDO_MAX, tally: TALLY_MAX, slop: DRAG_SLOP, longPress: LONG_MS, figRatio: FIG_RATIO }
        }
    };

    if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
        // units or the number format: every number and unit label on the page is written again; a held preview no longer means the same
        document.addEventListener('wts:unit-system-changed', function () {
            if (!$('wsb_root')) return;
            ST.pend = null; _clearPreview();
            if (ST.msg && /\d/.test([ST.msg.text].concat(ST.msg.lines || []).join(' '))) { ST.msg = null; _showMsg(); }      // a message with a number in the old unit
            _paint('units');
            G.calcSchematic();
        });
        // another well or project: the session state belonged to the other model (the host renders the page again and reads the store)
        ['wts:project-new', 'wts:project-loaded'].forEach(function (t) { document.addEventListener(t, function () { _forget(); ST.left = null; if (t === 'wts:project-new') { ST.view = 'drawing'; ST.seen = true; } }); });
        document.addEventListener('wts:well-changed', function (ev) {
            var a = ev && ev.detail ? ev.detail.action : '';
            if (a === 'rename' || a === 'move' || a === 'tree' || a === 'remove') return;
            _forget();
        });
        // a write that was not made here (another module, a key-level apply): read the store again
        document.addEventListener('wts:schematic-changed', function () {
            if (ST.writing) return;
            _forget();
            if ($('wsb_root')) { _clearPreview(); _paint('model'); G.calcSchematic(); }
        });
        // a press released outside the page, or with another button, gets no click from it: the repaint held during the press (_changed)
        // runs now; a primary release inside the page is followed by its click, which runs it first thing (after reading its target)
        document.addEventListener('click', function (ev) { var t = ev.target; if (t && typeof t.closest === 'function' && t.closest('[data-help-field^="wsb_"]')) _names(); }, true);      // a field name pressed in the help: the field can be found
        document.addEventListener('wts:page-leave', _leave);
        document.addEventListener('mouseup', function (ev) {
            if (!_held()) return;
            var root = $('wsb_root'), t = ev && ev.target;
            if (root && t && t.nodeType === 1 && typeof root.contains === 'function' && root.contains(t) && !(ev.button > 0)) return;
            _release();
        });
        document.addEventListener('pointercancel', function () { if (ST.down || _held()) _release(); });
        // "/" puts the cursor in the command box while the page is open and no field has the focus (plan D5)
        document.addEventListener('keydown', function (ev) {
            if (!ev || ev.key !== '/' || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
            if (!$('wsb_root') || _editable(ev.target)) return;
            var solo = _mods().filter(function (x) { return x.slot === 'view' && x.name === ST.view && x.m.solo === true; })[0], inp = $(solo ? (solo.m.cmd || 'wsb-none') : 'wsb_cmd');      // a view that stands alone names its own box (cmd), or has none
            if (!inp || typeof inp.focus !== 'function') return;
            ev.preventDefault();
            try { inp.focus(); } catch (e) { /* ignore */ }
        });
    }
    // ── the rows of this page in the header, its PDF, and what it takes from and gives to another page (docs/UI-PLAN.md 3.2, 3.12, 4.0) ──
    if (G.WTS_header && typeof G.WTS_header.items === 'function') G.WTS_header.items('schematic', { file: _fileRows, first: _firstRows, export: _exportRows });
    G.WTS_pageExport = G.WTS_pageExport || {};
    G.WTS_pageExport.schematic = Object.assign(G.WTS_pageExport.schematic || {}, { pdf: function () { var X = _sheetExt(); if (ST.view === 'report' || !X || !_hasContent(_M())) return _pageReport(); X.exportAs('pdf', api()); } });
    if (G.WTS_takeFrom && typeof G.WTS_takeFrom.register === 'function') G.WTS_takeFrom.register({ id: 'schematic_wellperf', label: 'Nodal Analysis', hint: 'strings, survey', to: ['schematic'],
        ready: function () { var m = _wpModel(), w = m && m.well; return (w && ((w.strings || []).length || (w.survey || []).length)) ? { ok: true } : { ok: false, why: 'No strings or survey there yet' }; }, run: function () { _open('well', { sec: 'wp' }); } });
    // full screen is part of this shell and is on (plan D12: tests schem-p1-canvas, a safe-area rule in ios-styles.css)
    if (G.WTS_schem && G.WTS_schem.FEATURES) G.WTS_schem.FEATURES.fullscreen = true;
    if (typeof G.addEventListener === 'function') {
        G.addEventListener('resize', function () {       // the drawing is laid out for the width it has
            if (!$('wsb_draw') || ST.drag) return;
            var f0 = $('wsb_root').querySelector('.wsb-ed').getAttribute('data-form'), M = _M();
            _fullBox($('wsb_root').querySelector('.wsb-ed'));                 // the help came or went
            if (f0 !== _form()) _syncToolbar(M);                             // another form: the panels take their other place
            _frame();
            if (ST.figW && _hasContent(M) && ST.figW !== _figW()) G.calcSchematic();
            if (!ST.lay) return;
            var w = _availW(), h = _drawRoom(), b = $('wsb_draw');
            if (w && ST.w !== w) { _paint('zoom'); return; }
            if (h === ST.h) return;
            if (ST.fit) _paint('zoom');                                      // the whole well is drawn for the height it has
            else { ST.h = h; if (b) b.style.maxHeight = h ? _px(h) : ''; }
        });
    }
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var e = G.WTS_calcRegistry && G.WTS_calcRegistry.schematic, P = G.WTS_schem_page, X = G.WTS_schem_ext, fails = [];
    if (!e || e.group !== 'Production & Reservoir' || typeof e.render !== 'function' || typeof e.status !== 'function') fails.push('registry entry');
    if (typeof G.calcSchematic !== 'function') fails.push('calcSchematic');
    ['api', 'state', 'model', 'load', 'run', 'commit', 'select', 'view', 'undo', 'redo', 'dropAt'].forEach(function (n) { if (!P || typeof P[n] !== 'function') fails.push('WTS_schem_page.' + n); });
    if (!X || !X.row || !X.tally || !X.checks || !X.steps || !X.survey) fails.push('default modules');
    if (P && Math.max(P.test.notes.length, P.test.notesTrue.length) + 'Notes '.length > 600) fails.push('the Notes text is over 600 characters');
    if (e && /safety|electrical|voltage|kill|vogel|deliverab|meter proving/i.test([e.title, e.navTitle, e.sub, e.desc].join(' '))) fails.push('a word the sidebar search pins');
    if (fails.length && typeof console !== 'undefined') console.error('[schematic page self-test] FAILED: ' + fails.join(', '));
})();
