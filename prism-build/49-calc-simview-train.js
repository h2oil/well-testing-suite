/* ═══════════════════════════════════════
 * 49-calc-simview-train.js — Process train: picture 'train' behind the 2D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * What it shows: every item of the spread side by side in the order of flow, front elevation, all at one scale; under it, on the same places,
 * pressure and temperature (and on demand speed and gas share) of the well stream, the gas, the liquids and the tank gas.
 * Registers with the door (49-calc-simview.js), which loads after it; the frame and the shared pieces come from the kit (49-calc-simview-kit.js),
 * the picture of the items from the CAD file (49-calc-simview-cad.js, flat: drawn on the processor, so it needs no WebGL).
 *
 * Where the numbers come from (rule 1 of docs/VIEWS-PLAN.md): readings, lines and runs of WTS_simRig.view. Nothing is worked out here but
 *   the temperature before CK-102 between the coil passes = its outlet temperature + its cooling, both of the engine, and
 *   the gas share of a well stream line = 1 − (oil + water of the inputs) / (published speed × bore): the law the engine itself uses for DS-101
 *   (gas and liquid equally fast, oil at its tank volume). A run without a published speed has none.
 * A line is drawn full between two readings that follow each other. Where a reading between them is missing (Modbus data) it is dotted, and level up to the next choke or valve.
 * Pressure scale: logarithm of the pressure + 14.7 psi, so 3,000 and 5 psi stand on one sheet and 0 has a place.
 *
 * Parts: 1 units and scales, 2 the row (places of the items), 3 the pipes of the row, 4 the ways of the streams, 5 numbers that find a free place, 6 the sheet, 7 the view
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
var INK = '#14191d', SOFT = '#3c444b', GRID = '#e9ecee', GUIDE = '#d3d9dd', PAST = '#8b959d', HYD = '#1b5fa6', WARN = '#9a5b00', ALARM = '#c62828', ATM = 14.7;
var NAME = { wellhead: 'Tree', esd: 'SDV-101', desander: 'Desander', choke: 'Choke', heaterChoke: 'Choke 2', heater: 'Heater', separator: 'Separator', surge: 'Surge tank', surge2: 'Surge tank 2', gauge: 'Gauge tank', pump: 'Pump', flare: 'Flare' };
var CHARTS = [['p', 'Pressure', 'pressureG'], ['t', 'Temperature', 'temperature'], ['v', 'Speed', 'velocity'], ['g', 'Gas share', 'percent']];
function R() { return G.WTS_simRig; }
function isNum(v) { return typeof v === 'number' && isFinite(v); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function r1(v) { return Math.round(v * 10) / 10; }
function has(view, id) { return !!view.items[id] && view.items[id].draw === 'in'; }
function read(view, id) { var r = view.reads[id]; return r && isNum(r.v) ? r.v : null; }
function lineP(view, id) { var l = view.lines[id]; return l && isNum(l.P) ? l.P : null; }
function lineT(view, id) { var l = view.lines[id]; return l && isNum(l.T) ? l.T : null; }
function col(service) { return R().COLOURS.services[service].light; }
function mix(a, b, t) { var o = '#', i; for (i = 1; i < 7; i += 2) { var x = parseInt(a.substr(i, 2), 16), y = parseInt(b.substr(i, 2), 16), z = Math.round(x + (y - x) * t); o += (z < 16 ? '0' : '') + z.toString(16); } return o; }
var CURVE = { well: '#8a3f74', cushion: '#74828b', gas: '#b0821a', liquids: '#6b7a3a', lpgas: '#d6b94a' }, THICK = { well: 3, cushion: 3, gas: 3.6, lpgas: 2.2, liquids: 1.8 };      // the service colours, the light ones a little darker: they stand here as thin lines on white

// ═══ 1 Units and scales ═════════════════════════════════════════════════
// a quantity of the page: to(field units) → shown, from(shown), unit, text(field units) = the number alone, always with the same decimals
function quantity(o, cat) {
  var a = o.units.conv(0, cat).value, b = (o.units.conv(1000, cat).value - a) / 1000; if (!(b > 0)) { a = 0; b = 1; }
  return { cat: cat, to: function (v) { return a + v * b; }, from: function (x) { return (x - a) / b; }, unit: String(o.units.conv(0, cat).unit || ''), text: function (v, dp) { var x = Math.abs(a + v * b); return o.fmtParts(v, cat, dp !== undefined ? dp : cat === 'temperature' || cat === 'percent' ? 0 : x >= 99.95 ? 0 : 1).v; } };
}
function stepOf(span, n) { var r = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log(r) / Math.LN10 + 1e-9)), m = r / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
var LADDER = [1, 1.2, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10];
function above(x) { var p = Math.pow(10, Math.floor(Math.log(x) / Math.LN10 + 1e-9)), i; for (i = 0; i < LADDER.length; i++) if (LADDER[i] * p >= x - 1e-9) return LADDER[i] * p; return 10 * p; }
// → {y(v), ticks: [[v, text]]} for values in field units; y0 = top, h = height of the plot
function scale(kind, q, vals, y0, h) {
  var lo = 1e300, hi = -1e300, T = [], x, k; vals.forEach(function (v) { if (isNum(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } }); if (hi < lo) { lo = 0; hi = kind === 'p' ? 1000 : 100; }
  if (kind === 'p') {
    var top = q.from(above(Math.max(q.to(hi) * 1.02, q.to(50)))), f = function (v) { return Math.log((Math.max(v, 0) + ATM) / ATM); }, m = f(top), Y = function (v) { return y0 + h - clamp(f(v) / m, 0, 1) * h; }, seen = [], add = function (d) { var v = q.from(d), y = Y(v); if (v <= top * 1.0001 && !seen.some(function (s) { return Math.abs(s - y) < 17; })) { seen.push(y); T.push([v, q.text(v, 0)]); } };
    add(0); for (k = 6; k >= 0; k--) add(Math.pow(10, k)); for (k = 6; k >= 0; k--) add(3 * Math.pow(10, k)); return { y: Y, ticks: T };
  }
  if (kind === 'g') { lo = 0; hi = 100; x = h < 60 ? 50 : 25; return { y: function (v) { return y0 + h - clamp(v / 100, 0, 1) * h; }, ticks: [0, 1, 2, 3, 4].map(function (i) { return i * x; }).filter(function (v) { return v <= 100; }).map(function (v) { return [v, q.text(v, 0)]; }) }; }
  var a = kind === 'v' ? 0 : q.to(lo), b = q.to(hi), st, n = Math.max(2, Math.floor(h / 24)), i; if (kind === 'v') b = above(Math.max(b * 1.04, q.to(5))); else { st = stepOf(Math.max(b - a, 10), n); if (b - a < 10) { b += 5; a -= 5; } a = Math.floor(a / st + 1e-9) * st; b = Math.ceil(b / st - 1e-9) * st; } st = stepOf(b - a, n);
  for (i = Math.ceil(a / st - 1e-9); i * st <= b + 1e-9; i++) T.push([q.from(i * st), q.text(q.from(i * st), st < 1 ? 1 : 0)]);
  return { y: function (v) { return y0 + h - clamp((q.to(v) - a) / (b - a), 0, 1) * h; }, ticks: T };
}

// ═══ 2 The row ══════════════════════════════════════════════════════════
// Free ground between two neighbours, in metres: more where pipes rise between them
var EL = 5, AFTER = { wellhead: 1.1, esd: 0.9, desander: 1.3, choke: 1.7, heaterChoke: 1.0, heater: 1.7, separator: 2.5, surge: 1.9, surge2: 1.9, gauge: 1.3, pump: 1.4 };
function mid2(view) { return view.items.heaterChoke.pos === 'midcoil'; }
// what stands at the far end when a line leaves the spread: {line, text} or null
function leaves(view) { var id = view.lines.sep_bypass ? 'sep_bypass' : 'sep_flare', l = view.lines[id], n = l && R().TABLE.nodes[l.to]; return n && n.end ? { line: id, text: l.to === 'line' ? 'Production line' : 'Export line' } : null; }
function order(view) { var l = ['wellhead', 'esd', 'desander', 'choke', 'heaterChoke', 'heater', 'separator', 'surge', 'surge2', 'gauge', 'pump'].filter(function (id) { return has(view, id) && !(id === 'heaterChoke' && mid2(view)); }); if (leaves(view)) l.push('end'); if (has(view, 'flare')) l.push('flare'); return l; }
// plan(view, o) → where everything stands. o: {w: width of the window, high: px for the picture, row: in one row, left, right: margins, measure, big: letters of the names, line1: every name on one line, name(id) → [name, second line, third line, its colour]}
function oneLine(n) { return n[0] + (n[4] || n[2] ? ' ' + (n[4] || n[2]) : n[1] ? ' ' + n[1] : ''); }
// metres that the picture needs above the ground: the flare, the pipes over the tanks, or only the items themselves
function spanOf(view) { return (view.lines.pump_export || leaves(view) ? 23 : 20.4) + 16 + (has(view, 'surge2') ? 4 : 0); }      // metres from the tree to the last pipe, true distances
function tallOf(view, row) { return has(view, 'flare') ? 9.2 : !row || has(view, 'surge') || has(view, 'surge2') || has(view, 'gauge') ? 7.9 : has(view, 'heater') ? 6.3 : has(view, 'separator') ? 5.2 : 3.4; }
function plan(view, o) {
  var L = DOOR.kit.cad(), P = L.lay(view).place, ids = order(view), c = Math.cos(EL * Math.PI / 180), sn = Math.sin(EL * Math.PI / 180), top = o.top, sMin = 12.5, A = {}, C = [], s, i;
  ids.forEach(function (id) {
    var q = P[id], w, n = o.name(id), z; if (id === 'end') q = [[-0.5, 0, 0], [0.5, 1, 0], [0, 0, 0]]; w = Math.max(o.measure(n[0], o.big, 600), o.measure(n[1], 12, 400), n[2] ? o.measure(n[2], 11.5, 600) : 0); z = (q[0][2] + q[1][2]) / 2;
    A[id] = { id: id, lo: q[0][0], hi: q[1][0], c: /^(wellhead|esd|desander|pump|flare)$/.test(id) ? q[2][0] : (q[0][0] + q[1][0]) / 2, z: z, w: w, name: n }; if (id === 'heater') { A[id].lo = -3.45; A[id].hi = 0.95; } if (id === 'pump') A[id].hi += 1.2; C.push(A[id]);
  });
  function row(s2, put, more) { var x = Math.max(o.left, o.left - 14 + C[0].w / 2) + Math.max((C[0].c - C[0].lo) * s2 - 30, 0), k; for (k = 0; k < C.length; k++) { if (k) { var a = C[k - 1], b = C[k]; x += Math.max((a.hi - a.c + (AFTER[a.id] || 1.2) + b.c - b.lo) * s2, (a.w + b.w) / 2 + 12) + (more || 0); } if (put) C[k].x = x; } var e = C[C.length - 1]; return x + Math.max((e.hi - e.c) * s2, e.w / 2) + o.right; }
  var sH = Math.min(o.report ? 60 : 42, (o.high - 6) / (top * c)), W = o.w, two = 0, x0, off = {};
  if (o.row) {
    if (row(sH) <= W) s = sH; else { var a = 2, b = sH; for (i = 0; i < 30; i++) { s = (a + b) / 2; if (row(s) > W) b = s; else a = s; } s = a; } if (s < Math.min(sMin, sH)) { s = Math.min(sMin, sH); W = Math.ceil(row(s)); }
    row(s, true, C.length > 1 ? Math.max(0, W - row(s)) / (C.length - 1) : 0);
  } else {
    // true distances: the front of the model as it stands. Names that would touch go to a second line
    var wide2 = has(view, 'surge2') ? 4 : 0; x0 = -16; var hi = x0 + spanOf(view); sH = Math.min(42, (o.high - 8) / (top * c + 6.9 * sn)); s = Math.min(sH, (W - o.left - o.right + 26) / (hi - x0)); if (s < Math.min(sMin, sH)) { s = Math.min(sMin, sH); W = Math.ceil((hi - x0) * s + o.left + o.right - 26); }
    var lead = o.left - 10 + Math.max(0, (W - o.left - o.right + 26 - (hi - x0) * s) / 2); if (A.end) { var rt = L.routes(view).filter(function (q) { return q[0].split(' ').indexOf(leaves(view).line) >= 0; }).pop(), far = rt ? rt[1][rt[1].length - 1][0] : 22.3 + wide2; A.end.c = far; A.end.lo = A.end.c - 0.4; A.end.hi = A.end.c + 0.4; } C.forEach(function (q) { q.x = lead + (q.c - x0) * s; }); C.sort(function (p, q) { return p.x - q.x; });
  }
  var ground = Math.round(o.row ? o.high : o.high - 6.9 * sn * s), h = o.high + 10, end = []; C.slice().sort(function (p, q) { return p.x - q.x; }).forEach(function (q) { var t = o.line1 ? 1 : 0, wd = t ? o.measure(oneLine(q.name), 12, 600) : q.w; while (!o.row && end[t] !== undefined && q.x - wd / 2 < end[t] + 9) { t++; wd = o.measure(oneLine(q.name), 12, 600); } q.tier = t; two = Math.max(two, t); end[t] = q.x + wd / 2; q.x = r1(q.x); });
  C.forEach(function (q) { off[q.id] = o.row ? [(q.x - W / 2) / s - q.c, 0, -q.z] : null; }); if (off.heater && mid2(view)) off.heaterChoke = off.heater;
  var cam = { az: 0, el: EL, s: s, c: [o.row ? 0 : x0 + (W / 2 - (o.row ? 0 : lead)) / s, (ground - h / 2) / (s * c), 0] };
  return { row: !!o.row, s: s, w: W, h: h, ground: ground, cols: C, at: A, off: off, cam: cam, tiers: two + 1,
    x: function (id) { return A[id] ? A[id].x : null; }, edge: function (id, right) { var q = A[id]; return q.x + ((right ? q.hi : q.lo) - q.c) * s; },
    // a point of the model as it lies on the sheet, moved with its item
    pt: function (id, p) { var d = off[id] || [0, 0, 0], v = L.project(cam, W, h, [p[0] + d[0], p[1] + d[1], p[2] + d[2]]); return [r1(v.x), r1(v.y)]; }, y: function (m) { return r1(ground - m * c * s); } };
}
// which parts of the model stand in the picture. The row has pipes of its own (chapter 3), so what hangs on the model's pipes stays out
var NOT = { cable: 1, guy: 1, anchor: 1, panel: 1, button: 1, grid: 1 }, OWN = { sdv101: 1, ck_adj: 1, ck_pos: 1, ck_g1: 1, ck_g2: 1, ck_g3: 1, ck_g4: 1, ck102: 1, p201: 1, tree: 1, lmv: 1, umv: 1, wing: 1, killwing: 1, swab: 1 }, ONPIPE = { ps102: 1, fe101: 1, ft101: 1, ft102: 1, ft201: 1, pi_gas: 1, ps104: 1 };
function itemOf(p) { return p.eq || (p.line && /^ck_/.test(p.line) ? 'choke' : ''); }
function picture(view, g, ratio, doc) {
  var L = DOOR.kit.cad(); return L.flat(view, { cam: g.cam, w: g.w, h: g.h, ratio: ratio, keep: function (p) {
    if (NOT[p.role]) return false; var id = itemOf(p); if (id && id !== 'lp' && !has(view, id)) return false; if (!g.row) return !(p.eq === 'esd' && p.role === 'support');
    if (!id || id === 'lp' || !g.off[id] || (p.line && !/^ck_/.test(p.line)) || (p.valve && !OWN[p.valve]) || ONPIPE[p.inst] || p.name === 'sand skip') return false; return !((id === 'esd' && p.role === 'support') || (id === 'pump' && p.role === 'flange'));
  }, move: g.row ? function (p) { return g.off[itemOf(p)]; } : null, paint: function (p, v, base) { return p.eq && /^(shell|head|wall|roof)$/.test(p.role) && view.items[p.eq] && view.items[p.eq].draw === 'in' ? { c: '#f3f5f6' } : null; } }, doc);
}

// ═══ 3 The pipes of the row ═════════════════════════════════════════════
// corners of a way made round, as a path
function round(P, r) { var d = 'M' + r1(P[0][0]) + ' ' + r1(P[0][1]), i; for (i = 1; i < P.length; i++) { var a = P[i - 1], b = P[i], c = P[i + 1]; if (!c) { d += 'L' + r1(b[0]) + ' ' + r1(b[1]); break; } var u = Math.hypot(b[0] - a[0], b[1] - a[1]), v = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(r, u / 2, v / 2); if (u < 0.5 || v < 0.5) continue; d += 'L' + r1(b[0] - (b[0] - a[0]) / u * q) + ' ' + r1(b[1] - (b[1] - a[1]) / u * q) + 'Q' + r1(b[0]) + ' ' + r1(b[1]) + ' ' + r1(b[0] + (c[0] - b[0]) / v * q) + ' ' + r1(b[1] + (c[1] - b[1]) / v * q); } return d; }
function flows(view, ids) { var l = ids.map(function (i) { return view.lines[i]; }).filter(Boolean); return l.some(function (q) { return q.st === 'flow'; }) ? 'flow' : l.length && l.every(function (q) { return q.st === 'still'; }) ? 'still' : 'unknown'; }
// pipes(view, g) → {ways: [{ids, pts, nps, service, st}], valves: [{id, x, y, up}], x: {valve: place on the sheet}}. Ends lie on the flanges of the model
var plans = [], lastPipes = { k: '', p: null };
function planned(view, o) { var k = [view.key, view.items.heaterChoke.pos, o.w, o.high, o.row, o.left, o.big, o.top, !!o.report, !!o.line1, order(view).map(function (id) { return o.name(id).join('|'); }).join('/')].join('#'); var i; for (i = 0; i < plans.length; i++) if (plans[i].k === k) return plans[i].g; plans.unshift({ k: k, g: plan(view, o) }); plans.length = Math.min(plans.length, 4); return plans[0].g; }
function piped(view, g) { var L = view.lines, V = view.valves, k = view.sizes + Object.keys(L).map(function (l) { return L[l].st.charAt(0) + L[l].to + L[l].service; }).join() + V.htr_byp.st + (V.hv104 ? V.hv104.st : ''); if (lastPipes.g !== g || k !== lastPipes.k) lastPipes = { k: k, g: g, p: pipes(view, g) }; return lastPipes.p; }
function pipes(view, g) {
  var L = DOOR.kit.cad(), T = L.lay(view), W = [], V = [], X = {}, at = g.at, s = g.s, between = at.surge || at.surge2 || at.gauge || at.pump, tall = between ? 7.25 : 4.3, k;
  T.valves.forEach(function (q) { var v = view.valves[q[0]]; if (v) X[q[0]] = g.row ? null : g.pt('', q[3])[0]; });
  if (!g.row) { if (view.lines.sep_bypass || !X.pcv101) X.pcv101 = null; return { ways: W, valves: V, x: X }; }
  function noz(id, n) { var l = T.nozzles.filter(function (q) { return q[0] === id; })[n]; return l ? g.pt(id, l[1]) : null; }
  function way(ids, pts, o) { ids = [].concat(ids); var l = ids.map(function (i) { return view.lines[i]; }).filter(Boolean); if (!l.length) return; o = o || {}; var on = l.filter(function (q) { return q.st === 'flow'; })[0]; W.push({ ids: ids, pts: pts, service: o.service || (on || l[0]).service, st: flows(view, ids), nps: o.nps || L.wideOf(view, ids[0]), under: o.under }); }
  function valve(id, x, y, up) { if (!view.valves[id]) return; X[id] = r1(x); V.push({ id: id, x: r1(x), y: y, up: up }); }
  var y12 = g.pt('choke', [0, 1.2, 0])[1], e = g.edge, i, j, last;
  // well → SDV-101 → (DS-101) → CK-101
  way('wh_esd', [[g.pt('wellhead', [-14.2, 1.2, 0])[0], y12], [g.pt('esd', [-11.86, 1.2, 0])[0], y12]]); var a = [g.pt('esd', [-11.34, 1.2, 0])[0], y12], b = [g.pt('choke', [-7.95, 1.2, 0])[0], y12];
  if (at.desander) { var di = noz('desander', 0), dt = noz('desander', 1), up = dt[1] - 0.45 * s, dx = Math.max(dt[0] + 0.8 * s, e('desander', true) + 5), dl = di[0] - 0.6 * s, by = view.valves.hv104 && view.valves.hv104.st === 'open'; way('esd_choke', [a, [dl, y12]]); if (by) way('ds_run', [[dl, y12], [dx, y12]], { under: true }); way('ds_in', [[dl, y12], [dl, di[1]], di]); way('ds_out', [dt, [dt[0], up], [dx, up], [dx, y12]]); way('esd_choke', [[dx, y12], b]); } else way(['esd_choke', 'ds_run'], [a, b]);
  // CK-101 → (CK-102) → H-101 → V-101 or where the stream goes without it
  a = [g.pt('choke', [-6.12, 1.2, -0.9])[0], y12]; var ht = at.heater, bypassed = ht && view.valves.htr_byp && view.valves.htr_byp.st === 'open';
  if (at.heaterChoke) { var c2 = g.pt('heaterChoke', T.place.heaterChoke[2]), vb = T.valves.filter(function (q) { return q[0] === 'ck102'; })[0], q2 = g.pt('heaterChoke', vb[3]); j = c2[0] - 0.9 * s; way('choke_heater', [a, [j, y12]]); way(['heater_in', 'choke_heater'], [[j, y12], [j, q2[1]], q2]); a = q2; X.ck102 = c2[0]; }
  function rise(to, ids) { var m = to[0] - 0.75 * s; way(ids, Math.abs(a[1] - to[1]) < 1 ? [a, to] : [a, [m, a[1]], [m, to[1]], to]); a = to; }
  var y23 = ht ? noz('heater', 0)[1] : null, l1 = ht || !view.lines.heater_in ? ['choke_heater', 'heater_in'] : ['choke_heater'];
  if (ht) { var hi = noz('heater', 0), ho = noz('heater', 1); if (bypassed) { var yb = g.y(0.55), x1 = hi[0] - 0.75 * s, x2 = Math.max(ho[0] + 0.55 * s, e('heater', true) + 4); way('heater_bypass', [a, [x1, a[1]], [x1, yb], [x2, yb], [x2, ho[1]]], { under: true }); a = [x2, ho[1]]; } else { rise(hi, l1); a = ho; } }
  var from = ht ? ['heater_sep', 'heater_out'] : ['heater_bypass', 'choke_heater', 'heater_sep'], gas = view.lines.sep_flare ? 'sep_flare' : 'sep_bypass', yt = g.y(tall), out = leaves(view) ? 'end' : at.flare ? 'flare' : '', gp = null;
  if (at.separator) rise(noz('separator', 0), from);
  if (at.separator) gp = noz('separator', 1); else { gp = a; }
  // gas (or the whole stream) overhead to the flare, or to the end of the spread
  if (view.lines[gas] && out && view.lines[gas].to !== 'j_header') { var fx = out === 'flare' ? g.pt('flare', T.nozzles.filter(function (q) { return q[0] === 'flare'; })[0][1]) : [at.end.x + 0.6 * s, g.y(1.0)], xd = out === 'flare' ? fx[0] - 0.75 * s : at.end.x - 0.5 * s, x5 = at.separator ? gp[0] : gp[0] + 0.7 * s; way(gas, !at.separator && !between ? (Math.abs(gp[1] - fx[1]) < 1 ? [gp, fx] : [gp, [xd, gp[1]], [xd, fx[1]], fx]) : (at.separator ? [gp, [x5, yt]] : [gp, [x5, gp[1]], [x5, yt]]).concat([[xd, yt], [xd, fx[1]], fx])); if (at.separator) { valve('pcv101', e('separator', true) + 1.75 * s, yt, true); X.yt = yt; } }
  // liquids: V-101 → T-201 | T-202 → T-301 → P-201
  var yl = g.y(0.36), t1 = at.surge, t2 = at.surge2, gt = at.gauge, pu = at.pump, src = null, whole = view.lines.sep_bypass && view.lines.sep_bypass.to === 'j_header';
  if (at.separator) { var wa = noz('separator', 4), oi = noz('separator', 5), xj = e('separator', true) + 0.35 * s; way('sep_water', [wa, [wa[0], yl], [oi[0], yl]]); way('sep_oil', [oi, [oi[0], yl], [xj, yl]], { service: view.lines.sep_water.st === 'flow' && view.lines.sep_oil.st !== 'flow' ? 'water' : 'oil' }); src = [xj, yl]; } else if (whole) src = gp;
  var hdr = src && (t1 ? 'hdr_t201' : t2 ? 'hdr_t202' : view.lines.hdr_next ? 'hdr_next' : null), n1 = t1 ? noz('surge', 0) : null, n2 = t2 ? noz('surge2', 0) : null;
  if (src && !whole) { X.lcv102 = X.lcv101 = r1(e('separator', true) + 0.95 * s); V.push({ id: view.lines.sep_water.st === 'flow' && view.lines.sep_oil.st !== 'flow' ? 'lcv101' : 'lcv102', x: X.lcv102, y: yl, up: true }); }
  if (hdr && (t1 || t2)) {
    var n0 = n1 || n2, xr = n0[0] - 0.85 * s; way(whole ? ['sep_bypass', hdr] : t1 && t2 ? ['hdr_t201', 'hdr_t202'] : hdr, [src, [xr, src[1]], [xr, n0[1]], t1 ? [xr + 0.01, n0[1]] : n0], { nps: whole ? 6 : 3 }); if (t1) way('hdr_t201', [[xr, n0[1]], n0], { nps: 3 });
    if (t1 && t2) { var yo = g.y(6.35), xq = n2[0] - 0.85 * s; way('hdr_t202', [[xr, n0[1]], [xr, yo], [xq, yo], [xq, n2[1]], n2], { nps: 3 }); }
  } else if (hdr === 'hdr_next') src = [src, null][0];
  // out of the tanks, one line along the ground
  var into = null, yx = g.y(0.3), bot = []; [['surge', 7, 'surge_gauge', 'out_201', 'lcv201'], ['surge2', 7, 'surge2_gauge', 'out_202', 'lcv202']].forEach(function (q) { if (!at[q[0]]) return; var o1 = g.pt(q[0], [T.place[q[0]][0][0] + 1.25, 0.86, 4.0]); bot.push([q, o1]); });
  if (gt) { var ga = T.nozzles.filter(function (q) { return q[0] === 'gauge'; }), useB = view.lines.in_301b && view.lines.in_301b.st === 'flow', gn = g.pt('gauge', ga[useB ? 1 : 0][1]); into = [[e('gauge', false) - 0.7 * s, yx], [e('gauge', false) - 0.7 * s, g.y(4.55)], [gn[0], g.y(4.55)], gn]; } else if (pu) into = [g.pt('pump', T.nozzles.filter(function (q) { return q[0] === 'pump'; })[0][1])]; else into = [[(last = g.cols.filter(function (q) { return /^(separator|surge|surge2)$/.test(q.id); }).pop()) ? e(last.id, true) + 1.75 * s : 0, yx]];
  bot.forEach(function (q, n) { var nx = bot[n + 1], end = nx ? [nx[1][0], yx] : null; way(n ? [q[0][2]].concat(flows(view, ['surge_gauge']) === 'flow' ? ['surge_gauge'] : []) : q[0][2], [q[1], [q[1][0], yx]].concat(end ? [end] : into), { nps: 3 }); valve(q[0][4], e(q[0][0], true) + 0.55 * s, yx, true); if (!gt && !pu && !nx) V.push({ end: true, x: into[0][0], y: yx }); });
  if (hdr === 'hdr_next') { way('hdr_next', [src].concat(into)); if (!gt && !pu) V.push({ end: true, x: into[0][0], y: yx }); }
  if (gt) { var dn = g.pt('gauge', ga[3][1]), pin = pu ? noz('pump', 0) : [e('gauge', true) + 1.0 * s, yx]; way(['drain_301a', 'drain_301b'], [[dn[0], yx], [pin[0], yx]].concat(pu ? [pin] : [])); if (!pu) V.push({ end: true, x: pin[0], y: yx }); }
  if (pu) { var po = noz('pump', 1), pe = e('pump', true) - 0.35 * s; way('pump_export', [po, [po[0], g.y(1.35)], [pe, g.y(1.35)]]); V.push({ end: true, x: pe, y: g.y(1.35) }); }
  // tank gas on its own line to the LP tip
  var lp = view.lines.lp_flare, tops = [['surge', 'surge_vent', 'psv_surge', 'pcv201'], ['surge2', 'surge2_vent', 'psv_surge2', 'pcv203']].filter(function (q) { return at[q[0]]; }), yg = g.y(6.75);
  if (tops.length && at.flare && (lp ? lp.to === 'flare_lp' : true)) tops.forEach(function (q, n) { var nx = tops[n + 1], c = at[q[0]].c, p = g.pt(q[0], [c, 5.86, 4]), xe = nx ? g.pt(nx[0], [at[nx[0]].c, 5.86, 4])[0] : g.pt('flare', [at.flare.c - 0.45, 0, -4.05])[0]; way(n ? ['lp_flare', q[1]] : nx ? [q[1], q[2]] : ['lp_flare', q[1]], [p, [p[0], yg], [xe, yg]].concat(nx ? [] : [[xe, g.y(7.4)]]), { nps: 3, service: 'lpgas' }); valve(q[3], p[0] + 1.0 * s, yg, true); });
  if (out === 'end') { V.push({ end: true, x: fx[0], y: fx[1] }); } for (k in X) if (X[k] === null) delete X[k]; return { ways: W, valves: V, x: X };
}
function tube(D, w, s) {
  var c = w.st === 'unknown' ? '#9aa3aa' : col(w.service), m = w.st === 'still' ? mix(c, '#ffffff', 0.62) : c, r = clamp(DOOR.kit.cad().pipeR(w.nps) * 2 * s, 3, 12), d = round(w.pts, r * 2.1), dark = w.st === 'still' ? '#9aa3aa' : mix(c, '#14191d', 0.55);
  D.push(['p', d, '', '#ffffff', r + 4], ['p', d, '', dark, r], ['p', d, '', m, Math.max(1, r - 1.6)]); if (r > 3.5) D.push(['p', d, '', mix(m, '#ffffff', 0.38), Math.max(0.8, r * 0.26)]);
  // where it flows: a small mark on the longest piece
  if (w.st !== 'flow') return; var best = 0, q = null, i; for (i = 1; i < w.pts.length; i++) { var a = w.pts[i - 1], b = w.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best) { best = l; q = [a, b, l]; } } if (best < 26) return;
  var u = [(q[1][0] - q[0][0]) / q[2], (q[1][1] - q[0][1]) / q[2]], n = [-u[1], u[0]], z = Math.max(4.5, r * 0.85), f = w.long === undefined ? 0.5 : w.long, x = q[0][0] + (q[1][0] - q[0][0]) * f, y = q[0][1] + (q[1][1] - q[0][1]) * f; D.push(['p', 'M' + r1(x + u[0] * z) + ' ' + r1(y + u[1] * z) + 'L' + r1(x - u[0] * z * 0.5 + n[0] * z * 0.8) + ' ' + r1(y - u[1] * z * 0.5 + n[1] * z * 0.8) + 'L' + r1(x - u[0] * z * 0.5 - n[0] * z * 0.8) + ' ' + r1(y - u[1] * z * 0.5 - n[1] * z * 0.8) + 'Z', '#ffffff', dark, 1]);
}
function control(D, v, view, s) {
  var x = v.x, y = v.y, k = clamp(s * 0.27, 4.5, 8), q; if (v.end) { D.push(['p', 'M' + r1(x + k * 1.5) + ' ' + y + 'L' + r1(x - k * 0.3) + ' ' + r1(y - k) + 'V' + r1(y + k) + 'Z', SOFT, SOFT, 1]); return; }
  q = view.valves[v.id]; var o = q && q.x > 0 ? '#ffffff' : q && (q.x === 0 || /shut|trip|fail|block|seat/.test(q.st)) ? '#363d43' : '#b9bec2'; D.push(['p', 'M' + r1(x) + ' ' + r1(y) + 'V' + r1(y - k * 1.5), '', INK, 1.1], ['p', 'M' + r1(x - k * 0.95) + ' ' + r1(y - k * 1.4) + 'a' + r1(k * 0.95) + ' ' + r1(k * 0.8) + ' 0 0 1 ' + r1(k * 1.9) + ' 0Z', '#e4e7e9', INK, 1.1], ['p', 'M' + r1(x - k * 1.35) + ' ' + r1(y - k * 0.8) + 'V' + r1(y + k * 0.8) + 'L' + r1(x + k * 1.35) + ' ' + r1(y - k * 0.8) + 'V' + r1(y + k * 0.8) + 'Z', o, INK, 1.1]);
}

// ═══ 4 The ways of the streams ══════════════════════════════════════════
// ways(view, g, X, get) → {p: [way], t: [way], h: [points of the hydrate line]}. A way = {service, pts: [{x, a: value that arrives, b: value that goes on, item, dot, side, text}]}; a = b but at a choke or valve.
// get(ref) → a reading in field units or null: that of now, or of an hour ago. now = the facts of the lines may be used as well
function ways(view, g, X, get, now) {
  var at = g.at, P = [], T = [], H = [], sep = !!at.separator, dest = view.dest, m = [], t = [], byp = view.valves.htr_byp && view.valves.htr_byp.st === 'open', x = g.x, out = leaves(view) ? 'end' : at.flare ? 'flare' : '';
  function lp(id) { return now ? lineP(view, id) : null; } function one(l, px, v, o) { var q = { x: px, a: v, b: v }; for (var k in (o || {})) q[k] = o[k]; l.push(q); } function step(l, px, a, b, o) { var q = { x: px, a: a, b: b, step: true }; for (var k in (o || {})) q[k] = o[k]; l.push(q); }
  // ── pressure of the well stream ──
  var pw = get('wh.p'), pe = get('esd.p'), sdv = view.valves.sdv101, shut = now && sdv && (sdv.x === 0 || sdv.st === 'shut');
  one(m, x('wellhead'), pw, { item: 'wellhead', dot: 1, ref: 'wh.p' }); if (pe !== null && pw !== null && (shut || Math.abs(pw - pe) > 0.02 * Math.max(pw, 50))) step(m, x('esd'), now && lp('wh_esd') !== null ? lp('wh_esd') : pw, pe, { item: 'esd', dot: 1, tag: 'SDV-101' }); else if (shut) step(m, x('esd'), null, null, { item: 'esd', wall: 1 }); else one(m, x('esd'), pe, { item: 'esd' });
  if (at.desander) step(m, x('desander'), get('ds.pin'), get('ds.pout'), { item: 'desander' });
  step(m, x('choke'), get('ck.pin'), get('ck.pout'), { item: 'choke', dot: 1, choke: 1, loss: get('ck.dp'), ref: 'ck.pout' });
  if (view.items.heaterChoke.draw === 'in' && get('ck2.pin') !== null) step(m, mid2(view) && at.heater ? x('heater') : at.heaterChoke ? x('heaterChoke') : null, get('ck2.pin'), get('ck2.pout'), { item: 'heaterChoke', dot: 1, choke: 1, loss: get('ck2.dp') });
  if (at.heater) one(m, g.edge('heater', true), get('htr.p'), { item: 'heater', dot: 1 });
  var svc = view.lines.wh_esd && view.lines.wh_esd.service === 'cushion' ? 'cushion' : 'well';
  if (sep) one(m, x('separator'), get('sep.p'), { item: 'separator', dot: 1, ref: 'sep.p' }); else if (dest === 'surge') { var t0 = at.surge ? 'surge' : at.surge2 ? 'surge2' : ''; if (t0) one(m, x(t0), get(t0 === 'surge' ? 't201.p' : 't202.p'), { item: t0, dot: 1 }); } else if (out) one(m, x(out), now ? get('byp.p0') : null, { item: out, dot: 1 });
  P.push({ service: svc, main: 1, pts: m });
  // ── temperature of the well stream ──
  one(t, x('wellhead'), get('wh.t'), { item: 'wellhead', dot: 1, ref: 'wh.t' }); one(t, x('esd'), now ? get('esd.t') : null, { item: 'esd' }); if (at.desander) one(t, x('desander'), now ? get('ds.t') : null, { item: 'desander' });
  step(t, x('choke'), now ? (at.desander && get('ds.t') !== null ? get('ds.t') : lineT(view, 'ck_adj')) : null, get('ck.t'), { item: 'choke', dot: 1, choke: 1, loss: now ? get('ck.jt') : null });
  if (at.heaterChoke && get('ck2.t') !== null && now) step(t, x('heaterChoke'), get('ck2.jt') === null ? null : get('ck2.t') + get('ck2.jt'), get('ck2.t'), { item: 'heaterChoke', dot: 1, choke: 1, loss: get('ck2.jt') });
  if (at.heater) { one(t, g.edge('heater', false), get('htr.tin'), { item: 'heater', dev: !byp }); if (mid2(view) && now && get('ck2.t') !== null && get('ck2.jt') !== null) step(t, x('heater'), get('ck2.t') + get('ck2.jt'), get('ck2.t'), { item: 'heaterChoke', dot: 1, choke: 1, loss: get('ck2.jt') }); one(t, g.edge('heater', true), get('htr.t'), { item: 'heater', dot: 1, ref: 'htr.t', warm: !byp && get('htr.tin') !== null && get('htr.t') !== null ? get('htr.t') - get('htr.tin') + (mid2(view) && now && get('ck2.jt') !== null ? get('ck2.jt') : 0) : null }); }
  if (sep) one(t, x('separator'), get('sep.t'), { item: 'separator', dot: 1, ref: 'sep.t' }); else if (dest === 'surge') { if (t0) one(t, x(t0), get(t0 === 'surge' ? 't201.t' : 't202.t'), { item: t0, dot: 1 }); } else if (out === 'flare') one(t, x('flare'), now ? get('flr.t') : null, { item: 'flare', dot: 1 });
  T.push({ service: svc, main: 1, pts: t });
  // ── gas ──
  if (sep) {
    var q = [], z = []; one(q, x('separator'), get('sep.p'), { from: 1 }); if (X.pcv101) step(q, X.pcv101, get('gl.p'), at.flare ? get('flr.p') : null, { tag: 'PCV-101' }); if (at.flare) one(q, x('flare'), get('flr.p'), { item: 'flare', dot: 1, ref: 'flr.p' }); P.push({ service: 'gas', pts: q });
    if (at.flare) { one(z, x('separator'), get('sep.t'), { from: 1 }); one(z, x('flare'), get('flr.t'), { item: 'flare', dot: 1 }); T.push({ service: 'gas', pts: z }); }
  }
  // ── liquids, one way for each tank ──
  var tanks = [['surge', 't201', 'lcv201', 'hdr_t201', 'surge_gauge'], ['surge2', 't202', 'lcv202', 'hdr_t202', 'surge2_gauge']].filter(function (k) { return at[k[0]]; }), open = at.gauge ? 0 : null;
  var told = {}; tanks.forEach(function (k) {
    var a = [], b = [], p = get(k[1] + '.p'), idle = view.items[k[0]].words.indexOf('STANDBY') >= 0; if (idle) { one(a, x(k[0]), p, { item: k[0], dot: 1 }); one(b, x(k[0]), get(k[1] + '.t'), { item: k[0], dot: 1 }); P.push({ service: 'liquids', pts: a }); T.push({ service: 'liquids', pts: b }); return; } if (sep) { one(a, x('separator'), get('sep.p'), { from: 1 }); step(a, X.lcv102, lp('sep_oil'), lp(k[3]) !== null ? p : null, { tag: 'LCV-101, LCV-102' }); one(b, x('separator'), get('sep.t'), { from: 1 }); }
    one(a, x(k[0]), p, { item: k[0], ref: k[1] + '.p', dot: sep || dest !== 'surge' || k[0] !== t0 ? 1 : 0, from: k[0] === t0 ? 1 : 0 }); one(b, x(k[0]), get(k[1] + '.t'), { item: k[0], ref: k[1] + '.t', dot: sep || dest !== 'surge' || k[0] !== t0 ? 1 : 0, from: k[0] === t0 ? 1 : 0 });
    if (at.gauge && p !== null) { step(a, X[k[2]], lp(k[4]), lp(k[4]) === null ? null : open, { tag: k[2].toUpperCase().replace('LCV', 'LCV-') }); one(a, x('gauge'), open, { item: 'gauge', dot: 1, text: 'open to air', from: told.p }); told.p = 1; }
    if (at.gauge) { one(b, x('gauge'), get('t301.t'), { item: 'gauge', dot: 1, from: told.t }); told.t = 1; } P.push({ service: 'liquids', pts: a }); T.push({ service: 'liquids', pts: b });
  });
  if (!tanks.length && sep && at.gauge) { var a1 = [], b1 = []; one(a1, x('separator'), get('sep.p'), { from: 1 }); step(a1, X.lcv102, lp('sep_oil'), open, { tag: 'LCV-101, LCV-102' }); one(a1, x('gauge'), open, { item: 'gauge', dot: 1, text: 'open to air' }); one(b1, x('separator'), get('sep.t'), { from: 1 }); one(b1, x('gauge'), get('t301.t'), { item: 'gauge', dot: 1 }); P.push({ service: 'liquids', pts: a1 }); T.push({ service: 'liquids', pts: b1 }); }
  // ── tank gas ──
  if (tanks.length && at.flare && view.lines.lp_flare && view.lines.lp_flare.to === 'flare_lp') { var k1 = tanks[0], v1 = k1[0] === 'surge' ? 'pcv201' : 'pcv203', c = []; if (X[v1]) { one(c, x(k1[0]), get(k1[1] + '.p'), { from: 1 }); step(c, X[v1], lp(k1[0] === 'surge' ? 'surge_vent' : 'surge2_vent'), get('lp.p'), { tag: v1.toUpperCase().replace('PCV', 'PCV-') }); one(c, x('flare'), get('lp.p'), { item: 'lp', dot: 1 }); P.push({ service: 'lpgas', pts: c }); } }
  // ── hydrates: the temperature under which they can form at the pressure of each place, from the engine alone. Behind the last place that has one it is held level: the pressure only falls, so it stands on the safe side ──
  if (now) { var h1 = get('ck.th'), h2 = get('htr.th'); one(H, x('wellhead'), get('wh.th')); if (get('wh.th') !== null && get('esd.th') !== null && Math.abs(get('wh.th') - get('esd.th')) > 2) step(H, x('esd'), get('wh.th'), get('esd.th')); step(H, x('choke'), get('esd.th'), h1); if (at.heaterChoke && get('ck2.th') !== null) step(H, x('heaterChoke'), h1, get('ck2.th')); if (at.heater && mid2(view) && get('ck2.th') !== null) step(H, x('heater'), h1, get('ck2.th')); if (at.heater) one(H, g.edge('heater', true), h2); var e2 = sep ? g.edge('separator', false) + 6 : dest === 'surge' ? (t0 ? x(t0) : null) : out ? x(out) : null, h3 = at.heater ? h2 : get('ck2.th') !== null ? get('ck2.th') : h1; if (e2) one(H, e2, h3); H = H.filter(function (q) { return q.a !== null && q.b !== null; }); if (H.length < 2 || H[0].x !== x('wellhead')) H = []; }
  return { p: P, t: T, h: H };
}
// Over one choke or valve the last reading stays level up to it; over two of them (or a choke and the heater) nothing is drawn, because nobody knows what stands between.
// joined(way) → {full: [[x, v]…] lists, dots: lists}: the pieces between two readings, and those where one between them is missing
function joined(w) {
  var A = [], out = { full: [], dots: [] }, i; w.pts.forEach(function (q) { if (!isNum(q.x)) return; if (q.wall && q.a === null) { A.push({ wall: 1 }); return; } if (q.step) { A.push({ x: q.x, v: q.a, step: 1 }, { x: q.x, v: q.b, step: 2 }); } else A.push({ x: q.x, v: q.a, dev: q.dev }); });
  function put(l, a, b) { if (a[0] === b[0] && a[1] === b[1]) return; var e = l[l.length - 1]; if (e && e[e.length - 1][0] === a[0] && e[e.length - 1][1] === a[1]) e.push(b); else l.push([a, b]); }
  var last = -1; for (i = 0; i < A.length; i++) {
    if (A[i].wall) { last = -1; continue; } if (!isNum(A[i].v)) continue; if (last >= 0) {
      if (last === i - 1) put(out.full, [A[last].x, A[last].v], [A[i].x, A[i].v]);
      else { var from = [A[last].x, A[last].v], s = null, k, to = [A[i].x, A[i].v], devices = 0; for (k = last; k <= i; k++) { if (A[k].step === 2 && k > last) devices++; if (A[k].dev && k < i) devices++; } if (devices > 1) { last = i; continue; } for (k = last + 1; k < i; k++) if (A[k].step) { s = A[k].x; break; } if (s === null && A[i].step === 2) s = A[i].x; if (s === null && A[last].step === 1) s = A[last].x; if (s === null) put(out.dots, from, to); else { put(out.dots, from, [s, from[1]]); put(out.dots, [s, from[1]], [s, to[1]]); put(out.dots, [s, to[1]], to); } }
    } last = i;
  } return out;
}
// pieces of the speed and gas share charts: one level piece for every calculated run and every tank line. share(run) → percent or null
function pieces(view, g, X, state) {
  var at = g.at, x = g.x, S = [], sep = !!at.separator, segs = (state && state.segs) || [], f = state ? state.fInst : 0, I = (state && state.inputs) || {};
  function gvf(id) { var q = null, i, l; for (i = 0; i < segs.length; i++) if (segs[i] && segs[i].id === id) q = segs[i]; l = isNum(I.Qo) && isNum(I.Qw) && f > 0 ? (I.Qo + I.Qw) * f * 5.614583 / 86400 : null; if (!q || l === null || !(q.vel > 0) || !(q.ID > 0) || (state.cushion && state.cushion.on)) return null; return clamp(1 - l / (q.vel * Math.PI / 4 * Math.pow(q.ID / 12, 2)), 0, 1) * 100; }
  function run(id, x0, x1, service, mixd) { var r = view.runs[id], on = r && isNum(r.vel); if (!r || !(x1 > x0)) return; S.push({ x0: x0, x1: x1, service: service, v: on ? r.vel : r.lines.every(function (l) { return view.lines[l].st === 'still'; }) ? 0 : null, limit: on ? r.limit : null, pct: on ? r.pct : null, st: r.status, g: !on ? null : mixd ? gvf(id) : service === 'gas' || service === 'lpgas' ? 100 : 0, name: id }); }
  var svc = view.lines.wh_esd && view.lines.wh_esd.service === 'cushion' ? 'cushion' : 'well', hr = at.heater ? g.edge('heater', true) : null, hl = at.heater ? g.edge('heater', false) : null, out = leaves(view) ? 'end' : at.flare ? 'flare' : '', tk = at.surge ? 'surge' : at.surge2 ? 'surge2' : '', sg = view.lines.sep_bypass && view.lines.sep_bypass.to === 'j_header';
  run('wh_esd', x('wellhead'), x('esd'), svc, true); run('esd_choke', x('esd'), x('choke'), svc, true); run('choke_heater', x('choke'), hl || (sep ? g.edge('separator', false) : x('choke') + 60), svc, true);
  if (sep) { if (hr) run('heater_sep', hr, x('separator'), svc, true); run('sep_flare', x('separator'), X.pcv101 || x(out || 'separator'), 'gas'); } else { var e = sg ? (tk ? x(tk) : null) : out ? x(out) : null; if (e) run('sep_flare', hr || x('choke') + 60, e, svc, true); }
  if (at.gauge && tk) run('surge_gauge', x(at.surge && at.surge2 && flows(view, ['surge_gauge']) !== 'flow' && flows(view, ['surge2_gauge']) === 'flow' ? 'surge2' : tk), x('gauge'), 'liquids');
  if (tk && at.flare && view.lines.lp_flare && view.lines.lp_flare.to === 'flare_lp') run('lp_flare', x(tk), x('flare'), 'lpgas');
  if (sep && tk) { var oi = view.lines.sep_oil, wa = view.lines.sep_water, u = [oi, wa].filter(function (l) { return l.st === 'flow' && isNum(l.vel); }).sort(function (a, b) { return b.vel - a.vel; })[0], still = oi.st === 'still' && wa.st === 'still'; S.push({ x0: x('separator'), x1: x(tk), service: 'liquids', v: u ? u.vel : still ? 0 : null, limit: null, pct: null, st: 'ok', g: u && !blowby(view) ? 0 : null, name: 'dump' }); }
  return S;
}
function blowby(view) { return view.items.separator.words.some(function (w) { return /GAS THROUGH/.test(w); }); }

// ═══ 5 Numbers that find a free place ═══════════════════════════════════
// place(list, lines, box): list [{x, y, w, h, on: may be left out, alt, w2: a shorter text for a narrow place}], the most important first → each gets X, Y (upper left corner) or ok: false. lines = pieces [x0, y0, x1, y1] of the curves that stay readable
function place(list, lines, box, taken) {
  var done = (taken || []).slice();
  function hits(a, l) { if (Math.max(l[0], l[2]) < a[0] - 2 || Math.min(l[0], l[2]) > a[2] + 2 || Math.max(l[1], l[3]) < a[1] - 1 || Math.min(l[1], l[3]) > a[3] + 1) return 0; var x0 = a[0] - 2, y0 = a[1] - 1, x1 = a[2] + 2, y1 = a[3] + 1, t0 = 0, t1 = 1, dx = l[2] - l[0], dy = l[3] - l[1], p = [-dx, dx, -dy, dy], q = [l[0] - x0, x1 - l[0], l[1] - y0, y1 - l[1]], i; for (i = 0; i < 4; i++) { if (Math.abs(p[i]) < 1e-9) { if (q[i] < 0) return 0; } else { var r = q[i] / p[i]; if (p[i] < 0) { if (r > t1) return 0; if (r > t0) t0 = r; } else { if (r < t0) return 0; if (r < t1) t1 = r; } } } return (t1 - t0) * Math.hypot(dx, dy); }
  list.forEach(function (q) { one(q); if (!q.ok && q.alt) { q.t = q.alt; q.w = q.w2; one(q); } }); return done;
  function one(q) {
    var best = null, C = q.tries || [[0, -1, 0], [0, 1, 1], [1, -1, 2], [-1, -1, 2], [-1, 1, 2], [1, 1, 2], [1, 0, 3], [-1, 0, 3]], near = q.gap || 7, more; for (more = 0; more < 3 && !(best && best.c <= more * 9); more++) C.forEach(function (c) { if (best && best.c <= c[2] + more * 9) return;
      var x = q.x + c[0] * (q.w / 2 + near) - q.w / 2, y = q.y + c[1] * (q.h / 2 + (c[0] && c[1] ? 2 : near) + more * q.h) - q.h / 2, a, cost = c[2] + more * 9; x = clamp(x, box.x0, Math.max(box.x0, box.x1 - q.w)); a = [x, y, x + q.w, y + q.h]; if (y < box.y0 - 1 || y + q.h > box.y1 + 1) return;
      done.forEach(function (d) { var ox = Math.min(a[2], d[2]) - Math.max(a[0], d[0]) + 5, oy = Math.min(a[3], d[3]) - Math.max(a[1], d[1]) + 1; if (ox > 0 && oy > 0) cost += 1000; }); (lines || []).forEach(function (l) { var z = hits(a, l); if (z > 0) cost += (l[4] || 1) * (6 + z * 0.35); }); if (!best || cost < best.c) best = { c: cost, x: x, y: y, a: a };
    });
    q.ok = !!best && best.c < (q.on ? 14 : 1000); if (q.ok) { q.X = best.x; q.Y = best.y; done.push(best.a); }
  }
}
function cut(P, on, off) { var d = '', left = on, pen = true, i; for (i = 1; i < P.length; i++) { var a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = 0; if (L < 0.01) continue; while (at < L - 1e-6) { var n = Math.min(left, L - at), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; if (pen) d += 'M' + r1(a[0] + u[0] * at) + ' ' + r1(a[1] + u[1] * at) + 'L' + r1(a[0] + u[0] * (at + n)) + ' ' + r1(a[1] + u[1] * (at + n)); at += n; left -= n; if (left < 1e-6) { pen = !pen; left = pen ? on : off; } } } return d; }
function poly(P) { return P.map(function (p, i) { return (i ? 'L' : 'M') + r1(p[0]) + ' ' + r1(p[1]); }).join(''); }

// ═══ 6 The sheet ════════════════════════════════════════════════════════
function nameOf(view, o, low) { return function (id) { var n = names3(view, o, id); return low && n[2] ? [n[0], '', n[4] || n[2], n[3], n[4]] : n; }; }
// an alarm of the item itself (its tag is the name already): what is wrong, in a word or two
function whatOf(W, a, id) { var i = (a && a.id) || ''; return W.indexOf('FAILED') >= 0 ? 'failed' : W.indexOf('LIMITED') >= 0 ? 'limits the rate' : /^SAND_/.test(i) ? 'sand' : i === 'CK1_SUBCRIT' ? 'below sonic' : id === 'separator' && W.indexOf('WATER OVER THE WEIR') >= 0 ? 'water over weir' : ''; }
function names3(view, o, id) {
  if (id === 'end') return [leaves(view).text, '', '', '']; var it = view.items[id], w = '', c = '', two = it.tag, W = it.words, sev = R().COLOURS.states; if (id === 'esd') two = view.valves.sdv101.st === 'unknown' ? 'not linked' : R().valveText(view.valves.sdv101, o.fmt).toLowerCase().split(',')[0]; if (id === 'choke') { var b = R().readText(view.reads['ck.bean'], o.fmt); two = isNum(view.reads['ck.bean'].v) ? b.replace('"', ' in') : it.tag; } if (id === 'heaterChoke' && isNum(view.reads['ck2.bean'].v)) two = R().readText(view.reads['ck2.bean'], o.fmt).replace('"', ' in');
  if (it.status !== 'ok' && it.status !== 'event') { var l = view.alarms.filter(function (q) { return q.item === id && q.st === it.status; }), a = l.filter(function (q) { return view.trips[q.tag] && view.trips[q.tag].cause; })[0] || l[0]; if (id === 'esd' && (view.valves.sdv101.cause || view.valves.sdv101.why)) a = { tag: view.valves.sdv101.cause || view.valves.sdv101.why }; w = sev[it.status].sign + ' ' + (a && a.tag && a.tag !== it.tag && a.tag.length < 12 && !/[<>]/.test(a.tag) ? a.tag : it.status === 'hyd' ? 'hydrates' : whatOf(W, a, id) || (it.status === 'alarm' ? 'alarm' : 'warning')); c = sev[it.status].light.line; }
  else if (W.indexOf('BYPASSED') >= 0) w = 'bypassed'; else if (W.indexOf('STANDBY') >= 0) w = 'standby'; else if (W.indexOf('PILOT') >= 0) w = 'pilot only'; else if (id === 'pump' && W[0]) w = W[0].toLowerCase(); else if (id === 'esd' && view.valves.sdv101.why) w = view.valves.sdv101.why; else if (view.src === 'live' && !it.linked) w = 'not linked'; if (w === two) w = ''; return [NAME[id], two, w, c || SOFT, id === 'esd' && w && two !== 'open' ? /^[⚠▲❄]/.test(w) ? w.charAt(0) + ' ' + two + ', ' + w.slice(2) : two + ', ' + w : ''];      // the fifth: state and cause of SDV-101 where there is one line only
}
// sheet(view, o) → {D: shapes under the picture, U: four lists of shapes over it (names, dots, white grounds, numbers: each of one kind, so the page keeps its elements), F: what stays at the left edge while the sheet is moved, B: legend, g, w, h, cols: [{id, x, y0, y1, …}], high}
// o: {w, h, on: {p, t, v, g}, row, past: get or null, measure, cx options (fmt, fmtParts, units), state, keep: px at the right end of the legend that are taken, report}
function sheet(view, o) {
  var n = CHARTS.filter(function (c) { return o.on[c[0]]; }), phone = o.w < 560, low = o.h < 420, big = o.report ? 17 : phone ? 13 : o.w < 900 || low ? 14 : 15, num = o.report ? 16 : phone ? 13 : low ? 13 : 14.5, small = o.report ? 13.5 : 12, nm = nameOf(view, o.cx, low), M = o.measure, legend = legendOf(view, o, n, M), LH = legend.h, line1 = !o.row && (low || phone) && n.length > 0, NH = line1 ? 2 : Math.round(big + 5 + small + 5 + (low ? 0 : small + 2)), TH = small + 15, SPACE = o.report ? 16 : low ? 6 : 10;
  var room = o.h - LH - 6, least = line1 ? 32 : low ? 36 : 44, wideM = Math.cos(EL * Math.PI / 180) * tallOf(view, o.row) + 6.9 * Math.sin(EL * Math.PI / 180), floor = o.row || !n.length ? 84 : phone ? Math.round(11 * wideM) + 8 : Math.max(84, Math.round(Math.min(42, (low ? 0.55 : 0.66) * (o.w - 85) / spanOf(view)) * wideM) + 8), high = clamp(room * (n.length > 2 ? 0.27 : n.length ? (low ? 0.33 : o.row ? 0.38 : 0.43) : 0.8), floor, n.length ? Math.max(330, floor) : 520), D = [], U = [], DOTS = [], GROUND = [], TEXT = [], F = [], left = o.report ? 74 : phone ? 48 : 58, right = o.report ? 40 : 30;
  if (o.high) high = o.high; var top = tallOf(view, o.row), g = planned(view, { w: o.w, top: top, report: o.report, high: Math.round(high), row: o.row, left: left + 22, right: right, measure: M, big: big, name: nm, line1: line1 });
  if (o.high) high = o.high; if (n.length) high = Math.min(high, Math.ceil((top * Math.cos(EL * Math.PI / 180) + (o.row ? 0 : 6.9 * Math.sin(EL * Math.PI / 180))) * g.s) + 14); if (Math.round(high) !== g.h - 10) g = planned(view, { w: o.w, top: top, report: o.report, high: Math.round(high), row: o.row, left: left + 22, right: right, measure: M, big: big, name: nm, line1: line1 });
  // true distances leave the right end free in a low window: then the control of the page covers no curve, and the strip of the legend need not be as high as it
  if (line1 && !phone && o.band && Math.max.apply(null, g.cols.map(function (q) { return q.x; })) + 70 < o.w - o.keep) { var o3 = {}, k3; for (k3 in o) o3[k3] = o[k3]; o3.band = 0; return sheet(view, o3); }
  var pip = piped(view, g), X = pip.x, y = g.h + 2, tier = 17, names = y + NH + (g.tiers - 1) * tier, ph = n.length ? Math.max(least, Math.floor((room - names - 4) / n.length) - TH - SPACE) : 0, high2 = names + 4 + n.length * (ph + TH + SPACE), W = g.w, colsOut = [];
  if (high2 > room + 1 && !o.high && high > floor + 6) { var o2 = {}, kk; for (kk in o) o2[kk] = o[kk]; o2.high = Math.max(floor, high - (high2 - room)); return sheet(view, o2); } if (!n.length) high2 = Math.max(high2, room);
  // ground, pipes, valves
  if (g.row) D.push(['p', 'M' + (left - 30) + ' ' + (g.ground + 1) + 'H' + r1(W - 12), '', '#8d949a', 1.6]); pip.ways.forEach(function (w) { tube(D, w, g.s); }); pip.valves.forEach(function (v) { control(D, v, view, g.s); });
  // names, and the guide line from every item down through the curves
  g.cols.forEach(function (q) {
    var ty = q.tier ? y + NH + (q.tier - 1) * tier : y, t = q.name, st = q.id !== 'end' && view.items[q.id].status, sel = o.sel === q.id; if (n.length) D.push(['p', 'M' + q.x + ' ' + r1(q.tier ? ty + tier : ty + NH - 2) + 'V' + r1(high2 - SPACE), '', sel ? '#9dbbe0' : GUIDE, sel ? 2 : 1]);
    if (q.tier) { var ow = M(oneLine(t), 12, 600), ox = r1(clamp(q.x, Math.min(ow / 2 + 6, W / 2), Math.max(W - ow / 2 - 6, W / 2))); U.push(['r', r1(ox - ow / 2 - 3), ty, r1(ow + 6), tier - 1, '#ffffff', '', 0], ['t', ox, ty + 12, oneLine(t), 12, 600, sel ? HYD : t[2] && t[3] !== SOFT ? t[3] : INK, 'middle']); colsOut.push({ id: q.id, x: q.x, y: ty - NH }); return; }
    U.push(['t', q.x, ty + big, t[0], big, 600, sel ? HYD : INK, 'middle']); if (t[1]) U.push(['t', q.x, ty + big + 4 + small, t[1], small, 400, SOFT, 'middle']); if (t[2]) U.push(['t', q.x, ty + big + 6 + small * 2, t[2], small - 0.5, 600, t[3], 'middle']); if (low && t[2]) U[U.length - 1][2] = ty + big + 4 + small; colsOut.push({ id: q.id, x: q.x, y: ty });
  });
  if (g.row && X.pcv101 && view.valves.pcv101 && g.at.separator) { var vt = R().valveText(view.valves.pcv101, o.cx.fmt).toLowerCase(), fe = view.reads['FE-101'], x9 = X.pcv101 - 10, y9 = X.yt - Math.max(9, g.s * 0.62) - 5, a1 = 'PCV-101' + (isNum(view.valves.pcv101.x) ? ' ' + vt : ''), b1 = isNum(fe.v) ? R().readText(fe, o.cx.fmt) + (fe.note ? ' (10 min average)' : '') : '', full = b1 ? a1 + ' · FE-101 ' + b1 : a1, end = g.at.flare ? g.edge('flare', false) - 0.4 * g.s : W - 10; if (y9 > small) { x9 = X.pcv101 + clamp(g.s * 0.27, 4.5, 8) * 1.6 + 4; var say = [full, full.replace('(10 min average)', '(10 min avg)'), full.replace('(10 min average)', 'avg'), a1, 'PCV-101'].filter(function (t) { return x9 + M(t, small, 400) < end - 10; })[0]; if (say) U.push(['t', x9, X.yt - 8, say, small, 400, SOFT, 'start']); } }
  // the charts
  var now = function (id) { return read(view, id); }, cur = ways(view, g, X, now, true), old = o.past ? ways(view, g, X, o.past, false) : null, sp = o.on.v || o.on.g ? pieces(view, g, X, o.state) : [], cy = names + 4, axis = [], hot = {};
  n.forEach(function (c) {
    var k = c[0], q = quantity(o.cx, c[2]), y0 = cy + TH, vals = [], S, L = [], K = [], box = { x0: left + 2, x1: W - 4, y0: y0 - 10, y1: y0 + ph + SPACE + (c === n[n.length - 1] ? 0 : 14) }, any = false, title = c[1] + (q.unit ? ', ' + q.unit : ''), side = k === 'p' ? 'logarithmic scale, 0 = air pressure' : k === 'v' ? 'limit: C ÷ √density, API RP 14E' : k === 'g' ? 'by volume, gas and liquid equally fast' : ''; cy += TH + ph + SPACE; hot[k] = { y0: y0, y1: y0 + ph, title: 10 + M(title, small + 1.5, 600) + (side && (!phone || k === 'p') ? 9 + M(side, small, 400) : 0) };
    if (k === 'p' || k === 't') { [cur, old].forEach(function (w) { if (w) w[k].forEach(function (z) { z.pts.forEach(function (p) { [p.a, p.b].forEach(function (v) { if (isNum(v)) { vals.push(v); any = true; } }); }); }); }); if (k === 't') cur.h.forEach(function (p) { vals.push(p.a, p.b); }); }
    else sp.forEach(function (z) { var v = k === 'v' ? z.v : z.g; if (isNum(v)) { vals.push(v); any = true; } }); if (k === 'v') { var fast = Math.max.apply(null, vals.concat([0])); sp.forEach(function (z) { z.show = isNum(z.limit) && z.limit <= Math.max(fast * 2.6, 20); if (z.show) vals.push(z.limit); }); }
    S = scale(k, q, vals, y0, ph); S.ticks.forEach(function (t) { var ty = S.y(t[0]); D.push(['p', 'M' + left + ' ' + r1(ty) + 'H' + r1(W - 12), '', GRID, 1]); if (any) axis.push(['t', left - 6, r1(ty + small * 0.36), t[1], small, 400, SOFT, 'end']); });
    axis.push(['r', 6, y0 - TH + 1, hot[k].title, TH - 10, '#ffffff', '', 0], ['t', 10, r1(y0 - 12), title, small + 1.5, 600, INK, 'start']); if (side && (!phone || k === 'p')) axis.push(['t', 10 + M(title, small + 1.5, 600) + 9, r1(y0 - 12), side, small, 400, SOFT, 'start']);
    if (!any) { U.push(['t', left + 14, r1(y0 + ph / 2 + 4), view.src === 'none' ? 'No data yet' : k === 'v' || k === 'g' ? 'No speed is calculated for this stream' : 'No reading is linked', small + 1, 400, SOFT, 'start']); return; }
    var bg = [], lab = [];
    function line(P, colr, w, dash) { var Q = P.map(function (p) { return [p[0], S.y(p[1])]; }); L.push(['p', dash ? cut(Q, dash[0], dash[1]) : poly(Q), '', colr, w]); for (var i = 1; i < Q.length; i++) K.push([Q[i - 1][0], Q[i - 1][1], Q[i][0], Q[i][1], colr === HYD ? 2 : w > 2 ? 1 : 0.6]); }
    if (k === 'p' || k === 't') {
      if (k === 't' && cur.h.length) { var hp = []; cur.h.forEach(function (p) { hp.push([p.x, p.a]); if (p.b !== p.a) hp.push([p.x, p.b]); }); line(hp, HYD, 1.8, [6, 4]); }
      function before() { old[k].forEach(function (w) { var j = joined(w); j.full.forEach(function (P) { line(P, '#66727a', 1.4, [5, 4]); }); j.dots.forEach(function (P) { line(P, '#66727a', 1.4, [1.6, 4]); }); w.pts.forEach(function (p) { if (!p.dot || p.from) return; var v = p.b; if (isNum(v) && isNum(p.x)) { bg.push(['p', circle(p.x, S.y(v), 2.6), '#ffffff', PAST, 1.4]); was[w.service + p.item] = q.text(v); } }); }); }
      var was = {}; 
      cur[k].slice().sort(function (a, b) { return THICK[b.service] - THICK[a.service] || (a.main ? 1 : -1); }).sort(function (a, b) { return (a.main || 0) - (b.main || 0); }).forEach(function (w) { var cc = CURVE[w.service], th = THICK[w.service], j = joined(w); j.dots.forEach(function (P) { line(P, cc, Math.max(1.6, th - 0.8), [1.8, 4.2]); }); j.full.forEach(function (P) { line(P, cc, th); }); }); if (old) before();
      cur[k].forEach(function (w) { var cc = CURVE[w.service]; w.pts.forEach(function (p) {
        if (!isNum(p.x) || p.from) return; var v = p.b, yy, t; if (p.dot && isNum(v)) { yy = S.y(v); bg.push(['p', circle(p.x, yy, 4), cc, '#ffffff', 1.6]); t = p.text || q.text(v); var stale = p.ref && view.reads[p.ref] && view.reads[p.ref].q === 'stale'; lab.push({ x: p.x, y: yy, t: p.item === 'lp' ? 'LP ' + t : t, t2: !p.text && was[w.service + p.item] ? '(' + was[w.service + p.item] + ')' : stale ? '(stale)' : '', s: p.item === 'lp' ? num - 1.5 : num, b: 600, c: INK, pr: p.item === 'lp' ? 1.5 : p.text ? 3 : 1, tries: p.item === 'lp' ? [[0, 1, 0], [-1, 1, 1], [-1, -1, 3]] : null }); }
        if (p.step && isNum(p.a) && isNum(p.b)) { var ya = S.y(p.a), yb = S.y(p.b); if (p.choke && isNum(p.loss) && q.to(p.loss) - q.to(0) >= 1) { var dq = quantity(o.cx, k === 'p' ? 'pressure' : 'tempDelta'), nn = p.item === 'choke' && view.items.heaterChoke.draw !== 'in' ? 'the choke' : view.items[p.item].tag; lab.push({ x: p.x, y: clamp((ya + yb) / 2, y0 + 8, y0 + ph - 8), t: (k === 't' ? '−' + dq.text(p.loss, 0) : q.text(p.loss)) + ' ' + dq.unit + (k === 'p' ? ' lost in ' : ' in ') + nn, alt: '−' + (k === 't' ? dq.text(p.loss, 0) : q.text(p.loss)) + ' ' + dq.unit, s: small + 0.5, b: 400, c: SOFT, on: true, pr: 5, tries: [[1, 0, 0], [-1, 0, 3]], gap: 10 }); } else if (p.tag && Math.abs(ya - yb) > 14) lab.push({ x: p.x, y: (ya + yb) / 2, t: p.tag, s: 11, b: 400, c: SOFT, on: true, pr: 7, tries: [[1, 0, 0]], gap: 5 }); }
        if (isNum(p.warm) && Math.abs(p.warm) >= 1) { var dt = quantity(o.cx, 'tempDelta'); lab.push({ x: g.x('heater'), y: mid2(view) && view.items.heaterChoke.draw === 'in' ? S.y(p.a) : (S.y(p.a) + S.y(p.a - p.warm)) / 2, t: (p.warm > 0 ? '+' : '−') + dt.text(Math.abs(p.warm), 0) + ' ' + dt.unit + ' in the heater', alt: (p.warm > 0 ? '+' : '−') + dt.text(Math.abs(p.warm), 0) + ' ' + dt.unit, s: small + 0.5, b: 400, c: SOFT, on: true, pr: 6, tries: [[0, -1, 0], [0, 1, 0]], gap: 9 }); }
      }); });
      if (k === 't' && cur.h.length) { var hq = cur.h, last = hq[hq.length - 1], st1 = hq.filter(function (p) { return p.step; }), xs = st1.length ? st1[st1.length - 1] : hq[0], ht = quantity(o.cx, 'temperature'), full1 = (phone ? 'hydrates below ' : 'hydrates can form below ') + ht.text(last.b, 0) + ' ' + ht.unit, w1 = M(full1, small + 0.5, 400); lab.push({ x: xs.x + 8 + w1 / 2, y: S.y(last.b), t: full1, alt: 'hydrates < ' + ht.text(last.b, 0) + ' ' + ht.unit, s: small + 0.5, b: 400, c: HYD, on: phone || low, pr: 1.2, tries: [[0, -1, 0], [0, 1, 0.5], [0.4, -1, 2], [0.4, 1, 2], [-0.4, -1, 2.5], [0.8, -1, 3], [0.8, 1, 3]], gap: 4 }); if (hq[0] !== xs && Math.abs(S.y(hq[0].a) - S.y(last.b)) > 6) lab.push({ x: (hq[0].x + st1[0].x) / 2, y: S.y(hq[0].a), t: 'below ' + ht.text(hq[0].a, 0) + ' ' + ht.unit, s: small + 0.5, b: 400, c: HYD, on: true, pr: 6, tries: [[0, -1, 0], [0, 1, 0.2]], gap: 4 }); }
    } else {
      var prev = {}, same = {}; sp.forEach(function (z) { var v = k === 'v' ? z.v : z.g; if (!isNum(v)) { delete prev[z.service]; return; } var cc = CURVE[z.service], b = prev[z.service]; if (b && Math.abs(b[0] - z.x0) < 1) line([[z.x0, b[1]], [z.x0, v]], cc, 1.4); if (z.service === 'gas' && prev.well && k === 'g') line([[z.x0, prev.well[1]], [z.x0, v]], cc, 1.4); line([[z.x0, v], [z.x1, v]], cc, z.service === 'well' ? 3 : 2.4); prev[z.service] = [z.x1, v];
        if (k === 'v' && z.show) line([[z.x0, z.limit], [z.x1, z.limit]], z.pct >= 100 ? ALARM : z.pct >= 80 ? WARN : PAST, 1.6, [4, 4]); var tv = q.text(v, k === 'g' ? (v > 99 && v < 100 ? 1 : 0) : undefined), pc = k === 'v' && isNum(z.pct) ? o.cx.fmt(z.pct, 'percent', 0) + ' of limit' : '', e = same[z.service]; if (k === 'v' && v === 0) return; if (e && e.x1 === z.x0 && e.tv === tv && e.pc === pc) { e.x1 = z.x1; e.l.forEach(function (l) { l.x = (e.x0 + e.x1) / 2; }); return; } e = same[z.service] = { x0: z.x0, x1: z.x1, tv: tv, pc: pc, l: [{ x: (z.x0 + z.x1) / 2, y: S.y(v), t: tv, s: num, b: 600, c: k !== 'v' ? INK : z.st === 'alarm' ? ALARM : z.st === 'warn' ? WARN : INK, pr: 1, gap: 5 }] }; lab.push(e.l[0]);
        if (pc) lab.push(e.l[1] = { x: (z.x0 + z.x1) / 2, y: S.y(z.show ? z.limit : v), t: pc, s: 11.5, b: 400, c: z.pct >= 100 ? ALARM : z.pct >= 80 ? WARN : SOFT, on: !(z.pct >= 80), pr: z.pct >= 80 ? 0.5 : 5, tries: z.pct >= 80 ? null : [[0, 1, 0], [0, -1, 1]], gap: z.show ? 3 : 6 }); });
    }
    lab.sort(function (a, b) { return a.pr - b.pr; }); lab.forEach(function (z) { z.w1 = M(z.t, z.s, z.b); z.w = z.w1 + (z.t2 ? 4 + M(z.t2, z.s - 2, 400) : 0); z.h = z.s * 1.12; if (z.alt) z.w2 = M(z.alt, z.s, z.b); }); place(lab, K, box, [[0, y0 + ph + SPACE + 2, 230, y0 + ph + SPACE + TH], [0, y0 - TH, hot[k].title + 4, y0 - 8]]);
    D = D.concat(L); DOTS = DOTS.concat(bg); lab.forEach(function (z) { if (!z.ok) return; GROUND.push(['r', z.X - 2, z.Y + 0.5, z.w + 4, z.h - 1, '#ffffff', '', 0]); TEXT.push(['t', r1(z.X), r1(z.Y + z.s * 0.94), z.t, z.s, z.b, z.c, 'start']); if (z.t2) TEXT.push(['t', r1(z.X + z.w1 + 4), r1(z.Y + z.s * 0.94), z.t2, z.s - 2, 400, '#5d676e', 'start']); });
  });
  F = axis; return { D: D, U: [U, DOTS, GROUND, TEXT], F: F, B: legend.D, LH: LH, g: g, X: X, w: W, h: Math.max(high2, room), high: high, left: left, cols: colsOut, names: y, below: names, hot: hot, end: high2 - SPACE, gone: legend.gone };
}
function circle(x, y, r) { return 'M' + r1(x - r) + ' ' + r1(y) + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0Z'; }
// what the lines mean, and what is out of the spread: only what stands on this sheet
function legendOf(view, o, n, M) {
  var s = o.report ? 14 : 12, L = [], D = [], x = 12, y = 0, lh = s + 7, tight = o.w < 560, free = o.keep > o.w * 0.45, w = o.w - 8 - (free ? 0 : o.keep || 0), dash = tight ? 15 : 24, sep = has(view, 'separator'), tanks = has(view, 'surge') || has(view, 'surge2'), out = ['heater', 'separator', 'surge', 'gauge', 'pump', 'flare'].filter(function (id) { return view.items[id].draw === 'out'; }).map(function (id) { return view.items[id].tag; });
  if (n.length) { L.push([CURVE.well, view.lines.wh_esd.service === 'cushion' ? 'cushion liquid' : sep ? (tight ? 'all' : 'gas, oil and water together') : 'well stream', 3]); if (L[0][1] === 'cushion liquid') L[0][0] = CURVE.cushion; if (sep) L.push([CURVE.gas, 'gas', 2.6]); if (tanks || (sep && has(view, 'gauge'))) L.push([CURVE.liquids, tight ? 'liquids' : 'oil and water', 2.6]); if (tanks && has(view, 'flare') && view.lines.lp_flare && view.lines.lp_flare.to === 'flare_lp' && view.src !== 'live' && (o.on.p || o.on.v || o.on.g)) L.push([CURVE.lpgas, 'tank gas', 2]); if (o.past && (o.on.p || o.on.t)) L.push(['#66727a', tight ? '(1 h ago)' : '1 h ago, numbers in brackets', 1.5, [5, 4]]); if ((tight || o.h < 420) && o.on.t && read(view, 'wh.th') !== null) L.push([HYD, 'hydrates', 1.8, [5, 3]]); if (view.src === 'live' && (o.on.p || o.on.t)) L.push([SOFT, tight ? 'no reading' : 'no reading between', 1.8, [1.8, 4.2]]); if (o.on.v) L.push([PAST, 'speed limit', 1.6, [4, 4]]); }
  if (out.length) L.push([null, 'Not in the spread: ' + out.join(', ')]);
  L.forEach(function (q) { var tw = M(q[1], s, 400) + (q[0] ? dash + 6 : 0); if (x > 12 && x + tw > w) { x = 12; y += lh; } if (q[0]) D.push(['p', q[3] ? cut([[x, y + lh / 2], [x + dash, y + lh / 2]], q[3][0], q[3][1]) : 'M' + r1(x) + ' ' + r1(y + lh / 2) + 'h' + dash, '', q[0], q[2]]); D.push(['t', r1(x + (q[0] ? dash + 6 : 0)), r1(y + lh / 2 + s * 0.36), q[1], s, 400, SOFT, 'start']); x += tw + (tight ? 11 : 18); }); return { D: D, h: L.length ? Math.max(o.report ? 30 : 26, y + lh + 6, (o.band || 0) + (free ? y + lh + 2 : 0)) : Math.max(8, o.band || 0) };
}

// ═══ 7 The view ═════════════════════════════════════════════════════════
// what the list under the pointer says of an item: references of WTS_simRig
var SAYS = { wellhead: ['wh.p', 'wh.t', 'wh.th'], esd: ['v:sdv101', 'esd.p', 'esd.t', 'esd.th'], desander: ['ds.pin', 'ds.pout', 'ds.dp', 'ds.t', 'lvl.ds101'], choke: ['ck.bean', 'ck.pin', 'ck.pout', 'ck.dp', 'ck.t', 'ck.jt', 'ck.th'], heaterChoke: ['ck2.bean', 'ck2.pin', 'ck2.pout', 'ck2.dp', 'ck2.t', 'ck2.jt', 'ck2.th'],
  heater: ['htr.tin', 'htr.t', 'htr.p', 'htr.th', 'htr.duty'], separator: ['sep.p', 'sep.t', 'gl.p', 'v:pcv101', 'FE-101', 'FT-102', 'FT-101'], surge: ['t201.p', 't201.t', 'lvl.t201a', 'lvl.t201b', 'v:lcv201', 't201.xfer'], surge2: ['t202.p', 't202.t', 'lvl.t202a', 'lvl.t202b', 'v:lcv202', 't202.xfer'], gauge: ['t301.t', 't301a.vol', 't301b.vol'], pump: ['v:p201', 'p201.q'], flare: ['flr.p', 'flr.t', 'flr.hp', 'flr.lp', 'lp.p'] };
var OLD = ['wh.p', 'wh.t', 'esd.p', 'ds.pin', 'ds.pout', 'ck.pin', 'ck.pout', 'ck.t', 'ck2.pin', 'ck2.pout', 'htr.tin', 'htr.t', 'htr.p', 'sep.p', 'sep.t', 'gl.p', 'flr.p', 'flr.t', 't201.p', 't201.t', 't202.p', 't202.t', 'lp.p'], HOUR = 3600, SLACK = 90;
// hourAgo(o) → {ok, why, get(ref)}: the readings of one hour ago as the host keeps them, each within 90 s of that moment; nothing is guessed
function hourAgo(o) {
  var K = DOOR.kit, v = {}, any = false, old = 0; OLD.forEach(function (ref) { var P = K.past(o, ref, HOUR + SLACK), best = null; if (!P) return; if (-P[0].t > old) old = -P[0].t; P.forEach(function (p) { var d = Math.abs(p.t + HOUR); if (d <= SLACK && (!best || d < Math.abs(best.t + HOUR))) best = p; }); if (best && isNum(best.v)) { v[ref] = best.v; any = true; } });
  return { ok: any, why: any ? '' : old >= 60 ? 'Only the last ' + Math.floor(old / 60) + ' min are kept so far' : 'Nothing is kept of one hour ago yet', get: function (ref) { return isNum(v[ref]) ? v[ref] : null; } };
}
function mk(doc, tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function mount(el, o) {
  var K = DOOR.kit, ago = { ok: false, why: 'Nothing is kept of one hour ago yet' }, live = !!(o.getLive && o.getLive());
  function why(k) { return live && (k === 'v' || k === 'g') ? 'Modbus data has no line speeds' : ''; }
  return K.mount(el, o, { id: 'train', name: 'Process train',
    groups: [{ key: 'row', label: 'Order', values: [['row', 'In one row', 'Every item side by side in the order of flow'], ['real', 'As it stands', 'The front of the spread with its real distances and pipes']], def: 'row' },
      { key: 'show', label: 'Curves', multi: true, values: CHARTS.map(function (c) { return [c[0], c[1]]; }), def: ['p', 't'], why: why },
      { key: 'when', label: 'Time', values: [['now', 'Now'], ['ago', 'Now and 1 h ago', 'The readings of one hour ago as grey dashes']], def: 'now', why: function (v) { return v === 'ago' && !ago.ok ? ago.why : ''; } }],
    say: function (view) { return view.page.clock || (view.src === 'live' ? 'Modbus data' : ''); }, change: function (k, v, cx) { if (cx.own) cx.own.again(); }, own: function (cx) { return build(cx); } });

  function build(cx) {
    var L = K.cad(), doc = el.ownerDocument, NS = L.NS, S = { w: 0, h: 0 }, pan = mk(doc, 'div', 'trn-pan'), inner = mk(doc, 'div', 'trn-in'), axis = mk(doc, 'div', 'trn-axis'), under = svg(inner, 'trn-under'), over = svg(inner, 'trn-over'), left = svg(axis, ''), base = svg(null, 'trn-base'), tip = mk(doc, 'div', 'trn-tip'), pic = null, picSig = '', picAt = -1e9, state = null, last = null, dirty = true, sel = null, hover = null, keep = [], hits = {}, calm = o.reducedMotion, tAgo = -1e9, tPaint = -1e9, tItems = -1e9, itemsOf = null, late = false, back = arrow('‹', 'Back along the line', -1), fwd = arrow('›', 'Further along the line', 1);
    function svg(host, cls) { var s = doc.createElementNS(NS, 'svg'), g = doc.createElementNS(NS, 'g'); s.setAttribute('class', cls); s.appendChild(g); s.g = g; if (host) host.appendChild(s); return s; }
    function arrow(t, name, d) { var b = mk(doc, 'button', 'trn-go', t); b.type = 'button'; b.setAttribute('aria-label', name); b.style[d < 0 ? 'left' : 'right'] = '6px'; b.style.display = 'none'; b.addEventListener('click', function () { slide(pan.scrollLeft + d * S.w * 0.75); }); return b; }
    function slide(x) { hide(); if (!calm && pan.scrollTo) { try { pan.scrollTo({ left: x, behavior: 'smooth' }); return; } catch (e) {} } pan.scrollLeft = x; }
    var ups = [0, 1, 2, 3].map(function () { return over.g.appendChild(doc.createElementNS(NS, 'g')); }), keys = doc.createElementNS(NS, 'g'); over.appendChild(keys); inner.insertBefore(axis, inner.firstChild); pan.appendChild(inner); [pan, base, back, fwd, tip].forEach(function (e) { cx.F.stage.appendChild(e); });
    over.setAttribute('role', 'group'); over.setAttribute('aria-label', 'Items in the order of flow with their readings'); under.setAttribute('aria-hidden', 'true'); left.setAttribute('aria-hidden', 'true'); tip.setAttribute('aria-hidden', 'true');

    function on() { var r = {}; CHARTS.forEach(function (c) { r[c[0]] = !!cx.val.show[c[0]] && !why(c[0]); }); return r; }
    function opts(w, h, v, more) { var q = { w: w, h: h, on: on(), row: cx.val.row !== 'real', past: cx.val.when === 'ago' && ago.ok ? ago.get : null, measure: cx.F.measure, cx: o, state: v.src === 'sim' ? state : null, sel: sel }; for (var k in (more || {})) q[k] = more[k]; return q; }
    // what the page lays over the lower right corner (its control "which view"): px from the right that the legend leaves free, and how high the strip with the legend has to be so that no curve lies under it
    function corner() { var l = keep.filter(function (b) { return b.y > S.h * 0.5 && b.x + b.w > S.w * 0.5; }); return l.length ? { keep: S.w - Math.min.apply(null, l.map(function (b) { return b.x; })) + 8, band: S.h - Math.min.apply(null, l.map(function (b) { return b.y; })) - (S.w > 700 ? 8 : -2) } : { keep: 0, band: 0 }; }
    function size(e, w, h) { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (e._w !== w) e.setAttribute('width', e._w = w); if (e._h !== h) e.setAttribute('height', e._h = h); }
    function px(e, k, v) { v += 'px'; if (e['_' + k] !== v) e.style[k] = e['_' + k] = v; }
    function paint(t, first) {
      var v = cx.view(); if (!v || S.w < 2 || S.h < 2) return; dirty = late = false; tPaint = t; var s = last = sheet(v, opts(S.w, S.h, v, corner()));
      L.svgPaint(under.g, s.D); s.U.forEach(function (l, i) { L.svgPaint(ups[i], l); }); var wide = s.w > S.w + 1, F = wide ? [['r', 0, s.below + 2, s.left - 3, s.h - s.below - 2, '#ffffff', '', 0]] : []; if (wide) CHARTS.forEach(function (c) { var q = s.hot[c[0]]; if (q) F.push(['r', 0, q.y0 - 22, q.title + 6, 20, '#ffffff', '', 0]); }); L.svgPaint(left.g, F.concat(s.F)); L.svgPaint(base.g, [['r', 0, 0, S.w, s.LH, '#ffffff', '', 0]].concat(s.B));
      size(under, s.w, s.h); size(over, s.w, s.h); size(left, S.w, s.h); size(base, S.w, s.LH); px(inner, 'width', s.w); px(inner, 'height', s.h); px(pan, 'height', Math.max(1, S.h - s.LH)); px(axis, 'width', Math.min(S.w, s.w)); px(axis, 'height', s.h);
      var cls = 'trn-pan' + (wide ? ' is-wide' : '') + (s.h > S.h - s.LH + 1 ? ' is-tall' : ''); if (pan.className !== cls) { pan.className = cls; if (/is-tall/.test(cls)) { pan.setAttribute('tabindex', '0'); pan.setAttribute('role', 'region'); pan.setAttribute('aria-label', 'Picture and curves, moves up and down'); } else ['tabindex', 'role', 'aria-label'].forEach(function (k) { pan.removeAttribute(k); }); } marks(); if (t - tItems > 1000 || itemsOf !== s.g || first) { tItems = t; itemsOf = s.g; items(v, s); } look(v, s, t); if (hover) show(hover, null);
    }
    // the picture of the items: at once when the spread, its size or a state has changed, a flame or a flowing pipe within 3 s, levels and needles within 8 s
    function look(v, s, t) {
      var g = s.g, sig = [v.key, JSON.stringify(v.sizes), g.row, g.w, g.h, Math.round(g.s * 100), g.cols.map(function (q) { return Math.round(q.x); }).join(), v.valves.sdv101.st, Object.keys(v.items).map(function (k) { return v.items[k].status.charAt(0); }).join('')].join('|'), way = v.flames.hpTip + v.flames.lpTip + (g.row ? '' : Object.keys(v.lines).map(function (k) { return v.lines[k].st.charAt(0); }).join(''));
      if (sig === picSig && t - picAt < (!v.page.running && v.src !== 'live' ? 700 : way !== look.way ? 3000 : 8000)) return; var data = way + JSON.stringify([v.levels, v.flames, v.reads['wh.p'], v.reads['sep.p'], v.reads['ck.pin'], v.reads['ck.pout'], v.reads['t201.p']].map(function (q) { return q; })); if (sig === picSig && data === look.data) return;
      if (g.row !== look.row || sig !== picSig || data !== look.data) { picSig = sig; look.data = data; look.way = way; look.row = g.row; picAt = t; var c = picture(v, g, clamp(G.devicePixelRatio || 1, 1.5, 2), doc); c.className = 'trn-pic'; c.setAttribute('aria-hidden', 'true'); c.style.width = g.w + 'px'; c.style.height = g.h + 'px'; if (pic) inner.replaceChild(c, pic); else inner.insertBefore(c, over); pic = c; }
    }
    // one field for every item, for the pointer, the keyboard and screen readers. Without onPick (Mini WellOS) it only tells
    function items(v, s) {
      var seen = {}; s.cols.forEach(function (q) {
        if (q.id === 'end') return; seen[q.id] = 1; var e = hits[q.id], a = s.g.edge(q.id, false), b = s.g.edge(q.id, true), it = v.items[q.id]; if (!e) { e = hits[q.id] = doc.createElementNS(NS, 'rect'); e.setAttribute('data-wsv', q.id); e.setAttribute('tabindex', '0'); e.setAttribute('role', o.onPick ? 'button' : 'img'); e.setAttribute('fill', '#ffffff'); e.setAttribute('fill-opacity', '0'); if (o.onPick) e.setAttribute('class', 'can'); keys.appendChild(e); }
        a = Math.min(a, q.x - 22); b = Math.max(b, q.x + 22); var at = { x: r1(a), y: 2, width: r1(b - a), height: r1(q.y + 40), 'aria-label': (NAME[q.id] === it.tag ? '' : NAME[q.id] + ', ') + R().say(v, q.id, o.fmt) + told(v, q.id) }, k; for (k in at) if (e['_' + k] !== at[k]) { e['_' + k] = at[k]; e.setAttribute(k, at[k]); }
        if (it.draw !== 'in') return;
      }); Object.keys(hits).forEach(function (id) { if (!seen[id]) { if (hits[id].parentNode) hits[id].parentNode.removeChild(hits[id]); delete hits[id]; } });
    }
    function told(v, id) { var done = R().TABLE.items[id].main; return rowsOf(v, id).filter(function (r) { return done.indexOf(r.ref) < 0 && r.kind === 'read' && isNum(r.v); }).map(function (r) { return ', ' + r.label.charAt(0).toLowerCase() + r.label.slice(1) + ' ' + R().readText(r, o.fmt); }).join(''); }
    function rowsOf(v, id) { var l = R().rows(v, id), want = SAYS[id] || []; return want.map(function (ref) { return l.filter(function (r) { return r.ref === ref; })[0] || (id === 'flare' && ref === 'lp.p' && v.reads['lp.p'] ? { ref: ref, kind: 'read', label: 'Tank gas line', v: v.reads['lp.p'].v, cat: 'pressureG', note: '', q: v.reads['lp.p'].q } : null); }).filter(Boolean); }
    function show(id, at) {
      var v = cx.view(), s = last, q = s && s.cols.filter(function (c) { return c.id === id; })[0]; if (!v || !q || id === 'end') { hide(); return; } hover = id; var past = cx.val.when === 'ago' && ago.ok; tip.textContent = ''; tip.appendChild(mk(doc, 'b', '', NAME[id] + (v.items[id].tag !== NAME[id] ? ', ' + v.items[id].tag : '')));
      var t = mk(doc, 'table'); if (past) { var h = mk(doc, 'tr'); ['', 'now', '1 h ago'].forEach(function (x) { h.appendChild(mk(doc, 'th', '', x)); }); t.appendChild(h); }
      rowsOf(v, id).forEach(function (r) { var tr = mk(doc, 'tr'), txt = R().rowText(r, o.fmt); tr.appendChild(mk(doc, 'td', '', r.label)); tr.appendChild(mk(doc, 'td', '', r.kind === 'valve' ? txt.toLowerCase() : txt)); if (past) tr.appendChild(mk(doc, 'td', '', r.kind === 'read' && ago.get(r.ref) !== null ? o.fmt(ago.get(r.ref), r.cat) : '')); t.appendChild(tr); }); tip.appendChild(t);
      tip.style.display = 'block'; var w = tip.offsetWidth || 220, hh = tip.offsetHeight || 120, x = q.x - pan.scrollLeft, m = s.names - pan.scrollTop, y = m + 6; if (at) { x = at.x; y = at.y + 16; if (y + hh > S.h - 4) y = Math.max(4, at.y - hh - 14); } x = x + 18 + w > S.w - 4 ? Math.max(4, x - w - 14) : x + 18; tip.style.left = Math.round(x) + 'px'; tip.style.top = Math.round(clamp(y, 4, Math.max(4, S.h - hh - 4))) + 'px';
    }
    function hide() { hover = null; tip.style.display = 'none'; }
    function nearest(e) { var r = cx.F.stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, X = x + pan.scrollLeft, b = null; if (!last || y > S.h - last.LH) return null; last.cols.forEach(function (q) { var d = Math.max(0, X < last.g.edge(q.id, false) && y + pan.scrollTop < last.names ? last.g.edge(q.id, false) - X : y + pan.scrollTop < last.names && X > last.g.edge(q.id, true) ? X - last.g.edge(q.id, true) : y + pan.scrollTop < last.names ? 0 : Math.abs(X - q.x)); if (!b || d < b.d) b = { id: q.id, d: d }; }); return b && b.d < 60 ? { id: b.id, x: x, y: y } : null; }
    function pick(id) { if (!id || id === 'end') return; if (o.onPick) { hide(); o.onPick(id); return; } if (sel === id) { sel = null; hide(); } else { sel = id; } dirty = true; }
    pan.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; var n = nearest(e); if (n) show(n.id, n); else hide(); }); pan.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') hide(); });
    pan.addEventListener('click', function (e) { var id = e.target.getAttribute && e.target.getAttribute('data-wsv'), n = id ? { id: id } : nearest(e); if (!n) { hide(); return; } if (!o.onPick && sel !== n.id) show(n.id, null); pick(n.id); });
    pan.addEventListener('scroll', function () { marks(); if (hover) hide(); }); over.addEventListener('focusin', function (e) { var id = e.target.getAttribute('data-wsv'); if (id) { reach(id); show(id, null); } }); over.addEventListener('focusout', hide);
    over.addEventListener('keydown', function (e) { var id = e.target.getAttribute('data-wsv'), l = last ? last.cols.filter(function (q) { return q.id !== 'end'; }).map(function (q) { return q.id; }) : [], i = l.indexOf(id), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (i < 0) return; if (d) { e.preventDefault(); e.stopPropagation(); i = clamp(i + d, 0, l.length - 1); hits[l[i]].focus(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(id); } else if (e.key === 'Escape' && hover) { e.stopPropagation(); hide(); } });
    function reach(id) { var q = last && last.cols.filter(function (c) { return c.id === id; })[0]; if (!q || last.w <= S.w + 1) return !!q; var a = Math.min(last.g.edge(id, false), q.x - 40) - last.left - 10, b = Math.max(last.g.edge(id, true), q.x + 40) + 16; if (pan.scrollLeft > a) pan.scrollLeft = Math.max(0, a); else if (pan.scrollLeft + S.w < b) pan.scrollLeft = b - S.w; marks(); return true; }
    function marks() { var w = last ? last.w - S.w : 0; back.style.display = w > 1 && pan.scrollLeft > 4 ? '' : 'none'; fwd.style.display = w > 1 && pan.scrollLeft < w - 4 ? '' : 'none'; }
    return {
      caps: { zoom: false }, again: function () { dirty = true; tAgo = -1e9; }, size: function (s) { S = s; dirty = true; hide(); if (last && s.w > 1) paint(now()); }, peek: function () { return last; },
      frame: function (view, seconds, d, st, l) {
        state = st || null; var t = now(); if (!!l !== live) { live = !!l; cx.F.show(); dirty = true; } if ((d || dirty) && t - tAgo > 2000) { tAgo = t; var a = hourAgo(o), was = ago; ago = a; if (a.ok !== was.ok || a.why !== was.why) { cx.F.show(); dirty = true; } }
        // numbers alone at most four times a second; what changes the drawing at once
        if (dirty || (d && (d.first || d.key || d.sizes || d.items.length || d.valves.length))) paint(t, dirty); else if (d || late) { if (t - tPaint >= 240) paint(t); else late = true; }
      },
      refreshUnits: function () { dirty = true; }, setInsets: function (i) { var k = (i && i.keep) || []; if (JSON.stringify(k) !== JSON.stringify(keep)) { keep = k; dirty = true; } }, setReducedMotion: function (q) { calm = !!q; },
      select: function (id) { if (id !== sel) { sel = id || null; dirty = true; if (id) reach(id); } }, focus: function (id) { return reach(id); }, fit: function () { slide(0); return true; },
      report: function (x, b, v) { var l = o.getLive && o.getLive(); state = l ? null : o.getState(); ago = hourAgo(o); var s = sheet(v, opts(b.w, b.h, v, { report: true, keep: 0, sel: null })), c = picture(v, s.g, 1.5, doc); L.inkPaint(x, s.D); x.drawImage(c, 0, 0, s.g.w, s.g.h); s.U.forEach(function (l) { L.inkPaint(x, l); }); L.inkPaint(x, s.F); L.inkPaint(x, s.B, 0, b.h - s.LH); },
      dispose: function () { [pan, base, back, fwd, tip].forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); pic = null; last = null; }
    };
  }
}
function now() { return G.performance && typeof G.performance.now === 'function' ? G.performance.now() : Date.now(); }
DOOR.register({ id: 'train', kind: '2d', label: 'Process train', ready: true, needs: [],
  desc: 'Every item in one row, with pressure and temperature under it from the well to the flare',
  icon: '<path d="M5 19h62" stroke="#8b959d"/><path d="M7 19v-7h3v7zM17 19v-5h6v5zM29 19v-6h11v6zM46 19V9h7v10zM60 19V4h3v15z" fill="#d3d8db" stroke="#20262b"/><path d="M5 26h14v10h20l6 3h8" fill="none" stroke="#8a3f74" stroke-width="2"/><path d="M39 36h20l4 4" fill="none" stroke="#cf9f2f" stroke-width="2"/><path d="M5 42h62" stroke="#c9ced2"/>',
  css: '.wsv .trn-pan{position:absolute;left:0;top:0;right:0;overflow:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;scrollbar-width:none}.wsv .trn-pan.is-wide{overflow-x:auto}.wsv .trn-pan.is-tall{overflow-y:auto}.wsv .trn-pan::-webkit-scrollbar{display:none}@media (hover:hover){.wsv .trn-pan.is-tall{scrollbar-width:thin}.wsv .trn-pan.is-tall::-webkit-scrollbar{display:block;width:8px;height:0}.wsv .trn-pan.is-tall::-webkit-scrollbar-thumb{background:#aeb6bc;border-radius:4px}}.wsv .trn-in{position:relative}.wsv .trn-in>svg,.wsv .trn-pic{position:absolute;left:0;top:0}.wsv .trn-axis{position:sticky;left:0;z-index:3;pointer-events:none}.wsv .trn-base{position:absolute;left:0;bottom:0;pointer-events:none}' +
    '.wsv .trn-in text,.wsv .trn-base text{font-family:inherit}.wsv .trn-under,.wsv .trn-pic{pointer-events:none}.wsv .trn-over .can{cursor:pointer}.wsv .trn-over [data-wsv]:focus-visible{outline:none;stroke:#1b5fa6;stroke-width:2}.wsv .trn-go{appearance:none;-webkit-appearance:none;position:absolute;top:6px;z-index:4;width:40px;height:40px;min-height:0;margin:0;padding:0 0 3px;border:1px solid #8c959c;border-radius:20px;background:#fff;color:#14191d;font-size:26px;font-weight:400;line-height:1;font-family:inherit;box-shadow:0 2px 8px rgba(20,25,29,.18);cursor:pointer}' +
    '.wsv .trn-tip{position:absolute;display:none;z-index:5;max-width:340px;padding:7px 10px 6px;background:#fff;border:1px solid #6d767d;box-shadow:0 4px 14px rgba(20,25,29,.22);pointer-events:none;color:#14191d;font-size:12.5px;line-height:1.35}.wsv .trn-tip b{display:block;font-size:13px;margin-bottom:2px}.wsv .trn-tip table{border-collapse:collapse;width:auto;margin:0}.wsv .trn-tip :is(td,th){padding:1px 0 1px 14px;border:0;background:none;text-align:right;white-space:nowrap;font-size:12.5px;color:#14191d;text-transform:none;letter-spacing:0;font-weight:600}.wsv .trn-tip :is(td,th):first-child{padding-left:0;text-align:left;font-weight:400;color:#3c444b}.wsv .trn-tip th{font-weight:400;color:#3c444b}',
  mount: mount, lib: { quantity: quantity, scale: scale, plan: plan, pipes: pipes, ways: ways, joined: joined, pieces: pieces, place: place, sheet: sheet, hourAgo: hourAgo } });
})();

// === SELF-TEST ===
(function () {
  var V = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView, d = V.def ? V.def('train') : V._q.filter(function (q) { return q.id === 'train'; })[0], bad = [];
  function ok(c, t) { if (!c) bad.push(t); }
  ok(d && d.kind === '2d' && d.desc && d.icon && d.ready, 'registered');
  if (d) {
    var j = d.lib.joined({ pts: [{ x: 0, a: 9, b: 9 }, { x: 5, step: true, a: null, b: 2 }, { x: 8, a: 2, b: 2 }] }); ok(j.dots.length && j.dots[0].length === 3 && j.dots[0][1][1] === 9 && j.full.length === 1, 'a missing reading before a choke is dotted and level');
    var one = { units: { conv: function (v) { return { value: v, unit: 'psig' }; } }, fmtParts: function (v, c, n) { return { v: v.toFixed(n || 0), u: '' }; } }, s = d.lib.scale('p', d.lib.quantity(one, 'pressureG'), [3000, 5], 0, 100); ok(s.y(0) === 100 && s.y(3000) > 0 && s.y(3000) < 5 && s.y(5) < 96, '3,000 and 5 psi on one scale');
    var P = [{ x: 50, y: 50, w: 20, h: 10 }, { x: 50, y: 50, w: 20, h: 10 }]; d.lib.place(P, [], { x0: 0, x1: 100, y0: 0, y1: 100 }); ok(P[0].ok && P[1].ok && Math.abs(P[0].Y - P[1].Y) >= 10, 'two numbers never lie on each other');
  }
  if (bad.length) console.error('[49-calc-simview-train] self-test FAILED: ' + bad.join('; ')); else console.log('[49-calc-simview-train] self-test passed');
})();
