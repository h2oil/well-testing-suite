// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 data module — Well Schematic Builder: a casing programme pasted as a table, one string per line (release 6.2, lane L3)
// docs/V62-PLAN.md sections 3.3 and 8; rule R-CLOSED of docs/WELL-SCHEMATIC-PLAN.md 17.9. Frozen contract: tests/_v62-shapes.js, PROG.
//
// PURPOSE
//   A casing programme names strings, a tally names the rows of one string, so WTS_schem_cmd.readTable refuses a programme. The dialogs ask is() first and read
//   such a table here. Every question and every refusal is decided on the table, before a line is made: the typed lines behind it would store a liner without its
//   top from the surface, a cement top below the shoe, or a casing in a hole that is too small. Pure: nothing is stored, no page, no timers.
//
// PUBLIC API (window.WTS_schem_prog)
//   is(text, env)      true when the text is a table of strings. The headings have to speak of a shoe, a hole, a cement top or a casing size, and the rows decide: two kinds
//                      of string, or strings that lie beside each other, are a programme; tools, or runs end to end that readTable can read, are the rows of one string,
//                      whatever the headings say. Decided on the text alone, never on what was chosen for a column
//   read(text, env)    → {ok, rows, cols, reading, doubts, issues, lines}; doubts, issues and reading as readTable gives them
//                      rows   the strings to store, widest first: {line, kind, name, od_in, wt_ppf, grade, hole_in, top_ft, topStated, shoe_ft, toc_ft, tocSurface}
//                             (ft, in, lb/ft; null or '' = not given). tocSurface: the word surface was written, or a depth above the ground level or the seabed was
//                             confirmed as that; toc_ft stays null and the typed line says "cemented to surface"
//                      lines  one typed line per row, in the same order; empty while something is refused
//   build(M, R, env)   the lines through WTS_schem_cmd.plan() in one step, then every new string against its row (TOL) and the strings that were there against
//                      themselves → {ok, M, M2, sel, n, label, lines:[{kind, text}], doubts} | {ok:false, error:{code, text}}. doubts: what the checks of the page call an
//                      error in the new well and was none before
//   says(R, env, text) what the preview says in grey: lines above the headings that were left out, tops that are not given, where cement to surface ends
//   KEYS, unitsOf(key) the meanings and units a column can be given in the reading table
//   env = {W: the drawing (its well reference and its strings) | null, metric, unitSet, dc, cols, fmt, ctx, typed}: the unit of the page, and what was chosen in the dialog;
//                      typed: the text of Describe it, where every line above the table that reads as an entry is refused ("datum rkb 80 ft"); in the paste dialog those that draw something are
//
// CERTAIN   size and shoe with their units; the kind from the words conductor, surface, intermediate, production, liner, tie-back, in one column of names or in two;
//           weight, grade, hole and cement top under their headings; "17-1/2" hole" in a name or a size cell is the hole; "surface" under Top, or no Top column: the
//           top of a typed casing line without "from"
// ASKED     units   no unit; a unit that comes from a line with a number of its own; a decimal mark or a mark of the thousands that can be read in two ways
//           sizes   a size with the words of a section (the hole); a hole that is not wider than its casing; a string that is not smaller than the one outside it; a size
//                   that casing does not usually have, or that tubing has; a weight that does not fit the size; a grade without a letter or a number
//           names   no word for the kind; a name with "hole" beside a casing size, one that does not say casing, "Production string"; the word liner in a column that is
//                   not read; a column taken for the names by its cells; every column and line that is left out
//           depths  "Depth"; a blank top; a casing that starts deep, a liner at the wellhead; a cement top of 0, or above the ground level or the seabed, where the depth
//                   reference stands above it; cement to the seabed where its depth is not entered (none is stored); depths said to count from the ground, the seabed
//                   or the sea level, in a well without a depth reference
//           drawing a string that is drawn already (its line goes), or one of its size
// REFUSED   a liner without its top; no shoe; a shoe at or above the top; a cement top outside its string; an open hole, or a hole without a casing size; true vertical
//           depths only; two columns, an interval, or a cell with a second size, weight or depth that do not agree; two lines of one kind and size; a tool or tubing;
//           ditto marks, feet and inches in one cell, two rows of headings; deeper than 60,000 ft; depths from the ground, the seabed or the sea level in a well whose
//           depth reference stands above it; lines above the table that are entries of their own
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var EPS = 1e-6, MAX_FT = 60000, MAX_LINES = 200, MAX_NAME = 80, HEAD_MAX = 200;      // HEAD_MAX, ft: a string that starts this near to the surface hangs in the wellhead, as in the tally dialog
    var TOL = { ft: 0.01, in: 0.0005, ppf: 0.006 };
    var KGM = 0.45359237 / 0.3048;

    function _C() { return G.WTS_schem_cmd; }
    function _S() { return G.WTS_schem; }
    function _L() { return G.WTS_schem_lib; }
    function _F() { return G.WTS_schem_fmt; }
    function _K() { var c = _C(); return c && c.kit && typeof c.kit.cells === 'function' ? c.kit : null; }
    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _obj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _str(v) { return String(v == null ? '' : v).trim(); }
    function _and(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
    function _view(env) { return env && _obj(env.fmt) ? env.fmt : _F(); }
    function _metric(env) { return env && typeof env.metric === 'boolean' ? env.metric : _F().metric(); }
    function _lines(a) { return (a.length === 1 ? 'line ' : 'lines ') + _and(a.slice(0, 8).map(String)) + (a.length > 8 ? ' and more' : ''); }
    function _cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
    function _none(t) { return t === '' || /^(?:[-\u2013\u2014.]+|n\/?a\.?|nil)$/i.test(t); }      // a blank cell, a dash

    var NAME = { conductor: 'Conductor', surface: 'Surface casing', intermediate: 'Intermediate casing', production: 'Production casing', liner: 'Liner', tieback: 'Tie-back', slotted: 'Slotted liner' };
    var PHRASE = { conductor: 'conductor', surface: 'surface casing', intermediate: 'intermediate casing', production: 'production casing', liner: 'liner', tieback: 'tie-back', slotted: 'slotted liner' };
    var KEYS = [['', 'Not used'], ['name', 'String'], ['od', 'Casing size'], ['wt', 'Weight per length'], ['grade', 'Grade'], ['hole', 'Hole size'], ['top', 'Top'], ['shoe', 'Shoe'], ['toc', 'Cement top'], ['range', 'Top and shoe'], ['no', 'Line number'], ['unit', 'Unit']];
    function unitsOf(k) {
        return /^(?:top|shoe|toc|range)$/.test(k || '') ? [['m', 'Metres'], ['ft', 'Feet']] : (/^(?:od|hole)$/.test(k || '') ? [['in', 'Inches'], ['mm', 'Millimetres']] : (k === 'wt' ? [['lb/ft', 'Pounds per foot'], ['kg/m', 'Kilograms per metre']] : null));
    }

    // ── numbers for a typed line: a decimal point, no group marks, the fewest digits that keep the value; read back in either number format ──────
    function _num(v) { for (var d = 0; d <= 12; d++) { var t = Number(v.toFixed(d)); if (Math.abs(t - v) <= 1e-12 * Math.max(1, Math.abs(v))) return String(t); } return String(Number(v.toFixed(12))); }
    function _pad(t) { return _F().dc() && /^\d{1,3}\.\d{3}$/.test(t) ? t + '0' : t; }      // with the decimal comma on, 9.144 would be read as 9144
    function _dTxt(ft, met) { if (met) for (var d = 0; d <= 10; d++) { var m = Number((ft * 0.3048).toFixed(d)); if (Math.abs(m / 0.3048 - ft) <= 1e-7) return _pad(String(m)) + ' m'; } return _pad(_num(ft)) + ' ft'; }
    function _zTxt(v) {
        var n = Math.round(v * 64), w = Math.floor(n / 64), r = n - w * 64, q = 64;
        if (Math.abs(v * 64 - n) > 1e-9) { for (var d = 0; d <= 10; d++) { var m = Number((v * 25.4).toFixed(d)); if (Math.abs(m / 25.4 - v) <= 1e-9) return _pad(String(m)) + ' mm'; } return _pad(_num(v)) + ' in'; }
        while (r && r % 2 === 0) { r /= 2; q /= 2; }
        return (r ? (w ? w + '-' : '') + r + '/' + q : String(w)) + '"';
    }

    // ── headings: the one reading of the table readers (WTS_schem_cmd.heading), and the words of a programme on top of it ─────────────────────────
    var PIPE = '(?:casing|csg|liner|pipe|string|tubular)', SZ = '(?:size|sizes|sz|od|o d|outside diameter|outer diameter|diameter|diam|dia)', HOLE = '(?:(?:open|drill|drilled|pilot) )?(?:hole|bit)';
    var RE = {
        hole: new RegExp('^' + HOLE + '(?: (?:hole|bit))?(?: (?:' + SZ + '|id|section|section size))?$|^' + SZ + '(?: of)?(?: the)? ' + HOLE + '(?: section)?$'),      // "Hole size", "Size (hole)", "Bit"
        toc: /^(?:(?:planned|est|estimated|actual|theoretical|theor|design) )?(?:toc|cement tops?|tops? of (?:the )?cement|top cement|toc depth|cement top depth|depth of cement top|cemented to|cemented up to|cement to|cement up to|cement)(?: (?:at|depth))?$/,
        cem: /^(?:cement|cemented|cementing|(?:cement )?returns?(?: to)?|cement returned(?: to)?)$/,      // a cement top only where every cell says how high; else sacks, a class, a yes
        shoe: new RegExp('^(?:' + PIPE + ' )?(?:shoe|shoe depth|shoe at|shoe set at|shoe set depth|shoe setting depth|depth of (?:the )?shoe|setting depth|setting|set depth|depth set|set|set at|set to|landed at|landed depth|landing depth)$|^(?:casing|csg|liner|setting) (?:depth|bottom|point)$|^(?:(?:casing|csg|liner|shoe) )?seat(?: depth)?$'),
        top: new RegExp('^' + PIPE + ' top(?: depth)?$|^top of (?:the )?' + PIPE + '$|^tol$|^(?:liner )?hanger(?: depth)?$|^(?:hung|hung off|hang off|hanging)(?: at| depth)?$'),
        od: new RegExp('^(?:(?:nominal|nom) )?(?:' + PIPE + ' )+' + SZ + '$|^' + SZ + '(?: of)?(?: the)? ' + PIPE + '$'),
        wt: /^(?:(?:nominal|nom) )?(?:casing|csg|liner|pipe) (?:weight|wt|mass)$|^(?:(?:linear|unit) )?mass$|^linear density$|^(?:weight|wt|mass) of (?:the )?(?:casing|csg|liner|pipe)$|^mass per (?:metre|meter)$|^(?:(?:nominal|nom) )?(?:weight|wt)(?: and)? grade(?: and)?(?: (?:connection|conn|thread))?$/,      // the weight of a string is a total
        grade: new RegExp('^(?:' + PIPE + '|steel) (?:grade|material)$|^steel$'),
        name: /^(?:(?:casing|csg|liner|tubular|pipe|string)s?(?: (?:string|strings|type|name|description|section|item|liner))?|casing (?:and|or) liner|section|phase|stage|hole section|string type|string description|type of (?:the )?(?:casing|csg|liner|pipe|string))$/,
        sort: /^(?:(?:casing|csg|liner|pipe|string|tubular) )?(?:type|kind|sort|class|category|designation|function|purpose|role|use)(?: of (?:the )?(?:casing|csg|liner|pipe|string)s?)?$|^(?:liner|lnr|csg) (?:casing|csg|liner|lnr)$/,      // a name where the cells name strings
        size: new RegExp('^(?:(?:nominal|nom) )?(?:casing|csg|liner) ' + SZ + '$|^' + SZ + '(?: of)?(?: the)? (?:casing|csg|liner)$'), strong: /shoe/, set: /\bset\b|\bsetting\b|\blanded\b|\blanding\b|^(?:casing|csg|liner) (?:depth|bottom|point)$/,
        pipe: /\b(?:casing|csg|liners?|tubulars?|pipe)\b/, section: /\b(?:section|phase|stage|hole)\b/,      // a heading that speaks of the pipe; one that speaks of the hole that is drilled
        other: /\b(?:tubing|tbg|drill ?pipe|drill ?collars?|packer|completion|tool ?joint|tj|couplings?|collar|connection|upset|drift|max|maximum)\b/,      // the size of something else
        notName: /cement|return|previous|\bprev\b|next|inside|outside|hung|hang|parent|outer|inner|above|below|through|into|\bfrom\b|after|before|behind|follow|\blast\b/      // words of a string that is another one than that of the line
    };
    var DEPTH = /^(?:top|shoe|toc|range)$/;
    var BOTH = / md tvd$| tvd md$/;      // "MD/TVD": two depths in one cell
    // depths that count from the ground, the seabed or the sea level, in a heading ("Shoe (m BGL)") or in a line above the headings ("Datum: ground level")
    var DATUM = /(?:^| )(?:(?:below|from|under|to) )?(?:the )?((?:m|ft)?b(?:gl|ml)|gl|ground(?: level)?|mud ?line|sea ?bed|sea ?floor|(?:mean )?sea ?level|msl|lat)$/;
    var FLOOR = /\b(?:b?rkb|b?rt|kb|df|mdrt|mdrkb|mdbrt|rotary|kelly|(?:drill|rig|derrick)\s?floor)\b|\b(?:m|ft)(?:md)?(?:b?rkb|b?rt|kb|df)\b/i, LOW = /\b(?:(?:m|ft)?b(?:gl|ml)|(?:m|ft)?gl|ground(?:\s+(?:level|surface))?|mud\s?line|sea\s?bed|sea\s?floor|(?:mean\s+)?sea\s?level|msl|lat)\b/i;
    var WATER = /\b(?:water|sea) ?depths?\b|\bdepths? (?:of (?:the )?(?:water|sea)|to (?:the )?(?:sea ?bed|sea ?floor|mud ?line))\b|\b(?:sea ?bed|sea ?floor|mud ?line) depths?\b|\bwd\b/ig;
    var AWAY = /\b(?:water|elevations?|elev|heights?|altitude|air ?gap|distance|offset|departure|displacement|step ?out|riser|cellar|rat ?hole)\b/i, REFW = /\b(?:sea|bushing|datums?|reference|zero)\b/i;
    var DEPW = /\b(?:depths?|shoes?|setting|set|lengths?|units?|figures|numbers|values|dimensions|measurements|md|mdrt|mdrkb|mdbrt|measured)\b/i, OWN = /(?:^|[\s(,:=~\u00b1])[-+]?\d+(?:[.,]\d+)*(?=$|[\s),;:'"]|m\b|ft\b)/i;
    // a line above the headings that names a part of the well, and one that is the title of the table
    var PART = /\b(?:casings?|csg|liners?|lnr|conductor|tubing|tbg|completion|hole|tie ?-?backs?|packers?|plugs?|pbtd|cement(?:ed)?|toc|shoes?|perforat\w*|perfs?|hangers?|nipples?|valves?|sleeves?|sssv|scssv|mandrels?)\b/i, TITLE = /\b(?:program(?:me)?s?|designs?|tables?|schematic|summary|lists?|sketch|report|tally|well (?:no|name|number))\b/i;
    // what a typed line would draw with a depth
    var DRAWS = { openHole: 1, place: 1, stringTo: 1, toc: 1, perf: 1, plug: 1 };
    function _entry(l, met) { var r; try { r = _C().parse(l, { metric: met }); } catch (e) { return false; } return !!r && r.ok && r.cmds.some(function (c) { return DRAWS[c.op] === 1 || (c.op === 'casing' && c.args && _fin(c.args.md)); }); }
    // a line in its parts: what stands in brackets with a number is a remark, and a part without a word of its own ("Water depth, m: 100") belongs to the one before it
    function _parts(l) {
        var out = []; _K().norm(l).replace(/[(\[][^)\]]*\d[^)\]]*[)\]]/g, ' ').split(/;|,(?=\s)|\.(?=\s)|\s[-|]\s/).forEach(function (p) {
            p = p.trim(); if (!p) return;
            if (out.length && !/[a-z]{2}/i.test(p.replace(/\b(?:m|ft|feet|foot|metres?|meters?|mtrs?|in|inch|inches|mm|cm|md|tvd)\b/ig, ' '))) out[out.length - 1] += ' ' + p; else out.push(p);
        });
        return out.map(function (p) { return p.replace(WATER, ' water '); });
    }
    // the unit that these lines give to the depths of the table: {unit, line: null = they say so plainly, else the line that is asked about} | {two: true} | null. "Water depth
    // (m): 100", "KB elevation in metres" give the unit of another number, and no other unit is taken from a line with a number of its own without a question
    function _titleUnit(T) {
        var C = _C(), sure = {}, maybe = {}, two = false, k;
        T.above.forEach(function (l) { _parts(l).forEach(function (p) {
            var u = C.titleUnit([p]), dep = DEPW.test(p), num = OWN.test(p), away = AWAY.test(p); if (!u) return;
            if ((away && (!dep || num)) || (!dep && (REFW.test(p) || FLOOR.test(p) || LOW.test(p)))) return;
            if (u.two) two = true; else (num || away ? maybe : sure)[u.unit.unit] = { unit: u.unit, line: num || away ? l : null };
        }); });
        k = Object.keys(sure); if (two || k.length > 1) return { two: true };
        if (k.length) return sure[k[0]]; k = Object.keys(maybe); return k.length === 1 ? maybe[k[0]] : null;
    }
    // a line that says where the depths count from, other than the depth reference → {line, what, tvd: true = vertical depths, soft: true = it may say something else} | null.
    // "Water depth 300 ft below MSL" and "TD 7,900 ft TVD" give a depth of their own and say nothing of the table
    function _datumLine(T) {
        var hit = null, soft = null, ps = [], md = T.heads.some(function (h) { return DEPTH.test(h.key || '') && (h.ref === 'md' || FLOOR.test(h.src)); }), floor = T.heads.some(function (h) { return DEPTH.test(h.key || '') && FLOOR.test(h.src); });
        T.above.forEach(function (l) { _parts(l).forEach(function (p) { ps.push([l, p]); }); });
        ps = ps.filter(function (x) { var p = x[1], f = FLOOR.test(p); if (f && /\b(?:depths?|shoes?|zero|datums?|reference|measured)\b/i.test(p)) floor = true; if (/\bmd|\bmeasured\b/i.test(p) && !/\btvd|\bvertical/i.test(p)) md = true; return !f; });
        ps.forEach(function (x) {
            var p = x[1], num = OWN.exec(p), nil = num && !/[1-9]/.test(num[0]), low, w; if (hit) return;
            if (/\btvd|\bvertical/i.test(p) && !/\bmd|\bmeasured/i.test(p)) { if (!md && !floor && !num && (DEPW.test(p) || /[(\[]\s*(?:m|ft|metres|feet)?\.?\s*tvd|\b(?:m|ft|metres|feet)\.?\s*tvd|^\W*tvd\w*\W*$/i.test(p))) hit = { line: x[0], what: 'true vertical depth', tvd: true }; return; }
            low = LOW.exec(p); if (!low || AWAY.test(p) || (num && !nil)) return;
            w = /\b(?:depths?|shoes?|setting|measured|below|under|from)\b|[(\[][^)\]]*$/i.test(p.slice(0, low.index)) || /\b(?:m|ft|metres|meters|feet)\s*$/i.test(p.slice(0, low.index)) || /\b(?:m|ft)?b(?:gl|ml)\b|\b(?:m|ft)gl\b/i.test(p) || /\bdepths?\b/i.test(p) || p.replace(LOW, '').replace(/\W+/g, '') === '';
            if (nil) soft = soft || { line: x[0], what: low[0], tvd: false, soft: true };
            else if (w) hit = { line: x[0], what: low[0], tvd: false };
            else if (!floor && /\b(?:datums?|ref(?:erenced?|erence)?|zero)\b/i.test(p)) hit = { line: x[0], what: low[0], tvd: false };
        });
        return hit || soft;
    }
    function _head(text) {
        var h = _C().heading(text), x = { src: h.src, words: h.words, unit: h.unit, bad: h.bad, left: h.left, ref: h.ref, key: null, any: false, known: false }, k = _keyOf(h);
        // words in brackets that say nothing here ("Shoe (planned)"): the heading without them, and that is asked
        if (!k && /[(\[]/.test(h.src) && !(h.ref === 'tvd' || h.ref === 'tvdss')) { var b = _C().heading(String(text).replace(/[(\[][^)\]]*[)\]]?/g, ' ')); var more = b.words && b.words !== h.words ? h.words.replace(b.words, '').trim() : '', soft = /^(?:od|size|nominal|nom|casing|csg|liner)$/.test(more); k = more && (soft || _K().factor.test(h.src) || /^(?:(?:as )?(?:planned|actual|proposed|design|prognosed|final|run|set|expected|calculated|approx|top|depth|shoe|all|strings?)(?: |$))+$/.test(more)) ? _keyOf(b) : null; if (k) { x.words = b.words; x.guess = x.loose = !soft; h = b; } }
        if (k === 'tvd') { x.known = true; x.tvd = true; k = null; } else if (k === 'len') { x.known = true; x.len = true; k = null; }
        if (!k && BOTH.test(h.words)) { x.known = x.tvd = x.both = true; }
        var dm = k ? null : DATUM.exec(h.words); if (dm && dm.index > 0) { var w2 = h.words.slice(0, dm.index), k2 = _keyOf(_C().heading(w2)); if (/^(?:shoe|top|toc|range)$/.test(k2 || '')) { k = k2; x.words = w2; x.datum = dm[1]; if (!x.unit && /^(?:m|ft)b/.test(dm[1])) x.unit = _K().unitOf(/^m/.test(dm[1]) ? 'm' : 'ft'); } }
        // "Weight per foot", "Wt/ft": a weight per length, whatever word stands for its unit
        var pw = k && k !== 'wt' ? null : /^(?:(?:nominal|nom\.?|casing|csg|liner|pipe) )*(?:weight|wt|mass)\.?\s*(?:\/|per)\s*(ft|foot|m|met(?:re|er))\b/i.exec(h.src), pm = pw && /^m/i.test(pw[1]);
        if (pw && !x.bad && (!x.unit || x.unit.cat === 'length' || (x.unit.cat === 'mass' && x.unit.unit === (pm ? 'kg' : 'lb')))) { k = 'wt'; x.unit = _K().unitOf(pm ? 'kg/m' : 'lb/ft'); }
        if (k === 'wt' && !x.unit && !x.bad && /^(?:lbs? ft|ppf|kg m)$/.test(h.words)) x.unit = _K().unitOf(h.words === 'kg m' ? 'kg/m' : 'lb/ft');      // a heading that is the unit
        x.key = k; x.any = k === 'shoe' && !!h.any; x.item = h.key === 'name';      // item = the tally reader takes the names of the rows from it
        return x;
    }
    function _keyOf(h) {
        var w = h.words, k = h.ref === 'tvd' || h.ref === 'tvdss' || /\b(?:tvd|tvdss|vertical)\b/.test(w) ? 'tvd' : RE.hole.test(w) ? 'hole' : RE.toc.test(w) || RE.cem.test(w) ? 'toc' : RE.shoe.test(w) ? 'shoe' : RE.top.test(w) || h.key === 'top' ? 'top' : h.key === 'bot' ? 'shoe' : h.key === 'od' || RE.od.test(w) ? 'od' : h.key === 'wt' || RE.wt.test(w) ? 'wt'
            : h.key === 'grade' || RE.grade.test(w) ? 'grade' : h.key === 'range' ? 'range' : /^(?:len|cum|count)$/.test(h.key || '') ? 'len' : h.key === 'no' ? 'no' : h.key === 'unit' ? 'unit' : h.key === 'name' || h.key === 'string' || RE.name.test(w) ? 'name' : null;
        // the depth of the hole is no shoe, and the OD of a coupling or of the tubing is no casing size
        if ((/^(?:top|shoe)$/.test(k || '') && /\b(?:hole|bit)\b/.test(w)) || (/^(?:od|wt)$/.test(k || '') && RE.other.test(w))) k = null;
        return BOTH.test(w) ? null : k;
    }

    // ── a name cell: the kind of string, and a size, a weight or a grade that stands with it ("9-5/8" 47# L-80 production casing") ─────────────────
    var OWNW = { conductor: ['conductor', 'cond'], surface: ['surface', 'surf', 'sfc'], intermediate: ['intermediate', 'intermed', 'interm', 'inter', 'int'], production: ['production', 'prod', 'prodn'], liner: ['liner', 'liners', 'lnr'], slotted: ['slotted', 'liner', 'liners', 'lnr'], tieback: ['tie', 'back', 'tieback'] };      // the words of each kind
    var GR = /^(?:[hjkmnlpqrtcvxe]|13cr|hcp|hcq|hcn|hcl|cr|ss)-?\d{2,3}(?:-?[a-z0-9]{1,5})?$/i;
    var VOC = /^(?:casings?|csg|liners?|lnr|strings?|pipe|tie|back|tieback|conductor|cond|surface|surf|sfc|intermediate|intermed|interm|inter|int|production|prodn?|drilling|slotted|protective|protection|main|structural|drive|section|phase|stage|the|and|or|no|nr|st|nd|rd|th|first|second|third|upper|lower|top|bottom|of|in|x)$/i;
    var TOOL = /(?:^| )(?:tool|collars?|packers?|valves?|hangers?|shoe|plugs?|float|nipples?|centrali[sz]ers?|scratchers?|seals?|sub|joints?|pup|crossover|xover|guide|ecp|wellhead|head|housing|flange|gauges?|perforations?|perfs|formation|sleeve|pbr|diverter|whipstock)(?= |$)/;
    var CON = /^(?:btc|bttc|ltc|stc|lc|sc|bc|eue|nue|buttress|premium|threads?|threaded|coupled|connections?|conn|welded)$/i;
    // a size that the words call a hole: 17-1/2" hole, 12.25 in open hole, 12-1/4" section, hole 8-1/2", OH 8-1/2. It is never the size of the casing
    var NUM = '((?:\\d+(?:\\s*-\\s*|\\s+))?\\d+\\/\\d+|\\d+(?:[.,]\\d+)?)\\s*("|\'\'|in(?:ch(?:es)?)?\\b\\.?|mm\\b|cm\\b)?', KINDW = '(?:surface|surf|sfc|intermediate|intermed|interm|inter|int|production|prodn?|conductor|cond|open|main|pilot|drilled|top|upper|lower)';
    var HOLE_A = new RegExp('(?:^|[^\\d\\/.,-])' + NUM + '\\s*-?\\s*((?:' + KINDW + '\\.?\\s+){0,2})(hole|openhole|oh|bit|section|phase)(?![a-z])', 'i'), HOLE_B = new RegExp('(?:^|[^a-z])((?:open|pilot|drilled)\\s+)?(hole|openhole|oh|bit)(?:\\s+(?:size|diameter|diam|dia|od))?\\s*[:=]?\\s*' + NUM + '(?![\\d\\/.,])', 'i');
    var WT = /(\d[\d.,]*)\s*(#(?:\s*\/\s*ft)?|lb[sfm]?\s*(?:\/|per)\s*(?:ft|foot)|ppf|kgs?\s*(?:\/|per)\s*m(?:et(?:re|er))?)(?![a-z\d])/i;
    // one size said twice, 13-3/8" (339.7 mm): when the two agree the one in inches is kept, else both stay and the cell is refused as two sizes
    var SZT = '(?:\\d+(?:\\s*-\\s*|\\s+))?\\d+\\/\\d+\\s*(?:"|\'\'|in(?:ch(?:es)?)?\\b\\.?)?|\\d+(?:[.,]\\d+)?\\s*(?:"|\'\'|in(?:ch(?:es)?)?\\b\\.?|mm\\b)', PAIR = new RegExp('(' + SZT + ')\\s*[(\\[]\\s*(' + SZT + ')\\s*[)\\]]', 'ig');
    function _pair(t) { var F = _F(), sz = function (x) { var p = F.parseSize(x.replace(/''/, '"').trim()); return p ? p.in : NaN; }; return t.replace(PAIR, function (all, a, b) { return Math.abs(sz(a) - sz(b)) <= 0.03 ? (/mm/i.test(a) && !/mm/i.test(b) ? b : a) : all; }); }
    function _dcOf(t) { return /\d,\d/.test(t) && !/\d\.\d/.test(t); }      // the decimal mark of one cell, where the mark of the table does not matter yet
    function _pureSize(t) {      // a cell that holds a diameter and nothing else → inches | null (a bare number: inches up to 60, else millimetres)
        var K = _K(), F = _F(), v = _pair(K.nameNums(t, _dcOf(t))), p, n;
        if (/[a-z]{2}/i.test(v.replace(/(?:in|inch|inches|mm|cm)\.?$/i, '')) || !/^\d/.test(v)) return null;
        n = F.num(v);
        if (_fin(n)) return n >= 1 && n <= 60 ? n : (n >= 60 && n <= 1600 ? n / 25.4 : null);
        p = F.parseSize(v); return p ? p.in : null;
    }
    // want: may a bare number be the casing size? null = no, another column gives it. {unit: the unit of the heading | null, all: true = the heading speaks of casing or of a size,
    // so the number can stand anywhere in the cell; else in front, or a size of the pipe table}. Never under 4 in, or the "2" of "Intermediate casing 2" would be one
    function _spec(cell, dc, want) {
        var K = _K(), F = _F(), L = _L(), x = { text: K.norm(cell), kind: null, kinds: [], od: null, bare: null, hole_in: null, section: false, wt: null, grade: '', rest: '', nums: [], rem: [], extra: [], deep: '', open: false, hw: false, tube: false, tool: '', cas: false, odd: [] }, t = ' ' + _pair(K.nameNums(String(cell == null ? '' : cell), dc)) + ' ', m, p;
        function cut(a, n) { t = t.slice(0, a.index) + ' ' + (n || '') + ' ' + t.slice(a.index + a[0].length); }
        function inch(n, u) {      // a number and its unit → inches | null
            var q = F.parseSize((n + (u || '')).replace(/''/, '"').trim()), b; if (!q) return null;
            b = /mm|cm/i.test(u || '') ? K.nearMm(q.in * 25.4) : null; return b !== null ? b : q.in;
        }
        if (!t.trim()) return x;
        if ((m = WT.exec(t))) { p = F.num(m[1]); if (_fin(p) && p > 0) { x.wt = /kg/i.test(m[2]) ? p / KGM : p; x.wtKg = /kg/i.test(m[2]); x.wts = /\d\s*[\/&,+]\s*$/.test(t.slice(0, m.index)); cut(m); x.wts = x.wts || WT.test(t); } }
        if ((m = /(?:^|\s)(?:(?:set|shoe|landed)\s+)?(?:at|@|to)?\s*(\d[\d.,]*)\s*(m|ft|feet|metres?|meters?|')(?=[\s,;)]|$)/i.exec(t))) { x.deep = m[1] + ' ' + m[2]; cut(m); }
        if ((m = HOLE_A.exec(t)) && (p = inch(m[1], m[2])) !== null && p >= 3) { x.hole_in = p; x.section = /section|phase/i.test(m[4]); x.open = /open|pilot|oh/i.test(m[3] + m[4]); cut(m, m[3].replace(/open|pilot|drilled/ig, '')); }
        else if ((m = HOLE_B.exec(t)) && (p = inch(m[3], m[4])) !== null && p >= 3) { x.hole_in = p; x.open = /open|pilot|oh/i.test((m[1] || '') + m[2]); cut(m); }
        if ((m = /(?:\d+(?:\s*-\s*|\s+))?\d+\/\d+\s*(?:"|''|in(?:ch(?:es)?)?\b\.?)?/i.exec(t)) || (m = /\d+(?:[.,]\d+)?\s*(?:"|''|(?:in(?:ch(?:es)?)?|mm|cm)\b\.?)/i.exec(t))) { p = F.parseSize(m[0].replace(/''/, '"').trim()); if (p) { x.od = p.in; if (/mm/i.test(m[0])) { var nm = K.nearMm(p.in * 25.4); if (nm !== null) x.od = nm; } cut(m); } }
        else if (want && (m = /(?:^|\s)(\d+(?:[.,]\d+)?)(?=[\s,;]|$)/.exec(t)) && _fin(p = F.num(m[1]))) {
            var mm = want.unit ? !!want.unit.metric : p > 60, v = want.unit ? want.unit.toCanon(p) : mm ? p / 25.4 : p, ls = mm ? K.nearMm(v * 25.4) : K.near(K.listed().od, v), front = !t.slice(0, m.index).trim();
            if (ls !== null || (v >= 4 && v <= 60 && (want.all || front))) { x.od = ls !== null ? ls : mm ? K.snap64(v) : v; x.bare = mm ? 'mm' : 'in'; cut(m); }
        }
        var words = t.replace(/[()\[\],;:]/g, ' ').split(/\s+/).filter(function (w) { return w && !/^[-\u2013\/&+.]+$/.test(w); });
        words = words.filter(function (w) { if (!x.grade && GR.test(w)) { x.grade = w; return false; } return true; });
        x.rest = words.join(' '); x.sizes = x.od !== null && /\d\s*(?:"|'')|\d+\/\d+|\d\s*mm\b|(?:^|\s)[x\u00d7]\s*\d/i.test(t);
        if (x.od === null && x.wt === null && !x.grade && x.hole_in === null && !x.deep) x.whole = x.text;
        var low = ' ' + x.rest.toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
        Object.keys(OWNW).slice(0, 4).forEach(function (k) { if (OWNW[k].some(function (w) { return low.indexOf(' ' + w + ' ') !== -1; })) x.kinds.push(k); });
        var tie = / tie ?back /.test(low), lin = / (?:liner|liners|lnr) /.test(low); x.cas = tie || lin || / (?:casing|casings|csg) /.test(low);
        x.kind = tie ? 'tieback' : lin ? (/ slotted /.test(low) ? 'slotted' : 'liner') : x.kinds.length === 1 ? x.kinds[0] : null;
        x.two = x.kinds.length > 1 || (lin && !tie && / (?:casing|csg) /.test(low));
        x.tube = !x.cas && / (?:tubing|tbg|drill ?pipe|drill ?string|work ?string|coiled|completion|screens?|risers?) /.test(low);
        // the words of a hole: an open hole is no string whatever else the line says; "Surface hole" can also be the section that a casing is run in
        x.hw = / hole /.test(low); if (/ (?:oh|open ?hole|bare ?foot|pilot|rat ?hole) /.test(low)) x.open = x.hw = true; else if (x.hole_in !== null && !x.hw) x.open = x.open && !x.cas && x.od === null;
        x.pstr = !x.cas && / (?:production|prodn?) string /.test(low);      // a typed line makes the tubing of it
        x.odd = low.trim().split(' ').filter(function (w) { return w && !/^\d+$/.test(w) && !VOC.test(w) && !CON.test(w) && !/^(?:hole|openhole|oh|barefoot|pilot|open)$/.test(w); });
        x.nums = words.filter(function (w) { return /\d/.test(w) && !/^#?\d$/.test(w) && !/^\d(?:st|nd|rd|th)$/i.test(w); });
        x.rem = words.filter(function (w) { return /\d/.test(w); });
        x.extra = words.filter(function (w) { return CON.test(w); });
        if (x.odd.length && !x.tube && L && typeof L.find === 'function') { var a = L.find(x.rest.replace(/[^a-z ]/ig, ' ').replace(/\s+/g, ' ').trim()) || [], e = a.length && a[0].how === 'exact' ? L.entry(a[0].key) : null; if ((e && !e.pipe) || TOOL.test(low.trim())) x.tool = e && !e.pipe ? e.name : x.text; }
        return x;
    }
    function _stringish(x) { return !x.tool && !x.tube && !x.open && !x.hw && !x.odd.length && (x.kinds.length > 0 || x.cas || x.od !== null || x.rest === ''); }
    // the kind of string from the name and from the words beside its sizes: "Production" and 7" liner are a production liner, any other two are a contradiction → {kind, two, rest, whole}
    function _merge(a, b) {
        if (!b || !b.rest) return a;
        var LIN = /^(?:liner|slotted|tieback)$/, csg = function (x) { return /(?:^|[^a-z])(?:casings?|csg)(?![a-z])/i.test(x.rest); }, la = LIN.test(a.kind || ''), lb = LIN.test(b.kind || ''), two = a.two || b.two, kind = a.kind || b.kind;
        if (a.kind && b.kind && a.kind !== b.kind) { if (la && lb) { two = two || a.kind === 'tieback' || b.kind === 'tieback'; kind = 'slotted'; } else if (la || lb) kind = la ? a.kind : b.kind; else two = true; }
        if ((lb && !la && csg(a)) || (la && !lb && csg(b))) two = true;
        var low = ' ' + a.rest.toLowerCase() + ' ', add = b.rest.split(' ').filter(function (w) { return VOC.test(w) && !/^(?:in|x|of|the|and|or)$/i.test(w) && low.indexOf(' ' + w.toLowerCase() + ' ') === -1; }).join(' ');      // the other words beside a size are left out, and that is asked
        return { kind: kind, two: two, rest: (a.rest + ' ' + add).trim(), whole: add ? null : a.whole };
    }
    // the sizes that casing has (general knowledge, for a question only): a size of the hole that stands for one of the casing is seen by it
    var SIZES = [2.375, 2.875, 3.5, 4, 4.5, 5, 5.5, 6.625, 7, 7.625, 7.75, 8.625, 9.625, 10.75, 11.75, 11.875, 13.375, 13.625, 14, 16, 18, 18.625, 20];
    function _usual(od, kind, cas) { return (kind === 'conductor' && od >= 16) || (SIZES.some(function (v) { return Math.abs(v - od) <= 0.06; }) && (od >= 4.45 || !!cas || /^(?:liner|slotted|tieback)$/.test(kind || ''))); }
    // 245 mm, 9.6 in: a size of casing that was rounded → that size | null
    function _nearSz(od) { var b = null; if (_K().near(_K().listed().od, od) !== null) return null; SIZES.concat([24, 26, 30, 36]).forEach(function (v) { var d = Math.abs(v - od); if (d <= 0.055 && (b === null || d < Math.abs(b - od))) b = v; }); return b !== null && Math.abs(b - od) > 0.002 ? b : null; }
    // the name to store: the one the typed line gives by itself when the cell says no more than the kind, else what is written
    function _nameOf(x, kind) {
        var own = OWNW[kind] || [], w = x.rest.toLowerCase().split(/[^a-z0-9]+/).filter(function (q) { return q && !/^(?:casings?|csg|strings?|pipe|the|section|phase|stage|hole|in|x|at|to|of|and|with)$/.test(q) && !CON.test(q) && own.indexOf(q) === -1; });
        return w.length ? (x.whole || x.rest.split(' ').filter(function (q) { return !CON.test(q); }).join(' ')).replace(/^(?:(?:in|x|at|to|of|and|with)\s+)+|(?:\s+(?:in|x|at|to|of|and|with))+$/ig, '') : '';
    }

    // ── the table: titles above, headings, cells ─────────────────────────────────────────────────────────────────────────────────────────────────
    function _table(text, env) {      // → {heads, body:[{n, cs}], above:[…], at} | {bad:{line, text}, heads} | null = no table with headings of this kind
        var K = _K(), F = _F(), i, j;
        if (!K || !F || !_C().heading) return null;
        var L = K.bars(K.splitLines(text)), app = env && typeof env.dc === 'boolean' ? env.dc : F.dc(), nOf = function (q) { return (Array.isArray(L.at) ? L.at[q] : q) + 1; };
        if (L.length < 2 || L.length > MAX_LINES) return null;      // no programme has that many strings: a long tally is not looked at twice
        for (i = 0; i < Math.min(12, L.length - 1); i++) {
            if (i && !K.above(L[i - 1].replace(/(\d),(?=\d{3}(?!\d))/g, '$1'))) return null;
            var part = L.slice(i), d = K.delim(part, app), c0 = K.cells(part[0], d), heads, seen = {}, n = 0;
            if (c0.length < 2 || c0.some(function (x) { return /^[-+\u2212]?\d/.test(x); })) continue;
            heads = c0.map(_head);
            heads.forEach(function (h) { if (h.key && h.key !== 'no' && h.key !== 'unit' && !seen[h.key]) { seen[h.key] = 1; n++; } });
            if (n < 2 || !(seen.od || seen.name || seen.hole) || !(seen.shoe || seen.toc || seen.hole || seen.range || heads.some(function (h) { return RE.size.test(h.words) || h.tvd; }))) continue;
            if (L.bad) return { heads: heads, body: [], bad: { line: L.bad.at + 1, text: K.barBad(L.bad) } };
            var rows = part.map(function (l) { return K.cells(l, d); });
            if (d === 'space' && rows.some(function (r) { return r.length !== rows[0].length; }) && K.spans(part[0]).length > 1) {
                var al = K.aligned(part); if (!al.rows) return { heads: heads, body: [], bad: { line: nOf(i + al.bad), text: 'Line ' + nOf(i + al.bad) + ' does not stand under the headings, so its cells cannot be told apart. Copy the table from the spreadsheet, or put tabs or semicolons between the cells.' } };
                rows = al.rows;
            }
            var T = { heads: heads, above: L.slice(0, i), aboveAt: L.slice(0, i).map(function (l, q) { return nOf(q); }), src: part.join('\n'), join: [], delim: d, body: rows.slice(1).map(function (r, q) { return { n: nOf(i + 1 + q), cs: r }; }), again: 0, unitRow: null };
            // the headings again after a page break, and a row of units under them
            var h0 = c0.join('\u0001'); T.body = T.body.filter(function (r) { var s = r.cs.join('\u0001') === h0; if (s) T.again++; return !s; });
            if (T.body.length > 1) {
                var u = T.body[0].cs.map(_C().unitCell), u0 = T.body[0].cs.join('\u0001');
                if (u.length <= heads.length && u.every(Boolean) && u.some(function (x) { return x.unit; })) { T.unitRow = u; T.body = T.body.filter(function (r) { return r.cs.join('\u0001') !== u0; }); }
            }
            T.body = T.body.filter(function (r) { return r.cs.some(function (x) { return _str(x) !== ''; }); });
            heads.forEach(function (h, q) { h.j = q; }); for (j = heads.length; j < Math.max.apply(null, T.body.map(function (r) { return r.cs.length; }).concat([0])); j++) { var e = _head(''); e.j = j; heads.push(e); }
            _refine(T, env); return T;
        }
        return null;
    }
    function _cells(T, h) { return T.body.map(function (r) { return _str(r.cs[h.j]); }).filter(function (x) { return !_none(x); }); }
    var RANGE = /^(\d[\d.,\s]*?(?:\s*[a-z']+)?)\s*(?:-|~|\u2013|\bto\b)\s*(\d[\d.,\s]*(?:\s*[a-z']+)?)$/i, NOCEM = /^(?:none|no|no cement|un-?cemented|not cemented|driven|jetted)$/i;
    // "surface to 2500 ft" starts where a Top "surface" does
    function _iv(t) { return t.replace(/^(?:surface|surf\.?|well\s?head)\s*(-|~|\u2013|to\b)\s*(?=\d)/i, '0 $1 '); }
    var DITTO = /^(?:"|''|[\u201c\u201d\u2033\u3003]|ditto|do\.?|-\s?do\s?-)$/i;
    var SURF = /^(?:(?:cemented|cement|circ(?:ulated|\.)?|returns?)\s+)*(?:(?:at|to|is|back to)\s+)?(?:the\s+)?(?:surface|surf\.?|ground(?:\s+level)?|gl|sea\s?bed|sea\s?floor|mud\s?line)$/i;
    // "2,000 (CBL)", "surface (returns)": a note that says nothing else of the depth
    function _note(t) { return t.replace(/\s*[(\[]\s*(?:(?:full\s+)?returns?|circ(?:ulated)?\.?|plan(?:ned)?|est(?:imated|\.)?|calc(?:ulated|\.)?|theor(?:etical|\.)?|actual|cbl|measured)\s*[)\]]\s*$/i, '').trim(); }
    // may a bare number in the cells of this column be a casing size: the unit and the words of its heading. A heading with another unit ("Casing (ft)") gives none
    function _want(h) { return !h ? null : h.unit && h.unit.cat !== 'lengthSmall' ? null : { unit: h.unit || null, all: h.key === 'od' || RE.pipe.test(h.words) }; }
    // the name of the string on a line: its cell, and the words that a second column of names adds ("Production" under String, "Liner" under Type)
    function _nameCell(T, r) {
        var m = T.nm ? _str(r.cs[T.nm.j]) : ''; if (_none(m)) m = '';
        T.join.forEach(function (h) { var a = ' ' + m.toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ', w = _str(r.cs[h.j]); if (!_none(w)) m = (m + ' ' + w.split(/\s+/).filter(function (x) { return a.indexOf(' ' + x.toLowerCase().replace(/[^a-z0-9]+/g, '') + ' ') === -1; }).join(' ')).trim(); });
        return m;
    }
    // what the cells say about a heading that can mean two things: "Casing" over sizes is the size, "Section" over sizes is the hole, "Hole section" over words the name
    function _refine(T, env) {
        var H = T.heads, own = env && _obj(env.cols) ? env.cols : {}, by = function (k) { return H.filter(function (h) { return h.key === k; }); };
        H.forEach(function (h, j) {
            var m = own[j + 1]; if (!m) return;
            if (typeof m.key === 'string') { h.key = m.key || null; h.mine = true; h.any = false; h.tvd = false; }
            if (m.unit) { h.unit = _K().unitOf(m.unit); h.bad = null; h.left = null; h.from0 = 'yours'; }
        });
        H.forEach(function (h) {
            if (h.mine || (h.key && h.key !== 'name')) return;
            var v = _cells(T, h), n = v.map(function (x) { return /^\d{1,2}[.)]?$/.test(x) ? parseInt(x, 10) : NaN; }), up = n.every(function (x, i) { return x === i + 1; }), down = n.every(function (x, i) { return x === n.length - i; });
            if (n.length > 1 && (up || down) && (h.key || !h.words || /^(?:pos|position|item|ref|run|count|csg|index)$/.test(h.words))) h.key = 'no';
        });
        H.forEach(function (h) { var v; if (h.key || h.mine || h.tvd || !RE.sort.test(h.words)) return; v = _cells(T, h); if (v.length && v.every(function (x) { var q = _spec(x, _dcOf(x), null); return _stringish(q) && (q.kind || q.cas) && q.od === null && !q.rem.length; })) { h.key = 'name'; if (!/type|kind|sort|designation|casing|liner/.test(h.words)) h.guess = h.loose = true; } });      // "Purpose", "Class" are asked
        // no heading names the strings: a column whose cells all do is taken for it, and that is asked, unless it has no heading and stands in front. Never one that speaks
        // of the cement or of another string ("Cemented: Surface", "Previous string: Conductor")
        if (!by('name').length) {
            var w0 = H.filter(function (h) { if (h.key || h.mine || h.tvd || h.len || _C().kit.known.test(h.words) || RE.notName.test(h.words)) return false; var v = _cells(T, h); return v.length > 0 && v.every(function (x) { var q = _spec(x, _dcOf(x), null); return _stringish(q) && (q.kind || q.cas); }); })[0];
            if (w0) { w0.key = 'name'; w0.how = 'cells'; if (w0.src || H.slice(0, w0.j).some(function (h) { return h.key !== 'no'; })) w0.guess = w0.loose = true; }
        }
        H.forEach(function (h) {
            if (h.mine) return;
            var v = _cells(T, h), size = v.length > 0 && v.every(function (x) { return _pureSize(x) !== null; });
            if (h.key === 'name' && size) { var k = RE.section.test(h.words) ? 'hole' : 'od'; h.key = k; h.guess = k === 'hole' || !/^(?:casing|csg|liner|string|casing string)$/.test(h.words); }
            else if (!h.key && size && /^(?:(?:nominal|nom) )?(?:diameter|diam|dia)$/.test(h.words) && !by('od').length) { h.key = 'od'; h.guess = h.loose = true; }
            else if (h.key === 'hole' && v.length && !v.some(function (x) { return /\d/.test(x); })) h.key = 'name';
            else if (h.key === 'range' && v.length && !by('name').length && v.every(function (x) { var q = _spec(x, false, null); return !/\d/.test(x) && _stringish(q) && (q.kind || q.cas); })) { h.key = 'name'; h.guess = h.loose = true; }
            else if (h.key === 'toc' && RE.cem.test(h.words)) {      // sacks, a class, a yes: no cement top. A depth, or the word surface, is asked; under "Cement" the word alone is not
                if (h.bad || (h.unit && h.unit.cat !== 'length') || !v.length || !v.every(function (x) { return SURF.test(x) || /^(?:to\s+)?\d/i.test(x) || NOCEM.test(x); }) || !v.some(function (x) { return !NOCEM.test(x); })) h.key = null; else if (h.words !== 'cement' || v.some(function (x) { return /\d/.test(x); })) h.guess = h.loose = true;
            }
        });
        // several columns of names: the one with the words of a casing programme. One that loses gives the casing sizes when nothing else does ("Casing" over 13-3/8" 68# K55
        // beside "Section" over Surface), or adds its words to the name ("Type" over Liner); else it is left out, and that is asked
        var a = by('name'); T.nm = a[0] || null; if (a.length > 1) {
            var pts = a.map(function (h) { var s = 0; _cells(T, h).forEach(function (x) { var q = _spec(x, _dcOf(x), null); s += q.kind || q.two ? 3 : (q.cas ? 2 : (_stringish(q) ? 1 : 0)); }); return h.mine ? 1e9 : s; }), best = pts.indexOf(Math.max.apply(null, pts)), lose = a.filter(function (h, i) { return i !== best; }), sz;
            T.nm = a[best];
            if (!by('od').length) {
                sz = lose.filter(function (h) { var v = _cells(T, h), w = _want(h); return !h.mine && !RE.section.test(h.words) && v.length > 0 && v.every(function (x) { var q = _spec(x, _dcOf(x), w); return q.od !== null && !q.tool && !q.tube; }); });
                if (sz.length > 1) sz = sz.filter(function (h) { return RE.pipe.test(h.words); });
                if (sz.length === 1) { sz[0].key = 'od'; sz[0].guess = !/^(?:casing|csg|liner|string|casing string)s?$/.test(sz[0].words); }
            }
            lose.forEach(function (h) {
                if (h.key !== 'name') return;
                var v = _cells(T, h); if (!h.mine && v.length && v.every(function (x) { var q = _spec(x, false, null); return _stringish(q) && q.rest !== '' && q.od === null && q.wt === null && !q.grade && q.hole_in === null && !q.rem.length && !q.extra.length; })) { h.joined = true; T.join.push(h); } else { h.key = null; h.name2 = true; }
            });
        }
        if (T.unitRow) H.forEach(function (h, j) { var q = T.unitRow[j]; if (q && q.unit && !h.unit && !h.bad) { h.unit = q.unit; h.from0 = 'units row'; } });
    }

    var TOTAL = /^(?:(?:sub|grand)[\s-]*)?totals?\b/i;
    // a table of strings, or the rows of one string? The rows say it: two kinds of string by name, or strings that lie beside each other, are a programme; a tool, or runs end to
    // end, are a tally wherever the tally reader can read them, whatever stands in the headings (a "Casing OD" or a "Hole" column stands in many a tally)
    function _isProg(T, env) {
        var H = T.heads, has = function (k) { return H.some(function (h) { return h.key === k; }); }, word = function (re) { return H.some(function (h) { return (h.key || h.tvd) && re.test(h.words); }); };
        var strong = has('toc') || has('hole') || word(RE.strong), size = word(RE.size), len = H.some(function (h) { return h.len; }), span = has('range') || (has('top') && has('shoe')), od = has('od');
        if (!T.body.length) return strong || size;
        var ks = {}, tools = 0, str = true, n = 0, sized = 0, kinds, w = od ? null : _want(T.nm);
        T.body.forEach(function (r) {
            var t = _nameCell(T, r), q; if (t === '' || TOTAL.test(t)) return;
            q = _spec(t, _dcOf(t), w); n++; if (q.od !== null) sized++;
            if (q.tool || q.tube) tools++; else if (q.open || q.hw) return; else if (!_stringish(q)) str = false; else if (q.kind) ks[q.kind === 'slotted' ? 'liner' : q.kind] = 1;
        });
        if (!T.nm) H.forEach(function (h) { var ho = h.key === 'hole'; if (ho || h.key === 'od') _cells(T, h).forEach(function (x) { var q = _spec(x, _dcOf(x), ho ? null : _want(h)); if (q.kind && (ho ? !q.tool && !q.tube : _stringish(q))) ks[q.kind === 'slotted' ? 'liner' : q.kind] = 1; }); });      // the kinds stand with the sizes
        kinds = Object.keys(ks).length;
        // one depth for each line and no lengths: nothing for the tally reader
        if (!len && !span) {
            if (strong && (od || kinds || sized)) return true;      // the sizes stand with the names, or in a column. A survey with a column "Hole" has neither
            if (tools || !str) return false;
            if ((word(RE.set) && (od || !!T.nm)) || size) return true;
            return n > 0 && kinds > 0 && has('shoe') && (od || sized === n);
        }
        if (kinds > 1) return true;
        if (tools) return false;
        // beside each other: a programme by its headings or its kinds, or where the tally reader has no names to read. Under "Item" it says itself how many strings there are (release 6.1)
        if (span && _beside(T) && (str || kinds || (od && strong))) return strong || size || kinds > 0 || (od && !H.some(function (h) { return h.item; }));
        if (!str && !kinds && T.nm && !RE.pipe.test(T.nm.words)) return false;      // names that are neither strings nor tools ("Reservoir"): only beside each other, or beside others that are strings
        return (strong || size || kinds > 0) && (str || od || sized > 0) && !_tally(T, env);
    }
    // strings that lie beside each other: a top above the end of another one. End to end they are the runs of one string
    function _beside(T) {
        var H = T.heads, col = function (k) { return H.filter(function (h) { return h.key === k; })[0]; }, dc = _mark(T, {}).dc, tj = col('top'), bj = col('shoe'), rj = col('range'), v = function (t) { var x = _nu(t, dc); return x && _fin(x.v) ? x.v : NaN; };
        var a = T.body.map(function (r) { var m; if (tj && bj) { m = _str(r.cs[tj.j]); return [_none(m) || /^[a-z ]+$/i.test(m) ? 0 : v(m), v(_str(r.cs[bj.j]))]; } m = RANGE.exec(_iv(_str(r.cs[rj.j]))); return m ? [v(m[1].trim()), v(m[2].trim())] : [NaN, NaN]; }).filter(function (q) { return _fin(q[0]) && _fin(q[1]); }).sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; });
        return a.some(function (q, i) { return i > 0 && q[0] < a[i - 1][1] - 0.005 * Math.abs(a[i - 1][1]); });
    }
    function _asTally(T, env) { if (T.asT === undefined) { try { T.asT = _C().readTable(T.src, { metric: _metric(env), fmt: env && env.fmt }) || null; } catch (e) { T.asT = null; } } return T.asT; }
    // the tally reader sends a casing programme here, whatever else stands in the table (a riser, tubing beside the casing). Not a survey with a column "Hole"
    function _sent(T, env) { var R = T.heads.some(function (h) { return h.key === 'name' || h.key === 'od'; }) ? _asTally(T, env) : null; return !!R && !R.rows.length && R.issues.length > 0 && R.issues[0].row === 0 && /^This looks like a casing programme/.test(R.issues[0].text); }
    // can the tally reader make rows with lengths of it? Then it is a tally, as in release 6.1. A name it does not know yet is asked there
    function _tally(T, env) {
        var R = _asTally(T, env);
        return !!R && R.rows.length > 0 && R.issues.every(function (q) { return q.row > 0 && /^(?:UNKNOWN_ITEM|AMBIGUOUS)$/.test(q.code); }) && R.rows.every(function (r) { return _fin(r.len_ft); });
    }
    // decided on the text alone: a meaning that was chosen in the table of the columns does not turn a programme into a tally
    function is(text, env) { if (!/\S/.test(String(text == null ? '' : text))) return false; var T; env = _obj(env) ? env : {}; try { T = _table(text, { metric: env.metric, dc: env.dc, fmt: env.fmt }); return !!T && (_isProg(T, env) || _sent(T, env)); } catch (e) { return false; } }

    // ── cells ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    // "8,000 ft" → {v, u: the words behind it, dp: its decimals} | null
    function _nu(t, dc) {
        var m = /^([-+\u2212]?(?:\d[\d.,\s\u00a0\u2009\u202f]*\d|\d|[.,]\d+))\s*(.*)$/.exec(t); if (!m) return null;
        var v = _K().num(m[1], dc), s = m[1].replace(/\s/g, ''), q = s.lastIndexOf(dc ? ',' : '.'); return { v: v, u: m[2].trim(), dp: q < 0 ? 0 : s.length - q - 1, txt: m[1] };
    }
    // the decimal mark: chosen, or seen in any number of the table. A mark with three digits behind it is a decimal one in a diameter (13.375) and one of thousands in
    // a depth: no shoe is set at 2.244
    function _mark(T, env) {
        var K = _K(), H = T.heads, all = [], depth = [], sizes = [];
        T.body.forEach(function (r) { r.cs.forEach(function (x, j) { x = _str(x).replace(/[\u201c\u201d\u2033]/g, '"').replace(/[\u2018\u2019\u2032]/g, "'"); var m = /^[-+\u2212]?(\d[\d.,]*\d|\d)(?=$|\s|[a-z'"#])/i.exec(x); if (!m || /^\d+\/|^\d[\d.,]*[-\/]\d/.test(x) || /\/\d+\//.test(x)) return; all.push(m[1]); var k = H[j] && H[j].key; (/^(?:od|hole)$/.test(k || '') ? sizes : /^(?:top|shoe|toc|range)$/.test(k || '') ? depth : []).push(m[1]); }); });
        var mk = K.decimalMark(all, env); if (mk.how === 'set' || mk.how === 'detected') return mk;
        var s = {}, d = {}; sizes.forEach(function (x) { var m = /^\d{1,4}([.,])\d+$/.exec(x); if (m) s[m[1]] = 1; }); depth.forEach(function (x) { var m = /^\d{1,3}(?:([.,])\d{3})+$/.exec(x); if (m) d[m[1]] = 1; });
        if (Object.keys(s).length === 1) return { dc: !!s[','], how: 'detected' };
        if (!Object.keys(s).length && Object.keys(d).length === 1 && mk.how !== 'mixed') { var app = _F().dc(), one = depth.filter(function (x) { return /^\d{1,3}(?:[.,]\d{3})+$/.test(x); })[0], some = depth.some(function (x) { return /^\d{4,}$/.test(x); }); return { dc: !!d['.'], how: !!d['.'] === app && !some ? 'detected' : 'thousands', one: one }; }      // against the setting of the app, or beside depths such as 2580 that have no mark, it is asked
        return mk;
    }

    // ── the reader ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function read(text, env) {
        env = _obj(env) ? env : {};
        var out = { ok: false, rows: [], cols: [], reading: [], doubts: [], issues: [], lines: [] }, K = _K(), F = _F(), V = _view(env), W = _obj(env.W) ? env.W : {};
        function no(row, code, t) { if (out.issues.length < 40) out.issues.push({ row: row, code: code, text: K ? K.clip(t) : t }); }
        function ask(key, t, say) { K.doubt(out, key, t, say); }
        if (!K || !F || !_S() || !_L()) { no(0, 'UNKNOWN_VERB', 'The reader of the casing programme is not ready yet.'); return out; }
        var T = _table(text, env);
        if (!T) { no(0, 'EMPTY', 'Paste the casing programme with its headings, one line per string: String, Size, Weight, Grade, Hole, Top, Shoe, Cement top.'); return out; }
        var H = T.heads, q = K.q, dep = function (ft) { return V.depth(ft); }, met = _metric(env), pageU = F.unitWord(met ? 'm' : 'ft'), nameU = K.unitName, surf0 = K.surfDepth(W), offsh = _obj(W.ref) && (W.ref.offshore === true || W.ref.water_ft > 0), surfW = offsh ? 'the seabed' : 'ground level', ref = _obj(W.ref) ? W.ref : {};
        function reading() {
            out.reading = K.readingOf(H, T.body.map(function (r) { return r.cs; }), function (h) { return !!h.key; });
            out.cols = H.map(function (h, j) { return { n: j + 1, src: h.src, key: h.key, unit: h.unit ? h.unit.unit : null }; });
        }
        reading();
        if (T.bad) { no(T.bad.line, 'AMBIGUOUS', T.bad.text); return out; }
        if (env.typed) {
            var own = T.above.map(function (l, i) { return [T.aboveAt[i], l]; }).filter(function (x) { try { return _C().parse(x[1], { metric: met }).ok; } catch (e) { return false; } });
            if (own.length) { no(own[0][0], 'AMBIGUOUS', _cap(_lines(own.map(function (x) { return x[0]; }))) + ' (' + q(own[0][1].trim(), 40) + ') above the table ' + (own.length === 1 ? 'is an entry' : 'are entries') + ' of ' + (own.length === 1 ? 'its' : 'their') + ' own, and a casing programme is read alone. Draw the lines above the table first, then the table with "Start from an empty sheet" switched off.'); return out; }
        }
        // the same lines in the paste dialog: one that draws a part of the well with a depth (a string, a liner, open hole, a tool, a plug, a cement top) is refused as there, so that it is
        // never dropped behind a grey line. Titles, dates, units, TD and the depth reference stay lines above the table
        else {
            var part = T.above.map(function (l, i) { return [T.aboveAt[i], l]; }).filter(function (x) { return _entry(x[1], met); });
            if (part.length) { no(part[0][0], 'AMBIGUOUS', _cap(_lines(part.map(function (x) { return x[0]; }))) + ' (' + q(part[0][1].trim(), 40) + ') above the headings ' + (part.length === 1 ? 'is an entry' : 'are entries') + ' of ' + (part.length === 1 ? 'its' : 'their') + ' own, and a casing programme is read alone. Write ' + (part.length === 1 ? 'it' : 'them') + ' into the table, or take ' + (part.length === 1 ? 'it' : 'them') + ' out here and add ' + (part.length === 1 ? 'it' : 'them') + ' to the well afterwards.'); return out; }
        }
        if (!T.body.length) { no(0, 'EMPTY', 'Only a heading row was found: paste the strings below it, one per line.'); return out; }
        var h2 = T.body[0].cs.filter(function (x) { return _str(x) !== ''; }); if (h2.length > 1 && !h2.some(function (x) { return /\d/.test(x); }) && h2.filter(function (x) { return !!_head(x).key; }).length > 1 && !_spec(_nameCell(T, T.body[0]), false, null).kind) { no(T.body[0].n, 'AMBIGUOUS', 'Lines ' + (T.body[0].n - 1) + ' and ' + T.body[0].n + ' are both headings. Write one row of headings, for example: String, Casing size (in), Weight (lb/ft), Grade, Hole size (in), Top (' + (met ? 'm' : 'ft') + '), Shoe (' + (met ? 'm' : 'ft') + '), Cement top (' + (met ? 'm' : 'ft') + ').'); return out; }
        for (var d0 = 0; d0 < T.body.length; d0++) for (var d1 = 0; d1 < H.length; d1++) if (H[d1].key && DITTO.test(_str(T.body[d0].cs[d1]))) { no(T.body[d0].n, 'AMBIGUOUS', 'Line ' + T.body[d0].n + ' has a ditto mark under ' + q(H[d1].src || 'a column', 30) + '. Write the value, for each string its own.'); return out; }
        for (var i = 0; i < T.body.length; i++) { var fi = T.body[i].cs.map(function (x) { return K.feetIn(x); }).filter(Boolean)[0]; if (fi) { no(T.body[i].n, 'BAD_UNIT', fi); return out; } }

        // ── units ──
        var mark = _mark(T, env), dc = mark.dc, ttl = _titleUnit(T), tz = _titleSizes(T.above.join(' ; '));
        if (ttl && ttl.two) { no(0, 'BAD_UNIT', 'The lines above the headings name metres and feet. Write the unit in the headings of the depths.'); return out; }
        H.forEach(function (h) {
            if (!h.key || h.mine && h.from0 === 'yours') return;
            var u = h.unit ? K.asLen(h.unit) : null, w = q(h.src, 40);
            if (DEPTH.test(h.key)) {
                if (h.bad || (u && (u.cat !== 'length' || /^(?:in|mm)$/.test(u.unit)))) no(0, 'BAD_UNIT', 'The unit in the heading ' + w + ' is not one of a depth. Give the depths in metres or in feet.');
                else if (K.factor.test(h.src)) no(0, 'BAD_UNIT', 'The heading ' + w + ' holds a factor. Write the depths in full, in metres or in feet.');
            } else if (/^(?:od|hole)$/.test(h.key) && (h.bad || (h.unit && h.unit.cat !== 'lengthSmall'))) no(0, 'BAD_UNIT', 'The unit in the heading ' + w + ' is not one of a size. Give the sizes in inches or in millimetres.');
        });
        var hd = H.filter(function (h) { return DEPTH.test(h.key || '') && h.datum; })[0], dl = hd ? null : _datumLine(T), dw = hd ? 'The heading ' + q(hd.src, 40) : dl ? 'The line ' + q(dl.line, 60) + ' above the headings' : '';
        if (dl && dl.tvd) no(0, 'TVD_NO_SURVEY', dw + ' says true vertical depths. A string is drawn to a measured depth: give the measured depths.');
        else if (dw && surf0 > EPS && !(dl && dl.soft)) no(0, 'AMBIGUOUS', dw + ' gives depths that do not count from the depth reference of this well, which stands ' + dep(surf0) + ' above ' + surfW + '. Give every depth from the depth reference.');
        else if (dw) ask('datum', dw + ' says where the depths count from. They are stored as they stand, from the depth reference of the well.', 'the depths count from the depth reference');
        if (out.issues.length) return out;
        var known = {}; H.forEach(function (h) { if (DEPTH.test(h.key || '') && h.unit) known[K.asLen(h.unit).unit] = K.asLen(h.unit); });
        T.body.forEach(function (r) { H.forEach(function (h) { if (!DEPTH.test(h.key || '')) return; var x = _nu(_str(r.cs[h.j]), dc), u = x && x.u ? _C().heading('x (' + x.u.replace(/[()\[\]]/g, ' ') + ')').unit : null, w = u ? K.asLen(u) : null; if (w && w.cat === 'length') known[w.unit] = w; }); });
        var sib = Object.keys(known).length === 1 ? known[Object.keys(known)[0]] : null, noUnit = {}, sibs = {}, u0 = null, fromLine = null, uCol = H.filter(function (h) { return h.key === 'unit'; })[0];
        // a depth cell → {ft, res: half of its last digit in ft} | {bad: text}
        function depth(h, t, r) {
            t = _note(t); if (RANGE.test(t) && h.key !== 'range') return { bad: q(t, 24) + ' under ' + q(h.src, 30) + ' is a range. ' + (h.key === 'toc' ? 'Write one depth.' : 'For a top and a bottom in one cell choose Top and shoe for that column in the table of the columns, or give them in two columns.') };
            var pr = /^(.*?\d.*?)\s*[(\[]\s*(\d[\d.,\s]*(?:m|ft|feet|met(?:re|er)s?|'))\s*[)\]]$/i.exec(t), p1, p2, u2;      // 700 m (2297 ft)
            if (pr) { p1 = depth(h, pr[1].trim(), r); p2 = _nu(pr[2].trim(), dc); u2 = p2 ? _C().heading('x (' + p2.u + ')').unit : null; if (p1.bad || !p2 || !_fin(p2.v) || !u2 || u2.cat !== 'length' || Math.abs(p1.ft - u2.toCanon(p2.v)) > p1.res + Math.abs(u2.toCanon(0.5 * Math.pow(10, -p2.dp))) + 0.02) return { bad: q(t, 30) + ' under ' + q(h.src, 30) + ' gives two depths that do not agree.' }; return p1; }
            var x = _nu(t, dc), w = null, from, hq, uT = uCol ? _str(r.cs[uCol.j]) : '';
            if (!x || !_fin(x.v)) return { bad: q(t, 30) + ' under ' + q(h.src, 30) + ' is not a depth.' };
            if (x.u) {
                hq = _C().heading('x (' + x.u.replace(/[()\[\]]/g, ' ') + ')'); w = hq.unit ? K.asLen(hq.unit) : null;
                if (hq.ref === 'tvd' || hq.ref === 'tvdss') return { bad: q(t, 30) + ' under ' + q(h.src, 30) + ' is a true vertical depth. Give the measured depth.' };
                if (!w || w.cat !== 'length' || /^(?:in|mm|cm)$/.test(w.unit) || hq.bad || hq.left || hq.words !== 'x') return { bad: q(t, 30) + ' under ' + q(h.src, 30) + ' is not a depth.' };
                from = 'cells';
            } else if (h.unit) { w = K.asLen(h.unit); from = h.from0 || 'heading'; }
            else if (!_none(uT)) { w = K.asLen(K.unitOf(uT)); from = 'unit column'; if (!w || w.cat !== 'length') return { bad: q(uT, 20) + ' in the unit column is not a unit of depth.' }; }
            else if (ttl && !(ttl.line && env.unitSet)) { w = ttl.unit; from = 'title'; if (ttl.line) fromLine = ttl; }
            else if (env.unitSet) { w = pageU; from = 'yours'; }
            else if (sib) { w = sib; from = 'assumed'; sibs[h.j] = h; }
            else if (Object.keys(known).length > 1) return { bad: 'no unit is given for ' + q(t, 20) + ' under ' + q(h.src, 30) + ', and the other depths are in metres and in feet. Write the unit in the heading.' };
            else { w = pageU; from = 'assumed'; noUnit[h.key] = 1; u0 = w; }
            if (!x.u && h.unit && !_none(uT)) { var cu = K.asLen(K.unitOf(uT)); if (cu && cu.unit !== w.unit) return { bad: 'The heading ' + q(h.src, 30) + ' and the unit column (' + q(uT, 12) + ') say different units.' }; }
            K.mark(h, from, w.unit);
            return { ft: w.toCanon(x.v), res: Math.abs(w.toCanon(0.5 * Math.pow(10, -x.dp))), dp: x.dp, txt: x.txt, unit: w.unit };
        }
        // bare numbers of the size columns share one unit, inches or millimetres: no casing and no hole is 60 in wide, or under 60 mm
        var sizeSaid = { 'in': 0, mm: 0 }, sizeAsk = {};
        function size(h, t, od) {
            var v = _pair(K.nameNums(t, dc)), hm = od ? null : /^([\d.,\/\s-]*\d(?:\s*(?:"|''|in(?:ch(?:es)?)?\.?|mm|cm))?)\s*(?:hole|bit)$/i.exec(v.trim()), n, p, w, x, near; if (hm) v = hm[1].trim();
            var tw = /^(\d+(?:[.,]\d+)?)\s*[(\[]\s*([^()\[\]]*(?:[\/"]|mm|in)[^()\[\]]*)[)\]]$/i.exec(v.trim()), tn = tw ? F.num(tw[1]) : NaN, tp = tw ? F.parseSize(tw[2]) : null; if (tp && _fin(tn) && Math.abs((h.unit ? h.unit.toCanon(tn) : tn > 60 ? tn / 25.4 : tn) - tp.in) <= 0.03) v = tw[2].trim();      // 339.7 (13-3/8")
            n = F.num(v);
            if (!_fin(n)) {
                p = F.parseSize(v.replace(/''/g, '"')); if (!p && !od) { var hs = _spec(t, dc, null); if (!hs.sizes && (hs.od === null) !== (hs.hole_in === null) && hs.wt === null && !hs.grade && !hs.odd.length && !hs.rem.length && !hs.tool && !hs.tube && !hs.open) p = { in: hs.hole_in !== null ? hs.hole_in : hs.od, words: hs }; } if (!p) return { bad: q(t, 30) + ' under ' + q(h.src, 30) + ' is not a size.' };
                x = _nu(v, F.dc()); K.mark(h, 'cells', /mm|cm/i.test(v) ? 'mm' : 'in'); near = od && p.how === 'mm' && x ? K.nearMm(p.in * 25.4) : null; return { in: near !== null ? near : p.in, words: p.words };
            }
            if (h.unit) { w = h.unit.metric ? 'mm' : 'in'; K.mark(h, h.from0 || 'heading', h.unit.unit); }
            else if (tz.dia) { w = tz.dia; K.mark(h, 'title', w); }
            else if (env.unitSet) { w = met ? 'mm' : 'in'; if (n <= 60 && w === 'mm') w = 'in'; else if (n > 60 && w === 'in') w = 'mm'; K.mark(h, 'yours', w); }
            else { w = n > 60 ? 'mm' : 'in'; K.mark(h, 'assumed', w); sizeAsk[od ? 'od' : 'hole'] = 1; sizeSaid[w]++; }
            var inch = h.unit ? h.unit.toCanon(n) : (w === 'mm' ? n / 25.4 : n); if (!(inch >= 1 && inch <= 60)) return { bad: q(t, 30) + ' under ' + q(h.src, 30) + ' cannot be the diameter of a ' + (od ? 'casing' : 'hole') + ' in ' + (w === 'mm' ? 'millimetres' : 'inches') + '. Check the unit.' };
            near = od ? (w === 'mm' ? K.nearMm(n * (h.unit && h.unit.unit === 'cm' ? 10 : 1)) : K.near(K.listed().od, inch)) : null;
            return { in: near !== null ? near : (w === 'mm' ? K.snap64(inch) : inch) };
        }

        // ── one column for each meaning: a second one has to say the same ──
        var by = {}, left = [];
        ['name', 'od', 'wt', 'grade', 'hole', 'top', 'shoe', 'toc', 'range', 'unit', 'no'].forEach(function (k) {
            var a = H.filter(function (h) { return h.key === k && !h.joined; }), what = { od: 'casing size', wt: 'weight', hole: 'hole size', top: 'top', shoe: 'shoe', toc: 'cement top', range: 'top and shoe' }[k];
            if (a.length < 2) { by[k] = a[0] || null; return; }
            var full = function (h) { return _cells(T, h).length; }, mine = a.filter(function (h) { return h.mine; }), per = k === 'wt' ? a.filter(function (h) { return h.unit && h.unit.cat === 'linearMass'; }) : [];
            if (per.length) a = a.filter(function (h) { if (h.mine || !h.unit || h.unit.cat === 'linearMass') return true; h.key = null; h.why = 'its unit is not a weight per length'; left.push(h); return false; });
            a.sort(function (x, y) { return (y.mine ? 1 : 0) - (x.mine ? 1 : 0) || full(y) - full(x) || (x.any ? 1 : 0) - (y.any ? 1 : 0) || (x.unit && x.unit.unit === pageU.unit ? 0 : 1) - (y.unit && y.unit.unit === pageU.unit ? 0 : 1) || x.j - y.j; });
            by[k] = a[0];
            a.slice(1).forEach(function (h) {
                var dif = null; if (what && !(mine.length === 1)) T.body.forEach(function (r) {
                    var x = _str(r.cs[a[0].j]), y = _str(r.cs[h.j]), p, s; if (dif || _none(y)) return; if (_none(x)) { dif = [r.n, 'nothing', y]; return; }
                    if (DEPTH.test(k)) { if (x.toLowerCase() === y.toLowerCase()) return; p = depth(a[0], x, r); s = depth(h, y, r); if (p.bad || s.bad || Math.abs(p.ft - s.ft) > p.res + s.res + 0.02) dif = [r.n, x, y]; }
                    else if (k === 'wt') { p = _nu(x, dc); s = _nu(y, dc); var pu = a[0].unit || F.unitWord('lb/ft'), su = h.unit || F.unitWord('lb/ft'); if (!p || !s || !(Math.abs(pu.toCanon(p.v) - su.toCanon(s.v)) <= 0.02 * pu.toCanon(p.v))) dif = [r.n, x, y]; }
                    else { p = size(a[0], x, k === 'od'); s = size(h, y, k === 'od'); if (p.bad || s.bad || Math.abs(p.in - s.in) > 0.03) dif = [r.n, x, y]; }
                });
                if (dif) no(dif[0], 'AMBIGUOUS', 'Two columns give the ' + what + ' and do not agree: on line ' + dif[0] + ' ' + q(a[0].src, 30) + ' says ' + q(dif[1], 20) + ' and ' + q(h.src, 30) + ' says ' + q(dif[2], 20) + '. Keep one of them, or choose Not used for the other one in the table of the columns.');
                h.key = null; h.twin = !!what && !dif && !mine.length; if (!h.twin) left.push(h);
            });
        });
        if (out.issues.length) { reading(); return out; }
        // true vertical depths only
        if (!by.shoe && !by.range) {
            var tv = H.filter(function (h) { return h.tvd; })[0]; reading();
            if (tv && tv.both) no(0, 'AMBIGUOUS', 'The column ' + q(tv.src, 40) + ' holds two depths in one cell. Give the measured depths of the shoes in a column of their own: Shoe (' + (met ? 'm' : 'ft') + ').');
            else no(0, tv ? 'TVD_NO_SURVEY' : 'NO_DEPTH', tv ? 'The column ' + q(tv.src, 40) + ' gives true vertical depths only. A string is drawn to a measured depth: add a column Shoe with measured depths.' : 'No column gives the shoe depths. Add a column Shoe (' + (met ? 'm' : 'ft') + '), or choose Shoe for the right column in the table of the columns.');
            return out;
        }
        // where a bare number may be the casing size, and its unit: the heading, else the lines above
        var want = function (h, all) { var w = _want(h); if (w && all) w.all = true; if (w && !w.unit && tz.dia) w.unit = F.unitWord(tz.dia); return w; }, wantN = by.od ? null : want(by.name), wantO = want(by.od, true);
        function bare(h, x) {      // a number without an inch mark beside words: "30 conductor", "20"
            if (!x || !x.bare) return;
            if (h.unit) K.mark(h, h.from0 || 'heading', h.unit.unit); else if (tz.dia) K.mark(h, 'title', tz.dia); else if (env.unitSet) K.mark(h, 'yours', x.bare); else { K.mark(h, 'assumed', x.bare); sizeAsk.od = 1; sizeSaid[x.bare]++; }
        }
        if (!by.od && !(by.name && _cells(T, by.name).some(function (x) { return _spec(x, dc, wantN).od !== null; }))) { reading(); no(0, 'NO_TARGET', 'No column gives the casing sizes. Add a column Size (in), or choose Casing size for the right column in the table of the columns.'); return out; }

        // the unit of the weights: its heading, the lines above, chosen in its column, else the listed weights of these sizes say which one it can be, and that is asked
        var wtU = null, wtFrom = null, wtAsk = false;
        if (by.wt) {
            var wc = _cells(T, by.wt), whole = by.wt.bad || by.wt.left && !by.wt.unit || (by.wt.unit && by.wt.unit.cat !== 'linearMass');
            if (whole || (!by.wt.unit && wc.length && wc.every(function (x) { var y = _nu(x, dc), u = y && y.u ? K.unitOf(y.u) : null; return !!u && u.cat !== 'linearMass'; }))) { by.wt.why = 'its unit is not a weight per length'; by.wt.key = null; left.push(by.wt); by.wt = null; }
            else if (by.wt.unit) { wtU = by.wt.unit; wtFrom = by.wt.from0 || 'heading'; } else if (tz.wt) { wtU = tz.wt; wtFrom = 'title'; }
        }

        // ── the lines ──
        var rows = [], noKind = [], noTop = [], holeBad = [], zeroToc = [], wordToc = [], linToc = [], grades = [], numbers = [], extra = [], seen = {}, deep = [], lowLin = [], oddWt = null, hi = [], longs = [], notRun = null, secHole = [], secName = [], pstr = [], oddOd = [], noSea = [], noGl = [], noCas = [], linWord = [], rounded = [], subsea = [];
        var pre = T.body.map(function (r) {      // what stands on each line, before the weights are read
            var c = function (h) { return h ? _str(r.cs[h.j]) : ''; }, x = { r: r, n: r.n, c: c, sp: _spec(by.name ? _nameCell(T, r) : '', dc, wantN), od: null };
            if (by.od && !_none(c(by.od))) { var z = size(by.od, c(by.od), true); if (z.bad) { var s2 = _spec(c(by.od), dc, wantO); if ((s2.od !== null || s2.hole_in !== null) && !s2.tool && !s2.tube) { x.sp2 = s2; x.od = s2.od; if (s2.bare) bare(by.od, s2); else K.mark(by.od, 'cells', 'in'); } else x.badOd = z.bad; } else x.od = z.in; }
            if (x.od === null && !x.badOd && by.od && x.sp.od !== null && by.name && RE.section.test(by.name.words) && !x.sp.cas) { x.sp.hole_in = x.sp.od; x.sp.od = null; }
            if (x.od === null && !x.badOd) { x.od = x.sp.od; bare(by.name, x.sp); }
            var nz = x.od === null ? null : _nearSz(x.od), nn = x.sp.od === null ? null : _nearSz(x.sp.od); if (nn !== null) x.sp.od = nn; if (nz !== null) { rounded.push([r.n, by.od && !_none(c(by.od)) ? c(by.od) : x.sp.text, nz]); x.od = nz; }
            return x;
        });
        if (by.wt && !wtU) {
            var n2 = { lb: 0, kg: 0 }; pre.forEach(function (x) { var y = _nu(x.c(by.wt), dc); if (!y || y.u || !_fin(y.v) || x.od === null) return; K.listed().wt.forEach(function (w) { if (Math.abs(w[0] - x.od) > 0.01) return; if (Math.abs(y.v - w[1]) <= 0.012 * w[1]) n2.lb++; if (Math.abs(y.v / KGM - w[1]) <= 0.012 * w[1]) n2.kg++; }); });
            var cu0 = {}; _cells(T, by.wt).forEach(function (x) { var y = _nu(x, dc), u = y && y.u ? K.unitOf(y.u) : null; if (u && u.cat === 'linearMass') cu0[u.unit] = 1; });      // the other cells of the column have one
            wtU = F.unitWord(Object.keys(cu0).length === 1 ? Object.keys(cu0)[0] : n2.lb !== n2.kg ? (n2.kg > n2.lb ? 'kg/m' : 'lb/ft') : (met ? 'kg/m' : 'lb/ft')); wtFrom = 'assumed';
        }
        pre.forEach(function (x) {
            var n = x.n, c = x.c, sp = x.sp, s2 = x.sp2, who = sp.text ? q(sp.text, 40) : (x.od !== null ? F.sizeName(x.od) : 'this line'), hole = null, y, bad = out.issues.length;
            var shoeT = c(by.shoe), topT = c(by.top), tocT = _note(c(by.toc)), top = null, shoe = null, toc = null, surf = false, stated = false, kd = _merge(sp, s2), kind, two;
            var hT = by.top || by.range, hS = by.shoe || by.range, ivT = _iv(c(by.range)), R = by.range ? RANGE.exec(ivT) : null, hu, cas = sp.cas || (s2 && s2.cas), pipeH = RE.pipe.test((by.od || by.name || { words: '' }).words);
            if (TOTAL.test(sp.text)) { left.push({ row: n, src: sp.text }); return; }
            // what is no casing string
            if (sp.tool || (s2 && s2.tool)) return no(n, 'BAD_KIND', 'Line ' + n + ' is a tool (' + q(sp.text, 40) + '), and a casing programme has one line for each string. Leave that line out of the table, and add the tool to its string in the tally.');
            // "Production string" over a size of the tubing table is what a typed line makes tubing of
            if (sp.pstr && !cas && !pipeH && x.od !== null) { if (x.od <= 4.5 + EPS) sp.tube = true; else pstr.push(n); }
            if (sp.tube) return no(n, 'BAD_KIND', 'Line ' + n + ' (' + q(sp.text, 40) + ') is no casing: a casing programme holds casing and liners. Leave that line out' + (/\b(?:screens?|risers?)\b/i.test(sp.text) ? '.' : ', and write it as a line of its own, for example: tubing ' + (x.od !== null ? _zTxt(x.od) : '3-1/2"') + ' to ' + at(shoeT, met ? '2900 m' : '9500 ft', x.r) + '.'));
            // the hole: its column, and a size that the name or the size cell calls one
            if (by.hole && !_none(c(by.hole))) { y = size(by.hole, c(by.hole), false); if (y.bad) { var hs = _spec(c(by.hole), dc, null); return (hs.open || hs.hw) && (x.od === null || !/\d/.test(c(by.hole))) ? no(n, 'NO_TARGET', bare0(n, hs.hole_in !== null ? hs.hole_in : hs.od !== null ? hs.od : x.od, shoeT, x.r, hs.open ? null : hs.kind)) : no(n, 'BAD_NUMBER', 'Line ' + n + ': ' + y.bad); } hole = y.in; if (y.words) kd = _merge(kd, y.words); }
            kind = kd.kind; two = kd.two;
            var said = [sp.hole_in, s2 ? s2.hole_in : null].filter(_fin); hu = hole === null ? said : [hole].concat(said);
            if (hu.some(function (v) { return Math.abs(v - hu[0]) > 0.03; })) return no(n, 'AMBIGUOUS', 'Line ' + n + ' (' + who + ') gives two sizes of the hole: ' + _and(hu.map(function (v) { return F.sizeName(v); }).filter(function (v, i, a) { return a.indexOf(v) === i; })) + '. Correct one of them.');
            if (hole === null && said.length) { hole = said[0]; if (sp.section || (s2 && s2.section)) secHole.push([n, hole]); }
            if (hole === null && by.od && x.od !== null && sp.od !== null && sp.hw && !sp.open && sp.od > x.od + 0.02) { hole = sp.od; sp.od = null; secHole.push([n, hole]); }      // "8-1/2" liner hole" beside 7: the larger one is the hole
            // the depths of the line: an interval gives them, or has to say the same as the columns Top and Shoe
            if (by.range && !by.shoe) { if (R) { topT = R[1]; shoeT = R[2]; if (!/[a-z']/i.test(topT)) topT += ' ' + ((/[a-z']+$/i.exec(shoeT) || [''])[0]); topT = topT.trim(); hT = by.range; } else shoeT = ivT; }
            else if (by.range && !_none(ivT)) {
                if (!R) return no(n, 'AMBIGUOUS', 'Line ' + n + ': ' + q(ivT, 24) + ' under ' + q(by.range.src, 30) + ' is not a top and a bottom. Write it like 0 - 2500, or choose Not used for that column in the table of the columns.');
                var i1 = R[1].trim() + (/[a-z']/i.test(R[1]) ? '' : ' ' + ((/[a-z']+$/i.exec(R[2].trim()) || [''])[0])), iv = [[i1.trim(), topT, by.top, 'top'], [R[2].trim(), shoeT, by.shoe, 'shoe']], ne = null;
                iv.forEach(function (v) { var a, b; if (ne || !v[2] || _none(v[1])) return; a = depth(by.range, v[0], x.r); b = SURF.test(v[1]) ? { ft: 0, res: 0 } : depth(v[2], v[1], x.r); if (!a.bad && !b.bad && Math.abs(a.ft - b.ft) > a.res + b.res + 0.02) ne = v; });
                if (ne) return no(n, 'AMBIGUOUS', 'Line ' + n + ': ' + q(ivT, 24) + ' under ' + q(by.range.src, 30) + ' and the ' + ne[3] + ' ' + q(ne[1], 16) + ' under ' + q(ne[2].src, 30) + ' do not agree. Keep one of them, or choose Not used for the other one in the table of the columns.');
                if (_none(topT)) { topT = i1.trim(); hT = by.range; }
            }
            // a hole is no string. "Surface hole" can also name the section that a casing is run in, when the casing size stands under a heading that says casing, or beside the hole
            var opn = sp.open || (s2 && s2.open), hw = opn || sp.hw || (s2 && s2.hw), inHole = hw && !opn && !!by.od && x.od !== null && ((hole !== null && hole > x.od + EPS) || ((pipeH || (s2 && s2.cas)) && _usual(x.od, kind, true)));
            if ((((sp.hw && sp.cas) || (s2 && s2.hw && s2.cas)) && !inHole) || (opn && cas)) return no(n, 'AMBIGUOUS', 'Line ' + n + ' (' + who + ') speaks of a casing and of a hole. Write the casing here, with the hole in a column Hole, and an open hole as a line of its own, for example: open hole 8-1/2" to ' + (met ? '3300 m' : '10800 ft') + '.');
            if ((hw && !inHole) || (hole !== null && x.od === null && !x.badOd && !cas && (said.length || (!kind && (by.od || sp.text === ''))))) {
                y = hole !== null ? hole : x.od;
                return no(n, 'NO_TARGET', bare0(n, y, shoeT, x.r, hw && !opn && y !== hole ? kind : null));
            }
            if (hw && hole === null) secName.push([n, sp.hw ? sp.text : s2.text, x.od]);
            if (x.badOd) return no(n, 'BAD_NUMBER', 'Line ' + n + ': ' + x.badOd);
            if (/^(?:well\s+)?(?:td|total\s+depth)\b/i.test(sp.text) && !cas && !kind) { y = at(shoeT, '', x.r); return no(n, 'NO_TARGET', 'Line ' + n + ' (' + who + ') is the total depth and no casing. Leave it out here' + (y ? ', and write a line of its own: ' + (x.od !== null ? 'open hole ' + _zTxt(x.od) + ' to ' : 'td ') + y : '') + '.'); }
            if (x.od === null) return no(n, 'NO_TARGET', 'Line ' + n + ' (' + who + ') has no casing size.');
            // "Surface 17-1/2"" under Section, beside the casing size: the size of the section is the hole
            if (by.od && sp.od !== null && Math.abs(sp.od - x.od) > 0.02 && by.name && RE.section.test(by.name.words) && (hole === null ? sp.od > x.od : Math.abs(hole - sp.od) <= 0.03)) { if (hole === null) { hole = sp.od; secHole.push([n, hole]); } }
            else if (by.od && sp.od !== null && Math.abs(sp.od - x.od) > 0.02) return no(n, 'AMBIGUOUS', 'Line ' + n + ': the name says ' + F.sizeName(sp.od) + ' and the column ' + q(by.od.src, 30) + ' says ' + F.sizeName(x.od) + '. Correct one of them.');
            if (sp.sizes || (s2 && s2.sizes)) return no(n, 'AMBIGUOUS', 'Line ' + n + ' (' + q((s2 && s2.sizes ? s2 : sp).text, 40) + ') names two sizes. Write one line for each string, with one size.');
            if (two) return no(n, 'AMBIGUOUS', 'Line ' + n + ' (' + who + ') names two kinds of string. Write one of conductor, surface, intermediate, production, liner or tie-back.');
            var lin = kind === 'liner' || kind === 'slotted', what = _cap(kind ? PHRASE[kind] : 'casing') + ' ' + F.sizeName(x.od) + ' (line ' + n + ')';
            // the shoe
            if (_none(shoeT)) return no(n, 'NO_DEPTH', what + ' has no shoe depth.');
            y = depth(hS, shoeT, x.r); if (y.bad) return no(n, 'BAD_NUMBER', 'Line ' + n + ': ' + y.bad); shoe = y.ft; three3(n, y);
            var tol = y.res + 0.02, dn = [sp.deep, s2 ? s2.deep : ''].filter(function (t) { var d = t ? depth(hS, t, x.r) : null; return d && (d.bad || Math.abs(d.ft - shoe) > d.res + tol); })[0];      // a depth beside the name or the size has to be that of the shoe
            if (dn) return no(n, 'AMBIGUOUS', 'Line ' + n + ' (' + q((s2 && s2.deep ? s2 : sp).text, 40) + ') gives another depth, ' + q(dn, 16) + ', than the shoe under ' + q(hS.src, 30) + '. Write the depths in columns of their own.');
            // the top
            if (sp.wts || (s2 && s2.wts)) return no(n, 'AMBIGUOUS', 'Line ' + n + ' (' + q((s2 && s2.wts ? s2 : sp).text, 40) + ') names two weights. For two weights in one string keep one line here, and enter the second pipe in the tally of that string.');
            if (hT && !_none(topT) && !/^(?:at\s+)?(?:surface|surf\.?|well\s?head)$/i.test(topT)) { y = depth(hT, topT, x.r); if (y.bad) return no(n, 'BAD_NUMBER', 'Line ' + n + ': ' + y.bad); top = y.ft; stated = true; three3(n, y); }
            if (offsh && /well\s?head/i.test(c(hT)) && !(top > EPS)) subsea.push(n);      // a wellhead can stand on the seabed
            if (!stated && lin) return no(n, 'NO_DEPTH', _cap(PHRASE[kind]) + ' ' + F.sizeName(x.od) + ' (line ' + n + '): give its top, the depth where it hangs' + (hT ? '' : ', in a column Top') + '. Without it the liner would be drawn from the surface.');
            if (!stated) { top = 0; if (hT && _none(topT) && !/\b(?:liner|tol|hanger)\b/.test(hT.words)) noTop.push([n, x]); }      // "Liner top" says nothing of a casing
            if (top < 0 || shoe < 0) return no(n, 'OUT_OF_RANGE', what + ': a depth is 0 or more.');
            if (shoe > MAX_FT || top > MAX_FT) return no(n, 'OUT_OF_RANGE', what + ' would end at ' + dep(Math.max(shoe, top)) + ', deeper than ' + dep(MAX_FT) + '. Check the unit and the decimal mark of the depths.');
            if (!(shoe > top + EPS)) return no(n, 'BAD_ORDER', what + ': the shoe (' + dep(shoe) + ') is not below the top (' + dep(top) + ').');
            // the cement top: a depth, or the word surface, which stays a word
            if (by.toc && !_none(tocT)) {
                if (SURF.test(tocT)) {
                    // the seabed is not at the rig floor: without its depth no cement top is stored, and that is asked. "Surface" alone is 0 where no reference is entered (plan 8.1)
                    if ((/sea|mud/i.test(tocT) && !(ref.water_ft > 0 && _fin(ref.elev_ft))) || (offsh && !(surf0 > EPS))) noSea.push([n, tocT]);
                    else { surf = true; if (/ground|\bgl\b/i.test(tocT) && !(surf0 > EPS) && !(_fin(ref.elev_ft) && _fin(ref.gl_ft))) noGl.push([n, tocT]); }
                }
                else if (/^(?:to\s+|at\s+)?(?:the\s+)?(?:tol|liner top|top of (?:the )?liner)$/i.test(tocT) && lin) toc = top;
                else if (NOCEM.test(tocT)) wordToc.push([n, tocT]);
                else { y = depth(by.toc, tocT, x.r); if (y.bad) return no(n, 'BAD_NUMBER', 'Line ' + n + ': ' + y.bad); toc = y.ft; three3(n, y); if (toc < 0) return no(n, 'OUT_OF_RANGE', what + ': the cement top (' + q(tocT, 16) + ') stands above the depth reference. For cement to surface write the word surface.'); if (toc < surf0 - EPS && !lin) { zeroToc.push([n, toc]); surf = true; toc = null; } }
            }
            if (surf && lin) linToc.push(n);
            var end = surf ? Math.max(surf0, top) : toc;
            if (surf0 > EPS && shoe <= surf0 + EPS) { if (end !== null) return no(n, 'OUT_OF_RANGE', what + ' ends at ' + dep(shoe) + ', above ' + surfW + ' at ' + dep(surf0) + ', so it has no cement. Check the depth, or the depth reference of the well.'); hi.push([n, null, shoe]); }
            if (end !== null && end > shoe + EPS) return no(n, 'OUT_OF_RANGE', what + ': the cement top (' + dep(end) + ') is below the shoe (' + dep(shoe) + ').');
            if (end !== null && end < top - EPS) return no(n, 'OUT_OF_RANGE', what + ': the cement top (' + dep(end) + ') is above the top of the string (' + dep(top) + ').');
            // the weight and the grade: their columns, else the name
            var wt = null, wk = false, wtT = by.wt && !_none(c(by.wt)) ? c(by.wt) : '', gW = '';
            for (var ww = wtT.split(/\s+/), wl0; ww.length > 1; ) { wl0 = ww[ww.length - 1].replace(/^[,;\/]+|[,;]+$/g, ''); if (CON.test(wl0)) extra.push([n, wl0]); else if (!gW && GR.test(wl0)) gW = wl0; else break; ww.pop(); wtT = ww.join(' ').replace(/[,;\s]+$/, ''); }      // "47# L-80"
            var wp = /^(.*?\d.*?)\s*[(\[]\s*([\d.,]+\s*(?:kgs?\s*\/\s*m|lbs?\s*\/\s*ft|ppf|#))\s*[)\]]$/i.exec(wtT), wa = wp ? _nu(wp[1].trim(), dc) : null, wb = wp ? _nu(wp[2].trim(), dc) : null, ua = wa ? (wa.u ? K.unitOf(wa.u) : wtU) : null, ub = wb ? K.unitOf(wb.u) : null;      // 68 lb/ft (101.2 kg/m)
            if (ua && ub && ua.cat === 'linearMass' && ub.cat === 'linearMass' && Math.abs(ua.toCanon(wa.v) - ub.toCanon(wb.v)) <= 0.02 * ua.toCanon(wa.v)) wtT = wp[1].trim();
            y = wtT ? _nu(wtT, dc) : null;
            if (wtT) {
                var w1 = y && y.u ? K.unitOf(y.u) : wtU; if (!y || !_fin(y.v) || !(y.v > 0) || !w1 || w1.cat !== 'linearMass') return no(n, 'BAD_NUMBER', 'Line ' + n + ': ' + q(c(by.wt), 24) + ' under ' + q(by.wt.src, 30) + ' is not a weight per length.');
                K.mark(by.wt, y.u ? 'cells' : wtFrom, w1.unit); if (!y.u && wtFrom === 'assumed') wtAsk = true; wt = w1.toCanon(y.v); wk = !!w1.metric;
            }
            [sp, s2].forEach(function (s) { if (!s || s.wt === null) return; if (wt === null) { wt = s.wt; wk = s.wtKg; } else if (Math.abs(wt - s.wt) > 0.02 * wt) no(n, 'AMBIGUOUS', 'Line ' + n + ' gives two weights: ' + _num(Math.round(s.wt * 100) / 100) + ' and ' + _num(Math.round(wt * 100) / 100) + ' lb/ft. Correct one of them.'); });
            if (wt !== null && wk) { var wl = K.listed().wt.filter(function (w) { return Math.abs(w[0] - x.od) <= 0.002 && Math.abs(w[1] - wt) <= 0.01 * w[1]; }).sort(function (a, b) { return Math.abs(a[1] - wt) - Math.abs(b[1] - wt); })[0]; if (wl) wt = wl[1]; }
            if (wt !== null) { var ps = _L().pipeSpec(x.od, wt, 'casing'); if (ps && ps.key) wt = ps.wt_ppf; }      // 47.04 lb/ft is the 47 lb/ft of the pipe table, as in a typed line
            var ls = K.listed().wt.filter(function (w) { return Math.abs(w[0] - x.od) <= 0.01; }).map(function (w) { return w[1]; });
            if (wt !== null && !oddWt && (wt > 2.673 * x.od * x.od || wt < 0.16 * 10.69 * x.od || (ls.length && (wt > 1.6 * Math.max.apply(null, ls) || wt < 0.6 * Math.min.apply(null, ls))))) oddWt = [n, wt, x.od];
            var gT = by.grade && !_none(c(by.grade)) ? K.norm(c(by.grade)) : (gW || sp.grade || (s2 && s2.grade) || ''), g = _grade(gT); if (g.odd || (gT && (!/[a-z]/i.test(gT) || !/\d/.test(gT)))) grades.push([n, gT, g.text]);
            var gO = [sp.grade, s2 && s2.grade, gW].filter(function (x) { return x && _grade(x).text !== g.text; })[0]; if (gO) return no(n, 'AMBIGUOUS', 'Line ' + n + ' gives two grades: ' + q(gO, 16) + ' and ' + q(gT, 16) + '. Correct one of them.');
            if (out.issues.length > bad) return;
            // what is asked, line by line
            if (!lin && kind !== 'tieback') H.forEach(function (h) { var t = _str(x.r.cs[h.j]); if (!h.key && !h.tvd && !h.len && !RE.notName.test(h.words) && /(?:^|[^a-z])(?:liners?|lnr|tie-?\s?back)(?![a-z])/i.test(t) && !linWord.some(function (w) { return w[0] === n; })) linWord.push([n, t, h.src || 'column ' + (h.j + 1), kind]); });
            var nr = K.notRun.exec(x.r.cs.join(' | ')); if (nr) notRun = notRun || [n, nr[0]];
            if (!kind) noKind.push([n, x]); else if (sp.odd.length && !cas && !pipeH && !/^(?:conductor|liner|slotted|tieback)$/.test(kind)) noCas.push([n, sp.text]);
            [sp, s2].forEach(function (s) { if (!s) return; if (s === s2 ? s.rem.length : s.nums.length) { if (s === s2) no(n, 'AMBIGUOUS', 'Line ' + n + ': ' + q(s.rem.join(' '), 16) + ' in ' + q(s.text, 40) + ' is not understood. Write the size alone, and the weight in a column of its own.'); else numbers.push([n, s.nums.join(' '), s.text]); } var ex = s.extra.concat(s === s2 ? s.rest.split(' ').filter(function (w) { return s.odd.indexOf(w.toLowerCase()) !== -1 && !/^(?:od|nominal|nom|in|inch)$/i.test(w); }) : []); if (ex.length) extra.push([n, ex.join(' ')]); });
            if (hole !== null && hole <= x.od + EPS) holeBad.push([n, hole, x.od]);
            else if (hole === null && !_usual(x.od, kind, cas || pipeH)) oddOd.push([n, x.od]);
            if (lin && top <= Math.max(HEAD_MAX, surf0)) lowLin.push([n, top]); else if (!lin && kind !== 'tieback' && top > surf0 + HEAD_MAX) deep.push([n, top, x.od]);
            var k0 = kind || 'production', nm = _nameOf(kd, kind), id = k0 + '|' + Math.round(x.od * 1000);
            if (nm.length > MAX_NAME) { longs.push([n, nm]); nm = nm.slice(0, MAX_NAME).trim(); }
            if (seen[id]) return no(n, 'AMBIGUOUS', 'Lines ' + seen[id] + ' and ' + n + ' are both ' + PHRASE[k0] + ' of ' + F.sizeName(x.od) + ', and a programme has one line for each string. For two weights in one string keep one line here, and enter the second pipe in the tally of that string.');
            seen[id] = n;
            rows.push({ line: n, kind: k0, name: nm || (kind ? NAME[kind] : F.sizeName(x.od) + ' casing'), od_in: x.od, wt_ppf: wt, grade: g.text, hole_in: hole, top_ft: top, topStated: stated, shoe_ft: shoe, toc_ft: surf ? null : toc, tocSurface: surf, _plain: !kind && !nm, _named: !!nm, _m: (h_unit(hS, x.r, shoeT) === 'm') });
        });
        // the words for a line with a hole and no casing: the open hole as a typed line that reads, and how a casing would have to be written (kind: the words name one)
        function bare0(n, y, t, r, kind) { var d = at(t, '', r); return 'Line ' + n + ' has a hole and no casing. Leave it out of the table and write the open hole as a line of its own' + (y !== null && d ? ': open hole ' + _zTxt(y) + ' to ' + d : ', for example: open hole ' + (y !== null ? _zTxt(y) : '8-1/2"') + ' to ' + (met ? '3300 m' : '10800 ft')) + '.' + (kind ? ' For a casing write ' + PHRASE[kind] + (/casing|liner/.test(PHRASE[kind]) ? '' : ' casing') + ' as its name.' : ''); }
        function at(t, or, r) { var y = _none(t) ? null : depth(by.shoe || by.range, t, r); return y && !y.bad ? _dTxt(y.ft, y.unit === 'm') : or; }      // the depth of the shoe cell for a line that is offered, when it reads
        function three3(n, y) { if (y.dp === 3 && /^\d{1,3}[.,]\d{3}$/.test(y.txt)) hi.push([n, y.txt]); }
        function h_unit(h, r, t) { var y = depth(h, t, r); return y.unit; }
        reading();
        // widest first; of two strings with one size the one that starts higher
        rows.sort(function (a, b) { return b.od_in - a.od_in || a.top_ft - b.top_ft || a.shoe_ft - b.shoe_ft; });
        // two lines with one name (two intermediate casings): the size tells them apart
        rows.forEach(function (r) { if (rows.filter(function (p) { return p.name.toLowerCase() === r.name.toLowerCase(); }).length > 1) r._twin = true; });
        rows.forEach(function (r) { if (r._twin) { r.name = (F.sizeName(r.od_in) + ' ' + (r._named ? r.name : (r._plain ? 'casing' : PHRASE[r.kind]))).slice(0, MAX_NAME).trim(); r._named = true; } });
        var tell = function (r) { return r.name + (r.name.indexOf(F.sizeName(r.od_in)) === -1 ? ' ' + F.sizeName(r.od_in) : ''); };

        // ── what was taken for granted ──
        if (mark.how === 'thousands') ask('dc', 'Depths such as ' + q(mark.one, 12) + ' were read with a mark for the thousands, as ' + mark.one.replace(/[.,]/g, '') + '. If that is wrong write them without the mark' + (env.typed ? '.' : ', or choose the decimal mark.'), 'the depths have a mark for the thousands');
        if (mark.how === 'ambiguous' || mark.how === 'mixed') ask('dc', 'The numbers were read with a decimal ' + (dc ? 'comma' : 'point') + '. ' + (env.typed ? 'Write them the other way' : 'Choose the other decimal mark') + ' if that is wrong.', 'the numbers have a decimal ' + (dc ? 'comma' : 'point'));
        var three = hi.filter(function (x) { return x[1]; }); if (three.length && mark.how !== 'set') ask('dc', 'The other numbers have a decimal ' + (dc ? 'comma' : 'point') + ', so ' + q(three[0][1], 16) + ' (line ' + three[0][0] + ') was read with three decimals. Is that depth right?', 'the depths have a decimal ' + (dc ? 'comma' : 'point'));
        if (u0) ask('unit', 'No unit was given for the depths' + (noUnit.toc ? ' and the cement tops' : '') + ': they are read in ' + nameU(u0.unit) + '.' + (u0.unit === 'ft' && (sizeSaid.mm || (wtU && wtU.metric) || H.some(function (h) { return /^(?:od|hole)$/.test(h.key || '') && h.unit && h.unit.metric; })) ? ' The ' + (wtU && wtU.metric ? 'weights are in kg/m' : 'sizes are in millimetres') + ': are the depths in metres?' : ''), 'depths are in ' + nameU(u0.unit));
        if (fromLine) ask('unitLine', 'The unit ' + nameU(fromLine.unit.unit) + ' for the depths comes from the line ' + q(fromLine.line.trim(), 60) + ' above the headings.', 'depths are in ' + nameU(fromLine.unit.unit));
        if (Object.keys(sibs).length) ask('unit2', 'No unit was given for ' + _and(Object.keys(sibs).map(function (j) { return q(sibs[j].src, 30); })) + ': read in ' + nameU(sib.unit) + ', as the other depths are.', 'all depths are in ' + nameU(sib.unit));
        H.forEach(function (h) { if (DEPTH.test(h.key || '') && h.unit && ttl && !ttl.line && h.from0 !== 'yours' && K.asLen(h.unit).unit !== ttl.unit.unit) ask('ttlU', 'The lines above the headings say ' + nameU(ttl.unit.unit) + ', and the heading ' + q(h.src, 30) + ' says ' + nameU(K.asLen(h.unit).unit) + ': ' + nameU(K.asLen(h.unit).unit) + ' are used.', 'depths are in ' + nameU(K.asLen(h.unit).unit)); });
        if (Object.keys(sizeAsk).length) ask('size', 'No unit was given for the sizes of the ' + (sizeAsk.od && sizeAsk.hole ? 'casing and the hole' : sizeAsk.hole ? 'hole' : 'casing') + ': they are read in ' + (sizeSaid.mm && sizeSaid['in'] ? 'inches up to 60 and in millimetres above' : sizeSaid.mm ? 'millimetres' : 'inches') + '.', 'sizes are in ' + (sizeSaid.mm && sizeSaid['in'] ? 'inches and millimetres as shown' : sizeSaid.mm ? 'millimetres' : 'inches'));
        if (wtAsk) ask('wt', 'No unit was given for the weights: they are read in ' + wtU.unit + '.', 'weights are in ' + wtU.unit);
        H.forEach(function (h) { if (h.key === 'shoe' && h.any && !h.mine) ask('depth', 'The column ' + q(h.src, 30) + ' says neither shoe nor setting depth: it is read as the depth of the shoe.', q(h.src, 24) + ' is the shoe depth'); });
        var gs = H.filter(function (h) { return h.guess && h.key; }); if (gs.length) { var mean = function (h) { return (KEYS.filter(function (k) { return k[0] === h.key; })[0] || ['', h.key])[1].toLowerCase(); }; ask('cols', gs.map(function (h) { return 'The heading ' + q(h.src, 30) + (h.loose ? ' is read as ' : ' stands over sizes: read as ') + mean(h); }).join('; ') + '.', q(gs[0].src, 24) + ' is the ' + mean(gs[0])); }
        if (noKind.length) ask('kind', 'No word says what kind of string ' + _lines(noKind.map(function (x) { return x[0]; })) + (noKind.length === 1 ? ' is' : ' are') + ' (' + noKind.slice(0, 6).map(function (x) { var t = x[1].sp.whole; return (t ? q(t, 20) + ' ' : '') + F.sizeName(x[1].od); }).join(', ') + '): read as production casing. For another kind write conductor, surface, intermediate or liner in the table.', _lines(noKind.map(function (x) { return x[0]; })) + (noKind.length === 1 ? ' is' : ' are') + ' production casing');
        if (subsea.length) ask('topWh', 'Under the top ' + _lines(subsea) + (subsea.length === 1 ? ' says' : ' say') + ' wellhead: read as ' + dep(0) + ', the surface. For a wellhead at the seabed write its depth.', 'the wellhead is at ' + dep(0));
        if (noTop.length) ask('top', 'No top is given on ' + _lines(noTop.map(function (x) { return x[0]; })) + ': read from the surface, as a casing without a top.', _lines(noTop.map(function (x) { return x[0]; })) + (noTop.length === 1 ? ' starts' : ' start') + ' at the surface');
        var ln = function (a) { return _lines(a.map(function (x) { return Array.isArray(x) ? x[0] : x; })); }, szs = function (a) { return a.slice(0, 4).map(function (x) { return F.sizeName(x[1]) + ' (line ' + x[0] + ')'; }).join(', '); };
        if (secHole.length) ask('holeName', 'A size that stands with the words of a section is read as the hole: ' + szs(secHole) + '.', 'the hole sizes are right');
        if (secName.length) ask('inHole', _cap(ln(secName)) + ' (' + q(secName[0][1], 30) + ') ' + (secName.length === 1 ? 'speaks' : 'speak') + ' of a hole, with ' + F.sizeName(secName[0][2]) + ' under ' + q(by.od.src, 30) + ': read as the casing in that hole.', ln(secName) + (secName.length === 1 ? ' is casing' : ' are casing'));
        if (noCas.length) ask('words', _cap(ln(noCas)) + ' (' + q(noCas[0][1], 40) + ') ' + (noCas.length === 1 ? 'does' : 'do') + ' not say casing: read as the casing with that name.', ln(noCas) + (noCas.length === 1 ? ' is casing' : ' are casing'));
        if (linWord.length) ask('linWord', linWord.slice(0, 2).map(function (w) { return 'Line ' + w[0] + ' says ' + q(w[1], 40) + ' under ' + q(w[2], 24); }).join(', ') + ', and that column is not read: ' + (linWord.length === 1 ? 'the string is ' : 'the strings are ') + 'stored as casing. For a liner write the word liner in its name, and give its top.', ln(linWord) + (linWord.length === 1 ? ' is casing, no liner' : ' are casing, no liners'));
        if (pstr.length) ask('pstr', _cap(ln(pstr)) + (pstr.length === 1 ? ' says' : ' say') + ' "Production string", which can also be the tubing: read as production casing.', ln(pstr) + (pstr.length === 1 ? ' is casing' : ' are casing'));
        var tub = function (x) { return x[1] < 4.45 && _usual(x[1], 'liner', true); }, odL = oddOd.filter(function (x) { return !tub(x); }), odS = oddOd.filter(tub);
        if (rounded.length) ask('odNear', 'No casing has ' + (rounded.length === 1 ? 'this size' : 'these sizes') + ', so the nearest one is taken: ' + rounded.slice(0, 4).map(function (x) { return q(x[1], 20) + ' (line ' + x[0] + ') is read as ' + F.sizeName(x[2]); }).join(', ') + '.', 'the nearest casing ' + (rounded.length === 1 ? 'size is' : 'sizes are') + ' meant');
        if (odL.length) ask('odSize', (odL.length === 1 ? 'This is no usual casing size: ' : 'These are no usual casing sizes: ') + szs(odL) + '. Is it the casing, and not the hole?', 'the casing sizes are right');
        if (odS.length) ask('odSmall', (odS.length === 1 ? 'This is a size of tubing: ' : 'These are sizes of tubing: ') + szs(odS) + ', read as casing.', ln(odS) + (odS.length === 1 ? ' is casing' : ' are casing'));
        if (holeBad.length) ask('hole', 'The hole is not wider than the casing: ' + holeBad.slice(0, 3).map(function (x) { return F.sizeName(x[2]) + ' casing in a hole of ' + F.sizeName(x[1]) + ' (line ' + x[0] + ')'; }).join(', ') + '. Are the hole and the casing size the other way round?', 'the hole and casing sizes are right');
        var str = rows.filter(function (r) { return r.kind !== 'tieback'; }).slice().sort(function (a, b) { return a.shoe_ft - b.shoe_ft || b.od_in - a.od_in; }), wrong = [];
        str.forEach(function (r, k) { var o = k ? str[k - 1] : null; if (o && r.od_in >= o.od_in - 0.002 && r.shoe_ft > o.shoe_ft + EPS) wrong.push(tell(r) + ' (line ' + r.line + ') is not smaller than ' + tell(o) + ' (line ' + o.line + '), which ends above it'); });
        if (wrong.length) ask('order', wrong.slice(0, 2).join('; ') + '. A string runs through the one outside it.', 'the casing sizes and the shoes are right');
        if (oddWt) ask('saneWt', 'The weight does not fit the size: ' + V.fmt(V.dv(oddWt[1], 'linearMass'), 0, 2) + ' ' + V.lab('linearMass', 'lb/ft') + ' for ' + F.sizeName(oddWt[2]) + ' casing (line ' + oddWt[0] + '). Check the unit of the weights.', 'the weights are right');
        // the intervals of a drilling table are those of the hole that was drilled: end to end, while the casing in it starts at the surface
        var sect = rows.filter(function (r) { return r.kind !== 'tieback' && r.top_ft > EPS && rows.some(function (p) { return p !== r && p.kind !== 'tieback' && Math.abs(p.shoe_ft - r.top_ft) <= 0.5; }); }); deep = deep.filter(function (x) { return !sect.some(function (r) { return r.line === x[0]; }); });
        if (sect.length) ask('sect', _cap(_lines(sect.map(function (r) { return r.line; }))) + (sect.length === 1 ? ' starts' : ' start') + ' where another string ends (' + sect.slice(0, 3).map(function (r) { return tell(r) + ' at ' + dep(r.top_ft); }).join(', ') + '), as the sections of a hole do. ' + (sect.length === 1 ? 'It is' : 'They are') + ' read with ' + (sect.length === 1 ? 'that top' : 'these tops') + '. A casing that hangs at the surface has the top 0.', 'the ' + (sect.length === 1 ? 'top' : 'tops') + ' of ' + _lines(sect.map(function (r) { return r.line; })) + (sect.length === 1 ? ' is right' : ' are right'));
        if (deep.length) ask('deep', deep.slice(0, 3).map(function (x) { return F.sizeName(x[2]) + ' casing (line ' + x[0] + ') starts at ' + dep(x[1]); }).join(', ') + ', deep in the well, as a liner does. It is read as casing with that top.', _lines(deep.map(function (x) { return x[0]; })) + (deep.length === 1 ? ' is casing, no liner' : ' are casing, no liners'));
        if (lowLin.length) ask('liner', 'The liner on ' + _lines(lowLin.map(function (x) { return x[0]; })) + ' starts at ' + dep(lowLin[0][1]) + ', at the wellhead. A liner hangs in the casing outside it: is that its top?', 'the liner starts at ' + dep(lowLin[0][1]));
        if (zeroToc.length) ask('toc', 'The cement top on ' + _lines(zeroToc.map(function (x) { return x[0]; })) + ' is ' + (zeroToc[0][1] <= EPS ? '0. 0 is the depth reference' : dep(zeroToc[0][1]) + ', above ' + surfW) + '; ' + surfW + ' is at ' + dep(surf0) + '. It is read as cement to surface.', 'cement to surface on ' + _lines(zeroToc.map(function (x) { return x[0]; })));
        if (noSea.length) ask('tocSea', 'Under cement top ' + ln(noSea) + (noSea.length === 1 ? ' says ' : ' say ') + q(noSea[0][1], 20) + ', and the depth of the seabed is not entered for this well: no cement top is stored there. Enter the elevation and the water depth under Well data, Depth reference, first, or write the depth.', 'no cement top on ' + ln(noSea));
        if (noGl.length) ask('tocGl', 'Under cement top ' + ln(noGl) + (noGl.length === 1 ? ' says ' : ' say ') + q(noGl[0][1], 20) + ', and the depth of the ground level is not entered for this well: read as ' + dep(0) + '.', 'the ground level is at ' + dep(0));
        if (linToc.length) ask('tocLiner', 'Cement to surface on the liner of ' + _lines(linToc) + ' is read as cement to the top of the liner.', 'the cement ends at the liner top');
        if (wordToc.length) ask('tocWord', 'Under cement top ' + _lines(wordToc.map(function (x) { return x[0]; })) + ' ' + (wordToc.length === 1 ? 'says ' : 'say ') + q(wordToc[0][1], 20) + ': no cement top is stored there.', 'no cement on ' + _lines(wordToc.map(function (x) { return x[0]; })));
        var above = hi.filter(function (x) { return x[1] === null; }); if (above.length) ask('shoeAbove', 'The shoe on ' + _lines(above.map(function (x) { return x[0]; })) + ' (' + dep(above[0][2]) + ') stands above ' + surfW + ' (' + dep(surf0) + ').', 'that shoe depth is right');
        if (grades.length) ask('grade', 'A grade is one word with a letter and a number, such as L80: ' + grades.slice(0, 3).map(function (x) { return q(x[1], 20) + ' (line ' + x[0] + ') is stored as ' + q(x[2], 20); }).join(', ') + '.', 'the grades are right');
        if (notRun) ask('notrun', 'Line ' + notRun[0] + ' says ' + q(notRun[1], 24) + ' and is drawn like the others. Take it out of the table if it is not in the well.', 'every line is in the well');
        if (longs.length) ask('long', 'The name on ' + _lines(longs.map(function (x) { return x[0]; })) + ' is longer than ' + MAX_NAME + ' characters: the first ' + MAX_NAME + ' are kept.', 'a shorter name will do');
        if (numbers.length) ask('names', 'The number ' + q(numbers[0][1], 16) + ' in ' + q(numbers[0][2], 40) + ' (line ' + numbers[0][0] + ') is kept in the name only' + (numbers.length > 1 ? ', and so are the numbers of ' + _lines(numbers.slice(1).map(function (x) { return x[0]; })) : '') + '.', 'the numbers belong to the names');
        var lost = T.above.filter(function (l) { return _parts(l).some(function (p) { var m = OWN.exec(p); return m && /[1-9]/.test(m[0]) && (env.typed || (!(surf0 > EPS) && rows.some(function (r) { return r.tocSurface; }) && (AWAY.test(p) || FLOOR.test(p) || LOW.test(p)))); }); });
        if (lost.length) ask('above', 'The line ' + q(lost[0].trim(), 60) + ' above the table is not read' + (lost.length > 1 ? ', and neither ' + (lost.length === 2 ? 'is one more' : 'are ' + (lost.length - 1) + ' more') : '') + (!env.typed ? ', and this well has no depth reference: cement to surface is stored at ' + dep(0) + '. Enter it under Well data, Depth reference, first, if that is wrong' : '') + '.', env.typed ? 'the lines above the table are not needed' : 'cement to surface is at ' + dep(0));
        // a line that names a part of the well with a number and is no typed line ("conductor 20" set at 300 ft, driven"): asked, with its words
        var bits = env.typed ? [] : T.above.filter(function (l) { return !TITLE.test(l) && !(fromLine && fromLine.line === l) && _parts(l).some(function (p) { var m = OWN.exec(p); return m && /[1-9]/.test(m[0]) && PART.test(p) && !AWAY.test(p); }); });
        if (bits.length) ask('part', 'The line ' + q(bits[0].trim(), 60) + ' above the headings is not read' + (bits.length > 1 ? ', and neither ' + (bits.length === 2 ? 'is one more' : 'are ' + (bits.length - 1) + ' more') : '') + '. If it is a part of the well write it into the table, or add it afterwards.', 'the ' + (bits.length === 1 ? 'line' : 'lines') + ' above the headings ' + (bits.length === 1 ? 'is' : 'are') + ' not needed');
        H.forEach(function (h) { if (!h.key && !h.twin && left.indexOf(h) === -1 && _cells(T, h).length) left.push(h); });
        left = left.filter(function (h) { return !h.mine || h.why; });
        if (left.length || extra.length) {
            var lt = left.map(function (h) { return h.row ? 'line ' + h.row + ' (' + h.src.slice(0, 20) + ')' : (h.src || 'column ' + (h.j + 1)) + (h.why ? ' (' + h.why + ')' : ''); }).concat(extra.length ? [q(extra.map(function (x) { return x[1]; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 4).join(', '), 40) + ' beside the size'] : []);
            ask('left', 'Left out: ' + lt.slice(0, 10).join(', ') + (lt.length > 10 ? ' and more' : '') + '. A string takes its size, weight, grade, hole, top, shoe and cement top from here; the rest is entered by hand.', lt.length === 1 ? String(lt[0]).slice(0, 40) + ' is not needed' : 'what is left out is not needed');
        }

        // ── the strings that are drawn ──
        var drawn = (Array.isArray(W.strings) ? W.strings : []).filter(function (s) { return s && s.role === 'casing' && Array.isArray(s.rows) && s.rows.length; }), odOf = function (s) { var p = typeof _S().mainPipe === 'function' ? _S().mainPipe(s) : s.pipe; return p && _fin(p.od_in) ? p.od_in : (s.pipe && _fin(s.pipe.od_in) ? s.pipe.od_in : null); }, ends = function (s) { return [s.top_ft || 0, _bot(s)]; };
        if (!out.issues.length) rows = rows.filter(function (r) {
            var same = drawn.filter(function (s) { var o = odOf(s); return o !== null && Math.abs(o - r.od_in) <= 0.01; }), one = same.filter(function (s) { return s.kind === r.kind; })[0], s = one || same[0], e;
            if (!s) return true;
            e = ends(s);
            if (one) { ask('drawn' + r.line, tell(r) + ' (line ' + r.line + ') is in the well already: ' + s.name + ', ' + dep(e[0]) + ' to ' + dep(e[1]) + (Math.abs(e[1] - r.shoe_ft) > 1 ? ', and the table gives the shoe at ' + dep(r.shoe_ft) : '') + '. This line is left out; the string that is drawn stays as it is.', 'line ' + r.line + ' is left out'); return false; }
            ask('size' + r.line, 'A string of ' + F.sizeName(r.od_in) + ' is in the well already: ' + s.name + ', ' + dep(e[0]) + ' to ' + dep(e[1]) + '. ' + tell(r) + ' (line ' + r.line + ') is drawn beside it as another string.', 'there are two strings of ' + F.sizeName(r.od_in)); return true;
        });
        if (!rows.length && !out.issues.length) no(0, 'NO_ROW', 'Every string of this table is in the well already, so there is nothing to add. A string that is drawn is changed under Well data, Casing and open hole.');
        out.rows = rows.map(function (r) { var o = {}; Object.keys(r).forEach(function (k) { if (k.charAt(0) !== '_') o[k] = r[k]; }); return o; });
        if (!out.issues.length) out.lines = rows.map(_line);
        out.ok = !out.issues.length && out.lines.length > 0;
        return out;
    }
    // a grade as one word: L-80 is L80, as in a typed line; "L80 13Cr" is joined, and said
    function _grade(t) {
        t = _str(t); if (!t) return { text: '' };
        var g = t.replace(/^([a-z]{1,3})[- ](\d{2,3})(?=$|[^\d])/i, '$1$2'), one = g.replace(/[\s,;\/]+/g, '-').slice(0, 24); if (/^[a-z]{1,3}\d{2,3}$/i.test(one)) one = one.toUpperCase();
        return { text: one, odd: one !== g && one !== g.toUpperCase() };
    }
    function _bot(s) { return (s.top_ft || 0) + (s.rows || []).reduce(function (a, r) { return a + (Array.isArray(r.lens_ft) && r.lens_ft.length ? r.lens_ft.reduce(function (x, y) { return x + y; }, 0) : (_fin(r.len_ft) ? r.len_ft : 0)); }, 0); }
    // the lines above the headings: "diameters in inches, weights in lb/ft"
    function _titleSizes(t) {
        var a = /\b(?:diameters?|sizes?|od|ods|holes?)\s*(?:are\s+|is\s+)?(?:in|:|=)\s*(mm|millimet(?:re|er)s?|in|inch|inches)\b/i.exec(t), b = /\bweights?\s*(?:are\s+|is\s+)?(?:in|:|=)\s*(lbs?\/ft|ppf|kg\/m)(?![a-z\/])/i.exec(t);
        return { dia: a ? (/^m/i.test(a[1]) ? 'mm' : 'in') : null, wt: b ? _F().unitWord(/kg/i.test(b[1]) ? 'kg/m' : 'lb/ft') : null };
    }
    // a row as a typed line: always a new string, every depth with its unit
    function _line(r) {
        var m = !!r._m, w = r.grade && /^[A-Z]\d{2,3}$/.test(r.grade) && _known(r.grade);
        return 'add ' + _zTxt(r.od_in) + (_fin(r.wt_ppf) ? ' ' + _pad(_num(r.wt_ppf)) + ' lb/ft' : '') + (w ? ' ' + r.grade : '') + ' ' + (r._plain ? 'casing' : PHRASE[r.kind]) + (r.topStated ? ' from ' + _dTxt(r.top_ft, m) : '') + ' to ' + _dTxt(r.shoe_ft, m) + (_fin(r.hole_in) ? ' in ' + _zTxt(r.hole_in) + ' hole' : '') +
            (r.tocSurface ? ', cemented to surface' : _fin(r.toc_ft) ? ', cement top ' + _dTxt(r.toc_ft, m) : '') + (r.grade && !w ? ', grade "' + r.grade.replace(/"/g, '""') + '"' : '') + (r._named || (!r._plain && r.name !== NAME[r.kind]) ? ', name "' + r.name.replace(/"/g, '""') + '"' : '');
    }
    function _known(g) { var t = G.WTS_wp_integrity && G.WTS_wp_integrity.GRADES; return !_obj(t) || !Object.keys(t).length || Object.prototype.hasOwnProperty.call(t, g); }

    // ── the strings: one plan, then every one of them against its row ────────────────────────────────────────────────────────────────────────────
    function build(M, R, env) {
        env = _obj(env) ? env : {};
        var C = _C(), S = _S(), F = _F(), V = _view(env), fail = function (code, t) { return { ok: false, error: { code: code, text: _K().clip(t) } }; }, P, old = {}, i;
        if (!R || !R.ok || !R.lines.length) return fail('NO_ROW', R && R.issues && R.issues.length ? R.issues[0].text : 'There is no string to add.');
        P = C.plan(M || null, R.lines.join('\n'), { metric: _metric(env), sid: null, sel: [], ctx: env.ctx || null, fmt: env.fmt, mode: 'fit' });
        if (!P.ok || !P.M2) {
            var qm = R.rows.filter(function (r) { return /"/.test(r.name + r.grade); })[0];      // the words of a typed line, which nobody typed here
            return fail((P.errors[0] || {}).code || 'BAD_KIND', qm ? 'Line ' + qm.line + ': ' + _K().q((/"/.test(qm.name) ? qm.name : qm.grade).replace(/"/g, '\''), 40) + ' holds quote marks that cannot be read here. Leave them out of the table.' : (P.errors[0] || {}).text || 'The strings could not be made.');
        }
        ((M && M.strings) || []).forEach(function (s) { old[s.id] = JSON.stringify(s); });
        var now = P.M2.strings.filter(function (s) { return !Object.prototype.hasOwnProperty.call(old, s.id); }), used = {}, sel = [], surf0 = _K().surfDepth(P.M2);
        var moved = P.M2.strings.filter(function (s) { return Object.prototype.hasOwnProperty.call(old, s.id) && old[s.id] !== JSON.stringify(s); })[0];
        if (moved || now.length !== R.rows.length) return fail('BAD_ORDER', moved ? moved.name + ' would change, and a string that is drawn is never changed from here. Nothing was stored.' : 'The table gives ' + R.rows.length + ' strings, and ' + now.length + ' would be stored. Nothing was stored.');
        for (i = 0; i < R.rows.length; i++) {
            var r = R.rows[i], s = now.filter(function (x) { return !used[x.id] && x.kind === r.kind && x.pipe && _fin(x.pipe.od_in) && Math.abs(x.pipe.od_in - r.od_in) <= TOL.in; })[0], top = r.top_ft, toc = r.tocSurface ? Math.max(surf0, top) : r.toc_ft, d = '';
            if (!s) return fail('BAD_ORDER', r.name + ' ' + F.sizeName(r.od_in) + ' (line ' + r.line + ') would not be stored as the table gives it. Nothing was stored.');
            used[s.id] = 1; sel.push(s.id);
            var ne = function (a, b, tol) { return _fin(a) !== _fin(b) || (_fin(a) && Math.abs(a - b) > tol); }, p = s.pipe;
            if (s.role !== 'casing') d = 'kind'; else if (ne(p.wt_ppf, r.wt_ppf, TOL.ppf)) d = 'weight'; else if (_str(p.grade) !== r.grade) d = 'grade'; else if (ne(s.top_ft, top, TOL.ft)) d = 'top'; else if (ne(_bot(s), r.shoe_ft, TOL.ft)) d = 'shoe';
            else if (ne(s.hole_in, r.hole_in, TOL.in)) d = 'hole'; else if (ne(s.toc_ft, toc, TOL.ft)) d = 'cement top'; else if (s.name !== r.name) d = 'name';
            if (d) return fail('BAD_ORDER', 'The ' + d + ' of ' + r.name + ' (line ' + r.line + ') would not be stored as the table gives it. Nothing was stored.');
        }
        var doubts = [], was = {};
        if (typeof S.checks === 'function') try {
            (M && M.strings ? S.checks(M, S.ctxOf ? S.ctxOf(M) : null, { fmt: V }) : []).forEach(function (c) { was[c.key] = 1; });
            S.checks(P.M2, S.ctxOf ? S.ctxOf(P.M2) : null, { fmt: V }).forEach(function (c) { if (/^(?:TOO_WIDE|CASING_TOO_BIG|LINER_LAP|CASING_ORDER|BELOW_TD)$/.test(c.code) && c.sev !== 'note' && !was[c.key] && doubts.length < 8) doubts.push({ key: 'chk:' + c.key, text: c.text, say: /WIDE|BIG/.test(c.code) ? 'the sizes are right' : 'the depths are right' }); });
        } catch (e) { doubts = []; }
        return { ok: true, M: P.M2, M2: P.M2, sel: sel, n: sel.length, label: 'Casing programme: ' + sel.length + (sel.length === 1 ? ' string' : ' strings'), lines: P.lines, notes: [], ask: P.ask, doubts: doubts.concat(P.lines.filter(function (l) { return l.kind === 'ask'; }).map(function (l, k) { return { key: 'ask' + k, text: l.text, say: 'that is right' }; })) };
    }
    // the grey lines of the preview
    function says(R, env, text) {
        var V = _view(env || {}), T = text ? _table(text, env || {}) : null, na = T && !T.bad ? T.above.length : 0, out = na ? [(na === 1 ? 'One line' : na + ' lines') + ' above the headings ' + (na === 1 ? 'was' : 'were') + ' left out: only a unit is taken from there.'] : [], W = env && _obj(env.W) ? env.W : {}, g = _K().surfDepth(W), off = _obj(W.ref) && (W.ref.offshore === true || W.ref.water_ft > 0), a = (R.rows || []).filter(function (r) { return !r.topStated; }), c = (R.rows || []).filter(function (r) { return r.tocSurface && r.top_ft <= g + EPS; });
        // tops that are not given, and tops that say surface (the cell of the row is not empty)
        function word(r) { return !!T && !T.bad && T.heads.some(function (hd, j) { return hd.key === 'top' && T.body.some(function (b) { return b.n === r.line && !_none(String(b.cs[j] == null ? '' : b.cs[j]).trim()); }); }); }
        [[a.filter(function (r) { return !word(r); }), 'No top is given: ', ''], [a.filter(word), 'The tops say surface: ', 'The top says surface: ']].forEach(function (x) {
            var b = x[0], all = b.length === R.rows.length && b.length > 1; if (!b.length) return;
            out.push((all ? x[1] + 'every string starts' : (x[2] && b.length > 1 ? x[1] : x[2]) + _and(b.map(function (r) { return r.name; })) + (b.length === 1 ? ' starts' : ' start')) + ' at ' + V.depth(0) + ', as a typed casing line without "from".');
        });
        if (c.length) out.push('Cement to surface: ' + (g > EPS ? (off ? 'the seabed, ' : 'ground level, ') + V.depth(g) : V.depth(0) + ', as the depth of the ground level or the seabed is not entered') + '.');
        return out;
    }

    G.WTS_schem_prog = { is: is, read: read, build: build, says: says, KEYS: KEYS, unitsOf: unitsOf, TOL: TOL };
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, P = G.WTS_schem_prog, fails = [];
    if (!P || typeof P.is !== 'function' || typeof P.read !== 'function' || typeof P.build !== 'function') fails.push('api');
    if (P && G.WTS_schem_cmd && G.WTS_schem_cmd.kit && G.WTS_schem_fmt && G.WTS_schem_lib && G.WTS_schem) {
        var t = 'String\tOD (in)\tShoe (ft)\nSurface casing\t13-3/8\t2500\nProduction casing\t9-5/8\t8000', R = P.read(t, {});
        if (!P.is(t, {}) || !R.ok || R.lines.length !== 2 || R.rows[0].od_in !== 13.375 || R.rows[1].shoe_ft !== 8000) fails.push('two strings');
        if (P.is('Item\tLength (ft)\nTubing 3-1/2"\t31.2\nPacker\t6.5', {})) fails.push('a tally');
    }
    if (fails.length && typeof console !== 'undefined') console.error('[schem-prog self-test] FAILED: ' + fails.join(', '));
})();
