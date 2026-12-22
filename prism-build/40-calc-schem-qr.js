// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — QR code encoder (schem-qr), release 6.0
// docs/WELL-SCHEMATIC-PLAN.md section 11 and section 15 'P5'. Used by the assembly-record sheet of the Well Schematic Builder.
//
// PURPOSE
//   A small QR code encoder (ISO/IEC 18004, model 2, byte mode, versions 1 to 40, error correction L / M / Q / H). Pure: no DOM,
//   no storage, no timers, no clock; the same text and options always give the same symbol. No page in window.WTS_calcRegistry.
//
// PUBLIC API (window.WTS_qr)
//   encode(text, {ec:'M', minVersion:1, mask}) → matrix | null
//     matrix = an array of `size` rows of 0 / 1 (1 = dark), without the quiet zone, and with the properties
//     {version, ec, mask, size, bytes}. The text is written as UTF-8. null: the text is empty of meaning for a symbol (not a string),
//     or longer than version 40 holds at that level (capacity()).
//   capacity(version, ec) → bytes that fit in byte mode
//   svg(matrix, size, {quiet:4, dark, light, title}) → SVG string of `size` px, the quiet zone inside (4 modules by the standard)
//   path(matrix, quiet) → the SVG path data of the dark modules, one unit per module (a caller that draws its own frame)
//
// VERIFICATION
//   In development every version and level was decoded by a separate reader, at the shortest and the longest payload of each version and at
//   every payload length up to 300 bytes. (Version 23, level L only after one alignment centre in that reader's own table was put right: 78, the
//   equal spacing the standard uses, not 74.) The committed test (tests/schem-p5-qr.test.js) reads the symbols back on its own:
//   format and version words, the codeword path, the Reed-Solomon syndromes of every block, and the bytes.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var SVG_NS = 'http:' + '//www' + '.w3.org/2000/svg';

    var LEVELS = { L: 1, M: 0, Q: 3, H: 2 };                 // the two level bits of the format word
    // error-correction codewords per block, and the number of blocks, for versions 1 to 40
    var ECC = {
        L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
        M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
        Q: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
        H: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
    };
    var BLOCKS = {
        L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
        M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
        Q: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
        H: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
    };

    // ── the field of 256 elements (polynomial 0x11d) and the Reed-Solomon remainder ─────────────────────────
    var EXP = [], LOG = [];
    (function () { var x = 1, i; for (i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
    function _mul(a, b) { return (a && b) ? EXP[LOG[a] + LOG[b]] : 0; }
    var GEN = {};
    function _generator(n) {                                  // coefficients after the leading 1, highest power first
        if (GEN[n]) return GEN[n];
        var g = [1], i, j;
        for (i = 0; i < n; i++) { var h = g.concat([0]); for (j = 0; j < g.length; j++) h[j + 1] ^= _mul(g[j], EXP[i]); g = h; }
        return (GEN[n] = g.slice(1));
    }
    function _remainder(data, n) {
        var g = _generator(n), r = [], i, j;
        for (i = 0; i < n; i++) r.push(0);
        for (i = 0; i < data.length; i++) { var f = data[i] ^ r.shift(); r.push(0); if (f) for (j = 0; j < n; j++) r[j] ^= _mul(g[j], f); }
        return r;
    }

    // ── sizes ──────────────────────────────────────────────────────────────────────────────────────────────
    function _align(v) {                                      // centres of the alignment patterns
        if (v === 1) return [];
        var n = Math.floor(v / 7) + 2, last = v * 4 + 10, step = v === 32 ? 26 : Math.ceil((last - 6) / (2 * n - 2)) * 2, out = [], p;
        for (p = last; out.length < n - 1; p -= step) out.unshift(p);
        return [6].concat(out);
    }
    function _rawBits(v) {                                    // modules left for data and error correction
        var n = v * 4 + 17, a = v === 1 ? 0 : Math.floor(v / 7) + 2;
        var used = 3 * 64 + 2 * 15 + 1 + 2 * (n - 16);        // finders with separators, format words with the dark module, timing
        if (a) used += (a * a - 3) * 25 - 2 * (a - 2) * 5;    // alignment patterns; those on a timing line share 5 modules with it
        if (v >= 7) used += 36;
        return n * n - used;
    }
    function _dataWords(v, ec) { return (_rawBits(v) >> 3) - ECC[ec][v - 1] * BLOCKS[ec][v - 1]; }
    function capacity(v, ec) {
        ec = LEVELS[ec] === undefined ? 'M' : ec;
        if (!(v >= 1 && v <= 40 && Math.floor(v) === v)) return 0;
        return Math.floor((_dataWords(v, ec) * 8 - 4 - (v < 10 ? 8 : 16)) / 8);
    }
    function _utf8(s) {
        var out = [], i, c, d;
        for (i = 0; i < s.length; i++) {
            c = s.charCodeAt(i);
            if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length && (d = s.charCodeAt(i + 1)) >= 0xdc00 && d < 0xe000) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; }
            else if (c >= 0xd800 && c < 0xe000) c = 0xfffd;    // half a pair: the replacement character
            if (c < 0x80) out.push(c);
            else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
            else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
            else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
        }
        return out;
    }

    // ── codewords ──────────────────────────────────────────────────────────────────────────────────────────
    function _codewords(bytes, v, ec) {
        var bits = [], i, j, total = _dataWords(v, ec), words = [];
        function put(val, n) { for (var k = n - 1; k >= 0; k--) bits.push(val >>> k & 1); }
        put(4, 4); put(bytes.length, v < 10 ? 8 : 16);
        for (i = 0; i < bytes.length; i++) put(bytes[i], 8);
        put(0, Math.min(4, total * 8 - bits.length));
        while (bits.length % 8) bits.push(0);
        for (i = 0; i < bits.length; i += 8) { var w = 0; for (j = 0; j < 8; j++) w = w << 1 | bits[i + j]; words.push(w); }
        for (i = 0; words.length < total; i++) words.push(i % 2 ? 0x11 : 0xec);
        // split into blocks (the short ones first), add the error correction, interleave
        var nb = BLOCKS[ec][v - 1], ne = ECC[ec][v - 1], raw = _rawBits(v) >> 3, short = Math.floor(raw / nb) - ne, nShort = nb - raw % nb, D = [], R = [], at = 0, out = [];
        for (i = 0; i < nb; i++) { var d = words.slice(at, at += short + (i < nShort ? 0 : 1)); D.push(d); R.push(_remainder(d, ne)); }
        for (j = 0; j <= short; j++) for (i = 0; i < nb; i++) if (j < D[i].length) out.push(D[i][j]);
        for (j = 0; j < ne; j++) for (i = 0; i < nb; i++) out.push(R[i][j]);
        return out;
    }

    // ── the symbol ─────────────────────────────────────────────────────────────────────────────────────────
    function _bch(val, poly, n) { var r = val << n, top = poly.toString(2).length; while (r.toString(2).length >= top && r) r ^= poly << (r.toString(2).length - top); return val << n | r; }
    function _formatWord(ec, mask) { return _bch(LEVELS[ec] << 3 | mask, 0x537, 10) ^ 0x5412; }
    function _versionWord(v) { return _bch(v, 0x1f25, 12); }
    var MASKS = [
        function (r, c) { return (r + c) % 2 === 0; }, function (r) { return r % 2 === 0; }, function (r, c) { return c % 3 === 0; }, function (r, c) { return (r + c) % 3 === 0; },
        function (r, c) { return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; }, function (r, c) { return r * c % 2 + r * c % 3 === 0; },
        function (r, c) { return (r * c % 2 + r * c % 3) % 2 === 0; }, function (r, c) { return ((r + c) % 2 + r * c % 3) % 2 === 0; }
    ];
    function _grid(n, v) { var g = [], i, j; for (i = 0; i < n; i++) { g.push([]); for (j = 0; j < n; j++) g[i].push(v); } return g; }
    function _frame(v) {                                      // m = modules, f = 1 where a function pattern (or its reserved room) is
        var n = v * 4 + 17, m = _grid(n, 0), f = _grid(n, 0), i, j;
        function set(r, c, on) { if (r >= 0 && c >= 0 && r < n && c < n) { m[r][c] = on ? 1 : 0; f[r][c] = 1; } }
        for (i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
        [[3, 3], [3, n - 4], [n - 4, 3]].forEach(function (p) {
            for (i = -4; i <= 4; i++) for (j = -4; j <= 4; j++) { var d = Math.max(Math.abs(i), Math.abs(j)); set(p[0] + i, p[1] + j, d !== 2 && d !== 4); }
        });
        var A = _align(v);
        A.forEach(function (r, a) {
            A.forEach(function (c, b) {
                if ((a === 0 && b === 0) || (a === 0 && b === A.length - 1) || (a === A.length - 1 && b === 0)) return;
                for (i = -2; i <= 2; i++) for (j = -2; j <= 2; j++) set(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
            });
        });
        for (i = 0; i < 9; i++) { if (i !== 6) { f[8][i] = 1; f[i][8] = 1; } }          // room for the format words
        for (i = 0; i < 8; i++) { f[8][n - 1 - i] = 1; f[n - 1 - i][8] = 1; }
        set(n - 8, 8, true);                                                            // the module that is always dark
        if (v >= 7) { var w = _versionWord(v); for (i = 0; i < 18; i++) { var on = w >> i & 1, a1 = Math.floor(i / 3), b1 = n - 11 + i % 3; set(a1, b1, on); set(b1, a1, on); } }
        return { n: n, m: m, f: f };
    }
    function _format(m, n, ec, mask) {
        var w = _formatWord(ec, mask), i, b;
        for (i = 0; i < 15; i++) {
            b = w >> i & 1;
            // copy 1 around the top-left finder, copy 2 beside the other two
            if (i < 6) m[i][8] = b; else if (i < 8) m[i + 1][8] = b; else if (i === 8) m[8][7] = b; else m[8][14 - i] = b;
            if (i < 8) m[8][n - 1 - i] = b; else m[n - 15 + i][8] = b;
        }
        m[n - 8][8] = 1;
    }
    function _fill(F, words) {
        var n = F.n, k = 0, col, i, j, up = true;
        for (col = n - 1; col > 0; col -= 2) {
            if (col === 6) col--;
            for (i = 0; i < n; i++) for (j = 0; j < 2; j++) {
                var r = up ? n - 1 - i : i, c = col - j;
                if (F.f[r][c]) continue;
                F.m[r][c] = k < words.length * 8 ? words[k >> 3] >> (7 - (k & 7)) & 1 : 0;
                k++;
            }
            up = !up;
        }
    }
    // the penalty score of the standard: runs, blocks, finder-like runs, balance
    function _penalty(m) {
        var n = m.length, s = 0, dark = 0, i, j, t;
        function line(get) {
            var run = 0, prev = -1, bits = '', k, x;
            for (k = 0; k < n; k++) { x = get(k); bits += x; if (x === prev) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { prev = x; run = 1; } }
            for (k = bits.indexOf('1011101'); k !== -1; k = bits.indexOf('1011101', k + 1)) {      // outside the symbol is light
                if (/^0*$/.test(bits.slice(Math.max(0, k - 4), k)) || /^0*$/.test(bits.slice(k + 7, k + 11))) s += 40;
            }
        }
        for (i = 0; i < n; i++) { (function (r) { line(function (k) { return m[r][k]; }); line(function (k) { return m[k][r]; }); })(i); }
        for (i = 0; i < n; i++) for (j = 0; j < n; j++) { t = m[i][j]; dark += t; if (i && j && t === m[i - 1][j] && t === m[i][j - 1] && t === m[i - 1][j - 1]) s += 3; }
        return s + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
    }
    function encode(text, o) {
        o = o || {};
        if (typeof text !== 'string') return null;
        var ec = LEVELS[o.ec] === undefined ? 'M' : o.ec, bytes = _utf8(text), v = (o.minVersion >= 1 && o.minVersion <= 40) ? Math.floor(o.minVersion) : 1;
        while (v <= 40 && capacity(v, ec) < bytes.length) v++;
        if (v > 40) return null;
        var F = _frame(v), best = null, pick = -1, low = Infinity, k;
        _fill(F, _codewords(bytes, v, ec));
        for (k = 0; k < 8; k++) {
            if (o.mask >= 0 && o.mask <= 7 && k !== Math.floor(o.mask)) continue;
            var m = F.m.map(function (row, r) { return row.map(function (x, c) { return (!F.f[r][c] && MASKS[k](r, c)) ? 1 - x : x; }); });
            _format(m, F.n, ec, k);
            var p = _penalty(m);
            if (p < low) { low = p; best = m; pick = k; }
        }
        best.version = v; best.ec = ec; best.mask = pick; best.size = F.n; best.bytes = bytes.length;
        return best;
    }

    // ── drawing ────────────────────────────────────────────────────────────────────────────────────────────
    function _esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function path(m, quiet) {
        var q = quiet >= 0 ? +quiet : 4, d = '';
        (m || []).forEach(function (row, r) {
            for (var c = 0, e; c < row.length; c = e + 1) { e = c; if (!row[c]) continue; while (row[e + 1]) e++; d += 'M' + (c + q) + ' ' + (r + q) + 'h' + (e - c + 1) + 'v1h-' + (e - c + 1) + 'z'; }
        });
        return d;
    }
    function svg(m, size, o) {
        o = o || {};
        if (!Array.isArray(m) || !m.length) return '';
        var q = o.quiet >= 0 ? +o.quiet : 4, n = m.length + 2 * q, px = size > 0 ? +size : n * 4;
        return '<svg xmlns="' + SVG_NS + '" width="' + px + '" height="' + px + '" viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges" role="img" aria-label="' + _esc(o.title || 'QR code') + '">' +
            '<rect width="' + n + '" height="' + n + '" fill="' + _esc(o.light || '#ffffff') + '"/><path d="' + path(m, q) + '" fill="' + _esc(o.dark || '#000000') + '"/></svg>';
    }

    G.WTS_qr = Object.assign(G.WTS_qr || {}, { encode: encode, capacity: capacity, svg: svg, path: path, LEVELS: ['L', 'M', 'Q', 'H'], MAX_VERSION: 40 });
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, Q = G.WTS_qr, fails = [];
    var m = Q.encode('A-001 REV A', { ec: 'M' });
    if (!m || m.version !== 1 || m.length !== 21) fails.push('version 1');
    if (Q.capacity(40, 'L') !== 2953 || Q.capacity(1, 'H') !== 7 || Q.capacity(10, 'M') !== 213) fails.push('capacity');
    if (Q.encode(new Array(2955).join('x'), { ec: 'L' }) !== null) fails.push('too long');
    if (fails.length && typeof console !== 'undefined') console.error('[schem-qr self-test] FAILED: ' + fails.join(', '));
})();
