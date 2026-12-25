#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════
// v51-xlsx-host-patch.js — release 5.1 host edits of lane 5.1/L1 (docs/V5X-PLAN.md §5.1-4): the Workbook button in #exportBtns (after the JSON button), window.exportPageXLSX, window.WTS_reportModel {page, job, stored}, the canvas.__wtsSeries stash in drawLineChart (beside its __chartSummary call) and the series:true option of _chartItem / collectPageReport (C51-3), and the OD51-1 redirect of the 5.0 result-table .xlsx (__v5ExportXLSX) to WTS_xlsx.
// WAVE-0 SKELETON: EDITS is empty (the lane fills it). Same contract as help-host-patch.js: every edit is anchored on stable text
// (never a line number), guarded by a done marker (/* v51-xlsx-host-patch:Xn */) so a second run changes nothing, keeps the file's line
// endings, and its anchors are disjoint from every other host patch (tests/v5-patches.test.js applies the five 5.0 patches in the fixed
// order of docs/V5-PLAN.md §5.3, then the two v51 patches in both orders (docs/V5X-PLAN.md X-D8), and compares).
// Edit shape: { id: 'X1', marker: '/* v51-xlsx-host-patch:X1 */', steps: [{ find: 'exact anchor text (once)', replace: 'text incl. the marker' }] }
//
//   node prism-build/v51-xlsx-host-patch.js            dry run (never writes)
//   node prism-build/v51-xlsx-host-patch.js --apply    patch well-testing-app.html in place (integrator only)
// require()-able: { EDITS, patch(html) → html, patchReport(html) → {out, report}, main }.
// ════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const DEFAULT_HTML = path.join(__dirname, '..', 'well-testing-app.html');

