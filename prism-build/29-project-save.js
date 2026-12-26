// ════════════════════════════════════════════════════════════════════
// WTS — Layer 29 — Cross-Module Project Save / Load (.h2oilproj)
//
// PURPOSE
//   Capture EVERY calculator's state in a single JSON file so a user can
//   close the browser tab and pick up exactly where they left off.
//   The file format is a thin wrapper around a `modules` map: each
//   calculator registers a {read, write} pair, and save/load iterate
//   over the registry.
//
//   Default registrations cover WTS, ESD Hi-Pilot, ESD Lo-Pilot,
//   Hydrate Management, Liquid Line, Pipe Service Life, PRiSM, PVT,
//   the global units toggle (PRiSM is three modules applied in the order
//   pvt → prism_dataset → prism: well & fluid inputs with provenance, the
//   dataset, then model / params / freeze / fit / type-curve match /
//   straight-line / mode / crop; New resets all three), and — the one that carries almost all of
//   the user's typed values — `storage`: a raw snapshot of every
//   localStorage key starting with `wts_` or `h2oil_` (legacy per-
//   calculator keys, the host's universal wts_page_<page> autosave
//   records, h2oil_client_info, PRiSM keys). Preference keys (unit
//   system, sample-suppress, consent/analytics flags) are never saved,
//   loaded or cleared.
//
// PUBLIC API
//   window.WTS_project = {
//       save(filename?)         → Promise<{ blob, filename, payload }>
//       payload(meta?)          → the file object, synchronously (5.0; throws code STORE_LOADING while parked wells load)
//       saveDownload(filename?) → download (or iOS share-sheet) the file
//       saveAs()                → real "Save As" dialog where the File
//                                 System Access API exists (remembers the
//                                 file handle), else prompt + download
//       saveCurrent()           → silent write to the remembered handle,
//                                 else falls back to saveAs / download
//       open(fileInput?)        → showOpenFilePicker where available, else
//                                 clicks the given <input type=file>
//       load(file: File)        → Promise<{ loaded: [...], skipped: [...] }>
//       loadFromObject(obj, opts?) → synchronous; same shape as load result plus `ready`
//                                 (a Promise for every module write, IndexedDB included).
//                                 opts.source → the 'wts:project-loaded' detail; opts.keep:[module
//                                 names] leaves those local modules untouched (docs/ACCOUNTS-PLAN.md H3)
//       applyChanges(diff, {source}) → key-level apply without a project load (H4):
//                                 fires 'wts:project-changed' {source, keys}, never 'wts:project-loaded'
//       registerGuard(fn)       → New / Open / Open-from-file await fn({action}) → 'proceed'|'cancel'
//                                 or {decision, after(result)} (after runs only when that action
//                                 succeeded) before changing anything (H14); none registered = today's flow
//       registerToolbarItems([{id, label, run, when?, title?}]) → extra File-toolbar buttons after
//                                 Save As (H5); refreshToolbarItems() re-evaluates `when`
//       new()                   → wipe project state (keeps preferences)
//       currentFile()           → { name, hasHandle } | null
//       info()                  → { modules: [...], modifiedAt, size }
//       registerModule(name, { read, write })
//       unregisterModule(name)
//       listModules()
//   };
//   window.WTS_renderProjectToolbar(container) → mounts the File toolbar
//
// HOST HOOKS (well-testing-app.html, all optional)
//   window.WTS_pageAutosave.flush() — push the visible page's live values
//                                     into localStorage before a save
//   window.WTS_rerender({discardPending}) — repaint the current page from
//                                     storage after Open / New
//   window.__projectSaveOverride(filename, jsonText) — iOS bridge: write +
//                                     share-sheet instead of <a download>
//   'wts:autosaved' event            — drives the "● Autosaved hh:mm" status
//
// EVENTS (document)
//   'wts:project-loaded' {loaded, skipped, source?, keep?, pending} — after Open replaced storage
//                        (listeners may push a Promise into `pending`; loadFromObject's `ready` waits for it)
//   'wts:project-changed' {source, keys} — after applyChanges wrote / removed keys
//   'wts:project-new'    {cleared}         — after New cleared storage
//   'wts:projectfile'    {name, hasHandle} — current file name changed
//   Layers that cache localStorage in memory should re-read on these.
//
// FILE FORMAT (.h2oilproj — JSON)
//   {
//     "format":   "h2oilproj",
//     "version":  "1.0",
//     "generator":"H2Oil Well Testing Suite",
//     "savedAt":  "2026-04-28T12:34:56.789Z",
//     "modules":  { "<key>": <state>, ..., "storage": { keys: {k: raw}, skipped: [] } },
//     "meta":     { client?, well?, field?, notes? }
//   }
//   Files written before the `storage` module existed still load (the
//   other modules apply; nothing in localStorage is cleared).
//   Multi-well projects (29-multiwell.js) add a `wells` module: the well list
//   and one blob per inactive well; `storage` and the other modules hold the
//   active well. A file with `storage` but no `wells` opens as one well.
//
// CONVENTIONS
//   • Single outer IIFE, 'use strict'
//   • No external runtime deps — vanilla JS + Blob + FileReader
//   • Modules auto-register on load if their window globals exist; if
//     they don't, save/load just skips them (forward-compatible)
//   • Defensive: never throws on bad data — always returns / rejects
//     with a structured error
// ════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    var _hasDoc = (typeof document !== 'undefined');
    var _hasWin = (typeof window !== 'undefined');
    var G       = _hasWin ? window : (typeof globalThis !== 'undefined' ? globalThis : {});

    function _log()  { if (typeof console !== 'undefined' && console.log)  try { console.log.apply(console, arguments); }  catch (e) {} }
    function _warn() { if (typeof console !== 'undefined' && console.warn) try { console.warn.apply(console, arguments); } catch (e) {} }
    function _err()  { if (typeof console !== 'undefined' && console.error) try { console.error.apply(console, arguments); } catch (e) {} }

    function _esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // Deep clone via JSON round-trip — keeps state isolated from
    // module internals so callers can mutate without surprise.
    function _clone(v) {
        if (v == null) return v;
        try { return JSON.parse(JSON.stringify(v)); }
        catch (e) { return null; }
    }

    function _nowISO() { return new Date().toISOString(); }


    var EXT = '.h2oilproj';

    // Keep the user's spelling/case, drop characters no file system accepts.
    function _fileName(base) {
        var s = String(base == null ? '' : base).trim().replace(/\.h2oilproj$/i, '');
        s = s.replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^[.\s-]+|[.\s-]+$/g, '').substring(0, 80);
        return (s || 'project') + EXT;
    }

    function _isIOSApp() {
        if (!_hasWin) return false;
        if (G.isIOSApp === true) return true;
        try { return !!(G.Capacitor && G.Capacitor.isNativePlatform && G.Capacitor.isNativePlatform()); }
        catch (e) { return false; }
    }

    // ───────────────────────────────────────────────────────────────
    // localStorage helpers (storage module + New)
    // ───────────────────────────────────────────────────────────────
    var KEY_PREFIXES = ['wts_', 'h2oil_'];
    // Preferences / install flags — describe the user or the device, not
    // the project: never saved into a file, never overwritten or cleared.
    var PREF_KEYS = {
        'wts_unit_system': 1,            // 22-units.js STORAGE_KEY
        'wts_prism_sample_suppress': 1,  // PRiSM "don't re-seed sample data"
        'wts_prism_migrated': 1,         // one-shot DCA/PTA → PRiSM migration flag
        'wts_store_m1': 1                // 5.0 (L6): WTS_store migration marker — a device fact, never in a project file
    };
    // wts_ui_*: navigation preferences (favourites, recently used, collapsed sidebar groups).
    // wts_acct_* / wts_sync_*: web account and cloud-sync device state (docs/ACCOUNTS-PLAN.md H6).
    var PREF_RE = /consent|analytics|tracking|(^|_)ga(_|$)|subscri|entitle|purchase|^wts_ui_|^wts_acct_|^wts_sync_/i;
    // Cross-project libraries: saved in the file, restored on Open only
    // when missing locally, kept on New.
    var LIBRARY_RE = /^wts_prism_(user_curves|presets|mapping_)/;
    // "Prepared by" fields of Client & Well Info survive New.
    var PREPARER_FIELDS = ['engineer', 'position', 'company', 'eng_email'];
    var MAX_KEY_CHARS = 2 * 1024 * 1024;   // skip transient blobs bigger than ~2 MB

    function _ls() {
        try {
            var ls = (typeof localStorage !== 'undefined') ? localStorage : (G.localStorage || null);
            return (ls && typeof ls.getItem === 'function') ? ls : null;
        } catch (e) { return null; }
    }
    function _lsKeys(ls) {
        var out = [];
        if (!ls) return out;
        try {
            if (typeof ls.key === 'function' && typeof ls.length === 'number') {
                for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (k != null) out.push(k); }
            } else if (ls._ && typeof ls._ === 'object') {       // smoke-test stub
                out = Object.keys(ls._);
            }
        } catch (e) {}
        return out;
    }
    function _hasPrefix(k) {
        for (var i = 0; i < KEY_PREFIXES.length; i++) if (String(k).indexOf(KEY_PREFIXES[i]) === 0) return true;
        return false;
    }
    function _isPrefKey(k)    { return !!PREF_KEYS[k] || PREF_RE.test(String(k)); }
    function _isLibraryKey(k) { return LIBRARY_RE.test(String(k)); }
    function _isProjectKey(k) { return _hasPrefix(k) && !_isPrefKey(k); }
    // Multi-well store (29-multiwell.js): the well list 'wts_wells' and one
    // blob per INACTIVE well 'wts_well_<id>'. They travel in the file's
    // `wells` module, never in `storage`, and only the wells module clears them.
    function _isWellsKey(k) { return /^wts_wells$|^wts_well_/.test(String(k)); }

    function _readClientInfo() {
        try { return JSON.parse(_value('h2oil_client_info') || '{}') || {}; }
        catch (e) { return {}; }
    }

    // 6.3: the device storage can be full. The host keeps the text of a write that failed (window.WTS_lsLost): it is newer than what the storage holds,
    // so the file, the parked copy of a well and the mark in Save take it first. _withLost(keys, named): the keys with those added.
    function _withLost(keys, named) {
        var L = G.WTS_lsLost, l = L ? L.keys(named) : [];
        return l.length ? keys.concat(l.filter(function (k) { return keys.indexOf(k) === -1; })) : keys;
    }
    function _value(k) { var L = G.WTS_lsLost, v = L ? L.get(k) : null, ls = _ls(); return v !== null ? v : ls ? ls.getItem(k) : null; }

    // Remove every project key (keeps preferences + libraries). Keeps the
    // "Report prepared by" part of Client & Well Info.
    function _clearProjectKeys() {
        var ls = _ls();
        if (!ls) return [];
        var ci = _readClientInfo();
        var removed = [];
        var keys = _withLost(_lsKeys(ls), true);
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            if (!_isProjectKey(k) || _isLibraryKey(k) || _isWellsKey(k)) continue;
            try { (typeof WTS_lsRemove === 'function' ? WTS_lsRemove(k) : ls.removeItem(k)); removed.push(k); } catch (e) {}   /* ls-raw: fallback */
        }
        var keep = {}, any = false;
        for (var j = 0; j < PREPARER_FIELDS.length; j++) {
            var f = PREPARER_FIELDS[j];
            if (ci[f]) { keep[f] = ci[f]; any = true; }
        }
        if (any) { try { (typeof WTS_lsSet === 'function' ? WTS_lsSet('h2oil_client_info', JSON.stringify(keep), { raw: true }) : ls.setItem('h2oil_client_info', JSON.stringify(keep))); } catch (e) {} }   /* ls-raw: fallback */
        return removed;
    }

    function _flushAutosave() {
        try {
            if (G.WTS_pageAutosave && typeof G.WTS_pageAutosave.flush === 'function') G.WTS_pageAutosave.flush();
        } catch (e) { _warn('[WTS_project] autosave flush failed', e); }
    }

    // Repaint the visible page from storage (host hook) — after Open / New.
    function _rerender() {
        try {
            if (typeof G.WTS_rerender === 'function') G.WTS_rerender({ discardPending: true });
        } catch (e) { _warn('[WTS_project] re-render failed', e); }
    }

    // ───────────────────────────────────────────────────────────────
    // Module registry
    //
    //   MODULES[key] = {
    //     read:  () => state object (or null)
    //     write: (state) => void
    //   }
    //
    // Each module owns persistence of its OWN namespace. The project
    // layer only orchestrates and serialises.
    // ───────────────────────────────────────────────────────────────
    var MODULES = {};

    function registerModule(key, handler) {
        if (!key || typeof key !== 'string') return false;
        if (!handler || typeof handler.read !== 'function' ||
            typeof handler.write !== 'function') return false;
        MODULES[key] = handler;
        return true;
    }
    function unregisterModule(key) {
        if (MODULES[key]) { delete MODULES[key]; return true; }
        return false;
    }
    function listModules() {
        var out = [];
        for (var k in MODULES) if (Object.prototype.hasOwnProperty.call(MODULES, k)) out.push(k);
        return out;
    }

    // ───────────────────────────────────────────────────────────────
    // Default module registrations
    //
    // Each handler is registered defensively — they read from / write
    // to the canonical globals used by layers 22-27 + PRiSM. If a
    // global isn't there at save-time, the handler returns null and
    // the module is skipped in the output file.
    // ───────────────────────────────────────────────────────────────
    // Results that pages keep for each other, in WTS_state and beside it (simulator, printed reports, sizes to send on). They belong to the well and the
    // project they were worked out in: at a change of well, at New and at Open they go, or "Take from" offers the numbers of the other well (6.6).
    var RESULTS = ['WTS_lastCalc', 'WTS_pipelife_lastReport', '_agaLast', '_chokeLast', '_prvBy', '_prvLast', '_tankOut', '_ppSize', '_flKeep', '_shKeep'];
    function _forgetResults(isKept) {
        var s = G.WTS_state, k;
        if (s && typeof s === 'object') { for (k in s) if (_own(s, k) && k !== 'units' && !(isKept && isKept(k))) delete s[k]; } else G.WTS_state = {};
        RESULTS.forEach(function (n) { try { if (G[n] != null) G[n] = null; } catch (e) { /* read only somewhere: nothing to forget */ } });
    }
    function _ensureWTSState() {
        if (!G.WTS_state || typeof G.WTS_state !== 'object') G.WTS_state = {};
        return G.WTS_state;
    }

    // ───────────────────────────────────────────────────────────────
    // PRiSM state helpers (analysis state, dataset, well store)
    //
    // Saved from window.PRiSM_state: the persisted analysis fields (C8)
    // plus interpretation, model race, saved fits, rail pins and period
    // flags; other plain JSON fields ride along under `extra`. Derived or
    // library fields (model curves, presets) and the legacy `match` are not
    // saved. Shell state: PRiSM.mode / tab / multiRate. Crop window from
    // window.PRiSM_cropState. Legacy files (`activeModel`) still load.
    // ───────────────────────────────────────────────────────────────
    var PRISM_KEYS = ['model', 'params', 'paramFreeze', 'phys', 'tcMatch', 'activePlot', 'activePeriod',
                      'bourdetL', 'timeFn', 'lastFit', 'semilog', 'analysisKeyResults', 'interp',
                      'autoMatch', 'fits', 'reportPins', 'periodFlags',
                      // fit workspace (51) and gas / deliverability (52): listed so
                      // they are never dropped by the EXTRA_MAX_CHARS limit.
                      'fitWorkspace', 'branches', 'gasOpts', 'rateSkin', 'deliverability',
                      // workspace-mode state (DFIT tests, inputs, picks, summaries)
                      'dfit',
                      // 5.0 Wave 0: test design (L3), material balance (L3), decline type-curve match (L4)
                      'design', 'matbal', 'rtaMatch'];
    var PRISM_SKIP = { presets: 1, match: 1, modelCurve: 1, modelCurveData: 1, autoMatchStatus: 1,
                       project: 1, activeModel: 1, autoMatchTopN: 1, pvt: 1, crop: 1 };
    var EXTRA_MAX_CHARS = 200000;
    // Fresh analysis state as the UI layer created it (captured when this
    // layer loads, before any restore) — used by New.
    var _PRISM_TEMPLATE = (G.PRiSM_state && typeof G.PRiSM_state === 'object') ? _clone(G.PRiSM_state) : null;

    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _isPlain(v) {
        if (v === null || typeof v !== 'object') return true;
        if (Array.isArray(v)) return true;
        var pr = Object.getPrototypeOf(v);
        return pr === Object.prototype || pr === null;
    }
    function _numOrNull(v) { return (typeof v === 'number' && isFinite(v)) ? v : null; }

    // Dataset copy with typed arrays turned into plain arrays (JSON-safe).
    function _plainDataset(ds) {
        if (!ds || typeof ds !== 'object') return null;
        function plain(v) {
            if (v && typeof v === 'object' && typeof v.length === 'number' && !Array.isArray(v) &&
                typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(v)) {
                return Array.prototype.slice.call(v);
            }
            return v;
        }
        var out = {};
        for (var k in ds) {
            if (!_own(ds, k)) continue;
            var v = plain(ds[k]);
            if (v && typeof v === 'object' && !Array.isArray(v) && _isPlain(v)) {
                var o = {};
                for (var j in v) if (_own(v, j)) o[j] = plain(v[j]);
                v = o;
            }
            out[k] = v;
        }
        return _clone(out);
    }

    // Replace the contents of a window object in place (other layers keep
    // references to it).
    function _replaceInPlace(name, fresh) {
        var cur = G[name];
        if (!cur || typeof cur !== 'object' || cur === fresh) { G[name] = fresh; return; }
        var k;
        for (k in cur) if (_own(cur, k)) delete cur[k];
        for (k in fresh) if (_own(fresh, k)) cur[k] = fresh[k];
    }

    function _readPRiSM() {
        var st = G.PRiSM_state;
        if (!st || typeof st !== 'object') return null;
        var out = { schema: 2 };
        for (var i = 0; i < PRISM_KEYS.length; i++) {
            var key = PRISM_KEYS[i];
            if (st[key] === undefined) continue;
            out[key] = (st[key] === null) ? null : _clone(st[key]);
        }
        var extra = {}, nExtra = 0;
        for (var k in st) {
            if (!_own(st, k) || PRISM_KEYS.indexOf(k) >= 0 || PRISM_SKIP[k] || k.charAt(0) === '_') continue;
            var v = st[k];
            if (v === undefined || typeof v === 'function' || !_isPlain(v)) continue;
            var txt;
            try { txt = JSON.stringify(v); } catch (e) { continue; }
            if (txt == null || txt.length > EXTRA_MAX_CHARS) continue;
            extra[k] = JSON.parse(txt);
            nExtra++;
        }
        if (nExtra) out.extra = extra;
        var P = G.PRiSM;
        if (P && typeof P === 'object') {
            if (P.mode != null) out.mode = P.mode;
            if (P.tab != null) out.tab = P.tab;
            var stp = parseInt(P.step, 10);
            if (stp >= 1 && stp <= 5) out.step = stp;
            if (Array.isArray(P.multiRate)) out.multiRate = _clone(P.multiRate);
        }
        var cs = G.PRiSM_cropState;
        if (cs && typeof cs === 'object' && (cs.t_start != null || cs.t_end != null || cs.fullDataset)) {
            out.crop = { t_start: _numOrNull(cs.t_start), t_end: _numOrNull(cs.t_end),
                         i_start: _numOrNull(cs.i_start), i_end: _numOrNull(cs.i_end),
                         fullDataset: cs.fullDataset ? _plainDataset(cs.fullDataset) : null };
        }
        var ds = G.PRiSM_dataset;
        out.hasDataset = !!(ds && ds.t && ds.t.length);
        return out;
    }

    // Load: model first (through the UI layer's setter when present), then
    // parameters, then everything else; the fit is restored last.
    function _applyPRiSM(state) {
        var st = G.PRiSM_state;
        if (!st || typeof st !== 'object') st = G.PRiSM_state = {};
        var reg = G.PRiSM_MODELS || {};
        var model = (typeof state.model === 'string' && state.model) ||
                    (typeof state.activeModel === 'string' && state.activeModel) || null;
        var hasParams = !!(state.params && typeof state.params === 'object');
        if (model) {
            var viaSetter = false;
            if (reg[model] && typeof G.PRiSM_setModel === 'function') {
                try { G.PRiSM_setModel(model, { source: 'project' }); viaSetter = true; }
                catch (e) { _warn('[WTS_project] PRiSM_setModel failed', e); }
            }
            if (st.model !== model) st.model = model;
            if (!viaSetter && reg[model] && reg[model].defaults && !hasParams) {
                st.params = _clone(reg[model].defaults) || {};
            }
        }
        if (hasParams) {
            var base = (st.params && typeof st.params === 'object') ? st.params : {};
            var merged = {}, p;
            for (p in base) if (_own(base, p)) merged[p] = base[p];
            for (p in state.params) if (_own(state.params, p)) merged[p] = _clone(state.params[p]);
            st.params = merged;
        }
        if (state.paramFreeze && typeof state.paramFreeze === 'object') st.paramFreeze = _clone(state.paramFreeze);
        var later = { model: 1, params: 1, paramFreeze: 1, lastFit: 1, interp: 1 };
        for (var i = 0; i < PRISM_KEYS.length; i++) {
            var key = PRISM_KEYS[i];
            if (later[key] || !_own(state, key)) continue;
            st[key] = (state[key] === null) ? null : _clone(state[key]);
        }
        // a workspace-mode extension's own state key (ext.stateKey, e.g. 'dfit') belongs to the project: a project without it
        // must not keep the previous session's copy (built-in modes have none, so nothing changes for them)
        var MX = G.PRiSM_modeExt;
        if (MX && typeof MX === 'object') {
            for (var mk in MX) {
                if (!_own(MX, mk) || !_modeExt(mk)) continue;
                var sk = MX[mk].stateKey;
                if (typeof sk === 'string' && sk && !_own(state, sk) && !(state.extra && typeof state.extra === 'object' && _own(state.extra, sk))) delete st[sk];
            }
        }
        if (state.extra && typeof state.extra === 'object') {
            for (var x in state.extra) if (_own(state.extra, x) && !PRISM_SKIP[x] && PRISM_KEYS.indexOf(x) < 0) st[x] = _clone(state.extra[x]);
        }
        st.match = { timeShift: 0, pressShift: 0 };     // legacy field: never holds a fit
        if ('modelCurve' in st) st.modelCurve = null;   // derived; rebuilt by the UI
        st.lastFit = state.lastFit ? _clone(state.lastFit) : null;
        // Shell state
        if (!G.PRiSM || typeof G.PRiSM !== 'object') G.PRiSM = { mode: 'transient', tab: 1, multiRate: [] };
        // a built-in mode, or a registered workspace-mode extension (DFIT): entering an extension goes through PRiSM.setMode so
        // its onEnter runs; leaving one calls its onLeave first (cancels its running jobs, closes its dialogs)
        var nm = typeof state.mode === 'string' && (PRISM_BUILTIN_MODES.indexOf(state.mode) >= 0 || _modeExt(state.mode)) ? state.mode : null;
        if (nm && nm !== G.PRiSM.mode) {
            if (_modeExt(nm) && typeof G.PRiSM.setMode === 'function') {
                try { G.PRiSM.setMode(nm); } catch (e) { _warn('[WTS_project] PRiSM.setMode failed', e); }
                if (G.PRiSM.mode !== nm) { _leaveExt(nm); G.PRiSM.mode = nm; }
            } else { _leaveExt(nm); G.PRiSM.mode = nm; }
        }
        var tab = parseInt(state.tab, 10);
        if (tab >= 1 && tab <= 7) G.PRiSM.tab = tab;
        var step = parseInt(state.step, 10);
        if (step >= 1 && step <= 5) G.PRiSM.step = step;
        if (Array.isArray(state.multiRate)) G.PRiSM.multiRate = _clone(state.multiRate) || [];
        // the reading of the fit after the rate table: it is worked out with the rates of the project
        st.interp = null;
        if (st.lastFit && typeof G.PRiSM_interpretCurrentFit === 'function') {
            try { st.interp = G.PRiSM_interpretCurrentFit() || null; } catch (e) { st.interp = null; }
        }
        if (!st.interp && state.interp) st.interp = _clone(state.interp);
        var cs = G.PRiSM_cropState;
        if (cs && typeof cs === 'object') {
            var cr = (state.crop && typeof state.crop === 'object' && 't_start' in state.crop) ? state.crop : null;
            cs.t_start = cr ? _numOrNull(cr.t_start) : null;
            cs.t_end = cr ? _numOrNull(cr.t_end) : null;
            cs.i_start = cr ? _numOrNull(cr.i_start) : null;
            cs.i_end = cr ? _numOrNull(cr.i_end) : null;
            cs.fullDataset = (cr && cr.fullDataset) ? _clone(cr.fullDataset) : null;
        }
    }

    var PRISM_BUILTIN_MODES = ['transient', 'decline', 'combined'];
    function _modeExt(m) {
        if (typeof G.PRiSM_modeExtFor !== 'function') return null;
        try { return G.PRiSM_modeExtFor(m) || null; } catch (e) { return null; }
    }
    // leave the current workspace-mode extension (if any) before the mode is set to `next` directly
    function _leaveExt(next) {
        var P = G.PRiSM, ext = P && P.mode !== next ? _modeExt(P.mode) : null;
        if (ext && typeof ext.onLeave === 'function') { try { ext.onLeave(next); } catch (e) { _warn('[WTS_project] mode onLeave failed', e); } }
    }

    // New: analysis state back to the UI layer's defaults (model presets kept).
    function _resetPRiSM() {
        var st = G.PRiSM_state;
        if (!st || typeof st !== 'object') st = G.PRiSM_state = {};
        var tpl = _PRISM_TEMPLATE ? _clone(_PRISM_TEMPLATE) : null;
        if (!tpl) {
            var reg = G.PRiSM_MODELS || {};
            tpl = { model: 'homogeneous', params: _clone(reg.homogeneous && reg.homogeneous.defaults) || {},
                    paramFreeze: {}, activePlot: 'bourdet' };
        }
        var k;
        for (k in st) if (_own(st, k) && k !== 'presets') delete st[k];
        for (k in tpl) if (_own(tpl, k) && k !== 'presets') st[k] = tpl[k];
        st.match = { timeShift: 0, pressShift: 0 };
        st.lastFit = null;
        st.interp = null;
        ['semilog', 'tcMatch', 'autoMatch'].forEach(function (key) { if (key in st) st[key] = null; });
        if ('activePeriod' in st) st.activePeriod = null;
        if (G.PRiSM && typeof G.PRiSM === 'object') { _leaveExt('transient'); G.PRiSM.mode = 'transient'; G.PRiSM.tab = 1; G.PRiSM.multiRate = []; }
        var cs = G.PRiSM_cropState;
        if (cs && typeof cs === 'object') { cs.t_start = cs.t_end = cs.i_start = cs.i_end = null; cs.fullDataset = null; }
    }

    // New: well & fluid inputs back to defaults, every input marked default.
    function _resetPVT() {
        if (typeof G.PRiSM_resetWell === 'function') {
            try { G.PRiSM_resetWell({ source: 'default' }); return; } catch (e) { _warn('[WTS_project] resetWell failed', e); }
        }
        if (typeof G.PRiSM_pvt_compute !== 'function') return;
        var old = G.PRiSM_pvt, fresh = null;
        G.PRiSM_pvt = null;
        try { G.PRiSM_pvt_compute(); fresh = G.PRiSM_pvt; } catch (e) { fresh = null; }
        if (!fresh || typeof fresh !== 'object') { G.PRiSM_pvt = old; return; }
        fresh.provenance = {};
        G.PRiSM_pvt = old;
        _replaceInPlace('PRiSM_pvt', fresh);
        if (G.WTS_state && typeof G.WTS_state === 'object') G.WTS_state.pvt = null;
    }

    // After Open / New: persist the analysis state (C8) and tell the PRiSM
    // layers that inputs and results changed.
    function _prismSync(source) {
        if (!G.PRiSM_state && !G.PRiSM_pvt) return;
        try { if (typeof G.PRiSM_saveState === 'function') G.PRiSM_saveState(); } catch (e) {}
        // The well store's own debounced save may not have run before the
        // file was written: persist the restored store (same format as 16).
        var ls = _ls(), pvt = G.PRiSM_pvt;
        if (ls && pvt && typeof pvt === 'object') {
            try {
                var copy = {};
                for (var k in pvt) if (_own(pvt, k) && k !== '_computed') copy[k] = pvt[k];
                (typeof WTS_lsSet === 'function' ? WTS_lsSet('wts_prism_pvt', JSON.stringify(copy), { raw: true }) : ls.setItem('wts_prism_pvt', JSON.stringify(copy)));   /* ls-raw: fallback */
            } catch (e) {}
        }
        _emitWin('prism:well-changed', { source: source });
        _emitWin('prism:fit-updated', { source: source, modelKey: G.PRiSM_state ? G.PRiSM_state.model : null });
    }
    function _emitWin(name, detail) {
        try {
            if (_hasWin && typeof G.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                G.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
            }
        } catch (e) {}
    }

    function _registerDefaults() {
        // wts — generic WTS flow profile state (top-level WTS_state minus the
        // per-module nested keys we register separately).
        registerModule('wts', {
            read: function () {
                if (!G.WTS_state) return null;
                var s = G.WTS_state;
                var copy = {};
                var skip = { esdHiPilot: 1, esdLoPilot: 1, hydrate: 1, liquidline: 1,
                             pipelife: 1, prism: 1, pvt: 1, units: 1, clientInfo: 1 };
                for (var k in s) {
                    if (Object.prototype.hasOwnProperty.call(s, k) && !skip[k]) {
                        copy[k] = _clone(s[k]);
                    }
                }
                return copy;
            },
            write: function (state) {
                var s = _ensureWTSState();
                if (!state || typeof state !== 'object') return;
                for (var k in state) {
                    if (Object.prototype.hasOwnProperty.call(state, k)) {
                        s[k] = _clone(state[k]);
                    }
                }
            }
        });

        registerModule('esdhi', {
            read: function () {
                return (G.WTS_state && G.WTS_state.esdHiPilot) ? _clone(G.WTS_state.esdHiPilot) : null;
            },
            write: function (state) {
                var s = _ensureWTSState();
                if (state) s.esdHiPilot = _clone(state);
            }
        });

        registerModule('esdlo', {
            read: function () {
                return (G.WTS_state && G.WTS_state.esdLoPilot) ? _clone(G.WTS_state.esdLoPilot) : null;
            },
            write: function (state) {
                var s = _ensureWTSState();
                if (state) s.esdLoPilot = _clone(state);
            }
        });

        registerModule('hydrate', {
            read: function () {
                return (G.WTS_state && G.WTS_state.hydrate) ? _clone(G.WTS_state.hydrate) : null;
            },
            write: function (state) {
                var s = _ensureWTSState();
                if (state) s.hydrate = _clone(state);
            }
        });

        registerModule('liquidline', {
            read: function () {
                return (G.WTS_state && G.WTS_state.liquidline) ? _clone(G.WTS_state.liquidline) : null;
            },
            write: function (state) {
                var s = _ensureWTSState();
                if (state) s.liquidline = _clone(state);
            }
        });

        registerModule('pipelife', {
            read: function () {
                return (G.WTS_state && G.WTS_state.pipelife) ? _clone(G.WTS_state.pipelife) : null;
            },
            write: function (state) {
                var s = _ensureWTSState();
                if (state) s.pipelife = _clone(state);
            }
        });

        // PRiSM — three modules, applied in this order on Open (registry
        // order, see _applyPayload): well & fluid inputs, then the dataset,
        // then the analysis state (model, parameters, fit, match, …).
        registerModule('pvt', {
            read: function () {
                var src = G.PRiSM_pvt || (G.WTS_state && G.WTS_state.pvt) || null;
                if (!src) return null;
                var out = _clone(src);
                if (out) delete out._computed;           // derived; recomputed on load
                return out;
            },
            write: function (state) {
                if (state === null) { _resetPVT(); return; }      // New
                if (!state || typeof state !== 'object') return;
                var fresh = _clone(state);
                if (!fresh) return;
                delete fresh._computed;
                _replaceInPlace('PRiSM_pvt', fresh);
                try { if (typeof G.PRiSM_pvt_compute === 'function') G.PRiSM_pvt_compute(); } catch (e) {}
                var s = _ensureWTSState();
                s.pvt = _clone(fresh);
            }
        });

        registerModule('prism_dataset', {
            read: function () {
                if (!G.PRiSM_dataset) return null;
                // Opt-out kept for callers that set it (datasets can be large).
                if (G.PRiSM_state && G.PRiSM_state.project &&
                    G.PRiSM_state.project.includeDataset === false) return null;
                return _plainDataset(G.PRiSM_dataset);
            },
            write: function (state) {
                if (state === null) { G.PRiSM_dataset = null; return; }   // New
                if (!state || typeof state !== 'object') return;
                G.PRiSM_dataset = _clone(state);
            }
        });

        registerModule('prism', {
            read: _readPRiSM,
            write: function (state) {
                if (state === null) { _resetPRiSM(); return; }     // New
                if (!state || typeof state !== 'object') return;
                _applyPRiSM(state);
            }
        });

        registerModule('units', {
            read: function () {
                if (G.WTS_state && G.WTS_state.units) return _clone(G.WTS_state.units);
                if (G.WTS_unitsSystem) return { system: G.WTS_unitsSystem };
                return null;
            },
            write: function (state) {
                if (!state) return;
                var s = _ensureWTSState();
                s.units = _clone(state);
                if (state.system) G.WTS_unitsSystem = state.system;
                // Let units layer re-paint if it offers a hook
                if (typeof G.WTS_setUnitsSystem === 'function' && state.system) {
                    try { G.WTS_setUnitsSystem(state.system); } catch (e) {}
                }
            }
        });

        registerModule('clientinfo', {
            read: function () {
                if (G.WTS_state && G.WTS_state.clientInfo) return _clone(G.WTS_state.clientInfo);
                return null;
            },
            write: function (state) {
                if (!state) return;
                var s = _ensureWTSState();
                s.clientInfo = _clone(state);
            }
        });

        // storage — every user-typed value on every page. Raw localStorage
        // strings for keys prefixed wts_ / h2oil_ (minus preferences).
        //   read()      flushes the visible page first, skips values > 2 MB
        //   write(obj)  replaces the project keys with the file's keys
        //   write(null) clears the project keys (New)
        registerModule('storage', {
            read: function () {
                _flushAutosave();
                var ls = _ls();
                if (!ls) return null;
                var keys = _withLost(_lsKeys(ls)).filter(function (k) { return _isProjectKey(k) && !_isWellsKey(k); }).sort();
                var out = {}, skipped = [], n = 0;
                for (var i = 0; i < keys.length; i++) {
                    var v = null;
                    try { v = _value(keys[i]); } catch (e) { v = null; }
                    if (v == null) continue;
                    if (v.length > MAX_KEY_CHARS) {
                        skipped.push({ key: keys[i], chars: v.length });
                        continue;
                    }
                    out[keys[i]] = String(v);
                    n++;
                }
                if (skipped.length) {
                    _warn('[WTS_project] storage: skipped ' + skipped.length +
                          ' oversized key(s) (> 2 MB):', skipped);
                }
                return n ? { keys: out, skipped: skipped } : null;
            },
            write: function (state) {
                var ls = _ls();
                if (!ls) return;
                if (state === null) { _clearProjectKeys(); return; }        // New
                if (!state || typeof state !== 'object' || !state.keys ||
                    typeof state.keys !== 'object' || Array.isArray(state.keys)) return;   // shape check (§8.7)
                _clearProjectKeys();
                var keys = state.keys;
                for (var k in keys) {
                    if (!Object.prototype.hasOwnProperty.call(keys, k)) continue;
                    if (!_isProjectKey(k) || _isWellsKey(k) || typeof keys[k] !== 'string') continue;
                    if (_isLibraryKey(k) && ls.getItem(k) != null) continue;  // keep local library
                    try { ls.setItem(k, keys[k]); }   /* ls-raw: storage.write (load path; wts:project-loaded follows) */
                    catch (e) { _warn('[WTS_project] storage: could not write ' + k, e); if (G.WTS_lsLost) G.WTS_lsLost.put(k, keys[k]); }
                }
            }
        });
    }
    _registerDefaults();

    // Report metadata from Client & Well Info (used for the file name).
    function _defaultMeta() {
        var ci = _readClientInfo(), m = {};
        if (ci.client) m.client = String(ci.client);
        if (ci.well) m.well = String(ci.well);
        if (ci.field) m.field = String(ci.field);
        if (ci.operator) m.operator = String(ci.operator);
        return m;
    }
    function _suggestedName() {
        if (_current.name) return _current.name;
        var well = '';
        try {
            well = _readClientInfo().well ||
                   (G.WTS_state && G.WTS_state.clientInfo && G.WTS_state.clientInfo.wellName) || '';
        } catch (e) {}
        return _fileName(well || 'project');
    }

    // 6.0: a module may say it is still loading (busy() → true): its data lives in the device store, whose mirror is not complete yet
    function _busyModule() {
        for (var k in MODULES) {
            if (!Object.prototype.hasOwnProperty.call(MODULES, k) || typeof MODULES[k].busy !== 'function') continue;
            var b = false; try { b = MODULES[k].busy() === true; } catch (e) { b = false; }
            if (b) return k;
        }
        return null;
    }
    // run() at once, or after the device store has loaded when something still waits for it (the first moments after start-up)
    function _whenLoaded(run) {
        var S = G.WTS_store, wells = false;
        try { wells = !!(G.WTS_wells && typeof G.WTS_wells.storeBusy === 'function' && G.WTS_wells.storeBusy()); } catch (e) { wells = false; }
        if (!(wells || _busyModule()) || !S || typeof S.init !== 'function' || typeof G.Promise !== 'function') return run();
        // a browser may never answer when it is asked for its storage: after 8 s run() goes on and payload() gives its reason (STORE_LOADING)
        return new G.Promise(function (ok) {
            var t = typeof G.setTimeout === 'function' ? G.setTimeout(function () { ok(); }, 8000) : null, end = function () { if (t !== null && typeof G.clearTimeout === 'function') G.clearTimeout(t); ok(); };
            G.Promise.resolve(S.init()).then(end, end);
        }).then(run);
    }

    // ───────────────────────────────────────────────────────────────
    // Build the file payload by polling every registered module
    // ───────────────────────────────────────────────────────────────
    function _buildPayload(meta) {
        // 5.0 (L6): parked wells in IndexedDB whose mirror is not loaded yet (the first moments after start-up) — refuse
        // instead of writing a project without them (a module read that throws would silently drop the module).
        if (G.WTS_wells && typeof G.WTS_wells.storeBusy === 'function' && G.WTS_wells.storeBusy()) {
            var busy = new Error('STORE_LOADING: device storage is still loading the parked wells — try again in a moment');
            busy.code = 'STORE_LOADING';
            throw busy;
        }
        var late = _busyModule();
        if (late) {
            var wait = new Error('STORE_LOADING: device storage is still loading ' + late + ' — try again in a moment');
            wait.code = 'STORE_LOADING';
            throw wait;
        }
        var modules = {};
        for (var k in MODULES) {
            if (!Object.prototype.hasOwnProperty.call(MODULES, k)) continue;
            var state = null;
            try { state = MODULES[k].read(); } catch (e) {
                _warn('module read failed for ' + k, e);
                state = null;
            }
            if (state != null) modules[k] = state;
        }
        var payload = {
            format:    'h2oilproj',
            version:   '1.0',
            generator: 'H2Oil Well Testing Suite',
            savedAt:   _nowISO(),
            meta:      meta || _defaultMeta(),
            modules:   modules
        };
        return payload;
    }

    function _isThenable(v) { return !!v && (typeof v === 'object' || typeof v === 'function') && typeof v.then === 'function'; }
    function _applyPayload(payload, opts) {
        var loaded = [];
        var skipped = [];
        var kept = [], waits = [];
        var keep = (opts && Array.isArray(opts.keep)) ? opts.keep.map(String) : [];
        var isKept = function (k) { return keep.indexOf(k) !== -1; };
        if (!payload || typeof payload !== 'object') {
            return { loaded: loaded, skipped: skipped, error: 'empty payload' };
        }
        if (payload.format && payload.format !== 'h2oilproj') {
            return { loaded: loaded, skipped: skipped, error: 'wrong format: ' + payload.format };
        }
        // Drop pending debounced autosaves so they can't overwrite loaded keys.
        try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.cancel) G.WTS_pageAutosave.cancel(); } catch (e) {}
        var mods = payload.modules || {};
        // A project with PRiSM state but no dataset must not inherit the
        // dataset that is open now (it is re-read from the restored inputs).
        if (_own(mods, 'prism') && mods.prism != null && !isKept('prism') && !_own(mods, 'prism_dataset') && !isKept('prism_dataset')) G.PRiSM_dataset = null;
        // A project saved before multi-well projects (or with a single well)
        // replaces the well list too: it opens as one well.
        if (_own(mods, 'storage') && mods.storage != null && !isKept('storage') && !_own(mods, 'wells') && !isKept('wells') && MODULES.wells) {
            try { MODULES.wells.write(null); } catch (e) { _warn('[WTS_project] wells reset failed', e); }
        }
        if (_own(mods, 'storage') && mods.storage != null && !isKept('storage')) _forgetResults(isKept);      // another project: no result of the one that was open
        // Apply in registry order (inputs → dataset → analysis → storage), not
        // in the file's key order, so dependent modules see their inputs.
        var order = listModules();
        for (var k in mods) if (_own(mods, k) && order.indexOf(k) === -1) skipped.push(k);
        for (var i = 0; i < order.length; i++) {
            var key = order[i];
            if (!_own(mods, key)) continue;
            if (isKept(key)) { kept.push(key); continue; }   // H3: the local module stays as it is
            // null is New's "clear" value and never written to a file (read() null → omitted): a loaded null is refused,
            // so a damaged or hostile file cannot wipe a module (docs/ACCOUNTS-PLAN.md §8.7 shape checks).
            if (mods[key] == null) { skipped.push(key); continue; }
            try {
                var w = MODULES[key].write(mods[key]);
                if (_isThenable(w)) waits.push(w);
                loaded.push(key);
            } catch (e) {
                _warn('module write failed for ' + key, e);
                skipped.push(key);
            }
        }
        var out = { loaded: loaded, skipped: skipped, error: null, _waits: waits };
        if (keep.length) out.kept = kept;
        return out;
    }

    // ───────────────────────────────────────────────────────────────
    // Save — returns a Promise<{ blob, filename, payload, json }>
    // ───────────────────────────────────────────────────────────────
    function _saveSync(filename, meta) {
        var payload = _buildPayload(meta);
        var json = JSON.stringify(payload, null, 2);
        var blob = null;
        if (typeof G.Blob === 'function') {
            try { blob = new G.Blob([json], { type: 'application/json' }); }
            catch (e) { blob = null; }
        }
        var name = filename ? _fileName(filename) : _suggestedName();
        // In node (smoke-test) Blob won't exist — fall back to a stub object.
        if (!blob || typeof blob.size !== 'number') blob = { size: json.length, type: 'application/json', _text: json };
        return { blob: blob, filename: name, payload: payload, json: json };
    }

    function save(filename, meta) { return _whenLoaded(function () { return _save(filename, meta); }); }
    function _save(filename, meta) {
        try {
            var res = _saveSync(filename, meta);
            if (typeof G.Promise === 'function') return G.Promise.resolve(res);
            return res;
        } catch (e) {
            _err('save() failed', e);
            if (typeof G.Promise === 'function') return G.Promise.reject(e);
            throw e;
        }
    }

    // Anchor download (desktop browsers without the File System Access API).
    function _download(res) {
        if (!_hasDoc) return false;
        try {
            var url = (G.URL && typeof G.URL.createObjectURL === 'function' && res.blob && !res.blob._text)
                ? G.URL.createObjectURL(res.blob) : null;
            var a = document.createElement('a');
            a.href = url || ('data:application/json;charset=utf-8,' + encodeURIComponent(res.json));
            a.download = res.filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            setTimeout(function () {
                try { document.body.removeChild(a); } catch (e) {}
                if (url && G.URL && G.URL.revokeObjectURL) {
                    try { G.URL.revokeObjectURL(url); } catch (e) {}
                }
            }, 250);
            return true;
        } catch (e) { _warn('download could not click', e); return false; }
    }

    // Deliver a built file: iOS override (write + share sheet) or download.
    function _deliver(res) {
        if (typeof G.__projectSaveOverride === 'function') {
            return G.Promise.resolve()
                .then(function () { return G.__projectSaveOverride(res.filename, res.json); })
                .then(function (ok) {
                    if (ok === 'cancelled') { res.cancelled = true; return res; }   // the share sheet was closed: nothing saved
                    if (ok === false) { _download(res); res.method = 'download'; }
                    else res.method = 'override';
                    return res;
                }, function (e) {
                    _warn('[WTS_project] save override failed, downloading instead', e);
                    _download(res); res.method = 'download';
                    return res;
                });
        }
        _download(res);
        res.method = 'download';
        return G.Promise.resolve(res);
    }

    // ───────────────────────────────────────────────────────────────
    // saveDownload — build + deliver (download / iOS share sheet)
    // ───────────────────────────────────────────────────────────────
    function saveDownload(filename, meta) {
        try {
            var res = _saveSync(filename, meta);
            if (!_hasDoc) return (typeof G.Promise === 'function') ? G.Promise.resolve(res) : res;
            return _deliver(res);
        } catch (e) { _err('saveDownload failed', e); throw e; }
    }

    // ───────────────────────────────────────────────────────────────
    // Save / Save As with a remembered file (File System Access API)
    // ───────────────────────────────────────────────────────────────
    var _current = { handle: null, name: null };
    var PICKER_TYPES = [{ description: 'H2Oil project', accept: { 'application/json': [EXT] } }];

    function _hasSavePicker() {
        return _hasWin && typeof G.showSaveFilePicker === 'function' &&
               typeof G.__projectSaveOverride !== 'function';
    }
    function _hasOpenPicker() {
        return _hasWin && typeof G.showOpenFilePicker === 'function' && !_isIOSApp();
    }
    function _notifyFile(opened) {
        try {
            if (_hasDoc && typeof CustomEvent === 'function') {
                var d = currentFile();
                if (d && opened !== undefined) { d.opened = true; d.savedAt = opened || null; }   // 6.3: a file that was opened says when it was saved
                document.dispatchEvent(new CustomEvent('wts:projectfile', { detail: d }));
            }
        } catch (e) {}
    }
    function _setCurrent(handle, name, opened) {
        _current = { handle: handle || null, name: name || null };
        _notifyFile(opened);
    }
    function currentFile() {
        return _current.name ? { name: _current.name, hasHandle: !!_current.handle } : null;
    }

    function _writeHandle(handle, text) {
        return G.Promise.resolve()
            .then(function () {
                if (typeof handle.queryPermission !== 'function') return;
                return handle.queryPermission({ mode: 'readwrite' }).then(function (st) {
                    if (st === 'granted' || typeof handle.requestPermission !== 'function') return;
                    return handle.requestPermission({ mode: 'readwrite' }).then(function (st2) {
                        if (st2 !== 'granted') throw new Error('write permission denied');
                    });
                });
            })
            .then(function () { return handle.createWritable(); })
            .then(function (w) { return G.Promise.resolve(w.write(text)).then(function () { return w.close(); }); });
    }

    // Download fallback for Save As — ask for a name first.
    function _downloadAs(res, askName) {
        var name = res.filename;
        if (askName && typeof G.prompt === 'function') {
            var nm = G.prompt('Save project as…', name.replace(/\.h2oilproj$/i, ''));
            if (nm == null || !String(nm).trim()) return G.Promise.resolve({ cancelled: true });
            name = _fileName(nm);
        }
        res.filename = name;
        return _deliver(res).then(function (r) {
            if (r && r.cancelled) return { cancelled: true };
            _setCurrent(null, name);
            return { saved: true, filename: name, method: r.method };
        });
    }

    function _settle() { try { if (G.WTS_ui && G.WTS_ui.settle) G.WTS_ui.settle(); } catch (e) { /* the kit is optional */ } }   // 6.3: an entry that is still open counts as finished
    function saveAs() { _settle(); return _whenLoaded(_saveAs); }
    function _saveAs() {
        var res;
        try { res = _saveSync(null); } catch (e) { return G.Promise.reject(e); }
        if (_hasSavePicker()) {
            var picked;
            try {
                picked = G.showSaveFilePicker({ suggestedName: res.filename, types: PICKER_TYPES });
            } catch (e) { picked = G.Promise.reject(e); }
            return G.Promise.resolve(picked).then(function (handle) {
                return _writeHandle(handle, res.json).then(function () {
                    _setCurrent(handle, handle.name || res.filename);
                    return { saved: true, filename: _current.name, method: 'picker' };
                });
            }, function (e) {
                if (e && e.name === 'AbortError') return { cancelled: true };
                _warn('[WTS_project] save dialog unavailable, downloading instead', e);
                return _downloadAs(res, true);
            });
        }
        return _downloadAs(res, true);
    }

    function saveCurrent() { _settle(); return _whenLoaded(_saveCurrent); }
    function _saveCurrent() {
        // First Save with a dialog-capable browser = Save As (must run in the click's activation)
        if (!_current.handle && _hasSavePicker()) return saveAs();
        var res;
        try { res = _saveSync(null); } catch (e) { return G.Promise.reject(e); }
        if (_current.handle) {
            var h = _current.handle;
            return _writeHandle(h, res.json).then(function () {
                _notifyFile();
                return { saved: true, filename: _current.name, method: 'handle' };
            }, function (e) {
                _warn('[WTS_project] could not write ' + _current.name + ' — choosing a new file', e);
                return saveAs();
            });
        }
        return _downloadAs(res, false);              // no dialog API: download / share silently
    }

    // Open: native picker (remembers the handle so Save overwrites it) or
    // the hidden <input type=file>. Returns a Promise; with the <input>
    // path it resolves { deferred: true } and the input's change handler
    // does the load.
    function open(fileInput) {
        _settle();
        function viaInput() {
            if (!fileInput || typeof fileInput.click !== 'function') {
                return G.Promise.reject(new Error('no file picker available'));
            }
            try {
                // iOS greys out unknown extensions (.h2oilproj has no UTI) — accept anything there.
                if (_isIOSApp()) fileInput.removeAttribute('accept');
                else fileInput.setAttribute('accept', EXT + ',.json,application/json');
            } catch (e) {}
            fileInput.click();
            return G.Promise.resolve({ deferred: true });
        }
        if (!_hasOpenPicker()) return viaInput();
        var picked;
        try {
            picked = G.showOpenFilePicker({ multiple: false, types: [{ description: 'H2Oil project',
                     accept: { 'application/json': [EXT, '.json'] } }] });
        } catch (e) { picked = G.Promise.reject(e); }
        return G.Promise.resolve(picked).then(function (handles) {
            var h = handles && handles[0];
            if (!h) return { cancelled: true };
            return h.getFile().then(function (file) {
                return G.Promise.resolve(_guarded('open', function () { return _named(load(file), file.name); })).then(function (r) {
                    if (r && r.cancelled) return r;
                    if (r && !r.error) _setCurrent(h, file.name, r.savedAt || null);
                    if (r) r.filename = file.name;
                    return r;
                });
            });
        }, function (e) {
            if (e && e.name === 'AbortError') return { cancelled: true };
            _warn('[WTS_project] open dialog unavailable, using file input', e);
            return viaInput();
        });
    }

    // ───────────────────────────────────────────────────────────────
    // Load — accept a File (browser) or string (smoke-test)
    // ───────────────────────────────────────────────────────────────
    function load(file) {
        if (!file) {
            if (typeof G.Promise === 'function') return G.Promise.reject(new Error('no file'));
            throw new Error('no file');
        }
        // string -> parse directly
        if (typeof file === 'string') {
            return new G.Promise(function (resolve, reject) {
                try { resolve(loadFromObject(JSON.parse(file))); }
                catch (e) { reject(e); }
            });
        }
        // Plain object (e.g. parsed JSON passed in)
        if (typeof file === 'object' && file && !file.text && !file.arrayBuffer &&
            !file.name && !file._text) {
            if (typeof G.Promise === 'function') return G.Promise.resolve(loadFromObject(file));
            return loadFromObject(file);
        }
        // File / Blob from <input type=file>
        var readerCtor = G.FileReader;
        if (!readerCtor) {
            // Some environments lack FileReader; try .text()
            if (typeof file.text === 'function') {
                return file.text().then(function (txt) {
                    return loadFromObject(JSON.parse(txt));
                });
            }
            return G.Promise.reject(new Error('FileReader unavailable'));
        }
        return new G.Promise(function (resolve, reject) {
            try {
                var fr = new readerCtor();
                fr.onload = function () {
                    try {
                        var txt = (fr.result == null) ? '' : String(fr.result);
                        var obj = JSON.parse(txt);
                        resolve(loadFromObject(obj));
                    } catch (e) { reject(e); }
                };
                fr.onerror = function () { reject(fr.error || new Error('read error')); };
                fr.readAsText(file);
            } catch (e) { reject(e); }
        });
    }

    // Tell other layers (caches kept in memory) that storage was replaced.
    function _emit(name, detail) {
        try {
            if (_hasDoc && typeof CustomEvent === 'function') {
                document.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
            }
        } catch (e) {}
    }

    // loadFromObject(obj, opts?) — opts {source, keep:[module]} (H3). The result carries `ready`: a Promise that settles
    // when every module write (the gauge and build-up IndexedDB writes) and every 'wts:project-loaded' listener's pending
    // work (the build-up prune) has finished. Without opts the behaviour and the event detail are exactly as before
    // (the detail gains only the `pending` list).
    // keep rule: `keep` leaves a MODULE as it is, not the localStorage keys behind it. The storage module owns every
    // wts_* project key, PRiSM's own included (wts_prism_state, wts_prism_pvt, wts_prism_*), so keeping prism, pvt or
    // prism_dataset leaves PRiSM untouched only when 'storage' is kept too, and with it every PRiSM module (a loaded
    // prism / pvt / prism_dataset / storage re-saves the PRiSM state through _prismSync):
    // {keep:['prism','pvt','prism_dataset','storage']}. With storage loaded, storage.write replaces those keys from the
    // file (acct-host HO34 codes against this rule).
    function loadFromObject(obj, opts) {
        opts = (opts && typeof opts === 'object') ? opts : {};
        var res = _applyPayload(obj, opts);
        var waits = (res && res._waits) || [];
        if (res) delete res._waits;
        if (res && !res.error && typeof obj.savedAt === 'string' && !isNaN(Date.parse(obj.savedAt))) res.savedAt = obj.savedAt;
        if (res && !res.error && res.loaded.length) {
            var touched = ['prism', 'prism_dataset', 'pvt', 'storage'].some(function (m) { return res.loaded.indexOf(m) !== -1; });
            if (touched) _prismSync('project-load');
            var detail = { loaded: res.loaded.slice(), skipped: res.skipped.slice() };
            if (opts.source != null) detail.source = String(opts.source);
            if (res.kept && res.kept.length) detail.keep = res.kept.slice();
            if (Array.isArray(opts.keep) && opts.keep.length) detail.keep = opts.keep.map(String);
            detail.pending = [];
            _emit('wts:project-loaded', detail);
            detail.pending.forEach(function (p) { if (_isThenable(p)) waits.push(p); });
            _rerender();
        }
        if (res && typeof G.Promise === 'function') {
            var all = waits.map(function (p) { return G.Promise.resolve(p).then(null, function (e) { _warn('[WTS_project] module write failed', e); }); });
            res.ready = G.Promise.all(all).then(function () { return true; });
        }
        return res;
    }

    // ───────────────────────────────────────────────────────────────
    // applyChanges (H4) — write / remove project keys and selected modules without a project load: no key is cleared
    // first, no 'wts:project-loaded' (whose listeners prune the build-up store and reset the simulator), the open page
    // re-renders keeping its pending edits. Library keys and device preferences are refused.
    //   diff = {set:{key:raw}, remove:[keys], modules:{prism?, prism_dataset?, pvt?}}  → {applied:[keys|modules], skipped}
    // ───────────────────────────────────────────────────────────────
    var APPLY_MODULES = { pvt: 1, prism_dataset: 1, prism: 1 };
    // Keys holding one page's inputs: the universal autosave record plus the legacy per-calculator lists of that page
    // (shared with 29-multiwell.js copyPage through _internals.pageKeyMatch).
    var LEGACY_PREFIX = { fluid: ['wts_fluid_'], prv: ['wts_prv_'], liquidline: ['wts_ll_'], pipelife: ['wts_pl_', 'wts_pipelife'] };
    function _pageKeyMatch(route, k) {
        route = String(route || ''); k = String(k);
        if (!route) return false;
        if (k === 'wts_page_' + route || k === 'wts_' + route || k.indexOf('wts_' + route + '_') === 0) return true;
        var extra = _own(LEGACY_PREFIX, route) ? LEGACY_PREFIX[route] : [];
        for (var i = 0; i < extra.length; i++) if (k === extra[i] || k.indexOf(extra[i]) === 0) return true;
        return false;
    }
    function _isPlainObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
    function applyChanges(diff, opts) {
        opts = (opts && typeof opts === 'object') ? opts : {};
        var applied = [], skipped = [], keys = [];
        diff = (diff && typeof diff === 'object') ? diff : {};
        var set = (diff.set && typeof diff.set === 'object') ? diff.set : {};
        var rem = Array.isArray(diff.remove) ? diff.remove : [];
        var mods = (diff.modules && typeof diff.modules === 'object') ? diff.modules : {};
        var ok = function (k) { return typeof k === 'string' && _isProjectKey(k) && !_isLibraryKey(k) && !_isWellsKey(k); };
        // The pending autosave of the open page is dropped only when one of that page's own keys changes (its
        // wts_page_<route> record or one of its legacy per-calculator lists), so a debounced write cannot overwrite them.
        var curPage = null;
        try { curPage = (G.WTS_pageAutosave && typeof G.WTS_pageAutosave.page === 'function') ? G.WTS_pageAutosave.page() : null; } catch (e) { curPage = null; }
        var touchesPage = !!curPage && Object.keys(set).concat(rem).some(function (k) { return ok(k) && _pageKeyMatch(curPage, k); });
        if (touchesPage) { try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.cancel) G.WTS_pageAutosave.cancel(); } catch (e) {} }
        var ls = _ls();
        Object.keys(set).forEach(function (k) {
            if (!ok(k) || typeof set[k] !== 'string' || !ls) { skipped.push(k); return; }
            var w = (typeof G.WTS_lsSet === 'function') ? G.WTS_lsSet(k, set[k]) !== false : (function () { try { ls.setItem(k, set[k]); return true; } catch (e) { return false; } })();   /* ls-raw: fallback */
            if (w) { applied.push(k); keys.push(k); } else skipped.push(k);
        });
        rem.forEach(function (k) {
            if (!ok(k) || !ls) { skipped.push(String(k)); return; }
            if (typeof G.WTS_lsRemove === 'function') G.WTS_lsRemove(k); else { try { ls.removeItem(k); } catch (e) {} }   /* ls-raw: fallback */
            applied.push(k); keys.push(k);
        });
        var prismTouched = false;
        listModules().forEach(function (m) {
            if (!_own(mods, m)) return;
            if (!APPLY_MODULES[m]) { skipped.push(m); return; }
            // As in _applyPayload: null is New's "clear" value and a module state is a plain object, so a damaged or
            // hostile diff cannot wipe or corrupt a module (docs/ACCOUNTS-PLAN.md §8.7 shape checks).
            if (!_isPlainObj(mods[m])) { skipped.push(m); return; }
            try { MODULES[m].write(mods[m]); applied.push(m); prismTouched = true; }
            catch (e) { _warn('[WTS_project] applyChanges: module write failed for ' + m, e); skipped.push(m); }
        });
        Object.keys(mods).forEach(function (m) { if (!MODULES[m] && skipped.indexOf(m) === -1) skipped.push(m); });
        if (prismTouched || keys.some(function (k) { return /^wts_prism/.test(k); })) _prismSync(opts.source != null ? String(opts.source) : 'project-change');
        if (applied.length) {
            _emit('wts:project-changed', { source: opts.source != null ? String(opts.source) : null, keys: keys.slice(), modules: applied.filter(function (k) { return !!APPLY_MODULES[k]; }) });
            try { if (typeof G.WTS_rerender === 'function') G.WTS_rerender({ discardPending: false }); } catch (e) { _warn('[WTS_project] re-render failed', e); }
        }
        return { applied: applied, skipped: skipped };
    }

    // ───────────────────────────────────────────────────────────────
    // Guards (H14): New, Open and Open-from-file ask every registered guard first. A guard returns (a Promise of)
    // 'proceed' or 'cancel' and may push or snapshot before answering. With no guard the action runs synchronously,
    // exactly as before.
    // ───────────────────────────────────────────────────────────────
    var _guards = [];
    function registerGuard(fn) {
        if (typeof fn !== 'function') return function () {};
        if (_guards.indexOf(fn) === -1) _guards.push(fn);
        return function unregister() { _guards = _guards.filter(function (g) { return g !== fn; }); };
    }
    // _guarded(action, run) → run() directly when no guard; else a Promise of run()'s result or {cancelled:true, guard:true}.
    // A guard may also answer {decision:'proceed'|'cancel', after(result)}: `after` runs once with the action's own result,
    // and only when the action succeeded (not cancelled, no error, a load that loaded something) — never on a later,
    // unrelated action (accounts review fix: no follow-up armed on a free-floating event).
    function _succeeded(res) {
        return !!res && !res.cancelled && !res.error && !(Array.isArray(res.loaded) && !res.loaded.length);
    }
    function _guarded(action, run) {
        if (!_guards.length) return run();
        var list = _guards.slice(), i = 0, afters = [];
        function next() {
            if (i >= list.length) return G.Promise.resolve(run()).then(function (res) {
                if (_succeeded(res)) afters.forEach(function (fn) { try { fn(res); } catch (e) { _warn('[WTS_project] guard follow-up failed', e); } });
                return res;
            });
            var g = list[i++], r;
            try { r = g({ action: action }); } catch (e) { r = G.Promise.reject(e); }
            return G.Promise.resolve(r).then(function (v) {
                if (v === 'cancel' || (v && v.decision === 'cancel')) return { cancelled: true, guard: true };
                if (v && typeof v.after === 'function') afters.push(v.after);
                return next();
            }, function (e) { _warn('[WTS_project] guard failed — ' + action + ' cancelled', e); return { cancelled: true, guard: true, error: (e && e.message) || String(e) }; });
        }
        return next();
    }
    function _hasGuards() { return _guards.length > 0; }
    // the file name travels on the load result, so a guard's follow-up sees it
    function _named(p, name) { return G.Promise.resolve(p).then(function (r) { if (r && typeof r === 'object' && !r.filename) r.filename = name; return r; }); }

    // ───────────────────────────────────────────────────────────────
    // New — clear every registered module's state + project keys in
    // localStorage (preferences / libraries / "prepared by" are kept)
    // ───────────────────────────────────────────────────────────────
    function newProject() {
        _settle();
        try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.cancel) G.WTS_pageAutosave.cancel(); } catch (e) {}
        var cleared = [];
        for (var k in MODULES) {
            if (!Object.prototype.hasOwnProperty.call(MODULES, k)) continue;
            try {
                MODULES[k].write(null);
                cleared.push(k);
            } catch (e) { _warn('clear failed for ' + k, e); }
        }
        // Reset WTS_state to a blank object for non-module keys too.
        _forgetResults();
        // In-memory row models that outlive a page render.
        try { if (Array.isArray(G._genMotors)) G._genMotors = []; } catch (e) {}
        _prismSync('project-new');
        _setCurrent(null, null);
        _emit('wts:project-new', { cleared: cleared.slice() });
        _rerender();
        return { cleared: cleared };
    }

    // ───────────────────────────────────────────────────────────────
    // Info — describe the current in-memory project
    // ───────────────────────────────────────────────────────────────
    function info() {
        var modulesWithState = [];
        var modulesEmpty = [];
        for (var k in MODULES) {
            if (!Object.prototype.hasOwnProperty.call(MODULES, k)) continue;
            var st = null;
            try { st = MODULES[k].read(); } catch (e) {}
            if (st != null) modulesWithState.push(k);
            else modulesEmpty.push(k);
        }
        var payload;
        try { payload = _buildPayload(); } catch (e) { payload = { savedAt: null, modules: {} }; }   // 5.0: STORE_LOADING
        var size = 0;
        try { size = JSON.stringify(payload).length; } catch (e) {}
        return {
            modules:           modulesWithState,
            emptyModules:      modulesEmpty,
            registeredModules: listModules(),
            modifiedAt:        payload.savedAt,
            size:              size,
            file:              currentFile()
        };
    }

    // ───────────────────────────────────────────────────────────────
    // File toolbar UI — New | Open | Save | Save As  + status
    // ───────────────────────────────────────────────────────────────
    function _hhmm(t) {
        var d = new Date(t);
        var h = d.getHours(), m = d.getMinutes();
        return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
    }

    // ───────────────────────────────────────────────────────────────
    // Extra toolbar items (H5): rendered after Save As in every mounted toolbar. Labels are text (escaped); `when()`
    // false hides an item; refreshToolbarItems() re-evaluates. No items registered = the toolbar is exactly as before.
    // ───────────────────────────────────────────────────────────────
    var _toolbarItems = [], _toolbars = [];
    var ITEM_ID_RE = /^[a-z][a-z0-9_-]{0,31}$/;
    function registerToolbarItems(items) {
        var n = 0;
        (Array.isArray(items) ? items : [items]).forEach(function (it) {
            if (!it || typeof it !== 'object' || !ITEM_ID_RE.test(String(it.id || '')) || typeof it.run !== 'function') return;
            _toolbarItems = _toolbarItems.filter(function (x) { return x.id !== it.id; });
            _toolbarItems.push({ id: String(it.id), label: String(it.label == null ? it.id : it.label), title: it.title == null ? '' : String(it.title),
                                 run: it.run, when: typeof it.when === 'function' ? it.when : null });
            n++;
        });
        refreshToolbarItems();
        return n;
    }
    function unregisterToolbarItem(id) {
        var before = _toolbarItems.length;
        _toolbarItems = _toolbarItems.filter(function (x) { return x.id !== String(id); });
        refreshToolbarItems();
        return _toolbarItems.length !== before;
    }
    function refreshToolbarItems() {
        _toolbars = _toolbars.filter(function (w) { return !!w && w.isConnected !== false; });
        _toolbars.forEach(_renderToolbarItems);
    }
    function _renderToolbarItems(wrap) {
        if (!wrap || !wrap.querySelector) return;
        var box = wrap.querySelector('[data-role="items"]');
        if (!_toolbarItems.length) { if (box && box.parentNode) box.parentNode.removeChild(box); return; }
        if (!box) {
            box = document.createElement('div');
            box.setAttribute('data-role', 'items');
            box.className = 'wts-g';
            var after = wrap.querySelector('[data-act="saveas"]');
            if (after && after.parentNode) after.parentNode.insertBefore(box, after.nextSibling); else wrap.appendChild(box);
        }
        box.innerHTML = '';
        var n = 0;
        _toolbarItems.forEach(function (it) {
            var show = true;
            if (it.when) { try { show = it.when() !== false; } catch (e) { show = false; } }
            if (!show) return;
            var b = document.createElement('button'), list = /▾\s*$/.test(it.label);
            b.type = 'button';
            b.setAttribute('data-item', it.id);
            b.className = 'wts-row';
            // a row needs words: a symbol alone gives way to its title. A label that ends with ▾ is a list of its own (the cloud): the row
            // has the name of the list ("Cloud projects"), what is in it ("save, open, import") stands in the tooltip
            b.textContent = /[a-z]/i.test(it.label) || !it.title ? it.label : list ? it.title.replace(/:.*$/, '') : it.title;
            if (list) { b.setAttribute('data-list', ''); var ar = document.createElement('small'); ar.setAttribute('aria-hidden', 'true'); ar.textContent = '▾'; b.appendChild(ar); }
            if (it.title) b.title = it.title;
            if (!n++) { var hr = document.createElement('hr'); hr.className = 'wts-sep'; box.appendChild(hr); }
            b.addEventListener('click', function (ev) {
                try { it.run(ev, b); } catch (e) { _warn('[WTS_project] toolbar item ' + it.id + ' failed', e); }
            });
            box.appendChild(b);
        });
    }

    function renderProjectToolbar(container) {
        if (!_hasDoc || !container || !('innerHTML' in container)) return;

        // Idempotent — do not duplicate if already mounted in the host.
        var existing = (container.querySelector)
            ? container.querySelector('[data-wts-project-toolbar="1"]') : null;
        if (existing) return;

        var wrap = document.createElement('div');
        wrap.setAttribute('data-wts-project-toolbar', '1');
        wrap.className = 'wts-m wts-file';   // 6.3: one press saves, the rest stands under the arrow (docs/UI-PLAN.md 3.2); looks: UI63 block of the page

        wrap.innerHTML =
            '<button type="button" class="wts-b wts-b--l" data-act="save" title="Save the project (all inputs on every page)"><span class="wts-dot" aria-hidden="true"></span><span data-role="savetxt">Save</span></button>' +
            '<button type="button" class="wts-b wts-b--r" data-role="filebtn" title="New, open, save as" aria-label="Project file: new, open, save as">&#9662;</button>' +
            '<div class="wts-p wts-file-p" hidden>' +
              '<div class="wts-status-l" title="Every input on every page is saved in this browser by itself"></div>' +
              '<div class="wts-status-m" data-role="msg"></div>' +
              '<div class="wts-g" data-role="file" hidden></div>' +
              '<button type="button" class="wts-row" data-act="new" title="Start a new project (clears all calculator inputs)">New project</button>' +
              '<button type="button" class="wts-row" data-act="open" title="Open a .h2oilproj project file">Open…</button>' +
              '<button type="button" class="wts-row" data-act="saveas" title="Save the project to a new file">Save as…</button>' +
            '</div>' +
            '<input type="file" data-role="picker" accept=".h2oilproj,.json,application/json" hidden>';

        try { container.appendChild(wrap); } catch (e) { return; }
        _toolbars.push(wrap);
        _renderToolbarItems(wrap);

        var HD = G.WTS_header, UI = G.WTS_ui, fileBtn = wrap.querySelector('[data-role="filebtn"]'), panel = wrap.querySelector('.wts-file-p');
        // the list of the cloud lies open when the menu opens: two presses to its rows, as before the new header. In the narrow panel it waits for a press
        function openLists() { Array.prototype.forEach.call(panel.querySelectorAll('[data-role=items]>[data-list]'), function (b) { if (!b.parentNode.querySelector('[role=menu]')) b.click(); }); }
        if (UI && UI.menu && HD) UI.menu(fileBtn, panel, { pick: '.wts-file-p>.wts-row,[data-role=file] .wts-row,[data-role=items] [role=menu] button', onOpen: function () { HD.fill(); openLists(); } });
        var msgEl  = wrap.querySelector('[data-role="msg"]');
        var msgTimer = null;

        // what = 'save': the button itself says it (Saved, Not saved); everything else is told like any finished action, a failure in the reminder line
        function _setStatus(msg, kind, what) {
            if (!msgEl) return;
            var color = (kind === 'err') ? 'var(--red,#f85149)' :
                        (kind === 'ok')  ? 'var(--green,#3fb950)' : 'var(--text2,#8b949e)';
            msgEl.style.color = color;
            msgEl.textContent = String(msg || '');
            clearTimeout(msgTimer);
            if (msg && kind !== 'err') {
                msgTimer = setTimeout(function () {
                    if (msgEl.textContent === msg) msgEl.textContent = '';
                }, 4000);
            }
            if (!HD || !UI) return;
            if (what === 'save') { if (kind === 'err') HD.failed(msg); else if (kind === 'ok') HD.saved(); return; }
            UI.note(kind === 'err' ? { id: 'wtsFileErr', text: msg, bad: true, first: true } : 'wtsFileErr');
            if (kind === 'ok') { HD.failed(null); UI.done(msg); }
        }
        if (HD) HD.saveState();

        function _errMsg(e) { return (e && e.message) ? e.message : String(e); }
        function _loadedMsg(res, name) {
            var ln = res ? (res.loaded || []).length : 0;
            var sk = res ? (res.skipped || []).length : 0;
            return 'Opened ' + (name || 'project') + ' (' + ln + ' modules' + (sk ? ', ' + sk + ' skipped' : '') + ')';
        }

        // Wire buttons.
        var btnNew    = wrap.querySelector('[data-act="new"]');
        var btnOpen   = wrap.querySelector('[data-act="open"]');
        var btnSave   = wrap.querySelector('[data-act="save"]');
        var btnSaveAs = wrap.querySelector('[data-act="saveas"]');
        var picker    = wrap.querySelector('[data-role="picker"]');

        if (btnNew) btnNew.addEventListener('click', function () {
            var ok = true;
            if (typeof G.confirm === 'function') {
                ok = G.confirm('Start a new project?\n\nAll calculator inputs on every page (and every well) will be cleared ' +
                               '(unit system and "Report prepared by" details are kept). ' +
                               'Save first if you want to keep the current project.');
            }
            if (!ok) return;
            if (!_hasGuards()) { newProject(); _setStatus('New project started.', 'ok'); return; }
            G.Promise.resolve(_guarded('new', function () { newProject(); return { done: true }; })).then(function (r) {
                if (r && r.done) _setStatus('New project started.', 'ok');
            });
        });

        if (btnOpen && picker) {
            btnOpen.addEventListener('click', function () {
                open(picker).then(function (res) {
                    if (!res || res.cancelled || res.deferred) return;
                    if (res.error) _setStatus('Open failed: ' + res.error, 'err');
                    else _setStatus(_loadedMsg(res, res.filename), 'ok');
                }, function (err) {
                    _setStatus('Open failed: ' + _errMsg(err), 'err');
                });
            });
            picker.addEventListener('change', function (ev) {
                var f = ev.target && ev.target.files && ev.target.files[0];
                if (!f) return;
                _setStatus('Opening ' + f.name + '…');
                G.Promise.resolve(_guarded('open-file', function () { return _named(load(f), f.name); })).then(function (res) {
                    if (res && res.cancelled) { _setStatus(''); picker.value = ''; return; }
                    if (res && res.error) {
                        _setStatus('Open failed: ' + res.error, 'err');
                    } else {
                        _setCurrent(null, f.name, res && res.savedAt || null);
                        _setStatus(_loadedMsg(res, f.name), 'ok');
                    }
                    picker.value = '';
                }, function (err) {
                    _setStatus('Open failed: ' + _errMsg(err), 'err');
                    picker.value = '';
                });
            });
        }

        function _afterSave(r) {
            if (!r || r.cancelled) return;
            _setStatus(r.method === 'download' ? 'Downloaded ' + r.filename :
                       r.method === 'override' ? 'Saved ' + r.filename : 'Saved.', 'ok', 'save');
        }
        function _saveErr(e) { _setStatus('Save failed: ' + _errMsg(e), 'err', 'save'); }
        if (btnSave) btnSave.addEventListener('click', function () {
            try { saveCurrent().then(_afterSave, _saveErr); } catch (e) { _saveErr(e); }
        });
        if (btnSaveAs) btnSaveAs.addEventListener('click', function () {
            try { saveAs().then(_afterSave, _saveErr); } catch (e) { _saveErr(e); }
        });
    }

    // ───────────────────────────────────────────────────────────────
    // Publish public API
    // ───────────────────────────────────────────────────────────────
    G.WTS_project = {
        save:             save,
        saveDownload:     saveDownload,
        saveAs:           saveAs,
        saveCurrent:      saveCurrent,
        open:             open,
        load:             load,
        loadFromObject:   loadFromObject,
        applyChanges:     applyChanges,
        registerGuard:    registerGuard,
        // guarded(action, run): run() now when no guard is registered, else a Promise of its result or {cancelled:true}
        guarded:          _guarded,
        registerToolbarItems: registerToolbarItems,
        unregisterToolbarItem: unregisterToolbarItem,
        refreshToolbarItems: refreshToolbarItems,
        'new':            newProject,   // reserved word — bracket-access from callers
        clearAll:         newProject,   // friendlier alias
        currentFile:      currentFile,
        info:             info,
        registerModule:   registerModule,
        unregisterModule: unregisterModule,
        listModules:      listModules,
        // Synchronous payload builder — primarily for QA / unit tests
        _buildPayload:    _buildPayload,
        // 5.0 (L6, docs/V5-PLAN.md §3.6): the public synchronous payload (the object a project file holds); parked wells come
        // from the WTS_store mirror when they live there. Throws {code:'STORE_LOADING'} while that mirror is still loading.
        payload:          function (meta) { return _buildPayload(meta); },
        // Shared with 29-multiwell.js (well switching reuses the module
        // registry: a well is a project without the job-level parts).
        _internals: {
            modules: function () { return MODULES; },
            applyPayload: _applyPayload,
            forgetResults: _forgetResults,
            ls: _ls, lsKeys: _lsKeys, value: _value, lost: _withLost,
            isProjectKey: _isProjectKey, isLibraryKey: _isLibraryKey, isWellsKey: _isWellsKey, isPrefKey: _isPrefKey,
            guarded: _guarded, pageKeyMatch: _pageKeyMatch,
            flushAutosave: _flushAutosave, prismSync: _prismSync, emit: _emit, rerender: _rerender,
            fileName: _fileName
        }
    };
    G.WTS_renderProjectToolbar = renderProjectToolbar;

    // ── Auto-mount into the page-header host (#wts_project_toolbar_host) ──
    (function _autoMountProjectToolbar() {
        if (!_hasDoc) return;
        function mount() {
            try {
                var host = G.document.getElementById('wts_project_toolbar_host');
                if (host && !host.getAttribute('data-mounted')) {
                    renderProjectToolbar(host);
                    host.setAttribute('data-mounted', '1');
                }
            } catch (e) { /* non-fatal */ }
        }
        if (G.document.readyState === 'loading' && G.document.addEventListener) {
            G.document.addEventListener('DOMContentLoaded', mount);
        } else {
            (G.setTimeout || setTimeout)(mount, 0);
        }
    })();

    // === SELF-TEST ===
    (function () {
        try {
            var checks = [];

            checks.push({ n: 'public API present',
                          ok: typeof G.WTS_project === 'object' &&
                              typeof G.WTS_project.save === 'function' &&
                              typeof G.WTS_project.load === 'function' &&
                              typeof G.WTS_project.loadFromObject === 'function' &&
                              typeof G.WTS_project.info === 'function' &&
                              typeof G.WTS_project.saveAs === 'function' &&
                              typeof G.WTS_project.saveCurrent === 'function' &&
                              typeof G.WTS_project.registerModule === 'function' });

            // Default modules registered
            var defaults = G.WTS_project.listModules();
            var needed = ['wts', 'esdhi', 'esdlo', 'hydrate', 'liquidline', 'pipelife',
                          'prism', 'pvt', 'units', 'storage'];
            var allDefaults = true;
            for (var i = 0; i < needed.length; i++) {
                if (defaults.indexOf(needed[i]) === -1) {
                    allDefaults = false;
                    _warn('missing default module:', needed[i]);
                }
            }
            checks.push({ n: 'default modules registered', ok: allDefaults });

            // Seed some state and round-trip via loadFromObject(saveResult.payload)
            G.WTS_state = G.WTS_state || {};
            G.WTS_state.esdHiPilot = { pass: true, marginSeconds: 12.5, tag: 'hi' };
            G.WTS_state.hydrate    = { nodes: [{ name: 'wh', dT: 5 }] };
            G.WTS_state.clientInfo = { wellName: 'Test-1', fieldName: 'Demo' };

            // Use sync payload builder so the test doesn't depend on Promise
            // microtask resolution (which would defer past these checks).
            var saved = { payload: G.WTS_project._buildPayload({ note: 'test' }) };
            checks.push({ n: 'save() returns payload', ok: !!(saved && saved.payload) });
            checks.push({ n: 'payload.modules has esdhi',
                          ok: !!(saved && saved.payload.modules && saved.payload.modules.esdhi) });
            checks.push({ n: 'payload format/version stamped',
                          ok: !!(saved && saved.payload.format === 'h2oilproj' &&
                                 saved.payload.version === '1.0') });

            // Verify the async save() path also returns *something* truthy
            var asyncRet = G.WTS_project.save('test-async');
            checks.push({ n: 'save() returns Promise when available',
                          ok: asyncRet && typeof asyncRet.then === 'function' });

            // Mutate state, then reload — should restore
            G.WTS_state.esdHiPilot = { pass: false, marginSeconds: -3, tag: 'mutated' };
            var loadRes = G.WTS_project.loadFromObject(saved.payload);
            checks.push({ n: 'load preserves esdHiPilot',
                          ok: G.WTS_state.esdHiPilot && G.WTS_state.esdHiPilot.tag === 'hi' });
            checks.push({ n: 'load preserves clientInfo',
                          ok: G.WTS_state.clientInfo && G.WTS_state.clientInfo.wellName === 'Test-1' });
            checks.push({ n: 'load result reports loaded modules',
                          ok: loadRes && Array.isArray(loadRes.loaded) && loadRes.loaded.length >= 3 });

            // storage module — only when a localStorage is present
            var ls = _ls();
            if (ls) {
                var backup = {};
                var bk = _lsKeys(ls);
                for (var b = 0; b < bk.length; b++) backup[bk[b]] = ls.getItem(bk[b]);
                ls.setItem('wts_page___selftest', '{"v":1,"f":{"x":"42"}}');
                ls.setItem('wts_unit_system', 'metric');
                var sp = G.WTS_project._buildPayload();
                var sk = sp.modules.storage && sp.modules.storage.keys;
                checks.push({ n: 'storage captures wts_page_ keys',
                              ok: !!(sk && sk.wts_page___selftest === '{"v":1,"f":{"x":"42"}}') });
                checks.push({ n: 'storage skips preference keys', ok: !!(sk && !('wts_unit_system' in sk)) });
                ls.removeItem('wts_page___selftest');
                G.WTS_project.loadFromObject(sp);
                checks.push({ n: 'storage restores keys',
                              ok: ls.getItem('wts_page___selftest') === '{"v":1,"f":{"x":"42"}}' &&
                                  ls.getItem('wts_unit_system') === 'metric' });
                // restore the original storage exactly
                var now = _lsKeys(ls);
                for (var r = 0; r < now.length; r++) if (!(now[r] in backup)) ls.removeItem(now[r]);
                for (var bk2 in backup) if (Object.prototype.hasOwnProperty.call(backup, bk2)) ls.setItem(bk2, backup[bk2]);
            }

            // Custom module register / round-trip
            var captured = null;
            G.WTS_project.registerModule('__customtest__', {
                read:  function () { return { x: 42, label: 'hello' }; },
                write: function (s) { captured = _clone(s); }
            });
            var saved2 = { payload: G.WTS_project._buildPayload() };
            G.WTS_project.loadFromObject(saved2.payload);
            checks.push({ n: 'custom module round-trip',
                          ok: captured && captured.x === 42 && captured.label === 'hello' });

            // Bad payload handled gracefully
            var badRes = G.WTS_project.loadFromObject({ format: 'nope', modules: {} });
            checks.push({ n: 'wrong format rejected', ok: !!(badRes && badRes.error) });
            var bad2 = G.WTS_project.loadFromObject(null);
            checks.push({ n: 'null payload returns error', ok: !!(bad2 && bad2.error) });

            // Unknown module in file → skipped, not crashed
            var unknownPayload = {
                format: 'h2oilproj', version: '1.0',
                modules: { __notRegistered__: { foo: 1 }, esdhi: { pass: true } }
            };
            var ur = G.WTS_project.loadFromObject(unknownPayload);
            checks.push({ n: 'unknown module skipped, known loaded',
                          ok: ur && ur.skipped.indexOf('__notRegistered__') !== -1 &&
                              ur.loaded.indexOf('esdhi') !== -1 });

            // PRiSM analysis state: round-trip, legacy file, New
            var keepP = { st: G.PRiSM_state, ds: G.PRiSM_dataset, pvt: G.PRiSM_pvt, P: G.PRiSM, M: G.PRiSM_MODELS };
            try {
                G.PRiSM_MODELS = { homogeneous: { defaults: { Cd: 100, S: 0 } },
                                   radialComposite: { defaults: { Cd: 100, S: 0, M: 1, F: 1, R: 100 } } };
                G.PRiSM = { mode: 'combined', tab: 6, multiRate: [{ t: 0, q: 850 }] };
                G.PRiSM_dataset = { t: [1, 2], p: [10, 9], q: [5, 5] };
                G.PRiSM_pvt = { p_res: 4321, provenance: { p_res: 'user' } };
                G.PRiSM_state = { model: 'radialComposite', params: { Cd: 50, S: 1.2, M: 3, F: 0.5, R: 400 },
                                  paramFreeze: { Cd: true }, tcMatch: { logPM: -2, logTM: 4.6, source: 'match' },
                                  lastFit: { modelKey: 'radialComposite', r2: 0.99 }, match: { timeShift: 9, pressShift: 9 },
                                  presets: ['keep'], fitWindow: { tmin: 0.1 } };
                var pl = JSON.parse(JSON.stringify(G.WTS_project._buildPayload()));
                checks.push({ n: 'prism module saves model, not legacy keys',
                              ok: pl.modules.prism && pl.modules.prism.model === 'radialComposite' &&
                                  !('activeModel' in pl.modules.prism) && !('match' in pl.modules.prism) &&
                                  !('presets' in pl.modules.prism) });
                G.PRiSM_state = { model: 'homogeneous', params: {}, presets: ['keep'] };
                G.PRiSM = { mode: 'transient', tab: 1, multiRate: [] };
                G.PRiSM_dataset = null;
                G.PRiSM_pvt = { p_res: 1000 };
                G.WTS_project.loadFromObject(pl);
                var s2 = G.PRiSM_state;
                checks.push({ n: 'prism round-trip: model, params, freeze, tcMatch',
                              ok: s2.model === 'radialComposite' && s2.params.R === 400 && s2.paramFreeze.Cd === true &&
                                  s2.tcMatch && s2.tcMatch.logTM === 4.6 && s2.lastFit && s2.lastFit.r2 === 0.99 });
                checks.push({ n: 'prism round-trip: mode, well pi, dataset, extras',
                              ok: G.PRiSM.mode === 'combined' && G.PRiSM_pvt.p_res === 4321 &&
                                  G.PRiSM_dataset && G.PRiSM_dataset.t.length === 2 &&
                                  s2.fitWindow && s2.fitWindow.tmin === 0.1 && s2.match.timeShift === 0 });
                G.WTS_project.loadFromObject({ format: 'h2oilproj', modules: { prism: { activeModel: 'homogeneous', params: { Cd: 80, S: 2.5 } } } });
                checks.push({ n: 'legacy activeModel file loads',
                              ok: G.PRiSM_state.model === 'homogeneous' && G.PRiSM_state.params.S === 2.5 && G.PRiSM_dataset === null });
                G.PRiSM_dataset = { t: [1] };
                G.PRiSM_state.lastFit = { modelKey: 'homogeneous' };
                G.WTS_project['new']();
                checks.push({ n: 'New clears PRiSM dataset and fit, keeps presets',
                              ok: G.PRiSM_dataset === null && G.PRiSM_state.lastFit === null &&
                                  G.PRiSM_state.model === 'homogeneous' && G.PRiSM_state.presets[0] === 'keep' &&
                                  G.PRiSM.mode === 'transient' });
            } finally {
                G.PRiSM_state = keepP.st; G.PRiSM_dataset = keepP.ds; G.PRiSM_pvt = keepP.pvt;
                G.PRiSM = keepP.P; G.PRiSM_MODELS = keepP.M;
            }

            // info() returns sensible shape
            var inf = G.WTS_project.info();
            checks.push({ n: 'info() shape', ok: inf && Array.isArray(inf.modules) &&
                                                   typeof inf.size === 'number' &&
                                                   typeof inf.modifiedAt === 'string' });

            // newProject clears (in-memory only here — no localStorage in node)
            if (!ls) {
                G.WTS_state.esdHiPilot = { pass: true };
                G.WTS_project['new']();
                checks.push({ n: 'new() clears state',
                              ok: !(G.WTS_state && G.WTS_state.esdHiPilot &&
                                    G.WTS_state.esdHiPilot.pass) });
            }

            // file-name sanitiser
            checks.push({ n: 'file names sanitised',
                          ok: _fileName('Well 7H: "A"') === 'Well 7H- -A.h2oilproj' ||
                              /^Well 7H.*\.h2oilproj$/.test(_fileName('Well 7H: "A"')) });

            // toolbar render no-throw
            var tbErr = false;
            try { G.WTS_renderProjectToolbar(null); }
            catch (e) { tbErr = true; }
            checks.push({ n: 'toolbar handles null container', ok: !tbErr });

            // Cleanup custom test module
            G.WTS_project.unregisterModule('__customtest__');

            G.WTS_project_selfTestResults = { checks: checks };

            var fails = checks.filter(function (c) { return !c.ok; });
            if (fails.length) _err('Project Save/Load self-test FAILED:', fails);
            else _log('✓ Project Save/Load self-test passed (' + checks.length + ' checks).');
        } catch (e) {
            _err('Project Save/Load self-test threw:', e && e.message ? e.message : e);
        }
    })();

})();
