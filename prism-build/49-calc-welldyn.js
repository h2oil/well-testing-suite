// =============================================================================
// WTS — 49-calc-welldyn.js  (Round 9) — Well Dynamics page, route `welldyn` (lane WD3)
// -----------------------------------------------------------------------------
// docs/WELL-DYNAMICS-PLAN.md §2.1, §3.4–§3.8, §6, §7. Its own sidebar row in Production & Reservoir, right after the Well Performance
// hub row (owner 2026-11-13: "just build it into menu") — not a hub member; a dashboard tile from the registry.
//
// Contract
//   registry  WTS_calcRegistry.welldyn {key, title 'Well Dynamics', navTitle, sub, group 'Production & Reservoir', icon '&#8767;', badge,
//             bc, desc, hooks: {silent: true, after: → one calcWellDyn()}, render}
//   window.renderWellDyn(body), window.calcWellDyn() — re-reads the shared model (WTS_wp_model.read(); no copy is kept), rebuilds the
//             simulator only when the model hash (M without dyn) or the scenario settings changed and no run has data; the steady
//             reference is cached per model hash (sim.ref → opts.ref); it never starts a run (the page opens paused)
//   WTS_state.welldyn = {v:1, ok, playing, t, state, summary, model:{ok, notes}}
//   WTS_welldyn_page  test hook {state, sim, rec, play, pause, frame(ts), step, csv, runFile, load, scenario, scrub, cont, mark, …}
//   events    listens to 'wts:well-changed' / 'wts:project-loaded' (stop and discard the run), 'wts:wellperf-model-changed' (banner
//             "the well model changed — Rebuild"; ignored when detail.keys is exactly ['dyn'] — the page's own case save),
//             'wts:unit-system-changed' (re-render readouts), document 'visibilitychange' (hidden → pause; visible never resumes)
//   markup    #wd_root; header (#wd_go_wellperf, model status); #wd_toolbar (role toolbar, .rp-skip); #wd_timeline (.rp-skip: scrub slider,
//             marks, state strip, Continue from here); #wd_kpis; the wellbore (#wd_cv_well, #wd_cv_nav) and the chart tabs (.rp-skip);
//             cards Scenario and Cases; #wd_res = the compact report block, always visible (inputs, run summary, KPI chips, wellbore and
//             trend canvases at fixed sizes, state timeline, provisional methods, verdicts, Notes)
//
// Run loop (WD-D9): requestAnimationFrame only while playing; paused, hidden, ended or off the page → no frame is requested. No
// setInterval, no polling, no function wrapping (setTimeout(frame, 16) only while playing, and only without requestAnimationFrame).
// The loop keeps a simulated-time target (target += speed · Δwall) and runs the engine with run(target − t, {maxWallMs: 10}); the
// engine never splits a step, so the overshoot is carried; after a wall-limited frame the target may lead the engine by at most
// speed × 0.1 s (the deficit is dropped and the achieved speed is shown: "running slower than ×N").
// Engines are resolved at call time (WTS_wd_engine, WTS_wd_rec, WTS_wd_view); a missing engine shows a plain "not available" state.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var KEY = 'welldyn', TITLE = 'Well Dynamics';
    var SUB = 'Transient well simulation: loading, unloading, shut-in, start-up and lift in time';
    var PATM = 14.696, SPEEDS = [1, 10, 60, 300, 1000], DEF_SPEED = 60;
    var PROVISIONAL_TXT = 'provisional — not verified against a published example';
    var TABS = [['rates', 'Rates and pressures'], ['press', 'Pressures'], ['nodal', 'IPR / VLP'], ['whp', 'THP vs rate'], ['depth', 'Depth log'], ['lift', 'Lift'], ['close', 'Close-up']];
    var LAYERS = [['phase', 'Phase'], ['regime', 'Flow regime'], ['pressure', 'Pressure'], ['holdup', 'Holdup'], ['velocity', 'Velocity']];
    var PRESETS = [['steady', 'Steady flow'], ['beanup', 'Bean-up steps'], ['shutin', 'Shut-in build-up'], ['gasload', 'Gas-well loading'],
        ['foamer', 'Foamer'], ['cycle', 'Intermittent'], ['glunload', 'Gas-lift unloading'], ['espstart', 'ESP start']];
    var EV_TYPES = [['bean', 'Bean'], ['shutin', 'Shut in'], ['open', 'Open'], ['psep', 'Separator'], ['foamer', 'Foamer'], ['gl', 'Lift gas'], ['esp', 'ESP']];
    // 4.7 (audit welldyn-08): the events editor value is typed in the display units of its type (it was always read as
    // field units next to metric toolbar fields: 5,515 typed for 800 psig scheduled a 5,515 psig separator).
    var EV_CAT = { psep: ['pressureG', 'psig'], gl: ['gasRateSmall', 'Mscf/d'] };
    // the unit stands at the value (6.5): with a button for separator and lift gas, so "60 bar" can be typed there as in the strip
    function _evUnit() {
        var e = _byId('wd_ev_v'), sel = _byId('wd_ev_type'); if (!e || !sel) return;
        var ty = sel.value, c = EV_CAT[ty], u = c ? _lab(c[0], c[1]) : { bean: '64ths', foamer: 'ppm', esp: 'Hz' }[ty] || '', none = ty === 'shutin' || ty === 'open', U = _U(), l = e.closest && e.closest('.fg-item') ? e.closest('.fg-item').querySelector('label') : null;
        if (c) e.setAttribute('data-wts-entry', c[0] + '|' + u + '|' + u); else e.removeAttribute('data-wts-entry');
        if (l) l.textContent = 'Value' + (u ? ' (' + u + ')' : ''); e.placeholder = none ? 'not needed' : ''; e.readOnly = none; if (none && e.value !== '') e.value = '';
        if (U && U.unitButtons && e.closest) U.unitButtons(e.closest('.wd-evadd'));
    }
    // 4.7 (audit welldyn-07): the CSV units follow the page by default ('page'); the old select (wd_csv_sys, autosaved with the
    // system of the visit that built it) is replaced, so a stale 'field' no longer wins after a switch to Metric.
    function _csvSys() { var v = _val('wd_csv_unit'); return v === 'metric' || v === 'field' ? v : (_metric() ? 'metric' : 'field'); }
    // a value typed there and not added yet stays the same pressure or rate in the other unit system, and has its own digits again on the way back
    function _evFlip() {
        var e = _byId('wd_ev_v'), sel = _byId('wd_ev_type'), c = e && sel ? EV_CAT[sel.value] : null, to = _metric() ? 'metric' : 'imperial', from = ST.evSys, U = _U(); ST.evSys = to;
        if (!c || !from || from === to || !U || !U.convertCategory) return; var t = e.value, v = parseFloat(t), m = e.__ev; if (!_fin(v)) return;
        e.value = m && m.now === t && m.sys === to ? m.was : String(Number(U.convertCategory(v, c[0], from, to).toPrecision(6))); e.__ev = { now: e.value, sys: from, was: t };
    }
    function _evValue(ty, v) {
        var c = EV_CAT[ty], U = _U();
        return (c && _fin(v) && _metric() && U && U.convertCategory) ? U.convertCategory(v, c[0], 'metric', 'imperial') : v;
    }
    var calcs = 0;
    var ST = {
        M: null, mHash: null, optsHash: null, refs: {}, sim: null, rec: null, err: null, playing: false, ended: false, speed: DEF_SPEED, target: 0,
        lastTs: null, raf: 0, rafKind: null, frameN: 0, ach: { t0: null, s0: 0, w0: 0, val: null }, scrubT: null, wb: null, nav: null, tab: 'rates',
        layer: 'phase', modelStale: false, settingsStale: false, run: null, runNote: null, markStart: null, trail: [], events: [],
        endT: 4 * 3600, lastState: null, live: '', note: '', loud: false, closeInfo: null, csvOpen: false, fail: null, ask: null, kept: null, madeBy: null, box: null,
        panes: null, charts: null, strip: null
    };

    // ── helpers ───────────────────────────────────────────────────────────────
    function _byId(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _now() { try { return (G.performance && typeof G.performance.now === 'function') ? G.performance.now() : Date.now(); } catch (e) { return Date.now(); } }
    function _emit(name, detail) {
        try {
            if (typeof document === 'undefined' || !document.dispatchEvent) return;
            var ev = (typeof CustomEvent === 'function') ? new CustomEvent(name, { detail: detail }) : null;
            if (ev) document.dispatchEvent(ev);
        } catch (e) { /* smoke stub */ }
    }
    function _NS(n) { var o = G[n]; return (o && typeof o === 'object') ? o : null; }
    function _E() { var E = _NS('WTS_wd_engine'); return (E && typeof E.create === 'function') ? E : null; }
    function _REC() { var R = _NS('WTS_wd_rec'); return (R && typeof R.create === 'function') ? R : null; }
    function _V() { var V = _NS('WTS_wd_view'); return (V && typeof V.wellbore === 'function') ? V : null; }
    function _pref(k, v) {
        var key = 'wtspref_wd_' + k;
        try {
            if (v === undefined) { var s = G.localStorage ? G.localStorage.getItem(key) : null; return s == null ? null : s; }   /* ls-raw: device pref */
            if (typeof G.WTS_lsSet === 'function') G.WTS_lsSet(key, String(v));
            else if (G.localStorage) G.localStorage.setItem(key, String(v));   /* ls-raw: fallback (no host WTS_lsSet: smoke stub, tests) */
        } catch (e) { /* private window, blocked storage */ }
        return null;
    }
    function _hms(t) {
        if (!_fin(t)) return '—';
        var s = Math.max(0, Math.round(t)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
        return h + ':' + (m < 10 ? '0' : '') + m + ':' + (x < 10 ? '0' : '') + x;
    }
    function _hmin(t) {
        if (!_fin(t)) return '—';
        var m = Math.round(Math.max(0, t) / 60), h = Math.floor(m / 60); m = m % 60;
        return h ? h + ' h ' + m + ' min' : m + ' min';
    }

    // ── units (display) — the categories and helpers the Well Performance page uses ──
    function _U() { return G.WTS_units; }
    function _metric() { var U = _U(); return !!(U && U.getSystem && U.getSystem() === 'metric'); }
    function _hasCat(cat) { var U = _U(); return !!(U && U.CATEGORIES && U.CATEGORIES[cat]); }
    function _dv(v, cat) { var U = _U(); return (_fin(v) && _metric() && _hasCat(cat) && U.convertCategory) ? U.convertCategory(v, cat, 'imperial', 'metric') : v; }
    function _back(v, cat) { var U = _U(); return (_fin(v) && _metric() && _hasCat(cat) && U.convertCategory) ? Number(U.convertCategory(v, cat, 'metric', 'imperial').toPrecision(12)) : v; }
    function _lab(cat, imp) { var U = _U(); return (_metric() && _hasCat(cat)) ? U.CATEGORIES[cat].metric.label : imp; }
    function _fmt(v, d) {
        if (v == null || !_fin(v)) return '—';
        var s = ((typeof (typeof window !== 'undefined' ? window : globalThis).WTS_fmtNum === 'function') ? (typeof window !== 'undefined' ? window : globalThis).WTS_fmtNum(v, 0, (d == null ? 2 : d)) : Number(v).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: (d == null ? 2 : d) }));   // 4.7
        return s === '-0' ? '0' : s;
    }
    function _u(v, cat, d, imp, dMet) { if (!_fin(v)) return '—'; return _fmt(_dv(v, cat), _metric() ? (dMet == null ? d : dMet) : d) + ' ' + _lab(cat, imp); }
    function _canon(fn) { var U = _U(); return (U && U.runCanonical) ? U.runCanonical(fn) : fn(); }
    function _decComma() { return !!(G.WTS_a11y && typeof G.WTS_a11y.decimalComma === 'function' && G.WTS_a11y.decimalComma()); }
    function _isGas(M) { return !!(M && M.fluid && /gas|condensate/.test(M.fluid.type) && M.fluid.type !== 'gasinj'); }
    function _rateCat(M) { return _isGas(M) ? ['gasRateSmall', 'Mscf/d'] : ['liquidRate', 'STB/d']; }
    function _reduced() { try { return !!(G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
    function _phone() { var w = G.innerWidth; return _fin(w) && w <= 600; }
    function _UI() { return _NS('WTS_ui'); }

    // ── the shared model ──────────────────────────────────────────────────────
    function _read() {
        var W = G.WTS_wp_model; if (!W || typeof W.read !== 'function') return null;
        try { return W.read(); } catch (e) { return null; }
    }
    function _hash(o) { var R = _REC(); if (R && R.hash) return R.hash(o); var E = _E(); if (E && E.hash) return E.hash(o); return JSON.stringify(o).length + ':' + JSON.stringify(o).slice(0, 64); }
    function _modelHash(M) { if (!M) return null; var c = _clone(M); delete c.dyn; delete c.meta; return _hash(c); }
    // the mid-perforation depth the engines use: the entered one, else the middle of the perforations (WTS_wp_well.build)
    function _midPerf(M) { var w = (M && M.well) || {}; return _fin(w.midPerfMd) ? w.midPerfMd : (_fin(w.perfTopMd) && _fin(w.perfBotMd) ? (w.perfTopMd + w.perfBotMd) / 2 : null); }
    function _hasChoke(M) { return !!(M && M.surface && M.surface.choke && M.surface.choke.present !== false); }
    function _iprLabel(k) { var m = G.WTS_wp_ipr && G.WTS_wp_ipr.models && G.WTS_wp_ipr.models[k]; return (m && m.label) || k || '—'; }
    function _methodLabel(k) { var E = _E(), m = E && E.METHODS && E.METHODS[k]; return (m && m.label) || String(k).replace(/_/g, ' '); }
    function _modelStatus(M) {
        var notes = [], ok = true;
        if (!M) return { ok: false, notes: ['the well model is not available'] };
        if (!_fin(M.res.pr)) { ok = false; notes.push('average reservoir pressure p̄r needed'); }
        if (!M.well.strings || !M.well.strings.length) notes.push('no strings: the default tubing is used');
        if (!_fin(_midPerf(M))) notes.push('mid-perforation depth not set');
        if (M.fluid.type === 'waterinj' || M.fluid.type === 'gasinj') { ok = false; notes.push('injection wells are not simulated in time'); }
        if (M.fluid.rv && M.fluid.rv.mode && M.fluid.rv.mode !== 'none') { ok = false; notes.push('a vaporised-condensate (Rv) fluid is not simulated in time'); }
        return { ok: ok, notes: notes };
    }
    function _modelSummary(M) {
        if (!M) return '—';
        var ft = { oil: 'Oil', gas: 'Gas', condensate: 'Gas-condensate', water: 'Water', gasinj: 'Gas injector', waterinj: 'Water injector' }[M.fluid.type] || M.fluid.type;
        var sv = M.well.survey || [], td = sv.length ? sv[sv.length - 1][0] : null;
        var lift = { none: 'natural flow', gaslift: 'gas lift', esp: 'ESP' }[M.lift.type] || M.lift.type;
        return ft + ' · inflow ' + _iprLabel(M.res.model) + ' · ' + (_fin(_midPerf(M)) ? 'mid-perf ' + _u(_midPerf(M), 'length', 0, 'ft') + ' MD' : (td ? 'TD ' + _u(td, 'length', 0, 'ft') : 'well —')) +
            ' · ' + (sv.length ? sv.length + ' survey stations' : 'vertical') + ' · ' + lift;
    }
    // the line in the bar: what kind of well it is, and whether the model is complete
    function _modelShort(M) {
        if (!M) return 'no well model';
        var ft = { oil: 'Oil', gas: 'Gas', condensate: 'Gas-condensate', water: 'Water', gasinj: 'Gas injector', waterinj: 'Water injector' }[M.fluid.type] || M.fluid.type, d = _midPerf(M);
        return ft + (_fin(d) ? ', ' + _u(d, 'length', 0, 'ft') : '') + ', ' + ({ none: 'natural flow', gaslift: 'gas lift', esp: 'ESP' }[M.lift.type] || M.lift.type);
    }
    function _wellName() {
        var W = G.WTS_wells;
        try {
            if (W && typeof W.list === 'function') { var l = W.list() || [], a = l.filter(function (x) { return x && x.active; })[0]; if (a && a.name) return String(a.name); }
        } catch (e) { /* ignore */ }
        return 'Well';
    }
    // the model as a replay file carries it (§3.7): the Well Performance scalars (wp_*) and the table record
    function _modelForFile() {
        var sc = {}, tb = {};
        try {
            var s = G.localStorage ? G.localStorage.getItem('wts_page_wellperf') : null;   /* ls-raw: read-only copy of the shared scalars */
            var p = s ? JSON.parse(s) : null;
            if (p && _isObj(p.f)) Object.keys(p.f).forEach(function (k) { if (/^wp_/.test(k)) sc[k] = p.f[k]; });
        } catch (e) { sc = {}; }
        var W = G.WTS_wp_model;
        if (W && typeof W.readRaw === 'function') {
            var r = W.readRaw();
            // the §3.7 table list plus tests and cases (additive): they are part of M, so the engine's model hash of a file-built
            // simulator equals the live one and a file snapshot can be continued
            if (r && r.status === 'ok' && r.rec) ['survey', 'strings', 'restrictions', 'geo', 'flowline', 'rating', 'beans', 'lab', 'pump', 'corrSections', 'layers', 'glValves', 'tests', 'cases'].forEach(function (k) {
                if (r.rec[k] !== undefined) tb[k] = _clone(r.rec[k]);
            });
        }
        return { scalars: sc, tables: tb };
    }
    // meta: the mark the engine gives a snapshot takes in the size of the stored record too, and the page writes the name of the scenario into that record.
    // A model built from the file has another size. The file says what the run had (modelMeta): without it Continue is refused although the well is the same
    function _modelFromFile(model, meta) {
        var W = G.WTS_wp_model; if (!W || typeof W.read !== 'function' || typeof W.empty !== 'function') return null;
        var rec = W.empty();
        Object.keys((model && model.tables) || {}).forEach(function (k) { if (k !== 'dyn' && model.tables[k] != null) rec[k] = _clone(model.tables[k]); });
        var d = { wts_wellperf_model: JSON.stringify(rec) };
        var mem = { getItem: function (k) { return k in d ? d[k] : null; }, setItem: function (k, v) { d[k] = String(v); }, removeItem: function (k) { delete d[k]; } };
        try { var M = W.read({ storage: mem, scalars: (model && model.scalars) || {} }); return M && _isObj(meta) ? Object.freeze(Object.assign({}, M, { meta: _clone(meta) })) : M; } catch (e) { return null; }
    }

    // ── settings (scenario scalars wd_*) ──────────────────────────────────────
    var DEFS = { wd_start: 'steady', wd_static: 'liquid', wd_liquid: 'water', wd_level: 4000, wd_dur: 4, wd_cells: 60, wd_resmode: 'ipr', wd_prior: 'auto',
        wd_prior_h: 720, wd_closure: 'corr', wd_fallback: false, wd_belfroid: false, wd_backflow: true, wd_temp: 'frozen', wd_preset: 'steady',
        wd_k: '', wd_h: '', wd_phi: '', wd_ct: '', wd_mu: '', wd_B: '', wd_rw: '', wd_re: '', wd_S: '' };
    function _val(id) {
        var e = _byId(id); if (!e) return DEFS[id];
        if (e.type === 'checkbox') return !!e.checked;
        return e.value;
    }
    function _numv(id) { var v = parseFloat(_val(id)); return _fin(v) ? v : null; }
    function _settings() {
        return _canon(function () {
            var start = _val('wd_start') === 'static' ? 'static' : 'steady';
            var res = { mode: _val('wd_resmode') === 'transient' ? 'transient' : 'ipr', backflow: _val('wd_backflow') !== false };
            ['k', 'h', 'phi', 'ct', 'mu', 'B', 'rw', 're', 'S'].forEach(function (k) { var v = _numv('wd_' + k); if (v !== null) res[k] = v; });
            var pk = _val('wd_prior'); if (pk === 'auto' || !pk) pk = start === 'steady' ? 'steady' : 'none';
            res.prior = { kind: pk, t_h: _numv('wd_prior_h') || 720, shut_h: 0 };
            var st = { kind: ['gas', 'liquid', 'level'].indexOf(_val('wd_static')) !== -1 ? _val('wd_static') : 'liquid', liquidTopMd: null, liquid: _val('wd_liquid') === 'oil' ? 'oil' : 'water' };
            if (st.kind === 'level') st.liquidTopMd = _numv('wd_level');
            return {
                cells: Math.max(20, Math.min(200, Math.round(_numv('wd_cells') || 60))), start: start, static: start === 'static' ? st : null, reservoir: res,
                closure: _val('wd_closure') === 'driftflux' ? 'driftflux' : 'corr', fallback: !!_val('wd_fallback'), loading: { belfroid: !!_val('wd_belfroid') },
                temperature: _val('wd_temp') === 'relax' ? 'relax' : 'frozen', duration_s: Math.max(60, (_numv('wd_dur') || 4) * 3600)
            };
        });
    }
    function _optsOf(set) {
        var o = _clone(set); delete o.duration_s;
        if (!o.static) delete o.static;
        o.events = _clone(ST.events) || [];
        return o;
    }
    // the state of the scenario as two marks, the settings and the events: an event the simulator already follows never hides or causes a changed setting
    function _optsKey(set) { var o = _optsOf(set || _settings()), ev = o.events; delete o.events; return _hash(o) + '|' + _hash(ev); }
    // the parameters the transient reservoir still lacks, resolved as WTS_wd_res resolves them: the Scenario → Reservoir entries, then the
    // well's dyn.res, then the IPR parameters (μ comes from the fluid at p̄r when not entered; B is not used by the line source)
    function _resName(k) { return { phi: 'φ', ct: 'c_t', rw: 'r_w', re: 'r_e' }[k] || k; }
    function _resComplete(r) {
        var M = ST.M || _read(), dr = (M && M.dyn && M.dyn.res) || {}, ip = (M && M.res && M.res.params) || {};
        var ALT = { k: ['k'], h: ['h'], phi: ['phi'], ct: ['ct'], rw: ['rw'], re: ['re'] };
        return ['k', 'h', 'phi', 'ct', 'rw', 're'].filter(function (k) {
            if (_fin(r[k]) && r[k] > 0) return false;
            if (_fin(+dr[k]) && +dr[k] > 0) return false;
            return !ALT[k].some(function (a) { return _fin(+ip[a]) && +ip[a] > 0; });
        });
    }

    // ── simulator life cycle ──────────────────────────────────────────────────
    function _dispose() {
        _pause('reset');
        if (ST.rec && ST.rec.detach) ST.rec.detach();
        if (ST.sim && typeof ST.sim.dispose === 'function') { try { ST.sim.dispose(); } catch (e) { /* ignore */ } }
        ST.sim = null; ST.rec = null; ST.trail = []; ST.scrubT = null; ST.ended = false; ST.markStart = null; ST.lastState = null; ST.fail = null;
    }
    var KEEP = ['sim', 'rec', 'M', 'mHash', 'optsHash', 'endT', 'run', 'runNote', 'runEv', 'runEv0', 'runWarnings', 'viewSim', 'events', 'presetKey', 'evEdited', 'scrubT', 'ended', 'fail', 'markStart', 'createOpts',
        'note', 'loud', 'err', 'trail', 'target', 'madeBy', 'modelStale', 'settingsStale', 'lastState', 'closeInfo'];
    function _raw() { return _canon(function () { var o = {}; Object.keys(DEFS).forEach(function (id) { o[id] = _val(id); }); return o; }); }      // Field units, as the record of the page: the unit system may change before they come back
    function _forget() { var K = ST.kept; ST.kept = null; if (!K) return; if (K.rec && K.rec.detach) K.rec.detach(); if (K.sim && K.sim !== ST.sim && K.sim.dispose) { try { K.sim.dispose(); } catch (e) { /* ignore */ } } }
    function _keep() {
        _pause('reset'); _forget();
        var o = { ctl: _raw() }; KEEP.forEach(function (k) { o[k] = ST[k]; }); o.events = _clone(ST.events) || [];
        ST.sim = null; ST.rec = null; ST.run = null; ST.viewSim = null;      // the next _build() finds nothing to throw away
        ST.kept = o; return o;
    }
    function _undo() {
        var K = ST.kept; if (!K || !_byId('wd_root')) return false; ST.kept = null;
        var t = _hasData() && !ST.run ? _span()[1] : null, tk = K.run || !K.rec || !K.rec.count() ? null : K.rec.span()[1];
        if (t !== null) _keep(); else _dispose();                       // a run made since then changes places with the old one: Undo brings it back again
        _canon(function () { Object.keys(K.ctl).forEach(function (id) { _setCtl(id, K.ctl[id]); }); });
        KEEP.forEach(function (k) { ST[k] = K[k]; }); ST.ask = null;
        _syncScenario(); _checkOld(); _mountViews(); _renderAll(); _publish();
        if (t !== null) _done((tk === null ? 'Brought back' : 'Run of ' + _hms(tk) + ' is back') + ', the one of ' + _hms(t) + ' taken off the page', true);
        return true;
    }
    // "Undo" stands beside the message while there is something to bring back: a recorded run, a replay, or events typed by hand
    function _done(text, had) { var U = _UI(); if (U && U.done) U.done(text, had ? { undo: _undo } : null); else ST.note = text; }
    function _worth() { return _hasData() || !!ST.run || ST.presetKey === 'own' || !!ST.evEdited; }
    function _hasData() { return !!(ST.rec && ST.rec.count && ST.rec.count() > 1); }
    function _build(why) {
        _dispose();
        ST.run = null; ST.runNote = null;
        ST.M = _read(); ST.mHash = _modelHash(ST.M);
        var set = _settings(), E = _E(), RC = _REC();
        ST.endT = set.duration_s;
        ST.optsHash = _optsKey(set); ST.madeBy = _raw(); ST.ask = null;
        ST.modelStale = false; ST.settingsStale = false;
        if (!ST.M) { ST.err = { code: 'NO_MODEL', msg: 'The well model is not available.' }; return false; }
        if (!E) { ST.err = { code: 'MISSING_ENGINE', msg: 'The Well Dynamics engine is not available in this build.' }; return false; }
        var ms = _modelStatus(ST.M);
        if (!ms.ok) { ST.err = { code: 'MODEL', msg: 'Set up this well in Nodal Analysis first: ' + ms.notes.join('; ') + '.' }; return false; }
        var opts = _optsOf(set);
        ST.createOpts = _clone(opts);                                   // the settings of this simulator (a replay file carries them)
        var ref = ST.refs[ST.mHash]; if (ref) opts.ref = ref;
        var t0 = _now(), sim;
        try { sim = E.create(ST.M, opts); } catch (e) { if (typeof console !== 'undefined') console.error('[welldyn] create', e); sim = { ok: false, code: 'ENGINE_ERROR', errors: [String(e && e.message)] }; }
        ST.createMs = _now() - t0;
        if (!sim || sim.ok === false) {
            var code = sim && sim.code || 'ENGINE_ERROR';
            ST.err = { code: code, msg: _refusal(code, sim) };
            return false;
        }
        ST.err = null;
        if (sim.ref && ST.mHash) ST.refs = (function () { var o = {}; o[ST.mHash] = sim.ref; return o; })();   // one cached reference (C7)
        ST.sim = sim;
        if (RC) { ST.rec = RC.create({ every_s: 10, snapEvery_s: 60, capMB: 32 }); ST.rec.attach(sim); }
        sim.on('state', _onState);
        ST.target = sim.state.t; ST.lastState = sim.state.well && sim.state.well.state;
        _mountViews();
        return true;
    }
    function _refusal(code, r) {
        var m = {
            NO_STEADY: 'No stable operating point for this well at these settings: start from a static well (Set-up, Start).',
            RV_NOT_IN_TRANSIENT: 'A vaporised-condensate (Rv) fluid is not simulated in time; switch the fluid to the wet-gas model in Nodal Analysis.',
            INJECTOR: 'Injection wells are not simulated in time.',
            GL_NOT_APPLICABLE: 'Gas lift does not apply to this well (Nodal Analysis, Lift).',
            ESP_NOT_APPLICABLE: 'The ESP does not apply to this well (Nodal Analysis, Lift).',
            MISSING_ENGINE: 'A shared engine is not available in this build.',
            NOT_BUILT: 'The Well Dynamics engine is being built.'
        }[code];
        return m || ('The simulator could not start' + (r && r.errors && r.errors.length ? ': ' + String(r.errors[0]).slice(0, 200) : '.'));
    }
    function _onState(d) {
        if (!d || !d.to) return;
        _syncShut(); var E = _E(), lab = (E && E.STATES && E.STATES[d.to] && E.STATES[d.to].label) || d.to;
        ST.live = 'Well state: ' + lab + ' at ' + _hms(d.t); if (ST.playing) return;      // nothing is read out while a run plays
        var lr = _byId('wd_live'); if (lr) lr.textContent = ST.live;
    }

    // ── run loop (WD-D9) ─────────────────────────────────────────────────────
    function _req() {
        if (ST.raf) return;
        if (typeof G.requestAnimationFrame === 'function') { ST.rafKind = 'raf'; ST.raf = G.requestAnimationFrame(_frame); }
        else if (typeof G.setTimeout === 'function') { ST.rafKind = 'to'; ST.raf = G.setTimeout(function () { _frame(_now()); }, 16); }
    }
    function _cancel() {
        if (!ST.raf) return;
        try { if (ST.rafKind === 'raf' && typeof G.cancelAnimationFrame === 'function') G.cancelAnimationFrame(ST.raf); else if (typeof G.clearTimeout === 'function') G.clearTimeout(ST.raf); } catch (e) { /* ignore */ }
        ST.raf = 0;
    }
    function _play() {
        if (ST.playing) return true;
        if (!ST.sim && !_build('play')) { _renderAll(); return false; }
        // 4.8 (audit welldyn-12): a run stopped by a failed step does not play on (the engine has ended: Play used to request frames forever
        // at the failure time); Continue from here or Reset are the ways on
        if (ST.fail || (ST.sim.ended && !(ST.sim.state && ST.sim.state.ctl && ST.sim.state.ctl.ended) && ST.scrubT === null)) {
            _tell(_failNote(ST.fail)); _syncToolbar(); _renderAll(); return false;
        }
        if (ST.scrubT !== null) { ST.scrubT = null; }
        var S = ST.sim.state;
        if (S.t >= ST.endT - 1e-9) { ST.endT = S.t + _settings().duration_s; ST.ended = false; }
        ST.note = String(ST.note || '').replace(/, at Play$/, ''); if (ST.loud) { ST.loud = false; ST.note = ''; }
        _keepOn(); ST.playing = true; ST.lastTs = null; ST.target = S.t; ST.ach = { t0: null, s0: S.t, w0: 0, val: null };
        _syncToolbar(); _renderNote();
        _req();
        _publish();
        return true;
    }
    function _pause(why) {
        ST.playing = false; _cancel(); ST.lastTs = null;
        if (why === 'end') ST.ended = true;
        _syncToolbar();
        if (why !== 'reset') {
            _renderSlow(); _publish();
            // the Quick Report snapshot of the current state and the run summary (the host's own debounce waits for a click)
            if (_byId('wd_root') && typeof G.WTS_snapshotNow === 'function') { try { G.WTS_snapshotNow(); } catch (e) { /* ignore */ } }
        }
        if (why === 'end') _jobDone();   // 5.1 (C51-6): the run reached its end (a failed step stops through _onFail, never here)
    }
    function _jobDone() {
        try {
            if (typeof document === 'undefined' || typeof document.dispatchEvent !== 'function' || typeof CustomEvent !== 'function') return;
            var W = G.WTS_wells, wid = null; try { wid = W && typeof W.active === 'function' ? (W.active() || null) : null; } catch (e) { wid = null; }
            document.dispatchEvent(new CustomEvent('wts:job-done', { detail: { route: 'welldyn', kind: 'wdRun', ok: true, label: 'Well Dynamics run', wellId: wid, at: new Date().toISOString() } }));
        } catch (e) { /* a listener never breaks the run */ }
    }
    function _frame(ts) {
        ST.raf = 0;
        if (!_byId('wd_root') || (typeof document !== 'undefined' && document.hidden) || !ST.playing || !ST.sim) { if (ST.playing && !_byId('wd_root')) ST.playing = false; return; }
        var sim = ST.sim, S = sim.state;
        var dw = ST.lastTs == null ? 0 : Math.max(0, Math.min(100, ts - ST.lastTs));
        ST.lastTs = ts;
        ST.target += ST.speed * dw / 1000;
        if (ST.target > ST.endT) ST.target = ST.endT;
        var r = null;
        if (ST.target > S.t + 1e-9) {
            try { r = sim.run(ST.target - S.t, { maxWallMs: 10 }); } catch (e) { if (typeof console !== 'undefined') console.error('[welldyn] run', e); r = { ok: false, code: 'ENGINE_ERROR' }; }
        }
        if (ST.target > S.t + ST.speed * 0.1) ST.target = S.t + ST.speed * 0.1;          // the target may not run away after a wall-limited frame
        // achieved speed: simulated / wall over the last second
        var a = ST.ach;
        if (a.t0 == null) { a.t0 = ts; a.s0 = S.t; }
        else if (ts - a.t0 >= 1000) { a.val = (S.t - a.s0) / ((ts - a.t0) / 1000); a.t0 = ts; a.s0 = S.t; }
        ST.frameN++;
        _drawLive(dw / 1000);
        if (ST.frameN % 6 === 0) { _syncStrip(); _syncShut(); _renderKpis(); _renderTimeline(); _renderChart(); }
        if (r && r.ok === false) { _onFail(r); return; }
        if ((r && r.stopped === 'end') || S.t >= ST.endT - 1e-9) { _pause('end'); return; }
        _req();
    }
    // ── a failed step (4.8, audit welldyn-12) ─────────────────────────────────
    // The engine ends the run when a step fails every halving and every fallback (choke hold 4.6.1, blocked-in hold 4.6.2). The page
    // stops cleanly, names the time, the cause and the operating event that preceded the failure, and scrubs to the last snapshot at or
    // before that event so Continue from here resumes there without it (the event is refused: logged as refused and removed from the
    // scenario). With no operating event before the failure the engine (deterministic) would fail again at the same moment: no
    // Continue is offered, the settings must change (Reset)
    var FAIL_TYPES = { bean: 1, shutin: 1, open: 1, psep: 1, foamer: 1, gl: 1, esp: 1, cycle: 1 };
    var CAUSE_TXT = { DP_LIMIT: 'pressure change above the limit', NEWTON: 'the pressure iteration did not converge', MASS_NEG: 'a negative mass',
        CFL: 'the time step limit' };
    function _failEvent(sim, tFail) {
        var log = (sim && sim.log) || [];
        for (var i = log.length - 1; i >= 0; i--) {
            var e = log[i];
            if (!e || !FAIL_TYPES[e.type] || e.src === 'controller' || e.ignored || !(e.t <= tFail + 1e-9)) continue;
            return { t: e.t, type: e.type, args: _clone(e.args) || {}, src: e.src || 'user' };
        }
        return null;
    }
    function _sameEv(a, b) { return !!(a && b && Math.abs(a.t - b.t) < 1e-6 && a.type === b.type && JSON.stringify(a.args || {}) === JSON.stringify(b.args || {})); }
    function _logHas(log, ev) { return (log || []).some(function (l) { return _sameEv(l, ev) && !l.ignored; }); }
    // 5.0 (welldyn48-01 / -13): a static start whose column is heavier than the reservoir (first BHP above p̄r) with back-flow on — the
    // column drains into the formation and the tubing top can fall towards a vacuum; the engine does not take this start robustly in 5.0
    function _killStart() {
        var set = ST.run ? (ST.run.settings || {}) : _settings(), sim = ST.sim, rec = ST.rec;
        if (!set || set.start !== 'static' || (set.reservoir && set.reservoir.backflow === false) || !rec) return null;
        var pw = rec.series ? rec.series('pwf') : null, pr = sim && sim.C ? sim.C.pr : (ST.M && ST.M.res ? +ST.M.res.pr : NaN);
        var b0 = pw && pw.length ? pw[0] : NaN;
        return (_fin(b0) && _fin(pr) && b0 > pr + 1) ? { bhp0: b0, pr: pr } : null;
    }
    function _killStartTxt(K) { return 'The static column starts at BHP ' + _u(K.bhp0, 'pressureA', 0, 'psia') + ', above p̄r ' + _u(K.pr, 'pressureA', 0, 'psia') + ': with back-flow on it drains into the formation and the tubing top can fall towards a vacuum, not yet simulated robustly — switch back-flow off or start from a level.'; }
    function _failNote(F) {
        if (!F) return 'The run has ended: Reset to start again.';
        var K = _killStart();
        if (K) return 'The run stopped at ' + _hms(F.t) + ': the time step failed' + (F.cause ? ' (' + (CAUSE_TXT[F.cause] || F.cause) + ')' : '') + '. ' + _killStartTxt(K) + ' Reset starts again.';   // the event is not the cause here
        var why = 'The run stopped at ' + _hms(F.t) + ': ' + (F.code === 'ENGINE_ERROR' ? 'the engine stopped with an error' : 'the time step failed' + (F.cause ? ' (' + (CAUSE_TXT[F.cause] || F.cause) + ')' : '')) + '.';
        if (!F.ev) return why + ' No operating event preceded it, so the same settings fail again at the same moment: change the settings and Reset.';
        return why + ' It followed the event "' + _evLabel(F.ev) + '" at ' + _hms(F.ev.t) + (F.snapT != null ? '. Continue from here resumes at ' + _hms(F.snapT) +
            ' without that event (it is refused and removed from the scenario); Reset starts again.' : '; no snapshot before it: Reset starts again.');
    }
    function _onFail(r) {
        var sim = ST.sim, t = sim ? sim.state.t : 0;
        var F = { t: t, code: r.code || 'STEP_FAIL', cause: r.cause || null, ev: _failEvent(sim, t), snapT: null };
        // the last snapshot whose engine log does not hold the event yet (a snapshot at the event's own time normally precedes it)
        if (F.ev && ST.rec) { var sn = ST.rec.snapAt(F.ev.t); while (sn && _logHas(sn.log, F.ev)) sn = ST.rec.snapAt(sn.t - 1e-6); if (sn) F.snapT = sn.t; }
        ST.fail = F;
        _pause('error');
        ST.ended = true;
        if (F.snapT != null) ST.scrubT = F.snapT;                   // the moment Continue from here resumes from (the button shows)
        ST.note = _failNote(F); ST.loud = true;
        _syncToolbar(); _renderAll();
    }

    // ── controls → events (WD-D8) ─────────────────────────────────────────────
    function _act(fn) { if (!ST.sim && !_build('control')) { _renderAll(); return null; } var r = fn(ST.sim); _renderAll(); return r; }
    function _from(what) { ST.loud = false; ST.note = what + ' from ' + _hms(ST.sim ? ST.sim.state.t : 0) + (ST.playing ? '' : ', at Play'); }
    function _shutToggle() {
        if (ST.scrubT !== null && ST.sim && !ST.fail) return _tellLook();
        return _act(function (sim) {
            // 4.6.2: the toggle follows the well (a bean 0 or an intermittent programme may have shut it)
            var open = !(sim.state && sim.state.open), r = open ? sim.open() : sim.shutIn(); _from(open ? 'Open' : 'Shut in'); return r;
        });
    }
    // ── range checks of a control value or an event (4.6.2, audit welldyn-03): {ok, args} or {ok:false, msg} with the reason shown in #wd_note.
    // Bean 0 … the largest of 128/64 and the model's bean list (bean 0 = shut in at the choke); separator 0 psig … below p̄r; foamer and lift
    // gas ≥ 0; ESP 0 (off) or 30–90 Hz (the Well Performance ESP range); lift values only on a well with that lift
    var EV_LIM = { beanMax: 128, pSepMin: 0, espMin: 30, espMax: 90 };
    // field: the value is in field units whatever the unit system (the events editor's value box is untagged), so the limits are quoted in
    // field units too; the toolbar's tagged fields quote them in the display units
    function _evCheck(type, v, M, field) {
        M = M || ST.M;
        var fu = function (x, cat, imp) { return field ? _fmt(x, 0) + ' ' + imp : _u(x, cat, 0, imp); };
        var lift = M && M.lift ? M.lift.type : null, chk = !!(M && M.surface && M.surface.choke && M.surface.choke.present !== false), pr = M && M.res && _fin(M.res.pr) ? M.res.pr : NaN;
        var bad = function (msg) { return { ok: false, msg: msg }; };
        switch (type) {
            case 'bean':
                if (!chk) return bad('This well has no surface choke: use Shut in / Open.');
                var bm = Math.max(EV_LIM.beanMax, Math.max.apply(null, _beans(M)));
                if (!_fin(v) || v < 0 || v > bm) return bad('The bean must be between 0 and ' + bm + '/64 in (0 = shut in at the choke).');
                return { ok: true, args: { bean64: v } };
            case 'psep':
                var pmax = _fin(pr) ? pr - PATM : Infinity;
                if (!_fin(v) || v < EV_LIM.pSepMin || v >= pmax) return bad('The separator pressure must be at least ' + fu(EV_LIM.pSepMin, 'pressureG', 'psig') + (_fin(pmax) ? ' and below p̄r (' + fu(pmax, 'pressureG', 'psig') + ')' : '') + '.');
                return { ok: true, args: { psig: v } };
            case 'foamer':
                if (_fin(v) && v < 0) return bad('The foamer concentration cannot be negative.');
                return { ok: true, args: { on: _fin(v) && v > 0, ppm: _fin(v) ? v : 0, injMd: null } };
            case 'gl':
                if (lift !== 'gaslift') return bad('This well has no gas lift (Nodal Analysis, Lift).');
                if (_fin(v) && v < 0) return bad('The lift-gas rate cannot be negative.');
                return { ok: true, args: { qinj_Mscfd: _fin(v) ? v : 0, mode: 'valves' } };
            case 'esp':
                if (lift !== 'esp') return bad('This well has no ESP (Nodal Analysis, Lift).');
                if (_fin(v) && v !== 0 && (v < EV_LIM.espMin || v > EV_LIM.espMax)) return bad('The ESP frequency must be 0 (off) or between ' + EV_LIM.espMin + ' and ' + EV_LIM.espMax + ' Hz.');
                if (_fin(v) && v < 0) return bad('The ESP frequency cannot be negative.');
                return { ok: true, args: { on: _fin(v) && v > 0, freq: _fin(v) ? v : 0, ramp_Hz_s: 1 } };
            default: return { ok: true, args: {} };
        }
    }
    // a scheduled event this well cannot follow (a schedule kept from another well): the engine logs it as ignored, the page says so before the run
    function _evIgnored(e, M) {
        var lift = M && M.lift ? M.lift.type : null;
        if (!e || !M) return '';
        if (e.type === 'gl' && lift !== 'gaslift') return 'the well has no gas lift';
        if (e.type === 'esp' && lift !== 'esp') return 'the well has no ESP';
        if (e.type === 'bean' && M.surface && M.surface.choke && M.surface.choke.present === false) return 'the well has no surface choke';
        return '';
    }
    function _ignoredTxt() {
        var s = _vsim(), M = ST.run ? s && s.M : ST.M, L = (ST.run ? ST.runEv : ST.events) || [], T = [];
        L.forEach(function (e) { var w = _evIgnored(e, M); if (w) T.push(_evLabel(e) + ' at ' + _hms(e.t) + ' (' + w + ')'); });
        return T.length ? '⚠ Not used in this run: ' + T.slice(0, 3).join('; ') + (T.length > 3 ? '; and ' + (T.length - 3) + ' more events' : '') + '.' : '';
    }
    // a sentence that has to be read (refused, not possible, the run stopped): the line under the header; everything else is grey text in the bar
    // holds = while it is true: the sentence goes by itself with the moment or the replay it speaks of
    function _tell(msg, holds) { ST.note = msg; ST.loud = true; ST.holds = holds ? { msg: msg, on: holds } : null; _renderNote(); return { ok: false, code: 'RANGE', msg: msg }; }
    function _tellLook() { return _tell('You look at ' + _hms(ST.scrubT) + ' of the run. Go back to its end, or continue from here.', function () { return ST.scrubT !== null; }); }
    function _hushOld() { var H = ST.holds; if (!H) return; if (H.msg !== ST.note || !ST.loud) ST.holds = null; else if (!H.on()) { ST.holds = null; ST.note = ''; ST.loud = false; } }
    // the cells of the strip: name, how the value reads as an event, how it is checked, how the running well gets it
    var CELLS = {
        wd_bean: { ev: 'bean', num: function () { return _numv('wd_bean'); }, set: function (sim, v) { return sim.setChoke(v); } },
        wd_psep: { ev: 'psep', num: function () { return _canon(function () { return _numv('wd_psep'); }); }, set: function (sim, v) { return sim.setSeparator(v); } },
        wd_foam: { ev: 'foamer', num: function () { return _numv('wd_foam'); }, set: function (sim, v) { return sim.setFoamer({ on: v > 0, ppm: v, injMd: null }); } },
        wd_glq: { ev: 'gl', num: function () { return _canon(function () { return _numv('wd_glq'); }); }, set: function (sim, v) { return sim.setLift({ type: 'gaslift', qinj_Mscfd: v, mode: 'valves' }); } },
        wd_hz: { ev: 'esp', num: function () { return _numv('wd_hz'); }, set: function (sim, v) { var rp = _numv('wd_ramp'); return sim.setLift({ type: 'esp', on: v > 0, freq: v, ramp_Hz_s: _fin(rp) && rp > 0 ? rp : 1 }); } }
    };
    function _cellBad(id) {                                  // '' = the value can be taken, else the sentence that says what the cell takes
        if (id === 'wd_dur') { var h = _numv('wd_dur'); return _fin(h) && h >= 0.02 && h <= 10000 ? '' : 'Run for goes from 0.02 to 10,000 h.'; }
        var C = CELLS[id]; if (!C) return '';
        var v = C.num(); if (!_fin(v)) return { wd_bean: 'The bean needs a number (/64 in).', wd_psep: 'The separator pressure needs a number.', wd_foam: 'The foamer needs a number (ppm, 0 = off).', wd_glq: 'The lift gas needs a number.', wd_hz: 'The pump speed needs a number (Hz, 0 = off).' }[id];
        var c = _evCheck(C.ev, v, (ST.sim && ST.sim.M) || ST.M); return c.ok ? '' : c.msg;
    }
    function _derive(id) { var m = _cellBad(id), U = _UI(); if (m && U && U.refuse) U.refuse(_byId(id), m); }
    // everything that was set with one Enter: a new scenario first (it may ask), then the run time, then one event per value
    function _onSet(list) {
        var ids = list.map(function (x) { return x.key; }), sel = _byId('wd_preset'), k = sel && ids.indexOf('wd_preset') >= 0 ? sel.value : null;
        if (k && k !== _runKey()) { _presetPick(k, ids.filter(function (i) { return i !== 'wd_preset'; })); return; }
        _setCells(ids);
    }
    function _setCells(ids) {
        var U = _UI(), good = ids.filter(function (id) {
            var m = _cellBad(id); if (!m) return true;
            if (U && U.refuse) U.refuse(_byId(id), m); ST.note = m; ST.badSet = true; return false;
        }), Sn = ST.sim && ST.sim.state;
        // a well that is shut already does not take a bean of 0: the bean it has is the one of the next opening
        if (good.indexOf('wd_bean') >= 0 && CELLS.wd_bean.num() === 0 && Sn && !Sn.open && !(Sn.ctl && Sn.ctl.beanShut) && ST.scrubT === null) {
            var z = 'The well is shut already. The bean ' + _fmt(Sn.bean64, 1) + '/64 counts when it is opened.'; if (U && U.refuse) U.refuse(_byId('wd_bean'), z); ST.badSet = true; good = good.filter(function (id) { return id !== 'wd_bean'; });
        }
        if (good.indexOf('wd_dur') >= 0) { _onSettings(); if (good.length === 1) { ST.loud = false; ST.note = 'Runs for ' + _fmt(_numv('wd_dur'), 2) + ' h'; _renderNote(); } }
        good = good.filter(function (id) { return !!CELLS[id]; });
        if (!good.length) return null;
        if (ST.run && !ST.sim) { _syncStrip(); return _tell('A replay file is open: go to a moment and press Continue from here, then change the well.', _isReplay); }
        if (ST.scrubT !== null && !ST.fail) { _syncStrip(); return _tellLook(); }
        if (!ST.sim && !_build('control')) {                             // no well to set it on: the number goes back, with the reason
            var no = ST.err && ST.err.code !== 'MODEL' && ST.err.code !== 'NO_MODEL' ? ST.err.msg : 'This well is not set up yet: open Nodal Analysis first.';
            _renderAll(); good.forEach(function (id) { if (U && U.refuse) U.refuse(_byId(id), no); }); _syncStrip(); return { ok: false, code: 'NO_SIM', msg: no };
        }
        var vals = good.map(function (id) { return { id: id, v: CELLS[id].num() }; });
        return _act(function (sim) {
            var r = null, L = vals.map(function (x) { r = CELLS[x.id].set(sim, x.v); return _evLabel(r && r.event || { type: CELLS[x.id].ev, args: {} }); });
            _from(L.join(', ')); return r;
        });
    }
    // WD4: an intermittent programme started now (timer or pressure trigger) or stopped (mode off)
    function _askFor(id, msg) {                              // the sentence stands at the field that still needs something
        var e = _byId(id), U = _U(); ST.note = msg; ST.loud = false; if (U && U.entryNote) U.entryNote(e, msg); if (_UI() && _UI().say) _UI().say(msg); if (e && e.focus) { e.focus({ preventScroll: true }); if (e.select) e.select(); } return null;
    }
    function _cycleApply(off) {
        if (!off) {                                          // a programme without its numbers never moves the well, and the bar said it had begun
            var need = _val('wd_cyc_mode') === 'pressure' ? [['wd_cyc_pon', 'Enter the pressure at which the well opens.'], _fin(_numv('wd_cyc_qoff')) ? null : ['wd_cyc_poff', 'Enter the pressure or the gas rate at which the well shuts.']]
                : [['wd_cyc_open', 'Enter how long the well stays open (h).'], ['wd_cyc_shut', 'Enter how long the well stays shut (h).'], ['wd_cyc_n', 'Enter how many times the well opens.']];
            var miss = need.filter(function (x) { return x && !_fin(_numv(x[0])); })[0]; if (miss) return _askFor(miss[0], miss[1]);
        }
        var a = off ? { mode: 'off' } : _canon(function () {
            return { mode: _val('wd_cyc_mode') === 'pressure' ? 'pressure' : 'timer', open_h: _numv('wd_cyc_open'), shut_h: _numv('wd_cyc_shut'), cycles: _numv('wd_cyc_n'),
                pOpen_psig: _numv('wd_cyc_pon'), pClose_psig: _numv('wd_cyc_poff'), qClose_Mscfd: _numv('wd_cyc_qoff'), minOpen_h: _numv('wd_cyc_minon'), minShut_h: _numv('wd_cyc_minoff') };
        });
        return _act(function (sim) { var r = sim.schedule([{ t: sim.state.t, type: 'cycle', args: a, src: 'user' }]); _from(off ? 'Intermittent programme stopped' : 'Intermittent programme'); return r; });
    }
    // the lift rows (label, value in display units) and the valve table of the simulator shown — the Lift status box and the report
    function _liftRows(s) {
        var S = s && s.state, L = S && S.lift, rows = [], M = (s && s.M) || ST.M, lift = M && M.lift ? M.lift.type : 'none', tbl = '';
        var rr = function (l, v) { rows.push([l, v]); };
        if (!S) return { rows: rows, tbl: tbl, none: true };
        if (L && L.gl) {
            var g = L.gl;
            rr('Gas lift', g.mode === 'nodal' ? 'nodal injection point, ' + _u(g.injMd, 'length', 0, 'ft') + ' MD' : 'installed valves (annulus to ' + _u(g.packerMd, 'length', 0, 'ft') + ' MD)');
            rr('Casing pressure / lift gas', _u(g.pcs_psig, 'pressureG', 0, 'psig') + ' / ' + _u(g.qinj, 'gasRateSmall', 0, 'Mscf/d'));
            if (g.mode !== 'nodal') {
                rr('Annulus liquid', _u(g.annLiq_bbl, 'volume', 1, 'bbl') + ' · top ' + _u(g.liqTopMd, 'length', 0, 'ft') + ' MD');
                rr('Operating valve', g.opValve ? 'valve ' + g.opValve + (g.multi ? ' (more than one valve passing)' : '') : 'none passing gas');
                tbl = '<div class="wd-tw"><table class="dtable"><thead><tr><th>Valve</th><th>MD</th><th>State</th><th>Passing</th><th>Rate</th><th>Casing</th><th>Tubing</th><th>Opens at</th></tr></thead><tbody>' +
                    (g.valves || []).map(function (v) {
                        return '<tr><td>' + v.n + (v.kind !== 'ipo' ? ' (' + _esc(v.kind) + ')' : '') + '</td><td>' + _u(v.md, 'length', 0, 'ft') + '</td><td>' + (v.open ? 'open' : 'closed') + '</td><td>' + _esc(v.passing || '—') + '</td><td>' +
                            (v.passing === 'gas' ? _u(v.q, 'gasRateSmall', 0, 'Mscf/d') : v.passing === 'liquid' ? _u(v.q, 'liquidRate', 0, 'bbl/d') : '—') + '</td><td>' + _u(v.pc_psig, 'pressureG', 0, 'psig') + '</td><td>' + _u(v.pt_psig, 'pressureG', 0, 'psig') + '</td><td>' + _u(v.pvo_psig, 'pressureG', 0, 'psig') + '</td></tr>';
                    }).join('') + '</tbody></table></div>';
            }
        }
        if (L && L.esp) {
            var e = L.esp;
            rr('ESP frequency', _fmt(e.freq, 1) + ' Hz (command ' + _fmt(e.fCmd, 1) + ' Hz)' + (e.tripped ? ' · tripped: ' + e.tripped : ''));
            rr('Intake / discharge', _u(e.pint, 'pressureA', 0, 'psia') + ' / ' + _u(e.pdis, 'pressureA', 0, 'psia') + ' · rise ' + _u(e.dp, 'pressure', 0, 'psi'));
            rr('Motor load / intake gas', _fmt(100 * (e.load || 0), 0) + ' %' + (e.motorAssumed ? ' (motor power assumed)' : '') + ' / ' + _fmt(100 * (e.gvf || 0), 1) + ' %' + (e.vent_Mscfd > 0 ? ' · vented ' + _u(e.vent_Mscfd, 'gasRateSmall', 0, 'Mscf/d') : ''));
        }
        if (S.foamer && (S.foamer.on || S.foamer.dosed_lbm > 0)) rr('Foamer', (S.foamer.on ? _fmt(S.foamer.ppm, 0) + ' ppm' : 'off') + ' · at the end of the tubing ' + _fmt(S.foamer.cBottom_ppm || 0, 0) + ' ppm, surface-tension factor ' + _fmt(_fin(S.foamer.eff) ? S.foamer.eff : 1, 2));
        if (L && L.cycle && L.cycle.mode && L.cycle.mode !== 'off') {
            var c = L.cycle, last = c.hist && c.hist.length ? c.hist[c.hist.length - 1] : null;
            rr('Intermittent (' + (c.mode === 'pressure' ? 'by pressure' : 'timer') + ')', 'cycle ' + c.n + ', ' + (c.phase === 'open' ? 'open' : 'shut in') + (c.next ? ' · next ' + (c.next.type === 'open' ? 'open' : 'shut-in') + ' at ' + _hms(c.next.t) : ''));
            if (last) rr('Last cycle', _u(last.liq_bbl, 'volume', 1, 'bbl') + ' liquid produced · ' + _u(last.removed_bbl, 'volume', 1, 'bbl') + ' removed from the tubing · ' + _fmt(last.gas_Mscf, 0) + ' Mscf gas');
        }
        if (L && L.heading) rr('Heading check', L.heading.heading ? 'heading: ' + L.heading.pairs + ' THP peak pairs, period ' + _fmt((L.heading.period_s || 0) / 60, 0) + ' min' : 'no heading (' + (L.heading.pairs || 0) + ' peak pairs in ' + _hmin(Math.min(Math.max(0, S.t - (_fin(S.tOpen) ? S.tOpen : 0)), 10800)) + ')');
        return { rows: rows, tbl: tbl, lift: lift };
    }
    function _long(v) { return String(v).length > 44 ? ' wd-rvt' : ''; }      // a text, not a value
    function _renderLift() {
        var h = _byId('wd_liftstat'), l = _byId('wd_liftlive'); if (!h) return;
        var r = _liftRows(_vsim()), row = function (x) { return '<div class="rrow"><span class="rl">' + _esc(x[0]) + '</span><span class="rv' + _long(x[1]) + '">' + _esc(x[1]) + '</span></div>'; };
        if (r.none) { h.innerHTML = '<div class="rbox-title">Lift status</div><div class="wd-hint">Press Play or Step: the lift state appears with the run.</div>'; if (l) l.innerHTML = ''; return; }
        if (!r.rows.length) r.rows.push(['Lift', r.lift === 'none' ? 'natural flow — add foamer or an intermittent programme (Set-up, Events)' : '—']);
        h.innerHTML = '<div class="rbox-title">Lift status</div>' + r.rows.map(row).join('') + r.tbl;
        if (l) l.innerHTML = ST.tab === 'lift' && (r.rows.length > 1 || r.lift !== 'none') ? r.rows.map(row).join('') + r.tbl : '';      // the same rows beside the lift chart
    }
    function _stepOnce() {
        if (!ST.sim && !_build('step')) { _renderAll(); return null; }
        if (ST.playing) _pause('step');
        if (ST.fail) { _tell(_failNote(ST.fail)); _renderAll(); return { ok: false, code: 'ENDED' }; }   // keeps the Continue point
        ST.scrubT = null; _keepOn(); ST.note = String(ST.note || '').replace(/, at Play$/, '');
        var r; try { r = ST.sim.step(); } catch (e) { r = { ok: false, code: 'ENGINE_ERROR' }; }
        ST.target = ST.sim.state.t;
        if (r && r.ok === false && r.code !== 'ENDED') { _onFail(r); return r; }       // 4.8: a failure reached with Step is handled as in Play
        _renderAll();
        return r;
    }
    function _setSpeed(v) {
        v = +v; if (SPEEDS.indexOf(v) === -1) v = DEF_SPEED;
        ST.speed = v; _pref('speed', v);
        if (ST.seg) ST.seg.set(String(v));
        _renderKpis();
    }
    function _speedStep(d) { var i = SPEEDS.indexOf(ST.speed); i = Math.max(0, Math.min(SPEEDS.length - 1, (i < 0 ? 2 : i) + d)); _setSpeed(SPEEDS[i]); }

    // ── timeline, scrub, continue, marks ──────────────────────────────────────
    function _span() { return ST.rec ? ST.rec.span() : [0, 0]; }
    function _curT() { return ST.scrubT !== null ? ST.scrubT : (ST.sim ? ST.sim.state.t : 0); }
    function _scrub(t) {
        if (!ST.rec || !ST.rec.count()) return;
        if (ST.playing) _pause('scrub');
        var sp = _span(); t = Math.max(sp[0], Math.min(sp[1], t));
        ST.scrubT = (ST.sim && Math.abs(t - ST.sim.state.t) < 1e-6 && !ST.run) ? null : t;
        _renderAll();
    }
    function _cont(btn) {
        if (ST.scrubT === null || !ST.rec) return { ok: false, code: 'LIVE' };
        var sn = ST.rec.snapAt(ST.scrubT);
        if (!sn) { _tell('No snapshot at or before this moment: the recording can be viewed, not continued.'); _renderAll(); return { ok: false, code: 'NO_SNAPSHOT' }; }
        var later = _span()[1] > sn.t + 1e-6;
        if (later && btn && _UI() && _UI().ask && _UI().ask(btn, 'Press again: the run after ' + _hms(sn.t) + ' goes')) return { ok: false, code: 'ASKED' };
        var fromFile = ST.run && !ST.sim, M0 = ST.M;
        if (fromFile) {                                                // a replay file: build its own simulator from the file's model
            var M = _modelFromFile(ST.run.model, ST.run.modelMeta), E = _E();
            if (!M || !E) return { ok: false, code: 'MISSING_ENGINE' };
            var o = _clone(ST.run.settings) || {};                   // the same options → the same model hash → the snapshot restores
            var sim = E.create(M, o);
            if (!sim || sim.ok === false) { _tell(_refusal(sim && sim.code, sim)); _renderAll(); return { ok: false, code: sim && sim.code }; }
            ST.sim = sim; ST.M = M; sim.on('state', _onState);
        }
        var F = ST.fail, r = ST.sim.restore(sn);
        if (!r || !r.ok) {
            // nothing was continued: the file stays a recording to look at, and Play stays off
            if (fromFile) { if (ST.sim.dispose) { try { ST.sim.dispose(); } catch (e) { /* ignore */ } } ST.sim = null; ST.M = M0; }
            ST.loud = true; ST.note = r && r.code === 'MODEL_MISMATCH' ? (fromFile ? 'This file can be looked at, not continued: its pictures of the well do not fit the well stored in it.' : 'This snapshot belongs to another model or settings: Continue is not possible.') : 'The snapshot could not be restored (' + (r && r.code) + ').';
            _renderAll(); return r || { ok: false };
        }
        // the events at the snapshot's own time that the restored engine has not applied yet are dropped from the recording (they are
        // applied again, or refused, from here — 4.8: a Continue at an event time listed it twice)
        var slog = ST.sim.log || [];
        ST.rec.truncate(sn.t, { keepAt: function (e) { return slog.some(function (l) { return Math.abs(l.t - e.t) < 1e-6 && l.type === e.type && JSON.stringify(l.args || {}) === JSON.stringify(e.args || {}); }); } });
        ST.rec.attach(ST.sim);
        // 4.8 (audit welldyn-12): continuing from before the event that preceded a failed step refuses that event
        var refused = null;
        if (F && F.ev && sn.t <= F.ev.t + 1e-9 && !_logHas(ST.sim.log, F.ev)) {
            ST.sim.refuse(F.ev, 'refused: the time step failed ' + _hms(Math.max(0, F.t - F.ev.t)) + ' after it (Continue from here)');
            var step = _evInStep(), n0 = ST.events.length;
            if (ST.run) ST.runEv = ST.runEv.filter(function (e) { return !_sameEv(e, F.ev); }); else ST.events = ST.events.filter(function (e) { return !_sameEv(e, F.ev); }); if (ST.events.length !== n0) { _evMark(); _evFollowed(step); }
            // a replay file of this run must not schedule it again (its settings carry the create options' scenario events)
            if (ST.createOpts && Array.isArray(ST.createOpts.events)) ST.createOpts.events = ST.createOpts.events.filter(function (e) { return !_sameEv(e, F.ev); });
            refused = F.ev;
        }
        ST.fail = null;
        ST.scrubT = null; ST.target = sn.t; ST.ended = false; ST.endT = Math.max(ST.endT, sn.t + 60);
        if (ST.run) ST.runNote = 'Continued from the replay file at ' + _hms(sn.t) + '.';
        ST.loud = !!refused;
        ST.note = refused ? 'Continued from ' + _hms(sn.t) + ' without the event "' + _evLabel(refused) + '" at ' + _hms(refused.t) + ' (refused).' : 'Goes on from ' + _hms(sn.t);
        _mountViews();
        _renderAll();
        return { ok: true, t: sn.t, refused: refused };
    }
    function _mark() {
        if (!ST.rec) return null;
        var t = _curT();
        if (ST.markStart === null) { ST.markStart = t; _syncToolbar(); return { started: t }; }
        var t0 = ST.markStart; ST.markStart = null;
        var id = ST.rec.mark(t0, t, 'Mark ' + (ST.rec.marks().length + 1));
        _syncToolbar(); _renderTimeline(); _renderChart();
        return { id: id };
    }

    // ── presets (§6.1) ────────────────────────────────────────────────────────
    function _beans(M) { var b = (M && M.surface && M.surface.beans && M.surface.beans.length) ? M.surface.beans.slice() : [16, 20, 24, 32, 40, 48]; return b.sort(function (x, y) { return x - y; }); }
    function _setCtl(id, v) {
        var e = _byId(id); if (!e) return;
        if (e.type === 'checkbox') e.checked = !!v; else e.value = String(v == null ? '' : v);
    }
    // the preset select always names the schedule that runs (it is printed in the report): the loaded preset, "(events edited)" after a change by
    // hand, "Own events" for a stored schedule that is no preset
    function _presetName(k) { return k === 'replay' ? _replayName() : k === 'own' ? 'Own events' : (PRESETS.filter(function (p) { return p[0] === k; })[0] || ['', k])[1]; }
    // the run of a replay file: "Replay file", with the preset whose events it had
    function _replayName() {
        var ev = ST.runEv0 || [], hit = ev.length ? PRESETS.filter(function (p) { return _evSame(ev, _presetDef(p[0]).ev); })[0] : null;
        return 'Replay file' + (hit ? ' (' + hit[1] + ')' : '');
    }
    // while a replay is open the scenario fields stay the page's own: they are left out of the report, and a line says so
    function _syncReplay() {
        var c = _byId('wd_scen'), on = !!ST.run, h = _byId('wd_scen_rp'); if (h) h.style.display = on ? '' : 'none';
        c = _byId('wd_root'); if (c && c.querySelectorAll) Array.prototype.forEach.call(c.querySelectorAll('[data-own]'), function (e) { if (e.classList) e.classList.toggle('rp-skip', on); });
    }
    function _syncPresetSel() {
        _syncReplay();
        var sel = _byId('wd_preset'), k = ST.run ? 'replay' : ST.presetKey || 'steady'; if (!sel || !sel.querySelectorAll) return;
        var has = false;
        Array.prototype.forEach.call(sel.querySelectorAll('option'), function (o) {
            var v = o.getAttribute('value'), t = _presetName(v) + (v === k && ST.evEdited && k !== 'own' && k !== 'replay' ? ' (events edited)' : '');
            if ((v === 'own' || v === 'replay') && k !== v) { o.parentNode.removeChild(o); return; }
            if (v === k) has = true;
            if (o.textContent !== t) o.textContent = t;
        });
        if (!has && document.createElement) { var n = document.createElement('option'); n.setAttribute('value', k); n.textContent = _presetName(k); sel.appendChild(n); }
        var ch = sel.value !== k; if (ch) sel.value = k;
        _shortPreset(sel, ch);
    }
    // on the phone the closed list always shows the short name; elsewhere the kit takes it where the long one has no room
    var SH = { steady: 'Steady', beanup: 'Bean-up', shutin: 'Shut-in', gasload: 'Loading', foamer: 'Foamer', cycle: 'Cycles', glunload: 'Gas lift', espstart: 'ESP start', own: 'Own', replay: 'Replay' };
    function _shortPreset(sel, changed) {
        var m = document.querySelector('.main'), ph = !!m && m.getAttribute('data-w') === 's';
        Array.prototype.forEach.call(sel.querySelectorAll('option'), function (o) {
            var v = o.getAttribute('value'), want = ph ? (v === sel.value ? SH[v] : null) : undefined;
            if (ph) { if (o.hasAttribute('data-short')) o.removeAttribute('data-short'); if (o.getAttribute('label') !== want) { if (want) o.setAttribute('label', want); else o.removeAttribute('label'); } }
            else if (!o.hasAttribute('data-short')) { o.removeAttribute('label'); o.setAttribute('data-short', SH[v] || ''); changed = true; }
        });
        if (changed && ST.strip && ST.strip.again) ST.strip.again();
    }
    function _isReplay() { return !!ST.run && !ST.sim; }
    function _runKey() { return ST.run ? 'replay' : ST.presetKey || 'steady'; }
    // a new scenario loads at once; a recorded run and events changed by hand are only given up after a question. rest = values set with the same Enter
    function _presetPick(key, rest) {
        if (key === 'own' || key === 'replay') { _syncStrip(); return null; }
        var no = _presetNo(_presetDef(key)); if (no) { _syncStrip(); return _tell('Scenario not loaded: ' + no); }      // before the question: what this well cannot follow is not asked for
        var ask = [_hasData() ? 'The run of ' + _hms(_span()[1]) + ' is discarded.' : '', ST.evEdited || ST.presetKey === 'own' ? 'The events you entered are replaced.' : ''].filter(Boolean).join(' ');
        var L = (rest || []).map(function (id) { return { id: id, v: CELLS[id] ? CELLS[id].num() : _numv(id) }; });
        if (!ask) { var r0 = _preset(key); if (r0 && r0.ok) { _putCells(L); if (!ST.kept && _UI() && _UI().done) _UI().done(''); } return r0; }
        ST.ask = { kind: 'preset', key: key, rest: L, text: 'Load ' + _presetName(key) + '? ' + ask, yes: 'Load it', no: _hasData() ? 'Keep the run' : 'Keep the events' };
        _syncStrip(); _banner(true); return { ok: false, code: 'ASKED' };
    }
    function _putCells(L) { if (!L.length) return; L.forEach(function (x) { _put(x.id, x.v); }); _setCells(L.map(function (x) { return x.id; })); }
    function _answer(yes) {
        var A = ST.ask; ST.ask = null; if (!A) return null;
        if (A.kind === 'prism') { _banner(); return yes ? _toPrism() : null; }
        if (!yes) { _syncStrip(); _banner(); return null; }
        var had = _worth(), K = _keep(), r = _preset(A.key);
        if (!r || !r.ok) { var why = ST.note; ST.kept = K; _undo(); _tell(why); return r; }
        _putCells(A.rest);
        _done(_presetName(A.key) + ' loaded', had); return r;
    }
    // which preset a stored schedule belongs to: the one named with it, else (records before this release) the one whose events it holds
    function _evSame(a, b) { return a.length === b.length && _evHolds(a, b); }
    function _evHolds(a, b) { return b.every(function (y) { return a.some(function (x) { return _sameEv(x, y); }); }); }
    function _adoptEvents(named, sel) {
        var ev = ST.events || [], known = function (k) { return PRESETS.some(function (p) { return p[0] === k; }); };
        if (named && (named.key === 'own' || known(named.key))) { ST.presetKey = named.key; ST.evEdited = !!named.edited; return; }
        var cand = [known(sel) ? sel : 'steady'].concat(PRESETS.map(function (p) { return p[0]; })), hit = null;
        cand.forEach(function (k) { var pe = _presetDef(k).ev; if (!hit && (pe.length || !ev.length) && _evHolds(ev, pe)) hit = { k: k, same: _evSame(ev, pe) }; });
        if (hit) { ST.presetKey = hit.k; ST.evEdited = !hit.same; } else { ST.presetKey = sel === 'steady' ? 'steady' : 'own'; ST.evEdited = true; }
    }
    // the schedule was changed while the simulator already follows the change: no "settings changed" for it
    function _evFollowed(was) { if (was && _hasData()) ST.optsHash = String(ST.optsHash).split('|')[0] + '|' + _optsKey().split('|')[1]; }
    // edited by hand = not (or no longer) the events of the preset
    function _evMark() { ST.evEdited = ST.presetKey === 'own' || !_evSame(ST.events, _presetDef(ST.presetKey || 'steady').ev); }
    function _evInStep() { return !!ST.sim && String(ST.optsHash).split('|')[1] === _optsKey().split('|')[1]; }
    // 5.0 (welldyn48-03): a preset's events pass the same range checks as typed events; a lift preset on a well without that lift is refused. '' = it can be loaded
    function _presetNo(P) {
        var Mp = ST.M || _read();
        for (var pi = 0; pi < P.ev.length; pi++) {
            var pe = P.ev[pi], pv = pe.type === 'esp' ? (pe.args && pe.args.freq) : (pe.type === 'gl' ? (pe.args && pe.args.qinj_Mscfd) : (pe.type === 'bean' ? (pe.args && pe.args.bean64) : null));
            if (pe.type !== 'esp' && pe.type !== 'gl' && pe.type !== 'bean') continue;
            var pc = _evCheck(pe.type, pv, Mp, true); if (!pc.ok) return pc.msg;
        }
        return '';
    }
    function _preset(key) {
        var P = _presetDef(key);
        key = P.key;
        var no = _presetNo(P); if (no) { _tell('Scenario not loaded: ' + no); _syncPresetSel(); return { ok: false, code: 'RANGE', msg: no }; }
        ST.presetKey = key; ST.evEdited = false;
        _canon(function () { Object.keys(P.set).forEach(function (id) { _setCtl(id, P.set[id]); }); });      // the same well from the strip (a press on the page: the fields read Field units) and from a call
        _setCtl('wd_preset', key);
        ST.events = P.ev;
        ST.note = P.note; ST.loud = !!P.note;
        _syncScenario();
        var C = G.WTS_wd_cases; if (C && typeof C.setRes === 'function' && G.WTS_wp_model && G.WTS_wp_model.TABLE_KEYS && G.WTS_wp_model.TABLE_KEYS.indexOf('dyn') !== -1) { try { C.setRes(undefined, key); } catch (e) { /* ignore */ } }
        _build('preset');
        _renderAll();
        return { ok: true, key: key, events: _clone(ST.events), note: P.note };
    }
    // the events, control values and note of a preset (pure apart from reading the model; 4.6.2: also used on restore — welldyn-04)
    function _presetDef(key) {
        var M = ST.M || _read(), gas = _isGas(M), b0 = (M && M.surface.choke.bean64) || 32, beans = _beans(M), H = 3600, ev = [], set = {};
        set.wd_start = 'steady'; set.wd_fallback = false; set.wd_resmode = 'ipr'; set.wd_prior = 'auto';
        var note = '';
        switch (key) {
            case 'beanup':
                var lo = beans.filter(function (b) { return b < b0; }), b1 = lo.length ? lo[Math.max(0, lo.length - 2)] : Math.max(8, b0 / 2), b2 = lo.length ? lo[lo.length - 1] : (b1 + b0) / 2;
                ev = [{ t: 0, type: 'bean', args: { bean64: b1 } }, { t: 1 * H, type: 'bean', args: { bean64: b2 } }, { t: 2 * H, type: 'bean', args: { bean64: b0 } }];
                set.wd_dur = 4; break;
            case 'shutin':
                ev = [{ t: 2 * H, type: 'shutin', args: {} }]; set.wd_dur = 10;
                var miss = _resComplete(_settings().reservoir);
                if (!miss.length) { set.wd_resmode = 'transient'; set.wd_prior = 'steady'; }
                else note = 'Transient reservoir needs ' + miss.map(_resName).join(', ') + ' (Set-up, Reservoir in time): the build-up uses the IPR until they are entered.';
                break;
            case 'gasload':
                set.wd_fallback = true;
                var half = beans.filter(function (b) { return b <= b0 / 2; }); ev = [{ t: 1 * H, type: 'bean', args: { bean64: half.length ? half[half.length - 1] : Math.max(8, Math.round(b0 / 2)) } }];
                set.wd_dur = 8; if (!gas) note = 'This scenario is meant for a gas well.'; break;
            case 'foamer':
                set.wd_fallback = true; ev = [{ t: 4 * H, type: 'foamer', args: { on: true, ppm: 1000, injMd: null } }]; set.wd_dur = 10;
                if (!gas) note = 'This scenario is meant for a gas well.';
                else {   // 5.0 (welldyn48-10): a foamer only acts on a loading well
                    var lr = ST.sim && ST.sim.state && ST.sim.state.loading ? ST.sim.state.loading.ratio : null;
                    note = (_fin(lr) && lr > 1.1 ? 'The well is not loading now (rate / critical rate ' + _fmt(lr, 2) + '): ' : '') + 'A foamer acts only on a loading well — if the rate is above the critical rate, cut the bean first (scenario Gas-well loading) to see its effect.';
                }
                break;
            case 'cycle':
                ev = [{ t: 0, type: 'cycle', args: { mode: 'timer', open_h: 2, shut_h: 2, cycles: 3 } }]; set.wd_dur = 12; break;
            case 'glunload':
                // WD4: killed to the static water level of the reservoir pressure (a column above it drains into the formation), opened with
                // the lift gas on from t = 0 (WTS_wd_lift.balanceLevel)
                var LFT = G.WTS_wd_lift, bl = LFT && typeof LFT.balanceLevel === 'function' && M ? LFT.balanceLevel(M) : null;
                set.wd_start = 'static'; set.wd_static = bl ? 'level' : 'liquid'; set.wd_liquid = 'water'; set.wd_prior = 'none'; if (bl) set.wd_level = _back(Math.round(_dv(bl.md, 'length')), 'length');   // a round number in the units shown, kept in Field units
                var q = M && M.lift.gl && M.lift.gl.qinj_Mscfd ? M.lift.gl.qinj_Mscfd : 600;
                ev = [{ t: 0, type: 'open', args: {} }, { t: 0, type: 'gl', args: { qinj_Mscfd: q, mode: 'valves' } }]; set.wd_dur = 12;
                if (!M || M.lift.type !== 'gaslift') note = 'Set gas lift in Nodal Analysis, Lift, first.';
                // 5.0 (welldyn48-09): without designed valves the unloading runs at the nodal injection point — say so
                else if (!(M.lift.gl && Array.isArray(M.lift.gl.valves) && M.lift.gl.valves.length)) note = 'No gas-lift valves designed in Nodal Analysis: this run injects at the nodal point, not valve by valve.';
                break;
            case 'espstart':
                set.wd_start = 'static'; set.wd_static = 'liquid'; set.wd_liquid = 'water'; set.wd_prior = 'none';
                ev = [{ t: 0, type: 'open', args: {} }, { t: 0, type: 'esp', args: { on: true, freq: M && M.lift.esp && M.lift.esp.freq ? M.lift.esp.freq : 60, ramp_Hz_s: 1 } }]; set.wd_dur = 2;
                if (!M || M.lift.type !== 'esp') note = 'Set an ESP in Nodal Analysis, Lift, first.'; break;
            default:
                key = 'steady'; set.wd_dur = 2;
        }
        return { key: key, ev: ev.map(function (e) { e.src = 'scenario'; return e; }), set: set, note: note };
    }
    // ── the scenario event schedule in the page record (4.6.2, audit welldyn-04): hooks.collect stores ST.events as x.events in
    // wts_page_welldyn (so it reaches the autosave and project files); hooks.restore reads it back. A record from 4.6.1 (no x.events) gets
    // the selected preset's events, so the Preset selector and the events table agree after a reload.
    var EV_KEEP = { bean: 1, shutin: 1, open: 1, psep: 1, foamer: 1, gl: 1, esp: 1, cycle: 1, end: 1 }, EV_MAX = 200;
    function _cleanEvents(a) {
        if (!Array.isArray(a)) return null;
        var out = [];
        a.slice(0, EV_MAX).forEach(function (e) {
            if (!_isObj(e) || !EV_KEEP[e.type]) return;
            var t = +e.t; if (!_fin(t) || t < 0) return;
            var args = {};
            try { args = _isObj(e.args) ? JSON.parse(JSON.stringify(e.args)) : {}; } catch (er) { args = {}; }
            out.push({ t: t, type: String(e.type), args: args, src: e.src === 'user' ? 'user' : 'scenario' });
        });
        out.sort(function (x, y) { return x.t - y.t; });
        return out;
    }
    // after the silent restore (the controls hold their stored values): the stored schedule, else (a 4.6.1 record) the preset's events
    function _eventsAfterRestore() {
        var ev = ST.evRestored; ST.evRestored = null;
        var named = ST.evNamed, key = _val('wd_preset'); ST.evNamed = null;
        if (ev) { ST.events = ev; _adoptEvents(named, key); return; }
        if (ST.events && ST.events.length) { if (!ST.presetKey) _adoptEvents(null, key); return; }
        ST.events = key && key !== 'steady' ? _presetDef(key).ev : [];
        _adoptEvents(null, key);
    }
    function _storedEvents() {
        try {
            var st = G.localStorage, raw = st && st.getItem ? st.getItem('wts_page_' + KEY) : null, rec = raw ? JSON.parse(raw) : null;
            var ev = rec && rec.x && _cleanEvents(rec.x.events);
            return ev || [];
        } catch (e) { return []; }
    }

    // ── CSV, replay file, cases ───────────────────────────────────────────────
    function _download(text, name, type) {
        try {
            var blob = new Blob([text], { type: type }), a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = name; a.click();
            if (URL.revokeObjectURL) URL.revokeObjectURL(a.href);
            return true;
        } catch (e) { return false; }
    }
    function _fname(ext) { return 'well_dynamics_' + _wellName().replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 40) + '_' + new Date().toISOString().slice(0, 10) + ext; }
    function _csvOpts() {
        var cols = [];
        Array.prototype.forEach.call((typeof document !== 'undefined' && document.querySelectorAll) ? document.querySelectorAll('#wd_csvcols input[data-col]') : [], function (c) { if (c.checked) cols.push(c.getAttribute('data-col')); });
        var from = _numv('wd_csv_from'), to = _numv('wd_csv_to'), ev = _numv('wd_csv_every');
        return { cols: cols.length ? cols : null, from: _fin(from) ? from * 3600 : null, to: _fin(to) ? to * 3600 : null, every_s: _fin(ev) && ev > 0 ? ev : null,
            system: _csvSys(), decimalComma: _decComma(), hms: true, stateNames: true,
            title: 'Well Dynamics — ' + _wellName() + ' — ' + new Date().toISOString().slice(0, 16).replace('T', ' ') };
    }
    function _csv(o, download) {
        if (!ST.rec || !ST.rec.count()) return '';
        var co = Object.assign(_csvOpts(), o || {});
        if (co.cols) _pref('cols', co.cols.join(','));
        var s = ST.rec.csv(co);
        ST.lastCsv = s;
        if (download !== false) _download(s, _fname('.csv'), 'text/csv');
        return s;
    }
    function _runFile(download) {
        if (!ST.rec || !ST.rec.count()) return null;
        // §3.7: settings = the create options (their scenario events included); events = the applied log
        var set = ST.run ? _clone(ST.run.settings) : (_clone(ST.createOpts) || _optsOf(_settings()));
        var meta = { model: ST.run ? _clone(ST.run.model) : _modelForFile(), settings: set, events: ST.rec.events(), well: { name: ST.run ? ST.run.well.name : _wellName() },
            engine: ST.sim && ST.sim.version, summary: _summary() };
        var RC = _REC(), run = ST.rec.toFile(meta), mm = ST.run ? ST.run.modelMeta : ST.sim && ST.sim.M && ST.sim.M.meta; if (mm) run.modelMeta = _clone(mm);
        ST.lastRun = run;
        if (download !== false) _download(JSON.stringify(run), _fname(RC ? RC.EXT : '.wdrun'), 'application/json');
        return run;
    }
    function _load(src) {
        var RC = _REC(); if (!RC) return { ok: false, code: 'MISSING_ENGINE' };
        var r = RC.fromFile(src);
        if (!r.ok) { _tell('The replay file could not be opened: ' + (r.errors && r.errors[0] || r.code) + '.'); _renderAll(); return r; }
        var had = _worth(); _keep(); _dispose();
        ST.run = r.run; ST.runEv = _cleanEvents(r.run.settings && r.run.settings.events) || []; ST.rec = r.rec; ST.err = null; ST.note = ''; ST.fail = null;   // 5.0 (welldyn48-05): a successful load clears an earlier error note
        var sp = r.rec.span(); ST.scrubT = sp[1];
        ST.endT = Math.max(sp[1], r.run.duration_s || 0);
        ST.runNote = 'Replay of "' + r.run.well.name + '" (' + _hmin(sp[1] - sp[0]) + ', recorded ' + String(r.run.created || '').slice(0, 10) + '). The stored well model is not changed.' +
            (r.warnings.length ? ' ' + r.warnings.map(function (w) { return w.msg; }).join(' ') : '');
        ST.runWarnings = r.warnings; ST.runEv0 = _clone(ST.runEv);
        // the grid for the wellbore comes from a simulator of the file's model (no run); without an engine the recording still plays
        var M = _modelFromFile(r.run.model, r.run.modelMeta), E = _E();
        if (M && E) {
            var o = _clone(r.run.settings) || {}; o.events = [];
            try { var s = E.create(M, o); if (s && s.ok !== false) { ST.viewSim = s; ST.M = M; } } catch (e) { /* ignore */ }
        }
        _mountViews();
        _renderAll(); _done('Replay of ' + String(r.run.well.name).slice(0, 40) + ' opened', had);
        return r;
    }
    // the replay re-run (R25): a fresh simulator of the file's model and settings replays the file's events; compared at the samples
    function _rerun(maxWallMs) {
        if (!ST.run) return { ok: false, code: 'NO_RUN' };
        var M = _modelFromFile(ST.run.model, ST.run.modelMeta), E = _E(), RC = _REC();
        if (!M || !E || !RC) return { ok: false, code: 'MISSING_ENGINE' };
        var o = _clone(ST.run.settings) || {};
        // the scenario events of the settings plus the interactive ones of the log (controller events are re-made by the engine)
        // (4.8: an event refused after a failed step is not applied again)
        o.events = (Array.isArray(o.events) ? o.events : []).concat((ST.run.events || []).filter(function (e) { return e && e.src === 'user' && !/^refused/.test(String(e.ignored || '')); }));
        var sim = E.create(M, o); if (!sim || sim.ok === false) return { ok: false, code: sim && sim.code };
        var rec = RC.create({ every_s: ST.rec.every_s, snapEvery_s: 1e9 }); rec.attach(sim);
        var dur = ST.run.duration_s || _span()[1], w0 = _now();
        var r = sim.run(dur - sim.state.t, { maxWallMs: _fin(maxWallMs) ? maxWallMs : 15000 });
        var cmp = RC.compare(ST.rec, rec, {});
        var sameEngine = !ST.run.engineId || ST.run.engineId === RC.engineId();
        var full = sim.state.t >= dur - 1e-6;
        var msg;
        if (cmp.identical && sameEngine) msg = 'Re-run: identical to the recording' + (full ? '.' : ' up to ' + _hms(sim.state.t) + ' (stopped there).');
        else if (cmp.ok) msg = 'Re-run: equal to the recording within 0.5 % in rates and 1 psi in pressures' + (sameEngine ? '' : ' (made with a different JavaScript engine)') + (full ? '.' : ' up to ' + _hms(sim.state.t) + '.');
        else msg = sameEngine ? 'Re-run: the re-run differs from the recording after ' + _hms(cmp.firstDiff_t) + ' (the model or the engine version changed).'
            : 'Made with a different JavaScript engine: the re-run differs from the recording after ' + _hms(cmp.firstDiff_t) + '.';
        ST.runNote = msg;
        rec.detach(); if (sim.dispose) sim.dispose();
        _renderAll();
        return { ok: true, cmp: cmp, msg: msg, sameEngine: sameEngine, wallMs: _now() - w0, complete: full, stopped: r && r.stopped };
    }
    function _cases() { var C = G.WTS_wd_cases; return (C && typeof C.list === 'function') ? C.list(_read()) : []; }
    function _caseSave(name) {
        var C = G.WTS_wd_cases; if (!C) return { ok: false, code: 'MISSING_ENGINE' };
        var set = _settings(), raw = _raw(); if (ST.run) raw.wd_preset = ST.presetKey || 'steady';
        var c = C.make({ name: name != null ? name : _val('wd_case_name'), settings: { opts: _optsOf(set), controls: raw }, events: _clone(ST.events) || [], duration_s: set.duration_s,
            summary: _hasData() && !ST.run ? _summary() : null, note: '' });       // a replay is not a run of this scenario
        var r = C.save(c);
        if (r && r.ok) { ST.note = 'Case "' + (c.name || 'unnamed') + '" saved with this well' + (r.dropped && r.dropped.length ? ' (' + r.dropped.length + ' older case(s) dropped to stay within 20 cases / 24 kB)' : '') + '.'; _setCtl('wd_case_name', ''); }
        else ST.note = 'The case was not saved: ' + ((r && r.errors && r.errors[0]) || (r && r.code) || 'unknown') + '.';
        ST.loud = !(r && r.ok); _renderCases(); if (r && r.ok) _done(ST.note); _renderNote();
        return r;
    }
    function _caseLoad(id) {
        var c = _cases().filter(function (x) { return x.id === id; })[0]; if (!c) return { ok: false, code: 'NOT_FOUND' };
        var had = _worth(), ctl = c.settings && c.settings.controls; _keep();
        if (_isObj(ctl)) _canon(function () { Object.keys(ctl).forEach(function (k) { if (k in DEFS) _setCtl(k, ctl[k]); }); });
        ST.events = _clone(c.events) || [];
        _adoptEvents(null, _isObj(ctl) ? String(ctl.wd_preset || 'steady') : 'steady');
        _syncScenario();
        _build('case');
        ST.note = 'Case "' + (c.name || 'unnamed') + '" loaded: press Play.'; ST.loud = false;
        _renderAll(); _publish(); _done('Case "' + (c.name || 'unnamed') + '" loaded', had);
        return { ok: true };
    }
    function _caseRemove(id, btn) {
        var C = G.WTS_wd_cases; if (!C) return { ok: false };
        var c = _cases().filter(function (x) { return x.id === id; })[0];
        if (c && btn && _UI() && _UI().ask && _UI().ask(btn, 'Delete?')) return { ok: false, code: 'ASKED' };
        var r = C.remove(id); _renderCases(); return r;
    }
    function _summary() {
        var RC = _REC(); if (!RC || !ST.rec || !ST.rec.count()) return null;
        try { return RC.summarize(ST.rec, ST.sim || ST.viewSim || null); } catch (e) { return null; }
    }
    function _prismVals() {
        var W = typeof G.PRiSM_getWell === 'function' ? G.PRiSM_getWell() : null, F = typeof G.PRiSM_getLastFit === 'function' ? G.PRiSM_getLastFit() : null;
        if (!W && !F) return null;
        var no = (W && W.defaulted) || [], own = function (k) { return W && no.indexOf(k) < 0 ? W[k] : null; };      // a value nobody entered in PRiSM is not known there
        return { fit: F, typical: no, sample: !!W && Object.keys(W.provenance || {}).some(function (k) { return W.provenance[k] === 'sample'; }), map: { k: F && F.phys && F.phys.k, h: own('h'), phi: own('phi'), ct: own('ct'), mu: own('mu'), B: own('B'), rw: own('rw'), S: F && F.phys && F.phys.S } };
    }
    function _oldFit(V) { return V.fit && V.fit.stale && (_fin(V.map.k) || _fin(V.map.S)) ? ' ⚠ k and S are of a fit that is out of date in PRiSM. ' + (V.fit.staleText || 'It was made on other data or another model.') : ''; }
    function _importPrism() {
        var V = _prismVals(), n = 0;
        if (!V) { _tell('PRiSM has no well inputs or fit to take.'); return { ok: false }; }
        Object.keys(V.map).forEach(function (k) { if (_fin(V.map[k])) { _setCtl('wd_' + k, V.map[k]); n++; } });
        _resWrite('prism');
        ST.note = n ? 'Imported ' + n + ' reservoir value(s) from PRiSM.' + _oldFit(V) : 'PRiSM has no reservoir values to import.'; ST.loud = !n || !!_oldFit(V);
        _onSettings();
        return { ok: n > 0, n: n };
    }
    var RES = { k: ['Permeability k', 'md'], h: ['Net thickness h', 'ft', 'length'], phi: ['Porosity φ', ''], ct: ['Total compressibility c_t', '1/psi', 'compressibility'], mu: ['Viscosity μ', 'cp'], B: ['Volume factor B', 'rb/STB'], rw: ['Wellbore radius r_w', 'ft', 'length'], S: ['Skin S', ''] };
    function _prismRows() {
        var V = _prismVals(); if (!V) return [];
        var show = function (k, v) { return _fin(v) ? String(Number(_dv(v, RES[k][2]).toPrecision(5))) + (RES[k][1] ? ' ' + (k === 'B' && _metric() ? 'm³/m³' : _lab(RES[k][2], RES[k][1])) : '') : ''; };
        var L = Object.keys(RES).map(function (k) { var v = V.map[k]; return { id: 'wd_' + k, label: RES[k][0], now: show(k, _canon(function () { return _numv('wd_' + k); })), next: show(k, v), value: _fin(v) ? v : null, why: _fin(v) ? '' : V.typical.indexOf(k) >= 0 ? 'only a typical value there' : '' }; });
        if (_val('wd_resmode') !== 'transient') L.unshift({ id: 'wd_resmode', label: 'Reservoir', now: 'Steady (IPR)', next: 'Transient', value: 'transient' });
        return L;
    }
    // what the menus of the bar and of the header offer. A row that cannot be used says why
    function _menuRows(which) {
        var n = ST.rec ? ST.rec.count() : 0, none = n > 1 ? null : 'Play the well first', d;
        if (which === 'send') {
            d = ST.playing ? { ok: false, msg: 'Pause the run first' } : _buData();
            return [{ id: 'toprism', label: 'PRiSM', hint: d.ok ? 'the build-up from ' + _hms(d.tShut_h * 3600) : '', why: d.ok ? null : d.code === 'IPR' ? 'The reservoir must be Transient (Set-up)' : d.code === 'NOFLOW' ? 'The well did not flow before the shut-in' : d.msg || 'Shut the well in first', run: _askPrism }];
        }
        if (which === 'file') return [{ id: 'openrun', label: 'Open a replay file…', run: function () { var f = _byId('wd_file'); if (f && f.click) f.click(); } }, { id: 'saverun', label: 'Save the run as a replay file', why: none, run: function () { _runFile(); } }];
        if (which === 'export') return [{ id: 'csvopen', label: 'CSV of the run…', why: none, run: function () { _csvShow(true); } }];
        return [{ id: 'mark', label: ST.markStart === null ? 'Mark the start of a window' : 'Mark the end of the window', hint: 'M', why: n ? null : 'Play the well first', run: function () { _mark(); } },
            { id: 'savecase', label: 'Save as case…', run: function () { _show('setup', 'wd_case_name'); } }, { id: 'gowp', label: 'Open Nodal Analysis', run: function () { _nav('wellperf'); } }];
    }
    function _askPrism() { var d = _buData(); if (!d.ok) return _toPrism(); ST.ask = { kind: 'prism', text: 'Send the build-up from ' + _hms(d.tShut_h * 3600) + ' to PRiSM? It takes the place of the record and the well inputs there.', yes: 'Send it', no: 'Cancel' }; _banner(true); return null; }
    function _csvShow(on) { var b = _byId('wd_csvbox'); if (!b) return; b.hidden = !on; ST.csvOpen = !!on; if (on) { if (ST.panes) ST.panes.open('results'); var g = b.querySelector('[data-act="csvgo"]'), K = G.WTS_panes; if (K && K.reveal) K.reveal(b); if (g && g.focus) g.focus({ preventScroll: true }); } }
    function _show(tab, id) { if (ST.panes) ST.panes.open(tab); var e = id && _byId(id), K = G.WTS_panes; if (e && K && K.reveal) K.reveal(e, { focus: true }); }

    // ── the simulated build-up to PRiSM (4.8, audit welldyn-13) ──────────────
    // The last shut-in of the recording (the well shut at the end, flowing before) goes to PRiSM through PRiSM_openExternalBuildup (the
    // one path that writes a build-up into PRiSM: paste text, multi-rate table, C1 inputs, dataset commit, flow period): BHP (psia) vs
    // run time (h), the surface rate history as steps (liquid STB/d or gas Mscf/d; the reservoir's prior history at negative times, so
    // Horner / superposition time see it; q = 0 at the shut-in), and the transient reservoir's k-free inputs (h, φ, c_t, μ, B, r_w).
    // Only a transient (line-source) reservoir gives a pressure-transient build-up; with the IPR reservoir the BHP jumps to p̄r and
    // the hand-off is refused with the reason. The transient magnitude comes from the IPR's drawdown (plan §4.7; audit welldyn-05), so
    // PRiSM's semilog k is the one of the simulated slope (162.6 q B μ / (m h)), not necessarily the entered k: provisional (res_sup)
    var BU_MAXROWS = 3000;
    function _buData() {
        var sim = ST.sim, rec = ST.rec;
        if (!sim || !rec || typeof rec.times !== 'function' || !(rec.count() > 4)) return { ok: false, code: 'NONE' };
        var T = rec.times(), n = T.length, open = rec.series('open'), pw = rec.series('pwf');
        if (!open || !pw || open[n - 1] !== 0) return { ok: false, code: 'NONE' };
        var k0 = n - 1; while (k0 > 0 && open[k0 - 1] === 0) k0--;
        if (k0 === 0 || n - 1 - k0 < 3) return { ok: false, code: 'NONE' };
        var res = sim.res || {}, gas = res.kind === 'gas';
        if (res.mode !== 'transient' || !res.params) return { ok: false, code: 'IPR', msg: 'The build-up was simulated with the IPR (steady inflow) reservoir: the BHP returns to p̄r without a pressure transient, so there is nothing to interpret in PRiSM. Set the reservoir to Transient in Set-up and run the shut-in again.' };
        var qs = rec.series(gas ? 'qg' : 'qL'), tShut = T[k0];
        // the surface rate steps of the run before the shut-in (a new step when the rate moves by more than 2 %)
        var steps = [], pr = res.prior || {};
        if (pr.kind === 'steady' && pr.qOp > 0) steps.push({ t: -pr.t_h, q: pr.qOp });
        else if (pr.kind === 'shutin' && pr.qOp > 0) { steps.push({ t: -(pr.t_h + pr.shut_h), q: pr.qOp }); steps.push({ t: -pr.shut_h, q: 0 }); }
        var cur = steps.length ? steps[steps.length - 1].q : null;
        for (var i = 0; i < k0; i++) {
            var q = qs[i]; if (!_fin(q)) continue; q = Math.max(0, q);
            if (cur === null || Math.abs(q - cur) > 0.02 * Math.max(cur, 1e-6)) { steps.push({ t: T[i] / 3600, q: q }); cur = q; }
        }
        var qLast = _fin(qs[k0 - 1]) ? Math.max(0, qs[k0 - 1]) : cur;
        if (!(qLast > 0)) return { ok: false, code: 'NOFLOW', msg: 'The well was not flowing before the shut-in: there is no build-up to send.' };
        steps.push({ t: tShut / 3600, q: 0 });
        var A = G.PRiSM_autoInterp;
        if (steps.length > 40 && A && typeof A.compactHistory === 'function') {
            try { var cp = A.compactHistory(steps, tShut / 3600, (T[n - 1] - tShut) / 3600, {}); if (cp && Array.isArray(cp.steps) && cp.steps.length) steps = cp.steps; } catch (e) { /* the full history */ }
        }
        // the samples: the build-up in full, the flowing part thinned to fit BU_MAXROWS
        var rows = [], room = Math.max(10, BU_MAXROWS - (n - k0)), every = Math.max(1, Math.ceil(k0 / room));
        for (var j = 0; j < k0; j++) if ((k0 - 1 - j) % every === 0 && _fin(pw[j])) rows.push([T[j] / 3600, pw[j]]);
        for (var m = k0; m < n; m++) if (_fin(pw[m])) rows.push([T[m] / 3600, pw[m]]);
        var P = res.params, Bv = _fin(P.B) && P.B > 0 ? P.B : null, Bsrc = 'entered', M = sim.M || ST.M, Fp = null;
        try { if (sim.C && sim.C.F && typeof sim.C.F.at === 'function') Fp = sim.C.F.at(res.pr, M && M.res ? +M.res.T_F : 200); } catch (e) { Fp = null; }
        // no B entered (the line source does not use it): the fluid's at p̄r — the liquid basis weights oil and water by their fractions
        if (Bv == null && !gas && Fp && _fin(Fp.bo)) { var fo = _fin(Fp.fo) ? Fp.fo : 1, fw = _fin(Fp.fw) ? Fp.fw : 0; Bv = fo * Fp.bo + fw * (_fin(Fp.bw) ? Fp.bw : 1); Bsrc = 'fluid'; }
        var gasIn = gas ? { T_F: M && M.res && _fin(+M.res.T_F) ? +M.res.T_F : null, sg: Fp && _fin(Fp.sgGas) ? Fp.sgGas : (M && M.fluid && _fin(+M.fluid.sgg) ? +M.fluid.sgg : null) } : null;
        return { ok: true, gas: gas, Bsrc: Bv == null ? null : Bsrc, gasIn: gasIn, tShut_h: tShut / 3600, dtEnd_h: (T[n - 1] - tShut) / 3600, pwf0: pw[k0], q: qLast, steps: steps, rows: rows,
            well: { q: qLast, B: Bv == null ? undefined : Bv, mu: P.mu, ct: P.ct, h: P.h, phi: P.phi, rw: P.rw, fluid: gas ? 'gas' : 'oil', testType: 'buildup' }, k_entered: P.k };
    }
    function _toPrism() {
        var d = _buData(), f = G.PRiSM_openExternalBuildup;
        if (!d.ok) { _tell(d.msg || 'No shut-in at the end of the recording: shut the well in and let it build up first.'); return { ok: false, code: d.code }; }
        if (typeof f !== 'function') { _tell('PRiSM is not available in this build.'); return { ok: false, code: 'NO_PRISM' }; }
        var pasteText = 't_hr,p_psia\n' + d.rows.map(function (r) { return Number(r[0].toFixed(6)) + ',' + Number(r[1].toFixed(3)); }).join('\n');
        var o = { ds: { t: d.rows.map(function (r) { return r[0]; }), p: d.rows.map(function (r) { return r[1]; }), q: null, name: 'Well Dynamics build-up (simulated)', source: 'welldyn' },
            pasteText: pasteText, multiRate: d.steps, well: d.well, tShut: d.tShut_h, pwf0: d.pwf0, modelKey: 'homogeneous', fitC4: null };
        var r = null;
        // gas: PRiSM's m(p) needs the reservoir temperature and the gas gravity of this well (C1 T_F, sg) before the dataset commit
        if (d.gasIn && typeof G.PRiSM_setWell === 'function') {
            var gp = {}; if (_fin(d.gasIn.T_F)) gp.T_F = d.gasIn.T_F; if (_fin(d.gasIn.sg)) gp.sg = d.gasIn.sg;
            try { G.PRiSM_setWell(gp, { source: 'user', origin: 'welldyn' }); } catch (e) { /* PRiSM keeps its own */ }
        }
        try { r = f(o); } catch (e) { r = { ok: false }; }
        if (!r || r.ok === false) { _tell('PRiSM could not open the simulated build-up.'); return { ok: false, code: 'PRISM_REFUSED' }; }
        ST.note = 'Sent to PRiSM: the build-up from ' + _hms(d.tShut_h * 3600) + ' (' + d.rows.length + ' points, ' + d.steps.length + ' rate steps' + (d.Bsrc === 'fluid' ? '; B ' + _fmt(d.well.B, 3) + ' from the fluid at p̄r' : '') + '). Provisional: the simulated transient takes its size from the IPR, so PRiSM\'s k is the one of the simulated slope, not necessarily the entered ' + _fmt(d.k_entered, 1) + ' md.'; ST.loud = false;
        if (typeof G.WTS_nav === 'function') G.WTS_nav('prism');
        // on the plot, whatever small tab was open there last
        try { if (typeof G.PRiSM_showView === 'function') G.PRiSM_showView(3, 'plot'); else if (typeof G.PRiSM_gotoStep === 'function') G.PRiSM_gotoStep(3); } catch (e) { /* PRiSM decides */ }
        _done(ST.note);
        return { ok: true, n: d.rows.length, steps: d.steps, tShut_h: d.tShut_h, pwf0: d.pwf0, q: d.q, well: d.well, Bsrc: d.Bsrc, gasIn: d.gasIn };
    }
    function _resWrite(src) {
        var C = G.WTS_wd_cases, Wm = G.WTS_wp_model;
        if (!C || typeof C.setRes !== 'function' || !Wm || !Wm.TABLE_KEYS || Wm.TABLE_KEYS.indexOf('dyn') === -1) return;
        var r = _settings().reservoir, o = { source: src || 'user' };
        ['k', 'h', 'phi', 'ct', 'mu', 'B', 'rw', 're', 'S'].forEach(function (k) { o[k] = _fin(r[k]) ? r[k] : null; });
        try { C.setRes(o); } catch (e) { /* ignore */ }
    }

    // ── views ────────────────────────────────────────────────────────────────
    function _vsim() { return ST.sim || ST.viewSim || null; }
    function _mountViews() {
        var V = _V(), s = _vsim();
        if (ST.wb && ST.wb.destroy) { try { ST.wb.destroy(); } catch (e) { /* ignore */ } }
        if (ST.nav && ST.nav.destroy) { try { ST.nav.destroy(); } catch (e) { /* ignore */ } }
        ST.wb = null; ST.nav = null;
        var cv = _byId('wd_cv_well'), nv = _byId('wd_cv_nav');
        if (!V || !s || !s.grid || !cv) { var hv = _byId('wd_hover'); if (hv) hv.textContent = 'The well is drawn here as soon as Nodal Analysis has its data.'; return; }
        var M = s.M || ST.M, X = _box();
        cv.style.width = X.ww + 'px'; if (nv) nv.style.width = X.nw + 'px';
        try {
            ST.wb = V.wellbore(cv, { grid: s.grid, traj: s.grid.traj, strings: M && M.well ? M.well.strings : [], layer: ST.layer, exaggerate: 25, aspect: 'true', labels: true, spread: true,
                particles: { on: true, max: 300 }, reduced: _reduced(), liquid: _isGas(M) ? 'condensate' : 'oil', w: X.ww, h: X.wh,
                onHover: function (info) { _hover(info); }, onSelect: function (i) { _select(i); }, onZoom: function (a, b) { if (ST.nav && ST.nav.setWindow) ST.nav.setWindow(a, b); } }); _hover(null);
            if (nv && V.navigator) ST.nav = V.navigator(nv, { grid: s.grid, traj: s.grid.traj, w: X.nw, h: X.wh, onWindow: function (a, b) { if (ST.wb && ST.wb.setZoom) ST.wb.setZoom(a, b); } });
        } catch (e) { if (typeof console !== 'undefined') console.error('[welldyn] view', e); ST.wb = null; }
    }
    // the free height of the tab Live, shared out: the two cards end at the lower edge of the page, the drawings fill them. Measured when the page or the
    // window changes, never while a run plays. Without sizes (test harness) the drawings have the size they had before
    var BOX0 = { ww: 360, wh: 480, nw: 72, cw: 0, ch: 0, two: false };
    function _box() { return ST.box || BOX0; }
    function _fit() {
        var g = _byId('wd_live_g'), U = _UI(), m = (typeof document !== 'undefined' && document.querySelector) ? document.querySelector('.main') : null, wb = _byId('wd_wbw'), cb = _byId('wd_cbox');
        if (!g || !wb || !cb || !U || !U.room || !(g.offsetWidth > 200)) return;
        ST.topH = _topH(); var kw = m ? m.getAttribute('data-w') : 'xl', H = U.room(g), stack = kw === 'm' && H >= 600;
        g.classList.toggle('is-stack', stack);
        g.style.height = kw === 's' ? '' : Math.max(m && m.getAttribute('data-h') === 'min' ? 190 : 230, H) + 'px';
        var X = { nw: kw === 's' ? 56 : 72, cw: cb.clientWidth, ch: cb.clientHeight, two: false };
        X.ww = Math.max(140, wb.clientWidth - X.nw - 8); X.wh = kw === 's' ? Math.max(260, Math.min(430, H - 96)) : Math.max(120, wb.clientHeight);
        if (kw === 's') X.ch = X.wh; X.two = X.ch >= 316 && kw !== 's';
        var O = _box(), same = ST.box && O.ww === X.ww && O.wh === X.wh; ST.box = X;
        var cp = _byId('wd_cw_press'); if (cp) { cp.setAttribute('data-wts-view', X.two ? 'rates press' : 'press'); if (ST.charts) ST.charts.refresh(); }
        if (!same && ST.wb) { var cv = _byId('wd_cv_well'), nv = _byId('wd_cv_nav'); if (cv) cv.style.width = X.ww + 'px'; if (nv) nv.style.width = X.nw + 'px'; if (ST.wb.resize) ST.wb.resize(X.ww, X.wh); if (ST.nav && ST.nav.resize) ST.nav.resize(X.nw, X.wh); }
    }
    // the rows over the drawings get their height with their content (and another one when a line comes or goes): then the free height is shared out again
    function _topH() { var h = 0; ['wd_kpis', 'wd_timeline'].forEach(function (id) { var e = _byId(id); if (e && e.offsetHeight > 0) h += e.offsetHeight; }); return h; }
    function _fitTop() { if (_topH() !== ST.topH && !(ST.panes && ST.panes.id() !== 'live')) { _fit(); _drawLive(0); } }
    function _refit() { if (!_byId('wd_root')) return; _renderNote(); _syncPresetSel(); _fit(); _drawLive(0); _renderTimeline(); _renderChart(); }
    function _markers(s) {
        var g = s && s.grid, M = s && s.M, out = [];
        if (!g) return out;
        if (M && _fin(_midPerf(M))) out.push({ md: _midPerf(M), kind: 'perf', label: 'perforations' });
        if (g.cells && g.cells[g.eotCell]) out.push({ md: g.cells[g.eotCell].md0, kind: 'eot', label: 'end of tubing' });
        (g.valveCells || []).forEach(function (v) { out.push({ md: v.md, kind: 'valve', label: 'valve ' + v.n }); });
        if (g.pumpFace >= 0 && g.faces && g.faces[g.pumpFace]) out.push({ md: g.faces[g.pumpFace].md, kind: 'pump', label: 'pump' });
        (g.gaugeCells || []).forEach(function (x) { out.push({ md: x.md, kind: 'gauge', label: 'gauge' }); });
        return out;
    }
    // the frame shown: live engine state, or a recorded moment (scrub) from the recorder's display copies
    function _frameData(dtWall) {
        var s = _vsim();
        if (ST.scrubT !== null && ST.rec) {
            var f = ST.rec.frameAt ? ST.rec.frameAt(ST.scrubT) : null;
            if (f) return { t: ST.scrubT, tFrame: f.t, cells: f.cells, faces: {}, markers: _markers(s), gasCapMd: f.gasCapMd, liquidTopMd: f.liquidTopMd, dtWall: 0, playing: false };
            return null;
        }
        if (!ST.sim) return null;
        var S = ST.sim.state, inv = S.inventory || {};
        return { t: S.t, cells: S.cells, faces: S.faces, markers: _markers(ST.sim), gasCapMd: S.open ? null : inv.gasCapBottomMd, liquidTopMd: inv.liquidTopMd, dtWall: dtWall || 0, playing: ST.playing };
    }
    function _drawLive(dtWall) {
        var fr = _frameData(dtWall);
        if (fr && ST.wb && ST.wb.draw) { try { ST.wb.draw(fr); } catch (e) { /* drawing never stops the run */ } }
        if (fr && ST.nav && ST.nav.draw) { try { ST.nav.draw(fr); } catch (e) { /* ignore */ } }
        var t = _hms(_curT()), tr = _byId('wd_tread'), k = _byId('wd_kpis'), l = k && k.lastElementChild; if (tr) tr.textContent = t;
        if (l && l.__time && l.children[1].textContent !== t) l.children[1].textContent = t;      // one clock: bar, drawing and tile in the same picture
    }
    function _hover(info) {
        var h = _byId('wd_hover'); if (!h) return;
        if (!info) { h.textContent = 'Point at the well to read depth, pressure and flow; press a cell for its close-up.'; return; }
        var lines = (ST.wb && ST.wb.infoLines) ? ST.wb.infoLines(info) : [];
        h.textContent = lines.length ? lines.join(' · ') : ''; h.title = h.textContent;
    }
    function _select(i) {
        ST.closeInfo = (ST.wb && ST.wb.info) ? ST.wb.info(i) : { i: i };
        _setTab('close');
    }

    // ── rendering ────────────────────────────────────────────────────────────
    function _kpiHtml(label, val, sub, st) {
        return '<div class="kpi wd-kpi st-' + (st || 'none') + '" role="group" title="' + _esc(label + ': ' + val + (sub ? ' — ' + String(sub).replace(/\n/g, ' · ') : '')) + '" aria-label="' + _esc(label + ' ' + val) + '"><div class="kpi-l">' + _esc(label) + '</div><div class="kpi-v">' + _esc(val) + '</div>' +
            (sub ? '<div class="kpi-s">' + _esc(sub) + '</div>' : '') + '</div>';
    }
    function _stateInfo(key) {
        var E = _E(), s = E && E.STATES && E.STATES[key];
        var LBL = { stable: 'Stable', startup: 'Start-up', unloading: 'Unloading', marginal: 'Marginal', loading: 'Loading', heading: 'Heading', dying: 'Dying', dead: 'Dead', shutin: 'Shut in' };
        var lab = (s && s.label) || LBL[key] || (key ? String(key).replace(/_/g, ' ') : '—');
        var sev = (s && s.sev) || ({ stable: 'ok', dead: 'fail', loading: 'warn', marginal: 'warn', heading: 'warn', dying: 'warn' }[key]) || 'info';
        return { label: lab, st: sev === 'fail' ? 'fail' : sev === 'warn' ? 'warn' : sev === 'ok' ? 'ok' : 'info' };
    }
    function _vals() {
        // the values shown: the recorded moment when scrubbed (or a replay), else the live state through the recorder's channel map
        if (ST.rec && (ST.scrubT !== null || !ST.sim)) { var a = ST.rec.at(_curT()); return a.values; }
        if (ST.rec && ST.sim) { var b = ST.rec.at(ST.sim.state.t); if (ST.rec.count()) { var sp = ST.rec.span(); if (sp[1] >= ST.sim.state.t - 1e-6) return b.values; } }
        if (ST.sim) {
            var S = ST.sim.state, su = S.surface || {}, bo = S.bottom || {}, lo = S.loading || {}, inv = S.inventory || {}, li = S.lift || {};
            var E = _E(), so = (E && E.STATE_ORDER) || [];
            return { t: S.t, thp: su.thp_psig, pwf: bo.pwf, pr: bo.pr, qo: su.qo, qw: su.qw, qL: su.qL, qg: su.qg, qgForm: su.qgForm, lratio: lo.ratio, qc: lo.qc_MMscfd,
                qcVert: lo.qcVert_MMscfd, qcBelfroid: lo.qcBelfroid_MMscfd, liq: inv.liqTubing_bbl, state: so.indexOf(S.well && S.well.state), open: S.open ? 1 : 0, bean: S.bean64,
                pcs: li.gl ? li.gl.pcs_psig : NaN, pint: li.esp ? li.esp.pint : NaN, freq: li.esp ? li.esp.freq : NaN, qinj: su.qinj, gor: su.gor, wc: su.wc };
        }
        return null;
    }
    function _stateKey(v) {
        var E = _E(), RC = _REC(), so = (E && E.STATE_ORDER) || (RC && RC.STATE_ORDER_FALLBACK) || [];
        if (ST.scrubT === null && ST.sim && ST.sim.state.well) return ST.sim.state.well.state;
        return v && _fin(v.state) ? so[v.state] : null;
    }
    function _kpis() {
        var M = _vsim() ? (_vsim().M || ST.M) : ST.M, v = _vals(), gas = _isGas(M), out = [], rc = _rateCat(M);
        if (!v) return [{ l: 'Well state', v: ST.err ? 'Not running' : 'Paused', s: ST.err ? 'see the message above' : 'press Play', st: ST.err ? 'fail' : 'none' }];
        var sk = _stateKey(v), si = _stateInfo(sk); if (sk === 'gl_lifting' && !(v.qL >= 0.5)) si.st = 'info';      // a valve carries the well, but no liquid is at surface yet: nothing to be green about
        var chk0 = !!(M && M.surface && M.surface.choke && M.surface.choke.present !== false);
        // review fix: no 'bean 0/64' on a well with no surface choke (gas lift / ESP examples)
        // 4.6.2: a well with no choke is closed at the wellhead; a choked well with its bean stroking to 0 reads 'choke closing', not 'no choke'
        out.push({ l: 'Well state', v: si.label, s: (v.open === 0 ? (chk0 ? 'choke closed' : 'wellhead closed') : (chk0 ? (_fin(v.bean) && v.bean > 0 ? 'bean ' + _fmt(v.bean, 0) + '/64' : 'choke closed') : 'no choke')), st: si.st });
        if (gas) out.push({ l: 'Gas rate', v: _u(v.qg, 'gasRateSmall', 0, 'Mscf/d'), s: _fin(v.qo) ? 'cond. ' + _u(v.qo, 'liquidRate', 0, 'STB/d') : '' });
        else out.push({ l: 'Liquid rate', v: _u(v.qL, 'liquidRate', 0, 'STB/d'), s: _fin(v.qo) ? 'oil ' + _u(v.qo, 'liquidRate', 0, 'STB/d') : '' });
        out.push({ l: 'THP', v: _u(v.thp, 'pressureG', 0, 'psig'), s: '' });
        out.push({ l: 'BHP', v: _u(v.pwf, 'pressureA', 0, 'psia'), s: _fin(v.pr) ? 'p̄r ' + _u(v.pr, 'pressureA', 0, 'psia') : '' });
        var lift = M && M.lift ? M.lift.type : 'none';
        if (lift === 'gaslift') out.push({ l: 'Casing pressure', v: _u(v.pcs, 'pressureG', 0, 'psig'), s: _fin(v.qinj) ? 'lift gas ' + _u(v.qinj, 'gasRateSmall', 0, 'Mscf/d') : '' });
        else if (lift === 'esp') out.push({ l: 'Pump intake', v: _u(v.pint, 'pressureA', 0, 'psia'), s: _fin(v.freq) ? _fmt(v.freq, 1) + ' Hz' : '' });
        else if (gas) {
            var r = v.lratio, belf = !!_val('wd_belfroid');
            out.push({ l: 'Rate / critical rate', v: _fin(r) ? _fmt(r, 2) : '—', st: _fin(r) ? (r < 0.9 ? 'fail' : r < 1.1 ? 'warn' : 'ok') : 'none',
                s: 'q_c ' + _u(v.qcVert, 'gasRate', 2, 'MMscf/d') + ' vertical\n' + _u(v.qcBelfroid, 'gasRate', 2, 'MMscf/d') + ' Belfroid' + (belf ? ' (in use)' : '') });
        }
        out.push({ l: 'Liquid in the well', v: _u(v.liq, 'volume', 1, 'bbl'), s: '' });
        var ach = ST.ach && ST.ach.val, slow = ST.playing && _fin(ach) && ach < 0.8 * ST.speed;
        // 5.0 (welldyn48-15): a finished run says so (not "paused")
        out.push({ l: 'Time', v: _hms(_curT()), s: ST.scrubT !== null && !(ST.ended && !ST.fail && ST.scrubT >= _span()[1] - 1e-6) ? 'recorded moment' : (ST.playing ? '×' + ST.speed + (_fin(ach) ? ' · achieved ×' + _fmt(ach, 0) : '') : (ST.ended ? (ST.fail ? 'stopped' : 'end of run') : 'paused · ×' + ST.speed)),
            st: slow ? 'warn' : 'none' });
        if (slow) out[out.length - 1].s = 'running slower than ×' + ST.speed + ' (×' + _fmt(ach, 0) + ')';
        return out;
    }
    // seven tiles: name, value, one line under it. A press opens the chart that explains the value
    var SHORT = { 'Well state': 'State', 'Gas rate': 'Gas', 'Rate / critical rate': 'Rate / critical', 'Liquid in the well': 'Liquid in well', 'Casing pressure': 'Casing P' },
        TILE = { 'Gas rate': 'rates', 'Liquid rate': 'rates', THP: 'press', BHP: 'press', 'Casing pressure': 'lift', 'Pump intake': 'lift', 'Rate / critical rate': 'lift', 'Liquid in the well': 'depth' };
    function _renderKpis() {
        _renderLift();
        var h = _byId('wd_kpis'); if (!h || !document.createElement) return;
        var L = _kpis(), old = _old();
        while (h.children.length > L.length) h.lastChild.remove();
        L.forEach(function (k, i) {
            if (k.l === 'Rate / critical rate' && _stateKey(_vals()) === 'shutin') k.st = 'none';      // no rate is wanted while the well is shut
            var b = h.children[i], sub = String(k.s || '').split('\n')[0].replace(/ vertical$/, '');
            if (!b) { b = document.createElement('button'); b.setAttribute('type', 'button'); b.innerHTML = '<span class="kpi-l"></span><b class="kpi-v"></b><i class="kpi-s"></i>'; b.addEventListener('click', function () { if (b.__t) _setTab(b.__t); }); h.appendChild(b); }
            b.__t = TILE[k.l] || null; b.__time = k.l === 'Time'; var c = 'wts-a kpi wd-kpi' + (k.st === 'ok' ? ' is-ok' : k.st === 'warn' ? ' is-warn' : k.st === 'fail' ? ' is-bad' : '') + (old ? ' is-old' : ''); if (b.className !== c) b.className = c;
            [SHORT[k.l] || k.l, k.v, sub].forEach(function (t, n) { if (b.children[n].textContent !== t) b.children[n].textContent = t; });
            var ti = k.l + ': ' + k.v + (k.s ? ' — ' + String(k.s).replace(/\n/g, ' · ') : ''); if (b.title !== ti) { b.title = ti; b.setAttribute('aria-label', k.l + ' ' + k.v + (k.st === 'warn' ? ', needs a look' : k.st === 'fail' ? ', not right' : '') + (old ? ', old: inputs changed' : '')); }
        });
    }
    // ── old results: a value of Set-up changed after the run, or the well model did ──
    function _old() { return !ST.run && (ST.settingsStale || ST.modelStale) && _hasData(); }
    function _checkOld() { if (_optsKey() !== ST.optsHash) { ST.settingsStale = _hasData() && !ST.run; } else ST.settingsStale = false; }
    var WHY = { wd_start: 'Start with', wd_static: 'Static well', wd_liquid: 'Liquid', wd_level: 'Liquid top', wd_cells: 'Grid cells', wd_resmode: 'Reservoir', wd_prior: 'Before the start', wd_prior_h: 'Time before the start', wd_closure: 'Pressure-drop method', wd_fallback: 'Liquid falls back',
        wd_belfroid: 'Belfroid', wd_backflow: 'Back-flow', wd_temp: 'Temperature', wd_k: 'k', wd_h: 'h', wd_phi: 'φ', wd_ct: 'c_t', wd_mu: 'μ', wd_B: 'B', wd_rw: 'r_w', wd_re: 'r_e', wd_S: 'S' };
    function _oldWhy() {
        if (ST.modelStale) return 'The well changed in Nodal Analysis after this run';
        var a = ST.madeBy || {}, now = _raw(), L = Object.keys(WHY).filter(function (id) { return String(a[id]) !== String(now[id]); });
        return L.length ? 'Changed after this run: ' + L.slice(0, 3).map(function (id) { return WHY[id]; }).join(', ') + (L.length > 3 ? ' and ' + (L.length - 3) + ' more' : '') : 'The events changed after this run';
    }
    function _syncOld() {
        var on = _old(), U = _UI(), b = _byId('wd_reset'); if (!b || !U || !U.stale) return;
        var why = on ? _oldWhy() : '';
        if (on || ST.wasOld) U.stale(on, { why: why, boxes: ['wd_rinp', 'wd_rsum', 'wd_rverd', 'wd_rprov', 'wd_rstates', 'wd_liftstat'].map(_byId), run: b });
        ST.wasOld = on; if (U.text) U.text(b, on ? 'Reset to apply' : 'Reset', on ? 'Reset' : null);
        b.title = on ? why + '. Reset starts the run again with the new values' : 'Start again from 0:00:00';
    }
    function _syncToolbar() {
        var p = _byId('wd_play'), U = _UI(), dead = !!(ST.run && !ST.sim), look = ST.scrubT !== null && !!ST.sim && !(ST.ended && ST.scrubT >= _span()[1] - 1e-6);
        if (p) {
            p.textContent = ST.playing ? '❚❚' : '▶'; p.setAttribute('aria-pressed', ST.playing ? 'true' : 'false'); p.setAttribute('aria-label', ST.playing ? 'Pause' : 'Play'); p.title = ST.playing ? 'Pause (Space)' : 'Play (Space)'; p.disabled = dead;
            p.classList.toggle('wts-b--main', !ST.playing && !dead && !_old() && !ST.err); p.classList.toggle('is-ring', !ST.playing && / at Play$/.test(ST.note || ''));
        }
        _syncShut(); var s = _byId('wd_shut'); if (s) s.disabled = dead;
        var m = _byId('wd_mark'); if (m) { m.setAttribute('aria-pressed', ST.markStart === null ? 'false' : 'true'); m.setAttribute('aria-label', ST.markStart === null ? 'Mark the start of a window' : 'Mark the end of the window'); m.title = m.getAttribute('aria-label') + ' (M)'; m.disabled = !(ST.rec && ST.rec.count()); }
        var st = _byId('wd_step'); if (st) st.disabled = dead;
        var bk = _byId('wd_back'); if (bk) { bk.hidden = !look; bk.textContent = 'Back to ' + _hms(ST.sim ? ST.sim.state.t : 0); }
        var lk = _byId('wd_look'); if (lk) { lk.hidden = !look; lk.textContent = 'Looking at ' + _hms(_curT()); }
        var M = ST.M, lift = M && M.lift ? M.lift.type : 'none';
        // a cell this well has no use for stands outside the strip (its field stays on the page: the record of the page keeps it)
        var park = _byId('wd_park'), sep = _byId('wd_psep'), before = sep && sep.closest ? sep.closest('.fg-item') : null, moved = false;
        [['wd_foam_w', _isGas(M)], ['wd_lift_gl', lift === 'gaslift'], ['wd_lift_esp', lift === 'esp'], ['wd_ramp_w', lift === 'esp']].forEach(function (x) {
            var e = _byId(x[0]); if (!e) return; if (e.hidden === x[1]) { e.hidden = !x[1]; moved = true; }
            if (x[0] === 'wd_ramp_w' || !park || !before) return;
            if (x[1] && e.parentNode === park) { before.parentNode.insertBefore(e, before); moved = true; } else if (!x[1] && e.parentNode !== park) { park.appendChild(e); moved = true; }
        });
        if (moved && ST.strip) { if (_U() && _U().unitButtons) _U().unitButtons(_byId('wd_strip')); ST.strip.layout(); }      // the unit of a cell that came back
        _syncStrip(); _syncOld();
    }
    // The word on the button is what a press does. It follows the well at the moment shown, whoever moved it: the button, an event of the list, the intermittent
    // programme or a bean of 0
    function _isOpen() {
        if (ST.sim && ST.scrubT === null) return !!ST.sim.state.open;
        var v = ST.rec && ST.rec.count() ? _vals() : null; return v && _fin(v.open) ? v.open !== 0 : !(ST.sim && !ST.sim.state.open);
    }
    function _syncShut() {
        var s = _byId('wd_shut'), U = _UI(); if (!s) return; var on = _isOpen(), t = on ? 'Shut in' : 'Open';
        if (s.textContent !== t) { if (U && U.text) U.text(s, t); else s.textContent = t; }
        t = on ? 'Close the well now (S)' : 'Open the well now (S)'; if (s.title !== t) s.title = t;
    }
    // ── the strip shows what the well runs with: the value of the engine, or of the moment that is looked at. A cell that waits for Enter and the one
    // somebody types in are left alone ──
    function _cellVals() {
        var sim = _vsim(), S = ST.sim && ST.sim.state, M = (sim && sim.M) || ST.M, o = {}; if (!M) return o;
        var lf = M.lift || {}, L = (S && S.lift) || {}, sf = M.surface;
        o.wd_bean = _hasChoke(M) ? sf.choke.bean64 : null; o.wd_psep = sf.psep_psig; o.wd_foam = 0; o.wd_glq = lf.gl ? lf.gl.qinj_Mscfd : null; o.wd_hz = lf.esp ? lf.esp.freq : null;
        if (S && ST.scrubT === null) {
            if (o.wd_bean !== null) o.wd_bean = S.ctl && S.ctl.beanShut ? 0 : S.bean64;
            o.wd_psep = S.psep_psig; o.wd_foam = S.foamer && S.foamer.on ? S.foamer.ppm : 0;
            if (L.glCmd && _fin(L.glCmd.qinj_Mscfd)) o.wd_glq = L.glCmd.qinj_Mscfd;
            if (L.espCmd && _fin(L.espCmd.freq)) o.wd_hz = L.espCmd.on === false ? 0 : L.espCmd.freq;
        } else if (ST.rec) {
            var t = _curT(); ST.rec.events().forEach(function (e) {
                if (e.t > t + 1e-9 || e.ignored) return; var a = e.args || {};
                if (e.type === 'bean' && o.wd_bean !== null) o.wd_bean = +a.bean64; else if (e.type === 'psep') o.wd_psep = +a.psig; else if (e.type === 'foamer') o.wd_foam = a.on === false ? 0 : +a.ppm; else if (e.type === 'gl') o.wd_glq = +a.qinj_Mscfd; else if (e.type === 'esp') o.wd_hz = a.on === false ? 0 : +a.freq;
            });
        }
        return o;
    }
    var CAT = { wd_psep: 'pressureG', wd_glq: 'gasRateSmall' };
    function _put(id, v) {                                   // writes a cell without an event; exact behind a rounded number
        var e = _byId(id); if (!e) return; if (!_fin(v)) { if (e.value !== '') e.value = ''; return; }
        // the field stands for this value already: it is left alone, to the last digit (a value typed in Metric is stored with twelve)
        var U = _U(), has = _canon(function () { return e.value === '' ? NaN : parseFloat(e.value); }); if (Math.abs(has - v) <= 1e-9 * Math.max(1e-6, Math.abs(v))) return;
        if (!CAT[id] || !U || typeof U.applyCanonical !== 'function' || U.applyCanonical(e, v) === null) e.value = String(Number(v.toPrecision(12)));
        if (ST.strip) { ST.strip.units(); if (ST.strip.waiting().indexOf(id) < 0) ST.strip.clear(e); }      // what the strip remembers of an entry, and its mark "set", belong to the number before
    }
    function _syncStrip() {
        _syncPresetSel();
        var o = _cellVals(), w = ST.strip ? ST.strip.waiting() : [], M = (_vsim() && _vsim().M) || ST.M, none = !!M && !_hasChoke(M), ae = typeof document !== 'undefined' ? document.activeElement : null;
        var lock = (ST.scrubT !== null && !!ST.sim && !ST.fail && !(ST.ended && ST.scrubT >= _span()[1] - 1e-6)) || !!(ST.run && !ST.sim);
        Object.keys(CELLS).forEach(function (id) {
            var e = _byId(id); if (!e) return;
            var no = id === 'wd_bean' && none, c = e.closest ? e.closest('.fg-item') : null, why = no ? 'This well has no surface choke: use Shut in / Open.' : lock ? (ST.run && !ST.sim ? 'A replay file is open: continue from a moment to change the well.' : 'The value at the moment you look at. Go back to the end of the run to change it.') : '';
            if (e.readOnly !== (no || lock)) e.readOnly = no || lock;
            if (c) { c.classList.toggle('is-off', no); c.classList.toggle('is-locked', no || lock); c.title = why; }
            if (id === 'wd_bean') e.placeholder = no ? 'no choke' : '';
            if (w.indexOf(id) >= 0 || (ae === e && ST.strip && ST.strip.committed(e))) return;
            if (lock && ST.strip && c && c.classList.contains('is-set')) ST.strip.clear(e);
            _put(id, o[id]);
        });
        // a replay has its own length: the one of the page's scenario cannot be changed while the file is open
        var du = _byId('wd_dur'), dl = !!(ST.run && !ST.sim); if (du && du.readOnly !== dl) { du.readOnly = dl; var dc = du.closest('.fg-item'); if (dc) { dc.classList.toggle('is-locked', dl); dc.title = dl ? 'The length of your own scenario. Close the replay to change it.' : ''; } }
    }
    function _renderTimeline() {
        var sl = _byId('wd_scrub'), sp = _span(), t = _curT();
        if (sl) {
            var f = sp[1] > sp[0] ? (t - sp[0]) / (sp[1] - sp[0]) : 1;
            sl.value = String(Math.round(1000 * Math.max(0, Math.min(1, f))));
            sl.disabled = !(ST.rec && ST.rec.count() > 1);
            var sk = _stateKey(_vals());
            sl.setAttribute('aria-valuetext', _hmin(t) + (sk ? ' — ' + _stateInfo(sk).label.toLowerCase() : ''));
            sl.title = sp[1] > sp[0] ? 'Recorded ' + _hms(sp[0]) + ' to ' + _hms(sp[1]) + '. Drag to look back' : 'Nothing recorded yet';
        }
        var rd = _byId('wd_tread'); if (rd) rd.textContent = _hms(t);
        var c = _byId('wd_cont'); if (c) { var can = ST.scrubT !== null && ST.rec && ST.rec.snapAt(ST.scrubT) && (ST.sim || ST.run); c.hidden = !can; if (can) c.title = ST.fail && ST.fail.ev ? 'Goes on from ' + _hms(ST.fail.snapT) + ' without ' + _evLabel(ST.fail.ev) + ' at ' + _hms(ST.fail.ev.t) : 'The well goes on from this moment'; }
        var ml = _byId('wd_marks'), mw = _byId('wd_marksm');
        if (ml) {
            var mk = ST.rec ? ST.rec.marks() : [], mb = _byId('wd_marksb'); if (mw) mw.hidden = !mk.length; if (mb) mb.textContent = 'Marks ' + mk.length + ' ▾';
            var html = mk.map(function (m) {
                return '<span class="wd-mk"><button type="button" class="wts-row" data-act="gomark" data-id="' + _esc(m.id) + '"><span>' + _esc(m.label) + ' ' + _hms(m.t0) + '–' + _hms(m.t1) + '</span></button>' +
                    '<button type="button" class="wts-b" data-act="csvmark" data-id="' + _esc(m.id) + '" aria-label="' + _esc(m.label) + ' as CSV" title="This window as CSV">CSV</button>' +
                    '<button type="button" class="wts-b wts-b--ic" data-act="unmark" data-id="' + _esc(m.id) + '" aria-label="Remove ' + _esc(m.label) + '" title="Remove">&#10005;</button></span>';
            }).join('');
            if (ml.__h !== html) { ml.__h = html; ml.innerHTML = html; }
        }
        var V = _V(), sc = _byId('wd_cv_strip');
        if (V && sc && ST.rec && V.stateStrip) { try { V.stateStrip(sc, ST.rec, { window: sp, cursor: t, h: 24, marks: ST.rec.marks().concat(ST.markStart !== null ? [{ t0: Math.min(ST.markStart, t), t1: Math.max(ST.markStart, t) }] : []) }); } catch (e) { /* ignore */ } }
    }
    function _setTab(k) {
        if (!TABS.some(function (t) { return t[0] === k; })) k = 'rates';
        if (ST.panes && ST.panes.id() !== 'live') ST.panes.open('live');
        var g = _byId('wd_live_g'); if (g) g.setAttribute('data-show', 'charts'); if (ST.show) ST.show.set('charts');
        if (ST.charts) ST.charts.open(k); else _onTab(k);
    }
    // ? on a page nobody has touched opens Play the well; from the first press on a chart name the small tabs name their own topic
    function _tabHelp(k) { TABS.forEach(function (t) { var e = _byId('wd_tab_' + t[0]); if (e) e.setAttribute('data-help', k || (t[0] === 'lift' ? 'lift' : 'charts')); }); }
    function _onTab(k) { ST.tab = k; _pref('tab', k); _renderLift(); if (ST.box) _fit(); _renderChart(); }
    function _trendKeys(tab, M) {
        var gas = _isGas(M), lift = M && M.lift ? M.lift.type : 'none';
        if (tab === 'rates') return gas ? ['qg', 'qgForm', 'qg_res', 'qo'] : ['qL', 'qo', 'qw', 'qo_res', 'qg'];
        if (tab === 'press') return ['thp', 'pwf', 'pr'].concat(lift === 'gaslift' ? ['pcs'] : lift === 'esp' ? ['pint'] : []);
        // WD4: one y axis per chart — channels of one magnitude (casing / tubing-head pressure with the lift-gas rate; the drive frequency)
        if (tab === 'lift') return lift === 'gaslift' ? ['pcs', 'thp', 'qinj'] : lift === 'esp' ? ['freq'] : (gas ? ['lratio', 'liq', 'foam'] : ['liq', 'gor']);
        return ['qL'];
    }
    function _renderChart(force) {
        var V = _V(), s = _vsim(), M = s ? (s.M || ST.M) : ST.M, k = ST.tab, cv = _byId('wd_cv_' + k), msg = _byId('wd_chartmsg'), X = _box(), two = k === 'rates' && X.two, F = X.ch > 0 ? { h: two ? Math.floor(X.ch / 2) - 3 : X.ch, legend: 'row', ticks: 'round' } : {}, OF = function (o) { return Object.assign(o, F); };
        if (!cv || (ST.panes && ST.panes.id() !== 'live')) return;
        if (!V || !ST.rec) { if (msg) msg.textContent = !V ? 'The charts are not available in this build.' : 'Press ▶ to record the run.'; return; }
        if (msg) msg.textContent = '';
        var sp = _span(), t = _curT();
        try {
            if (k === 'rates' || k === 'press' || k === 'lift') (two ? ['rates', 'press'] : [k]).forEach(function (q) {
                V.trend(_byId('wd_cv_' + q), ST.rec, OF({ keys: _trendKeys(q, M), window: [sp[0], Math.max(sp[1], sp[0] + 60)], cursor: t, marks: ST.rec.marks(), onScrub: function (tt) { _scrub(tt); } }));
            });
            else if (k === 'nodal') {
                var R0 = s && s.R0, v = _vals() || {}, gas = R0 && R0.rates && R0.rates.basis === 'gas';
                var q = gas ? (ST.rec.at(t).values.qg_res) : ((ST.rec.at(t).values.qo_res || 0) + (ST.rec.at(t).values.qw_res || 0));
                if (ST.scrubT === null && _fin(q) && _fin(v.pwf)) { var last = ST.trail[ST.trail.length - 1]; if (!last || last[0] !== q || last[1] !== v.pwf) { ST.trail.push([q, v.pwf]); if (ST.trail.length > 120) ST.trail.shift(); } }
                V.nodal(cv, OF({ curves: R0 && R0.curves ? R0.curves : null, op: R0 && R0.op ? { q: R0.op.q, p: R0.op.p } : null, live: _fin(q) && _fin(v.pwf) ? { q: q, p: v.pwf } : null, trail: ST.trail.slice(), gas: !!gas }));
            }
            else if (k === 'whp') V.whpRate(cv, ST.rec, OF({ gas: _isGas(M), qKey: _isGas(M) ? 'qg' : 'qL', cursor: t, op: s && s.R0 && s.R0.op ? { q: s.R0.op.q, thp_psig: s.R0.surface && s.R0.surface.thp_psig } : null }));
            else if (k === 'depth') { var fr = _frameData(0); if (fr && s) V.depthLog(cv, fr, OF({ grid: s.grid, track: 'pressure', markers: fr.markers })); }
            else if (k === 'close') {
                var info = ST.closeInfo || (ST.wb && ST.wb.info ? ST.wb.info(0) : null);
                if (info && V.closeUp) V.closeUp(cv, info, X.ch > 0 ? { reduced: _reduced(), h: X.ch } : { reduced: _reduced() });
            }
        } catch (e) { if (msg) msg.textContent = 'The chart could not be drawn.'; if (typeof console !== 'undefined') console.error('[welldyn] chart', e); }
    }
    function _banner(focus) {
        var U = _UI(), h = '', b = ST.bannerEl, act = function (a, t) { return '<button type="button" class="wts-b" data-act="' + a + '">' + _esc(t) + '</button>'; }, line = function (t) { return '<span>' + _esc(t) + '</span>'; };
        if (!_byId('wd_root')) return;
        var ig = ST.run ? '' : _ignoredTxt();
        if (ST.ask) h = line(ST.ask.text) + act('askyes', ST.ask.yes) + act('askno', ST.ask.no);
        else if (ST.err) h = line('✗ ' + ST.err.msg) + (ST.err.code === 'NO_STEADY' ? act('static', 'Start from a static well') : '') + (ST.err.code === 'MODEL' || ST.err.code === 'NO_MODEL' ? act('gowp', 'Open Nodal Analysis') : '');
        else if (ST.fail) h = line('✗ ' + (ST.note && ST.loud ? ST.note : _failNote(ST.fail)));
        else if (ST.loud && ST.note) h = line('⚠ ' + ST.note) + (ST.run ? act('closerun', 'Close the replay') : '') + '<button type="button" class="wts-b wts-b--ic" data-act="hush" aria-label="Close" title="Close">×</button>';
        else if (ST.modelStale) h = line('⚠ The well model changed in Nodal Analysis. The run on the page still has the old one.') + act('rebuild', 'Start again with the new one');
        else if (ig) h = line(ig.replace(/\.$/, '') + '. Choose a scenario for this well.');
        else if (ST.runNote) h = line('ℹ ' + ST.runNote) + (ST.run ? act('rerun', 'Re-run and compare') + act('closerun', 'Close the replay') : '<button type="button" class="wts-b wts-b--ic" data-act="hush" aria-label="Close" title="Close">×</button>');
        if (!U || !U.note) return;
        if (!h) { if (b && b.__h) { b.__h = ''; ST.bannerEl = null; U.note('wd'); } return; }
        if (!b) { b = ST.bannerEl = document.createElement('div'); b.id = 'wd_banner'; b.addEventListener('click', _onClick); }
        if (b.__h !== h) { b.__h = h; b.innerHTML = h; U.note({ id: 'wd', el: b, first: true }); if (U.say) U.say(b.querySelector('span').textContent); }
        if (focus) { var q = b.querySelector('button'); if (q && q.focus) q.focus({ preventScroll: true }); }
    }
    var V_COL = { ok: 'green', warn: 'yellow', fail: 'red', info: 'text2' };
    function _vOpen(st) { return '<div class="wd-v ' + st + '" style="color:var(--' + (V_COL[st] || 'text2') + ')">'; }
    // the grey text of the bar: what was done to the well last ("Bean 12/64 from 1:00:16"), else what well it is
    // Where the bar has no room for it whole, it stands on the row of the time line; with another tab open it is a message at the lower edge
    function _renderNote() {
        _hushOld();
        var n = _byId('wd_note'), y = _byId('wd_say'), t = ST.loud ? '' : ST.note || '', low = false, was = y && !y.hidden, live = !ST.panes || ST.panes.id() === 'live', U = _UI();
        if (n) {
            if (n.textContent !== t) n.textContent = t; n.title = t; n.hidden = !t; n.classList.remove('is-low');
            if (t && _byId('wd_toolbar').offsetWidth > 0) { low = !(n.offsetWidth > 0) || n.scrollWidth > n.clientWidth + 1; n.classList.toggle('is-low', low); }
        }
        if (y) { if (y.textContent !== t) y.textContent = t; y.title = t; y.hidden = !low || ST.scrubT !== null && !!ST.sim; if (was === y.hidden && live) _renderTimeline(); }
        if (low && !live && t !== ST.saidLow && U && U.done) U.done(t);
        ST.saidLow = t; _banner();
    }
    function _renderHeader() {
        var M = ST.run ? (_vsim() && _vsim().M) : ST.M, ms = _modelStatus(M);
        var h = _byId('wd_model'), full = (ST.run ? ST.run.well.name : _wellName()) + ' · ' + _modelSummary(M) + ' · ' + (ms.ok ? '✓ from Nodal Analysis' : '✗ set up in Nodal Analysis');
        if (h) h.innerHTML = '<span class="wts-vh">' + _esc(full) + '</span><span aria-hidden="true">' + _esc(_modelShort(M)) + (ms.ok ? ' <span class="wd-ok">✓</span>' : ' <span class="wd-bad">✗</span>') + '</span>';
        var b = _byId('wd_go_wellperf'); if (b) b.title = full + '. Press to open Nodal Analysis';
    }
    function _renderEvents() {
        var tb = _byId('wd_evbody'); if (!tb) return;
        var t = ST.sim ? ST.sim.state.t : 0, rows = [];
        var log = ST.rec ? ST.rec.events() : [];
        log.forEach(function (e) { rows.push('<tr class="ro"><td>' + _hms(e.t) + '</td><td>' + _esc(_evLabel(e)) + '</td><td>' + _esc(e.src || '') + '</td><td>' + (e.ignored ? (/^refused/.test(String(e.ignored)) ? '' : 'ignored: ') + _esc(String(e.ignored).slice(0, 80)) : 'applied') + '</td></tr>'); });
        // a replay lists what its run had, and, once it is continued, what is still to come; never the page's own schedule
        (ST.run ? (ST.sim ? ST.runEv.filter(function (e) { return !_logHas(log, e); }) : []) : ST.events).forEach(function (e, i) {
            if (e.t < t - 1e-9 && ST.sim && t > 0) return;
            rows.push('<tr><td>' + _hms(e.t) + '</td><td>' + _esc(_evLabel(e)) + '</td><td>' + _esc(e.src || 'scenario') + '</td><td>' + (_evIgnored(e, ST.run ? _vsim() && _vsim().M : ST.M) ? 'ignored: ' + _esc(_evIgnored(e, ST.run ? _vsim().M : ST.M)) + ' ' : '') + (ST.run ? '' : '<button type="button" class="wts-b wts-b--ic wd-x" data-act="evdel" data-i="' + i + '" aria-label="Delete the event" title="Delete">&#10005;</button>') + '</td></tr>');
        });
        tb.innerHTML = rows.length ? rows.join('') : '<tr><td colspan="4" class="wd-hint wd-none" data-short="None: the well runs as it starts. Add one below or choose a scenario.">No events: the well runs at its settings. Add events below or pick a preset.</td></tr>';
    }
    function _evLabel(e) {
        var a = e.args || {};
        switch (e.type) {
            case 'bean': return 'Bean ' + _fmt(a.bean64, 1) + '/64';
            case 'shutin': return 'Shut in';
            case 'open': return 'Open';
            case 'psep': return 'Separator ' + _u(a.psig, 'pressureG', 0, 'psig');
            case 'foamer': return a.on === false ? 'Foamer off' : 'Foamer ' + _fmt(a.ppm, 0) + ' ppm';
            case 'gl': return 'Lift gas ' + _u(a.qinj_Mscfd, 'gasRateSmall', 0, 'Mscf/d');
            case 'esp': return a.on === false ? 'ESP off' : 'ESP ' + _fmt(a.freq, 1) + ' Hz';
            case 'cycle': return 'Intermittent: ' + (a.mode === 'pressure' ? 'by pressure' : _fmt(a.open_h, 1) + ' h open / ' + _fmt(a.shut_h, 1) + ' h shut × ' + _fmt(a.cycles, 0));
            case 'mark': return 'Mark ' + String(a.label || '').slice(0, 40);
            case 'end': return 'End';
            default: return String(e.type || '').slice(0, 20);
        }
    }
    function _evAdd() {
        if (ST.run && !ST.sim) { _tell('A replay file is open: go to a moment and press Continue from here, or close the replay to edit your own events.', _isReplay); return null; }
        var say = _askFor;
        var th = _numv('wd_ev_t'), ty = _val('wd_ev_type'), v = _evValue(ty, _canon(function () { return _numv('wd_ev_v'); }));
        if (!_fin(th) || th < 0) return say('wd_ev_t', 'Enter the event time in hours (0 or more).');
        var t = th * 3600, now = ST.sim ? ST.sim.state.t : 0;
        if (ST.sim && t < now - 1e-9) return say('wd_ev_t', 'Events in the past cannot be added: the run is at ' + _hms(now) + '. Look back and continue from there, or take a later time.');
        if (ty === 'bean' && !_fin(v)) return say('wd_ev_v', 'Enter the bean in /64 in.');
        if (ty === 'psep' && !_fin(v)) return say('wd_ev_v', 'Enter the separator pressure.');
        // 4.6.2 (audit welldyn-03): out-of-range values are refused with the reason, never listed (or logged as applied)
        var chk = _evCheck(ty, v, null, false);   // 5.0 (welldyn48-06): the value box reads display units (_evValue), so the refusal quotes them too
        if (!chk.ok) return say(/^This well/.test(chk.msg) ? 'wd_ev_type' : 'wd_ev_v', 'Event not added: ' + chk.msg);
        var args = chk.args;
        var e = { t: t, type: ty, args: args, src: 'user' };
        var step = _evInStep(), L = ST.run ? ST.runEv : ST.events;       // the page's own schedule stays as it is while a replay is open
        L.push(e); L.sort(function (a, b) { return a.t - b.t; }); if (!ST.run) _evMark();
        if (ST.sim) { ST.sim.schedule([e]); if (!ST.run) _evFollowed(step); }
        ST.note = _evLabel(e) + ' planned at ' + _hms(t); ST.loud = false;
        _renderEvents(); _renderNote(); _syncPresetSel(); _syncOld();
        return e;
    }
    function _renderCases() {
        var h = _byId('wd_cases'); if (!h) return;
        var Wm = G.WTS_wp_model, okKey = !!(Wm && Wm.TABLE_KEYS && Wm.TABLE_KEYS.indexOf('dyn') !== -1);
        var L = okKey ? _cases() : [];
        h.innerHTML = !okKey ? '<div class="wd-hint">Cases need the Well Dynamics key of the well model (not in this build).</div>' :
            (L.length ? '<div class="wd-tw"><table class="dtable wd-ct"><thead><tr><th>Case</th><th>Saved</th><th>Duration</th><th>End state</th><th></th></tr></thead><tbody>' + L.slice().reverse().map(function (c) {
                var es = c.summary && c.summary.endState ? _stateInfo(c.summary.endState).label : '—';
                return '<tr><td>' + _esc(c.name || 'Unnamed') + '</td><td>' + _esc(c.created || '') + '</td><td>' + _hmin(c.duration_s) + '</td><td>' + _esc(es) + '</td><td class="wd-nw">' +
                    '<button type="button" class="wts-b" data-act="caseload" data-id="' + _esc(c.id) + '">Load</button> ' +
                    '<button type="button" class="wts-b wd-x" data-act="casedel" data-id="' + _esc(c.id) + '" aria-label="Delete case ' + _esc(c.name || 'Unnamed') + '">&#10005;</button></td></tr>';
            }).join('') + '</tbody></table></div>' : '<div class="wd-hint">None yet. A case keeps start, reservoir, events and the summary of the run, in the project file.</div>');
    }
    function _syncScenario() {
        var st = _val('wd_start'), sk = _val('wd_static'), rm = _val('wd_resmode');
        var a = _byId('wd_static_w'), b = _byId('wd_level_w'), c = _byId('wd_res_t'), d = _byId('wd_liq_w');
        if (a) a.style.display = st === 'static' ? '' : 'none';
        if (d) d.style.display = st === 'static' && sk !== 'gas' ? '' : 'none';
        if (b) b.style.display = st === 'static' && sk === 'level' ? '' : 'none';
        if (c) c.style.display = rm === 'transient' ? '' : 'none';
        var cm = _val('wd_cyc_mode') === 'pressure'; [['a', !cm], ['b', !cm], ['c', cm], ['d', cm], ['e', cm], ['f', cm], ['g', cm]].forEach(function (x) { var e = _byId('wd_cy_' + x[0]); if (e) e.hidden = !x[1]; });
        var miss = _byId('wd_res_miss');
        if (miss) { var m = rm === 'transient' ? _resComplete(_settings().reservoir) : []; miss.textContent = m.length ? '⚠ Still needed: ' + m.map(_resName).join(', ') : ''; }
        _renderEvents();
    }
    // 4.8.1 (audit welldyn48-02): a run stopped by a failed step (or an engine error) says so in the Checks and the run summary;
    // the recorder's endState (cases, replay files) is unchanged — only the display reads ST.fail
    function _stoppedLabel() { return ST.fail ? (ST.fail.code === 'ENGINE_ERROR' ? 'Stopped (engine error)' : 'Stopped (step failed)') : null; }
    function _failLine(F) {
        return '✗ The run stopped at ' + _hms(F.t) + ': ' + (F.code === 'ENGINE_ERROR' ? 'the engine stopped with an error' : 'the time step failed' + (F.cause ? ' (' + (CAUSE_TXT[F.cause] || F.cause) + ')' : '')) +
            '; the results end there.';
    }
    function _verdicts(sum) {
        var out = [], s = _vsim();
        if (ST.err) out.push({ st: 'fail', t: '✗ ' + ST.err.msg });
        if (ST.fail) out.push({ st: 'fail', t: _failLine(ST.fail) });
        var Ig = _ignoredTxt(); if (Ig) out.push({ st: 'warn', t: Ig });
        var Ks = _killStart(); if (Ks) out.push({ st: 'warn', t: '⚠ ' + _killStartTxt(Ks) });
        var gt = sum && sum.gate;
        if (gt && gt.nodal && _fin(gt.nodal.dq) && _fin(gt.nodal.dp)) {
            // the distance of the last 10-min means from the nodal operating point (review fix: not the drift between windows)
            var dq = gt.nodal.dq * 100, dp = gt.nodal.dp * 100, ok = !gt.changed && dq <= 2 && dp <= 1;
            out.push({ st: ok ? 'ok' : 'warn', t: (ok ? '✓ ' : '⚠ ') + 'Distance from the nodal operating point: rate ' + _fmt(dq, 2) + ' %, BHP ' + _fmt(dp, 2) + ' %' +
                (gt.changed ? ' (the run changed the well: not gated)' : ' (gate 2 % / 1 %)') });
        }
        if (gt && _fin(gt.dq) && _fin(gt.dp))
            out.push({ st: 'info', t: (gt.steady ? 'Settled' : 'Still changing') + ' — drift over the last 10 min: rate ' + _fmt(Math.abs(gt.dq) * 100, 2) + ' %, BHP ' + _u(Math.abs(gt.dp), 'pressure', 2, 'psi') + (_fin(gt.dthp) ? ', THP ' + _u(Math.abs(gt.dthp), 'pressure', 2, 'psi') : '') });   // 5.0 (welldyn48-08): THP shown
        if (sum && _fin(sum.massErr)) out.push({ st: Math.abs(sum.massErr) < 1e-6 ? 'ok' : 'warn', t: (Math.abs(sum.massErr) < 1e-6 ? '✓ ' : '⚠ ') + 'Mass balance error ' + sum.massErr.toExponential(1) + ' (cumulative, relative)' });
        if (ST.fail && sum) out.push({ st: 'fail', t: '✗ Well state at the end: ' + _stoppedLabel() + (sum.endState ? ' (last computed: ' + _stateInfo(sum.endState).label + ')' : '') });
        else if (sum && sum.endState === 'gl_lifting' && !((sum.qo || 0) + (sum.qw || 0) >= 0.5)) out.push({ st: 'warn', t: '⚠ Well state at the end: ' + _stateInfo(sum.endState).label + ', no liquid at surface yet' });
        else if (sum && sum.endState) { var si = _stateInfo(sum.endState); out.push({ st: si.st === 'fail' ? 'fail' : si.st === 'warn' ? 'warn' : 'ok', t: (si.st === 'fail' ? '✗ ' : si.st === 'warn' ? '⚠ ' : '✓ ') + 'Well state at the end: ' + si.label }); }
        // 5.0 (welldyn48-07): the transient reservoir's k·h against the IPR it is sized from
        var kj = _khVsIpr(s);
        if (kj && Math.abs(kj.ratio - 1) > 0.1) out.push({ st: 'warn', t: '⚠ The entered k·h gives a Darcy J of ' + _u(kj.Jkh, 'productivityIndex', 3, 'STB/d/psi') + ' against the IPR J ' + _u(kj.Jipr, 'productivityIndex', 3, 'STB/d/psi') + ' (' + _fmt((kj.ratio - 1) * 100, 0) + ' %): the transient takes its size from the IPR, so a build-up k read from this run is "IPR-sized".' });
        if (s && s.mock) out.push({ st: 'warn', t: '⚠ Stand-in engine: not a simulation' });
        return out;
    }
    // pseudo-steady Darcy J = k·h / (141.2·B·μ·(ln(re/rw) − 0.75 + S)) of the entered transient inputs vs the IPR slope at p̄r (oil wells)
    function _khVsIpr(s) {
        var sim = s || ST.sim, r = (sim && sim.opts && sim.opts.reservoir) || {};   // the create options: canonical field units
        if (!sim || !sim.res || r.mode !== 'transient' || _isGas(sim.M || ST.M)) return null;
        var k = +r.k, h = +r.h, B = +r.B, mu = +r.mu, rw = +r.rw, re = +r.re, S = _fin(+r.S) ? +r.S : 0, Jipr = sim.res.Jr;
        if (!(k > 0 && h > 0 && B > 0 && mu > 0 && rw > 0 && re > rw && _fin(Jipr) && Jipr > 0)) return null;
        var den = Math.log(re / rw) - 0.75 + S; if (!(den > 0)) return null;
        var Jkh = k * h / (141.2 * B * mu * den);
        return { Jkh: Jkh, Jipr: Jipr, ratio: Jkh / Jipr };
    }
    function _renderReport() {
        var h = _byId('wd_rsum'); if (!h) return;
        var sum = _summary(), s = _vsim(), M = s ? (s.M || ST.M) : ST.M, rc = _rateCat(M), set = ST.run ? (ST.run.settings || {}) : _settings();
        var rows = [];
        var rr = function (l, v) { rows.push('<div class="rrow"><span class="rl">' + _esc(l) + '</span><span class="rv' + _long(v) + '">' + _esc(v) + '</span></div>'); };
        // inputs
        var ih = _byId('wd_rinp');
        if (ih) {
            var res = set.reservoir || {}, inp = [];
            var ir = function (l, v) { inp.push('<div class="rrow"><span class="rl">' + _esc(l) + '</span><span class="rv wd-rvt">' + _esc(v) + '</span></div>'); };
            ir('Well', (ST.run ? ST.run.well.name : _wellName()) + ' — ' + _modelSummary(M));
            if (ST.run) ir('Preset', _replayName());
            ir('Start', set.start === 'static' ? 'static well (' + ((set.static && set.static.kind) || 'liquid') + ')' : 'steady flow at the nodal operating point');
            ir('Reservoir', res.mode === 'transient' ? 'transient (radial, superposition; prior ' + ({ steady: 'steady', none: 'none', shutin: 'shut in' }[res.prior && res.prior.kind] || '—') + ')' : 'steady inflow (IPR)');
            ir('Closure / cells', (set.closure === 'driftflux' ? 'drift flux everywhere' : 'gradient correlation, drift flux at low velocity') + ' · ' + (set.cells || 60) + ' cells');
            ir('Options', [set.fallback ? 'liquid fallback' : null, set.loading && set.loading.belfroid ? 'Belfroid inclination correction' : null, set.temperature === 'relax' ? 'temperature relaxation' : 'frozen temperature', res.backflow === false ? 'no back-flow' : 'back-flow into the formation'].filter(Boolean).join(' · '));
            if (s && s.R0 && s.R0.op) ir('Nodal operating point', _u(s.R0.op.q, rc[0], 0, rc[1]) + ' at ' + _u(s.R0.op.p, 'pressureA', 0, 'psia'));
            ih.innerHTML = '<div class="rbox-title">Inputs</div>' + inp.join('');
        }
        if (sum) {
            var gas = _isGas(M);
            rr('Duration', _hmin(sum.duration_s));
            rr('State at the end', ST.fail ? _stoppedLabel() + ' at ' + _hms(ST.fail.t) + (sum.endState ? ' (last computed: ' + _stateInfo(sum.endState).label + ')' : '') : sum.endState ? _stateInfo(sum.endState).label : '—');
            if (gas) rr('Gas rate at the end', _u(sum.qg, 'gasRateSmall', 0, 'Mscf/d') + (_fin(sum.qgForm) && Math.abs(sum.qgForm - sum.qg) > 0.5 ? ' (formation ' + _u(sum.qgForm, 'gasRateSmall', 0, 'Mscf/d') + ')' : ''));
            else rr('Oil / water at the end', _u(sum.qo, 'liquidRate', 0, 'STB/d') + ' / ' + _u(sum.qw, 'liquidRate', 0, 'STB/d'));
            rr('THP / BHP at the end', _u(sum.thp_psig, 'pressureG', 0, 'psig') + ' / ' + _u(sum.pwf, 'pressureA', 0, 'psia'));
            rr('Rate range', _u(sum.qMin, rc[0], 0, rc[1]) + ' – ' + _u(sum.qMax, rc[0], 0, rc[1]));
            rr('Highest THP / BHP', _u(sum.thpMax_psig, 'pressureG', 0, 'psig') + ' / ' + _u(sum.pwfMax, 'pressureA', 0, 'psia'));
            rr('Most liquid in the well', _u(sum.liqMax_bbl, 'volume', 1, 'bbl'));
            if (sum.tLoading_h > 0 || sum.tDead_h > 0) rr('Time loading / dead', _fmt(sum.tLoading_h, 2) + ' h / ' + _fmt(sum.tDead_h, 2) + ' h');
            rr('Cumulative oil / water / gas', _u(sum.cumO_STB, 'volume', _metric() ? 1 : 0, 'STB') + ' / ' + _u(sum.cumW_STB, 'volume', _metric() ? 1 : 0, 'STB') + ' / ' + _u(sum.cumG_MMscf, 'gasVolume', 3, 'MMscf'));   // 4.7 (welldyn-06)
            _liftRows(s).rows.slice(0, 6).forEach(function (x) { rr(x[0], x[1]); });
            if (sum.buildup) rr('Build-up', 'p_ws ' + _u(sum.buildup.pws_end, 'pressureA', 0, 'psia') + ' · dp/dln Δt ' + _u(sum.buildup.dpdlnDt, 'pressure', 1, 'psi') + (_fin(sum.buildup.k_est) ? ' · k implied (IPR-sized) ' + _fmt(sum.buildup.k_est, 1) + ' md' : ''));   // 5.0 (welldyn48-07)
            var ia = sum.buildup && sum.buildup.iarf;   // 5.0 (welldyn48-14): flat-derivative window, k / S / p* (provisional)
            if (ia) rr('Build-up IARF window', _hmin(ia.from_s) + ' – ' + _hmin(ia.to_s) + ' after shut-in · m ' + _u(ia.m, 'pressure', 1, 'psi') + '/ln cycle' + (_fin(ia.k) ? ' · k ' + _fmt(ia.k, 1) + ' md' : '') + (_fin(ia.S) ? ' · S ' + _fmt(ia.S, 1) : '') + (_fin(ia.pstar) ? ' · p* ' + _u(ia.pstar, 'pressureA', 0, 'psia') : '') + ' — ' + PROVISIONAL_TXT);
        }
        h.innerHTML = '<div class="rbox-title">Run summary</div>' + (rows.length ? rows.join('') : '<div class="wd-hint">The summary appears once the run has data (press Play).</div>');
        var kc = _byId('wd_rkpi'); if (kc) kc.innerHTML = _kpis().slice(0, 6).map(function (k) { return _kpiHtml(k.l, k.v, k.s, k.st); }).join('');
        var stl = _byId('wd_rstates');
        if (stl) {
            var states = sum ? sum.states : [];
            stl.innerHTML = '<div class="rbox-title">State timeline</div>' + (states.length ? '<table class="dtable"><thead><tr><th>From</th><th>To</th><th>State</th></tr></thead><tbody>' +
                states.slice(-12).map(function (x) { return '<tr><td>' + _hms(x.from) + '</td><td>' + _hms(x.to) + '</td><td>' + _esc(_stateInfo(x.key).label) + '</td></tr>'; }).join('') + '</tbody></table>' : '<div class="wd-hint">—</div>');
        }
        var pv = _byId('wd_rprov');                                      // one line per method: the report collector leaves out a line of 300 characters or more
        if (pv) {
            var pl = (sum && sum.provisional && sum.provisional.length) ? sum.provisional : (s && s.state && s.state.provisional) || [];
            pv.innerHTML = '<div class="rbox-title">Provisional methods in this run</div>' + (pl.length ? pl.map(function (k) { return _vOpen('info') + '<span class="wd-long" data-short="⚠ ' + _esc(_methodLabel(k)) + '">⚠ ' + _esc(_methodLabel(k)) + ': ' + PROVISIONAL_TXT + '.</span></div>'; }).join('') : _vOpen('ok') + '✓ None active so far.</div>');
        }
        var vd = _byId('wd_rverd'); if (vd) { var vs = _verdicts(sum); vd.innerHTML = '<div class="rbox-title">Checks</div>' + (vs.length ? vs.map(function (v) { return _vOpen(v.st) + _esc(v.t) + '</div>'; }).join('') : '<div class="wd-hint">The checks appear once the run has data.</div>'); }
        var nb = _byId('wd_notesbox');
        if (nb) nb.innerHTML = '<b>Notes</b> ' + _esc('A time-stepping model of one well on the shared Well Performance model (fluid, inflow, survey, strings, choke, lift). ' +
            'A steady flowing run settles on the nodal operating point; the methods listed as provisional are labelled until they are verified. ' + (String(_val('wd_notes') || '').slice(0, 600)));
        _reportCanvases();
    }
    function _reportCanvases() {
        var V = _V(), s = _vsim();
        var cw = _byId('wd_cv_rwell'), ct = _byId('wd_cv_rtrend');
        if (!V || !s || !s.grid) return;
        var fr = _frameData(0);
        if (cw && fr) {
            try {
                // fixed report size (WD-D15: 360 × 480 CSS px); a phone draws it at 270 × 360
                var ph = _phone(), key = (ph ? 'p' : 'd') + (_metric() ? 'm' : '');
                if (!ST.rwb || ST.rwb.__grid !== s.grid || ST.rwb.__key !== key) {
                    if (ST.rwb && ST.rwb.destroy) ST.rwb.destroy();
                    ST.rwb = V.wellbore(cw, { grid: s.grid, traj: s.grid.traj, strings: (s.M || ST.M).well.strings, layer: 'phase', exaggerate: 25, aspect: 'fit', labels: true, particles: { on: false, max: 0 }, reduced: true, liquid: _isGas(s.M || ST.M) ? 'condensate' : 'oil', w: ph ? 270 : 360, h: ph ? 360 : 480, fixed: true });
                }
                ST.rwb.__grid = s.grid; ST.rwb.__key = key;
                fr.playing = false; fr.dtWall = 0; ST.rwb.draw(fr);
            } catch (e) { /* ignore */ }
        }
        if (ct && ST.rec && ST.rec.count()) {
            var sp = _span(), M = s.M || ST.M;
            try { V.trend(ct, ST.rec, { keys: _isGas(M) ? ['qg', 'thp', 'pwf'] : ['qL', 'thp', 'pwf'], window: [sp[0], Math.max(sp[1], sp[0] + 60)], cursor: _curT(), marks: ST.rec.marks(), w: 640, h: 220, fixed: !_phone() }); } catch (e) { /* ignore */ }
        }
    }
    function _renderSlow() { _renderKpis(); _renderTimeline(); _fitTop(); _renderChart(); _renderReport(); _renderEvents(); }
    function _renderAll() {
        _renderHeader(); _banner(); _renderNote(); _syncToolbar(); _drawLive(0); _renderSlow(); _renderCases();
    }
    function _publish() {
        var s = _vsim(), S = ST.sim && ST.sim.state, sum = null;
        try { sum = _hasData() ? _summary() : null; } catch (e) { sum = null; }
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.welldyn = { v: 1, ok: !!(s && !ST.err), playing: ST.playing, t: S ? S.t : (ST.scrubT || 0), state: S && S.well ? S.well.state : null, summary: sum,
            model: _modelStatus(ST.M), replay: !!ST.run, mock: !!(s && s.mock) };
    }

    // ── markup ───────────────────────────────────────────────────────────────
    function _card(title, body, o) {
        o = o || {};
        return '<div class="card wd-card' + (o.cls ? ' ' + o.cls : '') + '"' + (o.id ? ' id="' + o.id + '"' : '') + (o.attr || '') + '><div class="card-title">' + _esc(title) + '</div>' + body + '</div>';
    }
    // short = the name on the screen; the label keeps the text the report prints. An option may show another word too ([value, printed text, shown text])
    function _fg(id, label, o) {
        o = o || {};
        var d = o.def != null ? o.def : DEFS[id], sh = o.short ? ' data-short="' + _esc(o.short) + '"' : '', head = (o.wid ? ' id="' + o.wid + '"' : '') + (o.attr || ''), cl = o.cls ? ' ' + o.cls : '',
            lab = '<label for="' + id + '"' + sh + (o.title ? ' title="' + _esc(o.title) + '"' : '') + '>' + _esc(label) + (o.unit ? ' (' + _esc(o.unit) + ')' : '') + '</label>';
        if (o.options) return '<div class="fg-item is-sel' + cl + '"' + head + '>' + lab + '<select id="' + id + '">' + o.options.map(function (op) { return '<option value="' + _esc(op[0]) + '"' + (op[2] ? ' label="' + _esc(op[2]) + '"' : '') + (op[3] ? ' data-short="' + _esc(op[3]) + '"' : '') + (String(op[0]) === String(d) ? ' selected' : '') + '>' + _esc(op[1]) + '</option>'; }).join('') + '</select></div>';
        if (o.check) return '<div class="fg-item wd-chk' + cl + '"' + head + '><label' + sh + (o.title ? ' title="' + _esc(o.title) + '"' : '') + '><input type="checkbox" id="' + id + '"' + (d ? ' checked' : '') + '> ' + _esc(label) + '</label></div>';
        return '<div class="fg-item' + cl + '"' + head + '>' + lab + '<input type="number" step="any" inputmode="decimal" id="' + id + '" value="' + _esc(d == null ? '' : d) + '"' + (o.ph ? ' placeholder="' + _esc(o.ph) + '"' : '') + (o.entry ? ' data-wts-entry="' + o.entry + '"' : '') + (o.inc ? ' data-inc="' + o.inc + '"' : '') + '></div>';
    }
    // The report prints a moved field under its old heading, in the old order (table written by ui-check.js --write-order from release 6.4)
    (G.WTS_rpOrder = G.WTS_rpOrder || {}).welldyn = [{ title: 'Scenario', ids: ['wd_preset', 'wd_start', 'wd_static', 'wd_liquid', 'wd_level', 'wd_dur', 'wd_cells', 'wd_closure', 'wd_temp', 'wd_fallback', 'wd_belfroid', 'wd_backflow'] }];      // then the reservoir and the events, as they stand on the page
    var CSS = '<style>' + [
        '#wd_root{outline:none}#wd_root [hidden]{display:none}',
        '#wd_root .wd-play{font-size:12px}#wd_root .wd-play.is-ring{outline:2px solid var(--accent);outline-offset:2px}#wd_root .wd-clock{font-size:13px;font-weight:600;font-variant-numeric:tabular-nums;padding:0 4px;min-width:52px;text-align:center}',
        '#wd_root .wd-go{height:32px;min-height:0;padding:0;border:0;background:none;font:inherit;font-size:12px;color:var(--text2);cursor:pointer;text-align:right}#wd_root .wd-go:hover{color:var(--accent)}#wd_root .wd-ok{color:var(--green)}#wd_root .wd-bad{color:var(--red)}',
        // strip: the scenario needs more room than a number
        '.main:not([data-w=s]) #wd_root .wd-strip{grid-template-columns:minmax(0,1.9fr);grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}#wd_root .wd-strip .is-locked>input{background:var(--bg2);color:var(--text2);border-style:dotted}#wd_root .wd-strip .is-locked>.wts-u{pointer-events:none;color:var(--text3)}',
        // tiles
        '#wd_root .wd-kpi{cursor:default;padding:4px 9px}#wd_root .wd-kpi>.kpi-l{font-size:11px;line-height:14px;font-weight:400;text-transform:none;letter-spacing:0;color:var(--text2)}#wd_root .wd-kpi>.kpi-v{font-size:14px;line-height:18px;font-weight:600;color:var(--text)}#wd_root .wd-kpi.is-bad>.kpi-v{color:var(--red)}#wd_root .wd-kpi.is-old>.kpi-v{color:var(--text2)}',
        '#wd_root .wd-kpi>.kpi-s{display:block;height:13px;font-size:11px;line-height:13px;font-style:normal;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.main:is([data-h=low],[data-h=min]) #wd_root .wd-kpi>.kpi-s{display:none}',
        // time line
        '#wd_root .wd-tl{display:flex;align-items:center;gap:6px;height:32px;margin:0 0 6px}#wd_root .wd-tl>.wts-b,#wd_root .wd-tl>.wts-m>.wts-b{height:28px}#wd_root .wd-look{flex:none;font-size:12.5px;font-weight:600;color:var(--yellow);font-variant-numeric:tabular-nums;white-space:nowrap}',
        '#wd_root .wd-say{flex:0 1 auto;max-width:46%;font-size:12.5px;color:var(--text2);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.main[data-w=s] #wd_root .wd-say{flex:1 1 100%;max-width:none;order:9;white-space:normal}#wd_root .wd-tlbox{position:relative;flex:1 1 0;min-width:0;height:24px}#wd_root .wd-strip-c{display:block;width:100%;height:24px;border-radius:5px}#wd_root .wd-scrub{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;opacity:0;cursor:pointer;touch-action:none;-webkit-appearance:none;appearance:none;background:none}#wd_root .wd-scrub::-webkit-slider-thumb{-webkit-appearance:none;width:4px;height:24px}#wd_root .wd-scrub::-moz-range-thumb{width:4px;height:24px;border:0}#wd_root .wd-scrub:focus-visible+canvas{outline:2px solid var(--focus);outline-offset:1px}#wd_root .wd-scrub:disabled{cursor:default}',
        '#wd_root .wd-mk{display:flex;gap:4px;align-items:center;margin:0 0 4px}#wd_root .wd-mk>.wts-row{flex:1 1 auto}#wd_root .wd-mk>.wts-b{height:32px}',
        // Live: wellbore and charts end at the lower edge of the page
        '#wd_root .wd-live{display:flex;gap:10px}#wd_root .wd-live>.card{margin:0;padding:8px 10px;display:flex;flex-direction:column;min-width:0;min-height:0}#wd_root .wd-wcard{flex:0 0 420px}#wd_root .wd-ccard{flex:1 1 0}#wd_root .wd-live.is-stack{flex-direction:column}#wd_root .wd-live.is-stack>.wd-wcard{flex:1 1 0}#wd_root .wd-live.is-stack>.wd-ccard{flex:1.4 1 0}.main[data-w=m] #wd_root .wd-live:not(.is-stack)>.wd-wcard{flex-basis:300px}',
        '#wd_root .wd-wh{display:flex;align-items:center;justify-content:space-between;gap:10px;height:28px;margin:0 0 6px;flex:none}#wd_root .wd-wh>.card-title{margin:0;padding:0;border:0;font-size:12.5px;text-transform:none;letter-spacing:0}#wd_root .wd-wh>.fg-item{display:flex;flex-direction:row;align-items:center;gap:8px;margin:0}#wd_root .wd-wh label{margin:0;font-size:12px;font-weight:500;color:var(--text2);text-transform:none;letter-spacing:0;white-space:nowrap}#wd_root .wd-wh select{width:auto;height:26px;padding:2px 7px;font-size:12.5px}',
        '#wd_root .wd-wbw{flex:1 1 0;min-height:0;display:flex;gap:8px;align-items:flex-start;overflow:hidden}#wd_root .wd-wbw canvas{display:block;flex:none;border-radius:6px}#wd_root .wd-wbw canvas:not([style]){width:0}#wd_root .wd-hover{flex:none;height:28px;margin-top:4px;font-size:11px;line-height:14px;color:var(--text2);overflow:hidden;font-variant-numeric:tabular-nums;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}.main:is([data-h=low],[data-h=min]) #wd_root .wd-hover{height:14px;-webkit-line-clamp:1}',
        '#wd_root .wd-ccard>.wts-row2{flex:none}#wd_root .wd-cbox{flex:1 1 0;min-height:0;overflow:hidden}#wd_root .wd-cw{margin:0;padding:0;border:0;background:none;border-radius:0}#wd_root .wd-cw canvas{width:100%;display:block;border-radius:6px}#wd_root .wd-cw+.wd-cw canvas{margin-top:0}#wd_root .wd-cw-rates canvas{margin-bottom:6px}#wd_root .wd-chartmsg{font-size:12px;color:var(--text2)}#wd_root .wd-chartmsg:empty{display:none}',
        '#wd_root .wd-liftlive{flex:none;max-height:46%;overflow:auto;margin-top:6px}#wd_root .wd-liftlive:empty{display:none}#wd_root .wd-liftlive .rrow{padding:2px 0;font-size:12px;max-width:none}#wd_root .wd-liftlive .dtable :is(td,th){padding:2px 6px;font-size:11.5px}#wd_root .wd-showh{display:none}',
        // Set-up: three columns of one-line fields
        '#wd_root .wd-scen{padding:0;border:0;background:none;margin:0}#wd_root .wd-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1fr);gap:0 10px;align-items:start}#wd_root .wd-box,#wd_root .wd-scen .wd-card{margin:0 0 8px;padding:8px 12px;border:1px solid var(--border);border-radius:8px;background:var(--bg2);min-width:0}#wd_root :is(.wd-bt,.wd-scen .card-title:not(.wts-vh)){margin:0 0 6px;padding:0;border:0;font-size:12.5px;line-height:17px;font-weight:600;color:var(--accent);text-transform:none;letter-spacing:0}',
        '#wd_root .wts-line{--wts-fw:138px;--wts-uw:46px}#wd_root .wts-line>.fg-item.is-sel{grid-template-columns:minmax(0,1fr) minmax(0,190px)}#wd_root .wts-line>.fg-item.is-sel>select{grid-column:2}#wd_root .wd-line-s{--wts-fw:84px}',
        '#wd_root .wts-line label[data-short]{font-size:0;line-height:0;display:block;overflow:visible}#wd_root .wts-line label[data-short]::before{content:attr(data-short) "\\00a0";font-size:12px;line-height:14px}#wd_root .wts-line .wd-chk{grid-template-columns:minmax(0,1fr)}#wd_root .wts-line .wd-chk>label{display:flex;align-items:center;gap:7px;cursor:pointer}#wd_root .wts-line .wd-chk>label[data-short]::before{order:2}#wd_root .wd-chk input{width:15px;height:15px;flex:none;margin:0}',
        '#wd_root .wd-tw{overflow:auto;max-width:100%}#wd_root .wd-evs{max-height:232px}#wd_root #wd_cases{max-height:160px}.main[data-w=l] #wd_root .wd-evs{max-height:128px}.main[data-w=l] #wd_root #wd_cases{max-height:92px}#wd_root .wd-tw .dtable{width:100%}#wd_root .wd-tw thead th{position:sticky;top:0;background:var(--bg2);z-index:1}#wd_root :is(.wd-tw,.wd-rg,.wd-liftc,.wd-liftlive) th{text-transform:none;letter-spacing:0}#wd_root .wd-tw :is(td,th){font-size:12px;padding:3px 6px}#wd_root .wd-et tr.ro td{color:var(--text2)}#wd_root .wd-nw{white-space:nowrap}#wd_root .wd-tw .wts-b{height:24px;padding:0 8px}#wd_root .wd-tw .wts-b--ic{width:24px;padding:0}#wd_root .wd-tw td.wd-none{font-size:0;line-height:0}#wd_root .wd-tw td.wd-none::before{line-height:16px;content:attr(data-short);font-size:12px;color:var(--text2)}',
        '#wd_root .wd-evadd{display:grid;grid-template-columns:minmax(0,.6fr) minmax(0,1fr) minmax(0,1.45fr) auto;gap:6px;align-items:end;margin:8px 0}#wd_root .wd-evadd label{font-size:11px;margin:0 0 2px;text-transform:none;letter-spacing:0;font-weight:500}#wd_root .wd-evadd :is(input,select){height:28px;padding:2px 7px;font-size:13px;width:100%}#wd_root .wd-evadd>.wts-b{height:28px}.main:is([data-w=s],[data-w=m]) #wd_root .wd-evadd{grid-template-columns:repeat(6,minmax(0,1fr))}.main:is([data-w=s],[data-w=m]) #wd_root .wd-evadd>:is(:nth-child(1),:nth-child(4)){grid-column:span 2}.main:is([data-w=s],[data-w=m]) #wd_root .wd-evadd>:is(:nth-child(2),:nth-child(3)){grid-column:span 4}',
        '#wd_root .wd-hint{font-size:12px;line-height:16px;color:var(--text2)}#wd_root .wd-need{color:var(--yellow)}#wd_root .wd-need:empty{display:none}#wd_root .wd-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#wd_root .wd-name{display:flex;gap:6px;margin:0 0 8px}#wd_root .wd-name .fg-item{flex:1 1 0;min-width:0;margin:0}#wd_root .wd-name input{height:28px;padding:2px 7px;font-size:13px}#wd_root .wd-name label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}#wd_root .wd-name>.wts-b{height:28px}',
        '#wd_root .wd-notesf{margin:0}#wd_root .wd-notesf label{font-size:0}#wd_root .wd-notesf label::before{content:attr(data-short);font-size:12.5px;font-weight:600;color:var(--accent);text-transform:none;letter-spacing:0}#wd_root .wd-notesf textarea{width:100%;min-height:58px;font-size:13px}#wd_root .wd-opts{margin:0 0 8px}',
        // Results: summary | checks and states | inputs and lift, under them the methods. The boxes stand in the page in the order the report prints them,
        // the grid of the page body gives them their places
        '#wd_root .wts-body{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:10px;align-items:start}#wd_root .wts-body>*{grid-column:1/-1;min-width:0}#wd_root .wd-res:not(.wts-pane-off),#wd_root .wd-res:not(.wts-pane-off) :is(.wd-rg,.wd-rgrid,.wd-rchk){display:contents}#wd_root .wd-rg .rbox{margin:0 0 8px;padding:8px 12px;min-width:0}#wd_root #wd_csvbox{order:1}#wd_root .wd-rg>.wts-pane-off{order:9;grid-column:1/-1}',
        '#wd_root #wd_rsum{order:2;grid-column:1;grid-row:2/5}#wd_root #wd_rverd{order:2;grid-column:2;grid-row:2}#wd_root #wd_rstates{order:2;grid-column:2;grid-row:3/5;max-height:236px;overflow:auto}#wd_root #wd_rinp{order:2;grid-column:3;grid-row:2/4}#wd_root .wd-liftc:not(.wts-pane-off){order:2;grid-column:3;grid-row:4;max-height:236px;overflow:auto}#wd_root #wd_rprov{order:3;grid-column:1/-1;grid-row:5;columns:3;column-gap:28px}#wd_root #wd_rprov>.rbox-title{column-span:all}#wd_root #wd_rprov>.wd-v{break-inside:avoid;margin:0;padding:2px 0}#wd_root .wd-res .wd-meth{order:4;grid-column:1/-1;grid-row:6}#wd_root #wd_csvbox{grid-row:1}',
        '#wd_root #wd_rstates .dtable{width:100%}#wd_root #wd_rstates :is(td,th){padding:3px 8px}#wd_root :is(.wd-rg,.wd-liftc) .rrow{padding:3px 0;font-size:12.5px;max-width:none}#wd_root :is(.wd-rg,.wd-liftc) .rrow .rl{flex:0 0 auto;max-width:46%}#wd_root .wd-rg .rrow .rv{text-align:right;min-width:0;overflow-wrap:anywhere}',
        '#wd_root #wd_cv_rwell{width:360px;height:480px}#wd_root #wd_cv_rtrend{width:640px;height:220px}.main[data-w=s] #wd_root #wd_cv_rwell{width:270px;height:360px}.main[data-w=s] #wd_root #wd_cv_rtrend{width:100%}',      // the two pictures of the report
        '#wd_root :is(.wd-rg,.wd-liftc,.wd-liftlive) .rrow .rv.wd-rvt{font-family:inherit;font-weight:400;color:var(--text);text-align:left;flex:1 1 0}#wd_root #wd_rinp .rl{flex:0 0 96px}#wd_root .wd-v{font-size:12.5px;line-height:17px;margin:3px 0}#wd_root .wd-v.ok{color:var(--green)}#wd_root .wd-v.warn{color:var(--yellow)}#wd_root .wd-v.fail{color:var(--red)}#wd_root .wd-v.info{color:var(--text2)}#wd_root .wd-long{display:block;font-size:0;line-height:0}#wd_root .wd-long::before{content:attr(data-short);display:block;font-size:12px;line-height:16px}#wd_root #wd_rprov>.rbox-title::after{content:", not checked against a published example";font-weight:500;color:var(--text2)}#wd_root .wd-liftc{padding:8px 12px;margin:0 0 8px}#wd_root .wd-liftc>.card-title{display:none}#wd_root .wd-liftc .rbox{margin:0;padding:0;border:0;background:none}',
        '#wd_root .wd-csv{padding:8px 12px;margin:0 0 8px;border:1px solid var(--accent);border-radius:8px;background:var(--bg2)}#wd_root .wd-csvcols{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:2px 12px;max-height:180px;overflow:auto;font-size:12px;margin:0 0 8px}#wd_root .wd-csvcols label{display:flex;gap:7px;align-items:center;min-height:24px;cursor:pointer}#wd_root .wd-csv .wts-line{--wts-n:4}',
        '#wd_root :is(canvas,.wd-go):focus-visible{outline:2px solid var(--focus);outline-offset:-2px}',
        // narrower page columns
        '.main[data-w=l] #wd_root .wd-cols .wts-line{--wts-fw:104px;--wts-uw:36px}.main[data-w=l] #wd_root .wd-evadd{grid-template-columns:46px 100px minmax(0,1fr) auto}.main[data-w=m] #wd_root .wd-cols .wts-line{--wts-fw:104px;--wts-uw:40px}.main[data-w=m] #wd_root .wd-cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.main[data-w=m] #wd_root .wd-cols>:last-child{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto 1fr;gap:0 10px;align-items:start}.main[data-w=m] #wd_root .wd-cols>:last-child>:first-child{grid-row:1/3}.main[data-w=l] #wd_root #wd_tabs>.wts-tab{padding:0 7px}.main:not([data-w=xl]) #wd_root .wd-go{display:none}.main[data-w=l] #wd_root .wd-wcard{flex-basis:372px}.main[data-w=m] #wd_root .wts-body{grid-template-columns:repeat(2,minmax(0,1fr))}.main[data-w=m] #wd_root #wd_rinp{grid-column:1/-1;grid-row:5}.main[data-w=m] #wd_root .wd-liftc:not(.wts-pane-off){grid-column:1/-1;grid-row:6;max-height:none}.main[data-w=m] #wd_root #wd_rprov{grid-row:7;columns:2}.main[data-w=m] #wd_root .wd-res .wd-meth{grid-row:8}.main[data-w=m] #wd_root .wd-csv .wts-line{--wts-n:2}',
        // phone: tiles three in a row (two on a very narrow one), wellbore or charts by a switch, one column
        '.main[data-w=s] #wd_root .wd-showh{display:block;margin:0 0 6px}.main[data-w=s] #wd_root .wd-live{display:block}.main[data-w=s] #wd_root .wd-live[data-show=well]>.wd-ccard,.main[data-w=s] #wd_root .wd-live[data-show=charts]>.wd-wcard{display:none}.main[data-w=s] #wd_root :is(.wd-wbw,.wd-cbox){flex:none;overflow:visible}.main:is([data-w=s],[data-w=m],[data-w=l]) #wd_root #wd_note,#wd_root #wd_note.is-low{display:none}.main[data-w=xl] #wd_root #wd_note:not([hidden]):not(.is-low)+.wd-go{display:none}.main:is([data-w=s],[data-w=m]) #wd_root .wd-kpis>:last-child{display:none}.main[data-w=m] #wd_root .wd-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.main[data-w=s] #wd_root .wd-tl{flex-wrap:wrap;height:auto}.main[data-w=s] #wd_root .wd-tlbox{flex:1 1 200px;order:-1}',
        '.main[data-w=s] #wd_root .wd-cols,.main[data-w=s] #wd_root .wd-cols>:last-child{display:block}.main[data-w=s] #wd_root .wts-body{grid-template-columns:minmax(0,1fr)}.main[data-w=s] #wd_root .wts-body :is(#wd_rsum,#wd_rverd,#wd_rstates,#wd_rinp,#wd_rprov,.wd-meth),.main[data-w=s] #wd_root .wts-body>.wd-liftc:not(.wts-pane-off){grid-column:1;grid-row:auto;max-height:none}.main[data-w=s] #wd_root #wd_rverd{order:1}.main[data-w=s] #wd_root #wd_rinp{order:4}.main[data-w=s] #wd_root .wd-res .wd-meth{order:5}.main[data-w=s] #wd_root #wd_rprov{columns:1}.main[data-w=s] #wd_root .wd-csv .wts-line{--wts-n:1}.main[data-w=s] #wd_root .wd-kpis{grid-template-columns:repeat(auto-fit,minmax(112px,1fr))}.main[data-w=s] #wd_root .wd-kpi{padding:4px 7px}.main[data-w=s] #wd_root .wd-liftlive{max-height:none}.main[data-w=s] #wd_root .wd-hover{display:none}',
        // a phone held sideways: the drawings come first and are seen whole, the tiles and the time line stand under them
        '.main[data-h=min]:not([data-w=s]) #wd_root #wd_pane_live:not(.wts-pane-off){display:flex;flex-direction:column}.main[data-h=min]:not([data-w=s]) #wd_root .wd-live{order:-1;margin-bottom:8px}',
        '@media (pointer:coarse){#wd_root :is(.wts-strip .fg-item,.wts-line>.fg-item)>:is(input,select),#wd_root :is(.wts-tabs--sub>.wts-tab,.wts-seg>button,.wts-tabs-n){height:36px}#wd_root .wts-tabs-n{min-width:36px}#wd_root .wts-fold-b{height:auto;padding:7px 12px}#wd_root .wts-fold-v{white-space:normal;line-height:16px}#wd_root .wd-tl{height:38px}#wd_root .wd-tl>.wts-b,#wd_root .wd-tl>.wts-m>.wts-b,#wd_root .wd-evadd>.wts-b,#wd_root .wd-name>.wts-b,#wd_root .wd-tw .wts-b{height:36px}#wd_root .wd-tw .wts-b--ic{width:36px}#wd_root :is(.wd-tlbox,.wd-scrub){height:36px}#wd_root .wd-strip-c{margin:6px 0}#wd_root .wd-wh{height:36px}#wd_root .wd-wh select,#wd_root .wd-evadd :is(input,select),#wd_root .wd-name input{height:36px;font-size:16px}#wd_root .wd-notesf textarea{font-size:16px}#wd_root .wd-chk input{width:20px;height:20px}#wd_root .wts-line .wd-chk,#wd_root .wd-csvcols label{min-height:36px}#wd_root .wd-csvcols input{width:20px;height:20px}#wd_root .wd-hover{display:none}#wd_root .wd-go{height:36px}}',
        '@media (prefers-reduced-motion:reduce){#wd_root *{transition:none;animation:none}}'
    ].join('') + '</style>';
    function _barHtml() {
        var sp = parseInt(_pref('speed'), 10); ST.speed = SPEEDS.indexOf(sp) !== -1 ? sp : DEF_SPEED;
        var menu = function (id, t, more, help) { return '<span class="wts-m"' + (more ? ' data-more="' + more + '"' : '') + '><button type="button" class="wts-b' + (id === 'wd_more' ? ' wts-more' : '') + '" id="' + id + '" data-help="' + help + '">' + t + '</button><div class="wts-p" data-help="' + help + '"></div></span>'; };
        return '<div class="wts-bar rp-skip" id="wd_toolbar" role="toolbar" aria-label="Simulation controls" data-help="live" data-rp-nosnap>' +
            '<button type="button" class="wts-b wts-b--ic wd-play" id="wd_play" aria-pressed="false" aria-keyshortcuts="Space">▶</button>' +
            '<span id="wd_speed" style="display:contents"></span>' +
            '<button type="button" class="wts-b" id="wd_step" data-more="" aria-keyshortcuts="." title="One step of the calculation (.)">Step</button>' +
            '<span class="wd-clock" id="wd_tread" title="Time of the run">0:00:00</span>' +
            '<button type="button" class="wts-b" id="wd_reset" data-more="">Reset</button><span class="wts-sp"></span>' +
            '<span class="is-soft" id="wd_note" hidden></span><button type="button" class="is-soft wd-go" id="wd_go_wellperf"><span id="wd_model"></span></button>' +
            menu('wd_take', 'Take from ▾', 'rare', 'reservoir') + menu('wd_send', 'Send to ▾', 'rare', 'results') + menu('wd_more', 'More ▾', '', 'live') +
            '<button type="button" class="wts-b" id="wd_shut" data-end="" aria-keyshortcuts="S">Shut in</button></div>';
    }
    function _stripHtml() {
        var M = ST.M;
        return '<div class="card wts-strip wd-strip" id="wd_strip" data-help="strip"><div class="card-title wts-vh">Scenario</div>' +
            _fg('wd_preset', 'Preset', { short: 'Scenario', options: PRESETS.map(function (p) { return [p[0], p[1], '', SH[p[0]]]; }), attr: ' data-own' }) +
            _fg('wd_bean', 'Bean (/64 in)', { short: 'Bean', def: M && _hasChoke(M) ? M.surface.choke.bean64 : '', inc: 2, cls: 'rp-skip' }) +
            _fg('wd_foam', 'Foamer concentration (ppm)', { short: 'Foamer', def: 0, inc: 100, cls: 'rp-skip', wid: 'wd_foam_w', attr: ' hidden' }) +
            _fg('wd_glq', 'Lift-gas rate (Mscf/d)', { short: 'Lift gas', def: 600, inc: 50, cls: 'rp-skip', wid: 'wd_lift_gl', attr: ' hidden' }) +
            _fg('wd_hz', 'ESP frequency (Hz)', { short: 'Pump', def: 60, inc: 1, cls: 'rp-skip', wid: 'wd_lift_esp', attr: ' hidden' }) +
            _fg('wd_psep', 'Separator pressure (psig)', { short: 'Sep P', def: M ? M.surface.psep_psig : 100, inc: 10, cls: 'rp-skip' }) +
            _fg('wd_dur', 'Duration', { short: 'Run for', unit: 'h', inc: 1, entry: 'time|h', attr: ' data-own' }) + '</div>';
    }
    function _csvHtml() {
        var RC = _REC(), keys = RC ? (typeof RC.channelKeys === 'function' ? RC.channelKeys() : RC.CHANNELS_FALLBACK) : [], saved = String(_pref('cols') || '').split(',').filter(Boolean);
        var def = ['t', 'thp', 'pwf', 'qo', 'qw', 'qg', 'bean', 'open', 'state', 'liq'];
        var on = function (k) { return saved.length ? saved.indexOf(k) !== -1 : def.indexOf(k) !== -1; };
        return '<div class="wd-csv rp-skip" id="wd_csvbox" data-wts-pane="results" hidden role="group" aria-label="CSV of the run"><h4 class="wd-bt">CSV of the run</h4>' +
            '<div class="wd-csvcols" id="wd_csvcols">' + keys.filter(function (k) { return k !== 't'; }).map(function (k) { var m = RC.channelMeta(k); return '<label><input type="checkbox" data-col="' + k + '"' + (on(k) ? ' checked' : '') + '> ' + _esc(m.label) + '</label>'; }).join('') + '</div>' +
            '<div class="fg wts-line">' + _fg('wd_csv_from', 'From', { unit: 'h', def: '', ph: 'start' }) + _fg('wd_csv_to', 'To', { unit: 'h', def: '', ph: 'end' }) + _fg('wd_csv_every', 'Every', { unit: 's', def: '', ph: 'all' }) +
            _fg('wd_csv_unit', 'Units', { options: [['page', 'Same as the page'], ['field', 'Field units'], ['metric', 'Metric']], def: 'page' }) + '</div>' +
            '<div class="wd-acts"><button type="button" class="wts-b" data-act="csvgo">Download CSV</button><button type="button" class="wts-b" data-act="csvall">All columns</button><button type="button" class="wts-b" data-act="csvclose">Close</button></div></div>';
    }
    function _bodyHtml() {
        var tab = _pref('tab'); if (tab && TABS.some(function (t) { return t[0] === tab; })) ST.tab = tab;
        var ly = _pref('layer'); if (ly && LAYERS.some(function (l) { return l[0] === ly; })) ST.layer = ly;
        var off = ' inert aria-hidden="true"';
        var fold = function (id, title, body, cls) { return '<section class="wts-fold' + (cls ? ' ' + cls : '') + '" id="' + id + '"><button type="button" class="wts-fold-b" data-rp-nosnap><span class="wts-fold-t">' + title + '</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' + body + '</div></section>'; };
        var live = '<div data-wts-pane="live" data-help="live" class="rp-skip" id="wd_pane_live"><div class="wts-ans wd-kpis rp-skip" id="wd_kpis" data-help="states"></div>' +
            '<div class="wd-tl rp-skip" id="wd_timeline"><span class="wd-look" id="wd_look" hidden></span>' +
            '<span class="wd-tlbox"><input type="range" class="wd-scrub" id="wd_scrub" min="0" max="1000" step="1" value="1000" aria-label="Timeline: scrub to a recorded moment" aria-keyshortcuts="ArrowLeft ArrowRight Home End"><canvas class="wd-strip-c" id="wd_cv_strip" aria-label="Well state along the run"></canvas></span><span class="wd-say" id="wd_say" hidden></span>' +
            '<button type="button" class="wts-b" id="wd_cont" hidden>Continue from here</button><button type="button" class="wts-b" id="wd_back" hidden>Back</button>' +
            '<span class="wts-m" id="wd_marksm" hidden><button type="button" class="wts-b" id="wd_marksb">Marks ▾</button><div class="wts-p"><div id="wd_marks"></div></div></span>' +
            '<button type="button" class="wts-b wts-b--ic" id="wd_mark" aria-pressed="false" aria-keyshortcuts="M">⚑</button></div>' +
            '<div class="wd-showh" id="wd_showh"></div>' +
            '<div class="wd-live" id="wd_live_g" data-show="well">' +
            '<div class="card wd-wcard" data-help="states"><div class="wd-wh"><div class="card-title">Wellbore</div>' + _fg('wd_layer', 'Colour by', { options: LAYERS, def: ST.layer }) + '</div>' +
                '<div class="wd-wbw" id="wd_wbw"><canvas id="wd_cv_well" tabindex="0" role="img" aria-label="Wellbore along the true trajectory: cells coloured by phase, the flow regime, liquid film, droplets and slugs moving at the local velocity"></canvas>' +
                '<canvas id="wd_cv_nav" tabindex="0" role="img" aria-label="Navigator: the whole well with the zoom window"></canvas></div><div class="wd-hover" id="wd_hover"></div></div>' +
            '<div class="card wd-ccard" data-help="charts"><div class="wts-row2"><div class="wts-tabs wts-tabs--sub" id="wd_tabs" aria-keyshortcuts="[ ]">' + TABS.map(function (t) { return '<button type="button" role="tab" class="wts-tab" id="wd_tab_' + t[0] + '" data-tab="' + t[0] + '" aria-controls="wd_cw_' + t[0] + '">' + _esc(t[1]) + '</button>'; }).join('') + '</div></div>' +
                '<div class="wd-chartmsg" id="wd_chartmsg"></div><div class="wd-cbox" id="wd_cbox">' +
                TABS.map(function (t) { return '<div class="wd-cw wd-cw-' + t[0] + ' chart-wrap" id="wd_cw_' + t[0] + '" data-wts-view="' + t[0] + '" role="tabpanel" aria-labelledby="wd_tab_' + t[0] + '"><canvas id="wd_cv_' + t[0] + '" tabindex="0" role="img" aria-label="' + _esc(t[1]) + ' chart"></canvas></div>'; }).join('') +
                '</div><div class="wd-liftlive" id="wd_liftlive" data-help="lift"></div></div></div></div>';
        var res = '<div id="wd_res" class="wd-res" data-wts-pane="results" data-help="results"><div class="wd-rg">' +
            '<div class="wd-rkpi wts-pane-off"' + off + ' id="wd_rkpi"></div>' +
            '<div class="wd-rgrid"><div class="rbox" id="wd_rinp"></div><div class="rbox" id="wd_rsum"></div></div>' +
            _card('Wellbore and run trend', '<div class="wd-rcv"><div class="chart-wrap"><canvas id="wd_cv_rwell" role="img" aria-label="Wellbore at the moment shown"></canvas></div>' +
                '<div class="chart-wrap"><canvas id="wd_cv_rtrend" role="img" aria-label="Run trend: rate and pressures against time"></canvas></div></div>', { cls: 'wts-pane-off', attr: off }) +
            '<div class="wd-rgrid"><div class="rbox" id="wd_rstates"></div><div class="wd-rchk"><div class="rbox" id="wd_rverd"></div><div class="rbox" id="wd_rprov"></div></div></div>' +
            fold('wd_f_meth', 'Method and limits', '<div class="wd-notes wd-hint" id="wd_notesbox"></div>', 'wd-meth') + '</div></div>';
        var L = function (t, unit) { return { short: t, unit: unit, ph: '—' }; };
        var scen = '<div class="card wd-card wd-scen" id="wd_scen" data-wts-pane="setup" data-help="setup"><div class="card-title wts-vh">Scenario</div>' +
            '<div class="wd-hint rp-skip" id="wd_scen_rp" style="display:none;margin:0 0 8px">A replay file is open. The fields below are your own scenario; the settings of the replay stand under Results, Inputs.</div>' +
            '<div class="wd-cols"><div>' +
                '<section class="wd-box" data-own data-help="setup"><h4 class="wd-bt">Start</h4><div class="fg wts-line">' +
                _fg('wd_start', 'Start', { short: 'Start with', options: [['steady', 'Steady flow (nodal point)', 'Steady flow'], ['static', 'Static well']] }) +
                _fg('wd_static', 'Static well', { short: 'The well is', options: [['liquid', 'Full of liquid'], ['gas', 'Gas-filled'], ['level', 'Liquid level']], wid: 'wd_static_w' }) +
                _fg('wd_liquid', 'Liquid', { options: [['water', 'Water (the model\'s)'], ['oil', 'Oil']], wid: 'wd_liq_w' }) +
                _fg('wd_level', 'Liquid top (MD)', { short: 'Liquid top, MD', unit: 'ft', wid: 'wd_level_w' }) + '</div></section>' +
                fold('wd_f_opt', 'Model options', '<div class="fg wts-line">' +
                _fg('wd_cells', 'Cells', { short: 'Grid cells along the well', unit: '20–200' }) +
                _fg('wd_closure', 'Closure', { short: 'Pressure-drop method', options: [['corr', 'Gradient correlation (default)', 'From Nodal Analysis'], ['driftflux', 'Drift flux everywhere']] }) +
                _fg('wd_temp', 'Temperature', { options: [['frozen', 'Frozen (default)', 'Stays as at the start'], ['relax', 'Relaxation (provisional)', 'Follows the flow (provisional)']] }) +
                _fg('wd_fallback', 'Liquid fallback (provisional)', { check: true, short: 'Liquid falls back when loading (provisional)' }) +
                _fg('wd_belfroid', 'Belfroid correction (provisional)', { check: true, short: 'Belfroid inclination correction (provisional)' }) +
                _fg('wd_backflow', 'Back-flow to the formation (provisional)', { check: true, short: 'Back-flow into the formation (provisional)' }) +
                _fg('wd_ramp', 'Frequency ramp', { short: 'Pump speed ramp', unit: 'Hz/s', def: 1, wid: 'wd_ramp_w', cls: 'rp-skip' }) + '</div>', 'wd-opts" data-own data-help="setup') + '</div>' +
            '<div><section class="wd-box" data-own data-help="reservoir" id="wd_resbox"><h4 class="wd-bt">Reservoir in time</h4><div class="fg wts-line">' +
                _fg('wd_resmode', 'Inflow in time', { short: 'Reservoir', options: [['ipr', 'Steady inflow (IPR, default)', 'Steady (IPR)'], ['transient', 'Transient radial (superposition)', 'Transient, radial']] }) +
                _fg('wd_prior', 'Prior history', { short: 'Before the start', options: [['auto', 'From the start', 'As it starts'], ['steady', 'Steady', 'Steady flow'], ['none', 'None', 'No flow'], ['shutin', 'Shut in']] }) +
                _fg('wd_prior_h', 'Prior time', { short: 'for', unit: 'h', entry: 'time|h' }) + '</div>' +
                '<div class="fg wts-line" id="wd_res_t" style="margin-top:3px">' + _fg('wd_k', 'Permeability k', L('Permeability k', 'md')) + _fg('wd_h', 'Net thickness h', L('Net thickness h', 'ft')) + _fg('wd_phi', 'Porosity φ', L('Porosity φ', 'fraction')) +
                _fg('wd_ct', 'Total compressibility c_t', L('Compressibility c_t', '1/psi')) + _fg('wd_mu', 'Viscosity μ', L('Viscosity μ', 'cp')) + _fg('wd_B', 'Formation volume factor B', L('Volume factor B', 'rb/STB')) +
                _fg('wd_rw', 'Wellbore radius r_w', L('Wellbore radius r_w', 'ft')) + _fg('wd_re', 'Drainage radius r_e', L('Drainage radius r_e', 'ft')) + _fg('wd_S', 'Skin S', { short: 'Skin S', ph: '—' }) +
                '</div><div class="wd-hint wd-need rp-skip" id="wd_res_miss"></div></section></div>' +
            '<div><section class="wd-box" data-help="events"><h4 class="wd-bt">Events</h4><div class="wd-tw wd-evs"><table class="dtable wd-et"><thead><tr><th>Time</th><th>Event</th><th>Source</th><th></th></tr></thead><tbody id="wd_evbody"></tbody></table></div>' +
                '<div class="wd-evadd rp-skip">' + _fg('wd_ev_t', 'At', { unit: 'h', def: '' }) + _fg('wd_ev_type', 'Event', { options: EV_TYPES, def: 'bean' }) + _fg('wd_ev_v', 'Value', { def: '' }) + '<button type="button" class="wts-b" data-act="evadd">Add</button></div>' +
                fold('wd_f_cyc', 'Intermittent programme…', '<div class="fg wts-line">' +
                    _fg('wd_cyc_mode', 'Trigger', { options: [['timer', 'Timer (open / shut times)', 'By time'], ['pressure', 'Pressure (open at / shut below)', 'By pressure']], def: 'timer' }) +
                    _fg('wd_cyc_open', 'Open for', { unit: 'h', def: 2, wid: 'wd_cy_a' }) + _fg('wd_cyc_shut', 'Shut for', { unit: 'h', def: 2, wid: 'wd_cy_b' }) + _fg('wd_cyc_n', 'Cycles', { def: 3 }) +
                    _fg('wd_cyc_pon', 'Open when THP (CHP) reaches', { unit: 'psig', def: '', wid: 'wd_cy_c' }) + _fg('wd_cyc_poff', 'Shut when THP falls below', { unit: 'psig', def: '', wid: 'wd_cy_d' }) +
                    _fg('wd_cyc_qoff', 'or the gas rate below', { unit: 'Mscf/d', def: '', wid: 'wd_cy_e' }) + _fg('wd_cyc_minon', 'Minimum open', { unit: 'h', def: 0.5, wid: 'wd_cy_f' }) + _fg('wd_cyc_minoff', 'Minimum shut', { unit: 'h', def: 0.5, wid: 'wd_cy_g' }) +
                    '</div><div class="wd-hint" style="margin-top:6px">Provisional controller. It begins at the present moment of the run.</div><div class="wd-acts"><button type="button" class="wts-b" data-act="cycgo">Start the cycle now</button><button type="button" class="wts-b" data-act="cycoff">Stop the cycle</button></div>', 'rp-skip" data-help="lift') + '</section>' +
                '<div class="card wd-card" id="wd_casecard" data-help="cases"><div class="card-title">Cases</div><div class="wd-name rp-skip"><div class="fg-item"><label for="wd_case_name">Case name</label><input type="text" id="wd_case_name" maxlength="60" placeholder="Name, e.g. Bean-up to 32/64"></div>' +
                '<button type="button" class="wts-b" data-act="casesave">Save case</button></div><div id="wd_cases" class="rp-skip wd-tw wd-evs"></div></div>' +
                '<section class="wd-box" data-help="results"><div class="fg-item wd-notesf"><label for="wd_notes" data-short="Engineer notes">Engineer notes (printed in the Notes)</label><textarea id="wd_notes" rows="2" placeholder="Assumptions, data sources, decisions…"></textarea></div></section>' + '</div></div></div>';
        var liftc = _card('Lift and intermittent production', '<div class="rbox" id="wd_liftstat"></div>', { id: 'wd_liftcard', cls: 'wd-liftc', attr: ' data-wts-pane="results" data-help="lift"' });
        // the Set buttons of before: nothing to press, kept closed for the tests and for old links to them; each sends what waits in the strip
        var kept = '<div class="wts-pane-off rp-skip" id="wd_park"' + off + '>' + ['wd_bean_go', 'wd_psep_go', 'wd_foam_on', 'wd_lift_go', 'wd_esp_go'].map(function (id) { return '<button type="button" tabindex="-1" id="' + id + '" data-act="send">Set</button>'; }).join('') + '</div>';
        return '<div id="wd_root" tabindex="-1" data-help="live"><div class="wts-top">' + _barHtml() + _stripHtml() + '</div><div class="wts-body">' + live + _csvHtml() + res + scen + liftc + '</div>' + kept +
            '<input type="file" id="wd_file" accept=".wdrun,.json,application/json" style="display:none" aria-label="Open a replay file"><div class="wts-vh rp-skip" id="wd_live" aria-live="polite"></div></div>';
    }

    // ── events on #wd_root ───────────────────────────────────────────────────
    function _onSettings() {
        _syncScenario();
        var h = _optsKey();
        if (h !== ST.optsHash) {
            if (_hasData() || ST.run) ST.settingsStale = !ST.run;      // a replay is not made with these settings
            else _build('settings');
        } else ST.settingsStale = false;                 // set back to what the run has
        ST.endT = Math.max(ST.sim ? ST.sim.state.t : 0, _settings().duration_s);
        _renderAll(); _publish();
    }
    // the button that was pressed has gone: the keys go on from Play
    function _focusBar() { var p = _byId('wd_play'); if (p && p.focus) p.focus({ preventScroll: true }); }
    // ▶ and Step run what the strip shows: what still waits there is set first (a scenario picked and not yet entered would else play the one before).
    // While a run plays, a number goes on waiting for Enter
    function _takeWaiting() { if (ST.playing || !ST.strip || !ST.strip.waiting().length) return true; var A = ST.ask; ST.badSet = false; ST.strip.send(); return (!ST.ask || ST.ask === A) && !ST.badSet; }
    // the run goes on: a question whether to throw it away is answered by that
    function _keepOn() { if (ST.ask && ST.ask.kind === 'preset') { ST.ask = null; _syncStrip(); _banner(); } }
    function _onClick(e) {
            var t = e.target, b = t && t.closest ? t.closest('button,[data-act]') : null;
            if (!b) return;
            var id = b.id, act = b.getAttribute('data-act');
            if (b.getAttribute('data-tab')) _tabHelp();
            if (id === 'wd_play') { if (ST.playing) _pause('user'); else if (_takeWaiting()) _play(); return; }
            if (id === 'wd_step') { if (_takeWaiting()) _stepOnce(); return; }
            if (id === 'wd_shut') { _shutToggle(); return; }
            if (id === 'wd_mark') { _mark(); return; }
            if (id === 'wd_cont') { _cont(b); if (b.hidden) _focusBar(); return; }
            if (id === 'wd_back') { ST.scrubT = null; _renderAll(); _focusBar(); return; }
            if (id === 'wd_reset') { _restart('reset'); return; }
            if (id === 'wd_go_wellperf') { _nav('wellperf'); return; }
            var mk = function () { return (ST.rec ? ST.rec.marks() : []).filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; }, m;
            switch (act) {
                case 'send': if (ST.strip) ST.strip.send(); break;
                case 'askyes': _answer(true); _focusBar(); break;
                case 'askno': _answer(false); _focusBar(); break;
                case 'hush': ST.loud = false; ST.note = ''; if (!ST.run) ST.runNote = null; _renderNote(); break;
                case 'static': _setCtl('wd_start', 'static'); _onSettings(); break;
                case 'gowp': _nav('wellperf'); break;
                case 'rebuild': _restart('rebuild'); break;
                case 'rerun': _rerun(); break;
                case 'closerun': var had = _worth(); _keep(); ST.runNote = null; _build('closerun'); _renderAll(); _publish(); _done('Replay closed', had); break;
                case 'csvclose': _csvShow(false); break;
                case 'csvall': Array.prototype.forEach.call(document.querySelectorAll('#wd_csvcols input[data-col]'), function (c) { c.checked = true; }); break;
                case 'csvgo': _csv(); break;
                case 'gomark': m = mk(); if (m) _scrub(m.t0); break;
                case 'csvmark': m = mk(); if (m) _csv({ from: m.t0, to: m.t1 }); break;
                case 'unmark': m = mk(); if (ST.rec && m) { ST.rec.unmark(m.id); _renderTimeline(); _renderChart(); _done(m.label + ' removed'); } break;
                case 'evadd': _evAdd(); break;
                case 'cycgo': _cycleApply(false); break;
                case 'cycoff': _cycleApply(true); break;
                case 'evdel': _evDel(+b.getAttribute('data-i')); break;
                case 'casesave': _caseSave(); break;
                case 'caseload': _caseLoad(b.getAttribute('data-id')); break;
                case 'casedel': _caseRemove(b.getAttribute('data-id'), b); break;
                default: break;
            }
    }
    // the run starts again from 0:00:00; the one that stood here comes back with Undo
    function _restart(why) { var had = _hasData() || !!ST.run, t = _span()[1]; if (had) _keep(); ST.note = ''; ST.loud = false; _build(why); _renderAll(); _publish(); if (had) _done('Run of ' + _hms(t) + ' taken off the page', true); }
    function _evDel(i) {
        var e = ST.events[i], key = ST.presetKey, ed = ST.evEdited, run = _hasData(); if (!e) return;
        ST.events.splice(i, 1); _evMark(); if (!run) _build('events'); else _checkOld();
        _renderAll(); _publish();
        var U = _UI(); if (U && U.done) U.done(_evLabel(e) + ' at ' + _hms(e.t) + ' taken out' + (run && ST.settingsStale ? '. The run on the page still has it' : ''), { undo: function () { ST.events.push(e); ST.events.sort(function (a, b) { return a.t - b.t; }); ST.presetKey = key; ST.evEdited = ed; if (!_hasData()) _build('events'); else _checkOld(); _renderAll(); _publish(); } });
    }
    // what a field of Set-up takes, in Field units: name, lowest, highest, unit, category. An empty field means "not known" where that is allowed
    var TAKES = { wd_level: ['The liquid top', 0, 40000, 'ft', 'length'], wd_cells: ['The number of grid cells', 20, 200, ''], wd_prior_h: ['The time before the start', 0.01, 1e6, 'h'], wd_k: ['Permeability', 1e-6, 1e6, 'md', '', 1], wd_h: ['Net thickness', 0.1, 10000, 'ft', 'length', 1], wd_phi: ['Porosity', 0.001, 0.8, '', '', 1],
        wd_ct: ['Compressibility', 1e-8, 0.1, '1/psi', 'compressibility', 1], wd_mu: ['Viscosity', 0.001, 1e5, 'cp', '', 1], wd_B: ['The volume factor', 0.0001, 100, 'rb/STB', '', 1], wd_rw: ['The wellbore radius', 0.01, 10, 'ft', 'length', 1], wd_re: ['The drainage radius', 1, 1e6, 'ft', 'length', 1], wd_S: ['Skin', -10, 1000, '', '', 1],
        wd_ramp: ['The ramp', 0.01, 100, 'Hz/s'], wd_cyc_open: ['The open time', 0.01, 10000, 'h'], wd_cyc_shut: ['The shut time', 0.01, 10000, 'h'], wd_cyc_n: ['The number of cycles', 1, 1000, '', '', 1], wd_cyc_pon: ['The opening pressure', 0, 30000, 'psig', 'pressureG', 1], wd_cyc_poff: ['The shut-in pressure', 0, 30000, 'psig', 'pressureG', 1],
        wd_cyc_qoff: ['The gas rate', 0, 1e6, 'Mscf/d', 'gasRateSmall', 1], wd_cyc_minon: ['The minimum open time', 0, 10000, 'h', '', 1], wd_cyc_minoff: ['The minimum shut time', 0, 10000, 'h', '', 1] };
    // Set-up takes a value as the strip does: the first press marks the number, Esc brings back the one from before, one that cannot be meant is refused in words
    function _fields(pane) {
        var U = _U(), K = _UI(), was = null, txt = function (e) { return U && U.displayValue ? U.displayValue(e) : e.value; }, isNum = function (e) { return e && e.tagName === 'INPUT' && e.type === 'number'; };
        if (!pane || !K) return; if (K.markOnPress) K.markOnPress(pane);
        var keep = function (e) { was = isNum(e.target) ? { el: e.target, v: txt(e.target), memo: e.target.__wts_memo } : null; };
        pane.addEventListener('focusin', keep);
        pane.addEventListener('keydown', function (e) {
            var t = e.target; if (e.key !== 'Escape' || !was || was.el !== t || txt(t) === was.v) return; e.preventDefault(); e.stopPropagation();
            if (U && U.entryBack) U.entryBack(t, true, was); else t.value = was.v; if (t.select) t.select();
        });
        pane.addEventListener('change', function (e) {
            var t = e.target, T = isNum(t) && TAKES[t.id]; if (!T) return; if (!(e.isTrusted || (e.detail && e.detail.user))) { if (was && was.el === t) keep(e); return; }      // a value the page writes itself (an example, a project) is not judged
            var s = String(txt(t)).trim(), v = _canon(function () { return _numv(t.id); });
            if (s === '' && T[5] && !(t.validity && t.validity.badInput) || _fin(v) && v >= T[1] * (1 - 1e-9) - 1e-12 && v <= T[2] * (1 + 1e-9)) { keep(e); return; }
            e.stopPropagation(); if (K.refuse) K.refuse(t, T[0] + ' goes from ' + _span2(T) + '.'); keep(e);
        }, true);
    }
    function _span2(T) { var f = function (x) { return Math.abs(x) < 0.001 && x ? String(x) : _fmt(_dv(x, T[4]), Math.abs(x) < 1 ? 4 : 2); }; return f(T[1]) + ' to ' + f(T[2]) + (T[3] ? ' ' + _lab(T[4], T[3]) : ''); }
    function _bind() {
        var root = _byId('wd_root'); if (!root) return;
        root.addEventListener('click', _onClick);
        root.addEventListener('change', function (e) {
            var t = e.target, id = t && t.id; if (!id) return;
            if (t.closest && t.closest('.wts-strip')) return;      // the strip has said it already (_onSet)
            if (id === 'wd_layer') { ST.layer = t.value; _pref('layer', t.value); if (ST.wb && ST.wb.setLayer) ST.wb.setLayer(t.value); _drawLive(0); return; }
            if (id === 'wd_file') {
                var fl = t.files && t.files[0]; if (!fl) return;
                try { var rd = new FileReader(); rd.onload = function () { _load(String(rd.result || '')); }; rd.readAsText(fl); } catch (er) { /* no FileReader */ }
                t.value = ''; return;
            }
            if (/^wd_(k|h|phi|ct|mu|B|rw|re|S)$/.test(id)) _resWrite('user');
            if (id === 'wd_cyc_mode') { _syncScenario(); return; }
            if (id === 'wd_ev_type') { _evUnit(); return; }
            if (id in DEFS) _onSettings();
        });
        root.addEventListener('input', function (e) {
            var t = e.target; if (!t || t.id !== 'wd_scrub') return;
            var sp = _span(); _scrub(sp[0] + (sp[1] - sp[0]) * (+t.value) / 1000);
        });
        // a finger drags anywhere on the time line (some phones move a slider only by its knob)
        var sl = _byId('wd_scrub'), at = function (e) { var b = sl.getBoundingClientRect(), sp = _span(), f = Math.max(0, Math.min(1, ((e.clientX || 0) - b.left - 2) / Math.max(1, b.width - 4))); _scrub(sp[0] + (sp[1] - sp[0]) * f); }, down = false;
        if (sl) {
            sl.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'touch' || sl.disabled) return; down = true; if (sl.setPointerCapture) try { sl.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } at(e); });
            sl.addEventListener('pointermove', function (e) { if (down) at(e); });
            ['pointerup', 'pointercancel'].forEach(function (n) { sl.addEventListener(n, function () { down = false; }); });
        }
        // a locked cell (no choke, or another moment is looked at) keeps its value whatever is pressed in it
        root.addEventListener('keydown', function (e) { var t = e.target; if (t && t.readOnly && /^(ArrowUp|ArrowDown|Enter)$/.test(e.key) && t.closest && t.closest('.wts-strip')) { e.preventDefault(); e.stopPropagation(); } }, true);
        root.addEventListener('keydown', function (e) {
            var t = e.target, tag = t && t.tagName ? String(t.tagName).toUpperCase() : '';
            if (e.key === 'Enter' && !e.defaultPrevented && (t.id === 'wd_ev_t' || t.id === 'wd_ev_v' || t.id === 'wd_case_name')) { e.preventDefault(); if (t.id === 'wd_case_name') _caseSave(); else _evAdd(); return; }      // Enter in the last field does what the button beside it does
            if (tag === 'INPUT' && t.type !== 'range' || tag === 'SELECT' || tag === 'TEXTAREA') return;
            // the shortcuts act with the focus on the page itself, a drawing, the time line or a button of the bar; tabs, switches and buttons keep their own keys
            var role = t && t.getAttribute ? t.getAttribute('role') : null, tool = tag === 'BUTTON' && t.closest && t.closest('#wd_toolbar,#wd_timeline') && !/^(tab|radio|menuitem)/.test(role || '');
            if (t !== root && tag !== 'CANVAS' && !tool && !(tag === 'INPUT' && t.type === 'range')) return;
            if (tool && (!/^[.sSmM+=\-[\]]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey)) return;
            if (tag === 'CANVAS' && (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'Enter' || e.key === 'Escape' || e.key === '0' || ((e.key === '+' || e.key === '-') && t.id === 'wd_cv_well'))) return;   // the wellbore's own keys
            var k = e.key, sp = _span(), w = sp[1] - sp[0], cur = _curT(), done = true;
            if (k === ' ' || k === 'Spacebar') { if (tag === 'BUTTON') return; if (ST.playing) _pause('user'); else if (_takeWaiting()) _play(); }
            else if (k === '.') { if (_takeWaiting()) _stepOnce(); }
            else if (k === 'ArrowLeft' || k === 'ArrowRight') { if (tag === 'INPUT' && t.type === 'range') return; _scrub(cur + (k === 'ArrowLeft' ? -1 : 1) * w * (e.shiftKey ? 0.1 : 0.01)); }
            else if (k === 'Home') _scrub(sp[0]);
            else if (k === 'End') { ST.scrubT = null; _renderAll(); }
            else if (k === '+' || k === '=') _speedStep(1);
            else if (k === '-') _speedStep(-1);
            else if (k === 's' || k === 'S') _shutToggle();
            else if (k === 'm' || k === 'M') _mark();
            else if (k === '[' || k === ']') { var i = TABS.map(function (x) { return x[0]; }).indexOf(ST.tab); _setTab(TABS[(i + (k === ']' ? 1 : TABS.length - 1)) % TABS.length][0]); }
            else done = false;
            if (done && e.preventDefault) e.preventDefault();
        });
    }
    function _nav(route) {
        if (typeof G.WTS_nav === 'function') { G.WTS_nav(route); return true; }
        var b = (typeof document !== 'undefined') ? document.querySelector('#sidebar .nav-btn[data-p="' + route + '"]') : null;
        if (b && b.click) { b.click(); return true; }
        if (G.__WTS_TEST__ && typeof G.__WTS_TEST__.nav === 'function') { G.__WTS_TEST__.nav(route); return true; }
        return false;
    }

    // ── page entry points ────────────────────────────────────────────────────
    function render(body) {
        _pause('reset'); _cancel();
        ST.evRestored = null;
        ST.M = _read();
        ST.box = null; ST.bannerEl = null; ST.ask = null; ST.wasOld = false;
        body.innerHTML = CSS + _bodyHtml();
        var U = _U(), K = _UI(), P = G.WTS_panes, root = _byId('wd_root');
        if (U && U.tagInput) [['wd_psep', 'pressureG'], ['wd_ct', 'compressibility'], ['wd_level', 'length'], ['wd_h', 'length'], ['wd_rw', 'length'], ['wd_re', 'length'], ['wd_glq', 'gasRateSmall'], ['wd_cyc_pon', 'pressureG'], ['wd_cyc_poff', 'pressureG'], ['wd_cyc_qoff', 'gasRateSmall']].forEach(function (x) { if (_byId(x[0])) U.tagInput(x[0], x[1]); });
        ['wd_glq', 'wd_cyc_qoff'].forEach(function (id) { var e = _byId(id); if (e) e.setAttribute('data-wts-word', 'Mscf/d'); });      // one word for one unit on this page
        if (U && U.unitButtons) U.unitButtons(root);
        ST.wb = null; ST.nav = null; ST.rwb = null; ST.panes = null; ST.charts = null; ST.strip = null; ST.seg = null; ST.show = null;
        if (K && K.seg) {
            ST.seg = K.seg(_byId('wd_speed'), { label: 'Speed', short: true, value: String(ST.speed), items: SPEEDS.map(function (x) { return { id: String(x), label: '×' + x, title: x === 1 ? 'Real time' : x + ' times real time (+ and −)' }; }), onPick: function (v) { _setSpeed(v); } });
            ST.show = K.seg(_byId('wd_showh'), { label: 'Show', small: true, value: 'well', items: [{ id: 'well', label: 'Wellbore' }, { id: 'charts', label: 'Charts' }], onPick: function (v) { _byId('wd_live_g').setAttribute('data-show', v); _refit(); } });
            var menu = function (id, rows) { var b = _byId(id); K.menu(b, b.nextElementSibling, { rows: rows }); };
            menu('wd_take', function () { return G.WTS_takeFrom ? G.WTS_takeFrom.menu('welldyn') : []; }); menu('wd_send', function () { return _menuRows('send'); }); menu('wd_more', function () { return _menuRows('more'); });
            K.menu(_byId('wd_marksb'), _byId('wd_marks').parentNode, { group: true });
            K.fold(_byId('wd_f_meth'), { key: 'wd_method', sum: function () { return 'What the model does and does not do'; } });
            K.fold(_byId('wd_f_cyc'), { key: 'wd_cycle', sum: function () { return ''; } });
            K.fold(_byId('wd_f_opt'), { key: 'wd_options', sum: function () { return [_fmt(_numv('wd_cells'), 0) + ' cells', _val('wd_closure') === 'driftflux' ? 'drift flux everywhere' : 'pressure drop from Nodal Analysis', _val('wd_temp') === 'relax' ? 'temperature follows the flow' : 'temperature stays', _val('wd_fallback') ? 'liquid falls back' : '', _val('wd_belfroid') ? 'Belfroid' : '', _val('wd_backflow') ? 'back-flow' : 'no back-flow'].filter(Boolean).join(' · '); } });
            ST.strip = K.strip(_byId('wd_strip'), { together: true, keys: ['wd_preset', 'wd_bean', 'wd_psep'], derive: _derive, onSet: _onSet, after: function () { return _byId('wd_play'); } });
            _fields(_byId('wd_scen'));
        }
        _bind();
        if (P) {
            var T = function (id, label, title) { return { id: id, label: label, title: title, help: id }; };
            ST.charts = P(root, { key: 'wd_charts', sub: true, attr: 'data-wts-view', remember: false, start: ST.tab, label: 'Charts', tabs: TABS.map(function (t) { return { id: t[0], label: t[1], help: 'charts', el: _byId('wd_tab_' + t[0]) }; }), onOpen: function (id, was) { if (was) _tabHelp(); _onTab(id); } });
            ST.panes = P(root, { key: 'welldyn', host: _byId('wd_toolbar'), panel: root.querySelector('.wts-body'), label: 'Well Dynamics views', start: 'live', onOpen: function (id) { if (id === 'live') _refit(); },
                tabs: [T('live', 'Live', 'The well in time: wellbore, rates and pressures'), T('setup', 'Set-up', 'Start, reservoir, events, cases'), T('results', 'Results', 'Summary, checks and states of the run')] });
            _tabHelp('live');
        }
        if (K && K.layout) K.layout();
        // the host restores the autosaved scenario values silently and then calls hooks.after → one calcWellDyn() per open
    }
    function calcWellDyn() {
        calcs++;
        if (!_byId('wd_root')) return;
        var M = _read(), h = _modelHash(M);
        _syncScenario(); ST.evSys = _metric() ? 'metric' : 'imperial'; _evUnit();
        if (ST.run) { _fit(); if (!ST.wb) _mountViews(); _renderAll(); _publish(); return; }
        var oh = _optsKey();
        if (!ST.sim || h !== ST.mHash || oh !== ST.optsHash) {
            if (ST.sim && _hasData() && h !== ST.mHash) ST.modelStale = true;
            else if (ST.sim && _hasData() && oh !== ST.optsHash) ST.settingsStale = true;
            else _build('calc');
        } else { ST.modelStale = false; ST.settingsStale = false; }
        if (!ST.sim) ST.M = M;
        _fit();
        if (!ST.wb) _mountViews();
        _renderAll();
        _publish();
    }
    G.renderWellDyn = function (body) { return render(body); };
    G.calcWellDyn = function () { return calcWellDyn(); };

    if (typeof document !== 'undefined' && document.addEventListener) {
        var gone = function () {
            _forget(); if (!ST.sim && !ST.run) return;
            ST.ask = null; _dispose(); ST.run = null; ST.runNote = null; ST.viewSim = null; ST.mHash = null; ST.optsHash = null; ST.events = _storedEvents();
            ST.note = 'The well changed: the previous run was discarded.'; ST.loud = false;
        };
        document.addEventListener('wts:well-changed', gone);
        document.addEventListener('wts:project-loaded', gone);
        document.addEventListener('wts:wellperf-model-changed', function (e) {
            var k = e && e.detail && e.detail.keys;
            if (Array.isArray(k) && k.length === 1 && k[0] === 'dyn') return;     // the page's own case save (R17)
            if (ST.loud && !ST.fail) { ST.note = ''; ST.loud = false; }      // it was said about the well before
            if (!_byId('wd_root')) { ST.mHash = null; return; }
            if (_hasData() || ST.playing) { ST.modelStale = true; _renderAll(); }
            else G.calcWellDyn();
        });
        document.addEventListener('wts:unit-system-changed', function () { if (_byId('wd_root')) { _evFlip(); _evUnit(); _mountViews(); _renderAll(); } });      // the drawings write their depths when they are made
        if (typeof G.addEventListener === 'function') G.addEventListener('resize', _refit);
        document.addEventListener('visibilitychange', function () { if (document.hidden && ST.playing) { _pause('hidden'); ST.note = 'Paused: the page was hidden.'; ST.loud = false; _renderNote(); } });
    }

    // ── registry and test hook ───────────────────────────────────────────────
    G.WTS_welldyn_page = {
        state: function () { return ST; },
        sim: function () { return ST.sim; },
        rec: function () { return ST.rec; },
        calcs: function () { return calcs; },
        play: _play, pause: function () { _pause('user'); }, frame: function (ts) { _cancel(); _frame(ts); }, step: _stepOnce,
        csv: function (o) { return _csv(o, false); }, toPrism: _toPrism, buData: _buData, runFile: function () { return _runFile(false); }, load: _load, rerun: _rerun,
        scenario: _preset, pick: _presetPick, answer: _answer, rows: _menuRows, undo: _undo, reset: _restart, fit: _refit, scrub: _scrub, cont: _cont, mark: _mark, shut: _shutToggle, speed: _setSpeed, build: function () { var r = _build('test'); _renderAll(); return r; },
        caseSave: _caseSave, caseLoad: _caseLoad, caseRemove: _caseRemove, cases: _cases, evAdd: _evAdd, importPrism: _importPrism,
        kpis: _kpis, summary: _summary, settings: _settings, tab: _setTab, verdicts: function () { return _verdicts(_summary()); }
    };
    if (G.WTS_header && G.WTS_header.items) G.WTS_header.items(KEY, { file: function () { return _menuRows('file'); }, export: function () { return _menuRows('export'); } });
    if (G.WTS_takeFrom && G.WTS_takeFrom.register) G.WTS_takeFrom.register({ id: 'welldyn_prism', label: 'PRiSM', hint: 'k, h, φ, c_t, μ, B, r_w, S', to: [KEY],
        ready: function () { var V = _prismVals(), n = V ? Object.keys(V.map).filter(function (k) { return _fin(V.map[k]); }).length : 0; return n ? { ok: true, when: _oldFit(V) ? 'the fit is old' : V.sample ? 'sample data' : '' } : { ok: false, why: 'No well values or fit there yet' }; },
        rows: _prismRows, done: function () { _resWrite('prism'); if (ST.panes) ST.panes.open('setup'); var K = G.WTS_panes, b = _byId('wd_resbox'); if (K && b) K.reveal(b); } });
    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    G.WTS_calcRegistry.welldyn = {
        key: KEY,
        title: TITLE,
        navTitle: 'Well Dynamics',
        sub: SUB,
        group: 'Production & Reservoir',
        icon: '&#8767;',
        badge: 'Production',
        bc: 'dc-b-green',
        desc: 'Play a Well Performance well in time: start-up, choke changes, shut-in and build-up, gas-well loading and unloading, foamer, intermittent production, gas-lift unloading and ESP start-up, with a recorder, replay files and cases.',
        ownStale: true,      // _syncOld says it when the run is older than the well or the settings; the list of the host is about the kept report
        hooks: { silent: true, after: function () { _eventsAfterRestore(); G.calcWellDyn(); },
            collect: function () { return { events: _clone(ST.events) || [], preset: { key: ST.presetKey || 'steady', edited: !!ST.evEdited } }; },
            restore: function (body, x) { ST.evRestored = x ? _cleanEvents(x.events) : null; ST.evNamed = x && _isObj(x.preset) ? { key: String(x.preset.key), edited: !!x.preset.edited } : null; } },
        render: function (body) { return G.renderWellDyn(body); }
    };
    if (Array.isArray(G.__WD_STUBS)) G.__WD_STUBS = G.__WD_STUBS.filter(function (s) { return !/^(renderWellDyn|calcWellDyn|WTS_welldyn_page|welldyn)\b/.test(String(s)); });
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var e = G.WTS_calcRegistry && G.WTS_calcRegistry.welldyn;
    if (!(e && e.key === 'welldyn' && typeof e.render === 'function' && e.hooks && e.hooks.silent === true) && typeof console !== 'undefined') console.error('[welldyn self-test] registry entry malformed');
})();
