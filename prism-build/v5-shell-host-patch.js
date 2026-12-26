#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════
// v5-shell-host-patch.js — release 5.0 host edits of lane L8: renderHome job dashboard, header palette / settings buttons, nav search index, manifest link, page status for host routes (§3.8, §4.8).
// WAVE-0 SKELETON: EDITS is empty (the lane fills it). Same contract as help-host-patch.js: every edit is anchored on stable text
// (never a line number), guarded by a done marker (/* v5-shell-host-patch:Sn */) so a second run changes nothing, keeps the file's line
// endings, and its anchors are disjoint from every other host patch (tests/v5-patches.test.js applies the five patches in the fixed
// order of docs/V5-PLAN.md §5.3 and the three v5 patches in reverse, and compares).
// Edit shape: { id: 'S1', marker: '/* v5-shell-host-patch:S1 */', steps: [{ find: 'exact anchor text (once)', replace: 'text incl. the marker' }] }
//
//   node prism-build/v5-shell-host-patch.js            dry run (never writes)
//   node prism-build/v5-shell-host-patch.js --apply    patch well-testing-app.html in place (integrator only)
// require()-able: { EDITS, patch(html) → html, patchReport(html) → {out, report}, main }.
// ════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const DEFAULT_HTML = path.join(__dirname, '..', 'well-testing-app.html');