const M = (id) => '/* v51-xlsx-host-patch:' + id + ' */';
const EDITS = [
  // X1 — Workbook, the first row of the panel beside PDF (6.3; before that a button after JSON)
  { id: 'X1', marker: '<!-- v51-xlsx-host-patch:X1 -->', steps: [{
    find: '<button type="button" class="wts-row" onclick="exportPagePNG()" title="Export charts as PNG">',
    replace: '<!-- v51-xlsx-host-patch:X1 --><button type="button" class="wts-row" onclick="exportPageXLSX()" title="Export inputs, results and charts as an .xlsx workbook"><span>Workbook</span><small>.xlsx</small></button>\n' +
      '              <button type="button" class="wts-row" onclick="exportPagePNG()" title="Export charts as PNG">',
  }] },
  // X2 — WTS_resNumUnit, WTS_reportModel {page, job, stored, save}, window.exportPageXLSX, the series copy of a chart item and the OD51-1
  //      result-table writer (function declarations: hoisted in the host scope, used by X4 / X6)
  { id: 'X2', marker: M('X2'), steps: [{
    find: 'window.WTS_resultsToCSV = _resultsCSV;\n',
    replace: 'window.WTS_resultsToCSV = _resultsCSV;\n' +
      M('X2') + ' // 5.1 (docs/V5X-PLAN.md §5.1-4, C51-2 / C51-3): report models for workbooks, the Workbook export, chart series, the result-table .xlsx (OD51-1)\n' +
      'window.WTS_resNumUnit = _resNumUnit;\n' +
      'const __V51_XLSX_MIME = \'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\';\n' +
      'window.WTS_reportModel = {\n' +
      '    page(opts) {   // the active page as exported: collectPageReport (charts, units, series) + its _resultsData; route prism → PRiSM_reportModel (it is in _REPORT_SKIP)\n' +
      '        opts = opts || {};\n' +
      '        if(page === \'prism\') return typeof window.PRiSM_reportModel === \'function\' ? window.PRiSM_reportModel(opts) : null;\n' +
      '        const body = $(\'pgBody\');\n' +
      '        if(!body) return null;\n' +
      '        const m = collectPageReport(body, { charts: opts.charts !== false, units: opts.units !== false, series: opts.series !== false });\n' +
      '        try { m.ctx = __v5Ctx(); } catch(e) {}\n' +
      '        m.route = page; m.data = _resultsData(m, page);\n' +
      '        return m;\n' +
      '    },\n' +
      '    job(opts) { return (window.WTS_report && typeof window.WTS_report.jobModel === \'function\') ? window.WTS_report.jobModel(opts || {}) : null; },\n' +
      '    stored(route) {   // a captured page off screen: the in-memory snapshot cache, else the device store mirror\n' +
      '        try { if(_reportSnaps[route]) return _reportSnaps[route]; } catch(e) {}\n' +
      '        try { const S = window.WTS_store; if(S && !S.NOT_BUILT && typeof S.getSync === \'function\') { const v = S.getSync(\'snap/\' + route); if(v) return v; } } catch(e) {}\n' +
      '        return null;\n' +
      '    },\n' +
      '    save(r) { return saveBlobWithDialog(new Blob([r.bytes], { type: __V51_XLSX_MIME }), r.filename || \'workbook.xlsx\', [{ description: \'Workbook\', accept: { [__V51_XLSX_MIME]: [\'.xlsx\'] } }]); }\n' +
      '};\n' +
      'window.exportPageXLSX = async function() {\n' +
      '    __settle();\n' +
      '    const body = $(\'pgBody\');\n' +
      '    if(!body) { alert(\'No page content to export\'); return false; }\n' +
      '    const X = window.WTS_xlsx;\n' +
      '    if(!X || X.NOT_BUILT || typeof X.exportPage !== \'function\') { alert(\'The workbook writer is not available.\'); return false; }\n' +
      '    const m = window.WTS_reportModel.page({ charts: true, units: true, series: true });\n' +
      '    if(!m || (!(m.inputs && m.inputs.length) && !(m.results && m.results.length) && !(m.sections && m.sections.length))) { alert(\'Nothing to export on this page yet.\'); return false; }\n' +
      '    const r = await X.exportPage({ model: m, route: page });\n' +
      '    if(!r || !r.ok) { alert(\'The workbook could not be written: \' + ((r && r.errors && r.errors[0]) || \'unknown error\')); return false; }\n' +
      '    r.filename = _resultsFile(m, \'xlsx\');\n' +
      '    await window.WTS_reportModel.save(r);\n' +
      '    return r;\n' +
      '};\n' +
      '// C51-3: a chart item gets the drawLineChart series only while the canvas still has the size it was drawn at and its id is not excluded\n' +
      '// (R0-C11); the points are copied, decimated (stride max(1, ceil((n-1)/4999)), last point kept) and non-finite points become null.\n' +
      'function __v51Series(cv, it) {\n' +
      '    try {\n' +
      '        const S = cv && cv.__wtsSeries, X = window.WTS_xlsx;\n' +
      '        if(!S || S.v !== 1 || S.w !== cv.width || S.h !== cv.height || !Array.isArray(S.datasets)) return;\n' +
      '        if(X && typeof X.seriesExcluded === \'function\' ? X.seriesExcluded(cv.id) : /^bu_ch_/i.test(cv.id || \'\')) return;\n' +
      '        const dec = (X && typeof X.decimate === \'function\') ? X.decimate : (a => a);\n' +
      '        it.series = { xLabel: String(S.xLabel || \'\'), yLabel: String(S.yLabel || \'\'), xLog: !!S.xLog, yLog: !!S.yLog,\n' +
      '            datasets: S.datasets.filter(d => d && Array.isArray(d.data)).map(d => ({ label: String(d.label || \'\'), color: d.color || null, dash: !!(d.dash && d.dash.length),\n' +
      '                data: dec(d.data).map(q => (q && isFinite(q.x) && isFinite(q.y)) ? { x: +q.x, y: +q.y } : null) })) };\n' +
      '    } catch(e) { /* a series is a nicety: the item stays a picture */ }\n' +
      '}\n' +
      '// OD51-1 (51-D1): the 5.0 result-table .xlsx through WTS_xlsx (same sheets: the tables of __v5Tables, then Info with the fingerprint).\n' +
      'function __v51ResultTablesXLSX(m, scope) {\n' +
      '    const X = window.WTS_xlsx, fp = __v5FpSync(scope && scope.template ? m : (__v5CanonicalModel() || m)), at = new Date().toISOString();\n' +
      '    const sheets = __v5Tables(m).slice(0, 40).map(t => ({ name: t.name, rows: t.aoa.map((r, i) => i === 0 ? r.map(v => ({ v, s: \'header\' })) : r), freeze: { rows: 1 }, print: { landscape: \'auto\', titleRows: 1 } }));\n' +
      '    sheets.push({ name: \'Info\', rows: [[\'Report\', m.title], [\'Fingerprint\', fp.hex16], [\'Algorithm\', fp.algo], [\'Exported (UTC)\', at]] });\n' +
      '    const r = X.build({ title: m.title, sheets, props: { title: m.title } }, { now: at });\n' +
      '    if(!r || !r.ok) { alert(\'The workbook could not be written: \' + ((r && r.errors && r.errors[0]) || \'unknown error\')); return Promise.resolve(false); }\n' +
      '    __v5Journal(\'report\', scope && scope.template ? null : page, \'.xlsx exported, fingerprint \' + fp.hex16);\n' +
      '    return saveBlobWithDialog(new Blob([r.bytes], { type: __V51_XLSX_MIME }), __v5Stamp(m.title) + \'.xlsx\', [{ description: \'Spreadsheet\', accept: { [__V51_XLSX_MIME]: [\'.xlsx\'] } }])\n' +
      '        .then(() => ({ ok: true, fingerprint: fp.hex16, sheets: r.sheets.slice(), writer: \'WTS_xlsx\', bytes: r.bytes }));\n' +
      '}\n',
  }] },
  // X3 — drawLineChart stashes its series beside the a11y summary (a JS property, never an attribute)
  { id: 'X3', marker: M('X3'), steps: [{
    find: '    __chartSummary(canvas, datasets, opts);\n',
    replace: '    try { canvas.__wtsSeries = { v: 1, w: canvas.width, h: canvas.height, datasets: datasets.map(ds => ({ label: ds.label, color: ds.color, dash: ds.dash, data: ds.data })),\n' +
      '        xLabel: opts.xLabel, yLabel: opts.yLabel, xLog: false, yLog: false }; } catch(e) {}   ' + M('X3') + ' // 5.1 C51-3: native workbook charts\n' +
      '    __chartSummary(canvas, datasets, opts);\n',
  }] },
  // X4 — collectPageReport(root, {series:true}) copies the series into chart items (without the option the model is byte-identical)
  { id: 'X4', marker: M('X4'), steps: [
    { find: '    const withUnits = !!(opts && opts.units);',
      replace: '    const withSeries = !!(opts && opts.series);   ' + M('X4') + ' // 5.1 C51-3\n    const withUnits = !!(opts && opts.units);' },
    { find: '            const c = _chartItem(el); if(c) sec(el).items.push(c);',
      replace: '            const c = _chartItem(el); if(c) { if(withSeries) __v51Series(el, c); sec(el).items.push(c); }' },
  ] },
  // X5 — _resNumUnit(v, dc): an explicit decimal-comma flag (workbooks parse with the model\'s flag); undefined = the current setting (unchanged)
  { id: 'X5', marker: M('X5'), steps: [
    { find: 'function _resNumUnit(v) {', replace: 'function _resNumUnit(v, dc) {   ' + M('X5') },
    { find: '    const n = __parseNum(m[1]);', replace: '    const n = __parseNum(m[1], dc);' },
  ] },
  // X6 — OD51-1: the 5.0 result-table .xlsx comes from WTS_xlsx when it is built (else the 5.0 library path, unchanged)
  { id: 'X6', marker: M('X6'), steps: [{
    find: "    if(typeof window.PRiSM_loadXLSX !== 'function') { alert('The spreadsheet library is not available.'); return Promise.resolve(false); }",
    replace: '    if(__v5Built(window.WTS_xlsx)) return __v51ResultTablesXLSX(m, scope);   ' + M('X6') + '\n' +
      "    if(typeof window.PRiSM_loadXLSX !== 'function') { alert('The spreadsheet library is not available.'); return Promise.resolve(false); }",
  }] },
];

