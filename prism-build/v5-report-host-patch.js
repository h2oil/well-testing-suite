#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════
// v5-report-host-patch.js — release 5.0 host edits of lane L7 (Reports 2.0): report-model section types (RT_TYPES / RT_BUILTIN),
// the job-level report model, WTS_report.fingerprint / canonicalModel / canon (rule R-FP), "Check report", document settings and the
// sign-off block, snapshot context (crosscut-48-03), capture on leave (crosscut-48-09), the CSV Number / Unit rule (metering-r04 / -r05,
// units-48-05, crosscut-48-05, welltest-48-08, dfit_buildup-19), the page size and the .docx / .xlsx exports
// (docs/V5-PLAN.md §3.7, §4.7, §11.2; fixture tests/_v5-l7-shapes.js).
// Same contract as help-host-patch.js: every edit is anchored on stable text (never a line number), guarded by a done marker
// (/* v5-report-host-patch:Rn */) so a second run changes nothing, keeps the file's line endings, and its anchors are disjoint from every
// other host patch (tests/v5-patches.test.js applies the five patches in the fixed order of docs/V5-PLAN.md §5.3 and the three v5
// patches in reverse, and compares).
// Edit shape: { id: 'R1', marker: '/* v5-report-host-patch:R1 */', steps: [{ find: 'exact anchor text (once)', replace: 'text incl. the marker' }] }
//
// Identity rule (L7-SNAP-ID): with no new data (no test data sheet periods, budgets, plan, findings, sign-offs, document settings) every
// report body and page model is byte-identical to 4.8.1 — the new sections emit nothing when their source is a Wave-0 stub or empty, the
// document header appears only when document settings exist, and an Imperial / point-decimal snapshot is stored exactly as before (ctx
// is added only for another context). The fingerprint is edit detection, never a tamper-proof or electronic-record claim.
//
//   node prism-build/v5-report-host-patch.js            dry run (never writes)
//   node prism-build/v5-report-host-patch.js --apply    patch well-testing-app.html in place (integrator only)
// require()-able: { EDITS, patch(html) → html, patchReport(html) → {out, report}, main }.
// ════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const DEFAULT_HTML = path.join(__dirname, '..', 'well-testing-app.html');
const M = (n) => '/* v5-report-host-patch:' + n + ' */';
const MS = (n, sfx) => '/* v5-report-host-patch:' + n + '-' + sfx + ' */';

