// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: two revisions compared (schem-compare)
// docs/V61-PLAN.md section 11, 5.1 (release 6.1).
//
// PURPOSE
//   What changed between two issued revisions, or between a revision and the drawing now, as a list and as a sheet: before on the left, after on the
//   right, and the numbered list. There is no comparison code of its own: a temporary model of the later state that knows the earlier revision only is
//   handed to WTS_schem_sheet.changes, the one function the sheet, the file names and the revision panel ask. The schematic is never changed. The sheet is
//   made of the same SVG parts as the drawing sheet (WTS_schem_sheet.parts), so the PDF, the pictures and the print document take it as they are.
//   A data module: no page in window.WTS_calcRegistry, no storage, no timers, no clock.
//
// PUBLIC API (window.WTS_schem_compare)
//   diff(M, {from:'A', to:'B' | null, client}) → {ok:true, from, to, n, items, say:[text], A, B} | {ok:false, text}
//     to:null = the drawing as it is now; client = Client & Well Info of now, used for to:null only (a revision is compared with the record it was issued
//     with). items = those of WTS_schem_sheet.changes, in its order; item k is number k + 1 of the list and of the drawings. A, B = the two models
//     A revision that keeps no copy and a label that does not exist are refused in words; it is never "no change"
//   sheet(M, {from, to, client, date, paper, land, views, fmt, uid}) → the shape of WTS_schem_sheet.build, and well (the name in the heading, for the file name), diff, marked:{before:[numbers], after:[numbers]}
//     views 'true' = both drawings along the well path; anything else = Simple views. Landscape: one sheet, the list on its right (two for well paths whose labels do not fit side by side); portrait: the drawings on
//     two sheets, the list on the second; a long list and a tall well run on over more sheets
//   title(D) → 'Revision A compared with revision B' | 'Revision B compared with the drawing now'      choices(M) → [{rev, date, copy:bool}]
//
//     Between two revisions the heading and the title block show the client record revision `to` was issued with, never the present one without a word
//
// THE NUMBERS ON THE DRAWINGS
//   A box with the number stands beside the label of the item, else on the item itself. What was added stands on the right drawing, what was removed on the
//   left and struck out on the right, what changed on both. An item without a place on a drawing (depth reference, client, survey, a line in the true view) is in the list only,
//   and the list says for each item where it is marked: that is read from the finished drawing, not from what was asked for.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var COL = { added: '#1a7f37', changed: '#8a5a00', removed: '#b42318' }, BOX_FS = 9, BOX_H = 11, GUT = 12, CAP_H = 27;

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _arr(a) { return Array.isArray(a) ? a : []; }
    function _S() { var s = G.WTS_schem; return (s && typeof s.depths === 'function' && s.rev) ? s : null; }
    function _SH() { var s = G.WTS_schem_sheet; return (s && typeof s.changes === 'function' && s.parts) ? s : null; }
    function _no(t) { return { ok: false, text: t }; }
    function _hasCopy(r) { return _isObj(r && r.snap) && Array.isArray(r.snap.strings); }
    function _rev(M, label) { var k = String(label == null ? '' : label).trim().toUpperCase(); return _arr(M.revs).filter(function (r) { return String(r.rev).toUpperCase() === k; })[0] || null; }
    function choices(M) { return _arr(M && M.revs).map(function (r) { return { rev: r.rev, date: r.date || '', copy: _hasCopy(r) }; }); }

    // ── the difference ──────────────────────────────────────────────────────────────────────────────────────
    function diff(M, o) {
        var S = _S(), SH = _SH(), a, b = null, A, B, temp, client, D, say = [];
        o = _isObj(o) ? o : {};
        if (!S || !SH) return _no('The drawing files are not loaded.');
        if (!_isObj(M) || !Array.isArray(M.strings)) return _no('There is no schematic to compare.');
        function miss(r) { return 'Revision ' + r.rev + ' keeps no copy; only the last ' + S.rev.SNAP_KEEP + ' issues do.'; }
        a = _rev(M, o.from); if (!a) return _no('There is no revision "' + String(o.from == null ? '' : o.from).slice(0, 12) + '".');
        if (o.to !== null && o.to !== undefined) {
            b = _rev(M, o.to); if (!b) return _no('There is no revision "' + String(o.to).slice(0, 12) + '".');
            if (b === a) return _no('Choose two different revisions.');
        }
        if (!_hasCopy(a)) return _no(miss(a));
        if (b && !_hasCopy(b)) return _no(miss(b));
        try {
            A = S.normalize(a.snap).M; B = b ? S.normalize(b.snap).M : M;
            // the client record of the later state; without one on both sides the client is not compared, and that is said
            client = b ? b.client : o.client;
            if (!_isObj(a.client) || !_isObj(client)) { client = undefined; say.push('Client and well details are not compared: ' + (!_isObj(a.client) ? 'revision ' + a.rev + ' keeps none.' : (b ? 'revision ' + b.rev + ' keeps none.' : 'none are at hand.'))); }
            temp = Object.assign({}, B, { revs: [a] });
            D = SH.changes(temp, client);
        } catch (e) { return _no('The two states could not be compared.'); }
        if (!A || !D || D.since !== a.rev) return _no('The two states could not be compared.');
        return { ok: true, from: a.rev, to: b ? b.rev : null, n: D.n, items: D.items, say: say, A: A, B: B, a: a, b: b };
    }
    function title(D) { return 'Revision ' + D.from + ' compared with ' + (D.to === null ? 'the drawing now' : 'revision ' + D.to); }

    // the client record of the heading and the title block: the one revision `to` was issued with. It keeps a mark of the logo and no picture, so the picture of now
    // stands there only when it is the same one. A revision without a record gets the present one, and the notes say so (blocks)
    function _record(S, D, now) {
        if (D.b === null || !_isObj(D.b.client)) return now;
        var c = Object.assign({}, D.b.client), n = _isObj(now) ? S.cleanClient(now) : null;
        if (c.logo && n && n.logo === c.logo) c.logo = now.logo; else delete c.logo;
        return c;
    }

    // ── the marks: what the drawing files are asked to outline, and the numbers put on the finished drawing ──
    var DRAWN = { row: 1, string: 1, perf: 1, plug: 1, form: 1, line: 1 };
    function _marks(D, side) {
        var out = { added: [], changed: [], removed: [] };
        D.items.forEach(function (i) {
            if (!DRAWN[i.type]) return;
            if (side === 'before') { if (i.change !== 'added') out.changed.push(i.id); return; }
            if (i.change !== 'removed') out[i.change].push(i.id);
            else if (_fin(i.top_ft)) out.removed.push({ id: i.id, sid: i.sid || null, name: i.name || { perf: 'Perforations', plug: 'Plug', form: 'Formation', string: 'String' }[i.type] || 'Removed row', md: i.top_ft });
        });
        return out;
    }
    // how many numbers the two drawings should carry together (a line has no place on a well path)
    function _due(D) { return D.items.reduce(function (a, i) { return a + (!DRAWN[i.type] || i.type === 'line' ? 0 : i.change === 'added' ? 1 : 2); }, 0); }
    function _box(P, x, y, num, col) {      // x = left edge, y = middle
        var w = Math.max(BOX_H, P.textW(num, BOX_FS, true) + 4);
        return '<g data-cmp="' + num + '"><rect x="' + P.n(x) + '" y="' + P.n(y - BOX_H / 2) + '" width="' + P.n(w) + '" height="' + BOX_H + '" rx="2" fill="#ffffff" stroke="' + col + '" stroke-width="1.1"/><text x="' + P.n(x + w / 2) + '" y="' + P.n(y + 3.2) + '" text-anchor="middle" font-size="' + BOX_FS + '" font-weight="700" fill="' + col + '">' + num + '</text></g>';
    }
    // svg = a finished drawing; L = its layout (Simple view) or null. Returns the drawing with the numbers, and which numbers are on it
    function _number(P, svg, D, side, L) {
        var by = {}, seen = {}, boxes = [], extra = '';
        D.items.forEach(function (i, k) { if (DRAWN[i.type] && !(side === 'before' && i.change === 'added')) by['$' + P.esc(i.id)] = { num: String(k + 1), col: COL[i.change] || COL.changed, i: i }; });
        svg = svg.replace(/<g data-label-(?:for|removed)="([^"]*)">[\s\S]*?<\/g>/g, function (g, id) {
            var q = by['$' + id];
            g = g.replace(/<polygon[^>]*data-rev="1"[^>]*\/>/g, '');
            if (!q || seen[q.num]) return g;
            // the first text that is no part of the title: the label itself
            var m = /<text x="([-\d.]+)" y="([-\d.]+)"([^>]*)>/.exec(g); if (!m) return g;
            var x = +m[1], y = +m[2], end = /text-anchor="end"/.test(m[3]), w = Math.max(BOX_H, P.textW(q.num, BOX_FS, true) + 4), mk = /data-inner="1"/.test(g) ? 5 : 0, bx = end ? x + 2 + mk : x - w - 2 - mk;
            seen[q.num] = 1; boxes.push([bx, y - 3.5, w]);
            extra += _box(P, bx, y - 3.5, q.num, q.col); return g;                  // all numbers after all labels: no leader of another label runs through one
        });
        // no label of its own: on the item, at its left edge (a casing at its shoe, a line at its end)
        _arr(L && L.items).forEach(function (it) {
            var q = by['$' + P.esc(it.id)]; if (!q || seen[q.num] || !_fin(it.x0) || !_fin(it.y0) || !_fin(it.y1)) return;
            var y = it.type === 'casing' || it.type === 'line' ? it.y1 - 7 : (it.y0 + it.y1) / 2, w = Math.max(BOX_H, P.textW(q.num, BOX_FS, true) + 4), x = Math.max(1, it.x0 - w / 2), g = 0;
            while (g++ < 40 && boxes.some(function (b) { return Math.abs(b[1] - y) < BOX_H + 1 && x < b[0] + b[2] + 1 && b[0] < x + w + 1; })) y -= BOX_H + 1;
            if (y < BOX_H) return;                                                // no room: the item stays in the list only, and the list says so
            seen[q.num] = 1; boxes.push([x, y, w]); extra += _box(P, x, y, q.num, q.col);
        });
        return { svg: extra ? svg.replace(/<\/svg>\s*$/, '<g data-part="compare">' + extra + '</g></svg>') : svg, on: Object.keys(seen).map(Number) };
    }

    // the labels a well path drawing had no room for: it says "+n more labels" itself
    function _lost(svg) { var m = /\+([\d.,\s\u00a0\u202f]+) more label/.exec(svg); return m ? (+m[1].replace(/\D/g, '') || 1) : 0; }

    // ── the sheet ───────────────────────────────────────────────────────────────────────────────────────────
    function sheet(M, o) {
        o = Object.assign({}, _isObj(o) ? o : {});
        var S = _S(), SH = _SH(), DR = G.WTS_schem_draw, F = o.fmt || G.WTS_schem_fmt, D = diff(M, o);
        if (!D.ok) return D;
        if (!DR || typeof DR.svg !== 'function' || !F) return _no('The drawing files are not loaded.');
        var P = SH.parts, C = P.C, ms = _isObj(M.sheet) ? M.sheet : {}, own = function (k) { return Object.prototype.hasOwnProperty.call(SH.PAPERS, k); }, key = own(o.paper) ? o.paper : (own(ms.paper) ? ms.paper : 'A4'), land = typeof o.land === 'boolean' ? o.land : ms.land === true;
        var view = (o.views === 'true' || (o.views === undefined && M.view && M.view.mode === 'true')) && typeof DR.trueView === 'function' ? 'true' : 'simple', uid = String(o.uid || 'wsbc-').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 12), seq = 0;
        var mm = SH.PAPERS[key], wmm = land ? mm[1] : mm[0], hmm = land ? mm[0] : mm[1], W = Math.round(wmm * C.PXMM), H = Math.round(hmm * C.PXMM);
        var bx = C.MARGIN + C.ZONE + C.PAD, bw = W - 2 * bx, tbH = 142, tbX = C.MARGIN + C.ZONE, tbW = W - 2 * tbX, tbY = H - C.MARGIN - C.ZONE - tbH, by = C.MARGIN + C.ZONE + 40, bh = tbY - 17 - by;
        var cB = S.ctxOf(D.B, {}), cA = S.ctxOf(D.A, {}), K = P.kit(Object.assign({}, D.B, { revs: _arr(M.revs) }), cB, F), I = P.info(K, Object.assign({}, o, { client: _record(S, D, o.client) })), name = title(D), sheets = [], cur = null;
        if (D.to !== null) I.pend = 0;
        I.title = name; I.rev = D.from + ' to ' + (D.to === null ? 'now' : D.to); I.status = 'Comparison'; I.date = P.clean(o.date) || I.date;
        function page(kind) { cur = { kind: kind, body: '', y: by, x: bx, w: bw }; sheets.push(cur); return cur; }
        function head(side) { var r = side === 'before' ? D.a : D.b; return (side === 'before' ? 'Before: ' : 'After: ') + (r ? ['revision ' + r.rev, r.date, r.status].filter(Boolean).join(', ') : 'the drawing now'); }
        // one drawing in a box w × h: a list of pieces (a tall Simple view is cut at row boundaries, as on the drawing sheet), each with put(x, y, w)
        function figure(side, w, h) {
            var X = side === 'before' ? D.A : D.B, cx = side === 'before' ? cA : cB, base = { theme: 'paper', whole: true, fmt: F, sel: [], zoom: 1, diff: Object.assign({ rev: '' }, _marks(D, side)), uid: uid + 'probe-' }, on = [], hh = h - CAP_H;
            if (K.M.sheet && _isObj(ms.parts) && ms.parts.rock === false) base.rock = false;
            function cap(x, y, w2, more) { return P.t(x, y + 10, head(side) + (more || ''), { fs: 10, b: true, w: w2 }) + P.t(x, y + 21, 'Depths from ' + X.ref.datum + (X.ref.name ? ' (' + X.ref.name + ')' : '') + (_fin(X.ref.elev_ft) ? ' at ' + F.len(X.ref.elev_ft) : ''), { fs: 8, fill: C.DIM, w: w2 }); }
            function at(x, w2, ww) { return x + Math.max(0, (w2 - ww) / 2); }
            if (!X.strings.length && !X.openHole) return { on: on, list: [function (x, y, w2) { return cap(x, y, w2) + P.t(x, y + 44, 'Nothing is drawn in this state.', { w: w2 }); }] };
            var op, r, q;
            if (view === 'true') {
                op = Object.assign({}, base, { width: Math.round(w), height: Math.floor(hh), uid: uid + 'f' + (++seq) + '-', aria: head(side) }); r = DR.trueView(X, cx, op); q = _number(P, r.svg, D, side, null);
                return { on: q.on, lost: _lost(r.svg), list: [function (x, y, w2) { var s = Math.min(1, w / r.width, hh / r.height); return cap(x, y, w2) + P.embed(q.svg, at(x, w2, r.width * s), y + CAP_H, r.width * s, r.height * s, r.width, r.height); }] };
            }
            var f = P.simple(X, cx, w, hh, base);
            return { on: on, list: f.pieces.map(function (p, k) { return function (x, y, w2) {
                var so = Object.assign({}, f.o, { uid: uid + 'f' + (++seq) + '-', aria: head(side) }), d = DR.svg(X, cx, so), L = null, z; try { L = DR.layout(X, cx, so); } catch (e) { L = null; }
                z = _number(P, SH.rulerBreaks(d, X, cx, so), D, side, L); if (!on.length) z.on.forEach(function (v) { on.push(v); });
                return cap(x, y, w2, f.pieces.length > 1 ? ' \u2014 part ' + (k + 1) + ' of ' + f.pieces.length : '') + P.embed(z.svg, at(x, w2, d.width * f.scale), y + CAP_H, d.width * f.scale, p.h * f.scale, d.width, d.height, { y0: p.y0, h: p.h });
            }; }) };
        }
        // the list and its notes; where: number → 'both' | 'before' | 'after' | 'list only'
        function blocks(onA, onB) {
            var rows = D.items.map(function (i, k) { var a = onA.indexOf(k + 1) !== -1, b = onB.indexOf(k + 1) !== -1; return { c: [String(k + 1), SH.changeText(i, F), a && b ? 'both' : a ? 'before' : b ? 'after' : 'list only'] }; }), notes = [], ra = D.A.ref, rb = D.B.ref;
            if (!D.n) notes.push({ t: 'No change between these two states.' });
            if (ra.datum !== rb.datum || (ra.name || '') !== (rb.name || '') || ra.elev_ft !== rb.elev_ft) notes.push({ t: 'The depth reference differs: the depths of the two drawings are each from their own reference and are not converted.', warn: true });
            D.say.forEach(function (t) { notes.push({ t: t }); });
            if (D.b && !_isObj(D.b.client) && _isObj(o.client)) notes.push({ t: 'Revision ' + D.to + ' keeps no client and well details: the heading and the title block show those of now.', warn: true });
            if (view === 'simple') notes.push({ t: 'Depths of the two Simple views do not line up: each drawing shortens its own runs. Compare the depths, not the heights.' });
            if (D.n) notes.push({ t: 'A number on a drawing is the number in this list: green added, brown changed, red removed. "List only": no mark on a drawing.' });
            return (rows.length ? [P.table('changes', F.fmt(D.n, 0, 0) + (D.n === 1 ? ' change' : ' changes'), [{ t: 'No.', al: 'r' }, { t: 'Change', flex: true, min: 120 }, { t: 'Marked on' }], rows)] : []).concat([P.paras('compare-notes', 'Notes', notes)]);
        }
        function heightOf(list, w) { return list.reduce(function (a, b) { var L = b.layout(w); return a + 16 + L.headH + L.units.reduce(function (s, u) { return s + u.h; }, 0) + GUT; }, 0); }
        // the blocks from the place where cur stands; what does not fit runs on to sheets of its own, with the heading repeated
        function flow(list) {
            var limit = by + bh;
            list.forEach(function (b) {
                var k = 0, guard = 0;
                while (k < b.n && guard++ < 4000) {
                    var L = b.layout(cur.w), u = L.units, y = cur.y + 16 + L.headH, out = '', from = k;
                    if (cur.y > by + 0.5 && y + u[k].h > limit) { page('tables'); continue; }
                    while (k < b.n && (y + u[k].h <= limit || k === from)) { out += u[k].draw(cur.x, y); y += u[k].h; k++; }
                    cur.body += '<g data-part="block" data-block="' + P.esc(b.id) + '">' + P.t(cur.x, cur.y + 10, b.title + (from ? ' (continued)' : ''), { fs: 10, b: true, w: cur.w }) + L.head(cur.x, cur.y + 16) + out + '</g>';
                    cur.y = y + GUT;
                    if (k < b.n) page('tables');
                }
            });
        }
        P.pad(4);
        var A, B, k, n, half, lw, rule = function (x) { return '<line x1="' + P.n(x) + '" y1="' + by + '" x2="' + P.n(x) + '" y2="' + P.n(by + bh) + '" stroke="' + C.RULE + '" stroke-width="0.6"/>'; };
        lw = Math.round(Math.max(250, Math.min(400, bw * 0.27))); half = Math.floor((bw - lw - 2 * GUT - 8) / 2);
        if (land) { A = figure('before', half, bh); B = figure('after', half, bh); }
        // well paths side by side whose numbers or labels do not all fit: a sheet each, the list beside the second, when that shows more of them
        var wide = 0;
        if (land && view === 'true') {
            var wh = bw - lw - GUT - 8, count = function (f) { return f.on.length; }, lost = function (f) { return f.lost || 0; }, WA, WB, more;
            if (half < 480 || count(A) + count(B) < _due(D) || lost(A) + lost(B) > 0) {
                WA = figure('before', wh, bh); WB = figure('after', wh, bh); more = count(WA) + count(WB) - count(A) - count(B);
                if (half < 480 || more > 0 || (more === 0 && lost(WA) + lost(WB) < lost(A) + lost(B))) { wide = 1; half = wh; A = WA; B = WB; }
            }
        }
        if (wide) {
            [A, B].forEach(function (q) { page('drawing'); cur.body += q.list[0](bx, by, half); });
            cur.body += rule(bx + half + GUT / 2 + 2); cur.x = bx + bw - lw; cur.w = lw;
        } else if (land) {
            n = Math.max(A.list.length, B.list.length);
            for (k = 0; k < n; k++) {
                page('drawing');
                if (A.list[k]) cur.body += A.list[k](bx, by, half);
                if (B.list[k]) cur.body += B.list[k](bx + half + GUT, by, half);
                cur.body += rule(bx + half + GUT / 2) + (k === 0 ? rule(bx + 2 * half + GUT + 8) : '');
            }
            cur = sheets[0]; cur.x = bx + bw - lw; cur.w = lw;
        } else {
            A = figure('before', bw, bh); for (k = 0; k < A.list.length; k++) { page('drawing'); cur.body += A.list[k](bx, by, bw); }
            var need = heightOf(blocks([], []), bw) + 14, low = Math.min(need, Math.round(bh * 0.4));
            B = figure('after', bw, bh - low); for (k = 0; k < B.list.length; k++) { page('drawing'); cur.body += B.list[k](bx, by, bw); }
            cur.y = by + bh - low + 8;
        }
        flow(blocks(A.on, B.on));
        var N = sheets.length, foot = 'Screening drawing, not a design check or a certification. The comparison covers what this app stores in the schematic.';
        var done = sheets.map(function (p, i) {
            var svg = '<svg xmlns="' + C.SVG_NS + '" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + P.esc('Comparison sheet ' + (i + 1) + ' of ' + N + ', ' + I.well) + '" font-family="' + C.FONT + '">' + P.frame(W, H) +
                P.t(bx, C.MARGIN + C.ZONE + 17, I.well + ' \u2014 ' + name, { fs: 14, b: true, w: bw }) + P.t(bx, C.MARGIN + C.ZONE + 30, 'Measured depths in ' + K.lu + '. Diameters and tools of the drawings are not to scale.', { fs: 9, fill: C.DIM, w: bw }) + p.body +
                P.t(bx, tbY - 5, foot, { fs: 8, fill: C.DIM, w: bw }) + P.titleBlock(K, I, tbX, tbY, tbW, tbH, i + 1, N, uid) + '</svg>';
            return { n: i + 1, svg: P.xml(svg), w: W, h: H, w_mm: wmm, h_mm: hmm, kind: p.kind };
        });
        return { ok: true, sheets: done, N: N, paper: { key: key, land: land, w_mm: wmm, h_mm: hmm }, views: view, well: I.well, date: I.date, rev: I.rev, diff: D, marked: { before: A.on.slice().sort(function (p, q) { return p - q; }), after: B.on.slice().sort(function (p, q) { return p - q; }) } };
    }

    G.WTS_schem_compare = Object.assign(G.WTS_schem_compare || {}, { VERSION: '1.0.0', diff: diff, sheet: sheet, title: title, choices: choices });
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_schem_compare;
    if ((!X || X.diff(null, {}).ok !== false || X.choices(null).length) && typeof console !== 'undefined') console.error('[schem-compare self-test] FAILED');
})();