// Each edit: one marker, its anchors (exact host text found once), additive blocks + one-line hooks (disjoint from the help / wts /
// report / calc patches; tests/v5-patches.test.js applies all five in both orders).
const L = (...a) => a.join('\n');
const SHELL_BLOCK = String.raw`/* v5-shell-host-patch:S5 */
// ── 5.0 job workbench (docs/V5-PLAN.md §3.8 / §4.8; fixture tests/_v5-l8-shapes.js): page status, job dashboard on the home page,
// command palette (Ctrl/Cmd+K, one index with the sidebar search), Settings, stale chips (E1), phone header Tools panel (Escape,
// aria-controls) and the installable-app hooks (file launch, storage persistence, backup nudge). Event-driven only: no timers, no
// polling, no function wrapping. It never changes an input; the keys it writes are the ones §3.8 names.
const WTS_shell = (function () {
    const KEY_CLASS = { wts_unit_system: 'device', wtspref_decimal_comma: 'device',
        wtspref_backup_nudge_at: 'device', wts_base_conditions: 'job', wts_metric_gas_basis: 'job', wts_site_patm: 'job' };
// ── WEB:START — web only (sync-from-main.js strips it): the analytics consent key (owned by the consent block) is a device preference ──
    if (window.WTS_consent && window.WTS_consent.key) KEY_CLASS[window.WTS_consent.key] = 'device';
// ── WEB:END ──
// ── ACCT:START — the cloud switch is a device preference (web only) ──
    KEY_CLASS['wtspref_' + 'cloud_off'] = 'device';
// ── ACCT:END ──
    const CLS_TXT = { device: 'this device', job: 'this project', well: 'this well' };
    const NUDGE_KEY = 'wtspref_backup_nudge_at', NUDGE_DAYS = 7;
    const stale = {};                    // route → {at (ms), why}
    let palIdx = [], palSel = 0, palPrev = null, setPrev = null, installEvt = null, savedThisVisit = false;
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const snapOf = r => { try { return (_reportSnaps && _reportSnaps[r]) || null; } catch (e) { return null; } };
    const titleOf = r => { const t = __hubLabel(r); if (t && t !== r) return t; const e = (window.WTS_calcRegistry || {})[r]; return e && e.title ? String(e.title) : r; };
    // What the kept results of a page say: inputs changed after them (the note _staleSec put in front), or a limit that is not met - shown in red on the
    // page as "FAIL", "✗ …" or a red value. Red cells of a table are left out: a list of sizes always has some that do not fit.
    function verdict(sn) {
        const L = Array.isArray(sn.results) ? sn.results : [];
        if (L.some(s => s && s.stale)) return { state: 'stale', text: 'Inputs changed: press Calculate for new results' };
        for (const s of L) {
            for (const i of (s && s.items) || []) {
                if (!i || i.sem !== 'red') continue;
                if (i.type === 'kv') return { state: 'warn', text: i.label + ': ' + i.value };
                if (i.type === 'note' && /^\s*✗|\bFAIL/.test(i.text || '')) return { state: 'warn', text: String(i.text) };
            }
        }
        const t = L.map(s => String(s && s.title || '')).find(x => /\bFAIL|✗/.test(x));
        return t ? { state: 'warn', text: t } : null;
    }
    // ── page status (STATUS_FIELDS): a registry status() wins; host routes from their report snapshot time; stale over both ──
    // open = for the chip of the page that is open: its results are on the screen, the kept ones say nothing about them
    function status(route, open) {
        let st = null;
        const e = (window.WTS_calcRegistry || {})[route];
        if (e && typeof e.status === 'function') { try { st = e.status(); } catch (x) { st = null; } }
        const sn = snapOf(route), at = sn && sn.at ? String(sn.at) : null;
        if (!st && route === 'prism') {   // the fit itself knows whether data, model or period changed after it was made
            let f = null; try { f = typeof window.PRiSM_getLastFit === 'function' ? window.PRiSM_getLastFit() : null; } catch (x) { f = null; }
            // a workspace mode (DFIT) has a run of its own: the fit of the pressure test before it says nothing about it
            const X = window.PRiSM && (window.PRiSM_modeExt || {})[window.PRiSM.mode]; let r = null; try { r = X && typeof X.runState === 'function' ? X.runState() : null; } catch (x) { r = null; }
            if (r) f = r.done && r.why ? { stale: true, staleVals: r.why } : null;
            if (f && f.stale) return { state: 'stale', at: at, text: ('Inputs changed: ' + (f.staleVals || 'the data or the model after the fit')).slice(0, 80), next: { route: route, label: 'Recalculate' } };
        }
        if (!st || typeof st !== 'object') {
            const v = at && open !== true ? verdict(sn) : null;
            st = v ? { state: v.state, at: at, text: v.text.slice(0, 80), next: { route: route, label: v.state === 'stale' ? 'Recalculate' : 'Open' } } : at ? { state: 'result', at: at, text: 'Result captured', next: null } : { state: 'empty', at: null, text: 'No result yet', next: null };
        }
        const s = stale[route];
        if (s) {
            const tSnap = at ? Date.parse(at) : NaN;
            if (isFinite(tSnap) && tSnap > s.at) delete stale[route];
            else st = { state: 'stale', at: st.at || at, text: ('Inputs changed: ' + s.why).slice(0, 80), next: { route: route, label: 'Recalculate' } };
        }
        return st;
    }
    function markStale(routes, why) {
        const now = Date.now();
        routes.forEach(r => { if (snapOf(r) || ((window.WTS_calcRegistry || {})[r] && (window.WTS_state || {})[r])) stale[r] = { at: now, why: why }; });
        chip();
    }
    // The chip in the title line has this one writer: the reason a module gave for the open page (WTS_ui.stale), else a result on the page that waits for
    // Calculate, else what the list above says. One text; the reason is the tooltip.
    function chip() {
        const head = $('pgTitle'), host = head && head.parentNode;
        if (!host) return;
        let c = $('pgStaleChip'), why = null;
        const st = (typeof page === 'string' && page !== 'home') ? status(page, true) : null, body = $('pgBody');
        try { why = window.WTS_ui && window.WTS_ui.staleWhy ? window.WTS_ui.staleWhy() : null; } catch (e) { why = null; }
        const own = typeof page === 'string' && !!((window.WTS_calcRegistry || {})[page] || {}).ownStale;   // 6.5: a page that says itself when its results are old; the list is about its kept report
        if (why == null && !own && st && st.state === 'stale') why = String(st.text || '').replace(/^Inputs changed:?\s*/, '');
        if (why == null && body && body.querySelector && body.querySelector('.wts-stale')) why = 'press Calculate for new results';
        if (why == null) { if (c && c.parentNode) c.parentNode.removeChild(c); return; }
        if (!c) { c = document.createElement('span'); c.id = 'pgStaleChip'; c.className = 'v5-stale-chip'; c.setAttribute('role', 'status'); host.appendChild(c); }
        if (c.textContent !== '⚠ Inputs changed') c.textContent = '⚠ Inputs changed';
        c.title = why ? 'Inputs changed: ' + why : 'Inputs changed';
    }
    // ── job dashboard (DASH_FIELDS) ──
    function lastExport() {
        try {
            const A = window.WTS_audit; if (!A || typeof A.list !== 'function') return { lastExport: null, fingerprint: null };
            const l = A.list().filter(x => x && /export|signoff/.test(String(x.kind)));
            const e = l[l.length - 1];
            return e ? { lastExport: e.at || null, fingerprint: (e.sign && e.sign.fingerprint) || e.fingerprint || null } : { lastExport: null, fingerprint: null };
        } catch (x) { return { lastExport: null, fingerprint: null }; }
    }
    function dashModel() {
        let well = { id: null, name: '' };
        try { const W = window.WTS_wells, a = W && W.active ? W.active() : null; if (a) well = { id: a.id || a, name: String(a.name || (W.list ? (W.list().find(x => x.id === a || x.id === a.id) || {}).name : '') || '') }; } catch (e) {}
        let phases = [];
        try { const T = window.WTS_testlog; const p = T && typeof T.periods === 'function' ? T.periods() : null; if (Array.isArray(p)) phases = p.map(x => ({ id: x.id, kind: x.kind, t0: x.t0, t1: x.t1, stable: !!x.stable })); } catch (e) {}
        const routes = Object.keys(_reportSnaps || {}).concat(Object.keys(stale)).filter((r, i, a) => a.indexOf(r) === i && r !== 'home');
        const pages = routes.map(r => ({ route: r, title: titleOf(r), status: status(r) }))
            .sort((a, b) => String(b.status.at || '').localeCompare(String(a.status.at || '')));
        return { well: well, phases: phases, pages: pages, report: lastExport() };
    }
    function renderDash(body) {
        if (!body || !body.insertBefore) return null;
        const m = dashModel();
        const mark = s => s === 'stale' || s === 'warn' ? '⚠ ' : s === 'result' ? '✓ ' : '';
        const ch = p => '<button type="button" class="v5-chip v5-chip--' + esc(p.status.state) + '" data-v5nav="' + esc(p.route) + '" title="' + esc(p.status.text) + '">' + mark(p.status.state) + esc(p.title) + '</button>';
        const row = (k, h) => '<div class="v5-dash-row">' + (k ? '<span class="v5-dash-k">' + k + '</span>' : '') + h + '</div>';
        // what needs a look stands first; the rest of a long list behind one press
        const old1 = m.pages.filter(p => p.status.state === 'stale'), pg = m.pages.filter(p => p.status.state === 'warn').concat(m.pages.filter(p => !/^(stale|warn)$/.test(p.status.state)));
        const chips = (l, n) => '<span class="v5-chips">' + l.slice(0, n).map(ch).join('') + (l.length > n ? '<button type="button" class="v5-chip" data-v5act="pages" aria-expanded="false">' + (l.length - n) + ' more ▾</button><span class="v5-chips" hidden>' + l.slice(n).map(ch).join('') + '</span>' : '') + '</span>';
        let at = ''; try { const d = new Date(m.report.lastExport), now = new Date(); if (m.report.lastExport && !isNaN(d)) at = (d.toDateString() === now.toDateString() ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ') + d.toTimeString().slice(0, 5); } catch (e) { at = ''; }
        const d = document.createElement('div');
        d.id = 'wtsJobDash'; d.className = 'card v5-dash'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'Job');
        d.innerHTML = row('', '<b>' + esc(m.well.name || 'Single well') + '</b>') +
            (m.phases.length ? row('Phases', '<span class="v5-chips">' + m.phases.slice(0, 12).map(x => '<span class="v5-chip">' + esc(x.id || '') + ' ' + esc(x.kind || '') + (x.stable ? ' ✓' : '') + '</span>').join('') + '</span>') : '') +
            (old1.length ? row('Inputs changed', chips(old1, 4)) : '') +
            (pg.length || !old1.length ? row('Pages', pg.length ? chips(pg, 4) : '<span class="v5-muted">no results yet</span>') : '') +
            row('Last report', '<span' + (m.report.fingerprint ? ' title="Fingerprint ' + esc(String(m.report.fingerprint).slice(0, 16)) + '"' : '') + '>' + (at ? esc(at) : '<span class="v5-muted">none yet</span>') + '</span>');
        const old = $('wtsJobDash'); if (old && old.parentNode) old.parentNode.removeChild(old);
        body.insertBefore(d, body.firstChild);
        d.addEventListener('click', ev => {
            const t = ev.target && ev.target.closest ? ev.target.closest('[data-v5nav],[data-v5act]') : null;
            if (!t) return;
            const r = t.getAttribute('data-v5nav'), a = t.getAttribute('data-v5act');
            if (r) nav(r); else if (a === 'pages') { t.nextSibling.hidden = false; t.parentNode.removeChild(t); }
        });
        return m;
    }
    // ── command palette (PALETTE_ITEM; one index with the sidebar search: the same own-text as __sidebarFilter) ──
    // Save / Open from the search box and the backup reminder press the header's own File buttons: the same dialog, file picker, status text and
    // remembered file. (WTS_project.save() only builds the file and writes it nowhere; open() needs the header's hidden file input.)
    function headerFile(act) {
        const b = document.querySelector('[data-wts-project-toolbar="1"] [data-act="' + act + '"]'), P = window.WTS_project;
        if (b && typeof b.click === 'function') { b.click(); return true; }
        if (act !== 'save' || !P || typeof P.saveCurrent !== 'function') return false;
        Promise.resolve(P.saveCurrent()).then(null, () => {});
        return true;
    }
    // The commands are those of the header (WTS_header.table), so the two never differ.
    const commands = () => { try { return window.WTS_header && window.WTS_header.table ? window.WTS_header.table() : []; } catch (e) { return []; } };
    // Can the search box go there? In sight, or in a closed tab or fold that WTS_panes.reveal opens; not a field that is off or that the page hides itself.
    function within(c, b) {
        if (c.disabled || (c.matches && c.matches(':disabled'))) return false;
        const fold = c.closest('details:not([open])'), pane = c.closest('.wts-pane-off,[data-pane-off]');
        if (!c.getClientRects().length && !fold && !pane) return false;
        for (let e = c; e && e !== b; e = e.parentElement) if (getComputedStyle(e).display === 'none') return false;
        return pane || getComputedStyle(c).visibility !== 'hidden';
    }
    // The fields of the open page: "Pipe roughness · Fluid and heat" (its label without the unit, and its tab, or the heading it stands under).
    function fields() {
        const b = $('pgBody'), out = []; if (!b || !b.querySelectorAll || (typeof page === 'string' && page === 'home')) return out;
        const clean = l => { const c = l.cloneNode(true); Array.from(c.querySelectorAll('button,input,select,textarea,.wts-lu,.wts-help-icon,[class*="chip"],[data-badge-for]')).forEach(n => n.remove()); return String(c.textContent || '').replace(/\s+/g, ' ').replace(/\s+([,;:])/g, '$1').trim(); };
        Array.from(b.querySelectorAll('.fg-item')).forEach(f => {
            const l = f.querySelector('label'), c = f.querySelector('input,select,textarea'); if (!l || !c || c.type === 'hidden') return;
            if (!within(c, b)) return;
            const t = clean(l); if (!t) return;
            let w = ''; try { w = window.WTS_panes && window.WTS_panes.where ? window.WTS_panes.where(f) : ''; } catch (e) { w = ''; }
            if (!w) { const box = f.closest('.card,.rbox'), h = box && box.querySelector('.card-title,.rbox-title'); w = h ? clean(h) : ''; }
            out.push({ id: 'field:' + (c.id || out.length), kind: 'field', label: t + (w && w !== t ? ' · ' + w : ''), keywords: ['field', c.id || ''], run: () => { if (window.WTS_panes && window.WTS_panes.reveal) window.WTS_panes.reveal(c, { focus: true, ring: true }); else c.focus(); } });
        });
        return out;
    }
    function buildIndex() {
        const out = [], seen = {}, sb = $('sidebar');
        Array.from((sb && sb.querySelectorAll) ? sb.querySelectorAll('.nav-btn[data-p]') : []).forEach(b => {
            const p = b.getAttribute('data-p'); if (!p || seen[p]) return; seen[p] = 1;
            const h = __hubOf(p);
            out.push({ id: 'page:' + p, kind: 'page', label: __hubLabel(p), keywords: [(h ? __NAV_HUBS[h].title : ''), b.textContent, p, __uiRegText(p)].join(' ').replace(/\s+/g, ' ').trim().split(' '), route: p, run: () => nav(p) });
        });
        commands().forEach(a => out.push({ id: 'action:' + a.id, kind: 'action', label: a.label, keywords: a.keywords.slice(), run: a.run }));
        try { const W = window.WTS_wells, l = W && W.list ? W.list() : []; if (l.length > 1) l.forEach(w => out.push({ id: 'well:' + w.id, kind: 'well', label: 'Well: ' + (w.name || w.id), keywords: ['well', String(w.name || '')], run: () => W.switchTo(w.id) })); } catch (e) {}
        return out.concat(fields());
    }
    function search(q) {
        const toks = __uiTokens(q);
        if (!palIdx.length) palIdx = buildIndex();
        if (!toks.length) {
            const rec = __uiList(__UI_RECENT).map(r => palIdx.find(x => x.route === r)).filter(Boolean);
            return rec.concat(palIdx.filter(x => x.kind === 'action'));
        }
        const hits = [];
        palIdx.forEach((x, i) => {
            const lab = x.label.toLowerCase();
            const score = __uiMatch(toks, lab) ? 0 : (__uiMatch(toks, x.label + ' ' + x.keywords.join(' ')) ? 1 : -1);
            if (score >= 0) hits.push({ x: x, s: score + (x.kind === 'page' ? 0 : x.kind === 'field' ? 0.3 : 0.5), i: i });
        });
        return hits.sort((a, b) => a.s - b.s || a.i - b.i).map(h => h.x);
    }
    function drawList() {
        const inp = $('wtsPalIn'), ul = $('wtsPalList'); if (!inp || !ul) return;
        const items = search(inp.value).slice(0, 40);
        ul.__items = items;
        if (palSel >= items.length) palSel = items.length - 1; if (palSel < 0) palSel = 0;
        ul.innerHTML = items.length ? items.map((x, k) => '<li role="option" id="wtsPalOpt' + k + '" class="v5-pal-opt' + (k === palSel ? ' v5-pal-on' : '') + '" aria-selected="' + (k === palSel) + '" data-k="' + k + '">' +
            '<span class="v5-pal-kind">' + esc(x.kind) + '</span>' + esc(x.label) + '</li>').join('') : '<li class="v5-pal-none" role="option" aria-disabled="true">No match</li>';
        inp.setAttribute('aria-activedescendant', items.length ? 'wtsPalOpt' + palSel : '');
        inp.setAttribute('aria-expanded', 'true');
        const on = $('wtsPalOpt' + palSel); if (on && on.scrollIntoView) { try { on.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    }
    function runSel(k) {
        const ul = $('wtsPalList'), items = (ul && ul.__items) || [], it = items[k == null ? palSel : k];
        if (!it) return null;
        closePalette(true);
        try { it.run(); } catch (e) { console.warn('[palette]', e); }
        return it;
    }
    function openPalette(q) {
        let ov = $('wtsPal');
        if (!ov) {
            ov = document.createElement('div'); ov.id = 'wtsPal'; ov.className = 'v5-ov';
            ov.innerHTML = '<div class="v5-pal" role="dialog" aria-modal="true" aria-label="Search pages, commands and the fields of this page">' +
                '<input id="wtsPalIn" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="wtsPalList" aria-label="Search pages, commands and the fields of this page" placeholder="Page, command or field of this page…" autocomplete="off" spellcheck="false">' +
                '<ul id="wtsPalList" role="listbox" aria-label="Results"></ul><div class="v5-muted v5-pal-hint">↑ ↓ to move · Enter to open · Esc to close</div></div>';
            document.body.appendChild(ov);
            ov.addEventListener('mousedown', e => { if (e.target === ov) closePalette(); });
            const inp = $('wtsPalIn');
            inp.addEventListener('input', () => { palSel = 0; drawList(); });
            inp.addEventListener('keydown', e => {
                const n = (($('wtsPalList') || {}).__items || []).length;
                if (e.key === 'ArrowDown') { e.preventDefault(); palSel = n ? (palSel + 1) % n : 0; drawList(); }
                else if (e.key === 'ArrowUp') { e.preventDefault(); palSel = n ? (palSel - 1 + n) % n : 0; drawList(); }
                else if (e.key === 'Enter') { e.preventDefault(); runSel(); }
                else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
            });
            $('wtsPalList').addEventListener('click', e => { const li = e.target && e.target.closest ? e.target.closest('[data-k]') : null; if (li) runSel(+li.getAttribute('data-k')); });
        }
        palPrev = document.activeElement || null;
        palIdx = buildIndex(); palSel = 0;
        ov.hidden = false; ov.style.display = '';
        const inp = $('wtsPalIn'); inp.value = q == null ? '' : String(q);
        drawList();
        try { inp.focus(); } catch (e) {}
        return true;
    }
    function closePalette(keepFocus) {
        const ov = $('wtsPal'); if (!ov || ov.hidden) return false;
        ov.hidden = true; ov.style.display = 'none';
        const inp = $('wtsPalIn'); if (inp) inp.setAttribute('aria-expanded', 'false');
        if (!keepFocus && palPrev && palPrev.focus) { try { palPrev.focus(); } catch (e) {} }
        return true;
    }
    // ── Settings (SETTINGS_KEYS, KEY_CLASS) ──
    const clsTag = k => '<span class="v5-cls" title="' + esc(k) + '">' + esc(CLS_TXT[KEY_CLASS[k]] || '') + '</span>';
    function storageText(cb) {
        const S = window.WTS_store;
        const fmtB = b => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' kB');
        let ls = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), v = localStorage.getItem(k); ls += (k.length + (v ? v.length : 0)) * 2; } } catch (e) {}
        const base = 'Browser storage in use: ' + fmtB(ls);
        if (S && typeof S.usage === 'function') {
            try { Promise.resolve(S.usage()).then(u => cb(base + (u && isFinite(u.bytes) ? ' · project store ' + fmtB(u.bytes) + (u.quota ? ' of ' + fmtB(u.quota) : '') : ''))).catch(() => cb(base)); } catch (e) { cb(base); }
        } else cb(base);
        return base;
    }
    function openSettings() {
        let ov = $('wtsSet');
        if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
        ov = document.createElement('div'); ov.id = 'wtsSet'; ov.className = 'v5-ov';
        const U = window.WTS_units, sys = U && U.getSystem ? U.getSystem() : 'imperial';
        const A = window.WTS_a11y, dc = !!(A && A.decimalComma && A.decimalComma());
        const BC = window.WTS_baseConditions;   // 'calculator default' = every page keeps its own base: no single value to show
        let bc = ''; try { bc = (BC && typeof BC.isSet === 'function' && BC.isSet()) ? _baseCond(60, 14.696).label || '' : ''; } catch (e) {}
        const P = window.WTS_baseConditions && window.WTS_baseConditions.patm, patm = P && P.get ? P.get() : null;
        let h = '<div class="v5-set" role="dialog" aria-modal="true" aria-labelledby="wtsSetT"><div class="v5-set-h"><h3 id="wtsSetT">Settings</h3><button type="button" class="btn btn-secondary" id="wtsSetX" aria-label="Close settings">&#215;</button></div>' +
            '<div class="v5-set-row"><span class="v5-set-l">Units and numbers</span><span style="flex:1 1 220px">' + (sys === 'metric' ? 'Metric' : 'Field units') + ' · ' + (dc ? '1234,5' : '1,234.5') + ' <span class="v5-muted">(this device)</span><br>Standard conditions: <span id="wtsSetStd">' + esc(bc || 'each calculator’s own') + '</span> · Site pressure: ' + esc(patm == null ? 'each page’s own' : _uMetric() ? _uFmt(patm, 'pressureA', 1) : fmt(patm, 3) + ' psia') + ' <span class="v5-muted">(this project)</span></span><button type="button" class="btn btn-secondary" id="wtsSetUnitsGo">Units menu</button></div>' +
            '<div class="v5-set-row"><span class="v5-set-l">Storage</span><span id="wtsSetStore">…</span><button type="button" class="btn btn-secondary" id="wtsSetPersist">Keep data on this device</button></div>' +
            '<div class="v5-set-row"><span class="v5-set-l">Methods register</span><span class="v5-muted">every method and assumption, verified or provisional</span><button type="button" class="btn btn-secondary" id="wtsSetMethods" aria-expanded="false" aria-controls="wtsSetMethodsBox">Show</button><div id="wtsSetMethodsBox" style="width:100%"></div></div>' +
            '<div class="v5-set-row"><span class="v5-set-l">Offline</span><span id="wtsSetOffline">' + esc(offlineText()) + '</span>' + (installEvt ? '<button type="button" class="btn btn-secondary" id="wtsSetInstall">Install app</button>' : '') + '</div>';
// ── WEB:START — Settings: analytics consent (web only; the iOS app has no analytics) ──
        const consent = window.WTS_consent && typeof window.WTS_consent.choice === 'function' ? (window.WTS_consent.choice() || 'not asked') : null;
        if (consent != null) h += '<div class="v5-set-row"><span class="v5-set-l">Analytics</span><span>' + esc(consent) + '</span><button type="button" class="btn btn-secondary" id="wtsSetConsent">Change</button>' + clsTag(window.WTS_consent.key) + '</div>';
// ── WEB:END ──
// ── ACCT:START — Settings: cloud accounts on / off (web only; the same device switch as ?cloud=0 / ?cloud=1) ──
        h += '<div class="v5-set-row"><label for="wtsSetCloud">Cloud accounts</label><input type="checkbox" id="wtsSetCloud"' + (localStorage.getItem('wtspref_cloud_off') ? '' : ' checked') + '><span class="v5-muted">applies on the next load</span>' + clsTag('wtspref_cloud_off') + '</div>';
// ── ACCT:END ──
        h += '<div class="v5-set-msg" id="wtsSetMsg" role="status"></div></div>';
        ov.innerHTML = h;
        document.body.appendChild(ov);
        setPrev = document.activeElement || null;
        storageText(t => { const e = $('wtsSetStore'); if (e) e.textContent = t; });
        swStatus();
        const msg = t => { const e = $('wtsSetMsg'); if (e) e.textContent = t; };
        ov.addEventListener('mousedown', e => { if (e.target === ov) closeSettings(); });
        $('wtsSetX').addEventListener('click', () => closeSettings());
        $('wtsSetMethods').addEventListener('click', e => { const box = $('wtsSetMethodsBox'), M = window.WTS_methods; if (!box) return; const open = !box.firstChild; box.innerHTML = ''; if (open && M && typeof M.render === 'function') { try { M.render(box); } catch (er) { box.textContent = 'The methods register could not be shown.'; } } e.target.textContent = open ? 'Hide' : 'Show'; e.target.setAttribute('aria-expanded', open ? 'true' : 'false'); });
        $('wtsSetUnitsGo').addEventListener('click', () => { closeSettings(); if (window.WTS_header && window.WTS_header.openUnits) window.WTS_header.openUnits(); });
        $('wtsSetPersist').addEventListener('click', () => {
            const st = navigator.storage;
            if (!st || typeof st.persist !== 'function') { msg('This browser cannot keep site data from being cleared automatically.'); return; }
            Promise.resolve(st.persist()).then(ok => msg(ok ? 'The browser will keep this site’s data unless you clear it.' : 'The browser did not grant persistent storage (it may ask again later).'), () => msg('Persistent storage not available.'));
        });
        const ins = $('wtsSetInstall'); if (ins) ins.addEventListener('click', () => { const e = installEvt; installEvt = null; try { e.prompt(); } catch (x) {} ins.disabled = true; });
// ── WEB:START — the consent row's button (web only) ──
        const cs = $('wtsSetConsent'); if (cs) cs.addEventListener('click', () => { closeSettings(); try { window.WTS_consent.open(); } catch (e) {} });
// ── WEB:END ──
// ── ACCT:START — Settings: the cloud switch writes the same device key as ?cloud=0 / ?cloud=1 ──
        const cl = $('wtsSetCloud'); if (cl) cl.addEventListener('change', e => { try { if (e.target.checked) window.WTS_lsRemove('wtspref_cloud_off'); else window.WTS_lsSet('wtspref_cloud_off', '1', { raw: true }); } catch (x) {} msg('Cloud accounts ' + (e.target.checked ? 'on' : 'off') + ' on this device from the next load.'); });
// ── ACCT:END ──
        try { $('wtsSetUnitsGo').focus(); } catch (e) {}
        return ov;
    }
    function closeSettings() {
        const ov = $('wtsSet'); if (!ov) return false;
        if (ov.parentNode) ov.parentNode.removeChild(ov);
        if (setPrev && setPrev.focus) { try { setPrev.focus(); } catch (e) {} }
        return true;
    }
    let swShell = null;
    let offlineText = () => 'Not available here (the app files are on this device).';
// ── WEB:START — offline copy status (web only; the iOS app has no service worker) ──
    offlineText = function () {
        const O = window.WTS_offline;
        if (!O || typeof O.state !== 'function') return 'Not available here (the app files are on this device).';
        const s = O.state().status;
        if (swShell === true) return 'Offline ready: the app page is stored on this device.';
        if (/^off:/.test(s)) return 'Offline copy off (' + s.slice(4) + ').';
        return s === 'registered' ? 'Service worker registered; the app page is being stored.' : 'Offline copy: ' + s + '.';
    };
// ── WEB:END ──
    function swStatus() {
        try {
            const sw = navigator.serviceWorker, c = sw && sw.controller;
            if (!c || !c.postMessage) return false;
            c.postMessage({ type: 'WTS_SW_STATUS', url: String(location.href).split('#')[0].split('?')[0] });
            return true;
        } catch (e) { return false; }
    }
    // ── installable app: files opened from the operating system (file handlers, supported desktop browsers) ──
    function launchFile(name, text) {
        name = String(name || '').toLowerCase();
        if (/\.h2oilproj$/.test(name)) { const P = window.WTS_project; return P && P.load ? P.load(String(text)) : null; }
        if (/\.wdrun$/.test(name)) { nav('welldyn'); const W = window.WTS_welldyn_page; return W && W.load ? W.load(String(text)) : null; }
        return null;
    }
    // ── backup nudge: only when a result exists, a week after the last nudge or save, and only on a return to the page ──
    function nudge(now) {
        now = now || Date.now();
        if (savedThisVisit || !Object.keys(_reportSnaps || {}).length) return false;
        let last = NaN; try { last = Date.parse(localStorage.getItem(NUDGE_KEY) || ''); } catch (e) {}
        if (isFinite(last) && now - last < NUDGE_DAYS * 864e5) return false;
        if (__noteBar.has('wtsNudge')) return false;
        const bar = document.createElement('div'); bar.id = 'wtsNudge'; bar.className = 'v5-nudge'; bar.setAttribute('role', 'status');
        bar.innerHTML = '<span>Your work lives in this browser. Save a project file as a backup.</span><button type="button" class="btn btn-primary" id="wtsNudgeSave">Save project</button><button type="button" class="btn btn-secondary" id="wtsNudgeLater" aria-label="Later">Later</button>';
        const done = () => { try { __lsSetRaw(NUDGE_KEY, new Date().toISOString()); } catch (e) {} __noteBar('wtsNudge'); };
        // the bar goes, and the 7 days start, when the file is written (wts:projectfile below); after a cancelled dialog it stays
        bar.querySelector('#wtsNudgeSave').addEventListener('click', () => { headerFile('save'); });
        bar.querySelector('#wtsNudgeLater').addEventListener('click', done);
        __noteBar('wtsNudge', bar, true);
        return true;
    }
    // ── B9: on a switch to Metric with standard conditions at "calculator default", offer 15 °C / 101.325 kPa (once per visit; the
    //    choice is the existing job key wts_base_conditions through WTS_baseConditions.set — nothing changes without a click) ──
    let b9Offered = false;
    function offerMetricBase() {
        const B = window.WTS_baseConditions, U = window.WTS_units;
        if (b9Offered || !B || typeof B.set !== 'function' || (typeof B.isSet === 'function' && B.isSet()) || !U || !U.getSystem || U.getSystem() !== 'metric') return false;
        b9Offered = true;
        if (__noteBar.has('wtsB9')) return false;
        const bar = document.createElement('div'); bar.id = 'wtsB9'; bar.className = 'v5-nudge'; bar.setAttribute('role', 'status');
        bar.innerHTML = '<span>Metric: refer standard volumes to 15 °C / 101.325 kPa for this project? (Now each calculator uses its own default.)</span>' +
            '<button type="button" class="btn btn-primary" id="wtsB9Yes">Use 15 °C / 101.325 kPa</button><button type="button" class="btn btn-secondary" id="wtsB9No">Keep</button>';
        const close = () => __noteBar('wtsB9');
        bar.querySelector('#wtsB9Yes').addEventListener('click', () => { try { B.set('15C_101.325'); } catch (e) {} close(); });
        bar.querySelector('#wtsB9No').addEventListener('click', close);
        __noteBar('wtsB9', bar);
        return true;
    }
    // The question belongs to Metric with "calculator default": it goes away with Imperial or with a choice in the Std selector, and, not
    // answered, is asked again with the next switch to Metric.
    function dropMetricOffer() {
        const B = window.WTS_baseConditions, U = window.WTS_units;
        const std = !!(B && typeof B.isSet === 'function' && B.isSet());
        if (!__noteBar.has('wtsB9') || (!std && U && U.getSystem && U.getSystem() === 'metric')) return false;
        __noteBar('wtsB9');
        if (!std) b9Offered = false;
        return true;
    }
    // ── wiring ──
    function init() {
        if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return false;
        const pb = $('wtsPalBtn'); if (pb) pb.addEventListener('click', () => openPalette());
        const sb = $('wtsSetBtn'); if (sb) sb.addEventListener('click', () => openSettings());
        document.addEventListener('keydown', e => {
            // Ctrl/Cmd+K only — never Ctrl+Z / Ctrl+Y (PRiSM undo / redo) or Ctrl+S
            if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && String(e.key).toLowerCase() === 'k') {
                e.preventDefault();
                if ($('wtsPal') && !$('wtsPal').hidden) closePalette(); else openPalette();
                return;
            }
            if (e.key === 'Escape') {
                if ($('wtsPal') && !$('wtsPal').hidden) { closePalette(); return; }
                if ($('wtsSet')) closeSettings();
            }
        });
        document.addEventListener('h2oil:pagechange', ev => {
            closePalette(true); palIdx = [];
            const p = ev && ev.detail && ev.detail.page;
            if (p === 'home') renderDash($('pgBody'));
            chip();
        });
        // PRiSM events are dispatched on window (PRiSM_emit)
        if (typeof window.addEventListener === 'function') {
            // no rule of its own for PRiSM: the fit knows what it was made with (PRiSM_getLastFit().stale), the page gives the reason (WTS_ui.stale)
            window.addEventListener('prism:well-changed', chip);
            window.addEventListener('prism:fit-updated', () => { delete stale.prism; chip(); });
            ['prism:dataset-loaded', 'prism:model-changed', 'prism:period-changed'].forEach(t => window.addEventListener(t, () => { if (page === 'prism') chip(); }));
        }
        document.addEventListener('wts:wellperf-model-changed', () => markStale(['welldyn'], 'the Well Performance model'));
        document.addEventListener('wts:base-conditions-changed', () => markStale(Object.keys(_reportSnaps || {}).filter(r => r !== page), 'standard conditions'));
        document.addEventListener('wts:site-patm-changed', () => markStale(['aga3', 'choke', 'chokeflow', 'chokeperf', 'turbmeter', 'orifice', 'oilgas', 'seprate', 'sephand', 'prv', 'testlog'].filter(r => r !== page), 'site atmospheric pressure'));
        document.addEventListener('wts:ls-write', ev => {
            const k = ev && ev.detail && ev.detail.key;
            if (k === 'h2oil_client_info') markStale(Object.keys(_reportSnaps || {}).filter(r => r !== 'clientinfo' && r !== page), 'Client & Well Info');
            if (k === 'wts_report_snapshots') chip();
        });
        document.addEventListener('wts:projectfile', ev => {   // {name} after a save or an open; null after New (nothing was saved)
            if (!ev || !ev.detail) return;
            savedThisVisit = true; try { __lsSetRaw(NUDGE_KEY, new Date().toISOString()); } catch (e) {}
            __noteBar('wtsNudge');
        });
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') nudge(); });
        document.addEventListener('wts:unit-system-changed', () => { dropMetricOffer(); offerMetricBase(); });
        document.addEventListener('wts:base-conditions-changed', () => dropMetricOffer());
        if (typeof window.addEventListener === 'function') window.addEventListener('beforeinstallprompt', e => { try { e.preventDefault(); } catch (x) {} installEvt = e; });
        try {
            const sw = navigator.serviceWorker;
            if (sw && sw.addEventListener) sw.addEventListener('message', ev => { const d = ev && ev.data; if (d && d.type === 'WTS_SW_STATUS') { swShell = !!d.shell; const e = $('wtsSetOffline'); if (e) e.textContent = offlineText(); } });
        } catch (e) {}
        try {
            if (window.launchQueue && typeof window.launchQueue.setConsumer === 'function') {
                window.launchQueue.setConsumer(params => {
                    const fs = (params && params.files) || [];
                    fs.forEach(h => { try { Promise.resolve(h.getFile()).then(f => f.text().then(t => launchFile(f.name, t))); } catch (e) {} });
                });
            }
        } catch (e) {}
    }
    return { init, status, markStale, stale: () => JSON.parse(JSON.stringify(stale)), dashModel, renderDash, search, buildIndex, openPalette, closePalette, runSel,
        openSettings, closeSettings, launchFile, nudge, offerMetricBase, KEY_CLASS, get ACTIONS() { return commands().map(a => a.id); }, chip };
})();
window.WTS_shell = WTS_shell;
WTS_shell.init();

`;
const SHELL_CSS = String.raw`        /* v5-shell-host-patch:S2 — 5.0 workbench: palette, Settings, job dashboard, stale chip, backup nudge, phone header targets */
        .v5-ov { position: fixed; inset: 0; z-index: 10050; background: rgba(1,4,9,.55); display: flex; align-items: flex-start; justify-content: center; padding: 10vh 16px 16px; }
        .v5-ov[hidden] { display: none !important; }
        .v5-pal, .v5-set { width: min(640px, 100%); background: var(--bg2); color: var(--text); border: 1px solid var(--border); border-radius: 10px; box-shadow: 0 12px 40px rgba(0,0,0,.45); padding: 10px; max-height: 80vh; overflow: auto; display: block; }
        #wtsPalIn { width: 100%; box-sizing: border-box; font-size: 15px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); color: var(--text); }
        #wtsPalList { list-style: none; margin: 8px 0 4px; padding: 0; max-height: 52vh; overflow: auto; }
        .v5-pal-opt { padding: 8px 10px; border-radius: 6px; cursor: pointer; display: flex; gap: 8px; align-items: center; min-height: 32px; box-sizing: border-box; }
        .v5-pal-opt.v5-pal-on, .v5-pal-opt:hover { background: var(--bg3); color: var(--accent); }
        .v5-pal-kind { font-size: 10px; text-transform: uppercase; letter-spacing: .04em; color: var(--text3); min-width: 46px; }
        .v5-pal-none { padding: 8px 10px; color: var(--text3); }
        .v5-muted { color: var(--text3); font-size: 12px; }
        .v5-pal-hint { padding: 2px 4px; }
        .v5-set-h { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
        .v5-set-h h3 { margin: 0; font-size: 16px; }
        .v5-set-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 8px 2px; border-top: 1px solid var(--border); font-size: 13px; }
        .v5-set-row > label, .v5-set-l { min-width: 190px; color: var(--text2); }
        .v5-set-row input[type=number] { width: 110px; }
        .v5-cls { margin-left: auto; font-size: 11px; color: var(--text3); border: 1px solid var(--border); border-radius: 10px; padding: 1px 7px; }
        .v5-set-msg { min-height: 18px; font-size: 12px; color: var(--accent); padding-top: 6px; }
        .v5-dash .v5-dash-row { display: flex; gap: 10px; align-items: flex-start; padding: 5px 0; font-size: 13px; }
        .v5-dash .v5-dash-k { min-width: 70px; color: var(--text3); font-size: 12px; padding-top: 4px; }
        .v5-chips { display: flex; flex-wrap: wrap; gap: 6px; }
        .v5-chip { border: 1px solid var(--border); background: var(--bg3); color: var(--text2); border-radius: 12px; padding: 3px 9px; font-size: 12px; cursor: pointer; min-height: 26px; }
        .v5-chip--result { color: var(--green); } .v5-chip--stale, .v5-chip--warn { color: var(--yellow); border-color: var(--yellow); }
        .v5-stale-chip { display: inline-block; margin-top: 4px; font-size: 12px; color: var(--yellow); border: 1px solid var(--yellow); border-radius: 12px; padding: 1px 8px; }
        .v5-nudge { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 10045; background: var(--bg3); color: var(--text); border: 1px solid var(--border); border-radius: 8px; padding: 8px 10px 8px 14px; display: flex; gap: 10px; align-items: center; font-size: 13px; max-width: calc(100vw - 32px); }
        .v5-hdr-btn { height: 30px; padding: 0 10px; border: 1px solid var(--border); border-radius: 15px; background: var(--bg2); color: var(--text2); font: inherit; font-size: 12px; cursor: pointer; }
        .v5-hdr-btn:hover, .v5-hdr-btn:focus-visible { color: var(--accent); border-color: var(--accent); }
        @media (max-width: 600px) {
            .page-header.ph-more #wts_unit_toggle_host button, .page-header.ph-more #wts_unit_toggle_host select { min-height: 32px; }   /* crosscut-48-06 */
            .v5-ov { padding: 12px; }
            .v5-set-row > label, .v5-set-l { min-width: 0; width: 100%; }
        }
`;
const EDITS = [
  // S1 installable web app: the manifest link (web only — sync-from-main.js strips the MANIFEST block from the iOS bundle)
  { id: 'S1', marker: '<!-- v5-shell-host-patch:S1 -->', steps: [
    { find: '<html lang="en">\n<head>',
      replace: L('<html lang="en">', '<head>',
        '    <!-- MANIFEST:START — installable web app (5.0; web only, stripped from the iOS bundle by ios-app/scripts/sync-from-main.js) --><!-- v5-shell-host-patch:S1 -->',
        '    <link rel="manifest" href="manifest.webmanifest">',
        '    <link rel="icon" href="favicon.ico" sizes="16x16 32x32 48x48">',
        '    <link rel="icon" href="favicon.svg" type="image/svg+xml">',
        '    <link rel="apple-touch-icon" href="apple-touch-icon.png">',
        '    <!-- MANIFEST:END -->') },
  ] },
  // S2 styles
  { id: 'S2', marker: '/* v5-shell-host-patch:S2', steps: [
    { find: '        /* ── Stacked input tables on phones ──', replace: SHELL_CSS + '        /* ── Stacked input tables on phones ──' },
  ] },
  // S3 header buttons: command palette (useful on touch, Ctrl/Cmd+K elsewhere) and Settings
  { id: 'S3', marker: '<!-- v5-shell-host-patch:S3 -->', steps: [
    { find: '            <div id="wts_quick_report_host"></div>',
      replace: L('            <div id="wts_quick_report_host"></div>',
        '            <!-- v5-shell-host-patch:S3 --><div class="rest-two"><button type="button" id="wtsPalBtn" class="v5-hdr-btn" title="Search pages and commands (Ctrl+K)" aria-label="Search pages and commands">&#9906; Search</button><button type="button" id="wtsSetBtn" class="v5-hdr-btn" title="Settings" aria-label="Settings">&#9881;</button></div>') },
  ] },
  // S5 the workbench module (both platforms; its cloud row sits in an ACCT block)
  { id: 'S5', marker: '/* v5-shell-host-patch:S5 */', steps: [
    { find: '// ── Universal blob saver: real save dialog where supported, otherwise download ──',
      replace: SHELL_BLOCK + '// ── Universal blob saver: real save dialog where supported, otherwise download ──' },
  ] },
];

