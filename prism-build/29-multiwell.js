// ════════════════════════════════════════════════════════════════════
// WTS — Layer 29b — Multi-well projects (ROADMAP §3 P3) and read-only
// snapshots (ROADMAP §3 P5a)
//
// STORAGE DESIGN
//   Every page keeps reading and writing exactly the keys it uses today —
//   those keys always belong to the ACTIVE well. The other wells are parked:
//
//     localStorage 'wts_wells'        { v:1, active:'w2', wells:[{id,name,created,modified,parent?}], tree? }
//         (5.5 L2, docs/V5X-PLAN.md C55-2 / W0-C2: `parent` = a field / pad node id and `tree` = {next:{f,p}, nodes:[{id, kind,
//         name, parent}]} are written only once a field or pad exists — a flat project's registry stays byte-equal to 5.3 (H1))
//     localStorage 'wts_well_<id>'    one JSON blob per INACTIVE well:
//         { v:1, savedAt, keys:{ <well-scoped key>: <raw string> },
//           modules:{ wts, esdhi, esdlo, hydrate, liquidline, pipelife,
//                     clientinfo, pvt, prism_dataset, prism } }
//
//   Well-scoped keys = the project keys of 29-project-save.js (wts_ / h2oil_
//   minus preferences) that are not libraries (PRiSM curves / presets /
//   column mappings), not the multi-well store itself and not job-level
//   settings (report templates, standard conditions). That covers the
//   wts_page_<route> autosaves, the legacy wts_<key> lists, Client & Well
//   Info (h2oil_client_info), the report snapshots, the simulator page
//   inputs and the PRiSM keys (wts_prism_state, wts_prism_pvt, wts_prism,
//   wts_prism_mrate …). `modules` holds the in-memory state (WTS_state,
//   PRiSM state / well / dataset) through the project file's own module
//   readers, so a switch restores exactly what Open would.
//
//   Switch A → B: flush the page autosave and PRiSM, write A's blob
//   (quota-safe WTS_lsSet — nothing is removed if that fails), take B's
//   blob out, remove A's keys, write B's keys, reset + re-apply the modules,
//   then 'wts:project-loaded' {source:'well'} (layers re-read their caches)
//   and a re-render. The one-well case never writes anything: without
//   'wts_wells' the project is a single well named after Client & Well Info.
//
//   Project files: the `wells` module carries the list and the inactive
//   blobs; `storage` and the other modules carry the active well as before.
//   A file without `wells` (older files, single-well projects) opens as one
//   well (29-project-save.js resets the list).
//
//   Key results per well for the comparison page are pulled from WTS_state
//   (live for the active well, the parked `wts` module for the others) and
//   from a small per-well cache 'wts_mw_results' refreshed on every
//   autosave, so values survive a reload without revisiting every page.
//
// PUBLIC API
//   window.WTS_wells = {
//     list() → [{id, name, active, created, modified}]     active() → id
//     switchTo(id) · create(name?, {duplicate}) · rename(id, name) · remove(id)
//     copyPage(fromId, route?)   copy one page's inputs into the active well
//     meta(id?, patch?)  per-well metadata in the job key 'wts_wells_meta' (5.0; tz for imports; not used for the hierarchy)
//     5.5 (lane L2, C55-2): tree() · addNode(kind, name, parentId?) · renameNode(id, name) · removeNode(id) · move(wellId, nodeId|null)
//       · siblings(wellId) · groupByClientField(); list() rows gain parent / pad / field when set; 'wts:well-changed' detail gains
//       action 'create'|'duplicate'|'rename'|'remove'|'switch'|'move'|'tree'|'copy'. Every data-changing action appends a 'well'
//       entry to the job journal (WTS_audit, read at call time; a switch is not journalled, OD55-4).
//     results(id?) → {gasdeliv, oilipr, rates, flareghg, h2sroe, wellkill, fit, buildup}
//     table() → {rows:[{key,label,unit}], wells:[…], cells:[[text]]}
//     renderPage(body)  (route 'wells')   renderSwitcher(host)
//   }
//   window.WTS_wellsPageExt = [{id, order, render(el)}]  (5.5 Wave 0, docs/V5X-PLAN.md §5.5-6): cards other modules add to the
//     'wells' page (5.5/L3 Batch run). renderPage gives each entry, in ascending order, its own <div data-mw-ext="id"> at the end of
//     #mw_root and calls render(el) once; an empty list adds nothing (the page is then byte-equal to 5.3). Push, never replace.
//   window.WTS_snapshot = { build(kind) → {filename, html} | null,
//                           share(kind) → Promise, sanitize(html) }
//     kind: 'page' (visible page report) | 'job' (Quick Report) | 'wells'
//
// No timers, polling or function wrapping (one-shot mount only).
// ════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    var _hasDoc = (typeof document !== 'undefined');
    var G = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : {});

    function _warn() { if (typeof console !== 'undefined' && console.warn) try { console.warn.apply(console, arguments); } catch (e) {} }

    var REG_KEY = 'wts_wells';
    var BLOB_PREFIX = 'wts_well_';
    var RESULTS_KEY = 'wts_mw_results';
    // Job-level settings shared by every well of the project.
    // 5.0 Wave 0: the metric Sm³ basis (crosscut-48-04), the site atmospheric pressure (metering-i05) and the per-well metadata
    // table are job-wide like the Std base conditions (a parked well's old copy of the basis is ignored on switch: the job value stays).
    var JOB_KEYS = { wts_report_templates: 1, wts_base_conditions: 1, wts_metric_gas_basis: 1, wts_site_patm: 1, wts_wells_meta: 1, wts_audit_journal: 1, wts_rheo_fluids: 1 };   // 5.0: the project journal is job-wide (R55-C1); 5.3: the drilling-fluid list of Cement & Completion Fluids is project-wide (XR-4)
    var META_KEY = 'wts_wells_meta';
    G.WTS_wellsPageExt = Array.isArray(G.WTS_wellsPageExt) ? G.WTS_wellsPageExt : [];   // 5.5 Wave 0: wells-page extension cards (renderPage)
    var META_MAX = 2048;   // JSON bytes per well
    // Project-file modules that hold a well's in-memory state (registry order
    // is kept by applyPayload: inputs → dataset → analysis).
    var WELL_MODULES = ['wts', 'esdhi', 'esdlo', 'hydrate', 'liquidline', 'pipelife', 'clientinfo',
                        'pvt', 'prism_dataset', 'prism'];
    // Client & Well Info fields a NEW well does not inherit.
    var CI_OWN = { well: 1, notes: 1 };
    var ID_RE = /^w[0-9]{1,6}$/;
    // 5.0 (lane L6, docs/V5-PLAN.md §3.6 / §4.6): parked wells can live in WTS_store ('well/<id>', IndexedDB with a synchronous
    // mirror) once WTS_store.migrate() has set the device marker wts_store_m1. Reads take localStorage first, then the mirror
    // (an interrupted migration is safe); writes go to the store only in store mode (marker + IndexedDB + mirror loaded), else to
    // localStorage as before. While the marker is set but the mirror is not loaded, a switch / copy / delete is refused (a miss
    // is never "an empty well"). Without IndexedDB (memory engine, the default test harness) nothing changes.
    var STORE_MARKER = 'wts_store_m1';
    var STORE_AREAS = ['well', 'prism', 'snap', 'testlog'];
    var NAME_MAX = 60;
    // 5.5 (lane L2): field / pad nodes. Ids are the kind letter + a monotonic counter (H5: never reused).
    var NODE_RE = /^[fp][0-9]{1,4}$/;
    var NODE_MAX = { field: 50, pad: 200 };
    var KIND_OF = { f: 'field', p: 'pad' };

    function _esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _num(v) { return (typeof v === 'number' && isFinite(v)) ? v : null; }
    function _parse(raw) { if (raw == null) return null; try { return JSON.parse(raw); } catch (e) { return null; } }
    function _nowISO() { return new Date().toISOString(); }
    function _I() { return (G.WTS_project && G.WTS_project._internals) || null; }
    function _ls() {
        var I = _I();
        if (I) return I.ls();
        try { return (typeof localStorage !== 'undefined') ? localStorage : null; } catch (e) { return null; }
    }
    function _keys(ls) {
        var I = _I();
        if (I) return I.lsKeys(ls);
        var out = [];
        try { for (var i = 0; i < ls.length; i++) out.push(ls.key(i)); } catch (e) {}
        return out;
    }
    // Quota-safe write (host __lsSet: evicts old report snapshots, warns once).
    function _set(k, v) {
        if (typeof G.WTS_lsSet === 'function') return G.WTS_lsSet(k, v) !== false;
        var ls = _ls();
        try { ls.setItem(k, v); return true; } catch (e) { return false; }   /* ls-raw: fallback */
    }
    // Plain write used mid-switch (no snapshot eviction into the half-swapped store).
    // H2 (docs/ACCOUNTS-PLAN.md §5.4): WTS_lsSet(k, v, {raw:true}) is the plain write (throws like setItem, no eviction) that
    // also fires the host's 'wts:ls-write'.
    function _rawSet(ls, k, v) {
        try {
            if (typeof G.WTS_lsSet === 'function') G.WTS_lsSet(k, v, { raw: true });
            else ls.setItem(k, v);   /* ls-raw: fallback */
            return true;
        } catch (e) { return false; }
    }
    function _del(ls, k) {
        if (typeof G.WTS_lsRemove === 'function') return G.WTS_lsRemove(k) !== false;
        try { ls.removeItem(k); return true; } catch (e) { return false; }   /* ls-raw: fallback */
    }
    function _isWellKey(k) {
        var I = _I();
        if (!I) return false;
        return I.isProjectKey(k) && !I.isLibraryKey(k) && !I.isWellsKey(k) && !JOB_KEYS[k];
    }
    function _emit(name, detail) {
        try {
            if (_hasDoc && typeof CustomEvent === 'function') document.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
        } catch (e) {}
    }
    function _cleanName(s) {
        return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().substring(0, NAME_MAX);
    }
    function _ciOf(raw) { var o = _parse(raw); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; }
    function _ciActive() { var ls = _ls(), I = _I(); return ls ? _ciOf(I && I.value ? I.value('h2oil_client_info') : ls.getItem('h2oil_client_info')) : {}; }

    // ───────────────────────────────────────────────────────────────
    // Well list
    // ───────────────────────────────────────────────────────────────
    function _virtualReg() {
        var nm = _cleanName(_ciActive().well) || 'Well 1';
        return { v: 1, active: 'w1', wells: [{ id: 'w1', name: nm, created: null, modified: null }], virtual: true };
    }
    function _readReg() {
        var ls = _ls();
        var o = ls ? _parse(ls.getItem(REG_KEY)) : null;
        if (!o || typeof o !== 'object' || !Array.isArray(o.wells)) return _virtualReg();
        var seen = {}, wells = [];
        o.wells.forEach(function (w) {
            if (!w || typeof w !== 'object' || !ID_RE.test(String(w.id)) || seen[w.id]) return;
            seen[w.id] = 1;
            var e = { id: String(w.id), name: _cleanName(w.name) || String(w.id),
                         created: typeof w.created === 'string' ? w.created : null,
                         modified: typeof w.modified === 'string' ? w.modified : null };
            if (typeof w.parent === 'string' && NODE_RE.test(w.parent)) e.parent = w.parent;   // 5.5 H2 (kept even when dangling: H3)
            wells.push(e);
        });
        if (!wells.length) return _virtualReg();
        var active = seen[o.active] ? String(o.active) : wells[0].id;
        var reg = { v: 1, active: active, wells: wells };
        var t = _cleanTree(o.tree);
        if (t) reg.tree = t;
        return reg;
    }
    // One registry entry / registry as stored: the 5.3 fields, then `parent` and `tree` only when set (H1 / H2).
    function _regEntry(w) {
        var e = { id: w.id, name: w.name, created: w.created, modified: w.modified };
        if (typeof w.parent === 'string' && NODE_RE.test(w.parent)) e.parent = w.parent;
        return e;
    }
    function _writeReg(reg) {
        var o = { v: 1, active: reg.active, wells: reg.wells.map(_regEntry) };
        if (reg.tree) o.tree = _cleanTree(reg.tree);
        return _set(REG_KEY, JSON.stringify(o));
    }

    // ───────────────────────────────────────────────────────────────
    // 5.5 (lane L2): field / pad hierarchy (docs/V5X-PLAN.md C55-2, H1–H8)
    // ───────────────────────────────────────────────────────────────
    function _int(v) { return (typeof v === 'number' && isFinite(v) && v >= 1 && Math.floor(v) === v) ? v : 0; }
    // A stored / loaded tree → {next:{f, p}, nodes} with valid ids, kinds, names (≤ 60), pad parents that name a kept field, the
    // 50 / 200 caps and `next` repaired to at least max existing number + 1 (H5); null when there is no tree object.
    function _cleanTree(t) {
        if (!t || typeof t !== 'object' || Array.isArray(t)) return null;
        var src = Array.isArray(t.nodes) ? t.nodes : [], seen = {}, n = { field: 0, pad: 0 }, nodes = [], maxN = { f: 0, p: 0 };
        src.forEach(function (x) {
            if (!x || typeof x !== 'object' || !NODE_RE.test(String(x.id)) || seen[x.id]) return;
            var id = String(x.id), kind = KIND_OF[id.charAt(0)];
            if (x.kind != null && x.kind !== kind) return;
            if (n[kind] >= NODE_MAX[kind]) return;
            seen[id] = kind; n[kind]++;
            maxN[id.charAt(0)] = Math.max(maxN[id.charAt(0)], +id.slice(1));
            nodes.push({ id: id, kind: kind, name: _cleanName(x.name) || id, parent: (kind === 'pad' && typeof x.parent === 'string') ? x.parent : null });
        });
        nodes.forEach(function (x) { if (x.parent && seen[x.parent] !== 'field') x.parent = null; });
        var nx = (t.next && typeof t.next === 'object') ? t.next : {};
        return { next: { f: Math.max(_int(nx.f), maxN.f + 1, 1), p: Math.max(_int(nx.p), maxN.p + 1, 1) }, nodes: nodes };
    }
    function _node(reg, id) {
        var t = reg.tree;
        if (!t || id == null) return null;
        for (var i = 0; i < t.nodes.length; i++) if (t.nodes[i].id === id) return t.nodes[i];
        return null;
    }
    function _hasNodes(reg) { return !!(reg.tree && reg.tree.nodes.length); }
    // A well's place: {pad, field} nodes (null when unassigned or when its parent names no node, H3).
    function _place(reg, w) {
        var nd = w && w.parent ? _node(reg, w.parent) : null, pad = null, field = null;
        if (nd && nd.kind === 'pad') { pad = nd; field = nd.parent ? _node(reg, nd.parent) : null; }
        else if (nd) field = nd;
        return { pad: pad, field: field };
    }
    // A parent that names no node is dropped at the next user change of the hierarchy (H3: nothing is rewritten before that).
    function _prune(reg) { reg.wells.forEach(function (w) { if (w.parent && !_node(reg, w.parent)) delete w.parent; }); }
    // Group label of a well ("Alpha · Pad 1", "Alpha", "Pad 2"), '' when unassigned.
    function _groupLabel(reg, w) {
        var p = _place(reg, w);
        if (p.pad) return (p.field ? p.field.name + ' · ' : '') + p.pad.name;
        return p.field ? p.field.name : '';
    }
    function tree() {
        var reg = _readReg(), out = { fields: [], pads: [], unassigned: [], empty: !_hasNodes(reg) }, byId = {};
        (reg.tree ? reg.tree.nodes : []).forEach(function (x) {
            if (x.kind === 'field') { byId[x.id] = { id: x.id, name: x.name, pads: [], wells: [] }; out.fields.push(byId[x.id]); }
        });
        (reg.tree ? reg.tree.nodes : []).forEach(function (x) {
            if (x.kind !== 'pad') return;
            byId[x.id] = { id: x.id, name: x.name, wells: [] };
            if (x.parent && byId[x.parent]) byId[x.parent].pads.push(byId[x.id]); else out.pads.push(byId[x.id]);
        });
        reg.wells.forEach(function (w) {
            var g = (w.parent && _node(reg, w.parent)) ? byId[w.parent] : null;
            if (g) g.wells.push(w.id); else out.unassigned.push(w.id);
        });
        return out;
    }
    // Text of a node for journal entries (C55-3: kind + name + id; names shortened so the entry keeps its ids within 200 characters).
    function _an(s) { s = String(s == null ? '' : s); return s.length > 40 ? s.slice(0, 39) + '…' : s; }
    function _nodeText(reg, nd) {
        if (!nd) return 'no field or pad (unassigned)';
        var t = nd.kind + " '" + _an(nd.name) + "' (" + nd.id + ')';
        if (nd.kind === 'pad' && nd.parent) { var f = _node(reg, nd.parent); if (f) t += " in field '" + _an(f.name) + "' (" + f.id + ')'; }
        return t;
    }
    function _wellText(w) { return "Well '" + _an(w.name) + "' (" + w.id + ')'; }
    // Per-event audit (C55-3): kind 'well' into the job journal; never fails the action (a 5.0 build refuses the kind: ignored).
    function _journal(text) {
        try {
            var A = G.WTS_audit;
            if (A && !A.NOT_BUILT && typeof A.append === 'function') return A.append({ kind: 'well', route: 'wells', text: text }, { journal: 'project' });
        } catch (e) { _warn('[WTS_wells] journal entry not written', e); }
        return null;
    }
    function _treeMsg() { return 'Device storage is full, so the well list could not be saved. Nothing was changed.'; }
    // Client & Well Info "Field / Block" follows a move (H8, the rename() rule): set only when it is empty or still shows the
    // previous field's name. Active well: h2oil_client_info; parked well: its blob's copy.
    function _syncCiField(reg, w, prevField, newField) {
        if (!newField) return false;
        var follow = function (ci) { var f = typeof ci.field === 'string' ? ci.field : ''; return !f || (prevField != null && f === prevField); };
        if (w.id === reg.active) {
            try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.flush) G.WTS_pageAutosave.flush(); } catch (e) {}
            var ci = _ciActive();
            if (!follow(ci) || ci.field === newField) return false;
            ci.field = newField;
            if (!_set('h2oil_client_info', JSON.stringify(ci))) return false;
            var sci = G.WTS_state && G.WTS_state.clientInfo;   // an older file's in-memory copy (the Quick Report prefers its fieldName)
            if (sci && typeof sci === 'object' && typeof sci.fieldName === 'string') sci.fieldName = newField;
            var pg = G.WTS_pageAutosave && G.WTS_pageAutosave.page ? G.WTS_pageAutosave.page() : null;
            if (pg === 'clientinfo' && _I()) _I().rerender();
            return true;
        }
        var b = _blob(w.id);
        if (!b) return false;
        var bci = _ciOf(b.keys.h2oil_client_info);
        if (!follow(bci) || bci.field === newField) return false;
        bci.field = newField;
        b.keys.h2oil_client_info = JSON.stringify(bci);
        return _writeBlob(w.id, JSON.stringify(b), false);
    }
    function _treeChanged(reg, action) { _emit('wts:well-changed', { id: reg.active, list: list(), action: action }); }
    function addNode(kind, name, parentId) {
        var reg = _readReg();
        if (kind !== 'field' && kind !== 'pad') return { ok: false, error: 'kind' };
        var nm = _cleanName(name);
        if (!nm) return { ok: false, error: 'name' };
        var par = null;
        if (parentId != null && parentId !== '') {
            var pn = _node(reg, String(parentId));
            if (kind !== 'pad' || !pn || pn.kind !== 'field') return { ok: false, error: 'parent' };
            par = pn.id;
        }
        if (!reg.tree) reg.tree = { next: { f: 1, p: 1 }, nodes: [] };
        reg.tree = _cleanTree(reg.tree);
        if (reg.tree.nodes.filter(function (x) { return x.kind === kind; }).length >= NODE_MAX[kind]) return { ok: false, error: 'too many' };
        var L = kind.charAt(0), id = L + reg.tree.next[L];
        if (!NODE_RE.test(id)) return { ok: false, error: 'too many' };
        reg.tree.next[L] += 1;
        reg.tree.nodes.push({ id: id, kind: kind, name: nm, parent: par });
        delete reg.virtual;
        _prune(reg);
        if (!_writeReg(reg)) return { ok: false, error: 'quota', message: _treeMsg() };
        var nd = _node(reg, id);
        _journal(kind.charAt(0).toUpperCase() + kind.slice(1) + ' added: ' + _nodeText(reg, nd));
        _treeChanged(reg, 'tree');
        return { ok: true, id: id };
    }
    function renameNode(id, name) {
        var reg = _readReg(), nd = _node(reg, String(id));
        if (!nd) return { ok: false, error: 'no such node' };
        var nm = _cleanName(name);
        if (!nm) return { ok: false, error: 'name' };
        if (nm === nd.name) return { ok: true, id: nd.id, unchanged: true };
        var old = nd.name;
        nd.name = nm;
        _prune(reg);
        if (!_writeReg(reg)) return { ok: false, error: 'quota', message: _treeMsg() };
        _journal(nd.kind.charAt(0).toUpperCase() + nd.kind.slice(1) + " '" + _an(old) + "' (" + nd.id + ") renamed to '" + _an(nm) + "'");
        _treeChanged(reg, 'tree');
        return { ok: true, id: nd.id };
    }
    // H4: a pad's wells go to its field (or become unassigned); a field's pads become field-less and its direct wells unassigned.
    function removeNode(id) {
        var reg = _readReg(), nd = _node(reg, String(id)), moved = 0;
        if (!nd) return { ok: false, error: 'no such node' };
        var txt = _nodeText(reg, nd);
        reg.wells.forEach(function (w) {
            if (w.parent !== nd.id) return;
            if (nd.kind === 'pad' && nd.parent) w.parent = nd.parent; else delete w.parent;
            moved++;
        });
        if (nd.kind === 'field') reg.tree.nodes.forEach(function (x) { if (x.parent === nd.id) x.parent = null; });
        reg.tree.nodes = reg.tree.nodes.filter(function (x) { return x.id !== nd.id; });
        _prune(reg);
        if (!_writeReg(reg)) return { ok: false, error: 'quota', message: _treeMsg() };
        _journal(nd.kind.charAt(0).toUpperCase() + nd.kind.slice(1) + ' removed: ' + txt + '; ' + moved + ' well' + (moved === 1 ? '' : 's') + ' moved up');
        _treeChanged(reg, 'tree');
        return { ok: true, id: nd.id, moved: moved };
    }
    function move(wellId, nodeId) {
        var reg = _readReg(), w = _find(reg, String(wellId));
        if (!w) return { ok: false, error: 'no such well' };
        var nd = null;
        if (nodeId != null && nodeId !== '') { nd = _node(reg, String(nodeId)); if (!nd) return { ok: false, error: 'no such node' }; }
        var prev = _place(reg, w), cur = w.parent && _node(reg, w.parent) ? w.parent : null;
        if ((nd ? nd.id : null) === cur) return { ok: true, id: w.id, unchanged: true };
        if (_storeBusy() && w.id !== reg.active) return { ok: false, error: 'busy', message: _busyMsg() };
        if (nd) w.parent = nd.id; else delete w.parent;
        w.modified = _nowISO();
        delete reg.virtual;
        _prune(reg);
        if (!_writeReg(reg)) return { ok: false, error: 'quota', message: _treeMsg() };
        var now = _place(reg, w);
        _syncCiField(reg, w, prev.field ? prev.field.name : null, now.field ? now.field.name : null);
        _journal(_wellText(w) + ' moved to ' + _nodeText(reg, nd));
        _treeChanged(reg, 'move');
        return { ok: true, id: w.id, parent: nd ? nd.id : null };
    }
    // Well ids on the same pad; for a well placed directly in a field, the other wells of that field (on its pads too); else [].
    function siblings(wellId) {
        var reg = _readReg(), w = _find(reg, String(wellId));
        if (!w) return [];
        var p = _place(reg, w);
        if (p.pad) return reg.wells.filter(function (x) { return x.id !== w.id && x.parent === p.pad.id; }).map(function (x) { return x.id; });
        if (p.field) return reg.wells.filter(function (x) { if (x.id === w.id) return false; var q = _place(reg, x); return q.field && q.field.id === p.field.id; }).map(function (x) { return x.id; });
        return [];
    }
    // One field node per distinct non-empty Client & Well Info "Field / Block" (an existing field of the same name, ignoring case, is
    // reused); the unassigned wells with that text move into it. Wells already in a field or on a pad stay where they are.
    function groupByClientField() {
        var reg = _readReg();
        if (_storeBusy()) return { ok: false, error: 'busy', message: _busyMsg() };
        try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.flush) G.WTS_pageAutosave.flush(); } catch (e) {}
        var want = [];
        reg.wells.forEach(function (w) {
            if (w.parent && _node(reg, w.parent)) return;
            var ci = w.id === reg.active ? _ciActive() : _ciOf((_blob(w.id) || { keys: {} }).keys.h2oil_client_info);
            var f = _cleanName(ci.field);
            if (f) want.push({ w: w, f: f });
        });
        if (!want.length) return { ok: true, created: [], moved: 0 };
        if (!reg.tree) reg.tree = { next: { f: 1, p: 1 }, nodes: [] };
        reg.tree = _cleanTree(reg.tree);
        var created = [], byName = {};
        reg.tree.nodes.forEach(function (x) { if (x.kind === 'field' && !byName[x.name.toLowerCase()]) byName[x.name.toLowerCase()] = x; });
        for (var i = 0; i < want.length; i++) {
            var key = want[i].f.toLowerCase(), nd = byName[key];
            if (!nd) {
                if (reg.tree.nodes.filter(function (x) { return x.kind === 'field'; }).length >= NODE_MAX.field) return { ok: false, error: 'too many' };
                nd = { id: 'f' + reg.tree.next.f, kind: 'field', name: want[i].f, parent: null };
                reg.tree.next.f += 1;
                reg.tree.nodes.push(nd);
                byName[key] = nd;
                created.push(nd.id);
            }
            want[i].w.parent = nd.id;
        }
        delete reg.virtual;
        _prune(reg);
        if (!_writeReg(reg)) return { ok: false, error: 'quota', message: _treeMsg() };
        created.forEach(function (id) { _journal('Field added: ' + _nodeText(reg, _node(reg, id)) + ' (from Client & Well Info)'); });
        _journal('Grouped by Client & Well Info field: ' + want.length + ' well' + (want.length === 1 ? '' : 's') + ' moved, ' +
                 created.length + ' new field' + (created.length === 1 ? '' : 's'));
        _treeChanged(reg, 'tree');
        return { ok: true, created: created, moved: want.length };
    }
    function _find(reg, id) { for (var i = 0; i < reg.wells.length; i++) if (reg.wells[i].id === id) return reg.wells[i]; return null; }
    function _newId(reg) {
        var n = 0;
        reg.wells.forEach(function (w) { var m = /^w(\d+)$/.exec(w.id); if (m) n = Math.max(n, +m[1]); });
        return 'w' + (n + 1);
    }
    function _uniqueName(reg, name, skipId) {
        var base = _cleanName(name) || ('Well ' + (reg.wells.length + 1));
        var taken = {};
        reg.wells.forEach(function (w) { if (w.id !== skipId) taken[w.name.toLowerCase()] = 1; });
        if (!taken[base.toLowerCase()]) return base;
        for (var i = 2; i < 1000; i++) { var c = (base.substring(0, NAME_MAX - 6) + ' (' + i + ')'); if (!taken[c.toLowerCase()]) return c; }
        return base;
    }
    function _S() { var s = G.WTS_store; return (s && !s.NOT_BUILT && typeof s.getSync === 'function' && typeof s.ready === 'function') ? s : null; }
    function _marker() { var ls = _ls(); try { return !!(ls && ls.getItem(STORE_MARKER)); } catch (e) { return false; } }
    function _storeMode() { var S = _S(); return !!(S && _marker() && S.ready() && S.engine() === 'idb'); }
    function _storeBusy() { var S = _S(); return _marker() && !(S && S.ready() && S.engine() === 'idb'); }
    function _busyMsg() { return 'Device storage is still loading the parked wells — try again in a moment. Nothing was changed.'; }
    // The raw JSON text of a parked well: localStorage first, then the store mirror.
    function _blobRaw(id) {
        var ls = _ls(), raw = null;
        try { raw = ls ? ls.getItem(BLOB_PREFIX + id) : null; } catch (e) { raw = null; }
        if (raw != null) return raw;
        var S = _S(), v = S ? S.getSync('well/' + id) : undefined;
        return typeof v === 'string' ? v : null;
    }
    // Park a well's raw blob. plain = no snapshot eviction (mid-switch / load path).
    function _writeBlob(id, raw, plain) {
        var ls = _ls();
        if (_storeMode()) {
            var S = _S();
            try { if (ls && ls.getItem(BLOB_PREFIX + id) != null) _del(ls, BLOB_PREFIX + id); } catch (e) {}   // a stale copy would win the read
            S.put('well/' + id, raw).then(function (r) {
                if (r && r.ok) return;
                if (plain) _rawSet(_ls(), BLOB_PREFIX + id, raw); else _set(BLOB_PREFIX + id, raw);   // never lose it: back to localStorage
            });
            return true;
        }
        return plain ? _rawSet(ls, BLOB_PREFIX + id, raw) : _set(BLOB_PREFIX + id, raw);
    }
    function _delBlob(id) {
        var ls = _ls(), S = _S();
        if (S) { try { S.remove('well/' + id); } catch (e) {} }
        return ls ? _del(ls, BLOB_PREFIX + id) : true;
    }
    function _blob(id) {
        var b = _parse(_blobRaw(id));
        if (!b || typeof b !== 'object') return null;
        if (!b.keys || typeof b.keys !== 'object') b.keys = {};
        if (!b.modules || typeof b.modules !== 'object') b.modules = {};
        return b;
    }

    // ───────────────────────────────────────────────────────────────
    // Key results (comparison page)
    // ───────────────────────────────────────────────────────────────
    function _ok(o) { return !!(o && typeof o === 'object' && o.ok !== false); }
    // One group per source page; a group that is present but failed is null
    // (so a newer failed calculation hides an older cached value).
    function _extract(st) {
        var r = {};
        if (!st || typeof st !== 'object') return r;
        if (st.gasdeliv) r.gasdeliv = _ok(st.gasdeliv) ? { aof: _num(st.gasdeliv.aofCn), aofLit: _num(st.gasdeliv.aofLit), n: _num(st.gasdeliv.n) } : null;
        if (st.oilipr) r.oilipr = _ok(st.oilipr) ? { J: _num(st.oilipr.J), qmax: _num(st.oilipr.qmax) } : null;
        if (st.oilgas) r.oilgas = _ok(st.oilgas) ? { oil: _num(st.oilgas.oil_stbd), gas: _num(st.oilgas.gas_mscfd), gor: _num(st.oilgas.gor) } : null;
        if (st.sepqc) r.sepqc = _ok(st.sepqc) ? { oil: _num(st.sepqc.qOilST), gas: _num(st.sepqc.qGasCorr), gor: _num(st.sepqc.gorSTCorr) } : null;
        if (st.aga3) r.aga3 = _ok(st.aga3) ? { gas: _num(st.aga3.gas_mscfd) } : null;
        if (st.flareghg) r.flareghg = { co2e_t: _num(st.flareghg.co2e_t), co2_t: _num(st.flareghg.co2_t), so2_t: _num(st.flareghg.so2_t) };
        if (st.h2sroe) r.h2sroe = { x100: _num(st.h2sroe.x100_ft), x500: _num(st.h2sroe.x500_ft) };
        if (st.wellkill) r.wellkill = { kwf: _num(st.wellkill.kwf) };
        // v3.3 Build-up Surveillance (49-calc-buildup.js publishes WTS_state.buildup)
        if (st.buildup) r.buildup = _ok(st.buildup) ? { S: _num(st.buildup.latest && st.buildup.latest.S), dS: _num(st.buildup.dS),
            alertCode: _ALERT_LABEL[st.buildup.alertCode] ? st.buildup.alertCode : null, k: _num(st.buildup.kMedian) } : null;
        // v3.4 PRiSM DFIT (59-prism-dfit-ui.js publishes WTS_state.dfit after each analysis; docs/DFIT-PLAN.md §2.3, §2.9)
        if (st.dfit) r.dfit = _dfitOf(st.dfit);
        return r;
    }
    // Active DFIT test (closure gradient, label, p_i, k) and every test of the well (zone, datum, gradients) — numbers only.
    var _DFIT_LABEL = { high: 'High', medium: 'Medium', low: 'Low', 'not-estimable': 'Not estimable' };
    function _dfitOf(d) {
        if (!d || typeof d !== 'object') return null;
        var tests = (d.tests && typeof d.tests.length === 'number') ? Array.prototype.slice.call(d.tests, 0, 12).map(function (t) {
            t = t || {};
            var kr = (t.kRange && typeof t.kRange.length === 'number' && t.kRange.length === 2) ? [_num(t.kRange[0]), _num(t.kRange[1])] : null;
            return { zone: typeof t.zone === 'string' ? t.zone.slice(0, 40) : '', datumTvd: _num(t.datumTvd), closureGrad: _num(t.closureGrad),
                     closureLabel: _DFIT_LABEL[t.closureLabel] ? t.closureLabel : null, pi: _num(t.pi), k: _num(t.k), kRange: kr };
        }) : [];
        if (d.ok === false) return tests.length ? { ok: false, tests: tests } : null;
        var c = (d.closure && typeof d.closure === 'object') ? d.closure : {};
        var hand = _num(c.hand) != null;      // set by hand: the gradient is that of the value in use, and no label of the rules belongs to it
        return { ok: true, closureGrad: _num(d.closureGrad), closureLabel: !hand && _DFIT_LABEL[c.label] ? c.label : null, closureHand: hand || undefined, closureMode: (c.mode === 'single' || c.mode === 'range') ? c.mode : 'none',
                 pi: _num(d.pi), k: _num(d.k), kLo: _num(d.kLo), kHi: _num(d.kHi), tests: tests };
    }
    function _dfitK(r) { var x = r.dfit; if (!x || !x.ok) return null; return x.k != null ? x.k : null; }
    function _dfitNote(r) { var n = r.dfit && r.dfit.tests ? r.dfit.tests.length : 0; return n > 1 ? ' (active test of ' + n + ')' : ''; }
    // Skin-alert status codes → text (the comparison row shows a label, not a number).
    var _ALERT_LABEL = { none: 'No alert', notjudged: 'Not judged', possible: 'Possible', provisional: 'Provisional', confirmed: 'Confirmed' };
    function _fitOf(fit) {
        if (!fit || typeof fit !== 'object' || !fit.phys || typeof fit.phys !== 'object') return null;
        var k = _num(fit.phys.k), S = _num(fit.phys.S);
        if (k == null && S == null) return null;
        return { k: k, S: S, model: fit.modelKey || fit.model || null, r2: _num(fit.r2 != null ? fit.r2 : fit.R2) };
    }
    function _merge(cached, live) {
        var out = {}, k;
        if (cached && typeof cached === 'object') for (k in cached) if (_own(cached, k)) out[k] = cached[k];
        for (k in live) if (_own(live, k)) out[k] = live[k];
        return out;
    }
    function _cacheOf(raw) { var c = _parse(raw); return (c && c.r && typeof c.r === 'object') ? c.r : {}; }
    var _lastCache = null;
    function _writeResultsCache() {
        var ls = _ls();
        if (!ls || !G.WTS_state) return;
        var merged = _merge(_cacheOf(ls.getItem(RESULTS_KEY)), _extract(G.WTS_state));
        var txt = JSON.stringify({ v: 1, r: merged });
        if (txt === _lastCache && ls.getItem(RESULTS_KEY) === txt) return;
        if (_set(RESULTS_KEY, txt)) _lastCache = txt;
    }
    function _pickRates(r) {
        var src = (r.oilgas && (r.oilgas.oil != null || r.oilgas.gas != null)) ? ['oilgas', 'Oil & Gas Rate'] :
                  (r.sepqc && (r.sepqc.oil != null || r.sepqc.gas != null)) ? ['sepqc', 'Separator QC'] :
                  (r.aga3 && r.aga3.gas != null) ? ['aga3', 'AGA-3'] : null;
        if (!src) return null;
        var g = r[src[0]];
        return { oil: _num(g.oil), gas: _num(g.gas), gor: _num(g.gor), source: src[1], route: src[0] };
    }
    function results(id) {
        var reg = _readReg();
        id = id || reg.active;
        if (!_find(reg, id)) return null;
        var ls = _ls(), r, fit = null, snaps = null, old = {};
        if (id === reg.active) {
            snaps = _parse(ls && ls.getItem('wts_report_snapshots'));
            r = _merge(_cacheOf(ls && ls.getItem(RESULTS_KEY)), _extract(G.WTS_state));
            var st = G.PRiSM_state;
            fit = _fitOf(st && st.lastFit) || _fitOf((_parse(ls && ls.getItem('wts_prism_state')) || {}).lastFit);
        } else {
            var b = _blob(id) || { keys: {}, modules: {} }, m = b.modules;
            snaps = _parse(b.keys.wts_report_snapshots);
            r = _merge(_cacheOf(b.keys[RESULTS_KEY]), _extract(m.wts || {}));
            fit = _fitOf(m.prism && m.prism.lastFit) || _fitOf((_parse(b.keys.wts_prism_state) || {}).lastFit);
        }
        // results an older release worked out on a page that was corrected since then (host WTS_olderResults): the table says so
        if (snaps && typeof G.WTS_olderResults === 'function') Object.keys(snaps).forEach(function (k) { if (G.WTS_olderResults(snaps[k], k) && !(id === reg.active && G.WTS_state && G.WTS_state[k])) old[k] = true; });      // the open well: a page worked out since the start is no old result
        return { old: old, gasdeliv: r.gasdeliv || null, oilipr: r.oilipr || null, rates: _pickRates(r),
                 flareghg: r.flareghg || null, h2sroe: r.h2sroe || null, wellkill: r.wellkill || null, fit: fit,
                 buildup: r.buildup || null, dfit: r.dfit || null };
    }

    // Display: canonical field units → active unit system (22-units.js).
    function _fmt(v, d) {
        if (v == null || !isFinite(v)) return '—';
        return ((typeof (typeof window !== 'undefined' ? window : globalThis).WTS_fmtNum === 'function') ? (typeof window !== 'undefined' ? window : globalThis).WTS_fmtNum(v, 0, d) : Number(v).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: d }));   // 4.7: the app number format
    }
    function _uv(v, cat, dp, impLabel) {
        if (v == null || !isFinite(v)) return '—';
        var U = G.WTS_units;
        if (cat && U && typeof U.getSystem === 'function' && U.getSystem() === 'metric' && typeof U.format === 'function') {
            var f = U.format(v, cat);
            return _fmt(f.value, dp) + (f.label ? ' ' + f.label : '');
        }
        return _fmt(v, dp) + (impLabel ? ' ' + impLabel : '');
    }
    var ROWS = [
        { key: 'aof',  label: 'Gas AOF (C & n)',         src: 'Gas Deliverability', get: function (r) { return r.gasdeliv && r.gasdeliv.aof; }, cat: 'gasRateSmall', dp: 0, imp: 'MSCFD' },
        { key: 'J',    label: 'Oil productivity index J', src: 'Oil IPR',          get: function (r) { return r.oilipr && r.oilipr.J; }, cat: 'productivityIndex', dp: 3, imp: 'STB/d/psi' },
        { key: 'qmax', label: 'Oil qmax (AOF)',          src: 'Oil IPR',            get: function (r) { return r.oilipr && r.oilipr.qmax; }, cat: 'liquidRate', dp: 0, imp: 'STB/d' },
        { key: 'k',    label: 'Permeability k (PRiSM fit)', src: 'PRiSM',           get: function (r) { return r.fit && r.fit.k; }, cat: 'permeability', dp: 2, imp: 'md' },
        { key: 'S',    label: 'Skin S (PRiSM fit)',      src: 'PRiSM',              get: function (r) { return r.fit && r.fit.S; }, cat: null, dp: 2, imp: '' },
        { key: 'oil',  label: 'Oil rate',                src: 'rates',              get: function (r) { return r.rates && r.rates.oil; }, cat: 'liquidRate', dp: 0, imp: 'STB/d' },
        { key: 'gas',  label: 'Gas rate',                src: 'rates',              get: function (r) { return r.rates && r.rates.gas; }, cat: 'gasRateSmall', dp: 0, imp: 'MSCFD' },
        { key: 'gor',  label: 'GOR',                     src: 'rates',              get: function (r) { return r.rates && r.rates.gor; }, cat: 'gor', dp: 0, imp: 'SCF/STB' },
        { key: 'co2e', label: 'Flare emissions CO₂e',    src: 'Flare Emissions',    get: function (r) { return r.flareghg && r.flareghg.co2e_t; }, cat: null, dp: 2, imp: 't' },
        { key: 'roe100', label: 'H₂S ROE 100 ppm',        src: 'H₂S ROE',           get: function (r) { return r.h2sroe && r.h2sroe.x100; }, cat: 'length', dp: 0, imp: 'ft' },
        { key: 'roe500', label: 'H₂S ROE 500 ppm',        src: 'H₂S ROE',           get: function (r) { return r.h2sroe && r.h2sroe.x500; }, cat: 'length', dp: 0, imp: 'ft' },
        { key: 'kwf',  label: 'Kill fluid weight',       src: 'Well Kill',          get: function (r) { return r.wellkill && r.wellkill.kwf; }, cat: 'densityLiquid', dp: 2, imp: 'ppg' },
        { key: 'buS',  label: 'Latest skin (build-up surveillance)', src: 'Build-up Surveillance', get: function (r) { return r.buildup && r.buildup.S; }, cat: null, dp: 2, imp: '' },
        { key: 'buDS', label: 'Skin change vs baseline', src: 'Build-up Surveillance', get: function (r) { return r.buildup && r.buildup.dS; }, cat: null, dp: 2, imp: '' },
        { key: 'buAlert', label: 'Skin alert',           src: 'Build-up Surveillance', get: function (r) { return r.buildup && r.buildup.alertCode; }, text: function (v) { return _ALERT_LABEL[v] || '—'; } },
        { key: 'buK',  label: 'Permeability k (build-up median)', src: 'Build-up Surveillance', get: function (r) { return r.buildup && r.buildup.k; }, cat: 'permeability', dp: 2, imp: 'md' },
        // PRiSM DFIT is field-unit only (docs/DFIT-PLAN.md §7.15): no unit category, values in psi/ft, psia and md
        { key: 'dfGrad', label: 'Closure gradient (DFIT)', src: 'PRiSM DFIT', get: function (r) { return r.dfit && r.dfit.ok ? r.dfit.closureGrad : null; },
          text: function (v, r) { return v == null ? '—' : _fmt(v, 3) + ' psi/ft' + _dfitNote(r); } },
        { key: 'dfLabel', label: 'Closure label (DFIT)', src: 'PRiSM DFIT', get: function (r) { return r.dfit && r.dfit.ok ? (r.dfit.closureHand ? 'hand' : r.dfit.closureLabel) : null; },
          text: function (v, r) { return v === 'hand' ? 'Set by hand' : v ? _DFIT_LABEL[v] + (r.dfit.closureMode === 'range' ? ' (range)' : '') : '—'; } },
        { key: 'dfPi', label: 'Reservoir pressure p_i (DFIT)', src: 'PRiSM DFIT', get: function (r) { return r.dfit && r.dfit.ok ? r.dfit.pi : null; },
          text: function (v) { return v == null ? '—' : _fmt(v, 0) + ' psia'; } },
        { key: 'dfK', label: 'Permeability k (DFIT after-closure)', src: 'PRiSM DFIT', get: _dfitK,
          text: function (v, r) { var x = r.dfit; var p3 = function (n) { return Number(n).toPrecision(3); }; if (v != null) return p3(v) + ' md'; return (x && x.ok && x.kLo != null && x.kHi != null) ? p3(x.kLo) + '–' + p3(x.kHi) + ' md' : '—'; } }
    ];
    var OLD_ROUTE = { co2e: 'flareghg', roe100: 'h2sroe', roe500: 'h2sroe', kwf: 'wellkill' };      // the pages whose results can be of an older release; the rates name theirs
    // Comparison table: one row per result, one column per well.
    function table() {
        var reg = _readReg();
        var wells = reg.wells.map(function (w) { return { id: w.id, name: w.name, active: w.id === reg.active, r: results(w.id) || {} }; });
        var cells = ROWS.map(function (row) {
            return wells.map(function (w) { var v = row.get(w.r), o = v != null && w.r.old && w.r.old[row.src === 'rates' ? w.r.rates && w.r.rates.route : OLD_ROUTE[row.key]]; return row.text ? row.text(v, w.r) : _uv(v == null ? null : v, row.cat, row.dp, row.imp) + (o ? ' (older release)' : ''); });
        });
        var srcRow = wells.map(function (w) { return (w.r.rates && w.r.rates.source) || '—'; });
        var out = { rows: ROWS.map(function (r) { return { key: r.key, label: r.label, src: r.src }; }), wells: wells, cells: cells, rateSource: srcRow };
        // 5.5: field / pad of each well (a header row on the page and the snapshot), only when a field or pad exists
        if (_hasNodes(reg)) out.groups = reg.wells.map(function (w) { return _groupLabel(reg, w) || '—'; });
        return out;
    }

    // ───────────────────────────────────────────────────────────────
    // Capture / restore the active well
    // ───────────────────────────────────────────────────────────────
    function _persistPrism() {
        try { if (typeof G.PRiSM_saveState === 'function' && G.PRiSM_state) G.PRiSM_saveState(); } catch (e) {}
        var pvt = G.PRiSM_pvt, ls = _ls();
        if (ls && pvt && typeof pvt === 'object') {
            var copy = {};
            for (var k in pvt) if (_own(pvt, k) && k !== '_computed') copy[k] = pvt[k];
            try { (typeof WTS_lsSet === 'function' ? WTS_lsSet('wts_prism_pvt', JSON.stringify(copy), { raw: true }) : ls.setItem('wts_prism_pvt', JSON.stringify(copy))); } catch (e) {}   /* ls-raw: fallback */
        }
    }
    function _capture(opts) {
        var I = _I(), ls = _ls();
        var light = !!(opts && opts.light);
        // light (captureWell): flush the page only when it has unsaved edits and leave the results cache alone, so two
        // captures with no edit between them are equal apart from savedAt (docs/ACCOUNTS-PLAN.md H13, §6.1)
        var PA = G.WTS_pageAutosave;
        if (light && PA && typeof PA.flushIfDirty === 'function') { try { PA.flushIfDirty(); } catch (e) {} } else I.flushAutosave();
        _persistPrism();
        if (!light) _writeResultsCache();
        var keys = {}, all = I.lost ? I.lost(_keys(ls)) : _keys(ls);
        for (var i = 0; i < all.length; i++) {
            if (!_isWellKey(all[i])) continue;
            var v = null;
            try { v = I.value ? I.value(all[i]) : ls.getItem(all[i]); } catch (e) {}   // 6.3: a text that did not fit into the storage is newer than the stored one
            if (v != null) keys[all[i]] = String(v);
        }
        var M = I.modules(), mods = {};
        WELL_MODULES.forEach(function (name) {
            if (!M[name]) return;
            try { var st = M[name].read(); if (st != null) mods[name] = st; }
            catch (e) { _warn('[WTS_wells] could not read ' + name, e); }
        });
        return { v: 1, savedAt: _nowISO(), keys: keys, modules: mods };
    }
    function _clearActive(ls) {
        var I = _I(), all = _keys(ls);
        (I && I.lost ? I.lost(all, true) : all).filter(_isWellKey).forEach(function (k) { _del(ls, k); });
    }
    // In-memory state back to "no well loaded" (keeps the unit system).
    function _resetMemory() {
        var M = _I().modules();
        if (_I().forgetResults) _I().forgetResults();      // WTS_state and the results beside it (simulator …)
        try { if (Array.isArray(G._genMotors)) G._genMotors = []; } catch (e) {}
        ['pvt', 'prism_dataset', 'prism'].forEach(function (name) {
            if (M[name]) try { M[name].write(null); } catch (e) { _warn('[WTS_wells] reset ' + name, e); }
        });
    }
    function _writeKeys(ls, keys) {
        var failed = [];
        for (var k in keys) {
            if (!_own(keys, k) || typeof keys[k] !== 'string' || !_isWellKey(k)) continue;
            if (!_rawSet(ls, k, keys[k])) failed.push(k);
        }
        return failed;
    }
    function _applyModules(mods) {
        var I = _I();
        I.applyPayload({ format: 'h2oilproj', modules: mods || {} });
    }
    function _after(source, id) {
        var I = _I();
        _lastCache = null;
        try { I.prismSync(source); } catch (e) {}
        I.emit('wts:project-loaded', { loaded: WELL_MODULES.slice(), skipped: [], source: 'well', well: id });
        _emit('wts:well-changed', { id: id, list: list(), action: AFTER_ACTION[source] || 'switch' });
        I.rerender();
    }
    var AFTER_ACTION = { 'well-switch': 'switch', 'well-new': 'create', 'well-duplicate': 'duplicate' };   // 5.5: detail.action
    function _cancelAutosave() {
        try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.cancel) G.WTS_pageAutosave.cancel(); } catch (e) {}
    }
    function _quotaMsg() {
        return 'Device storage is full, so the current well could not be parked. Nothing was changed. ' +
               'Press Save to keep a copy, then delete a well or unused data.';
    }
    // Park the active well in its blob (quota-safe). Returns the capture or null.
    function _park(reg) {
        var cur = _capture();
        var w = _find(reg, reg.active);
        if (w) w.modified = cur.savedAt;
        if (!_writeBlob(reg.active, JSON.stringify(cur), false)) return null;
        return cur;
    }

    // captureWell(id) (H13) → the _capture() shape {v, savedAt, keys, modules} for any well: the active one from live
    // storage and modules, a parked one from its blob (a copy); null for an unknown id. Writes nothing but the pending
    // page edits and the PRiSM state the active capture always flushes.
    function captureWell(id) {
        if (!_I()) return null;
        var reg = _readReg();
        id = id == null ? reg.active : String(id);
        if (id === reg.active || (!reg.wells.length && id === reg.active)) return _capture({ light: true });
        if (!_find(reg, id)) return null;
        var b = _blob(id);
        return b ? JSON.parse(JSON.stringify(b)) : null;
    }

    function list() {
        var reg = _readReg();
        return reg.wells.map(function (w) {
            var r = { id: w.id, name: w.name, active: w.id === reg.active, created: w.created, modified: w.modified };
            var p = _place(reg, w);   // 5.5: only when set (a dangling parent reads as unassigned, H3)
            if (p.pad || p.field) { r.parent = w.parent; if (p.pad) r.pad = p.pad.name; if (p.field) r.field = p.field.name; }
            return r;
        });
    }
    function active() { return _readReg().active; }

    // 5.0 Wave 0 (docs/V5-PLAN.md §3.9 item 3): per-well metadata, additive. meta(id?) → a copy of the well's object ({} when none);
    // meta(id, patch) merges plain JSON values (null removes a field) into the job-wide key 'wts_wells_meta' = {<id>: {…}} and returns
    // {ok, meta}. Known field: tz = the site time zone '+hh:mm' / '-hh:mm' (L2 import). Nothing is written for a read or an unknown id.
    function meta(id, patch) {
        var reg = _readReg();
        id = String(id || reg.active);
        if (!_find(reg, id)) return patch === undefined ? {} : { ok: false, error: 'no such well' };
        var ls = _ls();
        var all = ls ? _parse(ls.getItem(META_KEY)) : null;
        if (!all || typeof all !== 'object' || Array.isArray(all)) all = {};
        var cur = (all[id] && typeof all[id] === 'object' && !Array.isArray(all[id])) ? all[id] : {};
        if (patch === undefined) return JSON.parse(JSON.stringify(cur));
        if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return { ok: false, error: 'patch must be an object' };
        var next = JSON.parse(JSON.stringify(cur));
        for (var k in patch) {
            if (!_own(patch, k) || !/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(k)) continue;
            var v = patch[k];
            if (v === null) { delete next[k]; continue; }
            if (k === 'tz' && !(typeof v === 'string' && /^[+-](0\d|1[0-4]):[0-5]\d$/.test(v))) return { ok: false, error: 'tz must be +hh:mm' };
            try { next[k] = JSON.parse(JSON.stringify(v)); } catch (e) { return { ok: false, error: 'not JSON' }; }
        }
        if (JSON.stringify(next).length > META_MAX) return { ok: false, error: 'meta too big' };
        if (Object.keys(next).length) all[id] = next; else delete all[id];
        var ok = Object.keys(all).length ? _set(META_KEY, JSON.stringify(all)) : (ls ? _del(ls, META_KEY) : true);
        return { ok: ok !== false, meta: JSON.parse(JSON.stringify(next)) };
    }

    // 6.3: an open entry is finished first; waiting cells of a running model are taken back and the new well says which
    function _left() { try { return G.WTS_ui && G.WTS_ui.settle ? G.WTS_ui.settle(true) : null; } catch (e) { return null; } }
    function switchTo(id) {
        if (String(id) === _readReg().active) return _switchTo(id);
        var left = _left(), r = _switchTo(id);
        if (left && r.ok) G.WTS_ui.done(left);
        return r;
    }
    function _switchTo(id) {
        if (!_I()) return { ok: false, error: 'unavailable' };
        var reg = _readReg(), ls = _ls();
        id = String(id);
        if (!_find(reg, id)) return { ok: false, error: 'no such well' };
        if (id === reg.active) return { ok: true, unchanged: true };
        if (_storeBusy()) return { ok: false, error: 'busy', message: _busyMsg() };
        var targetRaw = _blobRaw(id);
        var target = _parse(targetRaw) || {};
        if (!target.keys || typeof target.keys !== 'object') target.keys = {};
        if (!target.modules || typeof target.modules !== 'object') target.modules = {};
        var from = reg.active;
        var cur = _park(reg);
        if (!cur) return { ok: false, error: 'quota', message: _quotaMsg() };
        _cancelAutosave();
        _delBlob(id);
        _clearActive(ls);
        _resetMemory();
        var failed = _writeKeys(ls, target.keys);
        if (failed.length) {
            // Roll back: the target stays parked, the previous well comes back.
            _clearActive(ls);
            if (targetRaw != null) _writeBlob(id, targetRaw, true);
            _writeKeys(ls, cur.keys).forEach(function (k) { if (G.WTS_lsLost) G.WTS_lsLost.put(k, cur.keys[k]); });   // 6.3: kept for this session
            _delBlob(from);
            _resetMemory();
            _applyModules(cur.modules);
            _after('well-switch', from);
            return { ok: false, error: 'quota', message: 'Device storage is full — could not open that well. Nothing was lost.' };
        }
        reg.active = id;
        delete reg.virtual;
        _writeReg(reg);
        _applyModules(target.modules);
        _after('well-switch', id);
        return { ok: true, id: id };
    }

    function create(name, opts) {
        if (!_I()) return { ok: false, error: 'unavailable' };
        var left = _left();
        opts = opts || {};
        var reg = _readReg(), ls = _ls();
        if (_storeBusy()) return { ok: false, error: 'busy', message: _busyMsg() };
        var nm = _uniqueName(reg, name || ((opts.duplicate ? _find(reg, reg.active).name + ' copy' : 'Well ' + (reg.wells.length + 1))));
        // 5.5 H7: a duplicate keeps the source's place; a new well goes to the active well's pad (only when that is a pad)
        var src = _find(reg, reg.active), srcPlace = _place(reg, src);
        var par = opts.duplicate ? (srcPlace.pad || srcPlace.field ? src.parent : null) : (srcPlace.pad ? srcPlace.pad.id : null);
        var cur = _park(reg);
        if (!cur) return { ok: false, error: 'quota', message: _quotaMsg() };
        var id = _newId(reg), now = _nowISO();
        reg.wells.forEach(function (w) { if (!w.created) w.created = now; });
        _cancelAutosave();
        if (opts.duplicate) {
            var ci = _ciActive();
            ci.well = nm;
            _rawSet(ls, 'h2oil_client_info', JSON.stringify(ci));
            if (G.WTS_state && G.WTS_state.clientInfo && typeof G.WTS_state.clientInfo === 'object') G.WTS_state.clientInfo.wellName = nm;
        } else {
            _clearActive(ls);
            _resetMemory();
            var ciPrev = _ciOf(cur.keys.h2oil_client_info), keep = {};
            for (var k in ciPrev) if (_own(ciPrev, k) && !CI_OWN[k]) keep[k] = ciPrev[k];
            keep.well = nm;
            _rawSet(ls, 'h2oil_client_info', JSON.stringify(keep));
        }
        var nw = { id: id, name: nm, created: now, modified: now };
        if (par) nw.parent = par;
        reg.wells.push(nw);
        reg.active = id;
        delete reg.virtual;
        var wrote = _writeReg(reg);
        if (!wrote) _warn('[WTS_wells] could not write the well list');
        _after(opts.duplicate ? 'well-duplicate' : 'well-new', id);
        if (wrote) _journal(_wellText(nw) + (opts.duplicate ? ' duplicated from ' + _wellText(src) : ' created') + (par ? ' on ' + _nodeText(reg, _node(reg, par)) : ''));
        if (left) G.WTS_ui.done(left);
        return { ok: true, id: id, name: nm };
    }

    function rename(id, name) {
        var reg = _readReg();
        id = String(id || reg.active);
        var w = _find(reg, id);
        if (!w) return { ok: false, error: 'no such well' };
        var nm = _uniqueName(reg, name, id);
        if (!_cleanName(name)) return { ok: false, error: 'empty name' };
        var old = w.name, ls = _ls();
        w.name = nm;
        w.modified = _nowISO();
        delete reg.virtual;
        // Client & Well Info follows when it still shows the old name.
        if (id === reg.active) {
            try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.flush) G.WTS_pageAutosave.flush(); } catch (e) {}
            var ci = _ciActive();
            if (!ci.well || ci.well === old) {
                ci.well = nm;
                _set('h2oil_client_info', JSON.stringify(ci));
                var pg = G.WTS_pageAutosave && G.WTS_pageAutosave.page ? G.WTS_pageAutosave.page() : null;
                if (pg === 'clientinfo' || pg === 'wells') _I() && _I().rerender();
            }
        } else {
            var b = _blob(id);
            if (b) {
                var bci = _ciOf(b.keys.h2oil_client_info);
                if (!bci.well || bci.well === old) { bci.well = nm; b.keys.h2oil_client_info = JSON.stringify(bci); _writeBlob(id, JSON.stringify(b), false); }
            }
        }
        var wrote = _writeReg(reg);
        _emit('wts:well-changed', { id: reg.active, list: list(), action: 'rename' });
        if (wrote && nm !== old) _journal("Well '" + _an(old) + "' (" + id + ") renamed to '" + _an(nm) + "'");
        return { ok: true, id: id, name: nm };
    }

    function remove(id) {
        if (!_I()) return { ok: false, error: 'unavailable' };
        var reg = _readReg();
        id = String(id || reg.active);
        if (!_find(reg, id)) return { ok: false, error: 'no such well' };
        if (reg.wells.length < 2) return { ok: false, error: 'last well', message: 'A project always has at least one well. Use New project (▾ beside Save) to clear it.' };
        var gone = _find(reg, id), goneText = _wellText(gone), gonePlace = gone.parent && _node(reg, gone.parent) ? _nodeText(reg, _node(reg, gone.parent)) : '';
        if (_storeBusy()) return { ok: false, error: 'busy', message: _busyMsg() };
        if (id === reg.active) {
            var idx = 0;
            for (var i = 0; i < reg.wells.length; i++) if (reg.wells[i].id === id) idx = i;
            var next = reg.wells[idx === 0 ? 1 : idx - 1].id;
            var sw = switchTo(next);
            if (!sw.ok) return sw;
            reg = _readReg();
        }
        _delBlob(id);
        var S0 = _S();
        if (S0) { try { S0.remove('prism/' + id); S0.remove('testlog/' + id); } catch (e) {} }
        try {   // 5.0: its metadata goes with it (an id can be reused by the next create)
            var mAll = _parse(_ls().getItem(META_KEY));
            if (mAll && typeof mAll === 'object' && _own(mAll, id)) {
                delete mAll[id];
                if (Object.keys(mAll).length) _set(META_KEY, JSON.stringify(mAll)); else _del(_ls(), META_KEY);
            }
        } catch (e) {}
        reg.wells = reg.wells.filter(function (w) { return w.id !== id; });
        var wrote = _writeReg(reg);
        _emit('wts:well-changed', { id: reg.active, list: list(), action: 'remove' });
        if (wrote) _journal(goneText + ' deleted' + (gonePlace ? ' (was on ' + gonePlace + ')' : ''));
        if (G.WTS_pageAutosave && G.WTS_pageAutosave.page && G.WTS_pageAutosave.page() === 'wells') _I().rerender();
        return { ok: true, id: id, active: reg.active };
    }

    // Keys holding one page's inputs: the universal autosave record plus the
    // legacy per-calculator lists of that page (one table, in 29-project-save.js).
    var NO_COPY = { home: 1, wells: 1, releasenotes: 1, gaevents: 1, privacy: 1, account: 1 };
    function _isPrismRoute(r) { return r === 'prism' || r === 'dca' || r === 'pta'; }
    function _pageKeyMatch(route, k) { var I = _I(); return !!(I && I.pageKeyMatch && I.pageKeyMatch(route, k)); }
    function copyPage(fromId, route) {
        if (!_I()) return { ok: false, error: 'unavailable' };
        var reg = _readReg(), ls = _ls();
        route = String(route || (G.WTS_pageAutosave && G.WTS_pageAutosave.page ? G.WTS_pageAutosave.page() : '') || '');
        if (!route || NO_COPY[route]) return { ok: false, error: 'no inputs on this page' };
        if (!_find(reg, fromId) || fromId === reg.active) return { ok: false, error: 'choose another well' };
        if (_storeBusy()) return { ok: false, error: 'busy', message: _busyMsg() };
        var b = _blob(fromId);
        if (!b) return { ok: false, error: 'that well has no saved inputs' };
        _cancelAutosave();
        var copied = [];
        if (route === 'clientinfo') {
            var src = _ciOf(b.keys.h2oil_client_info), dst = _ciActive();
            for (var k in src) if (_own(src, k) && k !== 'well') dst[k] = src[k];
            if (_set('h2oil_client_info', JSON.stringify(dst))) copied.push('h2oil_client_info');
        } else if (_isPrismRoute(route)) {
            var pv = _parse(b.keys.wts_prism_pvt) || b.modules.pvt;
            var M = _I().modules();
            if (pv && typeof pv === 'object' && M.pvt) {
                M.pvt.write(pv);
                _persistPrism();
                copied.push('wts_prism_pvt');
                try { _I().prismSync('well-copy'); } catch (e) {}
            }
        } else {
            for (var key in b.keys) {
                if (!_own(b.keys, key) || !_pageKeyMatch(route, key) || !_isWellKey(key)) continue;
                if (_set(key, b.keys[key])) copied.push(key);
            }
        }
        if (copied.length) {
            var fw = _find(reg, fromId), tw = _find(reg, reg.active);
            _journal("Inputs of page '" + _an(route) + "' copied from " + _wellText(fw) + ' into ' + _wellText(tw));
            _emit('wts:well-changed', { id: reg.active, list: list(), action: 'copy' });
            _I().rerender();
        }
        return { ok: copied.length > 0, copied: copied, error: copied.length ? null : 'that well has no inputs for this page' };
    }

    // ───────────────────────────────────────────────────────────────
    // Project-file module `wells`
    // ───────────────────────────────────────────────────────────────
    var _loadWarnings = [];
    // Open / New: the previous project's wells, and its per-well store data, go (5.0: well/, prism/, snap/, testlog/ too).
    function _removeWellsKeys(ls) {
        _keys(ls).forEach(function (k) { if (k === REG_KEY || k.indexOf(BLOB_PREFIX) === 0) _del(ls, k); });
        var S = _S();
        if (S && typeof S.clear === 'function') { try { S.clear(STORE_AREAS); } catch (e) {} }
    }
    function _registerModule() {
        if (!G.WTS_project || typeof G.WTS_project.registerModule !== 'function') return;
        G.WTS_project.registerModule('wells', {
            read: function () {
                var ls = _ls();
                if (!ls || ls.getItem(REG_KEY) == null) return null;       // single well: nothing extra
                // parked wells in IndexedDB but the mirror not loaded: refuse rather than save a project without them
                // (_buildPayload checks first and throws STORE_LOADING; this is the second guard)
                if (_storeBusy()) throw new Error('STORE_LOADING');
                var reg = _readReg();
                if (reg.virtual) return null;
                var out = { v: 1, active: reg.active, wells: reg.wells.map(function (w) {
                    var e = { id: w.id, name: w.name, created: w.created, modified: w.modified,
                             data: w.id === reg.active ? null : _blob(w.id) };
                    if (w.parent) e.parent = w.parent;   // 5.5 H2: only when set
                    return e;
                }) };
                if (reg.tree) out.tree = _cleanTree(reg.tree);
                return out;
            },
            write: function (state) {
                var ls = _ls();
                if (!ls) return;
                _removeWellsKeys(ls);
                _lastCache = null;
                _loadWarnings = [];
                if (state === null || !state || typeof state !== 'object' || !Array.isArray(state.wells)) return;
                var wells = [], seen = {};
                state.wells.forEach(function (w) {
                    if (!w || !ID_RE.test(String(w.id)) || seen[w.id]) return;
                    seen[w.id] = 1;
                    var e = { id: String(w.id), name: _cleanName(w.name) || String(w.id),
                                 created: typeof w.created === 'string' ? w.created : null,
                                 modified: typeof w.modified === 'string' ? w.modified : null, data: w.data };
                    if (typeof w.parent === 'string' && NODE_RE.test(w.parent)) e.parent = w.parent;   // 5.5 H2
                    wells.push(e);
                });
                if (!wells.length) return;
                var act = seen[state.active] ? String(state.active) : wells[0].id;
                var keepWells = [];
                wells.forEach(function (w) {
                    if (w.id !== act) {
                        var d = (w.data && typeof w.data === 'object') ? w.data : { v: 1, keys: {}, modules: {} };
                        // Plain write: a quota eviction here would mix report snapshots of two sessions.
                        if (!_writeBlob(w.id, JSON.stringify(d), true)) { _loadWarnings.push(w.name); return; }
                    }
                    keepWells.push(_regEntry(w));
                });
                if (_loadWarnings.length) _warn('[WTS_wells] storage full — not loaded: ' + _loadWarnings.join(', '));
                var newReg = { active: act, wells: keepWells }, t = _cleanTree(state.tree);
                if (t) newReg.tree = t;
                // 5.5 H3: a parent that names no node reads as unassigned and is reported; it is kept until the next user change
                keepWells.forEach(function (w) {
                    if (w.parent && !_node(newReg, w.parent)) _loadWarnings.push(w.name + ': field / pad ' + w.parent + ' not found — shown as unassigned');
                });
                _writeReg(newReg);
            }
        });
    }
    _registerModule();

    // ───────────────────────────────────────────────────────────────
    // Read-only snapshot (P5a)
    // ───────────────────────────────────────────────────────────────
    var CSP = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'";
    // Static HTML only: no scripts, event handlers, forms, frames or
    // script URLs; a Content-Security-Policy that forbids scripts anyway.
    function sanitize(html) {
        var s = String(html == null ? '' : html);
        s = s.replace(/<script\b[\s\S]*?<\/script\s*>/gi, '').replace(/<\/?script\b[^>]*>/gi, '');
        s = s.replace(/<(iframe|object|embed|form|textarea|select|button|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, '');
        s = s.replace(/<\/?(iframe|object|embed|form|input|button|textarea|select|option|base|link|meta|noscript|template|frame|frameset|applet)\b[^>]*>/gi, '');
        s = s.replace(/<[a-zA-Z][^>]*>/g, function (tag) {
            return tag
                .replace(/\s(on[a-z]+|srcdoc|formaction)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
                .replace(/\s(href|src|xlink:href|action|background|poster)\s*=\s*("|')\s*(?:javascript|vbscript|data:(?!image\/(?:png|jpe?g|gif|webp)))[^"']*\2/gi, '')
                .replace(/\s(href|src|xlink:href)\s*=\s*(?:javascript|vbscript):[^\s>]*/gi, '');
        });
        return s;
    }
    function _stamp() {
        var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
    }
    function _wrapDoc(title, bodyHtml, sub) {
        if (typeof G.buildReportHTML === 'function') {
            try { return G.buildReportHTML(title, bodyHtml, sub); } catch (e) { _warn('[WTS_snapshot] report builder failed', e); }
        }
        return '<!DOCTYPE html><html><head><title>' + _esc(title) + '</title><style>body{font-family:Arial,sans-serif;color:#1f2328;max-width:860px;margin:0 auto;padding:24px}' +
               'table{border-collapse:collapse;width:100%}th,td{border:1px solid #d0d7de;padding:5px 8px;text-align:left}</style></head><body><h1>' +
               _esc(title) + '</h1><p>' + _esc(sub || '') + '</p>' + bodyHtml + '</body></html>';
    }
    function _wellsBody() {
        var t = table(), X = G.WTS_reportTable, head = ['Result'].concat(t.wells.map(function (w) { return w.name + (w.active ? ' (active)' : ''); })),
            rows = (t.groups ? [['Field / pad'].concat(t.groups)] : []).concat(t.rows.map(function (r, i) { return [r.label].concat(t.cells[i]); }), [['Rate source'].concat(t.rateSource)]);
        // 6.5: the shared table of the reports: one column per well, so many wells are printed in parts that fit the paper
        var tbl = X && X.html ? X.html({ head: head, rows: rows.map(function (r) { return r.map(function (c, k) { return { t: c, b: k === 0 }; }); }) })
            : '<div class="rp-tblwrap"><table class="rp-tbl"><thead><tr>' + head.map(function (c) { return '<th>' + _esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
              rows.map(function (r) { return '<tr>' + r.map(function (c, k) { return '<td' + (k ? '' : ' class="b"') + '>' + _esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
        var h = '<section class="rp-sec rp-out"><h2>Key results per well</h2>' + tbl + '</section>';
        h += '<div class="rp-note n-blue"><b>Notes</b>Each value is the last calculation saved for that well (Gas Deliverability, Oil IPR, PRiSM last fit, ' +
             'Oil &amp; Gas Rate / Separator QC / AGA-3, Flare Emissions, H₂S ROE, Well Kill). “—” = not calculated for that well.</div>';
        return { html: h, n: t.wells.length };
    }
    function build(kind) {
        kind = kind || 'job';
        var parts = null, name;
        var ci = _ciActive();
        var R = G.WTS_reportParts || {};
        if (kind === 'wells') {
            var wb = _wellsBody();
            var who = [ci.client, ci.field].filter(Boolean).join(' · ');
            parts = { title: 'Well Comparison', html: wb.html, subtitle: (who ? who + ' · ' : '') + wb.n + ' well' + (wb.n === 1 ? '' : 's') };
            name = (ci.field || ci.client || 'project') + '-wells';
        } else if (kind === 'page') {
            parts = (typeof R.page === 'function') ? R.page() : null;
            name = (ci.well || 'well') + '-' + (parts ? parts.title : 'page');
        } else {
            // the job report of the default template; when that template has nothing captured (it lists other
            // calculators) fall back to every captured calculator, then to the page on screen — so "Job report"
            // exports whenever there are results to show
            parts = (typeof R.job === 'function') ? R.job() : null;
            if (!parts && typeof R.job === 'function') parts = R.job({ template: 'all' });
            if (!parts && typeof R.page === 'function') parts = R.page();
            name = (ci.well || 'well') + '-report';
        }
        if (!parts || !parts.html) return null;
        var doc = sanitize(_wrapDoc(parts.title, parts.html, parts.subtitle));
        var head = '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
                   '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">' +
                   '<meta name="generator" content="H2Oil Well Testing Suite — read-only snapshot">';
        doc = /<head[^>]*>/i.test(doc) ? doc.replace(/<head[^>]*>/i, function (m) { return m + head; }) : '<head>' + head + '</head>' + doc;
        var banner = '<div style="margin:0 0 14px;padding:8px 12px;border:1px solid #d0d7de;border-radius:8px;background:#f6f8fa;color:#57606a;font-size:12px">' +
                     'Read-only snapshot · ' + _esc(new Date().toLocaleString()) + ' · values are fixed and cannot be edited.</div>';
        doc = /<body[^>]*>/i.test(doc) ? doc.replace(/<body[^>]*>/i, function (m) { return m + banner; }) : doc + banner;
        var fname = String(name).replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().substring(0, 80) || 'snapshot';
        return { filename: fname + '-snapshot-' + _stamp() + '.html', html: doc, kind: kind, title: parts.title };
    }
    function _download(filename, text) {
        if (!_hasDoc) return false;
        try {
            var blob = (typeof G.Blob === 'function') ? new G.Blob([text], { type: 'text/html' }) : null;
            var url = (blob && G.URL && typeof G.URL.createObjectURL === 'function') ? G.URL.createObjectURL(blob) : null;
            var a = document.createElement('a');
            a.href = url || ('data:text/html;charset=utf-8,' + encodeURIComponent(text));
            a.download = filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            try { document.body.removeChild(a); } catch (e) {}
            return true;
        } catch (e) { _warn('[WTS_snapshot] download failed', e); return false; }
    }
    // Delivery: iOS share sheet (ios-bridge.js window.iosSaveFile) or a download.
    function share(kind) {
        var P = G.Promise;
        var snap = build(kind);
        if (!snap) return P.resolve({ ok: false, error: 'nothing to export' });
        if (typeof G.iosSaveFile === 'function') {
            return P.resolve().then(function () { return G.iosSaveFile(snap.filename, snap.html, false); })
                .then(function (ok) {
                    if (ok === 'cancelled') return { ok: false, cancelled: true };   // the share sheet was closed
                    if (ok === false) return { ok: _download(snap.filename, snap.html), method: 'download', filename: snap.filename };
                    return { ok: true, method: 'share', filename: snap.filename };
                }, function () { return { ok: _download(snap.filename, snap.html), method: 'download', filename: snap.filename }; });
        }
        return P.resolve({ ok: _download(snap.filename, snap.html), method: 'download', filename: snap.filename });
    }

    // ───────────────────────────────────────────────────────────────
    // Comparison page (route 'wells')
    // ───────────────────────────────────────────────────────────────
    // 5.5 (lane L2): the "Fields and pads" card. rp-skip: it is a management card, so the page report / Quick Report of a flat project
    // stay as in 5.3; the grouping reaches reports through the Field / pad header row of the Key results table.
    function _treeCardHtml() {
        var reg = _readReg(), t = tree(), nodes = reg.tree ? reg.tree.nodes : [];
        var opts = function (sel) {
            var o = '<option value=""' + (sel ? '' : ' selected') + '>Unassigned</option>';
            t.fields.forEach(function (f) {
                o += '<option value="' + _esc(f.id) + '"' + (sel === f.id ? ' selected' : '') + '>' + _esc(f.name) + '</option>';
                f.pads.forEach(function (p) { o += '<option value="' + _esc(p.id) + '"' + (sel === p.id ? ' selected' : '') + '>' + _esc(f.name + ' · ' + p.name) + '</option>'; });
            });
            t.pads.forEach(function (p) { o += '<option value="' + _esc(p.id) + '"' + (sel === p.id ? ' selected' : '') + '>' + _esc(p.name) + '</option>'; });
            return o;
        };
        var wellRow = function (id) {
            var w = _find(reg, id);
            if (!w) return '';
            var at = (w.parent && _node(reg, w.parent)) ? w.parent : '';
            return '<li><span>' + _esc(w.name) + (id === reg.active ? ' ✓' : '') + '</span> <label class="muted">move to ' +
                '<select data-mw-move="' + _esc(id) + '" aria-label="Move ' + _esc(w.name) + ' to">' + opts(at) + '</select></label></li>';
        };
        var nodeBtns = function (id) {
            return ' <button type="button" class="wts-b" data-mw-tree="ren" data-node="' + _esc(id) + '">Rename</button>' +
                   ' <button type="button" class="wts-b" data-mw-tree="del" data-node="' + _esc(id) + '">Remove</button>';
        };
        var list = function (ids) { return ids.length ? '<ul class="mw-tree-wells">' + ids.map(wellRow).join('') + '</ul>' : ''; };
        var h = '<div class="card rp-skip" id="mw_tree_card" data-wts-pane="tree" data-help="tree"><div class="card-title wts-vh">Fields and pads</div>';
        h += '<div class="mw-tools"><button type="button" class="wts-b" data-mw-tree="addf">Add field</button><button type="button" class="wts-b" data-mw-tree="addp">Add pad</button>' +
             '<label>in <select data-mw-pad-field="1" aria-label="Field of the new pad"><option value="">(no field)</option>' +
             t.fields.map(function (f) { return '<option value="' + _esc(f.id) + '">' + _esc(f.name) + '</option>'; }).join('') + '</select></label><span class="wts-sp"></span>' +
             '<button type="button" class="wts-b" data-mw-tree="group">Group by Client &amp; Well Info field</button></div>' +
             '<div id="mw_tree_msg" role="status"></div>';
        if (!nodes.length) h += '<div class="muted">No fields or pads yet: every well is in one flat list. Add a field, or group the wells by the field typed in Client &amp; Well Info.</div>';
        h += '<div id="mw_tree">';
        t.fields.forEach(function (f) {
            h += '<div class="mw-tree-node" data-node-id="' + _esc(f.id) + '"><div class="mw-tree-h"><b>' + _esc(f.name) + '</b> <span class="muted" title="' + _esc(f.id) + '">field</span>' + nodeBtns(f.id) + '</div>' + list(f.wells);
            f.pads.forEach(function (p) {
                h += '<div class="mw-tree-node" data-node-id="' + _esc(p.id) + '" style="margin-left:18px"><div class="mw-tree-h"><b>' + _esc(p.name) + '</b> <span class="muted" title="' + _esc(p.id) + '">pad</span>' + nodeBtns(p.id) + '</div>' + list(p.wells) + '</div>';
            });
            h += '</div>';
        });
        t.pads.forEach(function (p) {
            h += '<div class="mw-tree-node" data-node-id="' + _esc(p.id) + '"><div class="mw-tree-h"><b>' + _esc(p.name) + '</b> <span class="muted" title="' + _esc(p.id) + '">pad, no field</span>' + nodeBtns(p.id) + '</div>' + list(p.wells) + '</div>';
        });
        if (nodes.length && t.unassigned.length) h += '<div class="mw-tree-node"><b>Other wells</b>' + list(t.unassigned) + '</div>';
        else if (!nodes.length && reg.wells.length > 1) h += '<div class="mw-tree-node">' + list(t.unassigned) + '</div>';
        h += '</div>' + _fold('What fields and pads do', '<div class="mw-note">Fields and pads group wells for the well list and the comparison table; ' +
             'every change is a journal entry. Removing a pad moves its wells to its field; removing a field leaves its wells unassigned. ' +
             'Older versions open these projects with every well and its data but drop the grouping once they change or switch wells.</div>') + '</div>';
        return h;
    }
    function _treeDone(body, r, okText, back) {
        if (r && r.ok && !r.unchanged) renderPage(body);
        // the card is drawn again: the focus goes to the new field, else to the control that was used, else to Add field
        var root = _hasDoc ? document.getElementById('mw_root') : null, a = _hasDoc ? document.activeElement : null, e = null;
        if (root && root.querySelector && back && (!a || a === document.body || a.isConnected === false)) { back.concat(['[data-mw-tree="addf"]']).some(function (q) { return q && (e = root.querySelector(q)); }); if (e && e.focus) e.focus({ preventScroll: false }); }
        var m = _hasDoc ? document.getElementById('mw_tree_msg') : null;
        if (m) m.textContent = r && r.ok ? (okText || '') : (r ? (r.message || ({ name: 'Enter a name.', parent: 'Choose a field.', 'too many': 'Too many fields or pads (50 fields, 200 pads).' }[r.error] || r.error)) : '');
    }
    function _onTree(body, b) {
        var act = b.getAttribute('data-mw-tree'), id = b.getAttribute('data-node'), r = null, nm;
        var reg = _readReg(), nd = id ? _node(reg, id) : null;
        if (act === 'addf') { nm = _ask('Name of the new field:', ''); if (nm == null) return; r = addNode('field', nm); _treeDone(body, r, r.ok ? 'Field added.' : null, [r.id && '[data-mw-tree="ren"][data-node="' + r.id + '"]']); }
        else if (act === 'addp') {
            var card = _hasDoc ? document.getElementById('mw_tree_card') : null, fs = card ? card.querySelector('[data-mw-pad-field]') : null;   // no id: the help page-control check (integrator documents the card)
            nm = _ask('Name of the new pad:', ''); if (nm == null) return;
            r = addNode('pad', nm, fs && fs.value ? fs.value : null); _treeDone(body, r, r.ok ? 'Pad added.' : null, [r.id && '[data-mw-tree="ren"][data-node="' + r.id + '"]']);
        } else if (act === 'ren' && nd) { nm = _ask('Rename ' + nd.kind + ':', nd.name); if (nm == null) return; r = renameNode(id, nm); _treeDone(body, r, 'Renamed.', ['[data-mw-tree="ren"][data-node="' + id + '"]']); }
        else if (act === 'del' && nd) {
            if (typeof G.confirm === 'function' && !G.confirm('Remove ' + nd.kind + ' "' + nd.name + '"? Its wells are kept (moved up a level).')) return;
            r = removeNode(id); _treeDone(body, r, r.ok ? 'Removed; ' + r.moved + ' well' + (r.moved === 1 ? '' : 's') + ' moved up.' : null, []);
        } else if (act === 'group') {
            r = groupByClientField();
            _treeDone(body, r.ok && !r.moved ? { ok: true, unchanged: true } : r, r.ok ? (r.moved ? r.moved + ' well' + (r.moved === 1 ? '' : 's') + ' grouped into ' + r.created.length + ' new field' + (r.created.length === 1 ? '' : 's') + '.' : 'No unassigned well has a field in Client & Well Info.') : null, ['[data-mw-tree="group"]']);
        }
    }
    function _fold(title, html) { return '<section class="wts-fold"><button type="button" class="wts-fold-b"><span class="wts-fold-t">' + title + '</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' + html + '</div></section>'; }
    var PCSS = '.mw .card{margin:0 0 8px;padding:8px 12px 10px}.mw .mw-wrap{overflow:auto;max-width:100%}.main:not([data-w=s]) .mw .mw-wrap{max-height:max(200px,calc(var(--wts-room,600px) - 126px))}.mw #mw_table{border-collapse:separate;border-spacing:0}.mw #mw_table th{position:sticky;top:0;z-index:1;background:var(--bg2);text-transform:none;font-size:12.5px;letter-spacing:0;padding:0 14px 0 8px;height:28px;white-space:nowrap}.mw #mw_table td{padding:3px 14px 3px 8px;height:20px;white-space:nowrap}' +
        '.mw #mw_table :is(th,td):first-child{position:sticky;left:0;z-index:1;background:var(--bg3)}.mw #mw_table th:first-child{z-index:2}.mw #mw_table .is-active{background:var(--bg4)}.mw [data-mw-open]{display:inline-flex;align-items:center;min-height:24px;color:var(--blue);cursor:pointer;border-radius:4px}.mw [data-mw-open]:hover{text-decoration:underline}.mw [data-mw-open]:focus-visible{outline:2px solid var(--focus)}' +
        // a row without a value takes no height on the screen; it stands in the table, so the report and the snapshot print it as before
        '.mw #mw_table.is-short tr.is-none>td{height:0;padding:0;border:0;font-size:0;line-height:0;overflow:hidden}.mw .mw-none{margin:6px 0 0;border:0;background:none}.mw .mw-none>button{padding:0 8px;min-height:28px}.mw .mw-empty{font-size:13px;line-height:1.5;color:var(--text2);padding:6px 8px 8px}' +
        '.main:is([data-w=xl],[data-w=l]) .mw #bt_card .wts-out{max-height:max(260px,calc(var(--wts-room,600px) - 30px));overflow:auto}.mw .mw-foot>.wts-fold{margin:0}.mw .mw-foot{padding:0!important;border:0;background:none}.mw .mw-foot .wts-fold-p>div,.mw .mw-note{font-size:12px;line-height:1.5;color:var(--text2);max-width:110ch}' +
        '.mw .mw-hint{padding:2px 8px 0}.mw .muted{font-size:12px;color:var(--text2)}.mw .mw-tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 6px}.mw .mw-tools label{display:inline-flex;align-items:center;gap:6px;margin:0;font-size:12px;text-transform:none;letter-spacing:0;font-weight:400}.mw select{height:28px;padding:0 6px;border:1px solid var(--border);border-radius:6px;background:var(--bg0);color:var(--text);font:inherit;font-size:12.5px;max-width:220px}' +
        '.mw #mw_tree{columns:2 420px;column-gap:10px;margin:0 0 6px}.mw .mw-tree-node{break-inside:avoid;margin:0 0 8px;padding:6px 10px;border:1px solid var(--border);border-radius:6px}.mw .mw-tree-node>b{font-size:13px}.mw .mw-tree-h{display:flex;align-items:center;gap:6px;font-size:13px}.mw .mw-tree-h>.muted{margin-right:auto}.mw .mw-tree-h>.wts-b{height:26px;padding:0 8px;font-size:11.5px}.mw .mw-tree-wells{list-style:none;margin:4px 0 0;padding:0}.mw .mw-tree-wells li{display:flex;align-items:center;gap:8px;min-height:30px}.mw .mw-tree-wells li>span{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}.mw .mw-tree-wells label{display:inline-flex;align-items:center;gap:6px;margin:0;text-transform:none;letter-spacing:0;font-weight:400;font-size:12px}.mw #mw_tree_msg{font-size:12.5px;color:var(--text)}.mw #mw_tree_msg:not(:empty){margin:0 0 6px}' +
        '@media (pointer:coarse){.mw select,.mw .mw-tree-h>.wts-b,.mw .mw-none>button{height:36px}.mw select{font-size:16px}.mw #mw_table th,.mw [data-mw-open]{height:36px}.mw .mw-tree-wells li{min-height:42px}}';
    function _pageCss() { if (!_hasDoc || document.getElementById('wts-mwp-css') || !document.head || !document.createElement) return; var st = document.createElement('style'); st.id = 'wts-mwp-css'; st.textContent = PCSS; document.head.appendChild(st); }
    // 6.6 (docs/UI-PLAN.md 5.3): three tabs, Compare, Fields and pads, Batch run (cards of other modules); "+ Well" and "Share snapshot" in the tool row.
    // The name of a well in the head of the table opens it. Results without a value in any well take no room until they are asked for.
    function renderPage(body) {
        if (!body) return; _pageCss();
        var byId = function (id) { return _hasDoc ? document.getElementById(id) : null; };
        if (byId('pgTitle')) byId('pgTitle').textContent = 'Well Comparison';
        if (byId('pgSub')) byId('pgSub').textContent = 'Key results of every well in this project';
        var t = table(), has = function (c) { return c != null && c !== '' && c !== '—'; }, none = [], all = t.rows.length + 1;
        var row = function (key, label, c) { var no = !c.some(has); if (no) none.push(label); return '<tr data-row="' + key + '"' + (no ? ' class="is-none"' : '') + '><td>' + _esc(label) + '</td>' + c.map(function (x) { return '<td>' + _esc(x) + '</td>'; }).join('') + '</tr>'; };
        var rows = t.rows.map(function (r, i) { return row(r.key, r.label, t.cells[i]); }).join('') + row('src', 'Rate source', t.rateSource);
        var h = '<div id="mw_root" class="mw" data-no-persist="1" data-help="compare"><div class="wts-top"><div class="wts-bar"><span class="is-soft rp-skip" id="mw_msg" role="status"></span><span class="wts-sp"></span>' +
             '<button type="button" class="wts-b" data-mw-act="snap" title="This table as a read-only page (.html) to send">Share snapshot</button><button type="button" class="wts-b wts-b--main" data-mw-act="new">+ Well</button></div></div><div class="wts-body">';
        h += '<div class="card" data-wts-pane="compare" data-help="compare"><div class="card-title wts-vh">Key results per well</div>' +
             (none.length === all ? '<div class="mw-empty rp-skip">No result yet in any well. Open a calculator page and work something out: its key results stand here, one column per well.</div>' : '') +
             '<div class="mw-wrap"><table class="dtable is-short" id="mw_table" data-no-stack><thead><tr><th>Result</th>' +
             t.wells.map(function (w) { return w.active ? '<th class="is-active" title="The well that is open">' + _esc(w.name) + ' ✓</th>' : '<th><span role="link" tabindex="0" data-mw-open="' + _esc(w.id) + '" title="Open ' + _esc(w.name) + '">' + _esc(w.name) + '</span></th>'; }).join('') + '</tr></thead><tbody>' +
             // 5.5: the first body row (the report walker keeps body rows; the column heads stay the well names)
             (t.groups ? '<tr data-row="group"><td>Field / pad</td>' + t.groups.map(function (g) { return '<td>' + _esc(g) + '</td>'; }).join('') + '</tr>' : '') + rows + '</tbody></table></div>' +
             (none.length ? '<div class="wts-fold mw-none rp-skip"><button type="button" class="wts-fold-b" id="mw_none" aria-expanded="false" data-rp-nosnap title="' + _esc(none.join(', ')) + '"><span class="wts-fold-t">' + none.length + (none.length === 1 ? ' result' : ' results') + ' without a value</span></button></div>' : '') + (t.wells.length > 1 ? '<div class="muted mw-hint rp-skip">The name of a well at the top of its column opens that well.</div>' : '') + '</div>';
        h += _treeCardHtml();
        h += '<div class="card mw-foot" data-wts-pane="compare">' + _fold('Where the values come from', '<div><b>Notes</b> ✓ marks the active well. Values are each well\'s last saved calculation — ' +
             'open a well and its calculator page to refresh them. The active well\'s values update as you calculate. ' +
             'k and skin come from the PRiSM last fit; rates from Oil &amp; Gas Rate, else Separator QC, else AGA-3. ' +
             '“Share snapshot” saves this table as a read-only HTML file (no scripts).</div>') + '</div>';
        h += '</div></div>';
        body.innerHTML = h;
        var root = byId('mw_root'), done = function (s) { var m = byId('mw_msg'); if (m) m.textContent = s; };
        if (!root || !root.addEventListener) return;
        var openWell = function (id) { var r = switchTo(id); if (!r.ok) done(r.message || r.error); };
        root.addEventListener('click', function (e) {
            var o = e.target && e.target.closest ? e.target.closest('[data-mw-open]') : null; if (o) { openWell(o.getAttribute('data-mw-open')); return; }
            var b = e.target && e.target.closest ? e.target.closest('button') : null;
            if (!b) return;
            var act = b.getAttribute('data-mw-act');
            if (b.id === 'mw_none') { var on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on ? 'true' : 'false'); byId('mw_table').classList.toggle('is-short', !on); }
            else if (act === 'new') _uiNew();
            else if (act === 'snap') share('wells').then(function (r) { done(r.ok ? 'Snapshot saved: ' + r.filename : r.cancelled ? '' : 'Snapshot failed.'); });
            else if (b.hasAttribute('data-mw-tree')) _onTree(body, b);
        });
        root.addEventListener('keydown', function (e) { var o = (e.key === 'Enter' || e.key === ' ') && e.target.getAttribute ? e.target.getAttribute('data-mw-open') : null; if (o) { e.preventDefault(); openWell(o); } });
        root.addEventListener('change', function (e) {   // 5.5: move selects of the Fields and pads card
            var sl = e.target;
            if (!sl || !sl.getAttribute || !sl.getAttribute('data-mw-move')) return;
            var id = sl.getAttribute('data-mw-move'), r = move(id, sl.value || null);
            _treeDone(body, r, r.ok ? 'Moved.' : null, ['[data-mw-move="' + id + '"]']);
        });
        // 5.5 Wave 0: extension cards (G.WTS_wellsPageExt), each in its own container after the built-in cards, in ascending `order`. 6.6: the tab of each is its
        // `pane` ('compare', 'tree'), without one it is Batch run, the only card of that kind until now.
        var host = root.querySelector ? root.querySelector('.wts-body') || root : root, more = 0;
        (Array.isArray(G.WTS_wellsPageExt) ? G.WTS_wellsPageExt.slice() : []).filter(function (x) { return x && typeof x.render === 'function'; })
            .sort(function (x, y) { return (+x.order || 0) - (+y.order || 0); })
            .forEach(function (x) { var d = document.createElement('div'); d.setAttribute('data-mw-ext', String(x.id || '')); d.setAttribute('data-wts-pane', x.pane || 'batch'); d.setAttribute('data-help', x.pane || 'batch'); if (!x.pane) more++; host.appendChild(d); try { x.render(d); } catch (e) { _warn('[WTS_wells] page extension failed: ' + (x.id || '?'), e); } });
        var k = G.WTS_ui; if (!k || typeof G.WTS_panes !== 'function' || !root.querySelector || !root.querySelector('.wts-bar')) return;
        G.WTS_panes(root, { key: 'wells', host: root.querySelector('.wts-bar'), label: 'Well Comparison views', start: 'compare', tabs: [{ id: 'compare', label: 'Compare', title: 'Key results, one column per well', help: 'compare' }, { id: 'tree', label: 'Fields and pads', title: 'Group the wells', help: 'tree' }]
            .concat(more ? [{ id: 'batch', label: 'Batch run', title: 'Run a file of cases through the calculations', help: 'batch' }] : []) });
        Array.prototype.slice.call(root.querySelectorAll('section.wts-fold')).forEach(function (f, i) { k.fold(f, { key: 'wells_' + i }); }); k.layout();
    }

    // ───────────────────────────────────────────────────────────────
    // Header well switcher
    // ───────────────────────────────────────────────────────────────
    var CSS = '.wts-mw-menu select{max-width:min(160px,40vw);min-width:0;padding:3px 4px;background:var(--bg4,#21262d);color:var(--text,#e6edf3);' +
        'border:1px solid var(--border,#30363d);border-radius:4px;font-size:12px;font-family:inherit}' +
        '.wts-mw-menu button{min-height:34px;padding:0 10px;background:none;border:0;border-radius:5px;' +
        'color:var(--text,#e6edf3);font-size:13px;cursor:pointer;font-family:inherit;line-height:1.3}.wts-mw-menu button:focus-visible{background:var(--bg4,#21262d)}.wts-mw-menu button:disabled{opacity:.55;cursor:default}' +
        '@media (hover:hover){.wts-mw-menu button:not(:disabled):hover{background:var(--bg4,#21262d)}}@media (pointer:coarse){.wts-mw-menu button{min-height:40px}.wts-mw-menu select{font-size:16px;height:36px}}' +
        '.wts-mw-menu{position:fixed;left:8px;top:8px;z-index:10040;width:min(280px,calc(100vw - 32px));max-height:calc(100vh - 16px);overflow:auto;box-sizing:border-box;' +
        'background:var(--bg2,#161b22);border:1px solid var(--border,#30363d);border-radius:8px;padding:6px;display:flex;flex-direction:column;' +
        'box-shadow:0 12px 32px rgba(0,0,0,.5)}' +
        '.wts-mw-menu[hidden]{display:none}.wts-mw-menu button{text-align:left;width:100%}' +
        '.wts-mw-menu .wts-mw-sep{height:1px;background:var(--border,#30363d);margin:5px 0;flex:none}' +
        '.wts-mw-menu .wts-mw-row{display:flex;gap:4px;align-items:center;padding:4px 10px}.wts-mw-menu .wts-mw-row select{flex:1 1 0;max-width:none;height:32px;padding:0 6px;border-radius:6px}.wts-mw-menu .wts-mw-row button{width:auto;min-height:32px;border:1px solid var(--border,#30363d);border-radius:6px;background:var(--bg3,#1c2128)}' +
        '.wts-mw-menu .wts-mw-h{font-size:11px;color:var(--text3,#6e7681);padding:4px 10px 0}' +
        '.wts-mw-msg{font-size:11px;color:var(--text2,#8b949e);min-height:0;padding:0 10px}.wts-mw-msg:not(:empty){padding:4px 10px}' +
        '@media (max-width:600px){.wts-mw-menu{width:auto}}' +
        '@media (pointer:coarse){.wts-mw-menu .wts-mw-row button{min-height:40px}.wts-mw-menu .wts-mw-row select{height:40px}}';
    function _ensureCss() {
        if (!_hasDoc || document.getElementById('wts-mw-css')) return;
        try {
            var st = document.createElement('style');
            st.id = 'wts-mw-css';
            st.textContent = CSS;
            (document.head || document.body).appendChild(st);
        } catch (e) {}
    }
    var _host = null;
    function _optHtml(wells, sel) {
        return wells.map(function (w) {
            return '<option value="' + _esc(w.id) + '"' + (w.id === sel ? ' selected' : '') + '>' + _esc(w.name) + '</option>';
        }).join('');
    }
    // 5.5: one <optgroup> per field / pad ("Alpha", "Alpha · Pad 1", "Pad 2"), then "Other wells" — only when a field or pad exists.
    function _groupedOptHtml(reg) {
        if (!_hasNodes(reg)) return _optHtml(reg.wells, reg.active);
        var t = tree(), h = '', grp = function (label, ids) {
            var ws = ids.map(function (id) { return _find(reg, id); }).filter(Boolean);
            if (ws.length) h += '<optgroup label="' + _esc(label) + '">' + _optHtml(ws, reg.active) + '</optgroup>';
        };
        t.fields.forEach(function (f) { grp(f.name, f.wells); f.pads.forEach(function (p) { grp(f.name + ' · ' + p.name, p.wells); }); });
        t.pads.forEach(function (p) { grp(p.name, p.wells); });
        grp('Other wells', t.unassigned);
        return h;
    }
    function _paintSwitcher() {
        if (!_host || !_hasDoc) return;
        var reg = _readReg(), sel = _host.querySelector('#wts_well_select'), cp = _host.querySelector('#wts_well_copy_from');
        if (sel) {
            sel.innerHTML = _groupedOptHtml(reg); sel.value = reg.active;
            var o = sel.options && sel.options[sel.selectedIndex], g = o && o.parentNode && o.parentNode.label, mob = document.querySelector('.mob-well');   // the full name: tooltip, on the phone in the logo bar
            if (o) { sel.title = (g ? g + ' · ' : '') + o.text + ' (each well keeps its own inputs and results)'; if (mob) mob.textContent = o.text; }
        }
        if (cp) {
            var others = reg.wells.filter(function (w) { return w.id !== reg.active; });
            cp.innerHTML = others.length ? _optHtml(others, null) : '<option value="">(no other well)</option>';
            cp.disabled = !others.length;
        }
        var del = _host.querySelector('[data-mw="delete"]');
        if (del) del.disabled = reg.wells.length < 2;
    }
    function _say(t) { var m = _host && _host.querySelector('[data-role="mw-msg"]'); if (m) m.textContent = String(t || ''); }
    // Place the open menu in viewport coordinates under the switcher, clamped so it never runs
    // off screen or under the sidebar (it used to be right-aligned to the ⋯ button, so from a
    // header at the left edge it extended leftwards and was clipped by the page area).
    function _placeMenu() {
        var m = _host && _host.querySelector('#wts_well_menu');
        if (!m || m.hasAttribute('hidden') || typeof m.getBoundingClientRect !== 'function') return;
        var anchor = _host.querySelector('.wts-mw') || _host, r = anchor.getBoundingClientRect();
        var vw = G.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 0;
        var vh = G.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
        if (!(vw > 0) || !(vh > 0)) return;
        var pad = vw <= 600 ? 16 : 8;
        var w = vw <= 600 ? vw - 2 * pad : Math.min(280, vw - 32);
        var left = Math.max(pad, Math.min(r.left, vw - w - pad));
        var top = r.bottom + 4, room = vh - top - 8;
        var mh = m.scrollHeight || 0;
        if (mh && room < Math.min(mh, 240) && r.top - 12 > room) {   // not enough room below → open above
            room = r.top - 12;
            top = Math.max(8, r.top - 4 - Math.min(mh, room));
        }
        m.style.left = Math.round(left) + 'px';
        m.style.top = Math.round(top) + 'px';
        m.style.width = Math.round(w) + 'px';
        m.style.maxHeight = Math.max(120, Math.round(room)) + 'px';
    }
    var _M = null;   // the menu of the page kit (one open at a time, Esc, arrows)
    function _menu(open) {
        if (_M) { if (open === undefined ? !_M.isOpen() : !!open) _M.open(); else _M.close(); return; }
        _show(open);
    }
    function _show(open) {
        var m = _host && _host.querySelector('#wts_well_menu'), b = _host && _host.querySelector('#wts_well_menu_btn');
        if (!m) return;
        var show = (open === undefined) ? m.hasAttribute('hidden') : !!open;
        if (show) { m.removeAttribute('hidden'); _say(''); _paintSwitcher(); _placeMenu(); } else m.setAttribute('hidden', '');
        if (b) b.setAttribute('aria-expanded', show ? 'true' : 'false');
    }
    function _ask(q, def) { return (typeof G.prompt === 'function') ? G.prompt(q, def == null ? '' : def) : null; }
    function _uiNew() {
        var nm = _ask('Name of the new well:', 'Well ' + (_readReg().wells.length + 1));
        if (nm == null) return;
        var r = create(nm);
        _say(r.ok ? 'Created ' + r.name : (r.message || r.error));
        if (!r.ok && typeof G.alert === 'function' && r.message) G.alert(r.message);
    }
    function _onMenu(act) {
        var reg = _readReg(), cur = _find(reg, reg.active), r;
        if (act === 'new') { _menu(false); _uiNew(); return; }
        if (act === 'dup') {
            var dn = _ask('Name of the copy:', cur.name + ' copy');
            if (dn == null) return;
            r = create(dn, { duplicate: true });
            _say(r.ok ? 'Duplicated as ' + r.name : (r.error === 'quota' ? r.message : ''));
            if (r.ok) _menu(false);
            return;
        }
        if (act === 'rename') {
            var nm = _ask('Rename well:', cur.name);
            if (nm == null) return;
            r = rename(reg.active, nm);
            _say(r.ok ? 'Renamed to ' + r.name : r.error);
            return;
        }
        if (act === 'delete') {
            if (reg.wells.length < 2) { _say('A project always has at least one well.'); return; }
            if (typeof G.confirm === 'function' && !G.confirm('Delete well "' + cur.name + '" and all its inputs and results?\n\nThis cannot be undone (unless you saved a project file).')) return;
            r = remove(reg.active);
            _say(r.ok ? 'Deleted.' : (r.message || r.error));
            return;
        }
        if (act === 'copy') {
            var from = _host.querySelector('#wts_well_copy_from');
            var pg = G.WTS_pageAutosave && G.WTS_pageAutosave.page ? G.WTS_pageAutosave.page() : '';
            r = copyPage(from ? from.value : '', pg);
            _say(r.ok ? 'Copied this page\'s inputs.' : r.error);
            return;
        }
        if (act === 'compare') { _menu(false); if (typeof G.WTS_nav === 'function') G.WTS_nav('wells'); return; }
        if (act === 'snap-page' || act === 'snap-job' || act === 'snap-wells') {
            share(act.slice(5)).then(function (res) {
                _say(res.ok ? 'Snapshot saved: ' + res.filename : (res.error === 'nothing to export' ? 'Nothing to export yet — run a calculation first.' : 'Snapshot failed.'));
            });
        }
    }
    function renderSwitcher(host) {
        if (!_hasDoc || !host || !('innerHTML' in host)) return;
        _ensureCss();
        _host = host;
        host.innerHTML =
            '<div class="wts-m wts-mw" data-wts-well-switcher="1">' +
              '<select id="wts_well_select" class="wts-well" aria-label="Well" title="Active well — each well keeps its own inputs and results"></select>' +
              '<button type="button" id="wts_well_menu_btn" class="wts-b wts-b--r wts-well-b" aria-haspopup="true" aria-expanded="false" aria-controls="wts_well_menu" ' +
                  'title="Well actions" aria-label="Well actions">&#8943;</button>' +
              '<div class="wts-mw-menu" id="wts_well_menu" role="group" aria-label="Well actions" hidden>' +
                '<button type="button" data-mw="new">New well…</button>' +
                '<button type="button" data-mw="dup">Duplicate this well…</button>' +
                '<button type="button" data-mw="rename">Rename…</button>' +
                '<button type="button" data-mw="delete">Delete this well…</button>' +
                '<div class="wts-mw-sep"></div>' +
                '<div class="wts-mw-h">Copy this page\'s inputs from</div>' +
                '<div class="wts-mw-row"><select id="wts_well_copy_from" aria-label="Copy inputs from well"></select>' +
                  '<button type="button" data-mw="copy">Copy</button></div>' +
                '<button type="button" data-mw="compare">Compare wells</button>' +
                '<div class="wts-mw-sep"></div>' +
                '<div class="wts-mw-h">Share read-only snapshot (HTML)</div>' +
                '<button type="button" data-mw="snap-page">This page</button>' +
                '<button type="button" data-mw="snap-job">Job report (this well)</button>' +
                '<button type="button" data-mw="snap-wells">All wells comparison</button>' +
                '<div class="wts-mw-msg" data-role="mw-msg" role="status"></div>' +
              '</div>' +
            '</div>';
        _paintSwitcher();
        var sel = host.querySelector('#wts_well_select');
        if (sel) sel.addEventListener('change', function () {
            var r = switchTo(sel.value);
            if (!r.ok) {
                _paintSwitcher();
                if (typeof G.alert === 'function') G.alert(r.message || ('Could not switch well: ' + r.error));
            }
        });
        var btn = host.querySelector('#wts_well_menu_btn');
        var menu = host.querySelector('#wts_well_menu');
        _M = null;
        if (btn && menu && G.WTS_ui && G.WTS_ui.menu) _M = G.WTS_ui.menu(btn, menu, { group: true, isOpen: function () { return !menu.hasAttribute('hidden'); }, show: _show });
        else if (btn) btn.addEventListener('click', function (e) { if (e && e.stopPropagation) e.stopPropagation(); _menu(); });
        if (menu) {
            menu.addEventListener('click', function (e) {
                if (e && e.stopPropagation) e.stopPropagation();
                var b = e.target && e.target.closest ? e.target.closest('[data-mw]') : null;
                if (b) _onMenu(b.getAttribute('data-mw'));
            });
            if (!_M) menu.addEventListener('keydown', function (e) { if (e.key === 'Escape') { _menu(false); if (btn && btn.focus) btn.focus(); } });
        }
    }

    // ───────────────────────────────────────────────────────────────
    // Events (no timers): results cache, auto-name, switcher refresh
    // ───────────────────────────────────────────────────────────────
    if (_hasDoc && typeof document.addEventListener === 'function') {
        document.addEventListener('wts:autosaved', function (e) {
            _writeResultsCache();
            // A well still named "Well N" takes the name typed in Client & Well Info.
            if (e && e.detail && e.detail.page === 'clientinfo') {
                var reg = _readReg(), w = _find(reg, reg.active), ciw = _cleanName(_ciActive().well);
                if (!reg.virtual && w && ciw && /^Well \d+$/.test(w.name) && ciw !== w.name) {
                    var was = w.name;
                    w.name = _uniqueName(reg, ciw, w.id);
                    // 5.5: journalled like a rename (no event, as in 5.3)
                    if (_writeReg(reg)) _journal("Well '" + _an(was) + "' (" + w.id + ") renamed to '" + _an(w.name) + "' from Client & Well Info");
                }
                _paintSwitcher();
            }
        });
        ['wts:well-changed', 'wts:project-loaded', 'wts:project-new'].forEach(function (t) {
            document.addEventListener(t, function () { _lastCache = null; _paintSwitcher(); });
        });
        document.addEventListener('click', function (e) {
            var m = _host && _host.querySelector('#wts_well_menu');
            if (m && !m.hasAttribute('hidden') && !(_host.contains && _host.contains(e.target))) _menu(false);
        });
    }
    if (typeof G.addEventListener === 'function') {
        try { G.addEventListener('pagehide', _writeResultsCache); } catch (e) {}
        try { G.addEventListener('resize', _placeMenu); G.addEventListener('scroll', _placeMenu, true); } catch (e) {}
    }

    G.WTS_wells = {
        list: list, active: active, switchTo: switchTo, create: create, rename: rename, remove: remove,
        copyPage: copyPage, results: results, table: table, renderPage: renderPage, renderSwitcher: renderSwitcher, meta: meta,
        tree: tree, addNode: addNode, renameNode: renameNode, removeNode: removeNode, move: move, siblings: siblings,
        groupByClientField: groupByClientField,
        captureWell: captureWell,
        storeBusy: _storeBusy,
        loadWarnings: function () { return _loadWarnings.slice(); },
        _isWellKey: _isWellKey
    };
    G.WTS_snapshot = { build: build, share: share, sanitize: sanitize };

    // ── Auto-mount into the page-header host (#wts_well_host) ──
    (function () {
        if (!_hasDoc) return;
        function mount() {
            try {
                var host = document.getElementById('wts_well_host');
                if (host && !host.getAttribute('data-mounted')) { renderSwitcher(host); host.setAttribute('data-mounted', '1'); }
            } catch (e) {}
        }
        if (document.readyState === 'loading' && document.addEventListener) document.addEventListener('DOMContentLoaded', mount);
        else (G.setTimeout || setTimeout)(mount, 0);
    })();

    // ── 5.0 (L6): WTS_store start-up and the report-snapshot copy ──
    // WTS_store is a Round-9 file (it loads after this one), so init() + migrate() start from the one-shot DOMContentLoaded
    // mount (no timer of our own). snap/<route> is a COPY of the active well's wts_report_snapshots (the host keeps reading
    // localStorage): written per route on each host write of the cache (an evicted route stays in the store), rebuilt on a
    // project / well change. Only in store mode.
    var _storeStartP = null;
    function storeStart() {
        if (_storeStartP) return _storeStartP;
        var S = _S();
        if (!S || typeof S.init !== 'function') return null;
        _storeStartP = S.init().then(function (r) {
            if (!r || r.engine !== 'idb' || typeof S.migrate !== 'function') return { init: r, migration: null };
            return S.migrate().then(function (m) {
                if (m && m.errors && m.errors.length) _warn('[WTS_wells] store migration incomplete (kept in localStorage):', m.errors);
                _emit('wts:store-ready', { engine: r.engine, migration: m });
                return { init: r, migration: m };
            });
        }).then(null, function (e) { _warn('[WTS_wells] store start failed', e); return null; });
        return _storeStartP;
    }
    function _snapId(route) { return String(route).replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 64); }
    function _syncSnaps(full) {
        if (!_storeMode()) return;
        var S = _S(), ls = _ls(), snaps = null;
        try { snaps = _parse(ls && ls.getItem('wts_report_snapshots')); } catch (e) { snaps = null; }
        if (full) { try { S.clear(['snap']); } catch (e) {} }
        if (!snaps || typeof snaps !== 'object' || Array.isArray(snaps)) return;
        Object.keys(snaps).forEach(function (route) {
            var id = _snapId(route), cur = S.getSync('snap/' + id), s = snaps[route];
            if (!id || !s) return;
            if (!full && cur && typeof cur === 'object' && cur.at === s.at) return;
            S.put('snap/' + id, s);
        });
    }
    if (_hasDoc && document.addEventListener) {
        try {
            document.addEventListener('DOMContentLoaded', function () { storeStart(); });
            if (document.readyState !== 'loading') { var P0 = G.Promise; if (P0) P0.resolve().then(storeStart); }
            document.addEventListener('wts:ls-write', function (e) { var d = e && e.detail; if (d && d.key === 'wts_report_snapshots' && !d.removed) _syncSnaps(false); });
            ['wts:project-loaded', 'wts:project-new', 'wts:well-changed'].forEach(function (t) { document.addEventListener(t, function () { _syncSnaps(true); }); });
        } catch (e) {}
    }
    G.WTS_wells.storeStart = storeStart;

    // === SELF-TEST ===
    (function () {
        try {
            var s = sanitize('<p onclick="x()">a</p><script>alert(1)</script><a href="javascript:x">b</a><img src="data:image/png;base64,AA">');
            var ok = s.indexOf('<script') < 0 && s.indexOf('onclick') < 0 && s.indexOf('javascript:') < 0 && s.indexOf('data:image/png') > 0;
            if (!ok && typeof console !== 'undefined') console.error('[WTS_wells] self-test failed: sanitize');
        } catch (e) { if (typeof console !== 'undefined') console.error('[WTS_wells] self-test threw', e); }
    })();

})();
