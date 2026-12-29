// =============================================================================
// 62-modbus-page.js — "Modbus" configuration page (route `modbus`, group "Live Data")
// -----------------------------------------------------------------------------
// Devices (transport, address, unit id, poll rate, timeout, retries, byte/word order),
// tags (register table, address with a 0/1-based toggle, data type, word order,
// scaling, units, alarm limits, deadband, link to a well-test variable, historian
// logging), "Test read" per tag, live monitor, global pause, JSON / CSV import and
// export, write protection ("Enable writes" + confirmation), the built-in virtual
// slave (WTS_sim / waveform / manual) and the connection guide: WebSocket-bridge setup
// (one click: the Windows installer exe / the macOS-Linux curl one-liner from the GitHub release →
// "Check bridge" via GET /health; "Advanced / manual setup": install Node → bundled bridge package →
// an installer generated for the configured bridge devices), Web Serial RTU, iOS native TCP,
// troubleshooting. The guide card is .rp-skip (kept out of PDF / Quick Report).
//
// The page state lives in localStorage 'wts_modbus_config' (WTS_modbus.saveConfig);
// the root carries data-no-persist so the host page autosave leaves it alone.
// Bridge helpers: window.WTS_modbusBridgeSetup (65-modbus-bridge-setup.js), bridge files:
// window.WTS_modbusBridgePack (64-modbus-bridge-pack.js, generated from tools/modbus-bridge/).
// Registers itself in window.WTS_calcRegistry (host plug-in registry).
// =============================================================================
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var M = G.WTS_modbus;
if (!M || !M.getConfig) return;

var OWNER = 'modbus-page';
var ctl = null;           // active page controller

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function byId(id) { return (typeof document !== 'undefined') ? document.getElementById(id) : null; }
function isNum(x) { return typeof x === 'number' && isFinite(x); }
function opt(v, label, sel) { return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(label) + '</option>'; }
function fmtTime(t) { if (!t) return '—'; var d = new Date(t), p = function (x) { return x < 10 ? '0' + x : '' + x; }; return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); }
function fmtVal(v) { return M.fmtNum ? M.fmtNum(v) : String(v); }

var lastUrl = null;
function bytesB64(b) {
    var S = G.WTS_modbusBridgeSetup;
    if (S && S.base64) return S.base64(b);
    var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return G.btoa(s);
}
// text or bytes (Uint8Array) → a download; in the iOS app the share sheet (ios-bridge.js).
function download(name, text, type) {
    try {
        var bin = typeof text !== 'string';
        if (typeof G.iosSaveFile === 'function') {
            Promise.resolve(G.iosSaveFile(name, bin ? bytesB64(text) : text, bin)).catch(function (e) { console.warn('[modbus] share failed', e); });
            return true;
        }
        var blob = new Blob([text], { type: type || 'text/plain' });
        var a = document.createElement('a');
        if (lastUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) { try { URL.revokeObjectURL(lastUrl); } catch (e) {} }
        a.href = lastUrl = URL.createObjectURL(blob); a.download = name;
        (document.body || document.documentElement).appendChild(a); a.click();
        if (a.parentNode) a.parentNode.removeChild(a);
        return true;
    } catch (e) { console.warn('[modbus] download failed', e); return false; }
}
M.download = download;

