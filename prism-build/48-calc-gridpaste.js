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
//        before(text) → {text, note} | {error}: the page reads something of its own first (clock times, 6.8); after(result): it may change the rows that were read (a long record) or refuse them (error); put(result): Import hands the whole table over, the page writes it itself
//        A line of averages or totals is no row and is named. A column with a list may say what it is without a word in the block: guess(row, values, given) → value.
// Small parts the metering pages share:
//   write(text, values, none) · offer(text, back)   values with a way back. A second press leaves the Undo of the first one; after an Undo the one before stands there again;
//                                what was typed in between comes out with a word and can come back
//   closed(id, text)             the closed line of the fold around that field says this
//   aside(line, title)           a line that is always there: as a fold with that title, or out of sight without one. It stays in the report
//   lists(root, {id: px})        a list with long texts gets the line, its name px wide; the whole text is its tooltip
//   wrong(F)                     a tab with a field that is not right shows ✗
//   notes(F)                     several "Notes" of a result under one line Method and limits (each stays a note of its own in the report: at most 600 characters, 6.8)
//   opening(ids)                 do all these fields still hold what the page opened with?
//   example(boxes, on)           these boxes hold example values: they stay out of every report (data-rp-example)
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
        var sep = /\t/.test(t) ? '\t' : /;/.test(t) ? ';' : null, W = /^\s*([a-z][a-z. ]*?)[:\s]+(?=[-+.\d])/i;
        if (!sep && l.every(function (x) { var y = x.replace(W, function (m, w) { return SUM.test(w) ? '0 ' : m; }); return /^[\s\d.,+\-eE]+$/.test(y) && /\d\s+[-+.\d]/.test(y.trim()); })) return l.map(function (x) { var w = W.exec(x); return (w ? [w[1].trim()] : []).concat((w ? x.slice(w[0].length) : x).trim().split(/\s+/)); });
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
    // the last lines of a sheet: averages, totals, limits
    var SUM = /^((averages?|avg|means?|medians?|totals?|standard deviation|repeatability)\b.*|(sum|min(imum)?|max(imum)?|range|spread|std(\.? ?dev)?|deviation|limits?|results?)\b\D*)$/i;
    function firstOf(r) { return r.filter(function (c) { return c !== ''; })[0] || ''; }
    function col(cols, name) { for (var i = 0; i < cols.length; i++) if (key(cols[i].name) === name || (cols[i].names || []).some(function (n) { return key(n) === name; })) return i; return -1; }

    function read(text, cols, o) {
        o = o || {}; var U = G.WTS_units, R = cells(text), out = { rows: [], notes: [], bad: [], error: '', heads: false }, at = o.at || 0; if (!R.length) { out.error = 'There is nothing to read'; return out; }
        var gone = []; R.forEach(function (r, k) { r.n = k; }); R = R.filter(function (r) { var w = firstOf(r); if (isNum(w) || !SUM.test(w) || !r.some(function (c) { return isNum(c); })) return true; gone.push(w); return false; });
        if (gone.length) out.notes.push((gone.length === 1 ? 'line' : 'lines') + ' “' + gone.join('”, “') + '” left out: not a ' + (o.what || 'row')); if (!R.length) { out.error = 'There is no row in it'; return out; }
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
        var top = R.length ? R[0].n : 0; R.forEach(function (r) {
            var j = r.n - top, v = cols.map(function () { return undefined; });      // undefined = not in the block, null = empty cell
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
        function get(text, at) { var b = o.before ? o.before(text) : null, r; if (b && b.error) return { rows: [], notes: [], bad: [], error: b.error }; r = read(b ? b.text : text, o.cols, { at: at, what: o.what[0] }); if (b && b.note) r.notes.push(b.note); if (o.after && !r.error) o.after(r); return r; }
        // rows → values of fields; over: the rows below the block are emptied
        function put(r, r0, all) {
            var v = {}, over = 0, used = 0, ask = {}; r.rows.forEach(function (x, j) { if (r0 + j >= o.max) { over++; return; } used++; x.forEach(function (y, c) {
                if (y === undefined && !all) return; var C = o.cols[c], id = o.ids(r0 + j, c); if (!$(id)) return; if (y != null) { v[id] = String(y); return; }
                if (!C.list) { v[id] = ''; return; } if (!all || !C.guess) return; var g = C.guess(r0 + j, x, true); v[id] = g || C.guess(r0 + j, null); (ask[c] = ask[c] || []).push(g ? 0 : r0 + j + 1); }); });      // the choice that stood in the row before is of another one
            if (all) for (var j = r0 + used; j < o.max; j++) o.cols.forEach(function (C, c) { var id = o.ids(j, c); if ($(id) && (!C.list || C.guess)) v[id] = C.list ? C.guess(j, null) : ''; });
            Object.keys(ask).forEach(function (c) { var n = ask[c].filter(Boolean), w = o.cols[c].name.toLowerCase(); r.notes.push(n.length ? w + ' of ' + (n.length === 1 ? o.what[0] : o.what[1]) + ' ' + n.join(', ') + ' is a guess: check it' : w + ' taken from the values: check it'); });
            var bad = r.bad.length ? ' Not read: ' + r.bad.slice(0, 3).join('; ') + (r.bad.length > 3 ? ' and ' + (r.bad.length - 3) + ' more' : '') + '.' : '';
            write(used + ' ' + (used === 1 ? o.what[0] : o.what[1]) + ' filled in.' + bad + (over ? ' ' + over + ' more did not fit, the table has ' + o.max + ' rows.' : '') + (r.notes.length ? ' ' + r.notes.join('; ').replace(/^./, function (c) { return c.toUpperCase(); }) + '.' : ''), v, 'These values stand there already.' + bad); if (o.done) o.done();
        }
        t.addEventListener('paste', function (e) {
            var d = e.clipboardData, x = d ? String(d.getData('text') || '') : '', f = e.target; if (!f || !f.matches || !f.matches('input,select') || !/[\t\n;]/.test(x.trim())) return; e.preventDefault(); e.stopPropagation(); var tr = f.closest('tr'), r0 = -1, c0 = 0;
            for (var j = 0; j < o.max; j++) for (var c = 0; c < o.cols.length; c++) if (o.ids(j, c) === f.id) { r0 = j; c0 = c; } if (!tr || r0 < 0) return;
            var r = get(x, c0); if (r.error || !r.rows.length) { UI.done('Nothing was pasted. ' + (r.error || 'There is no row in it') + '.'); return; } put(r, r0, false);
        }, true);
        if (!b) return { open: function () {} };
        var ta = b.querySelector('textarea'), say = b.querySelector('[role=alert]'), fi = b.querySelector('input[type=file]');
        function close() { if (b.hidden) return; b.hidden = true; if (back && back.isConnected !== false && back.focus) back.focus({ preventScroll: true }); }
        function go() { var r = get(ta.value, 0); if (r.error || !r.rows.length) { say.textContent = (r.error || 'There is no row in it') + '.'; ta.focus(); return; } if (!r.rows.some(function (x) { return x.some(function (y) { return y != null; }); })) { say.textContent = 'No value was read' + (r.bad.length ? ': ' + r.bad[0] : '') + '.'; return; } close(); if (o.put) o.put(r); else put(r, 0, true); ta.value = ''; }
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

    // ── small parts ──────────────────────────────────────────────────
    var LAST = null;      // the message with an Undo that stands there
    function show(o) { G.WTS_ui.done(o.text, { undo: function () { LAST = null; var s = o.back(), b = o.before; if (b) show(s ? { text: s.text + ' ' + b.first, first: b.first, back: b.back, before: b.before } : b); else if (s) G.WTS_ui.done(s.text, { undo: s.undo }); } }); o.msg = D.querySelector('.wts-msg'); LAST = o; }
    function standing() { return LAST && LAST.msg && LAST.msg.isConnected !== false ? LAST : null; }
    function offer(text, back) { show({ text: text, first: text, back: back, before: standing() }); }
    function nameOf(e) { var i = e.closest('.fg-item'), l = i && i.querySelector('label'); return (e.getAttribute('aria-label') || (l && l.textContent) || e.id).replace(/\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*$/, '').replace(/\s+/g, ' ').trim(); }
    function shown(e) { if (e.tagName === 'SELECT') { var o = e.options[e.selectedIndex]; return o ? o.textContent.trim() : ''; } var U = G.WTS_units; return U && U.displayValue ? U.displayValue(e) : e.value; }
    function write(text, next, none) {
        var K = G.WTS_perfkit, UI = G.WTS_ui, ids = Object.keys(next); if (!K || !UI) return false; var was = K.vals(ids);
        if (Object.keys(was).every(function (k) { var x = String(was[k]), y = String(next[k]); return x === y || (x !== '' && y !== '' && Math.abs(+x - +y) <= 1e-9 * Math.max(1, Math.abs(+y))); })) { if (!standing()) UI.done(none); return false; }
        K.put(next); var set = K.vals(ids);
        offer(text, function () {
            var now = K.vals(ids), typed = ids.filter(function (k) { return now[k] !== undefined && now[k] !== set[k] && now[k] !== was[k]; }), l = typed.map(function (k) { return nameOf($(k)) + ' ' + (shown($(k)) || 'empty'); }); K.put(was);
            return typed.length ? { text: 'Undone. Typed after it and out again: ' + l.slice(0, 3).join(', ') + (l.length > 3 ? ' and ' + (l.length - 3) + ' more' : '') + '.', undo: function () { K.put(now); } } : null;
        }); return true;
    }
    function closed(id, text) { var e = $(id), s = e && e.closest('.wts-fold'), v = s && s.querySelector('.wts-fold-b .wts-fold-v'); if (!v) return; if (!v.__own) { var n = v.cloneNode(false); n.__own = true; v.parentNode.replaceChild(n, v); v = n; } v.textContent = text; }
    function aside(d, title) {
        var s = D.createElement('section'); s.className = 'wts-fold'; s.innerHTML = '<button type="button" class="wts-fold-b"><span class="wts-fold-t"></span><span class="wts-fold-v"></span></button><div class="wts-fold-p"></div>'; d.parentNode.insertBefore(s, d); s.lastChild.appendChild(d);
        if (title) { s.querySelector('.wts-fold-t').textContent = title; G.WTS_ui.fold(s, { key: 'pgk_aside' }); } else { s.classList.add('wts-pane-off'); s.setAttribute('inert', ''); s.setAttribute('aria-hidden', 'true'); }
    }
    function lists(root, map) {
        var big = !!(G.matchMedia && G.matchMedia('(pointer:coarse)').matches);
        Object.keys(map || {}).forEach(function (id) { var e = $(id), g = e && e.closest('.fg-item'); if (!g || g.__wide) return; g.__wide = true; g.style.gridColumn = '1 / -1'; if (big) { g.style.gridTemplateColumns = 'minmax(0,1fr)'; e.style.gridColumn = '1 / -1'; g.style.rowGap = '2px'; } else g.style.gridTemplateColumns = map[id] + 'px minmax(0,1fr)'; });      // with the larger letters of a touch screen the name stands over it
        [].forEach.call(root.querySelectorAll('.wts-line select'), function (e) { e.title = shown(e); });
    }
    function notes(F) {
        F.res.forEach(function (r) { var l = [].filter.call(r.querySelectorAll('.wts-fold'), function (x) { return /^Method and limits/.test((x.querySelector('.wts-fold-t') || x).textContent); }); l.slice(1).forEach(function (x) { var p = x.querySelector('.wts-fold-p'), q = l[0].querySelector('.wts-fold-p'); while (p && p.firstChild) q.appendChild(p.firstChild); x.remove(); }); });
    }
    function wrong(F) { if (F.panes) [].forEach.call(F.root.querySelectorAll('.input-err'), function (e) { var p = e.closest('[data-wts-pane]'); if (p && F.root.contains(p)) p.getAttribute('data-wts-pane').split(/\s+/).forEach(function (t) { F.panes.mark(t, 'bad', 'an entry is not right'); }); });
        var l = F.root.querySelectorAll('.val-error li'), U = G.WTS_units, e = [].filter.call(F.root.querySelectorAll('.input-err'), function (x) { return shown(x) !== '' && x.getClientRects().length; })[0];      // a phone: the lines stand far below the fields, so one is said at its field too
        if (l.length === 1 && e && U && U.entryNote && l[0].getClientRects().length && l[0].getBoundingClientRect().top > G.innerHeight) U.entryNote(e, l[0].textContent);
    }
    function opening(ids) {
        var U = G.WTS_units, same = true, go = function () { same = ids.every(function (id) {
            var e = $(id); if (!e) return true; if (e.type === 'checkbox') return e.checked === e.defaultChecked; if (e.tagName === 'SELECT') { var o = e.options, d = 0; [].forEach.call(o, function (x, i) { if (x.defaultSelected) d = i; }); return e.selectedIndex === d; }
            var a = String(e.value).trim(), b = String(e.defaultValue).trim(); return a === b || (e.type === 'number' && a !== '' && b !== '' && Math.abs(+a - +b) <= 1e-9 * Math.max(1, Math.abs(+b)));
        }); }; if (U && U.runCanonical) U.runCanonical(go); else go(); return same;
    }
    function example(boxes, on) { [].forEach.call(boxes || [], function (b) { if (!b) return; if (on) b.setAttribute('data-rp-example', ''); else b.removeAttribute('data-rp-example'); }); }
    G.WTS_gridPaste = { opening: opening, example: example, read: read, box: box, mount: mount, cells: cells, write: write, offer: offer, closed: closed, aside: aside, lists: lists, wrong: wrong, notes: notes };
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, P = G.WTS_gridPaste, bad = [], j = JSON.stringify, C = [{ name: 'A', names: ['alpha'] }, { name: 'B' }];
    if (j(P.cells('1\t2\n3\t4')) !== '[["1","2"],["3","4"]]' || j(P.cells('49,95 78,2\n49,96 78,2')) !== '[["49,95","78,2"],["49,96","78,2"]]' || j(P.cells('a,b\n1,2')) !== '[["a","b"],["1","2"]]') bad.push('cells');
    if (j(P.read('B;Alpha\n2;1', C).rows) !== '[[1,2]]') bad.push('heading in another order');
    if (j(P.read('1 5 6\n2 7 8', C).rows) !== '[[5,6],[7,8]]') bad.push('number of the row in front');
    var a = P.read('Run;Alpha;B\n1;5;6\nAverage;5;6', C), q = P.read('1 5 6\n2 7 8\nAvg. 6 7', C); if (j(a.rows) !== '[[5,6]]' || !/Average.*not a row/.test(a.notes[0]) || j(q.rows) !== '[[5,6],[7,8]]') bad.push('line of averages');
    if (!P.read('x;y\n1;2', C).error || P.read('1;q', C).bad.length !== 1) bad.push('refused in words');
    if (bad.length) { if (typeof console !== 'undefined') console.error('[gridPaste self-test] FAILED: ' + bad.join(', ')); if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1; }
    else if (typeof console !== 'undefined') console.log('[gridPaste self-test] 5/5 checks passed');
})();
