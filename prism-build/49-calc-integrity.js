// =============================================================================
// WTS — 49-calc-integrity.js  (Round 9; plug-in page, route `integrity`, ids ig_*)
// -----------------------------------------------------------------------------
// Release 5.2 "Test string and well integrity", lane 5.2/L1 (docs/V5X-PLAN.md §5.2.5, §5.2.8; fixture tests/_v5x-52-shapes.js ROUTE / STORAGE /
// RBOX_TITLES). The Well Integrity page: a hidden member of the host hub __NAV_HUBS.tubulars "Casing & Integrity" (members casing, integrity; the
// hub row takes the casing slot, so Well Test & Flowlines keeps 7 visible rows). It reads the one well model (wts_wellperf_model through
// WTS_wp_model.read(): survey, strings, perforations, p̄r) and its additive 5.2 integrity sub-keys; it adds no strings table of its own.
// Tabs ① Well & pipe · ② Load cases · ③ Limit plot · ④ Test string (WTS_integrity_ext.tsf, lane 5.2/L2) · ⑤ Annulus pressure
// (WTS_integrity_ext.apb, lane 5.2/L3) · ⑥ Summary. The tabs switch INPUT panes only: every result box sits in #ig_res below them, always shown,
// so the report, the Quick Report snapshot and the "Well Integrity Check" template (block list = the frozen .rbox-titles) see all of them.
// Model-backed controls sit in data-no-persist panes (their one store is the well model, written through WTS_integrity_page.write); page
// scalars (ig_plotStr) autosave to wts_page_integrity. window.calcIntegrity() publishes WTS_state.integrity {ok, verdict, governing:[…],
// apb:{worst}, ts}; it recalculates on wts:unit-system-changed and wts:wellperf-model-changed (event driven, no timer).
// Release 6.1: sub-key `ct` (coiled tubing check; tab ④, WTS_integrity_ext.wct in 49-calc-integ-ctui.js). With a record the Integrity summary has one row
// for it and WTS_state.integrity.ct = {verdict, governing}; without one nothing on this page differs from 6.0.
// Extensions: WTS_integrity_ext[name] = {tabHtml(n), render(ctx), act(a, btn), change(el), notes(), csv(), reset()} called in name order at call
// time; ctx = {model, loads, triaxial, state, box(name) → #ig_res_<name>, units}; their errors are logged and never break the page.
// FINAL at Wave 0 (kept byte-unchanged by 5.2/L1; fixture STORAGE.write, record §5.2.14 W0-C4): window.WTS_integrity_page.read() / .write(patch) —
// the ONE writer of the 5.2 sub-keys of wts_wellperf_model.integrity: read the stored integrity record, replace only the named 5.2 sub-keys,
// keep every other key (the 5.0 annuli / scp / fgSource and v52), refuse with INTEGRITY_TOO_BIG (nothing written, no event) when the merged record
// is above the 24 kB cap, else WTS_wp_model.write({integrity}) (which fires wts:wellperf-model-changed), then dispatch document
// 'wts:integrity-changed' {keys}. Lanes 5.2/L2 and 5.2/L3 call it at call time; the 5.0 Well Performance card keeps its own
// read-clone-write of the whole record, which preserves the 5.2 sub-keys.
// window.WTS_integrity_ext is merge-created (the two extension files sort before this one). No timers, polling or function wrapping.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var SUB_KEYS = ['df', 'ratings', 'fluids', 'packer', 'loads', 'steps', 'apb', 'annT', 'ct'];

    // ── FINAL: the integrity sub-key writer (contract STORAGE.write) ─────────────────────────────────────────────────────────────────
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function read() {
        var M = G.WTS_wp_model; var m = null;
        try { m = M && typeof M.read === 'function' ? M.read() : null; } catch (e) { m = null; }
        return m && _isObj(m.integrity) ? _clone(m.integrity) : null;
    }
    function write(patch) {
        var Mm = G.WTS_wp_model;
        if (!Mm || typeof Mm.write !== 'function') return { ok: false, code: 'MISSING_ENGINE', errors: ['the well model is not loaded'], warnings: [], keys: [] };
        if (!_isObj(patch)) return { ok: false, code: 'NO_KEYS', errors: ['nothing to write'], warnings: [], keys: [] };
        var keys = Object.keys(patch).filter(function (k) { return SUB_KEYS.indexOf(k) !== -1; });
        if (!keys.length) return { ok: false, code: 'NO_KEYS', errors: ['nothing to write (5.2 integrity sub-keys: ' + SUB_KEYS.join(', ') + ')'], warnings: [], keys: [] };
        var R = read() || { v: 1 };
        keys.forEach(function (k) { if (patch[k] === undefined || patch[k] === null) delete R[k]; else R[k] = _clone(patch[k]); });
        R.v52 = 1;
        // over the 24 kB cap WTS_wp_model.write would answer ok and DROP the whole integrity key (5.0 annuli and SCP log included):
        // refuse here instead — nothing is written and no event fires
        var IV = G.WTS_wp_integrity, cap = (IV && IV.CAP_BYTES > 0) ? IV.CAP_BYTES : 24576, bytes = JSON.stringify(R).length;
        if (IV && typeof IV.validateRec === 'function') { try { var vr = IV.validateRec(R); if (vr && vr.ok === false && vr.code !== 'NOT_BUILT') bytes = Math.max(bytes, cap + 1); else if (vr && vr.bytes > 0) bytes = vr.bytes; } catch (e) { /* the size rule below still applies */ } }
        if (bytes > cap) return { ok: false, code: 'INTEGRITY_TOO_BIG', errors: ['integrity: ' + Math.round(bytes / 1024) + ' kB is above the 24 kB limit — nothing was written'], warnings: [], keys: keys, bytes: bytes };
        // (5.2 integration) the page treats a write through this writer as its own (no extension reset, no repaint of panes ① / ②)
        var PG = G.WTS_integrity_page, r;
        PG.busy = (PG.busy || 0) + 1;
        try { r = Mm.write({ integrity: R }); } finally { PG.busy -= 1; }
        if (r && r.ok && typeof document !== 'undefined' && document && typeof document.dispatchEvent === 'function') {
            var ev = null, detail = { keys: keys.slice() };
            try {
                if (typeof CustomEvent === 'function') ev = new CustomEvent('wts:integrity-changed', { detail: detail });
                else if (document.createEvent) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent('wts:integrity-changed', false, false, detail); }
            } catch (e) { ev = null; }
            if (ev) { try { document.dispatchEvent(ev); } catch (e) { /* a listener's error never breaks the write */ } }
        }
        return Object.assign({}, r || {}, { keys: keys });
    }
    G.WTS_integrity_page = G.WTS_integrity_page || {};
    G.WTS_integrity_page.read = read;
    G.WTS_integrity_page.write = write;
    G.WTS_integrity_page.SUB_KEYS = SUB_KEYS.slice();
    G.WTS_integrity_ext = G.WTS_integrity_ext || {};   // merge, never replace (the extension files load first)

    // ── the Well Integrity page (lane 5.2/L1; docs/V5X-PLAN.md §5.2.5) ───────────────────────────────────────────────────────────────
    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    if (G.WTS_calcRegistry.integrity && !G.WTS_calcRegistry.integrity.NOT_BUILT) return;
    var PROVISIONAL = 'provisional — not verified against a published example';
    var SCREEN = 'screening — not a design certification';
    var TABS = [[1, '① Well & pipe'], [2, '② Load cases'], [3, '③ Limit plot'], [4, '④ Test string'], [5, '⑤ Annulus pressure'], [6, '⑥ Summary']];
    var RB = { ratings: 'Pipe ratings', casing: 'Load cases — casing', tubing: 'Load cases — tubing', tri: 'Triaxial check', summary: 'Integrity summary' };
    var CASE_IDS = ['tleak', 'test', 'gts', 'inj', 'shut', 'evac', 'tubEvac'];
    var CASE_LAB = { tleak: 'Tubing leak', test: 'Annulus pressure test', gts: 'Gas to surface', inj: 'Injection', shut: 'Shut-in on oil', evac: 'Full evacuation', tubEvac: 'Tubing evacuated' };
    var CASE_LONG = Object.assign({}, CASE_LAB, { tubEvac: 'Tubing evacuated, no pressure on the annulus' });      // 6.6: the case leaves annulus pressure out, and says so
    var KIND_LAB = { burst: 'burst', collapse: 'collapse', axial: 'axial', tri: 'triaxial (von Mises)', tension: 'tension', triaxial: 'triaxial (von Mises)', pressure: 'pressure', open: 'open' };
    var VERD = { ok: '✓', fail: '✗', needsRating: '⚠', warn: '⚠' };
    var GRADE_LIST = ['H40', 'J55', 'K55', 'N80', 'L80', 'C90', 'T95', 'C110', 'P110', 'Q125'];
    var ST = { tab: 1, plot: null, L: null, T: null, M: null, selfWrite: false, msg: '' };

    // V52-D10: the k / U / gradient categories, add-if-absent exactly as 49-calc-wellperf.js _cats() registers them (either file may run first)
    (function _cats() {
        var U = G.WTS_units, C = U && U.CATEGORIES;
        if (!C) return;
        function add(k, iu, il, f, mu, ml) { if (!C[k]) C[k] = { imperial: { unit: iu, label: il, factor: f, offset: 0 }, metric: { unit: mu, label: ml, factor: 1, offset: 0 } }; }
        add('pressureGradient', 'psi/ft', 'psi/ft', 6.894757 / 0.3048, 'kPa/m', 'kPa/m');
        add('heatTransferCoef', 'Btu/hr/ft2/F', 'Btu/hr·ft²·°F', 5.678263, 'W/m2/K', 'W/m²·K');
        add('thermalConductivity', 'Btu/hr/ft/F', 'Btu/hr·ft·°F', 1.730735, 'W/m/K', 'W/m·K');
        add('tempDiff', 'dF', '°F', 5 / 9, 'dC', '°C');
    })();

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _byId(id) { return (typeof document !== 'undefined' && document && document.getElementById) ? document.getElementById(id) : null; }
    function _U() { return G.WTS_units; }
    function _metric() { var U = _U(); return !!(U && typeof U.getSystem === 'function' && U.getSystem() === 'metric'); }
    function _hasCat(c) { var U = _U(); return !!(U && U.CATEGORIES && U.CATEGORIES[c]); }
    function _dv(v, c) { var U = _U(); return (_fin(v) && c && _metric() && _hasCat(c) && U.convertCategory) ? U.convertCategory(v, c, 'imperial', 'metric') : v; }
    function _lab(c, imp) { var U = _U(); return (c && _metric() && _hasCat(c)) ? U.CATEGORIES[c].metric.label : imp; }
    function _fmt(v, d) {
        if (v == null || !_fin(v)) return '—';
        var s = typeof G.WTS_fmtNum === 'function' ? G.WTS_fmtNum(v, 0, d == null ? 2 : d) : Number(v).toFixed(d == null ? 2 : d);
        return s === '-0' ? '0' : s;
    }
    function _u(v, c, d) { return _fmt(_dv(v, c), d); }   // a value in the display units with the app number format
    function _parse(s) {
        if (s == null) return null; s = String(s).trim(); if (s === '') return null;
        var x = typeof G.WTS_parseNumber === 'function' ? G.WTS_parseNumber(s) : parseFloat(s.replace(',', '.'));
        return _fin(x) ? x : null;
    }
    function _model() { var Mm = G.WTS_wp_model; try { return Mm && typeof Mm.read === 'function' ? Mm.read() : null; } catch (e) { return null; } }
    function _I(M) { return M && M.integrity && typeof M.integrity === 'object' ? M.integrity : {}; }
    function _NS() { return G.WTS_wp_integrity || {}; }
    function _exts() { var X = G.WTS_integrity_ext; if (!X || typeof X !== 'object') return []; return Object.keys(X).sort().map(function (k) { return { name: k, x: X[k] }; }).filter(function (e) { return e.x && typeof e.x === 'object'; }); }
    function _ext(fn) {
        var args = Array.prototype.slice.call(arguments, 1), out = [];
        _exts().forEach(function (e) { if (typeof e.x[fn] !== 'function') return; try { out.push(e.x[fn].apply(e.x, args)); } catch (err) { if (typeof console !== 'undefined') console.warn('[integrity] extension ' + e.name + '.' + fn + ': ' + (err && err.message)); out.push(null); } });
        return out;
    }

    // ── inputs (model-backed controls live in data-no-persist panes: the well model is their only store) ───────────────────────────
    function _num(id, label, val, cat, imp, extra) {
        return '<div class="fg-item"><label for="' + id + '"' + _short(id) + '>' + _esc(label) + (imp ? ' (' + _esc(imp) + ')' : '') + '</label><input type="number" step="any" inputmode="decimal" id="' + id + '" value="' + (_fin(val) ? val : '') + '"' + (cat ? ' data-ig-cat="' + cat + '"' : '') + (extra || '') + '></div>';
    }
    function _sel(id, label, opts, cur) {
        return '<div class="fg-item' + (opts.some(function (o) { return o[1].length > 20; }) ? ' ig-long' : '') + '"><label for="' + id + '"' + _short(id) + '>' + _esc(label) + '</label><select id="' + id + '">' + opts.map(function (o) { return '<option value="' + _esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + _esc(o[1]) + '</option>'; }).join('') + '</select></div>';
    }
    var SHORT = { ig_pk_md: 'Packer depth MD', ig_pk_so: 'Slack-off (landed only)', ig_fl_pk: 'Packer fluid', ig_fl_mud: 'Mud behind the casing', ig_ld_ptest: 'Annulus test pressure', ig_ld_pinj: 'Injection P, surface', ig_ld_injppg: 'Injected fluid density', ig_ld_sithp: 'SITHP, if known', ig_ld_evac: 'Evacuated to MD', ig_ld_toc: 'Top of cement MD', ig_ld_sisrc: 'SITHP from test', ig_df_tension: 'Tension (yield)', ig_df_triaxial: 'Triaxial', ig_plotStr: 'String' };
    function _short(id) { return SHORT[id] ? ' data-short="' + _esc(SHORT[id]) + '"' : ''; }
    function _ratingRow(I, i) { return (Array.isArray(I.ratings) ? I.ratings : []).filter(function (r) { return r && +r.str === i; })[0] || null; }
    function _pane1(M) {
        var I = _I(M), S = M && M.well && Array.isArray(M.well.strings) ? M.well.strings : [], fl = I.fluids || {}, pk = I.packer || {}, NS = _NS();
        var F = NS.FLUIDS_52 || {};
        var h = '<div class="card"><div class="card-title">Strings from the well model</div>';
        if (!S.length) h += '<div class="info-bar" id="ig_empty">The well model has no strings yet. Describe the survey, tubing and casing in Nodal Analysis, or press Take from, Casing &amp; Tubing.</div>';
        else {
            h += '<div class="wp-tw" style="overflow-x:auto"><table class="dtable" data-no-stack><thead><tr><th>#</th><th>String</th><th>OD × ID (in)</th><th>MD (' + _esc(_lab('length', 'ft')) + ')</th><th>Grade</th>' +
                '<th>Burst (' + _esc(_lab('pressure', 'psi')) + ', blank = Barlow)</th><th>Collapse (' + _esc(_lab('pressure', 'psi')) + ', entered)</th><th>Tension (' + _esc(_lab('force', 'lbf')) + ', blank = body yield)</th></tr></thead><tbody>';
            S.forEach(function (s, i) {
                var r = _ratingRow(I, i) || {}, g = r.grade || '';
                h += '<tr><td>' + (i + 1) + '</td><td>' + _esc(s.kind || '') + '</td><td>' + _fmt(+s.od, 3) + ' × ' + _fmt(+s.id, 3) + '</td><td>' + _u(s.topMd, 'length', 0) + ' – ' + _u(s.botMd, 'length', 0) + '</td>' +
                    '<td><select id="ig_r_' + i + '_grade" aria-label="String ' + (i + 1) + ', grade"><option value="">—</option>' + GRADE_LIST.map(function (k) { return '<option value="' + k + '"' + (k === g ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></td>' +
                    '<td><input type="number" step="any" inputmode="decimal" id="ig_r_' + i + '_burst" data-ig-cat="pressure" aria-label="String ' + (i + 1) + ', burst rating" value="' + (r.source && r.source !== 'barlow' && _fin(r.burst_psi) ? r.burst_psi : '') + '"></td>' +
                    '<td><input type="number" step="any" inputmode="decimal" id="ig_r_' + i + '_coll" data-ig-cat="pressure" aria-label="String ' + (i + 1) + ', collapse rating" value="' + (_fin(r.collapse_psi) ? r.collapse_psi : '') + '"></td>' +
                    '<td><input type="number" step="any" inputmode="decimal" id="ig_r_' + i + '_ten" data-ig-cat="force" aria-label="String ' + (i + 1) + ', tension rating" value="' + (_fin(r.tension_lbf) ? r.tension_lbf : '') + '"></td></tr>';
            });
            h += '</tbody></table></div><div class="ig-line rp-skip">Tension: blank = pipe body. A weaker joint: type its strength.</div>';
        }
        h += '<div class="ig-edit"><button type="button" class="wts-b" data-act="gowp" title="Opens the well of Nodal Analysis: survey, strings and perforations are entered there">Edit strings in Nodal Analysis</button></div></div>';
        h += '<div class="card" data-help="packer"><div class="card-title">Packer</div><div class="fg wts-line">' +
             _num('ig_pk_md', 'Packer depth MD, blank = the gas-lift packer or the tubing shoe', pk.md, 'length', 'ft') +
             _num('ig_pk_bore', 'Seal bore', _fin(pk.bore_in) ? pk.bore_in : null, 'lengthSmall', 'in') +
             _sel('ig_pk_type', 'Packer type', [['free', 'Free (seals free to move)'], ['anchored', 'Anchored'], ['landed', 'Landed (locator, free upward)']], pk.type || 'free') +
             _num('ig_pk_so', 'Slack-off (landed packer only)', _fin(pk.slackoff_lbf) ? pk.slackoff_lbf : null, 'force', 'lbf') +
             _num('ig_pk_margin', 'Seal margin', _fin(pk.margin_ft) ? pk.margin_ft : null, 'length', 'ft', ' placeholder="' + _u(2, 'length', _metric() ? 1 : 0) + '" title="Empty: ' + _u(2, 'length', _metric() ? 1 : 0) + ' ' + _esc(_lab('length', 'ft')) + ' is taken (assumed)"') + '</div></div>';
        h += '<div class="card ig-wideu" data-help="fluids"><div class="card-title">Fluids</div><div class="fg wts-line">' +
             _num('ig_fl_pk', 'Packer fluid density', _fin(fl.packer_ppg) ? fl.packer_ppg : F.packer_ppg, 'densityLiquid', 'ppg') +
             _num('ig_fl_mud', 'Mud behind the casing at landing', _fin(fl.mudBehind_ppg) ? fl.mudBehind_ppg : F.mudBehind_ppg, 'densityLiquid', 'ppg') +
             _sel('ig_fl_backup', 'Burst back-up', [['fluid', 'Fluid gradient'], ['pore', 'Pore pressure (p̄r over the perforation depth)']], fl.backup || 'fluid') +
             _num('ig_fl_bk', 'Back-up gradient', _fin(fl.backup_psift) ? fl.backup_psift : F.backup_psift, 'pressureGradient', 'psi/ft') +
             _num('ig_fl_gas', 'Gas gradient', _fin(fl.gas_psift) ? fl.gas_psift : F.gas_psift, 'pressureGradient', 'psi/ft') +
             _num('ig_fl_oil', 'Oil gradient', _fin(fl.oil_psift) ? fl.oil_psift : F.oil_psift, 'pressureGradient', 'psi/ft') + '</div></div>';
        return h;
    }
    function _pane2(M) {
        var I = _I(M), L = I.loads || {}, df = Object.assign({}, _NS().DF_52 || {}, I.df || {}), use = Array.isArray(L.use) ? L.use : CASE_IDS;
        var h = '<div class="card"><div class="card-title">Load cases</div><div class="fg ig-ticks">' +
            CASE_IDS.map(function (k) { return '<div class="fg-item"><label for="ig_use_' + k + '">' + _esc(CASE_LONG[k]) + '</label><input type="checkbox" id="ig_use_' + k + '"' + (use.indexOf(k) !== -1 ? ' checked' : '') + '></div>'; }).join('') + '</div><div class="fg wts-line">' +
            _num('ig_ld_ptest', 'Annulus test pressure', L.pTest_psig, 'pressureG', 'psig') +
            _num('ig_ld_pinj', 'Injection pressure at surface', L.pInj_psig, 'pressureG', 'psig') +
            _num('ig_ld_injppg', 'Injected fluid density, blank = packer fluid', L.injFluid_ppg, 'densityLiquid', 'ppg') +
            _num('ig_ld_sithp', 'SITHP override, blank = shut-in solve or p̄r column', L.sithp_psig, 'pressureG', 'psig') +
            _num('ig_ld_evac', 'Evacuation level (MD), blank = full', L.evacTo_ft, 'length', 'ft') +
            _num('ig_ld_toc', 'Top of cement (MD), a check point', L.tocMd, 'length', 'ft') + '</div>' +
            '<div class="fg wts-line">' + _sel('ig_ld_sisrc', 'SITHP from a Test Data Sheet shut-in period', _sisrcOpts(L.sithpFrom), L.sithpFrom || '') +
            '</div></div>';
        h += '<div class="card" data-help="factors"><div class="card-title">Design factors (assumed, editable)</div><div class="fg wts-line ig-two">' +
            _num('ig_df_burst', 'Burst', df.burst, null, '') + _num('ig_df_collapse', 'Collapse', df.collapse, null, '') +
            _num('ig_df_tension', 'Tension (body yield)', df.tension, null, '') + _num('ig_df_triaxial', 'Triaxial (von Mises)', df.triaxial, null, '') + '</div></div>';
        return h;
    }
    function _schematic(M, L) {
        var WB = G.WTS_wp_well, V = G.WTS_wp_view;
        if (!M || !L || !L.ok || !WB || typeof WB.build !== 'function' || typeof WB.schematic !== 'function' || !V || typeof V.schematic !== 'function') return '';
        try {
            var W = WB.build(M.well, { res: M.res }); if (!W || !W.ok) return '';
            var S = WB.schematic(W, null); if (!S || S.ok === false) return '';
            var marks = [], at = {};
            if (L.packer && _fin(L.packer.md)) marks.push({ md: L.packer.md, kind: 'packer', label: 'packer' });
            L.cases.forEach(function (c) { var g = c.governing; if (!g) return; var k = Math.round(g.md); (at[k] = at[k] || []).push(CASE_LAB[c.id] + ' ' + KIND_LAB[g.kind].split(' ')[0] + (g.sf == null ? ' (rating needed)' : ' SF ' + _fmt(g.sf, 2))); });
            // a number at each depth; what governs there is listed under the sketch (the texts were longer than the sketch is wide)
            var keys = Object.keys(at).sort(function (a, b) { return a - b; });
            keys.forEach(function (k, i) { marks.push({ md: +k, kind: 'tick', label: String(i + 1) }); });
            var out = V.schematic(S, { prop: 'none', width: 420, height: 520, marks: marks, deviation: true, fmt: { md: function (v) { return _u(v, 'length', 0) + ' ' + _lab('length', 'ft'); } } });
            return out && out.svg ? '<div class="rp-skip" id="ig_sch" style="max-width:440px">' + out.svg + '<div class="info-bar">Governing depth of each load case marked on the strings of the well model' + (keys.length ? ':' : '.') +
                keys.map(function (k, i) { return '<div><b>' + (i + 1) + '</b> ' + _esc(_u(+k, 'length', 0) + ' ' + _lab('length', 'ft') + ' MD: ' + at[k].join('; ')) + '</div>'; }).join('') + '</div></div>' : '';
        } catch (e) { return ''; }
    }
    // how full each string is on the limit plot: its highest von Mises stress over the limit, the fullest first; a string without a grade has no envelope
    function _tight(L) {
        var by = {}; (L && L.cases || []).forEach(function (c) { c.pts.forEach(function (p) { if (_fin(p.sf.tri) && p.sf.tri > 0 && !(by[c.strIdx] >= L.df.triaxial / p.sf.tri)) by[c.strIdx] = L.df.triaxial / p.sf.tri; }); });
        return Object.keys(by).map(function (k) { return { idx: +k, r: by[k] }; }).sort(function (a, b) { return b.r - a.r || a.idx - b.idx; });
    }
    // the string on the plot: the one picked on this visit, else the one that governs
    function _plotIdx(L) {
        var S = L && L.strings || [], has = function (i) { return i !== null && S.some(function (s) { return s.idx === i; }); }, t = _tight(L)[0];
        return has(ST.plot) ? ST.plot : t && has(t.idx) ? t.idx : has(L && L.production) ? L.production : S[0] ? S[0].idx : null;
    }
    function _pane3(L) {
        var opts = (L && L.strings ? L.strings : []).map(function (s) { return [String(s.idx), 'String ' + (s.idx + 1) + ' — ' + s.kind + ' ' + _fmt(+s.od_in, 3) + '"']; });
        if (!opts.length) opts = [['', '—']];
        return '<div class="card"><div class="card-title">Limit plot</div><div class="fg wts-line">' + _sel('ig_plotStr', 'String on the plot', opts, _plotIdx(L) === null ? opts[0][0] : String(_plotIdx(L))) + '</div>' +
            _schematic(ST.M, L) + '</div>';
    }
    function _pane6() {
        return '';      // nothing to enter: the summary itself stands on this tab
    }
    function _scalar(id) { var e = _byId(id); return e ? e.value : null; }
    // the SITHP source choice is stored in the well model (integrity.loads.sithpFrom, 5.2 review fix); a stored period that is gone stays listed
    function _sisrcOpts(cur) {
        var o = [['', 'No (override / solve / p̄r column)']].concat(_tlShutins().map(function (p) { return ['testlog:' + p.id, 'Shut-in ' + p.id + ': ' + _u(p.whp, 'pressureG', 0) + ' ' + _lab('pressureG', 'psig')]; }));
        if (cur && !o.some(function (x) { return x[0] === cur; })) o.push([cur, 'Shut-in ' + String(cur).slice(8) + ' (not found on the Test Data Sheet)']);
        return o;
    }
    function _tlShutins() {
        var TL = G.WTS_testlog, out = [];
        if (!TL || typeof TL.periods !== 'function' || typeof TL.compute !== 'function') return out;
        try {
            var per = TL.periods() || [], R = null;
            per.forEach(function (p) {
                if (!p || p.kind !== 'shutin' || !Array.isArray(p.rows) || !p.rows.length) return;
                // the stored rows (compute() without rows answers "rows must be an array"; 5.2 review fix)
                if (!R) { var c = TL.compute(typeof TL.rows === 'function' ? TL.rows() : [], typeof TL.setup === 'function' ? TL.setup() : {}); R = c && c.rows ? c.rows : []; }
                var row = R[p.rows[p.rows.length - 1]];
                if (row && _fin(row.whp_psig)) out.push({ id: p.id, whp: row.whp_psig });
            });
        } catch (e) { /* no Test Data Sheet */ }
        return out;
    }

    // ── results ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _rrow(l, v) { return '<div class="rrow"><span class="rl">' + _esc(l) + '</span><span class="rv">' + v + '</span></div>'; }
    function _src(s) { return { barlow: 'Barlow 87.5 % wall', user: 'entered', table: 'table', bodyYield: 'body yield' }[s] || '—'; }
    function _ratingsBox(L) {
        var h = '<div class="rbox" data-wts-pane="1"><div class="rbox-title">' + RB.ratings + '</div>';
        h += '<div class="ig-tw"><table class="dtable"><thead><tr><th>String</th><th>Grade / Yp (' + _esc(_lab('pressure', 'psi')) + ')</th><th>Burst (' + _esc(_lab('pressure', 'psi')) + ')</th><th>Collapse (' + _esc(_lab('pressure', 'psi')) + ')</th><th>Tension (' + _esc(_lab('force', 'lbf')) + ')</th><th>Weight (lb/ft)</th></tr></thead><tbody>';
        L.strings.forEach(function (s) {
            h += '<tr><td>' + (s.idx + 1) + ' ' + _esc(s.kind) + ' ' + _fmt(+s.od_in, 3) + '"' + (s.role === 'production' ? ' (production)' : '') + '</td><td>' + _esc(s.grade || '—') + ' / ' + _u(s.Yp_psi, 'pressure', 0) + '</td>' +
                '<td>' + _u(s.burst_psi, 'pressure', 0) + ' (' + _src(s.burstSource) + ')</td>' +
                '<td>' + (s.collapse_psi > 0 ? _u(s.collapse_psi, 'pressure', 0) + ' (' + _src(s.collapseSource) + ')' : '⚠ collapse rating needed') + '</td>' +
                '<td>' + _u(s.tension_lbf, 'force', 0) + ' (' + _src(s.tensionSource) + ')</td><td>' + _fmt(s.lbft, 2) + (s.weightSource === 'area' ? ' (plain-end steel)' : '') + '</td></tr>';
        });
        h += '</tbody></table></div>';
        L.strings.forEach(function (s) {
            h += _rrow('String ' + (s.idx + 1) + ' axial at the top (as landed)', _u(s.Ftop_lbf, 'force', 0) + ' ' + _esc(_lab('force', 'lbf')) + ' · σ_a ' + _u(s.sigmaAtop_psi, 'pressure', 0) + ' ' + _esc(_lab('pressure', 'psi')) +
                (s.sfAxialTop != null ? ' · SF ' + _fmt(s.sfAxialTop, 2) : '') + ' · effective (buoyancy ' + _fmt(s.BF, 4) + ', information) ' + _u(s.FeffTop_lbf, 'force', 0) + ' ' + _esc(_lab('force', 'lbf')));
        });
        if (_noSurvey(ST.M)) h += _rrow('Well path', 'no survey: vertical well assumed');
        h += _rrow('Packer', L.packer.md != null ? _u(L.packer.md, 'length', 0) + ' ' + _esc(_lab('length', 'ft')) + ' MD (' + _esc({ integrity: 'entered', 'lift.gl.packerMd': 'gas-lift packer of the well model', tubingShoe: 'tubing shoe' }[L.packer.source] || '') + ')' : '—');
        h += _rrow('SITHP (gas to surface)', L.sithp != null ? _u(L.sithp, 'pressureG', 0) + ' ' + _esc(_lab('pressureG', 'psig')) + ' — source ' + _esc(_siSrc(L.sithpSource)) : '—');
        if (L.sithpShut != null) h += _rrow('SITHP (shut-in on oil)', _u(L.sithpShut, 'pressureG', 0) + ' ' + _esc(_lab('pressureG', 'psig')) + ' — source ' + _esc(_siSrc(L.sithpShutSource)));
        h += _flagLines(L, 'ratings');
        if (L.strings.some(function (s) { return !(s.collapse_psi > 0); })) h += '<div>⚠ collapse rating needed: no collapse rating is derived — enter one per string (the collapse standard is not in the app).</div>';
        h += '</div>';
        return h;
    }
    function _noSurvey(M) { var s = M && M.well && Array.isArray(M.well.survey) ? M.well.survey : []; return !(s.length && +s[s.length - 1][0] > 0); }
    function _siSrc(s) { if (!s) return '—'; if (/^testlog:/.test(s)) return 'Test Data Sheet ' + s.slice(8); return { user: 'entered override', shutIn: 'shut-in solve of the well model', prColumn: 'p̄r minus a fluid column' }[s] || s; }
    function _keyPts(c) {   // the surface, the packer / shoe ends and the governing point — the full list is in the CSV
        var P = c.pts, out = [P[0]], g = c.governing;
        if (g) { var gp = P.filter(function (p) { return p.md === g.md; })[0]; if (gp && out.indexOf(gp) === -1) out.push(gp); }
        if (out.indexOf(P[P.length - 1]) === -1) out.push(P[P.length - 1]);
        return out.sort(function (a, b) { return a.md - b.md; });
    }
    function _sfTxt(p) {
        return ['burst', 'collapse', 'axial', 'tri'].filter(function (k) { return k in p.sf; }).map(function (k) { var v = p.sf[k]; return KIND_LAB[k].split(' ')[0] + ' ' + (v == null ? 'n/a' : _fmt(v, 2)); }).join(' · ');
    }
    function _casesBox(L, kind) {
        var C = L.cases.filter(function (c) { return kind === 'tubing' ? /^tubing/.test(c.string) : !/^tubing/.test(c.string); });
        var h = '<div class="rbox ig-cases" data-wts-pane="2"><div class="rbox-title">' + (kind === 'tubing' ? RB.tubing : RB.casing) + '</div>' + _notRun(L).filter(function (x) { return x.box === kind; }).map(function (x) { return '<div>⚠ ' + _esc(CASE_LAB[x.id] + ': not checked, type the ' + (x.id === 'test' ? 'annulus test pressure' : 'injection pressure') + ' or take off its tick.') + '</div>'; }).join('');
        if (!C.length) return h + _flagLines(L, kind) + '<div>ℹ No ' + kind + ' load case (see the warnings in the summary).</div></div>';
        var pu = _esc(_lab('pressureG', 'psig')), du = _esc(_lab('pressure', 'psi'));
        h += '<div class="ig-tw ig-every"><table class="dtable"><thead><tr><th>Case</th><th>MD (' + _esc(_lab('length', 'ft')) + ')</th><th>p_i (' + pu + ')</th><th>p_o (' + pu + ')</th><th>ΔP (' + du + ')</th><th>Axial (' + _esc(_lab('force', 'lbf')) + ')</th><th>VME (' + du + ')</th><th>Safety factors</th><th></th></tr></thead><tbody>';
        C.forEach(function (c) {
            _keyPts(c).forEach(function (p, j) {
                h += '<tr><td>' + (j === 0 ? _esc(CASE_LONG[c.id] + (c.string === 'casingBelowPacker' ? ' (below the packer)' : '')) : '') + '</td><td>' + _u(p.md, 'length', 0) + '</td><td>' + _u(p.pi, 'pressureG', 0) + '</td><td>' + _u(p.po, 'pressureG', 0) + '</td><td>' + _u(p.dp, 'pressure', 0) +
                    '</td><td>' + _u(p.Fa, 'force', 0) + '</td><td>' + _u(p.vme, 'pressure', 0) + '</td><td>' + _sfTxt(p) + '</td><td>' + (VERD[p.verdict] || '') + '</td></tr>';
            });
        });
        h += '</tbody></table></div>';
        C.forEach(function (c) {
            var g = c.governing;
            h += _rrow(CASE_LONG[c.id] + (c.string === 'casingBelowPacker' ? ' (below the packer)' : '') + ' — governing', g ? (VERD[c.verdict] || '') + ' ' + KIND_LAB[g.kind] + ' at ' + _u(g.md, 'length', 0) + ' ' + _esc(_lab('length', 'ft')) + ' MD, SF ' + (g.sf == null ? 'n/a (rating needed)' : _fmt(g.sf, 3) + ' vs DF ' + _fmt(g.df, 2)) : '—');
        });
        return h + _flagLines(L, kind) + '</div>';
    }
    // a case that is ticked and has no pressure: said where its result would stand, and nothing passes over it
    function _notRun(L) { var I = _I(ST.M).loads || {}, use = Array.isArray(I.use) ? I.use : CASE_IDS; return !(L && L.ok) ? [] : [['test', 'pTest_psig', 'casing'], ['inj', 'pInj_psig', 'tubing']].filter(function (x) { return use.indexOf(x[0]) !== -1 && !_fin(I[x[1]]); }).map(function (x) { return { id: x[0], box: x[2] }; }); }
    // 6.6: entries that cannot be, or that a reader has to know, in the units of the header; each stands in the box it belongs to
    var FLAG_BOX = { RATING_OVER: 'ratings', RATING_HIGH: 'ratings', PACKER_LOW: 'ratings', LIGHT_FLUID: 'ratings', HEAVY_FLUID: 'ratings', HOT: 'ratings', DF_LOW: 'casing', DF_CEMENT: 'casing', SITHP_LOW: 'casing', EMPTY_TEST: 'tubing', INJ_FLUID: 'tubing' };
    function _pu(v, c) { return _u(v, c, 0) + ' ' + _lab(c, c === 'force' ? 'lbf' : c === 'pressureG' ? 'psig' : 'psi'); }
    function _pipeName(o) { return _u(o.od, 'lengthSmall', _metric() ? 1 : 3) + ' ' + _lab('lengthSmall', 'in') + (_fin(o.lbft) ? ' ' + _fmt(o.lbft, 1) + ' lb/ft' : '') + (o.grade ? ' ' + o.grade : ''); }
    function _tooMuch(o) {
        var c = o.what === 'tension' ? 'force' : 'pressure';
        return _pu(o.v, c) + ' is more than this pipe can hold (' + _pipeName(o) + (o.what === 'burst' ? ' with its full wall yields at ' : ' yields at ') + _pu(o.body, c) + '): check the entry';
    }
    // the end is rounded down, so that the depth in the message is one that is taken
    function _packerLow(o) { var d = _u(o.md, 'length', 0) === _u(o.end, 'length', 0) ? 2 : 0, k = Math.pow(10, d), e = Math.floor(_dv(o.end, 'length') * k + 1e-6) / k; return 'The packer at ' + _u(o.md, 'length', d) + ' ' + _lab('length', 'ft') + ' is below the end of the ' + o.of + ' (' + _fmt(e, d) + ' ' + _lab('length', 'ft') + '): check the depth'; }
    // a fluid no well holds: the entry is refused, a stored one is not used
    var HEAVY = { packer: 'packer fluid', mud: 'behind the casing', 'back-up': 'back-up gradient', gas: 'gas gradient', oil: 'oil gradient', inj: 'injected fluid' };
    function _heavyV(of, v) { return of === 'packer' || of === 'mud' || of === 'inj' ? _u(v, 'densityLiquid', 2) + ' ' + _lab('densityLiquid', 'ppg') : _u(v, 'pressureGradient', 3) + ' ' + _lab('pressureGradient', 'psi/ft'); }
    function _heavy(of, v) { return _heavyV(of, v) + ' ' + HEAVY[of] + ' is heavier than any well fluid: check the entry'; }
    function _flagText(f) {
        var ppg = function (v) { return _u(v, 'densityLiquid', 2) + ' ' + _lab('densityLiquid', 'ppg'); }, c = f.what === 'tension' ? 'force' : 'pressure';
        switch (f.code) {
            case 'RATING_OVER': return '✗ String ' + (f.str + 1) + ', ' + f.what + ': ' + _tooMuch(f) + '. ' + (f.used > 0 ? 'Worked out with ' + _pu(f.used, c) + '.' : 'It is not used.');
            case 'RATING_HIGH': return '⚠ String ' + (f.str + 1) + ': the ' + f.what + ' rating of ' + _pu(f.v, c) + ' is above the ' + (f.what === 'tension' ? 'yield of the pipe body, ' : f.what === 'collapse' ? 'pressure at which this pipe yields, ' : 'API value of ') + _pu(f.api, c) + ': from the maker\'s certificate?';
            case 'PACKER_LOW': return '✗ ' + _packerLow(f) + '.';
            case 'LIGHT_FLUID': return f.of === 'mud' ? '⚠ ' + ppg(f.v) + ' behind the casing is lighter than any mud: collapse is checked with almost no outside pressure. Fresh water is ' + ppg(8.33) + '.'
                : '⚠ ' + ppg(f.v) + ' packer fluid is lighter than any liquid used for it: Tubing evacuated is checked with almost no outside pressure. Fresh water is ' + ppg(8.33) + '.';
            case 'HEAVY_FLUID': return '✗ ' + _heavy(f.of, f.v) + '. Worked out with ' + _heavyV(f.of, f.used) + '.';
            case 'HOT': return '⚠ Ratings are for cold pipe. Steel loses about 3 % of its strength per ' + _u(100, 'tempDiff', 0) + ' ' + _lab('tempDiff', '°F') + ' (rule of thumb): at ' + _u(f.T, 'temperature', 0) + ' ' + _lab('temperature', '°F') + ' about ' + _fmt(Math.ceil(f.loss * 100 - 1e-9), 0) + ' % less. Type ratings lower by as much, and a triaxial design factor ' + _fmt(Math.ceil(100 / (1 - f.loss) - 100 - 1e-9), 0) + ' % higher.';
            case 'DF_LOW': return '✗ ' + _dfLow(f.k, f.v) + ' Worked out with ' + _fmt(f.used, 2) + '.';
            case 'DF_CEMENT': return '⚠ Collapse factor ' + _fmt(f.v, 2) + ' is below 1: only for pipe held by cement.';
            case 'SITHP_LOW': return '⚠ SITHP ' + _pu(f.v, 'pressureG') + ' is ' + _pu(f.model - f.v, 'pressure') + ' below the shut-in pressure of the well model (' + _pu(f.model, 'pressureG') + ', tubing full of gas).';
            case 'EMPTY_TEST': return '⚠ With the annulus test pressure of ' + _pu(f.p, 'pressureG') + ' on an empty string the collapse safety factor is ' + _sfBelow(f.sf, f.df) + ', below ' + _fmt(f.df, 2) + '. Do not hold it on an empty string.';
            case 'INJ_FLUID': return 'ℹ Injection is worked out with ' + ppg(f.ppg) + ' fluid in the tubing' + (f.own ? '.' : ' (the packer fluid).');
        }
        return '';
    }
    function _dfLow(k, v) { var m = k === 'collapse' ? 0.8 : 1, d = 3; while (d < 9 && Number(v.toFixed(d)) >= m) d++; return 'Design factor ' + _fmt(v, d) + ' (' + k + ') is below ' + _fmt(k === 'collapse' ? 0.8 : 1, 1) + ': the pipe would be loaded above its rating. Type ' + (k === 'collapse' ? _fmt(1, 0) + ', or ' + _fmt(0.8, 1) + ' at least for pipe held by cement.' : '1 or more.'); }
    function _sfBelow(sf, df) { var t = _fmt(sf, 2); return t === _fmt(df, 2) ? _fmt(Math.floor(sf * 1000) / 1000, 3) : t; }
    function _flagLines(L, box) { return (L.flags || []).filter(function (f) { return FLAG_BOX[f.code] === box; }).map(function (f) { return '<div>' + _esc(_flagText(f)) + '</div>'; }).join(''); }
    // the one verdict on the worst annulus, for the tab, the tile, the table and the lines of the summary: 'fail' | 'needsRating' | 'warn' (within its limit, with warnings to read) | 'ok'
    function _annVerdict(w) { return w.verdict === 'fail' ? 'fail' : w.verdict === 'needsRating' || w.unsure ? 'needsRating' : w.verdict === 'warn' ? 'warn' : 'ok'; }
    // every check of the page in one list, the worst first: failures by SF over DF, then what is open, then passes (6.6)
    function _allChecks(L, state) {
        var out = [], put = function (o) { o.ratio = _fin(o.sf) ? o.sf / o.df : o.verdict === 'ok' ? 1e9 : null; out.push(o); }, t = state.tsf, w = state.apb && state.apb.worst, c = state.ct, ap = _I(ST.M).apb;
        L.cases.forEach(function (x) { var g = x.governing; if (g) put({ kind: g.kind, sf: g.sf, df: g.df, verdict: x.verdict, tab: '2', c: x, md: g.md }); });
        if (t && t.verdict) {
            var m = t.worst, open = t.verdict === 'open' || (t.verdict === 'needsRating');
            put({ name: 'Test string' + (m ? ', step ' + m.id : ''), at: m ? KIND_LAB[m.kind] + ' ' + (m.md < 1 ? 'at the top' : Math.abs(m.md - t.pkMd) < 1 ? 'above the packer' : 'at ' + _u(m.md, 'length', 0) + ' ' + _lab('length', 'ft')) : 'not worked out',
                  kind: m ? m.kind : 'open', sf: open && !(m && t.verdict === 'fail') ? null : m ? m.sf : null, df: m ? m.df : 1, verdict: t.verdict === 'open' ? 'needsRating' : t.verdict, tab: '4', need: t.verdict === 'open' ? 'the test string is not worked out' : 'a rating for the test string', group: 'test string' });
        }
        if (w && w.name && !w.open && (w.verdict === 'fail' || (ap && Array.isArray(ap.chain) && ap.chain.length))) {
            var av = _annVerdict(w), un = av === 'needsRating';
            put({ name: 'Annulus ' + w.name, at: _pu(w.pMax_psig, 'pressureG') + (_fin(w.allowable) ? ' on ' + _pu(w.allowable, 'pressure') + ' allowed' : ''), kind: 'pressure', sf: un ? null : _fin(w.allowable) && w.pMax_psig > 0 ? Math.max(0, w.allowable) / w.pMax_psig : null, df: 1,
                  verdict: av, tab: '5', need: w.unsure ? 'the pressure of annulus ' + w.name : 'a rating or a limit for annulus ' + w.name, group: 'annulus ' + w.name });
        }
        if (c && c.verdict) {
            var g2 = c.governing, bad = c.verdict === 'fail', op = !bad && c.verdict !== 'ok';
            put({ name: 'Coiled tubing', at: !g2 ? 'see its own box' : KIND_LAB[g2.kind] + (_fin(g2.md) ? ' at ' + _u(g2.md, 'length', 0) + ' ' + _lab('length', 'ft') : ''), kind: g2 ? g2.kind : 'open', sf: g2 && !op ? g2.sf : null, df: g2 ? g2.df : 1, verdict: bad ? 'fail' : op ? 'needsRating' : 'ok', tab: '4',
                  need: 'the coiled tubing check: see its box', group: 'coiled tubing' });
        }
        var rank = { fail: 0, needsRating: 1 }, rk = function (x) { return x.verdict in rank ? rank[x.verdict] : 2; };
        return out.map(function (x, i) { return [x, i]; }).sort(function (a, b) { return rk(a[0]) - rk(b[0]) || (a[0].ratio === null ? -1 : a[0].ratio) - (b[0].ratio === null ? -1 : b[0].ratio) || a[1] - b[1]; }).map(function (x) { return x[0]; });
    }
    var DOUBT = { RATING_OVER: 'a rating', PACKER_LOW: 'the packer depth', LIGHT_FLUID: 'a fluid weight', HEAVY_FLUID: 'a fluid weight', DF_LOW: 'a design factor' };
    // the verdict of the whole page → {verdict, says}: says = null where the words of the load cases stand alone, as before
    function _verdict(L, all) {
        var ext = all.filter(function (x) { return x.name; }), bad = all.filter(function (x) { return x.verdict === 'fail'; }), open = ext.filter(function (x) { return x.verdict === 'needsRating' && !(L.verdict === 'needsRating' && x.need === 'a rating for the test string'); });
        var dub = (L.flags || []).filter(function (f) { return !f.ok; }).map(function (f) { return DOUBT[f.code]; }).filter(function (t, i, a) { return a.indexOf(t) === i; });
        if (bad.length) { var ln = bad.some(function (x) { return x.name; }); return { verdict: 'fail', says: !ln ? null : '✗ Not every check on this page passes: ' + (bad.some(function (x) { return !x.name; }) ? ['load cases'] : []).concat(bad.filter(function (x) { return x.name; }).map(function (x) { return x.group; })).join(', ') }; }
        if (dub.length) return { verdict: 'warn', says: '⚠ No pass is given: check ' + dub.join(', ') };
        if (L.verdict === 'needsRating' || open.length) return { verdict: 'needsRating', says: !open.length ? null : '⚠ Still open, so no pass: ' + (L.verdict === 'needsRating' ? [_needText(L) || 'a rating is needed'] : []).concat(open.map(function (x) { return x.need; })).join('; ') };
        var ann = ext.filter(function (x) { return x.verdict === 'warn'; }), nr = _notRun(L);
        if (L.verdict === 'ok' && (ann.length || nr.length)) return { verdict: 'warn', says: '⚠ ' + ['Every check that was worked out holds'].concat(nr.length ? ['not checked, because the pressure is not typed: ' + nr.map(function (x) { return CASE_LAB[x.id]; }).join(', ')] : [], ann.map(function (x) { return x.name + ' only with warnings, read them on Annulus pressure'; })).join('; ') };
        return { verdict: L.verdict, says: null };
    }
    function _triBox(L, T, P) {
        var h = '<div class="rbox"><div class="rbox-title">' + RB.tri + '</div>';
        if (!T || !T.ok) return h.replace('class="rbox"', 'class="rbox" data-wts-pane="3"') + '<div>ℹ ' + _esc(T && T.errors ? T.errors[0] : 'No string to plot.') + '</div></div>';
        var worst = null; T.points.forEach(function (p) { if (!worst || p.ratio > worst.ratio) worst = p; });
        h = h.replace('class="rbox"', 'class="rbox" data-wts-pane="3"') + '<div class="chart-wrap"><canvas id="ig_tri_cv" title="The von Mises envelope at the triaxial design factor, the box of the single ratings (its collapse side only with a rating) and every load-case point; the dashed curve of the reduced yield is information only" width="640" height="360" role="img" aria-label="Triaxial limit plot of string ' + (P.idx + 1) + '"></canvas></div>';
        h += _rrow('String on the plot', (P.idx + 1) + ' ' + _esc(P.kind) + ' ' + _fmt(+P.od_in, 3) + '" — von Mises limit ' + _u(T.limit_psi, 'pressure', 0) + ' ' + _esc(_lab('pressure', 'psi')) + ' (Yp / DF ' + _fmt(T.df.triaxial, 2) + ')');
        if (worst) h += _rrow('Highest utilisation σ_vme / limit', _fmt(worst.ratio, 3) + ' at ' + _u(worst.md, 'length', 0) + ' ' + _esc(_lab('length', 'ft')) + ' MD');
        h += '<div>' + (worst && worst.ratio > 1 ? '✗ a load-case point lies outside the von Mises envelope' : '✓ every load-case point lies inside the von Mises envelope') + '</div>';
        if (!(T.box.collapse < 0)) h += '<div>⚠ collapse rating needed: the collapse side of the rating box is not drawn.</div>';
        _tight(L).forEach(function (x) { var s = x.r > 1 && x.idx !== P.idx && L.strings.filter(function (y) { return y.idx === x.idx; })[0]; if (s) h += '<div>✗ String ' + (s.idx + 1) + ' (' + _esc(s.kind) + ') lies outside its own envelope: ' + _fmt(x.r, 3) + ' of the limit. Pick it above.</div>'; });
        return h + '</div>';
    }
    function _needText(L) {   // what an open check is missing (a grade, a burst or a collapse rating), named per string
        var by = {}; (L.needs || []).forEach(function (n) { (by[n.what] = by[n.what] || []).push(n.str + 1); });
        return ['grade', 'burst rating', 'collapse rating'].filter(function (w) { return by[w]; }).map(function (w) { return w + ' needed (string ' + by[w].sort(function (a, b) { return a - b; }).join(', ') + ')'; }).join('; ');
    }
    // a fluid that is not taken is named as on its field, not by the key of the program
    var FL_NAME = { packer_ppg: ['ig_fl_pk', 'densityLiquid', 'ppg', 2], mudBehind_ppg: ['ig_fl_mud', 'densityLiquid', 'ppg', 2], backup_psift: ['ig_fl_bk', 'pressureGradient', 'psi/ft', 3], gas_psift: ['ig_fl_gas', 'pressureGradient', 'psi/ft', 3], oil_psift: ['ig_fl_oil', 'pressureGradient', 'psi/ft', 3] };
    function _wText(w) {
        var k = w.code === 'FLUID_DEFAULTED' ? (/^Fluid input (\w+)/.exec(w.msg) || [])[1] : null, n = k && FL_NAME[k], v = (_I(ST.M).fluids || {})[k], u; if (!n || !_fin(v)) return w.msg; u = ' ' + _lab(n[1], n[2]);
        return RULE[n[0]][0] + ' ' + _u(v, n[1], n[3]) + u + ' cannot be: ' + _u((_NS().FLUIDS_52 || {})[k], n[1], n[3]) + u + ' is used.';
    }
    function _summaryBox(L, C50, gov, V) {          // the inside of the box; written after the extensions have judged (6.6)
        var h = '<div class="rbox-title">' + RB.summary + '</div>';
        h += '<div class="ig-tw"><table class="dtable"><thead><tr><th>Check</th><th>Governing</th><th>SF</th><th>DF</th><th>Verdict</th></tr></thead><tbody>';
        gov.forEach(function (x) {
            if (x.name) { h += '<tr><td>' + _esc(x.name) + '</td><td>' + _esc(x.at) + '</td><td>' + (x.sf == null ? x.verdict === 'ok' ? 'no load' : 'n/a' : _fmt(x.sf, 3)) + '</td><td>' + _fmt(x.df, 2) + '</td><td>' + (VERD[x.verdict] || '') + '</td></tr>'; return; }
            h += '<tr><td>' + _esc(CASE_LONG[x.c.id] + ' — ' + (x.c.string === 'casingBelowPacker' ? 'casing below the packer' : x.c.string.replace(/:(\d+)/, function (m, i) { return ' string ' + (+i + 1); }))) + '</td><td>' + KIND_LAB[x.kind] + ' at ' + _u(x.md, 'length', 0) + ' ' + _esc(_lab('length', 'ft')) + '</td><td>' + (x.sf == null ? 'n/a' : _fmt(x.sf, 3)) + '</td><td>' + _fmt(x.df, 2) + '</td><td>' + (VERD[x.verdict] || '') + '</td></tr>';
        });
        (C50 && C50.annuli || []).forEach(function (a) {
            (a.limits || []).forEach(function (l) { h += '<tr><td>' + _esc('Annulus ' + a.name + ' limit — ' + l.kind) + '</td><td>at surface</td><td>' + _u(l.psi, 'pressure', 0) + ' ' + _esc(_lab('pressure', 'psi')) + '</td><td></td><td>' + (l.kind === a.governing ? 'governing (MAASP)' : '') + '</td></tr>'; });
        });
        h += '</tbody></table></div>';
        var first = gov[0];
        if (first && first.name) h += _rrow('Governing check', _esc(first.name + ', ' + first.at) + (first.sf == null ? first.verdict === 'ok' ? '' : ' — open' : ', SF ' + _fmt(first.sf, 3)));
        else if (first) h += _rrow('Governing check', _esc(CASE_LONG[first.c.id]) + ', ' + KIND_LAB[first.kind] + ' at ' + _u(first.md, 'length', 0) + ' ' + _esc(_lab('length', 'ft')) + ' MD' + (first.sf == null ? ' — ' + (first.kind === 'collapse' ? 'collapse rating' : first.kind === 'burst' ? 'burst rating or grade' : 'grade') + ' needed' : ', SF ' + _fmt(first.sf, 3)));
        h += '<div>' + (V.says ? _esc(V.says) : L.verdict === 'fail' ? '✗ at least one load case is below its design factor' : L.verdict === 'needsRating' ? '⚠ ' + _esc(_needText(L) || 'a rating is needed') + ' — those checks are open, never passed' : '✓ every load case is within its design factors') + ' (' + SCREEN + ').</div>';
        var wn = (L.warnings || []).filter(function (w) { return ['AXIAL_AS_LANDED', 'NO_TEST_PRESSURE', 'NO_INJ_PRESSURE'].indexOf(w.code) === -1; });      // the two cases without a pressure stand in the line above
        wn.slice(0, wn.some(function (w) { return w.code === 'INNER_STRING'; }) ? 7 : 6).forEach(function (w) { h += '<div>' + (/^⚠/.test(w.msg) ? '' : 'ℹ ') + _esc(_wText(w)) + '</div>'; });
        return h + _inputsUsed(L);
    }
    // the inputs behind the results, whatever tab is open (the report walker skips hidden input panes; 5.2 review fix)
    function _inputsUsed(L) {
        var I = _I(ST.M), Ld = I.loads || {}, pk = I.packer || {}, fl = L.fluids || {}, D = L.df || {}, h = '';
        var pu = ' ' + _esc(_lab('pressureG', 'psig')), g = function (v) { return _u(v, 'pressureGradient', 3) + ' ' + _esc(_lab('pressureGradient', 'psi/ft')); };
        var ld = [];
        ld.push('test ' + (_fin(Ld.pTest_psig) ? _u(Ld.pTest_psig, 'pressureG', 0) + pu : '—'));
        var inj = (L.flags || []).filter(function (x) { return x.code === 'INJ_FLUID'; })[0];      // the report has no lines with ℹ: the density in use stands here (6.6)
        ld.push('injection ' + (_fin(Ld.pInj_psig) ? _u(Ld.pInj_psig, 'pressureG', 0) + pu + (inj ? ' with ' + _u(inj.ppg, 'densityLiquid', 2) + ' ' + _esc(_lab('densityLiquid', 'ppg')) + (inj.own ? ' fluid' : ' fluid (the packer fluid)') : '') : '—'));
        ld.push('SITHP ' + (L.sithp != null ? _u(L.sithp, 'pressureG', 0) + pu + ' (' + _esc(_siSrc(L.sithpSource)) + ')' : '—'));
        if (_fin(Ld.evacTo_ft)) ld.push('evacuation to ' + _u(Ld.evacTo_ft, 'length', 0) + ' ' + _esc(_lab('length', 'ft')) + ' MD');
        if (_fin(Ld.tocMd)) ld.push('top of cement ' + _u(Ld.tocMd, 'length', 0) + ' ' + _esc(_lab('length', 'ft')) + ' MD');
        var use = Array.isArray(Ld.use) ? Ld.use : CASE_IDS;
        h += _rrow('Inputs — load cases', ld.join(' · ') + '; cases ' + _esc(CASE_IDS.filter(function (k) { return use.indexOf(k) !== -1 && L.cases.some(function (c) { return c.id === k; }); }).map(function (k) { return CASE_LAB[k]; }).join(', ') || 'none') + _esc(_notRun(L).map(function (x, i) { return (i ? ', ' : '; not checked, no pressure typed: ') + CASE_LAB[x.id]; }).join('')));
        h += _rrow('Inputs — design factors', ['burst', 'collapse', 'tension', 'triaxial'].map(function (k) { return k + ' ' + _fmt(D[k], 2); }).join(' / '));
        h += _rrow('Inputs — packer', (L.packer && L.packer.md != null ? _u(L.packer.md, 'length', 0) + ' ' + _esc(_lab('length', 'ft')) + ' MD' : '—') + ', ' + _esc(pk.type || 'free') +
            (_fin(pk.bore_in) ? ', seal bore ' + _u(pk.bore_in, 'lengthSmall', 3) + ' ' + _esc(_lab('lengthSmall', 'in')) : '') + (_fin(pk.slackoff_lbf) && pk.slackoff_lbf > 0 ? ', slack-off ' + _u(pk.slackoff_lbf, 'force', 0) + ' ' + _esc(_lab('force', 'lbf')) : ''));
        h += _rrow('Inputs — fluids', 'packer fluid ' + _u(fl.packer_ppg, 'densityLiquid', 2) + ' ' + _esc(_lab('densityLiquid', 'ppg')) + ', mud ' + _u(fl.mudBehind_ppg, 'densityLiquid', 2) + ' ' + _esc(_lab('densityLiquid', 'ppg')) +
            ', back-up ' + (fl.backup === 'pore' ? 'pore pressure' : g(L.gBack)) + ', gas ' + g(fl.gas_psift) + ', oil ' + g(fl.oil_psift));
        var S = Array.isArray(I.steps) ? I.steps : [];
        if (S.length) h += _rrow('Inputs — test-string steps', S.slice(0, 8).map(function (st) { return _esc(String(st && st.id != null ? st.id : '').slice(0, 24)) + ' (' + _esc(st && st.kind || '') + ', THP ' + _u(st && st.thp_psig, 'pressureG', 0) + ', casing ' + _u(st && st.csg_psig, 'pressureG', 0) + pu + ')'; }).join('; ') + (S.length > 8 ? '; +' + (S.length - 8) + ' more' : ''));
        var A = I.apb && Array.isArray(I.apb.annuli) ? I.apb.annuli : [], C = I.apb && Array.isArray(I.apb.chain) ? I.apb.chain : [];
        if (A.length) h += _rrow('Inputs — annulus pressure', 'annuli ' + _esc(A.map(function (a) { return a && a.name; }).filter(Boolean).join(', ')) + '; ' + C.length + ' step(s)');
        return h;
    }
    // Notes: the base text, then each extension's notes() lines packed whole into further Notes boxes of ≤ 580 characters (the report keeps a
    // titled note only up to 600). An extension that renders its own Notes box in its result slot sets ownNotes:true and is not repeated here.
    // (5.2 integration: one box cut at 590 dropped the test-string and APB lines mid-sentence.)
    // the design factors in use (the edited ones where different from the assumed defaults; 5.2 review fix)
    function _dfNote() {
        var D0 = _NS().DF_52 || { burst: 1.10, collapse: 1.00, tension: 1.30, triaxial: 1.25 }, D = Object.assign({}, D0, (ST.L && ST.L.df) || {}), K = ['burst', 'collapse', 'tension', 'triaxial'];
        var same = K.every(function (k) { return D[k] === D0[k]; });
        return 'design factors ' + K.map(function (k) { return k + ' ' + _fmt(D[k], 2); }).join(' / ') + (same ? ' (assumed)' : ' (assumed defaults ' + K.map(function (k) { return _fmt(D0[k], 2); }).join(' / ') + '; edited where different)');
    }
    function _notes() {
        var extra = [];
        _exts().forEach(function (e) {
            if (e.x.ownNotes || typeof e.x.notes !== 'function') return;
            var n = null; try { n = e.x.notes(); } catch (err) { if (typeof console !== 'undefined') console.warn('[integrity] extension ' + e.name + '.notes: ' + (err && err.message)); }
            if (Array.isArray(n)) n.forEach(function (t) { if (t) extra.push(String(t).slice(0, 580)); });
        });
        var t = SCREEN + '. Methods ' + PROVISIONAL + ': Barlow burst (87.5 % wall, assumed), collapse only as entered (never derived), von Mises with Lamé stresses at the inner wall, ' +
            'as-landed pressure-area axial loads, dogleg bending 218.166·OD·DLS, ' + _dfNote() + '. Axial > 0 = tension; ΔP = p_i − p_o.';
        var boxes = [t], cur = '';
        extra.forEach(function (x) { if (cur && (cur + ' ' + x).length > 580) { boxes.push(cur); cur = x; } else cur = cur ? cur + ' ' + x : x; });
        if (cur) boxes.push(cur);
        return boxes.map(function (b) { return '<div class="ig-notes"><b>Notes</b> ' + _esc(b) + '</div>'; }).join('');
    }
    // the whole von Mises envelope as one closed line. The engine gives its burst and collapse halves at 181 forces, which end just before the two
    // tips where the halves meet; the same ellipse, a² + a·p·(1 − k) + p²·A = Y² with A = k² + k + 1, is walked round here by its angle
    function _envLoop(T, R) {
        var Y = T && T.limit_psi, As = R && R.As_in2; if (!(Y > 0 && As > 0 && R.od_in > R.id_in && R.id_in > 0)) return null;
        var o2 = R.od_in * R.od_in, i2 = R.id_in * R.id_in, k = (o2 + i2) / (o2 - i2), A = k * k + k + 1, am = 2 * Y * Math.sqrt(A / 3) / (k + 1), x = [], y = [];
        for (var j = 0; j <= 360; j++) {
            var th = j * Math.PI / 180, a = am * Math.cos(th);
            x.push(a * As); y.push((-a * (1 - k) + Math.sqrt(3) * (k + 1) * am * Math.sin(th)) / (2 * A));
        }
        return { x: x, y: y };
    }
    G.WTS_integrity_page._envLoop = _envLoop;            // read by the tests
    function _drawTri(T, P) {
        var cv = _byId('ig_tri_cv'); if (!cv || !T || !T.ok || typeof cv.getContext !== 'function') return;
        var ctx = null; try { ctx = cv.getContext('2d'); } catch (e) { ctx = null; }
        if (!ctx) return;
        // the backing store follows the drawn CSS width × devicePixelRatio, so the text stays at its CSS size on a phone and sharp on a
        // high-density screen; ticks on both axes in the display units and the app number format (5.2 review fix)
        var cssW = (cv.clientWidth > 0 ? cv.clientWidth : 0) || 640, dpr = (_fin(G.devicePixelRatio) && G.devicePixelRatio > 0) ? Math.min(G.devicePixelRatio, 3) : 1;
        var Wd = cssW, Ht = _plotH(cv, cssW);
        if (cv.width !== Math.round(Wd * dpr) || cv.height !== Math.round(Ht * dpr)) { cv.width = Math.round(Wd * dpr); cv.height = Math.round(Ht * dpr); }
        if (typeof ctx.setTransform === 'function') ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        var narrow = Wd < 420, fpx = narrow ? 10 : 11, m = { l: narrow ? 50 : 64, r: 12, t: 16, b: narrow ? 34 : 38 };
        var fx = function (v) { return _dv(v, 'force'); }, fy = function (v) { return _dv(v, 'pressure'); };
        var xs = T.envelope.x.map(fx), yv = [], loop = _envLoop(T, P && P.rating);
        if (loop) { xs = xs.concat(loop.x.map(fx)); yv = loop.y.map(fy); }
        T.envelope.yBurst.concat(T.envelope.yColl).forEach(function (y) { if (_fin(y)) yv.push(fy(y)); });
        T.points.forEach(function (p) { xs.push(fx(p.x)); yv.push(fy(p.y)); });
        var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, yv), y1 = Math.max.apply(null, yv);
        if (!(x1 > x0)) x1 = x0 + 1; if (!(y1 > y0)) y1 = y0 + 1;
        var px = function (x) { return m.l + (x - x0) / (x1 - x0) * (Wd - m.l - m.r); }, py = function (y) { return Ht - m.b - (y - y0) / (y1 - y0) * (Ht - m.t - m.b); };
        var css = function (n, d) { try { var v = G.getComputedStyle ? G.getComputedStyle(document.documentElement).getPropertyValue(n) : ''; return (v && String(v).trim()) || d; } catch (e) { return d; } };
        ctx.clearRect(0, 0, Wd, Ht);
        ctx.strokeStyle = css('--border', '#888'); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(px(x0), py(0)); ctx.lineTo(px(x1), py(0)); ctx.moveTo(px(0), py(y0)); ctx.lineTo(px(0), py(y1)); ctx.stroke();
        function line(X, Y, color, dash) {
            ctx.strokeStyle = color; ctx.setLineDash && ctx.setLineDash(dash || []); ctx.beginPath(); var on = false;
            for (var i = 0; i < X.length; i++) { if (!_fin(Y[i])) { on = false; continue; } var a = px(fx(X[i])), b = py(fy(Y[i])); if (on) ctx.lineTo(a, b); else { ctx.moveTo(a, b); on = true; } }
            ctx.stroke(); ctx.setLineDash && ctx.setLineDash([]);
        }
        if (loop) { line(loop.x, loop.y, css('--accent', '#2a7de1')); if (ctx.closePath) { ctx.closePath(); ctx.stroke(); } }
        else { line(T.envelope.x, T.envelope.yBurst, css('--accent', '#2a7de1')); line(T.envelope.x, T.envelope.yColl, css('--accent', '#2a7de1')); }
        if (T.ellipse && T.ellipse.collapse) line(T.ellipse.x, T.ellipse.collapse, css('--text-dim', '#999'), [4, 4]);
        var B = T.box, xa = -B.tension, xb = B.tension;
        ctx.strokeStyle = css('--yellow', '#c90'); ctx.beginPath();
        if (_fin(B.burst)) { ctx.moveTo(px(fx(xa)), py(fy(B.burst))); ctx.lineTo(px(fx(xb)), py(fy(B.burst))); }
        if (_fin(B.collapse)) { ctx.moveTo(px(fx(xa)), py(fy(B.collapse))); ctx.lineTo(px(fx(xb)), py(fy(B.collapse))); }
        ctx.moveTo(px(fx(xa)), py(y0)); ctx.lineTo(px(fx(xa)), py(y1)); ctx.moveTo(px(fx(xb)), py(y0)); ctx.lineTo(px(fx(xb)), py(y1)); ctx.stroke();
        T.points.forEach(function (p) { ctx.fillStyle = p.ratio > 1 ? css('--red', '#d33') : css('--green', '#2a2'); ctx.beginPath(); ctx.arc(px(fx(p.x)), py(fy(p.y)), 3, 0, 2 * Math.PI); ctx.fill(); });
        ctx.fillStyle = css('--text', '#333'); ctx.font = fpx + 'px sans-serif';
        var ticks = function (a, b, n) {   // "nice" 1 / 2 / 5 steps
            var raw = (b - a) / n, p10 = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), r = raw / p10, st = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * p10, out = [];
            for (var v = Math.ceil(a / st) * st; v <= b + st * 1e-9; v += st) out.push(Math.abs(v) < st * 1e-9 ? 0 : v);
            return { v: out, dp: Math.max(0, -Math.floor(Math.log(st) / Math.LN10 + 1e-9)) };
        };
        var tx = ticks(x0, x1, narrow ? 3 : 5), ty = ticks(y0, y1, narrow ? 4 : 5), tc = css('--text-dim', '#777');
        ctx.strokeStyle = tc; ctx.fillStyle = tc;
        if (ctx.textAlign !== undefined) ctx.textAlign = 'center';
        tx.v.forEach(function (v) { var X = px(v); ctx.beginPath(); ctx.moveTo(X, Ht - m.b); ctx.lineTo(X, Ht - m.b + 4); ctx.stroke(); ctx.fillText(_fmt(v, tx.dp), X, Ht - m.b + 4 + fpx); });
        if (ctx.textAlign !== undefined) ctx.textAlign = 'right';
        ty.v.forEach(function (v) { var Y = py(v); ctx.beginPath(); ctx.moveTo(m.l - 4, Y); ctx.lineTo(m.l, Y); ctx.stroke(); ctx.fillText(_fmt(v, ty.dp), m.l - 6, Y + fpx / 3); });
        if (ctx.textAlign !== undefined) ctx.textAlign = 'left';
        ctx.fillStyle = css('--text', '#333');
        ctx.fillText('Axial force + p_o·A_s (' + _lab('force', 'lbf') + ')', m.l, Ht - 4);
        ctx.fillText('p_i − p_o (' + _lab('pressure', 'psi') + ')', 4, m.t - 4);
        try { cv.setAttribute('aria-label', 'Triaxial limit plot of string ' + (P.idx + 1) + ': ' + T.points.length + ' load-case points, the highest utilisation ' + _fmt(Math.max.apply(null, T.points.map(function (p) { return p.ratio; }).concat([0])), 3)); } catch (e) { /* aria only */ }
    }

    // ── calc ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _opts(M) {
        var o = {}, L = _I(M).loads || {}, s = typeof L.sithpFrom === 'string' ? L.sithpFrom : null;
        if (s && /^testlog:/.test(s)) { var id = s.slice(8), p = _tlShutins().filter(function (x) { return String(x.id) === id; })[0]; if (p) o.testlog = { id: id, psig: p.whp }; else o.missing = id; }
        return o;
    }
    function _wellKey(M) { try { return JSON.stringify([M && M.well, M && M.res, M && M.fluid, M && M.integrity]); } catch (e) { return null; } }
    G.WTS_integrity_page.wellKey = _wellKey;
    function calcIntegrity() {
        G.WTS_state = G.WTS_state || {};
        var NS = _NS(), M = _model(), res = _byId('ig_res');
        ST.M = M;
        if (typeof NS.loads !== 'function' || NS.loads.NOT_BUILT) { G.WTS_state.integrity = { ok: false, code: 'MISSING_ENGINE', governing: [], apb: { worst: null }, ts: null }; return; }
        var O = _opts(M), L = M ? NS.loads(M, O) : { ok: false, code: 'NO_MODEL', errors: ['no well model'], cases: [], warnings: [] };
        if (O.missing != null && L.ok && Array.isArray(L.warnings)) L.warnings.unshift({ code: 'SITHP_PERIOD_MISSING', msg: '⚠ Test Data Sheet period ' + String(O.missing).slice(0, 40) + ' not found — SITHP from ' + _siSrc(L.sithpSource) + '.' });
        ST.L = L;
        var state = { ok: !!L.ok, verdict: L.ok ? L.verdict : null, code: L.ok ? undefined : L.code, governing: [], apb: { worst: null }, ts: Date.now(), verified: false, label: PROVISIONAL,
                      needText: L.ok && L.verdict === 'needsRating' ? _needText(L) : null };
        // what every reader of the verdict gets (the summary, the answers on top, the row on Nodal Analysis): all checks of the page, not the load cases alone (6.6)
        var judge = function () {
            if (!L.ok) return [];
            var all = _allChecks(L, state), V = _verdict(L, all);
            state.verdict = V.verdict; state.says = V.says;
            state.governing = all.map(function (x) {
                if (x.name) return { case: null, name: x.name, tab: x.tab, md: x.md == null ? null : x.md, kind: x.kind, sf: x.sf, df: x.df, verdict: x.verdict, text: x.name + (x.sf == null ? ' (open)' : ', SF ' + (Math.round(x.sf * 1000) / 1000)) };
                return { case: x.c.id, string: x.c.string, md: x.md, kind: x.kind, sf: x.sf, df: x.df, verdict: x.verdict,
                    text: CASE_LAB[x.c.id] + ', ' + KIND_LAB[x.kind] + ' at ' + Math.round(x.md) + ' ft MD' + (x.sf == null ? ' (' + (x.kind === 'collapse' ? 'collapse rating' : x.kind === 'burst' ? 'burst rating or grade' : 'grade') + ' needed)' : ', SF ' + (Math.round(x.sf * 1000) / 1000)) };
            });
            return all;
        };
        judge();
        var html = '', P = null, T = null, sum = null;
        if (!L.ok) {
            html = '<div class="rbox" data-wts-pane="1 2 3 4 5 6"><div class="rbox-title">' + RB.summary + '</div><div>ℹ ' + _esc((L.errors && L.errors[0]) || 'No load case.') + ' Describe the well in Nodal Analysis, Well (survey, tubing, casing, perforations) — this page reads that well model.</div></div>' + (_I(M).ct ? '<div id="ig_res_wct" data-wts-pane="4"></div>' : '');
        } else {
            var idx = _plotIdx(L);
            if (idx != null && typeof NS.pipeFor === 'function') {
                P = NS.pipeFor(M, idx);
                var pts = []; L.cases.forEach(function (c) { if (c.strIdx === idx) c.pts.forEach(function (p) { pts.push(p); }); });
                T = P && P.rating && P.rating.ok ? NS.triaxial(P.rating, pts, L.df) : null;
            }
            ST.T = T;
            // the extension slots follow their tab (an ext's optional tab: 4 | 5, else name order) so the result boxes keep the frozen order (5.2 integration)
            var C50 = null; if (typeof NS.compute === 'function') { try { C50 = NS.compute(M); } catch (e) { C50 = null; } }
            html = _ratingsBox(L) + _casesBox(L, 'casing') + _casesBox(L, 'tubing') + _triBox(L, T, P || { idx: 0, kind: '', od_in: '' }) +
                _exts().map(function (e, i) { return { e: e, k: (typeof e.x.tab === 'number' ? e.x.tab : 99) * 1000 + i }; }).sort(function (p, q) { return p.k - q.k; }).map(function (p) { return '<div id="ig_res_' + _esc(p.e.name) + '" data-wts-pane="' + (typeof p.e.x.tab === 'number' ? p.e.x.tab : 6) + '"></div>'; }).join('') + '<div class="rbox" data-wts-pane="6" id="ig_sum"></div>';
            sum = function (all) { return _summaryBox(L, C50 && C50.ok ? C50 : null, all, { says: state.says }); };
        }
        if (res) {
            res.innerHTML = html + '<section class="wts-fold" data-wts-pane="' + (L.ok ? '6' : '1 2 3 4 5 6') + '" data-ig-fold="notes"><button type="button" class="wts-fold-b"><span class="wts-fold-t">Method and limits</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' + _notes() + '</div></section>';
            ST.draw = L.ok ? function () { _drawTri(T, P); } : null; if (ST.draw) ST.draw();
            var p3 = _byId('ig_pn_3'); if (p3 && L.ok && !_byId('ig_plotStr_keep')) p3.innerHTML = _pane3(L);      // the plot selector follows the strings
            var ctx = { model: M, loads: L, triaxial: T, state: state, box: function (name) { return _byId('ig_res_' + name); }, units: { dv: _dv, lab: _lab, fmt: _fmt } };
            _ext('render', ctx);
            var all = judge(), sbx = _byId('ig_sum'); if (sum && sbx) sbx.innerHTML = sum(all);
            // ⑥ Summary lists every verdict: the worst annulus of the APB extension joins the summary box (5.2 integration)
            var wst = state.apb && state.apb.worst;
            if (L.ok && wst && wst.name && typeof document !== 'undefined' && document.createElement) {
                var sb = null; (res.querySelectorAll ? Array.prototype.slice.call(res.querySelectorAll('.rbox')) : []).forEach(function (b) { var t = b.querySelector && b.querySelector('.rbox-title'); if (t && t.textContent === RB.summary) sb = b; });
                if (sb) {
                    var row = document.createElement('div');
                    row.innerHTML = _rrow('Annulus pressure build-up (worst annulus)', _esc('Annulus ' + wst.name + ': ') + (_fin(wst.pMax_psig) ? _u(wst.pMax_psig, 'pressureG', 0) + ' ' + _esc(_lab('pressureG', 'psig')) : '—') +
                        (_fin(wst.allowable) ? ' vs ' + _u(wst.allowable, 'pressure', 0) + ' ' + _esc(_lab('pressure', 'psi')) + ' allowed' : '') + ' ' + VERD[_annVerdict(wst)]);
                    if (row.firstChild) sb.appendChild(row.firstChild);
                }
            }
        }
        // 6.1: the coiled tubing check has its own box; one row here, so that a report that keeps only this box still says it
        if (state.ct && res && typeof document !== 'undefined' && document.createElement) {
            var cb = null; (res.querySelectorAll ? Array.prototype.slice.call(res.querySelectorAll('.rbox')) : []).forEach(function (b) { var t = b.querySelector && b.querySelector('.rbox-title'); if (t && t.textContent === RB.summary) cb = b; });
            if (cb) { var cr = document.createElement('div'); cr.innerHTML = _rrow('Coiled tubing check', _esc(({ ok: '✓ pass', warn: '⚠ see the warnings', needsRating: '⚠ rating needed', fail: '✗ fail' }[state.ct.verdict] || '⚠ not worked out') + ' — see its own box')); if (cr.firstChild) cb.appendChild(cr.firstChild); }
        }
        state.of = _wellKey(M);                              // the well the verdict belongs to: Nodal Analysis says when it has changed since (6.6)
        G.WTS_state.integrity = state;
        _dress(state);
        return state;
    }

    // ── events ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _canon(el) { var U = _U(); return (U && typeof U.runCanonical === 'function') ? U.runCanonical(function () { return el.value; }) : el.value; }
    function _vOf(el) { return _parse(_canon(el)); }
    function _write(patch) {
        ST.selfWrite = true;
        var r; try { r = G.WTS_integrity_page.write(patch); } finally { ST.selfWrite = false; }
        if (r && !r.ok) ST.msg = '✗ ' + ((r.errors && r.errors[0]) || r.code);
        return r;
    }
    function _cur(key, def) { var I = read() || {}; var v = I[key]; return v == null ? def : JSON.parse(JSON.stringify(v)); }
    var FIELD = {   // control id → [sub-key, field]
        ig_pk_md: ['packer', 'md'], ig_pk_bore: ['packer', 'bore_in'], ig_pk_so: ['packer', 'slackoff_lbf'], ig_pk_margin: ['packer', 'margin_ft'], ig_pk_type: ['packer', 'type', 'text'],
        ig_fl_pk: ['fluids', 'packer_ppg'], ig_fl_mud: ['fluids', 'mudBehind_ppg'], ig_fl_bk: ['fluids', 'backup_psift'], ig_fl_gas: ['fluids', 'gas_psift'], ig_fl_oil: ['fluids', 'oil_psift'], ig_fl_backup: ['fluids', 'backup', 'text'],
        ig_ld_sisrc: ['loads', 'sithpFrom', 'text'], ig_ld_ptest: ['loads', 'pTest_psig'], ig_ld_pinj: ['loads', 'pInj_psig'], ig_ld_injppg: ['loads', 'injFluid_ppg'], ig_ld_sithp: ['loads', 'sithp_psig'], ig_ld_evac: ['loads', 'evacTo_ft'], ig_ld_toc: ['loads', 'tocMd'],
        ig_df_burst: ['df', 'burst'], ig_df_collapse: ['df', 'collapse'], ig_df_tension: ['df', 'tension'], ig_df_triaxial: ['df', 'triaxial']
    };
    function _onChange(e) {
        var el = e && e.target; if (!el || !el.id) return;
        if (_ext('change', el).some(Boolean)) return;
        var id = el.id, f = FIELD[id], m;
        if (f) {
            var o = _cur(f[0], {}); if (!o || typeof o !== 'object' || Array.isArray(o)) o = {};
            if (f[2] === 'text') { if (el.value === '') delete o[f[1]]; else o[f[1]] = el.value; } else { var v = _vOf(el); if (v == null) delete o[f[1]]; else o[f[1]] = v; }
            if (f[0] === 'df' && o[f[1]] != null && !(o[f[1]] > 0)) delete o[f[1]];
            // an emptied field with a default shows it again at once: it is what is calculated with
            var dv = o[f[1]] == null && el.type === 'number' ? ((f[0] === 'df' ? _NS().DF_52 : f[0] === 'fluids' ? _NS().FLUIDS_52 : null) || {})[f[1]] : null;
            if (_fin(dv)) { var UU = _U(); if (!(UU && UU.applyCanonical && UU.applyCanonical(el, dv) !== null)) el.value = String(dv); }
            var p = {}; p[f[0]] = o; _write(p);
        } else if ((m = /^ig_use_(\w+)$/.exec(id))) {
            var L = _cur('loads', {}); var use = CASE_IDS.filter(function (k) { var c = _byId('ig_use_' + k); return c ? !!c.checked : true; });
            L.use = use; _write({ loads: L });
        } else if ((m = /^ig_r_(\d+)_(grade|burst|coll|ten)$/.exec(id))) {
            var i = +m[1], R = _cur('ratings', []); if (!Array.isArray(R)) R = [];
            var row = R.filter(function (r) { return r && +r.str === i; })[0]; if (!row) { row = { str: i }; R.push(row); }
            if (m[2] === 'grade') { row.grade = el.value || null; var GR = _NS().GRADES || {}; row.Yp_psi = el.value && GR[el.value] ? GR[el.value] : null; }
            else { var x = _vOf(el), k = { burst: 'burst_psi', coll: 'collapse_psi', ten: 'tension_lbf' }[m[2]]; row[k] = x != null && x > 0 ? x : null; }
            row.source = (row.burst_psi > 0 || row.collapse_psi > 0 || row.tension_lbf > 0) ? 'user' : 'barlow';   // 'user' = a value typed here (RATING_SOURCE); Barlow fills an empty burst
            R.sort(function (a, b) { return a.str - b.str; });
            _write({ ratings: R });
        } else if (id !== 'ig_plotStr' && id !== 'ig_ld_sisrc') return;
        else { if (id === 'ig_plotStr' && _byId('ig_plotStr').value !== '') ST.plot = +_byId('ig_plotStr').value; window_calc(); return; }
        // a successful write recalculates through wts:wellperf-model-changed; a refused one shows its message here
        var mg = _byId('ig_msg'); if (mg) mg.textContent = ST.msg || '';
        if (ST.msg) { window_calc(); ST.msg = ''; }
    }
    function window_calc() { if (typeof G.calcIntegrity === 'function') G.calcIntegrity(); }
    function _download(text, name) {
        try { var blob = new Blob([text], { type: 'text/csv' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); if (URL.revokeObjectURL) URL.revokeObjectURL(a.href); return true; } catch (e) { return false; }
    }
    function csv() {
        var L = ST.L; if (!L || !L.ok) return '';
        var lines = ['Well Integrity load cases (' + PROVISIONAL + '; ' + SCREEN + ')', 'Case,String,MD ft,TVD ft,p_i psig,p_o psig,dP psi,Axial lbf,sigma_a psi,sigma_b psi,VME psi,SF burst,SF collapse,SF axial,SF triaxial,Verdict'];
        var n = function (v, d) { return _fin(v) ? String(Math.round(v * Math.pow(10, d)) / Math.pow(10, d)) : ''; };
        L.cases.forEach(function (c) { c.pts.forEach(function (p) { lines.push([c.id, c.string, n(p.md, 1), n(p.tvd, 1), n(p.pi, 2), n(p.po, 2), n(p.dp, 2), n(p.Fa, 1), n(p.sa, 2), n(p.sb, 2), n(p.vme, 2), n(p.sf.burst, 4), n(p.sf.collapse, 4), n(p.sf.axial, 4), n(p.sf.tri, 4), p.verdict].join(',')); }); });
        _ext('csv').forEach(function (x) { if (Array.isArray(x) && x.length) { lines.push(''); x.forEach(function (l) { lines.push(String(l)); }); } });
        return lines.join('\n');
    }
    function _act(a, btn) {
        if (_ext('act', a, btn).some(Boolean)) { if (ST.P) { ST.P.refresh(); _folds(); } return; }
        if (a === 'every') { ST.every = !ST.every; if (G.WTS_state && G.WTS_state.integrity) _dress(G.WTS_state.integrity); return; }
        if (a === 'gowp') { if (typeof G.WTS_nav === 'function') { G.WTS_nav('wellperf'); var WP = G.WTS_wellperf_page; if (WP && typeof WP.goStep === 'function') WP.goStep(3); } return; }
        if (a === 'csv') { _download(csv(), 'well_integrity.csv'); return; }
        if (a === 'blend') {
            var b = G.WTS_state && G.WTS_state.complfluids && G.WTS_state.complfluids.blendPpg;
            if (_fin(b) && b > 0) { var fl = _cur('fluids', {}); fl.packer_ppg = b; _write({ fluids: fl }); ST.msg = 'ℹ Packer fluid set to the brine blend ' + _u(b, 'densityLiquid', _metric() ? 3 : 2) + ' ' + _lab('densityLiquid', 'ppg') + '.'; }
            else ST.msg = 'ℹ No brine blend yet: work one out on Cement & Brines first.';
            _paint(); window_calc(); return;
        }
        if (a === 'casingsel') { ST.msg = _casingSel(); _paint(); window_calc(); return; }
        if (a === 'steps') {
            var NS = _NS(), TL = G.WTS_testlog, ids = [];
            if (TL && typeof TL.periods === 'function') { try { ids = (TL.periods() || []).map(function (p) { return p.id; }); } catch (e) { ids = []; } }
            var r = NS.steps && typeof NS.steps.fromTestlog === 'function' ? NS.steps.fromTestlog(ids, {}) : { ok: false, code: 'MISSING_ENGINE' };
            // the copied periods replace the other steps; the user's set step (the reference state of every movement) is kept (5.2 integration)
            if (r && r.ok && Array.isArray(r.steps)) { var curI = G.WTS_integrity_page.read() || {}, keepSet = (Array.isArray(curI.steps) ? curI.steps : []).filter(function (s) { return s && s.kind === 'set'; }).slice(0, 1);
                var w = _write({ steps: keepSet.concat(r.steps).slice(0, 20) }); ST.msg = w && w.ok ? 'ℹ ' + r.steps.length + (r.steps.length === 1 ? ' step' : ' steps') + ' copied from the Test Data Sheet (tab ④).' : ST.msg; }
            else ST.msg = 'ℹ ' + (r && r.code === 'NOT_BUILT' ? 'The test-string steps are not available in this build.' : (r && r.errors && r.errors[0]) || 'No Test Data Sheet periods to copy.');
            _paint(); window_calc(); return;
        }
    }
    // "Use the Casing & Tubing selection": the casing page stores option indices (wts_page_casing f.ct_cas / ct_tub, W0-C8) → WTS_tubulars keys;
    // the well model's first tubing and production casing take that size (depths kept); with no strings the page lengths make two strings
    function _casingSel() {
        var T = G.WTS_tubulars, Mm = G.WTS_wp_model; if (!T || !Mm) return 'ℹ The tubular catalogue is not loaded.';
        var pc = null; try { pc = JSON.parse((G.localStorage && G.localStorage.getItem('wts_page_casing')) || 'null'); } catch (e) { pc = null; }
        var f = pc && pc.f ? pc.f : null;
        if (!f) { try { f = JSON.parse((G.localStorage && G.localStorage.getItem('wts_casing')) || 'null'); } catch (e) { f = null; } }
        if (!f || f.ct_cas == null) return 'ℹ Open Casing & Tubing and choose the sizes first.';
        var ck = T.find(T.hostCasingKeys[+f.ct_cas]), tk = T.find(T.hostTubingKeys[+f.ct_tub]);
        if (!ck) return 'ℹ The casing selection is not in the catalogue.';
        var M = _model() || {}, S = (M.well && Array.isArray(M.well.strings) ? M.well.strings : []).map(function (s) { return JSON.parse(JSON.stringify(s)); });
        var nm = function (e) { return e.od + '" ' + e.wt + ' lb/ft'; };
        var put = function (s, e) { s.tubKey = e.key; s.od = e.od; s.id = e.id; s.wall = e.wall; };
        if (!S.length) {
            var cl = _parse(f.ct_cl), tl = _parse(f.ct_tl);
            if (!(cl > 0)) return 'ℹ Enter the casing length on Casing & Tubing first.';
            var c = { kind: 'casing', topMd: 0, botMd: cl, rough: 0.0006 }; put(c, ck); S.push(c);
            if (tk && tl > 0) { var t = { kind: 'tubing', topMd: 0, botMd: tl, rough: 0.0006 }; put(t, tk); S.unshift(t); }
        } else {
            var ti = -1, ci = -1;
            var inn = G.WTS_wp_well && typeof G.WTS_wp_well.innerTubing === 'function' ? G.WTS_wp_well.innerTubing(S) : [];       // the size goes to the tubing, not to a string inside it
            S.forEach(function (s, i) { if (s.kind === 'tubing' && ti < 0 && inn.indexOf(i) === -1) ti = i; });
            S.forEach(function (s, i) { if (s.kind !== 'tubing' && (ci < 0 || +s.id < +S[ci].id)) ci = i; });
            if (ci >= 0) put(S[ci], ck);
            if (ti >= 0 && tk) put(S[ti], tk);
        }
        ST.selfWrite = true;
        var r; try { r = Mm.write({ strings: S }); } finally { ST.selfWrite = false; }
        return r && r.ok ? 'ℹ Strings set from Casing & Tubing: ' + nm(ck) + (tk ? ', ' + nm(tk) : '') + ' (check them in Nodal Analysis, Well).' : '✗ ' + ((r && r.errors && r.errors[0]) || 'not written');
    }
    function _onClick(e) {
        var t = e && e.target; if (!t || typeof t.closest !== 'function') return;
        var tb = t.closest('[data-igtab]'); if (tb) { _setTab(+tb.getAttribute('data-igtab')); return; }
        var b = t.closest('[data-act]'); if (b) _act(b.getAttribute('data-act'), b);
    }
    function _setTab(n) { if (ST.P && ST.P.root.isConnected !== false) ST.P.open(String(n)); _panes(n); }
    // the inputs of the open tab; the report prints these, as it always did (the summary lists the inputs of all of them)
    function _panes(n) {
        ST.tab = n; var io = _byId('ig_io'), wide = n === 1 || n === 4 || n === 6;
        TABS.forEach(function (t) {
            var p = _byId('ig_pn_' + t[0]), on = t[0] === n;
            if (p) { if (on) p.removeAttribute('hidden'); else p.setAttribute('hidden', ''); if (p.style) p.style.display = on ? '' : 'none'; }
        });
        if (io && io.classList) { io.classList.toggle('ig-wide', wide); io.style.setProperty('--wts-in', n === 5 ? '440px' : '400px'); }
        if (ST.draw) ST.draw(); _room();
    }
    // the plot takes the height that is left beside its rows; what does not fit beside the inputs slides in its own column
    function _plotH(cv, w) {
        var k = G.WTS_ui, box = cv.closest ? cv.closest('.rbox') : null, r = k && k.room && box && ST.tab === 3 ? k.room() : 0, io = _byId('ig_io'), side = io && !_stacked() && cv.offsetHeight > 0;
        if (!(r > 0)) return ST.plotH || Math.round(w * 0.5625);
        return (ST.plotH = side ? Math.max(240, Math.min(r - (box.offsetHeight - cv.offsetHeight) - 2, Math.round(w * 0.9))) : Math.round(w * (w < 420 ? 0.75 : 0.5625)));
    }
    function _stacked() { var a = _byId('ig_in'), b = _byId('ig_res'); return !!(a && b && a.offsetHeight && a.getBoundingClientRect().bottom <= b.getBoundingClientRect().top + 1); }
    function _room() {
        var o = _byId('ig_res'), i = _byId('ig_in'), k = G.WTS_ui; if (!o || !i || !k || !k.room || !o.getBoundingClientRect) return;
        [o, i].forEach(function (x) { x.style.maxHeight = ''; x.classList.remove('is-slide'); }); if (_stacked() || _byId('ig_io').classList.contains('ig-wide')) return;
        var r = k.room(); if (r > 260) [o, i].forEach(function (x) { if (x.offsetHeight > r + 2) { x.style.maxHeight = r + 'px'; x.classList.add('is-slide'); } });
    }
    // after each calculation: tabs and their marks, answers, "Every depth", folds, room
    function _dress(state) {
        var root = _byId('ig_root'); if (!root || !G.WTS_ui || !ST.P || !_byId('ig_ans')) return; var L = ST.L, ok = !!(L && L.ok), A = [], q = '—';
        root.querySelectorAll('.ig-cases').forEach(function (b) {
            var t = b.querySelector('.rbox-title'), w = b.querySelector('.ig-every'); if (!w) return; var btn = t.querySelector('button');
            if (!btn) { btn = document.createElement('button'); btn.type = 'button'; btn.className = 'wts-b ig-dep rp-skip'; btn.textContent = 'Every depth'; btn.title = 'Pressures, forces and safety factors at the top, the governing depth and the bottom of each case'; btn.setAttribute('data-act', 'every'); btn.setAttribute('data-rp-nosnap', ''); t.appendChild(btn); }
            btn.setAttribute('aria-pressed', ST.every ? 'true' : 'false'); w.classList.toggle('wts-pane-off', !ST.every); if (ST.every) { w.removeAttribute('inert'); w.removeAttribute('aria-hidden'); } else { w.setAttribute('inert', ''); w.setAttribute('aria-hidden', 'true'); }
            // the safety factors stand last in the table: when it is wider than its box, that is said
            var hn = b.querySelector('.ig-hint'), wide = !!ST.every && w.scrollWidth > w.clientWidth + 2; if (wide && !hn) { hn = document.createElement('div'); hn.className = 'ig-hint rp-skip'; hn.textContent = 'Slide the table to the left for stresses and safety factors \u2192'; w.parentNode.insertBefore(hn, w); } if (hn) hn.style.display = wide ? '' : 'none';
        });
        root.querySelectorAll('select').forEach(function (x) { var o = x.options[x.selectedIndex]; x.title = o ? o.textContent : ''; });
        root.querySelectorAll('#ig_res .rrow').forEach(function (y) { var v = y.querySelector('.rv'); if (v) y.classList.toggle('ig-txt', v.textContent.length > 44); });      // a sentence in a row reads as text, the orange is for values
        root.querySelectorAll('.wts-fold').forEach(function (s) { if (!s.__ig) { s.__ig = true; G.WTS_ui.fold(s, { key: 'ig_' + (s.getAttribute('data-ig-fold') || 'x'), onOpen: _room }); } });
        var g = ok && state.governing[0], st = function (v) { return v === 'fail' ? 'bad' : v === 'ok' ? 'ok' : v ? 'warn' : null; }, min = function (k) { var m = ok && state.tsf && state.tsf.min && _fin(state.tsf.min[k]) ? state.tsf.min[k] : null; if (ok) L.cases.forEach(function (c) { c.pts.forEach(function (p) { var v = p.sf[k]; if (_fin(v) && (m === null || v < m)) m = v; }); }); return m; };
        var cap = function (x) { return x === 'ok' && ok && (L.flags || []).some(function (f) { return !f.ok; }) ? 'warn' : x; }, inTs = function (k, v) { return !!(state.tsf && state.tsf.min && state.tsf.min[k] === v); };       // no green answer over a line that takes the pass away
        var b = min('burst'), t = min('tri'), D = ok ? L.df : {}, X = G.WTS_integrity_ext || {}, sf = X.tsf && typeof X.tsf.answer === 'function' ? X.tsf.answer() : null, w = state.apb && state.apb.worst, ch = _I(ST.M).apb; if (!(ch && Array.isArray(ch.chain) && ch.chain.length) && !(w && w.verdict === 'fail')) w = null;      // without a step nothing was judged
        // a tile over a check that is open (no grade, no rating, a ticked case without a pressure) is no pass, and the best number of the strings that could be checked does not stand alone
        var nr = ok ? _notRun(L) : [], nrS = nr.length ? 'Not checked, no pressure typed: ' + nr.map(function (x) { return CASE_LAB[x.id]; }).join(', ') : '', half = function (x) { return x === 'ok' && nr.length ? 'warn' : x; };
        var opn = function (k) { var o = []; if (!ok) return o; L.cases.forEach(function (c) { if (o.indexOf(c.strIdx) === -1 && c.pts.some(function (p) { return k in p.sf && p.sf[k] == null && (k !== 'tri' || !(p.vme <= 1e-9)); })) o.push(c.strIdx); }); return o.sort(); };
        var sfT = function (k, v, D0, ref, to, what) { var o = opn(k), bad = v !== null && v < D0, num = v === null ? q : _fmt(v, 2) + ' / ' + _fmt(D0, 2), str = o.length ? 'string ' + o.map(function (i) { return i + 1; }).join(', ') + ' not checked' : '';
            A.push({ label: ref, value: bad || !str ? num : str.charAt(0).toUpperCase() + str.slice(1), st: bad ? 'bad' : str ? 'warn' : v === null ? null : half(cap('ok')), open: str && !bad ? '1' : inTs(k, v) ? '4' : to, title: 'Lowest ' + what + ' safety factor against its design factor' + (str ? '. ' + str.charAt(0).toUpperCase() + str.slice(1) + ': type its grade or rating on Well & pipe' + (v === null ? '' : '. The others: ' + num) : '') + (nrS ? '. ' + nrS : '') }); };
        A.push({ label: 'Governing' + (g ? ', ' + KIND_LAB[g.kind].split(' ')[0] : ''), value: g ? g.name || CASE_LAB[g.case] : q, st: g ? half(cap(st(g.verdict))) : null, open: g && g.tab || '2', title: g ? 'Governing check: ' + _govText(g) + (nrS ? '. ' + nrS : '') : 'No load case' });
        sfT('burst', b, D.burst, 'Burst SF', '2', 'burst'); sfT('tri', t, D.triaxial, 'Triaxial SF', '3', 'triaxial');
        A.push({ label: 'Packer force', value: sf ? _u(sf.F, 'force', 0) + ' ' + _lab('force', 'lbf') : q, st: sf ? (sf.bad ? 'bad' : sf.open ? 'warn' : cap('ok')) : null, open: '4', title: sf ? 'Largest packer force, step ' + sf.id : 'Add the operating steps on Test string' });
        A.push({ label: w && w.name ? 'Annulus ' + w.name : 'Annulus', value: w && _fin(w.pMax_psig) ? _u(w.pMax_psig, 'pressureG', 0) + ' ' + _lab('pressureG', 'psig') : q, st: w && w.name && _fin(w.pMax_psig) ? cap(st(_annVerdict(w))) : null, open: '5', title: w && _fin(w.allowable) ? 'Highest pressure, allowed ' + _u(w.allowable, 'pressure', 0) + ' ' + _lab('pressure', 'psi') : w ? 'No limit to judge it against' : 'Add a heating step on Annulus pressure' });
        G.WTS_ui.answers(_byId('ig_ans'), A, function (id) { _setTab(+id); });
        ST.P.refresh(); ST.P.mark('2', ok ? (L.verdict === 'fail' ? 'bad' : nr.length ? 'warn' : null) : null, L && L.verdict === 'fail' ? 'a load case fails' : 'a pressure is missing'); ST.P.mark('3', ok && _tight(L).some(function (x) { return x.r > 1; }) ? 'bad' : null, 'a string lies outside its envelope'); ['ptest', 'pinj'].forEach(function (k, i) { var e = _byId('ig_ld_' + k); if (e) { if (nr.some(function (x) { return x.id === ['test', 'inj'][i]; })) e.setAttribute('placeholder', 'needed'); else e.removeAttribute('placeholder'); } }); var ou = _byId('ig_out'), os = _boreOut(), no = !!os || (ok && (L.flags || []).some(function (f) { return !f.ok && FLAG_BOX[f.code] === 'ratings'; })); if (ou) ou.innerHTML = os ? '<div style="color:var(--red)">✗ ' + _esc(os) + '</div>' : ''; ST.P.mark('1', no ? 'bad' : ok && L.strings.some(function (s) { return !(s.collapse_psi > 0) || !s.grade; }) ? 'warn' : null, no ? 'an entry is not right' : 'a rating is missing'); ST.P.mark('4', (sf && sf.bad) || (state.ct && state.ct.verdict === 'fail') ? 'bad' : null); var av = w && w.name && !w.open ? st(_annVerdict(w)) : null; ST.P.mark('5', av === 'ok' ? null : av, av === 'bad' ? 'above the allowable' : 'read the lines of the annulus');
        _room();
    }
    function _govText(g) { if (g.name) return g.name + (g.sf == null ? ' (open)' : ', SF ' + _fmt(g.sf, 3)); return CASE_LAB[g.case] + ', ' + KIND_LAB[g.kind] + ' at ' + _u(g.md, 'length', 0) + ' ' + _lab('length', 'ft') + ' MD' + (g.sf == null ? ' (rating needed)' : ', SF ' + _fmt(g.sf, 3)); }
    function _tell() { if (ST.msg && G.WTS_ui && G.WTS_ui.done) { G.WTS_ui.done(ST.msg.replace(/^ℹ\s*/, '')); } }
    // for a link from another page: a tab, with the card of an extension opened and in view
    G.WTS_integrity_page.show = function (n, key) {
        if (!_byId('ig_tab_' + n)) return false;
        _setTab(n);
        var x = key ? G.WTS_integrity_ext[key] : null, c = x && typeof x.open === 'function' ? x.open() : null;
        try { if (c && typeof c.scrollIntoView === 'function') c.scrollIntoView({ block: 'start' }); } catch (e) { /* a convenience */ }
        return true;
    };
    function _tag(root) {
        var U = _U(); if (!U || typeof U.tagInput !== 'function' || !root || !root.querySelectorAll) return;
        Array.prototype.forEach.call(root.querySelectorAll('[data-ig-cat]'), function (el) { U.tagInput(el.id, el.getAttribute('data-ig-cat')); });
    }
    function _paint() {   // the model-backed panes from the stored well model (after a well / unit switch, a project open, an action)
        var M = _model();
        var p1 = _byId('ig_pn_1'), p2 = _byId('ig_pn_2'), msg = _byId('ig_msg');
        if (p1) { p1.innerHTML = _pane1(M); _tag(p1); }
        if (p2) { p2.innerHTML = _pane2(M); _tag(p2); }
        if (msg) msg.textContent = ST.msg || '';
    }
    var CSS = '#ig_root #ig_tabs{position:relative}#ig_root .ig-notes{margin-top:6px;font-size:12px;line-height:1.45}#ig_root canvas{max-width:100%;display:block}#ig_root .ig-tw,#ig_root .wp-tw{overflow-x:auto;max-width:100%}#ig_root .wp-v,#ig_root .rbox>div:not([class]){font-size:12.5px;line-height:1.45;padding:2px 0}#ig_root .dtable td,#ig_root .dtable th{white-space:nowrap;padding:3px 6px;text-transform:none;letter-spacing:0;font-size:12px}#ig_root .dtable th{font-size:11px;vertical-align:bottom}' +
        '.main:not([data-w=xl]) #ig_kind{display:none}#ig_root .ig-wide .rrow{max-width:none}#ig_root .ig-wide .rrow .rl{min-width:0}#ig_root .rrow{padding:2.5px 0;gap:10px;max-width:760px}#ig_root .rrow .rl{min-width:36%}#ig_root .rrow .rv{text-align:right;font-size:12.5px;font-family:inherit;font-variant-numeric:tabular-nums}#ig_root .ig-txt>.rv{color:var(--text);font-weight:500;text-align:left;flex:1 1 auto}.main:not([data-w=s]) #ig_root .ig-txt>.rl{flex:0 0 200px;min-width:0}#ig_root .rbox-title{display:flex;align-items:center;gap:8px;margin-bottom:4px;font-size:12.5px}#ig_root .ig-dep{margin-left:auto;min-height:0;height:24px;padding:0 8px;font-size:11.5px}' +
        '#ig_root #ig_out{font-size:12.5px;line-height:1.45}#ig_root #ig_out>div:last-child{margin-bottom:8px}#ig_root .wts-in,#ig_root .wts-out{padding-top:0}#ig_root #ig_msg:empty{display:none}#ig_root #ig_msg{font-size:12.5px;margin:0 0 8px;color:var(--text2)}#ig_root .wts-io{--wts-in:400px;--wts-out:430px;--wts-uw:54px}#ig_root .ig-wide>.wts-in,#ig_root .ig-wide>.wts-out{flex:1 1 100%}#ig_root .is-slide{overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable;box-sizing:border-box}' +
        '#ig_pn_1{display:flex;flex-wrap:wrap;gap:0 8px;align-items:flex-start}#ig_pn_1>.card{flex:1 1 330px;min-width:0;box-sizing:border-box}#ig_pn_1>.card:first-child{flex-basis:100%}#ig_root .ig-wideu{--wts-uw:78px}' +
        '#ig_root .wts-line>.fg-item>label[data-short]{font-size:0;line-height:0}#ig_root .wts-line>.fg-item>label[data-short]::before{content:attr(data-short) "\\00a0";font-size:12px;line-height:13px}#ig_root .wts-line>.fg-item.ig-long{grid-template-columns:minmax(0,1fr) minmax(0,2.3fr)}' +
        '#ig_root .ig-ticks{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px;margin-bottom:6px}#ig_root .ig-ticks .fg-item{display:flex;flex-direction:row-reverse;justify-content:flex-end;align-items:center;gap:8px;min-height:24px}#ig_root .ig-ticks .fg-item:has(#ig_use_tubEvac){grid-column:1/-1}#ig_res_tsf .dtable th{white-space:normal!important}#ig_root .ig-hint{font-size:11.5px;color:var(--text2);margin:0 0 3px;text-align:right}#ig_root .ig-ticks label{font-size:12.5px;text-transform:none;letter-spacing:0;margin:0;flex:1;cursor:pointer;min-height:24px;line-height:24px;color:var(--text)}#ig_root .ig-ticks input{margin:0;width:15px;height:15px}' +
        '#ig_ct_card.ig-shut{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px}#ig_ct_card.ig-shut>.card-title{flex:0 0 auto;margin:0;padding:0;border:0}#ig_ct_card.ig-shut>.info-bar{flex:1 1 300px;margin:0;padding:0;border:0;background:none;color:var(--text2);font-size:12.5px}#ig_root .ig-two{grid-template-columns:repeat(auto-fit,minmax(150px,1fr));--wts-fw:64px;--wts-uw:0px}#ig_root .dtable :is(input[type=number],input[type=text],select){height:26px;padding:2px 6px;font-size:12.5px;width:100%;min-width:64px;box-sizing:border-box}#ig_sch svg{max-width:100%;height:auto;max-height:calc(var(--wts-room) - 190px);width:auto;display:block;margin:0 auto}#ig_sch .info-bar{font-size:12px;margin:6px 0 0;padding:0;border:0;background:none;color:var(--text2);line-height:1.4}#ig_pn_1>.card:first-child{position:relative}#ig_root .ig-edit{position:absolute;top:5px;right:10px}#ig_root .ig-edit .wts-b{height:26px;min-height:0;font-size:12px}#ig_tsf_steps th{white-space:normal!important}#ig_tsf_steps td{padding:2px 4px!important}#ig_tsf_steps.dtable input[type=number]{min-width:70px;padding:2px 4px;font-size:12px}#ig_tsf_steps td:nth-child(2){min-width:138px}#ig_tsf_steps .ig-u{font-size:11px;color:var(--text2)}#ig_tsf_steps td:nth-child(5) input[type=number]{width:62px;min-width:0}#ig_root .dtable .btn{padding:2px 8px;min-height:24px}#ig_res_tsf{display:flex;flex-wrap:wrap;gap:0 8px;align-items:flex-start}#ig_res_tsf>*{flex:1 1 100%;min-width:0;box-sizing:border-box}#ig_res_tsf>.ig-half{flex:1 1 380px}#ig_apb_ann td:first-child{white-space:normal!important;width:150px;line-height:1.25}#ig_apb_card{display:flex;flex-direction:column}#ig_apb_card>.wp-tw:nth-of-type(2){order:3;margin-top:8px}#ig_apb_card>.wp-tw:nth-of-type(3){order:1}#ig_apb_card>.btn-row{order:2}#ig_apb_ann td{padding:2px 5px!important}#ig_apb_ann input[type=checkbox]{width:24px;height:24px;margin:0}#ig_apb_chain.dtable input[type=text]{min-width:0;width:84px;min-width:0}#ig_apb_chain td{padding:2px 5px!important}#ig_root .ig-line{font-size:12.5px;color:var(--text2);margin:0 0 8px;line-height:1.45}' +
        '#ig_root .ig-no{width:26px;padding:3px 4px!important;opacity:.7}#ig_root td.ig-no{position:relative}#ig_root td.ig-no>:not([id^=ig_apb_on_]){position:absolute;left:0;top:0;width:1px;height:1px;min-width:0;padding:0;border:0;opacity:0;pointer-events:none}#ig_root .fg.ig-cond{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));--wts-uw:92px}#ig_root .wts-in>div>.wts-fold{margin:0 0 8px}#ig_root .wts-fold-p>.card{margin:0;padding:0;border:0;background:none}#ig_root .btn-row{margin:6px 0 2px;gap:6px}#ig_root .btn-row .btn{padding:5px 10px;font-size:12px}' +
        '@media (pointer:coarse){#ig_root .dtable .btn{min-height:36px;min-width:36px}#ig_tsf_steps.dtable input[type=number]{min-width:92px;font-size:16px}#ig_root .dtable :is(input[type=number],input[type=text],select){height:36px;font-size:16px;min-width:84px}#ig_root .ig-ticks label{line-height:36px;min-height:36px}#ig_root .ig-dep,#ig_root .ig-edit .wts-b{height:36px}#ig_root .ig-edit{top:0}#ig_apb_ann input[type=checkbox]{width:36px;height:36px}#ig_pn_1>.card:first-child>.card-title{min-height:30px}#ig_root .btn-row .btn{min-height:36px}}.main[data-w=s] #ig_root .dtable :is(td,th){padding:3px 4px}.main[data-w=s] #ig_root .ig-edit{position:static;margin-top:6px}.main[data-w=s] #ig_root .rrow{flex-wrap:wrap;gap:0 10px}.main[data-w=s] #ig_root .rrow .rl{flex:0 1 auto;min-width:0;max-width:100%;overflow-wrap:break-word;word-break:normal}.main[data-w=s] #ig_root .rrow.ig-txt>.rv{flex:1 1 100%}.main[data-w=s] #ig_root .rrow:not(.ig-txt) .rv{flex:0 1 auto;margin-left:auto;max-width:100%;overflow-wrap:break-word}';
    // ── menus: what comes from another page, what goes there ─────────
    function _sendRows() {
        var X = (G.WTS_integrity_ext || {}).tsf, at = X && typeof X.temps === 'function' ? X.temps() : null;
        return [{ label: 'Nodal Analysis', hint: 'U values of the completion', why: at ? null : 'No annulus temperatures yet: the well model needs strings and a temperature', run: function () {
            var b = null; try { b = _clone(G.WTS_wp_model.readRaw()); } catch (e) { b = null; } _act('tsf-layers'); var t = X && typeof X.said === 'function' ? X.said() : '', ok = /^✓/.test(t); if (ok) { _act('gowp'); }
            if (G.WTS_ui && t) G.WTS_ui.done(t.replace(/^[✓⚠✗]\s*/, ''), ok && b && b.status === 'ok' ? { undo: function () { G.WTS_wp_model.write({ geo: b.rec.geo || {} }); } } : undefined); } }];
    }
    function _moreRows() {
        return [{ label: 'Every depth of the load cases', checked: !!ST.every, view: true, run: function () { _act('every'); if (ST.tab !== 2) _setTab(2); } },
            { label: 'Every point as CSV', why: ST.L && ST.L.ok ? null : 'No result yet', run: function () { _act('csv'); } }];
    }
    if (G.WTS_takeFrom && G.WTS_takeFrom.register) [
        { id: 'integrity_casing', label: 'Casing & Tubing', hint: 'the two sizes chosen there', act: 'casingsel', tab: 1, ready: function () { var f = null; try { f = JSON.parse(G.localStorage.getItem('wts_page_casing') || G.localStorage.getItem('wts_casing') || 'null'); } catch (e) { f = null; } return f ? { ok: true } : { ok: false, why: 'Choose the sizes on Casing & Tubing first' }; } },
        { id: 'integrity_blend', page: 'complfluids', label: 'Cement & Brines', hint: 'brine blend as packer fluid', act: 'blend', tab: 1, ready: function () { var c = G.WTS_state && G.WTS_state.complfluids; return c && _fin(c.blendPpg) && c.blendPpg > 0 ? { ok: true, when: _u(c.blendPpg, 'densityLiquid', 2) + ' ' + _lab('densityLiquid', 'ppg') } : { ok: false, why: 'No brine blend worked out yet' }; } },
        { id: 'integrity_steps', label: 'Test Data Sheet', hint: 'periods as steps of the test string', act: 'steps', tab: 4, ready: function () { var T = G.WTS_testlog, n = 0; try { n = (T.periods() || []).length; } catch (e) { n = 0; } return n ? { ok: true } : { ok: false, why: 'The Test Data Sheet has no periods' }; } }
    ].forEach(function (s) { G.WTS_takeFrom.register({ id: s.id, page: s.page, label: s.label, hint: s.hint, to: ['integrity'], ready: s.ready, run: function () {
        var was = null; try { was = _clone(G.WTS_wp_model.readRaw ? G.WTS_wp_model.readRaw() : null); } catch (e) { was = null; } _setTab(s.tab); _act(s.act); var m = _byId('ig_msg'), t = m ? m.textContent : '';
        var undo = was && (was.status === 'none' || (was.status === 'ok' && was.rec)) ? { undo: function () { ST.msg = ''; var w0 = was.rec || {}; G.WTS_wp_model.write({ strings: w0.strings || [], integrity: w0.integrity || null }); if (m) m.textContent = ''; } } : undefined;
        ST.msg = ''; if (m) m.textContent = ''; if (G.WTS_ui && t) G.WTS_ui.done(t.replace(/^[ℹ✗]\s*/, ''), /^ℹ (Strings set|Packer fluid set|\d+ steps?)/.test(t) ? undo : undefined); } }); });

    // ── an entry that cannot be: refused in words, the value before comes back ──
    var MIN0 = [0, Infinity], RULE = { ig_pk_md: ['Packer depth'], ig_pk_bore: ['Seal bore'], ig_pk_so: ['Slack-off'], ig_pk_margin: ['Seal margin'], ig_fl_pk: ['Packer fluid density'], ig_fl_mud: ['Mud density'], ig_fl_bk: ['Back-up gradient'], ig_fl_gas: ['Gas gradient'], ig_fl_oil: ['Oil gradient'], ig_ld_ptest: ['Annulus test pressure'], ig_ld_pinj: ['Injection pressure'], ig_ld_injppg: ['Injected fluid density', 1], ig_ld_sithp: ['SITHP'], ig_ld_evac: ['Evacuation level'], ig_ld_toc: ['Top of cement'],
        ig_df_burst: ['Burst design factor', 1], ig_df_collapse: ['Collapse design factor', 1], ig_df_tension: ['Tension design factor', 1], ig_df_triaxial: ['Triaxial design factor', 1] };
    // the seal bore cannot be wider than the casing at the packer: the widest it may be, null = not known
    function _boreMax() {
        var M = _model(), S = M && M.well && Array.isArray(M.well.strings) ? M.well.strings : [], at = ST.L && ST.L.packer && _fin(ST.L.packer.md) ? ST.L.packer.md : null, C = S.filter(function (s) { return s.kind !== 'tubing' && +s.id > 0 && (at === null || ((+s.topMd || 0) <= at + 1e-6 && +s.botMd >= at - 1e-6)); }).map(function (s) { return +s.id; });
        return C.length ? (at === null ? Math.max : Math.min).apply(null, C) : null;
    }
    function _boreWide(v, h) { return 'Seal bore ' + _u(v, 'lengthSmall', 3) + ' ' + _lab('lengthSmall', 'in') + ' is wider than the inside diameter of the casing there, ' + _u(h, 'lengthSmall', 3) + ' ' + _lab('lengthSmall', 'in'); }
    function _boreOut() { var v = (_I(ST.M).packer || {}).bore_in, h = _boreMax(); return _fin(v) && h !== null && v > h + 1e-6 ? _boreWide(v, h) + '.' : ''; }      // a stored one (an older file, another page) is named on Well & pipe
    // 6.6: a number that this well or this pipe cannot have
    function _cannot(id, v) {
        if (!_fin(v)) return ''; var NS = _NS(), M = _model(), k = /^ig_df_(\w+)$/.exec(id), m = /^ig_r_(\d+)_(burst|coll|ten)$/.exec(id), S = M && M.well && Array.isArray(M.well.strings) ? M.well.strings : [];
        if (k) return v < (NS.DF_MIN || {})[k[1]] ? _dfLow(k[1], v) : '';
        var fw = { ig_fl_pk: 'packer', ig_fl_mud: 'mud', ig_ld_injppg: 'inj', ig_fl_bk: 'back-up', ig_fl_gas: 'gas', ig_fl_oil: 'oil' }[id]; if (fw) return NS.HEAVY && v >= NS.HEAVY[/^(packer|mud|inj)$/.test(fw) ? 'ppg' : 'psift'] ? _heavy(fw, v) : '';
        if (id === 'ig_pk_bore') { var bm = _boreMax(); return bm !== null && v > bm + 1e-6 ? _boreWide(v, bm) : ''; }
        if (id === 'ig_pk_md') {
            var end = function (tub) { return S.reduce(function (b, s) { return s && (s.kind === 'tubing') === tub && _fin(+s.botMd) ? Math.max(b, +s.botMd) : b; }, 0); }, t = end(true), c = end(false);
            return t > 0 && v > t + 0.01 ? _packerLow({ md: v, of: 'tubing', end: t }) : c > 0 && v > c + 0.01 ? _packerLow({ md: v, of: 'casing', end: c }) : '';
        }
        if (m && typeof NS.pipeFor === 'function') {
            var P = NS.pipeFor(M, +m[1]), B = P ? NS.ratingBounds(P.pipe) : null, w = { burst: 'burst', coll: 'collapse', ten: 'tension' }[m[2]]; if (!B || !(v > B[w].max)) return '';
            return _tooMuch({ what: w, v: v, body: B[w].body, od: P.od_in, lbft: P.lbft, grade: P.rating.grade });
        }
        return '';
    }
    function _refuse(e) {
        var t = e.target, K = G.WTS_pageKit; if (!t || t.tagName !== 'INPUT' || t.type !== 'number' || !t.id || !K || !K._why || !(e.isTrusted || (e.detail && e.detail.user))) return;
        var r = RULE[t.id], m = /^ig_r_\d+_(burst|coll|ten)$/.exec(t.id); if (!r && m) r = [{ burst: 'Burst', coll: 'Collapse', ten: 'Tension' }[m[1]] + ' rating', 1]; if (!r) return;
        var w = K._why(t, [r[0], MIN0[0], MIN0[1], '', { blank: true, above: !!r[1] }]) || _cannot(t.id, _vOf(t)); if (!w) return; e.stopImmediatePropagation(); G.WTS_ui.refuse(t, w);
    }
    function render(body) {
        if (!body) return;
        var M = _model();
        ST.msg = ''; ST.plot = null;
        var ext = function (n) { var h = _ext('tabHtml', n).filter(function (x) { return typeof x === 'string' && x; }).join(''); return h || '<div class="info-bar">Not available in this build.</div>'; }, K = G.WTS_perfkit;
        var btns = '<div class="wts-tabs" id="ig_tabs">' + TABS.map(function (t) { return '<button type="button" class="wts-tab" id="ig_tab_' + t[0] + '" data-igtab="' + t[0] + '">' + _esc(t[1]) + '</button>'; }).join('') + '</div>';
        var bar = K ? K.bar({ id: 'ig', take: true, send: true, more: true, say: '<span title="' + _esc(SCREEN + '; ' + PROVISIONAL) + '">Screening, provisional</span>' }) : '<div class="wts-bar"></div>';
        body.innerHTML = '<div id="ig_root" class="pgk" data-help="integrity"><style>' + CSS + '</style>' +
            '<div class="wts-top">' + bar.replace('<div class="wts-bar">', '<div class="wts-bar">' + btns) + '<div class="wts-ans rp-skip" id="ig_ans"></div></div>' +
            '<div class="wts-body"><div id="ig_msg" class="rp-skip" role="status" aria-live="polite"></div><div id="ig_out" class="rp-skip" data-wts-pane="1" role="status"></div>' +
            '<div class="wts-io" id="ig_io"><div class="wts-in" id="ig_in">' +
            '<div id="ig_pn_1" data-help="pipe" data-no-persist></div>' +
            '<div id="ig_pn_2" data-help="loads" data-no-persist hidden></div>' +
            '<div id="ig_pn_3" data-help="plot" hidden>' + _pane3(null) + '</div>' +
            '<div id="ig_pn_4" data-help="string" hidden>' + ext(4) + '</div>' +
            '<div id="ig_pn_5" data-help="annulus" hidden>' + ext(5) + '</div>' +
            '<div id="ig_pn_6" data-help="summary" hidden>' + _pane6() + '</div></div>' +
            '<div id="ig_res" class="wts-out" aria-live="off"></div></div></div>' +
            // the buttons of the old page: a script or a test can still press them, their places are the menus
            '<div class="wts-pane-off rp-skip" inert aria-hidden="true">' + [['casingsel', 'Use the Casing & Tubing selection'], ['blend', 'Use the brine-blend density'], ['steps', 'Steps from the Test Data Sheet'], ['csv', 'Every point as CSV']].map(function (x) { return '<button type="button" tabindex="-1" data-act="' + x[0] + '">' + _esc(x[1]) + '</button>'; }).join('') + '</div></div>';
        _paint();
        var root = _byId('ig_root'); ST.P = null; ST.draw = null; ST.plotH = 0;
        if (root && typeof root.addEventListener === 'function') {
            root.addEventListener('change', _refuse); root.addEventListener('change', _onChange); root.addEventListener('click', _onClick);
            if (K) { K.entry(root, {}, function () {}); K.live(root, function () { if (ST.draw && ST.tab === 3) ST.draw(); _room(); }); K.menus('ig', { take: function () { return G.WTS_takeFrom ? G.WTS_takeFrom.menu('integrity') : []; }, send: _sendRows, more: _moreRows }); }
        }
        if (typeof G.WTS_panes === 'function' && root) ST.P = G.WTS_panes(root, { key: 'integrity', label: 'Well Integrity', start: String(ST.tab), remember: false,
            tabs: TABS.map(function (t) { return { id: String(t[0]), label: t[1], el: _byId('ig_tab_' + t[0]), help: ['', 'pipe', 'loads', 'plot', 'string', 'annulus', 'summary'][t[0]] }; }), onOpen: function (id) { _panes(+id); } });
        _panes(ST.tab);
        G.calcIntegrity();
    }
    function _folds() { if (G.WTS_state && G.WTS_state.integrity) _dress(G.WTS_state.integrity); }
    // a line that is taken away: while its message stands, one Undo brings back every line of that kind removed since, each at its old place
    var GONE = null;
    G.WTS_integrity_page.removed = function (one, many, back) {
        if (!G.WTS_ui || !G.WTS_ui.done) return; var m = document.querySelector('.wts-msg'), root = _byId('ig_root');
        if (!GONE || GONE.many !== many || !m || GONE.msg !== m || GONE.root !== root) GONE = { many: many, list: [], root: root };
        var g = GONE; g.list.push(back);
        G.WTS_ui.done(g.list.length === 1 ? one : g.list.length + ' ' + many, { undo: function () { if (_byId('ig_root') !== root) return; GONE = null; while (g.list.length) g.list.pop()(); } });
        g.msg = document.querySelector('.wts-msg');
    };
    function _onPage() { return !!_byId('ig_root'); }
    if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
        // a live unit switch: panes ① / ② and the extension pane ④ (its headers, unit spans and labels are built by tabHtml) are rebuilt in
        // the new units (5.2 review fix; ⑤ rebuilds itself on render)
        document.addEventListener('wts:unit-system-changed', function () {
            if (!_onPage()) return;
            _paint();
            var p4 = _byId('ig_pn_4'); if (p4) { var h4 = _ext('tabHtml', 4).filter(function (x) { return typeof x === 'string' && x; }).join(''); if (h4) p4.innerHTML = h4; }
            G.calcIntegrity();
        });
        document.addEventListener('wts:wellperf-model-changed', function () { if (!_onPage()) return; if (!ST.selfWrite && !(G.WTS_integrity_page && G.WTS_integrity_page.busy > 0)) { _ext('reset'); _paint(); } G.calcIntegrity(); });
    }
    G.calcIntegrity = calcIntegrity;
    G.WTS_integrity_page.csv = csv;
    G.WTS_integrity_page.dress = _folds;                 // an extension that has written its result again by itself: folds, marks, answers
    G.WTS_integrity_page.ui = function () { return { dv: _dv, lab: _lab, fmt: _fmt, esc: _esc, parse: _parse, write: _write, tab: function () { return ST.tab; }, setTab: _setTab, metric: _metric }; };
    G.WTS_calcRegistry.integrity = {
        key: 'integrity',
        title: 'Well Integrity',
        navTitle: 'Integrity',
        sub: 'Casing and tubing load cases, test-string forces and annulus pressure build-up (screening)',
        group: 'Well Test & Flowlines',
        icon: '&#9636;',
        render: render,
        // the search box finds the fields of the open tab by itself; those of the other five, which are not drawn, come from here
        find: function () {
            var out = [], word = function (l) { return String(l.getAttribute('data-short') || l.textContent || '').replace(/\s+/g, ' ').replace(/\s*\([^()]*\)\s*$/, '').trim(); };
            TABS.forEach(function (t) {
                var p = _byId('ig_pn_' + t[0]); if (t[0] === ST.tab || !p || !p.querySelectorAll) return;
                [].forEach.call(p.querySelectorAll('.fg-item'), function (f) { var l = f.querySelector('label'), c = f.querySelector('input,select'), n = l && word(l); if (!c || !c.id || !n) return;
                    out.push({ id: c.id, label: n + ' · ' + t[1], names: [n], run: function () { _setTab(t[0]); var e = _byId(c.id); if (e && G.WTS_panes && G.WTS_panes.reveal) G.WTS_panes.reveal(e, { focus: true, ring: true }); else if (e) e.focus(); } }); });
            });
            // the columns of the three tables, by their heads; the first line stands for the column
            var to = function (tab, id, n, where, other) { out.push({ id: id, label: n + ', ' + where + ' · ' + TABS[tab - 1][1], names: [n], run: function () { _setTab(tab); var e = _byId(id) || (other && document.querySelector(other)); if (!e) return; if (G.WTS_panes && G.WTS_panes.reveal) G.WTS_panes.reveal(e, { focus: true, ring: true }); else e.focus(); } }); };
            if (_byId('ig_r_0_grade')) [['grade', 'Grade'], ['burst', 'Burst rating'], ['coll', 'Collapse rating'], ['ten', 'Tension rating']].forEach(function (f) { to(1, 'ig_r_0_' + f[0], f[1], 'string 1'); });
            var X = G.WTS_integrity_ext || {}; if (X.tsf && X.tsf.columns) X.tsf.columns().forEach(function (c) { to(4, 'ig_tsf_s0_' + c[0], c[1], 'step 1', '#ig_tsf_steps_card [data-act=tsf-defaults]'); });
            if (X.apb && X.apb.columns) X.apb.columns().forEach(function (c) { to(5, 'ig_apb_' + c[0] + '_A', c[1], 'annulus A'); });
            return out;
        }
    };
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('integrity page'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
})();
