// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 plug-in page — Well Schematic Builder (route schematic, ids wsb_*), release 6.0 Wave 0: the page shell
// docs/WELL-SCHEMATIC-PLAN.md sections 2 (D1 to D15) and 9. Frozen contract: tests/_schem-shapes.js (API.WTS_schem_page, EXT_*).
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
//     outlives the item it edits, and a field commits to the item it was drawn for, never to "whatever is selected now".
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
//   - The drawing: a click or press in the open part of a symbol (the bore of a tool or a tubing run) finds the row by the drawing's
//     own layout boxes (inner strings only: a press in an annulus selects nothing); a part is revealed by scrolling the drawing box
//     only (the page scroll would slide it under the sticky toolbar).
//     Touch: a swipe scrolls, a press held 400 ms (event time stamps) drags a selected tool; every drag has a button twin.
//
// MARKUP   #wsb_root[data-no-persist] > .wsb-ed.rp-skip[data-rp-nosnap] (toolbar with the File menu, #wsb_cmd, #wsb_cmd_pv, #wsb_chips,
//          KPI strip, #wsb_draw [role=application], the module slots) + #wsb_res (.rbox report blocks: figure, Summary — its first row
//          "Schematic" is the Quick Report key line —, Casing programme, "String tally — <name>" per inner string, Checks, Notes). Until
//          the checks of a later wave exist, Checks holds a titled note ("Note …"), never a ✓. The editor is never in a report; the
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
//   The row panel (key row, side slot) and the Tally view (key tally, view:tally) of this wave are modules of this file,
//   registered only when no other file has taken the key.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var UNDO_MAX = 50, DRAG_SLOP = 6, LONG_MS = 400, TALLY_MAX = 60, ZOOM_MIN = 0.25, ZOOM_MAX = 8, ZOOM_STEP = 1.25, TV_NEAR = 24;      // TV_NEAR: px from the path within which a press in the True view has a depth
    // PV_MAX: the preview names every moved row, so its cap is far above any real entry (200 commands; schem-3, 2026-12-21: was 40)
    var FIG_W = 640, FIG_H = 680, FIG_RATIO = 1.3, PV_MAX = 4000, DASH = '\u2014';
    var KEY_RE = /^[a-z][a-z0-9_]{0,31}$/, SLOT_RE = /^(rail|side|dialog)$|^(view|menu):([a-z][a-z0-9_-]{0,23})$/;
    var NOTES = 'A schematic drawing: not to scale across the well, and the depth scale is compressed where break marks show. ' +
        'Depths are measured depths from the stated reference; each row starts where the rows above it end. ' +
        'A length marked \u2248 is a placeholder until the real length is entered. Pipe sizes come from the pipe table of the app; ' +
        'tool diameters and ratings stay blank until entered. Every number is a screening value built from the entered lengths \u2014 ' +
        'not a design check or a certification. Undo and redo last while this page stays open.';

    // session state: nothing here is stored. raw / M = the stored text last seen and its model (frozen).
    var ST = { known: false, raw: null, M: null, sid: null, sel: [], view: 'drawing', zoom: 1, fit: false, undo: [], redo: [], pend: null, pv: false,
               msg: null, drag: null, eat: false, dlg: null, writing: 0, busyN: 0, lay: null, ctx: null, ctxM: null, w: 0, mounted: [], renders: 0, calcs: 0,
               down: false, later: false, msgLater: false,     // down: a pointer press inside the page; later / msgLater: a repaint / a message held until it ends
               noteLater: null, armNew: false, tabSid: null, h: 0 };   // a field note held during a press; New asked once; the tab last scrolled to; the room measured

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
    function _forget() { ST.undo = []; ST.redo = []; ST.sel = []; ST.sid = null; ST.pend = null; ST.drag = null; ST.dlg = null; ST.msg = null; ST.known = false; ST.raw = null; ST.M = null; }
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
        var S = _S(), f = (S && ST.sel.length) ? S.find(M, ST.sel[ST.sel.length - 1]) : null;
        if (f && (f.type === 'row' || f.type === 'string')) ST.sid = f.sid;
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
        ST.pend = null;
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
        var before = _snap(o.label), w = _write(M2, o.reason || 'edit');
        if (!w.ok) { _flash(w.error.text, 'error'); return false; }
        ST.undo.push(before);
        if (ST.undo.length > UNDO_MAX) ST.undo.shift();
        ST.redo = [];
        if (o.resetSid) ST.sid = null;
        ST.sel = _cleanSel(ST.M, o.sel || []);
        _follow(ST.M);
        ST.msg = o.msg ? _msgOf(o.msg, o.kind || 'ok', o.more) : null;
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
        ST.msg = { text: word + (lab ? ': ' + lab : '') + (/[\u2026!?]$/.test(lab) ? '' : '.'), kind: 'info' };
        _changed(reason);
        return true;
    }
    function undo() { return _step2(ST.undo, ST.redo, 'undo', 'Undone'); }
    function redo() { return _step2(ST.redo, ST.undo, 'redo', 'Done again'); }

    // commit(result, label): an operation result ({ok, M, sel, notes}) or a dry run of the command box ({ok, M2, sel, lines})
    function commit(res, label) { return _commit(res, label, null); }
    // said: the message shown after the change (the command box passes its full "do" lines; the label is cut for the undo title)
    function _commit(res, label, said) {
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
        var lab = String(label || res.label || 'Edit'), first = (typeof said === 'string' && said) ? said : lab, text = first + (/[.!?\u2026]$/.test(first) ? '' : '.');
        // every note, one line each: the rows that moved are all named (plan v2; schem-3, 2026-12-21: was the first three, 600 characters)
        return _adopt(M2, { label: lab, sel: res.sel, reason: 'edit', msg: text, more: notes.filter(function (n) { return typeof n === 'string' && n !== ''; }), kind: 'ok' });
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
            return _adopt(null, { label: 'New schematic', sel: [], reason: reason || 'new', resetSid: true, msg: 'The schematic was cleared. Undo brings it back while this page stays open.', kind: 'info' });
        }
        if (typeof M2 !== 'object' || M2.v !== 1 || !Array.isArray(M2.strings)) { _flash('That is not a schematic of this app.', 'error'); return false; }
        var name = _title(M2);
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
            r = S.op.moveTo(M, f.sid, id, md, { fmt: F, mode: mode });
            label = 'Move ' + f.obj.name + ' to ' + F.depth(md);
        } else {
            var sid = (typeof o.sid === 'string' && _str(M, o.sid)) ? o.sid : _sid(M), spec = (item && typeof item === 'object') ? item : { kind: String(item) };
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
    function _showMsg() {
        var el = $('wsb_msg');
        if (!el) return;
        var m = ST.msg;
        if (!m || !m.text) { el.innerHTML = ''; el.style.display = 'none'; return; }
        var lines = (Array.isArray(m.lines) && m.lines.length) ? m.lines : [m.text];
        // the first line in the colour of its kind, then the engine's notes (the rows that moved), one line each
        el.innerHTML = '<div style="color:var(' + (KIND_VAR[m.kind] || KIND_VAR.info) + ')">' + esc(lines[0]) + '</div>' +
            lines.slice(1).map(function (l) { return '<div class="wsb-msg-n"> ' + esc(l) + '</div>'; }).join('');
        el.style.display = '';
    }
    function _flash(text, kind) {
        ST.msg = { text: String(text == null ? '' : text).slice(0, 600), kind: kind || 'info' };
        if (ST.down && $('wsb_root')) { ST.msgLater = true; return; }     // a press: shown when it ends (it would push the page down under the pointer)
        _showMsg();
    }
    function _clearPreview() { ST.pv = false; var el = $('wsb_cmd_pv'); if (el) { el.innerHTML = ''; el.style.display = 'none'; } }
    var PV_HEAD = { ok: 'Preview \u2014 press Enter again, or Apply, to make this change:', many: 'Preview \u2014 press Enter again, or Apply, to make these changes:',
                    ask: 'Check the name, then press Enter again, or Apply, to confirm:', error: 'Nothing was changed:', info: '' };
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
    function _env(M) { var F = _F(); return { metric: !!(F && F.metric()), sid: _sid(M), sel: ST.sel.slice(), ctx: _ctx(), fmt: F, mode: _mode(M) }; }
    // run(text): a dry run on the current model, shown in the preview list and held for the second Enter. Nothing is applied.
    function run(text) {
        var C = _C(), M = _M(), t = String(text == null ? '' : text);
        if (!C || !_ready()) return { ok: false, M2: null, lines: [{ kind: 'error', text: 'The command box is not available.' }], sel: [], label: '', errors: [{ code: 'UNKNOWN_VERB', text: 'The command box is not available.', at: 0, candidates: [] }] };
        var P;
        try { P = C.plan(M, t, _env(M)); } catch (e) { _log('plan', e); P = { ok: false, M2: null, lines: [{ kind: 'error', text: 'This command could not be read.' }], sel: [], label: '', errors: [] }; }
        ST.pend = P.ok ? { text: t } : null;
        ST.msg = null; _showMsg();
        _preview(P.lines, P.ok ? (P.ask ? 'ask' : 'ok') : 'error');
        return P;
    }
    function _apply(text) {        // the second Enter: planned again on the model as it is now, then committed
        var C = _C(), M = _M(), P;
        ST.pend = null;
        try { P = C.plan(M, text, _env(M)); } catch (e) { _log('plan', e); P = null; }
        if (!P || !P.ok) { _preview(P ? P.lines : [{ kind: 'error', text: 'This command could not be read.' }], 'error'); return false; }
        var dos = (P.lines || []).filter(function (l) { return l && l.kind === 'do' && typeof l.text === 'string' && l.text; }).map(function (l) { return l.text; });
        var said = dos.length ? dos[0].replace(/[.\s]+$/, '') + (dos.length > 1 ? ', and ' + _plural(dos.length - 1, 'more change', 'more changes') : '') + '.' : null;
        var ok = P.page === 'undo' ? undo() : (P.page === 'redo' ? redo() : _commit(P, P.label, said));
        if (ok) { var inp = $('wsb_cmd'); if (inp) inp.value = ''; _clearPreview(); }
        return ok;
    }
    function _cmdGo() {
        var inp = $('wsb_cmd'), text = inp ? String(inp.value == null ? '' : inp.value) : '';
        if (text.trim() === '') { _clearPreview(); ST.pend = null; _flash('Type what to add or change, for example: packer at 2500 m.', 'info'); return false; }
        if (ST.pend && ST.pend.text === text) return _apply(text);
        run(text);
        return false;
    }
    function _cmdClear() { var inp = $('wsb_cmd'); if (inp) inp.value = ''; ST.pend = null; _clearPreview(); ST.msg = null; _showMsg(); }

    // ── selection, view, active string ─────────────────────────────────────────────────────────────────────
    function _select(ids, o) {
        var M = _M(), next = _cleanSel(M, ids);
        ST.sel = (o && o.add) ? _cleanSel(M, ST.sel.concat(next)) : next;
        _follow(M);
        ST.msg = null;
        _paint('select');
        return ST.sel.slice();
    }
    function _views() {
        var out = [{ name: 'drawing', title: 'Drawing' }], seen = { drawing: 1 };
        _mods().forEach(function (x) { if (x.slot === 'view' && !seen[x.name]) { seen[x.name] = 1; out.push({ name: x.name, title: String(x.m.title || x.name) }); } });
        return out;
    }
    function _setView(name) {
        if (!_views().some(function (v) { return v.name === name; })) return ST.view;
        ST.view = name;
        _paint('view');
        return ST.view;
    }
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
    function _loadSample(key) {
        var L = _L(), s = (L && L.SAMPLES && typeof key === 'string' && Object.prototype.hasOwnProperty.call(L.SAMPLES, key)) ? L.SAMPLES[key] : null, M2 = null;
        try { M2 = s ? s.build() : null; } catch (e) { _log('sample', e); M2 = null; }
        if (!M2) { _flash('The example could not be built (the pipe table is not loaded).', 'error'); return false; }
        return load(M2, 'sample');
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
            var want = {};
            Array.prototype.slice.call(q.attributes || []).forEach(function (at) { want[at.name] = 1; if (p.getAttribute(at.name) !== at.value) p.setAttribute(at.name, at.value); });
            Array.prototype.slice.call(p.attributes || []).forEach(function (at) { if (!want[at.name]) p.removeAttribute(at.name); });
            if (p.tagName === 'INPUT' && p !== act) {
                var ty = String(p.getAttribute('type') || 'text').toLowerCase();
                if (ty === 'checkbox' || ty === 'radio') p.checked = q.hasAttribute('checked');
                else { var v = q.getAttribute('value'); v = v == null ? '' : v; if (p.value !== v) p.value = v; }
            }
            if (_leaf(p) && _leaf(q)) { if (p.textContent !== q.textContent) p.textContent = q.textContent; }
            else _patch(p, q, act);
        }
    }
    function _morph(el, h) {
        var d = _doc(), tmp = null;
        if (!el) return;
        if (d && typeof d.createElement === 'function' && el.firstChild) { tmp = d.createElement('div'); tmp.innerHTML = h; }
        if (tmp && _sameShape(el, tmp)) _patch(el, tmp, d.activeElement);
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
    function _menuHtml(name, title, inner) {
        return '<details class="wsb-menu" data-wsb-menu="' + name + '"><summary class="wsb-btn">' + esc(title) + '</summary><div class="wsb-pop">' + inner + '</div></details>';
    }
    function _fileItems() {
        var L = _L(), S = (L && L.SAMPLES) || {}, h = '';
        Object.keys(S).forEach(function (k) {
            var s = S[k];
            if (!KEY_RE.test(k) || !s || typeof s.build !== 'function') return;
            h += '<button type="button" class="wsb-item" data-act="sample" data-v="' + k + '">' + esc(s.name) + (s.units === 'm' ? ' \u2014 laid out in metres' : ' \u2014 laid out in feet') + '</button>';
        });
        return h + '<button type="button" class="wsb-item" data-act="new">' + NEW_TEXT + '</button>';
    }
    var NEW_TEXT = 'New \u2014 clear this schematic', NEW_ASK = 'Press again to clear the schematic (Undo brings it back)';
    // close: the question was taken back by a click elsewhere, so the menu that asked it closes too
    function _disarmNew(close) {
        ST.armNew = false;
        var b = $('wsb_tb_menus') ? $('wsb_tb_menus').querySelector('[data-act="new"]') : null, d = (b && typeof b.closest === 'function') ? b.closest('details') : null;
        if (b && b.textContent !== NEW_TEXT) b.textContent = NEW_TEXT;
        if (close && d) d.removeAttribute('open');
    }
    function _mount(root) {
        var mods = _mods(), rail = '', side = '', view = {}, menu = {}, menuTitle = {};
        ST.mounted = [];
        mods.forEach(function (x) {
            if (x.slot === 'rail') rail += _box(x, true);
            else if (x.slot === 'side') side += _box(x, true);
            else if (x.slot === 'view') view[x.name] = (view[x.name] || '') + _box(x, false);
            else if (x.slot === 'menu') { menu[x.name] = (menu[x.name] || '') + _box(x, false); if (!menuTitle[x.name]) menuTitle[x.name] = String(x.m.title || x.name); }
        });
        var eRail = $('wsb_rail'), eSide = $('wsb_side'), eViews = $('wsb_views'), eMenus = $('wsb_tb_menus'), eMain = $('wsb_main');
        if (eRail) { eRail.innerHTML = rail; eRail.style.display = rail ? '' : 'none'; }
        if (eSide) { eSide.innerHTML = side; eSide.style.display = side ? '' : 'none'; }
        if (eMain) eMain.className = 'wsb-main' + (rail ? ' wsb-has-rail' : '') + (side ? ' wsb-has-side' : '');
        if (eViews) eViews.innerHTML = Object.keys(view).map(function (n) { return '<div class="wsb-view" data-wsb-view="' + n + '" style="display:none">' + view[n] + '</div>'; }).join('');
        if (eMenus) {
            eMenus.innerHTML = _menuHtml('file', 'File', _fileItems() + (menu.file || '')) +
                Object.keys(menu).filter(function (n) { return n !== 'file'; }).map(function (n) { return _menuHtml(n, menuTitle[n], menu[n]); }).join('');
        }
        mods.forEach(function (x) {
            if (x.slot === 'dialog') return;
            var sec = root.querySelector('[data-wsb-ext="' + x.key + '"]'), el = sec ? sec.querySelector('.wsb-ext-b') : null;
            if (!el) return;
            _fill(x, el, undefined); _bind(x, el, undefined);
            ST.mounted.push({ key: x.key, m: x.m, slot: x.slot, name: x.name, el: el, arg: undefined });
        });
    }
    function _extRender(why) {
        ST.mounted.forEach(function (x) {
            if (x.slot === 'view' && x.name !== ST.view) return;          // a hidden view is painted when it is shown
            try {
                if (typeof x.m.render === 'function') x.m.render(api(), why, x.arg);
                else if (why !== 'mount') _fill(x, x.el, x.arg, true);
            } catch (e) { _log('module "' + x.key + '" render', e); }
        });
    }
    function _open(key, arg) {
        var m = (typeof key === 'string' && KEY_RE.test(key)) ? _X()[key] : null, box = $('wsb_dlg'), d = _doc();
        if (!m || m.slot !== 'dialog' || !box) return false;
        _close(true);
        var x = { key: key, m: m, slot: 'dialog', name: null, arg: arg }, title = String(m.title || '');
        box.innerHTML = '<section class="wsb-ext" data-wsb-ext="' + key + '"><div class="wsb-dlg-h"><div class="wsb-ext-t">' + esc(title) + '</div>' +
            '<button type="button" class="wsb-btn" data-act="dlgclose" aria-label="Close ' + esc(title || 'the panel') + '">Close</button></div><div class="wsb-ext-b"></div></section>';
        box.setAttribute('aria-label', title || 'Panel');
        box.style.display = '';
        x.el = box.querySelector('.wsb-ext-b');
        ST.dlg = { key: key, arg: arg, back: (d && d.activeElement && d.activeElement !== d.body) ? d.activeElement : null };
        _fill(x, x.el, arg); _bind(x, x.el, arg);
        ST.mounted.push(x);
        try { if (typeof m.render === 'function') m.render(api(), 'open', arg); } catch (e) { _log('module "' + key + '" render', e); }
        try { box.focus(); } catch (e2) { /* focus is a convenience */ }
        return true;
    }
    function _close(quiet) {
        var box = $('wsb_dlg'), dlg = ST.dlg;
        ST.dlg = null;
        ST.mounted = ST.mounted.filter(function (x) { return x.slot !== 'dialog'; });
        if (box) { box.innerHTML = ''; box.style.display = 'none'; }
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
                (head || []).map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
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
        var x0 = (b.offsetLeft || 0) - (ss.offsetLeft || 0), x1 = x0 + (b.offsetWidth || 0);
        if (x0 < ss.scrollLeft) ss.scrollLeft = Math.max(0, x0 - 8);
        else if (x1 > ss.scrollLeft + cw) ss.scrollLeft = x1 - cw + 8;
    }
    function _press(sel, on) { var root = $('wsb_root'), b = root ? root.querySelector(sel) : null; if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    function _syncToolbar(M) {
        var root = $('wsb_root'), vs = $('wsb_tb_views'), ss = $('wsb_tb_strs'), views = _views();
        if (!views.some(function (v) { return v.name === ST.view; })) ST.view = 'drawing';
        if (vs) {
            _morph(vs, views.map(function (v) {
                var on = v.name === ST.view;
                return '<button type="button" role="tab" id="wsb_vt_' + v.name + '" class="wsb-tab" data-act="view" data-v="' + v.name + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '">' + esc(v.title) + '</button>';
            }).join(''));
        }
        var sid = _sid(M), strs = (M && M.strings) || [];
        if (ss) {
            _morph(ss, strs.map(function (s, i) {
                var on = s.id === sid;
                return '<button type="button" role="tab" id="wsb_st_' + esc(s.id) + '" class="wsb-tab" data-act="sid" data-v="' + esc(s.id) + '" aria-selected="' + on + '" tabindex="' + ((on || (!sid && i === 0)) ? 0 : -1) + '">' + esc(s.name) + '</button>';
            }).join(''));
            ss.style.display = strs.length ? '' : 'none';
            if (sid !== ST.tabSid) { ST.tabSid = sid; _tabInView(ss); }
        }
        [['undo', ST.undo, 'Undo', 'Nothing to undo'], ['redo', ST.redo, 'Redo', 'Nothing to do again']].forEach(function (p) {
            var b = root.querySelector('[data-act="' + p[0] + '"]'), last = p[1].length ? p[1][p[1].length - 1] : null;
            if (!b) return;
            b.setAttribute('aria-disabled', last ? 'false' : 'true');
            b.setAttribute('title', last ? p[2] + (last.label ? ': ' + last.label : '') : p[3]);
        });
        _press('[data-act="fit"]', ST.fit);
        var th = _theme(M), has = _hasContent(M);
        _press('[data-act="theme"][data-v="dark"]', th === 'dark'); _press('[data-act="theme"][data-v="paper"]', th === 'paper');
        // the theme is a setting of the stored model: with nothing drawn there is nothing to set it on (no record is made for it)
        Array.prototype.slice.call(root.querySelectorAll('[data-act="theme"]') || []).forEach(function (b) {
            b.setAttribute('aria-disabled', has ? 'false' : 'true');
            b.setAttribute('title', has ? (b.getAttribute('data-v') === 'paper' ? 'Draw on white, as printed' : 'Draw on the dark page background') : 'Nothing is drawn yet');
        });
        var tv = _isTrue(M);
        _press('[data-act="mode"][data-v="simple"]', !tv); _press('[data-act="mode"][data-v="true"]', tv);
        Array.prototype.slice.call(root.querySelectorAll('[data-act="mode"]') || []).forEach(function (b) {
            b.setAttribute('aria-disabled', has ? 'false' : 'true');
            b.setAttribute('title', !has ? 'Nothing is drawn yet' : (b.getAttribute('data-v') === 'true' ? 'The well along its real path, lengths to scale' : 'The schematic: long pipe intervals are shortened'));
        });
        // Keep depths: pressed while view.keep is on (the default); a setting of the stored model, so disabled while nothing is drawn
        var kb = root.querySelector('[data-act="keep"]'), keep = _keep(M);
        if (kb) {
            kb.setAttribute('aria-pressed', keep ? 'true' : 'false');
            kb.setAttribute('aria-disabled', has ? 'false' : 'true');
            kb.setAttribute('title', !has ? 'Nothing is drawn yet' : (keep ? 'On: a change takes its length from the pipe run below; the rows below keep their depths'
                : 'Off: a change moves the rows below it (a plain tally)'));
        }
    }
    function _syncCmd(M) {
        var on = $('wsb_cmd_on'), ch = $('wsb_chips'), inp = $('wsb_cmd'), sid = _sid(M), s = sid ? _str(M, sid) : null, F = _F();
        if (on) on.textContent = s ? 'Commands work on: ' + s.name : 'No string is active: start one, for example with \u201c' + _exStart() + '\u201d.';
        if (ch) _morph(ch, _chipList(M).map(function (p) { return '<button type="button" class="wsb-chip" data-act="chip" data-v="' + esc(p) + '">' + esc(p) + '</button>'; }).join(''));
        if (inp && typeof inp.setAttribute === 'function') inp.setAttribute('placeholder', (F && F.metric()) ? 'packer at 2500 m' : 'packer at 8200 ft');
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
        var out = ['packer at ' + at(0.75), 'add landing nipple at ' + at(0.8), 'sliding sleeve at ' + at(0.6) + ' and ' + at(0.65)];
        s.rows.forEach(function (r, j) { if (k < 0 && !_isPipe(r.kind)) k = j; });
        if (k >= 0 && d.rows[k]) out.push('move row ' + (k + 1) + ' to ' + dep(F.dv(d.rows[k].top, 'length') + 2 * st), 'delete row ' + (k + 1));
        out.push('undo');
        return out;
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
    function _paintKpis(M) {
        var el = $('wsb_kpis'), F = _F();
        if (!el) return;
        var s = _sum(M);
        el.innerHTML = _kpi('Total depth', F.depth(s.td)) + _kpi('String bottom', F.depth(s.stringBot)) + _kpi('Deepest shoe', F.depth(s.deepestShoe)) +
            _kpi('Tools', s.has ? _cnt(s.tools) : DASH) + _kpi('Rows', s.has ? _cnt(s.rows) : DASH) + _kpi('Open checks', s.checksOpen === null ? DASH : _cnt(s.checksOpen));
    }
    function _availW() { var b = $('wsb_stage'), w = b ? (b.clientWidth || 0) : 0; return w > 0 ? Math.max(280, Math.min(_isTrue(_M()) ? 1200 : 760, Math.floor(w) - 4)) : 0; }      // a deviated well needs the width
    // the height the drawing box may take: what the scrolling page body shows under the sticky toolbar (measured; 0 = not laid out).
    // The box is never taller, so the whole well ("Whole well") and the box's own scroll bars are in sight once it is scrolled to
    function _room() {
        var pg = $('pgBody'), tb = $('wsb_tb'), h = pg ? (pg.clientHeight || 0) : 0, t = tb ? (tb.offsetHeight || 0) : 0;
        return (h > 0 && $('wsb_root') && pg.contains($('wsb_root'))) ? Math.max(220, Math.round(h - t - 24)) : 0;
    }
    function _availH() {
        var r = _room();
        if (r) return Math.max(200, r - 4);                                   // the box border
        var h = _fin(G.innerHeight) ? G.innerHeight : 800;
        return Math.max(320, Math.min(900, Math.round(h * 0.72) - 8));
    }
    function _drawOpts(M) {
        var o = { theme: _theme(M), sel: ST.sel.slice(), fmt: _F(), uid: 'wsbe-' }, w = _availW();
        ST.w = w; ST.h = _room();
        if (w) o.width = w;
        if (ST.fit) o.height = _availH(); else o.zoom = ST.zoom;
        return o;
    }
    function _emptyHtml() {
        var F = _F(), key = (F && F.metric()) ? 'b2' : 'a1', L = _L(), has = !!(L && L.SAMPLES && L.SAMPLES[key]);
        return '<div class="wsb-empty-in"><div class="wsb-empty-t">No schematic yet</div>' +
            (ST.raw !== null && ST.M === null ? '<p>The schematic stored for this well could not be read by this version of the app. It is kept as it is until you replace it.</p>' : '') +
            '<p>Load the example to see a finished well, or describe your own in the box above, one item after the other.</p>' +
            '<p class="wsb-hint">For example: <span class="wsb-code">' + esc(_exStart()) + '</span>, then <span class="wsb-code">' + ((F && F.metric()) ? 'packer at 2500 m' : 'packer at 8200 ft') + '</span>.</p>' +
            (has ? '<button type="button" class="wsb-btn wsb-pri" data-act="sample" data-v="' + key + '">Load the example</button>' : '') + '</div>';
    }
    function _paintDraw(M) {
        var box = $('wsb_draw'), empty = $('wsb_empty'), D = _D();
        if (!box || !empty) return;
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
        box.setAttribute('aria-label', (tv ? 'Well along its path' : 'Well schematic') + (name ? ' of ' + name : '') + '. Click or tap a part to select it; the arrow keys move the selection along the active string and Delete removes the selected row.');
        box.innerHTML = '<div class="wsb-canvas" id="wsb_canvas" style="position:relative;width:' + _px(r.width) + ';height:' + _px(r.height) + '">' + r.svg +
            '<div id="wsb_ghost" class="wsb-ghost" aria-hidden="true" style="display:none"><span></span></div></div>';
        // a selected tool can be dragged along its string: only that part takes the touch away from scrolling
        var S = _S();
        if (!tv) ST.sel.forEach(function (id) {
            var f = S.find(M, id);
            if (!f || f.type !== 'row' || _isPipe(f.obj.kind)) return;
            var g = box.querySelector('[data-wsb="row"][data-id="' + id + '"]');
            if (g && g.classList) g.classList.add('wsb-grab');
        });
    }
    function _showViews() {
        var d = $('wsb_view_drawing'), v = $('wsb_views');
        if (d) d.style.display = ST.view === 'drawing' ? '' : 'none';
        if (v) Array.prototype.slice.call(v.children || []).forEach(function (p) { p.style.display = p.getAttribute('data-wsb-view') === ST.view ? '' : 'none'; });
    }
    function _paint(why) {
        var root = $('wsb_root');
        if (!root || !_ready() || !$('wsb_tb')) return;
        var sig = _focusSig(root), M = _M();
        try {
            _syncToolbar(M); _syncCmd(M);
            if (why !== 'select' && why !== 'view' && why !== 'zoom') _paintKpis(M);
            _paintDraw(M);
            _showViews();
        } catch (e) { _log('paint', e); ST.msg = { text: 'The schematic could not be drawn. Nothing was lost: the stored schematic is unchanged.', kind: 'error' }; }
        _extRender(why);
        _showMsg();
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
        if (n.classList) n.classList.add('wsb-f-err');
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
                '<p class="wsb-hint">' + (f.type === 'string' ? 'The rows of this string are in the tally; pick one to edit it.' : 'This kind of item is edited in the well-data panel, which is not part of this build yet.') + '</p>';
        }
        var L = _L(), e = L ? L.entry(o.kind) : null, lu = F.lab('length', 'ft'), su = F.lab('lengthSmall', 'in'), many = I.ids.length > 1;
        var h = '<div class="wsb-rowh">' + (many ? esc(_plural(I.ids.length, 'row', 'rows') + ' selected on ' + I.s.name) : 'Row ' + (f.i + 1) + ' of ' + esc(I.s.name) + ': ' + esc((e && e.name) || o.kind)) + '</div>';
        if (!many) {
            h += (I.d ? '<div class="wsb-rowd">' + esc(F.depth(I.d.top)) + ' to ' + esc(F.depth(I.d.bot)) + '</div>' : '') +
                ui.field('Name', o.name, { k: 'name', maxlength: 80 }) +
                ui.field('Length (' + lu + ')', F.cellText(o.len_ft, 'length'), { k: 'len_ft', type: 'num', maxlength: 24, note: o.lenNom ? '\u2248 a placeholder: enter the real length' : (o.lens_ft ? 'the sum of its measured joints' : '') }) +
                ui.field('OD (' + su + ')', _fin(o.od_in) ? F.cellText(o.od_in, 'lengthSmall') : '', { k: 'od_in', type: 'size', maxlength: 24, aria: 'Outside diameter (' + su + ')', placeholder: 'blank', note: '' }) +
                ui.field('ID (' + su + ')', _fin(o.id_in) ? F.cellText(o.id_in, 'lengthSmall') : '', { k: 'id_in', type: 'size', maxlength: 24, aria: 'Inside diameter (' + su + ')', placeholder: 'blank', note: '' });
        }
        h += '<div class="wsb-btns">' + ui.btn('Move up', 'rowup') + ui.btn('Move down', 'rowdown') + ui.btn('Duplicate', 'rowdup') + ui.btn('Delete', 'rowdel') + '</div>';
        if (!many && _isPipe(o.kind)) h += '<p class="wsb-hint">A run of pipe fills the space between other rows, so it is not moved to a depth: change its length, or move the rows around it.</p>';
        else if (!many) h += '<div class="wsb-moveto">' + ui.field('Move to depth (' + lu + ')', '', { k: 'moveto', type: 'depth', maxlength: 24, placeholder: I.d ? F.cellText(I.d.top, 'length') : '', note: '' }) + ui.btn('Move', 'rowmove') + '</div>';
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
        if (!s) return '<p class="wsb-hint">' + (_hasContent(M) ? 'Pick a string in the toolbar to see its tally.' : 'The tally lists the rows of the active string once there is one.') + '</p>';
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
    // a module is registered only when no other file has taken its key (the lanes' own files load before this one)
    function _default(k, m) { var X = _X(); if (!X[k]) { m.key = k; m.builtin = true; X[k] = m; } }
    _default('row', { order: 10, slot: 'side', title: 'Selected row', html: _rowHtml, bind: _rowBind, act: _rowAct });
    _default('tally', { order: 10, slot: 'view:tally', title: 'Tally', html: _tallyHtml, act: _tallyAct });

    // ── the report blocks (#wsb_res) and WTS_state.schematic ───────────────────────────────────────────────
    function _rrow(label, value) { return '<div class="rrow"><span class="rl">' + esc(label) + '</span><span class="rv">' + esc(value) + '</span></div>'; }
    function _notesHtml() { return '<div class="info-bar" style="margin-top:8px"><b>Notes</b> ' + esc(NOTES) + '</div>'; }
    function _figure(M, F) {
        var D = _D(), name = _title(M), o = { theme: 'paper', compact: true, scale: 'fit', zoom: 1, width: FIG_W, height: FIG_H, sel: [], fmt: F, uid: 'wsbr-', aria: 'Well schematic' + (name ? ': ' + name : '') };
        var r = D.svg(M, _ctx(), o);
        if (r.height > FIG_RATIO * r.width) { o.height = Math.floor(FIG_RATIO * r.width); r = D.svg(M, _ctx(), o); }
        return r;
    }
    function _checkLines(M) {
        var S = _S(), out = [], col = { ok: '--green', warn: '--yellow', bad: '--red' };
        var line = function (k, t) { t = String(t); out.push('<div style="color:var(' + col[k] + ')">' + esc((k === 'ok' ? '\u2713 ' : (k === 'bad' ? '\u2717 ' : '\u26a0 ')) + (t.length > 290 ? t.slice(0, 287) + '\u2026' : t)) + '</div>'); };
        if (typeof S.checks === 'function') {
            var list = [], ig = Array.isArray(M.ignore) ? M.ignore : [], ran = true;
            try { list = (S.checks(M, _ctx()) || []).filter(function (c) { return c && c.sev !== 'note' && ig.indexOf(c.key) === -1; }); } catch (e) { _log('checks', e); list = []; ran = false; }
            if (!ran) line('warn', 'The checks could not be made.');
            else if (!list.length) line('ok', 'No open checks.');
            list.slice(0, 12).forEach(function (c) { line(c.sev === 'error' ? 'bad' : 'warn', c.text); });
            if (list.length > 12) line('warn', _plural(list.length - 12, 'more check is', 'more checks are') + ' open.');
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
    function _resHtml(M) {
        var S = _S(), F = _F(), ui = UI, h = '';
        if (!_hasContent(M)) {
            return '<div class="rbox"><div class="rbox-title">Summary</div><div class="info-bar">No schematic yet: load the example or type a description in the box above.</div></div>' + _notesHtml();
        }
        var s = _sum(M), name = _title(M), lu = F.lab('length', 'ft'), fig = _figure(M, F);
        h += '<div class="rbox"><div class="rbox-title">Well schematic</div><div class="wsb-fig">' + fig.svg + '</div></div>';
        h += '<div class="rbox"><div class="rbox-title">Summary</div>' + _rrow('Schematic', _plural(s.strings, 'string', 'strings') + ', ' + _plural(s.rows, 'row', 'rows') + ', ' + _plural(s.tools, 'tool', 'tools') + (s.td !== null ? ', total depth ' + F.depth(s.td) : '')) +
            (name ? _rrow('Title', name) : '') + _rrow('Depth reference', M.ref.datum + (M.ref.name ? ' \u2014 ' + M.ref.name : '')) +
            (_fin(M.ref.elev_ft) ? _rrow('Reference elevation', F.len(M.ref.elev_ft)) : '') +
            (s.td !== null ? _rrow('Total depth', F.depth(s.td)) : '') + (s.deepestShoe !== null ? _rrow('Deepest casing shoe', F.depth(s.deepestShoe)) : '') +
            (s.stringBot !== null ? _rrow('Bottom of the inner string', F.depth(s.stringBot)) : '') +
            _rrow('Strings', _cnt(s.strings)) + _rrow('Rows', _cnt(s.rows)) + _rrow('Tools', _cnt(s.tools)) + _rrow('Lines and cables', _cnt(s.lines)) +
            (M.perfs.length ? _rrow('Perforation intervals', _cnt(M.perfs.length)) : '') +
            M.forms.slice(0, 12).map(function (fo) { return _rrow('Formation top: ' + (fo.name || 'Formation'), F.depth(fo.top_ft)); }).join('') +
            (M.forms.length > 12 ? _rrow('More formation tops', _cnt(M.forms.length - 12)) : '') + (s.rev ? _rrow('Revision', s.rev) : '') + '</div>';
        // casing programme
        var cas = M.strings.filter(function (x) { return x.role === 'casing'; }), D = S.depths(M, _ctx());
        h += '<div class="rbox"><div class="rbox-title">Casing programme</div>';
        if (!cas.length) h += '<div class="wsb-cap">No casing strings yet.</div>';
        else {
            h += ui.table(['String', 'Size', 'Weight (' + F.lab('linearMass', 'lb/ft') + ')', 'Grade', 'Top (' + lu + ')', 'Shoe (' + lu + ')', 'Hole', 'Cement top (' + lu + ')'], cas.map(function (c) {
                var P = c.pipe || {}, d = D.byString[c.id];
                return [{ text: c.name }, { text: _fin(P.od_in) ? F.sizeName(P.od_in) : DASH }, { text: _num(F, P.wt_ppf, 'linearMass', 2, 2), num: true }, { text: P.grade || DASH },
                        { text: _num(F, c.top_ft, 'length', 2, 2), num: true }, { text: (d && c.rows.length) ? _num(F, d.bot, 'length', 2, 2) : DASH, num: true },
                        { text: _fin(c.hole_in) ? F.sizeName(c.hole_in) : DASH }, { text: _num(F, c.toc_ft, 'length', 2, 2), num: true }];
            }), { id: 'wsb_casing' });
        }
        h += '</div>';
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
            h += '<div class="rbox"><div class="rbox-title">String tally \u2014 ' + esc(nm + (k > 1 ? ' (' + k + ')' : '')) + '</div>' +
                '<div class="wsb-cap">' + esc(_plural(b.t.length, 'row', 'rows') + ', bottom at ' + F.depth(b.t[b.t.length - 1].bot)) + '</div>' + (b.html || '') +
                (i === boxes.length - 1 && cut ? '<div class="wsb-cap"><b>Note</b> ' + esc(_plural(cut, 'more row is', 'more rows are') + ' in the Tally view (this report lists ' + _cnt(TALLY_MAX) + ').') + '</div>' : '') + '</div>';
        });
        h += '<div class="rbox"><div class="rbox-title">Checks</div>' + _checkLines(M) + '</div>';
        return h + _notesHtml();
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
        var p = _pt(ev), it = p ? _items() : null, M = _M(), inner = {}, id = null;
        if (p && M && ST.lay && ST.lay.tv) { var md = _tvMd(p), at = md === null ? null : _S().at(M, _sid(M), md); return at ? at.id : null; }
        if (!it || !M) return null;
        (M.strings || []).forEach(function (s) { if (s.role === 'tubing') inner[s.id] = 1; });
        for (var i = 0; i < it.length; i++) {
            var x = it[i];
            if (x && x.id && x.type === 'row' && inner[x.sid] === 1 && p.x >= x.x0 && p.x <= x.x1 && p.y >= x.y0 && p.y <= x.y1) id = x.id;
        }
        return id;
    }
    // bring a part into view inside the drawing box only (scrolling the page would slide it under the sticky toolbar)
    function _reveal(id) {
        var box = $('wsb_draw'), it = _items(), x = null, i;
        if (box && ST.lay && ST.lay.tv) {
            var f = _S().find(_M(), id), d = f && f.type === 'row' ? _S().depths(_M(), null).byString[f.sid].rows[f.i] : null, q = d ? ST.lay.map.xyOf((d.top + d.bot) / 2) : null, bh = box.clientHeight || 0, bw = box.clientWidth || 0;
            if (!q || !(bh > 0)) return;
            if (q.y - 40 < (box.scrollTop || 0) || q.y + 40 > (box.scrollTop || 0) + bh) box.scrollTop = Math.max(0, q.y - bh / 2);
            if (q.x - 40 < (box.scrollLeft || 0) || q.x + 40 > (box.scrollLeft || 0) + bw) box.scrollLeft = Math.max(0, q.x - bw / 2);
            return;
        }
        if (!box || !it) return;
        for (i = 0; i < it.length; i++) if (it[i] && it[i].id === id) x = it[i];
        var h = box.clientHeight || 0, top = box.scrollTop || 0, pad = 24;
        if (!x || !(h > 0)) return;
        if (x.y0 - pad < top) box.scrollTop = Math.max(0, x.y0 - pad);
        else if (x.y1 + pad > top + h) box.scrollTop = x.y1 + pad - h;
    }
    function _dragEnd() {
        var D = ST.drag, box = $('wsb_draw'), g = $('wsb_ghost');
        ST.drag = null;
        if (g) g.style.display = 'none';
        if (box && box.classList) box.classList.remove('wsb-dragging');
        if (D && D.cap && box) { try { if (typeof box.releasePointerCapture === 'function') box.releasePointerCapture(D.pid); } catch (e) { /* already released */ } }
    }
    function _pDown(ev) {
        ST.down = true;                                // a commit made by the blur of this press repaints when the press ends (_changed)
        if (ST.drag) _dragEnd();                       // a drag whose release was lost never carries over to this press
        ST.eat = false;
        var t = ev && ev.target;
        if (!t || typeof t.closest !== 'function' || !t.closest('#wsb_draw') || (ev.button != null && ev.button !== 0)) return;
        var g = t.closest('[data-wsb="row"]'), id = g ? g.getAttribute('data-id') : (t.closest('[data-wsb]') ? null : _hitRow(ev)), S = _S(), M = _M();
        if (!id || ST.sel.indexOf(id) === -1 || !S || !M) return;       // only a selected row is dragged: the first tap selects
        var f = S.find(M, id), p = _pt(ev);
        if (!f || f.type !== 'row' || _isPipe(f.obj.kind) || !p || !ST.lay || ST.lay.tv) return;      // no drag in the True view: "move to depth" and the tally do it
        var d = S.depths(M, _ctx()).byString[f.sid], row = d ? d.rows[f.i] : null;
        if (!row) return;
        ST.drag = { id: id, sid: f.sid, name: f.obj.name, top: d.top, md0: row.top, md: row.top, dy: p.y - ST.lay.map.yOf(row.top), pid: ev.pointerId,
                    x0: ev.clientX, y0: ev.clientY, t0: ev.timeStamp || 0, touch: ev.pointerType === 'touch', on: false, cap: false };
    }
    function _pMove(ev) {
        if (ST.down && ev && ev.pointerType !== 'touch' && ev.buttons === 0) _release();   // a press whose release never reached the page
        var D = ST.drag, F = _F();
        if (!D || !ST.lay || (D.pid != null && ev.pointerId != null && ev.pointerId !== D.pid)) return;
        if (ev.pointerType === 'mouse' && ev.buttons === 0) { _dragEnd(); return; }        // released outside the window
        if (!D.on) {
            var dist = Math.abs((ev.clientX || 0) - D.x0) + Math.abs((ev.clientY || 0) - D.y0), held = (ev.timeStamp || 0) - D.t0 >= LONG_MS;
            if (dist < DRAG_SLOP) return;
            if (D.touch && !held) { ST.drag = null; return; }                               // a swipe: the drawing scrolls
            D.on = true;
            var box = $('wsb_draw');
            if (box) {
                if (box.classList) box.classList.add('wsb-dragging');
                try { if (typeof box.setPointerCapture === 'function' && D.pid != null) { box.setPointerCapture(D.pid); D.cap = true; } } catch (e) { D.cap = false; }
            }
        }
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        var p = _pt(ev);
        if (!p) return;
        // the depth under the pointer, on a step of 0.1 display unit, never above the string top
        var md = F.fromDisp(Math.round(F.dv(ST.lay.map.mdOf(p.y - D.dy), 'length') * 10) / 10, 'length');
        D.md = Math.max(D.top, _fin(md) ? md : D.md0);
        var g = $('wsb_ghost');
        if (g) { g.style.top = _px(ST.lay.map.yOf(D.md)); if (g.firstChild) g.firstChild.textContent = 'Move ' + D.name + ' to ' + F.depth(D.md); g.style.display = ''; }
    }
    function _pUp(ev) {
        var D = ST.drag, ty = ev ? ev.type : '';
        // the press ends. A cancelled one gets no click: repaint now. A mouse or pen release is followed by its click, which runs the held
        // repaint. A finger tap gets its compatibility mouse events (the blur of a field) and its click only after pointerup, so for a
        // tap the press lasts until that click; a finger drag gets no click, so it ends here
        if (ty === 'pointercancel') _release();
        else if (ty === 'pointerup' && (ev.pointerType !== 'touch' || (D && D.on))) ST.down = false;
        if (!D || (D.pid != null && ev && ev.pointerId != null && ev.pointerId !== D.pid)) return;
        if (ev && ev.type === 'lostpointercapture' && (ev.target !== $('wsb_draw') || !D.cap)) return;
        _dragEnd();
        if (!D.on) return;
        ST.eat = true;                                 // the click that ends a drag selects nothing
        if (ev && (ev.type === 'pointercancel' || ev.type === 'lostpointercapture')) return;
        if (Math.abs(D.md - D.md0) > 1e-6) dropAt({ id: D.id }, D.md);
    }
    function _tMove(ev) {      // touch: once the press was held, or a drag runs, the move is the drag and not a scroll
        var D = ST.drag;
        if (D && (D.on || (ev.timeStamp || 0) - D.t0 >= LONG_MS) && ev.cancelable !== false && typeof ev.preventDefault === 'function') ev.preventDefault();
    }

    // ── clicks and keys (one listener each on #wsb_root) ───────────────────────────────────────────────────
    function _editable(t) {
        if (!t || t.nodeType !== 1) return false;
        var n = String(t.localName || t.tagName || '').toLowerCase();
        return n === 'input' || n === 'textarea' || n === 'select' || t.isContentEditable === true;
    }
    function _zoom(f) { ST.fit = false; ST.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, ST.zoom * f)); _paint('zoom'); }
    function _act(name, b) {
        var v = b.getAttribute('data-v'), menu = typeof b.closest === 'function' ? b.closest('details') : null;
        if (name === 'view') _setView(v);
        else if (name === 'sid') _setSid(v);
        else if (name === 'undo') undo();
        else if (name === 'redo') redo();
        else if (name === 'zoomin') _zoom(ZOOM_STEP);
        else if (name === 'zoomout') _zoom(1 / ZOOM_STEP);
        else if (name === 'fit') { ST.fit = !ST.fit; ST.zoom = 1; _paint('zoom'); }
        else if (name === 'theme') _setTheme(v);
        else if (name === 'mode') _setMode(v);
        else if (name === 'keep') _setKeep();
        else if (name === 'sample') _loadSample(v);
        else if (name === 'new') { if (!ST.armNew && _hasContent(_M())) { ST.armNew = true; b.textContent = NEW_ASK; return true; } _disarmNew(); load(null, 'new'); }
        else if (name === 'cmdgo') _cmdGo();
        else if (name === 'chip') { var inp = $('wsb_cmd'); if (inp) { inp.value = String(v || ''); run(inp.value); try { inp.focus(); } catch (e) { /* ignore */ } } }
        else if (name === 'dlgclose') _close(false);
        else return false;
        if (menu && (name === 'sample' || name === 'new')) menu.removeAttribute('open');
        return true;
    }
    function _onClick(ev) {
        var root = $('wsb_root'), t = ev && ev.target;
        if (!root || !t || typeof t.closest !== 'function') { _release(); return; }
        // what was clicked is read first: the repaint held during the press (_changed) runs next and may replace the clicked node
        var b = t.closest('[data-act]');
        // any other click takes the question back; a click on a menu button (summary) is left to the browser, which opens or closes that menu
        if (ST.armNew && !(b && b.getAttribute('data-act') === 'new')) _disarmNew(!t.closest('summary'));
        if (b && root.contains(b)) {
            var name = b.getAttribute('data-act'), sec = b.closest('[data-wsb-ext]'), key = (sec && root.contains(sec)) ? sec.getAttribute('data-wsb-ext') : null, m = key ? _X()[key] : null;
            var off = b.getAttribute('aria-disabled') === 'true' && name !== 'undo' && name !== 'redo';
            _release();
            if (off) return;
            if (m && typeof m.act === 'function') {
                var done = false;
                try { done = !!m.act(name, b, api()); } catch (e) { _log('module "' + key + '" act', e); done = true; }
                if (done) return;
            }
            _act(name, b);
            return;
        }
        var inDraw = !!t.closest('#wsb_draw'), eat = ST.eat, g = null, lab = null, id = null;
        if (inDraw && !eat) {
            g = t.closest('[data-wsb]'); lab = g ? null : t.closest('[data-label-for]');
            id = g ? g.getAttribute('data-id') : (lab ? lab.getAttribute('data-label-for') : _hitRow(ev));
        }
        _release();
        if (!inDraw) return;
        if (eat) { ST.eat = false; return; }
        if (!id) { if (ST.sel.length) _select([]); return; }
        if (ev.ctrlKey || ev.metaKey || ev.shiftKey) _select(ST.sel.indexOf(id) === -1 ? ST.sel.concat([id]) : ST.sel.filter(function (x) { return x !== id; }));
        else _select([id]);
    }
    function _stepSel(k) {
        var M = _M(), sid = _sid(M), s = sid ? _str(M, sid) : null;
        if (!s || !s.rows.length) return false;
        var n = s.rows.length, first = -1, last = -1;
        s.rows.forEach(function (r, i) { if (ST.sel.indexOf(r.id) !== -1) { if (first < 0) first = i; last = i; } });
        var to = k === 'Home' ? 0 : (k === 'End' ? n - 1 : (k === 'ArrowDown' ? (last < 0 ? 0 : Math.min(n - 1, last + 1)) : (first < 0 ? n - 1 : Math.max(0, first - 1))));
        _select([s.rows[to].id]);
        _reveal(s.rows[to].id);
        return true;
    }
    function _delSel() {
        var S = _S(), M = _M(), sid = _sid(M), ids = _selRows(M, sid);
        if (!ids.length) return false;
        var s = _str(M, sid), one = ids.length === 1 ? S.find(M, ids[0]).obj.name : _plural(ids.length, 'row', 'rows');
        commit(S.op.deleteRows(M, sid, ids, { fmt: _F(), mode: _mode(M) }), 'Delete ' + one + ' from ' + s.name);
        return true;
    }
    function _onKey(ev) {
        var t = ev && ev.target, k = ev ? ev.key : '';
        // a key is never part of a press: a repaint still held from one runs before the key acts (a modifier held for Shift-click is part of it)
        if ((ST.down || _held()) && !/^(Shift|Control|Alt|Meta|AltGraph|CapsLock)$/.test(k)) _release();
        if (t && t.id === 'wsb_cmd') {
            if (k === 'Enter') { ev.preventDefault(); _cmdGo(); }
            else if (k === 'Escape') { ev.preventDefault(); _cmdClear(); }
            return;
        }
        if (_editable(t)) return;                      // a field keeps its own keys: text undo, Delete, the arrows
        if (ev.ctrlKey || ev.metaKey) {
            var kl = String(k).toLowerCase();
            if (ev.altKey) return;
            if (kl === 'z' && !ev.shiftKey) { if (undo()) ev.preventDefault(); }
            else if (kl === 'y' || (kl === 'z' && ev.shiftKey)) { if (redo()) ev.preventDefault(); }
            return;
        }
        if (ev.altKey) return;
        if (k === 'Escape') {
            if (ST.armNew) _disarmNew(true);
            if (ST.drag) { _dragEnd(); ev.preventDefault(); }
            else if (ST.dlg) { _close(false); ev.preventDefault(); }
            else if (ST.sel.length) { _select([]); ev.preventDefault(); }
            return;
        }
        if (t && typeof t.closest === 'function' && t.closest('button, a, summary, [role="tab"]')) return;      // a focused control keeps Enter, Space and the arrows
        if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Home' || k === 'End') { if (_stepSel(k)) ev.preventDefault(); }
        else if (k === 'Delete' || k === 'Backspace') { if (_delSel()) ev.preventDefault(); }
    }
    function _onInput(ev) {
        var t = ev && ev.target;
        if (ST.down || _held()) _release();           // typing is never part of a press (a list box that kept the release ends it here)
        if (!t || t.id !== 'wsb_cmd') return;
        if (ST.pend || ST.pv) { ST.pend = null; _clearPreview(); }     // the entry changed: the preview no longer describes it
        if (ST.msg) { ST.msg = null; _showMsg(); }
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
        var t = ev && ev.target;
        if (ST.drag && t && typeof t.closest === 'function' && t.closest('.wsb-grab') && typeof ev.preventDefault === 'function') { ev.preventDefault(); return; }
        if (!ST.drag && (ST.down || _held())) _release();         // a long press or a right click: no click follows it
    }

    // ── the page ───────────────────────────────────────────────────────────────────────────────────────────
    var CSS = [
        '#wsb_root{--wsb-gap:12px}',
        '#wsb_root .wsb-tb{position:sticky;top:-24px;z-index:6;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;background:var(--bg1);border:1px solid var(--border);border-radius:10px;padding:8px 10px;margin-bottom:var(--wsb-gap)}',
        '#wsb_root .wsb-seg,#wsb_root .wsb-grp{display:inline-flex;flex-wrap:wrap;gap:4px;align-items:center}',
        '#wsb_root .wsb-seg{background:var(--bg0);border:1px solid var(--border);border-radius:8px;padding:2px}',
        '#wsb_root .wsb-tab,#wsb_root .wsb-btn,#wsb_root .wsb-chip,#wsb_root .wsb-item,#wsb_root .wsb-lnk{font:inherit;font-size:12px;font-weight:600;line-height:1.2;color:var(--text);background:var(--bg4);border:1px solid var(--border);border-radius:6px;padding:6px 10px;cursor:pointer}',
        '#wsb_root .wsb-tab{background:transparent;border-color:transparent;color:var(--text2)}',
        '#wsb_root .wsb-tab[aria-selected="true"],#wsb_root .wsb-btn[aria-pressed="true"],#wsb_root .wsb-pri{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}',
        '#wsb_root .wsb-btn:hover,#wsb_root .wsb-chip:hover,#wsb_root .wsb-item:hover{border-color:var(--border-light)}',
        '#wsb_root .wsb-btn[aria-disabled="true"]{opacity:.45;cursor:default}',
        '#wsb_root :is(.wsb-tab,.wsb-btn,.wsb-chip,.wsb-item,.wsb-lnk,.wsb-in,.wsb-draw,summary):focus-visible{outline:2px solid var(--focus);outline-offset:1px}',
        '#wsb_root .wsb-menu{position:relative}#wsb_root .wsb-menu>summary{list-style:none;display:inline-block}#wsb_root .wsb-menu>summary::-webkit-details-marker{display:none}',
        '#wsb_root .wsb-pop{position:absolute;right:0;top:calc(100% + 4px);z-index:7;min-width:230px;max-width:86vw;display:flex;flex-direction:column;gap:4px;background:var(--bg2);border:1px solid var(--border-light);border-radius:8px;padding:6px;box-shadow:0 8px 24px rgba(0,0,0,.45)}',
        '#wsb_root .wsb-item{text-align:left;background:transparent;border-color:transparent;font-weight:500}',
        '#wsb_root .wsb-cmd{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:var(--wsb-gap)}',
        '#wsb_root .wsb-lab{display:block;font-size:11px;font-weight:700;color:var(--text2);text-transform:uppercase;letter-spacing:.3px;margin-bottom:5px}',
        '#wsb_root .wsb-cmdin{display:flex;gap:8px;align-items:stretch}#wsb_root .wsb-cmdin .wsb-in{flex:1 1 auto;min-width:0;font-size:14px;padding:9px 11px}',
        '#wsb_root .wsb-in{font:inherit;font-size:13px;color:var(--text);background:var(--bg1);border:1px solid var(--border);border-radius:6px;padding:7px 9px;width:100%;min-width:0;box-sizing:border-box}',
        '#wsb_root .wsb-in[aria-invalid="true"]{border-color:var(--red)}',
        '#wsb_root .wsb-cmd-on{font-size:11.5px;color:var(--text3);margin-top:6px}',
        '#wsb_root .wsb-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}#wsb_root .wsb-chip{font-weight:500;font-size:11.5px;color:var(--text2);background:var(--bg1);border-radius:14px;padding:4px 10px}',
        '#wsb_root .wsb-pv{margin-top:8px;border-top:1px solid var(--border);padding-top:8px;font-size:12.5px}#wsb_root .wsb-pv-h{font-weight:700;color:var(--text2);margin-bottom:4px}',
        '#wsb_root .wsb-pv-l{margin:0;padding-left:18px;color:var(--text)}#wsb_root .wsb-pv-l li{margin:2px 0}#wsb_root .wsb-pv-note{color:var(--text2)}#wsb_root .wsb-pv-ask{color:var(--yellow);font-weight:600}#wsb_root .wsb-pv-error{color:var(--red)}',
        '#wsb_root .wsb-msg{font-size:12.5px;margin:0 2px var(--wsb-gap)}#wsb_root .wsb-msg-n{color:var(--text2);margin-top:2px}',
        '#wsb_root .wsb-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:8px;margin-bottom:var(--wsb-gap)}',
        '#wsb_root .wsb-kpi{background:var(--bg3);border:1px solid var(--border);border-radius:8px;padding:8px 11px;min-width:0}',
        '#wsb_root .wsb-kpi .kpi-l{font-size:10.5px;font-weight:700;color:var(--text2);text-transform:uppercase;letter-spacing:.4px}#wsb_root .wsb-kpi .kpi-v{font-size:16px;font-weight:700;color:var(--text);margin-top:3px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',
        '#wsb_root .wsb-main{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--wsb-gap);align-items:start;margin-bottom:16px}',
        '#wsb_root .wsb-main.wsb-has-side{grid-template-columns:minmax(0,1fr) 300px}#wsb_root .wsb-main.wsb-has-rail{grid-template-columns:240px minmax(0,1fr)}#wsb_root .wsb-main.wsb-has-rail.wsb-has-side{grid-template-columns:240px minmax(0,1fr) 300px}',
        '#wsb_root .wsb-stage{min-width:0}#wsb_root .wsb-rail,#wsb_root .wsb-side,#wsb_root .wsb-dlg{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:10px 12px;min-width:0}',
        '#wsb_root .wsb-dlg{margin-bottom:var(--wsb-gap)}#wsb_root .wsb-dlg-h{display:flex;justify-content:space-between;align-items:center;gap:8px}',
        '#wsb_root .wsb-draw{overflow:auto;max-height:72vh;border:1px solid var(--border);border-radius:10px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-overflow-scrolling:touch}',
        '#wsb_root .wsb-canvas{margin:0 auto}#wsb_root .wsb-canvas svg{display:block}#wsb_root .wsb-draw [data-wsb],#wsb_root .wsb-draw [data-label-for]{cursor:pointer}',
        // no touch-action:none on the grabbed part: a swipe there still scrolls the drawing; a held press becomes the drag (the touchmove listener)
        '#wsb_root .wsb-draw .wsb-grab{cursor:grab}#wsb_root .wsb-draw.wsb-dragging,#wsb_root .wsb-draw.wsb-dragging .wsb-grab{cursor:grabbing}',
        '#wsb_root .wsb-ghost{position:absolute;left:0;right:0;height:0;border-top:2px dashed #58a6ff;pointer-events:none}',
        '#wsb_root .wsb-ghost span{position:absolute;left:8px;top:-22px;background:#58a6ff;color:#0d1117;font-size:11px;font-weight:700;padding:2px 7px;border-radius:4px;white-space:nowrap}',
        '#wsb_root .wsb-empty{border:1px dashed var(--border-light);border-radius:10px;padding:26px 18px;text-align:center;color:var(--text2);font-size:13px}#wsb_root .wsb-empty p{margin:6px auto;max-width:520px}',
        '#wsb_root .wsb-empty-t{font-size:16px;font-weight:700;color:var(--text);margin-bottom:6px}#wsb_root .wsb-empty .wsb-btn{margin-top:10px}',
        '#wsb_root .wsb-code{font-family:"Courier New",monospace;color:var(--text);background:var(--bg1);border:1px solid var(--border);border-radius:4px;padding:1px 5px;white-space:nowrap}',
        '#wsb_root .wsb-hint,#wsb_root .wsb-cap{font-size:12px;color:var(--text3);margin:6px 0}',
        '#wsb_root .wsb-ext+.wsb-ext{margin-top:12px;border-top:1px solid var(--border);padding-top:10px}#wsb_root .wsb-ext-t{font-size:12px;font-weight:800;color:var(--accent);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px}',
        '#wsb_root .wsb-rowh{font-size:13px;font-weight:700;color:var(--text);margin-bottom:2px}#wsb_root .wsb-rowd{font-size:12px;color:var(--text2);margin-bottom:8px;font-variant-numeric:tabular-nums}',
        '#wsb_root .wsb-f{display:block;margin:0 0 8px}#wsb_root .wsb-f-l{display:block;font-size:11px;font-weight:600;color:var(--text2);margin-bottom:3px}#wsb_root .wsb-f-n{display:block;font-size:11px;line-height:1.35;min-height:1.35em;color:var(--text3);margin-top:2px}#wsb_root .wsb-f-n.wsb-f-err{color:var(--red)}',     // the note line keeps its place when it empties (no shift under a pointer)
        '#wsb_root .wsb-btns{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}#wsb_root .wsb-moveto{display:flex;gap:6px;align-items:flex-end}#wsb_root .wsb-moveto .wsb-f{flex:1 1 auto;margin:0}',
        '#wsb_root .wsb-tw{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}#wsb_root .wsb-tw table{white-space:nowrap}#wsb_root td.wsb-n{text-align:right;font-variant-numeric:tabular-nums}',
        '#wsb_root .wsb-tr{cursor:pointer}#wsb_root .wsb-tr.wsb-on td{background:rgba(88,166,255,.12)}#wsb_root .wsb-lnk{padding:2px 9px;min-width:34px}#wsb_root .wsb-lnk[aria-pressed="true"]{background:var(--blue);border-color:var(--blue);color:var(--on-accent)}',
        '#wsb_root .wsb-fig{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;border-radius:8px}#wsb_root .wsb-fig svg{display:block;margin:0 auto;border-radius:8px}',
        '@media (max-width:1100px){#wsb_root .wsb-main.wsb-has-side{grid-template-columns:minmax(0,1fr) 260px}#wsb_root .wsb-main.wsb-has-rail,#wsb_root .wsb-main.wsb-has-rail.wsb-has-side{grid-template-columns:minmax(0,1fr) 260px}#wsb_root .wsb-rail{grid-column:1 / -1}}',
        '@media (max-width:768px){#wsb_root .wsb-tb{top:-12px}}',
        // phone: one column; the sticky toolbar stays short — symbols for undo / redo / whole well, the string tabs on one line that scrolls sideways
        '@media (max-width:760px){#wsb_root .wsb-main,#wsb_root .wsb-main.wsb-has-side,#wsb_root .wsb-main.wsb-has-rail,#wsb_root .wsb-main.wsb-has-rail.wsb-has-side{grid-template-columns:minmax(0,1fr)}' +
            '#wsb_root .wsb-tb{gap:6px;padding:6px}#wsb_root .wsb-tx{display:none}' +
            '#wsb_root #wsb_tb_strs{order:9;flex:1 1 100%;flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}#wsb_root #wsb_tb_strs .wsb-tab{flex:0 0 auto;white-space:nowrap}' +
            // a menu opens across the toolbar (its containing block) rather than from its button, so it never runs off the screen
            '#wsb_root .wsb-menu{position:static}#wsb_root .wsb-pop{left:6px;right:6px;min-width:0;max-width:none}' +
            '#wsb_root .wsb-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}#wsb_root .wsb-draw{max-height:70vh}#wsb_root .wsb-cmdin .wsb-in{font-size:16px}}'
    ].join('\n');
    function _css() {
        var d = _doc();
        if (!d || typeof d.createElement !== 'function' || d.getElementById('wsb_css')) return;
        var s = d.createElement('style');
        s.id = 'wsb_css'; s.textContent = CSS;
        (d.head || d.documentElement || d.body).appendChild(s);
    }
    function _shell() {
        return '<div id="wsb_root" data-no-persist><div class="wsb-ed rp-skip" data-rp-nosnap>' +
            '<div class="wsb-tb" id="wsb_tb" role="group" aria-label="Schematic tools">' +
                '<div class="wsb-seg" id="wsb_tb_views" role="tablist" aria-label="View"></div>' +
                '<div class="wsb-seg" id="wsb_tb_strs" role="tablist" aria-label="Active string" style="display:none"></div>' +
                // on a phone the words in .wsb-tx are hidden and the symbols stay (each button keeps its name in aria-label)
                '<div class="wsb-grp"><button type="button" class="wsb-btn" data-act="undo" aria-label="Undo" aria-disabled="true" title="Nothing to undo">&#8630;<span class="wsb-tx"> Undo</span></button>' +
                    '<button type="button" class="wsb-btn" data-act="redo" aria-label="Redo" aria-disabled="true" title="Nothing to do again">&#8631;<span class="wsb-tx"> Redo</span></button></div>' +
                '<div class="wsb-grp"><button type="button" class="wsb-btn" data-act="zoomout" aria-label="Zoom out" title="Zoom out">&#8722;</button>' +
                    '<button type="button" class="wsb-btn" data-act="zoomin" aria-label="Zoom in" title="Zoom in">+</button>' +
                    '<button type="button" class="wsb-btn" data-act="fit" aria-label="Whole well" aria-pressed="false" title="Fit the whole well in the window">&#8597;<span class="wsb-tx"> Whole well</span></button></div>' +
                '<div class="wsb-grp"><button type="button" class="wsb-btn" data-act="keep" aria-label="Keep depths" aria-pressed="true" aria-disabled="true" title="Nothing is drawn yet">Keep<span class="wsb-tx"> depths</span></button></div>' +
                '<div class="wsb-seg" role="group" aria-label="Drawing"><button type="button" class="wsb-btn" data-act="mode" data-v="simple" aria-label="Simple view" aria-pressed="true">Simple</button>' +
                    '<button type="button" class="wsb-btn" data-act="mode" data-v="true" aria-label="True view" aria-pressed="false">True</button></div>' +
                '<div class="wsb-seg" role="group" aria-label="Drawing theme"><button type="button" class="wsb-btn" data-act="theme" data-v="dark" aria-pressed="true">Dark</button>' +
                    '<button type="button" class="wsb-btn" data-act="theme" data-v="paper" aria-pressed="false">Paper</button></div>' +
                '<div class="wsb-grp" id="wsb_tb_menus"></div>' +
            '</div>' +
            '<div class="wsb-cmd"><label class="wsb-lab" for="wsb_cmd">Type what to add or change</label>' +
                '<div class="wsb-cmdin"><input type="text" id="wsb_cmd" class="wsb-in" data-no-decimal-comma autocomplete="off" spellcheck="false" autocapitalize="off" autocorrect="off" enterkeyhint="go" maxlength="12000" ' +
                    'aria-label="Type what to add or change, then press Enter" aria-describedby="wsb_cmd_pv" placeholder="packer at 2500 m">' +
                    '<button type="button" class="wsb-btn wsb-pri" data-act="cmdgo" title="Shows a preview first; press it again to make the change">Apply</button></div>' +
                '<div class="wsb-cmd-on" id="wsb_cmd_on"></div>' +
                '<div class="wsb-chips" id="wsb_chips" role="group" aria-label="Examples to try"></div>' +
                '<div id="wsb_cmd_pv" class="wsb-pv" role="status" aria-live="polite" style="display:none"></div></div>' +
            '<div id="wsb_msg" class="wsb-msg" role="status" aria-live="polite" style="display:none"></div>' +
            '<div class="wsb-kpis" id="wsb_kpis"></div>' +
            '<div id="wsb_dlg" class="wsb-dlg" role="dialog" aria-modal="false" tabindex="-1" style="display:none"></div>' +
            '<div class="wsb-main" id="wsb_main"><div id="wsb_rail" class="wsb-rail" style="display:none"></div>' +
                '<div id="wsb_stage" class="wsb-stage"><div id="wsb_view_drawing" class="wsb-view">' +
                    '<div id="wsb_draw" class="wsb-draw rp-skip" role="application" tabindex="0" aria-label="Well schematic" style="display:none"></div>' +
                    '<div id="wsb_empty" class="wsb-empty"></div></div><div id="wsb_views"></div></div>' +
                '<div id="wsb_side" class="wsb-side" style="display:none"></div></div>' +
            '</div><div id="wsb_res"></div></div>';
    }
    function render(body) {
        ST.renders++;
        ST.drag = null; ST.pend = null; ST.pv = false; ST.dlg = null; ST.mounted = []; ST.eat = false; ST.lay = null; ST.down = false; ST.later = false; ST.msgLater = false;
        ST.noteLater = null; ST.armNew = false; ST.tabSid = null;
        _css();
        if (!_ready()) {
            body.innerHTML = '<div id="wsb_root" data-no-persist><div class="val-error">The Well Schematic Builder is not loaded.</div><div id="wsb_res">' + _notesHtml() + '</div></div>';
            return;
        }
        body.innerHTML = _shell();
        var root = $('wsb_root'), box = $('wsb_draw');
        if (root && typeof root.addEventListener === 'function') {
            root.addEventListener('click', _onClick);
            root.addEventListener('keydown', _onKey);
            root.addEventListener('input', _onInput);
            root.addEventListener('paste', _onPaste);
            root.addEventListener('contextmenu', _onCtx);
            root.addEventListener('pointerdown', _pDown);
            root.addEventListener('pointermove', _pMove);
            ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { root.addEventListener(t, _pUp); });
        }
        if (box && typeof box.addEventListener === 'function') box.addEventListener('touchmove', _tMove, { passive: false });
        try { _mount(root); } catch (e) { _log('mount', e); }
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
        render: render
    };

    G.WTS_schem_page = {
        api: api,
        state: function () {
            var M = _M();
            return { mounted: !!$('wsb_root'), sid: _sid(M), sel: ST.sel.slice(), view: ST.view, zoom: ST.zoom, fit: ST.fit, theme: _theme(M), undo: ST.undo.length, redo: ST.redo.length,
                     pending: !!ST.pend, dialog: ST.dlg ? ST.dlg.key : null, dragging: !!(ST.drag && ST.drag.on), message: ST.msg ? { text: ST.msg.text, kind: ST.msg.kind } : null,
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
            notes: NOTES, limits: { undo: UNDO_MAX, tally: TALLY_MAX, slop: DRAG_SLOP, longPress: LONG_MS, figRatio: FIG_RATIO }
        }
    };

    if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
        // units or the number format: every number and unit label on the page is written again; a held preview no longer means the same
        document.addEventListener('wts:unit-system-changed', function () {
            if (!$('wsb_root')) return;
            ST.pend = null; _clearPreview();
            _paint('units');
            G.calcSchematic();
        });
        // another well or project: the session state belonged to the other model (the host renders the page again and reads the store)
        ['wts:project-new', 'wts:project-loaded'].forEach(function (t) { document.addEventListener(t, function () { _forget(); }); });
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
            var inp = $('wsb_cmd');
            if (!inp || typeof inp.focus !== 'function') return;
            ev.preventDefault();
            try { inp.focus(); } catch (e) { /* ignore */ }
        });
    }
    if (typeof G.addEventListener === 'function') {
        G.addEventListener('resize', function () {       // the drawing is laid out for the width it has
            if (!$('wsb_draw') || ST.drag || !ST.lay) return;
            var w = _availW(), h = _room(), b = $('wsb_draw');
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
    if (!X || !X.row || !X.tally) fails.push('default modules');
    if (P && P.test.notes.length + 'Notes '.length > 600) fails.push('the Notes text is over 600 characters');
    if (e && /safety|electrical|voltage|kill|vogel|deliverab|meter proving/i.test([e.title, e.navTitle, e.sub, e.desc].join(' '))) fails.push('a word the sidebar search pins');
    if (fails.length && typeof console !== 'undefined') console.error('[schematic page self-test] FAILED: ' + fails.join(', '));
})();
