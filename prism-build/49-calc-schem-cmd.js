// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: typed commands (schem-cmd)
// docs/WELL-SCHEMATIC-PLAN.md section 8 (release 6.0, Wave 0 subset). Frozen contract: tests/_schem-shapes.js (PHRASES).
//
// PURPOSE
//   Plain words typed into the command box become operations on the schematic: "packer at 2500 m", "tubing 3-1/2 to 3000 m".
//   Deterministic: a tokeniser, a small grammar and a name matcher — no network, no language model. Nothing is applied here:
//   plan() is a dry run on a copy and returns preview lines in display units; the page shows them and commits the result.
//   A data module: no page in window.WTS_calcRegistry, no DOM, no storage, no timers. WTS_schem_fmt (numbers, units, sizes),
//   WTS_schem_lib (names) and WTS_schem (operations) are read at call time.
//
// PUBLIC API (window.WTS_schem_cmd)
//   parse(text, env) → {ok, cmds:[{op, args, src}], errors:[{code, text, at, candidates:[]}]}        at = the 0-based command in the entry
//   plan(M, textOrCmds, env) → {ok, M2, lines:[{kind:'do'|'note'|'ask'|'error', text}], sel:[ids], label, errors:[], cmds, ask, page}
//     M2 = the model after every command (null when ok is false: nothing is applied unless every line parsed and ran);
//     ask = true when a line needs the user's confirmation (a name matched only by a one-letter typo);
//     page = 'undo' | 'redo' when the entry is that page command (the page runs it; M2 is then an unchanged copy)
//   env = {metric:bool, sid:<active string>, sel:[ids], ctx:{tvdAt}, fmt:<a WTS_schem_fmt view>, mode:'fit'|'push'}
//     mode: the give-and-take mode of every operation (plan v2 section 4.3); without it the model's view.keep decides (true = fit).
//     The engine's notes become 'note' lines as they are: every row that moved is named (SLID / PUSHED), with asked and achieved
//     depths where they differ (SNAPPED / OCCUPIED).
//   EXAMPLES   phrases for the command box (written in metres, so they are safe to show in either unit system)
//   HELP       [{title, lines}] — the grammar in words
//
// GRAMMAR (wave 0; everything else answers UNKNOWN_VERB until wave 1)
//   [add|insert|place|put|set] ITEM [SIZE] at|@ DEPTH [and DEPTH …]      ITEM at DEPTH (no verb)
//   tubing|string [SIZE] to DEPTH                                         delete|remove row N | rows A-B
//   move row N to DEPTH                                                   undo | redo
//   Several commands per entry: a new line, ';' or ' then '.
//   DEPTH = a number in the app format with an optional unit glued or spaced (2500m, 2 500 m, 8,200 ft); only length units count
//   in a depth; without a unit the display unit is taken and the preview says so; "… md" is accepted, "… tvd" needs a survey.
//   SIZE = 9-5/8, 9 5/8", 9.625 in, 244.5 mm — in an item phrase a size always has a slash, an inch mark or a size unit.
//   ITEM = a catalogue name: an exact name or synonym, else a unique start of one, else (5 letters or more) one letter off — the
//   last is only ever a question ("Did you mean …?"). More than one candidate is listed and never applied.
//
// ERROR CODES   EMPTY UNKNOWN_VERB UNKNOWN_ITEM AMBIGUOUS NO_DEPTH BAD_NUMBER BAD_UNIT NO_TARGET TVD_NO_SURVEY OUT_OF_RANGE, and the
//   engine's own codes when an operation refuses (OUT_ABOVE, NO_PIPE, WOULD_CUT …).
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var MAX_DEPTH_FT = 60000, MAX_CMDS = 200;

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _clip(t) { t = String(t); return t.length > 299 ? t.slice(0, 296) + '\u2026' : t; }
    // user text quoted inside a message, never markup; an inch mark inside it is kept as the double prime (the quote marks stay the
    // message's own; review WSB-M6)
    function _q(t, n) { return '"' + String(t).replace(/[<>]/g, '').replace(/"/g, '\u2033').slice(0, n || 40) + '"'; }
    // a label of at most 60 characters (the undo list, the button title): cut at a word, ending in an ellipsis and no full stop
    function _label(t) {
        t = String(t);
        if (t.length <= 60) return t;
        var c = t.slice(0, 59), k = c.lastIndexOf(' ');
        if (k > 30) c = c.slice(0, k);
        return c.replace(/[\s,;:.(]+$/, '') + '\u2026';
    }
    function _err(code, text, cands) { return { err: { code: code, text: _clip(text), candidates: cands || [] } }; }

    function _F() { var f = G.WTS_schem_fmt; return (f && typeof f.num === 'function' && typeof f.unitWord === 'function' && typeof f.parseSize === 'function') ? f : null; }
    function _L() { var l = G.WTS_schem_lib; return (l && typeof l.find === 'function' && typeof l.entry === 'function') ? l : null; }
    function _S() { var s = G.WTS_schem; return (s && s.op && typeof s.op.placeAt === 'function') ? s : null; }
    function _view(env) {      // the number format for message text: the caller's view over the shared one
        var f = (env && _isObj(env.fmt)) ? env.fmt : null, b = _F() || {}, out = {};
        ['depth', 'len', 'sizeName', 'fmt'].forEach(function (k) { out[k] = (f && typeof f[k] === 'function') ? f[k] : (typeof b[k] === 'function' ? b[k] : function (v) { return String(v); }); });
        return out;
    }
    function _metric(env) { if (env && typeof env.metric === 'boolean') return env.metric; var f = _F(); return !!(f && f.metric()); }
    function _norm(s) {
        return String(s == null ? '' : s).replace(/[\u2032\u2019\u2018`\u00b4]/g, "'").replace(/[\u2033\u201d\u201c]/g, '"').replace(/[\u00a0\u2009\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
    }

    // ── depths ─────────────────────────────────────────────────────────────────────────────────────────────
    var NUM_UNIT = /^([-+\u2212]?(?:\d|[.,]\d)(?:[\d., ]*\d)?)\s*(.*)$/;
    function _lenUnits(env) { return _metric(env) ? 'm' : 'ft or m'; }      // the units a message may name: no foot unit in a Metric text
    function _markHint(t) {      // one decimal mark of the other kind: say which mark the app reads
        var dc = _F().dc(), other = dc ? '.' : ',', own = dc ? ',' : '.';
        if (t.split(other).length !== 2 || t.indexOf(own) !== -1) return '.';
        return ' (the decimal mark is a ' + (dc ? 'comma' : 'point') + ': write ' + t.replace(other, own) + ').';
    }
    // one depth text → {n, w:<unit word or null>, ref:'md'|'tvd'|null} or {err}
    function _depthToken(text, env) {
        var F = _F(), t = _norm(text).replace(/\.+$/, ''), ref = null, m = /^(.*?)\s*\b(md|tvd)$/i.exec(t);
        if (m) { t = m[1].trim(); ref = m[2].toLowerCase(); }
        if (t === '') return _err('NO_DEPTH', 'Say the depth, for example: packer at 2500 m.');
        m = NUM_UNIT.exec(t);
        if (!m) return _err('BAD_NUMBER', _q(t) + ' is not a depth. Write a number, with its unit (' + _lenUnits(env) + ') if you like.');
        var n = F.num(m[1]);
        if (!_fin(n)) return _err('BAD_NUMBER', _q(m[1]) + ' is not a number in the number format of the app' + _markHint(m[1]));
        var u = m[2].trim(), w = null;
        if (u !== '') {
            w = F.unitWord(u);
            if (!w) return _err('BAD_UNIT', _q(u) + ' is not a unit I know. Give the depth in ' + _lenUnits(env) + '.');
            if (w.cat !== 'length') return _err('BAD_UNIT', 'Give the depth in ' + _lenUnits(env) + ', not in ' + _q(u) + '.');
        }
        return { n: n, w: w, ref: ref };
    }
    // TVD → MD through the survey: tvdAt is non-decreasing, so a bisection finds the measured depth
    function _mdOfTvd(tvdAt, tvd) {
        var lo = 0, hi = MAX_DEPTH_FT, a, b;
        try { a = tvdAt(lo); b = tvdAt(hi); } catch (e) { return NaN; }
        if (!_fin(a) || !_fin(b) || tvd < a - 1e-6 || tvd > b + 1e-6) return NaN;
        for (var i = 0; i < 80; i++) { var mid = (lo + hi) / 2, v = tvdAt(mid); if (!_fin(v)) return NaN; if (v < tvd) lo = mid; else hi = mid; }
        return (lo + hi) / 2;
    }
    // "2500 and 2600 m": a depth without a unit takes the unit of the next one that has it, else of the one before, else the display unit
    function _depths(text, env) {
        var F = _F(), parts = _norm(text).split(/\s*&\s*|\s+and\s+/i), toks = [], i, j, assumed = null, out = [];
        for (i = 0; i < parts.length; i++) { var t = _depthToken(parts[i], env); if (t.err) return t; toks.push(t); }
        for (i = 0; i < toks.length; i++) {
            var w = toks[i].w;
            for (j = i + 1; !w && j < toks.length; j++) w = toks[j].w;
            for (j = i - 1; !w && j >= 0; j--) w = toks[j].w;
            if (!w) { w = F.unitWord(_metric(env) ? 'm' : 'ft'); assumed = w.unit; }
            var md = w.toCanon(toks[i].n);
            if (toks[i].ref === 'tvd') {
                var tv = env && env.ctx && typeof env.ctx.tvdAt === 'function' ? env.ctx.tvdAt : null;
                if (!tv) return _err('TVD_NO_SURVEY', 'This well has no survey, so a true vertical depth cannot be placed. Give the measured depth.');
                md = _mdOfTvd(tv, md);
                if (!_fin(md)) return _err('OUT_OF_RANGE', 'That true vertical depth is outside the survey.');
            }
            if (!_fin(md) || md < 0 || md > MAX_DEPTH_FT) return _err('OUT_OF_RANGE', 'A depth is between 0 and ' + _view(env).depth(MAX_DEPTH_FT) + '.');
            out.push(md);
        }
        return { mds: out, assumed: assumed };
    }

    // ── sizes and names ────────────────────────────────────────────────────────────────────────────────────
    // In an item phrase a size has a slash, an inch mark or a size unit; the longest run of 1 to 3 words that reads as one is taken.
    function _splitSize(words) {
        var F = _F(), best = null;
        for (var n = Math.min(3, words.length); n >= 1 && !best; n--) {
            for (var i = 0; i + n <= words.length && !best; i++) {
                var t = words.slice(i, i + n).join(' ');
                if (!/[\/"]|\d\s*(?:in|inch|inches|mm|cm)$/i.test(t)) continue;
                var p = F.parseSize(t);
                if (p) best = { size: p.in, rest: words.slice(0, i).concat(words.slice(i + n)) };
            }
        }
        return best || { size: null, rest: words };
    }
    var FILLER = { a: 1, an: 1, the: 1, one: 1, 'new': 1, of: 1 };
    function _item(phrase) {
        var L = _L(), words = _norm(phrase).split(' ').filter(Boolean), sz = _splitSize(words);
        var name = sz.rest.filter(function (w) { return !FILLER[w.toLowerCase()]; }).join(' ');
        if (!name) return _err('UNKNOWN_ITEM', 'Say what to add, for example: packer at 2500 m.');
        var hits = L.find(name);
        if (!hits.length) {
            var bare = name.replace(/(?:\s+[\d.,]+)+$/, '');      // "packer 9.625": a size needs its mark
            if (bare !== name && bare && L.find(bare).length) return _err('BAD_NUMBER', 'Write a size with a slash, an inch mark or a unit: 9-5/8, 9.625" or 244.5 mm.');
            return _err('UNKNOWN_ITEM', 'I do not know an item called ' + _q(name) + '. Try a name such as packer, landing nipple or sliding sleeve.');
        }
        if (hits.length > 1) {
            return _err('AMBIGUOUS', _q(name) + ' could be: ' + hits.slice(0, 6).map(function (h) { return L.entry(h.key).name; }).join('; ') + (hits.length > 6 ? ' \u2026' : '') + '. Type more of the name.',
                        hits.map(function (h) { return h.key; }));
        }
        return { key: hits[0].key, how: hits[0].how, typed: name, size: sz.size };
    }

    // ── one command ────────────────────────────────────────────────────────────────────────────────────────
    function _rows(text) {
        var out = [], parts = _norm(text).split(/\s*,\s*|\s+and\s+/i), ok = true;
        parts.forEach(function (p) {
            var m = /^(\d{1,4})(?:\s*(?:-|\u2013|to)\s*(\d{1,4}))?$/i.exec(p);
            if (!m) { ok = false; return; }
            var a = +m[1], b = m[2] == null ? a : +m[2];
            if (b < a) { var t = a; a = b; b = t; }
            for (var n = a; n <= b && out.length <= 4000; n++) if (out.indexOf(n) === -1) out.push(n);
        });
        if (!ok || !out.length) return _err('BAD_NUMBER', 'Say which rows by their number, for example: delete row 3, or rows 2-4.');
        if (out[0] < 1 || out.some(function (n) { return n < 1; })) return _err('OUT_OF_RANGE', 'Rows are numbered from 1.');
        return { rows: out };
    }
    // words a later wave's grammar starts with. They are refused only when the phrase is not the exact name of a catalogue entry, so a
    // later entry such as "pressure gauge" or "top sub" is read as an item (review m3; the catalogue lane L2 and the command lane L5
    // know the list)
    var LATER = /^(?:formation|top|bottom|bridge plug|cement plug|cement top|pbtd|mark|perforate|perforations?|perfs?|open hole|td|line|cable|control line|datum|space out|sample|layout|template|select|rows?|duplicate|copy|zoom|whole well|labels|tally|drawing|paper|change|pressure|length|od|grade|name|note)\b/i;
    function _notYet() { return _err('UNKNOWN_VERB', 'I do not know this command yet. Try: ' + EXAMPLES.slice(0, 3).join(' \u00b7 ') + '.'); }
    function _exactItem(phrase) {
        var words = _norm(phrase).split(' ').filter(Boolean), name = _splitSize(words).rest.filter(function (w) { return !FILLER[w.toLowerCase()]; }).join(' ');
        if (!name) return false;
        var hits = _L().find(name);
        return hits.length === 1 && hits[0].how === 'exact';
    }
    function _one(src, env) {
        var s = _norm(src), lc = s.toLowerCase(), m, d;
        if (lc === 'undo' || lc === 'redo') return { cmd: { op: lc, args: {} } };
        if ((m = /^(?:delete|remove)\s+rows?\s+(.+)$/i.exec(s))) {
            d = _rows(m[1]); if (d.err) return d;
            return { cmd: { op: 'deleteRows', args: { rows: d.rows } } };
        }
        // "move the packer to 2200 m": a row is named by its number in this version, and the answer says how (review WSB-M6)
        if (/^move\s+(?!rows?\b)\S.*\sto\s+\S/i.test(s)) return _err('UNKNOWN_VERB', 'Moving an item by its name comes in a later version: give its row number instead, for example: move row 2 to 100 m (the Tally lists the numbers).');
        if ((m = /^move\s+row\s+(\S+)\s+to\s+(.+)$/i.exec(s))) {
            if (!/^\d{1,4}$/.test(m[1])) return _err('BAD_NUMBER', 'Say which row by its number, for example: move row 2 to 100 m.');
            if (+m[1] < 1) return _err('OUT_OF_RANGE', 'Rows are numbered from 1.');
            d = _depths(m[2], env); if (d.err) return d;
            if (d.mds.length !== 1) return _err('BAD_NUMBER', 'A row moves to one depth.');
            return { cmd: { op: 'moveRow', args: { row: +m[1], md: d.mds[0], assumed: d.assumed } } };
        }
        if ((m = /^(tubing|string)\b(.*)\sto\s+(.+)$/i.exec(s)) && !/\s(?:at|@)\s/.test(' ' + m[2] + ' ')) {
            var size = null, mid = m[2].trim().replace(/^string\b\s*/i, '');
            if (mid !== '') {
                var p = _F().parseSize(mid);
                if (!p) return _err('BAD_NUMBER', _q(mid) + ' is not a pipe size. Write it as 3-1/2, 3.5" or 88.9 mm.');
                size = p.in;
            }
            d = _depths(m[3], env); if (d.err) return d;
            if (d.mds.length !== 1) return _err('BAD_NUMBER', 'A string runs to one depth.');
            return { cmd: { op: 'stringTo', args: { md: d.mds[0], size_in: size, assumed: d.assumed } } };
        }
        var verb = /^(add|insert|place|put|set)\s+(.*)$/i.exec(s), body = verb ? verb[2] : s, at = /^(.*?)(?:\s+at\b|\s*@)(.*)$/i.exec(' ' + body);
        if (LATER.test(body) && !_exactItem(at ? at[1] : body)) return _notYet();
        if (at) {
            var it = _item(at[1]); if (it.err) return it;
            d = _depths(at[2], env); if (d.err) return d;
            return { cmd: { op: 'place', args: { key: it.key, mds: d.mds, size_in: it.size, assumed: d.assumed, how: it.how, typed: it.typed } } };
        }
        // no depth word: a known item (or an adding verb) without a depth is asked for the depth; anything else is not a command yet
        if (verb && !(verb[1].toLowerCase() === 'set' && /\sto\s/i.test(' ' + body + ' '))) return _err('NO_DEPTH', 'Say where, for example ' + _q(s + ' at 2500 m', 90) + '.');
        if (!verb && _L().find(body).length) return _err('NO_DEPTH', 'Say where, for example ' + _q(s + ' at 2500 m', 90) + '.');
        return _notYet();
    }

    function parse(text, env) {
        var cmds = [], errors = [];
        if (!_F() || !_L()) return { ok: false, cmds: cmds, errors: [{ code: 'UNKNOWN_VERB', text: 'The command box is not ready yet.', at: 0, candidates: [] }] };
        var segs = String(text == null ? '' : text).split(/\r?\n|;|\s+then\s+/i).map(function (x) { return x.trim(); }).filter(Boolean);
        if (!segs.length) return { ok: false, cmds: cmds, errors: [{ code: 'EMPTY', text: 'Type a command, for example: packer at 2500 m.', at: 0, candidates: [] }] };
        if (segs.length > MAX_CMDS) return { ok: false, cmds: cmds, errors: [{ code: 'OUT_OF_RANGE', text: 'An entry holds up to ' + MAX_CMDS + ' commands.', at: 0, candidates: [] }] };
        segs.forEach(function (src, i) {
            var r;
            try { r = _one(src, env || {}); } catch (e) { r = _err('UNKNOWN_VERB', 'I could not read this command.'); }
            if (r.err) { errors.push({ code: r.err.code, text: r.err.text, at: i, candidates: r.err.candidates, src: src }); return; }
            r.cmd.src = src; cmds.push(r.cmd);
        });
        var page = cmds.filter(function (c) { return c.op === 'undo' || c.op === 'redo'; });
        if (page.length && (cmds.length > 1 || errors.length)) errors.push({ code: 'UNKNOWN_VERB', text: 'Undo and redo are typed on their own, not together with other commands.', at: cmds.indexOf(page[0]), candidates: [], src: page[0].src });
        return { ok: errors.length === 0, cmds: cmds, errors: errors };
    }

    // ── the dry run ────────────────────────────────────────────────────────────────────────────────────────
    function _string(W, sid) { var a = W.strings || []; for (var i = 0; i < a.length; i++) if (a[i].id === sid) return a[i]; return null; }
    function _firstTubing(W) { var a = W.strings || []; for (var i = 0; i < a.length; i++) if (a[i].role === 'tubing') return a[i]; return null; }
    function _bottom(s) { var d = s.top_ft; s.rows.forEach(function (r) { d += r.len_ft; }); return d; }
    function _unitName(u) { return u === 'm' ? 'metres' : 'feet'; }
    function plan(M, input, env) {
        env = _isObj(env) ? env : {};
        var S = _S(), L = _L(), F = _view(env), lines = [], errors = [], cmds, sel = Array.isArray(env.sel) ? env.sel.slice() : [], ask = false;
        function fail(code, text, at, cands) {
            errors.push({ code: code, text: _clip(text), at: at, candidates: cands || [] });
            var src = cmds && cmds.length > 1 && cmds[at] && typeof cmds[at].src === 'string' ? _q(cmds[at].src) + ': ' : '';
            lines.push({ kind: 'error', text: _clip(src + text) });
        }
        function done(ok, W, label, page) {      // nothing is applied on an error, so a failed plan shows only what is wrong
            if (!ok) lines = lines.filter(function (l) { return l.kind === 'error'; });
            return { ok: ok, M2: ok ? W : null, lines: lines, sel: ok ? sel : [], label: ok ? label : '', errors: errors, cmds: cmds || [], ask: ok && ask, page: page || null };
        }
        function say(kind, text) { text = _clip(text); if (!lines.some(function (l) { return l.kind === kind && l.text === text; })) lines.push({ kind: kind, text: text }); }
        if (typeof input === 'string' || input == null) {
            var P = parse(input, env); cmds = P.cmds;
            if (!P.ok) { P.errors.forEach(function (e) { errors.push({ code: e.code, text: e.text, at: e.at, candidates: e.candidates }); lines.push({ kind: 'error', text: _clip((P.cmds.length + P.errors.length > 1 && e.src ? _q(e.src) + ': ' : '') + e.text) }); }); return done(false); }
        } else cmds = Array.isArray(input) ? input.filter(_isObj) : [];
        if (!cmds.length) { fail('EMPTY', 'Type a command, for example: packer at 2500 m.', 0); return done(false); }
        if (!S || !L) { fail('UNKNOWN_VERB', 'The command box is not ready yet.', 0); return done(false); }
        var W = (_isObj(M) && Array.isArray(M.strings)) ? S.clone(M) : S.blank();
        if (cmds[0].op === 'undo' || cmds[0].op === 'redo') {
            if (cmds.length > 1) { fail('UNKNOWN_VERB', 'Undo and redo are typed on their own, not together with other commands.', 0); return done(false); }
            say('do', cmds[0].op === 'undo' ? 'Undo the last change.' : 'Redo the change that was undone.');
            return done(true, W, cmds[0].op === 'undo' ? 'Undo' : 'Redo', cmds[0].op);
        }
        // the mode of the whole entry: the caller's (the page passes Keep depths), else the model's own view.keep (plan v2; fixture D-r)
        var mode = (env.mode === 'fit' || env.mode === 'push') ? env.mode : ((W.view && W.view.keep === false) ? 'push' : 'fit');
        var cur = (typeof env.sid === 'string' && _string(W, env.sid)) ? env.sid : null, opt = { mode: mode, fmt: env.fmt }, first = '', i;
        var placing = false, placed = [];
        function run(r, at) {
            if (!r.ok) { fail(r.error.code, r.error.text, at); return false; }
            W = r.M; sel = r.sel || [];
            if (placing) placed = placed.concat(sel); else placed = [];
            (r.notes || []).forEach(function (n) { say('note', n.text); });
            return true;
        }
        function target(at) {      // the string a command works on: the active one, else the first tubing string
            var s = cur ? _string(W, cur) : _firstTubing(W);
            if (!s) { fail('NO_TARGET', 'There is no string to work on yet. Start one, for example: tubing 3-1/2 to 3000 m.', at); return null; }
            cur = s.id; return s;
        }
        function rowOf(s, n, at) {
            if (!(typeof n === 'number' && n === Math.floor(n) && n >= 1 && n <= s.rows.length)) { fail('OUT_OF_RANGE', 'There is no row ' + n + ': ' + s.name + ' has ' + s.rows.length + (s.rows.length === 1 ? ' row.' : ' rows.'), at); return null; }
            return s.rows[n - 1];
        }
        // a command that takes a string below the total depth of the well (deepest shoe or open hole) says so (review WSB-M4)
        function bottoms() { var D = S.depths(W), out = { td: D.td, by: {} }; Object.keys(D.byString).forEach(function (id) { out.by[id] = D.byString[id].bot; }); return out; }
        function belowTd(b0) {
            var b1 = bottoms(), td = b1.td;
            if (!_fin(td)) return;
            (W.strings || []).forEach(function (st) {
                if (st.role !== 'tubing' || !_fin(b1.by[st.id]) || !(b1.by[st.id] > td + S.EPS)) return;
                if (_fin(b0.by[st.id]) && b0.by[st.id] > td + S.EPS) return;
                say('note', st.name + ' now ends at ' + F.depth(b1.by[st.id]) + ', below the total depth of the well (' + F.depth(td) + ').');
            });
        }
        for (i = 0; i < cmds.length; i++) {
            var c = cmds[i], a = _isObj(c.args) ? c.args : {}, s, before = lines.length, k, b0 = bottoms();
            if (a.assumed) say('note', 'No unit was given: the depth is read in ' + _unitName(a.assumed) + '.');
            if (c.op === 'place') {
                var e = L.entry(a.key);
                if (!e) { fail('UNKNOWN_ITEM', 'I do not know that item.', i); break; }
                if (!(s = target(i))) break;
                var item = { kind: e.key };
                if (_fin(a.size_in)) {
                    if (e.pipe) { var ps = L.pipeSpec(a.size_in, null, e.key); item.od_in = ps ? ps.od_in : a.size_in; if (ps && ps.key) { item.id_in = ps.id_in; item.wt_ppf = ps.wt_ppf; } }
                    else { item.opts = { size_in: a.size_in }; say('note', 'The size ' + F.sizeName(a.size_in) + ' is kept as the nominal size of the ' + e.name + '; its outside and inside diameter stay blank until entered.'); }
                }
                if (a.how === 'fuzzy') { ask = true; say('ask', 'Did you mean ' + e.name + ' for ' + _q(a.typed) + '? Press Enter again to add it.'); }
                var mds = Array.isArray(a.mds) ? a.mds : [], okAll = true;
                if (!mds.length) { fail('NO_DEPTH', 'Say where, for example: packer at 2500 m.', i); break; }
                placing = true;
                for (k = 0; k < mds.length && okAll; k++) {
                    lines.push({ kind: 'do', text: _clip('Add ' + e.name + ' at ' + F.depth(mds[k]) + ' on ' + s.name + '.') });
                    okAll = run(S.op.placeAt(W, s.id, item, mds[k], opt), i);
                }
                placing = false;
                if (!okAll) break;
            } else if (c.op === 'stringTo') {
                s = cur ? _string(W, cur) : _firstTubing(W);
                if (s && s.role !== 'tubing') s = _firstTubing(W);
                var spec = _fin(a.size_in) ? L.pipeSpec(a.size_in, null, 'tubing') : null, od = _fin(a.size_in) ? (spec ? spec.od_in : a.size_in) : null;
                var sizeNotes = function () {
                    if (od === null) return;
                    if (!spec) say('note', 'The size ' + F.sizeName(od) + ' is not in the tubing table: only the outside diameter is set.');
                    else if (!spec.key) say('note', 'The weight of the ' + F.sizeName(od) + ' tubing was not given: its inside diameter stays blank until the weight is chosen.');
                };
                if (!s) {
                    sizeNotes();
                    var pipe = { kind: 'tubing' };
                    if (od !== null) { pipe.od_in = od; if (spec && spec.key) { pipe.id_in = spec.id_in; pipe.wt_ppf = spec.wt_ppf; } }
                    lines.push({ kind: 'do', text: _clip('Add a tubing string' + (od !== null ? ' of ' + F.sizeName(od) : '') + ' from the top down to ' + F.depth(a.md) + '.') });
                    if (!run(S.op.addString(W, { role: 'tubing', kind: 'tubing', pipe: pipe }), i)) break;
                    cur = sel[0];
                    if (!run(S.op.setBottom(W, cur, a.md, opt), i)) break;
                } else {
                    cur = s.id;
                    var bot = _bottom(s), lastPipe = null;
                    s.rows.forEach(function (r) { var en = L.entry(r.kind); if (en && en.pipe) lastPipe = r; });
                    var curOd = lastPipe && _fin(lastPipe.od_in) ? lastPipe.od_in : (s.pipe && _fin(s.pipe.od_in) ? s.pipe.od_in : null);
                    if (od !== null && s.rows.length && (curOd === null || Math.abs(curOd - od) > 0.002)) {
                        // another size: a new run from the present bottom down to the depth (a tapered string)
                        if (!(a.md > bot + S.EPS)) { fail('BAD_DEPTH', 'A run of ' + F.sizeName(od) + ' pipe starts at the bottom of ' + s.name + ' (' + F.depth(bot) + '): give a depth below it.', i); break; }
                        sizeNotes();
                        var run2 = { kind: (s.pipe && s.pipe.kind) || 'tubing', len_ft: a.md - bot, od_in: od };
                        if (spec && spec.key) { run2.id_in = spec.id_in; run2.wt_ppf = spec.wt_ppf; }
                        lines.push({ kind: 'do', text: _clip('Add ' + F.len(a.md - bot) + ' of ' + F.sizeName(od) + ' pipe to ' + s.name + ', down to ' + F.depth(a.md) + '.') });
                        if (!run(S.op.appendRow(W, s.id, run2, opt), i)) break;
                    } else {
                        if (od !== null && !s.rows.length && (curOd === null || Math.abs(curOd - od) > 0.002)) {      // an empty string takes the size that was typed
                            sizeNotes();
                            if (!run(S.op.updateString(W, s.id, { pipe: { od_in: od, id_in: spec && spec.key ? spec.id_in : null, wt_ppf: spec && spec.key ? spec.wt_ppf : null } }), i)) break;
                        }
                        lines.push({ kind: 'do', text: _clip('Set the bottom of ' + s.name + ' to ' + F.depth(a.md) + ' (it was at ' + F.depth(bot) + ').') });
                        if (!run(S.op.setBottom(W, s.id, a.md, opt), i)) break;
                    }
                }
            } else if (c.op === 'deleteRows') {
                if (!(s = target(i))) break;
                var ids = [], names = [], nums = Array.isArray(a.rows) ? a.rows : [], bad = false;
                for (k = 0; k < nums.length && !bad; k++) { var r1 = rowOf(s, nums[k], i); if (!r1) bad = true; else { ids.push(r1.id); names.push(r1.name); } }
                if (bad) break;
                // what moves is said by the engine's notes, in either mode (plan v2: in Keep depths a run below takes up the length)
                lines.push({ kind: 'do', text: _clip(ids.length === 1 ? 'Delete row ' + nums[0] + ' (' + names[0] + ') of ' + s.name + '.' : 'Delete ' + ids.length + ' rows of ' + s.name + ' (' + names.slice(0, 4).join(', ') + (names.length > 4 ? ' \u2026' : '') + ').') });
                if (!run(S.op.deleteRows(W, s.id, ids, opt), i)) break;
            } else if (c.op === 'moveRow') {
                if (!(s = target(i))) break;
                var r2 = rowOf(s, a.row, i); if (!r2) break;
                lines.push({ kind: 'do', text: _clip('Move row ' + a.row + ' (' + r2.name + ') of ' + s.name + ' to ' + F.depth(a.md) + '.') });
                if (!run(S.op.moveTo(W, s.id, r2.id, a.md, opt), i)) break;
            } else { fail('UNKNOWN_VERB', 'I do not know this command yet.', i); break; }
            belowTd(b0);
            if (!first) { for (k = before; k < lines.length; k++) if (lines[k].kind === 'do') { first = lines[k].text; break; } }
        }
        if (errors.length) return done(false);
        if (placed.length) sel = placed;
        sel = sel.filter(function (id, n) { return sel.indexOf(id) === n && !!S.find(W, id); });
        return done(true, W, cmds.length === 1 ? _label(first) : cmds.length + ' commands');
    }

    // phrases that run on both example wells (their tubing reaches below 2,300 m), written in metres so they read in either unit system
    var EXAMPLES = ['tubing 3-1/2" to 3000 m', 'packer at 2200 m', 'add landing nipple at 2250 m', 'sliding sleeve at 2100 m and 2150 m', 'move row 2 to 100 m', 'delete row 4', 'undo'];
    var HELP = [
        { title: 'Add equipment', lines: ['Name the item and its depth: packer at 2500 m', 'A verb is optional: add, insert, place, put or set', 'Several depths at once: sliding sleeve at 2400 m and 2420 m',
                                          'A size may follow the name: packer 9-5/8" at 2500 m'] },
        { title: 'Strings', lines: ['Start or lengthen the tubing: tubing 3-1/2" to 3000 m', 'A second size makes a tapered string: tubing 2-7/8" to 3200 m'] },
        { title: 'Rows', lines: ['delete row 4', 'delete rows 2-4', 'move row 2 to 100 m (a tool; a run of pipe changes its length instead)', 'The row numbers are those of the Tally'] },
        { title: 'Several commands', lines: ['One per line, or separated by a semicolon or the word then', 'Nothing is applied unless every line can be read'] },
        { title: 'Numbers and units', lines: ['A depth without a unit is read in the unit of the page, and the preview says so', 'Units may be glued to the number: 2500m',
                                              'Sizes: 9-5/8, 9 5/8", 9.625" or 244.5 mm'] },
        { title: 'Undo', lines: ['undo', 'redo'] }
    ];

    var NS = G.WTS_schem_cmd = G.WTS_schem_cmd || {};
    NS.parse = parse; NS.plan = plan; NS.EXAMPLES = EXAMPLES; NS.HELP = HELP;
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var C = G.WTS_schem_cmd, fails = [];
    function eq(a, b, what) { if (a !== b) fails.push(what + ': ' + a + ' vs ' + b); }
    eq(typeof C.parse, 'function', 'parse'); eq(typeof C.plan, 'function', 'plan');
    eq(C.EXAMPLES.length >= 5, true, 'examples'); eq(C.HELP.length >= 4, true, 'help');
    if (G.WTS_schem_fmt && G.WTS_schem_lib) {
        var p = C.parse('packer at 2500 m', { metric: true });
        eq(p.ok, true, 'packer at 2500 m parses'); eq(p.cmds[0].args.mds[0], 2500 / 0.3048, '2500 m in ft');
        eq(C.parse('', {}).errors[0].code, 'EMPTY', 'empty entry');
    } else eq(C.parse('packer at 2500 m', {}).ok, false, 'not ready without the helpers');
    if (fails.length && typeof console !== 'undefined') console.error('[schem-cmd self-test] FAILED:\n  ' + fails.join('\n  '));
})();
