// Fault fixes on release 6.2, lane W — W6 Build-up Surveillance: the section pills without a target are off; an .xlsx gauge file is read.
'use strict';
const WP = 'F62W';
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const P = (app) => app.win.WTS_buildup.page;
// a small workbook by hand: a notes sheet, then the gauge sheet with date cells as serial days (as every spreadsheet program stores them)
function book(app, o) {
  o = o || {};
  const cell = (v, c, r) => (v == null ? '' : typeof v === 'number' ? `<c r="${c}${r}"><v>${v}</v></c>` : `<c r="${c}${r}" t="s"><v>${o.ss.indexOf(v)}</v></c>`);
  o.ss = ['Gauge run 2', 'Date time', 'Pressure (psia)'].concat([].concat(...(o.rows || [])).filter((v) => typeof v === 'string'));
  const sheet = (rows) => '<worksheet><sheetData>' + rows.map((r, i) => `<row r="${i + 1}">` + r.map((v, j) => cell(v, 'ABCDEF'[j], i + 1)).join('') + '</row>').join('') + '</sheetData></worksheet>';
  const data = [['Date time', 'Pressure (psia)']]; for (let i = 0; i < 60; i++) data.push([46023.5 + i / 24, 2500 + i]);           // 1 Jan 2026 12:00, hourly
  if (o.sheets) {                                                          // [[name, rows, state?] …]
    o.ss = [].concat(...o.sheets.map((s) => [].concat(...s[1]))).filter((v) => typeof v === 'string');
    const F = [{ name: 'xl/workbook.xml', data: '<workbook><workbookPr/><sheets>' + o.sheets.map((s, i) => `<sheet name="${s[0]}" sheetId="${i + 1}"${s[2] ? ` state="${s[2]}"` : ''} r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<Relationships>' + o.sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + '</Relationships>' },
      { name: 'xl/sharedStrings.xml', data: '<sst>' + o.ss.map((s) => `<si><t>${s}</t></si>`).join('') + '</sst>' }].concat(o.sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheet(s[1]) })));
    return app.win.WTS_zip.write(app.toWin(F), app.toWin({}));
  }
  const E = [{ name: 'xl/workbook.xml', data: `<workbook><workbookPr${o.y1904 ? ' date1904="1"' : ''}/><sheets><sheet name="Notes" sheetId="1" r:id="rId1"/><sheet name="Gauge" sheetId="2" r:id="rId2"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>' },
    { name: 'xl/sharedStrings.xml', data: '<sst>' + o.ss.map((s) => `<si><t>${s}</t></si>`).join('') + '</sst>' },
    { name: 'xl/worksheets/sheet1.xml', data: sheet([['Gauge run 2']]) }, { name: 'xl/worksheets/sheet2.xml', data: sheet(o.empty ? [] : o.rows || data) }];
  return app.win.WTS_zip.write(app.toWin(E), app.toWin({}));
}
async function load(app, bytes) {
  const inp = app.el('bu_g_file'), b = Uint8Array.from(bytes);
  Object.defineProperty(inp, 'files', { value: [{ name: 'gauge.xlsx', arrayBuffer: () => Promise.resolve(b.buffer) }], configurable: true });
  app.select('bu_src', 'file'); app.select('bu_g_tz', 'utc'); app.click('bu_g_load');
  for (let i = 0; i < 30; i++) await app.flushAsync(1);
  return txt(app.el('bu_g_status'));
}

module.exports = [
  {
    name: 'F62W-13 before the first analysis the pills Tests, Trend, Review and Report are off and say when they come',
    wp: WP,
    run(app, assert) {
      app.hook.nav('buildup'); app.flush(60);
      const L = app.findAll('#bu_root .bu-jump a').map((a) => [txt(a), a.getAttribute('aria-disabled') === 'true', a.getAttribute('href')]);
      assert.deepStrictEqual(L.map((x) => x.slice(0, 2)), [['Data', false], ['Well', false], ['Depth & completion', false], ['Settings', false], ['Tests', true], ['Trend', true], ['Review', true], ['Report', true]]);
      assert.ok(L.filter((x) => x[1]).every((x) => x[2] === null));
      assert.strictEqual(app.find('.bu-jump a[data-to="bu_s_S5"]').getAttribute('title'), 'Appears after the analysis');
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'F62W-14 an .xlsx gauge file: the first sheet with numbers is read, dates as serial days, to the same record as the CSV text',
    wp: WP,
    async run(app, assert) {
      app.hook.nav('buildup'); app.flush(60);
      const st = await load(app, book(app));
      assert.match(st, /Loaded 60 samples from gauge\.xlsx, sheet "Gauge"/, st);
      const r = P(app).mem().record, t = (i) => r.t[i];
      assert.strictEqual(r.n, 60); assert.strictEqual(Math.round(r.p[0]), 2500); assert.strictEqual(Math.round(r.p[59]), 2559);
      assert.strictEqual(new Date(r.origin_ms).toISOString().slice(0, 13), '2026-01-01T12', 'first sample'); assert.ok(Math.abs((t(59) - t(0)) / 3600000 - 59) < 1e-6, 'hourly');
      assert.strictEqual(app.errors.length, 0, app.errors.map((e) => e.message).join('; '));
    },
  },
  {
    name: 'F62W-15 a workbook with 1904 dates, one without numbers and a damaged file are refused in words; nothing is loaded',
    wp: WP,
    async run(app, assert) {
      app.hook.nav('buildup'); app.flush(60);
      assert.match(await load(app, book(app, { y1904: true })), /counts its dates from 1904/);
      assert.match(await load(app, book(app, { empty: true })), /No sheet of this workbook holds a table with numbers/);
      assert.match(await load(app, [1, 2, 3, 4]), /could not be read/);
      assert.ok(!P(app).mem().record);
    },
  },
  {
    name: 'F62R-21 separate Date and Time columns: 60 hourly rows are 60 samples from 1 Jan 2026 00:00 (workbook, pasted text, clock times, AM / PM)',
    wp: WP,
    async run(app, assert) {
      app.hook.nav('buildup'); app.flush(60);
      const day = (i) => 46023 + Math.floor(i / 24), fr = (i) => (i % 24) / 24, p = (i) => 2500.125 + i, N = Array.from({ length: 60 }, (_, i) => i), H = ['Date', 'Time', 'Pressure (psia)'];
      const check = (st, what) => {
        assert.match(st, /Loaded 60 samples/, what + ': ' + st); const r = P(app).mem().record;
        assert.strictEqual(r.n, 60, what); assert.strictEqual(new Date(r.origin_ms).toISOString().slice(0, 16), '2026-01-01T00:00', what); assert.ok(Math.abs((r.t[59] - r.t[0]) / 3600000 - 59) < 1e-6, what);
        assert.ok(Math.abs(r.p[0] - 2500.125) < 1e-3 && Math.abs(r.p[59] - 2559.125) < 1e-3, what);
      };
      check(await load(app, book(app, { rows: [H].concat(N.map((i) => [day(i), fr(i), p(i)])) })), 'workbook');
      const paste = async (rows, sep) => { app.select('bu_src', 'paste'); app.select('bu_g_tz', 'utc'); app.el('bu_g_paste').value = rows.map((r) => r.join(sep)).join('\n'); app.click('bu_g_load'); for (let i = 0; i < 30; i++) await app.flushAsync(1); return txt(app.el('bu_g_status')); };
      check(await paste([H].concat(N.map((i) => [day(i), fr(i), p(i)])), '\t'), 'pasted serial');
      const iso = (i) => '2026-01-0' + (1 + Math.floor(i / 24)), p2 = (v) => String(v).padStart(2, '0');
      check(await paste([H].concat(N.map((i) => [iso(i), p2(i % 24) + ':00:00', p(i)])), ','), 'pasted clock');
      check(await paste([H].concat(N.map((i) => ['0' + (1 + Math.floor(i / 24)) + '/01/2026', (i % 12 || 12) + ':00 ' + (i % 24 < 12 ? 'AM' : 'PM'), p(i)])), '\t'), 'pasted AM / PM');
      // dates repeated without any time column: refused, the record before stays
      const st = await paste([['Date', 'Pressure (psia)']].concat(N.map((i) => [day(i), p(i)])), '\t'); assert.match(st, /same date and no time column was found/); assert.strictEqual(P(app).mem().record.n, 60);
      assert.strictEqual(app.errors.length, 0, app.errors.map((e) => e.message).join('; '));
    },
  },
  {
    name: 'F62R-22 a sheet with a title row, a header and a row of units: the pressure column is the pressure, in the unit of that row',
    wp: WP,
    async run(app, assert) {
      app.hook.nav('buildup'); app.flush(60);
      const N = Array.from({ length: 60 }, (_, i) => i);
      const st = await load(app, book(app, { rows: [['Gauge run 2'], ['Date', 'Time', 'Pressure', 'Temperature'], ['date', 'hh:mm', 'psig', 'degF']].concat(N.map((i) => [46023 + Math.floor(i / 24), (i % 24) / 24, 2500 + i, 180])) }));
      const r = P(app).mem().record; assert.match(st, /Pressure read as psig \(from the column header\).*Loaded 60 samples/, st);
      assert.strictEqual(r.n, 60); assert.ok(Math.abs(r.p[0] - 2514.696) < 1e-3, String(r.p[0])); assert.ok(Math.abs(r.T[0] - 180) < 1e-3);
      const st2 = await load(app, book(app, { rows: [['Gauge run 2'], [], ['Date time', 'Pressure', 'Temperature'], ['', 'psig', '°F']].concat(N.map((i) => [46023 + i / 24, 2500 + i, 180])) }));
      assert.match(st2, /psig .*Loaded 60 samples/, st2); assert.ok(Math.abs(P(app).mem().record.p[59] - 2573.696) < 1e-3);
    },
  },
  {
    name: 'F62R-23 many rows that become few samples are said as a warning, not with a tick',
    wp: WP,
    async run(app, assert) {
      app.hook.nav('buildup'); app.flush(60); app.select('bu_src', 'paste'); app.select('bu_g_tz', 'utc');
      app.el('bu_g_paste').value = 'time (h),pressure (psia)\n' + Array.from({ length: 60 }, (_, i) => Math.floor(i / 20) + ',' + (2500 + i)).join('\n'); app.click('bu_g_load'); for (let i = 0; i < 30; i++) await app.flushAsync(1);
      const st = txt(app.el('bu_g_status')); assert.match(st, /Only 3 samples came out of 60 rows/); assert.ok(!/✓/.test(st), st);
    },
  },
  // ── repair round 2 ──
  {
    name: 'R622-1 an empty or "n/a" pressure among the first rows of a workbook keeps the header and its unit: the same record as the same rows pasted (kPa and psig, serial and text times)',
    wp: WP,
    async run(app, assert) {
      app.hook.nav('buildup'); app.flush(60); app.select('bu_g_tz', 'utc');
      const iso = (i) => new Date(Date.UTC(2026, 0, 1, 12) + i * 36e5).toISOString().slice(0, 16).replace('T', ' ');
      const rec = () => { const r = P(app).mem().record; return { n: r.n, o: r.origin_ms, t0: r.t[0], p: Array.from(r.p).map((x) => +x.toFixed(6)) }; };
      const paste = async (rows) => { app.select('bu_src', 'paste'); app.el('bu_g_paste').value = rows.map((r) => r.map((v) => (v == null ? '' : v)).join('\t')).join('\n'); app.click('bu_g_load'); for (let i = 0; i < 30; i++) await app.flushAsync(1); return txt(app.el('bu_g_status')); };
      for (const [u, p0, first] of [['kPa(a)', 17000, 17000 / 6.894757], ['psig', 2500, 2514.696]]) for (const bad of [null, 'n/a']) for (const gaps of [[0], [1], [2], [0, 1, 2]]) for (const time of [(i) => 46023.5 + i / 24, iso]) {
        const rows = [['Date time', 'Pressure (' + u + ')']]; for (let i = 0; i < 60; i++) rows.push([time(i), gaps.includes(i) ? bad : p0 + i]);
        const what = [u, bad, gaps.join('+'), rows[1][0]].join(' / ');
        const st = await load(app, book(app, { sheets: [['Gauge', [['Run 2'], []].concat(rows)]] })), a = P(app).mem().record ? rec() : {};
        assert.ok(!/No unit/.test(st) && new RegExp('Loaded ' + (60 - gaps.length) + ' samples').test(st), what + ': ' + st);
        assert.strictEqual(a.n, 60 - gaps.length, what); assert.ok(Math.abs(a.p[0] - first - (gaps.includes(0) ? gaps.length : 0) * (u === 'psig' ? 1 : 1 / 6.894757)) < 0.01, what + ': ' + a.p[0]);
        await paste(rows); const c = rec(); assert.deepStrictEqual([a.n, a.p], [c.n, c.p], what); assert.ok(Math.abs(a.o + a.t0 - c.o - c.t0) < 2, what);
      }
      // an empty row among the first rows is no header either
      const R = [['Date time', 'Pressure (kPa(a))'], [46023.5, 17000], []]; for (let i = 1; i < 60; i++) R.push([46023.5 + i / 24, 17000 + i]);
      assert.match(await load(app, book(app, { sheets: [['Gauge', R]] })), /Loaded 60 samples/); assert.ok(Math.abs(rec().p[0] - 2465.642) < 0.01);
    },
  },
  {
    name: 'R622-2 the gauge sheet is found by its header: a hidden sheet and a pipe tally before it are left out and named; without such a sheet the reading carries a warning',
    wp: WP,
    async run(app, assert) {
      app.hook.nav('buildup'); app.flush(60);
      const g = (p) => [['Date time', 'Pressure (psia)']].concat(Array.from({ length: 60 }, (_, i) => [46023.5 + i / 24, p + i])), tally = [['Joint', 'Length', 'OD']].concat(Array.from({ length: 20 }, (_, i) => [i + 1, 31.2, 3.5]));
      let st = await load(app, book(app, { sheets: [['Old &amp; run', g(1500), 'hidden'], ['Tally', tally], ['Gauge', g(2500)]] }));
      assert.match(st, /Loaded 60 samples from gauge\.xlsx, sheet "Gauge" \(not read: Tally, Old & run \(hidden\)\)/); assert.strictEqual(Math.round(P(app).mem().record.p[0]), 2500);
      st = await load(app, book(app, { sheets: [['Tally', tally]] })); assert.match(st, /⚠.*sheet "Tally" does not name a time and a pressure/);
      assert.match(await load(app, book(app, { sheets: [['Notes', [['x']]], ['Old', g(1500), 'veryHidden']] })), /No sheet of this workbook holds a table with numbers\. Hidden sheets are not read: Old/);
      assert.strictEqual(app.errors.length, 0, app.errors.map((e) => e.message).join('; '));
    },
  },
];
