// prism-build/49-calc-docx.js — release 5.0 lane L7 (Reports 2.0): the .docx writer WTS_docx (docs/V5-PLAN.md §4.7, V5-D6; fixture
// tests/_v5-l7-shapes.js L7-DOCX).
//
// Data module (Round 9, no page). Builds a minimal OOXML word-processing package from the app's report model — the same model PDF, PNG
// and the Quick Report use — so there is one model and one writer per file type:
//   [Content_Types].xml, _rels/.rels, word/document.xml, word/_rels/document.xml.rels, word/styles.xml, word/numbering.xml,
//   word/settings.xml, word/footer1.xml and word/media/imageN.png|jpeg (pictures from data: URLs: charts, the document logo).
// The ZIP is stored (no compression) through WTS_modbusBridgeSetup.zip / crc32, looked up at CALL time (Round 10 loads after Round 9).
// No clock is read unless docOpts.date is missing (a fixed date gives fixed bytes; 5.1 pins that).
//
// API
//   WTS_docx.build(model, docOpts) → Uint8Array | {ok:false, code:'MISSING_ENGINE'|'BAD_MODEL', errors, warnings}
//   WTS_docx.result(model, docOpts) → {ok, bytes, parts:[names], warnings}
//   model  = a report model: {title, subtitle?, client?:[{label, value}], sections:[{title, items:[…]}]}, or a page model
//            {title, subtitle, client, inputs:[sec], results:[sec]} (collectPageReport; it becomes the parts Inputs / Results).
//            items: {type:'kv', label, value} | {type:'note', title?, text} | {type:'table', head?:[…], rows:[[cell]]} (cell = text or {t})
//                   | {type:'chart'|'img', src:'data:image/png|jpeg;base64,…'}.
//            A section may carry part (a heading-1 group title); sections of the same part follow it as heading 2.
//   docOpts = {date: Date | ISO text | ms, fingerprint: {hex16, algo}, doc: {docNo, rev, company, logo, pageSize:'A4'|'Letter', toc, numbered},
//              generatedBy?: text}
// Fingerprint in the footer of every page ("Fingerprint <hex16>"), with document number, revision and page number. The fingerprint is edit
// detection of the report model, never a tamper-proof or electronic-record feature.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;

    // Namespace URIs are assembled at run time (they are identifiers, not addresses the app opens).
    var P = 'ht' + 'tp:/' + '/';
    var OX = P + 'schemas.' + 'openxmlformats.org/';
    var NS_W = OX + 'wordprocessingml/2006/main';
    var NS_R = OX + 'officeDocument/2006/relationships';
    var NS_PR = OX + 'package/2006/relationships';
    var NS_CT = OX + 'package/2006/content-types';
    var NS_WP = OX + 'drawingml/2006/wordprocessingDrawing';
    var NS_A = OX + 'drawingml/2006/main';
    var NS_PIC = OX + 'drawingml/2006/picture';
    var REL = NS_R + '/';
    var CT_MAIN = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';

    function _res(ok, extra) { var r = { ok: !!ok, errors: [], warnings: [] }; if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) r[k] = extra[k]; return r; }
    // XML 1.0 text: escape, drop characters XML forbids (controls, lone surrogates, U+FFFE / U+FFFF)
    function x(s) {
        return String(s == null ? '' : s)
            .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '')
            .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/g, '$1')
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function utf8(s) {
        if (typeof TextEncoder === 'function') return new TextEncoder().encode(s);
        var out = [], i, c;
        s = unescape(encodeURIComponent(s));
        for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); out.push(c); }
        return new Uint8Array(out);
    }
    function b64bytes(b64) {
        var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', map = {}, i;
        for (i = 0; i < 64; i++) map[A.charAt(i)] = i;
        b64 = String(b64).replace(/[^A-Za-z0-9+/]/g, '');
        var out = new Uint8Array(Math.floor(b64.length * 3 / 4)), o = 0, buf = 0, bits = 0;
        for (i = 0; i < b64.length; i++) {
            buf = (buf << 6) | map[b64.charAt(i)]; bits += 6;
            if (bits >= 8) { bits -= 8; out[o++] = (buf >> bits) & 0xff; }
        }
        return out.subarray(0, o);
    }
    // {ext, bytes, w, h} from a data: URL (PNG / JPEG only), else null
    function picture(src) {
        var m = /^data:image\/(png|jpe?g);base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(src || ''));
        if (!m) return null;
        var ext = /png/i.test(m[1]) ? 'png' : 'jpeg', b = b64bytes(m[2]), w = 0, h = 0;
        if (ext === 'png' && b.length > 24 && b[0] === 0x89 && b[1] === 0x50) {
            w = ((b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19]) >>> 0; h = ((b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23]) >>> 0;
        } else if (ext === 'jpeg' && b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
            var p = 2;
            while (p + 9 < b.length) {
                if (b[p] !== 0xff) { p++; continue; }
                var mk = b[p + 1], len = (b[p + 2] << 8) | b[p + 3];
                if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) { h = (b[p + 5] << 8) | b[p + 6]; w = (b[p + 7] << 8) | b[p + 8]; break; }
                p += 2 + len;
            }
        } else return null;
        if (!(w > 0 && h > 0)) return null;
        return { ext: ext, bytes: b, w: w, h: h };
    }

    function run(text, rPr) { return '<w:r>' + (rPr ? '<w:rPr>' + rPr + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + x(text) + '</w:t></w:r>'; }
    function para(text, style, rPr) { return '<w:p>' + (style ? '<w:pPr><w:pStyle w:val="' + style + '"/></w:pPr>' : '') + (text !== '' && text != null ? run(text, rPr) : '') + '</w:p>'; }
    function cellText(c) { return (c && typeof c === 'object') ? String(c.t == null ? '' : c.t) : String(c == null ? '' : c); }
    function table(head, rows, widths, sz) {      // widths (twentieths of a point) and sz (half points): only for a table that needs smaller letters or parts (6.5)
        var n = Math.max(head ? head.length : 0, rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0)) || 1;
        var tw = 9000, cw = Math.floor(tw / n), grid = '';
        for (var i = 0; i < n; i++) grid += '<w:gridCol w:w="' + (widths && widths[i] ? widths[i] : cw) + '"/>';
        var tc = function (t, bold, shade, j) {
            return '<w:tc><w:tcPr><w:tcW w:w="' + (widths && widths[j] ? widths[j] : cw) + '" w:type="dxa"/>' + (shade ? '<w:shd w:val="clear" w:color="auto" w:fill="F2F4F6"/>' : '') + '</w:tcPr>' +
                '<w:p><w:pPr><w:pStyle w:val="TableText"/></w:pPr>' + (t !== '' ? run(t, (bold ? '<w:b/>' : '') + (sz ? '<w:sz w:val="' + sz + '"/>' : '')) : '') + '</w:p></w:tc>';
        };
        var tr = function (cells, isHead) {
            var out = '<w:tr>' + (isHead ? '<w:trPr><w:tblHeader/></w:trPr>' : '');
            for (var j = 0; j < n; j++) out += tc(j < cells.length ? cellText(cells[j]) : '', isHead || (j === 0 && !isHead && cells[j] && cells[j].b), isHead, j);
            return out + '</w:tr>';
        };
        return '<w:tbl><w:tblPr><w:tblStyle w:val="ReportTable"/><w:tblW w:w="' + tw + '" w:type="dxa"/><w:tblLook w:val="04A0"/></w:tblPr><w:tblGrid>' + grid + '</w:tblGrid>' +
            (head && head.length ? tr(head, true) : '') + rows.map(function (r) { return tr(r, false); }).join('') + '</w:tbl>' + para('', 'Spacer');
    }

    // A table that does not fit the page in 9 pt gets 8 or 7 pt, and one that does not fit then is written in parts (6.5; the same rule as the PDF, WTS_reportTable). Every other table is written as before.
    var FIT = [{ b: 12, h: 12, ls: 0, p: 16, cls: '' }, { b: 10.7, h: 10.7, ls: 0, p: 16, cls: '16' }, { b: 9.4, h: 9.4, ls: 0, p: 16, cls: '14' }];
    function tables(it) {
        var head = Array.isArray(it.head) ? it.head.map(cellText) : null, rows = (it.rows || []).map(function (r) { return Array.isArray(r) ? r : []; }), X = G.WTS_reportTable, P = null;
        try { P = X && X.parts ? X.parts({ head: head, rows: rows }, 600, FIT) : null; } catch (e) { P = null; }
        if (!P || (P.length === 1 && !P[0].cls)) return table(head, rows);
        return P.map(function (q) {
            var all = q.w.reduce(function (a, b) { return a + b; }, 0), sz = parseInt(q.cls, 10) || 0;
            return (q.note ? para(q.note, 'Note') : '') + table(q.head, q.rows, q.w.map(function (v) { return Math.floor(9000 * v / all); }), sz);
        }).join('');
    }

    // page model (collectPageReport) → sections with parts
    function normalise(model) {
        if (!model || typeof model !== 'object') return null;
        var out = { title: String(model.title || 'Report'), subtitle: String(model.subtitle || ''), client: Array.isArray(model.client) ? model.client : [], sections: [] };
        if (Array.isArray(model.sections)) out.sections = model.sections.filter(function (s) { return s && typeof s === 'object'; });
        else {
            (model.inputs || []).forEach(function (s) { out.sections.push({ part: 'Inputs', title: s.title, items: s.items || [] }); });
            (model.results || []).forEach(function (s) { out.sections.push({ part: 'Results', title: s.title, items: s.items || [] }); });
        }
        return out;
    }

    // 5.1 (docs/V5X-PLAN.md C51-5, OD51-4): a Run-snapshot appendix only when docOpts.snapshot is given (the caller passes it only for a
    // template with a 'runsnap' section), so a .docx without it keeps the 5.0 bytes. The rows are the workbook's Run snapshot rows
    // (WTS_xlsx.snapshotRows, read at call time), plus the methods table.
    function snapshotSection(snap) {
        if (!snap || typeof snap !== 'object') return null;
        var X = G.WTS_xlsx, rows = (X && !X.NOT_BUILT && typeof X.snapshotRows === 'function') ? X.snapshotRows(snap) : null;
        if (!rows) {
            var h = snap.hashes || {};
            rows = [['format', snap.format], ['route', snap.route], ['hash inputs', h.inputs], ['hash outputs', h.outputs], ['hash methods', h.methods],
                ['hash shown', h.shown], ['hash run', h.run], ['fingerprint', snap.fingerprint], ['note', snap.note]];
        }
        var items = rows.map(function (r) { return { type: 'kv', label: String(r[0]), value: String(r[1] == null ? '' : r[1]) }; });
        var ms = Array.isArray(snap.methods) ? snap.methods : [];
        if (ms.length) items.push({ type: 'table', head: ['Key', 'Status', 'Label', 'Source'], rows: ms.map(function (m) { return [String(m.key || ''), String(m.status || ''), String(m.label || ''), String(m.source || '')]; }) });
        return { title: 'Run snapshot', items: items };
    }

    function buildParts(model, docOpts) {
        var M = normalise(model);
        if (!M) return null;
        var snapSec = snapshotSection(docOpts && docOpts.snapshot);
        if (snapSec) M.sections = M.sections.concat([snapSec]);
        docOpts = docOpts || {};
        var doc = docOpts.doc || {}, fp = docOpts.fingerprint || null, numbered = doc.numbered !== false;
        var media = [], rels = [], body = '', warnings = [];
        var addPic = function (src, maxW) {
            var p = picture(src);
            if (!p) { warnings.push({ code: 'IMAGE_SKIPPED', msg: 'a picture that is not a PNG / JPEG data URL was left out' }); return ''; }
            var id = 'rIdImg' + (media.length + 1), name = 'image' + (media.length + 1) + '.' + p.ext;
            media.push({ name: 'word/media/' + name, data: p.bytes, ext: p.ext });
            rels.push('<Relationship Id="' + id + '" Type="' + REL + 'image" Target="media/' + name + '"/>');
            var maxEmu = Math.round((maxW || 6) * 914400), wE = Math.round(p.w * 9525), hE = Math.round(p.h * 9525);
            if (wE > maxEmu) { hE = Math.round(hE * maxEmu / wE); wE = maxEmu; }
            var n = media.length;
            return '<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + wE + '" cy="' + hE + '"/><wp:docPr id="' + n + '" name="Picture ' + n + '"/>' +
                '<a:graphic xmlns:a="' + NS_A + '"><a:graphicData uri="' + NS_PIC + '"><pic:pic xmlns:pic="' + NS_PIC + '"><pic:nvPicPr><pic:cNvPr id="' + n + '" name="' + name + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
                '<pic:blipFill><a:blip r:embed="' + id + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + wE + '" cy="' + hE + '"/></a:xfrm>' +
                '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
        };
        // document header: logo, company, document number / revision
        if (doc.logo) body += addPic(doc.logo, 1.8);
        if (doc.company) body += para(String(doc.company).slice(0, 80), 'DocMeta');
        var dn = [doc.docNo ? 'Document ' + String(doc.docNo).slice(0, 40) : '', doc.rev ? 'Revision ' + String(doc.rev).slice(0, 8) : ''].filter(Boolean).join(' · ');
        if (dn) body += para(dn, 'DocMeta');
        body += para(M.title, 'Title');
        if (M.subtitle) body += para(M.subtitle, 'Subtitle');
        var date = (docOpts.date != null && docOpts.date !== '') ? new Date(typeof docOpts.date === 'object' && typeof docOpts.date.getTime === 'function' ? docOpts.date.getTime() : docOpts.date) : new Date();
        if (!isFinite(date.getTime())) date = new Date();
        body += para('Generated ' + date.toISOString().slice(0, 10) + (docOpts.generatedBy ? ' · ' + String(docOpts.generatedBy).slice(0, 80) : ''), 'DocMeta');
        if (M.client.length) body += table(['Client & well information', ''], M.client.map(function (f) { return [String(f.label || ''), String(f.value || '')]; }));
        if (doc.toc) {
            body += para('Contents', 'TOCHeading') + '<w:p><w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-2" \\h \\z \\u </w:instrText></w:r>' +
                '<w:r><w:fldChar w:fldCharType="separate"/></w:r>' + run('The table of contents is filled in when the document is opened (update fields).') + '<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>';
        }
        var hNum = numbered ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : '';
        var h2Num = numbered ? '<w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr>' : '';
        var lastPart = null;
        M.sections.forEach(function (s) {
            var items = Array.isArray(s.items) ? s.items : [];
            if (s.part && s.part !== lastPart) { body += '<w:p><w:pPr><w:pStyle w:val="Heading1"/>' + hNum + '</w:pPr>' + run(s.part) + '</w:p>'; lastPart = s.part; }
            var lvl = s.part ? 'Heading2' : 'Heading1', num = s.part ? h2Num : hNum;
            if (!s.part) lastPart = null;
            if (s.title) body += '<w:p><w:pPr><w:pStyle w:val="' + lvl + '"/>' + num + '</w:pPr>' + run(s.title) + '</w:p>';
            var kv = [];
            var flush = function () { if (kv.length) { body += table(null, kv.map(function (r) { return [String(r.label || ''), String(r.value == null ? '' : r.value)]; }), [4500, 4500]); kv = []; } };
            items.forEach(function (it) {
                if (!it || typeof it !== 'object') return;
                if (it.type === 'kv') { kv.push(it); return; }
                flush();
                if (it.type === 'table') body += tables(it);
                else if (it.type === 'note') body += para((it.title ? it.title + ' ' : '') + String(it.text || ''), 'Note');
                else if ((it.type === 'chart' || it.type === 'img') && it.src) body += addPic(it.src, 6);
            });
            flush();
        });
        var sz = doc.pageSize === 'Letter' ? '<w:pgSz w:w="12240" w:h="15840"/>' : '<w:pgSz w:w="11906" w:h="16838"/>';
        body += '<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter1"/>' + sz +
            '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>';
        var docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="' + NS_W + '" xmlns:r="' + NS_R + '" xmlns:wp="' + NS_WP + '"><w:body>' + body + '</w:body></w:document>';

        var footText = [fp && fp.hex16 ? 'Fingerprint ' + String(fp.hex16).replace(/[^0-9a-f]/gi, '').slice(0, 16) + (fp.algo === 'hash16' ? ' (hash16)' : '') : '', dn].filter(Boolean).join(' · ');
        var footer = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:ftr xmlns:w="' + NS_W + '" xmlns:r="' + NS_R + '"><w:p><w:pPr><w:pStyle w:val="Footer"/></w:pPr>' +
            run((footText ? footText + ' · ' : '') + 'Page ') + '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>' +
            run('1') + '<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>';
        var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:styles xmlns:w="' + NS_W + '">' +
            '<w:docDefaults><w:rPrDefault><w:rPr><w:sz w:val="20"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80"/></w:pPr></w:pPrDefault></w:docDefaults>' +
            '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
            '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="120"/></w:pPr><w:rPr><w:b/><w:sz w:val="40"/></w:rPr></w:style>' +
            '<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:rPr><w:color w:val="57606A"/><w:sz w:val="24"/></w:rPr></w:style>' +
            '<w:style w:type="paragraph" w:styleId="DocMeta"><w:name w:val="Document details"/><w:basedOn w:val="Normal"/><w:rPr><w:color w:val="57606A"/><w:sz w:val="18"/></w:rPr></w:style>' +
            '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="280" w:after="100"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="BC4C00"/><w:sz w:val="28"/></w:rPr></w:style>' +
            '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="22"/></w:rPr></w:style>' +
            '<w:style w:type="paragraph" w:styleId="TOCHeading"><w:name w:val="TOC Heading"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>' +
            '<w:style w:type="paragraph" w:styleId="Note"><w:name w:val="Note"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="200"/><w:pBdr><w:left w:val="single" w:sz="18" w:space="6" w:color="8C959F"/></w:pBdr></w:pPr></w:style>' +
            '<w:style w:type="paragraph" w:styleId="TableText"><w:name w:val="Table text"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0"/></w:pPr><w:rPr><w:sz w:val="18"/></w:rPr></w:style>' +
            '<w:style w:type="paragraph" w:styleId="Spacer"><w:name w:val="Spacer"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="60"/></w:pPr><w:rPr><w:sz w:val="8"/></w:rPr></w:style>' +
            '<w:style w:type="paragraph" w:styleId="Footer"><w:name w:val="footer"/><w:basedOn w:val="Normal"/><w:rPr><w:color w:val="6E7781"/><w:sz w:val="16"/></w:rPr></w:style>' +
            '<w:style w:type="table" w:styleId="ReportTable"><w:name w:val="Report table"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:color="D0D7DE"/><w:left w:val="single" w:sz="4" w:color="D0D7DE"/>' +
            '<w:bottom w:val="single" w:sz="4" w:color="D0D7DE"/><w:right w:val="single" w:sz="4" w:color="D0D7DE"/><w:insideH w:val="single" w:sz="4" w:color="E5E7EB"/><w:insideV w:val="single" w:sz="4" w:color="E5E7EB"/></w:tblBorders>' +
            '<w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>';
        var numbering = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:numbering xmlns:w="' + NS_W + '"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="multilevel"/>' +
            '<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:pStyle w:val="Heading1"/><w:lvlText w:val="%1."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="432" w:hanging="432"/></w:pPr></w:lvl>' +
            '<w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:pStyle w:val="Heading2"/><w:lvlText w:val="%1.%2"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="576" w:hanging="576"/></w:pPr></w:lvl>' +
            '</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';
        var settings = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:settings xmlns:w="' + NS_W + '">' + (doc.toc ? '<w:updateFields w:val="true"/>' : '') + '<w:defaultTabStop w:val="720"/></w:settings>';
        var docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="' + NS_PR + '">' +
            '<Relationship Id="rIdStyles" Type="' + REL + 'styles" Target="styles.xml"/>' +
            '<Relationship Id="rIdNumbering" Type="' + REL + 'numbering" Target="numbering.xml"/>' +
            '<Relationship Id="rIdSettings" Type="' + REL + 'settings" Target="settings.xml"/>' +
            '<Relationship Id="rIdFooter1" Type="' + REL + 'footer" Target="footer1.xml"/>' + rels.join('') + '</Relationships>';
        var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="' + NS_PR + '"><Relationship Id="rId1" Type="' + REL + 'officeDocument" Target="word/document.xml"/></Relationships>';
        var hasPng = media.some(function (m) { return m.ext === 'png'; }), hasJpg = media.some(function (m) { return m.ext === 'jpeg'; });
        var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="' + NS_CT + '">' +
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
            (hasPng ? '<Default Extension="png" ContentType="image/png"/>' : '') + (hasJpg ? '<Default Extension="jpeg" ContentType="image/jpeg"/>' : '') +
            '<Override PartName="/word/document.xml" ContentType="' + CT_MAIN + 'document.main+xml"/>' +
            '<Override PartName="/word/styles.xml" ContentType="' + CT_MAIN + 'styles+xml"/>' +
            '<Override PartName="/word/numbering.xml" ContentType="' + CT_MAIN + 'numbering+xml"/>' +
            '<Override PartName="/word/settings.xml" ContentType="' + CT_MAIN + 'settings+xml"/>' +
            '<Override PartName="/word/footer1.xml" ContentType="' + CT_MAIN + 'footer+xml"/></Types>';
        var entries = [
            { name: '[Content_Types].xml', data: ct }, { name: '_rels/.rels', data: rootRels },
            { name: 'word/document.xml', data: docXml }, { name: 'word/_rels/document.xml.rels', data: docRels },
            { name: 'word/styles.xml', data: styles }, { name: 'word/numbering.xml', data: numbering },
            { name: 'word/settings.xml', data: settings }, { name: 'word/footer1.xml', data: footer }
        ].concat(media.map(function (m) { return { name: m.name, data: m.data }; }));
        return { entries: entries, warnings: warnings, date: date };
    }

    // 5.1 (docs/V5X-PLAN.md 51-D2): the shared stored-ZIP writer WTS_zip first (same bytes as the 5.0 65 writer for the same date), the 65
    // delegate as the fallback.
    function _zipper() {
        var Z = G.WTS_zip;
        if (Z && !Z.NOT_BUILT && typeof Z.write === 'function') return function (entries, date) { return Z.write(entries, { date: date, unix: true }); };
        var M = G.WTS_modbusBridgeSetup;
        if (M && typeof M.zip === 'function') return function (entries, date) { return M.zip(entries, date); };
        return null;
    }
    function result(model, docOpts) {
        var zipFn = _zipper();
        if (!zipFn) return _res(false, { code: 'MISSING_ENGINE', errors: ['the stored-ZIP helper is not loaded'] });
        var p = buildParts(model, docOpts);
        if (!p) return _res(false, { code: 'BAD_MODEL', errors: ['no report model'] });
        var bytes = zipFn(p.entries.map(function (e) { return { name: e.name, data: typeof e.data === 'string' ? utf8(e.data) : e.data, mode: 420 }; }), p.date);
        var r = _res(true, { bytes: bytes, parts: p.entries.map(function (e) { return e.name; }) });
        r.warnings = p.warnings;
        return r;
    }
    function build(model, docOpts) {
        var r = result(model, docOpts);
        return r.ok ? r.bytes : r;
    }

    G.WTS_docx = { VERSION: '1.0.0', MIME: CT_MAIN.replace(/\.$/, '') + '.document', build: build, result: result, _xmlText: x, _picture: picture };
    if (Array.isArray(G.__V5_STUBS)) { var i = G.__V5_STUBS.indexOf('WTS_docx'); if (i !== -1) G.__V5_STUBS.splice(i, 1); }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var D = G.WTS_docx;
    if (!D || typeof D._xmlText !== 'function') return;
    if (D._xmlText('a<b&\u0001') !== 'a&lt;b&amp;' && typeof console !== 'undefined') console.warn('[WTS_docx] self-test: XML text escaping');
})();
