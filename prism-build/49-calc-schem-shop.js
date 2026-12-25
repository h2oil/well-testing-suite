// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: assembly records (schem-shop), release 6.0
// docs/WELL-SCHEMATIC-PLAN.md section 11 and section 15 'P5'. The page view is 49-calc-schem-ui-shop.js.
//
// PURPOSE
//   Numbered make-up records of assemblies built in the workshop: the items with their part and serial numbers and measured lengths,
//   the make-up torque of every connection, the drift, the pressure and function tests, the material, the sign-off, and the released
//   revisions. The records live in M.asm of the one schematic model. Every change is an operation in the style of WTS_schem.op: it never
//   changes its input and returns {ok:true, M, sel, notes, id} or {ok:false, error:{code, text}}; the page commits the result.
//   Field units (ft, in, lb/ft, psi, lbf·ft). Torque ranges, test pressures and drift sizes are entered, never looked up, except the
//   standard drift, which is the drift of the pipe table of the app.
//
// RECORD (M.asm[i]; the engine keeps M.asm as plain data, so clean() reads it: a file can hold anything)
//   { id:'a7', no:3, name, state:'draft'|'released', rev:''|'A'…, next:<row id counter>, pipe:{kind, od_in, id_in, wt_ppf, grade, conn, jt_ft},
//     rows:[ R + the record's own fields ], mk:{by, date, compound, tool}, drift:{special_in, by, date, result, note},
//     tests:[{id, name, side, p_psi, hold_min, end_psi, date, by}], lim_pct, funcs:[{id, name, result, note}],
//     note, sign:[{role, name, date}], pics:[{id, name, kind, w, h}], rels:[{rev, by, role, date, open:[], fp, snap}] }
//   R = a row of the schematic (plan section 4.1; partNo, serial and material are row fields) plus
//     tag, cert            item tag, certificate number
//     meas_ft              measured length
//     dft                  pre-drift 'pass' | 'fail' | 'na';  dfto_in = the item's own drift, when it needs another one
//     tqTo                 the id of the row below this connection belongs to; tqMin, tqOpt, tqMax, tqApp (lbf·ft)
//   A serial number is stored once, on its row (the check SERIAL_DUP of the engine reads asm[].rows[].serial).
//
// PUBLIC API (window.WTS_schem_shop; names of the ops: create copy remove update setRow setConn copyRange addItem rowOp useMeasured say
//   addTest setTest removeTest addFunc setFunc removeFunc setSign addPic setPic removePic release revise insert resync fromRows saveTemplate)
//   code(a) → 'A-003'             list(M) → [clean record …]           get(M, id) → clean record | null
//   clean(raw) → record           bench(a) → a model with the record's rows as its one string 's1' (the row operations run on it)
//   altered(M, id) → '' | what is wrong with the content of a released record (get and list read a released record from its release)
//   steps(a, {dup: serials(M, a.id)}) → [{key:'items'|'made'|'drifted'|'tested'|'released', name, done, open:[text]}]     stage(a) → the last step reached
//   conns(a) → [{i, up, lo, min, opt, max, app, mark:'ok'|'low'|'high'|null, bad}]
//   drift(a) → {std_in, std_from, size_in, special, min_in, min_row, noId, fits:true|false|null}
//   test(t, lim_pct) → {drop_psi, drop_pct, verdict:'pass'|'fail'|'rise'|null}
//   sums(a) → {items, len_ft, meas_ft|null, nom, maxOd, minId}          serials(M, id) → {<rowId>: text of the clash}
//   where(M, id) → [{sid, name, ids, top_ft, bot_ft, whole}]            differs(M, id, sid) → [text]   (empty = as its record)
//   nextRev(a)    fingerprint(content) → 16 hex | ''    verify(a, i) → true | false | null    released(a, i) → the record as released
//   qrText(a, i)
//   say(M, id, text, env) → a dry run of typed text {ok, M, lines, label}: a list of items ("pup joint 10 ft; landing nipple; 2 pup joint
//     4 ft") is added below the last item; "delete row 2", "move row 3 above row 1" … go to WTS_schem_cmd on the record's own rows
//   drawing(a, o) → {svg, width, height}   the assembly with numbered balloons, o = {width, height, uid, theme}
//   sheet(M, id, o) → {title, html}        the A4 record sheet (print styles inside); o = {i: release index, well, qrPng}
//   book(M, id, o) → a workbook for WTS_xlsx.build: the form sheet and the item list
//   pics.{FIELD, id(data), valid(data), get(id), put(data), refs(), sweep(), durable()}
//
// PICTURES (plan D3)
//   A picture is a JPEG of at most 200 kB in WTS_store, area 'schem', under a name made from its content (SHA-256). The model holds the name
//   only, so: a well copy, a record in two wells and an Undo all find the same picture; nothing is ever overwritten; a picture taken off a
//   record stays in the store until the next New or Open of a project, when every picture no well refers to is removed. The project module
//   'schem_pics' carries the pictures the project refers to (null when there are none) and names those this device does not hold.
//
// FEATURES (plan D12): shop, qr and pictures are switched on here. iosPics: adding a picture in the iPhone / iPad app; on since the
//   app declares its camera use (Info.plist, NSCameraUsageDescription; tests/ios-native.test.js): the system file chooser offers the camera.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var DASH = '\u2014', EPS = 1e-6, FT = 0.3048;
    var MAX = { recs: 200, rows: 60, tests: 30, funcs: 30, rels: 26, pics: 6, picsWell: 60, picBytes: 200000, note: 2000, len_ft: 60000 };      // len_ft: the greatest length the typed commands take
    var SERIALS_IN_STRING = false;       // true once the check SERIAL_DUP counts a part and its record as one part (see insert)
    var STEP_NAMES = { items: 'Items', made: 'Made up', drifted: 'Drifted', tested: 'Tested', released: 'Released' };
    var SIDES = [['bore', 'Bore'], ['outside', 'Outside'], ['line', 'Control line'], ['other', 'Other']];
    var ROLES = ['Made up by', 'Inspected by', 'Witnessed by', 'Accepted by'];
    var PIC_KINDS = [['photo', 'Photo'], ['cert', 'Certificate'], ['chart', 'Test chart'], ['drawing', 'Drawing']];
    var PIPE_KEYS = ['kind', 'od_in', 'id_in', 'wt_ppf', 'grade', 'conn', 'jt_ft'];
    var OWN_NUM = ['meas_ft', 'dfto_in', 'tqMin', 'tqOpt', 'tqMax', 'tqApp'], OWN_TXT = ['tag', 'cert', 'dft', 'tqTo'], TQ = ['tqTo', 'tqMin', 'tqOpt', 'tqMax', 'tqApp'];

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _pos(v) { return _fin(v) && v > 0 ? v : null; }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _text(v, n) { return (typeof v === 'string' || typeof v === 'number') ? String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n || 80) : ''; }
    function _long(v, n) { return typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').slice(0, n) : ''; }
    function _date(v) { return (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) ? v : ''; }
    function _is(re, v) { return typeof v === 'string' && re.test(v); }      // a stored value that is not a text never reaches a pattern (it can throw)
    function _copy(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
    function _clip(t) { t = String(t); return t.length > 299 ? t.slice(0, 296) + '\u2026' : t; }
    function _fail(code, text) { return { ok: false, error: { code: code, text: _clip(text) } }; }
    function _plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    // ── the other modules, at call time ────────────────────────────────────────────────────────────────────
    function _S() { return G.WTS_schem || {}; }
    function _F() { return G.WTS_schem_fmt; }
    function _L() { return G.WTS_schem_lib; }
    function _entry(k) { var L = _L(); return L && typeof L.entry === 'function' ? L.entry(k) : null; }
    function _isPipe(k) { var e = _entry(k); return !!(e && e.pipe); }
    function _sha() { var R = G.WTS_report, N = G.WTS_runSnap; return (R && typeof R.sha256 === 'function') ? R.sha256 : ((N && !N.NOT_BUILT && typeof N.sha256 === 'function') ? N.sha256 : null); }

    // ── reading a record ───────────────────────────────────────────────────────────────────────────────────
    function code(a) { var n = String((a && a.no) || 0); return 'A-' + ('000' + n).slice(-Math.max(3, n.length)); }
    function _pipe(p) {
        var o = { kind: '', od_in: null, id_in: null, wt_ppf: null, grade: '', conn: '', jt_ft: null };
        if (!_isObj(p)) return o;
        o.kind = _text(p.kind, 32); ['od_in', 'id_in', 'wt_ppf', 'jt_ft'].forEach(function (k) { o[k] = _pos(p[k]); }); o.grade = _text(p.grade); o.conn = _text(p.conn);
        return o;
    }
    // the rows as the engine keeps them, with the record's own fields. Each row carries its id in a field while the engine tidies them, so two
    // equal joints stay two items (equal runs of free pipe side by side would become one run in a string).
    function _benchOf(name, pipe, rows, next) {
        var M = _S().blank();
        M.strings = [{ id: 's1', role: 'tubing', kind: 'work', name: name || 'Assembly', top_ft: 0, pipe: _copy(pipe), hole_in: null, toc_ft: null,
            rows: rows.map(function (r) { var x = _copy(r); x.itm = x.id; return x; }) }];
        M.next = next;
        return M;
    }
    function _rowsOf(M) {
        return M.strings[0].rows.map(function (r) {
            r = _copy(r); delete r.itm; delete r.grp;
            OWN_NUM.forEach(function (k) { if (_own(r, k) && _pos(r[k]) === null) delete r[k]; });
            OWN_TXT.forEach(function (k) { if (_own(r, k)) { r[k] = _text(r[k]); if (!r[k]) delete r[k]; } });
            if (r.dft && ['pass', 'fail', 'na'].indexOf(r.dft) === -1) delete r.dft;
            return r;
        });
    }
    var CACHE = (typeof WeakMap === 'function') ? new WeakMap() : null;
    function clean(x) {
        if (CACHE && _isObj(x) && Object.isFrozen(x) && CACHE.has(x)) return _copy(CACHE.get(x));
        var a = _clean(x);
        if (CACHE && _isObj(x) && Object.isFrozen(x)) CACHE.set(x, _copy(a));
        return a;
    }
    function _list(v, max, fn) { return (Array.isArray(v) ? v : []).filter(_isObj).slice(0, max).map(fn); }
    function _clean(x) {
        x = _isObj(x) ? x : {};
        var a = { id: _is(/^a[0-9]{1,9}$/, x.id) ? x.id : '', no: (_fin(x.no) && x.no >= 1 && x.no < 1e6) ? Math.floor(x.no) : 0, name: _text(x.name) || 'Assembly',
                  state: x.state === 'released' ? 'released' : 'draft', rev: _is(/^[A-Z]{1,2}$/, x.rev) ? x.rev : '', next: 1, pipe: _pipe(x.pipe), rows: [] };
        var S = _S(), raw = (Array.isArray(x.rows) ? x.rows : []).filter(_isObj).slice(0, MAX.rows), hi = 0, seen = {};
        raw = raw.map(function (r) { var id = _is(/^r[0-9]{1,8}$/, r.id) && !seen[r.id] ? r.id : null; if (id) { seen[id] = 1; hi = Math.max(hi, +id.slice(1)); } return Object.assign({}, r, { id: id }); });
        raw.forEach(function (r) { if (!r.id) r.id = 'r' + (++hi); });
        a.next = Math.max(hi + 1, _fin(x.next) && x.next >= 1 ? Math.floor(x.next) : 1);
        if (raw.length && typeof S.normalize === 'function') {
            var B = _benchOf(a.name, a.pipe, [], a.next); B.strings[0].rows = raw.map(function (r) { return Object.assign({}, r, { itm: r.id }); });
            a.rows = _rowsOf(S.normalize(B).M);
        }
        var mk = _isObj(x.mk) ? x.mk : {}, d = _isObj(x.drift) ? x.drift : {};
        a.mk = { by: _text(mk.by, 60), date: _date(mk.date), compound: _text(mk.compound), tool: _text(mk.tool) };
        a.drift = { special_in: _pos(d.special_in), by: _text(d.by, 60), date: _date(d.date), result: (d.result === 'pass' || d.result === 'fail') ? d.result : '', note: _text(d.note, 200) };
        if (d.stale === true && a.drift.result) a.drift.stale = true;      // entered before the last change to an item (plan 17.6, L-5)
        a.tests = _list(x.tests, MAX.tests, function (t, i) {
            var q = { id: _is(/^t[0-9]{1,6}$/, t.id) ? t.id : 't' + (i + 1), name: _text(t.name), side: SIDES.some(function (s) { return s[0] === t.side; }) ? t.side : 'bore', p_psi: _pos(t.p_psi), hold_min: _pos(t.hold_min),
                     end_psi: (_fin(t.end_psi) && t.end_psi >= 0) ? t.end_psi : null, date: _date(t.date), by: _text(t.by, 60) };
            if (t.stale === true && q.end_psi !== null) q.stale = true;
            return q;
        });
        a.lim_pct = (_fin(x.lim_pct) && x.lim_pct >= 0 && x.lim_pct <= 100) ? x.lim_pct : null;
        a.funcs = _list(x.funcs, MAX.funcs, function (t, i) { return { id: _is(/^t[0-9]{1,6}$/, t.id) ? t.id : 't' + (500 + i), name: _text(t.name), result: (t.result === 'pass' || t.result === 'fail') ? t.result : '', note: _text(t.note, 200) }; });
        a.note = _long(x.note, MAX.note);
        a.sign = ROLES.map(function (role) { var s = (Array.isArray(x.sign) ? x.sign : []).filter(function (q) { return _isObj(q) && q.role === role; })[0] || {}; return { role: role, name: _text(s.name, 60), date: _date(s.date) }; });
        a.pics = _list(x.pics, MAX.pics, function (p) { return { id: _is(PIC_RE, p.id) ? p.id : '', name: _text(p.name), kind: PIC_KINDS.some(function (k) { return k[0] === p.kind; }) ? p.kind : 'photo', w: _pos(p.w) || 4, h: _pos(p.h) || 3 }; }).filter(function (p) { return p.id; });
        a.rels = _list(x.rels, MAX.rels, function (r) {
            return { rev: _is(/^[A-Z]{1,2}$/, r.rev) ? r.rev : '?', by: _text(r.by, 60), role: _text(r.role, 60), date: _date(r.date), open: (Array.isArray(r.open) ? r.open : []).slice(0, 20).map(function (t) { return _text(t, 200); }),
                     fp: _is(/^[0-9a-f]{16}$/, r.fp) ? r.fp : '', snap: _isObj(r.snap) ? r.snap : null };
        });
        if (a.state === 'released' && !a.rels.length) a.state = 'draft';
        return a;
    }
    function _raw(M) { return (_isObj(M) && Array.isArray(M.asm)) ? M.asm : []; }
    function _at(M, id) { var L = _raw(M); for (var i = 0; i < L.length; i++) if (_isObj(L[i]) && L[i].id === id && _is(/^a[0-9]{1,9}$/, id)) return i; return -1; }
    // a released record is read from the content kept at its release, which its fingerprint covers and its sheet prints, not from the rows beside it
    function _seen(a) {
        var n = a.rels.length - 1, b = (a.state === 'released' && n >= 0) ? released(a, n) : null;
        if (b) { b.rels = a.rels; b.next = Math.max(a.next, b.next); }
        return b || a;
    }
    function get(M, id) { var i = _at(M, id); return i < 0 ? null : _seen(clean(_raw(M)[i])); }
    function list(M) { return _raw(M).filter(function (a) { return _isObj(a) && _is(/^a[0-9]{1,9}$/, a.id); }).map(function (a) { try { return _seen(clean(a)); } catch (e) { return null; } }).filter(Boolean); }      // one record that cannot be read never hides the others
    // what is wrong with the content of a released record ('' = nothing): the kept content against its fingerprint, the rows beside it against it
    function altered(M, id) {
        var i = _at(M, id), a = i < 0 ? null : clean(_raw(M)[i]), n = a ? a.rels.length - 1 : -1, b;
        if (!a || a.state !== 'released') return '';
        b = released(a, n);
        if (!b) return 'The content kept with Rev ' + a.rev + ' is missing from this project. What is shown cannot be checked against its fingerprint.';
        if (verify(a, n) === false) return 'The content of Rev ' + a.rev + ' does not match its fingerprint: it was changed after the release.';
        return canon(_content(a)) === canon(_content(b)) ? '' : 'The rows of this record were changed outside this page after its release. Shown and printed is Rev ' + a.rev + ' as released; the next revision starts from it.';
    }
    function bench(a) { return _benchOf(a.name, a.pipe, a.rows, a.next); }

    // ── writing ────────────────────────────────────────────────────────────────────────────────────────────
    function _model(M) { return (_isObj(M) && Array.isArray(M.strings)) ? _copy(M) : _S().blank(); }
    function _done(W, id, notes) { return { ok: true, M: W, sel: [], notes: notes || [], id: id }; }
    function _note(code, text) { return { code: code, text: _clip(text), ids: [] }; }
    var NO_REC = 'That assembly record is not in this schematic any more.';
    // change one record: fn(a) changes the clean copy and may return an error result, or {notes}
    // an item that is not the one that was drifted or tested any more: another order, another part, or another size. The bores count whenever they
    // change; a blank field that is filled in completes the record; a measured length in place of the entered one is the same part
    var SAME_ANY = ['kind', 'od_in', 'id_in', 'dfto_in', 'sealBore_in'], SAME_SET = ['len_ft', 'wt_ppf', 'grade', 'serial', 'topEnd', 'botEnd', 'material', 'rating_psi'];
    function _otherItems(was, now) {
        if (was.length !== now.length) return true;
        return was.some(function (p, i) {
            var q = now[i], eq = function (x, y) { return (x === undefined || x === null || x === '') ? (y === undefined || y === null || y === '') : (_fin(x) && _fin(y) ? Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x)) : x === y); };
            if (p.id !== q.id || SAME_ANY.some(function (k) { return !eq(p[k], q[k]); })) return true;
            return SAME_SET.some(function (k) {
                if (p[k] === undefined || p[k] === null || p[k] === '' || eq(p[k], q[k])) return false;
                return k !== 'len_ft' || !(p.lenNom || eq(q.len_ft, q.meas_ft));
            });
        });
    }
    function _edit(M, id, fn, o) {
        var W = _model(M), i = _at(W, id);
        if (i < 0) return _fail('NO_ROW', NO_REC);
        var a = clean(W.asm[i]);
        if (a.state === 'released' && !(o && o.open)) return _fail('LOCKED', code(a) + ' is released as Rev ' + a.rev + ' and cannot be changed. Revise it first.');
        var was = _copy(a.rows), r = fn(a, W), notes = (r && r.notes) || [], old = [];
        if (r && r.ok === false) return r;
        if (_otherItems(was, a.rows)) {
            if (a.drift.result && !a.drift.stale) { a.drift.stale = true; old.push('the drift'); }
            a.tests.forEach(function (t) { if (t.end_psi !== null && !t.stale) { t.stale = true; old.push(t.name || 'a pressure test'); } });
            if (old.length) notes = notes.concat([_note('RESULT_OLD', 'Entered before this change to the items, and marked so: ' + old.join(', ') + '. Enter the result again, or confirm that it still holds.')]);
        }
        W.asm[i] = a;
        return _done(W, id, notes);
    }
    // the connections follow the items: the torque of two items that no longer join is removed, and the note says so
    function _joints(a, notes) {
        var n = 0;
        a.rows.forEach(function (r, i) {
            var lo = a.rows[i + 1];
            if (r.tqTo && (!lo || lo.id !== r.tqTo)) { if (TQ.slice(1).some(function (k) { return _own(r, k); })) n++; TQ.forEach(function (k) { delete r[k]; }); }
        });
        if (n) notes.push(_note('LINE_REMOVED', 'The make-up torque of ' + _plural(n, 'connection was', 'connections were') + ' removed, because those items no longer join each other.'));
    }
    function _tooLong() { return 'A length is between 0 and ' + _F().len(MAX.len_ft) + '.'; }
    function _blankPart(r) { ['serial', 'cert', 'tag', 'meas_ft', 'dft'].concat(TQ).forEach(function (k) { delete r[k]; }); return r; }
    function _takeRows(a, B, notes) {
        if (B.strings[0].rows.length > MAX.rows) return _fail('TOO_BIG', 'An assembly record holds up to ' + MAX.rows + ' items.');
        var had = {}; a.rows.forEach(function (r) { had[r.id] = r.len_ft; });
        if (B.strings[0].rows.some(function (r) { return r.len_ft > MAX.len_ft && had[r.id] !== r.len_ft; })) return _fail('BAD_LEN', _tooLong());
        a.rows = _rowsOf(B); a.next = B.next; _joints(a, notes);
        return { notes: notes };
    }
    // an operation of the engine on the record's own rows, as a plain tally (nothing gives or takes length)
    function _op(a, name, args, o) {
        var S = _S(), fmt = (o && o.fmt) || _F(), old = {}, notes = [];
        a.rows.forEach(function (r) { old[r.id] = 1; });
        var r = S.op[name].apply(null, [bench(a), 's1'].concat(args, [{ mode: 'push', fmt: fmt }]));
        if (!r.ok) return r;
        // the engine speaks of depths in a string; of its notes only the placeholder length says something about an assembly
        r.notes.forEach(function (n) { if (n.code === 'NOMINAL_LEN') notes.push(n); });
        if (name === 'duplicate') r.M.strings[0].rows.forEach(function (x) { if (!old[x.id]) _blankPart(x); });
        var t = _takeRows(a, r.M, notes);
        return t.ok === false ? t : { notes: notes, sel: r.sel };
    }
    function _taken(M) { var t = {}; _raw(M).forEach(function (a) { if (_isObj(a)) t[a.id] = 1; }); return t; }
    function _new(W, a) {
        var L = _raw(W), no = _fin(W.asmNext) && W.asmNext >= 1 ? Math.floor(W.asmNext) : 1, used = _taken(W);
        if (L.length >= MAX.recs) return _fail('TOO_BIG', 'A schematic holds up to ' + MAX.recs + ' assembly records.');
        L.forEach(function (x) { if (_isObj(x) && _fin(x.no) && x.no >= no) no = Math.floor(x.no) + 1; });
        do { a.id = 'a' + (W.next++); } while (used[a.id] || _S().find(W, a.id));
        a.no = no; W.asmNext = no + 1;
        a = clean(a); if (!Array.isArray(W.asm)) W.asm = []; W.asm.push(a);
        return _done(W, a.id, []);
    }
    function _freshRows(rows) { return (rows || []).map(function (r, i) { r = _copy(r); ['grp', 'label', 'pen', 'state'].forEach(function (k) { delete r[k]; }); r.id = 'r' + (i + 1); return _nominal(r); }); }
    function _nominal(r) { var e = _entry(r.kind); r = _spec(r); if (!_fin(r.len_ft) && !Array.isArray(r.lens_ft) && e && _pos(e.len_ft)) { r.len_ft = e.len_ft; r.lenNom = true; } return r; }
    // create(M, {name, pipe, rows})
    function create(M, o) {
        o = o || {};
        if ((o.rows || []).length > MAX.rows) return _fail('TOO_BIG', 'An assembly record holds up to ' + MAX.rows + ' items.');
        var W = _model(M);
        return _new(W, { name: _text(o.name) || 'New assembly', pipe: _pipe(o.pipe), rows: _freshRows(o.rows) });
    }
    // copy: another assembly of the same design. What belongs to the parts of one assembly (serial numbers, measured lengths, applied torque, results,
    // dates, names, pictures, releases) is left out
    function copy(M, id) {
        var a = get(M, id); if (!a) return _fail('NO_ROW', NO_REC);
        var b = { name: _text(a.name + ' (copy)'), pipe: a.pipe, rows: a.rows.map(function (r) { r = _copy(r); ['serial', 'cert', 'meas_ft', 'dft', 'tqApp'].forEach(function (k) { delete r[k]; }); return r; }), next: a.next,
                  mk: { compound: a.mk.compound }, drift: { special_in: a.drift.special_in }, lim_pct: a.lim_pct, note: a.note,
                  tests: a.tests.map(function (t) { return { id: t.id, name: t.name, side: t.side, p_psi: t.p_psi, hold_min: t.hold_min }; }), funcs: a.funcs.map(function (t) { return { id: t.id, name: t.name }; }) };
        return _new(_model(M), b);
    }
    // remove: the rows it has in a string stay there and get their serial numbers back (fromRows and insert keep them on the record only); a number
    // that finds no row of its own is named. The result also says {back: how many, lost: [serial], at: [string name]}, so the question asked
    // before the delete is this same operation
    function remove(M, id) {
        var S = _S(), W = _model(M), a = get(W, id), at = a ? where(W, id) : [], c = a ? code(a) : '', back = 0, lost = [], given = {}, notes = [];
        if (!a) return _fail('NO_ROW', NO_REC);
        W.asm.splice(_at(W, id), 1);
        at.forEach(function (w, n) {
            var rows = S.find(W, w.sid).obj.rows.filter(function (r) { return w.ids.indexOf(r.id) !== -1; });
            if (n === 0) _pairs(a.rows, rows).forEach(function (p) { if (p[0].serial && !p[1].serial) { p[1].serial = p[0].serial; given[p[0].id] = p[1].id; } });
            var g = S.op.ungroup(W, w.sid, c); if (g.ok) W = g.M;
        });
        if (at.length) {
            // without its group a pipe run can join the run beside it: a number that went with it is not there any more
            var there = {}; S.find(W, at[0].sid).obj.rows.forEach(function (r) { there[r.id] = r.serial; });
            a.rows.forEach(function (r) { if (!r.serial) return; if (given[r.id] && there[given[r.id]] === r.serial) back++; else lost.push(r.serial); });
            notes.push(_note('LINE_REMOVED', 'The rows of ' + c + ' stay in ' + at[0].name + ', without a record and no longer as a group' + (back ? '; ' + _plural(back, 'serial number is', 'serial numbers are') + ' back on them.' : '.')));
            _pack(lost).forEach(function (t) { notes.push(_note('LINE_REMOVED', 'No row for the serial numbers: ' + t + '.')); });
        }
        var out = _done(W, null, notes); out.back = back; out.lost = lost; out.at = at.map(function (w) { return w.name; });
        return out;
    }
    // the items of a record and its rows in a string that are the same part: by place when the kinds agree all through, else the items of a kind that
    // both have the same number of, in order
    function _pairs(A, B) {
        if (A.length === B.length && A.every(function (r, i) { return r.kind === B[i].kind; })) return A.map(function (r, i) { return [r, B[i]]; });
        var out = [], seen = {};
        A.forEach(function (r) {
            if (seen[r.kind]) return; seen[r.kind] = 1;
            var x = A.filter(function (q) { return q.kind === r.kind; }), y = B.filter(function (q) { return q.kind === r.kind; });
            if (x.length === y.length) x.forEach(function (q, i) { out.push([q, y[i]]); });
        });
        return out;
    }
    // texts joined with commas, in lines short enough for one note, so that none is cut away
    function _pack(L, max) { var out = []; L.forEach(function (t) { var n = out.length - 1; if (n >= 0 && out[n].length + t.length + 2 <= (max || 200)) out[n] += ', ' + t; else out.push(t); }); return out; }
    // update(M, id, {name, pipe, mk, drift, lim_pct, note}): blocks are merged
    function update(M, id, p) {
        return _edit(M, id, function (a) {
            if (p && _isObj(p.drift) && ['result', 'date', 'by'].some(function (k) { return _own(p.drift, k); })) delete a.drift.stale;      // the result was entered again
            Object.keys(p || {}).forEach(function (k) { if (['mk', 'drift', 'pipe'].indexOf(k) !== -1) Object.assign(a[k], p[k]); else if (['name', 'lim_pct', 'note'].indexOf(k) !== -1) a[k] = p[k]; });
            if (p && p.lim_pct != null && !(p.lim_pct >= 0 && p.lim_pct <= 100)) return _fail('BAD_LEN', 'The accepted pressure drop is a percentage from 0 to 100.');
            Object.assign(a, clean(a));
        });
    }
    function _row(a, rid) { for (var i = 0; i < a.rows.length; i++) if (a.rows[i].id === rid) return i; return -1; }
    // the row fields go through the engine, the record's own fields are set here
    function setRow(M, id, rid, patch, o) {
        return _edit(M, id, function (a) {
            var i = _row(a, rid), base = {}, own = {}, bad = null, r = null;
            if (i < 0) return _fail('NO_ROW', 'That item is not in the record any more.');
            Object.keys(patch || {}).forEach(function (k) { (OWN_NUM.concat(OWN_TXT).indexOf(k) !== -1 ? own : base)[k] = patch[k]; });
            OWN_NUM.forEach(function (k) { if (own[k] != null && own[k] !== '' && _pos(own[k]) === null) bad = 'Enter a number above 0, or leave the field blank.'; });
            if (own.meas_ft > MAX.len_ft) bad = _tooLong();
            if (bad) return _fail('BAD_LEN', bad);
            if (Object.keys(base).length) { r = _op(a, 'updateRow', [rid, base], o); if (r.ok === false) return r; i = _row(a, rid); }
            Object.keys(own).forEach(function (k) { var v = own[k]; if (v == null || v === '') delete a.rows[i][k]; else a.rows[i][k] = typeof v === 'string' ? _text(v) : v; });
            return { notes: r ? r.notes : [] };
        });
    }
    // setConn(M, id, upperRowId, {min, opt, max, app})   lbf·ft
    function setConn(M, id, rid, p) {
        return _edit(M, id, function (a) {
            var i = _row(a, rid), K = { min: 'tqMin', opt: 'tqOpt', max: 'tqMax', app: 'tqApp' }, bad = false;
            if (i < 0 || !a.rows[i + 1]) return _fail('NO_ROW', 'That connection is not in the record any more.');
            var r = a.rows[i];
            Object.keys(K).forEach(function (k) { if (!_own(p, k)) return; if (p[k] == null || p[k] === '') delete r[K[k]]; else if (_pos(p[k]) === null) bad = true; else r[K[k]] = p[k]; });
            if (bad) return _fail('BAD_LEN', 'A torque is a number above 0.');
            if (TQ.slice(1).some(function (k) { return _own(r, k); })) r.tqTo = a.rows[i + 1].id; else delete r.tqTo;
        });
    }
    // copyRange: the torque range of one connection to every connection that has no range yet (o.all: to all of them)
    function copyRange(M, id, rid, o) {
        return _edit(M, id, function (a) {
            var i = _row(a, rid), src = a.rows[i], n = 0;
            if (i < 0 || !['tqMin', 'tqOpt', 'tqMax'].some(function (k) { return _own(src, k); })) return _fail('BAD_LEN', 'Enter the torque range of this connection first.');
            a.rows.forEach(function (r, j) {
                if (j === i || !a.rows[j + 1]) return;
                if (!(o && o.all) && ['tqMin', 'tqOpt', 'tqMax'].some(function (k) { return _own(r, k); })) return;
                ['tqMin', 'tqOpt', 'tqMax'].forEach(function (k) { if (_own(src, k)) r[k] = src[k]; else delete r[k]; }); r.tqTo = a.rows[j + 1].id; n++;
            });
            if (!n) return _fail('BAD_LEN', 'Every other connection already has its own range.');
            return { notes: [_note('TOOK', 'The range was copied to ' + _plural(n, 'connection', 'connections') + '.')] };
        });
    }
    // addItem(M, id, row, at): at = the position (0-based), else below the last item. A run of pipe without a length is one joint of placeholder length
    function _spec(item) {
        var r = _isObj(item) ? _copy(item) : { kind: String(item) };
        if (_isPipe(r.kind) && !_fin(r.len_ft) && !Array.isArray(r.lens_ft)) { r.len_ft = G.WTS_schem_fmt && _F().metric() ? 9 / FT : 30; r.lenNom = true; }
        return r;
    }
    function _add(a, item, at, o) {
        var r = _op(a, 'insertRow', [_fin(at) ? at : a.rows.length, _spec(item)], o);
        return r;
    }
    function addItem(M, id, item, at, o) { return _edit(M, id, function (a) { return _add(a, item, at, o); }); }
    // rowOp(M, id, 'moveBy' | 'deleteRows' | 'duplicate', [args after the string id])
    function rowOp(M, id, name, args, o) {
        if (['moveBy', 'deleteRows', 'duplicate'].indexOf(name) === -1) return _fail('BAD_KIND', 'That is not a row operation of a record.');
        return _edit(M, id, function (a) { return _op(a, name, args, o); });
    }
    function useMeasured(M, id) {
        return _edit(M, id, function (a) {
            var n = 0;
            a.rows.forEach(function (r) {
                if (!_pos(r.meas_ft) || (Math.abs(r.meas_ft - r.len_ft) <= EPS && !r.lenNom)) return;
                r.len_ft = r.meas_ft; delete r.lenNom; delete r.lens_ft; delete r.count; n++;
            });
            if (!n) return _fail('BAD_LEN', 'There is no measured length that differs from the length of its item.');
            return { notes: [_note('TOOK', _plural(n, 'item now has', 'items now have') + ' the measured length.')] };
        });
    }
    function _addTo(key, max, what, make) {
        return function (M, id, o) {
            return _edit(M, id, function (a) {
                if (a[key].length >= max) return _fail('TOO_BIG', 'A record holds up to ' + max + ' ' + what + '.');
                var n = 0; a.tests.concat(a.funcs).forEach(function (t) { n = Math.max(n, +t.id.slice(1)); });
                a[key].push(Object.assign(make(a), o || {}, { id: 't' + (n + 1) })); Object.assign(a, clean(a));
            });
        };
    }
    function _setIn(key, check) {
        return function (M, id, tid, p) {
            return _edit(M, id, function (a) {
                var t = a[key].filter(function (x) { return x.id === tid; })[0], bad = t && check ? check(p) : null;
                if (!t) return _fail('NO_ROW', 'That entry is not in the record any more.');
                if (bad) return _fail('BAD_LEN', bad);
                if (['p_psi', 'hold_min', 'end_psi', 'date', 'by'].some(function (k) { return _own(p, k); })) delete t.stale;      // the test was entered again
                Object.assign(t, p, { id: tid }); Object.assign(a, clean(a));
            });
        };
    }
    // confirm(M, id, 'drift' | <test id>): the result still holds after the change to the items
    function confirm(M, id, what) { return what === 'drift' ? update(M, id, { drift: { stale: false } }) : setTest(M, id, what, { stale: false }); }
    function _dropIn(key) { return function (M, id, tid) { return _edit(M, id, function (a) { a[key] = a[key].filter(function (x) { return x.id !== tid; }); }); }; }
    var addTest = _addTo('tests', MAX.tests, 'pressure tests', function (a) { return { name: a.tests.length ? 'Test ' + (a.tests.length + 1) : 'Body test', side: 'bore' }; });
    var setTest = _setIn('tests', function (p) {
        return ['p_psi', 'hold_min'].some(function (k) { return p[k] != null && _pos(p[k]) === null; }) || (p.end_psi != null && !(p.end_psi >= 0)) ? 'Enter a number above 0, or leave the field blank.' : null;
    });
    var addFunc = _addTo('funcs', MAX.funcs, 'function tests', function () { return { name: '' }; }), setFunc = _setIn('funcs');
    function setSign(M, id, role, p) {
        return _edit(M, id, function (a) { var s = a.sign.filter(function (x) { return x.role === role; })[0]; if (!s) return _fail('BAD_KIND', 'That is not a sign-off line.'); Object.assign(s, p, { role: role }); Object.assign(a, clean(a)); });
    }

    // ── reading: connections, drift, tests, steps ──────────────────────────────────────────────────────────
    function conns(a) {
        var out = [];
        a.rows.forEach(function (r, i) {
            var lo = a.rows[i + 1]; if (!lo) return;
            var on = r.tqTo === lo.id, c = { i: i, up: r, lo: lo, min: on ? r.tqMin || null : null, opt: on ? r.tqOpt || null : null, max: on ? r.tqMax || null : null, app: on ? r.tqApp || null : null, mark: null, bad: false };
            var q = [c.min, c.opt, c.max].filter(_fin); for (var k = 1; k < q.length; k++) if (q[k] < q[k - 1] - EPS) c.bad = true;
            if (c.app) c.mark = (c.min && c.app < c.min - EPS) ? 'low' : ((c.max && c.app > c.max + EPS) ? 'high' : ((c.min || c.max) ? 'ok' : null));
            out.push(c);
        });
        return out;
    }
    function _tableDrift(p) {
        var L = _L(), t = _is(/^(casing|liner|slotliner)$/, p.kind) ? 'casing' : 'tubing', q = (L && _pos(p.od_in) && _pos(p.wt_ppf)) ? (L.pipeSpec(p.od_in, p.wt_ppf, t) || L.pipeSpec(p.od_in, p.wt_ppf, t === 'casing' ? 'tubing' : 'casing')) : null;
        return q && _pos(q.drift_in) ? q.drift_in : null;
    }
    // the standard drift: the smallest table drift of the pipe rows (a row with a size and a weight of the pipe table), else that of the assembly's pipe
    function drift(a) {
        var std = null, from = '', min = null, row = null, no = 0;
        a.rows.forEach(function (r) {
            var d = _tableDrift(r); if (d && (std === null || d < std)) { std = d; from = r.name; }
            if (_pos(r.id_in)) { if (min === null || r.id_in < min) { min = r.id_in; row = r; } } else no++;
        });
        if (std === null) { std = _tableDrift(a.pipe); if (std) from = 'the pipe of the assembly'; }
        var size = a.drift.special_in || std;
        return { std_in: std, std_from: from, size_in: size, special: !!a.drift.special_in, min_in: min, min_row: row, noId: no, fits: (size && min) ? (size < min - EPS ? (no ? null : true) : false) : null };      // passes only when every bore is known
    }
    // 'rise' = the end pressure is above the test pressure by more than the limit: no pass (a warmer fluid, or a typing error)
    function test(t, lim) {
        var ok = _pos(t.p_psi) && _fin(t.end_psi), d = ok ? t.p_psi - t.end_psi : null, p = ok ? d / t.p_psi * 100 : null;
        return { drop_psi: d, drop_pct: p, verdict: (ok && _fin(lim)) ? (p > lim + 1e-9 ? 'fail' : (p < -lim - 1e-9 ? 'rise' : 'pass')) : null };
    }
    function sums(a) {
        var o = { items: a.rows.length, len_ft: 0, meas_ft: 0, nom: 0, noMeas: 0, maxOd: null, minId: null, noOd: 0, noId: 0 };
        a.rows.forEach(function (r) {
            o.len_ft += r.len_ft; if (r.lenNom) o.nom++;
            if (_pos(r.meas_ft)) o.meas_ft += r.meas_ft; else o.noMeas++;
            if (!_pos(r.od_in)) o.noOd++; if (!_pos(r.id_in)) o.noId++;
            if (_pos(r.od_in) && (o.maxOd === null || r.od_in > o.maxOd)) o.maxOd = r.od_in;
            if (_pos(r.id_in) && (o.minId === null || r.id_in < o.minId)) o.minId = r.id_in;
        });
        if (o.noMeas) o.meas_ft = null;
        return o;
    }
    // a largest or a smallest size says when an item has none: "Not known: 2 items have no OD (3.5 in of the sizes entered)"
    function sizeText(v, no, what, F) { return !no ? (v ? F.dia(v) : DASH) : (v ? 'Not known: ' : '') + _plural(no, 'item has', 'items have') + ' no ' + what + (v ? ' (' + F.dia(v) + ' of the sizes entered)' : ''); }
    function _boreBad(r) { return !!(_pos(r.od_in) && _pos(r.id_in) && r.id_in > r.od_in - EPS); }
    // o.dup = serials(M, a.id): the serial numbers of the record that are used twice (only the model tells)
    function steps(a, o0) {
        var dup = (o0 && o0.dup) || {};
        var out = [], S = sums(a), n = a.rows.length, cnt = function (fn) { return a.rows.filter(fn).length; };
        function step(key, open) { out.push({ key: key, name: STEP_NAMES[key], done: !open.length, open: open }); }
        var o = [], k;
        if (!n) o.push('No items yet.');
        else {
            if (S.nom) o.push(_plural(S.nom, 'item still has', 'items still have') + ' a placeholder length.');
            if (S.noMeas) o.push(_plural(S.noMeas, 'item has', 'items have') + ' no measured length.');
            k = cnt(function (r) { return !r.serial; }); if (k) o.push(_plural(k, 'item has', 'items have') + ' no serial number.');
            k = cnt(function (r) { return _own(dup, r.id); }); if (k) o.push(_plural(k, 'item has', 'items have') + ' a serial number that is used twice.');
            k = cnt(function (r) { return !_pos(r.od_in) || !_pos(r.id_in); }); if (k) o.push(_plural(k, 'item has', 'items have') + ' no OD or no ID, so the largest OD and the smallest bore are not known.');
            k = cnt(function (r) { return _boreBad(r); }); if (k) o.push(_plural(k, 'item has', 'items have') + ' an inside diameter that is not smaller than the outside diameter.');
            k = cnt(function (r) { return !r.dft; }); if (k) o.push('Pre-drift is not recorded for ' + _plural(k, 'item', 'items') + '.');
            k = cnt(function (r) { return r.dft === 'fail'; }); if (k) o.push('Pre-drift failed on ' + _plural(k, 'item', 'items') + '.');
        }
        step('items', o);
        o = [];
        var C = conns(a);
        k = C.filter(function (c) { return !c.app; }).length; if (k) o.push('No applied torque for ' + _plural(k, 'connection', 'connections') + '.');
        k = C.filter(function (c) { return c.mark === 'low' || c.mark === 'high'; }).length; if (k) o.push(_plural(k, 'connection is', 'connections are') + ' outside the torque range.');
        if (C.some(function (c) { return c.bad; })) o.push('A torque range is not in rising order.');
        if (!a.mk.by) o.push('Who made it up is not entered.'); if (!a.mk.date) o.push('The make-up date is not entered.');
        if (!n) o = ['No items yet.'];
        step('made', o);
        o = [];
        var D = drift(a);
        if (!D.size_in) o.push('No drift size: enter a special drift, or set the pipe of the assembly.');
        else if (D.fits === false) o.push('The drift does not pass the smallest bore: enter a special drift.');
        else if (D.noId) o.push('The drift is not compared with ' + _plural(D.noId, 'item', 'items') + ' without a bore.');
        if (a.drift.result === 'fail') o.push('The drift did not pass.'); else if (!a.drift.result) o.push('The drift result is not entered.');
        if (a.drift.stale) o.push('The drift was entered before the last change to the items.');
        step('drifted', o);
        o = [];
        if (!a.tests.length) o.push('No pressure test is entered.');
        k = a.tests.filter(function (t) { return !t.p_psi || !t.hold_min || !_fin(t.end_psi); }).length; if (k) o.push(_plural(k, 'pressure test is', 'pressure tests are') + ' not complete.');
        k = a.tests.filter(function (t) { return test(t, a.lim_pct).verdict === 'fail'; }).length; if (k) o.push(_plural(k, 'pressure test drops', 'pressure tests drop') + ' more than the accepted limit.');
        k = a.tests.filter(function (t) { return test(t, a.lim_pct).verdict === 'rise'; }).length; if (k) o.push(_plural(k, 'pressure test ends', 'pressure tests end') + ' above the test pressure by more than the accepted limit.');
        k = a.tests.filter(function (t) { return t.stale; }).length; if (k) o.push(_plural(k, 'pressure test was', 'pressure tests were') + ' entered before the last change to the items.');
        k = a.funcs.filter(function (t) { return !t.result; }).length; if (k) o.push(_plural(k, 'function test has', 'function tests have') + ' no result.');
        k = a.funcs.filter(function (t) { return t.result === 'fail'; }).length; if (k) o.push(_plural(k, 'function test', 'function tests') + ' failed.');
        step('tested', o);
        step('released', a.state === 'released' ? [] : ['Not released yet.']);
        return out;
    }
    function stage(a, o) { if (a.state === 'released') return 'released'; var s = steps(a, o), k = ''; for (var i = 0; i < 4 && s[i].done; i++) k = s[i].key; return k; }
    // serials(M, id) → {row id: where else}; serials(M) → {record id: that}, for all records at once
    function serials(M, id) {
        var by = {}, out = {};
        list(M).forEach(function (a) { a.rows.forEach(function (r, i) { var t = _text(r.serial).toLowerCase(); if (t) (by[t] = by[t] || []).push({ a: a, r: r, i: i }); }); });
        Object.keys(by).forEach(function (t) {
            if (by[t].length < 2) return;
            by[t].forEach(function (x) { var o = by[t][by[t][0] === x ? 1 : 0]; (out[x.a.id] = out[x.a.id] || {})[x.r.id] = 'Also on item ' + (o.i + 1) + (o.a.id === x.a.id ? '' : ' of ' + code(o.a)); });
        });
        return id === undefined ? out : out[id] || {};
    }

    // ── releases ───────────────────────────────────────────────────────────────────────────────────────────
    function _revNo(r) { var n = 0; for (var i = 0; i < r.length; i++) n = n * 26 + r.charCodeAt(i) - 64; return n; }
    function nextRev(a) { var n = (a.rev ? _revNo(a.rev) : 0) + 1, t = ''; while (n > 0) { t = String.fromCharCode(65 + (n - 1) % 26) + t; n = Math.floor((n - 1) / 26); } return t; }
    // canonical text: sorted keys, numbers to 12 figures, so it does not depend on the display units or on the order of the fields
    function canon(v) {
        if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
        if (_isObj(v)) return '{' + Object.keys(v).filter(function (k) { return v[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
        return typeof v === 'number' ? String(Number(v.toPrecision(12))) : JSON.stringify(v === undefined ? null : v);
    }
    function _content(a) { var c = _copy(a); ['id', 'state', 'rev', 'next', 'rels'].forEach(function (k) { delete c[k]; }); return c; }
    function fingerprint(x) { var h = _sha(), t = null; try { t = h ? h(canon(x)) : null; } catch (e) { t = null; } return (typeof t === 'string' && /^[0-9a-f]{64}$/.test(t)) ? t.slice(0, 16) : ''; }
    function _relFp(a, r) { return fingerprint({ no: a.no, rev: r.rev, by: r.by, role: r.role, date: r.date, open: r.open, content: r.snap }); }
    // release(M, id, {by, role, date}) → locked, with a revision letter and a fingerprint. Open steps do not stop a release; they are kept with it
    function release(M, id, o) {
        o = o || {};
        return _edit(M, id, function (a, W) {
            var by = _text(o.by, 60), role = _text(o.role, 60), date = _date(o.date);
            if (!a.rows.length) return _fail('NO_ROW', 'A record without items cannot be released.');
            if (!by || !role) return _fail('BAD_KIND', 'Enter who releases the record and in what role.');
            if (!date) return _fail('BAD_KIND', 'Enter the release date.');
            if (a.rels.length >= MAX.rels) return _fail('TOO_BIG', 'A record keeps up to ' + MAX.rels + ' releases: make a copy to go on.');
            var open = []; steps(a, { dup: serials(W, id) }).slice(0, 4).forEach(function (s) { s.open.forEach(function (t) { open.push(s.name + ': ' + t); }); });
            var r = { rev: nextRev(a), by: by, role: role, date: date, open: open.slice(0, 20), fp: '', snap: _content(a) };
            r.fp = _relFp(a, r);
            if (!r.fp) return _fail('STORAGE', 'The fingerprint of the record could not be made: the report module of the app is not loaded.');
            a.rels.push(r); a.rev = r.rev; a.state = 'released';
        });
    }
    function revise(M, id) {
        return _edit(M, id, function (a) { if (a.state !== 'released') return _fail('BAD_KIND', 'Only a released record is revised.'); Object.assign(a, _seen(a)); a.state = 'draft'; a.sign = []; Object.assign(a, clean(a)); }, { open: true });
    }
    function released(a, i) {
        var r = a.rels[i]; if (!r || !r.snap) return null;
        var b = clean(Object.assign({}, r.snap, { id: a.id, no: a.no })); b.state = 'released'; b.rev = r.rev; b.rels = [r];
        return b;
    }
    // edit detection, not a signature: the content of the kept release against the fingerprint given at the release
    function verify(a, i) { var r = a.rels[i]; if (!r || !r.fp || !r.snap || !_sha()) return null; return _relFp(a, r) === r.fp; }
    function qrText(a, i) {
        var r = _fin(i) ? a.rels[i] : (a.state === 'released' ? a.rels[a.rels.length - 1] : null);
        return 'ASSEMBLY ' + code(a) + (r ? ' REV ' + r.rev + ' FP ' + r.fp.toUpperCase() : ' DRAFT');
    }

    // ── the record in a string ─────────────────────────────────────────────────────────────────────────────
    function where(M, id) {
        var a = get(M, id), out = [], D = null; if (!a) return out;
        (M.strings || []).forEach(function (s) {
            var ix = []; s.rows.forEach(function (r, i) { if (r.grp === code(a)) ix.push(i); });
            if (!ix.length) return;
            D = D || _S().depths(M); var d = D.byString[s.id].rows;
            out.push({ sid: s.id, name: s.name, ids: ix.map(function (i) { return s.rows[i].id; }), top_ft: d[ix[0]].top, bot_ft: d[ix[ix.length - 1]].bot, whole: ix[ix.length - 1] - ix[0] === ix.length - 1 });
        });
        return out;
    }
    // the rows that go into a string: the record's own fields stay on the record. The serial numbers stay there too: the check SERIAL_DUP
    // counts the rows of the strings and of the records together, so a copy would be reported as a second part of the same number
    function _outRows(a, tag) {
        return a.rows.map(function (r) { r = _copy(r); delete r.id; OWN_NUM.concat(OWN_TXT).forEach(function (k) { delete r[k]; }); if (!SERIALS_IN_STRING) delete r.serial; if (tag) r.grp = tag; return r; });
    }
    function _put(M, sid, rows, md, tag, o) {
        var S = _S(), first = rows[0], r = md === null ? S.op.insertAssembly(M, sid, S.find(M, sid).obj.rows.length, rows, tag, o) : S.op.placeAt(M, sid, first, md, o);
        if (!r.ok || md === null || rows.length === 1) return r;
        var i = S.find(r.M, r.sel[0]).i, q = S.op.insertAssembly(r.M, sid, i + 1, rows.slice(1), tag, o);
        return q.ok ? { ok: true, M: q.M, sel: r.sel.concat(q.sel), notes: r.notes.concat(q.notes) } : q;
    }
    // insert(M, id, sid, md | null, {mode, fmt}): the top of the assembly at a measured depth, or (null) below the last row of the string
    function insert(M, id, sid, md, o) {
        o = o || {};
        var a = get(M, id), f = a ? _S().find(M, sid) : null, w;
        if (!a) return _fail('NO_ROW', NO_REC);
        if (!f || f.type !== 'string') return _fail('NO_STRING', 'Pick the string the assembly goes into.');
        if (!a.rows.length) return _fail('NO_ROW', 'The record has no items yet.');
        if ((w = where(M, id)).length) return _fail('BAD_KIND', code(a) + ' is already in ' + w[0].name + ' at ' + _F().depth(w[0].top_ft) + '. One record is one assembly: make a copy of it for a second one.');
        var r = _put(M, sid, _outRows(a, code(a)), md, code(a), { mode: md === null ? 'push' : o.mode, fmt: o.fmt || _F() });
        return r.ok ? Object.assign(r, { id: id }) : r;
    }
    var CMP = [['kind', 'item'], ['name', 'name'], ['len_ft', 'length'], ['od_in', 'outside diameter'], ['id_in', 'inside diameter'], ['wt_ppf', 'weight'], ['grade', 'grade'], ['conn', 'connection'], ['topEnd', 'top end'], ['botEnd', 'bottom end'], ['material', 'material'], ['rating_psi', 'rating'], ['partNo', 'part number']];
    function _fold(rows) {      // equal joints of free pipe side by side are one run in a string
        var out = [], key = function (r) { return canon(CMP.filter(function (c) { return c[0] !== 'len_ft'; }).map(function (c) { return r[c[0]] == null ? null : r[c[0]]; })); };
        rows.forEach(function (r) { var p = out[out.length - 1]; if (p && _isPipe(r.kind) && !r.lens_ft && !p.lens_ft && key(p) === key(r)) p.len_ft += r.len_ft; else out.push(_copy(r)); });
        return out;
    }
    function differs(M, id, sid) {
        var a = get(M, id), w = where(M, id).filter(function (x) { return x.sid === sid; })[0], out = [];
        if (!a || !w) return out;
        var s = _S().find(M, sid).obj, A = _fold(_outRows(a)), B = _fold(s.rows.filter(function (r) { return w.ids.indexOf(r.id) !== -1; }));
        if (!w.whole) out.push('Other rows are between its items in the string.');
        if (A.length !== B.length) out.push('The string has ' + _plural(B.length, 'item', 'items') + ' of it, the record has ' + A.length + '.');
        else A.forEach(function (r, i) {
            var d = CMP.filter(function (c) { var x = r[c[0]], y = B[i][c[0]]; if (x == null || x === '') return false; return _fin(x) ? !(_fin(y) && Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(x))) : x !== y; }).map(function (c) { return c[1]; });
            if (d.length) out.push('Item ' + (i + 1) + ' (' + r.name + '): ' + d.join(', ') + '.');
        });
        return out;
    }
    // what a change of a group did to the rows beside it, before against after: the inner steps (out, then in) each tell half of it. The notes name every
    // row that moved, every pipe run that gave or took length, and the string bottom
    function _net(M, W, sid, tag, top, F) {
        function read(X) {
            var D = _S().depths(X).byString[sid], q = { bot: D.bot, rows: [], top: null };
            _S().find(X, sid).obj.rows.forEach(function (r, i) { if (r.grp !== tag) q.rows.push({ r: r, n: i + 1, top: D.rows[i].top }); else if (q.top === null) q.top = D.rows[i].top; });
            return q;
        }
        var A = read(M), B = read(W), out = [], mv = [], byId = {}, used = {}, far = function (v) { return Math.abs(v) > EPS; }, nm = function (x) { return _text(x.r.name, 60) + ' (row ' + x.n + ')'; };
        // a pipe run beside the group can be joined with the next one and parted again: it is the same run at the same place, under a new id
        var even = A.rows.length === B.rows.length && A.rows.every(function (x, i) { return x.r.kind === B.rows[i].r.kind && x.r.name === B.rows[i].r.name; });
        A.rows.forEach(function (x) { byId[x.r.id] = x; });
        if (B.top !== null && far(B.top - top)) out.push(_note('OCCUPIED', tag + ' now starts at ' + F.depth(B.top) + ', not at ' + F.depth(top) + '.'));
        B.rows.forEach(function (y, i) {
            var x = even ? A.rows[i] : byId[y.r.id], d;
            if (!x) { out.push(_note('TOOK', nm(y) + ', ' + F.len(y.r.len_ft) + ' long, was added beside the assembly.')); return; }
            used[x.r.id] = 1; d = y.top - x.top;
            if (far(y.r.len_ft - x.r.len_ft)) out.push(_note('TOOK', nm(y) + ' is now ' + F.len(y.r.len_ft) + ' long; it was ' + F.len(x.r.len_ft) + '.'));
            else if (far(d)) { var g = mv.filter(function (q) { return !far(q.d - d); })[0]; if (!g) mv.push(g = { d: d, L: [] }); g.L.push(nm(y) + ' now at ' + F.depth(y.top)); }
        });
        A.rows.forEach(function (x) { if (!used[x.r.id]) out.push(_note('TOOK', _text(x.r.name, 60) + ' at ' + F.depth(x.top) + ', ' + F.len(x.r.len_ft) + ' long, gave all of its length or became part of the next run.')); });
        mv.forEach(function (g) {
            var how = ' moved ' + (g.d > 0 ? 'down' : 'up') + ' by ' + F.len(Math.abs(g.d)) + ': ';
            _pack(g.L).forEach(function (t, k) { out.push(_note('PUSHED', (k ? 'Also' : _plural(g.L.length, 'row', 'rows')) + how + t + '.')); });
        });
        if (far(B.bot - A.bot)) out.push(_note('PUSHED', 'The string bottom moved ' + (B.bot > A.bot ? 'down' : 'up') + ' by ' + F.len(Math.abs(B.bot - A.bot)) + ' to ' + F.depth(B.bot) + '.'));
        return out;
    }
    // resync: the rows in the string are taken out and the record's rows go in at the same depth; a control line that ended in the assembly ends
    // on the item at the same place again when it is the same kind of item
    var STAYS = { id: 0, grp: 0, kind: 0, name: 0, len_ft: 0, lens_ft: 0, count: 0, jt_ft: 0, lenNom: 0, state: 1, label: 1, barrier: 1, note: 1 };      // 0 = from the record, 1 = from the drawn row
    function resync(M, id, sid, o) {
        o = Object.assign({ fmt: _F() }, o || {});
        var a = get(M, id), w = a ? where(M, id).filter(function (x) { return x.sid === sid; })[0] : null, S = _S();
        if (!w) return _fail('NO_ROW', 'The assembly is not in that string any more.');
        if (!a.rows.length) return _fail('NO_ROW', 'The record has no items: take the assembly out of the string instead.');
        var old = S.find(M, sid).obj.rows, lines = (M.lines || []).filter(function (l) { return w.ids.indexOf(l.toRow) !== -1; }).map(function (l) { var i = w.ids.indexOf(l.toRow); return { l: l, i: i, kind: old.filter(function (r) { return r.id === l.toRow; })[0].kind }; });
        var d = S.op.deleteRows(M, sid, w.ids, o); if (!d.ok) return d;
        // what the record does not say stays with the drawn row: its state, label, barrier mark and note always, and every field that the record leaves blank (flow2-7)
        var out = _outRows(a, code(a)), was = old.filter(function (q) { return w.ids.indexOf(q.id) !== -1; }), kept = {};
        _pairs(out, was).forEach(function (p) {
            kept[p[1].id] = 1;
            var same = p[0].od_in == null || p[1].od_in == null || Math.abs(p[0].od_in - p[1].od_in) <= 0.002;
            Object.keys(p[1]).forEach(function (k) {
                if (STAYS[k] === 0 || p[1][k] == null || p[1][k] === '') return;
                if (STAYS[k] !== 1 && p[0][k] != null && p[0][k] !== '') return;
                if ((k === 'id_in' || k === 'wt_ppf') && !same) return;      // the bore and the weight of another size
                p[0][k] = _copy(p[1][k]);
            });
        });
        var goes = was.filter(function (q) { return !kept[q.id] && !_isPipe(q.kind); }).map(function (q) { return _text(q.name, 40); });
        var r = _put(d.M, sid, out, w.top_ft, code(a), o); if (!r.ok) return r;
        var W = r.M, lost = 0, rows = S.find(W, sid).obj.rows.filter(function (x) { return x.grp === code(a); });
        lines.forEach(function (x) { var t = rows[x.i], q = (t && t.kind === x.kind) ? S.op.addLine(W, Object.assign({}, x.l, { toRow: t.id })) : null; if (q && q.ok) W = q.M; else lost++; });
        var notes = [_note('TOOK', code(a) + ' in ' + w.name + ' is now as its record.')].concat(r.notes.filter(function (n) { return n.code === 'OCCUPIED' || n.code === 'SNAPPED' || n.code === 'NOMINAL_LEN'; }), _net(M, W, sid, code(a), w.top_ft, o.fmt));
        _pack(goes).forEach(function (t) { notes.push(_note('TOOK', 'Not matched with an item of the record, so what was entered on it is gone: ' + t + '.')); });
        if (lost) notes.push(_note('LINE_REMOVED', _plural(lost, 'line ended', 'lines ended') + ' on an item that is no longer there and was removed.'));
        return { ok: true, M: W, sel: r.sel, notes: notes, id: id };
    }
    // fromRows: a record from rows of a string, side by side; they become the group of the record
    function fromRows(M, sid, ids, o) {
        var S = _S(), f = S.find(M, sid), s = f && f.type === 'string' ? f.obj : null, ix = [];
        if (!s) return _fail('NO_STRING', 'Pick the rows of one string first.');
        s.rows.forEach(function (r, i) { if (ids.indexOf(r.id) !== -1) ix.push(i); });
        if (!ix.length) return _fail('NO_ROW', 'Select the rows of the assembly in the drawing or in the tally first.');
        if (ix[ix.length - 1] - ix[0] !== ix.length - 1) return _fail('BAD_ORDER', 'The rows of an assembly must follow each other: select them without a gap.');
        var rows = ix.map(function (i) { return s.rows[i]; }), t = rows.filter(function (r) { return r.grp; })[0];
        if (t) return _fail('BAD_KIND', t.name + ' already belongs to the group ' + t.grp + '.');
        var c = create(M, { name: o && o.name, pipe: s.pipe, rows: rows }); if (!c.ok) return c;
        var W = c.M, notes = [], k = 0;
        var g = S.op.group(W, sid, rows.map(function (r) { return r.id; }), code(get(W, c.id))); if (!g.ok) return g;
        W = g.M;
        if (!SERIALS_IN_STRING) rows.forEach(function (r) { if (!r.serial) return; var u = S.op.updateRow(W, sid, r.id, { serial: null }, { mode: 'push' }); if (u.ok) { W = u.M; k++; } });
        if (k) notes.push(_note('TOOK', _plural(k, 'serial number is', 'serial numbers are') + ' now kept on the record.'));
        return _done(W, c.id, notes);
    }
    function saveTemplate(a, name, o) {
        var L = _L(), rows = a.rows.map(function (r) { r = _copy(r); OWN_NUM.concat(OWN_TXT).forEach(function (k) { delete r[k]; }); return r; });
        if (!L || !L.userLib) return _fail('STORAGE', 'The library of this device is not loaded.');
        return L.userLib.save({ type: 'asm', name: _text(name) || a.name, rows: rows, size_in: a.pipe.od_in }, o);
    }

    // ── typed text ─────────────────────────────────────────────────────────────────────────────────────────
    var VERB = /^\s*(?:delete|remove|del|move|swap|duplicate|copy|rename|set|change|replace|group|ungroup)\b/i;
    var LEN = /[\s,]+(?:length|len|long)?\s*(\d[\d.,\u00a0 ]*(?:\s\d+\/\d+)?)\s*(feet|foot|ft|metres|meters|metre|meter|m|mm|cm|inches|inch|in|'|")\s*(?:long)?$/i;
    function _item(part) {
        var F = _F(), L = _L(), t = part.replace(/^\s*(?:add|insert|then|and|a|an|the)\s+/i, '').replace(/^\s*(?:a|an|the)\s+/i, '').trim(), n = 1, len = null, m;
        if (/\s(?:at|to|above|below|before|after|from)\s/i.test(' ' + t + ' ')) return { err: 'A record is a list of items in order, without depths. Name the items from the top down, for example: ' + (F.metric() ? 'pup joint 3 m; landing nipple' : 'pup joint 10 ft; landing nipple') + '.' };
        if ((m = /^(\d{1,2})\s*(?:x|\u00d7|off)?\s+(?=[A-Za-z])/i.exec(t))) { n = +m[1]; t = t.slice(m[0].length); }
        if ((m = LEN.exec(' ' + t))) {
            var q = F.qty(m[1].trim() + ' ' + m[2], 'length');
            if (!q || !(q.v > 0) || (q.cat !== 'length' && q.cat !== 'lengthSmall')) return { err: '\u201c' + (m[1] + m[2]).trim() + '\u201d is not a length.' };
            len = q.cat === 'lengthSmall' ? q.v / 12 : q.v; if (len > MAX.len_ft) return { err: _tooLong() }; t = (' ' + t).slice(0, m.index).trim();
        }
        if (!t || n < 1) return { err: 'Name an item to add.' };
        var hit = L.find(t).filter(function (h) { var e = L.entry(h.key); return e && Array.isArray(e.roles) && e.roles.length; });
        if (!hit.length) return { err: 'There is no item called \u201c' + _text(t, 60) + '\u201d in the library.' };
        if (hit[0].how !== 'exact' && hit.length > 1 && hit[1].score > hit[0].score - 0.05) return { err: '\u201c' + _text(t, 60) + '\u201d can be ' + hit.slice(0, 4).map(function (h) { return L.entry(h.key).name; }).join(', ') + '. Which one?' };
        var row = { kind: hit[0].key }; if (len) row.len_ft = len; if (hit[0].size_in) row.od_in = hit[0].size_in;
        return { row: row, n: n, name: L.entry(hit[0].key).name, ask: hit[0].how === 'fuzzy' ? t : null };
    }
    // the row commands that the record does itself: a move beside another item, a swap, a new name. null = not one of them
    function _own2(b, t) {
        var m, n = b.rows.length, at = function (k) { return k >= 1 && k <= n ? k - 1 : -1; }, miss = function (k) { return { err: 'There is no item ' + k + ': the record has ' + _plural(n, 'item', 'items') + '.' }; };
        function mv(i, d) { return _op(b, 'moveBy', [[b.rows[i].id], d]); }
        if ((m = /^move\s+row\s+(\d{1,3})\s+(?:to\s+)?(?:(above|before|over|below|after|under)\s+row\s+(\d{1,3})|(?:the\s+)?(top|bottom|end))$/i.exec(t))) {
            var i = at(+m[1]), up = m[2] ? /^(above|before|over)$/i.test(m[2]) : /^top$/i.test(m[4]), j = m[2] ? at(+m[3]) : (up ? 0 : n - 1), d, nm, r;
            if (i < 0) return miss(+m[1]); if (j < 0) return miss(+m[3]);
            d = m[2] && i === j ? 0 : (up ? (i < j ? j - 1 - i : j - i) : (i < j ? j - i : j + 1 - i)); if (!m[2] && i === j) d = 0;
            nm = b.rows[i].name;
            if (!d) return { err: nm + ' is already item ' + (i + 1) + ': nothing to move.' };
            r = mv(i, d); return r.ok === false ? { err: r.error.text } : { text: 'Move ' + nm + ' from item ' + (i + 1) + ' to item ' + (i + 1 + d) + '.', notes: r.notes };
        }
        if ((m = /^swap\s+rows?\s+(\d{1,3})\s+(?:and|with)\s+(?:row\s+)?(\d{1,3})$/i.exec(t))) {
            var p = Math.min(+m[1], +m[2]), q = Math.max(+m[1], +m[2]), a = at(p), c = at(q), x, y;
            if (a < 0) return miss(p); if (c < 0) return miss(q); if (a === c) return { err: 'Name two different items to swap.' };
            var na = b.rows[a].name, nc = b.rows[c].name;
            x = mv(a, c - a); if (x.ok === false) return { err: x.error.text };
            y = c - a > 1 ? mv(c - 1, a - c + 1) : { notes: [] }; if (y.ok === false) return { err: y.error.text };
            return { text: 'Swap item ' + p + ' (' + na + ') and item ' + q + ' (' + nc + ').', notes: x.notes.concat(y.notes) };
        }
        if ((m = /^rename\s+row\s+(\d{1,3})\s+(?:to|as)\s+(.+)$/i.exec(t))) {
            var k = at(+m[1]), s = _text(m[2].replace(/^["\u201c'](.*)["\u201d']$/, '$1')), o;
            if (k < 0) return miss(+m[1]); if (!s) return { err: 'Write the new name after \u201cto\u201d.' };
            var was = b.rows[k].name, z = _op(b, 'updateRow', [b.rows[k].id, { name: s }]); if (z.ok === false) return { err: z.error.text };
            o = { text: 'Name of item ' + (k + 1) + ': ' + s + ' (was ' + was + ').', notes: z.notes }; return o;
        }
        if (/^move\s+row\s+\d+\s+(?:to|at)\s+\d/i.test(t)) return { err: 'A record is a list of items in order, without depths. Move an item with \u201cmove row 3 above row 1\u201d or \u201cmove row 3 up\u201d.' };
        return null;
    }
    function say(M, id, text, env) {
        var a = get(M, id), F = _F(), lines = [], label = '', t = String(text == null ? '' : text).trim();
        function no(x) { return { ok: false, M: null, lines: [{ kind: 'error', text: _clip(x) }], error: { code: 'BAD_KIND', text: _clip(x) } }; }
        if (!a) return no(NO_REC);
        if (a.state === 'released') return no(code(a) + ' is released and cannot be changed. Revise it first.');
        if (!t) return no('Type the items from the top down, for example: ' + (F.metric() ? 'pup joint 3 m; landing nipple' : 'pup joint 10 ft; landing nipple') + '.');
        var r = _edit(M, id, function (b) {
            if (VERB.test(t)) {
                // 'item 3' is 'row 3', but not in a value ("rename row 1 to Item 2")
                var cut = /\s(?:to|as)\s(?!above|below|before|after)/i.exec(t), hd = cut ? t.slice(0, cut.index) : t; t = hd.replace(/\bitem(s?)(?=\s+\d)/gi, 'row$1') + t.slice(hd.length);
                var self = _own2(b, t.replace(/[\s.]+$/, '')); if (self && self.err) return no(self.err);
                if (self) { lines.push({ kind: 'do', text: _clip(self.text) }); label = code(b) + ': ' + self.text.replace(/\.$/, ''); return { notes: self.notes }; }
                var C = G.WTS_schem_cmd, P = null, B = bench(b);
                try { P = C.plan(B, t, { metric: F.metric(), sid: 's1', sel: (env && env.sel) || [], ctx: null, fmt: F, mode: 'push' }); } catch (e) { P = null; }
                if (!P || !P.ok) return no((P && P.errors && P.errors[0] && P.errors[0].code !== 'UNKNOWN_VERB' && P.lines[0] && !/There is no .row/.test(P.lines[0].text) && P.lines[0].text) || 'That could not be read. Try for example: delete row 2; move row 3 above row 1; duplicate row 1; set length of row 1 to ' + (F.metric() ? '3 m' : '10 ft') + '.');
                var X = P.M2, same = X && canon(Object.assign({}, X, { strings: 0, next: 0 })) === canon(Object.assign({}, B, { strings: 0, next: 0 }));
                if (P.page || !same || X.strings.length !== 1 || (P.lines || []).some(function (l) { return / was extended with /.test(l.text); })) return no('Only the items of this record can be changed here.');
                var old = {}, notes = []; b.rows.forEach(function (x) { old[x.id] = 1; });
                X = _copy(X); X.strings[0].rows.forEach(function (x) { if (!old[x.id]) _blankPart(x); });
                P.lines.filter(function (l) { return l.kind === 'do' || l.kind === 'ask'; }).forEach(function (l) { lines.push({ kind: l.kind, text: l.text }); });
                label = P.label || lines[0].text;
                return _takeRows(b, X, notes);
            }
            // a comma parts two items when a name follows, or a space and a count; the comma of 3,5 does neither
            var parts = t.split(/[;\n]|,(?=\s*(?!length|len\b|long)[A-Za-z]|\s+\d{1,2}\s*(?:x\s*)?\s[A-Za-z]{3,})/i).map(function (x) { return x.trim(); }).filter(Boolean);
            for (var i = 0; i < parts.length; i++) {
                var it = _item(parts[i]); if (it.err) return no(it.err);
                for (var k = 0; k < it.n; k++) { var q = _add(b, it.row, null); if (q.ok === false) return q; }
                var last = b.rows[b.rows.length - 1];
                if (it.ask) lines.push({ kind: 'ask', text: '\u201c' + it.ask + '\u201d is read as ' + it.name + '.' });
                lines.push({ kind: 'do', text: 'Add ' + (it.n > 1 ? it.n + ' \u00d7 ' : '') + it.name + ', ' + (last.lenNom ? '\u2248 ' : '') + F.len(last.len_ft) + (it.n > 1 ? ' each' : '') + ', as item ' + (b.rows.length - it.n + 1) + (it.n > 1 ? ' to ' + b.rows.length : '') + '.' });
            }
            label = parts.length === 1 ? lines[lines.length - 1].text.replace(/\.$/, '') : 'Add ' + _plural(parts.length, 'entry', 'entries') + ' to ' + code(b);
        });
        if (!r.ok) return Object.assign({ M: null, lines: [{ kind: 'error', text: r.error.text }] }, r);
        return { ok: true, M: r.M, sel: [], notes: r.notes, id: id, label: label, lines: lines.concat(r.notes.map(function (n) { return { kind: 'note', text: n.text }; })) };
    }

    // ── the drawing with balloons ──────────────────────────────────────────────────────────────────────────
    function drawing(a, o) {
        o = o || {};
        var D = G.WTS_schem_draw; if (!D || !a.rows.length) return null;
        var w = 230, paper = o.theme !== 'dark', opt = { theme: paper ? 'paper' : 'dark', labels: 'off', width: w, compact: true, numbers: false, marks: false, shoes: false, rock: false, barriers: false, tvd: false, scale: 'fit', sid: 's1', fmt: _F(), uid: (o.uid || 'wsa') + '-' };
        if (o.height) opt.height = Math.max(160, o.height);
        var B = bench(a), r = D.svg(B, null, opt), it = D.layout(B, null, opt).items.filter(function (x) { return x.type === 'row'; });
        if (!it.length) return null;
        var x0 = Infinity, x1 = -Infinity, y0 = it[0].y0, y1 = it[it.length - 1].y1;
        it.forEach(function (x) { x0 = Math.min(x0, x.x0); x1 = Math.max(x1, x.x1); });
        x0 -= 6; x1 += 6;
        var ow = x1 - x0, H = y1 - y0 + 8, R = 9, bx = ow + 24, W = bx + 14, ink = paper ? '#24292f' : '#e6edf3', out = '', y = -Infinity, ys = [];
        it.forEach(function (x) { y = Math.max(y + 2 * R + 2, (x.y0 + x.y1) / 2 - y0 + 4); ys.push(y); });
        var over = ys[ys.length - 1] + R + 2 - H; if (over > 0) for (var k = ys.length - 1, lim = H - R - 2; k >= 0 && ys[k] > lim; k--) { ys[k] = lim; lim -= 2 * R + 2; }
        if (ys[0] < R + 1) { var sh = R + 1 - ys[0]; ys = ys.map(function (v) { return v + sh; }); }
        H = Math.max(H, ys[ys.length - 1] + R + 2);
        it.forEach(function (x, i) {
            var cy = Math.round((x.y0 + x.y1) / 2 - y0 + 4), by = Math.round(ys[i] * 10) / 10;
            out += '<path d="M' + (ow - 6) + ' ' + cy + 'L' + (bx - R) + ' ' + by + '" stroke="' + ink + '" stroke-width=".7" fill="none"/><circle cx="' + bx + '" cy="' + by + '" r="' + R + '" fill="' + (paper ? '#fff' : '#161b22') + '" stroke="' + ink + '"/>' +
                '<text x="' + bx + '" y="' + (by + 3.5) + '" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" font-weight="700" fill="' + ink + '">' + (i + 1) + '</text>';
        });
        H = Math.ceil(H); W = Math.ceil(W);
        // the drawing core's own picture, cut to the parts (its depth ruler and reference line mean nothing for an assembly on the bench)
        var inner = r.svg.replace(/^<svg\b[^>]*>/, '<svg x="0" y="4" width="' + ow.toFixed(1) + '" height="' + (y1 - y0).toFixed(1) + '" viewBox="' + x0.toFixed(1) + ' ' + (y0 + 1.4).toFixed(1) + ' ' + ow.toFixed(1) + ' ' + (y1 - y0 - 1.4).toFixed(1) + '" preserveAspectRatio="none">');
        return { width: W, height: H, svg: '<svg xmlns="http:' + '//www' + '.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(code(a) + ' ' + a.name + ', ' + _plural(a.rows.length, 'numbered item', 'numbered items')) + '">' +
            '<rect width="' + W + '" height="' + H + '" fill="' + (paper ? '#ffffff' : '#0d1117') + '"/>' + inner + out + '</svg>' };
    }

    // ── the A4 sheet and the workbook ──────────────────────────────────────────────────────────────────────
    function _v(F, v, cat, lo, hi) { return _fin(v) ? F.fmt(F.dv(v, cat), lo, hi) : DASH; }
    function _diaT(F, v) { return _fin(v) ? (F.metric() ? F.fmt(F.dv(v, 'lengthSmall'), 1, 1) : F.fmt(v, 0, 3)) : DASH; }
    var OLD = 'entered before the last change to the items';
    function _res(r, stale, none) { return (r || none) + (stale ? ' (' + OLD + ')' : ''); }
    var DFT = { pass: 'Pass', fail: 'Fail', na: 'n/a' }, RES = { pass: 'Pass', fail: 'Fail', rise: 'Check: rise' }, NOT = 'not entered';
    function _side(k) { for (var i = 0; i < SIDES.length; i++) if (SIDES[i][0] === k) return SIDES[i][1]; return DASH; }
    function _pipeText(p) { var F = _F(); return p.od_in ? F.sizeName(p.od_in) + (p.wt_ppf ? ' ' + F.fmt(F.dv(p.wt_ppf, 'linearMass'), 1, 2) + ' ' + F.lab('linearMass', 'lb/ft') : '') + (p.grade ? ' ' + p.grade : '') : DASH; }
    var NOTE = 'A record of what was entered: torque ranges, test pressures and special drifts are entered values, not taken from a standard. The standard drift is that of the pipe table of the app. ' +
        'The fingerprint shows whether the released content was changed; it is not a signature.';
    var SHEET_CSS = '.wsa-mk{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;font-size:10px;color:#1f2328}.wsa-mk svg{display:block;flex:0 0 auto}' + '.wsa-sh{font:12px/1.4 Arial,Helvetica,sans-serif;color:#1f2328;background:#fff}.wsa-sh *{box-sizing:border-box}.wsa-hd{display:flex;gap:14px;align-items:flex-start;border:1.5px solid #1f2328;padding:10px 12px;margin-bottom:10px}' +
        '.wsa-hd>div{flex:1 1 auto;min-width:0}.wsa-hd .wsa-q{flex:0 0 118px;text-align:center;font:9px/1.25 "Courier New",monospace;overflow-wrap:anywhere}.wsa-q svg,.wsa-q img{display:block;width:112px;height:112px;margin:0 auto 2px}' +
        '.wsa-no{font-size:22px;font-weight:700}.wsa-nm{font-size:15px;font-weight:700;margin-bottom:4px;overflow-wrap:anywhere}.wsa-st{display:inline-block;border:1px solid #1f2328;border-radius:3px;padding:1px 7px;font-weight:700;margin-left:8px;font-size:12px;vertical-align:3px}' +
        '.wsa-sh h2{font-size:12.5px;margin:12px 0 4px;padding:0 0 2px;border:0;border-bottom:1px solid #1f2328;color:#1f2328;background:none}.wsa-sh table{border-collapse:collapse;width:100%;margin:0;font-size:11px}.wsa-sh th,.wsa-sh td{border:1px solid #8c959f;padding:3px 5px;text-align:left;vertical-align:top;color:#1f2328;background:#fff;overflow-wrap:anywhere}' +
        '.wsa-sh th{background:#eef1f4;font-weight:700;overflow-wrap:normal;word-break:normal}.wsa-sh td.n,.wsa-sh th.n{text-align:right;font-variant-numeric:tabular-nums}.wsa-kv{display:grid;grid-template-columns:repeat(3,1fr);gap:2px 14px}.wsa-kv span{color:#57606a}.wsa-two{display:flex;gap:14px;align-items:flex-start}.wsa-two>figure{flex:0 0 auto;margin:0}.wsa-two>div{flex:1 1 auto;min-width:0}' +
        '.wsa-sign td{height:30px}.wsa-pre{white-space:pre-wrap;overflow-wrap:anywhere}.wsa-pg{break-before:page;page-break-before:always}.wsa-pics{display:grid;grid-template-columns:1fr 1fr;gap:12px}.wsa-pics figure{margin:0;break-inside:avoid;border:1px solid #8c959f;padding:6px}.wsa-pics img{display:block;width:100%;height:270px;object-fit:contain;background:#fff}' +
        '.wsa-ft{color:#57606a;font-size:10px;margin-top:10px}.wsa-bad{font-weight:700}@page{size:A4;margin:12mm}@media print{.wsa-sh tr,.wsa-sh figure{break-inside:avoid}.wsa-sh h2{break-after:avoid}.wsa-sh{-webkit-print-color-adjust:exact;print-color-adjust:exact}}';
    // the record shown: a release when i is given (or the record is released), else the draft as it is
    function _shown(M, id, i) {
        var a = get(M, id); if (!a) return null;
        if (!_fin(i) && a.state === 'released') i = a.rels.length - 1;
        var b = _fin(i) ? released(a, i) : null;
        return { a: a, b: b || a, r: b ? a.rels[i] : null, i: b ? i : null };
    }
    function sheet(M, id, o) {
        o = o || {};
        var X = _shown(M, id, o.i); if (!X) return null;
        var F = _F(), b = X.b, S = sums(b), D = drift(b), lu = F.lab('length', 'ft'), su = F.lab('lengthSmall', 'in'), tu = F.lab('torque', 'lbf\u00b7ft'), pu = F.lab('pressure', 'psi'), h = '', Q = G.WTS_qr;
        var td = function (v, n, bad) { return '<td class="' + (n ? 'n' : '') + (bad ? ' wsa-bad' : '') + '">' + esc(v == null || v === '' ? DASH : v) + '</td>'; };
        var tbl = function (head, rows) { return '<table><thead><tr>' + head.map(function (x) { return '<th' + (x.charAt(0) === '>' ? ' class="n"' : '') + '>' + esc(x.replace(/^>/, '')) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.join('') + '</tr>'; }).join('') + '</tbody></table>'; };
        var kv = function (l) { return '<div class="wsa-kv rrow">' + l.map(function (x) { return '<div><span>' + esc(x[0]) + '</span> <b>' + esc(x[1] == null || x[1] === '' ? DASH : x[1]) + '</b></div>'; }).join('') + '</div>'; };
        var sec = function (t, body) { return '<h2>' + esc(t) + '</h2>' + body; };
        var tag = code(b) + (X.r ? ' Rev ' + X.r.rev : ' draft') + ', ' + b.name, txt = qrText(X.a, X.i == null ? undefined : X.i), m = Q ? Q.encode(txt, { ec: 'M' }) : null;
        var SH = G.WTS_schem_sheet;      // the maker's mark, the same as on the drawing sheets; the app's report (o.app) has the logo in its header and the line in its footer
        if (!o.app) h += '<div class="wsa-mk">' + (SH && SH.logo ? SH.logo(0, 0, 30).replace('<svg ', '<svg role="img" aria-label="H2Oil" ') : '') + '<span>Generated by H2Oil Well Schematic Builder</span></div>';
        h += '<div class="wsa-hd rp-sec"><div><span class="wsa-no">' + esc(code(b)) + '</span><span class="wsa-st">' + esc(X.r ? 'Rev ' + X.r.rev : 'DRAFT') + '</span><div class="wsa-nm">' + esc(b.name) + '</div>' +
            kv([['Well', o.well], ['Pipe', _pipeText(b.pipe)], ['Items', String(S.items)], ['Length', F.len(S.len_ft) + (S.nom ? ' \u2248' : '')], ['Measured length', S.meas_ft === null ? NOT : F.len(S.meas_ft)], ['Largest OD', sizeText(S.maxOd, S.noOd, 'OD', F)], ['Smallest bore', sizeText(S.minId, S.noId, 'ID', F)],
                ['Drift', D.size_in ? F.dia(D.size_in) : DASH], [X.r ? 'Released' : 'State', X.r ? X.r.date + ', ' + X.r.by + ' (' + X.r.role + ')' : 'Draft, not released']]) + '</div>' +
            (m ? '<div class="wsa-q">' + (o.qrPng ? '<img src="' + esc(o.qrPng) + '" alt="QR code">' : Q.svg(m, 112, { title: txt })) + esc(txt) + '</div>' : '') + '</div>';
        if (X.r && verify(X.a, X.i) === false) h += '<div class="wsa-pre wsa-bad">This content does not match the fingerprint of the release: it was changed after the release.</div>';
        var dr = drawing(b, { height: Math.min(520, Math.max(220, b.rows.length * 34)), uid: 'wsash' });
        h += sec('Items, from the top down', '<div class="wsa-two">' + (dr ? '<figure>' + dr.svg + '</figure>' : '') + '<div>' + tbl(['#', 'Item', 'Tag', 'OD \u00d7 ID (' + su + ')', '>Length (' + lu + ')', '>Measured (' + lu + ')', 'Serial no.', 'Part no.', 'Pre-drift'], b.rows.map(function (r, i) {
            return [td(i + 1), td(r.name), td(r.tag), td(_diaT(F, r.od_in) + ' \u00d7 ' + _diaT(F, r.id_in)), td((r.lenNom ? '\u2248 ' : '') + _v(F, r.len_ft, 'length', 3, 3), 1), td(_v(F, r.meas_ft, 'length', 3, 3), 1), td(r.serial), td(r.partNo), td(DFT[r.dft], 0, r.dft === 'fail')];
        })) + '</div></div>');
        var C = conns(b), MK = { ok: 'In range', low: 'Below minimum', high: 'Above maximum' };
        h += sec('Make-up', kv([['Made up by', b.mk.by || NOT], ['Date', b.mk.date || NOT], ['Thread compound', b.mk.compound], ['Torque unit / tong', b.mk.tool]]) + (C.length ? tbl(['Connection', 'Between', '>Minimum (' + tu + ')', '>Optimum', '>Maximum', '>Applied', 'Result'], C.map(function (c) {
            return [td((c.i + 1) + ' \u2013 ' + (c.i + 2)), td(c.up.name + ' / ' + c.lo.name + ((c.up.botEnd || c.lo.topEnd) ? ' (' + [c.up.botEnd, c.lo.topEnd].filter(Boolean).join(' \u00d7 ') + ')' : ''))].concat([c.min, c.opt, c.max, c.app].map(function (v) { return td(_v(F, v, 'torque', 0, 0), 1); }), [td(MK[c.mark], 0, c.mark && c.mark !== 'ok')]);
        })) : ''));
        h += sec('Drift after make-up', kv([['Drift size', D.size_in ? F.dia(D.size_in) + (D.special ? ' (special)' : ' (pipe table)') : DASH], ['Smallest bore', D.noId ? sizeText(D.min_in, D.noId, 'ID', F) : (D.min_in ? F.dia(D.min_in) + ' (' + D.min_row.name + ')' : DASH)], ['Result', _res(RES[b.drift.result], b.drift.stale, NOT)], ['By', b.drift.by], ['Date', b.drift.date], ['Remark', b.drift.note]]));
        h += sec('Pressure tests' + (b.lim_pct !== null ? ' (accepted drop ' + F.fmt(b.lim_pct, 0, 2) + ' %)' : ''), b.tests.length ? tbl(['Test', 'Side', '>Pressure (' + pu + ')', '>Hold (min)', '>End (' + pu + ')', '>Drop (' + pu + ')', '>Drop (%)', 'Date', 'Result'], b.tests.map(function (t) {
            var q = test(t, b.lim_pct);
            return [td(t.name), td(_side(t.side)), td(_v(F, t.p_psi, 'pressure', 0, 0), 1), td(_fin(t.hold_min) ? F.fmt(t.hold_min, 0, 1) : DASH, 1), td(_v(F, t.end_psi, 'pressure', 0, 0), 1), td(_v(F, q.drop_psi, 'pressure', 0, 0), 1), td(_fin(q.drop_pct) ? F.fmt(q.drop_pct, 2, 2) : DASH, 1), td(t.date), td(_res(RES[q.verdict], t.stale, 'no limit set'), 0, q.verdict === 'fail' || q.verdict === 'rise' || t.stale)];
        })) : '<div>None entered.</div>');
        if (b.funcs.length) h += sec('Function tests', tbl(['Test', 'Result', 'Remark'], b.funcs.map(function (t) { return [td(t.name), td(RES[t.result] || NOT, 0, t.result === 'fail'), td(t.note)]; })));
        var tools = b.rows.map(function (r, i) { return { r: r, i: i }; }).filter(function (x) { return !_isPipe(x.r.kind) && (x.r.material || x.r.cert || x.r.rating_psi || x.r.dfto_in); });
        if (tools.length) h += sec('Material', tbl(['#', 'Item', 'Material', 'Certificate', '>Rating (' + pu + ')', '>Own drift (' + su + ')'], tools.map(function (x) { return [td(x.i + 1), td(x.r.name), td(x.r.material), td(x.r.cert), td(_v(F, x.r.rating_psi, 'pressure', 0, 0), 1), td(_diaT(F, x.r.dfto_in), 1)]; })));
        if (b.note) h += sec('Notes', '<div class="wsa-pre">' + esc(b.note) + '</div>');
        if (X.r && X.r.open.length) h += sec('Open at release', '<div class="wsa-pre">' + X.r.open.map(esc).join('\n') + '</div>');
        h += sec('Sign-off \u2014 ' + tag, '<table class="wsa-sign"><thead><tr><th style="width:22%">Role</th><th style="width:34%">Name</th><th style="width:18%">Date</th><th>Signature</th></tr></thead><tbody>' + b.sign.map(function (s) { return '<tr><td>' + esc(s.role) + '</td><td>' + esc(s.name) + '</td><td>' + esc(s.date) + '</td><td></td></tr>'; }).join('') + '</tbody></table>');
        h += '<div class="wsa-ft"><b>Notes</b> ' + esc(NOTE) + '</div>';
        if (b.pics.length) h += '<div class="wsa-pg"></div>' + sec('Pictures and certificates \u2014 ' + tag, '<div class="wsa-pics">' + b.pics.map(function (p) {
            var d = pics.get(p.id); return '<figure>' + (d ? '<img src="' + d + '" alt="' + esc(p.name || 'Picture') + '">' : '<div>This picture is not on this device.</div>') + '<figcaption>' + esc(PIC_KINDS.filter(function (k) { return k[0] === p.kind; })[0][1] + (p.name ? ': ' + p.name : '')) + '</figcaption></figure>';
        }).join('') + '</div>');
        return { title: code(b) + (X.r ? ' Rev ' + X.r.rev : ' draft') + ' ' + b.name, html: '<style>' + SHEET_CSS + '</style><div class="wsa-sh"' + (o.app ? ' style="margin-top:12px"' : '') + '>' + h + '</div>' };
    }
    function book(M, id, o) {
        o = o || {};
        var X = _shown(M, id, o.i); if (!X) return null;
        var F = _F(), b = X.b, S = sums(b), D = drift(b), u = { l: F.lab('length', 'ft'), s: F.lab('lengthSmall', 'in'), t: F.lab('torque', 'lbf\u00b7ft'), p: F.lab('pressure', 'psi'), w: F.lab('linearMass', 'lb/ft') };
        var n = function (v, cat, dp) { return _fin(v) ? { v: Number((cat ? F.dv(v, cat) : v).toPrecision(12)), s: 'dp' + dp } : null; }, hd = function (l) { return l.map(function (t) { return { v: t, s: 'header' }; }); }, tt = function (t) { return [{ v: t, s: 'title' }]; };
        var R = [tt('Assembly record ' + code(b)), ['Name', b.name], ['State', X.r ? 'Released, Rev ' + X.r.rev : 'Draft'], ['Well', o.well || ''], ['Pipe', _pipeText(b.pipe)], ['Items', n(S.items, null, 0)],
            ['Length (' + u.l + ')', n(S.len_ft, 'length', 3)], ['Measured length (' + u.l + ')', n(S.meas_ft, 'length', 3)], ['Largest OD (' + u.s + ')', n(S.maxOd, 'lengthSmall', 3)].concat(S.noOd ? ['of the sizes entered: ' + _plural(S.noOd, 'item has', 'items have') + ' no OD'] : []), ['Smallest bore (' + u.s + ')', n(S.minId, 'lengthSmall', 3)].concat(S.noId ? ['of the sizes entered: ' + _plural(S.noId, 'item has', 'items have') + ' no ID'] : [])];
        if (X.r) R.push(['Released by', X.r.by], ['Role', X.r.role], ['Released on', X.r.date], ['Fingerprint', X.r.fp]);
        R.push([], tt('Make-up'), ['Made up by', b.mk.by], ['Date', b.mk.date], ['Thread compound', b.mk.compound], ['Torque unit / tong', b.mk.tool], hd(['Connection', 'Upper item', 'Lower item', 'Minimum (' + u.t + ')', 'Optimum (' + u.t + ')', 'Maximum (' + u.t + ')', 'Applied (' + u.t + ')', 'Result']));
        conns(b).forEach(function (c) { R.push([(c.i + 1) + ' - ' + (c.i + 2), c.up.name, c.lo.name, n(c.min, 'torque', 0), n(c.opt, 'torque', 0), n(c.max, 'torque', 0), n(c.app, 'torque', 0), { ok: 'In range', low: 'Below minimum', high: 'Above maximum' }[c.mark] || '']); });
        R.push([], tt('Drift after make-up'), ['Drift size (' + u.s + ')', n(D.size_in, 'lengthSmall', 3), D.size_in ? (D.special ? 'special' : 'pipe table') : ''], ['Result', _res(RES[b.drift.result], b.drift.stale, '')], ['By', b.drift.by], ['Date', b.drift.date], ['Remark', b.drift.note]);
        R.push([], tt('Pressure tests'), ['Accepted drop (%)', n(b.lim_pct, null, 2)], hd(['Test', 'Side', 'Pressure (' + u.p + ')', 'Hold (min)', 'End (' + u.p + ')', 'Drop (' + u.p + ')', 'Drop (%)', 'Date', 'Result']));
        b.tests.forEach(function (t) { var q = test(t, b.lim_pct); R.push([t.name, _side(t.side), n(t.p_psi, 'pressure', 0), n(t.hold_min, null, 1), n(t.end_psi, 'pressure', 0), n(q.drop_psi, 'pressure', 0), n(q.drop_pct, null, 2), t.date, _res(RES[q.verdict], t.stale, '').trim()]); });
        R.push([], tt('Function tests'), hd(['Test', 'Result', 'Remark'])); b.funcs.forEach(function (t) { R.push([t.name, RES[t.result] || '', t.note]); });
        R.push([], tt('Sign-off'), hd(['Role', 'Name', 'Date'])); b.sign.forEach(function (s) { R.push([s.role, s.name, s.date]); });
        if (b.note) R.push([], tt('Notes'), [b.note]);
        if (X.r && X.r.open.length) { R.push([], tt('Open at release')); X.r.open.forEach(function (t) { R.push([t]); }); }
        R.push([], [NOTE]);
        var I = [hd(['No.', 'Tag', 'Item', 'OD (' + u.s + ')', 'ID (' + u.s + ')', 'Length (' + u.l + ')', 'Length is a placeholder', 'Measured (' + u.l + ')', 'Difference (' + u.l + ')', 'Weight (' + u.w + ')', 'Grade', 'Top end', 'Bottom end', 'Part number', 'Serial number', 'Pre-drift', 'Own drift (' + u.s + ')', 'Material', 'Certificate', 'Rating (' + u.p + ')', 'Note'])];
        b.rows.forEach(function (r, i) {
            I.push([n(i + 1, null, 0), r.tag || '', r.name, n(r.od_in, 'lengthSmall', 3), n(r.id_in, 'lengthSmall', 3), n(r.len_ft, 'length', 3), r.lenNom ? 'yes' : '', n(r.meas_ft, 'length', 3), r.meas_ft ? n(r.meas_ft - r.len_ft, 'length', 3) : null, n(r.wt_ppf, 'linearMass', 2), r.grade || '', r.topEnd || '', r.botEnd || '', r.partNo || '', r.serial || '',
                DFT[r.dft] || '', n(r.dfto_in, 'lengthSmall', 3), r.material || '', r.cert || '', n(r.rating_psi, 'pressure', 0), r.note || '']);
        });
        return { title: code(b) + ' ' + b.name, sheets: [{ name: 'Record', rows: R, cols: [26, 22, 18, 14, 14, 14, 14, 16, 12], print: { landscape: true } }, { name: 'Items', rows: I, freeze: { rows: 1 }, print: { landscape: true, titleRows: 1 } }], props: { creator: 'Well Testing Suite', title: code(b) + ' ' + b.name } };
    }

    // ── pictures ───────────────────────────────────────────────────────────────────────────────────────────
    var PIC_RE = /^wsbp[0-9a-f]{24}$/, PIC_ALL = /wsbp[0-9a-f]{24}(?![0-9a-f])/g, HEAD = 'data:image/jpeg;base64,', AREA = 'schem/', MODULE = 'schem_pics';
    function _st() { var s = G.WTS_store; return (s && !s.NOT_BUILT && typeof s.put === 'function' && typeof s.getSync === 'function') ? s : null; }
    function _P() { return G.Promise || Promise; }
    function picId(d) { var h = _sha(); try { return h ? 'wsbp' + String(h(d)).slice(0, 24) : ''; } catch (e) { return ''; } }
    function validPic(d) {
        if (typeof d !== 'string' || d.slice(0, HEAD.length) !== HEAD) return false;
        var b = d.length - HEAD.length;
        return b >= 100 && b % 4 === 0 && b * 0.75 <= MAX.picBytes + 2 && d.slice(HEAD.length, HEAD.length + 4) === '/9j/' && /^[A-Za-z0-9+/]+={0,2}$/.test(d.slice(HEAD.length));
    }
    function _ls() { try { return G.localStorage || null; } catch (e) { return null; } }
    // the pictures any well of the project refers to: the schematic of the active well, the parked wells in storage and in the store. Read as text, so
    // a record this version cannot read keeps its pictures too. null = it cannot be told now (then nothing is removed)
    function picRefs() {
        var out = {}, ls = _ls(), s = _st(), W = G.WTS_wells, i, k;
        function take(t) { (String(t).match(PIC_ALL) || []).forEach(function (x) { out[x] = 1; }); }
        try {
            if (!ls) return null;
            for (i = 0; i < ls.length; i++) { k = ls.key(i); if (k === 'wts_schematic' || /^wts_well_/.test(k)) take(ls.getItem(k)); }
            if (W && typeof W.storeBusy === 'function' && W.storeBusy()) return null;
            if (s && W && typeof W.list === 'function') W.list().forEach(function (w) { var v = s.getSync('well/' + w.id); if (v != null) take(typeof v === 'string' ? v : JSON.stringify(v)); });
        } catch (e) { return null; }
        return out;
    }
    function picPut(d) {
        var s = _st(), id = validPic(d) ? picId(d) : '';
        if (!id) return _P().resolve(_fail('BAD_KIND', 'That picture could not be used.'));
        if (!s) return _P().resolve(_fail('STORAGE', 'Pictures cannot be kept on this device.'));
        return s.put(AREA + id, d).then(function (r) { return (r && r.ok) ? { ok: true, id: id, kept: r.engine === 'idb' } : _fail('STORAGE', 'The picture could not be saved: the storage of this device is full or not available.'); },
            function () { return _fail('STORAGE', 'The picture could not be saved on this device.'); });
    }
    function picSweep() {
        var s = _st(), P = _P(); if (!s) return P.resolve(0);
        return s.list(AREA).then(function (L) {
            var R = picRefs(); if (!R) return 0;
            var gone = L.filter(function (e) { return !R[e.key.slice(AREA.length)]; });
            return P.all(gone.map(function (e) { return s.remove(e.key); })).then(function () { return gone.length; });
        }).then(null, function () { return 0; });
    }
    var pics = {
        id: picId, valid: validPic, put: picPut, refs: picRefs, sweep: picSweep, KINDS: PIC_KINDS, MODULE: MODULE, MAX_BYTES: MAX.picBytes,
        get: function (id) { var s = _st(), d = (s && _is(PIC_RE, id)) ? s.getSync(AREA + id) : null; return validPic(d) ? d : null; },
        ready: function () { var s = _st(); return !!(s && (typeof s.ready !== 'function' || s.ready())); },
        load: function () { var s = _st(); return (s && typeof s.init === 'function') ? _P().resolve(s.init()) : _P().resolve(null); },
        durable: function () { var s = _st(); return !!(s && typeof s.engine === 'function' && s.engine() === 'idb'); }
    };
    // while the store loads, a Save would name the pictures as missing: the project file waits for them (29-project-save asks this)
    function _projBusy() {
        if (!_st() || pics.ready()) return false;
        var R = picRefs();
        return R === null || Object.keys(R).length > 0;
    }
    function _projRead() {
        var R = picRefs() || {}, ids = Object.keys(R).sort(), out = { v: 1, pics: {}, missing: [] };
        if (!ids.length) return null;
        ids.forEach(function (id) { var d = pics.get(id); if (d) out.pics[id] = d; else out.missing.push(id); });
        return out;
    }
    // a file is checked picture by picture: the form, the size, and that the name is the name of that content
    function _projWrite(v) {
        var ops = [];
        if (!_isObj(v) || !_isObj(v.pics)) return null;                        // New: the listener below removes what no well refers to
        Object.keys(v.pics).slice(0, 2000).forEach(function (id) { var d = v.pics[id]; if (_is(PIC_RE, id) && validPic(d) && picId(d) === id) ops.push(picPut(d)); });
        return _P().all(ops);
    }
    function addPic(M, id, p) {
        var n = 0; list(M).forEach(function (a) { n += a.pics.length; });
        if (n >= MAX.picsWell) return _fail('TOO_BIG', 'A schematic holds up to ' + MAX.picsWell + ' pictures.');
        return _edit(M, id, function (a) {
            if (a.pics.length >= MAX.pics) return _fail('TOO_BIG', 'A record holds up to ' + MAX.pics + ' pictures.');
            if (a.pics.some(function (x) { return x.id === p.id; })) return _fail('BAD_KIND', 'That picture is already on the record.');
            a.pics.push(p); Object.assign(a, clean(a));
        });
    }

    var N = G.WTS_schem_shop = G.WTS_schem_shop || {};
    Object.assign(N, { VERSION: '1.0.0', MAX: MAX, STEPS: STEP_NAMES, SIDES: SIDES, ROLES: ROLES, NOTE: NOTE, iosPics: true,
        code: code, clean: clean, list: list, get: get, bench: bench, create: create, copy: copy, remove: remove, update: update, setRow: setRow, setConn: setConn, copyRange: copyRange, addItem: addItem, rowOp: rowOp, useMeasured: useMeasured,
        addTest: addTest, setTest: setTest, removeTest: _dropIn('tests'), addFunc: addFunc, setFunc: setFunc, confirm: confirm, removeFunc: _dropIn('funcs'), setSign: setSign, addPic: addPic, removePic: _dropIn('pics'),
        conns: conns, drift: drift, test: test, sums: sums, steps: steps, stage: stage, serials: serials, nextRev: nextRev, canon: canon, fingerprint: fingerprint, release: release, revise: revise, released: released, verify: verify, altered: altered, qrText: qrText,
        where: where, insert: insert, differs: differs, resync: resync, fromRows: fromRows, saveTemplate: saveTemplate, say: say, drawing: drawing, sheet: sheet, book: book, pipeText: _pipeText, pics: pics });
    N.setPic = function (M, id, pid, p) { return _edit(M, id, function (a) { var x = a.pics.filter(function (q) { return q.id === pid; })[0]; if (!x) return _fail('NO_ROW', 'That picture is not on the record any more.'); Object.assign(x, p, { id: pid }); Object.assign(a, clean(a)); }); };

    // the switches of plan D12 (a feature that fails verification is set to false here)
    var S0 = G.WTS_schem = G.WTS_schem || {}; S0.FEATURES = S0.FEATURES || {};
    S0.FEATURES.shop = true; S0.FEATURES.qr = true; S0.FEATURES.pictures = true;

    (function wire() {
        try { if (G.WTS_project && typeof G.WTS_project.registerModule === 'function') G.WTS_project.registerModule(MODULE, { read: _projRead, write: _projWrite, busy: _projBusy }); } catch (e) { /* no project layer */ }
        if (typeof document === 'undefined' || !document || typeof document.addEventListener !== 'function') return;
        document.addEventListener('wts:project-new', function () { picSweep(); });
        document.addEventListener('wts:project-loaded', function (ev) {
            var d = (ev && ev.detail) || {}; if (d.source === 'well') return;      // a well switch is no project load
            var p = picSweep(); if (Array.isArray(d.pending)) d.pending.push(p);
        });
    })();
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, N = G.WTS_schem_shop, S = G.WTS_schem, fails = [];
    function eq(a, b, w) { if (a !== b) fails.push(w + ': ' + a + ' vs ' + b); }
    if (!S || typeof S.blank !== 'function') return;
    var r = N.create(S.blank(), { name: 'Test', rows: [{ kind: 'pup', len_ft: 10 }, { kind: 'pup', len_ft: 4 }] }), id = r.id;
    eq(r.ok, true, 'create'); eq(N.code(N.get(r.M, id)), 'A-001', 'code'); eq(r.M.asmNext, 2, 'the next number');
    var t = N.setConn(r.M, id, 'r1', { min: 100, max: 200, app: 250 });
    eq(N.conns(N.get(t.M, id))[0].mark, 'high', 'torque above the range');
    var d = N.rowOp(t.M, id, 'moveBy', [['r1'], 1]);
    eq(N.conns(N.get(d.M, id))[0].app, null, 'the torque goes with its connection'); eq(d.notes.length, 1, 'and that is said');
    eq(N.test({ p_psi: 5000, end_psi: 4950 }, 1).verdict, 'pass', 'a drop of 1 % within 1 %');
    if (fails.length && typeof console !== 'undefined') console.error('[schem-shop self-test] FAILED: ' + fails.join('; '));
})();
