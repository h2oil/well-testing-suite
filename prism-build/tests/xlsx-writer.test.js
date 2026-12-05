// Release 5.1 lane 5.1/L1 — the .xlsx workbook writer WTS_xlsx (49-calc-xlsx.js; docs/V5X-PLAN.md §5.1-3 C51-2, §5.1-4 "XLSX parts" /
// "Worksheet XML"; fixture tests/_v5x-51-shapes.js F3, F5, F9, PART_DETAILS). Structural checks of the ISO/IEC 29500 subset, byte stability,
// and an independent read with the bundled spreadsheet library (ios-app/ios-additions/libs, the same hash-pinned file the app lazy-loads).
//
//   XW1  part list and ZIP order for 1 table + 1 chart + a snapshot = the 17 parts of F9; sheet order Summary, Inputs, Results, T1, C1,
//        Run snapshot; nothing else (no shared strings, calcChain, theme, macros)
//   XW2  [Content_Types].xml: Defaults rels / xml / png; an Override for every other XML part, with the right content type
//   XW3  relationship closure: every target exists (relative targets), every part is reached from _rels/.rels
//   XW4  every XML part is well-formed (test tokenizer)
//   XW5  worksheet element order (frozen), frozen pane below row 1, defaultRowHeight 15, margins, paperSize 9 / 1, fitToPage only landscape,
//        the oddFooter of F (with &amp;), drawing last
//   XW6  sheet names (strip [ ] : * ? / \, ≤ 31, unique case-insensitively with " (2)", History → "History (1)", ' doubled in references);
//        column letters F3
//   XW7  styles.xml = F5 (numFmts 164–173, cellXfs 0–16, fills none / gray125 first, cellStyleXfs + xfId); CELL_CASES (1,117.2 → s=3 and the
//        exact <c>, 1.0025 → s=14, 2026 → s=10, decimal comma 1117,2 → s=11); column width 18
//   XW8  escaping: & < > " escaped, XML-invalid code points removed, a literal _xHHHH_ kept (_x005F_ escape), CR kept (_x000D_)
//   XW9  a text cell is cut at 32,767 characters with TEXT_TRUNCATED; more than 2,000,000 cells → TOO_MANY_CELLS (no throw); no WTS_zip → MISSING_ENGINE
//   XW10 docProps/core.xml: dcterms created / modified with xsi:type="dcterms:W3CDTF" (xsi declared), seconds, Z; app.xml constant
//   XW11 byte stability: a fixed now gives the same bytes, also after changing process.env.TZ; the DOS stamp = the UTC parts of now
//   XW12 read(build(book)) deep-equals grid(book): stored, and after a deflated re-save by the spreadsheet library (DecompressionStream and
//        the VIA_LIBRARY path); the library reads the original file to the same values (independent reader)
//   XW13 Verify's path: grid(fromReportModel(JSON round trip of the model, picture data URL dropped)) = read() of the exported bytes, native and
//        after a compressed re-save, with an untitled section, a blank client value, an empty value, a picture item and a null point
'use strict';

const path = require('path');
const F = require('./_v5x-51-shapes.js');

