#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════
// v51-tpl-host-patch.js — release 5.1 host edits of lane 5.1/L2 (docs/V5X-PLAN.md §5.1-4): window.WTS_rtBuiltin = RT_BUILTIN, RT_TYPES.runsnap (anchor after the 5.0 prismExtra entry), _rtSanitize / _rtLoad / _rtSave (pageDefault) / _rtBuild (blocks) delegates to WTS_reportTpl, page-export pageDefault, picker rows and the Check-report .xlsx branch in __v5CheckFile (C51-4, C51-5).
// Lane 5.1/L2 (T1–T13). Same contract as help-host-patch.js: every edit is anchored on stable text
// (never a line number), guarded by a done marker (/* v51-tpl-host-patch:Tn */) so a second run changes nothing, keeps the file's line
// endings, and its anchors are disjoint from every other host patch (tests/v5-patches.test.js applies the five 5.0 patches in the fixed
// order of docs/V5-PLAN.md §5.3, then the two v51 patches in both orders (docs/V5X-PLAN.md X-D8), and compares).
// Edit shape: { id: 'T1', marker: '/* v51-tpl-host-patch:T1 */', steps: [{ find: 'exact anchor text (once)', replace: 'text incl. the marker' }] }
//
//   node prism-build/v51-tpl-host-patch.js            dry run (never writes)
//   node prism-build/v51-tpl-host-patch.js --apply    patch well-testing-app.html in place (integrator only)
// require()-able: { EDITS, patch(html) → html, patchReport(html) → {out, report}, main }.
// ════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const DEFAULT_HTML = path.join(__dirname, '..', 'well-testing-app.html');

