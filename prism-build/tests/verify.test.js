// Release 5.1 lane 5.1/L2 — "Verify a report" (docs/V5X-PLAN.md §5.1-4 Verify, C51-5 VERIFY; 51-D4). The 5.0 Check-report dialog reads
// .xlsx workbooks and JSON exports that carry a run snapshot (host patch v51-tpl T12 / T13).
//
// The workbook reader / grid builder is lane 5.1/L1's WTS_xlsx (C51-2), looked up at call time. While it is a Wave-0 stub these tests use
// a C51-2-shaped DOUBLE (makeDouble below: book {sheets:[{name, rows}]}, build(book, {snapshot}) → {ok, bytes} with the "Run snapshot" sheet
// from WTS_runSnap.sheetRows, read(bytes), grid(book, {gridV}) with frozen GRID[v] builders); with the real engine merged they run on it.
// The reader-internal cases (deflated re-save through DecompressionStream / the library, _x000D_ shared strings) need the real reader:
// VF6 / VF7 run them only when WTS_xlsx is built and say so otherwise (they cannot be proven in this lane).
//
//   VF1  unchanged (and through the Check-report file input, WTS_report.checkFile)
//   VF2  one edited cell → changed, the cell named (sheet!A1, was / now)
//   VF3  edited JSON → hashMismatch (and the grid follows the edited snapshot)
//   VF4  a consistent 6-s.f.-invisible edit (cell + JSON 116189.4567 → 116189.4) → changed through hashes.shown
//   VF5  no-snapshot (no sheet / no json rows); a missing reader → unreadable MISSING_ENGINE; a broken chunk sequence → changed
//   VF6  deflated re-save (real reader only)
//   VF7  _x000D_-escaped shared string (real reader only)
//   VF8  a v1 workbook still verifies after a GRID[2] builder is registered (the snapshot carries grid.v)
//   VF9  JSON export with wtspref_report_runsnap_json: unchanged; an edited value → changed (named); without the option no runSnapshot
//   VF10 V-PREC: "116,189.4567 Mscf/d" in a JSON export → unchanged; ≤ 20 changes listed, the count kept
'use strict';

const zlib = require('zlib');
const WP = 'V51L2';
const OPTS = { hostPatches: ['v51-tpl'], blob: 'binary' };
const J = (x) => JSON.parse(JSON.stringify(x));

// C51-2-shaped double of WTS_xlsx (only what Verify uses); GRID[1] frozen, GRID[2] registered by VF8
function makeDouble(app) {
  const W = app.win;
  const kvRows = (secs) => {
    const rows = [['Section', 'Item', 'Value (as shown)', 'Number', 'Unit']];
    (secs || []).forEach((s) => (s.items || []).forEach((it) => {
      if (it.type && it.type !== 'kv') return;
      const n = it.number != null ? it.number : (it.num != null ? it.num : null);
      rows.push([s.title, it.label, it.value == null ? '' : it.value, n, it.unit || null]);
    }));
    return rows;
  };
  const GRID = {
    1: (m) => ({ Summary: [['Report', m.title || '']], Inputs: kvRows(m.inputs), Results: kvRows(m.results) }),
  };
  const X = {
    VERSION: 'double', GRID,
    fromReportModel: (m) => { const g = GRID[1](m); return { title: m.title, sheets: Object.keys(g).map((k) => ({ name: k, rows: g[k] })), model: m }; },
    grid: (book, o) => { const v = (o && o.gridV) || 1; const g = GRID[v](book.model); return g; },
    build: (book, o) => {
      const sheets = {};
      book.sheets.forEach((s) => { sheets[s.name] = s.rows.map((r) => r.map((c) => (c && typeof c === 'object' ? c.v : c))); });
      if (o && o.snapshot) sheets['Run snapshot'] = J(W.WTS_runSnap.sheetRows(o.snapshot));
      return { ok: true, bytes: new Uint8Array(Buffer.from(JSON.stringify({ sheets }), 'utf8')) };
    },
    read: (bytes) => {
      const b = Buffer.from(bytes);
      if (b[0] !== 0x7b) return Promise.resolve({ ok: false, code: 'UNREADABLE' });
      return Promise.resolve({ ok: true, sheets: JSON.parse(b.toString('utf8')).sheets });
    },
  };
  return X;
}
// the engine the tests run on: lane 5.1/L1's when it is built, else the double (installed on window)
function engine(app) {
  const W = app.win;
  if (W.WTS_xlsx && !W.WTS_xlsx.NOT_BUILT) return { X: W.WTS_xlsx, real: true };
  const X = makeDouble(app);
  W.WTS_xlsx = X;
  return { X, real: false };
}
const model = (gas, oil) => ({ title: 'Oil & Gas', subtitle: '', client: [],
  inputs: [{ title: 'Inputs', items: [{ type: 'kv', label: 'Gas rate', value: (gas == null ? '116189' : gas) + ' Mscf/d', number: gas == null ? 116189 : gas, unit: 'Mscf/d' }] }],
  results: [{ title: 'Results', items: [{ type: 'kv', label: 'Net oil rate', value: (oil || '1117.2') + ' STB/d', number: Number(oil || 1117.2), unit: 'STB/d' }] }] });
