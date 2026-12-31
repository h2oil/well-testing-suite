// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 helper module (no page): WTS_pageKit — one frame for the many small pages (release 6.6, docs/UI-PLAN.md chapter 5 and its guide at the
// end). A page draws itself as it always did; its last line hands the drawing and a short table to mount(). The frame MOVES the fields, labels, buttons and
// result boxes that are there into the form of the page kit (29-ui-kit.js). It writes none of them again: ids, labels, listeners, unit tags, autosave and
// the rows of the report stay. Nothing in here calculates, and without this file every page looks and works as before.
//
//   mount(route, el, table) → F     el = #pgBody (a page of the host) or the root element of a plug-in page; the table is explained in the guide
//   get(route)                      the frame of the page that is open: F.val(row, box) F.tab(id) F.open(dialog) F.run() F.after() F.lost
//   units({id: [quantity, stored]}) fields that store °C, m, m/s and show the unit of the header
//   chart(canvas, draw)             draws a chart at the size of its box: free height of the page, density of the screen; draws it again when that changes
//   pasteGrid(table, {what})        a block of cells from a spreadsheet, from the focused cell to the right and down; one calculation; Undo
//   copyTable(table, words)         the cells as text, for a spreadsheet
//   isLive(route) · first() · typing()   asked by the host: does the page calculate by itself, is this its first run (writes nothing), is an entry open
// Shared with the three pages of 48-calc-perfkit.js by calling it (WTS_perfkit): tool row, menus, keys of a field, exact way back, chart size.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null;
    function $(id) { return D && D.getElementById ? D.getElementById(id) : null; }
    function UI() { return G.WTS_ui || null; }
    function K() { return G.WTS_perfkit || null; }
    function U() { return G.WTS_units || null; }
    function each(l, f) { [].forEach.call(l || [], f); }
    function list(l) { return [].slice.call(l || []); }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function mk(t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
    function words(e) { return e ? String(e.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
    function canon(fn) { var u = U(); return u && u.runCanonical ? u.runCanonical(fn) : fn(); }
    function shown(e) { var u = U(); return u && u.displayValue ? u.displayValue(e) : String(e.value); }
    function off(e) { e.classList.add('wts-pane-off'); e.setAttribute('inert', ''); e.setAttribute('aria-hidden', 'true'); }
    function begins(e, t) { return words(e).toLowerCase().indexOf(String(t).toLowerCase()) === 0; }
    function person(e) { return !!(e.isTrusted || (e.detail && e.detail.user)); }
    function num(e) { return !!e && e.tagName === 'INPUT' && e.type === 'number'; }
    var CTL = 'input,select,textarea';

    var CSS = '.pgk{--wts-uw:54px}.pgk .wts-in,.pgk .wts-out{padding-top:0}.pgk [hidden]{display:none}' +
        // the card that held fields and result together: it stays around both (the report hangs on it), the two sides are the boxes one sees
        '.pgk .card.pgk-bare{padding:0;margin:0;border:0;background:none;box-shadow:none}' +
        '.pgk .fg-head{font-size:11px;line-height:14px;font-weight:700;color:var(--accent);margin:8px 0 3px}.pgk .fg-head:first-child{margin-top:0}' +
        '.pgk .wts-line>.fg-item>label[data-short]{font-size:0;line-height:0}.pgk .wts-line>.fg-item>label[data-short]::before{content:attr(data-short) "\\00a0";font-size:12px;line-height:13px}' +
        '.pgk .fg.wts-line.pgk-cols{grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr))}.pgk .wts-line>.fg-item.pgk-long{grid-template-columns:minmax(0,2fr) minmax(0,3fr)}' +
        '.pgk .wts-line>.fg-item>span:not(.wts-u):not(.wts-u0){font-size:11px!important;line-height:1.35;color:var(--text2)!important;margin:0 0 2px}' +
        // folds inside the card of the fields: a line across it, no box in a box
        '.pgk .pgk-box>.wts-fold{margin:6px -12px 0;border-width:1px 0 0;border-radius:0;background:none}.pgk .pgk-box>.wts-fold+.wts-fold{margin-top:0}.pgk .pgk-box>.wts-fold:last-child{margin-bottom:-8px}.pgk .wts-fold.is-marked .wts-fold-v{color:var(--yellow)}' +
        '.pgk .wts-fold-p>.btn-row,.pgk .pgk-box>.btn-row{margin:6px 0 2px}.pgk .wts-fold-p>.card{margin:0;padding:0;border:0;background:none}' +
        // results
        '.pgk .cols-2.pgk-flat{display:contents}.pgk .rbox{overflow-wrap:break-word;break-inside:avoid}.pgk .wts-out .rrow .rl{min-width:36%}.pgk .wts-out .rrow{padding:2.5px 0;gap:10px}.pgk .wts-out .rrow .rv{text-align:right;font-size:12.5px;font-family:inherit;font-variant-numeric:tabular-nums}.pgk .wts-out .rrow .rv.pgk-n{white-space:nowrap;flex:none}.pgk .wts-out.is-slide{overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable;box-sizing:border-box}.pgk .wts-in>.card>.wts-fold{margin:6px 0 0}.pgk .wts-out .rbox-title{margin-bottom:4px;font-size:12.5px;display:flex;align-items:center;gap:8px}' +
        '.pgk-flex{display:flex;flex-wrap:wrap;align-items:flex-start;margin:0 -4px}.pgk-flex>*{flex:1 1 250px;min-width:0;box-sizing:border-box;order:var(--pgk-o,90)}.pgk .pgk-flex>*{margin:0 4px 8px}.pgk .pgk-flex>.pgk-wide{flex-basis:calc(100% - 8px)}.pgk .pgk-flex>.wts-pane-off{flex:0 0 calc(100% - 8px);order:99}.main[data-w=s] .pgk .pgk-flex>*{flex-basis:calc(100% - 8px)}' +
        '.pgk .pgk-res>.val-error{flex-basis:100%}.pgk .val-error .is-go,.pgk .val-error.is-go{cursor:pointer;text-decoration:underline}' +
        '.pgk .rbox.pgk-void{position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;overflow:hidden;clip-path:inset(50%)}' +
        '.pgk .pgk-say{margin:0 0 8px}.pgk .pgk-say:empty{display:none}.pgk .pgk-l{font-size:12.5px;line-height:1.4;padding:1px 0 3px;max-width:110ch}.pgk .pgk-say .wts-fold{margin:2px 0 0;border:0;background:none}.pgk .pgk-say .wts-fold-b{min-height:26px;padding:0}.pgk .pgk-say .wts-fold-t{font-weight:500;color:var(--text2)}.pgk .pgk-say .wts-fold-p{padding:0 0 0 13px}' +
        '.pgk .rbox .wts-fold{margin:8px 0 0}.pgk .wts-fold-p>div{margin-top:4px!important}.pgk .info-bar{font-size:12px;line-height:1.4}' +
        '.pgk .chart-wrap{margin:0 0 8px;padding:6px;overflow:hidden}.pgk .chart-wrap:last-child{margin-bottom:0}.pgk .chart-wrap>canvas[style]{display:block;max-width:none;margin:0}' +
        '.pgk .pgk-scroll{overflow:auto;max-width:100%}.pgk .pgk-scroll .dtable th{position:sticky;top:0;background:var(--bg2);z-index:1}.pgk .dtable th{text-transform:none;letter-spacing:0;font-size:11px;white-space:normal;vertical-align:bottom}.pgk .pgk-x{display:none}.pgk .pgk-col{margin-left:auto;min-height:0;height:24px;padding:0 8px;font-size:11.5px}' +
        '.pgk .wts-a.is-ex>b{color:var(--text2);font-weight:500;font-style:italic}.pgk .is-lit{outline:1px solid var(--accent);outline-offset:1px;border-radius:3px;background:var(--bg4)}.pgk .rrow.has-give{flex-wrap:wrap}.pgk .pgk-give{display:flex;gap:4px;flex:1 1 100%;justify-content:flex-end;margin-top:-6px;padding-bottom:2px}.pgk .pgk-give>button{height:24px;min-height:0;padding:0 7px;font-size:11.5px}' +
        '.pgk .wts-line input::placeholder{font-size:11px;letter-spacing:-.1px}.pgk :is(.pgk-pale .fg,.pgk-dim) :is(input,select){opacity:.6}.pgk :is(.pgk-pale .fg,.pgk-dim) label{font-style:italic}.pgk .wts-line>.fg-item>span.pgk-dimwhy{display:none}.pgk .wts-line>.fg-item:focus-within>span.pgk-dimwhy:not(:empty){display:block}.pgk .pgk-why{font-size:12px;line-height:1.35;color:var(--yellow);margin:0 0 5px}.pgk .pgk-why:empty{display:none}.pgk .pgk-wait{font-size:12.5px;color:var(--text2);padding:4px 0}' +
        // tables with fields
        '.pgk .pgk-t{table-layout:auto;width:100%}.pgk .pgk-t .pgk-name{width:46%;min-width:124px}.pgk .pgk-t :is(td,th){padding:1px 5px 1px 0;font-size:12px}.pgk .pgk-t :is(input,select){width:100%;min-width:0;height:26px;padding:2px 6px;font-size:13px;box-sizing:border-box}.pgk .pgk-t input[type=number]{min-width:58px}.pgk .pgk-add{margin-top:5px;height:28px;min-height:0}' +
        // layout B: small calculators, one card each, two abreast
        '.wts-out>.wts-out--col+.wts-fold{margin-top:8px}.pgk-cards{columns:var(--pgk-n,2) 420px;column-gap:10px}.pgk-cards>.card{break-inside:avoid;margin:0 0 10px;padding:8px 12px 6px}.pgk-cards .card-title{margin-bottom:4px}.pgk-cards .wts-io{--wts-in:215px;--wts-out:225px;gap:0 14px}.pgk-cards .wts-io>.wts-out{flex-grow:1.35}.pgk-cards .info-bar{margin:0 0 4px;padding:0;border:0;background:none;font-size:11.5px;color:var(--text2)}.pgk-cards .rbox{margin:0;padding:0;border:0;background:none}.pgk-cards .fg.wts-line{--wts-fw:88px;--wts-uw:44px}.pgk .pgk-cards .wts-out .rrow .rv{font-size:12px}' +
        // phone: the main result stays in sight over the fields while one types (form A without answers)
        '.pgk-now{display:none}.main[data-w=s]:not([data-h=min]) .pgk-now:not([hidden]){display:flex;align-items:baseline;gap:8px;position:sticky;top:var(--wts-stick,-10px);z-index:29;width:100%;box-sizing:border-box;min-height:44px;margin:-10px 0 6px;padding:18px 2px 7px;border:0;border-bottom:1px solid var(--border);border-radius:0;background:var(--bg1);color:var(--text2);font:inherit;font-size:13px;text-align:left}.wts-top+.pgk-now{margin-top:-6px!important;padding-top:8px!important;min-height:36px!important}.pgk-now>span{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pgk-now>b{flex:1 0 auto;max-width:72%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--accent);font-size:15px;font-variant-numeric:tabular-nums}.pgk-now>i{flex:none;font-style:normal;color:var(--text2)}.pgk-now.is-bad>b{color:var(--red)}.pgk-now.is-warn>i{color:var(--yellow)}.main[data-w=s] .pgk-res{scroll-margin-top:36px}.main[data-w=s] #pgBody:has(.pgk-now:not([hidden])){scroll-padding-top:calc(var(--wts-stick,0px) + 52px)}' +
        '.pgk .pgk-dlg .card{margin:0;padding:0;border:0;background:none}.pgk .pgk-dlg .wts-take{width:560px}' +
        '@media (pointer:coarse){.pgk .wts-fold-v{white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-height:1.3;font-size:12px}.pgk-cards .wts-io{--wts-in:196px;--wts-out:215px;gap:0 10px}.pgk .pgk-t :is(input,select){padding:2px 4px}.pgk .pgk-t .pgk-name{min-width:104px}.pgk .pgk-t :is(td,th){padding-right:3px}.pgk .pgk-col,.pgk .pgk-add{height:36px}.pgk .pgk-give{gap:10px;margin-top:2px;flex-wrap:wrap}.pgk .pgk-give>button{height:40px;min-width:68px;padding:0 12px;font-size:13px}.pgk .wts-line>.fg-item>span.pgk-dimwhy:not(:empty){display:block}.pgk .pgk-t :is(input,select){height:36px;font-size:16px}.pgk .pgk-t input[type=number]{min-width:70px}.pgk .pgk-say .wts-fold-b{min-height:36px}}';
    function css() {
        if (!D || !D.head || !D.createElement || $('wts_pagekit_css')) return;
        var s = D.createElement('style'); s.id = 'wts_pagekit_css'; s.textContent = CSS; D.head.appendChild(s);
    }

    var CUR = null, FIRST = false, ASIDE = null;      // the frame of the page that is open; its first run is going on; a page is worked out out of sight (WTS_workOut): its calculations go into this list, no frame

    // ── small readers ────────────────────────────────────────────────
    function titleOf(b) { var t = b && b.querySelector ? b.querySelector('.card-title,.rbox-title') : null; return t && t.closest('.card,.rbox') === b ? t : null; }
    function bare(e) { var c = e.cloneNode(true); each(c.querySelectorAll('button,' + CTL + ',.wts-u0'), function (n) { n.remove(); }); return words(c); }
    // the name of a field without its unit, for messages
    function nameOf(e) {
        var i = e.closest('.fg-item'), l = i && i.querySelector('label'); if (l) return l.getAttribute('data-short') || words(l).replace(/\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*$/, '');
        var td = e.closest('td'), tb = td && td.closest('table'), h = tb && tb.rows[0] && tb.rows[0].cells[td.cellIndex]; return h ? words(h).replace(/\s*\([^()]*\)\s*$/, '') : 'This field';
    }
    // the fields of the page as they stood under their headings: the report goes on printing them there (WTS_rpOrder, 29-ui-kit / 3.15)
    function order(root) {
        var out = [], by = [];
        each(root.querySelectorAll('.fg-item,table'), function (f) {
            if (f.closest('.rp-skip') || f.closest('[id$="_res"]') || (f.tagName !== 'TABLE' && f.closest('table'))) return;
            var c = f.querySelector(CTL), b = f.closest('.card,.rbox'); while (b && root.contains(b) && !titleOf(b)) b = b.parentElement && b.parentElement.closest('.card,.rbox');
            if (!c || !b || !root.contains(b) || !titleOf(b)) return;
            var x = by.filter(function (y) { return y.b === b; })[0]; if (!x) { x = { b: b, o: { title: bare(titleOf(b)), ids: [] } }; by.push(x); out.push(x.o); }
            if (f.tagName !== 'TABLE' && c.id) x.o.ids.push(c.id);
        });
        out.merge = true;                             // notes of such a card that are left alone under its heading stay with its fields (collectPageReport)
        return out;
    }

    // ── limits of a field, in words ──────────────────────────────────
    // rule: [name, lowest, highest, unit word, {above, blank}] as in WTS_perfkit, in the unit that is stored. Without one the min / max of the field itself count.
    function why(e, rule) {
        var u = U(), cat = e.getAttribute('data-wts-unit-cat'), side = cat && u && u.shownSystem ? u.shownSystem(cat) : cat && u && u.getSystem() === 'metric' ? 'metric' : 'imperial', s = String(shown(e)).trim();
        if (rule && isFinite(rule[1]) && isFinite(rule[2]) && side !== 'field' && K()) return K().why(e, rule);
        if (e.validity && e.validity.badInput) return (rule ? rule[0] : nameOf(e)) + ' needs a number';
        if (s === '') return rule && !(rule[4] || {}).blank ? rule[0] + ' needs a number' : '';      // without a rule an empty field is for the calculation to say
        var lo = rule ? rule[1] : parseFloat(e.getAttribute('min')), hi = rule ? rule[2] : parseFloat(e.getAttribute('max')), o = (rule && rule[4]) || {}, v = parseFloat(s), x = side === 'imperial' ? v : u.convertCategory(v, cat, side, 'imperial');
        if (!isFinite(v)) return (rule ? rule[0] : nameOf(e)) + ' needs a number';
        var low = isFinite(lo) && (o.above ? !(x > lo) : x < lo - 1e-9 * Math.max(1, Math.abs(lo))), high = isFinite(hi) && x > hi + 1e-9 * Math.max(1, Math.abs(hi)); if (!low && !high) return '';
        var un = cat && u ? u.label(cat) : (rule && rule[3]) || '', w = function (y) { var z = side === 'imperial' ? y : u.convertCategory(y, cat, 'imperial', side); return (K() ? K().fmt(z) : String(z)) + (un ? ' ' + un : ''); }, n = rule ? rule[0] : nameOf(e);
        return isFinite(lo) && isFinite(hi) ? n + ' goes from ' + w(lo).replace(' ' + un, '') + ' to ' + w(hi) : low ? n + (o.above ? ' has to be above ' + w(lo) : ' has to be ' + w(lo) + ' or more') : n + ' has to be ' + w(hi) + ' or less';
    }

    // ── values that go from page to page ─────────────────────────────
    function textOf(id, v) {                          // a stored value as the field shows it
        var e = $(id), u = U(), c = e && e.getAttribute('data-wts-unit-cat'); if (v == null || v === '') return '';
        if (e && e.tagName === 'SELECT') { var o = list(e.options).filter(function (x) { return x.value === String(v); })[0]; return o ? words(o) : String(v); }
        var x = c && u ? u.format(+v, c) : { value: +v, label: '' }, f = K() ? K().fmt(x.value) : String(x.value); return f + (x.label ? ' ' + x.label : '');
    }
    function stored(id) { var e = $(id), v = ''; canon(function () { v = e ? String(e.value) : ''; }); return v; }
    // the name of a field in the box of values: what the page says (data-take), in a table its row and its column ("Choke manifold to heater: pipe OD"), else its label
    function called(e, l) {
        var t = e && e.getAttribute('data-take'), td = e && !l && e.closest('td'), r = td && td.closest('tr'), i, a, b; if (t) return t; if (!r) return l ? words(l).replace(/\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*$/, '') : nameOf(e);
        i = r.querySelector('input[type=text]'); a = i ? String(i.value).trim() : words(r.cells[0]); b = nameOf(e); if (!a || a === '–') a = 'Row ' + ([].indexOf.call(r.parentNode.children, r) + 1); return a + ': ' + (/^[A-Z][a-z]/.test(b) ? b.charAt(0).toLowerCase() + b.slice(1) : b);
    }
    // p19: the number that is written is the one the box shows (five figures, in the unit of the header), so 120.2316 does not stand in a field that said 120.23
    function even(e, v) {
        var u = U(), c = e && e.getAttribute('data-wts-unit-cat'), side = c && u && u.shownSystem ? u.shownSystem(c) : 'imperial'; if (side === 'field') side = 'imperial'; if (!u || side === 'imperial') return Number((+v).toPrecision(5));
        return Number((+u.convertCategory(Number((+u.convertCategory(+v, c, 'imperial', side)).toPrecision(5)), c, side, 'imperial')).toPrecision(10));
    }
    function row(id, v) {
        var e = $(id), l = e && e.closest('.fg-item') && e.closest('.fg-item').querySelector('label'), isList = e && e.tagName === 'SELECT'; if (!isList && v != null && isFinite(+v) && v !== '') v = even(e, v); else if (!isList) v = null;
        // 6.8: a field whose unit never changes has it in its label only ("H2S in gas (ppm mol)"): it stands behind the numbers of the box, so 80,000 is not read as per cent
        var un = !isList && l && !e.getAttribute('data-wts-unit-cat') ? /\((ppm[^()]*|mol ?%|%)\)\s*$/i.exec(words(l)) : null, say = function (x) { return un && x !== '' ? x + ' ' + un[1] : x; };
        return { id: id, label: called(e, l), now: say(textOf(id, stored(id))), next: v == null ? '' : say(textOf(id, v)), value: e && v != null ? v : null };
    }
    function rowsOf(map, get) { return Object.keys(map).map(function (id) { var m = map[id], v; if (!$(id)) return null; try { v = typeof m === 'function' ? m(get) : get[m]; } catch (e) { v = null; } if (v && v.skip) return null; if (!v || !v.why) return row(id, v); var r = row(id, null); r.why = v.why; return r; }).filter(something); }      // {why: text}: a value that stays, with its reason; {skip: true}: a field that does not count now, no line for it (6.8)
    function something(r) { return !!r && !(r.value == null && r.now === ''); }      // nothing here and nothing there: no line in the box
    // two sources many pages share, in Field units (rates in STB/d, MMSCFD and Mscf/d; pressures psig; °F)
    var SHARED = {
        sim: { page: 'wts', label: 'Well Test Simulator', hint: 'steady results', why: 'Open the simulator once: it has no result yet',
            get: function () { var L = G.WTS_lastCalc, i = L && L.inputs, s = L && L.segs; if (!i || !s || !s.length) return null; var a = s[2] || {}, b = s[3] || {}, fl = L.flow || {}, x = fl.sim || {}, FL = fl.flareLine, cold = null, r1 = function (v) { return v == null || !isFinite(v) ? null : Math.round(v * 10) / 10; };      // pressures and temperatures as one reads them, one decimal
                // behind the gas valve of the separator: the back pressure of the flare line, and the gas cooled down to it (real gas, WTS_gaspvt_isenthalpic; the steady walk keeps the separator temperature there)
                try { var j = FL && FL.Pin_psig < i.Psep && G.WTS_gaspvt_isenthalpic ? G.WTS_gaspvt_isenthalpic({ sg: i.SGg, p1: i.Psep + 14.696, t1: b.Tout, p2: FL.Pin_psig + 14.696 }) : null; cold = j && j.ok && !j.clamped ? b.Tout - j.cooling : null; } catch (e) { cold = null; }
                return { sithp: x.sithp_psig, sepID: x.sepID_in, sepL: x.sepLss_ft, wc: i.Qo + i.Qw > 0 ? 100 * i.Qw / (i.Qo + i.Qw) : null, pv: cold == null ? null : r1(FL.Pin_psig), tv: r1(cold), segs: s, tout: L.heater ? r1(L.heater.Tout) : null, eff: i.htrEff, eps: i.eps,
                     gas: i.Qg, gasM: i.Qg * 1000, oil: i.Qo, water: i.Qw, sg: i.SGg, api: i.API, whp: i.Pwh, wht: i.Twh, psep: i.Psep, p2: r1(a.P0), t2: r1(a.T0), tarr: r1(b.Tout), bean: i.bean }; } },
        // the readings of the last period; pressures and temperatures from its last row that has them
        sheet: { page: 'testlog', label: 'Test Data Sheet', hint: 'last period', why: 'The Test Data Sheet has no period with rates',
            get: function () { var T = G.WTS_testlog, r = null, l = []; try { r = T && T.periods ? T.periods() : null; } catch (e) { r = null; } l = r && r.periods ? r.periods : r || []; var p = list(l).filter(function (x) { return x && x.rates && (x.rates.oil_stbd != null || x.rates.gas_mscfd != null); }).pop(); if (!p) return null;
                var q = p.rates, a = p.sepAtSample || {}, m = {}, S = G.WTS_testlog_store, R = [], L = {}; try { R = T.rows ? T.rows() : []; L = (S && S.last && S.last()) || {}; } catch (e) { R = R || []; } var u = L.set || {}, y = L.gas || {}; (p.rows || []).forEach(function (i) { var x = R[i]; if (x) ['whp_psig', 'wht_F', 'sep_psig', 'sep_F', 'dsc_psig', 'choke_64'].forEach(function (k) { if (x[k] != null && x[k] !== '' && isFinite(+x[k])) m[k] = +x[k]; }); });
                return { name: p.id, gas: q.gas_mscfd == null ? null : q.gas_mscfd / 1000, gasM: q.gas_mscfd, oil: q.oil_stbd, water: q.water_bwpd, psep: a.sep_psig != null ? a.sep_psig : m.sep_psig, tsep: a.sep_F != null ? a.sep_F : m.sep_F, whp: m.whp_psig, wht: m.wht_F, p2: m.dsc_psig,
                    bean: m.choke_64, sg: u.sg, run: u.D, plate: u.d, hw: y.hw, ps: y.ps, tf: y.tf, co2: u.co2, h2s: u.h2s, n2: u.n2, pws: L.pws, liq: q.oil_stbd == null ? null : q.oil_stbd + (q.water_bwpd || 0) }; } },      // bean, gravity, plate and the last complete gas reading (6.6)
        // 6.8: the analysis of the well (Gas PVT, tab Composition). The fields of a page stand in WTS_gascompUi.MAP; an analysis that is refused gives nothing
        comp: { label: 'Gas composition', hint: 'from Gas PVT', get why() { var X = G.WTS_gascompUi; return X ? X.why() : 'No composition for this well yet'; }, get: function () { return G.WTS_gascomp ? G.WTS_gascomp.take() : null; }, done: function (n, route) { var X = G.WTS_gascompUi; if (X) X.taken(route, n); },
            not: function (g) { return g && g.note ? { label: 'Helium, hydrogen, oxygen, water', now: '', next: '', value: null, why: 'this page does not know them' } : null; } }
    };
    // the pages whose results (not only their stored fields) are given away: after a start of the app they are worked out when the menu opens (WTS_workOut in the host)
    var WORKS = { h2svent: 'h2sroe' }; ['oilgas', 'aga3', 'orifice', 'mcfshr', 'lineheat', 'flowline', 'flareghg', 'gasdeliv', 'h2sroe', 'hydrate', 'sepqc', 'proving', 'complfluids'].forEach(function (r) { WORKS[r] = r; });
    // A pipe of the simulator for a line of another page, found by the name of that line: what = 'id' | 'od' | 'wall' | 'len'. The riser at the separator has the
    // bore of the line before it and its own length; a line the simulator does not have stays, and the box of values says so.
    var OD = { 2: 2.375, 3: 3.5, 4: 4.5, 6: 6.625, 8: 8.625, 10: 10.75 };
    function simPipe(g, name, what) {
        var n = String(name || '').toLowerCase(), s = g.segs || [], up = /(well|tree|head|ssv|esd|hose).*choke/.test(n), k = /flare|pcv|knock/.test(n) ? 4 : /choke.*(heater|sep)/.test(n) ? 2 : /heater.*sep/.test(n) || /riser/.test(n) ? 3 : up ? 1 : -1, p = s[k]; if (!n) return null;
        if (!p || !OD[p.nps]) return { why: 'this pipe stays: not in the simulator' }; if (what === 'len') return /riser/.test(n) ? { why: 'this length stays' } : k === 4 ? { why: 'one line there, your lengths stay' } : up ? s[0].L + p.L : p.L; return what === 'id' ? p.ID : what === 'od' ? OD[p.nps] : (OD[p.nps] - p.ID) / 2;
    }
    function sources(route, take) {                   // take: {sim: {field: value name}, sheet: {…}, other: {label, hint, why, get, map, done}}
        var T = G.WTS_takeFrom; if (!T || !take || take === true) return;
        Object.keys(take).forEach(function (k) {
            if (!take[k]) return; var own = take[k], S = SHARED[k] || own, map = SHARED[k] ? own : own.map, get = function () { try { return S.get(); } catch (e) { return null; } };
            T.register({ id: route + '_' + k, page: own.page || S.page || WORKS[k] || null, label: S.label, hint: S.hint, to: [route], ready: function () { var g = get(); return g ? { ok: true, when: g.name || '' } : { ok: false, why: S.why || 'No result there yet' }; },
                rows: function () { var l = rowsOf(map, get() || {}), not = own.not || S.not, n = not && l.some(function (r) { return r.value != null && String(r.now) !== String(r.next); }) ? not(get()) : null; return n ? l.concat(n) : l; }, done: own.done || (S.done ? function (n) { S.done(n, route); } : undefined) });      // not: a greyed row that names what does not come along
        });
    }
    // the values another page has stored, in Field units: saved('orifice') → {op_D: '4.026', …}
    function saved(route) { try { var r = JSON.parse(G.localStorage.getItem('wts_page_' + route) || 'null'); return (r && r.f) || {}; } catch (e) { return {}; } }
    // to: {to: route, label, hint, row: a row of Take from of that page | map: {field there: '#field here' | function (F)}, why: function (F) → text, open: function after the page stands}
    function sendRow(F, s) {
        var w = s.why ? s.why(F) : '';
        if (s.row) return { label: s.label, hint: s.hint, why: w || null, run: function () { var r; if (typeof G.WTS_nav !== 'function') return; G.WTS_nav(s.to); if (s.open) s.open(); r = G.WTS_takeFrom.menu(s.to).filter(function (x) { return x.id === s.row; })[0]; if (r && !r.why) r.run(); else UI().done('Nothing was taken' + (r ? '. ' + r.why : '')); } };      // row: the same row as in "Take from" of that page, so both ways bring the same values; a value worked out with fields of that page needs the page (6.8)
        if (s.run) return { label: s.label, hint: s.hint, why: w || null, run: function () { s.run(F); } };
        return { label: s.label, hint: s.hint, why: w || null, run: function () {
            var v = {}; Object.keys(s.map).forEach(function (id) { var m = s.map[id]; v[id] = typeof m === 'function' ? m(F) : $(m.slice(1)) && $(m.slice(1)).value !== '' ? stored(m.slice(1)) : null; });
            if (typeof G.WTS_nav !== 'function') return; G.WTS_nav(s.to); if (s.open) s.open();
            UI().take({ title: 'From ' + F.title, from: F.title, rows: Object.keys(v).filter(function (id) { return $(id); }).map(function (id) { return row(id, v[id]); }).filter(something), done: s.done });
        } };
    }

    // ── the frame ────────────────────────────────────────────────────
    function mount(route, el, T) {
        if (ASIDE) { (T.live || []).forEach(function (x) { ASIDE.push(x[0]); }); return null; }
        if (!D || !el || !el.querySelectorAll || !UI() || !K() || typeof G.WTS_panes !== 'function') return null;
        var plug = el.id !== 'pgBody', F = { route: route, table: T, live: T.live || null, charts: [], all: {}, dlg: {}, lost: [], title: words($('pgTitle')) || route, form: T.form || 'A' }; css();
        var ord = order(el), given = (T.live || []).map(function (x) { return x[1]; }).concat(T.res || []), cards = list(el.querySelectorAll('.card')).filter(function (c) { return !c.closest('.rp-skip'); }), ids = list(el.querySelectorAll(CTL)).filter(function (e) { return e.id; });
        if (U() && U().applyManifest) U().applyManifest(route);      // the units of a host page are tagged now and not after the drawing: the closed folds and the first result read them
        if (T.units) units(T.units);
        var root = plug ? el : mk('div'), old = list(el.childNodes); if (!plug) root.id = 'pgk_' + route; root.classList.add('pgk'); if (!root.hasAttribute('data-help')) root.setAttribute('data-help', T.help || route); F.root = root;
        if (F.live) root.setAttribute('data-no-stale', '');        // it calculates at once: nothing on it is ever out of date
        var closed = mk('div', 'rp-skip'); off(closed);            // the old buttons: a script, a test or a recipe of the help can still press them
        var hold = mk('div'); old.forEach(function (n) { hold.appendChild(n); });
        function cardBy(t) { return cards.filter(function (c) { return titleOf(c) && begins(titleOf(c), t); })[0] || null; }
        function pick(q) { return hold.querySelector(q) || (body && body.querySelector(q)) || root.querySelector(q); }      // still in the old page, or already in the new one (form B moves the cards first)
        function find(q) { return q && q.nodeType ? q : /^[#.\[]/.test(q) ? pick(q) : cardBy(q); }
        F.res = given.map(function (id) { return hold.querySelector('#' + id); }).filter(Boolean); F.res.forEach(function (r) { r.classList.add('pgk-res'); r.setAttribute('aria-live', 'off'); });

        // top: tool row, driving values, answers
        var top = mk('div', 'wts-top'), id = 'pgk_' + route, B = T.bar, bar = null;
        if (B || T.tabs) {
            B = B || {}; sources(route, B.take); id = B.id || id; top.innerHTML = K().bar({ id: id, imp: !!B.imp, take: !!B.take, send: !!B.send, more: !!B.more, say: B.say || '' }); bar = top.firstChild;
            if (T.tabs && !B.imp && !B.say) { var gone = bar.querySelector('#' + id + '_kind'); if (gone) gone.remove(); }
            (B.tools || []).forEach(function (t) { var b = mk('button', 'wts-b' + (t.main ? ' wts-b--main' : '')); b.type = 'button'; b.id = t.id; b.textContent = t.label; if (t.brief) { b.setAttribute('data-brief', t.brief); b.setAttribute('data-long', t.label); } if (t.title) b.title = t.title; if (t.more) b.setAttribute('data-more', ''); b.addEventListener('click', function () { t.run(F, b); }); bar.insertBefore(b, bar.querySelector('.wts-sp')); });
        }
        if (T.strip) {
            var st = mk('div', 'card wts-strip', '<div class="card-title wts-vh">' + esc(T.strip.title || 'Driving values') + '</div>'); st.setAttribute('data-help', T.strip.help || 'strip'); F.stripEl = st;
            T.strip.cells.forEach(function (c) { var e = hold.querySelector('#' + c[0]), f = e && e.closest('.fg-item'); if (!f) { F.lost.push(c[0] + ' (strip)'); return; } var l = f.querySelector('label'); if (l && c[1]) l.setAttribute('data-short', c[1]); if (c[2]) e.setAttribute('data-inc', c[2]); st.appendChild(f); }); top.appendChild(st);
        }
        if (T.answers) { F.ans = mk('div', 'wts-ans rp-skip'); top.appendChild(F.ans); }

        // a group of one-line fields
        function group(ids2, n) { var g = mk('div', 'fg wts-line'); if (n) g.classList.add('pgk-cols'); ids2.forEach(function (i) { var e = pick('#' + i), f = e && e.closest('.fg-item'); if (!f) { F.lost.push(i); return; } if (T.short && T.short[i]) { var l = f.querySelector('label'); if (l) l.setAttribute('data-short', T.short[i]); } g.appendChild(f); }); return g; }
        function button(q) { var b = pick(q), r = mk('div', 'btn-row'); if (b) r.appendChild(b); return r; }
        function fold(title, inner, o) { var s = mk('section', 'wts-fold', '<button type="button" class="wts-fold-b"><span class="wts-fold-t">' + esc(title) + '</span><span class="wts-fold-v"></span></button><div class="wts-fold-p"></div>'); each(inner, function (x) { s.lastChild.appendChild(x); }); F.folds.push({ el: s, o: o || {}, api: null }); return s; }
        F.folds = [];
        function box(items, into) {                   // items of the table → one card with heads, one-line fields, buttons and folds
            var under = '';
            items.forEach(function (it) {
                under = it.fold || it.head || under; if (it.head) { var h = mk('div', 'fg-head', esc(it.head)); h.setAttribute('role', 'heading'); h.setAttribute('aria-level', '3'); if (!it.fold) into.appendChild(h); }
                var part = []; if (it.ids) part.push(group(it.ids, it.cols)); if (it.btn) part.push(button(it.btn)); if (it.el) { var x = find(it.el); if (x) part.push(x); }
                if (under) part.forEach(function (p) { p.setAttribute('data-head', under); });      // the search box names a field by it
                if (it.fold) into.appendChild(fold(it.fold, part, { key: route + '_' + (it.key || it.ids[0]), ids: it.ids, mark: it.mark, open: it.open, help: it.help })); else part.forEach(function (p) { into.appendChild(p); });
            }); return into;
        }
        function inputTable(c, it) {                  // a table of fields: compact, its blank rows out of sight behind "+ Add …"
            var t = c.querySelector('table'); if (!t) return; t.classList.add('pgk-t'); if (!it.stack && t.rows[0] && t.rows[0].cells.length <= 6) t.setAttribute('data-no-stack', ''); if (!t.closest('.pgk-scroll') && t.parentNode.tagName === 'DIV' && t.parentNode !== c) t.parentNode.classList.add('pgk-scroll'); each(t.querySelectorAll(CTL), function (i) { i.style.minWidth = ''; i.style.width = ''; if (i.type === 'text' && i.closest('td')) i.closest('td').classList.add('pgk-name'); });
            if (it.add) { var b = mk('button', 'wts-b pgk-add rp-skip', esc('+ ' + it.add)); b.type = 'button'; c.appendChild(b); F.rows.push({ t: t, b: b }); b.addEventListener('click', function () { var r = list(t.querySelectorAll('tr.wts-row-off'))[0]; if (r) { r.classList.remove('wts-row-off'); var f = r.querySelector(CTL); if (f) f.focus(); } rowsNow(true); }); }
            if (it.paste) pasteGrid(t, { what: it.what });
        }
        F.rows = [];
        function blank(r) { var c = list(r.querySelectorAll('input')).filter(function (i) { return i.type !== 'checkbox' && i.type !== 'hidden'; }); return c.length > 0 && c.every(function (i) { return shown(i) === ''; }); }
        function rowsNow(keep) { F.rows.forEach(function (x) { var l = list(x.t.querySelectorAll('tbody tr')); if (!keep) l.forEach(function (r, i) { r.classList.toggle('wts-row-off', i > 0 && blank(r) && !(D.activeElement && r.contains(D.activeElement))); }); else l.forEach(function (r) { if (!blank(r)) r.classList.remove('wts-row-off'); }); x.b.disabled = !l.some(function (r) { return r.classList.contains('wts-row-off'); }); x.b.title = x.b.disabled ? 'The table is full' : ''; }); }

        var body;
        if (F.form === 'B') {
            // several small calculators: every card stays, its fields left and its result right inside it
            body = mk('div', 'pgk-cards wts-body'); if (T.cols) body.style.setProperty('--pgk-n', T.cols);
            (T.cards ? T.cards.map(find) : cards.filter(function (c) { return !(c.parentElement && c.parentElement.closest('.card')); })).forEach(function (c) {
                if (!c) return; var r = c.querySelector('.pgk-res'), io = mk('div', 'wts-io'), a = mk('div', 'wts-in'), z = mk('div', 'wts-out'), spec = (T.card || {})[words(titleOf(c))] || {}; c.setAttribute('data-help', spec.help || T.help || route); body.appendChild(c);
                each(list(c.querySelectorAll('.btn-row')), function (b) { shut(b); }); if (!r) return; io.appendChild(a); z.appendChild(r); io.appendChild(z); c.appendChild(io);
                each(list(c.querySelectorAll('.fg')), function (g) { g.classList.add('wts-line'); a.appendChild(g); each(g.querySelectorAll(CTL), function (i) { var l = T.short && T.short[i.id] && i.closest('.fg-item').querySelector('label'); if (l) l.setAttribute('data-short', T.short[i.id]); }); });
                if (spec.left) { var bx = mk('div', 'pgk-box'); box(spec.left, bx); a.insertBefore(bx, a.firstChild); each(list(a.querySelectorAll('.fg')), function (g) { if (!g.children.length) g.remove(); }); }
                each(list(c.querySelectorAll('.pgk-keep')), function (b) { a.appendChild(b); });
            });
        } else {
            // one calculator: inputs left in one card, results right
            body = mk('div', 'wts-io'); var inn = mk('div', 'wts-in'), out = mk('div', 'wts-out'), now = null, nowTab = null, side = [], host = F.res[0] && F.res[0].closest('.card'); F.out = out; F.inn = inn; if (T.width) body.style.setProperty('--wts-in', T.width); if (T.out) body.style.setProperty('--wts-out', T.out);
            if (T.uw) root.style.setProperty('--wts-uw', T.uw + 'px');
            (T.left || []).forEach(function (it) {
                if (it.card !== undefined) { var c = cardBy(it.card); now = null; if (!c) { F.lost.push('card ' + it.card); return; } if (it.tab) c.setAttribute('data-wts-pane', it.tab); if (it.help) c.setAttribute('data-help', it.help); if (it.vh) titleOf(c).classList.add('wts-vh'); if (it.line !== false) each(c.querySelectorAll('.fg'), function (g) { g.classList.add('wts-line'); each(g.querySelectorAll(CTL), function (i) { var l = T.short && T.short[i.id] && i.closest('.fg-item') && i.closest('.fg-item').querySelector('label'); if (l) l.setAttribute('data-short', T.short[i.id]); }); }); each(c.querySelectorAll('.btn-row'), shut); if (it.note) { var txt = list(c.children).filter(function (x) { return x.tagName === 'DIV' && !x.matches('.card-title,.fg,.btn-row') && !x.querySelector(CTL + ',table'); }); if (txt.length) c.appendChild(fold(it.note, txt, { key: route + '_note' })); } if (it.cols) each(c.querySelectorAll('.fg'), function (g) { g.classList.add('pgk-cols'); }); if (it.uw) c.style.setProperty('--wts-uw', it.uw + 'px'); if (it.fw) c.style.setProperty('--wts-fw', it.fw + 'px'); inputTable(c, it); if (it.side === 'right') side.push(c); else inn.appendChild(c); return; }
                if (!now || nowTab !== (it.tab || null) || it.box) { now = mk('div', 'card pgk-box'); nowTab = it.tab || null; if (it.tab) now.setAttribute('data-wts-pane', it.tab); inn.appendChild(now); } if (it.help && !it.fold) now.setAttribute('data-help', it.help);
                box([it], now);
            });
            side.forEach(function (c) { out.appendChild(c); });      // a card of fields that has more room beside the results
            F.say = {}; (T.tabs || [{ id: '' }]).forEach(function (t) { var s = mk('div', 'pgk-say rp-skip'); s.setAttribute('data-no-persist', ''); if (t.id) s.setAttribute('data-wts-pane', t.id); F.say[t.id] = s; out.appendChild(s); });
            F.res.forEach(function (r) { if (T.right) r.classList.add('pgk-flex'); else if (T.columns !== false) r.classList.add('wts-out--col'); out.appendChild(r); });
            body.appendChild(inn); body.appendChild(out);
            if (host) { titleOf(host).classList.add('wts-vh'); host.classList.add('pgk-bare', 'wts-body'); each(list(host.querySelectorAll('.btn-row')), function (b) { if (!b.closest('.wts-io')) shut(b); }); each(list(host.querySelectorAll('.fg')), function (g) { if (!g.children.length) g.remove(); }); host.remove(); host.appendChild(body); body = host; } else body.classList.add('wts-body');
        }
        function shut(b) { var keep = (T.keep || []).filter(function (q) { return b.querySelector(q); }); if (keep.length) { var r = mk('div', 'btn-row pgk-keep'); keep.forEach(function (q) { r.appendChild(b.querySelector(q)); }); b.parentNode.insertBefore(r, b); } closed.appendChild(b); }

        // what stands behind a row of a menu: a part of the page in a box over it (its fields go on being saved)
        Object.keys(T.dialogs || {}).forEach(function (k) { var o = T.dialogs[k], x = hold.querySelector(o.from); if (!x) return; F.dlg[k] = dialog(x, o.title); F.dlg[k].el.firstChild.setAttribute('data-help', o.help || T.help || route); root.appendChild(F.dlg[k].el); });
        // the rest of the old page: buttons out of sight, cards without fields after the results, and no field is ever lost
        each(list(hold.querySelectorAll('.btn-row')), shut);
        (T.hide || []).forEach(function (q) { var x = find(q); if (x) closed.appendChild(x); });
        (T.fold || []).forEach(function (f) { var x = find(f[1] || f[0]); if (x) { if (titleOf(x)) titleOf(x).classList.add('wts-vh'); (F.out || body).appendChild(fold(f[0], [x], { key: route + '_x' })); } });
        cards.forEach(function (c) { if (!hold.contains(c) || (c.parentElement && c.parentElement.closest('.card'))) return; var f = c.querySelector(CTL); if (f || !words(c).replace(words(titleOf(c)), '').trim()) return; (F.out || body).appendChild(c); });
        ids.forEach(function (e) { if (!hold.contains(e)) return; var p = e.closest('.fg-item') || e, g = body.querySelector('.pgk-rest') || (F.inn || body).appendChild(mk('div', 'card pgk-rest')); F.lost.push(e.id); g.appendChild(p); });
        if (F.lost.length && typeof console !== 'undefined') console.warn('[pageKit] ' + route + ': not named in the table: ' + F.lost.join(', '));
        each(list(hold.childNodes), function (n) { closed.appendChild(n); });
        root.innerHTML = ''; if (top.childNodes.length) root.appendChild(top); root.appendChild(body); each(Object.keys(F.dlg), function (k) { root.appendChild(F.dlg[k].el); }); root.appendChild(closed); if (!plug) el.appendChild(root);
        if (ord.length && (F.form !== 'B' || T.card)) (G.WTS_rpOrder = G.WTS_rpOrder || {})[route] = ord;

        each(root.querySelectorAll('.wts-line>.fg-item>select'), function (x) { if (list(x.options).some(function (o) { return words(o).length > 20; })) x.parentNode.classList.add('pgk-long'); });      // a list with long texts gets more of the line

        // a hint that is longer than its field ("blank = 5 psi, assumed") says the value only ("5 psi"), the whole sentence is the tooltip
        each(root.querySelectorAll('.wts-line input[placeholder]'), function (i) { var p = i.placeholder; if (p.length <= 12) return; if (!i.title) i.title = p; p = p.replace(/^(blank|empty)\s*[=:]\s*/i, '').split(/[,;(]/)[0].trim(); if (p && p.length < i.placeholder.length) i.placeholder = p; });

        // connect
        CUR = F;
        if (T.tabs) F.panes = G.WTS_panes(root, { key: route, host: bar, label: T.tabsLabel || F.title + ' views', start: T.start || T.tabs[0].id, tabs: T.tabs.map(function (t) { return { id: t.id, label: t.label, title: t.title || '', help: t.help || t.id, when: t.when, why: t.why }; }), onOpen: function (t) { later(F); if (T.onTab) T.onTab(t, F); } });
        if (F.stripEl) { F.strip = UI().strip(F.stripEl, { keys: T.strip.keys || [] }); }
        F.folds.forEach(function (f) { if (f.o.help) f.el.setAttribute('data-help', f.o.help); f.api = UI().fold(f.el, { key: f.o.key, ids: f.o.ids, open: f.o.open }); });
        if (bar && T.bar) K().menus(id, { imp: function () { return T.bar.imp(F); }, take: function () { var l = G.WTS_takeFrom ? G.WTS_takeFrom.menu(route) : []; return T.bar.takeFor ? T.bar.takeFor(l, F) : l; }, send: function () { return (typeof T.bar.send === 'function' ? T.bar.send(F) : T.bar.send).map(function (s) { return s.map || s.run || s.row ? sendRow(F, s) : s; }); }, more: function () { return T.bar.more(F); } });
        F.sides = function () { return F.form === 'B' ? list(body.querySelectorAll('.card>.wts-io')) : [body.classList.contains('wts-io') ? body : body.querySelector('.wts-io')]; };
        F.val = function (t, b) { var r = null; F.res.some(function (x) { return list(x.querySelectorAll('.rrow')).some(function (y) { var h = b && y.closest('.rbox'); if ((b && !(h && titleOf(h) && begins(titleOf(h), b))) || !begins(y.querySelector('.rl'), t)) return false; r = y.querySelector('.rv'); return true; }); }); return r ? words(r) : '—'; };
        F.tab = function (t) { if (F.panes) F.panes.open(t); }; F.open = function (k) { if (F.dlg[k]) F.dlg[k].open(); };
        if (F.form !== 'B' && !T.answers && T.now !== false && F.res.length) {      // see now()
            var nw = mk('button', 'pgk-now rp-skip', '<span></span><b></b><i></i>'); nw.type = 'button'; nw.hidden = true; nw.setAttribute('data-rp-nosnap', ''); root.insertBefore(nw, body); F.nowEl = nw;
            nw.addEventListener('click', function () { var x = F.res.filter(function (r) { return r.getClientRects().length && r.firstElementChild; })[0]; if (x && x.scrollIntoView) x.scrollIntoView({ block: 'start' }); });
        }
        // clear: empties fields for another case, with the exact way back; an emptied page asks for its values and shows no error
        F.clear = function (ids, said) {
            var was = K().vals(ids), none = {}; ids.forEach(function (i) { if ($(i)) none[i] = ''; }); K().put(none); emptied(F); UI().done(said, { undo: function () { K().put(was); } });
        };
        F.run = function (only) { runNow(F, only); }; F.after = function () { dress(F, true); }; F.rowsNow = rowsNow;
        keys(F, rowsNow);
        if (G.MutationObserver) { F.mo = new G.MutationObserver(function () { dress(F); }); F.res.forEach(function (r) { F.mo.observe(r, { childList: true }); }); }
        K().live(root, function () { fit(F); });
        rowsNow(); if (!F.live) dress(F);
        return F;
    }

    // ── a part of the page in a box over it ──────────────────────────
    function dialog(x, title) {
        var ov = mk('div', 'wts-take-ov pgk-dlg rp-skip', '<div class="wts-take" role="dialog" aria-modal="true"><h3 class="wts-take-h">' + esc(title) + '</h3><div></div><div class="wts-take-f"><button type="button" class="wts-b">Close</button></div></div>'), b = ov.firstChild, back = null; ov.hidden = true; ov.setAttribute('data-rp-nosnap', ''); b.setAttribute('aria-label', title);
        b.children[1].appendChild(x); each(x.querySelectorAll('.card-title'), function (t) { t.classList.add('wts-vh'); });
        function close() { if (ov.hidden) return; ov.hidden = true; if (back && back.isConnected !== false && back.focus) back.focus({ preventScroll: true }); }
        function open() { back = D.activeElement; ov.hidden = false; var f = b.querySelector(CTL + ',button'); if (f) f.focus({ preventScroll: true }); }
        b.lastChild.firstChild.addEventListener('click', close); ov.addEventListener('pointerdown', function (e) { if (e.target === ov) close(); });
        ov.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; } if (e.key !== 'Tab') return;
            var a = list(b.querySelectorAll(CTL + ',button')).filter(function (y) { return !y.disabled && y.getClientRects().length && y.tabIndex >= 0; }), n = a.indexOf(D.activeElement); if (a.length && n === (e.shiftKey ? 0 : a.length - 1)) { e.preventDefault(); a[e.shiftKey ? a.length - 1 : 0].focus(); }
        });
        return { el: ov, open: open, close: close };
    }

    // ── fields: one calculation per finished entry ───────────────────
    function keys(F, rowsNow) {
        var root = F.root, T = F.table;
        root.addEventListener('input', function (e) { if (num(e.target) && (person(e) || typeof e.inputType === 'string')) F.typing = true; });
        root.addEventListener('change', function (e) {             // a value that cannot be: the one before comes back and the reason stands at the field
            var t = e.target; F.typing = false; if (!num(t) || !t.id || !person(e) || t.closest('.rp-skip')) return;
            var w = why(t, typeof T.rules === 'function' ? T.rules(t) : (T.rules || {})[t.id]); if (!w) return; e.stopImmediatePropagation(); UI().refuse(t, w);
        });
        K().entry(root, {}, function () {});
        root.addEventListener('change', function (e) {
            var t = e.target; if (!t || !t.matches || !t.matches(CTL) || t.closest('.rp-skip') || (!t.id && !F.live)) return;
            F.last = t; F.byHand = person(e); rowsNow(true); marks(F); if (F.live && !FIRST) { var c = F.form === 'B' && person(e) ? t.closest('.card') : null; wait(F, c); } else if (!F.live) dress(F);
        });
        root.addEventListener('click', function (e) {              // a line of an error list leads to its field
            var l = e.target && e.target.closest ? e.target.closest('.val-error') && (e.target.closest('.val-error li') || e.target.closest('.val-error')) : null; if (!l || !l.classList.contains('is-go')) return; var f = meant(F, l); if (f) G.WTS_panes.reveal(f, { focus: true, ring: true });
        });
    }
    // the lines of the errors, one per entry that is not right. A line with data-f (host, _errLines) goes its own way
    function errors(F) { var l = []; each(F.root.querySelectorAll('.val-error'), function (x) { if (x.closest('[data-f],.rp-skip')) return; var li = x.querySelectorAll('li'); if (li.length) l = l.concat(list(li)); else l.push(x); }); return l; }
    // which field a line means: the red ones in their order; else the field just edited when the line names it, one that it names, or simply the one just edited
    function meant(F, l) {
        var scope = F.form === 'B' && l.closest('.card') || F.root, red = list(scope.querySelectorAll('.input-err')), same = list(l.parentNode.children).filter(function (x) { return l.tagName === 'LI' || x.matches('.val-error'); }), t = words(l).toLowerCase(), last = F.last && F.last.isConnected !== false && scope.contains(F.last) ? F.last : null, said;
        if (red.length) return red[Math.max(0, Math.min(same.indexOf(l), red.length - 1))];
        said = list(scope.querySelectorAll(CTL)).filter(function (e) { if (!e.id || e.closest('.rp-skip,.wts-pane-off:not([data-wts-pane])')) return false; var n = nameOf(e).replace(/\s*\(.*$/, '').toLowerCase(); return n.length > 3 && t.indexOf(n) >= 0; });
        return last && said.indexOf(last) >= 0 ? last : said.filter(function (e) { return !(parseFloat(shown(e)) > 0); })[0] || said[0] || last;
    }
    // a phone: the lines stand far below the fields, so after an entry the first one is said at the field it means as well
    function tell(F) {
        if (!F.byHand) return; F.byHand = false; var l = errors(F)[0], u = U(), b = l && l.closest('.val-error'); if (!b || !u || !u.entryNote || !b.getClientRects || !b.getClientRects().length || b.getBoundingClientRect().top <= G.innerHeight) return;
        var f = meant(F, l); if (f && shown(f) !== '') u.entryNote(f, words(l));
    }
    function wait(F, card) { var ms = F.table.wait; if (!ms) { runNow(F, card); return; } clearTimeout(F.t); F.t = setTimeout(function () { if (F === CUR) runNow(F, card); }, ms); }
    function runNow(F, card) {
        if (!F.live) return; F.typing = false;
        F.live.forEach(function (x) { var r = $(x[1]); if (!r || (card && !card.contains(r)) || typeof G[x[0]] !== 'function') return; try { canon(function () { G[x[0]](); }); } catch (e) { if (typeof console !== 'undefined') console.warn('[pageKit] ' + x[0], e); } });
        dress(F, true);
    }
    // the page as it opens: the saved values are back. Nothing is written, and the page does not count as calculated (Quick Report, job list)
    function firstRun(F) {
        FIRST = true; try { runNow(F); } finally { FIRST = false; } emptied(F);
    }
    function emptied(F) {
        var blankField = list(F.root.querySelectorAll('input[type=number].input-err')).some(function (e) { return shown(e) === ''; }); if (!blankField) return;
        F.res.forEach(function (r) { if (r.querySelector('.val-error')) r.innerHTML = '<div class="pgk-wait rp-skip">The result stands here as soon as the fields at the left are filled in.</div>'; }); each(F.root.querySelectorAll('.input-err'), function (e) { e.classList.remove('input-err'); });
    }

    // ── results: which tab, which order, verdicts first, notes folded, long tables short ──
    var MARK = /^(✓|✔|✗|✘|⚠)/, NOTE = /^(rationale|notes?|assumptions|basis)\b/i;
    function dress(F, force) {
        if (F.busy) return; var T = F.table, key = F.res.map(function (r) { return r.firstElementChild; }), same = F.key && key.every(function (k, i) { return k === F.key[i]; }); if (same && !force) return; F.busy = true;
        try {
            F.res.forEach(function (r) {
                each(list(r.children), function (c) { if (c.matches('.cols-2')) { c.classList.add('pgk-flat'); if (T.right) while (c.firstChild) r.insertBefore(c.firstChild, c); } });
                each(r.querySelectorAll('.rbox,.info-bar,.cols-2'), function (c) { if (c.style && c.style.marginTop) c.style.marginTop = ''; });
                each(r.querySelectorAll('.export-bar'), function (c) { off(c); c.classList.add('rp-skip'); });
                each(list(r.querySelectorAll('table')), function (t) { var p = t.parentNode; if (p.classList.contains('pgk-scroll')) return; if (p.tagName === 'DIV' && /auto/.test((p.style && (p.style.overflowX || p.style.overflow)) || '') && p.children.length === 1) { p.classList.add('pgk-scroll'); return; } var w = mk('div', 'pgk-scroll'); p.insertBefore(w, t); w.appendChild(t); });
                each(list(r.querySelectorAll('div,p')), function (d) {      // "Notes …": folded, its text stays in the report; a warning in it keeps it open
                    var h = d.firstElementChild; if (!h || h.tagName !== 'B' || !NOTE.test(words(h)) || d.closest('.wts-fold,.rp-skip') || d.querySelector('div,table')) return;
                    if (/⚠/.test(d.textContent)) return; var s = mk('section', 'wts-fold', '<button type="button" class="wts-fold-b"><span class="wts-fold-t">Method and limits</span><span class="wts-fold-v"></span></button><div class="wts-fold-p"></div>'); d.parentNode.insertBefore(s, d); s.lastChild.appendChild(d); UI().fold(s, { key: 'pgk_method' });
                });
                if (F.form === 'B') { var ct = r.closest('.card'), rt = r.querySelector('.rbox-title'); ct = ct && titleOf(ct); if (ct && rt && (begins(ct, words(rt)) || words(ct).toLowerCase().indexOf(words(rt).toLowerCase()) >= 0)) rt.classList.add('wts-vh'); }      // the card says it already
                each(r.querySelectorAll('.rrow'), function (y) { var v = y.querySelector('.rv'), l = y.querySelector('.rl'); if (v) v.classList.toggle('pgk-n', words(v).length <= 22);
                    if (l && (T.echo || []).some(function (x) { return begins(l, x); })) off(y); });      // a row that only repeats an input: out of sight, in the report
                place(F, r); (T.give || []).forEach(function (g) { if (!g.res || r.id === g.res) give(F, r, g); });
            });
            says(F); (T.tables || []).forEach(function (t) { columns(F, t); });
            if (F.panes) F.panes.refresh(); errors(F).forEach(function (l) { l.classList.toggle('is-go', !!meant(F, l)); });
            if (T.after) T.after(F); if (F.ans) answers(F); marks(F); now(F); fit(F); tell(F);
        } finally { F.busy = false; F.key = F.res.map(function (r) { return r.firstElementChild; }); }
    }
    function place(F, r) {                            // right: {tab or '*': [title | {box, wide, tab2}]}: the order of the list is the order on the screen, not in the report
        var R = F.table.right; if (!R) return; var first = F.table.tabs ? F.table.tabs[0].id : '';
        each(r.children, function (b) {
            if (b.matches('.val-error,.pgk-wait')) return; var t = titleOf(b) || b, tabs = [], n = 90, wide = !b.matches('.rbox');
            Object.keys(R).forEach(function (k) { R[k].forEach(function (x, i) { var o = typeof x === 'string' ? { box: x } : x; if (/^[#.]/.test(o.box) ? !b.matches(o.box) : !begins(t, o.box)) return; if (k !== '*') tabs.push(k); n = i + 1; wide = !!o.wide; }); });
            if (F.table.tabs && !(b.matches('.wts-pane-off') && !b.hasAttribute('data-wts-pane'))) b.setAttribute('data-wts-pane', tabs.join(' ') || first); if (b.style && b.style.setProperty) b.style.setProperty('--pgk-o', n); b.classList.toggle('pgk-wide', wide);
        });
    }
    function says(F) {                                // ✗ and ⚠ first and open, "n checks passed ▸" as a fold. The lines of the result keep their place, closed, for the report
        var by = {}, B = F.form === 'B'; F.count = { bad: 0, warn: 0, ok: 0 }; F.saysBy = by;
        var more = F.table.checks && !F.res.some(function (r) { return r.querySelector('.val-error'); }) ? F.table.checks(F) || [] : []; more.forEach(function (x) { var k = x.tab || (F.table.tabs ? F.table.tabs[0].id : B ? x.res : ''); F.count[x.st]++; (by[k] = by[k] || []).push({ st: x.st, h: { ok: '✓ ', warn: '⚠ ', bad: '✗ ' }[x.st] + esc(x.text), c: 'var(--' + { ok: 'green', warn: 'yellow', bad: 'red' }[x.st] + ')' }); });      // check lines the page has only as numbers
        F.res.forEach(function (r) {
            each(list(r.querySelectorAll('div,p')), function (d) {
                if (d.closest('.rrow,.wts-fold,.rp-skip,.val-error,table,.kpi,.chart-wrap') || d.querySelector('div,table,' + CTL + ',canvas,svg') || d.matches('.rbox-title,.rbox')) return; var t = words(d), m = MARK.exec(t), c = String((d.style && d.style.color) || ''), loose = d.parentNode === r && /--(yellow|red)/.test(c); if (!t || t.length > 700 || (!m && !loose)) return;
                var st = m ? { '✓': 'ok', '✔': 'ok', '⚠': 'warn' }[m[1]] || 'bad' : /red/.test(c) ? 'bad' : 'warn', p = d.closest('[data-wts-pane]'), k = B ? r.id : d.__tab || (p && F.root.contains(p) ? p.getAttribute('data-wts-pane').split(/\s+/)[0] : F.table.tabs ? F.table.tabs[0].id : ''); d.__tab = k; d.removeAttribute('data-wts-pane'); F.count[st]++; (by[k] = by[k] || []).push({ st: st, h: d.innerHTML, c: c }); off(d);
            });
        });
        F.res.forEach(function (r) { each(r.querySelectorAll('.rbox'), function (b) { b.classList.toggle('pgk-void', b.children.length > 1 && list(b.children).every(function (x) { return x.matches('.rbox-title') || (x.matches('.wts-pane-off') && !x.hasAttribute('data-wts-pane')); })); }); });      // 6.8: a box whose lines all moved to the top is no empty box on the page; the report still has it
        if (B) F.res.forEach(function (r) { var s = r.__say; if (s && s.parentNode !== r.parentNode) s = null; if (!s && by[r.id]) { s = r.__say = mk('div', 'pgk-say rp-skip'); s.setAttribute('data-no-persist', ''); r.parentNode.insertBefore(s, r); } if (s) lines(s, by[r.id] || []); });      // its own element: what the page itself wrote before the result stays
        else Object.keys(F.say).forEach(function (k) { lines(F.say[k], by[k] || []); if (F.panes) { var l = by[k] || [], w = l.some(function (x) { return x.st === 'bad'; }) ? 'bad' : l.some(function (x) { return x.st === 'warn'; }) ? 'warn' : null; F.panes.mark(k, w); } });
        if (F.panes) each(F.root.querySelectorAll('.input-err'), function (e) { var p = e.closest('[data-wts-pane]'); if (p && F.root.contains(p)) p.getAttribute('data-wts-pane').split(/\s+/).forEach(function (t) { F.panes.mark(t, 'bad', 'an entry is not right'); }); });      // the tab of a field that is not right says so
    }
    function lines(s, l) {
        var ok = l.filter(function (x) { return x.st === 'ok'; }), look = l.filter(function (x) { return x.st === 'bad'; }).concat(l.filter(function (x) { return x.st === 'warn'; })), one = function (x) { return '<div class="pgk-l"' + (x.c ? ' style="color:' + esc(x.c) + '"' : '') + '>' + x.h + '</div>'; }, h = look.map(one).join('') + (ok.length ? '<section class="wts-fold"><button type="button" class="wts-fold-b"><span class="wts-fold-t"></span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' + ok.map(one).join('') + '</div></section>' : '');
        if (s.__h === h) return; s.__h = h; s.innerHTML = h; var f = s.querySelector('.wts-fold'); if (f) { f.querySelector('.wts-fold-t').textContent = ok.length === 1 ? '✓ 1 check passed' : '✓ ' + ok.length + ' checks passed'; UI().fold(f, { key: 'pgk_checks' }); }
    }
    function columns(F, t) {                          // {box, cols: [columns that stand at first], tall}
        var b = null; F.res.some(function (r) { b = list(r.querySelectorAll('.rbox')).filter(function (x) { return titleOf(x) && begins(titleOf(x), t.box); })[0] || null; return !!b; }); var tb = b && b.querySelector('table'); if (!tb) return;
        if (t.cols) {
            var n = tb.rows[0] ? tb.rows[0].cells.length : 0, all = !!F.all[t.box], btn = b.querySelector('.pgk-col'); if (!btn) { btn = mk('button', 'wts-b pgk-col rp-skip'); btn.type = 'button'; btn.setAttribute('data-rp-nosnap', ''); titleOf(b).appendChild(btn); btn.addEventListener('click', function () { F.all[t.box] = !F.all[t.box]; columns(F, t); fit(F); }); }
            btn.textContent = 'All ' + n + ' columns'; btn.setAttribute('aria-pressed', all ? 'true' : 'false'); each(tb.rows, function (r) { each(r.cells, function (c, i) { c.classList.toggle('pgk-x', !all && t.cols.indexOf(i) < 0); }); });
        }
        if (t.tall) tb.parentNode.__tall = true;
    }
    function give(F, r, g) {                          // small buttons behind a result row hand its value to a field of the page
        each(r.querySelectorAll('.rrow'), function (y) {
            if (!begins(y.querySelector('.rl'), g.row) || y.querySelector('.pgk-give')) return; var s = mk('span', 'pgk-give rp-skip');
            g.items.forEach(function (i) { var b = mk('button', 'wts-b', esc(i.label)); b.type = 'button'; b.title = i.title; b.setAttribute('aria-label', i.title); b.setAttribute('data-rp-nosnap', ''); b.addEventListener('click', function () { var v = i.value(r.id); if (v == null || !isFinite(v)) return; var o = {}; o[i.id] = String(Number((+v).toPrecision(7))); K().change(i.said || i.title, o, 'The value stands there already'); if (i.then) i.then(); }); s.appendChild(b); }); y.classList.add('has-give'); y.appendChild(s);
        });
    }
    // now: name of a result row (beginning of its label), or function (F) → [name, value]; without it the first row of the results. An entry that is not right is said here too.
    function now(F) {
        var e = F.nowEl; if (!e) return; var q = F.table.now, r = null, bad = 0, all = [];
        F.res.forEach(function (x) { var l = x.querySelector('.val-error'); if (l && !l.closest('.wts-pane-off')) bad += Math.max(1, l.querySelectorAll('li').length); all = all.concat(list(x.querySelectorAll('.rrow')).filter(function (y) { return y.querySelector('.rl') && words(y.querySelector('.rv')); })); });
        if (bad) r = ['', bad === 1 ? '✗ 1 entry is not right' : '✗ ' + bad + ' entries are not right'];
        else if (typeof q === 'function') { try { r = q(F); } catch (x) { r = null; } }
        else { var y = all.filter(function (z) { return q ? begins(z.querySelector('.rl'), q) : !z.classList.contains('wts-pane-off'); })[0]; if (y) r = [words(y.querySelector('.rl')), words(y.querySelector('.rv'))]; }
        e.hidden = !r || !r[1]; if (e.hidden) return; var c = F.count || {}; e.children[0].textContent = r[0]; e.children[1].textContent = r[1]; e.children[2].textContent = (c.bad ? '✗ ' : c.warn ? '⚠ ' : '') + '↓'; e.classList.toggle('is-bad', !!bad || !!c.bad); e.classList.toggle('is-warn', !c.bad && !!c.warn);
        e.setAttribute('aria-label', (r[0] ? r[0] + ' ' : '') + r[1] + (c.bad || c.warn ? ', ' + ((c.bad || 0) + (c.warn || 0)) + ' to look at' : '') + ': go to the results');
    }
    function answers(F) {                             // answers: [[name, row of the result, {box, open, st}], …] or a function
        var A = F.table.answers, l = typeof A === 'function' ? A(F) : A.map(function (a) { var o = a[2] || {}, v = F.val(a[1], o.box); return { label: a[0], value: v, st: v !== '—' && o.st ? o.st(v, F) : null, open: o.open, title: o.title }; }); l.forEach(function (a) { if (!a.title) a.title = a.label; }); UI().answers(F.ans, l, function (t, b) { if (t) F.tab(t); shine(F, b, t); });
    }
    // a press on a tile shows where its number stands: the line of the results comes into view and is lit for a moment (the same name, else the same number)
    var LIT = 0;
    function shine(F, b, t) {
        var v = words(b.lastChild), n = words(b.firstChild).toLowerCase(), x0 = figure(v), best = null, top = 0, dp = (/\d\.(\d+)/.exec(v) || ['', ''])[1].length, long = v.replace(/\D/g, '').length > 2, at = b.__at; if (!v || v === '—') return;
        if (at) best = typeof at === 'function' ? at() : at.nodeType ? at : F.root.querySelector(at);      // the page says where
        else F.res.forEach(function (r) { each(r.querySelectorAll('.rrow,td'), function (e) {
            if (e.closest('.wts-row-off')) return; var row = e.matches('.rrow'), z = words(row ? e.querySelector('.rv') : e), l = words(row ? e.querySelector('.rl') : (e.parentNode.cells || [e])[0]).toLowerCase(), p = e.closest('[data-wts-pane]'); if (!z) return;
            var y = figure(z), named = !!l && (l.indexOf(n) === 0 || n.indexOf(l) === 0), s = z === v ? 4 : x0 !== null && y !== null && (long || named) && Number(y.toFixed(dp)) === x0 ? 2 : v.length > 3 && z.toLowerCase().indexOf(v.toLowerCase()) >= 0 ? 1 : 0; if (!s) return; if (named) s += 3; else if (l && l.indexOf(n.split(' ')[0]) >= 0) s += 1; if (t && p && p.getAttribute('data-wts-pane') === t) s += 2; if (s > top) { top = s; best = e; } }); });
        each(F.root.querySelectorAll('.is-lit'), function (e) { e.classList.remove('is-lit'); }); if (!best) return;
        G.WTS_panes.reveal(best); best.classList.add('is-lit'); if (LIT) clearTimeout(LIT); LIT = setTimeout(function () { LIT = 0; best.classList.remove('is-lit'); }, 2200);
    }
    function figure(s) { var m = /-?\d[\d,]*(?:\.\d+)?/.exec(String(s)); return m ? parseFloat(m[0].replace(/,/g, '')) : null; }
    // gate: [{card, on: function () → does it count now, why}]: fields that count for nothing in the open case are pale and say why; they can still be edited
    function gates(F) { (F.table.gate || []).forEach(function (g) {
        if (g.ids) { var ok = !!g.on(F); g.ids.forEach(function (i) { var e = $(i), f = e && e.closest('.fg-item'); if (!f) return; f.classList.toggle('pgk-dim', !ok); if (ok) f.removeAttribute('title'); else f.title = g.why; });
            var z = $(g.ids[g.ids.length - 1]), p = z && z.closest('.fg-item'), y = p && p.querySelector('.pgk-dimwhy'); if (!p) return; if (!y && !ok) { y = mk('span', 'pgk-dimwhy rp-skip'); y.setAttribute('data-rp-nosnap', ''); p.appendChild(y); } if (y) y.textContent = ok ? '' : g.why; return; }      // a finger has no hover: the reason stands under the last of these fields
        var c = list(F.root.querySelectorAll('.card')).filter(function (x) { return titleOf(x) && begins(titleOf(x), g.card); })[0]; if (!c) return; var on = !!g.on(F), n = c.querySelector('.pgk-why'); c.classList.toggle('pgk-pale', !on); if (!n) { n = mk('div', 'pgk-why rp-skip'); titleOf(c).insertAdjacentElement('afterend', n); } n.textContent = on ? '' : g.why; }); }
    function marks(F) { gates(F); F.folds.forEach(function (f) { if (f.o.mark) f.el.classList.toggle('is-marked', f.o.mark.some(function (i) { var e = $(i); return e && shown(e) !== ''; })); if (f.api) f.api.sum(); }); }

    // ── size: charts take the height that is left ────────────────────
    function visible(e) { return e.offsetHeight > 0 && !e.closest('.wts-pane-off'); }
    // what does not fit even with the charts at their smallest slides in the column of the results; the fields stay where they are
    function fit(F) { var o = F.out; if (o && o.classList) { o.classList.remove('is-slide'); o.style.maxHeight = ''; } fitCharts(F); if (!o || !o.offsetHeight || !F.inn) return; var room = UI().room(), stack = F.inn.getBoundingClientRect().bottom <= o.getBoundingClientRect().top + 1, h = o.offsetHeight; F.slides = !stack && h > room + 3 && room >= 300; if (F.slides) { o.style.maxHeight = room + 'px'; o.classList.add('is-slide'); } }
    function fitCharts(F) {
        F.charts = F.charts.filter(function (c) { return c.cv.isConnected !== false; }); var out = F.out; if (!out || !out.offsetHeight) return;
        var c = F.charts.filter(function (x) { return visible(x.cv); }), i = F.inn, stack = i && i.getBoundingClientRect().bottom <= out.getBoundingClientRect().top + 1, room = UI().room() - (stack ? i.offsetHeight + 10 : 0), tall = list(out.querySelectorAll('.pgk-scroll')).filter(function (x) { return x.__tall && visible(x); });
        tall.forEach(function (x) { x.style.maxHeight = ''; x.style.maxHeight = Math.max(170, room - (out.offsetHeight - x.offsetHeight)) + 'px'; });
        if (!c.length) return; var min = F.table.chartMin || 170, max = F.table.chartMax || 460; if (stack) { min = 230; max = Math.min(max, 320); }
        // the greatest height with which the results still fit (or are no longer than with the smallest charts): charts beside a long box take its height, two in one column share what is left
        var set = function (h) { c.forEach(function (x) { x.cv.style.height = h + 'px'; }); return out.offsetHeight; }, lim = Math.max(room, set(min)), lo = min, hi = max, m; if (set(hi) <= lim + 1) lo = hi; else while (hi - lo > 4) { m = (lo + hi) >> 1; if (set(m) <= lim + 1) lo = m; else hi = m; } c.forEach(function (x) { size(x, lo); });
        F.sizes = F.sizes || {}; c.forEach(function (x) { F.sizes[x.cv.id] = x.cv.offsetHeight; });      // charts side by side: the whole of what is left is for each
    }
    function size(x, h) { K().chart(x.cv, Math.round(h), x.draw); }
    function chart(cv, draw) {
        var F = CUR && cv && CUR.root.contains(cv) && CUR.root.isConnected !== false ? CUR : null; if (!F || !K()) { draw(cv); return; }
        F.charts = F.charts.filter(function (c) { return c.cv !== cv && c.cv.isConnected !== false && c.cv.id !== cv.id; }); var x = { cv: cv, draw: draw }; F.charts.push(x); size(x, (F.sizes = F.sizes || {})[cv.id] || 240);
    }
    function later(F) { if (F.res && F.charts) fit(F); }

    // ── fields that store another unit ───────────────────────────────
    function units(map) { var u = U(); if (!u || !u.tagInput) return; Object.keys(map).forEach(function (id) { u.tagInput(id, map[id][0], { stored: map[id][1] }); }); }

    // ── a block of cells from a spreadsheet ──────────────────────────
    function cells(text) {
        var l = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter(function (x) { return x.trim() !== ''; }), sep = l.some(function (x) { return x.indexOf('\t') >= 0; }) ? '\t' : l.some(function (x) { return x.indexOf(';') >= 0; }) ? ';' : null;
        return l.map(function (x) { return (sep ? x.split(sep) : /^[\s\d.,+\-eE%]+$/.test(x) ? x.trim().split(/\s+/) : [x]).map(function (c) { return c.trim().replace(/^"(.*)"$/, '$1'); }); });
    }
    function number(s) { var f = G.WTS_numFormat, dc = !!(f && f.decimalComma && f.decimalComma()); return f && f.parse ? f.parse(s, dc) : /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s) ? parseFloat(s) : NaN; }
    function pasteGrid(table, o) {
        if (!table || table.__wtsPaste || !table.addEventListener) return; table.__wtsPaste = true; o = o || {};
        table.addEventListener('paste', function (e) { var d = e.clipboardData, t = d ? d.getData('text') : ''; if (!e.target.matches || !e.target.matches(CTL) || !/[\t\n;]/.test(String(t).trim())) return; e.preventDefault(); e.stopPropagation(); paste(table, e.target, t, o); });
        table.addEventListener('keydown', function (e) {           // Enter goes down the column, as in a spreadsheet; along: to the next value of the row, then to the next row, as in the Test Data Sheet
            if (e.key === 'Enter' && o.along && num(e.target)) {
                var I = list(table.querySelectorAll('tbody tr:not(.wts-row-off) input')).filter(function (i) { return !i.disabled && !i.readOnly && i.type !== 'hidden'; }), nx = I[I.indexOf(e.target) + 1] || (typeof o.along === 'string' && $(o.along)); if (!nx) return;
                e.preventDefault(); e.stopPropagation(); nx.focus(); if (nx.select && nx.tagName === 'INPUT') nx.select(); return;
            }
            if (e.key !== 'Enter' || !num(e.target) || !o.down) return; var td = e.target.closest('td'), r = td && td.parentNode.nextElementSibling, n = r && !r.classList.contains('wts-row-off') && r.cells[td.cellIndex] && r.cells[td.cellIndex].querySelector('input'); if (!n) return; e.preventDefault(); e.stopPropagation(); n.focus(); if (n.select) n.select();
        });
    }
    function paste(table, at, text, o) {
        var B = cells(text), u = U(), usable = function (r) { return list(r.querySelectorAll(CTL)).filter(function (i) { return !i.disabled && !i.readOnly && i.type !== 'hidden' && !i.closest('.rp-skip,[hidden]'); }); }, R = list(table.querySelectorAll('tbody tr')).filter(function (r) { return usable(r).length; }); if (!R.length) R = list(table.rows).filter(function (r) { return usable(r).length; });
        var r0 = R.indexOf(at.closest('tr')), c0 = usable(R[r0]).indexOf(at), was = [], bad = [], rows = 0, over = 0, wide = 0, head = false;
        if (B.length > 1 && B[0].every(function (x, k) { var i = usable(R[r0])[c0 + k]; return !i || !num(i) || !isFinite(number(x)); }) && B[0].some(function (x, k) { return num(usable(R[r0])[c0 + k]); }) && B[0].some(function (x) { return x !== ''; })) { B.shift(); head = true; }      // its heading row
        B.forEach(function (l, j) {
            var r = R[r0 + j]; if (!r) { over++; return; } r.classList.remove('wts-row-off'); var I = usable(r); rows++; wide = Math.max(wide, l.length - (I.length - c0));
            l.forEach(function (x, k) {
                var i = I[c0 + k]; if (!i) return; var b = { el: i, v: i.type === 'checkbox' ? i.checked : num(i) && u ? u.entryNow(i) : { v: i.value } };
                if (i.tagName === 'SELECT') { var p = list(i.options).filter(function (q) { return q.value.toLowerCase() === x.toLowerCase() || words(q).toLowerCase() === x.toLowerCase(); })[0]; if (!p) { if (x !== '') bad.push(x); return; } was.push(b); i.value = p.value; return; }
                if (i.type === 'checkbox') { was.push(b); i.checked = /^(1|x|yes|y|true|on|✓)$/i.test(x); return; }
                if (num(i) && x !== '') { var n = number(x); if (!isFinite(n)) { bad.push(x); return; } x = String(n); }
                was.push(b); if (num(i) && u) u.typeInto(i, x); else i.value = x;
            });
        });
        if (!was.length) { UI().done('Nothing was pasted: ' + (bad.length ? '“' + bad[0] + '” is no number here' : 'no cell fits there')); return 0; }
        var send = function () { was.forEach(function (b) { b.el.dispatchEvent(new CustomEvent('input', { bubbles: true, detail: { user: true } })); }); was[was.length - 1].el.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { user: true } })); }; send();
        UI().done('Pasted ' + rows + ' row' + (rows === 1 ? '' : 's') + (o.what ? ' of ' + o.what : '') + (head ? ', without its heading' : '') + '.' + (bad.length ? ' Left out: ' + bad.slice(0, 3).join(', ') + '.' : '') + (over ? ' ' + over + ' more row' + (over === 1 ? '' : 's') + ' did not fit.' : '') + (wide > 0 ? ' Columns at the right did not fit.' : ''), { undo: function () { was.forEach(function (b) { if (b.el.type === 'checkbox') b.el.checked = b.v; else if (num(b.el) && u) { u.typeInto(b.el, b.v.v); b.el.__wts_memo = b.v.memo || null; } else b.el.value = b.v.v; }); send(); } });
        return rows;
    }
    function copyTable(t, said) {
        if (!t) return; var s = list(t.rows).map(function (r) { return list(r.cells).map(words).join('\t'); }).join('\n'), ok = function () { UI().done(said || 'The table is on the clipboard'); }, no = function () { UI().done('The clipboard is not open to this page'); };
        try { if (G.navigator && G.navigator.clipboard && G.navigator.clipboard.writeText) { var p = G.navigator.clipboard.writeText(s); if (p && p.then) p.then(ok, no); else ok(); } else no(); } catch (e) { no(); }
    }

    if (D && D.addEventListener) {
        D.addEventListener('h2oil:pagechange', function () {       // the saved values are back in the fields
            if (!CUR || CUR.root.isConnected === false || !$('pgBody') || !$('pgBody').contains(CUR.root)) { CUR = null; return; }
            CUR.rowsNow(); if (CUR.live) firstRun(CUR); else dress(CUR); marks(CUR);
        });
        D.addEventListener('wts:page-leave', function () { var a = D.activeElement; if (CUR && CUR.typing && a && CUR.root.contains(a) && num(a)) a.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { user: true } })); });      // left while a number is being typed: it counts
        D.addEventListener('wts:unit-system-changed', function () { if (CUR && CUR.root.isConnected !== false) dress(CUR, true); });
    }

    G.WTS_pageKit = { simPipe: simPipe, row: row, rowsOf: rowsOf, mount: mount, get: function (r) { return CUR && (!r || CUR.route === r) && CUR.root.isConnected !== false ? CUR : null; }, units: units, chart: chart, pasteGrid: pasteGrid, copyTable: copyTable, saved: saved, SOURCES: SHARED,
        isLive: function (r) { return !!(CUR && CUR.live && (!r || CUR.route === r)); }, first: function () { return FIRST || !!ASIDE; },
        // s9: the check lines of the open page that are not met and stand nowhere in its results (table entry unmet: true, for a page that has them only as a word in a value): the report writes them down
        unmet: function () { var F = CUR && CUR.root.isConnected !== false ? CUR : null, c = F && F.table.unmet && F.table.checks; if (!c || F.res.some(function (r) { return r.querySelector('.val-error,.wts-stale'); }) || !F.res.some(function (r) { return r.querySelector('.rbox'); })) return []; return (c(F) || []).filter(function (x) { return x.st === 'bad'; }).map(function (x) { return '✗ ' + x.text; }); }, aside: function (l) { ASIDE = l || null; }, typing: function () { return !!(CUR && CUR.live && CUR.typing); }, _cells: cells, _why: why };
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, P = G.WTS_pageKit, bad = [];
    if (JSON.stringify(P._cells('1\t2\n3\t4')) !== '[["1","2"],["3","4"]]') bad.push('tabs');
    if (JSON.stringify(P._cells('Riser;20;2,9\r\n')) !== '[["Riser","20","2,9"]]') bad.push('semicolon');
    if (JSON.stringify(P._cells('1 2.5\n\n3 4')) !== '[["1","2.5"],["3","4"]]' || JSON.stringify(P._cells('Choke to heater\nRiser')) !== '[["Choke to heater"],["Riser"]]') bad.push('spaces');
    if (P.isLive('aga3') || P.first() || P.typing()) bad.push('nothing open');
    if (bad.length) { if (typeof console !== 'undefined') console.error('[pageKit self-test] FAILED: ' + bad.join(', ')); if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1; }
    else if (typeof console !== 'undefined') console.log('[pageKit self-test] 4/4 checks passed');
})();
