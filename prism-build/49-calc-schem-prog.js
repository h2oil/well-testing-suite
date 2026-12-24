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
//   is(text, env)      true when the text is a table of strings: headings of a shoe, a hole, a cement top or a casing size, or sizes with setting depths under
//                      string names. Never true for a tally that readTable reads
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
//   env = {W: the drawing (its well reference and its strings) | null, metric, unitSet, dc, cols, fmt, ctx}: the unit of the page, and what was chosen in the dialog
//
// CERTAIN   size and shoe with their units; the kind from the words conductor, surface, intermediate, production, liner, tie-back; weight, grade, hole and cement top
//           under their headings; "surface" under Top, or no Top column: the top of a typed casing line without "from"
// ASKED     no unit; no word for the kind; a hole that is not wider than its casing; a string that is not smaller than the one outside it; "Depth"; a column that is left
//           out; a cement top of 0 (or above the ground level or the seabed) where the depth reference stands above it; a string that is drawn already (its line goes);
//           depths that are said to count from the ground, the seabed or the sea level, in a well without a depth reference
// REFUSED   a liner without its top; no shoe; a shoe at or above the top; a cement top outside its string; a hole without casing; true vertical depths only; two
//           columns that do not agree; two lines of one kind and size; a tool or tubing; deeper than 60,000 ft; depths from the ground, the seabed or the sea level
//           in a well whose depth reference stands above it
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
    var PIPE = '(?:casing|csg|liner|pipe|string|tubular)';
    var RE = {
        hole: /^(?:open )?hole(?: (?:size|sizes|dia|diameter|od|id|section|section size))?$|^(?:drill )?bit(?: (?:size|sizes|dia|diameter|od))?$|^drilled hole(?: size)?$/,
        toc: /^(?:(?:planned|est|estimated|actual|theoretical|theor|design) )?(?:toc|cement tops?|tops? of (?:the )?cement|top cement|toc depth|cement top depth|depth of cement top|cemented to|cemented up to|cement to|cement up to|cement)(?: (?:at|depth))?$/,
        shoe: new RegExp('^(?:' + PIPE + ' )?(?:shoe|shoe depth|shoe at|shoe set at|shoe set depth|shoe setting depth|depth of (?:the )?shoe|setting depth|setting|set depth|depth set|set|set at|set to|landed at|landed depth|landing depth)$|^(?:casing|csg|liner|setting) (?:depth|bottom|point)$|^(?:(?:casing|csg|liner|shoe) )?seat(?: depth)?$'),
        top: new RegExp('^' + PIPE + ' top(?: depth)?$|^top of (?:the )?' + PIPE + '$|^tol$|^(?:liner )?hanger(?: depth)?$|^(?:hung|hung off|hang off|hanging)(?: at| depth)?$'),
        od: new RegExp('^(?:(?:nominal|nom) )?(?:' + PIPE + ' )+(?:size|sizes|od|o d|outside diameter|outer diameter)$'),
        wt: /^(?:(?:nominal|nom) )?(?:casing|csg|liner|pipe) (?:weight|wt)$|^(?:(?:nominal|nom) )?(?:weight|wt)(?: and)? grade(?: and)?(?: (?:connection|conn|thread))?$/,      // the weight of a string is a total
        grade: new RegExp('^(?:' + PIPE + '|steel) (?:grade|material)$|^steel$'),
        name: /^(?:(?:casing|csg|liner|tubular|pipe|string)s?(?: (?:string|strings|type|name|description|section|item|liner))?|casing (?:and|or) liner|section|phase|stage|hole section|string type|string description)$/,
        size: /^(?:(?:nominal|nom) )?(?:casing|csg|liner) (?:size|sizes|od|o d|outside diameter|outer diameter)$/, strong: /shoe/, set: /\bset\b|\bsetting\b|\blanded\b|\blanding\b|^(?:casing|csg|liner) (?:depth|bottom|point)$/
    };
    var BOTH = / md tvd$| tvd md$/;      // "MD/TVD": two depths in one cell
    // depths that count from the ground, the seabed or the sea level, in a heading ("Shoe (m BGL)") or in a line above the headings
    var DATUM = /(?:^| )(?:(?:below|from|under|to) )?(?:the )?((?:m|ft)?b(?:gl|ml)|gl|ground(?: level)?|mud ?line|sea ?bed|sea ?floor|(?:mean )?sea ?level|msl|lat)$/;
    var DATUM_LINE = /\b(?:below|from|under|to|ref\w*)\s+(?:the\s+)?(ground(?:\s+level)?|gl|mud\s?line|sea\s?bed|sea\s?floor|(?:mean\s+)?sea\s?level|msl|lat)\b/i, DATUM_TAG = /\b(?:m|ft)?\s?(b(?:gl|ml))\b/i, FLOOR = /\b(?:rkb|rt|kb|df|mdrt|mdrkb|rotary|kelly|(?:drill|rig)\s?floor)\b/i;
    function _datumLine(a) {      // → {what, line, tvd} | null
        for (var i = 0; i < a.length; i++) {
            var l = a[i], d = /\bdepths?\b/i.test(l.replace(/\bwater\s+depth/ig, ' ')), m;
            if (/\btvd/i.test(l) && !/\bmd/i.test(l) && (d || /[(\[]\s*(?:m|ft|metres|feet)?\.?\s*tvd/i.test(l))) return { line: l, what: 'true vertical depth', tvd: true };
            if (FLOOR.test(l)) continue;
            m = (d && DATUM_LINE.exec(l)) || DATUM_TAG.exec(l); if (m) return { line: l, what: m[1], tvd: false };
        }
        return null;
    }
    function _head(text) {
        var h = _C().heading(text), x = { src: h.src, words: h.words, unit: h.unit, bad: h.bad, left: h.left, ref: h.ref, key: null, any: false, known: false }, k = _keyOf(h);
        // words in brackets that say nothing here ("Shoe (planned)"): the heading without them, and that is asked
        if (!k && /[(\[]/.test(h.src) && !(h.ref === 'tvd' || h.ref === 'tvdss')) { var b = _C().heading(String(text).replace(/[(\[][^)\]]*[)\]]?/g, ' ')); var more = b.words && b.words !== h.words ? h.words.replace(b.words, '').trim() : '', soft = /^(?:od|size|nominal|nom|bit|hole|casing|csg|liner)$/.test(more); k = more && (soft || _K().factor.test(h.src) || /^(?:(?:as )?(?:planned|actual|proposed|design|prognosed|final|run|set|expected|calculated|approx|top|depth|shoe|all|strings?)(?: |$))+$/.test(more)) ? _keyOf(b) : null; if (k) { x.words = b.words; x.guess = x.loose = !soft; h = b; } }
        if (k === 'tvd') { x.known = true; x.tvd = true; k = null; } else if (k === 'len') { x.known = true; x.len = true; k = null; }
        if (!k && BOTH.test(h.words)) { x.known = x.tvd = x.both = true; }
        var dm = k ? null : DATUM.exec(h.words); if (dm && dm.index > 0) { var w2 = h.words.slice(0, dm.index), k2 = _keyOf(_C().heading(w2)); if (/^(?:shoe|top|toc|range)$/.test(k2 || '')) { k = k2; x.words = w2; x.datum = dm[1]; if (!x.unit && /^(?:m|ft)b/.test(dm[1])) x.unit = _K().unitOf(/^m/.test(dm[1]) ? 'm' : 'ft'); } }
        if (k === 'wt' && !x.unit && !x.bad && /^(?:lbs? ft|ppf|kg m)$/.test(h.words)) x.unit = _K().unitOf(h.words === 'kg m' ? 'kg/m' : 'lb/ft');      // a heading that is the unit
        x.key = k; x.any = k === 'shoe' && !!h.any; x.item = h.key === 'name';      // item = the tally reader takes the names of the rows from it
        return x;
    }
    function _keyOf(h) {
        var w = h.words, k = h.ref === 'tvd' || h.ref === 'tvdss' || /\b(?:tvd|tvdss|vertical)\b/.test(w) ? 'tvd' : RE.hole.test(w) ? 'hole' : RE.toc.test(w) ? 'toc' : RE.shoe.test(w) ? 'shoe' : RE.top.test(w) || h.key === 'top' ? 'top' : h.key === 'bot' ? 'shoe' : h.key === 'od' || RE.od.test(w) ? 'od' : h.key === 'wt' || RE.wt.test(w) ? 'wt'
            : h.key === 'grade' || RE.grade.test(w) ? 'grade' : h.key === 'range' ? 'range' : /^(?:len|cum|count)$/.test(h.key || '') ? 'len' : h.key === 'no' ? 'no' : h.key === 'unit' ? 'unit' : h.key === 'name' || h.key === 'string' || RE.name.test(w) ? 'name' : null;
        return BOTH.test(w) ? null : k;
    }

    // ── a name cell: the kind of string, and a size, a weight or a grade that stands with it ("9-5/8" 47# L-80 production casing") ─────────────────
    var GR = /^(?:[hjkmnlpqrtcvxe]|13cr|hcp|hcq|hcn|hcl|cr|ss)-?\d{2,3}(?:-?[a-z0-9]{1,5})?$/i;
    var VOC = /^(?:casings?|csg|liners?|lnr|strings?|pipe|tie|back|tieback|conductor|cond|surface|surf|intermediate|intermed|inter|int|production|prod|drilling|slotted|protective|protection|main|structural|drive|section|phase|stage|the|and|or|no|nr|st|nd|rd|th|first|second|third|upper|lower|top|bottom|of|in|x)$/i;
    var TOOL = /(?:^| )(?:tool|collars?|packers?|valves?|hangers?|shoe|plugs?|float|nipples?|centrali[sz]ers?|scratchers?|seals?|sub|joints?|pup|crossover|xover|guide|ecp|wellhead|head|housing|flange|gauges?|perforations?|perfs|formation|sleeve|pbr|diverter|whipstock)(?= |$)/;
    var CON = /^(?:btc|bttc|ltc|stc|lc|sc|bc|eue|nue|buttress|premium|threads?|threaded|coupled|connections?|conn|welded)$/i;
    function _pureSize(t) {      // a cell that holds a diameter and nothing else → inches | null (a bare number: inches up to 60, else millimetres)
        var K = _K(), F = _F(), v = K.nameNums(t, /\d,\d/.test(t) && !/\d\.\d/.test(t)), p, n;
        if (/[a-z]{2}/i.test(v.replace(/(?:in|inch|inches|mm|cm)\.?$/i, '')) || !/^\d/.test(v)) return null;
        n = F.num(v);
        if (_fin(n)) return n >= 1 && n <= 60 ? n : (n >= 60 && n <= 1600 ? n / 25.4 : null);
        p = F.parseSize(v); return p ? p.in : null;
    }
    function _spec(cell, dc, want) {      // want = a bare number may be the size (no column gives it)
        var K = _K(), F = _F(), L = _L(), x = { text: K.norm(cell), kind: null, kinds: [], od: null, wt: null, grade: '', rest: '', nums: [], extra: [], hole: false, tube: false, tool: '', cas: false, odd: [] }, t = ' ' + K.nameNums(String(cell == null ? '' : cell), dc) + ' ', m, p;
        function cut(a) { t = t.slice(0, a.index) + ' ' + t.slice(a.index + a[0].length); }
        if (!t.trim()) return x;
        if ((m = /(\d[\d.,]*)\s*(#|lbs?\/ft|ppf|kg\/m)(?![a-z\d])/i.exec(t))) { p = F.num(m[1]); if (_fin(p) && p > 0) { x.wt = /kg/i.test(m[2]) ? p / KGM : p; x.wtKg = /kg/i.test(m[2]); cut(m); } }
        if ((m = /(?:\d+(?:\s*-\s*|\s+))?\d+\/\d+\s*(?:"|''|in(?:ch(?:es)?)?\b\.?)?/i.exec(t)) || (m = /\d+(?:[.,]\d+)?\s*(?:"|''|(?:in(?:ch(?:es)?)?|mm|cm)\b\.?)/i.exec(t))) { p = F.parseSize(m[0].replace(/''/, '"').trim()); if (p) { x.od = p.in; if (/mm/i.test(m[0])) { var nm = K.nearMm(p.in * 25.4); if (nm !== null) x.od = nm; } cut(m); } }
        else if (want && (m = /(?:^|\s)(\d+(?:[.,]\d+)?)(?=\s)/.exec(t))) { p = F.num(m[1]); var ls = _fin(p) ? K.near(K.listed().od, p) : null; if (ls !== null) { x.od = ls; cut(m); } }
        var words = t.replace(/[()\[\],;:]/g, ' ').split(/\s+/).filter(function (w) { return w && !/^[-\u2013\/&+.]+$/.test(w); });
        words = words.filter(function (w) { if (!x.grade && GR.test(w)) { x.grade = w; return false; } return true; });
        x.rest = words.join(' '); x.sizes = x.od !== null && /\d\s*(?:"|'')|\d+\/\d+|\d\s*mm\b|(?:^|\s)[x\u00d7]\s*\d/i.test(t);
        if (x.od === null && x.wt === null && !x.grade) x.whole = x.text;
        var low = ' ' + x.rest.toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
        [['conductor', / (?:conductor|cond) /], ['surface', / (?:surface|surf) /], ['intermediate', / (?:intermediate|intermed|inter|int) /], ['production', / (?:production|prod) /]].forEach(function (q) { if (q[1].test(low)) x.kinds.push(q[0]); });
        var tie = / tie ?back /.test(low), lin = / (?:liner|liners|lnr) /.test(low); x.cas = tie || lin || / (?:casing|casings|csg) /.test(low);
        x.kind = tie ? 'tieback' : lin ? (/ slotted /.test(low) ? 'slotted' : 'liner') : x.kinds.length === 1 ? x.kinds[0] : null;
        x.two = x.kinds.length > 1 || (lin && !tie && / (?:casing|csg) /.test(low));
        x.tube = !x.cas && / (?:tubing|tbg|drill ?pipe|drill ?string|work ?string|coiled|completion|screens?) /.test(low);
        x.hole = !x.cas && !x.kind && / (?:hole|oh) /.test(low);
        x.odd = low.trim().split(' ').filter(function (w) { return w && !/^\d+$/.test(w) && !VOC.test(w) && !CON.test(w); });
        x.nums = words.filter(function (w) { return /\d/.test(w) && !/^#?\d$/.test(w) && !/^\d(?:st|nd|rd|th)$/i.test(w); });
        x.rem = words.filter(function (w) { return /\d/.test(w); });
        x.extra = words.filter(function (w) { return CON.test(w); });
        if (x.odd.length && !x.tube && L && typeof L.find === 'function') { var a = L.find(x.rest.replace(/[^a-z ]/ig, ' ').replace(/\s+/g, ' ').trim()) || [], e = a.length && a[0].how === 'exact' ? L.entry(a[0].key) : null; if ((e && !e.pipe) || TOOL.test(low.trim())) x.tool = e && !e.pipe ? e.name : x.text; }
        return x;
    }
    function _stringish(x) { return !x.tool && !x.tube && !x.hole && !x.odd.length && (x.kinds.length > 0 || x.cas || x.od !== null || x.rest === ''); }
    // the name to store: the one the typed line gives by itself when the cell says no more than the kind, else what is written
    function _nameOf(x, kind) {
        var own = { conductor: 'conductor cond', surface: 'surface surf', intermediate: 'intermediate intermed inter int', production: 'production prod', liner: 'liner liners lnr', slotted: 'slotted liner liners lnr', tieback: 'tie back tieback' }[kind] || '', w = x.rest.toLowerCase().split(/[^a-z0-9]+/).filter(function (q) { return q && !/^(?:casings?|csg|strings?|pipe|the)$/.test(q) && !CON.test(q) && (' ' + own + ' ').indexOf(' ' + q + ' ') === -1; });
        return w.length ? (x.whole || x.rest.split(' ').filter(function (q) { return !CON.test(q); }).join(' ')) : '';
    }

    // ── the table: titles above, headings, cells ─────────────────────────────────────────────────────────────────────────────────────────────────
    function _table(text, env) {      // → {heads, body:[{n, cs}], above:[…], at} | {bad:{line, text}, heads} | null = no table with headings of this kind
        var K = _K(), F = _F(), i, j;
        if (!K || !F || !_C().heading) return null;
        var L = K.bars(K.splitLines(text)), app = env && typeof env.dc === 'boolean' ? env.dc : F.dc(), nOf = function (q) { return (Array.isArray(L.at) ? L.at[q] : q) + 1; };
        if (L.length < 2 || L.length > MAX_LINES) return null;      // no programme has that many strings: a long tally is not looked at twice
        for (i = 0; i < Math.min(12, L.length - 1); i++) {
            if (i && !K.above(L[i - 1])) return null;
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
            var T = { heads: heads, above: L.slice(0, i), delim: d, body: rows.slice(1).map(function (r, q) { return { n: nOf(i + 1 + q), cs: r }; }), again: 0, unitRow: null };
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
    var DITTO = /^(?:"|''|[\u201c\u201d\u2033\u3003]|ditto|do\.?|-\s?do\s?-)$/i;
    var SURF = /^(?:(?:cemented|cement)\s+)?(?:(?:at|to|is)\s+)?(?:the\s+)?(?:surface|surf\.?|ground(?:\s+level)?|gl|sea\s?bed|sea\s?floor|mud\s?line)$/i;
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
        if (!by('name').length) { var w0 = H.filter(function (h) { if (h.key || h.mine || h.tvd || h.len || (T.above && _C().kit.known.test(h.words))) return false; var v = _cells(T, h); return v.length > 0 && v.every(function (x) { var q = _spec(x, false, false); return _stringish(q) && (q.kind || q.cas); }); })[0]; if (w0) { w0.key = 'name'; w0.how = 'cells'; } }
        H.forEach(function (h) {
            if (h.mine) return;
            var v = _cells(T, h), size = v.length > 0 && v.every(function (x) { return _pureSize(x) !== null; });
            if (h.key === 'name' && size) { var k = /section|phase|stage|hole/.test(h.words) ? 'hole' : 'od'; h.key = k; h.guess = k === 'hole' || !/^(?:casing|csg|liner|string|casing string)$/.test(h.words); }
            else if (!h.key && size && /^(?:(?:nominal|nom) )?(?:diameter|diam|dia)$/.test(h.words) && !by('od').length) { h.key = 'od'; h.guess = h.loose = true; }
            else if (h.key === 'hole' && v.length && !v.some(function (x) { return /\d/.test(x); }) && !by('name').length) h.key = 'name';
            else if (h.key === 'toc' && h.words === 'cement') { if (!v.some(function (x) { return /^\d/.test(x) || SURF.test(x); })) h.key = null; else if (v.some(function (x) { return /^\d/.test(x); })) h.guess = h.loose = true; }      // sacks, or a depth: asked
        });
        // several columns of names: the one with the words of a casing programme
        var a = by('name'); if (a.length > 1) {
            var pts = a.map(function (h) { var s = 0; _cells(T, h).forEach(function (x) { var q = _spec(x, false, false); s += q.kind || q.two ? 3 : (q.cas ? 2 : (_stringish(q) ? 1 : 0)); }); return h.mine ? 1e9 : s; }), best = pts.indexOf(Math.max.apply(null, pts));
            a.forEach(function (h, i) { if (i !== best) { h.key = null; h.name2 = true; } });
        }
        if (T.unitRow) H.forEach(function (h, j) { var q = T.unitRow[j]; if (q && q.unit && !h.unit && !h.bad) { h.unit = q.unit; h.from0 = 'units row'; } });
    }

    function _isProg(T) {
        var H = T.heads, has = function (k) { return H.some(function (h) { return h.key === k; }); }, word = function (re) { return H.some(function (h) { return (h.key || h.tvd) && re.test(h.words); }); }, nm = H.filter(function (h) { return h.key === 'name'; })[0];
        var strong = has('toc') || has('hole') || word(RE.strong), len = H.some(function (h) { return h.len; }), sp = [], str = true, kinds = 0, a0 = nm ? _cells(T, nm) : [], i;
        if (!T.body.length) return strong || word(RE.size);
        if (strong && !len && has('od')) return true;
        for (i = 0; i < a0.length && str; i++) { sp.push(_spec(a0[i], false, !has('od'))); str = _stringish(sp[i]); if (sp[i].kind || sp[i].kinds.length) kinds++; }      // the first tool makes a tally of it
        if (strong && !len && (kinds || sp.some(function (x) { return x.od !== null; }))) return true;      // the sizes stand with the names. A survey with a column "Hole" has neither
        // lengths make a tally of it, except where every line is a string of its own and a column names their shoes
        if (len) return strong && word(RE.shoe) && T.body.length > 1 && str && kinds > 1;
        if (!str) return false;
        if ((word(RE.set) && (has('od') || !!nm)) || word(RE.size)) return true;
        if (!sp.length || !kinds) return false;
        if (!(has('top') && has('shoe')) && !has('range')) return has('shoe') && (has('od') || sp.every(function (x) { return x.od !== null; }));      // one depth for each string
        // a top and a bottom: rows of different kinds, or no column that names items, so the tally reader has nothing to read. Else strings that lie beside each other:
        // end to end they are the runs of one string, which is a tally
        var ks = {}; sp.forEach(function (x) { if (x.kind) ks[x.kind] = 1; }); if (Object.keys(ks).length > 1 || !H.some(function (h) { return h.item; })) return true;
        var tj = H.filter(function (h) { return h.key === 'top'; })[0], bj = H.filter(function (h) { return h.key === 'shoe'; })[0], K = _K(); if (!tj || !bj) return T.body.length > 1;
        var mk = _mark(T, {}), a = T.body.map(function (r) { return [_nu(_str(r.cs[tj.j]), mk.dc), _nu(_str(r.cs[bj.j]), mk.dc)]; }).map(function (q) { return [q[0] && _fin(q[0].v) ? q[0].v : 0, q[1] ? q[1].v : NaN]; }).filter(function (q) { return _fin(q[1]); }).sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; });
        return a.length > 1 && a.some(function (q, i) { return i > 0 && q[0] < a[i - 1][1] - 0.005 * a[i - 1][1]; }) && !!K;
    }
    function is(text, env) { if (!/\S/.test(String(text == null ? '' : text))) return false; var T; try { T = _table(text, env || {}); } catch (e) { return false; } return !!T && _isProg(T); }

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
        if (!Object.keys(s).length && Object.keys(d).length === 1 && mk.how !== 'mixed') { var app = _F().dc(), one = depth.filter(function (x) { return /^\d{1,3}(?:[.,]\d{3})+$/.test(x); })[0]; return { dc: !!d['.'], how: !!d['.'] === app ? 'detected' : 'thousands', one: one }; }      // against the setting of the app it is asked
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
        var H = T.heads, q = K.q, dep = function (ft) { return V.depth(ft); }, met = _metric(env), pageU = F.unitWord(met ? 'm' : 'ft'), nameU = K.unitName, surf0 = K.surfDepth(W), offsh = _obj(W.ref) && (W.ref.offshore === true || W.ref.water_ft > 0), surfW = offsh ? 'the seabed' : 'ground level';
        function reading() {
            out.reading = K.readingOf(H, T.body.map(function (r) { return r.cs; }), function (h) { return !!h.key; });
            out.cols = H.map(function (h, j) { return { n: j + 1, src: h.src, key: h.key, unit: h.unit ? h.unit.unit : null }; });
        }
        reading();
        if (T.bad) { no(T.bad.line, 'AMBIGUOUS', T.bad.text); return out; }
        if (!T.body.length) { no(0, 'EMPTY', 'Only a heading row was found: paste the strings below it, one per line.'); return out; }
        for (var d0 = 0; d0 < T.body.length; d0++) for (var d1 = 0; d1 < H.length; d1++) if (H[d1].key && DITTO.test(_str(T.body[d0].cs[d1]))) { no(T.body[d0].n, 'AMBIGUOUS', 'Line ' + T.body[d0].n + ' has a ditto mark under ' + q(H[d1].src || 'a column', 30) + '. Write the value, for each string its own.'); return out; }
        for (var i = 0; i < T.body.length; i++) { var fi = T.body[i].cs.map(function (x) { return K.feetIn(x); }).filter(Boolean)[0]; if (fi) { no(T.body[i].n, 'BAD_UNIT', fi); return out; } }

        // ── units ──
        var mark = _mark(T, env), dc = mark.dc, ttl = T.above.length ? _C().titleUnit(T.above) : null, tz = _titleSizes(T.above.join(' ; ')), DEPTH = /^(?:top|shoe|toc|range)$/;
        if (ttl && ttl.two) { no(0, 'BAD_UNIT', 'The lines above the headings name metres and feet. Write the unit in the headings of the depths.'); return out; }
        H.forEach(function (h) {
            if (!h.key || h.mine && h.from0 === 'yours') return;
            var u = h.unit ? K.asLen(h.unit) : null, w = q(h.src, 40);
            if (DEPTH.test(h.key)) {
                if (h.bad || (u && (u.cat !== 'length' || /^(?:in|mm)$/.test(u.unit)))) no(0, 'BAD_UNIT', 'The unit in the heading ' + w + ' is not one of a depth. Give the depths in metres or in feet.');
                else if (K.factor.test(h.src)) no(0, 'BAD_UNIT', 'The heading ' + w + ' holds a factor. Write the depths in full, in metres or in feet.');
            } else if (/^(?:od|hole)$/.test(h.key) && (h.bad || (h.unit && h.unit.cat !== 'lengthSmall'))) no(0, 'BAD_UNIT', 'The unit in the heading ' + w + ' is not one of a size. Give the sizes in inches or in millimetres.');
        });
        var hd = H.filter(function (h) { return DEPTH.test(h.key || '') && h.datum; })[0], dl = hd ? null : _datumLine(T.above), dw = hd ? 'The heading ' + q(hd.src, 40) : dl ? 'The line ' + q(dl.line, 60) + ' above the headings' : '';
        if (dl && dl.tvd) no(0, 'TVD_NO_SURVEY', dw + ' says true vertical depths. A string is drawn to a measured depth: give the measured depths.');
        else if (dw && surf0 > EPS) no(0, 'AMBIGUOUS', dw + ' gives depths that do not count from the depth reference of this well, which stands ' + dep(surf0) + ' above ' + surfW + '. Give every depth from the depth reference.');
        else if (dw) ask('datum', dw + ' says where the depths count from. They are stored as they stand, from the depth reference of the well.', 'the depths count from the depth reference');
        if (out.issues.length) return out;
        var known = {}; H.forEach(function (h) { if (DEPTH.test(h.key || '') && h.unit) known[K.asLen(h.unit).unit] = K.asLen(h.unit); });
        T.body.forEach(function (r) { H.forEach(function (h) { if (!DEPTH.test(h.key || '')) return; var x = _nu(_str(r.cs[h.j]), dc), u = x && x.u ? _C().heading('x (' + x.u.replace(/[()\[\]]/g, ' ') + ')').unit : null, w = u ? K.asLen(u) : null; if (w && w.cat === 'length') known[w.unit] = w; }); });
        var sib = Object.keys(known).length === 1 ? known[Object.keys(known)[0]] : null, noUnit = {}, sibs = {}, u0 = null, uCol = H.filter(function (h) { return h.key === 'unit'; })[0];
        // a depth cell → {ft, res: half of its last digit in ft} | {bad: text}
        function depth(h, t, r) {
            var x = _nu(t, dc), w = null, from, hq, uT = uCol ? _str(r.cs[uCol.j]) : '';
            if (!x || !_fin(x.v)) return { bad: q(t, 30) + ' under ' + q(h.src, 30) + ' is not a depth.' };
            if (x.u) {
                hq = _C().heading('x (' + x.u.replace(/[()\[\]]/g, ' ') + ')'); w = hq.unit ? K.asLen(hq.unit) : null;
                if (hq.ref === 'tvd' || hq.ref === 'tvdss') return { bad: q(t, 30) + ' under ' + q(h.src, 30) + ' is a true vertical depth. Give the measured depth.' };
                if (!w || w.cat !== 'length' || /^(?:in|mm|cm)$/.test(w.unit) || hq.bad || hq.left || hq.words !== 'x') return { bad: q(t, 30) + ' under ' + q(h.src, 30) + ' is not a depth.' };
                from = 'cells';
            } else if (h.unit) { w = K.asLen(h.unit); from = h.from0 || 'heading'; }
            else if (!_none(uT)) { w = K.asLen(K.unitOf(uT)); from = 'unit column'; if (!w || w.cat !== 'length') return { bad: q(uT, 20) + ' in the unit column is not a unit of depth.' }; }
            else if (ttl) { w = ttl.unit; from = 'title'; }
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
            var v = K.nameNums(t, dc), n = F.num(v), p, w, x, near;
            if (!_fin(n)) {
                p = F.parseSize(v.replace(/''/g, '"')); if (!p) return { bad: q(t, 30) + ' under ' + q(h.src, 30) + ' is not a size.' };
                x = _nu(v, F.dc()); K.mark(h, 'cells', /mm|cm/i.test(v) ? 'mm' : 'in'); near = od && p.how === 'mm' && x ? K.nearMm(p.in * 25.4) : null; return { in: near !== null ? near : p.in };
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
            var a = H.filter(function (h) { return h.key === k; }), what = { od: 'casing size', wt: 'weight', hole: 'hole size', top: 'top', shoe: 'shoe', toc: 'cement top', range: 'top and shoe' }[k];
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
        if (!by.od && !(by.name && _cells(T, by.name).some(function (x) { return _spec(x, dc, true).od !== null; }))) { reading(); no(0, 'NO_TARGET', 'No column gives the casing sizes. Add a column Size (in), or choose Casing size for the right column in the table of the columns.'); return out; }

        // the unit of the weights: its heading, the lines above, chosen here, else the listed weights of these sizes say which one it can be, and that is asked
        var wtU = null, wtFrom = null, wtAsk = false;
        if (by.wt) {
            var wc = _cells(T, by.wt), whole = by.wt.bad || by.wt.left && !by.wt.unit || (by.wt.unit && by.wt.unit.cat !== 'linearMass');
            if (whole || (!by.wt.unit && wc.length && wc.every(function (x) { var y = _nu(x, dc), u = y && y.u ? K.unitOf(y.u) : null; return !!u && u.cat !== 'linearMass'; }))) { by.wt.why = 'its unit is not a weight per length'; by.wt.key = null; left.push(by.wt); by.wt = null; }
            else if (by.wt.unit) { wtU = by.wt.unit; wtFrom = by.wt.from0 || 'heading'; } else if (tz.wt) { wtU = tz.wt; wtFrom = 'title'; } else if (env.unitSet) { wtU = F.unitWord(met ? 'kg/m' : 'lb/ft'); wtFrom = 'yours'; }
        }

        // ── the lines ──
        var rows = [], noKind = [], noTop = [], topless = by.top || by.range, holeBad = [], zeroToc = [], wordToc = [], linToc = [], grades = [], numbers = [], extra = [], seen = {}, deep = [], lowLin = [], oddWt = null, hi = [], longs = [], notRun = null;
        var pre = T.body.map(function (r) {      // what stands on each line, before the weights are read
            var c = function (h) { return h ? _str(r.cs[h.j]) : ''; }, x = { r: r, n: r.n, c: c, sp: _spec(c(by.name), dc, !by.od), od: null };
            if (by.od && !_none(c(by.od))) { var z = size(by.od, c(by.od), true); if (z.bad) { var s2 = _spec(c(by.od), dc, true); if (s2.od !== null && !s2.tool && !s2.tube) { x.sp2 = s2; x.od = s2.od; K.mark(by.od, 'cells', 'in'); } else x.badOd = z.bad; } else x.od = z.in; }
            if (x.od === null && !x.badOd) x.od = x.sp.od;
            return x;
        });
        if (by.wt && !wtU) {
            var n2 = { lb: 0, kg: 0 }; pre.forEach(function (x) { var y = _nu(x.c(by.wt), dc); if (!y || y.u || !_fin(y.v) || x.od === null) return; K.listed().wt.forEach(function (w) { if (Math.abs(w[0] - x.od) > 0.01) return; if (Math.abs(y.v - w[1]) <= 0.012 * w[1]) n2.lb++; if (Math.abs(y.v / KGM - w[1]) <= 0.012 * w[1]) n2.kg++; }); });
            var cu0 = {}; _cells(T, by.wt).forEach(function (x) { var y = _nu(x, dc), u = y && y.u ? K.unitOf(y.u) : null; if (u && u.cat === 'linearMass') cu0[u.unit] = 1; });      // the other cells of the column have one
            wtU = F.unitWord(Object.keys(cu0).length === 1 ? Object.keys(cu0)[0] : n2.lb !== n2.kg ? (n2.kg > n2.lb ? 'kg/m' : 'lb/ft') : (met ? 'kg/m' : 'lb/ft')); wtFrom = 'assumed';
        }
        pre.forEach(function (x) {
            var n = x.n, c = x.c, sp = x.sp, s2 = x.sp2, who = sp.text ? q(sp.text, 40) : (x.od !== null ? F.sizeName(x.od) : 'this line'), hole = null, y, bad = out.issues.length;
            var shoeT = c(by.shoe), topT = c(by.top), tocT = c(by.toc), top = null, shoe = null, toc = null, surf = false, stated = false, kind = sp.kind || (s2 && s2.kind) || null, two = sp.two || (s2 && s2.two);
            if (/^(?:(?:sub|grand)[\s-]*)?totals?\b/i.test(sp.text)) { left.push({ row: n, src: sp.text }); return; }
            // what is no casing string
            if (sp.tool || (s2 && s2.tool)) return no(n, 'BAD_KIND', 'Line ' + n + ' is a tool (' + q(sp.text, 40) + '), and a casing programme has one line for each string. Leave that line out of the table, and add the tool to its string in the tally.');
            if (sp.tube) return no(n, 'BAD_KIND', 'Line ' + n + ' (' + q(sp.text, 40) + ') is no casing: a casing programme holds casing and liners. Leave that line out, and write it as a line of its own, for example: tubing ' + (x.od !== null ? _zTxt(x.od) : '3-1/2"') + ' to ' + (met ? '2900 m' : '9500 ft') + '.');
            if (by.hole && !_none(c(by.hole))) { y = size(by.hole, c(by.hole), false); if (y.bad) return no(n, 'BAD_NUMBER', 'Line ' + n + ': ' + y.bad); hole = y.in; }
            var R = by.range ? /^(\d[\d.,\s]*?(?:\s*[a-z']+)?)\s*(?:-|~|\u2013|\bto\b)\s*(\d[\d.,\s]*(?:\s*[a-z']+)?)$/i.exec(c(by.range)) : null;
            if (by.range && !by.shoe) { if (R) { topT = R[1]; shoeT = R[2]; if (!/[a-z']/i.test(topT)) topT += ' ' + ((/[a-z']+$/i.exec(shoeT) || [''])[0]); topT = topT.trim(); } else shoeT = c(by.range); }
            var hT = by.top || by.range, hS = by.shoe || by.range;
            if ((sp.hole || (hole !== null && x.od === null)) && !x.badOd && !kind) {
                y = _none(shoeT) ? null : depth(hS, shoeT, x.r); if (hole === null) hole = x.od;
                return no(n, 'NO_TARGET', 'Line ' + n + ' has a hole and no casing. Leave it out of the table and write the open hole as a line of its own: open hole ' + (hole !== null ? _zTxt(hole) + ' ' : '') + 'to ' + (y && !y.bad ? _dTxt(y.ft, y.unit === 'm') : (met ? '3300 m' : '10800 ft')) + '.');
            }
            if (x.badOd) return no(n, 'BAD_NUMBER', 'Line ' + n + ': ' + x.badOd);
            if (x.od === null) { y = /^(?:well )?(?:td|total depth)\b/i.test(sp.text) && !_none(shoeT) ? depth(hS, shoeT, x.r) : null; return no(n, 'NO_TARGET', 'Line ' + n + ' (' + who + ') has no casing size.' + (y && !y.bad ? ' For the total depth leave it out here and write a line of its own: td ' + _dTxt(y.ft, y.unit === 'm') + '.' : '')); }
            if (by.od && sp.od !== null && Math.abs(sp.od - x.od) > 0.02) return no(n, 'AMBIGUOUS', 'Line ' + n + ': the name says ' + F.sizeName(sp.od) + ' and the column ' + q(by.od.src, 30) + ' says ' + F.sizeName(x.od) + '. Correct one of them.');
            if (sp.sizes || (s2 && s2.sizes)) return no(n, 'AMBIGUOUS', 'Line ' + n + ' (' + q((s2 && s2.sizes ? s2 : sp).text, 40) + ') names two sizes. Write one line for each string, with one size.');
            if (two) return no(n, 'AMBIGUOUS', 'Line ' + n + ' (' + who + ') names two kinds of string. Write one of conductor, surface, intermediate, production, liner or tie-back.');
            var lin = kind === 'liner' || kind === 'slotted', what = _cap(kind ? PHRASE[kind] : 'casing') + ' ' + F.sizeName(x.od) + ' (line ' + n + ')';
            // the shoe
            if (_none(shoeT)) return no(n, 'NO_DEPTH', what + ' has no shoe depth.');
            y = depth(hS, shoeT, x.r); if (y.bad) return no(n, 'BAD_NUMBER', 'Line ' + n + ': ' + y.bad); shoe = y.ft; three3(n, y);
            // the top
            if (hT && !_none(topT) && !/^(?:at\s+)?(?:surface|surf\.?|well\s?head)$/i.test(topT)) { y = depth(hT, topT, x.r); if (y.bad) return no(n, 'BAD_NUMBER', 'Line ' + n + ': ' + y.bad); top = y.ft; stated = true; three3(n, y); }
            if (!stated && lin) return no(n, 'NO_DEPTH', _cap(PHRASE[kind]) + ' ' + F.sizeName(x.od) + ' (line ' + n + '): give its top, the depth where it hangs' + (hT ? '' : ', in a column Top') + '. Without it the liner would be drawn from the surface.');
            if (!stated) { top = 0; if (hT && _none(topT) && !/\b(?:liner|tol|hanger)\b/.test(hT.words)) noTop.push([n, x]); }      // "Liner top" says nothing of a casing
            if (top < 0 || shoe < 0) return no(n, 'OUT_OF_RANGE', what + ': a depth is 0 or more.');
            if (shoe > MAX_FT || top > MAX_FT) return no(n, 'OUT_OF_RANGE', what + ' would end at ' + dep(Math.max(shoe, top)) + ', deeper than ' + dep(MAX_FT) + '. Check the unit and the decimal mark of the depths.');
            if (!(shoe > top + EPS)) return no(n, 'BAD_ORDER', what + ': the shoe (' + dep(shoe) + ') is not below the top (' + dep(top) + ').');
            // the cement top: a depth, or the word surface, which stays a word
            if (by.toc && !_none(tocT)) {
                if (SURF.test(tocT)) surf = true;
                else if (/^(?:to\s+|at\s+)?(?:the\s+)?(?:tol|liner top|top of (?:the )?liner)$/i.test(tocT) && lin) toc = top;
                else if (/^(?:none|no|no cement|un-?cemented|not cemented|driven|jetted)$/i.test(tocT)) wordToc.push([n, tocT]);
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
            y = wtT ? _nu(wtT, dc) : null;
            if (wtT) {
                var w1 = y && y.u ? K.unitOf(y.u) : wtU; if (!y || !_fin(y.v) || !(y.v > 0) || !w1 || w1.cat !== 'linearMass') return no(n, 'BAD_NUMBER', 'Line ' + n + ': ' + q(c(by.wt), 24) + ' under ' + q(by.wt.src, 30) + ' is not a weight per length.');
                K.mark(by.wt, y.u ? 'cells' : wtFrom, w1.unit); if (!y.u && wtFrom === 'assumed') wtAsk = true; wt = w1.toCanon(y.v); wk = !!w1.metric;
            }
            [sp, s2].forEach(function (s) { if (!s || s.wt === null) return; if (wt === null) { wt = s.wt; wk = s.wtKg; } else if (Math.abs(wt - s.wt) > 0.02 * wt) no(n, 'AMBIGUOUS', 'Line ' + n + ' gives two weights: ' + _num(Math.round(s.wt * 100) / 100) + ' and ' + _num(Math.round(wt * 100) / 100) + ' lb/ft. Correct one of them.'); });
            if (wt !== null && wk) { var wl = K.listed().wt.filter(function (w) { return Math.abs(w[0] - x.od) <= 0.002 && Math.abs(w[1] - wt) <= 0.01 * w[1]; }).sort(function (a, b) { return Math.abs(a[1] - wt) - Math.abs(b[1] - wt); })[0]; if (wl) wt = wl[1]; }
            if (wt !== null) { var ps = _L().pipeSpec(x.od, wt, 'casing'); if (ps && ps.key) wt = ps.wt_ppf; }      // 47.04 lb/ft is the 47 lb/ft of the pipe table, as in a typed line
            var ls = K.listed().wt.filter(function (w) { return Math.abs(w[0] - x.od) <= 0.01; }).map(function (w) { return w[1]; });
            if (wt !== null && !oddWt && (wt > 2.673 * x.od * x.od || (ls.length && (wt > 1.6 * Math.max.apply(null, ls) || wt < 0.6 * Math.min.apply(null, ls))))) oddWt = [n, wt, x.od];
            var gT = by.grade && !_none(c(by.grade)) ? K.norm(c(by.grade)) : (gW || sp.grade || (s2 && s2.grade) || ''), g = _grade(gT); if (g.odd || (gT && !/[a-z]/i.test(gT))) grades.push([n, gT, g.text]);
            var gO = [sp.grade, s2 && s2.grade, gW].filter(function (x) { return x && _grade(x).text !== g.text; })[0]; if (gO) return no(n, 'AMBIGUOUS', 'Line ' + n + ' gives two grades: ' + q(gO, 16) + ' and ' + q(gT, 16) + '. Correct one of them.');
            if (out.issues.length > bad) return;
            // what is asked, line by line
            var nr = K.notRun.exec(x.r.cs.join(' | ')); if (nr) notRun = notRun || [n, nr[0]];
            if (!kind) noKind.push([n, x]);
            [sp, s2].forEach(function (s) { if (!s) return; if (s === s2 ? s.rem.length : s.nums.length) { if (s === s2) no(n, 'AMBIGUOUS', 'Line ' + n + ': ' + q(s.rem.join(' '), 16) + ' in ' + q(s.text, 40) + ' is not understood. Write the size alone, and the weight in a column of its own.'); else numbers.push([n, s.nums.join(' '), s.text]); } var ex = s.extra.concat(s === s2 ? s.rest.split(' ').filter(function (w) { return s.odd.indexOf(w.toLowerCase()) !== -1 && !/^(?:od|nominal|nom|in|inch)$/i.test(w); }) : []); if (ex.length) extra.push([n, ex.join(' ')]); });
            if (hole !== null && hole <= x.od + EPS) holeBad.push([n, hole, x.od]);
            if (lin && top <= Math.max(HEAD_MAX, surf0)) lowLin.push([n, top]); else if (!lin && kind !== 'tieback' && top > surf0 + HEAD_MAX) deep.push([n, top, x.od]);
            var k0 = kind || 'production', nm = _nameOf(sp.rest || !s2 ? sp : s2, kind), id = k0 + '|' + Math.round(x.od * 1000);
            if (nm.length > MAX_NAME) { longs.push([n, nm]); nm = nm.slice(0, MAX_NAME).trim(); }
            if (seen[id]) return no(n, 'AMBIGUOUS', 'Lines ' + seen[id] + ' and ' + n + ' are both ' + PHRASE[k0] + ' of ' + F.sizeName(x.od) + ', and a programme has one line for each string. For two weights in one string keep one line here, and enter the second pipe in the tally of that string.');
            seen[id] = n;
            rows.push({ line: n, kind: k0, name: nm || (kind ? NAME[kind] : F.sizeName(x.od) + ' casing'), od_in: x.od, wt_ppf: wt, grade: g.text, hole_in: hole, top_ft: top, topStated: stated, shoe_ft: shoe, toc_ft: surf ? null : toc, tocSurface: surf, _plain: !kind && !nm, _named: !!nm, _m: (h_unit(hS, x.r, shoeT) === 'm') });
        });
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
        if (mark.how === 'thousands') ask('dc', 'Depths such as ' + q(mark.one, 12) + ' were read with a mark for the thousands, as ' + mark.one.replace(/[.,]/g, '') + '. If that is wrong write them without the mark, or choose the decimal mark.', 'the depths have a mark for the thousands');
        if (mark.how === 'ambiguous' || mark.how === 'mixed') ask('dc', 'The numbers were read with a decimal ' + (dc ? 'comma' : 'point') + '. Choose the other decimal mark if that is wrong.', 'the numbers have a decimal ' + (dc ? 'comma' : 'point'));
        var three = hi.filter(function (x) { return x[1]; }); if (three.length && mark.how !== 'set') ask('dc', 'The other numbers have a decimal ' + (dc ? 'comma' : 'point') + ', so ' + q(three[0][1], 16) + ' (line ' + three[0][0] + ') was read with three decimals. Is that depth right?', 'the depths have a decimal ' + (dc ? 'comma' : 'point'));
        if (u0) ask('unit', 'No unit was given for the depths' + (noUnit.toc ? ' and the cement tops' : '') + ': they are read in ' + nameU(u0.unit) + '.' + (u0.unit === 'ft' && (sizeSaid.mm || (wtU && wtU.metric) || H.some(function (h) { return /^(?:od|hole)$/.test(h.key || '') && h.unit && h.unit.metric; })) ? ' The ' + (wtU && wtU.metric ? 'weights are in kg/m' : 'sizes are in millimetres') + ': are the depths in metres?' : ''), 'depths are in ' + nameU(u0.unit));
        if (Object.keys(sibs).length) ask('unit2', 'No unit was given for ' + _and(Object.keys(sibs).map(function (j) { return q(sibs[j].src, 30); })) + ': read in ' + nameU(sib.unit) + ', as the other depths are.', 'all depths are in ' + nameU(sib.unit));
        H.forEach(function (h) { if (DEPTH.test(h.key || '') && h.unit && ttl && h.from0 !== 'yours' && K.asLen(h.unit).unit !== ttl.unit.unit) ask('ttlU', 'The lines above the headings say ' + nameU(ttl.unit.unit) + ', and the heading ' + q(h.src, 30) + ' says ' + nameU(K.asLen(h.unit).unit) + ': ' + nameU(K.asLen(h.unit).unit) + ' are used.', 'depths are in ' + nameU(K.asLen(h.unit).unit)); });
        if (Object.keys(sizeAsk).length) ask('size', 'No unit was given for the sizes of the ' + (sizeAsk.od && sizeAsk.hole ? 'casing and the hole' : sizeAsk.hole ? 'hole' : 'casing') + ': they are read in ' + (sizeSaid.mm && sizeSaid['in'] ? 'inches up to 60 and in millimetres above' : sizeSaid.mm ? 'millimetres' : 'inches') + '.', 'sizes are in ' + (sizeSaid.mm && sizeSaid['in'] ? 'inches and millimetres as shown' : sizeSaid.mm ? 'millimetres' : 'inches'));
        if (wtAsk) ask('wt', 'No unit was given for the weights: they are read in ' + wtU.unit + '.', 'weights are in ' + wtU.unit);
        H.forEach(function (h) { if (h.key === 'shoe' && h.any && !h.mine) ask('depth', 'The column ' + q(h.src, 30) + ' says neither shoe nor setting depth: it is read as the depth of the shoe.', q(h.src, 24) + ' is the shoe depth'); });
        var gs = H.filter(function (h) { return h.guess && h.key; }); if (gs.length) { var mean = function (h) { return (KEYS.filter(function (k) { return k[0] === h.key; })[0] || ['', h.key])[1].toLowerCase(); }; ask('cols', gs.map(function (h) { return 'The heading ' + q(h.src, 30) + (h.loose ? ' is read as ' : ' stands over sizes: read as ') + mean(h); }).join('; ') + '.', q(gs[0].src, 24) + ' is the ' + mean(gs[0])); }
        if (noKind.length) ask('kind', 'No word says what kind of string ' + _lines(noKind.map(function (x) { return x[0]; })) + (noKind.length === 1 ? ' is' : ' are') + ' (' + noKind.slice(0, 6).map(function (x) { var t = x[1].sp.whole; return (t ? q(t, 20) + ' ' : '') + F.sizeName(x[1].od); }).join(', ') + '): read as production casing. For another kind write conductor, surface, intermediate or liner in the table.', _lines(noKind.map(function (x) { return x[0]; })) + (noKind.length === 1 ? ' is' : ' are') + ' production casing');
        if (noTop.length) ask('top', 'No top is given on ' + _lines(noTop.map(function (x) { return x[0]; })) + ': read from the surface, as a casing without a top.', _lines(noTop.map(function (x) { return x[0]; })) + (noTop.length === 1 ? ' starts' : ' start') + ' at the surface');
        if (holeBad.length) ask('hole', 'The hole is not wider than the casing: ' + holeBad.slice(0, 3).map(function (x) { return F.sizeName(x[2]) + ' casing in a hole of ' + F.sizeName(x[1]) + ' (line ' + x[0] + ')'; }).join(', ') + '. Are the hole and the casing size the other way round?', 'the hole and casing sizes are right');
        var str = rows.filter(function (r) { return r.kind !== 'tieback'; }).slice().sort(function (a, b) { return a.shoe_ft - b.shoe_ft || b.od_in - a.od_in; }), wrong = [];
        str.forEach(function (r, k) { var o = k ? str[k - 1] : null; if (o && r.od_in >= o.od_in - 0.002 && r.shoe_ft > o.shoe_ft + EPS) wrong.push(tell(r) + ' (line ' + r.line + ') is not smaller than ' + tell(o) + ' (line ' + o.line + '), which ends above it'); });
        if (wrong.length) ask('order', wrong.slice(0, 2).join('; ') + '. A string runs through the one outside it.', 'the casing sizes and the shoes are right');
        if (oddWt) ask('saneWt', 'The weight does not fit the size: ' + V.fmt(V.dv(oddWt[1], 'linearMass'), 0, 2) + ' ' + V.lab('linearMass', 'lb/ft') + ' for ' + F.sizeName(oddWt[2]) + ' casing (line ' + oddWt[0] + '). Check the unit of the weights.', 'the weights are right');
        if (deep.length) ask('deep', deep.slice(0, 3).map(function (x) { return F.sizeName(x[2]) + ' casing (line ' + x[0] + ') starts at ' + dep(x[1]); }).join(', ') + ', deep in the well, as a liner does. It is read as casing with that top.', _lines(deep.map(function (x) { return x[0]; })) + (deep.length === 1 ? ' is casing, no liner' : ' are casing, no liners'));
        if (lowLin.length) ask('liner', 'The liner on ' + _lines(lowLin.map(function (x) { return x[0]; })) + ' starts at ' + dep(lowLin[0][1]) + ', at the wellhead. A liner hangs in the casing outside it: is that its top?', 'the liner starts at ' + dep(lowLin[0][1]));
        if (zeroToc.length) ask('toc', 'The cement top on ' + _lines(zeroToc.map(function (x) { return x[0]; })) + ' is ' + (zeroToc[0][1] <= EPS ? '0. 0 is the depth reference' : dep(zeroToc[0][1]) + ', above ' + surfW) + '; ' + surfW + ' is at ' + dep(surf0) + '. It is read as cement to surface.', 'cement to surface on ' + _lines(zeroToc.map(function (x) { return x[0]; })));
        if (linToc.length) ask('tocLiner', 'Cement to surface on the liner of ' + _lines(linToc) + ' is read as cement to the top of the liner.', 'the cement ends at the liner top');
        if (wordToc.length) ask('tocWord', 'Under cement top ' + _lines(wordToc.map(function (x) { return x[0]; })) + ' ' + (wordToc.length === 1 ? 'says ' : 'say ') + q(wordToc[0][1], 20) + ': no cement top is stored there.', 'no cement on ' + _lines(wordToc.map(function (x) { return x[0]; })));
        var above = hi.filter(function (x) { return x[1] === null; }); if (above.length) ask('above', 'The shoe on ' + _lines(above.map(function (x) { return x[0]; })) + ' (' + dep(above[0][2]) + ') stands above ' + surfW + ' (' + dep(surf0) + ').', 'that shoe depth is right');
        if (grades.length) ask('grade', 'A grade is one word with a letter in it, such as L80: ' + grades.slice(0, 3).map(function (x) { return q(x[1], 20) + ' (line ' + x[0] + ') is stored as ' + q(x[2], 20); }).join(', ') + '.', 'the grades are right');
        if (notRun) ask('notrun', 'Line ' + notRun[0] + ' says ' + q(notRun[1], 24) + ' and is drawn like the others. Take it out of the table if it is not in the well.', 'every line is in the well');
        if (longs.length) ask('long', 'The name on ' + _lines(longs.map(function (x) { return x[0]; })) + ' is longer than ' + MAX_NAME + ' characters: the first ' + MAX_NAME + ' are kept.', 'a shorter name will do');
        if (numbers.length) ask('names', 'The number ' + q(numbers[0][1], 16) + ' in ' + q(numbers[0][2], 40) + ' (line ' + numbers[0][0] + ') is kept in the name only' + (numbers.length > 1 ? ', and so are the numbers of ' + _lines(numbers.slice(1).map(function (x) { return x[0]; })) : '') + '.', 'the numbers belong to the names');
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
        if (a.length) out.push((a.length === R.rows.length && a.length > 1 ? 'No top is given: every string starts' : _and(a.map(function (r) { return r.name; })) + (a.length === 1 ? ' starts' : ' start')) + ' at ' + V.depth(0) + ', as a typed casing line without "from".');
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
