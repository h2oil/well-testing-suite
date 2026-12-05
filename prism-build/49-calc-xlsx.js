// prism-build/49-calc-xlsx.js — release 5.1 lane 5.1/L1 (docs/V5X-PLAN.md §5.1-3 C51-2 / C51-3, §5.1-4 "5.1/L1 — Workbook writer";
// fixture tests/_v5x-51-shapes.js F3 – F6, F9, F11).
//
// WTS_xlsx — the app's own .xlsx workbook writer (ISO/IEC 29500, open XML file formats; a frozen subset) with native, editable chart parts
// whose series point at sheet cells, and a reader for "Check report". Data module (Round 9, no page, no registry entry); no runtime
// dependency (the stored ZIP is WTS_zip, looked up at call time). The spreadsheet library stays for import and as the reader's fallback for
// re-saved (deflated) files when the platform has no DecompressionStream (PRiSM_loadXLSX, code 'VIA_LIBRARY').
//
// API (results {ok, errors[], warnings[{code, msg}]}; nothing throws on user data)
//   build(book, opts) → {ok, errors, warnings, bytes, parts}            synchronous; only PNG pictures
//       book = {title, sheets:[SHEET], props:{creator, title}, omitted:[{kind:'svg', title}]}; opts = {now: ISO, snapshot: RUNSNAP|null,
//       pageSize: 'A4'|'Letter'}. A snapshot adds the "Run snapshot" sheet last (rows of snapshotRows(), the methods table, then the exact
//       JSON.stringify text in column B, rows "json i/n", chunks of ≤ 32,000 characters).
//       SHEET = {name, rows:[[CELL]], cols?, freeze?:{rows:1}, print?:{landscape:boolean|'auto', titleRows:1}, charts?:[CHART],
//                pictures?:[{png, w, h, at:{col,row}}]};  CELL = null | string | number | {v, s?:'header'|'title'|'dp0'…'dp6'|'dp0u'…'dp6u'}
//       CHART = {title, x:{title, log, min?}, y:{title, log, min?}, series:[{name, color?, xRef:{sheet, col, r0, r1}, yRef, nameRef:{sheet, col, row}}],
//                at:{col, row, cols:10, rows:20}}   — ref columns are 1-based (A = 1), anchor columns / rows 0-based (as in the drawing part)
//   fromReportModel(model, opts) → book    a page model (collectPageReport + its _resultsData as model.data), the 5.0 job model
//       (WTS_report.jobModel: sections) or PRiSM_reportModel() (format 'prism': sections + plots). opts = {charts:'native'|'image'|'none',
//       blocks:{include, exclude}|null, decimalComma?}. Deterministic: the same model gives the same book (Verify rebuilds it from the snapshot).
//   grid(book, {gridV}) → {sheetName: [[value]]}      GRID[1] is frozen; a layout change adds GRID[2] and never edits GRID[1]
//   read(bytes) → Promise<{ok, sheets:{name: [[value]]}, code?}>   inline + shared strings (_xHHHH_ decoded), numbers, booleans; styles ignored
//   exportPage(opts) / exportJob(opts) → Promise<{ok, bytes, filename, sheets, snapshot?}>   (the host patch v51-xlsx saves the file)
//   snapshotRows(snap), readSnapshot(sheets) → JSON text | null, colName(n), decimate(points), sheetName(list), seriesExcluded(id)
//   PRISM_AXES (F11), LIMITS {cellsPerSheet 2,000,000, textCell 32,767, seriesPoints 5,000, sheetName 31}, SERIES_EXCLUDE (R0-C11)
// Byte-stable: a fixed opts.now gives the same bytes whatever the time zone (DOS stamp from the UTC parts of now; no clock read).
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;

    // Namespace URIs are assembled at run time (identifiers, not addresses the app opens).
    var P = 'ht' + 'tp:/' + '/';
    var OX = P + 'schemas.' + 'openxmlformats.org/';
    var NS_MAIN = OX + 'spreadsheetml/2006/main';
    var NS_R = OX + 'officeDocument/2006/relationships';
    var NS_PR = OX + 'package/2006/relationships';
    var NS_CT = OX + 'package/2006/content-types';
    var NS_CP = OX + 'package/2006/metadata/core-properties';
    var NS_DC = P + 'purl.' + 'org/dc/elements/1.1/';
    var NS_DCT = P + 'purl.' + 'org/dc/terms/';
    var NS_XSI = P + 'www' + '.w3.org/2001/XMLSchema-instance';
    var NS_EP = OX + 'officeDocument/2006/extended-properties';
    var NS_XDR = OX + 'drawingml/2006/spreadsheetDrawing';
    var NS_A = OX + 'drawingml/2006/main';
    var NS_C = OX + 'drawingml/2006/chart';
    var REL = NS_R + '/';
    var CT_OD = 'application/vnd.openxmlformats-officedocument.';
    var CT = {
        workbook: CT_OD + 'spreadsheetml.sheet.main+xml', sheet: CT_OD + 'spreadsheetml.worksheet+xml', styles: CT_OD + 'spreadsheetml.styles+xml',
        drawing: CT_OD + 'drawing+xml', chart: CT_OD + 'drawingml.chart+xml', core: 'application/vnd.openxmlformats-package.core-properties+xml',
        app: CT_OD + 'extended-properties+xml'
    };
    var MIME = CT_OD + 'spreadsheetml.sheet';
    var HDR = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    var LIMITS = { cellsPerSheet: 2000000, textCell: 32767, seriesPoints: 5000, sheetName: 31, rows: 1048576, cols: 16384, jsonChunk: 32000 };
    var PRISM_AXES = { bourdet: ['log', 'log'], mdh: ['log', 'lin'], horner: ['log', 'lin'], rateSemi: ['lin', 'log'], rateLog: ['log', 'log'], typeCurve: ['log', 'log'],
        cartesian: ['lin', 'lin'], sqrt: ['lin', 'lin'], quarter: ['lin', 'lin'], spherical: ['lin', 'lin'], sandface: ['lin', 'lin'], superposition: ['lin', 'lin'],
        rateCart: ['lin', 'lin'], rateCum: ['lin', 'lin'], lossRatio: ['lin', 'lin'] };
    // R0-C11 (fixture XLSX_SERIES_EXCLUDE): canvases whose drawLineChart series is not the whole picture → a PNG picture
    var SERIES_EXCLUDE = { patterns: ['^bu_ch_'], flags: 'i' };
    var COLORS = ['F0883E', '58A6FF', '3FB950', 'D2A8FF', 'F778BA', 'E3B341', '79C0FF', 'FF7B72'];
    var SNAP_NOTE = 'Edit detection only: shows whether the values changed since export. Not a signature.';

    function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
    function isNum(v) { return typeof v === 'number' && isFinite(v); }
    function w(code, msg) { return { code: code, msg: msg }; }

    // ── text ──
    // XML 1.0 text: drop forbidden code points (U+0000–U+0008, U+000B, U+000C, U+000E–U+001F, U+FFFE, U+FFFF, lone surrogates), escape & < > ".
    function clean(s) {
        return String(s == null ? '' : s)
            .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '')
            .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/g, '$1');
    }
    function esc(s) { return clean(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    // cell text: the value a reader gets back (clean + truncated), then the open-XML escapes: a literal _xHHHH_ → _x005F_xHHHH_, CR → _x000D_
    function cellText(s, warns) {
        var t = clean(s);
        // 5.1 review: clean again after the cut, so a pair split at 32,767 loses its lone half here as it does in the written XML
        if (t.length > LIMITS.textCell) { t = clean(t.slice(0, LIMITS.textCell)); if (warns) warns.push(w('TEXT_TRUNCATED', 'a text cell was cut at 32,767 characters')); }
        return t;
    }
    function cellXml(t) { return esc(t.replace(/_(x[0-9A-Fa-f]{4}_)/g, '_x005F_$1').replace(/\r/g, '_x000D_')); }

    // ── columns / names ──
    function colName(n) { var s = ''; n = Math.floor(n); while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
    function quoteSheet(name) { return "'" + String(name).replace(/'/g, "''") + "'"; }
    function ref(sheet, col, r0, r1) { var c = '$' + colName(col); return quoteSheet(sheet) + '!' + c + '$' + r0 + (r1 != null ? ':' + c + '$' + r1 : ''); }
    // unique, valid sheet names: strip [ ] : * ? / \, trim, no ' at the ends, ≤ 31 characters, unique case-insensitively, "History" reserved
    function sheetName(list) {
        var used = {}, out = [];
        list.forEach(function (raw) {
            var n = String(raw == null ? '' : raw).replace(/[\[\]:*?\/\\]/g, '').trim().replace(/^'+|'+$/g, '').trim().slice(0, LIMITS.sheetName).replace(/^'+|'+$/g, '').trim();
            if (!n) n = 'Sheet';
            if (n.toLowerCase() === 'history') n = 'History (1)';
            var k = n, i = 2;
            while (used[k.toLowerCase()]) { var sfx = ' (' + (i++) + ')'; k = n.slice(0, LIMITS.sheetName - sfx.length).replace(/'+$/, '').trim() + sfx; }
            used[k.toLowerCase()] = 1;
            out.push(k);
        });
        return out;
    }
    function seriesExcluded(id) {
        if (!id) return false;
        return SERIES_EXCLUDE.patterns.some(function (p) { try { return new RegExp(p, SERIES_EXCLUDE.flags).test(String(id)); } catch (e) { return false; } });
    }

    // ── number display: decimals and grouping of the shown text (WTS_numFormat.parse rules) ──
    var NUM_TOKEN = /^\s*([-+−]?(?:\d{1,3}(?:[    ]\d{3})+(?:[.,]\d+)?|\d[\d,.]*\d|\d|[.,]\d+)(?:[eE][-+]?\d+)?)/;
    function decComma(dc) {
        if (typeof dc === 'boolean') return dc;
        try { var NF = G.WTS_numFormat; return !!(NF && typeof NF.decimalComma === 'function' && NF.decimalComma()); } catch (e) { return false; }
    }
    function numStyle(shown, dc) {
        var m = NUM_TOKEN.exec(String(shown == null ? '' : shown));
        if (!m) return null;
        // 5.1 review: a value shown in exponent form keeps the General format (its mantissa decimals would show 1.0e-6 as 0.000)
        if (/[eE][-+]?\d+$/.test(m[1])) return null;
        var t = m[1].replace(/^[-+−]/, '').replace(/[eE][-+]?\d+$/, ''), grouped = false, dec = '';
        if (/[    ]/.test(t)) { grouped = true; var g = /[.,](\d+)$/.exec(t); dec = g ? g[1] : ''; }
        else if (/^\d{1,3}(,\d{3})+\.\d+$/.test(t)) { grouped = true; dec = t.split('.')[1]; }
        else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(t)) { grouped = true; dec = t.split(',')[1]; }
        else if (dc && /^(\d+,\d*|,\d+)$/.test(t)) dec = t.split(',')[1];
        else if (!dc && /^\d{1,3}(,\d{3})+$/.test(t)) grouped = true;
        else if (/\./.test(t)) dec = t.split('.')[1] || '';
        var dp = Math.max(0, Math.min(6, dec.length));
        return 'dp' + dp + (grouped ? '' : 'u');
    }
    // number + unit of a shown value: the host rule (_resNumUnit through WTS_resNumUnit, v51-xlsx patch) with the model's decimal comma
    function numUnit(v, dc) {
        var H = G.WTS_resNumUnit;
        if (typeof H === 'function') { try { var r = H(v, dc); return r && isNum(r.n) ? { n: r.n, u: String(r.u || '') } : null; } catch (e) { return null; } }
        var m = NUM_TOKEN.exec(String(v == null ? '' : v));
        if (!m) return null;
        var NF = G.WTS_numFormat, n = NF && typeof NF.parse === 'function' ? NF.parse(m[1], dc) : parseFloat(m[1].replace(/,/g, ''));
        var rest = String(v).slice(m[0].length).trim();
        return isNum(n) ? { n: n, u: rest } : null;
    }

    // ── styles.xml (constant bytes, F5) ──
    var NUMFMTS = [[164, '#,##0.0'], [165, '#,##0.000'], [166, '#,##0.0000'], [167, '#,##0.00000'], [168, '#,##0.000000'],
        [169, '0.0'], [170, '0.000'], [171, '0.0000'], [172, '0.00000'], [173, '0.000000']];
    var XF_GROUPED = [3, 164, 4, 165, 166, 167, 168], XF_PLAIN = [1, 169, 2, 170, 171, 172, 173];
    var STYLES = (function () {
        var xf = function (attrs) { return '<xf ' + attrs + ' xfId="0"/>'; };
        var xfs = [xf('numFmtId="0" fontId="0" fillId="0" borderId="0"'), xf('numFmtId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"')];
        XF_GROUPED.forEach(function (id) { xfs.push(xf('numFmtId="' + id + '" fontId="0" fillId="0" borderId="0" applyNumberFormat="1"')); });
        xfs.push(xf('numFmtId="0" fontId="2" fillId="0" borderId="0" applyFont="1"'));
        XF_PLAIN.forEach(function (id) { xfs.push(xf('numFmtId="' + id + '" fontId="0" fillId="0" borderId="0" applyNumberFormat="1"')); });
        return HDR + '<styleSheet xmlns="' + NS_MAIN + '">' +
            '<numFmts count="' + NUMFMTS.length + '">' + NUMFMTS.map(function (f) { return '<numFmt numFmtId="' + f[0] + '" formatCode="' + esc(f[1]) + '"/>'; }).join('') + '</numFmts>' +
            '<fonts count="3"><font><sz val="11"/></font><font><b/><sz val="11"/></font><font><b/><sz val="14"/></font></fonts>' +
            '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
            '<fill><patternFill patternType="solid"><fgColor rgb="FFE7ECF2"/><bgColor indexed="64"/></patternFill></fill></fills>' +
            '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
            '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
            '<cellXfs count="' + xfs.length + '">' + xfs.join('') + '</cellXfs>' +
            '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    })();
    function styleIndex(s) {
        if (s === 'header') return 1;
        if (s === 'title') return 9;
        var m = /^dp([0-6])(u?)$/.exec(String(s || ''));
        return m ? (m[2] ? 10 : 2) + Number(m[1]) : 0;
    }

    // ── cells → values (the reader's view; GRID[1]) ──
    function cellValue(c) {
        var v = (c && typeof c === 'object') ? c.v : c;
        if (v == null) return null;
        if (typeof v === 'number') return isFinite(v) ? (v === 0 ? 0 : v) : null;
        if (typeof v === 'boolean') return v;
        var t = cellText(v, null);
        return t === '' ? null : t;   // an empty text is an empty cell (readers and spreadsheet programs drop it)
    }
    function trimRows(rows) {
        var out = rows.map(function (r) { var a = r.slice(); while (a.length && a[a.length - 1] == null) a.pop(); return a; });
        while (out.length && !out[out.length - 1].length) out.pop();
        return out;
    }
    var GRID = {};
    GRID[1] = function (book) {   // frozen: never edit; a layout change adds GRID[2]
        var out = {}, sh = (book && Array.isArray(book.sheets)) ? book.sheets : [], names = sheetName(sh.map(function (s) { return s.name; }));
        sh.forEach(function (s, i) { out[names[i]] = trimRows((s.rows || []).map(function (r) { return (Array.isArray(r) ? r : []).map(cellValue); })); });
        return out;
    };
    function grid(book, o) {
        var v = (o && o.gridV) || 1, fn = GRID[v];
        return typeof fn === 'function' ? fn(book) : null;
    }

    // ── worksheet XML ──
    var FOOTER = '<headerFooter><oddFooter>&amp;L&amp;"-,Bold"&amp;A&amp;R&amp;P / &amp;N</oddFooter></headerFooter>';
    function sheetXml(s, idx, hasDrawing, paper, warns) {
        var rows = s.rows || [], widths = [], maxC = 0, body = '';
        rows.forEach(function (r, ri) {
            if (!Array.isArray(r)) return;
            var cells = '';
            r.forEach(function (c, ci) {
                var v = (c && typeof c === 'object') ? c.v : c, st = (c && typeof c === 'object') ? styleIndex(c.s) : 0;
                var addr = colName(ci + 1) + (ri + 1), sAttr = st ? ' s="' + st + '"' : '', len = 0;
                if (typeof v === 'number') {
                    if (!isFinite(v)) return;
                    cells += '<c r="' + addr + '"' + sAttr + '><v>' + String(v === 0 ? 0 : v) + '</v></c>'; len = String(v).length;
                } else if (typeof v === 'boolean') {
                    cells += '<c r="' + addr + '"' + sAttr + ' t="b"><v>' + (v ? 1 : 0) + '</v></c>'; len = 5;
                } else if (v != null && cellText(v, null) !== '') {
                    var t = cellText(v, warns);
                    cells += '<c r="' + addr + '"' + sAttr + ' t="inlineStr"><is><t xml:space="preserve">' + cellXml(t) + '</t></is></c>';
                    len = t.split('\n').reduce(function (m, x) { return Math.max(m, x.length); }, 0);
                } else return;
                if (ci + 1 > maxC) maxC = ci + 1;
                widths[ci] = Math.max(widths[ci] || 0, len);
            });
            if (cells) body += '<row r="' + (ri + 1) + '">' + cells + '</row>';
        });
        var nRows = rows.length, cols = '';
        for (var j = 0; j < maxC; j++) {
            var wd = (s.cols && isNum(s.cols[j])) ? s.cols[j] : Math.min(60, Math.max(8, (widths[j] || 0) + 2));
            cols += '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + wd + '" customWidth="1"/>';
        }
        var total = 0; for (var k = 0; k < maxC; k++) total += Math.min(60, Math.max(8, (widths[k] || 0) + 2));
        var pr = s.print || {}, land = pr.landscape === 'auto' ? (maxC > 6 || total > 110) : !!pr.landscape;
        var freeze = s.freeze && s.freeze.rows ? Math.max(1, Math.floor(s.freeze.rows)) : 0;
        var view = '<sheetView workbookViewId="0"' + (idx === 0 ? ' tabSelected="1"' : '') + '>' +
            (freeze ? '<pane ySplit="' + freeze + '" topLeftCell="A' + (freeze + 1) + '" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A' + (freeze + 1) + '" sqref="A' + (freeze + 1) + '"/>' : '') +
            '</sheetView>';
        return { land: land, xml: HDR + '<worksheet xmlns="' + NS_MAIN + '" xmlns:r="' + NS_R + '">' +
            (land ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : '') +
            '<dimension ref="A1' + (maxC && nRows ? ':' + colName(maxC) + nRows : '') + '"/>' +
            '<sheetViews>' + view + '</sheetViews><sheetFormatPr defaultRowHeight="15"/>' +
            (cols ? '<cols>' + cols + '</cols>' : '') +
            (body ? '<sheetData>' + body + '</sheetData>' : '<sheetData/>') +
            '<printOptions gridLines="1"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>' +
            '<pageSetup paperSize="' + (paper === 'Letter' ? 1 : 9) + '" orientation="' + (land ? 'landscape' : 'portrait') + '" fitToWidth="1" fitToHeight="0"/>' +
            FOOTER + (hasDrawing ? '<drawing r:id="rId1"/>' : '') + '</worksheet>' };
    }

    // ── chart part (whitelisted elements, schema child order) ──
    function rich(text) { return '<c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>' + esc(text) + '</a:t></a:r></a:p></c:rich></c:tx>'; }
    function axisXml(id, cross, pos, ax, otherAx, grid) {
        var crosses = otherAx && otherAx.log ? '<c:crossesAt val="' + (isNum(otherAx.min) && otherAx.min > 0 ? Math.pow(10, Math.floor(Math.log10(otherAx.min))) : 1) + '"/>' : '<c:crosses val="autoZero"/>';
        return '<c:valAx><c:axId val="' + id + '"/><c:scaling>' + (ax.log ? '<c:logBase val="10"/>' : '') + '<c:orientation val="minMax"/></c:scaling>' +
            '<c:delete val="0"/><c:axPos val="' + pos + '"/>' + (grid ? '<c:majorGridlines/>' : '') +
            (ax.title ? '<c:title>' + rich(ax.title) + '<c:overlay val="0"/></c:title>' : '') +
            '<c:numFmt formatCode="General" sourceLinked="1"/><c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>' +
            '<c:crossAx val="' + cross + '"/>' + crosses + '<c:crossBetween val="midCat"/></c:valAx>';
    }
    function chartXml(ch) {
        var x = ch.x || {}, y = ch.y || {};
        var used = [];
        var ser = (ch.series || []).map(function (s, i) {
            var col = /^#?[0-9a-fA-F]{6}$/.test(String(s.color || '')) ? String(s.color).replace('#', '').toUpperCase() : null;
            if (!col) { col = COLORS.filter(function (c) { return used.indexOf(c) === -1; })[0] || COLORS[i % COLORS.length]; }
            used.push(col);
            var nr = s.nameRef ? ref(s.nameRef.sheet, s.nameRef.col, s.nameRef.row) : null;
            return '<c:ser><c:idx val="' + i + '"/><c:order val="' + i + '"/>' + (nr ? '<c:tx><c:strRef><c:f>' + esc(nr) + '</c:f></c:strRef></c:tx>' : '') +
                '<c:spPr><a:ln w="19050"><a:solidFill><a:srgbClr val="' + col + '"/></a:solidFill><a:prstDash val="' + (s.dash ? 'dash' : 'solid') + '"/></a:ln></c:spPr>' +
                '<c:marker><c:symbol val="none"/></c:marker>' +
                '<c:xVal><c:numRef><c:f>' + esc(ref(s.xRef.sheet, s.xRef.col, s.xRef.r0, s.xRef.r1)) + '</c:f></c:numRef></c:xVal>' +
                '<c:yVal><c:numRef><c:f>' + esc(ref(s.yRef.sheet, s.yRef.col, s.yRef.r0, s.yRef.r1)) + '</c:f></c:numRef></c:yVal><c:smooth val="0"/></c:ser>';
        }).join('');
        return HDR + '<c:chartSpace xmlns:c="' + NS_C + '" xmlns:a="' + NS_A + '" xmlns:r="' + NS_R + '"><c:date1904 val="0"/><c:roundedCorners val="0"/><c:chart>' +
            (ch.title ? '<c:title>' + rich(ch.title) + '<c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>' : '<c:autoTitleDeleted val="1"/>') +
            '<c:plotArea><c:layout/><c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>' + ser +
            '<c:axId val="50010"/><c:axId val="50020"/></c:scatterChart>' +
            axisXml(50010, 50020, 'b', x, y, false) + axisXml(50020, 50010, 'l', y, x, true) +
            '</c:plotArea><c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>';
    }
    function b64bytes(b64) {
        var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', map = {}, i;
        for (i = 0; i < 64; i++) map[A.charAt(i)] = i;
        b64 = String(b64).replace(/[^A-Za-z0-9+/]/g, '');
        var out = new Uint8Array(Math.floor(b64.length * 3 / 4)), o = 0, buf = 0, bits = 0;
        for (i = 0; i < b64.length; i++) { buf = (buf << 6) | map[b64.charAt(i)]; bits += 6; if (bits >= 8) { bits -= 8; out[o++] = (buf >> bits) & 0xff; } }
        return out.subarray(0, o);
    }
    function pngOf(src) {
        if (src && typeof src !== 'string' && typeof src.length === 'number') return (src[0] === 0x89 && src[1] === 0x50) ? src : null;
        var m = /^data:image\/png;base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(src || ''));
        if (!m) return null;
        var b = b64bytes(m[1]);
        return (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) ? b : null;
    }
    function anchorXml(from, to, inner) {
        var pos = function (tag, p) { return '<xdr:' + tag + '><xdr:col>' + p.col + '</xdr:col><xdr:colOff>' + (p.colOff || 0) + '</xdr:colOff><xdr:row>' + p.row + '</xdr:row><xdr:rowOff>' + (p.rowOff || 0) + '</xdr:rowOff></xdr:' + tag + '>'; };
        return '<xdr:twoCellAnchor>' + pos('from', from) + pos('to', to) + inner + '<xdr:clientData/></xdr:twoCellAnchor>';
    }

    // ── snapshot sheet ──
    function snapshotRows(snap) {
        if (!snap || typeof snap !== 'object') return [];
        var h = snap.hashes || {}, wl = snap.well, tp = snap.template, gr = snap.grid;
        return [['format', snap.format || ''], ['version', snap.v == null ? '' : snap.v], ['app', (snap.app && snap.app.ver) || ''], ['exported', snap.at || ''],
            ['route', snap.route || ''], ['well', wl ? (wl.name || wl.id || '') : ''], ['unit system', (snap.unitSystem || '') + (snap.decimalComma ? ' (decimal comma)' : '')],
            ['template', tp ? String(tp.id || '') + (tp.v ? ' v' + tp.v : '') : ''], ['grid version', gr && gr.v != null ? gr.v : ''],
            ['hash inputs', h.inputs || ''], ['hash outputs', h.outputs || ''], ['hash methods', h.methods || ''], ['hash shown', h.shown || ''], ['hash run', h.run || ''],
            ['fingerprint', snap.fingerprint || ''], ['note', snap.note || SNAP_NOTE]];
    }
    function snapshotSheet(snap) {
        var rows = [[{ v: 'Field', s: 'header' }, { v: 'Value', s: 'header' }]].concat(snapshotRows(snap).map(function (r) { return [r[0], r[1]]; }));
        var ms = Array.isArray(snap.methods) ? snap.methods : [];
        rows.push([]);
        rows.push([{ v: 'Key', s: 'header' }, { v: 'Status', s: 'header' }, { v: 'Label', s: 'header' }, { v: 'Source', s: 'header' }]);
        ms.forEach(function (m) { rows.push([String(m.key || ''), String(m.status || ''), String(m.label || ''), String(m.source || '')]); });
        rows.push([]);
        // 5.1 review: a chunk never ends between the two halves of a surrogate pair (clean() would drop both halves)
        var json = JSON.stringify(snap), parts = [], i0 = 0;
        while (i0 < json.length) {
            var e = Math.min(json.length, i0 + LIMITS.jsonChunk), cc = json.charCodeAt(e - 1);
            if (e < json.length && cc >= 0xd800 && cc <= 0xdbff) e--;
            parts.push(json.slice(i0, e)); i0 = e;
        }
        if (!parts.length) parts.push('');
        parts.forEach(function (p, i) { rows.push(['json ' + (i + 1) + '/' + parts.length, p]); });
        return { name: 'Run snapshot', rows: rows, cols: [16, 70, 40, 30], print: { landscape: false } };
    }
    // the exact JSON text back from a read() grid (rows "json i/n" in column A, the text in column B), else null
    function readSnapshot(sheets) {
        var s = sheets && (sheets['Run snapshot'] || null);
        if (!Array.isArray(s)) return null;
        var parts = [], n = 0;
        s.forEach(function (r) { var m = Array.isArray(r) && /^json (\d+)\/(\d+)$/.exec(String(r[0] || '')); if (m) { parts[Number(m[1]) - 1] = r[1] == null ? '' : String(r[1]); n = Number(m[2]); } });
        if (!n || parts.length !== n) return null;
        for (var i = 0; i < n; i++) if (parts[i] == null) return null;
        return parts.join('');
    }

    // ── build ──
    function dosOf(now) {
        var t = Date.parse(now);
        if (!isFinite(t)) return { date: 33, time: 0 };
        var d = new Date(t), yr = Math.max(1980, d.getUTCFullYear());
        return { time: (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | (d.getUTCSeconds() >> 1), date: ((yr - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate() };
    }
    function isoNow(now) {
        var t = Date.parse(now);
        if (!isFinite(t)) t = Date.now();
        return new Date(Math.floor(t / 1000) * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
    }
    function paperPref() {
        try { var o = JSON.parse((G.localStorage && G.localStorage.getItem('wtspref_report_doc')) || 'null'); return o && o.pageSize === 'Letter' ? 'Letter' : 'A4'; } catch (e) { return 'A4'; }
    }
    function build(book, opts) {
        opts = opts || {};
        var res = { ok: false, errors: [], warnings: [], bytes: null, parts: [] };
        var Z = G.WTS_zip;
        if (!Z || Z.NOT_BUILT || typeof Z.write !== 'function') { res.code = 'MISSING_ENGINE'; res.errors.push('the stored-ZIP writer (WTS_zip) is not loaded'); return res; }
        if (!book || !Array.isArray(book.sheets)) { res.code = 'BAD_BOOK'; res.errors.push('no sheets'); return res; }
        var sheets = book.sheets.filter(function (s) { return s && typeof s === 'object'; });
        if (opts.snapshot && typeof opts.snapshot === 'object') sheets = sheets.concat([snapshotSheet(opts.snapshot)]);
        if (!sheets.length) { res.code = 'BAD_BOOK'; res.errors.push('no sheets'); return res; }
        var names = sheetName(sheets.map(function (s) { return s.name; }));
        for (var i = 0; i < sheets.length; i++) {
            var rs = sheets[i].rows || [], cells = 0, wide = 0;
            rs.forEach(function (r) { if (Array.isArray(r)) { cells += r.length; if (r.length > wide) wide = r.length; } });
            if (cells > LIMITS.cellsPerSheet || rs.length > LIMITS.rows || wide > LIMITS.cols) { res.code = 'TOO_MANY_CELLS'; res.errors.push('sheet ' + names[i] + ' has more than 2,000,000 cells (or the row / column limit)'); return res; }
        }
        var now = isoNow(opts.now), paper = opts.pageSize === 'Letter' || opts.pageSize === 'A4' ? opts.pageSize : paperPref();
        var title = String((book.props && book.props.title) || book.title || 'Workbook');
        var sheetParts = [], extraParts = [], chartParts = [], mediaParts = [], over = [], defs = [], nChart = 0, nImg = 0, nDraw = 0;
        sheets.forEach(function (s, si) {
            var charts = Array.isArray(s.charts) ? s.charts : [], pics = Array.isArray(s.pictures) ? s.pictures.map(function (p) { return { p: p, png: pngOf(p.png) }; }) : [];
            pics.forEach(function (x) { if (!x.png) res.warnings.push(w('PICTURE_SKIPPED', 'a picture that is not a PNG was left out of ' + names[si])); });
            pics = pics.filter(function (x) { return !!x.png; });
            var hasDraw = charts.length + pics.length > 0, sx = sheetXml(s, si, hasDraw, paper, res.warnings);
            sheetParts.push({ name: 'xl/worksheets/sheet' + (si + 1) + '.xml', data: sx.xml });
            over.push(['/xl/worksheets/sheet' + (si + 1) + '.xml', CT.sheet]);
            if (s.print && s.print.titleRows) defs.push('<definedName name="_xlnm.Print_Titles" localSheetId="' + si + '">' + esc(quoteSheet(names[si]) + '!$1:$' + Math.max(1, Math.floor(s.print.titleRows))) + '</definedName>');
            if (!hasDraw) return;
            var d = ++nDraw, rels = [], anchors = '', idn = 1;
            charts.forEach(function (ch) {
                var k = ++nChart, rid = 'rId' + (rels.length + 1), at = ch.at || {}, c0 = at.col || 0, r0 = at.row || 0;
                var fixRef = function (r) { return r ? Object.assign({}, r, { sheet: names[sheets.indexOf(sheets.filter(function (t) { return t.name === r.sheet; })[0])] || r.sheet }) : r; };
                var ch2 = Object.assign({}, ch, { series: (ch.series || []).map(function (sr) { return Object.assign({}, sr, { xRef: fixRef(sr.xRef), yRef: fixRef(sr.yRef), nameRef: fixRef(sr.nameRef) }); }) });
                rels.push('<Relationship Id="' + rid + '" Type="' + REL + 'chart" Target="../charts/chart' + k + '.xml"/>');
                chartParts.push({ name: 'xl/charts/chart' + k + '.xml', data: chartXml(ch2) });
                over.push(['/xl/charts/chart' + k + '.xml', CT.chart]);
                idn++;
                anchors += anchorXml({ col: c0, row: r0 }, { col: c0 + (at.cols || 10), row: r0 + (at.rows || 20) },
                    '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="' + idn + '" name="Chart ' + k + '"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>' +
                    '<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="' + NS_C + '"><c:chart xmlns:c="' + NS_C + '" r:id="' + rid + '"/></a:graphicData></a:graphic></xdr:graphicFrame>');
            });
            pics.forEach(function (x) {
                var k = ++nImg, rid = 'rId' + (rels.length + 1), p = x.p, at = p.at || {}, c0 = at.col || 0, r0 = at.row || 0;
                var wpx = Math.max(1, Math.round((p.w || 0) / 2)), hpx = Math.max(1, Math.round((p.h || 0) / 2)), cx = wpx * 9525, cy = hpx * 9525;
                rels.push('<Relationship Id="' + rid + '" Type="' + REL + 'image" Target="../media/image' + k + '.png"/>');
                mediaParts.push({ name: 'xl/media/image' + k + '.png', data: x.png });
                idn++;
                anchors += anchorXml({ col: c0, row: r0 }, { col: c0 + Math.floor(wpx / 64), colOff: (wpx % 64) * 9525, row: r0 + Math.floor(hpx / 20), rowOff: (hpx % 20) * 9525 },
                    '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="' + idn + '" name="Picture ' + k + '"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>' +
                    '<xdr:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>' +
                    '<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>');
            });
            extraParts.push({ name: 'xl/worksheets/_rels/sheet' + (si + 1) + '.xml.rels', data: HDR + '<Relationships xmlns="' + NS_PR + '"><Relationship Id="rId1" Type="' + REL + 'drawing" Target="../drawings/drawing' + d + '.xml"/></Relationships>' });
            extraParts.push({ name: 'xl/drawings/drawing' + d + '.xml', data: HDR + '<xdr:wsDr xmlns:xdr="' + NS_XDR + '" xmlns:a="' + NS_A + '" xmlns:r="' + NS_R + '">' + anchors + '</xdr:wsDr>' });
            extraParts.push({ name: 'xl/drawings/_rels/drawing' + d + '.xml.rels', data: HDR + '<Relationships xmlns="' + NS_PR + '">' + rels.join('') + '</Relationships>' });
            over.push(['/xl/drawings/drawing' + d + '.xml', CT.drawing]);
        });
        var ctXml = HDR + '<Types xmlns="' + NS_CT + '"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
            '<Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>' +
            '<Override PartName="/docProps/core.xml" ContentType="' + CT.core + '"/><Override PartName="/docProps/app.xml" ContentType="' + CT.app + '"/>' +
            '<Override PartName="/xl/workbook.xml" ContentType="' + CT.workbook + '"/><Override PartName="/xl/styles.xml" ContentType="' + CT.styles + '"/>' +
            over.map(function (o) { return '<Override PartName="' + o[0] + '" ContentType="' + o[1] + '"/>'; }).join('') + '</Types>';
        var rootRels = HDR + '<Relationships xmlns="' + NS_PR + '"><Relationship Id="rId1" Type="' + REL + 'officeDocument" Target="xl/workbook.xml"/>' +
            '<Relationship Id="rId2" Type="' + NS_PR + '/metadata/core-properties" Target="docProps/core.xml"/>' +
            '<Relationship Id="rId3" Type="' + REL + 'extended-properties" Target="docProps/app.xml"/></Relationships>';
        var core = HDR + '<cp:coreProperties xmlns:cp="' + NS_CP + '" xmlns:dc="' + NS_DC + '" xmlns:dcterms="' + NS_DCT + '" xmlns:xsi="' + NS_XSI + '">' +
            '<dc:title>' + esc(title) + '</dc:title><dc:creator>Well Testing Suite</dc:creator>' +
            '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>';
        var appXml = HDR + '<Properties xmlns="' + NS_EP + '"><Application>Well Testing Suite</Application></Properties>';
        var wb = HDR + '<workbook xmlns="' + NS_MAIN + '" xmlns:r="' + NS_R + '"><bookViews><workbookView/></bookViews><sheets>' +
            names.map(function (n, i) { return '<sheet name="' + esc(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets>' +
            (defs.length ? '<definedNames>' + defs.join('') + '</definedNames>' : '') + '</workbook>';
        var wbRels = HDR + '<Relationships xmlns="' + NS_PR + '">' + names.map(function (n, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + REL + 'worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
            '<Relationship Id="rId' + (names.length + 1) + '" Type="' + REL + 'styles" Target="styles.xml"/></Relationships>';
        var parts = [{ name: '[Content_Types].xml', data: ctXml }, { name: '_rels/.rels', data: rootRels }, { name: 'docProps/core.xml', data: core },
            { name: 'docProps/app.xml', data: appXml }, { name: 'xl/workbook.xml', data: wb }, { name: 'xl/_rels/workbook.xml.rels', data: wbRels }, { name: 'xl/styles.xml', data: STYLES }]
            .concat(sheetParts, extraParts, chartParts, mediaParts);
        try { res.bytes = Z.write(parts, { dos: dosOf(now), unix: false }); }
        catch (e) { res.code = (e && e.code) || 'ZIP_FAILED'; res.errors.push(String((e && e.message) || e)); return res; }
        res.parts = parts.map(function (p) { return p.name; });
        res.sheets = names;
        res.ok = true;
        return res;
    }

    // ── report model → book ──
    function blockFilter(sections, blocks) {
        if (!blocks || typeof blocks !== 'object') return sections;
        var R = G.WTS_reportTpl;
        if (R && !R.NOT_BUILT && typeof R.applyBlocks === 'function') { try { var r = R.applyBlocks(sections, blocks); if (Array.isArray(r)) return r; } catch (e) { /* own rule below */ } }
        var low = function (a) { return Array.isArray(a) ? a.map(function (t) { return String(t).toLowerCase(); }) : null; };
        var inc = low(blocks.include), exc = low(blocks.exclude);
        return sections.filter(function (s) {
            var t = String((s && s.title) || '').toLowerCase();
            if (inc && inc.length && inc.indexOf(t) === -1) return false;
            return !(exc && exc.indexOf(t) !== -1);
        });
    }
    var H = function (t) { return { v: t, s: 'header' }; };
    function valueRow(section, label, value, number, unit, dc) {
        var nCell = null;
        if (isNum(number)) { var st = numStyle(value, dc); nCell = st ? { v: number, s: st } : number; }
        return [section, label, value == null ? '' : String(value), nCell, unit || null];
    }
    function cellStr(c) { return (c && typeof c === 'object') ? String(c.t == null ? '' : c.t) : String(c == null ? '' : c); }
    // T sheet: a column becomes numbers (unit moved into the head) when every non-empty cell parses and the units agree
    function tableRows(head, rows, dc) {
        var n = Math.max(head ? head.length : 0, rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0));
        var colNum = [];
        for (var j = 0; j < n; j++) {
            var unit = null, ok = true, any = false;
            rows.forEach(function (r) {
                if (!ok) return;
                var t = cellStr(r[j]).trim();
                if (!t) return;
                var nu = numUnit(t, dc);
                if (!nu) { ok = false; return; }
                any = true;
                if (unit === null) unit = nu.u; else if (unit !== nu.u) ok = false;
            });
            colNum[j] = ok && any ? { unit: unit } : null;
        }
        var hd = [];
        for (var k = 0; k < n; k++) { var h0 = head && head[k] != null ? cellStr(head[k]) : ''; hd.push(H(colNum[k] && colNum[k].unit ? (h0 ? h0 + ' (' + colNum[k].unit + ')' : colNum[k].unit) : h0)); }
        var out = [hd];
        rows.forEach(function (r) {
            var row = [];
            for (var c = 0; c < n; c++) {
                var t = cellStr(r[c]);
                if (colNum[c] && t.trim()) { var nu = numUnit(t.trim(), dc), st = numStyle(t, dc); row.push(st ? { v: nu.n, s: st } : nu.n); }
                else row.push(t === '' ? null : t);
            }
            out.push(row);
        });
        return out;
    }
    function decimate(points) {
        var a = Array.isArray(points) ? points : [], n = a.length, cap = LIMITS.seriesPoints;
        var stride = Math.max(1, Math.ceil((n - 1) / (cap - 1))), out = [];
        if (!n) return out;
        for (var i = 0; i < n; i += stride) out.push(a[i]);
        if ((n - 1) % stride !== 0) out.push(a[n - 1]);
        return out;
    }
    // chart item / plot → C sheet with column pairs and a native chart
    function chartSheet(title, spec, warns) {
        var ds = (spec.datasets || []).filter(function (d) { return d && Array.isArray(d.data); });
        var xLog = !!spec.xLog, yLog = !!spec.yLog, xl = String(spec.xLabel || 'x'), cols = [], maxLen = 0, xMin = Infinity, yMin = Infinity;
        ds.forEach(function (d) {
            var pts = decimate(d.data).map(function (p) {
                if (!p || typeof p !== 'object' || !isNum(p.x) || (xLog && !(p.x > 0))) return null;
                var y = isNum(p.y) && !(yLog && !(p.y > 0)) ? p.y : null;
                if (p.x > 0 && p.x < xMin) xMin = p.x;
                if (y != null && y > 0 && y < yMin) yMin = y;
                return { x: p.x, y: y };
            });
            if (d.data.length > LIMITS.seriesPoints) warns.push(w('SERIES_DECIMATED', (d.label || 'a series') + ': ' + d.data.length + ' points kept as ' + pts.length));
            cols.push({ label: String(d.label || ('Series ' + (cols.length + 1))), color: d.color, dash: !!(d.dash && d.dash.length), pts: pts });
            if (pts.length > maxLen) maxLen = pts.length;
        });
        var head = [];
        cols.forEach(function (c) { head.push(H('x: ' + xl), H(c.label)); });
        var rows = [head];
        for (var i = 0; i < maxLen; i++) {
            var r = [];
            cols.forEach(function (c) { var p = c.pts[i]; r.push(p ? p.x : null, p && p.y != null ? p.y : null); });
            rows.push(r);
        }
        var sheet = { name: title, rows: rows, freeze: { rows: 1 }, print: { landscape: true, titleRows: 1 }, charts: [] };
        if (cols.length) sheet.charts.push({ title: spec.title || '', x: { title: spec.xLabel || '', log: xLog, min: isFinite(xMin) ? xMin : null }, y: { title: spec.yLabel || '', log: yLog, min: isFinite(yMin) ? yMin : null },
            series: cols.map(function (c, k) {
                var n = c.pts.length;
                return { name: c.label, color: c.color, dash: c.dash, nameRef: { sheet: title, col: 2 * k + 2, row: 1 }, xRef: { sheet: title, col: 2 * k + 1, r0: 2, r1: Math.max(2, n + 1) }, yRef: { sheet: title, col: 2 * k + 2, r0: 2, r1: Math.max(2, n + 1) } };
            }), at: { col: 2 * cols.length + 1, row: 0, cols: 10, rows: 20 } });
        return sheet;
    }
    // a picture C sheet always exists (title in A1), the PNG only when the item still has one: a model rebuilt from a run snapshot whose
    // shown copy dropped the data URL gives the same value grid
    function pictureSheet(title, item) {
        var src = item && (item.src || item.png);
        return { name: title, rows: [[{ v: title, s: 'title' }]], print: { landscape: true }, pictures: src ? [{ png: src, w: item.w, h: item.h, at: { col: 0, row: 1 } }] : [] };
    }
    function fromReportModel(model, opts) {
        opts = opts || {};
        var m = model || {}, warns = [], charts = opts.charts === 'image' || opts.charts === 'none' ? opts.charts : 'native';
        var ctx = m.ctx || {}, dc = typeof opts.decimalComma === 'boolean' ? opts.decimalComma : (typeof ctx.decimalComma === 'boolean' ? ctx.decimalComma : decComma());
        var title = String(m.title || 'Report');
        var summary = [[{ v: title, s: 'title' }]];
        if (m.subtitle) summary.push([String(m.subtitle)]);
        summary.push([]);
        summary.push([H('Item'), H('Value')]);
        if (m.date) summary.push(['Date', String(m.date)]);
        var us = ctx.units || (m.data && m.data.unitSystem) || '';
        if (us) summary.push(['Unit system', String(us) + (dc ? ' (decimal comma)' : '')]);
        if (m.template && m.template.name) summary.push(['Template', String(m.template.name)]);
        (Array.isArray(m.client) ? m.client : []).forEach(function (f) { if (f && f.label) summary.push([String(f.label), String(f.value == null ? '' : f.value)]); });
        if (m.notes) summary.push(['Notes', String(m.notes)]);
        var inputs = [[H('Section'), H('Item'), H('Value (as shown)'), H('Number'), H('Unit')]], results = [inputs[0].slice()];
        var tables = [], chartsOut = [], omitted = [];
        var addItems = function (secTitle, items, isInput, dataSec, secDc) {
            var sdc = typeof secDc === 'boolean' ? secDc : dc;
            var di = 0, dItems = dataSec && Array.isArray(dataSec.items) ? dataSec.items : null;
            (items || []).forEach(function (it) {
                if (!it || typeof it !== 'object') return;
                var target = (isInput === null ? (it.kind === 'input') : isInput) ? inputs : results;
                if (it.type === 'kv') {
                    var d = dItems ? dItems[di++] : null, num = null, unit = null;
                    if (d && d.type === 'value') { num = isNum(d.number) ? d.number : null; unit = d.unit || null; }
                    else { var nu = isNum(it.num) ? { n: it.num, u: '' } : numUnit(it.value, sdc); if (nu) { num = nu.n; unit = nu.u || it.unit || null; } }
                    target.push(valueRow(secTitle, String(it.label || ''), it.value, num, unit, sdc));
                } else if (it.type === 'note') {
                    if (dItems) di++;
                    target.push([secTitle, it.title ? String(it.title) : (it.verdict ? 'Verdict' : 'Note'), String(it.text || ''), null, null]);
                } else if (it.type === 'table') {
                    if (dItems) di++;
                    var rows = Array.isArray(it.rows) ? it.rows.map(function (r) { return Array.isArray(r) ? r : []; }) : [];
                    if (rows.length) tables.push({ title: secTitle || 'Table', rows: tableRows(Array.isArray(it.head) ? it.head : null, rows, sdc) });
                } else if (it.type === 'chart' || it.type === 'img') {
                    if (it.svg) { omitted.push({ kind: 'svg', title: secTitle || 'Diagram' }); return; }
                    if (charts === 'none') return;
                    if (charts === 'native' && it.series && Array.isArray(it.series.datasets)) chartsOut.push({ title: secTitle || 'Chart', spec: { title: secTitle || '', datasets: it.series.datasets, xLabel: it.series.xLabel, yLabel: it.series.yLabel, xLog: !!it.series.xLog, yLog: !!it.series.yLog } });
                    else chartsOut.push({ title: secTitle || 'Chart', picture: it });
                }
            });
        };
        if (Array.isArray(m.sections)) {
            blockFilter(m.sections.filter(function (s) { return s && typeof s === 'object'; }), opts.blocks).forEach(function (s) {
                var st = s.part && s.title && s.part !== s.title ? s.part + ' — ' + s.title : String(s.title || s.part || '');
                // 5.1 review: a job page section is read in the number format it was captured in (ctx null = Imperial, point decimal)
                addItems(st, s.items, null, null, s.type === 'page' ? !!(s.ctx && s.ctx.decimalComma) : undefined);
            });
        } else {
            var di = m.data && Array.isArray(m.data.inputs) ? m.data.inputs : null, dr = m.data && Array.isArray(m.data.results) ? m.data.results : null;
            var ins = Array.isArray(m.inputs) ? m.inputs : [], rss = Array.isArray(m.results) ? m.results : [];
            // the data sections pair with the model sections by position (the host's _resultsData maps them one to one)
            var pairI = ins.map(function (s, i) { return { s: s, d: di && di[i] && di[i].title === s.title ? di[i] : null }; });
            var pairR = rss.map(function (s, i) { return { s: s, d: dr && dr[i] && dr[i].title === s.title ? dr[i] : null }; });
            var keep = function (list) { var kept = blockFilter(list.map(function (p) { return p.s; }), opts.blocks); return list.filter(function (p) { return kept.indexOf(p.s) !== -1; }); };
            keep(pairI).forEach(function (p) { addItems(String(p.s.title || ''), p.s.items, true, p.d); });
            keep(pairR).forEach(function (p) { addItems(String(p.s.title || ''), p.s.items, false, p.d); });
        }
        if (Array.isArray(m.plots) && charts !== 'none') {
            m.plots.forEach(function (p) {
                if (!p || typeof p !== 'object') return;
                if (p.ext || !Array.isArray(p.series) || charts === 'image') { chartsOut.push({ title: String(p.title || p.key || 'Plot'), picture: p }); return; }
                var ax = PRISM_AXES[p.key] || (p.kind === 'loglog' ? ['log', 'log'] : ['lin', 'lin']);
                chartsOut.push({ title: String(p.title || p.key), spec: { title: String(p.title || p.key), datasets: p.series, xLabel: p.xLabel, yLabel: p.yLabel, xLog: ax[0] === 'log', yLog: ax[1] === 'log' } });
            });
        }
        omitted.forEach(function (o) { summary.push(['Diagram not included — see the PDF', o.title]); });
        var sheets = [{ name: 'Summary', rows: summary, cols: [34, 60], print: { landscape: false } },
            { name: 'Inputs', rows: inputs, freeze: { rows: 1 }, print: { landscape: 'auto', titleRows: 1 } },
            { name: 'Results', rows: results, freeze: { rows: 1 }, print: { landscape: 'auto', titleRows: 1 } }];
        tables.forEach(function (t, i) { sheets.push({ name: 'T' + (i + 1) + ' ' + t.title, rows: t.rows, freeze: { rows: 1 }, print: { landscape: 'auto', titleRows: 1 } }); });
        var cNames = sheetName(sheets.map(function (s) { return s.name; }).concat(chartsOut.map(function (c, i) { return 'C' + (i + 1) + ' ' + c.title; }))).slice(sheets.length);
        chartsOut.forEach(function (c, i) { sheets.push(c.spec ? chartSheet(cNames[i], c.spec, warns) : pictureSheet(cNames[i], c.picture)); });
        return { title: title, sheets: sheets, props: { creator: 'Well Testing Suite', title: title }, omitted: omitted, warnings: warns };
    }

    // ── read ──
    function xmlDecode(s) {
        return String(s).replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, function (all, e) {
            if (e === 'lt') return '<'; if (e === 'gt') return '>'; if (e === 'amp') return '&'; if (e === 'quot') return '"'; if (e === 'apos') return "'";
            var c = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
            return isFinite(c) ? String.fromCodePoint(c) : all;
        });
    }
    function unx(s) { return String(s).replace(/_x([0-9A-Fa-f]{4})_/g, function (a, h) { return String.fromCharCode(parseInt(h, 16)); }); }
    function textOf(xml) {   // concatenated <t> runs of an <is> / <si>, open-XML escapes decoded (_x005F_ first gives a literal _xHHHH_)
        var out = '', re = /<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>|<(?:\w+:)?t(?:\s[^>]*)?\/>/g, m;
        while ((m = re.exec(xml))) out += m[1] == null ? '' : xmlDecode(m[1]);
        return unx(out);
    }
    function colIndex(r) { var m = /^([A-Z]+)(\d+)$/.exec(r || ''); if (!m) return null; var c = 0; for (var i = 0; i < m[1].length; i++) c = c * 26 + (m[1].charCodeAt(i) - 64); return { c: c - 1, r: Number(m[2]) - 1 }; }
    function parseSheet(xml, shared) {
        var rows = [], cre = /<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g, m, autoR = 0, lastRow = -1;
        var rre = /<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g, rm;
        while ((rm = rre.exec(xml))) {
            var ra = /\br="(\d+)"/.exec(rm[1]), ri = ra ? Number(ra[1]) - 1 : lastRow + 1, inner = rm[2] || '', ci = 0;
            lastRow = ri; autoR = 0;
            cre.lastIndex = 0;
            while ((m = cre.exec(inner))) {
                var at = m[1], body = m[2] || '', rr = /\br="([A-Z]+\d+)"/.exec(at), t = /\bt="(\w+)"/.exec(at), pos = rr ? colIndex(rr[1]) : null;
                var c = pos ? pos.c : ci, type = t ? t[1] : 'n', v = null, vm = /<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/.exec(body);
                if (type === 'inlineStr') { var is = /<(?:\w+:)?is>([\s\S]*?)<\/(?:\w+:)?is>/.exec(body); v = is ? textOf(is[1]) : ''; }
                else if (type === 's') v = vm ? (shared[Number(vm[1])] == null ? '' : shared[Number(vm[1])]) : null;
                else if (type === 'str' || type === 'e') v = vm ? unx(xmlDecode(vm[1])) : null;
                else if (type === 'b') v = vm ? vm[1].trim() === '1' : null;
                else if (vm) { var n = parseFloat(vm[1]); v = isFinite(n) ? (n === 0 ? 0 : n) : null; }
                if (v != null && v !== '') { (rows[ri] = rows[ri] || [])[c] = v; }
                ci = c + 1; autoR++;
            }
        }
        var out = [];
        for (var i = 0; i < rows.length; i++) { var r = rows[i] || []; var a = []; for (var j = 0; j < r.length; j++) a.push(r[j] == null ? null : r[j]); out.push(a); }
        return trimRows(out);
    }
    function relsMap(xml) { var mp = {}, re = /<Relationship\b([^>]*)\/?>/g, m; while ((m = re.exec(xml || ''))) { var id = /\bId="([^"]+)"/.exec(m[1]), tg = /\bTarget="([^"]+)"/.exec(m[1]); if (id && tg) mp[id[1]] = xmlDecode(tg[1]); } return mp; }
    function viaLibrary(bytes) {
        if (typeof G.PRiSM_loadXLSX !== 'function') return Promise.resolve({ ok: false, sheets: {}, code: 'DEFLATE_UNAVAILABLE', errors: ['this file was saved again with compression and neither the platform nor the spreadsheet library can read it here'] });
        return Promise.resolve().then(function () { return G.PRiSM_loadXLSX(); }).then(function (XL) {
            var wb = XL.read(bytes, { type: 'array' }), out = {};
            (wb.SheetNames || []).forEach(function (n) {
                var a = XL.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null, blankrows: true }) || [];
                out[n] = trimRows(a.map(function (r) { return (Array.isArray(r) ? r : []).map(function (v) { return v == null || v === '' ? null : (typeof v === 'number' ? (isFinite(v) ? (v === 0 ? 0 : v) : null) : (typeof v === 'boolean' ? v : String(v))); }); }));
            });
            return { ok: true, sheets: out, code: 'VIA_LIBRARY', errors: [] };
        }, function (e) { return { ok: false, sheets: {}, code: 'LIBRARY_UNAVAILABLE', errors: [String((e && e.message) || e)] }; });
    }
    function read(bytes) {
        var Z = G.WTS_zip;
        if (!Z || Z.NOT_BUILT || typeof Z.read !== 'function') return Promise.resolve({ ok: false, sheets: {}, code: 'MISSING_ENGINE', errors: ['WTS_zip is not loaded'] });
        return Z.read(bytes).then(function (zr) {
            if (!zr || !zr.entries || !zr.entries.length) return { ok: false, sheets: {}, code: 'NOT_A_WORKBOOK', errors: (zr && zr.errors) || [] };
            var by = {}, deflBlocked = false;
            zr.entries.forEach(function (e) { by[e.name] = e; if (e.code === 'DEFLATE_UNAVAILABLE') deflBlocked = true; });
            if (deflBlocked) return viaLibrary(bytes);
            if (!zr.ok) return { ok: false, sheets: {}, code: 'DAMAGED', errors: zr.errors };
            var dec = function (n) { var e = by[n]; if (!e || !e.data) return null; try { return new TextDecoder('utf-8').decode(e.data); } catch (x) { var s = ''; for (var i = 0; i < e.data.length; i++) s += String.fromCharCode(e.data[i]); try { return decodeURIComponent(escape(s)); } catch (y) { return s; } } };
            var wb = dec('xl/workbook.xml');
            if (!wb) return { ok: false, sheets: {}, code: 'NOT_A_WORKBOOK', errors: ['no xl/workbook.xml'] };
            var rels = relsMap(dec('xl/_rels/workbook.xml.rels')), shared = [], ss = dec('xl/sharedStrings.xml');
            if (ss) { var sre = /<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>|<(?:\w+:)?si\/>/g, sm; while ((sm = sre.exec(ss))) shared.push(sm[1] == null ? '' : textOf(sm[1])); }
            var out = {}, sre2 = /<(?:\w+:)?sheet\b([^>]*?)\/?>/g, s;
            while ((s = sre2.exec(wb))) {
                var nm = /\bname="([^"]*)"/.exec(s[1]), rid = /\br:id="([^"]+)"/.exec(s[1]) || /\b\w+:id="([^"]+)"/.exec(s[1]);
                if (!nm || !rid) continue;
                var tg = rels[rid[1]] || '', path = tg.charAt(0) === '/' ? tg.slice(1) : 'xl/' + tg.replace(/^\.\//, '');
                var xml = dec(path);
                out[xmlDecode(nm[1])] = xml ? parseSheet(xml, shared) : [];
            }
            return { ok: true, sheets: out, errors: [] };
        }, function (e) { return { ok: false, sheets: {}, code: 'UNREADABLE', errors: [String((e && e.message) || e)] }; });
    }

    // ── exports (the host patch v51-xlsx saves the bytes) ──
    function stampName(t) { return (String(t || 'report').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'report') + '_' + new Date().toISOString().slice(0, 10) + '.xlsx'; }
    function tplBlocks(tpl, route) {
        if (!tpl || !Array.isArray(tpl.sections)) return null;
        for (var i = 0; i < tpl.sections.length; i++) {
            var s = tpl.sections[i];
            if (s && (s.type === 'pages' || s.type === 'allPages') && s.blocks && (!route || s.type === 'allPages' || (Array.isArray(s.pages) && s.pages.indexOf(route) !== -1))) return s.blocks;
        }
        return null;
    }
    function snapFor(model, ctx) {
        var S = G.WTS_runSnap;
        if (!S || S.NOT_BUILT || typeof S.build !== 'function') return null;
        try { var s = S.build(model, ctx); return (s && typeof s === 'object' && s.ok !== false && s.format) ? s : null; } catch (e) { return null; }
    }
    function finish(model, o, route, tpl) {
        // 5.1 review: a job model has already applied each template section's blocks (host __v51JCur): only page exports filter here
        var isJob = !!model && model.kind === 'job';   // not PRiSM (kind 'prism' also has sections): its page template blocks still apply
        var charts = (tpl && (tpl.charts === 'image' || tpl.charts === 'none')) ? tpl.charts : 'native', blocks = o.blocks || (isJob ? null : tplBlocks(tpl, route));
        var snap = o.snapshot === false ? null : snapFor(model, { route: route, template: tpl ? { id: tpl.id, v: tpl.v || 1 } : null, grid: { v: 1, charts: charts, blocks: blocks || null } });
        var book = fromReportModel(model, { charts: charts, blocks: blocks });
        var r = build(book, { now: o.now, snapshot: snap, pageSize: o.pageSize });
        r.filename = stampName(model.title);
        r.snapshot = snap;
        r.warnings = (book.warnings || []).concat(r.warnings || []);
        r.mime = MIME;
        return r;
    }
    function exportPage(o) {
        o = o || {};
        var RM = G.WTS_reportModel;
        var model = o.model || (RM && typeof RM.page === 'function' ? RM.page({ charts: true, units: true, series: true }) : null);
        if (!model) return Promise.resolve({ ok: false, code: 'NO_MODEL', errors: ['no page model (the v51-xlsx host patch provides WTS_reportModel)'], warnings: [] });
        var route = o.route || (model.data && model.data.page) || model.route || '';
        var T = G.WTS_reportTpl, tpl = o.template || ((T && !T.NOT_BUILT && typeof T.pageTemplate === 'function') ? (function () { try { return T.pageTemplate(route); } catch (e) { return null; } })() : null);
        if (tpl && tpl.ok === false) tpl = null;
        return Promise.resolve(finish(model, o, route, tpl));
    }
    function exportJob(o) {
        o = o || {};
        var RM = G.WTS_reportModel;
        var tpl = o.template, id = typeof tpl === 'string' ? tpl : (tpl && tpl.id);
        var model = o.model || (RM && typeof RM.job === 'function' ? RM.job({ template: tpl }) : null);
        if (!model || model.empty) return Promise.resolve({ ok: false, code: model ? 'EMPTY' : 'NO_MODEL', errors: ['nothing captured for this template yet'], warnings: [] });
        var tObj = (tpl && typeof tpl === 'object') ? tpl : (model.template ? { id: model.template.id, v: 1 } : (id ? { id: id } : null));
        var r = finish(model, o, 'template:' + ((model.template && model.template.id) || id || ''), tObj);
        if (r.ok && o.save !== false && RM && typeof RM.save === 'function') return Promise.resolve(RM.save(r)).then(function () { return r; });
        return Promise.resolve(r);
    }

    G.WTS_xlsx = {
        VERSION: '1.0.0', MIME: MIME, LIMITS: LIMITS, PRISM_AXES: PRISM_AXES, SERIES_EXCLUDE: SERIES_EXCLUDE, GRID: GRID, STYLES_XML: STYLES,
        build: build, fromReportModel: fromReportModel, grid: grid, read: read, exportPage: exportPage, exportJob: exportJob,
        snapshotRows: snapshotRows, readSnapshot: readSnapshot, colName: colName, decimate: decimate, sheetName: sheetName, seriesExcluded: seriesExcluded,
        _numStyle: numStyle, _chartXml: chartXml
    };
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_xlsx'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var X = G.WTS_xlsx;
    if (!X || X.NOT_BUILT || typeof X.colName !== 'function') return;
    if ((X.colName(16384) !== 'XFD' || X.decimate(new Array(12000)).length !== 4001) && typeof console !== 'undefined') console.warn('[WTS_xlsx] self-test: column letters / decimation');
})();
