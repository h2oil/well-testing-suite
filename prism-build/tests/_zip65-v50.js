// prism-build/tests/_zip65-v50.js — FROZEN identity copy (release 5.1 Wave 0, docs/V5X-PLAN.md 51-D2 / C51-1): the stored-ZIP writer, CRC-32
// and UTF-8 helper of prism-build/65-modbus-bridge-setup.js exactly as shipped in 5.0 (base 43a11ca; 65 lines 165-171 and 348-388, copied
// byte for byte below the marker line). Never edit: tests/v5-shapes.test.js V5S6 pins its SHA-256, and 5.1/L1 proves that 65's delegates and
// WTS_zip.write(entries, {date, unix:true}) give the same bytes as zip() here (zip-shared).
'use strict';
// ── copied from 65-modbus-bridge-setup.js (5.0) ──
function utf8(s) {
    s = String(s);
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);
    var bin = unescape(encodeURIComponent(s)), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
}

// ─── ZIP (stored) ────────────────────────────────────────────────────────────
var CRC = null;
function crc32(bytes) {
    if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); CRC[n] = c >>> 0; } }
    var x = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) x = CRC[(x ^ bytes[i]) & 0xFF] ^ (x >>> 8);
    return (x ^ 0xFFFFFFFF) >>> 0;
}
// entries: [{name, data: string | byte array, mode: 0o755 | 0o644}] → Uint8Array
function zip(entries, date) {
    var d = date || new Date(), yr = Math.max(1980, d.getFullYear());
    var dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var dosDate = ((yr - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    var files = entries.map(function (e) {
        var data = typeof e.data === 'string' ? utf8(e.data) : e.data, name = utf8(e.name);
        return { name: name, data: data, crc: crc32(data), mode: e.mode || 420 };
    });
    var size = 22;
    files.forEach(function (f) { size += 30 + f.name.length + f.data.length + 46 + f.name.length; });
    var buf = new Uint8Array(size), dv = new DataView(buf.buffer), p = 0, cd = [];
    function u16(v) { dv.setUint16(p, v, true); p += 2; }
    function u32(v) { dv.setUint32(p, v >>> 0, true); p += 4; }
    function bytes(b) { buf.set(b, p); p += b.length; }
    files.forEach(function (f) {
        f.offset = p;
        u32(0x04034b50); u16(20); u16(0x0800); u16(0); u16(dosTime); u16(dosDate);
        u32(f.crc); u32(f.data.length); u32(f.data.length); u16(f.name.length); u16(0);
        bytes(f.name); bytes(f.data);
    });
    var cdStart = p;
    files.forEach(function (f) {
        u32(0x02014b50); u16((3 << 8) | 20); u16(20); u16(0x0800); u16(0); u16(dosTime); u16(dosDate);
        u32(f.crc); u32(f.data.length); u32(f.data.length); u16(f.name.length); u16(0); u16(0); u16(0); u16(0);
        u32((0x8000 | f.mode) * 65536); u32(f.offset);
        bytes(f.name);
        cd.push(f);
    });
    var cdSize = p - cdStart;
    u32(0x06054b50); u16(0); u16(0); u16(files.length); u16(files.length); u32(cdSize); u32(cdStart); u16(0);
    return buf;
}

module.exports = { utf8: utf8, crc32: crc32, zip: zip };