// ── R9: the Reports 2.0 block (host scope, inserted before "Export results as CSV / JSON (P9)") ──
const BLOCK = String.raw`
// ── Reports 2.0 (release 5.0, lane L7; docs/V5-PLAN.md §3.7, §4.7) ── ` + M('R9') + String.raw`
// New report section types render into the report model ({title, items[kv|note|table|img]}) through _itemHTML, so PDF, PNG, the Quick
// Report and .docx share one model. Every builder returns [] when its source is missing, a Wave-0 stub (NOT_BUILT) or empty — the report
// is then byte-identical to 4.8.1. Cross-file engines are read at call time. Field units inside; display through _uFmt / fmt.
var __v5SnapDue = false, __v5CanonBusy = false;
const __V5_VIEWED = [];
document.addEventListener('h2oil:pagechange', e => { const p = e && e.detail && e.detail.page; if(p && !_REPORT_SKIP[p] && __V5_VIEWED.indexOf(p) === -1) __V5_VIEWED.push(p); });
// Capture on leave (crosscut-48-09): an edit within the 900 ms snapshot debounce is captured before the page is left.
function __v5SnapLeave() { if(!__v5SnapDue) return; clearTimeout(_snapTimer); _snapshotPage(); }
function __v5ViewedMissing() { return __V5_VIEWED.filter(k => !_reportSnaps[k] && k !== 'testlog'); }
function __v5ViewedNote() {
    const miss = __v5ViewedMissing();
    return miss.length ? '<div class="muted" style="margin-top:8px">Opened this session but not captured (no result yet, or nothing changed): ' +
        _rEsc(miss.slice(0, 12).map(_rtPageTitle).join(', ')) + (miss.length > 12 ? ' …' : '') + '. Run or edit a page to include it.</div>' : '';
}
// ── snapshot context (crosscut-48-03): {units, decimalComma}; an entry without ctx = Imperial / point (the 4.8 meaning) ──
function __v5Ctx() {
    const U = window.WTS_units, A = window.WTS_a11y;
    return { units: (U && typeof U.getSystem === 'function' && U.getSystem() === 'metric') ? 'metric' : 'imperial',
             decimalComma: !!(A && typeof A.decimalComma === 'function' && A.decimalComma()) };
}
function __v5CtxOf(s) { const c = s && s.ctx; return { units: c && c.units === 'metric' ? 'metric' : 'imperial', decimalComma: !!(c && c.decimalComma) }; }
function __v5CtxKey(c) { return c.units + (c.decimalComma ? ',dc' : ''); }
function __v5CtxCanon(c) { return c.units === 'imperial' && !c.decimalComma; }
function __v5CtxLabel(c) { return (c.units === 'metric' ? 'Metric units' : 'Imperial units') + (c.decimalComma ? ' with the decimal comma (1,5)' : ''); }
function __v5SnapCtx() { const c = __v5Ctx(); return __v5CtxCanon(c) ? null : c; }
function __v5CtxNote(s) {
    if(!s) return '';
    const c = __v5CtxOf(s), now = __v5Ctx();
    if(__v5CtxKey(c) === __v5CtxKey(now)) return '';
    return '<div class="rp-note n-amber">Captured in ' + _rEsc(__v5CtxLabel(c)) + ': the values of this page are shown as captured. Open the page again to re-capture it in ' + _rEsc(__v5CtxLabel(now)) + '.</div>';
}
// ── document settings: device wtspref_report_doc {company, logo, pageSize, toc, numbered}; job wts_report_job {docNo, rev, objectives} ──
const __V5_DOC_KEY = 'wtspref_report_doc', __V5_JOB_KEY = 'wts_report_job';
function __v5Read(k) { try { const o = JSON.parse(localStorage.getItem(k) || 'null'); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; } catch(e) { return {}; } }
function __v5Doc() {
    const o = __v5Read(__V5_DOC_KEY);
    return { company: _rtStr(o.company, 80), logo: (typeof o.logo === 'string' && o.logo.length <= 280000 && /^data:image\/(png|jpe?g);/.test(o.logo)) ? _safeImgSrc(o.logo) : '',
             pageSize: o.pageSize === 'Letter' ? 'Letter' : 'A4', toc: o.toc === true, numbered: o.numbered !== false };
}
function __v5Job() {
    const o = __v5Read(__V5_JOB_KEY);
    return { docNo: _rtStr(o.docNo, 40), rev: _rtStr(o.rev, 8),
             objectives: (Array.isArray(o.objectives) ? o.objectives : []).map(x => _rtStr(x, 200)).filter(Boolean).slice(0, 20) };
}
function __v5PageSize() { return __v5Doc().pageSize === 'Letter' ? 'letter' : 'A4'; }
function __v5HasDocHeader() { const d = __v5Doc(), j = __v5Job(); return !!(d.company || d.logo || j.docNo || j.rev); }
function __v5DocHeaderHTML() {
    if(!__v5HasDocHeader()) return '';
    const d = __v5Doc(), j = __v5Job();
    return '<section class="rp-sec" style="display:flex;gap:14px;align-items:center">' + (d.logo ? '<img src="' + d.logo + '" alt="Logo" style="max-height:48px;max-width:160px">' : '') +
        '<div>' + (d.company ? '<b>' + _rEsc(d.company) + '</b><br>' : '') + _rEsc([j.docNo ? 'Document ' + j.docNo : '', j.rev ? 'Revision ' + j.rev : ''].filter(Boolean).join(' · ')) + '</div></section>';
}
// ── helpers for the new sections (display units) ──
function __v5Arr(r, key) { return Array.isArray(r) ? r : (r && Array.isArray(r[key]) ? r[key] : []); }
function __v5Built(ns) { return ns && !ns.NOT_BUILT ? ns : null; }
function __v5Call(ns, fn, a, b) { try { return (ns && typeof ns[fn] === 'function') ? ns[fn](a, b) : null; } catch(e) { return null; } }
function __v5N(v, cat, dp, dpMet) {   // number in the display system, no unit
    if(v == null || !isFinite(v)) return '—';
    if(_uMetric()) { const f = window.WTS_units.format(v, cat); return fmt(f.value, dpMet == null ? dp : dpMet); }
    return fmt(v, dp);
}
function __v5L(cat, imp) {           // unit label in the display system
    const U = window.WTS_units, c = U && U.CATEGORIES && U.CATEGORIES[cat];
    if(_uMetric() && c && c.metric) return c.metric.label;
    return imp != null ? imp : (c && c.imperial ? c.imperial.label : '');
}
const __v5Cells = row => row.map(t => ({ t: String(t == null ? '' : t) }));
const __v5Pct = v => (v == null || !isFinite(v)) ? '—' : '±' + fmt(v, 1) + ' %';
function __v5Periods() { const T = __v5Built(window.WTS_testlog); return T ? __v5Arr(__v5Call(T, 'periods'), 'periods').filter(p => p && typeof p === 'object') : []; }
function __v5Hours(h) { return (h == null || !isFinite(h)) ? '—' : fmt(h, 2); }
const __V5_RT = {
    readings: s => {
        const T = __v5Built(window.WTS_testlog); if(!T) return [];
        // 6.6: without an "every" of its own the section is the table of the sheet itself: its columns, its last rows, the units of the header
        const tl = s && s.every ? null : __v5Call(window.WTS_testlog_store, 'readings');
        if(tl) return [{ title: 'Readings', items: (tl.head ? [{ type: 'table', head: Array.from(tl.head), rows: Array.from(tl.rows).map(r => __v5Cells(Array.from(r))) }] : []).concat(tl.note ? [{ type: 'note', text: tl.note }] : []) }];
        const m = __v5Call(T, 'reportModel', { every: (s && s.every) || 'period-ends' });
        if(!m || m.ok === false || !Array.isArray(m.rows) || !m.rows.length) return [];
        const head = (m.head || []).map((h, i) => String(h) + (m.units && m.units[i] ? ' (' + m.units[i] + ')' : ''));
        return [{ title: 'Readings', items: [{ type: 'table', head, rows: m.rows.slice(0, 2000).map(__v5Cells) }] }];
    },
    periods: () => {
        const P = __v5Periods(), out = [];
        if(P.length) {
            const lq = __v5L('liquidRate', 'STB/d'), lg = __v5L('gasRateSmall', 'Mscf/d'), lv = __v5L('volume', 'STB'), lgv = __v5L('gasVolumeSmall', 'Mscf');
            const head = ['Period', 'Kind', 'Start (h)', 'End (h)', 'Oil (' + lq + ')', 'Gas (' + lg + ')', 'Water (' + lq + ')', 'GOR (' + __v5L('gor', 'scf/STB') + ')',
                'Cum oil (' + lv + ')', 'Cum gas (' + lgv + ')', 'Stable', '±U95 oil', '±U95 gas'];
            const rows = P.map(p => { const r = p.rates || {}, c = p.cum || {}, u = p.u95 || {};
                return __v5Cells([p.id, p.kind, __v5Hours(p.t0), __v5Hours(p.t1), __v5N(r.oil_stbd, 'liquidRate', 1, 2), __v5N(r.gas_mscfd, 'gasRateSmall', 1, 1),
                    __v5N(r.water_bwpd, 'liquidRate', 1, 2), __v5N(p.gor_scf_stb, 'gor', 0, 1), __v5N(c.oil_stb, 'volume', 1, 2), __v5N(c.gas_mscf, 'gasVolumeSmall', 1, 1),
                    p.stable === true ? 'yes' : p.stable === false ? 'no' : '—', __v5Pct(u.oil_pct), __v5Pct(u.gas_pct)]); });
            const whole = P.length > 1 ? __v5Call(window.WTS_testlog_store, 'whole') : null;   // 6.6: the whole test, and what flowed between the periods
            if(whole) rows.push(__v5Cells(['Whole test', '', __v5Hours(whole.t0), __v5Hours(whole.t1), '', '', '', '', __v5N(whole.cum.oil_stb, 'volume', 1, 2), __v5N(whole.cum.gas_mscf, 'gasVolumeSmall', 1, 1), '', '', '']));
            out.push({ title: 'Flow periods and stabilised rates', items: [{ type: 'table', head, rows }].concat(whole && whole.lost ? [{ type: 'kv', label: whole.lost[0], value: whole.lost[1], kind: 'result' }] : []).concat(P.some(p => p.u95) ? [{ type: 'note', text: 'The ±U95 values are screening estimates (input uncertainties are the user\'s judgement; provisional — not verified against a published example).' }] : []) });
        }
        // operations log: PRiSM sequence-of-events log (39) — test data sheet events reach it through PRiSM_addEvent
        let ev = [];
        try { ev = typeof window.PRiSM_listEvents === 'function' ? (window.PRiSM_listEvents() || []) : []; } catch(e) { ev = []; }
        if(ev.length) out.push({ title: 'Operations log', items: [{ type: 'table', head: ['Time (h)', 'Event', 'Text'], rows: ev.slice(0, 500).map(e => __v5Cells([__v5Hours(e.t), (window.PRiSM_EVENT_TYPES && window.PRiSM_EVENT_TYPES[e.type]) || e.type || '', e.text || e.note || ''])) }] });
        let gs = [];
        try { gs = typeof window.PRiSM_listGauges === 'function' ? (window.PRiSM_listGauges() || []) : []; } catch(e) { gs = []; }
        if(gs.length) out.push({ title: 'Gauges', items: [{ type: 'table', head: ['Gauge', 'Type', 'Serial', 'Resolution (psi)', 'Range (psi)'],
            rows: gs.slice(0, 50).map(g => __v5Cells([g.label || g.name || g.id, g.type || '', g.serial || '', g.resolution != null ? g.resolution : '—', g.range != null ? g.range : (g.maxP != null ? g.maxP : '—')])) }] });
        return out;
    },
    uncert: () => {
        const st = (window.WTS_state || {}).uncert;
        if(!st || typeof st !== 'object') return [];
        const list = (Array.isArray(st.rows) ? [['', st]] : Object.keys(st).map(k => [k, st[k]])).filter(x => x[1] && x[1].ok !== false && Array.isArray(x[1].rows) && x[1].rows.length);
        return list.map(([k, b]) => ({ title: 'Rate uncertainty' + (k ? ' — ' + k : '') + (b.basis ? ' (' + b.basis + ')' : '') + ': U95 ' + __v5Pct(b.U95_pct),
            items: [{ type: 'table', head: ['Input', 'U95 of the input', 'Sensitivity S', 'Share'],
                rows: b.rows.map(r => __v5Cells([r.name, __v5Pct(r.u_pct), r.S == null ? '— (clamp)' : fmt(r.S, 3), r.share == null ? '—' : fmt(100 * r.share, 1) + ' %'])) },
                { type: 'note', text: String(b.label || 'screening estimate — input uncertainties are your judgement') + '; provisional — not verified against a published example.' }] }));
    },
    objectives: () => {
        const pst = window.PRiSM_state || {}, d = pst.design && typeof pst.design === 'object' ? pst.design : null;
        const plan = d && (d.plan || d.last || d);
        const obj = plan && Array.isArray(plan.objectives) ? plan.objectives : [];
        const job = __v5Job().objectives, P = __v5Periods();
        if(!obj.length && !job.length) return [];
        const shut = P.filter(p => p.kind === 'shutin').map(p => (p.t1 - p.t0)).filter(isFinite), flow = P.filter(p => p.kind !== 'shutin').map(p => (p.t1 - p.t0)).filter(isFinite);
        const longest = a => a.length ? Math.max.apply(null, a) : null;
        const KIND = { wbsEnd: 'End of wellbore storage', radial: 'Radial flow', rinv: 'Radius of investigation', dpResolve: 'Late-time Δp above gauge resolution', boundary: 'Boundary seen' };
        const rows = obj.map(o => {
            const achieved = longest(shut);
            const status = achieved == null || !isFinite(o.P50_h) ? '—' : achieved >= o.P90_h ? 'met (P90)' : achieved >= o.P50_h ? 'met (P50)' : achieved >= o.P10_h ? 'partly (P10)' : 'not met';
            return __v5Cells([KIND[o.kind] || o.kind, isFinite(o.P50_h) ? 'P50 ' + fmt(o.P50_h, 1) + ' h (P10–P90 ' + fmt(o.P10_h, 1) + '–' + fmt(o.P90_h, 1) + ' h)' : '—',
                achieved == null ? '—' : 'longest shut-in ' + fmt(achieved, 1) + ' h', status]);
        }).concat(job.map(t => __v5Cells([t, '—', '—', 'see the report'])));
        const fit = _rtPrismFit(), items = [{ type: 'table', head: ['Objective', 'Planned', 'Achieved', 'Status'], rows }];
        if(fit && fit.phys) items.push({ type: 'kv', label: 'Interpretation (PRiSM)', value: [fit.modelKey || fit.model || '', isFinite(fit.phys.k) ? 'k = ' + fmt(fit.phys.k, 1) + ' md' : '', isFinite(fit.phys.S) ? 'S = ' + fmt(fit.phys.S, 2) : ''].filter(Boolean).join(' · '), kind: 'result' });
        if(longest(flow) != null) items.push({ type: 'kv', label: 'Longest flow period', value: fmt(longest(flow), 1) + ' h', kind: 'result' });
        if(obj.length) items.push({ type: 'note', text: 'Planned times come from the PRiSM test programme designer (P10 / P50 / P90 over the input ranges); r_inv is an estimate, not a hard limit.' });
        return [{ title: 'Objectives and results', items }];
    },
    samples: () => {
        const T = __v5Built(window.WTS_testlog);
        let list = T ? __v5Arr(__v5Call(T, 'samples'), 'samples') : [];
        if(!list.length) list = __v5Periods().filter(p => p.sepAtSample).map(p => ({ id: p.id, kind: '', t: p.t1, sepAtSample: p.sepAtSample, period: p.id }));
        let ev = [];
        try { ev = typeof window.PRiSM_listEvents === 'function' ? (window.PRiSM_listEvents() || []).filter(e => e && e.type === 'sampling') : []; } catch(e) { ev = []; }
        if(!list.length && !ev.length) return [];
        const lp = __v5L('pressure', 'psig'), lt = __v5L('temperature', '°F');
        const rows = list.map(x => { const s = x.sepAtSample || {}; return __v5Cells([x.id || '', x.kind || '', __v5Hours(x.t), __v5N(s.sep_psig, 'pressure', 1, 0), __v5N(s.sep_F, 'temperature', 1, 1),
            __v5N(s.gor_scf_stb, 'gor', 0, 1), s.stable === true ? 'yes' : s.stable === false ? 'no' : '—']); })
            .concat(ev.map(e => __v5Cells([e.text || e.id || '', 'event', __v5Hours(e.t), '—', '—', '—', '—'])));
        return [{ title: 'Samples', items: [{ type: 'table', head: ['Sample', 'Kind', 'Time (h)', 'Separator P (' + lp + ')', 'Separator T (' + lt + ')', 'GOR at sampling (' + __v5L('gor', 'scf/STB') + ')', 'Stable'], rows }] }];
    },
    quality: () => {
        const T = __v5Built(window.WTS_testlog), out = [];
        const F = T ? __v5Arr(__v5Call(T, 'validate'), 'findings').filter(f => f && f.code) : [];
        if(F.length) out.push({ title: 'Test data sheet checks', items: F.slice(0, 200).map(f => ({ type: 'note', sem: f.severity === 'warn' ? 'amber' : 'blue',
            title: f.severity === 'warn' ? '⚠' : 'ℹ', text: String(f.code) + ': ' + String(f.text || '') + (f.provisional ? ' (provisional)' : ''), kind: 'result' })) });
        // PRiSM data checks: the straight-line warnings of the semilog analysis (prism-15) and the C1 inputs that are defaulted
        try {
            const W = typeof window.PRiSM_getWell === 'function' ? window.PRiSM_getWell() : null;
            const dflt = W && Array.isArray(W.defaulted) ? W.defaulted : [];
            if(window.PRiSM_dataset && dflt.length) out.push({ title: 'PRiSM data checks', items: [{ type: 'note', sem: 'amber', title: '⚠', text: 'Defaulted well inputs: ' + dflt.join(', ') + '.' }] });
        } catch(e) { /* no PRiSM */ }
        return out;
    },
    signoff: () => {
        const A = __v5Built(window.WTS_audit);
        const S = A && typeof A.signoffs === 'function' ? A.signoffs() : {};
        const roles = ['prepared', 'checked', 'approved'].filter(r => S[r]);
        if(!roles.length) return [];
        const LBL = { prepared: 'Prepared', checked: 'Checked', approved: 'Approved' };
        return [{ title: 'Prepared / checked / approved', items: [{ type: 'table', head: ['Role', 'Initials', 'Date (UTC)', 'Fingerprint at signing', 'Note'],
            rows: roles.map(r => __v5Cells([LBL[r], S[r].initials, String(S[r].at || '').replace('T', ' ').slice(0, 16), S[r].fingerprint || '—', S[r].note || ''])) },
            { type: 'note', text: 'Initials and roles only. A fingerprint compares the report with the one that was signed (edit detection, not a signature).' }] }];
    },
    prismExtra: () => {
        const ext = Array.isArray(window.PRiSM_reportSectionsExtra) ? window.PRiSM_reportSectionsExtra.slice() : [];
        ext.sort((a, b) => (Number(a && a.order) || 0) - (Number(b && b.order) || 0));
        const out = [];
        ext.forEach(e => {
            try {
                if(!e || (typeof e.when === 'function' && !e.when())) return;
                const items = typeof e.blocks === 'function' ? e.blocks() : [];
                if(Array.isArray(items) && items.length) out.push({ title: String(e.title || e.id || 'PRiSM'), items: items.filter(it => it && typeof it === 'object' && it.type) });
            } catch(x) { /* a throwing entry is skipped */ }
        });
        return out;
    }
};
function __v5Sections(s) { const f = __V5_RT[s && s.type]; if(!f) return null; try { const r = f(s); return Array.isArray(r) ? r : []; } catch(e) { return []; } }
function __v5SecHTML(list) { return list.map(sec => '<section class="rp-sec rp-out"><h2>' + _rEsc(sec.title) + '</h2>' + _itemHTML(sec.items || []) + '</section>').join(''); }

// ── canonical serialisation + SHA-256 (rule R-FP) ──
function __v5Sorted(v) {
    if(Array.isArray(v)) return '[' + v.map(__v5Sorted).join(',') + ']';
    if(v !== null && typeof v === 'object') return '{' + Object.keys(v).filter(k => v[k] !== undefined && typeof v[k] !== 'function').sort().map(k => JSON.stringify(k) + ':' + __v5Sorted(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
}
function __v5Proj(m) {   // what the fingerprint covers: no dates / capture times, no sign-off section, volatile columns dropped
    if(!m || typeof m !== 'object') return null;
    if(m.format === 'prism') { const o = JSON.parse(JSON.stringify(m)); delete o.format; delete o.date; return { kind: 'prism', data: o }; }   // 36 PRiSM report content (field units)
    const it = items => (items || []).filter(x => x && x.type !== 'chart' && x.type !== 'img').map(x => {
        if(x.type === 'table' && Array.isArray(x.volatileCols)) return { type: 'table', head: (x.head || []).filter((_, i) => x.volatileCols.indexOf(i) === -1), rows: (x.rows || []).map(r => r.filter((_, i) => x.volatileCols.indexOf(i) === -1)) };
        return x;
    });
    if(Array.isArray(m.sections)) return { kind: 'job', title: m.title || '', client: m.client || [],
        sections: m.sections.filter(s => s && s.type !== 'signoff').map(s => ({ part: s.part || '', title: s.title || '', items: it(s.items), ctx: s.ctx ? __v5CtxKey(s.ctx) : '' })) };
    return { kind: 'page', title: m.title || '', subtitle: m.subtitle || '', client: m.client || [], notes: m.notes || '',
        inputs: (m.inputs || []).map(s => ({ title: s.title, items: it(s.items) })), results: (m.results || []).map(s => ({ title: s.title, items: it(s.items) })), ctx: m.ctx ? __v5CtxKey(m.ctx) : '' };
}
function __v5Canon(m) {
    const p = __v5Proj(m), A = window.PRiSM_autoInterp;
    if(p == null) return '';
    return (A && typeof A.canon === 'function') ? A.canon(p, 'inputs') : __v5Sorted(p);
}
function __v5Utf8(s) { return (typeof TextEncoder === 'function') ? new TextEncoder().encode(s) : Uint8Array.from(unescape(encodeURIComponent(s)), c => c.charCodeAt(0)); }
const __V5_K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function __v5Sha256(str) {   // synchronous SHA-256 (FIPS 180-4) over UTF-8; equals crypto.subtle (tested) — used where an export must stay synchronous
    const b = __v5Utf8(String(str == null ? '' : str)), n = b.length, L = ((n + 9 + 63) >> 6) << 6, m = new Uint8Array(L);
    m.set(b); m[n] = 0x80;
    const bits = n * 8; m[L - 4] = (bits >>> 24) & 255; m[L - 3] = (bits >>> 16) & 255; m[L - 2] = (bits >>> 8) & 255; m[L - 1] = bits & 255;
    m[L - 5] = Math.floor(n / 0x20000000) & 255;
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a, h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Int32Array(64), r = (x, k) => (x >>> k) | (x << (32 - k));
    for(let o = 0; o < L; o += 64) {
        for(let i = 0; i < 16; i++) w[i] = (m[o + 4 * i] << 24) | (m[o + 4 * i + 1] << 16) | (m[o + 4 * i + 2] << 8) | m[o + 4 * i + 3];
        for(let i = 16; i < 64; i++) { const a = w[i - 15], c = w[i - 2]; w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10))) | 0; }
        let a = h0, bb = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
        for(let i = 0; i < 64; i++) {
            const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + __V5_K[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
            h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
        }
        h0 = (h0 + a) | 0; h1 = (h1 + bb) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map(x => ('0000000' + (x >>> 0).toString(16)).slice(-8)).join('');
}
function __v5Hash16(s) {
    const A = window.PRiSM_autoInterp;
    if(A && typeof A.hash16 === 'function') return A.hash16(s);
    let h1 = 0x811c9dc5, h2 = 0x050c5d1f; s = String(s);
    for(let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ c, 16777619) >>> 0; }
    return ('0000000' + h1.toString(16)).slice(-8) + ('0000000' + h2.toString(16)).slice(-8);
}
const __v5Subtle = () => { try { return (window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === 'function') ? window.crypto.subtle : null; } catch(e) { return null; } };
// Same answer as fingerprint(): SHA-256 where crypto.subtle exists (computed synchronously), else the labelled hash16 fallback.
function __v5FpSync(m) {
    const c = __v5Canon(m);
    if(__v5Subtle()) { const full = __v5Sha256(c); return { hex16: full.slice(0, 16), full, algo: 'sha256' }; }
    const h = __v5Hash16(c); return { hex16: h, full: h, algo: 'hash16' };
}
function __v5Fp(m) {
    const c = __v5Canon(m), S = __v5Subtle();
    if(!S) { const h = __v5Hash16(c); return Promise.resolve({ hex16: h, full: h, algo: 'hash16' }); }
    return Promise.resolve().then(() => S.digest('SHA-256', __v5Utf8(c))).then(buf => {
        const full = Array.from(new Uint8Array(buf), x => ('0' + x.toString(16)).slice(-2)).join('');
        return { hex16: full.slice(0, 16), full, algo: 'sha256' };
    }).catch(() => { const h = __v5Hash16(c); return { hex16: h, full: h, algo: 'hash16' }; });
}
// ── canonical re-collection of the active page (R-FP): Imperial + point decimal, collect, then restore the user's context ──
const __V5_CANON_ASIS = { wellperf:1, welldyn:1, buildup:1, historian:1, modbus:1, wellos:1, wts:1, prism:1, dca:1, pta:1 };   // recompute asynchronously / field units only: as shown + ctx
function __v5Collect() { const b = $('pgBody'); return b ? collectPageReport(b, { charts:false }) : null; }
// Run fn in the canonical display context (Imperial, point decimal) and restore the user's context in finally. Re-entrant: inside a
// switch, or when the user is already canonical, fn runs as it is. Snapshots are not taken while switched (__v5CanonBusy).
function __v5InCanon(fn) {
    const ctx = __v5Ctx();
    if(__v5CanonBusy || __v5CtxCanon(ctx)) return fn();
    const U = window.WTS_units, A = window.WTS_a11y;
    __v5CanonBusy = true;
    try {
        if(ctx.decimalComma && A && typeof A.decimalComma === 'function') A.decimalComma(false);
        if(ctx.units === 'metric' && U && typeof U.setSystem === 'function') U.setSystem('imperial');
        return fn();
    } finally {
        try { if(ctx.units === 'metric' && U && typeof U.setSystem === 'function') U.setSystem('metric'); } catch(e) {}
        try { if(ctx.decimalComma && A && typeof A.decimalComma === 'function') A.decimalComma(true); } catch(e) {}
        __v5CanonBusy = false;
    }
}
// A page is re-collected canonically only when a context switch re-runs its shown results synchronously: the plug-in calculators (their own
// unit listeners) and the host pages listed in __UNIT_RECALC. A host page outside that list would keep its old text (units) or lose its result
// boxes (the decimal-comma re-render), and the asynchronous pages would be collected half-way: those are taken as shown, tagged with ctx.
const __V5_CANON_OWN = { esdhi:1, esdlo:1, hydrate:1, liquidline:1, pipelife:1 };   // Round-5 pages: re-run from their own unit listeners
function __v5AsIs(p) {
    if(__V5_CANON_ASIS[p] || _REPORT_SKIP[p]) return true;
    const reg = !!(window.WTS_calcRegistry && window.WTS_calcRegistry[p]);
    return !reg && !__UNIT_RECALC[p] && !__V5_CANON_OWN[p];
}
function __v5CanonicalModel(route) {
    if(route && route !== page) return null;                 // only the active page can be re-collected
    const ctx = __v5Ctx();
    if(__v5CtxCanon(ctx)) return __v5Collect();
    if(__v5AsIs(page)) { const m = __v5Collect(); if(m) m.ctx = ctx; return m; }
    return __v5InCanon(() => __v5Collect());
}
// ── job-level report model (5.1 R0-C1): the sections _rtBuild renders, as data ──
function __v5KeyResult(s) {   // the summary's key result (same rule as _rtBuild keyResult)
    { const old = s.results.find(x => x.stale); if(old) return old.kept ? __v5KeyResult({ results: s.results.filter(x => !x.stale) }) + ' (inputs changed since)'
        : old.none ? 'Out of date: inputs changed, press Calculate' : __v5KeyResult({ results: s.results.filter(x => !x.stale && (old.refs || []).indexOf(x.title) === -1) }); }
    for(const sec of s.results) for(const it of sec.items) if(it.type === 'note' && it.verdict) return it.text;
    for(const sec of s.results) if(/[—–-]\s*(FAIL|PASS|OK)\b/.test(sec.title || '')) return sec.title;
    for(const sec of s.results) for(const it of sec.items) if(it.type === 'kv') return it.label + ': ' + it.value;
    for(const sec of s.results) for(const it of sec.items) if(it.type === 'table' && it.rows[0]) return it.rows[0].map(c => c.t).filter(Boolean).slice(0, 2).join(': ');
    return '—';
}
function __v5Tpl(opts) {
    let tpl = opts && opts.template;
    if(typeof tpl === 'string') tpl = _rtGet(tpl);
    else if(tpl && typeof tpl === 'object' && !RT_BUILTIN.some(b => b.id === tpl.id)) tpl = _rtSanitize(Object.assign({}, tpl, { id: /^u/.test(String(tpl.id || '')) ? tpl.id : 'utmp' }));
    if(!tpl || !Array.isArray(tpl.sections)) tpl = _rtGet(_rtLoad().defaultId) || RT_BUILTIN[0];
    return tpl;
}
function __v5JobModel(opts) {
    opts = opts || {};
    return opts.canonical ? __v5InCanon(() => __v5JobModelIn(opts, true)) : __v5JobModelIn(opts, false);
}
function __v5JobModelIn(opts, canonical) {
    const tpl = __v5Tpl(opts);
    const order = [...document.querySelectorAll('.nav-btn[data-p]')].map(b => b.dataset.p);
    const captured = Object.keys(_reportSnaps).filter(k => !_REPORT_SKIP[k] && _reportSnaps[k]).sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const placed = {}; tpl.sections.forEach(s => { if(s.type === 'pages') s.pages.forEach(k => { placed[k] = 1; }); });
    const wantPrism = tpl.sections.some(s => s.type === 'prism'), P = wantPrism ? _rtPrism() : { html:'', key:'' };
    const pages = [];
    tpl.sections.forEach(s => {
        const ks = s.type === 'pages' ? s.pages.filter(k => captured.indexOf(k) !== -1) : s.type === 'allPages' ? captured.filter(k => !placed[k]) : [];
        ks.forEach(k => { if(pages.indexOf(k) === -1) pages.push(k); });
    });
    const out = [], ci = getClientInfo();
    // canonical build: the active page's snapshot taken in another context is replaced by its canonical re-collection (we are switched here)
    const over = {};
    if(canonical && page && _reportSnaps[page] && !__v5CtxCanon(__v5CtxOf(_reportSnaps[page])) && !__v5AsIs(page)) {
        const m = __v5Collect();
        if(m && m.results.length) over[page] = { title: m.title, subtitle: m.subtitle, inputs: m.inputs, results: m.results, at: _reportSnaps[page].at };
    }
    const snapOf = k => over[k] || _reportSnaps[k];
    const snapSecs = (k, detail, part) => {
        const s = snapOf(k), ctx = __v5CtxOf(s);
        const tag = __v5CtxCanon(ctx) ? null : ctx;
        const add = (list, kind) => list.forEach(sec => out.push({ type: 'page', page: k, part, title: sec.title, items: sec.items, kind, ctx: tag }));
        if(detail !== 'results') add(s.inputs, 'input');
        add(s.results, 'result');
    };
    let any = false;
    tpl.sections.forEach(s => {
        const head = s.heading;
        if(s.type === 'summary') {
            const rows = pages.map((k, i) => __v5Cells([String(i + 1).padStart(2, '0'), snapOf(k).title, __v5KeyResult(snapOf(k)), String(snapOf(k).at || '').slice(0, 16)]));
            if(wantPrism && P.html) rows.push(__v5Cells([String(pages.length + 1).padStart(2, '0'), 'PRiSM Well Test Analysis', P.key, '—']));
            if(rows.length) out.push({ type: 'summary', part: head || 'Summary', title: head ? 'Pages in this report' : 'Calculators in this report', items: [{ type: 'table', head: ['#', 'Calculator', 'Key result', 'Captured'], rows, volatileCols: [3] }] });
        } else if(s.type === 'client') {
            const kv = reportClientFields(ci).map(f => ({ type:'kv', label:f.label, value:f.value, kind:'input' })), notes = (ci.notes || '').trim();
            if(kv.length || notes) out.push({ type: 'client', part: head || 'Client & well information', title: head || 'Client & well information', items: kv.concat(notes ? [{ type: 'note', title: 'Notes', text: notes }] : []) });
        } else if(s.type === 'notes') {
            if(s.text || head) out.push({ type: 'notes', part: head || 'Notes', title: '', items: s.text ? [{ type: 'note', text: s.text }] : [] });
        } else if(s.type === 'events') {
            const ev = _rtEvents(); if(ev.length) { any = true; out.push({ type: 'events', part: head || 'Sequence of events', title: head || 'Sequence of events', items: [{ type: 'table', head: ['Time', 'Tag', 'Event'], rows: ev.map(e => __v5Cells([e.time, e.tag, e.msg])) }] }); }
        } else if(s.type === 'rates') {
            const r = _rtRates(); if(r.length) { any = true; out.push({ type: 'rates', part: head || 'Rates', title: head || 'Rates', items: [{ type: 'table', head: ['Source', 'Oil', 'Gas', 'Water', 'GOR'], rows: r.map(__v5Cells) }] }); }
        } else if(s.type === 'sim') {
            const kv = _rtSimKV(); if(kv.length) { any = true; out.push({ type: 'sim', part: head || 'Simulator rates & cumulative volumes', title: 'Well Test Simulator — totals since test start', items: kv }); }
        } else if(s.type === 'prism') {
            if(P.html) {
                const items = [{ type: 'kv', label: 'Key result', value: P.key || '—', kind: 'result' }];
                try {   // result rows (field units; PRiSM has no metric display) and the straight-line / data warnings (prism-15)
                    const D = typeof window.PRiSM_reportData === 'function' ? window.PRiSM_reportData() : null;
                    if(D && Array.isArray(D.results)) D.results.forEach(r => { if(r && isFinite(r.value)) items.push({ type: 'kv', label: String(r.label || r.key || ''), value: String(+Number(r.value).toPrecision(r.sig || 4)) + (r.unit ? ' ' + r.unit : ''), kind: 'result' }); });
                    const W = [].concat(D && D.semilog && Array.isArray(D.semilog.warnings) ? D.semilog.warnings : [], D && Array.isArray(D.warnings) ? D.warnings : []);
                    W.filter((x, i, a) => x && a.indexOf(x) === i).forEach(x => items.push({ type: 'note', sem: 'amber', title: '⚠', text: String(x) }));
                } catch(e) {}
                out.push({ type: 'prism', part: head || 'PRiSM Well Test Analysis', title: 'PRiSM well test analysis', items });
                __V5_RT.prismExtra().forEach(sec => out.push({ type: 'prismExtra', part: head || 'PRiSM Well Test Analysis', title: sec.title, items: sec.items }));
            }
        } else if(__V5_RT[s.type]) {
            const list = __v5Sections(s) || [];
            if(list.length) { any = true; list.forEach(sec => out.push({ type: s.type, part: head || RT_TYPES[s.type], title: sec.title, items: sec.items })); }
        } else if(s.type === 'allPages' || s.type === 'pages') {
            const ks = s.type === 'pages' ? s.pages.filter(k => captured.indexOf(k) !== -1) : captured.filter(k => !placed[k]);
            ks.forEach(k => snapSecs(k, s.detail, (s.type === 'pages' && head) ? head : _reportSnaps[k].title));
            const miss = s.type === 'pages' && head && !s.quiet ? s.pages.filter(k => captured.indexOf(k) === -1 && !_REPORT_SKIP[k]) : [];
            if(miss.length) out.push({ type: 'missing', part: head, title: '', items: [{ type: 'note', sem: 'amber', text: 'Not captured yet: ' + miss.map(_rtPageTitle).join(', ') + '.' }] });
        }
    });
    const empty = !(pages.length || (wantPrism && P.html) || any);
    return { format: 'wts-report-model', v: 1, kind: 'job', template: { id: tpl.id, name: tpl.name }, title: tpl.title || 'Well Test Job Report',
             subtitle: (ci.well ? ci.well + ' · ' : '') + (tpl.id === 'all' ? '' : tpl.name), client: reportClientFields(ci).map(f => ({ label: f.label, value: f.value })),
             date: _reportDate(), ctx: __v5Ctx(), empty, sections: empty ? [] : out, run: __v5Run({ sections: out }, 'template:' + tpl.id) };
}
function __v5PageModel() { const m = __v5Collect(); if(m) { m.ctx = __v5Ctx(); m.run = __v5Run(m, page); } return m; }
// Run-snapshot fields (docs/WELL-DESIGN-PLAN.md §4 hook for 5.1 R3): app version, time, context, scope, the method register entries of the
// scope (5.0 L5 WTS_methods, read at call time) and the ⚠ / ✗ lines. Outside the fingerprint (it covers the report content only); 5.1 adds the
// writers and the hashes. fingerprint() is added by runFields(model) on request.
function __v5Run(m, scope) {
    const warnings = [];
    const scan = secs => (secs || []).forEach(sec => (sec.items || []).forEach(it => { if(it && it.type === 'note' && /^(⚠|✗|✘)/.test(String(it.title || it.text || ''))) warnings.push(String((it.title ? it.title + ' ' : '') + (it.text || '')).slice(0, 300)); }));
    if(m) { scan(m.results); scan(m.sections); }
    let methods = [];
    try {
        const MR = __v5Built(window.WTS_methods);
        const L = MR && typeof MR.list === 'function' ? MR.list({ usedBy: scope }) : null;
        methods = (Array.isArray(L) ? L : (L && Array.isArray(L.list) ? L.list : [])).slice(0, 200).map(e => ({ key: String(e.key || ''), status: String(e.status || (e.verified ? 'verified' : 'provisional')), label: String(e.label || '') }));
    } catch(e) { methods = []; }
    let ver = '';
    try { ver = String((RELEASE_NOTES[0] || {}).ver || ''); } catch(e) { ver = ''; }
    const c = __v5Ctx();
    return { app: { ver }, at: new Date().toISOString(), scope: String(scope || ''), unitSystem: c.units, decimalComma: c.decimalComma, methods, warnings: warnings.slice(0, 100) };
}
function __v5RunFields(m) { if(!m) return null; const r = m.run || __v5Run(m, m.template ? m.template.id : page); return Object.assign({}, r, { fingerprint: __v5FpSync(m).hex16 }); }
// ── export wrapping: document header, contents, fingerprint footer (all report paths incl. the iOS override) ──
function __v5FpHTML(fp, scope) {
    if(!fp) return '';
    return '<div class="rp-note" id="wts-report-fp" data-fp="' + _rEsc(fp.hex16) + '">Fingerprint ' + _rEsc(fp.hex16) + (fp.algo === 'hash16' ? ' (hash16 — this browser has no SHA-256)' : '') +
        ' · ' + _rEsc(scope) + '. "Check report" compares it with the report the app gives now (edit detection; not a signature).</div>';
}
function __v5Toc(model) {
    if(!__v5Doc().toc || !model || !Array.isArray(model.sections)) return '';
    const parts = []; model.sections.forEach(s => { if(s.part && parts.indexOf(s.part) === -1) parts.push(s.part); });
    return parts.length ? '<section class="rp-sec"><h2>Contents</h2><ol>' + parts.map(p => '<li>' + _rEsc(p) + '</li>').join('') + '</ol></section>' : '';
}
function __v5Journal(kind, route, text) { try { const A = __v5Built(window.WTS_audit); if(A) A.append({ kind, route: route || null, text }); } catch(e) {} }
function __v5WrapPage(bodyHTML, model) {
    let fp = null;
    try { fp = __v5FpSync(__v5CanonicalModel() || model); } catch(e) { fp = null; }
    if(fp) __v5Journal('report', page, 'page report exported, fingerprint ' + fp.hex16);
    return __v5DocHeaderHTML() + bodyHTML + __v5FpHTML(fp, 'page "' + (model && model.title || page) + '"');
}
function __v5ExportJob(r, opts) {
    let fp = null, model = null;
    try { model = __v5JobModel(Object.assign({}, opts || {}, { template: r.tpl, canonical: true })); fp = __v5FpSync(model); } catch(e) { fp = null; }
    if(fp) __v5Journal('report', null, 'job report "' + (r.tpl && r.tpl.name || '') + '" exported, fingerprint ' + fp.hex16);
    exportReport(r.title, __v5DocHeaderHTML() + __v5Toc(model) + r.html + __v5FpHTML(fp, 'template "' + (r.tpl && r.tpl.name || '') + '"'), r.subtitle);
}
// ── .docx / .xlsx ──
function __v5Stamp(t) { return (String(t || 'report').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'report') + '_' + new Date().toISOString().slice(0, 10); }
function __v5DocxModel(scope) {
    if(scope && scope.template) { const m = __v5JobModel({ template: scope.template, canonical: true }); return m.empty ? null : m; }
    const m = __v5PageModel();
    return (m && (m.inputs.length || m.results.length)) ? m : null;
}
async function __v5ExportDocx(scope) {
    const D = __v5Built(window.WTS_docx);
    const m = __v5DocxModel(scope);
    if(!m) { alert('Nothing to export yet.'); return false; }
    const fp = __v5FpSync(scope && scope.template ? m : (__v5CanonicalModel() || m)), d = __v5Doc(), j = __v5Job();
    const bytes = D ? D.build(m, { fingerprint: fp, doc: { docNo: j.docNo, rev: j.rev, company: d.company, logo: d.logo, pageSize: d.pageSize, toc: d.toc, numbered: d.numbered },
        generatedBy: (getClientInfo().engineer || '') ? 'prepared with the Well Testing Suite' : '' }) : null;
    if(!bytes || bytes.ok === false || typeof bytes.length !== 'number') { alert('The .docx writer is not available.'); return false; }
    __v5Journal('report', scope && scope.template ? null : page, '.docx exported, fingerprint ' + fp.hex16);
    const blob = new Blob([bytes], { type: D.MIME });
    return saveBlobWithDialog(blob, __v5Stamp(m.title) + '.docx', [{ description: 'Word-processing document', accept: { [D.MIME]: ['.docx'] } }]);
}
function __v5Tables(m) {   // result tables of a model → [{name, aoa}]
    const out = [];
    const secs = Array.isArray(m.sections) ? m.sections : (m.inputs || []).concat(m.results || []);
    secs.forEach(s => (s.items || []).forEach(it => {
        if(it.type === 'table' && Array.isArray(it.rows) && it.rows.length) out.push({ name: String(s.title || s.part || 'Table'), aoa: [(it.head || []).map(String)].concat(it.rows.map(r => r.map(c => c && typeof c === 'object' ? String(c.t == null ? '' : c.t) : String(c == null ? '' : c)))) });
    }));
    const kv = []; secs.forEach(s => (s.items || []).forEach(it => { if(it.type === 'kv') kv.push([String(s.title || ''), String(it.label || ''), String(it.value == null ? '' : it.value)]); }));
    if(kv.length) out.unshift({ name: 'Values', aoa: [['Section', 'Item', 'Value']].concat(kv) });
    return out;
}
function __v5ExportXLSX(scope) {
    const m = __v5DocxModel(scope);
    if(!m) { alert('Nothing to export yet.'); return Promise.resolve(false); }
    if(typeof window.PRiSM_loadXLSX !== 'function') { alert('The spreadsheet library is not available.'); return Promise.resolve(false); }
    const fp = __v5FpSync(scope && scope.template ? m : (__v5CanonicalModel() || m));
    return window.PRiSM_loadXLSX().then(XL => {
        const wb = XL.utils.book_new(), used = {};
        __v5Tables(m).slice(0, 40).forEach(t => {
            let nm = t.name.replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 28).trim() || 'Table', k = nm, i = 2;
            while(used[k.toLowerCase()]) k = nm.slice(0, 25) + ' ' + (i++);
            used[k.toLowerCase()] = 1;
            XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet(t.aoa), k);
        });
        XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([['Report', m.title], ['Fingerprint', fp.hex16], ['Algorithm', fp.algo], ['Exported (UTC)', new Date().toISOString()]]), 'Info');
        const bytes = XL.write(wb, { bookType: 'xlsx', type: 'array' });
        __v5Journal('report', scope && scope.template ? null : page, '.xlsx exported, fingerprint ' + fp.hex16);
        const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        return saveBlobWithDialog(new Blob([bytes], { type: mime }), __v5Stamp(m.title) + '.xlsx', [{ description: 'Spreadsheet', accept: { [mime]: ['.xlsx'] } }]).then(() => ({ ok: true, fingerprint: fp.hex16, sheets: wb.SheetNames }));
    });
}
// ── Check report: a fingerprint printed on an exported file vs the report the app gives now ──
function __v5Candidates() {
    const out = [];
    try { const m = __v5CanonicalModel(); if(m && (m.results.length || m.inputs.length) && !_REPORT_SKIP[page]) out.push({ scope: 'page "' + m.title + '"', fp: __v5FpSync(m) }); } catch(e) {}
    _rtAll().forEach(t => { try { const m = __v5JobModel({ template: t.id, canonical: true }); if(!m.empty) out.push({ scope: 'template "' + t.name + '"', fp: __v5FpSync(m) }); } catch(e) {} });
    return out;
}
function __v5Check(text) {
    const mm = /([0-9a-f]{16})/i.exec(String(text || ''));
    if(!mm) return { ok: false, state: 'none', msg: 'No 16-character fingerprint found. Paste the "Fingerprint …" value from the footer of the exported report.' };
    const want = mm[1].toLowerCase(), cand = __v5Candidates(), hit = cand.filter(c => c.fp.hex16 === want)[0];
    let known = null;
    try { const A = __v5Built(window.WTS_audit); known = A ? A.list().filter(e => e.kind === 'report' && e.text.indexOf(want) !== -1).pop() || null : null; } catch(e) {}
    if(hit) return { ok: true, state: 'unchanged', fingerprint: want, scope: hit.scope, msg: 'Unchanged since export: the ' + hit.scope + ' report gives the same fingerprint now.' };
    return { ok: true, state: 'changed', fingerprint: want, journal: known, now: cand.map(c => ({ scope: c.scope, hex16: c.fp.hex16 })),
             msg: 'Changed since export: no report the app gives now has fingerprint ' + want + (known ? ' (exported ' + String(known.at).slice(0, 16).replace('T', ' ') + ' UTC, journal entry ' + known.seq + ').' : '; it is also not in this project\'s journal.') };
}
async function __v5ReadZipText(bytes, want) {   // stored or deflated entry of a ZIP (.docx) as text, else null
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const u16 = p => b[p] | (b[p + 1] << 8), u32 = p => (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0;
    let p = 0;
    while(p + 30 <= b.length && u32(p) === 0x04034b50) {
        const meth = u16(p + 8), flags = u16(p + 6), size = u32(p + 18), nl = u16(p + 26), xl = u16(p + 28);
        const name = new TextDecoder().decode(b.subarray(p + 30, p + 30 + nl)), start = p + 30 + nl + xl;
        if(flags & 8) return null;                                  // sizes after the data: not supported → paste the fingerprint
        if(want.test(name)) {
            const data = b.subarray(start, start + size);
            if(meth === 0) return new TextDecoder().decode(data);
            if(meth === 8 && typeof DecompressionStream === 'function') {
                const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
                return new TextDecoder().decode(new Uint8Array(await new Response(s).arrayBuffer()));
            }
            return null;
        }
        p = start + size;
    }
    return null;
}
async function __v5CheckFile(file) {
    const buf = new Uint8Array(await file.arrayBuffer());
    let text = '';
    if(buf[0] === 0x50 && buf[1] === 0x4b) text = (await __v5ReadZipText(buf, /^word\/footer\d*\.xml$/)) || '';
    else text = new TextDecoder().decode(buf.subarray(0, 4000000));
    const m = /Fingerprint:?\s*([0-9a-f]{16})/i.exec(text);
    if(!m) return { ok: false, state: 'none', msg: 'No fingerprint could be read from this file (a PDF stores its text compressed). Paste the "Fingerprint …" value from its footer instead.' };
    return __v5Check(m[1]);
}
// ── sign-off ──
function __v5Sign(o) {
    o = o || {};
    const A = __v5Built(window.WTS_audit);
    if(!A) return { ok: false, code: 'MISSING_ENGINE', errors: ['the journal is not loaded'] };
    const m = o.template ? __v5JobModel({ template: o.template, canonical: true }) : (__v5CanonicalModel() || __v5PageModel());
    if(!m || m.empty) return { ok: false, code: 'NOTHING', errors: ['nothing to sign yet'] };
    const fp = __v5FpSync(m);
    return A.append({ kind: 'signoff', route: o.template ? null : page, text: (o.template ? 'template ' + (_rtGet(o.template) || {}).name : 'page ' + m.title).slice(0, 200),
        sign: { role: o.role, initials: o.initials, fingerprint: fp.hex16, note: o.note || '' } });
}
// ── dialog: Document · Sign-off · Check report · Journal (reuses the template picker overlay and its iOS safe-area rule) ──
const __v5UI = { tab: 'doc', tpl: null, msg: '' };
function __v5DlgHTML() {
    const d = __v5Doc(), j = __v5Job(), t = __v5UI.tab, A = __v5Built(window.WTS_audit);
    const tabs = [['doc', 'Document'], ['sign', 'Sign-off'], ['check', 'Check report'], ['journal', 'Journal']].map(([k, l]) =>
        '<button class="btn ' + (t === k ? 'btn-primary' : 'btn-secondary') + '" data-v5r="tab" data-k="' + k + '" aria-pressed="' + (t === k) + '">' + l + '</button>').join(' ');
    let h = '<h3 id="wts_v5r_h">Report document, sign-off and checks</h3><div class="wts-rt-btns" role="tablist">' + tabs + '</div>';
    if(t === 'doc') {
        h += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">' +
            '<label>Document number<input type="text" data-v5f="docNo" maxlength="40" value="' + _rEsc(j.docNo) + '"></label>' +
            '<label>Revision<input type="text" data-v5f="rev" maxlength="8" value="' + _rEsc(j.rev) + '"></label>' +
            '<label>Company (this device)<input type="text" data-v5f="company" maxlength="80" value="' + _rEsc(d.company) + '"></label>' +
            '<label>Page size<select data-v5f="pageSize"><option' + (d.pageSize === 'A4' ? ' selected' : '') + '>A4</option><option' + (d.pageSize === 'Letter' ? ' selected' : '') + '>Letter</option></select></label>' +
            '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-v5f="toc"' + (d.toc ? ' checked' : '') + '> Table of contents</label>' +
            '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-v5f="numbered"' + (d.numbered ? ' checked' : '') + '> Numbered headings (.docx)</label>' +
            '<label>Logo (PNG / JPEG ≤ 200 kB, this device)<input type="file" accept="image/png,image/jpeg" data-v5f="logo"></label>' +
            '<div>' + (d.logo ? '<img src="' + d.logo + '" alt="Logo" style="max-height:40px"> <button class="btn btn-secondary" data-v5r="nologo">Remove logo</button>' : '<span class="muted">No logo</span>') + '</div></div>' +
            '<label style="display:block;margin-top:8px">Test objectives (one per line; travel in the project file)<textarea data-v5f="objectives" rows="3" maxlength="4000">' + _rEsc(j.objectives.join('\n')) + '</textarea></label>' +
            '<div class="wts-rt-btns"><button class="btn btn-primary" data-v5r="save">Save</button>' +
            (_REPORT_SKIP[page] ? '' : '<button class="btn btn-secondary" data-v5r="pagedocx">This page as .docx</button><button class="btn btn-secondary" data-v5r="pagexlsx">This page\'s tables as .xlsx</button>') +
            (__v5UI.tpl ? '<button class="btn btn-secondary" data-v5r="tpldocx">Template as .docx</button>' : '') + '</div>';
    } else if(t === 'sign') {
        const S = A ? A.signoffs() : {};
        h += '<div class="muted" style="margin-top:8px">Initials and role only (no names). Signing stores the current fingerprint of the chosen report in the project journal.</div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:8px"><label>Role<select data-v5f="role"><option value="prepared">Prepared</option><option value="checked">Checked</option><option value="approved">Approved</option></select></label>' +
            '<label>Initials<input type="text" data-v5f="initials" maxlength="8"></label><label>Note<input type="text" data-v5f="note" maxlength="200"></label></div>' +
            '<div class="wts-rt-btns"><button class="btn btn-primary" data-v5r="sign">Sign ' + (__v5UI.tpl ? 'template “' + _rEsc((_rtGet(__v5UI.tpl) || {}).name || '') + '”' : 'this page') + '</button></div>' +
            '<ul class="wts-rt-sec">' + ['prepared', 'checked', 'approved'].map(r => '<li>' + r + ': ' + (S[r] ? _rEsc(S[r].initials + ' · ' + String(S[r].at).slice(0, 16).replace('T', ' ') + ' UTC · ' + S[r].fingerprint) : '<span class="muted">—</span>') + '</li>').join('') + '</ul>';
    } else if(t === 'check') {
        h += '<div class="muted" style="margin-top:8px">Paste the fingerprint from the footer of an exported PDF / .docx, or open a .docx. The app recomputes its reports and says whether one of them is unchanged since export. Edit detection only: it does not read edits made inside a PDF and it is not a signature.</div>' +
            '<div style="display:flex;gap:8px;margin-top:8px"><input type="text" data-v5f="fp" maxlength="80" placeholder="Fingerprint (16 characters)" aria-label="Fingerprint"><button class="btn btn-primary" data-v5r="check">Check</button></div>' +
            '<label style="display:block;margin-top:6px">…or open a file<input type="file" accept=".docx,.html,.htm,.txt,.pdf" data-v5f="checkfile"></label>';
    } else {
        h += '<div style="margin-top:8px">' + (A ? A.viewHTML() : '<span class="muted">The journal is not loaded.</span>') + '</div>';
    }
    h += '<div class="wts-rt-msg" role="status">' + _rEsc(__v5UI.msg) + '</div><div class="wts-rt-btns"><button class="btn btn-secondary" data-v5r="close">Close</button></div>';
    return h;
}
function __v5DlgPaint() { const b = $('wts_v5r_box'); if(b) b.innerHTML = __v5DlgHTML(); __v5UI.msg = ''; }
function __v5DlgVal(f) { const e = document.querySelector('#wts_v5r_box [data-v5f="' + f + '"]'); return e ? (e.type === 'checkbox' ? e.checked : e.value) : null; }
function __v5DlgKey(ev) { if(ev.key === 'Escape') __v5DlgClose(); }
function __v5DlgClose() { const o = $('wts_v5r_ov'); if(o) o.remove(); document.removeEventListener('keydown', __v5DlgKey); }
function __v5DlgOpen(tab, tpl) {
    if(!$('wts_rt_css')) { const s = document.createElement('style'); s.id = 'wts_rt_css'; s.textContent = _RT_CSS; document.head.appendChild(s); }
    __v5DlgClose();
    __v5UI.tab = tab || 'doc'; __v5UI.tpl = tpl || null; __v5UI.msg = '';
    const ov = document.createElement('div');
    ov.id = 'wts_v5r_ov'; ov.className = 'wts-rt-ov';
    ov.innerHTML = '<div class="wts-rt-box" id="wts_v5r_box" role="dialog" aria-modal="true" aria-labelledby="wts_v5r_h"></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', __v5DlgClick);
    ov.addEventListener('change', __v5DlgChange);
    document.addEventListener('keydown', __v5DlgKey);
    __v5DlgPaint();
}
function __v5DlgClick(ev) {
    const b = ev.target && ev.target.closest ? ev.target.closest('[data-v5r]') : null;
    if(!b) { if(ev.target && ev.target.id === 'wts_v5r_ov') __v5DlgClose(); return; }
    const a = b.getAttribute('data-v5r');
    if(a === 'close') { __v5DlgClose(); return; }
    if(a === 'tab') { __v5UI.tab = b.getAttribute('data-k'); __v5DlgPaint(); return; }
    if(a === 'save') {
        const job = __v5Read(__V5_JOB_KEY), doc = __v5Read(__V5_DOC_KEY);
        job.docNo = _rtStr(__v5DlgVal('docNo'), 40); job.rev = _rtStr(__v5DlgVal('rev'), 8);
        job.objectives = String(__v5DlgVal('objectives') || '').split(/\r?\n/).map(x => _rtStr(x, 200)).filter(Boolean).slice(0, 20);
        doc.company = _rtStr(__v5DlgVal('company'), 80); doc.pageSize = __v5DlgVal('pageSize') === 'Letter' ? 'Letter' : 'A4';
        doc.toc = !!__v5DlgVal('toc'); doc.numbered = !!__v5DlgVal('numbered');
        const ok = __lsSet(__V5_JOB_KEY, JSON.stringify(job)) && __lsSet(__V5_DOC_KEY, JSON.stringify(doc));
        __v5UI.msg = ok ? 'Saved.' : 'Could not save — device storage is full.'; __v5DlgPaint(); return;
    }
    if(a === 'pagedocx') { __v5DlgClose(); __v5ExportDocx(null); return; }
    if(a === 'pagexlsx') { __v5DlgClose(); __v5ExportXLSX(null); return; }
    if(a === 'tpldocx') { const t = __v5UI.tpl; __v5DlgClose(); __v5ExportDocx({ template: t }); return; }
    if(a === 'nologo') { const doc = __v5Read(__V5_DOC_KEY); delete doc.logo; __lsSet(__V5_DOC_KEY, JSON.stringify(doc)); __v5UI.msg = 'Logo removed.'; __v5DlgPaint(); return; }
    if(a === 'sign') {
        const r = __v5Sign({ template: __v5UI.tpl, role: __v5DlgVal('role'), initials: __v5DlgVal('initials'), note: __v5DlgVal('note') });
        __v5UI.msg = r.ok ? 'Signed: ' + r.entry.sign.role + ' ' + r.entry.sign.initials + ', fingerprint ' + r.entry.sign.fingerprint + '.' : (r.errors && r.errors[0]) || 'Not signed.';
        __v5DlgPaint(); return;
    }
    if(a === 'check') { const r = __v5Check(__v5DlgVal('fp')); __v5UI.msg = r.msg; __v5DlgPaint(); return; }
}
function __v5DlgChange(ev) {
    const t = ev.target, f = t && t.getAttribute && t.getAttribute('data-v5f');
    if(f === 'logo' && t.files && t.files[0]) {
        const file = t.files[0];
        if(file.size > 200 * 1024 || !/^image\/(png|jpeg)$/.test(file.type)) { __v5UI.msg = 'The logo must be a PNG or JPEG of at most 200 kB.'; __v5DlgPaint(); return; }
        const rd = new FileReader();
        rd.onload = () => { const src = _safeImgSrc(String(rd.result || '')); const doc = __v5Read(__V5_DOC_KEY); if(src) doc.logo = src; __v5UI.msg = __lsSet(__V5_DOC_KEY, JSON.stringify(doc)) ? 'Logo saved on this device.' : 'Could not save the logo.'; __v5DlgPaint(); };
        rd.readAsDataURL(file);
    } else if(f === 'checkfile' && t.files && t.files[0]) {
        __v5CheckFile(t.files[0]).then(r => { __v5UI.msg = r.msg; __v5DlgPaint(); }).catch(() => { __v5UI.msg = 'The file could not be read.'; __v5DlgPaint(); });
    }
}
function __v5RtAction(act, id) {
    if(act === 'v5docx') { _rtClose(); __v5ExportDocx({ template: id }); return; }
    if(act === 'v5xlsx') { _rtClose(); __v5ExportXLSX({ template: id }); return; }
    _rtClose();
    __v5DlgOpen(act === 'v5check' ? 'check' : act === 'v5sign' ? 'sign' : act === 'v5journal' ? 'journal' : 'doc', id);
}
window.WTS_report = {
    VERSION: '1.0.0', SECTION_TYPES: Object.keys(__V5_RT), DOC_KEY: __V5_DOC_KEY, JOB_KEY: __V5_JOB_KEY,
    context: __v5Ctx, canon: __v5Canon, sha256: __v5Sha256,
    fingerprint: m => __v5Fp(m || __v5CanonicalModel()), fingerprintSync: m => __v5FpSync(m || __v5CanonicalModel()),
    canonicalModel: __v5CanonicalModel, pageModel: __v5PageModel, jobModel: __v5JobModel, sections: __v5Sections, runFields: __v5RunFields,
    doc: __v5Doc, job: __v5Job, docHeaderHTML: __v5DocHeaderHTML, sign: __v5Sign, check: __v5Check, checkFile: __v5CheckFile, readZipText: __v5ReadZipText,
    exportDocx: __v5ExportDocx, exportXLSX: __v5ExportXLSX, tables: __v5Tables, viewedNotCaptured: __v5ViewedMissing, openDialog: __v5DlgOpen, closeDialog: __v5DlgClose
};
window.exportPageDOCX = () => __v5ExportDocx(null);
`;

