// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: files in and out (schem-io)
// docs/WELL-SCHEMATIC-PLAN.md sections 10 and 15 (P4) (release 6.0).
//
// PURPOSE
//   The files of a schematic: the picture PDF (an own minimal writer, one JPEG per page), the schematic file (.wsb.json) out and in, the
//   tally workbook through WTS_xlsx, the tally as CSV, file names, and the two hand-overs to the device (save, clipboard). The
//   writers are pure: the same input gives the same bytes; the date comes in. A data module: no page in window.WTS_calcRegistry, no
//   storage, no timers. A pasted tally is read by WTS_schem_cmd.readTable, not here.
//
// PUBLIC API (window.WTS_schem_io)
//   pdf([{jpeg:Uint8Array, w, h (picture px), wPt, hPt (page size in points)}], {title}) → Uint8Array
//     a page may carry text:textRuns(svg) (release 6.1): the words of the sheet as invisible text over the picture, to search and to copy. A page without it, and
//     one whose text cannot be written (a value that is no number), is the picture alone; without any text the file has the bytes of release 6.0
//   textRuns(svg) → {w, h, runs:[{s, fs, w, m:[a, b, c, d, e, f]}]}       the visible texts of a sheet of WTS_schem_sheet: s = the words, w = their width, m = where the
//     baseline starts, in px of the sheet. Pure; throws when the picture cannot be read (the export then leaves the text out)
//   toFile(M, {saved:'2026-12-22'}) → text                         {format:'wts-schematic', version:1, app, saved, model}
//   fromFile(text) → {ok:true, M, saved, warnings:[text], info:{title, strings, rows, revs, asm}} | {ok:false, code, text, errors:[text]}
//     codes EMPTY | TOO_BIG | NOT_JSON | NOT_SCHEMATIC | NEWER | INVALID — an invalid model is refused; what the model engine
//     put right in a valid one (rows sorted, a long name cut, an unknown field left out) is named in warnings, and the page shows every one
//   book(M, ctx, {fmt, client:{…}, date, picture:{png, w, h}}) → the book object of WTS_xlsx.build: Tally, Casing, Lines, Perforations,
//     Formations, Checks, Information, then Survey (when there is one) and Drawing (when a picture is given); numbers in the display units
//   workbook(M, ctx, o) → {ok, bytes, sheets, warnings} | {ok:false, text}
//   csv(M, ctx, {fmt}) → text       every string's tally; numbers in the display units; with the decimal comma on: comma decimals and ";" between cells
//   innerRows(M, sid, ctx, {fmt}) → {title, rows:[{k, t, v, dp, u}], notes} | null       the numbers of a string inside another one (WTS_schem.innerOf), for the
//     report, the sheet and the workbook; innerFit(M, sid, ctx, {fmt}) → the fitAt answer that speaks for that string | null
//   fileName(kind, ext, {well, rev, n}) → 'Example-well-A-1_Rev-B_sheets.pdf'       letters, digits, "-", "_" and "." only
//   save(blob, name, accept) → Promise<bool>       the app's own save dialog, else a download link; in the iPhone app the share sheet
//   copyPicture(makeBlob) → Promise<{ok, text}>    makeBlob() → Promise<Blob> of a PNG; called inside the press, as the clipboard asks
//   injected(M) → true when the model holds an injection string or a line with a size or a valve setting (release 6.1): only then the tables of the workbook, the CSV
//     and the sheet have the columns for them; smallestId(M, ctx, fmt) → {t, t2, note, v, v2, dp}: the smallest bore in words, "or less" for a no-go nipple without its
//     bore, and beside an injection string the smallest bore without it (t2)
//   FORMAT 'wts-schematic'   FILE_VERSION 1   EXT '.wsb.json'
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var FORMAT = 'wts-schematic', FILE_VERSION = 1, EXT = '.wsb.json', MAX_FILE = 4000000;

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _arr(a) { return Array.isArray(a) ? a : []; }
    function _S() { var s = G.WTS_schem; return (s && typeof s.depths === 'function') ? s : null; }
    function _try(fn, dflt) { try { var v = fn(); return v == null ? dflt : v; } catch (e) { return dflt; } }

    // ── PDF: one JPEG a page (DCTDecode), sizes in points ───────────────────────────────────────────────────
    function _ascii(s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; }
    function _hex(s) { var h = 'FEFF', t = String(s == null ? '' : s).slice(0, 200); for (var i = 0; i < t.length; i++) h += ('000' + t.charCodeAt(i).toString(16)).slice(-4).toUpperCase(); return '<' + h + '>'; }
    function _n(v) { return String(Math.round(v * 1000) / 1000); }
    // the texts of a sheet: nested pictures with their window, transforms, anchors and sizes; no titles, nothing outside the window of a cut drawing
    function _mul(a, b) { return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]; }
    function _transform(t) {
        var m = [1, 0, 0, 1, 0, 0], re = /(\w+)\s*\(([^)]*)\)/g, x, v, c, s;
        while ((x = re.exec(t))) {
            v = x[2].trim().split(/[\s,]+/).map(Number);
            if (x[1] === 'translate') m = _mul(m, [1, 0, 0, 1, v[0], v[1] || 0]);
            else if (x[1] === 'scale') m = _mul(m, [v[0], 0, 0, v.length > 1 ? v[1] : v[0], 0, 0]);
            else if (x[1] === 'matrix') m = _mul(m, v);
            else if (x[1] === 'rotate') {
                c = Math.cos(v[0] * Math.PI / 180); s = Math.sin(v[0] * Math.PI / 180);
                if (v.length > 1) m = _mul(m, [1, 0, 0, 1, v[1], v[2]]);
                m = _mul(m, [c, s, -s, c, 0, 0]);
                if (v.length > 1) m = _mul(m, [1, 0, 0, 1, -v[1], -v[2]]);
            } else throw new Error('transform ' + x[1]);
        }
        return m;
    }
    function _unesc(s) { return s.replace(/&(?:#(\d+)|#x([0-9a-fA-F]+)|(amp|lt|gt|quot|apos));/g, function (a, d, h, k) { return k ? { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[k] : String.fromCodePoint(d ? +d : parseInt(h, 16)); }); }
    function textRuns(svg) {
        var W = G.WTS_schem_sheet.textW, re = /<(\/?)([A-Za-z][\w:-]*)((?:[^>"]|"[^"]*")*?)(\/?)>|([^<]+)/g, x, out = { w: 0, h: 0, runs: [] }, st = [], cur = null, skip = 0, top, k;
        function at(t, name) { var m = new RegExp('(?:^|\\s)' + name + '="([^"]*)"').exec(t); return m ? m[1] : null; }
        function num(t, name, dflt) { var v = at(t, name); return v === null ? dflt : parseFloat(v); }
        function end() {
            var s = cur.s.replace(/\s+/g, ' ').trim(), w, dx, m, c = cur.clip;
            if (!s) return;
            w = W(s, cur.fs, cur.b); dx = cur.a === 'end' ? -w : (cur.a === 'middle' ? -w / 2 : 0); m = _mul(cur.m, [1, 0, 0, 1, cur.x + dx, cur.y]);
            if (c && (m[5] < c[1] || m[5] > c[3] || m[4] > c[2] || m[4] + m[0] * w < c[0])) return;      // behind the edge of the window
            out.runs.push({ s: s, fs: cur.fs, w: w, m: m });
        }
        svg = String(svg);
        while ((x = re.exec(svg))) {
            if (x[5] !== undefined) { if (cur && !skip) cur.s += _unesc(x[5]); continue; }
            if (x[2] === 'title' || x[2] === 'defs') { if (x[1]) skip--; else if (!x[4]) skip++; continue; }
            if (skip) continue;
            if (x[1]) { st.pop(); if (x[2] === 'text' && cur) { end(); cur = null; } continue; }
            var t = x[3], root = !st.length; top = root ? { m: [1, 0, 0, 1, 0, 0], fs: 16, a: 'start', b: false, clip: null } : st[st.length - 1];
            k = { m: top.m, fs: num(t, 'font-size', top.fs), a: at(t, 'text-anchor') || top.a, b: at(t, 'font-weight') === null ? top.b : (/^bold/.test(at(t, 'font-weight')) || +at(t, 'font-weight') >= 600), clip: top.clip };
            if (at(t, 'transform')) k.m = _mul(k.m, _transform(at(t, 'transform')));
            if (x[2] === 'svg') {
                var w = num(t, 'width', NaN), h = num(t, 'height', NaN), v = (at(t, 'viewBox') || '').trim().split(/[\s,]+/).map(Number), z, X = num(t, 'x', 0), Y = num(t, 'y', 0), p, q;
                if (root) { out.w = w; out.h = h; if (v[0] !== 0 || v[1] !== 0 || v[2] !== w || v[3] !== h) throw new Error('page'); }
                else {
                    z = Math.min(w / v[2], h / v[3]); p = _mul(k.m, [1, 0, 0, 1, X, Y]); q = _mul(k.m, [1, 0, 0, 1, X + w, Y + h]);
                    k.clip = [Math.min(p[4], q[4]), Math.min(p[5], q[5]), Math.max(p[4], q[4]), Math.max(p[5], q[5])];
                    if (top.clip) k.clip = [Math.max(k.clip[0], top.clip[0]), Math.max(k.clip[1], top.clip[1]), Math.min(k.clip[2], top.clip[2]), Math.min(k.clip[3], top.clip[3])];
                    k.m = _mul(k.m, [z, 0, 0, z, X + (w - z * v[2]) / 2 - z * v[0], Y + (h - z * v[3]) / 2 - z * v[1]]);
                }
            }
            if (x[2] === 'text') cur = { s: '', x: num(t, 'x', 0), y: num(t, 'y', 0), m: k.m, fs: k.fs, a: k.a, b: k.b, clip: k.clip };
            else if (x[2] === 'tspan' && cur) {
                if (at(t, 'x') !== null || at(t, 'y') !== null || at(t, 'dy') !== null) { end(); cur = { s: '', x: num(t, 'x', cur.x), y: num(t, 'y', cur.y) + num(t, 'dy', 0), m: k.m, fs: k.fs, a: k.a, b: k.b, clip: k.clip }; }
                else if (at(t, 'dx') !== null) cur.s += ' ';                          // the code of a tool and its name
            }
            if (!x[4]) st.push(k);
        }
        if (st.length || skip || !(out.w > 0) || !(out.h > 0)) throw new Error('The words of the sheet could not be read.');
        return out;
    }
    // the text layer of a PDF: codes are given to the characters as they come, 220 to a font, each font with its table back to the characters. page(p) → the content
    // of one page and the fonts it uses, or null when its text cannot be written; objects(first) → the font objects
    function _layer() {
        var W = G.WTS_schem_sheet && G.WTS_schem_sheet.textW, fonts = [], map = Object.create(null), PER = 220;
        // letters written right to left stand in the file as they are seen, from the left; a reader turns them back
        var RTL = /[\u0590-\u065f\u066a-\u06ef\u06fa-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]+(?: +[\u0590-\u065f\u066a-\u06ef\u06fa-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]+)*/g;
        function width(c) { return Math.round(W(c, 1000, false) / 1.01); }
        function hex(c) { var h = ''; for (var i = 0; i < c.length; i++) h += ('000' + c.charCodeAt(i).toString(16)).slice(-4).toUpperCase(); return h; }
        function code(c) { if (!map[c]) { var f = fonts[fonts.length - 1]; if (!f || f.length >= PER) { f = []; fonts.push(f); } f.push(c); map[c] = [fonts.length - 1, 31 + f.length]; } return map[c]; }
        function num4(v) { return String(Math.round(v * 10000) / 10000); }
        function page(p) {
            var T = p.text, k, used = {}, out = '';
            if (!_isObj(T) || !Array.isArray(T.runs) || !T.runs.length || typeof W !== 'function' || !(T.w > 0) || !(T.h > 0)) return null;
            k = [p.wPt / T.w, 0, 0, -p.hPt / T.h, 0, p.hPt];
            // everything is worked out before a character gets its code, so a page that fails leaves nothing behind
            var ready = T.runs.map(function (r) {
                var chars = Array.from(String(r.s).replace(RTL, function (t) { return Array.from(t).reverse().join(''); })), nat = chars.reduce(function (a, c) { return a + width(c) * r.fs / 1000; }, 0), m = _mul(k, _mul(r.m, [1, 0, 0, -1, 0, 0])), tz = 100 * r.w / nat;
                if (!chars.length || !m.every(_fin) || !_fin(tz) || !(tz > 0) || !_fin(r.fs) || !(r.fs > 0)) throw new Error('text');
                return { chars: chars, m: m, tz: tz, fs: r.fs };
            });
            ready.forEach(function (r) {
                var f = -1, h = '', fl = function () { if (h) out += '/T' + f + ' ' + num4(r.fs) + ' Tf <' + h + '> Tj '; h = ''; };
                out += r.m.map(num4).join(' ') + ' Tm ' + num4(r.tz) + ' Tz ';
                r.chars.forEach(function (c) { var g = code(c); if (g[0] !== f) { fl(); f = g[0]; used[f] = 1; } h += ('0' + g[1].toString(16)).slice(-2); });
                fl(); out += '\n';
            });
            return { ops: '\nq BT 3 Tr\n' + out + 'ET Q', fonts: Object.keys(used).map(Number) };
        }
        function cmap(f) {
            var s = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo <</Registry (Adobe) /Ordering (UCS) /Supplement 0>> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n', a, b;
            for (a = 0; a < f.length; a += 100) { b = f.slice(a, a + 100); s += b.length + ' beginbfchar\n' + b.map(function (c, i) { return '<' + (32 + a + i).toString(16) + '> <' + hex(c) + '>'; }).join('\n') + '\nendbfchar\n'; }
            return s + 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend';
        }
        // four objects a font: the font, its codes, the table back to the characters (a stream), the descriptor
        function objects(first) {
            return fonts.map(function (f, j) {
                var n = first + 4 * j;
                return { font: '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/FirstChar 32/LastChar ' + (31 + f.length) + '/Widths[' + f.map(width).join(' ') + ']/FontDescriptor ' + (n + 3) + ' 0 R/Encoding ' + (n + 1) + ' 0 R/ToUnicode ' + (n + 2) + ' 0 R>>',
                    enc: '<</Type/Encoding/Differences[32 ' + f.map(function (c) { return c === ' ' ? '/space' : '/uni' + hex(c).slice(0, 4); }).join('') + ']>>', cmap: cmap(f),
                    desc: '<</Type/FontDescriptor/FontName/Helvetica/Flags 32/FontBBox[-166 -225 1000 931]/ItalicAngle 0/Ascent 718/Descent -207/CapHeight 718/StemV 88>>' };
            });
        }
        return { page: page, objects: objects };
    }
    function pdf(pages, o) {
        o = o || {};
        pages = _arr(pages);
        if (!pages.length) throw new Error('A PDF needs at least one page.');
        var parts = [], len = 0, off = [], F0 = 4 + 3 * pages.length, LY = _layer(), texts = pages.map(function (p) { try { return LY.page(p); } catch (e) { return null; } }), fonts = LY.objects(F0);
        function put(b) { if (typeof b === 'string') b = _ascii(b); parts.push(b); len += b.length; }
        function obj(i, s) { off[i] = len; put(i + ' 0 obj\n' + s + '\nendobj\n'); }
        function stream(i, dict, bytes) { off[i] = len; put(i + ' 0 obj\n<<' + dict + '/Length ' + bytes.length + '>>\nstream\n'); put(bytes); put('\nendstream\nendobj\n'); }
        put('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
        obj(1, '<</Type/Catalog/Pages 2 0 R>>');
        obj(2, '<</Type/Pages/Count ' + pages.length + '/Kids[' + pages.map(function (p, i) { return (4 + 3 * i) + ' 0 R'; }).join(' ') + ']>>');
        obj(3, '<</Title ' + _hex(o.title || 'Well schematic') + '>>');
        pages.forEach(function (p, i) {
            var k = 4 + 3 * i, W = _n(p.wPt), H = _n(p.hPt), T = texts[i];
            obj(k, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + W + ' ' + H + ']/Resources<</ProcSet[/PDF/ImageC]/XObject<</P ' + (k + 2) + ' 0 R>>' + (T ? '/Font<<' + T.fonts.map(function (j) { return '/T' + j + ' ' + (F0 + 4 * j) + ' 0 R'; }).join('') + '>>' : '') + '>>/Contents ' + (k + 1) + ' 0 R>>');
            stream(k + 1, '', _ascii('q ' + W + ' 0 0 ' + H + ' 0 0 cm /P Do Q' + (T ? T.ops : '')));
            stream(k + 2, '/Type/XObject/Subtype/Image/Width ' + p.w + '/Height ' + p.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode', p.jpeg);
        });
        fonts.forEach(function (f, j) { var k = F0 + 4 * j; obj(k, f.font); obj(k + 1, f.enc); stream(k + 2, '', _ascii(f.cmap)); obj(k + 3, f.desc); });
        var at = len, count = F0 + 4 * fonts.length;
        put('xref\n0 ' + count + '\n0000000000 65535 f \n' + off.slice(1).map(function (v) { return ('000000000' + v).slice(-10) + ' 00000 n \n'; }).join(''));
        put('trailer\n<</Size ' + count + '/Root 1 0 R/Info 3 0 R>>\nstartxref\n' + at + '\n%%EOF\n');
        var out = new Uint8Array(len), q = 0;
        parts.forEach(function (b) { out.set(b, q); q += b.length; });
        return out;
    }

    // ── the schematic file ──────────────────────────────────────────────────────────────────────────────────
    function toFile(M, o) { return JSON.stringify({ format: FORMAT, version: FILE_VERSION, app: 'Well Testing Suite', saved: (o && o.saved) || '', model: M }); }
    function fromFile(text) {
        var S = _S(), x, m, v;
        function no(code, t, errors) { return { ok: false, code: code, text: t, errors: errors || [] }; }
        text = String(text == null ? '' : text).replace(/^\ufeff/, '');
        if (!text.trim()) return no('EMPTY', 'The file is empty.');
        if (text.length > MAX_FILE) return no('TOO_BIG', 'The file is too large to be a schematic file.');
        try { x = JSON.parse(text); } catch (e) { return no('NOT_JSON', 'This is not a schematic file (it could not be read).'); }
        if (!_isObj(x) || x.format !== FORMAT || !_isObj(x.model)) return no('NOT_SCHEMATIC', 'This is not a schematic file of this app.');
        if (!_fin(x.version) || x.version < 1 || Math.floor(x.version) !== x.version) return no('NOT_SCHEMATIC', 'The version of this schematic file could not be read.');
        m = x.model;
        if (x.version > FILE_VERSION || (_fin(m.v) && m.v > 1)) return no('NEWER', 'This file was saved by a newer version of the app. Update the app to open it.');
        if (!S || typeof S.validate !== 'function') return no('INVALID', 'The schematic engine is not loaded.');
        if (JSON.stringify(m).length > (S.CAP_BYTES || 400000)) return no('TOO_BIG', 'The schematic in this file is larger than one well can hold.');
        v = _try(function () { return S.validate(m); }, null);
        if (!v || !v.ok) { var er = _arr(v && v.errors).map(function (e) { return String((e && e.text) || ''); }).filter(Boolean); return no('INVALID', 'The schematic in this file is not valid, so nothing was opened.' + (er[0] ? ' First problem: ' + er[0].replace(/: [^:]* (?:is|are) used\.$/, '.') : ''), er); }
        var N = _try(function () { return S.normalize(m).M; }, null);
        if (!N) return no('INVALID', 'The schematic in this file could not be read.');
        var rows = 0; N.strings.forEach(function (s) { rows += s.rows.length; });
        return { ok: true, M: N, saved: typeof x.saved === 'string' ? x.saved.replace(/[^0-9T:. Z-]/g, '').slice(0, 24) : '', warnings: _arr(v.warnings).map(function (w) { return String((w && w.text) || ''); }).filter(Boolean),
            info: { title: (N.doc && N.doc.title) || '', strings: N.strings.length, rows: rows, revs: _arr(N.revs).length, asm: _arr(N.asm).length } };
    }

    // ── a string inside another one (plan sections 19.4 and 19.10) ──────────────────────────────────────────
    // its fit in the words of WTS_schem.fitAt: the worst row, or its pipe when that row only has no size entered
    function _pipeRow(s) { var S = _S(); return s.rows.filter(function (r) { return !!(S.kindInfo(r.kind, s.role) || {}).pipe; })[0] || null; }
    function _string(M, sid) { return M.strings.filter(function (s) { return s.id === sid; })[0] || null; }
    function innerFit(M, sid, ctx, o) {
        var S = _S(), s = _string(M, sid), x = s ? S.innerOf(M, sid, ctx) : null, pipe = x ? _pipeRow(s) : null, id = x ? x.fit.rowId : null;
        if (x && x.fit.verdict === 'noSize' && pipe) id = pipe.id;
        return id ? S.fitAt(M, id, ctx, { fmt: (o && o.fmt) || G.WTS_schem_fmt }) : null;
    }
    // the shapes of release 6.1: an injection string inside the tubing (string.inject) and a line strapped outside with its size and valve setting
    function _inj(s) { return !!(s && s['in'] && s.inject); }
    function _sized(l) { return _fin(l.od_in) || _fin(l.id_in) || _fin(l.set_psi); }
    function injected(M) { return _arr(M && M.strings).some(_inj) || _arr(M && M.lines).some(_sized); }
    function smallestId(M, ctx, F) {
        var S = _S(), out = { t: '', t2: '', note: '', v: null, v2: null, dp: F.metric() ? 1 : 3 };
        function read(X) { return (_try(function () { return S.stats(X, ctx); }, {}) || {}).minId || {}; }
        // the bore of an injection string is never rounded up: three decimals in mm too, as in its own table
        function own(m) { return _arr(M.strings).some(function (s) { return _inj(s) && s.rows.some(function (r) { return r.id === m.rowId; }); }); }
        function words(m) { return _fin(m.in) ? (own(m) ? _small(F, m.in) : F.dia(m.in)) + (_fin(m.nogo_in) ? ' or less' : '') : ''; }
        var a = read(M), b = _arr(M.strings).some(_inj) ? read(Object.assign({}, M, { strings: M.strings.filter(function (s) { return !_inj(s); }) })) : null, no = _fin(a.nogo_in) ? a.nogo_in : (b && _fin(b.nogo_in) ? b.nogo_in : null);
        out.t = words(a); out.v = _fin(a.in) ? a.in : null; if (own(a)) out.dp = 3;
        if (b) { out.t2 = words(b); out.v2 = _fin(b.in) ? b.in : null; }
        if (no !== null && typeof S.nogoText === 'function') out.note = S.nogoText(no, F);
        return out;
    }
    // an OD that is no named size (coiled tubing of 50 mm) is written as a diameter
    function odName(od, F) { var n = F.sizeName(od); return /[.,]\d{2,}"$/.test(n) ? F.dia(od) : n; }
    // the first size that is missing, when there are no volumes
    function _volWhy(M, s, H) {
        var S = _S();
        function miss(x, keys) {
            var P = S.mainPipe(x), out = '';
            x.rows.forEach(function (r, i) { if (!out && (S.kindInfo(r.kind, x.role) || {}).pipe) keys.forEach(function (k) { if (!out && !_fin(r[k]) && !_fin(P[k])) out = x.name + ' has no ' + (k === 'od_in' ? 'outside' : 'inside') + ' diameter (row ' + (i + 1) + ').'; }); });
            return out;
        }
        return 'No volumes or flow areas: ' + (miss(s, ['od_in', 'id_in']) || miss(H, ['id_in']) || (s.rows.some(function (r) { return (S.kindInfo(r.kind, s.role) || {}).pipe && _fin(r.od_in) && _fin(r.id_in) && !(r.id_in < r.od_in); }) ? 'the inside diameter of ' + s.name + ' is not smaller than its outside diameter.' : '') || s.name + ' is as wide as the bore of ' + H.name + '.');
    }
    // a diameter of a small line: three decimals in mm too (3.861 mm), as the page writes it
    function _small(F, v) { return F.fmt(F.dv(v, 'lengthSmall'), 0, 3) + ' ' + F.lab('lengthSmall', 'in'); }
    // the numbers of WTS_schem.innerOf as rows, one list for the report, the sheet and the workbook: {title, rows:[{k: name, t: text, v, dp, u: number, decimals and
    // unit where the row is one number}], notes:[text]}
    var HOW = { wellhead: 'from the wellhead', sealed: 'sealed hang-off', open: 'hang-off without a seal', none: 'what holds it is not entered' };
    function innerRows(M, sid, ctx, o) {
        var S = _S(), F = (o && o.fmt) || G.WTS_schem_fmt, s = _string(M, sid), H = s && s.in ? _string(M, s.in) : null, x = H && s.rows.length ? S.innerOf(M, sid, ctx) : null, rows = [], notes = [], P, V, A, fit, sq, D, J = _inj(s);
        if (!x) return null;
        P = S.mainPipe(s); V = x.vol; A = x.area; fit = innerFit(M, sid, ctx, { fmt: J ? Object.assign({}, F, { dia: dia }) : F }); D = S.depths(M, null).byString[sid]; sq = F.metric() ? 0 : 3;
        function txt(k, t) { rows.push({ k: k, t: t }); }
        function num(k, v, dp, u) { rows.push({ k: k, t: F.fmt(v, dp, dp) + ' ' + u, v: v, dp: dp, u: u }); }
        function dia(v) { return J ? _small(F, v) : F.dia(v); }                       // the sentences about an injection string write its size as its own rows do
        function vol(k, v) { num(k, F.dv(v, 'volume'), 2, F.lab('volume', 'bbl')); }
        function area(k, v) { num(k, F.dv(F.dv(v, 'lengthSmall'), 'lengthSmall'), sq, F.lab('lengthSmall', 'in') + '\u00b2'); }       // a length times a length
        function name(id) { var f = S.find(M, id); return f ? f.obj.name + ' (row ' + (f.i + 1) + ')' : ''; }
        // an injection string (release 6.1) says first what it is: it is no way of the flow and no job
        if (J) {
            txt('Type', 'Injection string'); txt('OD', _fin(P.od_in) ? _small(F, P.od_in) : 'not entered'); txt('ID', _fin(P.id_in) ? _small(F, P.id_in) : 'not entered');
            if (_fin(s.inject.set_psi)) num('Injection valve opens at', F.dv(s.inject.set_psi, 'pressure'), 0, F.lab('pressure', 'psi')); else txt('Injection valve opens at', 'not entered');
        }
        if (V) { vol('Liquid in the tubing with the string in', V.liquid_bbl); vol('Pipe metal displaced', V.metal_bbl); } else notes.push(_volWhy(M, s, H));
        if (!J) txt('Size', _fin(P.od_in) ? odName(P.od_in, F) + (_fin(P.id_in) ? ', ID ' + F.dia(P.id_in) : ', ID not entered') : 'not entered');
        txt('Hangs', (x.hang.how === 'wellhead' ? '' : 'at ' + F.depth(x.hang.md_ft) + ', ') + (x.hang.how === 'none' && x.hang.rowId ? ((S.find(M, x.hang.rowId) || { obj: {} }).obj.state === 'unset' ? 'its hang-off is unset' : 'nothing to land in there') : HOW[x.hang.how]));
        // one thing a row: two columns of a picture have room for about 32 characters
        txt('Ends', 'at ' + F.depth(D.bot)); if (x.belowHost_ft > 1e-6) txt('End below ' + H.name, F.len(x.belowHost_ft));
        if (_fin(x.toTopPerf_ft)) txt('End ' + (x.toTopPerf_ft < 0 ? 'below' : 'above') + ' the top perforation', F.len(Math.abs(x.toTopPerf_ft)));
        if (fit) txt((_pipeRow(s) || {}).id === fit.rowId ? 'Fit of the pipe' : 'Fit of ' + name(fit.rowId), fit.words);
        if (fit && x.fit.rowId === fit.rowId && _fin(x.fit.clear_in)) txt('Clearance to the tightest known bore', dia(x.fit.clear_in) + (x.fit.upTo ? ' or less' : ''));
        if (x.fit.noOd.length) txt('Fit not checked, no OD entered', (function (n) { return (n.length === 1 ? 'row ' : n.length + ' tools: rows ') + n.slice(0, 6).join(', ') + (n.length > 6 ? ' and ' + (n.length - 6) + ' more' : ''); })(x.fit.noOd.map(function (id) { return S.find(M, id).i + 1; })));      // numbers of the rows of this string: short enough for two columns of a picture
        if (V) {
            vol('Inside the string', V.in_bbl); vol('Between the string and ' + H.name, V.ann_bbl); vol(H.name + ' above the string', V.above_bbl); vol(H.name + ' below the string', V.below_bbl);
            if (V.tail_bbl > 0) vol('Inside the part below ' + H.name + ' (not in the liquid above)', V.tail_bbl);
            vol('Bore of ' + H.name + ' without the string', V.host_bbl); vol('Closed-end displacement', V.closed_bbl);
        }
        if (A && J) { area('Bore area of the injection string', A.in_in2); area('Flow area left in ' + H.name + ' beside it', A.ann_in2); area('Flow area of ' + H.name + ' without the string', A.host_in2); }
        else if (A) { area('Flow area in the string', A.in_in2); area('Flow area between the strings', A.ann_in2); area('Flow area of ' + H.name + ' without the string', A.host_in2); }
        if (x.wtAir_lb > 0) num('Weight in air', F.dv(x.wtAir_lb, 'mass'), 0, F.lab('mass', 'lb')), (function (n) { if (n) txt('Rows with no weight, left out', String(n)); })(s.rows.filter(function (r) { return !_fin(r.wt_ppf); }).length), txt('Weight carried by', x.on === 'wellhead' ? 'its own hanger' : H.name + ' at ' + F.depth(x.hang.md_ft));
        if (fit) notes.push(J && (_pipeRow(s) || {}).id === fit.rowId ? fit.text.replace(/^Coiled tubing \(/, 'Injection string (') : fit.text);
        notes.push('Pipe body only; tools are counted as pipe (screening). The strength of the strings is not checked.');
        return { title: (J && !/injection string/i.test(s.name) ? 'Injection string ' : '') + s.name + ' \u2014 inside ' + H.name, rows: rows, notes: notes };
    }

    // ── tables of plain values, shared by the workbook and the CSV ──────────────────────────────────────────
    // a table = {name, title, cols:[{t, u, dp}], rows:[[text | number | null]]}; dp = decimals of a number column
    function _tables(M, ctx, F) {
        var S = _S(), lu = F.lab('length', 'ft'), su = F.lab('lengthSmall', 'in'), wu = F.lab('linearMass', 'lb/ft'), pu = F.lab('pressure', 'psi'), mt = F.metric();
        var tv = (ctx && typeof ctx.tvdAt === 'function') ? ctx.tvdAt : null, D = S.depths(M, ctx), codes = _try(function () { return S.codes(M); }, {}), byId = {}, sName = {};
        function L(v) { return _fin(v) ? F.dv(v, 'length') : null; }
        function T(v) { var t = (tv && _fin(v)) ? _try(function () { return tv(v); }, NaN) : NaN; return L(t); }
        function q(v, c) { return _fin(v) ? F.dv(v, c) : null; }
        var MD = function (t) { return { t: t, u: lu, dp: 2 }; }, SZ = function (t) { return { t: t, u: su, dp: mt && !injected(M) ? 1 : 3 }; };      // a small line needs three decimals in mm
        var hasJ = M.strings.some(_inj), hasL = _arr(M.lines).some(_sized), SM = function (t) { return { t: t, u: su, dp: 3 }; }, SET = { t: 'Injection valve opens at', u: pu, dp: 0 };      // columns of release 6.1, there only with such a string or line
        var nested = M.strings.some(function (s) { return !!s.in; });      // the column Inside is there only then: every other file stays as it was
        M.strings.forEach(function (s) { sName[s.id] = s.name; s.rows.forEach(function (r) { byId[r.id] = r; }); });
        function str(role) {
            var out = [];
            M.strings.filter(function (s) { return s.role === role; }).forEach(function (s) {
                S.tally(M, s.id, { joints: false }).forEach(function (r) {
                    var x = byId[r.id] || {}, pipe = !!(_try(function () { return S.kindInfo(r.kind, role); }, {}) || {}).pipe;
                    out.push([s.name, r.n, pipe ? '' : (codes[r.id] || ''), r.name, q(r.od, 'lengthSmall'), q(r.id_in, 'lengthSmall'), q(x.wt_ppf, 'linearMass'), x.grade || '', x.conn || '', L(r.len), r.lenNom ? 'placeholder' : '', L(r.top), L(r.bot), T(r.top), r.jointsText && _fin(x.count) ? x.count : null, /^\u2248/.test(r.jointsText || '') ? 'estimated' : (/measured/.test(r.jointsText || '') ? 'measured' : ''),
                        L(r.cum), q(x.rating_psi, 'pressure'), r.grp || '', x.maker || '', x.equip || '', x.partNo || '', x.serial || '', x.note || ''].concat(nested ? [s.in ? sName[s.in] || '' : ''] : [], hasJ ? [_inj(s) ? 'Injection string' : '', _inj(s) ? q(s.inject.set_psi, 'pressure') : null] : []));
                });
            });
            return out;
        }
        var cols = [{ t: 'String' }, { t: 'No.', dp: 0 }, { t: 'Code' }, { t: 'Item' }, SZ('OD'), SZ('ID'), { t: 'Weight', u: wu, dp: 2 }, { t: 'Grade' }, { t: 'Connection' }, MD('Length'), { t: 'Length is' }, MD('Top MD'), MD('Bottom MD'), MD('Top TVD'),
            { t: 'Joints', dp: 0 }, { t: 'Joints are' }, MD('Cumulative length'), { t: 'Rating', u: pu, dp: 0 }, { t: 'Group' }, { t: 'Maker' }, { t: 'Type or model' }, { t: 'Part number' }, { t: 'Serial number' }, { t: 'Note' }].concat(nested ? [{ t: 'Inside' }] : [], hasJ ? [{ t: 'String is' }, SET] : []);
        var casing = M.strings.filter(function (s) { return s.role === 'casing'; }).map(function (s) { var p = S.mainPipe(s), d = D.byString[s.id];
            return [s.name, _fin(p.od_in) ? F.sizeName(p.od_in) : '', q(p.od_in, 'lengthSmall'), q(p.id_in, 'lengthSmall'), q(p.wt_ppf, 'linearMass'), p.grade || '', p.conn || '', _fin(s.hole_in) ? F.sizeName(s.hole_in) : '', L(d.top), s.rows.length ? L(d.bot) : null, s.rows.length ? T(d.bot) : null, L(s.toc_ft)]; });
        if (M.openHole && S.openHoleShown(M)) casing.push(['Open hole', '', null, null, null, '', '', F.sizeName(M.openHole.dia_in), L(_try(function () { return S.openHoleTop(M); }, null)), L(M.openHole.td_ft), T(M.openHole.td_ft), null]);
        var pr = _try(function () { return S.protectors(M); }, {}), pn = _try(function () { return S.perfNames(M); }, {}), KIND = { hyd: 'Hydraulic', elec: 'Electric', fibre: 'Fibre-optic', chem: 'Chemical' };
        var lines = _arr(M.lines).map(function (l) {
            var p = _try(function () { return S.linePath(M, l.id); }, {}), m = _arr(pr.lines).filter(function (x) { return x.id === l.id; })[0] || {}, r = byId[l.toRow];
            return [l.name || KIND[l.kind] || 'Line', KIND[l.kind] || '', sName[l.sid] || '', l.side === 'R' ? 'Right' : 'Left', _fin(l.ch) ? l.ch : 1, r ? ((codes[l.toRow] ? codes[l.toRow] + ' ' : '') + r.name) : '', L(p.end_ft), L(p.len_ft), _arr(p.rows).length,
                _arr(p.feed).map(function (id) { return codes[id] || (byId[id] || {}).name || ''; }).filter(Boolean).join(', '), _fin(m.cross) ? m.cross : null, _fin(m.mid) ? m.mid : null].concat(hasL ? [q(l.od_in, 'lengthSmall'), q(l.id_in, 'lengthSmall'), q(l.set_psi, 'pressure'), p.hung ? L(p.top_ft) : null] : []);
        });
        var perfs = _arr(M.perfs).slice().sort(function (a, b) { return a.top_ft - b.top_ft; }).map(function (p) { return [pn[p.id] || '', p.name || '', L(p.top_ft), L(p.bot_ft), L(p.bot_ft - p.top_ft), T(p.top_ft), T(p.bot_ft), _fin(p.spf) ? (mt ? p.spf / 0.3048 : p.spf) : null, _fin(p.phase) ? p.phase : null, { open: 'Open', squeezed: 'Squeezed', planned: 'Planned' }[p.status] || '']; });
        var R = (G.WTS_schem_lib && G.WTS_schem_lib.ROCKS) || {}, rock = function (k) { var e = Array.isArray(R) ? R.filter(function (x) { return x && x.key === k; })[0] : (Object.prototype.hasOwnProperty.call(R, k) ? R[k] : null); return (e && e.name) || k || ''; };
        return { tally: { name: 'Tally', cols: cols, rows: str('tubing').concat(str('casing')) },
            casing: { name: 'Casing', cols: [{ t: 'String' }, { t: 'Size' }, SZ('OD'), SZ('ID'), { t: 'Weight', u: wu, dp: 2 }, { t: 'Grade' }, { t: 'Connection' }, { t: 'Hole' }, MD('Top MD'), MD('Shoe MD'), MD('Shoe TVD'), MD('Cement top MD')], rows: casing },
            lines: { name: 'Lines', cols: [{ t: 'Line' }, { t: 'Type' }, { t: 'On string' }, { t: 'Side' }, { t: 'Channels', dp: 0 }, { t: 'Ends at' }, MD('End MD'), MD('Length'), { t: 'Rows passed', dp: 0 }, { t: 'Feed-through not entered at' }, { t: 'Protectors across couplings', dp: 0 }, { t: 'Mid-joint protectors', dp: 0 }].concat(hasL ? [SM('OD'), SM('ID'), SET, MD('Starts below the wellhead at MD')] : []), rows: lines },
            perfs: { name: 'Perforations', cols: [{ t: 'Interval' }, { t: 'Name' }, MD('Top MD'), MD('Bottom MD'), MD('Length'), MD('Top TVD'), MD('Bottom TVD'), { t: mt ? 'Shots per m' : 'Shots per ft', dp: 1 }, { t: 'Phasing', u: '\u00b0', dp: 0 }, { t: 'Status' }], rows: perfs },
            forms: { name: 'Formations', cols: [{ t: 'Formation' }, { t: 'Rock' }, MD('Top MD'), MD('Base MD'), MD('Top TVD')], rows: _arr(M.forms).map(function (f) { return [f.name || '', rock(f.rock), L(f.top_ft), L(f.bot_ft), T(f.top_ft)]; }) },
            survey: { name: 'Survey', cols: [MD('MD'), { t: 'Inclination', u: '\u00b0', dp: 2 }, { t: 'Azimuth', u: '\u00b0', dp: 2 }, MD('TVD'), MD('North'), MD('East')], rows: _arr(M.survey && M.survey.rows).map(function (r) {
                var a = (ctx && ctx.path && typeof ctx.path.at === 'function') ? _try(function () { return ctx.path.at(r.md_ft); }, {}) : {}; return [L(r.md_ft), r.inc_deg, _fin(r.azi_deg) ? r.azi_deg : null, L(a.tvd), L(a.n), L(a.e)]; }) } };
    }
    function _head(c) { return c.t + (c.u ? ' (' + c.u + ')' : ''); }

    // ── workbook ────────────────────────────────────────────────────────────────────────────────────────────
    function book(M, ctx, o) {
        o = o || {};
        var S = _S(), F = o.fmt || G.WTS_schem_fmt, t = _tables(M, ctx, F), title = (M.doc && M.doc.title) || (o.client && o.client.well) || 'Well schematic', nested = M.strings.some(function (s) { return !!s.in; }), D0 = nested ? S.depths(M, null) : null;
        function sheet(x, empty) {
            var rows = [x.cols.map(function (c) { return { v: _head(c), s: 'header' }; })];
            x.rows.forEach(function (r) { rows.push(r.map(function (v, j) { return v === '' ? null : (_fin(v) ? { v: v, s: 'dp' + (x.cols[j].dp || 0) } : v); })); });
            if (!x.rows.length) rows.push([empty]);
            return { name: x.name, rows: rows, freeze: { rows: 1 }, print: { landscape: 'auto', titleRows: 1 } };
        }
        var ch = _try(function () { return S.checks(M, ctx, { fmt: F, ignored: true }); }, null), SEV = { error: 'Error', warn: 'Warning', note: 'Note' }, crow = [[{ v: 'Severity', s: 'header' }, { v: 'Check', s: 'header' }, { v: 'State', s: 'header' }]];
        if (ch === null) crow.push(['', 'The checks could not be made.', '']); else ch.forEach(function (c) { crow.push([SEV[c.sev] || '', String(c.text), c.ignored ? 'Dismissed by the user' : (c.sev === 'note' ? 'For information' : 'Open')]); });
        if (ch && !ch.length) crow.push(['', 'No checks to list.', '']);
        var st = _try(function () { return S.stats(M, ctx); }, {}), lo = _try(function () { return S.leftOut(M); }, {}), c = o.client || {}, d = M.doc || {}, revs = _arr(M.revs), last = revs[revs.length - 1], info = [[{ v: title, s: 'title' }], []];
        function kv(k, v, dp, u) { if (v === '' || v == null) return; info.push([k, _fin(v) ? { v: v, s: 'dp' + (dp || 0) } : String(v), u || '']); }
        var lu = F.lab('length', 'ft'), len = function (k, v) { if (_fin(v)) kv(k, F.dv(v, 'length'), 2, lu); };
        kv('Well', c.well); kv('Field', c.field); kv('Client', c.client); kv('Operator', c.operator); kv('Rig', c.rig); kv('Country', c.country);
        kv('Title', d.title); kv('Drawing number', d.no); kv('Drawn by', d.by); kv('Checked by', d.chk); kv('Approved by', d.app); kv('Status', d.status);
        var rt = _try(function () { return G.WTS_schem_sheet.revText(M, c); }, null) || { n: 0, text: last ? last.rev : 'Not issued' };
        kv('Revision', rt.text + (last && last.status && !rt.n ? ' (' + last.status + ')' : ''));
        if (rt.n) kv('Changes since that revision', rt.n, 0);
        kv('Exported', o.date); kv('Unit system', F.metric() ? 'Metric' : 'Imperial');
        kv('Depth reference', M.ref.datum + (M.ref.name ? ' ' + M.ref.name : '')); len('Reference elevation', M.ref.elev_ft); len(M.ref.offshore ? 'Seabed level' : 'Ground level', M.ref.gl_ft); len('Water depth', M.ref.water_ft);
        len('Total depth MD', st.td); len('Deepest casing shoe MD', st.deepestShoe); if (!nested) len('Inner string bottom MD', st.stringBot);
        else M.strings.forEach(function (s) { if (s.role === 'tubing' && s.rows.length) len('Bottom of ' + s.name + (s.in ? ', ' + (_inj(s) ? 'injection string ' : '') + 'inside ' + (_string(M, s.in) || {}).name : '') + ', MD', D0.byString[s.id].bot); });
        _arr(M.plugs).forEach(function (p) { len('Plug: ' + (p.name || p.kind) + ', top MD', p.top_ft); });
        _arr(M.marks).forEach(function (p) { len('Reference depth: ' + (p.name || 'mark') + ' MD', p.md_ft); });
        if (_fin(st.wtAir_lb) && st.wtAir_lb > 0) { kv('Weight of the inner strings in air (screening)', F.dv(st.wtAir_lb, 'mass'), 0, F.lab('mass', 'lb')); if (lo.wt) kv('Rows left out of that weight (no weight entered)', lo.wt, 0); }
        if (_fin(st.capTbg_bbl)) { kv((nested ? 'Volume of the tubing bore' : 'Volume of the inner strings') + ' (screening)', F.dv(st.capTbg_bbl, 'volume'), 2, F.lab('volume', 'bbl')); if (lo.id) kv('Rows left out of that volume (no inside diameter entered)', lo.id, 0); }
        if (_fin(st.capAnn_bbl)) { kv('Annulus volume ' + (st.fit && st.fit.rowId ? 'above the packer' : 'down to the string bottom') + ' (screening)', F.dv(st.capAnn_bbl, 'volume'), 2, F.lab('volume', 'bbl')); if (lo.noOd) kv('Rows without an OD, counted as pipe there', lo.noOd, 0); }
        if (st.minId && _fin(st.minId.in)) { var sm = smallestId(M, ctx, F); kv('Smallest entered ID', F.dv(st.minId.in, 'lengthSmall'), sm.dp, F.lab('lengthSmall', 'in')); if (sm.v2 !== null) kv('Smallest entered ID without the injection string', F.dv(sm.v2, 'lengthSmall'), F.metric() ? 1 : 3, F.lab('lengthSmall', 'in')); if (sm.note) info.push([sm.note]); if (lo.noId) kv('Rows without an ID, not in that comparison', lo.noId, 0); }
        if (nested) M.strings.forEach(function (s) {
            var t = s.in ? innerRows(M, s.id, ctx, { fmt: F }) : null;
            if (!t) return;
            info.push([]); info.push([{ v: t.title, s: 'header' }]);
            t.rows.forEach(function (r) { if (_fin(r.v)) kv(r.k, r.v, r.dp, r.u); else kv(r.k, r.t); });
            t.notes.forEach(function (x) { info.push([x]); });
        });
        _arr(d.notes).forEach(function (x, i) { kv('Drawing note ' + (i + 1), x); });
        if (revs.length) { info.push([]); info.push(['Revision', 'Date', 'Status', 'Description', 'By'].map(function (x) { return { v: x, s: 'header' }; })); revs.forEach(function (r) { info.push([r.rev, r.date || null, r.status || null, r.desc || null, r.by || null]); }); }
        var CH = rt.n ? _try(function () { return G.WTS_schem_sheet.changes(M, c); }, null) : null;
        if (CH && CH.items.length) { info.push([]); info.push([{ v: 'Changes since revision ' + CH.since, s: 'header' }]); CH.items.forEach(function (i) { info.push([G.WTS_schem_sheet.changeText(i, F)]); }); }
        info.push([]); info.push(['Lengths marked "placeholder" stand in until the real length is entered. Weights, volumes, fits and protector counts are screening values, not a design check.']);
        var sheets = [sheet(t.tally, 'No rows yet.'), sheet(t.casing, 'No casing strings yet.'), sheet(t.lines, 'No lines or cables.'), sheet(t.perfs, 'No perforations.'), sheet(t.forms, 'No formations.'),
            { name: 'Checks', rows: crow, cols: [12, 100, 22], freeze: { rows: 1 }, print: { landscape: true, titleRows: 1 } }, { name: 'Information', rows: info, cols: [44, 34, 14, 40, 16] }];
        if (t.survey.rows.length) sheets.push(sheet(t.survey, ''));
        if (o.picture && o.picture.png) sheets.push({ name: 'Drawing', rows: [[{ v: title, s: 'title' }]], pictures: [{ png: o.picture.png, w: o.picture.w, h: o.picture.h, at: { col: 0, row: 2 } }] });
        return { title: title, props: { title: title }, sheets: sheets };
    }
    function workbook(M, ctx, o) {
        var X = G.WTS_xlsx;
        if (!X || typeof X.build !== 'function') return { ok: false, text: 'The workbook writer is not loaded.' };
        var r; try { r = X.build(book(M, ctx, o), { now: (o && o.now) || '2026-01-01T00:00:00Z', pageSize: (M.sheet && /^(Letter|Tabloid)$/.test(M.sheet.paper)) ? 'Letter' : 'A4' }); } catch (e) { r = null; }
        return (r && r.ok) ? { ok: true, bytes: r.bytes, sheets: r.sheets, warnings: r.warnings || [] } : { ok: false, text: 'The workbook could not be built.' };
    }

    // ── CSV: the cell rule of the app's own CSV exports (quotes, no cell a spreadsheet would take for a formula) ──
    function csv(M, ctx, o) {
        var F = (o && o.fmt) || G.WTS_schem_fmt, t = _tables(M, ctx, F).tally, dc = !!_try(function () { return F.dc(); }, false), sep = dc ? ';' : ',';
        function cell(v, c) {
            if (_fin(v)) { var s = String(+v.toFixed(c.dp || 0)); return dc ? s.replace('.', ',') : s; }
            s = v == null ? '' : String(v);
            if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
            return /[",;\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        }
        // a line with a size or a setting (release 6.1) follows the strings, one row each: size, start, end, valve setting; other wells have the same file as before
        var sized = _arr(M.lines).filter(_sized);
        if (sized.length) {
            var S = _S(), at = {}, has = t.cols.some(function (c) { return c.t === 'String is'; }), q = function (v, k) { return _fin(v) ? F.dv(v, k) : null; };
            if (!has) { t.cols = t.cols.concat([{ t: 'String is' }, { t: 'Injection valve opens at', u: F.lab('pressure', 'psi'), dp: 0 }]); t.rows = t.rows.map(function (r) { return r.concat(['', null]); }); }
            t.cols.forEach(function (c, i) { at[c.t] = i; });
            sized.forEach(function (l) {
                var p = _try(function () { return S.linePath(M, l.id); }, {}) || {}, r = t.cols.map(function () { return ''; }), put = function (k, v) { r[at[k]] = v; };
                put('String', (_string(M, l.sid) || {}).name || ''); put('Item', l.name || 'Line'); put('Length', q(p.len_ft, 'length')); put('Top MD', q(p.top_ft, 'length')); put('Bottom MD', q(p.end_ft, 'length'));
                put('OD', q(l.od_in, 'lengthSmall')); put('ID', q(l.id_in, 'lengthSmall')); put('String is', 'Line strapped outside'); put('Injection valve opens at', q(l.set_psi, 'pressure'));
                t.rows.push(r);
            });
        }
        return [t.cols.map(function (c) { return cell(_head(c), c); }).join(sep)].concat(t.rows.map(function (r) { return r.map(function (v, j) { return cell(v, t.cols[j]); }).join(sep); })).join('\r\n') + '\r\n';
    }

    // ── names, saving, clipboard ────────────────────────────────────────────────────────────────────────────
    function _slug(s, max) { s = String(s == null ? '' : s); if (typeof s.normalize === 'function') s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return s.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/, ''); }
    function fileName(kind, ext, o) { o = o || {}; return [_slug(o.well, 48) || 'Well', _slug(o.rev, 12) ? 'Rev-' + _slug(o.rev, 12) : '', (_slug(kind, 30) || 'schematic') + (o.n ? '-' + o.n : '')].filter(Boolean).join('_') + ext; }
    function save(blob, name, accept) {
        try {
            if (typeof saveBlobWithDialog === 'function') return Promise.resolve(saveBlobWithDialog(blob, name, accept)).then(function (v) { return v !== false; });   // eslint-disable-line no-undef
            var a = document.createElement('a'); a.href = G.URL.createObjectURL(blob); a.download = name; a.click();       // the address lives as long as the page
            return Promise.resolve(true);
        } catch (e) { return Promise.reject(new Error('The file could not be saved in this browser.')); }
    }
    var NO_COPY = 'Copying a picture is not possible here. Save the drawing as a PNG instead.';
    function copyPicture(makeBlob) {
        var nav = G.navigator, CI = G.ClipboardItem, ok = { ok: true, text: 'The drawing was copied.' }, no = function () { return { ok: false, text: NO_COPY }; };
        if (!nav || !nav.clipboard || typeof nav.clipboard.write !== 'function' || typeof CI !== 'function') return Promise.resolve({ ok: false, text: NO_COPY });
        var item = null;
        // the item is made now, inside the press, with the picture still to come (some browsers refuse a later one)
        try { item = new CI({ 'image/png': makeBlob() }); } catch (e) { item = null; }
        try { return (item ? nav.clipboard.write([item]) : makeBlob().then(function (b) { return nav.clipboard.write([new CI({ 'image/png': b })]); })).then(function () { return ok; }, no); } catch (e2) { return Promise.resolve(no()); }
    }

    G.WTS_schem_io = Object.assign(G.WTS_schem_io || {}, { FORMAT: FORMAT, FILE_VERSION: FILE_VERSION, EXT: EXT, pdf: pdf, textRuns: textRuns, toFile: toFile, fromFile: fromFile, book: book, workbook: workbook, csv: csv, fileName: fileName, save: save, copyPicture: copyPicture, injected: injected, smallestId: smallestId, innerRows: innerRows, innerFit: innerFit, odName: odName });
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_schem_io, fails = [];
    if (!X) fails.push('namespace');
    else {
        var b = X.pdf([{ jpeg: new Uint8Array([255, 216, 255, 217]), w: 1, h: 1, wPt: 595.276, hPt: 841.89 }], { title: 'A' }), t = '';
        for (var i = 0; i < b.length; i++) t += String.fromCharCode(b[i]);
        var at = +(/startxref\n(\d+)/.exec(t) || [])[1];
        if (t.slice(at, at + 4) !== 'xref' || t.indexOf('/Length 4>>') < 0) fails.push('pdf');
        if (X.fileName('sheets', '.pdf', { well: 'Example well A-1', rev: 'B' }) !== 'Example-well-A-1_Rev-B_sheets.pdf') fails.push('file name');
        if (X.fromFile('{').code !== 'NOT_JSON' || X.fromFile('{}').code !== 'NOT_SCHEMATIC') fails.push('file check');
    }
    if (fails.length && typeof console !== 'undefined') console.error('[schem-io self-test] FAILED: ' + fails.join(', '));
})();
