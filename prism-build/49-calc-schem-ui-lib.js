// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 page module — Well Schematic Builder: the library rail (WTS_schem_ext.lib)
// docs/WELL-SCHEMATIC-PLAN.md section 9 and section 15 'P2' (release 6.0). Loads before 49-calc-schem.js, which hosts it.
//
// PURPOSE
//   Everything that is put on a string by hand: quick buttons, the full catalogue with a search, the user's kept assemblies and own
//   templates (device library WTS_schem_lib.userLib), the string templates, a pipe form (size and weight, joints or length), a line form.
//   One click or tap adds; a drag with a mouse or pen puts the item at the depth under the pointer; the "…" button of an item, or a tap
//   on a touch screen, asks where: below the selected row, at the string end, or at a depth. No feature needs a drag (plan D10).
//
// RULES
//   - The model is changed only through WTS_schem.op.* and api.commit / api.dropAt; one action = one undo step. Previews and the
//     "what goes, what stays" list of a template are a dry run of the same operations.
//   - Where a click adds: below the last selected row of the active string, else at the string end. An item that does not end a string goes
//     above the rows that do (an entry guide, a shoe track); a hanger with nothing selected goes to the top. The line under the quick
//     buttons, the choice panel and the message after the change all say where.
//   - Nothing is invented (plan D7): a tool is added with blank OD / ID and the placeholder length of the catalogue; a size typed in the
//     search box ("7 packer") is kept as the nominal size of the tool. Pipe sizes come from WTS_tubulars only.
//   - Templates are listed through WTS_schem_lib.templateKeys() only (plan D12) and checked with WTS_schem_lib.fits().
//   - Session state only (open category, search text, recently used, form texts): nothing is stored here but the device library, by the
//     user's own action. No timers, no listener outside the module's own root, no fixed overlay.
//   - The rail is painted in blocks; a block whose markup is the same as last time is left alone, so a selection does not rebuild the
//     list and a field being typed in keeps its focus.
//
// PUBLIC (on the module object window.WTS_schem_ext.lib)
//   html(api) / bind(root, api) / render(api, why) / act(name, el, api)     the hooks of plan section 9 (slot 'rail')
//   openAt(api, rowId)     "insert below…": selects the row, opens the list and puts the cursor in the search box (row menu)
//   openPane(api, name)    'pipe' | 'asm' | 'tpl' | 'line' | ''
//   util                   {item, target, insertRows, placeRows, strip, extent, exportFile} — pure helpers the row module shares
//   test                   {state()}
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var EPS = 1e-6, SLOP = 6, SHOW_MAX = 40, RECENT_MAX = 6, EDGE = 26, DASH = '\u2014';
    var LINE_NAME = { hyd: 'Hydraulic control line', elec: 'Electric cable', fibre: 'Fibre-optic line', chem: 'Chemical injection line' };
    var CLAMP_NAME = { cross: 'Couplings', mid: 'Mid-joint', both: 'Both', none: 'None' };
    var STRING_KIND = { tubing: 'Tubing', work: 'Work string (drill pipe)' };

    // session state (never stored). f = the texts of the pane forms; pt = the kind of pointer of the press in progress
    var L0 = { pane: '', cat: '', q: '', open: null, pick: null, recent: [], f: {}, ask: null, note: null, drag: null, eat: false, pt: '', root: null, cache: {}, more: false };

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _doc() { return (typeof document !== 'undefined' && document) ? document : null; }
    function _S() { return G.WTS_schem && G.WTS_schem.op ? G.WTS_schem : null; }
    function _L() { return G.WTS_schem_lib && typeof G.WTS_schem_lib.entry === 'function' ? G.WTS_schem_lib : null; }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _copy(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
    function _n(F, v) { return F.fmt(v, 0, 0); }
    function _pl(F, n, one, many) { return _n(F, n) + ' ' + (n === 1 ? one : many); }
    function _str(M, sid) { var a = (M && M.strings) || []; for (var i = 0; i < a.length; i++) if (a[i].id === sid) return a[i]; return null; }
    function _active(a) { var M = a.M(); return M ? _str(M, a.sid()) : null; }
    function _err(code, text) { return { ok: false, error: { code: code, text: text } }; }

    // ── shared helpers (pure: a model in, an operation result out) ─────────────────────────────────────────
    // the row spec of a catalogue entry: the entry's own drawing options, and a size typed with the name as the nominal size (blank OD / ID)
    function item(e, size_in) {
        var it = { kind: e.key }, o = e.opts ? _copy(e.opts) : {}, any = Object.keys(o).length > 0;
        if (_fin(size_in) && !e.pipe) { o.size_in = size_in; any = true; }
        if (any) it.opts = o;
        return it;
    }
    // where a row goes: → {i, how:'below'|'above'|'end'|'top', row}  (how 'above' = above the end item `row`)
    function target(M, sid, sel, e) {
        var S = _S(), s = _str(M, sid);
        if (!S || !s) return null;
        var n = s.rows.length, last = -1, inf = function (r) { return S.kindInfo(r.kind, s.role); };
        s.rows.forEach(function (r, i) { if ((sel || []).indexOf(r.id) !== -1) last = i; });
        var ends = !!(e && e.end === 'bot'), top = !!(e && e.end === 'top'), stop = n;
        if (!ends) {
            if (e && e.floatEq) { while (stop > 0 && inf(s.rows[stop - 1]).endItem) stop--; }
            else stop = n - (typeof S.endAssembly === 'function' ? S.endAssembly(s) : 0);
        }
        if (last < 0 && top) return { i: 0, how: 'top', row: null };
        if (last >= 0 && last + 1 <= stop) return { i: last + 1, how: 'below', row: s.rows[last] };
        if (stop < n) return { i: stop, how: 'above', row: s.rows[stop] };
        return { i: n, how: 'end', row: null };
    }
    function targetText(M, sid, t) {
        var s = _str(M, sid), k = (t && t.row && s) ? s.rows.indexOf(t.row) + 1 : 0;
        if (!t || !s) return '';
        if (t.how === 'below') return 'below row ' + k + ', ' + t.row.name;
        if (t.how === 'above') return 'above row ' + k + ', ' + t.row.name + ', which ends the string';
        return t.how === 'top' ? 'at the top of ' + s.name : 'at the end of ' + s.name;
    }
    // rows into a string at index i as one step; tag = a group name, null = no group. One row without a group is a plain insert.
    function insertRows(M, sid, i, rows, tag, o) {
        var S = _S(), r;
        if (!S) return _err('BAD_KIND', 'The schematic engine is not loaded.');
        if (tag == null && rows.length === 1) return S.op.insertRow(M, sid, i, rows[0], o);
        var t = tag == null ? 'inserting' : freeTag(_str(M, sid), tag);
        r = S.op.insertAssembly(M, sid, i, rows, t, o);
        if (!r.ok || tag != null) return r;
        var u = S.op.ungroup(r.M, sid, t);
        return u.ok ? { ok: true, M: u.M, sel: r.sel, notes: r.notes } : r;
    }
    // a second set of the same name on one string is "Name (2)": two groups stay two groups
    function freeTag(s, tag) {
        var used = {}, base = String(tag).slice(0, 34), t = String(tag).slice(0, 40), k = 2;
        ((s && s.rows) || []).forEach(function (r) { if (r.grp) used[r.grp] = 1; });
        while (used[t] === 1) t = base + ' (' + (k++) + ')';
        return t;
    }
    // rows at a depth, by the one placement rule: a stand-in of the same total length is placed (it finds the place and what gives way),
    // then the rows take its place. The notes are the stand-in's, with the row numbers below it counted on.
    function placeRows(M, sid, md, rows, tag, name, o) {
        var S = _S(), L = 0;
        if (!S) return _err('BAD_KIND', 'The schematic engine is not loaded.');
        rows.forEach(function (r) { L += _fin(r.len_ft) ? r.len_ft : 0; });
        var p = S.op.placeAt(M, sid, { kind: 'tool', name: name, len_ft: L }, md, o);
        if (!p.ok) return p;
        var id = p.sel[0], s = _str(p.M, sid), i = -1, push = { fmt: o && o.fmt, mode: 'push' };
        s.rows.forEach(function (r, k) { if (r.id === id) i = k; });
        var ins = insertRows(p.M, sid, i + 1, rows, tag, push); if (!ins.ok) return ins;
        var del = S.op.deleteRows(ins.M, sid, [id], push); if (!del.ok) return del;
        var add = _str(del.M, sid).rows.length - s.rows.length;
        var notes = p.notes.map(function (n) {
            var x = _copy(n);
            x.text = x.text.replace(/\(row (\d+)\)/g, function (all, k) { return +k > i + 1 ? '(row ' + (+k + add) + ')' : all; });
            return x;
        }).concat(ins.notes.filter(function (n) { return n.code === 'NOMINAL_LEN'; }));
        return { ok: true, M: del.M, sel: ins.sel.filter(function (x) { return !!S.find(del.M, x); }), notes: notes };
    }
    // rows as they are copied or kept: no id, no group, no serial number (a serial number belongs to one part)
    function strip(rows) { return rows.map(function (r) { var c = _copy(r); delete c.id; delete c.grp; delete c.serial; return c; }); }
    // top and bottom of a set of rows in a model
    function extent(M, sid, ids) {
        var S = _S(), d = S && M ? S.depths(M, null).byString[sid] : null, t = null, b = null;
        if (d) d.rows.forEach(function (x) { if (ids.indexOf(x.id) !== -1) { if (t === null) t = x.top; b = x.bot; } });
        return t === null ? null : { top: t, bot: b };
    }

    // ── small drawings: the entry's own symbol between two pipe stubs ──────────────────────────────────────
    var THUMB = {}, NS = 'http:' + '//www' + '.w3.org/2000/svg';
    function _svg(w, h, body) { return '<svg xmlns="' + NS + '" viewBox="0 0 ' + w + ' ' + h + '" width="30" height="34" aria-hidden="true" focusable="false">' + body + '</svg>'; }
    function thumb(e) {
        var D = G.WTS_schem_draw, sym = e && e.sym;
        if (e && e.line) {
            var col = { hyd: '#58a6ff', elec: '#f0883e', fibre: '#bc8cff', chem: '#3fb950' }[e.line];
            return _svg(30, 34, '<path d="M11 2V32M19 2V32" stroke="#8f99a6" stroke-width="1.5" fill="none"/><path d="M23 2V26" stroke="' + col + '" stroke-width="2.4" fill="none"/><circle cx="23" cy="27" r="2.6" fill="' + col + '"/>');
        }
        if (!D || typeof D.symbol !== 'function' || !sym) return _svg(30, 34, '');
        var k = sym + '|' + JSON.stringify(e.opts || null);
        if (THUMB[k]) return THUMB[k];
        var inf = (D.symbolInfo && D.symbolInfo[sym]) || {}, h = Math.max(20, Math.min(64, (_fin(inf.minH) ? inf.minH : 24) * 1.25)), wide = !!inf.wide, rc = wide ? 9 : 14, W = wide ? 72 : 32, cx = W / 2, top = 5, out = '';
        try {
            if (!wide && e.end !== 'top') out += '<path d="M' + (cx - 6) + ' 0V' + top + 'M' + (cx + 6) + ' 0V' + top + '" stroke="#8f99a6" stroke-width="1.4" fill="none"/>';
            if (!wide && e.end !== 'bot') out += '<path d="M' + (cx - 6) + ' ' + (top + h) + 'v5M' + (cx + 6) + ' ' + (top + h) + 'v5" stroke="#8f99a6" stroke-width="1.4" fill="none"/>';
            out += D.symbol(sym, { cx: cx, y0: top, y1: top + h, ro: 6, ri: 4.4, rc: rc, theme: 'dark', state: '', opts: e.opts || {}, uid: 'wsbl-' });
        } catch (x) { out = ''; }
        THUMB[k] = _svg(W, h + 10, out);
        return THUMB[k];
    }
    var ICON = {
        asm: '<rect x="9" y="4" width="12" height="7" rx="1.5" fill="#1d7d77" stroke="#7fe0d6"/><rect x="11" y="12" width="8" height="9" fill="#8f99a6" stroke="#d9dfe6"/><rect x="7" y="22" width="16" height="7" rx="1.5" fill="#1d7d77" stroke="#7fe0d6"/><path d="M4 3V30" stroke="#f2a93b" stroke-width="1.6"/>',
        tpl: '<rect x="4" y="3" width="22" height="28" rx="2" fill="none" stroke="#8f99a6" stroke-dasharray="3 2"/><path d="M13 5V29M17 5V29" stroke="#d9dfe6" stroke-width="1.4"/><rect x="10" y="9" width="10" height="4" fill="#1d7d77" stroke="#7fe0d6"/><rect x="8" y="19" width="14" height="5" fill="#1d7d77" stroke="#7fe0d6"/>'
    };
    function icon(k) { return _svg(30, 34, ICON[k] || ''); }

    // ── quick buttons ──────────────────────────────────────────────────────────────────────────────────────
    // [label, 'add', entry key] adds; [label, 'pipe' | 'asm' | 'tpl' | 'line', …] opens a form; [label, 'cat', category, entry key] opens a list
    var QUICK = {
        tubing: [['Tubing', 'pipe', '', 'tubing'], ['Packer', 'add', 'packer'], ['Valve', 'add', 'sssv'], ['Mandrel', 'add', 'spm'], ['Nipple', 'add', 'nipple'], ['Sleeve', 'add', 'sleeve'], ['Screen', 'add', 'screen'],
                 ['Lift', 'cat', 'lift', 'espump'], ['Test tools', 'cat', 'testing', 'tester'], ['Assembly', 'asm'], ['Template', 'tpl'], ['Line', 'line', '', 'ctlline']],
        work: [['Pipe', 'pipe', '', 'dp'], ['Test packer', 'add', 'testpkr'], ['Tester', 'add', 'tester'], ['Circ. valve', 'add', 'circval'], ['Gauges', 'add', 'carrier'], ['Jar', 'add', 'jar'], ['Slip joint', 'add', 'slipjt'],
               ['Guns', 'add', 'tcp'], ['Test tools', 'cat', 'testing', 'sampler'], ['Assembly', 'asm'], ['Template', 'tpl'], ['Line', 'line', '', 'ctlline']],
        casing: [['Pipe', 'pipe', '', 'casing'], ['Shoe', 'add', 'shoe'], ['Collar', 'add', 'collar'], ['Centralizer', 'add', 'centralizer'], ['Hanger', 'add', 'changer'], ['Liner hanger', 'add', 'linerhanger'],
                 ['Stage collar', 'add', 'stagecollar'], ['Crossover', 'add', 'xover'], ['Assembly', 'asm']]
    };
    // for a string inside the tubing (plan section 19): what holds it and what ends it, never a production packer or a sleeve
    QUICK.inner = [['Tubing', 'pipe', '', 'tubing'], ['Hang-off packer', 'add', 'hangpack'], ['Hang-off tool', 'add', 'hangslip'], ['Nipple', 'add', 'nipple'], ['Mule shoe', 'add', 'muleshoe'], ['Assembly', 'asm'], ['Template', 'tpl']];
    QUICK.innerwork = [['Pipe', 'pipe', '', 'ct'], ['Check valve', 'add', 'checkv'], ['Disconnect', 'add', 'onoff'], ['Nozzle', 'add', 'nozzle'], ['Gauges', 'add', 'carrier'], ['Assembly', 'asm'], ['Template', 'tpl']];
    // an injection string (release 6.1): what ends it; no template is made for one
    QUICK.inject = [['Pipe', 'pipe', '', 'ct'], ['Check valve', 'add', 'checkv'], ['Nozzle', 'add', 'nozzle'], ['Assembly', 'asm']];
    function _group(s) { return !s ? 'tubing' : (s.role === 'casing' ? 'casing' : (s.in ? (s.inject ? 'inject' : s.kind === 'work' ? 'innerwork' : 'inner') : (s.kind === 'work' ? 'work' : 'tubing'))); }
    function _quickHtml(a) {
        var L = _L(), s = _active(a);
        return '<div class="wsb-l-q" role="group" aria-label="Quick add">' + QUICK[_group(s)].map(function (q) {
            var add = q[1] === 'add', e = L.entry(add ? q[2] : q[3]), on = (q[1] === 'cat' && L0.cat === q[2] && _isOpen()) || (!add && q[1] !== 'cat' && L0.pane === q[1]);
            return '<button type="button" class="wsb-l-t" data-act="' + (add ? 'libadd' : (q[1] === 'cat' ? 'libcat' : 'libpane')) + '" data-v="' + (add || q[1] === 'cat' ? q[2] : q[1]) + '"' +
                (add ? ' data-drag="e:' + q[2] + '" aria-label="Add ' + esc(e ? e.name : q[0]) + '" title="' + esc(e ? e.name : q[0]) + ': click to add, or drag onto the drawing"'
                     : ' aria-expanded="' + on + '" aria-label="' + esc(q[0]) + ': open the ' + (q[1] === 'cat' ? 'list' : 'choices') + '"') + '>' +
                (q[1] === 'asm' || q[1] === 'tpl' ? icon(q[1]) : (e ? thumb(e) : '')) + '<span>' + esc(q[0]) + (add ? '' : '<i>\u2026</i>') + '</span></button>';
        }).join('') + '</div>';
    }
    // where it goes: at the depth typed here, else where the rule puts it, in words
    function _atText(a) { return String(_f('libmd', '')).trim(); }
    function _whereHtml(a) {
        var M = a.M(), s = _active(a), F = a.fmt, tx = _atText(a), md = tx === '' ? null : _depthOf(a, tx), bad = tx !== '' && (md === null || md > MAX_FT);
        if (!s) return '<p class="wsb-l-w">No string is active: start one first, then add to it.</p>';
        return '<label class="wsb-l-at"><b>At depth</b><input type="text" class="wsb-in" data-k="libmd" inputmode="decimal" data-no-decimal-comma autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="24" aria-label="Depth of the next item (' + F.lab('length', 'ft') + ')" title="Also ' + (F.metric() ? '2010 m' : '6700 ft or 2010 m') + '"' + (bad ? ' aria-invalid="true"' : '') + ' placeholder="blank" value="' + esc(tx) + '"><span>' + F.lab('length', 'ft') + '</span></label>' +
            '<p class="wsb-l-w' + (bad ? ' wsb-l-bad' : '') + '">' + (bad ? esc(_badDepth(a)) : (md !== null ? 'Press an item: its top goes to ' + esc(F.depth(md)) + ' on ' + esc(s.name) + '.' : 'Adds ' + esc(targetText(M, s.id, target(M, s.id, a.sel(), null))) + '.')) + '</p>';
    }

    // ── the forms ──────────────────────────────────────────────────────────────────────────────────────────
    function _sel(label, k, opts, val, o) {        // opts: [value, text] or {group, list}
        o = o || {};
        var one = function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(val) ? ' selected' : '') + (x[2] ? ' disabled' : '') + '>' + esc(x[1]) + '</option>'; };
        return '<label class="wsb-f"><span class="wsb-f-l">' + esc(label) + '</span><select class="wsb-in" data-k="' + esc(k) + '" aria-label="' + esc(o.aria || label) + '">' + opts.map(function (x) {
            return x.group ? '<optgroup label="' + esc(x.group) + '">' + x.list.map(one).join('') + '</optgroup>' : one(x);
        }).join('') + '</select></label>';
    }
    // sizes and weights of the pipe table, one group per size; the weight in the display unit
    function sizeOptions(a, table) {
        var F = a.fmt, L = _L();
        return (table ? L.sizes(table) : []).map(function (z) {
            return { group: z.name, list: z.weights.map(function (w) {
                var p = L.pipeSpec(z.od_in, w, table);
                return [z.od_in + '|' + w, z.name + '  ' + F.fmt(F.dv(w, 'linearMass'), 1, 2) + ' ' + F.lab('linearMass', 'lb/ft') + (p && _fin(p.id_in) ? ', ID ' + F.dia(p.id_in) : '')];
            }) };
        });
    }
    function sizeOf(v, table) { var m = /^([\d.]+)\|([\d.]+)$/.exec(String(v || '')); return m ? _L().pipeSpec(+m[1], +m[2], table) : null; }
    function _f(k, d) { return _own(L0.f, k) ? L0.f[k] : (d == null ? '' : d); }
    function _noteHtml(k) { return L0.note && L0.note.k === k ? '<p class="wsb-l-n wsb-f-err" role="alert">' + esc(L0.note.text) + '</p>' : ''; }
    function _head(title) { return '<div class="wsb-l-h"><b>' + esc(title) + '</b><button type="button" class="wsb-l-x" data-act="libpane" data-v="" aria-label="Close ' + esc(title) + '">\u00d7</button></div>'; }

    function _pipeKinds(s) {
        var L = _L(), g = _group(s), ks = g === 'casing' ? ['casing', 'liner', 'slotliner'] : ['tubing', 'dp', 'hwdp', 'dc', 'slotliner', 'rods'];
        if (s && s.pipe && s.pipe.kind && ks.indexOf(s.pipe.kind) === -1 && L.entry(s.pipe.kind)) ks.unshift(s.pipe.kind);
        Object.keys(L.ENTRIES).forEach(function (k) { var e = L.ENTRIES[k]; if (e.pipe && e.roles.indexOf(g === 'casing' ? 'casing' : 'tubing') !== -1 && ks.indexOf(k) === -1) ks.push(k); });
        return ks.filter(function (k) { return !!L.entry(k); });
    }
    function _pipeKind(s) { var v = _f('p_kind', ''), ks = _pipeKinds(s); return ks.indexOf(v) !== -1 ? v : ((s && s.pipe && ks.indexOf(s.pipe.kind) !== -1) ? s.pipe.kind : ks[0]); }
    function _pipeHtml(a) {
        var L = _L(), F = a.fmt, ui = a.ui, s = _active(a), k = _pipeKind(s), e = L.entry(k), P = (s.pipe && s.pipe.kind === k) ? s.pipe : null, opts = [], val = _own(L0.f, 'p_size') ? L0.f.p_size : null;
        if (P && (_fin(P.od_in) || P.kind)) opts.push(['same', 'As the string' + (_fin(P.od_in) ? ': ' + F.sizeName(P.od_in) + (_fin(P.wt_ppf) ? '  ' + F.fmt(F.dv(P.wt_ppf, 'linearMass'), 1, 2) + ' ' + F.lab('linearMass', 'lb/ft') : '') : '')]);
        opts.push(['', e.table ? 'Size not known yet' : 'Size: enter it in the row panel']);
        opts = opts.concat(sizeOptions(a, e.table));
        if (val === null) val = P ? 'same' : '';
        var jt = P && _fin(P.jt_ft) ? F.cellDepth(P.jt_ft) : '';
        return _head('Add pipe') + _sel('Pipe', 'p_kind', _pipeKinds(s).map(function (x) { return [x, L.entry(x).name]; }), k) + _sel('Size and weight', 'p_size', opts, val) +
            '<div class="wsb-l-2">' + ui.field('Length or joints', _f('p_len', ''), { k: 'p_len', maxlength: 24, placeholder: F.metric() ? '10 jts or 95 m' : '10 jts or 310 ft' }) +
            ui.field('Joint length (' + F.lab('length', 'ft') + ')', _f('p_jt', jt), { k: 'p_jt', maxlength: 24, placeholder: 'blank' }) + '</div>' + _noteHtml('pipe') +
            '<div class="wsb-btns">' + ui.btn('Add the pipe', 'libpipego', { pri: true }) + '</div>';
    }
    function _startHtml(a) {
        var L = _L(), F = a.fmt, ui = a.ui, k = _f('s_kind', 'tubing'), table = k === 'work' ? 'drillpipe' : 'tubing';
        return '<div class="wsb-l-h"><b>Start a string</b></div>' + _sel('String', 's_kind', [['tubing', STRING_KIND.tubing], ['work', STRING_KIND.work]], k) +
            _sel('Size and weight', 's_size', [['', 'Pick a size']].concat(sizeOptions(a, table)), _f('s_size', '')) +
            '<div class="wsb-l-2">' + ui.field('Bottom depth (' + F.lab('length', 'ft') + ')', _f('s_bot', ''), { k: 's_bot', maxlength: 24, placeholder: F.metric() ? '3000' : '9800' }) +
            ui.field('Joint length (' + F.lab('length', 'ft') + ')', _f('s_jt', ''), { k: 's_jt', maxlength: 24, placeholder: 'blank' }) + '</div>' + _noteHtml('start') +
            '<div class="wsb-btns">' + ui.btn('Start the string', 'libstart', { pri: true }) + '</div>';
    }
    // the choice panel of one item: below the selected row, at the string end, at a depth; with the depths it would take
    function _pickHtml(a) {
        var p = L0.pick, src = p ? _source(p.src) : null, F = a.fmt, ui = a.ui, M = a.M(), s = _active(a);
        if (!src || !s) return '';
        var t = target(M, s.id, a.sel(), src.e), tEnd = target(M, s.id, [], src.e), dry = _dry(a, src, t), ex = dry && dry.ok ? extent(dry.M, s.id, dry.sel) : null, h = _head(src.name);
        h += '<div class="wsb-btns wsb-l-c">' + ui.btn(targetText(M, s.id, t).replace(/^./, function (c) { return c.toUpperCase(); }), 'libhere', { pri: true });
        if (tEnd.i !== t.i) h += ui.btn('At the ' + (tEnd.how === 'top' ? 'top' : 'end') + ' of ' + s.name + (tEnd.how === 'above' ? ' (above the ' + tEnd.row.name + ')' : ''), 'libend');
        h += '</div>' + (ex ? '<p class="wsb-l-n">There it reaches from ' + esc(F.depth(ex.top)) + ' to ' + esc(F.depth(ex.bot)) + '.</p>' : '');
        h += '<div class="wsb-moveto">' + ui.field('Or its top at a depth (' + F.lab('length', 'ft') + ')', _f('at', ''), { k: 'at', maxlength: 24 }) + ui.btn('Place', 'libat') + '</div>' + _noteHtml('at');
        return h;
    }
    function _lineRows(s, kind) { var L = _L(); return !s ? [] : s.rows.map(function (r, i) { return { r: r, n: i + 1 }; }).filter(function (x) { var e = L.entry(x.r.kind); return !!e && e.endOfLine === kind; }); }
    function _lineKind(a, s) {
        var v = _f('ln_kind', ''), L = _L(), sel = a.sel(), k = '';
        if (_own(LINE_NAME, v)) return v;
        if (s) s.rows.forEach(function (r) { var e = L.entry(r.kind); if (e && e.endOfLine && (!k || sel.indexOf(r.id) !== -1)) k = e.endOfLine; });
        return k || 'hyd';
    }
    // the size of the line and the opening pressure of its injection valve (release 6.1), all optional
    var LINE_NUM = [['ln_od', 'od_in', 'OD', 'lengthSmall', 'in'], ['ln_id', 'id_in', 'ID', 'lengthSmall', 'in'], ['ln_set', 'set_psi', 'Injection valve opens at', 'pressure', 'psi']];
    function _lineNums(k) { return _S().INJECT !== 1 ? [] : LINE_NUM.filter(function (z) { return z[1] !== 'set_psi' || k === 'chem'; }); }
    function _lineNumHtml(a, k) {
        var F = a.fmt, n = _lineNums(k), f = function (z) { return a.ui.field(z[2] + ' (' + F.lab(z[3], z[4]) + ', optional)', _f(z[0], ''), { k: z[0], maxlength: 24 }); };
        return !n.length ? '' : '<div class="wsb-l-2">' + f(n[0]) + f(n[1]) + '</div>' + (n[2] ? f(n[2]) : '');
    }
    // a typed size or pressure: a bare number is in the display unit
    function _lineRead(F, z, t) { var q = F.qty(t, z[3]), p = q || z[3] !== 'lengthSmall' ? null : F.parseSize(t), v = q && q.cat === z[3] ? q.v : (p ? p.in : null); return _fin(v) && v > 0 ? v : null; }
    function _lineHtml(a) {
        var M = a.M(), s = _active(a), ui = a.ui, k = _lineKind(a, s), rows = _lineRows(s, k), sel = a.sel(), to = _f('ln_to', ''), h = _head('Add a line or cable');
        var has = {}; (M.lines || []).forEach(function (l) { if (l.kind === k) has[l.toRow] = 1; });
        if (!rows.some(function (x) { return x.r.id === to; })) { to = ''; rows.forEach(function (x) { if (sel.indexOf(x.r.id) !== -1) to = x.r.id; }); if (!to) rows.forEach(function (x) { if (!to && !has[x.r.id]) to = x.r.id; }); if (!to && rows.length) to = rows[0].r.id; }
        h += _sel('Line', 'ln_kind', Object.keys(LINE_NAME).map(function (x) { return [x, LINE_NAME[x]]; }), k);
        if (!rows.length) {
            var L = _L(), ex = Object.keys(L.ENTRIES).filter(function (x) { return L.ENTRIES[x].endOfLine === k; }).slice(0, 3).map(function (x) { return L.ENTRIES[x].name.replace(/ \(.*$/, '').toLowerCase(); });
            return h + '<p class="wsb-l-n">Nothing on ' + esc(s.name) + ' takes this kind of line. Add its tool first' + (ex.length ? ', for example a ' + esc(ex.filter(function (x, i) { return ex.indexOf(x) === i; }).join(', a ')) : '') + '.</p>';
        }
        h += _sel('Ends at', 'ln_to', rows.map(function (x) { return [x.r.id, 'Row ' + x.n + ': ' + x.r.name + (has[x.r.id] ? ' (has one)' : '')]; }), to) +
            '<div class="wsb-l-2">' + _sel('Side', 'ln_side', [['L', 'Left'], ['R', 'Right']], _f('ln_side', 'L')) + ui.field('Channels', _f('ln_ch', '1'), { k: 'ln_ch', maxlength: 3 }) + '</div>' +
            _sel('Protectors', 'ln_clamp', Object.keys(CLAMP_NAME).map(function (x) { return [x, CLAMP_NAME[x]]; }), _f('ln_clamp', 'cross')) + _lineNumHtml(a, k) + _noteHtml('line') +
            '<div class="wsb-btns">' + ui.btn('Add the line', 'liblinego', { pri: true, v: to }) + '</div>';
        return h;
    }

    // ── kept assemblies ────────────────────────────────────────────────────────────────────────────────────
    function _selRows(a) { var s = _active(a), sel = a.sel(); return s ? s.rows.filter(function (r) { return sel.indexOf(r.id) !== -1; }) : []; }
    function _lenOf(rows) { return rows.reduce(function (x, r) { return x + (_fin(r.len_ft) ? r.len_ft : 0); }, 0); }
    function _libFoot(a, type) {
        var ui = a.ui, n = _L().userLib.list().length, h = '<details class="wsb-l-d" data-d="lib"' + (L0.more ? ' open' : '') + '><summary>Library file</summary><div class="wsb-btns">' + ui.btn('Export', 'libexport', { disabled: !n, aria: 'Export the library as a file' }) +
            '<label class="wsb-btn wsb-l-file">Import\u2026<input type="file" accept=".json,application/json,text/plain" data-k="libfile" aria-label="Import a library file"></label></div>' +
            '<label class="wsb-f"><span class="wsb-f-l">Or paste the text of a library file</span><textarea class="wsb-in" rows="2" data-k="libtext" data-no-decimal-comma spellcheck="false" aria-label="Text of a library file">' + esc(_f('libtext', '')) + '</textarea></label>' +
            '<div class="wsb-btns">' + ui.btn('Import the text', 'libimport') + '</div>';
        if (L0.ask && L0.ask.t === 'import') h += '<p class="wsb-l-n">The library already holds ' + esc(L0.ask.names.slice(0, 4).join(', ')) + (L0.ask.names.length > 4 ? ' and ' + (L0.ask.names.length - 4) + ' more' : '') + '.</p><div class="wsb-btns">' +
            ui.btn('Replace', 'libimpans', { v: 'replace' }) + ui.btn('Keep mine', 'libimpans', { v: 'keep' }) + ui.btn('Add both', 'libimpans', { v: 'both' }) + '</div>';
        return h + _noteHtml('import') + '<p class="wsb-l-n">Kept on this device (' + _pl(a.fmt, n, 'item', 'items') + ' of ' + _L().userLib.MAX_ITEMS + ').</p></details>';
    }
    function _ownItem(a, it) {
        var F = a.fmt, ui = a.ui, asm = it.type === 'asm', s = _active(a), h = '<div class="wsb-l-r wsb-l-own"><button type="button" class="wsb-l-e" data-act="' + (asm ? 'libadd' : 'libtpl') + '" data-v="' + (asm ? 'u:' : '') + esc(it.id) + '"' +
            (asm ? ' data-drag="u:' + esc(it.id) + '" aria-label="Add ' + esc(it.name) + '"' : ' aria-label="Use the template ' + esc(it.name) + '"') + (s ? '' : ' aria-disabled="true"') + '>' + icon(it.type) +
            '<span class="wsb-l-en">' + esc(it.name) + '<small>' + esc(_pl(F, it.rows.length, 'row', 'rows') + ', ' + F.len(_lenOf(it.rows))) + '</small></span></button>';
        if (asm) h += '<button type="button" class="wsb-l-m" data-act="libpick" data-v="u:' + esc(it.id) + '" aria-label="Choose where to add ' + esc(it.name) + '">\u2026</button>';
        h += '<button type="button" class="wsb-l-m" data-act="libedit" data-v="' + esc(it.id) + '" aria-label="Rename or remove ' + esc(it.name) + '" aria-expanded="' + !!(L0.ask && L0.ask.t === 'edit' && L0.ask.id === it.id) + '">\u270e</button></div>';
        if (L0.ask && L0.ask.t === 'edit' && L0.ask.id === it.id) {
            h += '<div class="wsb-l-ed">' + ui.field('Name', _f('ren', it.name), { k: 'ren', maxlength: 80 }) + _noteHtml('edit') + '<div class="wsb-btns">' + ui.btn('Rename', 'librename', { v: it.id }) +
                ui.btn(L0.ask.sure ? 'Press again to remove' : 'Remove', 'libremove', { v: it.id }) + '</div></div>';
        }
        return h;
    }
    function _saveHtml(a, type, rows, title, hint) {
        var ui = a.ui, h = '';
        if (!rows.length) return '<p class="wsb-l-n">' + esc(hint) + '</p>';
        h += '<div class="wsb-moveto">' + ui.field(title, _f('save_' + type, ''), { k: 'save_' + type, maxlength: 80, placeholder: 'Name' }) + ui.btn('Keep', 'libsave', { v: type }) + '</div>';
        if (L0.ask && L0.ask.t === 'save' && L0.ask.type === type) h += '<p class="wsb-l-n">The library already holds \u201c' + esc(L0.ask.name) + '\u201d.</p><div class="wsb-btns">' + ui.btn('Replace it', 'libsaverep', { v: type }) + '</div>';
        return h + _noteHtml('save_' + type);
    }
    function _asmHtml(a) {
        var list = _L().userLib.list('asm'), rows = _selRows(a), h = _head('Kept assemblies');
        h += list.length ? list.map(function (it) { return _ownItem(a, it); }).join('') : '<p class="wsb-l-n">Nothing kept yet. An assembly is a set of rows you use again: select its rows, give it a name and keep it.</p>';
        h += _saveHtml(a, 'asm', rows, 'Keep the ' + (rows.length === 1 ? 'selected row' : _pl(a.fmt, rows.length, 'selected row', 'selected rows')) + ' as', 'To keep one, select its rows in the drawing or the tally first.');
        return h + _libFoot(a);
    }

    // ── string templates ───────────────────────────────────────────────────────────────────────────────────
    function _tplBottom(a, s) {
        var F = a.fmt, t = String(_f('t_bot', '')).trim(), S = _S(), M = a.M(), d = S.depths(M, null);
        if (t !== '') { var q = F.qty(t, 'length'); return q && q.cat === 'length' && q.v > 0 ? q.v : NaN; }
        return s.rows.length ? d.byString[s.id].bot : null;
    }
    function _tplDry(a, id, bot) {        // the replacement as a dry run: an operation result
        var S = _S(), L = _L(), M = a.M(), s = _active(a), F = a.fmt;
        if (/^t:/.test(id)) {
            var o = _fin(bot) ? { bottom_ft: bot, fmt: F } : { fmt: F }, x = s.in && s.rows.length ? S.innerOf(M, s.id, null) : null;
            if (x) o.hang = x.hang.how === 'none' && x.hang.rowId ? (s.rows[0].kind === 'hangslip' ? 'open' : 'sealed') : x.hang.how;       // a string inside the tubing goes on hanging as it does now: a template never turns an open hang-off into one that seals
            return S.op.applyTemplate(M, s.id, id.slice(2), o);
        }
        var rows = L.userLib.templateRows(id, M, s.id, _fin(bot) ? { bottom_ft: bot } : {});
        if (!rows) return _err('BAD_LEN', 'This template does not fit that bottom depth: its tools are longer than the string, or it has no free run of pipe to adjust.');
        var r = { ok: true, M: M, notes: [] }, notes = [];
        if (s.rows.length) { r = S.op.deleteRows(M, s.id, s.rows.map(function (x) { return x.id; }), { mode: 'push', fmt: F }); if (!r.ok) return r; notes = r.notes.filter(function (n) { return n.code === 'LINE_REMOVED'; }); }
        // an own template brings its pipe: the pipe of the string follows it, so the record and the rows say the same (flow2-4)
        var np = _tplPipe(id), up = np ? S.op.updateString(r.M, s.id, { pipe: np }, { fmt: F }) : null;
        if (up) { if (!up.ok) return up; r = up; }
        var ins = insertRows(r.M, s.id, 0, rows, null, { mode: 'push', fmt: F });
        return ins.ok ? { ok: true, M: ins.M, sel: ins.sel, notes: notes.concat(ins.notes.filter(function (n) { return n.code === 'NOMINAL_LEN'; })) } : ins;
    }
    // the pipe of an own template: the run with the most length that has a size; null when none has one (its runs then take the pipe of the string)
    function _tplPipe(id) {
        var L = _L(), t = /^t:/.test(id) ? null : L.userLib.get(id), b = null;
        ((t && t.rows) || []).forEach(function (r) { var e = L.entry(r.kind); if (e && e.pipe && _fin(r.od_in) && (!b || r.len_ft > b.len_ft)) b = r; });
        return b ? { kind: b.kind, od_in: b.od_in, id_in: _fin(b.id_in) ? b.id_in : null, wt_ppf: _fin(b.wt_ppf) ? b.wt_ppf : null, grade: b.grade || '', conn: b.conn || '' } : null;
    }
    // what the question says of the size: null when the template leaves it as it is
    function _tplSize(a, id, s) {
        var F = a.fmt, S = _S(), n = _tplPipe(id), w = S.mainPipe ? S.mainPipe(s) : s.pipe, txt = function (p) { return p && _fin(p.od_in) ? F.sizeName(p.od_in) + (_fin(p.wt_ppf) ? ' ' + F.fmt(F.dv(p.wt_ppf, 'linearMass'), 0, 2) + ' ' + F.lab('linearMass', 'lb/ft') : '') : 'pipe without a size'; };
        return !n || txt(n) === txt(w) ? null : 'The pipe becomes ' + txt(n) + ', as it was kept in the template; it is ' + txt(w) + ' now.';
    }
    function _tplName(id) { var L = _L(), t = /^t:/.test(id) ? L.TEMPLATES[id.slice(2)] : L.userLib.get(id); return t ? t.name : ''; }
    function _tplHtml(a) {
        var L = _L(), F = a.fmt, ui = a.ui, M = a.M(), s = _active(a), h = _head('String templates');
        if (s.role === 'casing') return h + '<p class="wsb-l-n">Templates are for tubing and work strings: pick one above the drawing.</p>';
        var bot = _tplBottom(a, s), S = _S(), ask = L0.ask && L0.ask.t === 'tpl' ? L0.ask : null;
        h += ui.field('Bottom of ' + s.name + ' (' + F.lab('length', 'ft') + ')', _f('t_bot', s.rows.length ? F.cellDepth(S.depths(M, null).byString[s.id].bot) : ''), { k: 't_bot', maxlength: 24, note: bot === null ? 'Give the depth the string reaches.' : (bot !== bot ? 'That is not a depth.' : 'The pipe between the tools is fitted to this depth.') });
        if (ask) {
            var sz = _tplSize(a, ask.id, s), gone = s.rows.filter(function (r) { return !(L.entry(r.kind) && L.entry(r.kind).pipe); }), lines = (M.lines || []).filter(function (l) { return l.sid === s.id; });
            h += '<div class="wsb-l-ask" role="group" aria-label="Replace the rows"><b>' + esc('Replace the rows of ' + s.name + ' with \u201c' + _tplName(ask.id) + '\u201d?') + '</b><p class="wsb-l-n"><b>Goes:</b> ' + esc(_pl(F, s.rows.length, 'row', 'rows') +
                (gone.length ? ', with ' + gone.slice(0, 8).map(function (r) { return r.name; }).join(', ') + (gone.length > 8 ? ' and ' + (gone.length - 8) + ' more' : '') : '') +
                (lines.length ? '; ' + _pl(F, lines.length, 'line or cable', 'lines and cables') + ' on this string' : '')) + '.</p>' + (sz ? '<p class="wsb-l-n"><b>Changes:</b> ' + esc(sz) + '</p>' : '') + '<p class="wsb-l-n"><b>Stays:</b> ' + esc((sz ? '' : 'the size of ' + s.name + ', ') + 'every other string, open hole, perforations, plugs and formations') + '.</p><div class="wsb-btns">' +
                ui.btn('Replace', 'libtplgo', { pri: true, v: ask.id }) + ui.btn('Keep what is there', 'libtplno') + '</div></div>';
        }
        h += _noteHtml('tpl');
        h += '<div class="wsb-l-tpl">';
        var ok = [], no = [];
        L.templateKeys().forEach(function (k) {
            var t = L.TEMPLATES[k], inT = !!(t.needs && t.needs.inTubing);
            if (s.in && !inT && t.pipe !== 'ct') return;                    // inside the tubing: only what belongs in there
            if (inT && !s.in) {                                             // a string of its own inside this one: the form asks where it hangs
                var can = s.rows.length > 0 && s.kind !== 'work';
                (can ? ok : no).push([t, '<div class="wsb-l-r"><button type="button" class="wsb-l-e' + (can ? '' : ' wsb-l-off') + '" data-act="libinner" data-v="' + esc(s.id) + '"' + (can ? '' : ' aria-disabled="true"') + '><span class="wsb-l-en">' + esc(t.name) + '\u2026<small>' + esc(can ? 'Adds a new string inside ' + s.name + '.' : 'It hangs inside a tubing: pick the tubing first.') + '</small></span></button></div>']);
                return;
            }
            var f = L.fits(k, M, { sid: s.id, bottom_ft: _fin(bot) ? bot : undefined });
            var one = '<div class="wsb-l-r"><button type="button" class="wsb-l-e' + (f.ok ? '' : ' wsb-l-off') + '" data-act="libtpl" data-v="t:' + esc(k) + '"' + (f.ok && _fin(bot) ? '' : ' aria-disabled="true"') + '><span class="wsb-l-en">' + esc(t.name) + '<small>' + esc(f.ok ? t.desc : f.text) + '</small></span></button></div>';
            (f.ok ? ok : no).push([t, one]);
        });
        var own = L.userLib.list('tpl');
        h += own.length ? '<div class="wsb-l-g">My templates</div>' + own.map(function (it) { return _ownItem(a, it); }).join('') : '';
        var fam = s.kind === 'work' ? 'work' : 'prod', mine = ok.filter(function (x) { return (x[0].kind === 'work' ? 'work' : 'prod') === fam; }), rest = ok.filter(function (x) { return mine.indexOf(x) === -1; });
        h += '<div class="wsb-l-g">' + (fam === 'work' ? 'Test and work strings' : 'Completions') + '</div>' + (mine.map(function (x) { return x[1]; }).join('') || '<p class="wsb-l-n">None suits this string as it is.</p>');
        if (rest.length) h += '<div class="wsb-l-g">' + (fam === 'work' ? 'Completions' : 'Test and work strings') + '</div><p class="wsb-l-n">These change the kind of ' + esc(s.name) + '.</p>' + rest.map(function (x) { return x[1]; }).join('');
        if (no.length) h += '<div class="wsb-l-g">Not for this well as it is</div>' + no.map(function (x) { return x[1]; }).join('');
        h += '</div>' + _saveHtml(a, 'tpl', s.rows, 'Keep ' + s.name + ' as a template named', 'A string with rows can be kept as a template of your own.');
        return h + _libFoot(a);
    }
    function _paneHtml(a) {
        var s = _active(a), M = a.M();
        if (!s) return _startHtml(a);
        if (L0.pick) return _pickHtml(a);
        if (L0.pane === 'pipe') return _pipeHtml(a);
        if (L0.pane === 'line') return M ? _lineHtml(a) : '';
        if (L0.pane === 'asm') return _asmHtml(a);
        if (L0.pane === 'tpl') return _tplHtml(a);
        return '';
    }

    // ── the catalogue list ─────────────────────────────────────────────────────────────────────────────────
    function _narrow() { return _fin(G.innerWidth) && G.innerWidth < 1100; }
    function _isOpen() { return L0.open === null ? !_narrow() : L0.open; }
    function _forString(e, s) { return !e.roles.length || !s || e.roles.indexOf(s.role) !== -1; }
    function _entryHtml(e, sub) {
        var row = e.roles.length > 0, plus = row && !e.pipe;
        return '<div class="wsb-l-r"><button type="button" class="wsb-l-e" data-act="libadd" data-v="' + e.key + '"' + (plus ? ' data-drag="e:' + e.key + '"' : '') + ' aria-label="' + (plus || !row ? 'Add ' : 'Add pipe: ') + esc(e.name) + '">' + thumb(e) +
            '<span class="wsb-l-en">' + esc(e.name) + '<small>' + esc(sub || e.abbr) + '</small></span></button>' +
            (plus ? '<button type="button" class="wsb-l-m" data-act="libpick" data-v="e:' + e.key + '" aria-label="Choose where to add ' + esc(e.name) + '">\u2026</button>' : '') + '</div>';
    }
    function _catName(k) { var c = _L().CATS.filter(function (x) { return x.key === k; })[0]; return c ? c.name : k; }
    function _listHtml(a) {
        var L = _L(), F = a.fmt, s = _active(a), q = L0.q.trim(), h = '';
        if (q) {
            var R = L.search(q, { detail: true }), list = R.list.filter(function (e) { return _forString(e, s); }), other = R.list.length - list.length;
            L0.size = _fin(R.size_in) ? R.size_in : null;
            var nq = q.toLowerCase(), own = L.userLib.list('asm').filter(function (it) { return it.name.toLowerCase().indexOf(nq) !== -1; }).slice(0, 5);
            if (own.length) h += '<div class="wsb-l-g">My assemblies</div>' + own.map(function (it) { return _ownItem(a, it); }).join('');
            if (R.how === 'fuzzy' && list.length) h += '<p class="wsb-l-n">No item is called that. Did you mean:</p>';
            else if (R.how === 'all' && L0.size !== null) h += '<p class="wsb-l-n">Every item, with the nominal size ' + esc(F.sizeName(L0.size)) + '.</p>';
            else if (L0.size !== null && list.length) h += '<p class="wsb-l-n">Added with the nominal size ' + esc(F.sizeName(L0.size)) + '.</p>';
            if (!list.length && !own.length) h += '<p class="wsb-l-n">Nothing found' + (other && s ? ' for ' + esc(s.name) + '; ' + _pl(F, other, 'item is', 'items are') + ' for the other kind of string' : '') + '. \u201cOther tool\u201d takes any name.</p>' + _entryHtml(L.entry('tool'));
            h += list.slice(0, SHOW_MAX).map(function (e) { return _entryHtml(e, _catName(e.cat)); }).join('');
            if (list.length > SHOW_MAX) h += '<p class="wsb-l-n">' + _pl(F, list.length - SHOW_MAX, 'more item', 'more items') + ': type another word.</p>';
            return h;
        }
        L0.size = null;
        var rec = L0.recent.map(function (k) { return L.entry(k); }).filter(function (e) { return e && _forString(e, s); });
        if (rec.length) h += '<div class="wsb-l-g">Recently used</div>' + rec.map(function (e) { return _entryHtml(e); }).join('');
        h += '<div class="wsb-l-g">Everything' + (s ? ' for ' + esc(s.name) : '') + '</div>';
        L.CATS.forEach(function (c) {
            var es = L.byCat(c.key).filter(function (e) { return _forString(e, s); }), on = L0.cat === c.key;
            if (!es.length) return;
            h += '<button type="button" class="wsb-l-cat" data-act="libcat" data-v="' + c.key + '" data-list="1" aria-expanded="' + on + '"><span>' + (on ? '\u25be ' : '\u25b8 ') + esc(c.name) + '</span><small>' + _n(F, es.length) + '</small></button>';
            if (on) h += '<div class="wsb-l-in">' + es.map(function (e) { return _entryHtml(e); }).join('') + '</div>';
        });
        return h;
    }
    function _listBox(a) {
        var on = _isOpen(), q = L0.q.trim() !== '';
        return '<button type="button" class="wsb-l-all" data-act="liball" aria-expanded="' + on + '">' + (on ? 'Hide the full library' : 'Full library') + '</button>' + ((on || q) ? '<div class="wsb-l-list">' + _listHtml(a) + '</div>' : '');
    }
    function _searchHtml() {
        return '<div class="wsb-l-s"><input type="search" class="wsb-in" data-k="libq" data-no-decimal-comma autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" aria-label="Search the library" placeholder="Search: nipple, 7 packer\u2026" value="' + esc(L0.q) + '"></div>';
    }

    // ── painting, in blocks ────────────────────────────────────────────────────────────────────────────────
    var BLOCK = { where: _whereHtml, search: _searchHtml, quick: _quickHtml, pane: _paneHtml, list: _listBox };
    function _paneCls(a, h) { return 'wsb-l-p' + (h ? '' : ' wsb-l-none') + (_active(a) ? '' : ' wsb-l-first'); }      // nothing to add to yet: the form comes first
    function _ready() { return !!(_S() && _L() && _L().userLib && G.WTS_schem_fmt); }
    function html(a) {
        if (!_ready()) return '<p class="wsb-hint">The library is not loaded.</p>';
        L0.cache = {};
        var box = function (k) { var h = L0.cache[k] = BLOCK[k](a); return '<div data-b="' + k + '"' + (k === 'pane' ? ' class="' + _paneCls(a, h) + '"' : '') + '>' + h + '</div>'; };
        // the depth and the search stay in sight, the tiles, the form and the list scroll under them
        return '<div class="wsb-lib"><div class="wsb-l-top">' + box('where') + box('search') + '</div><div class="wsb-l-body">' + box('quick') + box('pane') + box('list') + '</div></div>';
    }
    // quiet: the texts of the fields changed by typing: the markup is remembered, the page is left as it is
    function _paint(a, only, quiet) {
        var root = L0.root;
        if (!root || !_ready()) return;
        (only || Object.keys(BLOCK)).forEach(function (k) {
            var h = BLOCK[k](a), box = root.querySelector('[data-b="' + k + '"]');
            if (!box || h === L0.cache[k]) return;
            L0.cache[k] = h;
            if (quiet) return;
            if (k === 'search') { var q = box.querySelector('input'); if (q && q.value !== L0.q) q.value = L0.q; return; }
            if (k === 'where' && _patchWhere(box, h)) return;
            var ls = box.querySelector('.wsb-l-tpl'), top = ls ? ls.scrollTop : 0, sig = _focusOf(box);
            box.innerHTML = h;
            if (k === 'pane') box.className = _paneCls(a, h);
            if (top) { ls = box.querySelector('.wsb-l-tpl'); if (ls) ls.scrollTop = top; }
            _refocus(box, sig);
        });
        _ghost(a);
    }
    // the depth field keeps its node, its focus and what is being typed in it
    function _patchWhere(box, h) {
        var d = _doc(), t = d.createElement('div'), p = box.querySelector('input'), q, w;
        t.innerHTML = h; q = t.querySelector('input'); w = box.querySelector('.wsb-l-w');
        if (!p || !q || !w) return false;
        ['aria-label', 'title', 'aria-invalid'].forEach(function (n) { var v = q.getAttribute(n); if (v === null) p.removeAttribute(n); else if (p.getAttribute(n) !== v) p.setAttribute(n, v); });
        if (p !== d.activeElement && p.value !== q.getAttribute('value')) p.value = q.getAttribute('value');
        else if (p === d.activeElement && _atText(L0.a) === '' && p.value !== '') p.value = '';
        box.querySelector('.wsb-l-at span').textContent = t.querySelector('.wsb-l-at span').textContent;
        w.className = t.querySelector('.wsb-l-w').className; w.textContent = t.querySelector('.wsb-l-w').textContent;
        return true;
    }
    function _focusOf(box) {
        var d = _doc(), el = d ? d.activeElement : null;
        return (el && el !== d.body && box.contains(el)) ? { k: el.getAttribute('data-k'), act: el.getAttribute('data-act'), v: el.getAttribute('data-v') } : null;
    }
    function _refocus(box, sig) {
        if (!sig) return;
        var all = box.querySelectorAll(sig.k ? '[data-k]' : '[data-act]'), el = null;
        for (var i = 0; i < all.length && !el; i++) if (sig.k ? all[i].getAttribute('data-k') === sig.k : (all[i].getAttribute('data-act') === sig.act && all[i].getAttribute('data-v') === sig.v)) el = all[i];
        if (el) { try { el.focus(); } catch (e) { /* a convenience */ } }
    }
    // what is typed and not used yet stays true when the unit system or the decimal mark changes: the text is written anew, as on the tab Well data
    var TYPED = { p_len: 'depth', p_jt: 'depth', s_bot: 'depth', s_jt: 'depth', t_bot: 'depth', at: 'depth', libmd: 'depth', ln_od: 'bore', ln_id: 'bore', ln_set: 'psi' };
    function _units(a) {
        var F = a.fmt, was = L0.sys, X = G.WTS_schem_ext && G.WTS_schem_ext.well, re = X && X.util ? X.util.retype : null;
        L0.sys = { met: F.metric(), dc: F.dc() };
        if (was && was.met === L0.sys.met && was.dc === L0.sys.dc) return;
        Object.keys(TYPED).forEach(function (k) { if (L0.f[k] == null) return; if (re && was) L0.f[k] = re(F, TYPED[k], L0.f[k], was); else delete L0.f[k]; });
        if (L0.f.libmd == null) return;
        L0.at = L0.f.libmd;
        var e = L0.root ? L0.root.querySelector('[data-k="libmd"]') : null; if (e && e.value !== L0.at) e.value = L0.at;      // also while the cursor stands in it: the other painters leave that field alone
    }
    function render(a, why) {
        if (why === 'zoom') { _ghost(a); return; }
        if (why === 'model' || why === 'units') { L0.ask = L0.ask && L0.ask.t === 'edit' ? L0.ask : null; if (why === 'units') { _units(a); } }
        if (why === 'model' || why === 'select') { delete L0.f.t_bot; }
        _paint(a);
    }
    // the picked item shown on the drawing: a dashed line under the row it goes below, with the depths it takes
    function _clearGhost() { var d = _doc(), g = d ? d.getElementById('wsb_canvas') : null, x = g ? g.querySelector('.wsb-l-gh') : null; if (x) x.parentNode.removeChild(x); }
    function _ghostAt(y, text) {
        var d = _doc(), c = d ? d.getElementById('wsb_canvas') : null, x = c ? c.querySelector('.wsb-l-gh') : null;
        if (!c) return;
        if (!x) { x = d.createElement('div'); x.className = 'wsb-ghost wsb-l-gh'; x.setAttribute('aria-hidden', 'true'); x.innerHTML = '<span></span>'; c.appendChild(x); }
        x.style.top = (Math.round(y * 10) / 10) + 'px';
        if (y < 26) x.classList.add('wsb-l-under'); else x.classList.remove('wsb-l-under');
        x.firstChild.textContent = text;
    }
    function _ghost(a) {
        _clearGhost();
        var p = L0.pick, src = p ? _source(p.src) : null, s = _active(a), d = _doc(), c = d ? d.getElementById('wsb_canvas') : null, M = a.M();
        if (!src || !s || !c || typeof c.getBoundingClientRect !== 'function' || (M.view && M.view.mode === 'true')) return;
        var t = target(M, s.id, a.sel(), src.e), dry = _dry(a, src, t), ex = dry && dry.ok ? extent(dry.M, s.id, dry.sel) : null, ref = s.rows[t.i > 0 ? t.i - 1 : 0];
        var g = ref ? c.querySelector('[data-wsb="row"][data-id="' + ref.id + '"]') : null;
        if (!ex || !g) return;
        var r = g.getBoundingClientRect(), b = c.getBoundingClientRect();
        if (!(b.height > 0)) return;
        _ghostAt((t.i > 0 ? r.bottom : r.top) - b.top, src.name + ': ' + a.fmt.depth(ex.top) + ' to ' + a.fmt.depth(ex.bot));
    }

    // ── adding ─────────────────────────────────────────────────────────────────────────────────────────────
    // a source: 'e:<entry>' or 'u:<library item>' → {name, e, rows}
    function _source(src) {
        var L = _L(), id = String(src || '').slice(2);
        if (/^e:/.test(src)) { var e = L.entry(id); return e ? { name: e.name, e: e, rows: [item(e, L0.size)], tag: null } : null; }
        if (/^u:/.test(src)) { var it = L.userLib.get(id); return it ? { name: it.name, e: null, rows: it.rows, tag: it.name } : null; }
        return null;
    }
    function _dry(a, src, t) { var s = _active(a); return s && t ? insertRows(a.M(), s.id, t.i, src.rows, src.tag, { fmt: a.fmt }) : null; }
    function _used(e) { if (!e) return; L0.recent = [e.key].concat(L0.recent.filter(function (k) { return k !== e.key; })).slice(0, RECENT_MAX); }
    function _say(a, k, text) { L0.note = { k: k, text: text }; _paint(a, ['pane']); a.flash(text, 'error'); }
    function _insert(a, src, atEnd) {
        var M = a.M(), s = _active(a), t = target(M, s.id, atEnd ? [] : a.sel(), src.e), r = _dry(a, src, t);
        if (!r) return false;
        if (src.e) _used(src.e);
        L0.pick = null; L0.note = null; delete L0.f.at;
        return a.commit(r, 'Add ' + src.name + ' ' + targetText(M, s.id, t));
    }
    function _placeAt(a, src, md, sid) {
        var F = a.fmt, s = sid ? _str(a.M(), sid) : _active(a), r;
        if (!s) return null;
        if (src.e) _used(src.e);
        if (src.e) r = a.dropAt(src.rows[0], md, { sid: s.id });
        else { r = placeRows(a.M(), s.id, md, src.rows, src.tag, src.name, { fmt: F }); a.commit(r, 'Add ' + src.name + ' at ' + F.depth(md) + ' on ' + s.name); }
        return r;
    }
    function _add(a, v, touch) {
        var L = _L(), s = _active(a), key = /^u:/.test(v) ? null : v, e = key ? L.entry(key) : null, M = a.M();
        L0.note = null;
        if (e && e.surface) {
            if (!M) { a.flash('Start a string or a casing first; then ' + e.name + ' stands on top of it.', 'info'); return; }
            _used(e);
            a.commit(_S().op.setSurface(M, { kind: e.surface }), e.name + ' at the surface');
            return;
        }
        if (!s) { a.flash('No string is active: start one, or pick a string above the drawing.', 'info'); _paint(a); return; }
        if (e && e.line) { L0.pane = 'line'; L0.pick = null; L0.f.ln_kind = e.line; delete L0.f.ln_to; _used(e); _paint(a); _show(); return; }
        if (e && e.pipe) { L0.pane = 'pipe'; L0.pick = null; L0.f.p_kind = e.key; delete L0.f.p_size; if (_fin(L0.size) && e.table) { var z = L.sizes(e.table).filter(function (x) { return Math.abs(x.od_in - L0.size) <= 0.002; })[0]; if (z) L0.f.p_size = z.od_in + '|' + z.weights[0]; } _paint(a); _show(); return; }
        var src = _source(e ? 'e:' + key : v), md;
        if (!src) return;
        if (_atText(a) !== '') {      // a depth stands in the field on top: one press and one number
            md = _depthOf(a, _atText(a));
            if (md === null || md > MAX_FT) { L0.bad = _badDepth(a); a.flash(L0.bad, 'error'); _paint(a, ['where']); _focusAt(); return; }
            L0.pick = null; delete L0.f.libmd;
            var r = _placeAt(a, src, md, null);
            if (!r || r.ok === false) L0.f.libmd = L0.at;      // refused: the reason stands in the status line, the depth stays
            _paint(a, ['where']);
            return;
        }
        if (touch) { L0.pick = { src: e ? 'e:' + key : v }; _paint(a); _show(); return; }
        _insert(a, src, false);
    }
    // the depth reads now, or the field is empty: the red line about it under the drawing goes too
    function _atOk(a) {
        var t = _atText(a), md = t === '' ? 0 : _depthOf(a, t), P = G.WTS_schem_page, m;
        if (!L0.bad || md === null || md > MAX_FT) return;
        m = P && P.state ? P.state().message : null;
        if (m && m.text === L0.bad) a.flash('', 'info');
        L0.bad = '';
    }
    function _focusAt() { var f = L0.root ? L0.root.querySelector('[data-k="libmd"]') : null; if (f) { try { f.focus(); f.select(); } catch (e) { /* a convenience */ } } }
    // into view inside the box of the library (it has its own scroll)
    function _into(el, block) {
        if (!el || typeof el.scrollIntoView !== 'function') return;
        try { el.scrollIntoView({ block: block || 'nearest' }); } catch (e) { /* a convenience */ }
    }
    function _show(q) { _into(L0.root ? (q && L0.root.querySelector(q)) || L0.root.querySelector('[data-b="pane"]') : null, q ? 'start' : 'nearest'); }
    function _depthOf(a, text) { var q = a.fmt.qty(String(text || '').trim(), 'length'); return q && q.cat === 'length' && _fin(q.v) && q.v >= 0 ? q.v : null; }
    var MAX_FT = 60000;
    function _badDepth(a) { return 'Give the depth as a number, with its unit if you like (' + (a.fmt.metric() ? 'm' : 'ft or m') + ').'; }
    function _pipeGo(a) {
        var S = _S(), L = _L(), F = a.fmt, M = a.M(), s = _active(a), k = _pipeKind(s), e = L.entry(k), P = (s.pipe && s.pipe.kind === k) ? s.pipe : null, it = { kind: k };
        var zv = _f('p_size', P ? 'same' : ''), z = zv === 'same' ? null : sizeOf(zv, e.table), q = F.qty(String(_f('p_len', '')).trim(), 'length'), jtx = String(_f('p_jt', P && _fin(P.jt_ft) ? F.cellText(P.jt_ft, 'length') : '')).trim(), jt = jtx === '' ? null : _depthOf(a, jtx);
        if (jtx !== '' && !(jt > 0 && jt <= 200)) return _say(a, 'pipe', 'That is not a joint length.');
        if (!q || (q.cat !== 'length' && q.cat !== 'count') || !(q.v > 0) || (q.cat === 'length' && q.v > MAX_FT)) return _say(a, 'pipe', 'Give a length, or a number of joints written as 10 jts.');
        if (z) { it.od_in = z.od_in; if (_fin(z.id_in)) it.id_in = z.id_in; if (_fin(z.wt_ppf)) it.wt_ppf = z.wt_ppf; }
        if (jt !== null) it.jt_ft = (P && _fin(P.jt_ft) && jtx === F.cellDepth(P.jt_ft)) ? P.jt_ft : jt;
        if (q.cat === 'count') {
            if (Math.floor(q.v) !== q.v) return _say(a, 'pipe', 'The number of joints is a whole number.');
            if (!_fin(it.jt_ft)) return _say(a, 'pipe', 'To add by joints, give the joint length too.');
            it.count = q.v;
        } else it.len_ft = q.v;
        var M1 = M;
        if (!(s.pipe && s.pipe.kind)) {        // the string had no pipe yet: this is it
            var u = S.op.updateString(M, s.id, { pipe: { kind: k, od_in: it.od_in || null, id_in: it.id_in || null, wt_ppf: it.wt_ppf || null, jt_ft: it.jt_ft || null } }, { fmt: F });
            if (u.ok) M1 = u.M;
        } else if (!P || zv === '') { /* another kind of pipe, or a size left open: the row keeps its own blanks */ }
        var t = target(M1, s.id, a.sel(), e), r = S.op.insertRow(M1, s.id, t.i, it, { fmt: F });
        if (!r.ok) return _say(a, 'pipe', r.error.text);
        if (zv === '' && P && _fin(P.od_in)) { var id = r.sel[0], b = S.op.updateRow(r.M, s.id, id, { od_in: null, id_in: null, wt_ppf: null }, { fmt: F }); if (b.ok) r = { ok: true, M: b.M, sel: b.sel, notes: r.notes }; }
        _used(e); L0.note = null; delete L0.f.p_len;
        a.commit(r, 'Add ' + e.name + ' ' + targetText(M, s.id, t));
        return true;
    }
    function _start(a) {
        var S = _S(), F = a.fmt, M = a.M(), k = _f('s_kind', 'tubing'), table = k === 'work' ? 'drillpipe' : 'tubing', z = sizeOf(_f('s_size', ''), table), bot = _depthOf(a, _f('s_bot', '')), jx = String(_f('s_jt', '')).trim(), jt = jx === '' ? null : _depthOf(a, jx);
        if (!z) return _say(a, 'start', 'Pick the size of the string.');
        if (!(bot > 0) || bot > MAX_FT) return _say(a, 'start', _badDepth(a));
        if (jx !== '' && !(jt > 0 && jt <= 200)) return _say(a, 'start', 'That is not a joint length.');
        var r = S.op.addString(M || S.blank(), { role: 'tubing', kind: k, pipe: { kind: k === 'work' ? 'dp' : 'tubing', od_in: z.od_in, id_in: z.id_in, wt_ppf: z.wt_ppf, jt_ft: jt }, bot_ft: bot }, { fmt: F });
        if (!r.ok) return _say(a, 'start', r.error.text);
        L0.note = null; L0.f = {};
        return a.commit(r, 'Start ' + _str(r.M, r.sel[0]).name + ' to ' + F.depth(bot));
    }
    function _lineGo(a, to) {
        var S = _S(), s = _active(a), k = _lineKind(a, s), ch = a.fmt.num(_f('ln_ch', '1')), row = s.rows.filter(function (r) { return r.id === to; })[0];
        if (!(ch >= 1 && ch <= 12 && Math.floor(ch) === ch)) return _say(a, 'line', 'Channels: a whole number from 1 to 12.');
        if (!row) return _say(a, 'line', 'Pick the tool the line ends at.');
        var spec = { kind: k, name: LINE_NAME[k], sid: s.id, toRow: to, side: _f('ln_side', 'L'), clamp: _f('ln_clamp', 'cross'), ch: ch }, bad = null;
        _lineNums(k).forEach(function (z) { var t = String(_f(z[0], '')).trim(), v = t === '' ? null : _lineRead(a.fmt, z, t); if (t !== '' && v === null && !bad) bad = z; if (v !== null) spec[z[1]] = v; });
        if (bad) return _say(a, 'line', bad[2] + ': give a number above 0, in ' + a.fmt.lab(bad[3], bad[4]) + ' or with its unit.');
        var r = S.op.addLine(a.M(), spec);
        if (!r.ok) return _say(a, 'line', r.error.text);
        L0.note = null; L0.pane = ''; LINE_NUM.forEach(function (z) { delete L0.f[z[0]]; });
        return a.commit(r, 'Add ' + LINE_NAME[k] + ' to ' + row.name);
    }
    function _tpl(a, id, sure) {
        var s = _active(a), bot = s ? _tplBottom(a, s) : null;
        if (!s) return;
        L0.note = null;
        if (bot === null || bot !== bot) return _say(a, 'tpl', _badDepth(a));
        var r = _tplDry(a, id, bot);
        if (!r.ok) { L0.ask = null; return _say(a, 'tpl', r.error.text); }
        if (s.rows.length && !sure) { L0.ask = { t: 'tpl', id: id }; _paint(a, ['pane']); _show('.wsb-l-ask'); return; }
        L0.ask = null; L0.pane = '';
        a.commit(r, 'Template ' + _tplName(id) + ' on ' + s.name);
    }
    // keeping: rows as a library item. → {ok} | {ok:false, error, conflict}; shared with the row module
    function keep(a, type, name, rows, replace) {
        var s = _active(a), od = null;
        rows.forEach(function (r) { if (od === null && _fin(r.od_in)) od = r.od_in; });
        return _L().userLib.save({ type: type, name: name, rows: strip(rows), size_in: od !== null ? od : (s && s.pipe && _fin(s.pipe.od_in) ? s.pipe.od_in : null), kind: s ? s.kind : '' }, { replace: !!replace });
    }
    function _save(a, type, replace) {
        var s = _active(a), rows = type === 'asm' ? _selRows(a) : (s ? s.rows : []), name = String(_f('save_' + type, '')).trim();
        L0.ask = null;
        if (!name) return _say(a, 'save_' + type, 'Give it a name first.');
        var r = keep(a, type, name, rows, replace);
        if (!r.ok) { if (r.conflict) { L0.ask = { t: 'save', type: type, name: r.conflict.name }; L0.note = null; _paint(a, ['pane']); return; } return _say(a, 'save_' + type, r.error.text); }
        delete L0.f['save_' + type]; L0.note = null;
        a.flash('\u201c' + r.item.name + '\u201d is kept in the library of this device.', 'ok');
        _paint(a);
    }
    function _import(a, text, answer) {
        var r = _L().userLib.importText(text, answer ? { answer: answer } : {}), F = a.fmt;
        L0.ask = null; L0.note = null;
        if (!r.ok && r.conflicts) { L0.ask = { t: 'import', names: r.conflicts, text: text }; L0.more = true; _paint(a, ['pane']); return; }
        if (!r.ok) { L0.more = true; return _say(a, 'import', r.error.text); }
        delete L0.f.libtext;
        a.flash('Library: ' + _pl(F, r.added, 'item', 'items') + ' added, ' + _n(F, r.replaced) + ' replaced, ' + _n(F, r.kept) + ' kept as they were' + (r.skipped.length ? '; ' + _pl(F, r.skipped.length, 'item', 'items') + ' could not be read (' + r.skipped[0] + ')' : '') + '.', r.skipped.length ? 'warn' : 'ok');
        _paint(a);
    }
    function exportFile(text, name) {      // the host's own save dialog (web and iOS), else nothing: says so
        try {
            if (typeof saveBlobWithDialog === 'function' && typeof Blob === 'function') { saveBlobWithDialog(new Blob([text], { type: 'application/json' }), name, [{ description: 'Schematic library', accept: { 'application/json': ['.json'] } }]); return true; }
        } catch (e) { /* said by the caller */ }
        return false;
    }

    // ── clicks ─────────────────────────────────────────────────────────────────────────────────────────────
    function act(name, el, a) {
        if (!/^lib/.test(name)) return false;
        var v = el.getAttribute('data-v') || '', touch = L0.pt === 'touch', L = _L(), src;
        L0.pt = '';
        if (L0.eat) { L0.eat = false; return true; }       // the click that ends a drag
        if (name === 'libadd') _add(a, v, touch);
        else if (name === 'libpick') { L0.pick = (L0.pick && L0.pick.src === v) ? null : { src: v }; L0.note = null; if (L0.pick && _atText(a)) L0.f.at = _atText(a); if (!_active(a)) { L0.pick = null; a.flash('No string is active: start one first.', 'info'); } _paint(a); _show(); }
        else if (name === 'libhere' || name === 'libend') { src = L0.pick ? _source(L0.pick.src) : null; if (src) _insert(a, src, name === 'libend'); }
        else if (name === 'libat') _at(a);
        else if (name === 'libpane') { L0.pane = (L0.pane === v && !L0.pick) ? '' : v; L0.pick = null; L0.ask = null; L0.note = null; _paint(a); if (L0.pane) _show(); }
        else if (name === 'libcat') { var on = L0.cat === v && _isOpen() && !L0.q; L0.cat = on ? '' : v; if (!on) { L0.q = ''; L0.open = true; } L0.pick = null; if (!el.getAttribute('data-list')) L0.pane = ''; _paint(a); if (!on) _catShow(v, el); }
        else if (name === 'liball') { L0.open = !_isOpen(); L0.q = ''; _paint(a); }
        else if (name === 'libpipego') _pipeGo(a);
        else if (name === 'libstart') _start(a);
        else if (name === 'liblinego') _lineGo(a, v);
        else if (name === 'libtpl') _tpl(a, v, false);
        else if (name === 'libinner') { var own = String(_f('t_bot', '')).trim(), bt = own === '' ? null : _tplBottom(a, _active(a)); a.open('addstring', { inner: v, bot: _fin(bt) ? bt : null }); }
        else if (name === 'libtplgo') _tpl(a, v, true);
        else if (name === 'libtplno') { L0.ask = null; _paint(a, ['pane']); }
        else if (name === 'libsave') _save(a, v, false);
        else if (name === 'libsaverep') _save(a, v, true);
        else if (name === 'libedit') { L0.ask = (L0.ask && L0.ask.t === 'edit' && L0.ask.id === v) ? null : { t: 'edit', id: v }; L0.note = null; delete L0.f.ren; _paint(a); }
        else if (name === 'librename') { src = L.userLib.get(v); var r = L.userLib.rename(v, _f('ren', src ? src.name : '')); if (!r.ok) return _say(a, 'edit', r.error.text), true; L0.ask = null; L0.note = null; _paint(a); }
        else if (name === 'libremove') { if (!L0.ask || !L0.ask.sure) L0.ask = { t: 'edit', id: v, sure: true }; else { src = L.userLib.get(v); L.userLib.remove(v); L0.ask = null; L0.pick = null; a.flash('\u201c' + (src ? src.name : '') + '\u201d was removed from the library.', 'info'); } _paint(a); }
        else if (name === 'libexport') { if (!exportFile(L.userLib.exportText(), 'schematic-library.json')) a.flash('Files cannot be saved here.', 'warn'); }
        else if (name === 'libimport') _import(a, _f('libtext', ''));
        else if (name === 'libimpans') { if (L0.ask && L0.ask.t === 'import') _import(a, L0.ask.text, v); }
        else return false;
        return true;
    }
    function _catShow(v, el) {
        if (el && el.getAttribute('data-list')) return;
        var b = L0.root ? L0.root.querySelector('.wsb-l-cat[data-v="' + v + '"]') : null, ls = b ? b.closest('.wsb-l-body') : null;
        if (b && ls && _fin(b.offsetTop)) ls.scrollTop = Math.max(0, b.offsetTop - 4);
        if (_narrow()) _into(b, 'start');
    }
    function _at(a) {
        var src = L0.pick ? _source(L0.pick.src) : null, md = _depthOf(a, _f('at', '')), r;
        if (!src) return;
        if (md === null || md > MAX_FT) return _say(a, 'at', _badDepth(a));
        var p = L0.pick; L0.pick = null; L0.note = null;
        r = _placeAt(a, src, md, null);
        if (!r || r.ok === false) { L0.pick = p; _say(a, 'at', r && r.error ? r.error.text : 'Nothing was changed.'); }
        else { delete L0.f.at; _paint(a); }
    }

    // ── drag from the rail onto the drawing (mouse and pen; the choice panel is its twin for touch and keys) ────────────────────
    function _chip(x, y, text) {
        var d = _doc(), c = L0.drag && L0.drag.chip;
        if (!d || !d.body) return;
        if (!c) { c = L0.drag.chip = d.createElement('div'); c.className = 'wsb-l-chip'; c.setAttribute('aria-hidden', 'true'); d.body.appendChild(c); }
        c.textContent = text; c.style.left = (x + 14 + (G.pageXOffset || 0)) + 'px'; c.style.top = (y + 10 + (G.pageYOffset || 0)) + 'px';
    }
    function _dragEnd() { var D = L0.drag; L0.drag = null; if (D && D.chip && D.chip.parentNode) D.chip.parentNode.removeChild(D.chip); if (D && D.on) { _clearGhost(); if (D.a && D.a.drag) D.a.drag.end(); } }
    function _snap(F, md) { return F.fromDisp(Math.round(F.dv(md, 'length') * 10) / 10, 'length'); }      // a step of 0.1 display unit, as a dragged row
    function _down(ev) {
        L0.pt = ev.pointerType || 'mouse'; L0.eat = false;
        if (L0.drag) _dragEnd();
        var t = ev.target && typeof ev.target.closest === 'function' ? ev.target.closest('[data-drag]') : null;
        if (!t || ev.pointerType === 'touch' || (ev.button != null && ev.button !== 0)) return;
        L0.drag = { src: t.getAttribute('data-drag'), x: ev.clientX, y: ev.clientY, pid: ev.pointerId, on: false, at: null };
    }
    function _move(ev, root, a) {
        var D = L0.drag;
        if (!D || (D.pid != null && ev.pointerId != null && ev.pointerId !== D.pid)) return;
        if (ev.buttons === 0) { _dragEnd(); return; }
        if (!D.on) {
            if (Math.abs(ev.clientX - D.x) + Math.abs(ev.clientY - D.y) < SLOP) return;
            D.on = true; D.a = a; D.s = _source(D.src);
            if (!D.s) { _dragEnd(); return; }
            try { root.setPointerCapture(D.pid); D.cap = true; } catch (e) { D.cap = false; }
        }
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        var hit = a.mdAt(ev.clientX, ev.clientY), F = a.fmt, d = _doc(), c = d.getElementById('wsb_canvas'), box = d.getElementById('wsb_draw');
        D.at = hit && hit.sid ? { sid: a.drag && a.drag.on ? a.drag.on(hit.sid, _snap(F, hit.md)) : hit.sid, md: _snap(F, hit.md) } : null;
        if (box && D.at) { var b = box.getBoundingClientRect(); if (ev.clientY > b.bottom - EDGE) box.scrollTop += 12; else if (ev.clientY < b.top + EDGE) box.scrollTop -= 12; }
        if (D.at) { var s = _str(a.M(), D.at.sid); if (a.M().view && a.M().view.mode === 'true') { if (a.drag) a.drag.over(ev.clientX, ev.clientY, ''); } else if (c) _ghostAt(ev.clientY - c.getBoundingClientRect().top, F.depth(D.at.md)); _chip(ev.clientX, ev.clientY, D.s.name + ' at ' + F.depth(D.at.md) + (s ? ' on ' + s.name : '')); }
        else { _clearGhost(); if (a.drag) a.drag.end(); _chip(ev.clientX, ev.clientY, D.s.name + ': drop it on the well'); }
    }
    function _drop(a) {
        var D = L0.drag;
        _dragEnd();
        if (!D || !D.on) return;
        L0.eat = true;
        if (D.at && D.up) { L0.pick = null; _placeAt(a, D.s, D.at.md, D.at.sid); }
    }

    function bind(root, a) {
        L0.root = root; L0.a = a; delete L0.f.libmd; L0.bad = ''; L0.sys = { met: a.fmt.metric(), dc: a.fmt.dc() };
        _css();
        if (!root || typeof root.addEventListener !== 'function') return;
        root.addEventListener('input', function (ev) {
            var t = ev.target, k = t && t.getAttribute ? t.getAttribute('data-k') : null;
            if (!k || t.tagName === 'SELECT') return;
            if (k === 'libq') { L0.q = String(t.value || ''); L0.cache.search = _searchHtml(); _paint(a, ['list']); return; }
            if (k === 'libfile') return;
            L0.f[k] = String(t.value == null ? '' : t.value);
            if (k === 'libmd') { L0.at = L0.f[k]; _atOk(a); _paint(a, ['where']); return; }
            _paint(a, ['pane'], true);
        });
        root.addEventListener('change', function (ev) {
            var t = ev.target, k = t && t.getAttribute ? t.getAttribute('data-k') : null;
            if (!k || k === 'libq') return;
            if (k === 'libfile') { _file(t, a); return; }
            L0.f[k] = String(t.value == null ? '' : t.value);
            if (k === 'libmd') { L0.at = L0.f[k]; _paint(a, ['where']); return; }
            if (t.tagName === 'SELECT') { if (k === 'p_kind') { delete L0.f.p_size; delete L0.f.p_jt; } if (k === 's_kind') delete L0.f.s_size; if (k === 'ln_kind') { delete L0.f.ln_to; LINE_NUM.forEach(function (z) { delete L0.f[z[0]]; }); } _paint(a, ['pane']); }
            else { if (k === 't_bot') L0.cache.pane = null; _paint(a, ['pane'], k !== 't_bot'); }
        });
        root.addEventListener('keydown', function (ev) {
            var t = ev.target, k = t && t.getAttribute ? t.getAttribute('data-k') : null;
            if (ev.key === 'Escape') {
                if (L0.drag) { _dragEnd(); ev.preventDefault(); ev.stopPropagation(); }
                else if (k === 'libmd' && t.value) { t.value = ''; delete L0.f.libmd; _atOk(a); _paint(a, ['where']); ev.preventDefault(); ev.stopPropagation(); }
                else if (k === 'libq' && L0.q) { L0.q = ''; t.value = ''; L0.cache.search = _searchHtml(); _paint(a, ['list']); ev.preventDefault(); ev.stopPropagation(); }
                else if (L0.pick || L0.ask || L0.pane) { L0.pick = null; L0.ask = null; L0.pane = ''; L0.note = null; _paint(a); ev.preventDefault(); ev.stopPropagation(); }
                return;
            }
            if (ev.key !== 'Enter' || !k || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return;
            var go = { at: _at, p_len: _pipeGo, p_jt: _pipeGo, s_bot: _start, s_jt: _start, save_asm: function (x) { _save(x, 'asm'); }, save_tpl: function (x) { _save(x, 'tpl'); } }[k];
            if (go) { ev.preventDefault(); L0.f[k] = String(t.value || ''); go(a); }
            else if (k === 't_bot') { ev.preventDefault(); L0.f[k] = String(t.value || ''); L0.cache.pane = null; _paint(a, ['pane']); }
            else if (k === 'libmd') { ev.preventDefault(); var sq = L0.root.querySelector('[data-k="libq"]'); if (sq) sq.focus(); }      // the depth stands: now the item
            else if (k === 'libq') {        // Enter adds the first item found (never a guess of a misspelt name)
                ev.preventDefault();
                var R = _L().search(L0.q, { detail: true }), s = _active(a), e = L0.q.trim() && (R.how === 'words') ? R.list.filter(function (x) { return _forString(x, s); })[0] : null;
                if (e) _add(a, e.key, false);
            }
        });
        root.addEventListener('toggle', function (ev) { var t = ev.target; if (t && t.getAttribute && t.getAttribute('data-d') === 'lib' && t.isConnected) { L0.more = !!t.open; _paint(a, ['pane'], true); } }, true);
        root.addEventListener('pointerdown', _down);
        root.addEventListener('pointermove', function (ev) { _move(ev, root, a); });
        // the drop waits for the release to reach the page (lostpointercapture comes after pointerup), so the page repaints at once
        root.addEventListener('pointerup', function () { var D = L0.drag; if (!D) return; D.up = true; if (!D.on) _dragEnd(); else if (!D.cap) _drop(a); });
        root.addEventListener('lostpointercapture', function () { if (L0.drag && L0.drag.cap) _drop(a); });
        root.addEventListener('pointercancel', _dragEnd);
    }
    function _file(t, a) {
        var f = t.files && t.files[0];
        if (!f) return;
        if (f.size > 2000000) { _say(a, 'import', 'That file is too large for a library.'); return; }
        if (typeof f.text !== 'function') { _say(a, 'import', 'This browser cannot read the file: paste its text instead.'); return; }
        a.busy(function () { return f.text().then(function (x) { if (L0.root && L0.root.isConnected) _import(a, x); }, function () { _say(a, 'import', 'The file could not be read.'); }); });
    }

    var CSS = [
        '#wsb_root .wsb-rail{display:flex;flex-direction:column;overflow:hidden}#wsb_root .wsb-rail :is(.wsb-ext,.wsb-ext-b,.wsb-lib){flex:1 1 auto;min-height:0;display:flex;flex-direction:column}#wsb_root .wsb-l-top{flex:none}#wsb_root .wsb-l-body{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;position:relative;margin:0 -6px 0 0;padding:0 6px 0 0}#wsb_root .wsb-l-body>*{flex:none}#wsb_root .wsb-l-first{order:-1}#wsb_root .wsb-lib .wsb-moveto,#wsb_root .wsb-rowp .wsb-moveto{align-items:flex-start}#wsb_root :is(.wsb-lib,.wsb-rowp) .wsb-moveto .wsb-btn{margin-top:18px;padding-top:9px;padding-bottom:9px}',
        '#wsb_root .wsb-l-q{display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));gap:5px}',
        '#wsb_root .wsb-l-t{display:flex;flex-direction:column;align-items:center;gap:2px;font:inherit;font-size:10.5px;font-weight:600;line-height:1.15;color:var(--text);background:var(--bg1);border:1px solid var(--border);border-radius:7px;padding:4px 2px 5px;cursor:pointer;min-width:0;text-align:center}',
        '#wsb_root .wsb-l-t[data-drag],#wsb_root .wsb-l-e[data-drag]{cursor:grab}#wsb_root .wsb-l-t:hover,#wsb_root .wsb-l-e:hover{border-color:var(--border-light);background:var(--bg3)}#wsb_root .wsb-l-t[aria-expanded="true"]{border-color:var(--accent)}',
        '#wsb_root .wsb-l-t i{font-style:normal}#wsb_root .wsb-lib svg{display:block;flex:0 0 auto;pointer-events:none}',
        '#wsb_root .wsb-l-at{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:7px;font-size:12px;color:var(--text)}#wsb_root .wsb-l-at .wsb-in{height:28px;padding:3px 8px;font-variant-numeric:tabular-nums}#wsb_root .wsb-l-at span{color:var(--text2)}#wsb_root .wsb-l-w{font-size:11.5px;line-height:1.35;color:var(--text2);margin:4px 0 7px}#wsb_root .wsb-l-w.wsb-l-bad{color:var(--red)}#wsb_root [data-b="quick"]{margin-bottom:7px}',
        '#wsb_root .wsb-l-p{border:1px solid var(--border-light);border-radius:8px;background:var(--bg1);padding:8px 9px;margin:0 0 8px}#wsb_root .wsb-l-tpl{max-height:min(62vh,600px);overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}#wsb_root .wsb-l-none{display:none}',
        '#wsb_root .wsb-l-h{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:12.5px;color:var(--text);margin-bottom:7px}',
        '#wsb_root .wsb-l-x,#wsb_root .wsb-l-m{font:inherit;font-size:15px;line-height:1;color:var(--text2);background:transparent;border:1px solid transparent;border-radius:6px;min-width:28px;min-height:28px;cursor:pointer}#wsb_root .wsb-l-x:hover,#wsb_root .wsb-l-m:hover{border-color:var(--border-light);color:var(--text)}',
        '#wsb_root .wsb-l-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;align-items:start}#wsb_root .wsb-l-c{flex-direction:column;align-items:stretch;margin:0 0 6px}#wsb_root .wsb-l-c .wsb-btn{text-align:left}',
        '#wsb_root .wsb-l-n{font-size:11.5px;line-height:1.4;color:var(--text2);margin:5px 0}#wsb_root .wsb-l-n.wsb-f-err{color:var(--red)}',
        '#wsb_root .wsb-l-s{margin-bottom:7px}#wsb_root .wsb-l-s .wsb-in{height:28px;padding:3px 8px}#wsb_root .wsb-l-all{font:inherit;font-size:11.5px;font-weight:600;color:var(--blue);background:none;border:0;padding:5px 0;cursor:pointer}',
        '#wsb_root .wsb-l-list{position:relative}',
        '#wsb_root .wsb-l-g{font-size:10.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:var(--text2);margin:9px 0 4px}',
        '#wsb_root .wsb-l-r{display:flex;align-items:center;gap:2px}#wsb_root .wsb-l-e{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:7px;font:inherit;font-size:12px;font-weight:600;line-height:1.25;color:var(--text);text-align:left;background:transparent;border:1px solid transparent;border-radius:7px;padding:3px 5px;min-height:38px;cursor:pointer}',
        '#wsb_root .wsb-l-en{min-width:0;overflow-wrap:anywhere}#wsb_root .wsb-l-en small{display:block;font-size:10.5px;font-weight:400;color:var(--text2);margin-top:1px}#wsb_root .wsb-l-e[aria-disabled="true"]{cursor:default}#wsb_root .wsb-l-off{opacity:.72}',
        '#wsb_root .wsb-l-cat{display:flex;justify-content:space-between;align-items:center;width:100%;font:inherit;font-size:12px;font-weight:600;text-align:left;color:var(--text);background:var(--bg1);border:1px solid var(--border);border-radius:6px;padding:7px 9px;margin-top:4px;cursor:pointer}#wsb_root .wsb-l-cat small{font-size:11px;font-weight:400;color:var(--text2)}#wsb_root .wsb-l-cat[aria-expanded="true"]{border-color:var(--accent)}',
        '#wsb_root .wsb-l-in{padding:3px 0 5px}#wsb_root .wsb-l-ed{padding:4px 4px 6px 8px;border-left:2px solid var(--border-light);margin:2px 0 6px}',
        '#wsb_root .wsb-l-ask{border:1px solid var(--yellow);border-radius:7px;padding:8px;font-size:12px;color:var(--text);margin:6px 0}',
        '#wsb_root .wsb-l-d{margin-top:8px;font-size:12px}#wsb_root .wsb-l-d summary{cursor:pointer;color:var(--text2);font-size:11.5px;padding:3px 0}#wsb_root .wsb-l-file{position:relative;overflow:hidden}#wsb_root .wsb-l-file input{position:absolute;inset:0;opacity:0;width:100%;cursor:pointer;font-size:0}',
        '#wsb_root .wsb-lib :is(button,summary,select,input,textarea):focus-visible{outline:2px solid var(--focus);outline-offset:1px}#wsb_root .wsb-l-file:focus-within{outline:2px solid var(--focus)}',
        '#wsb_root .wsb-l-gh{border-top-color:#f2a93b}#wsb_root .wsb-l-gh span{background:#f2a93b}#wsb_root .wsb-l-under span{top:4px}',
        '.wsb-l-chip{position:absolute;z-index:60;pointer-events:none;background:#f2a93b;color:#0d1117;font-size:11.5px;font-weight:700;padding:3px 8px;border-radius:5px;white-space:nowrap}',
        // touch and narrow: larger targets; the list gets no box of its own, the page scrolls
        '@media (pointer:coarse){#wsb_root .wsb-l-e,#wsb_root .wsb-l-cat{min-height:44px}#wsb_root .wsb-l-x,#wsb_root .wsb-l-m{min-width:44px;min-height:44px}#wsb_root .wsb-l-all{min-height:40px}#wsb_root .wsb-lib .wsb-btn{min-height:40px}}',
        '@media (pointer:coarse){#wsb_root :is(.wsb-l-at,.wsb-l-s) .wsb-in{height:36px}}@media (max-width:760px){#wsb_root .wsb-l-q{grid-template-columns:repeat(6,minmax(0,1fr));gap:4px}#wsb_root .wsb-l-t{font-size:9.5px;overflow:hidden}#wsb_root .wsb-l-t i{display:none}#wsb_root .wsb-l-t svg{width:24px;height:27px}#wsb_root .wsb-lib .wsb-in{font-size:16px}}'
    ].join('\n');
    function _css() {
        var d = _doc();
        if (!d || typeof d.createElement !== 'function' || d.getElementById('wsb_css_lib')) return;
        var s = d.createElement('style'); s.id = 'wsb_css_lib'; s.textContent = CSS;
        (d.head || d.documentElement || d.body).appendChild(s);
    }

    var X = G.WTS_schem_ext = G.WTS_schem_ext || {}, mod = { order: 10, slot: 'rail', title: 'Add to the string', html: html, bind: bind, render: render, act: act };
    mod.key = 'lib';
    mod.openAt = function (a, rowId) {
        if (rowId) a.select([rowId]);
        if (typeof a.rail === 'function') a.rail(true);
        L0.pane = ''; L0.pick = null; L0.open = true; _paint(a);
        var q = L0.root ? L0.root.querySelector('[data-k="libq"]') : null;
        if (q) { try { q.focus(); } catch (e) { /* a convenience */ } _into(q); }
        return !!q;
    };
    mod.openPane = function (a, name) { L0.pane = /^(pipe|asm|tpl|line)$/.test(name) ? name : ''; L0.pick = null; L0.ask = null; L0.note = null; if (typeof a.rail === 'function') a.rail(true); _paint(a); _show(); return L0.pane; };
    mod.util = { item: item, target: target, targetText: targetText, insertRows: insertRows, placeRows: placeRows, strip: strip, extent: extent, keep: keep, sizeOptions: sizeOptions, sizeOf: sizeOf, select: _sel, exportFile: exportFile, LINE_NAME: LINE_NAME, CLAMP_NAME: CLAMP_NAME };
    mod.test = { state: function () { return { pane: L0.pane, cat: L0.cat, q: L0.q, open: _isOpen(), pick: L0.pick ? L0.pick.src : null, recent: L0.recent.slice(), dragging: !!(L0.drag && L0.drag.on) }; } };
    X.lib = mod;
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, m = G.WTS_schem_ext && G.WTS_schem_ext.lib, fails = [];
    if (!m || m.slot !== 'rail' || ['html', 'bind', 'render', 'act'].some(function (k) { return typeof m[k] !== 'function'; })) fails.push('the rail module');
    var S = G.WTS_schem, L = G.WTS_schem_lib;
    if (m && S && S.op && L && L.SAMPLES && G.WTS_tubulars) {
        var M = L.SAMPLES.a1.build(), s = M && M.strings.filter(function (x) { return x.role === 'tubing'; })[0];
        if (s) {
            var t = m.util.target(M, s.id, [], L.entry('nipple'));
            if (!t || t.how !== 'above' || t.i !== s.rows.length - 1) fails.push('an item goes above the entry guide');
            var r = m.util.placeRows(M, s.id, 5000, [{ kind: 'nipple', name: 'Landing nipple', len_ft: 2 }, { kind: 'sleeve', name: 'Sliding sleeve', len_ft: 4 }], 'Set', 'Set', {}), x = r.ok ? m.util.extent(r.M, s.id, r.sel) : null;
            if (!x || Math.abs(x.top - 5000) > 1e-6 || Math.abs(x.bot - 5006) > 1e-6) fails.push('a set of rows at a depth');
        }
    }
    if (fails.length && typeof console !== 'undefined') console.error('[schematic library self-test] FAILED: ' + fails.join(', '));
})();