const WP = '51-W';
const LIB = path.join(__dirname, '..', '..', 'ios-app', 'ios-additions', 'libs', 'xlsx.full.min.js');
const plain = (v) => JSON.parse(JSON.stringify(v));
const u16 = (b, p) => b[p] | (b[p + 1] << 8);
const u32 = (b, p) => (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0;
function unzip(bytes) {
  const b = Buffer.from(bytes), out = [];
  let p = 0;
  while (p + 30 <= b.length && u32(b, p) === 0x04034b50) {
    const method = u16(b, p + 8), size = u32(b, p + 18), nlen = u16(b, p + 26), xlen = u16(b, p + 28);
    out.push({ name: b.slice(p + 30, p + 30 + nlen).toString('utf8'), method, text: b.slice(p + 30 + nlen + xlen, p + 30 + nlen + xlen + size).toString('utf8'), dosTime: u16(b, p + 10), dosDate: u16(b, p + 12) });
    p += 30 + nlen + xlen + size;
  }
  return out;
}
function wellFormed(xml) {
  const s = xml.replace(/^<\?xml[^?]*\?>\s*/, '');
  const stack = []; let roots = 0, i = 0;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    const text = s.slice(i, lt === -1 ? s.length : lt);
    if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-f]+;)/i.test(text)) return 'bad entity in text';
    if (lt === -1) break;
    const gt = s.indexOf('>', lt);
    if (gt === -1) return 'unclosed tag';
    const tag = s.slice(lt + 1, gt);
    if (/</.test(tag)) return 'stray < in tag';
    if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-f]+;)/i.test(tag)) return 'bad entity in attribute';
    if (tag[0] === '/') { const n = tag.slice(1).trim(); if (stack.pop() !== n) return 'mismatched </' + n + '>'; }
    else if (tag[tag.length - 1] !== '/') { const n = tag.split(/\s/)[0]; if (!stack.length) roots++; stack.push(n); }
    else if (!stack.length) roots++;
    i = gt + 1;
  }
  return stack.length ? 'unclosed ' + stack[stack.length - 1] : roots === 1 ? '' : 'roots ' + roots;
}
const pts = (n, f) => Array.from({ length: n }, (_, i) => ({ x: i + 1, y: f(i + 1) }));
// a page model shaped like collectPageReport(…, {charts, units, series}) + one table + one chart with series (F6 System plot)
function pageModel() {
  return { title: 'Well Performance', subtitle: 'Oil well', date: '2026-12-04', ctx: { units: 'imperial', decimalComma: false },
    client: [{ label: 'Well', value: 'W-1' }],
    inputs: [{ title: 'Meter', items: [{ type: 'kv', label: 'Oil meter factor', value: '1.0025', kind: 'input' }, { type: 'kv', label: 'Year', value: '2026', kind: 'input' }] }],
    results: [{ title: 'Rates', items: [{ type: 'kv', label: 'Net oil rate', value: '1,117.2 STB/d', kind: 'result' },
      { type: 'table', head: ['Period', 'Rate'], rows: [[{ t: 'F1' }, { t: '1,117.2 STB/d' }], [{ t: 'F2' }, { t: '900.5 STB/d' }]] }] },
      { title: 'System plot', items: [{ type: 'chart', src: 'data:image/png;base64,AA', w: 1200, h: 600, series: { xLabel: 'q (STB/d)', yLabel: 'pwf (psia)',
        datasets: [{ label: 'IPR', color: '#58a6ff', data: pts(25, (x) => 4000 - 10 * x) }, { label: 'VLP', data: pts(25, (x) => 1000 + 5 * x) }] } }] }] };
}
const SNAP = { format: 'wts-run-snapshot', v: 1, app: { ver: '5.1' }, at: '2026-12-04T10:15:00Z', route: 'wellperf', well: { id: 'w1', name: 'W-1' }, unitSystem: 'imperial', decimalComma: false,
  template: null, grid: { v: 1, charts: 'native', blocks: null }, canon: { inputs: {}, outputs: {} }, shown: {}, methods: [{ key: 'aga3.c', status: 'provisional', label: 'provisional — not verified against a published example', source: 'Author A (1999)' }],
  warnings: [], hashes: { algo: 'sha256', inputs: 'a'.repeat(64), outputs: 'b'.repeat(64), methods: 'c'.repeat(64), shown: 'd'.repeat(64), run: 'e'.repeat(64) }, fingerprint: '0123456789abcdef',
  note: 'Edit detection only: shows whether the values changed since export. Not a signature.' };
function make(app, opts) {
  const X = app.win.WTS_xlsx;
  const book = X.fromReportModel(app.toWin(pageModel()), app.toWin({}));
  const r = X.build(book, app.toWin(Object.assign({ now: '2026-12-04T10:15:00Z', snapshot: SNAP, pageSize: 'A4' }, opts || {})));
  return { X, book, r, parts: r.ok ? unzip(r.bytes) : [] };
}
const part = (parts, n) => (parts.find((p) => p.name === n) || {}).text || '';

