// prism-build/tests/_v5x-51-shapes.js — release 5.1 "Reporting workbook, templates and run snapshots" — FROZEN contract fixture (docs/V5X-PLAN.md §3, section 5.1).
// Plain data only. Written at the 5.1 Wave 0, then frozen: a change goes through the lead (record + hash bump in v5-shapes.test.js).
// Field units inside. Every engineering value is our own arithmetic on the plan's rules (verified:false unless the plan says otherwise);
// expected:null = needs a document the repo does not have. Never edit an earlier _v5x-*-shapes.js file; add a new one.
// v5x-51-3 (5.1 Wave 0 re-checks on the shipped 5.0 tree, docs/V5X-PLAN.md §5.1-12): ZIP.lines65.zip 357-387 → 357-388 (the closing brace);
// INTEGRITY gains name + builtin:true (every RT_BUILTIN reader uses tpl.name) and the R0-C8 block titles read on the shipped wellperf page;
// XLSX_SERIES_EXCLUDE added (R0-C11: the Build-up trend canvases draw their legend, open circles and range bars over drawLineChart).
'use strict';
module.exports = Object.freeze({
  VERSION: 'v5x-51-3',
  SUPERSEDES: { 'L7-XLSX': 'only under OD51-1: the result-table .xlsx comes from WTS_xlsx (51-D1); the spreadsheet library stays for import, the historian default and the Verify re-saved-file reader' },
  // F1 SHA-256 (FIPS 180-4 vectors; checked with node crypto)
  SHA256: {
    empty: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    abc: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    a_x1e6: 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0'
  },
  // F2 CRC-32 (reflected 0xEDB88320)
  CRC32: { '123456789': 0xCBF43926, hello: 0x3610A686 },
  // F2b stored ZIP of one entry a.txt = 'hello': 22 + (30+5+5) + (46+5) = 113 bytes
  ZIP: {
    oneEntryBytes: 113,
    defaultProfile: { dos: { date: 33, time: 0 }, unix: false, sha256: '70c7e2fab2e88a4cbcb9c89994b39789369b049ee01f8f25ebccc0be21020cc6' }, // 1980-01-01 00:00: (0<<9)|(1<<5)|1 = 33
    profile65: { date: 'new Date(2026,8,30,12,34,56)', dosTime: 25692 /* 12*2048 + 34*32 + 28 */, dosDate: 23870 /* 46*512 + 9*32 + 30 */,
      extAttr644: 0x81A40000, extAttr755: 0x81ED0000, unix: true, sha256: '3806c0aab152b7efb1d6357ccb0ca7cb41c36a23e8e9c62b46250db2d551603a' },
    delegate65: 'WTS_modbusBridgeSetup.zip(entries, date) === WTS_zip.write(entries, {date: date || new Date(), unix: true})',
    lines65: { crc32: 350, zip: '357-388', packageZip: 389 }
  },
  // F3 column letters (bijective base 26)
  COLS: { 1: 'A', 26: 'Z', 27: 'AA', 52: 'AZ', 53: 'BA', 702: 'ZZ', 703: 'AAA', 16384: 'XFD' },
  // F4 limits
  LIMITS: { cellsPerSheet: 2000000, historianLongCols: 11, historianNativeMaxRows: 181818 /* floor(2e6/11) */, textCell: 32767,
    jsonChunk: 32000, json70001Chunks: 3 /* ceil(70001/32000) */, seriesPoints: 5000,
    decimationRule: 'stride = max(1, ceil((n-1)/(5000-1))); indices 0, stride, ...; last point appended if not already included',
    decimate: { 12000: { stride: 3 /* ceil(11999/4999) */, kept: 4001 }, 10000: { stride: 3 /* ceil(9999/4999) */, kept: 3334 /* last index 9999 = 3*3333, included */ },
      5000: { stride: 1, kept: 5000 }, 5001: { stride: 2, kept: 2501 }, worstCaseUpTo60000: 5000 /* brute force */ },
    pictureEmu: { canvas: [1200, 600], px: [600, 300], emu: [5715000, 2857500] /* px * 9525 */ }, sheetName: 31 },
  // F5 styles.xml cellXfs index -> numFmt (constant bytes); grouped when the shown text has a group mark, else ungrouped
  STYLES: { 0: 'General', 1: 'header', 2: { dp: 0, numFmtId: 3, code: '#,##0' }, 3: { dp: 1, numFmtId: 164, code: '#,##0.0' }, 4: { dp: 2, numFmtId: 4, code: '#,##0.00' },
    5: { dp: 3, numFmtId: 165 }, 6: { dp: 4, numFmtId: 166 }, 7: { dp: 5, numFmtId: 167 }, 8: { dp: 6, numFmtId: 168 }, 9: 'title',
    10: { dp: 0, numFmtId: 1, code: '0' }, 11: { dp: 1, numFmtId: 169, code: '0.0' }, 12: { dp: 2, numFmtId: 2, code: '0.00' }, 13: { dp: 3, numFmtId: 170 },
    14: { dp: 4, numFmtId: 171 }, 15: { dp: 5, numFmtId: 172 }, 16: { dp: 6, numFmtId: 173 } },
  CELL_CASES: [
    { shown: '1,117.2 STB/d', number: 1117.2, unit: 'STB/d', dp: 1, grouped: true, xml: '<c r="D2" s="3"><v>1117.2</v></c>' },
    { shown: '1.0025', number: 1.0025, unit: '', dp: 4, grouped: false, s: 14 },
    { shown: '2026', number: 2026, unit: '', dp: 0, grouped: false, s: 10 },
    { colWidth: { longest: 'Oil meter factor', chars: 16, width: 18 /* max(8, 16+2) */ } }
  ],
  PART_DETAILS: { footer: '<headerFooter><oddFooter>&amp;L&amp;"-,Bold"&amp;A&amp;R&amp;P / &amp;N</oddFooter></headerFooter>',
    coreDate: 'xsi:type="dcterms:W3CDTF"', nullPoint: 'no <c> element (empty cell) -> dispBlanksAs gap' },
  // F6 chart refs: IPR and VLP, 25 points each, on sheet 'C1 System plot' (rows 2..26)
  CHART_REFS: {
    sheet: 'C1 System plot',
    series: [
      { x: "'C1 System plot'!$A$2:$A$26", y: "'C1 System plot'!$B$2:$B$26", name: "'C1 System plot'!$B$1" },
      { x: "'C1 System plot'!$C$2:$C$26", y: "'C1 System plot'!$D$2:$D$26", name: "'C1 System plot'!$D$1" }
    ],
    anchor: { fromCol: 5 /* 2*2 + 1 = F */, fromRow: 0, toCol: 15, toRow: 20 }
  },
  // F7 built-in 'wellintegrity' template (pushed into host RT_BUILTIN), order frozen
  INTEGRITY: { id: 'wellintegrity', name: 'Well Integrity Check', title: 'Well Integrity Check', builtin: true, sections: [
    { type: 'client' }, { type: 'pages', heading: 'Casing and tubing', pages: ['casing'] },
    { type: 'pages', heading: 'Annulus pressure limits', pages: ['wellperf'], blocks: { include: ['Annulus pressure limits (screening)', 'Annulus limits at surface — screening — not a design certification'] } },
    { type: 'pages', heading: 'Pipe service life', pages: ['pipelife'] }, { type: 'pages', heading: 'Liquid line / relief', pages: ['liquidline'] },
    { type: 'pages', heading: 'ESD pilots', pages: ['esdhi', 'esdlo'] }, { type: 'signoff' }, { type: 'runsnap' } ],
    includeFrom: 'R0-C8: the 5.0 L5 step-1 card title (input section) and its result box title (\'Annulus limits at surface — \' + WTS_wp_integrity.LABEL), as collected and stored on the shipped wellperf page; tests still read LABEL at run time' },
  // R0-C11: canvases whose drawLineChart series is not the whole picture → a PNG picture in workbooks (case-insensitive id patterns)
  XLSX_SERIES_EXCLUDE: { patterns: ['^bu_ch_'], flags: 'i', why: 'Build-up trend() (49-calc-buildup-plot.js) calls drawLineChart with blank labels, then draws its own legend, open circles (excluded tests) and p* range bars on top' },
  // F8 toy run snapshot; canon = PRiSM_autoInterp.canon(x, 'inputs'), run with the shipped 53-prism-autointerp.js
  RUNSNAP_TOY: {
    inputsCanon: '{"sections":[{"items":[{"label":"Gas rate","value":"116189 Mscf/d"}],"title":"Inputs"}]}',
    inputs: 'e1b3cffacfa65d29e469bf41cfc14873e2b70553b3451c37c8c4c047d2ba8771',
    outputsCanon: '{"sections":[{"items":[{"label":"Net oil rate","number":1117.2,"unit":"STB/d","value":"1117.2 STB/d"}],"title":"Results"}]}',
    outputs: '288776a59a47c92684bc795605246cd645ef86e644a933ee55eb0947899e29a4',
    methodsCanon: '[{"key":"aga3.c","label":"provisional — not verified against a published example","source":"Author A (1999)","status":"provisional"}]',
    methods: '3929fea0254481d7078cd85d242c927897e20bb399c1b8aa246a6e2fb3c06a74',
    run: '9eac01e4d60f9c82f65d5c549c7e32919e58f2f1d35b2f3f02d64214fdff1ea7', // sha256(canon({hashes:{inputs,methods,outputs}, route:'oilgas', warnings:[]})); refs absent
    shownRule: 'hashes.shown = sha256(JSON.stringify(shown)) over the exact embedded text (not canon)',
    warningsRule: 'warnings taken from the canonical capture; hashed as code when present, else canonical text',
    fingerprintRule: 'sha256(R-FP canonical bytes).slice(0,16) === WTS_report.fingerprint(model).hex16 where crypto.subtle exists',
    notHashed: ['app', 'at', 'well', 'unitSystem', 'decimalComma', 'template', 'grid', 'note']
  },
  CANON_CASES: [
    { input: "{route:'aga3', b:[1.5,'x'], a:-0, z:NaN}", canon: '{"a":0,"b":[1.5,"x"],"route":"aga3","z":null}', sha256: '2d7dc8fa78e4ebd8014b5664a58d8f6ffb69a2495df7e3840b2fd1d3734484e5' },
    { input: '{x:1.23456789}', canon: '{"x":1.23457}' },
    { input: '{number:116189.4567}', canon: '{"number":116189}', note: 'V-PREC: the embedded JSON and the cell keep 116189.4567; a consistent edit to 116189.4 is caught by hashes.shown, not by canon' }
  ],
  // F9 part list for a page with 1 table + 1 chart with series, snapshot on = 17 parts
  PARTS_ONE_TABLE_ONE_CHART: ['[Content_Types].xml', '_rels/.rels', 'docProps/core.xml', 'docProps/app.xml', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels',
    'xl/styles.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml', 'xl/worksheets/sheet3.xml', 'xl/worksheets/sheet4.xml', 'xl/worksheets/sheet5.xml',
    'xl/worksheets/sheet6.xml', 'xl/worksheets/_rels/sheet5.xml.rels', 'xl/drawings/drawing1.xml', 'xl/drawings/_rels/drawing1.xml.rels', 'xl/charts/chart1.xml'],
  SHEET_ORDER: ['Summary', 'Inputs', 'Results', 'T1 <title>', 'C1 <title>', 'Run snapshot'],
  GRID: { current: 1, rule: 'GRID[v] builders frozen; a layout change adds GRID[v+1]; the snapshot stores grid:{v, charts, blocks}' },
  // F10 store
  STORE: { key: 'run/w1.20261204T101500Z.oilgas' /* id 26 chars <= 64, L6 regex */, devicePerWell: 20, storedEachMaxBytes: 60000, devicePerWellMaxBytes: 400000,
    projectModule: 'runs', projectPerWell: 5, projectMaxBytes: 150000, cloudBodyCap: 524288 /* server/core/http.js l. 17, 512 kB */,
    clearedOn: ['wts:project-new', 'runs.write(null)', 'well delete'] },
  // F11 PRiSM plot axes, keyed by PRiSM_PLOT_REGISTRY (04 l. 1184-1199); [x, y]
  PRISM_AXES: { bourdet: ['log', 'log'], mdh: ['log', 'lin'], horner: ['log', 'lin'], rateSemi: ['lin', 'log'], rateLog: ['log', 'log'], typeCurve: ['log', 'log'],
    cartesian: ['lin', 'lin'], sqrt: ['lin', 'lin'], quarter: ['lin', 'lin'], spherical: ['lin', 'lin'], sandface: ['lin', 'lin'], superposition: ['lin', 'lin'],
    rateCart: ['lin', 'lin'], rateCum: ['lin', 'lin'], lossRatio: ['lin', 'lin'], otherLoglogKind: ['log', 'log'], extPlots: 'picture' },
  EVENT: { name: 'wts:job-done', detail: ['route', 'kind', 'ok', 'label', 'wellId', 'at', 'refs?'],
    emitRule: '!cancelled && res && res.ok !== false',
    wellperf: { driveArg5: "kind: undefined -> 'job', null -> no emit", callSites: { 'wp-studies l.695 _run': 'study', 'wp-studies l.708 envelope bean': null, 'wp-studies l.746 screening': 'screen', 'wp-wells l.249': 'wells' }, tablesExport: 'no emit' },
    buildup: 'analyse', prism: 'dfit', welldyn: 'wdRun' },
  PATCH_ORDER: { fixed50: ['help-host-patch.js', 'wts-host-patch.js', 'v5-report-host-patch.js', 'v5-shell-host-patch.js', 'v5-calc-host-patch.js'], v51BothOrders: ['v51-xlsx-host-patch.js', 'v51-tpl-host-patch.js'] },
  PREFS: { autoreport: 'wtspref_autoreport', tplLib: 'wtspref_report_tpl_lib', runsnapJson: 'wtspref_report_runsnap_json', histNative: 'wtspref_hist_xlsx_native' },
  AUTOREPORT_DEFAULT: { on: {}, kinds: { wellperf: ['study', 'screen', 'wells'] }, mode: 'keep', format: 'xlsx', template: null }
});
