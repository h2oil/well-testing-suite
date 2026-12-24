// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: the drawing sheet (schem-sheet)
// docs/WELL-SCHEMATIC-PLAN.md sections 10, 15 (P4) and 17.3 (release 6.0).
//
// PURPOSE
//   A pure function from the schematic model to finished drawing sheets: a paper size, a frame with zones, a heading with the depth
//   convention, the Simple and / or the True view, tables, a revision block and a title block, on as many sheets as it takes. The
//   sheet view, the picture PDF, the PNG files and the print document all use the same SVG strings. A data module: no page in
//   window.WTS_calcRegistry, no storage, no timers, no clock (the date comes in), no random numbers; the same input gives the same
//   strings. Only raster() touches the document (a canvas), at call time.
//
// PUBLIC API (window.WTS_schem_sheet)
//   build(M, ctx, o) → {ok, sheets:[{n, svg, w, h, w_mm, h_mm, kind:'drawing'|'tables'}], N, paper:{key, land, w_mm, h_mm}, views, date, rev} | {ok:false, text}
//     o = { paper, land, parts          default: M.sheet
//           views:'simple'|'true'|'both'     which drawing (default: the view the model is in, M.view.mode)
//           survey:true|false           the survey table (default true; shown only when there is a survey)
//           client:{well, field, operator, client, rig, country, company, logo}     Client & Well Info, plain text; logo = an image data URL
//           date:'2026-12-22'           printed as given when no revision carries a date
//           fmt:<WTS_schem_fmt>, uid:'wsbs-' }
//   print(R, title) → a whole HTML document of the sheets of a build result (vector, @page of the exact paper size, no script)
//   changes(M, client) → {since, n, items:[{change, type, id, name, top_ft}]}      everything on the drawing that differs from the last issued revision:
//     WTS_schem.rev.diff, and one item for each of the depth reference, open hole, reference depths, surface equipment, title block with the
//     notes, and dismissed checks. The sheet, the file names and the revision panel all ask this one function
//   rulerBreaks(svgResult, M, ctx, o) → svg text        the Simple view with a break mark on the depth ruler for each shortened run too low for the drawing's own
//   raster(sheet | {svg, w, h}, {maxPx, dpi, scale, type, quality}) → Promise<{blob, w, h}>       one picture, at most maxPx pixels (default 12 million)
//   tooTight(M, ctx, o) → true when WTS_schem_draw.svg with these options leaves a label out or draws the tools too small to read
//   parts: the frame, the title block, the table and the figure functions of build(), for the comparison sheet (WTS_schem_compare) only
//   VIEWS · PAPERS {key: [w_mm, h_mm]} (portrait) · MIN_FONT (px at 96 per inch: no text of a sheet is smaller) · textW(text, px, bold)
//
// LAYOUT RULES
//   One coordinate system: px at 96 per inch; millimetres only on the print root. Every text is measured with the metric table of the
//   sheet font (Arial / Helvetica share it) and carries its measured room in data-w (test hook): it is wrapped or cut, never overprinted.
//   Drawings: at the paper's height they are drawn once; when labels would have to be left out, or the tools come out too small to read, the Simple view is drawn taller and cut at a row
//   boundary, on as many sheets as needed. Two views stand side by side on a wide sheet, else each on its own sheet. On a wide sheet one view
//   stands left and the tables right; on a narrow one the tables go below it when everything fits, else on the sheets that follow.
//   Tables split between rows, with their heading repeated; a table that would fit whole on the next sheet is not split. Columns that do not
//   fit are moved to a second line of the row, never lost.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var SVG_NS = 'http:' + '//www' + '.w3.org/2000/svg', DASH = '\u2014', PXMM = 96 / 25.4;
    var FONT = "Arial, Helvetica, 'Liberation Sans', sans-serif";
    var PAPERS = { A4: [210, 297], A3: [297, 420], Letter: [215.9, 279.4], Tabloid: [279.4, 431.8] };
    var PARTS = ['rows', 'casing', 'lines', 'rock', 'notes', 'checks'], VIEWS = ['simple', 'true', 'both'];
    var MIN_FONT = 8, FS = 9, LH = 11.5, SFS = 8, SLH = 10, INK = '#111111', DIM = '#555555', RULE = '#c4cad1', HEAD = '#e9edf1', FRAME = '#222222', WARN = '#a33a00';
    var MARGIN = 26, ZONE = 15, PAD = 10, COL_GAP = 12, MIN_FIG = 520, WIDE = 940, MAX_PARTS = 12, MAX_CHECKS = 40;
    var ROW_PAD = 4;                 // set by build(): the room between two table rows, 2 px when the sheet is laid out again closer

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _arr(a) { return Array.isArray(a) ? a : []; }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function n(v) { v = Math.round(v * 100) / 100; return (_fin(v) && v !== 0) ? String(v) : '0'; }
    // text that is safe inside a standalone XML picture: no control characters, no half surrogate pairs
    function _clean(s) {
        return String(s == null ? '' : s).replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]|[\u0000-\u001f\u007f\ufffe\uffff]/g, function (c) { return c.length === 2 ? c : ' '; }).replace(/\s+/g, ' ').trim();
    }
    function _esc(s) { return _clean(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    // ── text metrics: the advance widths of the sheet font (1/1000 em), characters 32 to 126 ───────────────
    var W_REG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
        667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333,
        556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
    var W_BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975,
        722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333,
        556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
    var W_MORE = { '\u2013': 556, '\u2014': 1000, '\u00b7': 333, '\u00b0': 400, '\u2026': 1000, '\u2248': 549, '\u00d7': 584, '\u00b3': 333, '\u00b2': 333, '\u00a0': 278, '\u202f': 278, '\u2009': 278, '\u2019': 222 };
    function textW(s, fs, bold) {
        var t = String(s), T = bold ? W_BOLD : W_REG, w = 0, i, c;
        for (i = 0; i < t.length; i++) {
            c = t.charCodeAt(i);
            if (c >= 32 && c < 127) w += T[c - 32];
            else if (_own(W_MORE, t[i])) w += W_MORE[t[i]];
            else if (c >= 0xdc00 && c <= 0xdfff) w += 0;                                              // the second half of a pair: counted with the first
            else w += (c >= 0x1100) ? 1050 : ((c >= 0xc0 && c < 0x250) ? (/[a-z\u00df-\u00f6\u00f8-\u00ff]/.test(t[i]) ? 611 : 834) : 800);
        }
        return w * fs / 1000 * 1.01;
    }
    function _cut(s, w, fs, bold) {
        s = _clean(s);
        if (textW(s, fs, bold) <= w) return s;
        var a = Array.from ? Array.from(s) : s.split('');
        while (a.length && textW(a.join('').replace(/\s+$/, '') + '\u2026', fs, bold) > w) a.pop();
        var t = a.join(''), k = /\S$/.test(t) && s.charAt(t.length) !== ' ' ? t.lastIndexOf(' ') : -1;           // at a word, when that keeps most of it
        if (k > t.length * 0.4) t = t.slice(0, k);
        return t.replace(/[\s,;:(]+$/, '') + '\u2026';
    }
    // words onto lines of at most w px; a word longer than a line is broken; past max lines the last one ends with …
    function _wrap(s, w, fs, bold, max) {
        var words = _clean(s).split(' '), out = [], cur = '', i, x;
        if (words.length === 1 && words[0] === '') return [];
        for (i = 0; i < words.length; i++) {
            x = words[i];
            if (cur && textW(cur + ' ' + x, fs, bold) <= w) { cur += ' ' + x; continue; }
            if (cur) { out.push(cur); cur = ''; }
            while (textW(x, fs, bold) > w && x.length > 1) {
                var k = x.length - 1;
                while (k > 1 && textW(x.slice(0, k), fs, bold) > w) k--;
                if (/[\ud800-\udbff]$/.test(x.slice(0, k)) && k > 1) k--;
                out.push(x.slice(0, k)); x = x.slice(k);
            }
            cur = x;
        }
        if (cur) out.push(cur);
        if (max && out.length > max) out = out.slice(0, max - 1).concat([_cut(out.slice(max - 1).join(' '), w, fs, bold)]);
        return out;
    }
    // one text: x, y = baseline; o = {fs, b, fill, a:'e'|'m', w: the room it was fitted to}
    function _t(x, y, s, o) {
        o = o || {};
        var fs = Math.max(MIN_FONT, o.fs || FS);
        s = o.w ? _cut(s, o.w, fs, o.b) : _clean(s);
        if (!s) return '';
        return '<text x="' + n(x) + '" y="' + n(y) + '" font-size="' + n(fs) + '" fill="' + (o.fill || INK) + '"' + (o.b ? ' font-weight="700"' : '') + (o.a ? ' text-anchor="' + (o.a === 'e' ? 'end' : 'middle') + '"' : '') +
            ' data-w="' + n(o.w || textW(s, fs, o.b)) + '">' + _esc(s) + '</text>';
    }
    function _box(x, y, w, h, fill, stroke, sw) { return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" fill="' + (fill || 'none') + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || 0.8) + '"' : '') + '/>'; }
    function _ln(x1, y1, x2, y2, col, sw) { return '<line x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) + '" stroke="' + (col || RULE) + '" stroke-width="' + (sw || 0.7) + '"/>'; }
    // a picture made by the drawing files, placed at x, y; win = the part of it shown (y0, height) in its own px
    function _embed(svg, x, y, w, h, vw, vh, win) {
        var y0 = win ? win.y0 : 0, hh = win ? win.h : vh;
        return svg.replace(/^<svg\b([^>]*)>/, function (all, at) {
            at = at.replace(/\s(?:width|height|viewBox|x|y|preserveAspectRatio)="[^"]*"/g, '');
            return '<svg' + at + ' x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" viewBox="0 ' + n(y0) + ' ' + n(vw) + ' ' + n(hh) + '">';
        });
    }

    // ── the other files, at call time ───────────────────────────────────────────────────────────────────────
    function _S() { var s = G.WTS_schem; return (s && typeof s.depths === 'function') ? s : null; }
    function _D() { var d = G.WTS_schem_draw; return (d && typeof d.svg === 'function') ? d : null; }
    function _try(fn, dflt) { try { var v = fn(); return v == null ? dflt : v; } catch (e) { return dflt; } }

    // ── values in the display units ─────────────────────────────────────────────────────────────────────────
    function _kit(M, ctx, F) {
        var S = _S(), tv = (ctx && typeof ctx.tvdAt === 'function') ? ctx.tvdAt : null;
        var K = { M: M, ctx: ctx, F: F, S: S, codes: _try(function () { return S.codes(M); }, {}), D: S.depths(M, ctx), lu: F.lab('length', 'ft'), su: F.lab('lengthSmall', 'in'), hasTvd: !!tv };
        K.d = function (v) { return _fin(v) ? F.fmt(F.dv(v, 'length'), 2, 2) : ''; };
        K.tvd = function (md) { var v = (tv && _fin(md)) ? _try(function () { return tv(md); }, NaN) : NaN; return _fin(v) ? K.d(v) : ''; };
        K.dia = function (v) { return _fin(v) ? (F.metric() ? F.fmt(F.dv(v, 'lengthSmall'), 1, 1) : F.fmt(v, 0, 3)) : ''; };
        K.q = function (v, cat, imp, dp) { return _fin(v) ? F.fmt(F.dv(v, cat), 0, dp == null ? 1 : dp) + ' ' + F.lab(cat, imp) : ''; };
        K.wt = function (v) { return _fin(v) ? F.fmt(F.dv(v, 'linearMass'), 0, 2) + ' ' + F.lab('linearMass', 'lb/ft') : ''; };
        K.cnt = function (v) { return F.fmt(v, 0, 0); };
        K.spec = function (p) { return [_fin(p.od_in) ? F.sizeName(p.od_in) : '', K.wt(p.wt_ppf), p.grade || '', p.conn || ''].filter(Boolean).join(' '); };
        K.pipe = function (r, s) { var i = _try(function () { return S.kindInfo(r.kind, s.role); }, null); return !!(i && i.pipe); };
        K.row = function (id) { var f = id ? _try(function () { return S.find(M, id); }, null) : null; return (f && f.type === 'row') ? f.obj : null; };
        K.rowName = function (id) { var r = K.row(id); return r ? ((K.codes[id] && !K.pipe(r, {})) ? K.codes[id] + ' ' : '') + r.name : ''; };
        return K;
    }

    // ── tables. A block: {id, title, cols, rows, snake, unit(w) …}; layout(w) → heights and draw functions ──
    // col = {t: heading, u: unit line, al:'r', flex:true, min, drop: order (1 goes first), as: text before the value on the second line}
    // row = {c:[texts], sub: text of the second line, b: bold, warn}
    function _table(id, title, cols, rows, o) {
        o = o || {};
        return {
            id: id, title: title, n: rows.length, snake: o.snake || 1,
            layout: function (w) {
                var keep = cols.map(function (c, i) { return i; }), widths, k = this.snake, cw = k > 1 ? (w - (k - 1) * COL_GAP) / k : w;
                // a column that is empty in every row is not shown
                keep = keep.filter(function (i) { return cols[i].flex || cols[i].keep || rows.some(function (r) { return r.c[i] !== '' && r.c[i] != null; }); });
                var need = {}; cols.forEach(function (c, i) {
                    var m = Math.max(textW(c.t, SFS, true), c.u ? textW('(' + c.u + ')', SFS, false) : 0);
                    if (!c.flex) rows.forEach(function (r) { m = Math.max(m, textW(_clean(r.c[i]), FS, r.b)); });
                    need[i] = c.flex ? (c.min || 90) : Math.min(m, c.max || 170) + 9;
                });
                function sum() { return keep.reduce(function (a, i) { return a + need[i]; }, 0); }
                var order = keep.filter(function (i) { return cols[i].drop; }).sort(function (a, b) { return cols[a].drop - cols[b].drop; }), gone = [];
                while (sum() > cw && order.length) { var g = order.shift(); gone.push(g); keep = keep.filter(function (i) { return i !== g; }); }
                var over = sum(), flexN = keep.filter(function (i) { return cols[i].flex; }).length, spare = Math.max(0, cw - over), squeeze = over > cw ? cw / over : 1;
                widths = keep.map(function (i) { return need[i] * squeeze + (cols[i].flex ? spare / flexN : (flexN ? 0 : spare / keep.length)); });
                if (flexN && cw > 760) {                                              // on a wide sheet the numbers are not all pressed to the right
                    var part = spare * 0.45 / Math.max(1, keep.length - flexN);
                    widths = keep.map(function (i) { return need[i] * squeeze + (cols[i].flex ? spare * 0.55 / flexN : part); });
                    if (keep.length === flexN) widths = keep.map(function (i) { return need[i] * squeeze + spare / flexN; });
                }
                gone.sort(function (a, b) { return a - b; });
                var headH = cols.some(function (c, i) { return c.u && keep.indexOf(i) !== -1; }) ? 23 : 14;
                var units = rows.map(function (r) {
                    var cells = keep.map(function (i, j) { return cols[i].flex || textW(_clean(r.c[i]), FS, r.b) > widths[j] - 7 ? _wrap(r.c[i], widths[j] - 7, FS, r.b, 3) : [_clean(r.c[i])]; });
                    var sub = [r.sub || ''].concat(gone.map(function (i) { return (r.c[i] === '' || r.c[i] == null) ? '' : (cols[i].as ? cols[i].as + ' ' : '') + r.c[i] + (cols[i].u ? ' ' + cols[i].u : ''); })).filter(Boolean).join(' \u00b7 ');
                    var fx = 0; for (var fj = 0; fj < keep.length && !cols[keep[fj]].flex; fj++) fx += widths[fj];
                    if (fx > cw * 0.4) fx = 9;                                                 // the second line starts under the item's name
                    var lines = Math.max.apply(null, cells.map(function (c) { return c.length; }).concat([1])), subs = sub ? _wrap(sub, cw - fx - 8, SFS, false, 3) : [];
                    return { h: lines * LH + subs.length * SLH + ROW_PAD,
                        draw: function (x, y) {
                            var out = '', xx = x;
                            cells.forEach(function (c, j) {
                                var right = cols[keep[j]].al === 'r';
                                c.forEach(function (ln, q) { out += _t(right ? xx + widths[j] - 4 : xx + 3, y + 9.5 + q * LH, ln, { b: r.b, a: right ? 'e' : '', w: widths[j] - 5, fill: r.warn ? WARN : INK }); });
                                xx += widths[j];
                            });
                            subs.forEach(function (ln, q) { out += _t(x + fx + 3, y + lines * LH + 7.5 + q * SLH, ln, { fs: SFS, fill: DIM, w: cw - fx - 4 }); });
                            return out + _ln(x, y + this.h, x + cw, y + this.h, '#dfe3e8', 0.5);
                        } };
                });
                return { headH: headH, colW: cw, units: units, head: function (x, y) {
                    var out = _box(x, y, cw, headH, HEAD), xx = x;
                    keep.forEach(function (i, j) {
                        var c = cols[i], right = c.al === 'r', tx = right ? xx + widths[j] - 4 : xx + 3;
                        out += _t(tx, y + 9.5, c.t, { fs: SFS, b: true, a: right ? 'e' : '', w: widths[j] - 4 });
                        if (c.u) out += _t(tx, y + 19, '(' + c.u + ')', { fs: SFS, a: right ? 'e' : '', fill: DIM, w: widths[j] - 4 });
                        xx += widths[j];
                    });
                    return out + _ln(x, y + headH, x + cw, y + headH, '#8a929b', 0.8);
                } };
            }
        };
    }
    // pairs of a name and a value in two or more columns
    function _pairs(id, title, list) {
        list = list.filter(function (p) { return p[1] !== '' && p[1] != null; });
        return { id: id, title: title, n: list.length ? 1 : 0, snake: 1, whole: true, layout: function (w) {
            var k = w >= 820 ? 4 : (w >= 620 ? 3 : 2), cw = w / k, r = Math.ceil(list.length / k), rh = 13;
            return { headH: 0, colW: w, head: function () { return ''; }, units: [{ h: r * rh + 4, draw: function (x, y) {
                return _ln(x, y, x + w, y, '#8a929b', 0.8) + list.map(function (p, i) {
                    var cx = x + Math.floor(i / r) * cw, cy = y + 10.5 + (i % r) * rh, vw = Math.min(textW(_clean(p[1]), FS, true), (cw - 14) * 0.62);
                    return _t(cx + 3, cy, p[0], { fs: textW(p[0], FS, false) > cw - 18 - vw ? SFS : FS, fill: DIM, w: cw - 16 - vw }) + _t(cx + cw - 9, cy, p[1], { b: true, a: 'e', w: vw + 1 });
                }).join('');
            } }] };
        } };
    }
    // paragraphs: [{t: text, b, warn, n: number shown in front}]
    function _paras(id, title, list) {
        return { id: id, title: title, n: list.length, snake: 1, layout: function (w) {
            return { headH: 0, colW: w, head: function () { return ''; }, units: list.map(function (p) {
                var ind = p.n ? 18 : 3, L = _wrap(p.t, w - ind - 6, FS, p.b, 8);
                return { h: L.length * LH + 3, draw: function (x, y) {
                    return (p.n ? _t(x + 3, y + 9.5, p.n, { fill: DIM }) : '') + L.map(function (ln, q) { return _t(x + ind, y + 9.5 + q * LH, ln, { b: p.b, fill: p.warn ? WARN : INK, w: w - ind - 3 }); }).join('');
                } };
            }) };
        } };
    }

    var LINE_KIND = { hyd: 'Hydraulic', elec: 'Electric', fibre: 'Fibre-optic', chem: 'Chemical' };
    var PLUG_KIND = { bridge: 'Bridge plug', cement: 'Cement plug', retainer: 'Cement retainer', sand: 'Sand fill', pbtd: 'Plug-back depth', fish: 'Fish' };
    var PERF_ST = { open: 'Open', squeezed: 'Squeezed', planned: 'Planned' };

    // the pieces of a pipe string by weight and grade: "9-5/8" 47 lb/ft L80 to 5,000.00 ft"
    function _sections(K, s) {
        var d = K.D.byString[s.id], out = [], S = K.S;
        s.rows.forEach(function (r, i) {
            if (!K.pipe(r, s)) return;
            var t = K.spec(r), last = out[out.length - 1];
            if (last && last.t === t) last.bot = d.rows[i].bot; else out.push({ t: t, bot: d.rows[i].bot });
        });
        return S && out.length > 1 ? out.map(function (x) { return x.t + ' to ' + K.F.depth(x.bot); }).join('; ') : '';
    }
    function _blocks(K, o) {
        var M = K.M, F = K.F, S = K.S, P = o.parts, out = [], st = _try(function () { return S.stats(M, K.ctx); }, {}), lu = K.lu, su = K.su;
        // well data
        var pb = _arr(M.plugs).filter(function (p) { return p.kind === 'pbtd'; })[0], inc = null, path = K.ctx && K.ctx.path;
        if (path && _arr(path.stations).length) path.stations.forEach(function (md) { var a = _try(function () { return path.at(md); }, null); if (a && _fin(a.inc)) inc = Math.max(inc == null ? 0 : inc, a.inc); });
        var open = _arr(M.perfs), dv = function (v) { return _fin(v) ? F.depth(v) : ''; }, dt = function (v) { var t = K.tvd(v); return t ? t + ' ' + lu : ''; };
        var lo = _try(function () { return S.leftOut(M); }, {}), part = function (t, n) { return t && n ? t + ' (' + K.cnt(n) + (n === 1 ? ' row' : ' rows') + ' left out)' : t; };
        // with a string inside the tubing: the bottom and the bore are the tubing's, and the smallest ID names its string (plan section 19.10)
        var nested = M.strings.some(function (s) { return !!s.in; }), tubB = st.stringBot, minS = '';
        if (nested) { tubB = null; M.strings.forEach(function (s) { if (s.role === 'tubing' && !s.in && s.rows.length && (tubB === null || K.D.byString[s.id].bot > tubB)) tubB = K.D.byString[s.id].bot; if (st.minId && s.rows.some(function (r) { return r.id === st.minId.rowId; })) minS = ' (' + s.name + ')'; }); }
        var sm = G.WTS_schem_io && typeof G.WTS_schem_io.smallestId === 'function' ? G.WTS_schem_io.smallestId(M, K.ctx, F) : { t: st.minId && _fin(st.minId.in) ? F.dia(st.minId.in) : '', t2: '', note: '' };
        out.push(_pairs('data', 'Well data', [
            ['Depth reference', M.ref.datum + (M.ref.name ? ' ' + M.ref.name : '')],
            ['Reference elevation', _fin(M.ref.elev_ft) ? F.len(M.ref.elev_ft) : 'not entered'],
            [M.ref.offshore ? 'Seabed level' : 'Ground level', _fin(M.ref.gl_ft) ? F.len(M.ref.gl_ft) : ''], ['Water depth', _fin(M.ref.water_ft) ? F.len(M.ref.water_ft) : ''],
            ['Total depth', dv(st.td)], ['Total depth, TVD', dt(st.td)], ['Plug-back depth', pb ? dv(pb.top_ft) : ''], ['Deepest casing shoe', dv(st.deepestShoe)], ['Deepest shoe, TVD', dt(st.deepestShoe)], [nested ? 'Tubing bottom' : 'Inner string bottom', dv(tubB)], [nested ? 'Tubing bottom, TVD' : 'Inner string bottom, TVD', dt(tubB)],
            ['Top perforation', open.length ? dv(Math.min.apply(null, open.map(function (p) { return p.top_ft; }))) : ''], ['Bottom perforation', open.length ? dv(Math.max.apply(null, open.map(function (p) { return p.bot_ft; }))) : ''],
            ['Smallest entered ID' + (lo.noId ? ' (' + K.cnt(lo.noId) + ' blank)' : ''), sm.t ? sm.t + minS : ''], ['Smallest ID without the injection string', sm.t2], ['Largest inclination', _fin(inc) ? F.fmt(inc, 1, 1) + '\u00b0' : ''],
            [nested ? 'Tubing bore volume \u2248' : 'String volume \u2248', part(K.q(st.capTbg_bbl, 'volume', 'bbl'), lo.id)], ['Annulus volume \u2248' + (lo.noOd ? ' (' + K.cnt(lo.noOd) + ' OD blank)' : ''), K.q(st.capAnn_bbl, 'volume', 'bbl')], [nested ? 'All strings in air \u2248' : 'String weight in air \u2248', st.wtAir_lb > 0 ? part(K.q(st.wtAir_lb, 'mass', 'lb', 0), lo.wt) : '']
        ]));
        var tubing = M.strings.filter(function (s) { return s.role === 'tubing' && s.rows.length; }), casing = M.strings.filter(function (s) { return s.role === 'casing' && s.rows.length; });
        if (nested && G.WTS_schem_io && typeof G.WTS_schem_io.innerRows === 'function') tubing.forEach(function (s) {
            var t = s.in ? G.WTS_schem_io.innerRows(M, s.id, K.ctx, { fmt: F }) : null;
            if (!t) return;
            out.push(_table('inside-' + s.id, t.title, [{ t: 'Item', flex: true, min: 150 }, { t: 'Value', flex: true, min: 150 }], t.rows.map(function (r) { return { c: [r.k, r.t] }; }).concat([{ c: [t.notes[t.notes.length - 1], ''] }])));
        });
        if (P.rows) tubing.forEach(function (s) {
            var dia = s.inject ? function (v) { return _fin(v) ? F.fmt(F.dv(v, 'lengthSmall'), 0, 3) : ''; } : K.dia;      // a small line needs three decimals in mm
            var rows = S.tally(M, s.id, { joints: false }).map(function (r) {
                var x = K.row(r.id) || {}, pipe = K.pipe(x, s), more = [_fin(x.rating_psi) ? K.q(x.rating_psi, 'pressure', 'psi', 0) : '', _fin(x.sealBore_in) ? 'seal bore ' + F.dia(x.sealBore_in) : '', x.state || '', x.note || ''].filter(Boolean).join(' \u00b7 ');
                return { c: [String(r.n), pipe ? '' : (K.codes[r.id] || ''), r.name, pipe ? K.spec(x) : [x.grade, x.conn, x.material].filter(Boolean).join(' '), pipe ? (r.jointsText || '') : '', dia(r.od), dia(r.id_in), (r.lenNom ? '\u2248 ' : '') + K.d(r.len), K.d(r.top), K.d(r.bot), K.tvd(r.top)], sub: more };
            });
            out.push(_table('tally-' + s.id, 'String tally \u2014 ' + s.name + (s.in ? ', ' + (s.inject && !/injection string/i.test(s.name) ? 'injection string ' : '') + 'inside ' + (M.strings.filter(function (h) { return h.id === s.in; })[0] || {}).name : ''), [{ t: 'No.', al: 'r' }, { t: 'Code' }, { t: 'Item', flex: true, min: 105 }, { t: 'Specification', drop: 2, max: 210 }, { t: 'Joints', al: 'r', drop: 1 },
                { t: 'OD', u: su, al: 'r', keep: true }, { t: 'ID', u: su, al: 'r', keep: true }, { t: 'Length', u: lu, al: 'r' }, { t: 'Top MD', u: lu, al: 'r' }, { t: 'Bottom MD', u: lu, al: 'r' }, { t: 'Top TVD', u: lu, al: 'r', drop: 3, as: 'TVD' }], rows));
        });
        var hole = M.openHole && S.openHoleShown(M);
        if (P.casing && (casing.length || hole)) {
            var cr = casing.map(function (s) {
                var d = K.D.byString[s.id], p = S.mainPipe(s), tools = s.rows.map(function (r, i) { return K.pipe(r, s) ? '' : r.name + ' at ' + F.depth(d.rows[i].top); }).filter(Boolean);
                var sub = [_sections(K, s), tools.length ? tools.slice(0, 6).join(', ') + (tools.length > 6 ? ' and ' + K.cnt(tools.length - 6) + ' more' : '') : ''].filter(Boolean).join('. ');
                return { c: [s.name, _fin(p.od_in) ? F.sizeName(p.od_in) : '', _fin(p.wt_ppf) ? F.fmt(F.dv(p.wt_ppf, 'linearMass'), 0, 2) : '', p.grade || '', p.conn || '', K.dia(p.id_in), _fin(s.hole_in) ? F.sizeName(s.hole_in) : '', K.d(d.top), K.d(d.bot), K.tvd(d.bot), K.d(s.toc_ft)], sub: sub };
            });
            if (hole) { cr.push({ c: ['Open hole', '', '', '', '', '', F.sizeName(M.openHole.dia_in), K.d(_try(function () { return S.openHoleTop(M); }, null)), K.d(M.openHole.td_ft), K.tvd(M.openHole.td_ft), ''] }); }
            out.push(_table('programme', 'Casing programme', [{ t: 'String', flex: true, min: 88 }, { t: 'Size' }, { t: 'Weight', u: F.lab('linearMass', 'lb/ft'), al: 'r' }, { t: 'Grade' }, { t: 'Connection', drop: 1 }, { t: 'ID', u: su, al: 'r', drop: 3, as: 'ID' }, { t: 'Hole' },
                { t: 'Top MD', u: lu, al: 'r' }, { t: 'Shoe MD', u: lu, al: 'r' }, { t: 'Shoe TVD', u: lu, al: 'r', drop: 2, as: 'shoe TVD' }, { t: 'Cement top', u: lu, al: 'r' }], cr));
        }
        if (P.lines && _arr(M.lines).length) {
            var pr = _try(function () { return S.protectors(M); }, null), lr = M.lines.map(function (l) {
                var p = _try(function () { return S.linePath(M, l.id); }, null) || {}, mine = pr ? _arr(pr.lines).filter(function (x) { return x.id === l.id; })[0] : null, s = M.strings.filter(function (x) { return x.id === l.sid; })[0];
                var feed = _arr(p.rows).map(function (id) { var r = K.row(id); if (!r) return ''; var miss = _arr(p.feed).indexOf(id) !== -1; return (miss || r.pen) ? (K.codes[id] || r.name) + ': ' + (r.pen ? r.pen : 'not entered') : ''; }).filter(Boolean);
                // size and valve setting of the line (release 6.1), and where a line on a hung string starts
                var more = typeof S.sizeText !== 'function' ? '' : [S.sizeText(l, F), S.sizeText(l, F) && p.hung && typeof S.hungText === 'function' ? S.hungText(M, p, F) : ''].filter(Boolean).join('; ');
                return { sub: more, c: [l.name || LINE_KIND[l.kind] || 'Line', LINE_KIND[l.kind] || '', s ? s.name : '', l.side === 'R' ? 'Right' : 'Left', K.rowName(l.toRow) || DASH, K.d(p.len_ft), feed.join(', ') || 'none passed', mine ? K.cnt((mine.cross || 0) + (mine.mid || 0)) : '', K.cnt(l.ch || 1)] };
            });
            if (pr && pr.total > 0) lr.push({ b: true, c: ['Protectors in all', '', '', '', '', '', '', K.cnt(pr.total), ''], sub: K.cnt(pr.cross) + ' across couplings, ' + K.cnt(pr.mid) + ' at mid-joint (counted once where lines share one; a screening count)' });
            out.push(_table('lines', 'Lines and cables', [{ t: 'Line', flex: true, min: 80 }, { t: 'Type', drop: 2 }, { t: 'On string', drop: 1 }, { t: 'Side' }, { t: 'Ends at', max: 130 }, { t: 'Length', u: lu, al: 'r' }, { t: 'Feed-through', max: 120, drop: 4, as: 'feed-through' }, { t: 'Protectors', al: 'r' }, { t: 'Channels', al: 'r', drop: 3, as: 'channels' }], lr));
        }
        if (open.length) {
            var pn = _try(function () { return S.perfNames(M); }, {}), pm = F.metric();
            out.push(_table('perfs', 'Perforations', [{ t: 'Interval', flex: true, min: 80 }, { t: 'Top MD', u: lu, al: 'r' }, { t: 'Bottom MD', u: lu, al: 'r' }, { t: 'Length', u: lu, al: 'r' }, { t: 'Top TVD', u: lu, al: 'r', drop: 1, as: 'TVD' }, { t: pm ? 'Shots per m' : 'Shots per ft', al: 'r' }, { t: 'Phasing', u: '\u00b0', al: 'r' }, { t: 'Status' }],
                open.slice().sort(function (a, b) { return a.top_ft - b.top_ft; }).map(function (p) { return { c: [[pn[p.id] || '', p.name || ''].filter(Boolean).join(' '), K.d(p.top_ft), K.d(p.bot_ft), K.d(p.bot_ft - p.top_ft), K.tvd(p.top_ft), _fin(p.spf) ? F.fmt(pm ? p.spf / 0.3048 : p.spf, 0, 1) : '', _fin(p.phase) ? F.fmt(p.phase, 0, 0) : '', PERF_ST[p.status] || ''] }; })));
        }
        if (_arr(M.plugs).length) out.push(_table('plugs', 'Plugs and plug-back depth', [{ t: 'Item', flex: true, min: 90 }, { t: 'Kind' }, { t: 'Top MD', u: lu, al: 'r' }, { t: 'Bottom MD', u: lu, al: 'r' }, { t: 'Top TVD', u: lu, al: 'r', drop: 1, as: 'TVD' }],
            M.plugs.slice().sort(function (a, b) { return a.top_ft - b.top_ft; }).map(function (p) { return { c: [p.name || PLUG_KIND[p.kind] || 'Plug', PLUG_KIND[p.kind] || '', K.d(p.top_ft), K.d(p.bot_ft), K.tvd(p.top_ft)], sub: p.note || '' }; })));
        if (_arr(M.marks).length) out.push(_table('marks', 'Reference depths', [{ t: 'Name', flex: true, min: 90 }, { t: 'MD', u: lu, al: 'r' }, { t: 'TVD', u: lu, al: 'r' }],
            M.marks.slice().sort(function (a, b) { return a.md_ft - b.md_ft; }).map(function (p) { return { c: [p.name || 'Mark', K.d(p.md_ft), K.tvd(p.md_ft)] }; })));
        if (P.rock && _arr(M.forms).length) out.push(_table('forms', 'Formations', [{ t: 'Formation', flex: true, min: 90 }, { t: 'Rock' }, { t: 'Top MD', u: lu, al: 'r' }, { t: 'Base MD', u: lu, al: 'r' }, { t: 'Top TVD', u: lu, al: 'r', drop: 1, as: 'TVD' }],
            M.forms.map(function (f) { var L = G.WTS_schem_lib, R = L && L.ROCKS, e = null; if (Array.isArray(R)) e = R.filter(function (x) { return x && x.key === f.rock; })[0]; else if (_isObj(R) && _own(R, f.rock)) e = R[f.rock]; return { c: [f.name || 'Formation', f.rock ? ((e && e.name) || f.rock) : '', K.d(f.top_ft), K.d(f.bot_ft), K.tvd(f.top_ft)] }; })));
        // the legend of rock patterns, lines, perforations and barriers
        if (P.rock || P.lines) {
            var LM = Object.assign({}, M, { forms: P.rock ? M.forms : [], lines: P.lines ? M.lines : [] }), D = _D(), has = D && typeof D.legend === 'function' ? _try(function () { return D.legend(LM, { theme: 'paper', width: 300, uid: o.uid + 'lx-' }); }, null) : null;
            if (has && (has.rocks.length || has.lines.length || has.perfs.length || has.barriers || has.inside)) out.push({ id: 'legend', title: 'Legend', n: 1, snake: 1, layout: function (w) {
                var L = D.legend(LM, { theme: 'paper', width: Math.min(w, 700), uid: o.uid + 'lg-' });
                return { headH: 0, colW: w, head: function () { return ''; }, units: [{ h: L.height + 2, draw: function (x, y) { return _embed(L.svg, x, y, L.width, L.height, L.width, L.height); } }] };
            } });
        }
        if (_arr(M.revs).length > 3) out.push(_table('revs', 'Revisions', [{ t: 'Rev' }, { t: 'Date' }, { t: 'Status' }, { t: 'Description', flex: true, min: 100 }, { t: 'By' }], M.revs.slice().reverse().map(function (r) { return { c: [r.rev, r.date || '', r.status || '', r.desc || '', r.by || ''] }; })));
        // notes and open checks
        var ch = _try(function () { return S.checks(M, K.ctx, { fmt: F, ignored: true }); }, null), nominal = 0, openCh = [], ig = 0;
        _arr(ch).forEach(function (c) { if (c.ignored) { if (c.sev !== 'note') ig++; return; } if (c.code === 'LEN_NOMINAL') nominal++; if (c.sev !== 'note') openCh.push(c); });
        var ignT = ig ? ' ' + ignText(ig, K.cnt) : '';
        if (P.notes) {
            var nl = _arr(M.doc.notes).map(function (t, i) { return { t: t, n: String(i + 1) + '.' }; });
            if (sm.note) nl.push({ t: sm.note });
            if (nominal) nl.push({ t: nominal === 1 ? 'One tool length is a placeholder until the real length is entered; the depths below it follow it.' : K.cnt(nominal) + ' tool lengths are placeholders (marked \u2248) until the real lengths are entered; the depths below them follow them.' });
            if (path && path.kind === 'mc') {
                var src = { typed: 'typed in', pasted: 'pasted', wellperf: 'taken from the Well Performance model' }[M.survey && M.survey.source] || 'entered';
                nl.push({ t: 'True vertical depth by minimum curvature from ' + K.cnt(_arr(M.survey && M.survey.rows).length) + ' survey stations, ' + src + '.' + _arr(path.warnings).slice(0, 3).map(function (w) { var t = typeof w === 'string' ? w : (w && (w.text || w.msg)); return t ? ' ' + t : ''; }).join('') });
            } else if (!K.hasTvd) nl.push({ t: 'No survey is entered: the well is drawn vertical and no true vertical depth is given.' });
            nl.push({ t: 'Diameters, tools and shortened intervals of the simple view are not to scale. Values marked \u2248 and all weights, volumes, fits and protector counts are screening values, not a design check.' });
            // nothing open: one line here instead of a block of its own (review desktop-11)
            if (P.checks && ch !== null && !openCh.length) nl.push({ t: 'Open checks: none.' + ignT });
            out.push(_paras('notes', 'Notes', nl));
        }
        if (P.checks && !(P.notes && ch !== null && !openCh.length)) {
            var cl = ch === null ? [{ t: 'The checks could not be made.', warn: true }] : openCh.slice(0, MAX_CHECKS).map(function (c) { return { t: (c.sev === 'error' ? 'Error: ' : '') + c.text, n: '\u2022', warn: c.sev === 'error' }; });
            if (openCh.length > MAX_CHECKS) cl.push({ t: K.cnt(openCh.length - MAX_CHECKS) + ' more are open.' });
            if (ch !== null && !openCh.length) cl.push({ t: 'None open.' });
            if (ignT) cl.push({ t: ignT.trim() });
            out.push(_paras('checks', 'Open checks', cl));
        }
        // survey
        if (o.survey !== false && path && path.kind === 'mc' && M.survey && _arr(M.survey.rows).length) {
            var vis = _arr(M.survey.rows), many = vis.length > 24, sv = vis.map(function (r, i) {
                var a = _try(function () { return path.at(r.md_ft); }, null) || {};
                return { c: [String(i + 1), K.d(r.md_ft), F.fmt(r.inc_deg, 2, 2), _fin(r.azi_deg) ? F.fmt(r.azi_deg, 2, 2) : DASH, K.d(a.tvd), K.d(a.n), K.d(a.e)] };
            });
            out.push(_table('survey', 'Survey (minimum curvature)', [{ t: 'No.', al: 'r' }, { t: 'MD', u: lu, al: 'r' }, { t: 'Inclination', u: '\u00b0', al: 'r' }, { t: 'Azimuth', u: '\u00b0', al: 'r' }, { t: 'TVD', u: lu, al: 'r' }, { t: 'North', u: lu, al: 'r' }, { t: 'East', u: lu, al: 'r' }], sv, { snake: many ? 2 : 1 }));
        }
        return _pairUp(out.filter(function (b) { return b.n > 0; }));
    }

    // small tables share a line on a sheet wide enough for two: perforations beside plugs, formations beside the legend
    var SMALL = { perfs: 1, plugs: 1, marks: 1, forms: 1, legend: 1 };
    function _pairUp(list) {
        var out = [], hold = null;
        function flush() { if (hold) { out.push(hold); hold = null; } }
        list.forEach(function (b) {
            if (!_own(SMALL, b.id) || b.n > 12) { flush(); out.push(b); return; }
            if (!hold) { hold = b; return; }
            out.push(_duo(hold, b)); hold = null;
        });
        flush();
        return out;
    }
    function _duo(a, b) {
        return { id: a.id + '-' + b.id, title: '', n: 1, snake: 1, layout: function (w) {
            var side = w >= 600, cw = side ? (w - 2 * COL_GAP) / 2 : w;
            function one(t) { var L = t.layout(cw), h = 16 + L.headH; L.units.forEach(function (u) { h += u.h; }); return { h: h, draw: function (x, y) {
                var out = '<g data-part="block" data-block="' + _esc(t.id) + '">' + _t(x, y + 10, t.title, { fs: 10, b: true, w: cw }) + L.head(x, y + 16), yy = y + 16 + L.headH;
                L.units.forEach(function (u) { out += u.draw(x, yy); yy += u.h; });
                return out + '</g>';
            } }; }
            var A = one(a), B = one(b);
            return { headH: 0, colW: w, head: function () { return ''; }, units: [{ h: side ? Math.max(A.h, B.h) : A.h + COL_GAP + B.h, draw: function (x, y) { return A.draw(x, y) + (side ? B.draw(x + cw + 2 * COL_GAP, y) : B.draw(x, y + A.h + COL_GAP)); } }] };
        } };
    }

    // ── what changed since the last issued revision ─────────────────────────────────────────────────────────
    function _canon(v) { return JSON.stringify(v == null ? null : v, function (k, x) { if (!_isObj(x)) return x; var o = {}; Object.keys(x).sort().forEach(function (q) { o[q] = x[q]; }); return o; }); }
    var GROUPS = [['ref', 'ref', 'Depth reference'], ['openHole', 'hole', 'Open hole'], ['marks', 'mark', 'Reference depths'], ['surface', 'surface', 'Surface equipment'], ['doc', 'doc', 'Title block and notes'], ['ignore', 'ignore', 'Dismissed checks']];
    // the client and well details that differ from those the revision was issued with, as words ([] when it kept none)
    var CLIENT_SAY = { well: 'well', field: 'field', client: 'client', operator: 'operator', rig: 'rig', country: 'country', company: 'company', logo: 'logo' };
    function _clientDiff(was, now) {
        var S = _S(); if (!_isObj(was) || !S || typeof S.cleanClient !== 'function') return [];
        var b = S.cleanClient(_isObj(now) ? now : {});
        return Object.keys(CLIENT_SAY).filter(function (k) { return (was[k] || '') !== (b[k] || ''); }).map(function (k) { return CLIENT_SAY[k]; });
    }
    function changes(M, client) {
        var S = _S(), D = _try(function () { return S.rev.diff(M); }, null), out = { since: null, n: 0, items: [] };
        if (!D || !D.since) return out;                       // no revision, or none that keeps a snapshot
        out.since = D.since; out.items = _arr(D.items).slice();
        var snap = _arr(M.revs).filter(function (r) { return r.rev === D.since; }).pop(), O = _try(function () { return S.normalize(snap.snap).M; }, null), N = _try(function () { return S.normalize(M).M; }, null);
        if (O && N) GROUPS.forEach(function (g) {
            if (out.items.some(function (i) { return i.type === g[1]; })) return;
            var a = O[g[0]], b = N[g[0]], none = function (x) { return x == null || (Array.isArray(x) && !x.length); };
            if (g[0] === 'ignore') { a = _arr(a).slice().sort(); b = _arr(b).slice().sort(); }
            if (_canon(a) !== _canon(b)) out.items.push({ change: none(a) ? 'added' : (none(b) ? 'removed' : 'changed'), type: g[1], id: g[1], name: g[2], top_ft: null, bot_ft: null, was: g[0] === 'openHole' || g[0] === 'ref' ? a : undefined, now: g[0] === 'openHole' || g[0] === 'ref' ? b : undefined });
        });
        var cd = client === undefined || !snap ? [] : _clientDiff(snap.client, client);
        if (cd.length) out.items.push({ change: 'changed', type: 'client', id: 'client', name: cd.join(', '), top_ft: null, bot_ft: null });
        if (O && N) out.items = _readable(S, O, N, out.items);
        // the depth reference and the total depth first: every other depth is read against them. The rows of a string that was added or taken out are in its line
        var whole = {}; out.items.forEach(function (i) { if (i.type === 'string' && i.change !== 'changed') whole['$' + i.id] = i; });
        out.items = out.items.filter(function (i) { var w = i.type === 'row' ? whole['$' + i.sid] : null; if (w && w.change === i.change) { w.rows = (w.rows || 0) + 1; return false; } return true; });
        var first = function (i) { return i.now !== undefined || i.was !== undefined ? 0 : 1; }; out.items = out.items.filter(function (i) { return !first(i); }).concat(out.items.filter(first));
        out.n = out.items.length;
        return out;
    }
    // the list as it is read: a moved item carries the depth it had (was_ft; more = something else of it changed too), and a run of pipe that only made room for
    // the tools beside it is no line of its own (a run of another size, weight or grade is one)
    function _readable(S, O, N, items) {
        var DO = S.depths(O, null), DN = S.depths(N, null), PIPE_LEN = { id: 1, len_ft: 1, count: 1, lens_ft: 1 }, LIST = { perf: 'perfs', plug: 'plugs', form: 'forms' };
        function rows(M, D) { var m = {}; M.strings.forEach(function (s) { s.rows.forEach(function (r, k) { m['$' + r.id] = { r: r, s: s, d: D.byString[s.id].rows[k] }; }); }); return m; }
        function bare(x, skip) { var o = {}; Object.keys(x || {}).forEach(function (k) { if (!skip[k]) o[k] = x[k]; }); return _canon(o); }
        function specs(M, sid) { var m = {}; M.strings.forEach(function (s) { if (s.id === sid) s.rows.forEach(function (r) { if (S.kindInfo(r.kind, s.role).pipe) m[bare(r, PIPE_LEN)] = 1; }); }); return m; }
        var ro = rows(O, DO), rn = rows(N, DN), tools = {}, out = [];
        items.forEach(function (i) { var x = i.type === 'row' ? (rn['$' + i.id] || ro['$' + i.id]) : null; if (x && !S.kindInfo(x.r.kind, x.s.role).pipe) tools[x.s.id] = 1; if (i.type === 'string') tools[i.id] = 1; });
        items.forEach(function (i) {
            var a, b, x;
            if (i.type === 'row') {
                a = ro['$' + i.id]; b = rn['$' + i.id]; x = b || a;
                if (x && tools[x.s.id] && S.kindInfo(x.r.kind, x.s.role).pipe) { var k = bare(x.r, PIPE_LEN); if (specs(O, x.s.id)[k] && specs(N, x.s.id)[k]) return; }
                if (a && b && i.change === 'changed') { i = Object.assign({}, i); if (Math.abs(a.d.top - b.d.top) > 0.005) i.was_ft = a.d.top; i.more = bare(a.r, { id: 1 }) !== bare(b.r, { id: 1 }); }
            } else if (i.change === 'changed' && LIST[i.type]) {
                a = _arr(O[LIST[i.type]]).filter(function (y) { return y.id === i.id; })[0]; b = _arr(N[LIST[i.type]]).filter(function (y) { return y.id === i.id; })[0];
                if (a && b) { i = Object.assign({}, i); if (_fin(a.top_ft) && _fin(b.top_ft) && Math.abs(a.top_ft - b.top_ft) > 0.005) i.was_ft = a.top_ft; i.more = bare(a, { id: 1, top_ft: 1 }) !== bare(b, { id: 1, top_ft: 1 }); }
            } else if (i.change === 'changed' && i.type === 'string' && DO.byString[i.id] && DN.byString[i.id]) {
                a = DO.byString[i.id]; b = DN.byString[i.id]; i = Object.assign({}, i);
                if (Math.abs(a.top - b.top) > 0.005) i.was_ft = a.top; if (Math.abs(a.bot - b.bot) > 0.005) i.wasBot_ft = a.bot;
                var so = O.strings.filter(function (y) { return y.id === i.id; })[0], sn = N.strings.filter(function (y) { return y.id === i.id; })[0]; i.more = bare(so, { rows: 1, top_ft: 1 }) !== bare(sn, { rows: 1, top_ft: 1 });
            }
            if (i.type === 'line' && !i.name) {      // a line with a size or a valve setting (6.1) and no name of its own: its kind, size and end (review of 6.1, GUI61-7)
                var W = i.change === 'removed' ? O : N, l = _arr(W.lines).filter(function (y) { return y.id === i.id; })[0], lp = l && (_fin(l.od_in) || _fin(l.id_in) || _fin(l.set_psi)) && S.linePath ? S.linePath(W, l.id) : null;
                if (lp) i = Object.assign({}, i, { line: { kind: l.kind, od_in: _fin(l.od_in) ? l.od_in : null, end_ft: lp.end_ft } });
            }
            out.push(i);
        });
        return out;
    }
    // one item of the list in words: "Production packer moved from 7,510.00 ft to 7,505.00 ft"
    function changeText(i, F) {
        var dp = function (v) { return F.depth(v); }, nm = i.name && !CHANGE_BARE[i.type] ? i.name : '', T = CHANGE_TYPE[i.type] || i.type, cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); }, w = [];
        var a = i.was || {}, b = i.now || {}, el = function (r) { return (r.datum || 'RKB') + (_fin(r.elev_ft) ? ' at ' + F.len(r.elev_ft) + ' above sea level' : ''); };
        if (_fin(a.td_ft) && _fin(b.td_ft) && a.td_ft !== b.td_ft) return 'Total depth changed from ' + dp(a.td_ft) + ' to ' + dp(b.td_ft) + (a.dia_in !== b.dia_in ? ', and the hole size' : '');
        if (_fin(b.td_ft) && !_fin(a.td_ft)) return 'Added open hole to ' + dp(b.td_ft);
        if (_fin(a.td_ft) && !_fin(b.td_ft)) return 'Removed open hole (it ended at ' + dp(a.td_ft) + ')';
        if (a.datum && b.datum && el(a) !== el(b)) return 'Depth reference changed from ' + el(a) + ' to ' + el(b);
        if (i.type === 'string' && i.rows && _fin(i.top_ft) && _fin(i.bot_ft)) return cap(i.change) + ' ' + T + (nm ? ' ' + nm : '') + ', ' + dp(i.top_ft) + ' to ' + dp(i.bot_ft) + ', with ' + F.fmt(i.rows, 0, 0) + (i.rows === 1 ? ' row' : ' rows');
        if (i.change === 'changed') {
            if (_fin(i.was_ft)) w.push((i.type === 'string' ? 'top ' : '') + 'moved from ' + dp(i.was_ft) + ' to ' + dp(i.top_ft));
            if (_fin(i.wasBot_ft)) w.push('bottom moved from ' + dp(i.wasBot_ft) + ' to ' + dp(i.bot_ft));
            if (w.length) return cap(nm || T) + ' ' + w.join(', ') + (i.more ? ', and other details changed' : '');
        }
        if (i.line) return cap(i.change) + ' ' + (LINE_SAY[i.line.kind] || T) + (_fin(i.line.od_in) ? ' ' + F.sizeName(i.line.od_in) : '') + (_fin(i.line.end_ft) ? ' to ' + dp(i.line.end_ft) : '');
        return cap(i.change) + ' ' + T + (nm ? ' ' + nm : '') + (_fin(i.top_ft) ? ' at ' + dp(i.top_ft) : '');
    }
    var LINE_SAY = { hyd: 'hydraulic control line', elec: 'electric cable', fibre: 'fibre-optic line', chem: 'chemical injection line' };
    var CHANGE_TYPE = { string: 'string', row: 'row', perf: 'perforation', plug: 'plug', line: 'line', form: 'formation', survey: 'survey', ref: 'depth reference', hole: 'open hole', mark: 'reference depths', surface: 'surface equipment', doc: 'title block or notes', ignore: 'dismissed checks', client: 'client and well details:' };
    var CHANGE_BARE = { survey: 1, ref: 1, hole: 1, mark: 1, surface: 1, doc: 1, ignore: 1 };
    // the revision of the drawing in words, the one wording of the sheet, the results, the reports and the workbook → {rev, n, short, text}
    // the one wording for errors and warnings that were dismissed: the sheet, the page results and so every export
    function ignText(n, cnt) { return (cnt ? cnt(n) : String(n)) + (n === 1 ? ' check was' : ' checks were') + ' dismissed by the user and ' + (n === 1 ? 'is' : 'are') + ' not listed.'; }
    function revText(M, client) {
        var r = _arr(M && M.revs), last = r[r.length - 1] || null, n = last ? changes(M, client).n : 0;
        return { rev: last ? last.rev : null, n: n, short: last ? last.rev + (n ? ' + changes' : '') : 'Not issued', text: last ? last.rev + (n ? ' + changes, not issued' : '') : 'Not issued' };
    }

    // ── the drawings ────────────────────────────────────────────────────────────────────────────────────────
    // too tight to read: a label had to be left out, or half of the tools are drawn less than MIN_TOOL px high
    var MIN_TOOL = 9;
    function _hidden(M, ctx, o) {
        var L = _try(function () { return _D().layout(M, ctx, o); }, null), h;
        if (!L) return false;
        h = _arr(L.items).filter(function (i) { return i.type === 'row' && i.kind !== 'tubing' && i.kind !== 'casing' && i.kind !== 'liner'; }).map(function (i) { return i.y1 - i.y0; }).sort(function (a, b) { return a - b; });
        return _arr(L.labels).some(function (l) { return l.type === 'more'; }) || (h.length > 0 && h[h.length >> 1] < MIN_TOOL);
    }
    // The drawing puts its break marks on a shortened run at least 14 px high. On a busy well most runs are lower: those get a small mark on the
    // depth ruler, where the depths jump, so the picture says where it is shortened.
    var BREAK_MIN = 14, BREAK_GAP = 9;
    function rulerBreaks(r, M, ctx, o) {
        var x = _try(function () { return _D().layout(M, ctx, o).cols.ruler.x1 - 6; }, null), last = -1e9, s = '';
        if (!r || !r.map || !_fin(x)) return r ? r.svg : '';
        // on the inner side of the ruler, clear of its numbers
        _arr(r.map.breaks).forEach(function (b) {
            var y = (b.y0 + b.y1) / 2;
            if (!b.short || b.y1 - b.y0 >= BREAK_MIN || y - last < BREAK_GAP) return;
            last = y;
            s += '<path d="M' + n(x - 1) + ' ' + n(y + 1.7) + 'L' + n(x + 6) + ' ' + n(y - 1.8) + '" stroke="#ffffff" stroke-width="3.4" fill="none"/><path d="M' + n(x - 2) + ' ' + n(y + 3.7) + 'L' + n(x + 6) + ' ' + n(y - 0.3) + 'M' + n(x - 2) + ' ' + n(y + 0.3) + 'L' + n(x + 6) + ' ' + n(y - 3.7) + '" stroke="' + DIM + '" stroke-width="0.9" fill="none"/>';
        });
        return s ? r.svg.replace(/<\/svg>\s*$/, '<g data-break="ruler">' + s + '</g></svg>') : r.svg;
    }
    // with a string inside another one the well takes more width and the labels say more ("Velocity string 1.9\" in Short string"): the picture is laid out wider, until
    // the label column has LAB_MIN px, and set smaller by the same share, so no label ever passes the box. Other wells: as they were (plan 19.16 V)
    var LAB_MIN = 150, LAB_ZOOM = MIN_FONT / 9;            // the smallest text of the drawing is 9 px
    function _simple(M, ctx, w, h, base) {
        if (!_arr(M.strings).some(function (s) { return !!s['in']; })) return _simple1(M, ctx, w, h, base);
        var w1 = w, i, L, f, z;
        for (i = 0; i < 4; i++) {
            L = _try(function () { return _D().layout(M, ctx, Object.assign({}, base, { width: w1, height: h * w1 / w })); }, null);
            if (!L) break;
            z = Math.max(LAB_MIN - (L.cols.labels.x1 - L.cols.labels.x0), L.width - w1);
            if (!(z > 0.5) || w / w1 <= LAB_ZOOM) break;
            w1 = Math.min(Math.ceil(w1 + z), w / LAB_ZOOM);
        }
        if (L && L.width > w1) w1 = L.width;
        z = w / w1; f = _simple1(M, ctx, w1, h / z, base);
        f.scale *= z; f.z = z; f.w *= z; f.h *= z; f.full *= z;
        return f;
    }
    // the Simple view for a box of w × h: one picture, or several cut at row boundaries when labels would be left out
    function _simple1(M, ctx, w, h, base) {
        var D = _D(), parts = 1, r, o, mk = function (H) { return Object.assign({}, base, { width: w, height: H }); };
        for (parts = 1; parts <= MAX_PARTS; parts++) { o = mk(Math.floor(h * (parts === 1 ? 1 : parts * 0.9))); r = D.svg(M, ctx, o); if (r.height <= (parts === 1 ? h + 1 : parts * h) && !_hidden(M, ctx, o)) break; }
        if (parts > MAX_PARTS) { parts = Math.max(1, Math.ceil(r.height / (h * 0.9))); }
        if (parts === 1) return { w: r.width, h: Math.min(r.height, h), full: r.height, pieces: [{ y0: 0, h: r.height }], r: r, o: o, scale: r.height > h ? h / r.height : 1 };
        // boundaries in depth order, and the labels a cut should not go through
        var L = D.layout(M, ctx, o), ys = {}, S = _S(), DD = S.depths(M, ctx), boxes = _arr(L.labels).map(function (l) { return [l.y - 13, l.y + (l.text2 ? 17 : 5)]; }), bands = _arr(L.items).filter(function (i) { return i.type === 'row'; });
        DD.order.forEach(function (sid) { DD.byString[sid].rows.forEach(function (x) { ys[Math.round(r.map.yOf(x.top))] = x.top; ys[Math.round(r.map.yOf(x.bot))] = x.bot; }); });
        var cand = Object.keys(ys).map(Number).sort(function (a, b) { return a - b; }), pieces = [], y0 = 0, guard = 0, LAP = 16;
        while (y0 < r.height - 1 && guard++ < 60) {
            if (r.height - y0 <= h) { pieces.push({ y0: y0, h: r.height - y0, last: true }); break; }
            var best = null, bs = -1e9;
            cand.forEach(function (y) {
                if (y <= y0 + h * 0.35 || y > y0 + h - LAP) return;
                // prefer a deep cut, one that no label crosses and no other row of any string spans with its symbol
                var s = (y - y0) / h * 3 - (boxes.some(function (b) { return b[0] < y && b[1] > y; }) ? 0.6 : 0) - bands.filter(function (i) { return i.y0 < y - 1 && i.y1 > y + 1 && !(i.kind === 'casing' || i.kind === 'tubing'); }).length;
                if (s > bs) { bs = s; best = y; }
            });
            var cut = best === null ? y0 + h - LAP : best;
            pieces.push({ y0: y0, h: Math.min(h, cut + LAP - y0), cut: cut, md: best === null ? r.map.mdOf(cut) : ys[cut] });
            y0 = Math.max(y0 + 40, cut - LAP);
        }
        return { w: r.width, h: h, full: r.height, pieces: pieces, r: r, o: o, scale: 1 };
    }

    // ── frame, heading, title block ─────────────────────────────────────────────────────────────────────────
    function _frame(W, H) {
        var x0 = MARGIN, y0 = MARGIN, x1 = W - MARGIN, y1 = H - MARGIN, ix0 = x0 + ZONE, iy0 = y0 + ZONE, ix1 = x1 - ZONE, iy1 = y1 - ZONE, out = _box(0, 0, W, H, '#ffffff');
        out += _box(x0, y0, x1 - x0, y1 - y0, 'none', FRAME, 0.6) + _box(ix0, iy0, ix1 - ix0, iy1 - iy0, 'none', FRAME, 1.4);
        var nx = Math.max(2, 2 * Math.round((x1 - x0) / 380)), ny = Math.max(2, 2 * Math.round((y1 - y0) / 380)), i, a, b;
        for (i = 0; i < nx; i++) {
            a = x0 + (x1 - x0) * i / nx; b = x0 + (x1 - x0) * (i + 0.5) / nx;
            if (i) out += _ln(a, y0, a, iy0, FRAME, 0.6) + _ln(a, iy1, a, y1, FRAME, 0.6);
            out += _t(b, y0 + 11, String(i + 1), { fs: SFS, a: 'm', fill: DIM }) + _t(b, y1 - 4, String(i + 1), { fs: SFS, a: 'm', fill: DIM });
        }
        for (i = 0; i < ny; i++) {
            a = y0 + (y1 - y0) * i / ny; b = y0 + (y1 - y0) * (i + 0.5) / ny;
            if (i) out += _ln(x0, a, ix0, a, FRAME, 0.6) + _ln(ix1, a, x1, a, FRAME, 0.6);
            out += _t(x0 + ZONE / 2, b + 3, String.fromCharCode(65 + i), { fs: SFS, a: 'm', fill: DIM }) + _t(x1 - ZONE / 2, b + 3, String.fromCharCode(65 + i), { fs: SFS, a: 'm', fill: DIM });
        }
        return out;
    }
    function _cell(x, y, w, h, cap, val, o) {
        o = o || {};
        return _box(x, y, w, h, o.bg || 'none', FRAME, 0.6) + _t(x + 4, y + 8.6, cap, { fs: SFS, fill: DIM, w: w - 8 }) + _t(x + 4, y + h - 4.5, (val === '' || val == null) ? DASH : val, { fs: o.fs || 10, b: o.b !== false, w: w - 8, fill: o.fill });
    }
    function _info(K, o) {
        var M = K.M, c = _isObj(o.client) ? o.client : {}, revs = _arr(M.revs), last = revs[revs.length - 1] || null, diff = changes(M, c);
        // a revision older than the snapshots kept has nothing to compare with
        var pend = last ? diff.n : 0, ref = M.ref.datum + (M.ref.name ? ' (' + M.ref.name + ')' : '');
        return { well: _clean(c.well) || _clean(M.doc.title) || 'Well', c: c, title: _clean(M.doc.title), last: last, revs: revs, pend: pend, next: pend ? _try(function () { return K.S.rev.next(M); }, '') : '',
            rev: revText(M, c).short, status: pend && (!_clean(M.doc.status) || _clean(M.doc.status) === _clean(last.status)) ? 'Not issued' : _clean(M.doc.status) || (last ? last.status : 'Draft'), date: (last && last.date && !pend) ? last.date : _clean(o.date),
            conv: 'Depths are measured depths in ' + K.lu + ' from ' + ref + (_fin(M.ref.elev_ft) ? ', elevation ' + K.F.len(M.ref.elev_ft) : ', elevation not entered') + (K.hasTvd ? '. TVD = true vertical depth from the survey.' : '. No survey: drawn vertical.'), ref: ref };
    }
    // the maker's mark of every sheet, fixed: no option, no setting and nothing in a file takes it away. The logo is drawn as lines, so it is sharp at any size
    var MAKER = 'Generated by H2Oil Well Schematic Builder', LOGO_W = 942, LOGO_H = 717,
        LOGO = 'M41 522H96V604H186V522H240V735H186V646H96V735H41ZM727 506H782V735H727ZM830 506H886V692H983V735H830Z' +
            'M264 862L269 840L279 818L298 793L336 755L345 734L341 717L333 711L322 711L314 717L308 736L266 735L272 705L281 690L298 677L314 673L340 673L350 676L367 683L378 696L384 709L386 739L382 756L374 772L324 825L387 825L387 870L264 870Z' +
            'M534.5 153C554.5 192 704 476 704 573C704 677 628 762 534.5 762S365 677 365 573C365 476 514.5 192 534.5 153ZM534.5 457a132 132 0 1 0 0 264a132 132 0 1 0 0-264ZM534.5 508a81 81 0 1 0 0 162a81 81 0 1 0 0-162Z';
    function _logo(x, y, h, fill) {
        return '<svg x="' + n(x) + '" y="' + n(y) + '" width="' + n(h * LOGO_W / LOGO_H) + '" height="' + n(h) + '" viewBox="41 153 ' + LOGO_W + ' ' + LOGO_H + '"><path fill="' + (fill || INK) + '" fill-rule="evenodd" d="' + LOGO + '"/></svg>';
    }
    // the heading of a sheet (two lines at the left, in the 40 px above the drawing) and the maker's mark at the right. A long line gives way in size or runs over
    // two lines before it is cut
    function _heading(bx, bw, title, conv) {
        var y = MARGIN + ZONE, mw = Math.ceil(textW(MAKER, SFS, false)), w = bw - mw - 14, fs = 14, cf = 9, L;
        while (fs > 10 && textW(_clean(title), fs, true) > w) fs -= 0.5;
        L = _wrap(conv, w, 9, false, 9); if (L.length > 1) { cf = SFS; L = _wrap(conv, w, SFS, false, 2); }
        return _t(bx, y + (L.length > 1 ? 14 : 17), title, { fs: fs, b: true, w: w }) + L.map(function (t, i) { return _t(bx, y + (L.length > 1 ? 25 + i * 9.5 : 30), t, { fs: cf, fill: DIM, w: w }); }).join('') +
            '<g data-part="maker">' + _logo(bx + bw - 24 * LOGO_W / LOGO_H, y + 4, 24) + _t(bx + bw, y + 37, MAKER, { fs: SFS, a: 'e' }) + '</g>';
    }
    function _titleBlock(K, I, x, y, w, h, no, N, uid) {
        var M = K.M, c = I.c, rh = h / 5, rw = Math.round(Math.min(430, w * 0.36)), out = '', k, rx = x + rw, rest = w - rw;
        // revisions: the last three, and the changes that no revision holds yet
        var list = I.revs.slice(-3).reverse().map(function (r) { return [r.rev, r.date || '', [r.status, r.desc].filter(Boolean).join(': '), r.by || '']; });
        if (I.pend) list.unshift([I.next + '?', '', 'Pending: ' + K.cnt(I.pend) + (I.pend === 1 ? ' change' : ' changes') + ' since revision ' + I.last.rev + ', not issued', '']);
        if (!I.revs.length) list.push(['', '', 'No revision has been issued', '']);
        var cx = [x, x + 32, x + 96, x + rw - 52], cw = [32, 64, rw - 148, 52], lh = (h - 14) / 4;
        out += _box(x, y, rw, h, 'none', FRAME, 0.6) + _box(x, y, rw, 14, HEAD, FRAME, 0.6);
        ['Rev', 'Date', 'Status and description', 'By'].forEach(function (t, i) { out += _t(cx[i] + 4, y + 10, t, { fs: SFS, b: true, w: cw[i] - 6 }); });
        for (k = 1; k < 4; k++) out += _ln(cx[k], y, cx[k], y + h, FRAME, 0.4);
        for (k = 0; k < 4; k++) {
            if (k) out += _ln(x, y + 14 + k * lh, x + rw, y + 14 + k * lh, '#9aa2ab', 0.4);
            if (!list[k]) continue;
            var pendRow = I.pend && k === 0;
            list[k].forEach(function (t, i) {
                var L = i === 2 ? _wrap(t, cw[i] - 8, SFS, false, 2) : [t], top = y + 14 + k * lh + lh / 2 + 3 - (L.length - 1) * 4.6;
                L.forEach(function (ln, q) { out += _t(cx[i] + 4, top + q * 9.2, ln, { fs: i === 0 ? 9 : SFS, b: i === 0, w: cw[i] - 6, fill: pendRow ? WARN : INK }); });
            });
        }
        // title with the client logo
        var logo = (typeof c.logo === 'string' && /^data:image\/(?:png|jpe?g|gif|webp);base64,[A-Za-z0-9+\/=\s]+$/.test(c.logo)) ? c.logo.replace(/\s+/g, '') : '', lw = logo ? Math.min(100, rest * 0.22) : 0;
        out += _box(rx, y, rest, rh * 1.25, '#f6f8fa', FRAME, 0.6);
        if (logo) out += '<image x="' + n(rx + rest - lw - 4) + '" y="' + n(y + 3) + '" width="' + n(lw) + '" height="' + n(rh * 1.25 - 6) + '" preserveAspectRatio="xMaxYMid meet" href="' + logo + '"/>';
        out += _t(rx + 6, y + 13, I.title || I.well, { fs: 13, b: true, w: rest - lw - 14 }) + _t(rx + 6, y + 25, 'Well schematic', { fs: 9, fill: DIM, w: rest - lw - 14 });
        var y1 = y + rh * 1.25, r4 = (h - rh * 1.25) / 4;
        function row(i, cells) { var tot = cells.reduce(function (a, q) { return a + q[0]; }, 0), xx = rx; cells.forEach(function (q) { var ww = rest * q[0] / tot; out += _cell(xx, y1 + i * r4, ww, r4, q[1], q[2], q[3]); xx += ww; }); }
        row(0, [[1.3, 'Well', I.well], [1, 'Field', c.field], [1.1, 'Client', c.client]]);
        row(1, [[1.3, 'Operator', c.operator], [1, 'Rig', c.rig], [1.1, 'Country', c.country]]);
        row(2, [[1, 'Drawn by', M.doc.by], [1, 'Checked by', M.doc.chk], [1, 'Approved by', M.doc.app], [0.9, 'Date', I.date]]);
        row(3, [[1.25, 'Drawing number', M.doc.no], [0.95, 'Revision', I.rev, { fill: I.pend ? WARN : INK }], [0.9, 'Status', I.status], [0.95, 'Depths', K.lu + ' MD, ' + M.ref.datum], [0.6, 'Sheet', no + ' of ' + N]]);
        return '<g data-part="titleblock">' + out + _box(x, y, w, h, 'none', FRAME, 1.2) + '</g>';
    }

    // ── build ───────────────────────────────────────────────────────────────────────────────────────────────
    function build(M, ctx, o) {
        o = Object.assign({}, _isObj(o) ? o : {});
        var S = _S(), D = _D(), F = o.fmt || G.WTS_schem_fmt;
        if (!S || !D || !F) return { ok: false, text: 'The drawing files are not loaded.' };
        if (!_isObj(M) || !Array.isArray(M.strings) || !(M.strings.length || M.openHole)) return { ok: false, text: 'There is no schematic to put on a sheet yet.' };
        ROW_PAD = o.tight === true ? 2 : 4;
        var ms = _isObj(M.sheet) ? M.sheet : {}, key = _own(PAPERS, o.paper) ? o.paper : (_own(PAPERS, ms.paper) ? ms.paper : 'A4'), land = typeof o.land === 'boolean' ? o.land : ms.land === true;
        var mp = Object.assign({}, _isObj(ms.parts) ? ms.parts : {}, _isObj(o.parts) ? o.parts : {}), parts = {}; PARTS.forEach(function (k) { parts[k] = mp[k] !== false; });
        o.parts = parts;
        o.uid = String(o.uid || 'wsbs-').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 12);
        var views = VIEWS.indexOf(o.views) !== -1 ? o.views : ((M.view && M.view.mode === 'true') ? 'true' : 'simple');
        if (typeof D.trueView !== 'function') views = 'simple';
        ctx = ctx || (typeof S.ctxOf === 'function' ? S.ctxOf(M, {}) : null);
        var mm = PAPERS[key], wmm = land ? mm[1] : mm[0], hmm = land ? mm[0] : mm[1], W = Math.round(wmm * PXMM), H = Math.round(hmm * PXMM);
        var K = _kit(M, ctx, F), I = _info(K, o), wide = false;
        var bx = MARGIN + ZONE + PAD, bw = W - 2 * bx, tbH = 142, tbX = MARGIN + ZONE, tbW = W - 2 * tbX, tbY = H - MARGIN - ZONE - tbH, by = MARGIN + ZONE + 40, bh = tbY - 17 - by;
        wide = bw >= WIDE;
        var sheets = [], cur = null, seq = 0;
        function page(kind) { cur = { kind: kind, body: '', y: by, x: bx, w: bw, cols: [[bx, bw]], c: 0 }; sheets.push(cur); return cur; }
        function put(s) { cur.body += s; }
        function cap(x, y, w, t) { return _t(x, y, t, { fs: 10, b: true, w: w }); }
        var CAP_H = 15, blocks = _blocks(K, o), base = { theme: 'paper', whole: true, fmt: F, sel: [], zoom: 1, rock: parts.rock ? undefined : false };
        if (base.rock === undefined) delete base.rock;
        function nid() { seq++; return o.uid + 'f' + seq + '-'; }
        function blockH(b, w) { var L = b.layout(w), h = (b.title ? 16 : 0) + L.headH, u = L.units, s = b.snake; if (s > 1) { h += Math.ceil(u.length / s) * (u[0] ? u[0].h : 0); } else u.forEach(function (x) { h += x.h; }); return h + COL_GAP; }
        function figs(w, h) {      // the figures side by side or alone in a row w × h: how they come out
            var out = [], two = views === 'both' && wide, fw = two ? Math.round((w - COL_GAP) * 0.44) : w, tw = two ? w - COL_GAP - fw : w;
            if (views !== 'true') out.push({ k: 'simple', w: fw, f: _simple(M, ctx, fw, h - CAP_H, Object.assign({ uid: o.uid + 'probe-' }, base)) });
            if (views !== 'simple') out.push({ k: 'true', w: tw });
            return out;
        }
        function drawSimple(f, pi, x, y, w) {
            var so = Object.assign({}, f.o, { uid: nid(), aria: 'Well schematic of ' + I.well + (f.pieces.length > 1 ? ', part ' + (pi + 1) + ' of ' + f.pieces.length : '') }), r = D.svg(M, ctx, so), p = f.pieces[pi], many = f.pieces.length > 1;
            var t = 'Schematic' + (many ? ', part ' + K.cnt(pi + 1) + ' of ' + K.cnt(f.pieces.length) : '') + (many && p.cut ? ', to ' + F.depth(p.md) + ' (continued on the next sheet)' : '');
            var s = f.scale, ww = r.width * s;
            return cap(x, y + 10, w, t) + _embed(rulerBreaks(r, M, ctx, so), x + Math.max(0, (w - ww) / 2), y + CAP_H, ww, p.h * s, r.width, r.height, { y0: p.y0, h: p.h });
        }
        function drawTrue(x, y, w, h) {
            // the room the labels need decides how large the well comes out, and not evenly: a few boxes are tried (up to 12 % wider, set smaller
            // so that its smallest text of 9 px never goes below MIN_FONT; or lower) and the one that shows the most of the well is taken
            var op = function (b, uid) { return Object.assign({}, base, { width: b[0], height: b[1], uid: uid, aria: 'Well along its path, ' + I.well }); }, best = null, bs = -1, heavy = !!(ctx && ctx.path && _arr(ctx.path.stations).length > 300);
            [1, 1.06, 1.12].forEach(function (q) {
                if (heavy && q === 1.06) return;                      // a very long survey is slow to draw: two boxes only
                (heavy ? [1] : [1, 0.86, 0.72]).forEach(function (v) {
                    var b = [Math.round(w * q), Math.floor((h - CAP_H) * q * v)];
                    if (b[1] < 260 && v < 1) return;
                    var c = D.trueView(M, ctx, op(b, o.uid + 'probe-')), m = /\+([\d.,\s]+) more label/.exec(c.svg), z = c.scale * Math.min(1, w / c.width, (h - CAP_H) / c.height) / (1 + 0.12 * (m ? (+m[1].replace(/\D/g, '') || 1) : 0));
                    if (z > bs * 1.03) { bs = z; best = b; }
                });
            });
            var r = D.trueView(M, ctx, op(best, nid())), s = Math.min(1, w / r.width, (h - CAP_H) / r.height), ww = r.width * s;
            return { s: cap(x, y + 10, w, 'Along the well path') + _embed(r.svg, x + Math.max(0, (w - ww) / 2), y + CAP_H, ww, r.height * s, r.width, r.height), h: CAP_H + r.height * s };
        }
        var need = blocks.reduce(function (a, b) { return a + blockH(b, bw); }, 0), P1 = null, i, y2;
        if (wide && views !== 'both') {
            // one view left, tables right
            var fw = Math.round(Math.max(470, Math.min(720, bw * (views === 'true' ? 0.53 : 0.47)))), sx = bx + fw + COL_GAP + 4, sw = bw - fw - COL_GAP - 4, fg = figs(fw, bh)[0];
            page('drawing');
            if (!blocks.length) { fw = bw; fg = figs(fw, bh)[0]; }
            if (fg.k === 'true') put(drawTrue(bx, by, fw, bh).s); else put(drawSimple(fg.f, 0, bx, by, fw));
            if (blocks.length) { put(_ln(sx - COL_GAP / 2 - 2, by, sx - COL_GAP / 2 - 2, by + bh, RULE, 0.6)); cur.cols = [[sx, sw]]; cur.x = sx; cur.w = sw; }
            P1 = cur;
            if (fg.k === 'simple') for (i = 1; i < fg.f.pieces.length; i++) { page('drawing'); put(drawSimple(fg.f, i, bx, by, fw)); put(_ln(sx - COL_GAP / 2 - 2, by, sx - COL_GAP / 2 - 2, by + bh, RULE, 0.6)); cur.cols = [[sx, sw]]; cur.x = sx; cur.w = sw; }
        } else {
            // drawings on top; the tables below them when the whole drawing set fits on one sheet, else below the last drawing or on the next sheet
            var stacked = views === 'both' && !wide, h1 = bh, ok1 = false, set;
            if (!stacked && need > 0 && bh - need >= MIN_FIG * (wide ? 0.85 : 1)) { set = figs(bw, bh - need); ok1 = set.every(function (g) { return g.k === 'true' || (g.f.pieces.length === 1 && g.f.scale === (g.f.z || 1)); }); if (ok1) h1 = bh - need; }
            if (!ok1) set = figs(bw, bh);
            page('drawing');
            if (stacked) {
                for (i = 0; i < set[0].f.pieces.length; i++) { if (i) page('drawing'); put(drawSimple(set[0].f, i, bx, by, bw)); }
                cur.y = by + bh; page('drawing');
                y2 = drawTrue(bx, by, bw, bh); put(y2.s); cur.y = by + y2.h + COL_GAP;
            } else {
                var x = bx, low = 0, under = null;
                set.forEach(function (g) {
                    if (g.k === 'simple') { put(drawSimple(g.f, 0, x, by, g.w)); low = Math.max(low, CAP_H + g.f.pieces[0].h * g.f.scale); }
                    else { var q = drawTrue(x, by, g.w, h1); put(q.s); low = Math.max(low, q.h); under = [x, by + q.h + COL_GAP, g.w]; }
                    x += g.w + COL_GAP;
                });
                cur.y = by + low + COL_GAP;
                // beside a tall schematic the tables begin under the shorter view along the path
                if (set.length === 2 && !ok1 && under && by + bh - under[1] > 220 && by + bh - cur.y < 120 && set[0].f.pieces.length === 1) { cur.cols = [[under[0], under[2]]]; cur.x = under[0]; cur.y = under[1]; cur.w = under[2]; }
                if (set[0].k === 'simple') for (i = 1; i < set[0].f.pieces.length; i++) { page('drawing'); put(drawSimple(set[0].f, i, bx, by, set[0].w)); cur.y = by + CAP_H + set[0].f.pieces[i].h * set[0].f.scale + COL_GAP; }
            }
            P1 = null;
        }
        // the tables flow through the free areas: the side column of the drawing sheets first, then table sheets (two columns on a very wide one)
        var idx = P1 ? sheets.indexOf(P1) : sheets.length - 1; cur = sheets[idx]; var limit = by + bh;
        function next() {
            if (cur.c + 1 < cur.cols.length) { cur.c++; cur.x = cur.cols[cur.c][0]; cur.w = cur.cols[cur.c][1]; cur.y = by; return; }
            if (idx + 1 < sheets.length) { idx++; cur = sheets[idx]; return; }
            page('tables'); idx = sheets.length - 1;
            if (bw >= 1300) { var half = (bw - 2 * COL_GAP) / 2; cur.cols = [[bx, half], [bx + half + 2 * COL_GAP, half]]; cur.w = half; put(_ln(bx + half + COL_GAP, by, bx + half + COL_GAP, by + bh, RULE, 0.6)); }
        }
        var tight = o.tight === true, gap = tight ? 5 : COL_GAP;
        blocks.forEach(function (b) {
            var at = 0, guard = 0;
            while (at < b.n && guard++ < 4000) {
                var L = b.layout(cur.w), u = L.units, s = b.snake, room = limit - cur.y, fresh = cur.y <= by + 0.5, head0 = b.title ? 16 : 0, top = head0 + L.headH, k = 0, hh = 0, j;
                if (s > 1) { var rh0 = u[0].h, per = Math.floor((room - top) / rh0); k = Math.min(b.n - at, Math.max(0, per) * s); hh = Math.ceil(k / s) * rh0; }
                else while (at + k < b.n && top + hh + u[at + k].h <= room) { hh += u[at + k].h; k++; }
                var rest = b.n - at, whole = k >= rest;
                if (!whole && !fresh) {
                    var tot = top; if (s > 1) tot += Math.ceil(rest / s) * u[0].h; else for (j = at; j < b.n; j++) tot += u[j].h;
                    if (k < Math.min(3 * s, rest) || (at === 0 && !tight && tot <= bh * 0.55)) { next(); continue; }
                }
                if (k < 1) { k = 1; hh = u[at].h; }                                       // an empty sheet always takes one row
                put('<g data-part="block" data-block="' + _esc(b.id) + '">' + (b.title ? _t(cur.x, cur.y + 10, b.title + (at ? ' (continued)' : ''), { fs: 10, b: true, w: cur.w }) : ''));
                var yy = cur.y + head0, out = '';
                if (s > 1) {
                    var rows = Math.ceil(k / s);
                    for (j = 0; j < s && j * rows < k; j++) { var xx = cur.x + j * (L.colW + COL_GAP), q; out += L.head(xx, yy); for (q = 0; q < rows && j * rows + q < k; q++) out += u[at + j * rows + q].draw(xx, yy + L.headH + q * u[0].h); }
                } else { out += L.head(cur.x, yy); var y3 = yy + L.headH; for (j = 0; j < k; j++) { out += u[at + j].draw(cur.x, y3); y3 += u[at + j].h; } }
                put(out + '</g>');
                cur.y = yy + L.headH + hh + gap; at += k; if (cur.kind === 'tables') cur.used = cur.c ? bh : cur.y - by;
                if (at < b.n) next();
            }
        });
        // a last sheet with a few lines on it: once more with the blocks closer together and tables that run on over a sheet, kept when a sheet is saved
        // the same when it holds nothing but the notes and the legend, however many they are
        if (!tight && sheets.length > 1 && cur.kind === 'tables' && (cur.used < bh * 0.18 || (cur.body.match(/data-block="[^"]*"/g) || []).every(function (t) { return /"(?:notes|legend)"/.test(t); }))) {
            var less = build(M, ctx, Object.assign({}, o, { tight: true }));
            if (less.ok && less.N < sheets.length) return less;
        }
        var N = sheets.length, foot = 'Screening drawing, not a design check or a certification. Values marked \u2248 are placeholders or estimates.';
        var done = sheets.map(function (p, i2) {
            var head = _heading(bx, bw, I.well + (I.title && I.title !== I.well ? ' \u2014 ' + I.title : '') + (p.kind === 'tables' ? ' \u2014 tables' : ''), I.conv);
            var svg = '<svg xmlns="' + SVG_NS + '" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + _esc('Drawing sheet ' + (i2 + 1) + ' of ' + N + ', ' + I.well) + '" font-family="' + FONT + '">' +
                _frame(W, H) + head + p.body + _t(bx, tbY - 5, foot, { fs: SFS, fill: DIM, w: bw }) + _titleBlock(K, I, tbX, tbY, tbW, tbH, i2 + 1, N, o.uid) + '</svg>';
            return { n: i2 + 1, svg: _xml(svg), w: W, h: H, w_mm: wmm, h_mm: hmm, kind: p.kind };
        });
        return { ok: true, sheets: done, N: N, paper: { key: key, land: land, w_mm: wmm, h_mm: hmm }, views: views, date: I.date, rev: I.rev };
    }

    // ── print document and pictures ─────────────────────────────────────────────────────────────────────────
    function print(R, title) {
        if (!R || !R.ok) return '';
        var w = R.paper.w_mm, h = R.paper.h_mm;
        return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>' + _esc(title || 'Well schematic') + '</title><style>@page{size:' + w + 'mm ' + h + 'mm;margin:0}' +
            'html,body{margin:0;padding:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.s{width:' + w + 'mm;height:' + (h - 0.4) + 'mm;overflow:hidden;break-after:page;page-break-after:always}.s:last-child{break-after:auto;page-break-after:auto}' +
            '.s>svg{display:block;width:' + w + 'mm;height:' + (h - 0.4) + 'mm}@media screen{body{background:#777}.s{margin:6mm auto;background:#fff}}</style></head><body>' +
            R.sheets.map(function (s) { return '<div class="s">' + s.svg + '</div>'; }).join('') + '</body></html>';
    }
    // what XML does not allow (control characters, U+FFFE, U+FFFF, half of a character pair, e.g. where a long name was cut) is left out: one such
    // character in one name would stop the whole picture
    function _xml(s) { return String(s).replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]|[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, function (c) { return c.length === 2 ? c : ''; }); }
    function raster(p, o) {
        o = o || {};
        return new Promise(function (resolve, reject) {
            var d = (typeof document !== 'undefined') ? document : null, Img = G.Image || (typeof Image !== 'undefined' ? Image : null);
            if (!d || !Img || !p || !(p.w > 0) || !(p.h > 0)) { reject(new Error('Pictures cannot be made here.')); return; }
            var s = Math.min(o.scale || (o.dpi || 300) / 96, Math.sqrt((o.maxPx || 12e6) / (p.w * p.h))), w = Math.max(1, Math.floor(p.w * s)), h = Math.max(1, Math.floor(p.h * s));
            // the picture is asked for at its final size, so it is drawn sharp whatever the browser does with a scaled image
            var svg = _xml(p.svg).replace(/^<svg\b([^>]*)>/, function (all, at) { return '<svg' + at.replace(/\s(?:width|height)="[^"]*"/g, '') + ' width="' + w + '" height="' + h + '">'; });
            var im = new Img();
            im.onload = function () {
                try {
                    var c = d.createElement('canvas'); c.width = w; c.height = h;
                    var x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
                    c.toBlob(function (b) { c.width = c.height = 0; if (b) resolve({ blob: b, w: w, h: h }); else reject(new Error('The picture could not be made on this device.')); }, o.type || 'image/png', o.quality || 0.92);
                } catch (e) { reject(new Error('The picture could not be made on this device.')); }
            };
            im.onerror = function () { reject(new Error('The drawing could not be turned into a picture.')); };
            im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        });
    }

    G.WTS_schem_sheet = Object.assign(G.WTS_schem_sheet || {}, { VERSION: '1.0.0', build: build, ignText: ignText, print: print, raster: raster, tooTight: _hidden, changes: changes, changeText: changeText, revText: revText, rulerBreaks: rulerBreaks, textW: textW, PAPERS: PAPERS, MAKER: MAKER, logo: _logo, PARTS: PARTS, VIEWS: VIEWS, MIN_FONT: MIN_FONT, _wrap: _wrap, _cut: _cut,
        parts: { t: _t, n: n, esc: _esc, clean: _clean, xml: _xml, embed: _embed, kit: _kit, info: _info, frame: _frame, heading: _heading, titleBlock: _titleBlock, table: _table, paras: _paras, simple: _simple, textW: textW, pad: function (v) { ROW_PAD = v; },
            C: { MARGIN: MARGIN, ZONE: ZONE, PAD: PAD, PXMM: PXMM, DIM: DIM, RULE: RULE, FONT: FONT, SVG_NS: SVG_NS } } });
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_schem_sheet, fails = [];
    if (!X || typeof X.build !== 'function') fails.push('build');
    else {
        if (Math.abs(X.textW('0000', 10, false) - 22.4644) > 0.01) fails.push('digit width');
        if (X._wrap('one two three', 30, 9, false).length < 2) fails.push('wrap');
        if (X.textW(X._cut('a very long name of a tool', 50, 9, false), 9, false) > 50) fails.push('cut');
        if (X.build(null, null, {}).ok !== false) fails.push('no model');
    }
    if (fails.length && typeof console !== 'undefined') console.error('[schem-sheet self-test] FAILED: ' + fails.join(', '));
})();
