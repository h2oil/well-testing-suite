// UI plan 6.3 — REFERENCE of the shell: header, left menu, reminder line, compact rows, dashboard, help beside the page, print. Needs kit-ref.js loaded before it.
// Loaded into the RUNNING page: the controls in the header are the real ones (same nodes, ids, listeners), moved into the new places. In the build the render functions
// print the classes used here and no inline styles; so there is no !important and no size on an id (the iPhone rules must be able to win).
(function () {
  'use strict';
  var D = document, G = window, $ = function (i) { return D.getElementById(i); };
  var CSS = `
/* ── 1. header: one row, 52 px (44 in a low window) ── */
.main{--wts-head:52px;min-width:0}.main[data-h=low],.main[data-h=min]{--wts-head:44px}
.page-header{position:relative;z-index:60;display:flex;align-items:center;flex-wrap:nowrap;gap:8px;flex:none;min-height:calc(var(--wts-head) + var(--wts-it,0px));padding:var(--wts-it,0px) 16px 0;box-sizing:border-box}
.page-header .pg-head{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:8px}
.page-header .pg-head>div{display:contents}.page-header .pg-head>.pg-help{order:1}.page-header .pg-head p{order:3}.page-header .pg-head .v5-stale-chip{order:2}.pg-head>.pg-hub{order:0}
.page-header h2{font-size:18px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:0 1 auto}
.page-header p{margin:0;font-size:12px;color:var(--text3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1 1 0;display:none}
.page-header .pg-help{margin:0}
.page-header .v5-stale-chip{margin:0;flex:0 100000 auto;min-width:26px;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;line-height:18px}
.page-actions{display:flex;align-items:center;flex:none;flex-wrap:nowrap;gap:8px;margin:0}
.wts-m,.wts-mw.wts-m{position:relative;display:inline-flex;align-items:stretch;gap:0;padding:0;border:0;background:none}
.wts-b{height:32px;min-height:0;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 10px;border:1px solid var(--border);border-radius:6px;background:var(--bg3);color:var(--text);font:inherit;font-size:12px;font-weight:500;line-height:1;cursor:pointer;white-space:nowrap;box-sizing:border-box}
.wts-b[aria-expanded=true]{border-color:var(--accent);color:var(--accent)}
.wts-b--l{border-radius:6px 0 0 6px}.wts-b--r{min-width:28px;border-radius:0 6px 6px 0;border-left:0;padding:0 8px}
.wts-b--ic{width:32px;padding:0;font-size:15px;flex:none}
.wts-dot{width:9px;height:9px;border-radius:50%;box-sizing:border-box;flex:none;border:1.5px solid var(--text2);background:none}.wts-dot.is-file{border-color:var(--green);background:var(--green)}.wts-dot.is-changed{border-color:var(--yellow);background:linear-gradient(90deg,var(--yellow) 50%,transparent 50%)}
.wts-b.is-err{border-color:var(--red);color:var(--red);font-weight:600}
.wts-p{position:absolute;top:calc(100% + 6px);right:0;min-width:236px;max-width:min(360px,calc(100vw - 32px));max-height:calc(100vh - 72px);overflow:auto;background:var(--bg2);border:1px solid var(--border);border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.5);padding:6px;z-index:300;font-size:13px;color:var(--text)}
.wts-p[hidden]{display:none}
.wts-row{display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%;min-height:34px;padding:0 10px;border:0;border-radius:5px;background:none;color:var(--text);font:inherit;font-size:13px;font-weight:400;text-align:left;cursor:pointer;box-sizing:border-box}
.wts-row:focus-visible{background:var(--bg4)}
.wts-row small{color:var(--text3);font-size:11px;text-align:right}
.wts-h{padding:6px 10px 2px;font-size:11px;color:var(--text3)}
.wts-sep{border:0;border-top:1px solid var(--border);margin:5px 0}
.wts-well{height:32px;width:auto;max-width:160px;min-height:0;padding:0 6px 0 9px;border:1px solid var(--border);border-radius:6px 0 0 6px;background:var(--bg3);color:var(--text);font:inherit;font-size:12px;font-weight:500;cursor:pointer;text-overflow:ellipsis}
.main[data-w=xl] .wts-well{max-width:260px}
.wts-b--qr{background:var(--blue-fill,#1f6feb);border-color:var(--blue-fill,#1f6feb);color:#fff;font-weight:600}.wts-b--qr.wts-b--r{border-left:1px solid rgba(255,255,255,.28)}.wts-b--qr[aria-expanded=true]{color:#fff}
.wts-units{display:grid;grid-template-columns:1fr 1fr;gap:6px 0;margin:4px 10px 8px}.wts-units>.btn{height:32px;justify-content:center;padding:0;border-radius:0;font-size:12px}.wts-units>.btn:first-of-type{border-radius:6px 0 0 6px}.wts-units>.btn:last-of-type{border-radius:0 6px 6px 0;border-left:0}.wts-units>select{grid-column:1/-1;width:100%;max-width:none;height:32px;margin:0;font-size:12px}.wts-units>span{display:none}
.wts-dc{height:32px;margin:0 10px 8px;padding:0 12px}
/* the text of these two buttons is written by a host patch and stays byte for byte ("⚲ Search", "⚙"): the word is taken away and added here */
.v5-hdr-btn{width:32px;height:32px;min-height:0;padding:0;border-radius:6px;background:var(--bg3);color:var(--text);font-size:15px;flex:none}
.v5-hdr-btn[title^=Search]{font-size:0}.v5-hdr-btn[title^=Search]::before{content:"⚲";font-size:15px}
.page-header .pg-more{display:none}
.pg-rest,.pg-rest2,.rest-two{display:contents}
.wts-w,.rest-well,.u-long{display:none}.main[data-w=xl] .u-long{display:inline}
.main[data-w=xl] .page-header p{display:block}
.main[data-w=l] .page-header h2{font-size:17px}
.export-btns{flex-wrap:nowrap;gap:0}
.hub-tabs{flex:none;padding:4px 16px 0;min-height:32px;box-sizing:border-box}.hub-tabs-title{display:none}.hub-tab{padding:5px 12px;min-height:0;font-size:12.5px;line-height:16px}
/* a low window: the hub tabs are a ▾ behind the title */
.pg-hub{display:none}.main[data-h=low] .hub-tabs:not(.hidden),.main[data-h=min] .hub-tabs:not(.hidden){display:none}.main[data-h=low] .hub-tabs:not(.hidden)~.pg-hub-x,.main[data-h=low].has-hub .pg-hub,.main[data-h=min].has-hub .pg-hub{display:inline-flex}
.page-body{padding:10px 16px calc(12px + var(--wts-ib,0px))}
/* m (600-999): Well · Save · ⋯ ;  s (< 600): Well · ⋯   the rest lies open in one panel */
.main[data-w=m] .page-header .pg-more,.main[data-w=s] .page-header .pg-more{display:inline-flex;height:32px;min-width:36px;padding:0 9px;border:1px solid var(--border);border-radius:6px;background:var(--bg3);color:var(--text);font-size:15px;align-items:center;justify-content:center;margin:0;flex:none}
.main .page-header.ph-more .pg-more{color:var(--accent);border-color:var(--accent)}
.main[data-w=m] .pg-rest2,.main[data-w=s] .pg-rest{display:none}
.main[data-w=m] .ph-more .pg-rest2,.main[data-w=s] .ph-more .pg-rest{display:block;position:absolute;top:calc(100% + 4px);max-height:calc(100vh - 130px);max-height:calc(100dvh - 130px);overflow:auto;background:var(--bg2);border:1px solid var(--border);border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.5);padding:8px;z-index:300}
.main[data-w=m] .ph-more .pg-rest2{right:16px;width:330px}.main[data-w=s] .ph-more .pg-rest{left:8px;right:8px}.main[data-w=s] .pg-rest2{display:block;margin-top:8px}
.main[data-w=s] .page-header{padding-left:12px;padding-right:12px;gap:6px}.main[data-w=s] .page-header h2{font-size:16px}.main[data-w=s] .page-header .pg-explain{display:none}
.main[data-w=s] .hub-tabs{padding:4px 12px 0}.main[data-w=s] .page-body{padding-left:12px;padding-right:12px;padding-bottom:calc(24px + var(--wts-ib,0px))}
.main[data-w=s] .wts-well{max-width:120px;border-radius:6px}.main[data-w=s] .wts-well-b{display:none}
.main[data-w=s] .rest-well{display:flex;border:1px solid var(--border);margin-bottom:8px;height:38px}
.main:is([data-w=m],[data-w=s]) .pg-rest2 .wts-m{display:block}
.main:is([data-w=m],[data-w=s]) .pg-rest2 .export-btns[style*=none]{display:none}
.main:is([data-w=m],[data-w=s]) .pg-rest2 :is(.wts-m:not(.wts-qr)>.wts-b--r,.wts-b--menu){display:none}
.main:is([data-w=m],[data-w=s]) .pg-rest2 .wts-p{position:static;display:block;max-width:none;min-width:0;max-height:none;overflow:visible;border:0;border-radius:0;box-shadow:none;padding:0;background:none}
.main:is([data-w=m],[data-w=s]) .pg-rest2 :is(.wts-b,.v5-hdr-btn){width:100%;height:38px;justify-content:center;border-radius:6px;display:inline-flex;align-items:center;gap:7px;font-size:12px}
.main:is([data-w=m],[data-w=s]) .pg-rest2 .v5-hdr-btn[title^=Search]::before{content:none}
.main:is([data-w=m],[data-w=s]) .pg-rest2 .v5-hdr-btn:not([title^=Search])::after{content:"Settings"}
.main:is([data-w=m],[data-w=s]) .pg-rest2>*+*{margin-top:8px}
.main:is([data-w=m],[data-w=s]) .pg-rest2 .export-btns .wts-p{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;margin-top:4px}
.main:is([data-w=m],[data-w=s]) .pg-rest2 .export-btns .wts-row,.main[data-w=s] .pg-rest .wts-file-p .wts-row{border:1px solid var(--border);justify-content:center;font-size:12px}
.main:is([data-w=m],[data-w=s]) .pg-rest2 .export-btns :is(small,.wts-sep){display:none}
.main:is([data-w=m],[data-w=s]) .pg-rest2 :is(.wts-qr,.rest-two){display:flex;gap:4px}
.main:is([data-w=m],[data-w=s]) .pg-rest2 .wts-qr .wts-b{width:auto;flex:1 1 0;border-left:0}.main:is([data-w=m],[data-w=s]) .pg-rest2 .wts-qr .wts-b--l{flex-grow:2}
.main:is([data-w=m],[data-w=s]) .pg-rest2 .wts-w{display:inline}.main:is([data-w=m],[data-w=s]) .pg-rest2 .wts-ar{display:none}
.main[data-w=s] .pg-rest .wts-file{display:block}.main[data-w=s] .pg-rest .wts-file>.wts-b--l{width:100%;height:38px;border-radius:6px}.main[data-w=s] .pg-rest .wts-file>.wts-b--r{display:none}
.main[data-w=s] .pg-rest .wts-file-p{position:static;display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;max-width:none;min-width:0;border:0;border-radius:0;box-shadow:none;padding:4px 0 0;background:none;max-height:none;overflow:visible}
.main[data-w=s] .pg-rest .wts-file-p :is(.wts-status-l,.wts-sep){grid-column:1/-1}
.mob-well{flex:1 1 0;min-width:0;text-align:right;font-size:11px;line-height:14px;color:var(--text2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.wts-status-l{display:flex;flex-wrap:wrap;gap:4px 8px;padding:6px 10px;font-size:11px;color:var(--text3)}
/* reminder line: 34 px, in the flow, one at a time */
.pg-note{display:flex;align-items:center;gap:8px;flex:none;height:34px;padding:0 16px;background:var(--bg2);border-bottom:1px solid var(--border);font-size:12.5px;color:var(--text)}.pg-note:empty{display:none}.pg-note-t{flex:1 1 0;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pg-note .wts-b,.pg-note .btn{height:26px;min-height:0;flex:none}.pg-note .btn{font-size:12px;font-weight:500;padding:0 10px;background:var(--bg3);color:var(--text);border:1px solid var(--border)}
/* a bar made elsewhere (backup, 15 °C, new version) with its own ids and buttons; on the phone the line grows, so no text is cut */
.pg-note-in{display:contents}.pg-note-in>span{flex:1 1 0;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.main[data-w=s] .pg-note{height:auto;min-height:34px;padding:4px 12px}.main[data-w=s] :is(.pg-note-t,.pg-note-in>span){white-space:normal}
@media (hover:hover){.wts-b:hover,.v5-hdr-btn:hover{border-color:var(--accent);color:var(--accent)}.wts-b--qr:hover{color:#fff}.wts-row:hover{background:var(--bg4)}}
@media (pointer:coarse){.wts-b,.wts-well,.v5-hdr-btn{height:36px}.wts-well{font-size:16px}.wts-b--r{min-width:40px}.wts-b--ic,.v5-hdr-btn{width:40px}.wts-row{min-height:40px}.wts-units>*,.wts-dc{height:40px}.wts-units>select{font-size:16px}.pg-note{height:42px}.main[data-w=s] .pg-note{min-height:42px}.pg-note .wts-b,.pg-note .btn{height:36px}}
/* ── 2. the left menu: shown | hidden ── */
.sb-hide-btn,.nav-open-btn{display:none}
@media (min-width:769px){
  .sidebar-brand{position:relative}
  .sb-hide-btn{display:inline-flex;align-items:center;justify-content:center;position:absolute;top:8px;right:8px;height:28px;min-width:28px;min-height:0;padding:0;border:1px solid transparent;border-radius:6px;background:none;color:var(--text2);font:inherit;font-size:12px;cursor:pointer;gap:6px}
  .sb-hide-btn:hover,.sb-hide-btn:focus-visible{border-color:var(--border);background:var(--bg2);color:var(--accent)}
  .sb-hide-btn .sb-keep{display:none}
  body.nav-off .sidebar{display:none}
  body.nav-off .nav-open-btn{display:inline-flex}
  body.nav-off.nav-pop .sidebar{display:flex;position:fixed;left:0;top:0;bottom:0;width:calc(250px + env(safe-area-inset-left));min-width:calc(250px + env(safe-area-inset-left));z-index:120;box-shadow:16px 0 40px rgba(0,0,0,.6)}
  body.nav-off.nav-pop .sb-hide-btn{top:6px;height:26px;padding:0 8px;border-color:var(--border);background:var(--bg3);color:var(--text)}
  body.nav-off.nav-pop .sb-hide-btn .sb-keep{display:inline}
}
@media (min-width:769px) and (pointer:coarse){.sb-hide-btn{height:40px;min-width:40px;top:4px;right:4px}body.nav-off.nav-pop .sb-hide-btn{height:36px}}
/* popped menu in a very low window: search and Keep open on one line, no logo, version, links */
@media (min-width:769px) and (max-height:520px){body.nav-off.nav-pop .sidebar-brand{position:static;padding:0;border:0;min-height:0}body.nav-off.nav-pop .sidebar-brand>:not(.sb-hide-btn){display:none}body.nav-off.nav-pop .sb-search{padding-right:112px}body.nav-off.nav-pop .sb-hide-btn{top:calc(8px + env(safe-area-inset-top));right:8px;height:34px}}
/* narrow and very low (small phone sideways, 200 % zoom): the logo bar goes, its ☰ stands in the header */
@media (max-width:768px) and (max-height:480px){.mob-header{display:none}.nav-open-btn{display:inline-flex}}
/* ── 3. compact cards, fields, results: all pages ── */
.card{padding:12px 14px;margin-bottom:10px}
.card-title{font-size:12.5px;margin-bottom:8px;padding-bottom:6px}
.fg,.fg-grid{grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px 12px}
.fg-item label{font-size:11px;margin-bottom:3px}
.fg-item input:where(:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])),.fg-item select{height:30px;padding:4px 9px}
.rbox{padding:10px 14px;margin-top:10px}
.rbox-title{font-size:13px;margin-bottom:6px}
.rrow{padding:3.5px 0;max-width:560px}.rrow .rv{font-size:13px}
.rbox>div:not([class]),.wts-v{max-width:900px}
.dtable th{padding:4px 8px}.dtable td{padding:4px 8px}
.cols-2,.cols-3{gap:12px}.cols-2>*,.cols-3>*{min-width:0}
.btn{padding:7px 14px;font-size:12.5px}.btn-row{margin-top:10px}
.tabs{max-width:100%;overflow-x:auto}.card,.rbox{min-width:0}
@media (pointer:coarse){.fg-item input:where(:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])),.fg-item select,.page-body .dtable :is(input,select){height:36px;font-size:16px}}
@media (max-width:768px){.fg,.fg-grid,.cols-2,.cols-3{grid-template-columns:minmax(0,1fr)}}
/* ── 4. dashboard: the same tiles as rows ── */
.dash-list{columns:4;column-gap:12px}.main[data-w=l] .dash-list{columns:3}.main[data-w=m] .dash-list{columns:2}.main[data-w=s] .dash-list{columns:1}
.dash-list .dash-sec{break-inside:avoid;margin:0 0 10px;background:var(--bg3);border:1px solid var(--border);border-radius:8px;padding:8px 6px 6px}
.dash-list .dash-group-h{margin:0 8px 4px;font-size:11px}.dash-list .dash-grid{display:block}
.dash-list .dash-card{display:flex;align-items:center;gap:8px;padding:0 34px 0 8px;height:29px;margin:0;border:0;background:none;border-radius:5px}
.dash-list .dash-card>*{margin:0}.dash-list .dc-icon{font-size:14px;width:18px;text-align:center;flex:none}.dash-list .dash-card p,.dash-list .dash-card .dc-badge{display:none}
.dash-list .dash-card h3{margin:0;font-size:13px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dash-list .dash-card .dc-fav{top:0;right:4px;width:28px;height:28px;font-size:14px}
.dash-tools{margin-bottom:10px}.dash-hint{display:none}
.v5-dash{display:flex;flex-wrap:wrap;align-items:center;gap:4px 18px;padding:6px 12px}.v5-dash>.card-title{margin:0;padding:0;border:0}.v5-dash .v5-dash-row{display:flex;align-items:center;gap:6px;margin:0;padding:0;border:0}.v5-dash .v5-dash-k{width:auto;min-width:0}
@media (hover:hover){.dash-list .dash-card:hover{background:var(--bg4);transform:none;box-shadow:none}}
@media (pointer:coarse){.dash-list .dash-card{height:36px}.dash-list .dash-card .dc-fav{height:36px;width:36px}}
/* ── 5. help beside the page from 760 px on, a sheet below ── */
.help-dock{flex:0 0 clamp(320px,calc(100vw - 480px),400px);min-width:0;display:flex;flex-direction:column;background:var(--bg2);border-left:1px solid var(--border);overflow:hidden;padding-top:var(--wts-it,0px)}
.help-dock[hidden]{display:none}.help-dock-b{flex:1 1 0;overflow:auto;padding:12px 14px calc(12px + var(--wts-ib,0px))}
@media (max-width:759px){.help-dock{position:fixed;left:0;right:0;bottom:0;height:62%;z-index:90;border-left:0;border-top:2px solid var(--accent);border-radius:14px 14px 0 0;padding-top:0}.help-dock.is-full{height:calc(100% - 48px)}}
`;
  // Order in the build: this CSS, then the CSS of kit-ref.js, then the print block. The print block must stand last.
  var PRINT = `
/* ── 6. Ctrl+P ── */
@media print{:root{--bg0:#fff;--bg1:#fff;--bg2:#fff;--bg3:#fff;--bg4:#eee;--border:#999;--border-light:#777;--text:#111;--text2:#333;--text3:#555;--green:#14692a;--yellow:#7a5200;--red:#b3261e;--blue:#1b4f91}html,body{height:auto;overflow:visible;display:block}.sidebar,.mob-header,.page-actions,.page-header .pg-more,body .nav-open-btn,.pg-help,.pg-hub,.wts-bar,.wts-u,.help-dock,.hub-tabs,.pg-note,.save-flash,.skip-link,.wts-msg,.wts-setbox{display:none}
.main,.page-body{display:block;overflow:visible;height:auto}.page-header{display:block;padding:0 0 6px;min-height:0}.page-header h2{white-space:normal;overflow:visible}
.wts-top{position:static}.wts-strip,.main[data-w] .wts-strip,.wts-ans,.main[data-w] .wts-ans{display:grid;grid-auto-flow:row;grid-template-columns:repeat(4,minmax(0,1fr))}.card,.rbox,.chart-wrap{break-inside:avoid}
.wts-strip.is-short>.wts-pane-off{height:auto!important;overflow:visible!important;padding:4px 8px 5px!important;border-bottom-width:1px!important}.wts-strip-all{display:none}}   /* a folded strip prints all its values */
`;
  function mk(t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function plain(e) { if (!e) return e; e.removeAttribute('style'); [].forEach.call(e.querySelectorAll('[style]'), function (x) { x.removeAttribute('style'); if (x.type === 'file') x.hidden = true; }); return e; }      // trial only: the build prints no inline styles
  var U = function () { return G.WTS_ui; };

  function header() {
    var ph = D.querySelector('.page-header'), pa = ph.querySelector('.page-actions'); ph.removeAttribute('style'); pa.removeAttribute('style');
    // file: Save stays outside, the rest goes under ▾
    var tb = D.querySelector('[data-wts-project-toolbar]');
    if (tb && !tb.querySelector('.wts-file-p')) {
      tb.className = 'wts-m wts-file'; var word = tb.firstElementChild; plain(tb); word.style.display = 'none';
      var sv = tb.querySelector('[data-act=save]'); sv.className = 'wts-b wts-b--l'; sv.innerHTML = '<span class="wts-dot" aria-hidden="true"></span><span data-role="savetxt">Save</span>'; sv.setAttribute('aria-label', 'Save, no project file yet');
      var ar = mk('button', 'wts-b wts-b--r', '▾'); ar.type = 'button'; ar.setAttribute('aria-label', 'File: new, open, save as'); ar.title = 'New, open, save as';
      var p = mk('div', 'wts-p wts-file-p'); var st = tb.querySelector('[data-role=status]'); st.classList.add('wts-status-l'); st.textContent = 'Well 1 · No project file yet. Kept in this browser, last change 06:10';
      p.appendChild(st); [['new', 'New project'], ['open', 'Open…'], ['saveas', 'Save as…']].forEach(function (x) { var b = tb.querySelector('[data-act=' + x[0] + ']'); b.className = 'wts-row'; b.textContent = x[1]; p.appendChild(b); });
      var it = tb.querySelector('[data-role=items]'); if (it) { p.appendChild(mk('hr', 'wts-sep')); p.appendChild(it); }
      tb.insertBefore(sv, tb.firstChild); tb.insertBefore(ar, sv.nextSibling); tb.insertBefore(p, ar.nextSibling); U().menu(ar, p, {});
    }
    // units
    var uh = $('wts_unit_toggle_host'), um = mk('div', 'wts-m'); var ub = mk('button', 'wts-b wts-b--menu', '<span><span class="u-txt">Field</span><span class="u-long"> units</span> ▾</span>'); ub.type = 'button'; ub.title = 'Units, standard conditions, number format';
    var up = mk('div', 'wts-p'); up.setAttribute('role', 'group'); up.setAttribute('aria-label', 'Units'); up.appendChild(mk('div', 'wts-h', 'Units')); plain(uh);
    var ut = $('wts_unit_toggle'); if (ut) ut.classList.add('wts-units'); var dc = $('wts_dec_comma'); if (dc) dc.classList.add('wts-dc');
    // exports
    var ex = $('exportBtns'), eb = [].slice.call(ex.querySelectorAll('button')), by = {}; eb.forEach(function (b) { by[b.textContent.replace(/[^A-Za-z ]/g, '').trim()] = b; });
    ex.classList.add('wts-m'); ex.style.gap = ''; var pdf = by.PDF; pdf.className = 'wts-b wts-b--l'; pdf.textContent = 'PDF';
    var ea = mk('button', 'wts-b wts-b--r', '▾'); ea.type = 'button'; ea.setAttribute('aria-label', 'More exports'); ea.title = 'Workbook, charts, CSV, JSON, copy';
    var ep = mk('div', 'wts-p'); [['Workbook', 'Workbook', '.xlsx'], ['PNG', 'Charts', '.png'], ['CSV', 'CSV table', '.csv'], ['JSON', 'JSON data', '.json'], ['Copy results', 'Copy results', '']].forEach(function (x, i) { var b = by[x[0]]; if (!b) return; if (i === 4) ep.appendChild(mk('hr', 'wts-sep')); b.className = 'wts-row'; b.innerHTML = '<span>' + x[1] + '</span><small>' + x[2] + '</small>'; ep.appendChild(b); });
    ex.innerHTML = ''; ex.append(pdf, ea, ep); U().menu(ea, ep, {});
    // well: the native list and ⋯ as one split control
    var wh = $('wts_well_host'), wl = $('wts_well_select'), wb = $('wts_well_menu_btn'); if (wl) { var wm = wl.closest('.wts-mw') || wl.parentNode; [].forEach.call(wm.querySelectorAll('label'), function (l) { l.style.display = 'none'; }); wm.removeAttribute('style'); wm.classList.add('wts-m'); wl.removeAttribute('style'); wl.className = 'wts-well'; wl.setAttribute('aria-label', 'Well'); wb.removeAttribute('style'); wb.className = 'wts-b wts-b--r wts-well-b'; }
    // quick report
    var qr = $('wts_quick_report_host'), qb = qr.querySelectorAll('button'); if (qb.length) { [].forEach.call(qr.children, function (c) { if (c.tagName !== 'BUTTON') plain(c); }); var qh = qb[0].parentNode; qh.classList.add('wts-m', 'wts-qr'); qh.removeAttribute('style'); qb[0].removeAttribute('style'); qb[0].className = 'wts-b wts-b--l wts-b--qr'; if (qb[1]) { qb[1].removeAttribute('style'); qb[1].className = 'wts-b wts-b--r wts-b--qr'; qb[1].innerHTML = '<span class="wts-ar">▾</span><span class="wts-w">Templates…</span>'; } }
    // order in the row
    var rest = mk('div', 'pg-rest'), rest2 = mk('div', 'pg-rest2'); rest.id = 'pgRest'; rest2.id = 'pgRest2';
    var acct = $('wts_account_host'), file = $('wts_project_toolbar_host'), pal = $('wtsPalBtn'), set = $('wtsSetBtn'), more = $('pgMoreBtn'); pal.removeAttribute('style'); set.removeAttribute('style');
    up.appendChild(uh); um.append(ub, up); U().menu(ub, up, { group: true });
    var two = mk('div', 'rest-two'); two.append(pal, set); var rw = mk('button', 'wts-row rest-well', '<span>Well: new, copy, rename, compare…</span>'); rw.type = 'button'; rw.addEventListener('click', function (e) { e.stopPropagation(); $('wts_well_menu_btn').click(); });
    rest2.append(um, ex, qr, two); rest.append(rw, file, rest2); pa.innerHTML = ''; if (acct) pa.appendChild(acct); pa.append(wh, rest);
    // ⋯ of the narrow forms: in the page before the panel it opens, in sight at the right end
    more = more.cloneNode(false); $('pgMoreBtn').remove(); more.textContent = '⋯'; more.title = 'Save, units, PDF, reports, settings'; more.setAttribute('aria-label', more.title); pa.insertBefore(more, rest); rest.style.order = '0'; more.style.order = '1';
    U().menu(more, rest, { group: true, isOpen: function () { return ph.classList.contains('ph-more'); }, show: function (on) { ph.classList.toggle('ph-more', on); } });
    // hub pages in a low window
    var hb = mk('button', 'wts-b pg-hub', '▾'); hb.type = 'button'; hb.setAttribute('aria-label', 'Other pages of this group'); var hm = mk('span', 'wts-m pg-hub-m'), hp = mk('div', 'wts-p wts-p--l'); hm.append(hb, hp); hm.style.order = '0'; $('pgHelpBtn').before(hm);
    U().menu(hb, hp, { rows: function () { return [].map.call(D.querySelectorAll('#hubTabs .hub-tab'), function (t) { return { label: t.textContent, checked: t.classList.contains('active'), run: function () { t.click(); } }; }); } });
    var un = function () { ub.querySelector('.u-txt').textContent = WTS_units.getSystem() === 'metric' ? 'Metric' : 'Field'; }; un(); D.addEventListener('wts:unit-system-changed', un);
    var mw = mk('span', 'mob-well'); $('mobHeader').appendChild(mw);
    var tt = function () { var h = $('pgTitle'), s = $('pgSub'); if (h) h.title = h.textContent + (s && s.textContent ? ' — ' + s.textContent : ''); D.querySelector('.main').classList.toggle('has-hub', !$('hubTabs').classList.contains('hidden')); if (U().slide && !$('hubTabs').classList.contains('hidden')) U().slide($('hubTabs')); var o = wl && wl.options[wl.selectedIndex]; if (o) { wl.title = o.text; mw.textContent = o.text; } };
    tt(); D.addEventListener('h2oil:pagechange', function () { setTimeout(tt, 0); }); if (wl) wl.addEventListener('change', tt);
  }

  // ── left menu: WTS_sidebar ──
  var KEY = 'wts_ui_nav_hidden';
  function leftMenu() {
    var b = D.body, br = D.querySelector('.sidebar-brand'), head = D.querySelector('.page-header'), held = false, lastW = G.innerWidth;
    var hide = mk('button', 'sb-hide-btn', '<span class="sb-ic" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="1.75" y="2.75" width="12.5" height="10.5" rx="1.5"/><path d="M6 3v10M11.5 6 9.5 8l2 2"/></svg></span><span class="sb-keep">Keep open</span>');
    hide.type = 'button'; hide.id = 'navHideBtn'; br.appendChild(hide);
    var open = mk('button', 'wts-b wts-b--ic nav-open-btn', '<span aria-hidden="true">☰</span>'); open.type = 'button'; open.id = 'navOpenBtn'; open.title = 'Open the menu'; open.setAttribute('aria-label', 'Open the menu'); open.setAttribute('aria-controls', 'sidebar'); open.setAttribute('aria-expanded', 'false');
    head.insertBefore(open, head.firstChild);
    function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
    function want() { var s = saved(); return s === null ? G.innerWidth < 1000 || G.innerHeight <= 480 : s === '1'; }      // no choice stored: hidden when the window is under 1,000 px wide or at most 480 px high
    function st() { return { off: b.classList.contains('nav-off'), pop: b.classList.contains('nav-pop'), held: held }; }
    function paint() { var s = st(); hide.title = s.off ? 'Keep the menu open' : 'Hide the menu'; hide.setAttribute('aria-label', hide.title); open.setAttribute('aria-expanded', s.pop ? 'true' : 'false'); }
    function set(off) { b.classList.toggle('nav-off', off); b.classList.remove('nav-pop'); paint(); U().refit(); }
    var store = function (v) { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {} };
    var M = G.WTS_sidebar = {
      hide: function () { store(true); set(true); }, show: function () { held = false; store(false); set(false); },
      hold: function (on) { held = !!on; set(held || want()); },
      pop: function (on, kb) { if (!st().off) return; b.classList.toggle('nav-pop', on); paint(); if (on && (kb || matchMedia('(pointer:fine)').matches)) $('sb_search').focus(); }, state: st
    };
    hide.addEventListener('click', function () { if (st().off) M.show(); else { M.hide(); open.focus({ preventScroll: true }); } });
    open.addEventListener('click', function (e) { e.stopPropagation(); if (G.innerWidth <= 768) { if (G.toggleMobileSidebar) toggleMobileSidebar(); return; } M.pop(!st().pop, e.detail === 0); });
    D.addEventListener('pointerdown', function (e) { if (st().pop && !e.target.closest('#sidebar') && !e.target.closest('#navOpenBtn')) M.pop(false); }, true);
    $('sidebar').addEventListener('focusout', function (e) { if (st().pop && e.relatedTarget && !$('sidebar').contains(e.relatedTarget)) M.pop(false); });      // Tab leaves the popped menu: it closes
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && st().pop) { M.pop(false); open.focus(); } });
    D.addEventListener('h2oil:pagechange', function () { if (st().pop) { M.pop(false); var g = $('pgBody'); if (g) g.focus({ preventScroll: true }); } });
    G.addEventListener('resize', function () { if (G.innerWidth === lastW) return; var a = D.activeElement; if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return; lastW = G.innerWidth; if (saved() === null && !held) { var w = want(); if (w !== st().off) set(w); } });      // the device was turned; never when only the height changes (screen keyboard)
    if (want()) b.classList.add('nav-off'); paint();
  }

  // ── help panel, only its place (trial) ──
  G.__help = function (on, html) { var d = $('help_dock'); if (!d) { d = mk('aside', 'help-dock rp-skip', '<div class="help-dock-b"></div>'); d.id = 'help_dock'; D.querySelector('.main').after(d); } d.hidden = !on; d.classList.toggle('is-sheet', G.innerWidth < 760); if (html) d.firstChild.innerHTML = html; if (G.innerWidth >= 760 && G.innerWidth < 1600) WTS_sidebar.hold(on); var g = $('pgBody'); g.style.paddingBottom = g.style.scrollPaddingBottom = on && G.innerWidth < 760 ? d.offsetHeight + 'px' : '';      // the sheet covers the lower part: the page can scroll past it and the browser brings a focused field above it
    U().refit(); };

  G.__uiRef = function () {
    if (G.__uiRefDone) return; G.__uiRefDone = 1; var s = mk('style'); s.id = 'ui63_shell'; s.textContent = CSS; var k = $('ui63_kit'); if (k) k.before(s); else D.head.appendChild(s); var pr = mk('style'); pr.id = 'ui63_print'; pr.textContent = PRINT; D.head.appendChild(pr);
    header(); leftMenu(); U().layout(); U().refit();
  };
  G.__shellCss = CSS;
})();
