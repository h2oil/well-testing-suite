// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: typed commands and text readers (schem-cmd)
// docs/WELL-SCHEMATIC-PLAN.md sections 8 and 14 L5 (release 6.0, wave 1). Frozen contract: tests/_schem-shapes.js (PHRASES, DESCRIBE,
// SHAPE.parse / cmd / cmdArgs / plan / planMore, CODES.cmdErrors); lane fixture tests/_schem-l5.js.
//
// PURPOSE
//   Plain words typed into the command box become operations on the schematic ("packer at 2500 m", "tubing 3-1/2" to 3000 m",
//   "nipple 50 m above the packer"); a pasted multi-line description builds a whole well. Deterministic: a quote-aware splitter, a
//   set of anchored forms whose every slot is read strictly (a number that is not used makes the line an error that names it), a name
//   matcher — no network, no language model. Nothing is applied here: plan() is a dry run on a copy and returns preview lines in display
//   units; the page shows them and commits the result as one undo step. The text readers turn a pasted tally, a list of formation tops
//   or a list of measured joint lengths into plain data for the page.
//   A data module: no page in window.WTS_calcRegistry, no DOM, no storage, no timers. WTS_schem_fmt (numbers, units, sizes),
//   WTS_schem_lib (names, samples, templates), WTS_schem (operations), WTS_tubulars (listed sizes), WTS_wp_integrity (grades),
//   WTS_schem_draw (symbol info) and WTS_import (decimal mark of a paste) are read at call time.
//
// PUBLIC API (window.WTS_schem_cmd)
//   parse(text, env) → {ok, cmds:[{op, args, src}], errors:[{code, text, at, candidates:[]}]}        at = the 0-based command in the entry
//   plan(M, textOrCmds, env) → {ok, M2, lines:[{kind:'do'|'note'|'ask'|'error', text}], sel:[ids], label, errors:[], cmds, ask, page, pageArg}
//     M2 = the model after every command (null when ok is false: nothing is applied unless every line parsed and ran); ask = true when a
//     line needs the user's confirmation (a name matched only by a one-letter typo); page = 'undo' | 'redo' | 'select' | 'view' | 'zoom'
//     for a command the page runs itself (M2 is then an unchanged copy; pageArg says what: {ids} | {view} | {zoom}). 'select', 'view' and
//     'zoom' are offered only when env.pageCmds lists them (the page that runs them says so); otherwise the line answers UNKNOWN_VERB with
//     the reason.
//   describe(M, env) → {ok, lines:[text], text, left:[text]}     the well as command lines that rebuild it on a blank model (the first line
//     is "new schematic"); numbers in the display unit with a decimal point and no group marks (read back in either number format), as
//     many digits as the value needs; left = what the lines cannot carry (revisions, assembly records, surface equipment …)
//   complete(text, env) → [{text, label, kind}]      at most 8 suggestions for the box; text = the whole new box text
//   readTable(text, env) → {ok, rows, columns, header, delim, decimalComma, dcHow, assumed, unknown, issues, check, total_ft, notes}
//   readTops(text, env) → {ok, tops:[{n, name, top_ft, bot_ft, rock}], issues, assumed, decimalComma, notes}
//   readJoints(text, env) → {ok, lens_ft, count, total_ft, issues, assumed, decimalComma, notes}
//   The three readers also return reading = how each column was read: [{n, src, means, how:'heading'|'cells'|'yours', unit, from:'heading'|'units row'|'title'|
//     'unit column'|'cells'|'yours'|'assumed', first, last, numeric}], and doubts = what was taken for granted: [{key, text, say}]. ok says that there is no
//     issue; a caller stores the result only when doubts is empty or each say was confirmed (rule R-CLOSED, plan section 17.9). env.cols = {<n>: {key, unit}}:
//     the choices made by hand; env.unitSet = env.metric was chosen for the numbers without a unit
//   env = {metric:bool, sid:<active string>, sel:[ids], ctx:{tvdAt}, fmt:<a WTS_schem_fmt view>, mode:'fit'|'push', pageCmds:[…],
//          dc:bool (readers: the decimal mark to use), aliases:{name: kind} (readTable), start_ft (readTable: depth of the first row; a line
//          without a name can be a joint of the pipe above only where it is given: a caller that looks the lines up in a string leaves it out),
//          string (readTable: which string of a table that holds several), typed:true (readJoints: a list in a typed line, no table)}
//   EXAMPLES   phrases for the command box (written in metres, so they are safe to show in either unit system)
//   HELP       [{title, lines}] — the grammar in words
//
// GRAMMAR (plan section 8; verbs optional where unambiguous; capital letters, filler words, a trailing full stop do not matter)
//   [add|insert|place|put|set|run] ITEM [SIZE] at|@ DEPTH [and DEPTH …] [on STRING] [, FIELD VALUE …]     ITEM DEPTH-WITH-UNIT (no "at")
//   ITEM [DISTANCE] above|below REF [, FIELD VALUE …]        the gap between the item and REF (0 = right next to it)
//   N jts|joints [of SPEC] above|below REF   add N joints [of SPEC]   add joints L1, L2 … [UNIT]   add LENGTH of [SPEC] PIPE [above|below REF]
//   tubing|string [SPEC] [from DEPTH] to DEPTH   tubing SPEC   long|short|work string …   drill pipe SPEC to DEPTH   new [KIND] string …   SPEC to DEPTH (the current string)
//   tail to DEPTH (keep the deepest packer, add or shorten the pipe below it)   space out to DEPTH [with L1, L2 … pups]
//   SPEC casing|liner|conductor|surface casing|… [from DEPTH] [to DEPTH] [in SIZE hole]   open hole [SIZE] to DEPTH   td DEPTH
//   cement top DEPTH [on STRING]   perforate D1 to D2 [and D3 to D4] [N spf] [N deg] [open|squeezed|planned]
//   formation|top NAME at DEPTH [to DEPTH] [ROCK]   bridge plug|cement plug|cement retainer|sand fill|pbtd|fish at DEPTH [to DEPTH]
//   mark NAME at DEPTH   [control|electric|chemical|fibre] line|cable to REF [on the left|right]
//   move REF to DEPTH | up|down [N | DISTANCE] | [DISTANCE] above|below REF   delete|remove REF …   duplicate REF   select REF   row N
//   group REF … [as TAG]   ungroup TAG   open|close REF   set|change FIELD [of REF] to VALUE   FIELD VALUE (the selection)
//   datum RKB [ELEVATION]   ground level D   water depth D   offshore | onshore   title T   drawing no T   drawn by T   checked by T
//   approved by T   status T   drawing note T   labels on|off|all   second line …   shoes|marks|rock|numbers|tvd|barriers on|off
//   scale fit|true   theme dark|paper|auto   keep depths on|off   paper A4|A3|Letter|Tabloid [landscape]   zoom in|out   whole well
//   tally | drawing | sheet | assemblies   new schematic   sample NAME   layout NAME   template NAME [to DEPTH]   undo   redo
//   REF = row N [of STRING] | rows A-B | a catalogue or row name ("the packer", "the second packer", "packer 2") | a row code (PKR1) |
//         top | bottom | the [SIZE] shoe | the liner top | the top / bottom perforation | td | pbtd | top|base of FORMATION | mark NAME |
//         it | the selection. A singular name with several matches is a question; a plural or all / every / each ("the packers", "all
//         nipples") names every match; "the perforation" with several intervals asks, "the perforations" are all of them
//   Several commands per entry: a new line, ";" or " then " (not inside a quoted text "…", where "" is one quote mark). A line that
//   starts with # is a comment. DEPTH = a number in the app format with an optional length unit; without a unit the display unit is
//   taken and the preview says so; "… tvd" goes through the survey. SIZE = 9-5/8, 9 5/8", 9.625 in, 244.5 mm, or a bare number that is
//   a listed pipe size. A name that matches one catalogue entry only by a one-letter typo is only ever a question; more than one
//   candidate is listed and never applied. A command word that is also the start of an exact catalogue name ("top …", "bridge plug")
//   asks which is meant, unless the line starts with add / insert / place / put (then it is the item); an exact catalogue name placed at
//   a depth wins over every other command word. A casing line changes the casing string of that kind and size that is drawn already
//   (its top, its shoe), and adds a new one when there is none or when it starts with add / run / new.
//
// (plan section 19.11)  a string inside the tubing, one command op (innerTo), read before every other form:
//   [run|hang|add] [new] NAME [SPEC] [inside STRING] [from DEPTH | from the wellhead] [to DEPTH] [, FIELD VALUE ...]   NAME = velocity string | siphon
//   string | coiled tubing | inner string, or the name of one that is there; SPEC NAME ...; run SPEC inside STRING ...; template velocity [to DEPTH].
//   Fields: hang sealed|open|none, pipe coiled tubing|tubing|drill pipe, kind permanent|work, id, grade, connection, joint length, name. DEPTH is also
//   [DISTANCE] above|below REF, and for the end REF. The line changes the string that is there, unless it says new or add. "at D" alone is a question.
//   pull|remove STRING; STRING NAME to DEPTH. "the tubing" is the tubing around it, whichever tab is active. All of it only while
//   WTS_schem.FEATURES.velocityTemplate is on, or for a string that is in the well already.
//
// (review, plan section 17.6)  "[SIZE] shoe at D" and "liner top at D" are the ends of a casing string. An item goes on a string its catalogue
//   roles fit: the current one, else the only one, else it is a question; "on STRING" is obeyed. The two depths of a string share their unit.
//   "up 20" after a name asks metres or rows. With the decimal comma, 2.500 and 2550,2560 are questions.
//
// (review, plan section 17.7)  A line that does not read is tried once more in the everyday forms of ALTS (raise / lower / pull, "to D above REF",
//   "at the bottom", "at surface", D1-D2 for plugs and formations, "set the REF FIELD to V" ...): a line that reads never changes its meaning, and the
//   preview says in full what is done. "REF at D" picks one of several; replace REF with ITEM; a plug, an interval, a mark and a formation move too.
//   Several items parted by commas are refused with the way to part them.
//
// (rule R-CLOSED, plan section 17.9)  After each command of plan() the ledger (_verify) reads the typed line once more on its own and compares it with what
//   changed in the well: every number in its place and unit, every word, every stored name, only the named string. What does not agree is refused.
//
// ERROR CODES   EMPTY UNKNOWN_VERB UNKNOWN_ITEM AMBIGUOUS NO_DEPTH BAD_NUMBER BAD_UNIT NO_TARGET TVD_NO_SURVEY OUT_OF_RANGE, and the
//   engine's own codes when an operation refuses (OUT_ABOVE, NO_PIPE, WOULD_CUT, BAD_KIND …).
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var MAX_DEPTH_FT = 60000, MAX_CMDS = 200, MAX_LINE = 1000, MAX_ENTRY = 200000, EPS = 1e-6, MAX_SUGGEST = 8, MAX_READ_ROWS = 2000;

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
    function _clip(t) { t = String(t); return t.length > 299 ? t.slice(0, 296) + '\u2026' : t; }
    // user text quoted inside a message, never markup (< > shown as the single angle quotes, a cut marked with an ellipsis; review
    // L5V-7); an inch mark inside it is kept as the double prime (the quote marks stay the
    // message's own; review WSB-M6)
    function _q(t, n) { t = String(t).replace(/"/g, '\u2033').replace(/</g, '\u2039').replace(/>/g, '\u203a'); n = n || 40; return '"' + (t.length > n ? t.slice(0, n - 1) + '\u2026' : t) + '"'; }
    function _noTags(t) { return String(t).replace(/</g, '\u2039').replace(/>/g, '\u203a'); }      // typed words said again are never markup
    // a label of at most 60 characters (the undo list, the button title): cut at a word, ending in an ellipsis and no full stop
    function _label(t) {
        t = String(t);
        if (t.length <= 60) return t;
        var c = t.slice(0, 59), k = c.lastIndexOf(' ');
        if (k > 30) c = c.slice(0, k);
        return c.replace(/[\s,;:.(]+$/, '') + '\u2026';
    }
    function _err(code, text, cands) { return { err: { code: code, text: _clip(text), candidates: cands || [] } }; }
    function _plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
    function _cap(t) { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); }

    function _F() { var f = G.WTS_schem_fmt; return (f && typeof f.num === 'function' && typeof f.unitWord === 'function' && typeof f.parseSize === 'function') ? f : null; }
    function _L() { var l = G.WTS_schem_lib; return (l && typeof l.find === 'function' && typeof l.entry === 'function') ? l : null; }
    function _S() { var s = G.WTS_schem; return (s && s.op && typeof s.op.placeAt === 'function') ? s : null; }
    function _view(env) {      // the number format for message text: the caller's view over the shared one
        var f = (env && _isObj(env.fmt)) ? env.fmt : null, b = _F() || {}, out = {};
        ['depth', 'len', 'sizeName', 'fmt', 'dia', 'dv', 'lab'].forEach(function (k) {
            out[k] = (f && typeof f[k] === 'function') ? f[k] : (typeof b[k] === 'function' ? b[k] : function (v) { return String(v); });
        });
        return out;
    }
    function _metric(env) { if (env && typeof env.metric === 'boolean') return env.metric; var f = _F(); return !!(f && f.metric()); }
    var ZW = /[\u200b-\u200d\u2060\ufeff]/g, CTRL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
    function _norm(s) {
        return String(s == null ? '' : s).replace(ZW, '').replace(CTRL, ' ').replace(/[\u2032\u2019\u2018`\u00b4]/g, "'").replace(/[\u2033\u201d\u201c\u201e]/g, '"')
            .replace(/[\u00a0\u2009\u202f\t]/g, ' ').replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ').trim();
    }
    // a line as a command reads it: filler at the start and the end, a trailing full stop (a closing quote keeps what is inside it)
    var FRAC = { '\u00bc': '1/4', '\u00bd': '1/2', '\u00be': '3/4', '\u215b': '1/8', '\u215c': '3/8', '\u215d': '5/8', '\u215e': '7/8' };
    function _fracs(s) {      // "3\u00bd" is 3 1/2: the fraction characters outside a quoted text
        if (!/[\u00bc-\u00be\u215b-\u215e]/.test(s)) return s;
        var out = '', q = false;
        for (var i = 0; i < s.length; i++) {
            var c = s.charAt(i);
            if (c === '"' && (q || _opens(s, i))) q = !q;
            out += (!q && _own(FRAC, c)) ? (/\d$/.test(out) ? ' ' : '') + FRAC[c] : c;
        }
        return out;
    }
    // a dash, a dot, a star or a number in front of a line of a list: never a part of the command, for the grammar and for the ledger alike
    var LIST_MARK = /^(?:[-\u2013\u2014*\u2022\u00b7>]+(?:\s+|(?=[a-z]|\d[\d \/.-]*"))|\(?\d{1,2}[.)]\s+)+(?=[a-z\d"(])/i;
    function _clean(src) {
        var s = _fracs(_norm(src)).replace(LIST_MARK, '');
        s = s.replace(/^(?:(?:please|then|and then|now|ok|okay)[,:]?\s+)+/i, '');
        for (var k = 0; k < 3; k++) { if (!/"$/.test(s)) s = s.replace(/\s*[.!?]+$/, ''); s = s.replace(/[,\s]+please$/i, '').replace(/[\s,:]+$/, ''); }
        return s.trim();
    }
    // a text value: "…" with "" for one quote mark is taken as it is; otherwise the words
    function _unq(v) {
        var t = String(v == null ? '' : v).trim(), m = /^"((?:[^"]|"")*)"$/.exec(t);
        if (m) return m[1].replace(/""/g, '"');
        // the outer pair round a text that holds inch marks: "5-1/2" tool"
        m = /^"(.*\S.*)"$/.exec(t); return m && /\d"/.test(m[1]) && !/(^|[^\d])"/.test(m[1]) ? m[1] : t;
    }

    // ── a name that holds a depth ──────────────────────────────────────────────────────────────────────────
    // A name typed without quote marks that holds a depth ("3190 m", "3190 to", a number at its end) or one of the words at, to, from is
    // where a line was cut in the wrong place: it is always a question, never stored. A name in quote marks is taken as it stands.
    //   kind 'layer'  a formation, a mark: any number at the end, any number with a length unit, at / to / from anywhere
    //        'name'   strings, rows, groups, labels, lines, intervals, plugs: the same, but a number at the end only from three digits (a size stays: 9-5/8)
    //        'text'   the title block and the other text fields (grade, serial number ...): a depth with its unit, at / to / from before a number or at an end
    var NAME_DEPTH = /(?:^|[\s(\-])[-+\u2212]?\d[\d.,]*\s*(?:metres?|meters?|mtrs?|mmd|mtvd|ftmd|fttvd|m|feet|foot|ft|md|tvd|')(?=$|[\s,;:)\-])/i;
    // two depths with a dash or a wave between them ("9000-9400", "9000 ~ 9400 ft"): a range of depths, never a part of a layer's name. One number of three digits
    // beside letters stays in a name ("J-120"); four digits beside a dash are a depth ("9000-Chalk", "KOP-3000") and are asked about (type2-1)
    var NAME_RANGE = /(?:^|[^\d.,])\d{2,}(?:[.,]\d+)*\s*(?:m|ft|metres?|meters?|feet|')?\s*[-~]\s*\d{3,}|(?:^|[^\d.,])\d{1,3}(?:[., ]\d{3})*(?:[.,]\d+)?\s*(?:m|ft)?\s*[-~]\s*\d+(?:[.,]\d+)?\s*(?:m|ft)?\s*(?:[,;\/&]|and\s)\s*[a-z]|\d{4,}\s*[-~]|[-~]\s*\d{4,}/i;
    function _nameAsk(t, kind) {
        t = _norm(t);
        if ((kind === 'layer' || kind === 'mark') && NAME_RANGE.test(t)) return true;
        if (NAME_DEPTH.test(t) || /(?:^|\s)(?:at|to|from|@)$|^(?:at|to|from|@)(?:\s|$)|(?:^|\s)(?:at|to|from)\s+[-+\u2212]?\d|@\s*\d/i.test(t)) return true;
        if (kind === 'text') return false;
        // a depth anywhere in the name of a layer, with or without a unit: "Dover 9000, Calais" (flow1-1); a word that belongs to the depth behind it (type1-13)
        if ((kind === 'layer' || kind === 'mark') && (/(?:^|[\s(\/,;:])\d{3,}(?:[.,]\d+)*(?=$|[\s),;:\/])/.test(t) || (kind === 'layer' && /\s(?:base|bottom|top|tops)$/i.test(t)) || /\s(?:about|near|around|approximately|starts?|starting|extends?|extending|begins|ends|goes|runs)$/i.test(t))) return true;
        // a word that only makes sense beside a depth, at the end of the name or after a number of three digits: "Buckeye between 3190 and", "Buckeye below"
        if (/\s(?:and|through|thru|until|till|between|below|above|under|depth|-)$/i.test(t) || /(?:^|\s)\d{3,}(?:[.,]\d+)*\s+(?:and|through|thru|until|till|down|top|base|bottom|-)(?:\s|$)/i.test(t)) return true;
        return /\s(?:at|to|from)\s/i.test(t) || (kind === 'layer' || kind === 'mark' ? /(?:^|\s)[-+\u2212]?\d[\d.,]*$/ : /(?:^|\s)[-+\u2212]?\d{3,}(?:[.,]\d+)*$/).test(t);
    }
    // A setting, a size or a serial number that was typed behind a name without a comma belongs to a field of its own ("DHCI valve 1500 psi", "NIP-1 id 2.75 in",
    // "NIP-1 serial S-81"): asked, never stored in the name (review of 6.1, TYPED3-2) → where that part starts in the name, or -1. "Gas lift valve 2" is a name
    var _PU = '(?:psig?|psia|bar[ga]?|kpa|mpa)\\b', _NU = '[:=]?\\s*(?:of\\s+)?[.,]?\\d[\\d.,/\\-]*', _LU = '\\s*(?:mm|cm|in|inch|inches|"|\\u2033)(?=$|[\\s,;)])';
    var NAME_VALUE = [new RegExp('(?:^|\\s)((?:with\\s+)?(?:(?:injection\\s+)?valve|opening pressure|set(?:ting)? pressure|opens|cracking pressure)(?:\\s+[a-z]+){0,3}\\s*' + _NU + '\\s*' + _PU + ')', 'i'),
        new RegExp('(?:^|\\s)((?:i\\.?d\\.?|(?:in(?:side|ner)|internal) (?:diameter|dia\\.?|bore)|o\\.?d\\.?|(?:out(?:side|er)|external) (?:diameter|dia\\.?)|no-?go(?: bore)?|seal bore|wall(?: thickness)?|w\\.?t\\.?)\\s*' + _NU + '(?:' + _LU + '|$|(?=\\s)))', 'i'),
        new RegExp('(?:^|\\s)((?:bore|drift)\\s*' + _NU + '(?:' + _LU + '))', 'i'), /(?:^|\s)((?:serial|s\/n|part)(?:\s+(?:no\.?|number))?\s*[:=]?\s*\S*\d)/i,
        new RegExp('(?:^|\\s)(\\d[\\d.,/\\-]*' + _LU + '\\s*(?:i\\.?d\\.?|o\\.?d\\.?|wall|w\\.?t\\.?|seal bore|bore)(?=$|\\s))', 'i')], NAME_PSI = new RegExp('(?:^|\\s)(\\d[\\d.,]*\\s*' + _PU + ')', 'i');
    function _nameValue(t, thin) {
        var at = -1;
        NAME_VALUE.concat(thin ? [NAME_PSI] : []).forEach(function (re) { var m = re.exec(t), n; if (!m) return; n = m.index + m[0].indexOf(m[1]); if (at < 0 || n < at) at = n; });
        return at === 0 ? -1 : at;      // a name that is nothing but the value: "Seal bore 2" stays a name
    }
    function _nameValueErr(t, n, src, what, env) {
        var s = _clean(src), at = s.toLowerCase().lastIndexOf(t.toLowerCase()), nm = t.slice(0, n).replace(/[\s,]+$/, ''), rest = t.slice(n), out, two = at < 0 ? '' : s.slice(0, at) + nm + ', ' + rest + s.slice(at + t.length), whole = at < 0 ? '' : s.slice(0, at) + '"' + t.replace(/"/g, '""') + '"' + s.slice(at + t.length), ok = function (l) { return !!l && l.length < 150 && !/[<>]/.test(l) && _reads(l, env); };
        out = _err('AMBIGUOUS', 'Is ' + _q(t) + ' the whole name of the ' + what + '? ' + _q(rest) + ' looks like a value of its own.' + (ok(two) ? ' For the value write: ' + two + '.' : ' For the value put a comma in front of it.') + (ok(whole) ? ' If it is the name, put it in quote marks: ' + whole + '.' : ' If it is the name, put it in quote marks.'));
        out.err.name = true; return out;
    }
    // a line is offered only when it reads: the question that it answers must not come back, and no depth starts with 00 (type2-7, type2-12)
    var _offering = 0, _typed = '';      // _typed: the line as it was typed (a rule of ALTS may have changed what is read)
    function _reads(lines, env) {
        if (_offering) return true;
        var keep = _tvdSeen, ok = true;
        _offering++;
        try { ok = lines.split(/;\s+/).every(function (l) { var r = _one(l, env); return !!(r && r.cmd); }) && !/(?:^|\s)0\d/.test(lines); } catch (e) { ok = false; }
        _offering--; _tvdSeen = keep;
        return ok;
    }
    // "9 000 ft": a space as thousands mark, outside quote marks
    function _joinGroups(s) {
        return s.split(/("(?:[^"]|"")*")/).map(function (p, i) { return i % 2 ? p : p.replace(/(^|[\s(~@-])([1-9]\d{0,2})((?: \d{3})+)(?![\d\/])/g, function (x, a, b, c) { return a + b + c.replace(/ /g, ''); }); }).join('');
    }
    function _nameErr(t, src, what, env) {
        var layer = what === 'formation' || what === 'mark', s = _clean(layer && _typed && !_offering ? _typed : src), j = layer ? _joinGroups(s) : s;
        if (layer && j !== s && !_offering) {
            var jl = j.replace(/^((?:add\s+)?(?:formation|mark)\s+(?!.*\s(?:at|from)\s).*?[^\s\d]\S*)\s+(\d{4,})/i, '$1 at $2'), whole = null, r;
            if (_reads(jl, env)) {
                var q0 = '"' + t.replace(/"/g, '""') + '"', a0 = s.toLowerCase().lastIndexOf(t.toLowerCase()), l0 = a0 < 0 ? '' : s.slice(0, a0) + q0 + s.slice(a0 + t.length);
                if (/\d$/.test(t) && l0 && l0.length < 110 && _reads(l0, env)) whole = l0;
                r = _err('AMBIGUOUS', 'Is the space in the number a thousands mark? Then write: ' + jl + '.' + (whole ? ' If ' + _q(t) + ' is the whole name write: ' + whole + '.' : ''));
                r.err.name = true; return r;
            }
            _offering++; try { r = _one(j, env); } catch (e) { r = null; } _offering--;
            if (r && r.err && r.err.name) return _nameErr0(j.replace(/^(?:add\s+)?(?:formation|mark)\s+/i, ''), j, what, env);
        }
        return _nameErr0(t, src, what, env);
    }
    function _nameErr0(t, src, what, env) {
        var s = _clean(src), s0 = !_offering && _typed && (what === 'formation' || what === 'mark') && s.length <= _typed.length + 12 ? _clean(_typed) : s, at = s.toLowerCase().lastIndexOf(t.toLowerCase()), q = '"' + t.replace(/"/g, '""') + '"', line = at < 0 ? '' : s.slice(0, at) + q + s.slice(at + t.length), out;
        var fm = what === 'formation' ? /^formation(?: top)?\s+(\D.*?),?\s+(\d{3,}[\d.,]*?(?:\s*(?:m|ft|metres?|meters?|feet))?),?\s+(?:to\s+)?(?:(?:at|from|@)\s+)?(\d.*)$/i.exec(s) : null;
        var two = _twoLayers(s, what, env) || _twoLayers(s0, what, env), rg = fm ? 'formation ' + fm[1] + ' from ' + fm[2].trim() + ' to ' + fm[3] : '';
        if (line && !(line.length < 120 && !/[<>]/.test(line) && _reads(line, env))) line = '';
        out = _err('AMBIGUOUS', 'Is ' + _q(t) + ' the whole name of the ' + what + '? It holds a depth, or a word that goes with one (at, to, from ...).' + (fm && !two && parseFloat(fm[2]) < parseFloat(fm[3]) && !/\s(?:at|to|from)$/i.test(fm[1]) && _reads(rg, env) ? ' For a top and a base write: ' + rg + '.' : '') +
                   two + (two && line.length + two.length > 130 ? '' : line ? ' If it is the name, put it in quote marks: ' + line + '.' : ' If it is the name, put it in quote marks.'));
        out.err.name = true;
        return out;
    }
    // "formation Dover 9000, Calais 9500", "formation Dover 9000-9400, Calais 9400-9800", "Dover 9000 Calais 9500": the lines to type instead; '' when the line does not
    // read whole as names with their depths
    var ONE_LAYER = /^(?:tops?\s*:?\s+)?("(?:[^"]|"")+"|[a-z][^,;\/&]*?)\s*[,:=(@]?\s*(?:(?:at|from|@)\s+)?(\d[\d.,]*?)\s*(m|ft|metres?|meters?|feet)?\s*(?:(?:-|~|\bto\b)\s*(\d[\d.,]*?)\s*(m|ft|metres?|meters?|feet)?)?\s*[)]?(?:\s*[,;\/&]\s*(?:and\s+)?|\s+and\s+|\s*$|\s+(?=[a-z"(]))/i;
    function _layerList(text) {
        var out = [], rest = text.trim(), m, i, u;
        while (rest !== '') {
            m = ONE_LAYER.exec(rest);
            if (!m || !m[0].length || out.length > 20 || /^(?:to|and|base|top|bottom|through|down|at|from|between|depth|thick|thickness|gross|net|for|about|m|ft|feet|metres?|meters?|md|tvd|')(?=\s|$)/i.test(m[1])) return [];
            out.push({ n: m[1].trim(), a: m[2], ua: m[3] || '', b: m[4] || '', ub: m[5] || '' });
            rest = rest.slice(m[0].length).trim();
            u = /[,;\/&]\s*(?:and\s+)?$/.test(m[0]) ? null : /^([a-z][a-z ]*?)\s*(?:[,;\/&]\s*(?:and\s+)?|\s+and\s+|$)/i.exec(rest);      // its rock behind the depth
            if (u && _rock(u[1])) { out[out.length - 1].rock = u[1]; rest = rest.slice(u[0].length).trim(); }
        }
        for (i = out.length - 1, u = ''; i >= 0; i--) { u = out[i].ub || out[i].ua || u; out[i].u = u; }
        for (i = 0, u = ''; i < out.length; i++) { u = out[i].u = out[i].u || u; }
        return out;
    }
    function _twoLayers(s, what, env) {
        var m = what === 'formation' || what === 'mark' ? /^(?:add\s+)?(?:formation|mark)s?\s+(.+)$/i.exec(s) : null, a = m ? _layerList(m[1]) : [], t;
        if (a.length < 2 || (what === 'mark' && a.some(function (x) { return x.b; }))) return '';
        t = a.map(function (x) { var u = function (v) { return v ? ' ' + v : ''; }; return what + ' ' + x.n + (x.b ? ' from ' + x.a + u(x.ua || x.u) + ' to ' + x.b + u(x.ub || x.u) : ' at ' + x.a + u(x.ua || x.u)) + u(x.rock); });
        if (!_reads(t.join('; '), env)) return '';
        return ' For ' + (a.length === 2 ? 'two' : a.length) + ' ' + what + 's write: ' + t.join('; ') + '.';
    }
    // "formation Balder 9500 thick 80 ft", "... from 9500 ft for 80 ft", "... at 9500 ft, 80 ft thick": the thickness gives the base (type3-7) → the line to read | null
    var FORM_THICK = (function () { var N = "(\\d[\\d.,]*)\\s*(m|ft|feet|foot|metres?|meters?|')?", H = '^((?:add\\s+)?formation(?:\\s+top)?\\s+(?!at\\s|from\\s).*?[^\\s,])\\s*,?\\s+(?:(?:at|from|@)\\s*)?' + N + '\\s*,?\\s+(?:and\\s+)?(?:with\\s+)?(?:a\\s+)?', R = '((?:\\s+[a-z][a-z ]*)?)$', T = '(?:thick(?:ness)?|gross)';
        return [new RegExp(H + '(?:' + T + '\\s+(?:of\\s+|is\\s+)?|for\\s+)' + N + '(?:\\s+thick)?' + R, 'i'), new RegExp(H + N + '\\s+' + T + R, 'i')]; })();
    function _thick(s, env) {
        var m = FORM_THICK[0].exec(s) || FORM_THICK[1].exec(s), F = _F(), a, b, u, t;
        if (!m) return null;
        a = F.num(m[2]); b = F.num(m[4]); u = m[3] || m[5] || (_metric(env) ? 'm' : 'ft');
        if (!_fin(a) || !_fin(b) || !(b > 0) || (m[3] && m[5] && F.unitWord(m[3]).unit !== F.unitWord(m[5]).unit)) return null;
        t = String(Number((a + b).toFixed(6)));
        return m[1] + ' from ' + m[2] + ' ' + u + ' to ' + (F.dc() ? t.replace('.', ',') : t) + ' ' + u + (m[6] || '');
    }
    var NAME_FIELDS = { name: 'name', label: 'name', grp: 'name', rock: 'text', grade: 'text', conn: 'text', topEnd: 'text', botEnd: 'text', material: 'text', equip: 'text', partNo: 'text', maker: 'text', serial: 'text' };
    var NAME_WHAT = { form: 'formation', mark: 'mark', line: 'line', group: 'assembly', perf: 'interval', plug: 'plug', casing: 'string', stringTo: 'string', innerTo: 'string', setRef: 'depth datum' };
    // a word that names equipment, also with one letter wrong: at the end of a name it says that the line means the thing and not a layer called so
    var EQUIP = 'plug plugs packer packers retainer fish fill cement casing liner tubing nipple sleeve valve perforations perforation perfs hanger mandrel string bp cibp pkr pkrs sssv scssv ssd glm csg tbg lnr jt jts cplg assy nip retainers sleeves nipples valves'.split(' ');
    var EQUIP2 = 'joint joints coupling couplings assembly shoe collar collars anchor pump choke guide seal seals gauge sub tool tools pup pups weg tac esp spm trsv dhsv cmt plg perf anchors catcher carrier jar bumper screen screens packoff'.split(' ');      // only where the line does not say formation or mark
    function _oneOff(a, b, min) {      // one letter more, less or other, or two letters swapped
        if (a === b) return true; if (a.length < (min || 5) || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
        var i = 0, j; while (i < a.length && a.charAt(i) === b.charAt(i)) i++;
        for (j = 0; j < 4; j++) { var x = j === 0 ? a.slice(i + 1) : (j === 1 ? a.slice(i) : (j === 2 ? a.slice(i + 1) : a.charAt(i + 1) + a.charAt(i) + a.slice(i + 2))), y = j === 0 ? b.slice(i) : (j === 1 ? b.slice(i + 1) : (j === 2 ? b.slice(i + 1) : b.slice(i))); if (x === y) return true; }
        return false;
    }
    var PLACEW = ['below', 'above', 'bottom', 'between', 'under', 'depth', 'starts', 'until', 'through', 'middle', 'around', 'about', 'after', 'before', 'without', 'maybe', 'unless', 'except', 'instead'];
    var NOTW = { not: 1, never: 1, minus: 1, plus: 1, twice: 1, both: 1, without: 1, except: 1, unless: 1, maybe: 1, or: 1, half: 1, until: 1, before: 1, after: 1, instead: 1, less: 1, encountered: 1, seen: 1, found: 1, reached: 1, hit: 1, drilled: 1, penetrated: 1, picked: 1, comes: 1, came: 1, starts: 1, should: 1, be: 1, was: 1 }, EARTH = /^(?:sands?|sandstones?|shales?|limestones?|lime|chalk|marl|clay|claystone|salt|seam|coal|creek|dolomite|anhydrite|basement|siltstone|silt|group|member|red|rock)$/;
    // what a layer or a mark is never called without quote marks: equipment, two sentences, a range of depths, a line about a name → the message | ''
    function _nameOdd(t, op, s, env) {
        var w = t.toLowerCase().split(/\s+/), last = w[w.length - 1].replace(/[^a-z]/g, ''), said = /^(?:-\s+)?(?:add\s+)?(?:formation|formations|fm|layer|zone|mark|marker|reference depth)\b/i.test(s), d = /(\d[\d.,]*\s*(?:m|ft|feet|metres?|meters?|')?)\s*(?:md|rkb)?\s*$/i.exec(s), what = op === 'mark' ? 'mark' : 'formation';
        var q = ' If it is the name of a ' + what + ', put it in quote marks.';
        if ((/^formations?$/.test(w[0]) || (w[0] === 'mark' && op === 'mark')) && w.length > 1) return 'The word ' + w[0] + ' stands twice in this line. Write it once.';
        if (w.length > 1 && PLACEW.some(function (e) { return _oneOff(last, e, 4); }) && (op === 'form' || last !== 'top' && last !== 'base' && last !== 'bottom')) return 'Is the word ' + _q(w[w.length - 1]) + ' a part of the name ' + _q(t, 60) + ', or does it belong to the depth?' + q + ' If not, write at before the depth.';
        if (w.some(function (x) { return NOTW[x]; }) || /\sformations?(?:\s|$)/i.test(t)) return 'Is ' + _q(t, 60) + ' a name? It holds a word that says something else.' + q;
        if (/[.:;]\s/.test(t)) return _q(t, 60) + ' holds more than a name. Write one item per line, or a semicolon between them.' + q;
        if (/(?:^|\s)(?:is|name|named|called|rename)(?:\s|$)/i.test(t)) return 'Is ' + _q(t, 60) + ' a name? To give another name write: rename OLD to NEW.' + q;
        if (/\d[\d .,]*-\s*\d/.test(t) || (t.match(/(?:^|\s)\d[\d.,]*(?=\s|$)/g) || []).length > 1) return _q(t, 60) + ' holds more than one number. Write the depths without a space in the number: ' + what + ' NAME from TOP to BASE.' + q;
        if ((op === 'form' || !said) && (EQUIP.some(function (e) { return _oneOff(last, e, 4); }) || (!said && op === 'form' && (EQUIP2.some(function (e) { return _oneOff(last, e); }) || _find(t).length || (!EARTH.test(last) && w.some(function (x) { return EQUIP.concat(EQUIP2).some(function (e) { return _oneOff(x, e); }); })))))) {
            var l = d ? t + ' at ' + d[1].trim() : ''; return 'Is ' + _q(t) + ' a ' + what + ', or the equipment?' + (l && _reads(l, env) ? ' For the equipment write: ' + l + '.' : '') + q;
        }
        return '';
    }
    // every text a command would store → the first one that needs the question
    function _nameGuard(c, src, env) {
        var a = c.args || {}, list = [], s = _clean(src);
        function add(t, kind, what) { if (typeof t === 'string' && t !== '') list.push([t, kind, what]); }
        var layer = c.op === 'form' || c.op === 'mark', w0 = NAME_WHAT[c.op] || 'item';
        if (layer || c.op === 'line' || c.op === 'innerTo') add(a.name, c.op === 'mark' ? 'mark' : (layer ? 'layer' : 'name'), w0);
        if (c.op === 'form' && a.rock && !_rock(a.rock)) add(a.rock, 'text', 'rock type');
        if (c.op === 'group') add(a.tag, 'name', w0);
        if (c.op === 'set' && _own(NAME_FIELDS, a.f)) add(a.v, NAME_FIELDS[a.f], a.f === 'name' ? 'item' : a.word || a.f);
        if (c.op === 'setRef' && a.patch) add(a.patch.name, 'text', w0);
        if (c.op === 'setDoc' && a.patch) Object.keys(a.patch).forEach(function (k) { add(a.patch[k], 'text', 'title block entry'); });
        (Array.isArray(a.opts) ? a.opts : []).forEach(function (o) { if (_own(NAME_FIELDS, o.f) && !(o.f === 'rock' && _rock(o.v))) add(o.v, layer && o.f === 'name' ? (c.op === 'mark' ? 'mark' : 'layer') : NAME_FIELDS[o.f], o.f === 'name' ? w0 : o.word || o.f); });
        // a colon or a comma behind the name of a layer or a mark is no part of it
        if (layer && typeof a.name === 'string' && /[,:;=]+$/.test(a.name) && s.indexOf('"' + a.name.replace(/"/g, '""')) === -1) { a.name = a.name.replace(/[\s,:;=]+$/, ''); list[0][0] = a.name; }
        for (var i = 0; i < list.length; i++) {
            var t = list[i][0];
            if (s.indexOf('"' + t.replace(/"/g, '""')) !== -1) continue;      // in quote marks
            if (_nameAsk(t, list[i][1])) return _nameErr(t, src, list[i][2], env);
            // a new name (set, rename) is a name; in a command that has fields beside it, a value is asked about
            if (list[i][1] === 'name' && c.op !== 'set' && c.op !== 'group' && t !== a.tag) { var nv = _nameValue(t, c.op === 'line' || c.op === 'innerTo'); if (nv > 0) return _nameValueErr(t, nv, src, list[i][2], env); }
        }
        if (layer && typeof a.name === 'string' && s.indexOf('"' + a.name.replace(/"/g, '""')) === -1) { var odd = _nameOdd(a.name, c.op, _typed && !_offering ? _clean(_typed) : s, env); if (odd) { odd = _err('AMBIGUOUS', odd); odd.err.name = true; return odd; } }
        return null;
    }

    // ── the parts of an entry ──────────────────────────────────────────────────────────────────────────────
    // new lines, ";" and the word "then" separate commands, except inside a quoted text. A double quote opens a text only where it cannot be
    // an inch mark (at the start or after a space, "(", "," or ":"); inside, "" stands for one quote mark; a text never runs past its line.
    function _opens(t, i) { return i === 0 || /[\s(,:=]/.test(t.charAt(i - 1)); }
    function _segments(text) {
        var t = String(text == null ? '' : text), out = [], cur = '', q = false, i, c, m;
        for (i = 0; i < t.length; i++) {
            c = t.charAt(i);
            if (q) {
                if (c === '"') { if (t.charAt(i + 1) === '"') { cur += '""'; i++; continue; } q = false; cur += c; continue; }
                if (c === '\n' || c === '\r') { q = false; out.push(cur); cur = ''; continue; }
                cur += c; continue;
            }
            if (c === '"' && _opens(t, i)) { q = true; cur += c; continue; }
            if (c === '\n' || c === '\r' || c === ';') { out.push(cur); cur = ''; continue; }
            if (/\s/.test(c) && (m = /^\s+then(?=\s)/i.exec(t.slice(i, i + 12)))) { out.push(cur); cur = ''; i += m[0].length - 1; continue; }
            cur += c;
        }
        out.push(cur);
        return out.map(function (x) { return x.trim(); }).filter(function (x) { return x !== '' && x.charAt(0) !== '#'; });
    }

    // ── numbers, units, depths ─────────────────────────────────────────────────────────────────────────────
    var NUM_HEAD = /^[-+\u2212]?(?:\d|[.,]\d)(?:[\d.,]|[ ](?=\d))*/;
    function _lenUnits(env) { return _metric(env) ? 'm' : 'ft or m'; }
    function _markHint(t) {      // one decimal mark of the other kind: say which mark the app reads
        var dc = _F().dc(), other = dc ? '.' : ',', own = dc ? ',' : '.';
        if (t.split(other).length !== 2 || t.indexOf(own) !== -1) return '.';
        return ' (the decimal mark is a ' + (dc ? 'comma' : 'point') + ': write ' + t.replace(other, own) + ').';
    }
    function _unitName(u) { return u === 'm' ? 'metres' : (u === 'ft' ? 'feet' : u); }
    var CAT_WORD = { length: 'depth', lengthSmall: 'size', pressure: 'pressure', linearMass: 'weight', count: 'count', angle: 'angle' };
    // "<number>[ <unit>]" → {n, w:<unitWord or null>, txt} or {err}; cats = the unit categories the slot takes
    function _numUnit(text, env, cats, what) {
        var F = _F(), t = _norm(text).replace(/\.+$/, ''), m = NUM_HEAD.exec(t);
        if (!m) return _err('BAD_NUMBER', _q(t) + ' is not a ' + (what || 'number') + '.');
        var ntxt = m[0].replace(/ +$/, ''), n = F.num(ntxt);
        if (!_fin(n)) return _err('BAD_NUMBER', _q(ntxt) + ' is not a number in the number format of the app' + _markHint(ntxt));
        var rest = t.slice(m[0].length).trim();
        if (rest === '') return { n: n, w: null, txt: ntxt };
        var stray0 = /(?:^|\s)([-+\u2212]?\d[\d.,]*)(?=\s|$)/.exec(rest);      // "2500 m 3": a number after the unit is never part of it
        if (stray0) return _err('BAD_NUMBER', 'The number ' + _q(stray0[1]) + ' after ' + _q(ntxt + ' ' + rest.slice(0, stray0.index).trim()) + ' was not used.');
        var w = F.unitWord(rest);
        if (!w) {
            var stray = /(?:^|\s)([-+\u2212]?\d[\d.,]*)/.exec(rest);
            if (stray) return _err('BAD_NUMBER', 'The number ' + _q(stray[1]) + ' after ' + _q(ntxt) + ' was not used.');
            // "50 ft above the top perforation", "9900 ft closed": the unit is known, the words behind it are not read (flow2-10)
            var uw = /^([a-z']+)[\s,]+(.*[a-z].*)$/i.exec(rest);
            if (uw && F.unitWord(uw[1])) return _err('BAD_UNIT', 'I did not understand ' + _q(uw[2]) + ' behind ' + ntxt + ' ' + uw[1] + '. Leave it out, or write it another way.');
            return _err('BAD_UNIT', _q(rest) + ' is not a unit I know.' + (cats[0] === 'length' ? ' Give the ' + (what || 'depth') + ' in ' + _lenUnits(env) + '.' : ''));
        }
        if (cats.indexOf(w.cat) === -1) {
            if (cats[0] === 'length') return _err('BAD_UNIT', 'Give the ' + (what || 'depth') + ' in ' + _lenUnits(env) + ', not in ' + _q(rest) + '.');
            return _err('BAD_UNIT', _q(rest) + ' is not a unit of ' + (CAT_WORD[cats[0]] || cats[0]) + '.');
        }
        return { n: n, w: w, txt: ntxt };
    }
    // with the decimal comma on, 2.500 is 2500 to some and 2,5 to others, and "2550,2560" is a list typed without its space: asked, never guessed
    function _twoWays(txt) {
        if (!_F().dc()) return null;
        var t = String(txt), m = /^(\d{1,3})\.(\d{3})$/.exec(t);
        if (m && +m[1] > 0) return _err('BAD_NUMBER', _q(t) + ' can be read two ways: write ' + m[1] + m[2] + ' or ' + String(Number(t)).replace('.', ',') + (String(Number(t)) === t ? '0' : '') + '.');
        m = /^(\d{3,5}),(\d{4,5})$/.exec(t);
        if (m) return _err('BAD_NUMBER', _q(t) + ' can be read two ways: for two depths write a space after the comma, ' + m[1] + ', ' + m[2] + '; for one depth write fewer decimals.');
        return null;
    }
    // one depth text → {n, w, ref:'md'|'tvd'|null} or {err}
    function _depthToken(text, env) {
        var t = _norm(text).replace(/\.+$/, ''), ref = null, m = /^(.*?)\s*\b(md|tvd)$/i.exec(t);
        if (m) { t = m[1].trim(); ref = m[2].toLowerCase(); }
        if (t === '') return _err('NO_DEPTH', 'Say the depth, for example: packer' + _exAt(env) + '.');
        if (!NUM_HEAD.test(t)) return _err('BAD_NUMBER', _q(t) + ' is not a depth. Write a number, with its unit (' + _lenUnits(env) + ') if you like.');
        var r = _numUnit(t, env, ['length'], 'depth');
        if (r.err) return r;
        var tw = _twoWays(r.txt); if (tw) return tw;
        return { n: r.n, w: r.w, ref: ref };
    }
    // TVD → MD: the first measured depth, from the top, at which the survey reaches the TVD (plan section 17): a scan in 10 ft steps, then
    // halving inside the first step that reaches it. A survey that cannot answer (NaN, a throw) or never reaches the TVD gives NaN.
    function _mdOfTvd(tvdAt, tvd) {
        function at(x) { var r; try { r = tvdAt(x); } catch (e) { return NaN; } return _fin(r) ? r : NaN; }
        var STEP = 10, v0 = at(0), md, k;
        if (!_fin(v0)) return NaN;
        if (v0 >= tvd - 1e-9) return Math.abs(v0 - tvd) <= 1e-6 ? 0 : NaN;
        for (md = STEP; md <= MAX_DEPTH_FT + 1e-9; md += STEP) {
            var v = at(md);
            if (!_fin(v)) return NaN;
            if (v >= tvd) {
                var lo = md - STEP, hi = md;
                for (k = 0; k < 64; k++) { var mid = (lo + hi) / 2, mv = at(mid); if (!_fin(mv)) return NaN; if (mv >= tvd) hi = mid; else lo = mid; }
                return hi;
            }
        }
        return NaN;
    }
    // the true vertical depths read while one line is parsed (parse() attaches them to its command so the preview names asked and
    // reached depth; review L5V-2)
    var _tvdSeen = [];
    // the survey a true vertical depth goes through: the caller's ctx, else the survey of the model it gave (env.model; plan() gives its own)
    function _tvdOf(env) {
        if (env && env.ctx && typeof env.ctx.tvdAt === 'function') return env.ctx.tvdAt;
        var S = _S(), M = env && env.model;
        if (!S || typeof S.ctxOf !== 'function' || !_isObj(M) || !_isObj(M.survey)) return null;
        var c = S.ctxOf(M);
        return typeof c.tvdAt === 'function' ? c.tvdAt : null;
    }
    // "2500 and 2600 m": a depth without a unit takes the unit of the next one that has it, else of the one before, else the display unit
    function _depths(text, env) {
        var F = _F(), parts = _norm(text).split(/\s*&\s*|\s+and\s+|,\s+(?:and\s+)?/i), toks = [], i, j, assumed = null, out = [];
        for (i = 0; i < parts.length; i++) { var t = _depthToken(parts[i], env); if (t.err) return t; toks.push(t); }
        for (i = 0; i < toks.length; i++) {
            var w = toks[i].w;
            for (j = i + 1; !w && j < toks.length; j++) w = toks[j].w;
            for (j = i - 1; !w && j >= 0; j--) w = toks[j].w;
            if (!w) { w = F.unitWord(_metric(env) ? 'm' : 'ft'); assumed = w.unit; }
            var md = w.toCanon(toks[i].n);
            if (toks[i].ref === 'tvd') {
                var tv = _tvdOf(env);
                if (!tv) return _err('TVD_NO_SURVEY', 'This well has no survey, so a true vertical depth cannot be placed. Give the measured depth.');
                var tvdFt = md;
                md = _mdOfTvd(tv, md);
                if (!_fin(md)) return _err('OUT_OF_RANGE', 'That true vertical depth is outside the survey.');
                _tvdSeen.push({ tvd_ft: tvdFt, md_ft: md });
            }
            if (!_fin(md) || md < 0 || md > MAX_DEPTH_FT) return _err('OUT_OF_RANGE', 'A depth is between 0 and ' + _view(env).depth(MAX_DEPTH_FT) + '.');
            out.push(md);
        }
        return { mds: out, assumed: assumed };
    }
    function _depth1(text, env) {
        var d = _depths(text, env);
        if (d.err) return d;
        if (d.mds.length !== 1) return _err('BAD_NUMBER', 'Give one depth here.');
        return { md: d.mds[0], assumed: d.assumed };
    }
    // a length (a distance, a pipe length, an elevation): no md / tvd; "about" or ≈ marks an approximate value
    function _length(text, env, what) {
        var t = _norm(text), approx = false, m = /^(?:about|approx\.?|approximately|around|circa|ca\.?|\u2248|~)\s*(.*)$/i.exec(t);
        if (m) { approx = true; t = m[1]; }
        t = t.replace(/\s+long$/i, '');
        if (t === '') return _err('NO_DEPTH', 'Say the ' + (what || 'length') + ', for example 10 m.');
        var r = _numUnit(t, env, ['length'], what || 'length');
        if (r.err) return r;
        var tw = _twoWays(r.txt); if (tw) return tw;
        var w = r.w || _F().unitWord(_metric(env) ? 'm' : 'ft'), v = w.toCanon(r.n);
        if (!_fin(v) || v < 0 || v > MAX_DEPTH_FT) return _err('OUT_OF_RANGE', 'A ' + (what || 'length') + ' is between 0 and ' + _view(env).len(MAX_DEPTH_FT) + '.');
        return { v: v, assumed: r.w ? null : w.unit, approx: approx };
    }
    var DEF_UNIT = { pressure: ['psi', 'kpa'], linearMass: ['lb/ft', 'kg/m'] };
    // a quantity of a category (pressure, linear mass): no unit = the display unit, said as assumed
    function _qtyOf(text, env, cat, what) {
        var r = _numUnit(text, env, [cat], what);
        if (r.err) return r;
        var w = r.w || _F().unitWord(DEF_UNIT[cat][_metric(env) ? 1 : 0]), v = w.toCanon(r.n);
        if (!_fin(v) || v <= 0) return _err('OUT_OF_RANGE', 'The ' + (what || 'value') + ' must be above 0.');
        return { v: v, assumed: r.w ? null : w.unit };
    }
    function _int(text, min, what) {
        var t = _norm(text);
        if (!/^\d{1,6}$/.test(t)) return _err('BAD_NUMBER', _q(t) + ' is not a whole number' + (what ? ' of ' + what : '') + '.');
        var n = +t;
        if (n < (min == null ? 1 : min)) return _err('OUT_OF_RANGE', 'The ' + (what || 'number') + ' must be ' + (min == null ? 1 : min) + ' or more.');
        return { n: n };
    }

    // ── sizes, weights, grades: the pipe table and the grade list, read at call time ────────────────────────
    var _lst = null, _lstT = null;
    function _listed() {
        var T = G.WTS_tubulars;
        if (_lst && _lstT === T) return _lst;
        var out = { od: [], id: [], wt: [] };
        try {
            if (T && typeof T.list === 'function') ['tubing', 'casing', 'drillpipe'].forEach(function (t) {
                (T.list(t) || []).forEach(function (r) {
                    if (_fin(r.od)) out.od.push(r.od);
                    if (_fin(r.id)) out.id.push(r.id);
                    if (_fin(r.od) && _fin(r.wt)) out.wt.push([r.od, r.wt]);
                });
            });
        } catch (e) { out = { od: [], id: [], wt: [] }; }
        _lst = out; _lstT = T;
        return out;
    }
    function _near(list, v) { for (var i = 0; i < list.length; i++) if (Math.abs(list[i] - v) <= 0.002) return list[i]; return null; }
    function _listedWt(od, wt) { var a = _listed().wt; for (var i = 0; i < a.length; i++) if (Math.abs(a[i][0] - od) <= 0.002 && Math.abs(a[i][1] - wt) <= 0.006) return a[i][1]; return null; }
    // a grade word: a key of WTS_wp_integrity.GRADES when that table is loaded (plan D7; "J-55" = J55), a chrome form (13Cr80), else (no
    // table) the letter-and-digits pattern (review L5V-4)
    function _gradeTbl() { var g = G.WTS_wp_integrity && G.WTS_wp_integrity.GRADES; return _isObj(g) && Object.keys(g).length ? g : null; }
    function _grade(w) {
        var u = String(w || '').toUpperCase().replace(/^([A-Z])-(\d)/, '$1$2'), g = _gradeTbl();
        if (/^\d{1,2}CR-?\d{0,3}$/.test(u)) return u.replace('CR', 'Cr').replace('-', '');
        if (g) return _own(g, u) ? u : null;
        if (/^[A-Z]\d{2,3}$/.test(u)) return u;
        return null;
    }
    // a size slot: a size with its mark (9-5/8, 9 5/8", 244.5 mm); a bare number is inches when it is a listed pipe size (OD, or ID for an
    // ID slot) and otherwise in the display unit (in | mm), and the preview says which (plan section 8)
    function _size(text, env, slot) {
        var F = _F(), t = _norm(text);
        if (t === '') return _err('BAD_NUMBER', 'Say the size, for example 3-1/2".');
        if (/^[-+\u2212]?[\d.,]+(?: [\d.,]+)*$/.test(t)) {
            var n = F.num(t);
            if (!_fin(n)) return _err('BAD_NUMBER', _q(t) + ' is not a number in the number format of the app' + _markHint(t));
            if (!(n > 0)) return _err('OUT_OF_RANGE', 'A size must be above 0.');
            var hit = _near(_listed().od, n) || (slot === 'id' ? _near(_listed().id, n) : null);
            if (hit !== null) return { in: hit, how: 'listed', typed: t };
            var v = _metric(env) ? n / 25.4 : n;
            // a bare hole size under 50 in Metric is a bit size in inches more often than a hole of a few millimetres: ask, never guess
            // (review L5V-3)
            if (slot === 'hole' && _metric(env) && n < 50) {
                var asIn = Math.max(1, Math.round(n * 64)) / 64, nm = F.sizeName(asIn);
                return _err('AMBIGUOUS', 'A hole of ' + F.fmt(n, 0, 3) + ' mm is too small: did you mean ' + nm + '? Write ' + nm + ' or ' + F.fmt(asIn * 25.4, 1, 1) + ' mm.');
            }
            if (!(v > 0 && v <= 60)) return _err('OUT_OF_RANGE', 'A size is above 0 and at most ' + (_metric(env) ? '1524 mm' : '60 in') + '.');
            return { in: v, how: 'assumed', unit: _metric(env) ? 'mm' : 'in', typed: t };
        }
        var p = F.parseSize(t);
        if (!p) {
            var r = _numUnit(t, env, ['lengthSmall'], 'size');
            if (r.err) return r;
            return _err('BAD_NUMBER', _q(t) + ' is not a size. Write it as 3-1/2, 3.5" or 88.9 mm.');
        }
        return { in: p.in, how: p.how, typed: t };
    }
    // a diameter in a message: a 64th-exact size keeps its inch name (with mm in Metric); any other size is a plain diameter in the
    // display unit (review L5V-3)
    function _szSay(F, env, v) {
        var n = F.sizeName(v);
        if (!_metric(env)) return n;
        return /^\d+(?:-\d+\/\d+)?"$|^\d+\/\d+"$/.test(n) ? n + ' (' + F.dia(v) + ')' : F.dia(v);
    }
    function _sizeNote(z, F) {
        if (!z) return null;
        if (z.how === 'listed') return 'The number ' + z.typed + ' was read as ' + F.sizeName(z.in) + ', a pipe size of the pipe table.';
        if (z.how === 'assumed') return 'No unit was given: the size ' + z.typed + ' is read in ' + (z.unit === 'mm' ? 'millimetres' : 'inches') + ' (' + F.sizeName(z.in) + ').';
        return null;
    }
    // In an item phrase a size has a slash, an inch mark or a size unit; the longest run of 1 to 3 words that reads as one is taken.
    function _splitSize(words) {
        var F = _F(), best = null;
        for (var n = Math.min(3, words.length); n >= 1 && !best; n--) {
            for (var i = 0; i + n <= words.length && !best; i++) {
                var t = words.slice(i, i + n).join(' ');
                if (!/[\/"]|\d\s*(?:in|inch|inches|mm|cm)$/i.test(t)) continue;
                var p = F.parseSize(t);
                if (p) best = { size: p.in, at: i, n: n, rest: words.slice(0, i).concat(words.slice(i + n)) };
            }
        }
        return best || { size: null, at: -1, n: 0, rest: words };
    }
    var FILLER = { a: 1, an: 1, the: 1, one: 1, 'new': 1, of: 1, please: 1 };
    var ISNUM = /^[-+\u2212]?(?:\d|[.,]\d)[\d.,]*$/;
    // a weight: 47#, 47 #, 9.3 lb/ft, 9.3lb/ft, 9.3 ppf, 13.84 kg/m → {v (lb/ft), at, n} or null
    function _findWeight(words) {
        var F = _F();
        for (var i = 0; i < words.length; i++) {
            var m = /^([-+\u2212]?(?:\d|[.,]\d)[\d.,]*)(#|lbs?\/ft|lbm\/ft|ppf|kg\/m)$/i.exec(words[i]), w, n;
            if (m) { w = F.unitWord(m[2]); n = F.num(m[1]); if (w && _fin(n)) return { v: w.toCanon(n), at: i, n: 1, txt: words[i] }; return { bad: words[i] }; }
            if (ISNUM.test(words[i]) && i + 1 < words.length) {
                w = F.unitWord(words[i + 1]);
                if (w && w.cat === 'linearMass') { n = F.num(words[i]); if (_fin(n)) return { v: w.toCanon(n), at: i, n: 2, txt: words[i] + ' ' + words[i + 1] }; return { bad: words[i] }; }
            }
        }
        return null;
    }
    // a rounded weight in kg/m is the listed one of that size within 1 % ("43 kg/m" for 7" 29 lb/ft); said in a note (type1-16)
    function _snapWt(sp) {
        if (!sp.wtKg || !_fin(sp.size_in) || !_fin(sp.wt_ppf) || _listedWt(sp.size_in, sp.wt_ppf) !== null) return;
        var F = _F(), v = sp.wt_ppf, wl = null;
        _listed().wt.forEach(function (q) { if (Math.abs(q[0] - sp.size_in) <= 0.002 && Math.abs(q[1] - v) <= 0.01 * q[1] && (wl === null || Math.abs(q[1] - v) < Math.abs(wl - v))) wl = q[1]; });
        if (wl === null) return;
        sp.wt_ppf = wl; sp.notes.push('The weight ' + sp.wtKg + ' was read as ' + _wtText(F, wl) + ', the nearest weight of ' + F.sizeName(sp.size_in) + ' pipe in the pipe table.');
    }
    // a pipe spec among words: size, weight, grade (any order) → {size_in, sizeHow, wt_ppf, grade, rest:[words], notes:[], err}
    function _spec(words, env, o) {
        var F = _F(), out = { size_in: null, sizeHow: null, sizeTyped: '', wt_ppf: null, wtHow: null, grade: null, rest: [], notes: [] }, i;
        o = o || {};
        var sz = _splitSize(words);
        if (sz.size !== null) { out.size_in = sz.size; out.sizeHow = 'mark'; }
        // a size in whole millimetres is the listed pipe size it is written for: 178 mm is 7" (type1-16)
        var mmT = sz.size !== null ? /^(\d{2,4})\s*mm$/i.exec(words.slice(sz.at, sz.at + sz.n).join(' ')) : null, mmL = mmT ? _nearMm(+mmT[1]) : null;
        if (mmL !== null && Math.abs(mmL - sz.size) > 1e-9) { out.size_in = mmL; out.notes.push('The size ' + mmT[1] + ' mm was read as ' + F.sizeName(mmL) + ' (' + F.dia(mmL) + '), the nearest pipe size of the pipe table.'); }
        if (sz.size !== null) words = sz.rest;
        var wt = _findWeight(words);
        if (wt && wt.bad) return _err('BAD_NUMBER', _q(wt.bad) + ' is not a weight in the number format of the app.');
        if (wt) { out.wt_ppf = wt.v; out.wtHow = 'unit'; if (/kg/i.test(wt.txt)) out.wtKg = wt.txt; words = words.slice(0, wt.at).concat(words.slice(wt.at + wt.n)); }
        var rest = [];
        for (i = 0; i < words.length; i++) {
            var wd = words[i], g = o.noGrade ? null : _grade(wd);
            if (g && out.grade === null && !ISNUM.test(wd)) { out.grade = g; continue; }
            // a grade-like word that is not in the grade table: named, never read as a name (review L5V-4)
            if (!o.noGrade && _gradeTbl() && /^(?:[A-Z]-?\d{2,3}|\d{1,2}CR-?\d{0,3})$/i.test(wd) && !ISNUM.test(wd))
                return _err('BAD_NUMBER', _q(wd) + ' is not a grade of the grade table (' + Object.keys(_gradeTbl()).join(', ') + ') nor a word of a name. To keep it as a grade with no rating, add ", grade ' + wd + '" after the command.');
            rest.push(wd);
        }
        // bare numbers: a listed OD is the size, then a listed weight of that size is the weight; any other number is not used (an error)
        var rest2 = [];
        for (i = 0; i < rest.length; i++) {
            var w2 = rest[i];
            if (!ISNUM.test(w2)) { rest2.push(w2); continue; }
            var n = F.num(w2);
            if (!_fin(n)) return _err('BAD_NUMBER', _q(w2) + ' is not a number in the number format of the app' + _markHint(w2));
            if (out.size_in === null && _near(_listed().od, n) !== null) { out.size_in = _near(_listed().od, n); out.sizeHow = 'listed'; out.sizeTyped = w2; continue; }
            if (out.size_in !== null && out.wt_ppf === null && _listedWt(out.size_in, n) !== null) { out.wt_ppf = _listedWt(out.size_in, n); out.wtHow = 'listed'; out.wtTyped = w2; continue; }
            return _err('BAD_NUMBER', 'The number ' + _q(w2) + ' was not used. ' + (o.hint || 'Write a size with a slash, an inch mark or a unit (9-5/8, 9.625" or 244.5 mm), a weight with its unit (' + _wtEx(env) + '), a depth after "at".'));
        }
        out.rest = rest2;
        _snapWt(out);
        if (out.sizeHow === 'listed') out.notes.push('The number ' + out.sizeTyped + ' was read as ' + F.sizeName(out.size_in) + ', a pipe size of the pipe table.');
        if (out.wtHow === 'listed') out.notes.push('The number ' + out.wtTyped + ' was read as a weight of ' + F.sizeName(out.size_in) + ' pipe in the pipe table.');
        return out;
    }

    // ── names ──────────────────────────────────────────────────────────────────────────────────────────────
    function _wholeOf(name, e) {
        var p = function (t) { return ' ' + String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' '; };
        return !!e && (p(e.name).indexOf(p(name)) !== -1 || p(e.name).indexOf(p(name).replace(/ $/, '')) === 0);
    }
    function _exactName(name) { return _best(_find(name)).some(function (x) { return x.how === 'exact'; }); }
    // "packer set at 7500 ft", "sleeve landed at ...", "packer setting depth 7500 ft": the word says that the item is at that depth and is no part of its name. Strings have
    // their own forms ("casing set at"), and a name in a formation, mark or text line keeps its words
    var SET_AT = /^([^,]*?\S)\s+(?:is\s+|was\s+|(?:to\s+be\s+))?(?:set|landed|located|installed|run|placed|hung|positioned|seated|spotted|setting)(?:\s+depth)?(?=\s+(?:at|above|below|in|inside|on|[.\d])|\s*@)/i;
    function _noSet(s) {
        if (/^(?:formation|top|mark|(?:drawing |sheet )?note|title|name|rename|status|move|change|make|select|group|drawn|checked|approved)\s/i.test(s) || /^set\s+(?:the\s+)?(?:top|bottom|shoe)\s/i.test(s)) return s;
        var m = SET_AT.exec(s);
        return !m || /(?:^|\s)(?:tubing|tbg|casing|csg|liner|string|conductor|tie-?back|tail ?pipe|drill ?pipe|pipe|it|this|the|a|an|and|to|open ?hole)$/i.test(m[1]) || !/[a-z]{2}/i.test(m[1]) || /^(?:add|insert|place|put|set|run|install)$/i.test(m[1]) ? s : m[1] + s.slice(m[0].length);
    }
    function _find(name) {
        var L = _L(), h = L ? L.find(name) : [];
        h = Array.isArray(h) ? h : [];
        // the only match is the start of a longer catalogue word, cut off in a word ("packer s") or before its noun ("packer setting", "sidetrack"): a question, as for a
        // typing error, unless the words are whole words of the item's own name, or its start ("sliding", "production pack") (type2-2, flow2-5, flow2-10)
        if (h.length === 1 && h[0].how === 'prefix' && !_wholeOf(name, L.entry(h[0].key))) h = [Object.assign({}, h[0], { how: 'fuzzy' })];
        // a fuzzy match is no answer to a line that starts with the whole name of another item: "packer B" is no Bypass valve (type3-9)
        var w0 = String(name).toLowerCase().split(' ')[0];
        if (h.length && w0 !== String(name).toLowerCase() && h.every(function (x) { return x.how === 'fuzzy'; }) && L.find(w0).some(function (x) { return x.how === 'exact'; })) h = h.filter(function (x) { var e = L.entry(x.key); return [e.name].concat(e.syn || []).some(function (t) { return (' ' + String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ').indexOf(' ' + w0 + ' ') !== -1; }); });
        if (h.length || !L) return h;
        // two letters swapped in a word of five letters or more ("nippel"): a "Did you mean" question, as for one letter off
        var ws = String(name).toLowerCase().split(' '), seen = {}, out = [];
        ws.forEach(function (w, k) {
            if (w.length < 5) return;
            for (var j = 0; j + 1 < w.length; j++) {
                if (w.charAt(j) === w.charAt(j + 1)) continue;
                var v = ws.slice(); v[k] = w.slice(0, j) + w.charAt(j + 1) + w.charAt(j) + w.slice(j + 2);
                var r = L.find(v.join(' '));
                (Array.isArray(r) ? r : []).forEach(function (x) { if (x.how === 'exact' && !seen[x.key]) { seen[x.key] = 1; out.push({ key: x.key, score: x.score, how: 'fuzzy' }); } });
            }
        });
        return out;
    }
    function _best(hits) {      // the best tier only (exact before prefix before fuzzy), whatever the catalogue returns
        var rank = { exact: 3, prefix: 2, fuzzy: 1 }, top = 0;
        hits.forEach(function (h) { top = Math.max(top, rank[h.how] || 0); });
        return hits.filter(function (h) { return (rank[h.how] || 0) === top; });
    }
    // an item phrase → {key, how, typed, size_in, sizeHow, wt_ppf, grade, len_ft, approx, notes} | {err}
    //   [<length> before the name | <length> long] <name words> [<size>] [<weight>] [<grade>]; [kind] names a row kind directly
    function _item(phrase, env, o) {
        o = o || {};
        var L = _L(), words = _norm(phrase).split(' ').filter(Boolean), len = null, i;
        // a length: "<number> <length unit> long" anywhere, or a length in front of the name ("10 ft pup joint")
        for (i = 0; i < words.length && len === null; i++) {
            if (!ISNUM.test(words[i]) && !/^[\d.,]+[a-z']+$/i.test(words[i])) continue;
            var two = words.slice(i, i + 2).join(' '), one = words[i], long = null;
            [[two, 2], [one, 1]].forEach(function (c) {
                if (long) return;
                var lr = _numUnit(c[0], env, ['length'], 'length');
                if (!lr.err && lr.w && lr.w.cat === 'length') long = { lr: lr, n: c[1] };
            });
            if (!long) continue;
            var after = words[i + long.n];
            if ((after && after.toLowerCase() === 'long') || i === 0) {
                len = long.lr.w.toCanon(long.lr.n);
                words = words.slice(0, i).concat(words.slice(i + long.n + (after && after.toLowerCase() === 'long' ? 1 : 0)));
            } else {
                return _err('BAD_NUMBER', 'The length ' + _q(long.lr.txt + ' ' + long.lr.w.unit) + ' was not used. Give a length after a comma, for example: ' + (_metric(env) ? 'pup joint at 2470 m, length 3 m.' : 'pup joint at 8100 ft, length 10 ft.'));
            }
        }
        var kindLit = null;
        words = words.filter(function (w) { var m = /^\[([A-Za-z][A-Za-z0-9_-]{0,31})\]$/.exec(w); if (m && !kindLit) { kindLit = m[1]; return false; } return true; });
        var sp = _spec(words, env, o);
        if (sp.err) return sp;
        var name = sp.rest.filter(function (w) { return !_own(FILLER, w.toLowerCase()); }).join(' ').replace(/\s*:$/, '');
        var out = { key: null, how: null, typed: name, size_in: sp.size_in, sizeHow: sp.sizeHow, wt_ppf: sp.wt_ppf, grade: sp.grade, len_ft: len, notes: sp.notes };
        if (kindLit) {
            if (name) return _err('UNKNOWN_ITEM', 'Name the item once: ' + _q('[' + kindLit + ']') + ' or ' + _q(name) + '.');
            out.key = kindLit; out.how = 'exact'; out.typed = '[' + kindLit + ']'; out.literal = true;
            return out;
        }
        if (!name) return _err('UNKNOWN_ITEM', 'Say what to add, for example: packer' + _exAt(env) + '.');
        var hits = _best(_find(name));
        if (!hits.length) return _err('UNKNOWN_ITEM', 'I do not know an item called ' + _q(name) + '. Try a name such as packer, landing nipple or sliding sleeve.');
        if (hits.length > 1) {
            return _err('AMBIGUOUS', _q(name) + ' could be: ' + hits.slice(0, 6).map(function (h) { var e = L.entry(h.key); return e ? e.name : h.key; }).join('; ') + (hits.length > 6 ? ' \u2026' : '') + '. Type more of the name.',
                        hits.map(function (h) { return h.key; }));
        }
        out.key = hits[0].key; out.how = hits[0].how;
        return out;
    }
    // the phrase is exactly one catalogue name or synonym (a size, weight or grade beside it is allowed)
    function _exactItem(phrase, env) {
        var it = _item(phrase, env, {});
        return !it.err && it.how === 'exact' && !it.literal ? it : null;
    }
    // a name among a few named things (samples, layouts, templates): key, name, the start of the name or of its words, then one letter off
    function _pickNamed(obj, text) {
        var t = String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), keys = obj ? Object.keys(obj) : [], hits = [], how = null;
        if (!t) return { keys: [], how: null };
        function nm(k) { var e = obj[k]; return String((e && e.name) || k).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
        keys.forEach(function (k) { if (k.toLowerCase() === t || nm(k) === t) hits.push(k); });
        if (hits.length) how = 'exact';
        if (!how) {
            var tw = t.split(' ');
            keys.forEach(function (k) {
                var ws = nm(k).split(' ').concat([k.toLowerCase()]), j = 0;
                if (k.toLowerCase().indexOf(t.replace(/ /g, '')) === 0) { hits.push(k); return; }
                for (var i = 0; i < ws.length && j < tw.length; i++) if (ws[i].indexOf(tw[j]) === 0) j++;
                if (j === tw.length) hits.push(k);
            });
            if (hits.length) how = 'prefix';
        }
        if (!how && t.length >= 5) {
            keys.forEach(function (k) { if (_near1(t, nm(k)) || _near1(t, k.toLowerCase())) hits.push(k); });
            if (hits.length) how = 'fuzzy';
        }
        return { keys: hits.filter(function (k, i) { return hits.indexOf(k) === i; }), how: how };
    }
    function _near1(a, b) {
        var la = a.length, lb = b.length, i = 0, j = 0, edits = 0;
        if (a === b) return true;
        if (Math.abs(la - lb) > 1) return false;
        while (i < la && j < lb) {
            if (a.charAt(i) === b.charAt(j)) { i++; j++; continue; }
            if (++edits > 1) return false;
            if (la === lb && a.charAt(i) === b.charAt(j + 1) && a.charAt(i + 1) === b.charAt(j)) { i += 2; j += 2; continue; }      // two letters swapped
            if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
        }
        return edits + (la - i) + (lb - j) <= 1;
    }

    // ── references (read here, resolved by plan() on the model) ──────────────────────────────────────────────
    var ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, '1st': 1, '2nd': 2, '3rd': 3, '4th': 4, '5th': 5, '6th': 6, upper: 1, top: 1, shallowest: 1,
                last: -1, lower: -1, lowest: -1, bottom: -1, deepest: -1 };
    var PERF_WORDS = '(?:perforations?|perfs?|perforated intervals?)';
    function _rowList(text) {
        var out = [], parts = _norm(text).split(/\s*,\s*|\s+and\s+|\s*&\s*/i), ok = true;
        parts.forEach(function (p) {
            var m = /^(\d{1,4})(?:\s*(?:-|to)\s*(\d{1,4}))?$/i.exec(p);
            if (!m) { ok = false; return; }
            var a = +m[1], b = m[2] == null ? a : +m[2];
            if (b < a) { var t = a; a = b; b = t; }
            for (var n = a; n <= b && out.length <= 4000; n++) if (out.indexOf(n) === -1) out.push(n);
        });
        if (!ok || !out.length) return _err('BAD_NUMBER', 'Say which rows by their number, for example: delete row 3, or rows 2-4.');
        if (out.some(function (n) { return n < 1; })) return _err('OUT_OF_RANGE', 'Rows are numbered from 1.');
        return { rows: out };
    }
    // a string: "string 2", "the production casing", "the 9-5/8" casing", "tubing", "long string", "liner"
    function _strRef(text, env) {
        var t = _clean(text).replace(/^the\s+/i, ''), lc = t.toLowerCase(), m;
        if (!t) return _err('NO_TARGET', 'Say which string.');
        if ((m = /^string\s+(\d{1,2})$/.exec(lc))) return { t: 'string', n: +m[1] };
        var words = t.split(' '), sz = _splitSize(words), size = sz.size;
        if (size === null && words.length > 1 && ISNUM.test(words[0])) { var z = _size(words[0], env, 'od'); if (!z.err && z.how === 'listed') { size = z.in; words = words.slice(1); sz = { rest: words }; } }
        var rest = (size !== null ? sz.rest : words).join(' ').replace(/\s+string$/i, '').trim();
        return { t: 'string', size_in: size, text: rest };
    }
    var SURF_REF = /^(?:(?:the\s+)?(?:ground|earth|land|well|natural)\s+)?(?:surface|ground|ground\s?level|grade|gl|well\s?head|sea\s?bed|sea\s?floor|mud\s?line|(?:mean\s+)?sea\s?level|msl|rkb|kb|df|brt|rt|(?:rotary|kelly)(?:\s+(?:table|bushing))?|(?:rig|drill)\s?floor|top of (?:the\s+)?well)$/;
    function _surfRef(t, env) {
        var m = /(?:^|\s)(\d[\d.,]*\s*(?:m|ft|feet|foot|metres?|meters?|')?)\s+(?:(?:right|just)\s+)?(?:below|under|beneath)\s/i.exec(_typed), d = m ? m[1].trim() : (_metric(env) ? '1500 m' : '5000 ft'), e = _err('AMBIGUOUS', 'A distance from ' + (/^(?:the|rkb|kb|df|brt|rt|gl|msl|top)\b/i.test(t) ? '' : 'the ') + t.slice(0, 30) + ' is not read here: every depth counts from the depth reference of the well. Write the depth itself, for example: packer at ' + d + '.');
        // no distance in the line: the surface itself was named
        if (!/\s(?:above|below|under|over|beneath)\s/i.test(' ' + _typed + ' ')) e = _err('UNKNOWN_ITEM', _q(t) + ' is no item of a string. What stands at the surface is chosen under Well, Surface equipment.');
        e.err.keep = true; return e;
    }
    function _refParse(text, env, noForm) {
        var t = _clean(text), lc, m, all = false;
        t = t.replace(/^(?:the|a|an)\s+/i, '');
        // "all packers", "every nipple", "each of the mandrels": a name that acts on every match (review L5V-1)
        if ((m = /^(?:all|every|each)\s+(?:of\s+)?(?:the\s+)?(.+)$/i.exec(t))) { all = true; t = m[1]; }
        lc = t.toLowerCase();
        if (!t) return _err('NO_TARGET', 'Say which row or depth, for example: row 3, the packer, the top perforation.');
        // the surface is no item of the drawing: never a part of the name of one ("Subsurface valve")
        if (SURF_REF.test(lc) && !_modelStrings(env).some(function (x) { return String(x.name || '').toLowerCase() === lc || (x.rows || []).some(function (r) { return String(r.name || '').toLowerCase() === lc; }); })) return _surfRef(t, env);
        if ((m = /^rows?\s+(.+?)(?:\s+(?:of|on|in)\s+(.+))?$/i.exec(t)) && /^[\d\s,&-]|^\d/.test(m[1])) {
            var rl = _rowList(m[1]); if (rl.err) return rl;
            var sr = m[2] ? _strRef(m[2], env) : null; if (sr && sr.err) return sr;
            return { t: 'rows', ns: rl.rows, str: sr };
        }
        if (/^(?:it|them|this|that|these|those|selection|selected rows?|current rows?|selected items?)$/.test(lc)) return { t: 'sel' };
        if (/^(?:string top|top of the string|top of string|top)$/.test(lc)) return { t: 'top' };
        if ((m = /^(top|bottom|end)\s+of\s+(?:the\s+)?((?:.*\s)?(?:string|tubing|tail ?pipe)|string\s+\d{1,2})$/i.exec(t)) && !/\bof\b/i.test(m[2])) {
            var es = _strRef(m[2].replace(/tail ?pipe$/i, 'tubing'), env); if (es.err) return es;
            return { t: /^top$/i.test(m[1]) ? 'top' : 'bottom', str: es };
        }
        if ((m = /^(?:bottom|end)\s+of\s+(?:the\s+)?(.*?(?:casing|csg|liner|conductor))$/i.exec(t))) return _refParse(m[1] + ' shoe', env, noForm);
        if (/^(?:string bottom|bottom of the string|bottom of string|bottom|end of the string|end)$/.test(lc)) return { t: 'bottom' };
        if (/^(?:td|total depth)$/.test(lc)) return { t: 'td' };
        if (/^(?:pbtd|plug ?back(?:ed)? (?:total )?depth)$/.test(lc)) return { t: 'pbtd' };
        if ((m = new RegExp('^(' + Object.keys(ORD).join('|') + ')\\s+' + PERF_WORDS + '$').exec(lc))) return { t: 'perf', which: ORD[m[1]] };
        if (new RegExp('^' + PERF_WORDS + '$').test(lc)) return { t: 'perf', which: 0, one: !all && !/s$/.test(lc) };      // "the perforation": one
        // an interval by its depths: "perforation 3250-3255", "the perforations from 3250 to 3255 m"
        if ((m = new RegExp('^' + PERF_WORDS + '\\s+(?:at\\s+|from\\s+)?(\\d[\\d.,]*\\s*[a-z\']*)\\s*(?:-|to)\\s*(\\d[\\d.,]*\\s*[a-z\']*)$', 'i').exec(t))) {
            var iv = _depths(m[1] + ' and ' + m[2], env); if (iv.err) return iv;
            return { t: 'perf', which: 0, ival: iv.mds };
        }
        // one of several by its depth: "the packer at 2500 m", "the bridge plug at 3200 m", "the perforation at 3210 m"
        if ((m = /^(.*[a-z)\]].*?)\s*(?:\s(?:at|from)\s|@)\s*(\d[\d.,]*\s*[a-z']*)$/i.exec(t))) {
            var rAt = _refParse(m[1], env); if (rAt.err) return rAt;
            if (['name', 'plug', 'perf', 'pbtd'].indexOf(rAt.t) === -1 || rAt.str || rAt.name) return _err('NO_TARGET', 'Leave the depth out: ' + _q(m[1]) + ' says which one is meant.');
            var dAt = _depth1(m[2], env); if (dAt.err) return dAt;
            rAt.at_ft = dAt.md; if (rAt.t === 'perf') rAt.one = false; else rAt.all = false;
            return rAt;
        }
        if ((m = /^(?:perforation|perf|zone)\s+(.+)$/i.exec(t))) return /^\d{1,3}$/.test(m[1]) ? { t: 'perf', which: +m[1] } : { t: 'perf', name: _unq(m[1]) };
        if ((m = /^(top|base|bottom)\s+of\s+(?:the\s+)?(.+?)(?:\s+formation)?$/i.exec(t))) return { t: 'form', edge: m[1].toLowerCase() === 'top' ? 'top' : 'base', name: _unq(m[2]) };
        // "the formation X", "the X formation": the whole of it, top and base. A row can be called so too ("formation isolation valve 2 on the
        // tubing"): alt is that reading, taken when no formation has the name
        if (!noForm && ((m = /^formation\s+(.+)$/i.exec(t)) || (m = /^(.+?)\s+formation$/i.exec(t))) && !_find(t.toLowerCase()).some(function (x) { return x.how === 'exact'; })) { var alt = _refParse(text, env, true); return { t: 'form', edge: 'all', name: _unq(m[1]), alt: alt.err ? null : alt }; }
        if ((m = /^mark\s+(.+)$/i.exec(t)) || (m = /^(.+?)\s+mark$/i.exec(t))) return { t: 'mark', name: _unq(m[1]) };
        if (/^open ?hole$/.test(lc)) return { t: 'openHole' };
        // "the shoe", "the 9-5/8" shoe", "the liner shoe", "the production casing shoe": the shoe depth of a casing string; any other word
        // before "shoe" (float, guide, mule, reamer …) names a row
        if ((m = /^(.*?)\s*shoe$/i.exec(t))) {
            var sh = m[1] ? _strRef(m[1], env) : { t: 'string', size_in: null, text: '' };
            if (sh.err) return sh;
            if (!sh.text || /^(?:(?:conductor|surface|intermediate|production|tie-?back|tie back|slotted)\s+)?(?:casing|liner|string|conductor|pipe)?$/i.test(sh.text) || /^(?:conductor|surface|intermediate|production|tie-?back|slotted)$/i.test(sh.text))
                return { t: 'shoe', size_in: sh.size_in, text: sh.text };
        }
        if ((m = /^(.*?)\s*liner top$/i.exec(t)) || (m = /^top of (?:the\s+)?(.*?)\s*liner$/i.exec(t))) {
            var lt = m[1] ? _strRef(m[1], env) : { size_in: null, text: '' };
            if (lt.err) return lt;
            return { t: 'linerTop', size_in: lt.size_in, text: lt.text };
        }
        if ((m = /^(control|hydraulic|electric|electrical|power|chemical(?: injection)?|injection|fibre|fiber|fibre-optic|fiber-optic|optical)?\s*(line|cable)(?:\s+(.+))?$/i.exec(t)) && (m[1] || !m[3])) {
            return { t: 'line', kind: m[1] ? LINE_KIND[m[1].toLowerCase()] || null : (m[2].toLowerCase() === 'cable' ? 'elec' : null), name: m[3] ? _unq(m[3]) : '' };
        }
        if ((m = /^(bridge plug|cement plug|cement retainer|retainer|sand plug|sand fill|fish)$/i.exec(t))) return { t: 'plug', kind: PLUG_WORD[m[1].toLowerCase()] };
        if ((m = /^string\s+(\d{1,2})$/i.exec(t))) return { t: 'string', n: +m[1] };
        // a row by name or code, with an ordinal: "the second packer", "the lower packer", "packer 2"; "row" words of another string
        var ord = null, str = null;
        if (/^\d+\s+(?:in\s+)?[a-z]/i.test(t)) {      // "the 7 liner", "the 7 in liner"
            var zs = _strRef(t, env); if (!zs.err && _fin(zs.size_in) && zs.text && (STR_WORDS.test(zs.text) || /^tubing$/i.test(zs.text))) return zs;
        }
        if ((m = /^(.+?)\s+(?:of|on|in)\s+(?:the\s+)?(.+?\s(?:string|casing|liner|tubing)|string\s+\d{1,2}|tubing|casing|liner|tie-?back|conductor)$/i.exec(t))) { str = _strRef(m[2], env); if (str.err) return str; t = m[1]; }
        if ((m = /^(first|second|third|fourth|fifth|sixth|1st|2nd|3rd|4th|5th|6th|upper|top|shallowest|last|lower|lowest|bottom|deepest)\s+(.+)$/i.exec(t))) { ord = ORD[m[1].toLowerCase()]; t = m[2]; }
        if ((m = /^(.+?)\s+(\d{1,2})$/.exec(t)) && !/^row$/i.test(m[1])) { if (ord !== null) return _err('BAD_NUMBER', 'Say which one once: ' + _q(text) + '.'); ord = +m[2]; t = m[1]; }
        var words = t.split(' ').filter(function (w, i, a) { return !_own(FILLER, w.toLowerCase()) || (w === 'A' && i === a.length - 1); });      // "packer A"
        if (words.some(function (w) { return ISNUM.test(w); })) return _err('BAD_NUMBER', 'The number in ' + _q(text) + ' was not used: say "row 3", or the name of the row.');
        if (!words.length) return _err('NO_TARGET', 'Say which row, for example: the packer, or row 3.');
        // a plural name ("the packers") acts on every match; a singular one with several matches is a question (review L5V-1)
        var lw = words[words.length - 1].toLowerCase(), pl = all || (ord === null && lw.length >= 4 && /[^su]s$/.test(lw) && !_ownPlural(words.join(' ')));
        return { t: 'name', text: words.join(' '), ord: ord, str: str, all: pl };
    }
    // a name that ends in s by itself ("drill collars", "the guns") is not a plural of the rows: with several matches it is a question
    function _ownPlural(t) {
        var L = _L(), E = L && L.ENTRIES; t = t.toLowerCase();
        return !!E && Object.keys(E).some(function (k) { var e = E[k]; return String(e.name).toLowerCase() === t || (Array.isArray(e.syn) && e.syn.indexOf(t) !== -1); });
    }
    var LINE_KIND = { capillary: 'chem', control: 'hyd', hydraulic: 'hyd', electric: 'elec', electrical: 'elec', power: 'elec', chemical: 'chem', 'chemical injection': 'chem', injection: 'chem',
                      fibre: 'fibre', fiber: 'fibre', 'fibre-optic': 'fibre', 'fiber-optic': 'fibre', optical: 'fibre' };
    var LINE_WORD = { hyd: 'control', elec: 'electric', chem: 'chemical injection', fibre: 'fibre' };
    var LINE_NAME = { hyd: 'hydraulic control line', elec: 'electric cable', chem: 'chemical injection line', fibre: 'fibre-optic line' };
    var PLUG_WORD = { 'bridge plug': 'bridge', bp: 'bridge', 'cement plug': 'cement', 'cement retainer': 'retainer', retainer: 'retainer', 'sand plug': 'sand', 'sand fill': 'sand',
                      sand: 'sand', pbtd: 'pbtd', 'plug back total depth': 'pbtd', 'plugged back total depth': 'pbtd', 'plug back depth': 'pbtd', fish: 'fish', junk: 'fish', 'fish in hole': 'fish' };
    var PLUG_SAY = { bridge: 'bridge plug', cement: 'cement plug', retainer: 'cement retainer', sand: 'sand fill', pbtd: 'pbtd', fish: 'fish' };
    var PLUG_NAME = { bridge: 'Bridge plug', cement: 'Cement plug', retainer: 'Cement retainer', sand: 'Sand fill', pbtd: 'PBTD', fish: 'Fish' };

    // ── fields: the words of a setter and of an option clause ", field value" ───────────────────────────────
    var FIELDS = [
        ['len', ['length', 'len'], 'len'], ['od', ['outside diameter', 'outer diameter', 'od', 'o.d.'], 'size'],
        ['id', ['inside diameter', 'inner diameter', 'id', 'i.d.', 'bore'], 'size'], ['sealBore', ['seal bore', 'sealbore'], 'size'],
        ['size', ['nominal size', 'size'], 'size'], ['hole', ['hole size', 'hole', 'bit size'], 'size'],
        ['wt', ['nominal weight', 'weight', 'wt'], 'wt'],
        ['rating', ['pressure rating', 'working pressure', 'rated pressure', 'rating', 'pressure', 'rated to', 'rated'], 'press'],
        ['grade', ['grade'], 'text'], ['conn', ['connection', 'conn', 'thread'], 'text'],
        ['topEnd', ['top end', 'top connection', 'top thread', 'box end'], 'text'], ['botEnd', ['bottom end', 'bottom connection', 'bottom thread', 'pin end'], 'text'],
        ['material', ['material'], 'text'], ['equip', ['equipment type', 'equipment'], 'text'],
        ['partNo', ['part number', 'part no', 'part nr', 'p/n'], 'text'], ['maker', ['maker', 'manufacturer'], 'text'], ['serial', ['serial number', 'serial no', 'serial nr', 'serial', 's/n'], 'text'],
        ['profile', ['profile'], 'text'], ['pen', ['feed-throughs', 'feedthroughs', 'feed throughs', 'penetrations'], 'text'], ['state', ['state', 'position'], 'state'],
        ['label', ['label'], 'text'], ['note', ['note', 'comment', 'remark'], 'text'], ['grp', ['group'], 'text'], ['barrier', ['barrier'], 'barrier'],
        ['name', ['name'], 'text'], ['jt', ['joint length', 'jt length', 'length of joints'], 'len'],
        ['joints', ['measured joints', 'joint tally', 'number of joints', 'joint count', 'joints', 'jts'], 'joints'],
        ['depth', ['setting depth', 'set depth', 'top depth', 'depth'], 'depth'], ['top', ['top'], 'depth'],
        ['bottom', ['bottom depth', 'shoe depth', 'bottom', 'base'], 'depth'], ['toc', ['cement top at', 'cement top', 'top of cement', 'toc at', 'toc', 'cemented back to', 'cemented up to', 'cemented to', 'cement back to', 'cement up to', 'cement to'], 'toc'],
        ['spf', ['shot density', 'shots per foot', 'spf'], 'num'], ['phase', ['phasing', 'phase'], 'num'], ['status', ['status'], 'pstatus'],
        ['rock', ['lithology', 'rock'], 'text'], ['side', ['side'], 'side'], ['clamp', ['clamps', 'clamp'], 'clamp'], ['ch', ['channels', 'channel'], 'count']
    ];
    var FIELD_WORDS = [];
    FIELDS.forEach(function (f) { f[1].forEach(function (w) { FIELD_WORDS.push([w, f[0], f[2]]); }); });
    FIELD_WORDS.sort(function (a, b) { return b[0].length - a[0].length; });
    function _fieldAt(text) {      // the field word a text starts with → {f, type, word, rest}
        var lc = String(text).toLowerCase();
        for (var i = 0; i < FIELD_WORDS.length; i++) {
            var w = FIELD_WORDS[i][0];
            if (w === 'profile' && /^profile\s+(?:nipple|sub)\b/.test(lc)) continue;      // the item, not the field
            if (lc.indexOf(w) === 0 && (lc.length === w.length || /[\s:=]/.test(lc.charAt(w.length)))) return { f: FIELD_WORDS[i][1], type: FIELD_WORDS[i][2], word: w, rest: String(text).slice(w.length).replace(/^\s*[:=]?\s*/, '') };
        }
        return null;
    }
    var TEXT_LEAD = /^(?:(?:it|this|that)\s+(?:is|to|as|be)|it|is|as)\s+(?=\S)/i;
    // the words in front of a text that belong to the command: only right behind the field word (link = to, as, is or = ended the command already), never a word with a capital
    // letter in a line that has small letters, and not "as" in "as built", "as run"
    var AS_TEXT = /^as\s+(?:per|is|was|built|run|ran|found|left|drawn|drilled|planned|designed|completed|installed|fitted|set|landed|pulled|recovered|received|delivered|supplied|ordered|specified|spec|required|requested|agreed|approved|noted|marked|measured|tallied|logged|shown|seen|expected|new|needed|before|above|below|of|at|on|in|for|from|the|a|an|good|soon|well|much|long|far|if|it|they|there|we)\b/i;
    function _textLead(raw, t, note, link) {
        var re = note ? /^(?:that|is|as)\s+(?=\S)/i : TEXT_LEAD, m = re.exec(t), caps = !/[a-z]/.test(_typed || raw);
        if (link || /^\s*"/.test(raw) || !m || AS_TEXT.test(t) || (/^[A-Z]/.test(m[0]) && !caps)) return t;
        return note && /^as/i.test(m[0]) ? null : t.slice(m[0].length);
    }
    var STATES = { open: 'open', opened: 'open', closed: 'closed', close: 'closed', shut: 'closed', set: 'set', unset: 'unset', live: 'live', dummy: 'dummy' };
    var BARRIER = { primary: 'P', p: 'P', secondary: 'S', s: 'S', none: '', no: '', off: '' };
    var PSTATUS = { open: 'open', squeezed: 'squeezed', squeeze: 'squeezed', planned: 'planned', plan: 'planned' };
    var SIDES = { left: 'L', l: 'L', right: 'R', r: 'R' };
    var CLAMPS = { cross: 'cross', 'cross-coupling': 'cross', 'cross coupling': 'cross', coupling: 'cross', mid: 'mid', 'mid-joint': 'mid', 'mid joint': 'mid', both: 'both', none: 'none', no: 'none' };
    var SURF_WORD = /^(?:(?:at|to|is)\s+)?(?:the\s+)?(?:surface|ground(?:\s+level)?|seabed|mud\s?line)$/i;
    // a field value, read by the field's type at parse time → {v, assumed, approx, note} | {err}
    function _value(f, type, raw, env, word, link) {
        var t = _unq(raw), lc = t.toLowerCase(), r;
        if (t === '' && type !== 'text') return _err('BAD_NUMBER', 'Say the value of the ' + f + ', for example: ' + (_exValue(f, env) || f + ' 10') + '.');
        switch (type) {
            case 'len': r = _length(t, env, f === 'jt' ? 'joint length' : 'length'); if (r.err) return r; if (!(r.v > 0)) return _err('OUT_OF_RANGE', 'A length must be above 0.'); return { v: r.v, assumed: r.assumed, approx: r.approx };
            case 'size': r = _size(t, env, f); if (r.err) return r; return { v: r.in, z: r };
            case 'wt': r = _qtyOf(t, env, 'linearMass', 'weight'); if (r.err) return r; return { v: r.v, assumed: r.assumed };
            case 'press': r = _qtyOf(t, env, 'pressure', 'pressure'); if (r.err) return r; return { v: r.v, assumed: r.assumed };
            case 'depth': r = _depth1(t, env); if (r.err) return r; return { v: r.md, assumed: r.assumed };
            // "cemented to surface": the ground level or the seabed of the well, read from its depth reference when the line is applied
            case 'toc': if (SURF_WORD.test(t)) return { v: 0, surf: true }; r = _depth1(t.replace(/^(?:at|to|is)\s+/i, ''), env); if (r.err) return r; return { v: r.md, assumed: r.assumed };
            case 'text': {
                if (f === 'profile' && !/^[a-z0-9][a-z0-9 .\/-]{0,23}$/i.test(t)) return _err('BAD_NUMBER', _q(t) + ' is not the letters of a profile, for example: profile XN.');
                // "name it Alpha", "label is HX", "note that it leaks": those words belong to the command, not to the text
                var tl = _textLead(raw, t, f === 'note', link); if (tl === null) { var te = _err('AMBIGUOUS', 'Does the note start with the word "as"? Put the note in quote marks: note "' + t.slice(0, 60).replace(/"/g, '') + '".'); te.err.keep = true; return te; }
                t = tl;
                // "set note of the packer to none": the word, or an empty field?
                if (!/^\s*"/.test(raw) && /^(?:none|blank|empty|nothing|nil|null|n\/a|unknown)$/i.test(t)) return _err('AMBIGUOUS', 'Is ' + _q(t) + ' the text, or is the field to be empty? To empty it write two quote marks: "". To store the word put it in quote marks: "' + t + '".');
                // "note at 5000 ft: scale": a text at a depth is a mark
                if (f === 'note' && !/^\s*"/.test(raw) && /^(?:(?:(?:at|from|near|@)\s*)?\d[\d.,]*\s*(?:(?:m|ft|feet|metres?|meters?)\b|')|(?:at|from|near|@)\s*(?:(?:about|approx\.?|around|md|depth)\s+)*\d|\d[\d.,]*\s*:)/i.test(t)) { var ne = _err('AMBIGUOUS', 'A note belongs to an item, and this one starts with a depth. For a text at a depth write a mark, for example: mark Scale' + _exAt(env) + '. If the depth is a part of the note, put the note in quote marks.'); ne.err.keep = true; return ne; }
                var cap = f === 'note' ? 500 : 120; if (t.length > cap) return _err('OUT_OF_RANGE', _q(t.slice(0, 40)) + ' … is ' + t.length + ' characters long, and this text holds up to ' + cap + '. Make it shorter.');
                return { v: t };
            }
            case 'state': if (!_own(STATES, lc)) return _err('BAD_NUMBER', _q(t) + ' is not a state: open, closed, set, unset, live or dummy.'); return { v: STATES[lc] };
            case 'barrier': if (!_own(BARRIER, lc)) return _err('BAD_NUMBER', _q(t) + ' is not a barrier: primary, secondary or none.'); return { v: BARRIER[lc] };
            case 'pstatus': if (!_own(PSTATUS, lc)) return _err('BAD_NUMBER', _q(t) + ' is not a perforation status: open, squeezed or planned.'); return { v: PSTATUS[lc] };
            case 'side': if (!_own(SIDES, lc.replace(/^(?:on the |the )/, ''))) return _err('BAD_NUMBER', _q(t) + ' is not a side: left or right.'); return { v: SIDES[lc.replace(/^(?:on the |the )/, '')] };
            case 'clamp': if (!_own(CLAMPS, lc)) return _err('BAD_NUMBER', _q(t) + ' is not a clamp rule: cross, mid, both or none.'); return { v: CLAMPS[lc] };
            case 'count': r = _int(t, 1, f); if (r.err) return r; return { v: r.n };
            case 'num': {
                var mm = /^([-+\u2212]?[\d.,]+)\s*(spf|shots per foot|shots\/ft|spm|shots per metre|shots per meter|shots\/m|deg|degrees?|\u00b0)?$/i.exec(t);
                if (!mm) return _err('BAD_NUMBER', _q(t) + ' is not a number.');
                var n = _F().num(mm[1]);
                if (!_fin(n) || n < 0) return _err('BAD_NUMBER', _q(mm[1]) + ' is not a number of 0 or more' + _markHint(mm[1]));
                var u = (mm[2] || '').toLowerCase();
                if (/spm|metre|meter|\/m$/.test(u)) n = n * 0.3048;
                // "shot density 20" in Metric: shots per metre, said; the word spf always means shots per foot
                if (f === 'spf' && !u && word === 'shot density' && _metric(env)) return { v: n * 0.3048, assumed: 'shots/m' };
                return { v: n };
            }
            case 'joints': {
                if (/^\d{1,4}$/.test(t)) { r = _int(t, 1, 'joints'); if (r.err) return r; return { v: r.n, count: true }; }
                var J = readJoints(t, { metric: _metric(env), dc: _F().dc(), typed: true });
                if (!J.ok) return _err((J.issues[0] && J.issues[0].code) || 'BAD_NUMBER', (J.issues[0] && J.issues[0].text) || 'The joint lengths could not be read.');
                return { v: J.lens_ft, assumed: J.assumed };
            }
        }
        return _err('BAD_NUMBER', 'That value could not be read.');
    }
    var EX_VALUE = { len: 'length 9.6 m', od: 'od 139.7 mm', id: 'id 124.26 mm', wt: 'weight 25.3 kg/m', rating: 'pressure 34500 kPa', depth: 'depth 2450 m', top: 'top 2450 m' };
    var EX_VALUE_FT = { len: 'length 31.5 ft', od: 'od 5.5 in', id: 'id 4.892 in', wt: 'weight 17 lb/ft', rating: 'pressure 5000 psi', depth: 'depth 8000 ft', top: 'top 8000 ft' };
    function _wtEx(env) { return _metric(env) ? '69.94 kg/m' : '47 lb/ft'; }
    function _exValue(f, env) { return (!_metric(env) && _own(EX_VALUE_FT, f)) ? EX_VALUE_FT[f] : EX_VALUE[f]; }
    // ", field value" clauses at the end of a line (a comma followed by a field word; never inside a quoted text) → {head, opts:[{f, v, …}]} | {err}
    function _opts(s, env) {
        var cuts = [], q = false, i;
        for (i = 0; i < s.length; i++) {
            var c = s.charAt(i);
            if (c === '"') { if (q) { if (s.charAt(i + 1) === '"') { i++; continue; } q = false; } else if (_opens(s, i)) q = true; continue; }
            if (!q && c === ',' && /\s/.test(s.charAt(i + 1)) && _fieldAt(s.slice(i + 1).trim())) cuts.push(i);
        }
        if (!cuts.length) return { head: s, opts: [] };
        var head = s.slice(0, cuts[0]).trim(), opts = [];
        for (i = 0; i < cuts.length; i++) {
            var part = s.slice(cuts[i] + 1, i + 1 < cuts.length ? cuts[i + 1] : s.length).trim(), fa = _fieldAt(part);
            var v = _value(fa.f, fa.type, fa.rest, env);
            if (v.err) return v;
            v.f = fa.f; v.word = fa.word;
            opts.push(v);
        }
        return { head: head, opts: opts };
    }
    function _optsArgs(opts) { return opts.map(function (o) { var x = { f: o.f, v: o.v }; if (o.surf) x.surf = true; if (o.assumed) x.assumed = o.assumed; if (o.approx) x.approx = true; if (o.count) x.count = true; if (o.z && o.z.how !== 'mark' && o.z.how !== 'dec' && o.z.how !== 'frac' && o.z.how !== 'mm') x.zhow = o.z.how, x.ztyped = o.z.typed, x.zunit = o.z.unit; return x; }); }

    // ── the forms of one line ──────────────────────────────────────────────────────────────────────────────
    var PLACE_VERB = /^(?:add|insert|place|put|set|run|install)\s+(.*)$/i;
    function _cmd(op, args) { return { cmd: { op: op, args: args } }; }
    function _pageCmd(what, arg) { return _cmd('page', { what: what, arg: arg }); }

    // undo / redo and the page's own commands (the view and the zoom)
    function _fixed(s, lc) {
        var m;
        if (lc === 'undo' || lc === 'redo') return _cmd(lc, {});
        if ((m = /^(?:show |open |go to |switch to )?(?:the )?(drawing|tally|sheet|assemblies|assembly records)(?: view| page| tab)?$/.exec(lc))) return _pageCmd('view', { view: m[1] === 'assembly records' ? 'assemblies' : m[1] });
        // files and printing: the kinds are those of WTS_schem_ext.sheet.exportAs
        if (/^print(?: the)?(?: drawing)?(?: sheets?)?$/.test(lc)) return _pageCmd('export', { kind: 'print' });
        if ((m = /^(?:export|save)(?: as)?(?: an?)? (pdf|png|workbook|xlsx|csv)(?: file)?$/.exec(lc))) return _pageCmd('export', { kind: m[1] === 'xlsx' ? 'workbook' : m[1] });
        if ((m = /^zoom (in|out)$/.exec(lc))) return _pageCmd('zoom', { zoom: m[1] });
        if ((m = /^zoom (?:to )?(\d{1,3}) ?%$/.exec(lc))) {
            var p = +m[1];
            if (p < 25 || p > 200) return _err('OUT_OF_RANGE', 'The zoom is between 25 % and 200 %.');
            return _pageCmd('zoom', { zoom: 'pct', pct: p });
        }
        if (/^(?:whole well|show the whole well|zoom to fit|fit to (?:the )?(?:window|screen)|zoom (?:to )?(?:the )?whole well)$/.test(lc)) return _pageCmd('zoom', { zoom: 'fit' });
        return null;
    }
    // view and sheet settings of the model (one undo step, through op.setView / op.setSheet)
    var ONOFF = { on: true, off: false, show: true, hide: false, yes: true, no: false };
    var VIEW_BOOL = { shoes: 'shoes', 'shoe labels': 'shoes', marks: 'marks', 'reference marks': 'marks', rock: 'rock', 'rock column': 'rock', 'rock types': 'rock', numbers: 'numbers',
                      'row numbers': 'numbers', tvd: 'tvd', 'tvd ruler': 'tvd', barriers: 'barriers', 'barrier colours': 'barriers', 'barrier colors': 'barriers', 'keep depths': 'keep', 'plan view': 'planInset', 'plan inset': 'planInset' };
    var LINE2 = { md: 'md', depth: 'md', depths: 'md', size: 'size', sizes: 'size', tvd: 'tvd', length: 'len', len: 'len', lengths: 'len', rating: 'rating', ratings: 'rating', none: 'none', off: 'none' };
    function _kView(s, lc) {
        var m;
        // the two drawings of one well (plan section 17.3): "true scale" stays the depth scale of the simple view
        if ((m = /^(?:view |show (?:the )?|drawing view )?(simple|true) view$/.exec(lc)) || (m = /^(?:view|view mode|drawing view) (simple|true)$/.exec(lc))) return _cmd('setView', { patch: { mode: m[1] } });
        if ((m = /^labels? (on|off|all|tools)$/.exec(lc))) return _cmd('setView', { patch: { labels: m[1] === 'on' ? 'tools' : m[1] } });
        if ((m = /^(show|hide) (?:the )?labels$/.exec(lc))) return _cmd('setView', { patch: { labels: m[1] === 'show' ? 'tools' : 'off' } });
        if (/^(?:all labels|label everything)$/.test(lc)) return _cmd('setView', { patch: { labels: 'all' } });
        if (/^no labels$/.test(lc)) return _cmd('setView', { patch: { labels: 'off' } });
        if ((m = /^second (?:label )?line (\w+)$/.exec(lc))) {
            if (!_own(LINE2, m[1])) return _err('BAD_NUMBER', 'The second line shows md, size, tvd, length, rating or none.');
            return _cmd('setView', { patch: { line2: LINE2[m[1]] } });
        }
        var names = Object.keys(VIEW_BOOL).sort(function (a, b) { return b.length - a.length; }).join('|');
        if ((m = new RegExp('^(' + names + ') (on|off|yes|no)$').exec(lc))) { var p = {}; p[VIEW_BOOL[m[1]]] = ONOFF[m[2]]; return _cmd('setView', { patch: p }); }
        if ((m = new RegExp('^(show|hide) (?:the )?(' + names + ')$').exec(lc)) && m[2] !== 'keep depths') { var p2 = {}; p2[VIEW_BOOL[m[2]]] = ONOFF[m[1]]; return _cmd('setView', { patch: p2 }); }
        if ((m = /^(?:scale|depth scale) (fit|true|linear)$/.exec(lc))) return _cmd('setView', { patch: { scale: m[1] === 'fit' ? 'fit' : 'true' } });
        if (/^(?:true scale|to scale|linear scale)$/.test(lc)) return _cmd('setView', { patch: { scale: 'true' } });
        if ((m = /^theme (dark|paper|auto|print)$/.exec(lc)) || (m = /^(dark|paper|auto|print) theme$/.exec(lc))) return _cmd('setView', { patch: { theme: m[1] === 'print' ? 'paper' : m[1] } });
        return null;
    }
    var PAPERS = { a4: 'A4', a3: 'A3', letter: 'Letter', tabloid: 'Tabloid' };
    function _kSheet(s, lc) {
        var m;
        if ((m = /^(?:paper|sheet|paper size) (a4|a3|letter|tabloid)(?: (portrait|landscape))?$/.exec(lc))) {
            var p = { paper: PAPERS[m[1]] };
            if (m[2]) p.land = m[2] === 'landscape';
            return _cmd('setSheet', { patch: p });
        }
        if ((m = /^(?:paper |sheet )?(portrait|landscape)$/.exec(lc))) return _cmd('setSheet', { patch: { land: m[1] === 'landscape' } });
        return null;
    }
    // information setters: depth reference and drawing data
    var DATUMS = { rkb: 'RKB', kb: 'KB', df: 'DF', gl: 'GL', msl: 'MSL' };
    function _kInfo(s, lc, env) {
        var m, r;
        if ((m = /^(?:datum|depth datum|depth reference|zero depth)(?:\s+is)?\s+(rkb|kb|df|gl|msl)(?:\s+(?:elevation\s+|at\s+|of\s+)?(.+))?$/i.exec(s))) {
            var patch = { datum: DATUMS[m[1].toLowerCase()] }, assumed = null;
            if (!m[2]) return _cmd('setRef', { patch: patch, assumed: assumed });
            return elev(m[2], patch, /^(?:gl|msl)$/i.test(m[1]) ? m[1].toUpperCase() : null);
        }
        if ((m = /^(?:datum|rkb|kb|df) elevation(?:\s+is)?\s+(.+)$/i.exec(s))) return elev(m[1], {}, null);
        // a height above sea level is stored as it is; one above the ground is added to the ground level when the line is applied
        function elev(t, patch, no) {
            var ab = /^(.*?)\s*(?:\b(?:above|over)\s+(?:the\s+)?(?:(ground(?:\s+(?:level|elevation))?|gl)|(?:mean\s+)?sea\s?level|msl|amsl)|\b(agl)|\b(?:amsl|msl))$/i.exec(t), gl = !!ab && !!(ab[2] || ab[3]), q = _length(ab ? ab[1] : t, env, 'elevation'), a;
            if (q.err) return q;
            if (gl && no) return _err('BAD_UNIT', 'The datum ' + no + ' has no height above the ground. ' + (no === 'GL' ? 'Write the ground level as its height above sea level, for example: ground level ' : 'Write, for example: datum rkb ') + (_metric(env) ? '12 m.' : '40 ft.'));
            a = { patch: patch, assumed: q.assumed }; if (gl) a.overGl_ft = q.v; else patch.elev_ft = q.v;
            return _cmd('setRef', a);
        }
        if ((m = /^(?:ground level|ground elevation|gl elevation|gl)(?:\s+is)?\s+(.+)$/i.exec(s))) { if (/\d.*\s(?:above|below|under)\s/i.test(m[1])) return _err('BAD_UNIT', 'The ground level is given as its height above sea level, beside the height of the datum. Write both, for example: ' + (_metric(env) ? 'datum rkb 18 m; ground level 12 m.' : 'datum rkb 60 ft; ground level 40 ft.')); r = _length(m[1], env, 'ground level'); if (r.err) return r; return _cmd('setRef', { patch: { gl_ft: r.v }, assumed: r.assumed }); }
        if ((m = /^water depth(?:\s+is)?\s+(.+)$/i.exec(s))) { r = _length(m[1], env, 'water depth'); if (r.err) return r; return _cmd('setRef', { patch: { water_ft: r.v, offshore: true }, assumed: r.assumed }); }
        if (/^(?:offshore|offshore well)$/.test(lc)) return _cmd('setRef', { patch: { offshore: true } });
        if (/^(?:onshore|land well|on land|onshore well)$/.test(lc)) return _cmd('setRef', { patch: { offshore: false } });
        if ((m = /^datum name(?:\s+is)?\s+(.+)$/i.exec(s))) return _cmd('setRef', { patch: { name: _unq(m[1]).slice(0, 80) } });
        var DOC = [[/^(?:drawing|dwg)\s+(?:no|number|nr|#)\.?\s+(.+)$/i, 'no'], [/^drawn by\s+(.+)$/i, 'by'], [/^checked by\s+(.+)$/i, 'chk'], [/^approved by\s+(.+)$/i, 'app'],
                   [/^(?:title|drawing title)\s+(.+)$/i, 'title'], [/^status\s+(?!of\s)(.+)$/i, 'status']];
        function long(t, n) { return t.length > n ? _err('OUT_OF_RANGE', 'This text is ' + t.length + ' characters long, and the title block holds up to ' + n + '. Make it shorter.') : null; }
        for (var i = 0; i < DOC.length; i++) if ((m = DOC[i][0].exec(s))) { var p = {}, lg = long(_unq(m[1]), 120); if (lg) return lg; p[DOC[i][1]] = _unq(m[1]); return _cmd('setDoc', { patch: p }); }
        if ((m = /^(?:drawing note|sheet note|add (?:a )?drawing note)\s+(.+)$/i.exec(s))) return long(_unq(m[1]), 300) || _cmd('setDoc', { note: _unq(m[1]) });
        return null;
    }
    function _kModel(s, lc, env) {
        var m, L = _L(), r;
        if (/^(?:new schematic|new drawing|clear (?:the |all |the whole )?(?:schematic|drawing|well)|clear all|start (?:over|again)|blank schematic)$/.test(lc)) return _cmd('newModel', {});
        if ((m = /^(?:sample|example|example well|load (?:the )?(?:sample|example)(?: well)?)\s+(.+)$/i.exec(s))) {
            var sm = _pickNamed(L && L.SAMPLES, m[1]);
            if (!sm.keys.length) return _err('UNKNOWN_ITEM', 'There is no example well called ' + _q(m[1]) + '. The examples: ' + _names(L && L.SAMPLES) + '.');
            if (sm.keys.length > 1) return _err('AMBIGUOUS', _q(m[1]) + ' could be: ' + sm.keys.map(function (k) { return L.SAMPLES[k].name || k; }).join('; ') + '.', sm.keys);
            return _cmd('sample', { key: sm.keys[0], how: sm.how, typed: _unq(m[1]) });
        }
        if ((m = /^(?:layout|casing layout|casing programme|casing program)\s+(.+)$/i.exec(s))) {
            var ly = _pickNamed(L && L.LAYOUTS, m[1]);
            if (!ly.keys.length) return _err('UNKNOWN_ITEM', 'There is no casing layout called ' + _q(m[1]) + '. The layouts: ' + _names(L && L.LAYOUTS) + '.');
            if (ly.keys.length > 1) return _err('AMBIGUOUS', _q(m[1]) + ' could be: ' + ly.keys.map(function (k) { return L.LAYOUTS[k].name || k; }).join('; ') + '.', ly.keys);
            return _cmd('layout', { key: ly.keys[0], how: ly.how, typed: _unq(m[1]) });
        }
        if ((m = /^(?:template|string template)\s+(.+?)(?:\s+to\s+(.+))?$/i.exec(s))) {
            var tp = _pickNamed(_templates(L), m[1]), md = null, as = null;
            if (!tp.keys.length) return _err('UNKNOWN_ITEM', 'There is no string template called ' + _q(m[1]) + '. The templates: ' + _names(_templates(L)) + '.');
            if (tp.keys.length > 1) return _err('AMBIGUOUS', _q(m[1]) + ' could be: ' + tp.keys.map(function (k) { return L.TEMPLATES[k].name || k; }).join('; ') + '.', tp.keys);
            if (m[2]) { r = _depth1(m[2], env); if (r.err) return r; md = r.md; as = r.assumed; }
            return _cmd('template', { key: tp.keys[0], how: tp.how, typed: _unq(m[1]), md: md, assumed: as });
        }
        return null;
    }
    // the templates that may be offered: a template behind a feature flag that is off is not named, read or suggested (plan D12)
    function _templates(L) {
        if (!L || !L.TEMPLATES) return null;
        if (typeof L.templateKeys !== 'function') return L.TEMPLATES;
        var o = {}; L.templateKeys().forEach(function (k) { o[k] = L.TEMPLATES[k]; }); return o;
    }
    function _names(obj) { return obj ? Object.keys(obj).map(function (k) { return (obj[k] && obj[k].name) ? obj[k].name + ' (' + k + ')' : k; }).join('; ') : 'none'; }
    function _kTail(s, lc, env) {
        var m = /^(?:extend |set )?(?:the )?tail(?: pipe)?\s+to\s+(.+)$/i.exec(s);
        if (!m) return null;
        var d = _depth1(m[1], env); if (d.err) return d;
        return _cmd('tail', { md: d.md, assumed: d.assumed });
    }
    function _kSpace(s, lc, env) {
        var m = /^space[ -]?out(?:\s+the\s+(?:string|tubing))?\s+to\s+(.+?)(?:\s+(?:with|using)\s+(.+))?$/i.exec(s);
        if (!m) return null;
        var d = _depth1(m[1], env); if (d.err) return d;
        var pups = null;
        if (m[2]) {
            var J = readJoints(m[2].replace(/\s*(?:pup joints?|pups?)\s*$/i, '').replace(/^(?:pups?|pup joints?)\s+(?:of\s+)?/i, ''), { metric: _metric(env), dc: _F().dc(), typed: true });
            if (!J.ok) return _err((J.issues[0] && J.issues[0].code) || 'BAD_NUMBER', (J.issues[0] && J.issues[0].text) || 'The pup lengths could not be read.');
            pups = J.lens_ft;
        }
        return _cmd('spaceOut', { md: d.md, assumed: d.assumed, pups: pups });
    }
    // rows by verb
    function _refs(text, env) {      // a list of references: "the packer and the nipple", "rows 2-4", "row 2, row 5"
        var t = _clean(text);
        if (/^rows?\s+[\d\s,&-]+(?:and\s+\d+)*(?:\s+(?:of|on|in)\s+.+)?$/i.test(t) || /^rows?\s+\d/i.test(t)) { var one = _refParse(t, env); return one.err ? one : { refs: [one] }; }
        var parts = t.split(/\s*,\s*(?:and\s+)?|\s+and\s+/i).filter(Boolean), out = [];
        for (var i = 0; i < parts.length; i++) { var r = _refParse(parts[i], env); if (r.err) return r; out.push(r); }
        return out.length ? { refs: out } : _err('NO_TARGET', 'Say which, for example: the packer, or row 3.');
    }
    function _kDelete(s, lc, env) {
        var m = /^(?:delete|remove|erase|take out)\s+(.+)$/i.exec(s);
        if (!m) return null;
        var body = m[1];
        if ((m = /^rows?\s+(.+)$/i.exec(body)) && !/\s(?:of|on|in)\s/i.test(m[1])) { var d = _rowList(m[1]); if (d.err) return d; return _cmd('deleteRows', { rows: d.rows }); }
        var R = _refs(body, env); if (R.err) return R;
        return _cmd('delRef', { refs: R.refs });
    }
    function _kMove(s, lc, env) {
        var m = /^move\s+(.+)$/i.exec(s), d, r;
        if (!m) return null;
        var body = m[1];
        if ((m = /^row\s+(\S+)\s+to\s+(.+)$/i.exec(body))) {
            if (!/^\d{1,4}$/.test(m[1])) return _err('BAD_NUMBER', 'Say which row by its number, for example: move row 2 to 100 m.');
            if (+m[1] < 1) return _err('OUT_OF_RANGE', 'Rows are numbered from 1.');
            d = _depths(m[2], env); if (d.err) return d;
            if (d.mds.length !== 1) return _err('BAD_NUMBER', 'A row moves to one depth.');
            return _cmd('moveRow', { row: +m[1], md: d.mds[0], assumed: d.assumed });
        }
        // move REF up|down [N | DISTANCE]; move REF DISTANCE up|down|deeper|shallower ("row 2 up": the number belongs to the row)
        if ((m = /^(rows?\s+\d[\d\s,&-]*?(?:\s+and\s+\d+)*)\s+(up|down|deeper|shallower)(?:\s+(?:by\s+)?(.+))?$/i.exec(body)) ||
            (m = /^(.+?)\s+(?:by\s+)?([-+\u2212]?(?:\d|[.,]\d)[\d.,]*(?:\s*[a-z']+)?)\s+(up|down|deeper|shallower)$/i.exec(body)) || (m = /^(.+?)\s+(up|down|deeper|shallower)(?:\s+(?:by\s+)?(.+))?$/i.exec(body))) {
            var refT, dir, amt;
            if (/^(?:up|down|deeper|shallower)$/i.test(m[2])) { refT = m[1]; dir = m[2]; amt = m[3]; } else { refT = m[1]; amt = m[2]; dir = m[3]; }
            var R = _refs(refT, env); if (R.err) return R;
            var sign = /^(?:up|shallower)$/i.test(dir) ? -1 : 1;
            var pl = amt ? /^(\d{1,3})(?:\s*(?:rows?|places?|positions?))?$/i.exec(_norm(amt)) : null;
            if (!amt || pl) {
                var n = pl ? +pl[1] : 1, bare = !!pl && pl[0] === pl[1];
                if (bare && !/^(?:deeper|shallower)$/i.test(dir) && !/^rows?\s/i.test(_clean(refT)) && n >= 1) {      // a name may mean either; "row 6 up 5" is rows, and is asked by plan()
                    var u = _metric(env) ? 'm' : 'ft', w0 = _clip(_norm(refT)).slice(0, 60);
                    return _err('BAD_UNIT', 'Is that ' + n + ' ' + u + ' or ' + _plural(n, 'row', 'rows') + '? Write: move ' + w0 + ' ' + dir.toLowerCase() + ' ' + n + ' ' + u + ', or: move ' + w0 + ' ' + dir.toLowerCase() + ' ' + _plural(n, 'row', 'rows') + '.');
                }
                if (n < 1) return _err('OUT_OF_RANGE', 'Move by 1 place or more.');
                if (/^(?:deeper|shallower)$/i.test(dir) && amt) return _err('BAD_UNIT', 'Give the distance with a unit, for example: move the packer 10 m deeper.');
                r = { refs: R.refs, places: sign * n }; if (bare && n > 1) r.bare = true;
                return _cmd('moveRef', r);
            }
            d = _length(amt, env, 'distance'); if (d.err) return d;
            return _cmd('moveRef', { refs: R.refs, by_ft: sign * d.v, assumed: d.assumed });
        }
        if ((m = /^(.+?)\s+(?:([-+\u2212]?(?:\d|[.,]\d)[\d.,]*(?:\s*[a-z']+)?)\s+)?(above|below)\s+(.+)$/i.exec(body)) && !/\sto\s/i.test(body)) {
            var R2 = _refs(m[1], env); if (R2.err) return R2;
            var dist = 0, as2 = null;
            if (m[2]) { var dd = _length(m[2], env, 'distance'); if (dd.err) return dd; dist = dd.v; as2 = dd.assumed; }
            var to = _refParse(m[4], env); if (to.err) return to;
            return _cmd('moveRef', { refs: R2.refs, where: m[3].toLowerCase(), dist_ft: dist, ref: to, assumed: as2 });
        }
        if ((m = /^(.+?)\s+to\s+(.+)$/i.exec(body))) {
            var R3 = _refs(m[1], env); if (R3.err) return R3;
            d = _depths(m[2], env); if (d.err) return d;
            if (d.mds.length !== 1) return _err('BAD_NUMBER', 'A row moves to one depth.');
            return _cmd('moveRef', { refs: R3.refs, md: d.mds[0], assumed: d.assumed });
        }
        return _err('UNKNOWN_VERB', 'Say where to move it: move the packer to 2450 m, move row 3 up, move the packer 10 m down.');
    }
    function _kReplace(s, lc, env) {
        var m = /^(?:replace|swap|change|exchange)\s+(.+?)\s+(?:with|for|by)\s+(.+)$/i.exec(s);
        if (!m) return null;
        var R = _refs(m[1], env); if (R.err) return R;
        if (R.refs.length !== 1) return _err('NO_TARGET', 'Replace one row at a time.');
        var O = _opts(m[2], env); if (O.err) return O;
        var it = _item(O.head, env, {}); if (it.err) return it;
        var a = _placeArgs(it, [], null, null, O.opts);
        delete a.mds; a.ref = R.refs[0];
        return _cmd('replace', a);
    }
    // "change the perforation to 3215-3245 m", "move perforation 2 to 3215 to 3245 m"
    function _kIval(s, lc, env) {
        var m = /^(?:change|set|move|make)\s+(.+?)\s+(?:to|from)\s+(\d[\d.,]*\s*[a-z']*)\s*(?:-|\sto\s)\s*(\d[\d.,]*\s*[a-z']*)$/i.exec(s);
        if (!m) return null;
        var R = _refParse(m[1], env); if (R.err || ['perf', 'plug', 'form'].indexOf(R.t) === -1) return null;
        var d = _depths(m[2] + ' and ' + m[3], env); if (d.err) return d;
        return _cmd('setIval', { ref: R, top_ft: d.mds[0], bot_ft: d.mds[1], assumed: d.assumed });
    }
    function _kDup(s, lc, env) {
        var m = /^(?:duplicate|copy)\s+(.+)$/i.exec(s);
        if (!m) return null;
        var R = _refs(m[1], env); if (R.err) return R;
        return _cmd('dup', { refs: R.refs });
    }
    function _kSelect(s, lc, env) {
        var m;
        if ((m = /^(?:show |go to |select )?row\s+(\d{1,4})$/i.exec(s))) { if (+m[1] < 1) return _err('OUT_OF_RANGE', 'Rows are numbered from 1.'); return _cmd('select', { refs: [{ t: 'rows', ns: [+m[1]], str: null }] }); }
        if (!(m = /^(?:select|pick|highlight)\s+(.+)$/i.exec(s))) return null;
        var R = _refs(m[1], env); if (R.err) return R;
        return _cmd('select', { refs: R.refs });
    }
    function _kGroup(s, lc, env) {
        var m;
        if ((m = /^ungroup\s+(.+)$/i.exec(s))) return _cmd('ungroup', { tag: _unq(m[1]).slice(0, 40) });
        if (!(m = /^group\s+(.+?)(?:\s+as\s+(.+))?$/i.exec(s))) return null;
        var R = _refs(m[1], env); if (R.err) return R;
        return _cmd('group', { refs: R.refs, tag: m[2] ? _unq(m[2]).slice(0, 40) : '' });
    }
    function _kState(s, lc, env) {
        var m = /^(open|close|shut)\s+(.+)$/i.exec(s);
        if (!m || /^open\s+hole\b/i.test(s)) return null;
        var R = _refs(m[2], env); if (R.err) return R;
        return _cmd('set', { refs: R.refs, f: 'state', v: STATES[m[1].toLowerCase()] });
    }
    function _kOpenHole(s, lc, env) {
        var m = /^open ?hole(?:\s+(?!(?:down\s+)?to\s)(.*?))?(?:\s+(?:down\s+)?to\s+(.+))?$/i.exec(s), z = null, d = null;
        if (!m && (m = /^(\S.*?)\s+(?:open\s+)?hole\s+(?:down\s+)?to\s+(.+)$/i.exec(s))) { var z0 = _splitSize(m[1].split(' ')); if (z0.size === null && !/^[\d.,]+$/.test(m[1]) || z0.size !== null && z0.rest.length) return null; }
        if (!m || /\sat\s|@/.test(' ' + s + ' ')) return null;
        if (m[1]) { z = _size(m[1].replace(/\s+hole$/i, ''), env, 'hole'); if (z.err) return z; }
        if (m[2]) { d = _depth1(m[2], env); if (d.err) return d; }
        if (!z && !d) return _err('NO_DEPTH', 'Say the hole size and the total depth, for example: open hole 8-1/2" to 3300 m.');
        return _cmd('openHole', { dia_in: z ? z.in : null, z: z && z.how !== 'mark' && z.how !== 'frac' && z.how !== 'dec' && z.how !== 'mm' ? { how: z.how, typed: z.typed, unit: z.unit } : null, md: d ? d.md : null, assumed: d ? d.assumed : null });
    }
    function _kTd(s, lc, env) {
        var m = /^(?:td|total depth)(?:\s+(?:is|at|of))?\s+(.+)$/i.exec(s);
        if (!m) return null;
        var d = _depth1(m[1], env); if (d.err) return d;
        return _cmd('td', { md: d.md, assumed: d.assumed });
    }
    function _kToc(s, lc, env) {
        var m = /^(?:cement top|top of cement|toc|cement(?:ed)?(?:\s+(?:back|up))?(?=\s+to\s))(?:\s+(?:is|at|to))?\s+(.+?)(?:\s+(?:on|of|behind|for)\s+(.+))?$/i.exec(s);
        if (!m) return null;
        var surf = SURF_WORD.test(m[1]), d = surf ? { md: 0, assumed: null } : _depth1(m[1], env); if (d.err) return d;
        var sr = m[2] ? _strRef(m[2], env) : null; if (sr && sr.err) return sr;
        var ta = { md: d.md, assumed: d.assumed, str: sr }; if (surf) ta.surf = true;
        return _cmd('toc', ta);
    }
    // strings: "tubing|string [SPEC] [from D] [to D]", "long|short|work string …", "new [KIND] string …"
    function _stringTail(rest, env, role) {      // [SPEC] [from D] [to D] [in SIZE hole] → {spec, top, md, hole, assumed} | {err} | null (not a string phrase)
        var t = rest.trim(), m, top = null, md = null, hole = null, as = null;
        if (role === 'casing' && ((m = /^(.*?)\s*(?:in|in an?|in the)\s+(.+?)\s+hole$/i.exec(t)) || (m = /^(.*(?:^|\s))in\s+(?:an?\s+|the\s+)?(.+?)\s+hole\s+(.+)$/i.exec(t)))) {
            hole = _size(m[2], env, 'hole'); if (hole.err) return hole;
            t = (m[1].trim() + ' ' + (m[3] || '')).trim();
        }
        // "set at 2100 m" is "to 2100 m"; "1950-3300 m" and "at 1950 to 3300 m" are "from 1950 to 3300 m"
        t = t.replace(/(^|\s)(?:down\s+)?(?:set|landed)\s+at\s+/i, '$1to ');
        if (role === 'casing') t = t.replace(/(^|\s)(?:at\s+|@\s*)(?=[-+\u2212.\d])/i, /\sto\s/i.test(t) ? '$1from ' : '$1to ');
        if ((m = /^(.*?)(^|\s)(?:from\s+|to\s+)?(\d[\d.,]*\s*(?:m|ft|feet|metres?|meters?|')?)\s*-\s*(\d[\d.,]*\s*(?:m|ft|feet|metres?|meters?|')?)$/i.exec(t))) t = m[1] + ' from ' + m[3] + ' to ' + m[4];
        t = t.trim();
        // the two depths are read together: a depth without a unit takes the unit of the other one (as in _depths)
        if ((m = /^(.*?)\s*\bfrom\s+(.+?)\s+(?:down\s+)?to\s+(.+)$/i.exec(t))) {
            var two = _depths(m[2] + ' and ' + m[3], env); if (two.err) return two;
            if (two.mds.length !== 2) return _err('BAD_NUMBER', 'Give one top and one bottom.');
            top = two.mds[0]; md = two.mds[1]; as = two.assumed; t = m[1].trim();
        }
        if ((m = /^(.*?)\s*\b(?:down\s+)?to\s+(.+)$/i.exec(t))) { var d = _depth1(m[2], env); if (d.err) return d; md = d.md; as = d.assumed; t = m[1].trim(); }
        if ((m = /^(.*?)\s*\bfrom\s+(.+)$/i.exec(t))) { var f = _depth1(m[2], env); if (f.err) return f; top = f.md; as = as || f.assumed; t = m[1].trim(); }
        if (/\b(?:at|above|below)\b|@/i.test(t)) return null;
        var sp = _spec(t ? t.split(' ') : [], env, { hint: 'Write the size with a slash, an inch mark or a unit, and the weight with its unit (' + _wtEx(env) + ').' });
        if (sp.err) return (md !== null || top !== null) ? sp : null;      // without "to" or "from" the line may be something else ("tubing 3000 m")
        if (sp.rest.filter(function (w) { return !_own(FILLER, w.toLowerCase()); }).length) return null;
        return { spec: sp, top: top, md: md, hole: hole, assumed: as };
    }
    function _specArgs(sp) { return { size_in: sp.size_in, wt_ppf: sp.wt_ppf, grade: sp.grade, notes: sp.notes.slice() }; }
    // the short words of a string line written out: csg, tbg
    function _words(h) { return h.replace(/(^|\s)csg(?=\s|$)/gi, '$1casing').replace(/(^|\s)tbg(?=\s|$)/gi, '$1tubing'); }
    function _preSpec(pre, sp) {      // the size, weight and grade typed in front of the word join those after it → null | {err}
        var dup = null;
        ['size_in', 'wt_ppf', 'grade'].forEach(function (k) { if (pre[k] !== null && pre[k] !== undefined) { if (sp[k] !== null && sp[k] !== undefined) dup = k; sp[k] = pre[k]; } });
        if (dup) return _err('BAD_NUMBER', 'The ' + (dup === 'size_in' ? 'size' : dup === 'wt_ppf' ? 'weight' : 'grade') + ' was given twice.');
        sp.notes = pre.notes.concat(sp.notes); sp.wtKg = pre.wtKg || sp.wtKg; _snapWt(sp);
        return null;
    }
    // ── a string inside the tubing (plan section 19.11) ───────────────────────────────────────────────────────────
    //   [run|hang|add] [new] NAME [SPEC] [inside STRING] [from DEPTH | from the wellhead] [to DEPTH] [inside STRING] [, FIELD VALUE ...]
    //   SPEC NAME ...     run SPEC inside STRING ...     template velocity ...      DEPTH = a depth, or [DISTANCE] above|below REF, or (the end) REF
    // Read before every other form: its refusals are final (r.final), so no other form makes something else of the line. Only while the string
    // inside the tubing is switched on (WTS_schem.FEATURES), or the well holds one already.
    function _innerFlag() { var S = G.WTS_schem; return !!(S && S.FEATURES && S.FEATURES.velocityTemplate === true); }
    function _modelStrings(env) { var M = env && env.model; return _isObj(M) && Array.isArray(M.strings) ? M.strings.filter(_isObj) : []; }
    function _innerOn(env) { return _innerFlag() || _modelStrings(env).some(function (s) { return !!s.in; }); }
    function _innerSpan(env) { return _metric(env) ? ' from 100 m to 2100 m' : ' from 330 ft to 7000 ft'; }
    function _innerEx(env, what, size) { if (_inInj) return _injEx(env); return (what || 'velocity string') + ' ' + (size || '1.9"') + _innerSpan(env); }
    function _rx(t) { return String(t).replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&').replace(/\s+/g, '\\s+'); }
    function _innerNames(env) {      // the names of the strings that hang inside another one, longest first
        return _modelStrings(env).filter(function (s) { var n = String(s.name || '').trim(); return s.in && n.length > 1 && !/^(?:tubing|string|casing|liner)$/i.test(n) && !/[",;]/.test(n); }).map(function (s) { return s.name.trim(); })
            .sort(function (a, b) { return b.length - a.length; }).map(function (n) { return _rx(n) + (/\d$/.test(n) ? '(?!\\s*(?:in|inch|inches|mm|cm|"|\\/|-\\d))' : ''); });      // "velocity string 2 in" is a size, not the string called "Velocity string 2"
    }
    var U_LEN = "(?:metres?|meters?|mtrs?|feet|foot|ft|m|')", NUM_TXT = '(?:\\d{1,3}(?: \\d{3}(?![\\d/]))+(?:[.,]\\d+)?|\\d[\\d.,]*)', NUM_ONE = '\\d[\\d.,]*';      // NUM_ONE: no group space, for a depth that stands behind a size
    var U_SMALL = '(?:mm|cm|inch(?:es)?|in|")';
    // a size with its unit exactly as typed: millimetres are not rounded to a 64th of an inch, because coiled tubing is not in the pipe table
    function _exactSize(text) {
        var F = _F(), m = /^(\d[\d.,]*)\s*(mm|cm)$/i.exec(_norm(text)), n = m ? F.num(m[1]) : null, v, od;
        if (_fin(n)) { v = (m[2].toLowerCase() === 'cm' ? n * 10 : n) / 25.4; od = _near(_listed().od, v); return od !== null ? od : v; }
        var p = F.parseSize(_norm(text));
        m = /^(\d[\d.,]*)\s*(?:in|inch|inches|")$/i.exec(_norm(text)); n = m ? F.num(m[1]) : null;
        return p ? (_fin(n) && _near(_listed().od, n) === null ? n : p.in) : null;
    }
    var HANG_WORDS = [[/^(?:open|unsealed|not sealed|no seal|without (?:a )?seal|(?:on |in )?(?:the |a )?slips?|(?:with |by |on )?(?:a |the )?hang-?\s?off tool)$/, 'open'],
        [/^(?:sealed|sealing|with (?:a )?seal|(?:with |by |in |on )?(?:a |the )?hang-?\s?off pack(?:er|-?off))$/, 'sealed'], [/^(?:none|nothing|free|by nothing|nothing entered)$/, 'none'],
        [/^(?:(?:at |from |off )?(?:the )?(?:well ?head|surface|tubing hanger))$/, 'wellhead']];
    function _hangOf(t) { t = _norm(t).toLowerCase(); for (var i = 0; i < HANG_WORDS.length; i++) if (HANG_WORDS[i][0].test(t)) return HANG_WORDS[i][1]; return null; }
    var INNER_PIPES = [[/^(?:coil(?:ed)? ?tubing|coil|ct)$/, 'ct'], [/^(?:tubing|jointed(?: tubing| pipe)?)$/, 'tubing'], [/^drill ?pipe$/, 'dp']], INNER_KINDS = [[/^(?:permanent|tubing)$/, 'tubing'], [/^(?:work|work string|job|a job|temporary)$/, 'work']];
    function _pickRe(list, t) { t = _norm(t).toLowerCase(); for (var i = 0; i < list.length; i++) if (list[i][0].test(t)) return list[i][1]; return null; }
    function _parts(s) {      // the parts of a line between commas that are followed by a space, never inside a quoted text
        var out = [], cur = '', q = false;
        for (var i = 0; i < s.length; i++) {
            var c = s.charAt(i);
            if (c === '"') { if (q && s.charAt(i + 1) === '"') { cur += '""'; i++; continue; } if (q) q = false; else if (_opens(s, i)) q = true; }
            if (!q && c === ',' && (/\s/.test(s.charAt(i + 1)) || i === s.length - 1)) { out.push(cur.trim()); cur = ''; continue; }
            cur += c;
        }
        out.push(cur.trim());
        return out.filter(Boolean);
    }
    var IN_HOST = '(?:inside|within|into|in|through)\\s+(?:of\\s+)?(?:the\\s+)?', HOST_TXT = '((?:[^\\s,]+\\s+){0,3}?(?:tubing|tbg|string\\s+\\d{1,2}|string))(?=\\s|$)';
    // "1.9 in 2.9 lb/ft inside the tubing": inside before in, and in only before the plain name of a string ("in the tubing", "in 3-1/2 tubing")
    var ON_SAY = '(?:on|in)\\s+(?:the\\s+)?', IN_SAY = '(?:inside|within)\\s+(?:of\\s+)?(?:the\\s+)?', IN_TXT = '((?:\\d[\\d.,\\/-]*"?\\s+)?(?:(?:production|long|short|work|main)\\s+)?(?:tubing|tbg|string\\s+\\d{1,2}|string))(?=\\s|$)';
    // "inside STRING" anywhere in a text → {rest, host: the words} | null
    function _hostClause(t, env) {
        var names = _modelStrings(env).map(function (s) { return String(s.name || '').trim(); }).filter(function (n) { return n.length > 1; }).sort(function (a, b) { return b.length - a.length; }).map(_rx), m;
        if ((names.length && (m = new RegExp('(^|\\s)' + IN_HOST + '(' + names.join('|') + ')(?=\\s|$)', 'i').exec(t))) || (m = new RegExp('(^|\\s)' + IN_SAY + HOST_TXT, 'i').exec(t)) ||
            (m = new RegExp('(^|\\s)(?:inside|within)\\s+(?:the\\s+)?(\\S.*?)(?=\\s+(?:from|to|at|down|hung|hang|until)\\s|$)', 'i').exec(t)) || (m = new RegExp('(^|\\s)' + IN_HOST + IN_TXT, 'i').exec(t)) || (m = new RegExp('(^|\\s)' + ON_SAY + IN_TXT, 'i').exec(t)) || (m = new RegExp('(^|\\s)' + IN_HOST + '((?:[^\\s,]+\\s+){0,3}?(?:casing|csg|liner))(?=\\s|$)', 'i').exec(t)))
            if (!/^\s*(?:inside|within)\s/i.test(m[0]) && _innerWord(m[2]) === 'coiled') return null; else return { rest: (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(), host: m[2], from: t.slice(0, m.index).trim() };
        return null;
    }
    function _innerErr(code, text, c) { var r = _err(code, text, c); r.final = true; return r; }
    // the words of the depths, longest first: 1 the top, 2 the end, 3 "at" (either: what the other words say)
    var DEPTH_KEYS = [["(?:hung|hangs?|hanging|suspended|held)(?:\\s+off)?\\s+(?:at|from)", 1], ['hang-?\\s?off(?:\\s+depth)?(?:\\s+(?:at|is))?(?=\\s+\\d)', 1], ['start(?:s|ing)?(?:\\s+(?:at|from))?', 1], ['top(?:\\s+(?:at|to|is|depth))?(?=\\s+\\d)', 1], ['from', 1],
        ['(?:end(?:s|ing)?|bottom|tail|shoe)(?:\\s+(?:at|to|is|depth))?(?=\\s+\\d)', 2], ['down\\s+to', 2], ['(?:extend(?:s|ed|ing)?|run(?:ning)?|reach(?:es|ing)?)\\s+to', 2], ['(?:to|until|till)', 2], ['(?:land(?:ed|ing|s)?|set)\\s+at', 3], ['(?:at|@)', 3]];
    var DEPTH_RE = new RegExp('(^|\\s)(' + DEPTH_KEYS.map(function (k) { return k[0]; }).join('|') + ')(?=\\s|\\d|$)', 'gi'), DEPTH_RE0 = new RegExp('^(?:' + DEPTH_KEYS.map(function (k) { return k[0]; }).join('|') + ')(?=\\s|\\d|$)', 'i'), DEPTH_ANY = DEPTH_KEYS.map(function (k) { return [new RegExp('^' + k[0].replace('(?=\\s+\\d)', '') + '$', 'i'), k[1]]; });
    // a depth text → {num, unit, rest} | {well, rest} | {ref, where, dist, rest} | {err}
    function _innerDepth(t, env, cls) {
        t = _norm(t).replace(/^(?:about|approx\.?|approximately|around)\s+(?=\d)/i, '');
        var m = /^(?:the\s+)?(?:well ?head|surface|tubing hanger|(?:xmas |christmas )?tree|top of (?:the\s+)?(?:well|tubing|string)|top)(?=\s|$)(.*)$/i.exec(t), r, d;
        if (m) return cls === 2 ? _innerErr('NO_DEPTH', 'The end of the string has to be a depth, for example: to ' + (_metric(env) ? '2100 m' : '7000 ft') + '.') : { well: true, rest: m[1].trim() };
        m = new RegExp('^((?:' + NUM_TXT + '\\s*' + U_LEN + "?(?=\\s|$))?)\\s*(?:(?:right|just|directly|immediately|straight)\\s+)?(above|below|under)\\s+(.+)$", 'i').exec(t);
        if (m) {
            r = _refParse(m[3], env); if (r.err) { r.final = true; return r; }
            d = m[1].trim() ? _length(m[1].trim(), env, 'distance') : { v: 0, assumed: null }; if (d.err) { d.final = true; return d; }
            return { ref: r, where: /above/i.test(m[2]) ? 'above' : 'below', dist: d.v, assumed: d.assumed, rest: '' };
        }
        m = new RegExp('^([-+\\u2212]?' + NUM_TXT + '(?:\\s*' + U_LEN + '(?=\\s|$))?(?:\\s+(?:md|tvd)(?=\\s|$))?)(.*)$', 'i').exec(t);
        if (m) return { num: m[1].trim(), rest: m[2].trim() };
        if (!t) return _innerErr('NO_DEPTH', 'Say the depth, for example: ' + _innerEx(env) + '.');
        r = _refParse(t.replace(/^(?:the\s+)?(?=(?:end|bottom)\s+of\s)/i, ''), env);
        if (r.err || (r.t === 'name' && /\d/.test(t) && !/^[a-z]+-?\d+$/i.test(t))) return _innerErr('BAD_NUMBER', _q(t) + ' is not a depth I can read. Write for example: ' + _innerEx(env) + '.');
        return { ref: r, where: null, dist: 0, assumed: null, rest: '' };
    }
    // two strings, or a string and an item, in one line that names a string inside another one ("velocity string, tubing to 8000 ft", "… with a nipple at 6000 ft"):
    // nothing is guessed and nothing is dropped, the line is given back in two parts. After inside, in, into, within, through and on "the tubing" is the string around
    // it; coiled tubing after a velocity string is its pipe, unless it has depths of its own. Lines that take a list of names (delete, select …) are not asked.
    // A set line is: "set velocity string and tubing bottom to 7200 ft" gives each string what the line says of both; "set tubing, velocity string bottom to …" is read as a list
    var TWO_SKIP = /^(?:delete|remove|erase|pull|retrieve|recover|pooh|trip|take|select|pick|highlight|group|ungroup|duplicate|copy|change|make|rename|name|move|raise|lower|replace|swap|exchange|note|title|open|close|extend|lengthen|shorten)\b/i;
    function _twoThings(s, env) {
        if (!_innerOn(env) || TWO_SKIP.test(s)) return null;
        var set = /^set\s+/i.exec(s); if (set) s = s.slice(set[0].length);
        var masked = s.replace(/"(?:[^"]|"")*"/g, function (x) { return x.replace(/[^\s]/g, '_'); }), names = _innerNames(env), inn = '(?:' + (names.length ? names.join('|') + '|' : '') + INNER_WORDS + ')';
        var outs = _modelStrings(env).filter(function (x) { return !x.in && x.role === 'tubing'; }).map(function (x) { return String(x.name || '').trim(); }).filter(function (n) { return n.length > 1 && !/[",;]/.test(n); }).sort(function (a, b) { return b.length - a.length; }).map(_rx);
        var LEAD = '^(?:(?:run|hang|add|install|insert|put)\\s+)?(?:(?:the|a|an|my|our|new|another)\\s+)*(?:\\d[\\d.,\\/-]*\\s*(?:mm|cm|inch(?:es)?|in|"|#|lbs?\\/ft|ppf|kg\\/m)?\\s+)*', isInn = new RegExp(LEAD + inn + '(?=\\s|,|$)', 'i'), isOut = new RegExp(LEAD + '(?:' + (outs.length ? outs.join('|') + '|' : '') + '(?:(?:production|long|short|work|main)\\s+)?(?:tubing|tbg|string)(?:\\s+string|\\s+\\d{1,2}(?=\\s|$))?|(?:\\S+\\s+){0,2}(?:casing|csg|liner))(?=\\s|,|$)', 'i');
        var re = /(?:,\s+(?:and\s+|with\s+|plus\s+)?|\s(?:and|with|plus|&|\+)\s+)/gi, m, a, b, two, what, d, HAS = /\s(?:to|from|at|until|above|below|@)\s|\d\s*(?:m|ft|feet|foot|metres?|meters?|')(?=\s|,|$)/i;
        function plain(t) { return t.replace(/</g, '\u2039').replace(/>/g, '\u203a').replace(/^(?:the|a|an)\s+/i, '').trim(); }
        while ((m = re.exec(masked))) {
            a = s.slice(0, m.index).trim(); b = s.slice(m.index + m[0].length).trim(); re.lastIndex = m.index + m[0].length - 1;
            var bm = masked.slice(m.index + m[0].length), ai = isInn.test(masked.slice(0, m.index)), ao = !ai && isOut.test(masked.slice(0, m.index)), bi = isInn.test(bm), bo = !bi && isOut.test(bm);
            if (set && !/,/.test(m[0]) && /(?:^|\s)(?:name|note)\s[^,]*$/i.test(masked.slice(0, m.index))) continue;      // "set velocity string name to Siphon and tubing": the words of a text
            var at = (ai ? isInn : isOut).exec(masked.slice(0, m.index)), bt = (bi ? isInn : isOut).exec(bm), aTail = at ? a.slice(at[0].length).trim() : '', bTail = bt ? b.slice(bt[0].length).trim() : '';
            if (set && ao && bi && !aTail && _fieldAt(bTail)) return null;      // a list of strings and one field: read as it is
            two = (ai && (bo || (bi && (HAS.test(' ' + bm) || !/^(?:(?:\S+\s+)*?)?(?:coil|ct\b)/i.test(bm))))) || (ao && bi); what = 'string';
            if (!two && ai && /^(?:(?:a|an|the)\s+)?[a-z]/i.test(bm) && !DEPTH_RE0.test(bm)) {      // an item of the catalogue by its whole name
                var head = bm.replace(/^(?:a|an|the)\s+/i, '').replace(/\s(?:at|to|from|above|below|@)\s.*$|\s[-+\u2212]?\d.*$|,.*$/i, '').trim(), it = head && _hangOf(head) === null && _pickRe(INNER_KINDS, head) === null && !/hang|slip|seal|^(?:bare|pipe|grade|name|size)\b/i.test(head) ? _item(head, env, {}) : { err: 1 }, e = it.err ? null : _L().entry(it.key);
                if (e && it.how === 'exact' && !it.literal && !e.pipe && !/^hanger/.test(e.sym)) { two = true; what = 'item'; }
            }
            if (!two && bi && HAS.test(' ' + bm)) { var ra = _one0(a, env); if (ra && ra.cmd && ra.cmd.op === 'place') { two = true; what = 'item'; } }      // the item stands first
            if (!two) continue;
            a = plain(a); b = plain(b.replace(/[.,\s]+$/, ''));
            // one depth for both, as it was typed: "velocity string and tubing to 8000 ft"
            if (set && what === 'string' && !aTail && bTail) a += ' ' + bTail.replace(/[.,\s]+$/, ''); else if (set && what === 'string' && aTail && !bTail) b += ' ' + aTail;
            else if (what === 'string') { d = /\s((?:down\s+)?to\s+\S.*)$/i; if (!HAS.test(' ' + a) && d.test(b)) a += ' ' + d.exec(b)[1]; else if (!HAS.test(' ' + b) && d.test(a)) b += ' ' + d.exec(a)[1]; }
            if (set) { a = 'set ' + a; if (what === 'string') b = 'set ' + b; }
            var reads = [a, b].every(function (t) { var r0 = _one0(t, env); if (set && !(r0 && r0.cmd)) r0 = _another(t, env); return !!(r0 && r0.cmd); }); _tvdSeen = [];      // only lines that read are offered
            return _innerErr('UNKNOWN_VERB', (what === 'string' ? 'One string' : 'One item') + ' per line, or a semicolon between them' + (reads ? ': ' + a + '; ' + b : ', each with its own depths') + '.');
        }
        return null;
    }
    // everyday ways to change a string inside another one, said in the form of the grammar; only for a string that is there → the line to read | {err} | null
    function _sayInner(s, env) {
        var names = _innerNames(env), ss = _modelStrings(env), free = ss.filter(function (x) { return _left(x) && x.role === 'tubing' && /^[^",;]{2,}$/.test(x.name) && !/^(?:tubing|string)$/i.test(x.name); }), hs = ss.filter(function (x) { return !!x.in; }).concat(free), cur = hs.filter(function (x) { return x.id === env.sid; })[0], m, N, LEN = '(\\d[\\d.,]*\\s*' + U_LEN + '?)';
        if (!hs.length || /"/.test(s)) return null;
        if (cur && (m = /^hang\s+(?:it|this|the string)(?:\s+off)?\s+(?:at|from)\s+(.+)$/i.exec(s))) return 'set top of string ' + (ss.indexOf(cur) + 1) + ' to ' + m[1];
        names = names.concat(free.map(function (x) { return _rx(String(x.name).trim()); }));      // a string whose tubing was removed is changed in the same words
        N = '(?:the\\s+)?(' + (names.length ? names.join('|') + '|' : '') + INNER_WORDS + ')';
        function rx(t) { m = new RegExp('^' + t.replace('%N', N) + '$', 'i').exec(s); return m && _innerMeant({ strings: ss }, m[1].toLowerCase().replace(/\s+string$/, ''), null, env.sid).length + _innerMeant({ strings: ss }, m[1].toLowerCase(), null, env.sid).length + free.filter(function (x) { return x.name.toLowerCase() === m[1].toLowerCase(); }).length > 0 ? m : null; }
        if (rx('(?:change|make)\\s+%N\\s+(?:to\\s+(?:be\\s+)?)?(\\d.*)')) return m[1] + (new RegExp('^' + LEN.replace('?)', ')') + '(?:\\s+(?:md|tvd))?$', 'i').test(m[2]) ? ' to ' : ' ') + m[2];
        if (rx('(?:set|change|move|put|make)\\s+(?:the\\s+)?end\\s+of\\s+%N\\s+(?:to|at)\\s+(.+)')) return 'set bottom of ' + m[1] + ' to ' + m[2];
        if ((m = new RegExp('^(?:move|raise|lower|pull|put)\\s+' + N + '\\s+(top|end|bottom)\\s+(.+)$', 'i').exec(s))) return 'move the ' + (/^top$/i.test(m[2]) ? 'top' : 'bottom') + ' of ' + m[1] + ' ' + m[3];
        if (rx('(?:extend|lengthen|deepen)\\s+%N\\s+(?:by\\s+)?' + LEN)) return 'move the bottom of ' + m[1] + ' down ' + m[2];
        if (rx('shorten\\s+%N\\s+(?:by\\s+)?' + LEN)) return 'move the bottom of ' + m[1] + ' up ' + m[2];
        if (rx('(?:pull|remove|retrieve|take|recover)\\s+%N\\s+(?:out\\s+(?:of|from)|from|out)(?:\\s+(?:the\\s+)?(?:.*(?:tubing|tbg|string|string \\d+)|well|hole))?')) return 'pull ' + m[1];
        if (rx('(?:replace|swap|exchange)\\s+%N\\s+(?:with|for|by)\\s+(.+)')) return _innerErr('BAD_KIND', 'Replace is for one tool. To run another string, take this one out first: pull the ' + m[1].toLowerCase() + '. To change only its pipe write its name and the new size, for example: ' + m[1].toLowerCase() + (_metric(env) ? ' 50 mm.' : ' 2 in.'));
        return null;
    }
    // one letter off in both words, or in one, of the name of a string inside another one that is there ("delete the velocty strnig"): → {line, typed, meant} | null.
    // The new name in a rename line is never touched
    function _nearName(s, env) {
        var ss = _modelStrings(env), hs = ss.filter(function (x) { return !!x.in; }), ws, i, k, stop, all = {}, out = null;
        if (!hs.length || /"/.test(s)) return null;
        ['velocity string', 'siphon string', 'coiled tubing', 'inner string'].concat(hs.map(function (x) { return String(x.name || '').toLowerCase(); })).forEach(function (n) { if (/^[a-z]+(?: [a-z]+)*$/.test(n) && n.length >= 5 && !/^(?:tubing|string)$/.test(n) && _innerMeant({ strings: ss }, n, null, env.sid).length) all[n] = 1; });
        ws = s.split(' '); stop = /^(?:re)?name\s/i.test(s) ? ws.map(function (w) { return /^(?:to|as)$/i.test(w); }).lastIndexOf(true) : ws.length; if (stop < 0) stop = ws.length;
        var low = ws.map(function (w) { return w.toLowerCase().replace(/[,.]$/, ''); });
        for (k = 0; k < low.length; k++) if (Object.keys(all).some(function (n) { var p = n.split(' '); return low.slice(k, k + p.length).join(' ') === n; })) return null;      // a name is spelled right
        Object.keys(all).forEach(function (n) {
            var p = n.split(' ');
            for (i = 0; i + p.length <= stop && !out; i++) {
                var hit = p.every(function (w, j) { return low[i + j] === w || (w.length >= 5 && low[i + j].length >= 5 && _near1(low[i + j], w)); });
                if (hit) out = { line: ws.slice(0, i).concat([n], ws.slice(i + p.length)).join(' '), typed: ws.slice(i, i + p.length).join(' '), meant: n };
            }
        });
        return out;
    }
    function _kInner(s, lc, env) {
        if (!_innerOn(env)) return null;
        var m, F = _F(), tpl = false, a = { what: '', host: null, size_in: null, wt_ppf: null, grade: null, top_ft: null, md: null, opts: null, assumed: null }, opts = [], notes = [];
        if ((m = /^(?:string\s+)?template\s+(?:velocity|siphon)(?:\s+string)?(?=[\s,]|$)\s*(.*)$/i.exec(s))) { tpl = true; s = ('velocity string ' + m[1]).trim(); }
        if ((m = new RegExp('^' + IN_HOST + HOST_TXT + '\\s*,?\\s+((?:run|hang|add|install|put|insert)\\s.+)$', 'i').exec(s))) s = m[2] + ' inside ' + m[1];      // "inside the tubing run a velocity string ..."
        var parts = _parts(s), head = parts.length ? _words(parts[0]) : '';
        m = /^(?:(run|hang(?:\s+off)?|add|set|install|insert|place|put|start|draw|rih(?:\s+with)?|run\s+in(?:\s+hole)?(?:\s+with)?)\s+)?(?:(?:a|an|the|my|our)\s+)?(?:(new|another|second|2nd|extra)\s+)?/i.exec(head);
        var verb = (m[1] || '').toLowerCase().replace(/^hang.*$/, 'hang'), isNew = !!m[2] || verb === 'add', body = head.slice(m[0].length);
        var names = _innerNames(env), nm = new RegExp('(^|\\s)(' + (names.length ? names.join('|') + '|' : '') + INNER_WORDS + ')(?=\\s|$)', 'i').exec(body), pre = null, post = null, what = null, typed = '', how = 'exact';
        if (!nm) {      // one letter off: a question
            var ws = body.split(' ');
            for (var w = 0; w < Math.min(ws.length, 4) && !nm; w++) [['velocity', 'string'], ['siphon', 'string'], ['coiled', 'tubing'], ['velocity', 'tubing']].forEach(function (k) {
                var w2 = (ws[w + 1] || '').toLowerCase();
                if (nm || ws[w].length < 5 || !_near1(ws[w].toLowerCase(), k[0]) || w2.length < 5 || !_near1(w2, k[1])) return;
                nm = { index: ws.slice(0, w).join(' ').length, 1: w ? ' ' : '', 2: k.join(' '), 0: (w ? ' ' : '') + ws[w] + ' ' + ws[w + 1] }; how = 'fuzzy'; typed = ws[w] + ' ' + ws[w + 1];
            });
        }
        if (nm) {
            pre = body.slice(0, nm.index).trim(); post = body.slice(nm.index + nm[0].length).trim(); what = nm[2]; if (!typed) typed = nm[2];
            var w0 = _innerWord(what), more;
            if (w0 === 'coiled' && (more = /^(?:as\s+)?(?:(?:a|the)\s+)?((?:velocity|siphon|syphon|inner)\s+string)(?=\s|$)/i.exec(post))) { opts.push({ f: 'pipe', v: 'ct' }); what = typed = more[1]; post = post.slice(more[0].length).trim(); w0 = _innerWord(what); }
            if (/\s(?:of|to|from|on|at|above|below|inside|in)$/i.test(' ' + pre) || /["]\S/.test(pre)) return null;
            if (pre) { var ps0 = _spec(pre.split(' '), env, {}); if (ps0.err || ps0.rest.filter(function (x) { return !_own(FILLER, x.toLowerCase()) && !/^(?:hang|run)$/i.test(x); }).length) return null; }
            // "set velocity string od to 2 in": a field of the string
            if (/^(?:set|change)$/.test(verb) && /^(?:od|id|o\.d\.|i\.d\.|size|grade|weight|wt|name|connection|conn|joint length|note)\b/i.test(post)) return null;
            what = w0 ? { velocity: 'velocity string', siphon: 'siphon string', coiled: 'coiled tubing', inner: 'inner string' }[w0] : what;
        } else {      // "run 1.9 inside the tubing from ...", "1.9 tubing inside string 4 to ..."
            var hc = _hostClause(body, env), left, nn;
            if (!hc || /(?:casing|csg|liner)$/i.test(hc.host)) return null;
            left = hc.from;
            if ((nn = /(^|\s)(work string|tubing string|tubing|pipe|string)(?=\s|$)/i.exec(left))) {
                pre = left.slice(0, nn.index).trim(); post = (left.slice(nn.index + nn[0].length) + ' ' + body.slice(left.length)).trim();
                if (/^work/i.test(nn[2])) opts.push({ f: 'kind', v: 'work' });
            } else { pre = left; post = body.slice(left.length).trim(); }
            var ps1 = _spec(pre ? pre.split(' ') : [], env, {});
            if (ps1.err || ps1.rest.filter(function (x) { return !_own(FILLER, x.toLowerCase()); }).length || (!nn && ps1.size_in === null)) return null;
            if (nn && !pre && !post) return null;
            what = 'inner string'; typed = what;
        }
        // the clauses after a comma: a field, how it hangs, its pipe, its kind, a depth or the string it goes inside
        var tail = [], i, t, fa, v;
        for (i = 1; i < parts.length; i++) {
            t = parts[i]; lc = t.toLowerCase();
            if ((m = /^(?:hang|hung|hangs|held)\s+(.+)$/i.exec(t)) && (v = _hangOf(m[1]))) { opts.push({ f: 'hang', v: v }); continue; }
            if ((v = _hangOf(t)) && v !== 'none' && v !== 'wellhead') { opts.push({ f: 'hang', v: v }); continue; }
            if (/^hang\s+(?!at\b|from\b|off\b)/i.test(t)) return _innerErr('BAD_NUMBER', _q(t) + ': a string hangs sealed (in a hang-off packer), open (in a hang-off tool), or none (nothing entered).');
            if ((m = /^pipe\s+(.+)$/i.exec(t))) { v = _pickRe(INNER_PIPES, m[1]); if (!v) return _innerErr('BAD_NUMBER', _q(m[1]) + ' is not a pipe for this string: coiled tubing, tubing or drill pipe.'); opts.push({ f: 'pipe', v: v }); continue; }
            if ((m = /^kind\s+(.+)$/i.exec(t))) { v = _pickRe(INNER_KINDS, m[1]); if (!v) return _innerErr('BAD_NUMBER', _q(m[1]) + ' is not a kind: permanent or work.'); opts.push({ f: 'kind', v: v }); continue; }
            if ((v = _pickRe(INNER_KINDS, t)) && lc !== 'tubing') { opts.push({ f: 'kind', v: v }); continue; }
            if (/^bare(?: pipe)?$/i.test(t)) { opts.push({ f: 'bare', v: true }); continue; }
            if (new RegExp('^(?:(?:od|id|o\\.d\\.|i\\.d\\.)\\s|(?:' + DEPTH_KEYS.map(function (k) { return k[0]; }).join('|') + ')(?:\\s|\\d)|(?:inside|within)\\s)', 'i').test(t) && !/^top end|^bottom end/i.test(t)) { tail.push(t); continue; }
            if ((fa = _fieldAt(t))) {
                if (['name', 'grade', 'conn', 'wt', 'size', 'jt', 'len'].indexOf(fa.f) === -1) return _innerErr('BAD_KIND', 'A string has no field "' + fa.word + '": say it on a row of the string instead.');
                v = _value(fa.f, fa.type, fa.rest, env); if (v.err) { v.final = true; return v; }
                v.f = fa.f === 'len' ? 'jt' : fa.f; v.word = fa.word;
                if (fa.f === 'size') { v.f = 'od'; if (_exactSize(fa.rest) !== null) v.v = _exactSize(fa.rest); }
                opts.push(v); continue;
            }
            tail.push(t);      // a weight, a grade or a size on its own: read with the words of the line
        }
        var all = [post].concat(tail).filter(Boolean).join(' ');
        // how it hangs, said in words: "in a hang-off packer at 330 ft", "with no seal"
        all = (' ' + all + ' ').replace(/\s(?:(?:hung\s+)?(?:with|in|on|by|using)\s+)?(?:a\s+|an\s+|the\s+)?(hang-?\s?off\s+(?:pack(?:er|-?off)|tool)|slips?)(?=\s)/i, function (x, y) { opts.push({ f: 'hang', v: /pack/i.test(y) ? 'sealed' : 'open' }); return ' '; })
            .replace(/\s(?:hang\s+(open|sealed|none)|(?:with\s+)?(no seal)|(unsealed|not sealed)|(?:hung\s+)?(sealed))(?=\s)/i, function (x, y, n1, n2, se) { opts.push({ f: 'hang', v: y ? y.toLowerCase() : (se ? 'sealed' : 'open') }); return ' '; }).replace(/\s+/g, ' ').trim();
        // the string it goes inside
        var hb = _hostClause(all, env);
        if (hb) {
            if (_innerWord(hb.host) && !/^(?:tubing|string)$/i.test(hb.host)) return _innerErr('BAD_KIND', 'One string can hang inside the tubing, not a string inside that one.');
            var hr = _strRef(hb.host, env); if (hr.err) { hr.final = true; return hr; }
            if (_hostClause(hb.rest, env)) return _innerErr('AMBIGUOUS', 'Name one string it goes inside.');
            a.host = hr; all = hb.rest;
        }
        // the depths
        var cuts = [], spec = '', top = null, end = null, at = null, k, D = [null, null, null, null];
        DEPTH_RE.lastIndex = 0;
        while ((m = DEPTH_RE.exec(all))) {
            var cls = 0; DEPTH_ANY.forEach(function (d) { if (!cls && d[0].test(m[2])) cls = d[1]; });
            // "to" or "at" inside "the top of X" never starts a depth; a keyword right after another one belongs to it
            cuts.push({ i: m.index, end: m.index + m[0].length, cls: cls }); DEPTH_RE.lastIndex = m.index + m[0].length;
        }
        spec = cuts.length ? all.slice(0, cuts[0].i).trim() : all; var lead = spec;
        // "coiled tubing connector at ...": an item of the catalogue, or none, never the string
        if (nm && /^c(?:oil|t)/i.test(typed) && /^[a-z][a-z-]{2,}(?=\s|$)/i.test(spec) && !/^(?:string|tubing|pipe|size|with|and|inside|bare|jointed|permanent|temporary|job|bore|outside|inner|outer|as)(?=\s|$)/i.test(spec)) return null;
        for (k = 0; k < cuts.length; k++) {
            t = all.slice(cuts[k].end, k + 1 < cuts.length ? cuts[k + 1].i : all.length).trim();
            if (t === '' && k + 1 < cuts.length) { cuts[k + 1].cls = Math.min(cuts[k].cls, cuts[k + 1].cls === 3 ? cuts[k].cls : cuts[k + 1].cls); continue; }      // "hung, from 330": one depth
            // "from 330 - 7000 ft": two depths
            if ((m = new RegExp('^(' + NUM_TXT + '\\s*' + U_LEN + '?)\\s*-\\s*(' + NUM_TXT + '\\s*' + U_LEN + '?)(?=\\s|$)(.*)$', 'i').exec(t)) && cuts[k].cls !== 2) {
                if (D[1] || D[2] || D[3]) return _innerErr('BAD_NUMBER', 'Give one top and one end.');
                D[1] = { num: m[1].trim() }; D[2] = { num: m[2].trim() }; spec += ' ' + m[3].trim(); continue;
            }
            var dv = _innerDepth(t, env, cuts[k].cls);
            if (dv.err) return dv;
            if (dv.rest) spec += ' ' + dv.rest;
            if (D[cuts[k].cls]) return _innerErr('BAD_NUMBER', 'The ' + (cuts[k].cls === 1 ? 'top' : cuts[k].cls === 2 ? 'end' : 'depth') + ' was given twice.');
            D[cuts[k].cls] = dv;
        }
        spec = spec.replace(/\s+/g, ' ').trim();
        // the word tubing that says neither the pipe ("1.9 tubing") nor the string around it (inside, in, on the tubing) is another string: never dropped
        if (nm && (m = /(?:^|(\S+)\s+)(tubing|tbg)(?=\s|$)/i.exec(spec)) && !(m[1] && /\d|^(?:["#x]|in|inch|inches|mm|cm|ppf|lbs?\/ft|kg\/m|coil(?:ed)?|jointed|pipe|of|as|size)$/i.test(m[1])))
            return _innerErr('UNKNOWN_VERB', _q(m[2]) + ' was not read in this line about the ' + what + '. One string per line, or a semicolon between them, for example: ' + what + ' to ' + (_metric(env) ? '2100 m; tubing to 2300 m' : '7000 ft; tubing to 7600 ft') + '.');
        // in front of the depth words: "1.9 330-7000 ft", "1.9 330 ft to 7000 ft"
        if ((m = new RegExp('(^|\\s)(' + NUM_ONE + '\\s*' + U_LEN + '?)\\s*-\\s*(' + NUM_ONE + '\\s*' + U_LEN + '?)$', 'i').exec(spec)) && !/\/\d*\s*$/.test(m[3]) && (/[a-z']\s*$/i.test(m[3]) || F.num(m[2]) >= 20) && !D[1] && !D[2]) {
            D[1] = { num: m[2].trim() }; D[2] = { num: m[3].trim() }; spec = spec.slice(0, m.index).trim();
        } else if ((m = new RegExp("(^|\\s)(\\d[\\d.,]*\\s*(?:metres?|meters?|mtrs?|feet|foot|ft|m))$", 'i').exec(spec))) {
            if (D[1] || (D[3] && D[2]) || (_inInj && lead.slice(-m[2].length) !== m[2])) return _innerErr('BAD_NUMBER', 'The depth ' + _q(m[2]) + ' was not used: write from, to or at before each depth.');
            if (D[2]) D[1] = { num: m[2].trim() }; else if (!D[3]) D[3] = { num: m[2].trim() }; else return _innerErr('BAD_NUMBER', 'The depth ' + _q(m[2]) + ' was not used: write from and to before the depths.');
            spec = spec.slice(0, m.index).trim();
        }
        // "at": the top when the end is given or the line says hang, the end when the top is given; alone it can be either
        if (D[3]) {
            if (D[1] && D[2]) return _innerErr('BAD_NUMBER', 'Three depths were given: write where it hangs and where it ends.');
            if (D[2] || (verb === 'hang' && !D[1])) D[1] = D[3];
            else if (D[1]) { if (D[3].well) return _innerErr('NO_DEPTH', 'Say where it ends, for example: to ' + (_metric(env) ? '2100 m' : '7000 ft') + '.'); D[2] = D[3]; }
            else if (D[3].well) D[1] = D[3];
            else {      // both answers are whole lines that read
                if (!D[3].num) return _innerErr('AMBIGUOUS', 'Does the ' + what + ' hang there or end there? Write from before the depth where it hangs and to before the depth where it ends, for example: ' + _innerEx(env) + '.');
                var dt = D[3].num, xw = ((pre || '') + ' ' + spec).trim(), xs = xw ? _spec(xw.split(' '), env, {}) : null, exw = what + (xs && !xs.err && !xs.rest.length ? ' ' + xw : ''), hn = _modelStrings(env).filter(function (x) { return !x.in && x.role === 'tubing'; })[0], low = 'the bottom of ' + (hn && !(hn.kind === 'tubing') ? 'string ' + (_modelStrings(env).indexOf(hn) + 1) : 'the tubing');
                return _innerErr('AMBIGUOUS', 'Does the ' + what + ' hang at ' + dt + ' or end there? Write: ' + exw + ' from ' + dt + ' to ' + low + ', or: ' + exw + ' from the wellhead to ' + dt + '.'); }
        }
        var nums = [], where = [];
        [1, 2].forEach(function (c) { if (D[c] && D[c].num) { nums.push(D[c].num); where.push(c); } });
        if (nums.length) {
            for (k = 0; k < nums.length; k++) { v = _depthToken(nums[k], env); if (v.err) { v.final = true; return v; } }
            var ds = _depths(nums.join(' and '), env); if (ds.err) { ds.final = true; return ds; }
            if (ds.mds.length !== nums.length) return _innerErr('BAD_NUMBER', 'Give one top and one end.');
            where.forEach(function (c, j) { if (c === 1) a.top_ft = ds.mds[j]; else a.md = ds.mds[j]; });
            a.assumed = ds.assumed;
        }
        if (D[1] && D[1].well) a.top_ft = 'wellhead';
        [['topRef', D[1]], ['mdRef', D[2]]].forEach(function (p) { if (p[1] && p[1].ref) { a[p[0]] = { ref: p[1].ref, where: p[1].where, dist_ft: p[1].dist }; if (p[1].assumed) a.assumed = p[1].assumed; } });
        if (_fin(a.top_ft) && _fin(a.md) && !(a.md > a.top_ft + EPS)) return _innerErr('BAD_ORDER', 'The end (' + _view(env).depth(a.md) + ') has to be below the top (' + _view(env).depth(a.top_ft) + ').');
        // the pipe: size, weight, grade; ID and OD said in words
        spec = ((pre || '') + ' ' + spec).trim().replace(/\s(?:x|\u00d7)\s+(?=\d[\d.,]*\s*(?:#|lbs?\/ft|ppf|kg\/m))/i, ' ');      // 1.9 x 2.9#: a size and a weight
        if (/\d\s*(?:mm|in|")?\s*(?:x|\u00d7)\s*\d/i.test(spec)) return _innerErr('AMBIGUOUS', 'Two sizes with an x can be the inside diameter or the wall. Write the inside diameter in words, for example: ' + (_metric(env) ? 'coiled tubing 50 mm, id 40 mm' : 'coiled tubing 2 in, id 1.7 in') + '.');
        if (/(?:^|\s)wall(?:\s|$)/i.test(spec)) return _innerErr('BAD_NUMBER', 'The wall is not a field: give the inside diameter, for example: id ' + (_metric(env) ? '40 mm' : '1.7 in') + '.');
        var SZ = '(\\d[\\d.,]*(?:[- ]\\d+\\/\\d+)?\\s*' + U_SMALL + '?)', bad = null;
        [['id', '(?:id|i\\.d\\.|inside diameter|inner diameter|bore)'], ['od', '(?:od|o\\.d\\.|outside diameter|outer diameter)']].forEach(function (q) {
            // "id 40 mm" before "40 mm id": the inside diameter is taken out first, so "50 mm od 40 mm id" reads too; a weight is never a size
            var r1 = new RegExp('(^|\\s)' + q[1] + '\\s+(?:of\\s+)?' + SZ + '(?=\\s|$)(?!\\s*(?:#|lb|ppf|kg))', 'i'), r2 = new RegExp('(^|\\s)' + SZ + '\\s+' + q[1] + '(?=\\s|$)', 'i'), x = r1.exec(spec) || r2.exec(spec);
            if (!x || bad) return;
            var z = _value(q[0], 'size', x[2], env); if (z.err) { bad = z; return; }
            var ex = _exactSize(x[2]); if (ex !== null) z.v = ex;
            z.f = q[0]; opts.push(z); spec = (spec.slice(0, x.index) + ' ' + spec.slice(x.index + x[0].length)).replace(/\s+/g, ' ').trim();
        });
        if (bad) { bad.final = true; return bad; }
        spec = (' ' + spec + ' ').replace(/\s(?:made of\s+|of\s+)?(coil(?:ed)?[ -]?tubing|ct)(?=\s)/i, function () { opts.push({ f: 'pipe', v: 'ct' }); return ' '; }).replace(/\s(jointed)(?=\s)/i, function () { opts.push({ f: 'pipe', v: 'tubing' }); return ' '; })
            .replace(/\s(permanent|(?:as\s+)?(?:a\s+)?job|temporary)(?=\s)/i, function (x, y) { opts.push({ f: 'kind', v: /permanent/i.test(y) ? 'tubing' : 'work' }); return ' '; }).replace(/\s+bare(?:\s+pipe)?(?=\s)/i, function () { opts.push({ f: 'bare', v: true }); return ' '; }).replace(/\s+/g, ' ').trim();
        var words = spec ? spec.split(' ').filter(function (x) { return !/^(?:tubing|pipe|string|size|with|and|is|it|down|hung|off|well|,)$/i.test(x); }) : [];
        var sp = _spec(words, env, { hint: 'Write a size of the pipe table (1.9), or a size with its unit (2 in, 50 mm); a depth after from or to, for example: ' + _innerEx(env) + '.' });
        if (sp.err) { sp.final = true; return sp; }
        var left2 = sp.rest.filter(function (x) { return !_own(FILLER, x.toLowerCase()) && !/^in$/i.test(x); });
        if (left2.length) {
            var itx = _item(head.replace(/\s(?:at|from|to|@)\s.*$/i, ''), env, {});
            if ((!itx.err && itx.key !== 'ct') || (/^(?:coil|ct)/i.test(typed) && left2.length === 1 && sp.size_in === null)) return null;      // "coiled tubing connector ...": an item, or none
            return _innerErr('UNKNOWN_VERB', _q(left2.join(' ')) + ' was not read in this line about the ' + what + '. Write for example: ' + _innerEx(env, what === 'coiled tubing' ? 'coiled tubing' : null, what === 'coiled tubing' ? '50 mm' : null) + '.');
        }
        a.size_in = sp.size_in; a.wt_ppf = sp.wt_ppf; a.grade = sp.grade;
        if (sp.sizeHow === 'mark') { var sz = _splitSize(words), ex2 = sz.size !== null ? _exactSize(words.slice(sz.at, sz.at + sz.n).join(' ')) : null; if (ex2 !== null) a.size_in = ex2; }
        if (a.size_in !== null) a.sizeTxt = sp.sizeHow === 'mark' && sz && sz.size !== null ? words.slice(sz.at, sz.at + sz.n).join(' ') : sp.sizeTyped;
        // each thing once
        for (i = opts.length - 1; i >= 0; i--) {
            if (opts[i].f === 'od') { if (a.size_in !== null) return _innerErr('BAD_NUMBER', 'The size was given twice.'); a.size_in = opts[i].v; a.sizeTxt = opts[i].z ? opts[i].z.typed : ''; if (opts[i].z && opts[i].z.how === 'assumed') notes.push(_sizeNote(opts[i].z, F)); opts.splice(i, 1); continue; }
            for (k = 0; k < i; k++) if (opts[k].f === opts[i].f) { if (opts[k].v === opts[i].v) { opts.splice(i, 1); break; } return _innerErr('BAD_NUMBER', 'The ' + opts[i].f + ' was given twice.'); }
        }
        if (!nm && a.top_ft === null && a.md === null && !a.topRef && !a.mdRef) return _innerErr('NO_DEPTH', 'Say where it hangs and where it ends, for example: ' + _innerEx(env) + '.');
        a.what = what; a.typed = typed; a.how = how;
        a.opts = _optsArgs(opts);
        a.notes = notes.concat(sp.notes);
        if (isNew) a.isNew = true;
        if (verb === 'hang') a.hang = true;
        if (tpl) a.tpl = true;
        return _cmd('innerTo', a);
    }
    // "pull the velocity string", "remove string Siphon": the whole string goes
    function _kPull(s, lc, env) {
        var m = /^(pull|retrieve|recover|pooh(?:\s+with)?|trip\s+out|take\s+out|remove|delete)\s+(?:out\s+)?(?:of\s+hole\s+)?(?:the\s+)?(?:string\s+)?(\S.*?)(?:\s+out)?(?:\s+of\s+(?:the\s+)?(?:hole|well))?$/i.exec(s);
        if (!m) return null;
        var t = m[2].replace(/^the\s+/i, ''), ss = _modelStrings(env), low = t.toLowerCase(), named = ss.some(function (x) { return x.role === 'tubing' && String(x.name || '').toLowerCase() === low; }), w = _innerWord(t) || (ss.some(function (x) { return _isObj(x.inject); }) && new RegExp('^' + INJ_NAME + '$', 'i').test(t));
        if (!named && !w) return null;
        if (/^(?:remove|delete|take)/i.test(m[1]) && !ss.some(function (x) { return !!x.in; })) return null;      // as before: the names are rows or strings of _refs
        return _cmd('delRef', { refs: [{ t: 'string', size_in: null, text: t }] });
    }
    // ── an injection string inside the tubing, and the size and the valve setting of a line strapped outside (docs/V61-PLAN.md 1.3) ──
    //   [run|hang|add] [new] capillary string|injection string OD x WALL|OD inside STRING [from DEPTH] to DEPTH [, id SIZE | wall SIZE] [, valve PRESSURE] [, name TEXT]
    //   capillary line|control line … [OD x WALL|OD] to REF [, id SIZE | wall SIZE] [, valve PRESSURE]
    // OD x WALL without a word is certain only for the pairs of WTS_chemlib.capillary; a size without an inside diameter or a wall is refused, with both ways to
    // write it. The string goes through the grammar of every string inside the tubing (_kInner), so its depths read the same. Only while WTS_schem.INJECT is 1
    var INS_DIA = /(^|[\s,])(?:(?:with|and)\s+)?(?:(?:an?|the)\s+)?inside\s+(?:diameter|diam\.?|dia\.?|i\.?d\.?|bore|size)(?:\s+of)?(?=[\s:=]*[.\d]|\s+(?:is|un|not)|\s*,|\s*$)/gi;
    var INJ_NAME = '(?:(?:capillary|cap|(?:chemical\\s+)?injection)\\s+(?:string|tube|tubing|pipe)|capillary\\s+(?:injection\\s+)?line|capillary)', _inInj = false;
    function _psiAsk(X, t, v) { X.ask('Is the valve setting ' + t + ' read right as ' + _pressText(X.F, v) + '? For thousands write the number without a mark: ' + t.replace(/[.,]/, '') + '. Press Enter again if it is right.'); }      // 1.500 psi
    function _injOn() { var S = G.WTS_schem; return !!S && S.INJECT === 1; }
    function _injEx(env) { return 'capillary string 1/4 x 0' + (_F().dc() ? ',' : '.') + '049 in inside the tubing to ' + (_metric(env) ? '2100 m' : '7000 ft'); }
    var BN = '(\\d+[- ]\\d+\\/\\d+|\\d+\\/\\d+|\\d[\\d.,]*)', BU = '\\s*(mm|cm|inch(?:es)?|in(?!\\s+(?:(?:the|a|an)\\s|(?:(?!inside|within|into|through)\\S+\\s+)?(?:tubing|tbg|string)\\b))|")?', END = '(?=\\s|$)';
    var ID_W = '(?:id|i\\.d\\.|(?:inside|inner|internal)\\s+diameter|bore)', OD_W = '(?:od|o\\.d\\.|(?:outside|outer|external)\\s+diameter|size)', IS = '(?:\\s+(?:of|is|at|to))?', WALL_W = 'wall(?:\\s+thickness)?';
    var VALVE_W = '(?:with\\s+)?(?:(?:a|an|the)\\s+)?(?:(?:(?:injection|check|end)\\s+)?valve(?:\\s+(?:setting|set|opening(?:\\s+pressure)?|opens|pressure))?|opening\\s+pressure)', PRES = '(psig?|kpa|bar|mpa)';
    function _tight(t) { return t.replace(/(\d(?:\s*(?:mm|cm|inch(?:es)?|in|"))?)\s*[x\u00d7]\s*(?=(?:wall\s+)?\.?\d)/gi, '$1 x ').replace(/(^|[\s,(x])\.(?=\d)/g, '$10.'); }      // 1/4x.049 as 1/4 x 0.049
    // the sizes and the valve setting in the pieces of a line → {od, id, wall, pair, psi, noValve, unk, rest:[texts]} | {err}; numbers as typed, each once
    function _boreRead(pieces, env, all) {
        var B = { od: null, id: null, wall: null, pair: null, psi: null, noValve: false, unk: {}, rest: [], assumed: null, n: 0 }, bad = null;
        function twice(w) { bad = bad || _innerErr('BAD_NUMBER', 'The ' + w + ' was given twice.'); }
        function num(t, u) { var m = /^(?:(\d+)[- ])?(\d+)\/(\d+)$/.exec(t), v = m ? (m[1] ? +m[1] : 0) + m[2] / m[3] : _F().num(t); if (!_fin(v) || !(v > 0)) bad = bad || _innerErr('BAD_NUMBER', _q(t) + ' is not a size.'); return { v: v, u: m && !u ? 'in' : (u ? (/^[mc]m$/i.test(u) ? u.toLowerCase() : 'in') : null), t: t + (u ? (u === '"' ? '"' : ' ' + u) : '') }; }
        function take(t, re, fn) { var m = new RegExp('(^|\\s)' + re + END, 'i').exec(t); if (!m || bad) return t; B.n++; fn(m); return (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); }
        function put(k, w, x) { if (B[k] || B.unk[k]) twice(w); else B[k] = x; }
        pieces.forEach(function (p, i) {
            var t = _tight(p), head = i === 0;
            t = take(t, '(?:(?:with\\s+)?no\\s+valve|without\\s+(?:a\\s+)?valve|valve\\s+(?:none|unknown))', function () { if (B.psi) twice('valve setting'); B.noValve = true; });
            t = take(t, VALVE_W + IS + '\\s+([-+]?\\d[\\d.,]*)\\s*' + PRES, function (m) { var q = _qtyOf(m[2] + ' ' + m[3], env, 'pressure', 'valve setting'); if (q.err) { bad = q; bad.final = true; return; } if (B.psi || B.noValve) twice('valve setting'); B.psi = { v: q.v, t: m[2] + ' ' + m[3], odd: /^[1-9]\d?[.,]\d{3}(?!\d)/.test(m[2]) && q.v < 100 ? m[2] : null }; });
            if (!head) t = take(t, '^' + VALVE_W + IS + '\\s+([-+]?\\d[\\d.,]*(?:\\s+\\S+)?)$', function (m) { var q = _qtyOf(m[2], env, 'pressure', 'valve setting'); if (q.err) { bad = q; bad.final = true; return; } if (B.psi || B.noValve) twice('valve setting'); B.psi = { v: q.v, t: m[2], odd: /^[1-9]\d?[.,]\d{3}(?!\d)/.test(m[2]) && q.v < 100 ? m[2] : null }; B.assumed = q.assumed; });
            t = take(t, '(?:' + OD_W + '\\s+)?' + BN + BU + '(?:\\s+' + OD_W + ')?\\s+(?:x|\u00d7|by)\\s+(' + WALL_W + '\\s+)?' + BN + BU + '(\\s+(?:' + WALL_W + '|' + ID_W + '))?', function (m) {
                put('od', 'size', num(m[2], m[3])); var w = num(m[5], m[6]); if (B.od && !B.od.u && w.u) { B.od.u = w.u; if (m[6] && m[6] !== '"') B.od.t += ' ' + m[6]; } if (m[7] && !/wall/i.test(m[7])) put('id', 'inside diameter', w); else if (m[4] || m[7]) put('wall', 'wall', w); else B.pair = w; });
            t = take(t, WALL_W + IS + '\\s+' + BN + BU, function (m) { put('wall', 'wall', num(m[2], m[3])); }); t = take(t, BN + BU + '\\s+' + WALL_W, function (m) { put('wall', 'wall', num(m[2], m[3])); });
            [['id', ID_W, 'inside diameter'], ['od', OD_W, 'size']].forEach(function (q) {
                t = take(t, q[1] + '\\s+(?:is\\s+)?(?:unknown|not\\s+known)', function () { if (B[q[0]]) twice(q[2]); B.unk[q[0]] = true; });
                t = take(t, q[1] + IS + '\\s+' + BN + BU, function (m) { put(q[0], q[2], num(m[2], m[3])); }); t = take(t, BN + BU + '\\s+' + q[1], function (m) { put(q[0], q[2], num(m[2], m[3])); });
            });
            if (head) t = take(t, '^' + BN + BU + '(?!\\s*(?:m|ft|feet|foot|metres?|meters?|\'|psi|kpa|bar|#|lb))', function (m) { var x = num(m[2], m[3]); if (!x.u && x.v > 60) { bad = _innerErr('BAD_NUMBER', 'What is ' + _q(m[2]) + '? For a depth write to before it, for a size write its unit, for example: ' + _injEx(env) + '.'); return; } put('od', 'size', x); });
            B.rest.push(t);
        });
        return bad || B;
    }
    function _inchOf(x) { return x.u === 'mm' ? x.v / 25.4 : (x.u === 'cm' ? x.v / 2.54 : x.v); }
    // the outside and the inside diameter in inches: {od, id} | {err}; form = how the line goes on, for the two ways to write it
    function _boreOf(B, env, form) {
        var C = G.WTS_chemlib && Array.isArray(G.WTS_chemlib.capillary) ? G.WTS_chemlib.capillary : [], od = null, id = null, hit = null, x, r;
        function ways(o) { var z = o || '1/4 in', c = _capListed(o ? B.od : null, !o), w = function (t) { return form(z + t).replace(/\s+,/g, ','); }; return _noTags('Write for example: ' + w(', id ' + (c ? c.id : BLANK_ID) + ' in') + ', or: ' + w(', wall ' + (c ? c.wall : BLANK_WALL) + ' in') + '.'); }
        function no(t, code) { return _innerErr(code || 'BAD_NUMBER', t); }
        // a number without a unit is read only when one of the two units can be meant
        function one(y, w, inOk, mmOk) { if (y.u) return _inchOf(y); var i = inOk(y.v), m = mmOk(y.v / 25.4); if (i !== m) return i ? y.v : y.v / 25.4; r = no('Is the ' + w + ' ' + y.t + ' in inches or in millimetres? Write the unit behind it, for example ' + y.t + (_metric(env) ? ' mm.' : ' in.'), 'BAD_UNIT'); return null; }
        if (!B.od && !B.id && !B.wall && !B.pair) return { od: null, id: null };
        if (!B.od && !B.unk.od) return no('The ' + (B.id ? 'inside diameter' : 'wall') + ' is given without the size of the pipe. ' + ways(null));
        if (B.pair) hit = C.filter(function (c) { return [[_inchOf(B.od), _inchOf(B.pair)]].concat(!B.od.u && !B.pair.u ? [[B.od.v / 25.4, B.pair.v / 25.4]] : []).some(function (p) { return Math.abs(p[0] - c.od) <= 0.0006 && Math.abs(p[1] - c.wall) <= 0.0006; }); })[0] || null;
        if (hit) { od = hit.od; id = hit.id; } else if (B.od) { od = one(B.od, 'size', function (v) { return v <= 1.5; }, function (v) { return v >= 0.1 && v <= 1.5; }); if (od === null) return r; }
        if (od !== null) { var k = C.filter(function (c) { return Math.abs(c.od - od) <= 0.0006; })[0]; if (k) od = k.od; else if ((k = Math.round(od * 64) / 64) && Math.abs(k - od) <= 1e-9) od = k; }
        if (B.wall) { x = one(B.wall, 'wall', function (v) { return 2 * v < od && v >= 0.005; }, function (v) { return 2 * v < od && v >= 0.01; }); if (x === null) return r; if (!(2 * x < od)) return no('A wall of ' + B.wall.t + ' does not go into a pipe of ' + B.od.t + '. ' + ways(B.od.t)); x = Math.round((od - 2 * x) * 1e6) / 1e6; if (id !== null && Math.abs(x - id) > 0.0015) return no('The wall ' + B.wall.t + ' and the size say different pipes. ' + ways(B.od.t)); if (id === null) id = x; }
        if (B.id) {
            x = one(B.id, 'inside diameter', function (v) { return v < od && v >= 0.05 * od; }, function (v) { return v < od && v > 0.2 * od; }); if (x === null) return r;
            if (B.od && !(x < od)) return no('The inside diameter (' + B.id.t + ') has to be smaller than the size of the pipe (' + B.od.t + ').', 'BAD_LEN');
            if (id !== null && Math.abs(x - id) > 0.0015) return no('The inside diameter ' + B.id.t + ' and the ' + (B.wall ? 'wall ' + B.wall.t : 'size') + ' say different pipes: with that wall it is ' + _view(env).dia(id) + '.'); id = B.wall || hit ? id : x;
            C.forEach(function (c) { if (Math.abs(c.od - od) <= 1e-9 && Math.abs(c.id - id) <= 1e-4) id = c.id; });
        }
        if (B.pair && !hit) {
            x = _inchOf(B.pair); if (id === null) return no(B.od.t + ' x ' + B.pair.t + ' is not a listed size: say if ' + B.pair.t + ' is the wall or the inside diameter. ' + (2 * x < od ? 'For the wall write: ' + form(B.od.t + ', wall ' + B.pair.t) + '. ' : '') + (x > 0.2 * od && x < od ? 'For the inside diameter write: ' + form(B.od.t + ', id ' + B.pair.t) + '.' : 'Or give the inside diameter with the word id.'));
            if (Math.abs(x - id) > 0.0015 && Math.abs(x - (od - id) / 2) > 0.0015) return no('The number ' + B.pair.t + ' behind the x is neither the wall nor the inside diameter that the line gives. ' + ways(B.od.t));
        }
        if (id === null && !B.unk.id) return no('The size ' + B.od.t + ' needs its inside diameter or its wall. ' + ways(B.od.t));
        return { od: od, id: id, odd: _boreOdd(B, od, id, env) };
    }
    var BLANK_ID = '\u2039inside diameter\u203a', BLANK_WALL = '\u2039wall\u203a';
    function _capListed(x, first) {      // the listed pipe of a typed outside diameter, for an example: {od, wall, id} | null
        var C = G.WTS_chemlib && Array.isArray(G.WTS_chemlib.capillary) ? G.WTS_chemlib.capillary : [], v = x ? _inchOf(x) : 0.25; if (!x && !first) return null;
        return C.filter(function (c) { return Math.abs(c.wall - 0.049) <= 1e-9 && Math.abs(c.od - v) <= 0.0006; })[0] || null;
    }
    // the size for an offered line: [behind the first words, behind the depth or the row]; a listed size without its pair gets the wall
    function _offSize(B) { var c = _capListed(B.od); return !B.od ? ['', ''] : [B.od.t + (B.pair ? ' x ' + B.pair.t : B.id || B.wall || !c ? '' : ' x ' + c.wall + ' in'), B.pair ? '' : B.id ? ', id ' + B.id.t : B.wall ? ', wall ' + B.wall.t : c ? '' : ', id ' + BLANK_ID + ' in']; }
    // sizes that a capillary, an injection string or a line hardly has: the wall typed as the inside diameter, a number in the other unit -> '' | the question.
    // Asked and not refused, because a well can hold such a size and describe() has to read back
    function _boreOdd(B, od, id, env) {
        var F = _view(env), out = [], x = B.id && _inchOf(B.id), u = function (y) { return /^[mc]m$/.test(y.u || '') ? 'in' : 'mm'; }, raw = function (y) { return y.u && y.t.indexOf(' ') === -1 && !/"$/.test(y.t) ? y.t + ' ' + y.u : y.t; };
        if (_fin(od) && (od > 1.5 || od < 0.1)) out.push('Is the size ' + raw(B.od) + ' right' + (/^\d[\d.,]*(?:\s|"|$)/.test(B.od.t) ? ', or is it ' + String(B.od.t).replace(/[^\d.,].*$/, '') + ' ' + u(B.od) : '') + '? Injection strings and lines are between ' + F.dia(0.1) + ' and ' + F.dia(1.5) + '.');
        if (_fin(od) && _fin(id) && id <= 0.4 * od) out.push(B.id ? 'Is ' + raw(B.id) + ' the inside diameter of a ' + raw(B.od) + ' pipe?' + (2 * x < od && x >= 0.01 ? ' For the wall write: wall ' + raw(B.id) + '.' : ' Check its unit.') : 'With a wall of ' + raw(B.wall) + ' the inside diameter is only ' + F.dia(id) + ': is that right?');
        else if (_fin(od) && _fin(id) && (od - id) / 2 < 0.012) out.push('That leaves a wall of only ' + F.dia((od - id) / 2) + ': are both sizes right?');
        return out.length ? out.join(' ') + ' Press Enter again if it is right.' : '';
    }
    function _injRowAt(env, md) {      // the row of the tubing at a depth: a tool that starts or ends there, else the row it lies in → {n, name} | null
        var S = _S(), ss = _modelStrings(env), h = ss.filter(function (x) { return x.id === env.sid; })[0], D, k = null; while (h && h.in) h = ss.filter(function (x) { return x.id === h.in; })[0];
        if (!h || h.role !== 'tubing') h = ss.filter(function (x) { return !x.in && x.role === 'tubing'; })[0]; if (!h || !S || !Array.isArray(h.rows)) return null;
        D = S.depths(env.model).byString[h.id].rows; h.rows.forEach(function (r, i) { if (md >= D[i].top - EPS && md <= D[i].bot + EPS && (k === null || _isPipe(h.rows[k].kind))) k = i; });
        h.rows.forEach(function (r, i) { if (!_isPipe(r.kind) && (Math.abs(D[i].top - md) <= 1 || Math.abs(D[i].bot - md) <= 1)) k = i; });
        return k === null ? null : { n: k + 1 + (env.sid && env.sid !== h.id ? ' of ' + (/^tubing$/i.test(h.name) && ss.filter(function (x) { return /^tubing$/i.test(x.name); }).length === 1 ? h.name : 'string ' + (ss.indexOf(h) + 1)) : ''), name: h.rows[k].name };
    }
    function _valveSaid(B) { return B.psi ? ', valve ' + B.psi.t : B.noValve ? ', no valve' : ''; }      // an offered line keeps every field that was typed (6.1 review, TYPED2-2)
    // a line that is written out for the user: offered only when it reads, else what is wrong with it is said
    function _injOffer(line, why, env) { var q = _one00(line, env); return q && q.err ? (q.final = true, q) : _innerErr('BAD_NUMBER', why + ' ' + _noTags(line) + '.'); }
    var INS_BORE = /(^|\s)(?:inside|inner|internal)\s+(?:diam\b\.?|dia\b\.?|i\.?d\.?|bore|size)(?:\s+(?:of|is))?[\s:=]*(?=\d)/i;
    function _kInject(s, env) {
        var r = _kInject0(s, env);
        if (r && r.err && _F().dc()) r.err.text = r.err.text.replace(/\b0\.(049|152|277)\b/g, '0,$1');
        return r;
    }
    function _kInject0(s, env) {
        var names = _modelStrings(env).filter(function (x) { return _isObj(x.inject); }), nm = names.map(function (x) { return String(x.name || '').trim(); }).filter(function (n) { return n.length > 1 && !/[",;]/.test(n); }).sort(function (a, b) { return b.length - a.length; }).map(_rx);
        // "inside diameter" and its short forms are never the place "inside" (6.1 review, TYPED-1): where nothing else says the place, the line is refused and written out with id
        var said = _injOn() && !s.replace(/"(?:[^"]|"")*[^\d\s"][^"]*"/g, '').replace(/\s*,/g, ' ,').split(/\s,\s+name\s/i)[0].replace(INS_DIA, '').match(/(?:^|\s)(?:inside|within)\s/i) && s.replace(INS_DIA, function (t, a, i) { return (a === ' ' && !/,\s*$/.test(s.slice(0, i)) && /\sto\s/i.test(s.slice(0, i)) && !/\d\s*(?:[mc]m|in|inch|")?$/.test(s.slice(0, i).replace(/^.*\sto\s+(?:row\s+\d+|\d[\d.,]*\s*(?:m|ft))$/i, '')) ? ', ' : a) + 'id'; });
        if (said && said !== s && (new RegExp('(?:^|\\s)' + INJ_NAME + END, 'i').test(s) || nm.length && new RegExp('(?:^|\\s)(?:' + nm.join('|') + ')' + END, 'i').test(s))) { r = _kInject0(said, env); return !r || r.err ? r : _innerErr('BAD_NUMBER', 'Here "inside" can be read as the place of the string. Write id for the inside diameter: ' + _noTags(said) + '.'); }
        var parts = _parts(_tight(s)), head = parts.length ? parts[0] : '', m, B, z, kept = [0], pieces, i, r, rest, D0 = /\d[\d.,]*\s*(?:m|ft|feet|foot|metres?|meters?|')?\s*$/i;
        m = new RegExp('^(?:(run|hang|add|install|insert|put|place|set)\\s+)?(?:(?:a|an|the|my|our)\\s+)?(?:(new|another|second|2nd|extra)\\s+)?(?:(\\d.*?)\\s+)?(' + (nm.length ? nm.join('|') + '|' : '') + INJ_NAME + ')' + END + '\\s*(.*)$', 'i').exec(head);
        var LINE_RE = /^(?:(?:add|run|install|insert|put|place)\s+)?(?:(?:a|an|the|new)\s+)*((?:control|hydraulic(?: control)?|electric(?:al)?|power|esp|chemical injection|chemical|capillary|injection|fibre-optic|fiber-optic|fibre|fiber|optical)?\s*(?:line|cable))(?=\s|$)\s*(.*)$/i, ln = LINE_RE.exec(head), inj, word, post, host, to;
        if (!m && !ln) return null;
        if (_injOn() && !parts.some(function (p) { return /^name\s/i.test(p) && (INS_BORE.test(p)); })) {      // forms that are written out (6.1 review, TYPED2-2 and TYPED2-4)
            if (_F().dc() && (r = s.replace(/((?:string|line|tube|tubing|pipe|capillary|[x\u00d7]|id|od|wall|bore|diameter|size|valve)\s*),(?=\d)/gi, function (t, a) { return a.replace(/\s*$/, ' ') + '0,'; })) !== s) return _injOffer(_norm(r), 'Write a 0 before the decimal comma:', env);
            if (INS_BORE.test(s.replace(/"(?:[^"]|"")*"/g, ''))) return _injOffer(_norm(s.replace(INS_BORE, '$1id ')), 'Write id for the inside diameter:', env);
        }
        // a string that is called so and is no injection string (a well of 6.0) is changed in the words of every string
        if (m && _injOn() && !(nm.length && new RegExp('^(?:' + nm.join('|') + ')$', 'i').test(m[4])) && _modelStrings(env).some(function (x) { return !_isObj(x.inject) && _norm(x.name).toLowerCase() === _norm(m[4]).toLowerCase(); })) return null;
        // the pieces that say a size or the valve: a clause of its own behind a comma
        var CL = new RegExp('^(?:(?:' + WALL_W + '|' + ID_W + '|' + OD_W + ')\\s+(?:(?:of|is)\\s+)?(?:\\d|\\.\\d|unknown|not\\s)|(?:with\\s+)?no\\s+valve|without\\s+(?:a\\s+)?valve|valve\\s+(?:none|unknown)$|' + VALVE_W + IS + '\\s+[-+]?\\d|' + BN + BU + '(?:\\s+' + OD_W + ')?\\s+x\\s+|' + BN + BU + '\\s+(?:' + WALL_W + '|' + ID_W + '|' + OD_W + ')$)', 'i');
        word = m ? m[4] : ln[1]; post = m ? m[5] : ln[2]; host = m ? _hostClause(' ' + post + (parts.length > 1 ? ' ' + parts.slice(1).filter(function (p) { return /^(?:inside|within)\s/i.test(p); }).join(' ') : ''), env) : null;
        var own = m && nm.length && new RegExp('^(?:' + nm.join('|') + ')$', 'i').test(word), rel = /(?:^|\s)(?:down\s+)?to\s+(.*)$/i.exec(post), isLine = /line$/i.test(word) && !own;
        if (m && !own && !host && !_injOn() && !isLine) return null;
        if (m && !host && !isLine && !own && /^(?:at|above|below)\s/i.test(post)) return null;      // "capillary at …": as before
        // ── the line strapped outside ──
        if (!m || (!host && !own && (isLine || (rel && !D0.test(rel[1].split(/\s+on\s/i)[0].replace(/^.*\b(?:row|string)\s+\d+$/i, '')))) && !(names.length && !isLine && !rel))) {
            var cut = /(?:^|\s)(?:down\s+)?to\s/i.exec(post), front = cut ? post.slice(0, cut.index).trim() : post, back = cut ? post.slice(cut.index).trim() : '', q1 = null;
            if ((q1 = /(^|\s)("(?:[^"]|"")+")\s*$/.exec(front)) && !/\d\s*"$/.test(front.replace(q1[2], ''))) front = front.slice(0, q1.index).trim(); else q1 = null;
            pieces = [((m && m[3] ? m[3] + ' ' : '') + front).trim()]; for (i = 1; i < parts.length; i++) if (CL.test(parts[i])) pieces.push(parts[i]); else kept.push(i);
            if (!_injOn()) return null;
            var tail0 = parts.filter(function (p, k) { return k && kept.indexOf(k) !== -1; }).map(function (p) { return ', ' + p; }).join('');
            // "capillary line 3/8 in, id 0.245 in, to the packer": the row comes behind the size
            var toK = back ? -1 : kept.filter(function (k) { return k && /^(?:down\s+)?to\s/i.test(parts[k]); })[0]; if (toK > 0) return _injOffer(head + ' ' + parts[toK] + parts.filter(function (p, k) { return k && k !== toK; }).map(function (p) { return ', ' + p; }).join(''), 'Write the row the line ends on before the first comma:', env);
            // "to row 5 valve 1500 psi", "to the packer with valve 175 bar", "to row 5 id 0.152 in": a size or a setting behind the row without its comma (TYPED-4, TYPED2-3)
            var CL_END = new RegExp('^(.*?\\S)\\s+(?:(?:and|with)\\s+)?((?:' + VALVE_W + IS + '\\s+\\d[\\d.,]*\\s*' + PRES + '|(?:' + ID_W + '|' + WALL_W + ')' + IS + '\\s+' + BN + BU + '))$', 'i'), bk = back, cls = [], ce;
            while ((ce = CL_END.exec(bk)) && /\sto\s+\S/i.test(' ' + ce[1])) { bk = ce[1]; cls.unshift(ce[2].replace(/^with\s+(?:an?\s+|the\s+)?/i, '')); }
            if (cls.length) return _injOffer(head.slice(0, head.length - back.length) + bk + cls.map(function (p) { return ', ' + p; }).join('') + parts.slice(1).map(function (p) { return ', ' + p; }).join(''), 'Write a comma before ' + cls[0].split(/\s/)[0].toLowerCase() + ':', env);
            // "capillary line to 7000 ft": a depth is no end of a line
            if (m && rel && new RegExp('^\\d[\\d.,]*\\s*' + U_LEN + '?(?:\\s+(?:md|tvd))?$', 'i').test(rel[1])) {
                z = _depth1(rel[1], env); r = z.err ? null : _injRowAt(env, z.md); B = _boreRead(pieces, env); if (B.err) return B; var sz = _offSize(B); sz[1] += _valveSaid(B) + _noTags(tail0); var szT = sz[0] ? sz[0] + ' ' : '';
                return _innerErr('BAD_NUMBER', 'A line strapped outside ends on a row, not at a depth: the number in ' + _q(rel[1]) + ' was not used. ' + (r ? 'At that depth stands ' + r.name + '. Write: capillary line ' + szT + 'to row ' + r.n + sz[1] : 'Write for example: capillary line ' + szT + 'to row 3' + sz[1]) + '. For a string inside the tubing write: capillary string ' + (szT || '1/4 x 0.049 in ') + 'inside the tubing to ' + rel[1] + sz[1] + '.');
            }
            B = _boreRead(pieces, env); if (B.err) return B;
            if (!B.n && !(m && !isLine)) return null;                              // nothing of this kind in the line: read as before
            if (B.rest.some(Boolean)) return _innerErr('UNKNOWN_VERB', _q(B.rest.filter(Boolean).join(' ')) + ' was not read in this line. Write for example: ' + (ln ? _norm(ln[1]) : 'capillary line') + ' 1/4 x 0.049 in to row 5, valve ' + (_metric(env) ? '10300 kPa' : '1500 psi') + '.');
            if (!back) return _innerErr('NO_TARGET', 'Say the row the line ends on, for example: capillary line 1/4 x 0.049 in to row 5. For a string inside the tubing write: ' + _injEx(env) + '.');
            word = ln ? ln[1] : 'capillary line'; var tail = ' ' + back + tail0;
            z = _boreOf(B, env, function (t) { var c = t.indexOf(', '); return word + ' ' + t.slice(0, c) + ' ' + back + t.slice(c) + _valveSaid(B) + tail0; }); if (z.err) return z;
            r = _kLine(word + (q1 ? ' ' + q1[2] : '') + tail, null, env); if (!r) return _innerErr('UNKNOWN_VERB', 'I could not read this line about a line outside the tubing. Write for example: capillary line 1/4 x 0.049 in to row 5, name DHCI.');
            if (r.err) return r;
            if (z.od !== null) r.cmd.args.od_in = z.od; if (z.id !== null) r.cmd.args.id_in = z.id; if (B.psi) { r.cmd.args.set_psi = B.psi.v; if (B.assumed) r.cmd.args.psiUnit = B.assumed; if (B.psi.odd) r.cmd.args.psiOdd = B.psi.odd; }
            if (!z.od && B.od === null && !B.psi && !B.unk.od && !B.unk.id && !B.noValve) return r;
            r.cmd.args.bore = { od: !!B.unk.od, id: !!B.unk.id, odd: z.odd }; r.final = true; return r;
        }
        if (!_injOn()) return _innerErr('UNKNOWN_ITEM', 'A capillary inside the tubing is not drawn yet. A line clamped outside it: capillary line to the row it ends on, for example: capillary line to row 2.');
        // ── the string inside the tubing ──
        pieces = [((m[3] ? m[3] + ' ' : '') + post).trim()]; for (i = 1; i < parts.length; i++) if (CL.test(parts[i])) pieces.push(parts[i]); else kept.push(i);
        B = _boreRead(pieces, env); if (B.err) return B;
        var more = parts.filter(function (p, k) { return k && kept.indexOf(k) !== -1; }).map(function (p) { return ', ' + p; }).join(''), change = names.length > 0 && !m[2] && !/^add$/i.test(m[1] || '');
        rest = B.rest[0].replace(/^in\s+(?=(?:the\s+)?(?:\S+\s+)?(?:tubing|tbg|string)\b)/i, 'inside ');
        if (B.rest.slice(1).some(Boolean)) return _innerErr('UNKNOWN_VERB', _q(B.rest.slice(1).filter(Boolean).join(' ')) + ' was not read in this line about the ' + word + '. Write for example: ' + _injEx(env) + ', valve ' + (_metric(env) ? '10300 kPa' : '1500 psi') + '.');
        if (!host && !(change && (own || (!B.od && !/^capillary$/i.test(word))))) {      // inside the tubing, or strapped outside?
            z = rel ? _depth1(rel[1].replace(/^(\d[\d.,]*\s*(?:m|ft|feet|foot|metres?|meters?|')?)(?:\s.*)?$/i, '$1'), env) : { err: 1 }; r = z.err ? null : _injRowAt(env, z.md);
            if (B.od && _inchOf(B.od) > 1.5 && B.od.u !== null) return _innerErr('AMBIGUOUS', _noTags(B.od.t + ' is a size of tubing, not of an injection string. For the tubing itself write: tubing ' + post + '. For a string inside the tubing write: ' + _innerEx(env) + '.'));
            var zq = _offSize(B), zt = zq[0] || '1/4 x 0.049 in', zs = zq[1] + _valveSaid(B) + _noTags(more);
            return _innerErr('AMBIGUOUS', 'Is it a string inside the tubing, or a line strapped outside? Inside write: capillary string ' + zt + ' inside the tubing to ' + (rel && !z.err ? rel[1] : (_metric(env) ? '2100 m' : '7000 ft')) + zs + '. Outside write the row it ends on: capillary line ' + zt + ' to row ' + (r ? r.n + zs + '. (Row ' + String(r.n).replace(/ .*$/, '') + ' there is ' + r.name + '.)' : '5.'));
        }
        if (!change && !B.od && !B.id && !B.wall && !B.unk.od) return _innerErr('BAD_NUMBER', 'Say its size, the outside diameter and the wall: capillary string 1/4 x 0.049 in ' + _noTags(rest + _valveSaid(B) + more) + '. Or give the inside diameter: capillary string 3/8 in ' + _noTags(rest) + ', id 0.277 in' + _noTags(_valveSaid(B) + more) + '.');
        z = _boreOf(B, env, function (t) { var c = t.indexOf(', '); return (own ? _norm(word) : 'capillary string') + ' ' + t.slice(0, c) + ' ' + rest + t.slice(c) + _valveSaid(B) + more; }); if (z.err) return z;
        _inInj = true;
        try { r = _kInner((/^hang$/i.test(m[1] || '') ? 'hang ' : '') + (m[2] || /^add$/i.test(m[1] || '') ? 'new ' : '') + 'inner string ' + rest + more, null, env); } finally { _inInj = false; }
        if (!r) return _innerErr('UNKNOWN_VERB', 'I could not read this line about the ' + word + '. Write for example: ' + _injEx(env) + '.');
        if (r.err) { r.err.text = r.err.text.replace(/inner string/g, 'capillary string'); r.final = true; return r; }
        var a = r.cmd.args, opts = a.opts || [], oth = opts.filter(function (o) { return (o.f === 'pipe' && o.v !== 'ct') || (o.f === 'kind' && o.v !== 'work') || o.f === 'bare'; })[0];
        if (oth || a.size_in !== null) return _innerErr('BAD_KIND', (oth ? 'An injection string is a small-bore pipe that is run like coiled tubing: it has no other ' + oth.f : 'The size was given twice') + '. Write for example: ' + _injEx(env) + '.');
        a.opts = opts.filter(function (o) { return o.f !== 'pipe' && o.f !== 'kind'; }).concat([{ f: 'kind', v: 'work' }, { f: 'pipe', v: 'ct' }]); if (z.id !== null) a.opts.push({ f: 'id', v: z.id });
        a.what = 'injection string'; a.typed = _norm(word); a.size_in = z.od; a.how = 'exact'; delete a.hang; delete a.tpl;
        a.inject = { set_psi: B.psi ? B.psi.v : null, says: !!B.psi || B.noValve }; if (B.assumed) a.inject.unit = B.assumed; if (B.psi && B.psi.odd) a.inject.odd = B.psi.odd;
        a.bore = { od: !!B.unk.od, id: !!B.unk.id, odd: z.odd };
        return r;
    }
    // "<string name> to DEPTH" for a string with a name of its own: its end, whichever string is the current one
    function _kNamed(s, lc, env) {
        var m = /^(?:(?:set|run|extend|lengthen|shorten)\s+)?(?:the\s+)?(\S.*?)\s+(?:down\s+)?to\s+(\d.*)$/i.exec(s), d;
        if (!m || !_modelStrings(env).some(function (x) { return String(x.name || '').toLowerCase() === m[1].toLowerCase(); })) return null;
        d = _depth1(m[2], env); if (d.err) return d;
        return _cmd('set', { refs: [{ t: 'string', size_in: null, text: m[1] }], f: 'bottom', v: d.md, word: 'bottom', assumed: d.assumed });
    }
    // "tubing to 90 ft below the packer", "9-5/8" shoe at 50 ft below the liner top", "end of the tubing at 20 ft above td": the end (or the top) of a string beside
    // something. The line is read once with a depth in that place; when it then gives a string its end, the distance and the reference take the place of the depth and
    // plan() works it out. So it does what the line with the depth does. A line with a length of its own, or with add, puts a run of pipe there
    var REL_END = /^(.*?\S)(\s+(?:(?:down|up|back)\s+)?(?:to|at)\s+|\s*@\s*)(?:(?:about|approx\.?|around)\s+)?(?:((?:\d|[.,]\d)[\d.,]*\s*(?:m|ft|feet|foot|metres?|meters?|mtrs?|')?)\s+)?(?:(?:right|just|directly|immediately)\s+)?(above|below|under|over|beneath)\s+(.+?)((?:,\s.*)?)$/i,
        STRY = /\b(?:tubing|tbg|string|casing|csg|liner|conductor|tie-?back|shoe|drill\s?pipe|eot)\b/i;
    function _kEndRel(s, env) {
        var m = REL_END.exec(_joinGroups(s)), O, h, sent, t, r, i, k, a, ref, d;
        if (!m || !STRY.test(m[1]) || /^(?:add|insert|place|put|select|delete|cement|cable|toc)\s/i.test(m[1]) || /\b(?:line|cable|cement(?:ed)?|toc|on|in|inside)\b/i.test(m[1])) return null;
        O = _opts(s, env); if (O.err || O.opts.some(function (o) { return o.f === 'len' || o.f === 'joints'; })) return null;
        h = m[1].replace(/^(?:please\s+)?(?:run|set|land|hang|extend|lengthen|shorten|lower|raise|pull|bring|move)\s+(?:the\s+)?/i, '').replace(/^the\s+/i, '').replace(/^production\s+(?=string$|tubing$|tbg$)/i, '').replace(/^string$/i, 'tubing');
        h = h.replace(/^(?:(?:end|bottom)\s+of\s+(?:the\s+)?(tubing|tbg|string)|(?:tubing|tbg)\s+end|eot)(?:\s+is)?$/i, 'tubing').replace(/\s+(?:is\s+)?(?:set|landed)$/i, '');
        sent = _metric(env) ? 2345.678 : 7654.321; t = h + (/\b(?:shoe|liner top)$/i.test(h) ? ' at ' : ' to ') + (_F().dc() ? String(sent).replace('.', ',') : sent) + (_metric(env) ? ' m' : ' ft') + m[6];
        _offering++; try { r = _one00(t, env); if (!r || !r.cmd) r = _another(t, env); } catch (e) { r = null; } _offering--;
        if (!r || !r.cmd || !/^(?:stringTo|casing|section|set)$/.test(r.cmd.op)) return null;
        a = r.cmd.args; sent = _metric(env) ? sent / 0.3048 : sent; if (r.cmd.op === 'set' && !/^(?:top|bottom)$/.test(a.f)) return null;
        ['md', 'top_ft', 'v'].forEach(function (q) { if (_fin(a[q]) && Math.abs(a[q] - sent) < 1e-6) k = k ? 'two' : q; }); if (!k || k === 'two') return null;
        ref = _refParse(m[5], env); if (ref.err) return ref;
        d = m[3] ? _length(m[3], env, 'distance') : { v: 0, assumed: null }; if (d.err) return d;
        a[k] = null; a.assumed = d.assumed; a.rel = { key: k, ref: ref, where: /above|over/i.test(m[4]) ? 'above' : 'below', dist_ft: d.v };
        return r;
    }
    function _kTubing(s, lc, env) {
        var O = _opts(s, env); if (O.err) return O;
        var h = _words(O.head), m, kind = null, isNew = false, body, pre = null, own = false, dp = false, DPW = /(?:^|\s)(?:of\s+)?drill\s?pipe(?=\s|$)/i;
        if ((m = /^(?:run\s+)?(?:(?:the|a|an)\s+)?(new\s+|another\s+|second\s+|2nd\s+)?(tubing|long|short|work|production)\s+string(?:\s+(.*))?$/i.exec(h))) {
            isNew = !!m[1]; kind = m[2].toLowerCase() === 'production' ? 'tubing' : m[2].toLowerCase(); body = m[3] || '';
            if (kind === 'work' && DPW.test(body)) { dp = true; body = body.replace(DPW, ' ').replace(/\s+/g, ' ').trim(); }
        } else if ((m = /^(?:(?:add|run|set|install)\s+)?(?:(?:the|a|an)\s+)?(new\s+|another\s+|second\s+|2nd\s+)?(?:(\S.*?)\s+)?drill\s?pipe(?:\s+string)?(?:\s+(.*))?$/i.exec(h)) && /(?:^|\s)to\s/i.test(m[3] || '')) {
            // a string of drill pipe is a work string made of it (flow1-3)
            isNew = !!m[1]; kind = 'work'; dp = true; body = m[3];
            if (m[2]) { pre = _spec(m[2].split(' '), env, {}); if (pre.err || pre.rest.length) return null; }
        } else if ((m = /^(?:run\s+)?(?:(?:the|a|an)\s+)?(new\s+)?string(?:\s+(.*))?$/i.exec(h))) {
            isNew = !!m[1]; kind = null; body = m[2] || ''; own = !isNew && _modelStrings(env).some(function (x) { return !!x.in || _left(x); });
        } else if ((m = /^(?:run\s+)?(?:(?:the)\s+)?tubing(?:\s+(.*))?$/i.exec(h))) {
            kind = null; body = m[1] || '';
        } else if ((m = /^(?:(?:add|run|set|install)\s+)?(?:(?:the|a|an)\s+)?(\S.*?)\s+(tubing|(?:long|short|work)\s+string)(?:\s+string)?(?:\s+(.*))?$/i.exec(h))) {
            // the size, weight and grade in front of the word, as for casing: 3-1/2" 9.3# tubing to 3200 m
            pre = _spec(m[1].split(' '), env, {});
            if (pre.err || pre.rest.length || (pre.size_in === null && pre.wt_ppf === null)) return null;
            kind = /string$/i.test(m[2]) ? m[2].split(' ')[0].toLowerCase() : null; body = m[3] || '';
        } else return null;
        var st = _stringTail(body, env, 'tubing');
        if (!st) return null;
        if (st.err) return st;
        if (pre) { var dup = _preSpec(pre, st.spec); if (dup) return dup; if (st.md === null && st.top === null) return null; }
        if (st.md === null && st.top === null && st.spec.size_in === null && st.spec.wt_ppf === null && st.spec.grade === null && !O.opts.length && !isNew && !kind) return null;
        var a = { md: st.md, size_in: st.spec.size_in, assumed: st.assumed };
        if (st.spec.wt_ppf !== null) a.wt_ppf = st.spec.wt_ppf;
        if (st.spec.grade !== null) a.grade = st.spec.grade;
        if (st.top !== null) a.top_ft = st.top;
        if (kind) a.kind = kind;
        if (dp) a.pipe = 'dp';
        if (isNew) a.isNew = true;
        if (own) a.own = true;
        if (st.spec.notes.length) a.notes = st.spec.notes.slice();
        if (O.opts.length) a.opts = _optsArgs(O.opts);
        return _cmd('stringTo', a);
    }
    var CASING_WORDS = [['production liner', 'liner'], ['slotted liner', 'slotted'], ['tie-back casing', 'tieback'], ['tieback casing', 'tieback'], ['tie back casing', 'tieback'],
        ['tie-back string', 'tieback'], ['tie-back', 'tieback'], ['tieback', 'tieback'], ['tie back', 'tieback'], ['conductor pipe', 'conductor'], ['conductor casing', 'conductor'],
        ['conductor', 'conductor'], ['surface casing', 'surface'], ['intermediate casing', 'intermediate'], ['production casing', 'production'], ['casing', 'casing'], ['liner', 'liner']];
    // "[add|run] [new|another] SPEC KIND [from D] [to D] [in SIZE hole]": without add / run / new the casing string of that kind and size
    // that is already drawn is changed (its top, its shoe); with them, or when there is none, a new string is added
    function _kCasing(s, lc, env) {
        var O = _opts(s, env); if (O.err) return O;
        var mv = /^(?:(add|run|install|set)\s+)?(?:(?:a|an|the)\s+)?(?:(new|another|second|2nd)\s+)?/i.exec(O.head);
        var isNew = !!(mv[1] && /^(?:add|run|install)$/i.test(mv[1])) || !!mv[2];
        var h = _words(O.head).slice(mv[0].length), hl = h.toLowerCase(), i, hit = null;
        for (i = 0; i < CASING_WORDS.length && !hit; i++) {
            var w = CASING_WORDS[i][0], at = hl.search(new RegExp('(^|\\s)' + w.replace(/[-]/g, '\\-') + '(?=\\s|$)'));
            if (at < 0) continue;
            var pos = at + (at > 0 ? 1 : 0);
            hit = { kind: CASING_WORDS[i][1], pre: h.slice(0, pos).trim(), post: h.slice(pos + w.length).trim(), word: w };
        }
        if (!hit) return null;
        var pre = hit.pre.replace(/^(?:the|a|an)\s+/i, '');
        var preSpec = _spec(pre ? pre.split(' ') : [], env, {});
        if (preSpec.err || preSpec.rest.filter(function (x) { return !FILLER[x.toLowerCase()]; }).length) return null;
        var st = _stringTail(hit.post, env, 'casing');
        if (!st) return null;
        if (st.err) return st;
        var sp = st.spec;
        var dup = _preSpec(preSpec, sp); if (dup) return dup;
        if (st.md === null && st.top === null && sp.size_in === null && !O.opts.length) return null;
        var kind = hit.kind, a = { kind: kind === 'casing' ? 'production' : kind, plain: kind === 'casing', size_in: sp.size_in, wt_ppf: sp.wt_ppf, grade: sp.grade, top_ft: st.top, md: st.md,
                                   hole_in: st.hole ? st.hole.in : null, assumed: st.assumed, notes: sp.notes };
        if (st.hole && (st.hole.how === 'listed' || st.hole.how === 'assumed')) a.holeNote = { how: st.hole.how, typed: st.hole.typed, unit: st.hole.unit };
        if (O.opts.length) a.opts = _optsArgs(O.opts);
        if (isNew) a.isNew = true;
        return _cmd('casing', a);
    }
    // "[SIZE] [KIND] casing at DEPTH": the word at after a casing word is its shoe, not a run of pipe put at that depth
    function _kCasingAt(s, lc, env) {
        if (!/(?:\sat\s|@)/i.test(s) || !/(?:^|\s)(?:casing|csg|liner|conductor|tie-?back|tie back)(?:\s+pipe)?\s+(?:set\s+|landed\s+)?(?:at\s|@)/i.test(s) || /^(?:add|insert|place|put)\s/i.test(s)) return null;
        var O = _opts(s, env); if (O.err || O.opts.some(function (o) { return o.f === 'len' || o.f === 'joints'; })) return null;
        var r = _kCasing(s, lc, env);
        return r && r.cmd && (_fin(r.cmd.args.size_in) || r.cmd.args.kind !== 'production' || _fin(r.cmd.args.top_ft)) ? r : null;
    }
    // "[SIZE] [casing|liner] shoe at D", "[SIZE] liner top at D": the end of a casing string, not a float shoe or a liner top packer. The
    // string that is drawn moves its shoe or its top; a shoe with a size that is not drawn yet starts that casing
    var STR_WORDS = /^(?:(?:(?:conductor|surface|intermediate|production|tie-?back|tie back|slotted)\s+)?(?:casing|liner|conductor|pipe)?|conductor|surface|intermediate|production|tie-?back|slotted)$/i;
    function _kindOfText(t) {
        t = t.toLowerCase();
        return /liner/.test(t) ? (/slotted/.test(t) ? 'slotted' : 'liner') : (/tie/.test(t) ? 'tieback' : ((/^(conductor|surface|intermediate|production)/.exec(t) || [])[1] || 'casing'));
    }
    function _kShoe(s, lc, env) {
        if (/^(?:add|insert|place|put)\s/i.test(s)) return null;
        var O = _opts(s, env); if (O.err) return null;
        var w = _words(O.head), ws = /^((?:(?:set|move)\s+)?(?:the\s+)?)((?:[a-z-]+\s+){0,2}?)(shoe|liner top)\s+(?:(?:of|for)\s+(?:the\s+)?)?(\d{1,2}(?:[- ]\d{1,2}\/\d{1,2}|[.,]\d+)?(?:\s*(?:"|in|mm)(?=\s))?|\d{3}(?:[.,]\d+)?\s*mm)((?:\s+(?:casing|liner))?)(\s+(?:is\s+)?(?:set\s+)?(?:at|to)\s.*|\s*@.*|\s+\d{3}.*)$/i.exec(w);
        // the size behind the word: "casing shoe 9-5/8 at 8100 ft" is "9-5/8 casing shoe at 8100 ft" (flow1-2)
        if (ws && !_size(ws[4], env, 'od').err) w = ws[1] + ws[4] + ' ' + (ws[2].trim() || ws[5].trim() || (/top/i.test(ws[3]) ? '' : 'casing')) + ' ' + ws[3] + ws[6];
        w = w.replace(/\s+/g, ' ');
        var m = /^(?:(?:set|move)\s+)?(?:the\s+)?(?:(.*?)\s+)?(shoe|liner top)\s*(?:\s(?:is\s+)?(?:set\s+)?(?:at|to)\s|@)\s*([-+\u2212.]?\d.*)$/i.exec(w), top, sr = null, bare = false;
        // the word before the depth may be left out where a size or casing / liner stands before the shoe (review chk-4)
        if (!m && (m = /^(?:(?:set|move)\s+)?(?:the\s+)?(?:(.*?)\s+)?(shoe|liner top)\s+(?:depth\s+)?(?:set\s+)?(\d.*)$/i.exec(w))) { if (!m[1] && !/top/i.test(m[2])) return null; bare = true; }
        if (!m || (!m[1] && !/top/i.test(m[2]) && !/^(?:set|move|the)\s/i.test(s))) return null;
        top = /top/i.test(m[2]);
        if (m[1]) {
            sr = _strRef(ISNUM.test(m[1]) ? m[1] + ' casing' : m[1], env);      // "the 7 shoe": a listed size
            if (sr.err || (sr.text && !STR_WORDS.test(sr.text))) return null;
        }
        var d = _depth1(m[3], env); if (d.err) return bare ? null : d;
        var k = top ? 'liner' : _kindOfText((sr && sr.text) || ''), a = { kind: k === 'casing' ? 'production' : k, plain: k === 'casing', size_in: sr ? sr.size_in : null, wt_ppf: null, grade: null,
                  top_ft: top ? d.md : null, md: top ? null : d.md, hole_in: null, assumed: d.assumed, notes: [], end: top ? 'top' : 'shoe' };
        if (O.opts.length) a.opts = _optsArgs(O.opts);
        return _cmd('casing', a);
    }
    // "SPEC to DEPTH": another section of the current string (a second weight, a smaller size)
    function _kSpecTo(s, lc, env) {
        var O = _opts(s, env); if (O.err) return O;
        var m = /^(.+?)\s+to\s+(.+)$/i.exec(O.head);
        if (!m) return null;
        var words = m[1].split(' '), sz = _splitSize(words);
        if (sz.size === null || sz.at !== 0) return null;
        var sp = _spec(words, env, {});
        if (sp.err) return sp;
        if (sp.rest.filter(function (w) { return !_own(FILLER, w.toLowerCase()); }).length) return null;
        var d = _depth1(m[2], env); if (d.err) return d;
        var a = { md: d.md, size_in: sp.size_in, wt_ppf: sp.wt_ppf, grade: sp.grade, assumed: d.assumed, notes: sp.notes };
        if (O.opts.length) a.opts = _optsArgs(O.opts);
        return _cmd('section', a);
    }
    // perforations: "perforate D1 to D2 [and D3 to D4] [N spf] [N deg] [open|squeezed|planned]"
    function _kPerf(s, lc, env) {
        var O = _opts(s, env); if (O.err) return O;
        var m = /^(?:perforate|perforation|perforations|perfs?|add perforations?|shoot)\s+(?:from\s+|at\s+)?(.+)$/i.exec(O.head);
        if (!m) return null;
        var body = (' ' + m[1] + ' ').replace(/\(\s*([^()]*?)\s*\)/g, ' $1 '), spf = null, phase = null, status = null, mm;
        if ((mm = /\s([\d.,]+)\s*(spf|shots per foot|shots\/ft|spm|shots per metre|shots per meter|shots\/m)(?=[\s,])/i.exec(body))) { var v1 = _value('spf', 'num', mm[1] + ' ' + mm[2], env); if (v1.err) return v1; spf = v1.v; body = body.replace(mm[0], ' '); }
        if ((mm = /\s([\d.,]+)\s*(deg|degrees?|\u00b0)(?:\s+phas(?:ed|ing))?(?=[\s,])/i.exec(body))) { var v2 = _value('phase', 'num', mm[1], env); if (v2.err) return v2; phase = v2.v; body = body.replace(mm[0], ' '); }
        if ((mm = /\s(open|squeezed|planned)(?=\s*$)/i.exec(body))) { status = PSTATUS[mm[1].toLowerCase()]; body = body.replace(mm[0], ' '); }
        if ((mm = /\d\s*(?:m|ft|feet|metres?|meters?)?[\s,]+(closed|shut|sealed|abandoned|plugged|isolated)\s*$/i.exec(body))) return _err('BAD_KIND', 'A perforation is open, squeezed or planned, not ' + mm[1].toLowerCase() + '. Write one of these words at the end, for example: perforate ' + (_metric(env) ? '3050 to 3080 m' : '9850 to 9900 ft') + ' squeezed.');
        body = body.replace(/(?:\s*,)+\s*$/, ' ').replace(/,(?:\s*,)+/g, ',');      // the comma before "12 spf"
        var parts = body.trim().split(/\s+and\s+|,\s+/i), ivals = [], toks = [], i;
        for (i = 0; i < parts.length; i++) {
            var pm = /^(.+?)\s*(?:\bto\b|-)\s*(.+)$/i.exec(parts[i].trim());
            if (!pm) return _err('NO_DEPTH', 'Give each interval as top to bottom, for example: perforate 3050 to 3080 m.');
            var a = _depthToken(pm[1], env), b = _depthToken(pm[2], env);
            if (a.err) return a; if (b.err) return b;
            if (a.ref === 'tvd' || b.ref === 'tvd') return _err('BAD_UNIT', 'Give perforation depths as measured depths.');
            toks.push([a, b]);
        }
        var assumed = null, F = _F();
        function unitOf(i, k) {
            var w = toks[i][k].w || toks[i][1 - k].w, j;
            for (j = i + 1; !w && j < toks.length; j++) w = toks[j][0].w || toks[j][1].w;
            for (j = i - 1; !w && j >= 0; j--) w = toks[j][0].w || toks[j][1].w;
            if (!w) { w = F.unitWord(_metric(env) ? 'm' : 'ft'); assumed = w.unit; }
            return w;
        }
        for (i = 0; i < toks.length; i++) {
            var t0 = unitOf(i, 0).toCanon(toks[i][0].n), t1 = unitOf(i, 1).toCanon(toks[i][1].n);
            if (!_fin(t0) || !_fin(t1) || t0 < 0 || t1 < 0 || t0 > MAX_DEPTH_FT || t1 > MAX_DEPTH_FT) return _err('OUT_OF_RANGE', 'A depth is between 0 and ' + _view(env).depth(MAX_DEPTH_FT) + '.');
            ivals.push([t0, t1]);
        }
        var a2 = { ivals: ivals, spf: spf, phase: phase, status: status, assumed: assumed };
        if (O.opts.length) a2.opts = _optsArgs(O.opts);
        return _cmd('perf', a2);
    }
    function _rock(text) {
        var L = _L(), t = String(text || '').toLowerCase().trim(), rocks = (L && Array.isArray(L.ROCKS)) ? L.ROCKS : [];
        for (var i = 0; i < rocks.length; i++) if (rocks[i] && (String(rocks[i].key).toLowerCase() === t || String(rocks[i].name || '').toLowerCase() === t)) return rocks[i].key;
        return null;
    }
    // formations: "formation NAME at|from DEPTH [to DEPTH] [ROCK | rock ROCK]"; also "top NAME at …" (asks when NAME at … is an item)
    function _kForm(s, lc, env) {
        var O = _opts(s, env); if (O.err) return O;
        var m = /^(formation|top)\s+(.+)$/i.exec(O.head), viaTop;
        if (!m) return null;
        viaTop = m[1].toLowerCase() === 'top';
        if (viaTop && /^of\s/i.test(m[2])) return null;
        var body = m[2], mm = /^("(?:[^"]|"")*")\s+(?:at|from|@)\s*(.+)$/i.exec(body) || /^(.*?)\s+(?:at|from|@)\s+(.+)$/i.exec(body) || /^(.*?)\s*@\s*(.+)$/.exec(body);
        if (!viaTop && /^(?:at|from|@)(?:\s|\d|$)/i.test(body)) return _err('UNKNOWN_ITEM', 'Name the formation, for example: formation Example sand at ' + (_metric(env) ? '3040 m.' : '10000 ft.'));
        if (!mm) return viaTop ? null : _err('NO_DEPTH', 'Say where the formation starts, for example: formation Example sand at ' + (_metric(env) ? '3040 m.' : '10000 ft.'));
        var name = _unq(mm[1].trim()), rest = mm[2].trim(), rock = null, bot = null, as = null;
        // "formation top Dover", "Dover top", "tops: Dover", "Tuff:": the word top goes with the depth; a name in quote marks, or with a capital Top in front, keeps it
        if (!viaTop && !/^"/.test(mm[1].trim())) name = name.replace(/^tops?\s*:\s*/i, '').replace(/^tops?\s+(?:of\s+(?:the\s+)?)?(?=\S)/, '').replace(/\s+tops?$/i, '').replace(/[\s=:~-]+$/, '');
        if (!name || (!/^"/.test(mm[1].trim()) && /^(?:tops?|base|bottom)$/i.test(name))) return _err('UNKNOWN_ITEM', 'Name the formation, for example: formation Cap shale at ' + (_metric(env) ? '2950 m.' : '9400 ft.'));
        // "top packer at D": the uppermost packer, or a formation of that name
        if (viaTop && !/^"/.test(mm[1].trim()) && _exactItem(name, env)) return _err('AMBIGUOUS', 'Is this the uppermost ' + name.slice(0, 40) + ', or the top of a formation? For the item write: upper ' + name.slice(0, 40) + ' at ' + rest + '. For a formation write: formation ' + name.slice(0, 40) + ' at ' + rest + '.');
        // "formation Base Cap shale at D": the base of a layer that is drawn, not a new one that starts there (flow2-1)
        var bs = viaTop || /^"/.test(mm[1].trim()) ? null : /^(?:base|bottom)\s+(of\s+)?(?:the\s+)?(.+)$/i.exec(name), bf = bs && env && env.model && Array.isArray(env.model.forms) ? env.model.forms.filter(function (f) { return String(f.name).toLowerCase() === bs[2].toLowerCase(); })[0] : null;
        if (bs && (bs[1] || bf || /^b/.test(name))) {
            var be = _err('AMBIGUOUS', 'Is this the base of ' + bs[2].slice(0, 40) + '? Then ' + (bf ? 'write: move base of ' + bf.name + ' to ' + rest : 'give its top and its base in one line, for example: formation ' + bs[2].slice(0, 40) + ' from ' + (_metric(env) ? '2880 m to 2990 m' : '9400 ft to 9800 ft')) + '. If ' + _q(name) + ' is the name of a formation that starts there, put it in quote marks: formation "' + name.replace(/"/g, '""').slice(0, 60) + '" at ' + rest + '.');
            be.err.name = true; return be;
        }
        var rm = /^(.*?)\s+rock\s+(.+)$/i.exec(rest);
        if (rm) { rock = _rock(rm[2]) || _unq(rm[2]).slice(0, 24); rest = rm[1]; }
        else {
            var tail = /^(.*?\d[^a-z]*?(?:\s*(?:m|ft|feet|metres?|meters?|mtrs?|'))?)\s+([a-z][a-z ]*)$/i.exec(rest);
            if (tail && _rock(tail[2])) { rock = _rock(tail[2]); rest = tail[1]; }
        }
        var tm = /^(.*?)\s+to\s+(.+)$/i.exec(rest), d;
        if (tm) { d = _depths(tm[1] + ' and ' + tm[2], env); if (d.err) return d; if (d.mds.length !== 2) return _err('BAD_NUMBER', 'Give the top and the bottom.'); bot = d.mds[1]; }
        else { d = _depths(rest, env); if (d.err) return d; if (d.mds.length !== 1) return _err('BAD_NUMBER', 'A formation starts at one depth; give its bottom with "to".'); }
        as = d.assumed;
        var a = { name: name.slice(0, 80), top_ft: d.mds[0], bot_ft: bot, rock: rock || '', assumed: as };
        if (O.opts.length) a.opts = _optsArgs(O.opts);
        var c = _cmd('form', a);
        if (viaTop) c.asks = true;
        return c;
    }
    // plugs and PBTD: "bridge plug at D", "cement plug from D to D", "pbtd D"
    function _kPlug(s, lc, env) {
        var O = _opts(s, env); if (O.err) return O;
        var words = Object.keys(PLUG_WORD).sort(function (a, b) { return b.length - a.length; }).join('|');
        var m = new RegExp('^(?:(?:set|add|place|put)\\s+)?(?:(?:a|an|the)\\s+)?(' + words + ')(?:\\s+(?:in the well|in the hole))?\\s+(?:at\\s+|from\\s+|@\\s*)?([-+\\u2212.]?\\d.*)$', 'i').exec(O.head);
        if (!m) return null;
        if (/\son\s+(?:the\s+)?\S/i.test(' ' + m[2] + ' ') && !/\s(?:in the well|in the hole)$/i.test(O.head)) return null;      // "on <string>": a row of that string
        var rl = /^(\d.*?)\s+(above|below)\s+(.+)$/i.exec(m[2]);
        if (rl) return _err('NO_DEPTH', 'A plug in the well takes its own depth, not a distance from something else. Write its depth, for example: ' + m[1].toLowerCase() + ' in the well' + _exAt(env) + '.');
        var body = m[2].replace(/\s+(?:in the well|in the hole)$/i, ''), tm = /^(.*?)\s+to\s+(.+)$/i.exec(body), d, top, bot = null;
        if (tm) { d = _depths(tm[1] + ' and ' + tm[2], env); if (d.err) return d; if (d.mds.length !== 2) return _err('BAD_NUMBER', 'Give the top and the bottom.'); top = d.mds[0]; bot = d.mds[1]; }
        else { d = _depths(body, env); if (d.err) return d; if (d.mds.length !== 1) return _err('BAD_NUMBER', 'Give the plug top, and its bottom with "to".'); top = d.mds[0]; }
        var a = { kind: PLUG_WORD[m[1].toLowerCase()], top_ft: top, bot_ft: bot, assumed: d.assumed, inWell: /\s(?:in the well|in the hole)\b/i.test(O.head) };
        if (O.opts.length) a.opts = _optsArgs(O.opts);
        var c = _cmd('plug', a);
        c.asks = !a.inWell;
        return c;
    }
    function _kMark(s, lc, env) {
        var O = _opts(s, env); if (O.err) return O;
        var m = /^(?:add\s+)?(?:a\s+)?(?:reference\s+)?mark(?:\s+("(?:[^"]|"")*"|(?!").*?))?\s+(?:at|@)\s*(.+)$/i.exec(O.head);
        // a mark is at a depth, not against another thing (review L5V-7)
        if (/^(?:add\s+)?(?:a\s+)?(?:reference\s+)?mark\s/i.test(O.head) && /\s(?:above|below|under|over)\s+\S/i.test(O.head) && (!m || /\s(?:above|below|under|over)\s/i.test(' ' + m[2])))
            return _err('NO_DEPTH', 'A mark is put at a depth, not above or below something: say mark, its name, at and the depth, for example: mark Gauge at 2500 ' + (_metric(env) ? 'm' : 'ft') + '.');
        if (!m) return null;
        var d = _depths(m[2], env); if (d.err) return d;
        if (d.mds.length !== 1) return _err('BAD_NUMBER', 'A mark is at one depth.');
        var a = { name: m[1] ? _unq(m[1]).slice(0, 80) : '', md: d.mds[0], assumed: d.assumed };
        if (O.opts.length) a.opts = _optsArgs(O.opts);
        return _cmd('mark', a);
    }
    function _kLine(s, lc, env) {
        var O = _opts(s, env); if (O.err) return O;
        var m = /^(?:add\s+|run\s+)?(?:(?:a|an|the)\s+)?(control|hydraulic(?: control)?|electric(?:al)?|power|esp|chemical injection|chemical|capillary|injection|fibre-optic|fiber-optic|fibre|fiber|optical)?\s*(line|cable)(?:\s+("(?:[^"]|"")*"))?\s+(?:down\s+)?to\s+(.+?)(?:\s+(?:on\s+the\s+|on\s+)?(left|right)(?:\s+side)?)?$/i.exec(O.head);
        if (!m || /\sat\s|@/.test(' ' + O.head + ' ')) return null;
        var kw = (m[1] || '').toLowerCase().replace(/ control$/, '').replace(/^electrical$/, 'electric'), kind = kw ? (LINE_KIND[kw] || (kw === 'esp' ? 'elec' : null)) : (m[2].toLowerCase() === 'cable' ? 'elec' : 'hyd');
        var to = _refParse(m[4], env); if (to.err) return to;
        var a = { kind: kind, ref: to, side: m[5] ? SIDES[m[5].toLowerCase()] : null, name: m[3] ? _unq(m[3]).slice(0, 80) : '', said: !!m[1] };
        if (O.opts.length) a.opts = _optsArgs(O.opts);
        return _cmd('line', a);
    }
    // joints and runs: "N jts [of SPEC] above|below REF", "add N joints [of SPEC]", "add joints L1, L2 … UNIT", "add LENGTH of [SPEC] PIPE [above|below REF]"
    function _kJoints(s, lc, env) {
        var O = _opts(s, env); if (O.err) return O;
        var h = O.head, m, where = null, ref = null, add = /^add\s+/i.test(h);
        h = h.replace(/^add\s+/i, '');
        if ((m = /^(.*?)\s+(above|below)\s+(.+)$/i.exec(h))) { where = m[2].toLowerCase(); ref = _refParse(m[3], env); if (ref.err) return ref; h = m[1]; }
        else if ((m = /^(.*?)\s+(?:at the|to the)\s+(bottom|top|end)$/i.exec(h))) { where = m[2].toLowerCase() === 'top' ? 'above' : 'below'; ref = { t: m[2].toLowerCase() === 'top' ? 'top' : 'bottom' }; h = m[1]; }
        var a;
        if ((m = /^(\d{1,4})\s+(?:jts|joints|jt|joint)(?:\s+of\s+(.+))?$/i.exec(h))) {
            if (!add && !where) return null;
            var n = _int(m[1], 1, 'joints'); if (n.err) return n;
            // "3 joints of 9.6 m", "3 joints of 9.6 m 2-7/8" tubing": the length of one joint
            var jm = m[2] ? /^([-+\u2212]?(?:\d|[.,]\d)[\d.,]*\s*(?:m|ft|feet|metres?|meters?|'))(?:\s+(?:of\s+)?(.+))?$/i.exec(m[2]) : null, jl = null;
            if (jm) { jl = _length(jm[1], env, 'joint length'); if (jl.err) return jl; m[2] = jm[2] || ''; }
            var sp = m[2] ? _spec(m[2].split(' '), env, {}) : { size_in: null, wt_ppf: null, grade: null, rest: [], notes: [] };
            if (sp.err) return sp;
            var kind = null;
            if (sp.rest.length) { var it = _item(sp.rest.join(' '), env, {}); if (it.err) return it; var e = _L().entry(it.key); if (!e || !e.pipe) return _err('UNKNOWN_ITEM', _q(it.typed) + ' is not a pipe: joints are of tubing, casing or another pipe.'); kind = it.key; }
            a = { n: n.n, where: where || 'below', ref: ref, kind: kind, size_in: sp.size_in, wt_ppf: sp.wt_ppf, grade: sp.grade, notes: sp.notes };
            // on a count of joints ", length 9.6 m" is the length of one joint
            O.opts.forEach(function (o) { if (o.f === 'len') o.f = 'jt'; });
            if (jl) O.opts.push({ f: 'jt', v: jl.v, assumed: jl.assumed });
        } else if ((m = /^(?:measured\s+)?(?:joints|jts)\s+(?:of\s+)?(.+?)(?:\s+of\s+(.+))?$/i.exec(h)) && add) {
            var J = readJoints(m[1], { metric: _metric(env), dc: _F().dc(), typed: true });
            if (!J.ok) return _err((J.issues[0] && J.issues[0].code) || 'BAD_NUMBER', (J.issues[0] && J.issues[0].text) || 'The joint lengths could not be read.');
            var sp2 = m[2] ? _spec(m[2].split(' '), env, {}) : { size_in: null, wt_ppf: null, grade: null, rest: [], notes: [] };
            if (sp2.err) return sp2;
            var kind2 = null;
            if (sp2.rest.length) { var it2 = _item(sp2.rest.join(' '), env, {}); if (it2.err) return it2; var e2 = _L().entry(it2.key); if (!e2 || !e2.pipe) return _err('UNKNOWN_ITEM', _q(it2.typed) + ' is not a pipe.'); kind2 = it2.key; }
            a = { lens: J.lens_ft, assumed: J.assumed, where: where || 'below', ref: ref, kind: kind2, size_in: sp2.size_in, wt_ppf: sp2.wt_ppf, grade: sp2.grade, notes: sp2.notes };
        } else if ((m = /^(.+?)\s+of\s+(.+)$/i.exec(h)) && add) {
            var len = _length(m[1], env, 'length');
            if (len.err) return NUM_HEAD.test(_norm(m[1])) ? len : null;
            var it3 = _item(m[2], env, {}); if (it3.err) return it3;
            var e3 = _L().entry(it3.key);
            if (!e3 || !e3.pipe) return _err('UNKNOWN_ITEM', _q(it3.typed) + ' is not a pipe: add a length of tubing, casing or another pipe; place a tool at a depth.');
            a = { len_ft: len.v, assumed: len.assumed, where: where || 'below', ref: ref, key: it3.key, how: it3.how, typed: it3.typed, size_in: it3.size_in, wt_ppf: it3.wt_ppf, grade: it3.grade, notes: it3.notes };
            if (it3.literal) a.literal = true;
            if (O.opts.length) a.opts = _optsArgs(O.opts);
            return _cmd('addRun', a);
        } else return null;
        if (O.opts.length) a.opts = _optsArgs(O.opts);
        return _cmd('joints', a);
    }
    // setters: "set|change FIELD [of REF] to VALUE", "FIELD [of REF] VALUE" (the selection when no REF is named)
    function _kSet(s, lc, env) {
        var nm = /^(?:re)?name\s+((?:the|row|rows|packer|string)\s.+?|\S.*?)\s+(?:to|as)\s+(.+)$/i.exec(s);      // "rename REF to NAME", "name REF as NAME"
        if (nm && (/^rename\s/i.test(s) || /^(?:the|row)\s/i.test(nm[1]))) {
            var nr = _refs(nm[1], env); if (nr.err) return nr;
            var nv = _value('name', 'text', nm[2], env, null, true); if (nv.err) return nv;
            return _cmd('set', { refs: nr.refs, f: 'name', v: nv.v, word: 'name' });
        }
        if (/^rename\s/i.test(s)) return _err('NO_TARGET', 'Say which and the new name with "to": rename the packer to Test packer.');
        var m = /^(?:set|change|make)\s+(?:the\s+)?(.+)$/i.exec(s), body = m ? m[1] : s, verb = !!m;
        var fa = _fieldAt(body);
        if (!fa) return null;
        var rest = fa.rest, ref = null, val, mm;
        if ((mm = /^of\s+(.+?)\s+(?:to|=)\s+(.+)$/i.exec(rest)) || (mm = /^of\s+(.+?)\s+is\s+(.+)$/i.exec(rest))) { ref = _refs(mm[1], env); if (ref.err) return ref; val = mm[2]; }
        else if ((mm = /^(?:to|=|is)\s+(.+)$/i.exec(rest))) val = mm[1];
        else if (/^of\s/i.test(rest)) return _err('NO_TARGET', 'Say the new value with "to": set ' + fa.word + ' of row 2 to …');
        else val = rest;
        if (!verb && !ref && val === '') return null;
        var v = _value(fa.f, fa.type, val, env, fa.word, !!mm);
        // without a verb, a value that does not read and does not start with a number is not a setter ("pressure gauge at 2400 ft")
        if (v.err && !v.err.keep && !verb && !ref && !/^[-+\u2212]?[\d.,]/.test(_unq(val))) return null;
        if (v.err) return v;
        var a = { refs: ref ? ref.refs : null, f: fa.f, v: v.v, word: fa.word };
        if (!verb && !ref && fa.type === 'text' && /^the\s+\S/i.test(val)) a.the = true;      // "name the nipple Seat nipple": plan() asks when that is a row
        if (v.assumed) a.assumed = v.assumed;
        if (v.approx) a.approx = true;
        if (v.count) a.count = true;
        if (v.surf) a.surf = true;
        if (v.z && (v.z.how === 'listed' || v.z.how === 'assumed')) a.z = { how: v.z.how, typed: v.z.typed, unit: v.z.unit };
        return _cmd('set', a);
    }
    var KEYWORDS = [_kView, _kSheet, _kInfo, _kModel, _kTail, _kSpace, _kDelete, _kIval, _kMove, _kReplace, _kDup, _kSelect, _kGroup, _kOpenHole, _kTd, _kToc, _kState,
                    _kTubing, _kCasing, _kSpecTo, _kPerf, _kForm, _kPlug, _kMark, _kLine, _kJoints, _kSet];

    var RESERVED = { top: 'For a formation say: formation Example sand at 3040 m.', base: 'For a formation say: formation Example sand at 3040 m to 3100 m.',
                     bottom: 'To move the bottom of the string say: tubing to 3000 m.', td: 'For the total depth say: td 3300 m.', pbtd: 'Say: pbtd 3170 m.',
                     row: 'To move a row say: move row 3 to 2500 m.', rows: 'To move a row say: move row 3 to 2500 m.', formation: 'Name it: formation Example sand at 3040 m.',
                     mark: 'Name it: mark Top of zone at 3000 m.', perforation: 'Say: perforate 3050 to 3080 m.', perforations: 'Say: perforate 3050 to 3080 m.',
                     perfs: 'Say: perforate 3050 to 3080 m.', plug: 'Say which plug: bridge plug in the well at 3100 m.', line: 'A line ends on a row: control line to row 2.',
                     cable: 'A cable ends on a row: electric cable to row 2.', datum: 'Say: datum rkb 25 m.', string: 'Say: tubing to 3000 m.' };
    function _exAt(env) { return _metric(env) ? ' at 2500 m' : ' at 8000 ft'; }      // an example depth in the unit of the page (flow1-8)
    // placement: [verb] ITEM … at|@ DEPTHS [on STRING] | ITEM [DIST] above|below REF | ITEM DEPTH-WITH-UNIT  → {cmd|err, exact} | null
    function _lastAt(s) {      // the last " at " or "@" (the item phrase is before it)
        var re = /\s+at(?=\s|$)|\s*@/gi, m, last = null;
        while ((m = re.exec(s))) last = { i: m.index, end: m.index + m[0].length };
        return last;
    }
    var LENGTHY = { pup: 1, blast: 1, perfpup: 1, markerjt: 1, landjt: 1, gunspacer: 1, flowcpl: 1, anchorpipe: 1 };      // items that are named by their length
    function _placement(s, lc, env) {
        var O = _opts(s, env);
        if (O.err) return null;
        var v = PLACE_VERB.exec(O.head), body = v ? v[1] : O.head, on = null, m, it, d;
        var onm = /^(.*\S)\s+on\s+(?:the\s+)?(.+)$/i.exec(body);
        if (onm && !/\b(?:above|below)\b/i.test(onm[2]) && (/\b(?:string|casing|liner|tubing|tie-?back|conductor)$/i.test(onm[2]) || /^string\s+\d{1,2}$/i.test(onm[2]))) { on = _strRef(onm[2], env); if (on.err) return { err: on.err }; body = onm[1]; }
        var shape = null, at = _lastAt(body);
        if (at) shape = 'at';
        else if ((m = /^(.*?)\s+(above|below)\s+(.+)$/i.exec(body))) shape = 'rel';
        else if ((m = /^(.*?\S)\s+([-+\u2212]?(?:\d|[.,]\d)(?:[\d.,]|[ ](?=\d))*\s*(?:m|ft|feet|foot|metres?|meters?|mtrs?|'))(?:\s+(md|tvd))?$/i.exec(body))) shape = 'bare';
        if (!shape) return null;
        // "pup of 6 ft above the packer": the length of the item, right above it, never a distance (type1-7)
        var headT = shape === 'at' ? body.slice(0, at.i) : m[1], ofm = /^(.*\S)\s+(?:of|with\s+(?:a\s+)?length(?:\s+of)?)\s+((?:\d|[.,]\d)[\d.,]*)\s*(m|ft|feet|foot|metres?|meters?|mtrs?|')?$/i.exec(headT);
        if (ofm) ofm[1] = ofm[1].replace(/\s+with\s+(?:a\s+)?length$/i, '');
        if (ofm && !/^(?:add\s+)?\d+\s+(?:jts?|joints?)$/i.test(ofm[1]) && !_item(ofm[1], env, {}).err) {
            if (!ofm[3]) return _err('BAD_UNIT', 'What is ' + _q(ofm[2]) + '? For a length write its unit: ' + _q(ofm[1] + ' of ' + ofm[2] + (_metric(env) ? ' m' : ' ft') + s.slice(s.indexOf(headT) + headT.length), 80) + '.');
            headT = ofm[2] + ' ' + ofm[3] + ' ' + ofm[1];
            if (shape === 'at') { body = headT + body.slice(at.i); at = _lastAt(body); } else m[1] = headT;
        }
        // "packer A at ...", "packer #2 above ...", "upper packer at ...": the letter, the number or the place is a part of its name (type3-9)
        var lab = _lettered(headT, env, shape === 'bare'), nameNote = null;
        if (lab) {
            if (shape === 'at') { body = lab.head + body.slice(at.i); at = _lastAt(body); } else m[1] = lab.head;
            headT = lab.head;
            if (!O.opts.some(function (x) { return x.f === 'name'; })) { O.opts.push({ f: 'name', v: lab.name, word: 'name' }); nameNote = 'It is called ' + lab.name + '.'; }
        }
        var res, exact = false;
        if (shape === 'at' && !on) {
            var onx = /^(.*\d\s*(?:m|ft|feet|foot|metres?|meters?|mtrs?|')?(?:\s+(?:md|tvd))?)\s+on\s+(?:the\s+)?([a-z][a-z0-9 \-]*)$/i.exec(body.slice(at.end));
            if (onx) { on = _strRef(onx[2], env); if (on.err) return { err: on.err }; body = body.slice(0, at.end) + ' ' + onx[1]; at = _lastAt(body); }
        }
        if (shape === 'at') {
            // a command word alone before "at" is never read as the start of a catalogue name ("top at 2400 ft")
            var head0 = _norm(body.slice(0, at.i)).toLowerCase().replace(/^(?:the|a|an)\s+/, '');
            if (_own(RESERVED, head0) && !_best(_find(head0)).some(function (h) { return h.how === 'exact'; })) return _err('UNKNOWN_VERB', _q(head0) + ' is a command word, not an item. ' + RESERVED[head0]);
            it = _item(body.slice(0, at.i), env, {});
            if (it.err) return it;
            exact = it.how === 'exact' && !it.literal;
            d = _depths(body.slice(at.end), env);
            if (d.err) return { err: d.err, exact: exact };
            res = _cmd('place', _placeArgs(it, d.mds, d.assumed, on, O.opts));
        } else if (shape === 'rel') {
            if (/^(?:add\s+)?[-+\u2212]?(?:\d|[.,]\d)[\d.,]*\s*[a-z']*\s+of\s/i.test(m[1])) return null;      // "add 20 m of tubing below …": a run (_kJoints)
            var head = m[1], dist = 0, dAs = null, dm = /^(.*\S)\s+([-+\u2212]?(?:\d|[.,]\d)[\d.,]*\s*(?:m|ft|feet|foot|metres?|meters?|mtrs?|')?)$/i.exec(head);
            if (dm && /\d/.test(dm[2]) && !_splitSize(dm[1].split(' ').concat([dm[2]])).size) {
                var dl = _length(dm[2], env, 'distance');
                if (dl.err) return dl;
                dist = dl.v; dAs = dl.assumed; head = dm[1];
            }
            it = _item(head, env, {});
            if (it.err) return it;
            exact = it.how === 'exact' && !it.literal;
            // the number beside a pup joint is nearly always its length, not a distance: asked, with both lines (type2-11)
            if (dist > 0 && LENGTHY[it.key] && it.len_ft === null && !O.opts.some(function (x) { return x.f === 'len'; })) {
                var dT = _norm(dm[2]).replace(/\s*$/, '') + (dAs ? (_metric(env) ? ' m' : ' ft') : ''), side = m[2].toLowerCase() + ' ' + m[3], vb = v && !/^set/i.test(O.head) ? O.head.split(' ')[0] + ' ' : '';
                return _err('AMBIGUOUS', 'Is ' + _q(dT) + ' the length, or the distance? For its length write: ' + vb + dT + ' ' + head + ' ' + side + '. For the distance write the length too: ' + vb + head + ' ' + dT + ' ' + side + ', length ' + (_metric(env) ? '3 m' : '10 ft') + '.');
            }
            // "flow coupling above and below the nipple": two of them
            var both = /^and\s+(above|below)\s+(.+)$/i.exec(m[3]);
            if (both) return _err('UNKNOWN_VERB', _noTags('Write one line for each: ' + m[1] + ' ' + m[2].toLowerCase() + ' ' + both[2] + '; ' + m[1] + ' ' + both[1].toLowerCase() + ' ' + both[2] + '.'));
            var ref = _refParse(m[3], env);
            if (ref.err) return { err: ref.err, exact: exact };
            var a = _placeArgs(it, [], null, on, O.opts);
            delete a.mds;
            a.where = m[2].toLowerCase(); a.dist_ft = dist; a.ref = ref; a.assumed = dAs;
            res = _cmd('placeRef', a);
        } else {
            it = _item(m[1], env, {});
            if (it.err) return null;
            exact = it.how === 'exact' && !it.literal;
            var e = _L().entry(it.key);
            if (e && e.pipe) return { err: { code: 'AMBIGUOUS', text: _clip('Say ' + _q(m[1] + ' to ' + m[2], 60) + ' to run the string down to that depth, or ' + _q(m[1] + ' at ' + m[2], 60) + ' to put a run of it at that depth.'), candidates: [] }, exact: exact };
            d = _depths(m[2] + (m[3] ? ' ' + m[3] : ''), env);
            if (d.err) return { err: d.err, exact: exact };
            res = _cmd('place', _placeArgs(it, d.mds, d.assumed, on, O.opts));
        }
        if (nameNote) res.cmd.args.notes = (res.cmd.args.notes || []).concat([nameNote]);
        res.exact = exact;
        return res;
    }
    function _lettered(t, env, bare) {      // → {head, name} | null; bare = no word at before the depth: "lower packer 20 ft" is a move
        var s = _norm(t).replace(/^(?:the|a|an)\s+/i, ''), tail = '', dm = /^(.*\S)(\s+\d[\d.,]*\s*(?:m|ft|feet|metres?|meters?|'))$/i.exec(s), m, it, e;
        if (dm) { s = dm[1]; tail = dm[2]; }
        if (!(m = /^(.*\S)\s+(?:(?:#\s?|no\.?\s*|nr\.?\s*)(\d{1,2})|([A-Z]|[b-h]))$/.exec(s))) { m = /^(upper|lower|middle|first|second|third|fourth|main|backup|1st|2nd|3rd|4th)\s+(?!(?:the|a|an|it|row)\s)(.+)$/i.exec(s); if (m && bare && /^lower$/i.test(m[1])) return null; if (m) m = [m[0], m[2], null, null, m[1]]; }
        if (!m || (m[3] !== 'A' && _exactItem(s, env))) return null;
        it = _item(m[1], env, {}); e = it.err || it.how !== 'exact' || it.literal ? null : _L().entry(it.key);
        if (!e || e.pipe || !(e.roles || []).length) return null;
        return { head: m[1] + tail, name: m[4] ? _cap(m[4].toLowerCase()) + ' ' + e.name.charAt(0).toLowerCase() + e.name.slice(1) : e.name + ' ' + (m[2] || m[3].toUpperCase()) };
    }
    function _placeArgs(it, mds, assumed, on, opts) {
        var a = { key: it.key, mds: mds, size_in: it.size_in, assumed: assumed, how: it.how, typed: it.typed };
        if (it.sizeHow === 'listed') a.sizeHow = 'listed';
        if (it.wt_ppf !== null && it.wt_ppf !== undefined) a.wt_ppf = it.wt_ppf;
        if (it.grade) a.grade = it.grade;
        if (it.len_ft !== null && it.len_ft !== undefined) a.len_ft = it.len_ft;
        if (it.notes && it.notes.length) a.notes = it.notes.slice();
        if (it.literal) a.literal = true;
        if (on) a.on = on;
        if (opts && opts.length) a.opts = _optsArgs(opts);
        return a;
    }
    // a line that reads both as a command and as an exact catalogue item placed at a depth: ask which
    function _bothWays(s, P, K) {
        var L = _L(), e = L ? L.entry(P.cmd.args.key) : null, nm = e ? e.name : P.cmd.args.key;
        var say = K.cmd.op === 'form' ? 'formation ' + K.cmd.args.name + ' at …' : 'plug in the well: ' + (PLUG_SAY[K.cmd.args.kind] || 'plug') + ' in the well at …';
        return _err('AMBIGUOUS', _q(s, 60) + ' reads two ways: the catalogue item ' + nm + ', or a ' + (K.cmd.op === 'form' ? 'formation top' : 'plug in the well') + '. Say "add ' + P.cmd.args.typed + ' at …" for the item, or "' + say + '".', [P.cmd.args.key]);
    }
    // a line with a string word that did not read: the forms that work
    function _strHint(s, env) {
        if (!/(?:^|\s)(?:casing|csg|liner|conductor|tie-?back|tubing|tbg|drill ?pipe)(?:\s|$)/i.test(s)) return null;
        var m = _metric(env);
        // words that are no part of the grammar are named (type1-14)
        var head = _words(s).split(/,\s|\s(?:from|to|at|in)\s/i)[0], sp = _spec(head.split(' '), env, {}), left = sp.err ? [] : sp.rest.filter(function (w) { return !_own(FILLER, w.toLowerCase()) && !/^(?:casing|csg|liner|conductor|tie-?back|tie|back|tubing|tbg|drill|pipe|drillpipe|string|surface|intermediate|production|slotted|long|short|work|run|set|add|install|hang|test|new|another)$/i.test(w); });
        if (left.length && left.length < 4 && head !== s) return 'I did not understand ' + left.map(function (w) { return _q(w, 24); }).join(', ') + ' in this line about a string.' + (left.length === 1 && /^(?:[A-Z][A-Z0-9/-]+|[a-z][a-z/-]*\d[a-z0-9/-]*|btc|ltc|stc|eue|nue|premium)$/.test(left[0]) ? ' If it is the connection, write it at the end after a comma: connection ' + left[0] + '.' : ' Leave it out, or write it after a comma as a field.');
        if (/drill ?pipe/i.test(s)) return 'To draw a string of drill pipe say: ' + (m ? 'drill pipe 3-1/2" to 2700 m' : 'drill pipe 3-1/2" to 9000 ft') + '. To add a run of it to a string say: ' + (m ? 'add 100 m of drill pipe' : 'add 300 ft of drill pipe') + '.';
        return 'I could not read this line about a string. It can be written like: ' + (m ? '9-5/8" casing to 2600 m \u00b7 7" liner from 2500 to 3200 m \u00b7 tubing 3-1/2" to 3000 m' : '9-5/8" casing to 8500 ft \u00b7 7" liner from 8200 to 10500 ft \u00b7 tubing 3-1/2" to 9800 ft') + '.';
    }
    function _notYet() { return _err('UNKNOWN_VERB', 'I do not know this command. Try: ' + EXAMPLES.slice(0, 3).join(' \u00b7 ') + ' (the ? button lists them all).'); }
    // a tree, a wellhead, a preventer: no row of a string, so no depth is asked for
    function _surfErr(e) { return _err('UNKNOWN_ITEM', e.name + ' stands at the surface: it is not placed at a depth in a string. Choose it under Well, Surface equipment.'); }
    function _isSurf(e) { return !!e && Array.isArray(e.roles) && !e.roles.length && e.cat !== 'lines' && !/line|cable/i.test(e.name); }
    function _numIn(t) { return t.split(' ').some(function (w) { return ISNUM.test(w); }); }
    function _fallback(s, lc, env) {
        var verb = PLACE_VERB.exec(s), body = verb ? verb[1] : s, O = _opts(body, env);
        if (O.err) return O;
        var sfi = _item(O.head, env, {}), sfe = sfi.err ? null : _L().entry(sfi.key);
        if (sfi.how !== 'fuzzy' && _isSurf(sfe)) return _surfErr(sfe);
        // an item that can only end a string goes to its end; a hanger to its top (flow1-8)
        if (!sfi.err && sfi.how === 'exact' && sfe && sfe.end === 'bot' && (sfe.roles || []).indexOf('tubing') !== -1 && !_numIn(O.head)) { var eb = _one0(body.replace(O.head, O.head + ' below the bottom'), env); if (eb && eb.cmd) return eb; }
        if (!sfi.err && sfi.how === 'exact' && sfe && sfe.sym === 'hanger_tbg' && sfe.end === 'top' && !_numIn(O.head)) return _err('NO_DEPTH', 'Say where: ' + _q(s + ' at 0', 90) + (_metric(env) ? '' : '') + ' for the top of the well, or the depth of the wellhead.');
        if (verb && !(verb[0].toLowerCase().indexOf('set') === 0 && /\sto\s/i.test(' ' + body + ' '))) {
            var it0 = _item(O.head, env, {}), bt = /^(.+?)\s+between\s+/i.exec(O.head);
            if (bt && !_item(bt[1], env, {}).err) return _err('NO_DEPTH', 'An item goes to one place. Give its depth, or say above or below one thing: ' + bt[1] + _exAt(env) + ', or ' + bt[1] + ' below the packer.');
            if (it0.err && it0.err.code === 'BAD_NUMBER') return it0;
            if (it0.err && !_reads(s + _exAt(env), env)) return it0;
            return _err('NO_DEPTH', 'Say where, for example ' + _q(s + _exAt(env), 90) + '.');
        }
        if (!verb) {
            var words = O.head.split(' '), k = words.length;
            while (k > 0 && ISNUM.test(words[k - 1])) k--;
            if (k < words.length && k > 0 && _find(words.slice(0, k).join(' ')).length) return _err('BAD_NUMBER', 'The number ' + _q(words.slice(k).join(' ')) + ' was not used: to place it at a depth, write ' + _q(words.slice(0, k).join(' ') + ' at ' + words.slice(k).join(' ') + (_metric(env) ? ' m' : ' ft'), 60) + '.');
            if (_find(O.head).length) return _err('NO_DEPTH', 'Say where, for example ' + _q(s + (sfe && sfe.pipe ? _exAt(env).replace(' at ', ' to ') : _exAt(env)), 90) + '.');
        }
        return _notYet();
    }
    var TRAIL_VERB = /^(.*\S)\s+(delete|remove|duplicate|copy|select|add|insert|place|put)$/i, STRAY_END = /^(.*\S)\s+([-+\u2212]?(?:\d|[.,]\d)[\d.,]*)$/;
    var STRAY_NOUN = /(?:^|\s)(?:rows?|strings?|channels?|no|nr|number|#)$/i;      // "delete row 0": the number belongs to the word before it
    // ── a line that did not read, said another way ─────────────────────────────────────────────────────────────────
    // Only a refused line comes here, so no line that reads changes its meaning. Each rule turns one everyday form into the form of the grammar;
    // the preview then says in full what is done. strong = the rule is sure of the intent: its own refusal is the one worth showing
    var DTXT = "(\\d[\\d.,]*(?:\\s*(?:metres?|meters?|mtrs?|feet|foot|ft|m|'))?)", ENDREF = "(?:the\\s+)?(?:(?:top|bottom|end)(?:\\s+of\\s+(?:the\\s+)?(?:[a-z]+\\s+)?(?:string|tubing|tail ?pipe))?|(?:.+\\s)?shoe|(?:.+\\s)?liner top|td|total depth|pbtd|(?:top|base) of .+|mark .+)";
    var SPECW = '(?:\\d[\\d.,]*\\s*(?:#|lbs?\\/ft|ppf|kg\\/m))';
    function _re(t) { return new RegExp('^' + t + '$', 'i'); }
    var STRW = '(?:casing|csg|liner|conductor|tubing|tbg|string)';
    // short words of the field for whole ones; a line is only looked at this way after it did not read (plan section 17.9)
    var SHORT = [[/\bret\.?\s+(?=packer|pkr)/ig, 'retrievable '], [/\bperm\.?\s+(?=packer|pkr)/ig, 'permanent '], [/\bprod\.?\s+(?=packer|pkr|tubing|tbg|casing|csg)/ig, 'production '], [/\bdown ?hole safety valve\b|\bdhsv\b|\btubing[- ]retrievable (?:sub-?surface )?safety valve\b/ig, 'subsurface safety valve'], [/\bldg\.?\s+(?=nip)/ig, 'landing '], [/\bnip\b\.?/ig, 'nipple'], [/\bassy\b\.?/ig, 'assembly'], [/\bcplg\b\.?/ig, 'coupling'], [/\b(blast|pup|exp|perforated)\s+jt\b\.?/ig, '$1 joint'], [/\bexp\s+(?=joint)/ig, 'expansion '], [/\bperf\s+(?=pup)/ig, 'perforated '], [/\bcmt\b\.?/ig, 'cement'], [/\bsl\.\s*(?=sleeve)/ig, 'sliding '], [/\bchem\.?\s+inj\.?\s+/ig, 'chemical injection '], [/\bGL mandrel\b/ig, 'gas lift mandrel'], [/\bproduction\s+(?=(?:tubing|tbg)\b)/ig, '']];
    var ALTS = [
        [/^([^"]+)$/, function (m) { var t = m[1]; SHORT.forEach(function (q) { t = t.replace(q[0], q[1]); }); return t !== m[1] ? t : null; }, false],
        [/^([^"=]*[a-z][^"=]*?)\s*=\s*([^"=]+)$/i, function (m) { return m[1] + ' ' + m[2]; }, false],      // "TOC = 5220 ft"
        [/^([^"]*\d\s*(?:ft|m)(?:md|kb|rkb|mdrkb|brt|mdbrt)\b[^"]*)$/i, function (m) { return m[1].replace(/(\d)\s*(ft|m)(?:mdrkb|mdbrt|md|kb|rkb|brt)\b/ig, '$1 $2'); }, false],      // "750 mMD", "6970 ftKB"
        [/^(?:set|add|spot|place|pump)\s+((?:cement plug|cement retainer|sand fill|sand plug|fish)\s+(?!.*\blength\b).*\d.*)$/i, function (m) { return m[1]; }, false],
        [/^squeezed\s+(perforations?|perfs?)\s+([^"]*\d[^"]*)$/i, function (m) { return 'perforate ' + m[2] + ' squeezed'; }, false],
        // a list mark in front, a thousands comma, a size with a space, a colon behind the string, RKB behind a depth (type1-14)
        [/^(?:[-*\u2022\u00b7]|\(?\d{1,2}[.)])\s+([a-z\d].*)$/i, function (m) { return m[1]; }, false],
        [/^(?=.*(?:^|\s)\d{1,3}(?:,\d{3})+(?:\.\d+)?(?=$|\s|m\b|ft\b|'))(.*)$/i, function (m) { return _F().dc() || /"/.test(m[1].replace(/\d"/g, '')) ? null : m[1].replace(/(^|\s)(\d{1,3}(?:,\d{3})+)(?=(?:\.\d+)?(?:$|\s|m\b|ft\b|'))/gi, function (x, a, b) { return a + b.replace(/,/g, ''); }); }, true],
        [/^(.*?(?:^|\s)\d{1,2}) (\d{1,2}\/\d{1,2}.*)$/, function (m) { return m[1] + '-' + m[2]; }, true],
        [_re('(.*\\b' + STRW + ')\\s*:\\s*(.+)'), function (m) { return m[1] + ' ' + (/^\d[\d.,]*\s*(?:m|ft)?\s*(?:-(?!\d{1,2}\/\d)|to\s)/i.test(m[2]) ? 'from ' + m[2].replace(/\s*-\s*/, ' to ') : m[2]); }, true],
        [/^(.*\d\s*(?:m|ft|feet|metres?|meters?)?)\s*(?:md\s*)?(?:rkb|mdrkb|brt|rt)\b\.?(.*)$/i, function (m, env) { var r = env && env.model && env.model.ref; return r && r.datum && r.datum !== 'RKB' ? _err('AMBIGUOUS', 'The depths of this well are measured from ' + r.datum + ', and this line says RKB. Write the depth from ' + r.datum + ', or change the depth reference first.') : m[1] + m[2]; }, true],
        // "5\" liner 18# 10700 to 13250 ft": two depths of four digits, or with a unit, without the word from (type2-12)
        [_re('(.*?\\b(?:casing|csg|liner|conductor)\\b(?:(?!\\s(?:from|to|at)\\s).)*?)\\s+(\\d{4,}(?:[.,]\\d+)?(?:\\s*(?:m|ft))?|\\d[\\d.,]*\\s*(?:m|ft))\\s*(?:-|~|\\bto\\b)\\s*(\\d[\\d.,]*\\s*(?:m|ft|feet|metres?|meters?)?)((?:\\s+[a-z].*)?)'), function (m) { return m[1] + ' from ' + m[2] + ' to ' + m[3] + m[4]; }, true],
        // "9-5/8 cemented to surface", "TOC 9-5/8 at 5000 ft": the size alone says which casing
        [/^(\d{1,2}(?:-\d{1,2}\/\d{1,2}|[.,]\d+)?\s*(?:"|in)?)\s+(?:is\s+)?(?:cement(?:ed)?(?:\s+(?:back|up))?\s+to|cement top(?:\s+(?:at|is))?|toc(?:\s+(?:at|is))?)\s+(.+)$/i, function (m) { return 'cement top ' + m[2] + ' on ' + m[1]; }, true],
        [_re('(?:toc|cement top|top of cement)\\s+(?:(?:on|of|behind|for)\\s+)?(?:the\\s+)?(\\d{1,2}(?:-\\d{1,2}\\/\\d{1,2}|[.,]\\d+)?\\s*(?:"|in)?(?:\\s+(?:casing|csg|liner))?|(?:surface|intermediate|production)(?:\\s+casing)?|liner)\\s+(?:is\\s+)?(?:at|to|@)\\s+(.+)'), function (m) { return 'cement top ' + m[2] + ' on ' + m[1]; }, true],
        // everyday forms of the fourth user pass (type3-10, flow3-8, model3-5)
        [/^(.*\d.*?)\s+and\s+(?:at\s+|@\s*)(\d.*)$/i, function (m) { return m[1] + ' and ' + m[2]; }, true],
        [/^(.*?(?:^|\s)(?:toc|cement top|top of cement|perfs?|perforations?|perforated?))\s*@\s*(\d.*)$/i, function (m) { return m[1] + ' at ' + m[2]; }, true],
        [_re('cement\\s+(?:the\\s+)?(.*?\\d.*?|surface casing|intermediate casing|production casing|liner)\\s+(?:back\\s+|up\\s+)?(?:to|at)\\s+(.+)'), function (m) { return 'cement top ' + m[2] + ' on ' + m[1]; }, true],
        [_re('(.*?\\d)\\s*lbs?\\.?(\\s+(?:[a-z0-9-]+\\s+)?' + STRW + '\\b.*|\\s+(?:to|from|[a-z]-?\\d{2,3})\\b.*)'), function (m) { return new RegExp('\\b' + STRW + '\\b', 'i').test(m[0]) ? m[1] + ' lb/ft' + m[2] : null; }, true],
        [_re('(.*\\b' + STRW + '\\b.*?)\\s+(?:driven|jetted|drilled|piled|hammered)(?:\\s+in)?\\s+((?:down\\s+)?to\\s.*)'), function (m) { return m[1] + ' ' + m[2]; }, true],
        [_re('(.*?\\d\\S*)\\s+(casing|csg|liner|tubing|tbg)\\s+(\\d[\\d.,]*)((?:\\s+(?:from|to|at|in|[a-z]-?\\d{2,3})\\b.*)?)'), function (m, env) {
            var sp = _spec(m[1].split(' '), env, {}), n = _F().num(m[3]);
            return !sp.err && _fin(sp.size_in) && sp.wt_ppf === null && _fin(n) && _listedWt(sp.size_in, n) !== null ? m[1] + ' ' + m[3] + ' lb/ft ' + m[2] + m[4] : null;
        }, true],
        [_re('(.*?\\b' + STRW + '\\b.*?|.*?)\\s+id\\s+(\\d[\\d.,]*(?:-\\d+\\/\\d+)?\\s*(?:mm|inch|in|")?)\\s+(.*\\b(?:from|to)\\s.*)'), function (m) { return new RegExp('\\b' + STRW + '\\b', 'i').test(m[1] + ' ' + m[3]) ? m[1] + ' ' + m[3] + ', id ' + m[2] : null; }, true],
        [_re('(?!formation|mark|title|note|name|drawing|status|drawn|checked|approved|rename)((?:[a-z][a-z-]*\\s+){0,3}?[a-z][a-z-]*)\\s*:\\s*(\\S.*)'), function (m) { return m[1] + ' ' + m[2]; }, true],
        [_re('(?:add\\s+)?top\\s+(?!(?:of|at|is)\\s)([a-z].*?)\\s+' + DTXT), function (m, env) { return _item(m[1], env, {}).err ? 'formation ' + m[1] + ' at ' + m[2] : null; }, true],
        [_re('((?:add\\s+|run\\s+)?(?:new|another|second))\\s+tubing\\s+(?!string)(.+)'), function (m) { return m[1] + ' tubing string ' + m[2]; }, true],
        // contacts and the end of the tubing by their short names
        [_re('(OWC|GOC|GWC|WOC|OGC|ODT|GDT|WUT|KOP)\\s+(?:is\\s+)?(?:at\\s+|@\\s*)?' + DTXT), function (m) { return 'mark ' + m[1] + ' at ' + m[2]; }, true],
        [_re('(?:EOT|end of (?:the )?tubing|tubing end)\\s+(?:is\\s+)?(?:at\\s+|to\\s+|@\\s*)?' + DTXT), function (m) { return 'set bottom of the tubing to ' + m[1]; }, true],
        [_re('(?:the\\s+)?shoe\\s+(?:of|for)\\s+(?:the\\s+)?(.+?)\\s+(?:is\\s+)?(?:set\\s+)?(?:at|to|@)\\s+(.+)'), function (m) { return m[1] + ' shoe at ' + m[2]; }, true],
        // "top of Hugin at 9600 ft": a string or a layer that is drawn moves that edge; any other name is a formation that starts there
        [_re('(?:the\\s+)?(top|base|bottom)\\s+of\\s+(?:the\\s+)?(.+?)(?:\\s+formation)?\\s+(?:is\\s+)?(?:(?:at|@)\\s*)?' + DTXT), function (m, env) {
            var n = _unq(m[2]), forms = env && env.model && Array.isArray(env.model.forms) ? env.model.forms : [], top = /^top$/i.test(m[1]);
            if (/(?:^|\s)(?:string|tubing|tbg|casing|csg|liner|conductor|tail ?pipe|open ?hole|cement|perforations?|perfs?)$/i.test(n)) return /(?:string|tubing|tbg|casing|csg|liner|conductor)$/i.test(n) ? 'set ' + (top ? 'top' : 'bottom') + ' of the ' + n + ' to ' + m[3] : null;
            if (forms.some(function (f) { return String(f.name).toLowerCase() === n.toLowerCase(); })) return 'move ' + (top ? 'top' : 'base') + ' of ' + n + ' to ' + m[3];
            if (!_item(n, env, {}).err || /^(?:row|string)\s/i.test(n)) return 'set ' + (top ? 'top' : 'bottom') + ' of ' + (/^(?:row|string)\s/i.test(n) ? '' : 'the ') + n + ' to ' + m[3];
            return top ? 'formation ' + m[2] + ' at ' + m[3] : _err('NO_TARGET', 'There is no formation ' + _q(n) + ' yet. Give its top and its base, for example: formation ' + n.slice(0, 40) + ' from ' + (_metric(env) ? '2880 m to 2990 m.' : '9400 ft to 9800 ft.'));
        }, true],
        // a tool from its top to its bottom
        [_re('(?:(add|insert|place|put|set|run|install)\\s+)?(?!formation|perf|cement|mark|open|move|sand)([a-z].*?)\\s+from\\s+' + '(\\d[\\d.,]*\\s*(?:m|ft|feet|metres?|meters?)?)' + '\\s+to\\s+' + '(\\d[\\d.,]*\\s*(?:m|ft|feet|metres?|meters?)?)'), function (m, env) {
            var it = _item(m[2], env, {}), e = it.err || it.how !== 'exact' ? null : _L().entry(it.key), d, k = _metric(env) ? 0.3048 : 1;
            if (!e || e.pipe || !(e.roles || []).length) return null;
            d = _depths(m[3] + ' and ' + m[4], env); if (d.err || d.mds.length !== 2 || !(d.mds[1] > d.mds[0])) return null;
            var tx = function (ft) { var v = String(Number((ft * k).toFixed(6))); if (_F().dc() && /^\d{3,5}\.\d{4,5}$/.test(v)) v = Number(v).toFixed(6); return (_F().dc() ? v.replace('.', ',') : v) + (_metric(env) ? ' m' : ' ft'); };      // six decimals: four or five behind a comma can be a second depth
            return m[2] + ' at ' + tx(d.mds[0]) + ', length ' + tx(d.mds[1] - d.mds[0]);
        }, true],
        [_re('((?!.*\\sto\\s\\d.*cement).*?\\b(?:casing|csg|liner|conductor))\\s+(?:is\\s+)?(?:cement(?:ed)?(?:\\s+(?:back|up))?\\s+to|cement top(?:\\s+(?:at|is))?|toc(?:\\s+(?:at|is))?)\\s+(.+)'), function (m) { return 'cement top ' + m[2] + ' on ' + m[1]; }, true],
        [_re('(?:raise|pull)\\s+(.+?)\\s+(?:up\\s+)?(?:by\\s+)?' + DTXT), function (m) { return / to$/i.test(m[1]) ? 'move ' + m[1].replace(/\s+up\s+to$/i, ' to') + ' ' + m[2] : 'move ' + m[1] + ' up ' + m[2]; }, true],
        [_re('lower\\s+((?:the|row)\\s.+?)\\s+(?:down\\s+)?(?:by\\s+)?' + DTXT), function (m) { return / to$/i.test(m[1]) ? 'move ' + m[1].replace(/\s+down\s+to$/i, ' to') + ' ' + m[2] : 'move ' + m[1] + ' down ' + m[2]; }, true],
        [_re('(?:raise|pull|lower)\\s+((?:the|row)\\s.+?)\\s+(?:up\\s+|down\\s+)?to\\s+(.+)'), function (m) { return 'move ' + m[1] + ' to ' + m[2]; }, true],
        [_re('(move\\s+.+?)\\s+(?:up|down|deeper|shallower)\\s+to\\s+(.+)'), function (m) { return m[1] + ' to ' + m[2]; }, true],
        [_re('move\\s+(.+?)\\s+from\\s+' + DTXT + '\\s+(?:up\\s+|down\\s+)?to\\s+' + DTXT), function (m) { var u = /[a-z'].*$/i, a = u.exec(m[2]), b = u.exec(m[3]); return 'move ' + m[1] + ' at ' + m[2] + (!a && b ? ' ' + b[0] : '') + ' to ' + m[3] + (a && !b ? ' ' + a[0] : ''); }, true],
        [_re('(?!move\\s|add\\s|rows?\\s)([a-z].*?)\\s+(?:by\\s+)?' + DTXT + '\\s+(up|down|deeper|shallower)'), function (m) { return 'move ' + m[1] + ' ' + m[2] + ' ' + m[3]; }, false],
        [_re('(.+?)\\s+(?:right|directly|just|immediately|straight)\\s+(above|below)\\s+(.+)'), function (m) { return m[1] + ' ' + m[2] + ' ' + m[3]; }, true],
        [_re('(.+?)\\s+(?:to|at|@)\\s+' + DTXT + '\\s+(above|below)\\s+(.+)'), function (m) { return m[1] + ' ' + m[2] + ' ' + m[3] + ' ' + m[4]; }, true],
        [_re('(.*\\s(?:at|to|from))\\s+(?:the\\s+)?surface(?=\\s*(?:$|,|\\s(?:to|on)\\s))(.*)'), function (m, env) { return m[1] + (_metric(env) ? ' 0 m' : ' 0 ft') + m[2]; }, true],
        [_re('(.+?)\\s+(?:at|on)\\s+(' + ENDREF + ')'), function (m) { return m[1] + ' below ' + m[2]; }, false],
        [_re('(?:set|change|make)\\s+(.+?)\\s+to\\s+(.+)'), function (m) { for (var w = m[1].split(' '), k = 1; k < w.length; k++) { var fa = _fieldAt(w.slice(k).join(' ')); if (fa && fa.rest === '') return 'set ' + fa.word + ' of ' + w.slice(0, k).join(' ') + ' to ' + m[2]; } return null; }, true],
        [_re('make\\s+(.+?)\\s+' + DTXT + '\\s+long'), function (m) { return 'set length of ' + m[1] + ' to ' + m[2]; }, true],
        [_re('(formation\\s+.*?),?\\s+(?:base|bottom|btm)\\s+(?:at\\s+|is\\s+)?' + DTXT + ',?\\s+(?:and\\s+)?top\\s+(?:at\\s+|is\\s+)?' + DTXT + '((?:\\s+[a-z][a-z ]*)?)'), function (m) { return m[1] + ' from ' + m[3] + ' to ' + m[2] + m[4]; }, true],
        [_re('(formation\\s+.*?[^\\s(])\\s*\\(\\s*' + DTXT + '(?:\\s*(?:-|~|to)\\s*' + DTXT + ')?\\s*\\)'), function (m) { return m[1] + (m[3] ? ' from ' + m[2] + ' to ' + m[3] : ' at ' + m[2]); }, true],
        // a layer or a plug between two depths in other words: top A base B, between A and B, A through B, A down to B; "depth A" for one depth
        [_re('((?:formation|cement plug|sand fill|sand plug|perforate|perforations?)(?:\\s+.*?)??),?\\s+(?:with\\s+)?(?:(?:the\\s+)?top\\s+(?:at\\s+|is\\s+)?' + DTXT + ',?\\s+(?:and\\s+)?(?:(?:the|its)\\s+)?(?:base|bottom)\\s+(?:at\\s+|is\\s+)?|between\\s+' + DTXT + '\\s+(?:and|to)\\s+|(?:from\\s+)?' + DTXT + '\\s+(?:through|thru|until|till|down\\s+to)\\s+)' + DTXT + '((?:\\s+[a-z][a-z ]*)?)'), function (m) { return m[1] + ' from ' + (m[2] || m[3] || m[4]) + ' to ' + m[5] + m[6]; }, true],
        [_re('((?:formation|cement plug|bridge plug|(?:add\\s+)?mark)\\s+.*?),?\\s+(?:at\\s+)?(?:a\\s+)?depth\\s+(?:of\\s+|at\\s+)?' + DTXT), function (m) { return m[1] + ' at ' + m[2]; }, true],
        [_re('((?:formation|cement plug|bridge plug|cement retainer|retainer|sand fill|sand plug|fish|(?:add\\s+)?mark)(?:\\s+(?!at\\b|from\\b).*?)??)\\s+(?:at\\s+|from\\s+)?' + DTXT + '(?:\\s*-\\s*' + DTXT + '|\\s+to\\s+' + DTXT + ')?((?:\\s+(?!(?:to|at|from)\\b)[a-z][a-z ]*)?)'), function (m) { return m[1] + ' at ' + m[2] + (m[3] || m[4] ? ' to ' + (m[3] || m[4]) : '') + m[5]; }, false],
        [_re('(.*?\\b(?:casing|csg|liner|conductor)\\b.*?\\d.*?)\\s+((?:cement(?:ed)?(?:\\s+(?:back|up))?\\s+to|cement top|toc)\\s+.+)'), function (m) { return /,$/.test(m[1]) ? null : m[1] + ', ' + m[2]; }, true],
        [_re('(.*?\\d.*?),?\\s+(?:called|named)\\s+(.+)'), function (m) { return m[1] + ', name ' + m[2]; }, true],
        [_re('(.*?\\b(?:casing|csg|liner|conductor|tubing|tbg|string))(\\s.*?' + DTXT + '),?\\s+(' + SPECW + '(?:\\s+[a-z0-9-]+)?|[a-z]-?\\d{2,3})'), function (m) { return m[1] + ' ' + m[4] + m[2]; }, false],
        [_re('(?:(add|insert|place|put|set|run|install)\\s+)?(.+?)\\s+(?:in|inside|on)\\s+(?:the\\s+)?(.*?(?:casing|liner|tubing|string|csg|tbg)|string \\d+)\\s+(at\\s+.+)'), function (m, env) {
            var it = _item(m[2], env, {}), e = it.err ? null : _L().entry(it.key), line = (m[1] ? m[1] + ' ' : '') + m[2] + ' ' + m[4];
            // a tool of the tubing stands inside the casing and is a row of the tubing: say so, never put it in the casing
            if (e && e.roles.length && e.roles.indexOf('casing') === -1 && !/(?:tubing|string|tbg|string \d+)$/i.test(m[3])) return _err('NO_TARGET', e.name + ' is a part of the tubing, which hangs inside ' + _q(m[3]) + '. Write ' + _q(line, 70) + '; to make it a row of the casing itself write ' + _q(line + ' on ' + m[3], 80) + '.');
            if (e && e.pipe && _innerFlag() && /(?:tubing|string|tbg|string \d+)$/i.test(m[3])) return _err('NO_DEPTH', 'To hang a string inside the tubing give its top and its end, for example: ' + _innerEx(env) + '.');
            return line + ' on ' + m[3];
        }, true]
    ];
    function _another(src, env, err) {      // → {cmd} | {err} (a better refusal) | null
        var seen = {}, todo = [{ s: _noSet(_clean(src)), n: 0 }], better = null;
        seen[todo[0].s] = 1;
        while (todo.length) {
            var c = todo.shift();
            for (var i = 0; i < ALTS.length; i++) {
                var m = ALTS[i][0].exec(c.s), t = m ? ALTS[i][1](m, env) : null;
                if (!t) continue;
                if (t.err) return t;
                t = t.replace(/\s+/g, ' ').trim();
                if (_own(seen, t)) continue;
                seen[t] = 1; _tvdSeen = [];
                var r = _one0(t, env);
                if (r && r.cmd) return r;
                if ((ALTS[i][2] || (r && r.err && r.err.name)) && r && r.err && !better && r.err.code !== 'UNKNOWN_VERB') better = r;
                if (c.n < 2) todo.push({ s: t, n: c.n + 1 });
            }
        }
        _tvdSeen = [];
        return better;
    }
    // several items on one line: every part between the commas reads on its own → say how to part them
    function _oneEach(src, env) {
        var s = _clean(src), parts = s.split(/,\s+(?:and\s+)?|\s+\/\s+|\.\s+(?=[a-z])/i);
        if (parts.length < 2 && !/^(?:formation|mark|move|delete|remove|select|group|title|note)\b/i.test(s)) parts = s.split(/\s+and\s+/i);
        if (parts.length < 2 || parts.length > 40 || /(?:^|[\s(,:=])"[^"]*[,\/.][^"]*"/.test(s)) return null;      // an inch mark opens no text
        var ok = 0;
        for (var i = 0; i < parts.length; i++) { var r = _one0(parts[i], env) || {}; if (!r.cmd) r = _another(parts[i], env) || {}; if (r.cmd && r.cmd.op === 'set' && !r.cmd.args.refs) return null; if (r.cmd) ok++; else if (!i) return null; }      // a field after a comma is no item
        _tvdSeen = [];
        return ok > 1 && ok === parts.length ? _err('UNKNOWN_VERB', 'One item per line, or a semicolon between them: ' + parts.join('; ') + '.') : null;
    }
    // never drop a number: a line that fails only because of a number at its end says which number (without it the line would read)
    function _one(src, env) {
        if (!_offering) _typed = String(src);
        var fix = _nearName(_clean(src), env), say = _sayInner(fix ? fix.line : _clean(src), env), r;
        if (say && say.err) return say;
        if (!fix && !say) return _one1(src, env);
        r = _one1(say || fix.line, env);
        if (fix && r && r.cmd) r.cmd.near = { typed: fix.typed, meant: fix.meant };
        return r;
    }
    function _one1(src, env) {
        // "Formation tops: Dammam 450 m", "formations Chalk 9000-9400": the plural and the colon are no part of a name
        src = String(src).replace(/^(\s*(?:add\s+)?)(?:formations?(?:\s+tops?)?\s*:\s*|formations(?:\s+tops?)?\s+)(?=\S)/i, '$1formation ');
        src = _thick(_clean(src), env) || src;
        var r = _one0(src, env), s, m, h;
        if (r && r.final && r.err && (m = /^(.*\d.*?),?\s+(?:called|named)\s+(.+)$/i.exec(_clean(src)))) { h = _one0(m[1] + ', name ' + m[2], env); if (h && (h.cmd || (h.err && h.err.name))) return h; }
        if (r && r.final) return r;
        if (r && r.err && !r.err.name && (m = /^(?:add\s+)?(formation|mark)s?\s/i.exec(_clean(src))) && (h = _twoLayers(_joinGroups(_clean(src)), m[1].toLowerCase(), env))) { r = _err('AMBIGUOUS', 'This line holds more than one ' + m[1].toLowerCase() + '.' + h); r.err.name = true; return r; }
        if (r && r.err && r.err.code !== 'AMBIGUOUS') {
            if ((m = /^(?:the\s+)?(.+?)\s+is\s+(?:now\s+)?(?:set\s+)?(?:at|to)\s+(.+)$/i.exec(_clean(src))) && _one0(m[1] + ' at ' + m[2], env).cmd)
                return _err('UNKNOWN_VERB', 'To add one write ' + _q(m[1] + ' at ' + m[2], 60) + '; to move the one that is there write ' + _q('move the ' + m[1] + ' to ' + m[2], 70) + '.');
            h = _oneEach(src, env); if (h) return h;
            var r1 = _another(src, env); if (r1) return r1;
            // "Marl 9400-9800": a name and its depths alone
            if (r.err.code === 'UNKNOWN_VERB' && /[a-z]{3}/i.test(_clean(src)) && /\d{3}/.test(_clean(src)) && !/[<>]/.test(src) && (h = _layerList(_joinGroups(_clean(src)))).length === 1 && h[0].b && !/^(?:nan|undefined|null|infinity)$/i.test(h[0].n) && !_find(h[0].n).length) {
                h = 'formation ' + h[0].n + (h[0].b ? ' from ' : ' at ') + h[0].a + (h[0].u ? ' ' + h[0].u : '') + (h[0].b ? ' to ' + h[0].b + (h[0].u ? ' ' + h[0].u : '') : '') + (h[0].rock ? ' ' + h[0].rock : '');
                if (_reads(h, env)) return _err('UNKNOWN_VERB', 'I do not know this command. For a formation write: ' + h + '.');
            }
        }
        if (r && r.err && (r.err.code === 'UNKNOWN_VERB' || r.err.code === 'UNKNOWN_ITEM') && !/^(?:move|delete|remove|select|set|change|open|close|group|ungroup|duplicate|rename|name|note|title)\s/i.test(_clean(src)) && (h = _strHint(_clean(src), env))) return _err(r.err.code, h, r.err.candidates);
        if (r && r.err && r.err.code !== 'OUT_OF_RANGE' && (m = STRAY_END.exec(_clean(src))) && r.err.text.indexOf(m[2]) === -1 && !STRAY_NOUN.test(m[1])) {
            var r2 = _one0(m[1], env);
            if (r2 && r2.cmd) return _err('BAD_NUMBER', 'The number ' + _q(m[2]) + ' at the end was not used: without it the line reads as ' + _q(m[1], 60) + '.');
        }
        return r;
    }
    // X, R, XN and RN nipples (docs/V61-PLAN.md 1.6): the letters are kept as the profile and the name as it was typed. XN and RN are no-go nipples. A number behind the
    // name can be the nominal size, the seal bore or the no-go bore, so it is refused; the letters alone are no item
    var PROF = /^(xn|rn|x|r)(?:[\s-]+(?:landing|profile|selective|no-?\s?go))?[\s-]+nipples?(?=[\s,:(]|$)/i;
    function _profKind(w) { return /n$/i.test(w) ? 'nogo' : 'nipple'; }
    function _kProfile(s, env) {
        var m = /^((?:add|insert|place|put|set|run|install)\s+)?((?:a|an|the|new|another|second)\s+)?(\d\S*(?:\s*(?:in|inch|mm|"))?\s+)?(\S.*)$/i.exec(s), p = m ? PROF.exec(m[4]) : null, D = _metric(env) ? '2100 m' : '7000 ft', rest, w, at, num, r, a, ty;
        if (!m) return null;
        if (!p) {
            p = /^(xn|rn)(?:\s+\d\S*(?:\s*(?:in|inch|mm|"))?)?\s*(?:\s(?:at|above|below)\s|@)\s*(\S.*)$/i.exec(m[4]) || /^(x|r)\s+(?:\d\S*(?:\s*(?:in|inch|mm|"))?\s+)?(?:at|above|below)\s+(\S.*)$/i.exec(m[4]);
            if (!p || _exactItem(p[1], env) || (/^x$/i.test(p[1]) && (m[3] || /\d\S*(?:\s*(?:in|inch|mm|"))?\s*[x\u00d7]\s*\d/i.test(s)))) return null;      // "20 x 13-3/8 x 9-5/8": sizes
            return _innerErr('UNKNOWN_ITEM', 'The letters ' + p[1].toUpperCase() + ' alone are not read as an item. For the nipple write: ' + p[1].toUpperCase() + ' nipple at ' + (/^\d[\d.,]*\s*(?:m|ft|feet|foot|metres?|meters?|')?$/i.test(p[2].split(/,(?!\d)/)[0].trim()) ? p[2].split(/,(?!\d)/)[0].trim() : D) + '.');
        }
        if (m[3] && p[1] === 'x') return null;      // "1 x landing nipple": a count
        ty = p[0].trim(); w = p[1].toUpperCase(); if (/no-?\s?go/i.test(ty) && _profKind(w) !== 'nogo') return null;
        rest = m[4].slice(p[0].length).trim();
        num = m[3] || (/^(\d[\d.,]*(?:[-\s]\d+\/\d+|\/\d+)?)\s*(?:in|inch|mm|"|(?=\s|$))(?!\s*(?:m|ft|feet|foot|metres?|meters?|')(?:\s|,|$))/i.exec(rest) || [])[0];
        if (num && !/^\d[\d.,]*\s*(?:m|ft|feet|foot|metres?|meters?|')$/i.test(num.trim())) {
            num = num.trim(); if (m[3] && /^\d+$/.test(num) && /s$/i.test(ty)) return _innerErr('BAD_NUMBER', 'Each nipple needs its own depth: write one line for each, for example: ' + w + ' nipple at ' + D + '.');
            at = /(?:^|\s)(?:at|@)\s*(\d[\d.,]*\s*(?:m|ft|feet|foot|metres?|meters?|')?)/i.exec(rest.slice(m[3] ? 0 : num.length)); at = w + ' nipple at ' + (at ? at[1].trim() : D);
            var nz = /(?:in|inch|mm|")$/i.test(num) || /\//.test(num) ? num : num + ' in', one = _noTags(num.replace(/\s*(?:inch|in|mm|")$/i, ''));
            return _innerErr('BAD_NUMBER', 'Is ' + _q(num) + ' the nominal size, the seal bore or the no-go bore? ' + (_profKind(w) === 'nogo' ? 'Write both bores: ' + at + ', seal bore ' + _noTags(nz) + ', id \u2039no-go bore\u203a in, the smaller one.' : 'For the seal bore write: ' + at + ', seal bore ' + _noTags(nz) + '.') + ' To keep it in the name: ' + at + ', name "' + w + ' ' + one + '".');
        }
        r = _one00((m[1] || '') + (m[2] || '') + (_profKind(w) === 'nogo' ? 'no-go nipple' : 'landing nipple') + ' ' + rest, env); a = r && r.cmd ? r.cmd.args : null;
        if (r && r.err) { r.err.text = r.err.text.replace(/no-go nipple|landing nipple/g, ty); r.final = true; return r; }
        if (!a || !/^place(?:Ref)?$/.test(r.cmd.op) || a.key !== _profKind(w)) return null;
        a.typed = ty.replace(/s$/i, ''); a.prof = w; a.opts = a.opts || [];
        if (!a.opts.some(function (o) { return o.f === 'name'; })) a.opts.push({ f: 'name', v: a.typed });
        if (!a.opts.some(function (o) { return o.f === 'profile'; })) a.opts.push({ f: 'profile', v: w });
        r.exact = true; return r;
    }
    var WASH = /(?:^|\s)wash-?\s?pipes?(?=\s|$|,)/i;      // the pipe inside a screen, or the pipe that is run over a fish (docs/V61-PLAN.md 1.3)
    var WASH_HEAD = /^(?:(?:add|insert|place|put|set|run|install)\s+)?(?:(?:a|an|the|new)\s+)?wash-?\s?pipes?(?=\s|$|,)/i;
    function _one0(src, env) {
        var w = _one00(src, env), wa = w && w.cmd ? w.cmd.args : null, bare = w && w.err && WASH_HEAD.test(_clean(src)) && !/washover/i.test(src);
        if (bare) { bare = _one00(_clean(src).replace(/wash-?\s?pipes?/i, 'washover pipe'), env); wa = bare && bare.cmd ? bare.cmd.args : null; }      // without a place: the same question first
        if (wa && wa.key === 'washpipe' && !wa.literal && (bare || WASH.test(String(wa.typed || src))) && !/washover/i.test(src)) return _innerErr('AMBIGUOUS', 'Is ' + _q('wash pipe') + ' the pipe inside a screen, or washover pipe for fishing? For fishing write: ' + _noTags(_clean(src).replace(/wash-?\s?pipes?/i, 'washover pipe')) + '. The pipe inside a screen is not in the list of items: write it as a note on the screen.', ['washpipe']);
        return _one0g(src, env, w);
    }
    function _one0g(src, env, r) { var g = r && r.cmd ? _nameGuard(r.cmd, src, env) : null; return g || r; }
    function _one00(src, env) {
        var s = _clean(src), tv;
        if (s === '') return { skip: true };
        if (s.length > MAX_LINE) return _err('UNKNOWN_VERB', 'This line is too long to be a command (' + s.length + ' characters; a command is at most ' + MAX_LINE + ').');
        // a verb after the rest ("row 4 delete", "packer at 2500 m add") reads as the verb first; not where a text or an option could hold it
        if (!/[,"]/.test(s) && (tv = TRAIL_VERB.exec(s)) && !TRAIL_VERB.test(tv[1]) && !/^(?:delete|remove|duplicate|copy|select|add|insert|place|put|move|set|change)\s/i.test(tv[1])) s = tv[2] + ' ' + tv[1];
        var lc = s.toLowerCase(), r = _fixed(s, lc, env), i;
        if (r) return r;
        r = _kInject(s, env) || _twoThings(s, env) || _kPull(s, lc, env) || _kInner(s, lc, env);
        if (r) return r;
        r = _kProfile(s, env); if (r) return r;
        r = _kEndRel(s, env) || _kShoe(s, lc, env) || _kCasingAt(s, lc, env);
        if (r) return r;
        s = _noSet(s); lc = s.toLowerCase();
        var P = _placement(s, lc, env);
        if (P && P.cmd && P.exact) {
            // an exact catalogue item placed at a depth wins over every command word, except the two that place something else at a depth
            // (a formation top, a plug in the well): those ask, unless the line starts with add / insert / place / put (always the item)
            if (/^(?:add|insert|place|put)\s/i.test(s)) { delete P.exact; return P; }
            var K = null;
            [_kForm, _kPlug].forEach(function (f) { if (!K) { var k = f(s, lc, env); if (k && k.cmd && k.asks) K = k; } });
            return K ? _bothWays(s, P, K) : P;
        }
        for (i = 0; i < KEYWORDS.length; i++) {
            r = KEYWORDS[i](s, lc, env);
            if (r) { if (r.cmd) delete r.asks; return r; }
        }
        if (P) { if (P.cmd) delete P.exact; return P.err ? { err: P.err } : P; }
        r = _kNamed(s, lc, env);
        if (r) return r;
        return _fallback(s, lc, env);
    }

    function parse(text, env) {
        var cmds = [], errors = [];
        env = _isObj(env) ? env : {};
        if (!_F() || !_L()) return { ok: false, cmds: cmds, errors: [{ code: 'UNKNOWN_VERB', text: 'The command box is not ready yet.', at: 0, candidates: [] }] };
        var raw = String(text == null ? '' : text);
        if (raw.length > MAX_ENTRY) return { ok: false, cmds: cmds, errors: [{ code: 'OUT_OF_RANGE', text: 'An entry holds up to ' + MAX_ENTRY + ' characters.', at: 0, candidates: [] }] };
        var segs = _segments(raw);
        if (!segs.length) return { ok: false, cmds: cmds, errors: [{ code: 'EMPTY', text: 'Type a command, for example: packer' + _exAt(env) + '.', at: 0, candidates: [] }] };
        if (segs.length > MAX_CMDS) return { ok: false, cmds: cmds, errors: [{ code: 'OUT_OF_RANGE', text: 'An entry holds up to ' + MAX_CMDS + ' commands.', at: 0, candidates: [] }] };
        var n = 0;
        segs.forEach(function (src) {
            var r;
            _tvdSeen = [];
            try { r = _one(src, env); } catch (e) { r = _err('UNKNOWN_VERB', 'I could not read this command.'); }
            if (r && r.skip) return;
            if (!r || (!r.cmd && !r.err)) r = _notYet();
            if (r.err) { errors.push({ code: r.err.code, text: _clip(_fiLine(src, env, r.err.text) || r.err.text), at: n++, candidates: r.err.candidates || [], src: src }); return; }
            r.cmd.src = src; if (_tvdSeen.length) r.cmd.tvd = _tvdSeen.slice(0, 8); cmds.push(r.cmd); n++;
        });
        if (!cmds.length && !errors.length) return { ok: false, cmds: cmds, errors: [{ code: 'EMPTY', text: 'Type a command, for example: packer' + _exAt(env) + '.', at: 0, candidates: [] }] };
        var alone = cmds.filter(function (c) { return c.op === 'undo' || c.op === 'redo' || (c.op === 'page' && c.args.what !== 'select'); });
        if (alone.length && (cmds.length > 1 || errors.length)) {
            var at = 0; for (var k = 0; k < cmds.length; k++) if (cmds[k] === alone[0]) at = k;
            errors.push({ code: 'UNKNOWN_VERB', text: alone[0].op === 'page' ? 'A view or zoom command is typed on its own, not together with other commands.' : 'Undo and redo are typed on their own, not together with other commands.', at: at, candidates: [], src: alone[0].src });
        }
        errors.sort(function (a, b) { return a.at - b.at; });
        return { ok: errors.length === 0, cmds: cmds, errors: errors };
    }

    // ══ the dry run ════════════════════════════════════════════════════════════════════════════════════════
    function _string(W, sid) { var a = W.strings || []; for (var i = 0; i < a.length; i++) if (a[i].id === sid) return a[i]; return null; }
    function _firstTubing(W) { var a = W.strings || []; for (var i = 0; i < a.length; i++) if (a[i].role === 'tubing') return a[i]; return null; }
    function _bottom(s) { var d = s.top_ft; s.rows.forEach(function (r) { d += r.len_ft; }); return d; }
    function _isPipe(kind) { var L = _L(), e = L ? L.entry(kind) : null; return !!(e && e.pipe); }
    function _free(r) { return _isPipe(r.kind) && !r.lens_ft; }
    var SEAL_SYMS = { packer: 1, packer_ret: 1, packer_dual: 1, packer_swell: 1, packer_inf: 1, anchor: 1, seal: 1, bridgeplug: 1, retainer: 1, hanger_liner: 1, hanger_tbg: 1 };
    function _isSeal(r) {
        var L = _L(), e = L ? L.entry(r.kind) : null, sym = e && e.sym, D = G.WTS_schem_draw, info = D && D.symbolInfo && sym ? D.symbolInfo[sym] : null;
        if (sym && _own(SEAL_SYMS, sym)) return true;
        if (info && info.seals && sym !== 'centralizer') return true;
        return !!(e && (e.cat === 'packers' || e.cat === 'seals'));
    }
    function _an(w) { return (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w; }
    function _wtText(F, v) { return F.fmt(F.dv(v, 'linearMass'), 0, 2) + ' ' + F.lab('linearMass', 'lb/ft'); }
    function _pressText(F, v) { return F.fmt(F.dv(v, 'pressure'), 0, 2) + ' ' + F.lab('pressure', 'psi'); }
    function _specText(F, od, wt, grade) { return [_fin(od) ? F.sizeName(od) : '', _fin(wt) ? _wtText(F, wt) : '', grade || ''].filter(Boolean).join(' '); }
    var UNIT_SAY = { m: 'metres', ft: 'feet', psi: 'psi', kPa: 'kPa', 'lb/ft': 'lb/ft', 'kg/m': 'kg/m', mm: 'millimetres', 'in': 'inches', 'shots/m': 'shots per metre' };

    // ══ the ledger: the line as it was typed against the well it would make (rule R-CLOSED, plan section 17.9) ══
    // The grammar above says what a line does. This part does not trust it: it reads the typed text once more with a small reader of its own, looks up what the
    // command changed in the well, and lets the command go only when both agree. Every number has to be found again in its place (a depth as a depth, a length as a
    // length, in the unit it was typed in), every word has to be a word of the command, of the item, or of a name that is stored, and nothing but the named string may
    // change. What does not agree is refused with the words it is about; a refused line changes nothing.
    var LG_SKIP = { page: 1, undo: 1, redo: 1, select: 1, sample: 1, layout: 1, template: 1, newModel: 1, setView: 1, setSheet: 1, group: 1, ungroup: 1 };
    var LG_WORDS = {
        all: 'a an the one was were be of and or & at @ to from on in is are be please now then with for by as it its this that there new another add insert place put set run install md mdrkb rkb brt mbrt mrkb mmdrkb mmd ftmd ftkb ftrkb kb rt df ah x no not-used feet foot ft m metres meters metre meter mtr mtrs mm cm in inch inches lb lbs lb/ft lbs/ft ppf kg/m psi kpa bar mpa deg degrees string tubing tbg casing csg liner conductor',
        place: 'landed hung located installed positioned placed set setting seated depth top up tvd length long len id od bore name named called rated rating note label serial grade weight connection state barrier inside field',
        placeRef: 'landed hung located positioned right directly just immediately next above below over under beneath top bottom base end shoe td pbtd first last upper lower second third row mark perforation perforations perfs length long len id od name named called rating note grade weight joint joints jts surface',
        form: 'formation formations top tops fm layer zone base bottom btm down between through thru until till starts start comes thick thickness gross rock reservoir depth encountered',
        mark: 'mark marker reference depth',
        perf: 'perforate perforated perforations perforation perfs perf shoot shots open interval intervals zone between through thru down top bottom base spf spm phasing phase deg squeezed planned well name long',
        plug: 'plug plugs bridge cement cmt sand fill fish retainer bp pbtd top bottom base between through thru down up well depth hole long permanent',
        toc: 'cement cemented top toc back up behind surface seabed mudline between shoe', td: 'td total depth well tvd drilled', openHole: 'open hole openhole oh td total depth',
        casing: 'top bottom shoe set landed surface hung cemented cement toc back up hole tie-back tieback tie back driven conductor production intermediate between slotted length weight grade connection id depth move change extend end run down inside name called named drilled jetted hanger tol',
        stringTo: 'production string surface landed hung down bottom end eot shoe work long short test production weight grade connection id name called named kg/m depth length joint drill pipe drillpipe extend lengthen shorten tail pipe tvd coiled completion',
        innerTo: 'kind template velocity siphon coiled inner inside wellhead hung hang hanger open sealed none end bottom top shoe surface work permanent capillary long short name grade id connection joint length down pipe hang-off off set landed above below tool with od seal bare joint grade perforation perforations td pbtd mark formation row first last top run pull extend move change deeper',
        set: 'change rename name call label called set make end eot extend lengthen shorten bottom top base shoe mark formation length long weight grade id od size bore rating row every all right left up close open shut primary secondary barrier control line about between move td pbtd perforation perforations perfs interval zone string depth serial note connection state phasing spf status joint maker part number wide hang shorten raise lower pull coiled velocity side secondary channels',
        moveRef: 'move shift relocate raise lower pull bring drop up down deeper shallower higher by end bottom top base shoe row rows tail above below perforation perforations perfs zone mark formation plug first second last upper right directly just immediately hang',
        delRef: 'delete remove take out erase pull top bottom upper lower last first second third all every each open hole row rows mark formation plug cement line control cable string perforation perforations perfs zone interval',
        setIval: 'change perforation perforations perfs interval zone move top base bottom between down through formation plug', setRef: 'name elevation ground level gl water depth datum rkb above msl amsl offshore onshore rotary table sea seabed kelly bushing mudline dfe reference height is',
        joints: 'joint joints jt jts bottom end below above top row each shoe pup pups drill pipe', addRun: 'joint joints bottom end below above top row pipe drill long shoe', section: 'joint joints down', tail: 'tail pipe down', line: 'line cable control electric chemical injection fibre fiber optic hydraulic left right row side capillary up down name',
        moveRow: 'move row rows up down by', deleteRows: 'delete remove row rows', dup: 'duplicate copy row rows', replace: 'replace swap change row rows', spaceOut: 'space out pups pup joints', setDoc: '*', setIvalNote: ''
    };
    var LG_VERBS = 'make change move raise lower pull bring drop extend lengthen shorten cut deepen longer shorter deeper shallower higher up down hang swap replace correct joint joints jt jts tail pipe end bottom top base shoe', LG_SET = {};
    function _lgWords(op) { if (!LG_SET[op]) { var o = LG_SET[op] = Object.create(null); (LG_WORDS.all + ' ' + (LG_WORDS[op] || '') + (/^(?:casing|stringTo|innerTo|set|moveRef|setIval|section|joints|addRun)$/.test(op) ? ' ' + LG_VERBS : '')).split(' ').forEach(function (w) { if (w) o[w] = 1; }); } return LG_SET[op]; }
    function _lgTexts(a, out, k0) {      // the texts of the arguments: item words, references, names
        if (typeof a === 'string') { if (!/^(?:assumed|how|f|key|t|what|op|where|datum|unit)$/.test(k0 || '')) out.push(a); } else if (Array.isArray(a)) a.forEach(function (x) { _lgTexts(x, out, k0); }); else if (_isObj(a)) Object.keys(a).forEach(function (k) { if (k !== 'notes') _lgTexts(a[k], out, k); });
        return out;
    }
    function _lgNums(a, out) { if (_fin(a)) out.push(a); else if (Array.isArray(a)) a.forEach(function (x) { _lgNums(x, out); }); else if (_isObj(a)) Object.keys(a).forEach(function (k) { _lgNums(a[k], out); }); return out; }
    // every place, length, size and weight of a well: {<id>: {top, bot, len, od, ...}}
    function _lgWell(X, W) {
        var D = X.S.depths(W), out = Object.create(null);
        (W.strings || []).forEach(function (s) {
            var d = D.byString[s.id]; out[s.id] = { t: 'string', sid: s.id, dep: [s.top_ft, d.bot, s.toc_ft], len: [d.bot - s.top_ft], sz: [s.pipe && s.pipe.od_in, s.pipe && s.pipe.id_in, s.hole_in], wt: [s.pipe && s.pipe.wt_ppf] };
            s.rows.forEach(function (r, i) { out[r.id] = { t: 'row', pipe: _isPipe(r.kind), sid: s.id, dep: [d.rows[i].top, d.rows[i].bot], len: [r.len_ft].concat(r.lens_ft || [], _fin(r.jt_ft) ? [r.jt_ft] : []), sz: [r.od_in, r.id_in, r.sealBore_in, r.opts && r.opts.size_in], wt: [r.wt_ppf] }; });
        });
        ['perfs', 'plugs', 'forms', 'marks'].forEach(function (k) { (W[k] || []).forEach(function (o) { out[o.id] = { t: k, dep: [o.top_ft, o.bot_ft, o.md_ft], len: [_fin(o.bot_ft) ? o.bot_ft - o.top_ft : null], sz: [], wt: [], name: o.name }; }); });
        var R = W.ref || {}, H = W.openHole || {};
        out['*ref'] = { t: 'ref', dep: [R.elev_ft, R.gl_ft, R.water_ft, _fin(R.elev_ft) && _fin(R.gl_ft) ? R.elev_ft - R.gl_ft : null], len: [], sz: [], wt: [] };
        out['*hole'] = { t: 'hole', dep: [H.td_ft, H.top_ft], len: [], sz: [H.dia_in], wt: [] };
        return out;
    }
    // the numbers of a line with their units and the words around them
    function _lgNumbers(s, env) {
        var F = _F(), out = [], re = /(\d+)\s*(?:ft|')\s*(\d|1[01])\s*(?:in\b|")|((?:\d{1,3}[- ])?\d{1,2}\/\d{1,2})(?!\d)\s*("|inch(?:es)?\b|in\b(?!\s+(?:the|a|an|\d)))?|(\d{1,3}(?: \d{3})+(?:[.,]\d+)?(?![\d\/])|\d[\d.,]*\d|\d)\s*("|\u00b0|#|lbs?\/ft\b|ppf\b|kg\/m\b|%|'|[a-z]+\b)?/gi, m, k;
        while ((m = re.exec(s))) {
            // a part of a word: J-55, PKR1; not "8400 ft-8420 ft"
            var pre = /[a-z][a-z.]*-?$/i.exec(s.slice(0, m.index)); if (pre && !(/-$/.test(pre[0]) && (/^(?:m|ft|feet|metres?|meters?|mtrs?|md|rkb|brt|kb|rt|(?:m|ft)(?:md|rkb|kb|mdrkb|brt))\.?-$/i.test(pre[0])))) { re.lastIndex = m.index + (/^[\d.,]*\d/.exec(m[0]) || [m[0]])[0].length; continue; }
            var n = { raw: m[0].trim(), at: m.index, end: m.index + m[0].length, before: s.slice(0, m.index).toLowerCase(), v: null, u: null, cat: null };
            if (m[1]) { n.v = [+m[1] + F.num(m[2].replace('.', F.dc() ? ',' : '.')) / 12]; n.cat = 'length'; n.u = _unitOf('ft'); }
            else if (m[3]) { k = /^(?:(\d+)[- ])?(\d+)\/(\d+)$/.exec(m[3]); n.v = [(k[1] ? +k[1] : 0) + k[2] / k[3]]; n.cat = 'size'; n.in = true; }
            else {
                if (!m[6] && /[a-z]/i.test(s.charAt(m.index + m[5].length))) { re.lastIndex = m.index + (/^\S+/.exec(s.slice(m.index)) || [m[0]])[0].length; continue; }      // "13Cr80", "4x": a word, looked at with the words
                var raw = m[5], w = m[6] || '', u = w ? (w === "'" ? _unitOf('ft') : (/^(?:m|ft|f)(?:md|rkb|kb|brt|rt|tvd|mdrkb)$/i.test(w) ? _unitOf(/^m/i.test(w) ? 'm' : 'ft') : _unitOf(w))) : null, jn = raw.replace(/ /g, '');
                if (/^in$/i.test(w) && /^\s*(?:(?:the|a|an|[a-z]+\s+hole)\b|\d)/i.test(s.slice(n.end))) u = null;
                if (/ /.test(raw) && u && u.cat !== 'length') { k = raw.indexOf(' '); n.raw = raw.slice(0, k); n.end = m.index + k; n.v = [F.num(n.raw)]; n.after = s.slice(n.end).toLowerCase(); re.lastIndex = n.end; out.push(n); continue; }      // "40 310 ppf": two numbers
                n.v = [F.num(jn)].filter(_fin); if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(jn) && !F.dc()) n.v = [parseFloat(jn.replace(/,/g, ''))]; if (!n.v.length) { n.v = [parseFloat(jn.replace(',', '.'))]; }
                if (u && u.cat === 'length') { n.cat = 'length'; n.u = u; }
                else if (u && u.cat === 'lengthSmall') { n.cat = 'size'; n.u = u; n.in = !u.metric; }
                else if (w === '#' || (u && u.cat === 'linearMass')) { n.cat = 'wt'; n.u = w === '#' ? _unitOf('lb/ft') : u; }
                else if (/^mdrkb$/i.test(w)) return [{ odd: raw + ' ' + w }];      // metres, or a depth without a unit: not known
                else { n.end = m.index + raw.length; n.raw = raw; re.lastIndex = n.end; n.other = u && !/^(?:joints?|jts?)$/i.test(w) ? u : null; }
            }
            n.after = s.slice(n.end).toLowerCase(); out.push(n);
        }
        return out;
    }
    var LG_DIST = /^\s*(?:up|down(?!\s+to)|deeper|shallower|higher|lower|longer|shorter|further|above|below|over|under|beneath)\b/, LG_LEN = /^\s*(?:long|length|in length|thick|gross|of\s+(?:\S+\s+){0,4}?(?:tubing|casing|pipe|perforations|collars|liner)|(?:\S+\s+){0,3}(?:tubing|pipe)\s+(?:to|at|below)\s+the\s+bottom)/,
        LG_LENB = /(?:\b(?:length|long|len|lengths|thick|thickness|gross|joints?|jts?|pups?|for|by|with)|[x\u00d7]|\bl)\s*(?:of|is|to|=|:|,)*\s*(?:about|approx\.?|~|ca\.?)?\s*(?:tubing\s+of\s+)?$/, LG_AT = /(?:\b(?:at|to|from|is|at a depth of|depth|and|between|through|thru|or|of|top|bottom|base|shoe|td|toc|down|off|until|till|surface|not|was|as|0)|[@,:=\-(~&\/])\s*(?:of\s+|at\s+|the\s+)?\(?$/;
    // ── where the texts and the targets of a command come from ──
    // Every text that the command changed in the well is read here, from the wells before and after (not from a list of commands): the title block, a note and a
    // group too. A text without quote marks that goes on behind a joining word with something that is a command of its own has swallowed that command.
    var LG_VERB = /^(?:delete|del|remove|erase|open|close|shut|unset|set|squeeze|unsqueeze|rename|re-?name|add|insert|install|put|place|run|pull|move|shift|raise|lower|bring|drop|change|make|replace|swap|extend|lengthen|shorten|duplicate|copy|perforate|perf|perfs|shoot|cement|toc|title|status|drawn|checked|approved|datum|rkb|kb|gl|ground|td|pbtd|formation|mark|label|labels|name|note|serial|maker|material|connection|conn|grade|rating|group|ungroup|select|undo|redo|hang|land|cut)\s+\S/i,
        LG_STRONG = /\s((?:(?:please|now)\s+)?(?:delete|remove|erase|rename|undo)\s+\S.*|(?:drawn|checked|approved)\s+by\s+\S.*)$/i;
    // behind a comma or a joining word: a state, a field by a short word, a line or a cable
    var LG_STATE = /^(?:(?:is|now|normally|currently|left|run)\s+)*(?:open|opened|closed|shut|set|unset|live|dummy|squeezed|planned)$/i, LG_SHORT = /^(?:sn|s\/n|ser\.?|len|drift|wp|mawp|max od|min id|qty|p\/n|pn)\s*[:#=]?\s*\S|^l\s*(?:[:=]\s*|\s)[\d.,]+/i,
        LG_LINE = /^(?:(?:an?|one|the)\s+)?(?:(?:hydraulic|electric(?:al)?|power|chemical|control|injection|fibre|fiber|fib(?:re|er)-optic|optical|capillary)\s+)+(?:lines?|cables?)\b|^cables?\s+(?:to|from)\b/i;
    var LG_MAIN = 'delete remove rename close squeeze insert install checked approved drawn status labels perforate formation title label lower raise shift serial'.split(' ');
    function _lgTail(t, env, f) {      // the part of a text that reads as a command → its words | ''
        var re = /\s*(?:,|;|:(?=\s)|\.(?=\s)|&|\+|\/(?!\s*\d))\s*|\s+[-\/\u2013\u2014]\s+|\s+(?:and|plus|also|then|but|with)\s+/gi, m, tail, r, st = LG_STRONG.exec(t);
        while ((m = re.exec(t))) {
            tail = t.slice(m.index + m[0].length).replace(/^(?:(?:and|also|then|plus|please|now|the|&)\s+)+/i, '').trim(); re.lastIndex = Math.max(m.index + 1, re.lastIndex - (/\s$/.test(m[0]) ? 1 : 0));
            if (!tail || m.index === 0) continue;
            if (LG_VERB.test(tail)) return tail;
            var w1 = /^([a-z]{4,})\s+\S/i.exec(tail); if (w1 && LG_MAIN.some(function (v) { return _oneOff(w1[1].toLowerCase(), v, 4) || _oneOff(v, w1[1].toLowerCase(), 4); })) return tail;      // a command word with a slip of the pen
            r = _fieldAt(tail); if (r && r.rest) return tail;
            if (f !== 'doc' && LG_STATE.test(tail) || LG_SHORT.test(tail) || LG_LINE.test(tail) || (f === 'rock' && /^(?:thick(?:ness)?|base|bottom|gross|net)\b/i.test(tail))) return tail;
            if (/\s(?:is|to|at|from)\s/i.test(tail) && /\d|\bis\b/i.test(tail) || /\d\s*(?:m|ft|feet|metres?|meters?|'|"|psi|kpa|bar|spf|lb\/ft|kg\/m|ppf|#)(?=$|[\s,;.)])/i.test(tail)) return tail;
            if (f !== 'note' && f !== 'doc' && FIELD_WORDS.some(function (w) { return w[0].length > 2 && w[1] !== 'bottom' && w[1] !== 'top' && w[1] !== 'depth' && w[1] !== 'side' && new RegExp('\\s' + _rx(w[0]) + '\\s+\\S', 'i').test(tail); })) return tail;
            _offering++; try { r = _one(tail, env); } catch (e) { r = null; } _offering--;
            if (r && r.cmd) return tail;
            if (f !== 'note' && tail.split(/\s+/).length >= 3) return tail;      // a joining word and a phrase: more than a name
        }
        if (!st && f === 'doc') st = /\s(\S+\s+by\s+\S.*)$/i.exec(t) || /\s(\S+ed\s+by\s+\S.*)$/i.exec(t) || (t.length < 60 && /\d\S*\s+((?:status|title|date)\s+\S.*)$/i.exec(t));
        // a state or a serial number at the end of a name, without a comma: "name S2 closed", "name HB tool sn A-77"
        if (!st && /^(?:name|label|serial)$/.test(f)) st = /\s\(?((?:open|opened|closed|shut|unset|(?:sn|s\/n|serial(?:\s+(?:no|number))?)\.?\s*[:#]?\s*\S+))\)?$/i.exec(t);
        if (!st) st = /\s((?:take|pull|leave|get)\s+\S.*\s(?:out|off|away))$/i.exec(t);
        return st ? st[1].trim() : '';
    }
    function _lgAllTexts(W) {      // {<id>.<field>: text} of everything a line can write
        var out = Object.create(null), F0 = ['name', 'label', 'note', 'serial', 'maker', 'material', 'conn', 'topEnd', 'botEnd', 'partNo', 'equip', 'grp', 'grade', 'pen', 'rock'], one = function (o, id) { F0.forEach(function (f) { if (typeof o[f] === 'string' && o[f]) out[id + '.' + f] = o[f]; }); };
        (W.strings || []).forEach(function (s) { one(s, s.id); if (s.pipe) one(s.pipe, s.id + 'p'); s.rows.forEach(function (r) { one(r, r.id); }); });
        ['perfs', 'plugs', 'forms', 'marks', 'lines'].forEach(function (k) { (W[k] || []).forEach(function (o) { one(o, o.id); }); });
        if (_isObj(W.ref)) one(W.ref, '*ref');
        (function walk(o, p) { Object.keys(_isObj(o) || Array.isArray(o) ? o : {}).forEach(function (k) { if (typeof o[k] === 'string') { if (o[k]) out[p + k + '.doc'] = o[k]; } else walk(o[k], p + k + '/'); }); })(W.doc, '*doc/');
        return out;
    }
    var LG_WHOLE = { page: 1, undo: 1, redo: 1, select: 1, sample: 1, layout: 1, template: 1, newModel: 1, setView: 1, setSheet: 1 };
    function _lgSource(X, c, W0) {
        var op = c.op, a = _isObj(c.args) ? c.args : {}, env = X.env, V = X.F, met = _metric(env), src = typeof c.src === 'string' ? c.src : '', s = _clean(src), low = s.toLowerCase(), no = function (t) { return X.fail('AMBIGUOUS', t); }, k, i, t, id;
        if (!src || _own(LG_WHOLE, op)) return true;
        var T0 = _lgAllTexts(W0), T1 = _lgAllTexts(X.W), ks = Object.keys(T1).filter(function (x) { return T0[x] !== T1[x]; }), args0 = _lgTexts(a, []).map(function (x) { return _norm(x).trim(); }).filter(function (x) { return x.length > 20; }), seen = Object.create(null);
        for (i = 0; i < ks.length; i++) {
            t = _norm(T1[ks[i]]).trim(); k = ks[i].slice(ks[i].lastIndexOf('.') + 1);
            // a text that is longer than its field is looked at whole, and is not cut
            var full = args0.filter(function (x) { return x.length > t.length && x.slice(0, t.length) === t; })[0], cutAt = full ? T1[ks[i]].length : 0; if (full) t = full; if (seen[t]) continue; seen[t] = 1;
            var p = low.lastIndexOf(t.toLowerCase()); if (p === -1 && cutAt) return X.fail('OUT_OF_RANGE', _q(t, 60) + ' is ' + t.length + ' characters long, and this text holds up to ' + cutAt + '. Make it shorter.'); if (p === -1 || !cutAt && low.indexOf('"' + t.toLowerCase().replace(/"/g, '""') + '"') !== -1) continue;
            // a rock that is not in the list: with a number in it, or one letter away from one that is
            if (k === 'rock' && !_rock(t)) {
                if (/\d/.test(t)) return no('Is ' + _q(t, 60) + ' the rock? It holds a number. Give a base or a thickness on its own, for example: formation Example sand from ' + (met ? '3040 m to 3100 m' : '10000 ft to 10200 ft') + '. If it is the text of the rock, put it in quote marks.');
                var rkN = ((X.L && X.L.ROCKS) || []).map(function (q) { return String(q.name || q.key).toLowerCase(); }).filter(function (q) { return t.length >= 4 && _lgNear(t.toLowerCase(), q); })[0];
                if (rkN) X.ask('Did you mean the rock ' + rkN + ' for ' + _q(t, 40) + '? It is kept as text, without a pattern. Press Enter again to keep it.');
            }
            var tail = _lgTail(t, env, k); if (!tail && cutAt) return X.fail('OUT_OF_RANGE', _q(t, 60) + ' is ' + t.length + ' characters long, and this text holds up to ' + cutAt + '. Make it shorter.'); if (!tail && /\/no\.doc$|^\*doc\/no/.test(ks[i])) { var tn1 = /^\S*\d\S*\s+([a-z]{3,}\s+\S.*)$/i.exec(t); if (tn1) tail = tn1[1]; } if (!tail) continue;
            var headT = s.slice(0, p + t.toLowerCase().lastIndexOf(tail.toLowerCase())).replace(/(?:\s*[,;:.&+\/]|\s+(?:and|plus|also|then|but|with|the|please|now|[-\u2013\u2014]))+\s*$/i, ''), two = headT + '; ' + tail + s.slice(p + t.length); two = two.replace(/\s+; /, '; ');
            return no('Is ' + _q(t, 60) + ' one text, or does a new command start at ' + _q(tail, 40) + '?' + (two.length < 130 && !/[<>]/.test(two) && _reads(two, env) ? ' For two commands write: ' + two + '.' : ' Write each command on its own, with a semicolon between them.') + ' For one text put it in quote marks.');
        }
        // a field without an item goes to what is selected: not when its text starts with the name of another item
        for (i = 0; op !== 'set' && op !== 'rename' && i < ks.length; i++) {
            var tn = _norm(T1[ks[i]]), pw = tn.replace(/^(?:the|our|my|this)\s+/i, '').split(' '), o3 = X.S.find(X.W, ks[i].split('.')[0]); if (!/\.(?:name|label)$/.test(ks[i]) || pw.length < (/^(?:the|our|my|this)\s/i.test(tn) ? 2 : 3) || !o3 || low.indexOf('"' + tn.toLowerCase()) !== -1 || !new RegExp('\\b(?:name|label|called|named)\\s+' + _rx(tn), 'i').test(low)) continue;
            for (var i1 = Math.min(3, pw.length - 1); i1 >= 1; i1--) { var h3 = _best(_find(pw.slice(0, i1).join(' '))).filter(function (h) { return h.how === 'exact'; }); if (h3.length === 1 && h3[0].key !== o3.obj.kind && _lgWell(X, W0) && (W0.strings || []).some(function (z) { return z.rows.some(function (q) { return q.kind === h3[0].key; }); })) return no('Is ' + _q(tn, 50) + ' the name of this item, or is the ' + pw.slice(0, i1).join(' ') + ' to be named ' + pw.slice(i1).join(' ') + '? For the first put it in quote marks. For the second write it on its own: set name of the ' + pw.slice(0, i1).join(' ') + ' to ' + pw.slice(i1).join(' ') + '.'); }
        }
        if (op === 'set' && !a.refs && typeof a.v === 'string' && /^(?:name|label|note|serial|maker|material|conn|equip|partNo|grade|topEnd|botEnd|grp)$/.test(a.f) && low.indexOf('"' + a.v.toLowerCase()) === -1) {
            var w = _norm(a.v).replace(/^(?:(?:the|our|my|of|for|a|an|this|that|existing|current|present|old)\s+)+/i, '').split(' '), on = Object.keys(T1).map(function (x) { return x.split('.')[0]; }), chg = ks.map(function (x) { return X.S.find(X.W, x.split('.')[0]); }).filter(Boolean), kinds = chg.map(function (f) { return f.obj.kind; });
            for (var i0 = 0; i0 < (a.f === 'note' ? 1 : Math.min(4, w.length - 1)); i0++) for (i = Math.min(i0 + 4, w.length - 1); i > i0; i--) {
                if (/^(?:run|set|pulled|ran|new|old|with|no|not)$/i.test(w.slice(i0, i).join(' '))) continue;
                var pre = w.slice(i0, i).join(' '), hit = _best(_find(pre)).filter(function (h) { return h.how !== 'fuzzy' || pre.length >= 5; }), cd = _byCode(X, pre), own = [];
                (X.W.strings || []).forEach(function (z) { if (_matchRows(X, z, pre).rows.length) own.push(z); });
                var other = cd ? kinds.indexOf(cd.s.rows[cd.i].kind) === -1 : (hit.length && !hit.some(function (h) { return kinds.indexOf(h.key) !== -1; })) || (own.length && !own.some(function (z) { return _matchRows(X, z, pre).rows.some(function (q) { return kinds.indexOf(z.rows[q].kind) !== -1; }); })) || /^(?:tubing|casing|liner|string)$/i.test(pre);
                if (/^(?:As|Is|It)$/.test(pre) && /[a-z]/.test(s.replace(a.v, ''))) continue;      // a name with capitals: "As Run Packer"
                if (other && /^(?:as|is|it|this|that)$/i.test(pre)) return no('Does the ' + (a.word || a.f) + ' start with the word "' + _norm(a.v).split(' ')[0] + '"? If it does, put the text in quote marks: "' + _norm(a.v).replace(/"/g, '') + '".');
                if (other) return no('Does ' + _q(pre) + ' say which item is meant? ' + (chg[0] ? _q((X.S.find(W0, chg[0].obj.id) || chg[0]).obj.name || chg[0].type, 40) + ' is selected. ' : '') + 'Write: set ' + (a.word || a.f) + ' of the ' + pre + ' to ' + w.slice(i).join(' ') + '. If it is a part of the text, put the text in quote marks.');
            }
        }
        // the depth of the line lies inside another tool, so the item stands elsewhere than typed: confirmed, not only noted
        var off = /^(?:place|placeRef|moveRef|moveRow|set)$/.test(op) && X.lines.slice(X.n0 || 0).filter(function (l) { return l.kind === 'note' && /^That depth .* is inside .*: placed /.test(l.text); })[0];
        if (off) {
            var offD = /\(([^)]*)\) is inside .*: placed \S+ it at (.+?)\.$/.exec(off.text), doL = /^(?:move|set)/.test(op) && offD ? X.lines.slice(X.n0 || 0).filter(function (l) { return l.kind === 'do' && l.text.indexOf(' to ' + offD[1]) !== -1; })[0] : null;
            if (doL) doL.text = _clip(doL.text.replace(' to ' + offD[1], ' to ' + offD[2] + ', beside the tool at ' + offD[1]));
            X.ask(off.text + ' Press Enter again if that is right.');
        }
        // an end that this entry gave a string, and an item below it: the two lines do not agree
        if (X.lgU) {
            var D1 = X.S.depths(X.W).byString, ends = X.lgU.ends = X.lgU.ends || {};
            var hasU = function (x) { return /\d\s*(?:m|ft|'|feet|met|mtr)/i.test(x); };      // one with and one without a unit is refused as such at the end
            for (k in ends) if (op === 'place' && hasU(ends[k].src) === hasU(src) && Array.isArray(a.mds) && D1[k] && D1[k].bot > ends[k].md + 0.05 && a.mds.some(function (d) { return d > ends[k].md + 0.05; })) return no(_q(ends[k].src, 50) + ' ends the string at ' + V.depth(ends[k].md) + ', and ' + _q(src.trim(), 50) + ' is below that. Correct one of the two depths, or write them in two entries.');
            var D0 = X.S.depths(W0).byString; if (!/^(?:place|placeRef|addRun|joints|run)$/.test(op) && !/\bof\s+(?:tubing|casing|pipe|liner)\b/i.test(src)) Object.keys(D1).forEach(function (q) { if (D0[q] && Math.abs(D1[q].bot - D0[q].bot) > 0.011 && Object.keys(a).some(function (y) { return _fin(a[y]) && Math.abs(a[y] - D1[q].bot) < 0.02; })) ends[q] = { md: D1[q].bot, src: src.trim() }; });
        }
        // a line that names no string works on the string of the line before it: said, when that is not the string that was chosen
        if (X.i > 0 && !a.on && !a.str && !a.refs && !a.ref && X.cur && X.cur !== X.cur0 && X.str0[X.cur] && /^(?:joints|addRun|pipe|run|tail|spaceOut|extend|setBottom|place|placeRef)$/.test(op) && !/\b(?:shoe|casing|liner|tubing|string|collar|centrali[sz]er)\b/i.test(src)) X.ask('No string is named: ' + _q(src.trim(), 50) + ' is taken for ' + _string(X.W, X.cur).name + ', the string of the line before. For another one name it in the line. Press Enter again to go ahead.');
        // what a line adds beside something of its kind that is there
        var A = _lgWell(X, W0), B = _lgWell(X, X.W), made = Object.keys(B).filter(function (x) { return !A[x]; }), old = Object.keys(A).filter(function (x) { return !!B[x]; }), the = /^(?:(?:put|set|place|install|run|position|hang|land|locate)\s+)?(?:the|our|my|this|that|existing)\s+/i.test(s), depOf = function (x) { return A[x].dep.filter(_fin)[0]; }, asked1 = false;
        if (/^(?:place|placeRef|form|mark|plug|perf)$/.test(op)) for (i = 0; i < made.length; i++) {
            id = made[i]; var y = B[id], f1 = X.S.find(X.W, id), o1 = f1 && f1.obj; if (!o1 || y.pipe || y.t === 'string') continue;
            var kin = old.filter(function (x) { var o2; if (A[x].t !== y.t) return false; o2 = X.S.find(W0, x).obj; return y.t === 'row' || y.t === 'plugs' ? o2.kind === o1.kind : false; });
            if (!the && kin.length && (op === 'placeRef' && _isObj(a.ref) && a.ref.t === 'bottom' && !/\b(?:bottom|end|below|under|tail)\b/i.test(s)) && !/^(?:add|insert)\b/i.test(s)) X.ask('There is ' + (kin.length === 1 ? 'one' : 'more than one') + ' already: ' + _shortName(X.S.find(W0, kin[0]).obj) + ' at ' + V.depth(depOf(kin[0])) + '. This line has no depth and adds another one at ' + V.depth(y.dep[0]) + '. To change the one that is there write, for example: set length of the ' + String(a.typed || _shortName(o1)).replace(/[\s,]+$/, '').toLowerCase() + ' to ' + (met ? '2 m' : '6 ft') + '. Press Enter again to add another one.');
            if (the && kin.length) X.ask('There is ' + (kin.length === 1 ? 'one' : 'more than one') + ' already: ' + _shortName(X.S.find(W0, kin[0]).obj) + ' at ' + V.depth(depOf(kin[0])) + '. This line adds another one. To move the one that is there write: move the ' + String(a.typed || _shortName(o1)).toLowerCase() + ' to ' + _dTxt(y.dep[0], met) + '. Press Enter again to add another one.');
            // "put packer at D" (set, place, install) beside one that is in the string: another one, or the one that is there? "add", "insert", "new" and "second" say it
            if (!the && op === 'place' && y.t === 'row' && !asked1 && /^(?:put|set|place|install)\s/i.test(s) && !/^\S+\s+(?:(?:a|an|one)\s+)?(?:new|another|second|2nd|third|3rd|fourth|4th|extra|additional)\s/i.test(s)) {
                var twin1 = kin.filter(function (x) { return A[x].sid === y.sid && !(X.rows0 && !X.rows0[x]); }).sort(function (p1, q1) { return Math.abs(depOf(p1) - y.dep[0]) - Math.abs(depOf(q1) - y.dep[0]); }), tw = String(a.mds && a.mds.length > 1 ? _shortName(o1) : a.typed || _shortName(o1)).toLowerCase();
                if (twin1.length) { asked1 = true; X.ask('There is ' + (twin1.length === 1 ? 'one' : 'more than one') + ' already: ' + _shortName(X.S.find(W0, twin1[0]).obj) + ' at ' + V.depth(depOf(twin1[0])) + '. Add a second one, or move the one at ' + V.depth(depOf(twin1[0])) + '? To move it write: move the ' + tw + (twin1.length > 1 ? ' at ' + _dTxt(depOf(twin1[0]), met) : '') + ' to ' + _dTxt(y.dep[0], met) + '. Press Enter again to add another one.'); }
            }
            if (y.t === 'perfs') {
                var over = old.filter(function (x) { return A[x].t === 'perfs' && Math.min(A[x].dep[1], y.dep[1]) - Math.max(A[x].dep[0], y.dep[0]) > EPS; })[0];
                if (over) { var n0 = (W0.perfs || []).slice().sort(function (p1, q1) { return p1.top_ft - q1.top_ft; }).map(function (q1) { return q1.id; }).indexOf(over) + 1; X.ask('There is a perforation at ' + V.depth(A[over].dep[0]) + ' to ' + V.depth(A[over].dep[1]) + ' already, and this line adds another one over it. To change the one that is there write, for example: set status of perforation ' + n0 + ' to ' + (o1.status || 'squeezed') + '. Press Enter again to add another one.'); }
            }
            if (y.t === 'forms' || y.t === 'marks') {
                var nm = String(o1.name || '').trim().toLowerCase(), twin = low.indexOf('"' + nm) !== -1 ? null : old.filter(function (x) { return A[x].t === y.t && _lgNear(nm, String(A[x].name || '').trim().toLowerCase()); })[0];
                if (twin) X.ask('Did you mean ' + _q(A[twin].name, 40) + ' at ' + V.depth(depOf(twin)) + '? This line adds another one called ' + _q(o1.name, 40) + '. To move the one that is there write: move ' + (y.t === 'marks' ? 'the mark ' : '') + A[twin].name + ' to ' + _dTxt(y.dep.filter(_fin)[0], met) + '. Press Enter again to add another one.');
            }
        }
        return true;
    }
    // two names that differ by a slip of the pen: the same words, each with one letter wrong, or two in a long one
    function _lgNear(a, b) {
        var p = a.split(/\s+/), q = b.split(/\s+/), i; if (a === b) return false; if (p.join('') === q.join('')) return true; if (p.length !== q.length) return false;
        for (i = 0; i < p.length; i++) if (p[i] !== q[i] && (/\d/.test(p[i] + q[i]) || !(_oneOff(p[i], q[i], 4) || _oneOff(q[i], p[i], 4) || (Math.min(p[i].length, q[i].length) >= 7 && _lgDist(p[i], q[i]) <= 2)))) return false;
        return true;
    }
    function _lgDist(a, b) { var d = [], i, j, u; for (j = 0; j <= b.length; j++) d[j] = j; for (i = 1; i <= a.length; i++) { u = d[0]; d[0] = i; for (j = 1; j <= b.length; j++) { var x = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, u + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1)); u = x; } } return d[b.length]; }
    function _verify(X, c, W0) {
        var src = typeof c.src === 'string' ? c.src : '', op = c.op, a = _isObj(c.args) ? c.args : {}, env = X.env, F = _F(), V = X.F;
        if (!_lgSource(X, c, W0)) return false;
        if (!src || _own(LG_SKIP, op)) return true;
        var s = _fracs(_norm(src)).replace(/[\s.!]+$/, '').replace(LIST_MARK, ''), s0 = s, bare = s.replace(/(^|[\s(,:=])"(?:[^"]|"")*"/g, '$1 '), no = function (t) { return X.fail('AMBIGUOUS', t); };
        if (/\?/.test(bare)) return no('The line has a question mark. Leave it out when the line is right.');
        var names = _lgStored(op, a), low = s.toLowerCase(), i, k;
        // a stored name stands in the line as it is stored, and nothing of it was cut off
        for (i = 0; i < names.length; i++) {
            var nm = _norm(names[i].v).toLowerCase(), q = low.lastIndexOf('"' + nm.replace(/"/g, '""') + '"'), tail;
            if (q !== -1) { s = s.slice(0, q) + ' '.repeat(nm.length + 2) + s.slice(q + nm.length + 2); low = s.toLowerCase(); continue; }
            if (names[i].f === 'name' && (tail = /\b(?:called|named|,\s*name|rename\s.*?\s(?:to|as)|call\s+the\s+\S+)\s+("?)(\S.*)$/i.exec(s)) && !tail[1] && (tail[2].toLowerCase().indexOf(nm) === 0 ? tail[2] : tail[2].replace(TEXT_LEAD, '')).toLowerCase().split(/,|\sat\s\d/)[0].trim().indexOf(nm) > 0) return no('Is the name ' + _q(tail[2].split(/,/)[0].trim()) + ', or ' + _q(names[i].v) + '? Put it in quote marks.');
            q = low.lastIndexOf(nm); var en = X.L.entry(a.key || ''); if (q === -1 && en && nm.indexOf(en.name.toLowerCase()) !== -1 && (' ' + nm + ' ').replace(' ' + en.name.toLowerCase() + ' ', ' ').split(' ').every(function (w) { return !w || (' ' + low.replace(/[,;:()#]/g, ' ') + ' ').indexOf(' ' + w + ' ') !== -1; })) {
                nm.split(' ').forEach(function (w) { if (!/\d/.test(w)) return; var p1 = (' ' + low + ' ').search(new RegExp('[\\s#]' + _rx(w) + '(?=[\\s,;:)])')); if (p1 !== -1) { s = s.slice(0, p1) + ' '.repeat(w.length) + s.slice(p1 + w.length); low = s.toLowerCase(); } });
                continue;
            }      // "packer A" is stored as Production packer A, and the preview says so
            if (q === -1) { if (names[i].must) return no('The name would be stored as ' + _q(names[i].v) + ', and the line does not say that. Put the name in quote marks.'); continue; }
            // a word that was dropped at the end of a name: "Packer test depth at 1730"
            if (names[i].must && /^\s+depth\s+(?:at|@|is|:)/i.test(s.slice(q + nm.length))) return no('Is the word depth a part of the name? Then write it in quote marks: "' + names[i].v + ' depth". If not, leave it out.');
            s = s.slice(0, q) + ' '.repeat(nm.length) + s.slice(q + nm.length); low = s.toLowerCase();
        }
        // any other text in quote marks that the command took as it stands
        _lgTexts(a, []).forEach(function (t) { var qt = '"' + _norm(t).toLowerCase().replace(/"/g, '""') + '"', p0 = low.indexOf(qt); if (t && p0 !== -1) { s = s.slice(0, p0) + ' '.repeat(qt.length) + s.slice(p0 + qt.length); low = s.toLowerCase(); } });
        if (op === 'setDoc') return true;
        var A = _lgWell(X, W0), B = _lgWell(X, X.W), ids = Object.keys(B), moved = ids.filter(function (id) { return !A[id] || JSON.stringify(A[id]) !== JSON.stringify(B[id]); });
        var made = moved.filter(function (id) { return !A[id]; }), idle = !moved.length && !Object.keys(A).some(function (id) { return !B[id]; });
        function near(list, v, tol) { return list.some(function (x) { return _fin(x) && Math.abs(x - v) <= (tol || 0.0101) + 1e-6 * Math.abs(v); }); }
        function all(M, list, f) { var o = []; list.forEach(function (id) { if (M[id]) o = o.concat(M[id][f].filter(_fin)); }); return o; }
        // only the named string changes (and what hangs in it)
        var strs = moved.filter(function (id) { return B[id].t === 'string'; }).map(function (id) { return id; });
        if (/^(?:place|placeRef|stringTo|casing|toc|joints|addRun|tail|section|innerTo)$/.test(op) && strs.length > 1) {
            var top = strs.filter(function (id) { var z = _string(X.W, id); return !z || !z.in || strs.indexOf(z.in) === -1; });
            if (top.length > 1) return no('This line would change ' + top.length + ' strings: ' + top.map(function (id) { return _q(_string(X.W, id).name); }).join(', ') + '. Name one of them.');
        }
        // the numbers
        var bore = !!a.bore && (op === 'innerTo' || op === 'line'); if (bore) s = _tight(s);
        var N = _lgNumbers(s, env); if (N[0] && N[0].odd) return no('Is ' + _q(N[0].odd) + ' in metres? Write the unit alone behind the number, for example 2500 m.');
        if (bore) { var bt = _lgBore(X, c, W0, N, moved); if (bt) return no(bt); N = N.filter(function (n) { if (n.done) s = s.slice(0, n.at) + ' '.repeat(n.end - n.at) + s.slice(n.end); return !n.done; }); }
        var explicit = {}, args = _lgNums(a, []), refs = !!a.rel || /^(?:moveRef|delRef|set|setIval|replace|dup|line|joints|addRun|placeRef|innerTo)$/.test(op), page = _unitOf(_metric(env) ? 'm' : 'ft');
        var sel = N.filter(function (n) { n.role = n.cat === 'size' || n.cat === 'wt' ? n.cat : (n.other ? 'value' : (!n.u && /\b(?:rows?|strings?)\s+(?:\d+\s*(?:-|,|to|and)\s*)*$/.test(n.before) ? 'free' : (LG_DIST.test(n.after) ? 'dist' : (LG_LEN.test(n.after) || LG_LENB.test(n.before) ? 'len' : (n.cat === 'length' || LG_AT.test(n.before) ? 'depth' : 'free'))))); return n.role === 'depth'; });
        sel.forEach(function (n) { if (n.u) explicit[n.u.unit] = n.u; });
        var lenU = {}; N.forEach(function (n) { if ((n.role === 'len' || /^(?:joints|addRun|spaceOut)$/.test(op)) && n.u && n.u.cat === 'length') lenU[n.u.unit] = n.u; }); lenU = Object.keys(lenU).length === 1 ? lenU[Object.keys(lenU)[0]] : page;
        var one = Object.keys(explicit).length === 1 ? explicit[Object.keys(explicit)[0]] : page, lastDep = sel[sel.length - 1];
        var dNew = all(B, idle ? ids : moved, 'dep'), dOld = all(A, Object.keys(A), 'dep'), lNew = all(B, idle ? ids : moved, 'len').concat(moved.filter(function (id) { return A[id]; }).reduce(function (o, id) { return o.concat(B[id].dep.map(function (x, j) { return _fin(x) && _fin(A[id].dep[j]) ? Math.abs(x - A[id].dep[j]) : null; }), B[id].len.map(function (x, j) { return _fin(x) && _fin(A[id].len[j]) ? Math.abs(x - A[id].len[j]) : null; })); }, []).filter(_fin));
        // a number with a plus in front is a distance: it can move something, it cannot say where a thing stands
        var plus = N.filter(function (n) { return /(?:^|[\s(,])\+\s*$/.test(n.before) && /^(?:depth|dist|free|len)$/.test(n.role); })[0];
        if (plus && op !== 'setRef' && !(_fin(a.by_ft) && Math.abs(Math.abs(a.by_ft) - (plus.u || page).toCanon(plus.v[0])) < 0.0101)) return no('Is ' + _q('+' + plus.raw) + ' a distance or a depth? For a depth leave the plus out. To move an item write, for example: move the packer down ' + (_metric(env) ? '3 m.' : '10 ft.'));
        if (op === 'place' && Array.isArray(a.mds)) {
            var one0 = String(a.typed || 'item'), dt = a.mds.map(function (d) { return _dTxt(d, _metric(env)); });
            // a second depth above the first one, without a word between them or a plural: "packer at 7000 ft, 6 ft" gives a depth and a length
            if (a.mds.length > 1 && a.mds.some(function (d, q) { return q > 0 && d < a.mds[q - 1]; }) && !/\band\b|&/i.test(bare) && !/[^s]s$/i.test(one0)) return no('Is ' + _q(dt[dt.length - 1]) + ' another depth, or the length? For ' + (dt.length === 2 ? 'two' : dt.length) + ' of them write: ' + one0 + ' at ' + dt.slice(0, -1).join(', ') + ' and ' + dt[dt.length - 1] + '. For the length write: ' + one0 + ' at ' + dt[0] + ', length ' + dt[1] + '.');
            if (/\d\s*[a-z']*\s+long\s+\d/i.test(bare)) return no('Which number is the depth, and which one the length? Write: ' + one0 + ' at ' + (_metric(env) ? '2100 m, length 2 m.' : '7000 ft, length 6 ft.'));
            // "pup joint 10 ft": a small number without the word at is as likely the length
            if (a.mds.length === 1 && a.mds[0] > EPS && a.mds[0] < 60 && !/(?:\bat\b|@|\bdepth\b|\bto\b|\bfrom\b)/i.test(bare)) return no('Is ' + _q(dt[0]) + ' the depth of the ' + one0 + ', or its length? For the depth write: ' + one0 + ' at ' + dt[0] + '. For the length give the depth too: ' + one0 + ' at ' + (_metric(env) ? '2100 m' : '7000 ft') + ', length ' + dt[0] + '.');
        }
        var tvd = Array.isArray(c.tvd) ? c.tvd.map(function (t) { return t.tvd_ft; }) : [];
        var tdOf = X.S.depths(X.W).td;
        for (i = 0; i < N.length; i++) {
            var n = N[i], v = n.v[0], ok = false, u = n.u || one, ft = _fin(v) && u.toCanon ? u.toCanon(v) : NaN, pg = page.toCanon(v);
            if (n.role === 'depth') {
                // "packer at 4.201 ft": 4.2 ft, or 4201 ft with a point between the thousands?
                if (/^(?:place|form|mark|plug|perf|stringTo|casing|section|td)$/.test(op) && !F.dc() && /^[1-9]\d?\.\d{3}$/.test(n.raw.replace(/\s*[a-z'].*$/i, '')) && near(dNew, ft) && !(_fin(tdOf) && ft * 1000 > 1.1 * tdOf)) X.ask('Is ' + _q(n.raw) + ' a depth of ' + V.depth(ft) + '? For thousands write the number without a point: ' + n.raw.replace('.', '') + '. Press Enter again if it is right.');
                // the first number of "10 ft pup joint at 7000 ft" is a length, the only one of a line is its depth
                if (/^\s*(?:(?:add|insert|place|put|set|run|install|a|an|the)\s+)*$/.test(n.before) && n.cat === 'length' && (sel.length > 1 || /\b(?:above|below|under|over|beneath|(?:at|on) the (?:top|bottom|end))\b/.test(n.after))) { n.role = 'len'; if (!(ok = near(lNew, ft))) return no('The length ' + _q(n.raw) + ' is not the length of anything this line would add.'); continue; }
                ok = near(dNew, ft) || near(tvd, ft) || (refs && n !== lastDep && near(dOld, ft)) || (/^(?:delRef|set|setIval|replace|dup|line)$/.test(op) && near(dOld, ft)) || (/^(?:delRef|set|setIval|replace|dup|moveRef)$/.test(op) && (op !== 'moveRef' || n !== lastDep) && Object.keys(A).some(function (id) { var q = A[id].dep; return /^(?:row|perfs|plugs|forms)$/.test(A[id].t) && _fin(q[0]) && _fin(q[1]) && ft >= q[0] - 0.01 && ft <= q[1] + 0.01; })) || (/\b(?:from|was|not|instead of)\s*$/.test(n.before) && refs && near(dOld, ft, 2)) || (_fin(a.by_ft) && near([Math.abs(a.by_ft)], ft));
                // the depth is taken there already: the item stands beside it, and a note says so
                if (!ok && Array.isArray(a.mds) && near(a.mds, ft) && X.lines.some(function (l) { return l.kind === 'note' && l.text.indexOf(V.depth(ft)) !== -1; })) ok = true;
                if (!ok && op === 'set') ok = near(lNew, ft) || args.some(function (x) { return Math.abs(x - v) < 1e-6 || Math.abs(x - ft) <= 0.0101; });
                if (!ok && /^(?:joints|addRun|section|spaceOut)$/.test(op)) ok = near(lNew, ft) || near(args, ft);
                // 2570 beside 1650 m: read in the unit of the page, not in that of the depth beside it
                if (!ok && !n.u && one !== page && near(dNew, pg)) return no('The depth ' + _q(n.raw) + ' has no unit, and another depth of this line is in ' + _unitName(one.unit) + '. Write the unit behind each depth.');
                if (!ok && !n.u) { if (/^(?:string|row|casing|liner)?\s*$/.test(n.before.slice(-7)) || _lgFree(v, args, B, ids, moved, n, near, all, env)) ok = true; }
                if (!ok) return no('The line gives ' + _q(n.raw) + ' as a depth, and nothing would stand there. Write the item, then at, then its depth, for example: ' + (_metric(env) ? 'packer at 2500 m.' : 'packer at 8200 ft.'));
            } else if (n.role === 'dist') {
                if (!n.u) ft = pg;
                ok = near(args.concat(args.map(Math.abs)), ft) || near(lNew, ft);
                if (!ok) return no('The distance ' + _q(n.raw) + ' is not used in what this line would do.');
                if (/(?:\b(?:at|to)|@)\s*$/.test(n.before) && /^\s*(?:above|below|over|under|beneath)/.test(n.after) && ft > 500 && !/above|over/.test(n.after.slice(0, 8)) && !near(dNew, ft)) return no('Is ' + _q(n.raw) + ' the depth, or the distance from the item behind it? Give one of the two: the depth with at, or the distance without at.');
            } else if (n.role === 'len') {
                if (!n.u) ft = lenU.toCanon(v);
                ok = near(lNew, ft) || near(args.map(Math.abs), ft) || near(dNew, ft) || (!n.u && /^(?:joints|addRun|spaceOut)$/.test(op) && near(args, one.toCanon(v))) || (!n.u && _lgFree(v, args, B, ids, moved, n, near, all, env));
                if (!ok) return no('The length ' + _q(n.raw) + ' is not used in what this line would do.');
            } else if (n.role === 'size' || n.role === 'free') {
                var inch = n.u && n.u.metric ? n.u.toCanon(v) : v, zs = all(B, idle ? ids : moved, 'sz').concat(all(A, Object.keys(A), 'sz'), args);
                ok = near(zs, inch, 0.021) || (n.role === 'free' && (near(dNew, ft) || (refs && near(dOld, ft)))) || (n.role === 'free' && _lgFree(v, args, B, ids, moved, n, near, all, env));
                if (!ok && n.role === 'size' && op === 'set') ok = near(zs.concat(all(B, moved, 'len')), inch, 0.021) || near(all(B, moved, 'len'), inch / 12);
                if (!ok) return no('The number ' + _q(n.raw) + ' is not used in what this line would do. Leave it out, or say what it is.');
            } else if (n.role === 'wt') {
                ok = all(B, moved, 'wt').concat(all(A, Object.keys(A), 'wt'), args).some(function (x) { return Math.abs(x - n.u.toCanon(v)) <= 0.012 * x; });
                if (!ok) return no('The weight ' + _q(n.raw) + ' is not the weight of anything this line would change.');
            } else if (n.role === 'value') {
                var cv = n.other.toCanon ? n.other.toCanon(v) : v; ok = args.some(function (x) { return Math.abs(x - v) < 1e-6 || Math.abs(x - cv) <= 1e-3 * Math.max(1, Math.abs(cv)); }) || _lgFree(v, args, B, ids, moved, n, near, all, env);
                if (!ok) return no('The value ' + _q(n.raw + ' ' + (n.other.unit || '')) + ' is not used in what this line would do.');
            }
        }
        if (op === 'moveRef' && _fin(a.by_ft) && Math.abs(a.by_ft) > 500) { var tdB = X.S.depths(W0).td; if (_fin(tdB) && dNew.some(function (x) { return x > tdB + 1 && !near(dOld, x, 1); })) return no('That is a long way: ' + V.len(Math.abs(a.by_ft)) + ' down ends below the total depth of the well. If it is the depth, write: to ' + _dTxt(Math.abs(a.by_ft), _metric(env)) + '.'); }
        // "4 GLM at 6300 ft": a whole number without a unit beside a tool is a size, a count, or its own number
        // ("jar 4.0" too: a number with a decimal behind the name, without a unit)
        if (/^place/.test(op) && !_isPipe(a.key)) {
            var szN = X.lines.map(function (l) { return /^The number (\d{1,2}(?:[.,]\d+)?) was read as (\S+), a pipe size/.exec(l.text); }).filter(Boolean)[0], szD = szN && /[.,]/.test(szN[1]);
            if (szN && new RegExp((szD ? '^(?!(?:(?:add|insert|place|put|set|run|install|the|a|an|one|new)\\s+)*[\\d.,]+\\s).*\\s' : '(?:^|\\s)') + _rx(szN[1]) + '(?=\\s)', 'i').test(s0))
                X.ask('Is ' + szN[1] + ' the size of the ' + _shortName(X.L.entry(a.key) || { name: 'item' }).toLowerCase() + '? It is taken as ' + szN[2] + '. ' + (szD ? 'For something else write its word and unit, for example: length ' + (_metric(env) ? '2 m' : '6 ft') + '.' : 'For its number write it in quote marks as the name; for several of them give each depth.') + ' Press Enter again to go ahead.');
        }
        // "4530 ft below the liner top": so far from the item that it is as likely a depth
        if (op === 'placeRef' && _fin(a.dist_ft) && a.dist_ft > 1000) X.ask('Is ' + _dTxt(a.dist_ft, _metric(env)) + ' the distance from the item named behind it? If it is the depth write: ' + String(a.typed || 'item') + ' at ' + _dTxt(a.dist_ft, _metric(env)) + '. Press Enter again to go ahead.');
        // the other way round: what a new thing is given for its place comes from the line
        if (/^place(?:Ref)?$/.test(op) && !/\blong\b|\blength\b|\blen\b/i.test(s)) for (i = 0; i < made.length; i++) { var y = B[made[i]]; if (y.t === 'row' && !y.pipe && y.len[0] > 45) return no('This would add an item ' + V.len(y.len[0]) + ' long. ' + (op === 'place' ? 'Two depths behind an item are its top and its bottom. To move the one that is there write: move the ' + String(a.typed || 'item') + ' to ' + _dTxt(y.dep[1], _metric(env)) + '. ' : '') + 'To add one give its depth and its length.'); }
        if (op === 'place' && /\bfrom\b/i.test(s)) for (i = 0; i < made.length; i++) { var kd = X.S.find(X.W, made[i]).obj.kind, here = Object.keys(A).filter(function (id) { return A[id].t === 'row' && !A[id].pipe && Math.abs(A[id].dep[0] - a.mds[0]) < 2 && X.S.find(W0, id).obj.kind === kd; })[0]; if (here) return no('There is one at ' + V.depth(A[here].dep[0]) + ' already. To move it write: move the ' + String(a.typed || 'item') + ' to ' + _dTxt(B[made[i]].dep[1], _metric(env)) + '. To add another one give its depth and its length.'); }
        if ((op === 'place' || op === 'placeRef') && /\s(?:to|at|from|in|on|of|and|with|by)$/i.test(String(a.typed || ''))) return no('I read ' + _q(a.typed) + ' as ' + _q((X.L.entry(a.key) || { name: '?' }).name) + '. Write the whole name of the item, or write the line about the string in another way, for example: 7" liner shoe at ' + (_metric(env) ? '3200 m.' : '10500 ft.'));
        if ((op === 'place' || op === 'placeRef') && /"/.test(String(a.typed || '')) && !a.literal) return no('The text in quote marks stands in the middle of the item. Write the name behind it, for example: ' + (_metric(env) ? 'packer at 2500 m' : 'packer at 8200 ft') + ', name "Set 1".');
        if ((op === 'place' || op === 'placeRef') && a.how !== 'exact' && /^(?:-\s+)?(?:add\s+)?(?:formations?|fm|layer|zone|mark|marker)\s/i.test(src)) return no('Is this a ' + (/mark/i.test(src.slice(0, 12)) ? 'mark' : 'formation') + '? I read the item ' + _q((X.L.entry(a.key) || { name: '?' }).name) + '. Put the name in quote marks.');
        if (op === 'place' || op === 'placeRef') { var pw = a.how === 'fuzzy' ? String(a.typed || '').toLowerCase().split(' ').filter(function (w) { return PLACEW.some(function (e) { return _oneOff(w, e, 4); }); })[0] : null; if (pw) return no('What does ' + _q(pw) + ' say here? Write the item, then at, then the depth of its top.'); }
        if (op === 'set' && a.f === 'grade' && /\s/.test(String(a.v || '').trim()) || (Array.isArray(a.opts) && a.opts.some(function (o) { return o.f === 'grade' && /\s/.test(String(o.v || '').trim()); }))) return no('A grade is one word, such as L80 or P110. Leave the rest of ' + _q(op === 'set' ? a.v : 'the grade') + ' out.');
        // a bore of 2.313 on a page in metres is no bore of 2.3 millimetres
        for (i = 0; i < X.lines.length; i++) { var mm = /^No unit was given: the (.*?) ?([\d.,]+) is read in millimetres/.exec(X.lines[i].text); if (mm && parseFloat(mm[2].replace(',', '.')) < 25) return no('Is the ' + mm[1].replace(/^(?:id|od)$/i, function (x) { return x.toUpperCase(); }) + ' ' + mm[2] + ' in inches or in millimetres? Write the unit behind it, for example ' + mm[2] + ' in.'); }
        // "packer at 657 m" and then "top of the packer at 510 m": one packer that moved, or two of them
        if (X.lgU) {
            if (/^(?:moveRef|set)$/.test(op) && !/\b(?:move|shift|raise|lower|pull|set|put|bring|slide|change)\b/i.test(src)) for (i = 0; i < moved.length; i++) if (X.lgU.made[moved[i]] && B[moved[i]].t === 'row' && args.some(function (x) { return near(B[moved[i]].dep, x); })) return no('This entry adds the ' + _q(X.S.find(X.W, moved[i]).obj.name) + ' at ' + V.depth(A[moved[i]].dep[0]) + ', and this line gives its depth again. Leave one of the two out, or write add in front for another one.');
            made.forEach(function (id) { X.lgU.made[id] = 1; });
        }
        // for the entry as a whole: depths and lengths without a unit beside some in the other unit
        if (X.lgU) { N.forEach(function (n) { if (/^(?:depth|len|dist)$/.test(n.role) && n.u && n.u.cat === 'length') X.lgU.u[n.u.unit] = 1; }); if (sel.some(function (n) { return n.role === 'depth' && !n.u; }) && !Object.keys(explicit).length && !tvd.length) X.lgU.none = X.lgU.none || src; }
        // a misspelt casing or tubing: the line is about the string, not about one more joint of it
        if ((op === 'place' || op === 'placeRef') && a.how === 'fuzzy' && _isPipe(a.key)) return no('Did you mean ' + X.L.entry(a.key).name.toLowerCase() + ' for ' + _q(a.typed) + '? Write the line again with that word.');
        // a second layer or mark with the name of one that is there
        if (op === 'form' || op === 'mark') for (i = 0; i < made.length; i++) {
            var z = B[made[i]]; k = String(z.name || '').trim().toLowerCase(); if (k !== String(a.name || '').trim().toLowerCase()) continue; if (src.toLowerCase().indexOf('"' + k) !== -1) continue;
            var twin = Object.keys(A).filter(function (id) { return A[id].t === z.t && String(A[id].name || '').trim().toLowerCase() === k; })[0];
            if (twin) return no('There is a ' + (op === 'form' ? 'formation' : 'mark') + ' ' + _q(z.name) + ' at ' + V.depth(A[twin].dep.filter(_fin)[0]) + ' already. To move it write: move ' + (op === 'form' ? '' : 'the mark ') + z.name + ' to ' + _dTxt(z.dep.filter(_fin)[0], _metric(env)) + '. For another one of that name put the name in quote marks.');
        }
        // a string and a place beside something: the string ends (or starts) there, or the line is about a run of pipe with a length. Nothing in between
        if (a.rel && !near(dNew, a[a.rel.key])) return no('The string would not end at ' + V.depth(a[a.rel.key]) + ', as the line says. Write the depth itself, for example: tubing to ' + _dTxt(a[a.rel.key], _metric(env)) + '.');
        if (op === 'setRef' && /\b(?:above|over)\s+(?:the\s+)?(?:ground|gl)\b|\bagl\b/i.test(s) && !(_fin(X.W.ref.gl_ft) && N.some(function (n) { return n.v && near([X.W.ref.elev_ft - X.W.ref.gl_ft], (n.u || page).toCanon(n.v[0])); }))) return no('The height above the ground is not what would be stored. Write the height of the datum above sea level.');
        if (/^place(?:Ref)?$/.test(op) && _isPipe(a.key) && !made.some(function (id) { return !B[id].pipe; })) {
            var P0 = _pipeLine(X, W0), P1 = _pipeLine(X, X.W);
            if (P0 === P1) return no('This line would change nothing: there is pipe of that kind already. To end the string at a depth write, for example: tubing to ' + (_metric(env) ? '2500 m' : '8200 ft') + '. For another pipe give its size and its length.');
        }
        // the words
        if (/^place$/.test(op) && /\b(?:bottom|base|middle|mid|cent(?:er|re))\s+(?:of|element|depth|at)\b/i.test(s)) return no('An item is placed by its top. Give the depth of its top, or move it after it is there: set bottom of the ' + String(a.typed || 'item').replace(/^(?:bottom|base|middle|mid|center|centre)\s+/i, '') + ' to ' + _dTxt(a.mds ? a.mds[0] : 0, _metric(env)) + '.');
        var W = _lgWords(op), own = Object.create(null), put = function (t) { String(t).toLowerCase().split(/[^a-z0-9_'\/-]+|\s+/).forEach(function (w) { if (w) { own[w] = 1; w.split(/[-\/]/).forEach(function (p) { if (p) own[p] = 1; }); } }); };
        _lgTexts(a, []).forEach(put);
        SHORT.forEach(function (q) { var x = s.match(q[0]); if (x) { var full = String(q[1]).replace('$1', '').trim().split(' '); if (!q[1] || full.every(function (w) { return !w || own[w]; })) x.forEach(put); } });      // short words that were read as whole ones
        if (Array.isArray(a.opts) && a.opts.length) put('primary secondary none open closed shut state about approx');
        // the field words of the options that were read, and of the field that is set
        (Array.isArray(a.opts) ? a.opts : []).concat(a.f ? [a] : []).forEach(function (o) { FIELD_WORDS.forEach(function (w) { if (w[1] === o.f) put(w[0]); }); });
        if (a.rel) put(LG_WORDS.placeRef + ' tail formation layer plug perf perfs end eot raise lower pull bring extend lengthen shorten move approx about around');
        if (refs) put('first second third fourth fifth last upper lower top bottom next each every all both');
        if ((a.mds || []).concat([a.top, a.md, a.top_ft]).some(function (x) { return x === 0; })) put('surface');
        if (refs || a.str || a.on) { (W0.strings || []).forEach(function (t) { put(t.name); t.rows.forEach(function (r) { var e = X.L.entry(r.kind); put(r.name); put(r.label || ''); if (e) { put(e.name); (e.syn || []).forEach(put); put(e.abbr || ''); } }); }); ['perfs', 'plugs', 'forms', 'marks'].forEach(function (t) { (W0[t] || []).forEach(function (r) { put(r.name || ''); }); }); }
        if (bore) put('within through into new capillary cap injection chemical string tube tubing pipe line valve check end setting set opening opens pressure wall thickness x by id i.d od o.d size bore inside inner internal outside outer external diameter no none without with not known unknown psi psig kpa bar mpa');
        if (_isObj(c.near)) { put(c.near.typed); put(c.near.meant); }
        N.forEach(function (n2) { s = s.slice(0, n2.at) + ' '.repeat(Math.max(0, n2.end - n2.at)) + s.slice(n2.end); });
        var left = s.replace(/["()\[\],;:=~|\u2022\u00b7*]/g, ' ').split(/\s+/).map(function (w) { return w.replace(/^[.\-\/']+|[.\-\/']+$/g, ''); }).filter(function (w) {
            var l = w.toLowerCase(); if (!w || !/[a-z]/.test(l)) return false;
            return !W[l] && !own[l] && !_grade(w) && !(op === 'form' && _rock(w)) && !l.split(/[-\/]/).every(function (p) { return W[p] || own[p] || p === ''; });
        });
        if (left.length) return no('I did not use ' + left.slice(0, 4).map(function (w) { return _q(w, 24); }).join(', ') + ' in this line. Leave ' + (left.length === 1 ? 'the word' : 'these words') + ' out when the line is right without ' + (left.length === 1 ? 'it' : 'them') + ', or put a name in quote marks.');
        return true;
    }
    // the pipe of every string from the top down, runs of one pipe joined: two wells with the same text have the same pipe
    function _pipeLine(X, W) {
        var D = X.S.depths(W).byString, o = [];
        (W.strings || []).forEach(function (s) { s.rows.forEach(function (r, i) { var q = D[s.id].rows[i], k = [s.id, r.kind, r.od_in, r.id_in, r.wt_ppf, r.grade, r.conn, r.name].join('|'), p = o[o.length - 1]; if (p && p.k === k && Math.abs(p.b - q.top) < 0.001) p.b = q.bot; else o.push({ k: k, a: q.top, b: q.bot }); }); });
        return o.map(function (p) { return p.k + ' ' + p.a.toFixed(3) + ' ' + p.b.toFixed(3); }).join('\n');
    }
    // the size and the valve setting of an injection string or of a line, read from the typed text on their own: each number has to stand in its own field of what
    // was made (a wall as half the difference of the two diameters), and a size that was made has to come from the line → '' | the question
    function _lgBore(X, c, W0, N, moved) {
        var a = c.args, inner = c.op === 'innerTo', o = null, old = {}, got = {}, bad = '', V = X.F, env = X.env;
        if (inner) { (X.W.strings || []).forEach(function (s) { if (_isObj(s.inject) && moved.indexOf(s.id) !== -1) o = o || s; }); if (!o) o = _string(X.W, X.cur); if (!o || !_isObj(o.inject)) return 'This line would not make an injection string.'; o = { id: o.id, od: o.pipe.od_in, bore: o.pipe.id_in, psi: o.inject.set_psi }; old = _string(W0, o.id); old = old ? { od: old.pipe.od_in, bore: old.pipe.id_in, psi: _isObj(old.inject) ? old.inject.set_psi : null } : {}; }
        else { o = (X.W.lines || []).filter(function (l) { return !(W0.lines || []).some(function (q) { return q.id === l.id; }); })[0]; if (!o) return 'This line would not make a line.'; o = { od: o.od_in, bore: o.id_in, psi: o.set_psi }; }
        function sz(n, v) { var x = n.v[0]; return _fin(v) && (n.u ? [n.u.toCanon(x)] : [x, x / 25.4]).some(function (q) { return Math.abs(q - v) <= 0.0011; }); }
        N.forEach(function (n, i) {
            if (bad || !n.v) return;
            var b = n.before, f = n.after, k = null, wall = _fin(o.od) && _fin(o.bore) ? (o.od - o.bore) / 2 : null, x2 = N[i - 1] && /^\s*(?:(?:od|o\.d\.|outside diameter)\s+)?(?:x|\u00d7|by)\s+(?:wall\s+)?$/.test(b.slice(N[i - 1].end));
            if (/\b(?:valve|opens|opening|pressure|setting|set)(?:\s+(?:at|to|of|is))?\s*$/.test(b) && n.cat !== 'length' && n.cat !== 'size') k = 'psi';
            else if (/\bwall(?:\s+thickness)?(?:\s+(?:of|is))?\s*$/.test(b) || /^\s*wall\b(?!(?:\s+thickness)?\s*(?:(?:of|is)\s*)?[\d.])/.test(f)) k = 'wall';
            else if (x2) k = 'second';
            else if (/(?:\bid|\bi\.d\.|(?:inside|inner|internal)\s+diameter|\bbore)(?:\s+(?:of|is))?\s*$/.test(b) || /^\s*(?:id|i\.d\.|(?:inside|inner|internal)\s+diameter|bore)\b(?!\s*(?:(?:of|is)\s*)?[\d.])/.test(f)) k = 'bore';
            else if (/(?:\bod|\bo\.d\.|(?:outside|outer|external)\s+diameter|\bsize)(?:\s+(?:of|is))?\s*$/.test(b) || /^\s*(?:(?:od|o\.d\.|(?:outside|outer|external)\s+diameter)\b|(?:x|\u00d7|by)\s)/.test(f) || (n.cat === 'size' && !/\b(?:inside|within|in|through|on|of)\s+(?:the\s+)?$/.test(b)) || (n.cat === null && !n.other && /\b(?:string|tube|tubing|pipe|line|capillary)\s*$/.test(b) && !/\b(?:inside|to|on|of)\s+(?:the\s+)?string\s*$/.test(b))) k = 'od';
            if (!k) return;
            var ok = k === 'psi' ? _fin(o.psi) && (n.other && n.other.toCanon ? [n.other.toCanon(n.v[0])] : [n.v[0], n.v[0] / 6.894757293168, n.v[0] / 6.89476]).some(function (q) { return Math.abs(q - o.psi) <= 1e-3 * o.psi; }) : k === 'wall' ? sz(n, wall) : k === 'second' ? sz(n, wall) || sz(n, o.bore) : sz(n, k === 'od' ? o.od : o.bore);
            if (!ok) { bad = 'The line gives ' + _q(n.raw) + ' as the ' + { psi: 'valve setting', wall: 'wall', second: 'wall', bore: 'inside diameter', od: 'size' }[k] + ', and that is not what would be stored. Write for example: ' + _injEx(env) + ', valve ' + (_metric(env) ? '10300 kPa.' : '1500 psi.'); return; }
            n.done = true; got[k] = 1; if (k === 'second' || k === 'wall') got.bore = 1;
            if (k === 'psi' && n.other) { var u = /^\s*[a-z]+/i.exec(f); if (u) { /* the unit is a word of the line */ } }
        });
        if (bad) return bad;
        if ([['od', 'od'], ['bore', 'bore'], ['psi', 'psi']].some(function (p) { return _fin(o[p[0]]) && !got[p[1]] && !(_fin(old[p[0]]) && Math.abs(old[p[0]] - o[p[0]]) < 1e-9); })) return 'A size or a valve setting would be stored that this line does not say. Write for example: ' + _injEx(env) + ', valve ' + (_metric(env) ? '10300 kPa.' : '1500 psi.');
        return '';
    }
    // a number without a unit and without a place word: a size, a weight, a count, the number of a row or of a string, a value of the command
    function _lgFree(v, args, B, ids, moved, n, near, all, env) {
        var met = _metric(env) ? [1, 1 / 0.3048, 1 / 25.4, 0.3048 / 0.45359237, 1 / 6.894757, 1 / 6.89476, 0.3048] : [1];      // a value without a unit is in the units of the page
        if (args.some(function (x) { return met.some(function (q) { return Math.abs(Math.abs(x) - v * q) <= 2e-4 * Math.max(0.01, Math.abs(x)); }); })) return true;
        if (/\b(?:rows?|strings?|no\.?|number|nr|perforations?|channels?)\s*$|\brows?\s.*(?:-|to|and|,)\s*$/.test(n.before)) return true;
        if (/^\s*(?:spf|spm|deg|\u00b0|joints?|jts?|shots)/.test(n.after)) return false;
        var u = _metric(env); return near(all(B, moved, 'sz'), v, 0.011) || (u && near(all(B, moved, 'sz'), v / 25.4, 0.021)) || all(B, moved, 'wt').some(function (x) { return Math.abs(x - v) <= 0.012 * x || (u && Math.abs(x - v * 0.3048 / 0.45359237) <= 0.012 * x); });
    }
    // the texts that a command stores: [{v, f, must}]
    function _lgStored(op, a) {
        var out = [], put = function (v, f, must) { if (typeof v === 'string' && v.trim()) out.push({ v: v, f: f, must: !!must }); };
        if (op === 'form' || op === 'mark') put(a.name, 'layer', true);
        (Array.isArray(a.opts) ? a.opts : []).forEach(function (o) { if (_own(NAME_FIELDS, o.f) || o.f === 'note') put(o.v, o.f, o.f === 'name'); });
        if (op === 'set' && (_own(NAME_FIELDS, a.f) || a.f === 'note')) put(a.v, a.f, a.f === 'name');
        return out;
    }
    function plan(M, input, env) {
        env = _isObj(env) ? env : {};
        var S = _S(), L = _L(), F = _view(env), lines = [], errors = [], cmds, sel = Array.isArray(env.sel) ? env.sel.slice() : [], ask = false;
        function fail(code, text, at, cands) {
            if (cmds && cmds[at] && typeof cmds[at].src === 'string') text = _fiLine(cmds[at].src, env, text, true) || text;
            errors.push({ code: code, text: _clip(text), at: at, candidates: cands || [] });
            var src = cmds && cmds.length > 1 && cmds[at] && typeof cmds[at].src === 'string' ? _q(cmds[at].src) + ': ' : '';
            lines.push({ kind: 'error', text: _clip(src + text) });
            return false;
        }
        function done(ok, W, label, page, pageArg) {      // nothing is applied on an error, so a failed plan shows only what is wrong
            if (!ok) lines = lines.filter(function (l) { return l.kind === 'error'; });
            return { ok: ok, M2: ok ? W : null, lines: lines, sel: ok ? sel : [], label: ok ? label : '', errors: errors, cmds: cmds || [], ask: ok && ask, page: ok ? (page || null) : null, pageArg: ok && pageArg ? pageArg : null };
        }
        function say(kind, text) { text = _clip(text); if (!lines.some(function (l) { return l.kind === kind && l.text === text; })) lines.push({ kind: kind, text: text }); }
        if (typeof input === 'string' || input == null) {
            var P = parse(input, (!env.model && _isObj(M)) ? Object.assign({}, env, { model: M }) : env); cmds = P.cmds;
            if (!P.ok) { P.errors.forEach(function (e) { errors.push({ code: e.code, text: e.text, at: e.at, candidates: e.candidates }); lines.push({ kind: 'error', text: _clip((P.cmds.length + P.errors.length > 1 && e.src ? _q(e.src) + ': ' : '') + e.text) }); }); return done(false); }
        } else cmds = Array.isArray(input) ? input.filter(_isObj) : [];
        if (!cmds.length) { fail('EMPTY', 'Type a command, for example: packer' + _exAt(env) + '.', 0); return done(false); }
        if (!S || !L) { fail('UNKNOWN_VERB', 'The command box is not ready yet.', 0); return done(false); }
        var W = (_isObj(M) && Array.isArray(M.strings)) ? S.clone(M) : S.blank();
        if (cmds[0].op === 'undo' || cmds[0].op === 'redo') {
            if (cmds.length > 1) { fail('UNKNOWN_VERB', 'Undo and redo are typed on their own, not together with other commands.', 0); return done(false); }
            say('do', cmds[0].op === 'undo' ? 'Undo the last change.' : 'Redo the change that was undone.');
            return done(true, W, cmds[0].op === 'undo' ? 'Undo' : 'Redo', cmds[0].op);
        }
        // the mode of the whole entry: the caller's (the page passes Keep depths), else the model's own view.keep (plan v2; fixture D-r)
        var mode = (env.mode === 'fit' || env.mode === 'push') ? env.mode : ((W.view && W.view.keep === false) ? 'push' : 'fit');
        var X = { W: W, cur: (typeof env.sid === 'string' && _string(W, env.sid)) ? env.sid : null, mode: mode, opt: { mode: mode, fmt: env.fmt }, F: F, S: S, L: L, env: env,
                  placed: [], placing: false, page: null, pageArg: null, lgU: { u: {}, none: '', made: {} }, i: 0, n: cmds.length };
        X.cur0 = X.cur || (_firstTubing(W) || {}).id || null; X.str0 = {}; X.rows0 = {}; (W.strings || []).forEach(function (z) { X.str0[z.id] = 1; z.rows.forEach(function (r) { X.rows0[r.id] = 1; }); });
        X.lines = lines;
        X.fail = function (code, text, cands) { return fail(code, text, X.i, cands); };
        X.say = say;
        X.ask = function (text) { ask = true; say('ask', text); };
        X.run = function (r) {
            if (!r || !r.ok) return X.fail((r && r.error && r.error.code) || 'BAD_KIND', (r && r.error && r.error.text) || 'The change could not be made.');
            X.W = r.M; sel = r.sel || [];
            if (X.placing) X.placed = X.placed.concat(sel);
            if (!X.quiet) (r.notes || []).forEach(function (n) { if (n && n.text) say('note', n.text); });
            return true;
        };
        X.sel = function () { return sel; };
        X.setSel = function (ids) { sel = ids.slice(); };
        var first = '', i;
        X.cmds = cmds;
        for (i = 0; i < cmds.length; i++) {
            var c = cmds[i], a = _isObj(c.args) ? c.args : {}, before = lines.length, b0 = _bottoms(X), r0 = _reach(X), w0 = X.W;
            X.n0 = lines.length; X.i = i; X.src = typeof c.src === 'string' ? c.src : '';
            if (a.assumed) say('note', a.assumed === 'm' || a.assumed === 'ft' ? 'No unit was given: the depth is read in ' + _unitName(a.assumed) + '.' : 'No unit was given: the value is read in ' + (UNIT_SAY[a.assumed] || a.assumed) + '.');
            if (_isObj(c.near)) X.ask('Did you mean ' + c.near.meant + ' for ' + _q(c.near.typed) + '? Press Enter again to go ahead.');
            if (Array.isArray(c.tvd)) c.tvd.forEach(function (t) { if (_isObj(t) && _fin(t.tvd_ft) && _fin(t.md_ft)) say('note', F.depth(t.tvd_ft) + ' TVD is ' + F.depth(t.md_ft) + ' MD through the survey (the first measured depth that reaches it).'); });
            // the end of a string beside something: its depth, from the well as it is now
            if (_isObj(a.rel)) {
                var rk = a.rel.key, rp = null; if (/^(?:md|top_ft|v)$/.test(rk)) { try { rp = _innerRef(X, a.rel, null); } catch (e) { rp = null; } }
                if (!rp) { if (!errors.length) fail('NO_TARGET', 'Say a row or a depth, for example: the top perforation, or row 3.', i); break; }
                // an interval has two edges: which one the distance is from is said, and confirmed
                if (rp.perf && a.rel.where === 'below' && rp.bot - rp.top > EPS) X.ask('The distance is taken from the bottom of the interval (' + F.depth(rp.bot) + '). From its top (' + F.depth(rp.top) + ') it would be ' + F.depth(rp.top + a.rel.dist_ft) + '. Press Enter again if ' + F.depth(rp.md) + ' is right.');
                a = Object.assign({}, a); a[rk] = rp.md; c = Object.assign({}, c, { args: a });
            }
            var h = _own(EXEC, c.op) ? EXEC[c.op] : null;
            if (!h) { fail('UNKNOWN_VERB', 'I do not know this command.', i); break; }
            var ok;
            try { ok = h(X, a, c); } catch (e) { ok = fail('UNKNOWN_VERB', 'This command could not be run.', i); }
            if (!ok) break;
            try { ok = _verify(X, c, w0); } catch (e) { ok = fail('UNKNOWN_VERB', 'This command could not be checked against what was typed.', i); }
            if (!ok) break;
            _likeNotes(X, w0);
            _belowTd(X, b0);
            _reachNotes(X, r0);
            if (!first) { for (var k = before; k < lines.length; k++) if (lines[k].kind === 'do') { first = lines[k].text; break; } }
        }
        if (!errors.length) { var ou = Object.keys(X.lgU.u), un = (cmds.length > 1 ? X.lgU.none : '') || (X.lines.some(function (l) { return /^No unit was given: the .* is read in (?:feet|metres)\.$/.test(l.text); }) ? X.lgU.none || String(cmds[0].src || '') : ''); if (un && ou.length === 1 && ou[0] !== (_metric(env) ? 'm' : 'ft')) fail('BAD_UNIT', 'Some depths or lengths of this entry are in ' + _unitName(ou[0]) + ' and others have no unit' + (cmds.length > 1 ? ', for example in ' + _q(un, 60) : '') + '. Write the unit behind each depth and length.', 0); }
        if (errors.length) return done(false);
        W = X.W;
        // the floor of a rig stands above the ground
        if (cmds.some(function (q) { return q.op === 'setRef'; }) && _isObj(W.ref) && !W.ref.offshore && /^(?:RKB|KB|DF)$/.test(W.ref.datum) && _fin(W.ref.elev_ft) && _fin(W.ref.gl_ft) && W.ref.elev_ft < W.ref.gl_ft - EPS) X.ask('The ' + W.ref.datum + ' (' + F.len(W.ref.elev_ft) + ' above sea level) is ' + F.len(W.ref.gl_ft - W.ref.elev_ft) + ' below the ground level (' + F.len(W.ref.gl_ft) + '). Is that right? Press Enter again to go ahead.');
        if (X.page) {
            if (cmds.length > 1 && X.page !== 'select') { fail('UNKNOWN_VERB', 'A view or zoom command is typed on its own, not together with other commands.', 0); return done(false); }
            if (X.page === 'select' && cmds.length > 1) X.page = null;
        }
        if (X.placed.length) sel = X.placed;
        sel = sel.filter(function (id, n) { return sel.indexOf(id) === n && !!S.find(W, id); });
        return done(true, W, cmds.length === 1 ? _label(first || 'Change') : cmds.length + ' commands', X.page, X.page ? X.pageArg : null);
    }
    // 6.6: a weight that is taken with the bore of a listed pipe is said, once for each command that brings it in; an inside diameter that was typed is no assumption
    function _likes(X, W) {
        var out = []; ((W && W.strings) || []).forEach(function (s) { [s.pipe].concat(s.rows).forEach(function (p) { if (!p || !_fin(p.od_in) || !_fin(p.wt_ppf) || !_fin(p.id_in)) return; var q = X.L.pipeSpec(p.od_in, p.wt_ppf, s.role === 'casing' ? 'casing' : 'tubing'); if (q && _fin(q.like) && Math.abs(q.id_in - p.id_in) <= 0.002) out.push(q); }); });
        return out;
    }
    function _likeNotes(X, w0) { if (typeof X.L.likeText !== 'function' || /\bi\.?d\b/i.test(X.src)) return; var a = _likes(X, X.W); if (a.length && a.length > _likes(X, w0).length) X.say('note', X.L.likeText(a[0], X.F)); }
    // a command that takes a string below the total depth of the well (deepest shoe or open hole) says so (review WSB-M4)
    function _bottoms(X) { var D = X.S.depths(X.W), out = { td: D.td, by: {} }; Object.keys(D.byString).forEach(function (id) { out.by[id] = D.byString[id].bot; }); return out; }
    function _belowTd(X, b0) {
        var b1 = _bottoms(X), td = b1.td;
        if (!_fin(td)) return;
        (X.W.strings || []).forEach(function (st) {
            if (st.role !== 'tubing' || !_fin(b1.by[st.id]) || !(b1.by[st.id] > td + EPS)) return;
            if (_fin(b0.by[st.id]) && b0.by[st.id] > td + EPS) return;
            X.say('note', st.name + ' now ends at ' + X.F.depth(b1.by[st.id]) + ', below the total depth of the well (' + X.F.depth(td) + ').');
        });
    }
    function _target(X, on) {      // the string a command works on: "on STRING", else the current one, else the first tubing string
        if (on) return _resolveString(X, on);
        var s = X.cur ? _string(X.W, X.cur) : _firstTubing(X.W);
        if (!s) { X.fail('NO_TARGET', 'There is no string to work on yet. Start one, for example: tubing 3-1/2 to 3000 m.'); return null; }
        X.cur = s.id;
        return s;
    }
    // the string an ITEM goes on: "on STRING" as typed; the current string where the item's catalogue roles fit it; else the only string that
    // fits; else a question. A size typed with an item that is only ever part of a casing string (a float shoe) names that casing
    function _strList(X, a) { return a.slice(0, 6).map(function (s) { return s.name + (_fin(_odOf(s)) ? ' (' + X.F.sizeName(_odOf(s)) + ')' : '') + ', string ' + (X.W.strings.indexOf(s) + 1); }).join('; '); }
    function _around(X, s) { var h = s; while (h && h.in) h = _string(X.W, h.in); return h || s; }
    function _onInject(X) { var s = X.cur ? _string(X.W, X.cur) : null; return s && s.in && _isObj(s.inject) && X.building !== s.id ? { s: s, host: _around(X, s) } : null; }      // the current string is an injection string: {s, host}
    function _targetFor(X, on, e, size) {
        if (on) return _resolveString(X, on);
        var c0 = _onInject(X);
        if (c0 && e && e.key !== 'ct' && !(e.roles && e.roles.indexOf('tubing') === -1)) { X.say('note', e.name + ' goes on ' + c0.host.name + ', not into ' + c0.s.name + '. For the injection string end the line with: on ' + _strWord(X, c0.s) + '.'); X.cur = c0.host.id; return c0.host; }
        var roles = e && Array.isArray(e.roles) ? e.roles : [], all = X.W.strings || [], cur = X.cur ? _string(X.W, X.cur) : _firstTubing(X.W);
        if (!all.length || !roles.length) return _target(X, null);
        var fit = all.filter(function (s) { return roles.indexOf(s.role) !== -1; }), what = roles[0] === 'casing' ? 'casing' : 'tubing', nm = e.name.toLowerCase();
        if (_fin(size) && roles.length === 1 && what === 'casing') {
            var same = fit.filter(function (s) { return _isOd(s, size); });
            if (!same.length && fit.some(function (s) { return _fin(s.pipe && s.pipe.od_in); })) { X.fail('NO_TARGET', 'There is no ' + X.F.sizeName(size) + ' casing string for the ' + nm + '. Draw it first, for example: ' + X.F.sizeName(size) + ' casing to 650 ' + (_metric(X.env) ? 'm' : 'ft') + '.'); return null; }
            if (same.length) fit = same;
        }
        if (cur && fit.indexOf(cur) !== -1) { X.cur = cur.id; return cur; }
        if (fit.length === 1) { X.cur = fit[0].id; return fit[0]; }
        if (!fit.length) X.fail('NO_TARGET', 'There is no ' + what + ' string' + (e.pipe ? '' : ' for the ' + nm) + ' yet. Start one, for example: ' + (what === 'casing' ? '9-5/8" casing to ' : 'tubing 3-1/2" to ') + (_metric(X.env) ? '3000 m' : '9800 ft') + '. To put it in another string, end the line with its name: \u2026 on ' + all[all.length - 1].name + '.');
        else X.fail('AMBIGUOUS', 'Which string does the ' + nm + ' go on: ' + _strList(X, fit) + '? End the line with the name or the number: \u2026 on string ' + (all.indexOf(fit[fit.length - 1]) + 1) + '.', fit.map(function (s) { return s.id; }));
        return null;
    }
    var KIND_WORDS = { conductor: ['conductor'], surface: ['surface', 'surface casing'], intermediate: ['intermediate', 'intermediate casing'], production: ['production', 'production casing', 'casing'],
                       liner: ['liner', 'production liner'], tieback: ['tie-back', 'tieback', 'tie back', 'tie-back casing'], slotted: ['slotted', 'slotted liner'],
                       tubing: ['tubing', 'production tubing'], long: ['long', 'long string'], short: ['short', 'short string'], work: ['work', 'work string'] };
    function _resolveString(X, ref) {
        var W = X.W, a = W.strings || [], hits = [], t = String(ref.text || '').toLowerCase().replace(/^the\s+/, '').trim();
        if (ref.n) { if (a[ref.n - 1]) return a[ref.n - 1]; X.fail('NO_TARGET', 'There is no string ' + ref.n + ': the schematic has ' + _plural(a.length, 'string', 'strings') + '.'); return null; }
        var tb = _theTubing(W, t, ref.size_in);
        if (tb && !tb.length) { _noTubing(X); return null; }
        var own = tb || _innerMeant(W, t, ref.size_in, X.cur);      // the string inside the tubing by its name or its kind (plan section 19.11)
        if (own.length === 1) return own[0];
        if (own.length) hits = own;
        else _outer(a, function (list) { hits = []; list.forEach(function (s) {
            if (_fin(ref.size_in) && !_isOd(s, ref.size_in)) return;
            if (!t) { hits.push(s); return; }
            var nm = String(s.name || '').toLowerCase(), kw = KIND_WORDS[s.kind] || [];
            if (nm === t || kw.indexOf(t) !== -1 || (t === 'casing' && s.role === 'casing') || (t === 'string' && s.role === 'tubing') || (t === 'tubing' && s.role === 'tubing' && s.kind === 'tubing')) hits.push(s);
        }); return hits; });
        if (!hits.length && t) hits = a.filter(function (s) { return !_fin(ref.size_in) && String(s.name || '').toLowerCase().replace(/\s+string$/, '') === t; });
        if (hits.length > 1 && t && !own.length) { var ex = hits.filter(function (s) { return String(s.name || '').toLowerCase() === t; }); if (ex.length === 1) hits = ex; }
        if (hits.length === 1) return hits[0];
        var what = (_fin(ref.size_in) ? X.F.sizeName(ref.size_in) + ' ' : '') + (ref.text || 'string');
        if (!hits.length) { X.fail('NO_TARGET', 'There is no ' + what.trim() + ' in this schematic.'); return null; }
        X.fail('AMBIGUOUS', _cap(what.trim()) + ' could be: ' + hits.slice(0, 6).map(function (s, k) { return s.name + ' (string ' + (a.indexOf(s) + 1) + ')'; }).join('; ') + '. Say "string N" or the name.', hits.map(function (s) { return s.id; }));
        return null;
    }
    // the strings of a well that hang inside another one (plan section 19). "the tubing", "the string" and the kinds mean the strings around them;
    // only when none of those fits is a string inside one of them meant
    function _hosted(W) { return (W.strings || []).filter(function (s) { return !!s.in; }); }
    function _left(s) { var r = Array.isArray(s.rows) ? s.rows[0] : null; return !s.in && !!r && (r.kind === 'hangpack' || r.kind === 'hangslip'); }      // hung in a tubing once, in nothing now
    // "the tubing" is the string around the others: never one that hangs inside it, nor one that hung there and still starts with its hang-off, also when that one is
    // called Tubing. → the strings it can mean, [] = there is none, null = another word, or a well without such a string (then as everywhere). One rule for every verb
    function _theTubing(W, t, size) {
        var a = (W.strings || []).filter(function (s) { return s.role === 'tubing'; }), out;
        if (!/^(?:the\s+)?(?:production\s+)?(?:tubing|tbg)$/.test(t) || !a.some(function (s) { return s.in || _left(s); })) return null;
        if (_fin(size)) a = a.filter(function (s) { return _isOd(s, size); });
        function called(s) { return String(s.name || '').toLowerCase() === t.replace(/^the\s+/, ''); }
        out = a.filter(function (s) { return !s.in && !_left(s) && (s.kind === 'tubing' || called(s)); });
        if (out.length > 1 && out.filter(called).length === 1) out = out.filter(called);
        return out.length ? out : a.filter(function (s) { return !s.in && called(s); });
    }
    function _sayName(X, s) { var n = s.name.toLowerCase(), h = _innerMeant(X.W, n, null, s.id); return (h.length === 1 && h[0] === s && !/^(?:tubing|string)$/.test(n)) || (!s.in && _left(s) && !/^(?:tubing|string)$/.test(n)) ? n : _strWord(X, s); }      // the name of a string to type again
    function _noTubing(X) {
        var a = (X.W.strings || []).filter(function (s) { return s.role === 'tubing'; }), out = a.filter(function (s) { return !s.in && !_left(s); }), l = a.filter(_left)[0] || a[0];
        return X.fail('NO_TARGET', out.length ? 'No string here is called the tubing. Say which one: ' + _strList(X, out) + '.' : 'There is no tubing in this schematic. ' + l.name + ' is a string of its own: write its name, for example: pull the ' + _sayName(X, l) + '.');
    }
    function _ofS(X, s) { return _hosted(X.W).length ? ' of ' + s.name : ''; }      // a row is named with its string as soon as one string is inside another
    function _outer(list, fn) {
        list = list || [];
        var h = _hosted({ strings: list }), r;
        if (!h.length) return fn(list);
        r = fn(list.filter(function (s) { return !s.in; }));
        return r.length ? r : fn(h);
    }
    // what a typed name of a string inside the tubing says: 'velocity' | 'siphon' | 'coiled' | 'inner' | null
    var INNER_WORDS = '(?:(?:velocity|siphon|syphon)\\s+(?:string|tubing|tube|pipe)|siphon|syphon|(?:inner|insert|concentric|macaroni)\\s+(?:string|tubing|pipe)|coil(?:ed)?(?:-|\\s+)?tubing(?:\\s+string)?|coil(?:\\s+string)?|ct(?:\\s+string)?)';
    function _innerWord(t) {      // a reference has lost its last word "string"
        t = String(t || '').toLowerCase().trim();
        if (!new RegExp('^' + INNER_WORDS + '$').test(t) && !/^(?:velocity|inner|insert|concentric|macaroni)$/.test(t)) return null;
        return /^velocity/.test(t) ? 'velocity' : (/^s[iy]phon/.test(t) ? 'siphon' : (/^c(?:oil|t)/.test(t) ? 'coiled' : 'inner'));
    }
    // the strings inside another one that a text means: by their name, else by the kind the words say. "velocity string" is a name and a kind: with the
    // tab (cur) on another string of that kind, or on the tubing around it, both are meant, which is a question
    function _innerMeant(W, text, size, cur) {
        var t = String(text || '').toLowerCase().replace(/^the\s+/, '').trim(), h = _hosted(W), w, by, all;
        if (_fin(size)) h = h.filter(function (s) { return _isOd(s, size); });
        if (!h.length || !t) return [];
        by = h.filter(function (s) { var n = String(s.name || '').toLowerCase(); return n === t || n.replace(/\s+string$/, '') === t; });
        if (!by.length && new RegExp('^(?:' + INJ_NAME + '|(?:chemical\\s+)?injection)$', 'i').test(t)) return h.filter(function (s) { return _isObj(s.inject); });      // a reference has lost its last word "string"
        h = h.filter(function (s) { return !_isObj(s.inject); });      // the words of the other kinds never mean an injection string
        w = _innerWord(t);
        if (!w) return by;
        all = h.filter(function (s) { return w === 'inner' || (w === 'coiled' ? s.kind === 'work' || (s.pipe && s.pipe.kind === 'ct') : s.kind !== 'work'); });
        if (by.length === 1) { var at = all.filter(function (s) { return s !== by[0] && (s.id === cur || s.in === cur); }); return at.length && by[0].id !== cur ? by.concat(at) : by; }
        return by.length ? by : all;
    }
    function _shortName(r) { return String(r.name || '').replace(/\s*\([^)]*\)\s*$/, '') || String(r.kind); }
    function _rowName(s, i) { return s.rows[i].name + ' (row ' + (i + 1) + ')'; }
    function _rowsOf(X, s) { var D = X.S.depths(X.W).byString[s.id]; return D ? D.rows : []; }
    // the words a row answers to: its own name, its catalogue entry's name, synonyms and abbreviation, and its code
    function _hay(X, s, r, codes) {
        var e = X.L.entry(r.kind), out = [String(r.name || '')];
        if (e) { out.push(e.name || ''); (e.syn || []).forEach(function (x) { out.push(x); }); if (e.abbr) out.push(e.abbr); }
        out.push(String(r.kind || ''));
        return { phrases: out.map(function (x) { return _normName(x); }).filter(Boolean), names: [_normName(String(r.name || '').replace(/\([^)]*\)/g, ' ')), e ? _normName(String(e.name || '').replace(/\([^)]*\)/g, ' ')) : ''].filter(Boolean),      // a qualifier in brackets is not the name
                 code: codes[r.id] ? codes[r.id].toLowerCase().replace(/[^a-z0-9]/g, '') : '' };
    }
    function _normName(x) { return String(x || '').toLowerCase().replace(/[\u2018\u2019'"`]/g, '').replace(/[-_\/.,()]+/g, ' ').replace(/\s+/g, ' ').trim(); }
    // rows of a string that match a typed name: exact (a whole name, synonym or code), every word as a whole word, every word as the start of
    // a word, then (5 letters or more) one letter off → {rows:[i], how}
    function _matchRows(X, s, text) {
        var q = _normName(text), qw = q.split(' ').filter(Boolean), codes = X.S.codes ? X.S.codes(X.W) : {}, tiers = [[], [], [], []], exact = [], qc = q.replace(/[^a-z0-9]/g, '');
        // a whole name, and every word as a whole word of the row's own name or its entry's name, are one tier: "the packer" is every packer of
        // the string, whatever its entry; words of a synonym only come next ("tubing" is not the valve whose synonym says "tubing retrievable")
        s.rows.forEach(function (r, i) {
            var H = _hay(X, s, r, codes), words = [], head = [];
            H.phrases.forEach(function (p) { p.split(' ').forEach(function (w) { words.push(w); }); });
            H.names.forEach(function (p) { p.split(' ').forEach(function (w) { head.push(w); }); });
            var whole = function (ws) { return qw.every(function (w) { return ws.indexOf(w) !== -1 || ws.indexOf(w.replace(/s$/, '')) !== -1; }); };
            if (H.phrases.indexOf(q) !== -1 || (H.code && H.code === qc)) { tiers[0].push(i); exact.push(i); return; }
            if (whole(head)) { tiers[0].push(i); return; }
            if (whole(words)) { tiers[1].push(i); return; }
            if (qw.every(function (w) { return w.length >= 3 && words.some(function (x) { return x.indexOf(w) === 0; }); })) { tiers[2].push(i); return; }
            if (qw.some(function (w) { return w.length >= 5; }) && qw.every(function (w) { return words.indexOf(w) !== -1 || (w.length >= 5 && words.some(function (x) { return x.length >= 4 && _near1(w, x); })); })) tiers[3].push(i);
        });
        for (var k = 0; k < 4; k++) if (tiers[k].length) return { rows: tiers[k], how: ['exact', 'exact', 'prefix', 'fuzzy'][k], exact: exact };
        return { rows: [], how: null, exact: [] };
    }
    // a reference → {kind:'rows', s, idx:[i], label, how} | {kind:'depth', top, bot, label} | {kind:'perfs'|'plugs'|'forms'|'marks'|'lines', ids, label}
    //   | {kind:'string', s} | {kind:'openHole'} | null (failed; X.fail said why)
    var AT_TOL = 0.5;      // ft: "the packer at 2500 m" names the row whose top reads about that depth
    function _resolve(X, ref, o) {
        o = o || {};
        var W = X.W, F = X.F, s, i, D;
        switch (ref.t) {
            case 'rows': {
                s = ref.str ? _resolveString(X, ref.str) : _target(X, null);
                if (!s) return null;
                for (i = 0; i < ref.ns.length; i++) if (!(ref.ns[i] >= 1 && ref.ns[i] <= s.rows.length)) { X.fail('OUT_OF_RANGE', 'There is no row ' + ref.ns[i] + ': ' + s.name + ' has ' + _plural(s.rows.length, 'row', 'rows') + '.'); return null; }
                var idx = ref.ns.map(function (n) { return n - 1; });
                return _rowsRef(X, s, idx, null);
            }
            case 'sel': {
                var ids = X.sel(), found = ids.map(function (id) { return X.S.find(W, id); }).filter(Boolean);
                if (!found.length) { X.fail('NO_TARGET', 'Nothing is selected: say which, for example "the packer" or "row 3".'); return null; }
                var rows = found.filter(function (f) { return f.type === 'row'; });
                if (rows.length === found.length) {
                    var sids = rows.map(function (f) { return f.sid; }).filter(function (x, k, aa) { return aa.indexOf(x) === k; });
                    if (sids.length > 1) { X.fail('AMBIGUOUS', 'The selection holds rows of several strings: name the rows instead.'); return null; }
                    return _rowsRef(X, _string(W, sids[0]), rows.map(function (f) { return f.i; }).sort(function (p, q) { return p - q; }), null);
                }
                if (found.length === 1) return _objRef(X, found[0]);
                X.fail('AMBIGUOUS', 'The selection holds several kinds of things: name the one to change.'); return null;
            }
            case 'top': case 'bottom': {
                s = ref.str ? _resolveString(X, ref.str) : _target(X, null); if (!s) return null;
                var b = _bottom(s);
                if (o.rows && s.rows.length) return _rowsRef(X, s, [ref.t === 'top' ? 0 : s.rows.length - 1], null);
                return { kind: 'depth', s: s, top: ref.t === 'top' ? s.top_ft : b, bot: ref.t === 'top' ? s.top_ft : b, label: 'the ' + (ref.t === 'top' ? 'top' : 'bottom') + ' of ' + s.name + ' (' + F.depth(ref.t === 'top' ? s.top_ft : b) + ')' };
            }
            case 'td': D = X.S.depths(W); if (!_fin(D.td)) { X.fail('NO_TARGET', 'The total depth is not known yet: give the open hole or a casing shoe first.'); return null; } return { kind: 'depth', top: D.td, bot: D.td, label: 'TD (' + F.depth(D.td) + ')' };
            case 'pbtd': {
                var pb = (W.plugs || []).filter(function (p) { return p.kind === 'pbtd'; });
                if (!pb.length) { X.fail('NO_TARGET', 'There is no PBTD in this schematic yet: add one, for example "pbtd 3170 m".'); return null; }
                if (_fin(ref.at_ft)) pb = pb.filter(function (p) { return Math.abs(p.top_ft - ref.at_ft) <= AT_TOL; });
                if (!pb.length) { X.fail('NO_TARGET', 'There is no PBTD at ' + F.depth(ref.at_ft) + '.'); return null; }
                if (pb.length > 1) { X.fail('AMBIGUOUS', 'There are ' + pb.length + ' PBTD entries: say its depth, for example: the pbtd at ' + F.depth(pb[0].top_ft).replace(/,(?=\d{3})/g, '') + '.', pb.map(function (p) { return p.id; })); return null; }
                return { kind: 'depth', top: pb[0].top_ft, bot: pb[0].top_ft, label: 'PBTD (' + F.depth(pb[0].top_ft) + ')', obj: { list: 'plugs', id: pb[0].id } };
            }
            case 'shoe': case 'linerTop': {
                var head = (W.strings || []).filter(function (x) { return x.role === 'casing' && x.rows.length && x.kind !== 'liner' && x.kind !== 'slotted'; }).reduce(function (a, x) { return Math.min(a, x.top_ft); }, Infinity);      // the wellhead
                if (!(head <= 200)) head = 0;
                var cas = (W.strings || []).filter(function (x) { return x.role === 'casing' && x.rows.length && (ref.t === 'shoe' || x.top_ft > head + EPS || x.kind === 'liner'); });
                if (_fin(ref.size_in)) cas = cas.filter(function (x) { return _isOd(x, ref.size_in); });
                if (ref.text) { var t = ref.text.toLowerCase(); cas = cas.filter(function (x) { return String(x.name).toLowerCase() === t || (KIND_WORDS[x.kind] || []).indexOf(t) !== -1 || (t === 'casing'); }); }
                var what = ref.t === 'shoe' ? 'shoe' : 'liner top';
                if (!cas.length) { X.fail('NO_TARGET', 'There is no ' + ((_fin(ref.size_in) ? F.sizeName(ref.size_in) + ' ' : '') + (ref.text ? ref.text + ' ' : '') + what) + ' in this schematic.'); return null; }
                if (cas.length > 1) { X.fail('AMBIGUOUS', 'Which ' + what + ': ' + cas.map(function (x) { return (_fin(_odOf(x)) ? F.sizeName(_odOf(x)) + ' ' : '') + x.name + ' (' + F.depth(ref.t === 'shoe' ? _bottom(x) : x.top_ft) + ')'; }).join('; ') + '? Say it with the size, for example: the ' + (_fin(cas[cas.length - 1].pipe.od_in) ? F.sizeName(cas[cas.length - 1].pipe.od_in) + ' ' : '') + what + '.', cas.map(function (x) { return x.id; })); return null; }
                var dd = ref.t === 'shoe' ? _bottom(cas[0]) : cas[0].top_ft;
                return { kind: 'depth', top: dd, bot: dd, label: 'the ' + (_fin(cas[0].pipe.od_in) ? F.sizeName(cas[0].pipe.od_in) + ' ' : '') + what + ' (' + F.depth(dd) + ')', casing: cas[0] };
            }
            case 'perf': {
                var ps = (W.perfs || []).slice().sort(function (p, q) { return p.top_ft - q.top_ft; });
                if (!ps.length) { X.fail('NO_TARGET', 'There are no perforations in this schematic yet.'); return null; }
                if (ref.ival || _fin(ref.at_ft)) {
                    var pi = ps.filter(function (p) { return ref.ival ? Math.abs(p.top_ft - ref.ival[0]) <= AT_TOL && Math.abs(p.bot_ft - ref.ival[1]) <= AT_TOL : ref.at_ft >= p.top_ft - AT_TOL && ref.at_ft <= p.bot_ft + AT_TOL; });
                    if (pi.length !== 1) { X.fail(pi.length ? 'AMBIGUOUS' : 'NO_TARGET', (pi.length ? 'Several perforation intervals are' : 'There is no perforation interval') + ' at ' + (ref.ival ? F.depth(ref.ival[0]) + ' to ' + F.depth(ref.ival[1]) : F.depth(ref.at_ft)) + '. The intervals are: ' + ps.slice(0, 6).map(function (p, k) { return (k + 1) + ' (' + F.depth(p.top_ft) + ' to ' + F.depth(p.bot_ft) + ')'; }).join('; ') + '.', ps.map(function (p) { return p.id; })); return null; }
                    return { kind: 'perfs', ids: [pi[0].id], top: pi[0].top_ft, bot: pi[0].bot_ft, label: 'perforation ' + (ps.indexOf(pi[0]) + 1) + ' (' + F.depth(pi[0].top_ft) + ' to ' + F.depth(pi[0].bot_ft) + ')' };
                }
                if (ref.name) { var pn = ps.filter(function (p) { return String(p.name || '').toLowerCase() === ref.name.toLowerCase(); }); if (pn.length !== 1) { X.fail(pn.length ? 'AMBIGUOUS' : 'NO_TARGET', pn.length ? 'Several perforation intervals are called ' + _q(ref.name) + '.' : 'No perforation interval is called ' + _q(ref.name) + '.'); return null; } ps = pn; }
                else if (ref.which === 0 && ref.one && ps.length > 1) {
                    X.fail('AMBIGUOUS', 'Which perforation interval: ' + ps.slice(0, 8).map(function (p, k) { return (k + 1) + ' (' + F.depth(p.top_ft) + ' to ' + F.depth(p.bot_ft) + ')'; }).join('; ') + '? Say "perforation 2", "the top perforation", or "the perforations" for all of them.', ps.map(function (p) { return p.id; }));
                    return null;
                }
                else if (ref.which === 0) return { kind: 'perfs', ids: ps.map(function (p) { return p.id; }), top: ps[0].top_ft, bot: ps[ps.length - 1].bot_ft, label: (ps.length === 1 ? 'the perforation (' : 'the perforations (') + F.depth(ps[0].top_ft) + ' to ' + F.depth(ps[ps.length - 1].bot_ft) + ')' };
                else if (ref.which === -1) ps = [ps[ps.length - 1]];
                else { if (!ps[ref.which - 1]) { X.fail('OUT_OF_RANGE', 'There is no perforation interval ' + ref.which + ': there are ' + ps.length + '.'); return null; } ps = [ps[ref.which - 1]]; }
                var p0 = ps[0], word = ref.name ? 'perforation ' + (p0.name || '') : (ref.which === -1 ? 'the bottom perforation' : (ref.which === 1 ? 'the top perforation' : 'perforation ' + ref.which));
                return { kind: 'perfs', ids: [p0.id], top: p0.top_ft, bot: p0.bot_ft, label: word.trim() + ' (' + F.depth(p0.top_ft) + ' to ' + F.depth(p0.bot_ft) + ')' };
            }
            case 'form': {
                var fs = (W.forms || []).filter(function (f) { return String(f.name).toLowerCase() === ref.name.toLowerCase(); });
                if (!fs.length) fs = (W.forms || []).filter(function (f) { return String(f.name).toLowerCase().indexOf(ref.name.toLowerCase()) === 0; });
                if (!fs.length && ref.alt && ref.alt.t === 'name' && (W.strings || []).some(function (x) { return _matchRows(X, x, ref.alt.text).rows.length; })) return _resolve(X, ref.alt, o);
                if (fs.length !== 1) { X.fail(fs.length ? 'AMBIGUOUS' : 'NO_TARGET', fs.length ? 'Several formations start with ' + _q(ref.name) + ': ' + fs.map(function (f) { return f.name; }).join('; ') + '.' : 'There is no formation called ' + _q(ref.name) + '.'); return null; }
                var f0 = fs[0], base = _formBase(W, f0);
                if (ref.edge === 'base') {
                    if (!_fin(base)) { X.fail('NO_TARGET', 'The base of ' + f0.name + ' is not known: give the formation a bottom, or the next formation a top.'); return null; }
                    return { kind: 'depth', top: base, bot: base, label: 'the base of ' + f0.name + ' (' + F.depth(base) + ')', obj: { list: 'forms', id: f0.id, edge: 'base' } };
                }
                if (ref.edge === 'all') return { kind: 'depth', top: f0.top_ft, bot: _fin(base) ? base : f0.top_ft, label: 'the formation ' + f0.name + ' (' + F.depth(f0.top_ft) + (_fin(base) ? ' to ' + F.depth(base) : '') + ')', obj: { list: 'forms', id: f0.id, edge: 'all' } };
                return { kind: 'depth', top: f0.top_ft, bot: f0.top_ft, label: 'the top of ' + f0.name + ' (' + F.depth(f0.top_ft) + ')', obj: { list: 'forms', id: f0.id, edge: 'top' } };
            }
            case 'mark': {
                var ms = (W.marks || []).filter(function (x) { return String(x.name).toLowerCase() === ref.name.toLowerCase(); });
                if (ms.length !== 1) { X.fail(ms.length ? 'AMBIGUOUS' : 'NO_TARGET', ms.length ? 'Several marks are called ' + _q(ref.name) + '.' : 'There is no mark called ' + _q(ref.name) + '.'); return null; }
                return { kind: 'depth', top: ms[0].md_ft, bot: ms[0].md_ft, label: 'mark ' + ms[0].name + ' (' + F.depth(ms[0].md_ft) + ')', obj: { list: 'marks', id: ms[0].id } };
            }
            case 'openHole': if (!W.openHole) { X.fail('NO_TARGET', 'There is no open hole in this schematic.'); return null; } return { kind: 'openHole', label: 'the open hole' };
            case 'line': {
                var ls = (W.lines || []).filter(function (l) { return (!ref.kind || l.kind === ref.kind) && (!ref.name || String(l.name).toLowerCase() === ref.name.toLowerCase()); });
                if (ls.length !== 1) { X.fail(ls.length ? 'AMBIGUOUS' : 'NO_TARGET', ls.length ? 'There are ' + ls.length + ' such lines: say its name.' : 'There is no such line in this schematic.', ls.map(function (l) { return l.id; })); return null; }
                return { kind: 'lines', ids: [ls[0].id], label: ls[0].name || LINE_NAME[ls[0].kind] };
            }
            case 'plug': {
                var pl = (W.plugs || []).filter(function (p) { return p.kind === ref.kind; });
                if (_fin(ref.at_ft)) {
                    var pk = pl.filter(function (p) { return ref.at_ft >= p.top_ft - AT_TOL && ref.at_ft <= (_fin(p.bot_ft) ? p.bot_ft : p.top_ft) + AT_TOL; });
                    if (pl.length && !pk.length) { X.fail('NO_TARGET', 'There is no ' + PLUG_SAY[ref.kind] + ' at ' + F.depth(ref.at_ft) + ': ' + pl.slice(0, 6).map(function (p) { return F.depth(p.top_ft); }).join('; ') + '.'); return null; }
                    pl = pk;
                }
                if (pl.length !== 1) { X.fail(pl.length ? 'AMBIGUOUS' : 'NO_TARGET', pl.length ? 'There are ' + pl.length + ' of them: say which by its depth.' : 'There is no ' + PLUG_SAY[ref.kind] + ' in this schematic.', pl.map(function (p) { return p.id; })); return null; }
                return { kind: 'plugs', ids: [pl[0].id], top: pl[0].top_ft, bot: _fin(pl[0].bot_ft) ? pl[0].bot_ft : pl[0].top_ft, label: (pl[0].name || PLUG_NAME[pl[0].kind]) + ' (' + F.depth(pl[0].top_ft) + ')' };
            }
            case 'string': s = _resolveString(X, ref); return s ? { kind: 'string', s: s, label: s.name } : null;
            case 'name': {
                var strs = [], m0 = null, inS = null;
                if (ref.str) { inS = _resolveString(X, ref.str); if (!inS) return null; strs = [inS]; }
                else {
                    var c0 = X.cur ? _string(W, X.cur) : _firstTubing(W);
                    if (c0) strs.push(c0);
                    (W.strings || []).forEach(function (x) { if (strs.indexOf(x) === -1) strs.push(x); });
                }
                // the name of a formation alone: "move Chalk to 9050 ft", "set top of Chalk to 9050 ft" (type3-10)
                var fo = !ref.str && (ref.ord === null || ref.ord === undefined) && !_fin(ref.at_ft) && (W.forms || []).filter(function (f) { return String(f.name).toLowerCase() === ref.text.toLowerCase(); }).length === 1 ? { t: 'form', edge: 'all', name: ref.text } : null;
                if (!strs.length && fo) return _resolve(X, fo, o);
                if (!strs.length) { X.fail('NO_TARGET', 'There is nothing to find ' + _q(ref.text) + ' in yet.'); return null; }
                if (!ref.str && o.strings && (ref.ord === null || ref.ord === undefined) && !_fin(ref.at_ft)) {
                    var tb0 = _theTubing(W, ref.text.toLowerCase(), null);
                    if (tb0 && !tb0.length) { _noTubing(X); return null; }
                    if (tb0 && tb0.length === 1) return { kind: 'string', s: tb0[0], label: tb0[0].name };
                }
                if (!ref.str && _hosted(W).length) {
                    // a string named so, whichever of the two strings is the current one: never a row of the other one
                    var many = o.strings && !_fin(ref.at_ft) ? _innerMeant(W, ref.text, null, X.cur) : [];
                    if (many.length > 1) { X.fail('AMBIGUOUS', _cap(ref.text) + ' could be: ' + _strList(X, many) + '. Say "string N" or the name.', many.map(function (q) { return q.id; })); return null; }
                    var sq0 = (o.strings && (ref.ord === null || ref.ord === undefined) && !_fin(ref.at_ft)) ? _resolveStringQuiet(X, ref.text) : null;
                    if (sq0 && !strs.some(function (x) { return _matchRows(X, x, ref.text).exact.some(function (k) { return !_isPipe(x.rows[k].kind); }); })) return { kind: 'string', s: sq0, label: sq0.name };
                    var cr = _byCode(X, ref.text + (ref.ord > 0 ? ref.ord : ''));      // LN2 is one row of the well, whatever string is current
                    if (cr) return _rowsRef(X, cr.s, [cr.i], null);
                }
                var hitsBy = [];
                for (i = 0; i < strs.length; i++) {
                    var mr = _matchRows(X, strs[i], ref.text);
                    if (mr.rows.length) { hitsBy.push({ s: strs[i], m: mr }); if (i === 0 && !ref.str) break; }
                }
                if (hitsBy.length > 1) {
                    var bestTier = { exact: 3, prefix: 2, fuzzy: 1 }, top = 0;
                    hitsBy.forEach(function (h) { top = Math.max(top, bestTier[h.m.how]); });
                    hitsBy = hitsBy.filter(function (h) { return bestTier[h.m.how] === top; });
                }
                if (!hitsBy.length && fo) return _resolve(X, fo, o);
                if (!hitsBy.length) {
                    // a string named so: "the tubing", "the production casing"
                    var sr = o.strings || _hosted(W).length ? _resolveStringQuiet(X, ref.text) : null;
                    if (sr && o.strings) return { kind: 'string', s: sr, label: sr.name };
                    if (sr) { X.fail('NO_TARGET', sr.name + ' is a string, not a row. Name one of its rows, for example: row 1 of ' + _strWord(X, sr) + '.'); return null; }
                    X.fail('NO_TARGET', 'There is no ' + _q(ref.text) + ' in ' + (strs.length === 1 ? strs[0].name : 'this schematic') + '.'); return null;
                }
                // "the packer" with the string inside as the current one: the item that string hangs by is a packer too, so which one is asked
                if (hitsBy.length === 1 && !ref.str && hitsBy[0].s.in && !/hang/i.test(ref.text) && hitsBy[0].m.rows.every(function (k) { return hitsBy[0].s.rows[k].kind === 'hangpack' || hitsBy[0].s.rows[k].kind === 'hangslip'; })) {
                    var hS = hitsBy[0].s, oS = _string(W, hS.in), oM = oS ? _matchRows(X, oS, ref.text) : { rows: [] }, k0 = hitsBy[0].m.rows[0], hD = _rowsOf(X, hS), oD = oS ? _rowsOf(X, oS) : [];
                    if (oM.rows.length && (oM.how === 'exact' || hitsBy[0].m.how !== 'exact')) {
                        X.fail('AMBIGUOUS', 'Which ' + ref.text + ': ' + _shortName(hS.rows[k0]) + ' of ' + hS.name + ' at ' + F.depth(hD[k0].top) + ', or ' + oM.rows.slice(0, 2).map(function (k) { return _shortName(oS.rows[k]) + ' of ' + oS.name + ' at ' + F.depth(oD[k].top); }).join(', ') +
                            '? Write: the ' + _shortName(hS.rows[k0]).toLowerCase() + ', or: the ' + ref.text + ' on ' + _strWord(X, oS) + '.', [hS.rows[k0].id].concat(oM.rows.map(function (k) { return oS.rows[k].id; })));
                        return null;
                    }
                }
                // a word that takes every match, or one that finds only what this entry has added: the other strings hold such items too
                if (hitsBy.length === 1 && !ref.str && !_fin(ref.at_ft) && (ref.ord === null || ref.ord === undefined)) {
                    var h0 = hitsBy[0], mk = X.lgU ? X.lgU.made : {}, isNew = function (x, k) { return !!mk[x.rows[k].id]; }, tool = function (x, k) { return !_isPipe(x.rows[k].kind); }, kd0 = h0.m.rows.map(function (k) { return h0.s.rows[k].kind; });
                    if (ref.all || h0.m.rows.every(function (k) { return isNew(h0.s, k); })) {
                        var more = strs.filter(function (x) { return x !== h0.s && _matchRows(X, x, ref.text).rows.some(function (k) { return tool(x, k) && (ref.all || !isNew(x, k)) && (kd0.indexOf(x.rows[k].kind) !== -1 || _matchRows(X, x, ref.text).how === 'exact' || x.role === h0.s.role); }); });
                        if (more.length && h0.m.rows.some(function (k) { return tool(h0.s, k); })) { var one1 = ref.text.replace(/^(?:the|all)\s+/i, ''); X.fail('AMBIGUOUS', _cap(_q(ref.text)) + ' is on ' + h0.s.name + ' and on ' + more.map(function (x) { return x.name; }).join(', ') + '. Name the string on each line, for example: the ' + one1 + ' on ' + _strWord(X, h0.s) + '; the ' + one1 + ' on ' + _strWord(X, more[0]) + '.', [h0.s.id].concat(more.map(function (x) { return x.id; }))); return null; }
                    }
                }
                if (hitsBy.length > 1) { X.fail('AMBIGUOUS', _cap(_q(ref.text)) + ' is on several strings: ' + hitsBy.map(function (h) { return h.s.name; }).join('; ') + '. Name the string, for example: the packer on ' + hitsBy[1].s.name + '.', hitsBy.map(function (h) { return h.s.id; })); return null; }
                m0 = hitsBy[0];
                if (_fin(ref.at_ft)) {      // the one whose top is there, else the one that depth lies in
                    var Da = _rowsOf(X, m0.s), off = function (k) { var w = Da[k]; return Math.abs(w.top - ref.at_ft) <= AT_TOL ? Math.abs(w.top - ref.at_ft) : (ref.at_ft > w.top && ref.at_ft < w.bot && !_isPipe(m0.s.rows[k].kind) ? AT_TOL : Infinity); };
                    var near = m0.m.rows.filter(function (k) { return isFinite(off(k)); }).sort(function (p, q) { return off(p) - off(q); });
                    if (!near.length) { X.fail('NO_TARGET', 'There is no ' + _q(ref.text) + ' at ' + F.depth(ref.at_ft) + ' on ' + m0.s.name + ': ' + m0.m.rows.slice(0, 6).map(function (k) { return _rowName(m0.s, k) + ' is at ' + F.depth(Da[k].top); }).join('; ') + '.'); return null; }
                    return _rowsRef(X, m0.s, [near[0]], m0.m.how === 'fuzzy' ? ref.text : null);
                }
                // a name that is a string's own ("the tubing", "the production casing") is that string, unless a row that is not pipe has
                // exactly that name ("tubing anchor" is not "tubing")
                if (o.strings && (ref.ord === null || ref.ord === undefined) && m0.m.exact.every(function (k) { return _isPipe(m0.s.rows[k].kind); }) &&
                    (m0.m.exact.length || m0.m.rows.every(function (k) { return _isPipe(m0.s.rows[k].kind); }))) {
                    var sq = _resolveStringQuiet(X, ref.text);
                    if (sq && sq.id === m0.s.id) return { kind: 'string', s: sq, label: sq.name };
                }
                var list = m0.m.rows.slice();
                if (ref.ord !== null && ref.ord !== undefined) {
                    var pick = ref.ord === -1 ? list.length - 1 : ref.ord - 1;
                    if (!(pick >= 0 && pick < list.length)) { X.fail('OUT_OF_RANGE', 'There ' + (list.length === 1 ? 'is one ' : 'are ' + list.length + ' ') + _q(ref.text) + ' on ' + m0.s.name + ', so there is no number ' + ref.ord + '.'); return null; }
                    list = [list[pick]];
                } else if (list.length > 1 && !(o.many && ref.all)) {
                    var Dr = _rowsOf(X, m0.s);
                    X.fail('AMBIGUOUS', _cap(_q(ref.text)) + ' could be: ' + list.slice(0, 8).map(function (k) { return _rowName(m0.s, k) + ' at ' + F.depth(Dr[k].top); }).join('; ') + (list.length > 8 ? ' \u2026' : '') + '. Say which: row ' + (list[0] + 1) + ', or "the second ' + ref.text + '"' + (o.many ? ', or "all ' + ref.text + (/s$/i.test(ref.text) ? '' : 's') + '" for every one' : '') + '.', list.map(function (k) { return m0.s.rows[k].id; }));
                    return null;
                }
                return _rowsRef(X, m0.s, list, m0.m.how === 'fuzzy' ? ref.text : null);
            }
        }
        X.fail('NO_TARGET', 'That reference could not be read.');
        return null;
    }
    function _byCode(X, text) {
        var c = String(text || '').toLowerCase().replace(/[^a-z0-9]/g, ''), codes = X.S.codes ? X.S.codes(X.W) : {}, out = [];
        if (!/^[a-z][a-z0-9]*\d$/.test(c)) return null;
        (X.W.strings || []).forEach(function (s) { if (s.role === 'tubing') s.rows.forEach(function (r, i) { if (String(codes[r.id] || '').toLowerCase().replace(/[^a-z0-9]/g, '') === c) out.push({ s: s, i: i }); }); });
        return out.length === 1 ? out[0] : null;
    }
    function _resolveStringQuiet(X, text) {
        var t = String(text || '').toLowerCase(), tb = _theTubing(X.W, t, null), hits = tb || _innerMeant(X.W, t, null, X.cur);
        if (tb) return tb.length === 1 ? tb[0] : null;
        if (!hits.length) hits = _outer(X.W.strings, function (list) { return list.filter(function (s) { return String(s.name).toLowerCase() === t || (KIND_WORDS[s.kind] || []).indexOf(t) !== -1; }); });
        if (!hits.length) {      // SIZE and kind: the 7" liner
            var sr = _strRef(text, X.env), k = sr.err ? '' : String(sr.text || '').toLowerCase();
            if (!sr.err && _fin(sr.size_in) && (k === '' || STR_WORDS.test(k) || k === 'tubing')) hits = (X.W.strings || []).filter(function (s) {
                return _isOd(s, sr.size_in) && (k === '' || (k === 'casing' && s.role === 'casing') || (KIND_WORDS[s.kind] || []).indexOf(k) !== -1);
            });
            if (hits.length > 1) hits = _outer(hits, function (list) { return list; });
        }
        return hits.length === 1 ? hits[0] : null;
    }
    // the sizes of a string: those of its pipe runs, else the pipe set for it
    function _odsOf(s) {
        var a = (s.rows || []).filter(function (r) { return _fin(r.od_in) && _isPipe(r.kind); }).map(function (r) { return r.od_in; });
        return a.length ? a : (_fin(s.pipe && s.pipe.od_in) ? [s.pipe.od_in] : []);
    }
    function _isOd(s, od) { return _odsOf(s).some(function (x) { return Math.abs(x - od) <= 0.002; }); }
    function _odOf(s) { var S = _S(), p = S && typeof S.mainPipe === 'function' ? S.mainPipe(s) : s.pipe; return p ? p.od_in : null; }
    function _rowsRef(X, s, idx, fuzzy) {
        var D = _rowsOf(X, s), lab = idx.length === 1 ? _rowName(s, idx[0]) : _plural(idx.length, 'row', 'rows') + ' of ' + s.name;
        if (fuzzy) X.ask('Did you mean ' + _rowName(s, idx[0]) + ' for ' + _q(fuzzy) + '? Press Enter again to go ahead.');
        return { kind: 'rows', s: s, idx: idx, ids: idx.map(function (k) { return s.rows[k].id; }), top: D[idx[0]].top, bot: D[idx[idx.length - 1]].bot, label: lab };
    }
    function _objRef(X, f) {
        var map = { perf: 'perfs', plug: 'plugs', form: 'forms', mark: 'marks', line: 'lines' };
        if (f.type === 'string') return { kind: 'string', s: f.obj, label: f.obj.name };
        if (_own(map, f.type)) return { kind: map[f.type], ids: [f.obj.id], label: f.obj.name || f.type, top: f.obj.top_ft, bot: f.obj.bot_ft };
        X.fail('NO_TARGET', 'That cannot be changed here.');
        return null;
    }

    // ── row fields: the values of an item spec and of a setter ─────────────────────────────────────────────
    var ROW_KEY = { len: 'len_ft', od: 'od_in', id: 'id_in', sealBore: 'sealBore_in', wt: 'wt_ppf', rating: 'rating_psi', grade: 'grade', conn: 'conn', topEnd: 'topEnd', botEnd: 'botEnd',
                    material: 'material', equip: 'equip', partNo: 'partNo', maker: 'maker', serial: 'serial', pen: 'pen', state: 'state', label: 'label', note: 'note', grp: 'grp', barrier: 'barrier',
                    name: 'name', jt: 'jt_ft' };
    // the options of a row being made → item fields; anything a row cannot hold is refused (no value is dropped)
    function _rowSpec(X, opts, item, e) {
        for (var i = 0; i < (opts || []).length; i++) {
            var o = opts[i];
            if (o.f === 'len') { item.len_ft = o.v; if (o.approx) item.lenNom = true; continue; }
            if (o.f === 'size') { if (e && e.pipe) item.od_in = o.v; else { item.opts = item.opts || {}; item.opts.size_in = o.v; } continue; }
            if (o.f === 'profile') { item.opts = Object.assign({}, item.opts, { profile: String(o.v).slice(0, 24) }); continue; }
            if (o.f === 'joints') { if (Array.isArray(o.v)) item.lens_ft = o.v.slice(); else item.count = o.v; continue; }
            if (o.f === 'barrier') { if (o.v) item.barrier = o.v; continue; }
            if (_own(ROW_KEY, o.f)) { item[ROW_KEY[o.f]] = o.v; continue; }
            return X.fail('BAD_KIND', 'A row has no field "' + o.f + '" to set when it is made.');
        }
        return true;
    }
    function _optNotes(X, opts) {
        (opts || []).forEach(function (o) {
            if (o.assumed) X.say('note', 'No unit was given: the ' + (o.f === 'len' ? 'length' : o.f === 'sealBore' ? 'seal bore' : o.f) + ' is read in ' + (UNIT_SAY[o.assumed] || o.assumed) + '.');
            if (o.zhow === 'listed') X.say('note', 'The number ' + o.ztyped + ' was read as ' + X.F.sizeName(o.v) + ', a pipe size of the pipe table.');
            if (o.zhow === 'assumed') X.say('note', 'No unit was given: the ' + (o.f === 'sealBore' ? 'seal bore' : o.f) + ' ' + o.ztyped + ' is read in ' + (o.zunit === 'mm' ? 'millimetres' : 'inches') + '.');
            if (o.f === 'grade' && o.v && _gradeTbl() && !_grade(o.v)) X.say('note', _q(o.v) + ' is not in the grade table: it is kept as text, with no rating.');
        });
    }
    function _roleHint(X, e, s, named) {
        if (e && Array.isArray(e.roles) && e.roles.length && e.roles.indexOf(s.role) === -1) X.say('note', e.name + ' is usually on ' + (e.roles[0] === 'casing' ? 'a casing string' : 'a tubing string') + '; it goes on ' + s.name + (named ? ' as asked.' : ', next to the row you named.'));
    }
    function _entryOf(X, key, literal) {
        var e = X.L.entry(key);
        if (!e && !literal) { X.fail('UNKNOWN_ITEM', 'I do not know that item.'); return null; }
        // surface equipment and lines are no rows of a string (catalogue roles []): said, with the way that works. A key in brackets is taken as it is
        if (e && !literal && Array.isArray(e.roles) && !e.roles.length) {
            X.fail('UNKNOWN_ITEM', e.cat === 'lines' || /line|cable/i.test(e.name) ? e.name + ' runs along a string and is no row of it. Type where it ends, for example: control line to row 2.' : _surfErr(e).err.text);
            return null;
        }
        if (!e) X.say('note', '[' + key + '] is not in the catalogue: the row keeps that word as its kind and is drawn as a plain tool.');
        return e || { key: key, name: key, roles: [] };
    }
    function _item0(X, a, e) {      // the row to make from a place / placeRef command
        var item = { kind: e.key };
        if (_isObj(e.opts)) item.opts = Object.assign({}, e.opts);      // the drawing option of the catalogue entry (a mule shoe)
        if (_fin(a.size_in)) {
            if (e.pipe) { var ps = X.L.pipeSpec(a.size_in, _fin(a.wt_ppf) ? a.wt_ppf : null, e.key); item.od_in = ps ? ps.od_in : a.size_in; if (ps && ps.key) { item.id_in = ps.id_in; item.wt_ppf = ps.wt_ppf; } }
            else item.opts = Object.assign(item.opts || {}, { size_in: a.size_in });
        }
        if (_fin(a.wt_ppf) && !_fin(item.wt_ppf)) item.wt_ppf = a.wt_ppf;
        if (a.grade) item.grade = a.grade;
        if (_fin(a.len_ft)) item.len_ft = a.len_ft;
        if (!_rowSpec(X, a.opts, item, e)) return null;
        if (e.pipe && _fin(a.size_in) && !_fin(item.id_in)) _noIdNote(X, _tabOf(e.key), item.od_in, item.wt_ppf);
        return item;
    }
    // what is asked of a nipple: the letters at their first use, and a no-go nipple whose own bore is not there
    function _nippleAsk(X, a, item) {
        var known = a.prof && (X.W.strings || []).some(function (s) { return s.rows.some(function (r) { return r.kind === item.kind && r.opts && String(r.opts.profile).toUpperCase() === a.prof; }); });
        if (a.prof && !known) X.ask(a.prof + ' nipple is taken as a ' + (item.kind === 'nogo' ? 'no-go nipple: it has a shoulder that is smaller than its seal bore' : 'landing nipple without a no-go') + '. Press Enter again if that is right.');
        (a.opts || []).forEach(function (o) { if (o.f === 'profile') _profAsk(X, a.typed || item.kind, item.kind, o.v, a.prof, Array.isArray(a.mds) && _fin(a.mds[0]) ? 'no-go nipple at ' + _plainDepth(X, a.mds[0]) + ', profile ' : ''); });
        if (item.kind === 'nogo') _nogoAsk(X, a.typed || 'No-go nipple', item);
    }
    // the letters of a profile that say another nipple than the row is, or than its name says (docs/V61-PLAN.md 1.6): asked, because a well can hold them
    function _profAsk(X, name, kind, v, prof, way) {      // way = the line for a no-go nipple in that place
        var w = String(v || '').trim().toUpperCase(), m = /^(XN|RN|X|R)$/.exec(w), n = _cap(String(name)); if (!m) return;
        if (prof && prof !== w) X.ask(n + ': the name says ' + prof + ' and the profile ' + w + '. Press Enter again if both are right.');
        else if (_profKind(w) === 'nogo' && kind !== 'nogo') X.ask(n + ': ' + w + ' is the profile of a no-go nipple, with a shoulder that is smaller than its seal bore. For that ' + (way ? 'write: ' + way + w : 'write no-go nipple in place of its name') + '. Press Enter again to keep the row as it is typed.');
        else if (_profKind(w) !== 'nogo' && kind === 'nogo') X.ask(n + ': ' + w + ' is the profile of a nipple without a no-go, and this is a no-go nipple. Press Enter again if that is right.');
    }
    function _nogoAsk(X, name, r) { if (_fin(r.sealBore_in) && !_fin(r.id_in)) X.ask(_cap(String(name)) + ': no-go bore not entered: the smallest bore can be less than ' + X.F.dia(r.sealBore_in) + '. Give it with the word id, or press Enter again to go on without it.'); else if (_noShoulder(r)) X.ask(_cap(String(name)) + ': the no-go bore ' + X.F.dia(r.id_in) + ' is not smaller than the seal bore ' + X.F.dia(r.sealBore_in) + '. Is it the seal bore again? Press Enter again if both are right.'); }
    function _noShoulder(r) { return _fin(r.sealBore_in) && _fin(r.id_in) && r.id_in >= r.sealBore_in - 1e-6; }
    function _sizeSaid(X, a, e) {
        if (!_fin(a.size_in)) return;
        if (a.sizeHow === 'listed') X.say('note', 'The number was read as ' + X.F.sizeName(a.size_in) + ', a pipe size of the pipe table.');
        if (!e.pipe) X.say('note', 'The size ' + X.F.sizeName(a.size_in) + ' is kept as the nominal size of the ' + e.name + '; its outside and inside diameter stay blank until entered.');
    }
    // a pipe that was typed without a weight of the table has no inside diameter: said, as for a new string (flow3-9)
    function _noIdNote(X, type, od, wt) {
        if (_fin(od)) X.say('note', _wtNote(X.F, type, od, wt) || (X.L.pipeSpec(od, null, type) ? 'The weight of the ' + X.F.sizeName(od) + ' pipe was not given: its inside diameter stays blank until the weight is chosen.' : 'The size ' + X.F.sizeName(od) + ' is not in the pipe table: its inside diameter stays blank until it is entered.'));
    }
    function _tabOf(kind) { return kind === 'dp' ? 'drillpipe' : (kind === 'casing' || kind === 'liner' ? 'casing' : 'tubing'); }
    // the moving parts of an item: where a seal row is before and after (the tail hint)
    function _seals(X, s) { var out = {}, D = _rowsOf(X, s); s.rows.forEach(function (r, i) { if (_isSeal(r)) out[r.id] = D[i].top; }); return out; }

    var EXEC = {}, LEFT_SYMS = { bridgeplug: 'bridge plug', retainer: 'cement retainer', whipstock: 'mark' };
    EXEC.place = function (X, a) {
        var e = _entryOf(X, a.key, a.literal); if (!e) return false;
        var s = _targetFor(X, a.on, e, a.size_in); if (!s) return false;
        var item = _item0(X, a, e); if (!item) return false;
        if (_endOrRun(X, a, e, item, s)) return false;
        _sizeSaid(X, a, e); (a.notes || []).forEach(function (n) { X.say('note', n); }); _optNotes(X, a.opts);
        if (a.how === 'fuzzy') X.ask('Did you mean ' + e.name + ' for ' + _q(a.typed) + '? Press Enter again to add it.');
        _nippleAsk(X, a, item);
        var mds = Array.isArray(a.mds) ? a.mds : [];
        if (!mds.length) return X.fail('NO_DEPTH', 'Say where, for example: packer' + _exAt(X.env) + '.');
        if (_twoShoes(X, e, s, mds[0])) return false;
        // "plug at D" below the end of the tubing: a plug in the casing is as likely as one on a nipple, and the tubing would be lengthened (flow2-10)
        if (/^plug$/i.test(String(a.typed || '')) && s.rows.length && !a.on && mds[0] > _bottom(s) + EPS) { var pd = _plainDepth(X, mds[0]); return X.fail('AMBIGUOUS', s.name + ' ends at ' + X.F.depth(_bottom(s)) + ', above ' + X.F.depth(mds[0]) + '. Which plug is it? Write: bridge plug in the well at ' + pd + ', or cement plug in the well at ' + pd + ', or for a plug that is a row of ' + s.name + ': nipple plug at ' + pd + '.', []); }
        // a bridge plug, a retainer or a whipstock below the end of the tubing is set in the casing and left there: the tubing is not lengthened to it (type3-6)
        if (_own(LEFT_SYMS, e.sym) && s.role === 'tubing' && s.rows.length && !a.on && X.building !== s.id && mds[0] > _bottom(s) + EPS) {
            var pw = _plainDepth(X, mds[0]);
            return X.fail('AMBIGUOUS', s.name + ' ends at ' + X.F.depth(_bottom(s)) + ', above ' + X.F.depth(mds[0]) + '. For ' + _an(e.name.toLowerCase()) + ' that stays in the well write: ' + (LEFT_SYMS[e.sym] === 'mark' ? 'mark ' + e.name + ' at ' + pw : LEFT_SYMS[e.sym] + ' in the well at ' + pw + (e.key === 'retainer' ? '' : ', name ' + e.name)) + '. For a row of ' + s.name + ' write: ' + (e.syn && e.syn[0] || e.name).toLowerCase() + ' at ' + pw + ' on ' + _strWord(X, s) + '.', []);
        }
        if (e.pipe && !_fin(item.len_ft) && !item.lens_ft && !_fin(item.jt_ft) && !_fin(s.pipe.jt_ft))
            return X.fail('NO_PIPE', 'To run ' + e.name.toLowerCase() + ' down to ' + X.F.depth(mds[0]) + ' say ' + _q((_fin(a.size_in) ? X.F.sizeName(a.size_in) + ' ' : (s.role === 'casing' ? '9-5/8" ' : '')) + e.name.toLowerCase() + ' to ' + X.F.depth(mds[0]).replace(/,(?=\d{3})/g, ''), 60) + '. To put a run of it at that depth give its length: \u2026, length ' + X.F.len(_metric(X.env) ? 30 / 0.3048 : 100) + '.');
        // a depth the string inside does not have, but the tubing around it: which one is meant is asked (an item below its end would lengthen it)
        if (s.in && !a.on && s.rows.length && X.building !== s.id) {
            var hs = _string(X.W, s.in), off = mds.filter(function (d) { return (d > _bottom(s) + EPS || d < s.top_ft - EPS) && d >= hs.top_ft - EPS && d <= _bottom(hs) + EPS; })[0];
            if (_fin(off)) return X.fail('AMBIGUOUS', s.name + ' runs from ' + X.F.depth(s.top_ft) + ' to ' + X.F.depth(_bottom(s)) + ', so ' + X.F.depth(off) + ' is a depth of ' + hs.name + ' only. End the line with the string: \u2026 on ' + _strWord(X, hs) + ' for ' + hs.name + ', or \u2026 on ' + _strWord(X, s) + ' for ' + s.name + '.', [hs.id, s.id]);
        }
        if (mds.some(function (d) { return Math.abs(d - s.top_ft) > EPS; }) && _hangOnTubing(X, a, e, s, mds[0])) return false;
        _roleHint(X, e, s, true);
        X.placing = true;
        for (var k = 0; k < mds.length; k++) {
            X.say('do', 'Add ' + e.name + ' at ' + X.F.depth(mds[k]) + ' on ' + s.name + '.');
            if (!X.run(X.S.op.placeAt(X.W, s.id, item, mds[k], X.opt))) { X.placing = false; return false; }
            s = _string(X.W, s.id);
        }
        X.placing = false;
        return true;
    };
    // "tubing at 7650 ft", "tubing 90 ft below the packer": the end of the string, or one more joint with its top there. Both lines are given → true = refused.
    // With add or insert, a length or a number of joints it is a run of pipe
    function _endOrRun(X, a, e, item, s) {
        var src = _clean(X.src || ''), m;
        if (!s || !s.rows.length || a.how === 'fuzzy' || !/^(?:tubing|casing|liner|dp|ct)$/.test(a.key) || _fin(item.len_ft) || item.lens_ft || item.count || !src || /^(?:add|insert)\s/i.test(src) || X.building === s.id) return false;
        m = /^(.*?\S)\s*(?:\s(?:at|to)\s|@|\s(?=\d[\d.,]*\s*(?:m|ft|feet|metres?|meters?|')?\s*(?:above|below|under)\b)|\s(?=(?:right\s+|just\s+)?(?:above|below|under)\b))\s*(.+)$/i.exec(src);
        if (!m) return false;
        X.fail('AMBIGUOUS', _noTags('Does ' + s.name + ' end there, or does a joint of pipe start there? For the end of the string write: ' + e.name.toLowerCase() + ' to ' + m[2].slice(0, 60) + '. For a run of pipe give its length: ' + src.slice(0, 70) + ', length ' + (_metric(X.env) ? '9 m' : '31 ft') + '.'), [s.id]);
        return true;
    }
    // a string that ends in a shoe takes no second one: moving it, or taking it out first, is said (flow1-2) → true = refused
    function _twoShoes(X, e, s, md) {
        if (e.sym !== 'shoe' || s.role !== 'casing' || X.building === s.id) return false;
        var D = _rowsOf(X, s), i = -1; s.rows.forEach(function (r, k) { var q = X.L.entry(r.kind); if (q && q.sym === 'shoe') i = k; });
        if (i < 0) return false;
        X.fail('AMBIGUOUS', s.name + ' has a shoe already: ' + _rowName(s, i) + ' at ' + X.F.depth(D[i].top) + '. To move it write: move row ' + (i + 1) + ' of ' + _strWord(X, s) + ' to ' + _plainDepth(X, md) + '. To put another kind in its place write: replace row ' + (i + 1) + ' of ' + _strWord(X, s) + ' with ' + e.name.toLowerCase() + '.', [s.rows[i].id]);
        return true;
    }
    // what holds a string inside the tubing is a row of that string: on the tubing itself only when the line names it → true = refused
    function _hangOnTubing(X, a, e, s, md) {
        if ((e.key !== 'hangpack' && e.key !== 'hangslip') || s.role !== 'tubing' || s.in || a.on || !s.rows.length || _left(s)) return false;
        var kids = _hosted(X.W).filter(function (x) { return x.in === s.id; }), nm = _cap(_an(e.name.replace(/ \(.*/, '').toLowerCase())) + ' holds a string inside the tubing', d = _fin(md) ? _plainDepth(X, md) : _plainDepth(X, s.top_ft + 100);
        if (!kids.length) {      // nothing hangs in it: asked when the line stands alone; a whole well that is typed again keeps the rows it had
            if (X.n === 1) X.ask(nm + '. Press Enter again to add it to ' + s.name + ' itself.' + (_innerFlag() ? ' To hang a string in ' + s.name + ' write its name, its size and two depths, for example:' + _innerEx(X.env, ' velocity string') + '.' : ''));
            return false;
        }
        X.fail('BAD_KIND', nm + '; it is no part of ' + s.name + '. To move the one of ' + kids[0].name + ' write: ' + (_sayName(X, kids[0]) === kids[0].name.toLowerCase() ? kids[0].name.toLowerCase() + ' from ' + d : 'set top of ' + _strWord(X, kids[0]) + ' to ' + d) + '.');
        return true;
    }
    // "ITEM at D above|below REF", "move X to D above REF": with at, to or @ in front, D can be the depth of the item as well as its distance from REF. When D is a depth on
    // that side of REF, and too large for an everyday distance (more than a fifth of the depth of REF), both lines are given and nothing is done (type3-1).
    // "at 50 ft above the packer" stays a distance; a D below a REF that is less deep than REF can only be a distance
    var AT_SIDE = new RegExp('^(.*?\\S)(\\s+(?:to|at|from)\\s+|\\s*@\\s*)(\\d[\\d.,]*(?:\\s*(?:metres?|meters?|mtrs?|feet|foot|ft|m|\'))?)\\s*,?\\s+(?:md\\s+)?(?:(?:right|just)\\s+)?(above|below|under)\\s+(.+?)((?:\\s+(?:down\\s+)?(?:to|from)\\s+\\S.*|,\\s.*)?)$', 'i');
    function _depthOrDist(X, where, dist, R, say) {      // → the words typed, or null when D is a distance
        var up = where === 'above', m;
        if (!(dist > EPS) || !R || !_fin(R.top) || !(up ? dist < R.top - EPS && dist > 0.2 * R.top : dist > R.bot + EPS)) return null;
        m = AT_SIDE.exec(_joinGroups(_clean(X.src || '')));
        return m ? { head: m[1], prep: /to/i.test(m[2]) ? ' to ' : /from/i.test(m[2]) ? ' from ' : ' at ', d: m[3].trim(), side: up ? 'above' : 'below', ref: m[5], tail: m[6] } : null;
    }
    function _askDepth(X, w, forDist) {
        return X.fail('AMBIGUOUS', _noTags('Is ' + w.d + ' the depth, or the distance from ' + w.ref.slice(0, 40) + '? For the depth write: ' + w.head + w.prep + w.d + w.tail + '. For the distance write: ' + forDist + '.'));
    }
    function _atSide(X, a, R) {      // → true = refused
        var w = _depthOrDist(X, a.where, a.dist_ft, R);
        if (!w) return false;
        // a string that ends there: its distance is said as a depth
        if (w.prep === ' to ' && !a.refs) { _askDepth(X, w, w.head + w.prep + _plainDepth(X, Math.max(0, a.where === 'above' ? R.top - a.dist_ft : R.bot + a.dist_ft)) + w.tail); return true; }
        _askDepth(X, w, w.head.replace(/^(?:raise|lower|pull)\s/i, 'move ') + ' ' + w.d + ' ' + w.side + ' ' + w.ref + w.tail);
        return true;
    }
    EXEC.placeRef = function (X, a) {
        var e = _entryOf(X, a.key, a.literal); if (!e) return false;
        // "below top" / "above bottom" measure from the top / bottom of the string itself, not from its first / last row (review L5V-6)
        var R = _resolve(X, a.ref, { rows: !(a.ref && (a.ref.t === 'top' || a.ref.t === 'bottom')) }); if (!R) return false;
        if (R.kind !== 'rows' && R.kind !== 'depth' && R.kind !== 'perfs' && R.kind !== 'plugs') return X.fail('NO_TARGET', 'Say a row or a depth to place it against, for example: the packer, the top perforation, td.');
        var s = ((R.kind === 'rows' || (R.kind === 'depth' && R.s)) && !a.on) ? R.s : _targetFor(X, a.on, e, a.size_in); if (!s) return false;
        if (!a.on && _onInject(X) && s === _onInject(X).s && a.ref && !a.ref.str && /^(?:rows|top|bottom|sel)$/.test(a.ref.t)) X.ask('Does the ' + e.name.toLowerCase() + ' go on ' + s.name + ', the injection string? For ' + _onInject(X).host.name + ' name it in the line: ' + a.where + ' ' + (a.ref.t === 'rows' ? 'row ' + a.ref.ns[0] : 'the ' + (a.ref.t === 'top' ? 'top' : 'bottom')) + ' of ' + _strWord(X, _onInject(X).host) + '. Press Enter again if it is right.');
        if (R.kind === 'rows' && R.s.id !== s.id) return X.fail('NO_TARGET', R.label + ' is on ' + R.s.name + ', not on ' + s.name + '.');
        if (_atSide(X, a, R)) return false;
        var item = _item0(X, a, e); if (!item) return false;
        if (_endOrRun(X, a, e, item, s)) return false;
        _sizeSaid(X, a, e); (a.notes || []).forEach(function (n) { X.say('note', n); }); _optNotes(X, a.opts);
        if (a.how === 'fuzzy') X.ask('Did you mean ' + e.name + ' for ' + _q(a.typed) + '? Press Enter again to add it.');
        _nippleAsk(X, a, item);
        // the item's own length: entered, else the placeholder of the catalogue, else one joint of the string's pipe
        var len = _fin(item.len_ft) ? item.len_ft : (e.pipe ? (_fin(s.pipe.jt_ft) ? s.pipe.jt_ft * (item.count || 1) : 0) : (_fin(e.len_ft) ? e.len_ft : 0));
        if (item.lens_ft) { len = 0; item.lens_ft.forEach(function (x) { len += x; }); }
        var md = a.where === 'above' ? R.top - a.dist_ft - (X.mode === 'fit' ? len : 0) : R.bot + a.dist_ft;
        var gap = a.dist_ft > EPS ? X.F.len(a.dist_ft) + ' ' + a.where : (a.where === 'above' ? 'right above' : 'right below');
        X.say('do', _clip('Add ' + e.name + ' ' + gap + ' ' + R.label + ' on ' + s.name + ': its top at ' + X.F.depth(md) + '.'));
        if (md < s.top_ft - EPS) return X.fail('OUT_ABOVE', 'That would put ' + e.name + ' at ' + X.F.depth(md) + ', above the top of ' + s.name + ' (' + X.F.depth(s.top_ft) + ').');
        if (e.pipe && !len && md >= 0) return X.fail('NO_PIPE', 'To end the string there write: ' + e.name.toLowerCase() + ' to ' + _plainDepth(X, md) + '. To put a run of ' + e.name.toLowerCase() + ' there give its length: ' + _q(_clean(X.src) + ', length ' + (_metric(X.env) ? '30 m' : '100 ft'), 80) + '.');
        if (Math.abs(md - s.top_ft) > EPS && _hangOnTubing(X, a, e, s, md)) return false;
        if (_twoShoes(X, e, s, md)) return false;
        _roleHint(X, e, s, !!a.on);
        X.placing = true;
        var ok = X.run(X.S.op.placeAt(X.W, s.id, item, Math.max(md, 0), X.opt));
        X.placing = false;
        return ok;
    };
    // strings: the tubing (created when there is none), a new one, the one of a kind; a size that differs from the last run makes a new section
    var NO_SIZE = 'No size was given: the outside and inside diameters stay blank until you enter them.';
    EXEC.stringTo = function (X, a) {
        var W = X.W, F = X.F, L = X.L, s = null, kind = a.kind || null, i;
        if (!a.isNew) {
            if (kind && kind !== 'tubing') { (W.strings || []).forEach(function (x) { if (!s && x.role === 'tubing' && x.kind === kind && !x.in) s = x; }); }
            else { s = X.cur ? _string(W, X.cur) : _firstTubing(W); if (s && s.role !== 'tubing') s = _firstTubing(W); if (s && s.in && !a.own) s = _string(W, s.in) || s;
                   // a string that hung inside a tubing that is gone (it still starts with its hang-off) is never "the tubing"
                   if (s && !a.own && _left(s)) s = (W.strings || []).filter(function (x) { return x.role === 'tubing' && !x.in && !_left(x); })[0] || null; if (kind === 'tubing' && s && s.kind !== 'tubing') { s = null; (W.strings || []).forEach(function (x) { if (!s && x.role === 'tubing' && x.kind === 'tubing' && !x.in) s = x; }); } }
        }
        // drill pipe when the line says so, when the work string is made of it, or when only the drill pipe table has that size and weight
        var dp = a.pipe === 'dp' || (!!s && s.kind === 'work' && !!s.pipe && s.pipe.kind === 'dp'), tab = dp ? 'drillpipe' : 'tubing', wtA = _fin(a.wt_ppf) ? a.wt_ppf : null;
        if (!dp && kind === 'work' && !s && _fin(a.size_in) && !(L.pipeSpec(a.size_in, wtA, 'tubing') || {}).key && (L.pipeSpec(a.size_in, wtA, 'drillpipe') || {}).key) { dp = true; tab = 'drillpipe'; }
        var tabSay = dp ? 'drill pipe' : 'tubing', spec = _fin(a.size_in) ? L.pipeSpec(a.size_in, wtA, tab) : null, od = _fin(a.size_in) ? (spec ? spec.od_in : a.size_in) : null;
        (a.notes || []).forEach(function (n) { X.say('note', n); }); _optNotes(X, a.opts);
        var pipe = { kind: dp ? 'dp' : 'tubing' }, sp = {};
        if (od !== null) { pipe.od_in = od; if (spec && spec.key) { pipe.id_in = spec.id_in; pipe.wt_ppf = spec.wt_ppf; } else if (_fin(a.wt_ppf)) pipe.wt_ppf = a.wt_ppf; }
        else if (_fin(a.wt_ppf)) pipe.wt_ppf = a.wt_ppf;
        if (a.grade) pipe.grade = a.grade;
        var sopt = _strOpts(X, a.opts, pipe, sp); if (!sopt) return false;
        if (sp.name && (!s || sp.name !== s.name) && _hosted(W).length && _nameUsed(X, sp.name, s)) return false;
        function sizeNotes() {
            if (od === null) return;
            if (_fin(pipe.id_in)) return;
            if (!spec) X.say('note', _wtNote(F, tab, od, wtA) || 'The size ' + F.sizeName(od) + ' is not in the ' + tabSay + ' table: only the outside diameter is set.');
            else if (!spec.key) X.say('note', 'The weight of the ' + F.sizeName(od) + ' ' + tabSay + ' was not given: its inside diameter stays blank until the weight is chosen.');
        }
        if (!s) {
            sizeNotes();
            if (od === null && !_fin(pipe.od_in)) X.say('note', NO_SIZE);
            if (kind === 'work' && !dp && od !== null) X.say('note', 'The work string is drawn as tubing. For drill pipe write: drill pipe ' + F.sizeName(od) + (_fin(a.md) ? ' to ' + _plainDepth(X, a.md) : '') + '.');
            var nk = kind || 'tubing', spec2 = { role: 'tubing', kind: nk, pipe: pipe };
            if (_fin(a.top_ft)) spec2.top_ft = a.top_ft;
            Object.keys(sp).forEach(function (k) { spec2[k] = sp[k]; });
            var sizeTxt = _specText(F, pipe.od_in, pipe.wt_ppf, pipe.grade);
            X.say('do', _clip('Add a ' + (nk === 'tubing' ? 'tubing string' : nk + ' string') + (dp ? ' of drill pipe' + (sizeTxt ? ', ' + sizeTxt : '') : sizeTxt ? ' of ' + sizeTxt : '') + (_fin(a.top_ft) && a.top_ft > EPS ? ' from ' + F.depth(a.top_ft) : ' from the top') + (_fin(a.md) ? ' down to ' + F.depth(a.md) : ' (no rows yet)') + '.'));
            if (!X.run(X.S.op.addString(X.W, spec2))) return false;
            X.cur = X.sel()[0];
            if (_fin(a.md)) { if (!X.run(X.S.op.setBottom(X.W, X.cur, a.md, X.opt))) return false; }
            X.setSel([X.cur]);
            return true;
        }
        X.cur = s.id;
        var patch = {}, join = false;
        if (_fin(a.top_ft) && Math.abs(a.top_ft - s.top_ft) > EPS) patch.top_ft = a.top_ft;
        Object.keys(sp).forEach(function (k) { patch[k] = sp[k]; });
        var bot = _bottom(s), lastPipe = null;
        s.rows.forEach(function (r) { if (_isPipe(r.kind)) lastPipe = r; });
        var cmp = lastPipe || (s.rows.length ? null : s.pipe), differs = false;
        if (cmp) {
            if (od !== null && !(_fin(cmp.od_in) && Math.abs(cmp.od_in - od) <= 0.002)) differs = true;
            if (_fin(pipe.wt_ppf) && !(_fin(cmp.wt_ppf) && Math.abs(cmp.wt_ppf - pipe.wt_ppf) <= 0.006)) differs = true;
            if (pipe.grade && String(cmp.grade || '') !== pipe.grade) differs = true;
            if (a.pipe === 'dp' && cmp.kind !== 'dp') differs = true;
        } else if (od !== null) differs = true;
        // "tubing 2-7/8 from 0 to 7950 ft" on a string that is drawn: another pipe with a top of its own is that string again or another one, never a run below its
        // end; only a top at the end of the string goes on with it (type3-4)
        if (differs && s.rows.length && _fin(a.top_ft)) {
            join = Math.abs(a.top_ft - bot) <= 0.01;
            if (join) delete patch.top_ft;
            else {
                var spT = [_specType(X, a.size_in, a.wt_ppf, a.grade), 'from ' + _plainDepth(X, a.top_ft), _fin(a.md) ? 'to ' + _plainDepth(X, a.md) : ''].filter(Boolean).join(' ') + _optTail(X), nw = s.kind === 'work' ? 'work' : 'tubing', dT = a.pipe === 'dp' ? 'drill pipe ' : '';
                return X.fail('AMBIGUOUS', s.name + ' is drawn already (' + F.depth(s.top_ft) + ' to ' + F.depth(bot) + '). To put this pipe in its place write: delete ' + _strWord(X, s) + '; ' + (dT || (nw === 'work' ? 'new work string ' : 'new tubing string ')) + spT + '. For another string beside it write: new ' + (dT || nw + ' string ') + spT + '.', [s.id]);
            }
        }
        if (Object.keys(patch).length) { X.say('do', 'Change ' + s.name + ': ' + Object.keys(patch).map(function (k) { return k === 'top_ft' ? 'top ' + F.depth(patch.top_ft) : (k === 'name' ? 'name ' + patch.name : k); }).join(', ') + '.'); if (!X.run(X.S.op.updateString(X.W, s.id, patch))) return false; s = _string(X.W, s.id); bot = _bottom(s); }
        if (differs && s.rows.length) {
            // another pipe: a new run from the present bottom down to the depth (a tapered string, a second weight)
            if (!_fin(a.md) && od !== null) { var fp = _follow(X, s.pipe || {}, pipe, s.role); pipe = fp.pipe; if (fp.note) X.say('note', fp.note); }
            if (!_fin(a.md)) { X.say('do', 'Set the pipe of ' + s.name + ' to ' + _specText(F, pipe.od_in, pipe.wt_ppf, pipe.grade) + ' (its rows keep their own pipe).'); return X.run(X.S.op.updateString(X.W, s.id, { pipe: pipe })) && (X.setSel([s.id]), true); }
            if (!(a.md > bot + EPS)) return X.fail('BAD_DEPTH', 'A run of ' + (_specText(F, pipe.od_in, pipe.wt_ppf, pipe.grade) || 'that') + ' pipe starts at the bottom of ' + s.name + ' (' + F.depth(bot) + '): give a depth below it.');
            sizeNotes();
            var run2 = { kind: dp ? 'dp' : (s.pipe && s.pipe.kind) || 'tubing', len_ft: a.md - bot };
            if (pipe.od_in) run2.od_in = pipe.od_in; if (pipe.id_in) run2.id_in = pipe.id_in; if (pipe.wt_ppf) run2.wt_ppf = pipe.wt_ppf; if (pipe.grade) run2.grade = pipe.grade;
            X.say('do', _clip('Add ' + F.len(a.md - bot) + ' of ' + (_specText(F, run2.od_in, run2.wt_ppf, run2.grade) || 'other') + ' pipe to ' + s.name + ', down to ' + F.depth(a.md) + '.'));
            if (!X.run(X.S.op.appendRow(X.W, s.id, run2, X.opt))) return false;
            return true;
        }
        if (differs && !s.rows.length) {      // an empty string takes the pipe that was typed
            sizeNotes();
            X.say('do', 'Set the pipe of ' + s.name + ' to ' + _specText(F, pipe.od_in, pipe.wt_ppf, pipe.grade) + '.');
            if (!X.run(X.S.op.updateString(X.W, s.id, { pipe: { kind: dp ? 'dp' : (s.pipe && s.pipe.kind) || 'tubing', od_in: pipe.od_in || null, id_in: pipe.id_in || null, wt_ppf: pipe.wt_ppf || null, grade: pipe.grade || '' } }))) return false;
            s = _string(X.W, s.id);
        }
        if (!_fin(a.md)) { if (!differs && !Object.keys(patch).length) X.say('do', s.name + ' already has that pipe.'); X.setSel([s.id]); return true; }
        if (s.in || _left(s)) { X.setSel([s.id]); return _innerEnd(X, s.id, a.md) && (X.setSel([s.id]), true); }
        var seal0 = _seals(X, s);
        X.say('do', 'Set the bottom of ' + s.name + ' to ' + F.depth(a.md) + ' (it was at ' + F.depth(bot) + ').');
        if (!X.run(X.S.op.setBottom(X.W, s.id, a.md, X.opt))) return false;
        _tailHint(X, s.id, seal0, a.md);
        return true;
    };
    // ── a string inside the tubing: add it, or change the one that is there (plan section 19.11, the seven rules) ──
    var HANG_ITEM = { wellhead: 'thanger', sealed: 'hangpack', open: 'hangslip' };
    function _plainDepth(X, ft) {      // a depth to type again: the number format of the app, no group marks
        var met = _metric(X.env), v = String(Math.round((met ? ft * 0.3048 : ft) * 100) / 100);
        return (_F().dc() ? v.replace('.', ',') : v) + (met ? ' m' : ' ft');
    }
    // the first depth in the display unit, at two decimals, that is not above ft: a depth in a question must be one that works
    function _roundDown(X, ft) { var k = _metric(X.env) ? 0.3048 : 1; return Math.ceil(ft * k * 100 - 1e-6) / 100 / k; }
    function _innerChecks(X, M, sid) {      // what the engine says of the string there: {<key>: text} of the valves it passes and the rows that close the bore
        var out = {}, list = [];
        if (typeof X.S.checks !== 'function') return out;
        try { list = X.S.checks(M, X.env.ctx || (X.S.ctxOf ? X.S.ctxOf(M) : null), { fmt: X.env.fmt }) || []; } catch (e) { list = []; }
        list.forEach(function (c) { if (/^INNER_(?:VALVE|BLOCKED)$/.test(c.code) && String(c.key).split(':').indexOf(sid) !== -1) out[c.key] = c.text; });
        return out;
    }
    function _innerNews(X, sid, before) { var now = _innerChecks(X, X.W, sid); Object.keys(now).forEach(function (k) { if (!before || !_own(before, k)) X.say('note', now[k]); }); }
    function _innerFit(X, M, sid) { return typeof X.S.innerOf === 'function' ? X.S.innerOf(M, sid, X.env.ctx) : null; }
    // a string that is as wide as the bore or wider is refused, with the bore that stops it
    function _innerTooWide(X, M, sid) {
        var q = _innerFit(X, M, sid), f = q && q.fit, h = q ? _string(M, q.host) : null, by, F = X.F;
        // a tubing without a bore: a string as wide as its body cannot stand in it either
        var s0 = _string(M, sid), sod = Math.max.apply(null, [0].concat(_odsOf(s0))), hod = h ? h.rows.filter(function (r) { return _isPipe(r.kind) && _fin(r.od_in) && !_fin(r.id_in); }).map(function (r) { return r.od_in; }) : [];
        if (f && sod > 0 && hod.length && sod >= Math.min.apply(null, hod) - EPS) return _szSay(F, X.env, sod) + ' does not go inside ' + h.name + ', whose own size is ' + _szSay(F, X.env, Math.min.apply(null, hod)) + '. Pick a smaller size.';
        if (!f || f.verdict !== 'tooWide') return null;
        by = h && f.hostRowId ? h.rows.filter(function (r) { return r.id === f.hostRowId; })[0] : null;
        return _szSay(F, X.env, f.od_in) + (by ? ' does not go inside ' + h.name : ' does not pass the casing below ' + (h ? h.name : 'the tubing')) + ' (tightest bore ' + F.dia(f.lim_in) + (by && !_isPipe(by.kind) ? ', ' + _rowName(h, h.rows.indexOf(by)) : '') + '). Pick a smaller size' + (by ? '' : ', or an end above that') + '.';
    }
    function _innerFitNote(X, sid) {
        var s = _string(X.W, sid), r = s.rows.filter(function (x) { return _isPipe(x.kind); })[0], f;
        if (!r) return;
        if (!_fin(r.od_in)) { X.say('note', 'Its size is not known yet. Its fit' + (s.in ? ' inside ' + (_string(X.W, s.in) || {}).name : '') + ' is not checked: add the size, for example: ' + s.name.toLowerCase() + ' 1.9".'); return; }
        if (!_fin(r.id_in)) X.say('note', 'No inside diameter: volumes and the flow path cannot be worked out. Add ' + (r.od_in > 1.8 ? 'it, for example: id ' + (_metric(X.env) ? '40 mm' : '1.6 in') : 'it with the word id') + '.');
        f = typeof X.S.fitAt === 'function' ? X.S.fitAt(X.W, r.id, X.env.ctx, { fmt: X.env.fmt }) : null;
        if (f && (f.verdict === 'partial' || f.verdict === 'close')) X.say('note', f.text);
    }
    // the strings a new one can hang in; not = a string that is not asked
    function _canHold(X, not) { return (X.W.strings || []).filter(function (s) { return s.role === 'tubing' && !s.in && s !== not; }); }
    function _innerHost(X, ref, what, not) {
        var a = X.W.strings || [], can = _canHold(X, not), t = String(ref.text || '').toLowerCase().trim(), hits, cur = X.cur ? _string(X.W, X.cur) : null, one;
        if (ref.n) { one = _resolveString(X, ref); if (!one) return null; hits = can.filter(function (s) { return s === one; }); }
        else {
            hits = can.filter(function (s) {
                if (_fin(ref.size_in) && !_isOd(s, ref.size_in)) return false;
                var n = String(s.name || '').toLowerCase();
                if (_left(s) && n !== t) return false;                        // it hung in a tubing itself: only by its name
                return !t || t === 'tubing' || t === 'string' || n === t || n.replace(/\s+string$/, '') === t || (KIND_WORDS[s.kind] || []).indexOf(t) !== -1;
            });
            var named = hits.filter(function (s) { return String(s.name || '').toLowerCase() === t; });
            if (named.length === 1 && t !== 'tubing') hits = named;
            if (hits.length > 1 && cur && hits.indexOf(cur.in ? _string(X.W, cur.in) : cur) !== -1) hits = [cur.in ? _string(X.W, cur.in) : cur];
        }
        if (hits.length === 1) return hits[0];
        if (hits.length) { X.fail('AMBIGUOUS', 'Inside which string: ' + _strList(X, hits) + '? Write its name or its number, for example: inside string ' + (a.indexOf(hits[0]) + 1) + '.', hits.map(function (s) { return s.id; })); return null; }
        if (!can.length) { X.fail('NO_TARGET', 'There is no tubing to hang it in: start one, for example tubing 3-1/2 to ' + (_metric(X.env) ? '3000 m' : '9800 ft') + '.'); return null; }
        if (!one) one = _resolveStringQuiet(X, (_fin(ref.size_in) ? _zTxt(ref.size_in, false) + ' ' : '') + ref.text);
        if (!one || can.indexOf(one) !== -1) one = a.filter(function (s) { return String(s.name || '').toLowerCase() === t || (_fin(ref.size_in) && _isOd(s, ref.size_in)) || (s.role === 'casing' && /casing|liner/.test(t)); })[0] || null;
        if (one) X.fail('BAD_KIND', one.name + (one.role === 'casing' ? ' is a casing string' : ' is itself inside another string') + ': ' + what + ' can hang inside a tubing or work string that is not inside another one. Here: ' + _strList(X, can) + '.');
        else X.fail('NO_TARGET', 'There is no ' + _q((_fin(ref.size_in) ? X.F.sizeName(ref.size_in) + ' ' : '') + (ref.text || 'string')) + ' to hang it in. Here: ' + _strList(X, can) + '.');
        return null;
    }
    // a depth said against something: "100 ft above the top perforation", "the bottom of the tubing", "below the subsurface valve"
    function _innerRef(X, p, hostId) {
        var keep = X.cur, R;
        X.cur = hostId || keep;
        R = _resolve(X, p.ref, { rows: !(p.ref.t === 'top' || p.ref.t === 'bottom') });
        X.cur = keep;
        if (!R) return null;
        if (!_fin(R.top) || !_fin(R.bot)) { X.fail('NO_TARGET', 'Say a row or a depth, for example: the top perforation, or row 3.'); return null; }
        var md = p.where === 'above' ? R.top - p.dist_ft : (p.where === 'below' ? R.bot + p.dist_ft : R.top);
        var dw = p.where ? _depthOrDist(X, p.where, p.dist_ft, R) : null;      // the end or the top of a string: its distance is said as a depth, the one form that reads one way
        if (dw) { _askDepth(X, dw, dw.head + dw.prep + _plainDepth(X, Math.max(0, md)) + dw.tail); return null; }
        if (md < 0) { X.fail('OUT_ABOVE', 'That would be above the surface.'); return null; }
        if (p.where || R.kind === 'rows') X.say('note', (p.where ? (p.dist_ft > EPS ? X.F.len(p.dist_ft) + ' ' : 'Right ') + p.where + ' ' : '') + R.label + ' is ' + (p.where ? '' : 'at ') + X.F.depth(md) + '.');
        return { md: md, top: R.top, bot: R.bot, perf: R.kind === 'perfs' };
    }
    // the valves of a string that have to close, with their depths: what the engine finds on the way of a string run to md from the top
    function _closers(X, M, sid, hostId) {
        var q = _innerFit(X, M, sid), h = _string(M, hostId), D = h ? X.S.depths(M).byString[h.id].rows : [], out = [], syms = { sssv: 1, sssv_wr: 1, injv: 1, tester: 1, lubricator: 1, sstt: 1 };
        if (!q || !h) return out;
        h.rows.forEach(function (r, i) { var e = X.L.entry(r.kind); if (q.valves.indexOf(r.id) !== -1 || (q.blocks.indexOf(r.id) !== -1 && e && _own(syms, e.sym))) out.push({ r: r, i: i, top: D[i].top, bot: D[i].bot }); });
        return out;
    }
    function _hostValves(X, host, md, name) {      // → [valves] | null (failed)
        var can = X.S.op.addInner(X.W, { in: host.id, name: name, pipe: { kind: 'ct' }, top_ft: host.top_ft, bot_ft: Math.max(_fin(md) ? md : _bottom(host), host.top_ft + 0.1), hang: 'none', equip: false }, { fmt: X.env.fmt });
        return can.ok ? _closers(X, can.M, can.sel[0], host.id) : { error: can };
    }
    function _insideValve(X, host, vs, top) {      // a top inside a valve: refused, with the first depth below it
        var v = vs.filter(function (k) { return top > k.top - 1e-3 && top < k.bot - 1e-3; })[0];
        if (!v) return true;
        return X.fail('BAD_DEPTH', X.F.depth(top) + ' is inside ' + _rowName(host, v.i) + ' of ' + host.name + ' (' + X.F.depth(v.top) + ' to ' + X.F.depth(v.bot) + '): the first depth below it is ' + X.F.depth(_roundDown(X, v.bot)) + '.');
    }
    // what goes with another size or weight of a string (one rule for every string): the inside diameter and the weight of the pipe table; a pair the table does not
    // have leaves them blank, never those of the old pipe. p = the change {od_in | wt_ppf | kind}, cur = the pipe now; an inside diameter that was typed stays with
    // another weight. → {pipe, note: text | null}
    function _pipeType(role, kind) { return role === 'casing' ? 'casing' : (kind === 'dp' ? 'drillpipe' : (kind === 'ct' ? null : 'tubing')); }
    function _ofTable(X, p, type) { var t = type && _fin(p.od_in) && _fin(p.wt_ppf) && _fin(p.id_in) ? X.L.pipeSpec(p.od_in, p.wt_ppf, type) : null; return !!t && !!t.key && Math.abs(t.id_in - p.id_in) <= 0.002; }
    // a size of the table with a weight that it does not have (type3-8, flow3-3, model3-2): said so, with the weights it has; '' for a size that is not listed
    function _wtNote(F, type, od, wt) {
        var L = _L(), z = L && _fin(od) && _fin(wt) && typeof L.sizes === 'function' ? (L.sizes(type) || []).filter(function (x) { return Math.abs(x.od_in - od) <= 0.002; })[0] : null, u = F.lab('linearMass', 'lb/ft'), num = function (v) { return F.fmt(F.dv(v, 'linearMass'), 0, 2); };
        if (!z || z.weights.some(function (w) { return Math.abs(w - wt) <= 0.06; })) return '';
        var w = z.weights.slice().sort(function (p, q) { return p - q; }), near = w.slice().sort(function (p, q) { return Math.abs(p - wt) - Math.abs(q - wt); })[0], k = Math.max(0, Math.min(w.indexOf(near) - 3, w.length - 6)), show = w.slice(k, k + 6);
        return num(wt) + ' ' + u + ' is not a listed weight of ' + F.sizeName(z.od_in) + ' ' + ({ drillpipe: 'drill pipe' }[type] || type) + ' (listed: ' + (k > 0 ? '\u2026 ' : '') + show.map(num).join('; ') + (k + 6 < w.length ? ' \u2026' : '') + '): the inside diameter stays blank until it is entered.';
    }
    // a pipe as words to type again; a weight in kg/m with two decimals reads back as the listed one (_snapWt)
    function _wShort(wt, met) { var t = String(Number((met ? wt * 0.45359237 / 0.3048 : wt).toFixed(2))); return (_F().dc() ? t.replace('.', ',') : t) + (met ? ' kg/m' : ' lb/ft'); }
    function _specType(X, od, wt, grade) { return [_fin(od) ? _zTxt(od, false).replace(/\s*in$/, '"') : '', _fin(wt) ? _wShort(wt, _metric(X.env)) : '', grade || ''].filter(Boolean).join(' '); }
    function _optTail(X) { var t = _clean(X.src || ''), i = t.search(/,\s/); return i < 0 ? '' : t.slice(i); }
    function _follow(X, cur, p, role) {
        var out = Object.assign({}, p), F = X.F, kind = p.kind || cur.kind, type = _pipeType(role, kind), odNew = _fin(p.od_in) && !(_fin(cur.od_in) && Math.abs(cur.od_in - p.od_in) <= 0.002), od = _fin(p.od_in) ? p.od_in : cur.od_in, t, note = null, HAD = _fin(cur.id_in) || _fin(cur.wt_ppf);
        if (odNew) {
            t = type ? X.L.pipeSpec(od, _fin(p.wt_ppf) ? p.wt_ppf : null, type) : null;
            if (t) out.od_in = t.od_in;
            if (!_own(p, 'id_in')) out.id_in = t && t.key ? t.id_in : null;
            if (!_own(p, 'wt_ppf') || (t && t.key)) out.wt_ppf = t && t.key ? t.wt_ppf : null;
            if (t && t.key) note = 'The weight and the inside diameter follow the pipe table: ' + _wtText(F, t.wt_ppf) + ', ID ' + F.dia(t.id_in) + '.';
            else if (HAD) note = 'The weight and the inside diameter of the old size are taken out: give the new weight, or the inside diameter in words.';
        } else if (_fin(p.wt_ppf) && !_own(p, 'id_in') && !(_fin(cur.wt_ppf) && Math.abs(cur.wt_ppf - p.wt_ppf) <= 1e-9)) {
            t = type && _fin(od) ? X.L.pipeSpec(od, p.wt_ppf, type) : null;
            if (t && t.key) { out.wt_ppf = t.wt_ppf; if (!_fin(cur.id_in) || Math.abs(cur.id_in - t.id_in) > 1e-9) { out.id_in = t.id_in; note = 'The inside diameter follows the pipe table: ' + F.dia(t.id_in) + '.'; } }
            else if (_ofTable(X, cur, type)) { out.id_in = null; note = (_wtNote(F, type, od, p.wt_ppf) || 'That weight of ' + F.sizeName(od) + ' is not in the pipe table: the inside diameter stays blank until it is entered.').replace('the inside diameter stays blank until', 'the inside diameter of the old weight is taken out until'); }
        } else if (p.kind && p.kind !== cur.kind && _ofTable(X, cur, _pipeType(role, cur.kind))) {      // the bore and the weight of a jointed pipe are not those of another kind
            if (!_own(p, 'id_in')) out.id_in = null; if (!_own(p, 'wt_ppf')) out.wt_ppf = null;
            note = 'The weight and the inside diameter of the pipe table are those of the pipe it was: they are taken out until they are entered.';
        }
        return { pipe: out, note: note };
    }
    function _idTooWide(X, id, od) {      // an inside diameter as wide as the pipe is refused; a bare number is read in inches, so where the same number of millimetres would fit, that is said
        if (!(_fin(id) && _fin(od) && !(id < od - 1e-9))) return null;
        var mm = id / 25.4 < od && id / 25.4 > 0.3 * od, t = String(Math.round(id * 1000) / 1000), typed = mm ? (_F().dc() ? t.replace('.', ',') : t) : null;
        return 'The inside diameter (' + X.F.dia(id) + ') has to be smaller than the outside diameter (' + X.F.dia(od) + ').' + (typed ? ' For millimetres write: id ' + typed + ' mm.' : '');
    }
    // the pipe of a size: a pipe of the table with its bore and weight for tubing; coiled tubing and any other size keep only what was typed
    function _innerPipe(X, a, o, cur) {
        var p = {}, coiled = a.what === 'coiled tubing' || o.pipe === 'ct', want = o.pipe || null, spec = null, k, F = X.F;
        if (_fin(a.size_in)) {
            if (!coiled && want !== 'dp') { spec = X.L.pipeSpec(a.size_in, _fin(a.wt_ppf) ? a.wt_ppf : null, 'tubing'); if (!spec && _fin(a.wt_ppf) && (spec = X.L.pipeSpec(a.size_in, null, 'tubing'))) spec = { od_in: spec.od_in, id_in: null, wt_ppf: null, key: null }; }      // a listed size with a weight that is not: still jointed pipe
            p.od_in = spec ? spec.od_in : a.size_in; p.id_in = null; p.wt_ppf = _fin(a.wt_ppf) ? a.wt_ppf : null;
            if (spec && spec.key) { p.id_in = spec.id_in; p.wt_ppf = spec.wt_ppf; }
            else if (spec) X.say('note', _fin(a.wt_ppf) ? _wtNote(F, 'tubing', spec.od_in, a.wt_ppf) : 'The weight of the ' + F.sizeName(spec.od_in) + ' tubing was not given: its inside diameter stays blank until the weight is chosen.');
            else if (!coiled && !want) X.say('note', F.sizeName(a.size_in) + ' is not a size of the pipe table: it is taken as coiled tubing. For jointed pipe add: pipe tubing.');
            p.kind = want || (spec ? 'tubing' : 'ct');
        } else {
            if (_fin(a.wt_ppf)) p.wt_ppf = a.wt_ppf;
            if (want) p.kind = want; else if (!cur) p.kind = coiled ? 'ct' : 'tubing';
        }
        if (a.grade) p.grade = a.grade;
        ['id', 'wt', 'grade', 'conn', 'jt'].forEach(function (f) { if (_own(o, f)) { k = { id: 'id_in', wt: 'wt_ppf', grade: 'grade', conn: 'conn', jt: 'jt_ft' }[f]; p[k] = typeof o[f] === 'string' ? o[f].slice(0, 24) : o[f]; } });
        if (_own(o, 'wt') && _fin(p.od_in) && !_own(o, 'id') && p.kind === 'tubing') { spec = X.L.pipeSpec(p.od_in, o.wt, 'tubing'); p.id_in = spec && spec.key ? spec.id_in : null; if (spec && spec.key) p.wt_ppf = spec.wt_ppf; }
        if (cur && !_fin(a.size_in)) { k = _follow(X, cur, p, 'tubing'); p = k.pipe; if (k.note) X.say('note', k.note); }
        return p;
    }
    EXEC.innerTo = function (X, a) {
        var o = {}, H = null, ex = null, W = X.W, meant, k, t = String(a.typed || a.what || '').toLowerCase();
        for (k = 0; k < (a.opts || []).length; k++) o[a.opts[k].f] = a.opts[k].v;
        k = _idTooWide(X, o.id, a.size_in); if (k) return X.fail('BAD_LEN', k);
        (a.notes || []).forEach(function (n) { if (n) X.say('note', n); });
        _optNotes(X, (a.opts || []).filter(function (q) { return ['hang', 'pipe', 'kind', 'bare'].indexOf(q.f) === -1; }));
        if (a.how === 'fuzzy') X.ask('Did you mean ' + a.what + ' for ' + _q(a.typed) + '? Press Enter again to go ahead.');
        // rule 1: the string that is there, by its name, else the only one of that kind; "new" (or "add") makes another one
        if (!a.isNew) {
            meant = _innerMeant(W, t, null, X.cur); if (!meant.length) meant = _innerMeant(W, a.what, null, X.cur);
            if (!meant.length) meant = _canHold(X).filter(function (s) { var n = String(s.name || '').toLowerCase(); return n === t || n === a.what; });      // one that says nothing about what it hangs in
            if (a.host) {
                H = _innerHost(X, a.host, _cap(a.what), meant.length === 1 && !meant[0].in ? meant[0] : null); if (!H) return false;
                var inH = _innerMeant({ strings: W.strings.filter(function (s) { return s.in === H.id; }) }, t, null, X.cur); if (!inH.length) inH = _innerMeant({ strings: W.strings.filter(function (s) { return s.in === H.id; }) }, a.what, null, X.cur);
                meant = inH.length ? inH : meant.filter(function (s) { return !s.in; });
            }
            if (a.inject) { meant = _hosted(W).filter(function (s) { return _isObj(s.inject) && (!H || s.in === H.id); }); k = meant.filter(function (s) { return String(s.name).toLowerCase() === t; }); if (k.length) meant = k; }
            if (meant.length > 1) return X.fail('AMBIGUOUS', 'Which one: ' + _strList(X, meant) + '? Say its name, or the string it is in: ' + a.what + ' inside string ' + (W.strings.indexOf(_string(W, meant[0].in) || meant[0]) + 1) + ' \u2026. For another one start the line with "new".', meant.map(function (s) { return s.id; }));
            ex = meant[0] || null;
        } else if (a.host) { H = _innerHost(X, a.host, _cap(a.what), null); if (!H) return false; }
        if (a.bore && a.bore.odd) X.ask(a.bore.odd);
        if (a.inject && a.inject.odd) _psiAsk(X, a.inject.odd, a.inject.set_psi);
        if (a.inject && a.inject.unit) X.say('note', 'No unit was given: the valve setting is read in ' + (UNIT_SAY[a.inject.unit] || a.inject.unit) + '.');
        return ex ? _innerChange(X, a, o, ex, H) : _innerAdd(X, a, o, H);
    };
    function _innerSpec(X, p) { return [_fin(p.od_in) ? _szSay(X.F, X.env, p.od_in) : '', _fin(p.wt_ppf) ? _wtText(X.F, p.wt_ppf) : '', p.grade || ''].filter(Boolean).join(' '); }
    function _innerAdd(X, a, o, H) {
        var F = X.F, L = X.L, cur = X.cur ? _string(X.W, X.cur) : null, can = _canHold(X).filter(function (x) { return !_left(x); }), kind, hang, top, md = a.md, vs, p, r, sid, equip, inj = _isObj(a.inject), name = o.name ? String(o.name).slice(0, 80) : inj ? 'Injection string' : (_innerWord(a.what) ? (a.what === 'coiled tubing' ? 'Coiled tubing' : 'Velocity string') : String(a.typed)), ref, ex = a.what + (a.sizeTxt ? ' ' + a.sizeTxt : '');
        if (!_innerFlag()) return X.fail('UNKNOWN_VERB', 'A new string inside the tubing cannot be added in this version.');
        if (o.name && _nameUsed(X, name, null)) return false;
        // rule 2: the string it hangs in
        if (!H) H = cur && cur.role === 'tubing' && !_left(cur) ? (cur.in ? _string(X.W, cur.in) : cur) : (can.length === 1 ? can[0] : null);
        if (!H) {
            if (!can.length) return X.fail('NO_TARGET', 'There is no tubing to hang it in: start one, for example tubing 3-1/2 to ' + (_metric(X.env) ? '3000 m' : '9800 ft') + '.');
            return X.fail('AMBIGUOUS', 'Inside which string: ' + _strList(X, can) + '? Write for example: ' + a.what + ' inside string ' + (X.W.strings.indexOf(can[0]) + 1) + ' \u2026', can.map(function (s) { return s.id; }));
        }
        if (!H.rows.length) return X.fail('NO_TARGET', H.name + ' has no rows yet: give it its depth first, for example: tubing 3-1/2 to ' + (_metric(X.env) ? '3000 m' : '9800 ft') + '.');
        if (a.mdRef) { ref = _innerRef(X, a.mdRef, H.id); if (!ref) return false; md = ref.md; }
        top = a.top_ft === 'wellhead' ? H.top_ft : a.top_ft;
        if (a.topRef) { ref = _innerRef(X, a.topRef, H.id); if (!ref) return false; top = ref.md; }
        kind = o.kind || (a.what === 'coiled tubing' && !a.hang ? 'work' : 'tubing');      // rule 6
        if (inj && top === null) { top = H.top_ft; a.top_ft = 'wellhead'; }                  // an injection string starts at the wellhead unless the line says otherwise
        hang = o.hang || (a.top_ft === 'wellhead' ? 'wellhead' : null);
        if (hang === 'wellhead' && top === null) top = H.top_ft;
        if (hang === 'none' && top === null) top = H.top_ft;
        if (!_fin(md) && !(hang === 'none' && _fin(top))) return X.fail('NO_DEPTH', 'Say ' + (top === null ? 'where it hangs and ' : '') + 'where it ends, for example: ' + ex + (top === null ? _innerSpan(X.env) : (a.top_ft === 'wellhead' ? ' from the wellhead' : ' from ' + _plainDepth(X, top)) + ' to ' + (_fin(top) && top >= (_metric(X.env) ? 2100 / 0.3048 : 7000) - 1 ? _plainDepth(X, top + (_metric(X.env) ? 100 / 0.3048 : 300)) : _metric(X.env) ? '2100 m' : '7000 ft')).replace(/\s+/g, ' ') + '.');
        vs = _hostValves(X, H, md, name);
        // rule 3: where it hangs was not said
        if (top === null) {
            if (vs.error) return X.run(vs.error);
            if (vs.length) {
                var low = vs[vs.length - 1], dd = _roundDown(X, low.bot), nmv = _rowName(H, low.i);
                if (kind === 'work' && !o.hang) return X.fail('NO_DEPTH', 'Say where it hangs. A job runs from the wellhead (then ' + (vs.length > 1 ? _plural(vs.length, 'valve', 'valves') : nmv) + ' cannot close): ' + ex + ' from the wellhead to ' + _plainDepth(X, md) + '. To leave it in the well below the valve: hang ' + ex + ' from ' + _plainDepth(X, dd) + ' to ' + _plainDepth(X, md) + '.');
                return X.fail('NO_DEPTH', 'Say where it hangs: from ' + _plainDepth(X, dd) + ' (right below ' + nmv + '), or from the wellhead (then ' + (vs.length > 1 ? _plural(vs.length, 'valve', 'valves') : 'that valve') + ' cannot close). Write: ' + ex + ' from ' + _plainDepth(X, dd) + ' to ' + _plainDepth(X, md) + '.');
            }
            top = H.top_ft; hang = hang || 'wellhead';
            X.say('note', 'Where it hangs was not said: it hangs from the wellhead.');
        }
        var atTop = Math.abs(top - H.top_ft) <= EPS;
        if (!vs.error && !atTop && hang !== 'none' && !_insideValve(X, H, vs, top)) return false;
        // a job string runs from the wellhead; one that is hung at a depth stays in the well: asked, not guessed
        if (kind === 'work' && !o.kind && !hang && !atTop) return X.fail('AMBIGUOUS', 'A coiled tubing job runs from the wellhead; hung at ' + F.depth(top) + ' it stays in the well. Write: hang ' + ex + ' from ' + _plainDepth(X, top) + ' to ' + _plainDepth(X, md) + ', or: ' + ex + ' from the wellhead to ' + _plainDepth(X, md) + '.');
        // rule 4: at a depth it hangs in a hang-off packer unless the line says otherwise
        if (!hang) hang = atTop ? 'wellhead' : (inj ? 'none' : 'sealed');
        equip = kind === 'tubing' && hang !== 'none' && !o.bare;
        p = _innerPipe(X, a, o, null);                                       // rule 5
        if (kind === 'work' && p.kind !== 'ct' && !o.name) name = 'Work string';
        r = X.S.op.addInner(X.W, { in: H.id, name: o.name ? name : _freeName(X, name), kind: kind, pipe: p, top_ft: top, bot_ft: _fin(md) ? md : null, hang: hang, equip: equip, inject: inj ? { set_psi: a.inject.set_psi } : undefined }, { fmt: X.env.fmt, mode: X.mode, metric: _metric(X.env) });
        if (!r.ok) return X.run(r);
        sid = r.sel[0];
        var wide = _innerTooWide(X, r.M, sid); if (wide) return X.fail('BAD_LEN', wide);
        var s = _string(r.M, sid), e = hang !== 'none' && (equip || hang !== 'wellhead') ? L.entry(HANG_ITEM[hang]) : null, sizeTxt = _innerSpec(X, p);
        // rule 7: the preview always says inside what
        X.say('do', _clip('Add ' + s.name + (sizeTxt ? ' ' + sizeTxt : '') + (inj ? (_fin(p.id_in) ? ', ID ' + F.dia(p.id_in) + ',' : '') : p.kind === 'ct' && s.name !== 'Coiled tubing' ? ' (coiled tubing)' : '') + ' inside ' + H.name + ' from ' + (atTop && hang === 'wellhead' ? (H.top_ft > EPS ? 'the top of ' + H.name : 'the wellhead') + ' (' + F.depth(top) + ')' : F.depth(top)) + (_fin(md) ? ' to ' + F.depth(md) : ' (no rows yet)') +
            (e ? ', held by ' + _an(e.name.replace(/ \(.*/, '').toLowerCase()) + (hang === 'sealed' ? ' that seals in the tubing' : hang === 'open' ? ' without a seal' : '') : '') + (inj ? ', an injection string' + (_fin(a.inject.set_psi) ? ' with a valve that opens at ' + _pressText(F, a.inject.set_psi) : '') : kind === 'work' ? ', a job string' : (equip ? ', with a landing nipple and a mule shoe at its end' : '')) + '.'));
        if (!X.run(r)) return false;
        X.cur = sid; X.setSel([sid]);
        if (!_fin(md)) X.building = sid;                                       // no end given: the lines after it add its rows from the top down (describe)
        if (_fin(md)) _innerFitNote(X, sid);
        if (hang !== 'none' || _fin(md)) _innerNews(X, sid, null);
        return true;
    }
    function _freeName(X, base) { var n = 1, name = base; while ((X.W.strings || []).some(function (s) { return String(s.name).toLowerCase() === name.toLowerCase(); })) name = base + ' ' + (++n); return name; }
    // the end of a string inside the tubing: its deepest long run gives or takes the length, so the nipple and the shoe at its end go with it (the last
    // free run alone would be the one joint above the shoe); a string without such a run as every other string
    function _innerEnd(X, sid, md) {
        var s = _string(X.W, sid), F = X.F, bot = _bottom(s);
        if (Math.abs(md - bot) <= EPS) return true;
        if (!s.rows.length) { X.say('do', 'Run ' + s.name + ' down to ' + F.depth(md) + '.'); return X.run(X.S.op.setBottom(X.W, sid, md, X.opt)); }
        if (!(md > s.top_ft + EPS)) return X.fail('BAD_ORDER', 'The end of ' + s.name + ' has to be below its top (' + F.depth(s.top_ft) + ').');
        X.say('do', _clip('Set the end of ' + s.name + (s.in ? ' inside ' + _string(X.W, s.in).name : '') + ' to ' + F.depth(md) + ' (it was at ' + F.depth(bot) + '); its top stays at ' + F.depth(s.top_ft) + '.'));
        return X.run(X.S.op.setEnd(X.W, sid, md, X.opt));      // the one rule of the page and the typed line: what ends the string stays together
    }
    // what it hangs by: the item at its top is exchanged; none = the item goes
    function _innerHang(X, sid, want) {
        var s = _string(X.W, sid), f = s.rows[0], now = f ? Object.keys(HANG_ITEM).filter(function (k) { return HANG_ITEM[k] === f.kind; })[0] : null, e = want === 'none' ? null : X.L.entry(HANG_ITEM[want]), ok;
        if (!f || now === want || (!now && want === 'none')) return true;
        X.say('do', _clip(e ? 'Hold ' + s.name + ' by ' + _an(e.name.toLowerCase()) + (now ? ' in place of the ' + X.L.entry(f.kind).name.toLowerCase() : '') + '.' : 'Take the ' + X.L.entry(f.kind).name.toLowerCase() + ' off ' + s.name + '.'));
        X.quiet = true;
        ok = !now || X.run(X.S.op.deleteRows(X.W, sid, [f.id], { mode: 'fit', fmt: X.env.fmt }));
        if (ok && e) ok = X.run(X.S.op.placeAt(X.W, sid, { kind: e.key }, _string(X.W, sid).top_ft, { mode: 'fit', fmt: X.env.fmt }));
        X.quiet = false;
        return ok;
    }
    // the top of a string inside another one: the end stays
    function _innerTop(X, sid, top, hang) {
        var s = _string(X.W, sid), F = X.F, h = s.in ? _string(X.W, s.in) : null, f = s.rows[0], now = f ? Object.keys(HANG_ITEM).filter(function (k) { return HANG_ITEM[k] === f.kind; })[0] : null, atTop = !!h && Math.abs(top - h.top_ft) <= EPS;
        if (Math.abs(top - s.top_ft) > EPS) {
            X.say('do', 'Set the top of ' + s.name + (h ? ' inside ' + h.name : '') + ' to ' + F.depth(top) + ' (it was at ' + F.depth(s.top_ft) + '); its end stays at ' + F.depth(_bottom(s)) + '.');
            if (!X.run(X.S.op.updateString(X.W, sid, { top_ft: top }, { mode: 'fit', fmt: X.env.fmt }))) return false;
        }
        if (!hang && h && now) hang = atTop ? 'wellhead' : (now === 'wellhead' ? 'sealed' : null);      // a tubing hanger only stands at the wellhead
        if (hang && atTop !== (hang === 'wellhead') && hang !== 'none') return X.fail('BAD_DEPTH', 'Give the depth it hangs at, or hang it from the wellhead.');
        return hang ? _innerHang(X, sid, hang) : true;
    }
    function _innerChange(X, a, o, s, H) {
        var F = X.F, sid = s.id, h = H || (s.in ? _string(X.W, s.in) : null), before = _innerChecks(X, X.W, sid), wasWide = !!_innerTooWide(X, X.W, sid), top = a.top_ft === 'wellhead' ? (h ? h.top_ft : 0) : a.top_ft, md = a.md, ref, bot = _bottom(s), did = false, p, patch = {}, words = [], vs, hang = o.hang || null;
        X.cur = sid;
        if (a.mdRef) { ref = _innerRef(X, a.mdRef, h ? h.id : null); if (!ref) return false; md = ref.md; }
        if (a.topRef) { ref = _innerRef(X, a.topRef, h ? h.id : null); if (!ref) return false; top = ref.md; }
        if (hang === 'wellhead' && !_fin(top)) top = h ? h.top_ft : 0;
        // "template velocity" on a string that is there: its rows are made again
        if (a.tpl && s.in && (_fin(md) || s.rows.length)) {
            if (!_innerFlag()) return X.fail('UNKNOWN_VERB', 'That template cannot be used in this version.');
            X.say('do', _clip('Build ' + s.name + ' inside ' + h.name + ' from the template ' + X.L.TEMPLATES.velocity.name + ' down to ' + F.depth(_fin(md) ? md : bot) + (s.rows.length ? '; its ' + _plural(s.rows.length, 'row', 'rows') + ' now are replaced' : '') + '.'));
            if (_fin(top) && Math.abs(top - s.top_ft) > EPS && !_innerTop(X, sid, top, null)) return false;
            if (!X.run(X.S.op.applyTemplate(X.W, sid, 'velocity', { bottom_ft: _fin(md) ? md : bot, hang: hang || undefined, fmt: X.env.fmt, mode: X.mode, metric: _metric(X.env) }))) return false;
            X.setSel([sid]); _innerNews(X, sid, before);
            return true;
        }
        // the string it is in, said for one that stood on its own
        if (H && s.in !== H.id) {
            X.say('do', 'Set ' + s.name + ' inside ' + H.name + '.');
            if (!X.run(X.S.op.updateString(X.W, sid, { in: H.id }))) return false;
            did = true; s = _string(X.W, sid);
        }
        // its pipe, kind and name
        p = _innerPipe(X, a, o, s.pipe);
        var idw = _own(p, 'id_in') || _fin(p.od_in) ? _idTooWide(X, _own(p, 'id_in') ? p.id_in : s.pipe.id_in, _fin(p.od_in) ? p.od_in : s.pipe.od_in) : null;
        if (idw) return X.fail('BAD_LEN', idw);
        if (_fin(a.size_in) && !_own(o, 'id') && _fin(s.pipe.od_in) && Math.abs(s.pipe.od_in - p.od_in) <= 0.002) { ['id_in', 'wt_ppf'].forEach(function (k) { if (p[k] === null) delete p[k]; }); if (!o.pipe) delete p.kind; }      // the same size typed again
        Object.keys(p).forEach(function (k) { var x = s.pipe[k], y = p[k]; if (x === y || (y === null && !_fin(x)) || (_fin(x) && _fin(y) && Math.abs(x - y) <= 1e-9)) return; patch.pipe = patch.pipe || {}; patch.pipe[k] = y; });
        if (patch.pipe) { var np = Object.assign({}, s.pipe, patch.pipe), pe = X.L.entry(np.kind); words.push('pipe ' + (_innerSpec(X, np) || 'without a size') + (_fin(np.id_in) ? ', ID ' + F.dia(np.id_in) : '') + (pe && np.kind !== s.pipe.kind ? ' (' + pe.name.toLowerCase() + ')' : '')); }
        if (a.inject && a.inject.says && (!_isObj(s.inject) || s.inject.set_psi !== a.inject.set_psi)) { patch.inject = { set_psi: a.inject.set_psi }; words.push(_fin(a.inject.set_psi) ? 'its valve opens at ' + _pressText(F, a.inject.set_psi) : 'no valve setting'); }
        if (o.name && o.name !== s.name && _nameUsed(X, o.name, s)) return false;
        if (o.name && o.name !== s.name) { patch.name = String(o.name).slice(0, 80); words.push('name ' + _q(patch.name)); }
        if (o.kind && o.kind !== s.kind && (o.kind === 'work' || s.kind === 'work')) { patch.kind = o.kind; words.push(o.kind === 'work' ? 'a job string' : 'a string that stays in the well'); }
        if (words.length) { X.say('do', _clip('Change ' + s.name + (s.in ? ' inside ' + _string(X.W, s.in).name : '') + ': ' + words.join('; ') + '.')); if (!X.run(X.S.op.updateString(X.W, sid, patch, X.opt))) return false; did = true; }
        // its depths: an end below the present one first, so that a string can move past its own length
        if (_fin(top) && h && s.in) { vs = _closersOf(X, h, sid, _fin(md) ? Math.max(md, bot) : bot); if (Math.abs(top - h.top_ft) > EPS && !_insideValve(X, h, vs, top)) return false; }
        var ends = _fin(md) && Math.abs(md - bot) > EPS, tops = _fin(top) && (Math.abs(top - s.top_ft) > EPS || !!hang) || (!_fin(top) && !!hang), first = ends && md > bot;
        if (_fin(top) && !(top < (_fin(md) ? md : bot) - EPS)) return X.fail('BAD_ORDER', 'The top of ' + s.name + ' has to be above its end (' + F.depth(_fin(md) ? md : bot) + ').');
        if (first && !_innerEnd(X, sid, md)) return false;
        if (tops && !_innerTop(X, sid, _fin(top) ? top : _string(X.W, sid).top_ft, hang)) return false;
        if (ends && !first && !_innerEnd(X, sid, md)) return false;
        did = did || ends || tops;
        if (!did) {
            if (!_fin(top) && !_fin(md) && !_fin(a.size_in) && !(a.opts || []).length && !H && !a.wt_ppf && !a.grade || a.inject && !H && !_fin(top) && !_fin(md) && !_fin(a.size_in) && !a.inject.says && !(a.opts || []).some(function (q) { return !/^(?:kind|pipe)$/.test(q.f); })) return X.fail('NO_DEPTH', s.name + ' is there already (' + F.depth(s.top_ft) + ' to ' + F.depth(bot) + (h ? ', inside ' + h.name : '') + '). Say what to change, for example: ' + s.name.toLowerCase() + ' to ' + _plainDepth(X, bot) + '; for another one: new ' + a.what + ' \u2026');
            X.say('do', _clip(s.name + ' already runs ' + (h && s.in ? 'inside ' + h.name + ' ' : '') + 'from ' + F.depth(s.top_ft) + ' to ' + F.depth(bot) + ': nothing to change. For another one start the line with "new".'));
        }
        X.setSel([sid]);
        var wide = _innerTooWide(X, X.W, sid);
        if (wide && !wasWide) return X.fail('BAD_LEN', wide);
        if (wide) X.say('note', wide);
        if (patch.pipe) _innerFitNote(X, sid);
        if (!_string(X.W, sid).in && _canHold(X, _string(X.W, sid)).length) X.say('note', s.name + ' stands on its own. To say what it hangs in: ' + s.name.toLowerCase() + ' inside ' + _strWord(X, _canHold(X, _string(X.W, sid))[0]) + '.');
        _innerNews(X, sid, before);
        return true;
    }
    // a name is given once: the one check of every line that gives a string of a well with a string inside the tubing its name (st = that string, null = a new one).
    // Refused → true. Only another spelling of its own name is no other name
    function _nameUsed(X, name, st) {
        var n = String(name || '').trim().toLowerCase(), twin = n ? (X.W.strings || []).filter(function (x) { return (!st || x.id !== st.id) && String(x.name || '').trim().toLowerCase() === n; })[0] : null;
        if (twin) X.fail('BAD_KIND', _clip(_cap(_strWord(X, twin)) + ' is called ' + _q(twin.name) + ' already. Give ' + (st ? st.name : 'the new string') + ' a name of its own.'));
        return !!twin;
    }
    function _strWord(X, s) { return 'string ' + (X.W.strings.indexOf(s) + 1); }
    // the valves of a host down to md, asked of the engine on a copy without the string that is there
    function _closersOf(X, host, sid, md) {
        var r = X.S.op.removeString(X.W, sid), keep = X.W, v;
        if (!r.ok) return [];
        X.W = r.M; v = _hostValves(X, _string(r.M, host.id), md, 'x'); X.W = keep;
        return v.error ? [] : v;
    }
    // the row a string inside another one hangs by: where it goes, the top of the string goes, and the end stays
    function _isHang(X, s, i) { if (s && i === 0 && _left(s)) return true; var h = s && s.in && i === 0 && typeof X.S.innerOf === 'function' ? X.S.innerOf(X.W, s.id, X.env.ctx) : null; return !!h && h.hang.how !== 'wellhead' && h.hang.rowId === s.rows[0].id; }
    // "move the velocity string 10 m down": a string has two depths, so which one is asked
    function _innerMoved(X, ref) {
        var h = ref && ref.t === 'name' && !ref.str ? _innerMeant(X.W, ref.text, null, X.cur) : [], F = X.F, s = h[0];
        if (h.length !== 1) return true;
        return X.fail('AMBIGUOUS', _clip(s.name + ' hangs at ' + F.depth(s.top_ft) + ' and ends at ' + F.depth(_bottom(s)) + ': say which of them moves. Write: set top of ' + s.name.toLowerCase() + ' to a depth, or: ' + s.name.toLowerCase() + ' to a depth for its end; to take it out: pull the ' + s.name.toLowerCase() + '.'), [s.id]);
    }
    // a string that comes to end below the tubing it hangs in, or whose tubing no longer reaches its top, says so
    function _reach(X) { var out = {}; _hosted(X.W).forEach(function (s) { var h = _string(X.W, s.in); if (h) out[s.id] = { below: _bottom(s) - _bottom(h), out: !(s.top_ft < _bottom(h) - EPS) }; }); return out; }
    function _reachNotes(X, r0) {
        var r1 = _reach(X);
        Object.keys(r1).forEach(function (id) {
            var s = _string(X.W, id), h = _string(X.W, s.in), a = r0[id] || { below: 0, out: false }, b = r1[id];
            if (!s.rows.length || !h.rows.length) return;
            if (b.out && !a.out) X.say('note', _clip(s.name + ' hangs at ' + X.F.depth(s.top_ft) + ', but ' + h.name + ' now ends at ' + X.F.depth(_bottom(h)) + ': it hangs in nothing there.'));
            else if (b.below > EPS && !(a.below > EPS)) X.say('note', _clip(s.name + ' now ends ' + X.F.len(b.below) + ' below ' + h.name + '.'));
        });
    }
    // a packer (or another seal) that moved with the bottom: offer "tail to", which keeps it and adds the pipe below it instead
    function _tailHint(X, sid, seal0, md) {
        var s = _string(X.W, sid); if (!s) return;
        var now = _seals(X, s), moved = [];
        s.rows.forEach(function (r, i) { if (_own(seal0, r.id) && _own(now, r.id) && Math.abs(now[r.id] - seal0[r.id]) > EPS) moved.push(_rowName(s, i)); });
        if (!moved.length) return;
        X.say('note', moved.join(', ') + (moved.length === 1 ? ' moves' : ' move') + ' with the bottom. To keep ' + (moved.length === 1 ? 'it' : 'them') + ' where ' + (moved.length === 1 ? 'it is' : 'they are') + ' and add tail pipe below the deepest packer instead, type: tail to ' + X.F.depth(md));
    }
    // how deep the ground level or the seabed lies below the depth reference (0 when the well data do not say)
    function _surfDepth(W) {
        var r = _isObj(W.ref) ? W.ref : {}, d = !_fin(r.elev_ft) ? 0 : (r.offshore === true || (_fin(r.water_ft) && r.water_ft > 0)) ? (_fin(r.water_ft) ? r.elev_ft + r.water_ft : 0) : (_fin(r.gl_ft) ? r.elev_ft - r.gl_ft : 0);
        return Math.max(0, d);
    }
    // cement to surface on this string: never above the surface, and never above the string itself
    function _surfToc(X, top, name) {
        X.surfUsed = true;
        var g = _surfDepth(X.W), v = Math.max(g, _fin(top) ? top : 0);
        if (v > EPS) X.say('note', 'Cement to surface ends at ' + (v > g + EPS ? 'the top of ' + name : (X.W.ref && (X.W.ref.offshore || X.W.ref.water_ft > 0) ? 'the seabed' : 'ground level')) + ', ' + X.F.depth(v) + '.');
        return v;
    }
    function _strOpts(X, opts, pipe, sp) {      // the options of a string command → pipe fields and string fields
        for (var i = 0; i < (opts || []).length; i++) {
            var o = opts[i];
            if (o.f === 'name') { sp.name = String(o.v).slice(0, 80); continue; }
            if (o.f === 'hole') { sp.hole_in = o.v; continue; }
            if (o.f === 'toc') { sp.toc_ft = o.surf ? _surfDepth(X.W) : o.v; sp.surf = !!o.surf; if (o.surf) X.surfUsed = true; continue; }
            if (o.f === 'top') { sp.top_ft = o.v; continue; }
            if (o.f === 'od' || o.f === 'size') { pipe.od_in = o.v; continue; }
            if (o.f === 'id') { pipe.id_in = o.v; continue; }
            if (o.f === 'wt') { pipe.wt_ppf = o.v; continue; }
            if (o.f === 'grade') { pipe.grade = String(o.v).slice(0, 24); continue; }
            if (o.f === 'conn') { pipe.conn = String(o.v).slice(0, 24); continue; }
            if (o.f === 'jt' || o.f === 'len') { pipe.jt_ft = o.v; continue; }
            return X.fail('BAD_KIND', 'A string has no field "' + o.f + '": say it on a row instead.');
        }
        var iw = _idTooWide(X, pipe.id_in, pipe.od_in); if (iw) return X.fail('BAD_LEN', iw);
        return true;
    }
    // the casing strings a casing line names: of its kind (any casing string for the plain word "casing"), of its size when one is given
    function _casingMatch(strings, kind, plain, od) {
        return (strings || []).filter(function (s) {
            if (s.role !== 'casing' || (!plain && s.kind !== kind)) return false;
            return _fin(od) ? _isOd(s, od) : true;
        });
    }
    EXEC.casing = function (X, a, c) {
        if (!a.isNew) {
            var cands = _casingMatch(X.W.strings, a.kind, a.plain, a.size_in), word = /\b(?:casing|csg)\b/i.test(String((c && c.src) || ''));
            // the word casing is not the liner of that size (type1-6): with a casing of the size it is that one; a line that runs from the surface, or ends at or
            // above the liner top, is another string; anything else is asked
            if (a.plain && word && _fin(a.size_in) && cands.some(function (s) { return s.kind === 'liner' || s.kind === 'slotted'; })) {
                var cas = cands.filter(function (s) { return s.kind !== 'liner' && s.kind !== 'slotted'; });
                if (cas.length) cands = cas;
                else if (_fin(a.top_ft) || _fin(a.md)) {
                    var li = cands[0], sz = X.F.sizeName(a.size_in), szw = _specType(X, a.size_in, a.wt_ppf, a.grade), lt = Math.min.apply(null, cands.map(function (s) { return s.top_ft; }));
                    if (!a.end && ((_fin(a.top_ft) && a.top_ft <= EPS) || (_fin(a.md) && !_fin(a.top_ft) && a.md <= lt + EPS))) return _casingAdd(X, a);
                    var at = _fin(a.md) ? _plainDepth(X, a.md) : '', tp = _fin(a.top_ft) ? _plainDepth(X, a.top_ft) : '';
                    return X.fail('AMBIGUOUS', 'Only a ' + sz + ' liner is drawn (' + li.name + ', ' + X.F.depth(li.top_ft) + ' to ' + X.F.depth(_bottom(li)) + '). To change it write: ' + szw + ' liner' + (tp ? ' from ' + tp : '') + (at ? ' to ' + at : '') + '. For another string write: add ' + szw + ' casing' + (tp ? ' from ' + tp : '') + (at ? ' to ' + at : '') + '.', cands.map(function (s) { return s.id; }));
                }
            }
            if (cands.length > 1) {
                var all = X.W.strings || [];
                if (a.end) return X.fail('AMBIGUOUS', 'Which ' + (a.end === 'top' ? 'liner' : 'casing') + ': ' + _strList(X, cands) + '? Say its size, for example: ' + (_fin(cands[cands.length - 1].pipe.od_in) ? X.F.sizeName(cands[cands.length - 1].pipe.od_in) + ' ' : '') + (a.end === 'top' ? 'liner top' : 'casing shoe') + ' at ' + X.F.depth(a.end === 'top' ? a.top_ft : a.md) + '.', cands.map(function (s) { return s.id; }));
                return X.fail('AMBIGUOUS', 'That could be: ' + cands.slice(0, 6).map(function (s) { return s.name + (_fin(_odOf(s)) ? ' (' + X.F.sizeName(_odOf(s)) + ')' : '') + ', string ' + (all.indexOf(s) + 1); }).join('; ') +
                    '. Say the size, or "add" for another string: ' + _q('add ' + String((c && c.src) || 'casing to 2600 m').replace(/^(?:add|run|set)\s+/i, ''), 80) + '.', cands.map(function (s) { return s.id; }));
            }
            if (cands.length === 1) return _casingChange(X, a, cands[0], c);
        }
        if (a.end === 'top') return X.fail('NO_TARGET', 'There is no ' + (_fin(a.size_in) ? X.F.sizeName(a.size_in) + ' ' : '') + 'liner in this schematic. Draw it with its top and its shoe: 7" liner from ' + X.F.depth(a.top_ft) + ' to the shoe depth.');
        if (a.end === 'shoe' && !_fin(a.size_in)) return X.fail('NO_TARGET', 'There is no such casing string yet. Say its size to draw it, for example: 9-5/8" casing to ' + X.F.depth(a.md) + '.');
        return _casingAdd(X, a);
    };
    // a casing line on a string that is drawn already: its top, its shoe and its options change (a top without a shoe keeps the shoe)
    function _casingChange(X, a, s, c) {
        var F = X.F, p = s.pipe || {}, said = [];
        if (_fin(a.wt_ppf) && !(_fin(p.wt_ppf) && Math.abs(p.wt_ppf - a.wt_ppf) <= 0.006)) said.push('weight ' + _wtText(F, a.wt_ppf));
        if (a.grade && String(p.grade || '') !== a.grade) said.push('grade ' + a.grade);
        if (said.length) {
            return X.fail('AMBIGUOUS', s.name + ' is drawn already (' + (_specText(F, p.od_in, p.wt_ppf, p.grade) || 'no pipe size') + '). To change its ' + said.map(function (x) { return x.split(' ')[0]; }).join(' and ') +
                ' say: set ' + said[0].split(' ')[0] + ' of ' + s.name + ' to ' + said[0].split(' ').slice(1).join(' ') + '; for another string say: ' + _q('add ' + String((c && c.src) || '').replace(/^(?:add|run|set)\s+/i, ''), 80) + '.', [s.id]);
        }
        var pipe = {}, sp = {};
        if (!_strOpts(X, a.opts, pipe, sp)) return false;
        (a.notes || []).forEach(function (n) { X.say('note', n); }); _optNotes(X, a.opts);
        if (a.holeNote) X.say('note', a.holeNote.how === 'listed' ? 'The hole size ' + a.holeNote.typed + ' was read in inches.' : 'No unit was given: the hole size ' + a.holeNote.typed + ' is read in ' + (a.holeNote.unit === 'mm' ? 'millimetres' : 'inches') + '.');
        var bot0 = _bottom(s), top = _fin(sp.top_ft) ? sp.top_ft : a.top_ft, patch = {}, words = [];
        if (_fin(top) && Math.abs(top - s.top_ft) > EPS) { patch.top_ft = top; words.push('top ' + F.depth(top) + ' (it was at ' + F.depth(s.top_ft) + ')'); }
        var hole = _fin(sp.hole_in) ? sp.hole_in : a.hole_in;
        if (_fin(hole) && hole !== s.hole_in) { patch.hole_in = hole; words.push('hole ' + F.sizeName(hole)); }
        if (sp.surf) sp.toc_ft = _surfToc(X, _fin(top) ? top : s.top_ft, s.name);
        if (_fin(sp.toc_ft) && sp.toc_ft !== s.toc_ft) { patch.toc_ft = sp.toc_ft; words.push('cement top ' + F.depth(sp.toc_ft)); }
        if (sp.name && sp.name !== s.name) { patch.name = sp.name; words.push('name ' + _q(sp.name)); }
        var pk = Object.keys(pipe).filter(function (k) { return pipe[k] !== p[k]; });
        if (pk.length) { patch.pipe = {}; pk.forEach(function (k) { patch.pipe[k] = pipe[k]; words.push((SET_SAY[{ od_in: 'od', id_in: 'id', wt_ppf: 'wt', grade: 'grade', conn: 'conn', jt_ft: 'jt' }[k]] || k) + ' ' + (k === 'jt_ft' ? F.len(pipe[k]) : (k === 'wt_ppf' ? _wtText(F, pipe[k]) : (/_in$/.test(k) ? F.sizeName(pipe[k]) : pipe[k])))); }); }
        var md = _fin(a.md) ? a.md : (_fin(patch.top_ft) && s.rows.length ? bot0 : null);
        if (_fin(md) && !(md > (_fin(patch.top_ft) ? patch.top_ft : s.top_ft) + EPS)) return X.fail('BAD_ORDER', 'The shoe (' + F.depth(md) + ') must be below the top of ' + s.name + ' (' + F.depth(_fin(patch.top_ft) ? patch.top_ft : s.top_ft) + ').');
        X.cur = s.id;
        if (words.length) {
            X.say('do', _clip('Change ' + s.name + ': ' + words.join(', ') + '.'));
            if (!X.run(X.S.op.updateString(X.W, s.id, patch))) return false;
        }
        s = _string(X.W, s.id);
        var bot1 = _bottom(s);
        if (_fin(md) && (Math.abs(md - bot1) > EPS || !s.rows.length)) {
            X.say('do', _clip(_fin(a.md) ? 'Set the shoe of ' + s.name + ' to ' + F.depth(md) + ' (it was at ' + F.depth(bot0) + ').' : 'The shoe of ' + s.name + ' stays at ' + F.depth(md) + '.'));
            if (!X.run(X.S.op.setBottom(X.W, s.id, md, X.opt))) return false;
        } else if (!words.length) X.say('do', _clip(s.name + ' already runs from ' + F.depth(s.top_ft) + ' to ' + F.depth(bot1) + ': nothing to change.' + (a.end ? '' : ' To add another string say: ' + _q('add ' + String((c && c.src) || '').replace(/^(?:add|run|set)\s+/i, ''), 80) + '.')));
        X.setSel([s.id]);
        return true;
    }
    function _casingAdd(X, a) {
        var F = X.F, L = X.L, type = (a.kind === 'liner' || a.kind === 'slotted') ? 'liner' : 'casing';
        var spec = _fin(a.size_in) ? L.pipeSpec(a.size_in, _fin(a.wt_ppf) ? a.wt_ppf : null, type) : null;
        if (!spec && _fin(a.size_in) && type === 'liner') spec = L.pipeSpec(a.size_in, _fin(a.wt_ppf) ? a.wt_ppf : null, 'casing');
        var pipe = { kind: type };
        if (_fin(a.size_in)) { pipe.od_in = spec ? spec.od_in : a.size_in; if (spec && spec.key) { pipe.id_in = spec.id_in; pipe.wt_ppf = spec.wt_ppf; } }
        if (_fin(a.wt_ppf) && !_fin(pipe.wt_ppf)) pipe.wt_ppf = a.wt_ppf;
        if (a.grade) pipe.grade = a.grade;
        var sp = {};
        if (!_strOpts(X, a.opts, pipe, sp)) return false;
        (a.notes || []).forEach(function (n) { X.say('note', n); }); _optNotes(X, a.opts);
        if (a.holeNote) X.say('note', a.holeNote.how === 'listed' ? 'The hole size ' + a.holeNote.typed + ' was read in inches.' : 'No unit was given: the hole size ' + a.holeNote.typed + ' is read in ' + (a.holeNote.unit === 'mm' ? 'millimetres' : 'inches') + '.');
        if (!_fin(a.size_in) && !_fin(pipe.od_in)) X.say('note', NO_SIZE);
        if (_fin(pipe.id_in) && !(spec && spec.key)) { /* the inside diameter was typed */ }
        else if (_fin(a.size_in) && !spec) X.say('note', _wtNote(F, 'casing', a.size_in, a.wt_ppf) || 'The size ' + F.sizeName(a.size_in) + ' is not in the pipe table: only the outside diameter is set.');
        else if (spec && !spec.key && !_fin(pipe.wt_ppf)) X.say('note', 'The weight of the ' + F.sizeName(spec.od_in) + ' ' + type + ' was not given: its inside diameter stays blank until the weight is chosen.');
        var top = _fin(sp.top_ft) ? sp.top_ft : (_fin(a.top_ft) ? a.top_ft : 0);
        var spec2 = { role: 'casing', kind: a.kind, pipe: pipe, top_ft: top };
        if (a.plain && _fin(pipe.od_in) && !sp.name) spec2.name = F.sizeName(pipe.od_in) + ' casing';
        if (sp.name) spec2.name = sp.name;
        var hole = _fin(sp.hole_in) ? sp.hole_in : a.hole_in;
        if (_fin(hole)) spec2.hole_in = hole;
        if (sp.surf) sp.toc_ft = _surfToc(X, top, 'the string');
        if (_fin(sp.toc_ft)) spec2.toc_ft = sp.toc_ft;
        if (_fin(a.md) && !(a.md > top + EPS)) return X.fail('BAD_ORDER', 'The shoe (' + F.depth(a.md) + ') must be below the top of the string (' + F.depth(top) + ').');
        if (_fin(a.md)) spec2.bot_ft = a.md;
        var word = { conductor: 'conductor', surface: 'surface casing', intermediate: 'intermediate casing', production: 'casing string', liner: 'liner', tieback: 'tie-back', slotted: 'slotted liner' }[a.kind] || 'casing string';
        var sizeTxt = _specText(F, pipe.od_in, pipe.wt_ppf, pipe.grade);
        X.say('do', _clip('Add ' + (spec2.name ? spec2.name : _an(word)) + (sizeTxt && !(spec2.name && spec2.name.indexOf(F.sizeName(pipe.od_in)) === 0 && !pipe.wt_ppf && !pipe.grade) ? ' (' + sizeTxt + ')' : '') + ' from ' + F.depth(top) +
            (_fin(a.md) ? ' to ' + F.depth(a.md) : ' (no rows yet)') + (_fin(hole) ? ' in ' + F.sizeName(hole) + ' hole' : '') + (_fin(sp.toc_ft) ? ', cement top ' + F.depth(sp.toc_ft) : '') + '.'));
        // the second casing without a kind: two production casings in the casing table and on the sheet are said (model2-5)
        if (a.plain && spec2.name && (X.W.strings || []).some(function (q) { return q.role === 'casing' && q.kind === 'production' && q.rows.length; })) X.say('note', _clip('The kind was not given: ' + spec2.name + ' is listed as production casing. Write surface, intermediate or conductor in front of casing, or choose the kind under Well data, Casing and open hole.'));
        if ((a.kind === 'liner' || a.kind === 'slotted') && !(top > EPS)) X.say('note', 'A liner usually starts below the surface: give its top with "from", for example: 7" liner from 2500 m to 3200 m.');
        if (!X.run(X.S.op.addString(X.W, spec2))) return false;
        X.cur = X.sel()[0];
        X.setSel([X.cur]);
        return true;
    };
    // "7" to 10250 ft" names no string: a size of a casing that is drawn, one that does not go in the casing, or one that no tubing has is not taken for the tubing
    function _notTubing(X, s, a) {
        var L = X.L, sp = L.pipeSpec(a.size_in, _fin(a.wt_ppf) ? a.wt_ppf : null, 'tubing'), od = sp ? sp.od_in : a.size_in, D = X.S.depths(X.W).byString, nm = X.F.sizeName(od), d = _plainDepth(X, a.md), b0 = _bottom(s);
        var cas = (X.W.strings || []).filter(function (x) { return x.role === 'casing'; }), own = cas.filter(function (x) { return _isOd(x, od); }), dp = L.pipeSpec(a.size_in, _fin(a.wt_ppf) ? a.wt_ppf : null, 'drillpipe');
        var wide = cas.filter(function (x) { return x.rows.some(function (r, i) { var q = D[x.id].rows[i]; return _fin(r.id_in) && r.id_in <= od && q.top < Math.max(a.md, b0) - EPS && q.bot > Math.min(a.md, b0) + EPS; }); })[0];
        if (!own.length && !wide && (sp || (dp && s.pipe && s.pipe.kind === 'dp'))) return false;
        var word = own.length ? { liner: 'liner', slotted: 'liner' }[own[0].kind] || 'casing' : 'casing', szT = _specType(X, a.size_in, a.wt_ppf, a.grade), szO = _specType(X, a.size_in, null, null);
        X.fail('AMBIGUOUS', 'Which string is this? The line names none, and ' + (own.length ? own[0].name + ' is ' + nm + ' pipe' : (wide ? nm + ' pipe does not go in ' + wide.name : nm + ' is no tubing size')) + '. ' + (own.length ? 'To move the shoe of ' + own[0].name + ' write: ' + szO + ' ' + word + ' shoe at ' + d : 'For a casing write: ' + szT + ' casing to ' + d) + '. For pipe below ' + s.name + ' write: ' + szT + ' tubing to ' + d + '.', own.map(function (x) { return x.id; }).concat([s.id]));
        return true;
    }
    EXEC.section = function (X, a) {      // another section of the current string
        var s = X.cur ? _string(X.W, X.cur) : _firstTubing(X.W);
        if (!s) return X.fail('NO_TARGET', 'There is no string to continue yet. Start one, for example: 9-5/8" casing to 2600 m.');
        var a2 = {}; Object.keys(a).forEach(function (k) { a2[k] = a[k]; });
        if (s.role === 'tubing') { if (_fin(a.size_in) && !X.lgU.made[s.id] && _notTubing(X, s, a)) return false; X.cur = s.id; a2.own = true; return EXEC.stringTo(X, a2); }
        // a casing programme in short form (type3-3): another size after a casing is another string, from the surface; after a liner both ways are given
        if (_fin(a.size_in) && s.rows.length && !_isOd(s, a.size_in)) {
            var szT = _specType(X, a.size_in, a.wt_ppf, a.grade), low = s.kind === 'liner' || s.kind === 'slotted', b0 = _bottom(s), runT = a.md > b0 + EPS ? 'add ' + _plainDepth(X, a.md - b0) + ' of ' + szT + ' casing' : '';
            if (low) return X.fail('AMBIGUOUS', 'Is this another string, or a smaller size below ' + s.name + '? For a liner of its own write its top: ' + szT + ' liner from ' + _plainDepth(X, Math.max(0, b0 - (_metric(X.env) ? 100 / 0.3048 : 300))) + ' to ' + _plainDepth(X, a.md) + '.' + (runT ? ' For pipe below ' + s.name + ' write: ' + runT.replace(/casing$/, 'liner') + '.' : ''), [s.id]);
            X.say('note', _clip('Another size after a casing is a casing string of its own, from the top of the well.' + (runT ? ' For pipe of this size below the ' + s.name + ' write: ' + runT + '.' : '')));
            return EXEC.casing(X, { kind: 'production', plain: true, size_in: a.size_in, wt_ppf: a.wt_ppf, grade: a.grade, top_ft: null, md: a.md, hole_in: null, assumed: null, notes: a.notes || [], opts: a.opts }, { src: szT + ' casing to ' + _plainDepth(X, a.md) });
        }
        // a casing string: a run of the typed size and weight from the bottom down to the depth
        var F = X.F, L = X.L, type = s.pipe.kind === 'liner' ? 'liner' : 'casing', spec = _fin(a.size_in) ? L.pipeSpec(a.size_in, _fin(a.wt_ppf) ? a.wt_ppf : null, type) : null;
        var bot = _bottom(s), run = { kind: s.pipe.kind || type };
        (a.notes || []).forEach(function (n) { X.say('note', n); });
        if (_fin(a.size_in)) { run.od_in = spec ? spec.od_in : a.size_in; if (spec && spec.key) { run.id_in = spec.id_in; run.wt_ppf = spec.wt_ppf; } }
        if (_fin(a.wt_ppf) && !_fin(run.wt_ppf)) run.wt_ppf = a.wt_ppf;
        if (a.grade) run.grade = a.grade;
        if (_fin(run.od_in) && !_fin(run.id_in)) _noIdNote(X, type, run.od_in, a.wt_ppf);
        var same = s.rows.length && _free(s.rows[s.rows.length - 1]) && ['od_in', 'wt_ppf', 'grade'].every(function (k) { var x = s.rows[s.rows.length - 1][k], y = run[k]; return y === undefined || (typeof y === 'number' ? _fin(x) && Math.abs(x - y) <= 0.006 : x === y); });
        if (same || !s.rows.length && !_fin(run.od_in)) {
            X.say('do', 'Set the shoe of ' + s.name + ' to ' + F.depth(a.md) + ' (it was at ' + F.depth(bot) + ').');
            return X.run(X.S.op.setBottom(X.W, s.id, a.md, X.opt));
        }
        if (!(a.md > bot + EPS)) return X.fail('BAD_DEPTH', 'A new section starts at the bottom of ' + s.name + ' (' + F.depth(bot) + '): give a depth below it.');
        run.len_ft = a.md - bot;
        X.say('do', _clip('Add ' + F.len(run.len_ft) + ' of ' + (_specText(F, run.od_in, run.wt_ppf, run.grade) || 'pipe') + ' to ' + s.name + ', down to ' + F.depth(a.md) + '.'));
        if (!X.run(X.S.op.appendRow(X.W, s.id, run, X.opt))) return false;
        return true;
    };
    EXEC.openHole = function (X, a) {
        var oh = X.W.openHole, td = _fin(a.md) ? a.md : (oh ? oh.td_ft : null), dia = _fin(a.dia_in) ? a.dia_in : (oh ? oh.dia_in : null);
        if (!_fin(td)) return X.fail('NO_DEPTH', 'Say how deep the open hole goes, for example: open hole 8-1/2" to 3300 m.');
        if (a.z) X.say('note', a.z.how === 'listed' ? 'The hole size ' + a.z.typed + ' was read in inches.' : 'No unit was given: the hole size ' + a.z.typed + ' is read in ' + (a.z.unit === 'mm' ? 'millimetres' : 'inches') + '.');
        var shoe = X.S.depths(X.W).deepestShoe;
        if (_fin(shoe) && td < shoe - EPS) return X.fail('OUT_OF_RANGE', 'The open hole ends at ' + X.F.depth(td) + ', above the deepest shoe (' + X.F.depth(shoe) + ').');
        X.say('do', 'Open hole' + (_fin(dia) ? ' ' + _szSay(X.F, X.env, dia) : '') + ' down to ' + X.F.depth(td) + (_fin(shoe) ? ', below the shoe at ' + X.F.depth(shoe) : '') + '.');
        return X.run(X.S.op.setOpenHole(X.W, { dia_in: dia, td_ft: td }));
    };
    EXEC.td = function (X, a) {
        var oh = X.W.openHole, shoe = X.S.depths(X.W).deepestShoe;
        if (_fin(shoe) && a.md < shoe - EPS) return X.fail('OUT_OF_RANGE', 'TD ' + X.F.depth(a.md) + ' is above the deepest shoe (' + X.F.depth(shoe) + ').');
        X.say('do', 'Set the total depth to ' + X.F.depth(a.md) + (oh ? ' (it was at ' + X.F.depth(oh.td_ft) + ')' : '') + '.');
        return X.run(X.S.op.setOpenHole(X.W, { dia_in: oh ? oh.dia_in : null, td_ft: a.md }));
    };
    function _tocIn(X, s, md) {      // a cement top lies between the top and the shoe of its string
        var F = X.F;
        if (!s.rows.length || (md >= s.top_ft - EPS && md <= _bottom(s) + EPS)) return true;
        return X.fail('OUT_OF_RANGE', 'A cement top at ' + F.depth(md) + (md < s.top_ft ? ' is above the top of ' + s.name + ' (' + F.depth(s.top_ft) + ').' : ' is below the shoe of ' + s.name + ' (' + F.depth(_bottom(s)) + ').'));
    }
    EXEC.toc = function (X, a0) {
        var s = null, W = X.W, a = a0.surf ? Object.assign({}, a0, { md: _surfDepth(W) }) : a0;
        if (a.str) { s = _resolveString(X, a.str); if (!s) return false; if (s.role !== 'casing') return X.fail('BAD_KIND', s.name + ' is not a casing string: a cement top belongs to casing.'); }
        else {
            var c = X.cur ? _string(W, X.cur) : null;
            if (c && c.role === 'casing' && (!c.rows.length || (a.md >= c.top_ft - EPS && a.md <= _bottom(c) + EPS))) s = c;
            else {
                var cov = (W.strings || []).filter(function (x) { return x.role === 'casing' && x.rows.length && a.md >= x.top_ft - EPS && a.md <= _bottom(x) + EPS; });
                cov.sort(function (p, q) { return (_fin(p.pipe.od_in) ? p.pipe.od_in : 99) - (_fin(q.pipe.od_in) ? q.pipe.od_in : 99); });
                s = cov[0] || null; var others = cov;
            }
        }
        if (!s && a.surf) { var c0 = (W.strings || []).filter(function (x) { return x.role === 'casing' && x.rows.length; }); s = c0[c0.length - 1] || null; }
        // no string in the line, and more than one that it could be: the choice is said and confirmed
        var alt = !s || a.str || (c && c === s) ? [] : (a.surf ? (W.strings || []).filter(function (x) { return x.role === 'casing' && x.rows.length; }) : others || []).filter(function (x) { return x !== s; }), sz = function (x) { return (_fin(_odOf(x)) ? X.F.sizeName(_odOf(x)) + ' ' : '') + x.name; };
        if (alt.length) X.ask('No string is named: this is taken for ' + sz(s) + '. For another one write, for example: cement top ' + (a.surf ? 'to surface' : _dTxt(a.md, _metric(X.env))) + ' on ' + alt[0].name.toLowerCase() + '. Press Enter again to go ahead.');
        if (s && a.surf) a.md = _surfToc(X, s.top_ft, s.name);
        if (!s) return X.fail('NO_TARGET', 'No casing string reaches ' + X.F.depth(a.md) + ': say which, for example: cement top 1800 m on production casing.');
        if (!_tocIn(X, s, a.md)) return false;
        X.say('do', 'Set the cement top of ' + s.name + ' to ' + X.F.depth(a.md) + '.');
        if (!X.run(X.S.op.updateString(X.W, s.id, { toc_ft: a.md }))) return false;
        X.setSel([s.id]);
        return true;
    };
    EXEC.perf = function (X, a) {
        var F = X.F, made = [], extra = {};
        if (_fin(a.spf)) extra.spf = a.spf; if (_fin(a.phase)) extra.phase = a.phase; if (a.status) extra.status = a.status;
        for (var i = 0; i < (a.opts || []).length; i++) {
            var o = a.opts[i];
            if (o.f === 'name') extra.name = String(o.v).slice(0, 80); else if (o.f === 'spf') extra.spf = o.v; else if (o.f === 'phase') extra.phase = o.v; else if (o.f === 'status') extra.status = o.v;
            else return X.fail('BAD_KIND', 'A perforation interval has no field "' + o.f + '".');
        }
        var dens = _fin(extra.spf) ? (_metric(X.env) ? ', ' + F.fmt(extra.spf / 0.3048, 0, 2) + ' shots/m' : ', ' + F.fmt(extra.spf, 0, 2) + ' spf') : '';
        for (var k = 0; k < a.ivals.length; k++) {
            var iv = a.ivals[k], spec = { top_ft: iv[0], bot_ft: iv[1] };
            Object.keys(extra).forEach(function (x) { spec[x] = extra[x]; });
            X.say('do', _clip('Perforate ' + F.depth(iv[0]) + ' to ' + F.depth(iv[1]) + dens + (_fin(extra.phase) ? ', ' + F.fmt(extra.phase, 0, 1) + '\u00b0 phasing' : '') + (extra.status && extra.status !== 'open' ? ' (' + extra.status + ')' : '') + (extra.name ? ', named ' + extra.name : '') + '.'));
            if (!X.run(X.S.op.addPerf(X.W, spec))) return false;
            made = made.concat(X.sel());
        }
        var c = X.S.casingAt(X.W, a.ivals[0][0]);
        if (!c) X.say('note', 'No casing or open hole reaches ' + F.depth(a.ivals[0][0]) + ' yet.');
        X.setSel(made);
        return true;
    };
    EXEC.form = function (X, a) {
        var spec = { name: a.name, top_ft: a.top_ft, bot_ft: a.bot_ft, rock: a.rock };
        for (var i = 0; i < (a.opts || []).length; i++) {
            var o = a.opts[i];
            if (o.f === 'rock') spec.rock = _rock(o.v) || String(o.v).slice(0, 24); else if (o.f === 'name') spec.name = String(o.v).slice(0, 80); else if (o.f === 'bottom') spec.bot_ft = o.v;
            else return X.fail('BAD_KIND', 'A formation has no field "' + o.f + '".');
        }
        X.say('do', _clip('Add the formation ' + spec.name + ' from ' + X.F.depth(spec.top_ft) + (_fin(spec.bot_ft) ? ' to ' + X.F.depth(spec.bot_ft) : '') + (spec.rock ? ' (' + _rockName(spec.rock) + ')' : '') + '.'));
        if (spec.rock && !_rock(spec.rock)) X.say('note', _q(spec.rock) + ' is not one of the rock types of the drawing: it is kept as text.');
        return X.run(X.S.op.addForm(X.W, spec, X.opt));
    };
    function _rockName(k) { var L = _L(), r = (L && Array.isArray(L.ROCKS)) ? L.ROCKS.filter(function (x) { return x.key === k; })[0] : null; return r ? r.name : k; }
    EXEC.plug = function (X, a) {
        var spec = { kind: a.kind, top_ft: a.top_ft };
        if (_fin(a.bot_ft)) spec.bot_ft = a.bot_ft;
        for (var i = 0; i < (a.opts || []).length; i++) {
            var o = a.opts[i];
            if (o.f === 'name') spec.name = String(o.v).slice(0, 80); else if (o.f === 'note') spec.note = String(o.v).slice(0, 300); else if (o.f === 'bottom') spec.bot_ft = o.v;
            else return X.fail('BAD_KIND', 'A plug has no field "' + o.f + '".');
        }
        if (a.kind === 'pbtd') {
            var pb = (X.W.plugs || []).filter(function (p) { return p.kind === 'pbtd'; });
            if (pb.length > 1) return X.fail('AMBIGUOUS', 'There are ' + pb.length + ' PBTD entries: delete one first, or set the depth of one of them.', pb.map(function (p) { return p.id; }));
            if (pb.length === 1) {
                var up = { top_ft: a.top_ft, bot_ft: _fin(spec.bot_ft) ? spec.bot_ft : null };
                if (spec.name !== undefined) up.name = spec.name; if (spec.note !== undefined) up.note = spec.note;
                X.say('do', 'Set the PBTD to ' + X.F.depth(a.top_ft) + ' (it was at ' + X.F.depth(pb[0].top_ft) + ').');
                return X.run(X.S.op.updatePlug(X.W, pb[0].id, up));
            }
            if (spec.name === undefined) spec.name = 'PBTD';
        }
        X.say('do', _clip('Add ' + (a.kind === 'pbtd' ? 'the PBTD at ' + X.F.depth(a.top_ft) : 'a ' + PLUG_SAY[a.kind] + ' ' + (_fin(spec.bot_ft) ? 'from ' + X.F.depth(a.top_ft) + ' to ' + X.F.depth(spec.bot_ft) : 'at ' + X.F.depth(a.top_ft))) + ' in the well.'));
        return X.run(X.S.op.addPlug(X.W, spec));
    };
    EXEC.mark = function (X, a) {
        var spec = { name: a.name || 'Mark', md_ft: a.md };
        for (var i = 0; i < (a.opts || []).length; i++) { var o = a.opts[i]; if (o.f === 'name') spec.name = String(o.v).slice(0, 80); else return X.fail('BAD_KIND', 'A mark has no field "' + o.f + '".'); }
        X.say('do', 'Add the mark ' + spec.name + ' at ' + X.F.depth(a.md) + '.');
        return X.run(X.S.op.addMark(X.W, spec));
    };
    EXEC.line = function (X, a) {
        var c0 = _onInject(X), q = a.ref || {}, R; if (c0) X.cur = c0.host.id;
        R = _resolve(X, q, { rows: true }); if (c0) X.cur = c0.s.id; if (!R) return false;
        if (R.kind === 'rows' && _isObj(R.s.inject)) { var hs = c0 && c0.s === R.s ? c0.host : _around(X, R.s); return X.fail('BAD_KIND', 'A line is strapped outside the tubing: it does not run along ' + R.s.name + ', the injection string. End it on a row of ' + hs.name + ', for example: control line to row 2 of ' + _strWord(X, hs) + '.', [R.s.id]); }
        if (c0 && !q.str && /^(?:rows|top|bottom)$/.test(q.t)) X.say('note', 'The row is counted on ' + c0.host.name + ', the string the line is strapped to, not on ' + c0.s.name + '.');
        if (R.kind !== 'rows' || R.idx.length !== 1) return X.fail('NO_TARGET', 'A line ends on one row: say which, for example: control line to the subsurface valve.');
        var kind = a.kind || 'hyd', e = X.L.entry(R.s.rows[R.idx[0]].kind);
        if (!a.kind && e && e.endOfLine) kind = e.endOfLine;
        var spec = { kind: kind, sid: R.s.id, toRow: R.ids[0], side: a.side || 'L', name: a.name || '' };
        for (var i = 0; i < (a.opts || []).length; i++) {
            var o = a.opts[i];
            if (o.f === 'name') spec.name = String(o.v).slice(0, 80); else if (o.f === 'side') spec.side = o.v; else if (o.f === 'clamp') spec.clamp = o.v; else if (o.f === 'ch') spec.ch = o.v;
            else return X.fail('BAD_KIND', 'A line has no field "' + o.f + '".');
        }
        ['od_in', 'id_in', 'set_psi'].forEach(function (k) { if (_fin(a[k])) spec[k] = a[k]; });
        var size = (_fin(a.od_in) ? ' of ' + _szSay(X.F, X.env, a.od_in) : '') + (_fin(a.id_in) ? ', ID ' + X.F.dia(a.id_in) + ',' : '');
        if (a.bore && a.bore.odd) X.ask(a.bore.odd);
        if (a.psiOdd) _psiAsk(X, a.psiOdd, a.set_psi);
        if (a.psiUnit) X.say('note', 'No unit was given: the valve setting is read in ' + (UNIT_SAY[a.psiUnit] || a.psiUnit) + '.');
        if (!a.said && !a.kind) X.say('note', 'A line without a kind is taken as ' + (kind === 'hyd' ? 'a hydraulic control line' : (/^[aeiou]/i.test(LINE_NAME[kind]) ? 'an ' : 'a ') + LINE_NAME[kind]) + (e && e.endOfLine ? ' (the kind ' + e.name + ' takes)' : '') + '.');
        X.say('do', _clip('Add ' + (spec.name ? spec.name + ' (' + LINE_NAME[kind] + ')' : (/^[aeiou]/i.test(LINE_NAME[kind]) ? 'an ' : 'a ') + LINE_NAME[kind]) + size + ' from the surface down to ' + R.label + ' on ' + R.s.name + ', on the ' + (spec.side === 'R' ? 'right' : 'left') + (_fin(a.set_psi) ? ', with a valve that opens at ' + _pressText(X.F, a.set_psi) : '') + '.'));
        if (e && e.endOfLine && e.endOfLine !== kind) X.say('note', e.name + ' usually takes ' + (/^[aeiou]/i.test(LINE_NAME[e.endOfLine]) ? 'an ' : 'a ') + LINE_NAME[e.endOfLine] + '.');
        return X.run(X.S.op.addLine(X.W, spec));
    };
    // rows by reference
    function _rowsOnly(X, R, what) {
        if (!R) return false;
        if (R.kind !== 'rows') { X.fail('NO_TARGET', 'Say a row to ' + what + ', for example: the packer, or row 3.'); return false; }
        return true;
    }
    EXEC.deleteRows = function (X, a) {
        var s = _target(X, null); if (!s) return false;
        var ids = [], names = [], nums = Array.isArray(a.rows) ? a.rows : [];
        for (var k = 0; k < nums.length; k++) {
            var n = nums[k];
            if (!(typeof n === 'number' && n === Math.floor(n) && n >= 1 && n <= s.rows.length)) return X.fail('OUT_OF_RANGE', 'There is no row ' + n + ': ' + s.name + ' has ' + s.rows.length + (s.rows.length === 1 ? ' row.' : ' rows.'));
            ids.push(s.rows[n - 1].id); names.push(s.rows[n - 1].name);
        }
        // what moves is said by the engine's notes, in either mode (plan v2: in Keep depths a run below takes up the length)
        X.say('do', _clip(ids.length === 1 ? 'Delete row ' + nums[0] + ' (' + names[0] + ') of ' + s.name + '.' : 'Delete ' + ids.length + ' rows of ' + s.name + ' (' + names.slice(0, 4).join(', ') + (names.length > 4 ? ' \u2026' : '') + ').'));
        return X.run(X.S.op.deleteRows(X.W, s.id, ids, X.opt));
    };
    EXEC.moveRow = function (X, a) {
        var s = _target(X, null); if (!s) return false;
        var n = a.row;
        if (!(typeof n === 'number' && n === Math.floor(n) && n >= 1 && n <= s.rows.length)) return X.fail('OUT_OF_RANGE', 'There is no row ' + n + ': ' + s.name + ' has ' + s.rows.length + (s.rows.length === 1 ? ' row.' : ' rows.'));
        var r = s.rows[n - 1];
        if (_isHang(X, s, n - 1)) return _innerSet(X, s, { f: 'top', v: a.md });
        X.say('do', _clip('Move row ' + n + ' (' + r.name + ') of ' + s.name + ' to ' + X.F.depth(a.md) + '.'));
        return _moveTo(X, s, n - 1, a.md, _rowsOf(X, s)[n - 1].top);
    };
    EXEC.delRef = function (X, a) {
        var groups = [], other = [], refs = (a.refs || []).slice(), gone = {}, went = [], k, R;
        // a string named in the line goes first, with its rows; the other names are looked for on the strings that stay
        if (refs.length > 1 && _hosted(X.W).length) {
            refs.forEach(function (q) { var st = q.t === 'name' && !q.str && (q.ord === null || q.ord === undefined) && !_fin(q.at_ft) ? _resolveStringQuiet(X, q.text) : (q.t === 'string' && q.n ? (X.W.strings || [])[q.n - 1] : null); if (st) gone[st.id] = 1; });
        }
        function hangs(r) { return r.kind === 'hangpack' || r.kind === 'hangslip'; }
        // the rows a name means on the strings that go (or on those that stay): the best match, {s, rows, rank, weak}. weak = only the hang-off of a string inside,
        // for a name that does not say so: "the packer" is that one only when there is no other packer
        function side(q, go) {
            var best = null;
            (X.W.strings || []).forEach(function (s) {
                if (!!gone[s.id] !== go) return;
                var m = _matchRows(X, s, q.text), D = _rowsOf(X, s), rows = m.rows.filter(function (i) { return !_fin(q.at_ft) || (D[i].top <= q.at_ft + AT_TOL && D[i].bot >= q.at_ft - AT_TOL); });
                if (!rows.length) return;
                var h = { s: s, rows: rows, rank: { exact: 3, prefix: 2, fuzzy: 1 }[m.how], weak: !/hang/i.test(q.text) && rows.every(function (i) { return hangs(s.rows[i]); }) };
                if (!best || (best.weak && !h.weak) || (best.weak === h.weak && h.rank > best.rank)) best = h;
            });
            return best;
        }
        function goes(s, rows) { went.push(_clip((rows.length === 1 ? _rowName(s, rows[0]) + ' goes with ' : _plural(rows.length, 'row', 'rows') + ' go with ') + s.name + '.')); }
        for (k = 0; k < refs.length; k++) {
            var c0 = X.cur, W0 = X.W, q0 = refs[k], code = q0.t === 'name' && !q0.str && Object.keys(gone).length ? _byCode(X, q0.text + (q0.ord > 0 ? q0.ord : '')) : null;
            if (code) R = _rowsRef(X, code.s, [code.i], null);              // LN2 is one row of the well as it is now, whatever goes
            else if (q0.t === 'name' && !q0.str && Object.keys(gone).length && !_resolveStringQuiet(X, q0.text)) {
                // a name that a string of this line has too: its row goes with it; the same item on a string that stays is a question
                var hg = side(q0, true), hs = side(q0, false);
                if (hg && (!hs || (hs.weak && !hg.weak) || (hs.weak === hg.weak && hg.rank > hs.rank))) { goes(hg.s, hg.rows); continue; }
                if (hg && hs.weak === hg.weak && hg.rank === hs.rank && q0.all) goes(hg.s, hg.rows);      // "all nipples": those that go, and those of the other string
                else if (hg && hs.weak === hg.weak && hg.rank === hs.rank)
                    return X.fail('AMBIGUOUS', _clip('Which ' + q0.text + ': the one of ' + hg.s.name + ' goes with it, and ' + hs.s.name + ' has one too (' + _rowName(hs.s, hs.rows[0]) + '). For that one write: the ' + q0.text + ' on ' + _strWord(X, hs.s) + '. Else leave ' + _q(q0.text) + ' out.'), hg.rows.map(function (i) { return hg.s.rows[i].id; }).concat(hs.rows.map(function (i) { return hs.s.rows[i].id; })));
                X.W = Object.assign({}, W0, { strings: W0.strings.filter(function (x) { return !gone[x.id]; }) }); if (gone[c0]) X.cur = null;
                R = _resolve(X, q0, { rows: true, many: true, strings: true }); X.W = W0; X.cur = c0;
            } else R = _resolve(X, q0, { rows: true, many: true, strings: true });
            if (!R) return false;
            if (R.kind === 'rows' && gone[R.s.id]) { goes(R.s, R.idx); continue; }                // a row of a string that goes with it
            if (R.kind === 'rows') { var g = groups.filter(function (x) { return x.s.id === R.s.id; })[0]; if (!g) { g = { s: R.s, ids: [], names: [] }; groups.push(g); } R.ids.forEach(function (id, j) { if (g.ids.indexOf(id) === -1) { g.ids.push(id); g.names.push(_rowName(R.s, R.idx[j])); } }); }
            else other.push(R);
        }
        other.sort(function (p, q) { return (q.kind === 'string' && q.s.in ? 1 : 0) - (p.kind === 'string' && p.s.in ? 1 : 0); });      // a string inside goes before the one around it
        for (k = 0; k < other.length; k++) {
            var o = other[k], op = { perfs: 'removePerf', plugs: 'removePlug', forms: 'removeForm', marks: 'removeMark', lines: 'removeLine' }[o.kind];
            if (o.kind === 'openHole') { X.say('do', 'Delete the open hole.'); if (!X.run(X.S.op.setOpenHole(X.W, null))) return false; continue; }
            if (o.kind === 'string') { var kids = _hosted(X.W).filter(function (x) { return x.in === o.s.id; }); X.say('do', _clip('Delete the string ' + o.s.name + (o.s.in ? ' inside ' + (_string(X.W, o.s.in) || {}).name : '') + ' (' + _plural(o.s.rows.length, 'row', 'rows') + ').')); if (kids.length) X.say('note', _clip('To take ' + (kids.length > 1 ? 'all of them' : 'both') + ' out write: delete the ' + o.s.name.toLowerCase() + kids.map(function (x) { return ' and the ' + x.name.toLowerCase(); }).join('') + '.')); if (!X.run(X.S.op.removeString(X.W, o.s.id))) return false; if (X.cur === o.s.id) X.cur = null; continue; }
            if (o.kind === 'depth' && o.obj) { op = { plugs: 'removePlug', forms: 'removeForm', marks: 'removeMark' }[o.obj.list]; o = { kind: o.obj.list, ids: [o.obj.id], label: o.label }; }
            if (!op) return X.fail('NO_TARGET', 'That cannot be deleted: say a row, a perforation, a plug, a formation, a mark, a line, a string or the open hole.');
            for (var j = 0; j < o.ids.length; j++) { X.say('do', _clip('Delete ' + o.label + '.')); if (!X.run(X.S.op[op](X.W, o.ids[j]))) return false; }
        }
        went.forEach(function (t) { X.say('note', t); });
        for (k = 0; k < groups.length; k++) {
            var gg = groups[k], s = _string(X.W, gg.s.id);
            X.say('do', _clip(gg.ids.length === 1 ? 'Delete ' + gg.names[0] + ' of ' + s.name + '.' : 'Delete ' + gg.ids.length + ' rows of ' + s.name + ' (' + gg.names.slice(0, 4).join(', ') + (gg.names.length > 4 ? ' \u2026' : '') + ').'));
            if (!X.run(X.S.op.deleteRows(X.W, s.id, gg.ids, X.opt))) return false;
        }
        X.setSel([]);
        return true;
    };
    function _moveEnd(X, R, a, t) {      // the shoe or the top of a casing string
        var md;
        if (_fin(a.md)) md = a.md;
        else if (_fin(a.by_ft)) md = R.top + a.by_ft;
        else if (_fin(a.places)) return X.fail('NO_DEPTH', 'Say the depth, for example: move ' + (t === 'shoe' ? 'the shoe' : 'the liner top') + ' to ' + X.F.depth(R.top) + '.');
        else { var T = _resolve(X, a.ref, { rows: true }); if (!T) return false; if (!_fin(T.top)) return X.fail('NO_TARGET', 'Say a row or a depth.'); md = a.where === 'above' ? T.top - a.dist_ft : T.bot + a.dist_ft; }
        if (!(md >= 0)) return X.fail('OUT_ABOVE', 'That would be above the surface.');
        return _casingChange(X, t === 'shoe' ? { md: md, top_ft: null } : { top_ft: md, md: null }, R.casing, null);
    }
    // the base of a formation: the one entered, else the next top (null: nothing below it)
    function _formBase(W, f) {
        if (_fin(f.bot_ft)) return f.bot_ft;
        var n = (W.forms || []).filter(function (x) { return x.top_ft > f.top_ft + EPS; }).sort(function (p, q) { return p.top_ft - q.top_ft; })[0];
        return n ? n.top_ft : null;
    }
    // "the top of X" and "the base of X" move that edge only; a neighbour that touches it keeps touching it, which is said (review chk-1)
    function _moveEdge(X, R, md) {
        var F = X.F, id = R.obj.id, f = X.W.forms.filter(function (x) { return x.id === id; })[0], isBase = R.obj.edge === 'base', base = _formBase(X.W, f), was = {};
        if (isBase ? !(md > f.top_ft + EPS) : _fin(base) && !(md < base - EPS)) return X.fail('BAD_ORDER', isBase ? 'The base of ' + f.name + ' must be below its top (' + F.depth(f.top_ft) + ').' : 'The top of ' + f.name + ' must be above its base (' + F.depth(base) + '). To move all of it say: move the formation ' + f.name + ' to ' + F.depth(md).replace(/,(?=\d{3})/g, '') + '.');
        X.W.forms.forEach(function (x) { was[x.id] = [x.top_ft, x.bot_ft]; });
        X.say('do', _clip('Move ' + R.label + ' to ' + F.depth(md) + '.' + (isBase ? ' Its top stays at ' + F.depth(f.top_ft) + '.' : (_fin(base) ? ' Its base stays at ' + F.depth(base) + '.' : ''))));
        // a base that is the next top is entered first, so that the two go on sharing it
        if (isBase && !_fin(f.bot_ft) && !X.run(X.S.op.updateForm(X.W, id, { bot_ft: base }))) return false;
        if (!X.run(X.S.op.updateForm(X.W, id, isBase ? { bot_ft: md } : { top_ft: md }))) return false;
        return _formNotes(X, was, id);
    }
    function _formNotes(X, was, id) {      // the neighbours that changed with it
        var F = X.F;
        X.W.forms.forEach(function (x) {
            var w = was[x.id]; if (x.id === id || !w) return;
            if (Math.abs(x.top_ft - w[0]) > EPS) X.say('note', _clip(x.name + ' below it now starts at ' + F.depth(x.top_ft) + '.'));
            if (_fin(x.bot_ft) && _fin(w[1]) && Math.abs(x.bot_ft - w[1]) > EPS) X.say('note', _clip(x.name + ' above it now ends at ' + F.depth(x.bot_ft) + '.'));
        });
        return true;
    }
    // a perforation interval, a plug, the PBTD, a mark, a whole formation: its top goes to the depth and its height stays
    function _moveObj(X, R, a) {
        var F = X.F, list = R.obj ? R.obj.list : R.kind, ids = R.obj ? [R.obj.id] : R.ids, md, T;
        if (ids.length !== 1) return X.fail('AMBIGUOUS', 'Say which one to move, for example by its depth: the perforation at ' + F.depth(R.top).replace(/,(?=\d{3})/g, '') + '.');
        if (_fin(a.md)) md = a.md;
        else if (_fin(a.by_ft)) md = R.top + a.by_ft;
        else if (_fin(a.places)) return X.fail('BAD_UNIT', 'Give the distance with its unit or the new depth, for example: to ' + F.depth(R.top).replace(/,(?=\d{3})/g, '') + '.');
        else { T = _resolve(X, a.ref, { rows: true }); if (!T) return false; if (!_fin(T.top)) return X.fail('NO_TARGET', 'Say a row or a depth.'); md = a.where === 'above' ? T.top - a.dist_ft - (R.bot - R.top) : T.bot + a.dist_ft; }
        if (!(md >= 0)) return X.fail('OUT_ABOVE', 'That would be above the surface.');
        if (list === 'forms' && (R.obj.edge === 'top' || R.obj.edge === 'base')) return _moveEdge(X, R, md);
        var o = (X.W[list] || []).filter(function (x) { return x.id === ids[0]; })[0], up = list === 'marks' ? { md_ft: md } : { top_ft: md };
        if (list !== 'marks' && _fin(o.bot_ft)) up.bot_ft = md + (o.bot_ft - o.top_ft);
        X.say('do', _clip('Move ' + R.label + ' to ' + F.depth(md) + (_fin(up.bot_ft) ? ' to ' + F.depth(up.bot_ft) : '') + '.'));
        var was = {}; if (list === 'forms') X.W.forms.forEach(function (x) { was[x.id] = [x.top_ft, x.bot_ft]; });
        return X.run(X.S.op[{ perfs: 'updatePerf', plugs: 'updatePlug', marks: 'updateMark', forms: 'updateForm' }[list]](X.W, ids[0], up)) && (list !== 'forms' || _formNotes(X, was, ids[0]));
    }
    // "change the perforation to 3215-3245 m": the two depths of an interval, a plug or a formation
    EXEC.setIval = function (X, a) {
        var R = _resolve(X, a.ref, { rows: true }); if (!R) return false;
        var list = R.obj ? R.obj.list : R.kind, ids = R.obj ? [R.obj.id] : R.ids, op = { perfs: 'updatePerf', plugs: 'updatePlug', forms: 'updateForm' };
        if (!_own(op, list)) return X.fail('BAD_KIND', 'Two depths are for a perforation interval, a plug or a formation. A row takes one depth, for example: move row 3 to ' + X.F.depth(a.top_ft).replace(/,(?=\d{3})/g, '') + '.');
        if (ids.length !== 1) return X.fail('AMBIGUOUS', 'There are ' + ids.length + ' intervals: say which, for example: change perforation 2 to ' + X.F.depth(a.top_ft).replace(/,(?=\d{3})/g, '') + ' to ' + X.F.depth(a.bot_ft).replace(/,(?=\d{3})/g, '') + '.');
        X.say('do', _clip('Change ' + R.label + ' to ' + X.F.depth(a.top_ft) + ' to ' + X.F.depth(a.bot_ft) + '.'));
        return X.run(X.S.op[op[list]](X.W, ids[0], { top_ft: a.top_ft, bot_ft: a.bot_ft }));
    };
    // "replace the packer with a retrievable packer": the row goes and the new item takes its depth
    EXEC.replace = function (X, a) {
        var R = _resolve(X, a.ref, { rows: true }); if (!_rowsOnly(X, R, 'replace')) return false;
        if (R.ids.length !== 1) return X.fail('AMBIGUOUS', 'Replace one row at a time.');
        var e = _entryOf(X, a.key, a.literal); if (!e) return false;
        var s = R.s, old = s.rows[R.idx[0]];
        if (_isPipe(old.kind) || e.pipe) return X.fail('BAD_KIND', 'Replace is for a tool, not for a run of pipe. Change the pipe with, for example: set weight of row ' + (R.idx[0] + 1) + ' to ' + _wtEx(X.env) + '.');
        var item = _item0(X, a, e); if (!item) return false;
        _sizeSaid(X, a, e); (a.notes || []).forEach(function (n) { X.say('note', n); }); _optNotes(X, a.opts);
        if (a.how === 'fuzzy') X.ask('Did you mean ' + e.name + ' for ' + _q(a.typed) + '? Press Enter again to confirm.');
        _nippleAsk(X, a, item);
        X.say('do', _clip('Replace ' + R.label + ' of ' + s.name + ' with ' + e.name + ' at ' + X.F.depth(R.top) + '. Its serial number, sizes and notes are not carried over.'));
        _roleHint(X, e, s, true);
        if (!X.run(X.S.op.deleteRows(X.W, s.id, [old.id], X.opt))) return false;
        X.placing = true;
        var ok = X.run(X.S.op.placeAt(X.W, s.id, item, R.top, X.opt));
        X.placing = false;
        return ok;
    };
    function _refSay(r) {      // a reference as words to type again; '' for one that has no short words
        if (r.t === 'rows' && r.ns && !r.str) return r.ns.length === 1 ? 'row ' + r.ns[0] : (r.ns[r.ns.length - 1] - r.ns[0] === r.ns.length - 1 ? 'rows ' + r.ns[0] + '-' + r.ns[r.ns.length - 1] : '');
        return r.t === 'name' && r.text && !r.str && r.at_ft === undefined ? (r.all ? r.text : 'the ' + r.text) + (r.ord > 0 ? ' ' + r.ord : '') : '';
    }
    EXEC.moveRef = function (X, a) {
        if ((a.refs || []).length !== 1) return X.fail('NO_TARGET', 'Move one thing at a time, with a semicolon between: ' + ((_fin(a.by_ft) || _fin(a.places)) && a.refs.every(function (r) { return !!_refSay(r); }) ? a.refs.map(function (r) { var up = _fin(a.by_ft) ? a.by_ft < 0 : a.places < 0; return 'move ' + _refSay(r) + (up ? ' up ' : ' down ') + (_fin(a.by_ft) ? _plainDepth(X, Math.abs(a.by_ft)) : _plural(Math.abs(a.places), 'row', 'rows')); }).join('; ') : 'move the packer up 1 row; move the nipple up 1 row') + '. Rows next to each other can move together: rows 3-4 up 1 row.');
        if (!_innerMoved(X, a.refs[0])) return false;
        // the base of a layer that has none yet, and no layer below it: the depth is its base (flow2-1)
        var rf = a.refs[0], lf = rf.t === 'form' && rf.edge === 'base' && _fin(a.md) ? X.W.forms.filter(function (f) { return String(f.name).toLowerCase() === String(rf.name).toLowerCase(); }) : [];
        if (lf.length === 1 && _formBase(X.W, lf[0]) === null) { X.say('do', _clip('Set the base of ' + lf[0].name + ' to ' + X.F.depth(a.md) + '. Its top stays at ' + X.F.depth(lf[0].top_ft) + '.')); return X.run(X.S.op.updateForm(X.W, lf[0].id, { bot_ft: a.md })); }
        var R = _resolve(X, a.refs[0], { rows: true, many: _fin(a.places) });
        if (R && a.where && a.dist_ft > EPS) { var Rt = _resolve(X, a.ref, { rows: !(a.ref && (a.ref.t === 'top' || a.ref.t === 'bottom')) }); if (!Rt || _atSide(X, a, Rt)) return false; }
        if (R && R.casing) return _moveEnd(X, R, a, a.refs[0].t);
        if (R && (R.kind === 'perfs' || R.kind === 'plugs' || (R.kind === 'depth' && R.obj))) return _moveObj(X, R, a);
        if (!_rowsOnly(X, R, 'move')) return false;
        var s = R.s, F = X.F, q0 = a.refs[0], whole = q0.t === 'top' || q0.t === 'bottom' ? q0.t : (R.idx.indexOf(0) !== -1 && _isHang(X, s, 0) ? 'top' : null);
        if (whole && _fin(a.places)) return X.fail('BAD_KIND', whole === 'top' && q0.t !== 'top' ? R.label + ' holds ' + s.name + ', so it is its first row. To hang the string at another depth write: set top of ' + _strWord(X, s) + ' to a depth.' : 'Give a depth or a distance with its unit, for example: move the ' + whole + ' of ' + _strWord(X, s) + (a.places < 0 ? ' up ' : ' down ') + X.F.len(_metric(X.env) ? 10 / 0.3048 : 30) + '.');
        if (_fin(a.places)) {
            var mv = X.S.op.moveBy(X.W, s.id, R.ids, a.places), now = null;
            if (mv.ok) mv.M.strings.forEach(function (q) { if (q.id === s.id) q.rows.forEach(function (r, j) { if (r.id === R.ids[0]) now = { i: j, top: X.S.depths(mv.M).byString[q.id].rows[j].top }; }); });
            // the engine stops at the end of the string: that is said, not taken for the number typed
            var room = a.places < 0 ? R.idx[0] : s.rows.length - 1 - R.idx[R.idx.length - 1];
            if (now && Math.abs(a.places) > 1 && room < Math.abs(a.places))
                return X.fail('OUT_OF_RANGE', R.label + ' can move ' + _plural(room, 'row', 'rows') + ' ' + (a.places < 0 ? 'up' : 'down') + ' at most. For a distance write its unit, for example: move row ' + (R.idx[0] + 1) + (a.places < 0 ? ' up ' : ' down ') + Math.abs(a.places) + (_metric(X.env) ? ' m' : ' ft') + '.');
            // "move row 6 up 5": rows, or feet?
            if (a.bare) X.ask(_clip('Is that ' + _plural(Math.abs(a.places), 'row', 'rows') + '? For a distance write: move ' + (_refSay(q0) || 'row ' + (R.idx[0] + 1)) + (a.places < 0 ? ' up ' : ' down ') + Math.abs(a.places) + (_metric(X.env) ? ' m' : ' ft') + '. Press Enter again to move it by rows.'));
            X.say('do', _clip('Move ' + R.label + ' ' + (a.places < 0 ? 'up' : 'down') + ' ' + _plural(Math.abs(a.places), 'row', 'rows') + ' in ' + s.name + (now && Math.abs(now.top - R.top) > EPS ? ': its top goes from ' + F.depth(R.top) + ' to ' + F.depth(now.top) : '') + '.'));
            return X.run(mv);
        }
        if (R.ids.length !== 1) return X.fail('NO_TARGET', 'A depth is for one row: name one row.');
        var r = s.rows[R.idx[0]], md;
        if (_fin(a.md)) md = a.md;
        else if (_fin(a.by_ft)) md = R.top + a.by_ft;
        else {
            var T = _resolve(X, a.ref, { rows: !(a.ref && (a.ref.t === 'top' || a.ref.t === 'bottom')) }); if (!T) return false;
            if (T.kind === 'rows' && T.s.id !== s.id) return X.fail('NO_TARGET', T.label + ' is on ' + T.s.name + ', not on ' + s.name + '.');
            // the gap rule of placement: above = the row's bottom that far above the other one's top; below = its top that far below the other one's
            // bottom (a move keeps the depths of the other rows: the row leaves its place, its length goes to a run next to the gap)
            md = a.where === 'above' ? T.top - a.dist_ft - r.len_ft : T.bot + a.dist_ft;
        }
        if (whole) {      // the string itself: its top (the end stays) or its end (what ends it stays together)
            if (whole === 'bottom' && _fin(a.by_ft)) md = _bottom(s) + a.by_ft; else if (whole === 'bottom' && !_fin(a.md)) md += r.len_ft;
            if (!(md >= 0)) return X.fail('OUT_ABOVE', 'That would be above the surface.');
            return s.in || _left(s) || whole !== q0.t ? _innerSet(X, s, { f: whole, v: md }) : _setOne(X, { kind: 'string', s: s }, { f: whole, v: md });
        }
        // a depth that only the other string of the pair has, and a name that is on both: which one is meant is asked
        if (q0.t === 'name' && !q0.str && _hosted(X.W).length && (md > _bottom(s) + EPS || md < s.top_ft - EPS)) {
            var oth = (X.W.strings || []).filter(function (x) { return (x.id === s.in || x.in === s.id) && md >= x.top_ft - EPS && md <= _bottom(x) + EPS && _matchRows(X, x, q0.text).how === 'exact'; })[0];
            if (oth && !_byCode(X, q0.text + (q0.ord > 0 ? q0.ord : ''))) return X.fail('AMBIGUOUS', F.depth(md) + ' is a depth of ' + oth.name + ' only, and ' + R.label + ' is on ' + s.name + '. Say which is meant: the ' + q0.text + ' on ' + _strWord(X, oth) + ', or the ' + q0.text + ' on ' + _strWord(X, s) + '.', [r.id]);
        }
        X.say('do', _clip('Move ' + R.label + ' of ' + s.name + ' to ' + F.depth(md) + (_fin(a.by_ft) ? ' (' + F.len(Math.abs(a.by_ft)) + ' ' + (a.by_ft < 0 ? 'up' : 'down') + ' from ' + F.depth(R.top) + ')' : ' (it was at ' + F.depth(R.top) + ')') + '.'));
        if (md < s.top_ft - EPS) return X.fail('OUT_ABOVE', 'That would be above the top of ' + s.name + ' (' + F.depth(s.top_ft) + ').');
        return _moveTo(X, s, R.idx[0], md, R.top);
    };
    // an item that ends the string and goes up takes the end of the string with it: moved alone it would leave bare pipe below it (flow2-6)
    function _moveTo(X, s, i, md, top) {
        var r = s.rows[i], res = X.S.moveItem(X.W, s.id, r.id, md, X.opt), t = res.ok ? _string(res.M, s.id) : null;
        if (t && md < top - EPS && i === s.rows.length - 1 && _bottom(t) < _bottom(s) - EPS) X.say('note', 'It ends ' + s.name + ', so the bottom of the string goes up with it, to ' + X.F.depth(_bottom(t)) + '.');
        return X.run(res);
    }
    EXEC.dup = function (X, a) {
        var all = [];
        for (var k = 0; k < (a.refs || []).length; k++) {
            var R = _resolve(X, a.refs[k], { rows: true, many: true }); if (!_rowsOnly(X, R, 'copy')) return false;
            X.say('do', _clip('Duplicate ' + R.label + (R.ids.length === 1 ? _ofS(X, R.s) : '') + (R.ids.length === 1 ? ' (the copy goes in below it).' : ' (each copy goes in below its row).')));
            if (!X.run(X.S.op.duplicate(X.W, R.s.id, R.ids, X.opt))) return false;
            all = all.concat(X.sel());
        }
        X.placed = X.placed.concat(all);
        return true;
    };
    EXEC.select = function (X, a) {
        var ids = [];
        for (var k = 0; k < (a.refs || []).length; k++) {
            var R = _resolve(X, a.refs[k], { rows: true, many: true, strings: true }); if (!R) return false;
            if (R.kind === 'rows' || R.kind === 'perfs' || R.kind === 'plugs' || R.kind === 'lines') ids = ids.concat(R.ids);
            else if (R.kind === 'string') ids.push(R.s.id);
            else if (R.obj) ids.push(R.obj.id);
            else return X.fail('NO_TARGET', 'That cannot be selected: say a row, for example: the packer.');
            X.say('do', _clip('Select ' + R.label + (R.kind === 'rows' && R.ids.length === 1 ? _ofS(X, R.s) : '') + '.'));
        }
        X.setSel(ids);
        if (X.n > 1) return true;      // in a longer entry: the rows the next commands work on
        var pc = Array.isArray(X.env.pageCmds) ? X.env.pageCmds : [];
        if (pc.indexOf('select') === -1) return X.fail('UNKNOWN_VERB', 'The command box cannot select here: click the row in the drawing or the tally.');
        X.page = 'select'; X.pageArg = { ids: ids.slice() };
        return true;
    };
    EXEC.group = function (X, a) {
        var sid = null, ids = [];
        for (var k = 0; k < (a.refs || []).length; k++) {
            var R = _resolve(X, a.refs[k], { rows: true, many: true }); if (!_rowsOnly(X, R, 'group')) return false;
            if (sid && sid !== R.s.id) return X.fail('NO_TARGET', 'A group is on one string.');
            sid = R.s.id; ids = ids.concat(R.ids);
        }
        X.say('do', 'Group ' + _plural(ids.length, 'row', 'rows') + (a.tag ? ' as ' + a.tag : '') + '.');
        return X.run(X.S.op.group(X.W, sid, ids, a.tag || ''));
    };
    EXEC.ungroup = function (X, a) {
        var s = _target(X, null); if (!s) return false;
        if (!s.rows.some(function (r) { return r.grp === a.tag; })) {
            var other = (X.W.strings || []).filter(function (x) { return x.rows.some(function (r) { return r.grp === a.tag; }); });
            if (other.length === 1) s = other[0]; else return X.fail('NO_TARGET', 'There is no group ' + _q(a.tag) + (other.length ? ' on one string only' : '') + '.');
        }
        X.say('do', 'Ungroup ' + a.tag + ' on ' + s.name + '.');
        return X.run(X.S.op.ungroup(X.W, s.id, a.tag));
    };
    // setters on rows, strings and the depth lists
    var SET_SAY = { len: 'length', od: 'OD', id: 'ID', sealBore: 'seal bore', size: 'size', hole: 'hole size', wt: 'weight', rating: 'rating', grade: 'grade', conn: 'connection', topEnd: 'top end',
                    botEnd: 'bottom end', material: 'material', equip: 'equipment type', partNo: 'part number', serial: 'serial number', pen: 'feed-throughs', profile: 'profile', state: 'state', label: 'label',
                    note: 'note', grp: 'group', barrier: 'barrier', name: 'name', jt: 'joint length', joints: 'joints', depth: 'depth', top: 'top', bottom: 'bottom', toc: 'cement top',
                    spf: 'shot density', phase: 'phasing', status: 'status', rock: 'rock', side: 'side', clamp: 'clamps', ch: 'channels' };
    function _valText(X, f, v) {
        var F = X.F;
        if (f === 'len' || f === 'jt') return F.len(v);
        if (f === 'od' || f === 'id' || f === 'sealBore' || f === 'size' || f === 'hole') return _szSay(F, X.env, v);
        if (f === 'wt') return _wtText(F, v);
        if (f === 'rating') return _pressText(F, v);
        if (f === 'depth' || f === 'top' || f === 'bottom' || f === 'toc') return F.depth(v);
        if (f === 'joints') return Array.isArray(v) ? _plural(v.length, 'measured joint', 'measured joints') : _plural(v, 'joint', 'joints');
        if (f === 'barrier') return v === 'P' ? 'primary' : (v === 'S' ? 'secondary' : 'none');
        if (f === 'side') return v === 'R' ? 'right' : 'left';
        if (f === 'spf') return _metric(X.env) ? F.fmt(v / 0.3048, 0, 2) + ' shots/m' : F.fmt(v, 0, 2) + ' spf';
        if (f === 'phase') return F.fmt(v, 0, 1) + '\u00b0';
        return _q(String(v), 60);
    }
    EXEC.set = function (X, a) {
        var targets = [];
        if (a.the) {
            var tw = String(a.v).split(' '), c0 = X.cur ? _string(X.W, X.cur) : _firstTubing(X.W), n0, hitS = null;
            for (n0 = Math.min(tw.length - 1, 5); n0 >= 2 && !hitS; n0--) {
                var ph = tw.slice(1, n0).join(' ');
                (c0 ? [c0].concat((X.W.strings || []).filter(function (s) { return s !== c0; })) : X.W.strings || []).forEach(function (s) { var mr = _matchRows(X, s, ph); if (!hitS && mr.rows.length && mr.how === 'exact') hitS = { ph: ph, rest: tw.slice(n0).join(' ') }; });
            }
            if (hitS) return X.fail('AMBIGUOUS', _clip('Which is meant? To set the ' + (SET_SAY[a.f] || a.f) + ' of the ' + hitS.ph + ' say: set ' + (SET_SAY[a.f] || a.f) + ' of the ' + hitS.ph + ' to ' + hitS.rest + '. To give the selected row that whole text, put it in quotes.'));
        }
        if (a.refs) {
            for (var k = 0; k < a.refs.length; k++) { var R = _resolve(X, a.refs[k], { rows: true, many: true, strings: true }); if (!R) return false; targets.push(R); }
        } else {
            var ids = X.sel().slice(), seen = {};
            if (!ids.length) return X.fail('NO_TARGET', 'Nothing is selected: say which, for example: set ' + (SET_SAY[a.f] || a.f) + ' of row 3 to ' + (_exValue(a.f, X.env) ? _exValue(a.f, X.env).split(' ').slice(1).join(' ') : '…') + '.');
            ids.forEach(function (id) {
                var f = X.S.find(X.W, id); if (!f) return;
                if (f.type === 'row') { if (!seen[f.sid]) { seen[f.sid] = { kind: 'rows', s: _string(X.W, f.sid), idx: [], ids: [] }; targets.push(seen[f.sid]); } seen[f.sid].idx.push(f.i); seen[f.sid].ids.push(id); }
                else { var o = _objRef({ fail: function () {} }, f); if (o) targets.push(o); }
            });
            targets.forEach(function (t) { if (t.kind === 'rows') t.label = t.ids.length === 1 ? _rowName(t.s, t.idx[0]) : _plural(t.ids.length, 'row', 'rows') + ' of ' + t.s.name; });
            if (!targets.length) return X.fail('NO_TARGET', 'Nothing is selected.');
        }
        if (a.assumed) { /* said once for the entry by plan() */ }
        if (a.z) X.say('note', a.z.how === 'listed' ? 'The number ' + a.z.typed + ' was read as ' + X.F.sizeName(a.v) + ', a pipe size of the pipe table.' : 'No unit was given: the ' + (SET_SAY[a.f] || a.f) + ' ' + a.z.typed + ' is read in ' + (a.z.unit === 'mm' ? 'millimetres' : 'inches') + '.');
        if (a.f === 'grade' && a.v && _gradeTbl() && !_grade(a.v)) X.say('note', _q(a.v) + ' is not in the grade table: it is kept as text, with no rating.');
        var touched = [];
        for (var t = 0; t < targets.length; t++) { if (!_setOne(X, targets[t], a)) return false; touched = touched.concat(X.sel()); }
        X.setSel(touched.filter(function (id, n) { return touched.indexOf(id) === n; }));
        return true;
    };
    // the fields of a string inside another one that its own rules read: top, end, size, inside diameter, weight -> true | false | null (any other field)
    function _innerSet(X, st, a) {
        var f = a.f, v = a.v, b = { what: _innerWord(st.name) === 'coiled' ? 'coiled tubing' : 'velocity string', typed: st.name, host: null, size_in: null, wt_ppf: null, grade: null, top_ft: null, md: null, opts: [], assumed: null }, o = {};
        if (f === 'depth') return X.fail('AMBIGUOUS', st.name + ' has a top (' + X.F.depth(st.top_ft) + ') and an end (' + X.F.depth(_bottom(st)) + '): say set top of ' + st.name.toLowerCase() + ' to \u2026, or set bottom of ' + st.name.toLowerCase() + ' to \u2026.');
        if (f === 'top') b.top_ft = v; else if (f === 'bottom') b.md = v; else if (f === 'od' || f === 'size') b.size_in = v; else if (f === 'id') { var w = _idTooWide(X, v, st.pipe.od_in); if (w) return X.fail('BAD_LEN', w); if (_isObj(st.inject) && _fin(st.pipe.od_in) && v <= 0.4 * st.pipe.od_in) X.ask('Is ' + X.F.dia(v) + ' the inside diameter of ' + st.name + ', or its wall? Its size is ' + X.F.dia(st.pipe.od_in) + '. Press Enter again if it is right.'); o.id = v; } else if (f === 'wt') b.wt_ppf = v; else return null;
        if ((f === 'od' || f === 'size') && st.pipe.kind === 'ct') o.pipe = 'ct';
        if (o.id) b.opts = [{ f: 'id', v: v }];
        return _innerChange(X, b, o, st, null);
    }
    function _setOne(X, T, a) {
        var f = a.f, v = a.v, W = X.W, S = X.S, F = X.F, word = SET_SAY[f] || f;
        if (T.kind === 'rows') {
            var s = _string(W, T.s.id);
            for (var k = 0; k < T.ids.length; k++) {
                var i = -1; s.rows.forEach(function (r, j) { if (r.id === T.ids[k]) i = j; });
                if (i < 0) return X.fail('NO_ROW', 'That row is gone.');
                var r = s.rows[i], e = X.L.entry(r.kind), patch = {}, label = _rowName(s, i);
                if (f === 'depth' || f === 'top' || f === 'bottom') {
                    var D = _rowsOf(X, s)[i], md = f === 'bottom' ? v - r.len_ft : v;
                    if (_isHang(X, s, i)) { if (!_innerSet(X, s, { f: 'top', v: md })) return false; s = _string(X.W, s.id); continue; }
                    if (_free(r) || _isPipe(r.kind)) return X.fail('BAD_KIND', label + ' is a run of pipe: it fills the space between other rows and has no depth of its own. Change its length instead.');
                    X.say('do', _clip('Move ' + label + ' of ' + s.name + ' to ' + F.depth(md) + ' (it was at ' + F.depth(D.top) + ').'));
                    if (!_moveTo(X, s, i, md, D.top)) return false;
                    s = _string(X.W, s.id);
                    continue;
                }
                if (f === 'hole' || f === 'toc' || f === 'spf' || f === 'phase' || f === 'status' || f === 'rock' || f === 'side' || f === 'clamp' || f === 'ch') return X.fail('BAD_KIND', 'A row has no ' + word + '.');
                if (f === 'profile') { if (!e || e.pipe) return X.fail('BAD_KIND', 'A run of pipe has no profile.'); patch.opts = Object.assign({}, r.opts || {}, { profile: String(v).slice(0, 24) }); if (!v) delete patch.opts.profile; var pn = PROF.exec(String(r.name || '')); _profAsk(X, label, r.kind, v, pn ? pn[1].toUpperCase() : null, 'replace row ' + (i + 1) + ' with no-go nipple, profile '); }
                else if (f === 'size') { if (e && e.pipe) patch.od_in = v; else patch.opts = Object.assign({}, r.opts || {}, { size_in: v }); }
                else if (f === 'joints') { if (a.count || !Array.isArray(v)) { if (!_isPipe(r.kind)) return X.fail('BAD_KIND', label + ' is not a run of pipe: it has no joints.'); patch.count = v; } else { if (!_isPipe(r.kind)) return X.fail('BAD_KIND', label + ' is not a run of pipe.'); patch.lens_ft = v.slice(); } }
                else if (f === 'len') { patch.len_ft = v; if (a.approx) patch.lenNom = true; }
                else if (f === 'id' && r.kind === 'nogo') { patch.id_in = v; if (_fin(v)) _nogoAsk(X, label, { sealBore_in: r.sealBore_in, id_in: v }); }
                else if (f === 'sealBore' && r.kind === 'nogo') { patch.sealBore_in = v; _nogoAsk(X, label, { sealBore_in: v, id_in: r.id_in }); }
                else if (f === 'barrier') patch.barrier = v || null;
                else patch[ROW_KEY[f]] = v;
                if (_isPipe(r.kind) && (f === 'od' || f === 'size' || f === 'wt')) { var fr = _follow(X, r, patch, s.role); patch = fr.pipe; if (fr.note) X.say('note', fr.note); }      // a run of pipe: the rule of the string
                var ir = _isPipe(r.kind) && f === 'id' ? _idTooWide(X, v, r.od_in) : null; if (ir) return X.fail('BAD_LEN', ir);
                X.say('do', _clip('Set the ' + word + ' of ' + label + _ofS(X, s) + ' to ' + _valText(X, f, v) + (f === 'len' && a.approx ? ' (a placeholder)' : '') + '.'));
                if (!X.run(S.op.updateRow(X.W, s.id, r.id, patch, X.opt))) return false;
                s = _string(X.W, s.id);
            }
            return true;
        }
        if (T.kind === 'string') {
            var st = T.s, p = {};
            if (st.in || _left(st)) { var ri = _innerSet(X, st, a); if (ri !== null) return ri; }
            if (f === 'name') {
                p.name = String(v).slice(0, 80);
                if (_hosted(W).length && _nameUsed(X, p.name, st)) return false;
            }
            else if (f === 'top' || f === 'depth') {
                var b0 = _bottom(st), keep = st.role === 'casing' && st.rows.length;
                // the bottom as the change leaves it: with Keep depths the first run gives or takes the length and the rows below stay (type2-10)
                var tr = keep ? null : S.op.updateString(X.W, st.id, { top_ft: v }), b1 = tr && tr.ok ? _bottom(_string(tr.M, st.id)) : b0 + v - st.top_ft;
                X.say('do', _clip('Set the top of ' + st.name + ' to ' + F.depth(v) + ' (it was at ' + F.depth(st.top_ft) + ')' + (keep ? '; the shoe stays at ' + F.depth(b0) : (!st.rows.length ? '' : Math.abs(b1 - b0) <= EPS ? '; the bottom stays at ' + F.depth(b0) : '; the whole string moves with it, its bottom to ' + F.depth(b1))) + '.'));
                if (keep && !(b0 > v + EPS)) return X.fail('BAD_ORDER', 'The top of ' + st.name + ' must be above its shoe (' + F.depth(b0) + ').');
                // two steps (the top, then the shoe back): their notes would describe the step between, so the rows that really moved are said here
                var D0 = _rowsOf(X, st), was = {}; st.rows.forEach(function (r, k) { was[r.id] = D0[k].top; });
                X.quiet = keep;
                var okT = X.run(S.op.updateString(X.W, st.id, { top_ft: v })) && (!keep || X.run(S.op.setBottom(X.W, st.id, b0, X.opt)));
                X.quiet = false;
                if (!okT) return false;
                if (keep) {
                    var st2 = _string(X.W, st.id), D1 = _rowsOf(X, st2), moved = [];
                    st2.rows.forEach(function (r, k) { if (!_isPipe(r.kind) && _fin(was[r.id]) && Math.abs(D1[k].top - was[r.id]) > EPS) moved.push(_rowName(st2, k) + ' now at ' + F.depth(D1[k].top)); });
                    if (moved.length) X.say('note', _clip('Moved with the top: ' + moved.join(', ') + '.'));
                }
                X.setSel([st.id]);
                return true;
            }
            else if (f === 'hole') p.hole_in = v;
            else if (f === 'toc') { if (a.surf) v = _surfToc(X, st.top_ft, st.name); if (st.role === 'casing' && !_tocIn(X, st, v)) return false; p.toc_ft = v; }
            else if (f === 'od' || f === 'size' || f === 'wt') { var fw = _follow(X, st.pipe || {}, f === 'wt' ? { wt_ppf: v } : { od_in: v }, st.role); p.pipe = fw.pipe; if (fw.note) X.say('note', fw.note); }
            else if (f === 'id') { var iw = _idTooWide(X, v, st.pipe && st.pipe.od_in); if (iw) return X.fail('BAD_LEN', iw); p.pipe = { id_in: v }; }
            else if (f === 'grade') p.pipe = { grade: String(v).slice(0, 24) };
            else if (f === 'conn') p.pipe = { conn: String(v).slice(0, 24) };
            else if (f === 'jt') p.pipe = { jt_ft: v };
            else if (f === 'bottom') { X.say('do', 'Set the bottom of ' + st.name + ' to ' + F.depth(v) + '.'); var s0 = _seals(X, st); if (!X.run(S.op.setBottom(X.W, st.id, v, X.opt))) return false; _tailHint(X, st.id, s0, v); return true; }
            else return X.fail('BAD_KIND', 'A string has no ' + word + (f === 'len' ? ': move its bottom with "tubing to", for example: tubing to 3000 m' : '') + '.');
            X.say('do', _clip('Set the ' + word + ' of ' + st.name + ' to ' + _valText(X, f, v) + '.'));
            if (!X.run(S.op.updateString(X.W, st.id, p))) return false;
            X.setSel([st.id]);
            return true;
        }
        var LIST = { perfs: ['updatePerf', { name: 'name', top: 'top_ft', bottom: 'bot_ft', spf: 'spf', phase: 'phase', status: 'status' }],
                     plugs: ['updatePlug', { name: 'name', note: 'note', top: 'top_ft', bottom: 'bot_ft', depth: 'top_ft' }],
                     forms: ['updateForm', { name: 'name', rock: 'rock', top: 'top_ft', bottom: 'bot_ft', depth: 'top_ft' }],
                     marks: ['updateMark', { name: 'name', depth: 'md_ft', top: 'md_ft' }],
                     lines: ['updateLine', { name: 'name', side: 'side', clamp: 'clamp', ch: 'ch' }] };
        var kind = T.kind === 'depth' && T.obj ? T.obj.list : T.kind, ids = T.kind === 'depth' && T.obj ? [T.obj.id] : T.ids;
        if (!_own(LIST, kind)) return X.fail('BAD_KIND', 'That has no ' + word + ' to set.');
        var map = LIST[kind][1];
        if (kind === 'forms' && f === 'depth' && T.obj && T.obj.edge === 'base') f = 'bottom';
        if (!_own(map, f)) return X.fail('BAD_KIND', 'A ' + { perfs: 'perforation interval', plugs: 'plug', forms: 'formation', marks: 'mark', lines: 'line' }[kind] + ' has no ' + word + '.');
        for (var j = 0; j < ids.length; j++) {
            var pp = {}; pp[map[f]] = f === 'rock' ? (_rock(v) || String(v).slice(0, 24)) : v;
            X.say('do', _clip('Set the ' + word + ' of ' + (T.label || 'it') + ' to ' + _valText(X, f, v) + '.'));
            if (!X.run(S.op[LIST[kind][0]](X.W, ids[j], pp))) return false;
        }
        return true;
    }
    // no size typed: the pipe it continues (the run next to the place), never the pipe the string started with. A weight alone is a weight of
    // that size. from = the row to look from, up = look upwards; spec gets what is not typed (reviews words-12, chk-2)
    function _asNext(X, s, from, up, spec, a) {
        var nb = null, q;
        if (_fin(a.size_in) || a.literal) return;
        for (q = from; q >= 0 && q < s.rows.length && !nb; q += up ? -1 : 1) if (_isPipe(s.rows[q].kind)) nb = s.rows[q];
        if (!nb || (spec.kind && spec.kind !== nb.kind)) return;
        spec.kind = nb.kind;
        ['od_in', 'id_in', 'wt_ppf', 'grade', 'conn', 'jt_ft'].forEach(function (k) { if (_own(nb, k) && !(k === 'jt_ft' && spec.lens_ft)) spec[k] = nb[k]; });
        if (!_fin(a.wt_ppf)) return;
        var ps = _fin(nb.od_in) ? X.L.pipeSpec(nb.od_in, a.wt_ppf, nb.kind) : null;
        delete spec.id_in; spec.wt_ppf = a.wt_ppf;
        if (ps && ps.key) { spec.id_in = ps.id_in; spec.wt_ppf = ps.wt_ppf; }
    }
    EXEC.joints = function (X, a) {
        var s, at = null, F = X.F;
        if (a.ref) {
            var R = _resolve(X, a.ref, { rows: true }); if (!R) return false;
            if (R.kind !== 'rows' && !(R.kind === 'depth' && (a.ref.t === 'top' || a.ref.t === 'bottom'))) return X.fail('NO_TARGET', 'Joints go above or below a row: say which, for example: 3 joints below row 2.');
            s = R.kind === 'rows' ? R.s : R.s || _target(X, null); if (!s) return false;
            at = R.kind === 'rows' ? R.ids[a.where === 'above' ? 0 : R.ids.length - 1] : null;
            if (R.kind === 'depth') a = Object.assign({}, a, { where: a.ref.t === 'top' ? 'above' : 'below' });
        } else { s = _targetFor(X, null, a.kind ? X.L.entry(a.kind) : null); if (!s) return false; }
        var spec = {}, kind, atI = at ? s.rows.map(function (r) { return r.id; }).indexOf(at) : (a.where === 'above' ? 0 : s.rows.length - 1);
        if (a.kind) spec.kind = a.kind;
        if (a.lens) spec.lens_ft = a.lens.slice();
        _asNext(X, s, atI, !!at || a.where !== 'above', spec, a);
        kind = spec.kind || (s.pipe && s.pipe.kind) || '';
        if (_fin(a.size_in)) { var ps = X.L.pipeSpec(a.size_in, _fin(a.wt_ppf) ? a.wt_ppf : null, kind || 'tubing'); spec.od_in = ps ? ps.od_in : a.size_in; if (ps && ps.key) { spec.id_in = ps.id_in; spec.wt_ppf = ps.wt_ppf; } }
        if (_fin(a.wt_ppf) && !_fin(spec.wt_ppf)) spec.wt_ppf = a.wt_ppf;
        if (a.grade) spec.grade = a.grade;
        var e = X.L.entry(kind);
        if (!_rowSpec(X, a.opts, spec, e || { pipe: true })) return false;
        if (_fin(a.size_in) && !_fin(spec.id_in)) _noIdNote(X, _tabOf(kind || 'tubing'), spec.od_in, spec.wt_ppf);
        (a.notes || []).forEach(function (n) { X.say('note', n); }); _optNotes(X, a.opts);
        if (!a.lens && !_fin(spec.jt_ft) && !_fin(spec.len_ft) && !_fin(s.pipe && s.pipe.jt_ft)) {
            var ju = _metric(X.env) ? '9.6 m' : '31.5 ft';
            return X.fail('NO_PIPE', 'The length of a joint of ' + s.name + ' is not known yet. Say it here: add ' + _plural(a.n, 'joint', 'joints') + ' of ' + ju + ', or once for the string: set joint length of ' + s.name.toLowerCase() + ' to ' + ju + '.');
        }
        var where = a.where === 'above' ? 'above' : 'below', refLab = at ? _rowName(s, s.rows.map(function (r) { return r.id; }).indexOf(at)) : (where === 'above' ? 'the top of ' + s.name : 'the bottom of ' + s.name);
        var tot = 0; if (a.lens) a.lens.forEach(function (x) { tot += x; });
        // the size and weight the new joints get, always said: a blank one comes from the pipe of the string, as the engine fills it
        var sp0 = (s.pipe && (!spec.kind || spec.kind === s.pipe.kind)) ? s.pipe : {}, od1 = _fin(spec.od_in) ? spec.od_in : sp0.od_in, sameOd = !_fin(spec.od_in) || !_fin(sp0.od_in) || Math.abs(spec.od_in - sp0.od_in) <= 0.002;
        var said = _specText(F, od1, _fin(spec.wt_ppf) ? spec.wt_ppf : (sameOd ? sp0.wt_ppf : null), spec.grade || sp0.grade);
        X.say('do', _clip('Add ' + (a.lens ? _plural(a.lens.length, 'measured joint', 'measured joints') + ' (' + F.len(tot) + ')' : _plural(a.n, 'joint', 'joints')) + (said ? ' of ' + said : '') + ' ' + (at ? where + ' ' + refLab + ' on ' + s.name : (where === 'above' ? 'at the top' : 'at the bottom') + ' of ' + s.name) + '.'));
        X.placing = true;
        var b0 = _bottom(s), ok = X.run(X.S.op.addJoints(X.W, s.id, at, where, a.lens ? a.lens.length : a.n, spec, X.opt));
        X.placing = false;
        if (ok) _keptNote(X, s.id, b0);
        return ok;
    };
    // Keep depths on and the string bottom did not move: the joints took their length from a run next to them; say how to lengthen instead
    function _keptNote(X, sid, b0) {
        var s2 = _string(X.W, sid);
        if (X.mode !== 'fit' || !s2 || Math.abs(_bottom(s2) - b0) > EPS) return;
        X.say('note', 'Keep depths is on: a pipe run next to them gave the length, so ' + s2.name + ' still ends at ' + X.F.depth(b0) + '. To lengthen the string instead, turn Keep depths off first (keep depths off).');
    }
    EXEC.addRun = function (X, a) {
        var s, at = null, F = X.F, R = null;
        if (a.ref) { R = _resolve(X, a.ref, { rows: true }); if (!R) return false; s = R.kind === 'rows' ? R.s : _targetFor(X, null, X.L.entry(a.key)); if (!s) return false; }
        else { s = _targetFor(X, null, X.L.entry(a.key)); if (!s) return false; }
        var e = X.L.entry(a.key), item = { kind: a.key, len_ft: a.len_ft };
        _asNext(X, s, R && R.kind === 'rows' ? (a.where === 'above' ? R.idx[0] : R.idx[R.idx.length - 1]) : (R && a.ref.t === 'top' ? 0 : s.rows.length - 1), !(R && a.ref.t === 'top'), item, a);
        if (_fin(a.size_in)) { var ps = X.L.pipeSpec(a.size_in, _fin(a.wt_ppf) ? a.wt_ppf : null, a.key); item.od_in = ps ? ps.od_in : a.size_in; if (ps && ps.key) { item.id_in = ps.id_in; item.wt_ppf = ps.wt_ppf; } }
        if (_fin(a.wt_ppf) && !_fin(item.wt_ppf)) item.wt_ppf = a.wt_ppf;
        if (a.grade) item.grade = a.grade;
        if (!_rowSpec(X, a.opts, item, e)) return false;
        if (_fin(a.size_in) && !_fin(item.id_in)) _noIdNote(X, _tabOf(a.key), item.od_in, item.wt_ppf);
        if (item.lens_ft) return X.fail('BAD_KIND', 'A run with measured joints is added with "add joints", for example: add joints 9.45, 9.52 m.');
        (a.notes || []).forEach(function (n) { X.say('note', n); }); _optNotes(X, a.opts);
        if (a.how === 'fuzzy') X.ask('Did you mean ' + e.name + ' for ' + _q(a.typed) + '? Press Enter again to add it.');
        var where = a.where === 'above' ? 'above' : 'below', i;
        if (R && R.kind === 'rows') i = where === 'above' ? R.idx[0] : R.idx[R.idx.length - 1] + 1;
        else if (R && a.ref.t === 'top') i = 0;
        else i = s.rows.length;
        var lab = R && R.kind === 'rows' ? where + ' ' + R.label : (i === 0 ? 'at the top' : 'at the bottom');
        X.say('do', _clip('Add ' + F.len(a.len_ft) + ' of ' + (_specText(F, item.od_in, item.wt_ppf, item.grade) ? _specText(F, item.od_in, item.wt_ppf, item.grade) + ' ' : '') + e.name.toLowerCase() + ' ' + lab + ' of ' + s.name + '.'));
        X.placing = true;
        var b0 = _bottom(s), ok = X.run(X.S.op.insertRow(X.W, s.id, i, item, X.opt));
        X.placing = false;
        if (ok) _keptNote(X, s.id, b0);
        return ok;
    };
    // "tail to D": keep the deepest packer (or other seal) and lengthen or shorten the pipe below it; the rows below that pipe move with the
    // bottom whatever Keep depths says (the bottom has to move)
    EXEC.tail = function (X, a) {
        var s = X.cur ? _string(X.W, X.cur) : _firstTubing(X.W), F = X.F;
        if (s && s.role !== 'tubing') s = _firstTubing(X.W);
        if (!s) return X.fail('NO_TARGET', 'There is no tubing string yet. Start one, for example: tubing 3-1/2 to 3000 m.');
        X.cur = s.id;
        var k = -1; s.rows.forEach(function (r, i) { if (_isSeal(r)) k = i; });
        if (k < 0) return X.fail('NO_TARGET', 'There is no packer or other seal on ' + s.name + ' to keep: use "tubing to ' + F.depth(a.md) + '" to move its bottom.');
        var bot = _bottom(s), delta = a.md - bot, p = -1, i;
        for (i = s.rows.length - 1; i > k; i--) if (_free(s.rows[i])) { p = i; break; }
        var below = s.rows.slice(p >= 0 ? p + 1 : k + 1).map(function (r, j) { return _rowName(s, (p >= 0 ? p + 1 : k + 1) + j); });
        if (Math.abs(delta) <= EPS) { X.say('do', s.name + ' already ends at ' + F.depth(a.md) + '.'); X.setSel([s.id]); return true; }
        if (p >= 0) {
            var nl = s.rows[p].len_ft + delta;
            if (!(nl > EPS)) return X.fail('WOULD_CUT', 'The tail pipe below ' + _rowName(s, k) + ' is ' + F.len(s.rows[p].len_ft) + ' long: a bottom at ' + F.depth(a.md) + ' would cut through it' + (below.length ? ' and ' + below.join(', ') : '') + '.');
            X.say('do', _clip((delta > 0 ? 'Lengthen' : 'Shorten') + ' ' + _rowName(s, p) + ', the tail pipe below ' + _rowName(s, k) + ', by ' + F.len(Math.abs(delta)) + ' so that ' + s.name + ' ends at ' + F.depth(a.md) + (below.length ? '; ' + below.join(', ') + ' move' + (below.length === 1 ? 's' : '') + ' with the bottom' : '') + '. ' + _rowName(s, k) + ' stays where it is.'));
            return X.run(X.S.op.updateRow(X.W, s.id, s.rows[p].id, { len_ft: nl }, { mode: 'push', fmt: X.env.fmt }));
        }
        if (delta < 0) return X.fail('WOULD_CUT', 'There is no tail pipe below ' + _rowName(s, k) + ' to shorten: a bottom at ' + F.depth(a.md) + ' would cut through ' + (below.length ? below.join(', ') : 'it') + '.');
        if (!(s.pipe && s.pipe.kind && _isPipe(s.pipe.kind))) return X.fail('NO_PIPE', s.name + ' has no pipe set to make tail pipe with. Set the string\u2019s pipe first.');
        X.say('do', _clip('Add ' + F.len(delta) + ' of tail pipe to ' + s.name + ' directly below ' + _rowName(s, k) + (below.length ? ', above ' + below.join(', ') : '') + ', so that ' + s.name + ' ends at ' + F.depth(a.md) + '. ' + _rowName(s, k) + ' stays where it is.'));
        return X.run(X.S.op.insertRow(X.W, s.id, k + 1, { kind: s.pipe.kind, len_ft: delta }, { mode: 'push', fmt: X.env.fmt }));
    };
    EXEC.spaceOut = function (X, a) {
        var s = X.cur ? _string(X.W, X.cur) : _firstTubing(X.W);
        if (s && s.role !== 'tubing') s = _firstTubing(X.W);
        if (!s) return X.fail('NO_TARGET', 'There is no tubing string to space out.');
        X.cur = s.id;
        if (typeof X.S.op.spaceOut !== 'function') return X.fail('UNKNOWN_VERB', 'Space-out is not available in this version: move the bottom with "tubing to", or add pup joints.');
        var so = X.S.op.spaceOut(X.W, s.id, a.md, a.pups || undefined, X.opt), none = so.ok && !(so.sel || []).length;
        if (none && so.notes.length) return X.fail('BAD_LEN', 'Cannot space out ' + s.name + ' to ' + X.F.depth(a.md) + '. ' + so.notes[0].text);
        if (none) { X.say('do', s.name + ' already ends at ' + X.F.depth(a.md) + '.'); return true; }
        X.say('do', _clip('Space out ' + s.name + ' to ' + X.F.depth(a.md) + (a.pups ? ' with pup joints of ' + a.pups.map(function (x) { return X.F.len(x); }).join(', ') : '') + '.'));
        X.placing = true;
        var ok = X.run(so);
        X.placing = false;
        return ok;
    };
    EXEC.setView = function (X, a) {
        var p = a.patch || {}, words = Object.keys(p).map(function (k) { var v = p[k]; return k === 'labels' ? 'labels ' + v : k === 'line2' ? 'second line ' + v : k === 'keep' ? 'Keep depths ' + (v ? 'on' : 'off') : k === 'mode' ? (v === 'true' ? 'True view (the well along its path)' : 'Simple view') : k === 'planInset' ? 'plan view ' + (v ? 'on' : 'off') : k + ' ' + (typeof v === 'boolean' ? (v ? 'on' : 'off') : v); });
        X.say('do', 'View: ' + words.join(', ') + '.');
        if (_own(p, 'keep')) X.say('note', p.keep ? 'Keep depths: the nearest free pipe run gives or takes the length, so the rows below keep their depths.' : 'Keep depths off: an added or removed length moves the rows below (a plain tally).');
        return X.run(X.S.op.setView(X.W, p));
    };
    EXEC.setSheet = function (X, a) {
        var p = a.patch || {};
        X.say('do', 'Drawing sheet: ' + [p.paper ? 'paper ' + p.paper : '', _own(p, 'land') ? (p.land ? 'landscape' : 'portrait') : ''].filter(Boolean).join(', ') + '.');
        return X.run(X.S.op.setSheet(X.W, p));
    };
    EXEC.setRef = function (X, a) {
        var p = a.patch || {}, F = X.F, out = [];
        if (_fin(a.overGl_ft)) {
            var gl0 = X.W.ref && _fin(X.W.ref.gl_ft) ? X.W.ref.gl_ft : null, gl1 = null;
            // a ground level that stands behind it in the same entry: which of the two is meant is not guessed
            (X.cmds || []).slice(X.i + 1).forEach(function (q) { if (q.op === 'setRef' && _isObj(q.args) && _isObj(q.args.patch) && _fin(q.args.patch.gl_ft)) gl1 = q.args.patch.gl_ft; });
            if (gl1 !== null && !(gl0 !== null && Math.abs(gl1 - gl0) < 1e-6)) return X.fail('AMBIGUOUS', 'The ground level stands behind the datum in this entry, and the datum is counted from it. Give the ground level first: ground level ' + _plainDepth(X, gl1) + '; datum ' + (p.datum ? p.datum.toLowerCase() : 'rkb') + ' ' + _plainDepth(X, a.overGl_ft) + ' above ground level.');
            if (gl0 === null) return X.fail('BAD_UNIT', 'The datum is stored as its height above sea level, and the ground level of this well is not known. Give the ground level first, for example: ' + (_metric(X.env) ? 'ground level 12 m; datum rkb ' : 'ground level 40 ft; datum rkb ') + _plainDepth(X, a.overGl_ft) + ' above ground level.');
            p = Object.assign({}, p, { elev_ft: gl0 + a.overGl_ft }); X.say('note', F.len(a.overGl_ft) + ' above the ground level (' + F.len(gl0) + ') is ' + F.len(p.elev_ft) + ' above sea level.');
        }
        if (p.datum) out.push('depth reference ' + p.datum);
        if (_fin(p.elev_ft)) out.push('elevation ' + F.len(p.elev_ft) + ' above sea level');
        if (_fin(p.gl_ft)) out.push('ground level ' + F.len(p.gl_ft));
        if (_fin(p.water_ft)) out.push('water depth ' + F.len(p.water_ft));
        if (_own(p, 'offshore')) out.push(p.offshore ? 'offshore' : 'onshore');
        if (_own(p, 'name')) out.push('datum name ' + _q(p.name));
        X.say('do', 'Well data: ' + out.join(', ') + '.');
        var s0 = _surfDepth(X.W); if (!X.run(X.S.op.setRef(X.W, p))) return false;
        if (X.surfUsed && Math.abs(_surfDepth(X.W) - s0) > EPS) return X.fail('AMBIGUOUS', 'A line above this one takes cement to the surface, and that depth changes with these well data. Write the lines of the ground level, the datum and the water depth first.');
        return true;
    };
    EXEC.setDoc = function (X, a) {
        var p = {}, SAYS = { no: 'drawing number', by: 'drawn by', chk: 'checked by', app: 'approved by', title: 'title', status: 'status' };
        if (a.note) {
            var notes = (X.W.doc && Array.isArray(X.W.doc.notes)) ? X.W.doc.notes.slice() : [];
            notes.push(a.note); p.notes = notes;
            X.say('do', _clip('Add the drawing note ' + _q(a.note, 80) + '.'));
        } else {
            Object.keys(a.patch || {}).forEach(function (k) { p[k] = a.patch[k]; X.say('do', _clip('Drawing ' + (SAYS[k] || k) + ': ' + _q(a.patch[k], 80) + '.')); });
        }
        return X.run(X.S.op.setDoc(X.W, p));
    };
    EXEC.newModel = function (X) {
        var n = (X.W.strings || []).length;
        X.say('do', 'Start a new schematic' + (n ? ' (the ' + _plural(n, 'string', 'strings') + ' drawn now go; Undo brings them back)' : '') + '.');
        X.W = X.S.blank(); X.cur = null; X.setSel([]); X.placed = [];
        return true;
    };
    EXEC.sample = function (X, a) {
        var L = X.L, sm = L.SAMPLES && L.SAMPLES[a.key], M2 = null;
        if (!sm || typeof sm.build !== 'function') return X.fail('UNKNOWN_ITEM', 'There is no example well called ' + _q(a.key) + '.');
        try { M2 = sm.build(); } catch (e) { M2 = null; }
        if (!M2) return X.fail('UNKNOWN_ITEM', 'The example well ' + (sm.name || a.key) + ' could not be built (the pipe table is not loaded).');
        if (a.how === 'fuzzy') X.ask('Did you mean the example ' + (sm.name || a.key) + ' for ' + _q(a.typed) + '? Press Enter again to load it.');
        var n = (X.W.strings || []).length;
        X.say('do', _clip('Load the example well ' + (sm.name || a.key) + (n ? '; the ' + _plural(n, 'string', 'strings') + ' drawn now go (Undo brings them back)' : '') + '.'));
        X.W = X.S.normalize(M2).M; X.cur = null; X.setSel([]); X.placed = [];
        return true;
    };
    EXEC.layout = function (X, a) {
        var L = X.L, ly = L.LAYOUTS && L.LAYOUTS[a.key];
        if (!ly) return X.fail('UNKNOWN_ITEM', 'There is no casing layout called ' + _q(a.key) + '.');
        if (a.how === 'fuzzy') X.ask('Did you mean the layout ' + (ly.name || a.key) + ' for ' + _q(a.typed) + '? Press Enter again to use it.');
        var cas = (X.W.strings || []).filter(function (s) { return s.role === 'casing'; }).length;
        X.say('do', _clip('Use the casing layout ' + (ly.name || a.key) + (cas ? '; the ' + _plural(cas, 'casing string', 'casing strings') + ' drawn now are replaced' : '') + '.'));
        return X.run(X.S.op.applyLayout(X.W, a.key, { fmt: X.env.fmt, metric: _metric(X.env), mode: X.mode }));
    };
    EXEC.template = function (X, a) {
        var L = X.L, tp = L.TEMPLATES && L.TEMPLATES[a.key], F = X.F;
        if (!tp) return X.fail('UNKNOWN_ITEM', 'There is no string template called ' + _q(a.key) + '.');
        if (tp.makes === 'inner') return EXEC.innerTo(X, { what: 'velocity string', typed: a.typed, host: null, size_in: null, wt_ppf: null, grade: null, top_ft: null, md: _fin(a.md) ? a.md : null, opts: [], assumed: a.assumed, how: a.how, tpl: true });
        if (a.how === 'fuzzy') X.ask('Did you mean the template ' + (tp.name || a.key) + ' for ' + _q(a.typed) + '? Press Enter again to use it.');
        var s = X.cur ? _string(X.W, X.cur) : _firstTubing(X.W);
        if (s && tp.role && s.role !== tp.role) s = tp.role === 'tubing' ? _firstTubing(X.W) : null;
        if (!s) {
            if (!_fin(a.md)) return X.fail('NO_DEPTH', 'Say how deep the string goes: template ' + a.typed + ' to 3000 m.');
            X.say('do', 'Add a tubing string for the template.');
            if (!X.run(X.S.op.addString(X.W, { role: 'tubing', kind: 'tubing', pipe: { kind: 'tubing' } }))) return false;
            s = _string(X.W, X.sel()[0]);
        }
        X.cur = s.id;
        var bot = _fin(a.md) ? a.md : _bottom(s);
        if (!(bot > s.top_ft + EPS)) return X.fail('NO_DEPTH', 'Say how deep the string goes: template ' + a.typed + ' to 3000 m.');
        if (typeof L.fits === 'function') { var why = null; try { why = L.fits(a.key, X.W, s.id); } catch (e) { why = null; } if (why && why.ok === false && why.text) X.say('note', why.text); }
        X.say('do', _clip('Build ' + s.name + ' from the template ' + (tp.name || a.key) + ' down to ' + F.depth(bot) + (s.rows.length ? '; its ' + _plural(s.rows.length, 'row', 'rows') + ' now are replaced' : '') + '.'));
        X.placing = true;
        var ok = X.run(X.S.op.applyTemplate(X.W, s.id, a.key, { bottom_ft: bot, fmt: X.env.fmt, mode: X.mode }));
        X.placing = false;
        return ok;
    };
    EXEC.page = function (X, a, c) {
        var pc = Array.isArray(X.env.pageCmds) ? X.env.pageCmds : [];
        var how = { view: 'with the view buttons above the drawing', zoom: 'with the zoom buttons of the toolbar', export: 'in the File menu' }[a.what] || 'on the page';
        if (pc.indexOf(a.what) === -1) return X.fail('UNKNOWN_VERB', 'The command box cannot do that here: do it ' + how + '.');
        X.page = a.what; X.pageArg = a.arg || {};
        X.say('do', a.what === 'export' ? { pdf: 'Save the drawing sheet as a PDF.', png: 'Save the drawing sheet as a PNG picture.', workbook: 'Save the tally workbook.', csv: 'Save the tally as a CSV file.', print: 'Print the drawing sheet.' }[a.arg.kind] : a.what === 'view' ? 'Show the ' + a.arg.view + '.' : (a.arg.zoom === 'fit' ? 'Show the whole well.' : a.arg.zoom === 'pct' ? 'Zoom to ' + a.arg.pct + ' %.' : 'Zoom ' + a.arg.zoom + '.'));
        return true;
    };

    // ══ describe: the well as command lines ══════════════════════════════════════════════════════════════
    // numbers: the display unit, a decimal point, no group marks (read back in either number format), the fewest decimals that keep the value
    function _num(v) {
        if (!_fin(v)) return '0';
        // up to 12 decimals, so a depth converted from metres keeps its digits (review L5V-8)
        for (var d = 0; d <= 12; d++) { var t = Number(v.toFixed(d)); if (Math.abs(t - v) <= 1e-12 * Math.max(1, Math.abs(v))) return String(t); }
        return String(Number(v.toFixed(12)));
    }
    function _dTxt(ft, met) { var t = _dTxt0(ft, met); return _F().dc() && /^\d{1,3}\.\d{3} /.test(t) ? t.replace(' ', '0 ') : t; }      // 9.144 m would be asked back in the comma format
    function _dTxt0(ft, met) {      // a depth or a length: exact back to 1e-7 ft
        if (met) { for (var d = 0; d <= 10; d++) { var m = Number((ft * 0.3048).toFixed(d)); if (Math.abs(m / 0.3048 - ft) <= 1e-7) return String(m) + ' m'; } return String(Number((ft * 0.3048).toFixed(10))) + ' m'; }
        return _num(ft) + ' ft';
    }
    function _zTxt(inch, met) {      // a size: the inch fraction when it is a 64th, else inches or millimetres with full digits
        var n64 = Math.round(inch * 64);
        if (Math.abs(inch * 64 - n64) <= 1e-9) { var whole = Math.floor(n64 / 64), n = n64 - whole * 64, den = 64; while (n && n % 2 === 0) { n /= 2; den /= 2; } return (n ? (whole ? whole + '-' : '') + n + '/' + den : String(whole)) + '"'; }
        if (met) { for (var d = 0; d <= 10; d++) { var m = Number((inch * 25.4).toFixed(d)); if (Math.abs(m / 25.4 - inch) <= 1e-9) return String(m) + ' mm'; } }
        return _num(inch) + ' in';
    }
    function _wTxt(ppf, met) { if (met) { var f = 0.45359237 / 0.3048; for (var d = 0; d <= 12; d++) { var m = Number((ppf * f).toFixed(d)); if (Math.abs(m / f - ppf) <= 1e-9) return String(m) + ' kg/m'; } } return _num(ppf) + ' lb/ft'; }
    function _pTxt(psi, met) { if (met) { for (var d = 0; d <= 12; d++) { var m = Number((psi * 6.89476).toFixed(d)); if (Math.abs(m / 6.89476 - psi) <= 1e-9 * Math.max(1, psi)) return String(m) + ' kPa'; } } return _num(psi) + ' psi'; }
    // a text value: quoted when it holds anything a line would read as more than text
    function _tTxt(t, layer) {
        t = String(t == null ? '' : t);
        if (t === '' || _nameAsk(t, layer ? 'layer' : 'name') || (!layer && _nameValue(t, true) > 0) || (layer && /^(?:tops?|base|bottom)(?:[\s:]|$)|[:=~-]$/i.test(t)) || /^["\s]|[;,]|\sthen\s|\s$|[.!?]$|^#|\s(?:at|to|from|on|of|above|below)\s|"|^[\d.,-]/i.test(t)) return '"' + t.replace(/"/g, '""') + '"';
        return t;
    }
    var KIND_PHRASE = { conductor: 'conductor', surface: 'surface casing', intermediate: 'intermediate casing', production: 'production casing', liner: 'liner', tieback: 'tie-back', slotted: 'slotted liner' };
    var STR_DEFAULT = { conductor: 'Conductor', surface: 'Surface casing', intermediate: 'Intermediate casing', production: 'Production casing', liner: 'Liner', tieback: 'Tie-back',
                        slotted: 'Slotted liner', tubing: 'Tubing', long: 'Long string', short: 'Short string', work: 'Work string' };
    function describe(M, env) {
        env = _isObj(env) ? env : {};
        var S = _S(), L = _L(), lines = [], left = [], met = _metric(env);
        if (!S || !L || !_F() || !_isObj(M) || !Array.isArray(M.strings)) return { ok: false, lines: [], text: '', left: ['There is no schematic to describe.'] };
        var W = S.normalize(M).M, i, k;
        function D(ft) { return _dTxt(ft, met); }
        lines.push('new schematic');
        var doc = W.doc || {};
        if (doc.title) lines.push('title ' + _tTxt(doc.title));
        if (doc.no) lines.push('drawing no ' + _tTxt(doc.no));
        if (doc.by) lines.push('drawn by ' + _tTxt(doc.by));
        if (doc.chk) lines.push('checked by ' + _tTxt(doc.chk));
        if (doc.app) lines.push('approved by ' + _tTxt(doc.app));
        if (doc.status) lines.push('status ' + _tTxt(doc.status));
        (doc.notes || []).forEach(function (n) { lines.push('drawing note ' + _tTxt(n)); });
        var ref = W.ref || {};
        if (ref.datum !== 'RKB' || _fin(ref.elev_ft)) lines.push('datum ' + ref.datum.toLowerCase() + (_fin(ref.elev_ft) ? ' ' + D(ref.elev_ft) : ''));
        if (ref.name) lines.push('datum name ' + _tTxt(ref.name));
        if (_fin(ref.gl_ft)) lines.push('ground level ' + D(ref.gl_ft));
        if (_fin(ref.water_ft)) lines.push('water depth ' + D(ref.water_ft));
        if (_fin(ref.water_ft) && !ref.offshore) lines.push('onshore');
        else if (!_fin(ref.water_ft) && ref.offshore) lines.push('offshore');
        // strings, outer to inner, then the inner strings; each followed by its rows
        var tubingSeen = false, names = {};
        W.strings.forEach(function (s) { var n = String(s.name).toLowerCase(); names[n] = (names[n] || 0) + 1; });
        function strRef(s) { var idx = W.strings.indexOf(s) + 1, n = String(s.name).toLowerCase(); return names[n] === 1 && !/[",;]|\s(?:of|on|in)\s/.test(s.name) && /(?:string|casing|liner|tubing|tie-?back|conductor)$/i.test(s.name) ? s.name : 'string ' + idx; }
        function specWords(p, met2) { var w = []; if (_fin(p.od_in)) w.push(_zTxt(p.od_in, met2)); if (_fin(p.wt_ppf)) w.push(_wTxt(p.wt_ppf, met2)); return w.join(' '); }
        W.strings.forEach(function (s) {
            var p = s.pipe, plainRun = !s.in && s.rows.length === 1 && _plainRun(s, s.rows[0]), opts = [];      // the run of a string inside the tubing is a line of its own: a size that does not fit must read back
            // two strings of one name (an old record): a name is typed once, so the later one gets a number
            var nm = s.name, nk = 1, before = W.strings.slice(0, W.strings.indexOf(s));
            if (s.role === 'tubing' && W.strings.some(function (x) { return !!x.in; }) && before.some(function (x) { return x.name.toLowerCase() === nm.toLowerCase(); })) {
                do nm = s.name + ' ' + (++nk); while (W.strings.some(function (x) { return x.name.toLowerCase() === nm.toLowerCase(); }));
                left.push(s.name + ': another string has that name, so this one is described as ' + nm + '.');
            }
            if (s.in || nm !== s.name || s.name !== STR_DEFAULT[s.kind] && !(s.role === 'casing' && s.kind === 'production' && _fin(p.od_in) && s.name === _F().sizeName(p.od_in) + ' casing')) opts.push('name ' + _tTxt(nm));
            var tableId = (_fin(p.od_in) && _fin(p.wt_ppf)) ? L.pipeSpec(p.od_in, p.wt_ppf, p.kind === 'liner' ? 'liner' : (s.role === 'casing' ? 'casing' : 'tubing')) : null;
            var inj = s.in && _isObj(s.inject);
            if (inj) { opts.push(_fin(p.od_in) ? 'od ' + _zTxt(p.od_in, met) : 'od unknown'); opts.push(_fin(p.id_in) ? 'id ' + _zTxt(p.id_in, met) : 'id unknown'); if (_fin(s.inject.set_psi)) opts.push('valve ' + _pTxt(s.inject.set_psi, met)); }
            else if (_fin(p.id_in) && !(tableId && tableId.key && !(s.in && p.kind !== 'tubing') && Math.abs(tableId.id_in - p.id_in) <= 1e-9)) opts.push('id ' + _zTxt(p.id_in, met));
            if (p.grade) opts.push('grade ' + _tTxt(p.grade));
            if (p.conn) opts.push('connection ' + _tTxt(p.conn));
            if (_fin(p.jt_ft)) opts.push('joint length ' + D(p.jt_ft));
            var sw = specWords(p, met), head;
            if (s.role === 'casing') {
                if (_fin(s.hole_in)) opts.push('hole ' + _zTxt(s.hole_in, met));
                if (_fin(s.toc_ft)) opts.push('cement top ' + D(s.toc_ft));
                var word = (s.kind === 'production' && _fin(p.od_in) && s.name === _F().sizeName(p.od_in) + ' casing') ? 'casing' : KIND_PHRASE[s.kind];
                if (p.kind === 'liner' && s.kind !== 'liner' && s.kind !== 'slotted') left.push(s.name + ': the pipe kind "liner" of ' + _an(s.kind) + ' string is described as casing.');
                if (p.kind && p.kind !== 'casing' && p.kind !== 'liner') left.push(s.name + ': the pipe kind "' + p.kind + '" is described as ' + (s.kind === 'liner' || s.kind === 'slotted' ? 'liner' : 'casing') + '.');
                head = (sw ? sw + ' ' : '') + word + (s.top_ft > EPS ? ' from ' + D(s.top_ft) : '') + (plainRun ? ' to ' + D(_bottom(s)) : '');
                // a line that would change a string described before it (same kind and size) says "add", so the rebuild makes a new string
                if (_casingMatch(W.strings.slice(0, W.strings.indexOf(s)), s.kind, word === 'casing', p.od_in).length) head = 'add ' + head;
            } else if (s.in) {      // inside string N, with nothing said about what holds it: the rows bring the hang-off and the template (plan section 19.11)
                var pw = { ct: 'coiled tubing', tubing: 'tubing', dp: 'drill pipe' }[p.kind || 'tubing'], tb = _fin(p.od_in) ? L.pipeSpec(p.od_in, null, 'tubing') : null;
                if (inj) { opts.push('hang none'); if (_fin(p.wt_ppf)) opts.push('weight ' + _wTxt(p.wt_ppf, met)); head = (W.strings.slice(0, W.strings.indexOf(s)).some(function (x) { return _isObj(x.inject); }) ? 'new ' : '') + 'injection string inside string ' + (W.strings.indexOf(_string(W, s.in)) + 1) + ' from ' + D(s.top_ft); if (p.kind && p.kind !== 'ct') left.push(s.name + ': the pipe kind "' + p.kind + '" is described as coiled tubing.'); }
                else {
                if (!pw) { left.push(s.name + ': the pipe kind "' + p.kind + '" is described as tubing.'); pw = 'tubing'; }
                if (pw !== 'tubing' || (_fin(p.od_in) && !tb)) opts.push('pipe ' + pw);
                if (pw === 'tubing' && tb && tb.key && (!_fin(p.id_in) || !_fin(p.wt_ppf))) left.push(s.name + ': the weight and the inside diameter of its size come back from the pipe table.');
                if (s.kind === 'work') opts.push('kind work');
                opts.push('hang none');
                head = (W.strings.slice(0, W.strings.indexOf(s)).some(function (x) { return !!x.in; }) ? 'new ' : '') + 'inner string' + (sw ? ' ' + sw : '') + ' inside string ' + (W.strings.indexOf(_string(W, s.in)) + 1) + ' from ' + D(s.top_ft);
                }
            } else {
                var dpw = s.kind === 'work' && p.kind === 'dp';
                if (p.kind && p.kind !== 'tubing' && !dpw) left.push(s.name + ': the pipe kind "' + p.kind + '" is described as tubing.');
                var kw = s.kind === 'tubing' ? (tubingSeen ? 'new tubing string' : 'tubing') : 'new ' + s.kind + ' string';
                if (s.kind === 'tubing') tubingSeen = true;
                head = kw + (sw ? ' ' + sw : '') + (dpw ? ' drill pipe' : '') + (s.top_ft > EPS ? ' from ' + D(s.top_ft) : '') + (plainRun ? ' to ' + D(_bottom(s)) : '');
                if (!sw && !plainRun && s.top_ft <= EPS && !opts.length && kw === 'tubing') head = 'new tubing string';
            }
            lines.push(head + (opts.length ? ', ' + opts.join(', ') : ''));
            if (plainRun) return;
            // the rows, top to bottom: each one goes in at the present bottom of the string, so the description rebuilds it exactly
            var d = s.top_ft;
            s.rows.forEach(function (r, j) {
                var e = L.entry(r.kind), prev = j > 0 ? s.rows[j - 1] : null, next = s.rows[j + 1] || null;
                if (_isPipe(r.kind)) {
                    if (!r.lens_ft && _plainRun(s, r) && !(prev && _free(prev) && _specKey(prev) === _specKey(r)) && next && !_isPipe(next.kind) &&
                        !S.endAssembly({ role: s.role, rows: s.rows.slice(0, j) })) { d += r.len_ft; return; }      // the next tool's "at" makes it (rule 2) — not below an end item or a shoe track, where rule 2 would add the pipe above it
                    var ro = _rowOpts(r, e, s, met, true);
                    if (r.lens_ft) lines.push('add joints ' + r.lens_ft.map(function (x) { return met ? String(Number((x * 0.3048).toFixed(10))) : _num(x); }).join(', ') + (met ? ' m' : ' ft') + _runSpec(r, s, met) + (ro.length ? ', ' + ro.join(', ') : ''));
                    // a run of the string's own pipe below another pipe names no size: the key in brackets takes the pipe of the string
                    else { var pp = null, sp0 = _runSpecPre(r, s, met); for (var b = j - 1; b >= 0 && !pp; b--) if (_isPipe(s.rows[b].kind)) pp = s.rows[b];
                        lines.push('add ' + D(r.len_ft) + ' of ' + sp0 + (!sp0 && pp && pp.kind === r.kind && _specKey(pp) !== _specKey(Object.assign({}, s.pipe, { kind: r.kind })) ? '[' + r.kind + ']' : _itemName(r, e)) + (ro.length ? ', ' + ro.join(', ') : '')); }
                    ro.left.forEach(function (x) { left.push(x); });
                } else {
                    var to = _rowOpts(r, e, s, met, false);
                    var off = e && Array.isArray(e.roles) && e.roles.length && e.roles.indexOf(s.role) === -1;      // it would go to another string by itself
                    var tl = _itemName(r, e) + ' at ' + D(d) + (off ? ' on ' + strRef(s) : '') + (to.length ? ', ' + to.join(', ') : ''), tp = parse(tl, { metric: met });
                    // a name that also reads as another command ("top …", a plug word) is said with "add", which always places the item
                    lines.push(tp.ok && tp.cmds.length === 1 && tp.cmds[0].op === 'place' ? tl : 'add ' + tl);
                    to.left.forEach(function (x) { left.push(x); });
                }
                d += r.len_ft;
            });
        });
        if (W.openHole) lines.push('open hole' + (_fin(W.openHole.dia_in) ? ' ' + _zTxt(W.openHole.dia_in, met) : '') + ' to ' + D(W.openHole.td_ft));
        (W.perfs || []).forEach(function (p) {
            var o = [];
            if (p.name) o.push('name ' + _tTxt(p.name));
            lines.push('perforate ' + D(p.top_ft) + ' to ' + D(p.bot_ft) + (_fin(p.spf) ? ' ' + _num(p.spf) + ' spf' : '') + (_fin(p.phase) ? ' ' + _num(p.phase) + ' deg' : '') + (p.status !== 'open' ? ' ' + p.status : '') + (o.length ? ', ' + o.join(', ') : ''));
        });
        (W.plugs || []).forEach(function (p) {
            var o = [];
            if (p.name !== (p.kind === 'pbtd' ? 'PBTD' : '')) o.push('name ' + _tTxt(p.name));
            if (p.note) o.push('note ' + _tTxt(p.note));
            lines.push(PLUG_SAY[p.kind] + ' in the well at ' + D(p.top_ft) + (_fin(p.bot_ft) ? ' to ' + D(p.bot_ft) : '') + (o.length ? ', ' + o.join(', ') : ''));
        });
        (W.forms || []).forEach(function (f) {
            lines.push('formation ' + _tTxt(f.name, true) + ' at ' + D(f.top_ft) + (_fin(f.bot_ft) ? ' to ' + D(f.bot_ft) : '') + (f.rock ? ', rock ' + _tTxt(f.rock) : ''));
            var rk = f.rock ? _rock(f.rock) : null;
            if (rk && rk !== f.rock) left.push('Formation ' + f.name + ': the rock "' + f.rock + '" comes back as the rock type ' + rk + '.');
        });
        (W.marks || []).forEach(function (m) { lines.push('mark ' + _tTxt(m.name, true) + ' at ' + D(m.md_ft)); });
        (W.lines || []).forEach(function (l) {
            var s = _string(W, l.sid), ri = -1; if (s) s.rows.forEach(function (r, j) { if (r.id === l.toRow) ri = j; });
            if (!s || ri < 0) return;
            if (_isObj(s.inject)) { left.push((l.name || LINE_WORD[l.kind] + ' line') + ': it stands on the injection string ' + s.name + '; a line is strapped to the tubing.'); return; }
            var o = []; if (l.name) o.push('name ' + _tTxt(l.name)); if (l.clamp !== 'cross') o.push('clamp ' + l.clamp); if (l.ch !== 1) o.push('channels ' + l.ch);
            if (_fin(l.od_in) || _fin(l.id_in)) { o.push(_fin(l.od_in) ? 'od ' + _zTxt(l.od_in, met) : 'od unknown'); o.push(_fin(l.id_in) ? 'id ' + _zTxt(l.id_in, met) : 'id unknown'); } if (_fin(l.set_psi)) o.push('valve ' + _pTxt(l.set_psi, met));
            lines.push(LINE_WORD[l.kind] + ' line to row ' + (ri + 1) + ' of ' + strRef(s) + (l.side === 'R' ? ' on the right' : '') + (o.length ? ', ' + o.join(', ') : ''));
        });
        // the view and the sheet, where they differ from the defaults
        var v = W.view || {}, sh = W.sheet || {}, VD = S.blank().view;
        if (v.labels !== VD.labels) lines.push('labels ' + v.labels);
        if (v.line2 !== VD.line2) lines.push('second line ' + ({ len: 'length' }[v.line2] || v.line2));
        ['shoes', 'marks', 'rock', 'numbers', 'tvd', 'barriers'].forEach(function (b) { if (v[b] !== VD[b]) lines.push(b + ' ' + (v[b] ? 'on' : 'off')); });
        if (v.scale !== VD.scale) lines.push('scale ' + v.scale);
        if (v.mode !== VD.mode) lines.push(v.mode + ' view');
        if (v.planInset !== VD.planInset) lines.push('plan view ' + (v.planInset ? 'on' : 'off'));
        if (v.theme !== VD.theme) lines.push('theme ' + v.theme);
        if (sh.paper !== 'A4' || sh.land) lines.push('paper ' + String(sh.paper).toLowerCase() + (sh.land ? ' landscape' : ''));
        if (v.keep !== VD.keep) lines.push('keep depths ' + (v.keep ? 'on' : 'off'));
        if (sh.parts && Object.keys(sh.parts).some(function (p) { return sh.parts[p] !== true; })) left.push('the parts shown on the drawing sheet');
        if (sh.views || sh.survey === false) left.push('the drawing and the survey table chosen for the sheet');
        if (v.exag !== VD.exag) left.push('the diameter factor of the True view');
        if (W.survey) left.push('the survey (' + _plural(W.survey.rows.length, 'row', 'rows') + ')');
        if (W.surface) left.push('the surface equipment');
        if ((W.revs || []).length) left.push(_plural(W.revs.length, 'issued revision', 'issued revisions'));
        if ((W.asm || []).length) left.push(_plural(W.asm.length, 'assembly record', 'assembly records'));
        if ((W.ignore || []).length) left.push(_plural(W.ignore.length, 'dismissed check', 'dismissed checks'));
        return { ok: true, lines: lines, text: lines.join('\n'), left: left };
    }
    function _specKey(x) { return JSON.stringify(['kind', 'od_in', 'id_in', 'wt_ppf', 'grade', 'conn', 'jt_ft'].map(function (k) { var v = x ? x[k] : null; return (v === undefined || v === null || v === '') ? null : v; })); }
    var RUN_KEYS = ['id', 'kind', 'name', 'len_ft', 'count', 'od_in', 'id_in', 'wt_ppf', 'grade', 'conn', 'jt_ft'];
    function _plainRun(s, r) {      // a run exactly as the engine makes it from the string's pipe (rule 2 / setBottom)
        if (!_isPipe(r.kind) || r.lens_ft || r.kind !== s.pipe.kind) return false;
        var L = _L(), e = L.entry(r.kind);
        if (r.name !== ((e && e.name) || r.kind)) return false;
        if (Object.keys(r).some(function (k) { return RUN_KEYS.indexOf(k) === -1; })) return false;
        return ['od_in', 'id_in', 'wt_ppf', 'grade', 'conn', 'jt_ft'].every(function (k) { var a = s.pipe[k], b = r[k]; return (a === null || a === '' || a === undefined) ? (b === undefined) : a === b; });
    }
    function _runSpecPre(r, s, met) {      // the size and weight of a run, when they are not the string's
        var w = [];
        if (_fin(r.od_in) && r.od_in !== s.pipe.od_in) w.push(_zTxt(r.od_in, met));
        if (_fin(r.wt_ppf) && (r.wt_ppf !== s.pipe.wt_ppf || (_fin(r.od_in) && r.od_in !== s.pipe.od_in))) w.push(_wTxt(r.wt_ppf, met));
        return w.length ? w.join(' ') + ' ' : '';
    }
    function _runSpec(r, s, met) { var t = _runSpecPre(r, s, met).trim(); return t ? ' of ' + t : ''; }
    function _itemName(r, e) {      // a name that reads back as the row's kind and nothing else
        if (!e || (Array.isArray(e.roles) && !e.roles.length)) return '[' + r.kind + ']';      // no row of a string by name: written with its key
        var cands = [e.name].concat(e.syn || []);
        for (var i = 0; i < cands.length; i++) {
            var c = String(cands[i] || '');
            if (!c || /\s(?:at|to|from|on|of|above|below)\s|[,;"@\d]/i.test(' ' + c + ' ')) continue;
            var h = _find(c);
            if (h.length === 1 && h[0].key === r.kind && h[0].how === 'exact') return c.toLowerCase();
        }
        return '[' + r.kind + ']';
    }
    // the fields of a row as option clauses; .left = what a clause cannot carry
    function _rowOpts(r, e, s, met, pipe) {
        var o = [], left = [];
        o.left = left;
        if (!pipe) {
            var ph = e && _fin(e.len_ft) ? e.len_ft : null;
            if (r.lenNom) { if (ph === null || Math.abs(ph - r.len_ft) > 1e-9) o.push('length about ' + _dTxt(r.len_ft, met)); }
            else if (r.len_ft > 0) o.push('length ' + _dTxt(r.len_ft, met));
            else if (ph !== null) left.push(_cap(r.name) + ': a length of 0 comes back as the placeholder length.');      // without a placeholder no length = 0
        }
        if (r.name !== ((e && e.name) || r.kind)) o.push('name ' + _tTxt(r.name));
        if (pipe) {
            if (_fin(r.id_in)) { var ps = (_fin(r.od_in) && _fin(r.wt_ppf)) ? _L().pipeSpec(r.od_in, r.wt_ppf, r.kind) : null, sameS = r.od_in === s.pipe.od_in && r.wt_ppf === s.pipe.wt_ppf && r.id_in === s.pipe.id_in; if (!sameS && !(ps && ps.key && Math.abs(ps.id_in - r.id_in) <= 1e-9)) o.push('id ' + _zTxt(r.id_in, met)); }
            if (r.grade !== (s.pipe.grade || undefined) && r.grade) o.push('grade ' + _tTxt(r.grade));
            if (r.conn !== (s.pipe.conn || undefined) && r.conn) o.push('connection ' + _tTxt(r.conn));
            if (_fin(r.jt_ft) && r.jt_ft !== s.pipe.jt_ft) o.push('joint length ' + _dTxt(r.jt_ft, met));
            if (!s.pipe.grade && !r.grade) { /* nothing to say */ } else if (s.pipe.grade && !r.grade) left.push(_cap(r.name) + ': a run without the string\u2019s grade takes it when rebuilt.');
            if (s.pipe.conn && !r.conn) left.push(_cap(r.name) + ': a run without the string\u2019s connection takes it when rebuilt.');
            if (_fin(s.pipe.jt_ft) && !_fin(r.jt_ft)) left.push(_cap(r.name) + ': a run without the string\u2019s joint length takes it when rebuilt.');
            if (_fin(r.count) && !_fin(r.jt_ft) && !r.lens_ft) o.push('joints ' + r.count);
        } else {
            if (_fin(r.od_in)) o.push('od ' + _zTxt(r.od_in, met));
            if (_fin(r.id_in)) o.push('id ' + _zTxt(r.id_in, met));
            if (_fin(r.wt_ppf)) o.push('weight ' + _wTxt(r.wt_ppf, met));
            if (r.grade) o.push('grade ' + _tTxt(r.grade));
            if (r.conn) o.push('connection ' + _tTxt(r.conn));
            if (_fin(r.jt_ft)) o.push('joint length ' + _dTxt(r.jt_ft, met));
            if (_fin(r.count)) left.push(_cap(r.name) + ': a joint count on a row that is not pipe.');
        }
        if (_fin(r.rating_psi)) o.push('rating ' + _pTxt(r.rating_psi, met));
        if (_fin(r.sealBore_in)) o.push('seal bore ' + _zTxt(r.sealBore_in, met));
        [['topEnd', 'top end'], ['botEnd', 'bottom end'], ['material', 'material'], ['equip', 'equipment'], ['partNo', 'part number'], ['maker', 'maker'], ['serial', 'serial'], ['pen', 'feed-throughs'],
         ['label', 'label'], ['note', 'note'], ['grp', 'group']].forEach(function (p) { if (r[p[0]]) o.push(p[1] + ' ' + _tTxt(r[p[0]])); });
        if (r.state) { if (_own(STATES, String(r.state).toLowerCase())) o.push('state ' + r.state); else left.push(_cap(r.name) + ': the state "' + r.state + '".'); }
        if (r.barrier) o.push('barrier ' + (r.barrier === 'P' ? 'primary' : 'secondary'));
        if (r.opts) Object.keys(r.opts).forEach(function (k) { if (k === 'size_in' && _fin(r.opts.size_in)) o.push('size ' + _zTxt(r.opts.size_in, met)); else if (k === 'profile' && !pipe && typeof r.opts.profile === 'string' && /^[a-z0-9][a-z0-9 .\/-]{0,23}$/i.test(r.opts.profile)) o.push('profile ' + _tTxt(r.opts.profile)); else if (!(e && e.opts && e.opts[k] === r.opts[k])) left.push(_cap(r.name) + ': the option "' + k + '".'); });
        var known = ['id', 'kind', 'name', 'len_ft', 'od_in', 'id_in', 'jt_ft', 'count', 'lens_ft', 'wt_ppf', 'grade', 'conn', 'topEnd', 'botEnd', 'rating_psi', 'sealBore_in', 'material', 'equip',
                     'partNo', 'maker', 'serial', 'pen', 'opts', 'state', 'label', 'note', 'grp', 'barrier', 'lenNom'];
        Object.keys(r).forEach(function (k) { if (known.indexOf(k) === -1) left.push(_cap(r.name) + ': the field "' + k + '".'); });
        return o;
    }

    // ══ complete: suggestions for the box ═══════════════════════════════════════════════════════════════
    var STARTERS = ['packer at ', 'landing nipple at ', 'sliding sleeve at ', 'tubing 3-1/2" to ', 'casing to ', 'liner from ', 'open hole to ', 'perforate ', 'formation ', 'pbtd ',
                    'mark ', 'control line to ', 'move ', 'delete ', 'duplicate ', 'select ', 'set ', 'tail to ', 'datum rkb ', 'title ', 'sample ', 'template ', 'undo', 'redo'];
    // a string inside the tubing: what comes next in its line. The first depth is offered where it does no harm: right below the valve of the tubing
    var INNER_START = ['velocity string ', 'coiled tubing ', 'hang coiled tubing ', 'pull the velocity string'];
    function _innerSuggest(s, env) {
        if (!_innerOn(env)) return null;
        var ss = _modelStrings(env), hs = ss.filter(function (x) { return !!x.in; }), names = hs.map(function (x) { return _rx(String(x.name || '')); }).filter(Boolean), out = [], u = _metric(env) ? ' m' : ' ft', m, base;
        if ((m = /^((?:pull|retrieve)\s+(?:the\s+)?)(.*)$/i.exec(s))) {
            hs.forEach(function (x) { var n = String(x.name).toLowerCase(); if (n.indexOf(m[2].toLowerCase()) === 0) out.push([m[1] + n, m[1] + n, 'ref']); });
            return out.length ? out : null;
        }
        m = new RegExp('^((?:(?:run|hang|new|add|the)\\s+)*(?:' + (names.length ? names.join('|') + '|' : '') + 'velocity string|siphon string|coiled tubing|inner string))(\\s+.*)?$', 'i').exec(s);
        if (!m || (m[2] === undefined && !/\s$/.test(s))) return null;
        base = s.replace(/\s+$/, '');
        if (/\s(?:from|at)\s*$/i.test(base)) {
            var c = _innerBelow(env);
            if (c !== null) out.push([base + ' ' + c + ' to ', 'from ' + c + ' (right below the valve)', 'depth']);
            out.push([base.replace(/\s(?:from|at)$/i, '') + ' from the wellhead to ', 'from the wellhead', 'depth']);
            return out;
        }
        if ((m = /^(.*\s(?:from|at|to)\s+)(\d[\d.,]*)$/i.exec(base))) {
            [u, u === ' m' ? ' ft' : ' m'].forEach(function (x) { out.push([base + x + (/\s(?:from|at)\s+$/i.test(m[1]) ? ' to ' : ''), base + x, 'unit']); });
            return out;
        }
        if (/\s(?:from|at|to)\s/i.test(base + ' ')) return null;
        var there = hs.length > 0 && !/^(?:.*\s)?(?:new|add)\s/i.test(base);
        if (there) out.push([base + ' to ', base + ' to \u2026 (its end)', 'depth']);
        if (!/\d/.test(base) && !there) ['1.9"'].forEach(function (z) { if (!/coiled/i.test(base)) out.push([base + ' ' + z + ' from ', base + ' ' + z, 'size']); });
        out.push([base + ' from ', base + ' from \u2026 (where it hangs)', 'depth']);
        if (!there) out.push([base + ' from the wellhead to ', base + ' from the wellhead', 'depth']);
        return out;
    }
    function _innerBelow(env) {      // the first depth below the valve of the string it would go inside, as text to type; null when there is none or the engine is not there
        var S = _S(), M = env && env.model, ss = _modelStrings(env), h = null, syms = { sssv: 1, sssv_wr: 1, injv: 1, tester: 1, lubricator: 1, sstt: 1 }, L = _L(), d = null, D;
        if (!S || !_isObj(M)) return null;
        ss.forEach(function (x) { if (!x.in && x.role === 'tubing' && (x.id === env.sid || !h)) h = x; });
        if (!h || !Array.isArray(h.rows) || !(D = S.depths(M).byString[h.id])) return null;
        h.rows.forEach(function (r, i) { var e = L.entry(r.kind); if (e && _own(syms, e.sym)) d = D.rows[i].bot; });
        return d === null ? null : _plainDepth({ env: env }, _roundDown({ env: env }, d));
    }
    function complete(text, env) {
        env = _isObj(env) ? env : {};
        var t = String(text == null ? '' : text), cut = Math.max(t.lastIndexOf('\n'), t.lastIndexOf(';')), headTxt = t.slice(0, cut + 1), seg = t.slice(cut + 1), lead = /^\s*/.exec(seg)[0];
        var s = seg.slice(lead.length), lc = s.toLowerCase(), out = [], L = _L(), m;
        function add(full, label, kind) { if (out.length >= MAX_SUGGEST) return; var x = headTxt + lead + full; if (out.some(function (o) { return o.text === x; })) return; out.push({ text: x, label: label || full, kind: kind }); }
        if (!L || !_F()) return out;
        var u = _metric(env) ? ' m' : ' ft';
        if ((m = /^(sample|example|template|layout)\s+(.*)$/i.exec(s))) {
            var obj = m[1].toLowerCase() === 'template' ? _templates(L) : (m[1].toLowerCase() === 'layout' ? L.LAYOUTS : L.SAMPLES), q = m[2].toLowerCase();
            Object.keys(obj || {}).forEach(function (k) { var nm = (obj[k] && obj[k].name) || k; if (!q || k.toLowerCase().indexOf(q) === 0 || nm.toLowerCase().indexOf(q) === 0) add(m[1] + ' ' + k, m[1] + ' ' + k + ' \u2014 ' + nm, 'name'); });
            return out;
        }
        if ((m = /^(.*\s(?:above|below)\s+(?:the\s+)?)(\S*)$/i.exec(s)) || (m = /^((?:move|delete|remove|duplicate|copy|select)\s+(?:the\s+)?)(\S*)$/i.exec(s))) {
            var pre = m[1], q2 = m[2].toLowerCase(), M = env.model || null, seen = {};
            ['top perforation', 'bottom perforation', 'shoe', 'liner top', 'td', 'pbtd'].forEach(function (w) { if (/above|below/i.test(pre) && w.indexOf(q2) === 0) add(pre + w + ' ', w, 'ref'); });
            if (M && Array.isArray(M.strings)) M.strings.forEach(function (st) { if (st.role !== 'tubing' && env.sid !== st.id) return; st.rows.forEach(function (r) {
                // the name that reads back as this row's kind ("subsurface valve"), offered when the typed word starts one of its words
                var e = L.entry(r.kind); if (!e || e.pipe) return; var w = _itemName(r, e); if (w.charAt(0) === '[') return;
                if (!seen[w] && (!q2 || w.split(' ').some(function (x) { return x.indexOf(q2) === 0; }))) { seen[w] = 1; add(pre + w + ' ', w, 'ref'); }
            }); });
            if (/^row/.test('row'.slice(0, q2.length) ? q2 || 'row' : '')) add(pre.replace(/the\s+$/i, '') + 'row ', 'row N', 'ref');
            return out;
        }
        if ((m = _innerSuggest(s, env))) { m.forEach(function (x) { add(x[0], x[1], x[2]); }); if (out.length) return out; }
        if ((m = /^(.*\s(?:at|to|@)\s*)(\d[\d.,]*)$/i.exec(s))) { add(s + u, s + u, 'unit'); add(s + (u === ' m' ? ' ft' : ' m'), s + (u === ' m' ? ' ft' : ' m'), 'unit'); return out; }
        if ((m = /^(set|change)\s+(\S*)$/i.exec(s))) { FIELD_WORDS.forEach(function (f) { if (f[0].indexOf(m[2].toLowerCase()) === 0 && !/[./]/.test(f[0])) add(m[1] + ' ' + f[0] + ' of ', f[0], 'field'); }); return out; }
        if ((m = /^labels?\s*(\S*)$/i.exec(s))) { ['on', 'off', 'all', 'tools'].forEach(function (w) { if (w.indexOf(m[1].toLowerCase()) === 0) add('labels ' + w, 'labels ' + w, 'view'); }); return out; }
        if ((m = /^paper\s*(\S*)$/i.exec(s))) { ['a4', 'a3', 'letter', 'tabloid'].forEach(function (w) { if (w.indexOf(m[1].toLowerCase()) === 0) add('paper ' + w, 'paper ' + w.toUpperCase(), 'view'); }); return out; }
        if (s === '') { STARTERS.slice(0, MAX_SUGGEST).forEach(function (w) { add(w, w.trim(), 'start'); }); return out; }
        if (!/\s(?:at|to|above|below|@)\s/i.test(' ' + s + ' ')) {
            var words = s.split(' '), last = words[words.length - 1].toLowerCase(), base = words.slice(0, -1).join(' ');
            if (words.length === 1) STARTERS.concat(_innerFlag() ? INNER_START : []).forEach(function (w) { if (w.indexOf(lc) === 0 && w.trim() !== lc) add(w, w.trim(), 'start'); });
            var q3 = s.replace(/^(?:add|insert|place|put|set|run)\s+/i, '').replace(/^(?:the|a|an)\s+/i, ''), verb = s.slice(0, s.length - q3.length);
            if (q3.length >= 2) {
                var seen2 = {};
                (typeof L.search === 'function' ? L.search(q3) : []).forEach(function (e) {
                    var nm = String(e.name || '').toLowerCase();
                    if (!seen2[nm] && (nm.indexOf(q3.toLowerCase()) === 0 || nm.split(' ').some(function (w) { return w.indexOf(last) === 0; }))) { seen2[nm] = 1; add(verb + nm + (e.pipe ? ' to ' : ' at '), e.name, 'item'); }
                });
            }
            if (base === '' && 'undo'.indexOf(lc) === 0) add('undo', 'undo', 'start');
        }
        return out;
    }

    // ══ text readers ════════════════════════════════════════════════════════════════════════════════════
    function _cellNum(cell, dc) {      // a cell number with the decimal mark of the block (never the app setting when the block says otherwise)
        var t = String(cell == null ? '' : cell).replace(/[\s\u00a0\u2009\u202f]/g, '').replace(/^\u2212/, '-');
        if (t === '') return NaN;
        if (dc) { if (/^[-+]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, ''); t = t.replace(',', '.'); }
        else if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
        return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t) ? parseFloat(t) : NaN;
    }
    // feet and inches in one cell (30' 6", 30 ft 6 in, 30'-6", 30' 6): never read, always refused in one way, with the number to write → the text of the refusal | null.
    // every = anywhere in a line whose cells are not parted
    var FT_IN = "(\\d[\\d.,]*)[ \\u00a0]*(?:'|ft\\.?|feet|foot)[ \\u00a0]*", INCH = '(\\d[\\d.,]*(?:[ -]+\\d+\\/\\d+)?|\\d+\\/\\d+)', IN_W = '[ \\u00a0]*(?:"|ins?\\.?|inch(?:es)?)(?![a-z])';
    var FT_IN_CELL = new RegExp('^[-+\\u2212]?' + FT_IN + '(?:(?:-|\\u2013|,|and)?[ \\u00a0]*' + INCH + IN_W + '|-?' + INCH + ')$', 'i');
    var FT_IN_LINE = new RegExp(FT_IN + '(?:(?:-|\\u2013|and)?[ \\u00a0]*' + INCH + IN_W + '|-?((?:\\d|1[01])(?:[.,]\\d+)?(?:[ -]+\\d+\\/\\d+)?)(?=[ \\u00a0]*(?:$|[\\t;,|])|[ \\u00a0]+\\d))', 'i');
    function _feetIn(text, every) {
        var t = String(text == null ? '' : text).replace(/[\u2018\u2019\u2032\u00b4`]/g, "'").replace(/[\u201c\u201d\u2033]|''/g, '"').trim(), m = (every ? FT_IN_LINE : FT_IN_CELL).exec(t);
        if (!m || (every === 'inch' && !m[2])) return null;      // 'inch': a bare number behind the feet is a cell of its own (7000' 3.5)
        var p = /^(?:(\d+(?:[.,]\d+)?)(?:[ -]+|$))?(?:(\d+)\/(\d+))?$/.exec(m[2] || m[3]), inch = p ? (p[1] ? +p[1].replace(',', '.') : 0) + (p[2] ? p[2] / p[3] : 0) : NaN, v = /^\d+$/.test(m[1]) && inch < 12 && t.charAt(0) !== '-' ? Math.round((+m[1] + inch / 12) * 1000) / 1000 : NaN;
        return 'Feet and inches in one cell are not read: ' + _q(m[0]) + '. Write one number' + (_fin(v) ? ', here ' + String(v).replace('.', _F() && _F().dc() ? ',' : '.') + ' ft' : ' in feet') + ', and do so for the whole column.';
    }
    // ── feet and inches in the cells of a table (docs/V62-PLAN.md 7.2) ──
    // Lengths, top and bottom depths, running totals, formation tops and joints; never a size or a weight. Certain with both marks: 30' 6 1/2", 30 ft 6 in. Asked with one mark (30' 6), as 30-6
    // or 30 6 under a heading that says feet and inches, and in two columns Feet and Inches. All else is refused. _feetIn above stays what the survey table and the typed lines say.
    // One switch per form: false = refused again
    var FT_IN_ON = { marks: true, one: true, dash: true, cols: true };
    var FI_FT = "(\\d{1,3}(?: \\d{3})+|\\d[\\d.,]*) ?(?:'|ft\\.?|feet|foot) ?(?:-|,|and|&)? ?", FI_IN = '(\\d+(?:[.,]\\d+)?(?:[ -]\\d+\\/\\d+)?|\\d+\\/\\d+)', FI_W = '(\\d+(?:[.,]\\d+)?(?:[ -]\\d+\\/\\d+)?)', FI_M = ' ?(?:"|ins?\\.?|inch(?:es)?)';
    var FI_BOTH = new RegExp('^' + FI_FT + FI_IN + FI_M + '$', 'i'), FI_ONE = new RegExp('^' + FI_FT + FI_IN + '$', 'i'), FI_ONE2 = new RegExp('^(\\d+)(?: ?- ?| )' + FI_W + FI_M + '$', 'i'), FI_DASH = new RegExp('^(\\d+) ?- ?' + FI_W + '$'), FI_GAP = new RegExp('^(\\d+) ' + FI_W + '$');
    // a heading that says it: Length (ft-in), ft/in, feet and inches, (' - ")
    var FI_HEAD = /(^|[\s(\[,])(?:(?:ft|feet|foot)'?|')\.?\s*(?:[-\/&+,:]|and\b)?\s*(?:ins?|inch(?:es)?|")\.?"?(?=\s*(?:$|[)\],;:]))/i;
    function _fiNorm(t) { return _fracs(_norm(String(t == null ? '' : t).replace(/\u2212/g, '-'))).replace(/''/g, '"'); }
    function _fiHead(t) { return FI_HEAD.test(_fiNorm(t)); }
    function _fiClean(t) { return _fiNorm(t).replace(FI_HEAD, '$1ft'); }      // the heading for the readers: feet, whatever way it says feet and inches
    function _inchNum(t) { var m = /^(\d+)(?:[.,](\d+))?$/.exec(t), f = m ? null : /^(?:(\d+)[ -])?(\d+)\/(\d+)$/.exec(t); return m ? parseFloat(m[1] + '.' + (m[2] || '0')) : (f && +f[2] < +f[3] ? (f[1] ? +f[1] : 0) + f[2] / f[3] : NaN); }
    function _fiNum(v) { var t = String(Math.round(v * 1000) / 1000); return _F().dc() ? t.replace('.', ',') : t; }
    // one cell under a heading. head = 'ftin' | 'ft' | '' (no unit there) | 'other' (metres, inches ...) | 'title' (another unit in the lines above the headings) | 'mine' (another unit chosen by hand); src = the heading for the text; dc = the page reads a decimal comma
    // → null: not in feet and inches | {v (ft), sure, way: 'marks'|'one'|'dash', say} | {bad: <text>, way}
    function _ftInVal(cell, head, src, dc) {
        var t = _fiNorm(cell), neg = /^[-+]/.exec(t), q = _q(String(cell == null ? '' : cell).trim(), 24), un = src ? ' under ' + _q(src, 30) : '', way = null, m, ft, inch, v, d;
        if (!/\d/.test(t)) return null;
        if (neg) t = t.slice(1).trim();
        if ((m = FI_BOTH.exec(t))) way = 'marks'; else if ((m = FI_ONE.exec(t))) way = 'one';
        else if ((m = FI_ONE2.exec(t))) { if (!(_inchNum(m[2]) < 12)) return null; way = 'one'; }      // 30 6": one mark; 1 234" is a number of inches
        else if ((m = FI_DASH.exec(t))) { if (head !== 'ftin' && !(_inchNum(m[2]) < 12)) return null; way = 'dash'; }      // 9000-9400 is a depth from and to
        else if (!/^\d{1,3}(?: \d{3})+(?:[.,]\d+)?$/.test(t) && (m = FI_GAP.exec(t))) way = 'gap';      // 30 6; 9 450 is one number
        else if (head === 'ftin' && !neg && (m = /^(\d+)[.,](\d+)$/.exec(t)) && +m[2] > 0) {
            d = +m[2]; return { way: 'dec', bad: q + un + (d < 12 ? ' can be ' + _fiNum(parseFloat(m[1] + '.' + m[2])) + ' ft or ' + m[1] + ' ft ' + d + ' in, that is ' + _fiNum(+m[1] + d / 12) + ' ft. Write ' + m[1] + "' " + d + '\u2033, or head the column with ft alone.' : ' has decimals, and the heading says feet and inches. For ' + _fiNum(parseFloat(m[1] + '.' + m[2])) + ' ft head the column with ft alone.') };
        }
        else if (head === 'ftin' && (m = /^(\d+)[ -](\d+\/\d+)$/.exec(t)) && _fin(_inchNum(m[2]))) return { way: 'dec', bad: q + un + ' can be ' + m[1] + ' ft ' + m[2] + ' in or ' + m[1] + ' ' + m[2] + ' ft. Write ' + m[1] + "' " + m[2] + '\u2033, or one number in feet.' };
        else return null;
        ft = /^\d+$/.test(m[1]) ? +m[1] : ((/^\d{1,3}(?: \d{3})+$/.test(m[1]) || (dc ? /^\d{1,3}(?:\.\d{3})+$/ : /^\d{1,3}(?:,\d{3})+$/).test(m[1])) ? +m[1].replace(/[ .,]/g, '') : NaN); inch = _inchNum(m[2]); v = ft + inch / 12;
        var ok = _fin(v) && inch < 12 && !neg, sayV = m[1] + ' ft ' + m[2] + ' in';
        if (way === 'gap' && head !== 'ftin') return { way: way, bad: q + un + ' holds two numbers.' + (ok ? ' For ' + sayV + ' write ' + _fiNum(v) + ', or say feet and inches in the heading: ft-in.' : ' Write one number.') };
        if (way === 'dash' && head !== 'ftin') return { way: way, bad: q + un + ' can be ' + sayV + ' or a depth from and to.' + (ok ? ' For feet and inches write ' + _fiNum(v) + ' ft, or say so in the heading: ft-in.' : ' Write one number.') };
        if (head === 'mine') return { way: way, bad: q + un + ' is in feet and inches, and another unit is chosen for this column. Choose Feet.' };
        if (head === 'other' || head === 'title') return { way: way, bad: q + ' is in feet and inches, and ' + (head === 'title' ? 'the lines above the headings give' : 'the heading ' + _q(src, 30) + ' gives') + ' another unit. Correct one of them.' };
        if (neg) return { way: way, bad: q + un + ' has a minus or a plus in front of feet and inches. Write one number in feet.' };
        if (!_fin(ft)) return { way: way, bad: q + un + ' has decimals in the feet, and inches beside them. Write one number in feet.' };
        if (!_fin(inch)) return { way: way, bad: q + un + ': ' + _q(m[2], 12) + ' is not a number of inches. Write one number in feet.' };
        if (!(inch < 12)) return { way: way, bad: q + un + ' says ' + m[2] + ' inches, and a foot has 12. Write one number in feet.' };
        if (way === 'gap') way = 'dash';
        if (!FT_IN_ON[way]) return { way: way, bad: 'Feet and inches are not read here: ' + q + un + '. Write one number, here ' + _fiNum(v) + ' ft, and do so for the whole column.' };
        return { v: v, sure: way === 'marks', way: way, say: sayV };
    }
    // one column. vals = its cells; list = they are parts of a line, where a space can part two joints (31 30) → {c: [null | {v, …}], n: how many are in feet and inches, bad: {i, t} | null}
    function _ftInCol(vals, head, src, dc, list) {
        var out = { c: vals.map(function (x) { var r = _ftInVal(x, head, src, dc); return list && r && r.way === 'gap' ? null : r; }), n: 0, bad: null };
        // 5-6, 9-31, 31-62 are depths from and to as soon as one of the pairs cannot be feet and inches
        if (head !== 'ftin' && vals.some(function (x, i) { return !out.c[i] && /^\d[\d.,]*(?: ?[a-z']+)? ?(?:-|\bto\b) ?\d/i.test(_fiNorm(x)); })) out.c = out.c.map(function (r) { return r && r.way === 'dash' ? null : r; });
        out.c.forEach(function (r, i) { if (!r) return; if (r.bad) { out.bad = out.bad || { i: i, t: r.bad }; return; } out.n++; });
        return out;
    }
    // the number for the readers that work on text: read alike with a decimal point and a decimal comma, and never as a thousands group (10.375)
    function _fiText(v) { var t = String(Number(v.toFixed(9))); return (/\.\d{3}$/.test(t) ? t + '0' : t) + ' ft'; }
    // the questions of the columns Q = [[<what _ftInCol gave>, its cells, the heading]], one for all of their cells. The example is the first cell that has inches
    function _fiAsk(out, Q) {
        var a = [], x, r;
        Q.forEach(function (q) { q[0].c.forEach(function (c, i) { if (c && !c.sure) a.push({ r: c, t: String(q[1][i]).trim(), src: q[2] }); }); });
        x = a.filter(function (z) { return z.r.v % 1 > 1e-9; })[0] || a[0]; r = x && x.r;
        if (x) _doubt(out, 'ftIn', _q(x.t, 24) + (x.src ? ' under ' + _q(x.src, 30) : '') + ' is read as ' + r.say + ', ' + _fiNum(r.v) + ' ft' + (r.way === 'one' ? ': one of the two marks is missing' : '') + '.' + (a.length > 1 ? ' ' + (a.length - 1) + ' more ' + (a.length === 2 ? 'cell is' : 'cells are') + ' read in the same way.' : ''), x.t.replace(/"/g, '\u2033').slice(0, 24) + ' is ' + r.say);
    }
    // Plain numbers in a column with feet and inches, once their units are known. a = [{j: the column, t: the cell, v: its number, src: its heading, met: it can be in metres, as nothing gives its unit and the page is in
    // metres, said: a heading or a line above says feet}]. They are read in feet. Asked: one that can be in metres, and 30.6, which can be 30 ft 6 in as well; 30.65 in the same column says that the decimals are feet. A
    // number whose cell or line has a unit is not in a, and 0 is 0 in both units. what = 'lengths' | 'depths', or z.what
    function _fiPlain(out, a, what) {
        var by = {}, ask, x, p; a = a.filter(function (z) { return z.v !== 0; });
        a.forEach(function (z) { var m = /^\d+[.,](\d+)$/.exec(_fiNorm(z.t)); z.dec = m && +m[1] > 0 ? m[1] : ''; if (z.dec) (by[z.j] = by[z.j] || []).push(z); });
        Object.keys(by).forEach(function (j) { var two = by[j].every(function (z) { return z.dec.length < 3 && +z.dec < 12; }); by[j].forEach(function (z) { z.two = two; }); });
        ask = a.filter(function (z) { return z.met || z.two; }); x = ask.filter(function (z) { return z.met && z.two; })[0] || ask[0]; if (!x) return;
        p = String(x.t).trim().split(/[.,]/);
        _doubt(out, 'ftInNum', String(x.t).trim() + ' stands' + (x.src ? ' under ' + _q(x.src, 30) : '') + ' between ' + (x.what || what) + ' in feet and inches' + (x.met && !x.said ? ', without a unit' : '') + '. It is read as ' + _fiNum(x.v) + ' ft, not as ' + (x.met ? _fiNum(x.v) + ' m' + (x.two ? ' or ' : '') : '') + (x.two ? p[0] + ' ft ' + (+p[1]) + ' in' : '') + '.' + (x.met ? ' For metres write m behind it.' : '') +
            (ask.length > 1 ? ' ' + (ask.length - 1) + ' more ' + (ask.length === 2 ? 'number is' : 'numbers are') + ' read in the same way.' : ''), String(x.t).trim() + ' is a number of feet');
    }
    // A typed line with feet and inches stays refused. Where they are what the refusal is about, the line with one number of feet is written out: only when it reads, and when the inches cannot be a size that the line
    // leaves out ("casing to 8000 ft 7" 29#" is 7" casing). src = one command, text = the words of the refusal, plan = they come from the step after the reading → text | null (the words of the refusal stay)
    var FI_TYPED = new RegExp("(^|[\\s(,@~-])(\\d{1,3}(?:[.,]\\d{3})+|\\d+) ?('|ft\\.?|feet|foot) ?(?:-|and )? ?" + FI_IN + ' ?("|ins?\\.?|inch(?:es)?)(?![a-z\\d\\/])', 'gi');
    function _fiLine(src, env, text, plan) {
        if (_offering) return null;
        var P = [], dc = _F().dc(), line = _fiNorm(src), num = function (v) { v = String(Math.round(v * 1000) / 1000); return dc ? v.replace('.', ',').replace(/^(\d{1,3},\d{3})$/, '$10') : v; };
        var l = line.replace(FI_TYPED, function (x, a, ft, fm, inch, im) {
            var n = _inchNum(inch), f = /^\d+$/.test(ft) ? +ft : ((dc ? /^\d{1,3}(?:\.\d{3})+$/ : /^\d{1,3}(?:,\d{3})+$/).test(ft) ? +ft.replace(/[.,]/g, '') : NaN), z = { x: x.slice(a.length), f: f, n: n, inch: inch, v: f + n / 12, ok: n < 12 && _fin(f), one: (fm === "'") === (im === '"') };
            P.push(z); return z.ok ? a + num(z.v) + ' ft' : x;
        });
        // marks of two kinds (8000 ft 7"): the inch mark is that of a size. And a question about a name or a note is about its words
        if (!P.length || P.some(function (z) { return !z.one; }) || /\bwhole (?:name|text)\b|\bquote marks\b/.test(text)) return null;
        var nums = function (t) { return t.match(/\d+(?:[.,]\d+)*/g) || []; }, own = nums(P.map(function (z) { return z.x; }).join(' ')), said = /(?:^|[\s(])"(?=\S)[^"]*\d[^"]*"/.exec(text), about = !!said && nums(said[0]).every(function (n) { return own.indexOf(n) !== -1; });      // what the refusal quotes first is one of these numbers
        if (plan && !(about && /\bnot used\b/.test(text))) return null;      // "There is no row 99", "There is no tubing to hang it in": not about these numbers
        var c = P.every(function (z) { return z.ok; }) && l.length < 150 && !/[<>]/.test(l) && _reads(l, env) ? _quietCmd(l, env) : null, a = c ? c.args : {}, J = a.lens || a.pups || (Array.isArray(a.v) ? a.v : null), z = null, two = '', c2;
        if (J && !J.every(function (v) { return P.some(function (q) { return Math.abs(q.v - v) < 1e-3; }); })) c = null;      // 30' 6", 31.6: the other lengths of a list can be feet and inches as well
        if (!c) return about && /^The number "[^"]*" after "[^"]*" was not used\.$/.test(text) && !_sizeOpen(line.replace(FI_TYPED, function (x, s, ft, fm) { return s + ft + (fm === "'" ? "'" : ' ft'); }), env) ? 'Feet and inches are not read in a typed line: ' + _q(P[0].x, 24) + '. Write one number in feet.' : null;
        var open = _sizeOpen(l, env); if (open === 'pipe') return null;
        if (open) z = P.filter(function (q) { return q.n >= 1 && (c.op === 'place' || /[.,\/]/.test(q.inch) || _near(_listed().od, q.n) !== null); })[0];
        if (z) {      // "packer at 8000' 7"": the inches can be the size of the tool: both lines are written out, or none. Joints have a listed pipe size
            two = P.length === 1 && c.op === 'place' ? line.replace(z.x, num(z.f) + ' ft').replace(new RegExp('(^|\\s)(?=' + String(a.typed).replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&') + '(?:\\s|$))', 'i'), function (x) { return x + z.inch + '" '; }) : '';
            c2 = two && _reads(two, env) ? _quietCmd(two, env) : null; if (!c2 || c2.op !== 'place' || !_fin(c2.args.size_in) || Math.abs(c2.args.size_in - z.n) > 1e-6) return null;
        }
        return 'Feet and inches are not read in a typed line. Write: ' + l + '.' + (z ? ' If ' + z.inch + '" is its size, write: ' + two + '.' : '');
    }
    function _quietCmd(line, env) { var keep = _tvdSeen, r = null; _offering++; try { r = _one(line, env); } catch (e) { r = null; } _offering--; _tvdSeen = keep; return r && r.cmd ? r.cmd : null; }
    // does this line leave out the size of what it makes? → 'pipe' (a string, a casing, a hole) | 'tool' | ''
    function _sizeOpen(line, env) { var c = _quietCmd(line, env), a = c ? c.args || {} : {}; return a.size_in !== null && a.dia_in !== null ? '' : (/^(?:casing|stringTo|openHole|innerTo)$/.test(c.op) ? 'pipe' : 'tool'); }
    // a line whose cells are not parted: the words of _feetIn with the way out → text | null
    function _fiParted(t, every) { var m = _feetIn(t, every); return m && m.replace(/^Feet and inches in one cell are not read: /, 'Feet and inches are read only in cells that are parted: ').replace(/\. Write one number/, '. Put a tab between the cells, or write one number'); }
    // the headings Feet and Inches, one of each, wherever they stand: H = the headings read, free(k) = the column has no other meaning → [feet, inches] | null
    function _fiPairAt(H, free) { var f = [], n = []; H.forEach(function (h, k) { if (!free(k)) return; if (/^(?:feet|ft|foot)$/.test(h.words)) f.push(k); else if (/^(?:inch|inches|ins?)$/.test(h.words)) n.push(k); }); return f.length === 1 && n.length === 1 ? [f[0], n[0]] : null; }
    // two columns, Feet and Inches (or Length (ft) and Length (in)): one length when the feet are whole and every inch is below 12. a, b = their cells → [ft | null], with .bad = the first line that is none
    function _ftInPair(a, b, dc) {
        var n = 0, out = a.map(function (x, i) {
            var f = _fiNorm(x).replace(dc ? /\.(?=\d{3}(?!\d))/g : /,(?=\d{3}(?!\d))/g, ''), q = _fiNorm(b[i]), v; if (/^-*$/.test(f)) f = ''; if (/^-*$/.test(q)) q = '';
            if (f === '' && q === '') return null;
            v = (f === '' ? 0 : (/^\d+(?:[.,]0+)?$/.test(f) ? parseInt(f, 10) : NaN)) + (q === '' ? 0 : (_inchNum(q) < 12 ? _inchNum(q) / 12 : NaN)); n++; return v;
        });
        out.forEach(function (v, i) { if (v !== null && !_fin(v) && out.bad === undefined) out.bad = i; }); if (!n || (!FT_IN_ON.cols && out.bad === undefined)) out.bad = 0;
        return out;
    }
    function _fiPairBad(a, b, x, y) { return _q(String(x || '').trim() || '-', 12) + ' and ' + _q(String(y || '').trim() || '-', 12) + ' under ' + _q(a, 30) + ' and ' + _q(b, 30) + ' are not read as feet and inches: the feet have to be whole and the inches below 12. Write one length in feet.'; }
    // the decimal mark of a block of cells: env.dc when given; else WTS_import.detect; a block whose only marked numbers look like 2,500 (a
    // thousands group or a decimal comma) is ambiguous and takes the app setting, and says so
    function _decimalMark(cells, env) {
        if (env && typeof env.dc === 'boolean') return { dc: env.dc, how: 'set' };
        var point = false, comma = false, groupOnly = true, seen = false;
        cells.forEach(function (c) {
            var t = String(c).trim();
            if (/^[-+]?\d{1,3}(,\d{3})+$/.test(t) || /^[-+]?\d{1,3}(\.\d{3})+$/.test(t)) { seen = true; if (/\./.test(t)) point = point || false; return; }
            if (/^[-+]?\d+\.\d+$/.test(t) || /^[-+]?\d{1,3}(,\d{3})+\.\d+$/.test(t)) { point = true; groupOnly = false; }
            if (/^[-+]?\d+,\d+$/.test(t) && !/^[-+]?\d{1,3},\d{3}$/.test(t) || /^[-+]?\d{1,3}(\.\d{3})+,\d+$/.test(t)) { comma = true; groupOnly = false; }
        });
        var I = G.WTS_import, det = null;
        if (I && typeof I.detect === 'function') { try { var d = I.detect([cells]); det = d && typeof d.decimalComma === 'boolean' ? d.decimalComma : null; } catch (e) { det = null; } }
        var app = _F() ? _F().dc() : false;
        if (point && !comma) return { dc: false, how: 'detected' };
        if (comma && !point) return { dc: true, how: 'detected' };
        if (point && comma) return { dc: det !== null ? det : app, how: 'mixed' };
        if (seen && groupOnly) return { dc: app, how: 'ambiguous' };
        return { dc: det !== null ? det : app, how: det !== null ? 'detected' : 'setting' };
    }
    function _splitLines(text) { return String(text == null ? '' : text).replace(/^\ufeff/, '').split(/\r?\n/).map(function (l) { return l.replace(ZW, ''); }).filter(function (l) { return l.trim() !== ''; }); }
    // may a line above the headings be left out as a title? Never one that looks like a row: three cells or more, or two numbers of their own (the lines of the table)
    // a row of an aligned table is one too: "Bit    9,222.89 ft    9,224.08 ft    10 in"
    var NUM_CELL = /^[-+\u2212]?\d[\d.,]*(?:[-\s]\d+\/\d+)?\s*(?:ft|feet|m|metres?|meters?|in|ins|inch(?:es)?|mm|cm|"|″|'|ppf|lbs?\/ft|kg\/m)?$/i;
    function _above(l) { return !(String(l).trim().split(/\s{2,}|\t/).filter(function (x) { return NUM_CELL.test(x); }).length > 1 && String(l).trim().split(/\s{2,}|\t/).length > 2) && !(/\d/.test(l) && !/[a-z]/i.test(l) && String(l).trim().split(/[\s;|\t]+|,(?=\s|$)|,(?=[-+]?\d+\.)/).filter(function (x) { return /^[-+\u2212]?\d+(?:[.,]\d+)?$/.test(x); }).length > 1) && !/(?:[^\t]*\t){2}|(?:[^;]*;){2}|(?:[^|]*\|){2}|(?:"[^"]*"|[^,"]*),(?:"[^"]*"|[^,"]*),(?:"[^"]*"|[^,"]*),/.test(String(l).trim()) && (String(l).match(/(?:^|\s)-?\d+[.,]\d+(?=\s|$)/g) || []).length < 2; }
    // a table with upright lines between its cells ("| Dover | 9450 |") is one with tabs; the line of dashes under its headings goes
    // The first and the last upright line are the edges of the table only when every line has them. Else one at the start of a row stands behind an empty first cell. A row with another number of cells than the headings is named (r.bad), never shifted
    function _bars(lines) {
        // titles above the table have no upright line: they stay as they are
        var t0 = 0; while (t0 < lines.length && lines[t0].indexOf('|') === -1 && _above(lines[t0])) t0++;
        if (lines.length - t0 < 2 || !lines.slice(t0).every(function (l) { return l.indexOf('|') !== -1 || /^[\s:+=_-]*$/.test(l); })) return lines;
        var keep = lines.map(function (l, i) { return { l: l, i: i }; }).slice(t0).filter(function (x) { return !/^[\s|:+=_-]+$/.test(x.l); }); if (!keep.length) return lines;
        var lead = keep.every(function (x) { return /^\s*\|/.test(x.l); }), end = keep.every(function (x) { return /\|\s*$/.test(x.l); }), bad = null, n = 0;
        var out = keep.map(function (x, k) {
            var t = x.l; if (lead) t = t.replace(/^\s*\|/, ''); if (end) t = t.replace(/\|\s*$/, '');
            var c = t.split('|').map(function (q) { return q.trim(); }); if (!k) n = c.length;
            if (c.length !== n && !bad) bad = { at: x.i, l: x.l.trim(), n: c.length, want: n };
            return c.join('\t');
        });
        out = Object.assign(lines.slice(0, t0).concat(out), bad ? { bad: bad } : {});
        out.at = lines.slice(0, t0).map(function (x, i) { return i; }).concat(keep.map(function (x) { return x.i; }));
        return out;
    }
    function _barBad(b) { return 'Line ' + (b.at + 1) + ' (' + _q(b.l, 50) + ') has ' + _plural(b.n, 'cell', 'cells') + ', and the headings have ' + b.want + ', so it is not clear which value belongs under which heading. Put the same number of upright lines in every line, also for an empty cell.'; }
    function _cells(line, delim) {
        if (delim === 'space') return line.trim().split(/\s{2,}|\t/).map(function (c) { return c.trim(); });
        // a quote mark opens a quoted cell only when one that closes it stands at the end of a cell: else it is the inch mark ("OD body" with the unit " under it)
        var out = [], cur = '', q = false, sep = delim === 'tab' ? '\t' : delim, closes = function (k) { for (k++; k < line.length; k++) if (line.charAt(k) === '"') { if (line.charAt(k + 1) === '"') { k++; continue; } var r = line.slice(k + 1).replace(/^ +/, ''); return r === '' || r.charAt(0) === sep; } return false; };
        for (var i = 0; i < line.length; i++) {
            var c = line.charAt(i);
            if (q) { if (c === '"') { if (line.charAt(i + 1) === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
            // a mark that is alone in its cell is the inch mark, also when the next column has one too (a row of units: " and ")
            if (c === '"' && cur.trim() === '' && line.slice(i + 1).replace(/^ +/, '').charAt(0) !== sep && closes(i)) { q = true; cur = ''; continue; }
            if (c === (delim === 'tab' ? '\t' : delim)) { out.push(cur.trim()); cur = ''; continue; }
            cur += c;
        }
        out.push(cur.trim());
        return out;
    }
    function _cellsLoose(line) {
        var w = String(line).trim().split(/\s+/), cells = [], k = w.length;
        while (k > 0) {
            var x = w[k - 1];
            if (/^[-+\u2212]?\d[\d.,]*(?:\s*(?:m|ft|in|mm|'|"|#|jts?|joints?|lb\/ft|kg\/m|ppf))?$/i.test(x)) { cells.unshift(x); k--; continue; }
            if (k > 1 && /^(?:m|ft|in|mm|jts?|joints?|lb\/ft|kg\/m|ppf)$/i.test(x) && /^[-+\u2212]?\d[\d.,]*$/.test(w[k - 2])) { cells.unshift(w[k - 2] + ' ' + x); k -= 2; continue; }
            break;
        }
        return [w.slice(0, k).join(' ')].concat(cells);
    }
    function _delim(lines, app) {
        var f = lines[0] || '';
        if (f.indexOf('\t') !== -1) return 'tab';
        if (lines.length > 1 && f.indexOf(';') === -1 && _spans(f).length > 1 && lines.every(function (l) { return /\S\s{2,}\S/.test(l); })) return 'space';      // aligned columns: a comma in them is one of a number, or stands before a unit
        var semi = (f.match(/;/g) || []).length, comma = (f.match(/,/g) || []).length;
        if (semi && semi >= comma) return ';';
        if (comma && app && (/[a-z)\]],\s*[a-z]/i.test(f) || /"/.test(f)) && lines.length > 1 && lines.every(function (l) { return _cells(l, ',').length === _cells(f, ',').length; })) return ',';
        if (comma && !app) { var nq = _cells(f, ',').length; if (lines.every(function (l) { return (l.match(/,/g) || []).length === comma; }) || (nq > 1 && lines.every(function (l) { return _cells(l, ',').length === nq; }))) return ','; }
        if (/\S\s{2,}\S/.test(f) || lines.length > 1) return 'space';
        return comma ? ',' : 'space';
    }
    var COLS = [
        ['no', ['no', 'nr', 'number', 'seq', 'jt no', 'joint no', 'item no', 'row', 'row no', 'line', 'line no', 'n']], ['unit', ['unit', 'units', 'uom', 'unit of measure']], ['name', ['description', 'desc', 'name', 'component', 'equipment', 'item', 'item description', 'type', 'tool', 'details', 'assembly', 'joint tool', 'tool description', 'equipment description', 'component description', 'component name', 'string component', 'tubular', 'tubulars', 'item name', 'item or tool', 'tool name']],
        ['sealBore', ['seal bore', 'sealbore', 'seal bore id', 'polished bore']], ['od', ['od', 'o d', 'outside diameter', 'outer diameter', 'body od', 'pipe od', 'tube od', 'tubing od', 'casing od', 'nominal od', 'nom od', 'pipe size', 'size', 'nominal size', 'nom size', 'outside dia', 'outer dia', 'max od', 'maximum od', 'od max', 'od body', 'od pipe', 'od tube', 'od nominal', 'od nom', 'outer diam', 'outside diam', 'external diameter', 'external dia']], ['id', ['id', 'i d', 'inside diameter', 'inner diameter', 'body id', 'pipe id', 'tube id', 'nominal id', 'nom id', 'bore', 'inside dia', 'inner dia', 'min id', 'minimum id', 'id min', 'id body', 'id pipe', 'id tube', 'id nominal', 'id nom', 'inner diam', 'inside diam', 'internal diameter', 'internal dia', 'internal diam']],
        ['len', ['length', 'len', 'lgth', 'joint length', 'measured length', 'meas length', 'tally', 'footage', 'tally length', 'effective length', 'eff length', 'net length', 'made up length', 'section length', 'length in hole', 'gross length', 'length run', 'run length']], ['range', ['interval', 'depth range', 'depth interval', 'from to', 'top bottom', 'top base', 'top to bottom']], ['count', ['jts', 'joints', 'qty', 'quantity', 'count', 'no of joints', 'number of joints', 'pcs']],
        ['wt', ['weight', 'wt', 'lb ft', 'ppf', 'kg m', 'nominal weight', 'nom weight', 'nominal wt', 'nom wt', 'lin weight', 'lin wt', 'linear weight', 'linear wt', 'unit weight', 'unit wt', 'weight per foot', 'weight per metre', 'weight per meter', 'pipe weight']], ['grade', ['grade', 'steel grade', 'material', 'material grade', 'pipe grade']], ['conn', ['connection', 'conn', 'thread', 'threads', 'connection type']],
        ['top', ['top', 'top depth', 'from', 'depth from', 'depth top', 'top md']], ['bot', ['bottom', 'btm', 'depth to', 'bottom depth', 'to', 'depth', 'depth bottom', 'set depth', 'setting depth', 'bottom md']],
        ['cum', ['cum', 'cumulative', 'cum length', 'cumulative length', 'running total', 'total']], ['serial', ['serial', 'serial no', 'serial number', 's n', 'sn']],
        ['partNo', ['part', 'part no', 'part number', 'p n', 'pn']], ['maker', ['maker', 'manufacturer', 'make', 'vendor', 'supplier']],
        ['string', ['string', 'string name', 'on string']], ['equip', ['type or model', 'model']], ['note', ['note', 'notes', 'remark', 'remarks', 'comment', 'comments']],
        ['nom', ['length is']], ['how', ['joints are']], ['skip', ['code', 'group', 'rating', 'top tvd', 'bottom tvd']]
    ];
    // ── headings: one reading for the pasted tally, tops and joints ──
    // A heading is its words, a unit and what the depth is measured along. A unit is never dropped: an inch, mm, cm or km length is converted, one
    // that is not known is kept as bad and refused where the column is needed (plan section 17.8, type1-8)
    var ODD_UNIT = /^(?:yds?|yards?|miles?|mi|dm|fathoms?|klbs?|klbf|kips?|lbf|kgf?|t|te|tons?|tonnes?|mt|dan|kn|n|rad|radians?|grad|gon)$/i;
    var KM = { cat: 'length', unit: 'km', metric: true, toCanon: function (v) { return v * 1000 / 0.3048; } };
    function _unitOf(text) { var t = String(text || '').trim(); return /^(?:km|kms|kilomet(?:er|re)s?)$/i.test(t) ? KM : (/^ins\.?$/i.test(t) ? _F().unitWord('in') : /^(milli|centi)met(?:re|er)s?$/i.test(t) ? _F().unitWord(/^m/i.test(t) ? 'mm' : 'cm') : _F().unitWord(_perLen(t))); }
    // "lbs/ft", "lbf/ft", "lb per ft", "lb_per_ft", "kg / m", "kg per metre": one unit, however it is written
    function _perLen(t) { return String(t).replace(/(^|[^a-z])(?:#|lbs?|lbf|lbm|pounds?)[\s_.]*(?:\/|per)[\s_]*(?:ft|foot|feet)(?![a-z])/ig, '$1lb/ft').replace(/(^|[^a-z])kgs?[\s_.]*(?:\/|per)[\s_]*(?:m|metres?|meters?)(?![a-z])/ig, '$1kg/m'); }
    function _asLen(w) { return w && w.cat === 'lengthSmall' ? { cat: 'length', unit: w.unit, metric: w.metric, toCanon: function (v) { return w.toCanon(v) / 12; } } : w; }
    var REF_WORD = /^(?:md|md(?:rkb|rt|brt|kb|df|bdf)|tvd|tvd(?:rkb|rt|brt|kb|df|bdf)|tvdss|sstvd|tvdmsl|tvdsubsea|subsea|ss|ssl|msl)$/i, REF_GLUED = /^(usft|ftus|ft|feet|f|mts|mtrs?|metres?|meters?|m)(md|ah|ahd|tvdss|tvd|ss)?(?:rkb|kb|rt|brt|bdf|bkb|df|dfe)*$/i;
    // the unit of a glued heading ("mBRT", "ftKB", "usft"); a US survey foot is a foot here (0.02 ft at 10,000 ft)
    function _gUnit(g) { return _F().unitWord(/f/i.test(g) ? 'ft' : 'm'); }
    // words in brackets that say how a depth is measured, or which one it is, and are no unit
    var SOFT = /^(?:from|below|under|along|hole|depth|depths|drill|drilling|floor|rotary|table|kelly|bushing|top|bottom|base|measured|total|actual|planned|approx|est|estimated|average|avg|one|per|joint|joints|jt|jts|max|min|nominal|the|of|in|or|and|grid|true|north|survey|corrected|n|no|ref|reference|datum)$/i;
    function _refOf(w) { return /ss|sub|msl/i.test(w) ? 'tvdss' : (/tvd/i.test(w) ? 'tvd' : 'md'); }
    var LOW_END = /^(?:(?:distance|dist|height|length|len|cum|cumulative|cum length)\s+)?(?:(?:from|above|off|to)\s+(?:the\s+)?(?:bit|bottom|btm)|(?:from|above|off)\s+(?:the\s+)?(?:shoe|end|lower end))(?: of (?:the )?(?:string|tools?|bit))?$/;
    function _hdr(text) {      // a heading → {key, unit:<unit>|null, bad:<a unit that is not known>|null, ref:'md'|'tvd'|'tvdss'|null, words, src}
        var src = String(text || '').trim(), out = { key: null, unit: null, bad: null, ref: null, words: '', src: src }, t = _perLen(_norm(src)), add = [];
        function ref(r) { if (!out.ref || out.ref === 'md' || r === 'tvdss') out.ref = r; }
        function unitTxt(c) {      // "ft", "m MD", "ftKB", "lb/ft": true when nothing is left over
            // "in m", "depths in ft MD": the word in before a unit is no inch (flow3-1)
            c = c.replace(/(^|\s)in\s+(?=(\S+))/ig, function (x, a, w) { return _unitOf(w) || REF_GLUED.test(w) || ODD_UNIT.test(w) ? a : x; });
            var u = _unitOf(c), rest = [];
            if (u) { out.unit = out.unit || u; return true; }
            c.replace(/^((?:ft|feet|m)[a-z]*)-(?=[a-z])/i, '$1 ').split(/[\s,]+/).filter(Boolean).forEach(function (w) {
                var g = REF_GLUED.exec(w);
                if (REF_WORD.test(w)) ref(_refOf(w)); else if (/^(?:rkb|kb|rt|brt|df|bdf|each|measured|meas|nominal|nom)$/i.test(w)) return; else if (g) { out.unit = out.unit || _gUnit(g[1]); if (g[2]) ref(_refOf(g[2])); }
                else if ((u = _unitOf(w))) out.unit = out.unit || u; else rest.push(w);
            });
            if (!rest.length) return true;
            if (rest.some(function (w) { return ODD_UNIT.test(w); })) { out.bad = c.trim(); return true; }
            // words in brackets that are no unit and no way of measuring are kept: a reader that needs the unit names them, it never takes them for "no unit" (type2-3)
            if (rest.some(function (w) { return !SOFT.test(w); })) out.left = c.trim();
            add.push(rest.join(' ')); return false;
        }
        t = t.replace(/\b(?:us|u\.s\.)[\s-]*(?:survey[\s-]*)?(?:ft|feet|foot)\b/ig, 'ft').replace(/\b(?:ft|feet|foot)[\s-]*(?:us|\(us\))(?=$|[\s)\]])/ig, 'ft').replace(/\b(ft|m)-(?=(?:md|tvd|rkb|kb|rt|brt|df|bdf|bkb)\b)/ig, '$1 ').replace(/([\s_,](?:usft|ft|feet|m|metres?|meters?))\s+(?:rkb|kb|rt|brt|df|bdf|bkb)$/i, '$1');
        t = t.replace(/[(\[]\s*([^)\]]*)\s*[)\]]/g, function (x, c) { if (c.trim()) unitTxt(c); return ' '; }).replace(/\s+/g, ' ').trim();
        if (t === '#') t = 'no';
        t = t.replace(/\blbs?[ .]ft\b/i, 'lb/ft').replace(/\bkg[ .]m\b/i, 'kg/m');
        t = t.replace(/([a-z]{3,})\s*\/\s*(m|ft|feet|mm|cm|in)$/i, '$1 $2').replace(/\s+ins\.?$/i, ' in');
        var w = t.split(/[\s,_]+/).filter(Boolean), k, g, u;
        for (k = w.length - 1; k >= 0 && w.length > 1; k--) {
            if (REF_WORD.test(w[k])) { ref(_refOf(w[k])); w.splice(k, 1); continue; }
            if (!k || k !== w.length - 1 || out.unit || out.bad) continue;
            g = /^(?:m|ft)$/i.test(w[k]) ? null : REF_GLUED.exec(w[k]); u = g ? _gUnit(g[1]) : _unitOf(w[k]);
            if (g && g[2]) ref(_refOf(g[2]));
            if (u && u.cat !== 'count') out.unit = u; else if (ODD_UNIT.test(w[k]) && w[k].length > 1) out.bad = w[k]; else continue;
            w.splice(k, 1); if (k > 1 && /^in$/i.test(w[k - 1])) { w.splice(k - 1, 1); k--; }
        }
        if (w.length === 1 && REF_WORD.test(w[0])) { ref(_refOf(w[0])); w = ['depth']; }
        out.words = w.concat(add).join(' ').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/(^|\s)([oi]) d(?=\s|$)/g, '$1$2d');      // "Body O.D."
        COLS.forEach(function (c) { if (!out.key && c[1].indexOf(out.words) !== -1) out.key = c[0]; });
        if (!out.key) {
            // "No. of jts", "Qty jnts"; "Avg joint length", "Length each"; "Top RKB", "Item top", "Depth from RKB" (type2-5, flow2-8, model2-7)
            var bare = out.words.replace(/\bbtm\b/g, 'bottom').replace(/\b(?:rkb|kb|rt|brt|df|from|at|of|the|item|items|tool|to|start|begin|end|is|below)\b/g, function (x) { return x === 'start' || x === 'begin' ? 'top' : (x === 'end' ? 'bottom' : ''); }).replace(/\s+/g, ' ').trim();
            if (/^(?:(?:no|nr|num|number|qty|quantity|count|total)(?: of)? )?(?:jts|jnts|joints)(?: (?:run|count|qty|total))?$|^(?:nr|qty|quantity|count|num) (?:of )?(?:jt|jnt|joint)$/.test(out.words)) out.key = 'count';
            else if (/^(?:(?:avg|average|mean) )?(?:joint|jt|jnt|single) (?:length|len)$|^(?:length|len) (?:each|per (?:joint|jt)|of (?:one|a) joint|(?:joint|jt))$|^each(?: (?:length|joint))?$|^(?:avg|average|mean) (?:length|len)$/.test(out.words)) { out.key = 'len'; out.joint = true; }
            else if (/^(?:total|overall|sum) (?:length|len)$|^(?:length|len) (?:total|overall)$/.test(out.words)) out.key = 'len';
            else if (/^(?:top|top depth|depth top|top top)$/.test(bare)) out.key = 'top';
            else if (/^(?:bottom|btm|base|bottom depth|depth bottom|bottom top|depth base)$/.test(bare)) out.key = 'bot';
            else if (/^(?:measured )?depth$/.test(bare)) out.key = 'bot';
        }
        // "Length (depth in m)": such words beside the unit change nothing
        if (!out.key && add.length && /^(?:(?:depths?|the|measured|hole|along|of)\s*)+$/i.test(add.join(' '))) { var w1 = w.join(' ').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); COLS.forEach(function (c) { if (!out.key && c[1].indexOf(w1) !== -1) out.key = c[0]; }); }
        if (out.words === 'joint length') out.joint = true;
        if (out.words === 'footage' && !out.unit && !out.bad) out.unit = _unitOf('ft');
        if (out.key === 'bot' && /^(?:measured )?depth(?: (?:rkb|kb|rt|brt|df|from|below))*$/.test(out.words)) out.any = true;      // says neither top nor bottom: the lengths decide
        if ((out.key === 'top' || out.key === 'bot') && out.ref && out.ref !== 'md') out.key = 'skip';
        return out;
    }
    // a cell that holds only a unit, a way of measuring with it, or a dash: "(ft)", "ftMD", "[-]" → {unit} | {} for a dash | null
    function _unitCell(t) {
        t = String(t == null ? '' : t).replace(/[()\[\]]/g, ' ').trim();
        if (t === '' || /^[-\u2013\u2014.\s]+$/.test(t)) return {};
        if (/\d/.test(t)) return null;
        var h = _hdr('x (' + t + ')'); return h.unit && !h.bad && h.words === 'x' ? { unit: h.unit } : null;
    }
    // the length unit that the lines above the headings give: "Formation tops (m MD)", "All depths in metres" (flow3-2) → {unit} | {two:true} | null. A unit behind a
    // number ("RKB 25 m above MSL") is that of the number
    // words without a depth, or a line that names a unit and holds a number only inside a word: "Well A-1, depths in m"
    function _isTitle(l) { return !/\d/.test(l) || (!/(?:^|[\s(,:=])\d+(?:[.,]\d+)*(?=$|[\s),;]|m\b|ft\b)/i.test(l) && !!_titleUnit([l])); }
    function _titleUnit(lines) {
        var got = {}, k;
        function add(u) { if (u && u.cat === 'length' && u.unit !== 'km') got[u.unit] = u; }
        (Array.isArray(lines) ? lines : [lines]).forEach(function (l) {
            var U = '(metres?|meters?|mtrs?|m|feet|foot|ft)', t = _norm(l).replace(/[(\[]([^)\]]*)[)\]]/g, function (x, c) { if (!/\d/.test(c)) add(_hdr('x (' + c + ')').unit); return ' '; }), m, re;
            [new RegExp('\\b(?:in|units?)\\s*:?\\s+' + U + '(?=$|[\\s,.;:])', 'ig'), new RegExp('(\\d\\s*)?(?:^|[\\s,;:-])' + U + '[\\s-]?(?:md|ah|tvd|rkb|brt|rt|kb|mdrkb|mdbrt)(?=$|[\\s,.;:])', 'ig'), new RegExp('[a-z]\\s*[,:;-]\\s*' + U + '\\s*\\.?$', 'ig'),
                // "All lengths feet", "Lengths ft, sizes inches", "metres" alone
                new RegExp('\\b(?:lengths?|depths?|tops?|values|figures|numbers)\\s*:?\\s+' + U + '(?=$|[\\s,.;:])', 'ig'), /(?:^|[a-z]\s)\s*(metres|meters|mtrs|feet|ft)\s*\.?$/ig].forEach(function (r, i) {
                re = r; while ((m = re.exec(t))) { if (i !== 1 || !m[1]) add(_unitOf(m[i === 1 ? 2 : 1])); if (re.lastIndex === m.index) re.lastIndex++; }
            });
        });
        k = Object.keys(got);
        return k.length > 1 ? { two: true } : (k.length ? { unit: got[k[0]] } : null);
    }
    // a column that numbers the lines goes up by one, or by one step ("10, 20, 30"); four lines or more may have small gaps. Going down it ends at the last line: 3, 2, 1. "225, 1",
    // "5, 1" or "225 jts" under No is how many joints there are → the first two values that say so | null. Letters beside a number (12A) say nothing.
    // single[i] = line i is one joint length of pipe: in two or three lines its number has to be its place. each = every line is one joint anyway, so a longer list may go down to any number
    var JT_COUNT = /^\W*\d{1,5}\s*(?:x\s*)?(?:jts?|jnts?|joints?|pcs?|pieces?|ea|each|lengths?|singles?|stands?|stds?)\b/i;
    function _bareNos(vals, single, each) {
        var at = [], v = vals.map(function (x) { return String(x == null ? '' : x).trim(); }).filter(function (x, i) { if (x !== '') at.push(i); return x !== ''; }), n = v.map(function (x) { return /^#?\s*\d{1,5}[.)]?$/.test(x) ? +x.replace(/\D/g, '') : NaN; }), L = v.length;
        var cw = v.filter(function (x) { return JT_COUNT.test(x); })[0]; if (cw) return [cw, ''];
        if (!L || !n.every(_fin)) return null;
        if (L === 1) return n[0] > 1 ? [v[0], ''] : null;
        var d = n.slice(1).map(function (x, i) { return x - n[i]; }), s = d[0] < 0 ? -1 : 1, step = Math.min.apply(null, d.map(function (x) { return Math.abs(x); })), even = step > 0 && d.every(function (x) { return x === s * step; });
        var ok = s > 0 ? (L >= 4 ? step > 0 && d.every(function (x) { return x > 0 && x <= 5 * step; }) && (step <= 4 || n.every(function (x) { return x % step === 0; })) : (even && (step === 1 || (L === 3 && n[0] === step))) || (L === 3 && step === 1 && d.every(function (x) { return x > 0 && x <= 2; })))
                       : even && ((n[L - 1] === step && (step === 1 || L >= 3)) || (!!each && step === 1 && L >= 4));
        if (ok && L <= 3 && single) { var bad = -1; n.forEach(function (x, i) { if (bad < 0 && single[at[i]] && x > 1 && x !== at[i] + 1) bad = i; }); if (bad >= 0) return [v[bad], '']; }
        if (ok) return null;
        var j = 0; d.some(function (x, i) { if (!(x * s > 0) || Math.abs(x) > 5) { j = i; return true; } return false; });
        return [v[j], v[j + 1]];
    }
    // "MD (x100 ft)", "(1000s ft)", "10^3 m": a factor in a heading
    var HEAD_FACTOR = /(?:^|[^a-z0-9])[x\u00d7*]\s*\d{2,}\b|\b10\s*\^\s*\d|\b\d?\s*0{2,}\s*s?\s*(?:m|ft|feet|met)|\b(?:hundreds?|thousands?)\b/i;
    // more than one column of one kind: the plainest heading counts. Two that say the same are refused: half a tally would be lost without a word
    var RANK = { len: ['tally length', 'joint length', 'tally', 'length run', 'run length', 'effective length', 'eff length'], od: ['pipe od', 'body od', 'tube od', 'tubing od', 'casing od', 'nominal od', 'nom od', 'pipe size', 'size', 'nominal size', 'nom size', 'od body', 'od pipe', 'od tube', 'od nominal', 'od nom', 'max od', 'maximum od', 'od max'], id: ['pipe id', 'body id', 'tube id', 'nominal id', 'nom id', 'id body', 'id pipe', 'id tube', 'id nominal', 'id nom', 'min id', 'minimum id', 'id min', 'bore'], bot: ['depth', 'to'], top: ['from'], cum: ['total'], wt: [], count: [] };
    function _oneOfEach(heads, out, body, mark, env) {
        // the value of a cell in one unit, to see if two columns say the same
        function val(h, j, r) { var v = String(r[j] == null ? '' : r[j]).trim(), F = _F(), p, m; if (!v || !/\d/.test(v)) return null; if (/^(?:od|id)$/.test(h.key) && /[\/"]|\d\s*(?:in|mm)$/i.test(v)) { p = F.parseSize(_nameNums(v, mark.dc)); return p ? p.in : null; } m = _cellNum(v.replace(/\s*[a-z'#\/]+$/i, ''), mark.dc); if (!_fin(m)) return null; m = h.unit && h.unit.toCanon ? h.unit.toCanon(m) : m; return h.unit && /^(?:od|id)$/.test(h.key) && h.unit.cat === 'length' ? m * 12 : m; }
        Object.keys(RANK).forEach(function (k) {
            var a = heads.filter(function (h) { return h.key === k; });
            if (a.length < 2) return;
            var pgU = _metric(env) ? 'm' : 'ft', r = function (h) { return (/^(?:len|top|bot|cum)$/.test(k) && h.unit && h.unit.unit !== pgU && a.some(function (q) { return q !== h && q.words === h.words && q.unit && q.unit.unit === pgU; }) ? 0.4 : 0) + r0(h); }, r0 = function (h) { return h.mine ? -9 : (h.joint ? 50 : (k === 'len' && /\b(?:eff|effective|net|made)\b/.test(h.words) ? -1 : (k === 'len' && /\b(?:gross|overall|total)\b/.test(h.words) ? 40 : RANK[k].indexOf(h.words) + 1))); }, best = a.slice().sort(function (p, q) { return r(p) - r(q) || heads.indexOf(p) - heads.indexOf(q); })[0];
            var twin = a.filter(function (h) { return h !== best && r(h) === r(best) && (h.unit ? h.unit.unit : '') === (best.unit ? best.unit.unit : ''); })[0];
            if (twin) out.issues.push({ row: 0, code: 'AMBIGUOUS', text: _clip('Two columns say the same: ' + _q(best.src || 'column ' + (heads.indexOf(best) + 1)) + ' and ' + _q(twin.src || 'column ' + (heads.indexOf(twin) + 1)) + '. Keep one of them, or put the second block of rows below the first.') });
            // the column that is not used holds other values: which one counts is a choice, and is said (a joint length beside the length of the run is not)
            if (!twin) a.forEach(function (h) {
                if (h === best || h.joint || (k === 'od' && MAX_OD.test(h.words))) return;
                var hj = heads.indexOf(h), bj = heads.indexOf(best), tol = k === 'od' || k === 'id' ? 0.02 : (h.unit && best.unit && h.unit.unit !== best.unit.unit ? 0.05 : 0.006), dif = body.filter(function (q) { var x = val(h, hj, q), y = val(best, bj, q); return x !== null && (y === null || Math.abs(x - y) > tol); })[0];
                if (dif) out.twins.push({ j: hj, text: 'Two columns give the ' + ({ len: 'length', od: 'OD', id: 'ID', top: 'top depth', bot: 'bottom depth', cum: 'running total', wt: 'weight', count: 'joints' })[k] + ', with other values: ' + _q(best.src || 'column ' + (bj + 1), 40) + ' is used, and ' + _q(h.src || 'column ' + (hj + 1), 40) + ' is left out.', say: _q(best.src, 30) + ' gives the ' + ({ len: 'lengths', od: 'OD', id: 'ID', top: 'top', bot: 'bottom', cum: 'running total', wt: 'weight', count: 'joints' })[k] });
            });
            // the largest OD beside the OD of the pipe body: it is the OD of a tool, never that of a pipe, where it is the coupling (type3-2)
            a.forEach(function (h) { if (h !== best) h.key = k === 'od' && MAX_OD.test(h.words) && !out.issues.length ? 'odmax' : 'skip'; });
        });
    }
    var MAX_OD = /^(?:max(?:imum)? od|od max)$/;
    // headings of a tally, a list of tops, a survey or a joint list that are known and not needed: left out with a grey note. Any other heading over numbers that
    // this reader does not know has to be confirmed as not needed (rule R-CLOSED, plan section 17.9)
    var KNOWN_REST = /^(?:(?:api |special )?drift(?: (?:id|dia|diameter|size))?|(?:coupling|upset|tool ?joint|tj|shoulder|collar|box|pin) (?:od|id)|(?:rated )?(?:burst|collapse|tension|tensile|yield|pressure)(?: (?:rating|pressure|strength|load|limit))?|(?:make ?up |mu )?torque|(?:make ?up|make up) loss|(?:cum(?:ulative)? |total |open end )?(?:volume|vol|capacity|displacement|disp)|(?:total|string|cum|cumulative|buoyed|air|dry|wet) (?:weight|wt)|weight (?:in )?(?:air|mud)|(?:run )?(?:date|time)(?: run)?|run|status|state|condition|wear|owner|location|barcode|tag|heat(?: no)?|asset(?: no)?|cost|price|std|stand|stands|stand no|(?:top |bottom |btm |base )?tvd(?: (?:ss|top|bottom|base|subsea))?|tvdss|(?:top |base )?(?:sub ?sea|tvd ?ss)|accumulated length|(?:gross |net )?(?:pay|thickness)|net|gross|net pay|isopach|age|porosity|permeability|perm|pressure|temperature|temp|saturation|sw|lithology|rock|prognosis|prognosed(?: top)?|planned(?: top)?|dip|fluid|colour|color|joints on deck)$/;
    // the parts of a line that is aligned with spaces, with their places; a cell belongs to the heading it stands under
    function _spans(l) { var out = [], re = /\S+(?:\s\S+)*/g, m; while ((m = re.exec(l))) out.push({ t: m[0], a: m.index, b: m.index + m[0].length }); return out; }
    // lines aligned with spaces → cells by the places of the headings, when the lines do not all have one cell under each heading (a blank cell leaves no mark:
    // counted from the left, what stands behind it would come under the wrong heading) → {rows} | {bad: <index of a line that cannot be read>}
    function _aligned(lines) {
        var H = _spans(lines[0]), rows = [], i, k;
        for (i = 0; i < lines.length; i++) {
            var S = _spans(lines[i]), r = H.map(function () { return ''; });
            for (k = 0; k < S.length; k++) {
                var hit = []; H.forEach(function (h, j) { if (S[k].a < h.b && S[k].b > h.a) hit.push(j); });
                if (hit.length !== 1 || r[hit[0]] !== '') return { bad: i };
                r[hit[0]] = S[k].t;
            }
            rows.push(r);
        }
        return { rows: rows };
    }
    // the units of sizes and weights in the lines above the headings: "diameters in inches, weights in lb/ft"
    function _titleSizes(title) {
        var t = _norm(String(title || '').replace(/\r?\n/g, ' ; ')), a = /\b(?:diameters?|sizes?|od|id|ods|ids|od and id|od\/id)\s*(?:are\s+|is\s+)?(?:in|:|=)\s*(mm|millimet(?:re|er)s?|in|inch|inches)\b/i.exec(t), b = /\bweights?\s*(?:are\s+|is\s+)?(?:in|:|=)\s*(lbs?\/ft|ppf|kg\/m)(?![a-z\/])/i.exec(t);
        return { dia: a ? (/^m/i.test(a[1]) ? 'mm' : 'in') : null, wt: b ? _F().unitWord(/kg/i.test(b[1]) ? 'kg/m' : 'lb/ft') : null };
    }
    // the number words of a name in the number format of the app: a table can have the other decimal mark
    // words beside a row or a joint that say it may not be in the well
    var NOT_RUN = /\b(?:not (?:run|used|needed|required|wanted|accepted|in (?:hole|well|string))|do not (?:run|use)|dnr|spares?|stand-?\s?by|back-?\s?up|void|surplus|extra|contingency|if (?:needed|required)|optional|scrap(?:ped)?|junk(?:ed)?|bad|failed|invalid|discard(?:ed)?|skip(?:ped)?|left (?:out|on deck)|laid (?:down|out)|rejected|reject|on deck|on rack|returned|pulled|removed|damaged|cancelled|canceled)\b/i;
    function _nameNums(t, dc) {
        var app = _F().dc(); t = _fracs(_norm(t));
        // "Tubing 88.9 mm" in a table with 2100,5: a mark that cannot part thousands is a decimal mark in the name, whatever the columns use
        return t.replace(/\d+(?:[.,]\d+)+/g, function (x) {
            var p = x.split(/[.,]/), m = x.charAt(p[0].length);
            if (p.length !== 2) return dc === app ? x : x.replace(/[.,]/g, function (y) { return y === (dc ? ',' : '.') ? (app ? ',' : '.') : ''; });
            if (m === (dc ? ',' : '.') || p[1].length !== 3 || p[0].length > 3 || dc) return p[0] + (app ? ',' : '.') + p[1];
            return p[0] + p[1];
        });
    }
    // a doubt: something that was taken for granted. text says it, say is the short form that stands on the button that confirms it
    function _doubt(out, key, text, say) { if (!out.doubts.some(function (d) { return d.key === key; })) out.doubts.push({ key: key, text: _clip(text), say: say }); }
    // how a column was read: the unit of each cell and where it came from. The weakest source counts: one cell without a unit makes the column assumed
    var FROM = ['yours', 'heading', 'units row', 'title', 'unit column', 'cells', 'assumed'];
    function _mark(h, from, unit) { if (!h.from || FROM.indexOf(from) > FROM.indexOf(h.from)) h.from = from; h.as = h.as || unit; if (h.as !== unit) h.as2 = unit; }
    function _readingOf(heads, body, used) {      // → [{n, src, means, how, unit, from, first, last, numeric}]
        return heads.map(function (h, j) {
            var v = body.map(function (r) { return String(r[j] == null ? '' : r[j]).trim(); }).filter(function (x) { return x !== '' && !/^[-\u2013\u2014]+$/.test(x); }), un = v.filter(function (x) { return _looksNum(x); }).length;
            return { n: j + 1, src: h.src || '', means: used(h) ? h.key || h.kind : null, how: h.mine ? 'yours' : (h.guess ? 'cells' : 'heading'), unit: h.as || (h.unit ? h.unit.unit : null), from: h.from || (h.unit ? 'heading' : null), first: v[0] || '', last: v[v.length - 1] || '', numeric: un > 0 && un >= v.length / 2 };
        });
    }
    function _snap64(v) { var r = Math.round(v * 64) / 64; return Math.abs(r - v) <= 0.002 ? r : v; }      // 73.0 mm is 2-7/8", as in a size field (parseSize)
    var GRADE_WORD = /^(?:[hjkmnlpqrtcvxegs]|13cr|cr)-?\d{2,3}[a-z]{0,2}$/i;      // L80, N80, P110, K55, J-55, 13Cr80 (a pattern, not a list of grades)
    function _looksNum(c) { return /^[-+\u2212]?[\d.,\s]+(?:\s*[a-z#'"\/]+)?$/i.test(String(c).trim()) && /\d/.test(c); }
    function _seen(heads) { var a = heads.map(function (h) { return h.src; }).filter(Boolean); return a.length ? ' (the headings are: ' + _q(a.join(', '), 120) + ')' : ''; }
    var SUM_ROW = /^(?:(?:(?:sub|grand|string|tally|overall)[\s-]*)?totals?|overall|sum)(?:\s+(?:of|the|length|depth|string|tally|joints|jts|weight|all))*\s*[:=]?\s*[\d.,\s]*(?:m|ft)?$/i;
    // Q = [[heading of the feet, heading of the inches, 'length' | 'depth', cells of the feet, cells of the inches, <what _ftInPair gave>]]: one question for all pairs
    function _fiPairAsk(out, Q) {
        if (!Q.length) return;
        var q = Q[0], P = q[5], ex = 0, two = function (z, n) { return _q(z[0], n) + ' and ' + _q(z[1], n); }; P.some(function (v, i) { if (v !== null && v % 1) { ex = i; return true; } return false; });
        _doubt(out, 'ftInCols', 'The columns ' + two(q, 30) + ' are read together as one ' + q[2] + ' in feet and inches: ' + (String(q[3][ex]).trim() || '0') + ' ft ' + (String(q[4][ex]).trim() || '0') + ' in is ' + _fiNum(P[ex] || 0) + ' ft.' + (Q.length > 1 ? ' So are ' + Q.slice(1).map(function (z) { return two(z, 30); }).join(', ') + '.' : ''), two(q, 24) + ' are one ' + q[2]);
    }
    // The same for a list of formation tops: rows = [{n, l, cs}], the cells of cs are changed and row.was keeps them as they stand → {hi: the row of headings | -1, src: {<col>: heading}, bad}
    function _ftInTops(rows, out, env, dc) {
        var R = { hi: -1, src: {}, mix: {}, bad: null }, ask = [], i, H = null, own = _isObj(env.cols) ? env.cols : {}, set = function (r, k, v, was) { r.was = r.was || {}; r.was[k] = was; r.cs[k] = v; };
        function again(h) { rows.slice(R.hi + 1).forEach(function (r) { if (r.cs && r.cs.join('\u0001') === h) r.cs = rows[R.hi].cs.slice(); }); }      // the headings again after a page break: they stay equal to the first ones
        for (i = 0; i < Math.min(rows.length, 12) && R.hi < 0; i++) {
            var cs = rows[i].cs; if (!cs || cs.length < 2) continue;
            if (cs.some(function (x) { return /^[-+\u2212]?\d/.test(String(x).trim()); })) break;
            H = cs.map(function (x) { return _topHead(_fiHead(x) ? _fiClean(x) : x); });
            // "Formation top" over names is no depth: a depth column has numbers
            var deep = H.map(function (h, k) { return !/^(?:top|bot)$/.test(h.kind || '') ? 0 : rows.slice(i + 1).some(function (r) { return r.cs && /^[-+\u2212]?\d/.test(String(r.cs[k] == null ? '' : r.cs[k]).trim()); }) ? 2 : 1; }), at = Math.max.apply(null, deep) < 2 ? _fiPairAt(H, function (k) { return !own[k + 1]; }) : null, h0 = cs.join('\u0001');
            if (at) {      // Feet | Inches
                var f = at[0], n = at[1], cell = function (r, k) { return String(r.cs[k] == null ? '' : r.cs[k]).trim(); }, B = rows.slice(i + 1).filter(function (r) { return r.cs && /\d/.test(cell(r, f) + cell(r, n)); }), ca = B.map(function (r) { return cell(r, f); }), cb = B.map(function (r) { return cell(r, n); }), P = _ftInPair(ca, cb, dc);
                if (P.bad !== undefined) { if (B.length) R.bad = { i: rows.indexOf(B[P.bad]), t: _fiPairBad(cs[f], cs[n], ca[P.bad], cb[P.bad]) }; return R; }
                _fiPairAsk(out, [[cs[f], cs[n], 'depth', ca, cb, P]]); R.hi = i; R.src[f] = cs[f] + ' + ' + cs[n]; cs[f] = 'Top depth (ft)'; cs[n] = ''; R.inch = n; again(h0);
                B.forEach(function (r, k) { set(r, f, P[k] === null ? '' : _fiText(P[k]), (ca[k] || '0') + ' ft ' + (cb[k] || '0') + ' in'); r.cs[n] = ''; }); return R;
            }
            if (Math.max.apply(null, deep) > 0) { R.hi = i; R.h0 = h0; }
        }
        if (R.hi < 0) {      // no headings: only the marks say that a cell is a depth
            rows.forEach(function (r, q) { if (r.cs) r.cs.forEach(function (x, k) { var v = _ftInVal(x, '', '', dc); if (!v || !/^(?:marks|one)$/.test(v.way)) return; if (v.bad) { R.bad = R.bad || { i: q, t: v.bad }; return; } ask.push([{ c: [v] }, [x], '']); set(r, k, _fiText(v.v), x); }); });
            _fiAsk(out, ask); return R;
        }
        var ttl = _titleUnit(rows.slice(0, R.hi).map(function (r) { return r.l; })), body = rows.slice(R.hi + 1).filter(function (r) { return r.cs; }), ur = body.length ? body[0].cs.map(_unitCell) : [], units = ur.length && ur.every(Boolean) && ur.some(function (x) { return x.unit; }) ? body[0].cs : null;
        var rank = function (h) { return (h.ref === 'tvd' ? 20 : (h.ref === 'md' ? 0 : 1)) + (h.plan && !h.act ? 8 : 0); }, kindOf = function (k) { var m = own[k + 1]; return m && typeof m.key === 'string' ? m.key : H[k].kind; };
        H.forEach(function (h, k) {
            var kind = kindOf(k), m = own[k + 1]; if (!/^(?:top|bot)$/.test(kind || '') || h.ref === 'tvdss') return;
            var x = rows[R.hi].cs[k], says = !(m && m.unit) && (_fiHead(x) || !!(units && _fiHead(units[k]))), u = m && m.unit ? _unitOf(m.unit) : h.unit || (units && ur[k] && ur[k].unit) || null; u = u ? _asLen(u) : null;
            var head = says ? 'ftin' : (u ? (u.unit === 'ft' ? 'ft' : (m && m.unit ? 'mine' : 'other')) : (h.bad ? 'other' : (ttl && ttl.unit ? (ttl.unit.unit === 'ft' ? 'ft' : 'title') : ''))), v = body.map(function (r) { return String(r.cs[k] == null ? '' : r.cs[k]); }), C = _ftInCol(v, head, x, dc);
            if (_fiHead(x)) { R.src[k] = x; rows[R.hi].cs[k] = _fiClean(x); }
            if (C.bad) { if (!H.some(function (q, i2) { return i2 !== k && kindOf(i2) === kind && q.ref !== 'tvdss' && rank(q) < rank(h); })) R.bad = R.bad || { i: rows.indexOf(body[C.bad.i]), t: C.bad.t }; return; }      // a column that is not used refuses nothing
            if (!C.n) return;
            ask.push([C, v, x]); R.mix[k] = true;
            C.c.forEach(function (r, i2) { if (r) set(body[i2], k, _fiText(r.v), v[i2]); });
        });
        _fiAsk(out, ask); again(R.h0); return R;
    }
    function _fiShown(r) { return r.was ? r.cs.map(function (c, j) { return r.was[j] === undefined ? c : r.was[j]; }) : r.cs; }      // a row for the reading table: its cells as they were pasted
    // The columns of a pasted table that hold feet and inches, before a dash is taken for a range and before the decimal mark is looked for. T = {first: the headings | [], body, own: what was
    // chosen by hand, unit: the row of units read, said: its cells, title, width, dc}. The cells of T.body become one number of feet, "30.5 ft"
    // → {head: {<col>: the heading to read}, src: {<col>: the heading as it stands}, was: {<col>: {<row>: the cell as it stands}}, inch: {<col of the inches>: <col of the feet>}, bad: {i, t} | null}
    function _ftInTable(T, out, env) {
        var R = { head: {}, src: {}, was: {}, inch: {}, bad: null }, ask = [], two = [], H = [], j, ttl = env.title ? _titleUnit(String(env.title).split(/\r?\n/)) : null;
        for (j = 0; j < T.width; j++) { var x = T.first[j] || '', y = _fiHead(x) ? _fiClean(x) : x; if (y !== x) { R.head[j] = y; R.src[j] = x; } H.push(x === '' ? { key: null, unit: null, bad: null, words: '', src: '' } : _hdr(y)); }
        var keyOf = function (k) { var m = T.own[k + 1]; return m && typeof m.key === 'string' ? (m.key === 'lenj' ? 'len' : m.key || 'skip') : H[k].key; }, unitOf = function (k) { var m = T.own[k + 1], u = m && m.unit ? _unitOf(m.unit) : H[k].unit || (T.unit && T.unit[k] && T.unit[k].unit) || null; return u ? _asLen(u) : null; }, col = function (k) { return T.body.map(function (r) { return String(r[k] == null ? '' : r[k]); }); };
        var keys = H.map(function (h, k) { return keyOf(k); }), has = function (k) { return keys.indexOf(k) !== -1; }, noLen = !has('len') && !has('range') && !(has('top') && has('bot'));
        // Feet | Inches, two columns of one length; Length (ft) | Length (in) as well
        var pairs = [], bare = noLen ? _fiPairAt(H, function (k) { return !H[k].key && !T.own[k + 1]; }) : null; if (bare) pairs.push(bare);
        ['len', 'top', 'bot', 'cum'].forEach(function (k) {
            var a = []; H.forEach(function (h, c) { if (h.key === k && !T.own[c + 1]) a.push(c); });
            if (a.length === 2 && H[a[0]].words === H[a[1]].words) { var u0 = (unitOf(a[0]) || {}).unit, u1 = (unitOf(a[1]) || {}).unit; if (u0 === 'ft' && u1 === 'in') pairs.push(a); else if (u0 === 'in' && u1 === 'ft') pairs.push([a[1], a[0]]); }
        });
        pairs.forEach(function (p) {
            var f = p[0], n = p[1], ca = col(f), cb = col(n), P = _ftInPair(ca, cb, T.dc); if (P.bad !== undefined) { if (p === bare) R.bad = R.bad || { i: P.bad, t: _fiPairBad(T.first[f], T.first[n], ca[P.bad], cb[P.bad]) }; return; }
            two.push([T.first[f], T.first[n], H[f].key === 'top' || H[f].key === 'bot' ? 'depth' : 'length', ca, cb, P]);
            R.was[f] = {}; P.forEach(function (v, i) { T.body[i][f] = v === null ? '' : _fiText(v); T.body[i][n] = ''; if (v !== null) R.was[f][i] = (ca[i].trim() || '0') + ' ft ' + (cb[i].trim() || '0') + ' in'; });
            if (p === bare) { R.head[f] = 'Length (ft)'; R.src[f] = T.first[f]; }
            R.inch[n] = f;
        });
        _fiPairAsk(out, two);
        for (j = 0; j < T.width; j++) {
            var h = H[j], key = keys[j], mine = T.own[j + 1], bareCol = !key && !h.src && !mine;
            if (R.was[j] || R.inch[j] !== undefined || !(bareCol || /^(?:len|top|bot|cum)$/.test(key || ''))) continue;
            var u = unitOf(j), says = !(mine && mine.unit) && (!!R.src[j] || !!(T.said && _fiHead(T.said[j]))), head = says ? 'ftin' : (u ? (u.unit === 'ft' ? 'ft' : (mine && mine.unit ? 'mine' : 'other')) : (h.bad ? 'other' : (ttl && ttl.unit ? (ttl.unit.unit === 'ft' ? 'ft' : 'title') : ''))), v = col(j), src = R.src[j] || h.src, C = _ftInCol(v, head, src, T.dc);
            if (bareCol && C.bad && !/^(?:marks|one)$/.test((C.c[C.bad.i] || {}).way)) continue;      // without a heading only the marks say that a cell is a length
            if (C.bad) { R.bad = R.bad || C.bad; continue; }
            if (!C.n) continue;
            ask.push([C, v, src]); R.was[j] = {};
            C.c.forEach(function (r, i) { if (r) { R.was[j][i] = v[i]; T.body[i][j] = _fiText(r.v); } });
        }
        _fiAsk(out, ask); return R;
    }
    // a listed pipe size with a decimal comma in the names (9,625"), and no other number there that has a point, or that only a thousands mark explains
    function _commaSize(body, isName) {
        var yes = false, no = false;
        body.forEach(function (r) { r.forEach(function (x, j) { if (!isName[j]) return; _norm(String(x == null ? '' : x)).replace(/(\d[\d.,]*\d)\s*("|in\b|mm\b)?/gi, function (t, n, u) {
            if (!/[.,]/.test(n)) return t;
            var v = /^\d{1,3},\d{3}$/.test(n) ? +n.replace(',', '.') : NaN; if (_fin(v) && u && (/^mm$/i.test(u) ? _nearMm(v) : _near(_listed().od, v)) !== null) yes = true; else if (_fin(v) || /\./.test(n)) no = true;
            return t;
        }); }); });
        return yes && !no;
    }
    // in the reading table a cell stands as it was pasted
    function _fiReading(rd, body, R) {
        return rd.map(function (h, j) {
            if (!R.was[j]) return h;
            var at = []; body.forEach(function (r, i) { if (String(r[j] == null ? '' : r[j]).trim() !== '') at.push(i); });
            if (at.length) { h.first = R.was[j][at[0]] || h.first; h.last = R.was[j][at[at.length - 1]] || h.last; }
            return h;
        });
    }
    function readTable(text, env) {
        env = _isObj(env) ? env : {};
        var F = _F(), L = _L(), out = { ok: false, rows: [], columns: [], header: false, delim: null, decimalComma: false, dcHow: 'setting', assumed: [], unknown: [], issues: [], check: [], total_ft: 0, notes: [], doubts: [], reading: [] };
        if (!F || !L) { out.issues.push({ row: 0, code: 'UNKNOWN_VERB', text: 'The tally reader is not ready yet.' }); return out; }
        var lines = _bars(_splitLines(text));
        if (lines.bad) { out.header = true; out.issues.push({ row: lines.bad.at + 1, code: 'AMBIGUOUS', text: _clip(_barBad(lines.bad)) }); return out; }
        if (!lines.length) { out.issues.push({ row: 0, code: 'EMPTY', text: 'Paste a tally: one row per line, cells split by tabs, semicolons, commas or two spaces.' }); return out; }
        if (lines.length > MAX_READ_ROWS) { out.issues.push({ row: 0, code: 'OUT_OF_RANGE', text: 'A tally holds up to ' + MAX_READ_ROWS + ' rows here.' }); return out; }
        var app = F.dc(), delim = _delim(lines, typeof env.dc === 'boolean' ? env.dc : app), table = lines.map(function (l) { return _cells(l, delim); });
        // single spaces only: the numbers at the end of each line are the cells, the words before them the name ("Packer 2.1 5.9")
        var loose = delim === 'space' && table.every(function (r) { return r.length === 1; }); if (loose) table = lines.map(_cellsLoose);
        out.delim = delim;
        var width = Math.max.apply(null, table.map(function (r) { return r.length; }));
        // a header: the first row has no number where the other rows have one
        var numCols = []; for (var c = 0; c < width; c++) { var n = 0; table.slice(1).forEach(function (r) { if (_looksNum(r[c] || '') || _feetIn(r[c] || '')) n++; }); numCols.push(n > 0 && n >= (table.length - 1) / 2); }
        var first = table[0], at = lines.map(function (l, q) { return q; }), dropped = 0, hasHeader = (table.length > 1 || first.some(function (x) { return _hdr(x).key; })) && first.every(function (x, j) { return !(numCols[j] && (_looksNum(x) || _feetIn(x))); }) && first.some(function (x) { return /[a-z]/i.test(x); });
        if (hasHeader && delim === 'space' && table.some(function (r) { return r.length !== first.length; }) && _spans(lines[0]).length > 1) {
            var al0 = _aligned(lines);
            if (!al0.rows) { out.header = true; out.issues.push({ row: al0.bad + 1, code: 'AMBIGUOUS', text: _clip('Line ' + (al0.bad + 1) + ' (' + _q(lines[al0.bad].trim().replace(/\s+/g, ' ')) + ') does not stand under the headings, so its cells cannot be told apart. Copy the table from the spreadsheet, or put tabs or semicolons between the cells.') }); return out; }
            table = al0.rows; first = table[0]; width = first.length;
        }
        if (hasHeader) table = table.filter(function (r, q) {      // the headings again after a page break
            var same = q > 0 && r.some(function (x) { return x !== ''; }) && r.every(function (x, j) { return x === (first[j] || ''); }); if (same) { dropped++; at[q] = -1; } return !same;
        });
        if (dropped) { at = at.filter(function (q) { return q !== -1; }); out.notes.push(dropped === 1 ? 'A second line of headings was left out.' : dropped + ' more lines of headings were left out.'); }
        var heads = [], body = hasHeader ? table.slice(1) : table, own = _isObj(env.cols) ? env.cols : {}, unitRow = null, unitTxt = null;
        if (hasHeader) at = at.slice(1);
        out.header = hasHeader;
        // a row of units under the headings
        if (hasHeader && body.length > 1) {
            unitRow = body[0].map(_unitCell); unitTxt = body[0];
            if (unitRow.every(Boolean) && unitRow.some(function (x) { return x.unit; })) { var ur0 = body[0].join('\u0001'); body = body.slice(1); at = at.slice(1); body = body.filter(function (r, q) { var s2 = r.join('\u0001') === ur0; if (s2) at[q] = -1; return !s2; }); at = at.filter(function (q) { return q !== -1; }); } else unitRow = null;
        }
        var FI = _ftInTable({ first: hasHeader ? first : [], body: body, own: own, unit: unitRow, said: unitRow ? unitTxt : null, width: width, dc: typeof env.dc === 'boolean' ? env.dc : app }, out, env);
        var allCells = []; body.forEach(function (r, q) { r.forEach(function (x, j) { if (FI.was[j] && FI.was[j][q] !== undefined) return; var rr = /^(\d[\d.,]*)\s*(?:[a-z']+\s*)?(?:-|~|\u2013|\bto\b)\s*(\d[\d.,]*)\s*(?:[a-z']+)?$/i.exec(String(x).trim()); if (rr) allCells.push(rr[1], rr[2]); else if (_looksNum(x)) allCells.push(String(x).replace(/\s*[a-z#'"\/]+$/i, '').trim()); }); });
        var mark = _decimalMark(allCells, env);
        // a diameter with three digits behind its mark (9.625, 12,415) is no thousands: the size columns say which mark the decimals have
        if (mark.how === 'ambiguous' && hasHeader) {
            var szM = {}; first.forEach(function (x, j) { if (/^(?:od|id|odmax)$/.test(_hdr(x).key || '') || /\bdrift\b/i.test(x)) body.forEach(function (r) { var m = /^\d{1,3}([.,])\d{3}$/.exec(String(r[j] == null ? '' : r[j]).trim()); if (m) szM[m[1]] = 1; }); });
            if (Object.keys(szM).length === 1) mark = { dc: !!szM[','], how: 'detected' };
        }
        // lengths in feet and inches have no decimals, so no column says how the sizes in the names are written: 9,625" and 73,025 mm are listed pipe sizes with a decimal comma. 10,000# and 5,000 psi say nothing
        if (mark.how === 'setting' && !mark.dc && Object.keys(FI.was).length && _commaSize(body, hasHeader ? first.map(function (x) { return _hdr(x).key === 'name'; }) : [true])) mark = { dc: true, how: 'detected' };
        // cells parted by semicolons keep the comma for the decimals (type3-12)
        if (mark.how === 'ambiguous' && delim === ';' && !mark.dc && allCells.some(function (x) { return /\d,\d{3}$/.test(x); })) { mark = { dc: true, how: 'semicolon' }; out.notes.push('The cells are parted by semicolons, so numbers such as 9,450 were read with a decimal comma (9,450 = 9.45). Switch the decimal mark if that is wrong.'); }
        out.decimalComma = mark.dc; out.dcHow = mark.how;
        if (mark.how === 'ambiguous') out.notes.push('Numbers such as 2,500 can be read two ways: they were read with ' + (mark.dc ? 'a decimal comma (2,500 = 2.5)' : 'a decimal point (2,500 = 2500)') + '. Switch the decimal mark if that is wrong.');
        for (c = 0; c < width; c++) {
            var h = hasHeader ? _hdr(FI.head[c] || first[c]) : { key: null, unit: null, src: '', words: '' };
            var mine = own[c + 1];
            if (FI.src[c]) h.src = FI.src[c]; if (FI.was[c]) h.ftin = true;
            if (FI.inch[c] !== undefined) { h.key = 'skip'; h.known = h.said = true; }      // the inches are in the column of the feet
            // "From bottom", "Distance from bit": counted from the lower end of the string, so no depth. It says which end is the first line. "From" and "To bottom"
            // side by side are the two depths of a row
            if (LOW_END.test(h.words) && !(/^to\b/.test(h.words) && first.some(function (x, j) { return j !== c && _hdr(x).key === 'top'; }))) { h.key = 'skip'; h.known = h.low = true; }
            if (mine && typeof mine.key === 'string') { h.key = mine.key || 'skip'; h.mine = true; h.mineKey = mine.key === 'lenj' ? 'len' : h.key; h.said = true; h.joint = mine.key === 'lenj'; if (h.joint) h.key = 'len'; h.any = false; }
            else if (!h.key && KNOWN_REST.test(h.words)) { h.key = 'skip'; h.known = true; }
            if (unitRow && unitRow[c] && unitRow[c].unit && !h.unit && !h.bad) { h.unit = unitRow[c].unit; h.from0 = 'units row'; }
            if (mine && mine.unit) { h.unit = _unitOf(mine.unit); h.bad = null; h.from0 = 'yours'; }
            if (!h.key && !h.src) { h.key = _guessCol(body, c, heads, mark.dc); h.guess = !!h.key; }
            heads.push(h);
        }
        // the file of the app names the string that another one hangs in: a word of its own, that says nothing in other tables
        if (heads.some(function (h) { return h.key === 'nom' || h.key === 'how'; })) heads.forEach(function (h) { if (!h.key && h.words === 'inside') { h.key = 'skip'; h.known = true; } });
        // a heading that is not known is read from its cells only when no other column gives the names, or the lengths: "String" is not the item
        var keyOf = function () { return heads.map(function (h) { return h.key; }); };
        heads.forEach(function (h, j) {
            if (h.key || !h.src) return;
            // a column of units under any heading is the unit column
            var uc = body.map(function (r) { return String(r[j] == null ? '' : r[j]).trim(); }).filter(Boolean);
            if (uc.length && keyOf().indexOf('unit') === -1 && uc.every(function (x) { var w = _asLen(_unitOf(x)); return !!w && w.cat === 'length'; })) { h.key = 'unit'; h.guess = true; return; }
            var g = _guessCol(body, j, heads.map(function (x, i) { return i === j ? { key: null } : x; }), mark.dc), have = keyOf();
            // plain numbers under a heading that is not known are not taken for the length: the heading says something this reader does not know
            if (g && g !== 'no' && have.indexOf(g) === -1 && !(g === 'len' && body.some(function (r) { return /^[-+\u2212]?[\d.,]+$/.test(String(r[j] || '').trim()); }))) { h.key = g; h.guess = true; }
        });
        // ditto marks: the cell above, in the order of the paste, before the rows are turned (docs/V61-PLAN.md 1.4)
        var gapAt = _gaps(text, env.gap, lines), BN = _blankNames(body, heads, function (q) { return !!gapAt[at[q]] || (Array.isArray(lines.at) && at[q] > 0 && lines.at[at[q]] - lines.at[at[q] - 1] > 1); }, env);
        var dit = _dittos(body, heads, at, gapAt, env, out);
        // feet and inches in one cell: said in one clear text, before a dash in it is taken for a range
        var fi = FI.bad ? { r: at[FI.bad.i] + 1, t: FI.bad.t } : null; if (hasHeader) first.forEach(function (x) { fi = fi || (_feetIn(x) ? { r: 0, t: _feetIn(x) } : null); });
        body.forEach(function (r, q) {
            if (!fi && loose && _feetIn(lines[at[q]], 'inch')) fi = { r: at[q] + 1, t: _fiParted(lines[at[q]], 'inch') };
            // sizes, weights, counts and a range from and to are never feet and inches; a column under a heading that is not known is asked about below
            r.forEach(function (x, j) { var t0 = !fi && !(heads[j] && (/^(?:no|name|grade|conn|partNo|serial|maker|equip|note|string|skip)$/.test(heads[j].key || '') || (!heads[j].key && heads[j].src))) ? _feetIn(x) : null; if (t0) fi = { r: at[q] + 1, t: t0 }; });
        });
        if (fi) { out.issues.push({ row: fi.r, code: 'BAD_UNIT', text: _clip(fi.t) }); out.doubts = []; heads.forEach(function (h, j) { out.columns.push({ n: j + 1, src: h.src, key: h.key, unit: h.unit ? h.unit.unit : null }); }); out.reading = _fiReading(_readingOf(heads, body, function (h) { return !!h.key && h.key !== 'skip'; }), body, FI); return out; }
        // the depths of a row in one cell: "0.00 - 5549.47"
        var RG = /^(\d[\d.,\s]*?(?:\s*[a-z']+)?)\s*(?:-|~|\u2013|\bto\b)\s*(\d[\d.,\s]*(?:\s*[a-z']+)?)$/i;
        heads.forEach(function (h, j) {
            if (!h.src || !/^(?:range|top|bot|len)$/.test(h.key || '')) return;
            var v = body.map(function (r) { return String(r[j] == null ? '' : r[j]).trim(); }).filter(Boolean), n = v.filter(function (x) { return RG.test(x); }).length;
            // "5-6" in a column of lengths can also be 5 feet 6 inches
            var fd = h.key === 'len' ? v.filter(function (x) { return /^\d{1,3}-(?:\d|1[01])(?:\.\d+)?$/.test(x); })[0] : null; if (fd && n >= v.length / 2) _doubt(out, 'dash', _q(fd) + ' under ' + _q(h.src, 30) + ' is read as a top and a bottom depth. For feet and inches write one number in feet.', 'the numbers beside a dash are a top and a bottom');
            if (n && n >= v.length / 2) h.key = 'range'; else if (h.key === 'range') h.key = null;
        });
        // a weight per foot, or the weight of the whole row: the unit says it (lb, kg, klb, t = a total). Without a unit the value is held against the weight in
        // the name and the listed weights of the size; what is not clearly a weight per foot is left out (type1-4)
        var tS = env.title && !env.unitSet ? _titleSizes(env.title) : { dia: null, wt: null };
        heads.forEach(function (h, j) {
            if (h.key !== 'wt') return;
            var cellsW = body.map(function (r) { return String(r[j] == null ? '' : r[j]).trim(); }), why = '';
            if (h.bad || (h.left && !h.unit) || (h.unit && h.unit.cat !== 'linearMass')) why = 'its unit is not a weight per length';
            else if (cellsW.some(function (v) { var m = /\d\s*([a-z]+)$/i.exec(v), u = m ? _unitOf(m[1]) : null; return m && ((u && u.cat === 'mass') || ODD_UNIT.test(m[1])); })) why = 'its values are total weights';
            else if (!h.unit && cellsW.some(Boolean) && cellsW.every(function (v) { var m = /\d\s*(\S+)$/.exec(v), u = m ? _unitOf(m[1]) : null; return !/\d/.test(v) || (!!u && u.cat === 'linearMass'); })) h.wtFrom = 'cells';      // every weight has its own unit
            else if (!h.unit) {
                // no unit in the heading: the lines above give it, or the choice made here; else the listed weights of the size say which one it can be, and that is
                // only a proposal, to be confirmed
                var nj = heads.map(function (x) { return x.key; }).indexOf('name'), oj = heads.map(function (x) { return x.key; }).indexOf('od'), KGM = 0.3048 / 0.45359237, n2 = { lb: 0, kg: 0 }, far = 0, seen2 = 0;
                h.wtU = tS.wt || (env.unitSet ? F.unitWord(_metric(env) ? 'kg/m' : 'lb/ft') : null); h.wtFrom = tS.wt ? 'title' : (env.unitSet ? 'yours' : 'assumed');
                var rowsW = body.map(function (r, k) {
                    var nm0 = _nameNums(r[nj], mark.dc).split(' '), ws = _findWeight(nm0), z = _splitSize(nm0).size, od = z !== null ? z : (oj !== -1 && F.parseSize(_nameNums(r[oj], mark.dc)) ? F.parseSize(_nameNums(r[oj], mark.dc)).in : _near(_listed().od, _cellNum(String(r[oj] || ''), mark.dc)));
                    if (oj !== -1 && z === null && (od === null || _near(_listed().od, od) === null)) { var mmO = _nearMm(_cellNum(String(r[oj] || ''), mark.dc)); if (mmO !== null) od = mmO; }
                    return { v: _cellNum(cellsW[k], mark.dc), ws: ws && !ws.bad ? ws.v : null, list: _fin(od) ? _listed().wt.filter(function (q) { return Math.abs(q[0] - od) <= 0.01; }).map(function (q) { return q[1]; }) : [] };
                }).filter(function (q) { return _fin(q.v); });
                rowsW.forEach(function (q) { [['lb', 1], ['kg', KGM]].forEach(function (u) { var x = q.v * u[1]; if ((q.ws !== null && Math.abs(x - q.ws) <= 0.02 * q.ws) || (q.ws === null && q.list.some(function (y) { return Math.abs(x - y) <= 0.012 * y; }))) n2[u[0]]++; }); });
                if (!h.wtU) h.wtU = F.unitWord(n2.lb !== n2.kg ? (n2.kg > n2.lb ? 'kg/m' : 'lb/ft') : (_metric(env) ? 'kg/m' : 'lb/ft'));
                rowsW.forEach(function (q) { var x = h.wtU.toCanon(q.v); seen2++; if (x > 1000 || (q.ws !== null && Math.abs(x - q.ws) > Math.max(0.3, 0.05 * q.ws)) || (q.list.length && x > 1.5 * Math.max.apply(null, q.list))) far++; });
                if (far) why = 'its values are not weights per length'; else if (h.wtFrom === 'assumed' && !n2.lb && !n2.kg) why = 'it has no unit';
            }
            if (why) { h.key = 'skip'; h.said = true; h.why = why; h.soft = !!(h.unit && h.unit.cat === 'mass') || !!h.bad && /^(?:klbs?|klbf|kips?|lbf|kgf?|t|te|tons?|tonnes?|mt|dan|kn|n)$/i.test(h.bad); out.notes.push(_clip('The column ' + _q(h.src || 'weight') + ' was left out: ' + why + (_metric(env) ? '. A row takes a weight per metre: head the column Weight (kg/m).' : '. A row takes a weight per foot: head the column Weight (lb/ft).'))); }
        });
        out.twins = []; _oneOfEach(heads, out, body, mark, env); var twins = out.twins; delete out.twins;
        if (out.issues.length) return out;
        // a meaning that was chosen here is used, or it is said why it cannot be: never dropped (rule R-CLOSED)
        if (_lostPick()) return out;
        function _lostPick() { var lostM = heads.filter(function (h) { return h.mineKey && h.mineKey !== 'skip' && h.key === 'skip'; })[0];
        if (lostM) { out.issues.push({ row: 0, code: 'BAD_UNIT', text: _clip('The column ' + _q(lostM.src || 'without a heading', 40) + ' cannot be used as you chose' + (lostM.mineKey === 'wt' ? ': ' + (lostM.why || 'its unit is not a weight per length') + '. Choose its unit beside it, or choose Not used.' : lostM.why ? ': ' + lostM.why + '. Choose its unit beside it, or choose Not used.' : ', because another column has that meaning. Choose Not used for one of the two.')) }); out.reading = _fiReading(_readingOf(heads, body, function (h) { return !!h.key && h.key !== 'skip' || h === lostM; }), body, FI); out.reading[heads.indexOf(lostM)].means = lostM.mineKey; return true; } return false; }
        _depthSide(heads, body, mark, out);
        // bare numbers of the OD and ID columns share one unit: the pipe rows say which one, by the listed pipe sizes (type1-11)
        var sizeUnit = _sizeUnitOf(body, heads, mark, env);
        if (sizeUnit.err) { out.issues.push({ row: 0, code: 'BAD_UNIT', text: sizeUnit.err }); return out; }
        // a file of several strings (the app's own tally CSV): one of them is read, the one asked for or the first
        var sj = keyOf().indexOf('string'), names = [], keep = null;
        if (sj !== -1) {
            body.forEach(function (r) { var v = String(r[sj] || '').trim(); if (v && names.indexOf(v) === -1) names.push(v); });
            if (names.length > 1) {
                keep = names.filter(function (v) { return typeof env.string === 'string' && v.toLowerCase() === env.string.trim().toLowerCase(); })[0] || names[0];
                out.notes.push('The table holds ' + names.length + ' strings: the rows of ' + _q(keep) + ' are read. The others are ' + names.filter(function (v) { return v !== keep; }).slice(0, 6).map(function (v) { return _q(v); }).join(', ') + '.');
            }
        }
        out.strings = names;
        heads.forEach(function (h, j) { out.columns.push({ n: j + 1, src: h.src, key: h.key, unit: h.unit ? h.unit.unit : null }); });
        var used = heads.map(function (h) { return h.key; });
        function programme() { out.issues.push({ row: 0, code: 'NO_DEPTH', text: _clip('This looks like a casing programme, with one line per string, and a tally is the rows of one string. Write one line per string in Describe it, for example: ' + (_metric(env) ? '9-5/8" 69.94 kg/m casing to 2600 m, cemented to 1500 m.' : '9-5/8" 47 lb/ft casing to 8500 ft, cemented to 5000 ft.')) }); return out; }
        if (_programme(heads, body)) return programme();
        if (used.indexOf('name') === -1) { out.issues.push({ row: 0, code: 'NO_TARGET', text: _clip('No column names the items' + _seen(heads) + '. ' + (hasHeader ? 'Name one of them Item.' : 'Add a heading row such as Item, OD, Length.')) }); return out; }
        var cols = {}, badU = null; heads.forEach(function (h) { if (h.key) cols[h.key] = h; });
        ['od', 'odmax', 'id', 'len', 'cum', 'top', 'bot', 'range'].forEach(function (k) {
            var h = cols[k], u = h && _asLen(h.unit), inch = (k === 'top' || k === 'bot' || k === 'cum' || k === 'range') && u && u.unit === 'in'; if (!h || !(h.bad || inch || (u && u.cat !== 'length'))) return;
            if (k === 'len' || (used.indexOf('len') === -1 && !/^(?:od|odmax|id)$/.test(k))) badU = badU || h;
            else { h.key = 'skip'; h.said = true; h.why = 'its unit is not one of a ' + (/^(?:od|odmax|id)$/.test(k) ? 'size' : 'depth'); out.notes.push('The column ' + _q(h.src) + ' was left out: its unit is not one of a ' + (/^(?:od|odmax|id)$/.test(k) ? 'size' : 'depth') + '.'); }
        });
        if (_lostPick()) return out;
        used = heads.map(function (h) { return h.key; });
        if (badU) { out.issues.push({ row: 0, code: 'BAD_UNIT', text: 'The unit in the heading ' + _q(badU.src) + ' is not one of a length. Give the lengths in ' + _mft(env) + ', and write the unit in the heading.' }); return out; }
        if (_programme(heads, body)) return programme();
        if (used.indexOf('len') === -1 && used.indexOf('cum') === -1 && used.indexOf('range') === -1 && !(used.indexOf('top') !== -1 && used.indexOf('bot') !== -1)) { out.issues.push({ row: 0, code: 'NO_DEPTH', text: _clip('No column gives the lengths' + _seen(heads) + '. ' + (hasHeader ? 'Add a column Length (' + (_metric(env) ? 'm' : 'ft') + '), or both a Top and a Bottom column.' : 'Add a heading row such as Item, OD, Length (' + (_metric(env) ? 'm' : 'ft') + ').') + (used.indexOf('bot') !== -1 || used.indexOf('top') !== -1 ? ' With one depth for each item write one line per item in Describe it, for example: packer at ' + (_metric(env) ? '2500 m.' : '8200 ft.') : '')) }); return out; }
        // the top or bottom column and the length column both rounded: seen when all three are there
        var cents = used.indexOf('len') !== -1 && used.indexOf('top') !== -1 && used.indexOf('bot') !== -1, topU = heads[used.indexOf('top')], unitFt = topU && topU.unit ? _asLen(topU.unit).toCanon(1) : (_metric(env) ? 1 / 0.3048 : 1);
        var assumedLen = null, assumedSize = null, assumedWt = null, sizeSure = false, left = [], total = null, d = _fin(env.start_ft) ? env.start_ft : null, prevCum = 0, prevAt = null;
        var noSn = [], read = [], rowAt = {}, joints = 0, sums = [], plain = [], noId = [], ttl = env.title ? _titleUnit(String(env.title).split(/\r?\n/)) : null, ttlUsed = false;
        if (ttl && ttl.two) { out.issues.push({ row: 0, code: 'BAD_UNIT', text: 'The lines above the headings name metres and feet. Write the unit in the heading of the lengths.' }); return out; }
        body.forEach(function (cells, bi) {
            if (keep !== null && String(cells[sj] || '').trim() !== keep) return;
            var R = { n: at[bi] + 1, src: lines[at[bi]], name: '', kind: null, how: null, candidates: [], len_ft: null, count: null, od_in: null, id_in: null, wt_ppf: null,
                      grade: '', conn: '', partNo: '', serial: '', maker: '', equip: '', note: '', top_ft: null, bot_ft: null, cum_ft: null, row: null, issues: [], lenAt: {} };
            function bad(code, t) { R.issues.push({ code: code, text: _clip(t) }); }
            rowAt[bi] = R; if (BN.of[bi] !== undefined) { R.blankOf = BN.of[bi]; R.pipeAs = BN.as[bi]; }
            (dit[bi] || []).forEach(function (t) { bad('AMBIGUOUS', t); });
            // a Unit column gives the unit of the lengths and depths of its row (type1-12); "jts" or "ea" there belongs to a count
            var beside = false, lenFrom = '', uj = used.indexOf('unit'), uT = uj === -1 ? '' : String(cells[uj] == null ? '' : cells[uj]).trim(), rowU = null;
            if (uT && !/^(?:jts?|joints?|ea|each|pcs?|no|nos|-+)$/i.test(uT)) { rowU = _asLen(_unitOf(uT)); if (!rowU || rowU.cat !== 'length') { bad('BAD_UNIT', _q(uT) + ' in the unit column is not a length unit.'); rowU = null; } }
            // the unit of a length or a depth: in the cell, the heading, the unit column, the lines above, chosen here; beside feet and inches in feet (asked on a page in metres, see _fiPlain); else the
            // unit of the page, assumed
            function lenUnit(h, inCell, rowU) {
                var w, from; beside = false;
                if (inCell) { w = inCell; from = 'cells'; } else if (h.unit && _asLen(h.unit).cat === 'length') { w = _asLen(h.unit); from = h.from0 || 'heading'; } else if (rowU) { w = rowU; from = 'unit column'; } else if (ttl) { w = ttl.unit; from = 'title'; ttlUsed = true; }
                else if (h.ftin && uj === -1 && !env.unitSet) { w = F.unitWord('ft'); from = _metric(env) ? 'assumed' : 'cells'; beside = true; }
                else { w = F.unitWord(_metric(env) ? 'm' : 'ft'); from = env.unitSet ? 'yours' : 'assumed'; if (!env.unitSet) assumedLen = w.unit; }
                _mark(h, from, w.unit); lenFrom = beside ? 'beside' : from; return w;
            }
            // what says that the cell is in feet, for the question about metres (_tableSane): hand = the unit was picked for this very column, two = the heading and the unit column both name one
            function said1(h, w, inFi, rowU) { R.lenAt[h.key] = { fi: inFi, unit: w.unit, from: lenFrom, src: h.src, beside: !!h.ftin, hand: h.from0 === 'yours' && lenFrom === 'yours', two: !!rowU && lenFrom !== 'cells' && lenFrom !== 'unit column' }; }
            heads.forEach(function (h, j) {
                var v = cells[j] == null ? '' : String(cells[j]).trim();
                if (v === '' || /^(?:[-\u2013\u2014]+|n\/a)$/i.test(v) || !h.key || h.key === 'no' || h.key === 'string' || h.key === 'skip' || h.key === 'unit') return;
                if (h.key === 'how') { if (/^est/i.test(v)) R.countEst = true; return; }
                if (h.key === 'range') {
                    var rg2 = RG.exec(v), ru = null, rv = rg2 ? [rg2[1], rg2[2]].map(function (x) { var m2 = /^([-+\u2212]?[\d.,\s]*\d)\s*([a-z']+)?$/i.exec(x.trim()); if (m2 && m2[2]) ru = _asLen(_unitOf(m2[2])) || { cat: 'bad' }; return m2 ? _cellNum(m2[1], mark.dc) : NaN; }) : [];
                    if (!rg2 || !_fin(rv[0]) || !_fin(rv[1]) || (ru && ru.cat !== 'length')) { bad('BAD_NUMBER', _q(v) + ' is not a top and a bottom depth.'); return; }
                    ru = lenUnit(h, ru, rowU); said1(h, ru, false, rowU); R.top_ft = ru.toCanon(rv[0]); R.bot_ft = ru.toCanon(rv[1]); return;
                }
                if (h.key === 'nom') { if (/^placeholder$/i.test(v)) R.nom = true; return; }
                if (h.key === 'count') {      // "≈ 16 jts", "10 jts measured", "about 12 joints"
                    var cw = /^(?:(\u2248|~|about|approx\.?|ca\.?)\s*)?(\d[\d.,\s]*?)\s*(?:(?:jts?|joints?)\b)?\s*(measured|estimated)?$/i.exec(v.replace(/\s*(?:ea|each|pcs?|pieces?|nos?)\.?$/i, ''));
                    v = v.replace(/\s*(?:ea|each|pcs?|pieces?|nos?|jnts?)\.?$/i, '');
                    if (cw && (cw[1] || cw[3])) { var cn = _cellNum(cw[2], mark.dc); if (_fin(cn) && cn >= 1 && cn === Math.floor(cn)) { R.count = cn; if (cw[1] || /est/i.test(cw[3] || '')) R.countEst = true; return; } }
                }
                if (h.key === 'serial' && NO_SERIAL.test(v)) { if (noSn.indexOf(v) === -1) noSn.push(v); return; }
                if (h.key === 'name' || h.key === 'grade' || h.key === 'conn' || h.key === 'partNo' || h.key === 'serial' || h.key === 'maker' || h.key === 'equip' || h.key === 'note') { R[h.key] = R[h.key] ? R[h.key] + ' ' + v : v.slice(0, 120); return; }
                var mm = /^([-+\u2212]?[\d.,\s]*\d)\s*(.*)$/.exec(v);
                if (h.key === 'od' || h.key === 'odmax' || h.key === 'id' || h.key === 'sealBore') {
                    var isOd = h.key === 'od' || h.key === 'odmax', vN = _nameNums(v, mark.dc), p = F.parseSize(vN), num = mm ? _cellNum(mm[1], mark.dc) : NaN;
                    if (p && /[\/"]|in|mm|cm/i.test(vN)) { _mark(h, 'cells', /mm|cm/i.test(vN) ? 'mm' : 'in'); R[h.key + '_in'] = /mm/i.test(vN) && isOd && _fin(num) && _nearMm(num) !== null ? _nearMm(num) : p.in; return; }
                    if (!mm || !_fin(num)) { bad('BAD_NUMBER', _q(v) + ' in the ' + (isOd ? 'OD' : h.key === 'id' ? 'ID' : 'seal bore') + ' column is not a size.'); return; }
                    var hw = mm[2] ? F.unitWord(mm[2]) : (h.unit && h.unit.cat === 'lengthSmall' ? h.unit : null), hl = !hw && h.unit && h.unit.cat === 'length' ? h.unit : null;
                    if (hl) { _mark(h, h.from0 || 'heading', hl.unit); R[h.key + '_in'] = _snap64(hl.toCanon(num) * 12); return; }
                    if (hw && hw.cat === 'lengthSmall') { _mark(h, mm[2] ? 'cells' : h.from0 || 'heading', hw.unit); R[h.key + '_in'] = hw.metric ? _snap64(hw.toCanon(num)) : hw.toCanon(num); if (h.key === 'od' && hw.unit === 'mm' && num === Math.floor(num)) R.odMm = num; return; }
                    if (mm[2]) { bad('BAD_UNIT', _q(mm[2]) + ' is not a size unit.'); return; }
                    var inIn = sizeUnit.unit === 'mm' ? num / 25.4 : num, near = _near(isOd ? _listed().od : _listed().id.concat(_listed().od), inIn);
                    if (sizeUnit.unit === 'mm' && isOd && near === null) { var nl = _nearMm(num); if (nl !== null) near = nl; }
                    if (isOd && near === null && !(inIn >= _minOd() && inIn <= 60)) { bad('BAD_UNIT', _q(v) + ' in the OD column cannot be an OD in ' + (sizeUnit.unit === 'mm' ? 'millimetres' : 'inches') + ': write the unit in the heading, for example OD (' + (sizeUnit.unit === 'mm' ? 'in' : 'mm') + ').'); return; }
                    R[h.key + '_in'] = near !== null ? near : (sizeUnit.unit === 'mm' ? _snap64(inIn) : num); _mark(h, sizeUnit.from, sizeUnit.unit); if (sizeUnit.from === 'assumed') { assumedSize = sizeUnit.unit; sizeSure = sizeUnit.sure; }
                    return;
                }
                // a fraction in a length cell: "1 1/2 ft", "1-1/2", "3/4 m" (review L5V-5)
                var fr = (h.key === 'len' || h.key === 'top' || h.key === 'bot' || h.key === 'cum') ? /^(?:(\d{1,6})(?:\s+|-))?(\d{1,3})\/(\d{1,3})(?![\d\/])\s*(.*)$/.exec(v) : null;
                if (fr && +fr[3] > 0 && +fr[2] < +fr[3]) mm = [v, String((fr[1] ? +fr[1] : 0) + fr[2] / fr[3]), fr[4]];
                else if (fr) { bad('BAD_NUMBER', _q(v) + ' in the ' + h.key + ' column is not a length.'); return; }
                if (!mm) { if (h.key === 'count' && /^(\d+)\s*(?:jts?|joints?)$/i.test(v)) { R.count = +/^(\d+)/.exec(v)[1]; return; } bad('BAD_NUMBER', _q(v) + ' in the ' + h.key + ' column is not a number.'); return; }
                // a space parts thousands (9 450); in any other place it parts two numbers, and "30 6" is not 306
                if (!fr && /\d\s+\d/.test(mm[1]) && !/^[-+\u2212]?\d{1,3}(?:\s\d{3})+(?:[.,]\d+)?$/.test(mm[1].trim())) { bad('BAD_NUMBER', _q(v) + ' under ' + _q(h.src || h.key, 30) + ' holds two numbers. Write one number.'); return; }
                var nv = fr ? +mm[1] : _cellNum(mm[1], mark.dc), unit = mm[2].trim();
                if (!_fin(nv)) { bad('BAD_NUMBER', _q(mm[1]) + ' is not a number' + (mark.dc ? ' (read with a decimal comma)' : '') + '.'); return; }
                if (h.key === 'count') { if (unit && !/^(?:jts?|joints?)$/i.test(unit)) { bad('BAD_UNIT', _q(unit) + ' is not a joint count.'); return; } if (nv !== Math.floor(nv) || nv < 1) { bad('BAD_NUMBER', 'The joint count ' + _q(mm[1]) + ' is not a whole number of 1 or more.'); return; } R.count = nv; return; }
                if (h.key === 'wt') { var ww = unit ? _unitOf(unit) : h.unit; if (unit && (!ww || ww.cat !== 'linearMass')) { bad('BAD_UNIT', _q(unit) + ' is not a weight unit.'); return; } ww = ww || h.wtU || F.unitWord(_metric(env) ? 'kg/m' : 'lb/ft'); _mark(h, unit ? 'cells' : (h.unit ? h.from0 || 'heading' : h.wtFrom || 'assumed'), ww.unit); if (h.from === 'assumed') assumedWt = ww.unit; R.wt_ppf = ww.toCanon(nv); if (/kg/.test(ww.unit)) R.wtKg = true; return; }
                var lw = unit ? _asLen(_unitOf(unit)) : null;
                if (!unit && h.unit && rowU && rowU.unit !== _asLen(h.unit).unit) { bad('BAD_UNIT', 'The heading ' + _q(h.src) + ' and the unit column (' + _q(uT) + ') say different units.'); return; }
                if (FI.was[j] && FI.was[j][bi] !== undefined && rowU && rowU.unit !== 'ft') { bad('BAD_UNIT', _q(FI.was[j][bi], 24) + ' is in feet and inches, and the unit column says ' + _q(uT) + '. Correct one of them.'); return; }
                if (unit && /^(?:jts?|joints?)$/i.test(unit) && h.key === 'len') { R.count = nv; return; }
                if (unit && (!lw || lw.cat !== 'length')) { bad('BAD_UNIT', _q(unit) + ' is not a length unit.'); return; }
                lw = lenUnit(h, lw, rowU);
                var ft = lw.toCanon(nv), inFi = !!(FI.was[j] && FI.was[j][bi] !== undefined); said1(h, lw, inFi, rowU);
                if (h.ftin && !inFi && !unit && !rowU && !fr && lw.unit === 'ft') plain.push({ j: j, t: v, v: nv, src: h.src, met: lenFrom === 'beside' && _metric(env), what: /^(?:top|bot)$/.test(h.key) ? 'depths' : 'lengths' });
                if (h.key === 'len') R.len_ft = ft; else if (h.key === 'top') R.top_ft = ft; else if (h.key === 'bot') R.bot_ft = ft; else if (h.key === 'cum') R.cum_ft = ft;
            });
            // a line that adds up the lines above it is no row of the string (type2-13, model2-7)
            if (SUM_ROW.test(R.name) && !_exactName(R.name)) { sums.push(R.name); if (_fin(R.len_ft) && !(R.count > 1 && cols.len && cols.len.joint)) total = R.len_ft; return; }
            R.cells0 = cells; R.said = heads.map(function (h, j) { return h.key === 'no' || h.key === 'string' ? '' : String(cells[j] == null ? '' : cells[j]); }).join(' | ');
            read.push(R);
        });
        _fiPlain(out, plain);
        if (noSn.length) out.notes.push(_clip('No serial number: ' + noSn.slice(0, 5).map(function (x) { return _q(x, 24); }).join(', ') + '. Those cells stay blank.'));
        if (sums.length) out.notes.push(_clip((sums.length === 1 ? 'The line ' : 'The lines ') + sums.slice(0, 6).map(function (x) { return _q(x, 24); }).join(', ') + (sums.length === 1 ? ' was' : ' were') + ' left out: a total is no item.'));
        // written from the bottom of the string up? The pasted depths say it, else the items that can only stand at an end; the rows are turned round
        // (type1-10). env.order 'asis' | 'turn' takes the choice away from this rule
        var tvj = heads.map(function (h, j) { return h.key === 'skip' && /\b(?:tvd|tvdss|vertical)\b/.test(h.words + ' ' + (h.ref || '')) ? j : -1; }).filter(function (j) { return j !== -1; })[0];
        read.forEach(function (R) { if (tvj !== undefined) R.tv0 = _cellNum(String((R.cells0 || [])[tvj] || '').replace(/\s*[a-z']+$/i, ''), mark.dc); });
        var lowH = heads.filter(function (h) { return h.low && !h.mine; })[0], lowj = heads.indexOf(lowH);
        if (lowH) read.forEach(function (R) { R.low0 = _cellNum(String((R.cells0 || [])[lowj] || '').replace(/\s*[a-z']+$/i, ''), mark.dc); });
        var turn = _bottomUp(read, env, F, lowH);
        if (lowH) out.notes.push(_clip('The column ' + _q(lowH.src, 40) + ' counts from the lower end of the string. It is used for the order of the lines only.'));
        if (turn.turn) { read.reverse(); out.turned = true; }
        if (turn.text) out.notes.push(turn.text);
        if (turn.sure === false) _doubt(out, 'turn', turn.text, turn.turn ? 'the last line is the top' : 'the first line is the top');
        // the lines without a name: joints of the pipe above where the rows are made into a string. Without start_ft they are only looked up in one, and a line without a name has nothing to look up: refused
        var blankOk = _blankLens(read, turn.fromLow, sums.length > 0), build = _fin(env.start_ft); blankOk.forEach(function (x) { if (!build) x.R.name = ''; else if (x.R.count === null) x.R.count = 1; });
        var maxOd = null, oddOd = null, notRun = null, profs = {}, noGo = [], noSh = [], pipeSb = [];
        read.forEach(function (R) {
            var nr = NOT_RUN.exec(R.said); if (nr) notRun = notRun || [R.name, nr[0]];
            function bad(code, t) { R.issues.push({ code: code, text: _clip(t) }); }
            // a size inside the name ("Tubing 3-1/2" 9.3#") when no OD column gave one; "78 jts" in the name
            var nm = _nameNums(R.name, mark.dc).replace(/(\S)\s*(?:x|\u00d7)\s*\d[\d.,]*\s*(?:ft|feet|m|')(?:\s+long)?$/i, '$1').replace(/(\S)[\s,-]+(?:jt|jnt|joint)\.?\s*(?:no\.?\s*)?#?\d{1,4}$/i, '$1'), words = nm ? nm.split(' ') : [], sz = _splitSize(words);
            // "(245 jts)", "245 jts", "1 jt": the joint count, in brackets or not
            var JTS = /(?:^|\s)\(?\s*(\d{1,4})\s*(?:jts?|joints?)\b\.?\s*\)?/i, cm = JTS.exec(nm);
            if (cm) { words = nm.replace(JTS, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean); sz = _splitSize(words); }
            if (cm && R.count === null) R.count = +cm[1];
            // pipe sizes written in millimetres are the listed size they stand for
            var mmN = sz.size !== null ? _nearMm(sz.size * 25.4) : null; if (mmN !== null && /\d\s*mm\b/i.test(nm)) sz.size = mmN;
            var findName = (sz.size !== null ? sz.rest.join(' ') : words.join(' ')).replace(/(?:^|\s)[\d.,]+\s*(?:#|lbs?\/ft|ppf|kg\/m)(?=\s|$)/i, ' ').replace(/\s+/g, ' ').trim();
            var wm = /(?:^|\s)([\d.,]+)\s*(#|lbs?\/ft|ppf|kg\/m)(?=\s|$)/i.exec(nm);
            if (wm && R.wt_ppf === null) { var wv = F.num(wm[1]); if (_fin(wv) && wv > 0) { R.wt_ppf = /kg/i.test(wm[2]) ? wv / (0.45359237 / 0.3048) : wv; R.wtKg = /kg/i.test(wm[2]); } }
            // a grade in the name ("Tubing 3-1/2" 9.3# L80"): kept as the grade when it is one of the grade table (review L5V-4; a profile
            // code such as X25 is not), left out of the name search either way
            findName = findName.split(' ').filter(function (w) { if (GRADE_WORD.test(w)) { if (!R.grade && _grade(w)) R.grade = _grade(w); return false; } return true; }).join(' ');
            // "Packer set 7\"" is a packer: the word set, landed, installed or run behind an item is no part of its name (type2-2)
            var bare = /^(.*\S)\s+(?:set|landed|installed|run)$/i.exec(findName); if (bare && !_exactName(findName) && _exactName(bare[1])) findName = bare[1];
            // an X, R, XN or RN nipple: the letters are its profile, and a number in the name stays in the name
            var prN = PROF.exec(nm); if (prN && !(/no-?\s?go/i.test(prN[0]) && _profKind(prN[1]) !== 'nogo')) { R.prof = prN[1].toUpperCase(); findName = _profKind(prN[1]) === 'nogo' ? 'no-go nipple' : 'landing nipple'; sz = { size: null, rest: [] }; profs[R.prof] = findName; var prT = nm.slice(prN[0].length).replace(/^[\s,:(]+|[\s)]+$/g, ''); if (/\d/.test(prT)) left.push([R.name, prT]); }
            // a second size ("hanger 11\" x 3-1/2\"") says nothing about what the item is
            if (sz.size !== null) findName = findName.split(' ').filter(function (w) { return !/^x$/i.test(w) && !(/\d/.test(w) && F.parseSize(w)); }).join(' ');
            if (R.len_ft !== null) R.lenOf = [R.lenAt.len];
            else if (_fin(R.top_ft) && _fin(R.bot_ft)) { R.lenOf = R.lenAt.top || R.lenAt.bot ? [R.lenAt.top, R.lenAt.bot] : [R.lenAt.range]; R.len_ft = R.bot_ft - R.top_ft; R.issues.push({ code: 'NOTE', text: 'The length was taken from the top and bottom depths.' }); }
            if (turn.fromLow && _fin(R.cum_ft)) { var nx = read[read.indexOf(R) + 1]; prevCum = nx && _fin(nx.cum_ft) ? nx.cum_ft : 0; prevAt = nx ? nx.lenAt.cum : null; }      // the running total counts from the lowest line
            if (R.len_ft === null && _fin(R.cum_ft)) { R.lenOf = [R.lenAt.cum].concat(prevAt || []); R.len_ft = R.cum_ft - prevCum; R.issues.push({ code: 'NOTE', text: 'The length was taken from the cumulative column.' }); }
            if (_fin(R.cum_ft)) { prevCum = R.cum_ft; prevAt = R.lenAt.cum; }
            // a joint count beside the length of one joint
            if (R.count > 1 && _fin(R.len_ft) && cols.len && !R.countEst) {
                if (cols.len.joint && R.len_ft <= 55) { R.len_ft *= R.count; R.issues.push({ code: 'NOTE', text: 'The joint length was multiplied by the number of joints.' }); joints++; }
                else if (R.len_ft / R.count < 5) bad('OUT_OF_RANGE', 'A length of ' + _view(env).len(R.len_ft) + ' for ' + R.count + ' joints: give the length of all of them together.');
            }
            if (!R.name) bad('UNKNOWN_ITEM', 'This row has no name.' + (!build ? '' : R.noJoint === 'sum' ? ' Its length is that of the lines above it together: a total needs the word Total.' : R.noJoint === 'head' ? ' The named line above has the length of these lines together. Leave these lines out; or delete that line in the text above and write its name on the first of these.' : R.noJoint ? ' It is no full joint of the pipe above: that is ' + _view(env).len(JT_MIN_FT) + ' to ' + _view(env).len(55) + ' long.' +
                (R.unitCan ? ' If the lengths are in ' + (R.unitCan === 'm' ? 'metres' : 'feet') + (R.lenOf && R.lenOf.some(function (x) { return x && (x.beside || x.from === 'cells' || x.from === 'unit column'); }) ? ', write ' + R.unitCan + ' behind the numbers.' : ', choose ' + (R.unitCan === 'm' ? 'Metres' : 'Feet') + ' for their column.') : '') : ''));
            else {
                // a line without a name is what the pipe above is: its name was made shorter (the joint number, a count), so the kind picked for that pipe counts
                var al = env.aliases && typeof env.aliases === 'object' ? env.aliases[(R.pipeAs || R.name).toLowerCase()] : null;
                if (al && L.entry(al)) { R.kind = al; R.how = 'alias'; }
                else {
                    var hits = _best(findName ? _find(findName) : []);
                    if (findName && !hits.some(function (x) { return x.how !== 'fuzzy'; })) { var whole = findName; SHORT.forEach(function (q) { whole = whole.replace(q[0], q[1]); }); if (whole !== findName) { var h2 = _best(_find(whole)); if (h2.length === 1 && h2[0].how === 'exact') hits = h2; } }
                    if (hits.length === 1 && hits[0].key === 'washpipe' && WASH.test(R.name) && !/washover/i.test(R.name)) { R.candidates = ['washpipe']; bad('AMBIGUOUS', _q(R.name) + ' can be the pipe inside a screen, or washover pipe for fishing: pick its kind.'); if (out.unknown.indexOf(R.name) === -1) out.unknown.push(R.name); }
                    else if (hits.length === 1 && hits[0].how !== 'fuzzy') { R.kind = hits[0].key; R.how = hits[0].how; }
                    else if (hits.length === 1) { R.how = 'fuzzy'; R.candidates = [hits[0].key]; bad('AMBIGUOUS', 'Did you mean ' + L.entry(hits[0].key).name + ' for ' + _q(R.name) + '? Pick the kind.'); }
                    else { R.candidates = (hits.length ? hits.map(function (x) { return x.key; }) : _suggest(findName)); bad(hits.length ? 'AMBIGUOUS' : 'UNKNOWN_ITEM', hits.length ? _q(R.name) + ' could be several items: pick the kind.' : R.candidates.length ? _q(R.name) + ' is not in the library under that name. Closest: ' + R.candidates.slice(0, 3).map(function (k) { return L.entry(k).name; }).join(', ') + '. Pick its kind.' : 'I do not know ' + _q(R.name) + ': pick its kind.'); if (out.unknown.indexOf(R.name) === -1) out.unknown.push(R.name); }
                }
            }
            // the size in the name is the OD of a pipe; on a tool it is the size it is for (a 9-5/8" packer goes in 9-5/8" casing): kept as the
            // nominal size, the OD stays blank (plan D7), as the command box does
            var e0 = R.kind ? L.entry(R.kind) : null, nominal = null, tube = !!e0 && (e0.pipe || PUPS.test(R.kind));      // a pup joint is pipe: the size in its name is its OD, and a largest OD is that of its coupling
            if (e0 && !tube && _fin(R.odmax_in)) { if (_fin(R.od_in) && Math.abs(R.od_in - R.odmax_in) > 0.002) maxOd = maxOd || [R.name, R.odmax_in, R.od_in]; R.od_in = R.odmax_in; }      // the largest OD of a tool is the one that has to pass
            if (tube) _pipeOd(R, sz.size, cols.od, env, bad, out);
            if (tube && _fin(R.odMm) && _nearMm(R.odMm) !== null) R.od_in = _nearMm(R.odMm);      // 178 mm pipe is 7", as in a typed line; a tool keeps what is written
            if (sz.size !== null && R.od_in === null && e0) {
                if (tube) { R.od_in = sz.size; if (e0.pipe && !/^(?:dc|hwdp)$/.test(R.kind) && _near(_listed().od, sz.size) === null) oddOd = oddOd || [R.name, sz.size]; }
                else { nominal = sz.size; R.issues.push({ code: 'NOTE', text: 'The size ' + F.sizeName(sz.size) + ' is kept as the nominal size; the OD and ID stay blank until entered.' }); }
            }
            // a size that stands in the name of a tool behind OD or ID, and in no column of its own
            var szW = e0 && !tube ? /(?:^|[\s,(])(od|id|o\.d\.|i\.d\.)\s*[:=]?\s*\d[\d.,\/-]*\d?/i.exec(R.name) : null; if (szW && (/^o/i.test(szW[1]) ? R.od_in : R.id_in) === null) left.push([R.name, szW[0].replace(/^[\s,(]+/, '')]);
            // a weight in kg/m is the listed one it stands for; the numbers of a pipe name that say none of size, weight, joints or length are named
            if (tube && R.wtKg && _fin(R.od_in) && _fin(R.wt_ppf)) { var wNear = _listed().wt.filter(function (q) { return Math.abs(q[0] - R.od_in) <= 0.002 && Math.abs(q[1] - R.wt_ppf) <= 0.006 * q[1]; }).sort(function (p, q) { return Math.abs(p[1] - R.wt_ppf) - Math.abs(q[1] - R.wt_ppf); })[0]; if (wNear) R.wt_ppf = wNear[1]; }
            if (tube) {
                var lw0 = (sz.size !== null ? sz.rest : words).join(' ').replace(/(?:^|\s)[\d.,]+\s*(?:#|lbs?\/ft|ppf|kg\/m)(?=\s|$)/i, ' ').replace(/(?:^|\s)(?:joints?|jts?|jnt|single|no|nr|number|#)\.?\s*(?:no\.?\s*)?#?\d{1,4}(?=\s|$)/ig, ' ').split(' ').filter(function (w) { return /\d/.test(w) && !GRADE_WORD.test(w) && !(R.conn && w.toLowerCase() === R.conn.toLowerCase()); });
                if (lw0.length && !(sz.size !== null && lw0.length === 1 && F.parseSize(lw0[0]))) left.push([R.name, lw0.join(' ')]);
            }
            if (!_fin(R.len_ft)) bad('NO_DEPTH', 'This row has no length.');
            else if (!(R.len_ft > 0)) bad('OUT_OF_RANGE', 'A length must be above 0.');
            if (R.od_in !== null && R.id_in !== null && !(R.od_in > R.id_in)) bad('BAD_ORDER', 'The OD must be larger than the ID.');
            if (R.kind && _fin(R.len_ft) && R.len_ft > 0) {
                var e = L.entry(R.kind), row = { kind: R.kind, name: R.name.slice(0, 80), len_ft: R.len_ft };
                if (R.od_in !== null) row.od_in = R.od_in; if (R.id_in !== null) row.id_in = R.id_in; if (R.wt_ppf !== null) row.wt_ppf = R.wt_ppf;
                if (R.grade) row.grade = R.grade.slice(0, 24); if (R.conn) row.conn = R.conn.slice(0, 24); if (R.partNo) row.partNo = R.partNo.slice(0, 80); if (R.serial) row.serial = R.serial.slice(0, 80);
                // the drawing options of the catalogue entry, as a typed item has them: a mule shoe is drawn with its slanted cut (flow1-5)
                if (e && e.opts) row.opts = Object.assign({}, e.opts);
                if (nominal !== null) row.opts = Object.assign(row.opts || {}, { size_in: nominal });
                if (R.count !== null && !R.countEst && e && e.pipe) row.count = R.count;      // an estimate follows from the lengths, it is no count to keep
                if (R.equip) row.equip = R.equip.slice(0, 80); if (R.note) row.note = R.note.slice(0, 500); if (R.nom) row.lenNom = true;
                if (_fin(R.sealBore_in)) { if (e && e.pipe) pipeSb.push(R.name); else row.sealBore_in = R.sealBore_in; }
                if (R.prof) row.opts = Object.assign(row.opts || {}, { profile: R.prof });
                if (R.kind === 'nogo' && _fin(R.sealBore_in) && R.id_in === null) noGo.push([R.name, R.sealBore_in]); else if (R.kind === 'nogo' && _noShoulder(R)) noSh.push([R.name, R.id_in, R.sealBore_in]);
                // a pipe with a size and a weight of the pipe table takes its ID from that table (never from memory)
                if (e && e.pipe && R.od_in !== null && R.wt_ppf !== null && R.id_in === null && typeof L.pipeSpec === 'function') { var ps = L.pipeSpec(R.od_in, R.wt_ppf, R.kind === 'casing' || R.kind === 'liner' ? 'casing' : 'tubing'); if (ps && _fin(ps.id_in)) { row.od_in = ps.od_in; row.wt_ppf = ps.wt_ppf; row.id_in = ps.id_in; if (_fin(ps.like) && typeof L.likeText === 'function') { var lk = L.likeText(ps, _view(env)); if (noId.indexOf(lk) === -1) noId.push(lk); } } }
                if (e && e.pipe && row.id_in === undefined && _fin(row.od_in)) { var nt = _wtNote(_view(env), R.kind === 'casing' || R.kind === 'liner' ? 'casing' : 'tubing', row.od_in, row.wt_ppf), nq = nt || _view(env).sizeName(row.od_in) + ' ' + e.name.toLowerCase() + ' has no inside diameter here: add a column ID, or the weight of the pipe.'; if (noId.indexOf(nq) === -1) noId.push(nq); }
                R.row = row;
            }
            // the depth cross-check: pasted top / bottom against the sum of the lengths
            if (d === null && _fin(R.top_ft)) d = R.top_ft;
            if (d === null) d = 0;
            if (_fin(R.len_ft)) {
                // columns written with two decimals: the rounding of one row is no difference, and does not add up over the rows
                var near = function (a, b) { return _fin(a) && Math.abs(a - b) > 1e-9 && Math.abs(a - b) <= (cents ? 0.0151 * unitFt : 0); };
                if (near(R.top_ft, d)) d = R.top_ft;
                if (_fin(R.top_ft) && Math.abs(R.top_ft - d) > 0.005) out.check.push({ row: R.n, field: 'top', pasted_ft: R.top_ft, calc_ft: d, diff_ft: R.top_ft - d });
                if (_fin(R.bot_ft) && !near(R.bot_ft, d + R.len_ft) && Math.abs(R.bot_ft - (d + R.len_ft)) > 0.005) out.check.push({ row: R.n, field: 'bottom', pasted_ft: R.bot_ft, calc_ft: d + R.len_ft, diff_ft: R.bot_ft - d - R.len_ft });
                d = near(R.bot_ft, d + R.len_ft) ? R.bot_ft : d + R.len_ft; out.total_ft += R.len_ft;
            }
            R.issues.forEach(function (x) { if (x.code !== 'NOTE') out.issues.push({ row: R.n, code: x.code, text: x.text }); });
            out.rows.push(R);
        });
        noId.slice(0, 4).forEach(function (t) { out.notes.push(_clip(t)); });
        blankOk.forEach(function (x) {
            var R = x.R, P = rowAt[R.blankOf];
            if (!build) { if (P && P.row && _fin(R.len_ft)) { R.row = Object.assign({}, P.row, { len_ft: R.len_ft }); delete R.row.count; } }      // refused, but its length counts when the main size of the paste is looked for
            else if (!P || R.kind !== P.kind) { R.issues.push({ code: 'UNKNOWN_ITEM', text: 'This row has no name.' }); out.issues.push({ row: R.n, code: 'UNKNOWN_ITEM', text: 'This row has no name.' }); }
        });
        _manyStrings(out, env);
        if (ttlUsed) out.notes.push('The lengths are read in ' + _unitName(ttl.unit.unit) + ', the unit in the lines above the headings.');
        if (joints) out.notes.push('The column ' + _q(cols.len.src) + ' is the length of one joint: it was multiplied by the number of joints of the row.');
        if (assumedLen) out.assumed.push({ what: 'length', unit: assumedLen });
        if (assumedSize) out.assumed.push({ what: 'size', unit: assumedSize });
        if (assumedWt) out.assumed.push({ what: 'weight', unit: assumedWt });
        var tell = function (key, t, sy) { if (out.notes.indexOf(_clip(t)) === -1) out.notes.push(_clip(t)); _doubt(out, key, t, sy); };
        if (mark.how === 'ambiguous' || mark.how === 'semicolon' || mark.how === 'mixed') _doubt(out, 'dc', out.notes.filter(function (t) { return /decimal (?:comma|point)/.test(t); })[0] || 'The numbers were read with a decimal ' + (mark.dc ? 'comma.' : 'point.'), 'the numbers have a decimal ' + (mark.dc ? 'comma' : 'point'));
        // the mark is known from other cells, and a length such as 3,100 can still be written with a thousands mark
        if (mark.how === 'detected' && mark.dc !== app) heads.forEach(function (h, j) {
            if (!/^(?:len|top|bot|cum)$/.test(h.key || '')) return;
            var v = body.map(function (r) { return String(r[j] == null ? '' : r[j]).replace(/\s*[a-z']+$/i, '').trim(); }), t3 = v.filter(function (x) { return mark.dc ? /^\d{1,3},\d{3}$/.test(x) : /^\d{1,3}\.\d{3}$/.test(x); })[0];
            if (t3 && !v.some(function (x) { return /^\d{4,}[.,]\d+$/.test(x) || /^\d{1,3}([.,])\d{3}[.,]\d+$/.test(x); })) _doubt(out, 'dc', 'The other numbers have a decimal ' + (mark.dc ? 'comma' : 'point') + ', so ' + t3 + ' was read as ' + t3.replace(/[.,]/, app ? ',' : '.') + ' and not as ' + t3.replace(/[.,]/, '') + '.', t3 + ' has a decimal ' + (mark.dc ? 'comma' : 'point'));
        });
        if (assumedLen) tell('len', 'No unit was given for the lengths: they are read in ' + _unitName(assumedLen) + '.', 'lengths are in ' + _unitName(assumedLen));
        if (assumedSize) tell('size', 'No unit was given for the sizes: they are read in ' + (assumedSize === 'mm' ? 'millimetres' : 'inches') + (sizeSure ? ', as the pipe rows show.' : '.'), 'sizes are in ' + (assumedSize === 'mm' ? 'millimetres' : 'inches'));
        heads.forEach(function (h) {
            if (h.mine && h.from0 === 'yours') return;
            var u9 = h.unit; if (!u9) return;
            if (/^(?:od|id|odmax)$/.test(h.key || '') && u9.cat === 'length') tell('sizeU', 'The sizes under ' + _q(h.src, 30) + ' are read in ' + _unitName(u9.unit) + ', the unit that stands there. Sizes are mostly in inches or millimetres.', 'sizes are in ' + _unitName(u9.unit));
            if (h.key === 'len' && u9.cat === 'lengthSmall') tell('lenU', 'The lengths under ' + _q(h.src, 30) + ' are read in ' + ({ 'in': 'inches', mm: 'millimetres', cm: 'centimetres' }[u9.unit] || u9.unit) + ', the unit that stands there.', 'lengths are in ' + ({ 'in': 'inches', mm: 'millimetres', cm: 'centimetres' }[u9.unit] || u9.unit));
            // the lines above the headings name another unit than the heading
            if (/^(?:len|top|bot|cum|range)$/.test(h.key || '') && u9.cat === 'length' && ttl && ttl.unit && ttl.unit.unit !== u9.unit) tell('ttlU', 'The lines above the headings say ' + _unitName(ttl.unit.unit) + ', and the heading ' + _q(h.src, 30) + ' says ' + _unitName(u9.unit) + ': ' + _unitName(u9.unit) + ' are used.', 'lengths are in ' + _unitName(u9.unit));
        });
        if (assumedWt) tell('wt', 'No unit was given for the weights: they are read in ' + assumedWt + '.', 'weights are in ' + assumedWt);
        out.reading = _fiReading(_readingOf(heads, body, function (h) { return !!h.key && h.key !== 'skip'; }), body, FI);
        var gs = heads.filter(function (h) { return h.guess && h.key && h.key !== 'no'; });
        // "No" over 225 and 1: how many joints there are, or a number of the line?
        heads.forEach(function (h, j) {
            if (h.key !== 'no' || h.mine) return;
            var bn = _bareNos(body.map(function (r, q) { return keep !== null && String(r[sj] || '').trim() !== keep ? '' : SUM_ROW.test(String(r[used.indexOf('name')] || '')) ? '' : r[j]; }),
                body.map(function (r) { var R = out.rows.filter(function (x) { return x.cells0 === r; })[0], e = R && R.kind ? L.entry(R.kind) : null; return !!e && !!e.pipe && _fin(R.len_ft) && R.len_ft > 2 && R.len_ft <= 55; }));
            if (bn) _doubt(out, 'no' + (j + 1), 'The column ' + _q(h.src || String(j + 1), 30) + ' holds ' + bn.filter(Boolean).map(function (x) { return _q(x, 12); }).join(' and ') + '. It is taken for a number of the line and is not used. If it says how many joints or pieces there are, choose Joints for it above, and check if the length is that of one joint.', 'the column ' + _q(h.src || String(j + 1), 30) + ' only numbers the lines');
        });
        if (gs.length) _doubt(out, 'cols', hasHeader ? 'The heading ' + gs.map(function (h) { return _q(h.src || 'without words'); }).join(', ') + ' is not known: what the column holds was taken from its cells.' : 'There is no line of headings: what each column holds was taken from its cells.', hasHeader ? 'the columns are as shown' : 'the columns are as shown');
        // several columns of numbers and no heading: too much would be guessed
        var bare = hasHeader ? [] : heads.filter(function (h, j) { return !h.key && !h.mine && out.reading[j].numeric; });
        if (bare.length > 2) out.issues.push({ row: 0, code: 'AMBIGUOUS', text: 'The table has no line of headings, and ' + bare.length + ' columns of numbers do not say what they hold. Add a heading row such as Item, OD, Length (' + (_metric(env) ? 'm' : 'ft') + '), Top, Bottom.' });
        twins.forEach(function (t) { tell('twin' + t.j, t.text, t.say); });
        heads.forEach(function (h, j) {
            if (h.key && h.key !== 'skip') return;
            var c0 = out.reading[j].first, num = c0 !== '' && !/^[-\u2013\u2014]+$/.test(c0), nm1 = h.src ? _q(h.src) : (j + 1) + ' (no heading)', t = 'The column ' + nm1 + ' was left out' + (h.key || !num ? '.' : ': its heading is not known here. It holds, for example, ' + _q(c0, 30) + '. Say above what it holds, or confirm that it is not needed.');
            if (h.mine || (!h.src && !num)) return;
            if (!h.said) out.notes.push(_clip(t)); else t = out.notes.filter(function (x) { return x.indexOf('The column ' + _q(h.src) + ' was left out') === 0; })[0] || t;
            if (!h.key && num || h.said && !h.soft && num) _doubt(out, 'col' + (j + 1), t, 'the column ' + (h.src ? _q(h.src, 30) : j + 1) + ' is not needed');
        });
        if (maxOd) _doubt(out, 'maxod', 'There is an OD and a largest OD: a tool keeps the largest OD, the one that has to pass. ' + _q(maxOd[0], 30) + ' gets ' + _view(env).sizeName(maxOd[1]) + ', not ' + _view(env).sizeName(maxOd[2]) + '. For the other one choose Not used for the column of the largest OD.', 'tools get their largest OD');
        if (Object.keys(profs).length) _doubt(out, 'profile', Object.keys(profs).map(function (k) { return k + ' nipple is taken as ' + _an(profs[k]); }).join('; ') + '. The name and the letters are kept.', Object.keys(profs).join(', ') + ' are the nipples shown');
        if (noGo.length) _doubt(out, 'nogo', 'No-go bore not entered: the smallest bore can be less than ' + _view(env).dia(noGo[0][1]) + ' at ' + _q(noGo[0][0], 30) + (noGo.length > 1 ? ', and ' + _plural(noGo.length - 1, 'more nipple is', 'more nipples are') + ' without it' : '') + '. Give it in the column ID.', 'the no-go bore is not known');
        if (noSh.length) _doubt(out, 'noshoulder', 'The no-go bore ' + _view(env).dia(noSh[0][1]) + ' of ' + _q(noSh[0][0], 30) + ' is not smaller than its seal bore ' + _view(env).dia(noSh[0][2]) + (noSh.length > 1 ? ', and so for ' + _plural(noSh.length - 1, 'more nipple', 'more nipples') : '') + '. Is it the seal bore again?', 'the bores of the no-go nipple are right');
        if (pipeSb.length) _doubt(out, 'pipeSb', 'The seal bore of ' + _q(pipeSb[0], 30) + ' is not used: a run of pipe has none.', 'pipe has no seal bore');
        if (oddOd) _doubt(out, 'oddod', 'No pipe in the list has the size in the name ' + _q(oddOd[0], 40) + ': it was read as ' + _view(env).sizeName(oddOd[1]) + '.', _view(env).sizeName(oddOd[1]) + ' is the size of the pipe');
        if (notRun && !heads.some(function (h) { return h.key === 'nom' || h.key === 'how'; })) _doubt(out, 'notrun', 'A line says ' + _q(notRun[1], 30) + ' (' + _q(notRun[0], 40) + ') and is counted like the others. Leave it out below if it is not in the well.', 'every line is in the well');
        if (left.length) _doubt(out, 'names', 'The number ' + _q(left[0][1]) + ' in ' + _q(left[0][0]) + ' is kept in the name only' + (left.length > 1 ? ', and so are the numbers in ' + _plural(left.length - 1, 'more name', 'more names') : '') + '.', left.length > 1 ? 'those numbers belong to the names' : 'the number ' + left[0][1].slice(0, 12) + ' belongs to the name');
        if (names.length > 1 && !(typeof env.string === 'string' && keep.toLowerCase() === env.string.trim().toLowerCase() && heads.some(function (h) { return h.key === 'nom' || h.key === 'how'; }))) _doubt(out, 'string', out.notes.filter(function (t) { return /^The table holds/.test(t); })[0], 'the rows of ' + _q(keep, 30) + ' are wanted');
        if (build && blankOk.length) _blankAsk(out, env, blankOk, env.title ? String(env.title).split(/\r?\n/).length : 0);
        _tableSane(out, env, total); out.rows.forEach(function (R) { delete R.lenAt; delete R.lenOf; delete R.pipeAs; });
        // Feet | Inches: one line in the reading table
        Object.keys(FI.inch).forEach(function (j) { out.reading.forEach(function (h) { if (h.n === FI.inch[j] + 1) h.src = h.src + ' + ' + heads[j].src; }); });
        out.reading = out.reading.filter(function (h) { return FI.inch[h.n - 1] === undefined; });
        if (!out.rows.length && !out.many) out.issues.push({ row: 0, code: 'EMPTY', text: 'Only a heading row was found: paste the rows of the tally below it.' });
        out.ok = out.issues.length === 0;
        return out;
    }
    // a casing programme: no lengths, and a shoe, a hole, a cement top or the size of a casing in the headings; or sizes and setting depths of strings that are named
    // as casing, or not at all. A "Casing size" beside a top and a bottom is one too, unless another column names the items
    function _programme(heads, body) {
        var ks = heads.map(function (h) { return h.key; }), has = function (k) { return ks.indexOf(k) !== -1; }, noLen = !has('len') && !has('cum') && !has('range') && !(has('top') && has('bot')), word = function (re) { return heads.some(function (h) { return re.test(h.words || ''); }); };
        var nj = ks.indexOf('name'), named = nj !== -1 && !heads[nj].guess, size = word(/^(?:casing|csg) (?:size|od|sizes)$/), cas = nj === -1 || body.every(function (r) { return /^(?:(?:(?:conductor|surface|intermediate|production|drilling|tie-?back|prod\.?|int\.?|surf\.?)\s*)?(?:casing|csg|liner|conductor|string)?\s*(?:string|pipe)?|[\d\s\/."-]+(?:in)?)$/i.test(String(r[nj] == null ? '' : r[nj]).trim()); });
        if (noLen) return word(/^(?:shoe|shoe depth|shoe md|casing shoe|setting depth|set at|toc|cement top|top of cement|hole|hole size|bit size)$/) && (!word(/^setting depth$/) || cas || word(/^(?:shoe|shoe depth|shoe md|casing shoe|set at|toc|cement top|top of cement|hole|hole size|bit size)$/)) || size || (cas && has('od') && word(/^(?:set depth|depth set|casing depth|landed at)$/));
        return size && !named;
    }
    var JT_WORDS = /\(?\s*\b\d{1,4}\s*(?:jts?|jnts?|joints?)\b\.?\s*\)?/ig;      // "(245 jts)" in a name
    // the item that the words of a name say, for certain → its catalogue entry | null
    function _nameEntry(t, env) {
        var L = _L(), al = env.aliases && t ? env.aliases[t.toLowerCase()] : null, h, w; if (!t) return null; if (al && L.entry(al)) return L.entry(al);
        t = _perLen(_norm(t)).replace(JT_WORDS, ' ').replace(/(^|\s)[\d.,]+\s*(?:#|lb\/ft|ppf|kg\/m)(?=\s|$)/ig, '$1');
        w = _splitSize(_norm(_nameNums(t, false)).split(' ')).rest.filter(function (x) { return !/\d/.test(x) && !/^(?:x|#|jts?|joints?|\(|\))$/i.test(x); }).join(' '); h = _best(_find(w));
        return h.length !== 1 || h[0].how === 'fuzzy' ? null : L.entry(h[0].key);
    }
    // Joints under a blank name (docs/V62-PLAN.md 7.3): a line without a name is one more joint of the pipe above when it says nothing else. Always asked. In the order of the paste, before the rows are
    // turned: a list whose names stand on the lowest line of each group starts without a name and is refused. false = every line without a name is refused again
    var BLANK_ON = true;
    // body is changed: the line takes the name and the sizes of the pipe. gap(q) = an empty line stands above row q → {of: {<row>: <row of the pipe>}, as: {<row>: the name of that pipe as it stands}}; its
    // length is checked when it is known
    function _blankNames(body, heads, gap, env) {
        var res = { of: {}, as: {} }, up = -1, ks = heads.map(function (h) { return h.key || ''; });
        function cell(r, j) { return String(r[j] == null ? '' : r[j]).trim(); }
        var said = body.map(function (r) { return ks.map(function (k, j) { return k === 'name' ? cell(r, j) : ''; }).filter(Boolean).join(' '); }), seen = Object.create(null);
        if (!BLANK_ON || ks.indexOf('name') === -1 || said.indexOf('') === -1) return res;
        function none(t) { return /^(?:[-\u2013\u2014]*|n\.?\s?\/?\s?a\.?)$/i.test(t); }
        function same(a, b) { var c = function (t) { t = _fiNorm(t).toLowerCase().replace(/\s*(?:"|in|mm|#|lbs?\/ft|ppf|kg\/m)$/, ''); return /^\d+[.,]\d+$/.test(t) ? String(parseFloat(t.replace(',', '.'))) : t; }; return c(a) === c(b); }
        body.forEach(function (r, q) {
            var name = said[q], put = [], ok = true, e;
            if (gap(q)) up = -1;
            if (name !== '') {      // a pipe with a number of its own (serial, part, maker) is one item, and says nothing of the lines below it. A ditto mark is the pipe above once more
                e = SUM_ROW.test(name) ? null : (DITTO.test(name) ? (up < 0 ? null : { key: 'tubing' }) : (name in seen ? seen[name] : (seen[name] = _nameEntry(name, env)))); up = e && (FULL_JT.test(e.key) || e.key === 'dc') && !ks.some(function (k, j) { return /^(?:serial|partNo|maker)$/.test(k) && !none(cell(r, j)); }) ? q : -1; return;
            }
            if (up < 0) return;
            if (r.every(function (x) { return none(String(x == null ? '' : x).trim()); })) { up = -1; return; }      // ",,,," is an empty line
            heads.forEach(function (h, j) {
                var k = ks[j], p = cell(body[up], j), v = DITTO.test(cell(r, j)) && !DIT_NOT.test(ks[j]) && ks[j] !== 'len' ? p : cell(r, j);
                if (!ok || /^(?:len|top|bot|cum|range|no)$/.test(k) || h.low) return;
                if (k === 'name') put.push([j, p.replace(/[\s,-]+(?:jt|jnt|joint)\.?\s*(?:no\.?\s*)?#?\d{1,4}\s*$/i, '').replace(JT_WORDS, ' ').replace(/\s+/g, ' ').trim() || p]);
                else if (k === 'count') { ok = none(v) || /^0*1(?:[.,]0+)?(?:\s*(?:jts?|jnts?|joints?|ea|pcs?))?\.?$/i.test(v); put.push([j, '1']); }
                else if (/^(?:od|odmax|id|wt|grade|conn|unit|string)$/.test(k)) { ok = none(v) || same(v, p); put.push([j, p]); }      // the same size in other words (3.50, l80) is that of the pipe
                else if (k && k !== 'skip') ok = none(v);      // a serial or part number, a remark, a maker, a seal bore: an item of its own
                else if (!(h.mine && k === 'skip') && !/\b(?:date|time)\b/.test(h.words)) ok = none(v) || same(v, p) || /^[-+\u2212]?[\d.,\s]+(?:[a-z\u00b0%\/-]{1,6})?$/i.test(v);      // in a column that is not used a number says nothing; words have to be those of the pipe
            });
            if (!ok) { up = -1; return; }
            put.forEach(function (x) { r[x[0]] = x[1]; }); res.of[q] = up; res.as[q] = said[up];
        });
        return res;
    }
    // The lengths of those lines, in ft, once they are known: a joint is JT_MIN_FT to 55 ft long, and no line adds up those above it (the pipe and the joints below it; on the last line of the table, where a total
    // stands, all of them: a tubing hanger and one joint above another joint are no total). One that is not leaves the lines below it without a pipe, too. Where the named line has the length of the lines below it
    // together, it is their total and they are no more joints: refused. sums = the table has a line that says total
    function _blankLens(read, fromLow, sums) {
        var can = function (x, up) { var t = function (k) { return x.l * k >= JT_MIN_FT && x.l * k <= 55; }; return x.l < JT_MIN_FT && up < JT_MIN_FT && t(1 / 0.3048) ? 'm' : x.l > 55 && up > 55 && t(0.3048) ? 'ft' : ''; };
        var len = function (R, i) { return R.len_ft !== null ? R.len_ft : (_fin(R.top_ft) && _fin(R.bot_ft) ? R.bot_ft - R.top_ft : (_fin(R.cum_ft) ? R.cum_ft - (((fromLow ? read[i + 1] : read[i - 1]) || {}).cum_ft || 0) : NaN)); }, L = read.map(function (R, i) { return { R: R, l: len(R, i) }; }).sort(function (a, b) { return a.R.n - b.R.n; }), sum = 0, dead = {}, ok = [], grp = [], g = { up: null, l: [], s: 0 };
        L.forEach(function (x, i) {
            var R = x.R;
            if (R.blankOf === undefined) g = { up: x, l: [], s: x.l }; else { var tot = (g.l.length > 0 && Math.abs(g.s - x.l) <= 0.02) || (!sums && i > 1 && i === L.length - 1 && Math.abs(sum - x.l) <= 0.02); if (g.l.push(x) === 1) grp.push(g); g.s += x.l; if (dead[R.blankOf] || !(x.l >= JT_MIN_FT && x.l <= 55) || tot) { R.noJoint = dead[R.blankOf] ? '' : (tot ? 'sum' : 'len'); R.unitCan = !tot && g.up ? can(x, g.up.l) : ''; dead[R.blankOf] = true; R.name = ''; } else ok.push(x); }
            if (_fin(x.l)) sum += x.l;
        });
        grp.forEach(function (q) {
            var n = q.l.length; if (n < 2 || !q.up || !(Math.abs(q.s - 2 * q.up.l) <= 0.5 + 0.02 * Math.sqrt(n))) return;      // the total may be rounded to whole feet
            q.l.forEach(function (x) { x.R.noJoint = 'head'; x.R.name = ''; }); ok = ok.filter(function (x) { return q.l.indexOf(x) === -1; });
        });
        return ok;
    }
    function _blankAsk(out, env, B, off) {      // "18 lines without an item (lines 3 to 20, 30.8 to 31.4 ft) are read as joints of "Tubing"."
        var F = _view(env), n = B.map(function (x) { return x.R.n + off; }), run = [], who = [], v = B.map(function (x) { return x.l; }), num = function (x) { return F.fmt(F.dv(x, 'length'), 0, 1); }, lo = num(Math.min.apply(null, v)), hi = num(Math.max.apply(null, v));
        n.forEach(function (k) { var a = run[run.length - 1]; if (a && k === a[1] + 1) a[1] = k; else run.push([k, k]); }); B.forEach(function (x) { if (who.indexOf(x.R.name) === -1) who.push(x.R.name); });
        var at = run.slice(0, 4).map(function (a) { return a[0] === a[1] ? String(a[0]) : a[0] + (run.length === 1 && a[1] === a[0] + 1 ? ' and ' : ' to ') + a[1]; }); at = run.length > 4 ? at.join(', ') + ' and more' : (at.length > 1 ? at.slice(0, -1).join(', ') + ' and ' + at[at.length - 1] : at[0]);
        _doubt(out, 'blankName', _plural(n.length, 'line', 'lines') + ' without an item (' + (n.length === 1 ? 'line ' : 'lines ') + at + ', ' + lo + (lo === hi ? '' : ' to ' + hi) + ' ' + F.lab('length', 'ft') + ') ' + (n.length === 1 ? 'is read as a joint of ' : 'are read as joints of ') + who.slice(0, 3).map(function (t) { return _q(t, 40); }).join(', ') + (who.length > 3 ? ' and others' : '') + '.', 'lines without an item are joints of the pipe above');
    }
    var DITTO = /^(?:"|''|[\u201c\u201d\u2033\u3003]|ditto|do\.?|-\s?do\s?-)$/i, DIT_SURE = /^(?:name|od|odmax|id|wt|grade|conn|maker|partNo|equip)$/, DIT_NOT = /^(?:top|bot|range|cum|serial)$/;
    // where an empty line stood in the paste: {<line>: true} for the line behind it (the readers do not see empty lines)
    function _gaps(text, given, lines) {
        var g = given || {}, k = 0, open = false, out = {}; if (!given) String(text == null ? '' : text).split(/\r?\n/).forEach(function (l) { if (l.replace(ZW, '').trim() === '') open = k > 0; else { if (open) g[k] = true; open = false; k++; } });
        lines.forEach(function (l, i) { var had = Array.isArray(lines.at), b = had ? lines.at[i] : i, a = i ? (had ? lines.at[i - 1] : i - 1) : b; for (var j = a + 1; j <= b; j++) if (g[j]) out[i] = true; });
        return out;
    }
    // a ditto mark takes the text of the cell above (body is changed), so chains go up to the first real cell. Certain: name, sizes, weight, grade, connection, maker,
    // part number and model under a row of the same family (pipe under pipe, tool under tool). Asked: another family, a length, a count, a note. Refused, with the row
    // named: a mark with nothing, an empty line or a total above it, and one under a depth, a running total or a serial number → {<row>: [texts]}
    function _dittos(body, heads, at, gap, env, out) {
        var bad = {}, n = 0, asked = [], nj = heads.map(function (h) { return h.key; }).indexOf('name'), sj = heads.map(function (h) { return h.key; }).indexOf('string');
        function cell(r, j) { return String(r[j] == null ? '' : r[j]).trim(); }
        var fam = Object.create(null), same = function (a, b) { return nj !== -1 && cell(a, nj) !== '' && cell(a, nj).toLowerCase() === cell(b, nj).toLowerCase(); };
        function family(r) { var t = nj === -1 ? '' : cell(r, nj); if (!(t in fam)) fam[t] = family0(t); return fam[t]; }
        function family0(t) { var e = _nameEntry(t, env); return e && (e.pipe || PUPS.test(e.key) ? 'pipe' : 'tool'); }
        body.forEach(function (r, q) {
            var up = q ? body[q - 1] : null, broken = !up ? 'nothing stands above it' : gap[at[q]] ? 'an empty line stands above it' : nj !== -1 && SUM_ROW.test(cell(up, nj)) ? 'a total stands above it' : sj !== -1 && !DITTO.test(cell(r, sj)) && cell(r, sj) !== cell(up, sj) ? 'the line above belongs to another string' : '';
            var marks = []; heads.forEach(function (h, j) { if (DITTO.test(cell(r, j)) && h.key && h.key !== 'no' && h.key !== 'skip') marks.push(j); });
            marks.sort(function (a, b) { return (b === nj) - (a === nj); });      // the name first: it says what the row is
            marks.forEach(function (j) {
                var h = heads[j], w = _q(h.src || h.key, 30), v = up ? cell(up, j) : '', no = function (t) { (bad[q] = bad[q] || []).push(t); r[j] = ''; };
                if (DIT_NOT.test(h.key)) return no('A ditto mark stands under ' + w + ': ' + (h.key === 'serial' ? 'a serial number belongs to one item' : 'two lines cannot have the same depth') + '. Write the value.');
                if (broken || v === '' || DITTO.test(v)) return no('A ditto mark stands under ' + w + ', and ' + (broken || 'the cell above it is empty') + '. Write the value.');
                r[j] = v; n++;
                if (h.key === 'string' || h.key === 'unit') return;
                var sure = DIT_SURE.test(h.key), kin = h.key === 'name' || same(r, up) || !sure, a = kin ? 1 : family(r), b = kin ? 1 : family(up); if (!sure || !a || a !== b) asked.push([nj === -1 ? 'A row' : _q(cell(r, nj), 30), h, v, a !== b]);
            });
        });
        if (n) out.notes.push(n === 1 ? 'One ditto mark was read as the cell above it.' : n + ' ditto marks were read as the cells above them.');
        if (asked.length) _doubt(out, 'ditto', asked.slice(0, 4).map(function (x) { return x[0] + ' takes ' + _q(x[2], 24) + ' under ' + _q(x[1].src || x[1].key, 24) + ' from the line above' + (x[3] ? ', which is another kind of item' : ''); }).join('; ') + (asked.length > 4 ? '; and ' + (asked.length - 4) + ' more' : '') + '. Is that right for a ditto mark?', 'the ditto marks mean the cell above');
        return bad;
    }
    var NO_SERIAL = /^(?:n\.?\s?[\/.]?\s?a\.?|various|see\s+(?:the\s+)?(?:attached\s+)?list)$/i;      // words in a serial column that are no serial number (docs/V61-PLAN.md 1.2)
    var PUPS = /^(?:pup|perfpup)$/;
    // the OD of a pipe row: the size in its name and its weight count before a column that says another one. A column "Max OD" gives the coupling (type3-2)
    function _pipeOd(R, named, col, env, bad, out) {
        var F = _view(env), max = !!col && MAX_OD.test(col.words), lst = named !== null ? _near(_listed().od, named) : null;
        if (R.od_in === null) return;
        if (lst !== null && Math.abs(lst - R.od_in) > 0.002 && !(_fin(R.odMm) && _nearMm(R.odMm) === lst)) {
            if (max || (_fin(R.wt_ppf) && _listedWt(lst, R.wt_ppf) !== null && _listedWt(R.od_in, R.wt_ppf) === null)) {
                var t = 'The column ' + _q(col ? col.src : 'OD') + ' gives ' + F.sizeName(R.od_in) + ' for ' + _q(R.name) + ': the pipe is taken as ' + F.sizeName(lst) + ', the size in its name' + (max ? '; the largest OD is that of its coupling.' : '.');
                if (out.notes.indexOf(_clip(t)) === -1) out.notes.push(_clip(t));
                if (!max) _doubt(out, 'od' + R.name, t, 'pipe is the size in its name');
                R.od_in = lst; delete R.odMm;
            } else bad('AMBIGUOUS', 'The name says ' + F.sizeName(lst) + ' and the column ' + _q(col ? col.src : 'OD') + ' says ' + F.sizeName(R.od_in) + '. Correct one of them.');
        } else if (max && lst === null && !(_fin(R.id_in) && _fin(R.wt_ppf) && _listedWt(R.od_in, R.wt_ppf) !== null)) bad('AMBIGUOUS', 'The largest OD of a pipe is that of its coupling. Write the pipe size in the name, for example Tubing 3-1/2", or head a column Pipe OD.');
    }
    // no full joint is that short, ft: the shortest range of casing and tubing joints begins near 16 ft (docs/V62-PLAN.md section 7; general knowledge, the owner has to confirm it)
    var JT_MIN_FT = 15.9, FULL_JT = /^(?:tubing|casing|liner|slotliner|dp|hwdp)$/;
    // Lengths in metres under a heading that says feet: joints of 9.48 ft. joints = the lengths read as feet; under = 'under "Length (ft)"' or ''; by = who says feet: 'heading',
    // 'numbers' (behind each of them) or '' (another place: the lines above, a row or a column of units); how = what to do for metres, one that works there; mixed = other lengths beside them are in feet and inches,
    // so one joint is enough for the question. Never converted here: it is asked (docs/V62-PLAN.md 7.1)
    var HOW_M = { column: 'choose Metres for that column above', columns: 'choose Metres for those columns above', cells: 'write m behind the numbers', unit: 'write m in the unit column', list: 'write m in the heading, or behind the numbers' };
    function _metreFt(out, env, joints, under, by, how, mixed) {
        var s = joints.slice().sort(function (p, q) { return p - q; }), k = s.length, F = _view(env), med = k % 2 ? s[(k - 1) / 2] : (s[k / 2 - 1] + s[k / 2]) / 2, met = _metric(env), one = k === 1;
        if (k < (mixed ? 1 : 2) || !(med < JT_MIN_FT)) return;
        _doubt(out, 'metreFt', (one ? 'One joint is ' : 'The joints are about ') + F.fmt(med, 0, 2) + ' ft ' + (met ? '(' + F.fmt(med * 0.3048, 0, 2) + ' m) ' : '') + 'long' + (under ? ' ' + under : '') + (by ? '' : ', read in feet') + ', and no full joint is that short. ' + (one ? 'Is its length in metres? As metres it is ' : 'Are the lengths in metres? As metres a joint is ') + (met ? F.fmt(med, 0, 2) + ' m. ' : F.fmt(med / 0.3048, 0, 1) + ' ft. ') +
            (one ? 'If it is, ' + HOW_M[how].replace('the numbers', 'the number') : 'If they are, ' + HOW_M[how]) + '.', by === 'heading' ? 'the lengths are in feet, as the heading says' : (one ? 'the joint is ' : 'the joints are about ') + F.fmt(med, 0, 2) + ' ft long');
    }
    // the checks that a table carries in itself (rule R-CLOSED): a weight that no pipe of that size has, joints that are no joints, a total that the rows do not add up to
    function _tableSane(out, env, total) {
        var L = _L(), F = _view(env), odd = {}, jts = [], at = [];
        out.rows.forEach(function (R) {
            var r = R.row, e = R.kind ? L.entry(R.kind) : null, max, list, j;
            // the single joints of the table: a line of one joint, or up to three joints of a line with a joint count. Only lengths that something says are in feet: one in feet and inches is no metre, a unit
            // that was picked for the column is an answer, and one that is assumed is a question of its own
            if (r && FULL_JT.test(R.kind) && _fin(r.len_ft)) {
                var nj = _fin(R.count) && R.count > 0 ? R.count : 1, of = (R.lenOf || []).filter(Boolean);
                if (r.len_ft / nj <= 55 && of.length && of.every(function (x) { return x.unit === 'ft' && !x.fi && !x.hand && x.from !== 'assumed' && !(x.from === 'beside' && _metric(env)); })) { at = at.concat(of); for (j = 0; j < Math.min(nj, 3); j++) jts.push(r.len_ft / nj); }
            }
            if (!r || !e || !(e.pipe || PUPS.test(R.kind))) return;
            if (_fin(r.od_in) && _fin(r.wt_ppf)) {
                list = _listed().wt.filter(function (q) { return Math.abs(q[0] - r.od_in) <= 0.01; }).map(function (q) { return q[1]; }); max = 2.673 * r.od_in * r.od_in;      // a solid bar
                if (r.wt_ppf > max || (list.length && R.kind !== 'dc' && R.kind !== 'hwdp' && (r.wt_ppf > 1.6 * Math.max.apply(null, list) || r.wt_ppf < 0.6 * Math.min.apply(null, list))) || (_fin(r.id_in) && Math.abs(r.wt_ppf / (2.673 * (r.od_in * r.od_in - r.id_in * r.id_in)) - 1) > 0.35)) odd.wt = odd.wt || [R, _wtText(F, r.wt_ppf) + ' for ' + F.sizeName(r.od_in) + ' pipe'];
            }
            j = _fin(R.count) && R.count > 0 && _fin(r.len_ft) ? r.len_ft / R.count : null;
            if (j !== null && !R.countEst && e.pipe && (j < 5 || j > 55) && !(R.count === 1 && j < 5)) odd.jt = odd.jt || [R, _plural(R.count, 'joint', 'joints') + ' in ' + F.len(r.len_ft)];
        });
        if (odd.wt) _doubt(out, 'saneWt', 'The weight does not fit the size: ' + odd.wt[1] + ' (' + _q(odd.wt[0].name) + '). Check the unit of the weights and of the sizes.', 'the weights are right');
        if (odd.jt) _doubt(out, 'saneJt', 'A joint is ' + F.len(5) + ' to ' + F.len(55) + ' long, and this gives another length: ' + odd.jt[1] + ' (' + _q(odd.jt[0].name) + '). Check the joints and the unit of the lengths.', 'the joints are right');
        // the headings over those lengths, who says feet, and what helps: Metres chosen for the column does not count for a cell with a unit of its own, for one beside feet and inches, or against a unit column
        var names = at.map(function (x) { return x.src; }).filter(function (t, i, a) { return t && a.indexOf(t) === i; }), from = function (k) { return at.some(function (x) { return x.from === k; }); }, mixed = at.some(function (x) { return x.beside; });
        _metreFt(out, env, jts, names.length ? 'under ' + names.map(function (t) { return _q(t, 30); }).join(' and ') : '', at.length && at.every(function (x) { return x.from === 'heading' && x.src; }) ? 'heading' : '',
            from('unit column') ? 'unit' : mixed || from('cells') || at.some(function (x) { return x.two; }) ? 'cells' : (names.length > 1 ? 'columns' : 'column'), mixed);
        if (_fin(total) && out.rows.length && Math.abs(total - out.total_ft) > 0.02 * Math.max(1, Math.sqrt(out.rows.length))) _doubt(out, 'saneSum', 'The line with the total says ' + F.len(total) + ' and the rows add up to ' + F.len(out.total_ft) + '.', 'the rows are right, not the total');
    }
    // rows with a length and no depths are joined end to end. Casing with tubing or drill pipe, or a casing that would run inside the one before it, are strings of their
    // own: refused, or asked when a crossover, a hanger or a liner between them can make them one string → true = refused
    function _twoByLength(out, a, L, F) {
        var P = [], i, x, y, join = false;
        out.rows.forEach(function (R) { var e = R.kind ? L.entry(R.kind) : null; if (e) P.push({ R: R, k: R.kind, sym: String(e.sym || ''), pipe: !!e.pipe && !/^(?:dc|hwdp)$/.test(R.kind), dep: a.some(function (q) { return q.R === R; }) }); });
        var cls = function (q) { return q.k === 'casing' ? 'casing' : (q.k === 'liner' || q.k === 'slotliner' ? 'liner' : 'tubing'); }, odOf = function (q) { return q.R.row && _fin(q.R.row.od_in) ? q.R.row.od_in : (_fin(q.R.od_in) ? q.R.od_in : null); };
        for (i = 0; i < P.length; i++) {
            y = P[i]; if (!y.pipe) { if (/xover|hanger|hang|pbr|ltp/.test(y.k + ' ' + y.sym)) join = true; continue; }
            if (x && !(x.dep && y.dep)) {
                var cx = cls(x), cy = cls(y), ox = odOf(x), oy = odOf(y), two = false, idx = x.R.row && _fin(x.R.row.id_in) ? x.R.row.id_in : (ox !== null ? 0.9 * ox : null), idy = y.R.row && _fin(y.R.row.id_in) ? y.R.row.id_in : (oy !== null ? 0.9 * oy : null);
                if (cx !== cy) two = cx === 'tubing' || cy === 'tubing' || ox === null || oy === null || Math.abs(ox - oy) > 0.01;
                if (!two && cx !== 'tubing' && ox !== null && oy !== null) two = (oy < ox ? 1.08 * oy < idx : 1.08 * ox < idy);      // it runs inside the other one, coupling and all
                if (two) {
                    var t2 = _q(x.R.name, 40) + ' and ' + _q(y.R.name, 40);
                    if (!join && (cx === 'casing' || cy === 'casing' || cx === cy)) {
                        out.many = 2; out.rows = [];
                        out.issues.unshift({ row: 0, code: 'AMBIGUOUS', text: _clip('This table holds 2 strings or more, and a tally is one string: ' + t2 + ' would be joined end to end. Paste the rows of one string at a time, or write one line per string in Describe it. If they are one string, add the line of the crossover between them, or columns Top and Bottom.') });
                        return true;
                    }
                    _doubt(out, 'join', t2 + ' become one string, end to end. For strings of their own paste the rows of each one alone.', 'all lines are one string');
                }
            }
            x = y; join = false;
        }
        return false;
    }
    // a casing table, or a table of the whole well: pipe of another size that starts well above the end of the pipe over it is another string, and a tally is one (type3-5)
    function _manyStrings(out, env) {
        var L = _L(), a = [], n = 1, end = null, met = _metric(env), F = _view(env), dep = function (ft) { return (_F().dc() ? String(Number((ft * (met ? 0.3048 : 1)).toFixed(2))).replace('.', ',') : String(Number((ft * (met ? 0.3048 : 1)).toFixed(2)))) + (met ? ' m' : ' ft'); };
        out.rows.forEach(function (R) { var e = R.kind ? L.entry(R.kind) : null, t = _fin(R.top_ft) ? R.top_ft : (_fin(R.bot_ft) && _fin(R.len_ft) ? R.bot_ft - R.len_ft : null), b = _fin(R.bot_ft) ? R.bot_ft : (t !== null && _fin(R.len_ft) ? t + R.len_ft : null); if (e && e.pipe && _fin(R.od_in) && t !== null && b > t) a.push({ t: t, b: b, R: R, e: e }); });
        if (_twoByLength(out, a, L, F)) return;
        a.sort(function (p, q) { return p.t - q.t || p.b - q.b; });
        a.forEach(function (x) { if (end && x.t < end.b - 20 && Math.abs(x.R.od_in - end.R.od_in) > 0.01) { n++; x.own = true; } if (!end || x.b > end.b) end = x; });
        if (n < 2) return;
        a.sort(function (p, q) { return q.R.od_in - p.R.od_in; });
        var say = a.length === n ? a.map(function (x) { return [F.sizeName(x.R.od_in), _fin(x.R.wt_ppf) ? _wShort(x.R.wt_ppf, met) : '', x.R.grade, x.e.key === 'liner' ? 'liner' : (x.e.key === 'casing' ? 'casing' : 'tubing'), x.t > EPS ? 'from ' + dep(x.t) : '', 'to ' + dep(x.b)].filter(Boolean).join(' '); }).join('; ') : '', t = 'This table holds ' + n + (a.every(function (x) { return x.e.key === 'casing' || x.e.key === 'liner'; }) ? ' casing strings' : ' strings') + ', and a tally is one string.';
        out.many = n; out.rows = [];
        out.issues.unshift({ row: 0, code: 'AMBIGUOUS', text: _clip(t + (say && say.length < 200 ? ' Type them in the command box: ' + say + '.' : ' Paste the rows of one string at a time, or write one line per string in Describe it.')) });
    }
    // a column headed "Depth" says neither top nor bottom: the lengths beside it do. A depth that goes on by the length of its own row is a top (type2-5)
    function _depthSide(heads, body, mark, out) {
        var ks = heads.map(function (h) { return h.key; }), di = ks.indexOf('bot'), li = ks.indexOf('len'), h = heads[di], ci = ks.indexOf('count');
        if (di === -1 || !h.any || li === -1 || ks.indexOf('top') !== -1) return;
        var u = function (x) { var q = _asLen(x.unit); return q && q.cat === 'length' ? q.toCanon(1) : null; }, kd = u(h), kl = u(heads[li]), k = kd && kl ? kl / kd : 1, a = [];
        body.forEach(function (r) { var d = _cellNum(String(r[di] == null ? '' : r[di]).replace(/\s*[a-z']+$/i, ''), mark.dc), l = _cellNum(String(r[li] == null ? '' : r[li]).replace(/\s*[a-z']+$/i, ''), mark.dc), n = heads[li].joint && ci !== -1 ? _cellNum(r[ci], mark.dc) : 1; if (_fin(d) && _fin(l)) a.push([d, l * k * (_fin(n) && n > 1 ? n : 1)]); });
        if (!a.length) return;
        if (a.length > 1 && a[a.length - 1][0] < a[0][0]) a.reverse();
        var t = 0, b = Math.abs(a[0][0] - a[0][1]) <= 0.02 * Math.max(1, a[0][1]) ? 0 : 0.01, i;
        for (i = 1; i < a.length; i++) { t += Math.abs(a[i][0] - a[i - 1][0] - a[i - 1][1]); b += Math.abs(a[i][0] - a[i - 1][0] - a[i][1]); }
        if (a.length === 1 ? a[0][0] < a[0][1] * 0.98 : t < b - 1e-9 && t < 0.5 * (b + 0.01)) { h.key = 'top'; out.notes.push('The column ' + _q(h.src) + ' gives the top of each item: the depths go on by the lengths.'); }
    }
    // the unit of the bare numbers in the OD and ID columns, one for both: {unit:'in'|'mm', sure} | {err}
    function _minOd() { return Math.min.apply(null, _listed().od.concat([4])); }
    function _nearMm(mm) { var b = null; _listed().od.forEach(function (o) { var d = Math.abs(o * 25.4 - mm); if (d <= 0.5 && (b === null || d < Math.abs(b * 25.4 - mm))) b = o; }); return b; }
    function _sizeUnitOf(body, heads, mark, env) {
        var L = _L(), F = _F(), ks = heads.map(function (h) { return h.key; }), nj = ks.indexOf('name'), oj = ks.indexOf('od'), ij = ks.indexOf('id'), un = { 'in': 0, mm: 0 }, dflt = _metric(env) ? 'mm' : 'in';
        var tS = env.title && !env.unitSet ? _titleSizes(env.title).dia : null, mx = ks.indexOf('odmax');
        if (tS) return { unit: tS, sure: true, from: 'title' };
        if (env.unitSet) return { unit: dflt, sure: true, from: 'yours' };
        if (oj === -1 && ij === -1 && mx === -1) return { unit: dflt, sure: false, from: 'assumed' };
        [oj, ij, mx].forEach(function (j) { var u = j === -1 ? null : heads[j].unit; if (u && u.cat === 'lengthSmall') un[u.metric ? 'mm' : 'in'] += 1000; });
        if (!un['in'] !== !un.mm) return { unit: un.mm ? 'mm' : 'in', sure: true, from: 'assumed' };
        un = { 'in': 0, mm: 0 };
        body.forEach(function (r) {
            var v = oj === -1 ? '' : String(r[oj] == null ? '' : r[oj]).trim(), n = _cellNum(v, mark.dc), nm = _nameNums(r[nj], mark.dc), hits, e, z;
            if (/\d\/\d|"|\din\b/i.test(v)) { un['in']++; return; }
            if (!_fin(n) || !nm) return;
            z = _splitSize(nm.split(' ')); hits = _best(_find(z.rest.filter(function (w) { return /^[a-z]/i.test(w) && !GRADE_WORD.test(w); }).join(' '))); e = hits.length === 1 ? L.entry(hits[0].key) : null;
            if (!(e && e.pipe) && !/^(?:tubing|casing|liner|tbg|csg|drill ?pipe)\b/i.test(nm)) return;
            if (z.size !== null && Math.abs(z.size - n) <= 0.01) un['in']++;
            else if (_near(_listed().od, n) !== null) un['in']++;
            else if (_nearMm(n) !== null) un.mm++;
        });
        if (un['in'] && un.mm) return { err: 'The OD column holds pipe sizes in inches and in millimetres, and no units: write the unit behind each number.' };
        if (un['in'] || un.mm) return { unit: un.mm ? 'mm' : 'in', sure: true, from: 'assumed' };
        return { unit: dflt, sure: false, from: 'assumed' };
    }
    // Which end of the string is the first line? The depths, the running total, a true vertical depth, the items that can only stand at one end and the place of
    // the long pipe are read together. One clear sign and none against it is enough; anything weaker is a question → {turn, text, sure:false, fromLow}
    function _bottomUp(rows, env, F, lowH) {
        var TX = ' The last line is the top of the string.', n = rows.length - 1, sayT = _norm(String(env.title || '').replace(/\r?\n/g, ' ; '));
        if (env.order === 'asis' || rows.length < 2) return { fromLow: rows.length > 1 && _cumLow(rows) };
        if (env.order === 'turn') return { turn: true, text: 'The rows were turned round: the last line is the top of the string.' };
        function dirOf(k) { var v = rows.map(function (r) { return r[k]; }).filter(_fin); return v.length < 2 ? 0 : (v.every(function (x, i) { return !i || x < v[i - 1]; }) ? -1 : (v.every(function (x, i) { return !i || x >= v[i - 1]; }) ? 1 : 0)); }
        var L = _L(), ent = rows.map(function (r) {
            var sz = _splitSize(_norm(r.name).split(' ')), al = env.aliases && r.name ? env.aliases[r.name.toLowerCase()] : null, h = al ? [{ key: al, how: 'alias' }] : _best(_find(sz.rest.filter(function (w) { return !/^x$|\d/i.test(w); }).join(' ')));
            return h.length === 1 && h[0].how !== 'fuzzy' ? L.entry(h[0].key) : null;
        }), end = ent.map(function (e) { return e && e.end ? e.end : ''; });
        var up = (end[n] === 'top' && end[0] !== 'top' && end.indexOf('top') === n) || (end[0] === 'bot' && end[n] !== 'bot' && end.lastIndexOf('bot') === 0), down = !up && (end[0] === 'top' || end[n] === 'bot') && end[n] !== 'top' && end[0] !== 'bot';
        var dep = dirOf('top_ft') || dirOf('bot_ft'), tv = dirOf('tv0'), cum = dirOf('cum_ft'), low = _cumLow(rows);
        var lo = rows.every(function (r, i) { return _fin(r.low0) && (!i || r.low0 > rows[i - 1].low0); }) ? 1 : (rows.every(function (r, i) { return _fin(r.low0) && (!i || r.low0 < rows[i - 1].low0); }) ? -1 : 0);
        if (lo) {
            var loT = 'The numbers under ' + _q(lowH.src, 40) + ' say that the ' + (lo > 0 ? 'last' : 'first') + ' line is the top of the string', no = lo > 0 ? down || dep > 0 : up || dep < 0;
            return { turn: lo > 0, fromLow: lo < 0 && cum < 0 && low, sure: no ? false : undefined, text: lo > 0 || no ? loT + (no ? ', and the items or the depths say the other end.' : '.') + (lo > 0 ? ' The rows were turned round.' : '') : '' };
        }
        if (dep < 0) return { turn: true, text: 'The depths go up from line to line, so the tally is written from the bottom up: the rows were turned round.' + TX };
        if (dep > 0) return {};
        // the lines above the headings say it: "Listed from the bottom up", "Bottom first"
        if (/\bbottom[\s-]*(?:up|first|to[\s-]*top)\b|\bfrom\s+(?:the\s+)?bottom\b/i.test(sayT)) return down ? { sure: false, text: 'The lines above the headings say that the list runs from the bottom up, and its items say that the first line is the top. The first line was taken as the top.' } : { turn: true, text: 'The lines above the headings say that the list runs from the bottom up: the rows were turned round.' + TX };
        if (!up && /\btop[\s-]*(?:down|first|to[\s-]*bottom)\b|\bfrom\s+(?:the\s+)?top\b/i.test(sayT)) return {};
        if (cum < 0) {      // from the bottom up with a total from the top, or from the top down with a total that counts from the lowest line: the items decide
            if (down && low) return { fromLow: true, text: 'The running total counts from the lowest line: the first line is the top of the string.' };
            return { turn: true, sure: up ? undefined : false, text: 'The running total goes up from line to line, so the tally is written from the bottom up: the rows were turned round.' + TX };
        }
        if (tv < 0) return down ? { sure: false, text: 'The items say that the first line is the top, and the true vertical depths go up from line to line. The first line was taken as the top.' } : { turn: true, sure: up ? undefined : false, text: 'The true vertical depths go up from line to line, so the tally is written from the bottom up: the rows were turned round.' + TX };
        if (up) return { turn: true, sure: false, text: 'The first line is the lowest item, so the tally is written from the bottom up: the rows were turned round.' + TX };
        if (down || tv > 0) return {};
        // nothing says it: a tool, or heavy pipe, on the first line and the long pipe on the last one is as likely a list from the bottom up
        var len = rows.map(function (r) { return _fin(r.len_ft) ? r.len_ft * (r.count > 1 && r.len_ft <= 55 ? r.count : 1) : 0; }), e0 = ent[0], e1 = ent[n], heavy = function (e) { return !!e && /^(?:dc|hwdp)$/.test(e.key); }, tool = !!e0 && (!e0.pipe && e0.key !== 'pup' || heavy(e0));
        if ((tool || !e0) && (!e1 || (e1.pipe && !heavy(e1))) && len[n] > len[0] && len[n] >= Math.max.apply(null, len) - 1e-9) return { sure: false, text: 'The first line (' + _q(rows[0].name, 40) + ') was taken as the top of the string, and the longest pipe is on the last line. If the list runs from the bottom up, choose that under First line.' };
        return {};
    }
    // the running total of a line holds its own length and that of all lines below it
    function _cumLow(rows) {
        var n = rows.length, k = 0, ok = rows.every(function (r, i) { if (!_fin(r.cum_ft)) return false; var d = r.cum_ft - (i + 1 < n ? rows[i + 1].cum_ft : 0); if (_fin(r.len_ft) && !(r.count > 1)) { k++; return Math.abs(d - r.len_ft) <= 0.02 * Math.max(1, Math.sqrt(n)) + 0.001 * r.len_ft; } return d > 0; });
        return ok;
    }
    // names that are not in the library: the closest kinds, the one with the most words in common first
    function _suggest(name) {
        var L = _L(), w = String(name || '').toLowerCase().split(/[^a-z]+/).filter(function (x) { return x.length >= 4; }), out = [], i;
        function has(e, x) { return (' ' + String(e.name).toLowerCase().replace(/[^a-z]+/g, ' ') + ' ').indexOf(' ' + x + ' ') !== -1; }
        for (i = w.length - 1; i >= 0 && !out.length; i--) {
            var first = _best(_find(w[i])).filter(function (x) { return x.how === 'exact'; }).map(function (x) { return x.key; });
            Object.keys(L.ENTRIES).forEach(function (k, n) { var e = L.ENTRIES[k]; if ((e.roles || []).length && has(e, w[i])) out.push({ k: k, n: n, s: w.filter(function (x) { return has(e, x); }).length + (first.indexOf(k) !== -1 ? 0.5 : 0) }); });
        }
        return out.sort(function (p, q) { return q.s - p.s || p.n - q.n; }).slice(0, 8).map(function (x) { return x.k; });
    }
    function _guessCol(body, c, heads, dc) {      // a column without a heading, from its cells
        var vals = body.map(function (r) { return String(r[c] == null ? '' : r[c]).trim(); }).filter(Boolean), F = _F();
        if (!vals.length) return null;
        var have = heads.map(function (h) { return h.key; });
        if (vals.every(function (v) { return !_looksNum(v); })) return have.indexOf('name') === -1 ? 'name' : null;
        if (vals.every(function (v) { return /^\d+\s*(?:jts?|joints?)$/i.test(v); })) return 'count';
        if (vals.every(function (v) { return /[\/"]|\d\s*(?:in|mm)$/i.test(v) && F.parseSize(v); })) return have.indexOf('od') === -1 ? 'od' : 'id';
        if (vals.every(function (v) { var w = /^[-+\u2212]?[\d.,]+\s*(\S+)$/.exec(v); return w && F.unitWord(w[1]) && F.unitWord(w[1]).cat === 'length'; })) return have.indexOf('len') === -1 ? 'len' : null;
        if (vals.every(function (v, i) { return /^\d{1,4}$/.test(v) && +v === i + 1; })) return 'no';
        var nums = vals.map(function (v) { var w = /^([-+\u2212]?[\d.,]+)\s*(\S+)$/.exec(v), u = w ? F.unitWord(w[2]) : null; return u && u.cat === 'length' ? _cellNum(w[1], dc) : _cellNum(v, dc); });
        if (nums.every(_fin) && have.indexOf('len') === -1 && body.every(function (r) { return r.filter(function (x) { return _looksNum(x); }).length === 1; })) return 'len';
        return null;
    }
    // ── formation tops ──
    // With headings every column is what its heading says; without them a line is a name and one depth, or a top and a bottom that say so ("to", "-", two
    // cells). A row number, a true vertical depth, a planned depth or a thickness is never taken for the top, and what is not clear is refused with the way
    // to write it (type1-1 to -3, -12). out.columns = what each column was read as
    var TOP_NAME = /^(?:formation|formations|name|names|formation name|layer|layer name|zone|zone name|member|group|marker|marker name|horizon|description|reservoir|unit name|formation unit|lithostratigraphy|stratigraphy|strat unit|(?:litho)?stratigraphic unit|formation name|fm|fm name|item|surface|top name|well top|well tops)$/;
    var TOP_ROCK = /^(?:rock|rock type|lithology|lith|rock name|main rock)$/, TOP_NO = /^(?:no|nr|n|number|item no|line|line no|row|row no|seq|index)$/, TOP_UNIT = /^(?:unit|units|uom|depth unit|unit of measure)$/;
    var TW = { top: /^(?:top|tops|from|start)$/, bot: /^(?:base|bases|bottom|btm|bot|to|end)$/, thick: /^(?:thickness|thick|isopach|isochore|interval|gross|net|tvt|tst)$/, plan: /^(?:planned|plan|prognosed|prognosis|prog|expected|predicted|estimated|proposed|est)$/, act: /^(?:actual|actuals|drilled|logged|final|picked|observed|as|measured)$/ };
    function _topHead(cell) {      // → a heading with kind 'name'|'rock'|'no'|'unit'|'top'|'bot'|'thick'|null, plan, ref, unit
        var h = _hdr(cell), w = h.words, ws = w.split(' ').filter(Boolean), side = null, plan = false, act = false, depth = false, odd = false, tv = '';
        h.kind = null;
        if (h.src === '') return h;
        if (/^#$/.test(h.src) || TOP_NO.test(w)) { h.kind = 'no'; return h; }
        if (TOP_UNIT.test(w)) { h.kind = 'unit'; return h; }
        if (TOP_ROCK.test(w)) { h.kind = 'rock'; return h; }
        if (TOP_NAME.test(w) && !h.ref && !h.unit) { h.kind = 'name'; return h; }
        ws.forEach(function (x) {
            if (x === 'true' || x === 'vertical') tv += x; else if (TW.thick.test(x)) side = 'thick'; else if (TW.top.test(x)) side = side || 'top'; else if (TW.bot.test(x)) side = side === 'thick' ? side : 'bot';
            else if (TW.plan.test(x)) plan = true; else if (TW.act.test(x)) act = true; else if (/^(?:depth|depths|dept|pick|picks)$/.test(x)) depth = true;
            else if (!/^(?:formation|formations|fm|of|the|at|along|hole|ah|ahd|rkb|kb|rt|drill|floor|well|layer|zone|marker)$/.test(x)) odd = true;
        });
        if (/true/.test(tv) || /vertical/.test(tv)) h.ref = h.ref || 'tvd';
        if (odd || !(side || depth || plan || act || h.ref)) return h;
        h.kind = side || 'top'; h.plan = plan; h.act = act;
        return h;
    }
    function _topHow(env) { return 'Head the columns, for example: Formation, Top (' + (_metric(env) ? 'm), Base (m).' : 'ft), Base (ft).'); }
    function _mft(env) { return _metric(env) ? 'metres' : 'feet or metres'; }
    function _topNum(text, dc) {      // a depth cell → {v, w, ref} | {bad:'number'|'unit'} | null (no number at its start)
        var m = /^([-+\u2212]?(?:\d|[.,]\d)[\d.,]*)\s*(.*)$/.exec(String(text).trim().replace(/^(\d{1,3})((?: \d{3})+)(?!\d)/, function (x, a, b) { return a + b.replace(/ /g, ''); })), v, u, h;
        if (!m) return null;
        v = _cellNum(m[1], dc); u = m[2].trim().replace(/\.$/, '');
        if (!_fin(v)) return { bad: 'number', txt: m[1] };
        if (u === '') return { v: v, w: null, ref: null };
        h = _hdr('x (' + u + ')');
        if (h.bad || h.words !== 'x' || (h.unit && _asLen(h.unit).cat !== 'length')) return { bad: 'unit', txt: u };
        return { v: v, w: h.unit ? _asLen(h.unit) : null, ref: h.ref };
    }
    var BOTTOM_UP = 'The list runs from the bottom up: it was turned round.';
    function readTops(text, env) {
        env = _isObj(env) ? env : {};
        var F = _F(), out = { ok: false, tops: [], issues: [], assumed: null, decimalComma: false, columns: [], notes: [], doubts: [], reading: [] };
        function no(n, code, t) { out.issues.push({ n: n, code: code, text: _clip(t) }); }
        if (!F) { no(0, 'UNKNOWN_VERB', 'The reader is not ready yet.'); return out; }
        var lines0 = _bars(_splitLines(text)), lines = lines0.map(function (l) { return l.replace(/\s*\.{3,}\s*/g, ' '); }), i, k;
        if (lines0.bad) { no(lines0.bad.at + 1, 'AMBIGUOUS', _barBad(lines0.bad)); return out; }
        if (!lines.length) { no(0, 'EMPTY', 'Paste the formation tops: one per line, the name and the top depth.'); return out; }
        if (lines.length > 500) { no(0, 'OUT_OF_RANGE', 'Up to 500 formation tops at a time.'); return out; }
        var app = typeof env.dc === 'boolean' ? env.dc : F.dc(), L0 = lines.slice(0, 12), nc = function (l) { return (l.match(/,/g) || []).length; }, delim = null;
        if (L0.some(function (l) { return l.indexOf('\t') !== -1; })) delim = 'tab';
        else if (L0.some(function (l) { return /;/.test(l); })) delim = ';';
        else if (/"/.test(lines.join('')) && _cells(lines[0], ',').length > 1 && lines.every(function (l) { return /^\s*[^\d"]*,|"/.test(l) && _cells(l, ',').length === _cells(lines[0], ',').length; }) && lines.some(function (l) { return /(?:^|,)\s*"\d[^"]*"\s*(?=,|$)/.test(l); })) delim = ',';
        else if (nc(lines[0]) && lines.every(function (l) { return nc(l) === nc(lines[0]); }) && lines.every(function (l) { return !/\d,\d/.test(l) || (!app && /[a-z]\)?\s*,/i.test(lines[0]) && !/\d/.test(lines[0])); })) delim = ',';
        else if (lines.length > 1 && lines.every(function (l) { return /\S\s{2,}\S/.test(l.trim()); })) delim = 'space';
        var rows = lines.map(function (l, q) { return { n: q + 1, l: l, cs: delim ? _cells(l, delim) : null }; });
        // a table aligned with spaces: from its headings on, a cell belongs to the heading it stands under, so a blank cell moves nothing to the left
        if (!delim || delim === 'space') for (i = 0; i < Math.min(lines.length - 1, 12); i++) {
            var sp0 = _spans(lines[i]).map(function (x) { return _topHead(x.t); });
            if (sp0.length < 2 || /(?:^|\s)[-+\u2212]?\d/.test(lines[i]) || !(sp0.some(function (h) { return /^(?:top|bot|thick)$/.test(h.kind || ''); }) || _fiPairAt(sp0, function () { return true; })) || !lines.slice(i + 1).some(function (l) { return /\S\s{2,}\S/.test(l.trim()); })) continue;
            var al = lines.slice(i).every(function (l) { return _spans(l).length === sp0.length; }) ? { rows: lines.slice(i).map(function (l) { return _spans(l).map(function (x) { return x.t; }); }) } : _aligned(lines.slice(i));
            if (!al.rows) { no(i + al.bad + 1, 'AMBIGUOUS', 'Line ' + (i + al.bad + 1) + ' does not stand under the headings, so its cells cannot be told apart. Copy the table from the spreadsheet, or put tabs or semicolons between the cells.'); return out; }
            delim = 'space'; rows = lines.map(function (l, q) { return { n: q + 1, l: l, cs: q < i ? [l.trim()] : al.rows[q - i] }; }); break;
        }
        var FT = _ftInTops(rows, out, env, app); if (FT.bad) { out.doubts = []; no(rows[FT.bad.i].n, 'BAD_UNIT', FT.bad.t); return out; }
        for (i = 0; i < rows.length; i++) { var fi = rows[i].cs ? null : _fiParted(rows[i].l, true); if (fi) { no(rows[i].n, 'BAD_UNIT', fi); return out; } }
        // the decimal mark, from the numbers of all lines
        var nums = []; rows.forEach(function (r) { (r.cs || r.l.split(/\s+/)).forEach(function (x, j) { if (r.was && r.was[j] !== undefined) return; var m = /^[-+\u2212]?(\d[\d.,]*\d|\d)(?=$|\s|[a-z'])/i.exec(String(x).trim()); if (m) nums.push(m[1]); }); });
        var mark = _decimalMark(nums, env);
        out.decimalComma = mark.dc;
        if (mark.how === 'ambiguous' || mark.how === 'mixed') { out.notes.push('Numbers such as ' + (nums.filter(function (x) { return /\d[.,]\d{3}$/.test(x); })[0] || '2,500') + ' were read with ' + (mark.dc ? 'a decimal comma' : 'a decimal point') + '.'); _doubt(out, 'dc', out.notes[out.notes.length - 1], 'the numbers have a decimal ' + (mark.dc ? 'comma' : 'point')); }
        function isNum(x) { var q = _topNum(x, mark.dc); return !!q && !q.bad; }

        // the heading: the first line that names a depth column and holds no number; what stands above it (a title) is left out
        var at = -1, H = null;
        for (i = 0; i < Math.min(rows.length, 12) && at < 0; i++) {
            var cand = null;
            if (rows[i].cs) { if (!rows[i].cs.some(function (x) { return /^[-+\u2212]?\d/.test(String(x).trim()); })) cand = rows[i].cs.map(_topHead); }
            else if (!/(?:^|\s)[-+\u2212]?\d/.test(rows[i].l)) cand = _topHeads(rows[i].l);
            if (cand && cand.some(function (h) { return /^(?:top|bot|thick)$/.test(h.kind || ''); }) && cand.length > 1) { at = i; H = cand; }
            else if (/\d/.test(rows[i].l) && (rows[i].cs ? rows[i].cs.some(isNum) : /[a-z].*\s\d|\d\s.*[a-z]/i.test(rows[i].l))) break;
        }
        if (H && at === FT.hi) H.forEach(function (h, j) { if (FT.src[j]) h.src = FT.src[j]; if (FT.mix[j]) h.ftin = true; });
        if (at < 0 && rows.length > 1 && _isTitle(rows[0].l)) {
            // words on the first line, but no depth heading: a title, or headings this reader does not know
            var c0 = (rows[0].cs || [rows[0].l]), known = c0.map(_topHead), wide = rows[0].cs && rows[1].cs && c0.filter(function (x) { return String(x).trim(); }).length > 1 && rows.slice(1).some(function (r) { return r.cs.some(isNum); });
            var bad0 = known.filter(function (h) { return h.bad || (h.unit && _asLen(h.unit).cat !== 'length') || h.ref === 'tvd' || h.ref === 'tvdss' || /\b(?:tvd|vertical|thickness|base|bottom|planned)\b/.test(h.words); })[0];
            if (wide || bad0) { no(1, 'NO_DEPTH', 'No heading names the top depth (' + _q(c0.map(function (x) { return String(x).trim(); }).filter(Boolean).join(', '), 60) + '). ' + _topHow(env)); return out; }
            var hu = known.filter(function (h) { return h.unit; })[0]; if (hu) out.hdrUnit = _asLen(hu.unit);
            else out.notes.push('The first line was left out: ' + _q(rows[0].l.trim(), 60) + '.');
            at = 0;
        } else if (at > 0 && !rows.slice(0, at).every(function (r) { return _above(r.l); })) { no(1, 'AMBIGUOUS', 'The lines above the headings look like rows of the table: ' + _q(rows[0].l.trim(), 60) + '. Put the headings first.'); return out; }
        else if (at > 0) out.notes.push(at === 1 ? 'One line above the headings was left out.' : at + ' lines above the headings were left out.');
        // the unit in the lines that are left out counts for the headings that have none (flow3-2)
        if (!H) while (at >= 0 && at + 2 < rows.length && _isTitle(rows[at + 1].l) && _titleUnit([rows[at + 1].l])) at++;
        var body = rows.slice(at + 1), unit0 = out.hdrUnit || null, ttl = at >= 0 ? _titleUnit(rows.slice(0, H ? at : at + 1).map(function (r) { return r.l; })) : null; delete out.hdrUnit;
        if (ttl && ttl.two) { no(1, 'BAD_UNIT', 'The lines above the headings name metres and feet. Write the unit in the heading of the depths.'); return out; }
        if (ttl && !H) unit0 = unit0 || ttl.unit; else if (ttl) env = Object.assign({}, env, { _ttl: ttl.unit });
        // the headings again after a page break
        if (H && rows[at].cs) { var hr0 = rows[at].cs.join('\u0001'), nb = body.length; body = body.filter(function (r) { return !r.cs || r.cs.join('\u0001') !== hr0; }); if (body.length < nb) out.notes.push('A second line of headings was left out.'); }
        if (H) _topsByHead(H, rows[at], body, out, no, mark, env); else _topsPlain(body, delim, unit0, out, no, mark, env);
        // the total depth at the end of a list is no formation
        var td = out.tops.filter(function (t) { return /^(?:td|pbtd|total depth|well td|final depth)$/i.test(t.name) && lines[t.n - 1].indexOf('"') === -1; });
        if (td.length && td.length < out.tops.length) { out.tops = out.tops.filter(function (t) { return td.indexOf(t) === -1; }); out.notes.push('The line ' + _q(td[0].name) + ' was left out: it is a depth of the well, no formation.'); }
        _topBase(out, lines, no);
        // from the bottom up: the order of a list says nothing, the depths do
        if (H && out.tops.length > 1 && out.tops.every(function (t, q) { return !q || t.top_ft < out.tops[q - 1].top_ft - EPS; })) { out.tops.reverse(); out.notes.push(BOTTOM_UP); }
        for (k = 1; k < out.tops.length; k++) {
            var a = out.tops[k - 1], b = out.tops[k];
            if (Math.abs(a.top_ft - b.top_ft) <= EPS) no(b.n, 'OVERLAP', _q(a.name) + ' and ' + _q(b.name) + ' have the same top.');
            else if (b.top_ft < a.top_ft) no(b.n, 'BAD_ORDER', 'The top of ' + _q(b.name) + ' is above the top of ' + _q(a.name) + ' on the line before it: list the tops from the top down.');
            else if (!H && a.two && a.bot_ft > b.top_ft + EPS) no(a.n, 'OVERLAP', 'The second depth of ' + _q(a.name) + ' lies below the top of ' + _q(b.name) + ', so it may not be a bottom. ' + _topHow(env));
        }
        // plain numbers beside feet and inches are in feet; when the list then runs from the bottom up they may be metres, whatever the page shows and the heading says: asked
        if (out.plain) { if (out.notes.indexOf(BOTTOM_UP) !== -1) out.plain.forEach(function (x) { x.met = true; }); _fiPlain(out, out.plain, 'depths'); delete out.plain; }
        // the drawing ends a formation where the next one starts: a base below that top would be cut without a word
        var ov = H ? out.tops.filter(function (t, q) { var nx = out.tops[q + 1]; return nx && _fin(t.bot_ft) && t.bot_ft > nx.top_ft + 0.05; }) : [];
        if (ov.length) { var nx0 = out.tops[out.tops.indexOf(ov[0]) + 1], V0 = _view(env); _doubt(out, 'base', 'The base of ' + _q(ov[0].name, 30) + ' (' + V0.depth(ov[0].bot_ft) + ') lies below the top of ' + _q(nx0.name, 30) + ' (' + V0.depth(nx0.top_ft) + ')' + (ov.length > 1 ? ', and so for ' + _plural(ov.length - 1, 'more base', 'more bases') : '') + '. A formation ends where the next one starts, so ' + (ov.length > 1 ? 'those bases are' : 'that base is') + ' not kept.', 'each formation ends at the next top'); }
        if (!H && out.tops.some(function (t) { return t.two; })) { out.notes.push('Two depths on a line are read as the top and the bottom.'); _doubt(out, 'two', out.notes[out.notes.length - 1], 'the two depths are top and bottom'); }
        out.tops.forEach(function (t) { delete t.two; });
        if (out.ttl) { out.notes.push('The depths are read in ' + _unitName(out.ttl) + ', the unit in the lines above the headings.'); delete out.ttl; }
        if (out.assumed && (!out.tops.length || env.unitSet)) out.assumed = null;
        if (out.assumed) { out.notes.push('No unit was given: the depths are read in ' + _unitName(out.assumed) + '.'); _doubt(out, 'unit', out.notes[out.notes.length - 1], 'depths are in ' + _unitName(out.assumed)); }
        if (!out.tops.length && !out.issues.length) no(0, 'NO_DEPTH', 'No formation top was found: give the name and the top depth on each line, for example: Example sand 3040 m.');
        if (FT.inch !== undefined) out.reading = out.reading.filter(function (h) { return h.n !== FT.inch + 1; });
        out.ok = out.issues.length === 0 && out.tops.length > 0;
        return out;
    }
    // "Top of Cap shale 9400" and "Base of Cap shale 9800" are the two edges of one formation (flow2-1). A base goes to the layer of that name in the list; "Base of X"
    // without X is a question, and so is "Base X" in a list that names tops the same way. A name in quote marks is taken as it stands
    function _topBase(out, lines, no) {
        var ed = out.tops.map(function (t) {
            if ((lines[t.n - 1] || '').indexOf('"' + t.name.replace(/"/g, '""')) !== -1) return null;
            var m = /^(top|base|bottom|btm)\s+(of\s+)?(?:the\s+)?(\S.*)$/i.exec(t.name) || /^(.+?)[\s,-]+(top)$/i.exec(t.name);
            if (m && /^top$/i.test(m[2] || '') && !m[3]) m = [m[0], 'top', '', m[1]];
            return m ? { top: /^top$/i.test(m[1]), of: !!m[2], name: m[3].trim() } : null;
        }), low = function (s) { return String(s).toLowerCase().replace(/\s+/g, ' '); }, tops = ed.some(function (e) { return e && e.top; }), all = ed.every(Boolean), cut = 0, joined = 0, gone = [];
        if (!ed.some(Boolean)) return;
        out.tops.forEach(function (t, i) { var e = ed[i]; if (!e || !e.top) return;
            // "Top shale" among plain names is a name; "Top of X", a list where every line says top or base, and a base of the same layer say an edge
            if (e.of || all || ed.some(function (q) { return q && !q.top && low(q.name) === low(e.name); })) { t.name = e.name; cut++; } else ed[i] = null; });
        tops = ed.some(function (e) { return e && e.top; });
        out.tops.forEach(function (t, i) {
            var e = ed[i]; if (!e || e.top) return;
            var own = out.tops.filter(function (q, j) { return j !== i && !(ed[j] && !ed[j].top) && low(q.name) === low(e.name); })[0];
            if (!own) { if (e.of || tops) { no(t.n, 'NO_DEPTH', _q(t.name) + ' gives a base, and the list has no top of ' + _q(e.name) + '. Add the line of its top. If it is the name of a formation that starts there, put it in quote marks.'); gone.push(t); } return; }
            gone.push(t);
            if (_fin(own.bot_ft) && Math.abs(own.bot_ft - t.top_ft) > EPS) { no(t.n, 'AMBIGUOUS', _q(own.name) + ' has two bases: ' + 'keep one of them.'); return; }
            if (!(t.top_ft > own.top_ft + EPS)) { no(t.n, 'BAD_ORDER', 'The base of ' + _q(own.name) + ' is not below its top.'); return; }
            own.bot_ft = t.top_ft; joined++;
        });
        out.tops = out.tops.filter(function (t) { return gone.indexOf(t) === -1; });
        if (cut) out.notes.push('The word top beside a name says which edge it is: it was left out of the name.');
        if (joined) out.notes.push(joined === 1 ? 'The line of a base was read as the base of its formation.' : 'The lines of ' + joined + ' bases were read as the bases of their formations.');
    }
    // headings with single spaces between them: "No Formation Top (ft)". The longest groups of words that are known; a line that does not read whole is no heading
    function _topHeads(l) {
        var w = _norm(l).replace(/\s*[(\[][^)\]]*[)\]]/g, function (x) { return x.replace(/\s+/g, '\u0001'); }).split(/[ ,|]+/).filter(Boolean), back = function (x) { return x.replace(/\u0001/g, ' '); }, a = [], n, h, i;
        for (i = 0; i < w.length; i += n) {
            h = null;
            for (n = Math.min(5, w.length - i); n >= 1; n--) { h = _topHead(back(w.slice(i, i + n).join(' '))); if (h.kind) { var b = n > 1 && _topHead(back(w[i])), c = n > 1 && _topHead(back(w.slice(i + 1, i + n).join(' '))); if (!(b && c && b.kind === 'name' && c.kind && c.kind !== 'name') && !(b && c && /^(?:top|bot|thick)$/.test(b.kind || '') && /^(?:top|bot|thick)$/.test(c.kind || '') && (b.kind !== c.kind || b.unit || (b.ref && c.ref)))) break; } h = null; }
            if (!h) return null;
            a.push(h);
        }
        return a;
    }
    function _topsByHead(H, hr, body, out, no, mark, env) {
        var F = _F(), n0 = hr.n, by = function (k) { return H.filter(function (h) { return h.kind === k; }); }, isN = function (r, j) { var q = _topNum(r.cs && r.cs[j] != null ? r.cs[j] : '', mark.dc); return !!q; }, filled = function (j) { return body.filter(function (r) { return r.cs && String(r.cs[j] == null ? '' : r.cs[j]).trim() !== ''; }); };
        var own = _isObj(env.cols) ? env.cols : {};
        H.forEach(function (h, j) { h.j = j; h.src = h.src || (hr.cs && hr.cs[j]) || ''; h.known = h.kind !== null || KNOWN_REST.test(h.words); var m = own[j + 1]; if (m && typeof m.key === 'string') { h.kind = m.key || 'left'; h.mine = true; h.mineKey = h.kind; h.ref = h.ref === 'tvdss' || h.ref === 'tvd' ? null : h.ref; } if (m && m.unit) { h.unit = _unitOf(m.unit); h.bad = null; h.from0 = 'yours'; } });
        if (hr.cs) H.forEach(function (h) {
            if (h.mine) return;
            var f = filled(h.j), num = f.filter(function (r) { return isN(r, h.j); }).length;
            // "Top" or "Unit" over names is the column of the names
            if ((h.kind === 'top' || h.kind === 'unit') && f.length && !num && !h.ref && !h.unit && (h.kind === 'top' || !f.every(function (r) { return !!_unitOf(r.cs[h.j]); }))) h.kind = 'name';
            if ((h.kind === null || h.kind === 'name') && f.length && f.every(function (r) { return !!_unitOf(r.cs[h.j]); })) h.kind = 'unit';
        });
        // no heading says that it gives the names: the first column of words, one under a heading that is not known before one that names something else (Age), and it is asked
        if (hr.cs && !by('name').length) { var wc = H.filter(function (h) { var f = filled(h.j); return h.kind === null && !h.mine && f.length && !f.some(function (r) { return isN(r, h.j); }); }), n1 = wc.filter(function (h) { return !h.known; })[0] || wc[0]; if (n1) { n1.kind = 'name'; n1.guess = true; } }
        var name = by('name')[0], unitC = by('unit')[0], rockC = by('rock')[0], noC = by('no');
        if (!name && hr.cs) { var free = H.filter(function (h) { return !h.kind && !isN(body[0] || {}, h.j); })[0]; if (free) { free.kind = 'name'; free.guess = true; name = free; } }
        if (!name) { no(n0, 'NO_TARGET', 'No heading names the formations. ' + _topHow(env)); return; }
        // the best column of a side: a measured depth before one that does not say, an actual before a planned one, a vertical one only when there is no other
        function pick(k) {
            var a = by(k), r = function (h) { return (h.mine ? -100 : 0) + (h.ref === 'tvdss' ? 40 : (h.ref === 'tvd' ? 20 : (h.ref === 'md' ? 0 : 1))) + (h.plan && !h.act ? 8 : 0) + (h.act ? 0 : 1) + (h.unit && h.unit.unit !== (_metric(env) ? 'm' : 'ft') ? 0.4 : 0); };
            a.sort(function (p, q) { return r(p) - r(q) || p.j - q.j; });
            var t = a.filter(function (h) { return h !== a[0] && r(h) === r(a[0]); });
            if (t.length && (a[0].unit ? a[0].unit.unit : '') === (t[0].unit ? t[0].unit.unit : '')) { no(n0, 'AMBIGUOUS', 'Two columns could be the ' + (k === 'top' ? 'top' : 'bottom') + ': ' + _q(a[0].src) + ' and ' + _q(t[0].src) + '. Keep one of them.'); return null; }
            return a[0] || null;
        }
        out.reading = _readingOf(H, body.filter(function (r) { return r.cs; }).map(_fiShown), function (h) { return !!h.kind && h.kind !== 'left'; });
        var top = pick('top'), bot = pick('bot'); if (out.issues.length) return;
        if (!top) { var o = bot || by('thick')[0]; no(n0, 'NO_DEPTH', bot ? 'The column ' + _q(bot.src) + ' gives the bottoms, and no column gives the tops. ' + _topHow(env) : 'No heading names the top depth' + (o ? ' (' + _q(o.src) + ' is not one)' : '') + '. ' + _topHow(env)); return; }
        var badU = [top, bot].filter(function (h) { return h && (h.bad || (h.unit && (_asLen(h.unit).cat !== 'length' || h.unit.unit === 'in'))); })[0];
        if (badU) { no(n0, 'BAD_UNIT', 'The unit in the heading ' + _q(badU.src) + ' is not one of a depth: give the depths in ' + _mft(env) + '.'); return; }
        var tv = _tvdOf(env);
        if (top.ref === 'tvdss') { no(n0, 'TVD_NO_SURVEY', 'The column ' + _q(top.src) + ' gives depths below sea level. A top is kept as a measured depth: add a column with measured depths.'); return; }
        if (top.ref === 'tvd' && !tv) { no(n0, 'TVD_NO_SURVEY', 'The column ' + _q(top.src) + ' gives true vertical depths, and this well has no survey to turn them into measured depths. Enter the survey first, or add a column with measured depths.'); return; }
        // a bottom measured another way than the top is left out, not mixed
        if (bot && ((bot.ref === 'tvdss') || (bot.ref === 'tvd') !== (top.ref === 'tvd') || (!!(bot.plan && !bot.act) !== !!(top.plan && !top.act)))) { bot.kind = 'left'; bot = null; }
        var use = [name, top, bot, unitC, rockC].filter(Boolean).concat(noC);
        out.columns = H.map(function (h) { return { src: h.src, key: use.indexOf(h) === -1 ? null : h.kind }; });
        var rdg = function () { out.reading = _readingOf(H, body.filter(function (r) { return r.cs; }).map(_fiShown), function (h) { return use.indexOf(h) !== -1; }); };
        rdg();
        H.forEach(function (h, j) {
            if (use.indexOf(h) !== -1) return;
            var c0 = out.reading[j].first, any = !!c0 && !/^[-\u2013\u2014]+$/.test(c0); if ((!h.src && !any) || (h.mine && (!h.mineKey || h.mineKey === 'left'))) return;
            var odd = h.mine || (!h.known && (any || !hr.cs)), nm1 = h.src ? _q(h.src) : (j + 1) + ' (no heading)', t = 'The column ' + nm1 + ' was left out' + (h.mine ? ': another column has the meaning that you chose for it, or it cannot be used.' : odd ? ': its heading is not known here.' + (any ? ' It holds, for example, ' + _q(c0, 30) + '.' : '') + ' Say above what it holds, or confirm that it is not needed.' : '.');
            out.notes.push(_clip(t)); if (odd) _doubt(out, 'col' + (j + 1), t, 'the column ' + (h.src ? _q(h.src, 30) : j + 1) + ' is not needed');
        });
        // a second column of tops or bases with another unit has to say the same depths
        H.forEach(function (h) {
            var z = h.kind === 'top' ? top : (h.kind === 'bot' ? bot : null); if (!z || z === h || !hr.cs || !h.unit || !z.unit || h.ref !== z.ref || h.plan !== z.plan || h.act !== z.act) return;
            var df = body.filter(function (r) { var p = _topNum(r.cs[h.j] == null ? '' : r.cs[h.j], mark.dc), q = _topNum(r.cs[z.j] == null ? '' : r.cs[z.j], mark.dc); return p && !p.bad && _fin(p.v) && !(q && !q.bad && Math.abs(_asLen(h.unit).toCanon(p.v) - _asLen(z.unit).toCanon(q.v)) <= 3 + 0.0005 * Math.abs(_asLen(z.unit).toCanon(q.v))); })[0];
            if (df) _doubt(out, 'two' + h.j, 'The columns ' + _q(z.src, 30) + ' and ' + _q(h.src, 30) + ' do not say the same depth in line ' + df.n + ': ' + _q(z.src, 30) + ' is used.', _q(z.src, 30) + ' gives the depths');
        });
        if (name.guess) _doubt(out, 'cols', 'No heading says that it gives the names: the column ' + _q(name.src || 'without a heading') + ' was taken for the names.', 'the column ' + _q(name.src, 30) + ' gives the names');
        if (top.plan && !top.act) out.notes.push('The tops come from the column ' + _q(top.src) + ': they are planned depths.');
        if (env._ttl && top.unit && top.from0 !== 'yours' && _asLen(top.unit).unit !== env._ttl.unit) { var tuT = 'The lines above the headings say ' + _unitName(env._ttl.unit) + ', and the heading ' + _q(top.src, 30) + ' says ' + _unitName(_asLen(top.unit).unit) + ': ' + _unitName(_asLen(top.unit).unit) + ' are used.'; out.notes.push(_clip(tuT)); _doubt(out, 'ttlU', tuT, 'depths are in ' + _unitName(_asLen(top.unit).unit)); }
        if (top.ref === 'tvd') out.notes.push('The tops are true vertical depths: they were turned into measured depths with the survey of this well.');
        body.forEach(function (r) {
            var ur = /\d/.test(r.l) ? null : (r.cs || _norm(r.l).replace(/[(\[]\s*([^)\]]*?)\s*[)\]]/g, function (x, c) { return '(' + c.replace(/\s+/g, '\u0001') + ')'; }).split(' ')).map(function (x) { return _unitCell(String(x).replace(/\u0001/g, ' ')); }), got = ur && (r === body[0]) && ur.some(function (x) { return x && x.unit; });
            // a row of units under the headings, also when the name column has a dash or a unit in it (flow3-7)
            if (got && ur.every(function (x, j) { return !!x || (r.cs && j === name.j && /^\W*(?:units?|uom|text|name)\W*$/i.test(r.cs[j])); })) {
                var only = ur.filter(function (x) { return x && x.unit; });
                [top, bot].forEach(function (h) { var u = h && (r.cs || ur.length === H.length ? ur[h.j] : only[0]); if (h && !h.unit && u && u.unit) { h.unit = u.unit; h.from0 = 'units row'; } });
                var bu = [top, bot].filter(function (h) { return h && h.unit && (_asLen(h.unit).cat !== 'length' || h.unit.unit === 'in'); })[0]; if (bu) no(r.n, 'BAD_UNIT', 'The unit under the heading ' + _q(bu.src) + ' is not one of a depth: give the depths in ' + _mft(env) + '.');
                return;
            }
            // a line of words behind the headings that names the unit: "All depths in metres"
            var tu = !r.cs && r === body[0] && _isTitle(r.l) ? _titleUnit([r.l]) : null;
            if (tu && tu.unit) { [top, bot].forEach(function (h) { if (h && !h.unit) { h.unit = tu.unit; h.from0 = 'title'; } }); return; }
            var cs = r.cs || _topSplit(r.l, H, name, mark), rowU = null, p = {}, q, nm, bad = false;
            if (!cs) { no(r.n, 'BAD_NUMBER', 'Line ' + r.n + ' does not have one value under each heading. Separate the columns with tabs, or write one line as: name, top, base.'); return; }
            var cell = function (h) { return h ? String(cs[h.j] == null ? '' : cs[h.j]).trim() : ''; };
            if (cs.every(function (x) { return !/\d/.test(x); }) && cs.some(function (x) { return !!_unitOf(String(x).replace(/[()\[\]]/g, '')); }) && !cell(name)) {      // a row of units under the headings
                [top, bot].forEach(function (h) { var u = h && _asLen(_unitOf(cell(h).replace(/[()\[\]]/g, ''))); if (h && !h.unit && u) { h.unit = u; h.from0 = 'units row'; } }); return;
            }
            if (H.some(function (h) { return h.kind === null; }) && cs.every(function (x) { return String(x).trim() === ''; })) return;
            nm = _unq(cell(name));
            if (cs.length > H.length && cs.slice(H.length).some(function (x) { return String(x).trim(); })) { no(r.n, 'BAD_NUMBER', 'Line ' + r.n + ' has more values than there are headings.'); return; }
            if (!nm && !cell(top)) return;
            if (!nm) { no(r.n, 'NO_TARGET', 'Line ' + r.n + ' has no formation name.'); return; }
            if (cell(unitC)) { rowU = _asLen(_unitOf(cell(unitC))); if (!rowU || rowU.cat !== 'length') { no(r.n, 'BAD_UNIT', _q(cell(unitC)) + ' is not a depth unit.'); return; } }
            [['top', top], ['bot', bot]].forEach(function (x) {
                var t = cell(x[1]), u; if (bad || t === '' || /^(?:-+|n\/a)$/i.test(t.replace(/[\u2013\u2014]/g, '-'))) return;
                if (x[0] === 'top' && !bot) { var rg = /^(\S+(?:\s*[a-z']+)?)\s*(?:\s+to\s+|-|\u2013)\s*(\d.*)$/i.exec(t); if (rg && isFinite(parseFloat(rg[2]))) { var b2 = _topNum(rg[2], mark.dc), a2 = _topNum(rg[1], mark.dc); if (a2 && b2 && !a2.bad && !b2.bad) { p.top = a2; p.bot = b2; a2.w = a2.w || b2.w || (x[1].unit && _asLen(x[1].unit)) || rowU; b2.w = b2.w || a2.w; return; } } }
                q = _topNum(t, mark.dc);
                if (!q || q.bad) { bad = true; no(r.n, q && q.bad === 'unit' ? 'BAD_UNIT' : 'BAD_NUMBER', _q(t) + ' under ' + _q(x[1].src) + ' is not a depth.'); return; }
                u = x[1].unit ? _asLen(x[1].unit) : null;
                if (!q.w && u && rowU && u.unit !== rowU.unit) { bad = true; no(r.n, 'BAD_UNIT', 'The heading ' + _q(x[1].src) + ' and the unit column (' + _q(cell(unitC)) + ') say different units.'); return; }
                if (q.ref && q.ref !== (x[1].ref || 'md')) { bad = true; no(r.n, 'BAD_UNIT', _q(t) + ' is not measured like the other depths of its column.'); return; }
                q.fi = !!(r.was && r.was[x[1].j] !== undefined); if (q.fi && rowU && rowU.unit !== 'ft') { bad = true; no(r.n, 'BAD_UNIT', _q(r.was[x[1].j], 24) + ' is in feet and inches, and the unit column says ' + _q(cell(unitC)) + '. Correct one of them.'); return; }
                q.own = !!q.w || !!rowU; q.from = q.w ? 'cells' : (u ? x[1].from0 || 'heading' : (rowU ? 'unit column' : null)); q.w = q.w || u || rowU; p[x[0]] = q;
            });
            if (bad) return;
            // a number beside feet and inches, in its column or in its line: in feet when nothing gives its unit (docs/V62-PLAN.md 7.2)
            [[p.top, top, p.bot], [p.bot, bot, p.top]].forEach(function (x) {
                var q = x[0], free = q && !q.w; if (!q || !x[1] || q.fi || q.own || !(x[1].ftin || (x[2] && x[2].fi))) return;
                if (free && (env._ttl || env.unitSet || unitC)) return;
                if (free) { q.w = F.unitWord('ft'); q.from = _metric(env) ? 'assumed' : 'cells'; }
                if (q.w.unit === 'ft') (out.plain = out.plain || []).push({ j: x[1].j, t: cell(x[1]), v: q.v, src: x[1].src, said: !free, met: free && _metric(env) });
            });
            if (!p.top) { no(r.n, 'NO_DEPTH', _q(nm) + ' has no top depth.'); return; }
            if (!r.cs && !cs.quoted && p.bot && !p.top.w && p.top.v < 100 && p.bot.v >= 10 * Math.max(1, p.top.v)) { no(r.n, 'AMBIGUOUS', 'Line ' + r.n + ': is ' + p.top.v + ' the top, or a part of the name ' + _q(nm + ' ' + p.top.v) + '? Separate the columns with tabs, or put the name in quote marks.'); return; }
            [[p.top, top], [p.bot, bot]].forEach(function (x) { if (x[0] && x[1]) { var sib = x[0].w || (p.top && p.top.w) || (p.bot && p.bot.w); _mark(x[1], x[0].from || (sib ? 'heading' : (env._ttl ? 'title' : (env.unitSet ? 'yours' : 'assumed'))), (sib || env._ttl || F.unitWord(_metric(env) ? 'm' : 'ft')).unit); } });
            _topAdd(out, no, r.n, nm, p.top, p.bot || null, rockC && cell(rockC) ? _rock(cell(rockC)) || cell(rockC).slice(0, 24) : '', top.ref === 'tvd' ? tv : null, env, false);
        });
        rdg();
        if (!body.length) no(0, 'NO_DEPTH', 'Only a heading row was found: paste the formations below it.');
    }
    // a line with single spaces under known headings: the numbers before the name, then the name, then the values after it, counted from the end
    function _topSplit(l, H, name, mark) {
        l = _norm(l); var qn = /"((?:[^"]|"")+)"/.exec(l); if (qn) l = l.replace(qn[0], '\u0002');
        var w = l.split(' '), cs = H.map(function () { return ''; }), a = 0, z = w.length, j;
        for (j = 0; j < name.j; j++) { if (!/^[-+\u2212]?\d/.test(w[a] || '')) return null; cs[j] = w[a++]; if (/^(?:m|ft|feet)$/i.test(w[a] || '')) cs[j] += ' ' + w[a++]; }
        for (j = H.length - 1; j > name.j; j--) {
            if (z - a < 2) return null;
            if (H[j].kind === 'rock' || H[j].kind === 'unit') { cs[j] = w[--z]; if (H[j].kind === 'rock' && z - a > 1 && !_rock(cs[j]) && _rock(w[z - 1] + ' ' + cs[j])) cs[j] = w[--z] + ' ' + cs[j]; if (/^\d/.test(cs[j])) return null; continue; }
            if (/^(?:m|ft|feet|metres?|meters?|')$/i.test(w[z - 1]) && /^[-+\u2212]?\d/.test(w[z - 2])) { cs[j] = w[z - 2] + ' ' + w[z - 1]; z -= 2; } else cs[j] = w[--z];
            if (!/^[-+\u2212]?\d|^-$/.test(cs[j])) return null;
        }
        if (z <= a) return null;
        cs[name.j] = w.slice(a, z).join(' ').replace('\u0002', qn ? qn[1].replace(/""/g, '"') : '');
        cs.quoted = !!qn;
        return cs;
    }
    function _topAdd(out, no, n, nm, a, b, rock, tv, env, two) {
        var F = _F(), w = a.w || (b && b.w), v = [a, b].map(function (x) {
            if (!x) return null;
            var u = x.w || w; if (!u && env._ttl) { u = env._ttl; out.ttl = u.unit; } if (!u) { u = F.unitWord(_metric(env) ? 'm' : 'ft'); out.assumed = u.unit; }
            var ft = u.toCanon(x.v);
            return tv && _fin(ft) ? _mdOfTvd(tv, ft) : ft;
        });
        if (tv && v.some(function (x) { return x !== null && !_fin(x); })) { no(n, 'OUT_OF_RANGE', 'The true vertical depth of ' + _q(nm) + ' is outside the survey.'); return; }
        if (!(v[0] >= 0 && v[0] <= MAX_DEPTH_FT) || (b && !(v[1] >= 0 && v[1] <= MAX_DEPTH_FT))) { no(n, 'OUT_OF_RANGE', 'A depth of ' + _q(nm) + ' is out of range.'); return; }
        if (b && !(v[1] > v[0] + EPS)) { no(n, 'BAD_ORDER', 'The bottom of ' + _q(nm) + ' is not below its top.'); return; }
        if (/[|\t]/.test(nm)) { no(n, 'AMBIGUOUS', 'Is ' + _q(nm) + ' one name? It holds the mark that parts cells. Paste the whole table with its headings.'); return; }
        var t = { n: n, name: nm.slice(0, 80), top_ft: v[0], bot_ft: v[1], rock: rock || '' };
        if (two) t.two = true;
        out.tops.push(t);
    }
    // lines without headings
    var TWO_TOPS = /^[^\d,;\/]*[a-z][^,;\/]*?\s(?:at\s+)?\d[\d.,]*?\s*(?:m|ft|metres?|meters?|feet|md)?\s*(?:(?:-|~|\bto\b)\s*\d[\d.,]*?\s*(?:m|ft|metres?|meters?|feet|md)?\s*)?(?:[,;\/&]|\band\s)\s*(?!(?:to|base|bottom|rock|and base)\b)[a-z].*\s\d/i;
    function _topsPlain(body, delim, unit0, out, no, mark, env) {
        body = body.filter(function (r) { if (!/\t/.test(r.l) && TWO_TOPS.test(r.l)) { no(r.n, 'AMBIGUOUS', 'Line ' + r.n + ' holds more than one formation: write each one on its own line.'); return false; } return true; });
        var rows = body.map(function (r) {
            var bl = /^\s*(?:[-*\u2022\u00b7]\s+|\(?\d{1,3}[.)]\s+(?=\S))/.exec(r.l), l = r.l, x = { n: r.n, t: [], name: '', rock: '', quoted: false, lead: null };
            if (!r.cs && bl) l = l.slice(bl[0].length);
            if (r.cs) r.cs.forEach(function (c, j) {
                c = String(c).trim(); if (c === '') return;
                var q = _topNum(c, mark.dc), u, rg = /^(\d[\d.,]*(?:\s*[a-z']+)?)\s*(?:-|\u2013|~|\bto\b)\s*(\d[\d.,]*(?:\s*[a-z']+)?)$/i.exec(c), ra = rg ? _topNum(rg[1], mark.dc) : null, rb = rg ? _topNum(rg[2], mark.dc) : null;
                if (ra && rb && !ra.bad && !rb.bad) { ra.w = ra.w || rb.w; x.t.push({ q: ra, txt: rg[1], before: x.name === '', cell: j }, { q: rb, txt: rg[2], before: x.name === '', cell: j, to: true }); return; }      // "9000-9400" in one cell
                if (q && (!q.bad || q.bad === 'unit' && !/[a-z]{3}/i.test(q.txt) || q.bad === 'number')) { x.t.push({ q: q, txt: c, before: x.name === '', cell: j }); return; }
                if ((u = _unitOf(c)) && _asLen(u).cat === 'length' && x.t.length) { x.t[x.t.length - 1].q.w = x.t[x.t.length - 1].q.w || _asLen(u); return; }
                // a rock is the name when no other name is on the line: "3000 Salt", "1 Chalk 3000" (model2-6)
                if (/^[-\u2013\u2014]+$/.test(c)) return;
                if (_rock(c) && x.name && !x.rock) { x.rock = _rock(c); return; }
                if (x.rockName && !x.rock) { x.rock = _rock(x.name); x.name = ''; }
                x.rockName = !x.name && x.t.length > 0 && !!_rock(c);
                if (x.name) { (x.more = x.more || []).push(c); return; }      // one cell gives the name; more words are another column
                x.name = _unq(c);
            });
            else _topLine(_norm(l), x, mark);
            return x;
        });
        var more = rows.filter(function (x) { return x.more; })[0]; if (more) { out.notes.push(_clip('Only the first words of a line are the name: ' + _q(more.name, 30) + ' is one, and ' + _q(more.more.join(', '), 40) + ' beside it was left out. If it is a part of the name, put both in one cell.')); _doubt(out, 'more', out.notes[out.notes.length - 1], 'the words behind the names are not needed'); }
        // a column of 1, 2, 3 ... in front of the names numbers the lines
        var led = rows.filter(function (x) { return x.t.length && x.t[0].before && !x.t[0].q.w && !x.t[0].q.bad && x.t.length > 1; });
        var counts = led.length > 0 && led.length === rows.filter(function (x) { return x.t.length || x.name; }).length && led.every(function (x, i) { return x.t[0].q.v === led[0].t[0].q.v + i && x.t[0].q.v === Math.floor(x.t[0].q.v); }) && (led.length > 1 || led[0].t[0].q.v === 1) && led[0].t[0].q.v < 1000;
        if (counts) { led.forEach(function (x) { x.t.shift(); }); out.notes.push('The numbers in front of the names number the lines: they were left out.'); }
        rows.forEach(function (x) {
            // "Chalk 2 743 m": a thousands mark, or a number in the name (type2-7)
            if (x.group && !delim) { var jn = x.name.trim(); no(x.n, 'AMBIGUOUS', 'Is ' + _q(x.group) + ' one number? Then write it without the space: ' + _joinGroups(x.line).slice(0, 90) + '.' + (/^\d{1,3} [1-9]/.test(x.group) && x.group.split(' ').length === 2 ? ' If the first part belongs to the name write: "' + (jn + ' ' + x.group.split(' ')[0]).replace(/"/g, '""').slice(0, 44) + '" ' + x.group.split(' ')[1] + (x.groupU || '') + '.' : '')); return; }
            var bad = x.t.filter(function (y) { return y.q.bad; })[0], nm = x.name.trim(), a = x.t[0], b = x.t[1], q;
            if (bad) { no(x.n, bad.q.bad === 'unit' ? 'BAD_UNIT' : 'BAD_NUMBER', _q(bad.txt) + ' is not a depth.'); return; }
            if (!nm && !x.t.length) return;
            if (!nm) { no(x.n, 'NO_TARGET', 'Line ' + x.n + ' has no formation name.'); return; }
            if (x.odd) { no(x.n, 'BAD_UNIT', 'What is ' + _q(x.odd) + ' behind the depth of ' + _q(nm) + '? Give the depth in ' + _mft(env) + ', and leave other words out.'); return; }
            if (!x.t.length) { no(x.n, 'NO_DEPTH', _q(nm) + ' has no top depth.'); return; }
            x.t.forEach(function (y) { if (!y.q.w && unit0) y.q.w = unit0; });
            if (x.t.length > 2) { no(x.n, 'BAD_NUMBER', _q(nm) + ' has ' + x.t.length + ' numbers: give the top and, if you like, the bottom.'); return; }
            if (x.t.some(function (y) { return y.q.ref === 'tvdss'; })) { no(x.n, 'TVD_NO_SURVEY', 'A depth of ' + _q(nm) + ' is below sea level: give the measured depth.'); return; }
            var isTv = x.t.filter(function (y) { return y.q.ref === 'tvd'; }).length, tv = isTv ? _tvdOf(env) : null;
            if (isTv && !tv) { no(x.n, 'TVD_NO_SURVEY', 'This well has no survey, so the true vertical depth of ' + _q(nm) + ' cannot be placed. Give the measured depth.'); return; }
            if (isTv && isTv !== x.t.length) { no(x.n, 'AMBIGUOUS', _q(nm) + ' has a measured and a true vertical depth: give the measured depth only.'); return; }
            if (b) {
                if (a.before && !b.before) { no(x.n, 'AMBIGUOUS', 'What is ' + a.txt + ' in front of ' + _q(nm) + '? Leave it out when it numbers the line. ' + _topHow(env)); return; }
                // a small number before the depth belongs to the name ("Main sand 2 9450"); two depths need a word between them, or a cell each
                if (!a.q.w && a.q.v < 100 && b.q.v >= 10 * Math.max(1, a.q.v) && a.q.v > 0) { q = nm + ' ' + a.txt; no(x.n, 'AMBIGUOUS', 'Is ' + _q(q) + ' the name? Then put it in quote marks: "' + q.replace(/"/g, '""').slice(0, 60) + '" ' + b.txt + '. For a top and a base write: ' + _q(nm, 30) + ' ' + a.txt + ' to ' + b.txt + '.'); return; }
                if (!delim && !b.to && (b.q.w || unit0 || a.q.w || b.q.v > a.q.v) && b.q.v > a.q.v) { no(x.n, 'AMBIGUOUS', 'What are the two numbers of ' + _q(nm) + '? For a top and a base write: ' + nm.slice(0, 40).replace(/"/g, '') + ' ' + a.txt + ' to ' + b.txt + '.'); return; }
            } else if (!delim && !x.quoted && !a.before && !a.at && !a.q.w && a.q.v > 0 && a.q.v < 100 && a.q.v === Math.floor(a.q.v)) { no(x.n, 'AMBIGUOUS', 'Is ' + a.txt + ' the depth of ' + _q(nm) + ', or a part of its name? Write the depth with its unit, for example ' + a.txt + (_metric(env) ? ' m' : ' ft') + '.'); return; }
            if (!x.quoted && !delim && _nameAsk(nm, 'layer')) { no(x.n, 'AMBIGUOUS', 'Is ' + _q(nm) + ' the whole name? If it is, put it in quote marks.'); return; }
            if (delim && _nameAsk(nm, 'name')) { no(x.n, 'AMBIGUOUS', 'Is ' + _q(nm) + ' the whole name? It holds a depth. ' + _topHow(env)); return; }
            _topAdd(out, no, x.n, nm, a.q, b ? b.q : null, x.rock, tv, env, !!b && !b.to);
        });
    }
    // one line with spaces: the name (in quote marks it is taken as it stands), its depths, the words between them, a rock at the end
    function _topLine(l, x, mark) {
        var m = /^("(?:[^"]|"")*")\s*(.*)$/.exec(l), w, i, link = false, range, q, grp = [];
        if (m) { x.name = _unq(m[1]); x.quoted = true; l = m[2]; }
        l = l.replace(/^\s*[,:;=]\s*/, '').replace(/(\d)\s*(?:-|\u2013)\s*(?=\d)/g, '$1 - ');
        var gm = x.quoted ? null : /[^\d\s.,(-]\S*\s+(?:(?:at|from|@)\s+)?\(?(\d{1,3}(?: \d{3})+)(?![\d\/])(\s*(?:m|ft|feet|metres?|meters?)(?=\s|$|[),;-]))?/i.exec(l);
        if (gm) { x.group = gm[1]; x.line = l; x.groupU = gm[2] || ''; }
        w = l.split(' ').filter(Boolean);
        for (i = 0; i < w.length; i++) {
            var t = w[i].replace(/^[,:;=(]+|[,:;=)]+$/g, ''), lw = t.toLowerCase();
            if (!t) continue;
            q = _topNum(t, mark.dc);
            if (q && !(q.bad === 'unit' && /^\d{1,2}[a-z]/i.test(t))) {
                // the unit and the way of measuring behind the number
                while (i + 1 < w.length && !q.bad) { var nx = w[i + 1].replace(/[,:;)]+$/, ''), q2 = /^(?:m|ft|feet|foot|metres?|meters?|mtrs?|km|'|md|tvd|tvdss|mmd|mtvd|ftmd|fttvd|mrkb|ftrkb|rkb)$/i.test(nx) ? _topNum(q.v + ' ' + (q.w ? q.w.unit + ' ' : '') + nx, false) : null; if (!q2 || q2.bad || (q.w && /^(?:m|ft|feet|foot|metres?|meters?|mtrs?|km|')$/i.test(nx))) break; q.w = q2.w || q.w; q.ref = q2.ref || q.ref; i++; }
                x.t.push({ q: q, txt: t + (q.w && !/[a-z']/i.test(t) ? ' ' + q.w.unit : ''), before: !x.quoted && !grp.length, to: link === 'to' && x.t.length > 0, at: link === 'at' }); link = false; continue;
            }
            if (/^(?:at|from|@|top)$/.test(lw) && /^[@\d]/.test(String(w[i + 1] || '').replace(/^[,:;=(]+/, '')) && (grp.length || x.name)) { link = 'at'; continue; }
            if (/^(?:to|-|\u2013|base|bottom|through|until|and)$/.test(lw) && x.t.length && (x.name || grp.length) && /^\d/.test(w[i + 1] || '') || /^(?:base|bottom)$/.test(lw) && x.t.length && /^(?:at|from)$/i.test(w[i + 1] || '') && /^\d/.test(w[i + 2] || '')) { link = 'to'; if (!/^\d/.test(w[i + 1])) i++; continue; }
            if (/^(?:at|from|@|to|-|\u2013)$/.test(lw)) { if (/^(?:to|-|\u2013)$/.test(lw) && !x.t.length && !(lw !== 'to' && (grp.length || x.name) && /^\d/.test(w[i + 1] || ''))) grp.push(t); else link = 'at'; continue; }
            // the words behind a number in front are the name when more numbers follow
            if (x.t.length && !(x.t[0].before && w.slice(i + 1).some(function (z) { return /^[(]?\d/.test(z); }))) x.after = (x.after || []).concat([t]); else grp.push(w[i].replace(/^[,:;=]+|[,:;=]+$/g, ''));      // a word in brackets keeps them: "Chalk (limestone)"
        }
        if ((grp.join(' ').match(/\(/g) || []).length !== (grp.join(' ').match(/\)/g) || []).length) grp = grp.map(function (g) { return g.replace(/[()]/g, ''); }).filter(Boolean);
        if (x.after) {      // words after the depth: a rock, or the name when none stood before it
            var r = null, a = x.after;
            for (i = 0; i < a.length && !r; i++) { r = _rock(a.slice(i).join(' ')); if (r) { if (!i && !grp.length && !x.quoted) { grp = a; a = []; } else { x.rock = r; a = a.slice(0, i); } } }
            if (a.length && (grp.length || x.quoted)) x.odd = a.join(' '); else grp = grp.concat(a);
            delete x.after;
        }
        if (!x.quoted) x.name = grp.join(' '); else if (grp.length) x.name += ' ' + grp.join(' ');
    }
    // measured joint lengths: a list (new lines, tabs, ";", spaces, or ", " with a decimal point); a numbered list or a cumulative column is
    // recognised and left out; a typed unit (on a value, at the end, or in a heading) is honoured; no unit = the display unit, said
    function readJoints(text, env) {
        env = _isObj(env) ? env : {};
        var F = _F(), out = { ok: false, lens_ft: [], count: 0, total_ft: 0, issues: [], assumed: null, decimalComma: false, notes: [], doubts: [], reading: [] };
        if (!F) { out.issues.push({ at: 0, code: 'UNKNOWN_VERB', text: 'The reader is not ready yet.' }); return out; }
        var t = String(text == null ? '' : text).replace(/^\ufeff/, '').trim();
        if (t === '') { out.issues.push({ at: 0, code: 'EMPTY', text: 'Give the joint lengths, for example: 9.45, 9.52, 9.48 m.' }); return out; }
        var lines = _splitLines(t), hdrUnit = null, hdrSrc = '', hdrWord = '', i, sum = 0;
        // titles above the heading go, and their unit counts; "Jt 1", "2)" in front of a length numbers it; a line that adds up the others is no joint (type3-11)
        var ttl = [], cut; while (lines.length > 2 && _isTitle(lines[0]) && _isTitle(lines[1])) ttl.push(lines.shift());
        if (lines.length > 1 && /\d/.test(lines[0]) && _isTitle(lines[0])) ttl.push(lines.shift());
        // titles with a number in them ("Rev 2, 14/03/2026") above a heading that names the length
        for (i = 1; i < Math.min(lines.length - 1, 6); i++) if ((/\b(?:length|len|lgth|tally)\b/i.test(lines[i]) || (/\b(?:feet|ft)\b/i.test(lines[i]) && /\binch(?:es)?\b/i.test(lines[i]))) && !/\d/.test(lines[i]) && lines.slice(0, i).every(function (l) { return _above(l) && /[a-z]{3}/i.test(l); })) { ttl = ttl.concat(lines.splice(0, i)); break; }
        if (lines.length > 1) {
            cut = lines.filter(function (l) { return !SUM_ROW.test(_norm(l.replace(/[\t;|]+/g, ' '))); }); sum = lines.length - cut.length; if (cut.length) lines = cut; else sum = 0;
            lines = lines.map(function (l) { return l.replace(/^\s*(?:(?:jt|jnt|joint|no)\b\.?\s*(?:no\.?\s*)?#?\s*\d{1,4}\s*[:.)-]?|\(?\d{1,4}\)|\d{1,4}\.(?=\s)|#\s*\d{1,4}[:.)]?)[\s;]+(?=[\d.,])/i, ''); });
        }
        // a list in a typed line has nobody who is asked: every length in feet and inches is refused there, also a certain one (docs/V62-PLAN.md 7.2)
        if (env.typed) for (i = 0; i < lines.length; i++) { var ty = _feetIn(lines[i], true); if (ty) { out.issues.push({ at: i + 1, code: 'BAD_UNIT', text: _clip(ty) }); return out; } }
        // feet and inches: their values stand in FV, and a mark with their number in the text, so nothing below takes them for something else (docs/V62-PLAN.md 7.2)
        var FV = [], dc0 = typeof env.dc === 'boolean' ? env.dc : F.dc(), fiHead = '', fiStop = function (n, t) { out.issues.push({ at: n, code: 'BAD_UNIT', text: _clip(t) }); out.doubts = []; return out; };
        if (sum) out.notes.push(sum === 1 ? 'A line with a total was left out.' : sum + ' lines with totals were left out.');
        ttl = ttl.length ? _titleUnit(ttl) : null; if (ttl && ttl.two) { out.issues.push({ at: 0, code: 'BAD_UNIT', text: 'The lines above the lengths name metres and feet. Write one unit.' }); return out; }
        // a table with headings: the lengths are the column whose heading says so, whatever stands beside it
        var tbl = null;
        if (lines.length > 1 && !/\d/.test(lines[0].replace(/[(\[][^)\]]*[)\]]/g, ''))) {
            var b0 = _bars(lines); if (b0.bad) { out.issues.push({ at: b0.bad.at + 1, code: 'AMBIGUOUS', text: _clip(_barBad(b0.bad)) }); return out; }
            var dl = b0 !== lines ? 'tab' : _delim(lines, dc0), cl = b0.map(function (l) { return _cells(l, dl); });
            if (dl === 'space' && cl.some(function (r) { return r.length !== cl[0].length; })) { var al = _aligned(lines); cl = al.rows || [[lines[0]]]; }
            // "Tally length, ft" over one column with a decimal comma: the comma of the heading parts no cells
            if (cl[0].length === 2 && /,/.test(lines[0]) && !/[\t;|]/.test(lines[0]) && (_unitCell(cl[0][1]) || {}).unit) cl = [[lines[0]]];
            if (cl[0].length > 1) {
                // a tab at the end of the rows makes one cell more than there are headings: an empty one goes, a filled one is a column without a heading, and is asked about
                var hw = cl[0].length, wide = cl.reduce(function (m, r) { var n = r.length; while (n > hw && r[n - 1] === '') n--; return Math.max(m, n); }, 0); cl = cl.map(function (r) { r = r.slice(0, wide); while (r.length < wide) r.push(''); return r; });
                // Feet | Inches, when no other column gives the length
                var w0 = cl[0].map(_hdr), pr = w0.some(function (h) { return h.key === 'len'; }) ? null : _fiPairAt(w0, function (k) { return !w0[k].key; });
                if (pr) {
                    var ca = cl.slice(1).map(function (r) { return r[pr[0]] || ''; }), cb = cl.slice(1).map(function (r) { return r[pr[1]] || ''; }), P2 = _ftInPair(ca, cb, dc0); if (P2.bad !== undefined) return fiStop(P2.bad + 2, _fiPairBad(cl[0][pr[0]], cl[0][pr[1]], ca[P2.bad], cb[P2.bad]));
                    _fiPairAsk(out, [[cl[0][pr[0]], cl[0][pr[1]], 'length', ca, cb, P2]]);
                    cl = cl.map(function (r, q) { r = r.slice(); r[pr[0]] = q ? (P2[q - 1] === null ? '' : '\ue000' + (FV.push(P2[q - 1]) - 1)) : 'Length (ft)'; r.splice(pr[1], 1); return r; }); hw--;
                }
                tbl = cl.slice(1); var jh = cl[0].map(function (x, j) { var h = _hdr(_fiHead(x) ? _fiClean(x) : x); if (_fiHead(x)) h.src = x; if (!h.key && KNOWN_REST.test(h.words)) h.key = 'skip'; if (/^(?:joint|jt|jnt|no|nr|number|#)?(?: ?(?:no|nr|number|#))?$/.test(h.words) && h.key !== 'len') h.key = 'no'; if (h.key === 'len' && /total/.test(h.words) && !/total/.test(cl[0].join(' ').replace(x, ''))) h.weak = true; return h; }), lh = jh.filter(function (h) { return h.key === 'len'; });
                out.reading = _readingOf(jh, tbl.map(function (r) { return r.map(function (x) { var k = /^\ue000(\d+)$/.exec(x); return k ? _fiNum(FV[+k[1]]) + ' ft' : x; }); }), function (h) { return h === lh[0] || h.key === 'no'; });
                if (lh.length !== 1) { out.issues.push({ at: 1, code: 'AMBIGUOUS', text: _clip((lh.length ? 'Two columns could be the joint lengths' : 'No heading names the joint lengths') + _seen(jh) + '. Head one column Length (' + (_metric(env) ? 'm' : 'ft') + '), or paste the lengths only.') }); return out; }
                var lj = jh.indexOf(lh[0]), JF = function (h) { var c = out.reading[jh.indexOf(h)].first; return /^[-\u2013\u2014]*$/.test(c) ? '' : c; },
                    // words beside a joint can say that it was not run: any column that is left out, and is not one of the known ones, is asked about
                    odd = jh.filter(function (h, j) { return h !== lh[0] && JF(h) !== '' && (j >= hw || !h.key || h.key === 'note' || (h.key === 'skip' && /^(?:run|status|state|condition|joints on deck)$/.test(h.words))); }), nrJ = null;
                tbl.forEach(function (r, q) { r.forEach(function (x, j) { var m = j === lj ? null : NOT_RUN.exec(x); if (m && !nrJ) nrJ = [q + 1, x]; }); });
                if (jh.length > 1) out.notes.push(_clip('The lengths are the column ' + _q(lh[0].src) + '. Left out: ' + jh.filter(function (h) { return h !== lh[0]; }).map(function (h) { return _q(h.src || 'a column without a heading', 24); }).join(', ') + '.'));
                // a line whose number is a word: an average or a longest one is no joint, any other word is asked
                var gone = [], word = null; var AVG = /^\W*(?:avg|aver(?:age)?|mean|median|max(?:imum)?|min(?:imum)?|longest|shortest|std(?:\s?dev)?|deviation|range|sum|total)\b/i, AVG1 = /^\W*(?:avg|average|mean|median|max(?:imum)?|min(?:imum)?|longest|shortest|std(?:\s?dev)?|deviation|range|sum|(?:sub|grand)?[\s-]*total)(?:\s+(?:of\s+.*|joint|joints|jts?|length|len|joint length|m|ft))?\W*$/i, JTW = /^\W*(?:(?:(?:pup|blast|marker|landing|tubing|tbg|casing|csg|liner|drill ?pipe|pipe|single|perforated|short|long)\s*)*(?:joints?|jts?|jnts?|pups?|pipe|tubing|tbg|casing|csg|liner|no|nr)?\.?\s*(?:no\.?\s*)?#?\s*[a-z]?-?\d*\s*[a-z]?|[a-z]?[-\s]?\d+[-\s]?[a-z]?)\W*$/i;
                // the word counts where the joint number or the name stands (or in the first cell, when no column is known for that): "Range 2" or "Min wall" in a remark is a word about a joint
                var nj = jh.map(function (h, j) { return j !== lj && /^(?:no|name)$/.test(h.key || '') ? j : -1; }).filter(function (j) { return j !== -1; }), avQ = null; if (!nj.length && lj !== 0 && jh[0].key !== 'note' && !/\b(?:run|status|state|condition|remarks?|comments?|notes?|wear|wall|range)\b/.test(jh[0].words)) nj = [0];
                tbl = tbl.filter(function (r, q) {
                    var lab = nj.map(function (j) { return String(r[j] || '').trim(); }).filter(Boolean), av = lab.filter(function (x) { return AVG.test(x); })[0];
                    // the word alone ("Avg", "Max length") is a value of the list; with more behind it ("Range 2", "Max OD pup") it can be a joint: counted and asked
                    if (av && !lab.some(function (x) { return /\d/.test(x) && JTW.test(x); })) { if (AVG1.test(av)) { gone.push(av); return false; } word = word || [q + 1, av]; }
                    // "Average" alone in another column of a line that has no joint number: a joint, or a value of the list? Asked
                    if (!av && !avQ && !lab.length) r.forEach(function (x, j) { if (!avQ && j !== lj && AVG1.test(x)) avQ = [q + 1, x]; });
                    r.forEach(function (x, j) { if (!word && j !== lj && /^(?:no|name)$/.test(jh[j].key || '') && /[a-z]{2}/i.test(x) && !_unitCell(x) && !JTW.test(x)) word = [q + 1, x]; });
                    return true;
                });
                if (gone.length) out.notes.push(_clip((gone.length === 1 ? 'The line ' : 'The lines ') + gone.slice(0, 5).map(function (x) { return _q(x, 20); }).join(', ') + (gone.length === 1 ? ' was' : ' were') + ' left out: ' + (gone.length === 1 ? 'it is' : 'they are') + ' no joint.'));
                if (avQ) _doubt(out, 'avg', 'Line ' + avQ[0] + ' says ' + _q(avQ[1], 40) + ' and has no joint number. It is counted as a joint. Take the line out when it only gives a value of the whole list.', 'line ' + avQ[0] + ' is a joint of this run');
                if (word && !(nrJ && nrJ[1] === word[1])) _doubt(out, 'word', 'Line ' + word[0] + ' says ' + _q(word[1], 40) + ' where the joint number stands, and it is counted as a joint. Take out the lines that are no joints of this run.', _q(word[1], 24) + ' is a joint of this run');
                jh.forEach(function (h, j) { var bn = h.key === 'no' && !/\b(?:jt|jnt|joint)\b/.test(h.words) ? _bareNos(tbl.map(function (r) { return /[a-z]/i.test(r[j] || '') && !JT_COUNT.test(r[j]) ? '' : r[j]; }), null, true) : null; if (bn) _doubt(out, 'no' + j, 'The column ' + _q(h.src, 30) + ' holds ' + bn.filter(Boolean).map(function (x) { return _q(x, 12); }).join(' and ') + ', and each line is counted as one joint. If it says how many joints there are, write each joint on its own line.', 'each line is one joint'); });
                if (nrJ) _doubt(out, 'notrun', 'Line ' + nrJ[0] + ' says ' + _q(nrJ[1], 40) + ', and its joint is counted. Take out the lines of joints that are not in the well.', 'every joint is in the well');
                odd.slice(0, 3).forEach(function (h, k) { _doubt(out, 'cols' + (k || ''), 'The column ' + (h.src ? _q(h.src) : jh.indexOf(h) + 1 + ' (no heading)') + ' was left out. It holds, for example, ' + _q(JF(h), 30) + '.' + (gone.length || sum ? '' : ' Every joint of the list is counted.'), 'the column ' + (h.src ? _q(h.src, 30) : jh.indexOf(h) + 1) + ' is not needed'); });
                var said = _fiHead(lh[0].src) || (tbl.length > 0 && !/\d/.test(tbl[0][lj] || '') && _fiHead(tbl[0][lj])); fiHead = said ? 'ftin' : fiHead;
                lines = [lh[0].src].concat(tbl.map(function (r) { return r[lj] || ''; }).filter(function (x) { return x !== '' && !/^[-\u2013\u2014]+$/.test(x); }));
                if (lines.length > 1 && !/\d/.test(lines[1])) { var ju = _unitCell(lines[1]); if (ju && ju.unit) { lines = [lines[0] + (lh[0].unit ? '' : ' (' + ju.unit.unit + ')')].concat(lines.slice(2)); } }
                if (tbl.length && lines.length - 1 < tbl.filter(function (r) { return r.some(function (x) { return /\d/.test(x); }); }).length) { out.issues.push({ at: 1, code: 'BAD_NUMBER', text: 'Some lines have no length under ' + _q(lh[0].src) + '.' }); return out; }
            }
        }
        if (lines.length > 1 && !/\d/.test(lines[0])) {
            var hs = lines[0].split(/[\t;]+/).map(_hdr), hb = hs.filter(function (h) { return h.bad || (h.left && !h.unit) || (h.unit && _asLen(h.unit).cat !== 'length'); })[0], hu = hs.filter(function (h) { return h.unit && _asLen(h.unit).cat === 'length'; })[0];
            if (hu) { hdrUnit = _asLen(hu.unit); hdrSrc = hu.src; }
            hdrWord = hdrSrc || (hs.filter(function (h) { return h.key === 'len'; })[0] || {}).src || '';
            if (hu && ttl && ttl.unit && ttl.unit.unit !== hdrUnit.unit) { var tuJ = 'The lines above the headings say ' + _unitName(ttl.unit.unit) + ', and the heading says ' + _unitName(hdrUnit.unit) + ': ' + _unitName(hdrUnit.unit) + ' are used.'; out.notes.push(tuJ); _doubt(out, 'ttlU', tuJ, 'lengths are in ' + _unitName(hdrUnit.unit)); }
            if (!hu && hb) { out.issues.push({ at: 0, code: 'BAD_UNIT', text: _q(hb.src) + ': this unit is not one of a length. Give the joint lengths in ' + _mft(env) + '.' }); return out; }
            fiHead = fiHead || (_fiHead(lines[0]) ? 'ftin' : ''); lines = lines.slice(1);
        }
        // the parts of each line: cells, or lengths behind a tab, a semicolon or a comma and a space
        var pts = [], hj = fiHead || (hdrUnit ? (hdrUnit.unit === 'ft' ? 'ft' : 'other') : (ttl && ttl.unit ? (ttl.unit.unit === 'ft' ? 'ft' : 'title') : ''));
        lines.forEach(function (l, q) { l.split(/([\t;]+|,\s+)/).forEach(function (x, k) { if (!(k % 2)) pts.push({ q: q, k: k, x: x }); }); });
        var FC = env.typed ? { c: [], n: 0, bad: null } : _ftInCol(pts.map(function (p) { return p.x; }), hj, hdrSrc, dc0, !tbl); if (FC.bad) return fiStop(pts[FC.bad.i].q + 1, FC.bad.t);
        for (i = 0; i < pts.length; i++) if (!FC.c[i] && _feetIn(pts[i].x, true)) return fiStop(pts[i].q + 1, _fiParted(pts[i].x, true));
        if (FC.n) {
            _fiAsk(out, [[FC, pts.map(function (p) { return p.x; }), hdrSrc]]);
            lines = lines.map(function (l, q) { return l.split(/([\t;]+|,\s+)/).map(function (x, k) { var i2 = k % 2 ? -1 : pts.map(function (p) { return p.q === q && p.k === k; }).indexOf(true); return i2 >= 0 && FC.c[i2] ? '\ue000' + (FV.push(FC.c[i2].v) - 1) : x; }).join(''); });
        }
        var rawNums = (lines.join(' ').replace(/\ue000\d+/g, ' ').match(/\d[\d.,]*/g) || []);
        var mark = _decimalMark(rawNums, env);
        // no joint is 9,450 long: with three decimals behind it the comma is the decimal mark (type3-12)
        if (mark.how === 'ambiguous' && !mark.dc && rawNums.length && rawNums.every(function (x) { return /^\d{1,2},\d{3}$/.test(x); })) { mark = { dc: true, how: 'joint' }; out.notes.push('Numbers such as ' + rawNums[0] + ' were read with a decimal comma.'); }
        out.decimalComma = mark.dc;
        if (/^(?:ambiguous|mixed|joint)$/.test(mark.how)) _doubt(out, 'dc', out.notes.filter(function (x) { return /decimal comma/.test(x); })[0] || 'Numbers such as ' + (rawNums[0] || '') + ' were read with a decimal ' + (mark.dc ? 'comma.' : 'point.'), 'the numbers have a decimal ' + (mark.dc ? 'comma' : 'point'));
        var tail = /\s(m|ft|feet|metres?|meters?|mtrs?)\s*$/i.exec(' ' + t), tailUnit = tail ? F.unitWord(tail[1]) : null;
        // each line → its numbers
        var rows = lines.map(function (l) {
            // a unit behind a number stays with it: "9.610 m" is one length, and the next line may say feet
            var s = l.replace(/(\d)\s+(m|ft|feet|metres?|meters?|mtrs?)(?=$|[\s,;])/ig, '$1$2').replace(/\s(m|ft|feet|metres?|meters?|mtrs?)\s*$/i, ' ').trim(), parts = s.split(mark.dc ? /[\t;]+|\s+/ : /[\t;]+|,\s+|\s+/).filter(Boolean), nums = [];
            parts.forEach(function (p) {
                var fv = /^\ue000(\d+),?$/.exec(p); if (fv) { nums.push({ v: FV[+fv[1]], w: F.unitWord('ft'), fi: true }); return; }
                var mm = /^([-+\u2212]?(?:\d|[.,]\d)[\d.,]*)\s*([a-z']+)?$/i.exec(p.replace(/,$/, ''));
                if (!mm) { nums.push({ bad: p }); return; }
                var v = _cellNum(mm[1], mark.dc), w = mm[2] ? F.unitWord(mm[2]) : null;
                if (!_fin(v)) { nums.push({ bad: p }); return; }
                if (mm[2] && (!w || w.cat !== 'length')) { nums.push({ badUnit: mm[2] }); return; }
                nums.push({ v: v, w: w, t: mm[1] });
            });
            return nums;
        });
        var flat = [];
        for (i = 0; i < rows.length; i++) {
            var r = rows[i];
            for (var j = 0; j < r.length; j++) {
                if (r[j].bad) { out.issues.push({ at: i + 1, code: 'BAD_NUMBER', text: _q(r[j].bad) + ' is not a length' + _markHintFor(r[j].bad, mark.dc) }); return out; }
                if (r[j].badUnit) { out.issues.push({ at: i + 1, code: 'BAD_UNIT', text: _q(r[j].badUnit) + ' is not a length unit.' }); return out; }
            }
        }
        // a table of several numbers per line: a numbered first column (1, 2, 3 …) and a cumulative column are left out
        var multi = rows.length > 1 && rows.every(function (r) { return r.length === rows[0].length; }) && rows[0].length > 1;
        if (multi) {
            var w = rows[0].length, keep = [];
            for (var c = 0; c < w; c++) {
                var col = rows.map(function (r) { return r[c].v; });
                if (col.every(function (v, k) { return v === k + 1; })) continue;
                keep.push(c);
            }
            if (keep.length === 2) {
                var a = rows.map(function (r) { return r[keep[0]].v; }), b = rows.map(function (r) { return r[keep[1]].v; }), s1 = 0, cumB = true, cumA = true, s2 = 0;
                for (var k = 0; k < a.length; k++) { s1 += a[k]; s2 += b[k]; if (Math.abs(s1 - b[k]) > 0.011) cumB = false; if (Math.abs(s2 - a[k]) > 0.011) cumA = false; }
                if (cumB) keep = [keep[0]]; else if (cumA) keep = [keep[1]];
            }
            if (keep.length !== 1) { out.issues.push({ at: 1, code: 'AMBIGUOUS', text: 'Each line has ' + w + ' numbers: give one length per line (a numbered list and a cumulative column are fine).' }); return out; }
            flat = rows.map(function (r) { return r[keep[0]]; });
            if (w > 1) { out.notes.push('A numbered list or a cumulative column was left out.'); _doubt(out, 'cols', 'There are no headings: the lengths are taken from column ' + (keep[0] + 1) + ', the other numbers are a line number or a running total.', 'column ' + (keep[0] + 1) + ' gives the lengths'); }
        } else rows.forEach(function (r) { r.forEach(function (x) { flat.push(x); }); });
        // a last number that is the sum of all the others is their total, whatever stands beside it
        if (flat.length > 3) { var rest = 0; for (i = 0; i < flat.length - 1; i++) rest += flat[i].v; if (Math.abs(rest - flat[flat.length - 1].v) < 0.0051 * flat.length) { flat.pop(); out.notes.push('The last number is the sum of the others: it was left out.'); } }
        var unitFor = null, beside = false;
        flat.forEach(function (x) { if (x.w && !x.fi && !unitFor) unitFor = x.w; });
        var two9 = flat.filter(function (x) { return x.w; }).map(function (x) { return x.w.unit; });
        if (two9.length && two9.length < flat.length && two9.some(function (u) { return u !== two9[0]; })) { out.issues.push({ at: 1, code: 'BAD_UNIT', text: 'Some lengths are in metres, some in feet, and some have no unit. Write the unit behind each length.' }); return out; }
        unitFor = unitFor || tailUnit || hdrUnit || (ttl ? ttl.unit : null);
        // a number beside feet and inches is in feet when nothing gives its unit: asked on a page in metres
        if (!unitFor && FV.length && !env.unitSet) { unitFor = F.unitWord('ft'); beside = true; }
        if (FV.length && unitFor && unitFor.unit === 'ft') _fiPlain(out, flat.filter(function (x) { return !x.fi && !x.w; }).map(function (x) { return { j: 0, t: x.t, v: x.v, src: hdrWord, met: beside && _metric(env) }; }), 'lengths');
        var given = !!unitFor;
        if (!unitFor) { unitFor = F.unitWord(_metric(env) ? 'm' : 'ft'); if (!env.unitSet) out.assumed = unitFor.unit; }
        flat.forEach(function (x, k) {
            var ft = (x.w || unitFor).toCanon(x.v);
            if (!(ft > 0)) { out.issues.push({ at: k + 1, code: 'OUT_OF_RANGE', text: 'Joint ' + (k + 1) + ' is not longer than 0.' }); return; }
            out.lens_ft.push(ft); out.total_ft += ft;
        });
        if (out.lens_ft.length > 2000) { out.issues.push({ at: 0, code: 'OUT_OF_RANGE', text: 'A run holds up to 2000 measured joints.' }); }
        if (out.lens_ft.length >= 3) {
            var sorted = out.lens_ft.slice().sort(function (p, q) { return p - q; }), med = sorted[Math.floor(sorted.length / 2)];
            out.lens_ft.forEach(function (x, k) { if (x > 3 * med || x < med / 3) out.notes.push('Joint ' + (k + 1) + ' (' + _view(env).len(x) + ') is far from the others (' + _view(env).len(med) + '): check it.'); });
        }
        if (out.assumed) { out.notes.push('No unit was given: the lengths are read in ' + _unitName(out.assumed) + '.'); _doubt(out, 'unit', out.notes[out.notes.length - 1], 'lengths are in ' + _unitName(out.assumed)); }
        var oddJ = out.lens_ft.filter(function (x) { return x < 5 || x > 55; });
        if (oddJ.length) _doubt(out, 'sane', 'A joint is ' + _view(env).len(5) + ' to ' + _view(env).len(55) + ' long, and ' + (oddJ.length === 1 ? 'one of these is ' : oddJ.length + ' of these are not, for example ') + _view(env).len(oddJ[0]) + '. Check the unit and the decimal mark.', 'the lengths are right');
        if (given && !(beside && _metric(env)) && flat.every(function (x) { return (x.w || unitFor).unit === 'ft'; })) _metreFt(out, env, flat.filter(function (x) { return !x.fi; }).map(function (x) { return x.v; }), hdrWord ? 'under ' + _q(hdrWord, 30) : '', hdrSrc && hdrUnit ? 'heading' : (flat.every(function (x) { return x.w; }) || tailUnit ? 'numbers' : ''), FV.length ? 'cells' : 'list', FV.length > 0);
        out.count = out.lens_ft.length;
        out.ok = out.issues.length === 0 && out.count > 0;
        return out;
    }
    function _markHintFor(t, dc) { return (dc ? /\.\d/.test(t) && !/,/.test(t) : /,\d/.test(t) && !/\./.test(t)) ? ' (the block is read with a decimal ' + (dc ? 'comma' : 'point') + ').' : '.'; }

    // phrases that run on both example wells (their tubing reaches below 2,300 m), written in metres so they read in either unit system
    var EXAMPLES = ['tubing 3-1/2" to 3000 m', 'packer at 2200 m', 'add landing nipple at 2250 m', 'sliding sleeve at 2100 m and 2150 m', 'nipple 30 m above the packer',
                    'move row 2 to 100 m', 'delete row 4', 'perforate 3100 to 3120 m 6 spf', 'undo'];
    var HELP = [
        { title: 'Add equipment', lines: ['Name the item and its depth: packer at 2500 m', 'A verb is optional: add, insert, place, put, set or run',
                                          'When one of its kind is in the string already, put, set, place and install ask: another one, or move the one that is there. Add always adds one', 'Several depths at once: sliding sleeve at 2400 m and 2420 m',
                                          'A size may follow the name: packer 9-5/8" at 2500 m', 'Against another row or depth: nipple 30 m above the packer; packer 30 m above the top perforation',
                                          'Right next to it: landing nipple below the packer', 'Fields after a comma: packer at 2500 m, rating 34500 kPa, length 2 m'] },
        { title: 'Strings', lines: ['Start or lengthen the tubing: tubing 3-1/2" to 3000 m', 'A second size makes a tapered string: tubing 2-7/8" to 3200 m',
                                    'Keep the packer and lengthen the pipe below it: tail to 3100 m', 'Casing: 9-5/8" L80 casing to 2600 m in 12-1/4" hole',
                                    'A liner: 7" liner from 2500 m to 3200 m', 'Move a shoe or a liner top: 9-5/8" casing shoe at 2650 m; liner top at 2450 m', 'Open hole and total depth: open hole 6" to 3300 m; td 3300 m', 'cement top 1800 m on production casing',
                                    'A dual completion: long string 3-1/2" to 2500 m; short string 2-3/8" to 2300 m', 'Pipe below the bottom: add 3 joints of 9.6 m; add 30 m of tubing; add joints 9.45, 9.52 m'] },
        { title: 'Depths in the well', lines: ['perforate 3050 to 3080 m 6 spf 60 deg', 'formation Example sand at 3040 m sandstone', 'bridge plug at 3100 m; pbtd 3170 m; sand fill from 3150 to 3170 m',
                                               'Change them: move the bridge plug to 3105 m; change perforation 1 to 3055-3085 m; delete perforation 2', 'mark Liner top at 2500 m', 'control line to the subsurface valve; cable to row 8 on the right'] },
        { title: 'Rows', lines: ['delete row 4; delete rows 2-4; delete the packer at 2500 m', 'move row 2 to 100 m; move the packer 10 m down; raise the packer 10 m; move row 3 up', 'replace the packer with a retrievable packer', 'duplicate the packer; select the nipple, row 5; rename the packer to Upper packer',
                                 'set length of row 2 to 9.6 m, or select a row and type: length 9.6 m', 'Other fields: od, id, weight, grade, connection, rating, seal bore, serial, note, name, state, barrier',
                                 'open the sliding sleeve; close row 4; group rows 6-8 as tail', 'The row numbers are those of the Tally; "the second packer" or "packer 2" picks one of several'] },
        { title: 'References', lines: ['row 3, row 2 of string 2, the packer, the lower packer, PKR1', 'the packers, all nipples, every mandrel: every match (a single name that matches several asks which)', 'top, bottom, td, pbtd, the 7" shoe, the liner top', 'the top perforation, the bottom perforation, top of Example sand, mark Liner top'] },
        { title: 'Well data and view', lines: ['datum rkb 25 m; ground level 12 m; water depth 350 m', 'title, drawing no, drawn by, checked by, approved by, status', 'labels off; second line size; shoes off; scale true; theme paper; keep depths off', 'true view; simple view; plan view off',
                                               'paper a3 landscape; sample a1; layout land4; template natflow to 3000 m; new schematic'] },
        { title: 'Several commands', lines: ['One per line, or separated by a semicolon or the word then', 'Nothing is applied unless every line can be read', 'A line that starts with # is a note to yourself', 'Text with a comma or a semicolon goes in quotes: note "check, then run"'] },
        { title: 'Numbers and units', lines: ['A depth without a unit is read in the unit of the page, and the preview says so', 'Units may be glued to the number: 2500m', 'True vertical depth through the survey: packer at 2100 m tvd',
                                              'Sizes: 9-5/8, 9 5/8", 9.625" or 244.5 mm; a bare number that is a pipe size is read in inches'] },
        { title: 'Undo', lines: ['undo', 'redo'] }
    ];

    var HELP_INNER = { title: 'A string inside the tubing', lines: ['A velocity string from its hang-off to its end: velocity string 1.9" from 100 m to 2100 m', 'From the wellhead: velocity string 1.9" from the wellhead to 2100 m',
                                                                          'Coiled tubing for a job: coiled tubing 50 mm from the wellhead to 2100 m, id 40 mm; to leave it in the well start the line with hang',
                                                                          'In another string: velocity string 1.9" inside the short string from 150 m to 2100 m', 'After a comma: hang sealed, hang open or hang none, id 40 mm, grade L80, name Siphon',
                                                                          'Change it: velocity string to 2200 m, velocity string from 120 m, set velocity string top to 120 m', 'Rows on it: nipple on the velocity string at 1500 m', 'Take it out: pull the velocity string'] };
    var HELP_INJ = ['An injection string: capillary string 1/4 x 0.049 in inside the tubing to 2100 m, valve 10300 kPa, name DHCI', 'The size of a line strapped outside: capillary line 3/8 in to row 5, id 0.277 in, valve 10300 kPa'];
    var NS = G.WTS_schem_cmd = G.WTS_schem_cmd || {};
    NS.parse = parse; NS.plan = plan; NS.describe = describe; NS.complete = complete; NS.readTable = readTable; NS.readTops = readTops; NS.readJoints = readJoints;
    NS.titleUnit = _titleUnit; NS.unitCell = _unitCell;      // the unit that a line above the headings gives; a cell that holds only a unit
    NS.kit = { bars: _bars, barBad: _barBad, bareNumbers: _bareNos, factor: HEAD_FACTOR, notRun: NOT_RUN, feetIn: _feetIn, above: _above, spans: _spans, aligned: _aligned, known: KNOWN_REST, doubt: _doubt, readingOf: _readingOf,      // the shared parts of the table readers, for the survey table of the page
        // 6.2 (docs/V62-PLAN.md section 5): and for the casing programme, 49-calc-schem-prog.js. splitLines(text) → lines; delim(lines, comma) and cells(line, delim);
        // decimalMark(cells, env) → {dc, how}; num(cell, dc) → number | NaN; unitOf(word) → unit | null; asLen(unit); mark(col, from, unit) notes the unit of a column
        splitLines: _splitLines, delim: _delim, cells: _cells, isTitle: _isTitle, decimalMark: _decimalMark, num: _cellNum, unitOf: _unitOf, asLen: _asLen, mark: _mark, clip: _clip, q: _q, norm: _norm, unitName: _unitName,
        // sizes: size(text, env, slot) reads a typed size ({in, how} or an error); a size cell is nameNums(cell, dc) + parseSize, or a bare number put on a listed size with
        // near(listed().od | listed().id, inches), nearMm(mm) and snap64(inches)
        size: _size, nameNums: _nameNums, listed: _listed, near: _near, nearMm: _nearMm, snap64: _snap64,
        surfDepth: function (W) { return _surfDepth(_isObj(W) ? W : {}); } };      // how deep the ground level or the seabed lies below the depth reference, ft
    NS.heading = _hdr;      // the one reading of a heading, for the survey table of the page too: {unit, bad, left, ref, words}
    NS.EXAMPLES = EXAMPLES;
    // the help of the string inside the tubing shows only while it is switched on (plan D12)
    Object.defineProperty(NS, 'HELP', { enumerable: true, configurable: true, get: function () { return _innerFlag() ? HELP.slice(0, 2).concat([_injOn() ? { title: HELP_INNER.title, lines: HELP_INNER.lines.concat(HELP_INJ) } : HELP_INNER], HELP.slice(2)) : HELP; } });
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var C = G.WTS_schem_cmd, fails = [];
    function eq(a, b, what) { if (a !== b) fails.push(what + ': ' + a + ' vs ' + b); }
    eq(typeof C.parse, 'function', 'parse'); eq(typeof C.plan, 'function', 'plan'); eq(typeof C.describe, 'function', 'describe');
    eq(C.EXAMPLES.length >= 5, true, 'examples'); eq(C.HELP.length >= 4, true, 'help');
    if (G.WTS_schem_fmt && G.WTS_schem_lib) {
        var p = C.parse('packer at 2500 m', { metric: true });
        eq(p.ok, true, 'packer at 2500 m parses'); eq(p.cmds[0].args.mds[0], 2500 / 0.3048, '2500 m in ft');
        eq(C.parse('', {}).errors[0].code, 'EMPTY', 'empty entry');
        eq(C.readJoints('9.45, 9.52 m', { metric: true, dc: false }).count, 2, 'two joints');
    } else eq(C.parse('packer at 2500 m', {}).ok, false, 'not ready without the helpers');
    if (fails.length && typeof console !== 'undefined') console.error('[schem-cmd self-test] FAILED:\n  ' + fails.join('\n  '));
})();
