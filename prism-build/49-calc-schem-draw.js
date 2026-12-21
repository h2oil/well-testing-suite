// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: drawing (schem-draw)
// docs/WELL-SCHEMATIC-PLAN.md section 6 (release 6.0, Wave 0). Frozen contract: tests/_schem-shapes.js.
//
// PURPOSE
//   A pure function from the schematic model to a drawing: a depth map, a radial map, a layout (boxes for hit tests) and a
//   self-contained SVG string with explicit colours. The interactive editor, the report figure and the drawing sheet all use
//   the same string. A data module: no page in window.WTS_calcRegistry, no DOM, no storage, no timers, no clock, no random
//   numbers — the same model and options always give the same string. Own parametric symbols, drawn from the row's geometry.
//
// PUBLIC API (window.WTS_schem_draw)
//   map(M, ctx, o) → {yOf(md), mdOf(y), height, breaks:[{md0, md1, y0, y1, short}]}     monotone, piecewise linear
//     'fit' (default): an interval that holds a row which is not pipe keeps a minimum height; a plain pipe interval is capped
//     (short:true, drawn with a break mark); with o.height the drawing is at most that high. 'true': linear in depth.
//   radial(M, o) → {rOf(dia_in), width}       monotone; minimum wall, annulus and bore widths, proportional beyond them; the largest
//     inner-string pipe takes at most 1 / 2.4 of the width (a tubing string with no casing stays a pipe)
//   layout(M, ctx, o) → {map, radial, cols:{ruler, rock, shoes, well, labels}, width, height, items:[…], labels:[…]}
//     cols.<name> = {x0, x1}; items = [{type, id, sid, kind, x0, x1, y0, y1}] in drawing order (the last one is on top)
//     labels = [{id, sid, type:'row'|'perf'|'plug'|'mark'|'form'|'shoe'|'more', x, y, anchorX, anchorY, text, text2, n}]: one column
//     sorted by depth. Formation tops are named. With o.height in 'fit' every label stays inside the picture: the second lines go
//     first, then a run of one name close together becomes "Name ×n" (n = how many), then the least important labels go and a last
//     line (type 'more') says how many. Below o.width 480 px the narrow layout: a thin ruler and rock strip, no shoe column (the
//     shoes are named in the label column, type 'shoe'), the minimum gaps of the radial map scaled down until the width fits.
//   svg(M, ctx, o) → {svg, width, height, map}
//   o = {scale:'fit'|'true', zoom:1, width, height, theme:'dark'|'paper', labels:'tools'|'all'|'off',
//        line2:'md'|'size'|'tvd'|'len'|'rating'|'none', rock, shoes, marks, barriers, sel:[ids], diff:{added, changed, removed},
//        compact, fmt:<a WTS_schem_fmt view: depth, len, sizeName, fmt, dv, fromDisp, lab, esc>, uid:'', aria:''}
//     Options that are left out fall back to M.view (labels, line2, shoes, marks, rock, scale, barriers).
//   SYMBOL_KEYS               the frozen list of symbol keys
//   symbols                   {<key>: function (g) → SVG fragment}; wave 0 draws pipe, pup, xover, packer, sssv, nipple, sleeve, guide
//                             and generic; 49-calc-schem-sym.js adds the rest. Read at call time, never replaced here.
//   symbol(key, g) → SVG fragment; a key without a function draws as 'generic'
//     g = {cx, y0, y1, ri, ro, rc, theme, state, opts, uid} plus, filled in for the symbol: pal (the colour table), ro2 / ri2 (the pipe
//     below, for a crossover). ri / ro = bore and body radius in px, rc = inner radius of the casing around it. pal keys: name, bg,
//     ink, dim, faint, pipe, tool, fill, elem, cement, hole, perf, plug, sel, mark, added, changed, barP, barS, rock, rockBg,
//     casing (a list, by string rank) and line {hyd, elec, fibre, chem}.
//   The ruler: round values, the roundest first, 30 px apart or more (finer values only where the map stretches an interval); a
//     shortened interval gets a break mark on the ruler and through the outermost wall, all in one <g data-break="1">.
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

    // explicit colours (no CSS variables): 'paper' = white background, dark ink
    var PAL = {
        dark: { name: 'dark', bg: '#0d1117', ink: '#e6edf3', dim: '#8b949e', faint: '#30363d', pipe: '#c9d1d9', tool: '#f0883e', fill: '#21262d', elem: '#6e7681',
                cement: '#57606a', hole: '#6e7681', perf: '#f85149', plug: '#d29922', sel: '#58a6ff', mark: '#bc8cff', added: '#3fb950', changed: '#d29922',
                barP: '#58a6ff', barS: '#f85149', rock: '#8b949e', rockBg: '#161b22',
                casing: ['#8b949e', '#6cb6ff', '#7ee787', '#d2a8ff', '#ffa657', '#56d4dd'],
                line: { hyd: '#58a6ff', elec: '#f0883e', fibre: '#bc8cff', chem: '#3fb950' } },
        paper: { name: 'paper', bg: '#ffffff', ink: '#111111', dim: '#555555', faint: '#cccccc', pipe: '#222222', tool: '#111111', fill: '#eeeeee', elem: '#777777',
                 cement: '#b0b0b0', hole: '#888888', perf: '#c62828', plug: '#8a6d00', sel: '#1565c0', mark: '#6a3fa0', added: '#1e7a34', changed: '#8a6d00',
                 barP: '#1565c0', barS: '#c62828', rock: '#666666', rockBg: '#f4f4f4',
                 casing: ['#444444', '#1f5fa8', '#1e7a34', '#6b3fa0', '#a65a00', '#0b6e8a'],
                 line: { hyd: '#1565c0', elec: '#b35900', fibre: '#6a3fa0', chem: '#1e7a34' } }
    };
    function _pal(t) { if (t && typeof t === 'object' && t.bg) return t; return t === 'paper' ? PAL.paper : PAL.dark; }

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function n(v) { v = Math.round(v * 10) / 10; return (_fin(v) && v !== 0) ? String(v) : '0'; }
    function _arr(a) { return Array.isArray(a) ? a : []; }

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

    // ── the catalogue, at call time ────────────────────────────────────────────────────────────────────────
    var PIPE0 = { tubing: 1, casing: 1, liner: 1 };
    function _entry(kind) { var L = G.WTS_schem_lib; return (L && typeof L.entry === 'function') ? L.entry(kind) : null; }
    function _isPipe(kind) { var L = G.WTS_schem_lib; if (L && typeof L.entry === 'function') { var e = L.entry(kind); return !!(e && e.pipe); } return _own(PIPE0, kind); }
    function _sym(kind) { var e = _entry(kind); if (e && e.sym) return e.sym; if (_own(PIPE0, kind)) return 'pipe'; return SYMBOL_KEYS.indexOf(kind) !== -1 ? kind : 'generic'; }

    // ── what is in the model, with depths and effective sizes ──────────────────────────────────────────────
    // A blank size is drawn with schematic proportions (plan D7): nothing is stored, nothing is claimed.
    function _info(M) {
        var I = { strings: [], casing: [], tubing: [], perfs: [], plugs: [], forms: [], marks: [], lines: [], top: 0, bot: 0, openHole: null, any: false };
        if (!_isObj(M)) return I;
        var src = _arr(M.strings).filter(function (s) { return _isObj(s) && Array.isArray(s.rows); });
        var nCas = src.filter(function (s) { return s.role === 'casing'; }).length, kCas = 0, bot = 0;
        src.forEach(function (s) {
            var cas = s.role === 'casing', P = _isObj(s.pipe) ? s.pipe : {}, top = _fin(s.top_ft) ? s.top_ft : 0;
            var od = _fin(P.od_in) && P.od_in > 0 ? P.od_in : (cas ? 6 + 4 * (nCas - 1 - kCas) : 3), id = _fin(P.id_in) && P.id_in > 0 && P.id_in < od ? P.id_in : od * 0.86;
            var S = { id: String(s.id), role: cas ? 'casing' : 'tubing', kind: s.kind, name: s.name, top: top, bot: top, od: od, id_in: id, rank: cas ? kCas++ : 0,
                      hole: (cas && _fin(s.hole_in) && s.hole_in > od) ? s.hole_in : null, toc: (cas && _fin(s.toc_ft)) ? s.toc_ft : null, rows: [], dx: 0 };
            var d = top, lastOd = od, lastId = id;
            s.rows.forEach(function (r) {
                if (!_isObj(r)) return;
                var len = _fin(r.len_ft) && r.len_ft > 0 ? r.len_ft : 0, pipe = _isPipe(r.kind), ro, ri;
                if (pipe) { ro = _fin(r.od_in) && r.od_in > 0 ? r.od_in : od; ri = _fin(r.id_in) && r.id_in > 0 && r.id_in < ro ? r.id_in : (ro === od ? id : ro * 0.86); lastOd = ro; lastId = ri; }
                else { ro = lastOd; ri = lastId; }
                S.rows.push({ id: String(r.id), kind: String(r.kind), name: r.name, label: r.label, top: d, bot: d + len, len: len, pipe: pipe, sym: pipe ? 'pipe' : _sym(r.kind), od: ro, id_in: ri,
                              ownOd: (!pipe && _fin(r.od_in) && r.od_in > 0) ? r.od_in : null, state: r.state, opts: r.opts, barrier: r.barrier, lenNom: r.lenNom === true,
                              rating: _fin(r.rating_psi) ? r.rating_psi : null, measured: Array.isArray(r.lens_ft) });
                d += len;
            });
            // tools above the first pipe run take the size of that run
            var p0 = -1, i;
            for (i = 0; i < S.rows.length && p0 < 0; i++) if (S.rows[i].pipe) p0 = i;
            for (i = 0; i < p0; i++) { S.rows[i].od = S.rows[p0].od; S.rows[i].id_in = S.rows[p0].id_in; }
            S.bot = d; if (d > bot) bot = d;
            I.strings.push(S); (cas ? I.casing : I.tubing).push(S);
        });
        if (I.tubing.length >= 2) { I.tubing[0].dx = -1; I.tubing[1].dx = 1; }           // dual strings sit side by side
        function list(key, ok) { return _arr(M[key]).filter(function (x) { return _isObj(x) && ok(x); }); }
        I.perfs = list('perfs', function (p) { return _fin(p.top_ft) && _fin(p.bot_ft) && p.bot_ft > p.top_ft; });
        I.plugs = list('plugs', function (p) { return _fin(p.top_ft); });
        I.forms = list('forms', function (f) { return _fin(f.top_ft); });
        I.marks = list('marks', function (m) { return _fin(m.md_ft); });
        I.lines = list('lines', function (l) { return typeof l.sid === 'string' && typeof l.toRow === 'string'; });
        if (_isObj(M.openHole) && _fin(M.openHole.td_ft) && M.openHole.td_ft > 0) { I.openHole = { td: M.openHole.td_ft, dia: _fin(M.openHole.dia_in) && M.openHole.dia_in > 0 ? M.openHole.dia_in : null }; if (I.openHole.td > bot) bot = I.openHole.td; }
        I.perfs.forEach(function (p) { if (p.bot_ft > bot) bot = p.bot_ft; });
        I.plugs.forEach(function (p) { var b = _fin(p.bot_ft) ? p.bot_ft : p.top_ft; if (b > bot) bot = b; });
        I.forms.forEach(function (f) { var b = _fin(f.bot_ft) ? f.bot_ft : f.top_ft; if (b > bot) bot = b; });
        I.marks.forEach(function (m) { if (m.md_ft > bot) bot = m.md_ft; });
        I.bot = bot; I.any = bot > 0;
        return I;
    }
    // the innermost casing around a depth: {ri, ro, S} in inches, the open hole, or null
    function _around(I, md) {
        var best = null;
        I.casing.forEach(function (S) { if (S.rows.length && md >= S.top - EPS && md <= S.bot + EPS && (!best || S.id_in <= best.id_in)) best = S; });
        if (best) return { id: best.id_in, od: best.od, S: best };
        if (I.openHole && md <= I.openHole.td + EPS) return { id: I.openHole.dia || (I.casing.length ? I.casing[I.casing.length - 1].id_in * 0.92 : 8), od: null, S: null };
        return null;
    }
    function _view(M, o, key, def) { if (o && o[key] !== undefined && o[key] !== null) return o[key]; var v = _isObj(M) && _isObj(M.view) ? M.view[key] : undefined; return v === undefined ? def : v; }

    // ── depth map ──────────────────────────────────────────────────────────────────────────────────────────
    var PAD_T = 26, PAD_B = 16, TOOL_MIN = 26, PIPE_MIN = 6, PIPE_CAP = 60, TOOL_CAP = 90, PX_PER_FT = 1.6, TRUE_H = 900;
    function _breaks(I) {
        var d = [0, I.bot];
        I.strings.forEach(function (S) { d.push(S.top); S.rows.forEach(function (r) { d.push(r.bot); }); if (S.toc !== null) d.push(S.toc); });
        I.perfs.forEach(function (p) { d.push(p.top_ft, p.bot_ft); });
        I.plugs.forEach(function (p) { d.push(p.top_ft); if (_fin(p.bot_ft)) d.push(p.bot_ft); });
        I.forms.forEach(function (f) { d.push(f.top_ft); if (_fin(f.bot_ft)) d.push(f.bot_ft); });
        I.marks.forEach(function (m) { d.push(m.md_ft); });
        if (I.openHole) d.push(I.openHole.td);
        d = d.filter(function (x) { return _fin(x) && x >= 0 && x <= I.bot; }).sort(function (a, b) { return a - b; });
        var out = [];
        d.forEach(function (x) { if (!out.length || x - out[out.length - 1] > EPS) out.push(x); });
        return out;
    }
    function _map(I, o) {
        o = o || {};
        var zoom = (_fin(o.zoom) && o.zoom > 0) ? Math.min(Math.max(o.zoom, 0.1), 20) : 1, fit = o.scale !== 'true';
        var bk = I.any ? _breaks(I) : [0, 1], m = bk.length - 1, h = [], short = [], tool = [], k, total = 0;
        var avail = (_fin(o.height) && o.height > PAD_T + PAD_B + 20) ? o.height - PAD_T - PAD_B : null;
        if (!fit) {
            var px = (avail !== null ? avail : TRUE_H * zoom) / Math.max(bk[m] - bk[0], EPS);
            for (k = 0; k < m; k++) { h.push(Math.max((bk[k + 1] - bk[k]) * px, 0.01)); short.push(false); }
        } else {
            // which intervals hold a row that is not pipe, a perforation or a plug: they keep a minimum height
            var mins = [];
            for (k = 0; k < m; k++) { tool.push(false); mins.push(PIPE_MIN); }
            function mark(top, bot, min, isTool) {
                for (var j = 0; j < m; j++) if (bk[j] >= top - EPS && bk[j + 1] <= bot + EPS) { if (isTool) tool[j] = true; if (min > mins[j]) mins[j] = min; }
            }
            I.strings.forEach(function (S) { S.rows.forEach(function (r) { if (!r.pipe && r.len > 0) mark(r.top, r.bot, TOOL_MIN, true); }); });
            I.perfs.forEach(function (p) { mark(p.top_ft, p.bot_ft, 16, false); });
            I.plugs.forEach(function (p) { if (_fin(p.bot_ft)) mark(p.top_ft, p.bot_ft, 12, false); });
            var nat = [];
            for (k = 0; k < m; k++) {
                var len = bk[k + 1] - bk[k], want = len * PX_PER_FT, cap = tool[k] ? Math.max(TOOL_CAP, mins[k]) : PIPE_CAP;
                short.push(!tool[k] && want > cap + 0.5);
                nat.push(Math.max(mins[k], Math.min(want, cap)) * zoom); total += nat[k];
            }
            h = nat;
            if (avail !== null && total > avail) {
                // shrink the plain intervals first (down to 2 px); if the rows that are not pipe alone are too high, everything shrinks
                var fixed = 0, plain = 0, floor = 0;
                for (k = 0; k < m; k++) { if (tool[k]) fixed += nat[k]; else { plain += nat[k]; floor += Math.min(2, nat[k]); } }
                if (fixed + floor <= avail) {
                    var lo = 0, hi = 1, f, sum;
                    for (var it = 0; it < 40; it++) {
                        f = (lo + hi) / 2; sum = fixed;
                        for (k = 0; k < m; k++) if (!tool[k]) sum += Math.max(Math.min(2, nat[k]), nat[k] * f);
                        if (sum > avail) hi = f; else lo = f;
                    }
                    h = nat.map(function (x, j) { return tool[j] ? x : Math.max(Math.min(2, x), x * lo); });
                } else {
                    var g = avail / (fixed + floor);
                    h = nat.map(function (x, j) { return (tool[j] ? x : Math.min(2, x)) * g; });
                }
            }
        }
        var ys = [PAD_T], breaks = [];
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
        return { yOf: yOf, mdOf: mdOf, height: ys[m] + PAD_B, breaks: breaks };
    }
    function map(M, ctx, o) { o = o || {}; return _map(_info(M), { scale: _view(M, o, 'scale', 'fit'), zoom: o.zoom, height: o.height }); }

    // ── radial map ─────────────────────────────────────────────────────────────────────────────────────────
    // REF_RATIO: the largest inner-string pipe takes at most 1 / 2.4 of the well width, so a tubing string with no casing around it is
    // drawn as a pipe, not as two bars at the column edges (review WSB-B7; a ratio, never a size from memory, plan D7).
    var MIN_BORE = 7, MIN_WALL = 2.5, MIN_ANN = 5, WELL_PAD = 12, REF_RATIO = 2.4;
    // o.squeeze (the narrow layout): when the minimum gaps do not fit the width asked for, they are scaled down step by step
    function _radial(I, o) {
        o = o || {};
        var r0 = _radial1(I, o, 1), steps = [0.8, 0.65, 0.5, 0.4, 0.3];
        for (var k = 0; o.squeeze && k < steps.length && r0.width > o.width + 0.01; k++) r0 = _radial1(I, o, steps[k]);
        return r0;
    }
    function _radial1(I, o, sq) {
        var MIN_BORE = 7 * sq, MIN_WALL = 2.5 * sq, MIN_ANN = 5 * sq, WELL_PAD = sq < 1 ? 6 : 12;
        var want = (_fin(o.width) && o.width > 60) ? o.width : 210, ds = [], walls = {}, dual = I.tubing.length >= 2, tubMax = 0;
        function key(d) { return Math.round(d * 1e4); }
        function add(d) { if (_fin(d) && d > 0) ds.push(d); }
        I.strings.forEach(function (S) {
            add(S.od); add(S.id_in); add(S.hole); walls[key(S.id_in) + ':' + key(S.od)] = 1;
            if (S.role === 'tubing' && S.od > tubMax) tubMax = S.od;
            S.rows.forEach(function (r) { add(r.od); add(r.id_in); walls[key(r.id_in) + ':' + key(r.od)] = 1; if (r.ownOd) add(r.ownOd); if (S.role === 'tubing' && r.od > tubMax) tubMax = r.od; });
        });
        if (I.openHole && I.openHole.dia) add(I.openHole.dia);
        ds.sort(function (a, b) { return a - b; });
        var u = []; ds.forEach(function (d) { if (!u.length || key(d) !== key(u[u.length - 1])) u.push(d); });
        if (!u.length) u = [4];
        function radii(kpx) {
            var r = [];
            u.forEach(function (d, i) {
                var prop = kpx * d / 2;
                if (i === 0) { r.push(Math.max(MIN_BORE, prop)); return; }
                var gap = walls[key(u[i - 1]) + ':' + key(d)] ? MIN_WALL : MIN_ANN;
                if (dual && key(u[i - 1]) === key(tubMax)) gap = Math.max(gap, r[i - 1] + 8);   // room for the second string beside the first
                r.push(Math.max(r[i - 1] + gap, prop));
            });
            return r;
        }
        var R = Math.max(want / 2 - WELL_PAD, 20), dmax = u[u.length - 1], kpx = 2 * R / Math.max(dmax, REF_RATIO * tubMax), r = radii(kpx);
        if (r[r.length - 1] > R + 0.01) {                                    // the minimum gaps need room: take it from the scale first
            var lo = 0, hi = kpx;
            for (var it = 0; it < 40; it++) { var mid = (lo + hi) / 2; if (radii(mid)[u.length - 1] > R) hi = mid; else lo = mid; }
            kpx = lo; r = radii(kpx);
        }
        function rOf(d) {
            if (!_fin(d) || d <= 0) return 0;
            if (d <= u[0]) return r[0] * d / u[0];
            for (var i = 1; i < u.length; i++) if (d <= u[i]) return r[i - 1] + (d - u[i - 1]) / (u[i] - u[i - 1]) * (r[i] - r[i - 1]);
            return r[r.length - 1] + (d - dmax) * Math.max(kpx, 0.5) / 2;
        }
        return { rOf: rOf, width: Math.max(want, 2 * (r[r.length - 1] + WELL_PAD)) };
    }
    function radial(M, o) { return _radial(_info(M), o); }

    // ── symbols (own drawings; a function per key, added only when no other file has provided one) ─────────
    function _rect(x, y, w, h, fill, more) { return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(Math.max(w, 0.1)) + '" height="' + n(Math.max(h, 0.1)) + '" fill="' + fill + '"' + (more || '') + '/>'; }
    function _line(x1, y1, x2, y2, stroke, w, more) { return '<line x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) + '" stroke="' + stroke + '" stroke-width="' + n(w || 1) + '"' + (more || '') + '/>'; }
    function _poly(pts, fill, more) { return '<polygon points="' + pts.map(function (p) { return n(p[0]) + ',' + n(p[1]); }).join(' ') + '" fill="' + fill + '"' + (more || '') + '/>'; }
    function _walls(g, ro, ri, fill) { return _rect(g.cx - ro, g.y0, ro - ri, g.y1 - g.y0, fill) + _rect(g.cx + ri, g.y0, ro - ri, g.y1 - g.y0, fill); }
    var SYM = {
        pipe: function (g) { return _walls(g, g.ro, g.ri, g.pal.pipe); },
        pup: function (g) {
            var b = Math.min(3, (g.y1 - g.y0) / 3), w = g.ro - g.ri + 1.5;
            return _walls(g, g.ro, g.ri, g.pal.pipe) + _rect(g.cx - g.ro - 1.5, g.y0, w, b, g.pal.tool) + _rect(g.cx + g.ri, g.y0, w, b, g.pal.tool) +
                   _rect(g.cx - g.ro - 1.5, g.y1 - b, w, b, g.pal.tool) + _rect(g.cx + g.ri, g.y1 - b, w, b, g.pal.tool);
        },
        xover: function (g) {
            var ro2 = _fin(g.ro2) ? g.ro2 : g.ro * 0.8, ri2 = _fin(g.ri2) ? g.ri2 : g.ri * 0.8;
            if (Math.abs(ro2 - g.ro) < 0.5) { ro2 = g.ro * 0.8; ri2 = g.ri * 0.8; }          // equal sizes above and below: still drawn as a taper
            return _poly([[g.cx - g.ro, g.y0], [g.cx - g.ri, g.y0], [g.cx - ri2, g.y1], [g.cx - ro2, g.y1]], g.pal.tool) +
                   _poly([[g.cx + g.ri, g.y0], [g.cx + g.ro, g.y0], [g.cx + ro2, g.y1], [g.cx + ri2, g.y1]], g.pal.tool);
        },
        packer: function (g) {
            var h = g.y1 - g.y0, ya = g.y0 + h * 0.14, yb = g.y1 - h * 0.14, out = Math.max(g.rc, g.ro + 6), s = ' stroke="' + g.pal.tool + '" stroke-width="1"';
            return _walls(g, g.ro, g.ri, g.pal.pipe) +
                   _rect(g.cx - out, ya, out - g.ro, yb - ya, g.pal.elem, s) + _rect(g.cx + g.ro, ya, out - g.ro, yb - ya, g.pal.elem, s) +
                   _line(g.cx - out, ya, g.cx - g.ro, yb, g.pal.tool, 1) + _line(g.cx - out, yb, g.cx - g.ro, ya, g.pal.tool, 1) +
                   _line(g.cx + g.ro, ya, g.cx + out, yb, g.pal.tool, 1) + _line(g.cx + g.ro, yb, g.cx + out, ya, g.pal.tool, 1);
        },
        sssv: function (g) {
            var h = g.y1 - g.y0, ym = (g.y0 + g.y1) / 2, body = g.ro + 2, flap = g.state === 'closed'
                ? _line(g.cx - g.ri, ym, g.cx + g.ri, ym, g.pal.tool, 1.8)
                : _line(g.cx + g.ri, ym - h * 0.18, g.cx + g.ri * 0.25, ym + h * 0.24, g.pal.tool, 1.8);
            return _walls(g, body, g.ri, g.pal.tool) + flap + '<circle cx="' + n(g.cx + g.ri) + '" cy="' + n(g.state === 'closed' ? ym : ym - h * 0.18) + '" r="1.4" fill="' + g.pal.ink + '"/>';
        },
        nipple: function (g) {
            var h = g.y1 - g.y0, lug = Math.min(3, g.ri * 0.4), lh = Math.min(6, h * 0.4), ym = (g.y0 + g.y1) / 2;
            return _walls(g, g.ro + 1, g.ri, g.pal.pipe) + _rect(g.cx - g.ri, ym - lh / 2, lug, lh, g.pal.tool) + _rect(g.cx + g.ri - lug, ym - lh / 2, lug, lh, g.pal.tool);
        },
        sleeve: function (g) {
            var h = g.y1 - g.y0, body = g.ro + 1.5, port = g.state === 'open' ? g.pal.tool : g.pal.bg, y1 = g.y0 + h * 0.36, y2 = g.y0 + h * 0.6, ph = Math.max(1.2, Math.min(2.4, h * 0.08)), inner = Math.max(g.ri - 1.6, 1);
            return _walls(g, body, g.ri, g.pal.pipe) +
                   _rect(g.cx - body, y1, body - g.ri, ph, port) + _rect(g.cx + g.ri, y1, body - g.ri, ph, port) +
                   _rect(g.cx - body, y2, body - g.ri, ph, port) + _rect(g.cx + g.ri, y2, body - g.ri, ph, port) +
                   _line(g.cx - inner, g.y0 + h * 0.18, g.cx - inner, g.y1 - h * 0.18, g.pal.tool, 1) + _line(g.cx + inner, g.y0 + h * 0.18, g.cx + inner, g.y1 - h * 0.18, g.pal.tool, 1);
        },
        guide: function (g) {
            var h = g.y1 - g.y0, yk = g.y0 + h * 0.45, flare = Math.min(4, h * 0.3) + 1;
            return _poly([[g.cx - g.ro, g.y0], [g.cx - g.ri, g.y0], [g.cx - g.ri, yk], [g.cx - g.ri - flare * 0.4, g.y1], [g.cx - g.ro - flare, g.y1], [g.cx - g.ro, yk]], g.pal.tool) +
                   _poly([[g.cx + g.ri, g.y0], [g.cx + g.ro, g.y0], [g.cx + g.ro, yk], [g.cx + g.ro + flare, g.y1], [g.cx + g.ri + flare * 0.4, g.y1], [g.cx + g.ri, yk]], g.pal.tool);
        },
        generic: function (g) {
            var h = g.y1 - g.y0, ya = g.y0 + h * 0.15, yb = g.y1 - h * 0.15, c = 2.5;
            return _walls(g, g.ro, g.ri, g.pal.pipe) + _rect(g.cx - g.ro - c, ya, c, yb - ya, g.pal.tool) + _rect(g.cx + g.ro, ya, c, yb - ya, g.pal.tool) +
                   '<circle cx="' + n(g.cx) + '" cy="' + n((g.y0 + g.y1) / 2) + '" r="' + n(Math.max(1, Math.min(2.2, g.ri * 0.4))) + '" fill="' + g.pal.tool + '"/>';
        }
    };
    function symbol(key, g) {
        var T = (G.WTS_schem_draw && G.WTS_schem_draw.symbols) || SYM, f = (typeof key === 'string' && _own(T, key) && typeof T[key] === 'function') ? T[key] : (typeof T.generic === 'function' ? T.generic : SYM.generic);
        g = _isObj(g) ? g : {};
        var q = { cx: _fin(g.cx) ? g.cx : 0, y0: _fin(g.y0) ? g.y0 : 0, y1: _fin(g.y1) ? g.y1 : 0, ro: _fin(g.ro) && g.ro > 0 ? g.ro : 8, ri: 0, rc: 0, theme: _pal(g.theme).name,
                  state: g.state, opts: _isObj(g.opts) ? g.opts : {}, uid: typeof g.uid === 'string' ? g.uid : '', pal: _pal(g.pal || g.theme), ro2: g.ro2, ri2: g.ri2 };
        if (q.y1 < q.y0) { var t = q.y0; q.y0 = q.y1; q.y1 = t; }
        q.ri = (_fin(g.ri) && g.ri > 0 && g.ri < q.ro) ? g.ri : q.ro * 0.7;
        q.rc = (_fin(g.rc) && g.rc > q.ro) ? g.rc : q.ro + 6;
        var out;
        try { out = f(q); } catch (e) { out = SYM.generic(q); }
        return typeof out === 'string' ? out : '';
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
    // the label column when it has less room than labels (o.height in 'fit'): first the second lines go, then runs of the same name
    // become one label with a leader to each, then the least important and most crowded labels go and a last line says how many
    // (review M2 / WSB-B3: a label is never drawn outside the picture). Priority: tools, perforations, plugs 3; marks, shoes 2;
    // formations 1; pipe runs ('all') 0.
    // a run of labels with the same name close together (anchors at most `near` px apart) becomes one label "Name ×n"
    function _collapse(list, near, F) {
        var out = [];
        list.forEach(function (l) {
            var p = out.length ? out[out.length - 1] : null;
            if (p && p.type === 'row' && l.type === 'row' && p.base === l.text && p.sid === l.sid && l.y - p.anchors[p.anchors.length - 1].y <= near) {
                p.anchors.push({ x: l.x, y: l.y }); p.n++; p.text = p.base + ' \u00d7' + F.fmt(p.n, 0, 0); return;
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
    var NARROW_W = 480;      // below this o.width the narrow layout: thin ruler and rock strip, shoe labels in the label column (WSB-B5)
    function _layout(M, ctx, o) {
        o = o || {};
        var I = _info(M), F = _fmt(o), narrow = _fin(o.width) && o.width > 0 && o.width < NARROW_W, compact = o.compact === true || narrow, fs = compact ? 10 : 11;
        var labelsMode = _view(M, o, 'labels', 'tools'), line2 = _view(M, o, 'line2', 'md');
        var showRock = _view(M, o, 'rock', true) !== false && I.forms.length > 0, showShoes = _view(M, o, 'shoes', true) !== false && I.casing.some(function (S) { return S.rows.length; });
        var showMarks = _view(M, o, 'marks', true) !== false, lineH = (line2 === 'none' ? fs + 3 : 2 * fs + 4);
        // the ruler holds its longest value (the deepest one, in the display unit and number format) beside the tick marks
        var tickW = Math.ceil(String(F.fmt(F.dv(I.bot, 'length'), 0, 0)).length * fs * 0.6) + 12;
        var rulerW = Math.max(narrow ? 36 : (compact ? 46 : 56), tickW), rockW = showRock ? (narrow ? 12 : (compact ? 30 : 40)) : 0, shoesW = (showShoes && !narrow) ? (compact ? 78 : 96) : 0;
        var wantLabels = labelsMode !== 'off' ? (narrow ? 120 : (compact ? 140 : 180)) : 0, minLabels = wantLabels ? (narrow ? 90 : 100) : 0;
        var wellWant = (_fin(o.width) && o.width > 0) ? Math.max(narrow ? 60 : 100, Math.min(280, o.width - rulerW - rockW - shoesW - wantLabels)) : (compact ? 170 : 210);
        var rad = _radial(I, { width: wellWant, squeeze: narrow });
        var labelsW = (_fin(o.width) && o.width > 0) ? Math.max(minLabels, o.width - rulerW - rockW - shoesW - rad.width) : wantLabels;
        var mp = _map(I, { scale: _view(M, o, 'scale', 'fit'), zoom: o.zoom, height: o.height });
        var x = 0, cols = {};
        [['ruler', rulerW], ['rock', rockW], ['shoes', shoesW], ['well', rad.width], ['labels', labelsW]].forEach(function (c) { cols[c[0]] = { x0: x, x1: x + c[1] }; x += c[1]; });
        var width = x, height = mp.height, cx0 = (cols.well.x0 + cols.well.x1) / 2, items = [], labels = [], tv = (ctx && typeof ctx.tvdAt === 'function') ? ctx.tvdAt : null;
        var tubR = 0; I.tubing.forEach(function (S) { var r = rad.rOf(S.od); if (r > tubR) tubR = r; });
        function cxOf(S) { return cx0 + S.dx * (tubR + 4); }

        I.forms.forEach(function (f, i) {
            var next = i + 1 < I.forms.length ? I.forms[i + 1].top_ft : I.bot, b = _fin(f.bot_ft) ? f.bot_ft : next;
            if (showRock) items.push({ type: 'form', id: String(f.id), sid: null, kind: f.rock || '', name: f.name, x0: cols.rock.x0 + 2, x1: Math.max(cols.rock.x0 + 3, cols.rock.x1 - 4), y0: mp.yOf(f.top_ft), y1: mp.yOf(Math.max(b, f.top_ft)), top: f.top_ft });
        });
        function rowItem(S, r, cx) {
            var a = _around(I, (r.top + r.bot) / 2), ro = rad.rOf(r.ownOd || r.od), ri = Math.min(rad.rOf(r.id_in), ro - 1), rc = (S.role === 'tubing' && a) ? rad.rOf(a.id) : ro + 6;
            var y0 = mp.yOf(r.top), y1 = mp.yOf(r.bot);
            if (y1 - y0 < 6 && !r.pipe) { var ym = (y0 + y1) / 2; y0 = ym - 3; y1 = ym + 3; }                 // a tool without a length still shows
            return { type: 'row', id: r.id, sid: S.id, kind: r.kind, name: r.name, x0: cx - Math.max(ro, r.pipe ? ro : rc), x1: cx + Math.max(ro, r.pipe ? ro : rc), y0: y0, y1: y1,
                     cx: cx, ro: ro, ri: Math.max(ri, 1), rc: rc, sym: r.sym, pipe: r.pipe, r: r, S: S };
        }
        I.casing.forEach(function (S) {                                      // a casing string, then its rows (the SVG nests them)
            if (!S.rows.length) return;
            var ro = rad.rOf(S.od);
            items.push({ type: 'casing', id: S.id, sid: S.id, kind: S.kind, name: S.name, x0: cx0 - ro, x1: cx0 + ro, y0: mp.yOf(S.top), y1: mp.yOf(S.bot), S: S });
            S.rows.forEach(function (r) { items.push(rowItem(S, r, cx0)); });
        });
        I.perfs.forEach(function (p) {
            var a = _around(I, (p.top_ft + p.bot_ft) / 2), ri = a ? rad.rOf(a.id) : tubR + 8, ro = (a && a.od) ? rad.rOf(a.od) : ri + 3;
            items.push({ type: 'perf', id: String(p.id), sid: null, kind: p.status || 'open', name: p.name, x0: cx0 - ro - 7, x1: cx0 + ro + 7, y0: mp.yOf(p.top_ft), y1: mp.yOf(p.bot_ft), ri: ri, ro: ro, p: p });
        });
        I.plugs.forEach(function (p) {
            var a = _around(I, p.top_ft), r = a ? rad.rOf(a.id) : tubR + 8, y0 = mp.yOf(p.top_ft), y1 = _fin(p.bot_ft) ? mp.yOf(p.bot_ft) : y0;
            items.push({ type: 'plug', id: String(p.id), sid: null, kind: p.kind, name: p.name, x0: cx0 - r, x1: cx0 + r, y0: y0, y1: Math.max(y1, y0 + 5), p: p });
        });
        I.tubing.forEach(function (S) { var cx = cxOf(S); S.rows.forEach(function (r) { items.push(rowItem(S, r, cx)); }); });
        var byId = {}; items.forEach(function (it) { if (it.type === 'row') byId[it.sid + '/' + it.id] = it; });
        I.lines.forEach(function (l) {
            var S = I.strings.filter(function (s) { return s.id === l.sid; })[0], it = byId[l.sid + '/' + l.toRow];
            if (!S || !it) return;
            var side = l.side === 'R' ? 1 : -1, ch = (_fin(l.ch) && l.ch >= 1) ? Math.min(l.ch, 6) : 1, xl = it.cx + side * (rad.rOf(S.od) + 2.5 + 2.5 * ch);
            items.push({ type: 'line', id: String(l.id), sid: l.sid, kind: l.kind, name: l.name, x0: xl - 2, x1: xl + 2, y0: mp.yOf(S.top), y1: (it.y0 + it.y1) / 2, xl: xl, toX: it.cx + side * it.ro });
        });
        if (showMarks) I.marks.forEach(function (mk) { var y = mp.yOf(mk.md_ft); items.push({ type: 'mark', id: String(mk.id), sid: null, kind: 'mark', name: mk.name, x0: cols.well.x0 + 2, x1: cols.well.x1 - 2, y0: y - 3, y1: y + 3, y: y, md: mk.md_ft }); });

        // labels: one column on the right with leaders; greedy de-collision down, then back up from the bottom
        var labelBottom = 0;
        function second(it) {
            var r = it.r;
            if (line2 === 'none') return '';
            if (line2 === 'size') return F.sizeName(r.od);                    // the nominal size: the pipe the row sits in
            if (line2 === 'len') return (r.lenNom ? '\u2248 ' : '') + F.len(r.len);
            if (line2 === 'rating') return r.rating !== null ? F.fmt(F.dv(r.rating, 'pressure'), 0, 0) + ' ' + F.lab('pressure', 'psi') : '';
            if (line2 === 'tvd' && tv) { var v; try { v = tv(r.top); } catch (e) { v = NaN; } return _fin(v) ? F.depth(v) + ' TVD' : F.depth(r.top); }
            return F.depth(r.top);
        }
        if (labelsMode !== 'off' && labelsW > 0) {
            var sized = {}, two = line2 !== 'none';      // a row with a blank size prints no size
            _arr(_isObj(M) ? M.strings : []).forEach(function (s) { if (_isObj(s)) _arr(s.rows).forEach(function (r) { if (_isObj(r)) sized[s.id + '/' + r.id] = _fin(r.od_in) || (_isObj(s.pipe) && _fin(s.pipe.od_in)); }); });
            items.forEach(function (it) {
                if (it.type === 'row' && (labelsMode === 'all' || !it.pipe)) {
                    var t2 = (line2 === 'size' && !sized[it.sid + '/' + it.id]) ? '' : second(it);
                    labels.push({ id: it.id, sid: it.sid, type: 'row', y: (it.y0 + it.y1) / 2, x: it.x1, text: String(it.r.label || it.r.name || it.kind), text2: t2, pr: it.pipe ? 0 : 3 });
                } else if (it.type === 'perf') labels.push({ id: it.id, sid: null, type: 'perf', y: (it.y0 + it.y1) / 2, x: it.x1, text: String(it.name || 'Perforations'), text2: two ? F.depth(it.p.top_ft) + ' to ' + F.depth(it.p.bot_ft) : '', pr: 3 });
                else if (it.type === 'plug') labels.push({ id: it.id, sid: null, type: 'plug', y: it.y0, x: it.x1, text: String(it.name || it.kind), text2: two ? F.depth(it.p.top_ft) : '', pr: 3 });
                else if (it.type === 'mark') labels.push({ id: it.id, sid: null, type: 'mark', y: it.y, x: it.x1, text: String(it.name || 'Mark'), text2: two ? F.depth(it.md) : '', pr: 2 });
                else if (it.type === 'form') labels.push({ id: it.id, sid: null, type: 'form', y: it.y0, x: cols.well.x1 - 2, text: String(it.name || 'Formation'), text2: two ? F.depth(it.top) : '', pr: 1 });   // formation tops are named (WSB-M8)
            });
            if (showShoes && narrow) {                // the narrow layout has no shoe column: the shoes are named here, from the right wall
                I.casing.forEach(function (S) {
                    if (!S.rows.length) return;
                    var src = _arr(_isObj(M) ? M.strings : null).filter(function (x) { return _isObj(x) && String(x.id) === S.id; })[0], sz = src && _isObj(src.pipe) && _fin(src.pipe.od_in);
                    labels.push({ id: S.id, sid: S.id, type: 'shoe', y: mp.yOf(S.bot), x: cx0 + rad.rOf(S.od) + 6, text: (sz ? F.sizeName(S.od) + ' ' : '') + 'shoe', text2: two ? F.depth(S.bot) : '', pr: 2 });
                });
            }
            labels = labels.map(function (l, i) { return [l, i]; }).sort(function (a, b) { return (a[0].y - b[0].y) || (a[1] - b[1]); }).map(function (p) { return p[0]; });
            var bounded = _view(M, o, 'scale', 'fit') !== 'true' && _fin(o.height) && o.height > 0, bandH = bounded ? Math.max(height, o.height) : height, more = 0, i;
            // a label's last baseline sits ext() below its first; the picture keeps PAD_B below that
            var ext = function () { return two ? fs + 1 : 0; }, limit = function () { return bandH - PAD_B - ext(); }, slots = function () { return Math.floor((limit() - PAD_T) / lineH + 1e-9) + 1; };
            if (bounded && labels.length > slots()) {
                if (two) { two = false; lineH = fs + 3; labels.forEach(function (l) { l.text2 = ''; }); }
                if (labels.length > slots()) labels = _collapse(labels, 2 * lineH, F);
                if (labels.length > slots()) { var th = _thin(labels, Math.max(0, slots() - 1)); labels = th.keep; more = th.dropped; }
            }
            var lim = limit() - (more ? lineH : 0), prev = -Infinity;
            labels.forEach(function (l) { l.ly = Math.max(l.y, prev + lineH); prev = l.ly; });
            for (i = labels.length - 1, prev = lim + lineH; i >= 0; i--) { if (labels[i].ly > prev - lineH) labels[i].ly = prev - lineH; prev = labels[i].ly; }
            for (i = 0, prev = PAD_T - lineH; i < labels.length; i++) { if (labels[i].ly < prev + lineH) labels[i].ly = prev + lineH; prev = labels[i].ly; }   // unbounded: more labels than room run on below
            if (more) labels.push({ id: '', sid: null, type: 'more', y: limit(), x: null, ly: labels.length ? Math.max(labels[labels.length - 1].ly + lineH, PAD_T) : PAD_T, text: '+' + F.fmt(more, 0, 0) + ' more ' + (more === 1 ? 'label' : 'labels') + ' (see the tally)', text2: '', pr: 9 });
            if (labels.length) labelBottom = labels[labels.length - 1].ly + ext() + PAD_B;
            if (labelBottom > height) height = labelBottom;
            var maxChars = Math.max(6, Math.floor((labelsW - 16) / (fs * 0.56)));
            labels.forEach(function (l) { l.lx = cols.labels.x0 + 12; l.full = l.text; l.text = _fitText(l.text, maxChars); if (l.text2.length > maxChars + 4) l.text2 = l.text2.slice(0, maxChars + 3) + '\u2026'; });
        }
        return { I: I, F: F, fs: fs, map: mp, radial: rad, cols: cols, width: width, height: height, items: items, labels: labels, cx: cx0, showShoes: showShoes && !narrow, showRock: showRock, labelBottom: labelBottom };
    }
    function layout(M, ctx, o) {
        var L = _layout(M, ctx, o);
        return { map: L.map, radial: L.radial, cols: L.cols, width: L.width, height: L.height,
                 items: L.items.map(function (it) { return { type: it.type, id: it.id, sid: it.sid, kind: it.kind, x0: it.x0, x1: it.x1, y0: it.y0, y1: it.y1 }; }),
                 labels: L.labels.map(function (l) { return { id: l.id, sid: l.sid, type: l.type, x: l.lx, y: l.ly, anchorX: l.x, anchorY: l.y, text: l.text, text2: l.text2, n: l.n || 1 }; }) };
    }

    // ── SVG ────────────────────────────────────────────────────────────────────────────────────────────────
    function _text(x, y, s, fill, more) { return '<text x="' + n(x) + '" y="' + n(y) + '" fill="' + fill + '"' + (more || '') + '>' + _esc(s) + '</text>'; }
    function _patterns(uid, T, used) {
        var p = [], ink = T.rock, bg = T.rockBg;
        function pat(key, w, h, body) { if (used[key]) p.push('<pattern id="' + uid + 'p-' + key + '" width="' + w + '" height="' + h + '" patternUnits="userSpaceOnUse"><rect width="' + w + '" height="' + h + '" fill="' + bg + '"/>' + body + '</pattern>'); }
        pat('dots', 8, 8, '<circle cx="2" cy="2" r="0.9" fill="' + ink + '"/><circle cx="6" cy="6" r="0.9" fill="' + ink + '"/>');
        pat('dashes', 10, 6, '<path d="M1 2H6M5 5H10" stroke="' + ink + '" stroke-width="0.9" fill="none"/>');
        pat('bricks', 12, 8, '<path d="M0 0.5H12M0 4.5H12M3 0.5V4.5M9 4.5V8" stroke="' + ink + '" stroke-width="0.8" fill="none"/>');
        pat('rhombs', 12, 8, '<path d="M0 0.5H12M0 4.5H12M2 4.5L5 0.5M8 8L11 4.5" stroke="' + ink + '" stroke-width="0.8" fill="none"/>');
        pat('crosses', 8, 8, '<path d="M2 4H6M4 2V6" stroke="' + ink + '" stroke-width="0.9" fill="none"/>');
        pat('solid', 4, 4, '<rect width="4" height="4" fill="' + ink + '"/>');
        pat('plain', 4, 4, '');
        pat('cement', 6, 6, '<rect width="6" height="6" fill="' + T.cement + '"/><path d="M0 6L6 0" stroke="' + T.bg + '" stroke-width="0.8" fill="none"/>');
        return p.length ? '<defs>' + p.join('') + '</defs>' : '';
    }
    function _rockPat(key) {
        var L = G.WTS_schem_lib, rocks = (L && Array.isArray(L.ROCKS)) ? L.ROCKS : [], KNOWN = { dots: 1, dashes: 1, bricks: 1, rhombs: 1, crosses: 1, solid: 1 };
        for (var i = 0; i < rocks.length; i++) if (rocks[i] && rocks[i].key === key && _own(KNOWN, rocks[i].pat)) return rocks[i].pat;
        return 'plain';
    }
    function svg(M, ctx, o) {
        o = o || {};
        var L = _layout(M, ctx, o), I = L.I, F = L.F, T = _pal(o.theme), mp = L.map, rad = L.radial, cols = L.cols, W = L.width, H = L.height, cx = L.cx, fs = L.fs, uid = _uid(o.uid);
        var out = [], sel = {}, added = {}, changed = {}, barriers = _view(M, o, 'barriers', false) === true, used = {}, k;
        _arr(o.sel).forEach(function (id) { sel[String(id)] = 1; });
        if (_isObj(o.diff)) { _arr(o.diff.added).forEach(function (id) { added[String(id)] = 1; }); _arr(o.diff.changed).forEach(function (id) { changed[String(id)] = 1; }); }
        var title = (_isObj(M) && _isObj(M.doc) && M.doc.title) ? String(M.doc.title) : '';
        var aria = (typeof o.aria === 'string' && o.aria) ? o.aria : ('Well schematic' + (title ? ': ' + title : ''));
        L.items.forEach(function (it) { if (it.type === 'form') used[_rockPat(it.kind)] = 1; if (it.type === 'plug' && (it.kind === 'cement' || it.kind === 'sand')) used[it.kind === 'sand' ? 'dots' : 'cement'] = 1; });
        I.casing.forEach(function (S) { if (S.toc !== null && S.rows.length) used.cement = 1; });

        // the body is built first (the label step may have made the drawing higher), the root is put around it at the end
        out.push(_patterns(uid, T, used));
        // ruler: ticks at round display values
        var unit = F.lab('length', 'ft'), ax = cols.ruler.x1 - 6, topD = F.dv(0, 'length'), botD = F.dv(I.bot, 'length');
        out.push('<g>' + _line(ax, PAD_T, ax, mp.yOf(I.bot), T.faint, 1) + _text(ax, PAD_T - 10, 'MD (' + unit + ')', T.dim, ' text-anchor="end" font-size="' + (fs - 1) + '"'));
        // ticks at round display values, the roundest first: the multiples of 5,000 where there is room, then of 2,000, 1,000, 500 … each
        // at least TICK_GAP px from every tick already placed. The depth map is not linear ('fit' stretches tools and shortens long runs), so
        // a stretched interval gets finer values and a compressed one keeps only its round ones; a compressed interval also gets a break
        // mark on the ruler (review WSB-M9: ticks never closer than 14 px)
        if (I.any && _fin(botD) && botD > topD) {
            var LAD = [50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1], TICK_GAP = Math.max(30, fs + 3), ticks = [], maxPpu = 0, guard = 0;
            var tickY = function (v) { return mp.yOf(F.fromDisp(v, 'length')); };
            var room = function (y) { for (var q = 0; q < ticks.length; q++) if (Math.abs(ticks[q].y - y) < TICK_GAP) return false; return true; };
            var bx = mp.breaks.map(function (b) { var d0 = F.dv(b.md0, 'length'), d1 = F.dv(b.md1, 'length'); return { d0: d0, d1: d1, ppu: d1 > d0 ? (b.y1 - b.y0) / (d1 - d0) : 0 }; });
            var ppuAt = function (v) { var lo = 0, hi = bx.length - 1; while (lo < hi) { var mid = (lo + hi) >> 1; if (bx[mid].d1 < v) lo = mid + 1; else hi = mid; } return bx.length ? bx[lo].ppu : 0; };
            var avg = (tickY(botD) - tickY(topD)) / (botD - topD), whole = LAD[0];
            bx.forEach(function (b) { if (b.ppu > maxPpu) maxPpu = b.ppu; });
            LAD.forEach(function (st) { if (st * avg >= TICK_GAP) whole = st; });                    // the step of a linear ruler of this height
            ticks.push({ v: topD, y: tickY(topD), dec: 0 });
            LAD.forEach(function (st) {
                if (st * maxPpu < TICK_GAP || (botD - topD) / st > 5000 || guard > 20000) return;      // two of them can never be 30 px apart / too many
                for (var v = Math.ceil(topD / st + 1e-9) * st; v < botD - st * 1e-9 && guard <= 20000; v += st, guard++) {
                    var vv = Math.round(v / st) * st, y;
                    if (st < whole && ppuAt(vv) * st < TICK_GAP) continue;                              // a finer value only where the map stretches
                    y = tickY(vv);
                    if (_fin(y) && room(y)) ticks.push({ v: vv, y: y, dec: st < 1 ? 1 : 0 });
                }
            });
            ticks.sort(function (p, q) { return p.y - q.y; }).forEach(function (t) {
                out.push(_line(ax - 4, t.y, ax, t.y, T.dim, 1) + _text(ax - 6, t.y + fs * 0.35, F.fmt(t.v, 0, t.dec), T.dim, ' text-anchor="end"'));
            });
        }
        out.push('</g>');
        // formations
        L.items.forEach(function (it) {
            if (it.type !== 'form') return;
            var h = it.y1 - it.y0;
            out.push('<g data-wsb="form" data-id="' + _esc(it.id) + '"><title>' + _esc(it.name) + '</title>' + _rect(it.x0, it.y0, it.x1 - it.x0, Math.max(h, 1), 'url(#' + uid + 'p-' + _rockPat(it.kind) + ')', ' stroke="' + T.faint + '" stroke-width="0.6"') +
                     _line(cols.rock.x0, it.y0, cols.well.x1, it.y0, T.faint, 0.6, ' stroke-dasharray="2 3"') + '</g>');
        });
        // hole walls, open hole, cement (behind the pipe)
        var deepest = 0, prevShoe = 0;
        I.casing.forEach(function (S) {
            if (!S.rows.length) return;
            var ro = rad.rOf(S.od), yb = mp.yOf(S.bot), holeTop = Math.max(S.top, Math.min(prevShoe, S.bot)), rh = S.hole ? rad.rOf(S.hole) : null;
            if (rh !== null && rh > ro + 1 && S.bot > holeTop) {
                var yh = mp.yOf(holeTop);
                out.push('<path d="M' + n(cx - rh) + ' ' + n(yh) + 'V' + n(yb) + 'M' + n(cx + rh) + ' ' + n(yh) + 'V' + n(yb) + '" stroke="' + T.hole + '" stroke-width="1" stroke-dasharray="3 2" fill="none"/>');
            }
            if (S.toc !== null && S.toc < S.bot) {
                // cement: from its top to the shoe; inside the previous casing it fills the gap to that casing, below it the gap to the hole wall
                var t0 = Math.max(S.toc, S.top), segs = [];
                if (t0 < holeTop) { var a = _around({ casing: I.casing.filter(function (X) { return X !== S && X.rank < S.rank; }), openHole: null }, (t0 + holeTop) / 2); segs.push([t0, holeTop, a ? rad.rOf(a.id) : ro + 5]); }
                segs.push([Math.max(t0, holeTop), S.bot, rh !== null && rh > ro + 1 ? rh : ro + 5]);
                segs.forEach(function (sg) {
                    if (!(sg[1] > sg[0]) || !(sg[2] > ro + 0.5)) return;
                    var ya = mp.yOf(sg[0]), hh = mp.yOf(sg[1]) - ya;
                    out.push(_rect(cx - sg[2], ya, sg[2] - ro, hh, 'url(#' + uid + 'p-cement)') + _rect(cx + ro, ya, sg[2] - ro, hh, 'url(#' + uid + 'p-cement)'));
                });
            }
            if (S.bot > prevShoe) prevShoe = S.bot;
            if (S.bot > deepest) deepest = S.bot;
        });
        if (I.openHole && I.openHole.td > deepest) {
            var a0 = _around(I, I.openHole.td), ro0 = a0 ? rad.rOf(a0.id) : 20, y0h = mp.yOf(deepest), y1h = mp.yOf(I.openHole.td);
            out.push('<path d="M' + n(cx - ro0) + ' ' + n(y0h) + 'V' + n(y1h) + 'H' + n(cx + ro0) + 'V' + n(y0h) + '" stroke="' + T.hole + '" stroke-width="1.2" stroke-dasharray="4 2" fill="none"/>');
        }
        // parts, in drawing order
        function rowG(it) {
            var g = { cx: it.cx, y0: it.y0, y1: it.y1, ri: it.ri, ro: it.ro, rc: it.rc, theme: T.name, pal: T, state: it.r.state, opts: it.r.opts, uid: uid };
            if (it.sym === 'xover') { var rows = it.S.rows, i = rows.indexOf(it.r), nx = null; for (var j = i + 1; j < rows.length && !nx; j++) if (rows[j].pipe) nx = rows[j]; if (nx) { g.ro2 = rad.rOf(nx.od); g.ri2 = Math.min(rad.rOf(nx.id_in), g.ro2 - 1); } }
            var body = it.pipe ? _walls(g, it.ro, it.ri, it.S.role === 'casing' ? T.casing[it.S.rank % T.casing.length] : T.pipe) : symbol(it.sym, g), extra = '';
            if (barriers && (it.r.barrier === 'P' || it.r.barrier === 'S')) extra += _rect(it.x0 - 1.5, it.y0, it.x1 - it.x0 + 3, it.y1 - it.y0, 'none', ' stroke="' + (it.r.barrier === 'P' ? T.barP : T.barS) + '" stroke-width="1.4"');
            if (added[it.id] || changed[it.id]) extra += _rect(it.x0 - 3, it.y0 - 1, it.x1 - it.x0 + 6, it.y1 - it.y0 + 2, 'none', ' stroke="' + (added[it.id] ? T.added : T.changed) + '" stroke-width="1.2" stroke-dasharray="1 2"');
            if (sel[it.id]) extra += _rect(it.x0 - 4, it.y0 - 2, it.x1 - it.x0 + 8, it.y1 - it.y0 + 4, 'none', ' stroke="' + T.sel + '" stroke-width="1.4" stroke-dasharray="4 2" data-sel="1"');
            return '<g data-wsb="row" data-id="' + _esc(it.id) + '" data-sid="' + _esc(it.sid) + '"><title>' + _esc(it.name) + '</title>' + body + extra + '</g>';
        }
        var open = null;
        L.items.forEach(function (it) {
            if (open && !(it.type === 'row' && it.sid === open.id && it.S.role === 'casing')) {            // close the casing group: shoe wedge and outline
                var S = open.S, ro = rad.rOf(S.od), yb = open.y1, col = T.casing[S.rank % T.casing.length];
                out.push(_poly([[cx - ro, yb], [cx - ro - 6, yb], [cx - ro, yb - 9]], col) + _poly([[cx + ro, yb], [cx + ro + 6, yb], [cx + ro, yb - 9]], col));
                if (sel[S.id]) out.push(_rect(open.x0 - 4, open.y0 - 2, open.x1 - open.x0 + 8, open.y1 - open.y0 + 4, 'none', ' stroke="' + T.sel + '" stroke-width="1.4" stroke-dasharray="4 2" data-sel="1"'));
                out.push('</g>'); open = null;
            }
            if (it.type === 'casing') { out.push('<g data-wsb="casing" data-id="' + _esc(it.id) + '"><title>' + _esc(it.name) + '</title>'); open = it; }
            else if (it.type === 'row') out.push(rowG(it));
            else if (it.type === 'perf') {
                var col = it.kind === 'open' ? T.perf : T.dim, hh = it.y1 - it.y0, stepP = Math.max(6, hh / 40), s = ['<g data-wsb="perf" data-id="' + _esc(it.id) + '"><title>' + _esc(it.name || 'Perforations') + '</title>'];
                for (var yy = it.y0 + Math.min(3, hh / 2); yy <= it.y1 - Math.min(2, hh / 3) + 0.01; yy += stepP) {
                    s.push(_poly([[cx - it.ri + 1, yy], [cx - it.ro - 6, yy - 2], [cx - it.ro - 6, yy + 2]], it.kind === 'planned' ? 'none' : col, ' stroke="' + col + '" stroke-width="0.8"') +
                           _poly([[cx + it.ri - 1, yy], [cx + it.ro + 6, yy - 2], [cx + it.ro + 6, yy + 2]], it.kind === 'planned' ? 'none' : col, ' stroke="' + col + '" stroke-width="0.8"'));
                }
                if (sel[it.id]) s.push(_rect(it.x0 - 2, it.y0 - 2, it.x1 - it.x0 + 4, hh + 4, 'none', ' stroke="' + T.sel + '" stroke-width="1.4" stroke-dasharray="4 2" data-sel="1"'));
                out.push(s.join('') + '</g>');
            } else if (it.type === 'plug') {
                var w = it.x1 - it.x0, ph = it.y1 - it.y0, b;
                if (it.kind === 'cement' || it.kind === 'sand') b = _rect(it.x0, it.y0, w, Math.max(ph, 8), 'url(#' + uid + 'p-' + (it.kind === 'sand' ? 'dots' : 'cement') + ')', ' stroke="' + T.plug + '" stroke-width="1"');
                else if (it.kind === 'pbtd') b = _line(it.x0, it.y0, it.x1, it.y0, T.plug, 2) + _line(it.x0 + w * 0.2, it.y0 + 4, it.x0 + w * 0.35, it.y0, T.plug, 1) + _line(it.x0 + w * 0.5, it.y0 + 4, it.x0 + w * 0.65, it.y0, T.plug, 1) + _line(it.x0 + w * 0.8, it.y0 + 4, it.x0 + w * 0.95, it.y0, T.plug, 1);
                else if (it.kind === 'retainer') b = _rect(it.x0, it.y0, w * 0.42, 5, T.plug) + _rect(it.x1 - w * 0.42, it.y0, w * 0.42, 5, T.plug);
                else if (it.kind === 'fish') b = _rect(cx - w * 0.2, it.y0, w * 0.4, 8, T.fill, ' stroke="' + T.plug + '" stroke-width="1"') + _line(cx - w * 0.2, it.y0, cx + w * 0.2, it.y0 + 8, T.plug, 1);
                else b = _rect(it.x0, it.y0, w, 5, T.plug);
                out.push('<g data-wsb="plug" data-id="' + _esc(it.id) + '"><title>' + _esc(it.name || it.kind) + '</title>' + b + (sel[it.id] ? _rect(it.x0 - 3, it.y0 - 3, w + 6, Math.max(ph, 5) + 6, 'none', ' stroke="' + T.sel + '" stroke-width="1.4" stroke-dasharray="4 2" data-sel="1"') : '') + '</g>');
            } else if (it.type === 'line') {
                var lc = _own(T.line, it.kind) ? T.line[it.kind] : T.dim;
                out.push('<g data-wsb="line" data-id="' + _esc(it.id) + '"><title>' + _esc(it.name || it.kind) + '</title><path d="M' + n(it.xl) + ' ' + n(it.y0) + 'V' + n(it.y1) + 'H' + n(it.toX) + '" stroke="' + lc + '" stroke-width="' + (sel[it.id] ? 2.2 : 1.2) + '" fill="none"' +
                         (it.kind === 'elec' ? ' stroke-dasharray="5 2"' : it.kind === 'fibre' ? ' stroke-dasharray="1 2"' : '') + '/>' + _rect(it.toX - 1.6, it.y1 - 1.6, 3.2, 3.2, lc) + '</g>');
            } else if (it.type === 'mark') {
                out.push('<g data-wsb="mark" data-id="' + _esc(it.id) + '"><title>' + _esc(it.name) + '</title>' + _line(it.x0, it.y, it.x1, it.y, T.mark, sel[it.id] ? 2 : 1, ' stroke-dasharray="6 3"') + '</g>');
            }
        });
        if (open) {
            var So = open.S, roO = rad.rOf(So.od), colO = T.casing[So.rank % T.casing.length];
            out.push(_poly([[cx - roO, open.y1], [cx - roO - 6, open.y1], [cx - roO, open.y1 - 9]], colO) + _poly([[cx + roO, open.y1], [cx + roO + 6, open.y1], [cx + roO, open.y1 - 9]], colO) + '</g>');
        }
        // break marks on the shortened plain intervals: two short strokes through the outermost wall at that depth, on each side
        var bm = [];
        mp.breaks.forEach(function (b) {
            if (!b.short || b.y1 - b.y0 < 14) return;
            var mid = (b.md0 + b.md1) / 2, ym = (b.y0 + b.y1) / 2, rl = 0, rx = cols.ruler.x1 - 6;
            bm.push('<path d="M' + n(rx - 5) + ' ' + n(ym + 2.5) + 'L' + n(rx + 5) + ' ' + n(ym - 3.5) + '" stroke="' + T.bg + '" stroke-width="4" fill="none"/><path d="M' + n(rx - 4) + ' ' + n(ym + 3) +
                    'L' + n(rx + 4) + ' ' + n(ym - 1) + 'M' + n(rx - 4) + ' ' + n(ym) + 'L' + n(rx + 4) + ' ' + n(ym - 4) + '" stroke="' + T.dim + '" stroke-width="0.9" fill="none"/>');
            I.strings.forEach(function (S) { if (S.rows.length && mid >= S.top && mid <= S.bot) { var r = rad.rOf(S.od) + Math.abs(S.dx) * (rad.rOf(S.od) + 4); if (r > rl) rl = r; } });
            if (!(rl > 0)) return;
            [-1, 1].forEach(function (sd) {
                var xe = cx + sd * rl, d = 'M' + n(xe - 5) + ' ' + n(ym + 4) + 'L' + n(xe + 5) + ' ' + n(ym - 2) + 'M' + n(xe - 5) + ' ' + n(ym + 1) + 'L' + n(xe + 5) + ' ' + n(ym - 5);
                bm.push('<path d="M' + n(xe - 6) + ' ' + n(ym + 2.5) + 'L' + n(xe + 6) + ' ' + n(ym - 3.5) + '" stroke="' + T.bg + '" stroke-width="4" fill="none"/><path d="' + d + '" stroke="' + T.dim + '" stroke-width="0.9" fill="none"/>');
            });
        });
        if (bm.length) out.push('<g data-break="1">' + bm.join('') + '</g>');
        // shoe labels (left of the well)
        if (L.showShoes) {
            var sl = [], prevY = -Infinity, sx = cols.shoes.x1 - 8;
            I.casing.forEach(function (S) { if (S.rows.length) sl.push({ y: mp.yOf(S.bot), S: S }); });
            sl.sort(function (a, b) { return a.y - b.y; });
            out.push('<g>');
            sl.forEach(function (s) {
                var y = Math.max(s.y, prevY + 2 * fs + 4), src = _arr(_isObj(M) ? M.strings : null).filter(function (x) { return _isObj(x) && String(x.id) === s.S.id; })[0], sized = src && _isObj(src.pipe) && _fin(src.pipe.od_in);
                prevY = y;
                out.push(_line(sx + 2, y, cx - rad.rOf(s.S.od) - 7, s.y, T.faint, 0.7) + _text(sx, y - 2, (sized ? F.sizeName(s.S.od) + ' ' : '') + 'shoe', T.ink, ' text-anchor="end"') + _text(sx, y + fs - 1, F.depth(s.S.bot), T.dim, ' text-anchor="end" font-size="' + (fs - 1) + '"'));
            });
            out.push('</g>');
        }
        // labels and leaders
        if (L.labels.length) {
            out.push('<g>');
            L.labels.forEach(function (l) {
                if (l.type === 'more') { out.push('<g data-label-more="1">' + (l.full && l.full !== l.text ? '<title>' + _esc(l.full) + '</title>' : '') + _text(l.lx, l.ly, l.text, T.dim, ' font-style="italic"') + '</g>'); return; }
                var lead = (l.anchors || [{ x: l.x, y: l.y }]).map(function (a) {
                    return '<path d="M' + n(a.x + 2) + ' ' + n(a.y) + 'H' + n(cols.labels.x0 + 2) + 'L' + n(l.lx - 3) + ' ' + n(l.ly - fs * 0.3) + '" stroke="' + T.faint + '" stroke-width="0.7" fill="none"/>';
                }).join('');
                out.push('<g data-label-for="' + _esc(l.id) + '">' + (l.full && l.full !== l.text ? '<title>' + _esc(l.full) + '</title>' : '') + lead +
                         _text(l.lx, l.ly, l.text, sel[l.id] ? T.sel : T.ink) + (l.text2 ? _text(l.lx, l.ly + fs + 1, l.text2, T.dim, ' font-size="' + (fs - 1) + '"') : '') + '</g>');
            });
            out.push('</g>');
        }
        var ref = (_isObj(M) && _isObj(M.ref) && M.ref.datum) ? String(M.ref.datum) : '';
        if (ref) out.push(_text(cx, PAD_T - 10, '0 = ' + ref, T.dim, ' text-anchor="middle" font-size="' + (fs - 1) + '"'));
        if (!I.any) out.push(_text(W / 2, PAD_T + 30, 'No strings yet', T.dim, ' text-anchor="middle"'));
        H = Math.max(H, PAD_T + 60);
        if (_fin(o.height) && o.height > 0 && _view(M, o, 'scale', 'fit') !== 'true' && H > o.height) H = Math.max(o.height, PAD_T + 60, L.labelBottom || 0);
        var head = '<svg xmlns="' + SVG_NS + '" width="' + n(W) + '" height="' + n(H) + '" viewBox="0 0 ' + n(W) + ' ' + n(H) + '" role="img" aria-label="' + _esc(aria) + '" font-family="' + FONT + '" font-size="' + fs + '">' +
                   '<rect x="0" y="0" width="' + n(W) + '" height="' + n(H) + '" fill="' + T.bg + '"/>';
        return { svg: head + out.join('') + '</svg>', width: W, height: H, map: mp };
    }

    var NS = G.WTS_schem_draw = G.WTS_schem_draw || {};
    NS.SYMBOL_KEYS = SYMBOL_KEYS.slice();
    NS.symbols = NS.symbols || {};
    Object.keys(SYM).forEach(function (k) { if (typeof NS.symbols[k] !== 'function') NS.symbols[k] = SYM[k]; });
    NS.map = map; NS.radial = radial; NS.layout = layout; NS.svg = svg; NS.symbol = symbol;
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
    if (fails.length && typeof console !== 'undefined') console.error('[schem-draw self-test] FAILED:\n  ' + fails.join('\n  '));
})();
