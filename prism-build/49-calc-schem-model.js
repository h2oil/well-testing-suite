// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: model engine (schem-model)
// docs/WELL-SCHEMATIC-PLAN.md sections 4.1 to 4.3 (release 6.0, Wave 0). Frozen contract: tests/_schem-shapes.js.
//
// PURPOSE
//   The one model of a well schematic and every operation on it: strings of rows (a row has a length, never a depth),
//   open hole, perforations, plugs, formations, marks, lines. Pure: no DOM, no timers; storage only inside `.store`.
//   A data module: no page in window.WTS_calcRegistry. Field units with full-precision doubles (ft, in, lb/ft, psi).
//   Other namespaces (WTS_schem_lib for "is this kind a pipe run" and placeholder lengths, WTS_schem_fmt for the numbers in
//   message text) are read at call time; the engine also runs without them.
//
// PUBLIC API (window.WTS_schem — merged onto the namespace, never replaced: 49-calc-schem-checks.js extends the same object)
//   VERSION '1.0.0'   CAP_BYTES 400000   EPS 1e-6   FEATURES {sheet, shop, pictures, qr, wpSend, fullscreen} (plan D12)
//   blank(o) → M                     o = {ref, doc, view, sheet} patches
//   normalize(M) → {M, fixes:[{code, text}]}    a NEW cleaned model; idempotent; never throws
//   validate(M) → {ok, errors:[{code, text}], warnings:[{code, text}]}   = what normalize would have to repair
//   clone(M)                         find(M, id) → {type, sid, i, obj} | null
//   depths(M, ctx) → {byString:{<sid>:{top, bot, rows:[{id, i, top, bot, len, tvdTop, tvdBot}]}}, td, deepestShoe, stringBot, order}
//   at(M, sid, md) → {i, id, top, bot, pipe, edge:'top'|'bot'|null} | null
//   casingAt(M, md) → {sid, od_in, id_in, drift_in|null} | {open:true, dia_in} | null
//   tally(M, sid, {joints}) → [{n, id, kind, name, top, bot, len, od, id_in, cum, jointsText, grp, lenNom}]
//   stats(M, ctx) → {td, stringBot, deepestShoe, tools, lines, checksOpen}     (wave 0: the first six; checksOpen null until checks exist)
//   op.<name>(M, …, opts) → {ok:true, M:<new>, sel:[ids], notes:[{code, text}]} | {ok:false, error:{code, text}}
//     never mutates its input; the returned model is normalized; text is plain, under 300 characters, numbers through opts.fmt.
//     A result that would pass a list limit (2,000 rows a string, 40 strings, 500 items a list, 2,000 measured joints, 60 notes) is
//     refused with TOO_BIG, never truncated (D-m). Rows the operation moved without being asked are named in one PUSHED note (D-a);
//     a line whose end row is gone is removed and named in a LINE_REMOVED note, a line on a run that merged follows it (D-l).
//     placeAt(M, sid, item, md, {mode:'fit'|'push'})   insertRow(M, sid, i, row)   appendRow(M, sid, row)
//     moveTo(M, sid, rowId, md)   moveBy(M, sid, ids, n)   deleteRows(M, sid, ids, {keepDepths})   duplicate(M, sid, ids)
//     updateRow(M, sid, rowId, patch)   setBottom(M, sid, md)   addJoints(M, sid, refId, 'below'|'above', n, spec)
//     group(M, sid, ids, tag)   ungroup(M, sid, tag)
//     addString(M, spec)   updateString(M, sid, patch)   removeString(M, sid)   setOpenHole(M, oh)
//     addPerf / updatePerf / removePerf, addPlug / …, addForm / …, addMark / …, addLine / …
//     setRef(M, patch)   setDoc   setView   setSheet
//     applyLayout(M, key)   applyTemplate(M, sid, key, {bottom_ft})   insertAssembly(M, sid, i, rows, tag)
//   store.KEY 'wts_schematic'   store.read() → M | null (never writes)   store.write(M, {reason}) → {ok, bytes} | {ok:false, error}
//     write(null) removes the record; write(null, {raw}) puts back exactly a text the key held before (Undo of a replaced record the app
//     could not read). read() answers null for a record it cannot read or would have to cut. One document event after a write:
//     wts:schematic-changed {reason}.
//
// PLACEMENT (plan section 4.3, D6) — placeAt is the only code that puts a row at a depth
//   1 above the string top → OUT_ABOVE          2 below the bottom → the last row is lengthened when it is a pipe run without
//   measured joints, else a run of S.pipe is added; the item is appended (EXTENDED; no usable S.pipe → NO_PIPE)
//   3 inside a pipe run without measured joints → SPLIT; fit: the lower part gives up the item's length (shorter → removed, the
//     shortfall PUSHED); push: everything below moves by the item's length (PUSHED)
//   4 inside a run with measured joints → the nearest joint boundary (a tie goes up), always push (SNAPPED, PUSHED)
//   5 on a boundary (within EPS) → inserted; fit: a longer unmeasured pipe run below is shortened, otherwise PUSHED
//   6 inside a row that is not pipe → at that row's bottom (OCCUPIED), then 5
//   7 blank fields are never filled with invented numbers; a pipe item takes S.pipe
//   8 after every operation equal adjacent unmeasured pipe runs merge (MERGED) and zero-length runs go
//   moveTo moves a row that is not pipe (a run of pipe has no depth of its own: BAD_KIND, D-n); the freed length goes to the adjacent
//   free run below, else above, else the nearest free run below, else the gap closes — never a run further above (D-f)
//   The decisions where the plan is silent are listed at the top of tests/_schem-shapes.js (D-a … D-p).
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var VERSION = '1.0.0', CAP_BYTES = 400000, EPS = 1e-6, KEY = 'wts_schematic', EVENT = 'wts:schematic-changed';
    var DASH = '\u2014';

    var DATUMS = ['RKB', 'KB', 'DF', 'GL', 'MSL'];
    var KINDS = { casing: ['conductor', 'surface', 'intermediate', 'production', 'liner', 'tieback', 'slotted'], tubing: ['tubing', 'long', 'short', 'work'] };
    var STRING_NAME = { conductor: 'Conductor', surface: 'Surface casing', intermediate: 'Intermediate casing', production: 'Production casing', liner: 'Liner',
                        tieback: 'Tie-back', slotted: 'Slotted liner', tubing: 'Tubing', long: 'Long string', short: 'Short string', work: 'Work string' };
    var PERF_STATUS = ['open', 'squeezed', 'planned'], PLUG_KINDS = ['bridge', 'cement', 'retainer', 'sand', 'pbtd', 'fish'];
    var LINE_KINDS = ['hyd', 'elec', 'fibre', 'chem'], LINE_SIDE = ['L', 'R'], LINE_CLAMP = ['cross', 'mid', 'both', 'none'];
    var PAPERS = ['A4', 'A3', 'Letter', 'Tabloid'], LABELS = ['tools', 'all', 'off'], LINE2 = ['md', 'size', 'tvd', 'len', 'rating', 'none'];
    var SCALES = ['fit', 'true'], THEMES = ['auto', 'dark', 'paper'], SHEET_PARTS = ['rows', 'casing', 'lines', 'rock', 'notes', 'checks'];
    var VIEW_BOOL = ['shoes', 'marks', 'rock', 'barriers'];
    var KIND_RE = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/, ID_RE = /^[a-z][0-9]{1,9}$/, FIELD_RE = /^[A-Za-z][A-Za-z0-9_]{0,23}$/;
    var ROW_NUM = ['od_in', 'id_in', 'jt_ft', 'wt_ppf', 'rating_psi', 'sealBore_in'];
    var ROW_TEXT = ['grade', 'conn', 'topEnd', 'botEnd', 'material', 'equip', 'partNo', 'serial', 'pen', 'state', 'label', 'grp'];
    var PIPE_NUM = ['od_in', 'id_in', 'wt_ppf', 'jt_ft'], PIPE_TEXT = ['grade', 'conn'];
    var PIPE0 = { tubing: 1, casing: 1, liner: 1 };                       // pipe-run kinds when the catalogue is not loaded
    var MAX = { rows: 2000, strings: 40, items: 500, joints: 2000, notes: 60 };

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _in(list, v) { return list.indexOf(v) !== -1; }
    function _text(v, max) { return (typeof v === 'string' || typeof v === 'number') ? String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 80) : ''; }
    function _pos(v) { return (_fin(v) && v > 0) ? v : null; }
    function _nonNeg(v) { return (_fin(v) && v >= 0) ? v : null; }
    function clone(M) { return M === undefined ? undefined : JSON.parse(JSON.stringify(M)); }
    function _clip(t) { t = String(t); return t.length > 299 ? t.slice(0, 296) + '\u2026' : t; }
    function _fail(code, text, extra) { var e = { code: code, text: _clip(text) }; if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; }); return { ok: false, error: e }; }
    function _note(notes, code, text) { notes.push({ code: code, text: _clip(text) }); }
    function _plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

    // ── other namespaces, at call time ─────────────────────────────────────────────────────────────────────
    function _lib() { var L = G.WTS_schem_lib; return (L && typeof L.entry === 'function') ? L : null; }
    function _entry(kind) { var L = _lib(); return L ? L.entry(kind) : null; }
    function _isPipeKind(kind) { var L = _lib(); if (L) { var e = L.entry(kind); return !!(e && e.pipe); } return typeof kind === 'string' && _own(PIPE0, kind); }
    function _kindName(kind) { var e = _entry(kind); return (e && e.name) ? e.name : String(kind); }
    function _F(o) { var f = o && o.fmt; if (f && typeof f.depth === 'function') return f; f = G.WTS_schem_fmt; return (f && typeof f.depth === 'function') ? f : null; }
    function _ft(v) { return _fin(v) ? String(Math.round(v * 100) / 100) + ' ft' : DASH; }
    function _d(o, md) { var f = _F(o); return f ? f.depth(md) : _ft(md); }
    function _l(o, ft) { var f = _F(o); return (f && typeof f.len === 'function') ? f.len(ft) : _ft(ft); }

    // ── model ──────────────────────────────────────────────────────────────────────────────────────────────
    function _defRef() { return { datum: 'RKB', name: '', elev_ft: null, gl_ft: null, water_ft: null, offshore: false }; }
    function _defDoc() { return { title: '', no: '', by: '', chk: '', app: '', status: '', notes: [] }; }
    function _defSheet() { return { paper: 'A4', land: false, parts: { rows: true, casing: true, lines: true, rock: true, notes: true, checks: true } }; }
    function _defView() { return { labels: 'tools', line2: 'md', shoes: true, marks: true, rock: true, scale: 'fit', barriers: false, theme: 'auto' }; }
    function _empty() {
        return { v: 1, next: 1, ref: _defRef(), strings: [], openHole: null, perfs: [], plugs: [], forms: [], marks: [], lines: [],
                 doc: _defDoc(), sheet: _defSheet(), view: _defView(), revs: [], asm: [], ignore: [] };
    }
    function blank(o) {
        var M = _empty();
        if (_isObj(o)) {
            var nope = function () {};
            if (_isObj(o.ref)) M.ref = _cleanRef(Object.assign(M.ref, o.ref), nope);
            if (_isObj(o.doc)) M.doc = _cleanDoc(Object.assign(M.doc, o.doc), nope);
            if (_isObj(o.view)) M.view = _cleanView(Object.assign(M.view, o.view), nope);
            if (_isObj(o.sheet)) M.sheet = _cleanSheet(Object.assign(M.sheet, o.sheet), nope);
        }
        return M;
    }

    // cleaners: each returns a clean object and reports what it had to repair through fix(code, text)
    function _cleanRef(r, fix) {
        var d = _defRef();
        if (!_isObj(r)) return d;
        if (_in(DATUMS, r.datum)) d.datum = r.datum; else if (r.datum != null) fix('BAD_KIND', 'Unknown depth reference: RKB is used.');
        d.name = _text(r.name, 80);
        ['elev_ft', 'gl_ft', 'water_ft'].forEach(function (k) { if (_fin(r[k])) d[k] = r[k]; else if (r[k] != null) fix('BAD_DEPTH', 'A reference elevation was not a number and was cleared.'); });
        d.offshore = r.offshore === true;
        return d;
    }
    function _cleanDoc(x, fix) {
        var d = _defDoc();
        if (!_isObj(x)) return d;
        ['title', 'no', 'by', 'chk', 'app', 'status'].forEach(function (k) { d[k] = _text(x[k], 120); });
        if (Array.isArray(x.notes)) {
            var nn = x.notes.map(function (n) { return _text(n, 300); }).filter(Boolean);
            if (nn.length > MAX.notes) fix('TOO_BIG', 'A schematic holds up to ' + MAX.notes + ' notes, and ' + nn.length + ' were given.');
            d.notes = nn.slice(0, MAX.notes);
        } else if (x.notes != null) fix('BAD_KIND', 'The notes list was not a list and was cleared.');
        return d;
    }
    function _cleanSheet(x, fix) {
        var d = _defSheet();
        if (!_isObj(x)) return d;
        if (_in(PAPERS, x.paper)) d.paper = x.paper; else if (x.paper != null) fix('BAD_KIND', 'Unknown paper size: A4 is used.');
        d.land = x.land === true;
        if (_isObj(x.parts)) SHEET_PARTS.forEach(function (k) { if (typeof x.parts[k] === 'boolean') d.parts[k] = x.parts[k]; });
        return d;
    }
    function _cleanView(x, fix) {
        var d = _defView();
        if (!_isObj(x)) return d;
        [['labels', LABELS], ['line2', LINE2], ['scale', SCALES], ['theme', THEMES]].forEach(function (p) {
            if (_in(p[1], x[p[0]])) d[p[0]] = x[p[0]]; else if (x[p[0]] != null) fix('BAD_KIND', 'Unknown view setting "' + p[0] + '": the default is used.');
        });
        VIEW_BOOL.forEach(function (k) { if (typeof x[k] === 'boolean') d[k] = x[k]; });
        return d;
    }
    function _cleanPipe(p) {
        var d = { kind: '', od_in: null, id_in: null, wt_ppf: null, grade: '', conn: '', jt_ft: null };
        if (!_isObj(p)) return d;
        if (typeof p.kind === 'string' && KIND_RE.test(p.kind)) d.kind = p.kind;
        PIPE_NUM.forEach(function (k) { d[k] = _pos(p[k]); });
        PIPE_TEXT.forEach(function (k) { d[k] = _text(p[k], 24); });
        return d;
    }
    function _cleanLens(a) {
        if (!Array.isArray(a) || !a.length) return null;
        for (var i = 0; i < a.length; i++) if (!(_fin(a[i]) && a[i] > 0)) return null;
        return a.slice();
    }
    function _tooManyJoints(a) { return Array.isArray(a) && a.length > MAX.joints; }
    function _plainValue(v) {      // an unknown row field survives when it is a short text, a finite number or true
        if (typeof v === 'string') { var t = _text(v, 200); return t === '' ? undefined : t; }
        if (_fin(v)) return v;
        return v === true ? true : undefined;
    }
    // row: id / kind / name / len_ft always; every other field only when it has a value
    function _cleanRow(raw, fix) {
        if (!_isObj(raw) || typeof raw.kind !== 'string' || !KIND_RE.test(raw.kind)) { fix('BAD_KIND', 'A row without a valid kind was dropped.'); return null; }
        var r = { id: raw.id, kind: raw.kind, name: _text(raw.name, 80) || _kindName(raw.kind), len_ft: 0 };
        if (_fin(raw.len_ft) && raw.len_ft >= 0) r.len_ft = raw.len_ft;
        else fix('BAD_LEN', 'The length of "' + r.name + '" was not a number of 0 or more: 0 is used.');
        ROW_NUM.forEach(function (k) { var v = _pos(raw[k]); if (v !== null) r[k] = v; else if (raw[k] != null && raw[k] !== '') fix('BAD_LEN', 'Field ' + k + ' of "' + r.name + '" was not a positive number and was cleared.'); });
        ROW_TEXT.forEach(function (k) { var t = _text(raw[k], 80); if (t) r[k] = t; });
        var note = _text(raw.note, 500); if (note) r.note = note;
        if (raw.barrier === 'P' || raw.barrier === 'S') r.barrier = raw.barrier;
        if (raw.lenNom === true) r.lenNom = true;
        if (_isObj(raw.opts)) { var o = {}, any = false; Object.keys(raw.opts).forEach(function (k) { var v = FIELD_RE.test(k) ? _plainValue(raw.opts[k]) : undefined; if (v !== undefined) { o[k] = v; any = true; } }); if (any) r.opts = o; }
        var lens = raw.lens_ft == null ? null : _cleanLens(raw.lens_ft);
        if (lens && lens.length > MAX.joints) { fix('TOO_BIG', '"' + r.name + '" has more than ' + MAX.joints + ' measured joints.'); lens = null; }
        else if (raw.lens_ft != null && !lens) fix('BAD_LEN', 'The measured joints of "' + r.name + '" were not all positive numbers and were cleared.');
        if (lens) {
            var sum = 0; lens.forEach(function (x) { sum += x; });
            if (Math.abs(sum - r.len_ft) > EPS) { if (raw.len_ft != null && _fin(raw.len_ft)) fix('BAD_LEN', 'The length of "' + r.name + '" was set to the sum of its measured joints.'); r.len_ft = sum; }
            r.lens_ft = lens; r.count = lens.length;
        } else if (_fin(raw.count) && raw.count >= 1 && Math.floor(raw.count) === raw.count) r.count = raw.count;
        Object.keys(raw).forEach(function (k) {                              // fields this version does not know are kept when plain
            if (_own(r, k) || k === 'id' || k === 'kind' || k === 'name' || k === 'len_ft' || k === 'note' || k === 'barrier' || k === 'lenNom' || k === 'opts' ||
                k === 'lens_ft' || k === 'count' || _in(ROW_NUM, k) || _in(ROW_TEXT, k) || !FIELD_RE.test(k)) return;
            var v = _plainValue(raw[k]); if (v !== undefined) r[k] = v;
        });
        return r;
    }
    function _isPipeRow(r) { return _isPipeKind(r.kind); }
    function _stretch(r) { return _isPipeKind(r.kind) && !r.lens_ft; }
    function _usablePipe(s) { return !!(s && s.pipe && s.pipe.kind && _isPipeKind(s.pipe.kind)); }
    function _sameRun(a, b) {      // equal in every field but id, len_ft and count (D-e)
        var ka = Object.keys(a).filter(function (k) { return k !== 'id' && k !== 'len_ft' && k !== 'count'; }).sort();
        var kb = Object.keys(b).filter(function (k) { return k !== 'id' && k !== 'len_ft' && k !== 'count'; }).sort();
        if (ka.length !== kb.length) return false;
        for (var i = 0; i < ka.length; i++) if (ka[i] !== kb[i] || JSON.stringify(a[ka[i]]) !== JSON.stringify(b[kb[i]])) return false;
        return true;
    }
    // rule 8 + derived joint counts. notes / sel are optional (normalize passes fix instead). onMerge(a, b) is told every merge of
    // row b into row a, so a line that ended on b ends on a (a merge never loses a line; review B2).
    function _tidy(s, notes, sel, o, onMerge) {
        var rows = s.rows, i, merged = 0;
        for (i = rows.length - 1; i >= 0; i--) if (_isPipeRow(rows[i]) && !(rows[i].len_ft > EPS)) rows.splice(i, 1);
        for (i = rows.length - 2; i >= 0; i--) {
            var a = rows[i], b = rows[i + 1];
            if (_stretch(a) && _stretch(b) && _sameRun(a, b)) {
                a.len_ft += b.len_ft; rows.splice(i + 1, 1); merged++;
                if (sel) { var k = sel.indexOf(b.id); if (k !== -1) { if (sel.indexOf(a.id) === -1) sel[k] = a.id; else sel.splice(k, 1); } }
                if (onMerge) onMerge(a, b);
            }
        }
        rows.forEach(function (r) {
            if (r.lens_ft) { var sum = 0; r.lens_ft.forEach(function (x) { sum += x; }); r.len_ft = sum; r.count = r.lens_ft.length; }
            else if (_isPipeRow(r)) { if (_fin(r.jt_ft) && r.jt_ft > 0) r.count = Math.max(1, Math.round(r.len_ft / r.jt_ft)); }
        });
        if (merged && notes) _note(notes, 'MERGED', _plural(merged + 1, 'pipe run', 'pipe runs') + ' of the same pipe became one.');
        return merged;
    }
    function _bottom(s) { var d = s.top_ft; s.rows.forEach(function (r) { d += r.len_ft; }); return d; }

    function normalize(M) {
        var fixes = [];
        function fix(code, text) { if (fixes.length < 200) fixes.push({ code: code, text: _clip(text) }); }
        if (!_isObj(M)) { fix('BAD_KIND', 'Not a schematic model: a blank one is used.'); return { M: _empty(), fixes: fixes }; }
        if (M.v !== 1) fix('BAD_KIND', 'Unknown model version: read as version 1.');
        var W = _empty(), used = {}, maxN = 0, pending = [];
        function takeId(obj, prefix) {
            var id = obj.id;
            if (typeof id === 'string' && ID_RE.test(id) && id.charAt(0) === prefix && !used[id]) { used[id] = 1; maxN = Math.max(maxN, +id.slice(1)); return; }
            if (id != null) fix('BAD_KIND', 'An item had a missing, malformed or repeated id and got a new one.');
            obj.id = null; pending.push([obj, prefix]);
        }
        W.ref = _cleanRef(M.ref, fix); W.doc = _cleanDoc(M.doc, fix); W.sheet = _cleanSheet(M.sheet, fix); W.view = _cleanView(M.view, fix);

        // strings. A list longer than its limit is cut only to keep this function bounded, and the cut is reported as TOO_BIG: an
        // operation refuses such a result and store.read() does not hand it out (plan D3: refused, never truncated; review B1).
        var src = Array.isArray(M.strings) ? M.strings : [], rowObj = {}, merges = [];
        if (M.strings != null && !Array.isArray(M.strings)) fix('BAD_KIND', 'The string list was not a list and was cleared.');
        if (src.length > MAX.strings) fix('TOO_BIG', 'A schematic holds up to ' + MAX.strings + ' strings, and ' + src.length + ' were given.');
        src.slice(0, MAX.strings).forEach(function (raw) {
            if (!_isObj(raw) || !_own(KINDS, raw.role)) { fix('BAD_KIND', 'A string without a valid role was dropped.'); return; }
            var s = { id: raw.id, role: raw.role, kind: raw.kind, name: '', top_ft: 0, pipe: _cleanPipe(raw.pipe), hole_in: null, toc_ft: null, rows: [] };
            if (!_in(KINDS[s.role], s.kind)) { if (raw.kind != null) fix('BAD_KIND', 'Unknown string kind: the default is used.'); s.kind = s.role === 'casing' ? 'production' : 'tubing'; }
            s.name = _text(raw.name, 80) || STRING_NAME[s.kind];
            if (_fin(raw.top_ft) && raw.top_ft >= 0) s.top_ft = raw.top_ft; else if (raw.top_ft != null) fix('BAD_DEPTH', 'The top of "' + s.name + '" was not a depth of 0 or more: 0 is used.');
            if (s.role === 'casing') {
                s.hole_in = _pos(raw.hole_in); s.toc_ft = _nonNeg(raw.toc_ft);
                if (raw.hole_in != null && s.hole_in === null) fix('BAD_LEN', 'The hole size of "' + s.name + '" was not a positive number and was cleared.');
                if (raw.toc_ft != null && s.toc_ft === null) fix('BAD_DEPTH', 'The cement top of "' + s.name + '" was not a depth and was cleared.');
            }
            takeId(s, 's');
            var rr = Array.isArray(raw.rows) ? raw.rows : [];
            if (raw.rows != null && !Array.isArray(raw.rows)) fix('BAD_KIND', 'The rows of "' + s.name + '" were not a list and were cleared.');
            if (rr.length > MAX.rows) fix('TOO_BIG', '"' + s.name + '" has ' + rr.length + ' rows; a string holds up to ' + MAX.rows + '.');
            rr.slice(0, MAX.rows).forEach(function (x) { var r = _cleanRow(x, fix); if (r) { takeId(r, 'r'); s.rows.push(r); } });
            if (s.id) { var byId = rowObj[s.id] = {}; s.rows.forEach(function (r) { if (r.id) byId[r.id] = r; }); }    // for the lines, below
            W.strings.push(s);
        });
        // casing first, outer → inner, then the inner strings. Sized casing strings sort by OD, largest first (a tie keeps its order); a
        // casing string without a size yet stays right after the sized one it followed (one before any sized one stays in front), so the
        // order is a consistent one and normalize stays idempotent (review M3: plan D7 makes a blank size normal)
        var before = W.strings.map(function (s) { return s; });
        var cas = W.strings.filter(function (s) { return s.role === 'casing'; }), tub = W.strings.filter(function (s) { return s.role !== 'casing'; });
        var lead = [], groups = [];
        cas.forEach(function (s) {
            if (_fin(s.pipe.od_in)) groups.push({ s: s, od: s.pipe.od_in, i: groups.length, tail: [] });
            else if (groups.length) groups[groups.length - 1].tail.push(s);
            else lead.push(s);
        });
        groups.sort(function (a, b) { return (b.od - a.od) || (a.i - b.i); });
        cas = lead.slice();
        groups.forEach(function (g) { cas.push(g.s); cas = cas.concat(g.tail); });
        W.strings = cas.concat(tub);
        if (W.strings.some(function (s, i) { return s !== before[i]; })) fix('BAD_ORDER', 'The strings were put in order: casing from the outside in, then the inner strings.');

        // open hole
        if (_isObj(M.openHole)) {
            if (_fin(M.openHole.td_ft) && M.openHole.td_ft > 0) W.openHole = { dia_in: _pos(M.openHole.dia_in), td_ft: M.openHole.td_ft };
            else fix('BAD_DEPTH', 'The open hole had no depth and was cleared.');
        } else if (M.openHole != null) fix('BAD_KIND', 'The open hole was not readable and was cleared.');

        function list(key, prefix, clean, sortKey) {
            var a = Array.isArray(M[key]) ? M[key] : [];
            if (M[key] != null && !Array.isArray(M[key])) fix('BAD_KIND', 'The list "' + key + '" was not a list and was cleared.');
            var out = [];
            if (a.length > MAX.items) fix('TOO_BIG', 'The list "' + key + '" has ' + a.length + ' items; it holds up to ' + MAX.items + '.');
            a.slice(0, MAX.items).forEach(function (x) { var c = _isObj(x) ? clean(x) : null; if (c) { c.id = x.id; out.push(c); } else fix('BAD_KIND', 'An unreadable item was dropped from "' + key + '".'); });
            if (sortKey) {
                var o0 = out.slice();
                out = out.map(function (c, i) { return [c, i]; }).sort(function (p, q) { return (p[0][sortKey] - q[0][sortKey]) || (p[1] - q[1]); }).map(function (p) { return p[0]; });
                if (out.some(function (c, i) { return c !== o0[i]; })) fix('BAD_ORDER', 'The list "' + key + '" was sorted by depth.');
            }
            out.forEach(function (c) { takeId(c, prefix); });
            return out;
        }
        W.perfs = list('perfs', 'p', function (x) {
            if (!(_fin(x.top_ft) && _fin(x.bot_ft) && x.top_ft >= 0)) return null;
            var t = x.top_ft, b = x.bot_ft;
            if (b < t) { var z = t; t = b; b = z; fix('BAD_ORDER', 'A perforation interval had its bottom above its top: the two were swapped.'); }
            if (!(b > t)) return null;
            return { id: null, top_ft: t, bot_ft: b, spf: _nonNeg(x.spf), phase: _nonNeg(x.phase), status: _in(PERF_STATUS, x.status) ? x.status : 'open', name: _text(x.name, 80) };
        }, 'top_ft');
        W.plugs = list('plugs', 'k', function (x) {
            if (!_in(PLUG_KINDS, x.kind) || !(_fin(x.top_ft) && x.top_ft >= 0)) return null;
            return { id: null, kind: x.kind, top_ft: x.top_ft, bot_ft: (_fin(x.bot_ft) && x.bot_ft > x.top_ft) ? x.bot_ft : null, name: _text(x.name, 80), note: _text(x.note, 300) };
        }, 'top_ft');
        W.forms = list('forms', 'f', function (x) {
            if (!(_fin(x.top_ft) && x.top_ft >= 0)) return null;
            return { id: null, name: _text(x.name, 80) || 'Formation', top_ft: x.top_ft, bot_ft: (_fin(x.bot_ft) && x.bot_ft > x.top_ft) ? x.bot_ft : null, rock: _text(x.rock, 24) };
        }, 'top_ft');
        W.marks = list('marks', 'm', function (x) {
            if (!(_fin(x.md_ft) && x.md_ft >= 0)) return null;
            return { id: null, name: _text(x.name, 80) || 'Mark', md_ft: x.md_ft };
        }, 'md_ft');

        // tidy every string (rule 8), then the lines that still point at something. A line that ended on a run that merged into the
        // run above ends on that run (review B2); toRow holds the row itself until the new ids are given out below.
        W.strings.forEach(function (s) {
            var n0 = s.rows.length, merged = _tidy(s, null, null, null, function (a, b) { merges.push([a, b]); });
            if (merged) fix('MERGED', 'Equal neighbouring pipe runs of "' + s.name + '" became one.');
            else if (s.rows.length !== n0) fix('BAD_LEN', 'Pipe runs of zero length were removed from "' + s.name + '".');
        });
        function _into(r) { for (var k = 0; k < merges.length; k++) if (merges[k][1] === r) return _into(merges[k][0]); return r; }
        var lineRows = [];
        W.lines = list('lines', 'l', function (x) {
            if (!_in(LINE_KINDS, x.kind)) return null;
            var S0 = (typeof x.sid === 'string' && _own(rowObj, x.sid)) ? rowObj[x.sid] : null;
            if (!S0) { fix('NO_STRING', 'A line pointed at a string that is not there.'); return null; }
            var r = (typeof x.toRow === 'string' && _own(S0, x.toRow)) ? _into(S0[x.toRow]) : null, live = false;
            if (r) W.strings.forEach(function (s) { if (s.id === x.sid && s.rows.indexOf(r) !== -1) live = true; });
            if (!live) { fix('NO_ROW', 'A line pointed at a row that is not there.'); return null; }
            var l = { id: null, kind: x.kind, name: _text(x.name, 80), sid: x.sid, toRow: null, side: _in(LINE_SIDE, x.side) ? x.side : 'L',
                      clamp: _in(LINE_CLAMP, x.clamp) ? x.clamp : 'cross', ch: (_fin(x.ch) && x.ch >= 1 && Math.floor(x.ch) === x.ch) ? x.ch : 1 };
            lineRows.push([l, r]);
            return l;
        }, null);

        // revisions, assembly records and dismissed checks belong to later waves: kept as plain data
        ['revs', 'asm'].forEach(function (k) { if (Array.isArray(M[k])) W[k] = clone(M[k].filter(_isObj)); else if (M[k] != null) fix('BAD_KIND', 'The list "' + k + '" was not a list and was cleared.'); });
        if (Array.isArray(M.ignore)) { var seen = {}; W.ignore = M.ignore.filter(function (x) { if (typeof x !== 'string' || !x || seen[x]) return false; seen[x] = 1; return true; }).map(function (x) { return x.slice(0, 120); }); }

        // ids for the items that had none (fixed order: strings and their rows first, then the lists)
        var next = (_fin(M.next) && M.next >= 1 && Math.floor(M.next) === M.next) ? M.next : 1;
        if (next <= maxN) { if (M.next != null) fix('BAD_KIND', 'The id counter was behind the ids in use and was moved up.'); next = maxN + 1; }
        pending.forEach(function (p) { p[0].id = p[1] + (next++); });
        lineRows.forEach(function (p) { p[0].toRow = p[1].id; });
        W.next = next;
        return { M: W, fixes: fixes };
    }
    function validate(M) {
        var n = normalize(M), errors = [], warnings = [];
        n.fixes.forEach(function (f) { (f.code === 'MERGED' || f.code === 'BAD_ORDER' ? warnings : errors).push(f); });
        return { ok: errors.length === 0, errors: errors, warnings: warnings };
    }

    // ── reading ────────────────────────────────────────────────────────────────────────────────────────────
    function _strings(M) { return (_isObj(M) && Array.isArray(M.strings)) ? M.strings : []; }
    function _S(M, sid) { var a = _strings(M); for (var i = 0; i < a.length; i++) if (a[i] && a[i].id === sid) return a[i]; return null; }
    function _rowIndex(s, id) { for (var i = 0; i < s.rows.length; i++) if (s.rows[i].id === id) return i; return -1; }
    function find(M, id) {
        if (!_isObj(M) || typeof id !== 'string') return null;
        var a = _strings(M), i, j;
        for (i = 0; i < a.length; i++) {
            if (a[i].id === id) return { type: 'string', sid: id, i: i, obj: a[i] };
            for (j = 0; j < a[i].rows.length; j++) if (a[i].rows[j].id === id) return { type: 'row', sid: a[i].id, i: j, obj: a[i].rows[j] };
        }
        var lists = [['perfs', 'perf'], ['plugs', 'plug'], ['forms', 'form'], ['marks', 'mark'], ['lines', 'line'], ['asm', 'asm']];
        for (i = 0; i < lists.length; i++) {
            var L = Array.isArray(M[lists[i][0]]) ? M[lists[i][0]] : [];
            for (j = 0; j < L.length; j++) if (L[j] && L[j].id === id) return { type: lists[i][1], sid: L[j].sid || null, i: j, obj: L[j] };
        }
        return null;
    }
    function depths(M, ctx) {
        var tv = (ctx && typeof ctx.tvdAt === 'function') ? ctx.tvdAt : null;
        function tvd(md) { if (!tv) return md; var v; try { v = tv(md); } catch (e) { v = NaN; } return _fin(v) ? v : null; }
        var by = {}, order = [], shoe = null, sb = null;
        _strings(M).forEach(function (s) {
            var d = s.top_ft, rows = [];
            s.rows.forEach(function (r, i) { var t = d; d += r.len_ft; rows.push({ id: r.id, i: i, top: t, bot: d, len: r.len_ft, tvdTop: tvd(t), tvdBot: tvd(d) }); });
            by[s.id] = { top: s.top_ft, bot: d, rows: rows }; order.push(s.id);
            if (!rows.length) return;
            if (s.role === 'casing') { if (shoe === null || d > shoe) shoe = d; } else if (sb === null || d > sb) sb = d;
        });
        var td = (_isObj(M) && M.openHole && _fin(M.openHole.td_ft)) ? M.openHole.td_ft : null;
        if (shoe !== null && (td === null || shoe > td)) td = shoe;
        return { byString: by, td: td, deepestShoe: shoe, stringBot: sb, order: order };
    }
    // the row of a string at a depth. A depth on a boundary answers the row BELOW it (edge 'top'); the string bottom answers the last row (edge 'bot').
    function at(M, sid, md) {
        var s = _S(M, sid);
        if (!s || !_fin(md) || !s.rows.length) return null;
        var d = s.top_ft, n = s.rows.length;
        if (md < d - EPS) return null;
        for (var i = 0; i < n; i++) {
            var r = s.rows[i], t = d, b = d + r.len_ft;
            if (md < b - EPS || (i === n - 1 && md <= b + EPS)) {
                return { i: i, id: r.id, top: t, bot: b, pipe: _isPipeRow(r), edge: Math.abs(md - t) <= EPS ? 'top' : (Math.abs(md - b) <= EPS ? 'bot' : null) };
            }
            d = b;
        }
        return null;
    }
    function casingAt(M, md) {
        if (!_isObj(M) || !_fin(md)) return null;
        var best = null, L = _lib();
        _strings(M).forEach(function (s) {
            if (s.role !== 'casing' || !s.rows.length) return;
            var bot = _bottom(s);
            if (md < s.top_ft - EPS || md > bot + EPS) return;
            var a = at(M, s.id, Math.min(Math.max(md, s.top_ft), bot)), r = a ? s.rows[a.i] : null;
            var od = (r && _fin(r.od_in)) ? r.od_in : s.pipe.od_in, id = (r && _fin(r.id_in)) ? r.id_in : s.pipe.id_in, wt = (r && _fin(r.wt_ppf)) ? r.wt_ppf : s.pipe.wt_ppf;
            var size = _fin(id) ? id : (_fin(od) ? od : Infinity);
            if (best && !(size <= best.size)) return;                       // the innermost: the smallest bore; a tie goes to the later string
            var spec = (L && typeof L.pipeSpec === 'function' && _fin(od) && _fin(wt)) ? L.pipeSpec(od, wt, s.pipe.kind === 'liner' ? 'liner' : 'casing') : null;
            best = { size: size, out: { sid: s.id, od_in: _fin(od) ? od : null, id_in: _fin(id) ? id : null, drift_in: (spec && _fin(spec.drift_in)) ? spec.drift_in : null } };
        });
        if (best) return best.out;
        if (M.openHole && _fin(M.openHole.td_ft) && md >= 0 && md <= M.openHole.td_ft + EPS) return { open: true, dia_in: _fin(M.openHole.dia_in) ? M.openHole.dia_in : null };
        return null;
    }
    function tally(M, sid, o) {
        var s = _S(M, sid), out = [];
        if (!s) return out;
        var d = s.top_ft, joints = !!(o && o.joints);
        s.rows.forEach(function (r, i) {
            var pipe = _isPipeRow(r), n = _fin(r.count) ? r.count : null, jt = '';
            if (pipe && n !== null) {
                var approx = !r.lens_ft && _fin(r.jt_ft) && Math.abs(n * r.jt_ft - r.len_ft) > 0.005 * r.jt_ft;
                jt = (approx ? '\u2248 ' : '') + n + (n === 1 ? ' jt' : ' jts') + (r.lens_ft ? ' measured' : '');
            }
            function line(top, len, j) {
                var x = { n: i + 1, id: r.id, kind: r.kind, name: r.name, top: top, bot: top + len, len: len, od: _fin(r.od_in) ? r.od_in : null,
                          id_in: _fin(r.id_in) ? r.id_in : null, cum: top + len - s.top_ft, jointsText: jt, grp: r.grp || '', lenNom: r.lenNom === true };
                if (j) x.j = j;
                out.push(x);
            }
            if (joints && pipe && n !== null && n >= 1 && (r.lens_ft || n > 1)) {
                var t = d;
                for (var k = 0; k < n; k++) { var len = r.lens_ft ? r.lens_ft[k] : r.len_ft / n; line(t, len, k + 1); t += len; }
            } else line(d, r.len_ft, 0);
            d += r.len_ft;
        });
        return out;
    }
    function stats(M, ctx) {
        var D = depths(M, ctx), tools = 0, open = null;
        _strings(M).forEach(function (s) { s.rows.forEach(function (r) { if (!_isPipeRow(r)) tools++; }); });
        if (typeof S.checks === 'function') {
            try { var ig = (M && Array.isArray(M.ignore)) ? M.ignore : []; open = S.checks(M, ctx).filter(function (c) { return c && c.sev !== 'note' && ig.indexOf(c.key) === -1; }).length; } catch (e) { open = null; }
        }
        return { td: D.td, stringBot: D.stringBot, deepestShoe: D.deepestShoe, tools: tools, lines: (_isObj(M) && Array.isArray(M.lines)) ? M.lines.length : 0, checksOpen: open };
    }

    // ── operations ─────────────────────────────────────────────────────────────────────────────────────────
    // every operation ends here. A line whose string or end row is gone is removed WITH a note that names it (LINE_REMOVED, D-l);
    // a result that normalize would have to cut (a list above its limit) is refused with TOO_BIG, never handed out truncated (D-m).
    var LINE_NAME = { hyd: 'hydraulic control line', elec: 'electric cable', fibre: 'fibre-optic line', chem: 'chemical injection line' };
    function _lineName(l) { return l.name ? '"' + _text(l.name, 40) + '"' : 'a ' + (LINE_NAME[l.kind] || 'line'); }
    function _dropLines(W, notes) {
        var gone = [];
        W.lines = (Array.isArray(W.lines) ? W.lines : []).filter(function (l) {
            var s = _isObj(l) ? _S(W, l.sid) : null, keep = !!(s && _rowIndex(s, l.toRow) !== -1);
            if (!keep && _isObj(l)) gone.push(l);
            return keep;
        });
        if (!gone.length) return;
        var names = gone.slice(0, 4).map(_lineName).join(', ') + (gone.length > 4 ? ' and ' + (gone.length - 4) + ' more' : '');
        _note(notes, 'LINE_REMOVED', gone.length === 1 ? 'The row that ' + names + ' ended on is gone, so that line was removed.'
                                                       : _plural(gone.length, 'line', 'lines') + ' ended on rows that are gone and were removed: ' + names + '.');
    }
    function _ok(W, sel, notes) {
        notes = notes || [];
        _dropLines(W, notes);
        var n = normalize(W), big = null;
        n.fixes.forEach(function (f) { if (!big && f.code === 'TOO_BIG') big = f; });
        if (big) return _fail('TOO_BIG', big.text + ' Nothing was changed.');
        return { ok: true, M: n.M, sel: sel || [], notes: notes };
    }
    // rule 8 on a string of the working model: a line that ended on a run that merged ends on the run it merged into (review B2)
    function _tidyW(W, s, notes, sel, o) {
        return _tidy(s, notes, sel, o, function (a, b) { (W.lines || []).forEach(function (l) { if (l && l.sid === s.id && l.toRow === b.id) l.toRow = a.id; }); });
    }
    // the top and length of every row of a string, by id: taken before an operation, compared after it
    function _tops(s) { var d = s.top_ft, t = {}; s.rows.forEach(function (r) { t[r.id] = [d, r.len_ft]; d += r.len_ft; }); return t; }
    // one PUSHED note when the operation moved rows it was not asked to move (D-a, extended at the wave-0 review: WSB-B2 / WSB-M3 / M1),
    // or, given bot0, when the string bottom ends deeper than it was. A row moved when its top changed and its length did not; a pipe
    // run that gave or took length (its top or bottom changed with its length) was resized, not moved. It names the first moved tools
    // with their new depths.
    function _movedNote(s, before, notes, o, skip, bot0) {
        var d = s.top_ft, moved = [], k0 = null, same = true;
        s.rows.forEach(function (r) {
            var b = _own(before, r.id) ? before[r.id] : null;
            if (b && !(skip && skip.indexOf(r.id) !== -1) && Math.abs(d - b[0]) > EPS && Math.abs(r.len_ft - b[1]) <= EPS) {
                var by = d - b[0];
                moved.push({ r: r, at: d });
                if (k0 === null) k0 = by; else if (Math.abs(by - k0) > EPS) same = false;
            }
            d += r.len_ft;
        });
        var deeper = _fin(bot0) && d > bot0 + EPS;
        if (!moved.length && !deeper) return;
        if (!moved.length) { _note(notes, 'PUSHED', 'The string bottom moved down by ' + _l(o, d - bot0) + ' to ' + _d(o, d) + '.'); return; }
        var tools = moved.filter(function (m) { return !_isPipeRow(m.r); }), shown = (tools.length ? tools : moved).slice(0, 3);
        _note(notes, 'PUSHED', _plural(moved.length, 'row', 'rows') + (same ? ' moved ' + (k0 > 0 ? 'down' : 'up') + ' by ' + _l(o, Math.abs(k0)) : ' moved') + ': ' +
            shown.map(function (m) { return m.r.name + ' now at ' + _d(o, m.at); }).join(', ') + (moved.length > shown.length ? ' and ' + (moved.length - shown.length) + ' more' : '') +
            '. The string bottom is now at ' + _d(o, d) + '.');
    }
    function _newId(W, p) { if (!(_fin(W.next) && W.next >= 1)) W.next = 1; return p + (W.next++); }
    function _noString(sid) { return _fail('NO_STRING', 'There is no string "' + _text(sid, 20) + '".'); }
    function _noRow(id) { return _fail('NO_ROW', 'There is no row "' + _text(id, 20) + '" on this string.'); }
    function _open(M, sid) {      // a clone to work on and the string in it
        if (!_isObj(M) || !Array.isArray(M.strings)) return { err: _fail('NO_STRING', 'There is no schematic to change.') };
        var W = clone(M), s = _S(W, sid);
        return s ? { W: W, s: s } : { err: _noString(sid) };
    }
    function _pipeRun(W, s, len) {
        var P = s.pipe, r = { id: _newId(W, 'r'), kind: P.kind, name: _kindName(P.kind), len_ft: len };
        PIPE_NUM.concat(PIPE_TEXT).forEach(function (k) { if (P[k] !== null && P[k] !== '' && P[k] !== undefined) r[k] = P[k]; });
        return r;
    }
    // a row from an item spec ({kind, …} or a kind). Rule 7: nothing is invented; a pipe item takes S.pipe for what it does not say.
    function _makeRow(W, s, item, notes, o) {
        if (typeof item === 'string') item = { kind: item };
        if (!_isObj(item) || typeof item.kind !== 'string' || !KIND_RE.test(item.kind)) return { err: _fail('BAD_KIND', 'The item has no valid kind.') };
        var bad = null;
        if (_tooManyJoints(item.lens_ft)) return { err: _fail('TOO_BIG', 'A pipe run holds up to ' + MAX.joints + ' measured joints.') };
        if (item.len_ft != null && !(_fin(item.len_ft) && item.len_ft >= 0)) bad = 'The length must be a number of 0 or more.';
        if (item.lens_ft != null && !_cleanLens(item.lens_ft)) bad = 'Every measured joint needs a length above 0.';
        ROW_NUM.forEach(function (k) { if (item[k] != null && item[k] !== '' && _pos(item[k]) === null) bad = 'Field ' + k + ' must be a number above 0.'; });
        if (bad) return { err: _fail('BAD_LEN', bad) };
        var e = _entry(item.kind), pipe = _isPipeKind(item.kind), src = Object.assign({}, item, { len_ft: _fin(item.len_ft) ? item.len_ft : 0 });
        delete src.id;
        var r = _cleanRow(src, function () {});
        r.id = _newId(W, 'r');
        if (pipe) {
            // a pipe item takes S.pipe for what it does not say itself — but never the bore or weight of another size
            var P = s.pipe || {}, other = _own(r, 'od_in') && _fin(P.od_in) && Math.abs(r.od_in - P.od_in) > 0.002;
            PIPE_NUM.concat(PIPE_TEXT).forEach(function (k) {
                if (_own(r, k) || P[k] === null || P[k] === '' || P[k] === undefined) return;
                if (other && (k === 'id_in' || k === 'wt_ppf')) return;
                r[k] = P[k];
            });
        }
        if (r.lens_ft) return { row: r };
        if (item.len_ft == null) {
            if (pipe) {
                var n = (_fin(item.count) && item.count >= 1) ? Math.floor(item.count) : 1;
                if (!_fin(r.jt_ft)) return { err: _fail('BAD_LEN', 'A pipe run needs a length, or a joint length to count joints with.') };
                r.len_ft = n * r.jt_ft; r.count = n;
            } else if (e && _fin(e.len_ft) && e.len_ft > 0) {
                r.len_ft = e.len_ft; r.lenNom = true;
                _note(notes, 'NOMINAL_LEN', 'The length of ' + r.name + ' (' + _l(o, r.len_ft) + ') is a placeholder: enter the real length when it is known.');
            }
        }
        return { row: r };
    }
    function _pushed(notes, o, s, amount, below, bot) {
        if (!(amount > EPS)) return;
        _note(notes, 'PUSHED', (below > 0 ? _plural(below, 'row', 'rows') + ' below moved down by ' + _l(o, amount) + '; the string bottom is now at ' + _d(o, bot) + '.'
                                           : 'The string bottom moved down by ' + _l(o, amount) + ' to ' + _d(o, bot) + '.'));
    }
    // rule 5: insert at a row boundary (index i)
    function _atBoundary(s, i, row, mode, notes, o) {
        var below = i < s.rows.length ? s.rows[i] : null, L = row.len_ft;
        s.rows.splice(i, 0, row);
        if (mode === 'fit' && below && _stretch(below) && below.len_ft > L + EPS) { below.len_ft -= L; return; }
        _pushed(notes, o, s, L, s.rows.length - i - 1, _bottom(s));
    }
    // the rule set of plan section 4.3; puts `row` with its top at md and returns {err} or {}
    function _place(W, s, row, md, mode, notes, o) {
        var top = s.top_ft, bot0 = _bottom(s), L = row.len_ft, rows = s.rows;
        if (md < top - EPS) return { err: _fail('OUT_ABOVE', 'That depth (' + _d(o, md) + ') is above the top of ' + s.name + ' (' + _d(o, top) + ').') };
        if (md > bot0 + EPS) {                                               // rule 2
            var last = rows.length ? rows[rows.length - 1] : null, add = md - bot0, under = '';
            if (last && _stretch(last)) last.len_ft += add;
            else {
                if (!_usablePipe(s)) return { err: _fail('NO_PIPE', s.name + ' ends at ' + _d(o, bot0) + ' and has no pipe set to extend it with. Set the string\u2019s pipe first.') };
                if (last && !_isPipeRow(last)) under = ' below ' + last.name;      // the row that ended the string no longer does: say so (WSB-M4)
                rows.push(_pipeRun(W, s, add));
            }
            rows.push(row);
            _note(notes, 'EXTENDED', s.name + ' was extended with ' + _l(o, add) + ' of pipe' + under + ' to reach ' + _d(o, md) + '.');
            return {};
        }
        var d = top, i, n = rows.length;
        for (i = 0; i < n; i++) {
            var r = rows[i], rt = d, rb = d + r.len_ft;
            if (md <= rt + EPS) break;                                       // on the boundary above row i (rule 5)
            if (md < rb - EPS) {                                             // strictly inside row i
                if (!_isPipeRow(r)) {                                        // rule 6
                    _note(notes, 'OCCUPIED', 'That depth is inside ' + r.name + ': placed below it at ' + _d(o, rb) + '.');
                    i = i + 1; break;
                }
                return r.lens_ft ? _inMeasured(W, s, i, rt, row, md, notes, o) : _inPipe(W, s, i, rt, rb, row, md, mode, notes, o);
            }
            d = rb;
        }
        _atBoundary(s, i, row, mode, notes, o);
        return {};
    }
    // rule 3: inside a pipe run without measured joints
    function _inPipe(W, s, i, rt, rb, row, md, mode, notes, o) {
        var r = s.rows[i], low = rb - md, L = row.len_ft, lower = clone(r);
        lower.id = _newId(W, 'r'); lower.len_ft = low; r.len_ft = md - rt;
        delete lower.serial;                                                 // a serial number is unique: it stays on the upper part (as duplicate does; m5)
        _note(notes, 'SPLIT', 'The pipe run was split at ' + _d(o, md) + '.');
        if (mode === 'push') { s.rows.splice(i + 1, 0, row, lower); _pushed(notes, o, s, L, s.rows.length - i - 2, _bottom(s)); return {}; }
        if (low > L + EPS) { lower.len_ft = low - L; s.rows.splice(i + 1, 0, row, lower); return {}; }
        s.rows.splice(i + 1, 0, row);                                        // the lower part is not longer than the item: it goes, the shortfall is pushed
        _pushed(notes, o, s, L - low, s.rows.length - i - 2, _bottom(s));
        return {};
    }
    // rule 4: inside a pipe run with measured joints — the nearest joint boundary (a tie goes to the upper one), always push
    function _inMeasured(W, s, i, rt, row, md, notes, o) {
        var r = s.rows[i], lens = r.lens_ft, n = lens.length, b = rt, bestK = 0, bestD = Math.abs(rt - md), k;
        for (k = 1; k <= n; k++) { b += lens[k - 1]; var dist = Math.abs(b - md); if (dist < bestD - 1e-9) { bestD = dist; bestK = k; } }
        var landed = rt; for (k = 0; k < bestK; k++) landed += lens[k];
        if (Math.abs(landed - md) > EPS) _note(notes, 'SNAPPED', 'This pipe run has measured joints: placed at the nearest joint end, ' + _d(o, landed) + '.');
        if (bestK === 0) s.rows.splice(i, 0, row);
        else if (bestK === n) s.rows.splice(i + 1, 0, row);
        else {
            var lower = clone(r);
            lower.id = _newId(W, 'r'); lower.lens_ft = lens.slice(bestK); r.lens_ft = lens.slice(0, bestK); delete lower.serial;
            r.len_ft = landed - rt; lower.len_ft = b - landed;                 // b = the run bottom after the loop above
            s.rows.splice(i + 1, 0, row, lower);
        }
        var at0 = s.rows.indexOf(row);
        _pushed(notes, o, s, row.len_ft, s.rows.length - at0 - 1, _bottom(s) );
        return {};
    }
    // take row i out. keep = the freed length goes back into a pipe run without measured joints: the adjacent one below, else the
    // adjacent one above, else the nearest one below (the rows in between move up); never a run further above, so a row above the gap
    // never moves. With none the gap closes (the rows below move up). D-f as the lead decided it at the wave-0 review (review M1).
    function _free(s, i, keep) {
        var L = s.rows[i].len_ft, rows = s.rows, j, t = null;
        rows.splice(i, 1);
        if (!keep || !(L > EPS)) return;
        if (i < rows.length && _stretch(rows[i])) t = rows[i];
        else if (i > 0 && _stretch(rows[i - 1])) t = rows[i - 1];
        else for (j = i + 1; j < rows.length && !t; j++) if (_stretch(rows[j])) t = rows[j];
        if (t) t.len_ft += L;
    }
    function _depthOk(md) { return _fin(md) && md >= 0; }
    function _badDepth() { return _fail('BAD_DEPTH', 'The depth must be a number of 0 or more.'); }

    function placeAt(M, sid, item, md, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        if (!_depthOk(md)) return _badDepth();
        var notes = [], mk = _makeRow(w.W, w.s, item, notes, o); if (mk.err) return mk.err;
        var r = _place(w.W, w.s, mk.row, md, o.mode === 'push' ? 'push' : 'fit', notes, o); if (r.err) return r.err;
        var sel = [mk.row.id]; _tidyW(w.W, w.s, notes, sel, o);
        return _ok(w.W, sel, notes);
    }
    function insertRow(M, sid, i, row, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var n = w.s.rows.length, before = _tops(w.s);
        if (!(_fin(i) && Math.floor(i) === i && i >= 0 && i <= n)) return _fail('BAD_ORDER', 'A row can be inserted at position 1 to ' + (n + 1) + ' of this string.');
        var notes = [], mk = _makeRow(w.W, w.s, row, notes, o); if (mk.err) return mk.err;
        w.s.rows.splice(i, 0, mk.row);
        var sel = [mk.row.id]; _tidyW(w.W, w.s, notes, sel, o);
        _movedNote(w.s, before, notes, o, null, null);
        return _ok(w.W, sel, notes);
    }
    function appendRow(M, sid, row, o) { var s = _S(M, sid); return s ? insertRow(M, sid, s.rows.length, row, o) : _noString(sid); }
    function moveTo(M, sid, rowId, md, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var i = _rowIndex(w.s, rowId); if (i === -1) return _noRow(rowId);
        if (!_depthOk(md)) return _badDepth();
        var row = w.s.rows[i];
        // a run of pipe fills the space between other rows: it has no depth of its own to move to (WSB-B1, D-n)
        if (_isPipeRow(row)) return _fail('BAD_KIND', row.name + ' is a run of pipe: it fills the space between other rows and is not moved to a depth. Change its length, or move the rows around it.');
        if (md < w.s.top_ft - EPS) return _fail('OUT_ABOVE', 'That depth (' + _d(o, md) + ') is above the top of ' + w.s.name + ' (' + _d(o, w.s.top_ft) + ').');
        var notes = [], sel = [row.id], before = _tops(w.s), bot0 = _bottom(w.s), pn = [];
        _free(w.s, i, true); _tidyW(w.W, w.s, notes, sel, o);
        var r = _place(w.W, w.s, row, md, o.mode === 'push' ? 'push' : 'fit', pn, o); if (r.err) return r.err;
        pn.forEach(function (n) { if (n.code !== 'PUSHED') notes.push(n); });          // the moves are told once, for the whole operation
        _tidyW(w.W, w.s, notes, sel, o);
        _movedNote(w.s, before, notes, o, [row.id], bot0);
        return _ok(w.W, sel, notes);
    }
    function _ids(ids) { return (Array.isArray(ids) ? ids : [ids]).filter(function (x, i, a) { return typeof x === 'string' && a.indexOf(x) === i; }); }
    function moveBy(M, sid, ids, n, o) {
        var w = _open(M, sid); if (w.err) return w.err;
        var list = _ids(ids), rows = w.s.rows, notes = [], k, i;
        if (!list.length) return _noRow('');
        for (k = 0; k < list.length; k++) if (_rowIndex(w.s, list[k]) === -1) return _noRow(list[k]);
        if (!(_fin(n) && Math.floor(n) === n)) return _fail('BAD_ORDER', 'Rows move by a whole number of places.');
        var steps = Math.abs(n), down = n > 0, pick = {}, before = _tops(w.s);
        list.forEach(function (id) { pick[id] = 1; });
        for (k = 0; k < steps; k++) {                                        // one place at a time; a row at the end of the string stays
            if (down) { for (i = rows.length - 2; i >= 0; i--) if (pick[rows[i].id] && !pick[rows[i + 1].id]) { var a = rows[i]; rows[i] = rows[i + 1]; rows[i + 1] = a; } }
            else for (i = 1; i < rows.length; i++) if (pick[rows[i].id] && !pick[rows[i - 1].id]) { var b = rows[i]; rows[i] = rows[i - 1]; rows[i - 1] = b; }
        }
        var sel = list.slice(); _tidyW(w.W, w.s, notes, sel, o);
        _movedNote(w.s, before, notes, o, list, null);
        return _ok(w.W, sel, notes);
    }
    function deleteRows(M, sid, ids, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var list = _ids(ids), notes = [], k, before = _tops(w.s);
        if (!list.length) return _noRow('');
        for (k = 0; k < list.length; k++) if (_rowIndex(w.s, list[k]) === -1) return _noRow(list[k]);
        list.forEach(function (id) { _free(w.s, _rowIndex(w.s, id), o.keepDepths === true); });
        _tidyW(w.W, w.s, notes, null, o);
        _movedNote(w.s, before, notes, o, null, null);
        return _ok(w.W, [], notes);
    }
    function duplicate(M, sid, ids, o) {
        var w = _open(M, sid); if (w.err) return w.err;
        var list = _ids(ids), notes = [], k, last = -1, copies = [], before = _tops(w.s);
        if (!list.length) return _noRow('');
        for (k = 0; k < list.length; k++) if (_rowIndex(w.s, list[k]) === -1) return _noRow(list[k]);
        w.s.rows.forEach(function (r, i) {
            if (list.indexOf(r.id) === -1) return;
            var c = clone(r); c.id = _newId(w.W, 'r'); delete c.serial;      // a serial number is unique: the copy starts without one
            copies.push(c); last = i;
        });
        Array.prototype.splice.apply(w.s.rows, [last + 1, 0].concat(copies));
        var sel = copies.map(function (c) { return c.id; }); _tidyW(w.W, w.s, notes, sel, o);
        _movedNote(w.s, before, notes, o, null, null);
        return _ok(w.W, sel, notes);
    }
    function updateRow(M, sid, rowId, patch, o) {
        var w = _open(M, sid); if (w.err) return w.err;
        var i = _rowIndex(w.s, rowId); if (i === -1) return _noRow(rowId);
        if (!_isObj(patch)) return _fail('BAD_KIND', 'Nothing to change.');
        var r = w.s.rows[i], notes = [], bad = null, hasLen = _own(patch, 'len_ft') && patch.len_ft != null, before = _tops(w.s);
        if (_own(patch, 'kind') && !(typeof patch.kind === 'string' && KIND_RE.test(patch.kind))) return _fail('BAD_KIND', 'The item has no valid kind.');
        if (_own(patch, 'lens_ft') && _tooManyJoints(patch.lens_ft)) return _fail('TOO_BIG', 'A pipe run holds up to ' + MAX.joints + ' measured joints.');
        if (hasLen && !(_fin(patch.len_ft) && patch.len_ft >= 0)) bad = 'The length must be a number of 0 or more.';
        if (_own(patch, 'lens_ft') && patch.lens_ft != null && !(Array.isArray(patch.lens_ft) && !patch.lens_ft.length) && !_cleanLens(patch.lens_ft)) bad = 'Every measured joint needs a length above 0.';
        if (_own(patch, 'count') && patch.count != null && patch.count !== '' && !(_fin(patch.count) && patch.count >= 1 && Math.floor(patch.count) === patch.count)) bad = 'The number of joints must be a whole number of 1 or more.';
        ROW_NUM.forEach(function (k) { if (_own(patch, k) && patch[k] != null && patch[k] !== '' && _pos(patch[k]) === null) bad = 'Field ' + k + ' must be a number above 0.'; });
        if (!bad && hasLen && r.lens_ft && !_own(patch, 'lens_ft')) {
            var sum = 0; r.lens_ft.forEach(function (x) { sum += x; });
            if (Math.abs(sum - patch.len_ft) > EPS) bad = 'This pipe run has measured joints: change the joints, or clear them first.';
        }
        if (bad) return _fail('BAD_LEN', bad);
        Object.keys(patch).forEach(function (k) {
            if (k === 'id') return;
            var v = patch[k];
            if (v === null || v === undefined || v === '' || (k === 'lenNom' && v !== true) || (Array.isArray(v) && !v.length)) { if (k !== 'kind' && k !== 'name' && k !== 'len_ft') delete r[k]; return; }
            r[k] = v;
        });
        if (_own(patch, 'name') && !_text(patch.name, 80)) r.name = _kindName(r.kind);
        if (hasLen && !_own(patch, 'lenNom')) delete r.lenNom;                // a real length was entered
        if (!r.lens_ft && _isPipeRow(r)) {
            if (!hasLen && _own(patch, 'count') && _fin(r.count) && _fin(r.jt_ft)) r.len_ft = r.count * r.jt_ft;   // "82 joints": the length follows
        }
        var sel = [r.id]; _tidyW(w.W, w.s, notes, sel, o);
        _movedNote(w.s, before, notes, o, [rowId], null);                   // a new length moves the rows below: said so (WSB-M3)
        return _ok(w.W, sel, notes);
    }
    function setBottom(M, sid, md, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var s = w.s, rows = s.rows, notes = [], before = _tops(s);
        if (!_depthOk(md) || md < s.top_ft - EPS) return _fail('BAD_DEPTH', 'The bottom of ' + s.name + ' cannot be above its top (' + _d(o, s.top_ft) + ').');
        var bot = _bottom(s), delta = md - bot, p = -1, i;
        for (i = rows.length - 1; i >= 0; i--) if (_isPipeRow(rows[i])) { p = i; break; }
        if (Math.abs(delta) <= EPS) return _ok(w.W, p >= 0 ? [rows[p].id] : [], notes);
        var sel = [];
        if (delta > 0) {                                                     // lengthen the last pipe run, or add one after it (D-g)
            if (p >= 0 && _stretch(rows[p])) { rows[p].len_ft += delta; sel = [rows[p].id]; }
            else {
                if (!_usablePipe(s)) return _fail('NO_PIPE', s.name + ' has no pipe set to extend it with. Set the string\u2019s pipe first.');
                var run = _pipeRun(w.W, s, delta);
                rows.splice(p >= 0 ? p + 1 : rows.length, 0, run); sel = [run.id];
            }
        } else {                                                             // trim upward from the last pipe run; a row that is not pipe in the way is never cut
            var need = -delta, cut = [], takes = [];
            for (i = p >= 0 ? p : rows.length - 1; i >= 0 && need > EPS; i--) {
                var r = rows[i];
                if (_isPipeRow(r) && i <= p) { var take = Math.min(r.len_ft, need); takes.push([r, take]); need -= take; }
                else { cut.unshift(r); need -= r.len_ft; }
            }
            if (cut.length) {
                return _fail('WOULD_CUT', 'Moving the bottom of ' + s.name + ' to ' + _d(o, md) + ' would cut through ' + cut.slice(0, 4).map(function (r) { return r.name; }).join(', ') +
                             (cut.length > 4 ? ' and ' + (cut.length - 4) + ' more' : '') + '. Move or delete ' + (cut.length === 1 ? 'it' : 'them') + ' first.', { rows: cut.map(function (r) { return r.id; }) });
            }
            takes.forEach(function (t) {
                var r = t[0], take = t[1];
                if (!r.lens_ft) { r.len_ft -= take; if (r.len_ft > EPS) sel = [r.id]; return; }
                // measured joints: the new end is the joint boundary nearest to the wanted length (a tie goes to the upper one)
                var want = r.len_ft - take, acc = 0, bestK = 0, bestD = want, k;
                for (k = 1; k <= r.lens_ft.length; k++) { acc += r.lens_ft[k - 1]; if (Math.abs(acc - want) < bestD - 1e-9) { bestD = Math.abs(acc - want); bestK = k; } }
                r.lens_ft = r.lens_ft.slice(0, bestK);
                var kept = 0; r.lens_ft.forEach(function (x) { kept += x; });
                if (!r.lens_ft.length) { delete r.lens_ft; r.len_ft = 0; } else { r.len_ft = kept; sel = [r.id]; }
                if (Math.abs(kept - want) > EPS) _note(notes, 'SNAPPED', 'This pipe run has measured joints: it now ends at a joint end and the string bottom is at ' + _d(o, md + (kept - want)) + '.');
            });
        }
        _tidyW(w.W, s, notes, sel, o);
        _movedNote(s, before, notes, o, null, null);                         // the rows below the last run move with the bottom: said so (WSB-B2, D-g)
        return _ok(w.W, sel, notes);
    }
    function addJoints(M, sid, refId, where, n, spec, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var s = w.s, i = refId == null ? (where === 'above' ? 0 : s.rows.length - 1) : _rowIndex(s, refId), notes = [], before = _tops(s);
        if (refId != null && i === -1) return _noRow(refId);
        spec = _isObj(spec) ? spec : {};
        var kind = (typeof spec.kind === 'string' && spec.kind) ? spec.kind : (s.pipe ? s.pipe.kind : '');
        if (!_isPipeKind(kind)) return _fail('NO_PIPE', s.name + ' has no pipe set. Set the string\u2019s pipe first, or say which pipe to add.');
        if (!spec.lens_ft && !(_fin(n) && n >= 1 && Math.floor(n) === n)) return _fail('BAD_LEN', 'The number of joints must be a whole number of 1 or more.');
        var item = Object.assign({}, spec, { kind: kind });
        if (!spec.lens_ft) { item.count = n; delete item.len_ft; }
        var mk = _makeRow(w.W, s, item, notes, o); if (mk.err) return mk.err;
        s.rows.splice(where === 'above' ? Math.max(i, 0) : i + 1, 0, mk.row);
        var sel = [mk.row.id]; _tidyW(w.W, s, notes, sel, o);
        _movedNote(s, before, notes, o, null, null);
        return _ok(w.W, sel, notes);
    }
    function group(M, sid, ids, tag) {
        var w = _open(M, sid); if (w.err) return w.err;
        var list = _ids(ids), k;
        if (!list.length) return _noRow('');
        for (k = 0; k < list.length; k++) if (_rowIndex(w.s, list[k]) === -1) return _noRow(list[k]);
        var t = _text(tag, 40) || _newId(w.W, 'g');
        w.s.rows.forEach(function (r) { if (list.indexOf(r.id) !== -1) r.grp = t; });
        var notes = [], sel = list.slice(); _tidyW(w.W, w.s, notes, sel);
        return _ok(w.W, sel, notes);
    }
    function ungroup(M, sid, tag) {
        var w = _open(M, sid); if (w.err) return w.err;
        var sel = [], notes = [];
        w.s.rows.forEach(function (r) { if (r.grp && r.grp === tag) { delete r.grp; sel.push(r.id); } });
        if (!sel.length) return _noRow(tag);
        _tidyW(w.W, w.s, notes, sel);
        return _ok(w.W, sel, notes);
    }
    function insertAssembly(M, sid, i, rows, tag, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var n = w.s.rows.length, notes = [], made = [], k, before = _tops(w.s);
        if (!(_fin(i) && Math.floor(i) === i && i >= 0 && i <= n)) return _fail('BAD_ORDER', 'An assembly can be inserted at position 1 to ' + (n + 1) + ' of this string.');
        if (!Array.isArray(rows) || !rows.length) return _fail('BAD_KIND', 'The assembly has no rows.');
        var t = _text(tag, 40) || _newId(w.W, 'g');
        for (k = 0; k < rows.length; k++) { var mk = _makeRow(w.W, w.s, rows[k], notes, o); if (mk.err) return mk.err; mk.row.grp = t; made.push(mk.row); }
        Array.prototype.splice.apply(w.s.rows, [i, 0].concat(made));
        var sel = made.map(function (r) { return r.id; }); _tidyW(w.W, w.s, notes, sel, o);
        _movedNote(w.s, before, notes, o, null, null);
        return _ok(w.W, sel, notes.filter(function (x, j, a) { return x.code !== 'NOMINAL_LEN' || a.map(function (y) { return y.code; }).indexOf('NOMINAL_LEN') === j; }));
    }

    // strings
    function _model(M) { return (_isObj(M) && Array.isArray(M.strings)) ? clone(M) : null; }
    function _noModel() { return _fail('BAD_KIND', 'There is no schematic to change.'); }
    function _stringPatch(s, p, role, o) {      // shared by addString / updateString; returns an error result or null
        if (_own(p, 'kind') && p.kind != null) { if (!_in(KINDS[role], p.kind)) return _fail('BAD_KIND', 'A ' + role + ' string is one of: ' + KINDS[role].join(', ') + '.'); s.kind = p.kind; }
        if (_own(p, 'name')) s.name = _text(p.name, 80);
        if (_own(p, 'top_ft') && p.top_ft != null) { if (!_depthOk(p.top_ft)) return _badDepth(); s.top_ft = p.top_ft; }
        if (_own(p, 'pipe')) {
            if (p.pipe != null && !_isObj(p.pipe)) return _fail('BAD_KIND', 'The pipe must be a pipe description.');
            var bad = false;
            if (_isObj(p.pipe)) PIPE_NUM.forEach(function (k) { if (p.pipe[k] != null && p.pipe[k] !== '' && _pos(p.pipe[k]) === null) bad = true; });
            if (bad) return _fail('BAD_LEN', 'Pipe sizes, weight and joint length must be numbers above 0.');
            s.pipe = _cleanPipe(Object.assign({}, s.pipe || {}, p.pipe || {}));
        }
        if (role === 'casing') {
            if (_own(p, 'hole_in')) { if (p.hole_in != null && p.hole_in !== '' && _pos(p.hole_in) === null) return _fail('BAD_LEN', 'The hole size must be a number above 0.'); s.hole_in = _pos(p.hole_in); }
            if (_own(p, 'toc_ft')) { if (p.toc_ft != null && p.toc_ft !== '' && _nonNeg(p.toc_ft) === null) return _badDepth(); s.toc_ft = _nonNeg(p.toc_ft); }
        }
        return null;
    }
    function addString(M, spec, o) {
        var W = _model(M); if (!W) return _noModel();
        if (!_isObj(spec) || !_own(KINDS, spec.role)) return _fail('BAD_KIND', 'A string is either casing or tubing.');
        if (W.strings.length >= MAX.strings) return _fail('TOO_BIG', 'A schematic holds up to ' + MAX.strings + ' strings.');
        var s = { id: _newId(W, 's'), role: spec.role, kind: spec.role === 'casing' ? 'production' : 'tubing', name: '', top_ft: 0, pipe: _cleanPipe(null), hole_in: null, toc_ft: null, rows: [] };
        var err = _stringPatch(s, spec, spec.role, o); if (err) return err;
        if (!s.name) s.name = STRING_NAME[s.kind];
        W.strings.push(s);
        var notes = [];
        if (spec.bot_ft != null) {
            if (!(_fin(spec.bot_ft) && spec.bot_ft > s.top_ft + EPS)) return _fail('BAD_ORDER', 'The bottom of a string must be below its top.');
            if (!_usablePipe(s)) return _fail('NO_PIPE', 'Say which pipe ' + s.name + ' is made of to give it a bottom.');
            s.rows.push(_pipeRun(W, s, spec.bot_ft - s.top_ft)); _tidy(s, notes, null, o);
        }
        return _ok(W, [s.id], notes);
    }
    function updateString(M, sid, patch, o) {
        var w = _open(M, sid); if (w.err) return w.err;
        if (!_isObj(patch)) return _fail('BAD_KIND', 'Nothing to change.');
        if (_own(patch, 'role') && patch.role !== w.s.role) return _fail('BAD_KIND', 'A string keeps its role; add a new string instead.');
        var err = _stringPatch(w.s, patch, w.s.role, o); if (err) return err;
        if (!w.s.name) w.s.name = STRING_NAME[w.s.kind];
        return _ok(w.W, [sid], []);
    }
    function removeString(M, sid) {
        var w = _open(M, sid); if (w.err) return w.err;
        w.W.strings = w.W.strings.filter(function (s) { return s.id !== sid; });
        return _ok(w.W, [], []);                                             // its lines go with it, named in a LINE_REMOVED note (_ok)
    }
    function setOpenHole(M, oh) {
        var W = _model(M); if (!W) return _noModel();
        if (oh == null) { W.openHole = null; return _ok(W, [], []); }
        if (!_isObj(oh) || !(_fin(oh.td_ft) && oh.td_ft > 0)) return _fail('BAD_DEPTH', 'The open hole needs a total depth above 0.');
        if (oh.dia_in != null && oh.dia_in !== '' && _pos(oh.dia_in) === null) return _fail('BAD_LEN', 'The hole size must be a number above 0.');
        W.openHole = { dia_in: _pos(oh.dia_in), td_ft: oh.td_ft };
        return _ok(W, [], []);
    }

    // depth-keyed lists: perforations, plugs, formations, marks
    function _overlap(a, b) { return a.top_ft < b.bot_ft - EPS && b.top_ft < a.bot_ft - EPS; }
    var LISTS = {
        perfs: { p: 'p', what: 'perforation interval',
            check: function (x, W, self) {
                if (!(_depthOk(x.top_ft) && _fin(x.bot_ft))) return _badDepth();
                if (!(x.bot_ft > x.top_ft + EPS)) return _fail('BAD_ORDER', 'The bottom of a perforation interval must be below its top.');
                if (x.status != null && !_in(PERF_STATUS, x.status)) return _fail('BAD_KIND', 'A perforation interval is open, squeezed or planned.');
                var st = x.status || 'open', hit = W.perfs.filter(function (q) { return q !== self && q.status === st && _overlap(q, x); });
                return hit.length ? _fail('OVERLAP', 'This interval overlaps another ' + st + ' perforation interval.') : null;
            },
            make: function (x) { return { id: null, top_ft: x.top_ft, bot_ft: x.bot_ft, spf: _nonNeg(x.spf), phase: _nonNeg(x.phase), status: x.status || 'open', name: _text(x.name, 80) }; } },
        plugs: { p: 'k', what: 'plug',
            check: function (x) {
                if (!_in(PLUG_KINDS, x.kind)) return _fail('BAD_KIND', 'A plug is one of: ' + PLUG_KINDS.join(', ') + '.');
                if (!_depthOk(x.top_ft)) return _badDepth();
                if (x.bot_ft != null && !(_fin(x.bot_ft) && x.bot_ft > x.top_ft + EPS)) return _fail('BAD_ORDER', 'The bottom of a plug must be below its top.');
                return null;
            },
            make: function (x) { return { id: null, kind: x.kind, top_ft: x.top_ft, bot_ft: _fin(x.bot_ft) ? x.bot_ft : null, name: _text(x.name, 80), note: _text(x.note, 300) }; } },
        forms: { p: 'f', what: 'formation',
            check: function (x, W, self) {
                if (!_depthOk(x.top_ft)) return _badDepth();
                if (x.bot_ft != null && !(_fin(x.bot_ft) && x.bot_ft > x.top_ft + EPS)) return _fail('BAD_ORDER', 'The bottom of a formation must be below its top.');
                var hit = W.forms.filter(function (q) { return q !== self && Math.abs(q.top_ft - x.top_ft) <= EPS; });
                return hit.length ? _fail('OVERLAP', 'Another formation already starts at that depth.') : null;
            },
            make: function (x) { return { id: null, name: _text(x.name, 80) || 'Formation', top_ft: x.top_ft, bot_ft: _fin(x.bot_ft) ? x.bot_ft : null, rock: _text(x.rock, 24) }; } },
        marks: { p: 'm', what: 'mark',
            check: function (x) { return _depthOk(x.md_ft) ? null : _badDepth(); },
            make: function (x) { return { id: null, name: _text(x.name, 80) || 'Mark', md_ft: x.md_ft }; } }
    };
    function _listAdd(key) {
        return function (M, spec) {
            var W = _model(M), T = LISTS[key]; if (!W) return _noModel();
            if (!_isObj(spec)) return _fail('BAD_KIND', 'Nothing to add.');
            if (W[key].length >= MAX.items) return _fail('TOO_BIG', 'The list is full.');
            var err = T.check(spec, W, null); if (err) return err;
            var x = T.make(spec); x.id = _newId(W, T.p); W[key].push(x);
            return _ok(W, [x.id], []);
        };
    }
    function _listUpdate(key) {
        return function (M, id, patch) {
            var W = _model(M), T = LISTS[key]; if (!W) return _noModel();
            var cur = W[key].filter(function (q) { return q.id === id; })[0];
            if (!cur) return _fail('NO_ROW', 'There is no ' + T.what + ' "' + _text(id, 20) + '".');
            if (!_isObj(patch)) return _fail('BAD_KIND', 'Nothing to change.');
            var spec = Object.assign({}, cur, patch), err = T.check(spec, W, cur); if (err) return err;
            var x = T.make(spec); x.id = cur.id; W[key][W[key].indexOf(cur)] = x;
            return _ok(W, [x.id], []);
        };
    }
    function _listRemove(key) {
        return function (M, id) {
            var W = _model(M), T = LISTS[key]; if (!W) return _noModel();
            var n = W[key].length;
            W[key] = W[key].filter(function (q) { return q.id !== id; });
            return W[key].length === n ? _fail('NO_ROW', 'There is no ' + T.what + ' "' + _text(id, 20) + '".') : _ok(W, [], []);
        };
    }
    // lines
    function _lineCheck(W, x) {
        if (!_in(LINE_KINDS, x.kind)) return _fail('BAD_KIND', 'A line is one of: ' + LINE_KINDS.join(', ') + '.');
        var s = _S(W, x.sid); if (!s) return _noString(x.sid);
        if (_rowIndex(s, x.toRow) === -1) return _noRow(x.toRow);
        if (x.side != null && !_in(LINE_SIDE, x.side)) return _fail('BAD_KIND', 'A line runs on side L or R.');
        if (x.clamp != null && !_in(LINE_CLAMP, x.clamp)) return _fail('BAD_KIND', 'Clamps are: ' + LINE_CLAMP.join(', ') + '.');
        if (x.ch != null && !(_fin(x.ch) && x.ch >= 1 && Math.floor(x.ch) === x.ch)) return _fail('BAD_LEN', 'The channel is a whole number of 1 or more.');
        return null;
    }
    function _lineMake(x) { return { id: null, kind: x.kind, name: _text(x.name, 80), sid: x.sid, toRow: x.toRow, side: x.side || 'L', clamp: x.clamp || 'cross', ch: x.ch || 1 }; }
    function addLine(M, spec) {
        var W = _model(M); if (!W) return _noModel();
        if (!_isObj(spec)) return _fail('BAD_KIND', 'Nothing to add.');
        if (W.lines.length >= MAX.items) return _fail('TOO_BIG', 'A schematic holds up to ' + MAX.items + ' lines.');
        var err = _lineCheck(W, spec); if (err) return err;
        var x = _lineMake(spec); x.id = _newId(W, 'l'); W.lines.push(x);
        return _ok(W, [x.id], []);
    }
    function updateLine(M, id, patch) {
        var W = _model(M); if (!W) return _noModel();
        var cur = W.lines.filter(function (q) { return q.id === id; })[0];
        if (!cur) return _fail('NO_ROW', 'There is no line "' + _text(id, 20) + '".');
        if (!_isObj(patch)) return _fail('BAD_KIND', 'Nothing to change.');
        var spec = Object.assign({}, cur, patch), err = _lineCheck(W, spec); if (err) return err;
        var x = _lineMake(spec); x.id = cur.id; W.lines[W.lines.indexOf(cur)] = x;
        return _ok(W, [x.id], []);
    }
    function removeLine(M, id) {
        var W = _model(M); if (!W) return _noModel();
        var n = W.lines.length;
        W.lines = W.lines.filter(function (q) { return q.id !== id; });
        return W.lines.length === n ? _fail('NO_ROW', 'There is no line "' + _text(id, 20) + '".') : _ok(W, [], []);
    }
    // the four settings blocks: a patch that normalize would have to repair is refused
    function _setBlock(key, clean) {
        return function (M, patch) {
            var W = _model(M); if (!W) return _noModel();
            if (!_isObj(patch)) return _fail('BAD_KIND', 'Nothing to change.');
            var bad = null, next = Object.assign({}, W[key], patch);
            if (key === 'sheet' && _isObj(patch.parts)) next.parts = Object.assign({}, W.sheet.parts, patch.parts);
            var c = clean(next, function (code, text) { if (!bad) bad = _fail(code, text); });
            if (bad) return bad;
            W[key] = c;
            return _ok(W, [], []);
        };
    }

    // layouts and templates (catalogue data, applied through the same operations)
    function applyLayout(M, key, o) {
        o = o || {};
        var W = _model(M), L = _lib(); if (!W) return _noModel();
        var lay = (L && L.LAYOUTS && typeof key === 'string' && _own(L.LAYOUTS, key)) ? L.LAYOUTS[key] : null;
        if (!lay) return _fail('BAD_KIND', 'There is no casing layout "' + _text(key, 30) + '".');
        var gone = {}, sel = [], notes = [], err = null;
        W.strings.forEach(function (s) { if (s.role === 'casing') gone[s.id] = 1; });
        W.strings = W.strings.filter(function (s) { return !gone[s.id]; });     // lines on the old casing strings go, named in a note (_ok)
        lay.strings.forEach(function (c) {
            if (err) return;
            var p = L.pipeSpec(c.od_in, c.wt_ppf, c.type);
            if (!p || p.id_in === null) { err = _fail('NO_PIPE', 'The pipe table is not available, so the layout cannot be sized.'); return; }
            var s = { id: _newId(W, 's'), role: 'casing', kind: c.kind, name: c.name, top_ft: c.top_ft || 0,
                      pipe: _cleanPipe({ kind: c.type, od_in: p.od_in, id_in: p.id_in, wt_ppf: p.wt_ppf, grade: c.grade, conn: '', jt_ft: c.jt_ft }),
                      hole_in: _pos(c.hole_in), toc_ft: _nonNeg(c.toc_ft), rows: [] };
            s.rows.push(_pipeRun(W, s, c.shoe_ft - s.top_ft)); _tidy(s, notes, null, o);
            W.strings.push(s); sel.push(s.id);
        });
        if (err) return err;
        if (lay.openHole && _fin(lay.openHole.td_ft)) W.openHole = { dia_in: _pos(lay.openHole.dia_in), td_ft: lay.openHole.td_ft };
        return _ok(W, sel, notes);
    }
    function applyTemplate(M, sid, key, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var L = _lib(), tpl = (L && L.TEMPLATES && typeof key === 'string' && _own(L.TEMPLATES, key)) ? L.TEMPLATES[key] : null, s = w.s;
        if (!tpl) return _fail('BAD_KIND', 'There is no string template "' + _text(key, 30) + '".');
        if (tpl.role && tpl.role !== s.role) return _fail('BAD_KIND', 'This template is for a ' + tpl.role + ' string.');
        if (!_usablePipe(s)) return _fail('NO_PIPE', s.name + ' has no pipe set. Set the string\u2019s pipe first.');
        var bot = _fin(o.bottom_ft) ? o.bottom_ft : _bottom(s);
        if (!(bot > s.top_ft + EPS)) return _fail('BAD_DEPTH', 'Give the depth of the string bottom, below its top.');
        var notes = [], sel = [], err = null;
        s.rows = [_pipeRun(w.W, s, bot - s.top_ft)];
        tpl.items.forEach(function (it) {
            if (err) return;
            var mk = _makeRow(w.W, s, { kind: it.key }, notes, o); if (mk.err) { err = mk.err; return; }
            var md = it.from === 'bottom' ? bot - it.at_ft - mk.row.len_ft : s.top_ft + it.at_ft;
            if (md < s.top_ft - EPS || md + mk.row.len_ft > bot + EPS) return;      // the string is too short for this item: left out
            var r = _place(w.W, s, mk.row, Math.max(md, s.top_ft), 'fit', notes, o); if (r.err) { err = r.err; return; }
            sel.push(mk.row.id);
        });
        if (err) return err;
        _tidyW(w.W, s, notes, sel, o);
        var seen = false;
        return _ok(w.W, sel, notes.filter(function (x) { if (x.code !== 'NOMINAL_LEN') return x.code !== 'SPLIT'; if (seen) return false; seen = true; return true; }));
    }

    // ── store (plan D3, D4): one well-scoped key, one writer; reading never writes ─────────────────────────
    function _ls() {
        try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; } catch (e) { /* no storage */ }
        try { return G.localStorage || null; } catch (e2) { return null; }
    }
    function _raw() { var st = _ls(); if (!st || typeof st.getItem !== 'function') return null; try { return st.getItem(KEY); } catch (e) { return null; } }
    function _parse(txt) { if (typeof txt !== 'string' || txt === '') return null; try { var x = JSON.parse(txt); return _isObj(x) ? x : null; } catch (e) { return null; } }
    function _emit(reason) {
        try {
            if (typeof document === 'undefined' || !document || typeof document.dispatchEvent !== 'function') return;
            var ev = null, detail = { reason: _text(reason, 40) };
            if (typeof CustomEvent === 'function') ev = new CustomEvent(EVENT, { detail: detail });
            else if (typeof document.createEvent === 'function') { ev = document.createEvent('CustomEvent'); ev.initCustomEvent(EVENT, false, false, detail); }
            if (ev) document.dispatchEvent(ev);
        } catch (e) { /* no document (the smoke stub) */ }
    }
    function _cut(n) { for (var i = 0; i < n.fixes.length; i++) if (n.fixes[i].code === 'TOO_BIG') return n.fixes[i]; return null; }
    // a record that normalize would have to cut (a list above its limit) is not handed out: the page shows it as unreadable and the
    // stored text stays as it is (review B1, D-m)
    function read() {
        var x = _parse(_raw());
        if (!(x && x.v === 1 && Array.isArray(x.strings))) return null;
        var n = normalize(x);
        return _cut(n) ? null : n.M;
    }
    // write(M, {reason}) stores the normal form of M; write(null, {reason}) removes the record; write(null, {reason, raw:<text>}) puts back,
    // exactly, a text this key held before (the page's Undo after a record it could not read was replaced; review m9)
    function write(M, o) {
        o = o || {};
        var cur = _parse(_raw());
        if (cur && _fin(cur.v) && cur.v > 1) return _fail('LOCKED', 'This schematic was saved by a newer version of the app and is not overwritten here.');
        var ok = false, txt, bytes;
        if (M === null && typeof o.raw === 'string' && o.raw !== '') {
            if (o.raw.length > CAP_BYTES) return _fail('TOO_BIG', 'The earlier record is larger than the limit of ' + (CAP_BYTES / 1000) + ' kB: nothing was saved.');
            try { ok = typeof G.WTS_lsSet === 'function' && G.WTS_lsSet(KEY, o.raw) !== false; } catch (e0) { ok = false; }
            if (!ok) return _fail('STORAGE', 'The schematic could not be saved on this device (storage is full or not available).');
            _emit(o.reason);
            return { ok: true, bytes: o.raw.length };
        }
        if (M === null) {
            try { ok = typeof G.WTS_lsRemove === 'function' && G.WTS_lsRemove(KEY) !== false; } catch (e) { ok = false; }
            if (!ok) return _fail('STORAGE', 'The schematic could not be removed on this device.');
            _emit(o.reason);
            return { ok: true, bytes: 0 };
        }
        if (!_isObj(M) || M.v !== 1 || !Array.isArray(M.strings)) return _fail('BAD_KIND', 'This is not a schematic model: nothing was saved.');
        var n = normalize(M), big = _cut(n);
        if (big) return _fail('TOO_BIG', big.text + ' Nothing was saved.');
        txt = JSON.stringify(n.M); bytes = txt.length;
        if (bytes > CAP_BYTES) return _fail('TOO_BIG', 'The schematic is ' + Math.round(bytes / 1000) + ' kB and the limit is ' + (CAP_BYTES / 1000) + ' kB: nothing was saved. Remove kept revisions or rows.');
        try { ok = typeof G.WTS_lsSet === 'function' && G.WTS_lsSet(KEY, txt) !== false; } catch (e2) { ok = false; }
        if (!ok) return _fail('STORAGE', 'The schematic could not be saved on this device (storage is full or not available).');
        _emit(o.reason);
        return { ok: true, bytes: bytes };
    }

    // ── namespace (merged; the wave-1 file 49-calc-schem-checks.js loads before this one and extends the same object) ──
    var S = G.WTS_schem = G.WTS_schem || {};
    S.VERSION = VERSION; S.CAP_BYTES = CAP_BYTES; S.EPS = EPS;
    S.FEATURES = S.FEATURES || {};
    ['sheet', 'shop', 'pictures', 'qr', 'wpSend', 'fullscreen'].forEach(function (k) { if (typeof S.FEATURES[k] !== 'boolean') S.FEATURES[k] = false; });
    S.blank = blank; S.normalize = normalize; S.validate = validate; S.clone = clone; S.find = find;
    S.depths = depths; S.at = at; S.casingAt = casingAt; S.tally = tally;
    if (typeof S.stats !== 'function') S.stats = stats;                      // wave 1 replaces it with the full statistics
    var op = S.op = S.op || {};
    op.placeAt = placeAt; op.insertRow = insertRow; op.appendRow = appendRow; op.moveTo = moveTo; op.moveBy = moveBy; op.deleteRows = deleteRows;
    op.duplicate = duplicate; op.updateRow = updateRow; op.setBottom = setBottom; op.addJoints = addJoints; op.group = group; op.ungroup = ungroup;
    op.addString = addString; op.updateString = updateString; op.removeString = removeString; op.setOpenHole = setOpenHole;
    op.addPerf = _listAdd('perfs'); op.updatePerf = _listUpdate('perfs'); op.removePerf = _listRemove('perfs');
    op.addPlug = _listAdd('plugs'); op.updatePlug = _listUpdate('plugs'); op.removePlug = _listRemove('plugs');
    op.addForm = _listAdd('forms'); op.updateForm = _listUpdate('forms'); op.removeForm = _listRemove('forms');
    op.addMark = _listAdd('marks'); op.updateMark = _listUpdate('marks'); op.removeMark = _listRemove('marks');
    op.addLine = addLine; op.updateLine = updateLine; op.removeLine = removeLine;
    op.setRef = _setBlock('ref', _cleanRef); op.setDoc = _setBlock('doc', _cleanDoc); op.setView = _setBlock('view', _cleanView); op.setSheet = _setBlock('sheet', _cleanSheet);
    op.applyLayout = applyLayout; op.applyTemplate = applyTemplate; op.insertAssembly = insertAssembly;
    var store = S.store = S.store || {};
    store.KEY = KEY; store.read = read; store.write = write;
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var S = G.WTS_schem, fails = [];
    function eq(a, b, what) { if (a !== b) fails.push(what + ': ' + a + ' vs ' + b); }
    var M = S.blank(), r = S.op.addString(M, { role: 'tubing', pipe: { kind: 'tubing', jt_ft: 30 }, bot_ft: 1000 });
    eq(r.ok, true, 'addString'); eq(M.strings.length, 0, 'the input is not changed');
    var sid = r.sel[0], p = S.op.placeAt(r.M, sid, { kind: 'packer', len_ft: 10 }, 400);
    eq(p.ok, true, 'placeAt');
    eq(p.M.strings[0].rows.map(function (x) { return x.len_ft; }).join(' '), '400 10 590', 'rule 3, fit');
    eq(S.depths(p.M).stringBot, 1000, 'the bottom stays');
    eq(S.op.placeAt(r.M, 's99', { kind: 'packer', len_ft: 10 }, 400).error.code, 'NO_STRING', 'unknown string');
    eq(S.normalize(p.M).fixes.length, 0, 'an op result is normal');
    eq(S.store.read(), null, 'nothing stored');
    if (fails.length && typeof console !== 'undefined') console.error('[schem-model self-test] FAILED:\n  ' + fails.join('\n  '));
})();
