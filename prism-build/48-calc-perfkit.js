// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 helper module (no page): WTS_perfkit — what the three small pages of the Well Performance group have in common in the
// layout of release 6.5 (docs/UI-PLAN.md 4.4): Gas Lift Quick Design (49-calc-gaslift.js), Gas Deliverability & AOF
// (41-calc-gasdeliv.js), Oil Well IPR (42-calc-oilipr.js). Everything here stands on the page kit (29-ui-kit.js); nothing calculates.
//
//   css()                          the few rules these pages need (once per app)
//   bar({id, imp, take, send, more, say})   the tool row: Import ▾ … grey text … Take from ▾ Send to ▾ More ▾ (rows are asked at each opening)
//   menus(root, id, rows)          connects them: {imp, take, send, more} → functions that give the rows of WTS_ui.menu
//   entry(root, rules, calc)       fields: the first press marks the number, Enter sets it, Esc gives the old one back, a value out of its
//                                  range is refused in words (also when the page or the well is left); one calculation per finished entry
//   store(route, rec)              writes the saved page; an entry that is still open counts with the value from before it
//   vals(ids) · put(vals)          the stored values of fields, and back exactly (Example, Clear, Import and their Undo), one calculation
//   importer(root, id, spec, apply)   the paste / file box over the page; the host's own importer stands in it
//   chart(cv, h, draw)             draws a canvas at the size of its box and the density of the screen
//   legend(ctx, W, series)         the legend in rows of its own over a plot → its height · lines(cv, series, {xLabel, yLabel})   a plot with both axes from zero
//   tall(el, min)                  the same height for a long table: it slides in its own box
//   room(cv, above, below, min)    free height for it, also when the results stand under the inputs
//   errors(res, r, label)          the list "Please fix the following", each line leads to its field
//   fold(title, html, key) · folds(root)   "Method and limits": closed, its text stays in the report
//   nodal(from, step, rows)        "Send to Nodal Analysis": opens the page at the place where the values arrive, shows now and new, asks
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null;
    function $(id) { return D && D.getElementById ? D.getElementById(id) : null; }
    function UI() { return G.WTS_ui || null; }
    function U() { return G.WTS_units || null; }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function metric() { var u = U(); return !!(u && u.getSystem && u.getSystem() === 'metric'); }
    function canon(fn) { var u = U(); return u && u.runCanonical ? u.runCanonical(fn) : fn(); }

    var CSS = '.pk{--wts-uw:54px}.pk .dtable th{text-transform:none;letter-spacing:0}.pk .wts-line>.fg-item>label{padding-bottom:2px;margin-bottom:-2px}.pk .pk-u{display:none}.pk th[data-u]::after{content:" (" attr(data-u) ")"}.main[data-w=s] .pk .wts-bar>.is-soft{display:none}.pk .wts-in,.pk .wts-out{padding-top:0}.pk .card>.fg.wts-line+.fg.wts-line{margin-top:3px}' +
        '.pk .pk-t td{padding:0 4px 0 0;height:27px}.pk .pk-t{table-layout:fixed}.pk .pk-t th{padding:2px 4px 4px 0;font-size:11px;text-transform:none;letter-spacing:0;white-space:normal}.pk .pk-t td:first-child,.pk .pk-t th:first-child{width:18px;color:var(--text2)}' +
        '.pk .pk-t input,.pk .pk-t select{height:26px;padding:2px 6px;font-size:13px;width:100%;min-width:0;box-sizing:border-box}.pk .pk-t select{padding-right:2px}.pk .pk-t .is-off input{opacity:.45}' +
        '.pk .pk-say{font-size:12px;line-height:1.4;color:var(--text2);margin-top:6px}' +
        '.pk .pk-v>div{font-size:12.5px;line-height:1.4;margin:0 0 6px}.pk .pk-v button,.pk .pk-go{border:0;background:none;padding:0;min-height:24px;color:var(--blue);font:inherit;text-align:left;text-decoration:underline;cursor:pointer}' +
        '.main[data-w] .pk #gl_res .rrow{padding:1px 0;line-height:17px}.pk #gl_res>.rbox{padding-top:8px;padding-bottom:8px}.pk .rbox .wts-fold{margin:8px 0 0}.pk .wts-fold-p>div{margin-top:4px!important}.pk .chart-wrap{margin:0 0 8px;padding:8px}.pk .chart-wrap>canvas[style]{max-width:none;margin:0}' +
        '.pk .pk-scroll{overflow:auto;max-width:100%}.pk .pk-fix td:first-child{position:sticky;left:0;background:var(--bg2);z-index:1}.pk .pk-fix th{white-space:normal;vertical-align:bottom;text-transform:none;letter-spacing:0;font-size:11px;position:sticky;top:0;background:var(--bg2);z-index:1}.pk .pk-fix td:nth-child(6){min-width:84px}.pk .pk-fix td,.pk .pk-fix th{padding-left:0;padding-right:8px;line-height:1.35}.main:is([data-w=l],[data-w=m]) .pk .pk-fix td{font-size:11px;padding-right:4px}.main:is([data-w=l],[data-w=m]) .pk .pk-fix td:nth-child(6){min-width:66px}.main:is([data-w=l],[data-w=m]) .pk .pk-fix th{padding-right:4px;letter-spacing:-.2px}.main[data-w=s] .pk .pk-fix{white-space:nowrap}' +
        '.pk .val-error li{margin:2px 0}.pk [hidden]{display:none}.pk .pk-imp .wts-take{width:640px}.pk .pk-imp [data-csv=toggle]{display:none}.pk .pk-imp .wts-csv{margin-top:0!important}' +
        '.pk .pk-two{display:flex;flex-wrap:wrap;column-gap:10px}.pk .pk-two>*{flex:1 1 100%;min-width:0;box-sizing:border-box}.pk .pk-two>.pk-half{flex:1 1 calc(50% - 5px);min-width:250px;margin-right:0}.main[data-w=s] .pk .pk-two>.pk-half{flex-basis:100%}' +
        '.pk .pk-half .rrow{padding:2px 0;gap:8px}.pk .pk-half .rrow .rv{font-size:12.5px;font-family:inherit;font-variant-numeric:tabular-nums}.pk .pk-half .rrow .rv.pk-long{white-space:normal!important;text-align:left}.main[data-w=m] #gd_root .wts-io{--wts-in:47%!important;--wts-out:396px}.pk .pk-half .rbox-title{font-size:12.5px;margin-bottom:3px}.main:is([data-w=l],[data-w=m]) .pk .pk-half .rbox-title{font-size:11.5px;letter-spacing:-.2px}.main:is([data-w=l],[data-w=m]) .pk .pk-half{padding:7px 9px}.main:is([data-w=l],[data-w=m]) .pk .pk-half .rrow{gap:6px;font-size:12px}.main:is([data-w=l],[data-w=m]) .pk .pk-half .rrow .rv{font-size:11.5px;white-space:nowrap}.pk .pk-t .pk-k{width:98px}.pk .pk-t .pk-q{width:25%}' +
        '.pk .pk-two>.pk-verd{order:1;font-size:12.5px;line-height:1.4;margin:0 0 6px}.pk .pk-two>.chart-wrap{order:2}.pk .pk-two>.pk-half{order:3}.pk .pk-two>.pk-method{order:5}.pk .pk-two>.pk-method .wts-fold{margin:0 0 2px}' +
        '.pk .wts-line>.pk-list{grid-template-columns:max-content minmax(0,1fr);column-gap:12px}.pk .wts-line>.fg-item>label{-webkit-line-clamp:3}.pk .wts-line>.pk-list>select{grid-column:2}.pk .fg.wts-line+.pk-scroll{margin-top:6px}.pk .pk-off>input{opacity:.5}' +
        '@media (pointer:coarse){.pk #gd_pts{min-width:330px}.pk #gd_pts.pk-wide{min-width:336px}.pk .pk-t .pk-k{width:106px}.pk .pk-t :is(td,th):first-child{width:14px}.pk .wts-line>.fg-item>:is(input,select),.pk .wts-tabs--sub>.wts-tab,.pk .wts-strip .fg-item>input{height:36px}.main[data-w=m] .pk .pk-t :is(td,th){padding-right:3px}.pk .pk-t input,.pk .pk-t select{height:36px;font-size:16px;padding:2px}.pk .pk-v button,.pk .pk-go{min-height:36px}}@media (pointer:coarse) and (max-width:1000px){.pk .pk-wide.pk-t .pk-k{width:84px}.pk .pk-wide.pk-t select{appearance:none;-webkit-appearance:none;background-image:none;padding:2px}.pk .pk-wide.pk-t .pk-q{width:86px}}';
    function css() {
        if (!D || !D.head || !D.createElement || $('wts_perfkit_css')) return;
        var s = D.createElement('style'); s.id = 'wts_perfkit_css'; s.textContent = CSS; D.head.appendChild(s);
    }

    // ── tool row ─────────────────────────────────────────────────────
    function menuBox(id, label, cls, more) {
        return '<span class="wts-m"' + (more || '') + '><button type="button" class="wts-b' + (id.slice(-5) === '_more' ? ' wts-more' : '') + '" id="' + id + '">' + label + ' ▾</button><div class="wts-p' + (cls || '') + '"></div></span>';
    }
    function bar(o) {
        return '<div class="wts-bar">' + (o.imp ? menuBox(o.id + '_imp', 'Import', ' wts-p--l') : '') + '<span class="is-soft rp-skip" id="' + o.id + '_kind">' + (o.say || '') + '</span><span class="wts-sp"></span>' +
            (o.take ? menuBox(o.id + '_take', 'Take from', '', ' data-more="rare"') : '') + (o.send ? menuBox(o.id + '_send', 'Send to', '', ' data-more="rare"') : '') + (o.more ? menuBox(o.id + '_more', 'More', '', ' data-end') : '') + '</div>';
    }
    function menus(id, rows) {
        var k = UI(); if (!k || !k.menu) return;
        Object.keys(rows).forEach(function (n) { var b = $(id + '_' + n); if (b && b.nextElementSibling) k.menu(b, b.nextElementSibling, { rows: rows[n] }); });
    }

    // ── fields ───────────────────────────────────────────────────────
    function person(e) { return !!(e.isTrusted || (e.detail && e.detail.user)); }
    function num(e) { return !!e && e.tagName === 'INPUT' && e.type === 'number'; }
    function shown(e) { var u = U(); return u && u.displayValue ? u.displayValue(e) : String(e.value); }
    function fmt(v) { var s = String(+Number(v).toPrecision(5)), dp = (s.split('.')[1] || '').length; return G.WTS_fmtNum ? G.WTS_fmtNum(v, dp, dp) : s; }
    // the sentence for a value that cannot be, '' = it can. rule: [name, lowest, highest, unit word of a field without a unit of its own, {above: the lowest itself does not count, blank: may be empty}]
    function why(e, rule) {
        if (!rule) return ''; var u = U(), c = e.getAttribute('data-wts-unit-cat'), m = c && metric(), s = String(shown(e)).trim(), o = rule[4] || {}, bad = !!(e.validity && e.validity.badInput);
        if (s === '' && !bad) return o.blank ? '' : rule[0] + ' needs a number';
        var v = parseFloat(s), x = m ? u.convertCategory(v, c, 'metric', 'imperial') : v; if (!isFinite(x)) return rule[0] + ' needs a number';
        if (x >= rule[1] - 1e-9 && x <= rule[2] * (1 + 1e-9) && !(o.above && !(x > rule[1]))) return '';
        var w = function (y) { return fmt(m ? u.convertCategory(y, c, 'imperial', 'metric') : y); }, un = c && u.label ? (!m && e.getAttribute('data-wts-word')) || u.label(c) : rule[3] || '';
        un = un ? ' ' + un : ''; return o.above ? rule[0] + ' has to be above ' + w(rule[1]) + ' and at most ' + w(rule[2]) + un : rule[0] + ' goes from ' + w(rule[1]) + ' to ' + w(rule[2]) + un;
    }
    function entry(root, rules, calc) {
        var k = UI(), was = null, no = null, gone = null; if (!root || !root.addEventListener) return;
        function keep(e) { was = num(e.target) ? { el: e.target, v: shown(e.target), memo: e.target.__wts_memo || null, canon: vals([e.target.id])[e.target.id] } : null; }
        function mine(t) { return !!(t && t.id && t.closest && !t.closest('.wts-csv,.rp-skip')); }
        function rule(t) { return typeof rules === 'function' ? rules(t) : rules[t.id]; }
        function lost(t, w) { var r = rule(t), l = t.closest('.fg-item'), n = l && (l = l.querySelector('label')) && l.getAttribute('data-short') || r[0]; return n + ' ' + shown(t) + ' (' + w.slice(r[0].length + 1) + ')'; }      // for the page that comes next: "WHP 4444 (goes from 0 to 3,000 psig)"
        if (k && k.markOnPress) k.markOnPress(root);
        // the focus that comes back after a refused entry: the next press marks the number again, so what is typed never lands behind the old digits
        root.addEventListener('focusin', function (e) { gone = null; if (no === e.target) no.__again = true; no = null; keep(e); });
        root.addEventListener('pointerdown', function () { gone = null; });
        OPEN = { root: root, now: function () { return was && was.el.isConnected && shown(was.el) !== was.v ? was : null; }, leave: function (left) {
            var w = OPEN.now(), t = w && w.el, x = t && mine(t) ? why(t, rule(t)) : ''; if (x) { left.push(lost(t, x)); if (U() && U().entryBack) U().entryBack(t, false, w); else t.value = w.v; was = null; } else if (t) t.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { user: true } })); else if (gone && Date.now() - gone.at < 1e4) left.push(gone.text);
            gone = null;
        } };
        root.addEventListener('keydown', function (e) {
            var t = e.target; if (!num(t) || !mine(t) || (t.closest && t.closest('.wts-strip'))) return;      // the strip has its own keys
            if (e.key === 'Escape' && was && was.el === t && shown(t) !== was.v) { e.preventDefault(); e.stopPropagation(); if (U() && U().entryBack) U().entryBack(t, false, was); else t.value = was.v; if (t.select) t.select(); }
            else if (e.key === 'Enter' && !e.defaultPrevented) {
                e.preventDefault(); var before = was && was.el === t ? was.v : null; t.blur();
                if (before !== null && was && was.el === t && was.v === before && shown(t) !== before) t.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { user: true } }));      // leaving a field sends its 'change'; where it does not (a value written by the entry box) it is sent here
                if (!(G.matchMedia && G.matchMedia('(pointer:coarse)').matches) && t.isConnected) { t.focus({ preventScroll: true }); if (t.select) t.select(); }
            }
        });
        root.addEventListener('change', function (e) {
            var t = e.target; if (!mine(t)) return;
            if (num(t) && person(e) && k && k.refuse) { var w = why(t, rule(t)); if (w) { gone = { text: lost(t, w), at: Date.now() }; no = t; k.refuse(t, w); return; } }
            if (was && was.el === t) keep(e);
            calc();
        });
    }
    // The page is left (the kit asks with 'wts:page-leave'): an entry that is still open counts when it can be, else it is named on the next page. So is one that was
    // refused by the very press that leaves the page: nobody could read the reason at the field.
    var OPEN = null; if (D && D.addEventListener) D.addEventListener('wts:page-leave', function (e) { if (OPEN && OPEN.root.isConnected && e.detail && e.detail.left) OPEN.leave(e.detail.left); });
    // the autosave of these pages: after a reload in the middle of an entry the old value stands there, as in the strip (docs/UI-PLAN.md 3.11)
    function store(route, rec) { var w = OPEN && OPEN.root.isConnected ? OPEN.now() : null; if (w && rec && rec.f && w.el.id in rec.f) rec.f[w.el.id] = w.canon; return typeof G.WTS_lsSet === 'function' ? G.WTS_lsSet('wts_page_' + route, JSON.stringify(rec)) !== false : false; }
    function vals(ids) { var o = {}; canon(function () { ids.forEach(function (id) { var e = $(id); if (e) o[id] = String(e.value); }); }); return o; }
    function put(o) {
        var last = null, u = U();
        Object.keys(o).forEach(function (id) { var e = $(id), s = String(o[id]); if (!e) return; last = e; if (e.tagName === 'SELECT') { e.value = s; return; } if (s === '' || !(u && u.applyCanonical && u.applyCanonical(e, Number(s)) !== null)) { if (u && u.typeInto) u.typeInto(e, s); else e.value = s; } });
        if (last) { last.dispatchEvent(new Event('input', { bubbles: true })); last.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    function same(a, b) { return Object.keys(b).every(function (k) { var x = String(a[k]), y = String(b[k]); return x === y || (x !== '' && y !== '' && Math.abs(+x - +y) <= 1e-9 * Math.max(1, Math.abs(+y))); }); }
    // writes values and offers the way back: everything that stood there, exact. A press that changes nothing leaves the Undo of the one before where it is
    var BACK = null;
    function change(text, next, none) {
        var k = UI(), was = vals(Object.keys(next)); if (!k) { put(next); return true; }
        if (same(was, next)) { say(none, BACK && BACK.msg && BACK.msg.isConnected ? BACK.undo : null); return false; }
        put(next); say(text, function () { put(was); }); return true;
        function say(t, undo) { k.done(t, undo ? { undo: undo } : {}); BACK = undo ? { undo: undo, msg: D.querySelector('.wts-msg') } : null; }
    }

    // ── paste / file ─────────────────────────────────────────────────
    function importBox(id, title) {
        return '<div class="wts-take-ov rp-skip pk-imp" id="' + id + '_impbox" data-rp-nosnap hidden><div class="wts-take" role="dialog" aria-modal="true" data-help="page" aria-labelledby="' + id + '_imp_h"><h3 class="wts-take-h" id="' + id + '_imp_h">' + title + '</h3>' +
            '<div id="' + id + '_csv_host"></div><div class="wts-take-f"><button type="button" class="wts-b" data-pk-x>Close</button></div></div></div>';
    }
    // apply(result) → {text, undo}: writes the rows of the table. Without a warning the box closes by itself; the message and its Undo stand on the page
    function importer(id, spec, apply) {
        var box = $(id + '_impbox'), host = $(id + '_csv_host'), last = null, first = null, back = null; if (!host || !G.WTS_csv || typeof G.WTS_csv.mountImporter !== 'function') return {};
        function q(s) { return host.querySelector('[data-csv="' + s + '"]'); }
        function close() { if (!box || box.hidden) return; box.hidden = true; if (back && back.isConnected) back.focus({ preventScroll: true }); if (last && UI()) UI().done(last.text, { undo: last.undo }); last = null; }
        G.WTS_csv.mountImporter(host, spec, function (r) { var a = apply(r); first = first || a.undo; last = a = { text: a.text, undo: first };      /* the box stays open after a warning: Undo gives back what stood there before it was opened */ if (!(r.warnings || []).length && box && !box.hidden && typeof Promise === 'function') Promise.resolve().then(function () { if (last === a) close(); }); return a.text; });
        function open(file) {
            if (!box) return; back = D.activeElement && D.activeElement !== D.body ? D.activeElement : null; last = first = null; box.hidden = false; var p = q('panel'), t = q('toggle'), m = q('msg'); if (p && p.style.display === 'none' && t) t.click(); if (m) m.innerHTML = '';
            var x = q('text'); if (x) x.focus({ preventScroll: true }); if (file) { var f = q('file'); if (f) f.click(); }
        }
        if (box) {
            box.querySelector('[data-pk-x]').addEventListener('click', close);
            box.addEventListener('pointerdown', function (e) { if (e.target === box) close(); });
            box.addEventListener('keydown', function (e) {
                if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; } if (e.key !== 'Tab') return;
                var a = [].filter.call(box.querySelectorAll('textarea,button,input:not([type=file])'), function (x) { return x.getClientRects().length; }), n = a.indexOf(D.activeElement); if (a.length && n === (e.shiftKey ? 0 : a.length - 1)) { e.preventDefault(); a[e.shiftKey ? a.length - 1 : 0].focus(); }
            });
        }
        return { open: open, close: close };
    }

    // ── pictures ─────────────────────────────────────────────────────
    // draw(canvas-like): width and height are those on the screen, whatever the density; without sizes (test harness) the canvas is drawn as it is
    function chart(cv, h, draw) {
        var box = cv && cv.parentNode, s = box && G.getComputedStyle && box.clientWidth ? G.getComputedStyle(box) : null, w = s ? Math.floor(box.clientWidth - (parseFloat(s.paddingLeft) || 0) - (parseFloat(s.paddingRight) || 0)) : 0;
        if (!(w > 120) || !(h > 80) || typeof Proxy !== 'function') { draw(cv); return; }
        var d = Math.max(1, Math.min(2, G.devicePixelRatio || 1)); cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = '100%'; cv.style.height = h + 'px';
        draw(new Proxy(cv, {
            get: function (t, k) { if (k === 'width') return w; if (k === 'height') return h; if (k === 'getContext') return function (n) { var c = t.getContext(n); if (c && c.setTransform) c.setTransform(d, 0, 0, d, 0, 0); return c; }; var v = t[k]; return typeof v === 'function' ? v.bind(t) : v; },
            set: function (t, k, v) { t[k] = v; return true; }
        }));
    }
    // series [{label, color | c, dash, points}] in rows over the plot, so no line and no number lies under a name; returns the height they take
    function legend(ctx, W, series) {
        var x = 12, y = 13, wide = function (t) { var m = ctx.measureText ? ctx.measureText(t) : null; return (m && m.width) || t.length * 6; }; ctx.font = '11px sans-serif'; ctx.textAlign = 'left';
        series.forEach(function (s) {
            var n = 22 + wide(s.label) + 14; if (x + n > W - 8 && x > 12) { x = 12; y += 16; }
            ctx.strokeStyle = ctx.fillStyle = s.color || s.c; ctx.lineWidth = 2; ctx.setLineDash(s.dash || []); ctx.beginPath(); if (s.points) { ctx.arc(x + 8, y - 4, 3, 0, Math.PI * 2); ctx.fill(); } else { ctx.moveTo(x, y - 4); ctx.lineTo(x + 16, y - 4); ctx.stroke(); } ctx.setLineDash([]);
            ctx.fillStyle = '#c9d1d9'; ctx.fillText(s.label, x + 22, y); x += n;
        });
        return y + 3;
    }
    // an axis from zero that ends at the next whole step over the data
    function axis(top, n) {
        var v = top > 0 ? top : 1, raw = v / n, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10 + 1e-9)), st = [1, 2, 2.5, 5, 10].filter(function (x) { return x >= raw / p - 1e-9 && (x !== 2.5 || p >= 10); })[0] * p;
        return { step: st, max: Math.ceil(v / st - 1e-9) * st, dec: st >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log(st) / Math.LN10 - 1e-9)) };
    }
    // series [{label, color, data: [{x, y}], dash, points: marks in place of a line}]. The same record for the workbook and the same words for a screen reader as the line chart of the app.
    function lines(cv, series, o) {
        var ctx = cv.getContext('2d'); if (!ctx) return; var W = cv.width, H = cv.height, top = function (k) { return series.reduce(function (a, s) { return s.data.reduce(function (b, p) { return p && p[k] > b ? p[k] : b; }, a); }, 0); };
        ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, W, H); var t = legend(ctx, W, series) + 12, l = 64, w = W - l - 22, h = H - t - 44, X = axis(top('x'), w < 330 ? 4 : 6), Y = axis(top('y'), h < 90 ? 4 : 6), n = function (v, a) { return G.WTS_fmtNum ? G.WTS_fmtNum(v, a.dec, a.dec) : v.toFixed(a.dec); };
        var x = function (v) { return l + v / X.max * w; }, y = function (v) { return t + h - v / Y.max * h; }, i;
        ctx.strokeStyle = '#21262d'; ctx.lineWidth = 1; ctx.fillStyle = '#8b949e'; ctx.font = '11px sans-serif'; ctx.textAlign = 'right';
        for (i = 0; i <= Math.round(Y.max / Y.step); i++) { ctx.beginPath(); ctx.moveTo(l, y(i * Y.step)); ctx.lineTo(l + w, y(i * Y.step)); ctx.stroke(); ctx.fillText(n(i * Y.step, Y), l - 8, y(i * Y.step) + 4); }
        ctx.textAlign = 'center';
        for (i = 0; i <= Math.round(X.max / X.step); i++) { ctx.beginPath(); ctx.moveTo(x(i * X.step), t); ctx.lineTo(x(i * X.step), t + h); ctx.stroke(); ctx.fillText(n(i * X.step, X), x(i * X.step), t + h + 17); }
        ctx.font = '12px sans-serif'; ctx.fillText(o.xLabel, l + w / 2, H - 7); ctx.save(); ctx.translate(14, t + h / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(o.yLabel, 0, 0); ctx.restore();
        series.forEach(function (s) {
            ctx.strokeStyle = ctx.fillStyle = s.color; ctx.lineWidth = 2; if (s.points) { s.data.forEach(function (p) { ctx.beginPath(); ctx.arc(x(p.x), y(p.y), 3.5, 0, Math.PI * 2); ctx.fill(); }); return; }
            ctx.setLineDash(s.dash || []); ctx.beginPath(); s.data.forEach(function (p, k) { ctx[k ? 'lineTo' : 'moveTo'](x(p.x), y(p.y)); }); ctx.stroke(); ctx.setLineDash([]);
        });
        cv.__wtsSeries = { v: 1, w: W, h: H, datasets: series.map(function (s) { return { label: s.label, color: s.color, dash: s.dash, data: s.data }; }), xLabel: o.xLabel, yLabel: o.yLabel, xLog: false, yLog: false };
        if (typeof __chartSummary === 'function') __chartSummary(cv, series, o);      // host-scope helper when injected
    }
    // cv's box gets what is left of the page. above / below = heights that belong to it; when the inputs stand over the results they are taken off
    function room(cv, above, below, min) {
        var k = UI(), out = cv && cv.closest && cv.closest('.wts-out'), io = out && out.parentNode, i = io && io.querySelector('.wts-in'); if (!k || !out || !out.offsetHeight) return 0;
        var h = k.room(), st = i && i.getBoundingClientRect().bottom <= out.getBoundingClientRect().top + 1; if (st) h -= i.offsetHeight + 8;
        return Math.max(st ? 280 : min || 240, Math.min(Math.floor(h - above - below), st ? 460 : 1e4));
    }
    // the plot of a page with result boxes under it (.pk-two): verdicts over it, boxes and the fold below; while its view is closed it keeps the height it had
    function under(cv, res, was) {
        var w = cv && cv.closest ? cv.closest('.chart-wrap') : null, out = res && res.closest ? res.closest('.wts-out') : null; if (!w || !out || !w.offsetHeight || w.classList.contains('wts-pane-off')) return was;
        var tall = function (q) { return [].reduce.call(res.querySelectorAll(q), function (a, e) { return Math.max(a, e.offsetHeight + 8); }, 0); }, sum = function (q) { return [].reduce.call(res.querySelectorAll(q), function (a, e) { return a + (e.offsetHeight ? e.offsetHeight + (parseFloat(G.getComputedStyle(e).marginBottom) || 0) : 0); }, 0); };
        var l = res.querySelectorAll('.pk-half'), side = l.length < 2 || l[1].offsetTop < l[0].offsetTop + l[0].offsetHeight - 2, over = res.getBoundingClientRect().top - out.getBoundingClientRect().top + sum('.pk-verd');
        return room(cv, over, (side ? tall('.pk-half') : sum('.pk-half')) + sum('.pk-method') + (w.offsetHeight - cv.offsetHeight) + 9, 170);
    }
    // a long table slides in a box of its own: it gets what is left of the page, unless the inputs stand over the results
    function tall(el, min) {
        var out = el && el.closest ? el.closest('.wts-out') : null, box = el && el.closest ? el.closest('[data-wts-view]') : null; if (!out || !box || !box.offsetHeight || box.classList.contains('wts-pane-off')) return;
        el.style.maxHeight = ''; el.style.maxHeight = room(el, box.getBoundingClientRect().top - out.getBoundingClientRect().top, box.offsetHeight - el.offsetHeight + 10, min || 170) + 'px';
    }
    var LIVE = [];                                                                                           // the page that is open: drawn again when its room changes
    function live(root, draw) { LIVE = LIVE.filter(function (x) { return x.root.isConnected && x.root !== root; }); LIVE.push({ root: root, draw: draw }); }
    if (G.addEventListener) G.addEventListener('resize', function () { LIVE = LIVE.filter(function (x) { return x.root.isConnected; }); LIVE.forEach(function (x) { x.draw(); }); });

    // ── results ──────────────────────────────────────────────────────
    function errors(list) { return '<div class="val-error"><strong>Please fix the following:</strong><ul>' + list.map(function (x) { return '<li>' + (x.id && $(x.id) ? '<button type="button" class="pk-go" data-go="' + esc(x.id) + '">' + esc(x.text) + '</button>' : esc(x.text)) + '</li>'; }).join('') + '</ul></div>'; }
    function goTo(root) { root.addEventListener('click', function (e) { var b = e.target && e.target.closest ? e.target.closest('[data-go]') : null, t = b && $(b.getAttribute('data-go')); if (t && G.WTS_panes) G.WTS_panes.reveal(t, { focus: true, ring: true }); }); }
    function fold(html, title) { return '<section class="wts-fold"><button type="button" class="wts-fold-b"><span class="wts-fold-t">' + (title || 'Method and limits') + '</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' + html + '</div></section>'; }
    function folds(root, key) { var k = UI(); if (!k || !k.fold || !root.querySelectorAll) return; [].forEach.call(root.querySelectorAll('.wts-fold'), function (s) { k.fold(s, { key: key }); }); }
    function text(v, cat, dp, word) { var u = U(); if (v == null || !isFinite(v)) return '—'; var f = metric() && u && u.format ? u.format(v, cat) : { value: v, label: word }, d = dp; return (G.WTS_fmtNum ? G.WTS_fmtNum(f.value, 0, d) : String(+f.value.toFixed(d))) + (f.label ? ' ' + f.label : ''); }

    // ── hand-over to Nodal Analysis ──────────────────────────────────
    // rows: [{id: field there, label, value: stored value or option, text: the option in words, where the list there does not have it yet, fits: choices of that list that may stay as they are}];
    // the box of the kit shows now and new, a tick each, Undo. A list shows its own words, so a choice that is the same already is not listed
    function nodal(from, step, rows) {
        if (typeof G.WTS_nav !== 'function' || !UI()) return; G.WTS_nav('wellperf'); var P = G.WTS_wellperf_page; if (P && P.goStep) P.goStep(step);
        UI().take({ title: 'From ' + from, from: from, rows: rows.filter(function (r) { var e = $(r.id); return !(r.fits && e && r.fits.indexOf(e.value) >= 0); }).map(function (r) {
            var e = $(r.id), c = e && e.getAttribute('data-wts-unit-cat'), say = function (x) { return (c && metric() ? fmt(U().convertCategory(+x, c, 'imperial', 'metric')) : fmt(x)) + (c && U() ? ' ' + U().label(c) : ''); }, has = e && e.tagName !== 'SELECT' ? vals([r.id])[r.id] : '';
            var now = !e ? '' : e.tagName === 'SELECT' ? ((e.options[e.selectedIndex] || {}).text || '') : has === '' ? '' : say(has);
            var opt = e && e.tagName === 'SELECT' ? [].filter.call(e.options, function (o) { return o.value === String(r.value); })[0] : null, next = opt ? opt.text : r.text || say(r.value);
            return { id: r.id, label: r.label, now: now, next: next, value: e ? r.value : null };
        }), done: function () { if (P && P.goStep) P.goStep(step); } });
    }

    G.WTS_perfkit = { css: css, bar: bar, menus: menus, entry: entry, why: why, store: store, vals: vals, put: put, change: change, importBox: importBox, importer: importer, chart: chart, legend: legend, lines: lines, axis: axis, room: room, under: under, tall: tall, live: live, errors: errors, goTo: goTo, fold: fold, folds: folds, text: text, fmt: fmt, nodal: nodal, esc: esc };
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, K = G.WTS_perfkit, bad = [];
    var f = function (v) { return { tagName: 'INPUT', type: 'number', value: v, getAttribute: function () { return null; }, validity: {} }; };
    if (K.why(f('5'), ['Rate', 0, 10, 'STB/d']) !== '') bad.push('inside');
    if (K.why(f('11'), ['Rate', 0, 10, 'STB/d']) !== 'Rate goes from 0 to 10 STB/d') bad.push('outside');
    if (K.why(f('0'), ['Rate', 0, 10, '', { above: true }]) !== 'Rate has to be above 0 and at most 10') bad.push('above');
    if (K.why(f(''), ['Rate', 0, 10]) !== 'Rate needs a number' || K.why(f(''), ['Rate', 0, 10, '', { blank: true }]) !== '') bad.push('empty');
    [[1952, 2000], [2400, 2500], [9034, 10000], [250, 250], [0.7, 0.8]].forEach(function (x) { if (Math.abs(K.axis(x[0], 6).max - x[1]) > 1e-9) bad.push('axis ' + x[0]); });
    if (bad.length) { if (typeof console !== 'undefined') console.error('[perfkit self-test] FAILED: ' + bad.join(', ')); if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1; }
    else if (typeof console !== 'undefined') console.log('[perfkit self-test] 10/10 checks passed');
})();
