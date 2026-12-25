// Fault fixes on release 6.2, lane W — W6 Build-up Surveillance: the section pills without a target are off; an .xlsx gauge file is read.
'use strict';
const WP = 'F62W';
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const P = (app) => app.win.WTS_buildup.page;
// a small workbook by hand: a notes sheet, then the gauge sheet with date cells as serial days (as every spreadsheet program stores them)
function book(app, o) {
  o = o || {};
  const cell = (v, c, r) => (typeof v === 'number' ? `<c r="${c}${r}"><v>${v}</v></c>` : `<c r="${c}${r}" t="s"><v>${o.ss.indexOf(v)}</v></c>`);
  o.ss = ['Gauge run 2', 'Date time', 'Pressure (psia)'];
  const sheet = (rows) => '<worksheet><sheetData>' + rows.map((r, i) => `<row r="${i + 1}">` + r.map((v, j) => cell(v, 'AB'[j], i + 1)).join('') + '</row>').join('') + '</sheetData></worksheet>';
  const data = [['Date time', 'Pressure (psia)']]; for (let i = 0; i < 60; i++) data.push([46023.5 + i / 24, 2500 + i]);           // 1 Jan 2026 12:00, hourly
  const E = [{ name: 'xl/workbook.xml', data: `<workbook><workbookPr${o.y1904 ? ' date1904="1"' : ''}/><sheets><sheet name="Notes" sheetId="1" r:id="rId1"/><sheet name="Gauge" sheetId="2" r:id="rId2"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>' },
    { name: 'xl/sharedStrings.xml', data: '<sst>' + o.ss.map((s) => `<si><t>${s}</t></si>`).join('') + '</sst>' },
    { name: 'xl/worksheets/sheet1.xml', data: sheet([['Gauge run 2']]) }, { name: 'xl/worksheets/sheet2.xml', data: sheet(o.empty ? [] : data) }];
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
];