const count = (s, sub) => { let n = 0, i = 0; while ((i = s.indexOf(sub, i)) !== -1) { n++; i += sub.length; } return n; };
function patchReport(html) {
  const crlf = html.includes('\r\n');
  const eol = (s) => (crlf ? s.replace(/\r?\n/g, '\r\n') : s);
  let out = html;
  const report = [];
  for (const e of EDITS) {
    if (out.includes(e.marker)) { report.push({ id: e.id, status: 'already' }); continue; }
    const probs = [];
    for (const s of e.steps) { const n = count(out, eol(s.find)); if (n !== 1) probs.push('anchor found ' + n + '× : ' + s.find.split('\n')[0].slice(0, 70)); }
    if (probs.length) { report.push({ id: e.id, status: 'anchor', detail: probs.join(' | ') }); continue; }
    for (const s of e.steps) out = out.replace(eol(s.find), () => eol(s.replace));
    report.push({ id: e.id, status: 'applied' });
  }
  return { out, report };
}
function patch(html) {
  const r = patchReport(html);
  const bad = r.report.filter((x) => x.status === 'anchor');
  if (bad.length) throw new Error('[v51-xlsx-host-patch] ' + bad.map((x) => x.id + ': ' + x.detail).join('; '));
  return r.out;
}
function main(argv) {
  argv = argv || process.argv.slice(2);
  const html = fs.readFileSync(DEFAULT_HTML, 'utf8');
  const { out, report } = patchReport(html);
  console.log('[v51-xlsx-host-patch] ' + (argv.includes('--apply') ? '' : 'CHECK (dry run) ') + DEFAULT_HTML + ' — ' + EDITS.length + ' edit(s)');
  report.forEach((r) => console.log('  ' + r.status.padEnd(9) + r.id + (r.detail ? '  ' + r.detail : '')));
  if (report.some((r) => r.status === 'anchor')) { process.exitCode = 1; return 1; }
  if (argv.includes('--apply') && out !== html) fs.writeFileSync(DEFAULT_HTML, out);
  return 0;
}
if (require.main === module) main();
module.exports = { EDITS, patch, patchReport, main };