function injectCss() {
    if (typeof document === 'undefined' || byId('wts-modbus-css')) return;
    var s = document.createElement('style');
    s.id = 'wts-modbus-css';
    s.textContent = [
        '.mb-scroll{overflow-x:auto;max-width:100%}',
        '.mb-table{min-width:900px}',
        '.mb-table td{padding:5px 6px;vertical-align:middle}',
        '.mb-table th{padding:6px;white-space:nowrap}',
        '.mb-table input,.mb-table select{width:100%;min-width:56px}',
        '.mb-table input.mb-w-s{min-width:52px}.mb-table input.mb-w-m{min-width:90px}.mb-table input.mb-w-l{min-width:130px}',
        '.mb-table tr.mb-err td{background:rgba(248,81,73,.06)}',
        '.mb-live{font-family:"Courier New",monospace;white-space:nowrap;font-size:12px}',
        '.mb-q-good{color:var(--green)}.mb-q-stale{color:var(--orange,#d29922)}.mb-q-bad{color:var(--red)}.mb-q-init{color:var(--text3)}',
        '.mb-pill{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:12px;border:1px solid var(--border);font-size:11px;font-weight:600;margin:2px 6px 2px 0;background:var(--bg1)}',
        '.mb-dot{width:8px;height:8px;border-radius:50%;background:var(--text3);display:inline-block}',
        '.mb-dot.online{background:var(--green)}.mb-dot.error{background:var(--red)}.mb-dot.connecting,.mb-dot.paused,.mb-dot.partial{background:var(--orange,#d29922)}',
        '.mb-btn-s{padding:5px 10px;font-size:11px}',
        '.mb-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}',
        '.mb-msgs{font-size:12px;margin-top:8px}',
        '.mb-guide h4{margin:10px 0 4px;font-size:13px;color:var(--text)}.mb-guide p,.mb-guide li{font-size:12px;color:var(--text2);line-height:1.5}',
        '.mb-guide code{background:var(--bg1);padding:1px 5px;border-radius:4px;font-size:11px}',
        '.mb-slider{display:grid;grid-template-columns:minmax(160px,1fr) 2fr 90px;gap:8px;align-items:center;font-size:12px;margin:4px 0}',
        '@media (max-width:700px){.mb-slider{grid-template-columns:1fr}}',
        '.mb-guide details.mb-sec{border:1px solid var(--border);border-radius:8px;padding:6px 12px;margin:8px 0;background:var(--bg1);min-width:0}',
        '.mb-guide details.mb-sec>summary{cursor:pointer;font-weight:600;font-size:13px;color:var(--text);padding:4px 0}',
        '.mb-guide .btn-row{flex-wrap:wrap}',
        '.mb-steps{margin:8px 0 0;padding-left:20px}.mb-steps>li{margin:0 0 14px;font-size:12px;color:var(--text2)}.mb-steps>li>b{color:var(--text);font-size:13px}',
        '.mb-cmd{margin:6px 0;min-width:0}.mb-cmd-l{font-size:11px;color:var(--text3);margin-bottom:2px}.mb-cmd-r{display:flex;gap:6px;align-items:flex-start;min-width:0}',
        '.mb-cmd pre{flex:1 1 auto;min-width:0;margin:0;padding:6px 8px;border:1px solid var(--border);border-radius:6px;background:var(--bg2,var(--bg1));white-space:pre-wrap;word-break:break-all;overflow-wrap:anywhere;font-size:11px;line-height:1.45}',
        '.mb-guide .mb-cmd pre code{background:none;padding:0;font-size:11px}',
        '.mb-os{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px}',
        '.mb-targets,.mb-hints{margin:6px 0;padding-left:18px}.mb-hints li{margin:2px 0}',
        '.mb-inl{display:flex;flex-direction:column;gap:4px;font-size:12px;margin:8px 0}.mb-inl input{width:100%;max-width:420px;box-sizing:border-box}',
        '.mb-chk{display:flex;gap:8px;align-items:center;font-size:12px;margin:4px 0}',
        '.mb-verdict{font-size:13px;font-weight:600;margin:8px 0 4px;overflow-wrap:anywhere}.mb-hint{font-size:11px;color:var(--text3);margin-top:4px;overflow-wrap:anywhere}',
        '.mb-note{border-left:3px solid var(--green);padding:6px 10px;margin:6px 0 10px;font-size:12px;color:var(--text2);background:var(--bg1);border-radius:0 6px 6px 0}',
        '.mb-guide a.mb-dl{display:inline-flex;align-items:center;gap:6px;font-size:14px;padding:10px 16px;text-decoration:none;max-width:100%;box-sizing:border-box;white-space:normal}',
        '.mb-quick-lines{margin:8px 0;padding-left:20px}.mb-quick-lines li{margin:3px 0}',
        '.mb-guide details.mb-adv-sec{background:transparent}',
        '.mb-tpl-modes{display:flex;flex-direction:column;gap:4px;font-size:12px;margin:6px 0}.mb-tpl-modes label{display:flex;gap:6px;align-items:center}',
        '.mb-tpl-prev{font-size:12px}',
        // 6.6: seven panes under one bar (docs/UI-PLAN.md 5.4). The two tables are one table each; what a pane shows of it is a set of columns (data-set), so no field exists twice
        '#mbc_root .card{padding:8px 12px;margin:0 0 8px}#mbc_root .mb-head{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin:0 0 8px;font-size:12.5px;color:var(--text2)}#mbc_root .mb-head .fg-item{display:flex;flex-direction:row;align-items:center;gap:6px}#mbc_root .mb-head .fg-item label{margin:0;font-size:12px;font-weight:500;text-transform:none;letter-spacing:0;white-space:nowrap}#mbc_root .mb-head select{width:auto;height:28px;padding:2px 6px;font-size:12.5px}',
        '#mbc_root .mb-box{overflow:auto;max-height:max(240px,calc(var(--wts-room,600px) - 78px));border:1px solid var(--border);border-radius:6px}#mbc_root .mb-box .mb-table{min-width:0;width:100%;margin:0}#mbc_root .mb-box thead th{position:sticky;top:0;z-index:2;background:var(--bg3);text-transform:none}#mbc_root .mb-box td:first-child,#mbc_root .mb-box th:first-child{position:sticky;left:0;z-index:1;background:var(--bg3)}#mbc_root .mb-box th:first-child{z-index:3}#mbc_root .mb-box td{padding:3px 4px}',
        '#mbc_root .mb-box input:not([type=checkbox]),#mbc_root .mb-box select{height:28px;padding:2px 6px;font-size:12.5px}#mbc_root .mb-box input[type=number]{min-width:58px}#mbc_root .mb-box .mb-two{display:flex;gap:4px}',
        // a cell of another set of columns: out of sight and out of reach (inert, cols()), but there: the report reads every field of the table as before
        '#mbc_root .mb-box{position:relative}#mbc_root .mb-box tr>.mb-off{position:absolute;left:0;z-index:0;width:1px!important;max-width:1px;height:1px!important;min-width:0;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}#mbc_root.has-line .mb-box{max-height:max(240px,calc(var(--wts-room,600px) - 134px))}#mbc_root.has-line #mbc_tags[data-set=tags] .mb-box{max-height:max(240px,calc(var(--wts-room,600px) - 158px))}',
        '#mbc_tags[data-set=tags][data-half=fmt] .mb-table{width:auto}#mbc_root .mb-box select{min-width:112px}#mbc_root .mb-box input[data-f=unit]{min-width:90px}#mbc_root .mb-box select[data-f=type]{min-width:150px}#mbc_root .mb-box select[data-f=table]{min-width:138px}#mbc_root .mb-box select[data-f=order]{min-width:160px}',
        '#mbc_tags[data-set=alarms] .mb-table,#mbc_tags[data-set=logging] .mb-table{width:auto}#mbc_tags[data-set=alarms] input[type=number]{width:92px}#mbc_tags[data-set=logging] input[type=number]{width:92px}',
        '#mbc_root .mb-first{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.main[data-w=s] #mbc_root .mb-first{grid-template-columns:minmax(0,1fr)}#mbc_root .mb-first[hidden]{display:none}#mbc_root .mb-first>button{display:block;text-align:left;padding:14px 16px;border:1px solid var(--border);border-radius:8px;background:var(--bg2);color:var(--text2);font:inherit;font-size:12.5px;line-height:1.5;cursor:pointer}#mbc_root .mb-first b{display:block;margin:0 0 4px;font-size:14px;color:var(--text)}@media (hover:hover){#mbc_root .mb-first>button:hover{border-color:var(--accent)}}',
        '#mbc_root .mb-errs{margin:8px 0 0;font-size:12.5px;color:var(--text)}#mbc_root .mb-errs:empty,#mbc_root .mb-line:empty{display:none}#mbc_root .mb-errs button{display:block;padding:3px 0;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}#mbc_root .mb-line{margin:0 0 8px;padding:6px 10px;border:1px solid var(--border);border-radius:8px;background:var(--bg2);font-size:12.5px}',
        '#mbc_tpl[hidden]{display:none}#mbc_tpl .mb-tpl{width:680px;margin-top:max(0px,4vh);padding:12px 16px;display:flex;flex-direction:column;max-height:min(640px,calc(100vh - 48px));max-height:min(640px,calc(100dvh - 48px))}#mbc_tpl .mb-tpl-b{overflow:auto;min-height:0;flex:1 1 auto;padding-right:4px}#mbc_tpl .mb-tpl .fg{grid-template-columns:repeat(auto-fill,minmax(190px,1fr))}#mbc_tpl .mb-tpl .fg.is-top{grid-template-columns:repeat(6,minmax(0,1fr))}#mbc_tpl .fg.is-top>*{grid-column:span 2}#mbc_tpl .fg.is-top>:nth-child(-n+2){grid-column:span 3}.main[data-w=s] #mbc_tpl .fg.is-top>:nth-child(-n+3){grid-column:1/-1}.main[data-w=s] #mbc_tpl .fg.is-top>:nth-child(n+4){grid-column:span 3}#mbc_tpl details{margin:8px 0;border:1px solid var(--border);border-radius:6px;padding:0 10px}#mbc_tpl details[open]{padding-bottom:8px}#mbc_tpl summary{cursor:pointer;min-height:30px;line-height:30px;font-size:12.5px;font-weight:600}#mbc_tpl .wts-take-f{flex-wrap:wrap}',
        '.main:is([data-w=xl],[data-w=l]) #mbc_res{max-height:var(--wts-room);overflow:auto}#mbc_res{overflow-x:auto}.main[data-w=s] #mbc_root .mb-box{max-height:none!important}',
        '.main[data-w=s] #mbc_root .btn-row{flex-direction:row;flex-wrap:wrap;gap:6px}.main[data-w=s] #mbc_root .btn-row>button{width:auto}.main[data-w=s] #mbc_root .mb-slider{grid-template-columns:minmax(0,1fr) auto;gap:0 8px;margin:0 0 4px}.main[data-w=s] #mbc_root .mb-slider>input[type=range]{grid-column:1/-1;grid-row:2}',
        // a phone: two fields side by side in the card of a row
        '.main[data-w=s] #mbc_root .mb-box table.wts-stack,.main[data-w=s] #mbc_root .mb-box table.wts-stack>tbody{display:block}.main[data-w=s] #mbc_root .mb-box table.wts-stack>thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.main[data-w=s] #mbc_root .mb-box table.wts-stack tr:not(.wts-stack-head){border-bottom:1px solid var(--border);display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px;padding:8px;align-items:end}.main[data-w=s] #mbc_root .mb-box table.wts-stack tr>td:not(.mb-off){display:block;position:static;height:auto;min-width:0;padding:0;border:0;text-align:left!important;background:none}.main[data-w=s] #mbc_root .mb-box table.wts-stack td[data-label]:not(.mb-off)::before{content:attr(data-label);display:block;max-width:none;padding:0 0 2px;text-transform:none;letter-spacing:0;font-size:12px;line-height:15px;font-weight:400;color:var(--text2)}.main[data-w=s] #mbc_root .mb-box table.wts-stack td:not(.mb-off) :is(select,input:not([type=checkbox])){width:100%!important;min-width:0!important;max-width:100%}.main[data-w=s] #mbc_root .mb-box .mb-tk{justify-content:flex-start}',
        '.main[data-w=m] #mbc_root :is(#mbc_devs,#mbc_tags[data-set=tags]) .mb-box table.wts-stack,.main[data-w=m] #mbc_root :is(#mbc_devs,#mbc_tags[data-set=tags]) .mb-box table.wts-stack>tbody{display:block}.main[data-w=m] #mbc_root :is(#mbc_devs,#mbc_tags[data-set=tags]) .mb-box table.wts-stack>thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.main[data-w=m] #mbc_root :is(#mbc_devs,#mbc_tags[data-set=tags]) .mb-box table.wts-stack tr:not(.wts-stack-head){border-bottom:1px solid var(--border);display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px;padding:8px;align-items:end}.main[data-w=m] #mbc_root :is(#mbc_devs,#mbc_tags[data-set=tags]) .mb-box table.wts-stack tr>td:not(.mb-off){display:block;position:static;height:auto;min-width:0;padding:0;border:0;text-align:left!important;background:none}.main[data-w=m] #mbc_root :is(#mbc_devs,#mbc_tags[data-set=tags]) .mb-box table.wts-stack td[data-label]:not(.mb-off)::before{content:attr(data-label);display:block;max-width:none;padding:0 0 2px;text-transform:none;letter-spacing:0;font-size:12px;line-height:15px;font-weight:400;color:var(--text2)}.main[data-w=m] #mbc_root :is(#mbc_devs,#mbc_tags[data-set=tags]) .mb-box table.wts-stack td:not(.mb-off) :is(select,input:not([type=checkbox])){width:100%!important;min-width:0!important;max-width:100%}.main[data-w=m] #mbc_root :is(#mbc_devs,#mbc_tags[data-set=tags]) .mb-box .mb-tk{justify-content:flex-start}.main[data-w=m] #mbc_root :is(#mbc_devs,#mbc_tags[data-set=tags]) .mb-box table.wts-stack{width:100%!important}.main[data-w=m] #mbc_root :is(#mbc_devs,#mbc_tags[data-set=tags]) .mb-box table.wts-stack>tbody{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:8px}.main[data-w=m] #mbc_root :is(#mbc_devs,#mbc_tags[data-set=tags]) .mb-box table.wts-stack tr:not(.wts-stack-head){border:1px solid var(--border);border-radius:8px;position:relative}.main[data-w=m] #mbc_root .mb-box td{padding:5px 3px}.main[data-w=m] #mbc_root .mb-box input[type=number]{width:72px;min-width:0}',
        // the unit of the tag stands beside its name where its limits and deadbands are typed
        '#mbc_root .mb-u{display:none;font-size:12px;color:var(--text2);margin-left:6px;white-space:nowrap}#mbc_tags:is([data-set=alarms],[data-set=logging]) .mb-u{display:inline-block;min-width:34px}#mbc_tags:is([data-set=alarms],[data-set=logging]) td:first-child{white-space:nowrap}#mbc_tags:is([data-set=alarms],[data-set=logging]) td:first-child input{width:118px;min-width:0}',
        // a list is as wide as the words it shows; before the first reading the column of live values has nothing to show
        '#mbc_tags:not(.has-live)[data-set=tags] :is(td[data-live],th[data-live-h]){display:none}@supports (field-sizing:content){.main:not([data-w=s]) #mbc_root .mb-box td>select{field-sizing:content;min-width:max-content}}#mbc_tags[data-set=tags][data-half=reg] td{padding-left:4px;padding-right:4px}#mbc_tags[data-set=tags][data-half=reg] input[data-f=address]{width:74px;min-width:0}#mbc_tags[data-set=tags][data-half=reg] input[data-f=unit]{width:78px;min-width:0}',
        '.main[data-w=l] #mbc_tags[data-set=tags][data-half=reg] td{padding-left:3px;padding-right:3px}.main[data-w=l] #mbc_tags[data-set=tags][data-half=reg] input[data-f=name]{width:104px;min-width:0}.main[data-w=l] #mbc_tags[data-set=tags][data-half=reg] input[data-f=address]{width:60px}.main[data-w=l] #mbc_tags[data-set=tags][data-half=reg] input[data-f=unit]{width:80px}.main[data-w=l] #mbc_tags[data-set=tags][data-half=reg] [data-act=tag-read]{font-size:0}.main[data-w=l] #mbc_tags[data-set=tags][data-half=reg] [data-act=tag-read]::after{content:"Read";font-size:11px}',
        // cards: the lists have the wider half, the link the whole width, so their words are whole
        '.main:is([data-w=m],[data-w=s]) #mbc_root #mbc_tags[data-set=tags][data-half=reg] .mb-box table.wts-stack tr:not(.wts-stack-head){grid-template-columns:minmax(0,2fr) minmax(0,3fr)}.main:is([data-w=m],[data-w=s]) #mbc_root #mbc_tags[data-set=tags][data-half=reg] .mb-box table.wts-stack tr>td:not(.mb-off):has(>[data-f=link]){grid-column:1/-1;order:2}.main:is([data-w=m],[data-w=s]) #mbc_root #mbc_tags[data-set=tags][data-half=reg] .mb-box table.wts-stack tr>td:last-child{order:3;grid-column:1/-1}.main:is([data-w=m],[data-w=s]) #mbc_root #mbc_tags[data-set=tags][data-half=reg] .mb-box table.wts-stack tr>td>select{padding-left:8px;padding-right:4px}',
        '#mbc_root .mb-find{display:flex;gap:8px;align-items:center;margin:0 0 6px;font-size:12px;color:var(--text2)}#mbc_root .mb-find[hidden]{display:none}#mbc_root .mb-find input{width:200px;max-width:60%;box-sizing:border-box}#mbc_root .mb-box tr.mb-gone{position:absolute!important;left:0;top:0;width:1px;height:1px!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;overflow:hidden;clip-path:inset(50%)}#mbc_tags [data-act=tag-read],#mbc_tags [data-act=tag-del]{vertical-align:middle;min-height:24px}#mbc_root .mb-box tr>.mb-off>*{flex:none!important;min-width:190px!important;max-width:none!important}',
        // with live values the reading says the unit in full beside it: the two columns give the room
        '.main[data-w=l] #mbc_tags.has-live[data-set=tags][data-half=reg] td{padding-left:2px;padding-right:2px}.main[data-w=l] #mbc_tags.has-live[data-set=tags][data-half=reg] input[data-f=unit]{width:60px}.main[data-w=l] #mbc_tags.has-live[data-set=tags][data-half=reg] td[data-live]{font-size:11px}.main[data-w=l] #mbc_tags.has-live[data-set=tags][data-half=reg] :is([data-act=tag-read],[data-act=tag-del]){padding-left:7px;padding-right:7px}',
        '.main[data-w=m] #mbc_tags:is([data-set=alarms],[data-set=logging]) td:first-child input{width:100px}@media (pointer:coarse){.main[data-w=m] #mbc_tags .mb-box{max-height:max(240px,calc(var(--wts-room,600px) - 116px))}.main[data-w=m] #mbc_root #mbc_tags[data-set=tags] .mb-box{max-height:max(240px,calc(var(--wts-room,600px) - 154px))}}',
        '#mbc_root summary{min-height:24px;box-sizing:border-box;line-height:24px}@media (pointer:coarse){#mbc_root summary{min-height:36px;line-height:36px}#mbc_root .mb-guide details.mb-sec>summary{padding:0}}',
        '#mbc_root .mb-slides{columns:2;column-gap:28px;margin-top:8px}#mbc_root .mb-slides>*{break-inside:avoid}.main:is([data-w=m],[data-w=s]) #mbc_root .mb-slides{columns:1}#mbc_root .mb-slider{min-height:30px;margin:0}#mbc_root .mb-slider input[type=range]{height:24px}#mbc_root .mb-tk{display:flex;align-items:center;justify-content:center;min-height:24px;margin:0;cursor:pointer}#mbc_root .mb-tk input,#mbc_root .mb-slider input[type=checkbox]{width:16px;height:16px;min-width:16px}#mbc_root .wts-in select{width:100%;min-width:0;max-width:100%}#mbc_root .wts-in .fg-item{min-width:0}',
        '@media (pointer:coarse){#mbc_root .mb-box input:not([type=checkbox]),#mbc_root .mb-box select,#mbc_root .mb-head select{height:36px;font-size:16px}#mbc_root .mb-box input[type=number]{min-width:84px}#mbc_root .mb-box input[type=text]{min-width:120px}#mbc_root .mb-btn-s{min-height:36px;min-width:36px}#mbc_root .mb-tk,#mbc_root .mb-chk{min-height:36px}#mbc_root input:not([type=checkbox]):not([type=radio]):not([type=range]),#mbc_root select{min-height:36px}#mbc_root .mb-box input[type=checkbox]{width:22px;height:22px}#mbc_root .mb-slider input[type=range]{height:36px}#mbc_root .mb-box .mb-table{width:auto}#mbc_root .mb-errs button,#mbc_tpl summary{min-height:36px;line-height:36px}}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(s);
}

// ─── rendering ───────────────────────────────────────────────────────────────
function transportOpts(sel) { var s = ''; for (var k in M.TRANSPORT_LABELS) s += opt(k, M.TRANSPORT_LABELS[k], sel); return s.replace('<option value="sim"', '<option value="sim" label="Demo device (built-in simulator)"'); }      // the list says what the template box and the tab say; the report keeps its words
function orderOpts(sel, withDefault) { var s = withDefault ? opt('', 'Device default', sel) : ''; M.ORDERS.forEach(function (o) { s += opt(o, o + (o === 'ABCD' ? ' (big-endian)' : o === 'CDAB' ? ' (word swap)' : o === 'BADC' ? ' (byte swap)' : ' (little-endian)'), sel); }); return s; }
function linkOpts(sel) {
    var s = opt('', '— not linked —', sel), grp = null;
    M.VARS.forEach(function (V) {
        if (V.group !== grp) { if (grp) s += '</optgroup>'; grp = V.group; s += '<optgroup label="' + esc(grp) + '">'; }
        s += opt(V.key, V.label + (V.unit ? ' [' + V.unit + ']' : ''), sel);
    });
    return s + (grp ? '</optgroup>' : '');
}
// The help beside the page knows a field by its id, a screen reader by its name: mbc_t_alarm_hi_3 = "Tag 3, HI". The page itself reads the data marks
var _row = 0, NAMES = { name: 'Name', transport: 'Transport', host: 'Host / IP', port: 'Port', url: 'Bridge URL', baud: 'Baud', parity: 'Parity', stopBits: 'Stop bits', pollMs: 'Poll (ms)', timeoutMs: 'Timeout (ms)', retries: 'Retries', maxGap: 'Max gap', enabled: 'On',
    device: 'Device', table: 'Register table', address: 'Address', type: 'Data type', 'scale.mode': 'Scaling', 'scale.rawMin': 'Raw min', 'scale.rawMax': 'Raw max', 'scale.engMin': 'Eng min', 'scale.engMax': 'Eng max', 'scale.gain': 'Gain', 'scale.offset': 'Offset',
    'alarm.lolo': 'LOLO', 'alarm.lo': 'LO', 'alarm.hi': 'HI', 'alarm.hihi': 'HIHI', deadband: 'Deadband', link: 'Link to app variable', log: 'Log', logDeadband: 'Log deadband', logMinMs: 'Log min (ms)', gasBase: 'Gas base', flatS: 'Flat-line time (s)', flatBand: 'Flat-line band', desc: 'Description' };
function nameOf(kind, f) { var dev = kind === 'dev'; return f === 'order' ? (dev ? 'Byte / word order' : 'Word order') : f === 'unit' ? (dev ? 'Unit id' : 'Units') : f === 'name' && !dev ? 'Tag' : NAMES[f] || f; }
function fid(kind, f) {
    var dev = kind === 'dev', n = nameOf(kind, f);
    return ' id="mbc_' + (dev ? 'd' : 't') + '_' + f.replace(/\W/g, '_') + '_' + _row + '" aria-label="' + (dev ? 'Device ' : 'Tag ') + _row + ', ' + n + '"';
}
function inp(kind, id, f, val, type, cls, extra) {
    return '<input' + fid(kind, f) + ' type="' + (type || 'text') + '" data-k="' + kind + '" data-id="' + esc(id) + '" data-f="' + f + '" value="' + esc(val == null ? '' : val) + '"' + (cls ? ' class="' + cls + '"' : '') + (extra || '') + '>';
}
function sel(kind, id, f, optsHtml, extra) { return '<select' + fid(kind, f) + ' data-k="' + kind + '" data-id="' + esc(id) + '" data-f="' + f + '"' + (extra || '') + '>' + optsHtml + '</select>'; }
function chk(kind, id, f, on, extra) { return '<label class="mb-tk"><input' + fid(kind, f) + ' type="checkbox" data-k="' + kind + '" data-id="' + esc(id) + '" data-f="' + f + '"' + (on ? ' checked' : '') + (extra || '') + '></label>'; }

function devicesHtml(c) {
    var rows = c.devices.map(function (d, i) {
        _row = i + 1;
        var tcp = d.transport === 'ws' || d.transport === 'ios', ser = d.transport === 'serial';
        return '<tr data-row="dev" data-id="' + esc(d.id) + '">' +
            '<td>' + inp('dev', d.id, 'name', d.name, 'text', 'mb-w-l') + '</td>' +
            '<td data-c="conn">' + sel('dev', d.id, 'transport', transportOpts(d.transport)) + '</td>' +
            '<td data-c="conn">' + (tcp ? inp('dev', d.id, 'host', d.host, 'text', 'mb-w-l', ' placeholder="192.168.1.10"') : '<span class="mb-q-init">—</span>') + '</td>' +
            '<td data-c="conn">' + (tcp ? inp('dev', d.id, 'port', d.port, 'number', 'mb-w-s', ' min="1" max="65535"') : '<span class="mb-q-init">—</span>') + '</td>' +
            '<td data-c="conn">' + (d.transport === 'ws' ? inp('dev', d.id, 'url', d.url, 'text', 'mb-w-l') :
                ser ? sel('dev', d.id, 'baud', [1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200].map(function (b) { return opt(b, b + ' baud', d.baud); }).join('')) +
                    sel('dev', d.id, 'parity', opt('even', '8E1 (even)', d.parity) + opt('none', '8N1 / 8N2 (none)', d.parity) + opt('odd', '8O1 (odd)', d.parity)) +
                    sel('dev', d.id, 'stopBits', opt(1, '1 stop bit', d.stopBits) + opt(2, '2 stop bits', d.stopBits)) : '<span class="mb-q-init">—</span>') + '</td>' +
            '<td data-c="conn">' + inp('dev', d.id, 'unit', d.unit, 'number', 'mb-w-s', ' min="0" max="255"') + '</td>' +
            '<td data-c="time">' + inp('dev', d.id, 'pollMs', d.pollMs, 'number', 'mb-w-m', ' min="' + M.POLL_MIN + '" max="' + M.POLL_MAX + '" step="100" title="Polling interval, 100 ms – 60 s"') + '</td>' +
            '<td data-c="time">' + inp('dev', d.id, 'timeoutMs', d.timeoutMs, 'number', 'mb-w-m', ' min="50" max="30000" step="50"') + '</td>' +
            '<td data-c="time">' + inp('dev', d.id, 'retries', d.retries, 'number', 'mb-w-s', ' min="0" max="5"') + '</td>' +
            '<td data-c="time">' + sel('dev', d.id, 'order', orderOpts(d.order, false)) + '</td>' +
            '<td data-c="time">' + inp('dev', d.id, 'maxGap', d.maxGap, 'number', 'mb-w-s', ' min="0" max="100" title="Largest gap (registers) bridged when grouping tags into one block read"') + '</td>' +
            '<td data-c="conn" style="text-align:center">' + chk('dev', d.id, 'enabled', d.enabled) + '</td>' +
            '<td data-c="conn" class="mb-live" data-devstat="' + esc(d.id) + '"><span class="mb-dot"></span> idle</td>' +
            '<td data-c="conn" style="white-space:nowrap"><button class="btn btn-secondary mb-btn-s" data-act="dev-test" data-id="' + esc(d.id) + '">Test</button> ' +
            '<button class="btn btn-secondary mb-btn-s" data-act="dev-del" data-id="' + esc(d.id) + '" title="Delete device">✕</button></td></tr>';
    }).join('');
    return '<div class="mb-scroll mb-box"><table class="dtable mb-table" id="mbc_devtable"><thead><tr><th>Name</th><th data-c="conn">Transport</th><th data-c="conn">Host / IP</th><th data-c="conn">Port</th><th data-c="conn">Bridge URL / serial</th><th data-c="conn">Unit id</th><th data-c="time">Poll (ms)</th><th data-c="time">Timeout (ms)</th><th data-c="time">Retries</th><th data-c="time">Byte / word order</th><th data-c="time">Max gap</th><th data-c="conn">On</th><th data-c="conn">Status</th><th data-c="conn"></th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="14" class="mb-q-init">No devices yet — add one, or load the simulator demo below.</td></tr>') + '</tbody></table></div>';
}
// a limit can be typed with its unit where the unit of the tag is one the app knows ("55 bar" in a tag in psig)
function entry(t) {
    var U = G.WTS_units, cat = M.tagCat ? M.tagCat(t) : null, u = String(t.unit || '');
    try { if (cat && u && U && U.entryUnits && U.entryUnits(cat).some(function (x) { return x.unit === u; })) return ' data-wts-entry="' + esc(cat + '|' + u) + '"'; } catch (e) {}
    return '';
}
function tagsHtml(c, tagErrors) {
    var devs = c.devices;
    var rows = c.tags.map(function (t, i) {
        _row = i + 1;
        var T = M.TABLES[t.table], err = tagErrors && tagErrors[t.id], sm = t.scale.mode, V = M.VAR_BY_KEY[t.link];
        var typeOpts = T.bits ? opt('bool', 'Bool / bit', 'bool') : Object.keys(M.TYPES).map(function (k) { return opt(k, M.TYPES[k].label, t.type); }).join('');
        // a two-state tag has no alarm limits; one that an older configuration holds stays in force and can still be cleared here
        var lim = function (f) {
            var L = f.toUpperCase(), bit = T.bits || t.type === 'bool';
            return bit && t.alarm[f] == null ? '<span class="mb-q-init">—</span>' : inp('tag', t.id, 'alarm.' + f, t.alarm[f], 'number', 'mb-w-s', ' step="any" placeholder="' + L + '"' + (bit ? ' title="A two-state tag needs no alarm limit: clear it"' : entry(t)));
        };
        return '<tr data-row="tag" data-id="' + esc(t.id) + '"' + (err ? ' class="mb-err" title="' + esc(err.join('; ')) + '"' : '') + '>' +
            '<td>' + inp('tag', t.id, 'name', t.name, 'text', 'mb-w-l') + '<span class="mb-u rp-skip" data-u="' + esc(t.id) + '" title="Unit of the tag">' + esc(t.unit || '') + '</span></td>' +
            '<td data-c="tags" data-x="dev" data-y="reg">' + sel('tag', t.id, 'device', devs.map(function (d) { return opt(d.id, d.name, t.device); }).join('')) + '</td>' +
            '<td data-c="tags" data-y="reg">' + sel('tag', t.id, 'table', Object.keys(M.TABLES).map(function (k) { return opt(k, M.TABLES[k].label, t.table); }).join('')) + '</td>' +
            '<td data-c="tags" data-y="reg">' + inp('tag', t.id, 'address', t.address, 'number', 'mb-w-m', ' min="0"') + '</td>' +
            '<td data-c="tags" data-y="reg">' + sel('tag', t.id, 'type', typeOpts) + '</td>' +
            '<td data-c="tags" data-y="fmt">' + (T.bits || t.type === 'bool' ? '<span class="mb-q-init">—</span>' : sel('tag', t.id, 'order', orderOpts(t.order, true))) + '</td>' +
            '<td data-c="tags" data-y="fmt">' + (t.type === 'bool' ? '<span class="mb-q-init">—</span>' : sel('tag', t.id, 'scale.mode', opt('none', 'None', sm) + opt('linear', 'Raw → Eng', sm) + opt('gain', 'Gain / offset', sm))) + '</td>' +
            '<td data-c="tags" data-y="fmt">' + (sm === 'linear' ? '<div class="mb-two">' + inp('tag', t.id, 'scale.rawMin', t.scale.rawMin, 'number', 'mb-w-s') + inp('tag', t.id, 'scale.rawMax', t.scale.rawMax, 'number', 'mb-w-s') + '</div>' :
                sm === 'gain' ? inp('tag', t.id, 'scale.gain', t.scale.gain, 'number', 'mb-w-s', ' step="any" title="Gain"') : '<span class="mb-q-init">—</span>') + '</td>' +
            '<td data-c="tags" data-y="fmt">' + (sm === 'linear' ? '<div class="mb-two">' + inp('tag', t.id, 'scale.engMin', t.scale.engMin, 'number', 'mb-w-s') + inp('tag', t.id, 'scale.engMax', t.scale.engMax, 'number', 'mb-w-s') + '</div>' :
                sm === 'gain' ? inp('tag', t.id, 'scale.offset', t.scale.offset, 'number', 'mb-w-s', ' step="any" title="Offset"') : '<span class="mb-q-init">—</span>') + '</td>' +
            '<td data-c="tags" data-y="reg">' + inp('tag', t.id, 'unit', t.unit, 'text', 'mb-w-s', ' list="mbc_units" placeholder="' + esc(V ? V.unit : '') + '"') + '</td>' +
            '<td data-c="alarms">' + lim('lolo') + '</td><td data-c="alarms">' + lim('lo') + '</td><td data-c="alarms">' + lim('hi') + '</td><td data-c="alarms">' + lim('hihi') + '</td>' +
            '<td data-c="alarms">' + inp('tag', t.id, 'deadband', t.deadband, 'number', 'mb-w-s', ' min="0" step="any"') + '</td>' +
            '<td data-c="tags" data-y="reg">' + sel('tag', t.id, 'link', linkOpts(t.link)) + '</td>' +
            '<td data-c="logging" style="text-align:center">' + chk('tag', t.id, 'log', t.log !== false, ' title="Log this tag to the historian"') + '</td>' +
            '<td data-c="logging">' + inp('tag', t.id, 'logDeadband', t.logDeadband, 'number', 'mb-w-s', ' min="0" step="any" title="Historian log deadband (engineering units)"') + '</td>' +
            '<td data-c="logging">' + inp('tag', t.id, 'logMinMs', t.logMinMs, 'number', 'mb-w-s', ' min="0" step="100" title="Minimum historian log interval (ms)"') + '</td>' +
            '<td data-c="logging">' + sel('tag', t.id, 'gasBase', opt('', 'Not named', t.gasBase) + Object.keys(M.GAS_BASES || {}).map(function (k) { return opt(k, M.GAS_BASES[k].label, t.gasBase); }).join(''), ' title="Standard conditions of a gas volume / rate tag: the value is referred to the standard conditions of the app (Units menu)"') + '</td>' +
            '<td data-c="alarms">' + (t.type === 'bool' ? '<span class="mb-q-init">—</span>' : '<div class="mb-two">' + inp('tag', t.id, 'flatS', t.flatS || 0, 'number', 'mb-w-s', ' min="0" max="86400" step="1" title="Flat-line alarm window (s); 0 = off"') +
                inp('tag', t.id, 'flatBand', t.flatBand || 0, 'number', 'mb-w-s', ' min="0" step="any" title="Flat-line band (engineering units): the alarm is raised when the readings stay within it for the whole window"') + '</div>') + '</td>' +
            '<td data-c="logging">' + inp('tag', t.id, 'desc', t.desc, 'text', 'mb-w-l') + '</td>' +
            '<td class="mb-live" data-live="' + esc(t.id) + '">—</td>' +
            '<td data-c="tags" style="white-space:nowrap"><button class="btn btn-secondary mb-btn-s" data-act="tag-read" data-id="' + esc(t.id) + '" title="Read this tag once">Test read</button> ' +
            '<button class="btn btn-secondary mb-btn-s" data-act="tag-del" data-id="' + esc(t.id) + '" title="Delete tag">✕</button></td></tr>';
    }).join('');
    var units = []; Object.keys(M.UNITS).forEach(function (k) { M.UNITS[k].defs.forEach(function (d) { if (d[0][0]) units.push(d[0][0]); }); });
    units = ['psig', 'psia', 'kPa', 'kPa(a)', 'bar', 'barg', 'bara', 'mbar', 'MPa', 'MPa(a)', 'kg/cm2', 'atm', '°F', '°C', 'K', '°R', 'MMSCFD', 'MSCFD', '10³ m³/d', '10⁶ m³/d', 'm3/d', 'm3/h', 'm3/min', 'BPD', 'STB/d', 'bbl/d', 'gpm', 'L/min', 'L/s', '%', '1/64 in', 'in', 'mm'];
    return '<datalist id="mbc_units">' + units.map(function (u) { return '<option value="' + esc(u) + '">'; }).join('') + '</datalist>' +
        '<div class="mb-scroll mb-box"><table class="dtable mb-table" id="mbc_tagtable"><thead><tr><th>Tag</th><th data-c="tags" data-x="dev" data-y="reg">Device</th><th data-c="tags" data-y="reg">Register table</th><th data-c="tags" data-y="reg">Address</th><th data-c="tags" data-y="reg">Data type</th><th data-c="tags" data-y="fmt">Word order</th><th data-c="tags" data-y="fmt">Scaling</th><th data-c="tags" data-y="fmt">Raw min / max · gain</th><th data-c="tags" data-y="fmt">Eng min / max · offset</th><th data-c="tags" data-y="reg">Units</th><th data-c="alarms">LOLO</th><th data-c="alarms">LO</th><th data-c="alarms">HI</th><th data-c="alarms">HIHI</th><th data-c="alarms">Deadband</th><th data-c="tags" data-y="reg">Link to app variable</th><th data-c="logging">Log</th><th data-c="logging">Log deadband</th><th data-c="logging">Log min (ms)</th><th data-c="logging">Gas base</th><th data-c="alarms">Flat-line (s) · band</th><th data-c="logging">Description</th><th data-live-h>Live value</th><th data-c="tags"></th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="24" class="mb-q-init">No tags yet.</td></tr>') + '</tbody></table></div>';
}
function slaveHtml(c) {
    var s = c.sim || {}, man = s.manual || {}, nom = M.nominalValues ? M.nominalValues() : {};
    var keys = ['whp', 'sep_p', 'gas_rate', 'oil_rate', 'water_rate', 'surge_lvl_a', 'gauge_lvl_a', 'sep_liq_lvl'];
    var sliders = keys.map(function (k) {
        var V = M.VAR_BY_KEY[k], v = isNum(man[k]) ? man[k] : (isNum(nom[k]) ? nom[k] : 0), max = V.max || 100;
        return '<div class="mb-slider"><span id="mbc_sn_' + k + '">' + esc(V.label) + '</span><input type="range" id="mbc_s_' + k + '" aria-labelledby="mbc_sn_' + k + '" data-k="sim" data-f="manual.' + k + '" min="' + (V.min || 0) + '" max="' + max + '" step="' + (max > 1000 ? 10 : max > 100 ? 1 : 0.1) + '" value="' + v + '"' + (s.source !== 'manual' ? ' disabled' : '') + '><span class="mb-live">' + esc(fmtVal(v)) + ' ' + esc(V.unit) + '</span></div>';
    }).join('') +
        '<div class="mb-slider"><span id="mbc_sn_esd">ESD valve SDV-101 open</span><span>' + '<label class="mb-tk" style="justify-content:flex-start"><input type="checkbox" id="mbc_s_esd" aria-labelledby="mbc_sn_esd" data-k="sim" data-f="manual.esd_open"' + ((isNum(man.esd_open) ? man.esd_open : 1) ? ' checked' : '') + (s.source !== 'manual' ? ' disabled' : '') + '></label></span><span></span></div>';
    var map = M.DEMO_MAP.map(function (m) {
        var V = M.VAR_BY_KEY[m[1]], p = m[2] === 'coil' ? 0 : m[2] === 'discrete' ? 1 : m[2] === 'input' ? 3 : 4;
        return '<tr><td>' + esc(m[0]) + '</td><td>' + esc(M.TABLES[m[2]].label) + '</td><td>' + m[3] + '</td><td>' + (p * 10000 + m[3] + 1) + '</td><td>' + esc(m[4]) + '</td><td>' + esc(m[5] || '—') + '</td><td>' + esc(m[7] || '—') + '</td><td>' + esc(V ? V.label : 'command / set point') + '</td></tr>';
    }).join('');
    return surgeDemoHtml(c) + '<div class="fg" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr))"><div class="fg-item"><label>Value source</label><select id="mbc_s_source" data-k="sim" data-f="source">' +
        opt('sim', 'Well Test Simulator model (WTS_sim)', s.source) + opt('waveform', 'Waveforms (sine / ramps)', s.source) + opt('manual', 'Manual sliders', s.source) + '</select></div>' +
        '<div class="fg-item"><label>Simulation speed</label><select id="mbc_s_speed" data-k="sim" data-f="speed">' + opt(1, '1× real time', s.speed) + opt(10, '10×', s.speed) + opt(60, '60×', s.speed) + '</select></div></div>' +
        '<div class="mb-slides">' + sliders + '</div>' +
        '<details style="margin-top:10px"><summary style="cursor:pointer;font-size:12px;color:var(--text2)">Register map of the demo device (unit id 1)</summary><div class="mb-scroll"><table class="dtable" style="min-width:760px"><thead><tr><th>Tag</th><th>Table</th><th>Protocol address</th><th>PLC address</th><th>Type</th><th>Order</th><th>Units</th><th>Variable</th></tr></thead><tbody>' + map + '</tbody></table></div></details>';
}
// ─── Surge tank template (5.6.1, WTS_liveSpread in 61-modbus-surge.js) ───────
function LS() { return G.WTS_liveSpread || null; }
// the template's demo device: its values (as the driver last served them; live() refreshes #mbc_sgdemo_v on every poll of the
// live monitor, so the note follows the tag table) and Trip / Reset (they act on the built-in slave directly — no Modbus write)
function surgeDemoVals(L) {
    var sl = L.demoSlave(), D = sl ? sl.driver : {}, v = D.values || {};
    var cell = function (k, u) { return isNum(v[k]) ? esc(fmtVal(v[k]) + (u ? ' ' + u : '')) : '—'; };
    return 'ESD ' + (D.esdOpen === false ? 'SHUT' : 'OPEN') +
        ' · WHP ' + cell('whp', 'psig') + ' · surge tank ' + cell('surgeP', 'psig') + ' / ' + cell('surgeL', '%') + ' · gauge tank A ' + cell('gtA', 'in') + ', B ' + cell('gtB', 'in') +
        ' · gas DP ' + cell('dp', 'inH2O');
}
function surgeDemoHtml(c) {
    var L = LS(); if (!L || !c.devices.some(function (d) { return d.simProfile === L.KIND; })) return '';
    return '<div class="mb-note" id="mbc_sgdemo"><b>Surge tank demo device</b> (template, read-only): <span id="mbc_sgdemo_v">' + surgeDemoVals(L) + '</span>' +
        '<div class="btn-row" style="margin-top:6px"><button type="button" class="btn btn-secondary mb-btn-s" data-act="tpl-trip">Trip ESD (demo)</button>' +
        '<button type="button" class="btn btn-secondary mb-btn-s" data-act="tpl-reset">Reset ESD (demo)</button></div></div>';
}
function tplDefaults() {
    var L = LS(), D = L ? L.TEMPLATES.surgeGauge.defaults : {};
    return { open: false, key: 'surgeGauge', transport: L ? L.defaultTransport() : 'ws', host: '', port: D.port || 502, unit: D.unit || 1, pollMs: D.pollMs || 1000,
        prefix: '', factorA: D.factorA || 1.67, factorB: D.factorB || 1.67, heightIn: D.heightIn || 60, bore_in: '', pipeId_in: '', sg: '', mode: null, html: '' };
}
// the configuration as it stands is empty, or only the simulator demo → "Replace the configuration" by default
function onlyDemo(c) { return !c.tags.length || (c.devices.length > 0 && c.devices.every(function (d) { return d.id === 'dev_virtual'; })); }
// 5.6.2: switching the template in the panel resets the connection fields to that template's defaults
function tplSwitch(t, key) {
    var L = LS(); if (!L || !L.TEMPLATES[key]) return;
    var T = L.TEMPLATES[key], D = T.defaults || {};
    t.key = key; t.html = '';
    t.host = D.host || ''; t.port = D.port || 502; t.unit = D.unit || 1; t.pollMs = D.pollMs || 1000;
    if (T.noDemo && t.transport === 'sim') t.transport = L.defaultTransport();
}
function tplOpts(t) {
    if (t.key === 'surgeTank') return { template: t.key, mode: t.mode, prefix: t.prefix, transport: t.transport, host: t.host, port: t.port, unit: t.unit, pollMs: t.pollMs };
    return { mode: t.mode, prefix: t.prefix, transport: t.transport, host: t.host, port: t.port, unit: t.unit, pollMs: t.pollMs, heightIn: t.heightIn,
        factorA: t.factorA, factorB: t.factorB, bore_in: t.bore_in, pipeId_in: t.pipeId_in, sg: t.sg };
}
function fmtLabel(tg) { return tg.type === 'bool' ? 'Bit (coil)' : (M.TYPES[tg.type] ? M.TYPES[tg.type].label : tg.type) + (tg.order ? ' ' + tg.order : '') + (tg.scale && tg.scale.mode === 'gain' ? ' × ' + tg.scale.gain : ''); }
function tplPreviewHtml(c, t) {
    var L = LS(); if (!L) return '';
    var r = L.build(c, tplOpts(t)), names = {}; Object.keys(r.names).forEach(function (k) { names[r.names[k]] = 1; });
    var rows = r.config.tags.filter(function (tg) { return tg.device === r.device; }).map(function (tg) {
        var V = M.VAR_BY_KEY[tg.link];
        return '<tr><td>' + esc(tg.name) + '</td><td>' + esc(M.TABLES[tg.table].label) + ' ' + esc(tg.address) + '</td><td>' + esc(fmtLabel(tg)) + '</td><td>' + esc(tg.unit || '—') + '</td><td>' + esc(V ? V.label : '—') + '</td></tr>';
    }).join('');
    var errs = t.touched ? r.errors : r.errors.filter(function (x) { return !/^Host/i.test(x); }), n = r.config.tags.filter(function (tg) { return tg.device === r.device; }).length;
    return '<div class="mb-tpl-prev">' + (errs.length ? '<div class="mb-q-bad">✗ ' + errs.map(esc).join('<br>✗ ') + '</div>' : r.errors.length ? '<div class="mb-q-init">Enter the host / IP address of the device.</div>' : '<div class="mb-q-good">✓ 1 device "' + esc(r.deviceName) + '" and ' + r.added.length + ' tags, ' + r.linked + ' linked to app variables' +
        (r.replaced.length ? '; replaces ' + r.replaced.length + ' tag(s) with the same name' : '') + ' (' + (r.base ? '1-based PLC addresses' : '0-based protocol addresses') + ').</div>') +
        (r.linkSkipped.length ? '<div class="mb-q-stale">⚠ Not linked (already linked by another tag): ' + r.linkSkipped.map(function (x) { return esc(x.name + ' → ' + x.by); }).join(', ') + '</div>' : '') +
        (rows ? '<details data-det="tags"' + (t.det && t.det.tags ? ' open' : '') + '><summary>' + n + ' tags that will be added</summary><div class="mb-scroll"><table class="dtable" style="min-width:600px"><thead><tr><th>Tag</th><th>Address</th><th>Format</th><th>Units</th><th>Linked variable</th></tr></thead><tbody>' + rows + '</tbody></table></div></details>' : '') + '</div>';
}
// 5.6.2: the template choice (the full template first, as before)
function tplSelect(L, t) {
    return '<div class="fg-item"><label for="mbc_p_key">Template</label><select id="mbc_p_key" data-k="tpl" data-f="key">' + opt('surgeGauge', L.TEMPLATES.surgeGauge.title, t.key) +
        (L.TEMPLATES.surgeTank ? opt('surgeTank', L.TEMPLATES.surgeTank.title, t.key) : '') + '</select></div>';
}
function tplModesHtml(c, mode, demo) {
    return demo ? '<div class="mb-tpl-modes"><span>' + (c.tags.length ? 'The configuration holds only the simulator demo: it is replaced.' : 'The configuration is empty: the template becomes the configuration (1-based PLC addresses).') + '</span></div>' :
        '<div class="mb-tpl-modes" role="radiogroup" aria-label="Existing configuration"><span>The configuration already has ' + c.devices.length + ' device(s) and ' + c.tags.length + ' tag(s):</span>' +
        [['add', 'Add alongside (a tag name prefix resolves names in use)'], ['replaceSame', 'Replace the tags with the same name'], ['new', 'Replace the whole configuration']].map(function (m) {
            return '<label><input type="radio" name="mbc_tpl_mode" data-k="tpl" data-f="mode" value="' + m[0] + '"' + (mode === m[0] ? ' checked' : '') + '> ' + esc(m[1]) + '</label>';
        }).join('') + '</div>';
}
// 6.6: the template is a box over the page: what must be entered stands in sight, what can wait and the list of tags in folds. A missing host is named when the field
// was left or Add was pressed, not on opening. `plain` = the six-channel "Surge tank" template (5.6.2): no demo device, nothing derived.
function tplHtml(c, t) {
    var L = LS(); if (!L) return '';
    var plain = t.key === 'surgeTank' && !!L.TEMPLATES.surgeTank, T = plain ? L.TEMPLATES.surgeTank : L.TEMPLATES.surgeGauge, demo = onlyDemo(c), sim = !plain && t.transport === 'sim';
    var mode = t.mode || (demo ? 'new' : 'add'); t.mode = mode;
    var f = function (fld, label, val, extra) { return '<div class="fg-item"><label for="mbc_p_' + fld + '">' + label + '</label><input type="' + (extra && extra.type || 'text') + '" id="mbc_p_' + fld + '" data-k="tpl" data-f="' + fld + '" value="' + esc(val) + '"' + (extra && extra.attr || '') + '></div>'; };
    var trs = (isIosApp() ? [['ios', 'Modbus TCP (iOS app, native)']] : [['ws', 'Modbus TCP via WebSocket bridge']]).concat(plain ? [] : [['sim', 'Demo device (built-in simulator)']]);
    var fold = function (key, sum, h) { return '<details data-det="' + key + '"' + (t.det && t.det[key] ? ' open' : '') + '><summary>' + sum + '</summary>' + h + '</details>'; };
    return '<div class="wts-take mb-tpl" role="dialog" data-help="template" aria-modal="true" aria-labelledby="mbc_tpl_h"><h3 class="wts-take-h" id="mbc_tpl_h">Template — ' + esc(T.title) + '</h3><div class="mb-tpl-b">' +
        '<div class="fg is-top">' + tplSelect(L, t) +
        '<div class="fg-item"><label for="mbc_p_transport">Connection</label><select id="mbc_p_transport" data-k="tpl" data-f="transport">' + trs.map(function (x) { return opt(x[0], x[1], t.transport); }).join('') + '</select></div>' +
        (sim ? '' : f('host', 'Host / IP address (required)', t.host, { attr: ' placeholder="' + (plain ? '192.168.1.210' : '192.168.1.10') + '"' }) +
            f('port', 'Port', t.port, { type: 'number', attr: ' min="1" max="65535"' }) + f('unit', 'Unit id', t.unit, { type: 'number', attr: ' min="0" max="255"' })) + '</div>' +
        '<div class="mb-hint">' + (plain ? esc(T.desc) + ' One device and ' + T.points.length + ' tags (holding registers 40003–40016), all linked to app variables. No demo device and no calculated values.' :
            'Well → ESD valve → choke → surge tank; gas → low gas skid (orifice, AGA-3) → flare; liquid → gauge tank A | B. One device and 13 tags: Float32 CDAB holding registers 40001–40024, the surge tank level as Int16 × 0.1 % and the ESD valve on coil 00001.') + '</div>' +
        (plain ? '' : fold('meter', 'Gauge tank and orifice (can wait)', '<div class="fg">' +
            f('factorA', 'Gauge tank A factor (bbl/in)', t.factorA, { type: 'number', attr: ' min="0" step="any"' }) + f('factorB', 'Gauge tank B factor (bbl/in)', t.factorB, { type: 'number', attr: ' min="0" step="any"' }) +
            f('heightIn', 'Gauge tank height (in)', t.heightIn, { type: 'number', attr: ' min="0" step="any"' }) +
            f('bore_in', 'Orifice bore (in, optional)', t.bore_in, { type: 'number', attr: ' min="0" step="any"' }) + f('pipeId_in', 'Meter pipe ID (in, optional)', t.pipeId_in, { type: 'number', attr: ' min="0" step="any"' }) +
            f('sg', 'Gas SG (air = 1, optional)', t.sg, { type: 'number', attr: ' min="0" step="any"' }) + '</div>' +
            '<div class="mb-hint">Gauge tank factor = capacity ÷ height (1.67 bbl/in = 100 bbl over 60 in); HI / HIHI level alarms are set at 90 % / 95 % of the height. All of it can be entered later in Mini WellOS, Meter.</div>')) +
        fold('poll', 'Poll and name prefix', '<div class="fg">' + f('pollMs', 'Poll (ms)', t.pollMs, { type: 'number', attr: ' min="' + M.POLL_MIN + '" max="' + M.POLL_MAX + '" step="100"' }) +
            f('prefix', 'Tag name prefix (optional)', t.prefix, { attr: ' placeholder="ST_" maxlength="12"' }) + '</div>') +
        tplModesHtml(c, mode, demo) +
        '<div id="mbc_tpl_prev">' + tplPreviewHtml(c, t) + '</div></div>' +
        '<div class="mb-msgs" id="mbc_tpl_msg" aria-live="polite">' + (t.html || '') + '</div>' +
        '<div class="wts-take-f"><button type="button" class="wts-b wts-b--main" data-act="tpl-apply">Add to configuration</button><button type="button" class="wts-b" data-act="tpl-apply" data-go="wellos">Add and show in Mini WellOS →</button><button type="button" class="wts-b" data-act="tpl-close">Cancel</button></div></div>';
}
// ─── connection guide (bridge setup) ─────────────────────────────────────────
var OS_LABEL = { windows: 'Windows', macos: 'macOS', linux: 'Linux' };
function isIosApp() {
    try {
        if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList.contains('ios-app')) return true;
        var C = G.Capacitor;
        return !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform());
    } catch (e) { return false; }
}
function guessOs() {
    var n = G.navigator || {}, s = String(n.userAgent || '') + ' ' + String(n.platform || '');
    if (/Win/i.test(s)) return 'windows';
    if (/Mac|iPhone|iPad/i.test(s)) return 'macos';
    if (/Linux|X11|CrOS/i.test(s)) return 'linux';
    return 'windows';
}
function cmdBox(text, label) {
    return '<div class="mb-cmd">' + (label ? '<div class="mb-cmd-l">' + esc(label) + '</div>' : '') +
        '<div class="mb-cmd-r"><pre><code>' + esc(text) + '</code></pre>' +
        '<button type="button" class="btn btn-secondary mb-btn-s" data-act="guide-copy" data-copy="' + esc(text) + '" aria-label="Copy: ' + esc(label || text) + '">Copy</button></div></div>';
}
function listHtml(items, cls) { return items.length ? '<ul class="' + (cls || 'mb-hints') + '">' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : ''; }
// The guide's outer frame (rendered once per page view); the bridge steps live in #mbc_guide_steps.
function guideHtml(ios) {
    return '<div class="mb-guide">' +
        (ios ? '<div class="mb-note"><b>iOS app: no bridge needed.</b> Choose the transport "Modbus TCP (iOS app, native)" — the app talks to the PLC directly over Wi-Fi. The bridge below is only for the web version in a desktop browser.</div>' : '') +
        '<details class="mb-sec" id="mbc_guide_web"' + (ios ? '' : ' open') + '><summary>Web browser → Modbus TCP: bridge setup (Windows / macOS / Linux)</summary>' +
        '<p>Browsers cannot open raw TCP sockets, so a small bridge program runs on a PC on the same network as the PLC / RTU. It listens on <code>ws://127.0.0.1:8502</code> (this computer only), can reach any device IP address by default (you can restrict it to a list), and refuses Modbus writes unless you allow them.</p>' +
        '<div id="mbc_guide_steps"></div></details>' +
        '<details class="mb-sec"><summary>Modbus RTU (RS-485) — Web Serial</summary><p>Chrome or Edge on a desktop, page served over https or localhost (no bridge needed). Plug in a USB–RS-485 adapter, choose "Modbus RTU via Web Serial", set baud / parity / unit id, then press <b>Test</b> — the browser asks which serial port to use (once).</p></details>' +
        '<details class="mb-sec"' + (ios ? ' open' : '') + '><summary>iOS app — native TCP (no bridge)</summary><p>In the iOS app, choose "Modbus TCP (iOS app, native)" and enter the PLC\'s IP address and port. The app connects directly over Wi-Fi (Network framework); iOS asks once for Local Network permission. The WebSocket bridge is not used.</p></details>' +
        '<details class="mb-sec"><summary>No hardware? The demo device</summary><p>“Demo device” (on Devices, or under + Add) configures one device on the built-in virtual slave: ' + M.DEMO_MAP.length + ' tags covering pressures, temperatures, rates, levels and valve states, fed by the Well Test Simulator model. Mini WellOS then animates from those tags when its data source is set to "Modbus data". To try the bridge itself, the package includes <code>fake-slave.js</code>: run <code>node fake-slave.js --port 5020</code>, allow <code>127.0.0.1:5020</code> in the bridge and add a bridge device with host 127.0.0.1, port 5020.</p></details>' +
        '<details class="mb-sec"><summary>Troubleshooting</summary><ul class="mb-hints">' +
        '<li><b>"Cannot reach the Modbus bridge"</b> — the bridge is not running, the bridge URL / port differs, or the bridge refused this page (a browser cannot tell these apart). Press <b>Check bridge</b>: it says which.</li>' +
        '<li><b>Windows: "Windows protected your PC"</b> (SmartScreen) — the installer is not code-signed yet, so Windows warns the first time. Make sure it came from the link on this page, then click <b>More info</b> and <b>Run anyway</b>.</li>' +
        '<li><b>"not in the bridge allow-list"</b> — the bridge was restricted to a list of devices (older installers wrote one). Run the installer again (WTS-Modbus-Bridge-Setup.exe on Windows, or the one-line command): from bridge v1.2.1 it switches to any device. Windows, without reinstalling: Win+R → <code>"%LOCALAPPDATA%\\WTS Modbus Bridge\\WTS-Modbus-Bridge.exe" --allow-any</code>. Or set <code>"allow": []</code> in bridge-config.json (Windows: <code>%LOCALAPPDATA%\\WTS Modbus Bridge</code>; macOS: <code>~/Library/Application Support/WTS Modbus Bridge</code>; Linux: <code>~/.local/share/wts-modbus-bridge</code>) and restart the bridge. To keep a list, add the device with <code>--allow &lt;host&gt;:&lt;port&gt;</code> (<code>-Allow</code>).</li>' +
        '<li><b>"the bridge refused this page"</b> — the page is served from an origin the bridge does not accept: run the installer again with <code>--origin &lt;that origin&gt;</code> (<code>-Origin</code>), or add it to <code>origins</code> in bridge-config.json. A saved copy (file://) sends <code>null</code>, which the bridge refuses by default because any web site can send it: open the app from https://welltest.h2oil.co.uk or http://localhost instead (or add <code>null</code> on a PC not used for general browsing).</li>' +
        '<li><b>"refused the host name"</b> — use the bridge PC\'s IP address in the device bridge URL, not its name.</li>' +
        '<li><b>Timeouts</b> — check the unit id (many gateways need the RS-485 slave address here), the IP / port, and that no firewall blocks TCP 502 between the PC and the device.</li>' +
        '<li><b>Exception 01 on writes</b> — the bridge is read-only. Windows exe: run <code>"%LOCALAPPDATA%\\WTS Modbus Bridge\\WTS-Modbus-Bridge.exe" --allow-writes</code>; macOS / Linux or a script install: run the installer again with <code>--allow-writes</code> (<code>-AllowWrites</code>); it keeps the targets and the port.</li>' +
        '<li><b>Chrome / Edge asks about local network or apps on this device</b> — choose Allow, so this page may reach the bridge on 127.0.0.1.</li>' +
        '<li><b>Windows: "running scripts is disabled on this system"</b> — use the <code>powershell -NoProfile -ExecutionPolicy Bypass -File …</code> command exactly as shown (it changes no system setting).</li>' +
        '<li><b>macOS / Linux: "permission denied"</b> — start the installer with <code>bash install.sh …</code>.</li>' +
        '<li><b>Port 8502 already in use</b> — install with another port (<code>--port</code> / <code>-Port</code>) and change the device bridge URL to match.</li>' +
        '</ul></details></div>';
}
// The parts of step 3 that change with the Extra targets field and the two check boxes. They are
// updated in place (updateGuide), so the controls the user is working with are never replaced —
// a click that blurs the Extra targets field lands on the same button.
function guideParts(cfg, g, ios) {
    var S = G.WTS_modbusBridgeSetup;
    var os = g.os, t = S.targetsFromConfig(cfg, g.extra), allow = g.anyIp ? ['*:*'] : t.targets.map(function (x) { return x.target; });
    if (g.anyIp) t.errors = [];
    var cmds = S.commandsFor(os, { allow: allow, port: t.port, listen: t.listen, allowWrites: g.writes, autostart: g.autostart, origins: S.autoOrigins ? S.autoOrigins() : [] });
    var ready = !!(allow.length && !t.errors.length);
    var note = S.originNote ? S.originNote() : '';
    var tlist = g.anyIp ? '<li class="mb-q-good">✓ Any device IP / port (*:*) — the bridge still listens on this PC only' + (g.writes ? '' : ' and stays read-only') + '</li>' : t.targets.map(function (x) { return '<li class="mb-q-good">✓ ' + esc(x.name) + ' — ' + esc(x.target) + '</li>'; }).join('') +
        (g.anyIp ? '' : t.errors.map(function (e) { return '<li class="mb-q-bad">✗ ' + esc(e) + '</li>'; }).join(''));
    var targets = (tlist ? '<ul class="mb-targets">' + tlist + '</ul>' : '<p class="mb-q-stale">No bridge devices yet — add one on Devices with transport "Modbus TCP via WebSocket bridge" (host / IP and port), or enter a target here.</p>') +
        listHtml(t.warnings.concat(note ? [note] : []));
    var run = '';
    if (ready) {
        run = (ios
            ? '<p>The iOS app cannot create the installer: open the web version of the app on the PC and press "Generate installer for my devices" there. For reference, the commands for the unzipped package folder:</p>'
            : (os === 'windows'
                ? '<p>Then run it in PowerShell (Start menu → type PowerShell). Change the path if your browser saved it elsewhere:</p>' + cmdBox(cmds.installer, 'PowerShell — generated installer')
                : '<p>Then run it in a Terminal (change the path if your browser saved it elsewhere):</p>' + cmdBox(cmds.installer, 'Terminal — generated installer')) +
              '<p class="mb-hint">Run again later (for another device, or with writes allowed), an installer keeps the port and settings of the existing bridge-config.json and adds new targets to its list — <code>' + (os === 'windows' ? '-AllowAny' : '--allow-any') + '</code> (the "any device" commands) switches to any device, <code>' + (os === 'windows' ? '-Reset' : '--reset') + '</code> starts a new file. A list written by an older installer is replaced by any device unless you give targets or <code>' + (os === 'windows' ? '-KeepAllow' : '--keep-allow') + '</code>.</p>') +
            cmdBox(cmds.packaged, 'or, in the unzipped package folder') +
            cmdBox(cmds.direct, 'or run the bridge without installing (stops when the window closes)') +
            (os === 'windows'
                ? '<p>No administrator rights needed; <code>-ExecutionPolicy Bypass</code> applies to this one run. It installs to <code>%LOCALAPPDATA%\\WTS Modbus Bridge</code>, writes <code>bridge-config.json</code>, adds a Start-menu shortcut "WTS Modbus Bridge" (and a logon task with auto-start), starts the bridge and checks it.</p>'
                : '<p>No sudo needed. It installs to <code>' + (os === 'macos' ? '~/Library/Application Support/WTS Modbus Bridge' : '~/.local/share/wts-modbus-bridge') + '</code>, writes <code>bridge-config.json</code> and <code>start-bridge.sh</code>' +
                  (os === 'macos' ? ' (auto-start: a LaunchAgent)' : ' (auto-start: a systemd --user service)') + ', starts the bridge and checks it. Without auto-start the bridge runs in that Terminal window — leave it open.</p>') +
            cmdBox(cmds.uninstall, 'uninstall');
    }
    return { targets: targets, run: run, ready: ready, cmds: cmds, port: t.port };
}
function guideStepsHtml(cfg, g, ios) {
    var S = G.WTS_modbusBridgeSetup, P = G.WTS_modbusBridgePack;
    if (!S || !P) return '<p>Run <code>node modbus-bridge.js --allow 192.168.1.10:502</code> from the <code>tools/modbus-bridge</code> folder of the repository (Node.js 18 or newer), then set the device bridge URL to <code>ws://127.0.0.1:8502</code>.</p>';
    var os = g.os, parts = guideParts(cfg, g, ios), cmds = parts.cmds;
    var osBtns = '<div class="mb-os" role="group" aria-label="Operating system of the PC that runs the bridge">' + ['windows', 'macos', 'linux'].map(function (o) {
        return '<button type="button" class="btn mb-btn-s ' + (o === os ? 'btn-primary' : 'btn-secondary') + '" data-act="guide-os" data-os="' + o + '" aria-pressed="' + (o === os) + '">' + OS_LABEL[o] + '</button>';
    }).join('') + '</div>';
    var node = os === 'windows'
        ? '<p>Install the LTS version from <b>nodejs.org</b> (Windows Installer), or in PowerShell:</p>' + cmdBox(cmds.node, 'PowerShell')
        : os === 'macos'
            ? '<p>With Homebrew (or the macOS installer from <b>nodejs.org</b>):</p>' + cmdBox(cmds.node, 'Terminal')
            : '<p>Your distribution\'s package if it is version 18 or newer, otherwise the packages on <b>nodejs.org</b>:</p>' + cmdBox('sudo apt-get install nodejs', 'Debian / Ubuntu') + cmdBox('sudo dnf install nodejs', 'Fedora / RHEL');
    node += '<p>Check with <code>node --version</code> (v18 or newer). The installer in step 3 offers to install Node.js itself when it is missing (after asking you).</p>';
    var shaShort = String((P.sha256 || {})['modbus-bridge.js'] || '').slice(0, 16);
    var pkg = ios ? '<p>Open the web version of the app on the PC to download the bridge package.</p>'
        : '<p>The bridge ships inside this app, so this works offline: <code>modbus-bridge.js</code>, the installers for Windows / macOS / Linux, a test slave and the README.</p>' +
          '<div class="btn-row"><button type="button" class="btn btn-secondary" data-act="guide-pack">⬇ Download bridge package (.zip)</button></div>' +
          '<div class="mb-hint">Bridge v' + esc(P.version) + ' · SHA-256 of modbus-bridge.js ' + esc(shaShort) + '… · unzip it (Windows: right-click → Extract All).</div>';
    var inst = '<p>Targets the bridge will be allowed to reach (from your "Modbus TCP via WebSocket bridge" devices):</p>' +
        // a list container (items coloured by class), not a one-line ✓ / ✗ verdict div
        '<section id="mbc_guide_targets" aria-label="Bridge targets">' + parts.targets + '</section>' +
        '<label class="mb-inl">Extra targets (optional, comma separated — ip:port, subnet a.b.c.d/nn:port, host:port or [IPv6]:port)<input type="text" id="mbc_g_extra" data-k="guide" data-f="extra" value="' + esc(g.extra) + '" placeholder="10.0.0.0/24:502, plc-2.local:502" autocomplete="off" spellcheck="false"></label>' +
        '<label class="mb-chk"><input type="checkbox" id="mbc_g_anyIp" data-k="guide" data-f="anyIp"' + (g.anyIp ? ' checked' : '') + '> Allow any device IP / port (default — untick to allow only the targets listed)</label>' +
        '<label class="mb-chk"><input type="checkbox" id="mbc_g_autostart" data-k="guide" data-f="autostart"' + (g.autostart ? ' checked' : '') + '> Start the bridge automatically at login</label>' +
        '<label class="mb-chk"><input type="checkbox" id="mbc_g_writes" data-k="guide" data-f="writes"' + (g.writes ? ' checked' : '') + '> Allow Modbus writes through the bridge (only if you need to write set points)</label>' +
        (ios ? '' : '<div class="btn-row"><button type="button" class="btn btn-primary" data-act="guide-installer"' + (parts.ready ? '' : ' disabled') + '>⬇ Generate installer for my devices</button></div>') +
        '<div class="mb-msgs" id="mbc_guide_gen" aria-live="polite">' + (g.genHtml || '') + '</div>' +
        '<div id="mbc_guide_run">' + parts.run + '</div>';
    var check = '<p>With the bridge running, check it from here, then press <b>Test</b> on each device row.</p>' +
        '<div class="btn-row"><button type="button" class="btn btn-primary" data-act="guide-check">Check bridge</button></div>' +
        '<div id="mbc_guide_check" aria-live="polite">' + (g.checkHtml || '') + '</div>';
    return osBtns + '<ol class="mb-steps mb-quick">' +
        '<li><b>Install the bridge</b> (' + OS_LABEL[os] + ')' + quickHtml(os, S.quickSetup(os, { port: parts.port }), ios, P.version) + '</li>' +
        '<li><b>Check the bridge</b>' + check + '</li></ol>' +
        '<details class="mb-sec mb-adv-sec" id="mbc_guide_adv"' + (g.advOpen ? ' open' : '') + '><summary>Advanced / manual setup — bridge package, an installer for your devices only, Node.js</summary>' +
        '<ol class="mb-steps mb-adv">' +
        '<li><b>Install Node.js 18 or newer</b> (' + OS_LABEL[os] + ')' + node + '</li>' +
        '<li><b>Get the bridge</b>' + pkg + '</li>' +
        '<li><b>Install it for your devices</b>' + inst + '</li></ol></details>';
}
// Step 1 of the one-click path: the Windows exe (GitHub release) or the macOS / Linux one-liner.
function quickHtml(os, q, ios, version) {
    if (os === 'windows') {
        var dl = ios
            ? '<p>On the Windows PC, open this link in a browser (or the web version of the app):</p>' + cmdBox(q.exeUrl, 'Windows installer (.exe)')
            : '<div class="btn-row"><a class="btn btn-primary mb-dl" id="mbc_guide_exe" href="' + esc(q.exeUrl) + '" target="_blank" rel="noopener noreferrer">⬇ Download WTS Modbus Bridge for Windows (.exe)</a></div>';
        return dl + '<ol class="mb-quick-lines">' +
            '<li><b>Download</b> ' + esc(q.exeFile) + ' (bridge v' + esc(version) + ' or newer, from the app\'s GitHub releases).</li>' +
            '<li><b>Double-click it.</b> If Windows SmartScreen says "Windows protected your PC", click <b>More info</b> → <b>Run anyway</b> (the exe is not code-signed yet, so Windows warns the first time).</li>' +
            '<li>It installs for your user (no administrator rights, no Node.js needed), starts the bridge now and at every login, and opens its status page. Then press <b>Check bridge</b> below.</li></ol>' +
            '<p class="mb-hint">Remove it with Settings → Apps → "WTS Modbus Bridge" → Uninstall. Default settings: any device IP / port, read-only, port 8502' + (q.port !== 8502 ? ' — your devices use bridge port ' + q.port + ': see Advanced / manual setup, or run the exe with --port ' + q.port : '') + '. Over an older install it keeps the port and write setting and switches a device list to any device (--keep-allow keeps the list).</p>';
    }
    return '<p>Paste this into ' + (os === 'macos' ? 'Terminal' : 'a terminal') + ' — it downloads the installer from the app\'s GitHub releases, installs the bridge for your user (no sudo for the bridge) and starts it now and at every login (' + (os === 'macos' ? 'a LaunchAgent' : 'a systemd --user service') + '):</p>' +
        cmdBox(q.oneLiner, 'Terminal — install the bridge') +
        '<p class="mb-hint">Needs Node.js 18 or newer: with <code>--yes</code> the installer installs it with ' + (os === 'macos' ? 'Homebrew' : 'your package manager (sudo asks for your password)') + ' when it is missing. Default settings: any device IP / port, read-only, port ' + q.port + ' (over an older install: its port and write setting are kept, a device list becomes any device unless you add --keep-allow). Then press <b>Check bridge</b> below.</p>' +
        cmdBox(os === 'macos' ? 'bash "$HOME/Library/Application Support/WTS Modbus Bridge/install.sh" --uninstall' : 'bash "${XDG_DATA_HOME:-$HOME/.local/share}/wts-modbus-bridge/install.sh" --uninstall', 'uninstall');
}
function checkResultHtml(r, cfg) {
    var h = r.results.map(function (x) {
        if (x.running) {
            var w = (x.warnings || []).slice();
            if (cfg && cfg.writesEnabled && x.readOnly) w.push('Writes are enabled on this page but the bridge is read-only — writes will be refused (exception 01). Re-run the installer with "Allow Modbus writes" if you need them.');
            return '<div class="mb-verdict mb-q-' + (x.ok ? 'good' : 'stale') + '">' + (x.ok ? '✓' : '⚠') + ' Bridge v' + esc(x.version) + ' is running at ' + esc(x.healthUrl.replace(/\/health$/, '')) + ' — ' + (x.readOnly ? 'read-only' : 'writes allowed') + ', port ' + esc(x.port) + '</div>' +
                (x.devices.length ? '<ul class="mb-targets">' + x.devices.map(function (d) {
                    return '<li class="mb-q-' + (d.allowed ? 'good' : 'bad') + '">' + (d.allowed ? '✓ ' : '✗ ') + esc(d.name) + ' — ' + esc(d.target) + (d.allowed ? ' is in the allow-list' : ' is NOT in the allow-list') + '</li>';
                }).join('') + '</ul>' : '') +
                '<div class="mb-hint">Bridge allow-list: ' + esc((x.allow || []).join(', ') || '(empty)') + '</div>' + listHtml(w);
        }
        return '<div class="mb-verdict mb-q-bad">✗ ' + esc(x.error) + '</div>' + listHtml(x.hints || []);
    }).join('');
    return h + (r.configErrors && r.configErrors.length ? listHtml(r.configErrors) : '');
}
function copyText(text, btn) {
    var done = function (ok) { if (btn) btn.textContent = ok ? 'Copied ✓' : 'Select the text to copy'; };
    function fallback() {
        try {
            var ta = document.createElement('textarea');
            ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
            (document.body || document.documentElement).appendChild(ta); ta.select();
            var ok = typeof document.execCommand === 'function' && document.execCommand('copy');
            if (ta.parentNode) ta.parentNode.removeChild(ta);
            return !!ok;
        } catch (e) { return false; }
    }
    try {
        var cb = G.navigator && G.navigator.clipboard;
        if (cb && typeof cb.writeText === 'function') { return Promise.resolve(cb.writeText(text)).then(function () { done(true); return true; }, function () { var ok = fallback(); done(ok); return ok; }); }
    } catch (e) { /* fall back */ }
    var ok2 = fallback(); done(ok2); return Promise.resolve(ok2);
}
// Template row of the summary: only when a surge tank spread is bound (otherwise nothing — the summary is unchanged)
function spreadRowsHtml(c) {
    var L = LS(), sp = L ? L.get() : null; if (!sp) return '';
    var dev = c.devices.filter(function (d) { return d.id === sp.device; })[0];
    if (!dev) return '<div class="rrow"><span class="rl">Template</span><span class="rv">Surge tank — its device is not in the configuration</span></div>';
    var tags = L.resolveTags(sp, c), miss = Object.keys(tags).filter(function (r) { return !tags[r]; }).map(function (r) { return sp.names[r] || L.ROLES[r].name; });
    return '<div class="rrow"><span class="rl">Template</span><span class="rv">Surge tank (device ' + esc(dev.name) + ')' + (miss.length ? ' — ⚠ tag' + (miss.length > 1 ? 's' : '') + ' ' + esc(miss.join(', ')) + ' not found: re-apply the template' : '') + '</span></div>';
}
function summaryHtml(c, errors) {
    var linked = {}; c.tags.forEach(function (t) { if (t.link) linked[t.link] = 1; });
    var dn = {}; c.devices.forEach(function (d) { dn[d.id] = d.name; });
    var ok = !errors.length;
    return '<div class="rbox"><div class="rbox-title">Configuration summary</div>' +
        '<div class="rrow"><span class="rl">Devices</span><span class="rv">' + c.devices.length + '</span></div>' +
        '<div class="rrow"><span class="rl">Tags</span><span class="rv">' + c.tags.length + '</span></div>' +
        '<div class="rrow"><span class="rl">App variables linked</span><span class="rv">' + Object.keys(linked).length + ' of ' + M.VARS.length + '</span></div>' +
        '<div class="rrow"><span class="rl">Addressing</span><span class="rv">' + (c.base ? '1-based (PLC)' : '0-based (protocol)') + '</span></div>' +
        '<div class="rrow"><span class="rl">Writes</span><span class="rv">' + (c.writesEnabled ? 'ENABLED' : 'Read-only') + '</span></div>' +
        '<div class="rrow"><span class="rl">Polling</span><span class="rv">' + (c.paused ? 'Paused' : 'Active while a live page is open') + '</span></div>' + spreadRowsHtml(c) + '</div>' +
        '<div style="color:var(--' + (ok ? 'green' : 'orange,#d29922') + ');margin-top:10px;font-size:13px">' + (ok ? '✓ Configuration is valid.' : '⚠ ' + esc(errors.length + ' configuration issue' + (errors.length > 1 ? 's' : '') + ' — see the highlighted rows.')) + '</div>' +
        (errors.length ? '<ul class="mb-msgs" style="color:var(--text2)">' + errors.slice(0, 20).map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' : '') +
        (c.tags.length ? '<table class="dtable" style="margin-top:12px"><thead><tr><th>Tag</th><th>Device</th><th>Table</th><th>Address</th><th>Type</th><th>Units</th><th>Linked variable</th></tr></thead><tbody>' +
            c.tags.slice(0, 200).map(function (t) { var V = M.VAR_BY_KEY[t.link]; return '<tr><td>' + esc(t.name) + '</td><td>' + esc(dn[t.device] || '') + '</td><td>' + esc(t.table) + '</td><td>' + esc(t.address) + '</td><td>' + esc(t.type) + '</td><td>' + esc(t.unit || '—') + '</td><td>' + esc(V ? V.label : '—') + '</td></tr>'; }).join('') + '</tbody></table>' : '') +
        '<div style="margin-top:12px;font-size:12px;color:var(--text2)"><b>Notes</b> Values are read-only unless "Enable writes" is ticked; every write asks for confirmation. A tag linked to an app variable is converted from its units to the app field unit (psig, °F, MMSCFD, bbl/d, %). Gas volumes convert by volume only unless the tag&rsquo;s Gas base names its standard conditions; the value is then referred to the app&rsquo;s Std base (15 °C → 60 °F is about 0.2 %). Quality: good = fresh reply, stale = no reply for 3 poll intervals, bad = timeout, exception or unit mismatch.</div>';
}

function render(body) {
    injectCss();
    // 4.8.1 (livedata-19): a re-render in place (the 1,5 option, a project Open) keeps a running live monitor — a second owner holds
    // the shared station while the old controller lets go, so the station is not disposed and polling / historian logging go on
    var wasLive = !!(ctl && ctl.monitoring && ctl.monitoring()), HOLD = OWNER + ':rerender';
    if (wasLive) M.acquire(HOLD);
    if (ctl) ctl.dispose();
    if (M.syncStation) M.syncStation();
    var c = M.getConfig(), n = M.normalizeConfig(c);
    body.innerHTML = '<div id="mbc_root" data-no-persist data-help="modbus"><div class="wts-top"><div class="wts-bar" id="mbc_bar">' +
        '<span class="wts-m"><button type="button" class="wts-b" id="mbc_add">+ Add ▾</button><div class="wts-p wts-p--l"></div></span>' +
        '<span class="wts-m" data-more="rare"><button type="button" class="wts-b" id="mbc_imp">Import ▾</button><div class="wts-p wts-p--l"></div></span>' +
        '<span class="wts-sp"></span>' +
        '<button type="button" class="wts-b" data-act="monitor" id="mbc_go" data-rp-nosnap>▶ Start live values</button>' +
        '<span class="wts-m" id="mbc_state_m" style="display:none"><button type="button" class="wts-b" id="mbc_state"><span class="mb-dot"></span><span></span> ▾</button><div class="wts-p"></div></span>' +
        '<span class="wts-m"><button type="button" class="wts-b wts-more" id="mbc_more">More ▾</button><div class="wts-p"></div></span>' +
        '<button type="button" class="wts-b" data-act="wellos" id="mbc_wellos" data-more data-brief="WellOS →" title="Opens Mini WellOS; it shows the Modbus data when live values run here">Mini WellOS →</button></div></div>' +
        '<div class="wts-body"><div class="mb-line rp-skip" id="mbc_imsg" data-wts-pane="devices tags alarms logging" aria-live="polite"></div>' +
        '<div class="mb-line rp-skip" id="mbc_tplline" data-wts-pane="devices tags alarms logging" aria-live="polite"></div>' +
        '<div class="card" data-wts-pane="devices" data-help="devices"><div class="card-title wts-vh">Devices</div>' +
        '<div class="mb-first rp-skip" id="mbc_first" hidden>' +
        (LS() ? '<button type="button" data-act="tpl-open"><b>Template</b>A surge tank, with or without gauge tank and gas skid: one device with its tags, links and alarm limits. You enter the IP address.</button>' : '') +
        '<button type="button" data-act="dev-add"><b>Another device</b>A PLC, RTU or flow computer: enter its address, then add its tags one by one or import them from a file.</button>' +
        '<button type="button" data-act="demo"><b>Demo device</b>No hardware: a built-in device with ' + M.DEMO_MAP.length + ' tags, fed by the Well Test Simulator model. To look around and to train.</button></div>' +
        '<div class="mb-head rp-skip" id="mbc_devhead"><span id="mbc_devset"></span><button type="button" class="wts-b" data-act="dev-add">+ Add device</button><span id="mbc_bline"></span></div>' +
        '<div id="mbc_devs" data-set="conn"></div><div class="mb-errs rp-skip" id="mbc_deverr"></div></div>' +
        '<div class="wts-take-ov rp-skip" id="mbc_tpl" data-rp-nosnap hidden></div>' +
        '<div class="card" data-wts-pane="tags alarms logging" data-help="tags" id="mbc_tagcard"><div class="card-title wts-vh">Tags / channels</div>' +
        '<div class="mb-head" data-wts-pane="tags"><div class="fg-item"><label>Register addressing</label><select id="mbc_base" data-k="cfg" data-f="base">' + opt(0, '0-based (protocol address, 0 = first register)', c.base) + opt(1, '1-based (PLC numbering: 1, 40001, 400001)', c.base) + '</select></div>' +
        '<span class="rp-skip" id="mbc_taghalf"></span><button type="button" class="wts-b rp-skip" data-act="tag-add">+ Add tag</button></div>' +
        '<div class="mb-hint rp-skip" id="mbc_taghint" data-wts-pane="alarms logging" style="margin:0 0 6px;font-size:12px"></div>' +
        '<div class="mb-find rp-skip" data-role="find" data-rp-nosnap data-no-persist hidden><input type="search" data-role="tagfind" data-no-persist placeholder="Find a tag" aria-label="Find a tag by its name, variable or unit"><span aria-live="polite"></span></div>' +
        '<div id="mbc_tags" data-set="tags" data-half="reg"></div><div class="mb-errs rp-skip" id="mbc_tagerr"></div></div>' +
        '<div class="wts-io" data-wts-pane="write" data-help="write" style="--wts-in:400px"><div class="wts-in"><div class="card"><div class="card-title">Security &amp; writes</div>' +
        '<label class="mb-chk" style="font-size:13px"><input type="checkbox" id="mbc_writes" data-k="cfg" data-f="writesEnabled"' + (c.writesEnabled ? ' checked' : '') + '> Enable writes (FC05 / 06 / 15 / 16)</label>' +
        '<div class="fg" style="margin-top:8px"><div class="fg-item"><label>Tag to write</label><select id="mbc_wtag_sel" data-no-persist></select></div><div class="fg-item"><label>Value (engineering units)</label><input type="number" id="mbc_wval" step="any" data-role="wval"></div></div>' +
        '<div class="btn-row"><button type="button" class="wts-b" data-act="write">Write…</button></div><div class="mb-msgs" id="mbc_wmsg" aria-live="polite"></div>' +
        '<div class="mb-hint rp-skip">Every write asks first. A single tag is read with “Test read” on Tags, a device with “Test” on Devices.</div></div></div>' +
        '<div class="wts-out" id="mbc_res"></div></div>' +
        '<input type="file" accept=".json,.csv,.txt,application/json,text/csv" data-role="file" style="display:none">' +
        '<div class="card" data-wts-pane="sim" data-help="sim"><div class="card-title wts-vh">Built-in Modbus simulator (virtual slave)</div><div id="mbc_slave"></div></div>' +
        '<div class="card rp-skip" id="mbc_guide" data-wts-pane="bridge" data-help="bridge"><div class="card-title">Connecting to real equipment — set-up guide</div>' + guideHtml(isIosApp()) + '</div>' +
        '</div></div>';
    var root = byId('mbc_root');
    ctl = createController(root, n);
    if (wasLive) { try { ctl.startMonitor(); ctl.live(); } finally { M.release(HOLD); } }
    if (G.WTS_modbusPageOpen === 'template') { G.WTS_modbusPageOpen = null; ctl.openTemplate(); }
    else if (typeof G.WTS_modbusPageOpen === 'string') { ctl.tab(G.WTS_modbusPageOpen); G.WTS_modbusPageOpen = null; }
    if (typeof G.calcModbusConfig === 'function') G.calcModbusConfig();
}

function createController(root, n0) {
    var cfg = n0.config, tagErrors = n0.tagErrors, errors = n0.errors, disposed = false, monitor = null, pendingImport = null;
    var C = { root: root };
    var guide = { os: guessOs(), extra: '', anyIp: true, autostart: true, writes: false, advOpen: false, genHtml: '', checkHtml: '', ios: isIosApp() };
    C.guide = guide;
    var tpl = tplDefaults(), tplUndo = null;
    C.tpl = tpl;
    function q(sel) { return root.querySelector(sel); }
    // Full re-render of the steps (device list or OS changed); keyboard focus goes back to the
    // equivalent control, so a keyboard / screen-reader user is not dropped to <body>.
    function focusSel(el) {
        if (!el || !el.getAttribute) return null;
        var act = el.getAttribute('data-act'), os = el.getAttribute('data-os'), k = el.getAttribute('data-k'), f = el.getAttribute('data-f');
        if (act === 'guide-os' && /^(windows|macos|linux)$/.test(os || '')) return '[data-act="guide-os"][data-os="' + os + '"]';
        if (act && /^guide-[a-z]+$/.test(act)) return '[data-act="' + act + '"]';
        if (k === 'guide' && /^(extra|anyIp|autostart|writes)$/.test(f || '')) return '[data-k="guide"][data-f="' + f + '"]';
        return null;
    }
    function renderGuide() {
        var g = q('#mbc_guide_steps'); if (!g) return;
        var a = typeof document !== 'undefined' ? document.activeElement : null;
        var sel = a && a !== g && g.contains(a) ? focusSel(a) : null;
        var adv = q('#mbc_guide_adv'); if (adv) guide.advOpen = adv.hasAttribute('open');     // keep "Advanced" open across re-renders
        g.innerHTML = guideStepsHtml(cfg, guide, guide.ios);
        if (sel) { var n = g.querySelector(sel); if (n && typeof n.focus === 'function') n.focus(); }
    }
    // Partial update: targets, warnings, the installer button's state and the commands only.
    function updateGuide() {
        var S = G.WTS_modbusBridgeSetup;
        if (!S || !G.WTS_modbusBridgePack || !q('#mbc_guide_targets')) { renderGuide(); return; }
        var parts = guideParts(cfg, guide, guide.ios);
        q('#mbc_guide_targets').innerHTML = parts.targets;
        var run = q('#mbc_guide_run'); if (run) run.innerHTML = parts.run;
        var b = q('[data-act="guide-installer"]');
        if (b) { if (parts.ready) b.removeAttribute('disabled'); else b.setAttribute('disabled', ''); }
        var gm = q('#mbc_guide_gen'); if (gm) gm.innerHTML = guide.genHtml || '';
    }
    C.updateGuide = updateGuide;
    function refresh(which) {
        var ae = document.activeElement, back = ae && ae.getAttribute && ae.getAttribute('data-k') && root.contains(ae) ? [ae.getAttribute('data-k'), ae.getAttribute('data-id'), ae.getAttribute('data-f')] : null;
        if (!which || which.dev) { var d = q('#mbc_devs'); if (d) keepScroll(d, function () { d.innerHTML = devicesHtml(cfg); }); }
        if (!which || which.tag) { var t = q('#mbc_tags'); if (t) { keepScroll(t, function () { t.innerHTML = tagsHtml(cfg, tagErrors); }); t.classList.toggle('has-live', !!M.station()); } }
        if (back && !root.contains(ae)) Array.prototype.some.call(root.querySelectorAll('[data-k="' + back[0] + '"][data-f="' + back[2] + '"]'), function (x) { if (x.getAttribute('data-id') !== back[1]) return false; x.focus({ preventScroll: true }); return true; });      // a list that was changed keeps the focus
        looks();
        if (!which || which.slave) { var s = q('#mbc_slave'); if (s) s.innerHTML = slaveHtml(cfg); }
        // the two settings outside the tables follow the configuration too: a template or an import may change them
        var bs = q('[data-k="cfg"][data-f="base"]'), wr = q('[data-k="cfg"][data-f="writesEnabled"]');
        if (bs && +bs.value !== cfg.base) bs.value = String(cfg.base);
        if (wr && !!wr.checked !== !!cfg.writesEnabled) wr.checked = !!cfg.writesEnabled;
        if (!which || which.dev || which.guide) renderGuide();
        var ws = q('#mbc_wtag_sel'), keep = ws ? ws.value : '';
        if (ws) ws.innerHTML = cfg.tags.filter(function (t) { return !M.TABLES[t.table].readOnly; }).map(function (t) { return opt(t.id, t.name + ' (' + M.TABLES[t.table].label + ' ' + t.address + ')', ''); }).join('') || opt('', '— no writable tags (coil / holding) —', '');
        if (ws && keep && cfg.tags.some(function (t) { return t.id === keep && !M.TABLES[t.table].readOnly; })) ws.value = keep;
        var r = q('#mbc_res'); if (r) r.innerHTML = summaryHtml(cfg, errors);
        bar(); live();
    }
    function save(which) {
        changed();
        var res = M.saveConfig(cfg);
        cfg = res.config || cfg; tagErrors = res.tagErrors || {}; errors = res.errors || [];
        if (monitor) { monitor = null; attachMonitor(); }
        refresh(which || {});
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.modbus = { devices: cfg.devices.length, tags: cfg.tags.length, writesEnabled: cfg.writesEnabled, errors: errors.length };
        return res;
    }
    C.save = save;
    // ── 6.6: panes, menus, what the tables show ──
    var tabs = null, menus = {}, seg = null, half = null;
    function keepScroll(box, f) { var b = box.querySelector('.mb-box'), x = b ? b.scrollLeft : 0, y = b ? b.scrollTop : 0; f(); b = box.querySelector('.mb-box'); if (b && (x || y)) { b.scrollLeft = x; b.scrollTop = y; } }
    function dress() {
        var K = G.WTS_ui, P = G.WTS_panes, bb = q('#mbc_bar');
        if (!K || typeof P !== 'function' || !bb) return;
        var mk = function (id, rows) { var b = q('#' + id); if (b) menus[id] = K.menu(b, b.nextElementSibling, { rows: rows }); };
        mk('mbc_add', addRows); mk('mbc_imp', function () { return [{ id: 'imp-json', label: 'Import configuration (.json)…', hint: 'replaces the present one' }, { id: 'imp-csv', label: 'Import tags (.csv)…', hint: 'added to the present ones' }]; });
        mk('mbc_state', stateRows); mk('mbc_more', moreRows);
        if (K.seg && q('#mbc_devset')) seg = K.seg(q('#mbc_devset'), { label: 'Columns', small: true, value: 'conn', items: [{ id: 'conn', label: 'Connection' }, { id: 'time', label: 'Timing and word order' }], onPick: function (v) { var d = q('#mbc_devs'); if (d) d.setAttribute('data-set', v); cols(); } });
        if (K.seg && q('#mbc_taghalf')) half = K.seg(q('#mbc_taghalf'), { label: 'Columns', small: true, value: 'reg', items: [{ id: 'reg', label: 'Register and link' }, { id: 'fmt', label: 'Word order and scaling' }], onPick: function (v) { var t = q('#mbc_tags'); if (t) t.setAttribute('data-half', v); cols(); } });
        tabs = C.tabs = P(root, { key: 'modbus', host: bb, label: 'Modbus Configuration', tabs: [
            { id: 'devices', label: 'Devices', help: 'devices' }, { id: 'tags', label: 'Tags', help: 'tags' }, { id: 'alarms', label: 'Alarm limits', help: 'alarms' }, { id: 'logging', label: 'Logging', help: 'logging' },
            { id: 'write', label: 'Test & write', help: 'write' }, { id: 'sim', label: 'Demo device', help: 'sim' }, { id: 'bridge', label: 'Bridge help', help: 'bridge' }], start: 'devices', onOpen: onTab });
        onTab(tabs.id()); cols();
        if (K.markOnPress) K.markOnPress(root);
    }
    var HINT = { tags: '', alarms: 'In the units of the tag. An empty field = no alarm. Flat-line: alarm when the readings stay within the band for that time; 0 = off.', logging: 'A ticked tag is recorded by the Historian while live values run here or in Mini WellOS.' };
    // a word over the list of tags: rows whose name, variable or unit do not hold it stand back (6.6). The report holds them all
    function pickTags() {
        var box = q('[data-role="find"]'), inp = q('[data-role="tagfind"]'), n = 0; if (!box || !inp) return; box.hidden = !tabs || cfg.tags.length < 9; var w = box.hidden ? '' : inp.value.trim().toLowerCase();
        Array.prototype.forEach.call(root.querySelectorAll('#mbc_tags tr[data-row=tag]'), function (r) {
            var t = cfg.tags.filter(function (x) { return x.id === r.getAttribute('data-id'); })[0] || {}, V = M.VAR_BY_KEY[t.link] || {}, on = !w || [t.name, V.label, t.link, t.unit].join(' ').toLowerCase().indexOf(w) >= 0; if (r.classList.contains('mb-gone') === on) { r.classList.toggle('mb-gone', !on); r.toggleAttribute('inert', !on); } if (on) n++;
        });
        box.lastChild.textContent = w ? n + ' of ' + cfg.tags.length + ' tags' : cfg.tags.length + ' tags';
    }
    root.addEventListener('input', function (e) { if (e.target.getAttribute('data-role') === 'tagfind') pickTags(); });
    function cols() {
        pickTags();
        var d = q('#mbc_devs'), t = q('#mbc_tags'), one = cfg.devices.length < 2;
        var set = function (box, off) { if (box) Array.prototype.forEach.call(box.querySelectorAll('[data-c]'), function (c) { var x = off(c); if (c.classList.contains('mb-off') === x) return; c.classList.toggle('mb-off', x); if (x) { c.setAttribute('inert', ''); c.setAttribute('aria-hidden', 'true'); } else { c.removeAttribute('inert'); c.removeAttribute('aria-hidden'); } }); };
        if (!tabs) return;
        set(d, function (c) { return c.getAttribute('data-c') !== d.getAttribute('data-set'); });
        set(t, function (c) { var n = t.getAttribute('data-set'), y = c.getAttribute('data-y'); return c.getAttribute('data-c') !== n || (!!y && y !== t.getAttribute('data-half')) || (one && c.getAttribute('data-x') === 'dev'); });
        if (typeof G.WTS_stackTables === 'function') G.WTS_stackTables(root);      // a table drawn after an import or an Undo too: rows as cards on a phone
    }
    function onTab(id) {
        root.setAttribute('data-help', id);
        if (!HINT.hasOwnProperty(id)) return;
        var t = q('#mbc_tags'), card = q('#mbc_tagcard'), h = q('#mbc_taghint');
        if (t) t.setAttribute('data-set', id); if (card) card.setAttribute('data-help', id); if (h) h.textContent = cfg.tags.length ? HINT[id] : '';
        cols();
    }
    C.tab = function (id) { return tabs ? tabs.open(id) : false; };
    function pickHalf(y) { if (half) half.set(y); var t = q('#mbc_tags'); if (t) t.setAttribute('data-half', y); cols(); }
    function pickDev(y) { if (seg) seg.set(y); var d = q('#mbc_devs'); if (d) d.setAttribute('data-set', y); cols(); }
    // the search box of the header: every column once, with its tab; it opens the first row that has the field
    C.find = function () {
        var out = [], label = { devices: 'Devices', tags: 'Tags', alarms: 'Alarm limits', logging: 'Logging' };
        ['dev', 'tag'].forEach(function (kind) {
            var seen = {};
            Array.prototype.forEach.call(root.querySelectorAll('[data-k="' + kind + '"]'), function (e) {
                var f = e.getAttribute('data-f'), td = e.closest('td'), c = td && td.getAttribute('data-c'), y = td && td.getAttribute('data-y'); if (seen[f] || !e.id || (td && td.getAttribute('data-x') === 'dev' && cfg.devices.length < 2)) return; seen[f] = 1;
                var name = nameOf(kind, f), tab = kind === 'dev' ? 'devices' : c || 'tags', id = e.id;
                out.push({ id: id, label: name + ' · ' + label[tab], names: [name], run: function () { C.tab(tab); if (kind === 'dev') { if (c) pickDev(c); } else if (y) pickHalf(y); var x = byId(id); if (x && G.WTS_panes && G.WTS_panes.reveal) G.WTS_panes.reveal(x, { focus: true, ring: true }); else if (x) x.focus(); } });
            });
        });
        return out;
    };
    // a field name pressed in the help beside the page: its tab and its set of columns come first, then the panel finds the field in sight
    function toHelp(ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-help-field^="mbc_"]') : null, e = b && byId(b.getAttribute('data-help-field')), c = e && root.contains(e) ? e.closest('td') : null;
        if (!c || !tabs) return;
        var set = c.getAttribute('data-c'), y = c.getAttribute('data-y');
        if (/^(conn|time)$/.test(set)) { C.tab('devices'); if (seg) seg.set(set); q('#mbc_devs').setAttribute('data-set', set); } else if (set) { C.tab(set); if (y) { if (half) half.set(y); q('#mbc_tags').setAttribute('data-half', y); } }
        cols();
    }
    function addRows() { return [LS() ? { id: 'tpl-open', label: 'From a template…', hint: 'surge tank' } : null, { id: 'dev-add', label: 'Device' }, { id: 'tag-add', label: 'Tag' }, { sep: true }, { id: 'demo', label: 'Demo device', hint: cfg.tags.length ? 'replaces the configuration' : 'no hardware' }]; }
    function moreRows() {
        var none = cfg.devices.length || cfg.tags.length ? null : 'Nothing is set up yet';
        return [{ id: 'exp-json', label: 'Export configuration (.json)', why: none }, { id: 'exp-csv', label: 'Export tags (.csv)', why: cfg.tags.length ? null : 'No tags yet' }, tplUndo ? { id: 'tpl-undo', label: 'Undo the template' } : null, { sep: true }, { id: 'clear', label: 'Clear all devices and tags…', why: none }];
    }
    function liveUnits(u) { if (M.setDisplayMode) M.setDisplayMode(u); bar(); live(); }
    function stateRows() {
        var st = M.station(), paused = M.getConfig().paused, app = !!(M.displayMode && M.displayMode() === 'app'), devs = st ? st.devices() : [], out = [];
        devs.forEach(function (d) { out.push({ head: d.name + ' · ' + d.status + (d.lastOk ? ' · ' + fmtTime(d.lastOk) : '') + (d.lastErr ? ' · ' + d.lastErr : '') }); });
        out.push({ id: 'pause', label: paused ? 'Resume polling' : 'Pause polling' });
        if (monitor) out.push({ id: 'pollnow', label: 'Poll now', view: true });
        out.push({ head: 'Live values in' }, { id: 'liveunits', label: 'tag units (as recorded)', checked: !app, view: true, stay: true, run: function () { liveUnits('tag'); } }, { id: 'liveunits', label: 'app units (Field / Metric)', checked: app, view: true, stay: true, run: function () { liveUnits('app'); } });
        if (monitor && st && st.totals && st.totals().length) out.push({ sep: true }, { id: 'totreset', label: 'Reset totals…', hint: 'cumulative volumes' });
        return out;
    }
    // what depends on the configuration beside the tables: first visit, columns, error lines, marks on the tabs
    function looks() {
        var none = !cfg.devices.length && !cfg.tags.length, f = q('#mbc_first'), h = q('#mbc_devhead'), dv = q('#mbc_devs'), t = q('#mbc_tags');
        if (f) f.hidden = !none; if (h) h.style.display = none ? 'none' : ''; if (dv) dv.classList.toggle('wts-pane-off', none);      // in the report as before
        cols(); root.classList.toggle('has-line', !!(((q('#mbc_tplline') || {}).textContent || '') + ((q('#mbc_imsg') || {}).textContent || '')));
        var th = q('#mbc_taghint'), set = t && t.getAttribute('data-set'); if (th) th.textContent = cfg.tags.length ? HINT[set] || '' : '';
        var bad = cfg.tags.filter(function (x) { return tagErrors[x.id]; }), own = errors.filter(function (e) { return cfg.devices.some(function (d) { return e.indexOf(d.name + ':') === 0; }) && !bad.some(function (x) { return e.indexOf(x.name + ':') === 0; }); });
        var te = q('#mbc_tagerr'), de = q('#mbc_deverr');
        if (te) te.innerHTML = bad.slice(0, 3).map(function (x) { return '<button type="button" data-act="goto-tag" data-id="' + esc(x.id) + '">⚠ ' + esc(x.name + ': ' + tagErrors[x.id].join('; ')) + '</button>'; }).join('') + (bad.length > 3 ? '<div>⚠ and ' + (bad.length - 3) + ' more, see Test & write</div>' : '');
        if (de) de.innerHTML = own.slice(0, 3).map(function (e) { return '<div>⚠ ' + esc(e) + '</div>'; }).join('');
        if (tabs) { tabs.mark('devices', own.length ? 'warn' : null, own[0] || ''); ['tags', 'alarms', 'logging'].forEach(function (p) { var f1 = ''; bad.some(function (x) { return tagErrors[x.id].some(function (e) { if (setOf(e) === p) f1 = x.name + ': ' + e; return !!f1; }); }); tabs.mark(p, f1 ? 'warn' : null, f1); }); }
        Array.prototype.forEach.call(root.querySelectorAll('[data-u]'), function (e) { var x = find('tag', e.getAttribute('data-u')), u = x && x.unit || ''; if (e.textContent !== u) e.textContent = u; });
        bridgeLine();
    }
    function setOf(e) { return /alarm limits/.test(e) ? 'alarms' : /^gas base/.test(e) ? 'logging' : 'tags'; }      // the tab with the columns an error line speaks of
    function bridgeLine() {
        var e = q('#mbc_bline'); if (!e) return;
        if (guide.ios || !cfg.devices.some(function (d) { return d.transport === 'ws'; })) { e.innerHTML = ''; return; }
        var r = C.lastCheck && C.lastCheck.results && C.lastCheck.results[0];
        e.innerHTML = 'Bridge: ' + (guide.checking ? 'checking…' : !r ? 'not checked yet' : r.running ? '<span class="mb-q-good">✓ running, v' + esc(r.version) + '</span>' : '<span class="mb-q-bad">✗ not reached</span>') +
            ' <button type="button" class="wts-b" data-act="guide-check">Check bridge</button> <button type="button" class="wts-b" data-act="guide-open">Set up the bridge →</button>';
    }
    // Undo. A deleted row goes back to its place and leaves everything entered since alone. A configuration that took the place of another one (demo, import, clear) can only be
    // taken back as a whole, so that offer ends with the next entry.
    var offer = null;       // {ops, text} deleted rows | {before, after, text} a whole configuration
    var snap = function () { return JSON.parse(JSON.stringify(cfg)); };
    function sig(c) { var d = {}; c.devices.forEach(function (x, i) { d[x.id] = i; }); return JSON.stringify([c.base, c.devices, c.tags.map(function (t) { return [d[t.device], t]; })], function (k, v) { return k === 'id' || k === 'device' ? undefined : v; }); }
    function shown(o) { var m = document.querySelector && document.querySelector('.wts-msg'); return !!(o && m && m.firstChild && m.firstChild.textContent === o.text && m.querySelector('button') && /Undo/.test(m.textContent)); }
    function endOffer() { var o = offer; offer = null; if (shown(o) && G.WTS_ui && G.WTS_ui.done) G.WTS_ui.done(null); }
    function put(o) { offer = o; var K = G.WTS_ui; if (K && K.done) K.done(o.text, { undo: function () { if (disposed || offer !== o) return; offer = null; o.back(); save({ dev: 1, tag: 1, slave: 1 }); } }); }
    // the configuration to go back to: a second demo or clear does not take the first one's away
    function backTo() { var has = cfg.devices.length || cfg.tags.length; return offer && offer.before && shown(offer) && (!has || offer.after === sig(cfg)) ? offer.before : has ? snap() : null; }
    function undoable(before, text) {
        put({ before: before, after: sig(cfg), text: text, back: function () { var p = cfg.paused; cfg = M.normalizeConfig(before).config; cfg.paused = p; } });
    }
    function takeOut(kind, id, ops) {
        var l = kind === 'dev' ? cfg.devices : cfg.tags, i = l.map(function (x) { return x.id; }).indexOf(id); if (i < 0) return;
        ops.push({ kind: kind, at: i, base: cfg.base, item: l.splice(i, 1)[0] });
    }
    function deleted(ops, text) {
        var old = offer && offer.ops && shown(offer) ? offer : null, names = (old ? old.names : []).concat(text);
        put({ ops: (old ? old.ops : []).concat(ops), names: names, text: names.length > 3 ? names.length + ' rows deleted' : names.map(function (n, i) { return i < names.length - 1 ? n.replace(/ deleted\b/, '') : n; }).join(', '), back: function () {
            this.ops.slice().reverse().forEach(function (o) {
                var l = o.kind === 'dev' ? cfg.devices : cfg.tags; if (l.some(function (x) { return x.id === o.item.id; })) return;
                if (o.kind === 'tag' && o.base !== cfg.base) rebase(o.item, o.base, cfg.base);
                l.splice(Math.min(o.at, l.length), 0, o.item);
            });
        } });
    }
    // keep a tag's protocol address; a 1-based number that would read as 5-digit PLC notation (e.g. 40002 on a holding register) is written in 6-digit form (440002)
    function rebase(t, from, to) {
        var pa = M.protocolAddress(t.address, t.table, from); if (!isNum(pa)) return;
        if (!to) { t.address = pa; return; }
        t.address = pa + 1;
        if (M.protocolAddress(t.address, t.table, 1) !== pa) t.address = M.TABLES[t.table].plc * 100000 + pa + 1;
    }
    // The two green lines over the tables say what was just done: they go with the next change and when live values start. Not in the middle of a press on another control
    // (the page would move under the pointer): then when it is up again.
    var pressed = false, linesOld = false;
    function endLines() { if (pressed) { linesOld = true; return; } linesOld = false; var on = false; ['mbc_imsg', 'mbc_tplline'].forEach(function (i) { var e = q('#' + i); if (e && e.textContent) { e.innerHTML = ''; on = true; } }); if (on) looks(); }
    function onDown() { pressed = true; }
    function onUp() { pressed = false; if (linesOld) setTimeout(function () { if (!disposed && linesOld) endLines(); }, 40); }
    function changed() { if (offer && offer.before) endOffer(); endLines(); }
    // numbers that a field takes: lowest, highest, whole number, name
    var LIM = { 'dev.port': [1, 65535, 1, 'Port'], 'dev.unit': [0, 255, 1, 'Unit id'], 'dev.pollMs': [M.POLL_MIN, M.POLL_MAX, 1, 'Poll', 'ms'], 'dev.timeoutMs': [50, 30000, 1, 'Timeout', 'ms'], 'dev.retries': [0, 5, 1, 'Retries'], 'dev.maxGap': [0, 100, 1, 'Max gap', 'registers'],
        'tag.address': [0, 465536, 1, 'Address'], 'tag.deadband': [0, Infinity, 0, 'Deadband'], 'tag.logDeadband': [0, Infinity, 0, 'Log deadband'], 'tag.logMinMs': [0, 3600000, 1, 'Log min', 'ms'], 'tag.flatS': [0, 86400, 1, 'Flat-line time', 's'], 'tag.flatBand': [0, Infinity, 0, 'Flat-line band'] };
    function wrongNumber(el, kind, f, v) {
        var L = LIM[kind + '.' + f], n = L ? L[3] : 'The value', u = L && L[4] ? ' ' + L[4] : '';
        if (v === '' && !(el.validity && el.validity.badInput)) return null;
        var x = +v;
        if (v === '' || !isNum(x)) return n + ' is a number';
        if (L && (x < L[0] || x > L[1])) return n + (L[1] === Infinity ? ' cannot be below ' + L[0] : ' goes from ' + L[0] + ' to ' + L[1] + u);
        if (L && L[2] && Math.round(x) !== x) return n + ' is a whole number';
        return null;
    }
    function getPath(o, path) { return path.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
    function find(kind, id) { return (kind === 'dev' ? cfg.devices : cfg.tags).filter(function (x) { return x.id === id; })[0]; }
    function setPath(o, path, v) { var p = path.split('.'); for (var i = 0; i < p.length - 1; i++) { o[p[i]] = o[p[i]] || {}; o = o[p[i]]; } o[p[p.length - 1]] = v; }
    var NUMF = /^(port|unit|pollMs|timeoutMs|retries|maxGap|baud|stopBits|address|deadband|logDeadband|logMinMs|flatS|flatBand|scale\.\w+|alarm\.\w+)$/;
    function onChange(ev) {
        var el = ev.target; if (!el || !el.getAttribute) return;
        var k = el.getAttribute('data-k'), f = el.getAttribute('data-f');
        if (!k || !f) return;
        var v = el.type === 'checkbox' ? !!el.checked : el.value;
        var isManual = k === 'sim' && f.indexOf('manual.') === 0;
        if (k === 'guide') {                                // bridge setup options (not part of the Modbus config)
            if (f === 'extra') {                            // applied while typing ('input'); the 'change' on blur
                var nv = String(v).slice(0, 2000);          // then finds nothing new, so a click on Generate /
                if (nv === guide.extra) return;             // Check / Copy that blurred the field is not lost
                guide.extra = nv;
            } else if (ev.type !== 'change') return;
            else if (f === 'autostart' || f === 'writes' || f === 'anyIp') guide[f] = !!v;
            else return;
            guide.genHtml = '';
            updateGuide();
            return;
        }
        if (k === 'tpl') {                                  // template panel: nothing is saved until "Add to configuration"
            if (ev.type !== 'change' && el.type !== 'text' && el.type !== 'number') return;
            if (f === 'transport') { tpl.transport = String(v); tpl.html = ''; renderTpl(true); return; }
            if (f === 'host' && ev.type === 'change') tpl.touched = true;
            if (f === 'key') { if (ev.type === 'change' && String(v) !== tpl.key) { tplSwitch(tpl, String(v)); tpl.touched = false; renderTpl(true); } return; }
            if (f === 'mode') { if (el.checked) tpl.mode = String(v); }
            else if (/^(key|host|prefix)$/.test(f)) tpl[f] = String(v).slice(0, 120);
            else if (/^(port|unit|pollMs|factorA|factorB|heightIn|bore_in|pipeId_in|sg)$/.test(f)) { var nv = String(v).trim() === '' ? '' : (G.WTS_parseNumber ? G.WTS_parseNumber(v) : +v); tpl[f] = nv === '' || isNum(nv) ? nv : String(v); }
            else return;
            var pv = q('#mbc_tpl_prev'); if (pv) pv.innerHTML = tplPreviewHtml(cfg, tpl);
            return;
        }
        if (ev.type !== 'change' && !isManual) return;      // text edits commit on change; sliders preview on input
        if (k === 'cfg') {
            if (f === 'base') {
                var nb = +v === 1 ? 1 : 0;
                if (nb !== cfg.base) cfg.tags.forEach(function (t) { rebase(t, cfg.base, nb); });
                cfg.base = nb; save({ tag: 1 }); return;
            }
            if (f === 'writesEnabled') {
                if (v && typeof G.confirm === 'function' && !G.confirm('Enable Modbus writes?\n\nThis page will then be able to send write commands (FC05 / 06 / 15 / 16) to the connected equipment. Every write still asks for confirmation.')) { el.checked = false; return; }
                cfg.writesEnabled = !!v; save({}); return;
            }
            return;
        }
        if (k === 'sim') {
            cfg.sim = cfg.sim || { source: 'sim', speed: 1, manual: {} };
            if (f === 'source') { cfg.sim.source = v; if (M.virtualSlave) M.virtualSlave().driver.reset(); save({ slave: 1 }); return; }
            if (f === 'speed') { cfg.sim.speed = +v; save({}); return; }
            if (f.indexOf('manual.') === 0) {
                cfg.sim.manual = cfg.sim.manual || {};
                cfg.sim.manual[f.slice(7)] = el.type === 'checkbox' ? (v ? 1 : 0) : +v;
                var lbl = el.parentNode && el.parentNode.querySelector && el.parentNode.querySelector('.mb-live');
                if (lbl && el.type !== 'checkbox') { var V = M.VAR_BY_KEY[f.slice(7)]; lbl.textContent = fmtVal(+v) + ' ' + (V ? V.unit : ''); }
                if (ev.type === 'change') { changed(); M.saveConfig(cfg, { keepStation: true }); }
                return;
            }
            return;
        }
        var id = el.getAttribute('data-id'), o = find(k, id);
        if (!o) return;
        var isN = NUMF.test(f) && el.type === 'number' && !(k === 'tag' && f === 'unit'), wrong = isN ? wrongNumber(el, k, f, v) : null;
        if (wrong) { var was = getPath(o, f), K9 = G.WTS_ui; if (K9 && K9.refuse) K9.refuse(el, wrong); el.value = was == null ? '' : was; return; }      // said at the field; the value before stays
        if (NUMF.test(f) && el.type !== 'checkbox' && !(k === 'tag' && f === 'unit')) v = v === '' ? (/^alarm\./.test(f) ? null : '') : +v;
        setPath(o, f, v);
        var structural = /^(transport|table|type|scale\.mode|device|link)$/.test(f);
        if (k === 'tag' && f === 'table' && M.TABLES[v].bits) o.type = 'bool';
        if (k === 'tag' && f === 'table' && !M.TABLES[v].bits && o.type === 'bool') o.type = 'uint16';
        if (k === 'tag' && f === 'link' && v && !o.unit) o.unit = M.VAR_BY_KEY[v].unit === 'bbl/d' ? 'BPD' : M.VAR_BY_KEY[v].unit;
        // only a list that changes the form of its row writes the tables again; else the row under the cursor stays, and with it the focus
        if (k === 'tag' && f === 'unit') Array.prototype.forEach.call(root.querySelectorAll('[data-id="' + id + '"][data-f^="alarm."]'), function (x) { var m = / data-wts-entry="(.*)"/.exec(entry(o)); if (m) x.setAttribute('data-wts-entry', (M.tagCat(o) + '|' + o.unit)); else x.removeAttribute('data-wts-entry'); });
        save(structural ? (k === 'dev' ? { dev: 1, tag: 1 } : { tag: 1 }) : k === 'dev' ? { guide: 1, tag: f === 'name' ? 1 : 0 } : { none: 1 });
        if (!structural && isN) { var now = find(k, id), kept = now && getPath(now, f); if (now && String(kept == null ? '' : kept) !== String(el.value)) el.value = kept == null ? '' : kept; }      // an emptied field shows the default it got
        if (!structural && k === 'tag') {       // keep focus: only refresh the row's error state
            var tr = el.closest && el.closest('tr');
            if (tr) { var e = tagErrors[id]; if (e) { tr.classList.add('mb-err'); tr.setAttribute('title', e.join('; ')); } else { tr.classList.remove('mb-err'); tr.removeAttribute('title'); } }
            looks();
        }
    }
    function msg(id, html, kind) { var m = q('#' + id); if (m) m.innerHTML = '<span class="mb-q-' + (kind || 'good') + '">' + html + '</span>'; if (id === 'mbc_imsg') looks(); }
    function tempStation(devId) {
        var c2 = JSON.parse(JSON.stringify(cfg));
        if (devId) { c2.devices = c2.devices.filter(function (d) { return d.id === devId; }); c2.tags = c2.tags.filter(function (t) { return t.device === devId; }); }
        return M.createStation(c2);
    }
    function station() { return M.station() || tempStation(); }
    function onClick(ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
        if (!b || !root.contains(b)) return;
        var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
        switch (act) {
            case 'dev-add': { var d = M.defaultDevice(); d.name = 'Device ' + (cfg.devices.length + 1); cfg.devices.push(d); C.tab('devices'); save({ dev: 1, tag: 1 }); toField('dev', d.id, d.transport === 'ws' || d.transport === 'ios' ? 'host' : 'name'); break; }
            case 'dev-del': {
                var used = cfg.tags.filter(function (t) { return t.device === id; }).length;
                if (used && typeof G.confirm === 'function' && !G.confirm('Delete this device and its ' + used + ' tag(s)?')) return;
                var o1 = [], dn1 = (find('dev', id) || {}).name;
                cfg.tags.filter(function (t) { return t.device === id; }).reverse().forEach(function (t) { takeOut('tag', t.id, o1); }); takeOut('dev', id, o1);
                save({ dev: 1, tag: 1 }); deleted(o1, dn1 + ' deleted' + (used ? ' with ' + used + (used === 1 ? ' tag' : ' tags') : '')); break;
            }
            case 'tag-add': {
                if (!cfg.devices.length) { var d0 = M.defaultDevice(); d0.name = 'Device 1'; cfg.devices.push(d0); }
                var t = M.defaultTag(); t.name = 'TAG_' + (cfg.tags.length + 1); t.device = cfg.devices[0].id;
                var last = cfg.tags[cfg.tags.length - 1];
                if (last && last.device === t.device && last.table === t.table) { var pa = M.protocolAddress(last.address, last.table, cfg.base); if (isNum(pa)) t.address = (cfg.base ? pa + 1 : pa) + M.regCount(last.type); }
                cfg.tags.push(t); C.tab('tags'); save({ dev: 1, tag: 1 }); toField('tag', t.id, 'name'); break;
            }
            case 'tag-del': { var o2 = [], tn = (find('tag', id) || {}).name; takeOut('tag', id, o2); save({ tag: 1 }); deleted(o2, tn + ' deleted'); break; }
            case 'goto-tag': { var e0 = String((tagErrors[id] || [])[0]); toField('tag', id, /alarm limits/.test(e0) ? 'alarm.hi' : /^gas base/.test(e0) ? 'gasBase' : /^address/.test(e0) ? 'address' : /^unit /.test(e0) ? 'unit' : 'name', true); break; }
            case 'totreset': {
                var st0 = M.station(), list = st0 && st0.totals ? st0.totals() : [];
                if (!list.length || (typeof G.confirm === 'function' && !G.confirm('Reset the cumulative volumes of ' + list.length + ' rate tag(s) to zero?'))) break;
                list.forEach(function (x) { M.totals.reset(x.key); }); live(); break;
            }
            case 'tag-read': {
                var cell = q('[data-live="' + id + '"]'); q('#mbc_tags').classList.add('has-live'); if (cell) cell.innerHTML = '<span class="mb-q-init">reading…</span>';
                station().testRead(id).then(function (r) {
                    var t = find('tag', id), V = t && M.VAR_BY_KEY[t.link];
                    var txt = 'raw ' + fmtVal(r.raw) + ' → ' + fmtVal(r.value) + (t && t.unit ? ' ' + t.unit : '') + (V && r.canon != null ? (isNum(r.canon) ? ' (' + fmtVal(r.canon) + ' ' + V.unit + ')' : ' (unit "' + String(t.unit || '').slice(0, 20) + '" does not fit ' + V.unit + ')') : '');
                    if (cell) cell.innerHTML = '<span class="mb-q-good">' + esc(txt) + '</span>';
                    C.lastTestRead = r;
                }, function (e) { if (cell) cell.innerHTML = '<span class="mb-q-bad">' + esc(e.message) + '</span>'; C.lastTestRead = { error: e.message }; });
                break;
            }
            case 'dev-test': {
                var cellD = q('[data-devstat="' + id + '"]'), dv = find('dev', id);
                // nothing to poll: say why instead of "0 of 0 tags failed"
                var why = !dv ? 'device not found' : !dv.enabled ? 'switched off — tick "On" to test it' : !cfg.tags.some(function (t) { return t.device === id; }) ? 'no tags on this device yet — add a tag, then test' : '';
                if (why) { if (cellD) cellD.innerHTML = '<span class="mb-dot"></span> ' + esc(why); C.lastDevTest = { ok: false, info: {}, tags: 0, bad: 0, why: why }; break; }
                if (cellD) cellD.innerHTML = '<span class="mb-dot connecting"></span> testing…';
                var ts = tempStation(id);
                ts.pollNow().then(function () {
                    var info = ts.devices()[0] || {}, v = ts.values(), n = 0, bad = 0;
                    Object.keys(v).forEach(function (k2) { n++; if (v[k2].q === 'bad') bad++; });
                    var ok = info.status === 'online' && !bad;
                    if (cellD) cellD.innerHTML = '<span class="mb-dot ' + (ok ? 'online' : 'error') + '"></span> ' + (ok ? 'OK — ' + n + ' tags in ' + info.blocks + ' block read(s)' : esc(info.lastErr || (bad + ' of ' + n + ' tags failed')));
                    C.lastDevTest = { ok: ok, info: info, tags: n, bad: bad };
                    ts.dispose();
                }, function (e) { if (cellD) cellD.innerHTML = '<span class="mb-dot error"></span> ' + esc(e.message); ts.dispose(); });
                break;
            }
            case 'tpl-open': C.openTemplate(); break;
            case 'tpl-close': closeTpl(); break;
            case 'tpl-apply': { tpl.touched = true; var ra = C.applyTemplate(); if (ra && ra.ok && b.getAttribute('data-go') === 'wellos') toWellos(true); break; }
            case 'tpl-undo': C.undoTemplate(); break;
            case 'tpl-trip': case 'tpl-reset': {
                var Ls = LS(), sl = Ls && Ls.demoSlave();
                if (sl) { if (act === 'tpl-trip') sl.driver.trip(); else sl.driver.reset(); }
                var sd = q('#mbc_slave'); if (sd) sd.innerHTML = slaveHtml(cfg);
                break;
            }
            case 'demo': {
                var dc = M.normalizeConfig(M.demoConfig()).config, b3 = backTo();
                if (sig(cfg) === sig(dc)) { if (offer && offer.before && shown(offer)) undoable(b3, 'The demo device is loaded already'); else if (G.WTS_ui && G.WTS_ui.done) G.WTS_ui.done('The demo device is loaded already'); break; }
                if (cfg.tags.length && typeof G.confirm === 'function' && !G.confirm('Replace the current configuration with the demo device?')) return;
                cfg = dc; save({ dev: 1, tag: 1, slave: 1 });
                if (b3) undoable(b3, 'The demo device took the place of the configuration');       // one message at a time: the one with Undo
                else msg('mbc_imsg', '✓ Demo device loaded: 1 device, ' + cfg.tags.length + ' tags. Press ' + (q('#mbc_go') ? q('#mbc_go').textContent : '▶ Start live values') + ' to read them.');
                break;
            }
            case 'clear':
                if (typeof G.confirm === 'function' && !G.confirm('Remove all devices and tags?')) return;
                var b4 = backTo(); cfg = M.defaultConfig(); save({ dev: 1, tag: 1, slave: 1 }); C.tab('devices'); if (b4) undoable(b4, 'All devices and tags removed'); break;
            case 'exp-json': download('modbus-config.json', JSON.stringify(cfg, null, 2), 'application/json'); break;
            case 'exp-csv': download('modbus-tags.csv', M.tagsToCsv(cfg), 'text/csv'); break;
            case 'imp-json': case 'imp-csv': { pendingImport = act; var f = q('[data-role="file"]'); if (f) { f.value = ''; f.click(); } break; }
            case 'write': doWrite(); break;
            case 'guide-os': guide.os = /^(windows|macos|linux)$/.test(b.getAttribute('data-os')) ? b.getAttribute('data-os') : guide.os; guide.genHtml = ''; renderGuide(); break;
            case 'guide-copy': C.lastCopy = copyText(b.getAttribute('data-copy') || '', b); break;
            case 'guide-pack': C.downloadPackage(); break;
            case 'guide-installer': C.generateInstaller(); break;
            case 'guide-check': C.checkBridge(); break;
            case 'guide-open': C.tab('bridge'); break;
            case 'wellos': toWellos(!!monitor); break;
            case 'monitor': if (monitor) detachMonitor(); else attachMonitor(); bar(); break;
            case 'pause': M.setPaused(!M.getConfig().paused); cfg.paused = M.getConfig().paused; bar(); refresh({}); break;
            case 'pollnow': { var s = M.station(); if (s) s.pollNow().then(live); break; }
        }
    }
    var tplFrom = null;
    function renderTpl(stay) {
        var tp = q('#mbc_tpl'); if (!tp) return;
        var a = document.activeElement, f = stay && a && tp.contains(a) ? a.getAttribute('data-f') : null, was = !tp.hidden;
        tp.hidden = !tpl.open; tp.innerHTML = tpl.open ? tplHtml(cfg, tpl) : '';
        if (!tpl.open) return;
        if (!was) tplFrom = a;
        var to = f ? tp.querySelector('[data-f="' + f + '"]') : was ? null : tp.querySelector('[data-f="key"]'); if (to && to.focus) to.focus();
    }
    function closeTpl() { tpl.open = false; renderTpl(); var b = tplFrom && tplFrom.isConnected !== false && tplFrom.offsetParent !== null ? tplFrom : q('#mbc_add'); tplFrom = null; if (b && b.focus) b.focus({ preventScroll: true }); }
    function say(id, h) { var e = q('#' + id); if (e) e.innerHTML = h; looks(); }
    function toField(kind, id, f, ring) {
        var fi = q('[data-role="tagfind"]'); if (kind === 'tag' && fi && fi.value) { fi.value = ''; pickTags(); }      // the row may stand back behind the search word
        if (kind === 'tag') { C.tab(/^(alarm|deadband|flat)/.test(f) ? 'alarms' : /^(log|gasBase|desc)/.test(f) ? 'logging' : 'tags'); if (/^(scale|order)/.test(f) || (half && tabs && tabs.id() === 'tags')) pickHalf(/^(scale|order)/.test(f) ? 'fmt' : 'reg'); }
        var e = Array.prototype.filter.call(root.querySelectorAll('[data-k="' + kind + '"][data-f="' + f + '"]'), function (x) { return x.getAttribute('data-id') === id; })[0];
        if (!e) return; if (ring && G.WTS_panes && G.WTS_panes.reveal) { G.WTS_panes.reveal(e, { focus: true, ring: true }); return; }
        if (e.focus) e.focus(); if (e.select && e.type !== 'number') e.select();
    }
    // Mini WellOS reads the devices only when somebody asked for it: live values run here, or "Add and show in Mini WellOS"
    // live values that run here: Mini WellOS opens on them, by its button and by the menu
    function onLeave() { if (monitor && !disposed) liveThere(); }
    document.addEventListener('wts:page-leave', onLeave);
    function liveThere() {
        try { var u = JSON.parse(G.localStorage.getItem('wts_wellos_ui') || '{}') || {}; u.source = 'modbus'; if (typeof G.WTS_lsSet === 'function') G.WTS_lsSet('wts_wellos_ui', JSON.stringify(u), { raw: true }); } catch (e) {}
    }
    function toWellos(modbus) {
        if (modbus) liveThere();
        var b = document.querySelector('.nav-btn[data-p="wellos"]'); if (b) b.click();
    }
    root.addEventListener('toggle', function (e) { var k = e.target && e.target.getAttribute && e.target.getAttribute('data-det'); if (k) (tpl.det = tpl.det || {})[k] = e.target.open; }, true);
    root.addEventListener('pointerdown', function (e) { if (e.target === q('#mbc_tpl')) { e.preventDefault(); closeTpl(); } });
    root.addEventListener('keydown', function (e) {
        var tp = q('#mbc_tpl'); if (!tp || tp.hidden || !tp.contains(e.target)) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeTpl(); return; }
        if (e.key !== 'Tab') return;
        var l = Array.prototype.filter.call(tp.querySelectorAll('button,input,select,summary'), function (x) { return x.getClientRects().length && !x.disabled; }); if (!l.length) return;
        if (e.shiftKey && document.activeElement === l[0]) { e.preventDefault(); l[l.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === l[l.length - 1]) { e.preventDefault(); l[0].focus(); }
    });
    // the stored config was changed by WTS_liveSpread (apply / undo): adopt it as save() would, without writing again
    function reload() {
        endOffer(); endLines();
        var n = M.normalizeConfig(M.getConfig());
        cfg = n.config; tagErrors = n.tagErrors || {}; errors = n.errors || [];
        if (monitor) { monitor = null; attachMonitor(); }
        refresh();
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.modbus = { devices: cfg.devices.length, tags: cfg.tags.length, writesEnabled: cfg.writesEnabled, errors: errors.length };
    }
    C.openTemplate = function () {
        if (!LS()) return false;
        tpl.open = true; tpl.html = ''; tpl.mode = null; tpl.touched = false; renderTpl();
        return true;
    };
    C.applyTemplate = function () {
        var L = LS(); if (!L) return null;
        var o = tplOpts(tpl), b = L.build(cfg, o);
        function say1(h) { tpl.html = h; var m = q('#mbc_tpl_msg'); if (m) m.innerHTML = h; }
        if (!b.ok) { say1('<span class="mb-q-bad">✗ ' + b.errors.map(esc).join('<br>✗ ') + '</span>'); return b; }
        if (o.mode === 'new' && cfg.tags.length && typeof G.confirm === 'function' &&
            !G.confirm('Replace the current Modbus configuration (' + cfg.devices.length + ' device(s), ' + cfg.tags.length + ' tag(s)) with the Surge tank template?\n\n"Undo template" brings it back while this page stays open; Export JSON keeps a lasting copy.')) { say1('<span class="mb-q-init">Template not applied.</span>'); return null; }
        var r = L.apply(o);
        if (!r.ok) { say1('<span class="mb-q-bad">✗ ' + r.errors.map(esc).join('<br>✗ ') + '</span>'); return r; }
        tplUndo = r.undo; C.lastTemplate = r;
        reload(); tplUndo.after = sig(cfg);
        var full = r.template !== 'surgeTank';
        tpl.html = ''; tpl.open = false; renderTpl(); tplFrom = null; say('mbc_imsg', '');
        say('mbc_tplline', '<span class="mb-q-good">✓ ' + esc(full ? 'Surge tank' : L.TEMPLATES.surgeTank.title) + ': 1 device' + (full ? '' : ' "' + esc(r.deviceName) + '"') + ', ' + r.added.length + ' tags added (' + r.linked + ' linked to app variables)' + (r.replaced.length ? ', ' + r.replaced.length + ' replaced' : '') + '.</span> ' +
            '<button type="button" class="wts-b" data-act="tpl-undo" title="Kept while this page stays open; Export configuration keeps a lasting copy">Undo template</button> <span class="mb-hint" style="margin:0">' + (full ? 'Mini WellOS shows it as the spread.' : 'Press ▶ Start live values, or open Mini WellOS (Modbus data), to see the values.') + '</span>');
        C.tab('tags');
        return r;
    };
    C.undoTemplate = function () {
        var L = LS(); if (!L || !tplUndo) return false;
        if (tplUndo.after !== sig(cfg) && typeof G.confirm === 'function' && !G.confirm('Take the template back?\n\nThe configuration becomes what it was before the template. What you changed after it goes as well.')) return false;
        L.undo(tplUndo); tplUndo = null;
        reload();
        say('mbc_tplline', '<span class="mb-q-good">✓ Template undone — the configuration is as it was before.</span>');
        return true;
    };
    C.importText = function (text, kind) {
        if (kind === 'imp-csv' || kind === 'csv') {
            var r = M.tagsFromCsv(text, cfg);
            if (!r.tags.length) { msg('mbc_imsg', '✗ ' + esc(r.errors.join('; ') || 'no rows'), 'bad'); return { ok: false, errors: r.errors }; }
            cfg.tags = cfg.tags.concat(r.tags); var res = save({ tag: 1 });
            msg('mbc_imsg', '✓ Imported ' + r.tags.length + ' tag(s)' + (r.errors.length ? ' — ' + esc(r.errors.join('; ')) : '') + '.');
            return { ok: true, count: r.tags.length, errors: r.errors.concat(res.errors || []) };
        }
        var obj; try { obj = JSON.parse(text); } catch (e) { msg('mbc_imsg', '✗ Not valid JSON: ' + esc(e.message), 'bad'); return { ok: false, errors: [e.message] }; }
        if (!obj || !['devices', 'tags'].some(function (k) { return Array.isArray(obj[k]) && obj[k].length; })) { var no = 'This file holds no Modbus devices or tags. Nothing was changed.'; msg('mbc_imsg', '✗ ' + no, 'bad'); return { ok: false, errors: [no] }; }
        var n = M.normalizeConfig(obj);
        cfg = n.config; var res2 = save({ dev: 1, tag: 1, slave: 1 });
        msg('mbc_imsg', '✓ Imported ' + cfg.devices.length + ' device(s), ' + cfg.tags.length + ' tag(s)' + (res2.errors.length ? ' — ' + res2.errors.length + ' issue(s), see the summary' : '') + '.');
        return { ok: true, errors: res2.errors };
    };
    function onFile(ev) {
        var f = ev.target && ev.target.files && ev.target.files[0];
        if (!f || !pendingImport) return;
        var kind = /\.csv$/i.test(f.name) ? 'imp-csv' : pendingImport, rd = new FileReader();
        rd.onload = function () { var b5 = kind === 'imp-csv' ? cfg.devices.length || cfg.tags.length ? snap() : null : backTo(), r5 = C.importText(String(rd.result || ''), kind); if (r5 && r5.ok) { C.tab(kind === 'imp-csv' ? 'tags' : 'devices'); if (b5) undoable(b5, 'File imported'); } else C.tab(/^(devices|tags|alarms|logging)$/.test(tabs ? tabs.id() : '') ? tabs.id() : 'devices'); };
        rd.readAsText(f);
    }
    function doWrite() {
        var tid = (q('#mbc_wtag_sel') || {}).value, val = parseFloat((q('[data-role="wval"]') || {}).value);
        if (!cfg.writesEnabled) { msg('mbc_wmsg', '✗ Writes are disabled. Tick "Enable writes" first.', 'bad'); return Promise.resolve(false); }
        var t = find('tag', tid);
        if (!t || !isFinite(val)) { msg('mbc_wmsg', '✗ Choose a writable tag and a numeric value.', 'bad'); return Promise.resolve(false); }
        var dn = (find('dev', t.device) || {}).name || '';
        if (typeof G.confirm === 'function' && !G.confirm('Write ' + val + (t.unit ? ' ' + t.unit : '') + ' to ' + t.name + '?\n\nDevice: ' + dn + ', ' + M.TABLES[t.table].label + ' ' + t.address + '.')) { msg('mbc_wmsg', 'Write cancelled.', 'init'); return Promise.resolve(false); }
        return station().write(tid, val, { confirmed: true }).then(function () { msg('mbc_wmsg', '✓ Wrote ' + esc(val) + ' to ' + esc(t.name) + '.'); return true; },
            function (e) {
                // 4.8 (audit livedata-08): exception 1 on a write through the bridge = the bridge refuses writes
                var dv = cfg.devices.filter(function (d) { return d.id === t.device; })[0];
                var hint = e && e.kind === 'exception' && e.exception === 1 && dv && dv.transport === 'ws' ? ' The bridge is read-only unless it was started with --allow-writes (installer: tick Allow writes).' : '';
                msg('mbc_wmsg', '✗ ' + esc(e.message + hint), 'bad'); return false;
            });
    }
    C.doWrite = doWrite;
    // ── bridge setup guide actions ──
    function guideMsg(id, html) { var m = q('#' + id); if (m) m.innerHTML = html; }
    C.downloadPackage = function () {
        var S = G.WTS_modbusBridgeSetup, z = S && S.packageZip();
        if (!z) { guideMsg('mbc_guide_gen', '<span class="mb-q-bad">✗ The bridge package is not bundled in this build.</span>'); return null; }
        download(z.filename, z.bytes, 'application/zip');
        C.lastPackage = z;
        return z;
    };
    C.generateInstaller = function () {
        var S = G.WTS_modbusBridgeSetup;
        if (!S) return null;
        var r = S.installerFromConfig(cfg, guide.os, { extra: guide.extra, anyIp: guide.anyIp, allowWrites: guide.writes, autostart: guide.autostart });
        C.lastInstaller = r;
        if (!r.ok) {
            guide.genHtml = '<div class="mb-q-bad">✗ No installer generated:</div>' + listHtml(r.errors);
        } else {
            download(r.filename, r.text, r.type);
            guide.genHtml = '<div class="mb-q-good">✓ Downloaded ' + esc(r.filename) + ' — bridge v' + esc(r.version) + ', ' + r.allow.length + ' target' + (r.allow.length === 1 ? '' : 's') +
                ' (' + esc(r.allow.join(', ')) + '), port ' + r.port + (guide.autostart ? ', auto-start' : '') + (guide.writes ? ', writes allowed' : ', read-only') + '. Run it with the command below.</div>';
        }
        guideMsg('mbc_guide_gen', guide.genHtml);
        return r;
    };
    C.checkBridge = function () {
        var S = G.WTS_modbusBridgeSetup;
        if (!S) return Promise.resolve(null);
        guide.checking = true; bridgeLine();
        guide.checkHtml = '<div class="mb-q-init">Checking…</div>';
        guideMsg('mbc_guide_check', guide.checkHtml);
        return S.checkBridge(cfg, {}).then(function (r) {
            C.lastCheck = r; guide.checking = false;
            guide.checkHtml = checkResultHtml(r, cfg);
            if (!disposed) { guideMsg('mbc_guide_check', guide.checkHtml); bridgeLine(); }
            return r;
        });
    };
    // the state of the devices in one button: what is worst counts. Written only when it changes, so a poll moves nothing in the bar
    function bar() {
        var go = q('#mbc_go'), m = q('#mbc_state_m'), sb = q('#mbc_state'), K = G.WTS_ui; if (!go || !m) return;
        var st = M.station(), paused = M.getConfig().paused, devs = st ? st.devices() : [], on = !!monitor;
        var worst = paused ? 'paused' : ['error', 'connecting', 'partial', 'online'].filter(function (x) { return devs.some(function (d) { return d.status === x; }); })[0] || (devs.length ? devs[0].status : 'no device');
        var ok = devs.filter(function (d) { return d.status === 'online'; }), last = devs.reduce(function (a, d) { return Math.max(a, d.lastOk || 0); }, 0);
        var t = (devs.length > 1 && !paused && worst !== 'online' ? ok.length + ' of ' + devs.length + ' online' : worst) + (last && !paused ? ' ' + fmtTime(last) : '');
        var gt = on ? '■ Stop live values' : '▶ Start live values', gb = on ? '■ Stop' : '▶ Live', moved = false;
        if (go.__t !== gt) { go.__t = gt; go.title = on ? '' : 'Reads the devices that are switched on; tags ticked under Logging are recorded'; if (K && K.text && tabs) K.text(go, gt, gb); else go.textContent = gt; go.classList.toggle('wts-b--main', !on); moved = true; }
        // while live values run the way to Mini WellOS stays in the row and "+ Add" is the first to go into More
        var ws = q('#mbc_wellos'), ad = q('#mbc_add'), am = ad && ad.parentNode; if (ws && am && ws.hasAttribute('data-more') === on) { ws.toggleAttribute('data-more', !on); am.toggleAttribute('data-more', on); moved = true; }
        var hide = !on && !paused; if ((m.style.display === 'none') !== hide) { m.style.display = hide ? 'none' : ''; moved = true; }
        if (sb && sb.__t !== t) { var l0 = (sb.__t || '').length; sb.__t = t; sb.firstChild.className = 'mb-dot ' + worst; sb.children[1].textContent = t; sb.setAttribute('aria-label', 'Live values: ' + t); if (l0 !== t.length) moved = true; }
        if (moved && K && K.bar && tabs) K.bar(q('#mbc_bar'));
    }
    function live() {
        var s = M.station(); if (!s) return;
        var tb = q('#mbc_tags'); if (tb) tb.classList.add('has-live');
        var v = s.values(), tots = {};
        (s.totals ? s.totals() : []).forEach(function (x) { tots[x.name] = x; });
        Object.keys(v).forEach(function (id) {
            var cell = q('[data-live="' + id + '"]'), r = v[id]; if (!cell) return;
            var t = s.tag(id), V = t && M.VAR_BY_KEY[t.link];
            // 4.8: one display path (WTS_modbus.displayValue): as recorded, or in the app units; the cumulative volume of a rate tag after Σ
            var dv = M.displayValue ? M.displayValue(r.value, t ? t.unit : '', { cat: t && M.tagCat ? M.tagCat(t) : null, gasBase: t && t.gasBase }) : { v: r.value, u: t ? t.unit : '' };
            var tot = t && tots[t.name], td = tot && M.displayValue ? M.displayValue(tot.vol, tot.unit, { cat: tot.volCat }) : null;
            var txt = r.q === 'init' ? '—' : (isNum(dv.v) ? fmtVal(dv.v) : '—') + (dv.u ? ' ' + dv.u : '') + (r.q !== 'good' ? ' · ' + r.q : '') + (r.unitErr ? ' · unit "' + String(t && t.unit || '').slice(0, 20) + '"?' : '') +
                (td && isNum(td.v) ? ' · Σ ' + fmtVal(td.v) + ' ' + td.u : '');
            if (V && V.kind === 'bool' && r.q !== 'init') txt = M.boolText(V.key, r.value) + (r.q !== 'good' ? ' · ' + r.q : '');
            cell.innerHTML = '<span class="mb-q-' + esc(r.q) + '" title="' + esc(r.err || '') + '">' + esc(txt) + '</span>';
        });
        // 5.6.1: the Surge tank demo note follows the poll too (only its value span — the Trip / Reset buttons stay in place)
        var sgv = q('#mbc_sgdemo_v'), Lsg = sgv && LS(); if (Lsg) sgv.innerHTML = surgeDemoVals(Lsg);
        s.devices().forEach(function (d) {
            var cell = q('[data-devstat="' + d.id + '"]'); if (!cell) return;
            cell.innerHTML = '<span class="mb-dot ' + esc(d.status) + '"></span> ' + esc(d.status) + (d.lastErr ? ' — ' + esc(d.lastErr) : d.lastOk ? ' · ' + fmtTime(d.lastOk) : '');
        });
    }
    var onPoll = function () { if (!disposed) { live(); bar(); } };
    function attachMonitor() {
        endLines();
        monitor = M.acquire(OWNER);
        monitor.on('poll', onPoll); monitor.on('status', onPoll);
        bar();
    }
    function detachMonitor() {
        if (monitor) { monitor.off('poll', onPoll); monitor.off('status', onPoll); }
        monitor = null; M.release(OWNER); bar();
    }
    C.startMonitor = attachMonitor; C.stopMonitor = detachMonitor;
    C.monitoring = function () { return !!monitor && !disposed; }; C.live = function () { if (!disposed) live(); };
    C.config = function () { return cfg; };
    function onPage(e) { if (!root.isConnected || (e && e.detail && e.detail.page !== 'modbus')) C.dispose(); }
    function onProject() { if (root.isConnected && typeof G.WTS_rerender !== 'function') { cfg = M.getConfig(); refresh(); } }
    root.addEventListener('change', onChange);
    root.addEventListener('input', onChange);
    root.addEventListener('click', onClick);
    var fileEl = root.querySelector('[data-role="file"]'); if (fileEl) fileEl.addEventListener('change', onFile);
    document.addEventListener('h2oil:pagechange', onPage);
    document.addEventListener('wts:project-loaded', onProject);
    document.addEventListener('click', toHelp, true);
    document.addEventListener('pointerdown', onDown, true); document.addEventListener('pointerup', onUp, true); document.addEventListener('pointercancel', onUp, true);
    C.dispose = function () {
        if (disposed) return; disposed = true;
        if (monitor) detachMonitor();
        root.removeEventListener('change', onChange); root.removeEventListener('input', onChange); root.removeEventListener('click', onClick);
        document.removeEventListener('h2oil:pagechange', onPage); document.removeEventListener('wts:page-leave', onLeave);
        document.removeEventListener('wts:project-loaded', onProject); document.removeEventListener('click', toHelp, true);
        document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('pointerup', onUp, true); document.removeEventListener('pointercancel', onUp, true);
        if (ctl === C) ctl = null;
    };
    dress();
    refresh();          // everything: devices, tags, simulator, guide, summary (refresh({}) left the tables empty)
    G.WTS_state = G.WTS_state || {};
    G.WTS_state.modbus = { devices: cfg.devices.length, tags: cfg.tags.length, writesEnabled: cfg.writesEnabled, errors: errors.length };
    return C;
}

// calc<X> hook (host units wrapper convention): refresh the summary.
G.calcModbusConfig = function () { if (ctl) { var r = byId('mbc_res'); return !!r; } return false; };
M.page = { controller: function () { return ctl; } };

G.WTS_calcRegistry = G.WTS_calcRegistry || {};
G.WTS_calcRegistry.modbus = {
    key: 'modbus', title: 'Modbus Configuration', navTitle: 'Modbus Config',
    sub: 'Modbus TCP / RTU devices, tags, scaling, alarms and links to well-test variables',
    find: function () { return ctl && ctl.find ? ctl.find() : []; },
    group: 'Live Data', icon: '&#8646;', badge: 'Live Data', bc: 'dc-b-blue',
    desc: 'Connect PLCs and RTUs over Modbus TCP (bridge / iOS) or RTU (Web Serial), or the built-in simulator.',
    render: render
};
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var ok = !!(G.WTS_calcRegistry && G.WTS_calcRegistry.modbus && typeof G.WTS_calcRegistry.modbus.render === 'function');
    if (typeof console !== 'undefined') console[ok ? 'log' : 'warn']('[62-modbus-page] self-test ' + (ok ? 'passed' : 'FAILED'));
})();