const M = (n) => '/* v51-tpl-host-patch:' + n + ' */';
const EDITS = [
  { id: 'T1', marker: M('T1'), steps: [{
    find: `];
const _rtStr = (v, n) =>`,
    replace: `];
window.WTS_rtBuiltin = RT_BUILTIN;   ` + M('T1') + ` // 5.1: 49-calc-reptpl.js pushes its built-ins (wellintegrity) here, idempotently
// 5.1 lane L2 delegates (docs/V5X-PLAN.md C51-4 / C51-5): every helper works unchanged without 49-calc-reptpl.js / 49-calc-runsnap.js (a v1
// template, no page default, no snapshot section: the 5.0 bytes)
function __v51T() { const T = window.WTS_reportTpl; return (T && !T.NOT_BUILT && T.VERSION) ? T : null; }
function __v51R() { const R = window.WTS_runSnap; return (R && !R.NOT_BUILT && R.VERSION) ? R : null; }
function __v51Blk(list, blk) { const T = __v51T(); if(!blk || !T) return list; const k = T.applyBlocks(list, blk); return (list || []).filter(s => s && s.stale && k.indexOf(s) === -1).concat(k); }
function __v51Snap(s, blk) { if(!blk || !s || !__v51T()) return s; return Object.assign({}, s, { inputs: __v51Blk(s.inputs, blk), results: __v51Blk(s.results, blk) }); }
function __v51RunSnapSecs(tpl) { const R = __v51R(); try { return (R && typeof R.section === 'function') ? (R.section(tpl) || []) : []; } catch(e) { return []; } }
function __v51PageTpl(model) { const T = __v51T(); if(!T || !model) return model; let pt = null; try { pt = T.pageTemplate(page); } catch(e) { pt = null; } if(!pt || !pt.blocks) return model; const o = T.applyToModel(model, pt.blocks); return o !== model && Array.isArray(model.results) ? Object.assign({}, o, { results: __v51Blk(model.results, pt.blocks) }) : o; }
function __v51SecX(s, o, t) { const T = __v51T(); if(T) T.sanitizeSection(s, o, t); }
function __v51TplX(src, out) { const T = __v51T(); return T ? T.sanitizeExtra(src, out) : out; }
function __v51PickHTML(cur) { const T = __v51T(); return T ? T.pickerHTML(cur) : ''; }
function __v51AutoHTML(cur) { const T = __v51T(); return T ? T.autoHTML(cur) : ''; }
function __v51EdHead(d) { const T = __v51T(); return T ? T.editorHeadHTML(d) : ''; }
function __v51EdBlk(s, i) { const T = __v51T(); return T ? T.blockChooserHTML(s, i) : ''; }
function __v51Json(d) { const R = __v51R(); try { return R ? R.withJson(d, page) : d; } catch(e) { return d; } }
async function __v51Verify(buf) {   // Check report: an .xlsx workbook or a JSON export with a run snapshot (null → the 5.0 path)
    const R = __v51R();
    if(!R) return null;
    const zip = buf[0] === 0x50 && buf[1] === 0x4b;
    if(zip) {
        const head = new TextDecoder().decode(buf.subarray(0, Math.min(buf.length, 2000000)));
        if(head.indexOf('xl/workbook.xml') === -1) return null;
        const v = await R.verifyWorkbook(buf);
        return { ok: v.state === 'unchanged', state: v.state, msg: v.text, verify: v };
    }
    let i = 0; while(i < buf.length && (buf[i] === 0x20 || buf[i] === 0x0a || buf[i] === 0x0d || buf[i] === 0x09 || buf[i] === 0xef || buf[i] === 0xbb || buf[i] === 0xbf)) i++;
    if(buf[i] !== 0x7b) return null;
    let obj = null;
    try { obj = JSON.parse(new TextDecoder().decode(buf.subarray(i))); } catch(e) { return null; }
    if(!obj || (obj.format !== 'wts-run-snapshot' && !obj.runSnapshot)) return null;
    const v = R.verifyJson(obj);
    return { ok: v.state === 'unchanged', state: v.state, msg: v.text, verify: v };
}
const _rtStr = (v, n) =>` }] },
  { id: 'T2', marker: M('T2'), steps: [{
    find: `    prism: 'PRiSM well test analysis',
`,
    replace: `    prism: 'PRiSM well test analysis',
    runsnap: 'Run snapshot',   ` + M('T2') + ` // 5.1 (placed before the 5.0 types: R0-C10 fallback, so RT_TYPES keeps the 5.0 types last)
` }] },
  { id: 'T3', marker: M('T3'), steps: [
    { find: `        if(s.detail === 'results' && (s.type === 'pages' || s.type === 'allPages')) o.detail = 'results';
        return o;`,
      replace: `        if(s.detail === 'results' && (s.type === 'pages' || s.type === 'allPages')) o.detail = 'results';
        __v51SecX(s, o, t);   ` + M('T3') + ` // 5.1 v2: blocks on pages / allPages (v:2 only)
        return o;` },
    { find: `    return { id, name, title: _rtStr(t.title, 120) || name, sections };`,
      replace: `    return __v51TplX(t, { id, name, title: _rtStr(t.title, 120) || name, sections });   // 5.1 v2 template fields (none for a v1 template)` }] },
  { id: 'T4', marker: M('T4'), steps: [{
    find: `    return { v: 1, defaultId: (typeof o.defaultId === 'string' && ids.indexOf(o.defaultId) !== -1) ? o.defaultId : 'all', templates };`,
    replace: `    const __T = __v51T(), __lib = __T ? __T.library.templates(ids).map(x => x.id) : [];   ` + M('T4') + ` // 5.1: a device-library template can be a default
    const __st = { v: 1, defaultId: (typeof o.defaultId === 'string' && (ids.indexOf(o.defaultId) !== -1 || __lib.indexOf(o.defaultId) !== -1)) ? o.defaultId : 'all', templates };
    { const pd = __T ? __T.sanitizePageDefault(o.pageDefault, ids.concat(__lib)) : null; if(pd) __st.pageDefault = pd; }
    return __st;` }] },
  { id: 'T5', marker: M('T5'), steps: [{
    find: `    return __lsSet(RT_KEY, JSON.stringify({ v: 1, defaultId: st.defaultId, templates: st.templates.map(_rtSanitize).filter(Boolean) }));`,
    replace: `    const __o = { v: 1, defaultId: st.defaultId, templates: st.templates.map(_rtSanitize).filter(Boolean) };
    { const T = __v51T(); const ids = RT_BUILTIN.map(x => x.id).concat(__o.templates.map(x => x.id)); const pd = (T && st.pageDefault) ? T.sanitizePageDefault(st.pageDefault, ids.concat(T.library.templates(ids).map(x => x.id))) : null; if(pd) __o.pageDefault = pd; }   ` + M('T5') + ` // only when non-empty: 5.0 bytes otherwise
    return __lsSet(RT_KEY, JSON.stringify(__o));` }] },
  { id: 'T6', marker: M('T6'), steps: [{
    find: `function _rtAll() { return RT_BUILTIN.map(_rtClone).concat(_rtLoad().templates); }`,
    replace: `function _rtAll() {   ` + M('T6') + ` // 5.1: + the device library templates that are not in the project (none → the 5.0 list)
    const __p = _rtLoad().templates, T = __v51T();
    const lib = T ? T.library.templates(__p.map(t => t.id)).map(t => { const c = _rtSanitize(t); if(c) c.lib = true; return c; }).filter(Boolean) : [];
    return RT_BUILTIN.map(_rtClone).concat(__p, lib);
}` }] },
  { id: 'T7', marker: M('T7'), steps: [
    { find: `        else if(__V5_RT[s.type]) r.v5 = __v5Sections(s);`,
      replace: `        else if(s.type === 'runsnap') r.v5 = __v51RunSnapSecs(tpl);   ` + M('T7') + `
        else if(__V5_RT[s.type]) r.v5 = __v5Sections(s);` },
    { find: `    const snapHTML = (k, detail) => {
        const s = _reportSnaps[k];`,
      replace: `    let __v51Cur = null;   // 5.1: blocks of the section being rendered
    const snapHTML = (k, detail) => {
        const s = __v51Snap(_reportSnaps[k], __v51Cur);` },
    { find: `    plan.forEach((r, idx) => {
        const s = r.s, head = s.heading;`,
      replace: `    plan.forEach((r, idx) => {
        const s = r.s, head = s.heading;
        __v51Cur = s.blocks || null;` }] },
  { id: 'T8', marker: M('T8'), steps: [
    { find: `        } else if(__V5_RT[s.type]) {
            const list = __v5Sections(s) || [];`,
      replace: `        } else if(s.type === 'runsnap') {   ` + M('T8') + `
            __v51RunSnapSecs(tpl).forEach(sec => out.push({ type: 'runsnap', part: head || RT_TYPES.runsnap, title: sec.title, items: sec.items }));
        } else if(__V5_RT[s.type]) {
            const list = __v5Sections(s) || [];` },
    { find: `    const snapSecs = (k, detail, part) => {
        const s = snapOf(k), ctx = __v5CtxOf(s);`,
      replace: `    let __v51JCur = null;   // 5.1: blocks of the section being built
    const snapSecs = (k, detail, part) => {
        const s = __v51Snap(snapOf(k), __v51JCur), ctx = __v5CtxOf(s);` },
    { find: `    tpl.sections.forEach(s => {
        const head = s.heading;
        if(s.type === 'summary') {`,
      replace: `    tpl.sections.forEach(s => {
        const head = s.heading;
        __v51JCur = s.blocks || null;
        if(s.type === 'summary') {` }] },
  { id: 'T9', marker: M('T9'), steps: [
    { find: `    const model = collectPageReport(body);
    exportReport(model.title`,
      replace: `    const model = __v51PageTpl(collectPageReport(body));   ` + M('T9') + ` // 5.1: the page's default template (blocks)
    exportReport(model.title` },
    { find: `    const model = collectPageReport(body);
    const ci = getClientInfo();`,
      replace: `    const model = __v51PageTpl(collectPageReport(body));
    const ci = getClientInfo();` },
    { find: `    const m = __v5PageModel();
    return (m && (m.inputs.length`,
      replace: `    const m = __v51PageTpl(__v5PageModel());
    return (m && (m.inputs.length` }] },
  { id: 'T10', marker: M('T10'), steps: [
    { find: `        '<button class="btn btn-secondary" data-rt="new">New template</button>' +`,
      replace: `        '<button class="btn btn-secondary" data-rt="new">New template</button>' + __v51PickHTML(cur) +   ` + M('T10') },
    { find: `    h += '<label style="display:flex;gap:6px;align-items:center;margin-top:10px"><input type="checkbox" data-rt="default"`,
      replace: `    h += __v51AutoHTML(cur);
    h += '<label style="display:flex;gap:6px;align-items:center;margin-top:10px"><input type="checkbox" data-rt="default"` },
    { find: `    if(/^v5/.test(act)) { __v5RtAction(act, pick()); return; }`,
      replace: `    if(/^v51/.test(act)) { const T = __v51T(); const msg = T ? T.act(act, pick(), b) : ''; if(msg === null) { _rtClose(); return; } _rtUI.msg = msg || ''; _rtPaint(); return; }
    if(/^v5/.test(act)) { __v5RtAction(act, pick()); return; }` }] },
  { id: 'T11', marker: M('T11'), steps: [
    { find: `'<label>Report title (cover)<input type="text" data-rt-f="title" maxlength="120" value="' + _rEsc(d.title) + '"></label></div>';`,
      replace: `'<label>Report title (cover)<input type="text" data-rt-f="title" maxlength="120" value="' + _rEsc(d.title) + '"></label></div>';
    h += __v51EdHead(d);   ` + M('T11') },
    { find: `Results only (leave out the inputs)</label>' : '') +`,
      replace: `Results only (leave out the inputs)</label>' : '') + __v51EdBlk(s, i) +` },
    { find: `    box.querySelectorAll('[data-rt-d]')`,
      replace: `    { const T = __v51T(); if(T) T.readEditor(box, d); }
    box.querySelectorAll('[data-rt-d]')` }] },
  { id: 'T12', marker: M('T12'), steps: [
    { find: `    if(buf[0] === 0x50 && buf[1] === 0x4b) text =`,
      replace: `    { const v51 = await __v51Verify(buf); if(v51) return v51; }   ` + M('T12') + `
    if(buf[0] === 0x50 && buf[1] === 0x4b) text =` },
    { find: `accept=".docx,.html,.htm,.txt,.pdf"`, replace: `accept=".docx,.xlsx,.json,.html,.htm,.txt,.pdf"` },
    { find: `Edit detection only: it does not read edits made inside a PDF and it is not a signature.</div>`,
      replace: `Edit detection only: it does not read edits made inside a PDF and it is not a signature. An .xlsx workbook or a JSON export with a run snapshot is compared value by value; a cell and its snapshot edited alike, with every hash recomputed, is not detected.</div>` }] },
  { id: 'T13', marker: M('T13'), steps: [{
    find: `    const blob = new Blob([JSON.stringify(_resultsData(model, page), null, 2)], { type:'application/json' });`,
    replace: `    const blob = new Blob([JSON.stringify(__v51Json(_resultsData(model, page)), null, 2)], { type:'application/json' });   ` + M('T13') + ` // + runSnapshot only with wtspref_report_runsnap_json` }] },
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
  if (bad.length) throw new Error('[v51-tpl-host-patch] ' + bad.map((x) => x.id + ': ' + x.detail).join('; '));
  return r.out;
}
function main(argv) {
  argv = argv || process.argv.slice(2);
  const html = fs.readFileSync(DEFAULT_HTML, 'utf8');
  const { out, report } = patchReport(html);
  console.log('[v51-tpl-host-patch] ' + (argv.includes('--apply') ? '' : 'CHECK (dry run) ') + DEFAULT_HTML + ' — ' + EDITS.length + ' edit(s)');
  report.forEach((r) => console.log('  ' + r.status.padEnd(9) + r.id + (r.detail ? '  ' + r.detail : '')));
  if (report.some((r) => r.status === 'anchor')) { process.exitCode = 1; return 1; }
  if (argv.includes('--apply') && out !== html) fs.writeFileSync(DEFAULT_HTML, out);
  return 0;
}
if (require.main === module) main();
module.exports = { EDITS, patch, patchReport, main };
