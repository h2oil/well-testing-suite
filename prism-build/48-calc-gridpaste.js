// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 helper module (no page): WTS_gridPaste — a pasted block or a text file into a table of fields, with its heading and its units
// (release 6.6: prover runs of Meter Proving, sample bottles of Sampling & GOR QC). WTS_pageKit.pasteGrid takes bare numbers in the units of the
// table; this one also reads a heading in any order, a unit in the heading or behind a number, and the number of the row in front.
//
//   read(text, cols, {at, sys})  → {rows: [[value | null, …]], heads, notes: [], bad: [], error}    values in Field units, texts as typed
//        cols: [{name, cat, names: [words], text: true, list: {value: /words/}}]   at: first column when there is no heading (0)
//   box(id, title, hint)         markup of the box over the page
//   mount({id, table, cols, ids, max, what, over})  → {open(file)}
//        ids(row, col) → id of the field; Import fills the table from its first row and empties the rows below; a block pasted into a cell goes from
//        that cell to the right and down and leaves the rest. One calculation, one message, Undo puts everything back.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null;
    function $(id) { return D && D.getElementById ? D.getElementById(id) : null; }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function key(s) { return String(s || '').toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9#]+/g, ' ').trim(); }
    function isNum(s) { return /^[-+]?(\d[\d.,\u00a0' ]*|\.\d+)([eE][-+]?\d+)?$/.test(String(s).trim()); }

    // the cells of the text: tab, semicolon, comma or spaces between them
    function cells(text) {
        var t = String(text || '').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').replace(/\n+$/, ''), l = t.split('\n').filter(function (x) { return x.trim() !== ''; });
        if (!l.length) return [];
        var sep = /\t/.test(t) ? '\t' : /;/.test(t) ? ';' : null;
        if (!sep && l.every(function (x) { return /^[\s\d.,+\-eE]+$/.test(x) && /\d\s+[-+.\d]/.test(x.trim()); })) return l.map(function (x) { return x.trim().split(/\s+/); });
        if (!sep && l.some(function (x) { return /,/.test(x); })) sep = ',';
        if (!sep) return l.map(function (x) { return [x.trim()]; });
        return l.map(function (x) {                       // a cell in quotation marks may hold the separator
            var out = [], c = '', q = false; for (var i = 0; i < x.length; i++) { var h = x[i]; if (h === '"') q = !q; else if (h === sep && !q) { out.push(c.trim()); c = ''; } else c += h; } out.push(c.trim()); return out;
        });
    }
    // "Prover P (psig)", "Tp [°C]", "Meter T, °F" → name and unit
    function head(h) {
        var m = /^(.*?)\s*[([]\s*([^)\]]*(?:\([^)]*\))?[^)\]]*)\s*[)\]]\s*$/.exec(h) || /^(.*?),\s*(\S+)$/.exec(h); return m && m[1] ? { name: key(m[1]), unit: m[2].trim() } : { name: key(h), unit: '' };
    }
    function col(cols, name) { for (var i = 0; i < cols.length; i++) if (key(cols[i].name) === name || (cols[i].names || []).some(function (n) { return key(n) === name; })) return i; return -1; }

    function read(text, cols, o) {
        o = o || {}; var U = G.WTS_units, R = cells(text), out = { rows: [], notes: [], bad: [], error: '', heads: false }, at = o.at || 0; if (!R.length) { out.error = 'There is nothing to read'; return out; }
        var width = R.reduce(function (m, r) { return Math.max(m, r.length); }, 0), map = [], units = [], i, H = R[0].map(head), hits = H.map(function (h) { return col(cols, h.name); }), n = hits.filter(function (x) { return x >= 0; }).length, words = R[0].every(function (c) { return c === '' || !isNum(c); }), LEAD = /^(run|bottle|row|no|nr|number|run no|run number|bottle no|n|#)$/;
        if (words && (n >= 2 || (n === 1 && width === 1) || R[0].some(function (c, k) { return /^(run|no|nr|#)$/.test(H[k].name); }))) {
            out.heads = true; R.shift();
            hits.forEach(function (c, k) { if (c >= 0 && map.indexOf(c) >= 0) out.error = out.error || 'Two columns are called “' + cols[c].name + '”'; map[k] = c; units[k] = H[k].unit; });
            if (!n) { map = []; for (i = 0; i < width; i++) map[i] = i ? i - 1 : -1; } else hits.forEach(function (c, k) { if (c < 0 && R.some(function (r) { return r[k]; }) && !(LEAD.test(H[k].name) && !k)) out.notes.push('column “' + (H[k].name || k + 1) + '” is not used'); });
            if (R[0] && R[0].every(function (c) { return c === '' || !isNum(c); }) && R[0].some(function (c, k) { return map[k] >= 0 && cols[map[k]].cat && c && U && !U.parseEntry(cols[map[k]].cat, '1 ' + c).error; })) R.shift().forEach(function (c, k) { if (c && !units[k]) units[k] = c.replace(/^[([]|[)\]]$/g, ''); });
        } else {
            var lead = at === 0 && width === cols.length + 1 && R.every(function (r, k) { return r[0] === String(k + 1) || +r[0] === +R[0][0] + k; });      // 1, 2, 3 … in front: the number of the run
            for (i = 0; i < width; i++) map[i] = lead ? i - 1 : at + i; if (words && R.length > 1 && !cols.slice(at).some(function (c, k) { return (c.text || c.list) && k < width; })) { out.error = 'The heading was not understood. The columns are: ' + cols.map(function (c) { return c.name; }).join(', '); return out; }
        }
        if (out.error) return out;
        map.forEach(function (c, k) { if (c >= 0 && c < cols.length && units[k] && cols[c].cat && U) { var p = U.parseEntry(cols[c].cat, '1 ' + units[k]); if (p.error) out.error = out.error || '“' + units[k] + '” over ' + cols[c].name + ' is not a unit this column knows'; } });
        if (out.error) return out;
        if (map.some(function (c, k) { return c >= cols.length && R.some(function (r) { return r[k]; }); })) out.notes.push('the columns at the right did not fit');
        R.forEach(function (r, j) {
            var v = cols.map(function () { return undefined; });      // undefined = not in the block, null = empty cell
            map.forEach(function (c, k) {
                var C = cols[c], x = r[k]; if (!C || c < 0) return; if (x === undefined || x === '' || x === '-' || x === '–' || x === '—') { v[c] = null; return; }
                if (C.text) { v[c] = x; return; }
                if (C.list) { var q = Object.keys(C.list).filter(function (y) { return C.list[y].test(x); })[0]; if (q) v[c] = q; else out.bad.push('row ' + (j + 1) + ', ' + C.name + ': “' + x + '”'); return; }
                var p = U && C.cat ? U.parseEntry(C.cat, units[k] && isNum(x) ? x + ' ' + units[k] : x) : isNum(x) ? { value: parseFloat(x) } : { error: 1 };
                if (p.error || !isFinite(p.value)) out.bad.push('row ' + (j + 1) + ', ' + C.name + ': “' + x + '”'); else v[c] = p.value;
            });
            out.rows.push(v);
        });
        return out;
    }

    function box(id, title, hint) {
        return '<div class="wts-take-ov rp-skip" id="' + id + '_pastebox" data-rp-nosnap data-no-persist hidden><div class="wts-take" role="dialog" aria-modal="true" aria-labelledby="' + id + '_paste_h"><h3 class="wts-take-h" id="' + id + '_paste_h">' + esc(title) + '</h3>' +
            '<div style="font-size:12.5px;line-height:1.45;color:var(--text2);margin-bottom:8px">' + hint + '</div><textarea rows="8" spellcheck="false" aria-label="' + esc(title) + '" style="width:100%;box-sizing:border-box;font-family:monospace;font-size:13px"></textarea>' +
            '<div role="alert" style="font-size:12.5px;color:var(--red);min-height:18px;margin-top:4px"></div><input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" tabindex="-1" aria-hidden="true" style="display:none">' +
            '<div class="wts-take-f"><button type="button" class="wts-b" data-gp="file">Open a file…</button><span style="flex:1"></span><button type="button" class="wts-b" data-gp="x">Cancel</button><button type="button" class="wts-b wts-b--main" data-gp="go">Fill the table</button></div></div></div>';
    }
    function mount(o) {
        var t = o.table, b = $(o.id + '_pastebox'), back = null, K = G.WTS_perfkit, UI = G.WTS_ui; if (!t || !K || !UI) return { open: function () {} };
        // rows → values of fields; over: the rows below the block are emptied
        function put(r, r0, all) {
            var v = {}, over = 0, used = 0; r.rows.forEach(function (x, j) { if (r0 + j >= o.max) { over++; return; } used++; x.forEach(function (y, c) { if (y === undefined && !all) return; var id = o.ids(r0 + j, c); if (!$(id)) return; if (y == null) { if (o.cols[c].list) return; v[id] = ''; } else v[id] = String(y); }); });
            if (all) for (var j = r0 + used; j < o.max; j++) o.cols.forEach(function (C, c) { var id = o.ids(j, c); if ($(id) && !C.list) v[id] = ''; });
            var bad = r.bad.length ? ' Not read: ' + r.bad.slice(0, 3).join('; ') + (r.bad.length > 3 ? ' and ' + (r.bad.length - 3) + ' more' : '') + '.' : '';
            K.change(used + ' ' + (used === 1 ? o.what[0] : o.what[1]) + ' filled in.' + bad + (over ? ' ' + over + ' more did not fit, the table has ' + o.max + ' rows.' : '') + (r.notes.length ? ' ' + r.notes.join('; ').replace(/^./, function (c) { return c.toUpperCase(); }) + '.' : ''), v, 'These values stand there already.' + bad); if (o.done) o.done();
        }
        t.addEventListener('paste', function (e) {
            var d = e.clipboardData, x = d ? String(d.getData('text') || '') : '', f = e.target; if (!f || !f.matches || !f.matches('input,select') || !/[\t\n;]/.test(x.trim())) return; e.preventDefault(); e.stopPropagation(); var tr = f.closest('tr'), r0 = -1, c0 = 0;
            for (var j = 0; j < o.max; j++) for (var c = 0; c < o.cols.length; c++) if (o.ids(j, c) === f.id) { r0 = j; c0 = c; } if (!tr || r0 < 0) return;
            var r = read(x, o.cols, { at: c0 }); if (r.error || !r.rows.length) { UI.done('Nothing was pasted. ' + (r.error || 'There is no row in it') + '.'); return; } put(r, r0, false);
        }, true);
        if (!b) return { open: function () {} };
        var ta = b.querySelector('textarea'), say = b.querySelector('[role=alert]'), fi = b.querySelector('input[type=file]');
        function close() { if (b.hidden) return; b.hidden = true; if (back && back.isConnected !== false && back.focus) back.focus({ preventScroll: true }); }
        function go() { var r = read(ta.value, o.cols, { at: 0 }); if (r.error || !r.rows.length) { say.textContent = (r.error || 'There is no row in it') + '.'; ta.focus(); return; } if (!r.rows.some(function (x) { return x.some(function (y) { return y != null; }); })) { say.textContent = 'No value was read' + (r.bad.length ? ': ' + r.bad[0] : '') + '.'; return; } close(); put(r, 0, true); ta.value = ''; }
        function file(f) { if (!f) return; if (f.size > 1048576) { say.textContent = 'This file is larger than 1 MB: it is no table of this kind.'; return; } if (/\.(xlsx?|ods|pdf|docx?)$/i.test(f.name)) { say.textContent = 'Only text files (.csv, .txt) are read here. In a workbook mark the cells, copy them and paste them above.'; return; } var R = new G.FileReader(); R.onload = function () { ta.value = String(R.result || ''); say.textContent = ''; go(); }; R.onerror = function () { say.textContent = 'The file cannot be read.'; }; R.readAsText(f); }
        fi.addEventListener('change', function (e) { e.stopPropagation(); var f = fi.files && fi.files[0]; file(f); fi.value = ''; });      // empty again: the same file can be chosen a second time
        ['input', 'change'].forEach(function (n) { ta.addEventListener(n, function (e) { e.stopPropagation(); if (n === 'input') say.textContent = ''; }); });
        b.addEventListener('click', function (e) { var a = e.target.closest ? e.target.closest('[data-gp]') : null; if (!a) return; a = a.getAttribute('data-gp'); if (a === 'x') close(); else if (a === 'go') go(); else fi.click(); });
        b.addEventListener('pointerdown', function (e) { if (e.target === b) close(); });
        b.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; } if (e.key !== 'Tab') return;
            var a = [].filter.call(b.querySelectorAll('textarea,button'), function (x) { return x.getClientRects().length; }), n = a.indexOf(D.activeElement); if (a.length && n === (e.shiftKey ? 0 : a.length - 1)) { e.preventDefault(); a[e.shiftKey ? a.length - 1 : 0].focus(); }
        });
        return { open: function (pick) { back = D.activeElement; say.textContent = ''; b.hidden = false; ta.focus({ preventScroll: true }); if (pick) fi.click(); }, close: close };
    }
    G.WTS_gridPaste = { read: read, box: box, mount: mount, cells: cells };
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, P = G.WTS_gridPaste, bad = [], j = JSON.stringify, C = [{ name: 'A', names: ['alpha'] }, { name: 'B' }];
    if (j(P.cells('1\t2\n3\t4')) !== '[["1","2"],["3","4"]]' || j(P.cells('49,95 78,2\n49,96 78,2')) !== '[["49,95","78,2"],["49,96","78,2"]]' || j(P.cells('a,b\n1,2')) !== '[["a","b"],["1","2"]]') bad.push('cells');
    if (j(P.read('B;Alpha\n2;1', C).rows) !== '[[1,2]]') bad.push('heading in another order');
    if (j(P.read('1 5 6\n2 7 8', C).rows) !== '[[5,6],[7,8]]') bad.push('number of the row in front');
    if (!P.read('x;y\n1;2', C).error || P.read('1;q', C).bad.length !== 1) bad.push('refused in words');
    if (bad.length) { if (typeof console !== 'undefined') console.error('[gridPaste self-test] FAILED: ' + bad.join(', ')); if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1; }
    else if (typeof console !== 'undefined') console.log('[gridPaste self-test] 4/4 checks passed');
})();
