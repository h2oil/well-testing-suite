// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 helper module (no page): WTS_rowTable — the look of pages whose table of fields takes the full width (release 6.6, docs/UI-PLAN.md 5.2):
// Line Heat Loss, Hydrate Management, Pipe Service Life. A style sheet, scoped to two classes, and names for the search box; nothing in here calculates or listens.
//   .rt-page   on the root of a frame of WTS_pageKit: the empty left side takes no room, so what stands "over the results" has the whole width
//   names()    gives the fields of such a table a name for the search box
//   .rt        on a table with fields: numbers on one line, a dead field pale; on the phone one compact card per row, three values abreast
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null, P = '.main[data-w=s] table.rt.wts-stack ';
    var CSS = '.rt-page .wts-io{--wts-in:0px;gap:0}.rt-page .wts-in{min-height:4px;flex:0 0 0px}.main[data-w=s] .rt-page .wts-in{flex:1 1 100%}' +
        '.rt-page .pgk-say{display:flex;flex-wrap:wrap;align-items:center;gap:2px 14px}.rt-page .pgk-say>.wts-b{height:26px;min-height:0}.rt-page .pgk-say>.wts-fold{margin:0}.pgk table.rt tr.wts-row-off{display:none!important}' +
        '.pgk table.rt :is(input,select).input-err{border-color:var(--red);background:rgba(248,81,73,.06)}' +
        // a cell that belongs to the other tab (data-wts-pane): out of the table, still there for report, autosave and search
        '.pgk table.rt tr{position:relative}.pgk table.rt tr>:is(td,th).wts-pane-off{position:absolute!important;width:0!important;height:0!important;min-width:0!important;padding:0!important;border:0!important;overflow:hidden!important}' +
        '.pgk .dtable.rt-n td:not(:first-child){white-space:nowrap}' +
        '.main[data-w=s] .rt-page .wts-ans>:first-child:nth-last-child(odd){grid-column:1/-1}' + P + 'tr:not(.wts-stack-head){display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 8px;padding:7px 10px 9px;margin:0 0 8px}' + P + 'tr>td{display:block;height:auto;padding:0;border:0;text-align:left}' + P + 'tr>td:empty{display:none}' + P + 'td.pgk-name,' + P + 'td.rt-1{grid-column:1/-1}' + P + 'td.rt-2{grid-column:span 2}' + P + 'td.wts-stack-title.rt-no{display:none}' +
        P + 'td[data-label]::before{display:block;max-width:none;padding:0;text-transform:none;letter-spacing:0;font-size:11px;line-height:14px;font-weight:400;color:var(--text2)}' + P + 'td>:is(select,input){width:100%!important;max-width:100%}' +
        '@media (pointer:coarse){.rt-page .pgk-say>.wts-b{height:36px}}';
    function css() { if (!D || !D.head || !D.createElement || D.getElementById('wts_rowtable_css')) return; var s = D.createElement('style'); s.id = 'wts_rowtable_css'; s.textContent = CSS; D.head.appendChild(s); }
    // the fields of a table by name in the search box (Ctrl+K): "Design P · Choke → Heater"; called while the columns stand under their own headings
    function names(t, rowName) {
        var h = t && t.rows && t.rows[0]; if (!h) return; var head = function (c) { var x = c && c.firstChild ? (c.firstChild.nodeType === 3 ? c.firstChild.nodeValue : c.firstChild.textContent) : ''; return String(x || '').replace(/\s*\(.*$/, '').replace(/\s+/g, ' ').trim(); };
        [].forEach.call(t.querySelectorAll('tbody tr'), function (r, i) { [].forEach.call(r.cells, function (c, k) { var e = c.querySelector('input,select'), n = head(h.cells[k]); if (e && n) e.setAttribute('data-find', n + ' · ' + rowName(r, i)); }); });
    }
    G.WTS_rowTable = { css: css, names: names };
})();

// === SELF-TEST ===
(function () { var G = (typeof window !== 'undefined') ? window : globalThis; if (typeof console !== 'undefined') console[G.WTS_rowTable && G.WTS_rowTable.css ? 'log' : 'error']('[rowTable self-test] ' + (G.WTS_rowTable ? '1/1 checks passed' : 'FAILED')); })();
