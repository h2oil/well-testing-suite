// Release 5.1 lane 5.1/L1 — the shared stored-ZIP writer / reader WTS_zip (40-calc-zip.js; docs/V5X-PLAN.md §5.1-3 C51-1, 51-D2;
// fixture tests/_v5x-51-shapes.js F2 / F2b; frozen 5.0 copy tests/_zip65-v50.js).
//
//   ZS1 CRC-32 vectors (F2: "123456789" → 0xCBF43926, "hello" → 0x3610A686) through WTS_zip and the 65 delegate; utf8()
//   ZS2 one entry a.txt = "hello" is 22 + (30+5+5) + (46+5) = 113 bytes; default profile = fixture SHA-256, DOS 1980-01-01 (date 33,
//       time 0), made-by 20, attributes 0; 65 profile: dosTime 25,692, dosDate 23,870, attributes 0x81A40000 / 0x81ED0000, SHA-256 = F2b
//   ZS3 65 packageZip(new Date(2026,8,30,12,34,56)) = the frozen 5.0 writer's bytes (frozen zip over the same entries, and 65 built
//       without WTS_zip = its local fallback), and WTS_modbusBridgeSetup.zip ≡ WTS_zip.write(…, {date, unix:true}) incl. a missing date
//   ZS4 the stamp: dos fields win over date; no date → 1980; the UTF-8 flag 0x0800 on every local and central header; method 0;
//       no data descriptor
//   ZS5 read() a stored archive: names (UTF-8), sizes, CRC checked, data; a damaged CRC → CRC_MISMATCH; not a ZIP → ok:false (no throw)
//   ZS6 read() a deflated archive (node zlib deflateRaw) through DecompressionStream (loadApp streams:'node')
//   ZS7 read() the same deflated archive without DecompressionStream → data:null, code:'DEFLATE_UNAVAILABLE'
//   ZS8 WTS_docx bytes = 5.0 for a fixed date and no snapshot (the 65 path = the frozen writer); a snapshot adds a "Run snapshot" appendix
'use strict';

const crypto = require('crypto');
const zlib = require('zlib');
const F = require('./_v5x-51-shapes.js');
const Z50 = require('./_zip65-v50.js');

