// =============================================================================
// WTS — 49-calc-methods.js  (Round 9; data module: no page in window.WTS_calcRegistry)
// -----------------------------------------------------------------------------
// Release 5.0, lane L5 — the METHODS REGISTER (docs/V5-PLAN.md §3.5, §4.5; frozen fixture tests/_v5-l5-shapes.js).
//
// One place that says, for every calculation method or model assumption in the app, whether it is verified against a published
// worked example, provisional, or an engineering assumption, where it is used, whether it is a default and which test pins it.
//
// QUEUE PATTERN (works from any round, before or after this file loads — files of Rounds 3, 5 and 8 push before Round 9):
//   var G = typeof window !== 'undefined' ? window : globalThis;
//   G.WTS_methods = G.WTS_methods || { queue: [] };
//   (G.WTS_methods.register || function (e) { G.WTS_methods.queue.push(e); })(entry);
// register() only queues; the queue is drained when the register is READ (list / badge / render), never at load, so late files
// (Round 10) are included. Entry {key, module, title, status:'verified'|'provisional'|'assumption', kind:'method'|'assumption', source,
// test, usedBy[], isDefault}; collected rows also carry `from`.
//
// RULES (fixture COLLECT_RULES)
//   R-M1 the D17 tables are COLLECTED at read time, never copied into this file: the Well Performance table (WTS_wp_vlp.METHOD_TABLE, which
//        wellperf-validate.js reads too), the Well Dynamics table (WTS_wd_engine.METHOD_TABLE + METHODS, read by welldyn-validate.js),
//        PRiSM_pvt_corrInfo (16-pvt) and PRiSM_dfit_cal (49-calc-dfit-cal, generated).
//   R-M2 every verified:false key of those tables is listed (methods-register completeness test).
//   R-M3 status 'verified' needs a test (else it is listed provisional with warning NO_TEST <key>); a default never has status
//        provisional where an alternative with status verified exists (D17 test).
//   R-M4 duplicate keys: the first registration wins; warning DUP <key>.
// Status mapping of the collected tables (recorded in docs/V5-PLAN.md §10.5): Well Performance pinned | verified → verified (a pinned row without a test = user data → assumption), pending →
// provisional, format → assumption (a file format, no method); Well Dynamics true → verified, 'identity' / 'as …' → verified with the
// identity / consistency test that pins it (the underlying correlation keeps its own row), false → provisional; PRiSM_pvt_corrInfo
// verified:false → provisional; PRiSM_dfit_cal cell met → verified (calibrated on the generated synthetic benchmark — the label the DFIT page
// shows as calibrated), otherwise provisional.
// Files with no 5.0 owner (Chemical Injection, DFIT 56–58, Build-up, Gas Lift Quick Design, 53 / 55) are registered CENTRALLY below
// (CENTRAL; from 'register', note "central table …"), read against their own exported metadata where it exists — no edit to those files.
//
// PUBLIC: window.WTS_methods = { queue, register(entry), list(filter?) → entry[], warnings() → string[], badge(key) → {status, label, key},
//                                 render(el), PROVISIONAL, VERSION }
// No timers, polling or function wrapping. Pure except render(el) (DOM) — nothing runs at load except the namespace assignment.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var PROVISIONAL = 'provisional — not verified against a published example';
    var VERIFIED_LABEL = 'verified against a published example';
    var VERSION = 'methods-1';
    var STATUS = { verified: 1, provisional: 1, assumption: 1 };

    G.WTS_methods = G.WTS_methods || { queue: [] };          // keep the object other files already pushed into — never reassign it
    var M = G.WTS_methods;
    if (!Array.isArray(M.queue)) M.queue = [];
    if (M.NOT_BUILT) delete M.NOT_BUILT;                       // the Wave-0 stub (if it loaded first) is replaced
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_methods'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }

    var REG = {}, ORDER = [], WARN = [];                       // drained registrations (persist across list() calls)

    function _s(v, n) { v = v == null ? '' : String(v); return n && v.length > n ? v.slice(0, n) : v; }
    function _key(k) { return _s(k).trim().toLowerCase().replace(/[^a-z0-9_.\-]+/g, '_').slice(0, 64); }
    function _esc(s) { return _s(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _norm(e, from) {
        e = e || {};
        var st = STATUS[e.status] ? e.status : 'provisional';
        return { key: _key(e.key), module: _s(e.module || _key(e.key).split('.')[0], 40), title: _s(e.title || e.key, 80),
            status: st, kind: e.kind === 'assumption' ? 'assumption' : (e.kind === 'method' ? 'method' : (st === 'assumption' ? 'assumption' : 'method')),
            source: _s(e.source, 400), test: e.test ? _s(e.test, 160) : null,
            usedBy: Array.isArray(e.usedBy) ? e.usedBy.map(function (x) { return _s(x, 40); }) : [],
            isDefault: e.isDefault === true, from: from || e.from || 'register', note: e.note ? _s(e.note, 300) : '' };
    }
    // R-M3 / R-M4 applied to one entry against a map; returns the stored entry or null
    function _add(map, order, warn, e, from) {
        var n = _norm(e, from);
        if (!n.key) { warn.push('NO_KEY'); return null; }
        if (map[n.key]) { warn.push('DUP ' + n.key); return null; }
        if (n.status === 'verified' && !n.test) { n.status = 'provisional'; warn.push('NO_TEST ' + n.key); }
        map[n.key] = n; order.push(n.key);
        return n;
    }
    function _drain() {
        var q = M.queue;
        while (q.length) { var e = q.shift(); try { _add(REG, ORDER, WARN, e, 'register'); } catch (err) { WARN.push('BAD_ENTRY'); } }
    }

    // ── collectors (R-M1): each returns rows in entry shape, recomputed on every read ─────────────────────────────────────────────
    function _wpDefaults() {
        var d = {}, V = G.WTS_wp_vlp, D = G.WTS_wp_model && G.WTS_wp_model.DEFAULTS;
        if (V && typeof V.defaultCorr === 'function') ['oil', 'gas', 'condensate', 'water', 'waterinj', 'gasinj'].forEach(function (t) { try { var x = V.defaultCorr(t); if (x && x.key) d['corr.' + x.key] = true; } catch (e) { /* ignore */ } });
        if (D) {
            if (D.system && D.system.corr && D.system.corr.line) d['corr.' + D.system.corr.line] = true;
            if (D.res && D.res.model) d['ipr.' + D.res.model] = true;
        }
        d['well.minCurvature'] = true;                          // the survey is always resolved by minimum curvature
        return d;
    }
    function _wpTitle(kind, key) {
        try {
            if (kind === 'corr' && G.WTS_flowline_corr && G.WTS_flowline_corr[key] && G.WTS_flowline_corr[key].label) return G.WTS_flowline_corr[key].label;
            if (kind === 'ipr' && G.WTS_wp_ipr && G.WTS_wp_ipr.REGISTRY && G.WTS_wp_ipr.REGISTRY[key] && G.WTS_wp_ipr.REGISTRY[key].label) return G.WTS_wp_ipr.REGISTRY[key].label;
        } catch (e) { /* ignore */ }
        return 'Well Performance ' + kind + ' ' + key;
    }
    function collectWellperf() {
        var T = G.WTS_wp_vlp && G.WTS_wp_vlp.METHOD_TABLE; if (!Array.isArray(T)) return [];
        var D = _wpDefaults();
        return T.map(function (b) {
            // a pinned row without a test is user data (the emulsion table): listed as an assumption, not a method
            var st = (b.status === 'pinned' || b.status === 'verified') ? (b.test ? 'verified' : 'assumption') : (b.status === 'format' ? 'assumption' : 'provisional');
            return { key: 'wellperf.' + b.kind + '.' + b.key, module: 'wellperf', title: _wpTitle(b.kind, b.key), status: st,
                kind: st === 'assumption' ? 'assumption' : 'method', source: b.source, test: b.test || null, usedBy: ['wellperf'],
                isDefault: !!D[b.kind + '.' + b.key], ref: b.kind + ':' + b.key, gateStatus: b.status };
        });
    }
    function collectWelldyn() {
        var E = G.WTS_wd_engine, T = E && E.METHOD_TABLE, MM = (E && E.METHODS) || {}; if (!Array.isArray(T)) return [];
        return T.map(function (m) {
            var shipped = MM[m.key] ? MM[m.key].verified : m.verified;
            var st = shipped === false ? 'provisional' : 'verified';
            return { key: 'welldyn.' + m.key, module: 'welldyn', title: (MM[m.key] && MM[m.key].label) || m.key, status: st, kind: 'method',
                source: m.source, test: shipped === false ? null : (m.test || null), usedBy: ['welldyn'],
                isDefault: !m.never, ref: m.key,
                note: typeof shipped === 'string' ? 'verified ' + shipped : (m.never ? 'never active in a default run' : '') };
        });
    }
    function collectPvt() {
        var I = G.PRiSM_pvt_corrInfo; if (!I || typeof I !== 'object') return [];
        return Object.keys(I).sort().map(function (k) {
            var e = I[k] || {};
            return { key: 'pvt.corr.' + k, module: 'pvt', title: e.label || k, status: e.verified === true ? 'verified' : 'provisional', kind: 'method',
                source: e.ref || '', test: e.verified === true ? (e.test || null) : null, usedBy: ['wellperf', 'prism'], isDefault: false, ref: k };
        });
    }
    function collectDfitCal() {
        var C = G.PRiSM_dfit_cal, H = C && C.hitRate; if (!H || typeof H !== 'object') return [];
        var out = [];
        Object.keys(H).sort().forEach(function (mode) {
            var row = H[mode]; if (!row || typeof row !== 'object') return;
            Object.keys(row).sort().forEach(function (lab) {
                var c = row[lab]; if (!c || typeof c !== 'object') return;
                var met = C.calibrated === true && c.met === true;
                out.push({ key: 'dfit.cal.' + mode + '.' + lab, module: 'dfit', title: 'DFIT closure confidence label ' + mode + ' / ' + lab + (typeof c.p === 'number' ? ' (hit rate ' + (100 * c.p).toFixed(1) + ' %, n ' + c.n + ')' : ''),
                    status: met ? 'verified' : 'provisional', kind: 'method', source: 'own synthetic benchmark (' + (C.n || '?') + ' cases, out of fold; table ' + (C.version || '') + ') — calibration, not a published example',
                    test: met ? 'dfit-cal.test.js CA1' : null, usedBy: ['prism'], isDefault: true, ref: mode + '.' + lab });
            });
        });
        return out;
    }
    // ── CENTRAL: modules with no 5.0 owner (no edit to their files); read against their exported metadata where it exists ──────────
    function collectCentral() {
        var rows = [
            { key: 'cheminj.thi.jt', module: 'cheminj', title: 'THI design: real-gas J-T drop × 1.10 and a 10 °F margin (design factors)', status: 'assumption', kind: 'assumption',
              source: 'decided defaults of the Chemical Injection plan (engineering choice)', test: null, usedBy: ['cheminj', 'hydrate'], isDefault: true },
            { key: 'cheminj.pump.air', module: 'cheminj', title: 'Air-driven liquid pump as the default pump in classified areas', status: 'assumption', kind: 'assumption',
              source: 'decided default (H1) of the Chemical Injection plan', test: null, usedBy: ['cheminj'], isDefault: true },
            { key: 'gaslift.rp11v6', module: 'gaslift', title: 'Gas Lift Quick Design: API RP 11V6 valve spacing', status: 'provisional', kind: 'method',
              source: 'API RP 11V6 spacing — hand calculations and an independent RK4 gas column only, no published worked example checked', test: null, usedBy: ['gaslift', 'wellperf'], isDefault: true },
            { key: 'dfit.closure.consensus', module: 'dfit', title: 'DFIT closure consensus (families F0–F4, single | range)', status: 'provisional', kind: 'method',
              source: 'Nolte G-function and the closure-method families F0–F4 — no published worked example pinned', test: null, usedBy: ['prism'], isDefault: true },
            { key: 'dfit.leakoff.type', module: 'dfit', title: 'DFIT leak-off type classification (rule scores, no confidence)', status: 'provisional', kind: 'method',
              source: 'rule scores, right in 16.4 % of the 900 benchmark cases', test: null, usedBy: ['prism'], isDefault: true },
            { key: 'dfit.aca.kh', module: 'dfit', title: 'DFIT after-closure p_i bracket and kh/μ or k bounds', status: 'provisional', kind: 'method',
              source: 'Nolte after-closure linear / radial lines and impulse lines — no published worked example pinned', test: null, usedBy: ['prism'], isDefault: true },
            { key: 'dfit.pumping.viscous', module: 'dfit', title: 'KGD / radial pumping pressures: viscous term (similarity constants)', status: 'provisional', kind: 'method',
              source: 'KGD / radial similarity pumping-pressure terms — constants pending verification', test: null, usedBy: ['prism'], isDefault: false },
            { key: 'dfit.minimodel', module: 'dfit', title: 'Lumped leak-off mini-model (Γ primary; apparent toughness not a rock property)', status: 'provisional', kind: 'method',
              source: 'approximate lumped model — no published example', test: null, usedBy: ['prism'], isDefault: false },
            { key: 'dfit.hfunction', module: 'dfit', title: 'DFIT h-function plot (deferred to 3.4b, gate G6)', status: 'provisional', kind: 'method',
              source: 'h-function definition not verified against the cited source', test: null, usedBy: ['prism'], isDefault: false },
            { key: 'dfit.buildupcheck', module: 'dfit', title: 'DFIT ↔ Build-up cross-check tolerances (factor 3)', status: 'assumption', kind: 'assumption',
              source: 'tolerances assumed (no published benchmark)', test: null, usedBy: ['prism', 'buildup'], isDefault: true },
            { key: 'buildup.perfskin', module: 'buildup', title: 'Build-up: perforation skin split (hidden until its coefficient table is verified)', status: 'provisional', kind: 'method',
              source: 'Karakas & Tariq (1991) table — see prism.skin.karakastariq', test: null, usedBy: ['buildup'], isDefault: false },
            { key: 'buildup.twophase', module: 'buildup', title: 'Build-up: two-phase near-well skin (review flag only)', status: 'assumption', kind: 'assumption',
              source: 'engineering screening rule', test: null, usedBy: ['buildup'], isDefault: true },
            { key: 'prism.autointerp.labels', module: 'prism', title: 'Automatic build-up interpretation confidence labels (calibration table, file 55)', status: 'provisional', kind: 'method',
              source: 'own synthetic benchmark of 1,683 build-ups — single-build-up bounds below target', test: null, usedBy: ['prism', 'buildup'], isDefault: true },
            { key: 'prism.autointerp.iarf', module: 'prism', title: 'Automatic IARF window = the earliest plateau', status: 'assumption', kind: 'assumption',
              source: 'engineering choice (the longest window is reported too)', test: null, usedBy: ['prism', 'buildup'], isDefault: true }
        ];
        // read against the exported metadata: the h-function gate flag (56) and the file-55 calibration flag
        try { var hf = G.PRiSM_dfit_hFn && G.PRiSM_dfit_hFn.gate; if (hf && hf.verified === true) rows[8].status = 'verified'; } catch (e) { /* ignore */ }
        try { var ac = G.PRiSM_autoInterpCal; if (ac && ac.calibrated === true) rows[12].note = 'table calibrated:true (cal-1); the headline medium label misses its Wilson bound'; } catch (e) { /* ignore */ }
        // the frozen `from` vocabulary has no 'central': these rows are registrations made by this file (from 'register'), marked in the note
        rows.forEach(function (r) { r.note = 'central table (no 5.0 owner of the module file)' + (r.note ? '; ' + r.note : ''); });
        return rows;
    }
    var COLLECTORS = [['wellperf-gate', collectWellperf], ['welldyn-gate', collectWelldyn], ['pvt-corrInfo', collectPvt], ['dfit-cal', collectDfitCal], ['register', collectCentral]];

    // the full register: drained registrations first (they win a duplicate), then each collected table, in this order
    function _all() {
        _drain();
        var map = {}, order = [], warn = WARN.slice();
        ORDER.forEach(function (k) { map[k] = REG[k]; order.push(k); });
        COLLECTORS.forEach(function (c) {
            var rows; try { rows = c[1]() || []; } catch (e) { warn.push('COLLECT_FAILED ' + (c[1] === collectCentral ? 'central' : c[0])); rows = []; }
            rows.forEach(function (r) { var n = _add(map, order, warn, r, c[0]); if (n && r.ref) n.ref = r.ref; if (n && r.gateStatus) n.gateStatus = r.gateStatus; });
        });
        return { map: map, order: order, warnings: warn };
    }
    function _copy(e) { var o = {}; Object.keys(e).forEach(function (k) { o[k] = Array.isArray(e[k]) ? e[k].slice() : e[k]; }); return o; }

    M.register = function (entry) { M.queue.push(entry); return true; };
    M.list = function (filter) {
        var A = _all(), f = filter || {};
        return A.order.map(function (k) { return A.map[k]; }).filter(function (e) {
            if (f.module && e.module !== f.module) return false;
            if (f.status && e.status !== f.status) return false;
            if (f.kind && e.kind !== f.kind) return false;
            if (f.from && e.from !== f.from) return false;
            if (typeof f.isDefault === 'boolean' && e.isDefault !== f.isDefault) return false;
            return true;
        }).map(_copy);
    };
    M.warnings = function () { return _all().warnings; };
    M.badge = function (key) {
        var A = _all(), e = A.map[_key(key)];
        if (!e) return { key: _key(key), status: null, label: '' };
        return { key: e.key, status: e.status, label: e.status === 'verified' ? VERIFIED_LABEL : PROVISIONAL, kind: e.kind };
    };
    // the register view: a table with module / status / default filters, "where used" and "pinned by" columns (Help page + dashboard link)
    M.render = function (el) {
        if (!el || typeof el !== 'object') return { ok: false, errors: ['no element'], warnings: [] };
        var all = M.list(), mods = {};
        all.forEach(function (e) { mods[e.module] = (mods[e.module] || 0) + 1; });
        var st = el.__wtsMethodsFilter || { module: '', status: '', def: '' };
        function opt(v, l, cur) { return '<option value="' + _esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + _esc(l) + '</option>'; }
        function rows() {
            return all.filter(function (e) {
                return (!st.module || e.module === st.module) && (!st.status || e.status === st.status) && (!st.def || (st.def === 'yes') === e.isDefault);
            });
        }
        function draw() {
            var R = rows(), cnt = { verified: 0, provisional: 0, assumption: 0 };
            R.forEach(function (e) { cnt[e.status]++; });
            var h = '<div class="card" id="wm_root"><div class="card-title">Methods register</div>' +
                '<div class="fg"><div class="fg-item"><label for="wm_mod">Module</label><select id="wm_mod" data-wm="module">' + opt('', 'All modules', st.module) +
                Object.keys(mods).sort().map(function (m) { return opt(m, m + ' (' + mods[m] + ')', st.module); }).join('') + '</select></div>' +
                '<div class="fg-item"><label for="wm_st">Status</label><select id="wm_st" data-wm="status">' + opt('', 'All', st.status) + opt('verified', 'Verified', st.status) +
                opt('provisional', 'Provisional', st.status) + opt('assumption', 'Assumption', st.status) + '</select></div>' +
                '<div class="fg-item"><label for="wm_def">Default</label><select id="wm_def" data-wm="def">' + opt('', 'All', st.def) + opt('yes', 'Defaults only', st.def) + opt('no', 'Options only', st.def) + '</select></div></div>' +
                '<div class="rbox"><div class="rbox-title">' + R.length + ' entries · ' + cnt.verified + ' verified · ' + cnt.provisional + ' provisional · ' + cnt.assumption + ' assumptions</div>' +
                '<div style="overflow-x:auto"><table class="dtable"><thead><tr><th>Method</th><th>Module</th><th>Status</th><th>Kind</th><th>Default</th><th>Where used</th><th>Pinned by</th><th>Source</th></tr></thead><tbody>' +
                R.map(function (e) {
                    return '<tr><td>' + _esc(e.title) + '<br><small>' + _esc(e.key) + '</small></td><td>' + _esc(e.module) + '</td><td>' + (e.status === 'verified' ? '✓ verified' : (e.status === 'assumption' ? 'assumption' : 'provisional')) +
                        '</td><td>' + _esc(e.kind) + '</td><td>' + (e.isDefault ? 'yes' : '') + '</td><td>' + _esc(e.usedBy.join(', ')) + '</td><td>' + _esc(e.test || '—') + '</td><td>' + _esc(e.source) + '</td></tr>';
                }).join('') + '</tbody></table></div></div>' +
                '<div><b>Notes</b> "Provisional" means ' + _esc(PROVISIONAL) + '. An assumption is an engineering choice, not a method. "Verified" needs a test that reproduces a published worked example (or, for a calibrated label, the app\'s own benchmark). The list is collected from the method tables at the moment it is shown.</div></div>';
            el.innerHTML = h;
        }
        draw();
        if (!el.__wtsMethodsBound && typeof el.addEventListener === 'function') {
            el.__wtsMethodsBound = true;
            el.addEventListener('change', function (ev) {
                var t = ev && ev.target, k = t && t.getAttribute && t.getAttribute('data-wm'); if (!k) return;
                st[k] = t.value; el.__wtsMethodsFilter = st; draw();
            });
        }
        el.__wtsMethodsFilter = st;
        return { ok: true, errors: [], warnings: [], n: all.length };
    };
    M.PROVISIONAL = PROVISIONAL; M.VERSION = VERSION; M.STATUS = Object.keys(STATUS);
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, M = G.WTS_methods;
    if (!M || typeof M.badge !== 'function') return;
    var b = M.badge('__no_such_key__');
    if ((!b || b.status !== null) && typeof console !== 'undefined') console.warn('[49-calc-methods self-test] badge');
})();
