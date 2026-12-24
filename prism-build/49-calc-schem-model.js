// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: model engine (schem-model)
// docs/WELL-SCHEMATIC-PLAN.md sections 4.1 to 4.3 (release 6.0, Wave 0; Wave 1 lane L1: sections 14 and 17.2). Frozen contract:
// tests/_schem-shapes.js (key L1 for the wave-1 additions).
//
// PURPOSE
//   The one model of a well schematic and every operation on it: strings of rows (a row has a length, never a depth),
//   open hole, perforations, plugs, formations, marks, lines. Pure: no DOM, no timers; storage only inside `.store`.
//   A data module: no page in window.WTS_calcRegistry. Field units with full-precision doubles (ft, in, lb/ft, psi).
//   Other namespaces (WTS_schem_lib for "is this kind a pipe run" and placeholder lengths, WTS_schem_fmt for the numbers in
//   message text) are read at call time; the engine also runs without them.
//
// PUBLIC API (window.WTS_schem — merged onto the namespace, never replaced: 49-calc-schem-checks.js extends the same object)
//   VERSION '1.0.0'   CAP_BYTES 400000   EPS 1e-6   FEATURES {sheet, shop, pictures, qr, wpSend, fullscreen, velocityTemplate} (plan D12)
//   blank(o) → M                     o = {ref, doc, view, sheet} patches
//   normalize(M) → {M, fixes:[{code, text}]}    a NEW cleaned model; idempotent; never throws
//   validate(M) → {ok, errors:[{code, text}], warnings:[{code, text}]}   = what normalize would have to repair
//   clone(M)                         find(M, id) → {type, sid, i, obj} | null
//   depths(M, ctx) → {byString:{<sid>:{top, bot, rows:[{id, i, top, bot, len, tvdTop, tvdBot}]}}, td, deepestShoe, stringBot, order}
//   at(M, sid, md) → {i, id, top, bot, pipe, edge:'top'|'bot'|null} | null
//   casingAt(M, md) → {sid, od_in, id_in, drift_in|null} | {open:true, dia_in} | null
//   tally(M, sid, {joints}) → [{n, id, kind, name, top, bot, len, od, id_in, cum, jointsText, grp, lenNom}]
//     joints:true → a pipe run joint by joint (j = 1 …): measured joints as measured, else n − 1 joints of the joint length and the last
//     one the remainder (rem:true when it is not a whole joint); without a joint length the run is shared out evenly
//   stats(M, ctx) → {td, stringBot, deepestShoe, tools, lines, checksOpen}     (the first six; checksOpen null until checks exist).
//     49-calc-schem-checks.js loads before this file and puts the full statistics of plan section 4.2 there first: that one stays.
//   codes(M) → {<rowId>: 'PKR1'}   the entry's abbr (else the initials of its name) + an ordinal per code within the string (D-u)
//   kindInfo(kind, role) → {kind, name, sym, cat, pipe, end, endItem, topItem, packer, dualPacker, seals, nipple, xover, pup, collar, shoe,
//     endOfLine, roles, len_ft, known}   what a row kind is (catalogue entry + the drawing's symbol info), for rule 2, the checks, the page
//   endAssembly(s) → how many rows at the end of a string stay last when rule 2 or setBottom adds pipe (its end items; a casing shoe track)
//   nest(M) → {<sid>: {host, how:'in' | 'size'}}   which inner string is drawn inside which one: S.in (the only field that counts for checks, volumes
//     and the hand-off), else the pipe sizes (the drawing only; plan section 19.4)
//   perfNames(M) → {<perfId>: 'P1'}  perforation names by depth (P1 the shallowest)
//   op.<name>(M, …, opts) → {ok:true, M:<new>, sel:[ids], notes:[{code, text, ids, by_ft}]} | {ok:false, error:{code, text}}
//     never mutates its input; the returned model is normalized; text is plain, under 300 characters, numbers through opts.fmt.
//     A result that would pass a list limit (2,000 rows a string, 40 strings, 500 items a list, 2,000 measured joints, 60 notes) is
//     refused with TOO_BIG, never truncated (D-m). Every row the operation moved without being asked is named (SLID / PUSHED, D-a), also
//     a run that moved and then took in the run below it (rule 8); a line whose end row is gone is removed and named in a LINE_REMOVED
//     note, a line on a run that merged follows it (D-l).
//     opts.mode 'fit' (Keep depths) | 'push' (tally); without it the model's own view.keep decides (true = fit; D-r).
//     placeAt(M, sid, item, md, {mode})   insertRow(M, sid, i, row, {mode})   appendRow(M, sid, row, {mode})
//     moveTo(M, sid, rowId, md)   moveBy(M, sid, ids, n)   deleteRows(M, sid, ids, {mode})   duplicate(M, sid, ids, {mode})
//     updateRow(M, sid, rowId, patch, {mode})   setBottom(M, sid, md)   setEnd(M, sid, md)   addJoints(M, sid, refId, 'below'|'above', n, spec, {mode})
//     group(M, sid, ids, tag)   ungroup(M, sid, tag)
//     addString(M, spec)   spec {role, kind, name, top_ft, pipe, hole_in, toc_ft, bot_ft | sections:[{to_ft, kind, od_in, id_in, wt_ppf,
//       grade, conn, jt_ft, name}]} — a second weight section is another run; another OD is a tapered string with a crossover row (NOMINAL_LEN)
//     updateString(M, sid, patch, {mode})   pipe re-specs the free runs of the old spec; top_ft moves the top (fit: the first free run takes
//       up the change); bot_ft = setBottom     removeString(M, sid, {inner:'keep' | 'remove'})   the perforations its casing held are named (PERF_LEFT);
//       a string inside it stays on its own (HOST_GONE) or goes with it
//     addInner(M, {in, name, kind, pipe, top_ft, bot_ft, hang, equip})   a string inside a tubing or work string (plan section 19); addString and
//       updateString take `in` too (updateString {in: null} = not inside another string). Refusals: NO_STRING BAD_KIND BAD_DEPTH OVERLAP
//       inject: {set_psi: <psi> | null} marks a job string inside another one as an injection string (release 6.1, plan section 20): addInner, addString
//       and updateString take it, null takes the mark off. Without `in`, on a casing or on another kind: BAD_KIND. A change that would lose the mark (kind,
//       in: null, a production template) is refused until the mark is taken off; removeString of its host says so in the HOST_GONE note. S.INJECT = 1
//     setOpenHole(M, oh)   addPerf / updatePerf / removePerf (no overlap within a status; touching allowed), addPlug / … (one PBTD),
//     addForm / updateForm / removeForm (a top inside an entered interval splits it; touching neighbours stay touching; a removed formation
//     gives its interval to the touching one above, else below), addMark / …, addLine / …
//       (a line takes od_in, id_in, set_psi: numbers above 0, id_in < od_in, written only when given; null or '' takes one off)
//     setRef(M, patch)   setDoc   setView   setSheet
//     setSurvey(M, {rows, source} | rows | null)   the well path (plan section 18): rows {md_ft, inc_deg, azi_deg | null} or [md, inc, azi],
//       MD rising, up to 2,000; a row that cannot be used is refused with its number (nothing is dropped or sorted without a word); a blank
//       azimuth stays blank (null): surveyRows says what is used for it. null, or no rows, removes the survey
//   surveyRows(rows) → {rows:[[md, inc, azi]], noAzi, anyAzi}   the one rule for a blank azimuth (ctxFromSurvey and the True view read it): an
//     inclined station takes the azimuth of the inclined station before it, else of the first one below it, else north; noAzi counts them
//     applyLayout(M, key, o)   applyTemplate(M, sid, key, {bottom_ft})   (a template behind a feature flag that is off is refused, BAD_KIND; catalogue data, or a function of it; a tubing string takes the template's work / production kind, KIND_SET)   insertAssembly(M, sid, i, rows, tag, {mode})
//     49-calc-schem-checks.js adds op.spaceOut and op.setSurface
//   store.KEY 'wts_schematic'   store.read() → M | null (never writes)   store.write(M, {reason}) → {ok, bytes} | {ok:false, error}
//     write(null) removes the record; write(null, {raw}) puts back exactly a text the key held before (Undo of a replaced record the app
//     could not read). read() answers null for a record it cannot read or would have to cut. One document event after a write:
//     wts:schematic-changed {reason}.
//
// PLACEMENT AND LENGTH EDITS (plan v2 section 4.3, section 17, D6) — placeAt is the only code that puts a row at a depth
//   Give and take (mode fit = Keep depths): rows added or lengthened by L take it from the nearest free pipe run (no measured joints)
//   at or below the change that is LONGER than L (TOOK); the rows between slide down (SLID); everything below that run and the
//   string bottom stay. No such run: the rows below move down (PUSHED). Rows removed or shortened by L give it to the free run
//   directly below the gap, else directly above it, else the nearest free run below (the rows between slide up, SLID), else the rows
//   below move up (PUSHED); never a run further above. Mode push: nothing is given or taken, the rows below move by L (PUSHED).
//   1 above the string top → OUT_ABOVE          2 below the bottom → the end items that end the string (catalogue end:'bot', else
//   guide / shoe / bull plug / mule shoe / a float shoe on casing; plan section 17.2 (9)) stay last — on a casing string the whole shoe
//   track, from the uppermost float or landing collar (catalogue floatEq) when only float equipment, end items and pipe runs lie below it: above them the last row is
//   lengthened when it is a free run of S.pipe's spec, else a run of S.pipe is added; the item goes in after it and the end items move
//   down with the new bottom (EXTENDED, PUSHED names them; no usable S.pipe → NO_PIPE)
//   3 inside a free pipe run → SPLIT; the lower part gives first (TOOK while it stays); shorter than the item → removed, the rest by the rule
//   4 inside a run with measured joints → the nearest joint boundary (a tie goes up; SNAPPED with both depths); the rule from there
//   5 on a boundary (within EPS) → inserted; the rule          6 inside a row that is not pipe → at its bottom (OCCUPIED), then 5
//   7 blank fields are never filled with invented numbers; a pipe item takes S.pipe
//   8 after every operation equal adjacent free pipe runs merge (MERGED) and zero-length runs go
//   moveTo = deleteRows (fit) then placeAt (fit), for a row that is not pipe (a run of pipe has no depth of its own: BAD_KIND, D-n)
//   setBottom: the LAST free pipe run changes; the rows below it move with the bottom (PUSHED); too short → WOULD_CUT (D-g)
//   The decisions where the plan is silent are listed at the top of tests/_schem-shapes.js (D-a … D-u).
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
    var MAX_ROW_FT = 60000;      // the longest row, as in the typed commands and the assembly records
    var OP_ERRORS = ['OUT_ABOVE', 'NO_PIPE', 'NO_STRING', 'NO_ROW', 'WOULD_CUT', 'BAD_DEPTH', 'BAD_LEN', 'BAD_KIND', 'BAD_ORDER', 'OVERLAP', 'TOO_BIG', 'LOCKED', 'STORAGE'];
    var LINE_KINDS = ['hyd', 'elec', 'fibre', 'chem'], LINE_SIDE = ['L', 'R'], LINE_CLAMP = ['cross', 'mid', 'both', 'none'];
    var SHEET_VIEWS = ['simple', 'true', 'both'], PAPERS = ['A4', 'A3', 'Letter', 'Tabloid'], LABELS = ['tools', 'all', 'off'], LINE2 = ['md', 'size', 'tvd', 'len', 'rating', 'none'];
    var SCALES = ['fit', 'true'], THEMES = ['auto', 'dark', 'paper'], SHEET_PARTS = ['rows', 'casing', 'lines', 'rock', 'notes', 'checks'];
    var VIEW_BOOL = ['shoes', 'marks', 'rock', 'barriers', 'keep', 'numbers', 'tvd', 'planInset'], MODES = ['simple', 'true'], SURVEY_SRC = ['typed', 'pasted', 'wellperf'], SURFACE_KINDS = ['tree', 'flowhead', 'bop', 'subsea'];
    var REV_STATUS = ['Draft', 'For review', 'Approved', 'As built'];       // plan section 14 (L1): the statuses of an issued revision
    var LINE_NUM = ['od_in', 'id_in', 'set_psi'];                          // optional, written only when given (release 6.1)
    var SPEC_KEYS = ['kind', 'od_in', 'id_in', 'wt_ppf', 'grade', 'conn', 'jt_ft'];      // a pipe run's spec (plan v2 rule 8 and rule 2)
    var KIND_RE = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/, ID_RE = /^[a-z][0-9]{1,9}$/, FIELD_RE = /^[A-Za-z][A-Za-z0-9_]{0,23}$/;
    var ROW_NUM = ['od_in', 'id_in', 'jt_ft', 'wt_ppf', 'rating_psi', 'sealBore_in'];
    var ROW_TEXT = ['grade', 'conn', 'topEnd', 'botEnd', 'material', 'equip', 'partNo', 'serial', 'maker', 'pen', 'state', 'label', 'grp'];
    // the row fields this version knows (a set for the unknown-field pass of _cleanRow) and text that needs no tidying (speed only)
    var ROW_KNOWN = Object.create(null), SAFE_TEXT = /^[^\u0000-\u001f\u007f]*$/;
    ['id', 'kind', 'name', 'len_ft', 'note', 'barrier', 'lenNom', 'opts', 'lens_ft', 'count'].concat(ROW_NUM, ROW_TEXT).forEach(function (k) { ROW_KNOWN[k] = 1; });
    var PIPE_NUM = ['od_in', 'id_in', 'wt_ppf', 'jt_ft'], PIPE_TEXT = ['grade', 'conn'];
    var PIPE0 = { tubing: 1, casing: 1, liner: 1 };                       // pipe-run kinds when the catalogue is not loaded
    var MAX = { rows: 2000, strings: 40, items: 500, joints: 2000, notes: 60, survey: 2000 };

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _in(list, v) { return list.indexOf(v) !== -1; }
    function _text(v, max) { var t = (typeof v === 'string' || typeof v === 'number') ? String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 80) : ''; return /[\ud800-\udbff]$/.test(t) ? t.slice(0, -1) : t; }      // a cut never leaves half of a surrogate pair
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
    function _defSheet() { return { paper: 'A4', land: false, parts: { rows: true, casing: true, lines: true, rock: true, notes: true, checks: true }, views: '', survey: true }; }
    function _defView() { return { labels: 'tools', line2: 'md', shoes: true, marks: true, rock: true, scale: 'fit', barriers: false, theme: 'auto', keep: true, numbers: true, tvd: false, mode: 'simple', planInset: true, exag: null }; }
    function _empty() {
        return { v: 1, next: 1, ref: _defRef(), strings: [], openHole: null, surface: null, survey: null, perfs: [], plugs: [], forms: [], marks: [], lines: [],
                 doc: _defDoc(), sheet: _defSheet(), view: _defView(), revs: [], asm: [], asmNext: 1, ignore: [] };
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

    // cleaners: each returns a clean object and reports every change of a value that was there through fix(code, text, soft) (plan
    // section 17.2: nothing is changed without a fix entry). A key that is absent, null or '' takes its default without a word (D-t:
    // blank = absent). soft = only tidied (spaces, control characters, a number written as text, a text cut at its limit): validate lists
    // it as a warning, and a settings patch is not refused for it.
    function _blank(v) { return v === undefined || v === null || v === ''; }
    function _tx(v, max, what, fix) {
        if (_blank(v)) return '';
        if (typeof v !== 'string' && typeof v !== 'number') { fix('BAD_KIND', what + ' was not text and was cleared.'); return ''; }
        var t = _text(v, max), raw = String(v), whole = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
        if (whole.length > max) fix('BAD_LEN', what + ' was longer than ' + max + ' characters and was cut.', true);
        else if (t !== raw || typeof v === 'number') fix('BAD_KIND', what + ' was tidied (spaces, control characters or a number kept as text).', true);
        return t;
    }
    function _bool(v, def, what, fix) {
        if (typeof v === 'boolean') return v;
        if (!_blank(v)) fix('BAD_KIND', what + ' was not on or off: ' + (def ? 'on' : 'off') + ' is used.');
        return def;
    }
    function _block(x, what, fix, keys) {
        if (!_isObj(x)) { if (!_blank(x)) fix('BAD_KIND', what + ' were not readable: the defaults are used.'); return false; }
        if (keys) Object.keys(x).forEach(function (k) { if (keys.indexOf(k) === -1) fix('BAD_KIND', what + ' held a field this version does not know ("' + (FIELD_RE.test(k) ? k : '?') + '"); it was dropped.', true); });
        return true;
    }
    function _cleanRef(r, fix) {
        var d = _defRef();
        if (!_block(r, 'The depth reference settings', fix, Object.keys(d))) return d;
        if (_in(DATUMS, r.datum)) d.datum = r.datum; else if (!_blank(r.datum)) fix('BAD_KIND', 'Unknown depth reference: RKB is used.');
        d.name = _tx(r.name, 80, 'The name of the depth reference', fix);
        ['elev_ft', 'gl_ft', 'water_ft'].forEach(function (k) { if (_fin(r[k])) d[k] = r[k]; else if (r[k] != null) fix('BAD_DEPTH', 'A reference elevation was not a number and was cleared.'); });
        d.offshore = _bool(r.offshore, false, 'The offshore switch', fix);
        return d;
    }
    function _cleanDoc(x, fix) {
        var d = _defDoc();
        if (!_block(x, 'The drawing information fields', fix, Object.keys(d))) return d;
        ['title', 'no', 'by', 'chk', 'app', 'status'].forEach(function (k) { d[k] = _tx(x[k], 120, 'The drawing field "' + k + '"', fix); });
        if (Array.isArray(x.notes)) {
            var nn = [];
            x.notes.forEach(function (n, i) {
                var t = _tx(n, 300, 'Note ' + (i + 1), fix);
                if (t) nn.push(t); else if (typeof n === 'string' || typeof n === 'number') fix('BAD_KIND', 'Note ' + (i + 1) + ' was empty and was dropped.', true);
            });
            if (nn.length > MAX.notes) fix('TOO_BIG', 'A schematic holds up to ' + MAX.notes + ' notes, and ' + nn.length + ' were given.');
            d.notes = nn.slice(0, MAX.notes);
        } else if (x.notes != null) fix('BAD_KIND', 'The notes list was not a list and was cleared.');
        return d;
    }
    function _cleanSheet(x, fix) {
        var d = _defSheet();
        if (!_block(x, 'The sheet settings', fix, Object.keys(d))) return d;
        if (_in(PAPERS, x.paper)) d.paper = x.paper; else if (!_blank(x.paper)) fix('BAD_KIND', 'Unknown paper size: A4 is used.');
        d.land = _bool(x.land, false, 'The landscape switch', fix);
        // the drawing on the sheet and in the report: '' follows the view the model is in
        if (_in(SHEET_VIEWS, x.views)) d.views = x.views; else if (!_blank(x.views)) fix('BAD_KIND', 'Unknown drawing choice for the sheet: it follows the view.');
        d.survey = _bool(x.survey, true, 'The survey table switch', fix);
        if (_block(x.parts, 'The sheet part switches', fix, SHEET_PARTS)) SHEET_PARTS.forEach(function (k) { d.parts[k] = _bool(x.parts[k], true, 'The sheet part switch "' + k + '"', fix); });
        return d;
    }
    function _cleanView(x, fix) {
        var d = _defView();
        if (!_block(x, 'The view settings', fix, Object.keys(d))) return d;
        [['labels', LABELS], ['line2', LINE2], ['scale', SCALES], ['theme', THEMES], ['mode', MODES]].forEach(function (p) {
            if (_in(p[1], x[p[0]])) d[p[0]] = x[p[0]]; else if (x[p[0]] != null) fix('BAD_KIND', 'Unknown view setting "' + p[0] + '": the default is used.');
        });
        // a missing switch takes its default without a word (a record written before plan v2 has no keep / numbers / tvd; D-t)
        VIEW_BOOL.forEach(function (k) { if (typeof x[k] === 'boolean') d[k] = x[k]; else if (x[k] != null) fix('BAD_KIND', 'The view switch "' + k + '" was not on or off: the default is used.'); });
        // the diameter factor of the True view: null = automatic
        if (_fin(x.exag) && x.exag > 0 && x.exag <= 1000) d.exag = x.exag; else if (!_blank(x.exag)) fix('BAD_KIND', 'The diameter factor was not a number above 0 and up to 1,000: it is set automatically.');
        return d;
    }
    // the equipment drawn above the datum (plan v2): null, or {kind, size, rating_psi, note}
    function _cleanSurface(x, fix) {
        if (x == null) return null;
        if (!_isObj(x)) { fix('BAD_KIND', 'The surface equipment was not readable and was cleared.'); return null; }
        _block(x, 'The surface equipment fields', fix, ['kind', 'size', 'rating_psi', 'note']);
        var d = { kind: 'tree', size: _tx(x.size, 24, 'The size of the surface equipment', fix), rating_psi: _pos(x.rating_psi), note: _tx(x.note, 300, 'The note of the surface equipment', fix) };
        if (_in(SURFACE_KINDS, x.kind)) d.kind = x.kind; else fix('BAD_KIND', 'Unknown surface equipment: a tree is used.');
        if (x.rating_psi != null && x.rating_psi !== '' && d.rating_psi === null) fix('BAD_LEN', 'The surface equipment rating was not a positive number and was cleared.');
        return d;
    }
    // the well path (plan section 18): null, or {rows:[{md_ft, inc_deg, azi_deg | null}], source}. MD rises; a row without a depth or an
    // inclination cannot be used and is dropped, two rows at one depth keep the first; every repair is reported. A blank azimuth is kept
    // blank (null) and is no repair: surveyRows() says what is used for it.
    function _surveyRow(r) {
        if (Array.isArray(r)) return { md_ft: r[0], inc_deg: r[1], azi_deg: r.length > 2 ? r[2] : null };
        return _isObj(r) ? r : null;
    }
    function _aziOf(a) { return (a >= 0 && a <= 360) ? a : ((a % 360) + 360) % 360; }
    function _cleanSurvey(x, fix) {
        if (x == null) return null;
        if (!_isObj(x) || !Array.isArray(x.rows)) { fix('BAD_KIND', 'The survey was not readable and was cleared.'); return null; }
        _block(x, 'The survey fields', fix, ['rows', 'source']);
        if (x.rows.length > MAX.survey) fix('TOO_BIG', 'A survey holds up to ' + MAX.survey + ' rows, and ' + x.rows.length + ' were given.');
        var a = [], bad = 0, extra = false, turned = 0, noAz = 0;
        x.rows.slice(0, MAX.survey).forEach(function (raw) {
            var r = _surveyRow(raw), z = null;
            if (!r || !(_fin(r.md_ft) && r.md_ft >= 0 && _fin(r.inc_deg) && r.inc_deg >= 0 && r.inc_deg <= 180)) { bad++; return; }
            if (_fin(r.azi_deg)) { z = _aziOf(r.azi_deg); if (z !== r.azi_deg) turned++; } else if (!_blank(r.azi_deg)) noAz++;
            if (Array.isArray(raw) || Object.keys(raw).some(function (k) { return k !== 'md_ft' && k !== 'inc_deg' && k !== 'azi_deg'; })) extra = true;
            a.push({ md_ft: r.md_ft, inc_deg: r.inc_deg, azi_deg: z });
        });
        if (bad) fix('BAD_DEPTH', _plural(bad, 'survey row', 'survey rows') + ' without a depth of 0 or more and an inclination of 0 to 180\u00b0 ' + (bad === 1 ? 'was' : 'were') + ' dropped.');
        if (noAz) fix('BAD_KIND', _plural(noAz, 'survey azimuth was', 'survey azimuths were') + ' not a number and ' + (noAz === 1 ? 'was' : 'were') + ' cleared.');
        if (turned) fix('BAD_KIND', _plural(turned, 'survey azimuth was', 'survey azimuths were') + ' brought into 0 to 360\u00b0.', true);
        if (extra) fix('BAD_KIND', 'Survey rows were tidied (depth, inclination and azimuth only).', true);
        if (a.some(function (r, i) { return i > 0 && r.md_ft < a[i - 1].md_ft; })) {
            a = a.map(function (r, i) { return [r, i]; }).sort(function (p, q) { return (p[0].md_ft - q[0].md_ft) || (p[1] - q[1]); }).map(function (p) { return p[0]; });
            fix('BAD_ORDER', 'The survey rows were sorted by depth.');
        }
        var b = a.filter(function (r, i) { return i === 0 || r.md_ft > a[i - 1].md_ft; });
        if (b.length !== a.length) fix('OVERLAP', _plural(a.length - b.length, 'survey row', 'survey rows') + ' at the depth of another row ' + (a.length - b.length === 1 ? 'was' : 'were') + ' dropped.');
        if (!b.length) { if (!bad) fix('BAD_KIND', 'The survey had no rows and was cleared.', true); return null; }
        var src = 'typed';
        if (_in(SURVEY_SRC, x.source)) src = x.source; else if (!_blank(x.source)) fix('BAD_KIND', 'The source of the survey was not known: "typed" is used.', true);
        return { rows: b, source: src };
    }
    function surveyRows(rows) {
        var a = (Array.isArray(rows) ? rows : []).map(_surveyRow).filter(Boolean), out = { rows: [], noAzi: 0, anyAzi: false }, last = null, first = null;
        function known(r) { return _fin(r.azi_deg) && _fin(r.inc_deg) && r.inc_deg > 0; }
        a.forEach(function (r) { if (first === null && known(r)) first = r.azi_deg; });
        out.anyAzi = first !== null;
        a.forEach(function (r) {
            if (known(r)) last = r.azi_deg;
            if (!_fin(r.azi_deg) && _fin(r.md_ft) && _fin(r.inc_deg) && r.inc_deg > 0) out.noAzi++;
            // a blank depth or inclination stays unusable (NaN): the shared survey code reads a blank as 0, which would invent a station
            out.rows.push([_fin(r.md_ft) ? r.md_ft : NaN, _fin(r.inc_deg) ? r.inc_deg : NaN, _fin(r.azi_deg) ? r.azi_deg : (last !== null ? last : (first !== null ? first : 0))]);
        });
        return out;
    }
    function _cleanPipe(p, fix, what) {
        var d = { kind: '', od_in: null, id_in: null, wt_ppf: null, grade: '', conn: '', jt_ft: null };
        fix = fix || function () {};
        what = what || 'The pipe';
        if (!_block(p, what + ' fields', fix, SPEC_KEYS)) return d;
        if (typeof p.kind === 'string' && KIND_RE.test(p.kind)) d.kind = p.kind; else if (!_blank(p.kind)) fix('BAD_KIND', what + ' had no valid kind; it was cleared.');
        PIPE_NUM.forEach(function (k) { d[k] = _pos(p[k]); if (d[k] === null && !_blank(p[k])) fix('BAD_LEN', what + ' field ' + k + ' was not a positive number and was cleared.'); });
        PIPE_TEXT.forEach(function (k) { d[k] = _tx(p[k], 24, what + ' field ' + k, fix); });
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
        var kn = null;
        function kname() { return kn === null ? (kn = _kindName(raw.kind)) : kn; }
        var nm = typeof raw.name === 'string' && raw.name && SAFE_TEXT.test(raw.name) && raw.name.length <= 80 && raw.name === raw.name.trim() ? raw.name : _tx(raw.name, 80, 'The name of a ' + kname() + ' row', fix);
        if (!nm && !_blank(raw.name) && (typeof raw.name === 'string' || typeof raw.name === 'number')) fix('BAD_KIND', 'A ' + kname() + ' row had a blank name: the catalogue name is used.', true);
        var r = { id: raw.id, kind: raw.kind, name: nm || kname(), len_ft: 0 }, own = 'of "' + (nm || kname()) + '"';
        if (_fin(raw.len_ft) && raw.len_ft >= 0) r.len_ft = raw.len_ft;
        else fix('BAD_LEN', 'The length of "' + r.name + '" was not a number of 0 or more: 0 is used.');
        if (r.len_ft > MAX_ROW_FT + EPS && !raw.lens_ft) { r.len_ft = MAX_ROW_FT; fix('BAD_LEN', 'The length of "' + r.name + '" was more than a row can have and was cut to the limit.'); }
        ROW_NUM.forEach(function (k) { var v = _pos(raw[k]); if (v !== null) r[k] = v; else if (raw[k] != null && raw[k] !== '') fix('BAD_LEN', 'Field ' + k + ' of "' + r.name + '" was not a positive number and was cleared.'); });
        ROW_TEXT.forEach(function (k) { var t = _tx(raw[k], 80, 'Field ' + k + ' ' + own, fix); if (t) r[k] = t; });
        var note = _tx(raw.note, 500, 'The note ' + own, fix); if (note) r.note = note;
        if (raw.barrier === 'P' || raw.barrier === 'S') r.barrier = raw.barrier; else if (!_blank(raw.barrier)) fix('BAD_KIND', 'The barrier mark ' + own + ' was not P or S and was cleared.');
        if (raw.lenNom === true) r.lenNom = true; else if (!_blank(raw.lenNom) && raw.lenNom !== false) fix('BAD_KIND', 'The placeholder mark ' + own + ' was not on or off and was cleared.', true);
        if (_isObj(raw.opts)) {
            var o = {}, any = false;
            Object.keys(raw.opts).forEach(function (k) {
                var v = FIELD_RE.test(k) ? _plainValue(raw.opts[k]) : undefined;
                if (v !== undefined) { o[k] = v; any = true; if (typeof raw.opts[k] === 'string' && v !== raw.opts[k]) fix('BAD_KIND', 'Option ' + k + ' ' + own + ' was tidied.', true); }
                else if (!_blank(raw.opts[k]) && raw.opts[k] !== false) fix('BAD_KIND', 'Option ' + (FIELD_RE.test(k) ? k : '(an odd name)') + ' ' + own + ' was not plain and was dropped.', true);
            });
            if (any) r.opts = o;
        } else if (!_blank(raw.opts)) fix('BAD_KIND', 'The options ' + own + ' were not readable and were dropped.', true);
        var lens = raw.lens_ft == null ? null : _cleanLens(raw.lens_ft);
        if (lens && lens.length > MAX.joints) { fix('TOO_BIG', '"' + r.name + '" has more than ' + MAX.joints + ' measured joints.'); lens = null; }
        else if (raw.lens_ft != null && !lens && !(Array.isArray(raw.lens_ft) && !raw.lens_ft.length)) fix('BAD_LEN', 'The measured joints of "' + r.name + '" were not all positive numbers and were cleared.');
        if (lens) {
            // the length and the joint count follow the measured joints: one repair, said once
            var sum = 0; lens.forEach(function (x) { sum += x; });
            var lenOff = Math.abs(sum - r.len_ft) > EPS, cntOff = !_blank(raw.count) && raw.count !== lens.length;
            if ((lenOff && raw.len_ft != null && _fin(raw.len_ft)) || cntOff) fix('BAD_LEN', 'The length and joint count of "' + r.name + '" were set from its measured joints.');
            if (lenOff) r.len_ft = sum;
            r.lens_ft = lens; r.count = lens.length;
        } else if (_fin(raw.count) && raw.count >= 1 && Math.floor(raw.count) === raw.count) {
            r.count = raw.count;
            // a free pipe run with a joint length counts its joints from its length (D-s): a count that says otherwise is a repair
            if (_isPipeKind(r.kind) && _fin(r.jt_ft) && r.jt_ft > 0 && r.count !== Math.max(1, Math.round(r.len_ft / r.jt_ft))) fix('BAD_LEN', 'The joint count of "' + r.name + '" did not match its length and joint length and was counted again.', true);
        } else if (!_blank(raw.count)) fix('BAD_LEN', 'The joint count of "' + r.name + '" was not a whole number of 1 or more and was cleared.');
        Object.keys(raw).forEach(function (k) {                              // fields this version does not know are kept when plain
            if (ROW_KNOWN[k] === 1 || _own(r, k)) return;
            var v = FIELD_RE.test(k) ? _plainValue(raw[k]) : undefined;
            if (v !== undefined) { r[k] = v; if (typeof raw[k] === 'string' && v !== raw[k]) fix('BAD_KIND', 'Field ' + k + ' ' + own + ' was tidied.', true); }
            else if (!_blank(raw[k]) && raw[k] !== false) fix('BAD_KIND', 'Field ' + (FIELD_RE.test(k) ? k : '(an odd name)') + ' ' + own + ' was not plain and was dropped.', true);
        });
        return r;
    }
    function _isPipeRow(r) { return _isPipeKind(r.kind); }
    function _stretch(r) { return _isPipeKind(r.kind) && !r.lens_ft; }
    // End items (plan section 17.2 (9)): the rows that end a string — the catalogue entry says end:'bot'; for a kind without an entry the
    // drawing module's symbol info does. A symbol the drawing module has no info for (or no drawing module, or no catalogue) falls back to a fixed list: the guide,
    // shoe and bull plug symbols, a mule shoe, and a float shoe on a casing string (a float or landing collar sits above the shoe track: not
    // an end item: it starts the shoe track, _endStart). A pipe run is never an end item.
    var END_SYMS = { guide: 1, shoe: 1, bullplug: 1 };
    function _symOf(kind) { var e = _entry(kind); return (e && typeof e.sym === 'string') ? e.sym : null; }
    function _symInfo(kind) {
        var D = G.WTS_schem_draw, sym = _symOf(kind) || kind, I = D && D.symbolInfo;
        return (_isObj(I) && typeof sym === 'string' && _own(I, sym) && _isObj(I[sym])) ? I[sym] : null;
    }
    // what a catalogue entry says about its place in a string: 'top', 'bot' or '' (nothing) — it wins over its symbol, because one symbol serves
    // entries of both sorts (the tubing hanger and the fluted hanger in a riser). null = no such entry: ask the symbol info
    function _entryEnd(kind) { var e = _entry(kind); return e ? (typeof e.end === 'string' ? e.end : '') : null; }
    function _isEndItem(r, s) {
        if (!_isObj(r) || _isPipeRow(r)) return false;
        var ee = _entryEnd(r.kind); if (ee !== null) return ee === 'bot';
        var inf = _symInfo(r.kind);
        if (inf) return inf.end === 'bot';
        var sym = _symOf(r.kind) || r.kind, words = (String(r.kind) + ' ' + _kindName(r.kind)).toLowerCase();
        if (_own(END_SYMS, sym) || /mule.?shoe|bull.?plug/.test(words)) return true;
        return !!(s && s.role === 'casing' && /float/.test(words) && !/collar/.test(words));
    }
    // Float equipment of a casing shoe track (plan section 17.2 (9), D-v as corrected at the wave-1 review): the catalogue entry's floatEq
    // flag; a kind without a catalogue entry by the collar symbol or the float / landing collar words. A pipe run never is.
    function _isFloatEq(r) {
        if (!_isObj(r) || _isPipeRow(r)) return false;
        var e = _entry(r.kind);
        if (e) return e.floatEq === true;                                     // a known entry says so itself (a stop or stage collar does not)
        var sym = _symOf(r.kind) || r.kind, words = (String(r.kind) + ' ' + _kindName(r.kind)).toLowerCase();
        return sym === 'collar' || /float.?(collar|shoe)|landing.?collar/.test(words);
    }
    // where the end assembly of a string starts: the end items at its end; on a casing string the whole shoe track — from the uppermost
    // float-equipment row when every row below it is float equipment, an end item or a pipe run (the shoe-track joints). Rule 2 and
    // setBottom keep these rows last and move them with the bottom; a string without float equipment ends as before.
    function _endStart(s) {
        var rows = s.rows, e = rows.length, k, j = -1;
        while (e > 0 && _isEndItem(rows[e - 1], s)) e--;
        if (s.role !== 'casing') return e;
        for (k = e - 1; k >= 0; k--) {
            if (_isFloatEq(rows[k])) j = k;
            else if (!_isPipeRow(rows[k]) && !_isEndItem(rows[k], s)) break;
        }
        return j >= 0 ? j : e;
    }
    // kindInfo(kind, role) — what a row kind is, for the checks and the page (one place, so rule 2 and the checks agree). Reads the
    // catalogue entry (sym, roles, fields, endOfLine, cat) and the drawing module's symbol info at call time; without them, the kind word.
    var PACKER_SYMS = { packer: 1, packer_ret: 1, packer_dual: 1, packer_swell: 1, packer_inf: 1, anchor: 1 };
    var FEED_SYMS = { packer: 1, packer_ret: 1, packer_dual: 1, packer_swell: 1, packer_inf: 1, hanger_tbg: 1, asv: 1 };
    function kindInfo(kind, role) {
        var e = _entry(kind), sym = (e && typeof e.sym === 'string') ? e.sym : null, inf = _symInfo(kind), k = String(kind || '').toLowerCase();
        var w = sym || k, end = inf ? (typeof inf.end === 'string' ? inf.end : null) : null;
        var endItem = _isEndItem({ kind: kind, name: '', len_ft: 0 }, { role: role }), ee = _entryEnd(kind);
        if (ee !== null) end = ee || null;
        else if (!inf) end = endItem ? 'bot' : ((w === 'hanger_tbg' || w === 'hanger_liner') ? 'top' : null);
        var fields = (e && Array.isArray(e.fields)) ? e.fields : [];
        return { kind: kind, name: _kindName(kind), sym: sym, cat: (e && e.cat) || '', pipe: _isPipeKind(kind), end: end, endItem: endItem, topItem: end === 'top',
                 packer: _own(PACKER_SYMS, w) || (!sym && /packer/.test(k)), dualPacker: w === 'packer_dual',
                 seals: _own(FEED_SYMS, w) || fields.indexOf('pen') !== -1 || (!sym && /packer|hanger/.test(k)),
                 nipple: w === 'nipple' || w === 'nipple_nogo' || (!sym && /nipple/.test(k)), xover: w === 'xover' || (!sym && /^x.?over$|^crossover/.test(k)),
                 pup: w === 'pup' || (!sym && /^pup/.test(k)), collar: w === 'collar' || /float.?collar|landing.?collar/.test(k), shoe: w === 'shoe',
                 endOfLine: (e && typeof e.endOfLine === 'string' && e.endOfLine) ? e.endOfLine : null, roles: (e && Array.isArray(e.roles)) ? e.roles.slice() : null,
                 len_ft: (e && _fin(e.len_ft)) ? e.len_ft : null, known: !!e };
    }
    function _usablePipe(s) { return !!(s && s.pipe && s.pipe.kind && _isPipeKind(s.pipe.kind)); }
    // equal in every field but id, len_ft and count (D-e); objects (opts, lens_ft) compared as their JSON. Rows are plain JSON data (own
    // enumerable keys only, never an undefined value), so for-in and an undefined test stand for the own-key checks (speed: plan section 14)
    function _sameRun(a, b) {
        var k, n = 0, x, y;
        for (k in a) {
            if (k === 'id' || k === 'len_ft' || k === 'count') continue;
            x = a[k]; y = b[k];
            if (y === undefined) return false;
            n++;
            if (x !== y && (typeof x !== 'object' || typeof y !== 'object' || x === null || y === null || JSON.stringify(x) !== JSON.stringify(y))) return false;
        }
        for (k in b) if (k !== 'id' && k !== 'len_ft' && k !== 'count') n--;
        return n === 0;
    }
    // rule 8 + derived joint counts. notes / sel are optional (normalize passes fix instead). onMerge(a, b) is told every merge of
    // row b into row a, so a line that ended on b ends on a (a merge never loses a line; review B2).
    function _tidy(s, notes, sel, o, onMerge) {
        var rows = s.rows, i, merged = 0, surv = [], pk = Object.create(null);
        // "is this kind a pipe run" once per kind within one tidy (the catalogue does not change during an operation)
        function isPipe(r) { var k = r.kind, v = pk[k]; return v !== undefined ? v : (pk[k] = _isPipeKind(k)); }
        function stretch(r) { return !r.lens_ft && isPipe(r); }
        for (i = rows.length - 1; i >= 0; i--) if (isPipe(rows[i]) && !(rows[i].len_ft > EPS)) rows.splice(i, 1);
        for (i = rows.length - 2; i >= 0; i--) {
            var a = rows[i], b = rows[i + 1];
            if (stretch(a) && stretch(b) && _sameRun(a, b)) {
                a.len_ft += b.len_ft; rows.splice(i + 1, 1); merged++;
                if (sel) { var k = sel.indexOf(b.id); if (k !== -1) { if (sel.indexOf(a.id) === -1) sel[k] = a.id; else sel.splice(k, 1); } }
                if (onMerge) onMerge(a, b);
                if (surv.indexOf(a.id) === -1) surv.unshift(a.id);
            }
        }
        rows.forEach(function (r) {
            if (r.lens_ft) { var sum = 0; r.lens_ft.forEach(function (x) { sum += x; }); r.len_ft = sum; r.count = r.lens_ft.length; }
            else if (isPipe(r)) { if (_fin(r.jt_ft) && r.jt_ft > 0) r.count = Math.max(1, Math.round(r.len_ft / r.jt_ft)); }
        });
        if (merged && notes) notes.push({ code: 'MERGED', text: _plural(merged + 1, 'pipe run', 'pipe runs') + ' of the same pipe became one.', ids: surv });
        return merged;
    }
    function _bottom(s) { var d = s.top_ft; s.rows.forEach(function (r) { d += r.len_ft; }); return d; }

    function normalize(M) {
        var fixes = [];
        // a fix is {code, text}; soft:true = only tidied (validate lists it as a warning)
        function fix(code, text, soft) { if (fixes.length < 200) { var f = { code: code, text: _clip(text) }; if (soft) f.soft = true; fixes.push(f); } }
        if (!_isObj(M)) { fix('BAD_KIND', 'Not a schematic model: a blank one is used.'); return { M: _empty(), fixes: fixes }; }
        if (M.v !== 1) fix('BAD_KIND', 'Unknown model version: read as version 1.');
        _block(M, 'The schematic', fix, Object.keys(_empty()));
        var W = _empty(), used = {}, maxN = 0, pending = [], noId = 0;
        function takeId(obj, prefix) {
            var id = obj.id;
            if (typeof id === 'string' && ID_RE.test(id) && id.charAt(0) === prefix && !used[id]) { used[id] = 1; maxN = Math.max(maxN, +id.slice(1)); return; }
            if (id != null) fix('BAD_KIND', 'An item had a missing, malformed or repeated id and got a new one.'); else noId++;
            obj.id = null; pending.push([obj, prefix]);
        }
        W.ref = _cleanRef(M.ref, fix); W.doc = _cleanDoc(M.doc, fix); W.sheet = _cleanSheet(M.sheet, fix); W.view = _cleanView(M.view, fix);

        // strings. A list longer than its limit is cut only to keep this function bounded, and the cut is reported as TOO_BIG: an
        // operation refuses such a result and store.read() does not hand it out (plan D3: refused, never truncated; review B1).
        var src = Array.isArray(M.strings) ? M.strings : [], rowObj = {}, merges = [], rawStr = Object.create(null), inRaw = [], injRaw = [];
        if (M.strings != null && !Array.isArray(M.strings)) fix('BAD_KIND', 'The string list was not a list and was cleared.');
        if (src.length > MAX.strings) fix('TOO_BIG', 'A schematic holds up to ' + MAX.strings + ' strings, and ' + src.length + ' were given.');
        src.slice(0, MAX.strings).forEach(function (raw) {
            if (!_isObj(raw) || !_own(KINDS, raw.role)) { fix('BAD_KIND', 'A string without a valid role was dropped.'); return; }
            var s = { id: raw.id, role: raw.role, kind: raw.kind, name: '', top_ft: 0, pipe: null, hole_in: null, toc_ft: null, rows: [] };
            _block(raw, 'The fields of a ' + raw.role + ' string', fix, Object.keys(s).concat('in', 'inject'));
            if (!_in(KINDS[s.role], s.kind)) {                                // blank or unknown: the default, said either way (plan 17.2)
                s.kind = s.role === 'casing' ? 'production' : 'tubing';
                fix('BAD_KIND', (_blank(raw.kind) ? 'The kind of a ' + s.role + ' string was missing' : 'Unknown string kind') + ': the default (' + STRING_NAME[s.kind] + ') is used.');
            }
            s.name = _tx(raw.name, 80, 'The name of a ' + s.role + ' string', fix);
            if (!s.name && !_blank(raw.name) && (typeof raw.name === 'string' || typeof raw.name === 'number')) fix('BAD_KIND', 'A ' + s.role + ' string had a blank name: the default name is used.', true);
            s.name = s.name || STRING_NAME[s.kind];
            s.pipe = _cleanPipe(raw.pipe, fix, 'The pipe of "' + s.name + '"');
            if (_fin(raw.top_ft) && raw.top_ft >= 0) s.top_ft = raw.top_ft;
            else fix('BAD_DEPTH', 'The top of "' + s.name + '" was ' + (_blank(raw.top_ft) ? 'missing' : 'not a depth of 0 or more') + ': 0 is used.');
            if (s.role === 'casing') {
                s.hole_in = _pos(raw.hole_in); s.toc_ft = _nonNeg(raw.toc_ft);
                if (raw.hole_in != null && s.hole_in === null) fix('BAD_LEN', 'The hole size of "' + s.name + '" was not a positive number and was cleared.');
                if (raw.toc_ft != null && s.toc_ft === null) fix('BAD_DEPTH', 'The cement top of "' + s.name + '" was not a depth and was cleared.');
            } else if (!_blank(raw.hole_in) || !_blank(raw.toc_ft)) fix('BAD_KIND', 'A hole size or cement top belongs to a casing string and was cleared from "' + s.name + '".');
            // a string inside another one (plan section 19): `in` names its host by the id in the record; it is resolved when all strings are read
            if (!_blank(raw.id) && !rawStr[typeof raw.id + ':' + raw.id]) rawStr[typeof raw.id + ':' + raw.id] = s;
            if (!_blank(raw.in)) { if (s.role === 'casing') fix('BAD_KIND', '"' + s.name + '" is a casing string: it cannot be inside a tubing string, and that was cleared.'); else inRaw.push([s, raw.in]); }
            if (!_blank(raw.inject)) injRaw.push([s, raw.inject]);            // the mark of an injection string: judged when the hosts are known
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
            var od = mainPipe(s).od_in;
            if (_fin(od)) groups.push({ s: s, od: od, i: groups.length, tail: [] });
            else if (groups.length) groups[groups.length - 1].tail.push(s);
            else lead.push(s);
        });
        groups.sort(function (a, b) { return (b.od - a.od) || (a.i - b.i); });
        cas = lead.slice();
        groups.forEach(function (g) { cas.push(g.s); cas = cas.concat(g.tail); });
        // `in`: the host is there, is another inner string and is not itself inside a string that counts (one level). Depths and sizes are not judged here
        // (a check does that), so an edit of the host never detaches the string without a word
        var hostOf = _hosts(inRaw, rawStr, fix);
        function inside(s) { return hostOf.some(function (p) { return p[0] === s; }); }
        if (hostOf.length) tub = tub.filter(function (s) { return !inside(s); }).concat(tub.filter(inside));
        W.strings = cas.concat(tub);
        if (W.strings.some(function (s, i) { return s !== before[i]; })) fix('BAD_ORDER', 'The strings were put in order: casing from the outside in, then the inner strings' + (hostOf.length ? ', a string inside another one last.' : '.'));

        // open hole
        if (_isObj(M.openHole)) {
            _block(M.openHole, 'The open hole fields', fix, ['dia_in', 'td_ft']);
            if (_fin(M.openHole.td_ft) && M.openHole.td_ft > 0) {
                W.openHole = { dia_in: _pos(M.openHole.dia_in), td_ft: M.openHole.td_ft };
                if (W.openHole.dia_in === null && !_blank(M.openHole.dia_in)) fix('BAD_LEN', 'The open hole size was not a positive number and was cleared.');
            } else fix('BAD_DEPTH', 'The open hole had no depth and was cleared.');
        } else if (M.openHole != null) fix('BAD_KIND', 'The open hole was not readable and was cleared.');
        W.surface = _cleanSurface(M.surface, fix);
        W.survey = _cleanSurvey(M.survey, fix);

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
        // both ends must be depths of 0 or more BEFORE a reversed interval is put right: a swap must never hand out a negative top that the
        // next pass would drop without a word (review F2: normalize stays idempotent, and validate reports the dropped interval)
        // a bottom that is not below its top is cleared (an open-ended interval), and said
        function bottom(x, what) {
            if (_fin(x.bot_ft) && x.bot_ft > x.top_ft) return x.bot_ft;
            if (!_blank(x.bot_ft)) fix('BAD_ORDER', what + ' had a bottom that was not below its top; the bottom was cleared.');
            return null;
        }
        function nonNeg(v, what) { var n = _nonNeg(v); if (n === null && !_blank(v)) fix('BAD_LEN', what + ' was not a number of 0 or more and was cleared.'); return n; }
        function named(v, def, what) {
            var t = _tx(v, 80, what, fix);
            if (!t && !_blank(v) && (typeof v === 'string' || typeof v === 'number')) fix('BAD_KIND', what + ' was blank: "' + def + '" is used.', true);
            return t;
        }
        W.perfs = list('perfs', 'p', function (x) {
            if (!(_fin(x.top_ft) && _fin(x.bot_ft) && x.top_ft >= 0 && x.bot_ft >= 0)) return null;
            var t = x.top_ft, b = x.bot_ft;
            if (b < t) { var z = t; t = b; b = z; fix('BAD_ORDER', 'A perforation interval had its bottom above its top: the two were swapped.'); }
            if (!(b > t)) return null;
            var p = { id: null, top_ft: t, bot_ft: b, spf: nonNeg(x.spf, 'The shot density of a perforation interval'), phase: nonNeg(x.phase, 'The phasing of a perforation interval'),
                      status: 'open', name: _tx(x.name, 80, 'The name of a perforation interval', fix) };
            if (_in(PERF_STATUS, x.status)) p.status = x.status; else if (!_blank(x.status)) fix('BAD_KIND', 'A perforation interval had an unknown status: open is used.');
            return p;
        }, 'top_ft');
        W.plugs = list('plugs', 'k', function (x) {
            if (!_in(PLUG_KINDS, x.kind) || !(_fin(x.top_ft) && x.top_ft >= 0)) return null;
            return { id: null, kind: x.kind, top_ft: x.top_ft, bot_ft: bottom(x, 'A plug'), name: _tx(x.name, 80, 'The name of a plug', fix), note: _tx(x.note, 300, 'The note of a plug', fix) };
        }, 'top_ft');
        W.forms = list('forms', 'f', function (x) {
            if (!(_fin(x.top_ft) && x.top_ft >= 0)) return null;
            return { id: null, name: named(x.name, 'Formation', 'The name of a formation') || 'Formation', top_ft: x.top_ft, bot_ft: bottom(x, 'A formation'), rock: _tx(x.rock, 24, 'The rock of a formation', fix) };
        }, 'top_ft');
        W.marks = list('marks', 'm', function (x) {
            if (!(_fin(x.md_ft) && x.md_ft >= 0)) return null;
            return { id: null, name: named(x.name, 'Mark', 'The name of a mark') || 'Mark', md_ft: x.md_ft };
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
            var l = { id: null, kind: x.kind, name: _tx(x.name, 80, 'The name of a line', fix), sid: x.sid, toRow: null, side: 'L', clamp: 'cross', ch: 1 };
            if (_in(LINE_SIDE, x.side)) l.side = x.side; else if (!_blank(x.side)) fix('BAD_KIND', 'A line had an unknown side: L is used.');
            if (_in(LINE_CLAMP, x.clamp)) l.clamp = x.clamp; else if (!_blank(x.clamp)) fix('BAD_KIND', 'A line had an unknown clamp: cross-coupling clamps are used.');
            if (_fin(x.ch) && x.ch >= 1 && Math.floor(x.ch) === x.ch) l.ch = x.ch; else if (!_blank(x.ch)) fix('BAD_LEN', 'A line had a channel count that is not a whole number of 1 or more: 1 is used.');
            LINE_NUM.forEach(function (k) { var v = _pos(x[k]); if (v !== null) l[k] = v; else if (!_blank(x[k])) fix('BAD_LEN', 'The ' + LINE_WORD[k] + ' of a line was not a number above 0 and was cleared.'); });
            if (l.od_in && l.id_in && !(l.id_in < l.od_in)) { delete l.id_in; fix('BAD_LEN', 'The inside diameter of a line was not smaller than its outside diameter and was cleared.'); }
            lineRows.push([l, r]);
            return l;
        }, null);

        // revisions (wave 1, lane L1): {rev, status, desc, by, date, snap}; a snapshot is kept as written (rev.issue made it from a normal
        // model). Assembly records belong to a later wave: kept as plain data.
        if (Array.isArray(M.revs)) {
            var labels = {};
            M.revs.forEach(function (x, i) {
                if (!_isObj(x)) { fix('BAD_KIND', 'An unreadable revision entry was dropped.'); return; }
                var what = 'Revision entry ' + (i + 1), rv = { rev: _tx(x.rev, 12, 'The label of ' + what.toLowerCase(), fix), status: 'Draft',
                    desc: _tx(x.desc, 300, 'The description of ' + what.toLowerCase(), fix), by: _tx(x.by, 40, 'The name of ' + what.toLowerCase(), fix),
                    date: _tx(x.date, 24, 'The date of ' + what.toLowerCase(), fix), snap: null };
                if (!rv.rev || labels[rv.rev.toUpperCase()]) { fix('BAD_KIND', what + ' had ' + (rv.rev ? 'a label used before' : 'no label') + ' and was dropped.'); return; }
                labels[rv.rev.toUpperCase()] = 1;
                if (_in(REV_STATUS, x.status)) rv.status = x.status; else if (!_blank(x.status)) fix('BAD_KIND', what + ' had an unknown status: Draft is used.');
                if (_isObj(x.snap) && Array.isArray(x.snap.strings)) rv.snap = clone(x.snap); else if (x.snap != null) fix('BAD_KIND', 'The snapshot of ' + what.toLowerCase() + ' was not readable and was dropped.');
                if (_isObj(x.client)) { var cl = cleanClient(x.client); if (cl) rv.client = cl; }      // the client and well details it was issued with
                Object.keys(x).forEach(function (k) { if (k !== 'client' && !_own(rv, k)) fix('BAD_KIND', what + ': the field "' + (FIELD_RE.test(k) ? k : '?') + '" is not known and was dropped.', true); });
                W.revs.push(rv);
            });
        } else if (M.revs != null) fix('BAD_KIND', 'The list "revs" was not a list and was cleared.');
        if (Array.isArray(M.asm)) { W.asm = clone(M.asm.filter(_isObj)); if (W.asm.length !== M.asm.length) fix('BAD_KIND', 'An unreadable assembly record was dropped.');
            // a record without a usable id is shown nowhere: it gets a new one, and is named
            var aid = {}, aMax = 0;
            W.asm.forEach(function (a) { if (typeof a.id === 'string' && /^a\d{1,9}$/.test(a.id)) aMax = Math.max(aMax, +a.id.slice(1)); });
            W.asm.forEach(function (a) {
                if (typeof a.id === 'string' && /^a\d{1,9}$/.test(a.id) && !aid[a.id]) { aid[a.id] = 1; return; }
                if (a.id == null) return;
                a.id = 'a' + (++aMax); aid[a.id] = 1;
                fix('BAD_KIND', 'The assembly record "' + (typeof a.name === 'string' && a.name.trim() ? a.name.trim().slice(0, 40) : 'without a name') + '" had an unusable id and got a new one.', true);
            });
        }
        else if (M.asm != null) fix('BAD_KIND', 'The list "asm" was not a list and was cleared.');
        // the next assembly record number (plan v2: never issued twice); missing in a record written before plan v2 = 1, without a word
        if (_fin(M.asmNext) && M.asmNext >= 1 && Math.floor(M.asmNext) === M.asmNext) W.asmNext = M.asmNext;
        else if (M.asmNext != null) fix('BAD_KIND', 'The next assembly record number was not a whole number of 1 or more: 1 is used.');
        if (Array.isArray(M.ignore)) {
            var seen = {};
            M.ignore.forEach(function (x) {
                if (typeof x !== 'string' || !x) { fix('BAD_KIND', 'A dismissed check that is not a check key was dropped.', true); return; }
                var k = x.slice(0, 120);
                if (k !== x) fix('BAD_LEN', 'A dismissed check key was longer than 120 characters and was cut.', true);
                if (seen[k]) { fix('BAD_KIND', 'A dismissed check was listed twice; one was dropped.', true); return; }
                seen[k] = 1; W.ignore.push(k);
            });
        } else if (M.ignore != null) fix('BAD_KIND', 'The list of dismissed checks was not a list and was cleared.');

        // ids for the items that had none (fixed order: strings and their rows first, then the lists)
        var next = (_fin(M.next) && M.next >= 1 && Math.floor(M.next) === M.next) ? M.next : 1;
        if (next <= maxN) { if (M.next != null) fix('BAD_KIND', 'The id counter was behind the ids in use and was moved up.'); next = maxN + 1; }
        else if (!_blank(M.next) && next !== M.next) fix('BAD_KIND', 'The id counter was not a whole number of 1 or more and was set again.');
        if (noId) fix('BAD_KIND', _plural(noId, 'item had', 'items had') + ' no id and got one.', true);
        pending.forEach(function (p) { p[0].id = p[1] + (next++); });
        lineRows.forEach(function (p) { p[0].toRow = p[1].id; });
        hostOf.forEach(function (p) { p[0].in = p[1].id; });                 // the host may have got a new id
        injRaw.forEach(function (p) { var j = _cleanInject(p[0], p[1], fix); if (j) p[0].inject = j; });
        W.next = next;
        return { M: W, fixes: fixes };
    }
    // the mark of an injection string (release 6.1): {set_psi: number | null} on a job string inside another one, else null (dropped, said)
    var LINE_WORD = { od_in: 'outside diameter', id_in: 'inside diameter', set_psi: 'valve setting' };
    function _cleanInject(s, x, fix) {
        var what = 'The injection string mark of "' + s.name + '"';
        if (!s.in || s.kind !== 'work') { fix('BAD_KIND', what + ' was cleared: it belongs to a job string inside a tubing string.'); return null; }
        if (!_isObj(x)) { fix('BAD_KIND', what + ' was not readable and was cleared.'); return null; }
        _block(x, what, fix, ['set_psi']);
        var p = _pos(x.set_psi);
        if (p === null && !_blank(x.set_psi)) fix('BAD_LEN', 'The valve setting of "' + s.name + '" was not a number above 0 and was cleared.');
        return { set_psi: p };
    }
    // the pairs [string, host] that hold: list = [string, the host's id in the record]. A pair whose host has a valid host itself is dropped, and so is
    // every string of a loop
    function _hosts(list, byRaw, fix) {
        var c = list.map(function (p) { return { s: p[0], h: byRaw[typeof p[1] + ':' + p[1]] || null, ok: null }; });
        function of(s) { return c.filter(function (x) { return x.s === s; })[0] || null; }
        function good(x) {
            if (x.ok !== null) return x.ok;
            if (!x.h || x.h === x.s || x.h.role !== 'tubing') return (x.ok = false);
            var up = of(x.h), k = up, seen = [];
            while (k && k !== x && seen.indexOf(k) === -1) { seen.push(k); k = k.h ? of(k.h) : null; }
            return (x.ok = k === x ? false : !(up && good(up)));             // k === x: a loop
        }
        return c.filter(function (x) {
            if (good(x)) return true;
            fix('BAD_KIND', '"' + x.s.name + '" was set inside ' + (!x.h ? 'a string that is not there' : (x.h === x.s ? 'itself' : '"' + x.h.name + '", which ' + (x.h.role !== 'tubing' ? 'is a casing string' : 'is inside another string'))) + ': it now stands on its own.');
            return false;
        }).map(function (x) { return [x.s, x.h]; });
    }
    function validate(M) {
        var n = normalize(M), errors = [], warnings = [];
        n.fixes.forEach(function (f) { (f.code === 'MERGED' || f.code === 'BAD_ORDER' || f.soft ? warnings : errors).push(f); });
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
    // nest(M) → {<sid>: {host, how:'in' | 'size'}}: which inner string is drawn inside which (plan section 19.4, R-NEST; one rule for both views). `in`
    // always wins. For the others the pipe rows decide: the largest OD of the string below the smallest ID of the host over the depths both
    // have, by more than 0.02 in; a long or a short string is never inside, nothing is inside a short string, and there is one level. Tool sizes play
    // no part, so entering one never moves a string. how 'size' is for the drawing (and the question INNER_ASK), nothing else
    var NEST_GAP_IN = 0.02;
    function nest(M) {
        var out = {}, a = [], holds = {};
        _strings(M).forEach(function (s, i) {
            if (!s || s.role !== 'tubing') return;
            var h = s.in ? _S(M, s.in) : null;
            if (h) { out[s.id] = { host: h.id, how: 'in' }; holds[h.id] = 1; }
            var d = s.top_ft, x = { s: s, i: i, top: s.top_ft, bot: 0, pipe: [], w: 0, sized: true };
            (Array.isArray(s.rows) ? s.rows : []).forEach(function (r) {
                var t = d; d += r.len_ft;
                if (!_isPipeRow(r)) return;
                var P = s.pipe || {}, od = _fin(r.od_in) ? r.od_in : P.od_in, id = _fin(r.id_in) ? r.id_in : P.id_in;
                if (!_fin(od)) x.sized = false; else if (od > x.w) x.w = od;
                x.pipe.push({ top: t, bot: d, od: _fin(od) ? od : null, id: _fin(id) ? id : null });
            });
            x.bot = d;
            if (x.pipe.length && x.bot > x.top + EPS) a.push(x);
        });
        a.sort(function (p, q) { return (q.w - p.w) || (p.i - q.i); });
        a.forEach(function (b, k) {
            if (out[b.s.id] || holds[b.s.id] || !b.sized || b.s.kind === 'long' || b.s.kind === 'short') return;
            for (var j = 0; j < k; j++) {
                var h = a[j], lo = Math.max(h.top, b.top), hi = Math.min(h.bot, b.bot), id = Infinity, w;
                if (out[h.s.id] || !h.sized || h.s.kind === 'short' || !(hi > lo + EPS) || b.top < h.top - EPS) continue;
                w = 0;
                h.pipe.forEach(function (p) { if (p.top < hi - EPS && p.bot > lo + EPS) id = p.id === null ? -1 : Math.min(id, p.id); });
                b.pipe.forEach(function (p) { if (p.top < hi - EPS && p.bot > lo + EPS && p.od > w) w = p.od; });
                if (_fin(id) && w > 0 && w < id - NEST_GAP_IN) { out[b.s.id] = { host: h.s.id, how: 'size' }; return; }
            }
        });
        return out;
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
                // measured joints as measured; else n − 1 joints of the joint length and the last one takes the remainder (flagged rem:true
                // when it is not a whole joint; plan section 14, L1). Without a joint length the run is shared out evenly.
                var t = d, jl = (!r.lens_ft && _fin(r.jt_ft) && r.jt_ft > 0 && r.len_ft - (n - 1) * r.jt_ft > EPS) ? r.jt_ft : null;
                for (var k = 0; k < n; k++) {
                    var len = r.lens_ft ? r.lens_ft[k] : (jl ? (k < n - 1 ? jl : r.len_ft - (n - 1) * jl) : r.len_ft / n);
                    line(t, len, k + 1);
                    if (jl && k === n - 1 && Math.abs(len - jl) > 0.005 * jl) out[out.length - 1].rem = true;
                    t += len;
                }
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
    // the spec of a pipe run or of S.pipe as one comparable text: kind, OD, ID, weight, grade, connection, joint length (blank = blank)
    function _specOf(x) { return JSON.stringify(SPEC_KEYS.map(function (k) { var v = x ? x[k] : null; return (v === undefined || v === null || v === '') ? null : v; })); }
    // the pipe of a string as its rows have it: the size, weight, grade and connection of the runs, the spec with the most length (review
    // engine-2). S.pipe is what new pipe is made of; the casing programme, the checks and the order of the strings read the rows
    var SIZE_KEYS = ['od_in', 'id_in', 'wt_ppf', 'grade', 'conn'];
    function _sizeKey(x) { return JSON.stringify(SIZE_KEYS.map(function (k) { var v = x ? x[k] : null; return (v === undefined || v === '') ? null : v; })); }
    function _mainRun(s) {
        var by = {}, best = null;
        s.rows.forEach(function (r) { if (!_isPipeRow(r) || !_fin(r.od_in)) return; var k = _sizeKey(r), e = by[k] = by[k] || { r: r, len: 0 }; e.len += r.len_ft; });
        Object.keys(by).forEach(function (k) { if (!best || by[k].len > best.len + EPS) best = by[k]; });
        return best ? best.r : null;
    }
    function mainPipe(s) {
        var P = (_isObj(s) && _isObj(s.pipe)) ? s.pipe : {}, r = (_isObj(s) && Array.isArray(s.rows)) ? _mainRun(s) : null, out = Object.assign({}, P);
        if (r) SIZE_KEYS.forEach(function (k) { out[k] = _own(r, k) && r[k] !== undefined ? r[k] : (k === 'grade' || k === 'conn' ? '' : null); });
        return out;
    }
    // the client and well details kept with a revision: plain texts, and a short fingerprint of the logo instead of the picture
    var CLIENT_KEYS = ['well', 'field', 'client', 'operator', 'rig', 'country', 'company'];
    function cleanClient(c) {
        if (!_isObj(c)) return null;
        var out = {}, t, h, i;
        CLIENT_KEYS.forEach(function (k) { t = _text(c[k], 120); if (t) out[k] = t; });
        if (typeof c.logo === 'string' && c.logo) {
            if (/^#[0-9a-z]{1,16}$/.test(c.logo)) out.logo = c.logo;
            else { for (h = 5381, i = 0; i < c.logo.length; i++) h = ((h * 33) ^ c.logo.charCodeAt(i)) >>> 0; out.logo = '#' + h.toString(36) + c.logo.length.toString(36); }
        }
        return out;
    }
    // a string whose pipe is in none of its runs any more takes the pipe of its main run
    function _follow(s) {
        if (!_isObj(s.pipe) || s.rows.some(function (r) { return _isPipeRow(r) && _sizeKey(r) === _sizeKey(s.pipe); })) return;
        var r = _mainRun(s); if (!r) return;
        s.pipe = _cleanPipe(Object.assign({}, mainPipe(s), _fin(r.jt_ft) ? { jt_ft: r.jt_ft } : {}));
    }
    // a row from an item spec ({kind, …} or a kind). Rule 7: nothing is invented; a pipe item takes S.pipe for what it does not say.
    // A placeholder length is said in a NOMINAL_LEN note that names the row (into `loc`, the tracker's list; D-p).
    function _makeRow(W, s, item, loc, o) {
        if (typeof item === 'string') item = { kind: item };
        if (!_isObj(item) || typeof item.kind !== 'string' || !KIND_RE.test(item.kind)) return { err: _fail('BAD_KIND', 'The item has no valid kind.') };
        var bad = null;
        if (_tooManyJoints(item.lens_ft)) return { err: _fail('TOO_BIG', 'A pipe run holds up to ' + MAX.joints + ' measured joints.') };
        if (item.len_ft != null && !(_fin(item.len_ft) && item.len_ft >= 0)) bad = 'The length must be a number of 0 or more.';
        else if (item.len_ft > MAX_ROW_FT + EPS) bad = 'A row is at most ' + _l(o, MAX_ROW_FT) + ' long.';
        if (item.lens_ft != null && !_cleanLens(item.lens_ft)) bad = 'Every measured joint needs a length above 0.';
        ROW_NUM.forEach(function (k) { if (item[k] != null && item[k] !== '' && _pos(item[k]) === null) bad = 'Field ' + k + ' must be a number above 0.'; });
        if (bad) return { err: _fail('BAD_LEN', bad) };
        var e = _entry(item.kind), pipe = _isPipeKind(item.kind), src = Object.assign({}, item, { len_ft: _fin(item.len_ft) ? item.len_ft : 0 });
        delete src.id;
        var r = _cleanRow(src, function () {});
        r.id = _newId(W, 'r');
        if (pipe) {
            // a pipe item takes S.pipe for what it does not say itself — but never the bore or weight of another size, and nothing of the
            // string's pipe when it is a pipe of another kind (drill collars in a drill-pipe string keep their own blank sizes, rule 7)
            var P = s.pipe || {}, other = _own(r, 'od_in') && _fin(P.od_in) && Math.abs(r.od_in - P.od_in) > 0.002;
            if (P.kind && r.kind !== P.kind) P = {};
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
                if (loc) loc.push({ code: 'NOMINAL_LEN', text: 'The length of ' + r.name + ' (' + _l(o, r.len_ft) + ') is a placeholder: enter the real length when it is known.', ids: [r.id] });
            }
        }
        return { row: r };
    }
    function _depthOk(md) { return _fin(md) && md >= 0; }
    function _badDepth() { return _fail('BAD_DEPTH', 'The depth must be a number of 0 or more.'); }

    // ── the give-and-take rule (plan v2 section 4.3, section 17; fixture D-a, D-f, D-g, D-p … D-s) ───────────────────────
    // Every operation that adds, removes or changes length runs on a tracker T: the mechanisms below change the rows, and _finish then
    // tidies the string (rule 8) and says what moved by comparing every row with where it was before (T.pos).
    function _mode(M, o) {
        if (o && (o.mode === 'fit' || o.mode === 'push')) return o.mode;
        return (_isObj(M) && _isObj(M.view) && M.view.keep === false) ? 'push' : 'fit';
    }
    function _T(W, s, mode, o) {
        var T = { W: W, s: s, mode: mode, o: o || {}, pos: {}, asked: {}, took: [], into: {}, merged: 0, loc: [], bot0: _bottom(s), expBot: null, reorder: false };
        var d = s.top_ft;
        s.rows.forEach(function (r) { T.pos[r.id] = [d, r.len_ft]; d += r.len_ft; });
        return T;
    }
    // rule 8 on the tracked string. A line that ended on a run that merged ends on the run it merged into (review B2); the merge is
    // remembered (T.into) so a note names the run a row became part of
    function _tidyT(T, sel) {
        var W = T.W, s = T.s;
        T.merged += _tidy(s, null, sel, T.o, function (a, b) {
            T.into[b.id] = a.id;
            (W.lines || []).forEach(function (l) { if (l && l.sid === s.id && l.toRow === b.id) l.toRow = a.id; });
        });
    }
    // rows were added or lengthened by L just above index i: the nearest free pipe run at i or below that is LONGER than L gives it
    // (TOOK). The rows between slide down; with no such run (or in mode push) the rows below move down. A measured run never gives.
    function _takeBelow(T, i, L) {
        if (T.mode !== 'fit' || !(L > EPS)) return;
        var rows = T.s.rows;
        for (var j = i; j < rows.length; j++) {
            if (_stretch(rows[j]) && rows[j].len_ft > L + EPS) { rows[j].len_ft -= L; T.took.push([rows[j].id, -L]); return; }
        }
    }
    // rows were removed or shortened by G at the gap above index g: the free run directly below takes it up, else the one directly above
    // (not for an edit, where that is the edited row itself), else the nearest free run below (the rows between slide up). None (or mode
    // push): the rows below move up. Never a run further above (D-f).
    function _giveTo(T, g, G, edit) {
        if (T.mode !== 'fit' || !(G > EPS)) return;
        var rows = T.s.rows, r = null, j;
        if (g < rows.length && _stretch(rows[g])) r = rows[g];
        else if (!edit && g > 0 && _stretch(rows[g - 1])) r = rows[g - 1];
        else for (j = g + 1; j < rows.length && !r; j++) if (_stretch(rows[j])) r = rows[j];
        if (r) r.len_ft += G;
    }
    // a list of rows in notes of at most 300 characters each: every row is named, a long list goes on in a note of the same code
    function _chunks(head, more, items, tail) {
        var out = [], cur = null;
        items.forEach(function (it) {
            if (cur && cur.text.length + 2 + it.text.length + tail.length > 298) { out.push(cur); cur = null; }
            if (!cur) cur = { text: (out.length ? more : head) + it.text, ids: [it.id] };
            else { cur.text += ', ' + it.text; cur.ids.push(it.id); }
        });
        if (cur) out.push(cur);
        out.forEach(function (c, k) { c.text = _clip(c.text + (k === out.length - 1 ? tail : '.')); });
        return out;
    }
    // the end of every tracked operation: rule 8, then the notes (D-a, D-p, D-q). Location notes (EXTENDED, SPLIT, SNAPPED, OCCUPIED,
    // NOMINAL_LEN) come from the mechanisms; MERGED, TOOK, SLID and PUSHED are made here from the rows as they are now, with each row's
    // length as it was before rule 8 merged runs (a run that moved and then took in the run below it is named with its own move: review F1)
    function _finish(T, sel) {
        var s = T.s, o = T.o, rows = s.rows, notes = [], k, len8 = {};
        var over = rows.filter(function (r) { return r.len_ft > MAX_ROW_FT + EPS && !(T.pos[r.id] && T.pos[r.id][1] >= r.len_ft - EPS); })[0];
        if (over) return _fail('BAD_LEN', _clip(over.name + ' would be ' + _l(o, over.len_ft) + ' long; a row is at most ' + _l(o, MAX_ROW_FT) + '.'));
        if ((s.role === 'casing' && !T.ownPipe) || T.follow) _follow(s);
        rows.forEach(function (r) { len8[r.id] = r.len_ft; });
        _tidyT(T, sel);
        function F(id) { var n = 0; while (_own(T.into, id) && n++ < 100000) id = T.into[id]; return id; }
        var idx = {}, tops = {}, d = s.top_ft;
        rows.forEach(function (r, i) { idx[r.id] = i; tops[r.id] = d; d += r.len_ft; });
        var bot1 = d, asked = {};
        Object.keys(T.asked).forEach(function (id) { asked[F(id)] = 1; });
        function ids(list) { var out = []; (list || []).forEach(function (id) { id = F(id); if (_own(idx, id) && out.indexOf(id) === -1) out.push(id); }); return out; }
        function rowName(id) { return _text(rows[idx[id]].name, 60) + ' (row ' + (idx[id] + 1) + ')'; }
        var nom = null;
        T.loc.forEach(function (n) {
            if (n.code === 'NOMINAL_LEN' && nom) { ids(n.ids).forEach(function (id) { if (nom.ids.indexOf(id) === -1) nom.ids.push(id); }); return; }
            var x = { code: n.code, text: _clip(n.text) };
            if (n.ids) x.ids = ids(n.ids);
            if (n.by !== undefined) x.by_ft = n.by;
            if (n.code === 'NOMINAL_LEN') nom = x;
            notes.push(x);
        });
        if (T.merged) {
            var surv = [];
            Object.keys(T.into).forEach(function (b) { var a = F(b); if (_own(idx, a) && surv.indexOf(a) === -1) surv.push(a); });
            surv.sort(function (p, q) { return idx[p] - idx[q]; });
            notes.push({ code: 'MERGED', text: surv.length > 1 ? (T.merged + surv.length) + ' pipe runs of the same pipe became ' + surv.length + '.'
                                                                : _plural(T.merged + 1, 'pipe run', 'pipe runs') + ' of the same pipe became one.', ids: surv });
        }
        // TOOK: the free runs that gave length, as they are now; not a run that merged with a row this operation put in (D-q)
        var took = {}, order = [];
        T.took.forEach(function (e) {
            var id = F(e[0]);
            if (!_own(idx, id) || asked[id]) return;
            if (!_own(took, id)) { took[id] = 0; order.push(id); }
            took[id] += e[1];
        });
        order.sort(function (p, q) { return idx[p] - idx[q]; }).forEach(function (id) {
            var by = took[id];
            if (!(Math.abs(by) > EPS)) return;
            notes.push({ code: 'TOOK', text: _clip(rowName(id) + ' gave ' + _l(o, Math.abs(by)) + ' so the rows below keep their depths; it is now ' + _l(o, rows[idx[id]].len_ft) + ' long.'),
                         ids: [id], by_ft: by });
        });
        // the rows that moved without being asked: before rule 8, the same length at another top (a run that gave or took up length did not
        // move). A merge keeps the top of the run that takes in the one below, so a run that moved and then merged is named with its own
        // move; a run that merged into a run that did not move is not (its survivor did not move; MERGED says it, D-a)
        var moved = [], byId = {};
        rows.forEach(function (r) {
            if (asked[r.id] || !_own(T.pos, r.id) || !_own(len8, r.id)) return;
            var p = T.pos[r.id], mv = tops[r.id] - p[0];
            if (Math.abs(len8[r.id] - p[1]) > EPS || !(Math.abs(mv) > EPS)) return;
            byId[r.id] = { id: r.id, mv: mv };
            moved.push(byId[r.id]);
        });
        // PUSHED = the trailing block that moved with the string bottom (mode push: every row that moved); SLID = every other row (D-a)
        var dBot = bot1 - T.bot0, push = {};
        if (T.mode === 'push' && !T.reorder) moved.forEach(function (m) { push[m.id] = 1; });
        else if (Math.abs(dBot) > EPS) {
            for (k = rows.length - 1; k >= 0; k--) {
                var m = byId[rows[k].id];
                if (!m || Math.abs(m.mv - dBot) > EPS) break;
                push[m.id] = 1;
            }
        }
        function groups(want) {
            var g = [];
            moved.forEach(function (m) {
                if (!!push[m.id] !== want) return;
                for (var j = 0; j < g.length; j++) if (Math.abs(g[j].mv - m.mv) <= EPS) { g[j].list.push(m); return; }
                g.push({ mv: m.mv, list: [m] });
            });
            return g;
        }
        groups(false).forEach(function (g) {
            var dir = g.mv > 0 ? 'down' : 'up', L = _l(o, Math.abs(g.mv));
            _chunks(_plural(g.list.length, 'row', 'rows') + ' slid ' + dir + ' by ' + L + ': ', 'Also slid ' + dir + ' by ' + L + ': ',
                    g.list.map(function (m) { return { id: m.id, text: rowName(m.id) + ' to ' + _d(o, tops[m.id]) }; }), '.')
                .forEach(function (c) { notes.push({ code: 'SLID', text: c.text, ids: c.ids, by_ft: g.mv }); });
        });
        var pg = groups(true), exp = T.expBot !== null ? T.expBot : T.bot0;
        pg.forEach(function (g) {
            var dir = g.mv > 0 ? 'down' : 'up', L = _l(o, Math.abs(g.mv));
            _chunks(_plural(g.list.length, 'row', 'rows') + ' moved ' + dir + ' by ' + L + ': ', 'Also moved ' + dir + ' by ' + L + ': ',
                    g.list.map(function (m) { return { id: m.id, text: rowName(m.id) + ' now at ' + _d(o, tops[m.id]) }; }), '. The string bottom is now at ' + _d(o, bot1) + '.')
                .forEach(function (c) { notes.push({ code: 'PUSHED', text: c.text, ids: c.ids, by_ft: g.mv }); });
        });
        if (!pg.length && Math.abs(bot1 - exp) > EPS) {
            notes.push({ code: 'PUSHED', text: 'The string bottom moved ' + (bot1 > exp ? 'down' : 'up') + ' by ' + _l(o, Math.abs(bot1 - exp)) + ' to ' + _d(o, bot1) + '.', ids: [], by_ft: bot1 - exp });
        }
        return _ok(T.W, sel, notes);
    }

    // the rule set of plan v2 section 4.3: puts `row` with its top at md on the tracked string; returns {err} or {}
    function _place(T, row, md) {
        var s = T.s, W = T.W, o = T.o, top = s.top_ft, bot0 = _bottom(s), L = row.len_ft, rows = s.rows;
        if (md < top - EPS) return { err: _fail('OUT_ABOVE', 'That depth (' + _d(o, md) + ') is above the top of ' + s.name + ' (' + _d(o, top) + ').') };
        if (md > bot0 + EPS) {                                               // rule 2 (D-b; plan section 17.2 (9))
            // the end items at the end of the string stay last: the pipe and the item go in above them, and they move down with the new
            // bottom (PUSHED names them). D-b applies to the last row above them.
            var e = _endStart(s), tail = 0, k;
            for (k = e; k < rows.length; k++) tail += rows[k].len_ft;
            var last = e > 0 ? rows[e - 1] : null, add = md - (bot0 - tail), under = '', over = '', ext;
            if (last && _stretch(last) && _specOf(last) === _specOf(s.pipe)) { last.len_ft += add; ext = last; }
            else {
                if (!_usablePipe(s)) return { err: _fail('NO_PIPE', s.name + ' ends at ' + _d(o, bot0) + ' and has no pipe set to extend it with. Set the string\u2019s pipe first.') };
                if (last && !_isPipeRow(last)) under = ' below ' + last.name;      // the row that ended the pipe no longer does: say so (WSB-M4)
                ext = _pipeRun(W, s, add); rows.splice(e, 0, ext); T.asked[ext.id] = 1; e++;
            }
            if (tail > 0) over = ' above ' + rows.slice(e).map(function (x) { return x.name; }).slice(0, 3).join(', ') + (rows.length - e > 3 ? ' and ' + (rows.length - e - 3) + ' more' : '');
            rows.splice(e, 0, row);
            T.loc.push({ code: 'EXTENDED', text: s.name + ' was extended with ' + _l(o, add) + ' of pipe' + under + over + ' to reach ' + _d(o, md) + '.', ids: [ext.id], by: add });
            T.expBot = md + L + tail;                                        // the bottom moved as asked: no PUSHED for it (the end items say theirs)
            return {};
        }
        var d = top, i, n = rows.length;
        for (i = 0; i < n; i++) {
            var r = rows[i], rt = d, rb = d + r.len_ft;
            if (md <= rt + EPS) break;                                       // on the boundary above row i (rule 5)
            if (md < rb - EPS) {                                             // strictly inside row i
                if (!_isPipeRow(r)) {                                        // rule 6: both depths in the note (plan v2)
                    T.loc.push({ code: 'OCCUPIED', text: 'That depth (' + _d(o, md) + ') is inside ' + r.name + ': placed below it at ' + _d(o, rb) + '.', ids: [row.id], by: rb - md });
                    i = i + 1; break;
                }
                return r.lens_ft ? _inMeasured(T, i, rt, row, md) : _inPipe(T, i, rt, rb, row, md);
            }
            d = rb;
        }
        rows.splice(i, 0, row);                                              // rule 5
        _takeBelow(T, i + 1, L);
        return {};
    }
    // rule 3: inside a free pipe run. The lower part gives first (TOOK while it stays); shorter than the item it is removed and the rest
    // of the length follows the rule (D-q). Mode push: the lower part and every row below move down.
    function _inPipe(T, i, rt, rb, row, md) {
        var s = T.s, o = T.o, r = s.rows[i], low = rb - md, L = row.len_ft, lower = clone(r);
        lower.id = _newId(T.W, 'r'); lower.len_ft = low; r.len_ft = md - rt;
        delete lower.serial;                                                 // a serial number is unique: it stays on the upper part (as duplicate does; m5)
        T.pos[lower.id] = [md, low];                                         // where the lower part was when it was cut off
        var text = 'The pipe run was split at ' + _d(o, md) + '.';
        if (T.mode === 'push') { s.rows.splice(i + 1, 0, row, lower); T.loc.push({ code: 'SPLIT', text: text, ids: [r.id, lower.id] }); return {}; }
        if (low > L + EPS) {
            lower.len_ft = low - L; s.rows.splice(i + 1, 0, row, lower); T.took.push([lower.id, -L]);
            T.loc.push({ code: 'SPLIT', text: text, ids: [r.id, lower.id] });
            return {};
        }
        s.rows.splice(i + 1, 0, row);                                        // the lower part is not longer than the item: it is used up
        delete T.pos[lower.id];
        var rest = L - low;
        T.loc.push({ code: 'SPLIT', text: 'The pipe run was split at ' + _d(o, md) + '; the ' + _l(o, low) + ' of it below that depth ' +
            (rest > EPS ? 'went to ' + row.name + ', and the rest of its length came from further down.' : 'were taken by ' + row.name + '.'), ids: [r.id] });
        _takeBelow(T, i + 2, rest);
        return {};
    }
    // rule 4: inside a run with measured joints — the joint boundary nearest md (a tie goes to the upper one); the rule from there. A
    // measured run never gives: its lower part slides with the rows below (SNAPPED carries both depths; D-d)
    function _inMeasured(T, i, rt, row, md) {
        var s = T.s, o = T.o, r = s.rows[i], lens = r.lens_ft, n = lens.length, b = rt, bestK = 0, bestD = Math.abs(rt - md), k, at;
        for (k = 1; k <= n; k++) { b += lens[k - 1]; var dist = Math.abs(b - md); if (dist < bestD - 1e-9) { bestD = dist; bestK = k; } }
        var landed = rt; for (k = 0; k < bestK; k++) landed += lens[k];
        if (Math.abs(landed - md) > EPS) T.loc.push({ code: 'SNAPPED', text: 'This pipe run has measured joints: asked for ' + _d(o, md) + ', placed at the nearest joint end, ' + _d(o, landed) + '.', ids: [row.id], by: landed - md });
        if (bestK === 0) { s.rows.splice(i, 0, row); at = i + 1; }
        else if (bestK === n) { s.rows.splice(i + 1, 0, row); at = i + 2; }
        else {
            var lower = clone(r);
            lower.id = _newId(T.W, 'r'); lower.lens_ft = lens.slice(bestK); r.lens_ft = lens.slice(0, bestK); delete lower.serial;
            r.len_ft = landed - rt; lower.len_ft = b - landed;                 // b = the run bottom after the loop above
            T.pos[lower.id] = [landed, lower.len_ft];
            s.rows.splice(i + 1, 0, row, lower); at = i + 2;
        }
        _takeBelow(T, at, row.len_ft);
        return {};
    }

    function placeAt(M, sid, item, md, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        if (!_depthOk(md)) return _badDepth();
        var T = _T(w.W, w.s, _mode(M, o), o), mk = _makeRow(w.W, w.s, item, T.loc, o); if (mk.err) return mk.err;
        T.asked[mk.row.id] = 1;
        var r = _place(T, mk.row, md); if (r.err) return r.err;
        return _finish(T, [mk.row.id]);
    }
    function insertRow(M, sid, i, row, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var n = w.s.rows.length;
        if (!(_fin(i) && Math.floor(i) === i && i >= 0 && i <= n)) return _fail('BAD_ORDER', 'A row can be inserted at position 1 to ' + (n + 1) + ' of this string.');
        var T = _T(w.W, w.s, _mode(M, o), o), mk = _makeRow(w.W, w.s, row, T.loc, o); if (mk.err) return mk.err;
        w.s.rows.splice(i, 0, mk.row); T.asked[mk.row.id] = 1;
        _takeBelow(T, i + 1, mk.row.len_ft);
        return _finish(T, [mk.row.id]);
    }
    function appendRow(M, sid, row, o) { var s = _S(M, sid); return s ? insertRow(M, sid, s.rows.length, row, o) : _noString(sid); }
    // moveTo = deleteRows (fit) then placeAt (fit), whatever the mode: a move keeps the depths of the other rows (plan v2 4.3; D-r)
    function moveTo(M, sid, rowId, md, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var i = _rowIndex(w.s, rowId); if (i === -1) return _noRow(rowId);
        if (!_depthOk(md)) return _badDepth();
        var row = w.s.rows[i];
        // a run of pipe fills the space between other rows: it has no depth of its own to move to (WSB-B1, D-n)
        if (_isPipeRow(row)) return _fail('BAD_KIND', row.name + ' is a run of pipe: it fills the space between other rows and is not moved to a depth. Change its length, or move the rows around it.');
        if (md < w.s.top_ft - EPS) return _fail('OUT_ABOVE', 'That depth (' + _d(o, md) + ') is above the top of ' + w.s.name + ' (' + _d(o, w.s.top_ft) + ').');
        var T = _T(w.W, w.s, 'fit', o), sel = [row.id];
        T.asked[row.id] = 1;
        w.s.rows.splice(i, 1);
        _giveTo(T, i, row.len_ft, false);
        _tidyT(T, sel);
        var r = _place(T, row, md); if (r.err) return r.err;
        return _finish(T, sel);
    }
    // moveItem: a move as the page and the command box make it. An item that can only end a string (an entry guide, a shoe) and does end it, moved up, takes the end
    // of the string with it: on its own it would leave bare pipe below it (flow2-6). Where the pipe above it is too short for that, and for every other row: moveTo
    function moveItem(M, sid, rowId, md, o) {
        var s = _isObj(M) && Array.isArray(M.strings) ? _S(M, sid) : null, i = s ? _rowIndex(s, rowId) : -1, e = i > 0 && i === s.rows.length - 1 ? _entry(s.rows[i].kind) : null, r;
        if (e && e.end === 'bot' && _depthOk(md) && md < _bottom(s) - s.rows[i].len_ft - EPS && md > s.top_ft + EPS) {
            r = setBottom(M, sid, md + s.rows[i].len_ft, o);
            if (r.ok) { r.sel = [rowId]; return r; }
        }
        return moveTo(M, sid, rowId, md, o);
    }
    function _ids(ids) { return (Array.isArray(ids) ? ids : [ids]).filter(function (x, i, a) { return typeof x === 'string' && a.indexOf(x) === i; }); }
    // moveBy only re-orders: the string length does not change; the rows it passes slide (D-a)
    function moveBy(M, sid, ids, n, o) {
        var w = _open(M, sid); if (w.err) return w.err;
        var list = _ids(ids), rows = w.s.rows, k, i;
        if (!list.length) return _noRow('');
        for (k = 0; k < list.length; k++) if (_rowIndex(w.s, list[k]) === -1) return _noRow(list[k]);
        if (!(_fin(n) && Math.floor(n) === n)) return _fail('BAD_ORDER', 'Rows move by a whole number of places.');
        var steps = Math.abs(n), down = n > 0, pick = {}, T = _T(w.W, w.s, 'fit', o);
        T.reorder = true;
        list.forEach(function (id) { pick[id] = 1; T.asked[id] = 1; });
        for (k = 0; k < steps; k++) {                                        // one place at a time; a row at the end of the string stays
            if (down) { for (i = rows.length - 2; i >= 0; i--) if (pick[rows[i].id] && !pick[rows[i + 1].id]) { var a = rows[i]; rows[i] = rows[i + 1]; rows[i + 1] = a; } }
            else for (i = 1; i < rows.length; i++) if (pick[rows[i].id] && !pick[rows[i - 1].id]) { var b = rows[i]; rows[i] = rows[i - 1]; rows[i - 1] = b; }
        }
        return _finish(T, list.slice());
    }
    // deleteRows(M, sid, ids, {mode}) ({keepDepths: true | false} is read as fit | push): each block of neighbouring rows is one gap,
    // the lowest block first (D-f)
    function deleteRows(M, sid, ids, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var list = _ids(ids), k;
        if (!list.length) return _noRow('');
        for (k = 0; k < list.length; k++) if (_rowIndex(w.s, list[k]) === -1) return _noRow(list[k]);
        var mode = (o.mode === 'fit' || o.mode === 'push') ? o.mode : (typeof o.keepDepths === 'boolean' ? (o.keepDepths ? 'fit' : 'push') : _mode(M, null));
        var T = _T(w.W, w.s, mode, o), rows = w.s.rows, blocks = [];
        list.map(function (id) { return _rowIndex(w.s, id); }).sort(function (a, b) { return a - b; }).forEach(function (i) {
            var bl = blocks[blocks.length - 1];
            if (bl && bl[1] === i - 1) bl[1] = i; else blocks.push([i, i]);
        });
        for (k = blocks.length - 1; k >= 0; k--) {
            var a = blocks[k][0], b = blocks[k][1], G = 0, j;
            for (j = a; j <= b; j++) G += rows[j].len_ft;
            rows.splice(a, b - a + 1);
            _giveTo(T, a, G, false);
        }
        return _finish(T, []);
    }
    function duplicate(M, sid, ids, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var list = _ids(ids), k, last = -1, copies = [], L = 0;
        if (!list.length) return _noRow('');
        for (k = 0; k < list.length; k++) if (_rowIndex(w.s, list[k]) === -1) return _noRow(list[k]);
        var T = _T(w.W, w.s, _mode(M, o), o);
        w.s.rows.forEach(function (r, i) {
            if (list.indexOf(r.id) === -1) return;
            var c = clone(r); c.id = _newId(w.W, 'r'); delete c.serial;      // a serial number is unique: the copy starts without one
            copies.push(c); last = i;
        });
        Array.prototype.splice.apply(w.s.rows, [last + 1, 0].concat(copies));
        copies.forEach(function (c) { T.asked[c.id] = 1; L += c.len_ft; });
        _takeBelow(T, last + 1 + copies.length, L);
        return _finish(T, copies.map(function (c) { return c.id; }));
    }
    // a new length, joint count or set of measured joints: the difference follows the rule (D-s); a new joint length re-derives the count
    function updateRow(M, sid, rowId, patch, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var i = _rowIndex(w.s, rowId); if (i === -1) return _noRow(rowId);
        if (!_isObj(patch)) return _fail('BAD_KIND', 'Nothing to change.');
        var r = w.s.rows[i], bad = null, hasLen = _own(patch, 'len_ft') && patch.len_ft != null, len0 = r.len_ft;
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
        var T = _T(w.W, w.s, _mode(M, o), o);
        T.follow = _isPipeRow(r) && _sizeKey(r) === _sizeKey(w.s.pipe);
        Object.keys(patch).forEach(function (k) {
            if (k === 'id') return;
            var v = patch[k];
            if (v === null || v === undefined || v === '' || (k === 'lenNom' && v !== true) || (Array.isArray(v) && !v.length)) { if (k !== 'kind' && k !== 'name' && k !== 'len_ft') delete r[k]; return; }
            r[k] = Array.isArray(v) ? v.slice() : v;
        });
        if (_own(patch, 'name') && !_text(patch.name, 80)) r.name = _kindName(r.kind);
        if (hasLen && !_own(patch, 'lenNom')) delete r.lenNom;                // a real length was entered
        if (r.lens_ft) { var tot = 0; r.lens_ft.forEach(function (x) { tot += x; }); r.len_ft = tot; }      // measured joints: the length is their sum
        else if (_isPipeRow(r) && !hasLen && _own(patch, 'count') && _fin(r.count) && _fin(r.jt_ft)) r.len_ft = r.count * r.jt_ft;   // "82 joints": the length follows
        T.asked[r.id] = 1;
        var dL = r.len_ft - len0;
        if (dL > EPS) _takeBelow(T, i + 1, dL);
        else if (dL < -EPS) _giveTo(T, i + 1, -dL, true);
        return _finish(T, [r.id]);
    }
    // the rows in the way of a bottom that cannot be reached: down to run p (the last free run, else the last pipe run; -1 = no pipe
    // row), the rows that lie wholly below E (= md less the length of the rows below p, which move with the bottom), and the rows that
    // straddle E and are not a free run (D-g)
    function _wouldCut(s, md, p, o) {
        var rows = s.rows, tail = 0, i, d = s.top_ft, tops = [], last = p >= 0 ? p : rows.length - 1, cut = [];
        rows.forEach(function (r) { tops.push(d); d += r.len_ft; });
        for (i = last + 1; i < rows.length; i++) tail += rows[i].len_ft;
        var E = md - tail;
        for (i = 0; i <= last; i++) {
            var t = tops[i], b = t + rows[i].len_ft;
            if (t >= E - EPS || (b > E + EPS && !_stretch(rows[i]))) cut.push(rows[i]);
        }
        return _fail('WOULD_CUT', 'Moving the bottom of ' + s.name + ' to ' + _d(o, md) + ' would cut through ' + cut.slice(0, 4).map(function (r) { return r.name; }).join(', ') +
                     (cut.length > 4 ? ' and ' + (cut.length - 4) + ' more' : '') + '. Move or delete ' + (cut.length === 1 ? 'it' : 'them') + ' first.', { rows: cut.map(function (r) { return r.id; }) });
    }
    // setBottom: the LAST free pipe run above the end assembly (the end items; on casing the shoe track, _endStart) is lengthened or
    // shortened so the string bottom is md; the rows below it move with the bottom (PUSHED). Shorter than EPS → WOULD_CUT. No free run:
    // lengthening adds a run of S.pipe after the last pipe run above the end assembly (directly above the end assembly when there is none;
    // an empty string gets its first run), shortening is WOULD_CUT (measured joints never give; D-g)
    function setBottom(M, sid, md, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var s = w.s, rows = s.rows, i;
        if (!_depthOk(md) || md < s.top_ft - EPS) return _fail('BAD_DEPTH', 'The bottom of ' + s.name + ' cannot be above its top (' + _d(o, s.top_ft) + ').');
        var T = _T(w.W, s, 'fit', o), delta = md - T.bot0, p = -1, q = -1, e = _endStart(s);
        for (i = e - 1; i >= 0; i--) { if (p < 0 && _stretch(rows[i])) p = i; if (q < 0 && _isPipeRow(rows[i])) q = i; }
        T.expBot = md;
        if (Math.abs(delta) <= EPS) return _ok(w.W, p >= 0 ? [rows[p].id] : [], []);
        if (delta > 0) { var meet = _longer(w.W, s, delta, o); if (meet) return meet; }
        if (p >= 0) {
            var nl = rows[p].len_ft + delta;
            if (!(nl > EPS)) return _wouldCut(s, md, p, o);
            rows[p].len_ft = nl; T.asked[rows[p].id] = 1;
            return _finish(T, [rows[p].id]);
        }
        if (delta < 0) return _wouldCut(s, md, q >= 0 ? q : e - 1, o);
        if (!_usablePipe(s)) return _fail('NO_PIPE', s.name + ' has no pipe set to extend it with. Set the string\u2019s pipe first.');
        var run = _pipeRun(w.W, s, delta);
        rows.splice(q >= 0 ? q + 1 : e, 0, run); T.asked[run.id] = 1;
        return _finish(T, [run.id]);
    }
    // the end of a string inside the tubing: what ends it (nipple, short joint, shoe) stays together, so the deepest free run longer than 2.5 joints gives or takes the
    // length and everything below that run moves with the end; tools above it stay. The same for a string whose tubing was removed (it still starts with its hang-off).
    // No such run, or any other string on its own: setBottom (plan section 19.16)
    function setEnd(M, sid, md, o) {
        o = o || {};
        var s = _S(M, sid), k = -1, i, r, d;
        if (!s || !(s.in || (s.role === 'tubing' && s.rows[0] && (s.rows[0].kind === 'hangpack' || s.rows[0].kind === 'hangslip'))) || !_depthOk(md) || !(md > s.top_ft + EPS)) return setBottom(M, sid, md, o);
        for (i = s.rows.length - 1; i >= 0 && k < 0; i--) { r = s.rows[i]; if (_stretch(r) && r.len_ft > 2.5 * (_fin(r.jt_ft) ? r.jt_ft : 31)) k = i; }
        d = md - s.top_ft - s.rows.reduce(function (a, x) { return a + x.len_ft; }, 0);
        if (k < 0 || Math.abs(d) <= EPS) return setBottom(M, sid, md, o);
        r = s.rows[k];
        if (d > 0) { var meet = _longer(M, s, d, o); if (meet) return meet; }
        if (!(r.len_ft + d > EPS)) return _fail('WOULD_CUT', 'An end at ' + _d(o, md) + ' would cut through ' + r.name + ' (row ' + (k + 1) + ') of ' + s.name + '. Pull the string and run it again to that depth, or move its rows first.', { rows: s.rows.slice(0, k + 1).map(function (x) { return x.id; }) });
        return updateRow(M, sid, r.id, { len_ft: r.len_ft + d }, { mode: 'push', fmt: o.fmt });
    }
    function addJoints(M, sid, refId, where, n, spec, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var s = w.s, i = refId == null ? (where === 'above' ? 0 : s.rows.length - 1) : _rowIndex(s, refId);
        if (refId != null && i === -1) return _noRow(refId);
        spec = _isObj(spec) ? spec : {};
        var kind = (typeof spec.kind === 'string' && spec.kind) ? spec.kind : (s.pipe ? s.pipe.kind : '');
        if (!_isPipeKind(kind)) return _fail('NO_PIPE', s.name + ' has no pipe set. Set the string\u2019s pipe first, or say which pipe to add.');
        if (!spec.lens_ft && !(_fin(n) && n >= 1 && Math.floor(n) === n)) return _fail('BAD_LEN', 'The number of joints must be a whole number of 1 or more.');
        var item = Object.assign({}, spec, { kind: kind });
        if (!spec.lens_ft) { item.count = n; delete item.len_ft; }
        var T = _T(w.W, s, _mode(M, o), o), mk = _makeRow(w.W, s, item, T.loc, o); if (mk.err) return mk.err;
        var at = where === 'above' ? Math.max(i, 0) : i + 1;
        s.rows.splice(at, 0, mk.row); T.asked[mk.row.id] = 1;
        _takeBelow(T, at + 1, mk.row.len_ft);
        return _finish(T, [mk.row.id]);
    }
    function group(M, sid, ids, tag) {
        var w = _open(M, sid); if (w.err) return w.err;
        var list = _ids(ids), k;
        if (!list.length) return _noRow('');
        for (k = 0; k < list.length; k++) if (_rowIndex(w.s, list[k]) === -1) return _noRow(list[k]);
        var t = _text(tag, 40) || _newId(w.W, 'g'), T = _T(w.W, w.s, 'fit', null);
        w.s.rows.forEach(function (r) { if (list.indexOf(r.id) !== -1) r.grp = t; });
        return _finish(T, list.slice());
    }
    function ungroup(M, sid, tag) {
        var w = _open(M, sid); if (w.err) return w.err;
        var sel = [], T = _T(w.W, w.s, 'fit', null);
        w.s.rows.forEach(function (r) { if (r.grp && r.grp === tag) { delete r.grp; sel.push(r.id); } });
        if (!sel.length) return _noRow(tag);
        return _finish(T, sel);
    }
    function insertAssembly(M, sid, i, rows, tag, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var n = w.s.rows.length, made = [], k, L = 0;
        if (!(_fin(i) && Math.floor(i) === i && i >= 0 && i <= n)) return _fail('BAD_ORDER', 'An assembly can be inserted at position 1 to ' + (n + 1) + ' of this string.');
        if (!Array.isArray(rows) || !rows.length) return _fail('BAD_KIND', 'The assembly has no rows.');
        var t = _text(tag, 40) || _newId(w.W, 'g'), T = _T(w.W, w.s, _mode(M, o), o);
        for (k = 0; k < rows.length; k++) { var mk = _makeRow(w.W, w.s, rows[k], T.loc, o); if (mk.err) return mk.err; mk.row.grp = t; made.push(mk.row); }
        Array.prototype.splice.apply(w.s.rows, [i, 0].concat(made));
        made.forEach(function (r) { T.asked[r.id] = 1; L += r.len_ft; });
        _takeBelow(T, i + made.length, L);
        return _finish(T, made.map(function (r) { return r.id; }));
    }
    // codes(M) → {<rowId>: code}: the entry's abbr, else the initials of its name (of the kind for an unknown one), + an ordinal that
    // counts per code; a hyphen before the ordinal when the code ends in a digit. Unique in the well: the inner strings of a dual
    // well count on from one to the next, so LN1 and LN2 are two nipples whatever string they are on (plan 17.7), and so do the casing strings (17.8)
    function _initials(t) { return String(t || '').split(/[^A-Za-z0-9]+/).filter(Boolean).map(function (x) { return x.charAt(0).toUpperCase(); }).join('').slice(0, 6); }
    function _codeBase(r) {
        var e = _entry(r.kind), a = (e && typeof e.abbr === 'string') ? e.abbr.replace(/[^A-Za-z0-9]/g, '').slice(0, 8) : '';
        return a || _initials(e && e.name ? e.name : r.kind) || 'X';
    }
    function codes(M) {
        var out = {}, inner = {}, casing = {};
        _strings(M).forEach(function (s) {
            var per = s.role === 'tubing' ? inner : casing;
            (Array.isArray(s.rows) ? s.rows : []).forEach(function (r) {
                if (!_isObj(r) || typeof r.id !== 'string') return;
                var b = _codeBase(r), n = per[b] = (per[b] || 0) + 1;
                out[r.id] = b + (/[0-9]$/.test(b) ? '-' : '') + n;
            });
        });
        return out;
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
            if (_isObj(p.pipe) && p.pipe.kind != null && p.pipe.kind !== '' && !(typeof p.pipe.kind === 'string' && KIND_RE.test(p.pipe.kind))) return _fail('BAD_KIND', 'The pipe has no valid kind.');
            s.pipe = _cleanPipe(Object.assign({}, s.pipe || {}, p.pipe || {}));
        }
        if (role === 'casing') {
            if (_own(p, 'hole_in')) { if (p.hole_in != null && p.hole_in !== '' && _pos(p.hole_in) === null) return _fail('BAD_LEN', 'The hole size must be a number above 0.'); s.hole_in = _pos(p.hole_in); }
            if (_own(p, 'toc_ft')) { if (p.toc_ft != null && p.toc_ft !== '' && _nonNeg(p.toc_ft) === null) return _badDepth(); s.toc_ft = _nonNeg(p.toc_ft); }
        }
        return null;
    }
    // the pipe-table type of a pipe kind (WTS_schem_lib.pipeSpec): a liner run is looked up in the liner rows
    function _tubType(kind) { return kind === 'liner' ? 'liner' : (kind === 'tubing' ? 'tubing' : 'casing'); }
    function _tableOn() { var T = G.WTS_tubulars; return !!(T && typeof T.list === 'function'); }
    // the spec of a section of a string (plan section 14, L1: a second weight section, a tapered string): the string's pipe, with the
    // section's own fields over it. A size or weight other than the pipe's never takes its bore or weight (rule 7): with an OD and a weight
    // the bore comes from the pipe table, with an OD alone only when that size has one weight; otherwise the field stays blank.
    function _sectionSpec(P, sec) {
        var sp = {}, L = _lib();
        SPEC_KEYS.forEach(function (k) { sp[k] = P[k]; });
        if (typeof sec.kind === 'string' && sec.kind) sp.kind = sec.kind;
        var od = _pos(sec.od_in), wt = _pos(sec.wt_ppf), id = _pos(sec.id_in);
        var newOd = od !== null && !(_fin(P.od_in) && Math.abs(od - P.od_in) <= 0.002), newWt = wt !== null && !(_fin(P.wt_ppf) && Math.abs(wt - P.wt_ppf) <= 1e-9);
        if (newOd || newWt) {
            if (od !== null) sp.od_in = od;
            var t = (L && typeof L.pipeSpec === 'function' && _fin(sp.od_in)) ? L.pipeSpec(sp.od_in, wt, _tubType(sp.kind)) : null;
            sp.wt_ppf = wt !== null ? wt : (t && _fin(t.wt_ppf) ? t.wt_ppf : null);
            sp.id_in = id !== null ? id : (t && _fin(t.id_in) ? t.id_in : null);
        } else if (id !== null) sp.id_in = id;
        ['grade', 'conn'].forEach(function (k) { if (typeof sec[k] === 'string' && sec[k].trim()) sp[k] = _text(sec[k], 24); });
        if (_pos(sec.jt_ft) !== null) sp.jt_ft = sec.jt_ft;
        return sp;
    }
    // a row of a section: a pipe run of the spec, or (a kind that is not pipe, such as a slotted section) one row of that kind
    function _sectionRow(W, sp, len, sec) {
        var r = { id: _newId(W, 'r'), kind: sp.kind, name: _text(sec.name, 80) || _kindName(sp.kind), len_ft: len };
        SPEC_KEYS.forEach(function (k) { if (k !== 'kind' && sp[k] !== null && sp[k] !== '' && sp[k] !== undefined) r[k] = sp[k]; });
        return r;
    }
    // the catalogue's crossover: the first entry drawn with the crossover symbol (else the kind 'xover')
    function _xoverKind() {
        var L = _lib(), E = L && L.ENTRIES;
        if (_isObj(E)) { if (_isObj(E.xover)) return 'xover'; var k = Object.keys(E).filter(function (x) { return E[x] && E[x].sym === 'xover'; })[0]; if (k) return k; }
        return 'xover';
    }
    // addString(M, spec, o): spec = {role, kind, name, top_ft, pipe, hole_in, toc_ft, bot_ft, sections}. sections = [{to_ft, kind?, od_in?,
    // id_in?, wt_ppf?, grade?, conn?, jt_ft?, name?}] from the top down, each down to its to_ft: a second weight section is another pipe run of
    // the same string; a section of another OD is a tapered string and gets a crossover row at its top (a placeholder length, taken out of
    // the section below it, so every section bottom stays where it was asked; NOMINAL_LEN says so). bot_ft = one section of the string's pipe.
    function addString(M, spec, o) {
        o = o || {};
        var W = _model(M); if (!W) return _noModel();
        if (!_isObj(spec) || !_own(KINDS, spec.role)) return _fail('BAD_KIND', 'A string is either casing or tubing.');
        if (W.strings.length >= MAX.strings) return _fail('TOO_BIG', 'A schematic holds up to ' + MAX.strings + ' strings.');
        var s = { id: _newId(W, 's'), role: spec.role, kind: spec.role === 'casing' ? 'production' : 'tubing', name: '', top_ft: 0, pipe: _cleanPipe(null), hole_in: null, toc_ft: null, rows: [] };
        var err = _stringPatch(s, spec, spec.role, o); if (err) return err;
        if (!s.name) s.name = STRING_NAME[s.kind];
        W.strings.push(s);
        var notes = [], secs = spec.sections;
        if (secs != null) {
            if (!Array.isArray(secs) || !secs.length) return _fail('BAD_KIND', 'The sections of a string are a list with at least one section.');
            if (secs.length > 40) return _fail('TOO_BIG', 'A string is added with up to 40 sections.');
            var d = s.top_ft, prevOd = null, k;
            for (k = 0; k < secs.length; k++) {
                var sec = secs[k];
                if (!_isObj(sec) || !_fin(sec.to_ft) || !(sec.to_ft > d + EPS)) return _fail('BAD_ORDER', 'Section ' + (k + 1) + ' of ' + s.name + ' must end below ' + _d(o, d) + '.');
                var bad = null;
                PIPE_NUM.forEach(function (f) { if (sec[f] != null && sec[f] !== '' && _pos(sec[f]) === null) bad = f; });
                if (bad) return _fail('BAD_LEN', 'Field ' + bad + ' of section ' + (k + 1) + ' must be a number above 0.');
                if (sec.kind != null && !(typeof sec.kind === 'string' && KIND_RE.test(sec.kind))) return _fail('BAD_KIND', 'Section ' + (k + 1) + ' has no valid kind.');
                var sp = _sectionSpec(s.pipe, sec), len = sec.to_ft - d;
                if (!sp.kind) return _fail('NO_PIPE', 'Say which pipe section ' + (k + 1) + ' of ' + s.name + ' is made of.');
                if (k > 0 && _fin(prevOd) && _fin(sp.od_in) && Math.abs(prevOd - sp.od_in) > 0.002) {
                    var loc = [], mk = _makeRow(W, s, { kind: _xoverKind() }, loc, o); if (mk.err) return mk.err;
                    if (!(len > mk.row.len_ft + EPS)) return _fail('BAD_LEN', 'Section ' + (k + 1) + ' of ' + s.name + ' is too short for the crossover above it (' + _l(o, mk.row.len_ft) + ').');
                    s.rows.push(mk.row); len -= mk.row.len_ft;
                    loc.forEach(function (n) { notes.push({ code: n.code, text: _clip(n.text), ids: n.ids }); });
                }
                s.rows.push(_sectionRow(W, sp, len, sec));
                if (_fin(sp.od_in)) prevOd = sp.od_in;
                d = sec.to_ft;
            }
            if (spec.bot_ft != null && !(_fin(spec.bot_ft) && Math.abs(spec.bot_ft - d) <= EPS)) return _fail('BAD_ORDER', 'The bottom of ' + s.name + ' is the bottom of its last section (' + _d(o, d) + ').');
            _tidy(s, notes, null, o);
        } else if (spec.bot_ft != null) {
            if (!(_fin(spec.bot_ft) && spec.bot_ft > s.top_ft + EPS)) return _fail('BAD_ORDER', 'The bottom of a string must be below its top.');
            if (!_usablePipe(s)) return _fail('NO_PIPE', 'Say which pipe ' + s.name + ' is made of to give it a bottom.');
            s.rows.push(_pipeRun(W, s, spec.bot_ft - s.top_ft)); _tidy(s, notes, null, o);
        }
        if (!_blank(spec.inject)) { var bad3 = _injectBad(s, spec.inject, spec.in, s.kind); if (bad3) return bad3; s.inject = _injectOf(spec.inject); }
        if (!_blank(spec.in)) { var bad2 = _inBad(W, s, spec.in, o); if (bad2) return bad2; s.in = spec.in; }
        return _ok(W, [s.id], notes);
    }
    // the mark of an injection string x on a string of that host and kind: a refusal, or null
    function _injectBad(s, x, host, kind) {
        if (!_isObj(x)) return _fail('BAD_KIND', 'An injection string is marked by {set_psi}, the opening pressure of the valve at its end or null.');
        if (s.role !== 'tubing' || _blank(host) || kind !== 'work') return _fail('BAD_KIND', (_text(s.name, 80) || 'The string') + ': an injection string is a job string inside a tubing string. Take the injection mark off first, or keep it that way.');
        return _blank(x.set_psi) || _pos(x.set_psi) !== null ? null : _fail('BAD_LEN', 'The valve setting must be a number above 0, or blank.');
    }
    function _injectOf(x) { return { set_psi: _pos(x.set_psi) }; }
    // ── a string inside another one (plan section 19) ─────────────────────────────────────────────────────────────────────────────
    // _inBad(W, s, hid, o, look) → a refusal, or null when s may be inside the string hid. s is judged as it stands in W. look: what the change touches
    // ({top, bot, kind}; absent = everything): a string that broke a rule in an old record can still be renamed
    function _holds(W, sid) { return _strings(W).filter(function (x) { return x.in === sid; }); }
    function _inBad(W, s, hid, o, look) {
        var h = _S(W, hid), all = !look, top = s.top_ft, bot = _bottom(s);
        look = look || {};
        if (!h) return _noString(hid);
        if (s.role === 'casing') return _fail('BAD_KIND', 'A string inside another one is a tubing or a work string.');
        if (all && (h.role === 'casing' || h.id === s.id || h.in || _holds(W, s.id).length)) return _fail('BAD_KIND', s.name + ' can hang inside a tubing or work string that is not inside another one.');
        if ((all || look.kind) && (s.kind === 'long' || s.kind === 'short')) return _fail('BAD_KIND', 'A string inside another one is a tubing or a work string.');
        if (all || look.top) {
            if (top < h.top_ft - EPS) return _fail('BAD_DEPTH', s.name + ' cannot start above ' + h.name + ', which starts at ' + _d(o, h.top_ft) + '.');
            if (!(top < _bottom(h) - EPS)) return _fail('BAD_DEPTH', s.name + ' has to start above the end of ' + h.name + ' (' + _d(o, _bottom(h)) + ').');
        }
        if (!all && !look.top && !look.bot) return null;
        var hit = _holds(W, hid).filter(function (x) {
            var a = x.top_ft, b = _bottom(x);
            if (x.id === s.id || !(b > a + EPS)) return false;
            return bot > top + EPS ? (top < b - EPS && a < bot - EPS) : (top >= a - EPS && top < b - EPS);
        })[0];
        return hit ? _fail('OVERLAP', hit.name + ' is already inside ' + h.name + ' from ' + _d(o, hit.top_ft) + ' to ' + _d(o, _bottom(hit)) + '.' + (!_blank(s.inject) && hit.kind !== 'work' ? ' Strap the line on ' + hit.name + ' instead.' : '')) : null;
    }
    // a string inside another one that is made d longer at its end: the refusal when it would then meet another string in there (OVERLAP), else null
    function _longer(W, s, d, o) { return s.in && _S(W, s.in) ? _inBad(W, { id: s.id, name: s.name, role: s.role, kind: s.kind, inject: s.inject, top_ft: s.top_ft, rows: s.rows.concat([{ len_ft: d }]) }, s.in, o, { bot: true }) : null; }
    // the item a string inside another one hangs by never goes into the body of a valve of the host (one rule for the drag, the drop, the dialog, the tally and
    // the typed line): a refusal with the first depth below it, in the display unit and rounded down the hole, or null. The symbols are those of the
    // check INNER_VALVE (49-calc-schem-checks.js, CLOSE_SYMS)
    var CLOSE_SYMS = { sssv: 1, sssv_wr: 1, injv: 1, tester: 1, lubricator: 1, sstt: 1 };
    function _inValve(h, md, o) {
        var d = h.top_ft, hit = null, f = _F(o), k = f && typeof f.metric === 'function' && f.metric() ? 0.3048 : 1;
        h.rows.forEach(function (r, i) { var I = kindInfo(r.kind, h.role), b = d + r.len_ft; if (_own(CLOSE_SYMS, I.sym || r.kind) && md > d - 1e-3 && md < b - 1e-3) hit = { r: r, i: i, top: d, bot: b }; d = b; });
        return hit ? _fail('BAD_DEPTH', _d(o, md) + ' is inside ' + hit.r.name + ' (row ' + (hit.i + 1) + ') of ' + h.name + ' (' + _d(o, hit.top) + ' to ' + _d(o, hit.bot) + '): the first depth below it is ' + _d(o, Math.ceil(hit.bot * k * 100 - 1e-6) / 100 / k) + '.') : null;
    }
    function _hangItem(s) { var r = s.rows[0], I = r ? kindInfo(r.kind, s.role) : null; return !!r && !I.pipe && (r.kind === 'hangpack' || r.kind === 'hangslip' || (I.packer && I.seals) || I.sym === 'latch' || I.sym === 'seal'); }
    // addInner(M, spec, o): a string inside a tubing or work string in one operation. spec = {in, name, kind:'tubing' | 'work', pipe, top_ft, bot_ft, hang, equip}.
    //   kind      a permanent string (default) or a job string; the pipe kind when none is given: tubing, or ct for a job string
    //   hang      'wellhead' (the top of the host) | 'sealed' | 'open' | 'none'; not given: the wellhead at the top of the host, else sealed for a permanent
    //             string and none for a job string
    //   equip     true: the rows of the velocity string template (default for a permanent string); false: bare pipe, under the hang-off item for sealed / open
    //   inject    {set_psi: <psi> | null}, only with kind 'work': a small-bore injection string (release 6.1)
    //   bot_ft    left out: an empty string (hang none or wellhead, equip false). A size that does not fit is not refused here (INNER_FIT says it)
    var HANGS = ['wellhead', 'sealed', 'open', 'none'];
    function addInner(M, spec, o) {
        o = o || {};
        var W0 = _model(M); if (!W0) return _noModel();
        if (!_isObj(spec)) return _fail('BAD_KIND', 'Nothing to add.');
        var h = _S(W0, spec.in); if (!h) return _noString(spec.in);
        var kind = _blank(spec.kind) ? 'tubing' : spec.kind;
        if (kind !== 'tubing' && kind !== 'work') return _fail('BAD_KIND', 'A string inside another one is a tubing or a work string.');
        if (!_blank(spec.inject)) { var badJ = _injectBad({ role: 'tubing', name: spec.name }, spec.inject, spec.in, kind); if (badJ) return badJ; }
        if (h.role === 'casing' || h.in) return _fail('BAD_KIND', (_text(spec.name, 80) || 'A string') + ' can hang inside a tubing or work string that is not inside another one.');
        if (!_blank(spec.hang) && !_in(HANGS, spec.hang)) return _fail('BAD_KIND', 'A string hangs from the wellhead, in a hang-off packer (sealed), in a hang-off tool (open), or nothing is said (none).');
        if (!_blank(spec.top_ft) && !_depthOk(spec.top_ft)) return _badDepth();
        var given = !_blank(spec.top_ft), top = given ? spec.top_ft : h.top_ft, atTop = Math.abs(top - h.top_ft) <= EPS;
        var hang = !_blank(spec.hang) ? spec.hang : (atTop ? 'wellhead' : (kind === 'work' ? 'none' : 'sealed')), equip = typeof spec.equip === 'boolean' ? spec.equip : kind === 'tubing';
        if (hang === 'wellhead' ? top > h.top_ft + EPS : ((hang === 'sealed' || hang === 'open') && atTop)) return _fail('BAD_DEPTH', 'Give the depth it hangs at, or hang it from the wellhead.');
        var P = _isObj(spec.pipe) ? spec.pipe : {}, pipe = Object.assign({}, P, { kind: _blank(P.kind) ? (kind === 'work' ? 'ct' : 'tubing') : P.kind });
        if (!_blank(pipe.kind) && typeof pipe.kind === 'string' && KIND_RE.test(pipe.kind) && !_isPipeKind(pipe.kind)) return _fail('BAD_KIND', 'The pipe of a string is a pipe of the catalogue, not ' + _kindName(pipe.kind) + '.');
        var item = hang === 'sealed' ? 'hangpack' : (hang === 'open' ? 'hangslip' : null);
        if (_blank(spec.bot_ft) && (equip || item)) return _fail('BAD_DEPTH', 'Give the depth of the string bottom, below its top.');
        var name = _text(spec.name, 80), base = !_blank(spec.inject) ? 'Injection string' : (kind === 'work' ? 'Coiled tubing' : 'Velocity string'), n = 1;
        function taken(t) { return W0.strings.some(function (x) { return x.name.toLowerCase() === t.toLowerCase(); }); }
        if (!name) for (name = base; taken(name);) name = base + ' ' + (++n);
        if (item) { var inV = _inValve(h, top, o); if (inV) return inV; }
        var add = { role: 'tubing', kind: kind, name: name, top_ft: top, pipe: pipe, in: h.id }, r, sid;
        if (!_blank(spec.bot_ft) && !equip) add.bot_ft = spec.bot_ft;
        if (!_blank(spec.inject)) add.inject = spec.inject;
        r = addString(W0, add, o); if (!r.ok) return r;
        sid = r.sel[0];
        if (equip) {
            var r2 = _applyTemplate(r.M, sid, 'velocity', Object.assign({}, o, { bottom_ft: spec.bot_ft, hang: hang }), true); if (!r2.ok) return r2;
            r = { ok: true, M: r2.M, sel: [sid], notes: r.notes.concat(r2.notes) };
        } else if (item) {
            var r3 = placeAt(r.M, sid, { kind: item }, top, { mode: 'fit', fmt: o.fmt }); if (!r3.ok) return r3;
            if (_bottom(_S(r3.M, sid)) > spec.bot_ft + EPS) return _fail('BAD_LEN', add.name + ' is too short for the item it hangs by.');
            r = { ok: true, M: r3.M, sel: [sid], notes: r.notes.concat(r3.notes.filter(function (n) { return n.code === 'NOMINAL_LEN'; })) };
        }
        var bad = _inBad(r.M, _S(r.M, sid), h.id, o); if (bad) return bad;
        return r;
    }
    // updateString(M, sid, patch, {mode}): the string itself (_updateOwn), then what it hangs in: patch.in = a string id, or null for "not inside another
    // string". A hosted string is judged again when the change touches its top, its end or its kind (plan section 19.3, refusals)
    function updateString(M, sid, patch, o) {
        var own = patch, says = _isObj(patch) && _own(patch, 'in');
        if (says) { own = Object.assign({}, patch); delete own.in; }
        // a new top outside the host is said as that, before the rows are asked whether they can follow
        var cur = _isObj(M) ? _S(M, sid) : null, h0 = says ? patch.in : (cur && cur.in);
        // the injection mark: judged against the string as the patch leaves it, so a change of its kind or its host never loses the mark without a word
        var marks = _isObj(patch) && _own(patch, 'inject'), inj = marks ? patch.inject : (cur && cur.inject);
        if (cur && !_blank(inj)) { var badJ = _injectBad(cur, inj, h0, _isObj(patch) && _own(patch, 'kind') && patch.kind != null ? patch.kind : cur.kind); if (badJ) return badJ; }
        if (marks) { own = Object.assign({}, own); delete own.inject; }
        if (cur && cur.role === 'tubing' && !_blank(h0) && _isObj(patch) && _own(patch, 'top_ft') && _depthOk(patch.top_ft) && h0 !== sid && _S(M, h0)) { var bad0 = _inBad(M, Object.assign({}, cur, { top_ft: patch.top_ft, rows: [] }), h0, o || {}, { top: true }); if (bad0) return bad0;
            if (Math.abs(patch.top_ft - cur.top_ft) > EPS && _hangItem(cur)) { bad0 = _inValve(_S(M, h0), patch.top_ft, o || {}); if (bad0) return bad0; } }
        var r = _updateOwn(M, sid, own, o); if (!r.ok) return r;
        var s = _S(r.M, sid), hid = says ? (_blank(patch.in) ? null : patch.in) : s.in, look = null, bad;
        if (!says) { if (!hid && !marks) return r; look = { top: _own(patch, 'top_ft'), bot: _own(patch, 'bot_ft'), kind: _own(patch, 'kind') }; }
        if (hid) { bad = _inBad(r.M, s, hid, o || {}, look); if (bad) return bad; }
        if (!says && !marks) return r;
        if (hid) s.in = hid; else delete s.in;
        if (marks) { if (_blank(inj)) delete s.inject; else s.inject = _injectOf(inj); }
        r.M = normalize(r.M).M;                                              // r.M is this result's own copy; a string inside another one stands last
        return r;
    }
    // _updateOwn(M, sid, patch, {mode}): name, kind, hole_in, toc_ft as given; pipe = the string's pipe, and every free run that had the
    // old pipe's spec takes the new one (its length is kept, its joints are counted again); top_ft = the top moves: in Keep depths the first
    // free pipe run from the top takes up the change, so the rows above it move with the top and the rest (and the shoe) stay; in a tally,
    // or with no free run, the whole string moves; bot_ft = the shoe, through setBottom (D-g).
    function _updateOwn(M, sid, patch, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        if (!_isObj(patch)) return _fail('BAD_KIND', 'Nothing to change.');
        var s = w.s;
        if (_own(patch, 'role') && patch.role !== s.role) return _fail('BAD_KIND', 'A string keeps its role; add a new string instead.');
        if (_own(patch, 'top_ft') && patch.top_ft != null && !_depthOk(patch.top_ft)) return _badDepth();
        if (_own(patch, 'bot_ft') && patch.bot_ft != null && !_depthOk(patch.bot_ft)) return _badDepth();
        var old = clone(s.pipe), p2 = {};
        Object.keys(patch).forEach(function (k) { if (k !== 'top_ft' && k !== 'bot_ft') p2[k] = patch[k]; });
        var err = _stringPatch(s, p2, s.role, o); if (err) return err;
        if (!s.name) s.name = STRING_NAME[s.kind];
        if (_own(patch, 'pipe') && _specOf(old) !== _specOf(s.pipe)) {
            s.rows.forEach(function (r) {
                if (!_stretch(r) || _specOf(r) !== _specOf(old)) return;
                SPEC_KEYS.forEach(function (k) { var v = s.pipe[k]; if (v === null || v === '' || v === undefined) { if (k !== 'kind') delete r[k]; } else r[k] = v; });
                if (_kindName(old.kind) === r.name) r.name = _kindName(r.kind);
            });
        }
        var T = _T(w.W, s, _mode(M, o), o); T.ownPipe = true;      // the pipe typed for the string stays as typed
        var top1 = (_own(patch, 'top_ft') && patch.top_ft != null) ? patch.top_ft : s.top_ft, dT = top1 - s.top_ft;
        if (Math.abs(dT) > EPS) {
            var j = -1, i;
            if (T.mode === 'fit') for (i = 0; i < s.rows.length && j < 0; i++) if (_stretch(s.rows[i])) j = i;
            if (j >= 0) {
                var nl = s.rows[j].len_ft - dT;
                if (!(nl > EPS)) return _fail('WOULD_CUT', 'Moving the top of ' + s.name + ' to ' + _d(o, top1) + ' would cut through ' + s.rows[j].name + '. Move or delete rows first.', { rows: s.rows.slice(0, j + 1).map(function (r) { return r.id; }) });
                if (dT > 0) T.took.push([s.rows[j].id, -dT]);
                s.rows[j].len_ft = nl;
            }
            s.top_ft = top1;
        }
        var res = _finish(T, [sid]);
        if (!res.ok || !_own(patch, 'bot_ft') || patch.bot_ft == null) return res;
        var r2 = setBottom(res.M, sid, patch.bot_ft, o);
        if (!r2.ok) return r2;
        return { ok: true, M: r2.M, sel: [sid], notes: res.notes.concat(r2.notes) };
    }
    // removeString(M, sid): the string goes with its lines (LINE_REMOVED). The perforations it held (the intervals whose middle lay in it as the
    // innermost casing) stay in the list and are named in a PERF_LEFT note: they are never left behind without a word (plan section 14, L1)
    function removeString(M, sid, o) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var notes = [], held = [], names = perfNames(M);
        if (w.s.role === 'casing') (M.perfs || []).forEach(function (p) { var c = casingAt(M, (p.top_ft + p.bot_ft) / 2); if (c && c.sid === sid) held.push(p); });
        // a string that hangs in this one (plan section 19.6): kept on its own, said, or taken out with it (o.inner 'remove')
        var kids = _holds(w.W, sid), gone = {};
        gone[sid] = 1;
        kids.forEach(function (k) {
            if (o.inner === 'remove') { gone[k.id] = 1; return; }
            var was = _own(k, 'inject');                                     // the mark belongs to a string inside another one
            delete k.in; delete k.inject;
            notes.push({ code: 'HOST_GONE', text: _clip(k.name + ' was inside ' + w.s.name + ', which is gone: it now stands on its own' + (was ? ' as a job string, and is no injection string any more' : '') + '. Remove it too, or choose what it hangs in.'), ids: [k.id] });
        });
        w.W.strings = w.W.strings.filter(function (s) { return gone[s.id] !== 1; });
        if (held.length) {
            var list = held.slice(0, 4).map(function (p) { return (names[p.id] || 'P') + (p.name ? ' ' + _text(p.name, 30) : '') + ' (' + _d(o, p.top_ft) + ' to ' + _d(o, p.bot_ft) + ')'; }).join(', ') + (held.length > 4 ? ' and ' + (held.length - 4) + ' more' : '');
            notes.push({ code: 'PERF_LEFT', text: _clip(w.s.name + ' held ' + _plural(held.length, 'perforation interval', 'perforation intervals') + ': ' + list + '. ' + (held.length === 1 ? 'It stays' : 'They stay') + ' in the list without that casing.'), ids: held.map(function (p) { return p.id; }) });
        }
        return _ok(w.W, [], notes);                                          // its lines go with it, named in a LINE_REMOVED note (_ok)
    }
    function setOpenHole(M, oh) {
        var W = _model(M); if (!W) return _noModel();
        if (oh == null) { W.openHole = null; return _ok(W, [], []); }
        if (!_isObj(oh) || !(_fin(oh.td_ft) && oh.td_ft > 0)) return _fail('BAD_DEPTH', 'The open hole needs a total depth above 0.');
        if (oh.dia_in != null && oh.dia_in !== '' && _pos(oh.dia_in) === null) return _fail('BAD_LEN', 'The hole size must be a number above 0.');
        W.openHole = { dia_in: _pos(oh.dia_in), td_ft: oh.td_ft };
        return _ok(W, [], []);
    }
    // perforation names derived by depth (plan section 14, L1): {<perfId>: 'P1'}, P1 the shallowest; a user name is shown beside it
    function perfNames(M) {
        var out = {}, a = (_isObj(M) && Array.isArray(M.perfs)) ? M.perfs.filter(function (p) { return _isObj(p) && typeof p.id === 'string'; }) : [];
        a.map(function (p, i) { return [p, i]; }).sort(function (x, y) { return ((x[0].top_ft - y[0].top_ft) || (x[1] - y[1])); }).forEach(function (x, i) { out[x[0].id] = 'P' + (i + 1); });
        return out;
    }

    // depth-keyed lists: perforations, plugs, formations, marks
    function _overlap(a, b) { return a.top_ft < b.bot_ft - EPS && b.top_ft < a.bot_ft - EPS; }
    var LISTS = {
        perfs: { p: 'p', what: 'perforation interval',
            check: function (x, W, self) {
                if (!(_depthOk(x.top_ft) && _fin(x.bot_ft))) return _badDepth();
                if (!(x.bot_ft > x.top_ft + EPS)) return _fail('BAD_ORDER', 'The bottom of a perforation interval must be below its top.');
                if (x.status != null && !_in(PERF_STATUS, x.status)) return _fail('BAD_KIND', 'A perforation interval is open, squeezed or planned.');
                if (x.spf != null && x.spf !== '' && _nonNeg(x.spf) === null) return _fail('BAD_LEN', 'The shot density is a number of 0 or more.');
                if (x.phase != null && x.phase !== '' && _nonNeg(x.phase) === null) return _fail('BAD_LEN', 'The phasing is a number of 0 or more.');
                var st = x.status || 'open', hit = W.perfs.filter(function (q) { return q !== self && q.status === st && _overlap(q, x); });
                return hit.length ? _fail('OVERLAP', 'This interval overlaps another ' + st + ' perforation interval.') : null;
            },
            make: function (x) { return { id: null, top_ft: x.top_ft, bot_ft: x.bot_ft, spf: _nonNeg(x.spf), phase: _nonNeg(x.phase), status: x.status || 'open', name: _text(x.name, 80) }; } },
        plugs: { p: 'k', what: 'plug',
            check: function (x, W, self) {
                if (!_in(PLUG_KINDS, x.kind)) return _fail('BAD_KIND', 'A plug is one of: ' + PLUG_KINDS.join(', ') + '.');
                if (!_depthOk(x.top_ft)) return _badDepth();
                if (x.bot_ft != null && !(_fin(x.bot_ft) && x.bot_ft > x.top_ft + EPS)) return _fail('BAD_ORDER', 'The bottom of a plug must be below its top.');
                // one plug-back depth per well
                var pb = x.kind === 'pbtd' ? W.plugs.filter(function (q) { return q !== self && q.kind === 'pbtd'; })[0] : null;
                return pb ? _fail('OVERLAP', 'There is already a PBTD at ' + _d(null, pb.top_ft) + '. Move that one instead.') : null;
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
    // formations (plan section 14, L1): a list of intervals by depth; a blank bottom = down to the next top. Touching neighbours stay touching
    // when an edge is edited; a top inside another formation's entered interval splits it there; a removed formation gives its interval to
    // the one above (else the one below) when they touched. The neighbours that change are selected with the edited one.
    function _fSorted(W) { return W.forms.slice().sort(function (a, b) { return a.top_ft - b.top_ft; }); }
    function _fTouch(a, b) { return _fin(a.bot_ft) && Math.abs(a.bot_ft - b.top_ft) <= EPS; }
    function _fCheckAll(W) {            // no two tops at one depth, every bottom below its top, no entered interval past the next top
        var a = _fSorted(W), i;
        for (i = 0; i < a.length; i++) {
            if (a[i].bot_ft != null && !(a[i].bot_ft > a[i].top_ft + EPS)) return _fail('BAD_ORDER', 'The bottom of ' + a[i].name + ' must be below its top.');
            if (i > 0 && Math.abs(a[i].top_ft - a[i - 1].top_ft) <= EPS) return _fail('OVERLAP', 'Another formation already starts at that depth.');
            if (i > 0 && _fin(a[i - 1].bot_ft) && a[i - 1].bot_ft > a[i].top_ft + EPS) return _fail('OVERLAP', a[i - 1].name + ' would reach below the top of ' + a[i].name + '.');
        }
        return null;
    }
    function addForm(M, spec, o) {
        var below = null, notes = [];
        var W = _model(M); if (!W) return _noModel();
        if (!_isObj(spec)) return _fail('BAD_KIND', 'Nothing to add.');
        if (W.forms.length >= MAX.items) return _fail('TOO_BIG', 'The list is full.');
        var err = LISTS.forms.check(spec, W, null); if (err) return err;
        var x = LISTS.forms.make(spec), sel = [];
        x.id = _newId(W, 'f');
        // a split: the new top lies inside the entered interval of another formation
        var host = W.forms.filter(function (q) { return _fin(q.bot_ft) && x.top_ft > q.top_ft + EPS && x.top_ft < q.bot_ft - EPS; })[0];
        if (host) {
            if (x.bot_ft === null) x.bot_ft = host.bot_ft;
            if (!_text(spec.name, 80)) x.name = host.name;
            if (!_text(spec.rock, 24)) x.rock = host.rock;
            // a formation inside another one: the outer one goes on below it (review engine-3)
            if (x.bot_ft < host.bot_ft - EPS && !W.forms.some(function (q) { return q !== host && q.top_ft > host.top_ft + EPS && q.top_ft < host.bot_ft - EPS; }) && W.forms.length < MAX.items - 1) {
                below = clone(host); below.id = _newId(W, 'f'); below.top_ft = x.bot_ft;
                notes.push({ code: 'SPLIT', text: _clip((host.name || 'The formation') + ' goes on below it, from ' + _d(o, x.bot_ft) + ' to ' + _d(o, host.bot_ft) + '.'), ids: [below.id] });
            }
            // the outer one is cut off at the new top: said, with the base it had and what the new one took over (type2-8)
            if (!below) notes.push({ code: 'SPLIT', text: _clip((host.name || 'The formation') + ' now ends at ' + _d(o, x.top_ft) + ' (it was ' + _d(o, host.bot_ft) + ').' + (spec.bot_ft == null && _fin(x.bot_ft) ? ' ' + (x.name || 'The new one') + ' goes on to ' + _d(o, x.bot_ft) + '.' : '')), ids: [host.id] });
            host.bot_ft = x.top_ft; sel.push(host.id);
        }
        W.forms.push(x); if (below) { W.forms.push(below); sel.push(below.id); }
        err = _fCheckAll(W); if (err) return err;
        return _ok(W, [x.id].concat(sel), notes);
    }
    function updateForm(M, id, patch) {
        var W = _model(M); if (!W) return _noModel();
        var cur = W.forms.filter(function (q) { return q.id === id; })[0];
        if (!cur) return _fail('NO_ROW', 'There is no formation "' + _text(id, 20) + '".');
        if (!_isObj(patch)) return _fail('BAD_KIND', 'Nothing to change.');
        var spec = Object.assign({}, cur, patch), err = LISTS.forms.check(spec, W, cur); if (err) return err;
        var a = _fSorted(W), i = a.indexOf(cur), up = i > 0 ? a[i - 1] : null, dn = i < a.length - 1 ? a[i + 1] : null, sel = [cur.id];
        var x = LISTS.forms.make(spec); x.id = cur.id;
        if (up && _fTouch(up, cur) && Math.abs(x.top_ft - cur.top_ft) > EPS) {
            if (!(x.top_ft > up.top_ft + EPS)) return _fail('BAD_ORDER', 'The top of ' + cur.name + ' cannot go above the top of ' + up.name + '.');
            up.bot_ft = x.top_ft; sel.push(up.id);
        }
        if (dn && _fTouch(cur, dn) && _fin(x.bot_ft) && Math.abs(x.bot_ft - cur.bot_ft) > EPS) {
            if (_fin(dn.bot_ft) && !(x.bot_ft < dn.bot_ft - EPS)) return _fail('BAD_ORDER', 'The bottom of ' + cur.name + ' cannot go below the bottom of ' + dn.name + '.');
            dn.top_ft = x.bot_ft; sel.push(dn.id);
        }
        W.forms[W.forms.indexOf(cur)] = x;
        err = _fCheckAll(W); if (err) return err;
        return _ok(W, sel, []);
    }
    function removeForm(M, id) {
        var W = _model(M); if (!W) return _noModel();
        var cur = W.forms.filter(function (q) { return q.id === id; })[0];
        if (!cur) return _fail('NO_ROW', 'There is no formation "' + _text(id, 20) + '".');
        var a = _fSorted(W), i = a.indexOf(cur), up = i > 0 ? a[i - 1] : null, dn = i < a.length - 1 ? a[i + 1] : null, sel = [];
        if (up && (up.bot_ft === null || _fTouch(up, cur))) { if (up.bot_ft !== null) up.bot_ft = cur.bot_ft; sel.push(up.id); }
        else if (dn && _fTouch(cur, dn)) { dn.top_ft = cur.top_ft; sel.push(dn.id); }
        W.forms = W.forms.filter(function (q) { return q !== cur; });
        var err = _fCheckAll(W); if (err) return err;
        return _ok(W, sel, []);
    }
    // lines
    function _lineCheck(W, x) {
        if (!_in(LINE_KINDS, x.kind)) return _fail('BAD_KIND', 'A line is one of: ' + LINE_KINDS.join(', ') + '.');
        var s = _S(W, x.sid); if (!s) return _noString(x.sid);
        if (_rowIndex(s, x.toRow) === -1) return _noRow(x.toRow);
        if (x.side != null && !_in(LINE_SIDE, x.side)) return _fail('BAD_KIND', 'A line runs on side L or R.');
        if (x.clamp != null && !_in(LINE_CLAMP, x.clamp)) return _fail('BAD_KIND', 'Clamps are: ' + LINE_CLAMP.join(', ') + '.');
        if (x.ch != null && !(_fin(x.ch) && x.ch >= 1 && Math.floor(x.ch) === x.ch)) return _fail('BAD_LEN', 'The channel is a whole number of 1 or more.');
        var bad = LINE_NUM.filter(function (k) { return !_blank(x[k]) && _pos(x[k]) === null; })[0];
        if (bad) return _fail('BAD_LEN', 'The ' + LINE_WORD[bad] + ' of a line must be a number above 0, or blank.');
        if (!_blank(x.od_in) && !_blank(x.id_in) && !(x.id_in < x.od_in)) return _fail('BAD_LEN', 'The inside diameter of a line must be smaller than its outside diameter.');
        return null;
    }
    function _lineMake(x) {
        var l = { id: null, kind: x.kind, name: _text(x.name, 80), sid: x.sid, toRow: x.toRow, side: x.side || 'L', clamp: x.clamp || 'cross', ch: x.ch || 1 };
        LINE_NUM.forEach(function (k) { if (!_blank(x[k])) l[k] = x[k]; });
        return l;
    }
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
            var c = clean(next, function (code, text, soft) { if (!bad && !soft) bad = _fail(code, text); });      // a value that is only tidied is taken
            if (bad) return bad;
            W[key] = c;
            return _ok(W, [], []);
        };
    }

    // layouts and templates (catalogue data, applied through the same operations). The catalogue may give either as data or as a function
    // (plan section 14, L2: a layout is a function of a few depths, a template a function (M, sid, {bottom_ft, …}) → rows): a function, or
    // an object with a function member build / make / rows / strings, is called; its answer is used like the data form.
    function _fnOf(x, names) {
        if (typeof x === 'function') return x;
        if (_isObj(x)) for (var i = 0; i < names.length; i++) if (typeof x[names[i]] === 'function') return x[names[i]];
        return null;
    }
    // a refusal answered by the catalogue ({ok:false, error:{code, text}}): its text, under a code of the op list (another code → BAD_LEN for
    // a string too short for its tools, else BAD_KIND)
    function _catFail(v, dflt) {
        var e = _isObj(v.error) ? v.error : {}, code = typeof e.code === 'string' ? e.code : '';
        if (!_in(OP_ERRORS, code)) code = code === 'TOO_SHORT' ? 'BAD_LEN' : 'BAD_KIND';
        return _fail(code, _text(e.text, 280) || dflt);
    }
    function _call(fn, self, args) { try { return { v: fn.apply(self, args) }; } catch (e) { return { err: _fail('BAD_KIND', 'The catalogue could not build this: ' + _text(e && e.message, 120)) }; } }
    // applyLayout(M, key, o): the casing strings of a layout replace the casing strings of the model. o is handed to a layout function (its
    // depths; o.metric for round metres). A layout string: {kind, name, top_ft, shoe_ft | bot_ft, hole_in, toc_ft, grade, jt_ft} with
    // pipe {kind, od_in, id_in, wt_ppf, …} or type / od_in / wt_ppf looked up in the pipe table; a size the table does not hold keeps its OD and
    // a blank bore (a conductor above 20 in, plan section 14 L2); without the pipe table the layout is refused (NO_PIPE).
    // a survey as given is taken whole or refused with the number of the row that is wrong (unlike normalize, which repairs a stored record)
    function setSurvey(M, sv) {
        var W = _model(M); if (!W) return _noModel();
        var rows = Array.isArray(sv) ? sv : (_isObj(sv) ? sv.rows : null), src = (_isObj(sv) && !Array.isArray(sv)) ? sv.source : 'typed', out = [], i, r, n;
        if (sv == null || (Array.isArray(rows) && !rows.length)) { W.survey = null; return _ok(W, [], []); }
        if (!Array.isArray(rows)) return _fail('BAD_KIND', 'A survey is a list of rows: measured depth, inclination, azimuth.');
        if (rows.length > MAX.survey) return _fail('TOO_BIG', 'A survey holds up to ' + MAX.survey + ' rows, and ' + rows.length + ' were given.');
        if (!_blank(src) && !_in(SURVEY_SRC, src)) return _fail('BAD_KIND', 'The source of a survey is typed, pasted or wellperf.');
        for (i = 0; i < rows.length; i++) {
            r = _surveyRow(rows[i]); n = 'Survey row ' + (i + 1);
            if (!r || !(_fin(r.md_ft) && r.md_ft >= 0)) return _fail('BAD_DEPTH', n + ' has no measured depth of 0 or more.', { row: i });
            if (!(_fin(r.inc_deg) && r.inc_deg >= 0 && r.inc_deg <= 180)) return _fail('BAD_LEN', n + ' has no inclination between 0 and 180\u00b0.', { row: i });
            if (!_blank(r.azi_deg) && !_fin(r.azi_deg)) return _fail('BAD_LEN', n + ' has an azimuth that is not a number (leave it blank when it is not known).', { row: i });
            if (i && !(r.md_ft > out[i - 1].md_ft)) return _fail('BAD_ORDER', n + ' is not deeper than the row above it: measured depth must rise.', { row: i });
            out.push({ md_ft: r.md_ft, inc_deg: r.inc_deg, azi_deg: _fin(r.azi_deg) ? _aziOf(r.azi_deg) : null });
        }
        W.survey = { rows: out, source: _blank(src) ? 'typed' : src };
        return _ok(W, [], []);
    }
    function applyLayout(M, key, o) {
        o = o || {};
        var W = _model(M), L = _lib(); if (!W) return _noModel();
        var lay = (L && L.LAYOUTS && typeof key === 'string' && _own(L.LAYOUTS, key)) ? L.LAYOUTS[key] : null;
        if (!lay) return _fail('BAD_KIND', 'There is no casing layout "' + _text(key, 30) + '".');
        var fn = _fnOf(lay, ['build', 'make', 'strings']), data = lay;
        if (fn) { var c0 = _call(fn, lay, [o]); if (c0.err) return c0.err; data = c0.v; if (_isObj(data) && data.ok === false) return _catFail(data, 'This casing layout cannot be built with these depths.'); }
        var list = Array.isArray(data) ? data : (_isObj(data) && Array.isArray(data.strings) ? data.strings : null);
        if (!list || !list.length) return _fail('BAD_KIND', 'The casing layout "' + _text(key, 30) + '" has no strings.');
        if (!_tableOn()) return _fail('NO_PIPE', 'The pipe table is not available, so the layout cannot be sized.');
        var gone = {}, sel = [], notes = [], err = null;
        W.strings.forEach(function (s) { if (s.role === 'casing') gone[s.id] = 1; });
        W.strings = W.strings.filter(function (s) { return !gone[s.id]; });     // lines on the old casing strings go, named in a note (_ok)
        list.forEach(function (c) {
            if (err) return;
            if (!_isObj(c)) { err = _fail('BAD_KIND', 'A string of the layout is not readable.'); return; }
            // pipe: a description, or the catalogue key of the pipe the string is made of (a slotted liner); type = the pipe-table type
            var P = _isObj(c.pipe) ? c.pipe : {}, pk = (typeof c.pipe === 'string' && _isPipeKind(c.pipe)) ? c.pipe : null;
            var type = P.kind || pk || c.type || 'casing', od = _pos(P.od_in != null ? P.od_in : c.od_in), wt = _pos(P.wt_ppf != null ? P.wt_ppf : c.wt_ppf);
            var t = od !== null ? L.pipeSpec(od, wt, (typeof c.type === 'string' && /^(casing|liner|tubing)$/.test(c.type)) ? c.type : _tubType(type)) : null, top = _nonNeg(c.top_ft) || 0, bot = _fin(c.shoe_ft) ? c.shoe_ft : c.bot_ft;
            if (od === null) { err = _fail('NO_PIPE', 'A string of the layout has no size.'); return; }
            if (!(_fin(bot) && bot > top + EPS)) { err = _fail('BAD_ORDER', 'A string of the layout has its shoe above its top.'); return; }
            var s = { id: _newId(W, 's'), role: 'casing', kind: _in(KINDS.casing, c.kind) ? c.kind : 'production', name: _text(c.name, 80), top_ft: top,
                      pipe: _cleanPipe({ kind: type, od_in: t ? t.od_in : od, id_in: _pos(P.id_in) || (t ? t.id_in : null), wt_ppf: t && t.wt_ppf ? t.wt_ppf : wt,
                                         grade: P.grade || c.grade || '', conn: P.conn || c.conn || '', jt_ft: _pos(P.jt_ft) || _pos(c.jt_ft) }),
                      hole_in: _pos(c.hole_in), toc_ft: _nonNeg(c.toc_ft), rows: [] };
            if (!s.name) s.name = STRING_NAME[s.kind];
            if (!_usablePipe(s)) { err = _fail('NO_PIPE', 'A string of the layout has no pipe kind of the catalogue.'); return; }
            s.rows.push(_pipeRun(W, s, bot - top)); _tidy(s, notes, null, o);
            W.strings.push(s); sel.push(s.id);
        });
        if (err) return err;
        var oh = _isObj(data) ? data.openHole : null;
        if (_isObj(oh) && _fin(oh.td_ft) && oh.td_ft > 0) W.openHole = { dia_in: _pos(oh.dia_in), td_ft: oh.td_ft };
        return _ok(W, sel, notes);
    }
    // applyTemplate(M, sid, key, {bottom_ft, mode, …}): the string is built anew down to bottom_ft (else its present bottom). A template
    // function (M, sid, o) answers the rows top-down ({kind, len_ft, …}; or {rows}); data templates place their items by the rule set.
    // The template's string kind (catalogue field kind): a work-string template on a production tubing string, or the other way round,
    // makes the string that kind in the same result, said in a KIND_SET note (review L1-V4; a long or short string of a dual completion
    // stays long or short under a production template). Casing strings keep their kind.
    function applyTemplate(M, sid, key, o) {
        var s0 = _S(M, sid), t0 = _lib() && _lib().TEMPLATES && _own(_lib().TEMPLATES, key) ? _lib().TEMPLATES[key] : null;
        if (s0 && s0.inject && t0 && t0.kind !== 'work') return _fail('BAD_KIND', s0.name + ' is an injection string: the template ' + _text(t0.name || key, 60) + ' is for another kind of string. Take the injection mark off first.');
        var res = _applyTemplate(M, sid, key, o), L = _lib();
        if (!res || !res.ok) return res;
        var tpl = (L && L.TEMPLATES && _own(L.TEMPLATES, key)) ? L.TEMPLATES[key] : null, s = _S(res.M, sid);
        function fam(k) { return k === 'work' ? 'work' : 'prod'; }
        if (!tpl || !s || s.role !== 'tubing' || typeof tpl.kind !== 'string' || !_in(KINDS.tubing, tpl.kind) || fam(tpl.kind) === fam(s.kind)) return res;
        var old = s.kind;
        s.kind = tpl.kind;                                                   // res.M is this result's own normalized copy; the kind keeps it normal
        res.notes = res.notes.concat([{ code: 'KIND_SET', text: _clip('The kind of ' + s.name + ' is now ' + STRING_NAME[tpl.kind] + ' (it was ' + STRING_NAME[old] + '): the template ' +
            _text(tpl.name || key, 60) + ' is for that kind of string.'), ids: [s.id] }]);
        return res;
    }
    function _applyTemplate(M, sid, key, o, free) {
        o = o || {};
        var w = _open(M, sid); if (w.err) return w.err;
        var L = _lib(), tpl = (L && L.TEMPLATES && typeof key === 'string' && _own(L.TEMPLATES, key)) ? L.TEMPLATES[key] : null, s = w.s;
        if (!tpl) return _fail('BAD_KIND', 'There is no string template "' + _text(key, 30) + '".');
        // plan D12: a template behind a feature flag that is off is not offered (WTS_schem_lib.templateKeys) and not applied either
        // (free: op.addInner, whose own rows these are; the flag is about what a page offers, plan section 19.16)
        if (!free && typeof tpl.feature === 'string' && tpl.feature && !(_isObj(G.WTS_schem) && _isObj(G.WTS_schem.FEATURES) && G.WTS_schem.FEATURES[tpl.feature] === true)) return _fail('BAD_KIND', 'The template "' + _text(tpl.name || key, 60) + '" is not available in this version.');
        // a template of a string that hangs inside the tubing never replaces the tubing itself (plan section 19.3)
        if (tpl.needs && tpl.needs.inTubing === true && !s.in) return _fail('BAD_KIND', 'The template ' + _text(tpl.name || key, 60) + ' makes a string inside ' + s.name + ': add it as a new string.');
        if (tpl.role && tpl.role !== s.role) return _fail('BAD_KIND', 'This template is for a ' + tpl.role + ' string.');
        if (!_usablePipe(s)) return _fail('NO_PIPE', s.name + ' has no pipe set. Set the string\u2019s pipe first.');
        var bot = _fin(o.bottom_ft) ? o.bottom_ft : _bottom(s);
        if (!(bot > s.top_ft + EPS)) return _fail('BAD_DEPTH', 'Give the depth of the string bottom, below its top.');
        var sel = [], err = null, fn = _fnOf(tpl, ['plan', 'rows', 'build', 'make']);
        if (fn) {
            var c = _call(fn, tpl, [M, sid, Object.assign({}, o, { bottom_ft: bot })]); if (c.err) return c.err;
            var v = c.v, rows = Array.isArray(v) ? v : (_isObj(v) && Array.isArray(v.rows) ? v.rows : null);
            if (_isObj(v) && v.ok === false) return _catFail(v, 'This template does not suit this string.');
            if (!rows || !rows.length) return _fail('BAD_KIND', 'The template "' + _text(key, 30) + '" gave no rows.');
            // the lines the template runs to its tools ({kind, name, row: index in rows, side, ch}); a line whose row is not a row of the
            // template is left out
            var tLines = (_isObj(v) && Array.isArray(v.lines)) ? v.lines.filter(function (l) { return _isObj(l) && _in(LINE_KINDS, l.kind) && _fin(l.row) && l.row >= 0 && l.row < rows.length; }) : [];
            if (rows.length > MAX.rows) return _fail('TOO_BIG', 'A string holds up to ' + MAX.rows + ' rows.');
            var loc = [], made = [], k;
            for (k = 0; k < rows.length; k++) { var mk = _makeRow(w.W, s, rows[k], loc, o); if (mk.err) return mk.err; made.push(mk.row); }
            s.rows = made;
            var T0 = _T(w.W, s, 'fit', o); T0.loc = loc; made.forEach(function (r) { T0.asked[r.id] = 1; });
            var res0 = _finish(T0, made.map(function (r) { return r.id; }));
            if (res0.ok && Math.abs(_bottom(_S(res0.M, sid)) - bot) > EPS) {
                var r2 = setBottom(res0.M, sid, bot, o);                   // the rows did not reach the bottom exactly: the last free run takes it up
                res0 = r2.ok ? { ok: true, M: r2.M, sel: res0.sel, notes: res0.notes.concat(r2.notes) } : r2;
            }
            if (!res0.ok || !tLines.length) return res0;
            var W2 = res0.M, ln = [];
            for (k = 0; k < tLines.length; k++) {
                var tl = tLines[k], to = made[tl.row];
                if (!to || _rowIndex(_S(W2, sid), to.id) === -1) continue;                 // a pipe row that merged: no line ends on it
                var lr = addLine(W2, { kind: tl.kind, name: _text(tl.name, 80), sid: sid, toRow: to.id, side: _in(LINE_SIDE, tl.side) ? tl.side : 'L', clamp: _in(LINE_CLAMP, tl.clamp) ? tl.clamp : 'cross', ch: (_fin(tl.ch) && tl.ch >= 1) ? Math.floor(tl.ch) : 1 });
                if (!lr.ok) return lr;
                W2 = lr.M; ln.push(lr.sel[0]);
            }
            return { ok: true, M: W2, sel: res0.sel.concat(ln), notes: res0.notes };
        }
        if (!Array.isArray(tpl.items)) return _fail('BAD_KIND', 'The template "' + _text(key, 30) + '" has no rows.');
        s.rows = [_pipeRun(w.W, s, bot - s.top_ft)];
        var T = _T(w.W, s, 'fit', o);                                        // the string is built anew: tools keep their lengths, the pipe gives
        tpl.items.forEach(function (it) {
            if (err) return;
            var loc = [], mk = _makeRow(w.W, s, { kind: it.key }, loc, o); if (mk.err) { err = mk.err; return; }
            var md = it.from === 'bottom' ? bot - it.at_ft - mk.row.len_ft : s.top_ft + it.at_ft;
            if (md < s.top_ft - EPS || md + mk.row.len_ft > bot + EPS) return;      // the string is too short for this item: left out
            T.asked[mk.row.id] = 1; T.loc = T.loc.concat(loc);
            var r = _place(T, mk.row, Math.max(md, s.top_ft)); if (r.err) { err = r.err; return; }
            sel.push(mk.row.id);
        });
        if (err) return err;
        var res = _finish(T, sel);
        // a new string: where each tool went in and what gave its length is not news; the placeholder lengths and removed lines are
        if (res.ok) res.notes = res.notes.filter(function (x) { return x.code !== 'SPLIT' && x.code !== 'TOOK' && x.code !== 'SLID' && x.code !== 'PUSHED'; });
        return res;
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
    S.INJECT = 1;                                                            // this version keeps injection strings and line sizes (readers ask at call time)
    S.FEATURES = S.FEATURES || {};
    ['sheet', 'shop', 'pictures', 'qr', 'wpSend', 'fullscreen', 'velocityTemplate'].forEach(function (k) { if (typeof S.FEATURES[k] !== 'boolean') S.FEATURES[k] = k === 'velocityTemplate'; });      // on since plan 19.13 (12)
    S.blank = blank; S.normalize = normalize; S.validate = validate; S.clone = clone; S.find = find;
    S.depths = depths; S.at = at; S.casingAt = casingAt; S.tally = tally; S.codes = codes; S.perfNames = perfNames; S.kindInfo = kindInfo; S.mainPipe = mainPipe; S.cleanClient = cleanClient; S.moveItem = moveItem; S.CLIENT_KEYS = CLIENT_KEYS.slice(); S.surveyRows = surveyRows; S.nest = nest;
    S.endAssembly = function (s) { return (_isObj(s) && Array.isArray(s.rows)) ? s.rows.length - _endStart(s) : 0; };
    if (typeof S.stats !== 'function') S.stats = stats;                      // wave 1 replaces it with the full statistics
    var op = S.op = S.op || {};
    op.placeAt = placeAt; op.insertRow = insertRow; op.appendRow = appendRow; op.moveTo = moveTo; op.moveBy = moveBy; op.deleteRows = deleteRows;
    op.duplicate = duplicate; op.updateRow = updateRow; op.setBottom = setBottom; op.setEnd = setEnd; op.addJoints = addJoints; op.group = group; op.ungroup = ungroup;
    op.addString = addString; op.addInner = addInner; op.updateString = updateString; op.removeString = removeString; op.setOpenHole = setOpenHole;
    op.addPerf = _listAdd('perfs'); op.updatePerf = _listUpdate('perfs'); op.removePerf = _listRemove('perfs');
    op.addPlug = _listAdd('plugs'); op.updatePlug = _listUpdate('plugs'); op.removePlug = _listRemove('plugs');
    op.addForm = addForm; op.updateForm = updateForm; op.removeForm = removeForm;
    op.addMark = _listAdd('marks'); op.updateMark = _listUpdate('marks'); op.removeMark = _listRemove('marks');
    op.addLine = addLine; op.updateLine = updateLine; op.removeLine = removeLine;
    op.setRef = _setBlock('ref', _cleanRef); op.setDoc = _setBlock('doc', _cleanDoc); op.setView = _setBlock('view', _cleanView); op.setSheet = _setBlock('sheet', _cleanSheet); op.setSurvey = setSurvey;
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