module.exports = [
  {
    name: 'XW1 part list and order (F9: 17 parts), sheet order, nothing extra',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      assert.ok(W.WTS_xlsx && !W.WTS_xlsx.NOT_BUILT && (W.__V5_STUBS || []).indexOf('WTS_xlsx') === -1, 'built, not a stub');
      const { r, parts } = make(app);
      assert.ok(r.ok, 'build ok: ' + r.errors.join('; '));
      assert.deepStrictEqual(parts.map((p) => p.name), F.PARTS_ONE_TABLE_ONE_CHART, 'F9 part list in ZIP order');
      assert.deepStrictEqual(plain(r.parts), F.PARTS_ONE_TABLE_ONE_CHART, 'r.parts');
      assert.deepStrictEqual(plain(r.sheets), ['Summary', 'Inputs', 'Results', 'T1 Rates', 'C1 System plot', 'Run snapshot'], 'sheet order (SHEET_ORDER)');
      assert.ok(parts.every((p) => p.method === 0), 'stored parts');
      assert.ok(!parts.some((p) => /sharedStrings|calcChain|theme|vbaProject|externalLink|customXml/.test(p.name)), 'no shared strings, calcChain, theme, macros, links, custom XML');
      const sh = /<sheets>([\s\S]*)<\/sheets>/.exec(part(parts, 'xl/workbook.xml'))[1];
      assert.deepStrictEqual((sh.match(/name="[^"]+"/g) || []).map((x) => x.slice(6, -1)), plain(r.sheets), 'workbook sheet names');
    },
  },
  {
    name: 'XW2 content types: Defaults rels / xml / png and an Override for every other XML part',
    wp: WP,
    run(app, assert) {
      const { parts } = make(app);
      const ct = part(parts, '[Content_Types].xml');
      assert.ok(/<Default Extension="rels" ContentType="application\/vnd\.openxmlformats-package\.relationships\+xml"\/>/.test(ct), 'rels default');
      assert.ok(/<Default Extension="xml" ContentType="application\/xml"\/>/.test(ct) && /<Default Extension="png" ContentType="image\/png"\/>/.test(ct), 'xml / png defaults');
      const want = { 'docProps/core.xml': 'application/vnd.openxmlformats-package.core-properties+xml', 'docProps/app.xml': 'application/vnd.openxmlformats-officedocument.extended-properties+xml',
        'xl/workbook.xml': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml', 'xl/styles.xml': 'application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml',
        'xl/worksheets/sheet1.xml': 'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml', 'xl/drawings/drawing1.xml': 'application/vnd.openxmlformats-officedocument.drawing+xml',
        'xl/charts/chart1.xml': 'application/vnd.openxmlformats-officedocument.drawingml.chart+xml' };
      Object.keys(want).forEach((n) => assert.ok(ct.indexOf('<Override PartName="/' + n + '" ContentType="' + want[n] + '"/>') !== -1, 'override ' + n));
      parts.filter((p) => /\.xml$/.test(p.name) && p.name !== '[Content_Types].xml').forEach((p) => assert.ok(ct.indexOf('PartName="/' + p.name + '"') !== -1, 'every XML part has an Override: ' + p.name));
      assert.strictEqual((ct.match(/<Override /g) || []).length, parts.filter((p) => /\.xml$/.test(p.name) && p.name !== '[Content_Types].xml').length, 'no Override for a missing part');
    },
  },
  {
    name: 'XW3 relationship closure: targets exist, every part reached from _rels/.rels',
    wp: WP,
    run(app, assert) {
      const { parts } = make(app, { snapshot: null });
      const names = new Set(parts.map((p) => p.name)), reached = new Set(['[Content_Types].xml']);
      const walk = (relsName, base) => {
        reached.add(relsName);
        const t = part(parts, relsName);
        (t.match(/<Relationship [^>]+>/g) || []).forEach((r) => {
          const tg = /Target="([^"]+)"/.exec(r)[1];
          assert.ok(!/^\//.test(tg) && !/^[a-z]+:/i.test(tg), 'relative target ' + tg);
          const full = path.posix.normalize(path.posix.join(base, tg));
          assert.ok(names.has(full), relsName + ' → ' + full + ' exists');
          if (reached.has(full)) return;
          reached.add(full);
          const rels = path.posix.join(path.posix.dirname(full), '_rels', path.posix.basename(full) + '.rels');
          if (names.has(rels)) walk(rels, path.posix.dirname(full));
        });
      };
      walk('_rels/.rels', '');
      parts.forEach((p) => assert.ok(reached.has(p.name), 'reached: ' + p.name));
      assert.ok(/Id="rId1" Type="[^"]+\/officeDocument" Target="xl\/workbook\.xml"/.test(part(parts, '_rels/.rels')), 'officeDocument rId1');
      assert.ok(/Id="rId6" Type="[^"]+\/styles" Target="styles\.xml"/.test(part(parts, 'xl/_rels/workbook.xml.rels')), 'styles rId(n+1) = rId6 for 5 sheets');
    },
  },
  {
    name: 'XW4 every XML part is well-formed',
    wp: WP,
    run(app, assert) {
      const { r, parts } = make(app);
      assert.ok(r.ok && parts.length === 17, 'built (17 parts)');
      parts.filter((p) => /\.(xml|rels)$/.test(p.name)).forEach((p) => {
        assert.ok(/^<\?xml version="1\.0" encoding="UTF-8" standalone="yes"\?>\n/.test(p.text), p.name + ' XML declaration');
        assert.strictEqual(wellFormed(p.text), '', p.name);
      });
    },
  },
  {
    name: 'XW5 worksheet element order, pane, margins, paper size, fitToPage, footer, drawing',
    wp: WP,
    run(app, assert) {
      const { parts } = make(app);
      const ORDER = ['sheetPr', 'dimension', 'sheetViews', 'sheetFormatPr', 'cols', 'sheetData', 'printOptions', 'pageMargins', 'pageSetup', 'headerFooter', 'drawing'];
      parts.filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/.test(p.name)).forEach((p) => {
        const inner = /<worksheet [^>]+>([\s\S]*)<\/worksheet>/.exec(p.text)[1];
        const tops = []; let depth = 0;
        inner.replace(/<(\/?)([A-Za-z]+)([^>]*?)(\/?)>/g, (all, close, n, a, self) => { if (!close && depth === 0) tops.push(n); if (!close && !self) depth++; if (close) depth--; return all; });
        const idx = tops.map((t) => ORDER.indexOf(t));
        assert.ok(idx.every((x) => x >= 0) && idx.every((x, i) => !i || x > idx[i - 1]), p.name + ' order ' + tops.join(','));
        assert.ok(p.text.indexOf('<sheetFormatPr defaultRowHeight="15"/>') !== -1 && p.text.indexOf('<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>') !== -1, p.name + ' row height / margins');
        assert.ok(p.text.indexOf(F.PART_DETAILS.footer) !== -1, p.name + ' footer');
        const land = /orientation="landscape"/.test(p.text);
        assert.strictEqual(/<sheetPr><pageSetUpPr fitToPage="1"\/><\/sheetPr>/.test(p.text), land, p.name + ' fitToPage only when landscape');
        assert.ok(/<pageSetup paperSize="9" orientation="(landscape|portrait)" fitToWidth="1" fitToHeight="0"\/>/.test(p.text), p.name + ' A4');
      });
      const inputs = part(parts, 'xl/worksheets/sheet2.xml');
      assert.ok(/<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"\/>/.test(inputs), 'frozen pane below row 1 on Inputs');
      assert.ok(/<drawing r:id="rId1"\/><\/worksheet>$/.test(part(parts, 'xl/worksheets/sheet5.xml')), 'drawing last on the chart sheet');
      assert.ok(/orientation="landscape"/.test(part(parts, 'xl/worksheets/sheet5.xml')), 'chart sheet landscape');
      const L = make(app, { pageSize: 'Letter' }).parts;
      assert.ok(/paperSize="1"/.test(part(L, 'xl/worksheets/sheet2.xml')), 'Letter → paperSize 1');
      // a wide table prints landscape ('auto')
      const X = app.win.WTS_xlsx, wide = X.build(app.toWin({ sheets: [{ name: 'Wide', rows: [['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']], print: { landscape: 'auto', titleRows: 1 } }] }), app.toWin({ now: '2026-12-04T10:15:00Z' }));
      assert.ok(/orientation="landscape"/.test(part(unzip(wide.bytes), 'xl/worksheets/sheet1.xml')), '8 columns → landscape');
      assert.ok(/<definedName name="_xlnm\.Print_Titles" localSheetId="0">'Wide'!\$1:\$1<\/definedName>/.test(part(unzip(wide.bytes), 'xl/workbook.xml')), 'repeated header row (Print_Titles)');
    },
  },
  {
    name: 'XW6 sheet names and column letters (F3)',
    wp: WP,
    run(app, assert) {
      const X = app.win.WTS_xlsx;
      Object.keys(F.COLS).forEach((n) => assert.strictEqual(X.colName(Number(n)), F.COLS[n], 'column ' + n));
      const got = plain(X.sheetName(app.toWin(['a[b]:c*?/d\\e', "'Quoted'", 'x'.repeat(40), 'Results', 'results', 'RESULTS', 'History', '', 'T1 ' + 'y'.repeat(40), 'T1 ' + 'y'.repeat(40)])));
      assert.strictEqual(got[0], 'abcde', 'strip [ ] : * ? / \\');
      assert.strictEqual(got[1], 'Quoted', "no ' at the ends");
      assert.strictEqual(got[2], 'x'.repeat(31), '≤ 31 characters');
      assert.deepStrictEqual(got.slice(3, 6), ['Results', 'results (2)', 'RESULTS (3)'], 'unique case-insensitively');
      assert.strictEqual(got[6], 'History (1)', 'History reserved');
      assert.strictEqual(got[7], 'Sheet', 'empty → Sheet');
      assert.ok(got[9].length <= 31 && / \(2\)$/.test(got[9]) && got[8] !== got[9], 'a cut name still gets a suffix within 31: ' + got[9]);
      const b = X.build(app.toWin({ sheets: [{ name: "O'Brien plot", rows: [['x', 'y'], [1, 2]], charts: [{ title: 't', x: {}, y: {}, series: [{ name: 'y', xRef: { sheet: "O'Brien plot", col: 1, r0: 2, r1: 2 }, yRef: { sheet: "O'Brien plot", col: 2, r0: 2, r1: 2 }, nameRef: { sheet: "O'Brien plot", col: 2, row: 1 } }], at: { col: 3, row: 0, cols: 10, rows: 20 } }] }] }), app.toWin({ now: '2026-12-04T10:15:00Z' }));
      assert.ok(part(unzip(b.bytes), 'xl/charts/chart1.xml').indexOf("<c:f>'O''Brien plot'!$A$2:$A$2</c:f>") !== -1, "references quote the name and double '");
    },
  },
  {
    name: 'XW7 styles (F5) and CELL_CASES: grouped / ungrouped decimals, the exact <c>, column width 18',
    wp: WP,
    run(app, assert) {
      const { parts } = make(app);
      const st = part(parts, 'xl/styles.xml');
      const fmts = {}; (st.match(/<numFmt [^>]+>/g) || []).forEach((t) => { fmts[/numFmtId="(\d+)"/.exec(t)[1]] = /formatCode="([^"]+)"/.exec(t)[1]; });
      assert.deepStrictEqual(Object.keys(fmts).map(Number), [164, 165, 166, 167, 168, 169, 170, 171, 172, 173], 'numFmts 164–173');
      const xfs = /<cellXfs count="17">([\s\S]*?)<\/cellXfs>/.exec(st)[1].match(/<xf [^>]+>/g);
      assert.strictEqual(xfs.length, 17, 'cellXfs 0–16');
      xfs.forEach((x, i) => {
        assert.ok(/xfId="0"/.test(x), 'xf ' + i + ' has xfId');
        const id = Number(/numFmtId="(\d+)"/.exec(x)[1]), S = F.STYLES[i];
        if (S && typeof S === 'object') { assert.strictEqual(id, S.numFmtId, 'xf ' + i + ' → numFmt ' + S.numFmtId); if (S.code && id >= 164) assert.strictEqual(fmts[id], S.code, 'code ' + S.code); }
        else assert.strictEqual(id, 0, 'xf ' + i + ' ' + S);
      });
      assert.ok(/fontId="1" fillId="2"/.test(xfs[1]) && /fontId="2"/.test(xfs[9]), 'header (1) and title (9)');
      assert.ok(/<fills count="3"><fill><patternFill patternType="none"\/><\/fill><fill><patternFill patternType="gray125"\/><\/fill>/.test(st), 'fills 0 / 1 reserved');
      assert.ok(/<cellStyleXfs count="1">/.test(st) && /<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"\/><\/cellStyles>/.test(st), 'cellStyleXfs / cellStyles');
      const res = part(parts, 'xl/worksheets/sheet3.xml'), inp = part(parts, 'xl/worksheets/sheet2.xml');
      assert.ok(res.indexOf(F.CELL_CASES[0].xml) !== -1, 'F5 worked case 1,117.2 STB/d → ' + F.CELL_CASES[0].xml);
      assert.ok(/<c r="E2" t="inlineStr"><is><t xml:space="preserve">STB\/d<\/t><\/is><\/c>/.test(res), 'E2 = STB/d');
      assert.ok(inp.indexOf('<c r="D2" s="' + F.CELL_CASES[1].s + '"><v>1.0025</v></c>') !== -1, '1.0025 → s=14');
      assert.ok(inp.indexOf('<c r="D3" s="' + F.CELL_CASES[2].s + '"><v>2026</v></c>') !== -1, '2026 → s=10');
      assert.ok(inp.indexOf('<col min="2" max="2" width="' + F.CELL_CASES[3].colWidth.width + '" customWidth="1"/>') !== -1, 'Oil meter factor → width 18');
      const X = app.win.WTS_xlsx;
      assert.strictEqual(X._numStyle('1117,2', true), 'dp1u', 'decimal comma on: 1117,2 → 1 dp ungrouped (s=11)');
      assert.strictEqual(X._numStyle('1,117', false), 'dp0', 'comma group, point decimal app: grouped 0 dp');
      assert.strictEqual(X._numStyle('1,117', true), 'dp3u', 'decimal comma on: 1,117 is 1.117 (3 dp)');
      assert.strictEqual(X._numStyle('116 189.4567 Mscf/d', false), 'dp4', 'space groups → grouped 4 dp');
      assert.strictEqual(X._numStyle('1.23456789', false), 'dp6u', 'clamped at 6');
      assert.strictEqual(X._numStyle('n/a', false), null, 'no number');
    },
  },
  {
    name: 'XW8 escaping and invalid characters; literal _xHHHH_ and CR survive a read',
    wp: WP,
    async run(app, assert) {
      const X = app.win.WTS_xlsx;
      const txt = ['a & b < c > d "e"', 'bad\u0001\u000b￾ chars\ud800!', 'code _x0041_ stays', 'line1\r\nline2\rline3', 'tab\there'];
      const b = X.build(app.toWin({ sheets: [{ name: 'S', rows: txt.map((t) => [t]) }] }), app.toWin({ now: '2026-12-04T10:15:00Z' }));
      const xml = part(unzip(b.bytes), 'xl/worksheets/sheet1.xml');
      assert.ok(xml.indexOf('a &amp; b &lt; c &gt; d &quot;e&quot;') !== -1, '& < > " escaped');
      assert.ok(xml.indexOf('bad chars!') !== -1, 'U+0001, U+000B, U+FFFE and a lone surrogate removed');
      assert.ok(xml.indexOf('_x005F_x0041_') !== -1, 'literal _x0041_ escaped as _x005F_x0041_');
      assert.ok(xml.indexOf('line1_x000D_\nline2_x000D_line3') !== -1, 'CR written as _x000D_');
      assert.strictEqual(wellFormed(xml), '', 'well-formed');
      const r = await X.read(b.bytes);
      assert.ok(r.ok, 'read ok');
      assert.deepStrictEqual(plain(r.sheets.S), [['a & b < c > d "e"'], ['bad chars!'], ['code _x0041_ stays'], ['line1\r\nline2\rline3'], ['tab\there']], 'read back exactly (decoded)');
      assert.deepStrictEqual(plain(r.sheets.S), plain(X.grid(b.bytes ? app.toWin({ sheets: [{ name: 'S', rows: txt.map((t) => [t]) }] }) : null).S), 'read = grid');
    },
  },
  {
    name: 'XW9 truncation at 32,767 (TEXT_TRUNCATED), TOO_MANY_CELLS, MISSING_ENGINE — no throw',
    wp: WP,
    run(app, assert) {
      const W = app.win, X = W.WTS_xlsx;
      const b = X.build(app.toWin({ sheets: [{ name: 'S', rows: [['x'.repeat(40000)]] }] }), app.toWin({ now: '2026-12-04T10:15:00Z' }));
      assert.ok(b.ok && b.warnings.some((x) => x.code === 'TEXT_TRUNCATED'), 'warning');
      const t = /<t xml:space="preserve">(x+)<\/t>/.exec(part(unzip(b.bytes), 'xl/worksheets/sheet1.xml'))[1];
      assert.strictEqual(t.length, F.LIMITS.textCell, 'cut at 32,767');
      assert.strictEqual(plain(X.grid(app.toWin({ sheets: [{ name: 'S', rows: [['x'.repeat(40000)]] }] }))).S[0][0].length, 32767, 'grid applies the same cut');
      const row = new W.Array(2001); for (let i = 0; i < row.length; i++) row[i] = 1;
      const rows = new W.Array(1000); for (let i = 0; i < rows.length; i++) rows[i] = row;
      const big = X.build({ sheets: [{ name: 'Big', rows }] }, app.toWin({}));
      assert.ok(big.ok === false && big.code === 'TOO_MANY_CELLS', '2,001,000 cells refused: ' + big.code);
      assert.strictEqual(X.build(null).code, 'BAD_BOOK', 'no book');
      const keep = W.WTS_zip;
      try { W.WTS_zip = undefined; assert.strictEqual(X.build(app.toWin({ sheets: [{ name: 'S', rows: [] }] })).code, 'MISSING_ENGINE', 'no zip writer'); }
      finally { W.WTS_zip = keep; }
      assert.strictEqual(plain(X.LIMITS).cellsPerSheet, F.LIMITS.cellsPerSheet, 'LIMITS.cellsPerSheet');
      assert.strictEqual(X.LIMITS.seriesPoints, F.LIMITS.seriesPoints); assert.strictEqual(X.LIMITS.sheetName, F.LIMITS.sheetName); assert.strictEqual(X.LIMITS.textCell, F.LIMITS.textCell);
    },
  },
  {
    name: 'XW10 core.xml W3CDTF (xsi declared), creator, app.xml constant',
    wp: WP,
    run(app, assert) {
      const { parts } = make(app, { now: '2026-12-04T10:15:00.789Z' });
      const core = part(parts, 'docProps/core.xml');
      assert.ok(/xmlns:xsi="http:\/\/www\.w3\.org\/2001\/XMLSchema-instance"/.test(core), 'xsi namespace declared');
      assert.ok(core.indexOf('<dcterms:created ' + F.PART_DETAILS.coreDate + '>2026-12-04T10:15:00Z</dcterms:created>') !== -1, 'created, seconds, Z');
      assert.ok(core.indexOf('<dcterms:modified ' + F.PART_DETAILS.coreDate + '>2026-12-04T10:15:00Z</dcterms:modified>') !== -1, 'modified');
      assert.ok(/<dc:creator>Well Testing Suite<\/dc:creator>/.test(core) && /<dc:title>Well Performance<\/dc:title>/.test(core), 'creator / title');
      assert.strictEqual(part(parts, 'docProps/app.xml'), '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="' + 'ht' + 'tp:/' + '/schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Well Testing Suite</Application></Properties>', 'app.xml constant');
    },
  },
  {
    name: 'XW11 byte stability for a fixed now, also after changing process.env.TZ; DOS stamp = UTC parts of now',
    wp: WP,
    run(app, assert) {
      const crypto = require('crypto'), hex = (b) => crypto.createHash('sha256').update(Buffer.from(b)).digest('hex');
      const tz = process.env.TZ;
      let a, b, c;
      try {
        process.env.TZ = 'UTC'; a = make(app).r.bytes;
        process.env.TZ = 'Asia/Tokyo'; b = make(app).r.bytes;
        process.env.TZ = 'America/Los_Angeles'; c = make(app).r.bytes;
      } finally { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; }
      assert.strictEqual(hex(a), hex(b), 'UTC = Tokyo'); assert.strictEqual(hex(a), hex(c), 'UTC = Los Angeles');
      assert.strictEqual(hex(make(app).r.bytes), hex(a), 'repeatable');
      assert.notStrictEqual(hex(make(app, { now: '2026-12-04T10:15:02Z' }).r.bytes), hex(a), 'another now → other bytes');
      const p = unzip(a)[0];
      assert.strictEqual(p.dosTime, (10 << 11) | (15 << 5) | 0, 'DOS time 10:15:00 UTC');
      assert.strictEqual(p.dosDate, ((2026 - 1980) << 9) | (12 << 5) | 4, 'DOS date 2026-12-04');
    },
  },
  {
    name: 'XW12 read(build(book)) = grid(book): stored, deflated re-save (DecompressionStream and VIA_LIBRARY); the library reads the same values',
    wp: WP,
    opts: { streams: 'node' },
    async run(app, assert, ctx) {
      const XL = require(LIB);
      const { X, book, r } = make(app);
      const g = plain(X.grid(book));
      const rd = await X.read(r.bytes);
      assert.ok(rd.ok && !rd.code, 'native read');
      Object.keys(g).forEach((n) => assert.deepStrictEqual(plain(rd.sheets[n]), g[n], 'stored: ' + n));
      // the bundled spreadsheet library reads our file to the same values (independent reader)
      const wb = XL.read(Buffer.from(r.bytes), { type: 'buffer' });
      assert.deepStrictEqual(wb.SheetNames, plain(r.sheets), 'library sheet names');
      assert.deepStrictEqual(Object.keys(g), plain(r.sheets).slice(0, 5), 'grid = the book sheets (the snapshot sheet is added by build)');
      assert.strictEqual(X.readSnapshot(rd.sheets), JSON.stringify(SNAP), 'snapshot JSON (stored read)');
      ['Summary', 'Inputs', 'Results', 'T1 Rates', 'C1 System plot'].forEach((n) => {
        const a = XL.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null, blankrows: true }).map((row) => { const x = row.slice(); while (x.length && x[x.length - 1] == null) x.pop(); return x; });
        while (a.length && !a[a.length - 1].length) a.pop();
        assert.deepStrictEqual(a, g[n], 'library read ' + n);
      });
      // a re-save with compression (as a spreadsheet program does), read through DecompressionStream
      const re = new app.win.Uint8Array(XL.write(wb, { type: 'buffer', bookType: 'xlsx', compression: true }));
      const rd2 = await X.read(re);
      assert.ok(rd2.ok && !rd2.code, 'deflated read native');
      ['Inputs', 'Results', 'T1 Rates', 'C1 System plot'].forEach((n) => assert.deepStrictEqual(plain(rd2.sheets[n]), g[n], 'deflated: ' + n));
      assert.strictEqual(X.readSnapshot(rd2.sheets), JSON.stringify(SNAP), 'snapshot JSON reassembled from the re-saved file');
      // without DecompressionStream: the library path (PRiSM_loadXLSX stub over the bundled library)
      const b = ctx.loadApp({ blob: 'binary', globals: { DecompressionStream: undefined } });
      try {
        let calls = 0;
        b.win.PRiSM_loadXLSX = () => { calls++; return b.win.Promise.resolve(XL); };
        const rd3 = await b.win.WTS_xlsx.read(new b.win.Uint8Array(re));
        assert.ok(rd3.ok && rd3.code === 'VIA_LIBRARY' && calls === 1, 'VIA_LIBRARY: ' + rd3.code);
        ['Inputs', 'Results', 'T1 Rates'].forEach((n) => assert.deepStrictEqual(plain(rd3.sheets[n]), g[n], 'library path: ' + n));
        b.win.PRiSM_loadXLSX = undefined;
        const rd4 = await b.win.WTS_xlsx.read(new b.win.Uint8Array(re));
        assert.ok(rd4.ok === false && rd4.code === 'DEFLATE_UNAVAILABLE', 'no reader at all → not ok, no throw');
      } finally { b.dispose && b.dispose(); }
    },
  },
  {
    name: 'XW13 Verify path: the grid rebuilt from a JSON copy of the model (picture src dropped) = read() of the bytes, also after a re-save',
    wp: WP,
    opts: { streams: 'node' },
    async run(app, assert) {
      const XL = require(LIB), X = app.win.WTS_xlsx;
      const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
      const m = pageModel();
      m.client.push({ label: 'Field', value: '' });
      m.inputs.unshift({ title: '', items: [{ type: 'kv', label: 'Loose value', value: '12.5 ft', kind: 'input' }, { type: 'kv', label: 'Empty', value: '', kind: 'input' }] });
      m.results[1].items[0].series.datasets[0].data[4] = null;
      m.results.push({ title: 'Well view', items: [{ type: 'chart', src: PNG, w: 1200, h: 600 }] });
      const book = X.fromReportModel(app.toWin(m), app.toWin({}));
      const r = X.build(book, app.toWin({ now: '2026-12-04T10:15:00Z' }));
      assert.ok(r.ok && r.parts.indexOf('xl/media/image1.png') !== -1, 'the export carries the picture');
      const shown = JSON.parse(JSON.stringify(m));
      delete shown.results[2].items[0].src;
      const g = plain(X.grid(X.fromReportModel(app.toWin(shown), app.toWin({}))));
      assert.deepStrictEqual(Object.keys(g), plain(r.sheets), 'same sheets without the data URL (the picture sheet stays)');
      const rd = await X.read(r.bytes);
      Object.keys(g).forEach((n) => assert.deepStrictEqual(plain(rd.sheets[n]), g[n], 'native: ' + n));
      assert.ok(g.Inputs.some((row) => row[0] == null && row[1] === 'Loose value'), 'untitled section → empty Section cell');
      assert.ok(g.Inputs.some((row) => row[1] === 'Empty' && row.length === 2), 'empty value → empty cells');
      const wb = XL.read(Buffer.from(r.bytes), { type: 'buffer' });
      const re = new app.win.Uint8Array(XL.write(wb, { type: 'buffer', bookType: 'xlsx', compression: true }));
      const rd2 = await X.read(re);
      assert.ok(rd2.ok, 're-saved read');
      Object.keys(g).forEach((n) => assert.deepStrictEqual(plain(rd2.sheets[n]), g[n], 're-saved: ' + n));
    },
  },
];
