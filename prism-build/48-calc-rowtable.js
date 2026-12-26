// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 helper module (no page): WTS_rowTable — the look of pages whose table of fields takes the full width (release 6.6, docs/UI-PLAN.md 5.2):
// Line Heat Loss, Hydrate Management, Pipe Service Life. Only a style sheet, scoped to two classes; nothing in here calculates or listens.
//   .rt-page   on the root of a frame of WTS_pageKit: the empty left side takes no room, so what stands "over the results" has the whole width
//   .rt        on a table with fields: numbers on one line, a dead field pale; on the phone one compact card per row, three values abreast
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null, P = '.main[data-w=s] table.rt.wts-stack ';
    var CSS = '.rt-page .wts-io{--wts-in:0px;gap:0}.rt-page .wts-in{min-height:4px;flex:0 0 0px}.main[data-w=s] .rt-page .wts-in{flex:1 1 100%}' +
        '.rt-page .pgk-say{display:flex;flex-wrap:wrap;align-items:center;gap:2px 14px}.rt-page .pgk-say>.wts-b{height:26px;min-height:0}.rt-page .pgk-say>.wts-fold{margin:0}.pgk table.rt tr.wts-row-off{display:none!important}' +
        '.pgk table.rt :is(input,select).input-err{border-color:var(--red);background:rgba(248,81,73,.06)}' +
        '.pgk .dtable.rt-n td:not(:first-child){white-space:nowrap}' +
        P + 'tr:not(.wts-stack-head){display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 8px;padding:7px 10px 9px;margin:0 0 8px}' + P + 'tr>td{display:block;height:auto;padding:0;border:0;text-align:left}' + P + 'tr>td:empty{display:none}' + P + 'td.pgk-name,' + P + 'td.rt-1{grid-column:1/-1}' + P + 'td.rt-2{grid-column:span 2}' + P + 'td.wts-stack-title.rt-no{display:none}' +
        P + 'td[data-label]::before{display:block;max-width:none;padding:0;text-transform:none;letter-spacing:0;font-size:11px;line-height:14px;font-weight:400;color:var(--text2)}' + P + 'td>:is(select,input){width:100%!important;max-width:100%}' +
        '@media (pointer:coarse){.rt-page .pgk-say>.wts-b{height:36px}}';
    function css() { if (!D || !D.head || !D.createElement || D.getElementById('wts_rowtable_css')) return; var s = D.createElement('style'); s.id = 'wts_rowtable_css'; s.textContent = CSS; D.head.appendChild(s); }
    G.WTS_rowTable = { css: css };
})();

// === SELF-TEST ===
(function () { var G = (typeof window !== 'undefined') ? window : globalThis; if (typeof console !== 'undefined') console[G.WTS_rowTable && G.WTS_rowTable.css ? 'log' : 'error']('[rowTable self-test] ' + (G.WTS_rowTable ? '1/1 checks passed' : 'FAILED')); })();
