// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: checks, statistics, revisions, hand-off (schem-checks)
// docs/WELL-SCHEMATIC-PLAN.md sections 4.2 and 14 (lane L1, release 6.0 Wave 1). Frozen contract: tests/_schem-shapes.js (key L1).
//
// PURPOSE
//   What the schematic says about itself: the engineering checks with plain text, the rows concerned and a fix where one is safe; the
//   statistics; tally totals; the fit of a tool in the casing around it; control lines and their protectors; issued revisions with
//   snapshots and a difference; the hand-off to and from the Well Performance well model; the depth context of a survey; space-out with
//   pup joints. A data module: no page in window.WTS_calcRegistry, no DOM, no storage, no timers. Field units with full-precision doubles.
//   This file extends WTS_schem and loads BEFORE 49-calc-schem-model.js (Round 9 sorts file names: "checks" < "model"): every function of
//   the model (depths, casingAt, normalize, codes, kindInfo, op.*) is read from the namespace at call time, never at load.
//   Every number derived here is a SCREENING value (plan D8) and says so: weights, volumes, the fit rule, protector counts.
//
// PUBLIC API (merged into window.WTS_schem)
//   checks(M, ctx, o) → [{key, code, sev:'error'|'warn'|'note', text, at:{sid, rowId, id}, fix:{label, op, args, ask?} | null, rows:[ids],
//                        fixes?:[fix…], ignored?:true}]        o = {fmt, ignored:true (also the dismissed ones, marked ignored:true)}
//     A model with no strings has nothing to check ([]). Keys are the code and the ids concerned ("TOO_WIDE:r17"), ≤ 120 characters;
//     M.ignore holds the dismissed keys. Errors first, then warnings, then notes. Codes: CHECK_CODES (= the fixture's CODES.checks).
//   applyFix(M, check, o) → op result of check.fix (o.fix = the index of one of check.fixes; o.distance_ft for a fix that asks a distance)
//   ignoreCheck(M, key, dismissed) → op-style result: the key joins (true) or leaves (false) M.ignore
//   stats(M, ctx) → {td, stringBot, deepestShoe, tools, lines, checksOpen, joints, pups, len_ft, wtAir_lb, wtBuoy_lb, minId:{in, rowId; nogo_in only when a no-go
//                    nipple has its seal bore and no ID: the smallest such seal bore. It counts in `in` as an upper limit, and the bore can be less: nogoText},
//                    capTbg_bbl, capAnn_bbl, ratingMin:{psi, rowId}, fit:{rowId, setId_in, aboveShoe_ft, sid, casingSid, drift_in, od_in,
//                    clearDrift_in, verdict, aboveTopPerf_ft, list:[the same per packer]}}  (plan section 4.2)
//     the inner strings (role tubing); checksOpen = errors + warnings that are not dismissed (null for a model with no strings);
//     wtBuoy_lb needs ctx.fluid_ppg (steel 65.5 ppg, an assumption); capacities through WTS_tubulars.capacity / annularCapacity only;
//     capTbg_bbl = Σ capacity(row ID) × length over the rows with an ID (a length that two strings end to end share counts once, with the inner bore); capAnn_bbl = the annulus from the surface to the top of the deepest
//     packer (else the deepest string bottom); fit = the deepest packer (packer-family symbols), drift_in of the casing it sits in
//
// CHECK RULES (where the plan names a check without its rule; every one is also in the fixture header, key L1)
//   Severity: CHECK_SEV (an error makes the well wrong, a warning needs a look, a note informs and is not counted in checksOpen).
//   Tool sizes are blank until entered (plan D7), so ROW_NO_SIZE and LEN_NOMINAL are notes. Every offered fix clears its own check
//   (a fix that asks a distance: with the default distance). TOO_WIDE: a row's OD against the tightest bore from its string's top down to
//   it (drift, else ID; the open hole size below the shoe). The dual checks run on a pair of inner strings side by side: a long or a short
//   string with another inner string that is not a work string (two plain tubing strings, or a work string, may run one inside the other).
//   REF_MISSING: the elevation of the datum (and the water depth offshore) is not entered, or RKB, KB or DF lies below the ground level on land (key ground). INFO_MISSING: title, drawing number, drawn by.
//   Feed-throughs: a row "seals" the annulus when its symbol is in the packer family, a tubing hanger or an annular valve, or its entry
//   lists the field pen; pen holds the count as its leading number (blank = 0; text without a number = not known, no check). The items
//   that start a string (a hanger at its top) are where a line leaves the well: passed, never a feed-through to count. HANGER_NOT_TOP is not
//   raised on a work string (a hanger part-way down a landing string). DUAL_STAGGER compares tools only (not pipe, pups, hangers, the dual packer).
//   totals(M, sid, ctx) → {sid, rows, joints, pups, tools, len_ft, wtAir_lb, wtBuoy_lb, noWeight, measured, fluid_ppg, steel_ppg}
//   fitAt(M, rowId, ctx, o) → {rowId, sid, od_in, casing, pass, setId_in, clearDrift_in, clearId_in, verdict, words, text, aboveShoe_ft,
//                              aboveTopPerf_ft, range} | null       verdicts: VERDICTS (passes, close, tooWide, outsideRange, noSize, partial)
//   innerOf(M, sid, ctx) → null for a string without `in`, else what the string inside the tubing does there (plan section 19.3): {sid, host, hang, over,
//     belowHost_ft, toTopPerf_ft, fit, valves, blocks, behind, packers, vol, area, wtAir_lb, on}. vol / area null while a pipe size is missing.
//     stats().inner = the same per string, only when there is one; fitAt() of its rows has host (the string it stands in there, null in the casing) and
//     unknown (the rows of the host on the way without a bore); capTbg_bbl, capAnn_bbl and fit stay those of the tubing
//   nogoText(stats().minId.nogo_in, F) → what is said beside a smallest bore that can be less (a no-go nipple without its ID)
//   sizeText({od_in, id_in, set_psi}, F) → the size and valve setting in words; hungText(M, linePath(), F) → where a line on a string below the wellhead starts
//   linePath(M, lineId) → {hung: true, only on a string that starts below the wellhead; id, sid, kind, side, clamp, ch, toRow, top_ft, end_ft, len_ft, rows:[ids passed], feed:[ids needing a
//                          feed-through], couplings, joints, cross, mid} | null
//   injection(M, ctx) → [{id, how:'inside'|'strapped', name, od_in, id_in, top_ft, md_ft, head_ft, tvd_ft, column_ft, tvdBasis:'survey'|'none', run_ft,
//     runWhy:null|'hung', set_psi, through:[names], end, datum}]   the strings with `inject`, then the chemical lines (release 6.1, plan section 20). Pure.
//     Without a survey tvd_ft and column_ft are null: TVD = MD is never filled in. ctx left out = the survey of the model
//   flowRuns(M, o) → {ok:true, runs:[{sid, name, from, to, id_in, od_in}], joins:[{upper, lower, inner, from, to}], beside:[sid]} | {ok:false, code, text}
//     the tubing strings that form the flow path, end to end, no two runs at one depth (release 6.1, plan section 20). o = {flow, fmt}
//   protectors(M) → {lines:[{id, cross, mid}], bySide:{L:{cross, mid, byCh}, R:{…}}, byCh:{<channels>: n}, cross, mid, total}
//   ctxFromSurvey(rows) → {ok, kind:'mc'|'tvd'|'vertical', tvdAt(md) | null, incAt(md) | null, tdMd, warnings, at(md) → {tvd, n, e, inc, azi, dep}
//     | null} — the ctx.path the True view reads. rows = M.survey, its rows, or arrays [md, inc, azi]; a blank azimuth by S.surveyRows. kind 'mc'
//     adds stations (their depths), dropped, tieIn, noAzi, anyAzi: what the drawing states about the survey
//   ctxOf(M, {fluid_ppg}) → {tvdAt, incAt, path, fluid_ppg}   the ctx of every engine from M.survey (nulls without one)
//   rev.next(M) · rev.issue(M, {rev, status, desc, by, date, client}, o) · rev.diff(M) → {since, added, changed, removed, n, items}
//   rev.restore(M, rev) · rev.journal(M, rev) → {kind:'well', route:'schematic', text}      REV_STATUS, SNAP_KEEP (3)
//   wp.importFrom(M, wpModel, o) → op result (every string replaced, tools included; note IMPORTED). A casing row that starts at a tubing
//     shoe (the well model lists the flow path) with no casing of its size above it is read as casing from the surface   wp.exportTo(M, o) → {ok, patch:{strings}, said:[texts]}
//     o.flow = the id of a string inside another one, or 'host': the way the well flows (plan section 19.9). Refusals beside NO_STRING / LOCKED / TOO_BIG:
//     ASK_FLOW (error.choices = [{flow, text}]). o.wp = the well model as read (its flow path, its roughness). importFrom reads a tubing row inside another one as `in`
//   op.spaceOut(M, sid, md, pups, o)  ·  op.setSurface(M, surface | null)
//   FIT_TIGHT_IN 0.125   STEEL_PPG 65.5   CHECK_CODES   CHECK_SEV   VERDICTS   VERDICT_WORDS
//   Four WTS_methods rows, status 'assumption' (plan D8): buoyed weight, fit verdict thresholds, protector count rule, volumes with a string inside.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var S = G.WTS_schem = G.WTS_schem || {};          // merged, never replaced (the model file loads after this one)
    var EPS = 1e-6, DASH = '\u2014', MAX_TEXT = 290, CAP = 400000;
    var FIT_TIGHT_IN = 0.125, STEEL_PPG = 65.5, SNAP_KEEP = 3, MAX_PUPS = 24;
    var REV_STATUS = ['Draft', 'For review', 'Approved', 'As built'];
    var VERDICTS = ['passes', 'close', 'tooWide', 'outsideRange', 'noSize', 'partial'];
    var VERDICT_WORDS = { passes: 'passes', close: 'close fit', tooWide: 'too wide', outsideRange: 'outside its setting range', noSize: 'size not entered', partial: 'not fully checked' };
    var CHECK_CODES = ['XOVER_MISSING', 'CONN_MISMATCH', 'TOO_WIDE', 'NOT_IN_CASING', 'OPENHOLE_IN_CASING', 'BELOW_TD', 'BELOW_PBTD', 'STRING_BELOW_SHOE', 'IN_PERFS',
        'ROW_NO_SIZE', 'ROW_NO_LEN', 'LEN_NOMINAL', 'LINE_NO_FEED', 'FEED_NOT_SET', 'VALVE_NO_LINE', 'NIPPLE_ORDER', 'HANGER_NOT_TOP', 'END_NOT_LAST', 'FLOAT_POS',
        'CASING_ORDER', 'HOLE_TOO_SMALL', 'CASING_TOO_BIG', 'TOC_BAD', 'LINER_LAP', 'PERF_NOT_CASED', 'PERF_ORPHAN', 'DUAL_STAGGER', 'DUAL_FIT', 'DUAL_LAND',
        'SERIAL_DUP', 'REF_MISSING', 'INFO_MISSING', 'ROLE_MISMATCH',
        'INNER_FIT', 'INNER_VALVE', 'INNER_BLOCKED', 'INNER_HANG', 'INNER_END', 'INNER_BEHIND', 'INNER_ASK'];     // a string inside the tubing (plan section 19.5)
    // the severity of each code (LINER_LAP is an error for a gap and a note that gives the lap otherwise; INNER_VALVE is a note for a job string, INNER_BEHIND a
    // warning when a sleeve is open or a gas-lift valve is live)
    var CHECK_SEV = { XOVER_MISSING: 'warn', CONN_MISMATCH: 'warn', TOO_WIDE: 'error', NOT_IN_CASING: 'warn', OPENHOLE_IN_CASING: 'warn', BELOW_TD: 'error',
        BELOW_PBTD: 'warn', STRING_BELOW_SHOE: 'warn', IN_PERFS: 'note', ROW_NO_SIZE: 'note', ROW_NO_LEN: 'warn', LEN_NOMINAL: 'note', LINE_NO_FEED: 'error',
        FEED_NOT_SET: 'warn', VALVE_NO_LINE: 'warn', NIPPLE_ORDER: 'warn', HANGER_NOT_TOP: 'warn', END_NOT_LAST: 'warn', FLOAT_POS: 'warn', CASING_ORDER: 'warn',
        HOLE_TOO_SMALL: 'error', CASING_TOO_BIG: 'error', TOC_BAD: 'warn', LINER_LAP: 'error', PERF_NOT_CASED: 'warn', PERF_ORPHAN: 'warn', DUAL_STAGGER: 'warn',
        DUAL_FIT: 'error', DUAL_LAND: 'warn', SERIAL_DUP: 'warn', REF_MISSING: 'warn', INFO_MISSING: 'note', ROLE_MISMATCH: 'note',
        INNER_FIT: 'error', INNER_VALVE: 'warn', INNER_BLOCKED: 'error', INNER_HANG: 'warn', INNER_END: 'note', INNER_BEHIND: 'note', INNER_ASK: 'note' };
    var SEV_RANK = { error: 0, warn: 1, note: 2 };
    var LINE_WORD = { hyd: 'hydraulic control line', elec: 'electric cable', fibre: 'fibre-optic line', chem: 'chemical injection line' };

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _text(v, max) { return (typeof v === 'string' || typeof v === 'number') ? String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 80) : ''; }
    function _clip(t) { t = String(t); return t.length > MAX_TEXT ? t.slice(0, MAX_TEXT - 1) + '\u2026' : t; }
    function _plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
    function _clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
    function _fail(code, text, extra) { var e = { code: code, text: _clip(text) }; if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; }); return { ok: false, error: e }; }
    function _ready() { return typeof S.depths === 'function' && typeof S.normalize === 'function' && typeof S.kindInfo === 'function' && _isObj(S.op); }
    function _noEngine() { return _fail('BAD_KIND', 'The schematic engine is not loaded.'); }
    function _lib() { var L = G.WTS_schem_lib; return (L && typeof L.entry === 'function') ? L : null; }
    function _tub() { var T = G.WTS_tubulars; return (T && typeof T.capacity === 'function') ? T : null; }
    function _strings(M) { return (_isObj(M) && Array.isArray(M.strings)) ? M.strings : []; }
    function _S(M, sid) { var a = _strings(M); for (var i = 0; i < a.length; i++) if (a[i] && a[i].id === sid) return a[i]; return null; }

    // ── display text: numbers through the caller's view (o.fmt) or WTS_schem_fmt, at call time (plan D14) ──────────────────────────
    function _F(o) { var f = o && o.fmt; if (f && typeof f.depth === 'function') return f; f = G.WTS_schem_fmt; return (f && typeof f.depth === 'function') ? f : null; }
    function _r(v, d) { var p = Math.pow(10, d); return String(Math.round(v * p) / p); }
    function _dep(F, md) { return _fin(md) ? (F ? F.depth(md) : _r(md, 2) + ' ft') : DASH; }
    function _len(F, ft) { return _fin(ft) ? ((F && typeof F.len === 'function') ? F.len(ft) : _r(ft, 2) + ' ft') : DASH; }
    function _dia(F, d) { return _fin(d) ? ((F && typeof F.dia === 'function') ? F.dia(d) : _r(d, 3) + ' in') : DASH; }
    function _size(F, d) { return _fin(d) ? ((F && typeof F.sizeName === 'function') ? F.sizeName(d) : _r(d, 3) + '"') : DASH; }
    function _qty(F, v, cat, imp, dp) {
        if (!_fin(v)) return DASH;
        if (F && typeof F.dv === 'function' && typeof F.lab === 'function' && typeof F.fmt === 'function') return F.fmt(F.dv(v, cat), dp, dp) + ' ' + F.lab(cat, imp);
        return _r(v, dp) + ' ' + imp;
    }
    function _metric(F) { try { return !!(F && typeof F.metric === 'function' && F.metric()); } catch (e) { return false; } }

    // ── one pass over the model per call: depths, row facts, casing bores by depth ─────────────────────────────────────────────────
    function _tubType(kind) { return kind === 'liner' ? 'liner' : (kind === 'tubing' ? 'tubing' : 'casing'); }
    // the bore of a casing row: OD / ID from the row (else the string's pipe); the drift from the pipe table when the row's OD, weight and ID
    // are a row of it, or a special drift entered on the row (drift_in); else none (plan D7: never from memory)
    function _bore(P0, r) {
        var od = (r && _fin(r.od_in)) ? r.od_in : P0.od_in, id = (r && _fin(r.id_in)) ? r.id_in : P0.id_in, wt = (r && _fin(r.wt_ppf)) ? r.wt_ppf : P0.wt_ppf;
        var drift = null, L = _lib();
        if (r && _fin(r.drift_in)) drift = r.drift_in;
        else if (L && typeof L.pipeSpec === 'function' && _fin(od) && _fin(wt)) {
            var t = L.pipeSpec(od, wt, _tubType((r && r.kind) || P0.kind));
            if (t && _fin(t.drift_in) && _fin(t.id_in) && _fin(id) && Math.abs(t.id_in - id) <= 0.002) drift = t.drift_in;
        }
        return { od: _fin(od) ? od : null, id: _fin(id) ? id : null, drift: drift };
    }
    function _prep(M, ctx, o) {
        var D = S.depths(M, ctx), F = _F(o), P = { M: M, D: D, F: F, td: D.td, shoe: D.deepestShoe, strings: [], cas: [], tub: [], seg: [], open: null,
            codes: typeof S.codes === 'function' ? S.codes(M) : {}, pn: typeof S.perfNames === 'function' ? S.perfNames(M) : {}, byId: {} };
        _strings(M).forEach(function (s) {
            var d = D.byString[s.id], x = { s: s, top: d.top, bot: d.bot, rows: [] };
            s.rows.forEach(function (r, i) {
                var y = { r: r, i: i, top: d.rows[i].top, bot: d.rows[i].bot, info: S.kindInfo(r.kind, s.role), x: x };
                x.rows.push(y); P.byId[r.id] = y;
            });
            P.strings.push(x); (s.role === 'casing' ? P.cas : P.tub).push(x);
        });
        // a string inside another one (plan section 19): x.host = the string it hangs in; only the field `in` counts here, never a size
        P.tub.forEach(function (x) { if (x.s.in) P.tub.forEach(function (h) { if (h.s.id === x.s.in && h !== x) x.host = h; }); });
        P.cas.forEach(function (x) {
            var cur = _bore(x.s.pipe || {}, null);
            x.rows.forEach(function (y) { if (y.info.pipe) cur = _bore(x.s.pipe || {}, y.r); P.seg.push({ sid: x.s.id, name: x.s.name, top: y.top, bot: y.bot, od: cur.od, id: cur.id, drift: cur.drift }); });
        });
        // where the casing hangs: the reference itself, or the wellhead below it (ground level); a casing that starts deeper than 200 ft hangs in none
        P.headTop = P.cas.filter(function (x) { return x.rows.length && x.s.kind !== 'liner' && x.s.kind !== 'slotted'; }).reduce(function (a, x) { return Math.min(a, x.top); }, Infinity);
        if (!(P.headTop <= 200)) P.headTop = 0;
        // the open hole starts at the deepest shoe of a solid casing string: a slotted liner run to TD hangs in the open hole (review L1-V3)
        P.solidShoe = null;
        P.cas.forEach(function (x) { if (x.s.kind !== 'slotted' && x.rows.length && (P.solidShoe === null || x.bot > P.solidShoe)) P.solidShoe = x.bot; });
        if (_isObj(M.openHole) && _fin(M.openHole.td_ft)) {
            var t0 = _fin(P.solidShoe) ? P.solidShoe : 0;
            if (M.openHole.td_ft > t0 + EPS) P.open = { top: t0, bot: M.openHole.td_ft, dia: _fin(M.openHole.dia_in) ? M.openHole.dia_in : null };
        }
        return P;
    }
    // a row in text: its name and where it is (the string's name too when the model has more than one string)
    function _rowName(P, y) { return _text(y.r.name, 60) + ' (' + (P.strings.length > 1 ? _text(y.x.s.name, 40) + ', ' : '') + 'row ' + (y.i + 1) + ')'; }
    function _perfName(P, p) { return (P.pn[p.id] || 'P') + (p.name ? ' ' + _text(p.name, 40) : ''); }
    // the innermost casing bore at a depth (the smallest bore; a tie goes to the later string), else the open hole, else null
    function _boreAt(P, md) {
        var best = null;
        P.seg.forEach(function (g) {
            if (md < g.top - EPS || md > g.bot + EPS) return;
            var b = _fin(g.id) ? g.id : (_fin(g.od) ? g.od : Infinity);
            if (!best || b <= best.b) best = { g: g, b: b };
        });
        if (best) return best.g;
        if (P.open && md >= P.open.top - EPS && md <= P.open.bot + EPS) return { open: true, sid: null, name: 'the open hole', top: P.open.top, bot: P.open.bot, od: null, id: P.open.dia, drift: null };
        return null;
    }
    // the tightest bore between two depths: the smallest drift (else ID) of the casing there (minOd: only casing wider than that), and the
    // open hole where the interval reaches into it
    function _tightest(P, a, b, minOd, notSid) {
        var best = null;
        function take(g, lim) { if (_fin(lim) && (!best || lim < best.lim - EPS)) best = { g: g, lim: lim }; }
        P.seg.forEach(function (g) {
            if (g.bot <= a + EPS || g.top >= b - EPS || g.sid === notSid) return;
            if (minOd != null && !(_fin(g.od) && g.od > minOd + EPS)) return;
            take(g, _fin(g.drift) ? g.drift : g.id);
        });
        if (minOd == null && P.open && b > P.open.top + EPS && a < P.open.bot - EPS) take({ open: true, sid: null, name: 'the open hole', od: null, id: P.open.dia, drift: null, top: P.open.top, bot: P.open.bot }, P.open.dia);
        return best ? best.g : null;
    }
    // the parts of [a, b] that no casing covers (merged intervals)
    function _uncased(P, a, b) {
        var cov = P.seg.map(function (g) { return [Math.max(a, g.top), Math.min(b, g.bot)]; }).filter(function (c) { return c[1] > c[0] + EPS; }).sort(function (p, q) { return p[0] - q[0]; });
        var out = [], d = a;
        cov.forEach(function (c) { if (c[0] > d + EPS) out.push([d, c[0]]); d = Math.max(d, c[1]); });
        if (b > d + EPS) out.push([d, b]);
        return out;
    }
    function _odOf(x) { var p = typeof S.mainPipe === 'function' ? S.mainPipe(x.s) : x.s.pipe; return p && _fin(p.od_in) ? p.od_in : null; }      // of a string, by its runs
    function _rowOd(y) { return _fin(y.r.od_in) ? y.r.od_in : (y.info.pipe && y.x.s.pipe && _fin(y.x.s.pipe.od_in) ? y.x.s.pipe.od_in : null); }
    function _rowId(y) { return _fin(y.r.id_in) ? y.r.id_in : (y.info.pipe && y.x.s.pipe && _fin(y.x.s.pipe.id_in) ? y.x.s.pipe.id_in : null); }
    function _perfsOpen(M) { return (Array.isArray(M.perfs) ? M.perfs : []).filter(function (p) { return p && p.status !== 'squeezed'; }); }
    function _range(r) {
        function n(k) { var v = r[k]; if (!_fin(v) && _isObj(r.opts)) v = r.opts[k]; return _fin(v) && v > 0 ? v : null; }
        var a = n('setMin_in'), b = n('setMax_in');
        return (a !== null || b !== null) ? { min: a, max: b } : null;
    }

    // ── fit (plan section 14, L1; D8: a screening rule, its own words) ─────────────────────────────────────────────────────────────
    // passes = the OD is below the drift by FIT_TIGHT_IN (0.125 in, an assumption) or more; close = below the drift by less (also when the
    // casing size has no drift in the pipe table: only its ID was compared); tooWide = the OD is at or above the drift or the ID;
    // outsideRange = a packer with an entered setting range (setMin_in / setMax_in) that the casing ID is outside of; noSize = no OD entered.
    // Pipe body OD only: coupling ODs are not in the pipe table (plan D7). In the open hole the hole size is the limit.
    function _verdict(od, bore, range, setId) {
        var outside = !!(range && _fin(setId) && ((range.min !== null && setId < range.min - EPS) || (range.max !== null && setId > range.max + EPS)));
        if (!bore || (!_fin(bore.id) && !_fin(bore.drift))) return _fin(od) ? null : (outside ? 'outsideRange' : 'noSize');
        if (!_fin(od)) return outside ? 'outsideRange' : 'noSize';
        var lim = _fin(bore.drift) ? bore.drift : bore.id;
        if ((_fin(bore.id) && od >= bore.id - EPS) || od >= lim - EPS) return 'tooWide';
        if (outside) return 'outsideRange';
        if (!_fin(bore.drift) && !bore.open) return 'close';
        return od <= lim - FIT_TIGHT_IN + EPS ? 'passes' : 'close';
    }
    function _fitOf(P, y) {
        if (y.x.host) return _fitInner(P, y);
        var F = P.F, mid = (y.top + y.bot) / 2, set = _boreAt(P, mid), pass = _tightest(P, y.x.top, y.bot, null, null), od = _rowOd(y), rg = _range(y.r);
        var setId = set && _fin(set.id) ? set.id : null, lim = pass || set;
        var v = _verdict(od, lim, rg, setId), shoe = null, perf = null;
        if (set && !set.open) { var cs = _S(P.M, set.sid); if (cs) shoe = P.D.byString[cs.id].bot; }
        _perfsOpen(P.M).forEach(function (p) { if (p.top_ft >= y.bot - EPS && (perf === null || p.top_ft < perf)) perf = p.top_ft; });
        var out = { rowId: y.r.id, sid: y.x.s.id, od_in: od, casing: set ? { sid: set.sid, open: !!set.open, od_in: set.od, id_in: set.id, drift_in: set.drift } : null,
            pass: lim ? { sid: lim.sid, open: !!lim.open, od_in: lim.od, id_in: lim.id, drift_in: lim.drift } : null,
            setId_in: setId, clearDrift_in: (_fin(od) && lim && _fin(lim.drift)) ? lim.drift - od : null, clearId_in: (_fin(od) && lim && _fin(lim.id)) ? lim.id - od : null,
            verdict: v, words: v ? VERDICT_WORDS[v] : 'no casing around it', text: '', aboveShoe_ft: shoe !== null ? shoe - y.bot : null,
            aboveTopPerf_ft: perf !== null ? perf - y.bot : null, range: rg };
        var where = lim ? (lim.open ? 'the open hole' : _text(lim.name, 40)) : 'no casing';
        // casing without a bore entered: its own OD is the upper limit (flow3-4)
        if (v !== 'tooWide' && _fin(od)) {
            var odSeg = P.seg.filter(function (g) { return !_fin(g.id) && !_fin(g.drift) && _fin(g.od) && od >= g.od - EPS && g.bot > y.x.top + EPS && g.top < y.bot - EPS; })[0];
            if (odSeg) { out.verdict = v = 'tooWide'; out.words = VERDICT_WORDS.tooWide; }
        }
        // a hanger at the top of a string sits in the wellhead, not in the bore of the casing: its OD is not compared with the casing
        if (_fin(od) && y.info.topItem && y.x.rows.slice(0, y.x.rows.indexOf(y)).every(function (z) { return z.info.topItem; })) {
            out.verdict = v = null; out.clearDrift_in = out.clearId_in = null; out.words = 'in the wellhead';
            out.text = _clip(_rowName(P, y) + ' sits in the wellhead: its OD of ' + _dia(F, od) + ' is not compared with the casing bore.');
            return out;
        }
        if (v === 'passes') out.text = _rowName(P, y) + ' passes ' + where + ': OD ' + _dia(F, od) + ', drift ' + _dia(F, lim.drift) + ' (screening; body OD only).';
        else if (v === 'close') out.text = _rowName(P, y) + ' is a close fit in ' + where + ': OD ' + _dia(F, od) + ' against ' + (_fin(lim.drift) ? 'the drift ' + _dia(F, lim.drift) : (lim.open ? 'the hole ' + _dia(F, lim.id) : 'the ID ' + _dia(F, lim.id) + ' (no drift for this size in the pipe table)')) + ' (screening).';
        else if (v === 'tooWide' && odSeg) out.text = _rowName(P, y) + ' is too wide for ' + _text(odSeg.name, 40) + ': OD ' + _dia(F, od) + ' against its OD of ' + _dia(F, odSeg.od) + '. Coupling ODs are not checked (screening).';
        else if (v === 'tooWide') out.text = _rowName(P, y) + ' is too wide for ' + where + ': OD ' + _dia(F, od) + ' against ' + (_fin(lim.drift) ? 'the drift ' + _dia(F, lim.drift) : 'the bore ' + _dia(F, lim.id)) + '. Coupling ODs are not checked (screening).';
        else if (v === 'outsideRange') out.text = _rowName(P, y) + ' sets in an ID of ' + _dia(F, setId) + ', outside its entered setting range (' + _dia(F, rg.min) + ' to ' + _dia(F, rg.max) + '; screening).';
        else if (v === 'noSize') out.text = _rowName(P, y) + ' has no OD entered, so its fit in ' + where + ' is not checked.';
        else out.text = _rowName(P, y) + ' has no casing or hole size around it to check against.';
        out.text = _clip(out.text);
        return out;
    }
    // ── a string inside another one (plan section 19.4) ───────────────────────────────────────────────────────────────────────────
    // R-IN: a row stands in the host where its middle lies between the host's top and bottom, elsewhere in the casing
    function _inHost(y) { var h = y.x.host, m = (y.top + y.bot) / 2; return !!h && h.rows.length > 0 && m >= h.top - EPS && m <= h.bot + EPS; }
    function _symOf(y) { return y.info.sym || y.r.kind; }
    // the bore of a row of the host: a pipe run by the drift of the pipe table (else its ID), a tool by its entered ID or seal bore, the smaller
    function _hostBore(z) { return z.hostBore || (z.hostBore = _hostBore0(z)); }      // once per row of a pass (z belongs to one _prep): every row inside asks for every row above it
    function _hostBore0(z) {
        if (z.info.pipe) { var b = _bore(z.x.s.pipe || {}, z.r); return { lim: _fin(b.drift) ? b.drift : b.id, id: b.id, drift: b.drift, od: b.od, noDrift: b.drift === null && b.id !== null, max: b.id === null && b.drift === null ? b.od : null }; }
        // a no-go nipple with its seal bore only: the no-go ring below the seal bore is smaller and not known (6.1). The seal bore stays an upper limit
        if (_nogoOpen(z.r)) return { lim: null, id: null, drift: null, od: _fin(z.r.od_in) ? z.r.od_in : null, noDrift: false, max: z.r.sealBore_in };
        var v = [z.r.id_in, z.r.sealBore_in].filter(_fin), m = v.length ? Math.min.apply(null, v) : null;
        return { lim: m, id: m, drift: null, od: _fin(z.r.od_in) ? z.r.od_in : null, noDrift: false };
    }
    function _nogoOpen(r) { return r.kind === 'nogo' && _fin(r.sealBore_in) && !_fin(r.id_in); }
    // nogoText(sealBore_in, F): the sentence that stands beside such a bore and beside a smallest bore with stats().minId.nogo_in; '' without one
    function nogoText(v, F) { return _fin(v) ? 'No-go bore not entered: the smallest bore can be less than ' + _dia(F, v) + '.' : ''; }
    function _nogoText(F, rows) { return nogoText(Math.min.apply(null, rows.map(function (r) { return r.sealBore_in; })), F); }
    // what lands in a nipple, a polished bore or a packer, and what it can land in (the seat exception of R-FIT)
    function _lands(y) { return y.info.sym === 'latch' || y.info.sym === 'seal' || y.r.kind === 'latch' || y.r.kind === 'locator' || y.r.kind === 'seal'; }
    function _seatAt(h, md) { var z = _rowAtDepth(h, md); return (z && (z.info.nipple || _symOf(z) === 'pbr' || (z.info.packer && z.info.seals))) ? z : null; }
    var SEAT_TOL_IN = 0.02;
    // R-FIT of one row: it is run through the host from the top of the host, not from where the string hangs; below the host the casing limits it
    // → {verdict, od, lim, clear, by: host row | null, cas: casing segment | null, seat, unknown: [host rows without a bore]}
    function _rowInHost(P, y) {
        var x = y.x, h = x.host, od = _rowOd(y), out = { verdict: null, od: od, lim: null, clear: null, by: null, cas: null, seat: null, unknown: [], max: null, noDrift: false, range: _range(y.r), setId: null };
        var inH = _inHost(y), mid = (y.top + y.bot) / 2, open = false, half = false;
        if (inH && _lands(y)) out.seat = _seatAt(h, mid);
        h.rows.forEach(function (z) {
            if (!(z.top < y.bot - EPS)) return;
            if (z === out.seat) return;
            var b = _hostBore(z);
            // a pipe without a bore entered: its own OD is the upper limit (flow3-4)
            if (b.lim === null) { out.unknown.push(z); if (b.max && (out.max === null || b.max < out.max.v)) out.max = { v: b.max, z: z }; return; }
            if (b.noDrift) out.noDrift = true;
            if (out.lim === null || b.lim < out.lim - EPS) { out.lim = b.lim; out.by = z; }
        });
        [[x.top, Math.min(y.bot, h.top)], [h.bot, y.bot]].forEach(function (iv) {
            if (!(iv[1] > iv[0] + EPS)) return;
            var g = _tightest(P, iv[0], iv[1], null, null), lim = g ? (_fin(g.drift) ? g.drift : g.id) : null;
            if (g && !g.open && !_fin(g.drift)) out.noDrift = true;
            if (!g && _boreAt(P, (iv[0] + iv[1]) / 2)) half = true;                 // casing or hole there, without a bore
            if (lim !== null && (out.lim === null || lim < out.lim - EPS)) { out.lim = lim; out.by = null; out.cas = g; }
        });
        var set = inH ? (_rowAtDepth(h, mid) ? _hostBore(_rowAtDepth(h, mid)).id : null) : null, sb = null;
        if (!inH) { var g0 = _boreAt(P, mid); set = g0 && _fin(g0.id) ? g0.id : null; }
        out.setId = set;
        if (out.seat) { sb = _fin(out.seat.r.sealBore_in) ? out.seat.r.sealBore_in : (_fin(out.seat.r.id_in) ? out.seat.r.id_in : null); if (sb === null) out.unknown.push(out.seat); }
        if (out.lim !== null && od !== null) out.clear = out.lim - od;
        var rg = out.range, outside = !!(rg && _fin(set) && ((rg.min !== null && set < rg.min - EPS) || (rg.max !== null && set > rg.max + EPS)));
        if (od === null) out.verdict = outside ? 'outsideRange' : 'noSize';
        else if (out.lim !== null && od >= out.lim - EPS) out.verdict = 'tooWide';
        else if (out.max && od >= out.max.v - EPS) { out.verdict = 'tooWide'; out.lim = out.max.v; out.clear = out.lim - od; out.by = out.max.z; out.cas = null; out.byOd = true; }
        else if (sb !== null && od > sb + SEAT_TOL_IN + EPS) { out.verdict = 'tooWide'; out.lim = sb; out.clear = sb - od; out.by = out.seat; out.cas = null; }
        else if (outside) out.verdict = 'outsideRange';
        else if (out.unknown.length || half) out.verdict = 'partial';
        else if (out.lim === null) out.verdict = sb !== null ? 'passes' : null;
        else out.verdict = (out.noDrift || out.clear < FIT_TIGHT_IN - EPS) ? 'close' : 'passes';
        // the seal bore of a no-go nipple whose no-go bore is not entered is an upper limit of what passes: no larger bore than that is said (6.1)
        if (/^(?:partial|noSize)$/.test(out.verdict) && out.max && _nogoOpen(out.max.z.r) && (out.lim === null || out.max.v < out.lim - EPS)) { out.lim = out.max.v; out.clear = od === null ? null : out.lim - od; out.by = out.max.z; out.cas = null; out.upTo = true; }
        return out;
    }
    function _byText(P, q) { return q.by ? (q.by.info.pipe && !_hostBore(q.by).noDrift ? 'drift of ' : '') + _text(q.by.r.name, 40) + ', row ' + (q.by.i + 1) : (q.cas ? _text(q.cas.name, 40) : ''); }
    function _tooWideText(P, y, q) { return _rowName(P, y) + ' does not pass ' + (q.by ? _rowName(P, q.by) : (q.cas ? _text(q.cas.name, 40) : 'the bore')) + ': OD ' + _dia(P.F, q.od) + ' against ' + (q.byOd ? (_nogoOpen(q.by.r) ? 'its seal bore of ' : 'its OD of ') : '') + _dia(P.F, q.lim) + '. Coupling ODs are not checked (screening).'; }
    function _fitInner(P, y) {
        var F = P.F, h = y.x.host, q = _rowInHost(P, y), inH = _inHost(y), mid = (y.top + y.bot) / 2, od = q.od, shoe = null, perf = null, set = null, pass = null, z, b, v = q.verdict;
        if (inH) { z = _rowAtDepth(h, mid); b = z ? _hostBore(z) : null; if (b) set = { sid: h.s.id, open: false, od_in: b.od, id_in: b.id, drift_in: b.drift }; }
        else { z = _boreAt(P, mid); if (z) { set = { sid: z.sid, open: !!z.open, od_in: z.od, id_in: z.id, drift_in: z.drift }; if (!z.open) shoe = P.D.byString[z.sid].bot; } }
        if (q.by) { b = _hostBore(q.by); pass = { sid: h.s.id, open: false, od_in: b.od, id_in: q.upTo ? q.lim : b.id, drift_in: b.drift }; }
        else if (q.cas) pass = { sid: q.cas.sid, open: !!q.cas.open, od_in: q.cas.od, id_in: q.cas.id, drift_in: q.cas.drift };
        _perfsOpen(P.M).forEach(function (p) { if (p.top_ft >= y.bot - EPS && (perf === null || p.top_ft < perf)) perf = p.top_ft; });
        var out = { rowId: y.r.id, sid: y.x.s.id, od_in: od, casing: set, pass: pass, setId_in: q.setId, clearDrift_in: (od !== null && pass && _fin(pass.drift_in)) ? pass.drift_in - od : null,
            clearId_in: (od !== null && pass && _fin(pass.id_in)) ? pass.id_in - od : null, verdict: v, words: v ? VERDICT_WORDS[v] : 'no casing around it', text: '',
            aboveShoe_ft: shoe !== null ? shoe - y.bot : null, aboveTopPerf_ft: perf !== null ? perf - y.bot : null, range: q.range,
            host: inH ? h.s.id : null, unknown: q.unknown.map(function (k) { return k.r.id; }) };
        var name = _rowName(P, y), hn = inH ? _text(h.s.name, 40) : (set ? (set.open ? 'the open hole' : _text((_S(P.M, set.sid) || {}).name, 40)) : _text(h.s.name, 40));
        if ((v === 'passes' || v === 'close') && q.seat) out.text = name + ' lands in ' + (P.codes[q.seat.r.id] || _text(q.seat.r.name, 40)) + ' of ' + hn + ': OD ' + _dia(F, od) + ', its bore ' + _dia(F, _fin(q.seat.r.sealBore_in) ? q.seat.r.sealBore_in : q.seat.r.id_in) + ' (screening; body OD only).';
        else if (v === 'passes') out.text = name + ' passes ' + hn + ': OD ' + _dia(F, od) + ', tightest bore ' + _dia(F, q.lim) + ' (' + _byText(P, q) + '); ' + _dia(F, q.clear) + ' clearance (screening; body OD only).';
        else if (v === 'close') out.text = name + ' is a close fit in ' + hn + ': OD ' + _dia(F, od) + ' against ' + _dia(F, q.lim) + ' (' + _byText(P, q) + '); ' + _dia(F, q.clear) + ' clearance' + (q.noDrift ? ', and a pipe on the way has no drift in the pipe table' : '') + ' (screening).';
        else if (v === 'tooWide') out.text = _tooWideText(P, y, q);
        else if (v === 'outsideRange') out.text = name + ' sets in an ID of ' + _dia(F, q.setId) + ', outside its entered setting range (' + _dia(F, q.range.min) + ' to ' + _dia(F, q.range.max) + '; screening).';
        else if (v === 'noSize') out.text = name + ' has no OD entered, so its fit in ' + hn + ' is not checked.';
        else if (v === 'partial') {
            var u = q.unknown, tool = u.every(function (k) { return !k.info.pipe; });
            out.text = name + ' against ' + hn + ': OD ' + _dia(F, od) + ', ' + (q.lim !== null ? 'tightest known bore ' + _dia(F, q.lim) + (q.upTo ? ' or less' : '') : 'no bore is known') + '; not checked through ' +
                (u.length ? _plural(u.length, tool ? 'tool' : 'row', tool ? 'tools' : 'rows') + ' without a bore: ' + u.slice(0, 3).map(function (k) { return _text(k.r.name, 40) + ' (row ' + (k.i + 1) + ')'; }).join(', ') + (u.length > 3 ? ' and ' + (u.length - 3) + ' more' : '') : 'the casing below it, which has no bore entered') + '.';
            var ng = u.map(function (k) { return k.r; }).filter(_nogoOpen);
            if (ng.length) out.text += ' ' + _nogoText(F, ng);
        }
        else out.text = name + ' has no casing or hole size around it to check against.';
        out.text = _clip(out.text);
        return out;
    }
    // the nominal sizes of a string by depth: its pipe runs; a tool counts as the pipe above it (at the top of the string: the first pipe below it)
    function _sizes(x) {
        var first = x.rows.filter(function (y) { return y.info.pipe; })[0], P0 = x.s.pipe || {}, cur = first ? { od: _rowOd(first), id: _rowId(first) } : { od: _fin(P0.od_in) ? P0.od_in : null, id: _fin(P0.id_in) ? P0.id_in : null }, out = [];
        x.rows.forEach(function (y) {
            if (y.info.pipe) cur = { od: _rowOd(y), id: _rowId(y) };
            var l = out[out.length - 1];
            if (l && l.od === cur.od && l.id === cur.id) l.bot = y.bot; else out.push({ top: y.top, bot: y.bot, od: cur.od, id: cur.id });
        });
        return out;
    }
    function _noSize(a) { var od = a.some(function (g) { return !_fin(g.od); }), id = a.some(function (g) { return !_fin(g.id); }); return od && id ? 'no OD and ID entered' : (od ? 'no OD entered' : (id ? 'no ID entered' : 'an ID that is not smaller than its OD')); }
    // the host valves that would have to close on the string (not the annular valve), what closes the bore of the host, and what stands behind the string
    var CLOSE_SYMS = { sssv: 1, sssv_wr: 1, injv: 1, tester: 1, lubricator: 1, sstt: 1 }, PLUG_SYMS = { plug: 1, standing: 1, checkv: 1 }, BEHIND_SYMS = { sleeve: 1, icv: 1, spm: 1, glm: 1, cim: 1 };
    function _blocks(z) { var k = _symOf(z); return _own(PLUG_SYMS, k) || ((_own(CLOSE_SYMS, k) || k === 'shearout') && z.r.state === 'closed'); }
    function _isUnset(y) { return y.r.state === 'unset'; }
    var HEAD_ZONE_FT = 200;      // a string that starts deeper hangs in no wellhead (as in _prep)
    var FIT_RANK = { tooWide: 0, outsideRange: 1, close: 2, partial: 3, noSize: 4, passes: 5 };
    function _inner(P, x) {
        var h = x.host, T = _tub(), first = x.rows[0] || null, a = Math.max(x.top, h.top), b = Math.min(x.bot, h.bot), over = b > a + EPS ? { top_ft: a, bot_ft: b } : null, how = 'none', c;
        // what holds it: the item at its top. One that is unset holds nothing, nor does one that stands above the host or below its end, and a latch or a seal
        // holds only where the host has something to land in
        var item = first && (first.r.kind === 'hangpack' || first.r.kind === 'hangslip' || _lands(first) || (first.info.packer && first.info.seals)) ? first : null, holds = !!item && !_isUnset(item) && item.top > h.top - EPS && item.top < h.bot - EPS && (!_lands(item) || !!_seatAt(h, (item.top + item.bot) / 2));
        if (holds) how = item.r.kind === 'hangslip' ? 'open' : 'sealed';
        else if (Math.abs(x.top - h.top) <= EPS) how = 'wellhead';
        var perf = null;
        (Array.isArray(P.M.perfs) ? P.M.perfs : []).forEach(function (p) { if (p && p.status === 'open' && (perf === null || p.top_ft < perf)) perf = p.top_ft; });
        // the fit of the string = its worst row; unknown and noOd over all rows
        var worst = null, noOd = [], unk = [];
        x.rows.forEach(function (y) {
            var q = _rowInHost(P, y);
            if (q.od === null) noOd.push(y.r.id);
            q.unknown.forEach(function (z) { if (unk.indexOf(z) === -1) unk.push(z); });
            if (!q.verdict) return;
            var d = worst ? FIT_RANK[q.verdict] - FIT_RANK[worst.q.verdict] : -1;
            if (d < 0 || (d === 0 && q.clear !== null && (worst.q.clear === null || q.clear < worst.q.clear - EPS))) worst = { q: q, y: y };
        });
        function behind(z) { return z.top < x.bot - EPS && z.bot > x.top + EPS; }
        var by = h.rows.filter(behind), id = function (z) { return z.r.id; };
        var out = { sid: x.s.id, host: h.s.id, hang: { how: how, rowId: item ? item.r.id : (first && how === 'wellhead' && first.info.topItem ? first.r.id : null), md_ft: x.top },
            over: over, belowHost_ft: Math.max(0, x.bot - h.bot), toTopPerf_ft: perf !== null ? perf - x.bot : null,
            fit: { verdict: worst ? worst.q.verdict : null, od_in: worst ? worst.q.od : null, lim_in: worst ? worst.q.lim : null, clear_in: worst ? worst.q.clear : null,
                   hostRowId: worst && worst.q.by ? worst.q.by.r.id : null, rowId: worst ? worst.y.r.id : null, unknown: unk.map(id), noOd: noOd },
            valves: by.filter(function (z) { return _own(CLOSE_SYMS, _symOf(z)) && !_blocks(z); }).map(id), blocks: by.filter(_blocks).map(id),
            behind: by.filter(function (z) { return _own(BEHIND_SYMS, _symOf(z)); }).map(id), packers: x.rows.filter(function (y) { return y.info.packer && y.info.seals && _inHost(y); }).map(id),
            vol: null, area: null, wtAir_lb: _weights(x.rows).air, on: how === 'wellhead' ? 'wellhead' : h.s.id };
        if (worst && worst.q.upTo) out.fit.upTo = true;      // lim_in and clear_in are upper limits: a no-go bore is not entered
        // R-VOL: intervals cut at every pipe-size change of both strings; a size that is missing leaves the volumes out
        var hs = _sizes(h), xs = _sizes(x), ok = !!T && !!over, v = { in_bbl: 0, ann_bbl: 0, above_bbl: 0, below_bbl: 0, liquid_bbl: 0, metal_bbl: 0, host_bbl: 0, tail_bbl: 0, closed_bbl: 0 }, len = {}, main = null;
        if (!ok || hs.some(function (g) { return g.id === null; }) || xs.some(function (g) { return g.od === null || g.id === null; })) return out;
        hs.forEach(function (g) {
            c = T.capacity(g.id); v.host_bbl += c * (g.bot - g.top);
            v.above_bbl += c * Math.max(0, Math.min(g.bot, a) - g.top); v.below_bbl += c * Math.max(0, g.bot - Math.max(g.top, b));
            xs.forEach(function (k) {
                var L = Math.min(g.bot, k.bot) - Math.max(g.top, k.top);
                if (!(L > EPS)) return;
                if (!(k.od < g.id) || !(k.id < k.od)) ok = false;             // wider than the bore, or an inside diameter that cannot be
                v.in_bbl += T.capacity(k.id) * L; v.ann_bbl += (c - T.capacity(k.od)) * L; v.metal_bbl += (T.capacity(k.od) - T.capacity(k.id)) * L;
                var key = g.id + '|' + k.od + '|' + k.id; len[key] = (len[key] || 0) + L;
                if (!main || len[key] > main.L + EPS) main = { L: len[key], key: key, g: g, k: k };
            });
        });
        xs.forEach(function (k) { v.closed_bbl += T.capacity(k.od) * (k.bot - k.top); v.tail_bbl += T.capacity(k.id) * Math.max(0, k.bot - Math.max(k.top, h.bot)); });
        if (!ok) return out;                                                 // wider than the bore: no space between the strings to measure
        v.liquid_bbl = v.in_bbl + v.ann_bbl + v.above_bbl + v.below_bbl;
        function A(d) { return Math.PI / 4 * d * d; }
        out.vol = v; out.area = { in_in2: A(main.k.id), ann_in2: A(main.g.id) - A(main.k.od), host_in2: A(main.g.id) };
        return out;
    }
    function innerOf(M, sid, ctx) {
        if (!_ready() || !_isObj(M)) return null;
        var s = _S(M, sid);
        if (!s || !s.in) return null;
        var P = _prep(M, ctx, null), x = P.tub.filter(function (z) { return z.s.id === sid; })[0];
        return x && x.host ? _inner(P, x) : null;
    }
    function fitAt(M, rowId, ctx, o) {
        if (!_ready() || !_isObj(M)) return null;
        var P = _prep(M, ctx, o), y = P.byId[rowId];
        return y ? _fitOf(P, y) : null;
    }

    // ── checks ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _key(code, parts) { return (code + (parts && parts.length ? ':' + parts.join(':') : '')).slice(0, 120); }
    function _defaultDist(F) { return _metric(F) ? { ft: 30 / 0.3048, said: '30 m' } : { ft: 100, said: '100 ft' }; }
    // a fix that lands an inner string a distance above a depth (the distance is asked; a default is offered and labelled as one)
    function _landFix(P, x, ref, what) {
        var d = _defaultDist(P.F), md = ref - d.ft;
        if (!(md > x.top + EPS)) return null;
        return { label: 'Land ' + _text(x.s.name, 40) + ' ' + d.said + ' above ' + what + ' (a default distance: say another)', op: 'setBottom', args: [x.s.id, md],
                 ask: { what: 'distance', cat: 'length', default_ft: d.ft, ref_ft: ref } };
    }
    function _runChecks(P) {
        var M = P.M, F = P.F, out = [];
        function add(code, c) {
            var x = { key: _key(code, c.keys), code: code, sev: c.sev || CHECK_SEV[code], text: _clip(c.text), at: { sid: c.sid || null, rowId: c.rowId || null, id: c.id || null },
                      fix: null, rows: c.rows || (c.rowId ? [c.rowId] : []) };
            var fx = (c.fixes || []).filter(Boolean);
            if (fx.length) { x.fix = fx[0]; if (fx.length > 1) x.fixes = fx; }
            out.push(x);
        }
        var xoKind = _xoverKind();
        // per string: crossovers, connections, sizes, lengths, order of hangers and end items, float equipment, roles
        P.strings.forEach(function (x) {
            var s = x.s, prev = null, gapX = false;
            x.rows.forEach(function (y, k) {
                var r = y.r, I = y.info;
                // XOVER_MISSING: two pipe sizes meet with no crossover between them
                if (I.xover) gapX = true;
                var sized = I.pipe || (I.pup && _fin(r.od_in));
                if (sized) {
                    var od = _rowOd(y);
                    if (prev && _fin(od) && _fin(prev.od) && Math.abs(od - prev.od) > 0.002 && !gapX) {
                        add('XOVER_MISSING', { sid: s.id, rowId: r.id, rows: [prev.y.r.id, r.id], keys: [prev.y.r.id, r.id],
                            text: _size(F, prev.od) + ' ' + _rowName(P, prev.y) + ' meets ' + _size(F, od) + ' ' + _rowName(P, y) + ' with no crossover between them.',
                            fixes: [{ label: 'Insert a crossover above ' + _rowName(P, y) + ' (its length is a placeholder)', op: 'insertRow', args: [s.id, k, { kind: xoKind }, { mode: 'fit' }] }] });
                    }
                    if (_fin(od)) { prev = { od: od, y: y }; gapX = false; }
                }
                // CONN_MISMATCH: the entered connections of two neighbouring rows differ
                if (k > 0) {
                    var up = x.rows[k - 1].r, a = _text(up.botEnd || up.conn, 40), b = _text(r.topEnd || r.conn, 40);
                    if (a && b && a.toLowerCase().replace(/\s+/g, ' ') !== b.toLowerCase().replace(/\s+/g, ' '))
                        add('CONN_MISMATCH', { sid: s.id, rowId: r.id, rows: [up.id, r.id], keys: [up.id, r.id], text: _rowName(P, x.rows[k - 1]) + ' ends in ' + a + ' and ' + _rowName(P, y) + ' starts with ' + b + ': the connections differ.' });
                }
                // ROW_NO_SIZE (a note: tool sizes are blank until entered, plan D7), ROW_NO_LEN, LEN_NOMINAL
                if (!_fin(_rowOd(y))) add('ROW_NO_SIZE', { sid: s.id, rowId: r.id, keys: [r.id], text: _rowName(P, y) + ' has no OD entered.' });
                if (!(r.len_ft > EPS)) add('ROW_NO_LEN', { sid: s.id, rowId: r.id, keys: [r.id], text: _rowName(P, y) + ' has no length.' });
                if (r.lenNom === true) add('LEN_NOMINAL', { sid: s.id, rowId: r.id, keys: [r.id], text: _rowName(P, y) + ' has a placeholder length (\u2248 ' + _len(F, r.len_ft) + '): enter the real length.' });
                // HANGER_NOT_TOP: an item that belongs at the top of its string (symbol end 'top') is not there. Not on a work string: a test
                // or landing string carries a hanger part-way down (a fluted hanger at the mudline)
                if (I.topItem && k > 0 && (s.kind !== 'work' || s.inject) && !x.rows.slice(0, k).every(function (z) { return z.info.topItem; }))
                    add('HANGER_NOT_TOP', { sid: s.id, rowId: r.id, keys: [r.id], text: _rowName(P, y) + ' belongs at the top of ' + _text(s.name, 40) + '.',
                        fixes: [{ label: 'Move ' + _rowName(P, y) + ' to the top', op: 'moveBy', args: [s.id, [r.id], -k] }] });
                // END_NOT_LAST: an end item has a row below it that is not an end item
                if (I.endItem && x.rows.slice(k + 1).some(function (z) { return !z.info.endItem; }))
                    add('END_NOT_LAST', { sid: s.id, rowId: r.id, keys: [r.id], text: _rowName(P, y) + ' ends a string, but ' + _plural(x.rows.length - 1 - k, 'row is', 'rows are') + ' below it.',
                        fixes: [{ label: 'Move ' + _rowName(P, y) + ' to the bottom', op: 'moveBy', args: [s.id, [r.id], x.rows.length - 1 - k] }] });
                // FLOAT_POS: float or landing collar on a casing string without a shoe below it
                if (s.role === 'casing' && I.collar && !x.rows.slice(k + 1).some(function (z) { return z.info.shoe; }))
                    add('FLOAT_POS', { sid: s.id, rowId: r.id, keys: [r.id], text: _rowName(P, y) + ' has no shoe below it: a float or landing collar sits above the shoe of its string.' });
                // a second shoe below a shoe: one string has one (plan section 17.8, flow1-2)
                if (s.role === 'casing' && I.shoe && x.rows.slice(k + 1).some(function (z) { return z.info.shoe; }))
                    add('FLOAT_POS', { sid: s.id, rowId: r.id, keys: [r.id], text: _rowName(P, y) + ' has another shoe below it: a casing string ends in one shoe. Take one of them out.' });
                // ROLE_MISMATCH (a note, plan section 17): the catalogue entry is not made for this kind of string
                if (I.roles && I.roles.indexOf(s.role) === -1)
                    add('ROLE_MISMATCH', { sid: s.id, rowId: r.id, keys: [r.id], text: _rowName(P, y) + ' is a ' + I.roles.join(' / ') + ' item on a ' + s.role + ' string.' });
            });
        });
        // NIPPLE_ORDER: the entered seal bores of the nipples must not grow downward
        P.tub.forEach(function (x) {
            var least = null;
            x.rows.forEach(function (y) {
                if (!y.info.nipple) return;
                var b = _fin(y.r.sealBore_in) ? y.r.sealBore_in : null;
                if (b === null) return;
                if (least && b > least.b + EPS) add('NIPPLE_ORDER', { sid: x.s.id, rowId: y.r.id, rows: [least.y.r.id, y.r.id], keys: [y.r.id],
                    text: _rowName(P, y) + ' has a seal bore of ' + _dia(F, b) + ', larger than ' + _rowName(P, least.y) + ' above it (' + _dia(F, least.b) + '): a lock for it would not pass.' });
                if (!least || b < least.b) least = { b: b, y: y };
            });
        });
        // inner strings against the casing, the hole, the plugs and the perforations
        var opens = _perfsOpen(M), topPerf = null;
        opens.forEach(function (p) { if (topPerf === null || p.top_ft < topPerf) topPerf = p.top_ft; });
        var pbtds = (Array.isArray(M.plugs) ? M.plugs : []).filter(function (k) { return k && k.kind !== 'fish'; });
        P.tub.forEach(function (x) {
            var s = x.s, last = x.rows.length ? x.rows[x.rows.length - 1] : null;
            if (!last) return;
            // TOO_WIDE: a row would not pass the tightest bore between the string top and its bottom
            x.rows.forEach(function (y) {
                var f = _fitOf(P, y);
                if (f.verdict === 'tooWide' && x.host) add('INNER_FIT', { sid: s.id, rowId: y.r.id, keys: [y.r.id], text: f.text });
                else if (f.verdict === 'tooWide') add('TOO_WIDE', { sid: s.id, rowId: y.r.id, keys: [y.r.id], text: f.text });
            });
            // NOT_IN_CASING: part of the string above the deepest shoe has no casing around it (not where it stands in another string)
            if (x.host && x.top >= x.host.top - EPS && x.bot <= x.host.bot + EPS) { /* in its host from top to end */ }
            else if (P.cas.length) {
                var lim = Math.min(x.bot, _fin(P.shoe) ? P.shoe : x.bot), gaps = x.host ? (x.top < x.host.top - EPS ? _uncased(P, x.top, Math.min(lim, x.host.top)) : []).concat(lim > x.host.bot + EPS ? _uncased(P, Math.max(x.top, x.host.bot), lim) : [])
                    : _uncased(P, x.top, lim);
                if (gaps.length) {
                    var inGap = x.rows.filter(function (y) { return gaps.some(function (g) { return y.top < g[1] - EPS && y.bot > g[0] + EPS; }); });
                    add('NOT_IN_CASING', { sid: s.id, rowId: inGap.length ? inGap[0].r.id : null, rows: inGap.map(function (y) { return y.r.id; }), keys: [s.id],
                        text: _text(s.name, 40) + ' has no casing around it from ' + gaps.slice(0, 3).map(function (g) { return _dep(F, g[0]) + ' to ' + _dep(F, g[1]); }).join(', ') + (gaps.length > 3 ? ' and more' : '') + '.' });
                }
            } else add('NOT_IN_CASING', { sid: s.id, rowId: x.rows[0].r.id, rows: x.rows.map(function (y) { return y.r.id; }), keys: [s.id], text: _text(s.name, 40) + ' is not inside a casing string: no casing is drawn yet.' });
            // BELOW_TD
            if (_fin(P.td) && x.bot > P.td + EPS) add('BELOW_TD', { sid: s.id, rowId: last.r.id, rows: x.rows.filter(function (y) { return y.bot > P.td + EPS; }).map(function (y) { return y.r.id; }), keys: [s.id],
                text: _text(s.name, 40) + ' ends at ' + _dep(F, x.bot) + ', below the total depth of ' + _dep(F, P.td) + '.' });
            // BELOW_PBTD: the string reaches below the top of a plug (the plug-back depth, a bridge or cement plug, a retainer, sand)
            var hit = null;
            pbtds.forEach(function (k) { if (x.bot > k.top_ft + EPS && x.top < k.top_ft - EPS && (!hit || k.top_ft < hit.top_ft)) hit = k; });
            if (hit) add('BELOW_PBTD', { sid: s.id, rowId: last.r.id, id: hit.id, keys: [s.id, hit.id],
                text: _text(s.name, 40) + ' ends at ' + _dep(F, x.bot) + ', below ' + (hit.kind === 'pbtd' ? 'the plug-back depth' : 'the top of the ' + (hit.name ? _text(hit.name, 30) : hit.kind + ' plug')) + ' at ' + _dep(F, hit.top_ft) + '.' });
            // STRING_BELOW_SHOE: the string bottom is in the open hole below the deepest shoe
            if (P.cas.length && _fin(P.shoe) && x.bot > P.shoe + EPS && !(_fin(P.td) && x.bot > P.td + EPS)) {
                add('STRING_BELOW_SHOE', { sid: s.id, rowId: last.r.id, keys: [s.id], text: _text(s.name, 40) + ' ends at ' + _dep(F, x.bot) + ', ' + _len(F, x.bot - P.shoe) + ' below the deepest casing shoe (' + _dep(F, P.shoe) + ').',
                    fixes: [_landFix(P, x, P.shoe, 'the shoe'), (topPerf !== null && topPerf <= P.shoe + EPS) ? _landFix(P, x, topPerf, 'the top perforation') : null] });
            }
            // IN_PERFS (a note): the string ends inside an open perforated interval
            opens.forEach(function (p) {
                if (x.bot > p.top_ft + EPS && x.bot < p.bot_ft - EPS) add('IN_PERFS', { sid: s.id, rowId: last.r.id, id: p.id, keys: [s.id, p.id],
                    text: _text(s.name, 40) + ' ends at ' + _dep(F, x.bot) + ', inside perforation ' + _perfName(P, p) + ' (' + _dep(F, p.top_ft) + ' to ' + _dep(F, p.bot_ft) + ').',
                    fixes: [topPerf !== null ? _landFix(P, x, topPerf, 'the top perforation') : null] });
            });
        });
        P.tub.forEach(function (x) { if (x.host) _innerChecks(P, x, add); });
        _innerAsk(P, add);
        // lines: feed-throughs at the tools they pass, and the tools that need a line
        var passing = {};          // rowId → {n, ids}
        (Array.isArray(M.lines) ? M.lines : []).forEach(function (l) {
            var lp = _linePath(P, l);
            if (!lp) return;
            lp.feed.forEach(function (rid) { var e = passing[rid] = passing[rid] || { n: 0, ids: [] }; e.n += 1; e.ids.push(l.id); });
        });
        Object.keys(passing).forEach(function (rid) {
            var y = P.byId[rid], e = passing[rid], pen = _text(y.r.pen, 40), m = /^\s*(\d+)/.exec(pen), have = m ? +m[1] : (pen ? null : 0);
            if (have === 0) add('LINE_NO_FEED', { sid: y.x.s.id, rowId: rid, keys: [rid], text: _plural(e.n, 'line passes', 'lines pass') + ' ' + _rowName(P, y) + ', which has no feed-through entered.',
                fixes: [{ label: 'Set the feed-throughs of ' + _rowName(P, y) + ' to ' + e.n, op: 'updateRow', args: [y.x.s.id, rid, { pen: String(e.n) }, {}] }] });
            else if (have !== null && have < e.n) add('FEED_NOT_SET', { sid: y.x.s.id, rowId: rid, keys: [rid], text: _plural(e.n, 'line passes', 'lines pass') + ' ' + _rowName(P, y) + ', which has ' + _plural(have, 'feed-through', 'feed-throughs') + ' entered.' });
        });
        P.strings.forEach(function (x) {
            x.rows.forEach(function (y) {
                var need = y.info.endOfLine;
                if (!need || !LINE_WORD[need]) return;
                var has = (Array.isArray(M.lines) ? M.lines : []).some(function (l) { return l && l.sid === x.s.id && l.toRow === y.r.id && l.kind === need; });
                if (!has) add('VALVE_NO_LINE', { sid: x.s.id, rowId: y.r.id, keys: [y.r.id], text: _rowName(P, y) + ' needs a ' + LINE_WORD[need] + ', and none ends at it.',
                    fixes: [{ label: 'Add a ' + LINE_WORD[need] + ' to ' + _rowName(P, y), op: 'addLine', args: [{ kind: need, name: LINE_WORD[need].charAt(0).toUpperCase() + LINE_WORD[need].slice(1), sid: x.s.id, toRow: y.r.id, side: 'L', clamp: 'cross', ch: 1 }] }] });
            });
        });
        // casing programme
        P.cas.forEach(function (x) {
            var s = x.s, od = _odOf(x);
            if (!x.rows.length) return;
            // CASING_ORDER: a casing string set shallower than the casing outside it (a tie-back ends at its liner top by design)
            var outer = null;
            P.cas.forEach(function (z) { if (z !== x && od !== null && _odOf(z) !== null && _odOf(z) > od + 0.002 && z.rows.length && z.top <= x.top + EPS && (!outer || _odOf(z) < _odOf(outer))) outer = z; });
            if (outer && s.kind !== 'tieback' && x.bot < outer.bot - EPS) add('CASING_ORDER', { sid: s.id, keys: [s.id], rows: [], text: _text(s.name, 40) + ' ends at ' + _dep(F, x.bot) + ', above the shoe of ' + _text(outer.s.name, 40) + ' outside it (' + _dep(F, outer.bot) + ').' });
            P.cas.forEach(function (z) {
                if (z === x || P.cas.indexOf(z) < P.cas.indexOf(x) || !z.rows.length || od === null || _odOf(z) === null || Math.abs(_odOf(z) - od) > 0.002) return;
                if (x.top < z.bot - EPS && z.top < x.bot - EPS) add('CASING_ORDER', { sid: z.s.id, keys: [s.id, z.s.id], rows: [], text: _text(s.name, 40) + ' and ' + _text(z.s.name, 40) + ' are the same size and overlap in depth.' });
            });
            // HOLE_TOO_SMALL
            var wide = null, ods = {};      // every size of the string with the depth it reaches (a string with two sizes has two)
            x.rows.forEach(function (y) { if (y.info.pipe) { var v = _rowOd(y); if (v !== null) { ods[v] = y.bot; if (wide === null || v > wide) wide = v; } } });
            if (wide === null && od !== null) { wide = od; ods[od] = x.bot; }
            if (_fin(s.hole_in) && wide !== null && s.hole_in <= wide + EPS) add('HOLE_TOO_SMALL', { sid: s.id, keys: [s.id], rows: [], text: 'The hole for ' + _text(s.name, 40) + ' (' + _size(F, s.hole_in) + ') is not larger than its pipe (' + _size(F, wide) + ').' });
            // CASING_TOO_BIG: the pipe body would not pass the casing it is run through (coupling ODs are not checked)
            Object.keys(ods).map(Number).sort(function (a, b) { return b - a; }).some(function (od) {
                var t = _tightest(P, 0, ods[od], od, s.id), no = !!t && od >= (_fin(t.drift) ? t.drift : t.id) - EPS;
                if (no) add('CASING_TOO_BIG', { sid: s.id, keys: [s.id], rows: [], text: _text(s.name, 40) + ' (' + _size(F, od) + ') would not pass ' + _text(t.name, 40) + ': ' +
                    (_fin(t.drift) ? 'drift ' + _dia(F, t.drift) : 'ID ' + _dia(F, t.id)) + '. Pipe body only: coupling ODs are not in the pipe table (screening).' });
                return no;
            });
            // TOC_BAD
            if (_fin(s.toc_ft) && (s.toc_ft < x.top - EPS || s.toc_ft > x.bot + EPS)) add('TOC_BAD', { sid: s.id, keys: [s.id], rows: [], text: 'The cement top of ' + _text(s.name, 40) + ' (' + _dep(F, s.toc_ft) + ') is outside the string (' + _dep(F, x.top) + ' to ' + _dep(F, x.bot) + ').' });
            // LINER_LAP: a string hung below the wellhead laps the casing outside it (a gap is an error; the lap is given as a number)
            if (x.top > P.headTop + EPS) {
                var host = null;
                P.cas.forEach(function (z) { if (z !== x && z.rows.length && od !== null && _odOf(z) !== null && _odOf(z) > od + 0.002 && z.top <= x.top + EPS && (!host || _odOf(z) < _odOf(host))) host = z; });
                if (!host) add('LINER_LAP', { sid: s.id, keys: [s.id], rows: [], text: _text(s.name, 40) + ' hangs at ' + _dep(F, x.top) + ' with no larger casing around its top.' });
                else if (host.bot < x.top - EPS) add('LINER_LAP', { sid: s.id, keys: [s.id], rows: [], text: 'There is a gap of ' + _len(F, x.top - host.bot) + ' between the shoe of ' + _text(host.s.name, 40) + ' (' + _dep(F, host.bot) + ') and the top of ' + _text(s.name, 40) + ' (' + _dep(F, x.top) + ').' });
                else add('LINER_LAP', { sev: 'note', sid: s.id, keys: [s.id], rows: [], text: _text(s.name, 40) + ' laps ' + _len(F, host.bot - x.top) + ' inside ' + _text(host.s.name, 40) + '.' });
            }
        });
        // OPENHOLE_IN_CASING: the open hole ends above the deepest shoe (a total depth typed at the shoe itself is no open hole)
        if (_isObj(M.openHole) && _fin(M.openHole.td_ft) && _fin(P.solidShoe) && M.openHole.td_ft < P.solidShoe - 0.005)
            add('OPENHOLE_IN_CASING', { keys: [], rows: [], text: 'The open hole ends at ' + _dep(F, M.openHole.td_ft) + ', not below the deepest casing shoe (' + _dep(F, P.solidShoe) + ').' });
        // perforations
        (Array.isArray(M.perfs) ? M.perfs : []).forEach(function (p) {
            if (!p) return;
            var nm = _perfName(P, p), span = ' (' + _dep(F, p.top_ft) + ' to ' + _dep(F, p.bot_ft) + ')';
            var deep = _fin(P.td) && p.bot_ft > P.td + EPS;
            if (!_fin(P.td) || deep || !_boreAt(P, p.top_ft) || !_boreAt(P, p.bot_ft))
                add('PERF_ORPHAN', { id: p.id, keys: [p.id], rows: [], text: 'Perforation ' + nm + span + ' is ' + (deep ? 'below the total depth of ' + _dep(F, P.td) : 'where no casing or open hole is drawn') + '.' });
            else if (_uncased(P, p.top_ft, p.bot_ft).length) add('PERF_NOT_CASED', { id: p.id, keys: [p.id], rows: [], text: 'Perforation ' + nm + span + ' is not inside a casing string.' });
        });
        // dual strings: tools side by side, the sum of the ODs against the casing, the short string landing in the dual packer
        var tub = P.tub.filter(function (x) { return x.rows.length; }), i, j;
        for (i = 0; i < tub.length; i++) for (j = i + 1; j < tub.length; j++) if (_dualPair(tub[i], tub[j])) _dual(P, tub[i], tub[j], add);
        // serial numbers used twice (rows of every string and the assembly records)
        var ser = {};
        P.strings.forEach(function (x) { x.rows.forEach(function (y) { var t = _text(y.r.serial, 80).toLowerCase(); if (t) (ser[t] = ser[t] || []).push(y.r.id); }); });
        (Array.isArray(M.asm) ? M.asm : []).forEach(function (a, ai) {
            [].concat(Array.isArray(a && a.rows) ? a.rows : [], Array.isArray(a && a.items) ? a.items : []).forEach(function (it, ii) { var t = _text(it && it.serial, 80).toLowerCase(); if (t) (ser[t] = ser[t] || []).push('a' + (ai + 1) + '.' + (ii + 1)); });
        });
        Object.keys(ser).forEach(function (t) {
            var ids = ser[t];
            if (ids.length < 2) return;
            var rowIds = ids.filter(function (id) { return _own(P.byId, id); }), first = rowIds.length ? P.byId[rowIds[0]] : null;
            add('SERIAL_DUP', { sid: first ? first.x.s.id : null, rowId: first ? first.r.id : null, rows: rowIds, keys: ids,
                text: 'The serial number ' + _text(t, 40).toUpperCase() + ' is used ' + ids.length + ' times' + (first ? ' (first on ' + _rowName(P, first) + ')' : '') + '.' });
        });
        // the depth reference and the drawing information
        var ref = _isObj(M.ref) ? M.ref : {}, miss = [];
        if (!_fin(ref.elev_ft)) miss.push('the elevation of ' + (ref.datum || 'the datum'));
        if (ref.offshore === true && !_fin(ref.water_ft)) miss.push('the water depth');
        if (miss.length) add('REF_MISSING', { keys: [], rows: [], text: 'The depth reference is not complete: ' + miss.join(' and ') + ' is not entered.' });
        // the floor of a rig stands above the ground: a datum below it is two numbers that do not belong together
        if (ref.offshore !== true && !(ref.water_ft > 0) && /^(?:RKB|KB|DF)$/.test(ref.datum) && _fin(ref.elev_ft) && _fin(ref.gl_ft) && ref.elev_ft < ref.gl_ft - 1e-6) add('REF_MISSING', { keys: ['ground'], rows: [], text: 'The depth reference does not fit the ground level: ' + ref.datum + ' (' + _len(F, ref.elev_ft) + ') is ' + _len(F, ref.gl_ft - ref.elev_ft) + ' below the ground (' + _len(F, ref.gl_ft) + '). Check both elevations.' });
        var doc = _isObj(M.doc) ? M.doc : {}, dm = [];
        if (!_text(doc.title, 120)) dm.push('title'); if (!_text(doc.no, 120)) dm.push('drawing number'); if (!_text(doc.by, 120)) dm.push('drawn by');
        if (dm.length) add('INFO_MISSING', { keys: [], rows: [], text: 'Drawing information not entered: ' + dm.join(', ') + '.' });
        return out;
    }
    // a text that would be cut leaves out the advice first, then the reason: what is said of the barrier and of the insert is always whole
    function _innerValveText(job, v, n, wr, barrier) {
        if (job) return 'Hold ' + v + ' open while ' + n + ' is through it: it is no barrier until the string is above it.' + (barrier ? ' It is marked as a barrier and is not drawn as one.' : '');
        var a = v + ' cannot close with ' + n + ' through it', b = ': it does not shut the well in downhole.', c = ' Hang the string below it, or show the valve that takes over.', d = wr ? ' Its insert has to come out before the string is run.' : '', e = barrier ? ' It is marked as a barrier and is not drawn as one.' : '';
        return [a + b + c + d + e, a + b + d + e, a + '.' + d + e].filter(function (t) { return t.length <= MAX_TEXT; })[0] || a + '.' + d + e;
    }
    // where an injection string ends: {name: the string there, or the casing or hole, at: the row of a tubing string it ends at or in}. A lower completion of the
    // flow path that the string runs on into comes before the casing around it
    function _injectEnd(P, x) {
        function row(y) { return Math.abs(x.bot - y.bot) <= EPS ? y.rows[y.rows.length - 1] : _rowAtDepth(y, x.bot); }
        var at = row(x.host), path = at ? [] : _flowPath(P, null).path, y = at ? x.host : path.filter(function (z) { return path.indexOf(x.host) !== -1 && z.rows.length && z !== x.host && z.top < x.bot - EPS && z.bot >= x.bot - EPS; })[0], cs = y ? null : _boreAt(P, x.bot);
        return { name: y ? y.s.name : (cs ? cs.name : ''), at: at || (y ? row(y) : null) };
    }
    // the checks of a string inside another one (plan section 19.5)
    function _innerChecks(P, x, add) {
        var F = P.F, h = x.host, s = x.s, n = _text(s.name, 40), hn = _text(h.s.name, 40), I = _inner(P, x), job = s.kind === 'work' && !s.inject, first = x.rows[0] || null;
        P.tub.forEach(function (z) {      // two strings in one host at one depth
            if (z.host !== h || P.tub.indexOf(z) <= P.tub.indexOf(x)) return;
            var a = Math.max(z.top, x.top), b = Math.min(z.bot, x.bot);
            if (b > a + EPS) add('INNER_FIT', { sid: z.s.id, keys: [s.id, z.s.id], text: n + ' and ' + _text(z.s.name, 40) + ' are both inside ' + hn + ' from ' + _dep(F, a) + ' to ' + _dep(F, b) + ': one string at a time is drawn and checked there.' });
        });
        I.valves.forEach(function (id) {
            var z = P.byId[id], v = _rowName(P, z);
            add('INNER_VALVE', { sev: job ? 'note' : 'warn', sid: h.s.id, rowId: id, keys: [s.id, id], text: _innerValveText(job, v, n, _symOf(z) === 'sssv_wr', !!z.r.barrier) });
        });
        I.blocks.forEach(function (id) { var z = P.byId[id]; add('INNER_BLOCKED', { sid: h.s.id, rowId: id, keys: [s.id, id], text: _rowName(P, z) + ' closes the bore of ' + hn + ' at ' + _dep(F, z.top) + ': ' + n + ' cannot be run through it.' }); });
        if (first) {
            var hang = null, below = x.top > h.top + EPS;
            if (x.top < h.top - EPS) hang = n + ' starts at ' + _dep(F, x.top) + ', above the top of ' + hn + ' at ' + _dep(F, h.top) + ': say what holds it.';
            else if (!(x.top < h.bot - EPS)) hang = n + ' starts at ' + _dep(F, x.top) + ', below the end of ' + hn + ' at ' + _dep(F, h.bot) + ': it does not hang in it.';
            else if (_lands(first) && !_seatAt(h, (first.top + first.bot) / 2)) hang = _rowName(P, first) + ' has no nipple or seal bore of ' + hn + ' at ' + _dep(F, first.top) + ' to land in.';
            else if (I.hang.rowId === first.r.id && _isUnset(first) && I.hang.how === 'none') hang = _rowName(P, first) + ' is unset: it holds nothing and seals nothing. Set it, or say what holds ' + n + '.';
            else if (below && I.hang.how === 'none') hang = n + ' starts at ' + _dep(F, x.top) + ' without a hang-off: say what holds it.';
            if (hang) add('INNER_HANG', { sid: s.id, rowId: first.r.id, keys: [s.id], text: hang });
            // the hang-off stands in the body of a valve (an old record, or the valve moved): no change of the top leads there (op.updateString)
            var vz = I.hang.rowId === first.r.id && I.hang.how !== 'wellhead' ? h.rows.filter(function (z) { return _own(CLOSE_SYMS, _symOf(z)) && x.top > z.top - 1e-3 && x.top < z.bot - 1e-3; })[0] : null;
            if (vz) add('INNER_HANG', { sid: s.id, rowId: first.r.id, keys: [s.id, vz.r.id], text: _rowName(P, first) + ' stands inside ' + _rowName(P, vz) + ' of ' + hn + ': the first depth below it is ' + _dep(F, vz.bot) + '.' });
        }
        if (first && !job && (I.toTopPerf_ft !== null || I.belowHost_ft > EPS)) {
            var perf = I.toTopPerf_ft === null ? '' : (I.toTopPerf_ft >= 0 ? _len(F, I.toTopPerf_ft) + ' above' : _len(F, -I.toTopPerf_ft) + ' below') + ' the top perforation', cs = I.belowHost_ft > EPS ? _boreAt(P, Math.min(x.bot, (h.bot + x.bot) / 2)) : null;
            add('INNER_END', { sid: s.id, rowId: x.rows[x.rows.length - 1].r.id, keys: [s.id], text: s.inject ? (I.belowHost_ft > EPS
                ? n + ' ends ' + _len(F, I.belowHost_ft) + ' below ' + hn + ': chemical enters ' + (_text(_injectEnd(P, x).name, 40) || 'the hole') + ' there.' + (perf ? ' It ends ' + perf + '.' : '')
                : n + ' ends ' + perf + ': chemical enters the tubing there.') : I.belowHost_ft > EPS
                ? n + ' ends ' + _len(F, I.belowHost_ft) + ' below ' + hn + ': from there it stands in ' + (cs ? _text(cs.name, 40) : 'no casing') + '.' + (perf ? ' It ends ' + perf + '.' : '')
                : n + ' ends ' + perf + ', inside ' + hn + '. Below it the flow is through larger bores, where liquid can still collect: see the loading check in Well Performance.' });
        }
        if (I.behind.length) {
            var zs = I.behind.map(function (id) { return P.byId[id]; }), live = zs.some(function (z) { var k = _symOf(z); return ((k === 'sleeve' || k === 'icv') && z.r.state === 'open') || ((k === 'spm' || k === 'glm') && z.r.state === 'live'); });
            add('INNER_BEHIND', { sev: live ? 'warn' : 'note', sid: h.s.id, rowId: I.behind[0], rows: I.behind.slice(), keys: [s.id].concat(I.behind), text: 'Behind ' + n + ': ' + zs.slice(0, 2).map(function (z) { return _text(z.r.name, 36) + ' (row ' + (z.i + 1) + ')'; }).join(', ') +
                (zs.length > 2 ? ' and ' + (zs.length - 2) + ' more' : '') + '. A sleeve cannot be shifted and a side-pocket valve cannot be pulled with the string in; what enters there goes into the space between the strings.' });
        }
        I.packers.forEach(function (id) { if (id !== I.hang.rowId && !_isUnset(P.byId[id])) add('INNER_BEHIND', { sev: 'warn', sid: s.id, rowId: id, keys: [s.id, id], text: _rowName(P, P.byId[id]) + ' closes the space between ' + n + ' and ' + hn + '.' }); });
    }
    // INNER_ASK: a string the drawing puts inside another one by its size alone; and a hang-off item on a string that hangs in nothing (INNER_HANG)
    function _innerAsk(P, add) {
        var N = typeof S.nest === 'function' ? S.nest(P.M) : {};
        P.tub.forEach(function (x) {
            if (x.host) return;
            var s = x.s, n = _text(s.name, 40), held = x.rows.filter(function (y) { return y.r.kind === 'hangpack' || y.r.kind === 'hangslip'; })[0], q = N[s.id], h = q && q.how === 'size' ? _S(P.M, q.host) : null;
            if (held) add('INNER_HANG', { sid: s.id, rowId: held.r.id, keys: [s.id], text: n + ' hangs at ' + _dep(P.F, held.top) + ', but nothing is said about what it hangs in.' });
            // an upper and a lower completion that stand end to end are one flow path (flowRuns), not a string inside another one
            if (!h || _flowPath(P, null).joins.some(function (j) { return (j.up === x && j.lo.s === h) || (j.lo === x && j.up.s === h); })) return;
            var can = S.op.updateString(P.M, s.id, { in: h.id }).ok;             // a fix is offered only when it can be made
            add('INNER_ASK', { sid: s.id, keys: [s.id, h.id], text: n + ' is drawn inside ' + _text(h.name, 40) + ' because it fits. Say so, and the checks and volumes follow.',
                fixes: [can ? { label: 'Set inside ' + _text(h.name, 40), op: 'updateString', args: [s.id, { in: h.id }] } : null] });
        });
    }
    // two inner strings side by side (plan section 14: DUAL_STAGGER, DUAL_FIT, DUAL_LAND)
    function _dual(P, A, B, add) {
        var F = P.F, top = Math.max(A.top, B.top), bot = Math.min(A.bot, B.bot);
        if (!(bot > top + EPS)) return;
        var shortS = B.bot < A.bot - EPS ? B : (A.bot < B.bot - EPS ? A : B), longS = shortS === A ? B : A;
        // DUAL_STAGGER: two tools at the same depth (the dual packer holds the other string by design; pipe, pup joints and the hangers that
        // start the strings are not tools to stagger: one dual hanger holds both)
        function tool(y) { return !(y.info.pipe || y.info.pup || y.info.dualPacker || y.info.topItem); }
        // the smallest whole number of joints that brings the tool past the one beside it; none when another tool of either string, or the
        // end of the string, is there: a fix must clear its own check
        function _past(ys, yl, jt) {
            if (jt === null || !(jt > EPS) || ys.info.pipe) return null;
            var n = Math.max(1, Math.ceil((yl.bot - ys.top) / jt - 1e-9)), top2 = ys.top + n * jt, bot2 = top2 + ys.r.len_ft, by = n * jt;
            if (bot2 > shortS.bot + EPS) return null;
            var hit = longS.rows.some(function (y) { return tool(y) && top2 < y.bot - EPS && y.top < bot2 - EPS; }) || shortS.rows.some(function (y) { return y !== ys && !(y.info.pipe && !y.r.lens_ft) && top2 < y.bot - EPS && y.top < bot2 - EPS; });
            return hit ? null : { label: 'Move ' + _rowName(P, ys) + ' ' + (n === 1 ? 'one joint' : n + ' joints') + ' down (' + _len(F, by) + ')', op: 'moveTo', args: [shortS.s.id, ys.r.id, top2] };
        }
        shortS.rows.forEach(function (ys) {
            if (!tool(ys)) return;
            longS.rows.forEach(function (yl) {
                if (!tool(yl) || !(ys.top < yl.bot - EPS && yl.top < ys.bot - EPS)) return;
                var jt = _fin(shortS.s.pipe.jt_ft) ? shortS.s.pipe.jt_ft : (_fin(longS.s.pipe.jt_ft) ? longS.s.pipe.jt_ft : null);
                add('DUAL_STAGGER', { sid: shortS.s.id, rowId: ys.r.id, rows: [ys.r.id, yl.r.id], keys: [ys.r.id, yl.r.id],
                    text: _rowName(P, ys) + ' sits beside ' + _rowName(P, yl) + ' at ' + _dep(F, ys.top) + ': stagger them.',
                    fixes: [_past(ys, yl, jt)] });
            });
        });
        // DUAL_FIT: the entered ODs side by side against the casing (drift, else ID) at every row boundary of the overlap
        var cuts = [top];
        [A, B].forEach(function (x) { x.rows.forEach(function (y) { if (y.top > top + EPS && y.top < bot - EPS) cuts.push(y.top); }); });
        var worst = null;
        cuts.forEach(function (d) {
            var probe = d + EPS * 10, ya = _rowAtDepth(A, probe), yb = _rowAtDepth(B, probe);
            if (!ya || !yb) return;
            var oa = _rowOd(ya), ob = _rowOd(yb), bore = _boreAt(P, probe);
            if (!_fin(oa) || !_fin(ob) || !bore) return;
            var lim = _fin(bore.drift) ? bore.drift : bore.id;
            if (_fin(lim) && oa + ob >= lim - EPS && (!worst || oa + ob - lim > worst.over)) worst = { over: oa + ob - lim, d: d, oa: oa, ob: ob, lim: lim, bore: bore, ya: ya, yb: yb };
        });
        if (worst) add('DUAL_FIT', { sid: A.s.id, rowId: worst.ya.r.id, rows: [worst.ya.r.id, worst.yb.r.id], keys: [A.s.id, B.s.id],
            text: 'At ' + _dep(F, worst.d) + ' the two strings need ' + _dia(F, worst.oa + worst.ob) + ' side by side (' + _dia(F, worst.oa) + ' + ' + _dia(F, worst.ob) + '), and ' + _text(worst.bore.name, 40) + ' gives ' + _dia(F, worst.lim) + '. Couplings are not checked (screening).' });
        // DUAL_LAND: the short string should end in the dual packer of the long one
        longS.rows.forEach(function (yp) {
            if (!yp.info.dualPacker || !(shortS.bot < yp.bot + EPS)) return;
            if (shortS.bot >= yp.top - EPS && shortS.bot <= yp.bot + EPS) return;
            var lastS = shortS.rows[shortS.rows.length - 1].r.id;
            add('DUAL_LAND', { sid: shortS.s.id, rowId: lastS, rows: [lastS, yp.r.id], keys: [shortS.s.id, yp.r.id],
                text: _text(shortS.s.name, 40) + ' ends at ' + _dep(F, shortS.bot) + ', not in ' + _rowName(P, yp) + ' (' + _dep(F, yp.top) + ' to ' + _dep(F, yp.bot) + ').',
                fixes: [{ label: 'Land ' + _text(shortS.s.name, 40) + ' in ' + _rowName(P, yp) + ' at ' + _dep(F, yp.top), op: 'setBottom', args: [shortS.s.id, yp.top] }] });
        });
    }
    // two inner strings side by side: a long or a short string with another inner string that is not a work string (a work string, or two
    // plain tubing strings, may run one inside the other: the model does not say, so the dual checks leave them alone)
    function _dualPair(a, b) {
        if (a.host || b.host) return false;                                 // one of them stands inside another string (plan section 19.5)
        var k = [a.s.kind, b.s.kind];
        return k.indexOf('work') === -1 && (k.indexOf('long') !== -1 || k.indexOf('short') !== -1);
    }
    function _rowAtDepth(x, md) { for (var k = 0; k < x.rows.length; k++) if (md >= x.rows[k].top - EPS && md < x.rows[k].bot - EPS) return x.rows[k]; return null; }
    function _xoverKind() {
        var L = _lib(), E = L && L.ENTRIES;
        if (_isObj(E)) { if (_isObj(E.xover)) return 'xover'; var k = Object.keys(E).filter(function (x) { return E[x] && E[x].sym === 'xover'; })[0]; if (k) return k; }
        return 'xover';
    }
    // A dismissal is for the values it was given for (flow2-3): M.ignore holds "<key>~<mark>", the mark being a short code of the check's own text in one fixed unit system
    // without the row number, so another unit or a row added above changes nothing, and another size or depth brings the check back. A key without a mark (written
    // before 6.0 was published, or by ignoreCheck without a context) counts whatever the values are
    var MARK_SEP = '~', PLAIN_F = { depth: function (v) { return _r(v, 2) + 'f'; }, len: function (v) { return _r(v, 2) + 'f'; }, dia: function (v) { return _r(v, 3) + 'i'; }, sizeName: function (v) { return _r(v, 3) + 'i'; },
        dv: function (v) { return v; }, lab: function (c, imp) { return imp || ''; }, fmt: function (v, a, b) { return _r(v, b == null ? 3 : b); }, metric: function () { return false; } };
    function _mark(c) {
        var t = c.sev + '|' + String(c.text).replace(/\brow \d+\b/g, 'row'), h = 2166136261, i;
        for (i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
        return ('0000000' + (h >>> 0).toString(16)).slice(-8);
    }
    function _marks(M, ctx) { var out = {}; _runChecks(_prep(M, ctx, { fmt: PLAIN_F })).forEach(function (c) { out[c.key] = _mark(c); }); return out; }
    function _ignKey(x) { var m = /^(.*)~[0-9a-f]{8}$/.exec(x); return m ? m[1] : x; }
    function _ignored(M, ctx, list) {      // {<key>: true} of the checks that are dismissed as they stand
        var ig = Array.isArray(M.ignore) ? M.ignore : [], out = {}, mk = null;
        if (!ig.length) return out;
        ig.forEach(function (x) {
            var k = _ignKey(x);
            if (k === x) { out[k] = true; return; }
            if (!list.some(function (c) { return c.key === k; })) return;
            mk = mk || _marks(M, ctx);
            if (mk[k] === x.slice(k.length + 1)) out[k] = true;
        });
        return out;
    }
    function checks(M, ctx, o) {
        o = o || {};
        if (!_ready() || !_isObj(M) || !_strings(M).length) return [];
        var P = _prep(M, ctx, o), list = _runChecks(P), ig = _ignored(M, ctx, list), out = [];
        list.forEach(function (c, i) { c._i = i; if (ig[c.key]) { if (o.ignored) { c.ignored = true; out.push(c); } } else out.push(c); });
        out.sort(function (a, b) { return (SEV_RANK[a.sev] - SEV_RANK[b.sev]) || (a._i - b._i); });
        out.forEach(function (c) { delete c._i; });
        return out;
    }
    // applyFix(M, check, o): the check's fix (o.fix = the index of one of check.fixes); a fix that asks a distance takes o.distance_ft
    var FIX_OPT = { insertRow: 3, updateRow: 3, moveBy: 3, moveTo: 3, setBottom: 2, addLine: 1, updateString: 2 };
    function applyFix(M, check, o) {
        o = o || {};
        if (!_ready()) return _noEngine();
        var list = (check && Array.isArray(check.fixes) && check.fixes.length) ? check.fixes : (check && check.fix ? [check.fix] : []);
        var f = list[_fin(o.fix) ? o.fix : 0];
        if (!_isObj(f) || typeof f.op !== 'string' || !_own(S.op, f.op) || typeof S.op[f.op] !== 'function' || !Array.isArray(f.args)) return _fail('BAD_KIND', 'This check has no fix to apply.');
        var args = _clone(f.args);
        if (_isObj(f.ask) && f.ask.what === 'distance' && f.op === 'setBottom') {
            var dist = _fin(o.distance_ft) ? o.distance_ft : f.ask.default_ft;
            if (!(dist >= 0)) return _fail('BAD_DEPTH', 'The distance must be a number of 0 or more.');
            args[1] = f.ask.ref_ft - dist;
        }
        // o.fmt: the number format of the notes (the fix itself is plain JSON); the place of the options per operation
        if (o.fmt && _own(FIX_OPT, f.op)) args[FIX_OPT[f.op]] = Object.assign({}, _isObj(args[FIX_OPT[f.op]]) ? args[FIX_OPT[f.op]] : {}, { fmt: o.fmt });
        return S.op[f.op].apply(null, [M].concat(args));
    }
    // the model and an op-style result for the few changes this file makes itself (normalized; refused when the model would not fit)
    function _done(W, sel, notes) {
        var n = S.normalize(W), big = null;
        n.fixes.forEach(function (f) { if (!big && f.code === 'TOO_BIG') big = f; });
        if (big) return _fail('TOO_BIG', big.text + ' Nothing was changed.');
        if (JSON.stringify(n.M).length > CAP) return _fail('TOO_BIG', 'The schematic would be larger than the limit of ' + (CAP / 1000) + ' kB: nothing was changed.');
        return { ok: true, M: n.M, sel: sel || [], notes: notes || [] };
    }
    // o.ctx (any value, null too): the dismissal is for the values the check has now
    function ignoreCheck(M, key, dismissed, o) {
        if (!_ready()) return _noEngine();
        if (!_isObj(M) || !Array.isArray(M.strings)) return _fail('BAD_KIND', 'There is no schematic to change.');
        if (typeof key !== 'string' || !key || key.length > 120) return _fail('BAD_KIND', 'That is not a check key.');
        var W = _clone(M), ig = Array.isArray(W.ignore) ? W.ignore.filter(function (k) { return _ignKey(k) !== key; }) : [], mk = null;
        if (dismissed !== false) {
            if (ig.length >= 500) return _fail('TOO_BIG', 'Up to 500 checks can be dismissed.');
            if (_isObj(o) && o.ctx !== undefined && key.length <= 111) mk = _marks(M, o.ctx)[key];
            ig.push(mk ? key + MARK_SEP + mk : key);
        }
        W.ignore = ig;
        return _done(W, [], []);
    }

    // ── statistics and totals (screening numbers, plan D8) ────────────────────────────────────────────────────────────────────────
    function _weights(rows) {      // rows of one string → {wtAir, noWeight}
        var air = 0, any = false, no = 0;
        rows.forEach(function (y) { if (_fin(y.r.wt_ppf)) { air += y.r.wt_ppf * y.r.len_ft; any = true; } else no++; });
        return { air: any ? air : null, no: no };
    }
    function _buoy(air, ctx) { var f = ctx && _fin(ctx.fluid_ppg) ? ctx.fluid_ppg : null; return (air !== null && f !== null && f >= 0) ? air * (1 - f / STEEL_PPG) : null; }
    function totals(M, sid, ctx) {
        if (!_ready() || !_S(M, sid)) return null;
        var P = _prep(M, ctx, null), x = P.strings.filter(function (z) { return z.s.id === sid; })[0], j = 0, p = 0, t = 0, meas = 0;
        x.rows.forEach(function (y) { if (y.info.pipe) { j += _fin(y.r.count) ? y.r.count : 0; if (y.r.lens_ft) meas += y.r.lens_ft.length; } else if (y.info.pup) p++; else t++; });
        var w = _weights(x.rows);
        return { sid: sid, rows: x.rows.length, joints: j, pups: p, tools: t, len_ft: x.bot - x.top, wtAir_lb: w.air, wtBuoy_lb: _buoy(w.air, ctx), noWeight: w.no, measured: meas,
                 fluid_ppg: (ctx && _fin(ctx.fluid_ppg)) ? ctx.fluid_ppg : null, steel_ppg: STEEL_PPG };
    }
    // the packers against the casing: one of a string inside another one, where it stands in that string, is in innerOf().packers
    function _packerRows(P) { var a = []; P.tub.forEach(function (x) { x.rows.forEach(function (y) { if (y.info.packer && !_inHost(y)) a.push(y); }); }); return a; }
    // stats().fit: the deepest packer of the inner strings (the keys below), and list = every packer the same way. drift_in = the drift of the
    // casing it sits in, clearDrift_in = that drift − the packer OD; verdict = the fit verdict (against the tightest bore it passes, fitAt)
    var FIT_KEYS = ['rowId', 'setId_in', 'aboveShoe_ft', 'sid', 'casingSid', 'drift_in', 'od_in', 'clearDrift_in', 'verdict', 'aboveTopPerf_ft'];
    function _fitItem(f) {
        var x = {}, v = { rowId: f ? f.rowId : null, setId_in: f ? f.setId_in : null, aboveShoe_ft: f ? f.aboveShoe_ft : null, sid: f ? f.sid : null,
            casingSid: f && f.casing ? f.casing.sid : null, drift_in: f && f.casing ? f.casing.drift_in : null, od_in: f ? f.od_in : null, clearDrift_in: null,
            verdict: f ? f.verdict : null, aboveTopPerf_ft: f ? f.aboveTopPerf_ft : null };
        if (_fin(v.drift_in) && _fin(v.od_in)) v.clearDrift_in = v.drift_in - v.od_in;
        FIT_KEYS.forEach(function (k) { x[k] = v[k] === undefined ? null : v[k]; });
        return x;
    }
    // the rows of the inner strings that a weight or a volume leaves out: no weight per length, no inside diameter entered (the volume is the bore of the
    // tubing: a string inside it is not in it, so its rows are not counted)
    // noId / noOd / nom count every row of the inner strings (or of the one named by sid): no bore, no OD, a placeholder length; noJt = runs of pipe without a joint count
    function leftOut(M, sid) {
        var o = { wt: 0, id: 0, len_wt: 0, len_id: 0, noId: 0, noOd: 0, nom: 0, noJt: 0 };
        _strings(M).forEach(function (s) { if (sid ? s.id === sid : s.role === 'tubing') s.rows.forEach(function (r) { if (!_fin(r.id_in) && (!_fin(r.sealBore_in) || _nogoOpen(r))) o.noId++; if (!_fin(r.od_in)) o.noOd++; if (r.lenNom) o.nom++; if (S.kindInfo(r.kind, s.role).pipe && !r.lens_ft && !_fin(r.count)) o.noJt++; }); });
        _strings(M).forEach(function (s) { if (s.role === 'tubing') s.rows.forEach(function (r) { if (!_fin(r.wt_ppf)) { o.wt++; o.len_wt += r.len_ft; } if (!s.in && !_fin(r.id_in)) { o.id++; o.len_id += r.len_ft; } }); });
        return o;
    }
    // an open hole that ends at the deepest shoe has no length: a total depth, no hole to list, unless its size was entered (flow3-6)
    function openHoleShown(M) { var t = openHoleTop(M); return t !== null && (M.openHole.td_ft > t + 0.005 || _fin(M.openHole.dia_in)); }
    // where the open hole starts: the deepest shoe of a cased string (a slotted liner lies in the open hole), never below its own bottom
    function openHoleTop(M) {
        if (!_isObj(M) || !_isObj(M.openHole) || !_fin(M.openHole.td_ft)) return null;
        var D = S.depths(M, null), sh = 0;
        _strings(M).forEach(function (s) { if (s.role === 'casing' && s.rows.length && s.kind !== 'slotted') sh = Math.max(sh, D.byString[s.id].bot); });
        return Math.min(sh, M.openHole.td_ft);
    }
    function stats(M, ctx) {
        var D = _ready() ? S.depths(M, ctx) : null, out = { td: null, stringBot: null, deepestShoe: null, tools: 0, lines: 0, checksOpen: null, joints: 0, pups: 0, len_ft: null,
            wtAir_lb: null, wtBuoy_lb: null, minId: { in: null, rowId: null }, capTbg_bbl: null, capAnn_bbl: null, ratingMin: { psi: null, rowId: null },
            fit: Object.assign(_fitItem(null), { list: [] }) };
        if (!D) return out;
        out.td = D.td; out.stringBot = D.stringBot; out.deepestShoe = D.deepestShoe;
        out.lines = (_isObj(M) && Array.isArray(M.lines)) ? M.lines.length : 0;
        if (!_strings(M).length) return out;
        var P = _prep(M, ctx, null), T = _tub(), len = 0, air = 0, anyW = false, capT = 0, anyC = false, nogo = [];
        P.strings.forEach(function (x) { x.rows.forEach(function (y) { if (!y.info.pipe) out.tools++; }); });
        try { var list = _runChecks(P), ig = _ignored(M, ctx, list); out.checksOpen = list.filter(function (c) { return c.sev !== 'note' && !ig[c.key]; }).length; } catch (e) { out.checksOpen = null; }
        P.tub.forEach(function (x) {
            len += x.bot - x.top;
            x.rows.forEach(function (y) {
                var r = y.r;
                if (y.info.pipe) out.joints += _fin(r.count) ? r.count : 0; else if (y.info.pup) out.pups++;
                if (_fin(r.wt_ppf)) { air += r.wt_ppf * r.len_ft; anyW = true; }
                if (_nogoOpen(r)) nogo.push(r);
                [['id_in', _fin(r.id_in) ? r.id_in : null], ['sealBore_in', _fin(r.sealBore_in) ? r.sealBore_in : null]].forEach(function (b) { if (b[1] !== null && (out.minId.in === null || b[1] < out.minId.in - EPS)) out.minId = { in: b[1], rowId: r.id }; });
                if (_fin(r.rating_psi) && (out.ratingMin.psi === null || r.rating_psi < out.ratingMin.psi - EPS)) out.ratingMin = { psi: r.rating_psi, rowId: r.id };
                if (T && !x.host && _fin(r.id_in)) { capT += T.capacity(r.id_in) * r.len_ft; anyC = true; }
            });
        });
        // where two strings stand end to end the shared length is in the flow path once: the bore of the outer pipe there is not counted (review of 6.1, N2)
        var W = anyC ? _flowPath(P, null) : null;
        if (W && !W.ask) W.joins.forEach(function (j) {
            var o = j.inner === j.up ? j.lo : j.up, d = o.top;
            o.rows.forEach(function (y) { var a = Math.max(d, j.from), b = Math.min(d + y.r.len_ft, j.to); d += y.r.len_ft; if (b > a && _fin(y.r.id_in)) capT -= T.capacity(y.r.id_in) * (b - a); });
        });
        if (nogo.length) out.minId.nogo_in = Math.min.apply(null, nogo.map(function (r) { return r.sealBore_in; }));
        if (P.tub.length) { out.len_ft = len; out.wtAir_lb = anyW ? air : null; out.wtBuoy_lb = _buoy(out.wtAir_lb, ctx); out.capTbg_bbl = anyC ? capT : null; }
        out.capAnn_bbl = _annulus(P, T);
        var inner = P.tub.filter(function (x) { return x.host; });
        if (inner.length) out.inner = inner.map(function (x) { return _inner(P, x); });
        var pk = _packerRows(P), deep = null;
        pk.forEach(function (y) { out.fit.list.push(_fitItem(_fitOf(P, y))); if (!deep || y.top > deep.top) deep = y; });
        if (deep) { var main = out.fit.list.filter(function (f) { return f.rowId === deep.r.id; })[0]; FIT_KEYS.forEach(function (k) { out.fit[k] = main[k]; }); }
        return out;
    }
    // the annulus between the inner strings and the casing, from the surface down to the top of the deepest packer (else the deepest string
    // bottom): Σ annularCapacity(casing ID, OD) per depth interval. Strings side by side (a long or a short string there: the dual pair rule)
    // each take their capacity(OD) out; otherwise one string may run inside another, so the widest one counts. A tool without an OD takes
    // the OD of its string's pipe (its nominal size); intervals with no casing ID, or a string there with no OD, are left out
    function _annulus(P, T) {
        if (!T || !P.tub.length) return null;
        var pk = _packerRows(P), end = null;
        pk.forEach(function (y) { if (end === null || y.top > end) end = y.top; });
        if (end === null) P.tub.forEach(function (x) { if (end === null || x.bot > end) end = x.bot; });
        var cuts = [0, end];
        P.tub.forEach(function (x) {      // a string inside another one takes no part where it stands in it
            function cut(d) { if (!x.host || d > x.host.bot + EPS || d < x.host.top - EPS) cuts.push(d); }
            cut(x.top); cut(x.bot); x.rows.forEach(function (y) { cut(y.top); cut(y.bot); });
        });
        P.seg.forEach(function (g) { cuts.push(g.top, g.bot); });
        cuts = cuts.filter(function (c) { return _fin(c) && c >= -EPS && c <= end + EPS; }).sort(function (a, b) { return a - b; });
        var sum = 0, any = false, k, at = P.tub.map(function () { return 0; });       // one forward pointer per string (the cuts ascend)
        for (k = 0; k < cuts.length - 1; k++) {
            var a = cuts[k], b = cuts[k + 1];
            if (!(b > a + EPS)) continue;
            var mid = (a + b) / 2, bore = _boreAt(P, mid), here = [], ods;
            if (!bore || bore.open || !_fin(bore.id)) continue;
            P.tub.forEach(function (x, xi) {
                if (x.host && mid > x.host.top && mid < x.host.bot) return;
                var j = at[xi];
                while (j < x.rows.length && !(mid < x.rows[j].bot - EPS)) j++;
                at[xi] = j;
                var y = (j < x.rows.length && mid >= x.rows[j].top - EPS) ? x.rows[j] : null;
                if (!y) return;
                var od = _rowOd(y);
                if (!_fin(od) && x.s.pipe && _fin(x.s.pipe.od_in)) od = x.s.pipe.od_in;
                here.push({ kind: x.s.kind, od: od });
            });
            if (!here.length || here.some(function (p) { return !_fin(p.od); })) continue;
            if (here.some(function (p) { return p.kind === 'long' || p.kind === 'short'; })) ods = here.filter(function (p) { return p.kind !== 'work'; }).map(function (p) { return p.od; });
            else ods = [Math.max.apply(null, here.map(function (p) { return p.od; }))];
            var c = T.annularCapacity(bore.id, ods[0]);
            for (var q = 1; q < ods.length; q++) c -= T.capacity(ods[q]);
            if (!_fin(c) || c < 0) continue;
            sum += c * (b - a); any = true;
        }
        return any ? sum : null;
    }

    // ── lines and protectors (plan section 14, L1) ─────────────────────────────────────────────────────────────────────────────────
    // a line runs from the top of its string down to the top of its end row; it passes the rows above that row. A row that seals the annulus
    // (a packer, a tubing hanger, an annular valve, or an entry whose fields list feed-throughs) needs a feed-through; every joint of a pipe
    // run and every pup joint has one coupling
    function _linePath(P, l) {
        if (!_isObj(l)) return null;
        var x = P.strings.filter(function (z) { return z.s.id === l.sid; })[0];
        if (!x) return null;
        var end = null, k;
        for (k = 0; k < x.rows.length; k++) if (x.rows[k].r.id === l.toRow) { end = x.rows[k]; break; }
        if (!end) return null;
        // the items that start the string (a tubing hanger at its top) are where the line leaves the well through the wellhead: passed, but
        // not counted as a feed-through of the string
        var rows = x.rows.slice(0, end.i), feed = [], cpl = 0, jts = 0, head = true;
        rows.forEach(function (y) {
            head = head && !!y.info.topItem;
            if (y.info.seals && !head) feed.push(y.r.id);
            if (y.info.pipe) { var n = _fin(y.r.count) ? y.r.count : 1; cpl += n; jts += n; } else if (y.info.pup) cpl += 1;
        });
        var cross = (l.clamp === 'cross' || l.clamp === 'both') ? cpl : 0, mid = (l.clamp === 'mid' || l.clamp === 'both') ? jts : 0;
        var out = { id: l.id, sid: l.sid, kind: l.kind, side: l.side, clamp: l.clamp, ch: _fin(l.ch) ? l.ch : 1, toRow: l.toRow, top_ft: x.top, end_ft: end.top, len_ft: end.top - x.top,
                 rows: rows.map(function (y) { return y.r.id; }), feed: feed, couplings: cpl, joints: jts, cross: cross, mid: mid };
        // key present only on a string that starts below the wellhead: the line above it is not drawn (release 6.1). Where nothing starts near the reference (a wellhead
        // on the seabed) the shallowest string is the measure, so a tubing that hangs in that wellhead has no such key
        var first = Math.min.apply(null, P.strings.filter(function (z) { return z.rows.length; }).map(function (z) { return z.top; }));
        if (x.top > Math.max(_headFt(P, x.host || x), first) + 0.5) out.hung = true;
        return out;
    }
    // the wellhead for the line or string that belongs to root (a string that stands on its own): the comment at injection()
    function _headFt(P, root) {
        var a = root.s.role === 'casing' ? [] : P.tub.filter(function (x) { return !x.host && x.rows.length && x.top <= HEAD_ZONE_FT && (x === root || x.s.kind !== 'work'); }).map(function (x) { return x.top; });
        return a.length ? Math.min.apply(null, a) : P.headTop;
    }
    // the size and the valve setting of a line or of an injection string in words, '' when none is entered: "OD 0.25 in, ID 0.152 in, valve opens at 1,500 psi"
    function sizeText(z, F) { return [_fin(z.od_in) ? 'OD ' + _qty(F, z.od_in, 'lengthSmall', 'in', 3) : '', _fin(z.id_in) ? 'ID ' + _qty(F, z.id_in, 'lengthSmall', 'in', 3) : '', _fin(z.set_psi) ? 'valve opens at ' + _qty(F, z.set_psi, 'pressure', 'psi', 0) : ''].filter(Boolean).join(', '); }
    // where a line on a string that hangs below the wellhead starts (lp = linePath()): "from 330.00 ft, where Velocity string hangs; the part above is not counted"
    function hungText(M, lp, F) { var s = lp && lp.hung ? _S(M, lp.sid) : null; return s ? 'from ' + _dep(F, lp.top_ft) + ', where ' + _text(s.name, 40) + ' hangs; the part above is not counted' : ''; }
    function linePath(M, lineId) {
        if (!_ready() || !_isObj(M) || !Array.isArray(M.lines)) return null;
        var l = M.lines.filter(function (q) { return q && q.id === lineId; })[0];
        return l ? _linePath(_prep(M, null, null), l) : null;
    }
    // protectors(M): at each coupling the lines of one side share one cross-coupling protector sized by the channels passing it (Σ ch of the
    // lines that clamp at couplings); one mid-joint clamp per joint and side for the lines that clamp mid-joint (screening rule, plan D8)
    function protectors(M) {
        var out = { lines: [], bySide: { L: { cross: 0, mid: 0, byCh: {} }, R: { cross: 0, mid: 0, byCh: {} } }, byCh: {}, cross: 0, mid: 0, total: 0 };
        if (!_ready() || !_isObj(M) || !Array.isArray(M.lines)) return out;
        var P = _prep(M, null, null);
        M.lines.forEach(function (l) { var lp = _linePath(P, l); if (lp) out.lines.push({ id: l.id, cross: lp.cross, mid: lp.mid }); });
        P.tub.concat(P.cas).forEach(function (x) {
            var ls = M.lines.filter(function (l) { return l && l.sid === x.s.id; }).map(function (l) { var lp = _linePath(P, l); return lp ? { l: l, end: P.byId[l.toRow].i } : null; }).filter(Boolean);
            if (!ls.length) return;
            x.rows.forEach(function (y) {
                var n = y.info.pipe ? (_fin(y.r.count) ? y.r.count : 1) : (y.info.pup ? 1 : 0), jn = y.info.pipe ? n : 0;
                if (!n) return;
                ['L', 'R'].forEach(function (side) {
                    var chC = 0, chM = 0;
                    ls.forEach(function (q) {
                        if (q.l.side !== side || q.end <= y.i) return;
                        var ch = _fin(q.l.ch) ? q.l.ch : 1;
                        if (q.l.clamp === 'cross' || q.l.clamp === 'both') chC += ch;
                        if (q.l.clamp === 'mid' || q.l.clamp === 'both') chM += ch;
                    });
                    var B = out.bySide[side];
                    if (chC) { B.cross += n; B.byCh[chC] = (B.byCh[chC] || 0) + n; out.byCh[chC] = (out.byCh[chC] || 0) + n; out.cross += n; }
                    if (chM && jn) { B.mid += jn; out.mid += jn; }
                });
            });
        });
        out.total = out.cross + out.mid;
        return out;
    }

    // injection(M, ctx): where a chemical is injected down the hole (release 6.1). A row per string inside the tubing with the mark `inject`, then one per
    // strapped line of kind chem. md_ft of a line is the depth of its end row (linePath().end_ft), never its length.
    //   head_ft   the wellhead: the shallowest top of the tubing strings that stand on their own and start within HEAD_ZONE_FT (a job string only when it is
    //             the one the line or string belongs to); for a line on a casing string, and where no tubing starts there, where the casing hangs. So a line
    //             on a lower completion, or on a string that hangs in the tubing, starts below head_ft: run_ft null, runWhy 'hung'
    //   od_in / id_in of a string: the widest outside and the smallest inside diameter of its pipe; null while a size is missing
    function injection(M, ctx) {
        if (!_ready() || !_isObj(M) || !Array.isArray(M.strings)) return [];
        var c = ctx && typeof ctx.tvdAt === 'function' ? ctx : ctxOf(M, null), P = _prep(M, null, null), datum = _isObj(M.ref) && typeof M.ref.datum === 'string' ? M.ref.datum : '', out = [];
        function tvd(md) { if (typeof c.tvdAt !== 'function') return null; var v; try { v = c.tvdAt(md); } catch (e) { v = null; } return _fin(v) ? v : null; }
        function item(id, how, name, root, top, md, more) {
            var h = _headFt(P, root), tp = tvd(md), th = tvd(h), known = tp !== null && th !== null, hung = top > h + 0.5;
            return { id: id, how: how, name: name, od_in: more.od, id_in: more.id, top_ft: top, md_ft: md, head_ft: h, tvd_ft: known ? tp : null, column_ft: known ? tp - th : null, tvdBasis: known ? 'survey' : 'none',
                     run_ft: hung ? null : md - h, runWhy: hung ? 'hung' : null, set_psi: _fin(more.set) ? more.set : null, through: more.through, end: more.end, datum: datum };
        }
        P.tub.forEach(function (x) {
            if (!x.s.inject || !x.host || !x.rows.length) return;
            var z = _sizes(x), od = z.map(function (g) { return g.od; }), id = z.map(function (g) { return g.id; }), h = x.host, e = _injectEnd(P, x);
            out.push(item(x.s.id, 'inside', _text(x.s.name, 80), h, x.top, x.bot, { od: od.every(_fin) ? Math.max.apply(null, od) : null, id: id.every(_fin) ? Math.min.apply(null, id) : null, set: x.s.inject.set_psi,
                through: h.rows.filter(function (y) { return _own(CLOSE_SYMS, _symOf(y)) && y.top < x.bot - EPS && y.bot > x.top + EPS; }).map(function (y) { return _text(y.r.name, 80); }),
                end: _text(e.at && !e.at.info.pipe ? e.at.r.name : e.name, 80) }));
        });
        (Array.isArray(M.lines) ? M.lines : []).forEach(function (l) {
            var p = _isObj(l) && l.kind === 'chem' ? _linePath(P, l) : null, y = p ? P.byId[l.toRow] : null;
            if (p) out.push(item(l.id, 'strapped', _text(l.name, 80) || 'Chemical injection line', y.x.host || y.x, p.top_ft, p.end_ft, { od: _fin(l.od_in) ? l.od_in : null, id: _fin(l.id_in) ? l.id_in : null, set: l.set_psi, through: [], end: _text(y.r.name, 80) }));
        });
        return out;
    }

    // ── survey context (plan D9, section 14): TVD and inclination along MD ────────────────────────────────────────────────────────────
    // [md, inc, azi] rows → WTS_wellbore.surveyMC (minimum curvature; beyond the last station along its tangent); [md, tvd] rows → straight
    // lines between stations (the well model's own rule), [0, 0] first; no rows → vertical, said in a warning (tvdAt / incAt null)
    function ctxFromSurvey(rows) {
        var warn = [], a = _isObj(rows) ? rows.rows : rows;
        a = (Array.isArray(a) ? a : []).filter(function (r) { return Array.isArray(r) || _isObj(r); });
        function vertical(code, text) { warn.push({ code: code, text: text }); return { ok: true, kind: 'vertical', tvdAt: null, incAt: null, tdMd: null, warnings: warn, at: null }; }
        if (!a.length) return vertical('NO_SURVEY', 'No survey: the well is drawn vertical (TVD = MD).');
        // MD / TVD pairs are arrays of two; every other row is a survey station (MD, inclination, azimuth), its azimuth blank or not
        var three = a.some(function (r) { return _isObj(r) || r.length >= 3; });
        if (three) {
            var W = G.WTS_wellbore;
            if (!(W && typeof W.surveyMC === 'function') || typeof S.surveyRows !== 'function') return vertical('NO_ENGINE', 'The survey cannot be read here (the wellbore engine is not loaded): the well is drawn vertical.');
            var f = S.surveyRows(a), mc = W.surveyMC(f.rows);
            if (!mc || !mc.ok || !(mc.tdMd > 0)) return vertical('NO_SURVEY', 'The survey has no usable row below the surface: the well is drawn vertical.');
            var count = function (code) { return (mc.warnings || []).filter(function (w) { return w.code === code; }).length; };
            (mc.warnings || []).forEach(function (w) { warn.push({ code: w.code, text: _clip(w.msg || w.text || w.code) }); });
            if (f.noAzi) warn.push({ code: 'SURVEY_NO_AZIMUTH', text: f.anyAzi ? _plural(f.noAzi, 'survey row has', 'survey rows have') + ' no azimuth: the nearest known azimuth is used.' : 'The survey has no azimuth: the direction is not known, and north is used.' });
            var at = function (md) { if (!_fin(md) || md < 0) return null; var p = mc.at(md); return (p && _fin(p.tvd) && _fin(p.n) && _fin(p.e)) ? { tvd: p.tvd, n: p.n, e: p.e, inc: p.inc, azi: p.azi, dep: p.dep } : null; };
            return { ok: true, kind: 'mc', tvdAt: function (md) { var p = at(md); return p ? p.tvd : null; }, incAt: function (md) { var p = at(md); return p && _fin(p.inc) ? p.inc : null; },
                     tdMd: mc.tdMd, warnings: warn, at: at,
                     stations: mc.stations.map(function (s) { return s.md; }), dropped: count('SURVEY_ROW_DROPPED'), tieIn: count('SURVEY_TIE_IN') && mc.stations.length > 1 ? mc.stations[1].md : null, noAzi: f.noAzi, anyAzi: f.anyAzi };
        }
        var st = [[0, 0]];
        a.forEach(function (r) {
            var md = +r[0], tvd = +r[1], last = st[st.length - 1];
            if (!(_fin(md) && _fin(tvd))) { warn.push({ code: 'SURVEY_ROW_DROPPED', text: 'A survey row that is not two numbers was dropped.' }); return; }
            if (md === 0 && tvd === 0) return;
            if (!(md > last[0]) || tvd < last[1] - 1e-9 || tvd - last[1] > md - last[0] + 1e-6) { warn.push({ code: 'SURVEY_ROW_DROPPED', text: 'A survey row that does not go deeper (TVD at most MD) was dropped.' }); return; }
            st.push([md, tvd]);
        });
        if (st.length < 2) return vertical('NO_SURVEY', 'The survey has no usable row: the well is drawn vertical.');
        function seg(md) { var k = 1; while (k < st.length - 1 && md > st[k][0]) k++; return k; }
        return { ok: true, kind: 'tvd', tdMd: st[st.length - 1][0], warnings: warn, at: null,       // no direction: no north / east
                 tvdAt: function (md) { if (!_fin(md) || md < 0) return null; var k = seg(md), p = st[k - 1], q = st[k]; return p[1] + (q[1] - p[1]) * (md - p[0]) / (q[0] - p[0]); },
                 incAt: function (md) { if (!_fin(md) || md < 0) return null; var k = seg(md), p = st[k - 1], q = st[k], c = (q[1] - p[1]) / (q[0] - p[0]); return Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI; } };
    }

    // ── revisions (plan section 14, L1): next label, issue with a snapshot (the last SNAP_KEEP issues keep one), difference, restore ──
    // ctxOf(M, o) → the ctx every engine takes, from the model itself: {tvdAt, incAt, path, fluid_ppg}. Without a survey tvdAt / incAt / path are
    // null (the well is vertical, depths are measured depths). o.fluid_ppg is passed on.
    function ctxOf(M, o) {
        var c = { tvdAt: null, incAt: null, path: null, fluid_ppg: (_isObj(o) && _fin(o.fluid_ppg)) ? o.fluid_ppg : null };
        if (!_isObj(M) || !_isObj(M.survey)) return c;
        var p = ctxFromSurvey(M.survey);
        if (p.kind === 'vertical') return c;
        c.tvdAt = p.tvdAt; c.incAt = p.incAt; c.path = p;
        return c;
    }
    function _lettersOf(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
    function _indexOf(t) { if (!/^[A-Z]+$/.test(t)) return null; var n = 0; for (var i = 0; i < t.length; i++) n = n * 26 + (t.charCodeAt(i) - 64); return n; }
    function _revs(M) { return (_isObj(M) && Array.isArray(M.revs)) ? M.revs.filter(_isObj) : []; }
    function _used(M) { var u = {}; _revs(M).forEach(function (r) { if (typeof r.rev === 'string') u[r.rev.toUpperCase()] = 1; }); return u; }
    // A, B … Z, AA, AB …; after a number the next number; after a label ending in a number (P1, C02) the same prefix and the next number
    function next(M) {
        var a = _revs(M), used = _used(M), last = a.length ? String(a[a.length - 1].rev || '').toUpperCase() : '', m, n, t;
        if ((n = _indexOf(last)) !== null) { do { t = _lettersOf(++n); } while (used[t]); return t; }
        if ((m = /^(.*?)(\d+)$/.exec(last))) { n = +m[2]; do { n++; t = m[1] + (String(n).length < m[2].length ? new Array(m[2].length - String(n).length + 1).join('0') : '') + n; } while (used[t.toUpperCase()]); return t; }
        n = 0; do { t = _lettersOf(++n); } while (used[t]); return t;
    }
    function _snap(M) { var x = _clone(M); delete x.revs; delete x.asm; delete x.asmNext; return x; }
    function issue(M, spec, o) {
        if (!_ready()) return _noEngine();
        if (!_isObj(M) || !Array.isArray(M.strings)) return _fail('BAD_KIND', 'There is no schematic to change.');
        spec = _isObj(spec) ? spec : {};
        var label = _text(spec.rev, 12) || next(M), st = spec.status == null || spec.status === '' ? 'Draft' : spec.status;
        if (REV_STATUS.indexOf(st) === -1) return _fail('BAD_KIND', 'A revision is ' + REV_STATUS.join(', ') + '.');
        if (_used(M)[label.toUpperCase()]) return _fail('OVERLAP', 'Revision ' + label + ' was issued before: a revision label is used once.');
        var W = _clone(M), rv = { rev: label, status: st, desc: _text(spec.desc, 300), by: _text(spec.by, 40), date: _text(spec.date, 24), snap: _snap(S.normalize(M).M) };
        if (_isObj(spec.client)) rv.client = S.cleanClient(spec.client);      // what the sheet printed with it (plan 17.6, L-1)
        W.revs = _revs(W).concat([rv]);
        W.revs.forEach(function (r, i) { if (i < W.revs.length - SNAP_KEEP) r.snap = null; });
        var res = _done(W, [], []);
        if (!res.ok) return _fail('TOO_BIG', 'With the snapshot of revision ' + label + ' the schematic would pass the limit of ' + (CAP / 1000) + ' kB: nothing was issued. Remove rows or older revisions first.');
        return res;
    }
    function journal(M, label) {
        var r = _revs(M).filter(function (x) { return String(x.rev).toUpperCase() === String(label || '').toUpperCase(); })[0];
        if (!r) return null;
        var title = _isObj(M.doc) ? _text(M.doc.title, 60) : '';
        return { kind: 'well', route: 'schematic', text: _text('Well schematic' + (title ? ' "' + title + '"' : '') + ': revision ' + r.rev + ' issued (' + r.status + ')' + (r.desc ? ': ' + r.desc : '') + '.', 200) };
    }
    // the difference to the last issued revision that keeps a snapshot: rows (pipe runs by the depths their pipe covers, so a split or merge
    // of the same pipe is no change), strings, perforations, plugs, lines, formations; removed items carry their old depths for the drawing
    function _same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
    function _strip(o, keys) { var x = {}; Object.keys(o || {}).sort().forEach(function (k) { if (keys.indexOf(k) === -1) x[k] = o[k]; }); return x; }
    function diff(M) {
        var out = { since: null, added: [], changed: [], removed: [], n: 0, items: [] };
        if (!_ready() || !_isObj(M)) return out;
        var base = null, a = _revs(M);
        for (var i = a.length - 1; i >= 0 && !base; i--) if (_isObj(a[i].snap) && Array.isArray(a[i].snap.strings)) base = a[i];
        if (!base) return out;
        out.since = base.rev;
        var O = S.normalize(base.snap).M, N = M, DO = S.depths(O, null), DN = S.depths(N, null);
        function item(change, type, x, extra) { var it = Object.assign({ change: change, type: type, id: x.id }, extra || {}); out.items.push(it); out[change].push(x.id); }
        var oS = {}, nS = {};
        _strings(O).forEach(function (s) { oS[s.id] = s; }); _strings(N).forEach(function (s) { nS[s.id] = s; });
        // strings: added, removed, changed (a field other than its rows, or its top or shoe moved)
        Object.keys(nS).forEach(function (id) {
            var s = nS[id], o2 = oS[id], dn = DN.byString[id];
            if (!o2) { item('added', 'string', s, { name: s.name, top_ft: dn.top, bot_ft: dn.bot }); return; }
            if (!_same(_strip(s, ['rows']), _strip(o2, ['rows'])) || Math.abs(DO.byString[id].bot - dn.bot) > EPS) item('changed', 'string', s, { name: s.name, top_ft: dn.top, bot_ft: dn.bot });
        });
        Object.keys(oS).forEach(function (id) { if (!nS[id]) item('removed', 'string', oS[id], { name: oS[id].name, top_ft: DO.byString[id].top, bot_ft: DO.byString[id].bot }); });
        function runs(s, D) {      // free pipe runs: their spec key → depth intervals
            var m = {};
            s.rows.forEach(function (r, k) { if (S.kindInfo(r.kind, s.role).pipe && !r.lens_ft) { var key = JSON.stringify(_strip(r, ['id', 'len_ft', 'count'])); (m[key] = m[key] || []).push([D.byString[s.id].rows[k].top, D.byString[s.id].rows[k].bot]); } });
            return m;
        }
        function covered(list, t, b) { var d = t; (list || []).slice().sort(function (p, q) { return p[0] - q[0]; }).forEach(function (iv) { if (iv[0] <= d + EPS && iv[1] > d) d = iv[1]; }); return d >= b - EPS; }
        // rows: a free pipe run is compared by the depths its pipe covers, so a split or a merge of the same pipe is no change, nor is the
        // length a run gave to an item put in (or took from an item taken out) at those depths; a run whose pipe no longer covers its old
        // depths otherwise (a shorter run) changed; a tool changed when it moved or a field changed. Only tools put in or taken out stand in for
        // pipe at their depths: a run replaced by another size is one run removed and one added (review engine-1)
        Object.keys(nS).forEach(function (sid) {
            var s = nS[sid], o2 = oS[sid], dn = DN.byString[sid], seen = {};
            function rowItem(change, r, t, b) { if (seen[r.id]) return; seen[r.id] = 1; item(change, 'row', r, { sid: sid, name: r.name, top_ft: t, bot_ft: b }); }
            if (!o2) { s.rows.forEach(function (r, k) { rowItem('added', r, dn.rows[k].top, dn.rows[k].bot); }); return; }
            var dO = DO.byString[sid], oRows = {}, nRows = {}, rn = runs(s, DN), ro = runs(o2, DO), addIv = [], delIv = [];
            o2.rows.forEach(function (r, k) { oRows[r.id] = { r: r, top: dO.rows[k].top, bot: dO.rows[k].bot }; });
            s.rows.forEach(function (r, k) { nRows[r.id] = { r: r, top: dn.rows[k].top, bot: dn.rows[k].bot }; if (!oRows[r.id] && !S.kindInfo(r.kind, s.role).pipe) addIv.push([dn.rows[k].top, dn.rows[k].bot]); });
            o2.rows.forEach(function (r, k) { if (!nRows[r.id] && !S.kindInfo(r.kind, o2.role).pipe) delIv.push([dO.rows[k].top, dO.rows[k].bot]); });
            function key(r) { return JSON.stringify(_strip(r, ['id', 'len_ft', 'count'])); }
            s.rows.forEach(function (r) {
                var now = nRows[r.id], pipe = S.kindInfo(r.kind, s.role).pipe && !r.lens_ft;
                if (pipe && covered((ro[key(r)] || []).concat(delIv), now.top, now.bot)) return;
                var old = oRows[r.id];
                if (!old) rowItem('added', r, now.top, now.bot);
                else if (Math.abs(old.top - now.top) > EPS || !_same(_strip(old.r, []), _strip(r, []))) rowItem('changed', r, now.top, now.bot);
            });
            o2.rows.forEach(function (r) {
                var was = oRows[r.id], pipe = S.kindInfo(r.kind, o2.role).pipe && !r.lens_ft, now = nRows[r.id];
                if (pipe && covered((rn[key(r)] || []).concat(addIv), was.top, was.bot)) return;
                if (now) { if (pipe) rowItem('changed', now.r, now.top, now.bot); return; }
                rowItem('removed', r, was.top, was.bot);
            });
        });
        Object.keys(oS).forEach(function (sid) { if (!nS[sid]) oS[sid].rows.forEach(function (r, k) { item('removed', 'row', r, { sid: sid, name: r.name, top_ft: DO.byString[sid].rows[k].top, bot_ft: DO.byString[sid].rows[k].bot }); }); });
        // the well path: one item, id 'survey' (every TVD follows from it)
        if (!_same(O.survey, N.survey || null)) item(!O.survey ? 'added' : (N.survey ? 'changed' : 'removed'), 'survey', { id: 'survey' }, { name: 'Survey', top_ft: null, bot_ft: null });
        [['perfs', 'perf'], ['plugs', 'plug'], ['lines', 'line'], ['forms', 'form']].forEach(function (p) {
            var oL = {}, nL = {};
            (O[p[0]] || []).forEach(function (x) { oL[x.id] = x; }); (N[p[0]] || []).forEach(function (x) { nL[x.id] = x; });
            Object.keys(nL).forEach(function (id) { var x = nL[id], ex = { name: x.name || '', top_ft: _fin(x.top_ft) ? x.top_ft : null, bot_ft: _fin(x.bot_ft) ? x.bot_ft : null };
                if (!oL[id]) item('added', p[1], x, ex); else if (!_same(_strip(x, []), _strip(oL[id], []))) item('changed', p[1], x, ex); });
            Object.keys(oL).forEach(function (id) { var x = oL[id]; if (!nL[id]) item('removed', p[1], x, { name: x.name || '', top_ft: _fin(x.top_ft) ? x.top_ft : null, bot_ft: _fin(x.bot_ft) ? x.bot_ft : null }); });
        });
        out.n = out.added.length + out.changed.length + out.removed.length;
        return out;
    }
    // restore(M, rev): the snapshot of that revision becomes the model; the revisions and assembly records stay; ids are never given twice
    function restore(M, label) {
        if (!_ready()) return _noEngine();
        if (!_isObj(M) || !Array.isArray(M.strings)) return _fail('BAD_KIND', 'There is no schematic to change.');
        var r = _revs(M).filter(function (x) { return String(x.rev).toUpperCase() === String(label || '').toUpperCase(); })[0];
        if (!r) return _fail('NO_ROW', 'There is no revision "' + _text(label, 12) + '".');
        if (!(_isObj(r.snap) && Array.isArray(r.snap.strings))) return _fail('NO_ROW', 'Revision ' + r.rev + ' has no snapshot to go back to (only the last ' + SNAP_KEEP + ' issues keep one).');
        var W = _clone(r.snap);
        W.revs = _clone(M.revs); W.asm = _clone(Array.isArray(M.asm) ? M.asm : []); W.asmNext = M.asmNext;
        W.next = Math.max(_fin(M.next) ? M.next : 1, _fin(W.next) ? W.next : 1);
        return _done(W, [], []);
    }

    // ── Well Performance hand-off (plan D9): two explicit buttons; the page writes and refuses while the well model has integrity ratings ──
    function _wpWell(wp) { return _isObj(wp) ? (_isObj(wp.well) ? wp.well : wp) : null; }
    var CASING_ORDER_KINDS = [['production'], ['surface', 'production'], ['conductor', 'surface', 'production']];
    // importFrom(M, wpModel, o): the strings of the well model ({kind, tubKey, id, od, topMd, botMd}) replace the strings of the schematic —
    // tubing rows that follow on (within 0.5 ft) make one string with a section each (a crossover between two sizes), casing / liner rows one
    // string each (a casing interval that starts below the surface is read as a liner: the well model holds the flow path); the grade comes
    // from the model's integrity ratings; the perforations (well.perfTopMd / perfBotMd) join the list unless an open interval is already
    // there; the depth reference label (RKB / GL / MSL) is taken. Note IMPORTED says what was read.
    function importFrom(M, wp, o) {
        o = o || {};
        if (!_ready()) return _noEngine();
        if (!_isObj(M) || !Array.isArray(M.strings)) return _fail('BAD_KIND', 'There is no schematic to change.');
        var w = _wpWell(wp), rows = (w && Array.isArray(w.strings)) ? w.strings.filter(_isObj) : [], F = _F(o), L = _lib(), Tb = G.WTS_tubulars;
        rows = rows.filter(function (r) { return _fin(r.od) && _fin(r.id) && r.id > 0 && r.od > r.id && _fin(r.topMd) && _fin(r.botMd) && r.botMd > r.topMd; });
        if (!rows.length) return _fail('NO_STRING', 'The well model has no strings to import.');
        var GR = G.WTS_wp_integrity && G.WTS_wp_integrity.GRADES, rt = (_isObj(wp) && _isObj(wp.integrity) && Array.isArray(wp.integrity.ratings)) ? wp.integrity.ratings : [];
        var all = (w.strings || []).filter(_isObj);
        function spec(r) {
            var type = r.kind === 'liner' ? 'liner' : (r.kind === 'tubing' ? 'tubing' : 'casing'), e = (Tb && typeof Tb.find === 'function' && typeof r.tubKey === 'string') ? Tb.find(r.tubKey) : null, wt = null;
            if (e && _fin(e.wt) && Math.abs(e.od - r.od) <= 0.002 && Math.abs(e.id - r.id) <= 0.002) wt = e.wt;
            else if (L && typeof L.pipeSpec === 'function') { var t = L.pipeSpec(r.od, null, type); if (t && _fin(t.wt_ppf) && _fin(t.id_in) && Math.abs(t.id_in - r.id) <= 0.002) wt = t.wt_ppf; }
            var gr = '', i0 = all.indexOf(r), q = rt.filter(function (x) { return _isObj(x) && x.str === i0; })[0];
            if (q && typeof q.grade === 'string' && (!GR || _own(GR, q.grade))) gr = q.grade;
            return { kind: type, od_in: r.od, id_in: r.id, wt_ppf: wt, grade: gr, conn: '', jt_ft: null };
        }
        var W = _clone(M), said = [], made = [], err = null;
        W.strings = [];
        var tubRows = rows.filter(function (r) { return r.kind !== 'casing' && r.kind !== 'liner'; }).sort(function (a, b) { return a.topMd - b.topMd; });
        var casRows = rows.filter(function (r) { return r.kind === 'casing' || r.kind === 'liner'; }).sort(function (a, b) { return a.topMd - b.topMd; });
        // which tubing rows run inside other tubing: the one rule of the well engines (WTS_wp_well.innerTubing, plan sections 19.9 and 17.8 model1-1), and a
        // short piece that lies wholly inside a larger one. They are read last, as a string inside the string around them, and are taken out first, so they do
        // not cut a tapered tubing in two
        var WWl = G.WTS_wp_well, one = WWl && typeof WWl.innerTubing === 'function' ? WWl.innerTubing(tubRows) : null, laps = [];
        function shared(q, r) { return Math.min(q.botMd, r.botMd) - Math.max(q.topMd, r.topMd); }
        function fits(q, r) { return r.od < q.id || q.od < r.id; }
        var insideRows = tubRows.filter(function (r, i) {
            return tubRows.some(function (q) { return q !== r && shared(q, r) > 0.5 && r.od < q.id && (!one || (r.topMd >= q.topMd && r.botMd <= q.botMd)); }) || (!!one && one.indexOf(i) !== -1);
        }), groups = [], inner = [];
        // sections that meet, or overlap by a joint lap, are one tapered string: the lower one starts where the upper one ends, and the lap is said
        function joined(list) { return function (r) {
            var g = list[list.length - 1], l = g ? g[g.length - 1] : null, lap = l ? l.botMd - r.topMd : null;
            if (l && Math.abs(lap) <= 0.5) g.push(r);
            else if (l && one && lap > 0 && r.botMd > l.botMd + 0.5 && (fits(l, r) || lap < 100)) { g.push(r); laps.push(_len(F, lap) + ' at ' + _dep(F, l.botMd)); }
            else list.push([r]);
        }; }
        insideRows.forEach(joined(inner));
        tubRows = tubRows.filter(function (r) { return insideRows.indexOf(r) === -1; });
        tubRows.forEach(joined(groups));
        // the well model lists the flow path: tubing from the surface, then the casing only below the tubing shoe. A casing row (not a liner)
        // that starts where a tubing string ends, with no casing of its size above it, is the production casing from the surface
        var tubBots = groups.map(function (g) { return g[g.length - 1].botMd; });
        var top = casRows.map(function (r) {
            if (r.kind !== 'casing' || r.topMd <= 0.5 || !tubBots.some(function (b) { return Math.abs(b - r.topMd) <= 0.5; })) return r.topMd;
            var above = casRows.some(function (q) { return q !== r && Math.abs(q.od - r.od) <= 0.002 && q.topMd < r.topMd - 0.5; });
            return above ? r.topMd : 0;
        });
        function topOf(r) { return top[casRows.indexOf(r)]; }
        var surf = casRows.filter(function (r) { return topOf(r) <= 0.5 && r.kind === 'casing'; }).sort(function (a, b) { return b.od - a.od; });
        function kindOf(r) {
            if (r.kind === 'liner' || topOf(r) > 0.5) return 'liner';
            var i = surf.indexOf(r), n = surf.length;
            if (n <= 3) return CASING_ORDER_KINDS[n - 1][i];
            return i === 0 ? 'conductor' : (i === n - 1 ? 'production' : (i === 1 ? 'surface' : 'intermediate'));
        }
        function addOne(spec0, rspec) { if (err) return; var r = S.op.addString(W, rspec); if (!r.ok) { err = r; return; } W = r.M; made.push(r.sel[0]); }
        casRows.forEach(function (r) {
            var k = kindOf(r), sp = spec(r), t = topOf(r);
            addOne(sp, { role: 'casing', kind: k, top_ft: t, pipe: sp, bot_ft: r.botMd });
            said.push(_size(F, r.od) + ' ' + (k === 'liner' ? 'liner' : 'casing') + ' ' + _dep(F, t) + ' to ' + _dep(F, r.botMd) +
                (t !== r.topMd ? ' (listed from the tubing shoe at ' + _dep(F, r.topMd) + ': read as casing from the surface)' : (r.kind === 'casing' && r.topMd > 0.5 ? ' (a casing interval below the surface, read as a liner)' : '')));
        });
        function tubSpec(g) { return { role: 'tubing', kind: 'tubing', top_ft: g[0].topMd, pipe: spec(g[0]), sections: g.map(function (r) { var x = spec(r); return { to_ft: r.botMd, od_in: x.od_in, id_in: x.id_in, wt_ppf: x.wt_ppf, grade: x.grade }; }) }; }
        groups.forEach(function (g) {
            addOne(null, tubSpec(g)); g.sid = made[made.length - 1];
            said.push('tubing ' + g.map(function (r) { return _size(F, r.od); }).join(' over ') + ' ' + _dep(F, g[0].topMd) + ' to ' + _dep(F, g[g.length - 1].botMd));
        });
        inner.forEach(function (g) {
            if (err) return;
            var a = g[0].topMd, b = g[g.length - 1].botMd, h = groups.filter(function (q) { return a >= q[0].topMd - 0.5 && a < q[q.length - 1].botMd - 0.5; })[0], sp = Object.assign(tubSpec(g), { name: 'Inner string' });
            var r = h ? S.op.addString(W, Object.assign({}, sp, { in: h.sid, top_ft: Math.max(a, h[0].topMd) })) : null, held = !!(r && r.ok);
            if (!held) r = S.op.addString(W, sp);                             // it cannot be set inside (two at one depth): it stands on its own, and a check asks
            if (!r.ok) { err = r; return; }
            W = r.M; made.push(r.sel[0]);
            said.push('inner string ' + g.map(function (x) { return _size(F, x.od); }).join(' over ') + ' ' + _dep(F, a) + ' to ' + _dep(F, b) + (held ? ', inside the tubing' : ''));
        });
        if (err) return err;
        if (laps.length) said.push((laps.length === 1 ? 'the overlap of two tubing sections was taken out (' : 'the overlaps of the tubing sections were taken out (') + laps.slice(0, 4).join(', ') + ')');
        var pt = w.perfTopMd, pb = w.perfBotMd;
        if (_fin(pt) && _fin(pb) && pb > pt) {
            var clash = (W.perfs || []).some(function (p) { return p.status === 'open' && p.top_ft < pb - EPS && pt < p.bot_ft - EPS; });
            if (!clash) { var rp = S.op.addPerf(W, { top_ft: pt, bot_ft: pb, status: 'open' }); if (rp.ok) { W = rp.M; said.push('perforations ' + _dep(F, pt) + ' to ' + _dep(F, pb)); } }
            else said.push('the perforations ' + _dep(F, pt) + ' to ' + _dep(F, pb) + ' were already in the list');
        }
        if (typeof w.datum === 'string' && ['RKB', 'GL', 'MSL'].indexOf(w.datum) !== -1 && W.ref.datum !== w.datum) { W.ref.datum = w.datum; said.push('the depth reference ' + w.datum); }
        var notes = [{ code: 'IMPORTED', text: _clip('Read from the well model: ' + said.join('; ') + '.'), ids: made.slice() }];
        var gone = (M.lines || []).length;
        var res = _done(W, made, notes);
        if (res.ok && gone) res.notes.push({ code: 'LINE_REMOVED', text: _clip(_plural(gone, 'line was', 'lines were') + ' on the strings that were replaced and went with them.'), ids: [] });
        return res;
    }
    // intervals of one pipe size: tools between two runs of one size belong to them; tools between two sizes (a crossover) belong to the
    // lower one, so an import puts the crossover back where it was (importFrom takes it out of the top of the lower section)
    function _intervals(x) {
        var iv = [], cur = null, pend = null;
        x.rows.forEach(function (y) {
            if (y.info.pipe) {
                var od = _rowOd(y), id = _rowId(y);
                if (cur && cur.od !== null && od !== null && Math.abs(cur.od - od) <= 0.002 && cur.id !== null && id !== null && Math.abs(cur.id - id) <= 0.002) { cur.bot = y.bot; pend = null; return; }
                var top = cur ? (pend !== null ? pend : y.top) : x.top;
                if (cur) cur.bot = top;
                cur = { od: od, id: id, wt: _fin(y.r.wt_ppf) ? y.r.wt_ppf : (x.s.pipe ? x.s.pipe.wt_ppf : null), kind: y.r.kind, top: top, bot: y.bot };
                iv.push(cur); pend = null;
            } else if (cur && pend === null) pend = y.top;
        });
        if (iv.length) iv[iv.length - 1].bot = x.bot;
        return iv;
    }
    // flowRuns(M, o): the one rule for which tubing strings form the flow path (release 6.1; plan docs/V61-PLAN.md 3.4). Depths of the schematic. Only strings
    // that stand on their own count (no `in`); o.flow = the id of a string inside one of them puts its host first, as the hand-off does.
    //   Without a join: the strings that exportTo of 6.0 takes (its order and its overlap test, word for word).
    //   A join: A starts higher than B and ends inside B's depths; over the shared part the widest pipe of one is below the smallest bore of the other; they
    //   share under JOIN_FT, or under half of the shorter one. Long and short strings of a dual well never join. Both are then in the path; the shared length is
    //   cut out of the outer pipe, the inner pipe keeps it. A tool counts as pipe of the run it stands in (_intervals), so tool sizes play no part.
    //   Refused: a pipe size that is not known (NO_STRING; also where only the size could say whether two strings join), no tubing at all (NO_STRING; a well of
    //   casing only has no runs), a path that starts below HEAD_ZONE_FT while a string that is left out starts above it (NO_HEAD). A gap is no refusal: it shows
    //   in the runs
    var JOIN_FT = 100;
    function flowRuns(M, o) {
        o = o || {};
        if (!_ready() || !_isObj(M) || !Array.isArray(M.strings)) return _noRun('NO_STRING', 'There is no schematic to read.');
        var P = _prep(M, null, o), F = P.F, flow = o.flow === undefined || o.flow === null || o.flow === '' || o.flow === 'host' ? null : o.flow;
        var fx = flow ? P.tub.filter(function (x) { return x.s.id === flow && x.host && !x.s.inject; })[0] : null;
        if (flow && !fx) return _noRun('NO_STRING', 'There is no string "' + _text(flow, 20) + '" inside another one that the well can flow up.');
        var W = _flowPath(P, fx), path = W.path.filter(function (x) { return x.rows.length; });
        if (W.ask) return W.ask;
        if (!path.length) return _noRun('NO_STRING', 'There is no tubing string for the well to flow up.');
        var bad = null, runs = [];
        path.forEach(function (x) {
            var iv = _intervals(x), miss = iv.filter(function (g) { return !(_fin(g.od) && _fin(g.id) && g.id > 0 && g.od > g.id); });
            if (!bad && (!iv.length || miss.length)) bad = _noRun('NO_STRING', _text(x.s.name, 40) + ' has ' + (iv.length ? _noSize(miss) : 'no pipe') + (miss.length && miss.length < iv.length ? ' from ' + _dep(F, miss[0].top) + ' to ' + _dep(F, miss[0].bot) : '') + ': enter it first.');
            _cutIv(x, iv, W.joins).forEach(function (g) { runs.push({ sid: x.s.id, name: x.s.name, from: g.top, to: g.bot, id_in: g.id, od_in: g.od }); });
        });
        if (bad) return bad;
        var nh = _noHead(P, W);
        if (nh) return nh;
        runs.sort(function (p, q) { return p.from - q.from; });
        return { ok: true, runs: runs, joins: W.joins.map(function (j) { return { upper: j.up.s.id, lower: j.lo.s.id, inner: j.inner.s.id, from: j.from, to: j.to }; }), beside: W.left.map(function (x) { return x.s.id; }) };
    }
    function _noRun(code, text) { return { ok: false, code: code, text: _clip(text) }; }
    // the strings of the flow path (flowRuns and exportTo): {path, left, joins:[{up, lo, inner, from, to}] by depth, ask: a refusal | null}. fx = the string inside the
    // tubing that the well flows up: its host comes first
    function _flowPath(P, fx) {
        var F = P.F, path = [], left = [], ask = null, joins = [];
        function no(code, text) { return _noRun(code, text); }
        function n(x) { return _text(x.s.name, 40); }
        // the part two strings share, when they stand end to end by their depths: {up, lo, from, to}, else null
        function meet(p, q) {
            var a = p.top < q.top ? p : q, b = a === p ? q : p, from = b.top, to = a.bot, L = to - from;
            if ([a, b].some(function (x) { return x.s.kind === 'long' || x.s.kind === 'short' || !x.rows.length; })) return null;
            if (!(a.top < b.top - EPS && L > EPS && to < b.bot - EPS)) return null;
            return L < JOIN_FT - EPS || L < Math.min(a.bot - a.top, b.bot - b.top) / 2 - EPS ? { up: a, lo: b, from: from, to: to } : null;
        }
        function join(p, q) {      // → meet() with inner = the string of the smaller pipe, or null
            var m = meet(p, q); if (!m) return null;
            var s = [m.up, m.lo].map(function (x) {
                var g = _intervals(x).filter(function (v) { return v.top < m.to - EPS && v.bot > m.from + EPS; }), ok = g.length && g.every(function (v) { return _fin(v.od) && _fin(v.id); });
                if (!ok) { if (!ask) ask = no('NO_STRING', n(x) + ' has ' + (g.length ? _noSize(g) : 'no pipe') + ' where ' + n(m.up) + ' ends in ' + n(m.lo) + ', ' + _dep(F, m.from) + ' to ' + _dep(F, m.to) + ': enter it first, or the flow path is not known.'); return null; }
                return { od: Math.max.apply(null, g.map(function (v) { return v.od; })), id: Math.min.apply(null, g.map(function (v) { return v.id; })) };
            });
            if (!s[0] || !s[1]) return null;
            m.inner = s[0].od < s[1].id ? m.up : (s[1].od < s[0].id ? m.lo : null);
            return m.inner ? m : null;
        }
        var tub = P.tub.filter(function (x) { return !x.host; }).sort(function (p, q) {
            return (fx ? (q === fx.host) - (p === fx.host) : 0) || ((p.s.kind === 'work') - (q.s.kind === 'work')) || (q.bot - p.bot);
        });
        tub.forEach(function (x) {
            var js = [], over = path.some(function (y) { if (!(x.top < y.bot - EPS && y.top < x.bot - EPS)) return false; var j = join(x, y); if (j) js.push(j); return !j; });
            if (over && x.rows.length) left.push(x); else if (!over) { path.push(x); joins = joins.concat(js); }
        });
        return { path: path, left: left, joins: joins.sort(function (p, q) { return p.from - q.from; }), ask: ask };
    }
    // the intervals of a string of the path without what a join takes from it: the outer pipe gives up the shared length, the inner pipe keeps it
    function _cutIv(x, iv, joins) {
        var js = joins.filter(function (j) { return (x === j.up || x === j.lo) && x !== j.inner; });
        return !js.length ? iv : iv.reduce(function (out, g) {
            var parts = [[g.top, g.bot]];
            js.forEach(function (j) { parts = parts.reduce(function (a, p) { return a.concat([[p[0], Math.min(p[1], j.from)], [Math.max(p[0], j.to), p[1]]].filter(function (q) { return q[1] > q[0] + EPS; })); }, []); });
            return out.concat(parts.map(function (p) { return Object.assign({}, g, { top: p[0], bot: p[1] }); }));
        }, []);
    }
    // a path that starts below the wellhead while a string that is left out starts there: a refusal, else null
    function _noHead(P, W) {
        var F = P.F, first = W.path.filter(function (x) { return x.rows.length; }).sort(function (p, q) { return p.top - q.top; })[0], up = W.left.filter(function (x) { return x.top <= HEAD_ZONE_FT; })[0];
        // the pipe is compared, not the tools (docs/V61-PLAN.md 3.4): where a tool stands in the shared part, the way out that is true for it is said too
        var tools = first && up && [first, up].some(function (x) { return x.rows.some(function (y) { return !y.info.pipe && y.top < up.bot - EPS && y.bot > first.top + EPS; }); });
        return first && up && first.top > HEAD_ZONE_FT ? _noRun('NO_HEAD', 'The flow path starts at ' + _dep(F, first.top) + ' with ' + _text(first.s.name, 40) + ', and ' + _text(up.s.name, 40) + ', which starts at ' + _dep(F, up.top) + ', does not lead into it. Correct the depths or ' + (tools ? 'sizes there. Tools are not compared: if they fit, end the upper one at ' + _dep(F, first.top) : 'the sizes where the two meet') + '.') : null;
    }
    // what an injection string takes from the flow, over the whole flow path it stands in (its host, and a lower completion it runs on into), for the interval where it takes most: the share of the area d²/D², and the friction with the string
    // over the friction without it = (1/(1 − d²/D²))² · D/(D − d), from the mean velocity and the hydraulic diameter D − d at a constant friction factor (an assumption)
    function _injectPart(F, x, W) {
        var h = x.host, xs = _sizes(x), best = null, miss = false, several = {};
        W.path.reduce(function (a, y) { return a.concat(_cutIv(y, _sizes(y), W.joins)); }, []).forEach(function (g) {
            xs.forEach(function (k) {
                if (!(Math.min(g.bot, k.bot) - Math.max(g.top, k.top) > EPS)) return;
                if (!_fin(g.id) || !_fin(k.od) || !(k.od < g.id)) { miss = true; return; }
                var r = k.od * k.od / (g.id * g.id), f = Math.pow(1 / (1 - r), 2) * g.id / (g.id - k.od);
                several[g.id + '|' + k.od] = 1; if (!best || f > best.f) best = { r: r, f: f };
            });
        });
        if (miss || !best) return 'What it takes from the flow area is not worked out: ' + (miss ? 'a size is missing or does not fit.' : 'it stands in no pipe of ' + _text(h.s.name, 40) + '.');
        var up = Object.keys(several).length > 1 ? 'up to ' : '';
        return 'It takes ' + up + F.fmt(best.r * 100, 1, 1) + ' % of the flow area; the friction there is ' + (up || 'about ') + F.fmt(best.f, 2, 2) + ' times higher than shown (estimate).';
    }
    // exportTo(M, o): the strings as the well model takes them (≤ 10 rows of {kind, tubKey, id, od, wall, rough, topMd, botMd}): each string
    // in intervals of one pipe size (a tool between two runs of one size belongs to them), inner strings first, then the casing from the
    // inside out; rows over the limit leave the outermost casing out, and said says so. The rows pass the well model's own cleaner when it is
    // loaded (its warnings are said too). The page writes them (WTS_wp_model.write({strings})) and refuses while that model holds integrity
    // ratings (plan D9); o.wp = the well model as read: then this answers LOCKED itself.
    function exportTo(M, o) {
        o = o || {};
        if (!_ready()) return _noEngine();
        if (!_isObj(M) || !Array.isArray(M.strings)) return _fail('BAD_KIND', 'There is no schematic to send.');
        if (_isObj(o.wp) && _isObj(o.wp.integrity) && Array.isArray(o.wp.integrity.ratings) && o.wp.integrity.ratings.length)
            return _fail('LOCKED', 'The well model holds integrity ratings that refer to its string rows: the strings are not replaced. Clear the ratings on the Casing & Integrity page first.');
        var P = _prep(M, null, o), F = P.F, L = _lib(), out = [], said = [];
        function wpKind(x, iv) { return x.s.role === 'tubing' ? 'tubing' : ((iv.kind === 'liner' || x.s.kind === 'liner' || x.s.kind === 'slotted') ? 'liner' : 'casing'); }
        // the well model holds one flow path: of inner strings side by side the deepest is sent, the others are named. A work string comes after all others,
        // and a string inside another one (plan section 19.9) is no candidate: it is sent with its host, or left out, below
        var flow = o.flow === undefined || o.flow === null || o.flow === '' ? null : o.flow, fx = flow && flow !== 'host' ? P.tub.filter(function (x) { return x.s.id === flow && x.host; })[0] : null, sent = [], ask = null;
        if (flow && flow !== 'host' && !fx) return _fail('NO_STRING', 'There is no string "' + _text(flow, 20) + '" inside another one: say the string the well flows up, or the host.');
        if (fx && fx.s.inject) return _fail('NO_STRING', _text(fx.s.name, 40) + ' is an injection string: the well does not flow up it. Say the string the well flows up, or the host.');
        // which strings: the one rule of flowRuns (docs/V61-PLAN.md 3.4). Strings that stand end to end are one path, with the shared length cut out of the outer pipe
        var W = _flowPath(P, fx), path = W.path;
        if (W.ask) return _fail(W.ask.code, W.ask.text);
        W.left.forEach(function (x) { said.push('The well model holds one flow path: ' + _text(x.s.name, 40) + ' is left out, it runs beside ' + _text(path[0].s.name, 40) + '.'); });
        // the tubing the well flows up has to be there with its bore: left out, the well model would flow up the casing, and lose the tubing it has (model3-3)
        var bare = path.filter(function (x) { return x.rows.length && _sizes(x).some(function (g) { return g.id === null || g.od === null; }); })[0];
        if (bare) return _fail('NO_STRING', _text(bare.s.name, 40) + ' has ' + _noSize(_sizes(bare)) + ' for ' + (_sizes(bare).every(function (g) { return g.id === null || g.od === null; }) ? 'its pipe' : 'a part of its pipe') + ': enter it first, or the well model would lose its tubing.');
        if (W.joins.length) { var rr = flowRuns(M, o); if (!rr.ok) return _fail(rr.code, rr.text); }
        // a row of the well model holds one pipe: with annulus flow the space around the outer pipe of the shared length would be too wide (review of 6.1, N1)
        if (W.joins.length && _isObj(_wpWell(o.wp)) && _wpWell(o.wp).path === 'annulus') return _fail('NO_STRING', 'The well model is set to annulus flow, and ' + _text(W.joins[0].inner.s.name, 40) + ' stands inside ' + _text((W.joins[0].inner === W.joins[0].up ? W.joins[0].lo : W.joins[0].up).s.name, 40) + ': the well model would take that annulus too wide. Set it to tubing flow first, or enter the strings there by hand.');
        var nh = _noHead(P, W);
        if (nh) return _fail(nh.code, nh.text);
        W.joins.forEach(function (j) {
            var L = _len(F, j.to - j.from);
            said.push(_text(j.inner.s.name, 40) + ' stands ' + L + ' inside ' + _text((j.inner === j.up ? j.lo : j.up).s.name, 40) + ': sent as one flow path; the shared ' + L + ' are sent with the smaller bore. The well model draws the annulus there around the smaller pipe: a pressure loss in that annulus reads too low.');
        });
        // whole rows, the host first: the well model takes the smallest bore at each depth, and its annulus stays the one outside the tubing
        P.tub.forEach(function (x) {
            if (!x.host || !x.rows.length || ask) return;
            var n = _text(x.s.name, 40), h = x.host, hn = _text(h.s.name, 40), how = _inner(P, x).hang.how, hung = x.top > h.top + EPS;
            if (path.indexOf(h) === -1) { said.push(n + ' is left out: it is inside ' + hn + ', which is not sent.'); return; }
            // annulus flow: the well model takes the space outside the tubing, so a string inside it changes nothing there; it is sent beside its host, marked (model2-3)
            if (_isObj(_wpWell(o.wp)) && _wpWell(o.wp).path === 'annulus') {
                var no = x.s.inject ? ' is an injection string and is left out' : x.s.kind === 'work' ? ' is a job string and is left out' : (_sizes(x).some(function (g) { return g.od === null || g.id === null; }) ? ' has ' + _noSize(_sizes(x)) + ' for all of it and is left out' : '');
                if (!no) sent.push(x);
                said.push('The well model is set to annulus flow, between the casing and ' + hn + ': ' + n + (no || ' is not in its flow path') + '.');
                return;
            }
            // an injection string is never the way of the flow: what it takes from the flow area is said in numbers
            if (x.s.inject) { said.push(n + ' is left out: the flow is up ' + hn + '. ' + _injectPart(F, x, W)); return; }
            if (flow === 'host' || (fx && fx !== x)) { said.push(n + ' is left out: the flow is up ' + (fx && fx.host === h ? _text(fx.s.name, 40) : hn) + '.'); return; }
            if (!fx && x.s.kind === 'work') { said.push(n + ' is a job string and is left out: the flow is up ' + hn + '. With it in place the flow area is smaller.'); return; }
            var choice = [{ flow: x.s.id, text: 'Up ' + n }, { flow: 'host', text: 'Up ' + hn + ', as if ' + n + ' were not there' }];
            if (!fx && how !== 'sealed') { ask = _fail('ASK_FLOW', 'Which way does the well flow: up ' + n + ', or up ' + hn + ' as if ' + n + ' were not there? Flow up the space between them cannot be sent.', { choices: choice }); return; }
            if (_sizes(x).some(function (g) { return g.od === null || g.id === null; })) { ask = _fail('NO_STRING', n + ' ' + _dep(F, x.top) + ' to ' + _dep(F, x.bot) + ' has ' + _noSize(_sizes(x)) + ': enter it, or send the flow up ' + hn + '.', { choices: [choice[1]] }); return; }
            sent.push(x);
            said.push('The flow is up ' + n + ': ' + (x.bot < h.bot - EPS ? hn + ' to ' + _dep(F, x.bot) + ', ' : '') + n + ' from ' + _dep(F, x.bot) + ' to ' + _dep(F, x.top) + (hung ? ', ' + hn + ' above it' : '') + '.' +
                (how !== 'sealed' ? ' The space between the strings is taken as shut in at surface.' : ''));
        });
        if (ask) return ask;
        var order = P.tub.filter(function (x) { return path.indexOf(x) !== -1 || sent.indexOf(x) !== -1; });
        if (W.joins.length) order.sort(function (p, q) { return p.top - q.top; });
        order = order.concat(P.cas.slice().reverse());
        order.forEach(function (x) {
            _cutIv(x, _intervals(x), path.indexOf(x) !== -1 ? W.joins : []).forEach(function (iv) {
                if (!(_fin(iv.od) && _fin(iv.id) && iv.od > iv.id && iv.bot > iv.top + EPS)) { said.push(_text(x.s.name, 40) + ' ' + _dep(F, iv.top) + ' to ' + _dep(F, iv.bot) + ' has ' + _noSize([iv]) + ' and is left out.'); return; }
                var t = (L && typeof L.pipeSpec === 'function') ? L.pipeSpec(iv.od, iv.wt, _tubType(wpKind(x, iv))) : null;
                out.push({ kind: wpKind(x, iv), tubKey: (t && t.key && _fin(t.id_in) && Math.abs(t.id_in - iv.id) <= 0.002) ? t.key : null, id: iv.id, od: iv.od, wall: (iv.od - iv.id) / 2, rough: null, topMd: iv.top, botMd: iv.bot, _sid: x.s.id });
                // the mark of a string inside the tubing (WTS_wp_well.innerTubing): it runs on below its host, or is short, and is an inner string all the same (model2-2)
                if (sent.indexOf(x) !== -1) out[out.length - 1].inner = true;
            });
        });
        var inner = out.filter(function (r) { return r.kind === 'tubing'; }).length;
        if (inner > 10) return _fail('TOO_BIG', 'The inner strings alone make ' + inner + ' intervals of one size; the well model takes up to 10.');
        // a string that hangs in the wellhead starts at the depth 0 of the well model, whatever its top is from the reference: there a string that begins deeper reads as a
        // liner, with bare casing above it (model3-1). The strings of the wellhead: the tubing of the flow path and every casing that is no liner, with a top within
        // HEAD_ZONE_FT; a string inside the tubing when it hangs from the top of its host
        var hung = {}, moved = [];
        order.forEach(function (x) {
            var surf = x.host ? hung[x.host.s.id] && x.top <= x.host.top + 1.5 : x.top <= HEAD_ZONE_FT && x.s.kind !== 'liner' && x.s.kind !== 'slotted' && (x.s.role === 'casing' || path.indexOf(x) !== -1);
            if (!surf) return;
            hung[x.s.id] = 1;
            if (!(x.top > EPS)) return;
            var r = out.filter(function (q) { return q._sid === x.s.id && Math.abs(q.topMd - x.top) <= 1.5; })[0];
            if (r) { r.topMd = 0; moved.push(x); }
        });
        if (moved.length) said.push(moved.length === Object.keys(hung).length && moved.every(function (x) { return Math.abs(x.top - moved[0].top) <= 1.5; }) ? 'The strings hang in the wellhead at ' + _dep(F, moved[0].top) + ': the well model starts at its depth 0, so they are sent from there.'
            : moved.map(function (x) { return _text(x.s.name, 30) + ' starts at ' + _dep(F, x.top); }).join(', ') + ': the well model starts at its depth 0, where the strings hang in the wellhead, so ' + (moved.length === 1 ? 'it is' : 'they are') + ' sent from there.');
        if (out.length > 10) {
            var left = out.slice(10), names = {};
            left.forEach(function (r) { var s = _S(M, r._sid); if (s) names[s.name] = 1; });
            said.push('The well model takes up to 10 rows: ' + Object.keys(names).join(', ') + ' (outermost casing) ' + (Object.keys(names).length === 1 ? 'is' : 'are') + ' left out.');
            out = out.slice(0, 10);
        }
        out.forEach(function (r) { delete r._sid; });
        // the roughness entered in the well model belongs to its pipe: the row there of the same kind and size keeps it, and what cannot be carried over is said (model2-1)
        var wOld = _isObj(_wpWell(o.wp)) && Array.isArray(_wpWell(o.wp).strings) ? _wpWell(o.wp).strings.filter(function (q) { return _isObj(q) && _fin(q.rough) && q.rough > 0; }) : [], took = [];
        out.forEach(function (r) {
            var c = wOld.filter(function (q) { return (q.kind === 'tubing') === (r.kind === 'tubing') && Math.abs(q.od - r.od) <= 0.002 && Math.abs(q.id - r.id) <= 0.002; }).sort(function (p, q) { return (p.kind !== r.kind) - (q.kind !== r.kind) || Math.abs(p.topMd - r.topMd) + Math.abs(p.botMd - r.botMd) - Math.abs(q.topMd - r.topMd) - Math.abs(q.botMd - r.botMd); })[0];
            if (c) { r.rough = c.rough; if (took.indexOf(c) === -1) took.push(c); }
        });
        wOld.filter(function (q) { return took.indexOf(q) === -1; }).slice(0, 4).forEach(function (q) {
            // two rows of one size that are sent as one pipe: nothing is lost when both have the same roughness, else the part that loses its value is named (differential-1)
            var one = out.filter(function (r) { return (q.kind === 'tubing') === (r.kind === 'tubing') && Math.abs(q.od - r.od) <= 0.002 && Math.abs(q.id - r.id) <= 0.002; }).sort(function (a, b) { return Math.abs(a.topMd - q.topMd) - Math.abs(b.topMd - q.topMd); })[0];
            if (one && Math.abs(one.rough - q.rough) <= 1e-9) return;
            if (one) { said.push('The ' + _size(F, q.od) + ' ' + _text(q.kind, 10) + ' is sent as one pipe, with one roughness: ' + _qty(F, one.rough, 'lengthSmall', 'in', 4) + ' is kept, and the ' + _qty(F, q.rough, 'lengthSmall', 'in', 4) + ' entered there for ' + _dep(F, q.topMd) + ' to ' + _dep(F, q.botMd) + ' is not.'); return; }
            said.push('The roughness entered in the Well Performance model for ' + _size(F, q.od) + ' ' + _text(q.kind, 10) + ' (' + _qty(F, q.rough, 'lengthSmall', 'in', 4) + ') is not kept, because no pipe of that size is sent: enter it again there.'); });
        var Mm = G.WTS_wp_model;
        if (Mm && typeof Mm.validate === 'function') {
            var v = Mm.validate({ strings: out });
            if (v && _isObj(v.rec) && Array.isArray(v.rec.strings)) out = v.rec.strings;
            (v && Array.isArray(v.warnings) ? v.warnings : []).forEach(function (x) { said.push(_clip('Well model: ' + (x.msg || x.text || x.code))); });
        }
        // the perforations are not sent: the ones of the well model are named when they are not those that are drawn open (6.1)
        var pw = _wpWell(o.wp), po = (Array.isArray(M.perfs) ? M.perfs : []).filter(function (p) { return p && p.status === 'open' && _fin(p.top_ft) && _fin(p.bot_ft); });
        if (pw && po.length) {
            var pt = Math.min.apply(null, po.map(function (p) { return p.top_ft; })), pb = Math.max.apply(null, po.map(function (p) { return p.bot_ft; }));
            if ((_fin(pw.perfTopMd) && Math.abs(pw.perfTopMd - pt) > 1) || (_fin(pw.perfBotMd) && Math.abs(pw.perfBotMd - pb) > 1))
                said.push('Perforations are not sent: open ones are drawn from ' + _dep(F, pt) + ' to ' + _dep(F, pb) + ', the Well Performance model has ' + (_fin(pw.perfTopMd) ? _dep(F, pw.perfTopMd) : 'no top') + ' to ' + (_fin(pw.perfBotMd) ? _dep(F, pw.perfBotMd) : 'no bottom') + '. Set them on Well Performance step \u2462.');
        }
        if (!out.length) return _fail('NO_STRING', 'There is no string with an OD and an ID to send.');
        return { ok: true, patch: { strings: out }, said: said.map(_clip) };
    }

    // ── space-out (plan section 14, L1): the pup combination that lands the string bottom on a depth ─────────────────────────────────
    // pups = [length_ft …] (each pup once; repeat a length for two of it) or [{len_ft, n}]. The combination with the largest sum that is not
    // longer than what is missing (fewest pups on a tie) goes in below the items at the top of the string (a hanger), or at o.at; the rows
    // below move down with the bottom (PUSHED). The remainder it cannot make up is said in a SNAPPED note (achieved − asked bottom).
    function _pupSet(pups) {
        var out = [];
        (Array.isArray(pups) ? pups : []).forEach(function (p) {
            if (_fin(p) && p > 0) out.push(p);
            else if (_isObj(p) && _fin(p.len_ft) && p.len_ft > 0) { var n = (_fin(p.n) && p.n >= 1) ? Math.floor(p.n) : 1; for (var k = 0; k < n && out.length <= MAX_PUPS; k++) out.push(p.len_ft); }
        });
        return out;
    }
    // {sum, picks:[lengths, longest first]} — the largest sum ≤ need, the fewest pups on a tie; exact over every subset, found by meeting
    // in the middle (the subset sums of each half, ≤ 2^12 each; the second half sorted and searched), so 24 pups stay well under 1 ms
    function _halfSums(a) {
        var s = [0], n = [0], m = [0], i, j, k;
        for (i = 0; i < a.length; i++) for (k = s.length, j = 0; j < k; j++) { s.push(s[j] + a[i]); n.push(n[j] + 1); m.push(m[j] | (1 << i)); }
        return { s: s, n: n, m: m };
    }
    function _bestPups(set, need) {
        var h = Math.floor(set.length / 2), A = set.slice(0, h), B = set.slice(h), SA = _halfSums(A), SB = _halfSums(B), TOL = 1e-9;
        var idx = SB.s.map(function (v, i) { return i; }).sort(function (p, q) { return (SB.s[p] - SB.s[q]) || (SB.n[p] - SB.n[q]); }), gs = [], gn = [], gm = [];
        idx.forEach(function (i) {
            var L = gs.length - 1;
            if (L >= 0 && SB.s[i] - gs[L] <= TOL) { if (SB.n[i] < gn[L]) { gn[L] = SB.n[i]; gm[L] = SB.m[i]; } return; }
            gs.push(SB.s[i]); gn.push(SB.n[i]); gm.push(SB.m[i]);
        });
        var best = null, a, lo, hi, mid, g;
        for (a = 0; a < SA.s.length; a++) {
            var room = need - SA.s[a];
            if (room < -TOL) continue;
            for (lo = 0, hi = gs.length - 1, g = -1; lo <= hi;) { mid = (lo + hi) >> 1; if (gs[mid] <= room + TOL) { g = mid; lo = mid + 1; } else hi = mid - 1; }
            if (g < 0) continue;
            var tot = SA.s[a] + gs[g], cnt = SA.n[a] + gn[g];
            if (!best || tot > best.sum + TOL || (Math.abs(tot - best.sum) <= TOL && cnt < best.n)) best = { sum: tot, n: cnt, a: SA.m[a], b: gm[g] };
        }
        var picks = [];
        A.forEach(function (L, i) { if (best.a & (1 << i)) picks.push(L); });
        B.forEach(function (L, i) { if (best.b & (1 << i)) picks.push(L); });
        picks.sort(function (x, y) { return y - x; });
        return { sum: best.sum, picks: picks };
    }
    function spaceOut(M, sid, md, pups, o) {
        o = o || {};
        if (!_ready()) return _noEngine();
        var s = _S(M, sid);
        if (!s) return _fail('NO_STRING', 'There is no string "' + _text(sid, 20) + '".');
        if (!(_fin(md) && md >= 0)) return _fail('BAD_DEPTH', 'The depth must be a number of 0 or more.');
        var F = _F(o), D = S.depths(M, null).byString[sid], need = md - D.bot;
        if (need < -EPS) return _fail('BAD_DEPTH', s.name + ' already ends at ' + _dep(F, D.bot) + ', below ' + _dep(F, md) + ': lay down a joint first, then space out.');
        var set = _pupSet(pups);
        if (set.length > MAX_PUPS) return _fail('TOO_BIG', 'Space-out works with up to ' + MAX_PUPS + ' pup joints.');
        if (Math.abs(need) <= EPS) return { ok: true, M: S.normalize(M).M, sel: [], notes: [] };
        if (!set.length) return _fail('BAD_LEN', 'Give the pup joints on hand (their lengths).');
        var best = _bestPups(set, need), rest = need - best.sum, pupKind = (function () { var L = _lib(), E = L && L.ENTRIES; if (_isObj(E)) { if (_isObj(E.pup)) return 'pup'; var k = Object.keys(E).filter(function (x) { return E[x] && E[x].sym === 'pup'; })[0]; if (k) return k; } return 'pup'; })();
        if (!best.picks.length) {
            var W0 = S.normalize(M).M;
            return { ok: true, M: W0, sel: [], notes: [{ code: 'SNAPPED', text: _clip('No pup joint on hand is short enough: ' + s.name + ' still ends at ' + _dep(F, D.bot) + ', ' + _len(F, rest) + ' above ' + _dep(F, md) + '.'), ids: [], by_ft: -rest }] };
        }
        var at = _fin(o.at) ? o.at : 0, P0 = s.pipe || {};
        if (!_fin(o.at)) while (at < s.rows.length && S.kindInfo(s.rows[at].kind, s.role).topItem) at++;
        var items = best.picks.map(function (L) { var r = { kind: pupKind, len_ft: L }; ['od_in', 'id_in', 'wt_ppf'].forEach(function (k) { if (_fin(P0[k])) r[k] = P0[k]; }); ['grade', 'conn'].forEach(function (k) { if (P0[k]) r[k] = P0[k]; }); return r; });
        var r = S.op.insertAssembly(M, sid, at, items, _text(o.tag, 40) || 'Space-out', { mode: 'push', fmt: o.fmt });
        if (!r.ok) return r;
        r.notes.unshift({ code: 'EXTENDED', text: _clip(s.name + ' was spaced out with ' + _plural(best.picks.length, 'pup joint', 'pup joints') + ' (' + best.picks.map(function (L) { return _len(F, L); }).join(', ') + '), ' + _len(F, best.sum) + ' in all.'), ids: r.sel.slice(), by_ft: best.sum });
        if (rest > EPS) r.notes.push({ code: 'SNAPPED', text: _clip('Asked ' + _dep(F, md) + ': the bottom lands at ' + _dep(F, md - rest) + '; ' + _len(F, rest) + ' cannot be made up with these pups.'), ids: r.sel.slice(), by_ft: -rest });
        return r;
    }
    // setSurface(M, surface | null): the equipment drawn above the datum (plan v2 model key `surface`; section 17.1 "no setter yet")
    function setSurface(M, sf) {
        if (!_ready()) return _noEngine();
        if (!_isObj(M) || !Array.isArray(M.strings)) return _fail('BAD_KIND', 'There is no schematic to change.');
        var W = _clone(M);
        if (sf === null || sf === undefined) { W.surface = null; return _done(W, [], []); }
        if (!_isObj(sf)) return _fail('BAD_KIND', 'The surface equipment must be a description.');
        var kinds = ['tree', 'flowhead', 'bop', 'subsea'], cur = _isObj(W.surface) ? W.surface : { kind: 'tree', size: '', rating_psi: null, note: '' }, x = Object.assign({}, cur, sf);
        if (kinds.indexOf(x.kind) === -1) return _fail('BAD_KIND', 'Surface equipment is one of: ' + kinds.join(', ') + '.');
        if (x.rating_psi != null && x.rating_psi !== '' && !(_fin(x.rating_psi) && x.rating_psi > 0)) return _fail('BAD_LEN', 'The rating must be a number above 0.');
        W.surface = { kind: x.kind, size: _text(x.size, 24), rating_psi: _fin(x.rating_psi) && x.rating_psi > 0 ? x.rating_psi : null, note: _text(x.note, 300) };
        return _done(W, [], []);
    }

    // ── namespace (merged) ─────────────────────────────────────────────────────────────────────────────────────────────────────────
    S.FIT_TIGHT_IN = FIT_TIGHT_IN; S.STEEL_PPG = STEEL_PPG; S.CHECK_CODES = CHECK_CODES.slice(); S.CHECK_SEV = CHECK_SEV; S.VERDICTS = VERDICTS.slice(); S.VERDICT_WORDS = VERDICT_WORDS;
    S.checks = checks; S.applyFix = applyFix; S.ignoreCheck = ignoreCheck; S.stats = stats; S.leftOut = leftOut; S.openHoleTop = openHoleTop; S.openHoleShown = openHoleShown; S.totals = totals; S.fitAt = fitAt; S.innerOf = innerOf;
    S.injection = injection; S.flowRuns = flowRuns; S.sizeText = sizeText; S.nogoText = nogoText; S.hungText = hungText;
    S.linePath = linePath; S.protectors = protectors; S.ctxFromSurvey = ctxFromSurvey; S.ctxOf = ctxOf;
    var rev = S.rev = S.rev || {};
    rev.next = next; rev.issue = issue; rev.diff = diff; rev.restore = restore; rev.journal = journal; rev.STATUS = REV_STATUS.slice(); rev.SNAP_KEEP = SNAP_KEEP;
    var wpx = S.wp = S.wp || {};
    wpx.importFrom = importFrom; wpx.exportTo = exportTo;
    var op = S.op = S.op || {};
    op.spaceOut = spaceOut; op.setSurface = setSurface;
    // the methods register (plan D8): five rows, status 'assumption', never a default over an existing method
    G.WTS_methods = G.WTS_methods || { queue: [] };
    var reg = G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); };
    [{ key: 'schem.buoyed_weight', title: 'Well schematic: buoyed weight with steel at 65.5 ppg', source: 'buoyancy factor 1 − fluid density / 65.5 ppg (steel); weights from the entered lb/ft only' },
     { key: 'schem.fit_verdict', title: 'Well schematic: fit verdict thresholds (0.125 in below the drift = passes)', source: 'pipe body OD against the drift of the pipe table (else the ID); coupling ODs not checked' },
     { key: 'schem.protector_rule', title: 'Well schematic: line protector count rule', source: 'one cross-coupling protector per coupling and side, sized by the channels passing it; one mid-joint clamp per joint and side' },
     { key: 'schem.inner_volumes', title: 'Well schematic: volumes and flow areas with a string inside the tubing', source: 'capacity by the nominal pipe sizes over each depth interval; a tool counts as pipe of its string; coupling ODs not in the pipe table', test: 'schem-inner-checks.test.js' },
     { key: 'schem.inner_inject', title: 'Well schematic: what an injection string inside the tubing takes from the flow', source: 'area share d\u00b2/D\u00b2; friction factor constant, mean velocity in the annular area, hydraulic diameter D \u2212 d: (1/(1 \u2212 d\u00b2/D\u00b2))\u00b2 \u00b7 D/(D \u2212 d)', test: 'schem-inject.test.js' }
    ].forEach(function (e) { reg({ key: e.key, module: 'schematic', title: e.title, status: 'assumption', kind: 'assumption', source: e.source, test: e.test || 'schem-l1-checks.test.js', usedBy: ['schematic'], isDefault: false, note: 'screening — not a design check' }); });
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var S = G.WTS_schem, fails = [];
    function eq(a, b, what) { if (a !== b) fails.push(what + ': ' + a + ' vs ' + b); }
    var R = S.rev;
    eq(R.next({ revs: [] }), 'A', 'first revision');
    eq(R.next({ revs: [{ rev: 'Z' }] }), 'AA', 'after Z');
    eq(R.next({ revs: [{ rev: 'C02' }] }), 'C03', 'a numbered label keeps its padding');
    eq(S.VERDICTS.length, 6, 'six verdicts');
    eq(S.CHECK_CODES.length, 40, 'the 40 checks');
    if (fails.length && typeof console !== 'undefined') console.error('[schem-checks self-test] FAILED:\n  ' + fails.join('\n  '));
})();
