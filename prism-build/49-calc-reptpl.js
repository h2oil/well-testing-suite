// prism-build/49-calc-reptpl.js — WTS_reportTpl: report templates v2 (release 5.1, lane 5.1/L2; docs/V5X-PLAN.md §5.1-3 C51-4, §5.1-4; frozen
// fixture tests/_v5x-51-shapes.js INTEGRITY). Round 9 data module (no page, no registry entry). The host templates stay the one template store
// ("Report templates (P4)": RT_TYPES / RT_BUILTIN / wts_report_templates / WTS_reportTemplates); the host patch v51-tpl-host-patch.js delegates
// to this file at call time and works unchanged without it.
//
// A v1 template (no `v`) behaves exactly as today. v2 adds, all optional:
//   v:2; scope 'job' | 'page' (+ route /^[a-z][a-z0-9_]{1,31}$/ for page scope); blocks {include:[title], exclude:[title]} on pages / allPages
//   sections (≤ 40 titles of ≤ 120 characters, matched case-insensitively and exactly against the page model's section titles); layout
//   {orientation 'auto'|'portrait'|'landscape', repeatHeader:true}; charts 'native'|'image'|'none' (workbook only); section type 'runsnap'.
// Storage: wts_report_templates gains an additive pageDefault {route: id} (written only when non-empty, so a store without page defaults
// saves the same bytes as 5.0); the device library wtspref_report_tpl_lib keeps ≤ 30 templates, not in project files.
// Built-in 'wellintegrity' ("Well Integrity Check", F7 + the 5.2 'Well integrity' section after "Annulus pressure limits", XR-1) is pushed into the host RT_BUILTIN (window.WTS_rtBuiltin, exposed by the patch)
// idempotently by id, so every RT_BUILTIN check (defaultId, _jobReportParts, the picker) treats it as built-in.
//
//   WTS_reportTpl.sanitizeExtra(src, out)        → out with the v2 template fields (nothing added for a v1 template)
//   WTS_reportTpl.sanitizeSection(src, out, tpl) → out with blocks (v2 only)
//   WTS_reportTpl.sanitizePageDefault(obj, ids)  → {route: id} | null
//   WTS_reportTpl.applyBlocks(sections, blocks)  → the sections kept (a new array)
//   WTS_reportTpl.pageTemplate(route)            → {id, template, blocks, layout, charts} | null (the route's page default)
//   additive: BUILTINS, ensureBuiltins(), applyToModel(model, blocks), blocksFor(tpl, route), resolve(id), library {list, keep, remove,
//   templates}, pageDefaults(), setPageDefault(route, id), pickerHTML(cur), editorHTML(d, i, titles), readEditor(box, d), act(act, id, el),
//   capturedTitles(route)
// No timers, polling or function wrapping; nothing throws on user data.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    if (G.WTS_reportTpl && !G.WTS_reportTpl.NOT_BUILT && G.WTS_reportTpl.VERSION) return;

    var VERSION = '1.0.0';
    var RT_KEY = 'wts_report_templates', LIB_KEY = 'wtspref_report_tpl_lib';
    var ROUTE_RE = /^[a-z][a-z0-9_]{1,31}$/, ID_RE = /^[a-z0-9_-]{1,41}$/i;
    var MAX_LIB = 30, MAX_TITLES = 40, MAX_TITLE = 120;
    var BUILTINS = [
        { id: 'wellintegrity', name: 'Well Integrity Check', title: 'Well Integrity Check', builtin: true, sections: [
            { type: 'client' },
            { type: 'pages', heading: 'Casing and tubing', pages: ['casing'] },
            { type: 'pages', heading: 'Annulus pressure limits', pages: ['wellperf'], blocks: { include: ['Annulus pressure limits (screening)', 'Annulus limits at surface — screening — not a design certification'] } },
            // 5.2/L1 (XR-1, fixture _v5x-52-shapes.js TEMPLATE): the Well Integrity page, its ten frozen result-box titles
            { type: 'pages', heading: 'Well integrity', pages: ['integrity'], blocks: { include: ['Pipe ratings', 'Load cases — casing', 'Load cases — tubing', 'Triaxial check',
                'Test-string movement', 'Packer forces', 'Space-out', 'Annulus temperatures', 'Annulus pressure build-up', 'Integrity summary'] } },
            { type: 'pages', heading: 'Pipe service life', pages: ['pipelife'] },
            { type: 'pages', heading: 'Liquid line / relief', pages: ['liquidline'] },
            { type: 'pages', heading: 'ESD pilots', pages: ['esdhi', 'esdlo'] },
            { type: 'signoff' },
            { type: 'runsnap' }
        ] }
    ];

    function _own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
    function _obj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
    function _str(v, n) { return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : ''; }
    function _esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
    function _clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
    function _ls() { try { return (typeof G.localStorage !== 'undefined' && G.localStorage) ? G.localStorage : null; } catch (e) { return null; } }
    function _lsGet(k) { var ls = _ls(); try { return ls ? ls.getItem(k) : null; } catch (e) { return null; } }
    function _lsSet(k, v) {
        if (typeof G.WTS_lsSet === 'function') { try { return G.WTS_lsSet(k, v) !== false; } catch (e) { return false; } }
        var ls = _ls(); try { if (!ls) return false; ls.setItem(k, v); return true; } catch (e) { return false; }   /* ls-raw: no host (smoke stub) */
    }
    function _json(k) { try { var o = JSON.parse(_lsGet(k) || 'null'); return o; } catch (e) { return null; } }

    function ensureBuiltins() {
        var B = G.WTS_rtBuiltin;
        if (!Array.isArray(B)) return false;
        BUILTINS.forEach(function (t) { if (!B.some(function (x) { return x && x.id === t.id; })) B.push(_clone(t)); });
        return true;
    }

    // ── sanitisers ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _titles(a) {
        var out = [], seen = {};
        (Array.isArray(a) ? a : []).forEach(function (t) { var s = _str(t, MAX_TITLE); if (s && !seen[s.toLowerCase()] && out.length < MAX_TITLES) { seen[s.toLowerCase()] = 1; out.push(s); } });
        return out;
    }
    function sanitizeBlocks(b) {
        if (!_obj(b)) return null;
        var inc = _titles(b.include), exc = _titles(b.exclude);
        if (!inc.length && !exc.length) return null;
        var o = {};
        if (inc.length) o.include = inc;
        if (exc.length) o.exclude = exc;
        return o;
    }
    // template-level v2 fields; a v1 template (no v:2) gets nothing, so its sanitised bytes are those of 5.0
    function sanitizeExtra(src, out) {
        if (!_obj(out)) return out;
        if (!_obj(src) || src.v !== 2) return out;
        out.v = 2;
        if (src.scope === 'page' && ROUTE_RE.test(String(src.route || ''))) { out.scope = 'page'; out.route = String(src.route); }
        if (_obj(src.layout)) {
            var or = ['auto', 'portrait', 'landscape'].indexOf(src.layout.orientation) !== -1 ? src.layout.orientation : 'auto';
            out.layout = { orientation: or, repeatHeader: true };
        }
        if (['native', 'image', 'none'].indexOf(src.charts) !== -1) out.charts = src.charts;
        return out;
    }
    function sanitizeSection(src, out, tpl) {
        if (!_obj(out) || !_obj(src) || !_obj(tpl) || tpl.v !== 2) return out;
        if (out.type !== 'pages' && out.type !== 'allPages') return out;
        var b = sanitizeBlocks(src.blocks);
        if (b) out.blocks = b;
        return out;
    }
    function sanitizePageDefault(obj, ids) {
        if (!_obj(obj)) return null;
        var ok = Array.isArray(ids) ? ids : null, out = {}, n = 0;
        Object.keys(obj).forEach(function (r) {
            var id = obj[r];
            if (n >= 60 || !ROUTE_RE.test(r) || typeof id !== 'string' || !ID_RE.test(id)) return;
            if (ok && ok.indexOf(id) === -1) return;
            out[r] = id; n++;
        });
        return n ? out : null;
    }

    // ── blocks ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _norm(t) { return String(t == null ? '' : t).trim().toLowerCase(); }
    function applyBlocks(sections, blocks) {
        var list = Array.isArray(sections) ? sections : [];
        var b = sanitizeBlocks(blocks);
        if (!b) return list.slice();
        var inc = (b.include || []).map(_norm), exc = (b.exclude || []).map(_norm);
        return list.filter(function (s) {
            var t = _norm(s && s.title);
            if (inc.length && inc.indexOf(t) === -1) return false;
            return exc.indexOf(t) === -1;
        });
    }
    // a report model with only the chosen blocks (page model: inputs / results; job model: sections; PRiSM models are left as they are)
    function applyToModel(model, blocks) {
        if (!_obj(model) || !sanitizeBlocks(blocks) || model.format === 'prism') return model;
        var m = {};
        Object.keys(model).forEach(function (k) { m[k] = model[k]; });
        if (Array.isArray(model.sections)) m.sections = applyBlocks(model.sections, blocks);
        else { m.inputs = applyBlocks(model.inputs, blocks); m.results = applyBlocks(model.results, blocks); }
        return m;
    }
    function blocksFor(tpl, route) {
        if (!_obj(tpl) || !Array.isArray(tpl.sections)) return null;
        for (var i = 0; i < tpl.sections.length; i++) {
            var s = tpl.sections[i];
            if (!s || !s.blocks) continue;
            if ((s.type === 'pages' && Array.isArray(s.pages) && s.pages.indexOf(route) !== -1) || s.type === 'allPages') return sanitizeBlocks(s.blocks);
        }
        return null;
    }

    // ── store reads (the host owns the writes) ──────────────────────────────────────────────────────────────────────────────────────────
    function _host() { var T = G.WTS_reportTemplates; return T && typeof T.get === 'function' ? T : null; }
    function library() {
        var o = _json(LIB_KEY), list = Array.isArray(o) ? o : (_obj(o) && Array.isArray(o.templates) ? o.templates : []);
        return list.filter(function (t) { return _obj(t) && /^u[a-z0-9_-]{1,40}$/.test(String(t.id || '')) && Array.isArray(t.sections); }).slice(0, MAX_LIB);
    }
    function _libWrite(list) { return _lsSet(LIB_KEY, JSON.stringify({ v: 1, templates: list.slice(0, MAX_LIB) })); }
    function libKeep(tpl) {
        if (!_obj(tpl) || !/^u[a-z0-9_-]{1,40}$/.test(String(tpl.id || '')) || !Array.isArray(tpl.sections)) return { ok: false, code: 'BAD_TEMPLATE', errors: ['only your own templates can be kept on this device'] };
        var L = library(), k = -1;
        L.forEach(function (t, i) { if (t.id === tpl.id) k = i; });
        var c = _clone(tpl); delete c.builtin; delete c.lib;
        if (k === -1) { if (L.length >= MAX_LIB) return { ok: false, code: 'FULL', errors: ['Up to 30 templates can be kept on this device — remove one first.'] }; L.push(c); }
        else L[k] = c;
        return _libWrite(L) ? { ok: true, id: c.id, n: L.length } : { ok: false, code: 'STORAGE', errors: ['device storage is full'] };
    }
    function libRemove(id) { var L = library(), n = L.length; L = L.filter(function (t) { return t.id !== id; }); return L.length < n ? _libWrite(L) : false; }
    // templates of the library that are not in the project store (the host lists them after the project's own)
    function libTemplates(projectIds) {
        var ids = Array.isArray(projectIds) ? projectIds : [];
        return library().filter(function (t) { return ids.indexOf(t.id) === -1; }).map(function (t) { var c = _clone(t); c.lib = true; return c; });
    }
    function pageDefaults() {
        var o = _json(RT_KEY), pd = _obj(o) ? o.pageDefault : null;
        if (!_obj(pd)) return null;
        var T = _host(), ids = T && typeof T.list === 'function' ? T.list().map(function (t) { return t.id; }) : null;
        return sanitizePageDefault(pd, ids);
    }
    function resolve(id) {
        if (_obj(id)) return id;
        if (typeof id !== 'string' || !id) return null;
        var T = _host(), t = T ? T.get(id) : null;
        if (t) return t;
        var hit = library().filter(function (x) { return x.id === id; })[0];
        return hit ? _clone(hit) : null;
    }
    function pageTemplate(route) {
        if (!ROUTE_RE.test(String(route || ''))) return null;
        var pd = pageDefaults(), id = pd && pd[route];
        if (!id) return null;
        var t = resolve(id);
        if (!t) return null;
        var b = blocksFor(t, route);
        return { id: t.id, template: t, blocks: b, layout: t.layout || null, charts: t.charts || 'native' };
    }
    function setPageDefault(route, id) {
        var T = _host();
        if (!T || !ROUTE_RE.test(String(route || ''))) return false;
        var o = _json(RT_KEY); if (!_obj(o)) o = { v: 1, defaultId: 'all', templates: [] };
        var pd = _obj(o.pageDefault) ? o.pageDefault : {};
        if (id) { if (!T.get(id)) return false; pd[route] = id; } else delete pd[route];
        // written through the host save (WTS_reportTemplates.setDefault keeps defaultId; the patched _rtSave writes pageDefault)
        o.pageDefault = pd;
        if (!Object.keys(pd).length) delete o.pageDefault;
        return _lsSet(RT_KEY, JSON.stringify(o));
    }
    // captured section titles of a page (the block chooser): the Quick Report snapshot of the route
    function capturedTitles(route) {
        var s = null, RM = G.WTS_reportModel;
        try { s = RM && !RM.NOT_BUILT && typeof RM.stored === 'function' ? RM.stored(route) : null; } catch (e) { s = null; }
        if (!_obj(s)) { try { var all = _json('wts_report_snapshots'); s = _obj(all) ? all[route] : null; } catch (e) { s = null; } }
        if (!_obj(s)) return [];
        var out = [];
        [].concat(Array.isArray(s.inputs) ? s.inputs : [], Array.isArray(s.results) ? s.results : []).forEach(function (sec) { var t = _str(sec && sec.title, MAX_TITLE); if (t && out.indexOf(t) === -1) out.push(t); });
        return out.slice(0, 80);
    }

    // ── picker / editor fragments (host patch v51-tpl; every string escaped) ────────────────────────────────────────────────────────────
    function _auto() { var R = G.WTS_runSnap; return R && !R.NOT_BUILT && R.autoreport ? R.autoreport : null; }
    var AUTO_ROUTES = [['welldyn', 'Well Dynamics run'], ['wellperf', 'Well Performance studies / screening / all wells'], ['prism', 'DFIT analysis'], ['buildup', 'Build-up analysis']];
    function pickerHTML(cur) {
        var h = '<button class="btn btn-secondary" data-rt="v51xlsx">.xlsx workbook</button>';
        if (cur && !cur.builtin && /^u/.test(String(cur.id || ''))) h += '<button class="btn btn-secondary" data-rt="v51keep">' + (cur.lib ? 'Kept on this device' : 'Keep on this device') + '</button>';
        if (cur && cur.scope === 'page' && cur.route) h += '<button class="btn btn-secondary" data-rt="v51pagedef">Use for this page\'s exports</button>';
        return h;
    }
    function autoHTML(cur) {
        var A = _auto();
        if (!A) return '';
        var p = A.pref();
        return '<details class="wts-rt-auto" style="margin-top:8px"><summary>Build the report when the run finishes</summary><div class="muted">The report and its run snapshot are kept on this device and a "Report ready" banner offers the downloads. Off by default.</div>' +
            AUTO_ROUTES.map(function (r) { return '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-rt="v51auto" data-route="' + r[0] + '"' + (p.on[r[0]] ? ' checked' : '') + '> ' + _esc(r[1]) + '</label>'; }).join('') +
            '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-rt="v51autodl"' + (p.mode === 'download' ? ' checked' : '') + '> Download at once (web only)</label>' +
            '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-rt="v51autotpl"' + (cur && p.template === cur.id ? ' checked' : '') + '> Use “' + _esc(cur ? cur.name : '') + '” for these reports</label></details>';
    }
    // the v2 editor rows: template scope / orientation / chart mode and, per pages section, the block chooser
    function editorHeadHTML(d) {
        var sc = d.scope === 'page' ? 'page' : 'job', or = (d.layout && d.layout.orientation) || 'auto', ch = d.charts || 'native';
        var opt = function (v, cur, l) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + _esc(l) + '</option>'; };
        return '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:8px">' +
            '<label>Scope<select data-rt-v2="scope">' + opt('job', sc, 'Whole job') + opt('page', sc, 'One page') + '</select></label>' +
            '<label>Orientation<select data-rt-v2="orientation">' + opt('auto', or, 'Automatic') + opt('portrait', or, 'Portrait') + opt('landscape', or, 'Landscape') + '</select></label>' +
            '<label>Charts in workbooks<select data-rt-v2="charts">' + opt('native', ch, 'Editable charts') + opt('image', ch, 'Pictures') + opt('none', ch, 'None') + '</select></label></div>' +
            '<div class="muted">A template with blocks, a page scope or these options is saved in the version 2 format; an older app version reads it without them.</div>';
    }
    function blockChooserHTML(s, i) {
        if (!s || s.type !== 'pages' || !Array.isArray(s.pages) || s.pages.length !== 1) return '';
        var cap = capturedTitles(s.pages[0]), titles = cap.slice(), inc = (s.blocks && s.blocks.include) || [], exc = ((s.blocks && s.blocks.exclude) || []).map(_norm);
        (inc || []).forEach(function (t) { if (titles.indexOf(t) === -1) titles.push(t); });
        if (!titles.length) return '<div class="t">Blocks: run the page once to choose its blocks.</div>';
        var all = !inc.length;
        return '<div class="t">Blocks of this page (all ticked = the whole page)</div>' + titles.map(function (t) {
            var on = (all || inc.map(_norm).indexOf(_norm(t)) !== -1) && exc.indexOf(_norm(t)) === -1;   // the chooser shows the include set an exclude list gives
            return '<label class="t" style="display:flex;gap:5px;align-items:center"><input type="checkbox" data-rt-b="' + i + '"' + (cap.indexOf(t) !== -1 ? ' data-cap="1"' : '') + ' value="' + _esc(t) + '"' + (on ? ' checked' : '') + '> ' + _esc(t) + '</label>';
        }).join('');
    }
    // read the v2 editor fields back into the draft
    function readEditor(box, d) {
        if (!box || !d || typeof box.querySelectorAll !== 'function') return d;
        var v2 = false;
        box.querySelectorAll('[data-rt-v2]').forEach(function (e) {
            var f = e.getAttribute('data-rt-v2');
            if (f === 'scope') { if (e.value === 'page') { var pg = (d.sections || []).filter(function (s) { return s.type === 'pages' && s.pages && s.pages.length; })[0]; if (pg) { d.scope = 'page'; d.route = pg.pages[0]; v2 = true; } } else { delete d.scope; delete d.route; } }
            if (f === 'orientation') { if (e.value !== 'auto') { d.layout = { orientation: e.value, repeatHeader: true }; v2 = true; } else delete d.layout; }
            if (f === 'charts') { if (e.value !== 'native') { d.charts = e.value; v2 = true; } else delete d.charts; }
        });
        var by = {};
        box.querySelectorAll('[data-rt-b]').forEach(function (e) {
            var i = +e.getAttribute('data-rt-b'), o = (by[i] = by[i] || { all: [], on: [], extra: false });
            o.all.push(e.value); if (e.checked) o.on.push(e.value); if (e.getAttribute('data-cap') !== '1') o.extra = true;
        });
        Object.keys(by).forEach(function (i) {
            var s = d.sections[+i]; if (!s) return;
            // every captured block ticked (and no block that is only named by the template) = the whole page
            if (by[i].on.length === by[i].all.length && !by[i].extra) delete s.blocks;
            else { s.blocks = { include: by[i].on.slice(0, MAX_TITLES) }; v2 = true; }
        });
        if ((d.sections || []).some(function (s) { return s && s.blocks; })) v2 = true;
        if (v2) d.v = 2; else delete d.v;
        return d;
    }
    // picker actions → message text (or '' when nothing to say)
    function act(a, id, el) {
        var t = resolve(id), A = _auto();
        if (a === 'v51xlsx') {
            var X = G.WTS_xlsx;
            if (!X || X.NOT_BUILT || typeof X.exportJob !== 'function') return 'The workbook writer is not available in this build.';
            try { X.exportJob({ template: t || id }); } catch (e) { return 'The workbook could not be written.'; }
            return null;   // the picker closes
        }
        if (a === 'v51keep') { if (!t) return ''; var r = libKeep(t); return r.ok ? '“' + t.name + '” is kept on this device as well.' : (r.errors && r.errors[0]) || 'Not kept.'; }
        if (a === 'v51pagedef') { if (!t || !t.route) return ''; return setPageDefault(t.route, t.id) ? '“' + t.name + '” is now the default for the PDF / PNG / .docx / workbook exports of that page.' : 'Could not save.'; }
        if (!A) return '';
        var p = A.pref();
        if (a === 'v51auto' && el) { var r2 = el.getAttribute('data-route'), on = {}; Object.keys(p.on).forEach(function (k) { on[k] = p.on[k]; }); if (el.checked) on[r2] = true; else delete on[r2]; A.setPref({ on: on }); return el.checked ? 'The report is built when that run finishes.' : 'Automatic report off for that run.'; }
        if (a === 'v51autodl' && el) { A.setPref({ mode: el.checked ? 'download' : 'keep' }); return el.checked ? 'The workbook downloads at once when the run finishes (web).' : 'The report is kept; the banner offers the downloads.'; }
        if (a === 'v51autotpl' && el) { A.setPref({ template: el.checked && t ? t.id : null }); return ''; }
        return '';
    }

    G.WTS_reportTpl = {
        VERSION: VERSION, BUILTINS: BUILTINS, LIB_KEY: LIB_KEY,
        sanitizeExtra: sanitizeExtra, sanitizeSection: sanitizeSection, sanitizeBlocks: sanitizeBlocks, sanitizePageDefault: sanitizePageDefault,
        applyBlocks: applyBlocks, applyToModel: applyToModel, blocksFor: blocksFor, pageTemplate: pageTemplate, pageDefaults: pageDefaults, setPageDefault: setPageDefault,
        resolve: resolve, ensureBuiltins: ensureBuiltins, capturedTitles: capturedTitles,
        library: { list: library, keep: libKeep, remove: libRemove, templates: libTemplates },
        pickerHTML: pickerHTML, autoHTML: autoHTML, editorHeadHTML: editorHeadHTML, blockChooserHTML: blockChooserHTML, readEditor: readEditor, act: act
    };
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_reportTpl'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
    ensureBuiltins();
})();
