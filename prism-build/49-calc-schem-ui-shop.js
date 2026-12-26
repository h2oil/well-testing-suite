// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 module — Well Schematic Builder: the Assemblies view (schem-ui-shop), release 6.0
// docs/WELL-SCHEMATIC-PLAN.md section 11 and section 15 'P5'. Engine: 49-calc-schem-shop.js (WTS_schem_shop).
//
// PURPOSE
//   WTS_schem_ext.shop, slot view:assemblies: the list of the assembly records of the well and the editor of one record. The editor has a pane
//   per step (Items, Make-up, Drift, Tests, then Pictures and notes, In the well, Release). Loaded before the page shell (49-calc-schem.js),
//   which reads WTS_schem_ext when it renders. Registered only while WTS_schem.FEATURES.shop is true (plan D12).
//
// RULES
//   - Every change is an operation of WTS_schem_shop handed to api.commit: one step to undo, one writer. Nothing else is stored; which record and
//     pane are open is session state.
//   - The module paints itself (render): the new markup is laid over what is shown (_merge), node by node where the structure is the same, so the
//     field that has the focus and the button being pressed stay. A block whose data-wsb-key changed is replaced.
//   - Fields are untagged text inputs, read in the display unit when edited; a unit typed with the number is understood. A refused value
//     stays in the field with the reason under it.
//   - Works by touch alone: every item has its Up / Down / Duplicate / Delete buttons in its panel. No fixed overlay, no timers.
//   - `solo`: while this view is shown the page leaves out what acts on the strings (library rail, row panel, command box, key figures);
//     `cmd` names the box the "/" key goes to.
//   - Print: a window of its own with the A4 sheet and the browser's print dialog; in the iPhone / iPad app the PDF path of the app.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var DASH = '\u2014';
    var S0 = G.WTS_schem;
    if (!S0 || !S0.FEATURES || S0.FEATURES.shop !== true) return;

    var ST = { id: null, pane: 'items', row: null, rel: null, ask: null, more: false, text: '', pend: null, pv: null, filter: '', form: null, put: null, busy: false, msg: null,
               bad: {},          // refused entries by field address: {t: as typed, e: the reason, l: the field}; kept until corrected or the record is closed
               mine: [] };       // releases made in this session: an Undo that takes one back is journalled
    var PANES = [['items', 'Items'], ['made', 'Make-up'], ['drifted', 'Drift'], ['tested', 'Tests'], ['more', 'Pictures, notes'], ['well', 'In the well'], ['released', 'Release']];

    function _N() { return G.WTS_schem_shop; }
    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
    function _doc() { return (typeof document !== 'undefined' && document) ? document : null; }
    function _root() { var d = _doc(), s = d ? d.querySelector('[data-wsb-ext="shop"]') : null; return s ? s.querySelector('.wsb-ext-b') : null; }
    function _today() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
    function _ios() { var d = _doc(); return !!(d && d.documentElement && d.documentElement.classList && d.documentElement.classList.contains('ios-app')) || typeof G.__reportOverride === 'function'; }
    function _feature(k) { var S = G.WTS_schem; return !!(S && S.FEATURES && S.FEATURES[k] === true); }
    function _well() {
        try { var ls = G.localStorage, c = ls ? JSON.parse(ls.getItem('h2oil_client_info') || 'null') : null; if (c && typeof c.well === 'string' && c.well.trim()) return c.well.trim().slice(0, 80); } catch (e) { /* none */ }
        return '';
    }
    function _wellOf(a) { var M = a.M(); return _well() || (M && M.doc && M.doc.title) || ''; }

    // ── values ─────────────────────────────────────────────────────────────────────────────────────────────
    function _cell(F, v, cat) {      // editable text of a stored value
        if (!_fin(v)) return cat && !_fin(v) && typeof v === 'string' ? v : '';
        if (cat === 'num') return F.dc() ? String(+v.toPrecision(10)).replace('.', ',') : String(+v.toPrecision(10));
        if (cat === 'size') return F.cellNum(v, 'lengthSmall');
        return F.cellNum(v, cat);
    }
    // a typed value → {v} (null = blank) | {err}
    function _read(F, t, cat) {
        t = String(t == null ? '' : t).trim();
        if (cat === 'text' || cat === 'date' || !cat) return { v: t };
        if (t === '') return { v: null };
        var n = F.num(t), q;
        if (cat === 'num') return (_fin(n) && n >= 0) ? { v: n } : { err: 'That is not a number in the number format of the app.' };
        if (cat === 'size') { q = F.parseSize(_fin(n) ? t + (F.metric() ? ' mm' : ' in') : t); return q && q.in > 0 ? { v: q.in } : { err: 'Write a size as ' + (F.metric() ? '88.9 mm or 3-1/2".' : '3-1/2, 3.5 in or 88.9 mm.') }; }
        if (_fin(n)) return n >= 0 ? { v: F.fromDisp(n, cat) } : { err: 'Enter a number of 0 or more.' };
        q = F.qty(t, cat);
        return (q && q.cat === cat && q.v >= 0) ? { v: q.v } : { err: 'That is not a number' + ({ length: ' or a length', pressure: ' or a pressure', torque: ' or a torque' }[cat] || '') + ' in the number format of the app.' };
    }

    // ── building blocks. at = the address of a field: "what|id|key|category" (read by _change) ────────────
    function _in(F, at, v, o) {
        o = o || {};
        var cat = at.split('|')[3], txt = (cat === 'text' || cat === 'date') ? (v || '') : _cell(F, v, cat);
        if (o.ro) return '<span class="wsa-ro">' + esc(o.show != null ? o.show : (txt === '' ? DASH : txt)) + '</span>';
        var q = _own(ST.bad, at) ? ST.bad[at] : null; if (q) txt = q.t;
        if (cat === 'date') return '<input type="date" class="wsb-in" data-at="' + esc(at) + '" aria-label="' + esc(o.aria) + '" value="' + esc(txt) + '" max="2999-12-31">';
        return '<input type="text" class="wsb-in' + (cat !== 'text' ? ' wsa-num' : '') + '" data-at="' + esc(at) + '" data-no-decimal-comma autocomplete="off" autocapitalize="' + (o.caps || 'off') + '" spellcheck="false"' + (cat !== 'text' ? ' inputmode="decimal"' : '') +
            ' maxlength="' + (o.max || (cat === 'text' ? 80 : 24)) + '" aria-label="' + esc(o.aria) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (q ? ' aria-invalid="true"' : '') + ' value="' + esc(txt) + '"><span class="wsa-e' + (q ? ' wsa-bad' : '') + '">' + esc(q ? q.e : (o.warn || '')) + '</span>';
    }
    function _sel(at, v, opts, o) {
        if (o.ro) { var s = opts.filter(function (x) { return x[0] === v; })[0]; return '<span class="wsa-ro">' + esc(s && v ? s[1] : DASH) + '</span>'; }
        return '<select class="wsb-in" data-at="' + esc(at) + '" aria-label="' + esc(o.aria) + '">' + opts.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === (v || '') ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>';
    }
    function _f(label, inner) { return '<label class="wsa-f"><span class="wsa-l">' + esc(label) + '</span>' + inner + '</label>'; }
    // a grid that is a table on a wide page and a list of cards on a phone: each cell carries its heading
    function _grid(cls, heads, rows) {
        return '<div class="wsa-g ' + cls + '"><div class="wsa-gh" aria-hidden="true">' + heads.map(function (h) { return '<span>' + esc(h) + '</span>'; }).join('') + '</div>' + rows.join('') + '</div>';
    }
    function _c(head, inner, cls) { return '<div class="wsa-c' + (cls ? ' ' + cls : '') + '"><span class="wsa-l">' + esc(head) + '</span>' + inner + '</div>'; }
    function _btn(label, act, o) { return G.WTS_schem_page.api().ui.btn(label, act, o); }
    function _mark(kind, t) { return '<span class="wsa-m wsa-' + kind + '">' + ({ ok: '\u2713 ', bad: '\u2717 ', warn: '\u26a0 ' }[kind] || '') + esc(t) + '</span>'; }
    function _badge(x) { return x.state === 'released' ? '<span class="wsa-b wsa-b-r">Released, Rev ' + esc(x.rev) + '</span>' : '<span class="wsa-b">' + (x.rev ? 'Draft for Rev ' + esc(_N().nextRev(x)) : 'Draft') + '</span>'; }

    // what the delete of a record does to its rows in a string: asked of the delete itself
    function _leaves(M, x) {
        var r = _N().remove(M, x.id); if (!r.ok || !r.at.length) return '';
        return ' Its rows stay in ' + esc(r.at[0]) + (r.back ? ' and get ' + esc(_plural(r.back, 'serial number', 'serial numbers')) + ' back' : '') + '.' + (r.lost.length ? ' <b>No row there for the serial numbers ' + esc(r.lost.join(', ')) + ': they are deleted with the record.</b>' : '');
    }
    // the refused entries that are still to be corrected on this record
    function _refused(cur) {
        return Object.keys(ST.bad).filter(function (k) { return k.slice(0, 4) !== 'put|' && _lives(cur, k); }).map(function (k) { return ST.bad[k].l; });
    }
    function _lives(cur, k) { var p = k.split('|'); return !p[1] || p[0] === 'sign' || cur.rows.concat(cur.tests, cur.funcs, cur.pics).some(function (y) { return y.id === p[1]; }); }
    // a refused entry goes with the thing it was typed for (the number of a deleted test is used again), and with an Undo or Redo
    function _stale(a, reason) {
        var N = _N(), M = a.M(), cur = N && M && ST.id ? N.get(M, ST.id) : null;
        if (!cur || reason === 'undo' || reason === 'redo') { ST.bad = {}; return; }
        Object.keys(ST.bad).forEach(function (k) { if (!_lives(cur, k)) delete ST.bad[k]; });
    }

    // ── the list ───────────────────────────────────────────────────────────────────────────────────────────
    function _listHtml(a) {
        var N = _N(), F = a.fmt, M = a.M(), L = M ? N.list(M) : [], sel = a.sel(), s = a.sid(), f = M && sel.length ? sel.filter(function (id) { var q = G.WTS_schem.find(M, id); return q && q.type === 'row' && q.sid === s; }).length : 0;
        var kept = []; try { kept = G.WTS_schem_lib.userLib.list('asm'); } catch (e) { kept = []; }
        var h = '<div class="wsa-top"><div><h3 class="wsa-h">Assembly records</h3><p class="wsb-hint">What was built in the workshop: items with serial numbers and measured lengths, make-up torque, drift, tests and sign-off.</p></div><div class="wsa-acts">' +
            _btn(f ? 'From ' + _plural(f, 'selected row', 'selected rows') : 'From selected rows', 'sh-fromrows', { disabled: !f, title: f ? 'The selected rows of the string become a record' : 'Select the rows in the drawing or in the tally first' }) +
            (kept.length ? '<select class="wsb-in wsa-kept" data-at="kept|||" aria-label="New record from the library"><option value="">From the library\u2026</option>' + kept.map(function (k) { return '<option value="' + esc(k.id) + '">' + esc(k.name) + '</option>'; }).join('') + '</select>' : '') + '</div></div>';
        if (!L.length) return h + '<div class="wsb-empty"><div class="wsb-empty-t">No assembly records yet</div><p>Start a new record and type its items from the top down, or select the rows of an assembly in the drawing and make a record of them.</p></div>';
        if (L.length > 6 || ST.filter) h += '<div class="wsa-filter">' + '<input type="text" class="wsb-in" data-at="filter|||" data-no-decimal-comma autocomplete="off" maxlength="60" aria-label="Find a record by number, name or serial number" placeholder="Find by number, name or serial number" value="' + esc(ST.filter) + '"></div>';
        var q = ST.filter.toLowerCase().trim(), V = L.filter(function (x) { return !q || (N.code(x) + ' ' + x.name + ' ' + x.rows.map(function (r) { return (r.serial || '') + ' ' + (r.partNo || ''); }).join(' ')).toLowerCase().indexOf(q) !== -1; });
        if (!V.length) return h + '<p class="wsb-hint">No record matches \u201c' + esc(ST.filter) + '\u201d.</p>';
        var dup = N.serials(M);
        return h + _grid('wsa-recs', ['No.', 'Name', 'Pipe', 'State', 'Items', 'Length (' + F.lab('length', 'ft') + ')', 'In the well', ''], V.map(function (x) {
            var Z = N.sums(x), w = N.where(M, x.id)[0], st = N.stage(x, { dup: dup[x.id] });
            if (ST.ask === x.id) return '<div class="wsa-r wsa-ask" data-wsb-key="ask:' + x.id + '"><div class="wsa-wide">Delete ' + esc(N.code(x)) + ' \u201c' + esc(x.name) + '\u201d' + (x.rels.length ? ' with its ' + _plural(x.rels.length, 'release', 'releases') : '') + '? Its number is not used again.' + _leaves(M, x) + '</div><div class="wsa-acts">' + _btn('Delete', 'sh-del2', { v: x.id, cls: 'wsa-danger' }) + _btn('Keep it', 'sh-del0', { v: x.id }) + '</div></div>';
            return '<div class="wsa-r" data-wsb-key="rec:' + x.id + '">' + _c('No.', '<button type="button" class="wsb-lnk" data-act="sh-open" data-v="' + x.id + '" aria-label="Open ' + esc(N.code(x)) + '">' + esc(N.code(x)) + '</button>') + _c('Name', '<b>' + esc(x.name) + '</b>') + _c('Pipe', esc(N.pipeText(x.pipe))) +
                _c('State', _badge(x) + (x.state === 'draft' && st ? '<span class="wsa-sub">' + esc(N.STEPS[st]) + '</span>' : '')) + _c('Items', esc(String(Z.items)), 'n') + _c('Length (' + F.lab('length', 'ft') + ')', esc((Z.nom ? '\u2248 ' : '') + F.fmt(F.dv(Z.len_ft, 'length'), 2, 2)), 'n') +
                _c('In the well', w ? esc(w.name + ', ' + F.depth(w.top_ft)) + (N.differs(M, x.id, w.sid).length ? ' ' + _mark('warn', 'differs') : '') : DASH) +
                '<div class="wsa-acts">' + _btn('Copy', 'sh-copy', { v: x.id, aria: 'Copy ' + N.code(x) }) + _btn('Delete', 'sh-del', { v: x.id, aria: 'Delete ' + N.code(x) }) + '</div></div>';
        }));
    }

    // ── the panes of one record. x = the record shown, ro = nothing can be edited ──────────────────────────
    function _pipeOpts(F, x) {
        var L = G.WTS_schem_lib, out = [], cur = x.pipe.od_in ? _pipeVal(x.pipe) : '', seen = !cur;
        [['tubing', 'Tubing'], ['casing', 'Casing']].forEach(function (t) {
            var list = []; try { list = L.sizes(t[0]); } catch (e) { list = []; }
            list.forEach(function (z) { z.weights.forEach(function (w) { var v = t[0] + '|' + z.od_in + '|' + w; if (v === cur) seen = true; out.push([v, t[1] + ' ' + z.name + ' ' + F.fmt(F.dv(w, 'linearMass'), 1, 2) + ' ' + F.lab('linearMass', 'lb/ft')]); }); });
        });
        if (!seen) out.unshift([cur, _N().pipeText(x.pipe)]);
        return [['', 'Not set']].concat(out);
    }
    function _pipeVal(p) { return (/^(casing|liner|slotliner)$/.test(p.kind) ? 'casing' : 'tubing') + '|' + p.od_in + '|' + (p.wt_ppf || ''); }
    var DFT = [['', DASH], ['pass', 'Pass'], ['fail', 'Fail'], ['na', 'n/a']], RES = [['', DASH], ['pass', 'Pass'], ['fail', 'Fail']];

    function _pickOpts(L) {
        return '<option value="">Pick an item\u2026</option>' + L.CATS.map(function (c) {
            var e = L.byCat(c.key).filter(function (q) { return q.cat === c.key && Array.isArray(q.roles) && q.roles.length; });
            return e.length ? '<optgroup label="' + esc(c.name) + '">' + e.map(function (q) { return '<option value="' + esc(q.key) + '">' + esc(q.name) + '</option>'; }).join('') + '</optgroup>' : '';
        }).join('');
    }
    function _items(a, x, ro) {
        var N = _N(), F = a.fmt, M = a.M(), lu = F.lab('length', 'ft'), su = F.lab('lengthSmall', 'in'), dup = ro ? {} : N.serials(M, x.id), Z = N.sums(x), h = '';
        h += '<div class="wsa-fs">' + _f('Name', _in(F, 'rec||name|text', x.name, { ro: ro, aria: 'Name of the assembly', caps: 'sentences' })) + _f('Pipe of the assembly', _sel('pipe|||', x.pipe.od_in ? _pipeVal(x.pipe) : '', ro ? [[x.pipe.od_in ? _pipeVal(x.pipe) : '', N.pipeText(x.pipe)]] : _pipeOpts(F, x), { ro: ro, aria: 'Pipe size and weight of the assembly' })) +
            _f('Grade', _in(F, 'pipe||grade|text', x.pipe.grade, { ro: ro, aria: 'Pipe grade of the assembly', max: 24, caps: 'characters' })) + '</div>';
        if (!ro) {
            h += '<div class="wsa-cmd"><label class="wsa-l" for="wsb_sh_cmd">Type the items from the top down</label><div class="wsb-cmdin"><input type="text" id="wsb_sh_cmd" class="wsb-in" data-no-decimal-comma autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="2000" aria-describedby="wsb_sh_pv" placeholder="' +
                (F.metric() ? 'pup joint 3 m; landing nipple; 2 pup joint 1.5 m' : 'pup joint 10 ft; landing nipple; 2 pup joint 4 ft').replace(/(\d)\.(\d)/g, F.dc() ? '$1,$2' : '$1.$2') + '" value="' + esc(ST.text) + '">' + _btn('Apply', 'sh-cmd', { title: 'Shows a preview first; press it again to make the change' }) +
                '<select class="wsb-in wsa-pick" data-at="pick|||" aria-label="Pick an item from the library to add">' + _pickOpts(a.lib) + '</select></div>' +
                '<div id="wsb_sh_pv" class="wsa-pv" role="status" aria-live="polite">' + (ST.pv ? '<div class="wsb-pv"><div class="wsb-pv-h">' + (ST.pend ? 'Preview \u2014 press Enter again, or Apply:' : 'Nothing was changed:') + '</div><ul class="wsb-pv-l">' + ST.pv.map(function (l) { return '<li class="wsb-pv-' + l.kind + '">' + esc(l.text) + '</li>'; }).join('') + '</ul></div>' : '') + '</div></div>';
        }
        if (!x.rows.length) return h + '<p class="wsb-hint">No items yet. The first item is the top of the assembly.</p>';
        var dr = N.drawing(x, { height: Math.min(640, Math.max(240, x.rows.length * 46)), theme: 'paper', uid: 'wsau' });
        h += '<div class="wsa-two">' + (dr ? '<figure class="wsa-fig">' + dr.svg + '</figure>' : '') + '<div class="wsa-body">' + _grid('wsa-items', ['#', 'Item', 'Tag', 'OD \u00d7 ID (' + su + ')', 'Length (' + lu + ')', 'Measured (' + lu + ')', 'Diff.', 'Serial no.', 'Part no.', 'Pre-drift'], x.rows.map(function (r, i) {
            var at = function (k, c) { return 'row|' + r.id + '|' + k + '|' + c; }, of = ' of item ' + (i + 1) + ', ' + r.name, on = !ro && ST.row === r.id, dm = _fin(r.meas_ft) ? r.meas_ft - r.len_ft : null;
            var dia = function (v) { return _fin(v) ? (F.metric() ? F.fmt(F.dv(v, 'lengthSmall'), 1, 1) : F.fmt(v, 0, 3)) : DASH; };
            var t = '<div class="wsa-r' + (on ? ' wsa-on' : '') + '" data-wsb-key="row:' + r.id + '">' + _c('No.', ro ? '<b>' + (i + 1) + '</b>' : '<button type="button" class="wsb-lnk" data-act="sh-row" data-v="' + r.id + '" aria-expanded="' + on + '" aria-label="Details of item ' + (i + 1) + ', ' + esc(r.name) + '">' + (i + 1) + '</button>') +
                _c('Item', '<b class="wsa-in">' + esc(r.name) + '</b>') + _c('Tag', _in(F, at('tag', 'text'), r.tag, { ro: ro, aria: 'Tag' + of, max: 40 })) + _c('OD \u00d7 ID (' + su + ')', '<span class="wsa-ro">' + esc(dia(r.od_in) + ' \u00d7 ' + dia(r.id_in)) + '</span>') +
                _c('Length (' + lu + ')', _in(F, at('len_ft', 'length'), r.len_ft, { ro: ro, show: (r.lenNom ? '\u2248 ' : '') + F.fmt(F.dv(r.len_ft, 'length'), 2, 3), aria: 'Length' + of, warn: r.lenNom && !ro ? '\u2248 placeholder' : '' })) + _c('Measured (' + lu + ')', _in(F, at('meas_ft', 'length'), r.meas_ft, { ro: ro, show: _fin(r.meas_ft) ? F.fmt(F.dv(r.meas_ft, 'length'), 2, 3) : DASH, aria: 'Measured length' + of })) +
                _c('Difference (' + lu + ')', '<span class="wsa-ro">' + esc(dm === null ? DASH : (dm > 5e-5 ? '+' : (dm < -5e-5 ? '\u2212' : '')) + F.fmt(Math.abs(F.dv(dm, 'length')), 2, 3)) + '</span>', 'n') +
                _c('Serial no.', _in(F, at('serial', 'text'), r.serial, { ro: ro, aria: 'Serial number' + of, caps: 'characters', warn: dup[r.id] || '' })) + _c('Part no.', _in(F, at('partNo', 'text'), r.partNo, { ro: ro, aria: 'Part number' + of, caps: 'characters' })) + _c('Pre-drift', _sel(at('dft', 'text'), r.dft, DFT, { ro: ro, aria: 'Pre-drift result' + of }), r.dft === 'fail' ? 'wsa-cbad' : '') + '</div>';
            return t + (on ? _rowPanel(a, x, r, i) : '');
        })) + '<div class="wsa-tot">' + esc(_plural(Z.items, 'item', 'items') + ', length ' + (Z.nom ? '\u2248 ' : '') + F.len(Z.len_ft) + (Z.meas_ft !== null ? ', measured ' + F.len(Z.meas_ft) : (Z.noMeas < Z.items ? ', ' + (Z.items - Z.noMeas) + ' of ' + Z.items + ' measured' : ''))) + (ro ? '' : ' ' + _btn('Use the measured lengths', 'sh-meas', { disabled: Z.noMeas === Z.items })) + '</div></div></div>';
        return h;
    }
    function _rowPanel(a, x, r, i) {
        var F = a.fmt, su = F.lab('lengthSmall', 'in'), at = function (k, c) { return 'row|' + r.id + '|' + k + '|' + c; }, of = ' of item ' + (i + 1) + ', ' + r.name;
        var fl = function (l, k, c, o) { return _f(l, _in(F, at(k, c), r[k], Object.assign({ aria: l + of }, o || {}))); };
        return '<div class="wsa-det" data-wsb-key="det:' + r.id + '"><div class="wsa-acts">' + _btn('\u2191 Up', 'sh-up', { v: r.id, disabled: i === 0, aria: 'Move item ' + (i + 1) + ' up' }) + _btn('\u2193 Down', 'sh-down', { v: r.id, disabled: i === x.rows.length - 1, aria: 'Move item ' + (i + 1) + ' down' }) +
            _btn('Duplicate', 'sh-dup', { v: r.id, aria: 'Duplicate item ' + (i + 1) }) + _btn('Delete item', 'sh-rdel', { v: r.id, cls: 'wsa-danger', aria: 'Delete item ' + (i + 1) }) + _btn('Close', 'sh-row', { v: r.id, aria: 'Close the details' }) + '</div><div class="wsa-fs">' +
            fl('Name', 'name', 'text', { caps: 'sentences' }) + fl('OD (' + su + ')', 'od_in', 'size') + fl('ID (' + su + ')', 'id_in', 'size', { warn: _fin(r.od_in) && _fin(r.id_in) && r.id_in >= r.od_in ? 'not smaller than the OD' : '' }) + fl('Weight (' + F.lab('linearMass', 'lb/ft') + ')', 'wt_ppf', 'linearMass') + fl('Grade', 'grade', 'text', { caps: 'characters' }) +
            fl('Top end', 'topEnd', 'text') + fl('Bottom end', 'botEnd', 'text') + fl('Material', 'material', 'text', { caps: 'characters' }) + fl('Certificate no.', 'cert', 'text', { caps: 'characters' }) + fl('Own drift (' + su + ')', 'dfto_in', 'size') + fl('Note', 'note', 'text', { caps: 'sentences', max: 300 }) + '</div></div>';
    }
    function _made(a, x, ro) {
        var N = _N(), F = a.fmt, tu = F.lab('torque', 'lbf\u00b7ft'), C = N.conns(x);
        var h = '<div class="wsa-fs">' + _f('Made up by', _in(F, 'mk||by|text', x.mk.by, { ro: ro, aria: 'Made up by', caps: 'words', max: 60 })) + _f('Date', _in(F, 'mk||date|date', x.mk.date, { ro: ro, aria: 'Make-up date' })) + _f('Thread compound', _in(F, 'mk||compound|text', x.mk.compound, { ro: ro, aria: 'Thread compound' })) + _f('Torque unit / tong', _in(F, 'mk||tool|text', x.mk.tool, { ro: ro, aria: 'Torque unit or tong' })) + '</div>';
        if (!C.length) return h + '<p class="wsb-hint">An assembly needs two items to have a connection.</p>';
        h += '<p class="wsb-hint">The range comes from the data sheet of the connection: it is entered, not looked up.</p>';
        return h + _grid('wsa-conns', ['Join', 'Between', 'Min. (' + tu + ')', 'Opt. (' + tu + ')', 'Max. (' + tu + ')', 'Applied (' + tu + ')', 'Result', ''], C.map(function (c) {
            var at = function (k) { return 'conn|' + c.up.id + '|' + k + '|torque'; }, nm = (c.i + 1) + '\u2013' + (c.i + 2), of = ' torque of the connection of items ' + (c.i + 1) + ' and ' + (c.i + 2), sh = function (v) { return _fin(v) ? F.fmt(F.dv(v, 'torque'), 0, 0) : DASH; };
            var ends = [c.up.botEnd, c.lo.topEnd].filter(Boolean).join(' \u00d7 ');
            var res = c.bad ? _mark('bad', 'range not in rising order') : (c.mark === 'ok' ? _mark('ok', 'in range') : (c.mark === 'low' ? _mark('bad', 'below minimum') : (c.mark === 'high' ? _mark('bad', 'above maximum') : (c.app ? _mark('warn', 'no range') : DASH))));
            return '<div class="wsa-r" data-wsb-key="con:' + c.up.id + '-' + c.lo.id + '">' + _c('Join', '<b>' + nm + '</b>') + _c('Between', '<span>' + esc(c.up.name) + ' / ' + esc(c.lo.name) + (ends ? '<span class="wsa-sub">' + esc(ends) + '</span>' : '') + '</span>') +
                [['min', 'Min.', 'Minimum'], ['opt', 'Opt.', 'Optimum'], ['max', 'Max.', 'Maximum'], ['app', 'Applied', 'Applied']].map(function (k) { return _c(k[1] + ' (' + tu + ')', _in(F, at(k[0]), c[k[0]], { ro: ro, show: sh(c[k[0]]), aria: k[2] + of })); }).join('') + _c('Result', res) +
                '<div class="wsa-acts">' + (ro || C.length < 2 ? '' : _btn('Copy the range', 'sh-range', { v: c.up.id, disabled: !(c.min || c.opt || c.max), title: 'Copy this range to the connections that have none', aria: 'Copy the range of connection ' + nm + ' to the connections that have none' })) + '</div></div>';
        }));
    }
    // a result entered before the last change to the items: said beside it, with the way to keep it
    function _old(t, v, ro, aria) { return !t.stale ? '' : '<div class="wsa-old">' + _mark('warn', 'Entered before the last change to the items.') + (ro ? '' : _btn('It still holds', 'sh-hold', { v: v, aria: aria })) + '</div>'; }
    function _drift(a, x, ro) {
        var N = _N(), F = a.fmt, D = N.drift(x), su = F.lab('lengthSmall', 'in'), v = '';
        if (D.size_in && D.fits === true) v = _mark('ok', 'The drift is smaller than the smallest bore.');
        else if (D.fits === false) v = _mark('bad', 'The drift of ' + F.dia(D.size_in) + ' does not pass the smallest bore, ' + F.dia(D.min_in) + ' (' + D.min_row.name + '): use a special drift.');
        else if (!D.size_in) v = _mark('warn', 'No drift size yet: enter a special drift, or set the pipe of the assembly.');
        else if (D.min_in) v = _mark('warn', 'The drift passes every bore that is entered, but ' + _plural(D.noId, 'item has', 'items have') + ' no bore: the smallest bore is not known.');
        else v = _mark('warn', 'No item has a bore entered, so the drift cannot be compared.');
        if (D.noId && D.min_in && D.fits === false) v += '<div class="wsb-hint">' + esc(_plural(D.noId, 'item has', 'items have') + ' no bore entered and ' + (D.noId === 1 ? 'is' : 'are') + ' not in this comparison.') + '</div>';
        v += _old(x.drift, 'drift', ro, 'The drift result still holds');
        return '<div class="wsa-kpis"><div><span class="wsa-l">Standard drift</span><b>' + esc(D.std_in ? F.dia(D.std_in) : DASH) + '</b><span class="wsa-sub">' + esc(D.std_in ? 'pipe table, ' + D.std_from : 'no pipe size with a table drift') + '</span></div><div><span class="wsa-l">Drift used</span><b>' + esc(D.size_in ? F.dia(D.size_in) : DASH) + '</b><span class="wsa-sub">' + (D.special ? 'special' : (D.size_in ? 'standard' : '')) + '</span></div><div><span class="wsa-l">Smallest bore</span><b>' +
            esc(D.min_in ? F.dia(D.min_in) : DASH) + '</b><span class="wsa-sub">' + esc(D.min_row ? D.min_row.name + (D.noId ? ', of the bores entered' : '') : '') + '</span></div></div><div class="wsa-v">' + v + '</div><div class="wsa-fs">' +
            _f('Special drift (' + su + ')', _in(F, 'drift||special_in|size', x.drift.special_in, { ro: ro, aria: 'Special drift diameter', ph: 'blank = standard' })) + _f('Result after make-up', _sel('drift||result|text', x.drift.result, RES, { ro: ro, aria: 'Drift result after make-up' })) + _f('Drifted by', _in(F, 'drift||by|text', x.drift.by, { ro: ro, aria: 'Drifted by', caps: 'words', max: 60 })) +
            _f('Date', _in(F, 'drift||date|date', x.drift.date, { ro: ro, aria: 'Drift date' })) + _f('Remark', _in(F, 'drift||note|text', x.drift.note, { ro: ro, aria: 'Drift remark', caps: 'sentences', max: 200 })) + '</div>';
    }
    function _tests(a, x, ro) {
        var N = _N(), F = a.fmt, pu = F.lab('pressure', 'psi'), P = function (v) { return _fin(v) ? F.fmt(F.dv(v, 'pressure'), 0, 0) : DASH; };
        var h = '<div class="wsa-sech"><h4 class="wsa-h4">Pressure tests</h4>' + (ro ? '' : _btn('Add a pressure test', 'sh-tadd')) + '</div><div class="wsa-fs">' + _f('Accepted drop (%)', _in(F, 'rec||lim_pct|num', x.lim_pct, { ro: ro, aria: 'Accepted pressure drop in percent', ph: 'your criterion' })) + '</div>';
        h += !x.tests.length ? '<p class="wsb-hint">None entered.</p>' : _grid('wsa-tests', ['Test', 'Side', 'Pressure (' + pu + ')', 'Hold (min)', 'End pressure (' + pu + ')', 'Drop', 'Date', 'Result', ''], x.tests.map(function (t, i) {
            var at = function (k, c) { return 'test|' + t.id + '|' + k + '|' + c; }, of = ' of pressure test ' + (i + 1), q = N.test(t, x.lim_pct);
            var d = q.drop_psi === null ? DASH : (q.drop_psi < 0 ? 'rise ' : '') + P(Math.abs(q.drop_psi)) + ' ' + pu + ' (' + F.fmt(Math.abs(q.drop_pct), 2, 2) + ' %)';
            return '<div class="wsa-r" data-wsb-key="t:' + t.id + '">' + _c('Test', _in(F, at('name', 'text'), t.name, { ro: ro, aria: 'Name' + of, caps: 'sentences' })) + _c('Side', _sel(at('side', 'text'), t.side, N.SIDES, { ro: ro, aria: 'Side' + of })) + _c('Pressure (' + pu + ')', _in(F, at('p_psi', 'pressure'), t.p_psi, { ro: ro, show: P(t.p_psi), aria: 'Test pressure' + of })) +
                _c('Hold (min)', _in(F, at('hold_min', 'num'), t.hold_min, { ro: ro, aria: 'Hold time in minutes' + of })) + _c('End pressure (' + pu + ')', _in(F, at('end_psi', 'pressure'), t.end_psi, { ro: ro, show: P(t.end_psi), aria: 'End pressure' + of })) + _c('Drop', '<span class="wsa-ro">' + esc(d) + '</span>') + _c('Date', _in(F, at('date', 'date'), t.date, { ro: ro, aria: 'Date' + of })) +
                _c('Result', q.verdict === 'pass' ? _mark('ok', 'within ' + F.fmt(x.lim_pct, 0, 2) + ' %') : (q.verdict === 'fail' ? _mark('bad', 'over ' + F.fmt(x.lim_pct, 0, 2) + ' %') : (q.verdict === 'rise' ? _mark('warn', 'rise over ' + F.fmt(x.lim_pct, 0, 2) + ' %: check the entry') : (q.drop_psi === null ? DASH : '<span class="wsa-sub">no limit set</span>'))) + _old(t, t.id, ro, 'Pressure test ' + (i + 1) + ' still holds')) + '<div class="wsa-acts">' + (ro ? '' : _btn('Delete', 'sh-tdel', { v: t.id, aria: 'Delete pressure test ' + (i + 1) })) + '</div></div>';
        }));
        h += '<div class="wsa-sech"><h4 class="wsa-h4">Function tests</h4>' + (ro ? '' : _btn('Add a function test', 'sh-fadd')) + '</div>';
        h += !x.funcs.length ? '<p class="wsb-hint">None entered.</p>' : _grid('wsa-funcs', ['Test', 'Result', 'Remark', ''], x.funcs.map(function (t, i) {
            var at = function (k) { return 'func|' + t.id + '|' + k + '|text'; }, of = ' of function test ' + (i + 1);
            return '<div class="wsa-r" data-wsb-key="f:' + t.id + '">' + _c('Test', _in(F, at('name'), t.name, { ro: ro, aria: 'Name' + of, caps: 'sentences', ph: 'open and close the sleeve' })) + _c('Result', _sel(at('result'), t.result, RES, { ro: ro, aria: 'Result' + of }), t.result === 'fail' ? 'wsa-cbad' : '') + _c('Remark', _in(F, at('note'), t.note, { ro: ro, aria: 'Remark' + of, caps: 'sentences', max: 200 })) + '<div class="wsa-acts">' + (ro ? '' : _btn('Delete', 'sh-fdel', { v: t.id, aria: 'Delete function test ' + (i + 1) })) + '</div></div>';
        }));
        return h;
    }
    function _more(a, x, ro) {
        var N = _N(), F = a.fmt, L = a.lib, h = '', tools = x.rows.map(function (r, i) { return { r: r, i: i }; }).filter(function (q) { var e = L.entry(q.r.kind); return !(e && (e.pipe || e.cat === 'tubulars')); });      // tools only: pipe, pups and couplings have theirs in the details of the item
        h += '<h4 class="wsa-h4">Material of the tools</h4>' + (!tools.length ? '<p class="wsb-hint">No tools in the assembly.</p>' : _grid('wsa-mat', ['#', 'Item', 'Material', 'Certificate no.', 'Rating (' + F.lab('pressure', 'psi') + ')'], tools.map(function (q) {
            var r = q.r, at = function (k, c) { return 'row|' + r.id + '|' + k + '|' + c; }, of = ' of item ' + (q.i + 1) + ', ' + r.name;
            return '<div class="wsa-r" data-wsb-key="mat:' + r.id + '">' + _c('No.', '<b>' + (q.i + 1) + '</b>') + _c('Item', '<b class="wsa-in">' + esc(r.name) + '</b>') + _c('Material', _in(F, at('material', 'text'), r.material, { ro: ro, aria: 'Material' + of, caps: 'characters' })) + _c('Certificate no.', _in(F, at('cert', 'text'), r.cert, { ro: ro, aria: 'Certificate number' + of, caps: 'characters' })) + _c('Rating (' + F.lab('pressure', 'psi') + ')', _in(F, at('rating_psi', 'pressure'), r.rating_psi, { ro: ro, show: _fin(r.rating_psi) ? F.fmt(F.dv(r.rating_psi, 'pressure'), 0, 0) : DASH, aria: 'Pressure rating' + of })) + '</div>';
        })));
        if (_feature('pictures')) {
            var can = !ro && (!_ios() || N.iosPics);
            h += '<div class="wsa-sech"><h4 class="wsa-h4">Pictures and certificates</h4>' + (can && x.pics.length < N.MAX.pics ? '<label class="wsb-btn wsa-file' + (ST.busy ? ' wsa-dis' : '') + '">' + (ST.busy ? 'Working\u2026' : 'Add pictures') + '<input type="file" accept="image/*" multiple data-at="file|||" aria-label="Add pictures"' + (ST.busy ? ' disabled' : '') + '></label>' : '') + '</div>';
            if (!ro && !can) h += '<p class="wsb-hint">Pictures are added in the web version for now. Pictures already on the record are shown here.</p>';
            else if (!ro) h += '<p class="wsb-hint">Up to ' + N.MAX.pics + ' pictures. Each is made smaller, and the place and camera data in it are left out. They go with the project file.</p>';
            if (x.pics.length && N.pics.ready() && !N.pics.durable()) h += '<div class="wsa-v">' + _mark('warn', 'This browser keeps pictures only while the page is open: save the project to keep them.') + '</div>';
            if (x.pics.length) h += '<div class="wsa-pics">' + x.pics.map(function (p, i) {
                var d = N.pics.get(p.id), at = function (k) { return 'pic|' + p.id + '|' + k + '|text'; };
                return '<figure class="wsa-pic" data-wsb-key="pic:' + p.id + (d ? '' : ':none') + '">' + (d ? '<img src="' + d + '" alt="' + esc(p.name || 'Picture ' + (i + 1)) + '">' : '<div class="wsa-nopic">' + (N.pics.ready() ? 'This picture is not on this device.' : 'Loading\u2026') + '</div>') +
                    _sel(at('kind'), p.kind, N.pics.KINDS, { ro: ro, aria: 'Kind of picture ' + (i + 1) }) + _in(F, at('name'), p.name, { ro: ro, aria: 'Caption of picture ' + (i + 1), caps: 'sentences', ph: 'Caption' }) + (ro ? '' : _btn('Remove', 'sh-pdel', { v: p.id, aria: 'Remove picture ' + (i + 1) })) + '</figure>';
            }).join('') + '</div>';
        }
        h += '<h4 class="wsa-h4">Notes</h4>' + (ro ? '<div class="wsa-note">' + (x.note ? esc(x.note) : DASH) + '</div>' : '<textarea class="wsb-in" rows="4" maxlength="2000" data-no-decimal-comma data-at="rec||note|long" aria-label="Notes of the record">' + esc(x.note) + '</textarea>');
        h += '<h4 class="wsa-h4">Sign-off</h4>' + _grid('wsa-signs', ['Role', 'Name', 'Date'], x.sign.map(function (s) {
            return '<div class="wsa-r" data-wsb-key="s:' + esc(s.role) + '">' + _c('Role', '<b>' + esc(s.role) + '</b>') + _c('Name', _in(F, 'sign|' + s.role + '|name|text', s.name, { ro: ro, aria: s.role + ', name', caps: 'words', max: 60 })) + _c('Date', _in(F, 'sign|' + s.role + '|date|date', s.date, { ro: ro, aria: s.role + ', date' })) + '</div>';
        }));
        return h;
    }
    function _inWell(a, x) {
        var N = _N(), F = a.fmt, M = a.M(), W = N.where(M, x.id), lu = F.lab('length', 'ft');
        if (W.length) return W.map(function (w) {
            var d = N.differs(M, x.id, w.sid);
            return '<p><b>' + esc(N.code(x)) + '</b> is in <b>' + esc(w.name) + '</b>, ' + esc(F.depth(w.top_ft)) + ' to ' + esc(F.depth(w.bot_ft)) + '.</p><div class="wsa-v">' + (d.length ? _mark('warn', 'It differs from its record:') + '<ul>' + d.slice(0, 12).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + (d.length > 12 ? '<li>' + esc('and ' + (d.length - 12) + ' more') + '</li>' : '') + '</ul>' : _mark('ok', 'The rows in the string are as the record.')) +
                '</div><div class="wsa-acts">' + _btn('Show it in the drawing', 'sh-show', { v: w.sid }) + (d.length ? _btn('Make the string as the record', 'sh-sync', { v: w.sid, pri: true }) : '') + '</div>';
        }).join('') + '<p class="wsb-hint">Serial numbers stay on the record; the rows in the string carry the number ' + esc(N.code(x)) + ' as their group.</p>';
        var T = (M.strings || []); if (!T.length) return '<p class="wsb-hint">There is no string in the schematic yet. Start one in the drawing, then put the assembly into it here.</p>';
        var p = ST.put || (ST.put = { sid: a.sid(), md: '' }); if (!T.some(function (s) { return s.id === p.sid; })) p.sid = a.sid() || T[0].id;
        var pb = _own(ST.bad, 'put|md||') ? ST.bad['put|md||'] : null;
        return '<p>Put the ' + esc(_plural(x.rows.length, 'item', 'items')) + ' of ' + esc(N.code(x)) + ' into a string as one group.</p>' + (x.state === 'draft' ? '<div class="wsa-v">' + _mark('warn', 'The record is a draft. A later change to it is reported here, and the string can be made as the record again.') + '</div>' : '') + '<div class="wsa-fs">' +
            _f('String', _sel('put|sid||', p.sid, T.map(function (s) { return [s.id, s.name]; }), { aria: 'String the assembly goes into' })) + _f('Top of the assembly at (' + lu + ')', '<input type="text" class="wsb-in wsa-num" data-at="put|md||" data-no-decimal-comma autocomplete="off" inputmode="decimal" maxlength="24" aria-label="Measured depth of the top of the assembly" value="' + esc(p.md) + '"' + (pb ? ' aria-invalid="true"' : '') + '><span class="wsa-e' + (pb ? ' wsa-bad' : '') + '">' + esc(pb ? pb.e : '') + '</span>') + '</div><div class="wsa-acts">' +
            _btn('Put it at this depth', 'sh-put', { v: 'md', pri: true, disabled: !x.rows.length }) + _btn('Put it below the last row', 'sh-put', { v: 'end', disabled: !x.rows.length }) + '</div>';
    }
    function _release(a, x, cur) {
        var N = _N(), h = '', fm = ST.form || (ST.form = { by: '', role: '', date: _today() }), open = [];
        if (cur.state === 'draft') {
            var ref = _refused(cur); if (ref.length) h += '<div class="wsa-v">' + _mark('warn', _plural(ref.length, 'typed value was', 'typed values were') + ' not accepted and ' + (ref.length === 1 ? 'is' : 'are') + ' not on the record: ' + ref.join('; ') + '.') + '</div>';
            N.steps(cur, { dup: N.serials(a.M(), cur.id) }).slice(0, 4).forEach(function (s) { s.open.forEach(function (t) { open.push(s.name + ': ' + t); }); });
            h += '<p>A release locks the record as <b>Rev ' + esc(N.nextRev(cur)) + '</b> and gives it a fingerprint. To change it later, start the next revision.</p>' + (open.length ? '<div class="wsa-v">' + _mark('warn', _plural(open.length, 'point is', 'points are') + ' still open. They are kept with the release:') + '<ul>' + open.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' : '<div class="wsa-v">' + _mark('ok', 'Every step is complete.') + '</div>') +
                '<div class="wsa-fs">' + _f('Released by', _in(a.fmt, 'form||by|text', fm.by, { aria: 'Released by', caps: 'words', max: 60 })) + _f('Role', _in(a.fmt, 'form||role|text', fm.role, { aria: 'Role of the person who releases', caps: 'sentences', max: 60, ph: 'for example workshop supervisor' })) + _f('Date', _in(a.fmt, 'form||date|date', fm.date, { aria: 'Release date' })) + '</div><div class="wsa-acts">' + _btn('Release as Rev ' + N.nextRev(cur), 'sh-rel', { pri: true, disabled: !cur.rows.length }) + '</div>';
        } else h += '<p>The record is released and locked. Start the next revision to change it; the release is kept.</p><div class="wsa-acts">' + _btn('Start Rev ' + N.nextRev(cur), 'sh-rev', { pri: true }) + '</div>';
        if (cur.rels.length) h += '<h4 class="wsa-h4">Releases</h4>' + _grid('wsa-rels', ['Rev', 'Released by', 'Date', 'Fingerprint', 'Open points', ''], cur.rels.map(function (r, i) {
            var v = N.verify(cur, i);
            return '<div class="wsa-r" data-wsb-key="rel:' + esc(r.rev) + '">' + _c('Rev', '<b>' + esc(r.rev) + '</b>') + _c('Released by', esc(r.by + (r.role ? ', ' + r.role : ''))) + _c('Date', esc(r.date)) + _c('Fingerprint', '<span class="wsa-fp">' + esc(r.fp || DASH) + '</span>' + (v === true ? _mark('ok', 'unchanged') : (v === false ? _mark('bad', 'the content does not match') : ''))) + _c('Open points', esc(String(r.open.length)), 'n') +
                '<div class="wsa-acts">' + _btn('View', 'sh-view', { v: i, aria: 'View Rev ' + r.rev }) + _btn('Print', 'sh-print', { v: i, aria: 'Print Rev ' + r.rev }) + '</div></div>';
        }).reverse()) + '<p class="wsb-hint">The fingerprint shows whether the kept content was changed after the release. It is not a signature.</p>';
        return h;
    }
    function _qr(x, i) { var Q = G.WTS_qr, m = _feature('qr') && Q ? Q.encode(_N().qrText(x, i), { ec: 'M' }) : null; return m ? '<div class="wsa-qr">' + Q.svg(m, 44, { title: _N().qrText(x, i) }) + '</div>' : ''; }
    function _recHtml(a, cur) {
        var N = _N(), old = ST.rel !== null ? N.released(cur, ST.rel) : null, x = old || cur, ro = !!old || cur.state === 'released', T = N.steps(cur, { dup: N.serials(a.M(), cur.id) }), wrong = N.altered(a.M(), cur.id), done = {}, left = {};
        T.forEach(function (s) { done[s.key] = s.done; left[s.key] = s.open.length; });
        var h = '<div class="wsa-top"><div class="wsa-id">' + _qr(cur, old ? ST.rel : undefined) + '<div><button type="button" class="wsb-btn" data-act="sh-back">\u2039 All records</button><h3 class="wsa-h">' + esc(N.code(cur)) + ' <span class="wsa-nm">' + esc(x.name) + '</span></h3>' + _badge(cur) + '</div></div><div class="wsa-acts">' +
            _btn('Print sheet', 'sh-print', { v: old ? ST.rel : '' }) + _btn('Workbook (.xlsx)', 'sh-book', { v: old ? ST.rel : '' }) + _btn('Copy', 'sh-copy', { v: cur.id, aria: 'Copy this record' }) + _btn('Keep in the library', 'sh-keep', { title: 'Keep the items as a pattern on this device', disabled: !x.rows.length }) + '</div></div>';
        if (_feature('pictures') && x.pics.length && N.pics.ready() && x.pics.some(function (p) { return !N.pics.get(p.id); })) h += '<div class="wsa-v">' + _mark('warn', 'Some pictures of this record are not on this device: a project saved here does not carry them.') + '</div>';
        if (wrong) h += '<div class="wsa-v">' + _mark('bad', wrong) + '</div>';
        if (ST.msg) h += '<div class="wsa-v" role="status">' + _mark(ST.msg.kind, ST.msg.text) + (ST.msg.act ? ' ' + _btn(ST.msg.act[1], ST.msg.act[0]) : '') + '</div>';
        if (old) h += '<div class="wsa-ban">This is Rev ' + esc(x.rev) + ' as released on ' + esc(cur.rels[ST.rel].date) + '. ' + _btn('Back to the record', 'sh-cur') + '</div>';
        else if (ro) h += '<div class="wsa-ban">Released as Rev ' + esc(cur.rev) + ' and locked. ' + _btn('Start Rev ' + N.nextRev(cur), 'sh-rev') + '</div>';
        h += '<div class="wsa-tabs" role="tablist" aria-label="Parts of the record">' + PANES.map(function (p) {
            var on = p[0] === ST.pane, st = _isStep(p[0]) && !old ? (done[p[0]] ? '<span class="wsa-dot wsa-ok" title="complete">\u2713</span>' : (p[0] !== 'released' ? '<span class="wsa-dot" title="open points">' + left[p[0]] + '</span>' : '')) : '';
            return '<button type="button" role="tab" id="wsb_sh_' + p[0] + '" class="wsb-tab" data-act="sh-pane" data-v="' + p[0] + '" data-help="assemblies" aria-selected="' + on + '" aria-label="' + esc(p[1] + (st ? (done[p[0]] ? ', complete' : ', ' + _plural(left[p[0]], 'open point', 'open points')) : '')) + '">' + esc(p[1]) + st + '</button>';
        }).join('') + '</div>';
        var step = T.filter(function (s) { return s.key === ST.pane && s.key !== 'released'; })[0];
        h += '<div class="wsa-pane" role="tabpanel" data-wsb-key="pane:' + cur.id + ':' + ST.pane + ':' + (ST.rel === null ? '' : ST.rel) + ':' + (ro ? 'r' : 'e') + '" aria-label="' + esc(PANES.filter(function (p) { return p[0] === ST.pane; })[0][1]) + '">' +
            ({ items: _items, made: _made, drifted: _drift, tested: _tests, more: _more, well: _inWell, released: function (q, y) { return _release(q, y, cur); } })[ST.pane](a, ST.pane === 'well' ? cur : x, ro) + '</div>';
        if (step && !old && !ro) h += '<div class="wsa-open">' + (step.open.length ? '<b>Still open in this step</b><ul>' + step.open.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : _mark('ok', step.name + ': complete.')) + '</div>';
        return h;
    }
    function _isStep(k) { return !!_N().STEPS[k]; }
    function _html(a) {
        var N = _N(), wk = _wellKey(); if (!N) return '';
        if (ST.wk !== wk) { ST.wk = wk; _forget(); }        // another well: its records have the same ids
        var M = a.M(), cur = (ST.id && M) ? N.get(M, ST.id) : null;
        if (ST.id && !cur) { ST.id = null; ST.rel = null; ST.msg = null; }
        if (cur && ST.rel !== null && !cur.rels[ST.rel]) ST.rel = null;
        return '<div class="wsa" data-wsb-key="' + (cur ? 'asm:' + cur.id : 'list') + '">' + (cur ? _recHtml(a, cur) : _listHtml(a)) + '</div>';
    }

    // ── painting: the new markup is laid over the shown one ────────────────────────────────────────────────
    function _attrs(p, q) {
        var want = {};
        Array.prototype.slice.call(q.attributes || []).forEach(function (t) { want[t.name] = 1; if (p.getAttribute(t.name) !== t.value) p.setAttribute(t.name, t.value); });
        Array.prototype.slice.call(p.attributes || []).forEach(function (t) { if (!want[t.name]) p.removeAttribute(t.name); });
    }
    function _alike(p, q) { return p.nodeType === q.nodeType && (p.nodeType !== 1 || (p.tagName === q.tagName && p.getAttribute('type') === q.getAttribute('type') && p.getAttribute('data-wsb-key') === q.getAttribute('data-wsb-key') && p.getAttribute('data-at') === q.getAttribute('data-at'))); }
    function _merge(p, q, keep) {
        var x = Array.prototype.slice.call(p.childNodes || []), y = Array.prototype.slice.call(q.childNodes || []), i, n = Math.max(x.length, y.length), tag = String(p.tagName || '').toUpperCase();
        if (tag === 'SVG') { if (p.outerHTML !== q.outerHTML) { p.innerHTML = q.innerHTML; _attrs(p, q); } return; }
        for (i = 0; i < n; i++) {
            if (!y[i]) { p.removeChild(x[i]); continue; }
            if (!x[i]) { p.appendChild(y[i]); continue; }
            if (!_alike(x[i], y[i])) { p.replaceChild(y[i], x[i]); continue; }
            if (x[i].nodeType !== 1) { if (x[i].nodeValue !== y[i].nodeValue) x[i].nodeValue = y[i].nodeValue; continue; }
            var t = String(x[i].tagName).toUpperCase();
            _attrs(x[i], y[i]);
            if (t === 'TEXTAREA') { var v = y[i].textContent; if (x[i] !== keep && x[i].value !== v) x[i].value = v; continue; }
            _merge(x[i], y[i], keep);
            if (t === 'INPUT') { var w = y[i].getAttribute('value') || ''; if (x[i].getAttribute('type') !== 'file' && x[i] !== keep && x[i].value !== w) x[i].value = w; }
            else if (t === 'SELECT') { var o = y[i].querySelector('option[selected]') || y[i].querySelector('option'), s = o ? o.getAttribute('value') : ''; if (x[i].value !== s) x[i].value = s; }
        }
    }
    function _paint(a, keep) {
        var el = _root(), d = _doc(); if (!el || !d) return;
        var act = d.activeElement, had = act && el.contains(act) ? act : null, at = had ? had.getAttribute('data-at') : null, ac = had ? had.getAttribute('data-act') : null, av = had ? had.getAttribute('data-v') : null;
        var tmp = d.createElement('div'); tmp.innerHTML = _html(a);
        _merge(el, tmp, keep || null);
        if (ST.shown !== ST.id + ST.pane) {      // the tab of the pane is brought into its strip, which scrolls sideways on a phone
            ST.shown = ST.id + ST.pane;
            var tb = el.querySelector('.wsa-tabs'), on = tb ? tb.querySelector('[aria-selected="true"]') : null;
            if (on && tb.scrollWidth > tb.clientWidth) tb.scrollLeft = Math.max(0, (on.offsetParent === tb ? on.offsetLeft : on.offsetLeft - tb.offsetLeft) - (tb.clientWidth - on.offsetWidth) / 2);
        }
        if (had && had.isConnected === false) {      // the control that had the focus was replaced: its successor takes it
            var L = Array.prototype.slice.call(el.querySelectorAll(at ? '[data-at]' : '[data-act]')).filter(function (n) { return at ? n.getAttribute('data-at') === at : (n.getAttribute('data-act') === ac && n.getAttribute('data-v') === av); })[0];
            if (L && typeof L.focus === 'function') { try { L.focus({ preventScroll: true }); } catch (e) { /* a convenience */ } }
        }
    }

    // ── editing ────────────────────────────────────────────────────────────────────────────────────────────
    function _err(el, text) {
        var c = el.closest('.wsa-c, .wsa-f'), n = c ? c.querySelector('.wsa-e') : null;
        el.setAttribute('aria-invalid', 'true');
        ST.bad[el.getAttribute('data-at')] = { t: String(el.value), e: text, l: el.getAttribute('aria-label') || '' };
        if (n) { n.textContent = text; n.classList.add('wsa-bad'); }
    }
    function _commit(a, r, label, el) {
        ST.msg = null;
        if (a.commit(r, label)) return true;
        if (el) _err(el, (r && r.error && r.error.text) || 'Nothing was changed.');
        return false;
    }
    var WHAT = { tag: 'tag', len_ft: 'length', meas_ft: 'measured length', serial: 'serial number', partNo: 'part number', dft: 'pre-drift', name: 'name', od_in: 'outside diameter', id_in: 'inside diameter', wt_ppf: 'weight', grade: 'grade', topEnd: 'top end', botEnd: 'bottom end', dfto_in: 'own drift', note: 'note', material: 'material', cert: 'certificate number', rating_psi: 'rating' };
    function _change(a, el) {
        var N = _N(), F = a.fmt, p = el.getAttribute('data-at').split('|'), w = p[0], id = p[1], k = p[2], cat = p[3], M = a.M(), v = el.value, r = null, lab = '', cur = ST.id ? N.get(M, ST.id) : null, o = {};
        if (w === 'filter') { ST.filter = String(v).slice(0, 60); _paint(a, el); return; }
        if (w === 'put') { ST.put = ST.put || {}; ST.put[id] = String(v); delete ST.bad['put|md||']; return; }
        if (w === 'form') { ST.form = ST.form || {}; ST.form[k] = String(v); return; }
        if (w === 'file') { _files(a, el); return; }
        if (w === 'kept') { if (v) _fromLib(a, v); el.value = ''; return; }
        if (!cur) return;
        var c = N.code(cur);
        if (w === 'pick') { if (!v) return; el.value = ''; _addPick(a, cur, v); return; }
        if (w === 'pipe' && !k) {
            var q = String(v).split('|'), sp = v ? a.lib.pipeSpec(+q[1], q[2] ? +q[2] : null, q[0]) : null;
            r = N.update(M, cur.id, { pipe: sp ? { kind: q[0], od_in: sp.od_in, id_in: sp.id_in, wt_ppf: sp.wt_ppf } : { kind: '', od_in: null, id_in: null, wt_ppf: null } }); lab = 'Pipe of ' + c;
            _commit(a, r, lab, el); return;
        }
        if (cat === 'long') { if (v === cur.note) return; _commit(a, N.update(M, cur.id, { note: v }), 'Notes of ' + c, el); return; }
        // the text as it was painted is the stored value, not its rounding
        if (/^(?:length|size|pressure|torque|linearMass)$/.test(cat) && v !== '' && v === el.getAttribute('value') && !_own(ST.bad, el.getAttribute('data-at')) && w === 'row') { var r0 = cur.rows.filter(function (y) { return y.id === id; })[0]; if (r0 && !(k === 'len_ft' && r0.lenNom)) return; }
        var R = _read(F, v, cat);
        if (R.err) { _err(el, R.err); return; }
        delete ST.bad[el.getAttribute('data-at')];
        el.removeAttribute('aria-invalid'); var e = (el.closest('.wsa-c, .wsa-f') || el).querySelector('.wsa-e'); if (e) { e.textContent = ''; e.classList.remove('wsa-bad'); }
        o[k] = R.v;
        if (w === 'row') {
            var row = cur.rows.filter(function (y) { return y.id === id; })[0]; if (!row) return;
            if (k === 'len_ft') {
                if (R.v === null) { _err(el, 'An item needs a length.'); return; }
                if (!row.lenNom && Math.abs(R.v - row.len_ft) <= 1e-9 * Math.max(1, row.len_ft)) { _paint(a); return; }
            } else if ((R.v === null || R.v === '') ? !row[k] : (_fin(R.v) && _fin(row[k]) ? Math.abs(R.v - row[k]) <= 1e-9 * Math.max(1, row[k]) : R.v === row[k])) { _paint(a); return; }
            r = N.setRow(M, cur.id, id, o, { fmt: F }); lab = c + ': ' + (WHAT[k] || k) + ' of ' + row.name;
        } else if (w === 'conn') { r = N.setConn(M, cur.id, id, o); lab = c + ': make-up torque'; }
        else if (w === 'mk') { r = N.update(M, cur.id, { mk: o }); lab = c + ': make-up'; }
        else if (w === 'pipe') { r = N.update(M, cur.id, { pipe: o }); lab = c + ': grade'; }
        else if (w === 'drift') { r = N.update(M, cur.id, { drift: o }); lab = c + ': drift'; }
        else if (w === 'rec') { if (k === 'name' && !R.v) { _err(el, 'A record needs a name.'); return; } r = N.update(M, cur.id, o); lab = c + ': ' + (k === 'name' ? 'name' : 'accepted pressure drop'); }
        else if (w === 'test') { r = N.setTest(M, cur.id, id, o); lab = c + ': pressure test'; }
        else if (w === 'func') { r = N.setFunc(M, cur.id, id, o); lab = c + ': function test'; }
        else if (w === 'sign') { r = N.setSign(M, cur.id, id, o); lab = c + ': sign-off'; }
        else if (w === 'pic') { r = N.setPic(M, cur.id, id, o); lab = c + ': picture'; }
        if (r) _commit(a, r, lab, el);
    }
    function _addPick(a, cur, kind) {
        var e = a.lib.entry(kind), N = _N();
        if (!e) return;
        _commit(a, N.addItem(a.M(), cur.id, { kind: kind }, null, { fmt: a.fmt }), N.code(cur) + ': add ' + e.name);
    }
    function _go(a) {      // the box of the record: a preview first, the second Enter applies (as the command box of the page)
        var N = _N(), el = _doc().getElementById('wsb_sh_cmd'), t = el ? String(el.value) : '', P;
        ST.text = t; P = N.say(a.M(), ST.id, t, {});
        if (P.ok && ST.pend === t) {
            ST.text = ''; ST.pend = null; ST.pv = null;
            if (!_commit(a, P, P.label)) { ST.text = t; ST.pv = [{ kind: 'error', text: 'The change could not be stored.' }]; }
        } else { ST.pend = P.ok ? t : null; ST.pv = P.lines; }
        _paint(a);
    }
    function _forget() { ST.id = null; ST.pane = 'items'; ST.row = null; ST.rel = null; ST.ask = null; ST.text = ''; ST.pend = null; ST.pv = null; ST.form = null; ST.put = null; ST.msg = null; ST.filter = ''; ST.bad = {}; ST.mine = []; }
    if (_doc() && typeof document.addEventListener === 'function') ['wts:project-new', 'wts:project-loaded'].forEach(function (t) { document.addEventListener(t, _forget); });
    function _open(a, id, pane) { ST.id = id; ST.pane = pane || 'items'; ST.row = null; ST.rel = null; ST.ask = null; ST.text = ''; ST.pend = null; ST.pv = null; ST.form = null; ST.put = null; ST.msg = null; ST.bad = {}; _paint(a); }
    function _made2(a, r, label) { if (!_commit(a, r, label)) return; _open(a, r.id); }
    function _pipeNow(a) { var M = a.M(), s = null; (M && M.strings || []).forEach(function (q) { if (q.id === a.sid() && q.role === 'tubing') s = q; }); return s ? s.pipe : null; }
    function _fromLib(a, id) { var it = null; try { it = G.WTS_schem_lib.userLib.get(id); } catch (e) { it = null; } if (!it) return; _made2(a, _N().create(a.M(), { name: it.name, rows: it.rows, pipe: _pipeNow(a) }), 'New assembly record from the library'); }
    function _act(name, el, a) {
        if (name.slice(0, 3) !== 'sh-') return false;
        var N = _N(), M = a.M(), v = el.getAttribute('data-v'), cur = ST.id && M ? N.get(M, ST.id) : null, c = cur ? N.code(cur) : '', q = null;
        if (name === 'sh-new') _made2(a, N.create(M, { pipe: _pipeNow(a) }), 'New assembly record');
        else if (name === 'sh-fromrows') _made2(a, N.fromRows(M, a.sid(), a.sel(), {}), 'New assembly record from the selected rows');
        else if (name === 'sh-open') _open(a, v);
        else if (name === 'sh-back') _open(a, null);
        else if (name === 'sh-copy') _made2(a, N.copy(M, v), 'Copy ' + N.code(N.get(M, v)));
        else if (name === 'sh-del' || name === 'sh-del0') { ST.ask = name === 'sh-del' ? v : null; _paint(a); }
        else if (name === 'sh-del2') { ST.ask = null; _commit(a, N.remove(M, v), 'Delete ' + N.code(N.get(M, v))); _paint(a); }
        else if (name === 'sh-pane') { ST.pane = v; ST.row = null; _paint(a); }
        else if (!cur) return true;
        else if (name === 'sh-cmd') _go(a);
        else if (name === 'sh-row') { ST.row = ST.row === v ? null : v; _paint(a); }
        else if (name === 'sh-up' || name === 'sh-down') _commit(a, N.rowOp(M, cur.id, 'moveBy', [[v], name === 'sh-up' ? -1 : 1], { fmt: a.fmt }), c + ': move an item ' + (name === 'sh-up' ? 'up' : 'down'));
        else if (name === 'sh-dup') _commit(a, N.rowOp(M, cur.id, 'duplicate', [[v]], { fmt: a.fmt }), c + ': duplicate an item');
        else if (name === 'sh-rdel') { ST.row = null; _commit(a, N.rowOp(M, cur.id, 'deleteRows', [[v]], { fmt: a.fmt }), c + ': delete an item'); }
        else if (name === 'sh-meas') _commit(a, N.useMeasured(M, cur.id), c + ': use the measured lengths');
        else if (name === 'sh-range') _commit(a, N.copyRange(M, cur.id, v), c + ': copy a torque range');
        else if (name === 'sh-tadd') _commit(a, N.addTest(M, cur.id, { date: _today() }), c + ': add a pressure test');
        else if (name === 'sh-hold') _commit(a, N.confirm(M, cur.id, v), c + ': the result still holds');
        else if (name === 'sh-tdel') _commit(a, N.removeTest(M, cur.id, v), c + ': delete a pressure test');
        else if (name === 'sh-fadd') _commit(a, N.addFunc(M, cur.id, {}), c + ': add a function test');
        else if (name === 'sh-fdel') _commit(a, N.removeFunc(M, cur.id, v), c + ': delete a function test');
        else if (name === 'sh-pdel') _commit(a, N.removePic(M, cur.id, v), c + ': remove a picture');
        else if (name === 'sh-rel') _doRelease(a, cur);
        else if (name === 'sh-rev') { ST.rel = null; ST.form = null; _commit(a, N.revise(M, cur.id), 'Start Rev ' + N.nextRev(cur) + ' of ' + c); _paint(a); }
        else if (name === 'sh-view') { ST.rel = +v; ST.pane = 'items'; _paint(a); }
        else if (name === 'sh-cur') { ST.rel = null; _paint(a); }
        else if (name === 'sh-print') _print(a, cur, v);
        else if (name === 'sh-book') _book(a, cur, v);
        else if (name === 'sh-keep' || name === 'sh-keep2') {
            q = N.saveTemplate(cur, cur.name, name === 'sh-keep2' ? { replace: true } : null);
            ST.msg = q.ok ? { kind: 'ok', text: '\u201c' + cur.name + '\u201d is kept in the library of this device.' } : { kind: 'warn', text: q.error.text, act: q.conflict ? ['sh-keep2', 'Replace it'] : null }; _paint(a);
        } else if (name === 'sh-put') _put(a, cur, v, el);
        else if (name === 'sh-sync') _commit(a, N.resync(M, cur.id, v, { mode: M.view && M.view.keep === false ? 'push' : 'fit', fmt: a.fmt }), c + ': make the string as the record');
        else if (name === 'sh-show') { q = N.where(M, cur.id).filter(function (w) { return w.sid === v; })[0]; if (q) { a.setSid(v); a.select(q.ids); a.setView('drawing'); } }
        return true;
    }
    function _put(a, cur, v, btn) {
        delete ST.bad['put|md||'];
        var N = _N(), F = a.fmt, M = a.M(), p = ST.put || {}, md = null, R, el = btn.closest('.wsa-pane').querySelector('[data-at="put|md||"]');
        if (v === 'md') { R = _read(F, el ? el.value : '', 'length'); if (R.err || R.v === null) { _err(el, R.err || 'Enter the depth of the top of the assembly.'); return; } md = R.v; }
        if (_commit(a, N.insert(M, cur.id, p.sid || a.sid(), md, { mode: M.view && M.view.keep === false ? 'push' : 'fit', fmt: F }), 'Put ' + N.code(cur) + ' into the string', el)) ST.put = null;
    }
    function _journal(text) { try { if (G.WTS_audit && typeof G.WTS_audit.append === 'function') G.WTS_audit.append({ kind: 'well', route: 'schematic', text: text }); } catch (e) { /* the journal is not loaded */ } }
    // after a change of the model: a release made here that the page's Undo took back (or Redo brought back) is said in the journal too, because
    // its sheet may be printed already and the next release takes the same letter
    function _taken(a) {
        var N = _N(), M = a.M(); if (!ST.mine.length || !N) return;
        ST.mine.forEach(function (m) {
            var x = M ? N.get(M, m.id) : null; if (!x) return;                 // the whole record is gone: that is no release taken back
            var on = x.rels.some(function (r) { return r.fp === m.fp; }); if (on === !m.gone) return;
            m.gone = !on;
            _journal('Rev ' + m.rev + ' of assembly record ' + m.code + (on ? ' is released again (Redo)' : ' was taken back (Undo)') + ', fingerprint ' + m.fp);
            if (ST.id === m.id) ST.msg = on ? { kind: 'ok', text: 'Rev ' + m.rev + ' is released again, fingerprint ' + m.fp + '.' } : { kind: 'warn', text: 'The release of Rev ' + m.rev + ' was taken back. A sheet printed from it, fingerprint ' + m.fp + ', is not valid: the next release is Rev ' + N.nextRev(x) + ' again, with another fingerprint.' };
        });
    }
    function _doRelease(a, cur) {
        var N = _N(), f = ST.form || {}, r = N.release(a.M(), cur.id, f), x, l;
        if (!r.ok) { ST.msg = { kind: 'bad', text: r.error.text }; _paint(a); return; }
        if (!_commit(a, r, 'Release ' + N.code(cur) + ' as Rev ' + N.nextRev(cur))) return;
        x = N.get(a.M(), cur.id); l = x.rels[x.rels.length - 1]; ST.form = null;
        ST.msg = { kind: 'ok', text: N.code(x) + ' is released as Rev ' + x.rev + ', fingerprint ' + l.fp + '.' };
        // one entry in the project journal (plan D15); names are not written there
        _journal('Assembly record ' + N.code(x) + ' released as Rev ' + x.rev + ', fingerprint ' + l.fp + (l.open.length ? ', ' + _plural(l.open.length, 'open point', 'open points') : ''));
        ST.bad = {}; ST.mine.push({ id: x.id, code: N.code(x), rev: x.rev, fp: l.fp, gone: false });
        _paint(a);
    }

    // ── pictures: made smaller in the browser, stored, and only then put on the record ─────────────────────
    function _shrink(file) {
        return new Promise(function (ok) {
            var rd = new G.FileReader(), im = new G.Image();
            rd.onerror = im.onerror = function () { ok(null); };
            rd.onload = function () { im.src = rd.result; };
            im.onload = function () {
                var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, 1600 / Math.max(w, h)), out = null, i, c, q, N = _N();
                if (!(w > 0 && h > 0)) { ok(null); return; }
                for (i = 0; i < 12 && !out; i++) {
                    c = _doc().createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
                    var x = c.getContext('2d'); if (!x) break;
                    x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
                    for (q = 0.85; q > 0.5 && !out; q -= 0.12) { var d = ''; try { d = c.toDataURL('image/jpeg', q); } catch (e) { d = ''; } if (N.pics.valid(d)) out = { data: d, w: c.width, h: c.height }; }
                    k *= 0.8;
                }
                ok(out);
            };
            rd.readAsDataURL(file);
        });
    }
    function _files(a, el) {
        var N = _N(), id = ST.id, files = Array.prototype.slice.call(el.files || []), bad = 0, n = 0, full = '', p = Promise.resolve(), well = _wellKey();
        if (!files.length || ST.busy) return;
        ST.busy = true; ST.msg = null; _paint(a);
        files.forEach(function (f) {
            p = p.then(function () { return full ? null : _shrink(f); }).then(function (s) {
                if (full) return null;
                if (!s) { bad++; return null; }
                return N.pics.put(s.data).then(function (r) {
                    if (!r.ok) { full = r.error.text; return; }
                    if (_wellKey() !== well) { full = 'The well was changed: the pictures were not added.'; return; }
                    var q = N.addPic(a.M(), id, { id: r.id, name: '', kind: 'photo', w: s.w, h: s.h });
                    if (!q.ok) { full = q.error.text; return; }
                    if (a.commit(q, N.code(N.get(q.M, id)) + ': add a picture')) n++; else full = 'The picture could not be put on the record.';
                });
            });
        });
        p.then(null, function () { full = 'The pictures could not be read.'; }).then(function () {
            ST.busy = false;
            if (bad || full) ST.msg = { kind: 'warn', text: (n ? _plural(n, 'picture was', 'pictures were') + ' added. ' : '') + (bad ? _plural(bad, 'file could', 'files could') + ' not be read as a picture. ' : '') + full };
            _paint(a);
        });
    }
    function _wellKey() { try { return G.WTS_wells ? String(G.WTS_wells.active()) : ''; } catch (e) { return ''; } }

    // ── print and workbook ─────────────────────────────────────────────────────────────────────────────────
    function _file(a, cur, i) {
        var N = _N(), s = [_wellOf(a), N.code(cur), i !== null && cur.rels[i] ? 'Rev-' + cur.rels[i].rev : (cur.state === 'released' ? 'Rev-' + cur.rev : 'draft')].filter(Boolean).join('_');
        return s.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90) || 'assembly';
    }
    function _qrPng(x, i) {      // for the PDF path of the app, which draws the page on a canvas
        var Q = G.WTS_qr, m = Q ? Q.encode(_N().qrText(x, i), { ec: 'M' }) : null, c, g, k = 8, q = 4; if (!m) return '';
        try { c = _doc().createElement('canvas'); c.width = c.height = (m.length + 2 * q) * k; g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000000'; m.forEach(function (row, r) { row.forEach(function (on, z) { if (on) g.fillRect((z + q) * k, (r + q) * k, k, k); }); }); return c.toDataURL('image/png'); } catch (e) { return ''; }
    }
    function _print(a, cur, v) {
        var N = _N(), d = _doc(), i = (v === '' || v == null) ? null : +v, over = typeof G.__reportOverride === 'function', X = N.sheet(a.M(), cur.id, { i: i === null ? undefined : i, well: _wellOf(a), app: over, qrPng: over ? _qrPng(cur, i === null ? undefined : i) : '' }), w = null;
        if (!X) return;
        if (over) { G.__reportKicker = 'Assembly record'; try { G.__reportOverride(X.title, X.html, ''); } finally { G.__reportKicker = undefined; } return; }
        var page = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(_file(a, cur, i)) + '</title><style>body{margin:0 auto;max-width:186mm;background:#fff}@media screen{body{padding:14px}}</style></head>';
        try { w = G.open('', '_blank', 'width=900,height=1000'); } catch (e) { w = null; }
        if (w && w.document) { w.document.open(); w.document.write(page + '<body onload="window.print()">' + X.html + '</body></html>'); w.document.close(); return; }
        // no window (blocked): a hidden frame, the way the reports of the app do it
        var old = d.getElementById('wsb_sh_frame'), f = d.createElement('iframe'); if (old) old.remove();
        f.id = 'wsb_sh_frame'; f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:absolute;left:-10000px;top:0;width:900px;height:1100px;border:0;visibility:hidden';
        f.onload = function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { a.flash('Printing is not available in this browser.', 'error'); } };
        f.srcdoc = page + '<body>' + X.html + '</body></html>'; d.body.appendChild(f);
    }
    function _book(a, cur, v) {
        var N = _N(), X = G.WTS_xlsx, i = (v === '' || v == null) ? null : +v, b = N.book(a.M(), cur.id, { i: i === null ? undefined : i, well: _wellOf(a) }), r = null, mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name = _file(a, cur, i) + '.xlsx';
        try { r = X && typeof X.build === 'function' && b ? X.build(b, { now: new Date().toISOString() }) : null; } catch (e) { r = null; }
        if (!r || !r.ok) { a.flash('The workbook could not be made.', 'error'); return; }
        try {
            var blob = new G.Blob([r.bytes], { type: mime });
            if (typeof saveBlobWithDialog === 'function') { saveBlobWithDialog(blob, name, [{ description: 'Workbook', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }]); return; }   // eslint-disable-line no-undef
            var d = _doc(), l = d.createElement('a'); l.href = G.URL.createObjectURL(blob); l.download = name; l.click();
        } catch (e2) { a.flash('The download is not available in this browser.', 'error'); }
    }

    // ── the module ─────────────────────────────────────────────────────────────────────────────────────────
    var CSS = [
        '#wsb_root .wsa{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:9px 12px;font-size:13px;color:var(--text);max-height:var(--wsb-h,none);overflow:auto;overscroll-behavior:contain;box-sizing:border-box}#wsb_root .wsb-ed[data-form="s"] .wsa{max-height:none}',
        '#wsb_root .wsa .wsb-in{padding:6px 8px;font-size:12.5px}#wsb_root .wsa select.wsb-in{padding-right:4px}#wsb_root .wsa .wsa-num{text-align:right;font-variant-numeric:tabular-nums}#wsb_root .wsa textarea.wsb-in{resize:vertical;min-height:70px;font-family:inherit}',
        '#wsb_root .wsa-top{display:flex;flex-wrap:wrap;gap:10px 16px;justify-content:space-between;align-items:center;margin-bottom:8px}#wsb_root .wsa-h{font-size:15px;margin:0 0 2px;color:var(--text)}#wsb_root .wsa-nm{font-weight:500}#wsb_root .wsa-id{display:flex;gap:12px;align-items:center;min-width:0}#wsb_root .wsa-id>div:last-child{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;min-width:0}#wsb_root .wsa-id .wsa-h{margin:0;overflow-wrap:anywhere}',
        '#wsb_root .wsa-qr{flex:0 0 auto;line-height:0;border-radius:6px;overflow:hidden}#wsb_root .wsa-acts{display:flex;flex-wrap:wrap;gap:6px;align-items:center}#wsb_root .wsa-kept{width:auto;max-width:220px}#wsb_root .wsa-danger{border-color:var(--red);color:var(--red)}',
        '#wsb_root .wsa-b{display:inline-block;font-size:11.5px;font-weight:700;border:1px solid var(--border-light);border-radius:10px;padding:2px 9px;color:var(--text2);white-space:nowrap}#wsb_root .wsa-b-r{border-color:var(--green);color:var(--green)}',
        '#wsb_root .wsa-tabs{display:flex;gap:2px;overflow-x:auto;border-bottom:1px solid var(--border);margin-bottom:8px;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}#wsb_root .wsa-tabs .wsb-tab{flex:0 0 auto;border-radius:6px 6px 0 0;padding:6px 11px;white-space:nowrap}',
        '#wsb_root .wsa-dot{display:inline-block;min-width:16px;text-align:center;font-size:10.5px;line-height:16px;margin-left:6px;border-radius:8px;border:1px solid currentColor;padding:0 3px}#wsb_root .wsb-tab:not([aria-selected="true"]) .wsa-dot.wsa-ok{color:var(--green)}',
        '#wsb_root .wsa-fs{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px 12px;margin-bottom:8px}#wsb_root .wsa-f{display:block;min-width:0}#wsb_root .wsa-l{display:block;font-size:11px;font-weight:600;color:var(--text2);margin-bottom:3px}#wsb_root .wsa-e{display:block;font-size:11px;line-height:1.3;color:var(--yellow)}#wsb_root .wsa-e:empty{display:none}#wsb_root .wsa-e.wsa-bad{color:var(--red)}',
        '#wsb_root .wsa-ro{display:block;padding:7px 0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}#wsb_root .wsa-sub{display:block;font-size:11px;color:var(--text3)}#wsb_root .wsa-h4{font-size:13px;margin:14px 0 8px;color:var(--text)}#wsb_root .wsa-sech{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;justify-content:space-between;margin-top:6px}#wsb_root .wsa-sech .wsa-h4{margin:8px 0}',
        '#wsb_root .wsa-cmd{background:var(--bg1);border:1px solid var(--border);border-radius:8px;padding:7px 10px;margin-bottom:8px}#wsb_root .wsa-cmd .wsb-cmdin .wsa-pick{flex:0 1 190px}#wsb_root .wsb-ed[data-form="s"] .wsa-cmd .wsb-cmdin{flex-wrap:wrap}#wsb_root .wsb-ed[data-form="s"] .wsa-cmd .wsb-cmdin .wsa-pick{flex:1 1 100%}#wsb_root .wsa-two{display:flex;gap:16px;align-items:flex-start}#wsb_root .wsa-body{flex:1 1 auto;min-width:0}#wsb_root .wsa-fig{flex:0 0 auto;margin:0;background:#fff;border-radius:8px;padding:8px 6px;line-height:0}',
        // the grids: --wsa-t = the columns on a wide page
        '#wsb_root :is(.wsa-recs,.wsa-conns,.wsa-tests,.wsa-funcs,.wsa-rels) .wsa-r>.wsa-acts{justify-content:flex-end;flex-wrap:nowrap}#wsb_root .wsa-gh,#wsb_root .wsa-r{display:grid;grid-template-columns:var(--wsa-t);gap:0 8px;align-items:start}#wsb_root .wsa-gh{font-size:11px;font-weight:700;color:var(--text2);border-bottom:1px solid var(--border-light);padding:0 0 5px;align-items:end}#wsb_root .wsa-r{padding:3px 0;border-bottom:1px solid var(--border);align-items:center}#wsb_root .wsa-r .wsa-l{display:none}#wsb_root .wsa-c{min-width:0;overflow-wrap:anywhere}#wsb_root .wsa-on{background:rgba(88,166,255,.09)}',
        '#wsb_root .wsa-recs{--wsa-t:74px minmax(150px,2fr) minmax(110px,1fr) minmax(130px,1fr) 46px 84px minmax(140px,1.4fr) 128px}#wsb_root .wsa-items{--wsa-t:38px minmax(100px,1.5fr) minmax(54px,.7fr) minmax(84px,.8fr) minmax(72px,.8fr) minmax(72px,.8fr) 58px minmax(92px,1.2fr) minmax(84px,1.1fr) 70px}',
        '#wsb_root .wsa-old{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;margin-top:4px}',
        '#wsb_root .wsa-conns{--wsa-t:44px minmax(140px,2fr) repeat(4,minmax(78px,1fr)) minmax(116px,1fr) 124px}#wsb_root .wsa-tests{--wsa-t:minmax(100px,1.3fr) minmax(88px,.8fr) minmax(78px,1fr) 62px minmax(78px,1fr) minmax(104px,1.1fr) 128px minmax(92px,.8fr) 68px}#wsb_root .wsa-funcs{--wsa-t:2fr 90px 2fr 68px}#wsb_root .wsa-mat{--wsa-t:38px 1.4fr 1fr 1fr 110px}#wsb_root .wsa-signs{--wsa-t:120px minmax(120px,1.6fr) 150px;max-width:620px}#wsb_root .wsa-rels{--wsa-t:44px minmax(120px,1.6fr) 90px minmax(150px,1.6fr) 80px 118px}',
        '#wsb_root .wsa-c.n{text-align:right;font-variant-numeric:tabular-nums}#wsb_root .wsa-cbad .wsb-in{border-color:var(--red);color:var(--red)}#wsb_root .wsa-ask{grid-template-columns:minmax(0,1fr) auto;background:rgba(248,81,73,.08)}#wsb_root .wsa-det{background:var(--bg1);border:1px solid var(--border);border-radius:0 0 8px 8px;padding:10px 12px 2px;margin-bottom:8px}#wsb_root .wsa-det .wsa-acts{margin-bottom:10px}',
        '#wsb_root .wsa-tot{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin-top:10px;font-weight:600}#wsb_root .wsa-m{font-weight:600}#wsb_root .wsa-m.wsa-ok{color:var(--green)}#wsb_root .wsa-m.wsa-bad{color:var(--red)}#wsb_root .wsa-m.wsa-warn{color:var(--yellow)}#wsb_root .wsa-v{margin:8px 0 12px}#wsb_root .wsa-v ul,#wsb_root .wsa-open ul{margin:4px 0 0;padding-left:20px;color:var(--text2)}',
        '#wsb_root .wsa-open{margin-top:14px;border-top:1px dashed var(--border-light);padding-top:10px;font-size:12.5px;color:var(--text2)}#wsb_root .wsa-ban{background:var(--bg1);border:1px solid var(--border-light);border-radius:8px;padding:8px 12px;margin-bottom:12px}#wsb_root .wsa-ban .wsb-btn{margin-left:6px}#wsb_root .wsa-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:8px}#wsb_root .wsa-kpis>div{background:var(--bg3);border:1px solid var(--border);border-radius:8px;padding:8px 11px}#wsb_root .wsa-kpis b{font-size:16px}',
        '#wsb_root .wsa-pics{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}#wsb_root .wsa-pic{margin:0;display:grid;gap:6px;border:1px solid var(--border);border-radius:8px;padding:8px;justify-items:start}#wsb_root .wsa-pic img,#wsb_root .wsa-nopic{width:100%;height:150px;object-fit:contain;background:var(--bg0);border-radius:4px}#wsb_root .wsa-nopic{display:flex;align-items:center;justify-content:center;color:var(--text3);text-align:center;font-size:12px}',
        '#wsb_root .wsa-file{position:relative;overflow:hidden;display:inline-flex;align-items:center}#wsb_root .wsa-file input{position:absolute;inset:0;opacity:0;width:100%;cursor:pointer;font-size:16px}#wsb_root .wsa-file:focus-within{outline:2px solid var(--focus);outline-offset:1px}#wsb_root .wsa-dis{opacity:.5}#wsb_root .wsa-fp{font-family:"Courier New",monospace;display:block}#wsb_root .wsa-note{white-space:pre-wrap;overflow-wrap:anywhere}#wsb_root .wsa-filter{max-width:340px;margin-bottom:10px}',
        // the least widths of the columns decide (measured with the sidebar open): the figure steps aside first, then a row becomes a card with its headings
        '@media (max-width:1310px){#wsb_root .wsa-fig{display:none}}',
        '@media (max-width:1270px){#wsb_root .wsa-recs .wsa-gh{display:none}#wsb_root .wsa-recs .wsa-r:not(.wsa-ask){grid-template-columns:repeat(4,minmax(0,1fr));gap:8px 10px;align-items:start;border:1px solid var(--border);border-radius:8px;padding:10px;margin-bottom:8px}#wsb_root .wsa-recs .wsa-r .wsa-l{display:block}#wsb_root .wsa-recs .wsa-c.n{text-align:left}#wsb_root .wsa-recs .wsa-r .wsa-acts{align-self:end}}',
        '@media (max-width:1145px){#wsb_root :is(.wsa-items,.wsa-conns) .wsa-gh{display:none}#wsb_root :is(.wsa-items,.wsa-conns) .wsa-r:not(.wsa-ask){grid-template-columns:repeat(4,minmax(0,1fr));gap:8px 10px;align-items:start;border:1px solid var(--border);border-radius:8px;padding:10px;margin-bottom:8px}#wsb_root :is(.wsa-items,.wsa-conns) .wsa-r .wsa-l{display:block}#wsb_root :is(.wsa-items,.wsa-conns) .wsa-c.n{text-align:left}#wsb_root :is(.wsa-items,.wsa-conns) .wsa-r .wsa-acts{align-self:end}}',
        // a phone or a narrow window: every row is a card with its headings
        '@media (max-width:980px){#wsb_root .wsa-g:not(.wsa-signs):not(.wsa-funcs) .wsa-gh{display:none}#wsb_root .wsa-g:not(.wsa-signs):not(.wsa-funcs) .wsa-r:not(.wsa-ask){grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 10px;align-items:start;border:1px solid var(--border);border-radius:8px;padding:10px;margin-bottom:8px}#wsb_root .wsa-g:not(.wsa-signs):not(.wsa-funcs) .wsa-r .wsa-l{display:block}#wsb_root .wsa-c.n{text-align:left}#wsb_root .wsa-r .wsa-acts{align-self:end}}',
        '@media (max-width:760px){#wsb_root .wsa{padding:10px}#wsb_root .wsa .wsb-in{font-size:16px;padding:9px 8px}#wsb_root .wsa .wsb-btn,#wsb_root .wsa .wsb-lnk{min-height:40px}#wsb_root .wsa-fs{grid-template-columns:repeat(2,minmax(0,1fr))}#wsb_root .wsa .wsa-g:not(.wsa-signs):not(.wsa-funcs) .wsa-r:not(.wsa-ask){grid-template-columns:repeat(2,minmax(0,1fr))}#wsb_root .wsa .wsa-g:is(.wsa-items,.wsa-conns) .wsa-r:not(.wsa-ask){grid-template-columns:repeat(6,minmax(0,1fr))!important;gap:8px 6px}#wsb_root :is(.wsa-items,.wsa-conns) .wsa-r>*{grid-column:span 2}#wsb_root .wsa :is(.wsa-items,.wsa-conns) .wsa-r>:first-child{grid-column:span 1}#wsb_root .wsa :is(.wsa-items,.wsa-conns) .wsa-r>:nth-child(2){grid-column:span 5}#wsb_root .wsa :is(.wsa-items,.wsa-conns) .wsa-r>:nth-child(-n+2) .wsa-l{display:none}#wsb_root .wsa-items .wsa-r>:is(:nth-child(8),:nth-child(9)){grid-column:span 3}#wsb_root .wsa-items .wsa-r>:is(:nth-child(3),:nth-child(4),:nth-child(10)){order:2}#wsb_root .wsa-items .wsa-r>:nth-child(2){align-self:center}#wsb_root .wsa-pics{grid-template-columns:repeat(2,minmax(0,1fr))}#wsb_root .wsa-signs,#wsb_root .wsa-funcs{--wsa-t:minmax(0,1fr) minmax(0,1fr)}' +
            '#wsb_root .wsa-signs .wsa-gh,#wsb_root .wsa-funcs .wsa-gh{display:none}#wsb_root .wsa-signs .wsa-r,#wsb_root .wsa-funcs .wsa-r{gap:6px 10px;padding:10px 0}#wsb_root .wsa-signs .wsa-r>:first-child{grid-column:1/-1}#wsb_root .wsa-signs .wsa-r>:first-child .wsa-l{display:none}#wsb_root .wsa-signs .wsa-l,#wsb_root .wsa-funcs .wsa-r .wsa-l{display:block}#wsb_root .wsa-qr{display:none}#wsb_root .wsa-kept{max-width:none;width:100%}#wsb_root .wsa-ask{grid-template-columns:minmax(0,1fr)!important;padding:10px;gap:8px}}'
    ].join('\n');
    function _css() { var d = _doc(); if (!d || d.getElementById('wsb_sh_css') || typeof d.createElement !== 'function') return; var s = d.createElement('style'); s.id = 'wsb_sh_css'; s.textContent = CSS; (d.head || d.documentElement).appendChild(s); }

    var X = G.WTS_schem_ext = G.WTS_schem_ext || {};
    X.shop = {
        key: 'shop', order: 40, slot: 'view:assemblies', title: 'Assemblies', solo: true, cmd: 'wsb_sh_cmd',
        html: function (a) { _css(); return _html(a); },
        bind: function (root, a) {
            root.addEventListener('change', function (ev) { var t = ev && ev.target; if (t && t.getAttribute && t.getAttribute('data-at')) _change(a, t); });
            root.addEventListener('input', function (ev) {
                var t = ev && ev.target; if (!t || !t.getAttribute) return;
                if (t.id === 'wsb_sh_cmd') { ST.text = String(t.value); if (ST.pv) { ST.pend = null; ST.pv = null; _paint(a, t); } }
                else if (/^(form|put|filter)\|/.test(t.getAttribute('data-at') || '')) _change(a, t);
            });
            root.addEventListener('keydown', function (ev) {
                var t = ev && ev.target; if (!t || t.id !== 'wsb_sh_cmd') return;
                if (ev.key === 'Enter') { ev.preventDefault(); _go(a); } else if (ev.key === 'Escape') { ev.preventDefault(); ST.text = ''; ST.pend = null; ST.pv = null; t.value = ''; _paint(a); }
            });
            // the pictures come from the store, which is read when the app starts: paint again when it is there
            var N = _N(); if (N && N.pics && !N.pics.ready()) N.pics.load().then(function () { _paint(a); }, function () { /* shown as not on this device */ });
        },
        render: function (a, why) { if (why === 'mount') return; if (ST.pv && why === 'model') { ST.pend = null; ST.pv = null; } _paint(a); },
        act: _act,
        onModel: function (a, reason) { ST.ask = null; _stale(a, reason); _taken(a); },
        test: { state: function () { return ST; }, open: function (id, pane) { _open(G.WTS_schem_page.api(), id, pane); }, sheet: function (id, i) { return _N().sheet(G.WTS_schem_page.model(), id, { i: i, well: '' }); }, css: CSS, shrink: _shrink }
    };
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_schem_ext && G.WTS_schem_ext.shop, on = !!(G.WTS_schem && G.WTS_schem.FEATURES && G.WTS_schem.FEATURES.shop);
    if (on !== !!X || (X && (X.slot !== 'view:assemblies' || typeof X.html !== 'function' || typeof X.act !== 'function'))) { if (typeof console !== 'undefined') console.error('[schem-ui-shop self-test] FAILED: the module is not registered as its switch says'); }
})();
