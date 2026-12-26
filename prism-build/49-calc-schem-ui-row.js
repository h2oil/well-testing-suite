// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 page module — Well Schematic Builder: the row panel and the row menu (WTS_schem_ext.row / .rowmenu / .asmsave)
// docs/WELL-SCHEMATIC-PLAN.md section 9 and section 15 'P2' (release 6.0). Loads before 49-calc-schem.js, which hosts it: with this file
// present the shell does not register its own simple panel.
//
// PURPOSE
//   Edit what is selected: a row (name, length, sizes, fit in the casing, make-up, the entry's own fields, state, barrier, label and note,
//   lines passing it and their protectors, measured joints, group), several rows (order, group, barrier, keep as an assembly) or a line.
//   The row menu (copy, paste below, insert below…, move, keep, group, barrier, delete) opens from the button with the dots in the panel and is offered to the
//   context menu of the shell through rowmenu.items(api).
//
// RULES
//   - A field commits on Enter, Tab or leaving it, to the row it was drawn for (data-row), never to "whatever is selected now". A value
//     that cannot be used stays in the field, marked, with one plain reason under it; Esc puts back what is stored. One commit = one undo step.
//   - Untagged text cells (plan D2): converted only when edited; typed units and fractions are read (88.9 mm, 3-1/2, 350 bar, 10 jts).
//   - Bounds: OD above ID, a length of 0 or more, and an upper limit per field that catches a slip of units, not an engineering limit.
//   - Nothing is looked up from memory (plan D7): pipe sizes come from WTS_tubulars, grades are suggestions of WTS_wp_integrity.GRADES,
//     connections are suggested from what this schematic already uses. The fit verdict and its words are WTS_schem.fitAt's (screening).
//   - A repaint patches section by section: a section whose shape changed (the fit card, the lines) is replaced alone, so the field being
//     left with Tab, or a button pressed right after an edit, keeps its node. A message under a field waits for the end of a press inside
//     the panel, so nothing moves under the pointer.
//   - No storage, no timers, listeners on the module's own root only.
//
// PUBLIC (on the module objects)
//   row      html / bind / render / act (plan section 9, slot 'side')      row.actions(api, name) → bool   runs a row action by its name
//   rowmenu  slot 'menu:row'; items(api) → [{act, label, disabled, group}] and act(name, el, api), for a context menu of the shell
//   asmsave  slot 'dialog' ("Save as assembly")
//   row.clipboard() → the rows copied last (memory only)
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var MAX_FT = 60000, MAX_IN = 60, DASH = '\u2014';
    // the upper limit of each numeric field (canonical unit): a slip of units, not an engineering limit
    var LIMIT = { len_ft: MAX_FT, jt_ft: 200, wt_ppf: 2000, rating_psi: 100000, sealBore_in: MAX_IN, setMin_in: MAX_IN, setMax_in: MAX_IN, phasing: 360, size_in: MAX_IN };
    var HAVE = { name: 1, len_ft: 1, od_in: 1, id_in: 1, count: 1, state: 1 };      // fields with a place of their own in the panel
    var MORE = ['rating_psi', 'sealBore_in', 'topEnd', 'botEnd', 'grade', 'wt_ppf', 'pen', 'material', 'equip'];
    var IMP = { linearMass: 'lb/ft', length: 'ft', pressure: 'psi', lengthSmall: 'in' };
    var P0 = { open: { make: false, use: false, joints: false, lines: false }, clip: null, clipText: '', press: false, held: null, fresh: null, bad: [], sync: null, root: null, html: '', joints: {}, ask: null, nm: '' };

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _doc() { return (typeof document !== 'undefined' && document) ? document : null; }
    function _S() { return G.WTS_schem && G.WTS_schem.op ? G.WTS_schem : null; }
    function _lib() { return G.WTS_schem_ext && G.WTS_schem_ext.lib && G.WTS_schem_ext.lib.util ? G.WTS_schem_ext.lib : null; }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _pl(F, n, one, many) { return F.fmt(n, 0, 0) + ' ' + (n === 1 ? one : many); }
    function _str(M, sid) { var a = (M && M.strings) || []; for (var i = 0; i < a.length; i++) if (a[i].id === sid) return a[i]; return null; }
    function _entry(a, kind) { return a.lib ? a.lib.entry(kind) : null; }
    function _isPipe(a, kind) { var e = _entry(a, kind); return !!(e && e.pipe); }
    // what the panel shows: the row a control was drawn for (rowId), else the selection
    function _info(a, rowId) {
        var S = _S(), M = a.M(), sel = a.sel(), id = rowId || (sel.length ? sel[0] : null), f = (S && M && id) ? S.find(M, id) : null;
        if (!f) return null;
        if (f.type !== 'row') return { f: f, M: M };
        var s = _str(M, f.sid), d = S.depths(M, a.ctx()).byString[f.sid], ids = rowId ? [rowId] : s.rows.filter(function (r) { return sel.indexOf(r.id) !== -1; }).map(function (r) { return r.id; });
        return { f: f, M: M, s: s, d: d.rows, ids: ids.length ? ids : [f.obj.id] };
    }

    // ── markup ─────────────────────────────────────────────────────────────────────────────────────────────
    function _btn(label, act, o) {
        o = o || {};
        return '<button type="button" class="wsb-btn' + (o.cls ? ' ' + o.cls : '') + '" data-act="' + act + '"' + (o.v != null ? ' data-v="' + esc(o.v) + '"' : '') + (o.aria ? ' aria-label="' + esc(o.aria) + '" title="' + esc(o.aria) + '"' : '') +
            (o.pressed != null ? ' aria-pressed="' + o.pressed + '"' : '') + ' aria-disabled="' + !!o.off + '">' + label + '</button>';
    }
    // a text cell with a note line that keeps its place; list = suggestions (a datalist)
    function _cell(label, k, text, o) {
        o = o || {};
        return '<label class="wsb-f' + (o.cls ? ' ' + o.cls : '') + '"><span class="wsb-f-l">' + esc(label) + '</span><input type="text" class="wsb-in" data-k="' + esc(k) + '" data-no-decimal-comma autocomplete="off" spellcheck="false" autocapitalize="off" maxlength="' + (o.max || 80) + '"' +
            (o.list ? ' list="wsb_dl_' + esc(o.list) + '"' : '') + ' aria-label="' + esc(o.aria || label) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + ' value="' + esc(text) + '">' + (o.note === false ? '' : '<span class="wsb-f-n">' + esc(o.note || '') + '</span>') + '</label>';
    }
    function _select(label, k, opts, val, o) { var L = _lib(); return L ? L.util.select(label, k, opts, val, o) : ''; }
    function _more(k, title, body, count) { return '<details class="wsb-r-d" data-d="' + k + '"' + (P0.open[k] ? ' open' : '') + '><summary>' + esc(title) + '<small' + (count ? ' title="' + esc(count) + '"' : '') + '>' + esc(count || '') + '</small></summary><div class="wsb-r-db">' + body + '</div></details>'; }
    function _sec(k, body) { return '<div class="wsb-r-s" data-s="' + k + '">' + body + '</div>'; }
    function _unit(a, cat) { return cat ? ' (' + a.fmt.lab(cat, IMP[cat]) + ')' : ''; }

    function _headHtml(a, I) {
        var F = a.fmt, S = _S(), o = I.f.obj, e = _entry(a, o.kind), d = I.d[I.f.i], ctx = a.ctx(), n = I.s.rows.length, code = S.codes(I.M)[o.id] || '';
        var tvd = ctx && ctx.path && ctx.path.kind !== 'vertical' && _fin(d.tvdTop) ? 'TVD ' + F.depth(d.tvdTop) + ' to ' + F.depth(d.tvdBot) : '';
        return '<div class="wsb-r-top"><div class="wsb-rowh">Row ' + (I.f.i + 1) + ' of ' + esc(I.s.name) + ': ' + esc((e && e.name) || o.kind) + ' <span class="wsb-r-code">' + esc(code) + '</span></div><span class="wsb-r-nav">' +
            _btn('\u2191', 'rowprev', { aria: 'Select the row above', off: I.f.i === 0 }) + _btn('\u2193', 'rownext', { aria: 'Select the row below', off: I.f.i === n - 1 }) + _dots(o.id) + '</span></div>' +
            (tvd ? '<div class="wsb-rowd">' + esc(tvd) + '</div>' : '');
    }
    // the menu of the row: move, copy, group, barrier marks, delete; the same as a right press on the row
    function _dots(id) { return _btn('\u22ef', 'rowmenu', { aria: 'Menu for this row' }).replace('data-act', 'aria-haspopup="menu" data-id="' + esc(id) + '" data-act'); }
    function _tags(s, ids) { var t = []; s.rows.forEach(function (r) { if (r.grp && ids.indexOf(r.id) !== -1 && t.indexOf(r.grp) === -1) t.push(r.grp); }); return t; }

    function _ro(label, text, tip) { return '<div class="wsb-f wsb-r-ro"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><span class="wsb-f-l">' + esc(label) + '</span><output class="wsb-r-o" aria-label="' + esc(label) + '">' + esc(text) + '</output></div>'; }
    // top, length and bottom on one line. The top of a tool is the depth it is moved to: Enter or leaving the field moves it
    function _mainHtml(a, I) {
        var F = a.fmt, o = I.f.obj, pipe = _isPipe(a, o.kind), d = I.d[I.f.i], u = _unit(a, 'length');
        return '<div class="wsb-r-3">' + (pipe ? _ro('Top' + u, F.cellDepth(d.top), PIPE_TOP) : _cell('Top' + u, 'moveto', F.cellDepth(d.top), { max: 24, aria: 'Top depth' + u })) +
            _cell('Length' + u, 'len_ft', F.cellDepth(o.len_ft), { max: 24 }) + _ro('Bottom' + u, F.cellDepth(d.bot)) + '</div>' +
            // the line is always there: the first real length empties it without replacing a field or moving what stands below
            '<p class="wsb-r-n wsb-r-nom">' + (o.lenNom ? '\u2248 a placeholder: enter the real length' : (o.lens_ft ? 'Length: the sum of its measured joints' : '')) + '</p>' +
            (pipe ? '<div class="wsb-r-2">' + _cell('Joints', 'count', _fin(o.count) ? F.fmt(o.count, 0, 0) : '', { max: 12, ph: 'blank' }) + _cell('Joint length' + u, 'jt_ft', _ct(F, o.jt_ft, 'length'), { max: 24, ph: 'blank' }) + '</div>' : '');
    }
    var PIPE_TOP = 'A run of pipe fills the space between other rows, so it is not moved to a depth: change its length, or move the rows around it.';
    function _sizeHtml(a, I) {
        var F = a.fmt, o = I.f.obj, e = _entry(a, o.kind), h = '', L = _lib(), P = I.s.pipe || {};
        if (e && e.pipe && e.table && L) {
            var at = '', opts = L.util.sizeOptions(a, e.table);
            opts.forEach(function (g) { g.list.forEach(function (x) { var z = L.util.sizeOf(x[0], e.table); if (z && _fin(o.od_in) && Math.abs(z.od_in - o.od_in) <= 0.002 && _fin(o.wt_ppf) && Math.abs(z.wt_ppf - o.wt_ppf) <= 0.06 && _fin(o.id_in) && Math.abs(z.id_in - o.id_in) <= 0.002) at = x[0]; }); });
            h += _select('Size and weight', 'size', [['', _fin(o.od_in) ? 'Other: as entered below' : 'Not set']].concat(opts), at);
        }
        h += '<div class="wsb-r-2">' + _cell('OD' + _unit(a, 'lengthSmall'), 'od_in', _ct(F, o.od_in, 'lengthSmall'), { max: 24, aria: 'Outside diameter' + _unit(a, 'lengthSmall'), ph: 'blank' }) +
            _cell('ID' + _unit(a, 'lengthSmall'), 'id_in', _ct(F, o.id_in, 'lengthSmall'), { max: 24, aria: 'Inside diameter' + _unit(a, 'lengthSmall'), ph: 'blank' }) + '</div>';
        // a no-go nipple with its seal bore only: its bore is not known (release 6.1)
        if (o.kind === 'nogo' && _fin(o.sealBore_in) && !_fin(o.id_in) && _S().nogoText) h += '<p class="wsb-r-n">' + esc(_S().nogoText(o.sealBore_in, F)) + '</p>';
        if (e && e.pipe && !o.lens_ft) {
            var same = P.kind === o.kind && ['od_in', 'id_in', 'wt_ppf', 'jt_ft'].every(function (k) { return (P[k] == null && o[k] == null) || (_fin(P[k]) && _fin(o[k]) && Math.abs(P[k] - o[k]) <= 1e-9); }) && String(P.grade || '') === String(o.grade || '') && String(P.conn || '') === String(o.conn || '');
            h += '<div class="wsb-btns wsb-r-all">' + _btn(same ? 'This is the pipe of the string' : 'Use for the whole string', 'rowpipe', { off: same }) + '</div>';
        }
        return h;
    }
    // the fit card: WTS_schem.fitAt's verdict and words, with the OD | drift | ID to scale
    var VCOL = { passes: '--green', close: '--yellow', partial: '--yellow', tooWide: '--red', outsideRange: '--red', noSize: '--text2' };
    function _hostName(M, id) { var s = M.strings.filter(function (q) { return q.id === id; })[0]; return s ? s.name : 'the tubing'; }
    function _fitHtml(a, I) {
        var S = _S(), F = a.fmt, x = typeof S.fitAt === 'function' ? S.fitAt(I.M, I.f.obj.id, a.ctx(), { fmt: F }) : null, c;
        if (!x || (!x.pass && !x.casing) || I.s.role === 'casing') return '';
        c = x.pass || x.casing;
        var lim = _fin(c.id_in) ? c.id_in : (_fin(c.drift_in) ? c.drift_in : null), h = '<div class="wsb-r-fh">' + esc(c.open ? 'In the open hole' : (x.host ? 'Fit in ' + _hostName(I.M, x.host) : 'Fit in the casing')) + '<b style="color:var(' + (VCOL[x.verdict] || '--text2') + ')">' + (x.verdict === 'passes' ? '\u2713 ' : (x.verdict === 'close' || x.verdict === 'partial' ? '\u26a0 ' : (x.verdict === 'tooWide' || x.verdict === 'outsideRange' ? '\u2717 ' : ''))) + esc(x.words) + '</b></div>';
        if (_fin(lim)) {
            var W = 240, top = Math.max(lim, x.od_in || 0) * 1.06, k = (W / 2 - 4) / (top / 2), w = function (d) { return d / 2 * k; }, cx = W / 2, col = x.verdict === 'tooWide' ? '#f85149' : (x.verdict === 'close' || x.verdict === 'partial' ? '#d29922' : '#3fb950'), g = '';
            g += '<rect x="' + (cx - w(lim)).toFixed(1) + '" y="5" width="' + (2 * w(lim)).toFixed(1) + '" height="22" fill="#151b23" stroke="#8f99a6" stroke-width="1.4"/>';
            if (_fin(x.od_in)) g += '<rect x="' + (cx - w(x.od_in)).toFixed(1) + '" y="9" width="' + (2 * w(x.od_in)).toFixed(1) + '" height="14" rx="1.5" fill="' + col + '" fill-opacity=".38" stroke="' + col + '"/>';
            if (_fin(c.drift_in)) g += '<path d="M' + (cx - w(c.drift_in)).toFixed(1) + ' 2V30M' + (cx + w(c.drift_in)).toFixed(1) + ' 2V30" stroke="#f2a93b" stroke-width="1.3" stroke-dasharray="3 2" fill="none"/>';
            h += '<svg xmlns="http:' + '//www' + '.w3.org/2000/svg" class="wsb-r-g" viewBox="0 0 240 32" role="img" aria-label="Outside diameter against the drift and the bore, to scale">' + g + '</svg>';
            h += '<div class="wsb-r-fk"><span>OD ' + esc(F.dia(x.od_in)) + '</span><span class="wsb-r-dr">' + (_fin(c.drift_in) ? 'drift ' + esc(F.dia(c.drift_in)) : 'no drift') + '</span><span>' + (c.open ? 'hole ' : 'ID ') + esc(F.dia(c.id_in)) + '</span></div>';
        }
        h += '<p class="wsb-r-n">' + esc(x.text) + '</p>';
        var where = [];
        if (_fin(x.aboveShoe_ft) && x.aboveShoe_ft >= 0) where.push(F.len(x.aboveShoe_ft) + ' above the shoe');
        if (_fin(x.aboveTopPerf_ft)) where.push(F.len(x.aboveTopPerf_ft) + ' above the next perforations');
        return h + (where.length ? '<p class="wsb-r-n">' + esc(where.join(', ').replace(/^./, function (z) { return z.toUpperCase(); })) + '.</p>' : '');
    }
    // coiled tubing inside the tubing: the way to its hanging-load check (release 6.1), only when that check is loaded
    function _loadsHtml(I) { var s = I.s; return s.in && !s.inject && s.pipe && s.pipe.kind === 'ct' && G.WTS_ctpipe && G.WTS_calcRegistry && G.WTS_calcRegistry.integrity && typeof G.WTS_nav === 'function' ? '<div class="wsb-btns">' + _btn('Check its loads', 'rowloads', { aria: 'Check the loads of ' + s.name + ' on Casing & Integrity' }) + '</div>' : ''; }
    // the entry's own fields first, then what any row can carry
    function _fieldKeys(e) {
        var ks = ((e && e.fields) || []).filter(function (k) { return !_own(HAVE, k) && k !== 'jt_ft'; }), more = e && e.pipe ? ['material', 'equip'] : MORE;
        return ks.concat(more.filter(function (k) { return ks.indexOf(k) === -1; }));
    }
    function _val(a, o, k, f) {
        var v = f.where === 'opts' ? (o.opts || {})[k] : o[k];
        if (v == null) return '';
        if (f.type === 'size') return _fin(v) ? a.fmt.sizeName(v) : String(v);
        return _fin(v) ? _ct(a.fmt, v, f.cat) : String(v);
    }
    function _hints(a, k, f) {       // suggestions, never a default: grades of the pressure module, connections this schematic uses, the catalogue's words
        if (k === 'grade') { var g = G.WTS_wp_integrity && G.WTS_wp_integrity.GRADES; return g ? Object.keys(g) : []; }
        if (k === 'conn' || k === 'topEnd' || k === 'botEnd') {
            var out = [];
            (a.M().strings || []).forEach(function (s) { [s.pipe || {}].concat(s.rows).forEach(function (r) { ['conn', 'topEnd', 'botEnd'].forEach(function (c) { if (r[c] && out.indexOf(r[c]) === -1) out.push(r[c]); }); }); });
            return out.slice(0, 40);
        }
        return f.hint || [];
    }
    function _makeHtml(a, I) {
        var F = a.fmt, L = a.lib, o = I.f.obj, e = _entry(a, o.kind), says = [], dl = '', st = (e && e.states) || [], B = o.barrier || '';
        var cells = _fieldKeys(e).map(function (k) {
            var f = L.FIELDS[k]; if (!f) return '';
            var t = _val(a, o, k, f), hs = _hints(a, k, f), note = '';
            if (t !== '') says.push(k === 'pen' ? t + ' passing' : (f.type === 'text' || f.type === 'choice' ? t : f.label.toLowerCase() + ' ' + t));
            if (hs.length) dl += '<datalist id="wsb_dl_' + k + '">' + hs.map(function (x) { return '<option value="' + esc(x) + '"></option>'; }).join('') + '</datalist>';
            if (k === 'grade' && o.grade && hs.indexOf(String(o.grade).toUpperCase()) === -1) note = 'kept as text: not in the grade list of the app';
            return _cell(f.label + _unit(a, f.cat), 'f:' + k, t, { max: f.type === 'text' ? 80 : 24, note: note, list: hs.length ? k : null, aria: f.label + _unit(a, f.cat), ph: k === 'pen' ? 'number of lines passing' : '' });
        });
        var h = '<div class="wsb-r-2">' + (st.length ? _select('State', 'state', [['', 'Not said']].concat(st.map(function (x) { return [x, x.charAt(0).toUpperCase() + x.slice(1)]; })).concat(o.state && st.indexOf(o.state) === -1 ? [[o.state, o.state]] : []), o.state || '') : _cell('State', 'f:state', o.state || '', { note: false })) +
            _select('Barrier', 'barrier', [['', 'Not marked'], ['P', 'Primary'], ['S', 'Secondary']], B) + '</div>';
        if (B) says.unshift(B === 'P' ? 'primary barrier' : 'secondary barrier'); if (o.state) says.unshift(o.state);
        return _more('make', 'Make-up', h + '<div class="wsb-r-2">' + cells.join('') + '</div>' + dl, says.join(' \u00b7 ') || 'grade, rating, state, barrier');
    }
    function _labelHtml(a, I) {
        var o = I.f.obj;
        return _more('use', 'Label', _cell('Text on the drawing', 'f:label', o.label || '', { ph: o.name, note: 'Blank: the name is shown.' }) +
            '<label class="wsb-f"><span class="wsb-f-l">Note</span><textarea class="wsb-in" rows="2" data-k="note" data-no-decimal-comma maxlength="500" aria-label="Note">' + esc(o.note || '') + '</textarea></label>' +
            '<div class="wsb-r-2">' + _cell('Part number', 'f:partNo', o.partNo || '', { note: false }) + _cell('Serial number', 'f:serial', o.serial || '') + '</div>' + _cell('Maker', 'f:maker', o.maker || '', { note: false }) +
            _cell('Group', 'f:grp', o.grp || '', { max: 40, note: 'Rows of one group share a bracket on the drawing.' }), [o.label, o.partNo, o.serial, o.maker, o.grp, o.note].filter(Boolean).join(' \u00b7 ') || 'text, note, part and serial number, group');
    }
    function _lnText(F, v) { if (!_fin(v)) return ''; var t = String(Math.round(F.dv(v, 'lengthSmall') * 1e3) / 1e3); return F.dc() ? t.replace('.', ',') : t; }      // a line: 9.525 mm, not 9.5
    function _lineCard(a, I, l) {
        var S = _S(), F = a.fmt, L = _lib(), lp = S.linePath(I.M, l.id), nm = l.name || L.util.LINE_NAME[l.kind], to = S.find(I.M, l.toRow), r = I.f && I.f.type === 'row' ? I.f.obj : null, h;
        h = '<div class="wsb-r-l"><b>' + esc(nm) + '</b><p class="wsb-r-n">' + esc((to ? 'Ends at ' + to.obj.name + ' (row ' + (to.i + 1) + ')' : '') + (lp ? ', ' + F.len(lp.len_ft) + ' long' + (lp.hung && S.hungText ? ' ' + S.hungText(I.M, lp, F) : '') + (lp.feed.length ? ', ' + _pl(F, lp.feed.length, 'row needs a feed-through', 'rows need a feed-through') : '') : '')) + '.</p>';
        h += '<div class="wsb-r-2">' + _select('Protectors', 'ln_clamp:' + l.id, Object.keys(L.util.CLAMP_NAME).map(function (k) { return [k, L.util.CLAMP_NAME[k]]; }), l.clamp, { aria: 'Protectors of ' + nm }) + _cell('Channels', 'ln_ch:' + l.id, String(l.ch || 1), { max: 3, aria: 'Channels of ' + nm }) + '</div>';
        // the size of the line and the opening pressure of its injection valve (release 6.1)
        if (S.INJECT === 1) h += '<div class="wsb-r-2">' + _cell('OD' + _unit(a, 'lengthSmall'), 'ln_od:' + l.id, _lnText(F, l.od_in), { max: 24, aria: 'Outside diameter of ' + nm }) + _cell('ID' + _unit(a, 'lengthSmall'), 'ln_id:' + l.id, _lnText(F, l.id_in), { max: 24, aria: 'Inside diameter of ' + nm }) + '</div>' +
            (l.kind === 'chem' || _fin(l.set_psi) ? _cell('Injection valve opens at' + _unit(a, 'pressure'), 'ln_set:' + l.id, _ct(F, l.set_psi, 'pressure'), { max: 24, aria: 'Opening pressure of the injection valve of ' + nm }) : '');
        if (r && _isPipe(a, r.kind)) { var j = _fin(r.count) ? r.count : 1, c = l.clamp === 'none' ? 0 : (l.clamp === 'both' ? 2 * j : j); h += '<p class="wsb-r-n">On this run: ' + esc(_pl(F, c, 'protector or clamp', 'protectors and clamps')) + ', one per ' + (l.clamp === 'mid' ? 'joint' : 'coupling') + ' (screening).</p>'; }
        else if (r && lp && lp.feed.indexOf(r.id) !== -1) h += '<p class="wsb-r-n">It passes this row: enter the number of lines under Feed-throughs.</p>';
        return h + '<div class="wsb-btns">' + _btn('Remove the line', 'rowlndel', { v: l.id, aria: 'Remove ' + nm }) + '</div></div>';
    }
    function _linesHtml(a, I) {
        var S = _S(), o = I.f.obj, e = _entry(a, o.kind), all = (I.M.lines || []).filter(function (l) { return l.sid === I.s.id; }), pass = all.filter(function (l) { var p = S.linePath(I.M, l.id); return l.toRow === o.id || (p && p.rows.indexOf(o.id) !== -1); });
        if (!pass.length && !(e && e.endOfLine)) return '';
        return _more('lines', 'Lines', pass.map(function (l) { return _lineCard(a, I, l); }).join('') + (e && e.endOfLine && !pass.some(function (l) { return l.toRow === o.id; }) ? '<p class="wsb-r-n">No ' + esc(_lib().util.LINE_NAME[e.endOfLine].toLowerCase()) + ' ends here.</p><div class="wsb-btns">' + _btn('Add its line', 'rowline', { v: e.endOfLine }) + '</div>' : ''), pass.length ? pass.map(function (l) { return l.name || _lib().util.LINE_NAME[l.kind]; }).join(' \u00b7 ') : 'none ends here');
    }
    function _jointsHtml(a, I) {
        var F = a.fmt, o = I.f.obj, t = P0.joints[o.id] || '';
        if (!_isPipe(a, o.kind)) return '';
        return _more('joints', 'Joints', (o.lens_ft ? '<p class="wsb-r-n">' + esc(_pl(F, o.lens_ft.length, 'measured joint', 'measured joints') + ', ' + F.len(o.len_ft) + ' in all. A measured run gives and takes no length.') + '</p><div class="wsb-btns">' + _btn('Forget the measurements', 'rowjclear') + '</div>' : '<p class="wsb-r-n">Paste the length of each joint, from the top: one per line, or all on one line separated by spaces. The run takes their sum as its length.</p>') +
            '<label class="wsb-f"><span class="wsb-f-l">Joint lengths' + _unit(a, 'length') + '</span><textarea class="wsb-in" rows="4" data-k="joints" data-no-decimal-comma spellcheck="false" aria-label="Measured joint lengths' + _unit(a, 'length') + '">' + esc(t) + '</textarea><span class="wsb-f-n"></span></label><div class="wsb-btns">' + _btn(JOINTS_BTN, 'rowjoints') + '</div>', o.lens_ft ? _pl(F, o.lens_ft.length, 'measured length', 'measured lengths') : 'paste the measured lengths');
    }

    function _rowHtml(a, I) {
        return _sec('head', _headHtml(a, I)) + _sec('main', _mainHtml(a, I)) + _sec('size', _sizeHtml(a, I)) + _sec('fit', _fitHtml(a, I) + _loadsHtml(I)) + _sec('name', _cell('Name', 'name', I.f.obj.name, { note: false })) +
            _sec('make', _makeHtml(a, I)) + _sec('label', _labelHtml(a, I)) + _sec('lines', _linesHtml(a, I)) + _sec('joints', _jointsHtml(a, I)) + _sec('hint', _isPipe(a, I.f.obj.kind) ? '<p class="wsb-r-n">' + esc(PIPE_TOP) + '</p>' : '');
    }
    function _manyHtml(a, I) {
        var F = a.fmt, rows = I.s.rows.filter(function (r) { return I.ids.indexOf(r.id) !== -1; }), len = rows.reduce(function (x, r) { return x + r.len_ft; }, 0), tags = _tags(I.s, I.ids), i0 = I.s.rows.indexOf(rows[0]), i1 = I.s.rows.indexOf(rows[rows.length - 1]);
        var bs = rows.map(function (r) { return r.barrier || ''; }), one = bs.every(function (b) { return b === bs[0]; });
        return _sec('head', '<div class="wsb-r-top"><div class="wsb-rowh">' + esc(_pl(F, rows.length, 'row', 'rows') + ' selected on ' + I.s.name) + '</div><span class="wsb-r-nav">' + _dots(I.ids[I.ids.length - 1]) + '</span></div><div class="wsb-rowd">' + esc(F.len(len)) + ' in all, between ' + esc(F.depth(I.d[i0].top)) + ' and ' + esc(F.depth(I.d[i1].bot)) + '</div>') +
            _sec('main', _cell('Group name', 'grpname', tags.length === 1 ? tags[0] : '', { max: 40, ph: tags.length > 1 ? 'several groups' : 'no group', note: 'Enter a name to group these rows.' }) +
            _select('Barrier', 'barriers', (one ? [] : [['*', 'Different on these rows']]).concat([['', 'Not barrier elements'], ['P', 'Primary barrier'], ['S', 'Secondary barrier']]), one ? bs[0] : '*'));
    }
    function _wellDlg() { var X = G.WTS_schem_ext, w = X && X.well; return !!(w && w.slot === 'dialog'); }
    var DEL_OP = { perf: 'removePerf', plug: 'removePlug', form: 'removeForm', mark: 'removeMark' };
    function _otherHtml(a, I) {
        var F = a.fmt, f = I.f, o = f.obj, what = { string: 'String', perf: 'Perforation interval', plug: 'Plug', form: 'Formation', mark: 'Reference depth', line: 'Line', asm: 'Assembly record' }[f.type] || 'Item', at = f.type === 'mark' ? o.md_ft : o.top_ft;
        if (f.type === 'line') return _sec('head', '<div class="wsb-rowh">Line on ' + esc((_str(I.M, o.sid) || {}).name || '') + '</div>') + _sec('main', _cell('Name', 'ln_name:' + o.id, o.name || '', { note: false }) + _select('Side', 'ln_side:' + o.id, [['L', 'Left'], ['R', 'Right']], o.side) + _lineCard(a, I, o));
        var h = '<div class="wsb-rowh">' + esc(what) + ': ' + esc(o.name || o.kind || o.id) + '</div>' + (_fin(at) ? '<div class="wsb-rowd">' + (f.type === 'string' ? 'Top ' : 'Depth ') + esc(F.depth(at)) + '</div>' : '');
        if (f.type === 'string') return _sec('head', h) + '<p class="wsb-hint">' + (o.rows.length ? 'Its rows are in the tally; pick one to edit it.' : 'It has no rows yet.') + '</p>' + (o.rows.length ? '<div class="wsb-btns">' + _btn('First row', 'rowpick', { v: o.rows[0].id }) + _btn('Last row', 'rowpick', { v: o.rows[o.rows.length - 1].id }) + '</div>' : '');
        return _sec('head', h) + '<p class="wsb-hint">' + (_wellDlg() ? 'This is part of the well data.' : 'Type the change in the box above.') + '</p><div class="wsb-btns">' + (_wellDlg() ? _btn('Edit in well data', 'rowwell', { v: o.id, cls: 'wsb-pri' }) : '') + _btn('Delete', 'rowitdel', { v: o.id }) + '</div>';
    }
    function html(a) {
        if (!_S() || !a.fmt || !a.lib) return '<p class="wsb-hint">The row panel is not loaded.</p>';
        var I = _info(a), key = !I ? 'none' : (I.f.type !== 'row' ? 'item:' + I.f.obj.id : (I.ids.length > 1 ? 'rows:' + I.ids.join(',') : 'row:' + I.f.obj.id));
        return '<div class="wsb-rowp" data-wsb-key="' + esc(key) + '"' + (key.indexOf('row:') === 0 ? ' data-row="' + esc(I.f.obj.id) + '"' : '') + '>' +
            (!I ? '<p class="wsb-hint">Select a row in the drawing or in the tally to edit it here: depth, length, sizes, make-up, label, lines.</p>' + (P0.clip ? '<div class="wsb-btns">' + _btn('Paste at the end', 'rowpaste') + '</div>' : '') : (I.f.type !== 'row' ? _otherHtml(a, I) : (I.ids.length > 1 ? _manyHtml(a, I) : _rowHtml(a, I)))) + '</div>';
    }

    // ── painting: section by section, nodes kept when the shape is the same ─────────────────────────────────
    function _shape(n) {
        var out = '', c = n.childNodes || [], leaf = true;
        for (var i = 0; i < c.length; i++) if (c[i].nodeType === 1) leaf = false;
        if (leaf) return '';
        for (i = 0; i < c.length; i++) out += c[i].nodeType === 1 ? c[i].tagName + ':' + (c[i].getAttribute('data-k') || c[i].getAttribute('data-act') || '') + '(' + (c[i].tagName === 'SELECT' ? c[i].innerHTML.replace(/ selected(="")?/g, '') : _shape(c[i])) + ')' : (c[i].nodeType === 3 ? 't' : '');
        return out;
    }
    // the field refused by the very press that now changes the row (its reason was not on the page yet), while the value it stands for did
    // not change: text, mark and reason stay over the repaint. A refusal the user has seen goes with the next change (SP16).
    function _refused(p, q) {
        if (!P0.fresh || !p.classList || !p.classList.contains('wsb-f')) return false;
        var x = p.querySelector('[aria-invalid="true"]'), y = q.querySelector('.wsb-in'), l = p.querySelector('.wsb-f-l'), m = q.querySelector('.wsb-f-l');
        return !!(x && y && x === P0.fresh && x !== P0.sync && x.getAttribute('data-k') === y.getAttribute('data-k') && x.getAttribute('value') === y.getAttribute('value') && (x.tagName !== 'TEXTAREA' || x.defaultValue === y.defaultValue) && l && m && l.textContent === m.textContent);
    }
    function _patch(p, q, act) {
        var want = {}, i;
        if (_refused(p, q)) return;
        Array.prototype.slice.call(q.attributes || []).forEach(function (at) { want[at.name] = 1; if (p.getAttribute(at.name) !== at.value) p.setAttribute(at.name, at.value); });
        Array.prototype.slice.call(p.attributes || []).forEach(function (at) { if (!want[at.name]) p.removeAttribute(at.name); });
        if (p.tagName === 'INPUT') { if (p !== act || p === P0.sync) { var v = q.getAttribute('value') || ''; if (p.value !== v) p.value = v; } return; }
        if (p.tagName === 'TEXTAREA') { if (p.getAttribute('data-k') === 'note' && p.defaultValue !== q.defaultValue) p.defaultValue = q.defaultValue; if (p !== act || p === P0.sync) { if (p.value !== q.value) p.value = q.value; } return; }
        if (p.tagName === 'SELECT') { if (p.value !== q.value) p.value = q.value; return; }
        var x = p.childNodes, y = q.childNodes, leaf = true;
        for (i = 0; i < x.length; i++) if (x[i].nodeType === 1) leaf = false;
        if (leaf) { if (p.textContent !== q.textContent) p.textContent = q.textContent; return; }
        for (i = 0; i < x.length; i++) { if (x[i].nodeType === 1) _patch(x[i], y[i], act); else if (x[i].nodeValue !== y[i].nodeValue) x[i].nodeValue = y[i].nodeValue; }
    }
    // the panel moves to another row: the page message and a line in the panel's head (on a phone the page message is out of view) say which
    // refused text was left behind. The line goes with the next repaint of the head.
    function _leftBehind(a) {
        var t = P0.bad.filter(function (b) { return b.el.isConnected && b.el.getAttribute('aria-invalid') === 'true'; }).map(function (b) { return b.what + ' was not changed: ' + b.text; });
        P0.bad = [];
        if (t.length) a.flash(t.join(' '), 'error');
        return t.join(' ');
    }
    function render(a, why) {
        var root = P0.root, d = _doc(), h, left = '', hd, x;
        if (!root || !d) return;
        if (why === 'zoom') return;
        h = html(a);
        if (h === P0.html && root.firstChild && !P0.sync) return;       // the same rows as they were: a refused text and its reason stay
        P0.html = h;
        // refused by the very press or key that brings this repaint (wherever that button is): the reason has not been read yet
        var unread = P0.bad.filter(function (b) { return !b.seen && b.el !== P0.sync && b.el.isConnected && b.el.getAttribute('aria-invalid') === 'true'; });
        var tmp = d.createElement('div'); tmp.innerHTML = h;
        var p = root.firstElementChild, q = tmp.firstElementChild, act = d.activeElement;
        if (!p || !q || p.getAttribute('data-wsb-key') !== q.getAttribute('data-wsb-key') || p.children.length !== q.children.length) {
            if (why === 'select') left = _leftBehind(a);
            root.innerHTML = h;
            hd = left ? root.querySelector('[data-s="head"]') : null;
            if (hd) { x = d.createElement('div'); x.className = 'wsb-f-n wsb-f-err'; x.textContent = left; hd.appendChild(x); }
        }
        else for (var i = 0; i < q.children.length; i++) {
            x = p.children[i]; var y = q.children[i];
            if (_shape(x) === _shape(y)) _patch(x, y, act); else x.innerHTML = y.innerHTML;
        }
        // the repaint took the refused text away: the panel's head says which value was not changed, and why (plan 17.6, L-3)
        if (!left) {
            left = unread.filter(function (b) { return !b.el.isConnected || b.el.getAttribute('aria-invalid') !== 'true'; }).map(function (b) { b.seen = true; return b.what + ' was not changed: ' + b.text; }).join(' ');
            hd = left ? root.querySelector('[data-s="head"]') : null;
            if (hd) { x = d.createElement('div'); x.className = 'wsb-f-n wsb-f-err'; x.setAttribute('role', 'alert'); x.textContent = left; hd.appendChild(x); }
            else if (left) a.flash(left, 'error');
        }
        P0.sync = null; P0.held = null;
        P0.bad = P0.bad.filter(function (b) { return b.el.isConnected; });
    }

    // ── a refused value: marked at once, its reason under the field when the press ends ─────────────────────
    function _noteAt(el, text) {
        var fl = el && el.isConnected !== false && typeof el.closest === 'function' ? el.closest('.wsb-f') : null, n = fl ? fl.querySelector('.wsb-f-n') : null;
        if (!n) return;
        n.textContent = text.length > 300 ? text.slice(0, 297) + '\u2026' : text;
        n.classList.add('wsb-f-err');
    }
    function _bad(a, el, text) {
        el.setAttribute('aria-invalid', 'true');
        a.flash(text, 'error');
        var blk = el.closest('[data-row]'), f = blk ? _S().find(a.M(), blk.getAttribute('data-row')) : null, what = (el.getAttribute('aria-label') || 'The value').replace(/ \([^()]*\)$/, '');
        P0.bad = P0.bad.filter(function (b) { return b.el !== el; });
        // a pasted list is a request, refused at its own button: only a field that holds a value is named later
        if (P0.root && P0.root.contains(el) && !/^joints$/.test(el.getAttribute('data-k') || '')) P0.bad.push({ el: el, text: text, what: what + (f && f.obj.name && !/^ln_/.test(el.getAttribute('data-k') || '') ? ' of ' + f.obj.name : '') });
        if (P0.press) P0.held = { el: el, text: text }; else { P0.fresh = el.getAttribute('data-k') === 'joints' ? null : el; _noteAt(el, text); }
        return false;
    }
    function _endPress() { P0.press = false; var h = P0.held; P0.held = null; P0.fresh = h ? h.el : null; if (h) _noteAt(h.el, h.text); }
    function _clear(el) { el.removeAttribute('aria-invalid'); }
    function _calm(el) { var f = el.closest('.wsb-f'), n = f ? f.querySelector('.wsb-f-n') : null; if (n && n.classList.contains('wsb-f-err')) { n.classList.remove('wsb-f-err'); n.textContent = ''; } }

    // ── committing a field ─────────────────────────────────────────────────────────────────────────────────
    function _same(x, y) { return _fin(x) && _fin(y) && Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y)); }
    // a diameter typed in a cell, in inches: a bare number is in the display unit. snap: a pipe OD in mm is read as the nominal size it stands
    // for (244.5 mm = 9-5/8"); any other diameter stays exactly what was typed (75 mm is 75 mm)
    function _inch(text, F, snap) {
        var v = F.num(text), t = (v !== null && _fin(v)) ? text + (F.metric() ? ' mm' : ' in') : text, p = F.parseSize(t), q;
        if (!p) return null;
        q = snap || p.how === 'frac' ? null : F.qty(t, 'lengthSmall');
        return q && q.cat === 'lengthSmall' && _fin(q.v) ? Number(q.v.toPrecision(14)) : p.in;
    }
    // the text of a cell: short, as in the tables (the stored value keeps its full precision; an unchanged text is no edit)
    function _ct(F, v, cat) { if (!_fin(v)) return ''; if (cat) return F.cellNum(v, cat); var t = String(Math.round(v * 1e4) / 1e4); return F.dc() ? t.replace('.', ',') : t; }
    function _sizeMsg(F) { return 'That is not a size: write it as ' + (F.metric() ? '88.9 mm or 3-1/2".' : '3-1/2, 3.5 in or 88.9 mm.'); }
    // a number of a category typed in a cell: → {v} | {err}
    function _read(F, txt, cat, what, max, snap) {
        if (cat === 'lengthSmall') { var z = _inch(txt, F, snap); return z === null ? { err: _sizeMsg(F) } : { v: z }; }
        var q = cat ? F.qty(txt, cat) : null, v = cat ? (q && q.cat === cat ? q.v : NaN) : F.num(txt);
        if (cat && F.num(txt) !== null && _fin(F.num(txt))) v = F.fromDisp(F.num(txt), cat);
        if (!_fin(v)) return { err: cat === 'length' ? 'That is not a length in the number format of the app.' : 'That is not a number' + (cat ? ' in ' + F.lab(cat, IMP[cat]) + ' or a unit of the same kind' : '') + '.' };
        if (!(v > 0)) return { err: what + ' must be above 0.' };
        if (_fin(max) && v > max) return { err: what + ' is beyond ' + (cat ? F.fmt(F.dv(max, cat), 0, 0) + ' ' + F.lab(cat, IMP[cat]) : F.fmt(max, 0, 0)) + ': check the unit.' };
        return { v: v };
    }
    function _apply(a, el, I, patch, what) {
        var S = _S(), o = I.f.obj, r = S.op.updateRow(I.M, I.f.sid, o.id, patch, { fmt: a.fmt });
        if (!r.ok) return _bad(a, el, r.error.text);
        P0.sync = el;
        if (!a.commit(r, 'Change ' + what + ' of ' + o.name)) { P0.sync = null; return _bad(a, el, 'It could not be saved.'); }
        return true;
    }
    function _commit(a, t) {
        var k = t.getAttribute('data-k'), S = _S(), F = a.fmt, blk = t.closest('[data-row]'), txt = String(t.value == null ? '' : t.value).trim(), m = /^(ln_[a-z]+):(.+)$/.exec(k || '');
        if (!k || k === 'joints') return;
        if (k === 'moveto') return _moveTo(a, t);
        if (m) return _commitLine(a, t, m[1], m[2], txt);
        if (k === 'grpname' || k === 'barriers') return _commitMany(a, t, k, txt);
        var I = blk ? _info(a, blk.getAttribute('data-row')) : null;
        if (!I || I.f.type !== 'row') return;
        var o = I.f.obj, e = _entry(a, o.kind), patch = {}, r;
        _clear(t);
        if (/^(od_in|id_in|jt_ft|f:.*)$/.test(k) && txt === (t.getAttribute('value') || '')) return _calm(t);       // as it was painted
        if (k === 'name') { if (txt === o.name) return; if (txt === '') return _bad(a, t, 'A row needs a name.'), t.value = o.name, _clear(t); patch.name = txt.slice(0, 80); return _apply(a, t, I, patch, 'the name'); }
        if (k === 'len_ft') {
            if (txt !== '' && txt === (t.getAttribute('value') || '')) return o.lenNom ? _apply(a, t, I, { len_ft: o.len_ft }, 'the length') : _calm(t);      // as painted: a placeholder is confirmed as it is
            if (txt === '') return _bad(a, t, 'A row needs a length: type a number.');
            var q = F.qty(txt, 'length');
            if (q && q.cat === 'count' && e && e.pipe) {
                if (!(q.v >= 1 && Math.floor(q.v) === q.v)) return _bad(a, t, 'The number of joints must be a whole number of 1 or more.');
                if (!_fin(o.jt_ft)) return _bad(a, t, 'To set the length by joints, enter the joint length first.');
                return _apply(a, t, I, { count: q.v }, 'the length');
            }
            r = F.num(txt) === 0 ? { v: 0 } : _read(F, txt, 'length', 'The length', MAX_FT);
            if (r.err && /must be above 0/.test(r.err)) r.err = 'The length cannot be below 0.';      // 0 is a tool whose length is not counted
            if (r.err) return _bad(a, t, r.err);
            if (_same(r.v, o.len_ft) && !o.lenNom) return;          // retyping a placeholder length confirms it, anything else equal is no change
            return _apply(a, t, I, { len_ft: r.v }, 'the length');
        }
        if (k === 'count') {
            if (txt === '') return _fin(o.count) ? _bad(a, t, 'The joints follow the length and the joint length: change one of those.') : undefined;
            var n = F.num(txt); if (n === null || !_fin(n)) { var qc = F.qty(txt, 'length'); n = qc && qc.cat === 'count' ? qc.v : NaN; }
            if (!(n >= 1 && Math.floor(n) === n && n <= 20000)) return _bad(a, t, 'The number of joints must be a whole number of 1 or more.');
            if (n === o.count) return;
            if (o.lens_ft) return _bad(a, t, 'This run has measured joints: paste the new list, or forget the measurements.');
            if (!_fin(o.jt_ft)) return _bad(a, t, 'Enter the joint length first: the run is then that many joints long.');
            return _apply(a, t, I, { count: n }, 'the joints');
        }
        if (k === 'jt_ft') {
            if (txt === '') { if (!_fin(o.jt_ft)) return; return _apply(a, t, I, { jt_ft: null, count: null }, 'the joint length'); }
            r = _read(F, txt, 'length', 'The joint length', LIMIT.jt_ft); if (r.err) return _bad(a, t, r.err);
            if (_same(r.v, o.jt_ft)) return;
            return _apply(a, t, I, { jt_ft: r.v }, 'the joint length');
        }
        if (k === 'od_in' || k === 'id_in') {
            var word = k === 'od_in' ? 'the outside diameter' : 'the inside diameter';
            if (txt === '') { if (!_fin(o[k])) return; patch[k] = null; return _apply(a, t, I, patch, word); }
            r = _read(F, txt, 'lengthSmall', '', MAX_IN, !!(e && e.pipe && k === 'od_in')); if (r.err) return _bad(a, t, r.err);
            if (_same(r.v, o[k])) return;
            if (k === 'od_in' && _fin(o.id_in) && r.v <= o.id_in) return _bad(a, t, 'The outside diameter must be larger than the inside diameter (' + F.dia(o.id_in) + ').');
            if (k === 'id_in' && _fin(o.od_in) && r.v >= o.od_in) return _bad(a, t, 'The inside diameter must be smaller than the outside diameter (' + F.dia(o.od_in) + ').');
            patch[k] = r.v;
            if (e && e.pipe) {          // the weight of another size would be wrong: the table's row, or blank
                var odN = k === 'od_in' ? r.v : o.od_in, idN = k === 'id_in' ? r.v : o.id_in, ps = (_fin(odN) && _fin(o.wt_ppf) && e.table) ? a.lib.pipeSpec(odN, o.wt_ppf, e.table) : null;
                if (_fin(o.wt_ppf) && e.table && a.lib.pipeSpec(o.od_in, o.wt_ppf, e.table) && !(ps && _fin(idN) && Math.abs(ps.id_in - idN) <= 0.002)) patch.wt_ppf = null;
            }
            return _apply(a, t, I, patch, word);
        }
        if (k === 'size') {
            var z = _lib().util.sizeOf(txt, e.table); if (!z) return;
            return _apply(a, t, I, { od_in: z.od_in, id_in: z.id_in, wt_ppf: z.wt_ppf }, 'the size');
        }
        if (k === 'state' || k === 'barrier') { if (txt === (o[k] || '')) return; patch[k] = txt || null; return _apply(a, t, I, patch, k === 'state' ? 'the state' : 'the barrier mark'); }
        if (k === 'note') { if (txt === (o.note || '')) return; return _apply(a, t, I, { note: txt || null }, 'the note'); }
        var fk = k.slice(2), f = /^f:/.test(k) ? (a.lib.FIELDS[fk] || { label: { label: 'Label', partNo: 'Part number', serial: 'Serial number', maker: 'Maker', grp: 'Group', state: 'State' }[fk], type: 'text', where: 'row' }) : null, cur, v;
        if (!f || !f.label) return;
        cur = f.where === 'opts' ? (o.opts || {})[fk] : o[fk];
        if (txt === '') { if (cur == null || cur === '') return; v = null; }
        else if (f.type === 'text' || f.type === 'choice') { v = txt.slice(0, 80); if (v === String(cur == null ? '' : cur)) return; }
        else if (f.type === 'size') { v = _inch(txt, F); if (v === null && F.parseSize(txt)) v = F.parseSize(txt).in; if (v === null) return _bad(a, t, _sizeMsg(F)); if (_same(v, cur)) return; }
        else {
            if (!f.cat && F.num(txt) === 0) r = { v: 0 }; else r = _read(F, txt, f.cat, f.label, LIMIT[fk]);
            if (r.err) return _bad(a, t, r.err);
            v = r.v; if (_same(v, cur)) return;
        }
        if (fk === 'pen' && v && !/^\s*\d+/.test(v)) return _bad(a, t, 'Start with the number of lines that pass, for example: 2 or 2 x 1/4".');
        var O = o.opts || {}, lo = fk === 'setMin_in' ? v : O.setMin_in, hi = fk === 'setMax_in' ? v : O.setMax_in;
        if ((fk === 'setMin_in' || fk === 'setMax_in') && _fin(lo) && _fin(hi) && lo > hi) return _bad(a, t, 'The smallest bore of the setting range is above the largest.');
        if (f.where === 'opts') { var np = JSON.parse(JSON.stringify(O)); if (v === null) delete np[fk]; else np[fk] = v; patch.opts = Object.keys(np).length ? np : null; }
        else patch[fk] = v;
        return _apply(a, t, I, patch, 'the ' + f.label.toLowerCase());
    }
    var LN_NUM = { ln_od: ['od_in', 'lengthSmall', 'The outside diameter'], ln_id: ['id_in', 'lengthSmall', 'The inside diameter'], ln_set: ['set_psi', 'pressure', 'The opening pressure'] };
    function _commitLine(a, t, k, id, txt) {
        var S = _S(), M = a.M(), l = (M.lines || []).filter(function (x) { return x.id === id; })[0], p = {}, r;
        if (!l) return;
        _clear(t);
        if (k === 'ln_ch') { var n = a.fmt.num(txt); if (!(n >= 1 && n <= 12 && Math.floor(n) === n)) return _bad(a, t, 'Channels: a whole number from 1 to 12.'); if (n === l.ch) return; p.ch = n; }
        else if (LN_NUM[k]) {
            var z = LN_NUM[k], q = txt === '' ? { v: null } : _read(a.fmt, txt, z[1], z[2]);
            if (q.err) return _bad(a, t, q.err);
            if ((q.v === null && l[z[0]] == null) || (_fin(q.v) && _fin(l[z[0]]) && Math.abs(q.v - l[z[0]]) <= 1e-9) || txt === (z[1] === 'pressure' ? _ct(a.fmt, l[z[0]], z[1]) : _lnText(a.fmt, l[z[0]]))) return;
            p[z[0]] = q.v;
        }
        else if (k === 'ln_name') { if (txt === l.name) return; p.name = txt; }
        else p[k === 'ln_clamp' ? 'clamp' : 'side'] = txt;
        r = S.op.updateLine(M, id, p);
        if (!r.ok) return _bad(a, t, r.error.text);
        P0.sync = t;
        a.commit({ ok: true, M: r.M, sel: a.sel(), notes: r.notes }, 'Change ' + (l.name || 'a line'));       // the selection stays on what the panel shows
    }
    function _commitMany(a, t, k, txt) {
        var S = _S(), I = _info(a);
        if (!I || I.f.type !== 'row' || txt === '*') return;
        if (k === 'grpname') { if (txt === '') return _act(a, 'rowungroup'); a.commit(S.op.group(I.M, I.f.sid, I.ids, txt), 'Group ' + _pl(a.fmt, I.ids.length, 'row', 'rows')); return; }
        _barrier(a, I, txt);
    }
    function _barrier(a, I, b) {
        var S = _S(), M = I.M, r = null;
        I.ids.forEach(function (id) { if (r && !r.ok) return; r = S.op.updateRow(M, I.f.sid, id, { barrier: b || null }, { fmt: a.fmt }); if (r.ok) M = r.M; });
        if (r) a.commit(r.ok ? { ok: true, M: M, sel: I.ids, notes: [] } : r, b ? (b === 'P' ? 'Primary' : 'Secondary') + ' barrier mark' : 'Clear the barrier mark');
    }

    // ── actions: the panel's buttons, the row menu and the context menu of the shell all come here ──────────
    function _moveTo(a, el) {
        var F = a.fmt, blk = el.closest('[data-row]'), I = blk ? _info(a, blk.getAttribute('data-row')) : null, inp = blk ? blk.querySelector('[data-k="moveto"]') : null;
        if (!I || !inp) return;
        var txt = String(inp.value == null ? '' : inp.value).trim(), q;
        if (txt === (inp.getAttribute('value') || '')) { _clear(inp); return _calm(inp); }      // as it was painted: it stands there already
        q = txt === '' ? null : F.qty(txt, 'length');
        if (!q || q.cat !== 'length' || !_fin(q.v) || q.v < 0 || q.v > MAX_FT) return _bad(a, inp, 'Give the depth as a number, with its unit if you like (' + (F.metric() ? 'm' : 'ft or m') + ').');
        _clear(inp); P0.sync = inp;
        var r = a.dropAt({ id: I.f.obj.id }, q.v);
        if (r && r.ok === false) { P0.sync = null; return _bad(a, inp, r.error.text); }
        _calm(inp);
    }
    function _copyText(a, I, rows) {
        var F = a.fmt, u = F.lab('length', 'ft'), su = F.lab('lengthSmall', 'in');
        return [['Row', 'Item', 'Length (' + u + ')', 'OD (' + su + ')', 'ID (' + su + ')', 'Grade', 'Connection', 'Part number', 'Serial number'].join('\t')].concat(rows.map(function (r) {
            return [I.s.rows.indexOf(r) + 1, r.name, F.cellText(r.len_ft, 'length'), F.cellText(r.od_in, 'lengthSmall'), F.cellText(r.id_in, 'lengthSmall'), r.grade || '', r.conn || '', r.partNo || '', r.serial || ''].map(function (x) { return String(x).replace(/[\t\r\n]+/g, ' '); }).join('\t');
        })).join('\n');
    }
    function _paste(a) {
        var L = _lib(), M = a.M(), sid = a.sid(), s = _str(M, sid), F = a.fmt;
        if (!P0.clip) return a.flash('Nothing is copied yet: select rows and use Copy.', 'info');
        if (!s) return a.flash('No string is active: pick one above the drawing.', 'info');
        // below the last selected row, literally; with nothing selected as the library adds
        var i = -1; s.rows.forEach(function (r, k) { if (a.sel().indexOf(r.id) !== -1) i = k; });
        i = i >= 0 ? i + 1 : L.util.target(M, sid, [], null).i;
        a.commit(L.util.insertRows(M, sid, i, P0.clip, null, { fmt: F }), 'Paste ' + _pl(F, P0.clip.length, 'row', 'rows') + ' on ' + s.name);
    }
    function _act(a, name, el) {
        var S = _S(), F = a.fmt, I = _info(a), o = { fmt: F };
        if (!S) return true;
        if (name === 'rowmenu') return false;      // the page opens it
        if (name === 'rowpaste') { _paste(a); return true; }
        if (name === 'rowlndel') { var id = el.getAttribute('data-v'), rl = S.op.removeLine(a.M(), id); a.commit(rl.ok ? { ok: true, M: rl.M, sel: a.sel(), notes: rl.notes } : rl, 'Remove a line'); return true; }
        if (name === 'rowwell') { a.open('well', { id: el.getAttribute('data-v') }); return true; }
        if (name === 'rowitdel') { var it = S.find(a.M(), el.getAttribute('data-v')), dop = it ? DEL_OP[it.type] : null; if (dop) a.commit(S.op[dop](a.M(), it.obj.id, { fmt: a.fmt }), 'Delete ' + (it.obj.name || 'the item')); return true; }
        if (name === 'rowpick') { a.select([el.getAttribute('data-v')]); return true; }
        if (!I || I.f.type !== 'row') { a.flash('Select a row first.', 'info'); return true; }
        var M = I.M, sid = I.f.sid, ids = I.ids, row = I.f.obj, nm = ids.length > 1 ? _pl(F, ids.length, 'row', 'rows') : row.name, rows = I.s.rows.filter(function (r) { return ids.indexOf(r.id) !== -1; }), L = _lib();
        if (name === 'rowup') a.commit(S.op.moveBy(M, sid, ids, -1, o), 'Move ' + nm + ' up');
        else if (name === 'rowdown') a.commit(S.op.moveBy(M, sid, ids, 1, o), 'Move ' + nm + ' down');
        else if (name === 'rowdup') a.commit(S.op.duplicate(M, sid, ids, o), 'Duplicate ' + nm);
        else if (name === 'rowdel') a.commit(S.op.deleteRows(M, sid, ids, o), 'Delete ' + nm);
        else if (name === 'rowmove') _moveTo(a, el);
        else if (name === 'rowprev' || name === 'rownext') { var j = I.f.i + (name === 'rownext' ? 1 : -1); if (I.s.rows[j]) a.select([I.s.rows[j].id]); }
        else if (name === 'rowcopy') {
            P0.clip = L.util.strip(rows); P0.clipText = _copyText(a, I, rows);
            try { var cb = G.navigator && G.navigator.clipboard, w = cb && typeof cb.writeText === 'function' ? cb.writeText(P0.clipText) : null; if (w && typeof w.then === 'function') w.then(null, function () { /* the page's own copy is enough */ }); } catch (e) { /* as above */ }
            a.select(a.sel());          // the menus are painted again: Paste is there now
            a.flash(nm + ' copied. Paste puts ' + (ids.length > 1 ? 'them' : 'it') + ' below the selected row, on any string' + (rows.some(function (r) { return r.serial; }) ? '; serial numbers stay with the original' : '') + '.', 'ok');
        }
        else if (name === 'rowins') { if (!L || !L.openAt(a, ids[ids.length - 1])) a.flash('The library is not open.', 'info'); }
        else if (name === 'rowgroup') a.commit(S.op.group(M, sid, ids, ''), 'Group ' + nm);
        else if (name === 'rowungroup') {
            var r = null, M2 = M; _tags(I.s, ids).forEach(function (t) { var u = S.op.ungroup(M2, sid, t); if (u.ok) { r = u; M2 = u.M; } });
            if (r) a.commit({ ok: true, M: M2, sel: ids, notes: r.notes }, 'Ungroup'); else a.flash('These rows are in no group.', 'info');
        }
        // the name offered: the group name the user gave, never the automatic tag of the Group button (g41)
        else if (name === 'rowasm') { P0.ask = null; P0.nm = _tags(I.s, ids).filter(function (t) { return !/^g\d+$/.test(t); })[0] || ''; a.open('asmsave', ids.slice()); var ni = _doc() ? _doc().querySelector('#wsb_dlg [data-k="asmname"]') : null; if (ni) { try { ni.focus(); ni.select(); } catch (e3) { /* a convenience */ } } }
        else if (name === 'rowbarP' || name === 'rowbarS' || name === 'rowbar0') _barrier(a, I, name === 'rowbarP' ? 'P' : (name === 'rowbarS' ? 'S' : ''));
        else if (name === 'rowtodepth') { var f = P0.root ? P0.root.querySelector('[data-k="moveto"]') : null; if (f) { f.focus(); try { f.select(); } catch (e2) { /* a convenience */ } } else a.flash('Select one tool: a run of pipe is not moved to a depth.', 'info'); }
        else if (name === 'rowpipe') {
            var P = { kind: row.kind }; ['od_in', 'id_in', 'wt_ppf', 'jt_ft', 'grade', 'conn'].forEach(function (k) { P[k] = row[k] == null ? null : row[k]; });
            var up = S.op.updateString(M, sid, { pipe: P }, o); a.commit(up.ok ? { ok: true, M: up.M, sel: ids, notes: up.notes } : up, 'Set the pipe of ' + I.s.name);
        }
        else if (name === 'rowloads') {      // tab ④, where the coiled tubing check stands (review of 6.1, GUI61-5)
            G.WTS_nav('integrity');
            var ip = G.WTS_integrity_page; if (ip && typeof ip.show === 'function') ip.show(4, 'wct');
        }
        else if (name === 'rowline') { if (L) { L.openPane(a, 'line'); } }
        else if (name === 'rowjclear') { var c = S.op.updateRow(M, sid, row.id, { lens_ft: null }, o); a.commit(c, 'Forget the measured joints of ' + row.name); }
        else if (name === 'rowjoints') _joints(a, el, I);
        else return false;
        return true;
    }
    // the button names what it confirms: "Lengths are in feet: correct"
    var JOINTS_BTN = 'Use these joints';
    function _jsay(ds) { var t = ds.map(function (d) { return d.say; }).join('; '); return t.charAt(0).toUpperCase() + t.slice(1) + ': correct'; }
    function _joints(a, el, I) {
        var C = G.WTS_schem_cmd, F = a.fmt, t = el.closest('[data-row]').querySelector('[data-k="joints"]'), txt = String(t.value || ''), J = C && typeof C.readJoints === 'function' ? C.readJoints(txt, { metric: F.metric() }) : null;
        if (!J) return _bad(a, t, 'The joint reader is not loaded.');
        if (!J.ok || !J.lens_ft.length) return _bad(a, t, (J.issues[0] && J.issues[0].text) || 'Give the joint lengths, for example 9.45 9.52 9.48.');
        if (J.lens_ft.some(function (x) { return x > LIMIT.jt_ft; })) return _bad(a, t, 'A joint is longer than ' + F.len(LIMIT.jt_ft) + ': check the unit.');
        // what was taken for granted is asked once, in words: the same button confirms it (rule R-CLOSED, plan section 17.9)
        var ds = J.doubts || [], jk = I.f.obj.id + '|' + ds.map(function (d) { return d.text; }).join('|') + '|' + txt;
        if (ds.length && P0.jsure !== jk) { P0.jsure = jk; el.textContent = _jsay(ds); return _bad(a, t, _pl(F, J.lens_ft.length, 'joint', 'joints') + ', ' + F.len(J.total_ft) + ' in all. ' + (J.notes || []).filter(function (n) { return /\b(?:was|were) left out\b/.test(n); }).concat(ds.map(function (d) { return d.text; })).join(' ') + ' If this is right, press the button again: "' + _jsay(ds) + '".'); }
        P0.jsure = ''; el.textContent = JOINTS_BTN;
        var r = _S().op.updateRow(I.M, I.f.sid, I.f.obj.id, { lens_ft: J.lens_ft }, { fmt: F });
        if (!r.ok) return _bad(a, t, r.error.text);
        delete P0.joints[I.f.obj.id]; _clear(t); P0.sync = t;
        a.commit({ ok: true, M: r.M, sel: r.sel, notes: (J.notes || []).map(function (n) { return { code: 'READ', text: typeof n === 'string' ? n : n.text }; }).concat(r.notes) }, _pl(F, J.lens_ft.length, 'measured joint', 'measured joints') + ', ' + F.len(J.total_ft));
    }
    function act(name, el, a) { return /^row/.test(name) ? _act(a, name, el) !== false : false; }

    function bind(root, a) {
        P0.root = root; P0.joints = {}; P0.html = ''; P0.press = false; P0.held = null; P0.fresh = null; P0.bad = [];
        _css();
        if (!root || typeof root.addEventListener !== 'function') return;
        // a new press or key anywhere on the page: what was refused before it has been seen
        var wr = typeof root.closest === 'function' ? root.closest('#wsb_root') : null, seen = function () { P0.fresh = null; P0.bad.forEach(function (b) { b.seen = true; }); };
        if (wr && wr !== P0.wr) { P0.wr = wr; wr.addEventListener('pointerdown', seen, true); wr.addEventListener('keydown', seen, true); }
        root.addEventListener('change', function (ev) { var t = ev.target; if (t && t.getAttribute && t.getAttribute('data-k')) _commit(a, t); });
        root.addEventListener('input', function (ev) { var t = ev.target, b = t && t.closest ? t.closest('[data-row]') : null; if (b && t.getAttribute('data-k') === 'joints') { P0.joints[b.getAttribute('data-row')] = String(t.value || ''); var jb = b.querySelector('[data-act="rowjoints"]'); if (jb && P0.jsure) { P0.jsure = ''; jb.textContent = JOINTS_BTN; } } });
        root.addEventListener('keydown', function (ev) {
            var t = ev.target, k = t && t.getAttribute ? t.getAttribute('data-k') : null;
            if (P0.press) _endPress();
            P0.fresh = null;
            if (!k) return;
            if (ev.key === 'Enter' && t.tagName === 'INPUT') { ev.preventDefault(); _commit(a, t); }
            else if (ev.key === 'Escape' && t.tagName !== 'SELECT') {
                ev.preventDefault(); ev.stopPropagation();
                if (t.tagName === 'INPUT') t.value = t.getAttribute('value') || ''; else if (k === 'note') t.value = t.defaultValue;
                _clear(t);
                _calm(t);
            }
        });
        root.addEventListener('toggle', function (ev) { var d = ev.target, k = d && d.getAttribute ? d.getAttribute('data-d') : null; if (k && d.isConnected) P0.open[k] = !!d.open; }, true);
        root.addEventListener('pointerdown', function () { P0.press = true; P0.fresh = null; });
        root.addEventListener('click', function () { if (P0.press) _endPress(); });
        root.addEventListener('pointercancel', _endPress);
        root.addEventListener('pointermove', function (ev) { if (P0.press && ev.pointerType !== 'touch' && ev.buttons === 0) _endPress(); });
    }

    // ── the row menu ───────────────────────────────────────────────────────────────────────────────────────
    function items(a) {
        var I = a.fmt ? _info(a) : null, on = !!(I && I.f.type === 'row'), one = on && I.ids.length === 1, pipe = one && _isPipe(a, I.f.obj.kind), tags = on ? _tags(I.s, I.ids) : [], b = one ? (I.f.obj.barrier || '') : null, n = on ? I.s.rows.length : 0;
        return [
            { act: 'rowins', label: 'Insert below\u2026', disabled: !on, group: 1 },
            { act: 'rowcopy', label: 'Copy', disabled: !on, group: 1 }, { act: 'rowpaste', label: 'Paste below' + (P0.clip ? ' (' + _pl(a.fmt, P0.clip.length, 'row', 'rows') + ')' : ''), disabled: !P0.clip || !a.sid(), group: 1 }, { act: 'rowdup', label: 'Duplicate', disabled: !on, group: 1 },
            { act: 'rowup', label: 'Move up', disabled: !on || (one && I.f.i === 0), group: 2 }, { act: 'rowdown', label: 'Move down', disabled: !on || (one && I.f.i === n - 1), group: 2 }, { act: 'rowtodepth', label: 'Move to depth\u2026', disabled: !one || pipe, group: 2 },
            { act: 'rowasm', label: 'Save as assembly\u2026', disabled: !on, group: 3 }, tags.length ? { act: 'rowungroup', label: 'Ungroup', disabled: false, group: 3 } : { act: 'rowgroup', label: 'Group', disabled: !on || one, group: 3 },
            { act: 'rowbarP', label: 'Primary barrier', disabled: !on || b === 'P', group: 4 }, { act: 'rowbarS', label: 'Secondary barrier', disabled: !on || b === 'S', group: 4 }, { act: 'rowbar0', label: 'No barrier mark', disabled: !on || b === '', group: 4 },
            { act: 'rowdel', label: 'Delete', disabled: !on, group: 5 }
        ];
    }
    function _menuHtml(a) {
        if (!_S() || !a.fmt) return '';
        var g = 0;
        return items(a).map(function (x) { var c = (g && x.group !== g) ? ' wsb-r-sep' : ''; g = x.group; return '<button type="button" class="wsb-item' + c + '" data-act="' + x.act + '" aria-disabled="' + !!x.disabled + '">' + esc(x.label) + '</button>'; }).join('');
    }
    function _menuAct(name, el, a) {
        if (!/^row/.test(name)) return false;
        var d = el && typeof el.closest === 'function' ? el.closest('details.wsb-menu') : null;
        if (d) d.removeAttribute('open');
        return _act(a, name, el) !== false;
    }

    // ── keep as an assembly (dialog) ───────────────────────────────────────────────────────────────────────
    function _saveGap(a, ids) {      // the rows of an assembly follow each other: the names around the first gap | null
        var I = Array.isArray(ids) && ids.length ? _info(a, ids[0]) : null, R = I && I.s ? I.s.rows : [], ix = []; R.forEach(function (r, k) { if (ids.indexOf(r.id) !== -1) ix.push(k); });
        for (var k = 1; k < ix.length; k++) if (ix[k] !== ix[k - 1] + 1) return [R[ix[k - 1]].name + ' (row ' + (ix[k - 1] + 1) + ')', R[ix[k]].name + ' (row ' + (ix[k] + 1) + ')'];
        return null;
    }
    function _saveIds(a) { var ids = a.sel(); return ids && ids.length ? ids.slice() : P0.ids; }
    function _saveRows(a, ids) { var I = Array.isArray(ids) && ids.length ? _info(a, ids[0]) : null; return I && I.s ? I.s.rows.filter(function (r) { return ids.indexOf(r.id) !== -1; }) : []; }
    function _saveHtml(a, ids) {
        var F = a.fmt, rows = _saveRows(a, ids);
        if (!rows.length) return '<p class="wsb-hint">The rows are no longer there.</p>';
        return '<p class="wsb-hint">' + esc(_pl(F, rows.length, 'row', 'rows') + ': ' + rows.slice(0, 6).map(function (r) { return r.name; }).join(', ') + (rows.length > 6 ? ' and ' + (rows.length - 6) + ' more' : '')) + '. Kept in the library of this device, without serial numbers.</p><div class="wsb-moveto">' +
            (_saveGap(a, ids) ? '<div class="wsb-v wsb-v-bad" style="flex-basis:100%">' + esc('\u2717 The rows of an assembly must follow each other. Between ' + _saveGap(a, ids).join(' and ') + ' there are rows that are not selected.') + '</div>' : '') +
            _cell('Name of the assembly', 'asmname', P0.nm, { ph: 'For example: tail pipe assembly' }) + _btn(P0.ask ? 'Replace the kept one' : 'Keep', 'asmkeep') + '</div>';
    }
    function _saveAct(name, el, a, ids) {
        if (name !== 'asmkeep') return false;
        var box = el.closest('[data-wsb-ext]') || el.parentNode, inp = box.querySelector('[data-k="asmname"]'), nm = String(inp.value || '').trim(), L = _lib(), r;
        ids = ids || P0.ids;
        var gap = _saveGap(a, ids);
        if (gap) { _bad(a, inp, 'The rows of an assembly must follow each other: select them without a gap between ' + gap.join(' and ') + '.'); return true; }
        if (!nm) { _bad(a, inp, 'Give it a name first.'); return true; }
        r = L.util.keep(a, 'asm', nm, _saveRows(a, ids), P0.ask === nm);
        if (!r.ok) { P0.nm = nm; if (r.conflict) { P0.ask = nm; el.textContent = 'Replace the kept one'; } _bad(a, inp, r.conflict ? 'The library already holds this name: press again to replace it, or type another name.' : r.error.text); return true; }
        P0.ask = null; P0.nm = '';
        a.close(); a.flash('\u201c' + r.item.name + '\u201d is kept: find it under Assembly in the library.', 'ok');
        L.render(a, 'model');
        return true;
    }

    var CSS = [
        '#wsb_root .wsb-rowp .wsb-f{margin-bottom:7px}#wsb_root .wsb-rowp .wsb-f-n:empty{display:none}#wsb_root .wsb-r-s:empty{display:none}#wsb_root .wsb-r-top{display:flex;justify-content:space-between;gap:6px;align-items:flex-start}#wsb_root .wsb-r-nav{display:flex;gap:3px;flex:0 0 auto}#wsb_root .wsb-r-nav .wsb-btn{padding:4px 8px}',
        '#wsb_root .wsb-r-code{font-size:11px;font-weight:600;color:var(--text2);border:1px solid var(--border-light);border-radius:4px;padding:0 5px;white-space:nowrap}#wsb_root .wsb-r-code:empty{display:none}',
        // top, length and bottom on one line, what is wrong with one of them under the line, over its full width
        '#wsb_root .wsb-r-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 6px;margin:0 0 6px}#wsb_root .wsb-r-3>.wsb-f{display:contents}#wsb_root .wsb-r-3 .wsb-f-l{grid-row:1;margin-bottom:3px}#wsb_root .wsb-r-3 :is(.wsb-in,.wsb-r-o){grid-row:2}#wsb_root .wsb-r-3 .wsb-f-n{grid-column:1/-1}' +
            '#wsb_root .wsb-r-3>.wsb-f:nth-child(1) :is(.wsb-f-l,.wsb-in,.wsb-r-o){grid-column:1}#wsb_root .wsb-r-3>.wsb-f:nth-child(2) :is(.wsb-f-l,.wsb-in){grid-column:2}#wsb_root .wsb-r-3>.wsb-f:nth-child(3) :is(.wsb-f-l,.wsb-r-o){grid-column:3}#wsb_root .wsb-r-o{font-size:13px;color:var(--text);padding:0 2px;align-self:center;font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis}#wsb_root .wsb-rowp .wsb-in{height:28px;padding:3px 8px;font-variant-numeric:tabular-nums}#wsb_root .wsb-rowp textarea.wsb-in{height:auto}#wsb_root .wsb-r-nom{margin:-3px 0 4px;min-height:1.4em}',
        '#wsb_root .wsb-r-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 8px;align-items:end}#wsb_root .wsb-r-2 .wsb-f{align-self:start}#wsb_root .wsb-r-all{margin:0 0 8px}#wsb_root .wsb-r-all .wsb-btn{font-size:11.5px;padding:4px 8px}',
        '#wsb_root .wsb-r-s[data-s="fit"]{border:1px solid var(--border);border-radius:8px;background:var(--bg1);padding:8px 9px;margin:0 0 10px}#wsb_root .wsb-r-s[data-s="fit"]:empty{display:none}',
        '#wsb_root .wsb-r-fh{display:flex;justify-content:space-between;gap:6px;font-size:12px;font-weight:600;color:var(--text)}#wsb_root .wsb-r-g{display:block;width:100%;height:auto;margin:5px 0 2px}',
        '#wsb_root .wsb-r-fk{display:flex;justify-content:space-between;gap:6px;font-size:11px;color:var(--text2);font-variant-numeric:tabular-nums}#wsb_root .wsb-r-dr{color:#f2a93b}',
        '#wsb_root .wsb-r-n{font-size:11.5px;line-height:1.4;color:var(--text2);margin:5px 0}#wsb_root .wsb-r-l{border:1px solid var(--border);border-radius:7px;padding:7px 8px;margin:0 0 7px;font-size:12px;color:var(--text)}#wsb_root .wsb-r-l .wsb-btns{margin:4px 0 0}',
        '#wsb_root .wsb-r-d{border-top:1px solid var(--border);margin:0}#wsb_root .wsb-r-d>summary{cursor:pointer;font-size:12px;font-weight:700;color:var(--text);padding:7px 0;list-style-position:inside}#wsb_root .wsb-r-d>summary{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#wsb_root .wsb-r-d>summary small{font-size:11.5px;font-weight:400;color:var(--text2);margin-left:8px}#wsb_root .wsb-r-db{padding:2px 0 8px}',
        '#wsb_root .wsb-rowp textarea.wsb-in{resize:vertical;min-height:44px}#wsb_root .wsb-rowp :is(summary,select,input,textarea):focus-visible{outline:2px solid var(--focus);outline-offset:1px}',
        '#wsb_root [data-wsb-ext="asmsave"] .wsb-moveto{align-items:flex-start;max-width:560px}#wsb_root [data-wsb-ext="asmsave"] .wsb-moveto .wsb-btn{margin-top:18px;padding-top:9px;padding-bottom:9px}#wsb_root .wsb-r-sep{border-top:1px solid var(--border);border-radius:0 0 6px 6px;margin-top:3px}#wsb_root .wsb-item[aria-disabled="true"]{opacity:.45;cursor:default}',
        '@media (pointer:coarse){#wsb_root .wsb-rowp .wsb-btn{min-height:40px}#wsb_root .wsb-r-nav .wsb-btn{min-width:44px}#wsb_root .wsb-r-d>summary{padding:12px 0}#wsb_root [data-wsb-ext="rowmenu"] .wsb-item{min-height:40px}}',
        '#wsb_root [data-wsb-ext="rowmenu"] .wsb-ext-b{display:flex;flex-direction:column;max-height:70vh;overflow-y:auto}@media (pointer:coarse){#wsb_root .wsb-rowp .wsb-in{height:36px}#wsb_root .wsb-r-3 .wsb-in{padding:3px 5px}#wsb_root .wsb-r-o{font-size:15px}}'
    ].join('\n');
    function _css() {
        var d = _doc();
        if (!d || typeof d.createElement !== 'function' || d.getElementById('wsb_css_row')) return;
        var s = d.createElement('style'); s.id = 'wsb_css_row'; s.textContent = CSS;
        (d.head || d.documentElement || d.body).appendChild(s);
    }

    var X = G.WTS_schem_ext = G.WTS_schem_ext || {};
    var row = { order: 10, slot: 'side', title: 'Selected row', html: html, bind: bind, render: render, act: act };
    row.key = 'row'; row.actions = function (a, name) { return _act(a, name, null) !== false; }; row.clipboard = function () { return P0.clip ? JSON.parse(JSON.stringify(P0.clip)) : null; };
    row.onModel = function (a, reason) { if (reason !== 'edit') P0.joints = {}; };          // another schematic: a list pasted for a row of the other one goes
    X.row = row;
    var menu = { order: 20, slot: 'menu:row', title: 'Row', html: _menuHtml, act: _menuAct, items: items };
    menu.key = 'rowmenu';
    X.rowmenu = menu;
    var save = { order: 30, slot: 'dialog', title: 'Save as assembly', html: function (a, ids) { P0.ids = ids; return _saveHtml(a, ids); }, act: function (name, el, a) { return _saveAct(name, el, a, P0.ids); },
        // the selection changed while the dialog was open: painted again with the rows that are selected now, and the name typed so far (flow1-6)
        render: function (a, why) {
            var ids = _saveIds(a), root = P0.saveRoot, inp = root && root.isConnected !== false ? root.querySelector('[data-k="asmname"]') : null;
            if (why === 'open' || !root || (inp && JSON.stringify(ids) === JSON.stringify(P0.ids) && why !== 'model')) return;
            var d = _doc(), act = d && inp === d.activeElement, at = act ? inp.selectionStart : 0;
            if (inp) P0.nm = String(inp.value || '');
            P0.ids = ids; P0.ask = null; root.innerHTML = _saveHtml(a, ids);
            if (act && (inp = root.querySelector('[data-k="asmname"]'))) { try { inp.focus(); inp.setSelectionRange(at, at); } catch (e) { /* a convenience */ } }
        },
        bind: function (root, a) {
            _css(); P0.saveRoot = root;
            if (root && typeof root.addEventListener === 'function') root.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target && ev.target.tagName === 'INPUT') { ev.preventDefault(); _saveAct('asmkeep', root.querySelector('[data-act="asmkeep"]'), a, P0.ids); } else if (ev.key === 'Escape') { ev.preventDefault(); a.close(); } });
        } };
    save.key = 'asmsave';
    X.asmsave = save;
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_schem_ext || {}, fails = [];
    if (!X.row || X.row.slot !== 'side' || ['html', 'bind', 'render', 'act'].some(function (k) { return typeof X.row[k] !== 'function'; })) fails.push('the row panel');
    if (!X.rowmenu || X.rowmenu.slot !== 'menu:row' || typeof X.rowmenu.items !== 'function') fails.push('the row menu');
    if (!X.asmsave || X.asmsave.slot !== 'dialog') fails.push('the keep dialog');
    if (fails.length && typeof console !== 'undefined') console.error('[schematic row panel self-test] FAILED: ' + fails.join(', '));
})();
