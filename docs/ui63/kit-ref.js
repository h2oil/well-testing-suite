// UI plan 6.3 — REFERENCE of the shared page kit: module bar, switch, strip, answers, tabs and panes, inputs left / results right, one-line
// fields, folds, menus, messages, free height. Loaded into the RUNNING page for the trials (lib.js); the builder of 29-ui-kit.js copies it.
// The CSS stands in the build at the end of the main style sheet: no !important (except the closed pane), no size on an id.
(function () {
  'use strict';
  var G = window, D = document;
  var CSS = `
/* ── top of a module: bar, strip, answers. Stays in view; #pgBody.wts-loose = only the bar stays (phone, or the block would take over 30 % of the page) ── */
.wts-top{position:sticky;top:-10px;z-index:30;background:var(--bg1);padding:10px 0 2px;margin:-10px 0 6px}
.wts-bar{position:relative;display:flex;align-items:center;gap:6px;min-height:40px;padding:0 0 6px;box-sizing:border-box}
.wts-bar>*{flex-shrink:0}.wts-bar>.wts-tabs:first-child{flex-shrink:1}
.wts-sp{flex:1 1 0;min-width:0}
.wts-bar>.is-soft{flex:1000 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;color:var(--text2)}.wts-sp~.is-soft{text-align:right}   /* takes the room that is left and never pushes a button */
.wts-bar.is-two{flex-wrap:wrap}.wts-bar.is-two>.wts-tabs:first-child{flex:1 1 100%}
.is-in-more{position:static;width:0;margin-left:-6px;overflow:visible;border:0;padding:0}.is-in-more>.wts-b,button.is-in-more,.wts-seg.is-in-more,.wts-seg-h.is-in-more>*,label.is-in-more{display:none}
.wts-bar .wts-more--auto{display:none}.wts-bar.has-more .wts-more--auto{display:inline-flex}
.wts-top .wts-m>.wts-p{top:calc(100% + 4px)}:is(.wts-bar,.wts-row2)>.is-in-more>.wts-p{right:0;top:calc(100% - 2px)}
.wts-p.wts-p--l{right:auto;left:0}
.wts-loose .wts-top{display:contents}
.wts-loose .wts-bar{position:sticky;top:-10px;padding-top:10px;margin-top:-10px;z-index:30;background:var(--bg1)}
#pgBody{scroll-padding-top:calc(var(--wts-stick,0px) + 6px)}
/* ── buttons of the bar ── */
.wts-b--main{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}
.wts-b--stop{background:rgba(248,81,73,.14);border-color:var(--red);color:var(--red);font-weight:700}
.wts-b:disabled,.wts-b[aria-disabled=true],.wts-row[aria-disabled=true]{opacity:.55;cursor:default}
.wts-b[aria-pressed=true],.wts-b[aria-checked=true]{border-color:var(--accent);color:var(--accent)}.wts-b[aria-pressed=true]::after,.wts-b[aria-checked=true]::after{content:"✓"}
/* ── tabs: first level orange, second level (--sub) small with an accent border ── */
.wts-tabs{display:inline-flex;align-items:stretch;min-width:0;border:1px solid var(--border);border-radius:7px;background:var(--bg2);overflow-x:auto;overflow-y:hidden;scrollbar-width:none}
.wts-tabs::-webkit-scrollbar{display:none}
.wts-tab{height:30px;min-height:0;padding:0 12px;border:0;background:none;color:var(--text2);font:inherit;font-size:12.5px;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer;display:inline-flex;align-items:center;gap:5px;flex:none}
.wts-tab[aria-selected=true]{background:var(--accent);color:var(--on-accent)}
.wts-tab[aria-disabled=true]{opacity:.5;cursor:default}
.wts-mk{font-size:11px;line-height:1;color:var(--green)}.wts-mk.is-warn{color:var(--yellow)}.wts-mk.is-bad{color:var(--red)}.wts-tab[aria-selected=true]>.wts-mk{color:var(--on-accent)}
.wts-tab .wts-n{font-size:11px;font-weight:700;padding:1px 5px;border-radius:8px;background:var(--bg4);color:var(--text)}
.wts-tabs--sub{border:0;border-radius:0;background:none;gap:4px;margin:0 0 6px;display:flex}
.wts-tabs--sub>.wts-tab{height:28px;padding:0 10px;border:1px solid transparent;border-radius:6px;font-size:12px}
.wts-tabs--sub>.wts-tab[aria-selected=true]{background:var(--bg4);color:var(--accent);border-color:var(--accent)}.wts-tabs--sub>.wts-tab[aria-selected=true]>.wts-mk{color:inherit}
.wts-tab:focus-visible,.hub-tab:focus-visible,.wts-seg>button:focus-visible{outline:2px solid var(--focus);outline-offset:-3px}.wts-row:focus-visible{outline:2px solid var(--focus);outline-offset:-2px}
.wts-tabs:not(.wts-tabs--sub)>.wts-tab[aria-selected=true]:focus-visible,.wts-seg:not(.wts-seg--in)>button[aria-checked=true]:focus-visible{outline-color:var(--on-accent)}
.wts-tabs-n{display:none;position:sticky;right:0;flex:none;width:34px;margin-left:-34px;min-height:0;border:0;padding:0 7px 0 0;background:linear-gradient(90deg,transparent,var(--bg2) 50%);color:var(--text);font:inherit;font-size:17px;line-height:1;text-align:right;cursor:pointer}
.wts-tabs-n.is-prev{right:auto;left:0;margin:0 -34px 0 0;padding:0 0 0 7px;text-align:left;background:linear-gradient(270deg,transparent,var(--bg2) 50%);z-index:1}
.wts-tabs--sub>.wts-tabs-n,.hub-tabs>.wts-tabs-n{background:linear-gradient(90deg,transparent,var(--bg1) 50%)}.wts-tabs--sub>.wts-tabs-n.is-prev,.hub-tabs>.wts-tabs-n.is-prev{background:linear-gradient(270deg,transparent,var(--bg1) 50%)}
.has-next>.wts-tabs-n:not(.is-prev),.has-prev>.wts-tabs-n.is-prev{display:block}
/* small tabs and the tools of the view on two lines, on one in a low window */
.wts-row2{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 6px}.wts-row2>.wts-tabs--sub{flex:1 1 100%;margin:0}.wts-row2>*{flex-shrink:0}.wts-row2>.wts-tabs--sub{flex-shrink:1}
.main[data-h=low] .wts-row2>.wts-tabs--sub,.main[data-h=min] .wts-row2>.wts-tabs--sub{flex:0 1 auto}.main[data-h=low] .wts-row2,.main[data-h=min] .wts-row2{flex-wrap:nowrap}
/* ── switch: choose one of two to five ── */
.wts-seg{display:inline-flex;flex:none;border:1px solid var(--border);border-radius:7px;background:var(--bg2);overflow:hidden}
.wts-seg>button{height:30px;min-height:0;min-width:34px;padding:0 10px;border:0;background:none;color:var(--text2);font:inherit;font-size:12.5px;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer}
.wts-seg>button[aria-checked=true]{background:var(--accent);color:var(--on-accent)}
.wts-seg>button[aria-disabled=true]{opacity:.5;cursor:default}
.wts-seg-h{display:inline-flex;flex:none}.wts-seg-h>.wts-m{display:none}.wts-seg-h.is-short>.wts-seg{display:none}.wts-seg-h.is-short>.wts-m{display:inline-flex}
.wts-seg--in>button{height:26px;font-size:12px}.wts-seg--in>button[aria-checked=true]{background:var(--bg4);color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
/* ── strip: the real inputs, always in view ── */
.wts-vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;margin:0;padding:0;border:0}
.card>.card-title.wts-vh{margin:0;padding:0;border:0}
.card.wts-strip{padding:0;margin:0 0 6px}
.wts-strip{position:relative;display:grid;grid-template-columns:repeat(var(--wts-cols,7),minmax(0,1fr));gap:0;background:var(--bg0);border:1px solid var(--border);border-radius:8px;overflow:hidden}
.wts-strip .fg-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 4px;align-items:center;margin:0 -1px -1px 0;padding:4px 8px 5px;min-width:0;border-right:1px solid var(--border);border-bottom:1px solid var(--border)}
.wts-strip .fg-item>label{grid-column:1;margin:0;font-size:0;line-height:0;letter-spacing:0;text-transform:none;white-space:nowrap;overflow:hidden}
.wts-strip .fg-item>label::before{content:attr(data-short) "\\00a0";font-size:11px;line-height:14px;color:var(--text2);font-weight:600}
.wts-strip .fg-item>.wts-u,.wts-strip .fg-item>.wts-u0{grid-column:2;grid-row:1}
.wts-strip .fg-item>:is(input,select){grid-column:1/-1;width:100%;min-width:0;height:25px;padding:1px 7px;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}
.wts-strip input[type=number]{-moz-appearance:textfield;appearance:textfield}.wts-strip input[type=number]::-webkit-inner-spin-button,.wts-strip input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
.wts-strip .fg-item>:is(input,select):focus-visible{outline:2px solid var(--focus);outline-offset:-1px}
.wts-strip .fg-item.is-list>select{-webkit-appearance:none;appearance:none;padding:1px 6px;text-overflow:ellipsis}.wts-strip .fg-item.is-list::after{content:"▾";grid-column:2;grid-row:1;font-size:11px;line-height:14px;color:var(--text2)}   /* a list shows its arrow where a number shows its unit: the text gets the whole field */
.wts-strip>.wts-cell{min-width:0}
.wts-strip .fg-item.is-calc>input{border-style:dashed;background:none}                                                  /* worked out from the others */
.wts-strip .fg-item.is-off>:is(input,select){opacity:.5}                                                                /* does not count now: the reason is the tooltip */
.wts-strip .fg-item.is-pending>:is(input,select){border:1px solid var(--yellow);box-shadow:inset 0 0 0 1px var(--yellow);color:var(--yellow)}
.wts-strip .fg-item[data-say]::after{content:attr(data-say);grid-column:2;grid-row:1;font-size:11px;line-height:14px;white-space:nowrap;color:var(--yellow)}
.wts-strip .fg-item.is-set[data-say]::after{color:var(--text2)}.wts-strip .fg-item[data-say]>.wts-u,.wts-strip .fg-item[data-say]>.wts-u0{display:none}
.wts-strip .fg-item.is-set.is-narrow>label::after{content:"✓"}.wts-strip .fg-item.is-set:not(.is-narrow)>label::after{content:"✓ set"}
.wts-strip .fg-item.is-set>label::after{font-size:11px;line-height:14px;font-weight:600;color:var(--green)}
/* a cell with several fields (choke legs): closed it shows one of them, open all of them, one line each, as a box over the strip */
.wts-cell-x{display:none}.wts-strip.is-open{overflow:visible}.wts-cell-ph{border-right:1px solid var(--border)}
.wts-strip>.wts-cell.is-open{position:absolute;z-index:32;left:var(--wts-x,0);top:-1px;width:340px;max-width:100%;padding:6px 4px;box-sizing:border-box;background:var(--bg2);border:1px solid var(--accent);border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.5)}
.wts-strip>.wts-cell.is-open>.fg-item{grid-template-columns:minmax(0,1fr) 64px 104px;gap:8px;min-height:36px;margin:0;padding:2px 8px;border:0}.wts-strip>.wts-cell.is-open>.fg-item>label{grid-row:1}.wts-strip>.wts-cell.is-open>.fg-item>label::before{content:attr(data-long) "\\00a0";font-size:12.5px;line-height:16px;color:var(--text)}
.wts-strip>.wts-cell.is-open>.fg-item>:is(input,select){grid-column:2;grid-row:1;height:28px}.wts-strip>.wts-cell.is-open>.fg-item>:is(.wts-u,.wts-u0,.wts-now),.wts-strip>.wts-cell.is-open>.fg-item[data-say]::after{display:none}
.wts-strip>.wts-cell.is-open .is-set>label::after{content:none}.wts-strip>.wts-cell.is-open .wts-cell-x{display:inline-flex;grid-column:3;grid-row:1;justify-content:center;align-items:center;font-size:12px;color:var(--text2)}
/* running models: the reading stands under the field and is the big number */
.wts-strip--live .fg-item{padding:3px 8px 2px;row-gap:1px}.wts-strip--live .fg-item>label::before{line-height:13px}
.wts-strip--live .fg-item>:is(input,select){height:20px;font-size:12.5px;font-weight:500}
.wts-now{grid-column:1/-1;display:block;width:100%;min-height:0;height:18px;padding:0;border:0;background:none;text-align:left;font:inherit;font-size:14px;line-height:18px;font-weight:700;color:var(--green);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums;cursor:pointer}
.wts-now.is-warn{color:var(--yellow)}.wts-now.is-bad{color:var(--red)}
.wts-strip.is-shut .fg-item>:is(input,select){opacity:.55}
.wts-setbox{position:relative;height:0;z-index:31}.wts-setbox>div{position:absolute;right:0;top:-3px;display:flex;align-items:center;gap:8px;padding:5px 5px 5px 10px;background:var(--bg2);border:1px solid var(--yellow);border-radius:0 0 8px 8px;font-size:12px;color:var(--text)}.wts-setbox>div[hidden]{display:none}
/* units: blue can be pressed, grey cannot */
.wts-u,.wts-u0{font-size:11px;font-weight:500;line-height:1;text-transform:none;letter-spacing:0;white-space:nowrap}
.wts-u{height:24px;min-width:28px;min-height:0;margin:-5px -4px;padding:0 4px;border:0;border-radius:4px;background:none;color:var(--blue);font-family:inherit;text-align:right;cursor:pointer}.wts-u::after{content:" ▾"}
.is-tight .wts-u::after,.wts-line .wts-u::after{content:none}
.wts-u0{color:var(--text3)}
/* ── answers: read only, 45 px ── */
.wts-ans{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px;margin:0 0 6px}
.wts-a{min-width:0;min-height:0;padding:3px 9px 4px;border:1px solid var(--border);border-left:3px solid var(--border-light);border-radius:6px;background:var(--bg2);text-align:left;font:inherit;color:var(--text)}
button.wts-a{cursor:pointer}
.wts-a>span{display:block;font-size:11px;line-height:14px;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wts-a>b{display:block;font-size:14px;line-height:19px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wts-a.is-ok{border-left-color:var(--green)}.wts-a.is-warn{border-left-color:var(--yellow)}.wts-a.is-bad{border-left-color:var(--red)}.wts-a.is-bad>b{color:var(--red)}
.wts-a.is-ok>span::before{content:"✓ ";color:var(--green)}.wts-a.is-warn>span::before{content:"⚠ ";color:var(--yellow)}.wts-a.is-bad>span::before{content:"✗ ";color:var(--red)}
.wts-a.is-old>b,.wts-a.is-old>span::before{color:var(--text2);font-weight:500}.wts-a.is-old>span::after{content:" · old";color:var(--yellow)}
.main[data-h=low]:is([data-w=xl],[data-w=l]) .wts-a{display:flex;align-items:center;gap:8px;padding:0 9px}.main[data-h=low]:is([data-w=xl],[data-w=l]) .wts-a>span{flex:0 1 auto;min-width:0;line-height:24px}.main[data-h=low]:is([data-w=xl],[data-w=l]) .wts-a>b{flex:none;font-size:13px;line-height:24px}
/* ── inputs left, results right; wraps by itself when there is no room ── */
.wts-io{display:flex;flex-wrap:wrap;gap:0 10px;align-items:flex-start}
.wts-io>.wts-in{flex:1 1 var(--wts-in,348px);min-width:0;max-width:100%}
.wts-io>.wts-out{flex:999 1 var(--wts-out,430px);min-width:0;margin:0}
.wts-out--col{columns:300px auto;column-gap:10px}.wts-out--col>*{break-inside:avoid}.wts-out--col>.wts-wide{column-span:all}
.wts-io .card,.wts-io .rbox{margin:0 0 8px;padding:8px 12px}
.wts-io .rbox>div:not([class]){font-size:12.5px;line-height:1.4}
:root{--wts-warn:var(--yellow)}
.wts-old{color:var(--text2);--text:var(--text2);--text3:var(--text2);--accent:var(--text2);--green:var(--text2);--yellow:var(--text2);--red:var(--text2);--blue:var(--text2);--purple:var(--text2)}.wts-old :is(canvas,svg,img){opacity:.55}   /* an old result: every letter grey, no colour; pictures faded */
.wts-oldchip{display:inline-block;margin-left:8px;padding:0 7px;border:1px solid var(--wts-warn);border-radius:9px;color:var(--wts-warn);font-size:11px;line-height:16px;font-weight:600;vertical-align:1px}
/* one-line fields: label | input | unit */
.fg.wts-line{display:grid;grid-template-columns:repeat(var(--wts-n,1),minmax(0,1fr));gap:3px 16px}
.wts-line>.fg-item{display:grid;grid-template-columns:minmax(0,1fr) var(--wts-fw,96px) var(--wts-uw,50px);align-items:center;column-gap:6px;min-height:27px;margin:0}
.wts-line>.fg-item>label{margin:0;font-size:12px;line-height:13px;font-weight:500;color:var(--text2);text-transform:none;letter-spacing:0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.wts-line>.fg-item>:is(input,select){width:100%;min-width:0;height:26px;padding:2px 7px;font-size:13px}
.wts-line>.fg-item>select{grid-column:2/-1}
.wts-line>.fg-item>.wts-u,.wts-line>.fg-item>.wts-u0{margin:0;padding:0;text-align:left;justify-self:start;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.wts-line>.fg-item>:not(label):not(input):not(select):not(.wts-u):not(.wts-u0){grid-column:1/-1}
tr.wts-row-off{display:none}   /* a blank table row only: it is not in the report either way, and its ids stay in autosave */
/* ── fold: the closed line shows its values ── */
.wts-fold,.wts-io .wts-fold{margin:0 0 8px;padding:0;border:1px solid var(--border);border-radius:8px;background:var(--bg2)}
.wts-fold-b{display:flex;align-items:center;gap:8px;width:100%;min-height:32px;padding:0 12px;border:0;background:none;color:var(--text);font:inherit;font-size:12.5px;text-align:left;cursor:pointer}
.wts-fold-b::before{content:"";flex:none;width:0;height:0;border-left:5px solid var(--text2);border-top:4px solid transparent;border-bottom:4px solid transparent}
.wts-fold-b[aria-expanded=true]::before{transform:rotate(90deg)}
.wts-fold-t{font-weight:600;flex:none}.wts-fold-v{flex:1 1 0;min-width:0;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wts-fold-b[aria-expanded=true]>.wts-fold-v{visibility:hidden}
.wts-fold-p{padding:0 12px 10px}
.wts-notes{font-size:12px;line-height:1.5;color:var(--text2)}
/* ── status line of a picture or drawing (30 px); messages of "done" stand in it ── */
.wts-status{display:flex;align-items:center;gap:16px;height:30px;padding:0 10px;margin:6px 0 0;border:1px solid var(--border);border-radius:6px;font-size:12px;white-space:nowrap;overflow:hidden}
.wts-msg{display:flex;align-items:center;gap:8px;min-width:0}.wts-msg>span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.wts-layer{position:absolute;left:12px;bottom:12px;z-index:25;max-width:min(560px,calc(100% - 24px));padding:7px 8px 7px 12px;background:var(--bg2);border:1px solid var(--border-light);border-radius:8px;font-size:12.5px}
.wts-msg button{height:24px;min-height:0;padding:0 8px;border:1px solid var(--border);border-radius:5px;background:var(--bg3);color:var(--text);font:inherit;font-size:12px;cursor:pointer}
/* ── a closed pane stays in the page ── */
.wts-pane-off{position:relative!important;height:0!important;min-height:0!important;overflow:hidden!important;margin-top:0!important;margin-bottom:0!important;padding-top:0!important;padding-bottom:0!important;border-top-width:0!important;border-bottom-width:0!important}
.wts-ring{outline:2px solid var(--focus);outline-offset:3px;border-radius:6px}
/* ── pointer that can hover ── */
@media (hover:hover){.wts-tab:hover,.wts-seg>button:hover{color:var(--text)}.wts-tabs:not(.wts-tabs--sub)>.wts-tab[aria-selected=true]:hover,.wts-seg:not(.wts-seg--in)>button[aria-checked=true]:hover{color:var(--on-accent)}
.wts-b--main:hover{background:var(--accent2);border-color:var(--accent2);color:var(--on-accent)}.wts-b--stop:hover{background:var(--red);color:var(--on-accent)}.wts-u:hover{background:var(--bg4);color:var(--text)}button.wts-a:hover{border-color:var(--accent)}.wts-fold-b:hover{color:var(--accent)}}
/* ── narrow page column, low window ── */
.main[data-w=s] .wts-strip{grid-template-columns:repeat(3,minmax(0,1fr))}.main[data-w=s] .wts-strip>.is-wide:not(.is-key){grid-column:span 2}
.main[data-w=m] .wts-ans{grid-auto-flow:row;grid-template-columns:repeat(auto-fit,minmax(120px,1fr))}.main[data-w=s] .wts-ans{grid-auto-flow:row;grid-template-columns:repeat(2,minmax(0,1fr))}
.wts-strip-all{display:none}.wts-strip .is-key{order:-1}.wts-strip:not(.is-short) .is-key{order:0}
.is-short>.wts-strip-all{display:block;grid-column:1/-1;height:28px;min-height:0;border:0;border-top:1px solid var(--border);background:none;color:var(--text2);font:inherit;font-size:12px;cursor:pointer}
.main[data-w=s] .fg.wts-line{grid-template-columns:minmax(0,1fr)}
.main[data-h=min] .wts-strip.is-short:not(.is-all){display:flex}.main[data-h=min] .is-short:not(.is-all)>.is-key{flex:1 1 0}.main[data-h=min] .is-short:not(.is-all) .wts-pane-off{flex:0 0 0;width:0;border:0}
.main[data-h=min] .is-short:not(.is-all) .fg-item{grid-template-columns:auto minmax(54px,1fr) auto;column-gap:7px;padding:4px 6px 4px 9px}.main[data-h=min] .is-short:not(.is-all) .fg-item>label{grid-row:1}.main[data-h=min] .is-short:not(.is-all) .fg-item>:is(.wts-u,.wts-u0){grid-column:3}.main[data-h=min] .is-short:not(.is-all) .fg-item>:is(input,select){grid-column:2;grid-row:1}.main[data-h=min] .is-short:not(.is-all) .wts-now{display:none}.main[data-h=min] .is-short:not(.is-all)>.wts-strip-all{flex:none;border-top:0;padding:0 10px;height:auto}
/* ── fingers ── */
@media (pointer:coarse){.wts-tab,.wts-seg>button{height:36px}.wts-tabs--sub>.wts-tab,.wts-seg--in>button{height:34px}.wts-u{height:36px;min-width:40px;margin:-11px -8px;padding:0 8px}.wts-line .wts-u{margin:0}.wts-line>.fg-item{min-height:38px}.wts-line>.fg-item>:is(input,select){height:34px;font-size:16px}.wts-strip .fg-item>:is(input,select){height:32px;font-size:16px}.wts-fold-b{min-height:40px}.wts-a{min-height:45px}.wts-now{height:24px;line-height:24px}.is-short>.wts-strip-all{height:36px}.wts-msg button{height:34px}}
/* ── contrast theme of the computer ── */
@media (forced-colors:active){.wts-tab[aria-selected=true],.wts-seg>button[aria-checked=true]{forced-color-adjust:none;background:Highlight;color:HighlightText}}
`;
  function mk(t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function $(i) { return D.getElementById(i); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }      // in the build: WTS_lsSet
  // Inside an event of the page body a tagged field's .value is the STORED unit (22-units); the kit always works with what is on the screen.
  var NV = G.HTMLInputElement && Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  function shown(e) { return e.tagName === 'INPUT' && G.WTS_units && WTS_units.displayValue ? WTS_units.displayValue(e) : String(e.value); }
  function put(e, v, memo) { if (NV && e.tagName === 'INPUT') NV.set.call(e, v); else e.value = v; e.__wts_memo = memo || null; }     // in the build: WTS_units.typeInto(el, text), WTS_units.entryBack(el)
  function fire(e, t) { e.dispatchEvent(new CustomEvent(t, { bubbles: true, detail: { user: true } })); }                             // user: a person did it (source marks, "taken from" marks)
  // gives a field its value b = {v, memo} back, exact, with one 'input'. In the build WTS_units.entryBack(el, false, b): the units layer takes every other 'input' during an edit for typing and forgets the exact stored value.
  function giveBack(e, b) { put(e, b.v, b.memo); fire(e, 'input'); e.__wts_memo = b.memo || null; }
  function route() { var b = D.querySelector('#sidebar .nav-btn.active[data-p]'); return b ? b.getAttribute('data-p') : ''; }
  function num(s) { return G.WTS_numFormat && WTS_numFormat.decimalComma && WTS_numFormat.decimalComma() && /^[-+]?\d*\.\d+$/.test(s) ? s.replace('.', ',') : s; }   // numbers the kit writes as text follow 1,5
  function MAIN() { return D.querySelector('.main'); }
  function inp(c) { return c.matches('input,select') ? c : c.querySelector('input,select'); }
  function here(e) { return e.isConnected !== false; }

  // ── panes ────────────────────────────────────────────────────────────
  var SETS = [];
  function mark(el, key, off) {                       // an element may belong to two sets (tab and sub-tab): closed when any set closes it
    var m = el.__wtsOff || (el.__wtsOff = {}); m[key] = off ? 1 : 0;
    var any = Object.keys(m).some(function (k) { return m[k]; });
    if (el.classList.contains('wts-pane-off') !== any) el.classList.toggle('wts-pane-off', any);
    if (any) { if (!el.hasAttribute('inert')) { el.setAttribute('inert', ''); el.setAttribute('aria-hidden', 'true'); } } else if (el.hasAttribute('inert')) { el.removeAttribute('inert'); el.removeAttribute('aria-hidden'); }
  }
  function slide(list) {                              // a list longer than its box: ‹ › slide it by one box, out of the Tab order
    if (!list.querySelector('.wts-tabs-n')) [['is-prev', '‹', -1], ['', '›', 1]].forEach(function (x) {
      var b = mk('button', 'wts-tabs-n ' + x[0], x[1]); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.setAttribute('data-rp-nosnap', '');
      b.addEventListener('click', function (e) { e.stopPropagation(); list.scrollLeft += x[2] * (list.clientWidth - 70); }); if (x[2] < 0) list.insertBefore(b, list.firstChild); else list.appendChild(b); });
    function see() { var r = list.scrollWidth - list.clientWidth; list.classList.toggle('has-prev', r > 4 && list.scrollLeft > 4); list.classList.toggle('has-next', r > 4 && r - list.scrollLeft > 4); }
    if (!list.__slide) { list.__slide = see; list.addEventListener('scroll', see, { passive: true }); } see();
  }
  function intoSight(list, t) { var a = t.offsetLeft - list.offsetLeft - 38, z = a + t.offsetWidth + 76; if (list.scrollLeft > a) list.scrollLeft = a; else if (list.scrollLeft + list.clientWidth < z) list.scrollLeft = z - list.clientWidth; }
  function PANES(root, o) {
    var key = o.key, attr = o.attr || 'data-wts-pane', tabs = o.tabs, cur = null, at = {}, P = { root: root, key: key, attr: attr, sub: !!o.sub }, own = tabs[0] && !tabs[0].el;
    var list = own ? mk('div', 'wts-tabs' + (o.sub ? ' wts-tabs--sub' : '')) : tabs[0].el.parentNode; P.list = list;
    list.setAttribute('role', 'tablist'); list.setAttribute('aria-label', o.label || 'Views'); list.setAttribute('data-rp-nosnap', '');
    tabs.forEach(function (t) {                       // {id, label, title, help, when, why, el}: el = a button that is there already; its ids and data marks stay
      var b = t.el; if (!b) { b = t.el = mk('button', 'wts-tab', '<span class="wts-tab-l"></span>'); b.type = 'button'; b.firstChild.textContent = t.label; b.id = 'wts_t_' + key + '_' + t.id; list.appendChild(b); } else b.classList.add('wts-tab');
      b.setAttribute('role', 'tab'); b.setAttribute('data-wts-tab', t.id); if (t.help) b.setAttribute('data-help', t.help); if (t.title) b.title = t.title; t.tip = b.title;
    });
    if (own) o.host.insertBefore(list, o.host.firstChild);
    var panel = o.panel || (o.sub ? null : root.querySelector('.wts-body')); if (panel) panel.setAttribute('role', 'tabpanel');
    function usable(t) { return !t.when || t.when(); }
    function has(el, id) { return (' ' + (el.getAttribute(attr) || '') + ' ').indexOf(' ' + id + ' ') >= 0; }
    P.id = function () { return cur; }; P.idOf = function (el) { return (el.getAttribute(attr) || '').split(/\s+/); };
    P.refresh = function () {
      tabs.forEach(function (t) { var ok = usable(t); t.el.setAttribute('aria-disabled', ok ? 'false' : 'true'); t.el.title = ok ? t.tip : t.why || ''; var on = t.id === cur; t.el.setAttribute('aria-selected', on ? 'true' : 'false'); t.el.setAttribute('tabindex', on ? '0' : '-1'); if (on && panel) panel.setAttribute('aria-labelledby', t.el.id); });
      [].forEach.call(root.querySelectorAll('[' + attr + ']'), function (el) { mark(el, key, !has(el, cur)); });
    };
    P.open = function (id, opt) {
      var t = tabs.filter(function (x) { return x.id === id && usable(x); })[0] || tabs.filter(usable)[0]; if (!t) return false;
      var prev = cur, b = $('pgBody'); if (!o.sub && prev && b) at[prev] = b.scrollTop;
      cur = t.id; P.refresh(); intoSight(list, t.el); if (list.__slide) list.__slide();
      if (o.remember !== false && !(opt && opt.quiet)) ls('wtspref_tab_' + key, cur);
      if (prev !== cur) { LAYOUT(); if (!o.sub && prev && b) b.scrollTop = at[cur] || 0; if (o.onOpen) o.onOpen(cur, prev); D.dispatchEvent(new CustomEvent('wts:pane-changed', { detail: { route: route(), key: key, id: cur, prev: prev } })); }
      return true;
    };
    P.mark = function (id, st, why) { tabs.forEach(function (t) { if (t.id !== id || t.mk === (st || '') + (why || '')) return; t.mk = (st || '') + (why || ''); var d = t.el.querySelector('.wts-mk'), h = t.el.querySelector('.wts-vh'); if (d) d.remove(); if (h) h.remove(); if (!st) return; d = mk('span', 'wts-mk is-' + st, { ok: '✓', warn: '⚠', bad: '✗' }[st]); d.setAttribute('aria-hidden', 'true'); t.el.insertBefore(d, t.el.firstChild); h = mk('span', 'wts-vh'); h.textContent = ', ' + (why || { ok: 'done', warn: 'needs a look', bad: 'not right' }[st]); t.el.appendChild(h); }); fit(list); };
    P.badge = function (id, n) { tabs.forEach(function (t) { if (t.id !== id || (t.n || 0) === (n || 0)) return; t.n = n; var d = t.el.querySelector('.wts-n'); if (!n) { if (d) d.remove(); return; } if (!d) { d = mk('span', 'wts-n'); t.el.insertBefore(d, t.el.querySelector('.wts-vh')); } d.textContent = n; }); fit(list); };       // things that need a look; none = no number
    P.paneOf = function (el) { var e = el.closest('[' + attr + ']'); while (e && !root.contains(e)) e = null; return e ? P.idOf(e)[0] : null; };
    list.addEventListener('click', function (e) { var b = e.target.closest('.wts-tab'); if (!b || !list.contains(b)) return; if (b.getAttribute('aria-disabled') === 'true') { NOTE({ id: 'why', text: b.title }); return; } P.open(b.getAttribute('data-wts-tab')); });
    if (G.MutationObserver) { P._mo = new MutationObserver(function () { P.refresh(); }); P._mo.observe(root, { childList: true, subtree: true }); }
    P.destroy = function () { if (P._mo) P._mo.disconnect(); if (SETS.indexOf(P) >= 0) SETS.splice(SETS.indexOf(P), 1); [].forEach.call(root.querySelectorAll('[' + attr + ']'), function (el) { mark(el, key, false); }); if (own) list.remove(); };      // its closed panes open again, its own buttons go: a list with other tabs can take its place
    TIDY(); SETS.push(P); slide(list);
    P.open(o.first || (o.remember !== false && ls('wtspref_tab_' + key)) || o.start || tabs[0].id, { quiet: true });      // first = a jump from another place; then the remembered one; then start
    return P;
  }
  PANES.register = function (r) { r.sub = !!r.sub; SETS.push(r); return r; };      // a list with its own switch: {key, root, attr?, id(), idOf(el) → [ids] or null, open(id)}
  PANES.changed = function (key, id, prev) { LAYOUT(); D.dispatchEvent(new CustomEvent('wts:pane-changed', { detail: { route: route(), key: key, id: id, prev: prev } })); };
  PANES.reveal = function (el, opt) {                  // opens every tab, sub-tab and fold around el, outermost first; scrolls the page body only
    opt = opt || {}; var chain = []; for (var e = el; e && e.nodeType === 1; e = e.parentElement) chain.unshift(e);
    chain.forEach(function (e) {
      SETS.forEach(function (s) { if (!s.root.contains(e) || (s.attr && !e.hasAttribute(s.attr))) return; var ids = s.idOf(e); if (ids && ids.length && ids.indexOf(s.id()) < 0) s.open(ids[0]); });
      if (e.classList.contains('wts-fold-p') && e.__fold) e.__fold.open(true);
    });
    place(el);
    if (opt.focus && el.focus) { el.focus({ preventScroll: true }); if (el.select) try { el.select(); } catch (x) {} }
    if (opt.ring) { el.classList.add('wts-ring'); D.addEventListener('pointerdown', function f() { el.classList.remove('wts-ring'); D.removeEventListener('pointerdown', f, true); }, true); }
  };
  function place(el) {                                 // brings el into the free area: between the top that stays in view and the lower edge of the page or the help sheet
    var b = $('pgBody'), B = b.getBoundingClientRect(), f = fixed(b), sh = D.querySelector('.is-sheet'), top = B.top + (f ? f.offsetHeight : 0), low = sh && sh.getClientRects().length ? sh.getBoundingClientRect().top : B.bottom, r = el.getBoundingClientRect();
    if (r.top < top + 4 || r.bottom > low - 4) b.scrollTop += r.top - top - Math.max(8, (low - top - r.height) / 3);
  }
  D.addEventListener('focusin', function (e) { var sh = D.querySelector('.is-sheet'); if (sh && sh.getClientRects().length && e.target.closest && e.target.closest('#pgBody')) place(e.target); });      // the browser does not always bring a focused control above the sheet by itself
  if (!('inert' in G.HTMLElement.prototype)) D.addEventListener('focusin', function (e) { if (e.target.closest && e.target.closest('.wts-pane-off')) PANES.reveal(e.target); });

  // ── menus: one open at a time in the whole app ───────────────────────
  var MENUS = [];
  function closeMenus(but) { MENUS.forEach(function (m) { if (m !== but) m.close(); }); }
  function MENU(btn, panel, o) {
    o = o || {}; var M = { btn: btn, panel: panel };
    function isOpen() { return o.isOpen ? o.isOpen() : !panel.hidden; }
    function show(on) { if (o.show) o.show(on); else panel.hidden = !on; btn.setAttribute('aria-expanded', on ? 'true' : 'false'); }
    btn.setAttribute('aria-haspopup', o.group ? 'dialog' : 'menu'); btn.setAttribute('aria-expanded', 'false'); if (!o.show) panel.hidden = true; if (!o.group) panel.setAttribute('role', 'menu'); btn.parentNode.__menu = M; M.isOpen = isOpen; M.rows = o.rows;
    function items() { return [].filter.call(panel.querySelectorAll('button:not(:disabled),select,input,a[href]'), function (x) { return x.getClientRects().length; }); }
    M.close = function () { if (!isOpen()) return; var inside = panel.contains(D.activeElement); show(false); if (inside) btn.focus({ preventScroll: true }); if (o.onClose) o.onClose(); };
    M.open = function (kb) { closeMenus(M); if (o.rows || btn.classList.contains('wts-more')) ROWS(panel, moreRows(btn).concat(o.rows ? o.rows() : []), M); show(true); if (o.onOpen) o.onOpen(); if (kb) { var f = items()[0]; if (f) f.focus(); } };
    btn.addEventListener('click', function (e) { e.stopPropagation(); if (isOpen()) M.close(); else M.open(e.detail === 0); });
    btn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' && !isOpen()) { e.preventDefault(); M.open(true); } });
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); M.close(); btn.focus(); return; }
      if (e.key === 'Tab') { if (!o.group) { M.close(); return; } var a = items(), k0 = a.indexOf(D.activeElement); if (k0 === (e.shiftKey ? 0 : a.length - 1)) M.close(); return; }      // out of the panel: it closes, the focus goes on from the button
      if (!/^Arrow(Up|Down)$|^Home$|^End$/.test(e.key) || /^(SELECT|INPUT)$/.test(e.target.tagName)) return;
      var it = items(), k = it.indexOf(D.activeElement); e.preventDefault();
      var n = e.key === 'Home' ? 0 : e.key === 'End' ? it.length - 1 : (k + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length; if (it[n]) it[n].focus();
    });
    MENUS.push(M); return M;
  }
  function ROWS(panel, rows, M) {
    panel.textContent = '';
    rows.forEach(function (r) {
      if (!r) return; if (r.sep) { if (panel.lastChild && panel.lastChild.tagName !== 'HR') panel.appendChild(mk('hr', 'wts-sep')); return; } if (r.head) { var h = mk('div', 'wts-h'); h.textContent = r.head; panel.appendChild(h); return; }
      var b = mk('button', 'wts-row', '<span></span><small></small>'); b.type = 'button'; b.setAttribute('role', r.checked == null ? 'menuitem' : 'menuitemcheckbox'); if (r.checked != null) b.setAttribute('aria-checked', r.checked ? 'true' : 'false');
      if (r.id) b.setAttribute('data-act', r.id); if (r.view) b.setAttribute('data-rp-nosnap', ''); b.firstChild.textContent = (r.checked ? '✓ ' : '') + r.label; b.lastChild.textContent = r.why || r.hint || ''; if (r.title) b.title = r.title; if (r.why) b.setAttribute('aria-disabled', 'true');      // greyed, but the arrows reach it and the reason stands in the row
      b.addEventListener('click', function (e) { if (r.why) { e.stopPropagation(); return; } if (!r.stay) { M.close(); if (r.run) r.run(b); return; } var n = [].indexOf.call(panel.children, b); if (r.run) r.run(b); M.open(false); if (panel.children[n] && panel.children[n].focus) panel.children[n].focus(); }); panel.appendChild(b);
    });
  }
  D.addEventListener('pointerdown', function (e) { if (!e.target.closest) return; MENUS.forEach(function (m) { if (m.isOpen() && !m.panel.contains(e.target) && !m.btn.contains(e.target)) m.close(); }); }, true);      // pointerdown: a tap on plain page area sends no click on some phones
  D.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; var m = MENUS.filter(function (x) { return x.isOpen(); })[0]; if (m) { e.preventDefault(); e.stopPropagation(); m.close(); m.btn.focus(); } }, true);

  // ── switch: choose one of two to five ────────────────────────────────
  function SEG(host, o) {                              // {label, items:[{id, label, title, why}], value, onPick, small, short: true = in a narrow bar the same choice is a ▾ list}
    var s = mk('span', 'wts-seg' + (o.small ? ' wts-seg--in' : '')), S = { el: s }; s.setAttribute('role', 'radiogroup'); s.setAttribute('aria-label', o.label); s.setAttribute('data-rp-nosnap', '');
    o.items.forEach(function (x) { var b = mk('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('data-v', x.id); b.textContent = x.label; if (x.why || x.title) b.title = x.why || x.title; if (x.why) b.setAttribute('aria-disabled', 'true'); s.appendChild(b); });
    S.value = function () { return o.value; }; S.items = o.items; S.label = o.label;
    S.set = function (id) { o.value = id; [].forEach.call(s.children, function (b) { var on = b.getAttribute('data-v') === String(id); b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; }); };
    S.pick = function (id) { var x = o.items.filter(function (i) { return i.id === id; })[0]; if (!x || x.why || id === o.value) return; S.set(id); if (o.onPick) o.onPick(id); };
    s.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) S.pick(b.getAttribute('data-v')); });
    s.addEventListener('keydown', function (e) { var d = /^Arrow(Right|Down)$/.test(e.key) ? 1 : /^Arrow(Left|Up)$/.test(e.key) ? -1 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); var k = [].slice.call(s.children), i = k.indexOf(D.activeElement); for (var n = 1; n <= k.length; n++) { var q = k[(i + d * n + k.length * 2) % k.length]; if (q.getAttribute('aria-disabled') !== 'true') { S.pick(q.getAttribute('data-v')); q.focus(); break; } } });
    s.__seg = S; var h = s;
    if (o.short) { h = mk('span', 'wts-seg-h'); h.__seg = S; var m = mk('span', 'wts-m', '<button type="button" class="wts-b"></button><div class="wts-p wts-p--l"></div>'), set0 = S.set; h.appendChild(s); h.appendChild(m); S.el = h;
      MENU(m.firstChild, m.lastChild, { rows: function () { return o.items.map(function (x) { return { label: x.label, checked: x.id === o.value, why: x.why, view: true, run: function () { S.pick(x.id); } }; }); } });
      S.set = function (id) { set0(id); var x = o.items.filter(function (i) { return i.id === id; })[0]; m.firstChild.textContent = (x ? x.label : '') + ' ▾'; m.firstChild.setAttribute('aria-label', o.label + ', ' + (x ? x.label : '')); }; }
    host.appendChild(h); S.set(o.value); return S;
  }

  // ── bar. Tried in this order: (1) one line; (2) short forms: a switch with short:true becomes a list, a button with data-brief shows its short text;
  //    (3) rare tools (data-more="rare": Take from, Send to) go into More ▾; (4) the tab list gets its own line and everything is back;
  //    (5) short forms again, then tools marked data-more go into More ▾, last one first. In a window up to 520 px high never two lines. The main button and ESD never go. ──
  function moreRows(btn) {
    var bar = btn.classList.contains('wts-more') && btn.closest('.wts-bar,.wts-row2'), out = []; if (!bar) return out;
    [].forEach.call(bar.querySelectorAll('.is-in-more'), function (t) {
      if (t.__seg) { out.push({ head: t.__seg.label }); t.__seg.items.forEach(function (x) { out.push({ label: x.label, checked: x.id === t.__seg.value(), why: x.why, view: true, run: function () { t.__seg.pick(x.id); } }); }); return; }
      var q = t.__menu && t.__menu.rows ? t.__menu.rows() : null; if (q && q.length <= 8) { out.push({ head: t.querySelector('.wts-b').textContent.replace(/\s*▾\s*$/, '') }); out = out.concat(q); return; }      // a short menu stands in More with its heading: no menu inside a menu
      var b = t.matches('button') ? t : t.querySelector('.wts-b'), l = (b.getAttribute('aria-label') || b.textContent).replace(/\s*▾\s*$/, '').trim(); out.push({ label: l, hint: t.__menu ? '▸' : '', why: b.getAttribute('aria-disabled') === 'true' ? b.title : null, run: function () { if (t.__menu) t.__menu.open(true); else b.click(); } });
    });
    if (out.length) out.push({ sep: true }); return out;
  }
  //    The row over a view (.wts-row2) does the same with its tools: short forms, then data-more into its Options ▾ (a button.wts-more, when the row has one). Its small tabs have their own line, in a low window they share it.
  function BAR(bar) {
    if (!bar || !bar.clientWidth) return; var sub = bar.classList.contains('wts-row2'), kh = MAIN().getAttribute('data-h'), low = sub ? kh !== 'ok' : kh === 'min', auto = bar.querySelector('.wts-more');
    if (!auto && !sub) { var w = mk('span', 'wts-m wts-more--auto', '<button type="button" class="wts-b wts-more">More ▾</button><div class="wts-p"></div>'), last = bar.querySelector('.wts-b--main:not([data-in]),.wts-b--stop,[data-end]'); while (last && last.parentNode !== bar) last = last.parentNode; bar.insertBefore(w, last || null); MENU(w.firstChild, w.lastChild, {}); }
    var first = bar.firstElementChild, T = first && first.classList.contains('wts-tabs') ? first : null, W = bar.clientWidth, sw = [].slice.call(bar.querySelectorAll('.wts-seg-h,[data-brief]')).reverse();
    function brief(e, on) { if (e.__seg) e.classList.toggle('is-short', on); else { if (!e.__long) e.__long = e.getAttribute('data-long') || e.textContent; var t = on ? e.getAttribute('data-brief') : e.getAttribute('data-long') || e.__long; if (e.textContent !== t) e.textContent = t; } }
    function wide(e) { return e.classList.contains('wts-tabs') ? [].reduce.call(e.children, function (a, c) { return a + (c.classList.contains('wts-tabs-n') ? 0 : c.offsetWidth); }, 2) : e.offsetWidth; }
    function kids(e) { return [].reduce.call(e.children, function (a, c) { return a.concat(getComputedStyle(c).display === 'contents' ? kids(c) : c); }, []); }      // a box that only groups (display:contents) counts as its content
    function need(skip) { return kids(bar).reduce(function (a, e) { return e === skip || e.classList.contains('is-in-more') || getComputedStyle(e).display === 'none' ? a : a + 6 + (e.classList.contains('wts-sp') || e.classList.contains('is-soft') ? 0 : wide(e)); }, -6); }
    function reset() { bar.classList.remove('is-two', 'has-more'); sw.forEach(function (e) { brief(e, false); }); [].forEach.call(bar.querySelectorAll('.is-in-more'), function (e) { e.classList.remove('is-in-more'); }); }
    function shorter(skip, floor) { sw.forEach(function (e) { if (need(skip) + floor > W) brief(e, true); }); }
    function away(sel, skip, floor) { var m = [].slice.call(bar.querySelectorAll(sel)).reverse(); while (m.length && need(skip) + floor > W) { bar.classList.add('has-more'); m.shift().classList.add('is-in-more'); } }
    reset(); if (!sub) { shorter(null, 0); if (need() > W) away('[data-more=rare]', null, 0); }
    if (sub || need() > W) { reset(); if (T && !low && !sub) bar.classList.add('is-two'); var floor = low && T ? 150 : 0; shorter(T, floor); if (auto || !sub) away('[data-more]', T, floor); }      // low window: the tab list keeps at least 150 px and slides
    if (T && T.__slide) { var on = T.querySelector('[aria-selected=true]'); if (on) intoSight(T, on); T.__slide(); }
  }

  function fit(e) { var r = e.closest('.wts-bar,.wts-row2'); if (r) BAR(r); else if (e.__slide) e.__slide(); }
  // The text of a button that changes (Analyse / Cancel, Solve / Solve for 700 STB/d, Upsets 1): always through this call. The bar keeps the long text of a button with a short form and would write an old one back.
  function TEXT(b, long, brief) {
    if (brief) { b.setAttribute('data-brief', brief); b.setAttribute('data-long', long); b.setAttribute('aria-label', long.replace(/\s*▾\s*$/, '')); b.title = long; } else if (b.hasAttribute('data-brief')) { ['data-brief', 'data-long', 'aria-label', 'title'].forEach(function (a) { b.removeAttribute(a); }); b.__long = null; }
    if (b.textContent !== long) b.textContent = long; fit(b);
  }

  // ── folds ────────────────────────────────────────────────────────────
  function valueText(id) { var e = $(id); if (!e) return ''; if (e.tagName === 'SELECT') return (e.options[e.selectedIndex] || {}).text || ''; if (e.type === 'checkbox') return e.checked ? 'on' : 'off'; var u = e.parentNode.querySelector('.wts-u,.wts-u0'), l = e.closest('.fg-item'); l = l && l.querySelector('label'); var m = l && /\(([^()]*(?:\([^()]*\))?[^()]*)\)\s*$/.exec(l.textContent); var x = shown(e); return x === '' ? '' : num(x) + ' ' + (u ? u.textContent : m ? m[1] : ''); }
  var FOLDS = [];
  function FOLD(sec, o) {
    o = o || {}; var b = sec.querySelector('.wts-fold-b'), p = sec.querySelector('.wts-fold-p'), v = b.querySelector('.wts-fold-v'), key = o.key && 'wtspref_fold_' + o.key, F = {};
    function sum() { if (v) v.textContent = o.sum ? o.sum() : (o.ids || []).map(valueText).filter(Boolean).join(' · '); }
    F.open = function (on, quiet) { mark(p, 'fold', !on); b.setAttribute('aria-expanded', on ? 'true' : 'false'); if (key && !quiet) ls(key, on ? '1' : '0'); if (!quiet && o.onOpen) o.onOpen(on); };
    F.isOpen = function () { return b.getAttribute('aria-expanded') === 'true'; }; F.sum = sum; p.__fold = F;
    b.addEventListener('click', function () { F.open(!F.isOpen()); }); p.addEventListener('change', sum); FOLDS.push({ el: sec, sum: sum });
    sum(); F.open(key ? ls(key) === '1' : !!o.open, true); return F;
  }

  // ── strip ────────────────────────────────────────────────────────────
  // simple: a finished entry (Enter, Tab, leaving, ↑ ↓, a list) gives the page exactly one 'change'.
  // together: a finished entry only waits; Enter in any cell or the button sends all waiting cells in one go to onSet([{key, el, from, to, auto}]); no 'change' reaches the page.
  var STRIPS = [];
  function STRIP(el, o) {
    o = o || {}; var S = { el: el, together: !!o.together, all: false }, keys = o.keys || [], open = null, wait = [], busy = false;           // open = the entry under the cursor, wait = [{el, v, memo}] with the value that is set
    function cellOf(t) { return t.closest('.fg-item'); }
    function k(t) { return t.id || t.getAttribute('data-k'); }
    function top(c) { return c.parentNode.classList.contains('wts-cell') ? c.parentNode : c; }
    function grab(t) { return { el: t, v: shown(t), memo: t.__wts_memo || null }; }
    function waiting(t) { return wait.filter(function (w) { return w.el === t; })[0] || null; }
    function base(t) { return waiting(t) || (open && open.el === t ? open : null); }
    var btn = mk('button', 'wts-strip-all'); btn.type = 'button'; btn.setAttribute('data-rp-nosnap', ''); el.appendChild(btn);
    [].forEach.call(el.querySelectorAll('.fg-item'), function (c) { var i = inp(c); if (i && keys.indexOf(k(i)) >= 0) top(c).classList.add('is-key'); if (i && i.tagName === 'SELECT' && !c.querySelector('.wts-u,.wts-u0')) c.classList.add('is-list'); });
    S.layout = function () {
      var m = MAIN(), short = keys.length && (m.getAttribute('data-w') === 's' || m.getAttribute('data-h') === 'min'); el.classList.toggle('is-short', !!short); el.classList.toggle('is-all', S.all); var n = 0;
      [].forEach.call(el.children, function (c) { if (c === btn || c.classList.contains('card-title') || c.classList.contains('is-open')) return; if (!c.hidden) n++; mark(c, 'strip', short && !S.all && !c.classList.contains('is-key')); });
      var per = Math.max(3, Math.floor((el.clientWidth || 1000) / 99)), rows = Math.ceil(n / per); el.style.setProperty('--wts-cols', Math.ceil(n / rows));
      btn.textContent = S.all ? 'Fewer values ▴' : 'All ' + n + ' values ▾'; btn.setAttribute('aria-expanded', S.all ? 'true' : 'false');
      el.classList.remove('is-tight'); if ([].some.call(el.querySelectorAll('.fg-item'), function (c) { var l = c.querySelector('label'); return c.offsetWidth && l && l.scrollWidth > l.clientWidth + 1; })) el.classList.add('is-tight');       // no room for the ▾ behind the unit
    };
    btn.addEventListener('click', function () { S.all = !S.all; LAYOUT(); });
    // a cell with several fields: S.pick(cell, id) says which one stands in the closed cell; S.cell(cell, on) opens or closes the box. All fields stay the page's own inputs.
    S.pick = function (w, id) { w.__pick = id; [].forEach.call(w.querySelectorAll('.fg-item'), function (c) { mark(c, 'cell', !w.__ph && k(inp(c)) !== id); }); };
    S.cell = function (w, on) {
      if (!!on === !!w.__ph) return; if (on) { [].forEach.call(el.querySelectorAll('.wts-cell.is-open'), function (x) { S.cell(x, false); }); closeMenus(); w.__ph = mk('div', 'wts-cell-ph'); el.insertBefore(w.__ph, w); w.style.setProperty('--wts-x', Math.max(0, Math.min(w.__ph.offsetLeft, el.clientWidth - 340)) + 'px'); } else { w.__ph.remove(); w.__ph = null; }
      w.classList.toggle('is-open', !!on); el.classList.toggle('is-open', !!on); S.pick(w, w.__pick); if (on) { var i = inp(w); i.focus({ preventScroll: true }); if (i.select) i.select(); }
    };
    el.addEventListener('click', function (e) { var u = e.target.closest('.wts-cell .wts-u'); if (u) { e.stopPropagation(); S.cell(u.closest('.wts-cell'), true); } });
    S.outside = function (t) { [].forEach.call(el.querySelectorAll('.wts-cell.is-open'), function (w) { if (!w.contains(t)) S.cell(w, false); }); };
    var box = null; if (o.together) { box = mk('div', 'wts-setbox rp-skip', '<div hidden role="status"><span></span><button type="button" class="wts-b wts-b--main">Set</button></div>'); el.after(box); box.querySelector('button').addEventListener('click', function () { send(); }); }
    function look(t, st, say) {                        // st: '' | 'pending' | 'set'
      var c = cellOf(t); if (!c) return; c.classList.toggle('is-pending', st === 'pending'); c.classList.toggle('is-set', st === 'set'); c.classList.remove('is-narrow'); if (st === 'set') { var l = c.querySelector('label'); if (l && l.scrollWidth > l.clientWidth + 1) c.classList.add('is-narrow'); } if (say) c.setAttribute('data-say', say); else c.removeAttribute('data-say');
    }
    function count() { if (!box) return; var n = wait.filter(function (w) { return !w.auto; }).length || wait.length, d = box.firstChild; d.hidden = !n; if (n) { d.firstChild.textContent = 'Enter sets ' + (n === 1 ? 'it' : 'them'); d.lastChild.textContent = n === 1 ? 'Set 1 value' : 'Set ' + n + ' values'; } }
    function paint(t) {                                // after each key
      var b = base(t), diff = b && shown(t) !== b.v; if (o.together) { if (diff && !waiting(t)) wait.push(b); if (diff) waiting(t).auto = false; else if (waiting(t)) wait.splice(wait.indexOf(waiting(t)), 1); count(); }
      look(t, diff ? 'pending' : '', diff && !o.together ? room4(t) : null);
    }
    function room4(t) { var c = cellOf(t), l = c.querySelector('label'); return c.clientWidth - l.scrollWidth > 88 ? 'Enter sets it' : 'Enter ↵'; }
    function find(key) { return [].filter.call(el.querySelectorAll('input,select'), function (i) { return k(i) === key; })[0] || null; }
    function unit(c) { var U = G.WTS_units, t = c.getAttribute('data-wts-unit-cat'); return t && U && U.getSystem() === 'metric' ? function (x, back) { return U.convertCategory(x, t, back ? 'imperial' : 'metric', back ? 'metric' : 'imperial'); } : function (x) { return x; }; }
    S.num = function (key) { var c = find(key), x = c ? parseFloat(shown(c)) : NaN; return isFinite(x) ? unit(c)(x) : NaN; };                             // the number in Field units, as derive needs it
    S.set = function (key, x, say) { var c = find(key); if (!c || !isFinite(x)) return; var y = unit(c)(x, true), dp = +c.getAttribute('data-dp'), text = String(+(c.hasAttribute('data-dp') ? y.toFixed(dp) : y.toPrecision(4))); if (shown(c) === text) return; if (!waiting(c)) { var g0 = grab(c); g0.auto = true; wait.push(g0); } put(c, text); var w = waiting(c); if (w.v === text) { wait.splice(wait.indexOf(w), 1); look(c, ''); } else { w.say = say; look(c, 'pending', say); } count(); };      // the page moves another cell (GOR, water cut): it waits too
    S.value = function (key) { var c = find(key); return c ? shown(c) : null; };
    S.waiting = function () { return wait.map(function (w) { return k(w.el); }); };
    S.committed = function (t) { var b = base(t); return b && shown(t) !== b.v ? { v: b.v, memo: b.memo } : null; };
    function finish(t) { t.blur(); if (open && open.el === t && shown(t) !== open.v) fire(t, 'change'); }                                              // leaving a field sends its 'change'; where it does not (a value the entry box wrote, the test harness) the strip sends it
    S.settle = function () { if (!o.together && open && here(open.el) && shown(open.el) !== open.v) finish(open.el); };      // an open entry of a simple strip counts; waiting cells of a running model never set themselves
    S.back = function () { var n = wait.map(function (w) { return (cellOf(w.el).querySelector('label').getAttribute('data-short') || '') + ' ' + num(shown(w.el)); }); var l = wait; wait = []; l.forEach(function (w) { giveBack(w.el, w); look(w.el, ''); }); open = null; count(); return n; };
    function send() {
      if (!wait.length) return; var l = wait.map(function (w) { return { key: k(w.el), el: w.el, from: w.v, to: shown(w.el), auto: !!w.auto }; }), els = wait.map(function (w) { return w.el; }), says = wait.map(function (w) { return w.auto && w.say || null; }); wait = []; open = null; count();
      var f = typeof o.after === 'function' ? o.after() : null; busy = true; if (f && f.focus) f.focus({ preventScroll: true }); busy = false;      // the focus goes first: leaving a typed field fires its own 'change', which must not count again
      els.forEach(function (t, n) { look(t, 'set', says[n]); fire(t, 'input'); });                                                              // the autosave hears these; the page does not
      [].forEach.call(el.querySelectorAll('.wts-cell.is-open'), function (w) { S.cell(w, false); }); if (o.onSet) o.onSet(l);
    }
    S.send = send;
    el.addEventListener('focusin', function (e) { if (e.target.matches('input,select') && !waiting(e.target)) open = grab(e.target); });
    // An unfinished entry goes no further than this: autosave and units layer have heard it (they listen further up), the page has not. The autosave asks WTS_ui.committed(el) and keeps the value that is set.
    el.addEventListener('input', function (e) { if (e.target.matches('input,select')) { if (!(e.detail && e.detail.user)) { [].forEach.call(el.querySelectorAll('.is-set'), function (c) { c.classList.remove('is-set'); c.removeAttribute('data-say'); }); paint(e.target); } } e.stopPropagation(); }, true);
    el.addEventListener('change', function (e) {
      var t = e.target; if (!t.matches('input,select')) return;
      if (o.together) { e.stopPropagation(); if (!busy && !(e.detail && e.detail.user)) { paint(t); if (o.derive) o.derive(k(t), S); } return; }
      S.last = open && open.el === t ? open : null; open = grab(t); look(t, 'set');
    }, true);
    function step(t, up) {                              // data-inc is in Field units; in Metric the nearest step of 1, 2 or 5
      var U = G.WTS_units, c = t.getAttribute('data-wts-unit-cat'), st = parseFloat(t.getAttribute('data-inc')) || 1, lo = parseFloat(t.min), cv = function (x) { return U.convertCategory(x, c, 'imperial', 'metric'); };
      if (c && U && U.getSystem() === 'metric') { var d = Math.abs(cv(st) - cv(0)), p = Math.pow(10, Math.floor(Math.log(d) / Math.LN10 + 1e-9)); if (d > 0) st = [1, 2, 5, 10].map(function (m) { return m * p; }).sort(function (x, y) { return Math.abs(Math.log(x / d)) - Math.abs(Math.log(y / d)); })[0]; if (isFinite(lo)) lo = cv(lo); }
      var v = (parseFloat(shown(t)) || 0) + (up ? st : -st); if (isFinite(lo) && v < lo) v = lo;
      put(t, String(+v.toFixed(6)), null); if (o.together) { paint(t); if (o.derive) o.derive(k(t), S); } else { fire(t, 'input'); fire(t, 'change'); }
    }
    el.addEventListener('keydown', function (e) {
      var t = e.target; if (!t.matches('input,select')) return;
      if (e.key === 'Escape') { var b = base(t), w0 = t.closest('.wts-cell.is-open'); if (w0 && !(b && shown(t) !== b.v)) { e.preventDefault(); e.stopPropagation(); S.cell(w0, false); var u0 = w0.querySelector('.wts-u'); if (u0) u0.focus(); return; } if (b && shown(t) !== b.v) { e.preventDefault(); e.stopPropagation(); if (waiting(t)) wait.splice(wait.indexOf(waiting(t)), 1); giveBack(t, b); open = grab(t); look(t, ''); count(); if (t.select) t.select(); } }
      else if (e.key === 'Enter') { e.preventDefault(); if (o.together) { if (wait.length) { if (o.derive && base(t) && shown(t) !== base(t).v) o.derive(k(t), S); send(); } else { var f = typeof o.after === 'function' ? o.after() : null; if (f && f.focus) f.focus({ preventScroll: true }); } return; }
        var id = t.id; finish(t); if (G.matchMedia && matchMedia('(pointer:coarse)').matches) return; var n = t.isConnected ? t : $(id); if (n) { n.focus({ preventScroll: true }); if (n.select) n.select(); } }      // leaving the field gives exactly one 'change'; on touch the keyboard closes
      else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && t.tagName === 'INPUT' && t.getAttribute('data-inc')) { e.preventDefault(); step(t, e.key === 'ArrowUp'); }
    });
    TIDY(); STRIPS.push(S); S.layout(); return S;
  }
  function committed(el) { for (var i = 0; i < STRIPS.length; i++) { var c = STRIPS[i].el.contains(el) && STRIPS[i].committed(el); if (c) return c; } return null; }
  function settle(leave) { var left = []; STRIPS.forEach(function (s) { if (!here(s.el)) return; s.settle(); if (leave && s.together && s.waiting().length) left = left.concat(s.back()); }); return left.length ? 'Not set: ' + left.join(', ') : null; }      // the caller shows the sentence with done() when the new page or unit stands (a page change clears an older message)

  // ── answers ──────────────────────────────────────────────────────────
  function ANSWERS(host, list, onPick) {                // list: [{label, value, st:'ok'|'warn'|'bad'|null, open, title, old}]
    while (host.children.length > list.length) host.lastChild.remove();
    list.forEach(function (a, i) { var b = host.children[i]; if (!b) { b = mk('button', 'wts-a', '<span></span><b></b>'); b.type = 'button'; b.addEventListener('click', function () { if (onPick && b.__open) onPick(b.__open); }); host.appendChild(b); }
      b.__open = a.open; b.className = 'wts-a' + (a.st ? ' is-' + a.st : '') + (a.old ? ' is-old' : ''); if (b.firstChild.textContent !== a.label) b.firstChild.textContent = a.label; if (b.lastChild.textContent !== a.value) b.lastChild.textContent = a.value; b.title = a.title || ''; b.setAttribute('aria-label', a.label + ' ' + a.value + (a.st === 'warn' ? ', needs a look' : a.st === 'bad' ? ', not right' : '') + (a.old ? ', old: inputs changed' : '')); });
    var was = host.__h; host.__h = host.offsetHeight; if (host.__h !== was) { LAYOUT(); if (was !== undefined) REFIT(); }      // the row came, went or got another line: free height again, and what stands on the page already is drawn again
  }
  // ── old results: chip in the header, faded result with a chip in its title, run button orange ──
  function STALE(on, o) {                               // {why, boxes:[result boxes], answers: element, run: button}
    var c = $('pgStaleChip'); if (on && !c) { c = mk('span', 'v5-stale-chip'); c.id = 'pgStaleChip'; c.setAttribute('role', 'status'); var h = D.querySelector('.pg-head>div'); if (h) h.appendChild(c); } if (c) { if (on) { c.textContent = '⚠ Inputs changed'; c.title = o.why || ''; } else c.remove(); }
    (o.boxes || []).forEach(function (b) { b.classList.toggle('wts-old', !!on); var t = b.querySelector('.rbox-title,.card-title'), x = b.querySelector('.wts-oldchip'); if (on && t && !x) { x = mk('span', 'wts-oldchip rp-skip', 'Inputs changed'); t.appendChild(x); } else if (!on && x) x.remove(); });
    if (o.answers) [].forEach.call(o.answers.children, function (a) { a.classList.toggle('is-old', !!on); }); if (o.run) o.run.classList.toggle('wts-b--main', !!on);
  }

  // ── messages ─────────────────────────────────────────────────────────
  function SAY(text) { var e = $('wts_say'); if (!e) { e = mk('div', 'wts-vh'); e.id = 'wts_say'; e.setAttribute('role', 'status'); D.body.appendChild(e); } e.textContent = ''; e.textContent = text; }
  function DONE(text, o) {                              // done, can be undone: in the status line of the module, else a layer at the lower left of the working area; never moves the page
    o = o || {}; var old = D.querySelector('.wts-msg'); if (old) old.remove(); if (!text) return; SAY(text);
    var line = D.querySelector('#pgBody .wts-status:not(.wts-pane-off)'), m = mk('div', 'wts-msg rp-skip', '<span></span>'); m.firstChild.textContent = text; m.firstChild.title = text; m.setAttribute('data-rp-nosnap', '');
    function b(t, f, l) { var x = mk('button', '', t); x.type = 'button'; if (l) x.setAttribute('aria-label', l); x.addEventListener('click', function () { m.remove(); if (f) f(); }); m.appendChild(x); }
    if (o.undo) b('Undo', o.undo); b('×', null, 'Close'); if (line && line.getClientRects().length) line.appendChild(m); else { m.classList.add('wts-layer'); (D.querySelector('.main') || D.body).appendChild(m); }
  }
  // render() calls it before the new page draws: message and notes of the old page go, so what the new page writes while it draws stays. Not at 'h2oil:pagechange': that comes after the drawing.
  function CLEAR() { DONE(null); if (NOTES.some(function (n) { return !n.keep; })) { NOTES = NOTES.filter(function (n) { return n.keep; }); NOTE({ id: '', gone: true }); } }
  var NOTES = [];
  function NOTE(n, gone) {                              // needs a decision or blocks the result: one line under the header (34 px), one at a time
    if (typeof n === 'string') n = { id: n, gone: true }; NOTES = NOTES.filter(function (x) { return x.id !== n.id; }); if (!n.gone && gone !== null) { if (n.first) NOTES.unshift(n); else NOTES.push(n); }
    var h = $('pgNote'); if (!h) { h = mk('div', 'pg-note rp-skip'); h.id = 'pgNote'; var b = $('pgBody'); b.parentNode.insertBefore(h, b); } h.textContent = ''; var x = NOTES[0]; if (x && x.el) { h.setAttribute('role', 'status'); x.el.removeAttribute('style'); x.el.className = 'pg-note-in'; var s0 = x.el.querySelector('span'); if (s0) s0.title = s0.textContent; h.appendChild(x.el); } else if (x) { h.setAttribute('role', x.bad ? 'alert' : 'status'); var t = mk('span', 'pg-note-t'); t.textContent = x.text; t.title = x.text; h.appendChild(t); (x.actions || []).forEach(function (a) { var q = mk('button', 'wts-b'); q.type = 'button'; q.textContent = a.label; q.addEventListener('click', a.run); h.appendChild(q); }); var c = mk('button', 'wts-b wts-b--ic', '×'); c.type = 'button'; c.setAttribute('aria-label', 'Close'); c.addEventListener('click', function () { NOTE(x.id); }); h.appendChild(c); } REFIT();
  }

  NOTE.has = function (id) { return NOTES.some(function (x) { return x.id === id; }); };      // a waiting note is not on the page: ask the list, not the document

  // ── one function decides everything that hangs on size: width class, height class, bars, strips, what stays in view, free height ──
  function fixed(b) { b = b || $('pgBody'); var t = b && b.querySelector('.wts-top'); if (!t) return null; return b.classList.contains('wts-loose') ? t.querySelector('.wts-bar') : t; }
  function typing() { var a = D.activeElement; return !!(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && G.matchMedia && matchMedia('(pointer:coarse)').matches); }
  function LAYOUT() {
    var m = MAIN(), b = $('pgBody'); if (!m || !b) return;
    var w = m.clientWidth || 1200, kw = w >= 1160 ? 'xl' : w >= 1000 ? 'l' : w >= 600 ? 'm' : 's', h = G.innerHeight || 900, kh = h <= 520 ? 'min' : h < 700 ? 'low' : 'ok';
    if (m.getAttribute('data-w') !== kw) { m.setAttribute('data-w', kw); closeMenus(); }
    if (m.getAttribute('data-h') !== kh && !typing()) m.setAttribute('data-h', kh);                  // the screen keyboard makes the window low: not while someone types
    var t = b.querySelector('.wts-top'); if (!t) { b.classList.remove('wts-loose'); b.style.removeProperty('--wts-stick'); b.style.setProperty('--wts-room', room() + 'px'); return; }
    TIDY(); STRIPS.forEach(function (s) { if (here(s.el)) s.layout(); }); BAR(t.querySelector('.wts-bar')); [].forEach.call(b.querySelectorAll('.wts-row2'), BAR);
    [].forEach.call(b.querySelectorAll('.wts-tabs'), function (l) { if (l.__slide) l.__slide(); });
    b.classList.remove('wts-loose'); if (kw === 's' || kh === 'min' || t.offsetHeight > .3 * b.clientHeight) b.classList.add('wts-loose');
    var f = fixed(b); b.style.setProperty('--wts-stick', (f ? f.offsetHeight - 10 : 0) + 'px'); b.style.setProperty('--wts-room', room() + 'px');
  }
  var PANE = '[data-wts-pane],[data-wts-sub],[data-wts-view]';
  function over(el, body) {                            // what stands over el: inside its own pane, and what stands over that pane and belongs to no tab (small tabs, a heading, padding), up to the box of the panes
    var Y = function (e) { return e.getBoundingClientRect().top; }, px = function (e, p) { return Math.max(0, parseFloat(getComputedStyle(e)[p]) || 0); }, a = el.closest(PANE), b = $('pgBody'), h, x, s, shut = [];
    if (!a) return body ? Y(el) - Y(body) : Y(el) - Y(b) + b.scrollTop - px(b, 'paddingTop');
    for (x = a; x && x !== body && x !== b; x = x.parentElement) if (x.classList.contains('wts-pane-off')) { x.classList.remove('wts-pane-off'); shut.push(x); }      // measured as if open: a closed pane has no padding
    h = Y(el) - Y(a);
    for (x = a; x && x !== body && x !== b; x = x.parentElement) {
      for (s = x.previousElementSibling; s; s = s.previousElementSibling) if (!s.matches(PANE) && !s.matches('.wts-top') && s.offsetHeight && s.getBoundingClientRect().bottom <= Y(x) + 1) h += s.offsetHeight + px(s, 'marginBottom');
      if (x.parentElement !== body && x.parentElement !== b) h += px(x.parentElement, 'paddingTop') + px(x.parentElement, 'borderTopWidth');
    }
    shut.forEach(function (e) { e.classList.add('wts-pane-off'); }); return h;
  }
  // Free height of a tab, the same whichever tab is open: from the lower edge of the module top to the lower edge of the page. With an element its place inside its own pane is taken off (works in a closed pane too).
  function room(el, o) {
    if (el && el.nodeType !== 1) { o = el; el = null; } o = o || {}; var b = $('pgBody'); if (!b) return o.min || 0;
    var B = b.getBoundingClientRect(), pb = parseFloat(getComputedStyle(b).paddingBottom) || 0, t = b.querySelector('.wts-top'), body = b.querySelector('.wts-body') || (t && t.nextElementSibling), y0;
    if (body) { var p = body.previousElementSibling; y0 = (body.getBoundingClientRect().top + b.scrollTop) - B.top; } else y0 = parseFloat(getComputedStyle(b).paddingTop) || 0;
    var off = o.above || 0; if (el) off += over(el, body);
    return Math.max(o.min || 0, Math.min(o.max || 1e5, Math.floor(b.clientHeight - y0 - pb - off - (o.below || 0))));
  }
  var pend = 0; function REFIT() { if (pend) return; pend = 1; requestAnimationFrame(function () { pend = 0; G.dispatchEvent(new Event('resize')); }); }
  G.addEventListener('resize', LAYOUT); D.addEventListener('focusout', function () { if (G.matchMedia && matchMedia('(pointer:coarse)').matches) setTimeout(LAYOUT, 0); });

  // ── what is no longer on the page is forgotten; one listener per event on document for all lists, strips, folds and menus ──
  function TIDY(all) {                                 // while a page builds itself a part may not be on the page yet: it is forgotten only after it was there once; at a page change (all) everything that is not there
    function stay(x, e) { if (here(e)) { x.__on = true; return true; } return !all && !x.__on; }
    SETS = SETS.filter(function (s) { if (stay(s, s.root)) return true; if (s._mo) s._mo.disconnect(); return false; });
    STRIPS = STRIPS.filter(function (s) { return stay(s, s.el); }); FOLDS = FOLDS.filter(function (f) { return stay(f, f.el); }); MENUS = MENUS.filter(function (m) { return stay(m, m.btn); });
  }
  D.addEventListener('h2oil:pagechange', function () { TIDY(true); });
  D.addEventListener('wts:unit-system-changed', function () { FOLDS.forEach(function (f) { if (here(f.el)) f.sum(); }); });
  D.addEventListener('pointerdown', function (e) { STRIPS.forEach(function (s) { if (here(s.el)) s.outside(e.target); }); }, true);

  G.WTS_panes = PANES;
  G.WTS_ui = { strip: STRIP, committed: committed, settle: settle, answers: ANSWERS, stale: STALE, menu: MENU, rows: ROWS, closeMenus: closeMenus, seg: SEG, bar: BAR, text: TEXT, fold: FOLD, room: room, refit: REFIT, layout: LAYOUT, note: NOTE, done: DONE, clear: CLEAR, say: SAY, slide: slide, num: num, more: moreRows };
  G.__kitCount = function () { return { lists: SETS.length, strips: STRIPS.length, folds: FOLDS.length, menus: MENUS.length }; };      // trials only
  G.__kitRef = function () { var s = mk('style'); s.id = 'ui63_kit'; s.textContent = CSS; D.head.appendChild(s); var m = MAIN(); if (m && G.ResizeObserver) new ResizeObserver(LAYOUT).observe(m); LAYOUT(); }; G.__kitCss = CSS;
})();
