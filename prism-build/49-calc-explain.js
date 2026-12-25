// ════════════════════════════════════════════════════════════════════
// WTS — 49-calc-explain.js  (Round 9 data module: no page in window.WTS_calcRegistry, no route, no sidebar row)
// Release 5.5, lane 5.5/L3 — "EXPLAIN THIS RESULT" (docs/V5X-PLAN.md §5.5-3 C55-5, 55-D9 / 55-D10, §5.5-6; fixture tests/_v5x-55-shapes.js
// EXPLAIN_1).
//
// Collects, never composes: the panel lists what the app's own rules and checks already say about the result on the page — verdict
// banners and the Notes box of the page's result block, WTS_state[route].warnings, the 5.0 stale status, the PRiSM interpretation
// (14: headline, narrative, actions, cautions, confidence — once a fit exists), the PRiSM defaulted / missing inputs (C1), the DFIT label note, the
// Build-up review findings (each passed through the review's OWN evidence check, review.check; a finding that fails shows the review's
// withheld template verbatim, no numbers), the Well Performance checks (the page's WTS_wp_check items + flags), the Well Dynamics well state, the Test
// Data Sheet data-check findings and the methods-register badges of the methods the route uses. No language model, no network.
// Rule X-NUM: an item contains a number only when the number is copied verbatim from its source text (or is a Build-up Value whose ref
// the review's own check accepts).
//
// PUBLIC  window.WTS_explain = {
//   register(route, provider)   queue pattern (a file loaded before this one pushes onto WTS_explain.queue; drained at read time)
//   has(route) → boolean        rule X-HAS: a provider item, or (cheap generic path) a verdict / Notes box under #pgBody [id$="_res"],
//                               WTS_state[route].warnings or a 5.0 stale status. A Quick Report snapshot does not count; method
//                               badges alone do not count.
//   syncHeader(page) → boolean  shows / hides #pgExplainBtn (v55-host-patch E1); called by the host next to WTS_help.syncHeader (E2)
//   build(route?) → EXPLAIN     pure read; never recomputes a page
//   open(route?) → EXPLAIN      the modal <dialog id="wts_explain_dlg" class="rp-skip" data-rp-nosnap>; focus trap, Esc, focus back
//                               to #pgExplainBtn
//   close() → boolean, isOpen(), text(explain) → plain text (Copy as text), current() → the page last synced, ORDER, NOTE
// }
// provider(ctx) → {items:[ITEM], sources:[name], headline?}   ctx = {route, root, state, methods(), fmt, cheap}
// ITEM = {kind 'verdict'|'finding'|'action'|'caution'|'warning'|'stale'|'input'|'method', sev 'ok'|'info'|'warn'|'bad', text ≤ 300, src, ref?}
// Listeners (W0-C4, exactly four, each calls syncHeader(current page)): document 'wts:autosaved', document 'wts:job-done',
// window 'prism:fit-updated', window 'prism:dfit-updated'. The dialog's keys and clicks are handled on the dialog / button elements.
// D17: nothing here is a method (§5.5-4 N/A); every provisional source keeps its own badge inside the panel.
// No timers, polling or function wrapping.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var VERSION = '1.0.0';
    var ORDER = ['verdict', 'finding', 'action', 'caution', 'warning', 'stale', 'input', 'method'];
    var HEADS = { verdict: 'Verdicts', finding: 'Findings', action: 'Suggested actions', caution: 'Cautions and notes', warning: 'Warnings',
                  stale: 'Stale results', input: 'Inputs', method: 'Method status' };
    var SEVS = { ok: 1, info: 1, warn: 1, bad: 1 };
    var MAX_ITEMS = 40, MAX_TEXT = 300, MAX_METHODS = 12;
    var NOTE = 'Built from the app’s own rules and checks — no language model, no network.';
    var WITHHELD = 'This answer failed its evidence check; the numbers are withheld.';
    var VERDICT = /^(✓|✗|✔|✘|⚠|PASS\b|FAIL\b)/;
    var NOTE_HEAD = /^(notes?)$/i;
    var NO_BUTTON = { help: 1, account: 1, admin: 1 };

    var prev = G.WTS_explain;
    var ns = (prev && typeof prev === 'object') ? prev : {};
    var queue = Array.isArray(ns.queue) ? ns.queue : [];
    var providers = {};          // route → [fn]
    var _cur = null, _dlg = null, _opener = null, _lastBuild = null;

    // ── helpers ──────────────────────────────────────────────────────
    function _doc() { return (typeof document !== 'undefined' && document) ? document : null; }
    function _byId(id) { var d = _doc(); return d && d.getElementById ? d.getElementById(id) : null; }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
    function _clip(s) {
        s = _clean(s);
        if (s.length <= MAX_TEXT) return s;
        var cut = s.slice(0, MAX_TEXT - 1), dot = cut.lastIndexOf('. ');
        return (dot > 120 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, '')) + '…';
    }
    function _text(el) {
        if (!el) return '';
        var c = el.cloneNode ? el.cloneNode(true) : null;
        if (c && c.querySelectorAll) Array.prototype.forEach.call(c.querySelectorAll('button, input, select, textarea, script, style, .wts-help-icon'), function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
        return _clean((c || el).textContent || '');
    }
    function _isObj(x) { return x !== null && typeof x === 'object' && Object.prototype.toString.call(x) === '[object Object]'; }
    function _item(kind, sev, text, src, ref) {
        var t = _clip(text);
        if (!t) return null;
        var it = { kind: ORDER.indexOf(kind) !== -1 ? kind : 'finding', sev: SEVS[sev] ? sev : 'info', text: t, src: String(src || 'page').slice(0, 60) };
        if (ref != null && ref !== '') it.ref = String(ref).slice(0, 120);
        return it;
    }
    function _sevOfText(t) { return /^(✓|✔|PASS)/.test(t) ? 'ok' : /^(✗|✘|FAIL)/.test(t) ? 'bad' : 'warn'; }
    function _sevOf(s) {
        s = String(s || '').toLowerCase();
        if (s === 'fail' || s === 'error' || s === 'critical' || s === 'bad' || s === 'red') return 'bad';
        if (s === 'warn' || s === 'warning' || s === 'major' || s === 'amber' || s === 'caution') return 'warn';
        if (s === 'ok' || s === 'pass' || s === 'green') return 'ok';
        return 'info';
    }
    function _route(r) { return String(r || _cur || '').replace(/[^a-z0-9_]/gi, '').slice(0, 32); }
    function _drain() {
        while (queue.length) {
            var q = queue.shift();
            if (Array.isArray(q)) _reg(q[0], q[1]);
            else if (q && typeof q === 'object') _reg(q.route, q.provider);
        }
    }
    function _reg(route, fn) {
        var r = _route(route);
        if (!r || typeof fn !== 'function') return false;
        (providers[r] = providers[r] || []).push(fn);
        return true;
    }

    // ── the generic path (every route) ───────────────────────────────
    // Verdict lines and the Notes box inside the page's result blocks (#pgBody [id$="_res"]), read straight from the DOM (no report walk).
    function _resBlocks(root) {
        if (!root || !root.querySelectorAll) return [];
        var all = Array.prototype.slice.call(root.querySelectorAll('[id$="_res"]'));
        return all.filter(function (el) {   // outermost blocks only
            for (var p = el.parentNode; p && p !== root; p = p.parentNode) if (all.indexOf(p) !== -1) return false;
            return true;
        });
    }
    function _domItems(root, cheap) {
        var out = [];
        _resBlocks(root).forEach(function (blk) {
            Array.prototype.forEach.call(blk.querySelectorAll('div, p'), function (el) {
                if (el.closest && (el.closest('.rp-skip') || el.closest('table, .rrow, .fg-item, .kpi'))) return;
                if (el.querySelector && el.querySelector('div, p, table, input, select, textarea, canvas, svg')) return;
                var txt = _text(el);
                if (!txt || txt.length > 2000) return;
                var head = el.firstElementChild ? _text(el.firstElementChild) : '';
                if (VERDICT.test(txt) && txt.length < 300) out.push(_item('verdict', _sevOfText(txt), txt, 'page result'));
                else if (head && NOTE_HEAD.test(head) && txt.length > head.length + 3) out.push(_item('caution', 'info', txt.slice(head.length).trim(), 'page notes'));
                if (cheap && out.length) return;
            });
        });
        return out.filter(Boolean);
    }
    function _stateWarnings(route) {
        var S = G.WTS_state && G.WTS_state[route], out = [];
        if (!S || !Array.isArray(S.warnings)) return out;
        S.warnings.forEach(function (w) {
            if (typeof w === 'string') out.push(_item('warning', 'warn', w, 'page checks'));
            else if (_isObj(w)) out.push(_item('warning', _sevOf(w.sev || w.level || 'warn'), w.msg || w.text || w.code, 'page checks', w.code));
        });
        return out.filter(Boolean);
    }
    function _stale(route) {
        var S = G.WTS_shell;
        if (!S || typeof S.status !== 'function') return [];
        try {
            var st = S.status(route);
            if (st && st.state === 'stale') return [_item('stale', 'warn', st.text || 'Inputs changed since the result was computed.', 'page status')].filter(Boolean);
        } catch (e) { /* status is optional */ }
        return [];
    }
    function _methods(route) {
        var M = G.WTS_methods, out = [];
        if (!M || typeof M.list !== 'function') return out;
        var rows;
        try { rows = M.list(); } catch (e) { return out; }
        (rows || []).forEach(function (e) {
            if (!e || !Array.isArray(e.usedBy) || e.usedBy.indexOf(route) === -1) return;
            var b = (typeof M.badge === 'function') ? M.badge(e.key) : null;
            var label = (b && b.label) || e.status || '';
            var sev = e.status === 'verified' ? 'ok' : e.status === 'provisional' ? 'warn' : 'info';
            out.push(_item('method', sev, (e.title || e.key) + (label ? ' — ' + label : (e.status === 'assumption' ? ' — assumption' : '')), 'Methods register', e.key));
        });
        return out.filter(Boolean);
    }

    // ── built-in providers (central; no source file is edited) ───────
    function _prism(ctx) {
        // a PRiSM result = a fit (C4 PRiSM_getLastFit); the interpretation of hand-set parameters without a fit is not explained.
        // st.interp is the stored one; PRiSM_interpretCurrentFit (pure: it stores nothing) is read only when none is stored.
        var st = G.PRiSM_state, items = [], fit = null, interp = null;
        try { fit = typeof G.PRiSM_getLastFit === 'function' ? G.PRiSM_getLastFit() : null; } catch (e0) { fit = null; }
        if (fit) {
            interp = st && st.interp;
            if (!interp && typeof G.PRiSM_interpretCurrentFit === 'function') { try { interp = G.PRiSM_interpretCurrentFit(); } catch (e) { interp = null; } }
        }
        var src = 'PRiSM interpretation', res = { items: items, sources: [] };
        if (interp && typeof interp === 'object') {
            res.sources.push(src);
            if (interp.headline) res.headline = _clip(interp.headline);
            if (interp.narrative) items.push(_item('finding', 'info', interp.narrative, src));
            (Array.isArray(interp.actions) ? interp.actions : []).forEach(function (a) { items.push(_item('action', 'info', a, src)); });
            (Array.isArray(interp.cautions) ? interp.cautions : []).forEach(function (c) { items.push(_item('caution', 'warn', c, src)); });
            if (interp.confidence) items.push(_item('finding', interp.confidence === 'low' ? 'warn' : 'info', 'Interpretation confidence: ' + interp.confidence + '.', src));
            if (!ctx.cheap && typeof G.PRiSM_getWell === 'function') {
                var w = null;
                try { w = G.PRiSM_getWell(); } catch (e) { w = null; }
                if (w) {
                    (Array.isArray(w.missing) ? w.missing : []).forEach(function (k) { items.push(_item('input', 'warn', 'Input missing: ' + k, 'PRiSM well inputs')); });
                    (Array.isArray(w.defaulted) ? w.defaulted : []).forEach(function (k) { items.push(_item('input', 'info', 'Input at its default value: ' + k, 'PRiSM well inputs')); });
                    if ((w.missing || []).length || (w.defaulted || []).length) res.sources.push('PRiSM well inputs');
                }
            }
        }
        var D = G.WTS_state && G.WTS_state.dfit;
        if (D && typeof D === 'object' && D.labelNote) {
            items.push(_item('caution', D.labelsCalibrated ? 'info' : 'warn', D.labelNote, 'DFIT labels'));
            res.sources.push('DFIT labels');
        }
        res.items = items.filter(Boolean);
        return res;
    }
    function _buildup(ctx) {
        var B = G.WTS_buildup, RV = B && B.review, items = [], res = { items: items, sources: [] };
        var st = (B && B.page && typeof B.page.state === 'function') ? B.page.state() : null;
        var an = st && st.analysis, rv = st && st.review;
        // the page's own units-aware value formatter (WTS_buildup.page.fmt: converted value + unit label, as on the page)
        var fm = (B && B.page && typeof B.page.fmt === 'function') ? B.page.fmt : null;
        if (RV && an && rv && Array.isArray(rv.findings)) {
            rv.findings.forEach(function (f) {
                var src = 'Build-up review ' + f.rule, sev = f.severity === 'critical' ? 'bad' : f.severity === 'major' ? 'warn' : 'info';
                if (ctx.cheap) { items.push({ kind: 'finding', sev: sev, text: f.rule, src: src }); return; }
                var chk = { ok: false };
                try { chk = RV.check({ values: f.values }, an); } catch (e) { chk = { ok: false }; }
                var text = chk && chk.ok ? RV.fill(f.template, f.values, fm) : WITHHELD;
                items.push(_item('finding', sev, (f.id ? f.id + ' ' : '') + text, src, (f.ev || []).join(' ')));
            });
            res.sources.push('Build-up review');
        } else if (G.WTS_state && G.WTS_state.buildup && Array.isArray(G.WTS_state.buildup.lines)) {
            G.WTS_state.buildup.lines.forEach(function (l) { items.push(_item('finding', 'info', l, 'Build-up summary')); });
        }
        res.items = items.filter(Boolean);
        return res;
    }
    function _wellperf(ctx) {
        var items = [], res = { items: items, sources: [] }, src = 'Well Performance checks';
        var S = G.WTS_state && G.WTS_state.wellperf;
        if (!S) return res;
        var seen = {};
        function add(x) {
            if (!x || !x.msg) return;
            var k = (x.code || '') + '|' + x.msg; if (seen[k]) return; seen[k] = 1;
            items.push(_item('warning', _sevOf(x.sev), x.msg, src, x.code));
        }
        (Array.isArray(S.flags) ? S.flags : []).forEach(add);
        // the page's own WTS_wp_check result on its model (WTS_wellperf_page.state().chk, kept by the last solve) — never recomputed here
        var P = G.WTS_wellperf_page, chk = null;
        try { chk = (P && typeof P.state === 'function') ? P.state().chk : null; } catch (e) { chk = null; }
        (chk && Array.isArray(chk.items) ? chk.items : []).forEach(add);
        if (items.length) res.sources.push(src);
        res.items = items.filter(Boolean);
        return res;
    }
    function _welldyn() {
        var S = G.WTS_state && G.WTS_state.welldyn, items = [];
        if (S && S.state) items.push(_item('finding', /loading|dead/.test(String(S.state)) ? 'warn' : 'info', 'Well state at the shown time: ' + S.state + '.', 'Well Dynamics'));
        return { items: items.filter(Boolean), sources: items.length ? ['Well Dynamics'] : [] };
    }
    function _testlog() {
        var S = G.WTS_state && G.WTS_state.testlog, items = [];
        (S && Array.isArray(S.findings) ? S.findings : []).forEach(function (f) {
            if (f && f.text) items.push(_item('warning', f.severity === 'warn' ? 'warn' : 'info', (f.code ? f.code + ': ' : '') + f.text, 'Test Data Sheet checks', f.code));
        });
        var C = G.WTS_state && G.WTS_state.testcost;
        if (C && typeof C === 'object') {
            (Array.isArray(C.warnings) ? C.warnings : []).forEach(function (w) { items.push(_item('warning', 'warn', (w && (w.msg || w.code)) || w, 'Programme & cost', w && w.code)); });
            if (C.label || C.ok) items.push(_item('caution', 'info', C.label || 'estimate from your rates and durations — not a quotation', 'Programme & cost'));
        }
        return { items: items.filter(Boolean), sources: items.length ? ['Test Data Sheet'] : [] };
    }
    var BUILTIN = { prism: [_prism], dca: [_prism], pta: [_prism], buildup: [_buildup], wellperf: [_wellperf], welldyn: [_welldyn], testlog: [_testlog] };

    // ── build / has ──────────────────────────────────────────────────
    function _ctx(route, cheap) {
        return { route: route, root: _byId('pgBody'), state: (G.WTS_state || {})[route] || null, cheap: !!cheap,
                 methods: function () { return _methods(route); }, fmt: null };
    }
    function _run(route, ctx) {
        _drain();
        var fns = (BUILTIN[route] || []).concat(providers[route] || []), items = [], sources = [], headline = null;
        fns.forEach(function (fn) {
            var r = null;
            try { r = fn(ctx); } catch (e) { r = null; }
            if (!r || typeof r !== 'object') return;
            (Array.isArray(r.items) ? r.items : []).forEach(function (it) {
                if (!it || typeof it !== 'object') return;
                var x = ctx.cheap ? it : _item(it.kind, it.sev, it.text, it.src, it.ref);
                if (x) items.push(x);
            });
            (Array.isArray(r.sources) ? r.sources : []).forEach(function (s) { if (sources.indexOf(s) === -1) sources.push(String(s)); });
            if (!headline && r.headline) headline = _clip(r.headline);
        });
        return { items: items, sources: sources, headline: headline };
    }
    function has(route) {
        var r = _route(route);
        if (!r || NO_BUTTON[r]) return false;
        var ctx = _ctx(r, true);
        if (_run(r, ctx).items.length) return true;
        if (_domItems(ctx.root, true).length) return true;
        if (_stateWarnings(r).length) return true;
        return _stale(r).length > 0;
    }
    function _title(route) {
        var t = _byId('pgTitle');
        if (t && _cur === route) { var s = _text(t); if (s) return s; }
        var H = G.WTS_help;
        if (H && typeof H.titleOf === 'function') { try { return String(H.titleOf(route) || route); } catch (e) { /* fall through */ } }
        return route;
    }
    function build(route) {
        var r = _route(route);
        var ex = { ok: !!r, route: r, title: r ? _title(r) : '', headline: null, items: [], sources: [], note: NOTE };
        if (!r) return ex;
        var ctx = _ctx(r, false), sp = _run(r, ctx);
        var gen = _domItems(ctx.root, false).concat(_stateWarnings(r), _stale(r)), meth = _methods(r);
        // method badges: provisional / assumption entries first, at most MAX_METHODS (the full list is in Settings → Methods register)
        meth = meth.filter(function (m) { return m.sev !== 'ok'; }).concat(meth.filter(function (m) { return m.sev === 'ok'; }));
        ex.methodsMore = meth.length > MAX_METHODS ? meth.length - MAX_METHODS : 0;
        meth = meth.slice(0, MAX_METHODS);
        var all = sp.items.concat(gen, meth), seen = {}, uniq = [];
        all.forEach(function (it) { var k = it.text; if (seen[k]) return; seen[k] = 1; uniq.push(it); });
        uniq = uniq.map(function (it, i) { return { it: it, i: i }; }).sort(function (a, b) { return (ORDER.indexOf(a.it.kind) - ORDER.indexOf(b.it.kind)) || (a.i - b.i); })
            .map(function (x) { return x.it; });
        ex.items = uniq.slice(0, MAX_ITEMS);
        ex.truncated = uniq.length > MAX_ITEMS ? uniq.length - MAX_ITEMS : 0;
        ex.headline = sp.headline;
        var srcs = sp.sources.slice();
        ex.items.forEach(function (it) { if (srcs.indexOf(it.src) === -1) srcs.push(it.src); });
        ex.sources = srcs;
        _lastBuild = ex;
        return ex;
    }
    function text(ex) {
        ex = ex || _lastBuild;
        if (!ex) return '';
        var out = ['Explain this result — ' + ex.title];
        if (ex.headline) out.push(ex.headline);
        ORDER.forEach(function (k) {
            var its = ex.items.filter(function (i) { return i.kind === k; });
            if (!its.length) return;
            out.push('', HEADS[k] + ':');
            its.forEach(function (i) { out.push('- ' + i.text + ' [' + i.src + ']'); });
        });
        if (!ex.items.length) out.push('', 'Nothing to explain on this page yet.');
        out.push('', ex.note);
        return out.join('\n');
    }

    // ── header button ────────────────────────────────────────────────
    function _wire(b) {
        if (!b || b.__wtsExplainWired || typeof b.addEventListener !== 'function') return;
        b.__wtsExplainWired = true;
        b.addEventListener('click', function () { open(_cur); });
    }
    function syncHeader(page) {
        if (page) {
            var np = String(page);
            if (np !== _cur && isOpen()) close(true);
            _cur = np;
        }
        var b = _byId('pgExplainBtn');
        if (!b) return false;
        _wire(b);
        var on = false;
        try { on = has(_cur); } catch (e) { on = false; }
        if (on) b.removeAttribute('hidden'); else b.setAttribute('hidden', '');
        return on;
    }

    // ── dialog ───────────────────────────────────────────────────────
    var CSS = '#wts_explain_dlg{border:none;padding:0;background:transparent;max-width:none;max-height:none;width:100%;height:100%;inset:0;margin:0}' +
        '#wts_explain_dlg::backdrop{background:rgba(0,0,0,.45)}' +
        '#wts_explain_dlg .wx-box{background:var(--bg2,#161b22);color:var(--text,#e6edf3);border:1px solid var(--border,#30363d);border-radius:10px;' +
        'max-width:680px;width:calc(100% - 32px);max-height:calc(100% - 48px);margin:24px auto;display:flex;flex-direction:column;overflow:hidden}' +
        '#wts_explain_dlg .wx-hd{display:flex;align-items:center;gap:8px;padding:12px 16px;border-bottom:1px solid var(--border,#30363d)}' +
        '#wts_explain_dlg .wx-hd h3{margin:0;font-size:16px;flex:1}' +
        '#wts_explain_dlg .wx-bd{padding:12px 16px;overflow:auto;font-size:13px;line-height:1.45}' +
        '#wts_explain_dlg .wx-bd h4{margin:12px 0 4px;font-size:13px;color:var(--text2,#8b949e)}' +
        '#wts_explain_dlg .wx-bd ul{margin:0;padding-left:18px}#wts_explain_dlg .wx-bd li{margin:3px 0}' +
        '#wts_explain_dlg .wx-src{display:inline-block;margin-left:6px;padding:0 6px;border:1px solid var(--border,#30363d);border-radius:9px;font-size:11px;color:var(--text2,#8b949e)}' +
        '#wts_explain_dlg .wx-ok{color:var(--green,#3fb950)}#wts_explain_dlg .wx-warn{color:var(--yellow,#d29922)}#wts_explain_dlg .wx-bad{color:var(--red,#f85149)}' +
        '#wts_explain_dlg .wx-head{font-weight:600;margin-bottom:6px}#wts_explain_dlg .wx-note{margin-top:12px;font-size:12px;color:var(--text2,#8b949e)}' +
        '#wts_explain_dlg .wx-ft{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;padding:10px 16px;border-top:1px solid var(--border,#30363d)}' +
        '#wts_explain_dlg .wx-x{background:none;border:none;color:inherit;font-size:20px;line-height:1;cursor:pointer;min-width:32px;min-height:32px}' +
        '@media (max-width:600px){#wts_explain_dlg .wx-box{width:calc(100% - 16px);margin:8px auto;max-height:calc(100% - 16px)}}';
    var GLYPH = { ok: '✓', info: 'ℹ', warn: '⚠', bad: '✗' };
    function _css() {
        var d = _doc();
        if (!d || _byId('wts_explain_css') || !d.createElement) return;
        var s = d.createElement('style');
        s.id = 'wts_explain_css';
        s.textContent = CSS;
        (d.head || d.body || d.documentElement).appendChild(s);
    }
    function _html(ex) {
        var H = G.WTS_help, guide = !!(H && typeof H.hasGuide === 'function' && (function () { try { return H.hasGuide(ex.route); } catch (e) { return false; } })());
        var h = '<div class="wx-box" role="document">' +
            '<div class="wx-hd"><h3 id="wts_explain_title">Explain this result</h3><button type="button" class="wx-x" data-wx-close aria-label="Close">×</button></div>' +
            '<div class="wx-bd" id="wts_explain_body" tabindex="0">' +
            '<div class="wx-page">' + _esc(ex.title) + '</div>';
        if (ex.headline) h += '<div class="wx-head">' + _esc(ex.headline) + '</div>';
        if (!ex.items.length) h += '<p>Nothing to explain on this page yet: calculate a result first.</p>';
        ORDER.forEach(function (k) {
            var its = ex.items.filter(function (i) { return i.kind === k; });
            if (!its.length) return;
            h += '<h4 data-wx-kind="' + k + '">' + HEADS[k] + '</h4><ul>';
            its.forEach(function (i) {
                h += '<li class="wx-' + i.sev + '" data-wx-sev="' + i.sev + '"><span aria-hidden="true">' + (/^[✓✔✗✘⚠ℹ]/.test(String(i.text)) ? '' : GLYPH[i.sev] + ' ') + '</span>' + _esc(i.text) +   // a verdict line keeps its own mark (5.5 integration: no doubled ✓ ✓)
                    '<span class="wx-src">' + _esc(i.src) + '</span></li>';
            });
            h += '</ul>';
        });
        if (ex.truncated) h += '<p class="wx-note">' + ex.truncated + ' more line(s) not shown.</p>';
        if (ex.methodsMore) h += '<p class="wx-note">' + ex.methodsMore + ' more method entries for this page are in Settings → Methods register.</p>';
        h += '<p class="wx-note">' + _esc(ex.note) + '</p></div>' +
            '<div class="wx-ft">' + (guide ? '<button type="button" class="btn btn-secondary" data-wx-guide>Help for this page</button>' : '') +
            '<button type="button" class="btn btn-secondary" data-wx-copy>Copy as text</button>' +
            '<button type="button" class="btn btn-primary" data-wx-close>Close</button></div></div>';
        return h;
    }
    function _focusables() {
        if (!_dlg) return [];
        return Array.prototype.slice.call(_dlg.querySelectorAll('button, [href], [tabindex]'))
            .filter(function (e) { return e.getAttribute('tabindex') !== '-1' && !e.disabled; });
    }
    function _onKey(e) {
        if (!_dlg) return;
        var k = e.key;
        if (k === 'Escape' || k === 'Esc') { if (e.preventDefault) e.preventDefault(); if (e.stopPropagation) e.stopPropagation(); close(); return; }
        if (k !== 'Tab') return;
        var f = _focusables();
        if (!f.length) return;
        var d = _doc(), a = d ? d.activeElement : null, i = f.indexOf(a);
        if (e.shiftKey) { if (i <= 0) { if (e.preventDefault) e.preventDefault(); f[f.length - 1].focus(); } }
        else if (i === -1 || i === f.length - 1) { if (e.preventDefault) e.preventDefault(); f[0].focus(); }
    }
    function _onClick(e) {
        var t = e.target;
        if (!_dlg || !t) return;
        if (t === _dlg) { close(); return; }
        var c = t.closest ? t.closest('[data-wx-close], [data-wx-copy], [data-wx-guide]') : null;
        if (!c) return;
        if (c.hasAttribute('data-wx-close')) { close(); return; }
        if (c.hasAttribute('data-wx-copy')) {
            var s = text(_lastBuild), nav = G.navigator;
            try { if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') nav.clipboard.writeText(s); } catch (er) { /* clipboard optional */ }
            c.textContent = 'Copied';
            return;
        }
        if (c.hasAttribute('data-wx-guide')) {
            var route = _lastBuild && _lastBuild.route;
            close(true);
            var H = G.WTS_help;
            try { if (H && H.dock && H.dock.open(null, { section: 'results' })) return; if (H && typeof H.open === 'function') H.open(route); } catch (er2) { /* help optional */ }
        }
    }
    function _onCancel(e) { if (e && e.preventDefault) e.preventDefault(); close(); }
    function isOpen() { return !!(_dlg && _dlg.parentNode); }
    function close(noFocus) {
        var d = _dlg;
        _dlg = null;
        if (!d) return false;
        try { if (d.open && typeof d.close === 'function') d.close(); } catch (e) { /* not modal */ }
        if (d.parentNode) d.parentNode.removeChild(d);
        var o = _opener; _opener = null;
        if (!noFocus) { var b = o || _byId('pgExplainBtn'); if (b && typeof b.focus === 'function') { try { b.focus(); } catch (e2) { /* ignore */ } } }
        return true;
    }
    function open(route) {
        var d = _doc();
        var ex = build(route || _cur);
        if (!d || !d.createElement || !d.body) return ex;
        close(true);
        _css();
        var dlg = d.createElement('dialog');
        dlg.id = 'wts_explain_dlg';
        dlg.className = 'rp-skip';
        dlg.setAttribute('data-rp-nosnap', '');
        dlg.setAttribute('role', 'dialog');
        dlg.setAttribute('aria-modal', 'true');
        dlg.setAttribute('aria-labelledby', 'wts_explain_title');
        dlg.innerHTML = _html(ex);
        dlg.addEventListener('keydown', _onKey);
        dlg.addEventListener('click', _onClick);
        dlg.addEventListener('cancel', _onCancel);
        d.body.appendChild(dlg);
        _dlg = dlg;
        _opener = d.activeElement && d.activeElement !== d.body ? d.activeElement : _byId('pgExplainBtn');
        var modal = false;
        try { if (typeof dlg.showModal === 'function') { dlg.showModal(); modal = true; } } catch (e) { modal = false; }
        if (!modal) dlg.setAttribute('open', '');
        var first = dlg.querySelector('[data-wx-close]');
        if (first && typeof first.focus === 'function') { try { first.focus(); } catch (e3) { /* ignore */ } }
        return ex;
    }

    // ── namespace (object identity kept: files that pushed onto WTS_explain.queue before this one are drained at read time) ──
    ns.VERSION = VERSION; ns.ORDER = ORDER.slice(); ns.NOTE = NOTE; ns.WITHHELD = WITHHELD; ns.queue = queue;
    ns.register = function (route, provider) { var ok = _reg(route, provider); return { ok: ok, errors: ok ? [] : ['a route and a provider function are needed'], warnings: [] }; };
    ns.has = has; ns.syncHeader = syncHeader; ns.build = build; ns.open = open; ns.close = close; ns.isOpen = isOpen; ns.text = text;
    ns.current = function () { return _cur; };
    delete ns.NOT_BUILT;
    G.WTS_explain = ns;
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_explain'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }

    // W0-C4: the four listeners (no other) — results that arrive after the header sync point
    var d0 = _doc();
    function resync() { try { syncHeader(); } catch (e) { /* optional */ } }
    if (d0 && typeof d0.addEventListener === 'function') {
        d0.addEventListener('wts:autosaved', resync);
        d0.addEventListener('wts:job-done', resync);
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('prism:fit-updated', resync);
        window.addEventListener('prism:dfit-updated', resync);
    }
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_explain, bad = [];
    if (!X || typeof X.build !== 'function' || typeof X.syncHeader !== 'function') bad.push('namespace');
    else if (X.has('help') !== false) bad.push('help page never shows the button');
    if (bad.length && typeof console !== 'undefined') console.error('[49-calc-explain.js self-test] ' + bad.join('; '));
})();