const EDITS = [
  { id: 'R1', marker: M('R1'), steps: [{
    find: "    prism: 'PRiSM well test analysis'\n};",
    replace: "    prism: 'PRiSM well test analysis',\n" +
      "    // 5.0 Reports 2.0 " + M('R1') + "\n" +
      "    readings: 'Test data sheet (readings)', periods: 'Flow periods and stabilised rates', uncert: 'Rate uncertainty',\n" +
      "    objectives: 'Objectives and results', samples: 'Samples', quality: 'Data quality', signoff: 'Prepared / checked / approved', prismExtra: 'PRiSM additions'\n};" }] },
  { id: 'R2', marker: M('R2'), steps: [
    { find: "        { type:'pages', heading:'Rate calculations', pages:['oilgas', 'aga3'] },",
      replace: "        { type:'periods', heading:'Flow periods' },   " + M('R2') + "\n        { type:'readings', heading:'Readings' },\n        { type:'pages', heading:'Rate calculations', pages:['oilgas', 'aga3'] }," },
    { find: "        { type:'pages', heading:'Deliverability & inflow performance'",
      replace: "        { type:'periods', heading:'Flow periods and stabilised rates' },\n        { type:'uncert', heading:'Rate uncertainty' },\n        { type:'objectives', heading:'Objectives and results' },\n" +
        "        { type:'samples', heading:'Samples' },\n        { type:'quality', heading:'Data quality' },\n        { type:'pages', heading:'Deliverability & inflow performance'" },
    { find: "        { type:'pages', heading:'Safety checks', pages:['esdhi'",
      replace: "        { type:'signoff', heading:'Prepared / checked / approved' },\n        { type:'pages', heading:'Safety checks', pages:['esdhi'" }] },
  { id: 'R3', marker: M('R3'), steps: [
    { find: "        else if(s.type === 'client') { const ci = getClientInfo();",
      replace: "        else if(__V5_RT[s.type]) r.v5 = __v5Sections(s);   " + M('R3') + "\n        else if(s.type === 'client') { const ci = getClientInfo();" },
    { find: "plan.some(r => (r.rows && r.rows.length) || (r.kv && r.kv.length && r.s.type === 'sim'));",
      replace: "plan.some(r => (r.rows && r.rows.length) || (r.kv && r.kv.length && r.s.type === 'sim') || (r.v5 && r.v5.length));" },
    { find: "        } else if(s.type === 'client') {\n            if(!r.kv.length && !r.notes) return;",
      replace: "        } else if(r.v5) {\n            if(!r.v5.length) return;\n            part(head || RT_TYPES[s.type]);\n            h += __v5SecHTML(r.v5);\n" +
        "        } else if(s.type === 'client') {\n            if(!r.kv.length && !r.notes) return;" },
    { find: "        const s = _reportSnaps[k];\n        let h = '';",
      replace: "        const s = _reportSnaps[k];\n        let h = __v5CtxNote(s);   " + MS('R3', 'ctx') + '' }] },
  { id: 'R4', marker: M('R4'), steps: [
    { find: "    if(!_snapPage || _REPORT_SKIP[_snapPage]) return;",
      replace: "    __v5SnapDue = false; if(__v5CanonBusy) return;   " + M('R4') + "\n    if(!_snapPage || _REPORT_SKIP[_snapPage]) return;" },
    { find: "    _reportSnaps[_snapPage] = { title: m.title, subtitle: m.subtitle, inputs: m.inputs, results: m.results, at: new Date().toISOString() };",
      replace: "    _reportSnaps[_snapPage] = { title: m.title, subtitle: m.subtitle, inputs: m.inputs, results: m.results, at: new Date().toISOString() };\n" +
        "    { const c5 = __v5SnapCtx(); if(c5) _reportSnaps[_snapPage].ctx = c5; }   // crosscut-48-03: context of a non-Imperial / 1,5 capture" },
    { find: "    _snapTimer = setTimeout(_snapshotPage, 900);",
      replace: "    _snapTimer = setTimeout(_snapshotPage, 900);\n    __v5SnapDue = true;   " + MS('R4', 'due') + '' },
    { find: "function nav(p) {",
      replace: "function nav(p) {\n    try { __v5SnapLeave(); } catch(e) {}   " + MS('R4', 'leave: capture a pending snapshot before the page is left') + '' }] },
  { id: 'R5', marker: M('R5'), steps: [
    { find: "    exportReport(r.title, r.html, r.subtitle);",
      replace: "    __v5ExportJob(r, opts);   " + M('R5') },
    { find: "            ? 'No calculations captured yet.",
      replace: "            ? 'No calculations captured yet." + "' + (__v5ViewedMissing().length ? '\\n\\nOpened but not captured: ' + __v5ViewedMissing().slice(0, 8).map(_rtPageTitle).join(', ') + '.' : '') + '" },
    { find: "    exportReport(model.title, renderReportBodyHTML(model), model.subtitle);",
      replace: "    exportReport(model.title, __v5WrapPage(renderReportBodyHTML(model), model), model.subtitle);   " + MS('R5', 'page') + '' }] },
  { id: 'R6', marker: M('R6'), steps: [
    { find: "    h += '<label style=\"display:flex;gap:6px;align-items:center;margin-top:10px\"><input type=\"checkbox\" data-rt=\"default\"'",
      replace: "    h += __v5ViewedNote();   " + M('R6') + "\n    h += '<label style=\"display:flex;gap:6px;align-items:center;margin-top:10px\"><input type=\"checkbox\" data-rt=\"default\"'" },
    { find: "'<button class=\"btn btn-secondary\" data-rt=\"new\">New template</button>' +",
      replace: "'<button class=\"btn btn-secondary\" data-rt=\"new\">New template</button>' +\n" +
        "        '<button class=\"btn btn-secondary\" data-rt=\"v5docx\">.docx</button><button class=\"btn btn-secondary\" data-rt=\"v5xlsx\">.xlsx tables</button>' +   " + M('R6') + "\n" +
        "        '<button class=\"btn btn-secondary\" data-rt=\"v5doc\">Document…</button><button class=\"btn btn-secondary\" data-rt=\"v5sign\">Sign-off…</button>' +\n" +
        "        '<button class=\"btn btn-secondary\" data-rt=\"v5check\">Check report…</button><button class=\"btn btn-secondary\" data-rt=\"v5journal\">Journal</button>' +" },
    { find: "    if(act === 'generate') { const id = pick();",
      replace: "    if(/^v5/.test(act)) { __v5RtAction(act, pick()); return; }   " + MS('R6', 'act') + "\n    if(act === 'generate') { const id = pick();" }
  ] },
  { id: 'R7', marker: M('R7'), steps: [
    { find: "function exportCSV(filename, headers, rows) {\n    const csv = [headers.join(','), ...rows.map(r=>r.join(','))].join('\\n');",
      replace: "function exportCSV(filename, headers, rows) {\n    const csv = [headers.map(_csvCell).join(','), ...rows.map(r=>r.map(_csvCell).join(','))].join('\\n');   " + M('R7') + " // metering-r04: every cell quoted by the RFC 4180 rule" },
    { find: "'ft/s', 'm/s', 'gpm', 'm³', 'm³/d', 'm³/h', 'Sm³/d', 'Sm³',",
      replace: "'ft/s', 'm/s', 'gpm', 'm³', 'm³/d', 'm³/h', 'Sm³/d', 'Sm³', 'Sm³/h', 'SCF/hr', 'SCF/h', 'scf/h', 'SCF/D', 'scf/d', 'MMSCF/D', 'MMscf/D', 'MMSCF', 'MSCF/hr', 'Sm³/m³', 'm³/m³', " + MS('R7', 'units') + "" },
    { find: "function _resNumUnit(v) {",
      replace: "function _resNumUnit(v) {\n    v = __v5ResClean(v); if(v === null) return null;   " + MS('R7', 'num') + "" }] },
  { id: 'R8', marker: M('R8'), steps: [
    { find: "        @page { size: A4; margin: 12mm 12mm 14mm; }",
      replace: "        @page { size: ${__v5PageSize()}; margin: 12mm 12mm 14mm; }" + "/* v5-report-host-patch:R8 */" }] },
  { id: 'R9', marker: M('R9'), steps: [
    { find: "// ── Export results as CSV / JSON (P9) ──",
      replace: BLOCK.replace(/^\n/, '') + String.raw`
// CSV / JSON Number / Unit rule (5.0, metering-r05, units-48-05, crosscut-48-05, welltest-48-08, dfit_buildup-19): evidence tags "[…]" are
// dropped, a metric / imperial companion or a percentage in parentheses is not part of the unit, the unit stops at " | " or "(", and a cell
// that holds a second number after its unit (after a space) ("103 m/s / 205,6 m/s") is a composite: Number and Unit stay empty (the Value keeps the text).
function __v5ResClean(v) {
    let s = String(v == null ? '' : v).replace(/\s*\[[^\]]*\]\s*$/g, '').trim();
    const m = /^([-+−]?(?:\d[\d,.]*\d|\d|[.,]\d+)(?:[eE][-+]?\d+)?)(\s*)(.*)$/.exec(s);
    if(!m) return s;
    let rest = m[3].replace(/\s*\|.*$/, '');
    if(m[2] && /^\(/.test(rest)) rest = ' ' + rest;                               // a companion right after the number: "170,966 (4,841 Sm³/h)"
    rest = rest.replace(/\s+\((?:[^()]|\([^()]*\))*\)/g, '').trim();        // companions "(9,659 kPa(g))", "(9,9%)", "(+ margin: -1.9 °C)"
    if(/(^|\s)[-+\u2212]?\d/.test(rest)) return null;                           // a second number after a space: composite
    return rest ? m[1] + (m[2] || '') + rest : m[1];                               // the separator is kept ("12:30", "2nd stage" stay text)
}
// ── Export results as CSV / JSON (P9) ──` }] },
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
  if (bad.length) throw new Error('[v5-report-host-patch] ' + bad.map((x) => x.id + ': ' + x.detail).join('; '));
  return r.out;
}
function main(argv) {
  argv = argv || process.argv.slice(2);
  const html = fs.readFileSync(DEFAULT_HTML, 'utf8');
  const { out, report } = patchReport(html);
  console.log('[v5-report-host-patch] ' + (argv.includes('--apply') ? '' : 'CHECK (dry run) ') + DEFAULT_HTML + ' — ' + EDITS.length + ' edit(s)');
  report.forEach((r) => console.log('  ' + r.status.padEnd(9) + r.id + (r.detail ? '  ' + r.detail : '')));
  if (report.some((r) => r.status === 'anchor')) { process.exitCode = 1; return 1; }
  if (argv.includes('--apply') && out !== html) fs.writeFileSync(DEFAULT_HTML, out);
  return 0;
}
if (require.main === module) main();
module.exports = { EDITS, patch, patchReport, main };
