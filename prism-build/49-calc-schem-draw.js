// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: drawing core (schem-draw)
// docs/WELL-SCHEMATIC-PLAN.md section 6 and section 14 'L3a' (release 6.0). Frozen contract: tests/_schem-shapes.js.
//
// PURPOSE
//   A pure function from the schematic model to a drawing: a depth map, a radial map, a layout (boxes for hit tests) and a
//   self-contained SVG string with explicit colours. The interactive editor, the report figure and the drawing sheet all use
//   the same string. A data module: no page in window.WTS_calcRegistry, no DOM, no storage, no timers, no clock, no random
//   numbers — the same model and options always give the same string. The parts of the well are drawn by the parametric symbols
//   of 49-calc-schem-sym.js / -sym2.js (read at call time; nine plain built-ins stand in while those files are absent).
//
// PUBLIC API (window.WTS_schem_draw)
//   map(M, ctx, o) → {yOf(md), mdOf(y), height, breaks:[{md0, md1, y0, y1, short}]}     monotone, piecewise linear
//     'fit' (default): every row that is not pipe keeps a minimum band — symbolInfo[sym].minH × max(1, min(ro, 15) / 6) px at zoom 1
//     (ro = the pipe half-width it sits in; 26 px without the symbol files), spread over the depth intervals the row covers; a plain
//     pipe interval is capped at 60 px (short:true, drawn with break marks); with o.height the drawing is at most that high (plain
//     intervals shrink first). 'true': linear in depth. Surface equipment above the datum line adds to the top margin.
//   radial(M, o) → {rOf(dia_in), width}       monotone; minimum wall, annulus and bore widths, proportional beyond them; the largest
//     inner-string pipe takes at most 1 / 2.4 of the width; side-by-side strings get room inside the casing around them
//   layout(M, ctx, o) → {map, radial, cols:{ruler, rock, shoes, well, labels}, width, height, items:[…], labels:[…]}
//     cols.<name> = {x0, x1}, contiguous. The ruler column holds the MD ruler (its axis 6 px left of the column edge) and, when
//     view.tvd is on and ctx.tvdAt exists, the TVD ruler to its left. The well column holds the row-number strip (the active string,
//     view.numbers), the well, and the group brackets on its right edge.
//     items = [{type, id, sid, kind, x0, x1, y0, y1}] in drawing order (the last one is on top); types: form, casing, row, perf, plug,
//     line, mark. labels = [{id, sid, type:'row'|'inner'|'perf'|'plug'|'mark'|'form'|'shoe'|'more', x, y, anchorX, anchorY, text, text2, n}]:
//     one column sorted by depth (fixture D-o). The row code (WTS_schem.codes) is drawn in front of the name, never part of text.
//   svg(M, ctx, o) → {svg, width, height, map}
//   legend(M, o) → {rocks:[{key, name, pat}], lines:[{kind, name, colour, dash, n}], perfs:[status], barriers:bool, svg, width, height, inside?:true, inject?:n}
//     the rock types and line kinds in use (and the perforation statuses, the barrier colours when shown) as a small standalone SVG
//     of swatches for the drawing sheet; o = {theme, width, uid, fmt}
//   probe(M, ctx, md) → {md, tvd, inc, survey, strings:[{sid, name, role, kind, row:{id, n, kind, name, code, top, bot, pipe}|null, inside?:<sid of the host>}],
//     casing:[{sid, name, od_in, id_in, cement}] (outer → inner), open:{dia_in}|null, form:{id, name, rock}|null,
//     perf:{id, name, status}|null, plug:{id, kind, name}|null, below}
//     what is at a measured depth, for the page's depth probe. tvd / inc come from ctx.tvdAt / ctx.incAt; without a survey tvd = md,
//     inc = 0 and survey:false (the well is drawn vertical).
//   o = {scale:'fit'|'true', zoom:1, width, height, theme:'dark'|'paper', labels:'tools'|'all'|'off',
//        line2:'md'|'size'|'tvd'|'len'|'rating'|'none', rock, shoes, marks, barriers, numbers, tvd, sel:[ids],
//        diff:{added:[ids], changed:[ids], removed:[ids | {id, sid, name, md}], rev:'B'}, sid:<active string>,
//        compact, fmt:<a WTS_schem_fmt view>, uid:'', aria:''}
//     Options that are left out fall back to M.view (labels, line2, shoes, marks, rock, scale, barriers, numbers, tvd).
//     o.sid: the active string — its rows are numbered; when it is one of two strings side by side, the other one is dimmed.
//   SYMBOL_KEYS               the frozen list of symbol keys
//   PATTERNS                  [{key, text}] the rock pattern keys this file draws (a catalogue rock's `pat`; anything else is plain)
//   symbols                   {<key>: function (g) → SVG fragment}; nine built-ins here, 49-calc-schem-sym*.js add the rest. Read at
//                             call time, never replaced here.
//   symbol(key, g) → SVG fragment; a key without a function draws as 'generic'
//     g = {cx, y0, y1, ro, ri, rc, rt, rb, pal, theme, sw, state, opts, uid} (the symbol files' contract); pal = the colour table with
//     the symbol set's 13 keys (steel, steelEdge, tool, toolEdge, rubber, ring, slip, bore, ink, accent, line, hatch, warn) plus bg.
//
// DRAWING RULES
//   Band edges are snapped to whole pixels when drawn (rows that meet show no hairline seam); the layout boxes keep the map's exact
//   values. Surface equipment (tree, wellhead, flowhead, preventer stack) stands on the datum line (on the casing where that hangs below it, at ground level) at its natural height, the
//   wellhead with one casing head per casing string hung there; a subsea tree stands on the seabed. Side-by-side strings: the long
//   (or deepest) one in the centre, the others beside it; a dual packer seals the casing with the second bore at the other string.
//   A string inside another one (WTS_schem.nest, plan 19.7) is drawn inside it in its own colours, at least 3 px from its walls, with one label
//   of type 'inner' at its top and a mark on its row labels; without a size its walls are dashed. A valve it holds open is drawn open with a
//   warning triangle and without its barrier outline. Lines run beside their string to the end row, one colour per kind, with
//   protector ticks and a mark where they pass a sealing row (filled when a feed-through is entered, a warning ring when not); a hanger
//   at the top of the string is where the lines leave the well, not a row they pass.
//
// MARKUP
//   Every drawn part carries data-wsb="row|casing|perf|plug|form|mark|line" and data-id (rows also data-sid). No onclick. The root
//   has role="img" and an aria-label. Text and attribute values from the model are escaped. Pattern ids start with o.uid.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var SVG_NS = 'http:' + '//www' + '.w3.org/2000/svg';                    // written in parts: no web address but the app's own in the sources
    var FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    var EPS = 1e-6, DASH = '\u2014';

    var SYMBOL_KEYS = ['pipe', 'pup', 'coupling', 'xover', 'blast', 'flowcpl', 'perfpup', 'slotted', 'guide', 'bullplug', 'shoe', 'collar', 'generic', 'packer',
        'packer_ret', 'packer_dual', 'packer_swell', 'packer_inf', 'anchor', 'hanger_liner', 'hanger_tbg', 'bridgeplug', 'retainer', 'whipstock', 'seal', 'pbr',
        'expjoint', 'onoff', 'latch', 'nipple', 'nipple_nogo', 'plug', 'standing', 'checkv', 'shearout', 'sssv', 'sssv_wr', 'asv', 'injv', 'sleeve', 'icv', 'icd',
        'choke_dh', 'circsub', 'spm', 'glm', 'cim', 'esp_pump', 'esp_intake', 'esp_seal', 'esp_motor', 'esp_sensor', 'ytool', 'rodpump', 'rods', 'pcp', 'jetpump',
        'plunger', 'gasanchor', 'gauge', 'carrier', 'flowmeter', 'screen', 'screen_mesh', 'fracsleeve', 'toevalve', 'centralizer', 'dvtool', 'patch', 'tree',
        'wellhead', 'flowhead', 'bop', 'sstt', 'lubricator', 'tester', 'safetyjoint', 'jar', 'tcpgun', 'firinghead', 'shock', 'debris', 'marker', 'collars', 'bit',
        'motor', 'mwd', 'stab', 'dp', 'hwdp', 'reamer', 'ct', 'nozzle', 'ropesocket', 'stem', 'overshot', 'spear', 'junkbasket', 'magnet', 'mill', 'fish',
        'washpipe'];
    var SURFACE = { tree: 1, wellhead: 1, flowhead: 1, bop: 1 }, FLOAT = { shoe: 1, collar: 1, bullplug: 1, guide: 1 };
    // how far a surface key reaches out from its centre line, in its horizontal unit hs: [the side away from its wing, the wing side]
    var REACH = { wellhead: [3.45, 3.45], tree: [3.35, 5.25], flowhead: [4.35, 5.25], bop: [4.05, 4.05] };
    function _reach(sym, opts, sd) {
        var r = REACH[sym] || [3.45, 3.45], o = _isObj(opts) ? opts : {}, side = (o.side === 'L' || o.side === 'l' || o.side === 'left' || o.side === -1) ? -1 : 1;
        return sd === side ? r[1] : r[0];
    }
    var PUMP_TAIL = { esp_pump: 1, esp_intake: 1, esp_seal: 1, esp_motor: 1, esp_sensor: 1, gasanchor: 1 };
    var SEALS0 = /^(packer|packer_ret|packer_dual|packer_swell|packer_inf|anchor|hanger_liner|hanger_tbg|bridgeplug|retainer|asv)$/;    // without the symbol files
    var LINE_NAMES = { hyd: 'Hydraulic control line', elec: 'Electric cable', fibre: 'Fibre-optic line', chem: 'Chemical injection line' };
    var PLUG_NAMES = { bridge: 'Bridge plug', cement: 'Cement plug', retainer: 'Cement retainer', sand: 'Sand fill', pbtd: 'PBTD', fish: 'Fish' };

    // explicit colours (no CSS variables): 'paper' = white background, dark ink. casing = one colour per nesting rank; inner, innerEdge, innerBore =
    // the walls, wall lines and bore of a string inside another one (innerEdge at least 3 : 1 against bg and against the symbols' steelEdge).
    var PAL = {
        dark: { name: 'dark', bg: '#0d1117', ink: '#e6edf3', dim: '#8b949e', faint: '#30363d', fill: '#21262d', cement: '#4b535d', cementInk: '#6e7681', hole: '#6e7681',
                perf: '#f85149', perfSq: '#8b949e', plug: '#d29922', sel: '#58a6ff', mark: '#bc8cff', added: '#3fb950', changed: '#d29922', removed: '#f85149',
                barP: '#58a6ff', barS: '#f85149', rock: '#8b949e', rockBg: '#161b22', water: '#0c2a44', waterInk: '#388bfd', ground: '#8b949e', warn: '#ff7b72',
                casing: ['#8b949e', '#6cb6ff', '#7ee787', '#d2a8ff', '#ffa657', '#56d4dd'],
                inner: '#e59fd3', innerEdge: '#b83aa0', innerBore: '#24111f',
                line: { hyd: '#58a6ff', elec: '#f0883e', fibre: '#bc8cff', chem: '#3fb950' } },
        paper: { name: 'paper', bg: '#ffffff', ink: '#111111', dim: '#555555', faint: '#cccccc', fill: '#eeeeee', cement: '#cfcfcf', cementInk: '#8c8c8c', hole: '#888888',
                 perf: '#c62828', perfSq: '#777777', plug: '#8a6d00', sel: '#1565c0', mark: '#6a3fa0', added: '#1e7a34', changed: '#8a6d00', removed: '#c62828',
                 barP: '#1565c0', barS: '#c62828', rock: '#666666', rockBg: '#f4f4f4', water: '#e4eff9', waterInk: '#1f6fb2', ground: '#6b5a3c', warn: '#c62828',
                 casing: ['#444444', '#1f5fa8', '#1e7a34', '#6b3fa0', '#a65a00', '#0b6e8a'],
                 inner: '#ebaed9', innerEdge: '#cc4fb2', innerBore: '#fdf3fb',
                 line: { hyd: '#1565c0', elec: '#b35900', fibre: '#6a3fa0', chem: '#1e7a34' } }
    };
    function _pal(t) { if (t && typeof t === 'object' && t.bg) return t; return t === 'paper' ? PAL.paper : PAL.dark; }
    // the symbol set's colour table (its 13 keys), the same values as the symbol files' own fallback tables, plus the sheet colour
    var SKEYS = ['steel', 'steelEdge', 'tool', 'toolEdge', 'rubber', 'ring', 'slip', 'bore', 'ink', 'accent', 'line', 'hatch', 'warn'];
    var SPAL = {
        dark: { name: 'dark', bg: '#0d1117', steel: '#8f99a6', steelEdge: '#d9dfe6', tool: '#1d7d77', toolEdge: '#7fe0d6', rubber: '#454d58', ring: '#e3e8ee', slip: '#66707c',
                bore: '#151b23', ink: '#e6edf3', accent: '#f2a93b', line: '#b4bdc8', hatch: '#86919d', warn: '#ff7b72' },
        paper: { name: 'paper', bg: '#ffffff', steel: '#aeb6c0', steelEdge: '#2b3139', tool: '#7fd0c8', toolEdge: '#0b5d57', rubber: '#68707b', ring: '#f5f7f9', slip: '#939da9',
                 bore: '#f1f4f7', ink: '#1b1f24', accent: '#b8770a', line: '#4a525c', hatch: '#7b8590', warn: '#c62828' }
    };
    // the colours of a string inside another one (a caller's own table may lack them), and the symbol table with them in place of the steel's
    function _ipal(T) { var B = T.name === 'paper' ? PAL.paper : PAL.dark; return { inner: _okCol(T.inner) ? T.inner : B.inner, innerEdge: _okCol(T.innerEdge) ? T.innerEdge : B.innerEdge, innerBore: _okCol(T.innerBore) ? T.innerBore : B.innerBore }; }
    function _okCol(s) { return typeof s === 'string' && /^#[0-9a-f]{6}$/.test(s); }
    // the table handed to a symbol: the theme's 13 keys and bg, a caller's table key by key when its steel is a colour
    function _spal(pal, theme) {
        var base = SPAL[theme === 'paper' ? 'paper' : 'dark'], out = { name: base.name, bg: base.bg }, use = _isObj(pal) && _okCol(pal.steel), i, k;
        for (i = 0; i < SKEYS.length; i++) { k = SKEYS[i]; out[k] = (use && _okCol(pal[k])) ? pal[k] : base[k]; }
        if (use && _okCol(pal.bg)) out.bg = pal.bg;
        return out;
    }

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function n(v) { v = Math.round(v * 10) / 10; return (_fin(v) && v !== 0) ? String(v) : '0'; }
    function _arr(a) { return Array.isArray(a) ? a : []; }
    function _clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

    // ── the number format: the caller's WTS_schem_fmt view, the shared one, or a plain fallback (feet) ─────
    var PLAIN = {
        esc: _esc, metric: function () { return false; },
        fmt: function (v, a, b) { if (!_fin(v)) return DASH; var d = b == null ? (a == null ? 2 : a) : b, p = Math.pow(10, d); return String(Math.round(v * p) / p); },
        dv: function (v) { return v; }, fromDisp: function (v) { return v; }, lab: function (c, imp) { return imp || ''; },
        depth: function (v) { return _fin(v) ? String(Math.round(v * 100) / 100) + ' ft' : DASH; },
        len: function (v) { return _fin(v) ? String(Math.round(v * 100) / 100) + ' ft' : DASH; },
        sizeName: function (v) { return (_fin(v) && v > 0) ? String(Math.round(v * 1000) / 1000) + '"' : DASH; }
    };
    function _fmt(o) {
        var f = (o && _isObj(o.fmt)) ? o.fmt : G.WTS_schem_fmt, out = {};
        Object.keys(PLAIN).forEach(function (k) { out[k] = (f && typeof f[k] === 'function') ? f[k] : PLAIN[k]; });
        return out;
    }

    // ── the catalogue, the symbol table and the row codes, at call time ───────────────────────────────────
    var PIPE0 = { tubing: 1, casing: 1, liner: 1 };
    function _lib() { var L = G.WTS_schem_lib; return (L && typeof L.entry === 'function') ? L : null; }
    function _entry(kind) { var L = _lib(); if (!L) return null; try { return L.entry(kind); } catch (e) { return null; } }
    function _isPipe(kind) { if (_lib()) { var e = _entry(kind); return !!(e && e.pipe); } return _own(PIPE0, kind); }
    function _sym(kind) {
        var e = _entry(kind);
        if (e && typeof e.sym === 'string' && SYMBOL_KEYS.indexOf(e.sym) !== -1) return e.sym;
        if (_own(PIPE0, kind)) return 'pipe';
        return SYMBOL_KEYS.indexOf(kind) !== -1 ? kind : 'generic';
    }
    function _sinfo(sym) {
        var D = G.WTS_schem_draw, t = (D && _isObj(D.symbolInfo)) ? D.symbolInfo : null, i = (t && _own(t, sym)) ? t[sym] : null;
        return (_isObj(i) && _fin(i.minH) && i.minH > 0) ? i : null;
    }
    function _seals(sym) { var i = _sinfo(sym); return i ? i.seals === true : SEALS0.test(sym); }
    function _codes(M) {
        var S = G.WTS_schem;
        if (!S || typeof S.codes !== 'function') return {};
        try { var c = S.codes(M); return _isObj(c) ? c : {}; } catch (e) { return {}; }
    }

    // who is drawn inside whom: the engine's one rule (WTS_schem.nest, plan 19.4 R-NEST); without the engine nothing is nested
    function _nest(M) {
        var S = G.WTS_schem;
        if (!S || typeof S.nest !== 'function') return {};
        try { var c = S.nest(M); return _isObj(c) ? c : {}; } catch (e) { return {}; }
    }

    // ── what is in the model, with depths and effective sizes ──────────────────────────────────────────────
    // A blank size is drawn with schematic proportions (plan D7): nothing is stored, nothing is claimed.
    function _info(M) {
        var I = { strings: [], casing: [], tubing: [], lanes: [], perfs: [], plugs: [], forms: [], marks: [], lines: [], bot: 0, openHole: null, any: false, refs: [], seabed: null, nested: [], M: M };
        if (!_isObj(M)) return I;
        var src = _arr(M.strings).filter(function (s) { return _isObj(s) && Array.isArray(s.rows); });
        var nCas = src.filter(function (s) { return s.role === 'casing'; }).length, kCas = 0, bot = 0;
        src.forEach(function (s, si) {
            var cas = s.role === 'casing', P = _isObj(s.pipe) ? s.pipe : {}, top = (_fin(s.top_ft) && s.top_ft > 0) ? s.top_ft : 0, sized = _fin(P.od_in) && P.od_in > 0;
            var od = sized ? P.od_in : (cas ? 6 + 4 * (nCas - 1 - kCas) : 3), id = (_fin(P.id_in) && P.id_in > 0 && P.id_in < od) ? P.id_in : od * 0.86;
            var S = { id: String(s.id), role: cas ? 'casing' : 'tubing', kind: String(s.kind == null ? '' : s.kind), name: String(s.name == null ? '' : s.name), top: top, bot: top,
                      od: od, id_in: id, sized: sized, rank: cas ? kCas++ : 0, hole: (cas && _fin(s.hole_in) && s.hole_in > od) ? s.hole_in : null, toc: (cas && _fin(s.toc_ft)) ? s.toc_ft : null,
                      rows: [], seg: [], order: si, host: null, lane: 0, dx: 0, src: s };
            var d = top, lastOd = od, lastId = id, lastSized = sized, idKnown = _fin(P.id_in) && P.id_in > 0 && P.id_in < od, lastKnown = idKnown;
            s.rows.forEach(function (r, i) {
                if (!_isObj(r)) return;
                var len = (_fin(r.len_ft) && r.len_ft > 0) ? r.len_ft : 0, kind = String(r.kind), pipe = _isPipe(kind), ro, ri;
                if (pipe) {
                    var own = _fin(r.od_in) && r.od_in > 0, ownId = _fin(r.id_in) && r.id_in > 0;
                    ro = own ? r.od_in : od; ri = (ownId && r.id_in < ro) ? r.id_in : (ro === od ? id : ro * 0.86);
                    lastOd = ro; lastId = ri; lastSized = own || sized; lastKnown = (ownId && r.id_in < ro) || (ro === od && idKnown);
                } else { ro = lastOd; ri = lastId; }
                var lens = Array.isArray(r.lens_ft) ? r.lens_ft.filter(function (x) { return _fin(x) && x > 0; }) : null;
                S.rows.push({ id: String(r.id), i: i, n: S.rows.length + 1, kind: kind, name: r.name == null ? '' : String(r.name), label: r.label, top: d, bot: d + len, len: len,
                              pipe: pipe, sym: _sym(kind), od: ro, id_in: ri, sized: lastSized, idKnown: lastKnown,
                              ownOd: (!pipe && _fin(r.od_in) && r.od_in > 0) ? r.od_in : null, ownId: (!pipe && _fin(r.id_in) && r.id_in > 0) ? r.id_in : null,
                              state: typeof r.state === 'string' ? r.state : '', opts: _isObj(r.opts) ? r.opts : {}, barrier: r.barrier, grp: typeof r.grp === 'string' ? r.grp : '',
                              lenNom: r.lenNom === true, rating: _fin(r.rating_psi) ? r.rating_psi : null, measured: !!(lens && lens.length), lens: lens,
                              jt: (_fin(r.jt_ft) && r.jt_ft > 0) ? r.jt_ft : null, count: (_fin(r.count) && r.count > 0) ? r.count : null,
                              pen: (typeof r.pen === 'string' || typeof r.pen === 'number') ? String(r.pen).trim() : '' });
                d += len;
            });
            // tools above the first pipe run take the size of that run
            var p0 = -1, k;
            for (k = 0; k < S.rows.length && p0 < 0; k++) if (S.rows[k].pipe) p0 = k;
            for (k = 0; k < p0; k++) { S.rows[k].od = S.rows[p0].od; S.rows[k].id_in = S.rows[p0].id_in; S.rows[k].sized = S.rows[p0].sized; S.rows[k].idKnown = S.rows[p0].idKnown; }
            // the sections of one size (a tapered string has several)
            _segs(S);
            S.bot = d; if (d > bot) bot = d;
            I.strings.push(S); (cas ? I.casing : I.tubing).push(S);
        });
        function list(key, ok) { return _arr(M[key]).filter(function (x) { return _isObj(x) && ok(x); }); }
        I.perfs = list('perfs', function (p) { return _fin(p.top_ft) && _fin(p.bot_ft) && p.bot_ft > p.top_ft && p.top_ft >= 0; });
        I.plugs = list('plugs', function (p) { return _fin(p.top_ft) && p.top_ft >= 0; });
        I.forms = list('forms', function (f) { return _fin(f.top_ft) && f.top_ft >= 0; }).sort(function (a, b) { return a.top_ft - b.top_ft; });
        I.marks = list('marks', function (m) { return _fin(m.md_ft) && m.md_ft >= 0; });
        I.lines = list('lines', function (l) { return typeof l.sid === 'string' && typeof l.toRow === 'string'; });
        if (_isObj(M.openHole) && _fin(M.openHole.td_ft) && M.openHole.td_ft > 0) {
            I.openHole = { td: M.openHole.td_ft, dia: (_fin(M.openHole.dia_in) && M.openHole.dia_in > 0) ? M.openHole.dia_in : null };
            if (I.openHole.td > bot) bot = I.openHole.td;
        }
        I.perfs.forEach(function (p) { if (p.bot_ft > bot) bot = p.bot_ft; });
        I.plugs.forEach(function (p) { var b = _fin(p.bot_ft) && p.bot_ft > p.top_ft ? p.bot_ft : p.top_ft; if (b > bot) bot = b; });
        I.forms.forEach(function (f) { var b = _fin(f.bot_ft) && f.bot_ft > f.top_ft ? f.bot_ft : f.top_ft; if (b > bot) bot = b; });
        I.marks.forEach(function (m) { if (m.md_ft > bot) bot = m.md_ft; });
        // reference levels below the datum: ground level, sea level and seabed (elevations above sea level, water depth)
        var R = _isObj(M.ref) ? M.ref : {}, el = _fin(R.elev_ft) ? R.elev_ft : null, gl = _fin(R.gl_ft) ? R.gl_ft : null, wd = _fin(R.water_ft) && R.water_ft > 0 ? R.water_ft : null;
        var off = R.offshore === true || wd !== null;
        if (!off && el !== null && gl !== null && el - gl > EPS) I.refs.push({ kind: 'gl', md: el - gl });
        if (off && el !== null && el > EPS) I.refs.push({ kind: 'msl', md: el });
        if (off && el !== null && el >= 0 && wd !== null) I.refs.push({ kind: 'seabed', md: el + wd });
        I.refs = I.refs.filter(function (x) { return bot > 0 && x.md <= bot + EPS; });
        I.refs.forEach(function (x) { if (x.kind === 'seabed') I.seabed = x.md; });
        I.bot = bot; I.any = bot > 0;
        _hosts(I);
        _lanes(I);
        return I;
    }
    function _segs(S) {
        S.seg = [];
        S.rows.forEach(function (r) {
            var g = S.seg.length ? S.seg[S.seg.length - 1] : null;
            if (g && Math.abs(g.od - r.od) < 1e-9 && Math.abs(g.id - r.id_in) < 1e-9) g.bot = r.bot;
            else S.seg.push({ top: r.top, bot: r.bot, od: r.od, id: r.id_in, sized: r.sized, idKnown: r.idKnown });
        });
    }
    // strings inside another one (plan 19.7): S.host, and the sizes they are drawn with. A run without an OD is drawn at NO_OD of the host's pipe
    // bore, one that does not pass at TIGHT_OD of it, a tool wider than the bore as wide as the bore; r.trueOd keeps the entered size for every
    // text. A host without rows is not drawn: a string in it then stands on its own.
    var INJ_OD = 0.25;                                                       // an injection string without a size (release 6.1): as wide as the smallest usual one, dashed
    var NO_OD = 0.55, TIGHT_OD = 0.8, NEST_GAP = 0.02, HOST_GAP = 3, SEAT_IN = { seal: 1, latch: 1 }, SEAT_AT = /^(nipple|nipple_nogo|pbr|packer.*)$/;
    function _hosts(I) {
        var N = _nest(I.M), by = {};
        I.tubing.forEach(function (S) { if (!_own(by, S.id)) by[S.id] = S; });
        I.tubing.forEach(function (S) {
            var q = _own(N, S.id) ? N[S.id] : null, H = q && _own(by, q.host) ? by[q.host] : null;
            if (!H || H === S || H.host || !S.rows.length || !H.rows.length || by[S.id] !== S) return;
            S.host = H; I.nested.push(S);
        });
        I.nested.forEach(function (S) {
            var H = S.host, lo = Math.max(S.top, H.top), hi = Math.min(S.bot, H.bot), bore = Infinity, p0;
            H.rows.forEach(function (r) { if (r.pipe && r.top < hi - EPS && r.bot > lo + EPS) bore = Math.min(bore, r.id_in); });
            if (bore === Infinity) H.rows.forEach(function (r) { if (r.pipe) bore = Math.min(bore, r.id_in); });
            if (bore === Infinity) bore = H.id_in;
            S.rows.forEach(function (r) {
                var od = r.od, id = r.id_in, mid = (r.top + r.bot) / 2, hr = mid >= H.top - EPS && mid <= H.bot + EPS ? _rowAt(H, mid) : null, a = hr ? { id: hr.id_in } : _around(I, mid);
                r.trueOd = od; r.trueId = id;
                if (!r.sized && S.src.inject) { r.od = INJ_OD; r.id_in = INJ_OD * 0.6; }
                else if (!r.sized) { r.od = NO_OD * bore; r.id_in = r.od * 0.86; }
                else if (od > bore - NEST_GAP) { r.od = TIGHT_OD * bore; r.id_in = r.od * id / od; }
                if (r.od !== od && r.ownId && r.ownId > r.od) r.ownId = null;
                if (r.ownOd && a && r.ownOd > a.id) r.ownOd = a.id;
                if (hr && _own(SEAT_IN, r.sym) && SEAT_AT.test(hr.sym)) r.ownOd = hr.id_in;      // landed in a nipple or seal bore: drawn seated
            });
            p0 = S.rows.filter(function (r) { return r.pipe; })[0] || S.rows[0];
            S.trueOd = p0.sized ? p0.trueOd : null; S.od = p0.od; S.id_in = p0.id_in;
            _segs(S);
        });
    }
    // what a string stands in at a depth, inches: the row of its host while the host is there, else the casing or hole ({id, od, S} as _around)
    function _boreAround(I, S, md) {
        var H = S.host;
        if (H && md >= H.top - EPS && md <= H.bot + EPS) { var r = _rowAt(H, md); if (r) return { id: Math.min(r.id_in, r.ownId || Infinity), od: null, S: H }; }
        return _around(I, md);
    }
    // the widest pipe / tool OD and the narrowest bore of a string over [lo, hi]
    function _over(S, lo, hi) { return S.rows.filter(function (r) { return Math.min(r.bot, hi) - Math.max(r.top, lo) > -EPS; }); }
    function _maxOd(S, lo, hi) { var w = 0; _over(S, lo, hi).forEach(function (r) { w = Math.max(w, r.od, r.ownOd || 0); }); return w || S.od; }
    function _rowAt(S, md) { var a = null; S.rows.forEach(function (r) { if (!a && md >= r.top - EPS && md <= r.bot + EPS) a = r; }); return a; }
    // the strings that hang in the casing or stand on their own (S.host is set by _hosts) are side by side in lanes: the long string (else the
    // deepest) in the centre, the next ones to the right, then left; a string inside another one is in the lane of its host and never makes one
    function _lanes(I) {
        var inner = I.tubing.filter(function (S) { return S.rows.length && S.bot > S.top + EPS; });
        var span = function (A, B) { return Math.min(A.bot, B.bot) - Math.max(A.top, B.top); };
        var free = inner.filter(function (S) { return !S.host; });
        if (!free.length) return;
        var prim = free.filter(function (S) { return S.kind === 'long'; })[0] || free.slice().sort(function (a, b) { return (b.bot - a.bot) || (a.order - b.order); })[0];
        var lanes = [{ p: 0, list: [prim] }], seq = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
        free.forEach(function (S) {
            if (S === prim) return;
            var spot = null;
            lanes.slice().sort(function (a, b) { return (Math.abs(a.p) - Math.abs(b.p)) || (b.p - a.p); }).forEach(function (L) {
                if (!spot && L.list.every(function (T) { return !(span(T, S) > EPS); })) spot = L;
            });
            if (!spot) {
                var p = seq.filter(function (q) { return !lanes.some(function (L) { return L.p === q; }); })[0];
                spot = { p: p === undefined ? 6 + lanes.length : p, list: [] }; lanes.push(spot);
            }
            spot.list.push(S); S.lane = spot.p;
        });
        I.nested.forEach(function (S) { S.lane = S.host.lane; });
        I.lanes = lanes.sort(function (a, b) { return a.p - b.p; });
    }
    // the lane offsets in px from a radius function per string: lane 0 in the centre, the others packed outward with a gap
    function _laneOff(I, rOfS, gap) {
        var off = { 0: 0 }, wid = {}, span = 0;
        I.lanes.forEach(function (L) { var w = 0; L.list.forEach(function (S) { var f = rOfS(S); S.rows.forEach(function (r) { w = Math.max(w, f(r.od)); }); }); wid[L.p] = w; });
        span = wid[0] || 0;
        [1, -1].forEach(function (sg) {
            var at = wid[0] || 0;
            for (var k = 1; _own(wid, sg * k); k++) { off[sg * k] = sg * (at + gap + wid[sg * k]); at += gap + 2 * wid[sg * k]; if (at > span) span = at; }
        });
        I.lanes.forEach(function (L) { if (!_own(off, L.p)) { span += gap + 2 * wid[L.p]; off[L.p] = span - wid[L.p]; } });
        return { off: off, span: span, n: I.lanes.length };
    }
    // the innermost casing around a depth: {id, od, S} in inches, the open hole, or null
    function _segAt(S, md) { var a = null; S.seg.forEach(function (g) { if (!a && md >= g.top - EPS && md <= g.bot + EPS) a = g; }); return a || (S.seg.length ? S.seg[S.seg.length - 1] : { od: S.od, id: S.id_in }); }
    function _around(I, md) {
        var best = null, bg = null;
        I.casing.forEach(function (S) {
            if (!S.rows.length || md < S.top - EPS || md > S.bot + EPS) return;
            var g = _segAt(S, md);
            if (!bg || g.id <= bg.id) { best = S; bg = g; }
        });
        if (best) return { id: bg.id, od: bg.od, S: best };
        if (I.openHole && md <= I.openHole.td + EPS) return { id: I.openHole.dia || _ohDefault(I), od: null, S: null };
        return null;
    }
    function _ohDefault(I) { var d = _deepest(I); return d ? _segAt(d, d.bot).id * 0.92 : 8; }
    // the deepest shoe that cases the hole: a slotted liner hangs in the open hole and does not (as the checks read it; plan 17.4)
    function _deepest(I) { var b = null; I.casing.forEach(function (S) { if (S.kind !== 'slotted' && S.rows.length && (!b || S.bot > b.bot)) b = S; }); return b; }
    // the boundary outside casing string S at a depth: the casing that encloses it there (its bore), else the hole S was run in
    function _outerAt(I, S, md) {
        var me = _segAt(S, md), best = null;
        I.casing.forEach(function (T) {
            if (T === S || !T.rows.length || md < T.top - EPS || md > T.bot + EPS) return;
            var g = _segAt(T, md);
            if (g.id > me.od + 1e-9 && (!best || g.id < best)) best = g.id;
        });
        if (best !== null) return best;
        if (S.hole) return S.hole;
        if (I.openHole && I.openHole.dia && I.openHole.dia > me.od) return I.openHole.dia;
        return null;
    }
    function _view(M, o, key, def) { if (o && o[key] !== undefined && o[key] !== null) return o[key]; var v = _isObj(M) && _isObj(M.view) ? M.view[key] : undefined; return v === undefined ? def : v; }

    // ── radial map ─────────────────────────────────────────────────────────────────────────────────────────
    // REF_RATIO: the largest inner-string pipe takes at most 1 / 2.4 of the well width, so a tubing string with no casing around it is
    // drawn as a pipe, not as two bars at the column edges (a ratio, never a size from memory, plan D7).
    var REF_RATIO = 2.4, LANE_GAP = 6;
    // o.squeeze (the narrow layout): when the minimum gaps do not fit the width asked for, they are scaled down step by step
    function _radial(I, o) {
        o = o || {};
        var r0 = _radial1(I, o, 1), steps = [0.8, 0.65, 0.5, 0.4, 0.3];
        for (var k = 0; o.squeeze && k < steps.length && r0.width > o.width + 0.01; k++) r0 = _radial1(I, o, steps[k]);
        return r0;
    }
    // Diameters are placed in families of concentric parts: the casing strings with the centre lane (and the strings inside it) are
    // one family; each other lane of side-by-side strings is a family of its own, so its sizes do not push the centre string's walls apart.
    function _radial1(I, o, sq) {
        var MIN_BORE = 7 * sq, MIN_WALL = 2.5 * sq, MIN_ANN = 5 * sq, WELL_PAD = sq < 1 ? 6 : 12, GAP_PX = LANE_GAP * sq;
        var want = (_fin(o.width) && o.width > 60) ? o.width : 210, tubMax = 0, laneMax = 0, multi = I.lanes.length > 1;
        function key(d) { return Math.round(d * 1e4); }
        function famOf(S) { return S.role === 'casing' ? 0 : S.lane; }
        // the pipe of a string inside another one keeps HOST_GAP px to the next size around it; the room for it comes from the inner bore
        var inOd = {}, NEXT_ANN = Math.max(MIN_ANN, HOST_GAP);
        I.nested.forEach(function (S) { S.rows.forEach(function (r) { inOd[S.lane + ':' + key(r.od)] = 1; }); });
        // a tool as wide as a casing wall gets no step of its own between that casing's ID and OD: it would draw the wall thick over the whole well
        var wallsC = [];
        I.casing.forEach(function (S) { if (S.rows.length) S.seg.forEach(function (g) { if (_fin(g.id) && _fin(g.od)) wallsC.push([g.id, g.od]); }); });
        // nor does a tool bore of the host that falls inside the wall of the string in it (a valve bore too small for the string)
        I.nested.forEach(function (S) { S.seg.forEach(function (g) { wallsC.push([g.id, g.od]); }); });
        function inWall(d) { return wallsC.some(function (w) { return d > w[0] + 1e-9 && d < w[1] - 1e-9; }); }
        function family(p) {
            var ds = [], walls = {}, u = [];
            var add = function (d) { if (_fin(d) && d > 0) ds.push(d); };
            I.strings.forEach(function (S) {
                if (famOf(S) !== p) return;
                add(S.od); add(S.id_in); add(S.hole); walls[key(S.id_in) + ':' + key(S.od)] = 1;
                S.rows.forEach(function (r) { add(r.od); add(r.id_in); walls[key(r.id_in) + ':' + key(r.od)] = 1; if (r.ownOd && !inWall(r.ownOd)) add(r.ownOd); if (r.ownId && r.ownId < (r.ownOd || r.od) && !inWall(r.ownId)) add(r.ownId); });
            });
            if (p === 0 && I.openHole && I.openHole.dia) add(I.openHole.dia);
            ds.sort(function (a, b) { return a - b; }).forEach(function (d) { if (!u.length || key(d) !== key(u[u.length - 1])) u.push(d); });
            if (!u.length) u = [p === 0 ? 4 : 3];
            return { u: u, walls: walls, p: p };
        }
        I.tubing.forEach(function (S) { S.rows.forEach(function (r) { if (r.od > tubMax) tubMax = r.od; if (S.lane === 0 && r.od > laneMax) laneMax = r.od; }); if (S.od > tubMax) tubMax = S.od; });
        var F0 = family(0), FL = I.lanes.filter(function (L) { return L.p !== 0; }).map(function (L) { return { p: L.p, f: family(L.p) }; });
        function interp(u, r, d) {
            if (d <= u[0]) return r[0] * d / u[0];
            for (var i = 1; i < r.length; i++) if (d <= u[i]) return r[i - 1] + (d - u[i - 1]) / (u[i] - u[i - 1]) * (r[i] - r[i - 1]);
            return r[r.length - 1];
        }
        function radiiOf(f, kpx, at) {
            var r = [], u = f.u, done = !at, bore = I.nested.some(function (S) { return S.lane === f.p; }) ? Math.max(2, MIN_BORE - (NEXT_ANN - MIN_ANN)) : MIN_BORE;
            u.forEach(function (d, i) {
                var prop = kpx * d / 2;
                if (i === 0) { r.push(Math.max(bore, prop)); return; }
                var v = Math.max(r[i - 1] + (f.walls[key(u[i - 1]) + ':' + key(d)] ? MIN_WALL : (inOd[f.p + ':' + key(u[i - 1])] ? NEXT_ANN : MIN_ANN)), prop);
                if (!done && d > laneMax + 1e-9) { done = true; v = Math.max(v, at(r) + MIN_ANN); }
                r.push(v);
            });
            return r;
        }
        // the main family at a scale: strings side by side are held by the first diameter beyond the centre lane (the casing around them)
        function radii(kpx) {
            var lanes = {};
            FL.forEach(function (x) { lanes[x.p] = { u: x.f.u, r: radiiOf(x.f, kpx, null) }; });
            var r = radiiOf(F0, kpx, multi ? function (rp) {
                return _laneOff(I, function (S) { var q = famOf(S) === 0 ? { u: F0.u, r: rp } : lanes[S.lane]; return function (d) { return q ? interp(q.u, q.r, d) : 0; }; }, GAP_PX).span;
            } : null);
            return { r: r, lanes: lanes };
        }
        var u = F0.u, R = Math.max(want / 2 - WELL_PAD, 20), dmax = u[u.length - 1], kpx = 2 * R / Math.max(dmax, REF_RATIO * tubMax), Z = radii(kpx);
        if (Z.r[Z.r.length - 1] > R + 0.01) {                                // the minimum gaps need room: take it from the scale first
            var lo = 0, hi = kpx;
            for (var it = 0; it < 40; it++) { var mid = (lo + hi) / 2; if (radii(mid).r[u.length - 1] > R) hi = mid; else lo = mid; }
            kpx = lo; Z = radii(kpx);
        }
        function mk(uu, rr) {
            var dm = uu[uu.length - 1];
            return function (d) {
                if (!_fin(d) || d <= 0) return 0;
                if (d <= uu[0]) return rr[0] * d / uu[0];
                for (var i = 1; i < uu.length; i++) if (d <= uu[i]) return rr[i - 1] + (d - uu[i - 1]) / (uu[i] - uu[i - 1]) * (rr[i] - rr[i - 1]);
                return rr[rr.length - 1] + (d - dm) * Math.max(kpx, 0.5) / 2;
            };
        }
        var rOf = mk(u, Z.r), byLane = {};
        Object.keys(Z.lanes).forEach(function (p) { byLane[p] = mk(Z.lanes[p].u, Z.lanes[p].r); });
        function rOfS(S) { return (S && S.role !== 'casing' && S.lane !== 0 && _own(byLane, S.lane)) ? byLane[S.lane] : rOf; }
        return { rOf: rOf, rOfS: rOfS, width: Math.max(want, 2 * (Z.r[Z.r.length - 1] + WELL_PAD)), gap: GAP_PX, pad: WELL_PAD };
    }
    function radial(M, o) { var R = _radial(_info(M), o); return { rOf: R.rOf, width: R.width }; }

    // ── depth map ──────────────────────────────────────────────────────────────────────────────────────────
    var PAD_T = 26, PAD_B = 16, TOOL_MIN = 26, PIPE_MIN = 6, PIPE_CAP = 60, TOOL_CAP = 90, PX_PER_FT = 1.6, TRUE_H = 900, RO_CAP = 15, PERF_LOW = 17, STEP_GAP = 16, TOOL_LOW = 0.6;
    // the minimum band of a row that is not pipe: its symbol's smallest legible height on a pipe of half-width ro (the factor capped at
    // RO_CAP / 6, so a casing accessory does not take a hundred pixels); surface keys stand above the datum and keep the plain minimum
    function _minBand(sym, ro) {
        var i = _sinfo(sym);
        if (!i || i.wide || _own(SURFACE, sym)) return TOOL_MIN;
        return i.minH * Math.max(1, Math.min(_fin(ro) ? ro : 6, RO_CAP) / 6);
    }
    // the least a row's band gives up to on a drawing of bounded height before everything shrinks: the symbol's own minimum
    function _floorBand(sym) { var i = _sinfo(sym); return (!i || i.wide || _own(SURFACE, sym)) ? TOOL_MIN : i.minH; }
    function _breaks(I) {
        var d = [0, I.bot];
        I.strings.forEach(function (S) { d.push(S.top); S.rows.forEach(function (r) { d.push(r.bot); }); if (S.toc !== null) d.push(S.toc); });
        I.perfs.forEach(function (p) { d.push(p.top_ft, p.bot_ft); });
        I.plugs.forEach(function (p) { d.push(p.top_ft); if (_fin(p.bot_ft)) d.push(p.bot_ft); });
        I.forms.forEach(function (f) { d.push(f.top_ft); if (_fin(f.bot_ft)) d.push(f.bot_ft); });
        I.marks.forEach(function (m) { d.push(m.md_ft); });
        I.refs.forEach(function (x) { d.push(x.md); });
        if (I.openHole) d.push(I.openHole.td);
        d = d.filter(function (x) { return _fin(x) && x >= 0 && x <= I.bot; }).sort(function (a, b) { return a - b; });
        var out = [];
        d.forEach(function (x) { if (!out.length || x - out[out.length - 1] > EPS) out.push(x); });
        return out;
    }
    // G = the geometry of _geom: {I, rad, rowMin(S, r), plugMin(p), stack, padT, padB}
    function _map(Q, o) {
        o = o || {};
        var I = Q.I, zoom = (_fin(o.zoom) && o.zoom > 0) ? Math.min(Math.max(o.zoom, 0.1), 20) : 1, fit = o.scale !== 'true';
        var bk = I.any ? _breaks(I) : [0, 1], m = bk.length - 1, h = [], short = [], tool = [], k, total = 0, PT = Q.padT, PB = Q.padB;
        var avail = (_fin(o.height) && o.height > PT + PB + 20) ? o.height - PT - PB : null;
        if (!fit) {
            var px = (avail !== null ? avail : TRUE_H * zoom) / Math.max(bk[m] - bk[0], EPS);
            for (k = 0; k < m; k++) { h.push(Math.max((bk[k + 1] - bk[k]) * px, 0.01)); short.push(false); }
        } else {
            var need = [], needF = [], mins = [];
            for (k = 0; k < m; k++) { tool.push(false); need.push(0); needF.push(0); mins.push(PIPE_MIN); }
            var cover = function (t, b, fn) { for (var j = 0; j < m; j++) if (bk[j] >= t - EPS && bk[j + 1] <= b + EPS) fn(j, (bk[j + 1] - bk[j]) / Math.max(b - t, EPS)); };
            // a row that is not pipe: one height for the row (its minimum, else its length up to TOOL_CAP), spread by depth over its intervals
            I.strings.forEach(function (S) {
                S.rows.forEach(function (r) {
                    if (r.pipe || !(r.len > 0)) return;
                    var mn = Q.rowMin(S, r), H = Math.max(mn, Math.min(r.len * PX_PER_FT, Math.max(TOOL_CAP, mn))), Hf = Math.min(H, Q.rowFloor(S, r));
                    cover(r.top, r.bot, function (j, f) { tool[j] = true; if (H * f > need[j]) need[j] = H * f; if (Hf * f > needF[j]) needF[j] = Hf * f; });
                });
            });
            I.perfs.forEach(function (p) { cover(p.top_ft, p.bot_ft, function (j, f) { if (16 * f > mins[j]) mins[j] = 16 * f; }); });
            I.plugs.forEach(function (p) {
                var mn = Q.plugMin(p);
                if (_fin(p.bot_ft) && p.bot_ft > p.top_ft + EPS) cover(p.top_ft, p.bot_ft, function (j, f) { if (mn * f > mins[j]) mins[j] = mn * f; });
                else for (var j = 0; j < m; j++) if (Math.abs(bk[j] - p.top_ft) <= EPS) { tool[j] = true; if (mn > need[j]) need[j] = mn; if (mn > needF[j]) needF[j] = mn; }    // a plug at a point: the band below its depth
            });
            // a stack below the reference (on the seabed, or on a wellhead at ground level) stands in the interval that ends there: its full height at any zoom (the zoom multiplies need below)
            if (Q.stack.md > 0 && Q.stack.h > 0) for (k = 0; k < m; k++) if (Math.abs(bk[k + 1] - Q.stack.md) <= EPS) { var sh = Q.stack.h / Math.min(zoom, 1); tool[k] = true; if (sh > need[k]) need[k] = sh; if (Q.stack.h > needF[k]) needF[k] = Q.stack.h; }
            var nat = [], flo = [];
            for (k = 0; k < m; k++) {
                var want = (bk[k + 1] - bk[k]) * PX_PER_FT;
                if (tool[k]) { short.push(false); nat.push(Math.max(need[k], mins[k]) * zoom); flo.push(Math.min(nat[k], Math.max(needF[k], mins[k]) * zoom)); }
                else { short.push(want > PIPE_CAP + 0.5); nat.push(Math.max(mins[k], Math.min(want, PIPE_CAP)) * zoom); flo.push(Math.min(2, nat[k])); }
                total += nat[k];
            }
            h = nat;
            if (avail !== null && total > avail) {
                // the steps of the casing programme stay apart: between two neighbouring shoes, liner tops, cement tops and surface levels at least
                // STEP_GAP px, shared by depth over the plain intervals between them (review desktop-02)
                var keys = [0]; I.casing.forEach(function (S) { if (!S.rows.length) return; keys.push(S.bot); if (S.top > EPS) keys.push(S.top); if (S.toc !== null) keys.push(S.toc); });
                I.refs.forEach(function (x) { keys.push(x.md); }); if (I.openHole) keys.push(I.openHole.td);
                keys = keys.filter(function (x) { return _fin(x) && x >= 0 && x <= I.bot + EPS; }).sort(function (a, b) { return a - b; });
                for (var q = 1; q < keys.length; q++) {
                    if (keys[q] - keys[q - 1] <= EPS) continue;
                    var have = 0, plainD = 0;
                    for (k = 0; k < m; k++) if (bk[k] >= keys[q - 1] - EPS && bk[k + 1] <= keys[q] + EPS) { have += flo[k] * (tool[k] ? TOOL_LOW : 1); if (!tool[k]) plainD += bk[k + 1] - bk[k]; }
                    if (have < STEP_GAP && plainD > 0) for (k = 0; k < m; k++) if (!tool[k] && bk[k] >= keys[q - 1] - EPS && bk[k + 1] <= keys[q] + EPS) {
                        flo[k] += (STEP_GAP - have) * (bk[k + 1] - bk[k]) / plainD; if (nat[k] < flo[k]) nat[k] = flo[k];
                    }
                }
                // an open interval stays an interval: at least PERF_LOW px, so several shots show (review desktop-13)
                I.perfs.forEach(function (p) {
                    var hv = 0, pd = 0, j;
                    for (j = 0; j < m; j++) if (bk[j] >= p.top_ft - EPS && bk[j + 1] <= p.bot_ft + EPS) { hv += flo[j] * (tool[j] ? TOOL_LOW : 1); if (!tool[j]) pd += bk[j + 1] - bk[j]; }
                    if (hv < PERF_LOW && pd > 0) for (j = 0; j < m; j++) if (!tool[j] && bk[j] >= p.top_ft - EPS && bk[j + 1] <= p.bot_ft + EPS) { flo[j] += (PERF_LOW - hv) * (bk[j + 1] - bk[j]) / pd; if (nat[j] < flo[j]) nat[j] = flo[j]; }
                });
                // shrink the plain intervals first (down to 2 px or their share of a step), then the rows that are not pipe from their preferred
                // band down to their symbol's own minimum, then to TOOL_LOW of it; only when that is still too high does everything shrink
                var fixed = 0, floor = 0, fixF = 0;
                for (k = 0; k < m; k++) { if (tool[k]) { fixed += nat[k]; fixF += flo[k]; } else floor += flo[k]; }
                if (fixed + floor > avail && fixF + floor <= avail) {
                    var t = fixed > fixF ? (avail - floor - fixF) / (fixed - fixF) : 0;
                    h = nat.map(function (x, j) { return tool[j] ? flo[j] + t * (x - flo[j]) : flo[j]; });
                } else if (fixed + floor <= avail) {
                    var lo = 0, hi = 1, f, sum;
                    for (var it = 0; it < 40; it++) {
                        f = (lo + hi) / 2; sum = fixed;
                        for (k = 0; k < m; k++) if (!tool[k]) sum += Math.max(flo[k], nat[k] * f);
                        if (sum > avail) hi = f; else lo = f;
                    }
                    h = nat.map(function (x, j) { return tool[j] ? x : Math.max(flo[j], x * lo); });
                } else {
                    var tl = fixF > 0 ? Math.max(TOOL_LOW, Math.min(1, (avail - floor) / fixF)) : 1, g = Math.min(1, avail / (fixF * tl + floor));
                    h = nat.map(function (x, j) { return flo[j] * (tool[j] ? tl : 1) * g; });
                }
            }
        }
        var ys = [PT], breaks = [];
        for (k = 0; k < m; k++) { ys.push(ys[k] + h[k]); breaks.push({ md0: bk[k], md1: bk[k + 1], y0: ys[k], y1: ys[k + 1], short: !!short[k] }); }
        function yOf(md) {
            if (!(md > bk[0])) return ys[0];
            if (md >= bk[m]) return ys[m];
            var a = 0, b = m;
            while (b - a > 1) { var c = (a + b) >> 1; if (bk[c] <= md) a = c; else b = c; }
            return ys[a] + (md - bk[a]) / (bk[b] - bk[a]) * (ys[b] - ys[a]);
        }
        function mdOf(y) {
            if (!(y > ys[0])) return bk[0];
            if (y >= ys[m]) return bk[m];
            var a = 0, b = m;
            while (b - a > 1) { var c = (a + b) >> 1; if (ys[c] <= y) a = c; else b = c; }
            return bk[a] + (y - ys[a]) / (ys[b] - ys[a]) * (bk[b] - bk[a]);
        }
        return { yOf: yOf, mdOf: mdOf, height: ys[m] + PB, breaks: breaks };
    }

    // cement is never drawn standing in the air or in the sea: above ground level (on land) or above the seabed (outside the outermost casing; between two casings of an
    // offshore well it may stand higher) (plan 17.8, user-16) -> the highest depth of the cement of S at md
    function _cemFrom(I, S, md) {
        var r = _isObj(I.M) && _isObj(I.M.ref) ? I.M.ref : {}, out = !I.casing.some(function (x) { return x !== S && x.rows.length && x.od > S.od && md > x.top - EPS && md < x.bot + EPS; }), el = _fin(r.elev_ft) ? r.elev_ft : null, wd = _fin(r.water_ft) && r.water_ft > 0 ? r.water_ft : null;
        if (el === null) return 0;
        return Math.max(0, r.offshore === true || wd !== null ? (wd !== null && out ? el + wd : 0) : (_fin(r.gl_ft) ? el - r.gl_ft : 0));
    }
    // ── the surface stack: wellhead and equipment standing on the datum line (or a subsea tree on the seabed) ─
    // natural height of a surface key = minH × max(1, hs / 6) (the symbol files' rule), capped at STACK_K × minH; on a bounded drawing the
    // whole stack takes at most a fifth of the height (the symbols turn squat, never off)
    var STACK_K = 1.25, STACK_SHARE = 0.2, HEAD_MAX = 200;      // HEAD_MAX (ft): a casing that starts deeper hangs in no wellhead
    function _stack(I, M, rad, halfW, o) {
        var S0 = { list: [], h: 0, at: 'datum', md: 0, byRow: {} }, surf = _isObj(M) && _isObj(M.surface) ? M.surface : null;
        var rows = [];
        I.tubing.forEach(function (S) { S.rows.forEach(function (r) { if (_own(SURFACE, r.sym)) rows.push({ S: S, r: r }); }); });
        if (!surf && !rows.length) return S0;
        var sub = !!(surf && surf.kind === 'subsea' && I.seabed !== null), base = sub ? I.seabed : 0, near = function (S) { return Math.abs(S.top - base) <= 1.5; };
        // casing hung below the reference (a wellhead at ground level, 18 ft below the rig floor): the equipment stands on that wellhead
        if (!sub && !I.strings.some(function (S) { return S.rows.length && near(S); })) {
            var hd = I.casing.filter(function (S) { return S.rows.length && S.kind !== 'liner' && S.kind !== 'slotted' && !S.host; }).reduce(function (a, S) { return Math.min(a, S.top); }, Infinity);
            if (_fin(hd) && hd <= HEAD_MAX) base = hd;
        }
        S0.at = sub ? 'seabed' : (base > 0 ? 'head' : 'datum'); S0.md = base;
        var lim = Math.max(10, halfW - 2), cas = I.casing.filter(function (S) { return S.rows.length && near(S); });
        var heads = cas.filter(function (S) { return S.kind !== 'conductor'; }).length || cas.length;
        var inner = I.tubing.filter(function (S) { return S.rows.length && !S.host && near(S); })[0] || null, tr = inner ? inner.rows.filter(function (r) { return r.pipe; })[0] : null;
        var fI = rad.rOfS(inner), tRo = fI(tr ? tr.od : (inner ? inner.od : 3)), tRi = fI(tr ? tr.id_in : (inner ? inner.id_in : 2.6));
        var hanger = !!(inner && inner.rows.some(function (r) { return r.sym === 'hanger_tbg'; }));
        // each part's horizontal unit hs keeps its widest reach (wings, outlets, wheels) inside the half width; the symbol gets ro = hs and
        // a box wide enough that it draws at exactly that unit (it takes hs = min(ro, (3.2 rc - 0.6) / 5.2))
        function el(sym, ro, ri, opts, row) {
            var i = _sinfo(sym), mh = i ? i.minH : 30, op = opts || {}, rm = Math.max(_reach(sym, op, -1), _reach(sym, op, 1)), hs = Math.max(0.5, Math.min(ro, (lim - 1) / rm));
            S0.list.push({ sym: sym, ro: hs, ri: Math.max(0, Math.min(ri, hs * 0.95)), rc: Math.max(hs + 0.5, (5.2 * hs + 0.6) / 3.2 + 0.01), hs: hs, opts: op,
                           reachL: _reach(sym, op, -1) * hs, reachR: _reach(sym, op, 1) * hs, h: Math.min(mh * Math.max(1, hs / 6), mh * STACK_K), row: row || null });
        }
        if (cas.length) {
            var oc = cas.slice().sort(function (a, b) { return b.od - a.od; }), wR = rad.rOf((oc.filter(function (S) { return S.kind !== 'conductor'; })[0] || oc[0]).od);
            var ic = cas.slice().sort(function (a, b) { return a.id_in - b.id_in; })[0];
            el('wellhead', wR / 1.55, rad.rOf(ic.id_in), { heads: Math.max(1, Math.min(6, heads)), hanger: !hanger });
        }
        rows.forEach(function (x) { if (near(x.S) || x.S.top <= EPS) { el(x.r.sym, Math.min(tRo, 9), tRi, Object.assign({}, x.r.opts), x); S0.byRow[x.r.id] = 1; } });
        if (surf) {
            var sym = { tree: 'tree', flowhead: 'flowhead', bop: 'bop', subsea: 'tree' }[surf.kind] || 'tree';
            if (!S0.list.some(function (e) { return e.sym === sym; })) el(sym, Math.min(tRo, 9), tRi, {});
        }
        S0.h = S0.list.reduce(function (a, e) { return a + e.h; }, 0);
        var cap = (_fin(o.height) && o.height > 0) ? o.height * STACK_SHARE : Infinity;
        if (S0.h > cap) { var k = cap / S0.h; S0.list.forEach(function (e) { e.h *= k; }); S0.h = cap; }
        return S0;
    }

    // ── geometry: columns, radial map, lanes, surface stack and depth map (layout, svg and map share it) ─────
    var NARROW_W = 480, FS_COMPACT = 11;
    function _numSid(I, o) {
        var s = (o && typeof o.sid === 'string') ? I.strings.filter(function (S) { return S.id === o.sid && S.rows.length; })[0] : null;
        if (s) return s.id;
        var L0 = I.lanes.filter(function (L) { return L.p === 0; })[0];
        return L0 && L0.list.length ? L0.list[0].id : null;
    }
    function _groups(I) {
        var out = [];
        I.strings.forEach(function (S) {
            var cur = null;
            S.rows.forEach(function (r) {
                if (r.grp && cur && cur.tag === r.grp) { cur.bot = r.bot; cur.n++; return; }
                cur = r.grp ? { S: S, tag: r.grp, top: r.top, bot: r.bot, n: 1 } : null;
                if (cur) out.push(cur);
            });
        });
        return out;
    }
    // the valves of a host that a string inside it holds open (WTS_schem.innerOf, only for a string that says so): {<row id>: name of the string}
    function _heldOpen(M, ctx, I) {
        var S = G.WTS_schem, out = {};
        if (!I.nested.length || !S || typeof S.innerOf !== 'function') return out;
        I.nested.forEach(function (x) {
            if (!x.src.in) return;
            try { var q = S.innerOf(M, x.id, ctx); _arr(q && q.valves).forEach(function (id) { out[id] = x.name || 'the string inside'; }); } catch (e) { /* drawn as stored */ }
        });
        return out;
    }
    function _geom(M, ctx, o) {
        o = o || {};
        var I = _info(M), F = _fmt(o), narrow = _fin(o.width) && o.width > 0 && o.width < NARROW_W, compact = o.compact === true || narrow, fs = narrow ? 10 : (compact ? FS_COMPACT : 11);
        var labelsMode = _view(M, o, 'labels', 'tools'), tv = (ctx && typeof ctx.tvdAt === 'function') ? ctx.tvdAt : null;
        var showRock = _view(M, o, 'rock', true) !== false && I.forms.length > 0, showShoes = _view(M, o, 'shoes', true) !== false && I.casing.some(function (S) { return S.rows.length; });
        var showTvd = !narrow && !!tv && I.any && _view(M, o, 'tvd', false) === true, numSid = _numSid(I, o), showNums = !narrow && !!numSid && _view(M, o, 'numbers', true) !== false;
        var groups = _groups(I), barriers = _view(M, o, 'barriers', false) === true;
        // the ruler holds its longest value (the deepest one, in the display unit and number format) beside the tick marks
        // and its header ('MD (m)', 'TVD (ft)') at 0.62 em a character, 2 px clear of the column's left edge
        var hdW = function (h) { return Math.ceil((h + ' (' + F.lab('length', 'ft') + ')').length * (fs - 1) * 0.62) + 8; };
        var tickW = Math.max(Math.ceil(String(F.fmt(F.dv(I.bot, 'length'), 0, 0)).length * fs * 0.6) + 14, hdW('MD'));
        var mdW = Math.max(narrow ? 36 : (compact ? 46 : 56), tickW), tvdW = showTvd ? Math.max(compact ? 44 : 52, tickW, hdW('TVD')) : 0;
        var rockW = showRock ? (narrow ? 12 : (compact ? 30 : 40)) : 0, shoesW = (showShoes && !narrow) ? (compact ? 78 : 96) : 0;
        var numW = showNums ? (compact ? 18 : 22) : 0, grpW = groups.length ? (narrow ? 12 : 18) : 0;
        var wantLabels = labelsMode !== 'off' ? (narrow ? _clamp(Math.round(o.width * 0.38), 120, 165) : (compact ? 140 : 180)) : 0, minLabels = wantLabels ? (narrow ? 90 : 100) : 0;
        var W = _fin(o.width) && o.width > 0 ? o.width : null;
        // a compact figure keeps the well and its labels: the rail columns that do not fit go (TVD ruler, row numbers, shoe column)
        var shoesCol = true;
        if (compact && W !== null && !narrow) {
            var room = function () { return W - mdW - tvdW - rockW - shoesW - numW - grpW - wantLabels; };
            if (room() < 150 && tvdW) { tvdW = 0; showTvd = false; }
            if (room() < 150 && numW) { numW = 0; showNums = false; }
            if (room() < 150 && shoesW) { shoesW = 0; shoesCol = false; }
        }
        var fixedW = mdW + tvdW + rockW + shoesW + numW + grpW;
        var wellWant = W !== null ? Math.max(narrow ? 60 : 100, Math.min(280, W - fixedW - wantLabels)) : (compact ? 170 : 210);
        var rad = _radial(I, { width: wellWant, squeeze: narrow });
        var labelsW = W !== null ? Math.max(minLabels, W - fixedW - rad.width) : wantLabels;
        var cols = {}, x = 0;
        [['ruler', mdW + tvdW], ['rock', rockW], ['shoes', shoesW], ['well', numW + rad.width + grpW], ['labels', labelsW]].forEach(function (c) { cols[c[0]] = { x0: x, x1: x + c[1] }; x += c[1]; });
        var cx = cols.well.x0 + numW + rad.width / 2, lo = _laneOff(I, rad.rOfS, rad.gap);
        I.tubing.forEach(function (S) { S.dx = _own(lo.off, S.lane) ? lo.off[S.lane] : 0; });
        var Q = { I: I, F: F, fs: fs, narrow: narrow, compact: compact, fit: _view(M, o, 'scale', 'fit') !== 'true', tv: tv, rad: rad, cols: cols, width: x, cx: cx, numW: numW, grpW: grpW,
                  showRock: showRock, showShoes: showShoes && !narrow && shoesCol, shoesAny: showShoes, showTvd: showTvd, tvdW: tvdW, showNums: showNums, numSid: numSid, groups: groups, barriers: barriers,
                  labelsMode: labelsMode, labelsW: labelsW, laneGap: rad.gap, held: _heldOpen(M, ctx, I) };
        Q.rowMin = function (S, r) { return _minBand(r.sym, rad.rOfS(S)(r.od)); };
        Q.rowFloor = function (S, r) { return _floorBand(r.sym); };
        Q.plugMin = function (p) { var a = _around(I, p.top_ft), r = a ? rad.rOf(a.id) : 12, s = { bridge: 'bridgeplug', retainer: 'retainer', fish: 'fish' }[p.kind]; return s ? _minBand(s, r * 0.5) : (p.kind === 'pbtd' ? 10 : 12); };
        Q.stack = _stack(I, M, rad, rad.width / 2, o);
        var barLegend = barriers && I.strings.some(function (S) { return S.rows.some(function (r) { return (r.barrier === 'P' || r.barrier === 'S') && !_own(Q.held, r.id); }); });
        Q.barLegend = barLegend;
        Q.padT = PAD_T + (Q.stack.at === 'datum' ? Math.ceil(Q.stack.h) : 0);
        Q.padB = PAD_B + (barLegend ? 18 : 0);
        var mo = { scale: Q.fit ? 'fit' : 'true', zoom: o.zoom, height: o.height };
        Q.map = _map(Q, mo);
        // a subsea stack standing on the seabed stays inside the picture at every scale and zoom: the room it lacks above goes on the top pad
        if (Q.stack.md > 0 && Q.stack.h > 0) {
            var over = PAD_T - (Q.map.yOf(Q.stack.md) - Q.stack.h);
            if (over > 0.01) { Q.padT += Math.ceil(over); Q.map = _map(Q, mo); }
        }
        return Q;
    }
    function map(M, ctx, o) { return _geom(M, ctx, o).map; }

    // ── symbols (own drawings; nine plain built-ins used only while the symbol files are not loaded) ───────────
    function _rect(x, y, w, h, fill, more) { return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(Math.max(w, 0.1)) + '" height="' + n(Math.max(h, 0.1)) + '" fill="' + fill + '"' + (more || '') + '/>'; }
    function _line(x1, y1, x2, y2, stroke, w, more) { return '<line x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) + '" stroke="' + stroke + '" stroke-width="' + n(w || 1) + '"' + (more || '') + '/>'; }
    function _poly(pts, fill, more) { return '<polygon points="' + pts.map(function (p) { return n(p[0]) + ',' + n(p[1]); }).join(' ') + '" fill="' + fill + '"' + (more || '') + '/>'; }
    function _walls(g, ro, ri, fill) { return _rect(g.cx - ro, g.y0, ro - ri, g.y1 - g.y0, fill) + _rect(g.cx + ri, g.y0, ro - ri, g.y1 - g.y0, fill); }
    var SYM = {
        pipe: function (g) { return _walls(g, g.ro, g.ri, g.pal.steel); },
        pup: function (g) {
            var b = Math.min(3, (g.y1 - g.y0) / 3), w = g.ro - g.ri + 1.5;
            return _walls(g, g.ro, g.ri, g.pal.steel) + _rect(g.cx - g.ro - 1.5, g.y0, w, b, g.pal.toolEdge) + _rect(g.cx + g.ri, g.y0, w, b, g.pal.toolEdge) +
                   _rect(g.cx - g.ro - 1.5, g.y1 - b, w, b, g.pal.toolEdge) + _rect(g.cx + g.ri, g.y1 - b, w, b, g.pal.toolEdge);
        },
        xover: function (g) {
            var ro2 = _fin(g.ro2) ? g.ro2 : g.ro * 0.8, ri2 = _fin(g.ri2) ? g.ri2 : g.ri * 0.8;
            if (Math.abs(ro2 - g.ro) < 0.5) { ro2 = g.ro * 0.8; ri2 = g.ri * 0.8; }          // equal sizes above and below: still drawn as a taper
            return _poly([[g.cx - g.ro, g.y0], [g.cx - g.ri, g.y0], [g.cx - ri2, g.y1], [g.cx - ro2, g.y1]], g.pal.tool) +
                   _poly([[g.cx + g.ri, g.y0], [g.cx + g.ro, g.y0], [g.cx + ro2, g.y1], [g.cx + ri2, g.y1]], g.pal.tool);
        },
        packer: function (g) {
            var h = g.y1 - g.y0, ya = g.y0 + h * 0.14, yb = g.y1 - h * 0.14, out = Math.max(g.rc, g.ro + 6), s = ' stroke="' + g.pal.toolEdge + '" stroke-width="1"';
            return _walls(g, g.ro, g.ri, g.pal.steel) +
                   _rect(g.cx - out, ya, out - g.ro, yb - ya, g.pal.rubber, s) + _rect(g.cx + g.ro, ya, out - g.ro, yb - ya, g.pal.rubber, s) +
                   _line(g.cx - out, ya, g.cx - g.ro, yb, g.pal.toolEdge, 1) + _line(g.cx - out, yb, g.cx - g.ro, ya, g.pal.toolEdge, 1) +
                   _line(g.cx + g.ro, ya, g.cx + out, yb, g.pal.toolEdge, 1) + _line(g.cx + g.ro, yb, g.cx + out, ya, g.pal.toolEdge, 1);
        },
        sssv: function (g) {
            var h = g.y1 - g.y0, ym = (g.y0 + g.y1) / 2, body = g.ro + 2, flap = g.state === 'closed'
                ? _line(g.cx - g.ri, ym, g.cx + g.ri, ym, g.pal.accent, 1.8)
                : _line(g.cx + g.ri, ym - h * 0.18, g.cx + g.ri * 0.25, ym + h * 0.24, g.pal.accent, 1.8);
            return _walls(g, body, g.ri, g.pal.tool) + flap + '<circle cx="' + n(g.cx + g.ri) + '" cy="' + n(g.state === 'closed' ? ym : ym - h * 0.18) + '" r="1.4" fill="' + g.pal.ink + '"/>';
        },
        nipple: function (g) {
            var h = g.y1 - g.y0, lug = Math.min(3, g.ri * 0.4), lh = Math.min(6, h * 0.4), ym = (g.y0 + g.y1) / 2;
            return _walls(g, g.ro + 1, g.ri, g.pal.steel) + _rect(g.cx - g.ri, ym - lh / 2, lug, lh, g.pal.toolEdge) + _rect(g.cx + g.ri - lug, ym - lh / 2, lug, lh, g.pal.toolEdge);
        },
        sleeve: function (g) {
            var h = g.y1 - g.y0, body = g.ro + 1.5, port = g.state === 'open' ? g.pal.accent : g.pal.bore, y1 = g.y0 + h * 0.36, y2 = g.y0 + h * 0.6, ph = Math.max(1.2, Math.min(2.4, h * 0.08)), inner = Math.max(g.ri - 1.6, 1);
            return _walls(g, body, g.ri, g.pal.steel) +
                   _rect(g.cx - body, y1, body - g.ri, ph, port) + _rect(g.cx + g.ri, y1, body - g.ri, ph, port) +
                   _rect(g.cx - body, y2, body - g.ri, ph, port) + _rect(g.cx + g.ri, y2, body - g.ri, ph, port) +
                   _line(g.cx - inner, g.y0 + h * 0.18, g.cx - inner, g.y1 - h * 0.18, g.pal.toolEdge, 1) + _line(g.cx + inner, g.y0 + h * 0.18, g.cx + inner, g.y1 - h * 0.18, g.pal.toolEdge, 1);
        },
        guide: function (g) {
            var h = g.y1 - g.y0, yk = g.y0 + h * 0.45, flare = Math.min(4, h * 0.3) + 1;
            return _poly([[g.cx - g.ro, g.y0], [g.cx - g.ri, g.y0], [g.cx - g.ri, yk], [g.cx - g.ri - flare * 0.4, g.y1], [g.cx - g.ro - flare, g.y1], [g.cx - g.ro, yk]], g.pal.tool) +
                   _poly([[g.cx + g.ri, g.y0], [g.cx + g.ro, g.y0], [g.cx + g.ro, yk], [g.cx + g.ro + flare, g.y1], [g.cx + g.ri + flare * 0.4, g.y1], [g.cx + g.ri, yk]], g.pal.tool);
        },
        generic: function (g) {
            var h = g.y1 - g.y0, ya = g.y0 + h * 0.15, yb = g.y1 - h * 0.15, c = 2.5;
            return _walls(g, g.ro, g.ri, g.pal.steel) + _rect(g.cx - g.ro - c, ya, c, yb - ya, g.pal.tool) + _rect(g.cx + g.ro, ya, c, yb - ya, g.pal.tool) +
                   '<circle cx="' + n(g.cx) + '" cy="' + n((g.y0 + g.y1) / 2) + '" r="' + n(Math.max(1, Math.min(2.2, g.ri * 0.4))) + '" fill="' + g.pal.accent + '"/>';
        }
    };
    function symbol(key, g) {
        var D = G.WTS_schem_draw, T = (D && _isObj(D.symbols)) ? D.symbols : SYM, gen = typeof T.generic === 'function' ? T.generic : SYM.generic;
        var f = (typeof key === 'string' && _own(T, key) && typeof T[key] === 'function') ? T[key] : gen;
        g = _isObj(g) ? g : {};
        var theme = (g.theme === 'paper' || (_isObj(g.pal) && g.pal.name === 'paper')) ? 'paper' : 'dark';
        var q = { cx: _fin(g.cx) ? g.cx : 0, y0: _fin(g.y0) ? g.y0 : 0, y1: _fin(g.y1) ? g.y1 : 0, ro: _fin(g.ro) && g.ro > 0 ? g.ro : 8, ri: 0, rc: 0,
                  rt: (_fin(g.rt) && g.rt > 0) ? g.rt : null, rb: (_fin(g.rb) && g.rb >= 0) ? g.rb : null, sw: (_fin(g.sw) && g.sw > 0) ? g.sw : 1, theme: theme,
                  state: typeof g.state === 'string' ? g.state : '', opts: _isObj(g.opts) ? g.opts : {}, uid: typeof g.uid === 'string' ? g.uid : '', pal: _spal(g.pal, theme), ro2: g.ro2, ri2: g.ri2 };
        if (q.y1 < q.y0) { var t = q.y0; q.y0 = q.y1; q.y1 = t; }
        q.ri = (_fin(g.ri) && g.ri > 0 && g.ri < q.ro) ? g.ri : q.ro * 0.7;
        q.rc = (_fin(g.rc) && g.rc > q.ro) ? g.rc : q.ro + 6;
        var out;
        try { out = f(q); } catch (e) { try { out = gen(q); } catch (e2) { out = SYM.generic(q); } }
        return typeof out === 'string' ? out : '';
    }

    // ── rock patterns ──────────────────────────────────────────────────────────────────────────────────────
    // a catalogue rock names one of these keys in its `pat` (letters only, so a pattern id is uid + 'p-' + key); anything else is plain
    var PATTERNS = [
        ['dots', 'sandstone: round dots in a staggered grid'], ['stipple', 'loose or fine sand: small dense dots'], ['dashes', 'shale: short horizontal dashes in staggered rows'],
        ['lines', 'claystone or mudstone: continuous horizontal lines'], ['silt', 'siltstone: short dashes with a dot between them'], ['bricks', 'limestone: brick courses'],
        ['rhombs', 'dolomite: brick courses with slanted joints'], ['chalk', 'chalk: brick courses with a dot in each brick'], ['marl', 'marl: a brick course over a row of dashes'],
        ['crosses', 'salt or halite: plus signs'], ['hatch', 'anhydrite: diagonal lines'], ['crosshatch', 'gypsum or evaporite: crossed diagonal lines'], ['solid', 'coal: solid fill'],
        ['circles', 'conglomerate or gravel: small open circles'], ['triangles', 'breccia or chert: small open triangles'], ['vees', 'volcanic rock or tuff: V marks'],
        ['waves', 'metamorphic rock: wavy lines'], ['granite', 'igneous rock or basement: plus signs and crosses'], ['plain', 'no pattern']
    ];
    var PAT_KEYS = {}; PATTERNS.forEach(function (p) { PAT_KEYS[p[0]] = 1; });
    var PAT_ALIAS = { dot: 'dots', dash: 'dashes', line: 'lines', brick: 'bricks', rhomb: 'rhombs', cross: 'crosses', circle: 'circles', triangle: 'triangles', vee: 'vees',
                      wave: 'waves', none: 'plain', blank: 'plain', empty: 'plain', '': 'plain' };
    function _patKey(rock) {
        var L = _lib(), rocks = (L && Array.isArray(L.ROCKS)) ? L.ROCKS : (G.WTS_schem_lib && Array.isArray(G.WTS_schem_lib.ROCKS) ? G.WTS_schem_lib.ROCKS : []), p = null, i;
        for (i = 0; i < rocks.length; i++) if (rocks[i] && rocks[i].key === rock) { p = rocks[i].pat; break; }
        if (typeof p !== 'string') p = typeof rock === 'string' ? rock : '';
        p = p.toLowerCase();
        if (_own(PAT_ALIAS, p)) p = PAT_ALIAS[p];
        return _own(PAT_KEYS, p) ? p : 'plain';
    }
    function _rockName(rock) {
        var L = G.WTS_schem_lib, rocks = (L && Array.isArray(L.ROCKS)) ? L.ROCKS : [], i;
        for (i = 0; i < rocks.length; i++) if (rocks[i] && rocks[i].key === rock && rocks[i].name) return String(rocks[i].name);
        return String(rock);
    }
    function _patterns(uid, T, used) {
        var p = [], ink = T.rock, bg = T.rockBg;
        function pat(key, w, h, body, base) { if (used[key]) p.push('<pattern id="' + uid + 'p-' + key + '" width="' + w + '" height="' + h + '" patternUnits="userSpaceOnUse"><rect width="' + w + '" height="' + h + '" fill="' + (base || bg) + '"/>' + body + '</pattern>'); }
        var S = ' stroke="' + ink + '" fill="none"';
        pat('dots', 8, 8, '<circle cx="2" cy="2" r="0.9" fill="' + ink + '"/><circle cx="6" cy="6" r="0.9" fill="' + ink + '"/>');
        pat('stipple', 5, 5, '<circle cx="1.2" cy="1.2" r="0.55" fill="' + ink + '"/><circle cx="3.7" cy="3.7" r="0.55" fill="' + ink + '"/><circle cx="3.7" cy="1.2" r="0.4" fill="' + ink + '"/>');
        pat('dashes', 10, 6, '<path d="M1 2H6M5 5H10"' + S + ' stroke-width="0.9"/>');
        pat('lines', 8, 5, '<path d="M0 2.5H8"' + S + ' stroke-width="0.8"/>');
        pat('silt', 12, 6, '<path d="M1 2H6M7 5H12"' + S + ' stroke-width="0.9"/><circle cx="9" cy="2" r="0.7" fill="' + ink + '"/><circle cx="3" cy="5" r="0.7" fill="' + ink + '"/>');
        pat('bricks', 12, 8, '<path d="M0 0.5H12M0 4.5H12M3 0.5V4.5M9 4.5V8"' + S + ' stroke-width="0.8"/>');
        pat('rhombs', 12, 8, '<path d="M0 0.5H12M0 4.5H12M2 4.5L5 0.5M8 8L11 4.5"' + S + ' stroke-width="0.8"/>');
        pat('chalk', 12, 8, '<path d="M0 0.5H12M0 4.5H12M3 0.5V4.5M9 4.5V8"' + S + ' stroke-width="0.6"/><circle cx="9" cy="2.5" r="0.6" fill="' + ink + '"/><circle cx="3" cy="6.4" r="0.6" fill="' + ink + '"/>');
        pat('marl', 12, 8, '<path d="M0 0.5H12M0 4H12M6 0.5V4M1 6.5H5M7 6.5H11"' + S + ' stroke-width="0.8"/>');
        pat('crosses', 8, 8, '<path d="M2 4H6M4 2V6"' + S + ' stroke-width="0.9"/>');
        pat('hatch', 6, 6, '<path d="M0 6L6 0M-1 1L1 -1M5 7L7 5"' + S + ' stroke-width="0.7"/>');
        pat('crosshatch', 6, 6, '<path d="M0 6L6 0M0 0L6 6"' + S + ' stroke-width="0.6"/>');
        pat('solid', 4, 4, '<rect width="4" height="4" fill="' + ink + '"/>');
        pat('circles', 10, 10, '<circle cx="5" cy="5" r="2.2"' + S + ' stroke-width="0.8"/><circle cx="0" cy="0" r="1.2"' + S + ' stroke-width="0.7"/><circle cx="10" cy="10" r="1.2"' + S + ' stroke-width="0.7"/>');
        pat('triangles', 10, 9, '<path d="M2 7L5 2L8 7Z"' + S + ' stroke-width="0.7"/>');
        pat('vees', 10, 8, '<path d="M2 2L4 6L6 2"' + S + ' stroke-width="0.8"/>');
        pat('waves', 12, 6, '<path d="M0 3Q3 0 6 3T12 3"' + S + ' stroke-width="0.8"/>');
        pat('granite', 12, 12, '<path d="M2 3H6M4 1V5M7.5 7.5L10.5 10.5M10.5 7.5L7.5 10.5"' + S + ' stroke-width="0.8"/>');
        pat('plain', 4, 4, '');
        pat('cement', 6, 6, '<path d="M0 6L6 0"' + ' stroke="' + T.cementInk + '" fill="none" stroke-width="0.8"/>', T.cement);
        pat('plugfill', 6, 6, '<path d="M0 6L6 0M-1 1L1 -1M5 7L7 5" stroke="' + T.plug + '" fill="none" stroke-width="0.8"/>', T.bg);
        pat('sandfill', 6, 6, '<circle cx="1.5" cy="1.5" r="0.7" fill="' + T.plug + '"/><circle cx="4.5" cy="4.5" r="0.7" fill="' + T.plug + '"/>', T.bg);
        return p.length ? '<defs>' + p.join('') + '</defs>' : '';
    }

    // ── layout ─────────────────────────────────────────────────────────────────────────────────────────────
    function _uid(s) { return String(s == null ? '' : s).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24); }
    // a label longer than its column: a trailing "(…)" goes first, then the text is cut at a word with an ellipsis (the full text stays
    // in the label's <title>)
    function _fitText(t, max) {
        t = String(t);
        if (t.length <= max) return t;
        var b = t.replace(/\s*\([^()]*\)\s*$/, '');
        if (b.length <= max && b.length > 0) return b;
        var c = b.slice(0, Math.max(1, max - 1)), k = c.lastIndexOf(' ');
        if (k > max * 0.5) c = c.slice(0, k);
        return c.replace(/[\s,;:.\-(]+$/, '') + '\u2026';
    }
    // o.whole (the drawing sheet, plan 19.16): a depth and its unit are never cut and a name wraps or shortens at a word. For that the real width of a text is
    // needed, not the cautious count of characters above: the advance widths of the drawing font by group, in em
    function _pxW(t, fs) { var w = 0, i, c; t = String(t); for (i = 0; i < t.length; i++) { c = t.charAt(i); w += /[ .,;:\/iljt|!'\u00b7]/.test(c) ? 0.28 : (/[()\-rf"\u00b0]/.test(c) ? 0.345 : (/[mwMW%]/.test(c) ? 0.86 : (/[A-Z&+\u2026]/.test(c) ? 0.73 : 0.56))); } return w * fs * 1.02; }
    // words of a text that fit in px, and the words left over
    function _byWord(t, px, fs) { var ws = String(t).split(' '), a = ''; while (ws.length && _pxW((a ? a + ' ' : '') + ws[0], fs) <= px) a += (a ? ' ' : '') + ws.shift(); return { a: a, rest: ws.join(' ') }; }
    function _shortWord(t, px, fs) { if (_pxW(t, fs) <= px) return String(t); var a = _byWord(t, px - 0.75 * fs, fs).a.replace(/[\s,;:.\-(]+$/, ''), w = String(t).split(' ')[0].split('-'); while (!a && w.length > 1) { w.pop(); if (_pxW(w.join('-'), fs) <= px - 0.75 * fs) a = w.join('-'); } return a ? a + '\u2026' : ''; }
    function _wholeName(l, r1, r2, fs, more) {          // r1 = room beside the code, r2 = room of a line of its own; more = there is height for a second line
        if (_pxW(l.text, fs) <= r1) return 0;
        var full = l.text, bare = full.replace(/\s*\([^()]*\)\s*$/, '') || full;      // a trailing "(...)" goes first, as in _fitText
        if (_pxW(full, fs) > r1 + (more ? r2 : 0)) l.text = bare;
        if (_pxW(l.text, fs) <= r1) { l.full = full; return 0; }
        var p = _byWord(l.text, r1, fs);
        if (more && l.text !== bare && _pxW(p.rest, fs) > r2) { l.text = bare; p = _byWord(bare, r1, fs); if (!p.rest) { l.full = full; return 0; } }
        if (more && (p.a || l.code)) { l.full = full; l.text = p.a; l.wrap = _shortWord(p.rest, r2, fs) || _fitText(p.rest, Math.max(4, Math.floor(r2 / (fs * 0.56)))); return 1; }
        l.text = bare; if (_pxW(bare, fs) <= r1) { l.full = full; return 0; }
        var s = _shortWord(l.text, r1, fs);
        l.full = full; l.text = s || (l.code ? '' : _fitText(l.text, Math.max(4, Math.floor(r1 / (fs * 0.56)))));
        return 0;
    }
    // the second line: the shorter wordings first, then a smaller type (not below 8 px), at last the first depth alone, always with its unit
    function _wholeDepth(t, alt, px, fs) {
        var g = /^(.+?)(?: (\S+))? to (.+?) (\S+)((?: TVD)?)$/.exec(t), c = [t], i, f;
        if (alt) c.push(alt);
        if (g && (!g[2] || g[2] === g[4])) c.push(g[1] + '\u2013' + g[3] + ' ' + g[4] + g[5]);
        for (i = 0; i < c.length; i++) if (_pxW(c[i], fs) <= px) return [c[i], fs];
        t = c[c.length - 1];
        for (f = fs - 0.5; f >= 8; f -= 0.5) if (_pxW(t, f) <= px) return [t, f];
        if (g) t = g[1] + ' ' + g[4] + g[5];
        return [t, _pxW(t, fs) <= px ? fs : 8];
    }
    // the label column when it has less room than labels (o.height in 'fit'): first the second lines go, then runs of the same name
    // become one label with a leader to each, then the least important and most crowded labels go and a last line says how many
    // (a label is never drawn outside the picture). Priority: tools, perforations, plugs 3; marks, shoes 2; formations 1; pipe runs 0.
    // a run of labels with the same name close together (anchors at most `near` px apart) becomes one label "Name ×n"
    function _collapse(list, near, F) {
        var out = [];
        list.forEach(function (l) {
            var p = out.length ? out[out.length - 1] : null;
            if (p && p.type === 'row' && l.type === 'row' && !l.removed && !p.removed && p.base === l.text && p.sid === l.sid && l.y - p.anchors[p.anchors.length - 1].y <= near) {
                p.anchors.push({ x: l.x, y: l.y }); p.n++; p.text = p.base + ' \u00d7' + F.fmt(p.n, 0, 0); p.code = ''; return;
            }
            out.push(Object.assign({}, l, { base: l.text, n: 1, anchors: [{ x: l.x, y: l.y }] }));
        });
        return out;
    }
    function _thin(list, room) {
        var keep = list.slice(), dropped = 0;
        while (keep.length > room && keep.length) {
            var minPr = Infinity, best = -1, bestGap = Infinity, i;
            for (i = 0; i < keep.length; i++) if (keep[i].pr < minPr) minPr = keep[i].pr;
            for (i = 0; i < keep.length; i++) {
                if (keep[i].pr !== minPr) continue;
                var up = i > 0 ? keep[i].y - keep[i - 1].y : Infinity, dn = i < keep.length - 1 ? keep[i + 1].y - keep[i].y : Infinity, gap = Math.min(up, dn);
                if (gap < bestGap - 1e-9) { bestGap = gap; best = i; }
            }
            dropped += keep[best].n || 1;
            keep.splice(best, 1);
        }
        return { keep: keep, dropped: dropped };
    }
    // the bypass leg of a Y-tool, from the symbol's own proportions (49-calc-schem-sym.js 'ytool'): centre offset xb and the leg's outer /
    // inner half-widths, for a pipe of half-width ro / bore ri in a casing of half-width rc
    function _yleg(ro, ri, rc) {
        if (!(rc > ro)) rc = ro + Math.max(6, ro * 0.9);
        var W = rc - ro, t = ro - ri, rl = _clamp(W * 0.2, Math.min(1.4, W * 0.3), ro * 0.7), wl = Math.min(rl * 0.5, Math.max(0.6, Math.min(t, rl * 0.4)));
        var xb = Math.min(rc - rl - Math.min(0.6, W * 0.1), ro + rl + _clamp(W * 0.08, Math.min(1, W * 0.1), 4));
        return { xb: xb, rl: rl, il: Math.max(rl * 0.3, rl - wl) };
    }
    // [name, second line, a shorter second line] of the label of a string inside another one; range = '330 ft to 7,000 ft' or '' (one line only)
    var MARK_W = 6;
    function _innerName(S, F, range) {
        var g = /^(.+?) (\S+) to (.+?) (\S+)((?: TVD)?)$/.exec(range), no = 'size not entered', host = S.host.name || 'the tubing';
        if (g && g[2] === g[4]) range = g[1] + ' to ' + g[3] + ' ' + g[2] + g[5];
        var z = function (v) { return F.fmt(F.dv(v, 'length'), 0, 2); }, short = g && !g[5] && S.trueOd !== null ? z(S.top) + ' to ' + z(S.bot) + ' ' + g[4] : '';      // the narrow wording: no zero decimals, the unit kept
        return [(S.name || 'String') + (S.trueOd !== null ? ' ' + F.sizeName(S.trueOd) : (range ? '' : ' (' + no + ')')) + ' in ' + host, range && S.trueOd === null ? range + ', ' + no : range, S.trueOd === null ? no : '', short];
    }
    function _layout(M, ctx, o) {
        o = o || {};
        var Q = _geom(M, ctx, o), I = Q.I, F = Q.F, fs = Q.fs, rad = Q.rad, mp = Q.map, cols = Q.cols, cx0 = Q.cx, codes = _codes(M);
        var labelsMode = Q.labelsMode, line2 = _view(M, o, 'line2', 'md'), showMarks = _view(M, o, 'marks', true) !== false, lineH = (line2 === 'none' ? fs + 3 : 2 * fs + 4);
        var width = Q.width, height = mp.height, items = [], labels = [], tv = Q.tv;
        var act = (typeof o.sid === 'string') ? o.sid : null, dim = {};
        // the active string of side-by-side strings: the others are drawn dimmed
        if (act && I.lanes.length > 1) {
            var actS = I.tubing.filter(function (S) { return S.id === act; })[0];
            if (actS) I.tubing.forEach(function (S) { if (S !== actS && S.lane !== actS.lane && !(actS.host === S)) dim[S.id] = 1; });
        }
        function lanesAt(top, bot) { var out = []; I.lanes.forEach(function (L) { L.list.forEach(function (T) { if (Math.min(T.bot, bot) - Math.max(T.top, top) > -EPS) out.push(T); }); }); return out; }
        // the half-width a symbol of string S may use at row r: to the wall around it, the next string beside it, or its host's bore
        function rcOf(S, r, ro) {
            var mid = (r.top + r.bot) / 2, v;
            if (S.role === 'casing') { var ob = _outerAt(I, S, mid); return Math.max(ob !== null ? rad.rOf(ob) : ro + 6, ro + 1); }
            var a = _boreAround(I, S, mid);
            if (a && a.S && a.S === S.host) return Math.max(rad.rOfS(S.host)(a.id) - 0.5, ro + 1);
            var enc = a ? rad.rOf(a.id) : ro + 8;
            v = enc - Math.abs(S.dx);
            if (r.sym !== 'packer_dual') lanesAt(r.top, r.bot).forEach(function (T) { if (T !== S && T !== S.host) v = Math.min(v, Math.abs(T.dx - S.dx) - rad.rOfS(T)(_maxOd(T, r.top, r.bot)) - Q.laneGap / 2); });
            return Math.max(v, ro + 1);
        }
        // the room beside row r of string S on side sd (−1 left, +1 right), from its pipe wall to the wall or the next string on that side
        function sideRoom(S, r, sd, ro) {
            var mid = (r.top + r.bot) / 2, a = _boreAround(I, S, mid), v = (a ? rad.rOf(a.id) : ro + 8) - sd * S.dx;
            if (a && a.S && a.S === S.host) v = rad.rOfS(S.host)(a.id);
            else lanesAt(r.top, r.bot).forEach(function (T) { if (T !== S && T !== S.host && (T.dx - S.dx) * sd > 0) v = Math.min(v, Math.abs(T.dx - S.dx) - rad.rOfS(T)(_maxOd(T, r.top, r.bot)) - Q.laneGap / 2); });
            return v - ro;
        }
        function rowItem(S, r) {
            var fS = rad.rOfS(S), cx = cx0 + S.dx, ro = fS(r.od), ri = Math.max(Math.min(fS(r.id_in), ro - 1), 1), rc = rcOf(S, r, ro), opts = r.opts;
            var y0 = mp.yOf(r.top), y1 = mp.yOf(r.bot);
            if (y1 - y0 < 6 && !r.pipe) { var ym = (y0 + y1) / 2; y0 = ym - 3; y1 = ym + 3; }                 // a tool without a length still shows
            if (r.sym === 'packer_dual') {                    // the second bore: the string beside it that ends in or runs through the packer
                var nb = null;
                I.lanes.forEach(function (L) { L.list.forEach(function (T) { if (T !== S && !nb && T.top < r.bot && T.bot >= r.top - 30) nb = T; }); });
                if (nb && !_fin(opts.x2)) opts = Object.assign({}, opts, { x2: nb.dx - S.dx, r2: rad.rOfS(nb)(_maxOd(nb, Math.max(nb.top, r.top - 30), r.bot)) });
            }
            var shortBand = mp.breaks.some(function (b) { return b.short && b.md0 < r.bot - EPS && b.md1 > r.top + EPS; });
            // float equipment of a casing string that another string runs through has been drilled out: drawn as the casing wall
            var drilled = S.role === 'casing' && _own(FLOAT, r.sym) && I.strings.some(function (T) { return T !== S && T.rows.length && T.top < r.bot - EPS && T.bot > r.bot + 1 && _segAt(T, r.bot + 0.5).od < _segAt(S, r.top).id + 1e-9; });
            return { type: 'row', id: r.id, sid: S.id, kind: r.kind, name: r.name, x0: cx - (r.pipe ? ro : Math.max(ro, rc)), x1: cx + (r.pipe ? ro : Math.max(ro, rc)), y0: y0, y1: y1, shortBand: shortBand, drilled: drilled,
                     cx: cx, ro: ro, ri: ri, rc: rc, rt: r.ownOd ? fS(r.ownOd) : null, rb: r.ownId ? fS(r.ownId) : null, sym: r.sym, pipe: r.pipe, r: r, S: S, opts: opts, dim: !!dim[S.id] };
        }
        if (Q.showRock) I.forms.forEach(function (f, i) {
            var next = i + 1 < I.forms.length ? I.forms[i + 1].top_ft : I.bot, b = (_fin(f.bot_ft) && f.bot_ft > f.top_ft) ? f.bot_ft : next;
            items.push({ type: 'form', id: String(f.id), sid: null, kind: f.rock || '', name: f.name, x0: cols.rock.x0 + 2, x1: Math.max(cols.rock.x0 + 3, cols.rock.x1 - 4), y0: mp.yOf(f.top_ft), y1: mp.yOf(Math.max(b, f.top_ft)), top: f.top_ft, f: f });
        });
        I.casing.forEach(function (S) {                                      // a casing string, then its rows (the SVG nests them)
            if (!S.rows.length) return;
            var ro = 0; S.seg.forEach(function (g) { ro = Math.max(ro, rad.rOf(g.od)); });
            items.push({ type: 'casing', id: S.id, sid: S.id, kind: S.kind, name: S.name, x0: cx0 - ro, x1: cx0 + ro, y0: mp.yOf(S.top), y1: mp.yOf(S.bot), S: S });
            S.rows.forEach(function (r) { items.push(rowItem(S, r)); });
        });
        I.perfs.forEach(function (p) {
            var a = _around(I, (p.top_ft + p.bot_ft) / 2), ri = a ? rad.rOf(a.id) : 20, ro = (a && a.od) ? rad.rOf(a.od) : ri + 3;
            items.push({ type: 'perf', id: String(p.id), sid: null, kind: ['open', 'squeezed', 'planned'].indexOf(p.status) !== -1 ? p.status : 'open', name: p.name, x0: cx0 - ro - 9, x1: cx0 + ro + 9,
                         y0: mp.yOf(p.top_ft), y1: mp.yOf(p.bot_ft), ri: ri, ro: ro, p: p });
        });
        I.plugs.forEach(function (p) {
            var a = _around(I, p.top_ft), r = a ? rad.rOf(a.id) : 14, y0 = mp.yOf(p.top_ft), hasBot = _fin(p.bot_ft) && p.bot_ft > p.top_ft + EPS, y1;
            if (hasBot) y1 = mp.yOf(p.bot_ft);
            else {                                            // a plug at a point: the band below its depth that the map kept for it
                var zm = (_fin(o.zoom) && o.zoom > 0) ? Math.min(Math.max(o.zoom, 0.1), 20) : 1, b = mp.breaks.filter(function (x) { return Math.abs(x.md0 - p.top_ft) <= EPS; })[0];
                y1 = y0 + Q.plugMin(p) * (Q.fit ? zm : 1);
                if (b) y1 = Math.min(y1, b.y1);
            }
            items.push({ type: 'plug', id: String(p.id), sid: null, kind: p.kind, name: p.name, x0: cx0 - r, x1: cx0 + r, y0: y0, y1: Math.max(y1, y0 + 5), r: r, p: p, hasBot: hasBot, a: a });
        });
        // inner strings: dimmed ones first (the active one on top), then the strings that stand on their own, then those inside them, then list order
        var inner = I.tubing.slice().sort(function (a, b) { return ((dim[b.id] ? 1 : 0) - (dim[a.id] ? 1 : 0)) || ((a.host ? 1 : 0) - (b.host ? 1 : 0)) || (a.order - b.order); });
        var byId = {}, legs = [];
        inner.forEach(function (S) {
            var its = S.rows.map(function (r) { return rowItem(S, r); });
            // a Y-tool: its bypass leg runs on beside the pump to the end of the pump assembly; the pump keeps clear of it
            its.forEach(function (it, k) {
                if (it.sym !== 'ytool') return;
                var Y = _yleg(it.ro, it.ri, it.rc), sd = (it.opts.side === 'L' || it.opts.side === 'l' || it.opts.side === 'left' || it.opts.side === -1) ? -1 : 1, e = k;
                for (var j = k + 1; j < its.length && _own(PUMP_TAIL, its[j].sym); j++) e = j;
                if (e === k) return;
                for (j = k + 1; j <= e; j++) { var lim = Y.xb - Y.rl - 1; if (its[j].rc > lim) { its[j].rc = Math.max(lim, its[j].ro + 1); its[j].x0 = its[j].cx - Math.max(its[j].ro, its[j].rc); its[j].x1 = its[j].cx + Math.max(its[j].ro, its[j].rc); } }
                legs.push({ S: S, x: it.cx + sd * Y.xb, rl: Y.rl, il: Y.il, y0: it.y1, y1: its[e].y1, dim: it.dim, sid: S.id, id: it.id });
            });
            its.forEach(function (it) { items.push(it); byId[S.id + '/' + it.id] = it; });
        });
        // lines: beside their string, the ones that end higher nearer the pipe; protector ticks; a mark on each sealing row passed
        var lineSets = {};
        I.lines.forEach(function (l) {
            var S = I.strings.filter(function (s) { return s.id === l.sid; })[0], it = byId[l.sid + '/' + l.toRow];
            if (!S || !it) return;
            var k = l.sid + (l.side === 'R' ? 'R' : 'L');
            (lineSets[k] = lineSets[k] || []).push({ l: l, S: S, it: it });
        });
        Object.keys(lineSets).sort().forEach(function (k) {
            lineSets[k].sort(function (a, b) { return (a.it.r.top - b.it.r.top) || (String(a.l.id) < String(b.l.id) ? -1 : 1); }).forEach(function (x, idx) {
                var l = x.l, S = x.S, it = x.it, sd = l.side === 'R' ? 1 : -1, end = S.rows.indexOf(it.r), passed = S.rows.slice(0, Math.max(end, 0)), roMax = it.ro, ann = Infinity, feed = [];
                passed.concat([it.r]).forEach(function (r) { var b = byId[S.id + '/' + r.id]; if (!b) return; roMax = Math.max(roMax, b.ro); if (!_seals(r.sym)) ann = Math.min(ann, sideRoom(S, r, sd, b.ro)); });
                if (!(ann < Infinity)) ann = sideRoom(S, it.r, sd, it.ro);
                var off = _clamp(Math.max(ann * (0.34 + 0.2 * idx), 3 + 5 * idx), 1, Math.max(ann - 1.5, 1)), xl = it.cx + sd * (roMax + off);
                passed.forEach(function (r, k) { if (_seals(r.sym) && !(k === 0 && /^hanger/.test(r.sym))) { var b = byId[S.id + '/' + r.id]; if (b) feed.push({ y: (b.y0 + b.y1) / 2, ok: r.pen !== '' && r.pen !== '0', id: r.id }); } });
                var ch = (_fin(l.ch) && l.ch >= 1) ? Math.min(Math.round(l.ch), 3) : 1, y0 = mp.yOf(S.top);
                items.push({ type: 'line', id: String(l.id), sid: l.sid, kind: l.kind, name: l.name, x0: xl - 2 - ch, x1: xl + 2 + ch, y0: y0, y1: (it.y0 + it.y1) / 2,
                             xl: xl, sd: sd, toX: it.cx + sd * it.ro, ch: ch, feed: feed, clamp: l.clamp, passed: passed, S: S, dim: !!dim[S.id] });
            });
        });
        if (showMarks) I.marks.forEach(function (mk) { var y = mp.yOf(mk.md_ft); items.push({ type: 'mark', id: String(mk.id), sid: null, kind: 'mark', name: mk.name, x0: cols.well.x0 + 2, x1: cols.well.x1 - 2, y0: y - 3, y1: y + 3, y: y, md: mk.md_ft }); });

        // labels: one column on the right with leaders; greedy de-collision down, then back up from the bottom
        var labelBottom = 0, removed = [];
        function second(it) {
            var r = it.r;
            if (line2 === 'none') return '';
            if (line2 === 'size') return F.sizeName(r.trueOd || r.od);                    // the nominal size: the pipe the row sits in
            if (line2 === 'len') return (r.lenNom ? '\u2248 ' : '') + F.len(r.len);
            if (line2 === 'rating') return r.rating !== null ? F.fmt(F.dv(r.rating, 'pressure'), 0, 0) + ' ' + F.lab('pressure', 'psi') : '';
            return _dTxt(F, tv, line2, r.top);
        }
        if (_isObj(o.diff)) _arr(o.diff.removed).forEach(function (x) {
            if (!_isObj(x)) return;
            var md = _fin(x.md) ? x.md : (_fin(x.top_ft) ? x.top_ft : (_fin(x.top) ? x.top : null));
            if (md === null || md < 0) return;
            removed.push({ id: String(x.id == null ? '' : x.id), sid: x.sid == null ? null : String(x.sid), name: String(x.name || x.kind || 'Removed row'), md: Math.min(md, I.bot) });
        });
        if (labelsMode !== 'off' && Q.labelsW > 0) {
            var two = line2 !== 'none', casSid = {};
            // in mode 'tools' a casing shoe is named once, by the shoe column (or by a shoe label here when there is no column), unless the
            // shoe row is selected or marked by a revision (its label then carries the outline colour or the triangle)
            I.casing.forEach(function (S) { casSid[S.id] = 1; });
            var marked = {};
            _arr(o.sel).forEach(function (id) { marked[String(id)] = 1; });
            if (_isObj(o.diff)) _arr(o.diff.added).concat(_arr(o.diff.changed)).forEach(function (id) { marked[String(id)] = 1; });
            var shoeTwice = function (it) { return labelsMode === 'tools' && Q.shoesAny && _own(casSid, it.sid) && it.r.sym === 'shoe' && !marked[it.id]; };
            items.forEach(function (it) {
                if (it.type === 'row' && (labelsMode === 'all' || !it.pipe) && !shoeTwice(it)) {
                    var t2 = (line2 === 'size' && !it.r.sized) ? '' : second(it);
                    labels.push({ id: it.id, sid: it.sid, type: 'row', y: (it.y0 + it.y1) / 2, x: it.S.host ? it.cx + it.ro - 2 : it.x1, text: String(it.r.label || it.r.name || it.kind), text2: t2, pr: it.pipe ? 0 : 3,
                                  code: _own(codes, it.id) && typeof codes[it.id] === 'string' ? codes[it.id] : '', dim: it.dim, mk: it.S.host ? MARK_W : 0 });
                    if (it.S.host && it.S.src.inject) labels[labels.length - 1].inj = 1;
                } else if (it.type === 'perf') labels.push({ id: it.id, sid: null, type: 'perf', y: (it.y0 + it.y1) / 2, x: it.x1, text: String(it.name || 'Perforations') + (it.kind !== 'open' ? ' (' + it.kind + ')' : ''), text2: two ? _dRange(F, tv, line2, it.p.top_ft, it.p.bot_ft) : '', pr: 3, code: '' });
                else if (it.type === 'plug') labels.push({ id: it.id, sid: null, type: 'plug', y: it.y0, x: it.x1, text: String(it.name || PLUG_NAMES[it.kind] || it.kind), text2: two ? _dTxt(F, tv, line2, it.p.top_ft) : '', pr: 3, code: '' });
                else if (it.type === 'mark') labels.push({ id: it.id, sid: null, type: 'mark', y: it.y, x: it.x1, text: String(it.name || 'Mark'), text2: two ? _dTxt(F, tv, line2, it.md) : '', pr: 2, code: '' });
                else if (it.type === 'form') labels.push({ id: it.id, sid: null, type: 'form', y: it.y0, x: cols.well.x1 - 2, text: String(it.name || 'Formation'), text2: two ? _dTxt(F, tv, line2, it.top) : '', pr: 1, code: '' });   // formation tops are named
            });
            // a string inside another one is named once, at its top: what it is, its size, what it is in, and from where to where it runs
            I.nested.forEach(function (S) {
                var it = byId[S.id + '/' + S.rows[0].id], a = _innerName(S, F, two ? _dRange(F, tv, line2, S.top, S.bot) : '');
                labels.push({ id: S.id, sid: S.id, type: 'inner', y: it.y0, x: it.cx + it.ro - 2, text: a[0], text2: a[1], alt2: a[2], alt3: a[3], pr: 4, code: '', dim: it.dim, mk: MARK_W });
                if (S.src.inject) labels[labels.length - 1].inj = 1;
            });
            removed.forEach(function (x) { var y = mp.yOf(x.md); labels.push({ id: x.id, sid: x.sid, type: 'row', y: y, x: cx0 + rad.rOf(I.tubing.length ? I.tubing[0].od : 3), text: x.name, text2: two ? _dTxt(F, tv, line2, x.md) : '', pr: 3, code: '', removed: true }); });
            if (Q.shoesAny && !Q.showShoes) {            // no shoe column (narrow, or a compact figure without room): the shoes are named here
                I.casing.forEach(function (S) {
                    if (!S.rows.length) return;
                    var g = _segAt(S, S.bot), sz = S.rows[S.rows.length - 1].sized || S.sized;
                    labels.push({ id: S.id, sid: S.id, type: 'shoe', y: mp.yOf(S.bot), x: cx0 + rad.rOf(g.od) + 6, text: (sz ? F.sizeName(g.od) + ' ' : '') + 'shoe', text2: two ? _dTxt(F, tv, line2, S.bot) : '', pr: 2, code: '' });
                });
            }
            labels = labels.map(function (l, i) { return [l, i]; }).sort(function (a, b) { return (a[0].y - b[0].y) || (a[1] - b[1]); }).map(function (p) { return p[0]; });
            var bounded = Q.fit && _fin(o.height) && o.height > 0, bandH = bounded ? Math.max(height, o.height) : height, more = 0, i;
            // a label's last baseline sits ext() below its first; the picture keeps PAD_B below that
            // the first baseline sits clear of the column heading (baseline PAD_T - 10, one size smaller): its cap height below the heading's descent
            var labT = PAD_T + Math.ceil(fs * 0.45);
            var ext = function () { return two ? fs + 1 : 0; }, limit = function () { return bandH - Q.padB - ext(); }, slots = function () { return Math.floor((limit() - labT) / lineH + 1e-9) + 1; };
            if (bounded && labels.length > slots()) {
                if (two) { two = false; lineH = fs + 3; labels.forEach(function (l) { l.text2 = ''; if (l.alt2) l.text += ' (' + l.alt2 + ')'; }); }
                if (labels.length > slots()) labels = _collapse(labels, 2 * lineH, F);
                if (labels.length > slots()) { var th = _thin(labels, Math.max(0, slots() - 1)); labels = th.keep; more = th.dropped; }
            }
            // a name that does not fit in one line goes on in a second one while there is height for it (review desktop-14)
            var triOf = function (l) { return (l.removed || (_isObj(o.diff) && (_arr(o.diff.added).indexOf(l.id) !== -1 || _arr(o.diff.changed).indexOf(l.id) !== -1))) && l.type === 'row' ? fs + 2 : 0; };
            var codeOf = function (l) { return l.code ? Math.ceil(l.code.length * fs * 0.62) + 5 : 0; }, chars = function (l, code) { return Math.max(6, Math.floor((Q.labelsW - 16 - (code ? codeOf(l) : 0) - triOf(l) - (l.mk || 0)) / (fs * 0.56))); };
            var lim = limit() - (more ? lineH : 0), prev, spare = bounded ? lim + lineH - labT - labels.length * lineH : Infinity;
            labels.forEach(function (l) {
                l.h = lineH;
                if (o.whole === true) { var u = Q.labelsW - 13 - triOf(l) - (l.mk || 0); if (l.type !== 'more' && _wholeName(l, u - codeOf(l), u, fs, spare >= fs + 1)) { l.h += fs + 1; spare -= fs + 1; } return; }
                if (l.text.length <= chars(l, true) || spare < fs + 1 || l.type === 'more') return;
                var ws = l.text.split(' '), a = ws.shift(), mx = chars(l, true);
                while (ws.length && (a + ' ' + ws[0]).length <= mx) a += ' ' + ws.shift();
                if (!ws.length || a.length > mx) return;
                l.full = l.text; l.text = a; l.wrap = _fitText(ws.join(' '), chars(l, false)); l.h += fs + 1; spare -= fs + 1;
            });
            prev = -Infinity;
            labels.forEach(function (l) { l.ly = Math.max(l.y, prev); prev = l.ly + l.h; });
            for (i = labels.length - 1, prev = lim + lineH; i >= 0; i--) { if (labels[i].ly > prev - labels[i].h) labels[i].ly = prev - labels[i].h; prev = labels[i].ly; }
            for (i = 0, prev = labT; i < labels.length; i++) { if (labels[i].ly < prev) labels[i].ly = prev; prev = labels[i].ly + labels[i].h; }   // unbounded: more labels than room run on below
            if (more) labels.push({ id: '', sid: null, type: 'more', y: limit(), x: null, ly: labels.length ? Math.max(labels[labels.length - 1].ly + labels[labels.length - 1].h, labT) : labT, h: lineH, text: '+' + F.fmt(more, 0, 0) + ' more ' + (more === 1 ? 'label' : 'labels') + ' (see the tally)', text2: '', pr: 9, code: '' });
            if (labels.length) labelBottom = labels[labels.length - 1].ly + labels[labels.length - 1].h - lineH + ext() + Q.padB;
            if (labelBottom > height) height = labelBottom;
            labels.forEach(function (l) {
                var tri = triOf(l), codeW = codeOf(l), maxChars = chars(l, true);
                l.lx = cols.labels.x0 + 12 + tri + (l.mk || 0); l.codeW = codeW; l.tri = tri; if (!l.wrap && !(o.whole === true && l.type !== 'more')) { l.full = l.text; l.text = _fitText(l.text, maxChars); }
                var max2 = Math.max(6, Math.floor((Q.labelsW - 13 - tri - (l.mk || 0)) / ((fs - 1) * 0.55)));     // the second line, one size smaller: cut only when it would pass the column edge
                if (o.whole === true && l.text2) { var wd = _wholeDepth(l.text2, l.alt2, Q.labelsW - 12 - tri - (l.mk || 0), fs - 1); l.text2 = wd[0]; if (wd[1] !== fs - 1) l.fs2 = wd[1]; return; }
                if (l.text2.length > max2 && (l.alt2 || l.alt3)) l.text2 = l.alt2 || [l.alt3, l.alt3.replace(' to ', '\u2013'), 'from ' + l.alt3.replace(/ to \S+/, ''), l.alt3.replace(/ to \S+/, '')].filter(function (t) { return t.length <= max2; })[0] || l.alt3;      // at last the depth it starts at, with its unit
                if (l.text2.length > max2) {
                    // a depth range too long for the column: the unit once, after both depths ('7,330.98–7,430.98 ft'), before any cut
                    var rg = /^(.+?) (\S+) to (.+?) (\S+)((?: TVD)?)$/.exec(l.text2);
                    if (rg && rg[2] === rg[4]) l.text2 = rg[1] + '\u2013' + rg[3] + ' ' + rg[2] + rg[5];
                    if (l.text2.length > max2) l.text2 = l.text2.slice(0, max2 - 1) + '\u2026';
                }
            });
        }
        var H = Math.max(height, PAD_T + 60);
        // a bounded figure keeps the height asked for; a height too small to bound the map at all keeps what the map draws
        if (_fin(o.height) && o.height > 0 && Q.fit && H > o.height) H = Math.max(o.height, PAD_T + 60, labelBottom || 0, mp.height > o.height + 0.5 ? mp.height : 0);
        return { Q: Q, I: I, F: F, fs: fs, map: mp, radial: rad, cols: cols, width: width, height: H, items: items, labels: labels, cx: cx0, legs: legs, dim: dim,
                 showShoes: Q.showShoes, showRock: Q.showRock, labelBottom: labelBottom, line2: line2 };
    }
    function layout(M, ctx, o) {
        var L = _layout(M, ctx, o);
        return { map: L.map, radial: { rOf: L.radial.rOf, width: L.radial.width }, cols: L.cols, width: L.width, height: L.height,
                 items: L.items.map(function (it) { return { type: it.type, id: it.id, sid: it.sid, kind: it.kind, x0: it.x0, x1: it.x1, y0: it.y0, y1: it.y1 }; }),
                 labels: L.labels.map(function (l) { return { id: l.id, sid: l.sid, type: l.type, x: l.lx, y: l.ly, anchorX: l.x, anchorY: l.y, text: l.text + (l.wrap ? ' ' + l.wrap : ''), text2: l.text2, n: l.n || 1 }; }) };
    }

    // ── SVG ────────────────────────────────────────────────────────────────────────────────────────────────
    function _text(x, y, s, fill, more) { return '<text x="' + n(x) + '" y="' + n(y) + '" fill="' + fill + '"' + (more || '') + '>' + _esc(s) + '</text>'; }
    function _snap(y) { return Math.round(y); }
    // round ticks of a ruler: the roundest values first, then finer ones only where the map stretches an interval; yOfVal(v) → y or NaN
    var LAD = [50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1];
    // a depth on a label's second line: the true vertical depth when that line shows TVD and the survey gives one, else the measured depth
    function _tvdOf(tv, md) { var v = NaN; if (tv) { try { v = tv(md); } catch (e) { v = NaN; } } return v; }
    function _dTxt(F, tv, line2, md) { var v = line2 === 'tvd' ? _tvdOf(tv, md) : NaN; return _fin(v) ? F.depth(v) + ' TVD' : F.depth(md); }
    function _dRange(F, tv, line2, a, b) {
        var u = line2 === 'tvd' ? _tvdOf(tv, a) : NaN, v = line2 === 'tvd' ? _tvdOf(tv, b) : NaN;
        return _fin(u) && _fin(v) ? F.depth(u) + ' to ' + F.depth(v) + ' TVD' : F.depth(a) + ' to ' + F.depth(b);
    }
    function _ticks(topD, botD, yOfVal, ppuAt, maxPpu, avg, gap) {
        var ticks = [], guard = 0, whole = LAD[0];
        var room = function (y) { for (var q = 0; q < ticks.length; q++) if (Math.abs(ticks[q].y - y) < gap) return false; return true; };
        LAD.forEach(function (st) { if (st * avg >= gap) whole = st; });                    // the step of a linear ruler of this height
        var y0 = yOfVal(topD);
        if (_fin(y0)) ticks.push({ v: topD, y: y0, dec: 0 });
        LAD.forEach(function (st) {
            if (st * maxPpu < gap || st < whole / 10 || (botD - topD) / st > 5000 || guard > 20000) return;      // two of them can never be far enough apart / too fine / too many
            for (var v = Math.ceil(topD / st + 1e-9) * st; v < botD - st * 1e-9 && guard <= 20000; v += st, guard++) {
                var vv = Math.round(v / st) * st, y;
                if (st < whole && ppuAt(vv) * st < gap) continue;          // a finer value only where the map stretches
                y = yOfVal(vv);
                if (_fin(y) && room(y)) ticks.push({ v: vv, y: y, dec: st < 1 ? 1 : 0 });
            }
        });
        return ticks.sort(function (p, q) { return p.y - q.y; });
    }
    function svg(M, ctx, o) {
        o = o || {};
        var L = _layout(M, ctx, o), Q = L.Q, I = L.I, F = L.F, T = _pal(o.theme), SP = _spal(null, T.name), IC = _ipal(T), SPI = Object.assign({}, SP, { steel: IC.inner, steelEdge: IC.innerEdge, bore: IC.innerBore }), SPJ = Object.assign({}, SP, { steel: T.line.chem, steelEdge: T.line.chem, bore: IC.innerBore }), mp = L.map, rad = L.radial, cols = L.cols, W = L.width, H = L.height, cx = L.cx, fs = L.fs, uid = _uid(o.uid);
        var out = [], sel = {}, added = {}, changed = {}, barriers = Q.barriers, used = {}, k, byRow = {};
        L.items.forEach(function (it) { if (it.type === 'row') byRow[it.id] = it; });
        var Y = function (md) { return _snap(mp.yOf(md)); };
        // where the surface stack stands: its parts bottom up from the datum line, a wellhead below it or the seabed
        var stackAt = {}, yS = Y(Q.stack.md);
        Q.stack.list.forEach(function (e) { var h = Math.max(4, Math.round(e.h)); e.y1 = yS; e.y0 = yS - h; yS -= h; if (e.row) stackAt[e.row.r.id] = e; });
        _arr(o.sel).forEach(function (id) { sel[String(id)] = 1; });
        if (_isObj(o.diff)) { _arr(o.diff.added).forEach(function (id) { added[String(id)] = 1; }); _arr(o.diff.changed).forEach(function (id) { changed[String(id)] = 1; }); }
        var title = (_isObj(M) && _isObj(M.doc) && M.doc.title) ? String(M.doc.title) : '';
        var aria = (typeof o.aria === 'string' && o.aria) ? o.aria : ('Well schematic' + (title ? ': ' + title : ''));
        var rev = (_isObj(o.diff) && typeof o.diff.rev === 'string') ? o.diff.rev.slice(0, 3) : '';
        L.items.forEach(function (it) {
            if (it.type === 'form') used[_patKey(it.kind)] = 1;
            if (it.type === 'plug') { if (it.kind === 'cement') used.cement = 1; if (it.kind === 'sand') used.sandfill = 1; if (it.kind === 'pbtd') used.plugfill = 1; }
        });
        I.casing.forEach(function (S) { if (S.toc !== null && S.rows.length && S.toc < S.bot) used.cement = 1; });

        // the body is built first (the label step may have made the drawing higher), the root is put around it at the end
        out.push(_patterns(uid, T, used));
        // the MD ruler (the first plain group): ticks at round display values, the roundest first, 30 px apart or more
        var unit = F.lab('length', 'ft'), ax = cols.ruler.x1 - 6, topD = F.dv(0, 'length'), botD = F.dv(I.bot, 'length'), yTop = mp.yOf(0), TICK_GAP = Math.max(30, fs + 3);
        out.push('<g>' + _line(ax, yTop, ax, mp.yOf(I.bot), T.faint, 1) + _text(ax, PAD_T - 10, 'MD (' + unit + ')', T.dim, ' text-anchor="end" font-size="' + (fs - 1) + '"'));
        var bx = mp.breaks.map(function (b) { var d0 = F.dv(b.md0, 'length'), d1 = F.dv(b.md1, 'length'); return { d0: d0, d1: d1, ppu: d1 > d0 ? (b.y1 - b.y0) / (d1 - d0) : 0 }; });
        // an interval squeezed below the tick gap (a long run under o.height) carries no tick inside it: its edges are a few px apart, so a
        // value inside would read as the depth of the part drawn at either edge
        // value inside would read as the depth of the part drawn at either edge. Instead the depth where the drawing resumes (the bottom edge
        // of the squeezed interval, in whole display units) gets a tick when no other tick is that close
        // (neighbouring squeezed intervals count as one: the series [md0, md1])
        var sqz = [];
        mp.breaks.forEach(function (b) {
            if (!(b.y1 - b.y0 < TICK_GAP)) return;
            var last = sqz[sqz.length - 1];
            if (last && Math.abs(last.md1 - b.md0) < 1e-6 && b.y1 - last.y0 < TICK_GAP) { last.md1 = b.md1; last.y1 = b.y1; } else sqz.push({ md0: b.md0, md1: b.md1, y0: b.y0, y1: b.y1 });
        });
        var squeezed = function (md) { return sqz.some(function (b) { return md > b.md0 + 1e-3 && md < b.md1 - 1e-3; }); };
        var withEdges = function (list, mdOfT, valOf, yOfVal) {
            list = list.filter(function (t) { var md = mdOfT(t.v); return !(_fin(md) && squeezed(md)); });
            sqz.forEach(function (b) {
                var v = Math.round(valOf(b.md1)), y = _fin(v) ? yOfVal(v) : NaN;
                if (!_fin(v) || !_fin(y) || list.some(function (t) { return Math.abs(t.y - y) < Math.max(15, fs + 4); })) return;
                list.push({ v: v, y: y, dec: 0 });
            });
            return list.sort(function (p, q) { return p.y - q.y; });
        };
        var ppuAt = function (v) { var lo = 0, hi = bx.length - 1; while (lo < hi) { var mid = (lo + hi) >> 1; if (bx[mid].d1 < v) lo = mid + 1; else hi = mid; } return bx.length ? bx[lo].ppu : 0; };
        if (I.any && _fin(botD) && botD > topD) {
            var maxPpu = 0; bx.forEach(function (b) { if (b.ppu > maxPpu) maxPpu = b.ppu; });
            var yOfV = function (v) { return mp.yOf(F.fromDisp(v, 'length')); };
            withEdges(_ticks(topD, botD, yOfV, ppuAt, maxPpu, (yOfV(botD) - yOfV(topD)) / (botD - topD), TICK_GAP), function (v) { return F.fromDisp(v, 'length'); },
                      function (md) { return F.dv(md, 'length'); }, yOfV).forEach(function (t) {
                out.push(_line(ax - 4, t.y, ax, t.y, T.dim, 1) + _text(ax - 6, t.y + fs * 0.35, F.fmt(t.v, 0, t.dec), T.dim, ' text-anchor="end"'));
            });
        }
        out.push('</g>');
        // the TVD ruler: round true vertical depths at the measured depth where the survey first reaches them
        if (Q.showTvd) {
            // one table of (md, tvd): every break edge, eight points inside each break and a grid of 400 steps; the TVD ruler reads it only
            // (the survey is called about 800 times, never per tick); tmax = the deepest TVD reached so far, so 'where the survey first
            // reaches a TVD' is a binary search even where the well climbs
            var tx = cols.ruler.x0 + Q.tvdW - 6, samp = [], tvdOf = function (md) { var v; try { v = Q.tv(md); } catch (e) { v = NaN; } return _fin(v) ? v : NaN; }, mds = [0, I.bot], j;
            mp.breaks.forEach(function (b) { for (var q = 0; q <= 8; q++) mds.push(b.md0 + (b.md1 - b.md0) * q / 8); });
            for (j = 1; j < 400; j++) mds.push(I.bot * j / 400);
            mds.sort(function (p, q) { return p - q; }).forEach(function (md) { if (md < 0 || md > I.bot || (samp.length && md - samp[samp.length - 1].md < 1e-6)) return; var t = tvdOf(md); if (_fin(t)) samp.push({ md: md, t: t }); });
            var tmax = []; samp.forEach(function (p, q) { tmax.push(q ? Math.max(tmax[q - 1], p.t) : p.t); });
            var mdAtT = function (tv) {
                if (!samp.length || tv < samp[0].t - 1e-9 || tv > tmax[tmax.length - 1] + 1e-9) return NaN;
                if (tv <= samp[0].t) return samp[0].md;
                var lo = 1, hi = samp.length - 1;
                while (lo < hi) { var mid = (lo + hi) >> 1; if (tmax[mid] >= tv) hi = mid; else lo = mid + 1; }
                var p = samp[lo - 1], q = samp[lo];
                return q.t === p.t ? p.md : p.md + (q.md - p.md) * (tv - p.t) / (q.t - p.t);
            };
            var tT = Infinity, tB = -Infinity; samp.forEach(function (s) { if (s.t < tT) tT = s.t; if (s.t > tB) tB = s.t; });
            out.push('<g data-ruler="tvd">' + _line(tx, yTop, tx, mp.yOf(I.bot), T.faint, 1) + _text(tx, PAD_T - 10, 'TVD (' + unit + ')', T.dim, ' text-anchor="end" font-size="' + (fs - 1) + '"'));
            if (samp.length > 1 && tB > tT) {
                var dT = F.dv(tT, 'length'), dB = F.dv(tB, 'length'), yOfT = function (v) { var md = mdAtT(F.fromDisp(v, 'length')); return _fin(md) ? mp.yOf(md) : NaN; };
                var tvPpu = function (v) { var md = mdAtT(F.fromDisp(v, 'length')), e = F.fromDisp(Math.max(Math.abs(v) * 1e-3, 0.5), 'length'), m2 = mdAtT(F.fromDisp(v, 'length') + e); return (_fin(md) && _fin(m2) && m2 > md) ? (mp.yOf(m2) - mp.yOf(md)) / F.dv(e, 'length') : 0; };
                var mx = 0; for (var q = 0; q <= 20; q++) mx = Math.max(mx, tvPpu(dT + (dB - dT) * q / 20));
                withEdges(_ticks(dT, dB, yOfT, tvPpu, mx, (mp.yOf(I.bot) - yTop) / Math.max(dB - dT, EPS), TICK_GAP), function (v) { return mdAtT(F.fromDisp(v, 'length')); },
                          function (md) { var e = null; samp.forEach(function (p) { if (!e && Math.abs(p.md - md) < 1e-6) e = p; }); return e ? F.dv(e.t, 'length') : NaN; }, yOfT).forEach(function (t) {
                    out.push(_line(tx - 4, t.y, tx, t.y, T.dim, 1) + _text(tx - 6, t.y + fs * 0.35, F.fmt(t.v, 0, t.dec), T.dim, ' text-anchor="end" data-tvd="1"'));
                });
            }
            out.push('</g>');
        }
        // the heading: the depth convention drawn
        var anyShort = mp.breaks.some(function (b) { return b.short; }), heads = Q.fit ? (anyShort ? ['Not to scale \u00b7 long runs shortened', 'Not to scale \u00b7 runs shortened', 'Not to scale (breaks)', 'Not to scale'] : ['Not to scale']) : ['Depth to scale'];
        var headMax = Math.max(6, Math.floor((cols.labels.x1 - cols.labels.x0 - 16) / ((fs - 1) * 0.56))), head = heads.filter(function (h) { return h.length <= headMax; })[0] || heads[heads.length - 1];
        if (cols.labels.x1 - cols.labels.x0 > 40) out.push(_text(cols.labels.x0 + 12, PAD_T - 10, _fitText(head, headMax), T.dim, ' font-size="' + (fs - 1) + '" data-head="1"'));
        else out.push(_text(cols.well.x1 - 4, PAD_T - 10, Q.fit ? 'Not to scale' : 'To scale', T.dim, ' text-anchor="end" font-size="' + (fs - 1) + '" data-head="1"'));
        // formations: the rock column and a faint line across the well at each top
        L.items.forEach(function (it) {
            if (it.type !== 'form') return;
            var h = it.y1 - it.y0;
            out.push('<g data-wsb="form" data-id="' + _esc(it.id) + '"><title>' + _esc(it.name) + (it.kind ? ' (' + _esc(_rockName(it.kind)) + ')' : '') + '</title>' +
                     _rect(it.x0, _snap(it.y0), it.x1 - it.x0, Math.max(_snap(it.y1) - _snap(it.y0), 1), 'url(#' + uid + 'p-' + _patKey(it.kind) + ')', ' stroke="' + T.faint + '" stroke-width="0.6"') +
                     _line(cols.rock.x0, _snap(it.y0) + 0.5, cols.well.x1, _snap(it.y0) + 0.5, T.faint, 0.6, ' stroke-dasharray="2 3"') + '</g>');
        });
        // reference levels behind the well: the sea between sea level and the seabed, ground and seabed hatching
        var outerAt = function (md) { var w = 0; I.casing.forEach(function (S) { if (S.rows.length && md >= S.top - EPS && md <= S.bot + EPS) w = Math.max(w, rad.rOf(_segAt(S, md).od), S.hole ? rad.rOf(S.hole) : 0); }); return w; };
        var refs = [{ kind: 'datum', md: 0 }].concat(I.refs), refOut = [], wellL = cols.well.x0 + Q.numW + 2, wellR = cols.well.x1 - Q.grpW - 2, gndL = Math.min(wellL, cols.rock.x1 + 2);
        var msl = I.refs.filter(function (x) { return x.kind === 'msl'; })[0];
        if (I.seabed !== null && msl) out.push('<g data-part="sea">' + _rect(wellL, Y(msl.md), wellR - wellL, Y(I.seabed) - Y(msl.md), T.water) + '</g>');
        I.refs.forEach(function (x) {
            if (x.kind === 'msl') return;
            var y = Y(x.md), w = outerAt(x.md) + 2, s = [], segs = [[gndL, cx - w], [cx + w, wellR]];
            segs.forEach(function (sg) { if (sg[1] - sg[0] < 4) return; s.push(_line(sg[0], y + 0.5, sg[1], y + 0.5, T.ground, 1.2)); for (var xx = sg[0] + 2; xx < sg[1] - 3; xx += 6) s.push(_line(xx, y + 5, xx + 4, y + 1, T.ground, 0.8)); });
            out.push('<g data-part="' + x.kind + '">' + s.join('') + '</g>');
        });
        // hole walls, open hole, cement (behind the pipe)
        var deepest = 0, prevShoe = 0;
        I.casing.forEach(function (S) {
            if (!S.rows.length) return;
            var yb = Y(S.bot), holeTop = Math.max(S.top, Math.min(prevShoe, S.bot)), rh = S.hole ? rad.rOf(S.hole) : null, roMax = 0;
            S.seg.forEach(function (g) { roMax = Math.max(roMax, rad.rOf(g.od)); });
            if (rh !== null && rh > roMax + 1 && S.bot > holeTop) {
                var yh = Y(holeTop);
                out.push('<path d="M' + n(cx - rh) + ' ' + n(yh) + 'V' + n(yb) + 'M' + n(cx + rh) + ' ' + n(yh) + 'V' + n(yb) + '" stroke="' + T.hole + '" stroke-width="1" stroke-dasharray="3 2" fill="none"/>');
            }
            if (S.toc !== null && S.toc < S.bot) {
                // cement: from its top to the shoe; inside an outer casing it fills the gap to that casing, below it the gap to the hole wall
                var t0 = Math.max(S.toc, S.top), gr = _cemFrom(I, S, Math.max(S.toc, S.top)), cuts = [t0, S.bot];
                if (gr > t0 && gr < S.bot) cuts.push(gr);
                I.casing.forEach(function (T2) { if (T2 !== S && T2.rows.length) { if (T2.bot > t0 && T2.bot < S.bot) cuts.push(T2.bot); if (T2.top > t0 && T2.top < S.bot) cuts.push(T2.top); } });
                S.seg.forEach(function (g) { if (g.top > t0 && g.top < S.bot) cuts.push(g.top); });
                cuts = cuts.sort(function (a, b) { return a - b; }).filter(function (v, i, a) { return !i || v - a[i - 1] > EPS; });
                for (var c = 1; c < cuts.length; c++) {
                    var a0 = cuts[c - 1], a1 = cuts[c], mid = (a0 + a1) / 2, g = _segAt(S, mid), ro = rad.rOf(g.od), ob = _outerAt(I, S, mid), orr = ob !== null ? rad.rOf(ob) : ro + 5;
                    if (!(orr > ro + 0.5) || mid < _cemFrom(I, S, mid)) continue;
                    var ya = Y(a0), hh = Y(a1) - ya;
                    if (hh > 0) out.push(_rect(cx - orr, ya, orr - ro, hh, 'url(#' + uid + 'p-cement)') + _rect(cx + ro, ya, orr - ro, hh, 'url(#' + uid + 'p-cement)'));
                }
            }
            if (S.bot > prevShoe) prevShoe = S.bot;
            if (S.kind !== 'slotted' && S.bot > deepest) deepest = S.bot;
        });
        if (I.openHole && I.openHole.td > deepest) {
            var ro0 = rad.rOf(I.openHole.dia || _ohDefault(I)), y0h = Y(deepest), y1h = Y(I.openHole.td);
            out.push('<path d="M' + n(cx - ro0) + ' ' + n(y0h) + 'V' + n(y1h) + 'H' + n(cx + ro0) + 'V' + n(y0h) + '" stroke="' + T.hole + '" stroke-width="1.2" stroke-dasharray="4 2" fill="none"/>');
        }
        // parts, in drawing order
        function overlays(it, y0, y1) {
            var extra = '';
            if (barriers && !_own(Q.held, it.id) && (it.r.barrier === 'P' || it.r.barrier === 'S')) extra += _rect(it.x0 - 1.5, y0, it.x1 - it.x0 + 3, y1 - y0, 'none', ' stroke="' + (it.r.barrier === 'P' ? T.barP : T.barS) + '" stroke-width="2.2"');
            if (added[it.id] || changed[it.id]) extra += _rect(it.x0 - 3, y0 - 1, it.x1 - it.x0 + 6, y1 - y0 + 2, 'none', ' stroke="' + (added[it.id] ? T.added : T.changed) + '" stroke-width="1.2" stroke-dasharray="1 2"');
            if (sel[it.id]) extra += _rect(it.x0 - 4, y0 - 2, it.x1 - it.x0 + 8, y1 - y0 + 4, 'none', ' stroke="' + T.sel + '" stroke-width="1.4" stroke-dasharray="4 2" data-sel="1"');
            return extra;
        }
        function rowG(it) {
            var y0 = _snap(it.y0), y1 = Math.max(_snap(it.y1), y0 + 1), r = it.r, body;
            var g = { cx: it.cx, y0: y0, y1: y1, ri: it.ri, ro: it.ro, rc: it.rc, rt: it.rt, rb: it.rb, theme: T.name, pal: it.S.host ? (it.S.src.inject ? SPJ : SPI) : SP, sw: 1, state: _own(Q.held, it.id) ? 'open' : r.state, opts: it.opts, uid: uid };
            if (it.sym === 'xover') {
                var rows = it.S.rows, i = rows.indexOf(r), nx = null;
                for (var j = i + 1; j < rows.length && !nx; j++) if (rows[j].pipe) nx = rows[j];
                if (nx) { var fx = rad.rOfS(it.S); g.ro2 = fx(nx.od); g.ri2 = Math.min(fx(nx.id_in), g.ro2 - 1); }
            }
            if (stackAt[r.id]) {                         // surface equipment in a string: drawn on the stack above the datum, its band as plain pipe
                var e = stackAt[r.id];
                body = symbol(e.sym, { cx: cx, y0: e.y0, y1: e.y1, ro: e.ro, ri: e.ri, rc: e.rc, theme: T.name, pal: SP, sw: 1, state: r.state, opts: e.opts, uid: uid }) + (y1 - y0 > 1 ? symbol('pipe', g) : '');
                if (sel[it.id]) body += _rect(cx - e.reachL - 2, e.y0 - 2, e.reachL + e.reachR + 4, e.y1 - e.y0 + 4, 'none', ' stroke="' + T.sel + '" stroke-width="1.4" stroke-dasharray="4 2"');
            } else if ((it.pipe && it.sym === 'pipe' && it.S.role === 'casing') || it.drilled) body = _walls(g, it.ro, it.ri, T.casing[it.S.rank % T.casing.length]);
            else if (it.pipe && it.S.host && it.S.src.inject) body = injPipe(it, y0, y1);
            else if (it.pipe && it.S.host && !r.sized) body = dashedPipe(it, y0, y1);
            else if (it.pipe && it.sym === 'pipe') {
                var jt = r.measured ? r.len / r.lens.length : (r.jt || 0);
                if (jt > 0 && r.len > 0 && !it.shortBand) { var pj = (y1 - y0) * jt / r.len; if (pj >= 6) g.opts = Object.assign({}, g.opts, { joint: pj }); }
                body = symbol('pipe', g);
            } else body = symbol(it.sym, g);
            return '<g data-wsb="row" data-id="' + _esc(it.id) + '" data-sid="' + _esc(it.sid) + '"' + (it.dim ? ' opacity="0.42"' : '') + '><title>' + _esc(it.name) + (_own(Q.held, it.id) ? ' (held open by ' + _esc(Q.held[it.id]) + ')' : '') + '</title>' + body + injEnd(it, y1) + (_own(Q.held, it.id) ? heldMark(it, y0, y1) : '') + overlays(it, y0, y1) + '</g>';
        }
        // an injection string (release 6.1): a line of 2 to 3 px in the colour of a chemical line (never as wide as the smallest pipe that is drawn), with a tick at its end; the clear band round it takes the press
        function injPipe(it, y0, y1) { var hw = Math.max(it.ro, Math.min(5, it.rc - 1)); return _rect(it.cx - hw, y0, 2 * hw, y1 - y0, 'transparent') + _line(it.cx, y0, it.cx, y1, T.line.chem, Math.max(2, Math.min(3, 2 * it.ro)), it.r.sized ? '' : ' stroke-dasharray="6 3"'); }
        function injEnd(it, y1) { return it.S.host && it.S.src.inject && it.S.rows[it.S.rows.length - 1] === it.r ? _line(it.cx - 6, y1, it.cx + 6, y1, T.line.chem, 2, ' data-part="inject-end"') : ''; }
        // a run of a string inside another one without a size: its walls are dashed
        function dashedPipe(it, y0, y1) {
            var w = it.ro - it.ri, m = (it.ro + it.ri) / 2, d = ' stroke-dasharray="6 3"';
            return _rect(it.cx - it.ro, y0, 2 * it.ro, y1 - y0, IC.innerBore) + _line(it.cx - m, y0, it.cx - m, y1, IC.inner, w, d) + _line(it.cx + m, y0, it.cx + m, y1, IC.inner, w, d) +
                   _line(it.cx - it.ro, y0, it.cx - it.ro, y1, IC.innerEdge, 1, d) + _line(it.cx + it.ro, y0, it.cx + it.ro, y1, IC.innerEdge, 1, d);
        }
        // a valve that cannot close with a string through it: a small warning triangle beside it
        function heldMark(it, y0, y1) {
            var x = it.cx + Math.max(it.ro + 5, Math.min(Math.max(it.rt || 0, it.ro * 1.35) + 6, it.rc - 5)), y = (y0 + y1) / 2;
            return '<g data-part="held-open">' + _poly([[x, y - 4.5], [x + 5, y + 4], [x - 5, y + 4]], T.bg, ' stroke="' + T.warn + '" stroke-width="1.3" stroke-linejoin="round"') + _line(x, y - 1.5, x, y + 1, T.warn, 1.2) + _rect(x - 0.6, y + 1.9, 1.2, 1.2, T.warn) + '</g>';
        }
        function shoe(S) {
            var g = _segAt(S, S.bot), ro = rad.rOf(g.od), yb = Y(S.bot), col = T.casing[S.rank % T.casing.length];
            return _poly([[cx - ro, yb], [cx - ro - 6, yb], [cx - ro, yb - 9]], col) + _poly([[cx + ro, yb], [cx + ro + 6, yb], [cx + ro, yb - 9]], col);
        }
        var open = null;
        L.items.forEach(function (it) {
            if (open && !(it.type === 'row' && it.sid === open.id && it.S.role === 'casing')) {            // close the casing group: shoe wedges and outline
                out.push(shoe(open.S));
                if (sel[open.S.id]) out.push(_rect(open.x0 - 4, _snap(open.y0) - 2, open.x1 - open.x0 + 8, _snap(open.y1) - _snap(open.y0) + 4, 'none', ' stroke="' + T.sel + '" stroke-width="1.4" stroke-dasharray="4 2" data-sel="1"'));
                out.push('</g>'); open = null;
            }
            if (it.type === 'casing') { out.push('<g data-wsb="casing" data-id="' + _esc(it.id) + '"><title>' + _esc(it.name) + '</title>'); open = it; }
            else if (it.type === 'row') out.push(rowG(it));
            else if (it.type === 'perf') out.push(perfG(it));
            else if (it.type === 'plug') out.push(plugG(it));
            else if (it.type === 'line') out.push(lineG(it));
            else if (it.type === 'mark') out.push('<g data-wsb="mark" data-id="' + _esc(it.id) + '"><title>' + _esc(it.name) + '</title>' + _line(it.x0, _snap(it.y) + 0.5, it.x1, _snap(it.y) + 0.5, T.mark, sel[it.id] ? 2 : 1, ' stroke-dasharray="6 3"') + '</g>');
            if (it.type === 'row' && it.sym === 'ytool') L.legs.forEach(function (lg) { if (lg.id === it.id) out.push(legG(lg)); });
        });
        if (open) { out.push(shoe(open.S)); if (sel[open.S.id]) out.push(_rect(open.x0 - 4, _snap(open.y0) - 2, open.x1 - open.x0 + 8, _snap(open.y1) - _snap(open.y0) + 4, 'none', ' stroke="' + T.sel + '" stroke-width="1.4" stroke-dasharray="4 2" data-sel="1"')); out.push('</g>'); }
        function perfG(it) {
            var st = it.kind, col = st === 'squeezed' ? T.perfSq : T.perf, y0 = _snap(it.y0), y1 = _snap(it.y1), hh = y1 - y0, stepP = hh < 21 ? 5 : Math.max(6, hh / 40);
            var reach = it.ro + 8, s = ['<g data-wsb="perf" data-id="' + _esc(it.id) + '"><title>' + _esc((it.name || 'Perforations') + ' (' + st + ')') + '</title>'];
            for (var yy = y0 + Math.min(3, hh / 2); yy <= y1 - Math.min(2, hh / 3) + 0.01; yy += stepP) {
                [-1, 1].forEach(function (sd) {
                    var xa = cx + sd * (it.ri - 1), xb = cx + sd * reach, pts = [[xa, yy], [xb, yy - 2], [xb, yy + 2]];
                    if (st === 'planned') s.push(_poly(pts, 'none', ' stroke="' + col + '" stroke-width="0.8" stroke-dasharray="1.5 1"'));
                    else s.push(_poly(pts, col, ' stroke="' + col + '" stroke-width="0.8"'));
                });
            }
            if (st === 'squeezed') [-1, 1].forEach(function (sd) { s.push(_rect(sd < 0 ? cx - it.ri - 1 : cx + it.ri - 1.5, y0, 2.5, Math.max(hh, 1), T.cementInk)); });   // the squeeze cement across the holes
            if (sel[it.id]) s.push(_rect(it.x0 - 2, y0 - 2, it.x1 - it.x0 + 4, hh + 4, 'none', ' stroke="' + T.sel + '" stroke-width="1.4" stroke-dasharray="4 2" data-sel="1"'));
            return s.join('') + '</g>';
        }
        function plugG(it) {
            var w = it.x1 - it.x0, y0 = _snap(it.y0), y1 = Math.max(_snap(it.y1), y0 + 5), ph = y1 - y0, b, r = it.r;
            var g = { cx: cx, y0: y0, y1: y1, ro: Math.max(2, r * 0.5), ri: Math.max(1, r * 0.3), rc: r, theme: T.name, pal: SP, sw: 1, state: 'set', opts: {}, uid: uid };
            if (it.kind === 'bridge') b = symbol('bridgeplug', g);
            else if (it.kind === 'retainer') b = symbol('retainer', g);
            else if (it.kind === 'fish') { g.ro = Math.max(2, r * 0.42); g.ri = Math.max(1, g.ro * 0.6); b = symbol('fish', g); }
            else if (it.kind === 'cement' || it.kind === 'sand') b = _rect(it.x0, y0, w, Math.max(ph, 8), 'url(#' + uid + 'p-' + (it.kind === 'sand' ? 'sandfill' : 'cement') + ')', ' stroke="' + T.plug + '" stroke-width="1"');
            else if (it.kind === 'pbtd') {
                // plug-back depth: a heavy line across the bore, hatched below (to the hole bottom when it is in open hole)
                var hb = Math.min(10, Math.max(4, ph)), oh = I.openHole && it.p.top_ft > prevShoe + EPS;      // below every shoe, a slotted liner's too
                if (oh) hb = Math.max(hb, Y(I.openHole.td) - y0);
                b = _rect(it.x0, y0, w, hb, 'url(#' + uid + 'p-plugfill)') + _line(it.x0, y0 + 1, it.x1, y0 + 1, T.plug, 2);
            } else b = _rect(it.x0, y0, w, 5, T.plug);
            return '<g data-wsb="plug" data-id="' + _esc(it.id) + '"><title>' + _esc(it.name || PLUG_NAMES[it.kind] || it.kind) + '</title>' + b + (sel[it.id] ? _rect(it.x0 - 3, y0 - 3, w + 6, Math.max(ph, 5) + 6, 'none', ' stroke="' + T.sel + '" stroke-width="1.4" stroke-dasharray="4 2" data-sel="1"') : '') + '</g>';
        }
        function legG(lg) {
            // the bypass tubing beside the pump: walls and bore on from the Y-tool to the end of the pump assembly, closed at the bottom
            var y0 = _snap(lg.y0), y1 = _snap(lg.y1), x = lg.x;
            if (!(y1 > y0 + 1)) return '';
            return '<g data-part="bypass"' + (lg.dim ? ' opacity="0.42"' : '') + '>' + _rect(x - lg.il, y0, 2 * lg.il, y1 - y0, SP.bore) + _rect(x - lg.rl, y0, lg.rl - lg.il, y1 - y0, SP.steel) + _rect(x + lg.il, y0, lg.rl - lg.il, y1 - y0, SP.steel) +
                   _line(x - lg.rl, y0, x - lg.rl, y1, SP.steelEdge, 1) + _line(x + lg.rl, y0, x + lg.rl, y1, SP.steelEdge, 1) + _rect(x - lg.rl, y1 - 2, 2 * lg.rl, 2, SP.steelEdge) + '</g>';
        }
        function lineG(it) {
            var lc = _own(T.line, it.kind) ? T.line[it.kind] : T.dim, x = it.xl, y0 = _snap(it.y0), y1 = _snap(it.y1), s = [], dash = it.kind === 'elec' ? ' stroke-dasharray="5 2"' : (it.kind === 'fibre' ? ' stroke-dasharray="1 2"' : '');
            var sw = sel[it.id] ? 2.2 : 1.2;
            for (var c = 0; c < it.ch; c++) {
                var dx = (c - (it.ch - 1) / 2) * 2.2 * -it.sd;
                s.push('<path d="M' + n(x + dx) + ' ' + n(y0) + 'V' + n(y1 + (it.ch > 1 ? (c - (it.ch - 1) / 2) * 2 : 0)) + 'H' + n(it.toX) + '" stroke="' + lc + '" stroke-width="' + sw + '" fill="none"' + dash + '/>');
            }
            s.push(_rect(it.toX - 1.6, y1 - 1.6, 3.2, 3.2, lc));
            // protector ticks on the pipe runs passed: at each coupling when the joints are drawn apart, else every 14 px
            if (it.clamp !== 'none') it.passed.forEach(function (r) {
                if (!r.pipe || !(r.len > 0)) return;
                var bi = byRow[r.id], a = Y(r.top), b = Y(r.bot), jt = r.measured ? r.len / r.lens.length : (r.jt || 0), pj = (jt > 0 && bi && !bi.shortBand) ? (b - a) * jt / r.len : 0, step = pj >= 6 ? pj : 14, hw = 2.5 + (it.ch - 1) * 1.1;
                for (var yy = a + step; yy < b - 2; yy += step) {
                    if (it.clamp !== 'mid') s.push(_line(x - hw, yy, x + hw, yy, lc, 1.2));
                    if ((it.clamp === 'mid' || it.clamp === 'both') && yy - step / 2 > a + 1) s.push('<circle cx="' + n(x) + '" cy="' + n(yy - step / 2) + '" r="1.3" fill="' + lc + '"/>');
                }
            });
            // a sealing row passed: the line goes through a feed-through (filled ring), or one is not entered (warning ring with a cross)
            it.feed.forEach(function (f) {
                var yy = _snap(f.y);
                if (f.ok) s.push('<circle cx="' + n(x) + '" cy="' + n(yy) + '" r="3.2" fill="' + T.bg + '" stroke="' + lc + '" stroke-width="1.6" data-feed="ok"/>');
                else s.push('<circle cx="' + n(x) + '" cy="' + n(yy) + '" r="4" fill="' + T.bg + '" stroke="' + T.warn + '" stroke-width="1.6" data-feed="none"/>' + _line(x - 2.2, yy - 2.2, x + 2.2, yy + 2.2, T.warn, 1.4) + _line(x - 2.2, yy + 2.2, x + 2.2, yy - 2.2, T.warn, 1.4));
            });
            return '<g data-wsb="line" data-id="' + _esc(it.id) + '"' + (it.dim ? ' opacity="0.42"' : '') + '><title>' + _esc((it.name || LINE_NAMES[it.kind] || it.kind) + (it.feed.some(function (f) { return !f.ok; }) ? ' \u2014 passes a sealing row without a feed-through entered' : '')) + '</title>' + s.join('') + '</g>';
        }
        // surface equipment of M.surface on the datum line (or the seabed): wellhead and tree / flowhead / preventer stack, bottom up
        // (equipment that is a row of a string was drawn in that row's group)
        var stk = Q.stack.list.filter(function (e) { return !e.row; }).map(function (e) {
            return symbol(e.sym, { cx: cx, y0: e.y0, y1: e.y1, ro: e.ro, ri: e.ri, rc: e.rc, theme: T.name, pal: SP, sw: 1, state: '', opts: e.opts, uid: uid });
        });
        // the texts in place left of the well never overlap: the reference labels are placed first (above their line, else below it), then
        // the captions of the surface parts (anywhere within their part's height), then the row numbers and the shoe labels (left out / moved down)
        var taken = [], fsr = fs - 1, leftX = cols.ruler.x1 + 2;
        // the boxes hold the real glyphs (a browser measures sans-serif text at up to ≈ 0.6 em per character, ascent ≈ 0.95 em, descent ≈ 0.28 em)
        var tw = function (t, f) { return String(t).length * f * 0.6; }, box = function (xr, base, t, f) { return { x0: xr - tw(t, f), x1: xr, y0: base - f * 0.95, y1: base + f * 0.28 }; };
        var hit = function (b) { for (var q = 0; q < taken.length; q++) { var c = taken[q]; if (b.x0 < c.x1 && b.x1 > c.x0 && b.y0 < c.y1 && b.y1 > c.y0) return true; } return false; };
        var stackReach = function (y0, y1) { var w = 0; Q.stack.list.forEach(function (e) { if (e.y0 < y1 && e.y1 > y0) w = Math.max(w, e.reachL); }); return w; };
        var R0 = _isObj(M) && _isObj(M.ref) ? M.ref : {}, datum = (typeof R0.datum === 'string' && R0.datum) ? R0.datum : '', refTxt = [];
        // with a string inside another one the strip of row numbers says whose rows it counts; the reference labels keep clear of it
        var numS = Q.showNums && I.nested.length && W >= NARROW_W ? I.strings.filter(function (S) { return S.id === Q.numSid; })[0] : null, numHead = '';
        if (numS) {
            numHead = _fitText('No. - ' + (numS.name || 'String'), Math.max(6, Math.floor((cols.well.x1 - cols.well.x0 - (cols.labels.x1 - cols.labels.x0 > 40 ? 4 : 88)) / (fsr * 0.58))));
            taken.push(box(cols.well.x0 + tw(numHead, fsr), PAD_T - 10, numHead, fsr));
        }
        I.refs.forEach(function (x) { if (x.kind !== 'msl') taken.push({ x0: gndL, x1: cx - outerAt(x.md) - 2, y0: Y(x.md) - 0.5, y1: Y(x.md) + 6 }); });   // the ground / seabed hatching
        refs.slice().sort(function (a, b) { return a.md - b.md; }).forEach(function (x) {
            var y = Y(x.md), full = '', short = '', pick = null;
            if (x.kind === 'datum') { if (!datum) return; short = datum; full = datum + (R0.name ? ' ' + String(R0.name) : '') + (_fin(R0.elev_ft) ? ', elevation ' + F.len(R0.elev_ft) : ''); }
            else if (x.kind === 'gl') { short = 'GL'; full = 'Ground level' + (_fin(R0.gl_ft) ? ', elevation ' + F.len(R0.gl_ft) : ''); }
            else if (x.kind === 'msl') { short = 'MSL'; full = 'Sea level'; }
            else { short = 'Seabed'; full = 'Seabed, water depth ' + F.len(R0.water_ft); }
            [full, short].some(function (t) {                  // the full text above the line, else below it, else the short one
                return [y - 3, y + fsr + (x.kind === 'gl' || x.kind === 'seabed' ? 7 : 3)].some(function (base) {
                    var xr = cx - Math.max(outerAt(x.md), 6, stackReach(base - fsr, base + 2)) - 6, b = box(xr, base, t, fsr);
                    if (!t || b.x0 < leftX || hit(b)) return false;
                    pick = { t: t, xr: xr, base: base }; taken.push(b); return true;
                });
            });
            refTxt.push({ x: x, y: y, full: full, pick: pick, lc: x.kind === 'msl' ? T.waterInk : (x.kind === 'datum' ? T.dim : T.ground) });
        });
        // a caption left of each part of M.surface's stack: what it is, its size and rating as entered (else the name alone)
        if (stk.length) {
            var sf = _isObj(M) && _isObj(M.surface) ? M.surface : {}, cap = [];
            Q.stack.list.forEach(function (e) {
                if (e.row) return;
                var nm0 = e.sym === 'wellhead' ? 'Wellhead' : ({ tree: sf.kind === 'subsea' ? 'Subsea tree' : 'Tree', flowhead: 'Flowhead', bop: 'Preventer stack' }[e.sym] || e.sym), nm = nm0;
                if (e.sym !== 'wellhead') nm += (sf.size ? ' ' + String(sf.size).slice(0, 24) : '') + (_fin(sf.rating_psi) ? ' ' + F.fmt(F.dv(sf.rating_psi, 'pressure'), 0, 0) + ' ' + F.lab('pressure', 'psi') : '');
                var xr = cx - e.reachL - 6, room = Math.floor((xr - leftX) / (fsr * 0.56)), mid = (e.y0 + e.y1) / 2 + fsr * 0.35, lo = e.y0 + fsr * 0.9, hi = e.y1 - 1, done = false;
                if (room < 4) return;
                var cands = [nm, nm0].filter(function (t, i, all) { return t.length <= room && all.indexOf(t) === i; });
                if (!cands.length && o.whole === true) { if (_pxW(nm0, 8) > xr - leftX) return; cands = [nm0]; fsr = 8; }
                (cands.length ? cands : [_fitText(nm0, room)]).some(function (t) {
                    for (var dy = 0; !done && dy <= Math.max(mid - lo, hi - mid, 0); dy += 2) {
                        [mid - dy, mid + dy].some(function (base) {
                            var b = box(xr, base, t, fsr);
                            if (base < lo - 0.01 || base > hi + 0.01 || hit(b)) return false;
                            taken.push(b); cap.push(_text(xr, base, t, T.dim, ' text-anchor="end" font-size="' + fsr + '"')); done = true; return true;
                        });
                    }
                    return done;
                });
            });
            out.push('<g data-part="surface">' + stk.join('') + cap.join('') + '</g>');
        }
        // break marks on the shortened plain intervals: two short strokes through the outermost wall at that depth, on each side
        var bm = [];
        mp.breaks.forEach(function (b) {
            if (!b.short || b.y1 - b.y0 < 14) return;
            var mid = (b.md0 + b.md1) / 2, ym = (b.y0 + b.y1) / 2, rl = 0, rx = cols.ruler.x1 - 6;
            bm.push('<path d="M' + n(rx - 5) + ' ' + n(ym + 2.5) + 'L' + n(rx + 5) + ' ' + n(ym - 3.5) + '" stroke="' + T.bg + '" stroke-width="4" fill="none"/><path d="M' + n(rx - 4) + ' ' + n(ym + 3) +
                    'L' + n(rx + 4) + ' ' + n(ym - 1) + 'M' + n(rx - 4) + ' ' + n(ym) + 'L' + n(rx + 4) + ' ' + n(ym - 4) + '" stroke="' + T.dim + '" stroke-width="0.9" fill="none"/>');
            I.strings.forEach(function (S) { if (S.rows.length && mid >= S.top && mid <= S.bot) { var r = rad.rOfS(S)(_segAt(S, mid).od) + Math.abs(S.dx); if (r > rl) rl = r; } });
            if (!(rl > 0) || I.perfs.some(function (p) { return p.top_ft < b.md1 - EPS && p.bot_ft > b.md0 + EPS; })) return;
            [-1, 1].forEach(function (sd) {
                var xe = cx + sd * rl, d = 'M' + n(xe - 5) + ' ' + n(ym + 4) + 'L' + n(xe + 5) + ' ' + n(ym - 2) + 'M' + n(xe - 5) + ' ' + n(ym + 1) + 'L' + n(xe + 5) + ' ' + n(ym - 5);
                bm.push('<path d="M' + n(xe - 6) + ' ' + n(ym + 2.5) + 'L' + n(xe + 6) + ' ' + n(ym - 3.5) + '" stroke="' + T.bg + '" stroke-width="4" fill="none"/><path d="' + d + '" stroke="' + T.dim + '" stroke-width="0.9" fill="none"/>');
            });
        });
        if (bm.length) out.push('<g data-break="1">' + bm.join('') + '</g>');
        // group brackets on the right edge of the well column, with the group tag
        if (Q.grpW && Q.groups.length) {
            var gb = [], lvl = {};
            Q.groups.forEach(function (gq) {
                var a = _snap(mp.yOf(gq.top)) + 1, b = _snap(mp.yOf(gq.bot)) - 1, xg = cols.well.x1 - Q.grpW + 4, key = gq.S.id;
                if (!(b > a + 2)) return;
                lvl[key] = (lvl[key] || 0);
                gb.push('<path d="M' + n(xg - 3) + ' ' + n(a) + 'H' + n(xg) + 'V' + n(b) + 'H' + n(xg - 3) + '" stroke="' + T.dim + '" stroke-width="1.2" fill="none"/>');
                var ym = (a + b) / 2, room = b - a - 4, txt = _fitText(gq.tag, Math.max(2, Math.floor(room / ((fs - 2) * 0.58))));
                if (room > 14) gb.push('<text x="' + n(xg + 4) + '" y="' + n(ym) + '" fill="' + T.dim + '" font-size="' + (fs - 2) + '" text-anchor="middle" transform="rotate(90 ' + n(xg + 4) + ' ' + n(ym) + ')">' + _esc(txt) + '</text>');
            });
            if (gb.length) out.push('<g data-part="groups">' + gb.join('') + '</g>');
        }
        // the row numbers of the active string, in a strip on the left of the well
        if (Q.showNums) {
            var NS = I.strings.filter(function (S) { return S.id === Q.numSid; })[0], nx = cols.well.x0 + Q.numW - 3, pn = -Infinity, nb = [];
            if (NS) NS.rows.forEach(function (r) {
                var y0 = mp.yOf(r.top), y1 = mp.yOf(r.bot), ym = (y0 + y1) / 2;
                if (y1 - y0 < fs - 3 || ym - pn < fs || hit(box(nx, ym + (fs - 2) * 0.35, F.fmt(r.n, 0, 0), fs - 2))) return;
                pn = ym; nb.push(_text(nx, ym + (fs - 2) * 0.35, F.fmt(r.n, 0, 0), sel[r.id] ? T.sel : T.dim, ' text-anchor="end" font-size="' + (fs - 2) + '"'));
            });
            if (nb.length && numHead) nb.push(_text(cols.well.x0, PAD_T - 10, numHead, T.dim, ' font-size="' + (fs - 1) + '" data-numhead="1"'));
            if (nb.length) out.push('<g data-part="numbers">' + nb.join('') + '</g>');
        }
        // reference labels in place, left of the well: datum, ground level, sea level, seabed (placed above)
        refTxt.forEach(function (q) {
            var x = q.x, y = q.y, lc = q.lc, p = q.pick;
            var lineD = x.kind === 'datum' || x.kind === 'msl' ? _line(wellL, y + 0.5, wellR, y + 0.5, lc, 1, x.kind === 'datum' ? ' stroke-dasharray="6 3"' : ' stroke-dasharray="8 2 2 2"') : '';
            refOut.push('<g data-part="ref-' + x.kind + '">' + lineD + (p ? '<title>' + _esc(q.full) + '</title>' + _text(p.xr, p.base, p.t, lc, ' text-anchor="end" font-size="' + fsr + '"') : '') + '</g>');
        });
        out.push(refOut.join(''));
        // shoe labels (left of the well)
        if (L.showShoes) {
            var sl = [], prevY = -Infinity, sx = cols.shoes.x1 - 8;
            I.casing.forEach(function (S) { if (S.rows.length) sl.push({ y: mp.yOf(S.bot), S: S }); });
            sl.sort(function (a, b) { return a.y - b.y; });
            out.push('<g data-part="shoes">');
            sl.forEach(function (s) {
                var y = Math.max(s.y, prevY + 2 * fs + 4), g = _segAt(s.S, s.S.bot), sz = s.S.rows[s.S.rows.length - 1].sized || s.S.sized, nm = (sz ? F.sizeName(g.od) + ' ' : '') + 'shoe';
                // the box keeps a word space clear of a text to its right (the seabed or ground label beside the column)
                var dt = _dTxt(F, Q.tv, L.line2, s.S.bot), sb = function (yy) { return { x0: sx - Math.max(tw(nm, fs), tw(dt, fsr)), x1: sx + 6, y0: yy - 2 - fs * 0.95, y1: yy + fs + 2 }; };
                for (var k2 = 0; k2 < 30 && hit(sb(y)); k2++) y += 2;
                y = Math.min(y, L.height - (Q.padB - PAD_B) - fs - 3);          // the second line ends inside the picture (above the legend strip)
                prevY = y;
                out.push(_line(sx + 2, y, cx - rad.rOf(g.od) - 7, s.y, T.faint, 0.7, ' stroke-dasharray="1.5 2"') + _text(sx, y - 2, nm, T.ink, ' text-anchor="end"') + _text(sx, y + fs - 1, dt, T.dim, ' text-anchor="end" font-size="' + (fs - 1) + '"'));
            });
            out.push('</g>');
        }
        // labels and leaders
        if (L.labels.length) {
            out.push('<g data-part="labels">');
            L.labels.forEach(function (l) {
                if (l.type === 'more') { out.push('<g data-label-more="1">' + (l.full && l.full !== l.text ? '<title>' + _esc(l.full) + '</title>' : '') + _text(l.lx, l.ly, l.text, T.dim, ' font-style="italic"') + '</g>'); return; }
                var col = l.removed ? T.removed : (sel[l.id] ? T.sel : (l.dim ? T.dim : T.ink));
                var lead = (l.anchors || [{ x: l.x, y: l.y }]).map(function (a) {
                    return '<path d="M' + n(a.x + 2) + ' ' + n(a.y) + 'H' + n(cols.labels.x0 + 2) + 'L' + n(l.lx - 3 - (l.tri || 0) - (l.mk || 0)) + ' ' + n(l.ly - fs * 0.3) + '" stroke="' + (l.removed ? T.removed : T.faint) + '" stroke-width="0.7" fill="none"' + (l.removed ? ' stroke-dasharray="2 2"' : '') + '/>';
                }).join('');
                var tri = '';
                if (l.tri) {
                    var tx0 = l.lx - l.tri - (l.mk || 0) + 1, ty = l.ly - fs * 0.32, tcol = l.removed ? T.removed : (added[l.id] ? T.added : T.changed), ts = fs * 0.5;
                    tri = _poly([[tx0 + ts, ty - ts], [tx0 + 2 * ts, ty + ts * 0.8], [tx0, ty + ts * 0.8]], T.bg, ' stroke="' + tcol + '" stroke-width="1.1" data-rev="1"') +
                          (rev ? _text(tx0 + ts, ty + ts * 0.62, rev, tcol, ' text-anchor="middle" font-size="' + Math.max(6, Math.round(fs * 0.62)) + '"') : '');
                }
                if (l.mk) tri += _rect(l.lx - MARK_W, l.ly - fs * 0.8, 3, fs + ((l.wrap ? 1 : 0) + (l.text2 ? 1 : 0)) * (fs + 1), l.inj ? T.line.chem : IC.innerEdge, ' data-inner="1"');
                var code = l.code ? '<tspan font-weight="700" fill="' + (l.dim ? T.dim : T.dim) + '">' + _esc(l.code) + '</tspan>' + (l.text ? '<tspan dx="5">' + _esc(l.text) + '</tspan>' : '') : _esc(l.text);
                var main = '<text x="' + n(l.lx) + '" y="' + n(l.ly) + '" fill="' + col + '">' + code + '</text>';
                var strike = l.removed ? _line(l.lx, l.ly - fs * 0.3, l.lx + Math.min(l.text.length * fs * 0.5, Q.labelsW - 14), l.ly - fs * 0.3, T.removed, 1) : '';
                out.push('<g' + (l.removed ? ' data-label-removed="' + _esc(l.id) + '"' : ' data-label-for="' + _esc(l.id) + '"') + '>' + (l.full && l.full !== l.text + (l.wrap ? ' ' + l.wrap : '') ? '<title>' + _esc(l.full) + '</title>' : '') + lead + tri + main + strike +
                         (l.wrap ? _text(l.lx, l.ly + fs + 1, l.wrap, col) : '') + (l.text2 ? _text(l.lx, l.ly + (l.wrap ? 2 : 1) * (fs + 1), l.text2, l.removed ? T.removed : T.dim, ' font-size="' + (l.fs2 || fs - 1) + '"') : '') + '</g>');
            });
            out.push('</g>');
        }
        // the barrier legend at the bottom
        if (Q.barLegend) {
            var by = H - 10, bxx = cols.ruler.x0 + 6;
            out.push('<g data-part="barriers">' + _rect(bxx, by - 8, 12, 8, 'none', ' stroke="' + T.barP + '" stroke-width="2.2"') + _text(bxx + 18, by, 'Primary barrier', T.dim, ' font-size="' + (fs - 1) + '"') +
                     _rect(bxx + 118, by - 8, 12, 8, 'none', ' stroke="' + T.barS + '" stroke-width="2.2"') + _text(bxx + 136, by, 'Secondary barrier', T.dim, ' font-size="' + (fs - 1) + '"') + '</g>');
        }
        if (!I.any) out.push(_text(W / 2, PAD_T + 30, 'No strings yet', T.dim, ' text-anchor="middle"'));
        var head0 = '<svg xmlns="' + SVG_NS + '" width="' + n(W) + '" height="' + n(H) + '" viewBox="0 0 ' + n(W) + ' ' + n(H) + '" role="img" aria-label="' + _esc(aria) + '" font-family="' + FONT + '" font-size="' + fs + '">' +
                   '<rect x="0" y="0" width="' + n(W) + '" height="' + n(H) + '" fill="' + T.bg + '"/>';
        return { svg: head0 + out.join('') + '</svg>', width: W, height: H, map: mp };
    }

    // ── legend: the rock types and line kinds in use, as swatches for the drawing sheet ──────────────────────
    function legend(M, o) {
        o = o || {};
        var T = _pal(o.theme), uid = _uid(o.uid), fs = 11, rocks = [], lines = [], perfs = [], seen = {}, used = {};
        _arr(_isObj(M) ? M.forms : null).forEach(function (f) {
            if (!_isObj(f) || typeof f.rock !== 'string' || !f.rock || _own(seen, 'r:' + f.rock)) return;
            seen['r:' + f.rock] = 1; var p = _patKey(f.rock); used[p] = 1;
            rocks.push({ key: f.rock, name: _rockName(f.rock), pat: p });
        });
        _arr(_isObj(M) ? M.lines : null).forEach(function (l) {
            if (!_isObj(l) || typeof l.kind !== 'string' || !_own(T.line, l.kind)) return;
            if (_own(seen, 'l:' + l.kind)) { lines.forEach(function (x) { if (x.kind === l.kind) x.n++; }); return; }
            seen['l:' + l.kind] = 1;
            lines.push({ kind: l.kind, name: LINE_NAMES[l.kind], colour: T.line[l.kind], dash: l.kind === 'elec' ? '5 2' : (l.kind === 'fibre' ? '1 2' : ''), n: 1 });
        });
        _arr(_isObj(M) ? M.perfs : null).forEach(function (p) { if (_isObj(p) && ['open', 'squeezed', 'planned'].indexOf(p.status) !== -1 && perfs.indexOf(p.status) === -1) perfs.push(p.status); });
        perfs.sort(function (a, b) { return ['open', 'squeezed', 'planned'].indexOf(a) - ['open', 'squeezed', 'planned'].indexOf(b); });
        var barriers = _view(M, o, 'barriers', false) === true && _arr(_isObj(M) ? M.strings : null).some(function (s) { return _isObj(s) && _arr(s.rows).some(function (r) { return _isObj(r) && (r.barrier === 'P' || r.barrier === 'S'); }); });
        // an injection string inside the tubing (6.1) has its own swatch, the others the one of a string inside the tubing
        var inj = {}; _arr(_isObj(M) ? M.strings : null).forEach(function (s) { if (_isObj(s) && s.in && s.inject && _arr(s.rows).length) inj[s.id] = 1; });
        var inside = Object.keys(_nest(_isObj(M) ? M : null)).length > 0, other = Object.keys(_nest(_isObj(M) ? M : null)).some(function (k) { return !_own(inj, k); }), nInj = Object.keys(inj).length, IC = _ipal(T);
        var W = (_fin(o.width) && o.width >= 120) ? o.width : 260, rowH = 20, items = [];
        // each item: a swatch drawn at (x, y) and its name
        rocks.forEach(function (r) { items.push({ sw: function (x, y) { return _rect(x, y + 3, 26, 14, 'url(#' + uid + 'p-' + r.pat + ')', ' stroke="' + T.faint + '" stroke-width="0.8"'); }, t: r.name }); });
        lines.forEach(function (l) { items.push({ sw: function (x, y) { return _line(x, y + 10, x + 26, y + 10, l.colour, 1.6, l.dash ? ' stroke-dasharray="' + l.dash + '"' : ''); }, t: l.name + (l.n > 1 ? ' \u00d7' + l.n : '') }); });
        perfs.forEach(function (st) {
            var col = st === 'squeezed' ? T.perfSq : T.perf;
            items.push({ sw: function (x, y) { var pts = [[x + 2, y + 10], [x + 24, y + 7], [x + 24, y + 13]]; return st === 'planned' ? _poly(pts, 'none', ' stroke="' + col + '" stroke-width="0.8" stroke-dasharray="1.5 1"') : _poly(pts, col); },
                         t: { open: 'Perforations, open', squeezed: 'Perforations, squeezed', planned: 'Perforations, planned' }[st] });
        });
        if (barriers) [['barP', 'Primary barrier'], ['barS', 'Secondary barrier']].forEach(function (b) { items.push({ sw: function (x, y) { return _rect(x + 1, y + 4, 24, 12, 'none', ' stroke="' + T[b[0]] + '" stroke-width="2.2"'); }, t: b[1] }); });
        if (other) items.push({ sw: function (x, y) { return _rect(x, y + 3, 26, 14, IC.innerBore) + _rect(x, y + 3, 26, 3.5, IC.inner) + _rect(x, y + 13.5, 26, 3.5, IC.inner) + _line(x, y + 3, x + 26, y + 3, IC.innerEdge, 1.2) + _line(x, y + 17, x + 26, y + 17, IC.innerEdge, 1.2); }, t: 'String inside the tubing' });
        if (nInj) items.push({ sw: function (x, y) { return _line(x, y + 10, x + 26, y + 10, T.line.chem, 2.4) + _line(x + 26, y + 5, x + 26, y + 15, T.line.chem, 2); }, t: 'Injection string inside the tubing' + (nInj > 1 ? ' \u00d7' + nInj : '') });
        var cols2 = W >= 420 ? 2 : 1, cw = W / cols2, H = Math.max(rowH, Math.ceil(items.length / cols2) * rowH) + 8, body = [];
        items.forEach(function (it, i) {
            var x = 6 + (i % cols2) * cw, y = 4 + Math.floor(i / cols2) * rowH;
            body.push('<g data-part="legend-item">' + it.sw(x, y) + _text(x + 34, y + 14, _fitText(it.t, Math.max(6, Math.floor((cw - 44) / (fs * 0.56)))), T.ink) + '</g>');
        });
        if (!items.length) body.push(_text(6, 18, 'Nothing to explain', T.dim));
        var head = '<svg xmlns="' + SVG_NS + '" width="' + n(W) + '" height="' + n(H) + '" viewBox="0 0 ' + n(W) + ' ' + n(H) + '" role="img" aria-label="Legend" font-family="' + FONT + '" font-size="' + fs + '">' +
                   '<rect x="0" y="0" width="' + n(W) + '" height="' + n(H) + '" fill="' + T.bg + '"/>';
        var res = { rocks: rocks, lines: lines, perfs: perfs, barriers: barriers, svg: head + _patterns(uid, T, used) + body.join('') + '</svg>', width: W, height: H };
        if (inside) res.inside = true;                                        // key present only with a string inside another one
        if (nInj) res.inject = nInj;                                           // key present only with an injection string
        return res;
    }

    // ── probe: what is at a measured depth ──────────────────────────────────────────────────────────────────
    function probe(M, ctx, md) {
        var I = _info(M), out = { md: _fin(md) ? md : null, tvd: null, inc: null, survey: false, strings: [], casing: [], open: null, form: null, perf: null, plug: null, below: false };
        if (!_fin(md) || md < 0) return out;
        var tv = (ctx && typeof ctx.tvdAt === 'function') ? ctx.tvdAt : null, ic = (ctx && typeof ctx.incAt === 'function') ? ctx.incAt : null, v;
        if (tv) { try { v = tv(md); } catch (e) { v = NaN; } if (_fin(v)) { out.tvd = v; out.survey = true; } }
        if (ic) { try { v = ic(md); } catch (e2) { v = NaN; } if (_fin(v)) out.inc = v; }
        if (!out.survey) { out.tvd = md; out.inc = 0; }
        var codes = _codes(M);
        I.strings.forEach(function (S) {
            if (!S.rows.length || md < S.top - EPS || md > S.bot + EPS) return;
            var r = null; S.rows.forEach(function (x) { if (md >= x.top - EPS && md < x.bot - EPS) r = r || x; });
            if (!r && Math.abs(md - S.bot) <= EPS) r = S.rows[S.rows.length - 1];
            var e = { sid: S.id, name: S.name, role: S.role, kind: S.kind,
                               row: r ? { id: r.id, n: r.n, kind: r.kind, name: r.name, code: _own(codes, r.id) ? codes[r.id] : '', top: r.top, bot: r.bot, pipe: r.pipe } : null };
            if (S.host && md >= S.host.top - EPS && md <= S.host.bot + EPS) e.inside = S.host.id;      // key present only where it stands in its host
            out.strings.push(e);
        });
        I.casing.filter(function (S) { return S.rows.length && md >= S.top - EPS && md <= S.bot + EPS; }).sort(function (a, b) { return _segAt(b, md).od - _segAt(a, md).od; }).forEach(function (S) {
            var g = _segAt(S, md);
            out.casing.push({ sid: S.id, name: S.name, od_in: g.sized ? g.od : null, id_in: (g.sized && g.idKnown) ? g.id : null, cement: S.toc !== null && md >= S.toc - EPS && md <= S.bot + EPS && md >= _cemFrom(I, S, md) - EPS });
        });
        var dp = _deepest(I);
        if (I.openHole && md <= I.openHole.td + EPS && (!dp || md > dp.bot + EPS)) out.open = { dia_in: I.openHole.dia };
        I.forms.forEach(function (f, i) { var b = (_fin(f.bot_ft) && f.bot_ft > f.top_ft) ? f.bot_ft : (i + 1 < I.forms.length ? I.forms[i + 1].top_ft : Infinity); if (md >= f.top_ft - EPS && md < b - EPS) out.form = { id: String(f.id), name: String(f.name || ''), rock: String(f.rock || '') }; });
        I.perfs.forEach(function (p) { if (!out.perf && md >= p.top_ft - EPS && md <= p.bot_ft + EPS) out.perf = { id: String(p.id), name: String(p.name || ''), status: p.status }; });
        I.plugs.forEach(function (p) { var b = (_fin(p.bot_ft) && p.bot_ft > p.top_ft) ? p.bot_ft : p.top_ft; if (!out.plug && md >= p.top_ft - EPS && md <= b + EPS) out.plug = { id: String(p.id), kind: p.kind, name: String(p.name || '') }; });
        out.below = md > I.bot + EPS;
        return out;
    }

    var NS = G.WTS_schem_draw = G.WTS_schem_draw || {};
    NS.SYMBOL_KEYS = SYMBOL_KEYS.slice();
    NS.PATTERNS = PATTERNS.map(function (p) { return { key: p[0], text: p[1] }; });
    NS.symbols = _isObj(NS.symbols) ? NS.symbols : {};
    Object.keys(SYM).forEach(function (k) { if (typeof NS.symbols[k] !== 'function') NS.symbols[k] = SYM[k]; });
    NS.map = map; NS.radial = radial; NS.layout = layout; NS.svg = svg; NS.symbol = symbol; NS.legend = legend; NS.probe = probe;
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var D = G.WTS_schem_draw, fails = [];
    function ok(c, what) { if (!c) fails.push(what); }
    var M = { strings: [{ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992 },
                          rows: [{ id: 'r2', kind: 'tubing', name: 'Tubing', len_ft: 1000 }, { id: 'r3', kind: 'packer', name: 'Packer', len_ft: 6 }, { id: 'r4', kind: 'tubing', name: 'Tubing', len_ft: 200 }] }] };
    var a = D.svg(M, null, { theme: 'paper' }), b = D.svg(M, null, { theme: 'paper' });
    ok(a.svg === b.svg, 'deterministic');
    ok(a.svg.indexOf('NaN') === -1 && a.svg.indexOf('undefined') === -1, 'no NaN in the SVG');
    ok(a.svg.indexOf('data-id="r3"') !== -1, 'rows carry their id');
    ok(D.SYMBOL_KEYS.length === 102 && D.SYMBOL_KEYS[0] === 'pipe' && D.SYMBOL_KEYS[101] === 'washpipe', 'the frozen symbol list');
    var m = D.map(M, null, {});
    ok(m.yOf(500) < m.yOf(1003) && m.yOf(1003) < m.yOf(1100), 'the depth map is monotone');
    ok(Math.abs(m.mdOf(m.yOf(1003)) - 1003) < 1e-6, 'mdOf inverts yOf');
    var p = D.probe(M, null, 1003);
    ok(p.strings.length === 1 && p.strings[0].row && p.strings[0].row.id === 'r3' && p.tvd === 1003 && p.survey === false, 'probe finds the packer');
    ok(typeof D.legend(M, {}).svg === 'string', 'legend');
    if (fails.length && typeof console !== 'undefined') console.error('[schem-draw self-test] FAILED:\n  ' + fails.join('\n  '));
})();