const count = (s, sub) => { let n = 0, i = 0; while ((i = s.indexOf(sub, i)) !== -1) { n++; i += sub.length; } return n; };
function patchReport(html) {
  const crlf = html.includes('\r\n');
  const eol = (s) => (crlf ? s.replace(/\r?\n/g, '\r\n') : s);
  let out = html;
  const report = [];
  for (const e of EDITS) {
    if (out.includes(e.marker)) { report.push({ id: e.id, status: 'already' }); continue; }
    const probs = [];
    for (const s of e.steps) { const n = count(out, eol(s.find)); if (n !== 1) probs.push('anchor found ' + n + '× : ' + s.find.split('\n')[0].slice(0, 70)); }
    if (probs.length) { report.push({ id: e.id, status: 'anchor', detail: probs.join(' | ') }); continue; }
    for (const s of e.steps) out = out.replace(eol(s.find), () => eol(s.replace));
    report.push({ id: e.id, status: 'applied' });
  }
  return { out, report };
}
function patch(html) {
  const r = patchReport(html);
  const bad = r.report.filter((x) => x.status === 'anchor');
  if (bad.length) throw new Error('[v5-shell-host-patch] ' + bad.map((x) => x.id + ': ' + x.detail).join('; '));
  return r.out;
}
function main(argv) {
  argv = argv || process.argv.slice(2);
  const html = fs.readFileSync(DEFAULT_HTML, 'utf8');
  const { out, report } = patchReport(html);
  console.log('[v5-shell-host-patch] ' + (argv.includes('--apply') ? '' : 'CHECK (dry run) ') + DEFAULT_HTML + ' — ' + EDITS.length + ' edit(s)');
  report.forEach((r) => console.log('  ' + r.status.padEnd(9) + r.id + (r.detail ? '  ' + r.detail : '')));
  if (report.some((r) => r.status === 'anchor')) { process.exitCode = 1; return 1; }
  if (argv.includes('--apply') && out !== html) fs.writeFileSync(DEFAULT_HTML, out);
  return 0;
}
if (require.main === module) main();
module.exports = { EDITS, patch, patchReport, main };
