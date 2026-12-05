// prism-build/40-calc-zip.js — release 5.1 lane 5.1/L1 (docs/V5X-PLAN.md §5.1-3 C51-1, 51-D2; fixture tests/_v5x-51-shapes.js F2 / F2b).
// The one stored-ZIP writer / reader of the app, with CRC-32 (ISO-HDLC, reflected 0xEDB88320; check value "123456789" → 0xCBF43926).
// Moved here from 65-modbus-bridge-setup.js (5.0: crc32 l. 350, zip l. 357-388). 65 keeps WTS_modbusBridgeSetup.zip / crc32 as thin delegates
// with the same bytes (pinned against the frozen copy tests/_zip65-v50.js). Used by WTS_xlsx (.xlsx workbook), WTS_docx (.docx) and the bridge
// package. Round 9 (discovered by concat-round9.js; the 40- prefix loads it before its users); data module, no page, no registry entry.
//
// API
//   WTS_zip.crc32(bytes) → uint32
//   WTS_zip.utf8(str) → Uint8Array
//   WTS_zip.write(entries, opts) → Uint8Array
//       entries [{name, data: string | Uint8Array | number[], mode?}]; opts {dos:{date, time}|null, date: Date|null, unix: boolean}
//       DOS stamp: dos given → those raw fields; else date → LOCAL getters (exactly as 65); neither → 1980-01-01 00:00 (date 33, time 0).
//       unix:true → made-by (3<<8)|20, external attributes (0x8000|mode)<<16 (mode default 0o644); unix:false → made-by 20, attributes 0.
//       Always: flag 0x0800 (UTF-8 names), method 0 (stored), no data descriptor, no ZIP64. A part or an archive ≥ 4 GiB, or more than
//       65,535 entries, throws an Error with code 'ZIP_TOO_LARGE' (the caller reports it).
//   WTS_zip.read(bytes) → Promise<{ok, errors, entries:[{name, method, crc, size, data:Uint8Array|null, code?}]}>
//       Central directory first (sizes stay right with a data descriptor). Method 0 is always read; method 8 through
//       DecompressionStream('deflate-raw') when the platform has it, else data:null, code:'DEFLATE_UNAVAILABLE'. The CRC is checked
//       (code 'CRC_MISMATCH', ok:false). Nothing throws on user bytes.
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;

    var CRC = null;
    function crc32(bytes) {
        if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); CRC[n] = c >>> 0; } }
        var x = 0xFFFFFFFF;
        for (var i = 0; i < bytes.length; i++) x = CRC[(x ^ bytes[i]) & 0xFF] ^ (x >>> 8);
        return (x ^ 0xFFFFFFFF) >>> 0;
    }
    function utf8(s) {
        s = String(s);
        if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);
        var bin = unescape(encodeURIComponent(s)), a = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
        return a;
    }
    function bytesOf(d) {
        if (typeof d === 'string') return utf8(d);
        if (d && typeof d.length === 'number' && typeof d.BYTES_PER_ELEMENT === 'number' && d.BYTES_PER_ELEMENT === 1) return d;   // any realm's Uint8Array
        var a = new Uint8Array(d && d.length ? d.length : 0);
        for (var i = 0; i < a.length; i++) a[i] = d[i] & 0xFF;
        return a;
    }
    function tooLarge(msg) { var e = new Error(msg); e.code = 'ZIP_TOO_LARGE'; return e; }
    var LIMIT = 0xFFFFFFFF;
    function stamp(opts) {
        if (opts && opts.dos && typeof opts.dos === 'object') return { time: (opts.dos.time >>> 0) & 0xFFFF, date: (opts.dos.date >>> 0) & 0xFFFF };
        var d = opts && opts.date;
        if (d && typeof d.getFullYear === 'function') {   // local getters, exactly as 65 (no instanceof: the Date may come from another realm)
            var yr = Math.max(1980, d.getFullYear());
            return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((yr - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
        }
        return { time: 0, date: 33 };   // 1980-01-01 00:00: (0 << 9) | (1 << 5) | 1
    }
    function write(entries, opts) {
        opts = opts || {};
        var unix = opts.unix === true, st = stamp(opts), dosTime = st.time, dosDate = st.date;
        var list = Array.isArray(entries) ? entries : [];
        if (list.length > 0xFFFF) throw tooLarge('more than 65,535 parts');
        var files = list.map(function (e) {
            if (e.data && typeof e.data !== 'string' && e.data.length >= LIMIT) throw tooLarge('a part of 4 GiB or more: ' + e.name);
            var data = bytesOf(e.data), name = utf8(e.name);
            if (data.length >= LIMIT) throw tooLarge('a part of 4 GiB or more: ' + e.name);
            return { name: name, data: data, crc: crc32(data), mode: e.mode || 420 };
        });
        var size = 22;
        files.forEach(function (f) { size += 30 + f.name.length + f.data.length + 46 + f.name.length; });
        if (size >= LIMIT) throw tooLarge('an archive of 4 GiB or more');
        var buf = new Uint8Array(size), dv = new DataView(buf.buffer), p = 0;
        function u16(v) { dv.setUint16(p, v, true); p += 2; }
        function u32(v) { dv.setUint32(p, v >>> 0, true); p += 4; }
        function put(b) { buf.set(b, p); p += b.length; }
        files.forEach(function (f) {
            f.offset = p;
            u32(0x04034b50); u16(20); u16(0x0800); u16(0); u16(dosTime); u16(dosDate);
            u32(f.crc); u32(f.data.length); u32(f.data.length); u16(f.name.length); u16(0);
            put(f.name); put(f.data);
        });
        var cdStart = p;
        files.forEach(function (f) {
            u32(0x02014b50); u16(unix ? ((3 << 8) | 20) : 20); u16(20); u16(0x0800); u16(0); u16(dosTime); u16(dosDate);
            u32(f.crc); u32(f.data.length); u32(f.data.length); u16(f.name.length); u16(0); u16(0); u16(0); u16(0);
            u32(unix ? (0x8000 | f.mode) * 65536 : 0); u32(f.offset);
            put(f.name);
        });
        var cdSize = p - cdStart;
        u32(0x06054b50); u16(0); u16(0); u16(files.length); u16(files.length); u32(cdSize); u32(cdStart); u16(0);
        return buf;
    }

    function decodeName(b, flags) {
        try { if (typeof TextDecoder !== 'undefined') return new TextDecoder(flags & 0x0800 ? 'utf-8' : 'utf-8').decode(b); } catch (e) { /* fall through */ }
        var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
        try { return decodeURIComponent(escape(s)); } catch (e2) { return s; }
    }
    function inflate(data) {
        var DS = G.DecompressionStream;
        if (typeof DS !== 'function') return Promise.resolve(null);
        return Promise.resolve().then(function () {
            var ds = new DS('deflate-raw'), w = ds.writable.getWriter(), r = ds.readable.getReader(), chunks = [], total = 0;
            w.write(data).catch(function () {}); w.close().catch(function () {});
            function pump() {
                return r.read().then(function (x) {
                    if (x.done) {
                        var out = new Uint8Array(total), o = 0;
                        chunks.forEach(function (c) { out.set(c, o); o += c.length; });
                        return out;
                    }
                    var c = bytesOf(x.value); chunks.push(c); total += c.length;
                    return pump();
                });
            }
            return pump();
        });
    }
    function read(bytes) {
        var res = { ok: true, errors: [], entries: [] };
        var b;
        try { b = bytesOf(bytes || []); } catch (e) { res.ok = false; res.errors.push('not a byte array'); return Promise.resolve(res); }
        var u16 = function (p) { return b[p] | (b[p + 1] << 8); };
        var u32 = function (p) { return (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0; };
        var eocd = -1;
        for (var i = b.length - 22; i >= 0 && i >= b.length - 22 - 65535; i--) { if (u32(i) === 0x06054b50) { eocd = i; break; } }
        if (eocd < 0) { res.ok = false; res.errors.push('not a ZIP archive (no end-of-central-directory record)'); return Promise.resolve(res); }
        var n = u16(eocd + 10), cd = u32(eocd + 16), list = [];
        for (var k = 0, p = cd; k < n; k++) {
            if (p + 46 > b.length || u32(p) !== 0x02014b50) { res.ok = false; res.errors.push('damaged central directory'); break; }
            var flags = u16(p + 8), method = u16(p + 10), crc = u32(p + 16), csize = u32(p + 20), size = u32(p + 24);
            var nl = u16(p + 28), xl = u16(p + 30), cl = u16(p + 32), off = u32(p + 42);
            var name = decodeName(b.subarray(p + 46, p + 46 + nl), flags);
            list.push({ name: name, method: method, crc: crc, csize: csize, size: size, off: off });
            p += 46 + nl + xl + cl;
        }
        return list.reduce(function (chain, f) {
            return chain.then(function () {
                var e = { name: f.name, method: f.method, crc: f.crc, size: f.size, data: null };
                res.entries.push(e);
                if (f.off + 30 > b.length || u32(f.off) !== 0x04034b50) { e.code = 'BAD_HEADER'; res.ok = false; res.errors.push(f.name + ': damaged local header'); return null; }
                var start = f.off + 30 + u16(f.off + 26) + u16(f.off + 28), raw = b.subarray(start, start + f.csize);
                var got = f.method === 0 ? Promise.resolve(raw) : f.method === 8 ? inflate(raw) : Promise.resolve(undefined);
                return got.then(function (d) {
                    if (d === undefined) { e.code = 'METHOD_UNSUPPORTED'; res.ok = false; res.errors.push(f.name + ': compression method ' + f.method); return; }
                    if (d === null) { e.code = 'DEFLATE_UNAVAILABLE'; return; }
                    if (crc32(d) !== f.crc) { e.code = 'CRC_MISMATCH'; res.ok = false; res.errors.push(f.name + ': CRC mismatch'); }
                    e.data = d;
                }, function () { e.code = 'INFLATE_FAILED'; res.ok = false; res.errors.push(f.name + ': could not be decompressed'); });
            });
        }, Promise.resolve()).then(function () { return res; });
    }

    G.WTS_zip = { VERSION: '1.0.0', crc32: crc32, utf8: utf8, write: write, read: read };
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_zip'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var Z = G.WTS_zip;
    if (!Z || Z.NOT_BUILT) return;
    if (Z.crc32(Z.utf8('123456789')) !== 0xCBF43926 && typeof console !== 'undefined') console.warn('[WTS_zip] self-test: CRC-32 check value');
    if (Z.write([{ name: 'a.txt', data: 'hello' }], {}).length !== 113 && typeof console !== 'undefined') console.warn('[WTS_zip] self-test: stored size');
})();
