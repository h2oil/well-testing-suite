/* ═══════════════════════════════════════
 * 49-calc-simview-inside.js — See inside: picture 'inside' behind the 3D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * The spread from the choke to the gauge tank cut open: vessels with oil, water and gas, the weir and the oil bucket, the heater bath with its coil, pipes of glass with what runs in
 * them, and a panel with the choke cut through its bean, V-101 from bottom to top and what the colours mean (or the speeds, or where the sand goes).
 * A look of the CAD model (docs/VIEWS-PLAN.md 4.3). Every fact comes from WTS_simRig.view; what that view does not carry is read from the engine's state as it stands there and only shown:
 * the inside diameter of the two pipes at the choke (segs[1], segs[2].ID), the rates that the well stream is made of (inputs.Qg, Qo, Qw) and the sand (state.sand, desander.sand).
 *
 * What is drawn to scale: levels, weir, trips, and in the cut of the choke bean and pipe bore. Not to scale, and said so: how much of a pipe is gas (the length of oil against water is by
 * their rates), and the length of the cut. "Sonic" stands only when the engine calls the choke critical. A speed the facts do not hold is "—".
 * Wellhead, SDV-101, flare and P-201 are not in this picture: their lines are cut off with a word where they go, and SDV-101 has a flag at the inlet.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
var K, L, R;                                                                     // kit, CAD library, rig view: taken when the view opens
var SHOWN = ['desander', 'choke', 'heaterChoke', 'heater', 'separator', 'surge', 'surge2', 'gauge'], AWAY = { wellhead: 1, esd: 1, flare: 1, pump: 1 };
var GASX = 14.35, RIGHTX = 18.75, LPZ = 2.5;                      // where the pipes that leave the picture are cut off, m
var SHARE = 0.74, PIPE = '#dfe8ee', STILL = '#e6e9eb', NOTSAID = '#aeb8bf', BATH = '#8fc3bf', CREAM = '#efe4c4', STEEL = '#cfd5d9', EDGE = '#3a4249', SLOW = '#3f7fbf', SOFT = '#3c444b', INK = '#14191d';
function isNum(v) { return typeof v === 'number' && isFinite(v); }
function obj(v) { return v && typeof v === 'object' ? v : {}; }
function svc(k) { return R.COLOURS.services[k].light; }
function inn(view, id) { return !!view.items[id] && view.items[id].draw === 'in'; }

// ═══ 1 The facts of one moment ══════════════════════════════════════════
// mix: what the well stream is made of. gas, liquid: true | false | null (not known); oil = share of oil in the liquid, 0…1 or null. Modbus data: only from the three meters
function facts(cx, view) {
  if (cx.fOf === view) return cx.f; var s = view.src === 'sim' ? obj(cx.o.getState()) : {}, I = obj(s.inputs), sg = s.segs || [], S = obj(s.sand), D = obj(s.desander), r = view.reads, v = function (id) { return r[id] && r[id].q !== 'bad' && r[id].q !== 'stale' ? r[id].v : null; };
  var q = view.src === 'sim' ? [I.Qg, I.Qo, I.Qw] : view.src === 'live' ? [v('FE-101'), v('FT-102'), v('FT-101')] : [null, null, null]; q = q.map(function (x) { return isNum(x) && x >= 0 ? x : null; });
  var liq = q[1] === null || q[2] === null ? (q[1] > 0 || q[2] > 0 ? true : null) : q[1] + q[2] > 0, f = { gas: q[0] === null ? null : q[0] > 0, liquid: liq, oil: q[1] !== null && q[2] !== null && q[1] + q[2] > 0 ? q[1] / (q[1] + q[2]) : null };
  f.cushion = !!view.lines.choke_heater && view.lines.choke_heater.service === 'cushion'; f.known = !f.cushion && f.gas !== null && f.liquid !== null && (f.liquid === false || f.oil !== null);
  f.bore = [obj(sg[1]).ID, obj(sg[2]).ID].map(function (x) { return isNum(x) && x > 0 ? x : null; });
  f.st = (view.lines.choke_heater || {}).st || 'unknown';      // whether the well stream flows at all
  f.sand = view.src === 'sim' && S.on === true ? { stream: S.in_lbd, held: inn(view, 'desander') ? obj(D.sand).capt_lbd : null, choke: S.toChoke_lbd, wear: obj(S.choke).erosion_mpy, band: String(obj(S.choke).band || ''), sep: inn(view, 'separator') ? obj(S.sep).lb : null } : null;
  cx.fOf = view; return (cx.f = f);
}
// what is on show: sand only with sand in the stream
function shows(cx) { return cx.val.show === 'sand' && !(cx.f && cx.f.sand) ? 'levels' : cx.val.show; }
function open(cx, part) { return cx.val.cut !== 'shut' && cx.val.parts[part]; }
// the engine's own word for the choke: CRITICAL → sonic. While the cushion, a liquid alone, comes out the engine keeps the word of the gas: then none is shown
function regime(view, id) { if (view.lines.choke_heater && view.lines.choke_heater.service === 'cushion') return ''; var w = view.items[id] ? view.items[id].words : []; return w.indexOf('CRITICAL') >= 0 ? 'sonic' : w.indexOf('SUBCRITICAL') >= 0 ? 'below sonic' : w.indexOf('NO FLOW') >= 0 && !(view.lines.choke_heater && view.lines.choke_heater.st === 'flow') ? 'no flow' : ''; }      // the engine says NO FLOW of the gas alone; while liquid runs the word would be wrong
// a number whose unit the page does not know is not shown
function mass(cx, v, cats) { if (!isNum(v)) return '—'; for (var i = 0; i < cats.length; i++) { var c = cats[i], x = v * (c[1] || 1), p = cx.o.fmtParts(x, c[0]); if (p && p.u) return cx.o.fmt(x, c[0]); } return '—'; }

// ═══ 2 What runs in the pipes ═══════════════════════════════════════════
function shift(view) { return L.lay(view).D || 0; }
function left(view) { return view.lines.ds_in ? -10.6 : -9.35; }      // with DS-101 its branch stands before the choke
function clip(pts, lo, hi) {      // the part of a way between two x; [] = nothing left
  var out = [], i, a, b, put = function (p) { var q = out[out.length - 1]; if (!q || Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) > 1e-6) out.push(p); }, on = function (p) { return p[0] >= lo - 1e-9 && p[0] <= hi + 1e-9; }, at = function (x) { var k = (x - a[0]) / (b[0] - a[0]); return [x, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
  for (i = 1; i < pts.length; i++) { a = pts[i - 1]; b = pts[i]; if (on(a)) put(a); if (on(a) !== on(b)) { put(at(on(a) ? (b[0] > hi ? hi : lo) : (a[0] > hi ? hi : lo))); if (on(a)) return out; } if (on(b)) put(b); } return out;
}
var GASWAY = /^(sep_flare|sep_bypass)$/, NOWAY = { wh_esd: 1, pump_export: 1 };
// the ways of this picture: [line ids, points, cut: true = it goes on outside]
function ways(view) {
  var D = shift(view), X0 = left(view), out = []; L.routes(view).forEach(function (r) {
    var id = r[0].split(' ')[0], p = r[1], q; if (NOWAY[id]) return;
    if (id === 'lp_flare') { q = p.slice(0, 2).concat(p.length > 2 && p[0][2] > LPZ ? [[p[1][0], p[1][1], LPZ]] : []); if (p[0][1] < 6 || p[1][2] < LPZ) return; out.push([r[0], q, true]); return; }
    if (id === 'psv_sep' && p.length > 3 && p[p.length - 1][0] > GASX + D) return; q = clip(p, X0, GASWAY.test(id) ? GASX + D : RIGHTX + D); if (q.length > 1) out.push([r[0], q, q.length !== p.length || q[q.length - 1][0] !== p[p.length - 1][0] || q[0][0] !== p[0][0]]);
  }); return out;
}
function lineOf(view, ids) { var a = ids.split(' ').filter(function (l) { return view.lines[l]; }), on = a.filter(function (l) { return view.lines[l].st === 'flow'; }); return on[0] || a[0] || ''; }
// which pieces follow each other in a pipe: [[kind, length in m], …]. G gas, O oil, W water, N the stream whose parts are not known, C cushion; S one fluid; A, B the two liquids of a header or a tank
function pieces(service, f) {
  if (service === 'cushion') return [['C', 0]]; if (service === 'liquids' || service === 'drain') return [['A', 0.7], ['B', 0.24]]; if (service !== 'well') return [['S', 0]];
  if (!f.known) return [['N', 0]]; if (!f.liquid) return [['G', 0]]; var o = f.oil, a = o <= 0 ? 0 : Math.max(0.08, 0.56 * o), b = o >= 1 ? 0 : Math.max(0.08, 0.56 * (1 - o)); if (!f.gas) return [['O', a * 1.6], ['W', b * 1.6]].filter(function (q) { return q[1] > 0; });
  return [['G', 0.62], ['O', a], ['G', 0.42], ['W', b]].filter(function (q) { return q[1] > 0; });
}
function long(p) { var s = [0], i; for (i = 1; i < p.length; i++) s.push(s[i - 1] + Math.sqrt(Math.pow(p[i][0] - p[i - 1][0], 2) + Math.pow(p[i][1] - p[i - 1][1], 2) + Math.pow(p[i][2] - p[i - 1][2], 2))); return s; }
// a way with its bends as the pipe has them (radius 3 pipe radii, less where there is no room), so that a piece that ends in a bend stays inside the glass
function round(p, r) {
  function add(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; } function dir(a, b) { var d = add(b, a, -1), n = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1; return { d: [d[0] / n, d[1] / n, d[2] / n], n: n }; } function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  var out = [p[0]], last = p[0], k, j; for (k = 1; k < p.length - 1; k++) { var a = dir(p[k - 1], p[k]).d, q = dir(p[k], p[k + 1]), b = q.d, th = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))); if (th < 1e-3) continue; var room = Math.min(dir(last, p[k]).n, q.n * (k === p.length - 2 ? 1 : 0.5)) * 0.98, R = Math.min(r * 3, room / Math.tan(th / 2)), T = R * Math.tan(th / 2), s = add(p[k], a, -T), w = dir([0, 0, 0], add(b, a, -dot(a, b))).d, c = add(s, w, R); for (j = 0; j <= 4; j++) { var g = th * j / 4; out.push(add(add(c, w, -R * Math.cos(g)), a, R * Math.sin(g))); } last = add(p[k], b, T); }
  out.push(p[p.length - 1]); return out;
}
// a way cut into its pieces: {kind: [points, points, …]}
function cutUp(p, list) {
  var s = long(p), T = s[s.length - 1], out = {}, x = list.length > 1 ? -0.25 : 0, j = 0; function at(v) { var k = 1; while (k < s.length - 1 && s[k] < v) k++; var t = (v - s[k - 1]) / ((s[k] - s[k - 1]) || 1); return p[k - 1].map(function (a, i) { return a + (p[k][i] - a) * t; }); }
  while (x < T - 1e-6) { var q = list[j++ % list.length], a = Math.max(0, x), b = Math.min(T, x + (q[1] || 1e9)); x += q[1] || 1e9; if (b - a < 0.015) continue; var P = [at(a)]; s.forEach(function (v, k) { if (v > a + 0.004 && v < b - 0.004) P.push(p[k]); }); P.push(at(b)); (out[q[0]] = out[q[0]] || []).push(P); } return out;
}
var SANDY = { esd_choke: 1, ds_in: 1, ds_out: 1, ds_run: 1, ds_dump: 1, ck_adj: 1, ck_pos: 1, choke_heater: 1, heater_in: 1, heater_bypass: 1, heater_out: 1, heater_sep: 1, sep_bypass: 1 };
// the gas line in its two pieces, before and behind PCV-101 → [[points, behind], …]: the published speed is that of the first; behind the valve the gas expands and runs faster
function atPcv(view, id, p) {
  var v = id === 'sep_flare' && view.valves.pcv101 ? L.lay(view).valves.filter(function (q) { return q[0] === 'pcv101'; })[0] : null, i, k; if (!v) return [[p, false]]; v = v[3];
  for (i = 1; i < p.length; i++) { var a = p[i - 1], b = p[i], d = 0, n = 0; for (k = 0; k < 3; k++) { d += (v[k] - a[k]) * (b[k] - a[k]); n += (b[k] - a[k]) * (b[k] - a[k]); } d = n ? d / n : 0; if (d <= 0.02 || d >= 0.98) continue; var c = a.map(function (x, j) { return x + (b[j] - x) * d; }); if (Math.abs(c[0] - v[0]) + Math.abs(c[1] - v[1]) + Math.abs(c[2] - v[2]) < 0.1) return [[p.slice(0, i).concat([c]), false], [[c].concat(p.slice(i)), true]]; } return [[p, false]];
}
function build(cx, m, view) {
  var f = facts(cx, view); cx.m = m; cx.ends = []; var D = shift(view);
  ways(view).forEach(function (w) {
    var id = lineOf(view, w[0]), l = view.lines[id]; if (!l) return; var r = L.pipeR(L.wideOf(view, w[0])), soft = round(w[1], r), k, q = w[1], e = q[q.length - 1], d, Z = atPcv(view, id, q);
    Z.forEach(function (z) {
      if (w[2]) m.part({ role: 'pipe', line: w[0], mine: true, small: r < 0.03, behind: z[1] }).sweep(z[0], r, r > 0.08 ? 18 : 14, 3);
      var C = cutUp(Z.length > 1 ? round(z[0], r) : soft, pieces(l.service, f)), n; for (n in C) { m.part({ role: 'core', core: w[0], kind: n, behind: z[1] }); C[n].forEach(function (P) { m.sweep(P, r * SHARE, 10, 1, true); }); }
    });
    if (SANDY[id]) m.part({ role: 'grit', core: w[0] }).sweep(soft.map(function (p) { return [p[0], p[1] - r * 0.4, p[2]]; }), r * 0.44, 8, 1, true);
    if (!w[2]) return; d = q[q.length - 2]; d = [e[0] - d[0], e[1] - d[1], e[2] - d[2]]; k = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1; d = d.map(function (v) { return v / k; });
    if (Math.abs(q[0][0] - left(view)) < 1e-6) { cx.ends.push(['well', id, [q[0][0] + 0.32, q[0][1], q[0][2]]]); return; }
    m.part({ role: 'way', core: w[0], behind: Z.length > 1 }).cyl([0, 1, 2].map(function (i) { return e[i] + d[i] * 0.16; }), [0, 1, 2].map(function (i) { return e[i] + d[i] * 0.62; }), 0.045, 10); m.cyl([0, 1, 2].map(function (i) { return e[i] + d[i] * 0.62; }), [0, 1, 2].map(function (i) { return e[i] + d[i] * 0.95; }), 0.12, 12, 0);
    cx.ends.push([l.to, id, id === 'lp_flare' ? (D ? [e[0], e[1] + 0.12, e[2]] : [e[0] + 0.3, e[1] - 0.15, e[2]]) : GASWAY.test(id) ? [e[0] + 0.95, e[1], e[2]] : [e[0] - 0.45, e[1] - 0.2, e[2]], id === 'lp_flare' && D ? '' : id === 'lp_flare' || GASWAY.test(id) ? 'beside' : 'under']);      // where the word stands: beside the arrow or under the end, or where there is room
  });
  // the bean in each choke that is there: seen when its body is of glass
  L.lay(view).valves.forEach(function (q) { if (!/^ck(_adj|_pos|102)$/.test(q[0]) || !view.valves[q[0]]) return; var c = q[3], a = q[4]; m.part({ role: 'bean', eq: R.TABLE.valves[q[0]].item, valve: q[0], col: '#59636b' }).tube([c[0] - a[0] * 0.1, c[1] - a[1] * 0.1, c[2] - a[2] * 0.1], [c[0] + a[0] * 0.1, c[1] + a[1] * 0.1, c[2] + a[2] * 0.1], 0.06, 14); });
}
// the shapes are built again when this changes: what the stream is made of, in tenths
function key(cx, view) { var f = facts(cx, view); return [f.known, f.gas, f.liquid, f.oil === null ? '' : Math.round(f.oil * 10), f.cushion].join(); }
// what is not in this picture: the items at both ends, and the pipes beyond the places where they are cut off
function drop(cx, q, view) {
  if (q.mine || q.role === 'core' || q.role === 'grit' || q.role === 'way') return false; if (AWAY[q.eq] || q.role === 'guy' || q.role === 'anchor' || q.role === 'cable' || q.role === 'grid') return true;
  var ids = (q.line || '').split(' '), l = ids[0], cut1 = l && ways(view).filter(function (w) { return w[0] === q.line; })[0]; if (NOWAY[l]) return true; if (q.role === 'pipe' && l && q.name !== 'tee') { if (!cut1) return !SHOWN.some(function (id) { return id === q.eq; }); if (cut1[2]) return true; }
  if (!l && q.eq !== 'lp') return false; var m = cx.m, x = 0, y = 0, z = 0, n = 0, i; for (i = q.i0; i < q.i1; i++) { var v = m.I[i] * 3; x += m.P[v]; y += m.P[v + 1]; z += m.P[v + 2]; n++; } if (!n) return false; x /= n; y /= n; z /= n; var D = shift(view);
  if (l === 'lp_flare' || q.eq === 'lp') return z < LPZ + 0.1 || y < 6; return x < left(view) || x > (GASWAY.test(l) ? GASX : RIGHTX) + D;
}
var NOLIMIT = '#a9b1b7';
function speedCol(l) { return !l || l.st !== 'flow' || l.pct === null ? NOLIMIT : l.pct >= 100 ? R.COLOURS.states.alarm.light.line : l.pct >= 80 ? '#f2a900' : SLOW; }
function pieceCol(cx, view, q, id, l) {
  if (shows(cx) === 'speed') return q.behind ? NOLIMIT : speedCol(l); var k = q.kind;
  if (k === 'G') return svc('gas'); if (k === 'O') return svc('oil'); if (k === 'W') return svc('water'); if (k === 'N') return svc('well'); if (k === 'C') return svc('cushion'); if (k === 'S') return svc(l.service);
  var o = view.lines.sep_oil, w = view.lines.sep_water, side = /_(\d+)([ab])$/.exec(id), lv; if (/^(hdr|in_20)/.test(id) && o && w && (o.st === 'flow' || w.st === 'flow')) return svc(k === 'A' ? (o.st === 'flow' ? 'oil' : 'water') : (w.st === 'flow' ? 'water' : 'oil'));
  if (/^(surge2?_gauge|in_301.)$/.test(id) && !Object.keys(view.levels).some(function (n) { return /^t20/.test(n) && view.levels[n].water !== null; })) return svc('liquids');
  if (side && /^(out|drain)/.test(id)) { lv = view.levels['t' + side[1] + side[2]]; if (lv && lv.water === null) return svc('liquids'); if (lv && lv.water !== null && !(lv.water > 0.002)) return svc('oil'); } return svc(k === 'A' ? 'oil' : 'water');
}
function paint(cx, q, view, base) {
  var r = q.role, l, id, keep = base.lw > 1 ? undefined : 0.6;
  if (r === 'core' || r === 'grit' || r === 'way') { id = lineOf(view, q.core); l = view.lines[id]; if (!l || l.st !== 'flow') return { a: 0 }; if (r === 'way') return { c: shows(cx) === 'speed' && q.behind ? NOLIMIT : speed1(cx, view, id, l), a: 1, lw: 0 }; if (!open(cx, 'pipes')) return { a: 0 }; if (r === 'grit') return { c: svc('sand'), a: shows(cx) === 'sand' && carries(cx, id) ? 1 : 0, lw: 0 }; return { c: pieceCol(cx, view, q, id, l), a: shows(cx) === 'sand' ? 0 : 1, lw: 0 }; }      // the sand alone, or the stream alone: one would hide the other
  if (r === 'pipe' && q.line) { id = lineOf(view, q.line); l = view.lines[id]; if (!l) return null; if (open(cx, 'pipes')) return l.st === 'flow' ? { c: PIPE, a: shows(cx) === 'sand' ? 0.12 : 0.26, lw: keep } : { c: l.st === 'unknown' ? NOTSAID : STILL, lw: keep }; return shows(cx) === 'speed' && l.st === 'flow' ? { c: q.behind ? NOLIMIT : speedCol(l) } : null; }
  if ((r === 'oil' || r === 'oilTop') && q.inst && view.levels[q.inst] && view.levels[q.inst].water === null) return { c: r === 'oil' ? svc('liquids') : L.mixW(L.rgb(svc('liquids')), 0.25) };
  if (r === 'flange' && q.line) return { c: '#b9bfc3' };
  if (r === 'bean') return { a: open(cx, 'choke') ? 1 : 0, lw: open(cx, 'choke') ? 0.5 : 0 }; if (r === 'valveBody' && /^ck(_adj|_pos|102)$/.test(q.valve || '') && open(cx, 'choke')) return { a: 0.34 };
  return null;
}
function carries(cx, id) { var s = cx.f && cx.f.sand; if (!s) return false; return /^(esd_choke|ds_in|ds_dump)$/.test(id) || (id === 'ds_run' && true) ? s.stream > 0 || id === 'ds_dump' : s.choke > 0; }
function speed1(cx, view, id, l) { return shows(cx) === 'sand' ? '#98a1a7' : shows(cx) === 'speed' ? speedCol(l) : l.service === 'well' ? svc('gas') : svc(l.service === 'liquids' || l.service === 'drain' ? 'oil' : l.service); }

// ═══ 3 Flags and signs ══════════════════════════════════════════════════
function low(t) { return t.charAt(0).toLowerCase() + t.slice(1); }
function flags(cx, list, view, how) {
  var T = how.tier, set = how.set, more = {}, k; if (T.items === 6) { for (k in T) more[k] = T[k]; more.items = 10; list = L.flags(view, more, set); }      // the items outside this picture take no place in the list
  var out = [], cell = function (ref) { return view.reads[ref] ? L.cell(view, ref, set) : null; }, num = function (ref) { var c = cell(ref); return c && !c.off && c.v !== '—' && !c.bad ? c.v + (c.u ? ' ' + c.u : '') : ''; }, ill = function (s) { return s === 'alarm' || s === 'warn'; };
  list.forEach(function (f) {
    if (!f.big) { if (AWAY[f.item] || f.item === 'lp' || /^end:/.test(f.id)) return; if (f.sel || ill(f.status) || f.status === 'hyd') out.push(f); return; } if (SHOWN.indexOf(f.item) < 0) return; out.push(f); if (f.off || view.src !== 'sim') return;
    var w = ill(f.status) ? L.wordsOf(view, f.item, set) : '', c = [], a, b, n, z = f.cells.filter(function (q) { return q.small; }).slice(-1);
    if (f.item === 'heater' && view.items.heater.words.indexOf('BYPASSED') < 0) { a = cell('htr.tin'); b = cell('htr.t'); if (a && b && a.v !== '—' && b.v !== '—') f.cells = [{ pre: '', v: a.v + ' → ' + b.v, u: b.u }]; n = open(cx, 'heater') ? 'coil in the water bath' : ''; w = w || [num('htr.duty') && num('htr.duty') + ' into the stream', num('htr.fire') && 'burner ' + num('htr.fire')].filter(Boolean).join(', '); }
    else if (f.item === 'separator') { a = cell('lvl.v101'); b = cell('lvl.iface'); if (a && b) { a.pre = 'liquid'; b.pre = 'water'; f.cells = [a, b]; } n = open(cx, 'vessels') ? under(view.levels.v101) : ''; w = w || [num('sep.p') && 'Gas at ' + num('sep.p'), num('sep.tres') && 'the liquid stays ' + num('sep.tres')].filter(Boolean).join(', '); }
    else if (/^surge/.test(f.item)) { n = f.item === 'surge' ? 't201' : 't202'; ['a', 'b'].forEach(function (s) { var l = view.levels[n + s], x = cell('lvl.' + n + s); if (l && x) { x.pre = s.toUpperCase() + does(l); c.push(x); } }); if (c.length) f.cells = c; w = w || (num(n + '.p') ? num(n + '.p') === 'ATM' ? 'Gas at the pressure of the air' : 'Gas at ' + num(n + '.p') : ''); n = ''; }
    else if (f.item === 'gauge') { ['a', 'b'].forEach(function (s) { var l = view.levels['t301' + s], x = cell('t301' + s + '.vol'); if (!l || !x) return; x.pre = s.toUpperCase() + does(l); if (view.reads['t301' + s + '.vol'].v < 0.05) { x.v = 'empty'; x.u = ''; } c.push(x); }); if (c.length) f.cells = c; w = w || ''; n = ''; }
    else if (f.item === 'choke' && shows(cx) === 'sand') w = w || 'Sand to the choke ' + mass(cx, cx.f.sand.choke, [['massDay'], ['massRate', 1 / 24]]);
    else if (f.item === 'choke' || f.item === 'heaterChoke') w = (w || L.wordsOf(view, f.item, set)).replace(/(, )?\b(sub)?critical\b/i, function (t, a) { var r1 = regime(view, f.item); return r1 ? (a || '') + r1 : ''; });
    else w = null;
    if (!T.words && ill(f.status) && z.length) f.cells = f.cells.filter(function (q) { return z.indexOf(q) < 0; }).concat(z);
    if (T.name && n) f.name = n; if (w !== null) f.words = T.words ? L.capital(w) : '';
  });
  if (T.items === 1) return out; var b = view.levels.bucket;
  if (b && b.liquid !== null && inn(view, 'separator') && open(cx, 'vessels') && T.small) out.push({ id: 'in:weir', at: [7.4, 1.19 + 1.6 * Math.max(0.12, b.liquid * 0.6), 0.1], tag: 'Weir', cells: [{ pre: 'oil bucket', v: cx.o.fmt(b.liquid * 100, 'percent'), u: '' }], say: 'Oil bucket behind the weir of V-101, ' + cx.o.fmt(b.liquid * 100, 'percent') });
  var e = view.valves.sdv101, q = (cx.ends || []).filter(function (x) { return x[0] === 'well'; })[0]; if (q && (T.small || ill(view.items.esd.status) || (e && e.x === 0))) { var a = cell('esd.p'), low1 = !how.report && !T.small && cx.F.stageSize().h < 260;      // a well that is shut in is said in every size, before all others; in a very low picture without the cause and the pressure
    out[ill(view.items.esd.status) ? 'unshift' : 'push']({ id: 'in:well', item: 'esd', mine: true, at: q[2], tag: 'From the well', status: ill(view.items.esd.status) ? view.items.esd.status : 'ok', cells: [{ pre: '', v: 'SDV-101 ' + low(L.lower(R.valveText(e, cx.o.fmt)) || 'not known').split(low1 ? ',' : '\n')[0], u: '' }].concat(!low1 && a && !a.off && view.reads['esd.p'].v !== null ? [a] : [], shows(cx) === 'speed' ? speeds(view).filter(function (x) { return x.vel !== null && view.lines[x.line].run === 'esd_choke'; }).slice(0, 1).map(function (x) { return { pre: '', v: cx.o.fmt(x.vel, 'velocity'), u: '' }; }) : []), say: 'From the well: ' + R.say(view, 'v:sdv101', cx.o.fmt) }); }
  if (T.small) (cx.ends || []).forEach(function (x) { if (x[3] === '' && TO[x[0]]) out.push({ id: 'to:' + x[1], at: x[2], tag: TO[x[0]].charAt(0).toUpperCase() + TO[x[0]].slice(1), cells: [], say: R.TABLE.lines[x[1]].name + ' goes ' + TO[x[0]] }); });
  return out;
}
function under(l) { if (!l || l.liquid === null) return ''; var w = l.water > 0.005, o = l.liquid - (l.water || 0) > 0.005; return 'gas' + (o ? ' over oil' : '') + (w ? ' over water' : ''); }
function does(l) { return l.filling && l.emptying ? ' fills and empties' : l.filling ? ' fills' : l.emptying ? ' empties' : ''; }
var TO = { flare: 'to the flare', flare_lp: 'to the LP tip', pump: 'to P-201', export: 'to export', line: 'to the production line', vent: 'to the vent' };
function marks(cx, view, how) {
  var out = [], T = how.tier, s = how.report ? 13 : T.items === 1 ? 12 : Math.max(11.5, T.word || 11.5), M = cx.api ? cx.api.measure : cx.F.measure; if (view.src === 'none') return out;
  (cx.ends || []).forEach(function (e) { var l = view.lines[e[1]], t = TO[e[0]]; if (!l || !t || T.items === 1 || !e[3] || (T.items === 6 && !GASWAY.test(e[1]))) return; var w = Math.ceil(M(t, s, 600)) + 6, k = !how.report && cx.api && cx.api.cam() && cx.api.cam().s || 38, at = e[3] === 'beside' ? [e[2][0] + (w / 2 + 4) / k, e[2][1], e[2][2]] : e[3] ? [e[2][0], e[2][1] - (s + 7) / k, e[2][2]] : e[2]; out.push({ id: 'to:' + e[1], at: at, w: w, h: s + 7, on: !!e[3], draw: [['t', 3, s + 1.5, t, s, 600, INK, 'start']], col: '#8b959d', prio: 5, say: R.TABLE.lines[e[1]].name + ' goes ' + t }); });
  if (shows(cx) !== 'speed') return out;
  speeds(view).forEach(function (q) { if (q.vel === null || !q.at || (T.small && view.lines[q.line].run === 'esd_choke')) return; var t = cx.o.fmt(q.vel, 'velocity'), w = Math.ceil(M(t, s, 600)) + 12, c = speedCol(view.lines[q.line]); out.push({ id: 'v:' + q.line, at: q.at, w: w, h: s + 9, col: c, prio: 2, draw: [['r', 0, 0, w, s + 9, '#ffffff', c, 1.6], ['t', w / 2, s + 2.5, t, s, 600, INK, 'middle']], say: q.name + ', ' + t }); });
  return out;
}
// the lines of this picture with a speed, in the order of the flow: the calculated runs first, then what else flows
function speeds(view) {
  var W = ways(view), here = function (l) { return W.some(function (w) { return w[0].split(' ').indexOf(l) >= 0; }); }, out = [], seen = {}; function mid(l) { var best = null, most = 0; W.forEach(function (w) { if (w[0].split(' ').indexOf(l) < 0) return; for (var i = 1; i < w[1].length; i++) { var a = w[1][i - 1], b = w[1][i], n = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); if (n > most) { most = n; best = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; } } }); return best; }
  var AT = { sep_flare: [9.62, 3.6, 0], ds_run: [-8.55, 1.2, 1.35] }; function put(l, name) { if (seen[l] || !here(l)) return; seen[l] = 1; var x = view.lines[l], on = x.st === 'flow'; out.push({ line: l, name: name || R.TABLE.lines[l].name, st: x.st, vel: on ? x.vel : null, pct: on ? x.pct : null, at: AT[l] || mid(l), status: x.status }); }
  ['esd_choke', 'choke_heater', 'heater_sep', 'sep_flare', 'surge_gauge', 'lp_flare'].forEach(function (k) { var r = view.runs[k]; if (r) r.lines.forEach(function (l) { var o = here(l) ? l : Object.keys(view.lines).filter(function (n) { return view.lines[n].run === k && view.lines[n].st === 'flow' && here(n); })[0]; if (o) put(o, R.TABLE.lines[l].name); }); }); ['sep_oil', 'sep_water', 'hdr_t201', 'hdr_t202', 'drain_301a', 'drain_301b'].forEach(function (l) { if (view.lines[l] && view.lines[l].st === 'flow') put(l); }); return out;
}

// ═══ 4 The panel ════════════════════════════════════════════════════════
function hollow(x, w, y, r1, rb, r2) { var a = x + w * 0.36, b = x + w * 0.43, c = x + w * 0.57, d = x + w * 0.64, n = function (v) { return Math.round(v * 10) / 10; }; return 'M' + [[x, y - r1], [a, y - r1], [b, y - rb], [c, y - rb], [d, y - r2], [x + w, y - r2], [x + w, y + r2], [d, y + r2], [c, y + rb], [b, y + rb], [a, y + r1], [x, y + r1]].map(function (p) { return n(p[0]) + ' ' + n(p[1]); }).join('L') + 'Z'; }
// where the streaks and drops stand: share of the length, share of the half bore, length
var STREAKS = [[0.015, -0.72, 0.1], [0.05, -0.24, 0.12], [0.02, 0.24, 0.09], [0.04, 0.72, 0.13], [0.15, -0.72, 0.09], [0.205, -0.24, 0.1], [0.145, 0.24, 0.12], [0.205, 0.72, 0.08], [0.27, -0.72, 0.07], [0.3, 0.24, 0.05]], DROPS = [[0.67, -0.1], [0.69, 0.3], [0.7, -0.45], [0.73, 0.1], [0.75, 0.62], [0.755, -0.7], [0.78, -0.25], [0.8, 0.38], [0.82, 0.05], [0.83, -0.55], [0.86, 0.7], [0.87, 0.2], [0.885, -0.3], [0.91, 0.45], [0.92, -0.72], [0.94, 0], [0.955, 0.66], [0.97, -0.4], [0.98, 0.28]];
// one choke cut through its bean → shapes. q: {bean (64ths), bore: [in, out] in, on, word, dim}, high = height of the largest bore in px
function cutOf(cx, x, y, w, high, q) {
  var f = cx.f, D = [], wall = 7, yc = y + wall + high / 2, big = Math.max(q.bore[0] || 0, q.bore[1] || 0), k = big ? high / big : 0, true1 = big > 0 && q.bean > 0, r1 = true1 ? (q.bore[0] || big) * k / 2 : high * 0.42, r2 = true1 ? (q.bore[1] || big) * k / 2 : high * 0.42, rb = true1 ? Math.min(r1, r2, q.bean / 64 * k / 2) : high * 0.1, fill = q.on ? (f.cushion ? '#b9c3c9' : !f.known ? '#d9c3d2' : f.gas ? CREAM : f.oil >= 0.5 ? svc('oil') : svc('water')) : '#f1f3f4';
  D.push(['r', x, y, w, high + 2 * wall, q.dim ? '#dfe3e6' : STEEL, q.dim ? '#98a1a7' : EDGE, 1], ['p', hollow(x + 0.5, w - 1, yc, r1, Math.max(0.6, rb), r2), fill, q.dim ? '#98a1a7' : EDGE, 1]);
  if (q.on && f.known && f.liquid && f.gas) { var n = STREAKS.length, o = f.oil, col = function (i, m) { return (i * 0.618 + 0.31) % 1 < o || o >= 1 ? svc('oil') : svc('water'); }; STREAKS.forEach(function (s, i) { D.push(['p', 'M' + Math.round(x + s[0] * w) + ' ' + Math.round((yc + s[1] * (r1 - 4)) * 10) / 10 + 'h' + Math.round(s[2] * w), '', col(i, n), 3.4]); }); if (rb > 1.4) D.push(['p', 'M' + Math.round(x + w * 0.43) + ' ' + Math.round(yc * 10) / 10 + 'h' + Math.round(w * 0.14), '', col(0), Math.max(0.8, rb * 0.7)]); DROPS.forEach(function (s, i) { var c = 1.3 + (i % 3) * 0.5; D.push(['p', 'M' + Math.round((x + s[0] * w - c) * 10) / 10 + ' ' + Math.round((yc + s[1] * (r2 - 4)) * 10) / 10 + 'a' + c + ' ' + c + ' 0 1 0 ' + 2 * c + ' 0a' + c + ' ' + c + ' 0 1 0 ' + -2 * c + ' 0Z', col(i), '', 0]); }); }
  return { D: D, h: high + 2 * wall, scaled: true1 };
}
function boreText(cx, q) { var f = function (v) { return cx.o.fmt(v, 'lengthSmall', 2); }, a = q.bore[0] || q.bore[1], b = q.bore[1] || a; return (q.leg === 'adjustable leg' ? 'To scale, as a round hole: bean ' : 'To scale: bean ') + f(q.bean / 64) + ', bore ' + f(a) + (Math.abs(a - b) > 0.005 ? ', then ' + f(b) : ''); }
function pair(cx, a, b) { var t = [a, b].filter(function (r) { return r && r.v !== null; }).map(function (r) { return R.readText(r, cx.o.fmt); }); return t; }
function chokes(w, c, view, cx) {
  var T = K.T, f = facts(cx, view), D = [], r = view.reads, leg = view.valves.ck_adj && view.valves.ck_adj.x === 1 ? 'adj' : view.valves.ck_pos && view.valves.ck_pos.x === 1 ? 'pos' : '', live = view.src !== 'sim', on = !!view.lines.choke_heater && view.lines.choke_heater.st === 'flow', two = inn(view, 'heaterChoke'), S = 12.5, gap = 22, list, narrow;
  function temp(l) { var x = view.lines[l]; return x && x.T !== null ? { v: x.T, cat: 'temperature', q: '', note: '' } : null; } function bean(v) { return R.readText({ v: v, cat: 'bean', q: '', note: '' }, cx.o.fmt); }
  list = [{ id: 'choke', tag: 'CK-101', leg: leg === 'adj' ? 'adjustable leg' : leg === 'pos' ? 'positive leg' : '', bean: r['ck.bean'] ? r['ck.bean'].v : null, bore: f.bore, on: on, word: regime(view, 'choke'), a: pair(cx, r['ck.pin'], live ? null : r['esd.t']), b: pair(cx, r['ck.pout'], r['ck.t']) }];
  if (two) { var by = view.valves.ck102 && view.valves.ck102.st === 'bypassed'; list.push({ id: 'heaterChoke', tag: 'CK-102', leg: view.items.heaterChoke.pos === 'midcoil' ? 'between the coil passes' : 'heater inlet', bean: r['ck2.bean'] ? r['ck2.bean'].v : null, bore: [f.bore[1], f.bore[1]], on: !by && !!view.lines.heater_in && view.lines.heater_in.st === 'flow', word: by ? 'bypassed' : regime(view, 'heaterChoke'), a: by ? [] : pair(cx, r['ck2.pin'], temp('heater_in')), b: by ? [] : pair(cx, r['ck2.pout'], r['ck2.t']) }); }
  if (view.src === 'live' && list[0].bean === null && !list[0].a.length && !list[0].b.length) return { D: [T.head(0, 0, 'CK-101, cut through the bean')].concat(T.para(0, 24, 'No reading of the choke is linked', w, c.measure).D), h: 46 };
  if (view.src === 'none') return { D: [T.head(0, 0, 'CK-101, cut through the bean'), T.text(0, 24, 'No data yet')], h: 46 };
  narrow = two && w < 400; var each = two && !narrow ? (w - gap) / 2 : w, other = !two && !live && w >= 430, y = 0, high = 0;
  list.forEach(function (q, i) {
    var x = narrow ? 0 : i * (each + gap), y0 = narrow ? y : 0, wide = other ? each - 128 : each, yy = y0 + 23, H = 48, t = q.tag + (q.leg && c.measure(q.tag + ' ' + q.leg + ', ' + bean(q.bean), 14, 600) <= each ? ' ' + q.leg : '') + (isNum(q.bean) ? ', ' + bean(q.bean) : ''), cut1, need, both;
    D.push(T.head(x, y0, t));
    if (open(cx, 'choke')) { cut1 = cutOf(cx, x, yy, wide, H, q); D = D.concat(cut1.D); yy += cut1.h + 5; q.scaled = cut1.scaled; }
    var A = q.a.join(', '), B = q.b.join(', '), W1 = c.measure(q.word, S, 600), m = function (s) { return c.measure(s, S, 600); }; need = m(A) + m(B) + W1 + 24; both = need <= wide;
    if (both) { D.push(T.text(x, yy, A || '—', { size: S, weight: 600, col: INK }), T.text(x + wide, yy, B || '—', { size: S, weight: 600, col: INK, anchor: 'end' })); if (q.word) D.push(T.text(Math.max(x + m(A) + 8 + W1 / 2, Math.min(x + wide - m(B) - 8 - W1 / 2, x + wide / 2)), yy, q.word, { size: S, weight: 600, anchor: 'middle', col: q.word === 'sonic' ? INK : SOFT })); yy += 18; }
    else { [0, 1].forEach(function (n) { if (q.a[n]) D.push(T.text(x, yy + n * 16, q.a[n], { size: S, weight: 600, col: INK })); if (q.b[n]) D.push(T.text(x + wide, yy + n * 16, q.b[n], { size: S, weight: 600, col: INK, anchor: 'end' })); }); if (q.word) D.push(T.text(x + wide / 2, yy + 16, q.word, { size: S, weight: 600, anchor: 'middle', col: q.word === 'sonic' ? INK : SOFT })); yy += 34; }
    if (open(cx, 'choke')) { var say = q.scaled ? boreText(cx, q) : isNum(q.bean) ? 'Pipe bore not known: not to scale' : 'Bean not known: not to scale'; var p = T.para(x, yy, say, wide, c.measure, { size: 12, most: 3 }); D = D.concat(p.D); yy += p.h; }
    y = yy + (narrow && !i ? 12 : 0); high = Math.max(high, yy);
  });
  if (other) { var x2 = w - 100, bo = leg === 'pos' ? r['ck.adj'] : r['ck.pos']; if (open(cx, 'choke')) { D.push(T.text(x2, 2, 'Other leg', { size: 12 })); D = D.concat(cutOf(cx, x2, 23, 100, 48, { bean: bo ? bo.v : null, bore: f.bore, on: false, dim: true }).D); D.push(T.text(x2, 23 + 62 + 5, leg === 'pos' ? 'adjustable' : 'positive', { size: 12 }), T.text(x2, 23 + 62 + 21, bean(bo ? bo.v : null) + ', shut', { size: 12 })); high = Math.max(high, 124); } else D.push(T.text(x2, 23, 'Other leg', { size: 12 }), T.text(x2, 39, bean(bo ? bo.v : null) + ', shut', { size: 12 })); }
  else if (!live) { var o2 = leg === 'pos' ? r['ck.adj'] : r['ck.pos']; D.push(T.text(0, high + 2, (two ? 'Other leg of CK-101: ' : 'Other leg: ') + (leg === 'pos' ? 'adjustable' : 'positive') + ' ' + bean(o2 ? o2.v : null) + ', shut', { size: 12 })); high += 18; }
  return { D: D, h: high };
}
function bars(w, c, view, cx) {
  var T = K.T, D = [], f = cx.o.fmt, y = 24, pc = function (v) { return f(v * 100, 'percent'); };
  function bar(l, h, label, m) { var wa = l.water || 0, li = l.liquid, un = l.water === null, P = [{ from: 0, to: wa * 100, col: svc('water'), text: fit('water ', pc(wa), 0, wa) }, { from: wa * 100, to: li * 100, col: svc(un ? 'liquids' : 'oil'), text: fit(un ? 'liquid ' : 'oil ', pc(li - wa), wa, li) }, { from: li * 100, to: 100, col: svc('gas'), text: fit('gas ', pc(1 - li), li, 1), ink: INK }], tight = w < 260, told = tight ? m.filter(function (q) { return isNum(q.at) && q.text; }).map(function (q) { return q.text; }).join(', ') : '', b = T.bar({ x: 0, y: y + 4, w: w, h: h, parts: P, marks: tight ? m.map(function (q) { return { at: q.at, col: q.col }; }) : m }, c.measure); if (told) { b.D.push(T.text(0, y + 4 + h + 7, told, { size: 12 })); b.h += 23; }      // a narrow column has the marks in one line under the bar
    function fit(a, b1, x0, x1) { var t = [a + b1, b1, ''], i = 0, cross = function (t1) { var e = x0 * w + 9 + c.measure(t1, 12, 600); return e > x1 * w || m.some(function (q) { return isNum(q.at) && q.at / 100 * w > x0 * w + 2 && q.at / 100 * w < e; }); }; while (t[i] && cross(t[i])) i++; return t[i]; } D = D.concat(b.D); y += b.h + 8; }
  function lab(t) { D.push(T.text(0, y, t, { size: 12 })); y += 16; } function trip(l) { return l.marks.filter(function (m) { return m.does === 'trip' && m.at > 0.5; }).map(function (m) { return { at: m.at * 100, text: 'trip ' + pc(m.at), col: '#c62828' }; }); }
  if (inn(view, 'separator')) {
    var v = view.levels.v101 || {}, b = view.levels.bucket || {}; D.push(T.head(0, 0, 'V-101 from bottom to top')); if (!isNum(v.liquid) && !isNum(b.liquid)) { D.push(T.text(0, 24, view.src === 'none' ? 'No data yet' : view.src === 'live' ? 'No level of V-101 is linked' : 'No level reading')); return { D: D, h: 46 }; }
    if (isNum(v.liquid)) bar(v, 26, '', [{ at: isNum(v.weir) ? v.weir * 100 : null, text: isNum(v.weir) ? 'weir ' + pc(v.weir) : '' }].concat(trip(v))); if (isNum(b.liquid)) { lab('Oil bucket behind the weir' + (trip(b)[0] ? ', ' + trip(b)[0].text : '')); y -= 2; bar(b, 16, '', b.marks.filter(function (m) { return m.tag === 'LCV-102'; }).map(function (m) { return { at: m.at * 100, text: (m.does === 'opens' ? 'opens ' : 'shuts ') + pc(m.at) }; }).concat(trip(b).map(function (q) { return { at: q.at, col: q.col }; }))); } return { D: D, h: y };
  }
  var t = inn(view, 'surge') ? '201' : inn(view, 'surge2') ? '202' : inn(view, 'gauge') ? '301' : ''; D.push(T.head(0, 0, t ? 'T-' + t + ' from bottom to top' : 'V-101 is out of the spread')); if (!t) return { D: D.concat(T.para(0, 24, 'No vessel with a level is in this spread', w, c.measure).D), h: 46 };
  ['a', 'b'].forEach(function (s) { var l = view.levels['t' + t + s]; if (!l) return; if (!isNum(l.liquid)) { D.push(T.text(0, y, 'Side ' + s.toUpperCase() + ': no level reading')); y += 20; return; } lab('Side ' + s.toUpperCase() + (does(l) ? does(l) : '')); y -= 2; bar(l, 18, '', trip(l)); }); return { D: D, h: y };
}
function meaning(w, c, view, cx) {
  facts(cx, view); var s = shows(cx); return s === 'speed' ? speedTable(w, c, view, cx) : s === 'sand' ? sandTable(w, c, view, cx) : colours(w, c, view, cx);
}
function colours(w, c, view, cx) {
  var T = K.T, f = cx.f, L1 = [{ col: svc('gas'), text: 'gas' }, { col: svc('oil'), text: 'oil' }, { col: svc('water'), text: 'water' }], D = [T.head(0, 0, 'What the colours mean')], q, p, t; if (view.lines.lp_flare) L1.push({ col: svc('lpgas'), text: 'tank gas' }); if (open(cx, 'heater') && inn(view, 'heater')) L1.push({ col: BATH, text: 'heater bath' }); if (Object.keys(view.levels).some(function (k) { var l = view.levels[k]; return k !== 'ds101' && l.liquid !== null && l.water === null; }) && open(cx, 'pipes')) L1.push({ col: svc('liquids'), text: 'oil or water' }); var glass = open(cx, 'pipes'); if (!glass) L1.push({ col: svc('liquids'), text: 'oil and water' }); if (f.cushion) L1.push({ col: svc('cushion'), text: 'cushion' }); else if (!f.known || !glass) L1.push({ col: svc('well'), text: 'well stream' }); if (glass) L1.push({ col: STILL, text: 'no flow' }); if (glass && Object.keys(view.lines).some(function (k) { return view.lines[k].st === 'unknown'; })) L1.push({ col: NOTSAID, text: 'not measured' });
  q = T.swatches(0, 24, w, L1, c.measure); D = D.concat(q.D); t = !glass ? 'Closed pipes have the colour of what they carry; a pale one has no flow.' : f.st === 'still' ? 'Nothing comes from the well now: no flow through the choke.' : f.cushion ? 'The cushion comes out of the well: one liquid before V-101.' : !f.known ? 'What the well stream is made of is not measured here.' : f.gas && f.liquid ? (inn(view, 'separator') ? 'Before V-101 gas' : 'Gas') + (', oil and water run together. Oil and water by their rates, the length of gas not to scale.') : f.gas ? 'Only gas comes from the well.' : f.liquid ? 'No gas comes from the well, only oil and water.' : 'Nothing comes from the well.'; p = T.para(0, 24 + q.h + 6, t, w, c.measure, { size: 12.5, most: 4 }); return { D: D.concat(p.D), h: 30 + q.h + p.h };
}
function speedTable(w, c, view, cx) {
  var T = K.T, f = cx.o.fmt, tight = w < 260, rows = speeds(view).slice(0, 8).map(function (q) { return [{ t: tight ? q.name.replace('Transfer line of', 'Transfer,') : q.name, swatch: speedCol(view.lines[q.line]) }, q.st === 'still' ? 'no flow' : q.vel === null ? '—' : f(q.vel, 'velocity'), q.pct === null ? '—' : { t: f(q.pct, 'percent'), col: q.pct >= 100 ? '#c62828' : undefined, weight: q.pct >= 80 ? 600 : 400 }]; }); if (tight) rows = rows.map(function (q) { var p = q[2]; return [q[0], p === '—' ? q[1] : { t: q[1] + ', ' + p.t, col: p.col, weight: p.weight }]; });
  var need = rows.reduce(function (a, q) { return Math.max(a, c.measure(q[1].t || q[1], 11.5, 600) + 8); }, 78);      // the numbers are never cut, a name may be
  var t = T.table({ x: 0, y: 20, w: w, cols: tight ? [{ w: w - need }, { w: need, align: 'end' }] : [{ w: 2.2 }, { w: 1, align: 'end' }, { w: 1, align: 'end' }], head: tight ? ['Line', 'Speed, limit'] : ['Line', 'Speed', 'of the limit'], rows: rows, size: tight ? 11.5 : 12, line: 17 }, c.measure), n = T.para(0, 20 + t.h + 4, 'Limit: C ÷ √density after API RP 14E, with your C; the line to T-301 has a fixed one. Blue below 80 %, amber from 80 %, red from 100 %, grey: no flow or no limit.' + (view.lines.sep_flare && view.valves.pcv101 ? ' Behind PCV-101 the gas expands and runs faster: not calculated here.' : ''), w, c.measure, { size: 12, most: tight ? 8 : 5 });
  return { D: [T.head(0, 0, 'Speed in the lines')].concat(t.D, n.D), h: 24 + t.h + n.h };
}
function sandTable(w, c, view, cx) {
  var T = K.T, s = cx.f.sand, day = [['massDay'], ['massRate', 1 / 24]], rows = [['Sand in the well stream', mass(cx, s.stream, day)]], t, n; if (s.held !== null) rows.push(['Held back by DS-101', mass(cx, s.held, day)]); rows.push([{ t: 'Sand to the choke', swatch: svc('sand') }, { t: mass(cx, s.choke, day), weight: 600 }]); rows.push(['Wear of the choke, steel', { t: (s.wear > 1e5 ? 'over ' : '') + mass(cx, s.wear > 1e5 ? 1e5 : s.wear, [['erosionRate']]), col: s.band === 'high' ? '#c62828' : undefined, weight: s.band === 'high' || s.band === 'warn' ? 600 : 400 }]); if (s.sep !== null) rows.push(['Settled in V-101', mass(cx, s.sep, [['mass']])]);
  t = T.table({ x: 0, y: 20, w: w, cols: [{ w: 1.8 }, { w: 1, align: 'end' }], rows: rows, size: 12.5, line: 19 }, c.measure); n = T.para(0, 24 + t.h, 'Wear is a screening value for plain steel, not for the trim in use.', w, c.measure, { size: 12, most: 2 }); return { D: [T.head(0, 0, 'Where the sand goes')].concat(t.D, n.D), h: 24 + t.h + n.h };
}

// boxes first, then lines, then texts: a text that comes or goes with a level does not make the elements after it anew
function calm(draw) { return function (w, c, view, cx) { var q = draw(w, c, view, cx), D = q.D; return { D: D.filter(function (d) { return d[0] === 'r'; }).concat(D.filter(function (d) { return d[0] === 'p'; }), D.filter(function (d) { return d[0] !== 'r' && d[0] !== 'p'; })), h: q.h }; }; }

// ═══ 5 The view ═════════════════════════════════════════════════════════
function said(cx, view) {
  if (view.src === 'none') return 'No data yet'; var e = view.valves.sdv101, bad = view.alarms.filter(function (a) { return a.st === 'alarm' && a.item && (AWAY[a.item] || a.item === 'lp') && a.item !== 'esd'; })[0]; if (e && (e.x === 0 || e.why === 'tripped')) return 'SDV-101 ' + low(L.lower(R.valveText(e, cx.o.fmt)));
  if (bad) return 'Alarm at ' + view.items[bad.item].tag; return view.page.clock || (view.src === 'live' ? 'Modbus data' : '');
}
function mount(el, o) {
  K = DOOR.kit; L = K.cad(); R = G.WTS_simRig; var c0 = null, sandy = null;
  function shut() { return c0 && c0.val && c0.val.cut === 'shut' ? 'Everything is closed. Press Cut open or Glass first' : ''; }
  return K.mount(el, o, { id: 'inside', name: 'See inside', say: function (view, cx) { return said(cx, view); },
    groups: [{ key: 'cut', label: 'Vessels', values: [['shut', 'Closed', 'All shells and pipes closed'], ['open', 'Cut open', 'The front half taken away'], ['glass', 'Glass', 'The front half of glass']], def: 'open' },
      { key: 'parts', label: 'Parts', multi: true, values: [['vessels', 'Vessels', 'V-101 and the tanks open'], ['pipes', 'Pipes', 'Pipes of glass with what runs in them'], ['heater', 'Heater', 'The bath of H-101 with its coil'], ['choke', 'Choke', 'The chokes cut through the bean']], def: ['vessels', 'pipes', 'heater', 'choke'], why: shut },
      { key: 'show', label: 'Content', values: [['levels', 'Levels', 'Gas, oil and water'], ['speed', 'Speed', 'Pipes coloured by their share of the speed limit'], ['sand', 'Sand', 'Where the sand goes']], def: 'levels', why: function (v) { return v !== 'sand' || (c0 && c0.f && c0.f.sand) ? '' : c0 && c0.view() && c0.view().src === 'live' ? 'Modbus data tell nothing about sand' : 'No sand in the well stream'; } }],
    foot: { title: 'Choke, levels and colours', cols: [{ name: 'The choke cut through its bean', w: 1.5, min: 260, draw: calm(chokes) }, { name: 'Levels from bottom to top', w: 1.15, min: 205, draw: calm(bars) }, { name: 'What is shown', w: 1.1, min: 225, draw: calm(meaning) }] },
    seen: function (view, d, cx) { c0 = cx; var s = !!facts(cx, view).sand; if (s !== sandy) { sandy = s; cx.F.show(); } },
    look: function (cx) {
      c0 = cx;
      return { start: { az: -23, el: 21 }, views: { start: { of: ['separator', 'surge'], az: -23, el: 21 } }, legend: false, cube: false, arrows: false, fit: function (view) { return SHOWN.concat('lp').filter(function (id) { return !view || inn(view, id); }); }, never: function (id) { return !!AWAY[id]; },
        section: function (id) { return open(cx, id === 'heater' ? 'heater' : 'vessels') ? (cx.val.cut === 'glass' ? 'glass' : true) : false; }, key: function (view) { return key(cx, view); },
        add: function (m, view) { build(cx, m, view); }, drop: function (q, view) { return drop(cx, q, view); }, live: function (list) { return list.filter(function (q) { return q[0] !== 'sdv' && q[0] !== 'flame' && q[1] !== 'pi_wh'; }); }, paint: function (q, view, base) { return paint(cx, q, view, base); },
        flags: function (list, view, how) { facts(cx, view); return flags(cx, list, view, how); }, marks: function (view, how, api) { cx.api = cx.api || api; facts(cx, view); return marks(cx, view, how); } };
    } });
}
DOOR.register({ id: 'inside', kind: '3d', label: 'See inside', ready: true, needs: ['webgl2'],
  desc: 'Vessels, heater and pipes open: levels, coil, what runs in the pipes, the choke cut in two',
  icon: '<path d="M8 30a7 9 0 0 1 7-9h34a7 9 0 0 1 0 18H15a7 9 0 0 1-7-9z" fill="#fff" stroke="#20262b"/><path d="M8.3 32a7 7 0 0 0 6.7 7h26V28H9z" fill="#6d4a2e"/><path d="M10 35.5a6 4 0 0 0 5 3.5h26v-3.5z" fill="#3f8460"/><path d="M41 24v15" stroke="#20262b" stroke-width="1.6"/><path d="M41 34h14a7 7 0 0 1-6 5h-8z" fill="#6d4a2e"/><path d="M47 21v-7h18" fill="none" stroke="#cf9f2f" stroke-width="3"/><path d="M8 8h20l5 4h7l5-4" fill="none" stroke="#20262b"/><path d="M8 18h20l5-4h6" fill="none" stroke="#20262b"/>',
  mount: mount });
})();

// === SELF-TEST ===
(function () {
  var V = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView, d = V.def ? V.def('inside') : V._q.filter(function (q) { return q.id === 'inside'; })[0];
  if (!d || d.kind !== '3d' || !d.desc || !d.icon) console.error('[49-calc-simview-inside] self-test FAILED: not registered'); else console.log('[49-calc-simview-inside] self-test passed');
})();
