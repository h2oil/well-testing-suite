// UI plan 6.3 — REFERENCE of three small changes in the host page and one in 38-wts-live.js. node host-ref.js <in.html> <out.html>
// Tried on the 6.1.1 page (t47.js); the places are found once each in 6.2 and in the fault release too. The builder makes the same changes in the sources.
const fs = require('fs');
function apply(h) {
  const nl = h.includes('\r\n') ? '\r\n' : '\n'; h = h.replace(/\r\n/g, '\n');
  const one = (a, b) => { const n = h.split(a).length - 1; if (n !== 1) throw new Error('found ' + n + ' times: ' + a.slice(0, 70)); h = h.replace(a, () => b); };
  // 1. Saved value and printed value: what stands on the screen, never the stored unit that .value gives inside a page event; while an entry of a strip is open, the last finished value (3.11).
  one("function __ctrlValue(el) {\n", "function __fieldNow(el) {\n    const o = window.WTS_ui && WTS_ui.committed ? WTS_ui.committed(el) : null, U = window.WTS_units;\n    if(o) return o;\n    return { v: el.tagName === 'INPUT' && U && typeof U.displayValue === 'function' ? U.displayValue(el) : String(el.value), memo: el.__wts_memo };\n}\nfunction __ctrlValue(el) {\n");
  if (h.includes("const cat = __unitCat(el), U = __unitsApi(), memo = el.__wts_memo;")) one("    const v = String(el.value);\n    const cat = __unitCat(el), U = __unitsApi(), memo = el.__wts_memo;", "    const now = __fieldNow(el), v = now.v;\n    const cat = __unitCat(el), U = __unitsApi(), memo = now.memo;");      // fault release
  else one("    const v = String(el.value);\n    const cat = __unitCat(el), U = __unitsApi();\n    if(cat && U && U.getSystem() === 'metric') {\n        // Field shows metric — store the canonical imperial value.\n        const memo = el.__wts_memo;", "    const now = __fieldNow(el), v = now.v;\n    const cat = __unitCat(el), U = __unitsApi();\n    if(cat && U && U.getSystem() === 'metric') {\n        // Field shows metric — store the canonical imperial value.\n        const memo = now.memo;");
  one("    const v = String(c.value || '').trim();\n    // Tidy binary-float", "    const v = String((c.tagName === 'INPUT' ? __fieldNow(c).v : c.value) || '').trim();\n    // Tidy binary-float");
  // 2. A field that moved is printed under its old heading, in the old order: WTS_rpOrder[route] = [{title, ids:[…]}, …] (2, R2).
  one("            sec(el).items.push(it);\n        } else if(el.matches('.rrow')) {", "            if(home && home[ctls[0].id]) { moved.push({ it, h: home[ctls[0].id] }); return; }\n            sec(el).items.push(it);\n        } else if(el.matches('.rrow')) {");
  one("    const loose = new Map();\n    const VERDICT", "    const T = window.WTS_rpOrder && window.WTS_rpOrder[page], home = T ? {} : null, moved = [];\n    if(T) T.forEach((s, i) => s.ids.forEach((id, k) => { home[id] = { s: i, k }; }));\n    const loose = new Map();\n    const VERDICT");
  one("        (isInput ? model.inputs : model.results).push(s);\n    });\n", "        (isInput ? model.inputs : model.results).push(s);\n    });\n    if(T) {\n        const by = T.map(s => ({ title: s.title, items: [] }));\n        moved.sort((a, b) => a.h.s - b.h.s || a.h.k - b.h.k).forEach(m => by[m.h.s].items.push(m.it));\n        const rest = model.inputs; model.inputs = [];\n        by.forEach(s => { const i = rest.findIndex(r => r.title === s.title); if(i >= 0) { s.items = s.items.concat(rest[i].items); rest.splice(i, 1); } if(s.items.length) model.inputs.push(s); });\n        rest.forEach(r => model.inputs.push(r));\n    }\n");
  // 3. A table cell with .rp-skip (live velocity, share of the limit) stays out of heading and rows.
  one("        head = [...tbl.tHead.rows[tbl.tHead.rows.length-1].cells].map(_thText);", "        head = _rpCells(tbl.tHead.rows[tbl.tHead.rows.length-1]).map(_thText);");
  one("        head = [...rows[0].cells].map(_thText);", "        head = _rpCells(rows[0]).map(_thText);");
  one("    const data = body.map(tr => [...tr.cells].map(td => {", "    const data = body.map(tr => _rpCells(tr).map(td => {");
  one("    for(const td of tr.cells) {", "    for(const td of _rpCells(tr)) {");
  one("function _blankCtlRow(tr) {\n", "const _rpCells = tr => [...tr.cells].filter(c => !c.classList.contains('rp-skip'));\nfunction _blankCtlRow(tr) {\n");
  // 4. 38-wts-live.js: the present 2D drawing gets a report picture of its own, drawn fresh when asked, also while its tab is closed (4.1).
  const a = "        var cv = E.cv, L = G.WTS_DIAG_LAYOUT;\n        if (!cv || !L) return;"; if (h.split(a).length === 2) one(a, "        var cv = E.cv, L = G.WTS_DIAG_LAYOUT;\n        if (cv && !cv.__h2oilSnapshot) cv.__h2oilSnapshot = function () { try { size2d(); if (_sim) draw2dLive(state(), 0); else drawStatic2d(); return cv.toDataURL('image/png'); } catch (e) { return null; } };\n        if (!cv || !L) return;");
  return h.replace(/\n/g, nl);
}
module.exports = apply;
if (require.main === module) fs.writeFileSync(process.argv[3], apply(fs.readFileSync(process.argv[2], 'utf8')));
