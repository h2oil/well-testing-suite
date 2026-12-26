// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 page module — Well Schematic Builder: the tally view and "Paste a tally" (lane P3)
// docs/WELL-SCHEMATIC-PLAN.md section 15 P3 (release 6.0, wave 2). Host contract: section 9 (WTS_schem_ext).
//
// PURPOSE
//   The active string as an even grid that is edited in place, and the reader that turns a pasted tally into rows. No engine here: every change
//   is an operation of WTS_schem committed through api.commit (one undo step), every number is printed and read through WTS_schem_fmt.
//   Loads BEFORE 49-calc-schem.js: it only registers itself; everything else is read at call time.
//
// REGISTERS (window.WTS_schem_ext)
//   tally       slot view:tally    the grid; replaces the shell's first simple tally
//   tallypaste  slot dialog        api.open('tallypaste', {mode:'replace'|'below'|'fill', text}) — also a button of the grid. A casing programme pasted here
//                                  (one string per line) is read by 49-calc-schem-prog.js and stored as strings in one step (release 6.2)
//
// THE GRID
//   One selected row shows its cells as fields: a mouse click on a cell selects the row and puts the caret there; a tap selects first, the next tap
//   edits. Enter commits, Tab goes to the next field (and from the last field to the next row), the up / down arrows go to the same column of
//   the row above / below, Esc puts the old value back. A refused value stays in its field, marked, with one plain reason. The top of a tool is a field
//   (= move to depth); the top of a pipe run is not, because a run fills the space between other rows.
//   Every grip drag has button twins (Move up / Move down). Shift-click takes a range, Ctrl / Cmd-click one more row, "Select several" shows tick
//   boxes for touch. TVD is a column only when the schematic has a survey.
//   Maker is kept in the row field `maker` (a plain field of the row, not one of the engine's own names).
//
// KIT (WTS_schem_ext.tally.kit, used by 49-calc-schem-ui-well.js at call time)
//   morph(el, html)  patches el in place: nodes whose tag, type and data-wsb-key agree are kept, others replaced; a field being typed in is left alone
//   Fields(opts)     refused values and the commit path of the fields of one module (see the function)
//   cell / pick / area / copy / readClip / css / size / qty …   small builders
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var DASH = '\u2014', NEAR = '\u2248', SLOP = 6;

    function _doc() { return (typeof document !== 'undefined' && document) ? document : null; }
    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _S() { return G.WTS_schem; }
    function _L() { return G.WTS_schem_lib; }
    function _C() { return G.WTS_schem_cmd; }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _entry(k) { var L = _L(); return (L && typeof L.entry === 'function') ? L.entry(k) : null; }
    function _isPipe(k) { var e = _entry(k); return !!(e && e.pipe); }
    function _str(M, sid) { var a = (M && M.strings) || []; for (var i = 0; i < a.length; i++) if (a[i].id === sid) return a[i]; return null; }
    function _plural(F, n, one, many) { return F.fmt(n, 0, 0) + ' ' + (n === 1 ? one : many); }
    function _mode(M) { return (M && M.view && M.view.keep === false) ? 'push' : 'fit'; }
    function _same(a, b) { return _fin(a) && _fin(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)); }

    // ── the kit ────────────────────────────────────────────────────────────────────────────────────────────
    var DIRTY = null;                 // the field being typed in: a repaint leaves its text alone
    function _attr(n, k) { return (n && typeof n.getAttribute === 'function') ? n.getAttribute(k) : null; }
    function _kids(n) { return Array.prototype.slice.call(n.childNodes || []); }
    function _alike(p, q) {
        return p.nodeType === q.nodeType && (p.nodeType !== 1 || (p.tagName === q.tagName && _attr(p, 'type') === _attr(q, 'type') && _attr(p, 'data-wsb-key') === _attr(q, 'data-wsb-key')));
    }
    function _patch(a, b) {
        var x = _kids(a), y = _kids(b), i;
        for (i = 0; i < y.length; i++) {
            var p = x[i], q = y[i];
            if (!p) { a.appendChild(q); continue; }
            if (!_alike(p, q)) { a.replaceChild(q, p); continue; }
            if (p.nodeType !== 1) { if (p.nodeValue !== q.nodeValue) p.nodeValue = q.nodeValue; continue; }
            _attrs(p, q);
            if (_attr(q, 'data-wsb-skip') !== null) continue;                 // its content is kept up to date by its owner
            var tag = String(p.tagName).toUpperCase();
            if (tag === 'TEXTAREA') { if (p !== DIRTY && p.value !== q.textContent) p.value = q.textContent; continue; }
            _patch(p, q);
            if (tag === 'INPUT') {
                var ty = String(_attr(q, 'type') || 'text').toLowerCase();
                if (ty === 'checkbox' || ty === 'radio') p.checked = q.hasAttribute('checked');
                else if (p !== DIRTY && p.value !== (_attr(q, 'value') || '')) p.value = _attr(q, 'value') || '';
            } else if (tag === 'SELECT' && _attr(q, 'data-val') !== null && p.value !== _attr(q, 'data-val')) p.value = _attr(q, 'data-val');
        }
        for (i = x.length - 1; i >= y.length; i--) a.removeChild(x[i]);
    }
    // the rows of a long table: only the rows whose markup changed are touched (and those with fields, whose shown text may differ from it)
    function _syncRows(tb, was, now) {
        var d = _doc(), a = 0, z = 0, i, tmp, kids, set;
        while (a < was.length && a < now.length && was[a] === now[a] && now[a].indexOf('<input') === -1) a++;
        while (z < was.length - a && z < now.length - a && was[was.length - 1 - z] === now[now.length - 1 - z] && now[now.length - 1 - z].indexOf('<input') === -1) z++;
        kids = Array.prototype.slice.call(tb.children);
        set = now.slice(a, now.length - z);
        if (!set.length && was.length === now.length) return;
        var same = was.length === now.length, pick2 = [];
        set.forEach(function (h, j) { if (!same || h !== was[a + j] || h.indexOf('<input') !== -1) pick2.push(j); });
        tmp = d.createElement('div');
        tmp.innerHTML = '<table><tbody>' + pick2.map(function (j) { return set[j]; }).join('') + '</tbody></table>';
        var fresh = Array.prototype.slice.call(tmp.querySelector('tbody').children);
        if (same) { pick2.forEach(function (j, q) { var o = kids[a + j]; if (_alike(o, fresh[q])) { _attrs(o, fresh[q]); _patch(o, fresh[q]); } else tb.replaceChild(fresh[q], o); }); return; }
        for (i = a; i < kids.length - z; i++) {                                      // another number of rows: what can stay stays, by its key
            var k = _attr(kids[i], 'data-wsb-key'), hit = -1;
            for (var j2 = 0; j2 < fresh.length && hit < 0; j2++) if (fresh[j2] && _attr(fresh[j2], 'data-wsb-key') === k && k !== null && k.indexOf('j:') !== 0) hit = j2;
            if (hit >= 0) { _attrs(kids[i], fresh[hit]); _patch(kids[i], fresh[hit]); fresh[hit] = kids[i]; }
        }
        var before = z ? kids[kids.length - z] : null;
        for (i = a; i < kids.length - z; i++) if (fresh.indexOf(kids[i]) === -1) tb.removeChild(kids[i]);
        var cur = a < kids.length ? tb.children[a] || null : null;
        fresh.forEach(function (n) { if (n === cur) { cur = cur.nextElementSibling; return; } tb.insertBefore(n, cur || before); });
    }
    function _attrs(p, q) {
        var want = {};
        Array.prototype.slice.call(q.attributes || []).forEach(function (at) { want[at.name] = 1; if (_attr(p, at.name) !== at.value) p.setAttribute(at.name, at.value); });
        Array.prototype.slice.call(p.attributes || []).forEach(function (at) { if (!want[at.name] && at.name !== 'open') p.removeAttribute(at.name); });
    }
    function morph(el, html) {
        var d = _doc();
        if (!el) return;
        if (!el.firstChild || !d || typeof d.createElement !== 'function') { el.innerHTML = html; return; }
        var t = d.createElement('div');
        t.innerHTML = html;
        _patch(el, t);
    }
    // a text cell. o = {aria, num, ph, max, cls, err:{text, msg}, list, off}
    function cell(k, value, o) {
        o = o || {};
        var e = o.err || null, v = e ? e.text : (value == null ? '' : value);
        return '<input type="text" class="wsb-in wsb-ci' + (o.num ? ' wsb-cn' : '') + (o.cls ? ' ' + o.cls : '') + '" data-k="' + esc(k) + '"' + (o.num ? ' inputmode="decimal"' : '') +
            ' data-no-decimal-comma autocomplete="off" spellcheck="false" autocapitalize="off" maxlength="' + (o.max || 80) + '" aria-label="' + esc(o.aria || k) + '"' +
            (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.list ? ' list="' + esc(o.list) + '"' : '') + (o.off ? ' disabled' : '') +
            (e ? ' aria-invalid="true" title="' + esc(e.msg) + '"' : '') + ' value="' + esc(v) + '">';
    }
    // a list box. opts = [[value, label] | {group, items:[[value, label]]}]
    function pick(k, value, opts, o) {
        o = o || {};
        var one = function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(value) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; };
        return '<select class="wsb-in wsb-ci" data-k="' + esc(k) + '" data-val="' + esc(value) + '" aria-label="' + esc(o.aria || k) + '"' + (o.off ? ' disabled' : '') + '>' +
            opts.map(function (x) { return Array.isArray(x) ? one(x) : '<optgroup label="' + esc(x.group) + '">' + x.items.map(one).join('') + '</optgroup>'; }).join('') + '</select>';
    }
    function tick(k, on, label) { return '<label class="wsb-tick"><input type="checkbox" data-k="' + esc(k) + '"' + (on ? ' checked' : '') + '><span>' + esc(label) + '</span></label>'; }
    // a labelled field: label above, control, and the reason of a refused value under it
    function lab(label, control, o) {
        o = o || {};
        return '<div class="wsb-lf' + (o.cls ? ' ' + o.cls : '') + '"><span class="wsb-f-l" aria-hidden="true">' + esc(label) + '</span>' + control +
            (o.note != null ? '<span class="wsb-f-n' + (o.bad ? ' wsb-f-err' : '') + '">' + esc(o.note) + '</span>' : '') + '</div>';
    }
    function area(k, value, o) {
        o = o || {};
        return '<textarea class="wsb-in wsb-area" data-k="' + esc(k) + '" rows="' + (o.rows || 6) + '" data-no-decimal-comma spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="' + esc(o.aria || k) + '"' +
            (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>' + esc(value) + '</textarea>';
    }
    function size(F, text) {          // a diameter: a bare number is in the display unit, anything else must read as a size
        var v = F.num(text), p = (v !== null && _fin(v)) ? F.parseSize(text + (F.metric() ? ' mm' : ' in')) : F.parseSize(text);
        return (p && p.in > 0) ? p.in : null;
    }
    // a stored value as the text of a field: at most dp decimals, no digit groups. Leaving that text as it is changes nothing (Fields.commit),
    // so the full precision of the stored value is never lost by a look at its field
    function short(F, v, cat, dp) { if (dp == null && (cat === 'length' || cat === 'linearMass')) return F.cellNum(v, cat); var p = Math.pow(10, dp == null ? 3 : dp), x = F.dv(v, cat); return _fin(x) ? F.cellText(Math.round(x * p) / p, 'none') : ''; }
    function qty(F, text, cat) { var q = F.qty(text, cat); return (q && q.cat === cat && _fin(q.v)) ? q.v : null; }
    function unitHint(F, cat) { return cat === 'length' ? (F.metric() ? '2500 or 2500 m' : '8200, 8200 ft or 2500 m') : ''; }

    // Fields(o): the field handling of one module. o = {commit(k, text, el) → null (done, or no change) | 'reason'}
    //   commit answers 'done' when it committed (the page has repainted), null for no change, else the plain reason why the value is refused.
    //   err: {<k>: {text, msg}} — the refused values, drawn back into their fields until they are corrected or Esc is pressed
    function Fields(o) {
        var T = { err: {}, viaKey: true, mods: {}, mouse: true, late: false, repaint: o.repaint };
        T.reset = function () { T.err = {}; DIRTY = null; };
        T.commit = function (el, api) {
            var k = _attr(el, 'data-k'), txt = String(el.value == null ? '' : el.value), why;
            if (!k) return true;
            if (DIRTY === el) DIRTY = null;
            var asShown = !T.err[k] && String(el.tagName).toUpperCase() === 'INPUT' && !/^(checkbox|radio)$/i.test(_attr(el, 'type') || '') && txt === (_attr(el, 'value') || '');
            if (asShown && !(typeof o.same === 'function' && o.same(k, el, api))) return true;
            why = o.commit(k, txt, el, api, asShown);
            if (typeof why === 'string' && why && why !== 'done') {
                T.err[k] = { text: txt, msg: why };
                el.setAttribute('aria-invalid', 'true'); el.setAttribute('title', why);
                api.flash(why, 'error');
                if (T.viaKey) T.repaint(api); else T.late = true;       // a press is in progress: the reason line may move the page only at its click
                return false;
            }
            var had = !!T.err[k];
            delete T.err[k];
            if (why !== 'done' && (had || why === null)) T.repaint(api);
            return true;
        };
        T.bind = function (root, api) {
            if (!root || typeof root.addEventListener !== 'function') return;
            root.addEventListener('pointerdown', function (ev) { T.viaKey = false; T.mouse = !ev || ev.pointerType !== 'touch'; });
            root.addEventListener('input', function (ev) {
                var t = ev && ev.target, tag = t ? String(t.tagName).toUpperCase() : '';
                if (!t || !_attr(t, 'data-k') || !(tag === 'TEXTAREA' || (tag === 'INPUT' && !/^(checkbox|radio)$/i.test(_attr(t, 'type') || '')))) return;
                DIRTY = t;
                if (typeof o.typing === 'function') o.typing(_attr(t, 'data-k'), String(t.value), t, api);
            });
            root.addEventListener('change', function (ev) {
                var t = ev && ev.target;
                if (!t || !_attr(t, 'data-k')) return;
                if (String(t.tagName).toUpperCase() === 'SELECT' || /^(checkbox|radio)$/i.test(_attr(t, 'type') || '')) T.viaKey = true;     // its press is over
                T.commit(t, api);
            });
            root.addEventListener('keydown', function (ev) {
                var t = ev && ev.target, tag = t ? String(t.tagName).toUpperCase() : '', k = _attr(t, 'data-k');
                T.viaKey = true;
                if (!k || tag === 'TEXTAREA') return;
                if (ev.key === 'Enter' && tag === 'INPUT') { ev.preventDefault(); T.entered = true; var fine = T.commit(t, api); T.entered = false; if (fine && typeof o.enter === 'function') o.enter(k, t, api); }
                else if (ev.key === 'Escape' && tag === 'INPUT') {
                    ev.preventDefault(); ev.stopPropagation();
                    if (T.err[k]) api.flash('', 'info');                 // the reason at the top of the page goes with it
                    delete T.err[k]; DIRTY = null;
                    if (typeof o.escape === 'function') o.escape(k, api);
                    T.repaint(api);
                } else if (typeof o.key === 'function') o.key(ev, k, t, api);
            });
            root.addEventListener('click', function (ev) {
                T.mods = { shift: !!(ev && ev.shiftKey), ctrl: !!(ev && (ev.ctrlKey || ev.metaKey)), target: ev ? ev.target : null };
                if (T.late) { T.late = false; T.repaint(api); }
            });
        };
        return T;
    }
    // copy(text, api, said): the clipboard where the browser allows it; false when it does not (the caller shows the text)
    function copy(text, done, fail) {
        var n = G.navigator, c = n && n.clipboard;
        if (!c || typeof c.writeText !== 'function') { fail(); return; }
        try { var p = c.writeText(text); if (p && typeof p.then === 'function') p.then(done, fail); else done(); } catch (e) { fail(); }
    }
    function readClip(done, fail) {
        var n = G.navigator, c = n && n.clipboard;
        if (!c || typeof c.readText !== 'function') { fail(); return; }
        try { c.readText().then(function (t) { if (String(t || '').trim()) done(String(t)); else fail(); }, fail); } catch (e) { fail(); }
    }
    function top() { var d = _doc(), r = d ? d.getElementById('wsb_root') : null; try { if (r && typeof r.scrollIntoView === 'function') r.scrollIntoView(); } catch (e) { /* a convenience */ } }
    function _focus(root, k) {
        var a = root ? Array.prototype.slice.call(root.querySelectorAll('[data-k]')) : [];
        for (var i = 0; i < a.length; i++) if (_attr(a[i], 'data-k') === k) { try { a[i].focus(); if (typeof a[i].select === 'function' && String(a[i].tagName).toUpperCase() === 'INPUT') a[i].select(); } catch (e) { /* focus is a convenience */ } return true; }
        return false;
    }
    var CSS = [
        '#wsb_root .wsb-p3{font-size:12.5px;color:var(--text)}',
        '#wsb_root .wsb-p3 .wsb-ci{font-size:12.5px;padding:5px 7px;min-height:30px}#wsb_root .wsb-cn{text-align:right;font-variant-numeric:tabular-nums}',
        '#wsb_root .wsb-area{font-family:"Courier New",monospace;font-size:12px;line-height:1.4;resize:vertical;white-space:pre;overflow:auto}',
        '#wsb_root .wsb-p3 .wsb-bar{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin:0 0 8px}#wsb_root .wsb-p3 .wsb-bar .wsb-sp{flex:1 1 auto}',
        '#wsb_root .wsb-p3 .wsb-h{font-size:14px;font-weight:700}#wsb_root .wsb-p3 .wsb-sub{font-size:12px;color:var(--text3)}',
        '#wsb_root .wsb-tick{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--text2);cursor:pointer;min-height:28px}#wsb_root .wsb-tick input{width:16px;height:16px;margin:0;accent-color:var(--accent)}',
        '#wsb_root .wsb-lf{min-width:0}#wsb_root .wsb-lf .wsb-f-l{overflow-wrap:anywhere;line-height:1.2}#wsb_root .wsb-p3 .dtable:not(.wsb-grid) th{font-size:11px}#wsb_root .wsb-f-err{color:var(--red)!important}',
        '#wsb_root .wsb-fg{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px 10px;align-items:end}#wsb_root .wsb-fg .wsb-w2{grid-column:span 2}',
        // the grid
        // display and overflow: the phone rule of the page for .dtable makes a table its own scroll box, and then no cell stays in place
        '#wsb_root .wsb-grid{display:table;overflow:visible;border-collapse:separate;border-spacing:0;width:100%;min-width:760px}',
        '#wsb_root .wsb-grid th,#wsb_root .wsb-grid td{padding:4px 8px;border-bottom:1px solid var(--border);font-size:12.5px;line-height:1.35;height:26px;box-sizing:content-box;text-align:left;white-space:nowrap}',
        '#wsb_root .wsb-grid th{font-size:11px;font-weight:700;color:var(--text2);background:var(--bg3);text-transform:none;letter-spacing:0}#wsb_root .wsb-grid .wsb-n{text-align:right;font-variant-numeric:tabular-nums}',
        '#wsb_root .wsb-grid td{background:var(--bg2)}#wsb_root .wsb-grid tr.wsb-tr:hover td{background:var(--bg3)}#wsb_root .wsb-grid tr.wsb-on td{background:var(--bg4);background:color-mix(in srgb,var(--accent) 16%,var(--bg2))}',
        '#wsb_root .wsb-tw.wsb-cut{-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 34px),rgba(0,0,0,.22));mask-image:linear-gradient(to right,#000 calc(100% - 34px),rgba(0,0,0,.22))}',
        '#wsb_root .wsb-grid td.wsb-ed1{padding:2px 3px}#wsb_root .wsb-grid td.wsb-ed1 .wsb-ci{width:100%;min-width:84px}#wsb_root .wsb-grid td.wsb-ed1.wsb-tn .wsb-ci{min-width:150px}',
        '#wsb_root .wsb-grid .wsb-stick{position:sticky;left:0;z-index:2;box-shadow:1px 0 0 var(--border)}#wsb_root .wsb-grid .wsb-tn{max-width:260px;overflow:hidden;text-overflow:ellipsis}',
        '#wsb_root .wsb-grid .wsb-cod{font-size:11px;color:var(--text2);font-weight:700}#wsb_root .wsb-grid tr.wsb-jt td{color:var(--text2);font-size:12px;height:auto;padding-top:3px;padding-bottom:3px}',
        '#wsb_root .wsb-grid tr.wsb-why td{white-space:normal;color:var(--red);height:auto;font-size:12px}#wsb_root .wsb-grid tr.wsb-drop td{box-shadow:inset 0 2px 0 var(--accent)}#wsb_root .wsb-grid tr.wsb-dropa td{box-shadow:inset 0 -2px 0 var(--accent)}',
        '#wsb_root .wsb-grip{display:inline-block;width:20px;height:24px;line-height:22px;text-align:center;letter-spacing:-5px;text-indent:-5px;margin-right:4px;color:var(--text3);cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none;vertical-align:middle}',
        '#wsb_root .wsb-exp{font:inherit;font-size:11px;background:transparent;border:1px solid var(--border);border-radius:5px;color:var(--text2);padding:2px 6px;margin-left:6px;cursor:pointer;min-height:24px}',
        '#wsb_root .wsb-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:6px;margin:10px 0 0}#wsb_root .wsb-tile{background:var(--bg3);border:1px solid var(--border);border-radius:7px;padding:6px 9px;min-width:0}',
        '#wsb_root .wsb-tile b{display:block;font-size:14px;font-variant-numeric:tabular-nums;margin-top:1px;overflow-wrap:anywhere}#wsb_root .wsb-tile span{font-size:11px;color:var(--text2)}',
        // the view: a line with the string and its buttons, the table in a box of its own with a fixed heading row, the totals under it
        '#wsb_root .wsb-tv1{display:flex;flex-direction:column;max-height:var(--wsb-h,none)}#wsb_root .wsb-tv1>*{flex:none}#wsb_root .wsb-tv1>.wsb-bar{margin:0 0 6px;min-height:30px}#wsb_root .wsb-tvh{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}#wsb_root .wsb-tact{display:inline-flex;gap:6px}#wsb_root .wsb-tv1 .wsb-bar .wsb-btn{padding:5px 10px}#wsb_root .wsb-tv1>.wsb-tbox{flex:0 1 auto;min-height:130px;overflow:auto;overscroll-behavior:contain;border:1px solid var(--border);border-radius:6px}',
        '#wsb_root .wsb-tbox .wsb-grid th{position:sticky;top:0;z-index:3;height:18px;padding:5px 6px}#wsb_root .wsb-tbox .wsb-grid th.wsb-stick{z-index:4}#wsb_root .wsb-tbox .wsb-grid td{height:25px;padding:2px 6px}#wsb_root .wsb-tbox .wsb-grid td.wsb-ed1{padding:0 3px;height:29px}#wsb_root .wsb-tbox .wsb-grid .wsb-ci{min-height:25px;height:25px;padding:1px 6px}#wsb_root .wsb-tbox .wsb-lnk{padding:0 5px;height:24px;min-width:28px}#wsb_root .wsb-tbox td.wsb-ed1 .wsb-ci{min-width:76px}#wsb_root .wsb-tbox .wsb-exp{height:24px;padding:0 7px}#wsb_root .wsb-tbox .wsb-grip{height:22px;line-height:20px}#wsb_root .wsb-tbox tr:last-child td{border-bottom:0}',
        '#wsb_root .wsb-tot{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;padding-top:7px;font-size:12px}#wsb_root .wsb-tot .wsb-tiles{display:flex;flex-wrap:wrap;gap:3px 14px;margin:0}#wsb_root .wsb-tot .wsb-tile{display:inline-flex;align-items:baseline;gap:5px;background:none;border:0;padding:0}#wsb_root .wsb-tot .wsb-tile span{font-size:12px}#wsb_root .wsb-tot .wsb-tile b{font-size:12.5px;margin:0}#wsb_root .wsb-tfl{display:flex;align-items:center;gap:6px;margin:0}#wsb_root .wsb-tfl .wsb-f-l{margin:0;font-size:12px;font-weight:400}#wsb_root .wsb-tfl .wsb-ci{width:70px;min-height:24px;height:24px;padding:1px 6px}#wsb_root .wsb-tfl .wsb-f-n:empty{display:none}',
        '#wsb_root .wsb-tnt{margin-left:auto}#wsb_root .wsb-tnt>summary{color:var(--blue);padding:5px 0;font-size:12px}#wsb_root .wsb-tnt>ul{position:absolute;right:0;bottom:calc(100% + 2px);z-index:12;width:min(560px,100%);box-sizing:border-box;margin:0;padding:9px 14px 9px 28px;background:var(--bg2);border:1px solid var(--border-light);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.5);line-height:1.45;color:var(--text)}',
        '#wsb_root .wsb-ed[data-form="s"] .wsb-tact{display:none}#wsb_root .wsb-ed[data-form="s"] .wsb-tot,#wsb_root .wsb-ed[data-form="s"] .wsb-tot .wsb-tiles{flex-wrap:nowrap}#wsb_root .wsb-ed[data-form="s"] .wsb-tot{overflow-x:auto;white-space:nowrap}#wsb_root .wsb-ed[data-form="s"] .wsb-tot>*{flex:none}#wsb_root .wsb-ed[data-form="s"] .wsb-tot .wsb-ci{width:70px}#wsb_root .wsb-ed[data-form="s"] .wsb-tnt{position:static;margin:0}#wsb_root .wsb-ed[data-form="s"] .wsb-tnt[open]{white-space:normal;flex:0 0 300px}#wsb_root .wsb-ed[data-form="s"] .wsb-tnt>ul{position:static;width:auto;box-shadow:none}',
        '@media (pointer:coarse){#wsb_root .wsb-tbox .wsb-grid .wsb-ci{min-height:36px;height:36px}#wsb_root .wsb-tbox .wsb-lnk,#wsb_root .wsb-tbox .wsb-exp{min-height:36px}#wsb_root .wsb-tfl .wsb-ci{height:36px}#wsb_root .wsb-tnt>summary{padding:10px 0}}',
        '#wsb_root .wsb-v{font-size:12.5px;margin:3px 0;line-height:1.4}#wsb_root .wsb-v-bad{color:var(--red)}#wsb_root .wsb-v-warn{color:var(--yellow)}#wsb_root .wsb-v-ok{color:var(--green)}#wsb_root .wsb-v-note{color:var(--text2)}',
        '#wsb_root .wsb-foot{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px;padding-top:10px;border-top:1px solid var(--border)}',
        '@media (max-width:760px){#wsb_root .wsb-p3 .wsb-ci{min-height:40px}#wsb_root .wsb-p3 .wsb-btn{min-height:40px}#wsb_root .wsb-grid .wsb-tn{max-width:150px}#wsb_root .wsb-fg{grid-template-columns:repeat(2,minmax(0,1fr))}#wsb_root .wsb-grip{height:36px;line-height:36px;width:26px}#wsb_root .wsb-exp{min-height:36px;padding:2px 10px}}'
    ].join('\n');
    function css() {
        var d = _doc();
        if (!d || typeof d.createElement !== 'function' || d.getElementById('wsb_p3_css')) return;
        var s = d.createElement('style');
        s.id = 'wsb_p3_css'; s.textContent = CSS;
        (d.head || d.documentElement || d.body).appendChild(s);
    }

    // ── the tally view ─────────────────────────────────────────────────────────────────────────────────────
    var T = { exp: {}, many: false, parts: false, fluid: null, fluidText: '', root: null, out: null, drag: null, anchor: null, eat: false };
    // the depths right after the item: on a narrow screen the columns that scroll out of sight are the others (review desktop-03)
    var COLS = [['name', 'Item'], ['len', 'Length', 'length'], ['top', 'Top', 'length'], ['bot', 'Bottom', 'length'], ['jts', 'Joints'], ['od', 'OD', 'lengthSmall'], ['idc', 'ID', 'lengthSmall'], ['tvd', 'Top TVD', 'length'],
                ['cum', 'Cumulative', 'length'], ['grp', 'Group'], ['maker', 'Maker'], ['partNo', 'Part no.'], ['serial', 'Serial no.']];
    var IMP = { length: 'ft', lengthSmall: 'in' };

    function _cols(a) {
        var tv = !!(a.ctx() || {}).tvdAt;
        return COLS.filter(function (c) { return (c[0] !== 'tvd' || tv) && (T.parts || !/^(maker|partNo|serial)$/.test(c[0])); });
    }
    function _head(F, c) { return c[1] + (c[2] ? ' (' + F.lab(c[2], IMP[c[2]]) + ')' : ''); }
    function _dep(F, v) { return _fin(v) ? F.fmt(F.dv(v, 'length'), 2, 2) : DASH; }
    function _dia(F, v) { return _fin(v) ? (F.metric() ? F.fmt(F.dv(v, 'lengthSmall'), 1, 1) : F.fmt(v, 0, 3)) : ''; }
    // the row of a cell key 'r.<id>.<col>'
    function _rowOf(M, k) {
        var p = String(k).split('.'), f = (M && p[0] === 'r') ? _S().find(M, p[1]) : null;
        return (f && f.type === 'row') ? { sid: f.sid, r: f.obj, i: f.i, col: p[2] } : null;
    }
    function _canEdit(r, col) {
        if (col === 'top') return !_isPipe(r.kind);
        if (col === 'jts') return _isPipe(r.kind) && !r.lens_ft;
        if (col === 'len') return !r.lens_ft;
        return /^(name|od|idc|grp|maker|partNo|serial)$/.test(col);
    }
    function _raw(F, r, d, col) {          // the text of a field
        if (col === 'name') return r.name;
        if (col === 'od' || col === 'idc') { var v = r[col === 'od' ? 'od_in' : 'id_in']; return _fin(v) ? F.cellNum(v, 'lengthSmall') : ''; }
        if (col === 'len') return short(F, r.len_ft, 'length');
        if (col === 'top') return d ? short(F, d.top, 'length') : '';
        if (col === 'jts') return _fin(r.count) ? String(r.count) : '';
        return r[col] || '';
    }
    var ARIA = { name: 'Name', od: 'Outside diameter', idc: 'Inside diameter', len: 'Length', top: 'Top depth', jts: 'Number of joints', grp: 'Group', maker: 'Maker', partNo: 'Part number', serial: 'Serial number' };

    function _commitCell(k, txt, el, a, asShown) {
        var S = _S(), F = a.fmt, M = a.M(), t = String(txt).trim(), R, v, patch = {}, o, what;
        if (k === 'fluid') {
            T.fluidText = t;
            if (t === '') { T.fluid = null; return null; }
            v = qty(F, t, 'densityLiquid');
            if (!(v > 0) || v > 30) return 'Give the density of the completion fluid in ' + F.lab('densityLiquid', 'ppg') + '.';
            T.fluid = v; T.fluidText = F.cellText(v, 'densityLiquid');
            return null;
        }
        if (k === 'many') { T.many = !!el.checked; return null; }
        if (k === 'parts') { T.parts = !!el.checked; return null; }
        if (k.indexOf('sel.') === 0) {
            var id = k.slice(4), cur = a.sel();
            a.select(el.checked ? cur.concat([id]) : cur.filter(function (x) { return x !== id; }));
            return 'done';
        }
        R = _rowOf(M, k);
        if (!R) return null;
        o = { fmt: F, mode: _mode(M) };
        if (R.col === 'name') { if (t === R.r.name) return null; if (!t) return 'A row needs a name.'; patch.name = t.slice(0, 80); what = 'the name'; }
        else if (R.col === 'od' || R.col === 'idc') {
            var key = R.col === 'od' ? 'od_in' : 'id_in', other = R.col === 'od' ? R.r.id_in : R.r.od_in;
            what = R.col === 'od' ? 'the OD' : 'the ID';
            if (t === '') { if (!_fin(R.r[key])) return null; patch[key] = null; }
            else {
                v = size(F, t);
                if (v === null) return 'That is not a size: write it as ' + (F.metric() ? '88.9, 88.9 mm or 3-1/2".' : '3-1/2, 3.5 or 88.9 mm.');
                if (v > 60) return 'That size is larger than any pipe or hole. Check the unit.';
                if (_fin(other) && (R.col === 'od' ? v <= other : v >= other)) return 'The OD must be larger than the ID (' + (R.col === 'od' ? 'ID ' : 'OD ') + F.dia(other) + ').';
                if (_same(v, R.r[key])) return null;
                patch[key] = v;
            }
        } else if (R.col === 'len') {
            v = asShown ? R.r.len_ft : qty(F, t, 'length'); what = 'the length';       // Enter on a placeholder says: this length is right
            if (v === null) return 'Give the length as a number, with its unit if you like.';
            if (!(v > 0)) return 'A length must be more than 0. Delete the row if it is not there.';
            if (_same(v, R.r.len_ft) && !R.r.lenNom) return null;
            patch.len_ft = v;
        } else if (R.col === 'jts') {
            v = F.num(t); what = 'the joints';
            if (!(_fin(v) && v >= 1 && Math.floor(v) === v && v <= 2000)) return 'Give a whole number of joints, 1 or more.';
            if (v === R.r.count) return null;
            if (!_fin(R.r.jt_ft)) return 'This run has no joint length, so its joints cannot be counted: enter the length instead.';
            patch.count = v;
        } else if (R.col === 'top') {
            v = qty(F, t, 'length');
            var d = S.depths(M, null).byString[R.sid].rows[R.i];
            if (v === null || v < 0) return 'Give the depth of the top as a number, with its unit if you like.';
            if (_same(v, d.top)) return null;
            // the item a string inside the tubing hangs by: the top of the string moves with it, its end stays (plan section 19.8)
            var own = _str(M, R.sid), hg = own && own.in && R.i === 0 && typeof S.innerOf === 'function' ? S.innerOf(M, R.sid, null) : null;
            var top = (hg && hg.hang.rowId === R.r.id && hg.hang.how !== 'wellhead') || (own && !own.in && own.role === 'tubing' && R.i === 0 && (R.r.kind === 'hangpack' || R.r.kind === 'hangslip')), mv = top ? S.op.updateString(M, R.sid, { top_ft: v }, { fmt: F, mode: 'fit' }) : S.moveItem(M, R.sid, R.r.id, v, { fmt: F, mode: 'fit' });
            if (!mv.ok) return mv.error.text;
            if (top) mv.sel = [R.r.id];
            a.commit(mv, 'Move ' + R.r.name + ' to ' + F.depth(v));
            return 'done';
        } else if (R.col === 'grp') {
            if (t === (R.r.grp || '')) return null;
            var gr = t ? S.op.group(M, R.sid, [R.r.id], t.slice(0, 40)) : S.op.updateRow(M, R.sid, R.r.id, { grp: null }, o);
            if (!gr.ok) return gr.error.text;
            a.commit(gr, t ? 'Group ' + R.r.name + ' as ' + t.slice(0, 40) : 'Take ' + R.r.name + ' out of its group');
            return 'done';
        } else if (/^(maker|partNo|serial)$/.test(R.col)) {
            if (t === (R.r[R.col] || '')) return null;
            patch[R.col] = t ? t.slice(0, 80) : null; what = 'the ' + ARIA[R.col].toLowerCase();
        } else return null;
        var res = S.op.updateRow(M, R.sid, R.r.id, patch, o);
        if (!res.ok) return res.error.text;
        a.commit(res, 'Change ' + what + ' of ' + R.r.name);
        return 'done';
    }

    // Tab from the last field of a row goes to the first one of the next row; the arrows keep the column
    function _cellKey(ev, k, t, a) {
        var M = a.M(), R = _rowOf(M, k), s = R ? _str(M, R.sid) : null, dir = 0, col = R ? R.col : null;
        if (!R || ev.altKey || ev.ctrlKey || ev.metaKey) return;
        var cols = _cols(a).map(function (c) { return c[0]; }).filter(function (c) { return _canEdit(R.r, c); });
        if (ev.key === 'ArrowDown') dir = 1; else if (ev.key === 'ArrowUp') dir = -1;
        else if (ev.key === 'Tab' && !ev.shiftKey && col === cols[cols.length - 1]) { dir = 1; col = null; }
        else if (ev.key === 'Tab' && ev.shiftKey && col === cols[0]) { dir = -1; col = undefined; }
        if (!dir || !s) return;
        var nx = s.rows[R.i + dir];
        if (!nx) return;
        ev.preventDefault();
        if (DIRTY === t && !FL.commit(t, a)) return;
        // the row may have moved in the commit: the neighbour is the one it had before
        a.select([nx.id]);
        var nr = _S().find(a.M(), nx.id), list = nr ? _cols(a).map(function (c) { return c[0]; }).filter(function (c) { return _canEdit(nr.obj, c); }) : [];
        var want = col === null ? list[0] : (col === undefined ? list[list.length - 1] : (list.indexOf(col) !== -1 ? col : 'name'));
        _focus(T.root, 'r.' + nx.id + '.' + want);
    }
    var FL = Fields({ commit: _commitCell, key: _cellKey, same: function (k, el, a) { var R = _rowOf(a.M(), k); return !!(R && R.col === 'len' && R.r.lenNom && FL.viaKey && FL.entered); }, repaint: function (a) { _paint(a); } });

    function _joints(a, F, s, r, cols) {
        if (!T.exp[r.id]) return [];
        return _S().tally(a.M(), s.id, { joints: true }).filter(function (x) { return x.id === r.id && x.j; }).map(function (x) {
            return '<tr class="wsb-jt" data-wsb-key="j:' + esc(r.id) + '"><td></td><td></td>' + cols.map(function (c) {
                var v = c[0] === 'name' ? 'Joint ' + x.j + (x.rem ? ' (what is left of the run)' : '') : (c[0] === 'len' ? _dep(F, x.len) : (c[0] === 'top' ? _dep(F, x.top) : (c[0] === 'bot' ? _dep(F, x.bot) : (c[0] === 'cum' ? _dep(F, x.cum) : (c[0] === 'tvd' ? _dep(F, a.ctx().tvdAt(x.top)) : '')))));
                return '<td class="' + (c[0] === 'name' ? 'wsb-tn wsb-stick' : (c[2] ? 'wsb-n' : '')) + '">' + esc(v) + '</td>';
            }).join('') + '</tr>';
        });
    }
    function _tile(label, value) { return '<div class="wsb-tile"><span>' + esc(label) + '</span><b>' + esc(value) + '</b></div>'; }
    function _totals(a, F, M, s, say) {      // one line under the table, always in sight; what is left out of them opens above it
        var S = _S(), c = a.ctx() || {}, t = S.totals(M, s.id, { tvdAt: c.tvdAt, incAt: c.incAt, path: c.path, fluid_ppg: T.fluid });
        var pr = S.protectors(Object.assign({}, M, { lines: (M.lines || []).filter(function (l) { return l.sid === s.id; }) })), h = '';
        if (!t) return '';
        var w = function (v) { return _fin(v) ? F.fmt(F.dv(v, 'mass'), 0, 0) + ' ' + F.lab('mass', 'lb') : DASH; };
        var lo = S.leftOut(M, s.id), part = t.noWeight && _fin(t.wtAir_lb) ? ', ' + _plural(F, t.noWeight, 'row', 'rows') + ' left out' : '';
        h += _tile('Rows', F.fmt(t.rows, 0, 0)) + _tile('Joints', F.fmt(t.joints, 0, 0)) + _tile('Pup joints', F.fmt(t.pups, 0, 0)) + _tile('Length', F.len(t.len_ft)) + _tile('Weight in air' + part, w(t.wtAir_lb));
        h += _tile('Buoyed weight' + (_fin(t.wtBuoy_lb) ? part : ''), _fin(t.wtBuoy_lb) ? w(t.wtBuoy_lb) : 'needs a fluid');
        if (pr.lines.length) h += _tile('Protectors to order', F.fmt(pr.total, 0, 0));
        h = '<div class="wsb-tiles">' + h + '</div>' +
            lab('Fluid (' + F.lab('densityLiquid', 'ppg') + ')', cell('fluid', T.fluid === null ? '' : F.cellText(T.fluid, 'densityLiquid'), { num: true, aria: 'Density of the fluid in the well', err: FL.err.fluid, max: 24, ph: 'blank' }), { cls: 'wsb-tfl' });
        if (t.noWeight) say.push(_plural(F, t.noWeight, 'row has', 'rows have') + ' no weight entered and ' + (t.noWeight === 1 ? 'is' : 'are') + ' left out of the weights.');
        if (lo.nom) say.push(_plural(F, lo.nom, 'length is', 'lengths are') + ' a placeholder, so the length of the string rests on ' + (lo.nom === 1 ? 'it' : 'them') + ' too.');
        if (lo.noJt) say.push(_plural(F, lo.noJt, 'run of pipe has', 'runs of pipe have') + ' no joint count and ' + (lo.noJt === 1 ? 'is' : 'are') + ' left out of the joints.');
        if (pr.lines.length) say.push('Protectors: ' + F.fmt(pr.cross, 0, 0) + ' at couplings, ' + F.fmt(pr.mid, 0, 0) + ' mid-joint, for the lines on this string.');
        say.push('Weights and counts are screening values. The fluid density is not stored with the schematic.');
        return '<div class="wsb-tot">' + h + '<details class="wsb-tnt"><summary>Notes ' + F.fmt(say.length, 0, 0) + '</summary><ul>' + say.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details></div>';
    }
    var ROWS_AT = '\u0001';         // where the rows go in the markup of the view
    function _tallyHtml(a) { T.rows = null; T.sid = a.sid(); var h = _tallyView(a); return T.rows ? h.replace(ROWS_AT, function () { return T.rows.join(''); }) : h; }
    function _tallyView(a) {
        var S = _S(), F = a.fmt, ui = a.ui, M = a.M(), sid = a.sid(), s = sid ? _str(M, sid) : null, sel = a.sel(), h;
        if (!s) {
            var any = M && M.strings.length;
            return '<div class="wsb-p3"><p class="wsb-hint">' + esc(any ? 'Pick a string above to see its tally, or paste a tally to start a new string.' : 'The tally lists the rows of the active string once there is one.') + '</p></div>';
        }
        var rows = S.tally(M, sid, { joints: false }), codes = S.codes(M), cols = _cols(a), ctx = a.ctx() || {}, one = null, picked = s.rows.filter(function (r) { return sel.indexOf(r.id) !== -1; });
        if (picked.length === 1 && sel.length === 1 && !T.many) one = picked[0].id;
        var last = rows.length ? rows[rows.length - 1].bot : s.top_ft, host = s.in ? _str(M, s.in) : null;
        h = '<div class="wsb-p3 wsb-tv1"><div class="wsb-bar"><div class="wsb-tvh"><div class="wsb-h">' + esc(s.name + (host ? ', inside ' + host.name : '')) + '</div><div class="wsb-sub">' + esc(_plural(F, rows.length, 'row', 'rows') + ', ' + F.depth(s.top_ft) + ' to ' + F.depth(last)) + '</div></div>';
        if (!rows.length) return h + '</div><p class="wsb-hint">This string has no rows yet. Paste a tally, or type what to add in the box above.</p></div>';
        var off = !picked.length;
        h += '<span class="wsb-sp"></span><span class="wsb-tact">' + ui.btn('Move up', 'up', { disabled: off }) + ui.btn('Move down', 'down', { disabled: off }) + ui.btn('Duplicate', 'dup', { disabled: off }) + ui.btn('Delete', 'del', { disabled: off }) +
            '</span><span class="wsb-sub">' + esc(off ? 'Pick a row to edit it.' : (picked.length === 1 ? '1 row picked' : _plural(F, picked.length, 'row', 'rows') + ' picked')) + '</span>' +
            // what the row panel holds, and the menu of the row: the panel lies closed here, so the table has the whole width
            ui.btn('Details', 'side', { disabled: off, title: 'Grade, connection, serial number, label, lines and joints of the row' }) + ui.btn('\u22ef', 'rowmenu', { disabled: off, aria: 'Menu for the picked row', title: 'More for the picked row' }).replace('data-act', 'data-id="' + esc(picked.length ? picked[picked.length - 1].id : '') + '" data-act') + '</div>';
        h += '<div class="wsb-tw wsb-tbox" data-no-stack tabindex="-1"><table class="dtable wsb-tally wsb-grid"><thead><tr><th>' + (T.many ? 'Pick' : '#') + '</th><th>Code</th>' +
            cols.map(function (c) { return '<th class="' + (c[0] === 'name' ? 'wsb-stick' : (c[2] ? 'wsb-n' : '')) + '">' + esc(_head(F, c)) + '</th>'; }).join('') + '</tr></thead><tbody data-wsb-skip="1">' + ROWS_AT + '</tbody></table></div>';
        var out = [];
        rows.forEach(function (x, i) {
            var r = s.rows[i], on = sel.indexOf(r.id) !== -1, ed = one === r.id, d = { top: x.top }, why = [];
            var g = '<tr class="wsb-tr' + (on ? ' wsb-on' : '') + '" data-act="pick" data-id="' + esc(r.id) + '" data-wsb-key="r:' + esc(r.id) + (ed ? ':e' : '') + '"><td>' +
                (T.many ? '<input type="checkbox" data-k="sel.' + esc(r.id) + '"' + (on ? ' checked' : '') + ' aria-label="Pick row ' + x.n + ': ' + esc(r.name) + '">'
                    : '<span class="wsb-grip" data-grip="' + esc(r.id) + '" aria-hidden="true" title="Drag to another place in the string">\u22ee\u22ee</span><button type="button" class="wsb-lnk" data-act="pick" data-id="' + esc(r.id) + '" aria-pressed="' + on + '" aria-label="Select row ' + x.n + ': ' + esc(r.name) + '">' + x.n + '</button>') +
                '</td><td class="wsb-cod">' + esc(codes[r.id] || '') + '</td>';
            cols.forEach(function (c) {
                var col = c[0], k = 'r.' + r.id + '.' + col, cls = (col === 'name' ? 'wsb-tn wsb-stick' : (c[2] ? 'wsb-n' : '')), v;
                if (ed && _canEdit(r, col)) {
                    if (FL.err[k]) why.push(ARIA[col] + ': ' + FL.err[k].msg);
                    g += '<td class="wsb-ed1 ' + cls + '">' + cell(k, _raw(F, r, d, col), { num: !!c[2] || col === 'jts', aria: ARIA[col] + ' of row ' + x.n, err: FL.err[k], ph: col === 'od' || col === 'idc' ? 'blank' : '', max: 80 }) + '</td>';
                    return;
                }
                if (col === 'name') v = r.name;
                else if (col === 'od' || col === 'idc') v = _dia(F, col === 'od' ? x.od : x.id_in);
                else if (col === 'len') v = (x.lenNom ? NEAR + ' ' : '') + _dep(F, x.len);
                else if (col === 'top') v = _dep(F, x.top); else if (col === 'bot') v = _dep(F, x.bot); else if (col === 'cum') v = _dep(F, x.cum);
                else if (col === 'tvd') v = _dep(F, ctx.tvdAt(x.top));
                else if (col === 'jts') v = x.jointsText || '';
                else v = r[col] || '';
                g += '<td class="' + cls + '" data-c="' + col + '"' + (col === 'name' ? ' title="' + esc(r.name) + '"' : '') + '>' + esc(v) +
                    (col === 'jts' && _isPipe(r.kind) && r.count > 1 ? '<button type="button" class="wsb-exp" data-act="exp" data-id="' + esc(r.id) + '" aria-expanded="' + !!T.exp[r.id] + '" aria-label="' + (T.exp[r.id] ? 'Hide' : 'Show') + ' the joints of row ' + x.n + '">' + (T.exp[r.id] ? 'Hide' : 'List') + '</button>' : '') + '</td>';
            });
            out.push(g + '</tr>');
            if (why.length) out.push('<tr class="wsb-why" data-wsb-key="w:' + esc(r.id) + '"><td colspan="' + (cols.length + 2) + '" role="alert">' + esc(why.join(' ')) + '</td></tr>');
            Array.prototype.push.apply(out, _joints(a, F, s, r, cols));
        });
        T.rows = out;
        if (T.out !== null) h += '<div data-wsb-key="copyout"><div class="wsb-cap">The browser does not allow copying here. Select this text and copy it.</div>' + area('copyout', T.out, { rows: 6, aria: 'The table as text' }) + '</div>';
        var say = [];
        if (s.rows.some(function (r) { return r.lenNom; })) say.push(NEAR + ' marks a placeholder length: enter the real one, or press Enter in the field when it is right.');
        if (!ctx.tvdAt) say.push('No survey: true vertical depth equals measured depth. Add one under Well data, Survey.');
        return h + _totals(a, F, M, s, say) + '</div>';
    }
    // the table as tab-separated text that "Paste a tally" and a spreadsheet read back: display units, no digit groups
    function _tsv(a, sid) {
        var S = _S(), F = a.fmt, M = a.M(), s = _str(M, sid), lu = F.lab('length', 'ft'), su = F.lab('lengthSmall', 'in'), wu = F.lab('linearMass', 'lb/ft');
        if (!s) return '';
        var one = function (t) { return String(t == null ? '' : t).replace(/[\t\r\n]+/g, ' '); }, D = S.depths(M, a.ctx()).byString[sid], tv = (a.ctx() || {}).tvdAt;
        var cv = function (v, c) { return _fin(v) ? F.cellText(v, c) : ''; };
        var out = [['No', 'Item', 'OD (' + su + ')', 'ID (' + su + ')', 'Weight (' + wu + ')', 'Grade', 'Connection', 'Joints', 'Length (' + lu + ')', 'Top (' + lu + ')', 'Bottom (' + lu + ')'].concat(tv ? ['Top TVD (' + lu + ')'] : [], ['Maker', 'Part no', 'Serial no'])];
        s.rows.forEach(function (r, i) {
            var d = D.rows[i];
            out.push([i + 1, r.name, cv(r.od_in, 'lengthSmall'), cv(r.id_in, 'lengthSmall'), cv(r.wt_ppf, 'linearMass'), r.grade, r.conn, _isPipe(r.kind) && _fin(r.count) ? r.count : '', cv(r.len_ft, 'length'), cv(d.top, 'length'), cv(d.bot, 'length')]
                .concat(tv ? [cv(tv(d.top), 'length')] : [], [r.maker, r.partNo, r.serial]).map(one));
        });
        return out.map(function (r) { return r.join('\t'); }).join('\n');
    }
    function _paint(a) {
        if (!T.root) return;
        var was = T.rows, tb = T.root.querySelector('tbody[data-wsb-skip]'), h, sid = a.sid();
        T.rows = null;
        h = _tallyView(a);
        if (!was || !T.rows || !tb || T.sid !== sid || tb.children.length !== was.length) { if (T.rows) h = h.replace(ROWS_AT, function () { return T.rows.join(''); }); T.sid = sid; _whole(h); return; }
        morph(T.root, h.replace(ROWS_AT, ''));
        _syncRows(T.root.querySelector('tbody[data-wsb-skip]'), was, T.rows);
        _edges();
    }
    // the whole view anew (another string, the first rows): the fields of the old one go with it
    function _whole(h) { DIRTY = null; T.root.innerHTML = h; _edges(); }
    // a table that goes on to the right fades there, so it is seen that it scrolls
    function _edges() {
        var L = T.root && typeof T.root.querySelectorAll === 'function' ? T.root.querySelectorAll('.wsb-tw') : [], i, e;
        for (i = 0; i < L.length; i++) { e = L[i]; if (e.classList) e.classList[(e.scrollWidth || 0) - (e.clientWidth || 0) - (e.scrollLeft || 0) > 3 ? 'add' : 'remove']('wsb-cut'); }
    }
    // the picked row is in sight inside the box of the table (it was picked in the drawing, moved, or added)
    function _see() {
        var b = T.root && typeof T.root.querySelector === 'function' ? T.root.querySelector('.wsb-tbox') : null, tr = b ? b.querySelector('tr.wsb-on') : null, hd = b ? b.querySelector('thead') : null, q, r0, top;
        if (!tr || !(b.clientHeight > 0)) return;
        q = b.getBoundingClientRect(); r0 = tr.getBoundingClientRect(); top = q.top + (hd ? hd.offsetHeight || 0 : 0);
        if (r0.top < top) b.scrollTop -= top - r0.top + 4; else if (r0.bottom > q.top + b.clientHeight) b.scrollTop += r0.bottom - q.top - b.clientHeight + 4;
    }
    function _range(s, from, to) {
        var i = -1, j = -1;
        s.rows.forEach(function (r, k) { if (r.id === from) i = k; if (r.id === to) j = k; });
        return (i < 0 || j < 0) ? [to] : s.rows.slice(Math.min(i, j), Math.max(i, j) + 1).map(function (r) { return r.id; });
    }
    function _tallyAct(name, el, a) {
        var S = _S(), M = a.M(), sid = a.sid(), s = sid ? _str(M, sid) : null, id = _attr(el, 'data-id'), sel = a.sel();
        if (name === 'paste') { a.open('tallypaste', {}); return true; }
        if (!s) { if (name === 'copy') a.flash('There is no string to copy yet.', 'info'); return name === 'copy'; }
        if (name === 'copy' && !s.rows.length) { a.flash(s.name + ' has no rows to copy yet.', 'info'); return true; }
        var ids = s.rows.filter(function (r) { return sel.indexOf(r.id) !== -1; }).map(function (r) { return r.id; }), o = { fmt: a.fmt, mode: _mode(M) };
        if (name === 'pick') {
            if (T.eat) { T.eat = false; return true; }                                      // the click that ends a grip drag picks nothing
            var t = FL.mods.target, tag = t ? String(t.tagName || '').toUpperCase() : '';
            if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) return true;                         // a click into a field of the picked row
            if (FL.mods.shift && T.anchor) a.select(_range(s, T.anchor, id));
            else if (FL.mods.ctrl || T.many) a.select(sel.indexOf(id) === -1 ? sel.concat([id]) : sel.filter(function (x) { return x !== id; }));
            else {
                a.select([id]);
                var td = (t && typeof t.closest === 'function') ? t.closest('td[data-c]') : null;
                if (td && FL.mouse) _focus(T.root, 'r.' + id + '.' + _attr(td, 'data-c'));
            }
            if (!FL.mods.shift) T.anchor = id;
            return true;
        }
        if (name === 'exp') { if (T.exp[id]) delete T.exp[id]; else T.exp[id] = 1; _paint(a); return true; }
        if (name === 'copy') {
            var tsv = _tsv(a, sid);
            copy(tsv, function () { T.out = null; a.flash('The tally of ' + s.name + ' is on the clipboard: paste it into a spreadsheet, or back here.', 'ok'); }, function () { T.out = tsv; _paint(a); _focus(T.root, 'copyout'); });
            return true;
        }
        var nm = ids.length === 1 ? s.rows.filter(function (r) { return r.id === ids[0]; })[0].name : _plural(a.fmt, ids.length, 'row', 'rows');
        if (!ids.length) return /^(up|down|dup|del)$/.test(name);
        if (name === 'up') a.commit(S.op.moveBy(M, sid, ids, -1, o), 'Move ' + nm + ' up');
        else if (name === 'down') a.commit(S.op.moveBy(M, sid, ids, 1, o), 'Move ' + nm + ' down');
        else if (name === 'dup') a.commit(S.op.duplicate(M, sid, ids, o), 'Duplicate ' + nm);
        else if (name === 'del') a.commit(S.op.deleteRows(M, sid, ids, o), 'Delete ' + nm);
        else return false;
        return true;
    }
    // re-order by the grip: the row lands above or below the row under the pointer
    function _gripBind(root, a) {
        function mark(id, below) {
            Array.prototype.slice.call(root.querySelectorAll('tr.wsb-tr')).forEach(function (tr) {
                var on = _attr(tr, 'data-id') === id;
                if (!tr.classList) return;
                tr.classList.toggle('wsb-drop', on && !below); tr.classList.toggle('wsb-dropa', on && !!below);
            });
        }
        function over(ev) {
            var a2 = Array.prototype.slice.call(root.querySelectorAll('tr.wsb-tr')), hit = null;
            a2.forEach(function (tr) {
                var b = tr.getBoundingClientRect();
                if (ev.clientY >= b.top && ev.clientY <= b.bottom) hit = { id: _attr(tr, 'data-id'), below: ev.clientY > (b.top + b.bottom) / 2 };
            });
            return hit;
        }
        root.addEventListener('pointerdown', function (ev) {
            var t = ev && ev.target, g = (t && typeof t.closest === 'function') ? t.closest('[data-grip]') : null;
            T.drag = null; T.eat = false;
            if (!g || (ev.button != null && ev.button !== 0)) return;
            T.drag = { id: _attr(g, 'data-grip'), y: ev.clientY, on: false, hit: null, pid: ev.pointerId, el: g };
        });
        root.addEventListener('pointermove', function (ev) {
            var D = T.drag;
            if (!D || (D.pid != null && ev.pointerId !== D.pid)) return;
            if (ev.pointerType === 'mouse' && ev.buttons === 0) { T.drag = null; mark(null); return; }
            if (!D.on) {
                if (Math.abs(ev.clientY - D.y) < SLOP) return;
                D.on = true;
                try { D.el.setPointerCapture(D.pid); } catch (e) { /* the moves still reach the root */ }
            }
            if (typeof ev.preventDefault === 'function') ev.preventDefault();
            D.hit = over(ev);
            mark(D.hit ? D.hit.id : null, D.hit && D.hit.below);
        });
        root.addEventListener('keydown', function () { T.eat = false; });
        function end(ev) {
            var D = T.drag;
            if (!D || (D.pid != null && ev.pointerId !== D.pid)) return;
            T.drag = null;
            if (!D.on) return;
            T.eat = ev.pointerType !== 'touch' && ev.type === 'pointerup';
            drop(D, ev);
            if (ev.pointerType === 'touch' && ev.type === 'pointerup' && a.drag && a.drag.done) a.drag.done();      // a finger drag gets no click: the page ends the press now
        }
        function drop(D, ev) {
            var M, s, f, to, n;
            mark(null);
            if (ev.type !== 'pointerup' || !D.hit || D.hit.id === D.id) return;
            M = a.M(); f = _S().find(M, D.id);
            if (!f || f.type !== 'row') return;
            s = _str(M, f.sid); to = -1;
            s.rows.forEach(function (r, i) { if (r.id === D.hit.id) to = i; });
            if (to < 0) return;
            n = to - f.i + (D.hit.below ? 1 : 0) - (to > f.i ? 1 : 0);
            if (n) a.commit(_S().op.moveBy(M, f.sid, [D.id], n, { fmt: a.fmt, mode: _mode(M) }), 'Move ' + f.obj.name + ' ' + (n > 0 ? 'down' : 'up'));
        }
        root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
    }

    // ── a casing programme: one string per line (docs/V62-PLAN.md section 8) ──────────────────────────────────────
    // read by WTS_schem_prog in this dialog and in Describe it, asked before the tally reader. e = the env of WTS_schem_prog (e.W = the drawing the strings go into)
    //   → {R, B, ok, doubts, err} | null = no programme. The strings are made here already, on a copy, so everything they bring is said before the press
    function progRead(text, e) {
        var PG = G.WTS_schem_prog, R, B;
        if (!PG || !String(text).trim() || !PG.is(text, e)) return null;
        R = PG.read(text, e); B = R.ok ? PG.build(e.W, R, e) : null;
        return { R: R, B: B, ok: !!(B && B.ok), doubts: R.doubts.concat(B && B.ok ? B.doubts : []), err: B && !B.ok ? B.error.text : (R.issues.length ? R.issues[0].text : null), says: B && B.ok ? PG.says(R, e, text).concat(B.lines.filter(function (l) { return l.kind === 'note' && !/^Cement to surface/.test(l.text); }).map(function (l) { return l.text; })) : [] };
    }
    function progHtml(p, F, pre, sure) {
        var PG = G.WTS_schem_prog, R = p.R, h = reading(R.reading, { pre: pre, keys: PG.KEYS, units: PG.unitsOf }), lu = ' (' + esc(F.lab('length', 'ft')) + ')', sz = function (v) { return _fin(v) ? F.sizeName(v) + (F.metric() ? ' (' + F.dia(v) + ')' : '') : DASH; };
        if (!p.ok) return h + (R.issues.length ? R.issues.slice(0, 8).map(function (q) { return verdict('bad', q.text); }).join('') + (R.issues.length > 8 ? verdict('bad', 'And ' + (R.issues.length - 8) + ' more lines.') : '') : verdict('bad', p.err));
        h += '<div class="wsb-tw" data-no-stack style="max-height:46vh;overflow:auto;margin-top:8px"><table class="dtable wsb-grid wsb-pg"><caption class="wsb-cap" style="text-align:left">The strings, widest first</caption><thead><tr><th>Line</th><th>String</th><th>Size</th><th class="wsb-n">Weight (' + esc(F.lab('linearMass', 'lb/ft')) + ')</th><th>Grade</th><th>Hole</th><th class="wsb-n">Top' + lu + '</th><th class="wsb-n">Shoe' + lu + '</th><th class="wsb-n">Cement top' + lu + '</th></tr></thead><tbody>' + R.rows.map(function (r) {
            var s = _str(p.B.M, p.B.sel[R.rows.indexOf(r)]);
            return '<tr><td>' + r.line + '</td><td class="wsb-tn">' + esc(r.name) + '</td><td>' + esc(sz(r.od_in)) + '</td><td class="wsb-n">' + (_fin(r.wt_ppf) ? esc(F.fmt(F.dv(r.wt_ppf, 'linearMass'), 0, 2)) : DASH) + '</td><td>' + esc(r.grade || DASH) + '</td><td>' + esc(sz(r.hole_in)) + '</td><td class="wsb-n">' + esc(_dep(F, r.top_ft)) + (r.topStated ? '' : '<br>not given') + '</td><td class="wsb-n">' + esc(_dep(F, r.shoe_ft)) + '</td><td class="wsb-n">' + (r.tocSurface ? 'surface<br>' + esc(_dep(F, s ? s.toc_ft : null)) : (_fin(r.toc_ft) ? esc(_dep(F, r.toc_ft)) : DASH)) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
        p.doubts.forEach(function (d) { h += verdict(sure ? 'note' : 'warn', d.text); });
        p.says.forEach(function (t) { h += verdict('note', t); });
        return h + verdict(sure ? 'ok' : 'note', _plural(F, p.B.n, 'string', 'strings') + ' ready' + (sure ? '' : ', when the reading above is right') + '.' + (e0(p) ? ' The strings that are drawn stay as they are.' : ''));
    }
    function e0(p) { return p.B.M.strings.length > p.B.n; }
    // the words on the button: what is said twice stands there once
    function progSure(D) { var s = {}; return sureText(D.filter(function (d) { var n = !s[d.say]; s[d.say] = 1; return n; })); }

    // ── paste a tally ──────────────────────────────────────────────────────────────────────────────────────
    function _bag() { return Object.create(null); }          // keyed by pasted text: a name such as "constructor" must not hit a built-in property
    var P = { text: '', mode: '', top: null, dc: 'auto', unit: '', alias: _bag(), open: '', skip: _bag(), cols: {}, order: '', join: true, keep: true, root: null, sid: null, after: null, tally: false, prog: false };      // tally: a text that looks like a casing programme is read as a tally, chosen under What to do with it; prog: the last text was read as a programme
    var SAMPLE_FT = 'Item\tOD (in)\tID (in)\tLength (ft)\nTubing 3-1/2" 9.3#\t3.5\t2.992\t6200\nLanding nipple\t4.5\t2.81\t1.4';
    var SAMPLE_M = 'Item\tOD (mm)\tID (mm)\tLength (m)\nTubing 3-1/2" 9.3#\t88.9\t76\t1890\nLanding nipple\t114.3\t71.4\t0.42';
    var SINGLE_MAX = 55;      // ft: the longest row that is taken as one joint; a longer row is a run and says nothing about the joint length
    function _stem(n) { return String(n).toLowerCase().replace(/\d+([.,]\d+)?/g, '#').replace(/\s+/g, ' ').trim(); }
    function _aliases(text) {          // the names of this paste → kinds: the choices made here, then what the device library remembers
        var L = _L(), out = _bag(), A = L && L.userLib && L.userLib.alias;
        try { (A && typeof A.list === 'function' ? A.list() : []).forEach(function (x) { out[String(x.name).toLowerCase()] = x.kind; }); } catch (e) { /* no device library */ }
        var R = text ? _C().readTable(text, _env({ aliases: _bag(), cols: P.cols })) : null;
        ((R && R.rows) || []).forEach(function (r) { var k = P.alias[_stem(r.name)]; if (k && r.name) out[r.name.toLowerCase()] = k; });
        return out;
    }
    function _env(x) {
        var F = P.api.fmt, e = { metric: P.unit ? P.unit === 'm' : F.metric(), fmt: F, aliases: x.aliases };
        if (P.dc !== 'auto') e.dc = P.dc === 'comma';
        if (_fin(x.start_ft)) e.start_ft = x.start_ft;
        if (P.unit) e.unitSet = true;
        if (x.cols) e.cols = x.cols;
        if (P.order) e.order = P.order;
        if (x.gap) e.gap = x.gap;
        if (x.title) e.title = x.title;      // the unit in the lines above the headings, unless the unit was chosen here
        var ts = P.now === 'new' || P.now === 'newcas' ? null : _target(P.api).s;
        if (ts) e.string = ts.name;
        return e;
    }
    // fill mode needs no lengths: a table without a length column gets one of ones, which nothing reads
    function _withLen(text, R) {
        var sep = { tab: '\t', semicolon: ';', comma: ',', space: '  ', pipe: '|' }[R.delim] || (String(R.delim || '').length === 1 ? R.delim : '\t');
        return String(text).split(/\r?\n/).filter(function (l) { return l.trim(); }).map(function (l, i) { return l + sep + (i === 0 ? 'Length (ft)' : '1'); }).join('\n');
    }
    // what stands above the heading row (a title, a date) is left out; readTable reads its units, and a row of units under the headings
    function _prep(text) {
        var C = _C(), F = P.api.fmt, a = String(text).replace(/^\ufeff/, '').split(/\r?\n/).filter(function (l) { return l.trim(); }), off = 0, R, k;
        for (k = 0; k < Math.min(12, a.length - 1); k++) {
            if (k && !C.kit.above(a[k - 1])) break;
            R = C.readTable(a.slice(k, k + 40).join('\n'), _env({ aliases: _bag() }));
            if (R.header && R.columns.some(function (c) { return c.key === 'name'; }) && R.columns.filter(function (c) { return c.key && c.key !== 'no'; }).length >= 2) { off = k; break; }
            if (k === 0 && R.rows.length && !R.header) break;                      // plain rows from the first line on
        }
        var gap = {}, n = 0, open = false; String(text).replace(/^\ufeff/, '').split(/\r?\n/).forEach(function (l) { if (!l.trim()) { open = true; return; } if (open && n > off) gap[n - off] = true; open = false; n++; });      // the lines behind an empty line: a ditto mark there means nothing
        return { text: a.slice(off).join('\n'), off: off, title: a.slice(0, off).join('\n'), gap: gap };
    }
    function _target(a) {
        var M = a.M(), s = M && a.sid() ? _str(M, a.sid()) : null, sel = a.sel(), i = -1;
        if (s) s.rows.forEach(function (r, k) { if (sel.indexOf(r.id) !== -1) i = k; });
        return { M: M, s: s, i: i };
    }
    // what the rows are: 'tubing' | 'casing' (more rows that belong only to the one than only to the other) | null
    function _mix(R) {
        var n = { tubing: 0, casing: 0 };
        ((R && R.rows) || []).forEach(function (r) { var e = _entry(r.kind || (r.candidates || [])[0]), q = e && Array.isArray(e.roles) ? e.roles : []; if (q.length === 1 && n[q[0]] !== undefined) n[q[0]]++; else if (!e && /\b(?:tubing|tbg)\b/i.test(r.name)) n.tubing++; });
        return n.tubing > n.casing ? 'tubing' : (n.casing > n.tubing ? 'casing' : null);
    }
    // the size of most of the pasted pipe, and of a string that is drawn
    function _mainOd(rows) { var p = _pipeOf(rows.map(function (r) { return r.row; }).filter(Boolean)); return p ? p.od_in : null; }
    function _strOd(s) { var p = _S().mainPipe ? _S().mainPipe(s) : s.pipe; return p ? p.od_in : null; }
    var MAX_END = 60000;      // ft: the deepest depth that can be typed
    var HEAD_MAX = 200;       // ft: a string that hangs this near to the surface hangs in the wellhead and is no liner (plan section 17.8)
    // what the casing rows are: a casing hanger holds a casing; liner pipe, a liner hanger or its top packer, or a deeper top make a liner (type2-4, type2-6)
    function _isLiner(R, start) {
        var ks = R.rows.map(function (r) { return r.kind; });
        if (ks.some(function (k) { return k === 'changer' || k === 'mudline'; })) return false;
        return ks.some(function (k) { return k === 'liner' || k === 'linerhanger' || k === 'ltp'; }) || start > HEAD_MAX;
    }
    function _paste() {
        var a = P.api, t = _target(a), C = _C(), S = _S(), F = a.fmt, mix = null, mode, od = null, was = null, R0 = null;
        // which string: tubing items never replace a casing by default, and without a tubing string they start one; casing items start a casing string
        // unless they have the size of the casing that is chosen (type1-5)
        P.now = '';
        // a casing programme names strings, not the rows of one: it goes its own way before anything is read as a tally
        var pe = { W: a.M(), metric: P.unit ? P.unit === 'm' : F.metric(), unitSet: !!P.unit, cols: P.cols, fmt: F, ctx: a.ctx ? a.ctx() : null }; if (P.dc !== 'auto') pe.dc = P.dc === 'comma';
        var pg = P.tally ? null : progRead(P.text, pe), can = !!pg || (P.tally && !!G.WTS_schem_prog && G.WTS_schem_prog.is(P.text, pe)); P.prog = !!pg;
        if (pg) return { mode: 'prog', pg: pg, t: t, mix: null, wrong: '', start: 0, size: false, lin: false, askTop: false, far: false, R: null, rows: [], ask: [], open: 0, notes: [], doubts: pg.doubts, err: pg.err, res: pg.ok ? pg.B : null };
        if (String(P.text).trim()) { var p0 = _prep(P.text); R0 = C.readTable(p0.text, _env({ aliases: _aliases(p0.text), title: p0.title, gap: p0.gap, cols: P.cols })); mix = _mix(R0); od = _mainOd(R0.rows); }
        was = t.s ? _strOd(t.s) : null;
        var other = _fin(od) && _fin(was) && Math.abs(od - was) > 0.01;
        mode = !t.s ? (P.mode === 'new' || P.mode === 'newcas' ? P.mode : (mix === 'casing' ? 'newcas' : 'new')) : (P.mode || (mix === 'casing' && (t.s.role !== 'casing' || (t.s.rows.length && other)) ? 'newcas' : '') || (mix === 'tubing' && (t.s.role === 'casing' || !t.M.strings.some(function (s) { return s.role === 'tubing'; })) ? 'new' : 'replace'));
        P.now = mode;
        if (mode === 'below' && t.i < 0) t.i = t.s.rows.length - 1;
        var start = mode === 'new' || mode === 'newcas' ? 0 : t.s.top_ft;
        // a new string starts at the first depth its tally gives (type2-5, flow2-2). A liner whose tally holds lengths only is asked for its top (type2-6)
        var from = null, r0 = (mode === 'new' || mode === 'newcas') && R0 ? R0.rows[0] : null, lin = false, ask = false;
        if (r0) {
            from = _fin(r0.top_ft) ? r0.top_ft : (_fin(r0.bot_ft) && _fin(r0.len_ft) ? r0.bot_ft - r0.len_ft : null);
            if (from !== null) start = from > 0.005 ? from : 0;
            lin = mode === 'newcas' && _isLiner(R0, start);
            ask = lin && from === null;
            if (ask && _fin(P.top)) start = P.top;
        }
        if (mode === 'below' && t.i >= 0) start = S.depths(t.M, null).byString[t.s.id].rows[t.i].bot;
        // a string that hangs in the well is not taken away, or mixed with another kind, without a second press that says so
        var wrong = t.s && (mode === 'replace' || mode === 'below') && mix && (mix === 'tubing' ? t.s.role === 'casing' : t.s.role === 'tubing') && (mode === 'below' || t.s.rows.length > 0) ? (mix === 'tubing' ? 'tubing items' : 'casing items') : '';
        var X = { mode: mode, t: t, mix: mix, wrong: wrong, start: start, od: od, was: was, size: !wrong && mode === 'replace' && other && t.s.rows.length > 0, can: can, lin: lin, askTop: ask, far: false, R: null, rows: [], ask: [], open: 0, notes: [], doubts: [], err: null, res: null };
        if (!String(P.text).trim()) return X;
        var pre = _prep(P.text), txt = pre.text, al = _aliases(txt), R = C.readTable(txt, _env({ aliases: al, title: pre.title, gap: pre.gap, cols: P.cols, start_ft: mode === 'fill' ? null : start })), nolen = false;
        if (mode === 'fill' && !R.rows.length && R.issues.length && R.issues[0].code === 'NO_DEPTH') { nolen = true; R = C.readTable(_withLen(txt, R), _env({ aliases: al, title: pre.title, gap: pre.gap, cols: P.cols })); }
        X.R = R; X.nolen = nolen; X.notes = R.notes.slice(); X.off = pre.off; X.doubts = (R.doubts || []).filter(function (q) { return mode !== 'fill' || /^(?:turn|string|cols|ditto)$/.test(q.key); });      // in fill mode only what decides which row a line is for
        // what was taken for granted, in words, and the short form for the button that confirms it (rule R-CLOSED)
        var doubt = function (key, text, say) { X.doubts.push({ key: key, text: text, say: say }); };
        if (from !== null && start > 0) X.notes.push('The first depth of the tally is ' + F.depth(start) + ': the string starts there.');
        if (pre.off) X.notes.unshift(_plural(F, pre.off, 'line', 'lines') + ' above the headings ' + (pre.off === 1 ? 'was' : 'were') + ' left out.');
        if (!R.rows.length) { X.err = R.issues.length ? R.issues[0].text : 'No row was found.'; X.open = 1; return X; }
        var seen = _bag();
        R.rows.forEach(function (r) {
            var y = { r: r, skip: !!P.skip[r.n], why: [], kindWhy: false, to: null };
            if (!y.skip) r.issues.forEach(function (q) {
                if (q.code === 'NOTE') return;
                if (!r.kind && (q.code === 'UNKNOWN_ITEM' || q.code === 'AMBIGUOUS') && r.name) { y.kindWhy = true; return; }
                if (mode === 'fill' && /NO_DEPTH|OUT_OF_RANGE/.test(q.code)) return;
                y.why.push(q.text);
            });
            if (y.kindWhy) { var st = _stem(r.name); if (!seen[st]) { seen[st] = { name: r.name, stem: st, cand: r.candidates || [], n: 0 }; X.ask.push(seen[st]); } seen[st].n++; }
            X.rows.push(y);
        });
        if (mode === 'fill') _matchFill(X, doubt);
        // one serial number belongs to one item
        var bySn = _bag(); X.rows.forEach(function (y) { var k = _low(y.r.serial); if (!y.skip && k) (bySn[k] = bySn[k] || []).push(y); });
        Object.keys(bySn).forEach(function (k, i) { var ys = bySn[k]; if (ys.length > 1) doubt('serial' + i, 'The serial number ' + ys[0].r.serial + ' stands on lines ' + _and(ys.slice(0, 8).map(function (y) { return y.r.n + pre.off; })) + (ys.length > 8 ? ' and more' : '') + ': ' + _and(ys.slice(0, 4).map(function (y) { return y.r.name; })) + (ys.length > 4 ? ' and others' : '') + '. A serial number belongs to one item.', 'serial number ' + ys[0].r.serial + ' is on ' + ys.length + ' items'); });
        X.rows.forEach(function (y) { if (!y.skip && (y.why.length || y.kindWhy)) X.open++; });
        // pasted depths against the computed ones: one shift for the whole table is said once
        if (mode !== 'fill' && R.check.length) {
            var d0 = R.check[0].diff_ft, all = R.check.every(function (c) { return Math.abs(c.diff_ft - d0) <= 0.02; }) && R.check.length === R.rows.reduce(function (n, r) { return n + (_fin(r.top_ft) ? 1 : 0) + (_fin(r.bot_ft) ? 1 : 0); }, 0);
            if (all) doubt('shift', 'Every pasted depth is ' + F.len(Math.abs(d0)) + (d0 > 0 ? ' deeper' : ' shallower') + ' than the computed one: the pasted tally starts at another depth, or is measured from another reference. The rows start at ' + F.depth(start) + '.', 'the rows start at ' + F.depth(start));
            else doubt('fit', _plural(F, R.check.length, 'pasted depth differs', 'pasted depths differ') + ' from the sum of the lengths. The lengths are used; the largest difference is ' +
                F.len(Math.max.apply(null, R.check.map(function (c) { return Math.abs(c.diff_ft); }))) + '.', 'the lengths are right, not the depths');
            X.far = !all && Math.max.apply(null, R.check.map(function (c) { return Math.abs(c.diff_ft); })) > 10;
        }
        X.res = X.open ? null : _build(X, a);
        if (X.res && !X.res.ok) X.err = X.res.error.text;
        // deeper than any typed depth can be: the unit or the decimal mark of the numbers is another one (type3-12)
        else if (X.res && X.res.sid) { var end = S.depths(X.res.M, null).byString[X.res.sid].bot; if (end > MAX_END) X.err = 'The string would end at ' + F.depth(end) + ', deeper than ' + F.depth(MAX_END) + '. Check the decimal mark and the unit of the numbers.'; }
        // one reference for the tubing and the casing: a tally from the rotary table beside casing drawn from 0 (model3-1)
        if (mode === 'new' && t.M && start <= HEAD_MAX) {
            var hd = t.M.strings.filter(function (q) { return q.role === 'casing' && q.rows.length && q.kind !== 'liner' && q.kind !== 'slotted'; }).reduce(function (m, q) { return Math.min(m, q.top_ft); }, Infinity);
            if (hd <= HEAD_MAX && Math.abs(hd - start) > 1.5) doubt('head', 'The casing starts at ' + F.depth(hd) + ' and this string at ' + F.depth(start) + '. Strings that hang in one wellhead start at one depth: set the top of the casing, or the depth reference, if this is a difference of the reference only.', 'the string starts at ' + F.depth(start));
        }
        // the built string against the well it hangs in: what the checks of the page call an error, and was none before
        if (X.res && !X.err && X.res.sid && mode !== 'fill' && typeof S.checks === 'function') {
            var was0 = {}, cx = a.ctx ? a.ctx() : null; try { (t.M ? S.checks(t.M, cx) : []).forEach(function (q) { was0[q.key] = 1; }); S.checks(X.res.M, S.ctxOf ? S.ctxOf(X.res.M) : cx).forEach(function (q) { if (/^(?:TOO_WIDE|BELOW_TD)$/.test(q.code) && !was0[q.key]) doubt(q.code, q.text, q.code === 'TOO_WIDE' ? 'the sizes are right' : 'the depths are right'); }); } catch (e) { /* the checks are not loaded */ }
            X.doubts = X.doubts.filter(function (d, i) { return X.doubts.map(function (q) { return q.key; }).indexOf(d.key) === i; });
        }
        if (ask && !X.open && !_fin(P.top)) { X.res = null; X.err = 'This is a liner, and the tally gives lengths only. Enter the depth of the liner top.'; }
        return X;
    }
    function _cap1(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
    function _and(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
    // Fill in numbers: which row a pasted line is for (docs/V61-PLAN.md 1.2). Certain: a depth within 1 ft or a length within 0.05 ft that points to one row of
    // that name (or kind) only (with two depths the bottom may not be that of another row), or as many rows as lines in the same order. Everything else is asked: more rows than lines, a depth or a length and the order that
    // point to different rows, a depth where no such row stands, a number that takes the place of another one. A line without a row, or a row for two lines, is refused
    var FILL = [['maker', 'maker '], ['partNo', 'part number '], ['serial', 'SN ']];
    function _gets(r) { return FILL.map(function (k) { var v = r[k[0]]; return v ? (k[0] === 'serial' && /^s\/?n\b/i.test(v) ? '' : k[1]) + String(v).slice(0, 30) : ''; }).filter(Boolean).join(', '); }
    // The order of the lines counts only while all lines, of every kind, run in the order of the string. If a row was given by the order alone and they do not, the
    // table is read from the last line up: when that fits the string it is used, and asked in any case (review of 6.1, TYPED2-1)
    function _matchFill(X, doubt) {
        var s = X.t.s, F = P.api.fmt, was = X.rows.map(function (y) { return [y.why, y.kindWhy]; });
        var tell = function (free) {
            var g = free.slice().sort(function (p, q) { return s.rows.indexOf(p.to) - s.rows.indexOf(q.to); }).map(function (y) { return 'row ' + (s.rows.indexOf(y.to) + 1) + ' (' + y.to.name + ' at ' + F.depth(_S().depths(X.t.M, null).byString[s.id].rows[s.rows.indexOf(y.to)].top) + ') gets ' + (_gets(y.r) || 'nothing'); });
            return g.slice(0, 6).join('; ') + (g.length > 6 ? '; and ' + (g.length - 6) + ' more' : '');
        };
        var run = function (rows) {
            X.rows.forEach(function (y, i) { y.why = was[i][0].slice(); y.kindWhy = was[i][1]; y.to = null; y.stray = y.free = false; });
            var D = []; _matchOnce(X, rows, function (k, t, say) { D.push([k, t, say]); });
            var at = rows.filter(function (y) { return !y.skip && y.to; }).map(function (y) { return s.rows.indexOf(y.to); });
            return { D: D, ok: at.every(function (n, i) { return !i || n > at[i - 1]; }), bad: X.rows.filter(function (y) { return y.why.length || (!y.skip && !y.to); }).length, free: rows.filter(function (y) { return y.free; }) };
        };
        var A = run(X.rows), up = false;
        // the lines fit the string from both ends (equal tools, or the same kinds up and down): nothing in the table says which end the first line is, so it is asked
        if (A.ok && A.free.length && !P.order) {
            var to = function () { return X.rows.map(function (y) { return y.to ? y.to.id : ''; }).join('|'); }, a0 = to(), Z = run(X.rows.slice().reverse()), both = Z.ok && Z.bad <= A.bad && Z.D.length <= A.D.length && to() !== a0;
            A = run(X.rows);
            if (both) doubt('way', 'The lines fit the string from the top down and from the bottom up. The first line is taken as the top: ' + tell(A.free) + '. If the table runs from the bottom up, choose that under First line.', 'the first line is the top');
        }
        if (!A.ok && A.free.length) {
            if (!P.order) { var B = run(X.rows.slice().reverse()); up = B.ok && B.free.length > 0 && B.bad <= A.bad; if (up) A = B; else A = run(X.rows); }
            var all = tell(A.free);
            doubt('way', up ? 'The table runs from the bottom up: ' + all + '. If that is not right, add the depth of each one to the table.' : 'The lines do not run in the order of the string, so their order does not say which row is meant: ' + all + '. Add the depth of each one to the table to be sure.', up ? 'the table runs from the bottom up' : 'the rows shown are right');
        }
        A.D.forEach(function (d) { doubt(d[0], d[1], d[2]); });
        X.ask = [];
    }
    function _matchOnce(X, rows, doubt) {
        var s = X.t.s, F = P.api.fmt, D = _S().depths(X.t.M, null).byString[s.id].rows, used = {}, groups = [], byKey = _bag(), nLines = _bag();
        var at = function (r) { return s.rows.indexOf(r); }, num = function (r) { return 'row ' + (at(r) + 1); }, line = function (y) { return y.r.n + X.off; }, named = function (n) { return s.rows.filter(function (r) { return _low(r.name) === n; }); };
        // a bottom column that is only called "depth" can be the depth of the top as well
        var bc = X.R.columns.filter(function (c) { return c.key === 'bot'; })[0], loose = !!bc && !/\b(?:bottom|btm|base|to|bot)\b/i.test(bc.src || '');
        rows.forEach(function (y) { if (!y.skip && y.r.name) nLines[_low(y.r.name)] = (nLines[_low(y.r.name)] || 0) + 1; });
        // a line that names its kind in other words than any row ("Packer" where the rows are called Production packer). While the table has one, a name that
        // several rows share says no more than the kind does: those lines are matched together, by their order (review of 6.1, TYPED3-1)
        var word = _bag(), asKind = function (y) { return !!y.r.kind && !named(_low(y.r.name)).length; };
        rows.forEach(function (y) { if (!y.skip && asKind(y)) word[y.r.kind] = 1; });
        rows.forEach(function (y) {
            if (y.skip) return;
            y.kindWhy = false;
            var n = _low(y.r.name), has = n ? named(n).length : 0, k = has && (has >= nLines[n] || !y.r.kind) && !(has > 1 && y.r.kind && word[y.r.kind]) ? 'n:' + n : 'k:' + (y.r.kind || '');
            if (!byKey[k]) groups.push(byKey[k] = { name: k.charAt(0) === 'n' ? n : null, kind: y.r.kind, Y: [] });
            byKey[k].Y.push(y);
        });
        groups.sort(function (p, q) { return (p.name ? 0 : 1) - (q.name ? 0 : 1); });      // the lines that a name decides first
        groups.forEach(function (g) {
            var C = (g.name ? named(g.name) : s.rows.filter(function (r) { return !!g.kind && r.kind === g.kind; })).filter(function (r) { return !used[r.id]; }), rest = [], cross = [], astray = [], split = [], other = [];
            g.Y.forEach(function (y, i) {
                var top = y.r.top_ft, bot = y.r.bot_ft, depth = _fin(top) || _fin(bot), one = [], len = [];
                if (_fin(top) && _fin(bot) && bot < top) { y.why.push('The bottom depth (' + F.depth(bot) + ') is above the top depth (' + F.depth(top) + '): correct the line, or leave it out.'); return; }
                var there = function (r) { var d = D[at(r)]; return _fin(top) ? Math.abs(d.top - top) <= 1 : Math.abs(d.bot - bot) <= 1 || (loose && Math.abs(d.top - bot) <= 1); };
                if (depth) one = C.filter(there);
                // both depths: the bottom may not be the one of another row only. A length in the string that is a placeholder makes it fit no row: then the top decides
                if (_fin(top) && _fin(bot)) {
                    var low = C.filter(function (r) { return Math.abs(D[at(r)].bot - bot) <= 1; }), both = one.filter(function (r) { return low.indexOf(r) !== -1; });
                    if (both.length) one = both; else if (one.length && low.length) split.push([y, one[0], low[0]]);
                }
                if (!X.nolen && _fin(y.r.len_ft)) len = C.filter(function (r) { return Math.abs(r.len_ft - y.r.len_ft) <= 0.05; });
                var hit = one.length === 1 ? one[0] : (!depth && len.length === 1 ? len[0] : null);
                y.stray = depth && !one.length;
                // no row of the name stands there, but one of the same kind with another name does, and no other line has that name: it is offered
                if (y.stray && y.r.kind) {
                    var kin = s.rows.filter(function (r) { return r.kind === y.r.kind && C.indexOf(r) === -1 && !used[r.id] && !nLines[_low(r.name)] && there(r); });
                    if (kin.length === 1) { used[kin[0].id] = y; y.to = kin[0]; other.push(y); return; }
                }
                if (!hit) { rest.push([y, i]); return; }
                if (used[hit.id]) { y.why.push('Lines ' + line(used[hit.id]) + ' and ' + line(y) + ' both point to ' + num(hit) + ': correct one of them, or leave it out.'); return; }
                used[hit.id] = y; y.to = hit;
                if ((g.Y.length === C.length && C[i] !== hit) || (one.length === 1 && len.length === 1 && len[0] !== hit)) cross.push(y);
            });
            // lines that are left out keep their place in the order: with them the table has one line for each row of the name, and no line has a depth or a length
            var L = g.name ? rows.filter(function (y) { return _low(y.r.name) === g.name || (y.skip && !!g.kind && y.r.kind === g.kind && asKind(y)); }) : [], whole = L.length > g.Y.length && L.length === C.length && rest.length === g.Y.length && !g.Y.some(function (y) { return _fin(y.r.top_ft) || _fin(y.r.bot_ft) || !X.nolen && _fin(y.r.len_ft); });
            if (whole) C = C.filter(function (r, i) { return !L[i].skip; });
            var free = C.filter(function (r) { return !used[r.id]; }), more = rest.length > 0 && free.length > rest.length, got = [];
            rest.forEach(function (q, j) {
                var y = q[0], hit = free[j];
                if (!hit) { y.why.push('No row of ' + s.name + ' is left for this line: leave it out, or correct its name.'); return; }
                used[hit.id] = y; y.to = hit; y.free = free.length > 1; got.push(y);
                if (y.stray) astray.push(y); else if (!more && g.Y.length === C.length && C[q[1]] !== hit) cross.push(y);
            });
            var nm = String(g.name || (_entry(g.kind) || {}).name || 'row').toLowerCase().replace(/ \(.*$/, ''), many = nm + (/s$/.test(nm) ? '' : 's');
            var gets = function (a) { return a.slice(0, 5).map(function (y) { return num(y.to) + ' gets ' + (_gets(y.r) || 'nothing'); }).join('; ') + (a.length > 5 ? '; and ' + (a.length - 5) + ' more' : ''); };
            if (more) doubt('rows ' + nm, C.length + ' ' + many + ' in the string, ' + g.Y.length + ' in the table: ' + gets(got) + '. Add the depth of each one to the table to be sure.', gets(got.slice(0, 2)));
            if (cross.length) doubt('cross ' + nm, 'For the ' + many + ' the depths or lengths and the order of the lines point to different rows. The depths and lengths are used: ' + gets(cross) + '.', 'the ' + many + ' go to the rows shown');
            split.forEach(function (q) { var y = q[0]; doubt('split ' + y.r.n, 'On line ' + line(y) + ' the top (' + F.depth(y.r.top_ft) + ') is that of ' + num(q[1]) + ' and the bottom (' + F.depth(y.r.bot_ft) + ') that of ' + num(q[2]) + '. The top is used: ' + gets([y]) + '.', 'line ' + line(y) + ' is for ' + num(y.to)); });
            other.forEach(function (y) { doubt('other ' + y.r.n, 'Line ' + line(y) + ' says ' + y.r.name + ' at ' + F.depth(_fin(y.r.top_ft) ? y.r.top_ft : y.r.bot_ft) + '. There stands ' + num(y.to) + ', called ' + y.to.name + (C.length ? '; ' + num(C[0]) + ' (' + C[0].name + ') stands at ' + F.depth(D[at(C[0])].top) : '') + '. ' + _cap1(gets([y])) + '.', 'line ' + line(y) + ' is for ' + num(y.to) + ' (' + String(y.to.name).slice(0, 24) + ')'); });
            astray.forEach(function (y) { var d = D[at(y.to)], v = _fin(y.r.top_ft) ? y.r.top_ft : y.r.bot_ft; doubt('astray ' + y.r.n, 'Line ' + line(y) + ' gives ' + F.depth(v) + ' for ' + y.r.name + ', and ' + num(y.to) + ' (' + y.to.name + ') stands at ' + F.depth(_fin(y.r.top_ft) || loose ? d.top : d.bot) + ': ' + gets([y]) + '.', 'line ' + line(y) + ' is for ' + num(y.to)); });
        });
        var some = rows.some(function (y) { return !y.skip && !!(y.r.maker || y.r.partNo || y.r.serial); });
        rows.forEach(function (y) {
            if (y.skip || !y.to) return;
            if (!(y.r.maker || y.r.partNo || y.r.serial)) { if (!some) y.why.push('This line has no maker, part number or serial number.'); return; }      // a blank, - or n/a between lines with numbers: the line takes its row and nothing is stored for it
            var old = FILL.filter(function (k) { return y.r[k[0]] && y.to[k[0]] && String(y.r[k[0]]).slice(0, 80) !== y.to[k[0]]; }).map(function (k) { return { maker: 'maker', partNo: 'part number', serial: 'serial number' }[k[0]] + ' ' + y.to[k[0]] + ' is replaced by ' + String(y.r[k[0]]).slice(0, 80); });
            if (old.length) doubt('old ' + y.to.id, 'Row ' + (at(y.to) + 1) + ' (' + y.to.name + ') has numbers already: ' + old.join('; ') + '.', num(y.to) + ' gets the new numbers');
        });
    }
    // Replace: what the paste does not carry stays with the row it belongs to. A pasted row is the old row of the same name, kind and length, else of
    // the same name and kind, else of the same kind and length — never of the same kind alone: a note or a rating of another tool would be false
    var OWN = { id: 1, kind: 1, name: 1, len_ft: 1, lenNom: 1, count: 1, jt_ft: 1, lens_ft: 1, grp: 1 }, COL_OF = { od_in: 'od', id_in: 'id', wt_ppf: 'wt', grade: 'grade', conn: 'conn', maker: 'maker', partNo: 'partNo', serial: 'serial' };
    var SAYS = [['note', 'note'], ['barrier', 'barrier mark'], ['rating_psi', 'rating'], ['label', 'label'], ['topEnd', 'top end'], ['botEnd', 'bottom end'], ['serial', 'serial number']];
    function _low(x) { return String(x || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
    function _matchOld(X, a) {
        var used = {}, near = 0.0051 * (a.fmt.metric() ? 1 / 0.3048 : 1), full = function (y, r) { return Math.abs(y.r.row.len_ft - r.len_ft) <= near; }, name = function (y, r) { return _low(y.r.name) === _low(r.name); };
        [function (y, r) { return name(y, r) && full(y, r); }, name, full].forEach(function (same) {
            X.rows.forEach(function (y) {
                if (y.skip || !y.r.row || y.old) return;
                X.t.s.rows.some(function (r) {
                    if (used[r.id] || r.kind !== y.r.row.kind || !same(y, r)) return false;
                    used[r.id] = 1; y.old = r; y.len0 = full(y, r);
                    return true;
                });
            });
        });
        return X.t.s.rows.filter(function (r) { return !used[r.id]; });
    }
    function _carry(r, y, have) {      // r: the pasted row (changed in place) · y.old: the row it stands for
        var q = y.old, sameOd = !_fin(r.od_in) || !_fin(q.od_in) || Math.abs(r.od_in - q.od_in) <= 0.002, sameWt = !_fin(r.wt_ppf) || !_fin(q.wt_ppf) || Math.abs(r.wt_ppf - q.wt_ppf) <= 1e-6 * q.wt_ppf;
        Object.keys(q).forEach(function (k) {
            if (OWN[k]) return;
            if (_fin(q[k]) && _fin(r[k]) && Math.abs(q[k] - r[k]) <= (k === 'od_in' || k === 'id_in' ? 0.002 : 1e-6 * Math.abs(q[k]))) { r[k] = q[k]; return; }        // the text of a number is shorter than the number
            if (k === 'opts' && r.opts) { var sz = r.opts.size_in; r.opts = Object.assign({}, r.opts, q.opts); if (sz != null) r.opts.size_in = sz; return; }
            if (r[k] != null && r[k] !== '') return;
            if (COL_OF[k] && have[COL_OF[k]]) return;                                                                 // the column is there and blank: cleared on purpose
            if ((k === 'id_in' || k === 'wt_ppf' || k === 'od_in') && !(sameOd && sameWt)) return;                       // the bore or weight of another pipe
            r[k] = JSON.parse(JSON.stringify(q[k]));
        });
        if (!q.opts && r.opts) { r.opts = r.opts.size_in != null ? { size_in: r.opts.size_in } : undefined; if (!r.opts) delete r.opts; }      // the row there is keeps its drawing options, none too
        if (y.len0 && Math.abs(r.len_ft - q.len_ft) <= 1e-4) r.len_ft = q.len_ft;
        if (y.len0 && q.lenNom) r.lenNom = true;                                                                     // still an example length
        if (y.len0 && (r.count || (y.r.countEst ? y.r.count : null) || null) === (q.count || (q.lens_ft ? q.lens_ft.length : null))) {
            if (q.lens_ft) { r.lens_ft = q.lens_ft.slice(); delete r.len_ft; delete r.count; }
            if (_fin(q.jt_ft)) r.jt_ft = q.jt_ft; else delete r.jt_ft;
        } else if ((!have.count || y.r.countEst) && _fin(q.jt_ft)) r.jt_ft = q.jt_ft;
    }
    // the rows to insert: single joints of one pipe that follow each other become one run with measured joints
    function _toRows(X) {
        var out = [], cur = null, have = {};
        X.R.columns.forEach(function (c) { if (c.key) have[c.key] = 1; });
        X.rows.forEach(function (y) {
            if (y.skip || !y.r.row) return;
            var r = JSON.parse(JSON.stringify(y.r.row)), e = _entry(r.kind), pipe = !!(e && e.pipe);
            if (y.r.maker) r.maker = y.r.maker.slice(0, 80);
            if (pipe && _fin(r.count) && r.count > 1) r.jt_ft = r.len_ft / r.count;          // the pasted joint count stays the count, also one that was asked about and confirmed (review of 6.1, TYPED2-5)
            if (y.old) _carry(r, y, have);
            var single = !(y.old && y.len0) && !r.note && !r.barrier && !r.label && P.join && pipe && !(r.count > 1) && r.len_ft <= SINGLE_MAX && !r.serial && !r.partNo;
            var key = single ? JSON.stringify([r.kind, r.od_in, r.id_in, r.wt_ppf, r.grade, r.conn, r.maker]) : null;
            if (cur && key && cur.key === key) { cur.lens.push(r.len_ft); return; }
            cur = { key: key, lens: [r.len_ft], row: r, old: y.old || null }; out.push(cur);
        });
        return out.map(function (c) {
            if (c.lens.length > 1) { c.old = null; delete c.row.count; delete c.row.len_ft; c.row.lens_ft = c.lens; c.row.name = (_entry(c.row.kind) || {}).name || c.row.name; }
            return c;
        });
    }
    function _pipeOf(rows) {           // the pipe of a new or replaced string: the spec with the most length
        var best = null, sum = {}, jl = 0, jn = 0;
        rows.forEach(function (r) {
            if (!_isPipe(r.kind)) return;
            var L = r.lens_ft ? r.lens_ft.reduce(function (x, y) { return x + y; }, 0) : r.len_ft, k = [r.kind, r.od_in, r.wt_ppf, r.grade].join('|');
            if (!sum[k]) sum[k] = { r: r, L: 0 };
            sum[k].L += L;
            if (!best || sum[k].L > best.L) best = sum[k];
        });
        if (!best) return null;
        var p = { kind: best.r.kind, od_in: best.r.od_in || null, id_in: best.r.id_in || null, wt_ppf: best.r.wt_ppf || null, grade: best.r.grade || '', conn: best.r.conn || '' };
        // the joint length: the average of the measured single joints of that pipe, else of its runs with a joint count; never of a run alone
        [function (r) { return r.lens_ft; }, function (r) { return !r.lens_ft && !r.count && r.len_ft <= SINGLE_MAX ? [r.len_ft] : null; }, function (r) { return r === best.r && _fin(r.jt_ft) && r.jt_ft <= SINGLE_MAX ? { L: r.jt_ft, n: 1 } : null; }, function (r) { return r.count > 1 && r.len_ft / r.count <= SINGLE_MAX ? { L: r.len_ft, n: r.count } : null; }].forEach(function (of) {
            if (jn) return;
            rows.forEach(function (r) { var q; if (!_isPipe(r.kind) || [r.kind, r.od_in, r.wt_ppf, r.grade].join('|') !== [best.r.kind, best.r.od_in, best.r.wt_ppf, best.r.grade].join('|') || !(q = of(r))) return; if (Array.isArray(q)) q.forEach(function (x) { if (x <= SINGLE_MAX) { jl += x; jn++; } }); else { jl += q.L; jn += q.n; } });
        });
        if (jn) p.jt_ft = jl / jn;
        return p;
    }
    // what an insert cannot give a row: its group, and the lines that ended on it
    function _backOn(M, X, made, o, said, notes) {
        var S = _S(), sid = X.t.s.id, now = {}, grp = _bag(), off = [], at = {}, r;
        // runs of the same pipe that meet have become one, so a row is found by its depth, not by its number
        var rows = _str(M, sid).rows, D = S.depths(M, null).byString[sid].rows, d = D.length ? D[0].top : 0, j = 0;
        made.forEach(function (c) {
            var L = c.row.lens_ft ? c.row.lens_ft.reduce(function (x, y) { return x + y; }, 0) : c.row.len_ft, mid = d + L / 2;
            d += L;
            while (j < D.length - 1 && D[j].bot < mid) j++;
            if (!c.old || !rows[j] || rows[j].kind !== c.row.kind) return;
            now[c.old.id] = rows[j].id;
            if (c.old.grp && Math.abs(rows[j].len_ft - L) <= 1e-6) (grp[c.old.grp] = grp[c.old.grp] || []).push(rows[j].id);
        });
        Object.keys(grp).forEach(function (g) { r = S.op.group(M, sid, grp[g], g); if (r.ok) M = r.M; });
        X.t.M.lines.forEach(function (l, i) {
            at[l.id] = i;
            if (l.sid !== sid) return;
            r = now[l.toRow] ? S.op.addLine(M, Object.assign({}, l, { toRow: now[l.toRow] })) : { ok: false };
            if (r.ok) { M = r.M; at[r.sel[0]] = i; } else off.push(l.name || 'a line');
        });
        M.lines.sort(function (p, q) { return at[p.id] - at[q.id]; });                                // M is ours here: the lines keep their order
        if (off.length) {
            var t = (off.length === 1 ? 'A line goes with the row it ended on: ' : _plural(o.fmt, off.length, 'line', 'lines') + ' go with the rows they ended on: ') + off.slice(0, 6).join(', ') + (off.length > 6 ? ' and others' : '') + '.';
            said.push(t); notes.push({ code: 'LINE_REMOVED', text: t });
        }
        return M;
    }
    function _lost(gone, F) {          // rows that are not in the paste and hold something a tally does not show
        var list = gone.map(function (r) { var w = SAYS.filter(function (q) { return r[q[0]] != null && r[q[0]] !== ''; }).map(function (q) { return q[1]; }); return w.length ? r.name + ' (' + w.join(', ') + ')' : ''; }).filter(Boolean);
        return list.length ? ['Not in the pasted rows, so this goes: ' + list.slice(0, 8).join('; ') + (list.length > 8 ? '; and ' + F.fmt(list.length - 8, 0, 0) + ' more' : '') + '.'] : [];
    }
    function _build(X, a) {
        var S = _S(), F = a.fmt, o = { fmt: F }, M = X.t.M || S.blank(), s = X.t.s, r, sid, rows, notes = [];
        if (X.mode === 'fill') {
            var n = 0; r = null;
            for (var i = 0; i < X.rows.length; i++) {
                var y = X.rows[i], patch = {};
                if (y.skip || !y.to) continue;
                ['maker', 'partNo', 'serial'].forEach(function (k) { if (y.r[k] && y.r[k] !== (y.to[k] || '')) patch[k] = String(y.r[k]).slice(0, 80); });
                if (!Object.keys(patch).length) continue;
                r = S.op.updateRow(M, s.id, y.to.id, patch, o);
                if (!r.ok) return r;
                M = r.M; n++;
            }
            if (!n) return { ok: false, error: { code: 'NO_ROW', text: 'Nothing new to fill in: the rows have these numbers already.' } };
            return { ok: true, M: M, sel: [], notes: [], label: 'Fill in numbers on ' + _plural(F, n, 'row', 'rows') + ' of ' + s.name };
        }
        var gone = X.mode === 'replace' && s.rows.length ? _matchOld(X, a) : [], made = _toRows(X), said = [];
        rows = made.map(function (c) { return c.row; });
        if (!rows.length) return { ok: false, error: { code: 'NO_ROW', text: 'Every line is left out: there is nothing to add.' } };
        var pipe = _pipeOf(rows), at = 0, mode = 'push';
        if (X.mode === 'new') {
            r = S.op.addString(M, { role: 'tubing', kind: pipe && /^(dp|drillpipe|dc|ct)/.test(pipe.kind) ? 'work' : 'tubing', pipe: pipe || undefined, top_ft: X.start }, o);
            if (!r.ok) return r;
            M = r.M; sid = r.sel[0];
        } else if (X.mode === 'newcas') {
            var lin = X.lin, sp = { role: 'casing', kind: lin ? 'liner' : 'production', pipe: pipe || undefined, top_ft: X.start };
            if (pipe && _fin(pipe.od_in)) sp.name = F.sizeName(pipe.od_in) + (lin ? ' liner' : ' casing');
            r = S.op.addString(M, sp, o);
            if (!r.ok) return r;
            M = r.M; sid = r.sel[0];
        } else {
            sid = s.id;
            if (X.mode === 'replace' && s.rows.length) {
                r = S.op.deleteRows(M, sid, s.rows.map(function (q) { return q.id; }), { fmt: F, mode: 'push' });
                if (!r.ok) return r;
                M = r.M;
            }
            if (X.mode === 'replace' && pipe) { r = S.op.updateString(M, sid, { pipe: pipe }, o); if (!r.ok) return r; M = r.M; }
            if (X.mode === 'below') { at = X.t.i + 1; mode = _mode(M); }
        }
        r = S.op.insertAssembly(M, sid, at, rows, '', { fmt: F, mode: mode });
        if (!r.ok) return r;
        // a string filled from nothing: that its bottom "moved" is not news (the read-out said where it ends)
        notes = notes.concat(r.notes.filter(function (q) { return X.mode === 'below' || q.code !== 'PUSHED'; })); M = r.M;
        var tag = _str(M, sid).rows.filter(function (q) { return r.sel.indexOf(q.id) !== -1; }).map(function (q) { return q.grp; }).filter(Boolean)[0], sel = r.sel;
        if (tag) { var u = S.op.ungroup(M, sid, tag); if (u.ok) M = u.M; }
        if (X.mode === 'replace' && s.rows.length) { M = _backOn(M, X, made, o, said, notes); said = _lost(gone, F).concat(said); }
        return { ok: true, M: M, sel: X.mode === 'below' ? sel : [sid], notes: notes, sid: sid, n: rows.length, said: said,
                 label: X.mode === 'below' ? 'Paste ' + _plural(F, rows.length, 'row', 'rows') + ' into ' + _str(M, sid).name : (X.mode === 'new' || X.mode === 'newcas' ? 'New string from a pasted tally (' : 'Replace the rows of ' + _str(M, sid).name + ' by a pasted tally (') + _plural(F, rows.length, 'row', 'rows') + ')' };
    }
    function kinds(cand) {
        var L = _L(), out = [['', 'Pick what it is\u2026']];
        if (cand && cand.length) out.push({ group: 'Closest', items: cand.slice(0, 8).filter(_entry).map(function (k) { return [k, _entry(k).name]; }) });
        L.CATS.forEach(function (c) {
            var items = Object.keys(L.ENTRIES).map(function (k) { return L.ENTRIES[k]; }).filter(function (e) { return e.cat === c.key && (e.roles || []).length; }).map(function (e) { return [e.key, e.name]; });
            if (items.length) out.push({ group: c.name, items: items });
        });
        return out;
    }
    function verdict(kind, text) { return '<div class="wsb-v wsb-v-' + kind + '">' + esc((kind === 'bad' ? '\u2717 ' : (kind === 'warn' ? '\u26a0 ' : (kind === 'ok' ? '\u2713 ' : ''))) + text) + '</div>'; }
    function _sureKey(X) { return [X.mode, X.t.s ? X.t.s.id : '', X.doubts.map(function (d) { return d.text; }).join('|'), P.text].join('|'); }
    // the words on the button that confirms what was taken for granted
    function sureText(D) { var t = D.slice(0, 3).map(function (d) { return d.say; }).join('; ') + (D.length > 3 ? '; and ' + (D.length - 3) + ' more, listed above' : ''); return t.charAt(0).toUpperCase() + t.slice(1) + ': correct'; }
    // how a pasted table was read, for the four readers: one line per column with its heading, its meaning, its unit, where the unit came from, and the first and
    // last value; the meaning and the unit can be changed here (rule R-CLOSED, plan section 17.9). o = {pre, keys, units: function (means) → [[v, text]]}
    var FROM_SAY = { yours: 'chosen here', heading: 'the heading', 'units row': 'the row of units', title: 'the lines above', 'unit column': 'the unit column', cells: 'the cells', assumed: 'not given: assumed' };
    function reading(rd, o) {
        if (!rd || !rd.length) return '';
        return '<div class="wsb-tw" data-no-stack style="margin-top:8px;overflow:auto"><table class="dtable wsb-grid wsb-rd"><caption class="wsb-cap" style="text-align:left">How each column was read</caption><thead><tr><th>Heading</th><th>Read as</th><th>Unit</th><th>Unit from</th><th>First value</th><th>Last value</th></tr></thead><tbody>' + rd.map(function (c) {
            var nm = c.src || 'Column ' + c.n, un = o.units(c.means), means = c.means || '', keys = o.keys;
            if (means && !keys.some(function (k) { return k[0] === means; })) keys = keys.concat([[means, means]]);
            return '<tr' + (means ? '' : ' style="opacity:.7"') + '><td>' + esc(nm) + '</td><td>' + pick(o.pre + '.col.' + c.n, means, keys, { aria: 'What the column ' + nm + ' holds' }) + (means && c.how === 'cells' ? '<br><span class="wsb-v-warn">from the cells</span>' : '') + '</td><td>' + (un ? pick(o.pre + '.cu.' + c.n, c.unit || '', (c.unit && un.some(function (u) { return u[0] === c.unit; }) ? [] : [[c.unit || '', c.unit || DASH]]).concat(un), { aria: 'Unit of the column ' + nm }) : '') + '</td><td>' + (un ? (c.from === 'assumed' ? '<span class="wsb-v-warn">' + FROM_SAY.assumed + '</span>' : esc(FROM_SAY[c.from] || DASH)) : '') + '</td><td>' + esc(c.first || DASH) + '</td><td>' + esc(c.last || DASH) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    // a change in that table → the choices kept for the reader
    function readPick(cols, k, v) {
        var m = /^[a-z]+\.(col|cu)\.(\d+)$/.exec(k), c; if (!m) return false;
        c = cols[m[2]] = cols[m[2]] || {}; if (m[1] === 'col') { c.key = v; delete c.unit; } else c.unit = v;
        return true;
    }
    var KEYS = [['', 'Not used'], ['name', 'Item'], ['len', 'Length'], ['lenj', 'Length of one joint'], ['count', 'Joints'], ['top', 'Top depth'], ['bot', 'Bottom depth'], ['range', 'Top and bottom'], ['cum', 'Running total of the lengths'], ['od', 'OD'], ['odmax', 'Largest OD'], ['id', 'ID'], ['sealBore', 'Seal bore'], ['wt', 'Weight per length'], ['grade', 'Grade'], ['conn', 'Connection'], ['no', 'Line number'], ['unit', 'Unit'], ['serial', 'Serial number'], ['partNo', 'Part number'], ['maker', 'Maker'], ['note', 'Note'], ['string', 'String']];
    var LEN_U = [['m', 'Metres'], ['ft', 'Feet'], ['in', 'Inches'], ['mm', 'Millimetres']];
    function unitsOf(k) { return /^(?:len|lenj|top|bot|range|cum)$/.test(k || '') ? LEN_U : (/^(?:od|odmax|id|sealBore)$/.test(k || '') ? [['in', 'Inches'], ['mm', 'Millimetres']] : (k === 'wt' ? [['lb/ft', 'Pounds per foot'], ['kg/m', 'Kilograms per metre']] : null)); }
    function _pasteHtml(a) {
        P.api = a;
        var F = a.fmt, ui = a.ui, X = _paste(), s = X.t.s, h, modes;
        modes = s ? [['replace', s.rows.length ? 'Replace the rows of ' + s.name : 'Fill ' + s.name], ['below', X.t.i >= 0 && s.rows[X.t.i] ? 'Insert below row ' + (X.t.i + 1) + ' (' + s.rows[X.t.i].name + ')' : 'Insert at the end of ' + s.name], ['fill', 'Fill in maker, part and serial numbers']] : [];
        if (s && !s.rows.length) modes = modes.slice(0, 1);
        modes.unshift(['new', 'New tubing string'], ['newcas', 'New casing string']);
        if (X.pg || X.can) modes.unshift(['prog', 'One string per line']);      // a table that looks like a casing programme can still be the rows of one string
        h = '<div class="wsb-p3"><p class="wsb-hint" style="margin-top:0">Copy the rows from a spreadsheet or a document, with their heading row, and paste them here. Each row needs a name and a length (or a top and a bottom). A casing programme with one string per line is read here too. Nothing changes until you press the button at the end.</p>' +
            area('p.text', P.text, { rows: 7, aria: 'The tally as text', ph: F.metric() ? SAMPLE_M : SAMPLE_FT }) +
            '<div class="wsb-bar" style="margin-top:8px">' + ui.btn('Paste from the clipboard', 'clip') + ui.btn('Clear', 'ptclear', { disabled: !P.text }) + '</div>' +
            '<div class="wsb-fg">' + lab('What to do with it', pick('p.mode', X.mode, modes, { aria: 'What to do with the pasted rows' }), { cls: 'wsb-w2' }) +
            lab('Decimal mark', pick('p.dc', P.dc, [['auto', 'Automatic'], ['point', 'Point: 9.45'], ['comma', 'Comma: 9,45']], { aria: 'Decimal mark of the pasted numbers' })) +
            lab('Numbers without a unit', pick('p.unit', P.unit, [['', 'Ask me (' + (F.metric() ? 'metres' : 'feet') + ')'], ['m', 'Metres, millimetres'], ['ft', 'Feet, inches']], { aria: 'Unit of numbers without one' })) +
            (X.pg ? '' : lab('First line', pick('p.order', P.order, [['', 'Automatic'], ['asis', 'Is the top of the string'], ['turn', 'Is the bottom of the string']], { aria: 'Which end of the string the first line is' }))) +
            (X.askTop ? lab('Top of the liner (' + F.lab('length', 'ft') + ')', cell('p.top', _fin(P.top) ? short(F, P.top, 'length') : '', { num: true, aria: 'Depth of the liner top', ph: F.metric() ? '2500' : '8200', err: FP.err['p.top'] })) : '') + '</div>';
        if (X.pg) {
            var psure = !X.doubts.length || P.okay === _sureKey(X);
            return h + progHtml(X.pg, F, 'p', psure) + '<div class="wsb-foot wsb-foot-s">' + ui.btn(!psure && X.res && !X.err ? progSure(X.doubts) : (X.pg.R.rows.length === 1 ? 'Make the string' : 'Make the strings'), 'ptgo', { pri: true, disabled: !X.res || !!X.err }) + '<span class="wsb-sub">One undo step.</span></div></div>';
        }
        if (X.mode !== 'fill') h += '<div class="wsb-bar" style="margin-top:6px">' + tick('p.join', P.join, 'Single joints of the same pipe become one run with measured joints') + '</div>';
        if (!X.R) return h + '</div>';
        if (!X.R.rows.length) return h + verdict('bad', X.err) + (X.can ? verdict('note', 'To read every line as a string of its own choose "One string per line" above.') : '') + (X.nolen ? '' : reading(X.R.reading, { pre: 'p', keys: KEYS, units: unitsOf })) + '</div>';
        var R = X.R, cols = R.columns.filter(function (c) { return c.key && c.key !== 'skip'; });
        h += '<div class="wsb-cap">' + esc('Columns read: ' + cols.filter(function (c) { return !(X.nolen && c.key === 'len'); }).map(function (c) { return (c.src || { name: 'Item', len: 'Length', od: 'OD', id: 'ID', no: 'No', count: 'Joints' }[c.key] || c.key); }).join(', ') + '. ' +
            (R.dcHow === 'setting' ? '' : 'Numbers read with a decimal ' + (R.decimalComma ? 'comma' : 'point') + '. ')) + '</div>';
        h += X.mode === 'fill' ? '' : reading(R.reading, { pre: 'p', keys: KEYS, units: unitsOf });
        var sure = !X.doubts.length || P.okay === _sureKey(X), dt = X.doubts.map(function (d) { return d.text; });
        X.notes.forEach(function (n) { if (dt.indexOf(n) === -1) h += verdict('note', n); });
        if (X.ask.length) {
            h += '<div class="wsb-ask"><div class="wsb-h" style="margin:8px 0 4px">Say what these are</div><div class="wsb-fg">' + X.ask.slice(0, 40).map(function (q) {
                return lab(q.name + (q.n > 1 ? ' (' + F.fmt(q.n, 0, 0) + ' lines)' : ''), pick('p.kind.' + q.stem, '', kinds(q.cand), { aria: 'Kind of ' + q.name }), { cls: 'wsb-w2' });
            }).join('') + '</div>' + tick('p.keep', P.keep, 'Remember these names on this device') + '</div>';
        }
        // the read-out
        var d = X.start, chk = {};
        R.check.forEach(function (c) { chk[c.row] = Math.abs(c.diff_ft) > Math.abs((chk[c.row] || { diff_ft: 0 }).diff_ft) ? c : chk[c.row] || c; });
        var lu = F.lab('length', 'ft'), fill = X.mode === 'fill';
        h += '<div class="wsb-tw" data-no-stack style="max-height:46vh;overflow:auto;margin-top:8px"><table class="dtable wsb-grid"><thead><tr><th>Line</th><th>Name</th><th>Read as</th>' +
            (fill ? '<th>Goes to</th><th>Maker</th><th>Part no.</th><th>Serial no.</th>' : '<th class="wsb-n">OD (' + esc(F.lab('lengthSmall', 'in')) + ')</th><th class="wsb-n">ID (' + esc(F.lab('lengthSmall', 'in')) + ')</th><th>Joints</th><th class="wsb-n">Length (' + esc(lu) + ')</th><th class="wsb-n">Top (' + esc(lu) + ')</th><th class="wsb-n">Pasted less computed (' + esc(lu) + ')</th>') + '<th>Leave out</th></tr></thead><tbody>';
        X.rows.forEach(function (y) {
            var r = y.r, e = r.kind ? _entry(r.kind) : null, top = d, c = chk[r.n], st = _stem(r.name), kd;
            if (!y.skip && _fin(r.len_ft)) d += r.len_ft;
            if (P.open === st && r.name) kd = pick('p.kind.' + st, r.kind || '', kinds(r.candidates), { aria: 'Kind of ' + r.name });
            else kd = e ? '<button type="button" class="wsb-exp" style="margin:0" data-act="ptkind" data-v="' + esc(st) + '" aria-label="' + esc(e.name) + ': change what ' + esc(r.name) + ' is read as">' + esc(e.name) + '</button>' : (fill ? '' : '<span class="wsb-v-bad">not known</span>');
            h += '<tr' + (y.skip ? ' style="opacity:.5"' : '') + '><td>' + (r.n + X.off) + '</td><td class="wsb-tn">' + esc(r.name || DASH) + '</td><td>' + kd + '</td>' +
                (fill ? '<td>' + esc(y.to ? 'Row ' + (X.t.s.rows.indexOf(y.to) + 1) + ' ' + y.to.name : DASH) + '</td><td>' + esc(r.maker) + '</td><td>' + esc(r.partNo) + '</td><td>' + esc(r.serial) + '</td>'
                    : '<td class="wsb-n">' + esc(_dia(F, r.od_in) || DASH) + '</td><td class="wsb-n">' + esc(_dia(F, r.id_in) || DASH) + '</td><td>' + (_fin(r.count) ? F.fmt(r.count, 0, 0) : '') + '</td><td class="wsb-n">' + esc(_dep(F, r.len_ft)) + '</td><td class="wsb-n">' + esc(y.skip ? DASH : _dep(F, top)) + '</td><td class="wsb-n">' + (c && !y.skip ? '<span class="wsb-v-warn">' + esc((c.diff_ft > 0 ? '+' : '\u2212') + _dep(F, Math.abs(c.diff_ft))) + '</span>' : '') + '</td>') +
                '<td><input type="checkbox" data-k="p.skip.' + r.n + '"' + (y.skip ? ' checked' : '') + ' aria-label="Leave out line ' + (r.n + X.off) + '"></td></tr>' +
                (y.why.length ? '<tr class="wsb-why"><td colspan="10">' + esc(y.why.join(' ')) + '</td></tr>' : '');
        });
        h += '</tbody></table></div>';
        if (X.open) h += verdict('bad', _plural(F, X.open, 'line needs', 'lines need') + ' attention: say what it is, correct the text above, or leave it out.');
        else if (X.err) h += verdict('bad', X.err);
        else if (fill) X.doubts.forEach(function (d) { h += verdict(sure ? 'note' : 'warn', d.text); });
        else {
            var D = _S().depths(X.res.M, null).byString[X.res.sid], b0 = s && X.mode !== 'new' && X.mode !== 'newcas' ? _S().depths(X.t.M, null).byString[s.id].bot : null;
            if (X.far) h += verdict('warn', 'The pasted depths do not fit the lengths. Look at the column Pasted less computed before you go on: the rows may be in another order, or lengths may be missing.');
            X.doubts.forEach(function (d) { h += verdict(sure ? 'note' : 'warn', d.text); });
            h += verdict(X.far || !sure ? 'note' : 'ok', _plural(F, X.res.n, 'row', 'rows') + ' ready. The string will end at ' + F.depth(D.bot) + (sure ? '' : ', when the reading above is right') + (_fin(b0) && s.rows.length ? ' (now ' + F.depth(b0) + ')' : '') + '.');
            (X.res.said || []).forEach(function (t) { h += verdict('warn', t); });
            if (X.wrong) h += verdict('warn', 'These rows are ' + X.wrong + ' and ' + s.name + ' is a ' + (s.role === 'casing' ? 'casing' : 'tubing') + ' string. ' + (X.mode === 'replace' ? 'Replacing takes ' + s.name + ' out of the well.' : 'They become a part of ' + s.name + '.') + (X.mix === 'tubing' ? ' Choose "New tubing string" to hang them inside it.' : ' Choose "New casing string" to add them as a string of their own.'));
            if (X.size) h += verdict('warn', 'The pasted pipe is ' + F.sizeName(X.od) + ' and ' + s.name + ' is ' + F.sizeName(X.was) + '. Replacing takes the ' + F.sizeName(X.was) + ' pipe out of the well. Choose "New ' + (s.role === 'casing' ? 'casing' : 'tubing') + ' string" to keep both.');
            if (X.mode === 'newcas') { var twin = X.t.M ? X.t.M.strings.filter(function (q) { return q.role === 'casing' && q.rows.length && _fin(X.od) && _fin(_strOd(q)) && Math.abs(_strOd(q) - X.od) <= 0.01; })[0] : null; if (twin) h += verdict('warn', twin.name + ' is in the well already with this size. To replace its rows, close this window, open its tab in the tally and paste again.'); }
            if (!X.wrong && (X.mode === 'new' || X.mode === 'newcas') && s) h += verdict('note', 'A new string is made; ' + s.name + ' stays as it is.');
            if (X.mode === 'replace' && X.rows.some(function (y) { return y.old; })) h += verdict('note', 'Rows that match a row there is now keep its notes, ratings, barrier marks, end connections, group and lines.');
        }
        return h + '<div class="wsb-foot wsb-foot-s">' + ui.btn(!sure && X.res && !X.open && !X.err ? sureText(X.doubts) : (X.wrong || X.size) && P.sure && P.sure === _sureKey(X) ? (X.mode === 'replace' ? 'Press again to replace ' + s.name : 'Press again to insert them into ' + s.name) : X.mode === 'new' || X.mode === 'newcas' ? 'Make the string' : (X.mode === 'replace' ? (s.rows.length ? 'Replace the rows' : 'Add the rows') : (X.mode === 'below' ? 'Insert the rows' : 'Fill in the numbers')), 'ptgo', { pri: true, disabled: !!(X.open || X.err) }) +
            '<span class="wsb-sub">One undo step.</span></div></div>';
    }
    var FP = Fields({
        typing: function (k, v, el, a) { if (k === 'p.text') { P.text = v; P.skip = _bag(); P.cols = {}; P.tally = false; _pastePaint(a); } },
        commit: function (k, v, el) {
            P.sure = ''; P.okay = '';
            if (k === 'p.text') P.text = v;
            else if (readPick(P.cols, k, v)) return null;
            else if (k === 'p.top') { var tv = String(v).trim() === '' ? null : qty(P.api.fmt, v, 'length'); if (String(v).trim() !== '' && !(tv >= 0)) return 'Enter the depth of the liner top, for example ' + unitHint(P.api.fmt, 'length') + '.'; P.top = tv; }
            else if (k === 'p.mode') { if ((v === 'prog') !== P.prog) { P.tally = v !== 'prog'; P.cols = {}; P.order = ''; } P.mode = v === 'prog' ? '' : v; } else if (k === 'p.dc') P.dc = v; else if (k === 'p.unit') P.unit = v; else if (k === 'p.order') P.order = v;
            else if (k === 'p.join') P.join = !!el.checked; else if (k === 'p.keep') P.keep = !!el.checked;
            else if (k.indexOf('p.skip.') === 0) P.skip[k.slice(7)] = !!el.checked;
            else if (k.indexOf('p.kind.') === 0) { if (v) P.alias[k.slice(7)] = v; P.open = ''; }
            return null;
        },
        repaint: function (a) { _pastePaint(a); }
    });
    function _pastePaint(a) { if (P.root) morph(P.root, _pasteHtml(a)); }
    function _remember(X) {            // names picked here go to the device library, never one that only differs by a number
        var L = _L(), A = L && L.userLib && L.userLib.alias, bad = 0;
        if (!P.keep || !A || typeof A.set !== 'function') return 0;
        X.rows.forEach(function (y) {
            var n = y.r.name, st = _stem(n || '');
            if (!n || y.skip || !P.alias[st] || /#/.test(st)) return;
            var r = A.set(n, P.alias[st]);
            if (r && r.ok === false) bad++;
        });
        return bad;
    }
    function _pasteAct(name, el, a) {
        if (name === 'ptclear') { P.text = ''; P.top = null; P.order = ''; P.skip = _bag(); P.cols = {}; P.tally = false; P.alias = _bag(); P.open = ''; DIRTY = null; _pastePaint(a); return true; }
        if (name === 'ptkind') { P.open = _attr(el, 'data-v'); _pastePaint(a); _focus(P.root, 'p.kind.' + P.open); return true; }
        if (name === 'clip') {
            readClip(function (t) { P.text = t; P.skip = _bag(); P.cols = {}; P.tally = false; DIRTY = null; _pastePaint(a); }, function () { a.flash('The browser does not let this page read the clipboard. Tap the box and paste there.', 'info'); _focus(P.root, 'p.text'); });
            return true;
        }
        if (name === 'ptgo') {
            var X = _paste();
            if (X.open || X.err || !X.res || !X.res.ok) { _pastePaint(a); return true; }
            if (X.doubts.length && P.okay !== _sureKey(X)) { P.okay = P.sure = _sureKey(X); _pastePaint(a); return true; }
            if ((X.wrong || X.size) && P.sure !== _sureKey(X)) { P.sure = _sureKey(X); _pastePaint(a); return true; }
            P.sure = ''; P.okay = '';
            var bad = _remember(X);
            if (a.commit(X.res, X.res.label)) {
                P.text = ''; P.top = null; P.order = ''; P.skip = _bag(); P.cols = {}; P.tally = false; P.alias = _bag(); P.open = '';
                a.close();
                a.setView(X.pg ? 'drawing' : 'tally'); top();
                if (bad) a.flash('The rows were added. The names could not be remembered on this device.', 'info');
            }
            return true;
        }
        return false;
    }

    // ── registration ───────────────────────────────────────────────────────────────────────────────────────
    var X0 = G.WTS_schem_ext = G.WTS_schem_ext || {};
    X0.tally = {
        key: 'tally', order: 10, slot: 'view:tally', title: 'Tally',
        html: _tallyHtml,
        bind: function (root, a) { css(); T.root = root; T.exp = {}; T.out = null; T.anchor = null; if (root && typeof root.addEventListener === 'function') root.addEventListener('scroll', _edges, true); P.text = ''; P.order = ''; P.skip = _bag(); P.cols = {}; P.tally = false; P.alias = _bag(); FL.reset(); FL.bind(root, a); _gripBind(root, a); },
        render: function (a, why) { if (why !== 'mount') { if (why === 'units') FL.reset(); if (why === 'model' || why === 'units') T.out = null; _paint(a); if (why !== 'zoom' && why !== 'units') _see(); } },
        act: _tallyAct,
        // the menu Columns of the bar, and "Select several" of its More
        columns: function (a) { return [{ label: 'Maker, part and serial numbers', checked: T.parts, stay: true, view: true, run: function () { T.parts = !T.parts; _paint(a); } }]; },
        many: function (a) { T.many = !T.many; _paint(a); },
        kit: { esc: esc, morph: morph, cell: cell, pick: pick, tick: tick, lab: lab, area: area, size: size, qty: qty, short: short, Fields: Fields, copy: copy, readClip: readClip, focus: _focus, reading: reading, readPick: readPick, sureText: sureText, prog: { read: progRead, html: progHtml, sure: progSure }, top: top, css: css, verdict: verdict, plural: _plural, tile: _tile },
        test: { tsv: _tsv, state: T, paste: P, pasteNow: function () { return P.api ? _paste() : null; } }
    };
    X0.tallypaste = {
        key: 'tallypaste', order: 20, slot: 'dialog', title: 'Paste a tally',
        html: function (a, arg) { P.api = a; if (arg && arg.mode) P.mode = arg.mode; if (arg && typeof arg.text === 'string') { P.text = arg.text; P.skip = _bag(); P.cols = {}; P.tally = false; } if (arg && arg !== P.arg) { P.arg = arg; if (!arg.mode) P.mode = ''; } return _pasteHtml(a); },
        bind: function (root, a) { css(); P.root = root; FP.reset(); FP.bind(root, a); },
        render: function (a, why) { if (why !== 'open') _pastePaint(a); },
        act: _pasteAct
    };
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_schem_ext || {}, fails = [];
    ['tally', 'tallypaste'].forEach(function (k) { if (!X[k] || typeof X[k].html !== 'function' || typeof X[k].act !== 'function') fails.push(k); });
    if (!X.tally || !X.tally.kit || X.tally.kit.esc('<a">') !== '&lt;a&quot;&gt;') fails.push('kit');
    if (fails.length && typeof console !== 'undefined') console.error('[schematic tally self-test] FAILED: ' + fails.join(', '));
})();