const WP = '51-W';
const hex = (b) => crypto.createHash('sha256').update(Buffer.from(b)).digest('hex');
const u16 = (b, p) => b[p] | (b[p + 1] << 8);
const u32 = (b, p) => (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0;
const plain = (v) => JSON.parse(JSON.stringify(v));
const ONE = () => [{ name: 'a.txt', data: 'hello' }];

// a two-entry archive with method 8 (deflate) parts, written here independently of the app
function deflatedZip(files) {
  const loc = [], cen = []; let off = 0;
  files.forEach((f) => {
    const name = Buffer.from(f.name, 'utf8'), raw = Buffer.from(f.data, 'utf8'), comp = zlib.deflateRawSync(raw), crc = Z50.crc32(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
    loc.push(h, name, comp); cen.push(c, name); off += 30 + name.length + comp.length;
  });
  const cd = Buffer.concat(cen), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat(loc.concat([cd, e])));
}
const DEFL = [{ name: 'xl/worksheets/sheet1.xml', data: '<x>' + 'Δp 1117.2 '.repeat(50) + '</x>' }, { name: 'docProps/app.xml', data: '<a/>' }];

module.exports = [
  {
    name: 'ZS1 CRC-32 vectors (F2) through WTS_zip and the 65 delegate; utf8',
    wp: WP,
    run(app, assert) {
      const W = app.win, Z = W.WTS_zip;
      assert.ok(Z && !Z.NOT_BUILT, 'WTS_zip is built (not the Wave-0 stub)');
      assert.ok((W.__V5_STUBS || []).indexOf('WTS_zip') === -1, 'not listed in __V5_STUBS');
      assert.strictEqual(Z.crc32(Z.utf8('123456789')), F.CRC32['123456789'], 'check value 0xCBF43926');
      assert.strictEqual(Z.crc32(Z.utf8('hello')), F.CRC32.hello, 'hello 0x3610A686');
      assert.strictEqual(W.WTS_modbusBridgeSetup.crc32(Z.utf8('hello')), F.CRC32.hello, '65 delegate');
      assert.strictEqual(Z.crc32(new W.Uint8Array(0)), 0, 'empty');
      assert.deepStrictEqual(Array.from(Z.utf8('Δp')), [0xce, 0x94, 0x70], 'UTF-8 bytes');
    },
  },
  {
    name: 'ZS2 113-byte one-entry archive: default profile and 65 profile (F2b SHA-256, DOS fields, attributes)',
    wp: WP,
    run(app, assert) {
      const W = app.win, Z = W.WTS_zip;
      const a = Z.write(app.toWin(ONE()), app.toWin({}));
      assert.strictEqual(a.length, F.ZIP.oneEntryBytes, '22 + (30+5+5) + (46+5) = 113');
      assert.strictEqual(hex(a), F.ZIP.defaultProfile.sha256, 'default profile SHA-256');
      assert.strictEqual(u16(a, 10), 0, 'time 0'); assert.strictEqual(u16(a, 12), 33, 'date 33 = 1980-01-01');
      assert.strictEqual(u16(a, 40 + 4), 20, 'made-by 20 (not unix)'); assert.strictEqual(u32(a, 40 + 38), 0, 'attributes 0');
      const d = new W.Date(2026, 8, 30, 12, 34, 56);
      const b = Z.write(app.toWin(ONE()), { date: d, unix: true });
      assert.strictEqual(hex(b), F.ZIP.profile65.sha256, '65 profile SHA-256');
      assert.strictEqual(u16(b, 10), F.ZIP.profile65.dosTime, 'dosTime 12·2048 + 34·32 + 28 = 25,692');
      assert.strictEqual(u16(b, 12), F.ZIP.profile65.dosDate, 'dosDate 46·512 + 9·32 + 30 = 23,870');
      assert.strictEqual(u16(b, 40 + 4), (3 << 8) | 20, 'made-by unix');
      assert.strictEqual(u32(b, 40 + 38), F.ZIP.profile65.extAttr644, '0o644 → 0x81A40000');
      const c = Z.write(app.toWin([{ name: 'a.sh', data: 'x', mode: 493 }]), { date: d, unix: true });
      assert.strictEqual(u32(c, 31 + 38 + 4), F.ZIP.profile65.extAttr755, '0o755 → 0x81ED0000');
    },
  },
  {
    name: 'ZS3 65 packageZip and zip(entries, date) = the frozen 5.0 writer; the delegate is WTS_zip.write(…, {date: date || new Date(), unix:true})',
    wp: WP,
    run(app, assert, ctx) {
      const W = app.win, M = W.WTS_modbusBridgeSetup, Z = W.WTS_zip;
      const d = new Date(2026, 8, 30, 12, 34, 56);
      const pk = M.packageZip(new W.Date(d.getTime()));
      assert.ok(pk && pk.bytes && pk.bytes.length > 1000, 'bridge package built');
      // the same entries through the frozen 5.0 writer
      const P = M.pack(), dir = 'wts-modbus-bridge/';
      const entries = P.order.filter((f) => typeof P.files[f] === 'string').map((f) => ({ name: dir + f, data: P.files[f], mode: /\.sh$/.test(f) ? 493 : 420 }));
      assert.strictEqual(hex(pk.bytes), hex(Z50.zip(entries, d)), 'packageZip bytes = frozen _zip65-v50.js zip() over the same entries');
      // 65 built without WTS_zip uses its local body (the 5.0 code) and gives the same bytes
      const b = ctx.loadApp({ sourceOverrides: { '40-calc-zip.js': null } });
      try {
        assert.ok(!b.win.WTS_zip || b.win.WTS_zip.NOT_BUILT, 'no shared writer in this build');
        const pk0 = b.win.WTS_modbusBridgeSetup.packageZip(new b.win.Date(d.getTime()));
        assert.strictEqual(hex(pk0.bytes), hex(pk.bytes), 'local fallback = delegate');
      } finally { b.dispose && b.dispose(); }
      // delegate identity incl. the clock default (virtual clock: new Date() is the same instant inside one call)
      const e = app.toWin(ONE());
      assert.strictEqual(hex(M.zip(e, new W.Date(d.getTime()))), hex(Z.write(e, { date: new W.Date(d.getTime()), unix: true })), 'zip(entries, date)');
      assert.strictEqual(hex(M.zip(e)), hex(Z.write(e, { date: new W.Date(), unix: true })), 'zip(entries) uses new Date()');
    },
  },
  {
    name: 'ZS4 stamp rules (dos wins, no date → 1980), UTF-8 flag 0x0800 everywhere, method 0, no data descriptor; ZIP_TOO_LARGE code',
    wp: WP,
    run(app, assert) {
      const W = app.win, Z = W.WTS_zip;
      const d = new W.Date(2026, 8, 30, 12, 34, 56);
      const a = Z.write(app.toWin([{ name: 'é.txt', data: 'x' }, { name: 'b/c.xml', data: '<c/>' }]), { dos: { date: 23870, time: 25692 }, date: new W.Date(2000, 0, 1) });
      assert.strictEqual(u16(a, 10), 25692, 'dos time wins'); assert.strictEqual(u16(a, 12), 23870, 'dos date wins');
      let p = 0, n = 0;
      while (u32(a, p) === 0x04034b50) {
        assert.strictEqual(u16(a, p + 6), 0x0800, 'local flag UTF-8'); assert.strictEqual(u16(a, p + 8), 0, 'stored');
        p += 30 + u16(a, p + 26) + u32(a, p + 18); n++;
      }
      assert.strictEqual(n, 2, 'two local headers, sizes in the header (no descriptor)');
      assert.strictEqual(u32(a, p), 0x02014b50, 'central directory right after the data');
      assert.strictEqual(u16(a, p + 8), 0x0800, 'central flag UTF-8');
      assert.strictEqual(Buffer.from(a.slice(30, 30 + u16(a, 26))).toString('utf8'), 'é.txt', 'UTF-8 name bytes');
      const b = Z.write(app.toWin(ONE()), { date: null });
      assert.strictEqual(u16(b, 12), 33, 'date null → 1980-01-01');
      assert.strictEqual(hex(Z.write(app.toWin(ONE()), { date: d })), hex(Z.write(app.toWin(ONE()), { date: new W.Date(2026, 8, 30, 12, 34, 57) })), 'DOS time has 2-s resolution (56 s and 57 s → 28)');
      let code = null;
      try { Z.write(app.toWin([{ name: 'big', data: { length: 0xFFFFFFFF } }]), {}); } catch (e) { code = e.code; }
      assert.strictEqual(code, 'ZIP_TOO_LARGE', 'a 4 GiB part throws with code ZIP_TOO_LARGE');
    },
  },
  {
    name: 'ZS5 read() stored: names, sizes, CRC, data; damaged CRC → CRC_MISMATCH; not a ZIP → ok:false (no throw)',
    wp: WP,
    async run(app, assert) {
      const W = app.win, Z = W.WTS_zip;
      const a = Z.write(app.toWin([{ name: 'a.txt', data: 'hello' }, { name: 'ü/b.xml', data: '<b>Δ</b>' }]), {});
      const r = await Z.read(a);
      assert.ok(r.ok && r.errors.length === 0, 'ok');
      assert.deepStrictEqual(plain(r.entries.map((e) => e.name)), ['a.txt', 'ü/b.xml'], 'names');
      assert.deepStrictEqual(plain(r.entries.map((e) => e.method)), [0, 0], 'stored');
      assert.strictEqual(Buffer.from(r.entries[1].data).toString('utf8'), '<b>Δ</b>', 'data');
      assert.strictEqual(r.entries[0].crc, F.CRC32.hello, 'crc'); assert.strictEqual(r.entries[1].size, 9, 'size in bytes');
      const bad = a.slice(); bad[30 + 5] = 'j'.charCodeAt(0);
      const r2 = await Z.read(bad);
      assert.ok(!r2.ok && r2.entries[0].code === 'CRC_MISMATCH', 'CRC checked');
      const r3 = await Z.read(new W.Uint8Array([1, 2, 3]));
      assert.ok(r3 && r3.ok === false && r3.errors.length, 'not a ZIP');
      const r4 = await Z.read(null);
      assert.ok(r4 && r4.ok === false, 'null');
    },
  },
  {
    name: 'ZS6 read() deflated parts through DecompressionStream (streams:node)',
    wp: WP,
    opts: { streams: 'node' },
    async run(app, assert) {
      const W = app.win, Z = W.WTS_zip;
      assert.strictEqual(typeof W.DecompressionStream, 'function', 'harness gives DecompressionStream');
      const r = await Z.read(new W.Uint8Array(deflatedZip(DEFL)));
      assert.ok(r.ok, 'ok: ' + r.errors.join('; '));
      assert.deepStrictEqual(plain(r.entries.map((e) => e.method)), [8, 8], 'deflated');
      assert.strictEqual(Buffer.from(r.entries[0].data).toString('utf8'), DEFL[0].data, 'inflated, CRC ok');
      assert.strictEqual(Buffer.from(r.entries[1].data).toString('utf8'), '<a/>');
    },
  },
  {
    name: 'ZS7 read() deflated without DecompressionStream → data:null, code DEFLATE_UNAVAILABLE',
    wp: WP,
    async run(app, assert) {
      const W = app.win, Z = W.WTS_zip;
      assert.ok(typeof W.DecompressionStream === 'undefined', 'default harness has no DecompressionStream');
      const r = await Z.read(new W.Uint8Array(deflatedZip(DEFL)));
      assert.ok(r.ok, 'not an error');
      assert.deepStrictEqual(plain(r.entries.map((e) => [e.name, e.data, e.code])), DEFL.map((d) => [d.name, null, 'DEFLATE_UNAVAILABLE']), 'every deflated part flagged');
    },
  },
  {
    name: 'ZS8 WTS_docx: bytes = the 5.0 path for a fixed date (no snapshot); a snapshot adds a Run snapshot appendix',
    wp: WP,
    run(app, assert, ctx) {
      const W = app.win;
      const model = app.toWin({ title: 'Oil & Gas Rate', subtitle: 'test', client: [{ label: 'Well', value: 'W-1' }],
        inputs: [{ title: 'Meter', items: [{ type: 'kv', label: 'Oil meter factor', value: '1.0025' }] }],
        results: [{ title: 'Rates', items: [{ type: 'kv', label: 'Net oil rate', value: '1,117.2 STB/d' }, { type: 'table', head: ['a', 'b'], rows: [[{ t: '1' }, { t: '2' }]] }] }] });
      const opts = app.toWin({ date: '2026-12-05T10:15:00Z', fingerprint: { hex16: '0123456789abcdef', algo: 'sha256' } });
      const now = W.WTS_docx.build(model, opts);
      // the 5.0 bytes: 49-calc-docx.js at the base commit through the frozen 5.0 65 writer (both still present in a build without WTS_zip)
      const b = ctx.loadApp({ sourceOverrides: { '40-calc-zip.js': null } });
      try {
        const was = b.win.WTS_docx.build(b.toWin(JSON.parse(JSON.stringify(model))), b.toWin({ date: '2026-12-05T10:15:00Z', fingerprint: { hex16: '0123456789abcdef', algo: 'sha256' } }));
        assert.strictEqual(hex(now), hex(was), '.docx bytes identical with WTS_zip and with the 65 writer');
      } finally { b.dispose && b.dispose(); }
      const withSnap = W.WTS_docx.result(model, app.toWin({ date: '2026-12-05T10:15:00Z', snapshot: { format: 'wts-run-snapshot', v: 1, route: 'oilgas',
        hashes: { algo: 'sha256', inputs: 'a'.repeat(64), outputs: 'b'.repeat(64), methods: 'c'.repeat(64), shown: 'd'.repeat(64), run: 'e'.repeat(64) },
        fingerprint: '0123456789abcdef', methods: [{ key: 'aga3.c', status: 'provisional', label: 'provisional — not verified against a published example', source: 'Author A (1999)' }],
        note: 'Edit detection only: shows whether the values changed since export. Not a signature.' } }));
      assert.ok(withSnap.ok && hex(withSnap.bytes) !== hex(now), 'snapshot changes the bytes');
      const txt = Buffer.from(withSnap.bytes).toString('utf8');
      assert.ok(/Run snapshot/.test(txt) && /eeeeeeee/.test(txt) && /aga3\.c/.test(txt) && /Not a signature/.test(txt), 'appendix: heading, hashes, methods table, note');
      assert.ok(!/Run snapshot/.test(Buffer.from(now).toString('utf8')), 'no appendix without a snapshot');
    },
  },
];
