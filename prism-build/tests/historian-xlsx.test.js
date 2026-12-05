// Release 5.1 lane 5.1/L1 — the historian .xlsx export through the app's own writer, opt-in (docs/V5X-PLAN.md 51-D6, §5.1-4 "Historian";
// fixture tests/_v5x-51-shapes.js LIMITS.cellsPerSheet / historianNativeMaxRows, PREFS.histNative). historian.test.js is not edited.
//
//   HX1 o.writer 'native' (and the device pref wtspref_hist_xlsx_native, set by the "Write without the library download" tick in the export
//       card's rp-skip row) writes Samples / Tags / Info whose cell values equal the arrays the 4.7 library path gives aoa_to_sheet; numbers stay
//       numbers, a bad sample is an empty cell; the tick is outside the report capture
//   HX2 the default still goes through the library (also with WTS_xlsx loaded); over the cap (2,000,000 cells; ⌊2,000,000/11⌋ = 181,818 long
//       rows) the native option falls back to the library path
'use strict';

const F = require('./_v5x-51-shapes.js');

const WP = '51-W';
const T0 = Date.UTC(2026, 8, 29, 9, 0, 0);
const plain = (v) => JSON.parse(JSON.stringify(v));
const tick = () => new Promise((r) => setImmediate(r));
async function settle(app) { let q = 0; for (let i = 0; i < 4000 && q < 25; i++) { await tick(); if (app.pendingTimers()) { app.flushUntilIdle(20000); q = 0; } else q++; } }
const trim = (rows) => { const out = rows.map((r) => { const a = r.slice(); while (a.length && a[a.length - 1] == null) a.pop(); return a; }); while (out.length && !out[out.length - 1].length) out.pop(); return out; };
// a stand-in for the spreadsheet library that keeps the arrays it is given (as historian.test.js does)
function stubLibrary(app) {
  const log = { written: null, writes: 0 };
  app.win.XLSX = {
    utils: { book_new: () => ({ SheetNames: [], Sheets: {} }), aoa_to_sheet: (aoa) => ({ aoa: aoa.map((r) => r.slice()) }),
      book_append_sheet: (wb, ws, n) => { wb.SheetNames.push(n); wb.Sheets[n] = ws; } },
    write: (wb, o) => { log.written = { wb, o }; log.writes++; return new Uint8Array([0x50, 0x4b, 3, 4]); },
  };
  return log;
}
function record(app) {
  app.win.WTS_historian.record(app.toWin([{ tag: 'PT-1', unit: 'psig', device: 'rtu1', t: T0, v: 100.5 }, { tag: 'PT-1', unit: 'psig', device: 'rtu1', t: T0 + 1000, v: null, q: 'bad' },
    { tag: 'TT-1', unit: 'degF', device: 'rtu1', t: T0 + 2000, v: 60 }]));
}