function workbook(app, X, m, snap, edit) {
  const W = app.win;
  const book = X.fromReportModel(app.toWin(m), app.toWin({ charts: 'native' }));
  if (edit) edit(book);
  const r = X.build(book, app.toWin({ now: '2026-12-05T10:00:00Z', snapshot: snap }));
  return r.bytes;
}
// find the first cell of a sheet holding a number
function findNum(book, sheet, n) {
  const s = book.sheets.find((x) => x.name === sheet);
  for (let r = 0; r < s.rows.length; r++) for (let c = 0; c < s.rows[r].length; c++) {
    const v = s.rows[r][c], x = v && typeof v === 'object' ? v.v : v;
    if (x === n) return { s, r, c };
  }
  return null;
}
const colL = (c) => String.fromCharCode(65 + c);

module.exports = [
  {
    name: 'VF1 unchanged workbook → "Values unchanged since export (run …)"; also through the Check-report file input',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap, E = engine(app);
      console.log('      reader: ' + (E.real ? 'WTS_xlsx (lane 5.1/L1)' : 'C51-2 double (WTS_xlsx is a Wave-0 stub in this lane)'));
      const m = model(), snap = R.build(app.toWin(m), app.toWin({ route: 'oilgas' }));
      const bytes = workbook(app, E.X, m, snap);
      const v = J(await R.verifyWorkbook(bytes));
      assert.strictEqual(v.state, 'unchanged', v.text);
      assert.deepStrictEqual(v.hashMismatch, []); assert.deepStrictEqual(v.changes, []);
      assert.strictEqual(v.text, 'Values unchanged since export (run ' + snap.hashes.run.slice(0, 8) + '). Edit detection only — not a signature.');
      assert.ok(!/authentic|tamper|signed/i.test(v.text.replace('not a signature', '')), 'wording: edit detection only');
      if (!E.real) {   // the host .xlsx branch (the file name inside the ZIP decides; the double's bytes are not a ZIP)
        const real = Buffer.concat([Buffer.from('PK\u0003\u0004'), Buffer.from('xl/workbook.xml')]);
        E.X.read = (b) => Promise.resolve({ ok: true, sheets: JSON.parse(Buffer.from(bytes).toString('utf8')).sheets, _len: b.length });
        const file = new W.File([real], 'r.xlsx');
        const r = J(await W.WTS_report.checkFile(file));
        assert.strictEqual(r.state, 'unchanged', r.msg); assert.ok(/Values unchanged since export/.test(r.msg), 'dialog message');
      } else {
        const r = J(await W.WTS_report.checkFile(new W.File([bytes], 'r.xlsx')));
        assert.strictEqual(r.state, 'unchanged', r.msg);
      }
      W.WTS_report.openDialog('check');
      const inp = app.el('wts_v5r_box').querySelector('[data-v5f="checkfile"]');
      assert.ok(/\.xlsx/.test(inp.getAttribute('accept')) && /\.json/.test(inp.getAttribute('accept')), 'the file input accepts .xlsx / .json: ' + inp.getAttribute('accept'));
      W.WTS_report.closeDialog();
    },
  },
  {
    name: 'VF2 one edited cell → changed with the cell named (sheet!cell, was / now)',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const R = app.win.WTS_runSnap, E = engine(app);
      const m = model(), snap = R.build(app.toWin(m), app.toWin({ route: 'oilgas' }));
      let at = null;
      const bytes = workbook(app, E.X, m, snap, (book) => { at = findNum(book, 'Results', 1117.2); at.s.rows[at.r][at.c] = 1118; });
      assert.ok(at, 'the number cell was found');
      const v = J(await R.verifyWorkbook(bytes));
      assert.strictEqual(v.state, 'changed', v.text);
      assert.deepStrictEqual(v.hashMismatch, [], 'the snapshot itself is intact');
      assert.strictEqual(v.changes.length, 1, 'one change: ' + JSON.stringify(v.changes));
      assert.deepStrictEqual(v.changes[0], { sheet: 'Results', cell: colL(at.c) + (at.r + 1), was: '1117.2', now: '1118' });
      assert.ok(v.text.indexOf('Results!' + colL(at.c) + (at.r + 1) + ' was 1117.2, now 1118') !== -1, v.text);
    },
  },
  {
    name: 'VF3 edited JSON → changed with hashMismatch',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const R = app.win.WTS_runSnap, E = engine(app);
      const m = model(), snap = J(R.build(app.toWin(m), app.toWin({ route: 'oilgas' })));
      const bad = J(snap); bad.shown.outputs[0].items[0].value = '1999 STB/d';
      const v = J(await R.verifyWorkbook(workbook(app, E.X, m, app.toWin(bad))));
      assert.strictEqual(v.state, 'changed');
      assert.deepStrictEqual(v.hashMismatch, ['shown'], 'shown no longer matches its hash');
      assert.ok(v.changes.length >= 1, 'the grid regenerated from the edited snapshot differs from the cells');
      const bad2 = J(snap); bad2.canon.outputs.sections[0].items[0].value = '1999 STB/d';
      const v2 = J(await R.verifyWorkbook(workbook(app, E.X, m, app.toWin(bad2))));
      assert.deepStrictEqual(v2.hashMismatch, ['outputs', 'run']);
      assert.ok(/does not match its hashes \(outputs, run\)/.test(v2.text), v2.text);
    },
  },
  {
    name: 'VF4 a consistent 6-s.f.-invisible edit (cell + JSON 116189.4567 → 116189.4) is caught by hashes.shown',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const R = app.win.WTS_runSnap, E = engine(app);
      const m = model(116189.4567); m.inputs[0].items[0].value = '116,189 Mscf/d';   // shown rounded; Number keeps full precision
      const snap = J(R.build(app.toWin(m), app.toWin({ route: 'oilgas' })));
      const ed = JSON.parse(JSON.stringify(snap).split('116189.4567').join('116189.4'));   // every copy in the JSON, canon included
      assert.strictEqual(R.check(app.toWin(Object.assign(J(ed), { hashes: snap.hashes }))).bad.join(), 'shown', 'canon rounds to 6 s.f.: only shown differs');
      let at = null;
      const bytes = workbook(app, E.X, m, app.toWin(ed), (book) => {
        // the C51-2 double keeps item.number (116189.4567) in the cell; lane 5.1/L1's writer stores the number at its shown precision
        // (116189, from the shown text), which the edit leaves unchanged — either way cells and JSON stay consistent with each other
        at = findNum(book, 'Inputs', 116189.4567);
        if (at) at.s.rows[at.r][at.c] = 116189.4; else at = findNum(book, 'Inputs', 116189);
      });
      assert.ok(at, 'number cell');
      const v = J(await R.verifyWorkbook(bytes));
      assert.strictEqual(v.state, 'changed', v.text);
      assert.deepStrictEqual(v.hashMismatch, ['shown'], 'caught by hashes.shown');
      assert.deepStrictEqual(v.changes, [], 'cells and JSON agree with each other');
    },
  },
  {
    name: 'VF5 no-snapshot; a missing reader → unreadable MISSING_ENGINE; a broken json chunk sequence → changed',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap, E = engine(app);
      const m = model(), snap = R.build(app.toWin(m), app.toWin({ route: 'oilgas' }));
      const v = J(await R.verifyWorkbook(workbook(app, E.X, m, null)));
      assert.strictEqual(v.state, 'no-snapshot'); assert.ok(/No run snapshot/.test(v.text));
      if (!E.real) {
        const noJson = { sheets: { Summary: [['Report', 'x']], 'Run snapshot': [['format', 'wts-run-snapshot']] } };
        assert.strictEqual(J(await R.verifyWorkbook(new Uint8Array(Buffer.from(JSON.stringify(noJson))))).state, 'no-snapshot', 'sheet without json rows');
        const rows = J(R.sheetRows(snap)), jr = rows.filter((r) => /^json /.test(r[0]));
        assert.strictEqual(jr.length, Math.ceil(JSON.stringify(J(snap)).length / 32000), 'chunks of ≤ 32,000 characters');
        const t = JSON.parse(Buffer.from(workbook(app, E.X, m, snap)).toString('utf8'));
        t.sheets['Run snapshot'] = t.sheets['Run snapshot'].map((r) => (/^json 1\//.test(r[0]) ? ['json 1/2', r[1]] : r));
        assert.strictEqual(J(await R.verifyWorkbook(new Uint8Array(Buffer.from(JSON.stringify(t))))).state, 'changed', 'broken chunk numbering');
        const un = J(await R.verifyWorkbook(new Uint8Array([0x50, 0x4b, 3, 4])));
        assert.strictEqual(un.state, 'unreadable'); assert.ok(/Open the original export, or try again online/.test(un.text), 'the reader’s failure text');
      }
      const keep = W.WTS_xlsx; W.WTS_xlsx = app.toWin({ NOT_BUILT: true });
      const ms = J(await R.verifyWorkbook(new Uint8Array([1, 2, 3])));
      W.WTS_xlsx = keep;
      assert.strictEqual(ms.state, 'unreadable'); assert.strictEqual(ms.code, 'MISSING_ENGINE');
    },
  },
  {
    name: 'VF6 deflated re-save (DecompressionStream, else the library reader) — real reader only',
    wp: WP, opts: Object.assign({}, OPTS, { streams: 'node' }),
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap, E = engine(app);
      if (!E.real) {
        console.log('      not proven in lane 5.1/L2: needs the WTS_xlsx reader (lane 5.1/L1); checked: the reader is looked up at call time');
        const keep = W.WTS_xlsx; W.WTS_xlsx = app.toWin({ NOT_BUILT: true });
        const v = J(await R.verifyWorkbook(new Uint8Array([0x50, 0x4b, 3, 4])));
        W.WTS_xlsx = keep;
        assert.strictEqual(v.code, 'MISSING_ENGINE', 'the stub answers MISSING_ENGINE');
        return;
      }
      // re-save the stored workbook with every part deflated (what a spreadsheet program does)
      const m = model(), snap = R.build(app.toWin(m), app.toWin({ route: 'oilgas' }));
      const stored = workbook(app, E.X, m, snap);
      const rd = await W.WTS_zip.read(stored);
      const entries = J(rd.entries.map((e) => ({ name: e.name }))).map((e, i) => ({ name: e.name, data: Buffer.from(rd.entries[i].data) }));
      const deflated = deflateZip(entries);
      const v = J(await R.verifyWorkbook(deflated));
      assert.strictEqual(v.state, 'unchanged', v.text);
    },
  },
  {
    name: 'VF7 an _x000D_-escaped shared string is decoded — real reader only',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, E = engine(app);
      const R = W.WTS_runSnap;
      // a text with a carriage return (what _x000D_ decodes to): the decoded text must compare equal to the snapshot's (trimmed at the ends only)
      const m = model(); m.results[0].items.push({ type: 'kv', label: 'Remark', value: 'line 1\r\nline 2' });
      const snap = R.build(app.toWin(m), app.toWin({ route: 'oilgas' }));
      const v = J(await R.verifyWorkbook(workbook(app, E.X, m, snap)));
      assert.strictEqual(v.state, 'unchanged', 'CR / LF inside a text cell: ' + v.text);
      const v2 = J(await R.verifyWorkbook(workbook(app, E.X, m, snap, (book) => { const s2 = book.sheets.find((x) => x.name === 'Results'); s2.rows.forEach((r) => r.forEach((c, i) => { if (c === 'line 1\r\nline 2') r[i] = 'line 1 line 2'; })); })));
      assert.strictEqual(v2.state, 'changed', 'the CR / LF is part of the compared text');
      if (!E.real) console.log('      the _x000D_ decoding itself is inside the WTS_xlsx reader (lane 5.1/L1): not proven in lane 5.1/L2');
    },
  },
  {
    name: 'VF8 a v1 workbook still verifies after a GRID[2] builder is registered (grid.v in the snapshot)',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const R = app.win.WTS_runSnap, E = engine(app);
      const m = model(), snap = R.build(app.toWin(m), app.toWin({ route: 'oilgas', grid: { v: 1 } }));
      const bytes = workbook(app, E.X, m, snap);
      const G = E.X.GRID;
      if (!G) { console.log('      the real engine exposes no GRID table; checked with grid.v = 1 only'); }
      else G[2] = (mm) => ({ Summary: [['Report v2', mm.title]], Inputs: [['changed layout']], Results: [['changed layout']] });
      const v = J(await R.verifyWorkbook(bytes));
      assert.strictEqual(v.state, 'unchanged', v.text);
      if (G) {
        const s2 = J(snap); s2.grid.v = 2;   // the same workbook claiming the v2 layout: the regenerated grid no longer matches
        const v2 = J(await R.verifyWorkbook(workbook(app, E.X, m, app.toWin(s2))));
        assert.strictEqual(v2.state, 'changed', 'grid.v selects the builder');
        delete G[2];
      }
    },
  },
  {
    name: 'VF9 JSON export with wtspref_report_runsnap_json: unchanged; an edited value → changed (named); without the option no runSnapshot',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      app.hook.nav('oilgas'); app.flush(200); W.calcOilGas(); app.flush(50);
      await W.exportPageJSON(); app.flush(10);
      const plain = JSON.parse(Buffer.from(app.downloads[app.downloads.length - 1].bytes).toString('utf8'));
      assert.ok(!('runSnapshot' in plain), 'no snapshot by default (5.0 export)');
      app.storage.setItem('wtspref_report_runsnap_json', '1');
      const n0 = W.WTS_audit.list().length;
      await W.exportPageJSON(); app.flush(10);
      const txt = Buffer.from(app.downloads[app.downloads.length - 1].bytes).toString('utf8'), obj = JSON.parse(txt);
      assert.ok(obj.runSnapshot && obj.runSnapshot.format === 'wts-run-snapshot', 'runSnapshot embedded');
      assert.strictEqual(W.WTS_audit.list().length, n0 + 1, 'one journal line');
      Object.keys(plain).filter((k) => k !== 'exported').forEach((k) => assert.deepStrictEqual(obj[k], plain[k], 'the export is otherwise unchanged: ' + k));
      const v = J(R.verifyJson(app.toWin(obj)));
      assert.strictEqual(v.state, 'unchanged', v.text + ' ' + JSON.stringify(v.changes));
      const ed = J(obj); const it = ed.results[0].items.find((x) => x.type === 'value');
      const was = it.value; it.value = '999 bbl/d';
      const v2 = J(R.verifyJson(app.toWin(ed)));
      assert.strictEqual(v2.state, 'changed');
      assert.ok(v2.changes.some((c) => c.sheet === 'Results' && c.was === was && c.now === '999 bbl/d'), 'named: ' + JSON.stringify(v2.changes));
      const r = J(await W.WTS_report.checkFile(new W.File([Buffer.from(txt)], 'r.json')));
      assert.strictEqual(r.state, 'unchanged', 'the Check-report file input reads the JSON: ' + r.msg);
      // exported with the decimal comma on, checked with it off (and the reverse): an untouched file reads unchanged
      W.WTS_a11y.decimalComma(true); app.flush(100); W.calcOilGas(); app.flush(50);
      await W.exportPageJSON(); app.flush(10);
      const dcObj = JSON.parse(Buffer.from(app.downloads[app.downloads.length - 1].bytes).toString('utf8'));
      assert.strictEqual(dcObj.runSnapshot.decimalComma, true);
      assert.ok(JSON.stringify(dcObj.results).match(/\d,\d/), 'values written with the decimal comma');
      W.WTS_a11y.decimalComma(false); app.flush(100);
      const v3 = J(R.verifyJson(app.toWin(dcObj)));
      assert.strictEqual(v3.state, 'unchanged', '1,5 export checked with 1,5 off: ' + JSON.stringify(v3.changes).slice(0, 200));
      W.WTS_a11y.decimalComma(true); app.flush(50);
      assert.strictEqual(J(R.verifyJson(app.toWin(obj))).state, 'unchanged', 'point export checked with 1,5 on');
      W.WTS_a11y.decimalComma(false); app.flush(50);
      const nos = J(ed); delete nos.runSnapshot;
      assert.strictEqual(J(R.verifyJson(app.toWin(nos))).state, 'no-snapshot');
      assert.strictEqual(J(R.verifyJson('not json')).state, 'unreadable');
    },
  },
  {
    name: 'VF10 V-PREC: "116,189.4567 Mscf/d" in a JSON export reads unchanged; ≤ 20 changes listed, the count kept',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const R = app.win.WTS_runSnap;
      const m = { title: 'T', inputs: [{ title: 'Inputs', items: [{ type: 'kv', label: 'Gas rate', value: '116,189.4567 Mscf/d' }] }], results: [] };
      const snap = J(R.build(app.toWin(m), app.toWin({ route: 'oilgas' })));
      const exp = { format: 'h2oil-wts-results', inputs: [{ title: 'Inputs', items: [{ type: 'value', label: 'Gas rate', value: '116,189.4567 Mscf/d', number: 116189.4567, unit: 'Mscf/d' }] }], results: [], runSnapshot: snap };
      const v = J(R.verifyJson(app.toWin(exp)));
      assert.strictEqual(v.state, 'unchanged', JSON.stringify(v.changes));
      const e2 = J(exp); e2.inputs[0].items[0].number = 116189.4;
      assert.strictEqual(J(R.verifyJson(app.toWin(e2))).state, 'changed', 'a number edit (116189.4) is caught');
      // many rows
      const big = { title: 'T', inputs: [{ title: 'I', items: Array.from({ length: 30 }, (_, i) => ({ type: 'kv', label: 'r' + i, value: String(i) })) }], results: [] };
      const sb = J(R.build(app.toWin(big), app.toWin({ route: 'oilgas' })));
      const eb = { inputs: [{ title: 'I', items: Array.from({ length: 30 }, (_, i) => ({ type: 'value', label: 'r' + i, value: String(i + 100) })) }], results: [], runSnapshot: sb };
      const vb = J(R.verifyJson(app.toWin(eb)));
      assert.strictEqual(vb.changes.length, 20, '≤ 20 listed'); assert.strictEqual(vb.nChanges, 30, 'all counted');
    },
  },
];

// a ZIP with every entry deflated (method 8), for VF6 — no data descriptor, CRC per entry
function deflateZip(entries) {
  const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const locals = [], centrals = []; let off = 0;
  entries.forEach((e) => {
    const name = Buffer.from(e.name, 'utf8'), raw = Buffer.from(e.data), comp = zlib.deflateRawSync(raw), c = crc(raw);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(c, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(name.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(c, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, name, comp); centrals.push(ch, name); off += 30 + name.length + comp.length;
  });
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat(locals.concat([cd, end])));
}
