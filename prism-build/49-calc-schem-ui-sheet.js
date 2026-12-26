// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 page module — Well Schematic Builder: sheet view and export menu (schem-ui-sheet)
// docs/WELL-SCHEMATIC-PLAN.md sections 9, 10, 15 (P4) and 17.3 (release 6.0).
//
// PURPOSE
//   Two modules of the page host: WTS_schem_ext.sheet (the Sheet view: settings, title block, revisions, the sheets themselves, read only) and
//   WTS_schem_ext.sheetfile (the export entries of the File menu). They read the model through the page api and change it only through
//   WTS_schem.op / rev and api.commit, one undo step each. Everything drawn comes from WTS_schem_sheet, every file from WTS_schem_io.
//
// WHERE A SETTING LIVES
//   Everything is M.sheet: paper, orientation, the parts, which drawing (views: 'simple' | 'true' | 'both', '' = the view the model is in; the report of
//   the page shows the same) and the survey table (survey).
//
// PUBLIC API
//   WTS_schem_ext.sheet      + exportAs(kind, api) → bool      kind: pdf | print | png | drawing | copy | workbook | csv | file | open — the
//     one entry for the menu, the view's buttons and a typed command ("export pdf", "print"); it must be called inside the press or key
//     event (the print window and the clipboard ask for it). options(api) → what the sheet engine is given
//     While a comparison of two revisions is shown (Revisions, Show; WTS_schem_compare, release 6.1), Save PDF, Print and PNG of this view save the comparison;
//     a menu of the header on another tab and a typed command always save the drawing sheets
//   Both modules step aside (no tab, no menu entries) while WTS_schem.FEATURES.sheet is false (plan D12); this file switches it on.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var X = G.WTS_schem_ext = G.WTS_schem_ext || {};
    if (G.WTS_schem && G.WTS_schem.FEATURES) G.WTS_schem.FEATURES.sheet = true;
    function _on() { var S = G.WTS_schem; return !!(S && S.FEATURES && S.FEATURES.sheet === true && G.WTS_schem_sheet && G.WTS_schem_io); }

    // draft: the revision being filled in (kept over every repaint), seen: the model it belongs to; note: the last export message, shown
    // again beside the button that was pressed (at: 'bar' or a sheet number)
    // session only: the zoom of the preview, the last build (for the same model and settings), a running export
    var V = { zoom: 'page', page: 1, sig: null, M: null, R: null, busy: false, names: true, draft: {}, seen: null, note: null, at: null, cmp: null, cmpSel: {}, cmpR: null };
    // cmp: the comparison that is shown {from, to} or null; cmpSel: what its two lists say (kept over every repaint); cmpR: its last build
    var PART_NAMES = [['rows', 'String tally'], ['casing', 'Casing programme'], ['lines', 'Lines and cables'], ['rock', 'Formations and rock'], ['notes', 'Notes'], ['checks', 'Open checks']];
    var DOC = [['title', 'Title', 80], ['no', 'Drawing number', 40], ['status', 'Status', 40], ['by', 'Drawn by', 40], ['chk', 'Checked by', 40], ['app', 'Approved by', 40]];

    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _S() { return G.WTS_schem; }
    function _drawn(M) { return !!(M && ((M.strings && M.strings.length) || M.openHole)); }
    function _views(M) { var v = M && M.sheet ? M.sheet.views : ''; return /^(simple|true|both)$/.test(v) ? v : (M && M.view && M.view.mode === 'true' ? 'true' : 'simple'); }
    function _survey(M) { return M.sheet.survey !== false; }
    function _setKept(api, k, v, label) { var p = {}; p[k] = v; return api.commit(_S().op.setSheet(api.M(), p), label); }
    function _today() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
    // Client & Well Info, read only, through the host's own readers (they are in scope of this file in the app; absent in a bare engine test)
    function _client() {
        var c = {}, out = {};
        try { c = (typeof getClientInfo === 'function') ? (getClientInfo() || {}) : {}; } catch (e) { c = {}; }                 // eslint-disable-line no-undef
        ['well', 'field', 'operator', 'client', 'rig', 'country', 'company'].forEach(function (k) { if (typeof c[k] === 'string' && c[k].trim()) out[k] = c[k].trim(); });
        try { out.logo = (typeof reportClientLogo === 'function') ? reportClientLogo(c) : ''; } catch (e2) { out.logo = ''; }      // eslint-disable-line no-undef
        return out;
    }
    function options(api) { var M = api.M(); return { views: _views(M), survey: _survey(M), client: _client(), date: _today(), fmt: api.fmt, uid: 'wsbs-' }; }
    function _build(api) {
        var M = api.M(), o = options(api), sig = JSON.stringify([o.views, o.survey, o.client, o.date, api.fmt.metric(), api.fmt.dc()]);
        if (V.R && V.M === M && V.sig === sig) return V.R;
        var R; try { R = G.WTS_schem_sheet.build(M, api.ctx(), o); } catch (e) { if (typeof console !== 'undefined' && console.error) console.error('[schem sheet]', e); R = { ok: false, text: 'The sheet could not be drawn. The stored schematic is unchanged.' }; }
        V.R = R; V.M = M; V.sig = sig;
        return R;
    }
    function _name(api, kind, ext, n) { var M = api.M(), r = M.revs[M.revs.length - 1]; return G.WTS_schem_io.fileName(kind, ext, { well: _client().well || M.doc.title, rev: r ? r.rev + (G.WTS_schem_sheet.changes(M, _client()).n ? '-changed' : '') : '', n: n }); }

    // ── the comparison of two revisions (release 6.1) ───────────────────────────────────────────────────────────
    function _canCompare() { return !!(G.WTS_schem_compare && G.WTS_schem_sheet.parts); }
    function _cmpSel(M) {
        var L = G.WTS_schem_compare.choices(M), kept = L.filter(function (r) { return r.copy; }), from = V.cmpSel['cmp-from'], to = V.cmpSel['cmp-to'], has = function (v) { return L.some(function (r) { return r.rev === v; }); };
        return { from: has(from) ? from : ((kept[kept.length - 1] || L[L.length - 1] || {}).rev || ''), to: has(to) ? to : '' };
    }
    function _buildCmp(api) {
        var M = api.M(), o = options(api), sig = JSON.stringify([V.cmp, o.views, o.client, o.date, api.fmt.metric(), api.fmt.dc()]), Q = V.cmpR;
        if (Q && Q.M === M && Q.sig === sig) return Q.R;
        var R; try { R = G.WTS_schem_compare.sheet(M, Object.assign(o, { from: V.cmp.from, to: V.cmp.to, uid: 'wsbc-' })); } catch (e) { if (typeof console !== 'undefined' && console.error) console.error('[schem compare]', e); R = { ok: false, text: 'The comparison could not be drawn. The stored schematic is unchanged.' }; }
        V.cmpR = { M: M, sig: sig, R: R };
        return R;
    }
    function _cmpHtml(api) {
        var ui = api.ui, L = G.WTS_schem_compare.choices(api.M()).slice().reverse(), opt = L.map(function (r) { return [r.rev, r.rev + (r.date ? ', ' + r.date : '') + (r.copy ? '' : ' (no copy kept)')]; });
        return '<div class="wsh-bar">' + _select(ui, 'Compare revision', 'cmp-from', opt, '') + _select(ui, 'with', 'cmp-to', [['', 'the drawing now']].concat(opt), '') + '<span class="wsb-grp">' + ui.btn('Show', 'sh-compare', { aria: 'Show the comparison', title: 'Before and after side by side with a numbered list of the changes' }) + '</span><span class="wsh-say" data-at="cmp"></span></div>';
    }
    function _cmpList(api, R) {
        var ui = api.ui, F = api.fmt, D = R && R.ok ? R.diff : null, li = function (i, k) { return '<li value="' + (k + 1) + '">' + ui.esc(G.WTS_schem_sheet.changeText(i, F)) + '</li>'; };
        if (!D) return '';
        return '<div class="wsb-cap">' + ui.esc(G.WTS_schem_compare.title(D) + ': ' + (D.n ? F.fmt(D.n, 0, 0) + (D.n === 1 ? ' change.' : ' changes.') : 'no change.') + (D.say.length ? ' ' + D.say.join(' ') : '')) + '</div>' +
            (D.n ? '<ol class="wsh-c">' + D.items.slice(0, 12).map(li).join('') + '</ol>' : '') + (D.items.length > 12 ? '<details class="wsh-more"><summary>Show all: ' + F.fmt(D.items.length - 12, 0, 0) + ' more</summary><ol class="wsh-c">' + D.items.slice(12).map(function (i, k) { return li(i, k + 12); }).join('') + '</ol></details>' : '');
    }

    // ── exports ─────────────────────────────────────────────────────────────────────────────────────────────
    var ACC = { pdf: [{ description: 'PDF document', accept: { 'application/pdf': ['.pdf'] } }], png: [{ description: 'PNG picture', accept: { 'image/png': ['.png'] } }], zip: [{ description: 'ZIP file', accept: { 'application/zip': ['.zip'] } }],
        xlsx: [{ description: 'Workbook', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }], csv: [{ description: 'CSV file', accept: { 'text/csv': ['.csv'] } }], json: [{ description: 'Schematic file', accept: { 'application/json': ['.json'] } }] };
    function _bytes(blob) { return (typeof blob.arrayBuffer === 'function') ? blob.arrayBuffer().then(function (b) { return new Uint8Array(b); }) : new Promise(function (ok, no) { var r = new G.FileReader(); r.onload = function () { ok(new Uint8Array(r.result)); }; r.onerror = function () { no(new Error('The picture could not be read.')); }; r.readAsArrayBuffer(blob); }); }
    // one after the other: a phone holds one large canvas at a time
    function _each(list, fn) { var out = []; return list.reduce(function (p, x, i) { return p.then(function () { return fn(x, i); }).then(function (v) { out.push(v); }); }, Promise.resolve()).then(function () { return out; }); }
    // a message of an export: in the status line of the page; while it runs, or when it fails, beside the button pressed too
    function _say(api, at, text, kind) { V.note = at == null || kind === 'ok' ? null : { at: String(at), text: text, kind: kind }; _notes(); api.flash(text, kind); }
    function _notes() {
        var root = X.sheet._root, N = V.note;
        if (!root || !root.querySelectorAll) return;
        Array.prototype.forEach.call(root.querySelectorAll('.wsh-say'), function (e) {
            var on = N && e.getAttribute('data-at') === N.at, t = on ? N.text : '';
            if (e.textContent !== t) e.textContent = t;
            e.style.color = on && N.kind === 'error' ? 'var(--red)' : (on && N.kind === 'ok' ? 'var(--green)' : 'var(--text2)');
        });
    }
    function _go(api, at, what, fn) {
        if (V.busy) { _say(api, at, 'The last export is still being made.', 'info'); return false; }
        V.busy = true;
        _say(api, at, what + '\u2026', 'info');
        api.busy(function () {
            var p; try { p = Promise.resolve(fn()); } catch (e) { p = Promise.reject(e); }
            return p.then(function (t) { V.busy = false; _say(api, at, t || 'Nothing was saved.', t ? 'ok' : 'info'); }, function (e) { V.busy = false; _say(api, at, (e && e.message) || 'The export could not be made.', 'error'); });
        });
        return true;
    }
    function _saved(p, name) { return p.then(function (ok) { return ok ? 'Saved as ' + name + '.' : ''; }); }
    // the drawing alone, white, as the model shows it on screen (Simple or True), with or without the names
    function _picture(api, w) {
        var M = api.M(), D = G.WTS_schem_draw, o = { theme: 'paper', width: w, height: Math.round(w * 1.45), zoom: 1, fmt: api.fmt, uid: 'wsbp-', sel: [] };
        if (!V.names) o.labels = 'off';
        // a page shape, taller only for a well with more tools than a page can show legibly
        if (M.view.mode !== 'true') [1.45, 2.2, 3.3, 5, 8].some(function (k) { o.height = Math.round(w * k); return !G.WTS_schem_sheet.tooTight(M, api.ctx(), o); });
        var r = (M.view.mode === 'true' && typeof D.trueView === 'function') ? D.trueView(M, api.ctx(), o) : D.svg(M, api.ctx(), o);
        return { svg: M.view.mode === 'true' ? r.svg : G.WTS_schem_sheet.rulerBreaks(r, M, api.ctx(), o), w: r.width, h: r.height };
    }
    function _dataUrl(blob) { return new Promise(function (ok, no) { var r = new G.FileReader(); r.onload = function () { ok(String(r.result)); }; r.onerror = function () { no(new Error('The picture could not be read.')); }; r.readAsDataURL(blob); }); }
    function _print(api, R, name) {
        var html = G.WTS_schem_sheet.print(R, name), w = null, d = document;
        try { w = G.open('', '_blank', 'width=960,height=800'); } catch (e) { w = null; }
        if (w && w.document) {
            w.document.open(); w.document.write(html); w.document.close();
            try { w.focus(); (w.requestAnimationFrame || function (f) { f(); })(function () { w.print(); }); } catch (e2) { /* the window stays open: print from its menu */ }
            return;
        }
        var old = d.getElementById('wsb_print'); if (old) old.remove();              // the window was blocked: a hidden frame that carries its own document
        var f = d.createElement('iframe'); f.id = 'wsb_print'; f.setAttribute('aria-hidden', 'true'); f.setAttribute('title', 'Print'); f.style.cssText = 'position:absolute;left:-10000px;top:0;width:900px;height:1100px;border:0;visibility:hidden';
        f.onload = function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e3) { api.flash('Printing is not possible in this browser. Save the PDF instead.', 'error'); } };
        f.srcdoc = html; d.body.appendChild(f);
    }
    // the pictures of assembly records are in the project store, not in the schematic: how many it names, and how many of them are here
    function _pics(M) {
        var P = G.WTS_schem_shop && G.WTS_schem_shop.pics, ids = {}, n = 0, gone = 0;
        (Array.isArray(M && M.asm) ? M.asm : []).forEach(function (a) { (Array.isArray(a && a.pics) ? a.pics : []).forEach(function (p) { if (p && typeof p.id === 'string') ids[p.id] = 1; }); });
        Object.keys(ids).forEach(function (id) { n++; if (!P || !P.get(id)) gone++; });
        return { n: n, gone: gone };
    }
    function _picWord(api, n) { return n === 1 ? 'The picture of an assembly record is' : 'The ' + api.fmt.fmt(n, 0, 0) + ' pictures of the assembly records are'; }
    // the words of a sheet for the PDF; a sheet they cannot be read from is saved as the picture alone, the export never fails for them
    function _words(s) { try { return G.WTS_schem_io.textRuns(s.svg); } catch (e) { return null; } }
    function exportAs(kind, api, arg) {
        var IO = G.WTS_schem_io, SH = G.WTS_schem_sheet, M = api.M(), R, at = V.at, cmp = at != null && V.cmp;       // the buttons of the view save what the view shows
        // the name of a file: a comparison says which two states
        function nm(k, ext, n) { return cmp ? IO.fileName('comparison-' + cmp.from + '-to-' + (cmp.to === null ? 'now' : cmp.to), ext, { well: R && R.ok ? R.well : _client().well || M.doc.title, n: n }) : _name(api, k, ext, n); }
        V.at = null;
        if (!_on()) return false;
        if (kind === 'open') { _pick(api); return true; }
        if (!_drawn(M)) { api.flash('There is nothing to export yet: start a schematic first.', 'info'); return false; }
        if (kind === 'pdf' || kind === 'print' || kind === 'png') { R = cmp ? _buildCmp(api) : _build(api); if (!R.ok) { _say(api, at, R.text, 'error'); return false; } }
        if (kind === 'print') { if (G.isIOSApp === true) { if (cmp) V.at = at; return exportAs('pdf', api); } _print(api, R, nm('sheets', '')); return true; }
        var Blob = G.Blob, name;
        if (kind === 'pdf') return _go(api, at, R.N > 1 ? 'Making a PDF of ' + api.fmt.fmt(R.N, 0, 0) + ' sheets' : 'Making the PDF', function () {
            name = nm('sheets', '.pdf');
            return _each(R.sheets, function (s) { return SH.raster(s, { type: 'image/jpeg', quality: 0.92, dpi: 300, maxPx: 12e6 }).then(function (p) { return _bytes(p.blob).then(function (b) { return { jpeg: b, w: p.w, h: p.h, wPt: s.w_mm * 72 / 25.4, hPt: s.h_mm * 72 / 25.4, text: _words(s) }; }); }); })
                .then(function (pages) { return _saved(IO.save(new Blob([IO.pdf(pages, { title: name.replace(/\.pdf$/, '') })], { type: 'application/pdf' }), name, ACC.pdf), name); });
        });
        if (kind === 'png') return _go(api, at, 'Making the picture', function () {
            var one = (arg > 0 && R.sheets[arg - 1]) ? [R.sheets[arg - 1]] : R.sheets;
            return _each(one, function (s) { return SH.raster(s, { type: 'image/png', dpi: 220, maxPx: 12e6 }); }).then(function (ps) {
                if (ps.length === 1) { name = nm('sheet', '.png', R.N > 1 ? one[0].n : 0); return _saved(IO.save(ps[0].blob, name, ACC.png), name); }
                if (!G.WTS_zip) throw new Error('The sheets can only be saved one by one here: use the PNG button of each sheet.');
                return _each(ps, function (p) { return _bytes(p.blob); }).then(function (bs) {
                    name = nm('sheets', '.zip');
                    return _saved(IO.save(new Blob([G.WTS_zip.write(bs.map(function (b, i) { return { name: nm('sheet', '.png', i + 1), data: b }; }), {})], { type: 'application/zip' }), name, ACC.zip), name);
                });
            });
        });
        if (kind === 'drawing') return _go(api, at, 'Making the picture', function () { name = _name(api, 'drawing', '.png'); return SH.raster(_picture(api, 900), { type: 'image/png', scale: 2, maxPx: 12e6 }).then(function (p) { return _saved(IO.save(p.blob, name, ACC.png), name); }); });
        if (kind === 'copy') return _go(api, at, 'Copying the drawing', function () { return IO.copyPicture(function () { return SH.raster(_picture(api, 900), { type: 'image/png', scale: 2, maxPx: 12e6 }).then(function (p) { return p.blob; }); }).then(function (r) { if (!r.ok) throw new Error(r.text); return r.text; }); });
        if (kind === 'workbook') return _go(api, at, 'Making the workbook', function () {
            name = _name(api, 'tally', '.xlsx');
            return SH.raster(_picture(api, 760), { type: 'image/png', scale: 2, maxPx: 8e6 }).then(function (p) { return _dataUrl(p.blob).then(function (u) { return { png: u, w: p.w, h: p.h }; }); }, function () { return null; }).then(function (pic) {
                var r = IO.workbook(M, api.ctx(), { fmt: api.fmt, client: _client(), date: _today(), now: _today() + 'T00:00:00Z', picture: pic });
                if (!r.ok) throw new Error(r.text);
                return _saved(IO.save(new Blob([r.bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name, ACC.xlsx), name).then(function (t) { return t && !pic ? t + ' The drawing could not be put in it on this device.' : t; });
            });
        });
        if (kind === 'csv') return _go(api, at, 'Making the CSV file', function () { name = _name(api, 'tally', '.csv'); return _saved(IO.save(new Blob(['\ufeff' + IO.csv(M, api.ctx(), { fmt: api.fmt })], { type: 'text/csv;charset=utf-8' }), name, ACC.csv), name); });
        if (kind === 'file') return _go(api, at, 'Saving the schematic file', function () { name = _name(api, 'schematic', IO.EXT); return _saved(IO.save(new Blob([IO.toFile(M, { saved: _today() })], { type: 'application/json' }), name, ACC.json), name).then(function (t) { var p = _pics(M); return t && p.n ? t + ' ' + _picWord(api, p.n) + ' not in this file. Save the project to keep them together.' : t; }); });
        return false;
    }
    // open a schematic file: read, checked, and only then put in place of the schematic (one undo step)
    function _pick(api) {
        // the input sits in the page while the picker is open (as the project file's does), one at a time
        var d = document, h0 = X.sheet._root, host = h0 && h0.isConnected !== false ? h0 : d.body, i = d.createElement('input'), old = host.querySelector('input[data-wsh-file]');
        if (old) old.remove();
        i.type = 'file'; i.setAttribute('data-wsh-file', '1'); i.setAttribute('aria-label', 'Schematic file'); i.style.display = 'none'; host.appendChild(i); if (G.isIOSApp !== true) i.accept = '.json,application/json';
        i.onchange = function () { var f = i.files && i.files[0]; i.remove(); if (f) openFile(f, api); };
        i.click();
    }
    function openFile(f, api) {
        if (f.size > 8000000) { api.flash('The file is too large to be a schematic file.', 'error'); return; }
        var r = new G.FileReader();
        r.onerror = function () { api.flash('The file could not be read.', 'error'); };
        r.onload = function () { openText(String(r.result), api); };
        r.readAsText(f);
    }
    function openText(text, api) {
        var r = G.WTS_schem_io.fromFile(text);
        if (!r.ok) { api.flash(r.text + (r.errors.length > 1 ? ' (' + api.fmt.fmt(r.errors.length, 0, 0) + ' problems in all.)' : ''), 'error'); return false; }
        if (!G.WTS_schem_page.load(r.M, 'import')) return false;
        // what had to be put right in the file is said, every line of it (equal lines once, with their number)
        var n = {}, w = r.warnings.filter(function (t) { n[t] = (n[t] || 0) + 1; return n[t] === 1; });
        var pg = _pics(r.M).gone; if (pg) api.flash(_picWord(api, pg) + ' not in a schematic file and not on this device. Open the project file to have them.', 'warn');
        if (!w.length) return true;
        api.preview([{ kind: 'ask', text: 'Something in this file was put right while it was opened. Check it, or undo:' }].concat(w.map(function (t) { return { kind: 'note', text: t + (n[t] > 1 ? ' (' + api.fmt.fmt(n[t], 0, 0) + ' times)' : '') }; })));
        // the menu can be opened far down the page: go to where the lines are
        var pv = document.getElementById('wsb_cmd_pv'); if (pv && typeof pv.scrollIntoView === 'function') { try { pv.scrollIntoView({ block: 'center' }); } catch (e) { /* they are at the top of the page */ } }
        return true;
    }

    // ── the view ────────────────────────────────────────────────────────────────────────────────────────────
    // the settings at the left, the sheet at the right; one column where the page is narrow
    var CSS = '#wsb_root .wsh-all{display:grid;grid-template-columns:300px minmax(0,1fr);gap:10px;align-items:start}#wsb_root .wsb-ed[data-form="m"] .wsh-all{grid-template-columns:minmax(0,270px) minmax(0,1fr)}#wsb_root .wsb-ed[data-form="s"] .wsh-all{grid-template-columns:minmax(0,1fr)}#wsb_root .wsh-l{min-width:0;max-height:var(--wsb-h,none);overflow-y:auto;overscroll-behavior:contain}#wsb_root .wsb-ed[data-form="s"] .wsh-l{max-height:none;overflow:visible}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-hist table,#wsb_root .wsb-ed:not([data-form="s"]) .wsh-hist tbody{display:block}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-hist thead{display:none}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-hist tr{display:grid;grid-template-columns:auto auto minmax(0,1fr) auto;gap:1px 10px;align-items:center;padding:4px 0;border-bottom:1px solid var(--border)}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-hist td{padding:0;border:0;font-size:12px;white-space:normal;overflow-wrap:anywhere}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-hist td:nth-child(1){font-weight:700}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-hist td:nth-child(4){grid-area:2/1/3/4;color:var(--text2)}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-hist td:nth-child(5){grid-area:2/4;color:var(--text2);text-align:right}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-hist td:nth-child(6){grid-area:1/4;text-align:right}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-hist td .wsb-btn{padding:3px 8px}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-1>.wsb-cap{float:left;margin:0;line-height:28px;max-width:calc(100% - 150px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-1 .wsh-ph{justify-content:flex-end;margin-top:0;min-height:28px}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-1 .wsh-ph>span:first-child{display:none}#wsb_root .wsh-pages{min-width:0}#wsb_root .wsh-bar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:flex-end;margin-bottom:10px}#wsb_root .wsh-f{display:flex;flex-direction:column;gap:3px;font-size:11px;font-weight:600;color:var(--text2)}' +
        '#wsb_root .wsh-f select{min-width:104px;width:auto}#wsb_root .wsh-x{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0 0 10px;padding:0;border:0;font-size:12.5px;color:var(--text)}#wsb_root .wsh-x label{display:inline-flex;gap:6px;align-items:center;min-height:28px;cursor:pointer}' +
        '#wsb_root .wsh-x legend{float:left;font-size:11px;font-weight:600;color:var(--text2);margin-right:10px;padding:7px 0}#wsb_root .wsh-x input{width:16px;height:16px;margin:0;flex:none}' +
        '#wsb_root .wsh-d{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:0 12px;margin-bottom:10px}#wsb_root .wsh-d>summary{padding:10px 0;font-size:12.5px;font-weight:700;cursor:pointer;color:var(--text)}#wsb_root .wsh-d>div{padding-bottom:12px}' +
        '#wsb_root .wsh-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:4px 12px}@media (pointer:coarse){#wsb_root .wsh-doc>:first-child{grid-column:1/-1}}#wsb_root .wsh-d textarea{min-height:74px;resize:vertical}#wsb_root .wsh-c{margin:6px 0 10px;padding-left:18px;font-size:12px;color:var(--text2)}' +
        '#wsb_root .wsh-ph{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0 6px;font-size:12px;font-weight:600;color:var(--text2)}#wsb_root .wsh-p{overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;border:1px solid var(--border);border-radius:6px;background:#8b949e}' +
        '#wsb_root .wsh-ph>span:first-child{flex:none}#wsb_root .wsh-say{font-size:12px;font-weight:500;min-width:0;overflow-wrap:anywhere}#wsb_root .wsh-ph .wsh-say{flex:1;text-align:right}#wsb_root .wsh-say:empty{display:none}#wsb_root .wsh-ph .wsb-btn{flex:none}#wsb_root .wsh-p>svg{display:block;margin:0 auto;height:auto}#wsb_root .wsh-fit .wsh-p>svg{width:100%;max-width:1180px}#wsb_root .wsh-full .wsh-p{max-height:78vh;max-height:calc(var(--wsb-h,78vh) - 42px)}#wsb_root .wsh-page .wsh-p{display:flex;justify-content:center}#wsb_root .wsh-page .wsh-p>svg{width:auto;max-width:100%;height:calc(var(--wsb-h,78vh) - 44px)}@media (pointer:coarse){#wsb_root .wsh-page .wsh-p>svg{height:calc(var(--wsb-h,78vh) - 56px)}}#wsb_root .wsh-l .wsh-bar{gap:7px 8px;margin-bottom:8px}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-l .wsh-set .wsh-f{flex:1 1 96px;min-width:0}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-l .wsh-set .wsh-f:first-of-type{flex-basis:73px}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-l .wsh-set .wsh-f:last-of-type{flex-basis:106px}@media (pointer:coarse){#wsb_root .wsb-ed:not([data-form="s"]) .wsh-l .wsh-set .wsh-f.wsh-f{flex-basis:118px}}#wsb_root .wsb-ed:not([data-form="s"]) .wsh-l .wsh-set select{min-width:0;width:100%;font-size:12.5px;padding:5px 6px}#wsb_root .wsh-l .wsh-g{grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 10px}#wsb_root .wsh-l .wsh-d{margin-bottom:8px}#wsb_root .wsh-l .wsh-d>summary{padding:8px 0}#wsb_root .wsh-l .wsh-d>div{padding-bottom:9px}#wsb_root .wsh-l .wsb-in{padding:5px 8px}#wsb_root .wsh-l .wsh-x{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 10px}#wsb_root .wsh-l .wsh-x legend{float:none;padding:0 0 2px}#wsb_root .wsh-l .wsh-x label{font-size:12px;min-height:25px}' +
        '@media (max-width:760px){#wsb_root .wsh-bar .wsb-btn,#wsb_root .wsh-ph .wsb-btn,#wsb_root .wsh-rev .wsb-btn{min-height:38px}#wsb_root .wsh-f select,#wsb_root .wsh-d .wsb-in{font-size:16px}#wsb_root .wsh-x label{min-height:36px}#wsb_root .wsh-x legend{float:none;padding:0}}';
    function _css() { var d = document; if (!d || typeof d.createElement !== 'function' || d.getElementById('wsb_css_sheet')) return; var s = d.createElement('style'); s.id = 'wsb_css_sheet'; s.textContent = CSS; (d.head || d.documentElement || d.body).appendChild(s); }

    function _select(ui, label, k, list, cur) { return '<label class="wsh-f">' + ui.esc(label) + '<select class="wsb-in" data-k="' + k + '" aria-label="' + ui.esc(label) + '">' + list.map(function (x) { return '<option value="' + ui.esc(x[0]) + '"' + (x[0] === cur ? ' selected' : '') + '>' + ui.esc(x[1]) + '</option>'; }).join('') + '</select></label>'; }
    function _tick(ui, k, label, on) { return '<label><input type="checkbox" data-k="' + k + '"' + (on ? ' checked' : '') + '>' + ui.esc(label) + '</label>'; }
    function _barHtml(api) {
        var M = api.M(), ui = api.ui, tv = !!(G.WTS_schem_draw && G.WTS_schem_draw.trueView);
        return '<div class="wsh-bar">' + _select(ui, 'Paper', 'paper', [['A4', 'A4'], ['A3', 'A3'], ['Letter', 'Letter'], ['Tabloid', 'Tabloid']], M.sheet.paper) + _select(ui, 'Orientation', 'land', [['0', 'Portrait'], ['1', 'Landscape']], M.sheet.land ? '1' : '0') +
            (tv ? _select(ui, 'Drawing', 'views', [['simple', 'Simple view'], ['true', 'True view'], ['both', 'Both views']], _views(M)) : '') +
            '<span class="wsh-say" data-at="bar"></span></div>' +
            '<fieldset class="wsh-x"><legend>On the sheet</legend>' + PART_NAMES.map(function (p) { return _tick(ui, 'part-' + p[0], p[1], M.sheet.parts[p[0]] !== false); }).join('') + (M.survey ? _tick(ui, 'survey', 'Survey table', _survey(M)) : '') + '</fieldset>';
    }
    function _docHtml(api) {
        var M = api.M(), ui = api.ui, c = _client();
        return '<div class="wsh-g wsh-doc">' + DOC.map(function (f) { return ui.field(f[1], M.doc[f[0]], { k: 'doc-' + f[0], maxlength: f[2] }); }).join('') + '</div>' +
            '<label class="wsb-f"><span class="wsb-f-l">Notes on the drawing, one per line</span><textarea class="wsb-in" data-k="doc-notes" data-no-decimal-comma maxlength="6000" aria-label="Notes on the drawing, one per line">' + ui.esc((M.doc.notes || []).join('\n')) + '</textarea></label>' +
            '<div class="wsb-hint wsh-hint">' + _hint(c) + '</div>';
    }
    function _hint(c) {
        return (c.well || c.client || c.field ? 'Well, field, client, operator, rig, country and the logo come from Client &amp; Well Info.' : 'Well, field, client, operator, rig and country are empty: fill them in on the Client &amp; Well Info page.');
    }
    function _histHtml(api) {
        var M = api.M(), ui = api.ui, S = _S(), F = api.fmt, D = G.WTS_schem_sheet.changes(M, _client()), h = '', last = M.revs[M.revs.length - 1];
        function LI(i) { return '<li>' + ui.esc(G.WTS_schem_sheet.changeText(i, F)) + '</li>'; }
        if (M.revs.length) h += ui.table(['Rev', 'Date', 'Status', 'Description', 'By', ''], M.revs.slice().reverse().map(function (r) { return [r.rev, r.date || '\u2014', r.status || '', r.desc || '', r.by || '', { html: r.snap ? ui.btn(V.back && V.back.M === M && V.back.rev === r.rev ? 'Press again to replace the drawing' : 'Bring back', 'sh-restore', { v: r.rev, aria: 'Bring back the schematic of revision ' + r.rev }) : '' }]; }));
        if (last && !last.snap) h += '<div class="wsb-hint">Only the last ' + S.rev.SNAP_KEEP + ' revisions can be brought back.</div>';
        if (last) h += '<div class="wsb-cap">' + (D.n ? ui.esc(F.fmt(D.n, 0, 0) + (D.n === 1 ? ' change' : ' changes') + ' since revision ' + D.since + ':') : 'No change since revision ' + ui.esc(last.rev) + '.') + '</div>';
        if (D.n) h += '<ul class="wsh-c">' + D.items.slice(0, 12).map(LI).join('') + '</ul>' + (D.items.length > 12 ? '<details class="wsh-more"><summary>Show all: ' + F.fmt(D.items.length - 12, 0, 0) + ' more</summary><ul class="wsh-c">' + D.items.slice(12).map(LI).join('') + '</ul></details>' : '');
        return h;
    }
    function _formHtml(api) {
        var ui = api.ui, S = _S();
        return '<div class="wsh-g">' + ui.field('New revision', '', { k: 'rev-label', maxlength: 12 }) +
            '<label class="wsb-f"><span class="wsb-f-l">Status</span><select class="wsb-in" data-k="rev-status" aria-label="Status of the new revision">' + S.rev.STATUS.map(function (s) { return '<option>' + ui.esc(s) + '</option>'; }).join('') + '</select></label>' +
            ui.field('Description', '', { k: 'rev-desc', maxlength: 300, placeholder: 'what changed' }) + ui.field('Issued by', '', { k: 'rev-by', maxlength: 40 }) + '</div>' + ui.btn('Issue revision', 'sh-issue', { title: 'Keeps a copy of the schematic as it is now and marks later changes as pending' });
    }
    // The fields are built once and then only given new values, so a field keeps its node, its focus and what is being typed in it, whatever is
    // painted around it. key: what the markup depends on; vals: data-k → text of a field or a list, or true / false of a tick box.
    function _fields(root, sel, key, make, vals) {
        var e = root.querySelector(sel), d = document;
        if (!e) return;
        if (e.__wshK !== key) { e.innerHTML = make(); e.__wshK = key; }
        Object.keys(vals).forEach(function (k) {
            var f = e.querySelector('[data-k="' + k + '"]'), v = vals[k];
            if (!f) return;
            if (typeof v === 'boolean') { if (f.checked !== v) f.checked = v; return; }
            v = String(v == null ? '' : v);
            if (f.value !== v && !(f === d.activeElement && f.value !== f.__wsh)) f.value = v;      // typed and not committed yet: left alone
            f.__wsh = v;
        });
    }
    // what stands in these fields is dealt with: the next paint may write over it even where the focus is (a tap on a button may leave it there)
    function _settle(root, sel) { if (root && root.querySelectorAll) Array.prototype.forEach.call(root.querySelectorAll(sel), function (f) { f.__wsh = f.value; }); }
    function _barVals(M) { var v = { paper: M.sheet.paper, land: M.sheet.land ? '1' : '0', views: _views(M), survey: _survey(M) }; PART_NAMES.forEach(function (p) { v['part-' + p[0]] = M.sheet.parts[p[0]] !== false; }); return v; }
    function _docVals(M) { var v = { 'doc-notes': (M.doc.notes || []).join('\n') }; DOC.forEach(function (f) { v['doc-' + f[0]] = M.doc[f[0]]; }); return v; }
    function _revVals(M) { var D = V.draft, g = function (k, x) { return _own(D, k) ? D[k] : x; }; return { 'rev-label': g('rev-label', _S().rev.next(M)), 'rev-status': g('rev-status', _S().rev.STATUS[0]), 'rev-desc': g('rev-desc', ''), 'rev-by': g('rev-by', M.doc.by) }; }
    function _put(root, sel, h) { var e = root.querySelector(sel); if (e && e.__wsh !== h) { e.innerHTML = h; e.__wsh = h; } }
    function _paint(root, api) {
        var M = api.M(), has = _drawn(M), e = root.querySelector('.wsh-empty'), b = root.querySelector('.wsh-all');
        if (!e || !b) return;
        e.style.display = has ? 'none' : ''; b.style.display = has ? '' : 'none';
        if (!has) { _put(root, '.wsh-pages', ''); return; }
        _fields(root, '.wsh-set', (M.survey ? 's' : '') + (G.WTS_schem_draw && G.WTS_schem_draw.trueView ? 't' : ''), function () { return _barHtml(api); }, _barVals(M));
        _fields(root, '.wsh-doc', 'doc', function () { return _docHtml(api); }, _docVals(M)); _put(root, '.wsh-hint', _hint(_client()));
        _put(root, '.wsh-hist', _histHtml(api)); _fields(root, '.wsh-new', 'new', function () { return _formHtml(api); }, _revVals(M));
        var ce = root.querySelector('.wsh-cmp'), can = _canCompare() && M.revs.length > 0, sel;
        if (!can) { V.cmp = null; if (ce) ce.style.display = 'none'; }
        else { sel = _cmpSel(M); ce.style.display = ''; _fields(root, '.wsh-cmp', JSON.stringify(G.WTS_schem_compare.choices(M)), function () { return _cmpHtml(api); }, { 'cmp-from': sel.from, 'cmp-to': sel.to }); }
        var R = V.cmp ? _buildCmp(api) : _build(api), ui = api.ui, box = root.querySelector('.wsh-pages'), F = api.fmt;
        _put(root, '.wsh-cmpl', V.cmp ? _cmpList(api, R) : '');
        if (box.__wshR !== R || box.__wshZ !== V.zoom) {
            box.__wshR = R; box.__wshZ = V.zoom; box.__wsh = null;
            box.className = 'wsh-pages wsh-' + V.zoom + (V.cmp ? '' : ' wsh-1');
            var back = V.cmp ? '<div class="wsb-btns">' + ui.btn('Back to the drawing sheets', 'sh-cmpback') + '</div>' : '';
            box.innerHTML = R.ok ? '<div class="wsb-cap" role="status"' + (V.cmp ? '' : ' title="Edit the well in the other views; the sheets follow."') + '>' + ui.esc(F.fmt(R.N, 0, 0) + (R.N === 1 ? ' sheet' : ' sheets') + ', ' + R.paper.key + (R.paper.land ? ' landscape' : ' portrait') + '. ' + (V.cmp ? 'This is the comparison: Save the sheet as PDF, and ' + (G.isIOSApp === true ? '' : 'Print and ') + 'PNG in the menu beside PDF, save it.' : 'Edit the well in the other views; the sheets follow.')) + '</div>' + back +
                R.sheets.map(function (s) { return '<div class="wsh-pg" data-n="' + s.n + '"><div class="wsh-ph"><span>Sheet ' + s.n + ' of ' + R.N + '</span><span class="wsh-say" data-at="' + s.n + '"></span>' + ui.btn('PNG of this sheet', 'sh-png1', { v: s.n }) + '</div><div class="wsh-p" tabindex="0" role="group" aria-label="Sheet ' + s.n + '">' + s.svg + '</div></div>'; }).join('')
                : '<div class="wsb-pv-error">' + ui.esc(R.text) + '</div>' + back;
        }
        _turn(0);
        _notes();
    }
    // one sheet at a time; the others stay in the page
    function _turn(k) {
        var box = X.sheet._root ? X.sheet._root.querySelector('.wsh-pages') : null, L = box ? Array.prototype.slice.call(box.querySelectorAll('.wsh-pg')) : [];
        V.page = Math.max(1, Math.min(L.length || 1, V.page + k));
        L.forEach(function (p, i) { p.style.display = i + 1 === V.page ? '' : 'none'; });
    }
    // what the tab Sheet shows is what is saved from there (the comparison too); from another tab the drawing sheets
    function _export(kind, api) { V.at = api.view() === 'sheet' ? 'bar' : null; return exportAs(kind, api); }
    function _change(ev, root, api) {
        var t = ev.target, k = t && t.getAttribute ? t.getAttribute('data-k') : null, M = api.M(), S = _S(), p = {};
        if (!k || !M) return;
        if (/^cmp-/.test(k)) { V.cmpSel[k] = t.value; return; }
        if (/^rev-/.test(k)) { V.draft[k] = t.value; return; }
        if (k === 'paper') api.commit(S.op.setSheet(M, { paper: t.value }), 'Paper ' + t.value);
        else if (k === 'land') api.commit(S.op.setSheet(M, { land: t.value === '1' }), t.value === '1' ? 'Landscape sheet' : 'Portrait sheet');
        else if (k === 'views') _setKept(api, 'views', t.value, 'Drawing on the sheet');
        else if (k === 'survey') _setKept(api, 'survey', t.checked, 'Survey table on the sheet');
        else if (/^part-/.test(k)) { p[k.slice(5)] = t.checked; api.commit(S.op.setSheet(M, { parts: p }), (t.checked ? 'Show' : 'Hide') + ' a part of the sheet'); }
        else if (k === 'doc-notes') { var n = t.value.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); if (n.join('\n') !== (M.doc.notes || []).join('\n')) api.commit(S.op.setDoc(M, { notes: n }), 'Notes on the drawing'); }
        else if (/^doc-/.test(k)) { k = k.slice(4); if (t.value.trim() !== M.doc[k]) { p[k] = t.value.trim(); if (!api.commit(S.op.setDoc(M, p), 'Title block')) return; } }
        // the field itself shows what was stored (blanks trimmed, empty lines left out)
        if (/^doc-/.test(t.getAttribute('data-k'))) { var now = _docVals(api.M())[t.getAttribute('data-k')]; if (t.value !== now) t.value = now; t.__wsh = now; }
    }
    function _issue(root, api) {
        var S = _S(), v = function (k) { var e = root.querySelector('[data-k="' + k + '"]'); return e ? e.value : ''; }, spec = { rev: v('rev-label'), status: v('rev-status'), desc: v('rev-desc'), by: v('rev-by'), date: _today(), client: _client() };
        var label = String(spec.rev || '').trim() || S.rev.next(api.M());
        var res = S.rev.issue(api.M(), spec, { fmt: api.fmt }), kept = V.draft;
        _settle(root, '.wsh-new [data-k]'); V.draft = {};                                         // the commit paints the form again: empty for the next revision, or as it was when refused
        if (!api.commit(res, 'Revision ' + label + ' issued')) { V.draft = kept; _say(api, 'rev', (res && res.error && res.error.text) || 'The revision was not issued.', 'error'); return; }
        var M = api.M(), j = S.rev.journal(M, M.revs[M.revs.length - 1].rev), A = G.WTS_audit;
        if (j && A && typeof A.append === 'function') { try { A.append(j); } catch (e) { /* the revision itself is stored */ } }
    }
    function _show(root, api) {
        var s = _cmpSel(api.M()), want = { from: s.from, to: s.to || null }, D = G.WTS_schem_compare.diff(api.M(), { from: want.from, to: want.to, client: _client() });
        V.cmp = D.ok ? want : null; V.note = null; _paint(root, api);
        if (!D.ok) _say(api, 'cmp', D.text, 'error');
    }
    var ZOOMS = [{ id: 'page', label: 'Whole page', title: 'The whole sheet in the window' }, { id: 'fit', label: 'Full width', title: 'As wide as the page' }, { id: 'full', label: 'Full size', title: 'At its own size, in a box that scrolls' }];
    var EXPORTS = { 'sh-pdf': 'pdf', 'sh-print': 'print', 'sh-png': 'png', 'sh-drawing': 'drawing', 'sh-copy': 'copy', 'sh-workbook': 'workbook', 'sh-csv': 'csv', 'sh-file': 'file', 'sh-open': 'open' };

    X.sheet = {
        key: 'sheet', order: 30, title: 'Sheet', get slot() { return _on() ? 'view:sheet' : ''; },
        html: function () {
            _css();
            return '<div class="wsb-empty wsh-empty"><div class="wsb-empty-t">No sheet yet</div><p>The drawing sheet is made from the schematic. Start one on the tab Drawing; examples are there too.</p></div>' +
                '<div class="wsh-all" style="display:none"><div class="wsh-l"><div class="wsh-set"></div><details class="wsh-d"><summary>Title block and notes</summary><div class="wsh-doc"></div></details><details class="wsh-d"><summary>Revisions</summary><div class="wsh-rev"><div class="wsh-hist"></div><div class="wsh-cmp" style="display:none"></div><div class="wsh-cmpl"></div><div class="wsh-new"></div><div class="wsh-say" data-at="rev" style="margin-top:6px"></div></div></details></div><div class="wsh-pages wsh-page"></div></div>';
        },
        bind: function (root, api) {
            X.sheet._root = root; V.note = null;
            if (api.M() !== V.seen) { V.draft = {}; V.cmp = null; V.cmpSel = {}; V.seen = api.M(); }                      // another well or project: the draft belonged to the other one
            if (!root || !root.addEventListener) return;
            root.addEventListener('change', function (ev) { _change(ev, root, api); });
            root.addEventListener('input', function (ev) { var k = ev.target && ev.target.getAttribute ? ev.target.getAttribute('data-k') : ''; if (/^rev-/.test(k || '')) V.draft[k] = ev.target.value; });
        },
        onModel: function (api, reason) { V.seen = api.M(); V.note = null; if (!/^(edit|undo|redo)$/.test(reason)) { V.draft = {}; V.cmp = null; V.cmpSel = {}; _settle(X.sheet._root, '[data-k]'); } },
        render: function (api, why) { if (X.sheet._root && why !== 'select' && why !== 'zoom' && api.view() === 'sheet') _paint(X.sheet._root, api); },
        act: function (name, t, api) {
            if (name === 'sh-zoom') { X.sheet.zoom(t.getAttribute('data-v') || (V.zoom === 'fit' ? 'full' : 'fit'), api); return true; }
            if (name === 'sh-page') { _turn(+t.getAttribute('data-v') || 0); return false; }      // false: the page goes on and paints the number in the bar
            if (name === 'sh-png1') { V.at = +t.getAttribute('data-v'); exportAs('png', api, V.at); return true; }
            if (name === 'sh-compare') { if (_canCompare()) _show(X.sheet._root, api); return true; }
            if (name === 'sh-cmpback') { V.cmp = null; V.note = null; _paint(X.sheet._root, api); return true; }
            if (name === 'sh-issue') { _issue(X.sheet._root, api); return true; }
            if (name !== 'sh-restore') V.back = null;
            if (name === 'sh-restore') {      // what is drawn now goes: the second press does it
                var r = t.getAttribute('data-v');
                if (!(V.back && V.back.M === api.M() && V.back.rev === r)) { V.back = { M: api.M(), rev: r }; _paint(X.sheet._root, api); return true; }
                V.back = null; api.commit(_S().rev.restore(api.M(), r), 'Schematic of revision ' + r + ' brought back'); return true; }
            if (_own(EXPORTS, name)) { V.at = 'bar'; exportAs(EXPORTS[name], api); return true; }
            return false;
        },
        zooms: function () { return ZOOMS; },
        zoom: function (v, api) { if (v && ZOOMS.some(function (z) { return z.id === v; }) && v !== V.zoom) { V.zoom = v; if (X.sheet._root && api) _paint(X.sheet._root, api); } return V.zoom; },
        pages: function (api) { var R = V.cmp ? _buildCmp(api) : _build(api), n = R && R.ok ? R.sheets.length : 0; return { at: Math.min(V.page, n), n: n }; },
        exportAs: exportAs, options: options, openText: openText, client: _client
    };
    X.sheetfile = {
        key: 'sheetfile', order: 4, title: 'File', get slot() { return _on() ? 'menu:file' : ''; },
        html: function (api) {
            var esc = api.ui.esc, has = _drawn(api.M()), it = function (t, a, always) { return '<button type="button" class="wsb-item" data-act="' + a + '"' + (has || always ? '' : ' aria-disabled="true"') + '>' + esc(t) + '</button>'; };
            return '<div class="wsb-pop-g" style="display:flex;flex-direction:column;gap:4px">' + it('Open a schematic file\u2026', 'sh-open', true) + it('Save as a schematic file', 'sh-file') +
                it('Sheet as PDF', 'sh-pdf') + (G.isIOSApp === true ? '' : it('Print the sheet\u2026', 'sh-print')) + it('Sheet as PNG', 'sh-png') + it('Drawing as PNG', 'sh-drawing') + it('Copy the drawing', 'sh-copy') +
                '<label class="wsb-item" style="display:flex;gap:8px;align-items:center;cursor:pointer;font-size:12px;padding:6px 10px"><input type="checkbox" data-k="names" style="width:16px;height:16px;margin:0"' + (V.names ? ' checked' : '') + '>Names on the drawing-only picture</label>' +
                it('Tally as workbook', 'sh-workbook') + it('Tally as CSV', 'sh-csv') + '</div>';
        },
        // the same entries as rows of the menus of the header: opening and keeping a schematic file beside Save, everything written out beside PDF
        rows: function (api, where, ask) {
            var has = _drawn(api.M()), r = function (label, hint, kind) { return { label: label, hint: hint, why: has ? null : 'Nothing is drawn yet', run: function () { _export(kind, api); } }; };
            if (where === 'file') return [ask('sh-open', 'Open a schematic file\u2026', 'Press again to replace this schematic (Undo brings it back)', api.askOver ? !!api.askOver(null, true) : has, function () { exportAs('open', api); }), r('Save as a schematic file', '.json', 'file')];
            return (G.isIOSApp === true ? [] : [r('Print the sheet\u2026', '', 'print')]).concat([r('Sheet as PNG', '.png', 'png'), r('Drawing as PNG', '.png', 'drawing'), { label: 'Names on that picture', checked: V.names, stay: true, view: true, run: function () { V.names = !V.names; } }, r('Copy the drawing', '', 'copy'), r('Tally as workbook', '.xlsx', 'workbook'), r('Tally as CSV', '.csv', 'csv')]);
        },
        bind: function (root) { X.sheetfile._root = root; if (root && root.addEventListener) root.addEventListener('change', function (ev) { if (ev.target && ev.target.getAttribute('data-k') === 'names') V.names = !!ev.target.checked; }); },
        act: function (name, t, api) {
            if (!_own(EXPORTS, name)) return false;
            if (name === 'sh-open' && typeof api.askOver === 'function' && api.askOver(t)) return true;      // the file takes the place of what is drawn: the second press opens the picker
            var d = t.closest ? t.closest('details') : null; if (d) d.removeAttribute('open');
            exportAs(EXPORTS[name], api);
            return true;
        }
    };
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_schem_ext;
    if ((!X || !X.sheet || !X.sheetfile || typeof X.sheet.exportAs !== 'function') && typeof console !== 'undefined') console.error('[schem-ui-sheet self-test] FAILED: modules');
})();