module.exports = [
  {
    name: 'HX1 native writer (o.writer / pref / tick): Samples, Tags, Info = the 4.7 library arrays',
    wp: WP,
    async run(app, assert) {
      const Hh = app.win.WTS_historian, X = app.win.WTS_xlsx;
      const lib = stubLibrary(app);
      record(app);
      const r0 = await Hh.exportXLSX(app.toWin({ tags: ['PT-1', 'TT-1'], download: false }));
      assert.strictEqual(lib.writes, 1, 'default: the library path');
      assert.ok(!r0.writer, 'no writer flag on the library path');
      const want = {}; plain(lib.written.wb.SheetNames).forEach((n) => { want[n] = trim(plain(lib.written.wb.Sheets[n].aoa)); });
      const r1 = await Hh.exportXLSX(app.toWin({ tags: ['PT-1', 'TT-1'], download: false, writer: 'native' }));
      assert.strictEqual(lib.writes, 1, 'native: the library is not called');
      assert.ok(r1 && r1.writer === 'native' && r1.rows === r0.rows && JSON.stringify(plain(r1.sheets)) === JSON.stringify(plain(r0.sheets)), 'same result shape');
      const rd = await X.read(r1.bytes);
      assert.ok(rd.ok, 'readable');
      assert.deepStrictEqual(Object.keys(rd.sheets), ['Samples', 'Tags', 'Info'], 'sheet names');
      ['Samples', 'Tags', 'Info'].forEach((n) => assert.deepStrictEqual(plain(rd.sheets[n]), want[n], n + ' = the 4.7 aoa'));
      assert.strictEqual(typeof rd.sheets.Samples[1][3], 'number', 'value stays a number');
      assert.strictEqual(rd.sheets.Samples[1].length > 4 && rd.sheets.Samples[2][3], null, 'bad sample → empty value cell');
      assert.strictEqual(want.Samples[0].length, F.LIMITS.historianLongCols, 'long layout = 11 columns');
      // the device pref (the export card's tick writes it)
      app.hook.nav('historian');
      app.flush(50);
      const tickEl = app.find('[data-h="xnative"]');
      assert.ok(tickEl && tickEl.type === 'checkbox' && !tickEl.checked, 'tick present, off by default');
      assert.ok(tickEl.closest('.rp-skip'), 'the tick is outside the report capture (rp-skip)');
      assert.ok(/Write without the library download/.test(tickEl.parentNode.textContent), 'label');
      tickEl.checked = true; tickEl.dispatchEvent(new app.win.Event('change', { bubbles: true }));
      assert.strictEqual(app.storage.getItem(F.PREFS.histNative), '1', 'pref written');
      const r2 = await Hh.exportXLSX(app.toWin({ tags: ['PT-1'], download: false }));
      assert.ok(r2.writer === 'native' && lib.writes === 1, 'pref on → native path');
      const r3 = await Hh.exportXLSX(app.toWin({ tags: ['PT-1'], download: false, writer: 'library' }));
      assert.ok(!r3.writer && lib.writes === 2, 'an explicit writer other than native → library');
      await settle(app);
    },
  },
  {
    name: 'HX2 the default stays on the library path; over the 2,000,000-cell cap the native option falls back',
    wp: WP,
    async run(app, assert) {
      const Hh = app.win.WTS_historian;
      const lib = stubLibrary(app);
      record(app);
      assert.ok(app.win.WTS_xlsx && !app.win.WTS_xlsx.NOT_BUILT, 'WTS_xlsx loaded');
      await Hh.exportXLSX(app.toWin({ tags: ['PT-1'], download: false }));
      assert.strictEqual(lib.writes, 1, 'default → library even with the native writer loaded');
      assert.strictEqual(Math.floor(F.LIMITS.cellsPerSheet / F.LIMITS.historianLongCols), F.LIMITS.historianNativeMaxRows, '⌊2,000,000 / 11⌋ = 181,818 rows');
      // 3 samples + head = 4 rows × 11 columns = 44 cells: a cap of 43 is "over", 44 is "at"
      Hh._test.nativeCells = 43;
      try {
        const over = await Hh.exportXLSX(app.toWin({ tags: ['PT-1', 'TT-1'], download: false, writer: 'native' }));
        assert.ok(!over.writer && lib.writes === 2, 'over the cap → library');
        Hh._test.nativeCells = 44;
        const at = await Hh.exportXLSX(app.toWin({ tags: ['PT-1', 'TT-1'], download: false, writer: 'native' }));
        assert.ok(at.writer === 'native' && lib.writes === 2, 'at the cap → native');
      } finally { Hh._test.nativeCells = null; }
      const n0 = app.downloads.length;
      await Hh.exportXLSX(app.toWin({ tags: ['PT-1'], writer: 'native', filename: 'h.xlsx' }));
      assert.ok(app.downloads.length === n0 + 1 && app.downloads[n0].filename === 'h.xlsx', 'native download');
      await settle(app);
    },
  },
];
