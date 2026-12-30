/* ═══════════════════════════════════════
 * 49-calc-simview-cams.js — Four cameras: picture 'cams' behind the 3D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * What it shows: four pictures side by side (tree and choke, heater and separator, tanks, flare), each with its numbers and their curves of the last hour.
 * Registers with the door (49-calc-simview.js), which loads after it; the frame and the shared pieces come from the kit (49-calc-simview-kit.js),
 * the model from the CAD file (49-calc-simview-cad.js). How a view is built: docs/VIEWS-PLAN.md, section 4.
 *
 * One canvas and one WebGL context hold all windows (world() of the CAD file). Over it stands one SVG with everything that is written, and one button for each window.
 *   1 CAMS      the four windows: what belongs to each, from where it is seen, its readings and the word in its title
 *   2 facts     alarms of a window, the state of a reading, all from the rig view (WTS_simRig.view); nothing is worked out here
 *   3 tiles     where the windows, their titles and numbers stand, for the page and for the report
 *   4 shapes    title, readings with curves, signs as shapes of the kit, the same for page and report
 *   5 own       the picture itself: cameras and their ways, presses, keys, drawing only when something has changed or a camera moves
 * No timer, no storage of its own. Loading touches nothing.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
var INK = '#14191d', SOFT = '#3c444b', RULE = '#d5dade', EDGE = '#8c959c', BLUE = '#1b5fa6', RED = '#c62828', TEAL = '#0f7f78';
var SKY = { top: '#cfdae4', low: '#eef1f2', ground: '#dcdedb', far: '#e9ebea', lines: 0.045 };
function isNum(v) { return typeof v === 'number' && isFinite(v); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function has(list, k) { return list.indexOf(k) >= 0; }
function RIG() { return G.WTS_simRig; }

// ═══ 1 The four windows ═════════════════════════════════════════════════
// items: what belongs to it (an alarm there is its alarm). hide: items and lines of the neighbours that would stand in the way or in the air; the window leaves them out.
// az, el, fov: from where. reads: [reading, name, shorter name], the first ones that the spread has. state: the word at the right end of the title
var CAMS = [
  { id: 'tree', name: 'Tree and choke', items: ['wellhead', 'esd', 'desander', 'choke'], az: -50, el: 20, fov: 26, hide: { items: ['separator', 'surge', 'surge2', 'gauge', 'pump', 'flare'], lines: [] },
    reads: function (v) { return [['wh.p', 'Wellhead pressure', 'Wellhead'], ['ds.dp', 'DS-101 pressure drop', 'DS-101 drop'], ['ck.pout', 'After the choke' + bean(v), 'After choke' + bean(v)], ['ck.t', 'Choke outlet temperature', 'Choke outlet'], ['lvl.ds101', 'Sand in DS-101', 'Sand'], ['wh.t', 'Wellhead temperature', 'Wellhead'], ['wh.ann', 'Annulus pressure', 'Annulus']]; },
    state: function (v, o) { return 'SDV-101 ' + low(RIG().valveText(v.valves.sdv101, o.fmt)); } },
  { id: 'sep', name: 'Heater and separator', items: ['heaterChoke', 'heater', 'separator'], az: -24, el: 15, fov: 26, hide: { items: ['wellhead', 'esd', 'desander', 'surge', 'surge2', 'gauge', 'pump', 'flare'], lines: ['blanket', 'blanket2', 'hdr_t201', 'hdr_t202', 'hdr_next', 'in_201a', 'in_201b', 'in_202a', 'in_202b', 'surge_vent', 'surge2_vent', 'psv_surge', 'psv_surge2', 'lp_flare', 'surge_gauge', 'surge2_gauge', 'out_201a', 'out_201b', 'out_202a', 'out_202b', 'in_301a', 'in_301b', 'drain_301a', 'drain_301b', 'pump_export'] },
    reads: function (v) { return v.items.separator.draw === 'in' ? [['sep.p', 'Separator pressure', 'Separator'], ['lvl.v101', 'Liquid level', 'Liquid level'], ['lvl.bucket', 'Oil bucket', 'Oil bucket'], rate(v, 'FE-101', 'Gas'), ['htr.t', 'Heater outlet', 'Heater outlet'], ['lvl.iface', 'Water in V-101', 'Water'], rate(v, 'FT-102', 'Oil'), rate(v, 'FT-101', 'Water')] : [['htr.tin', 'Heater inlet', 'Heater inlet'], ['htr.t', 'Heater outlet', 'Heater outlet'], ['byp.p', 'Start of the V-101 bypass', 'Bypass, start'], ['byp.p0', 'End of the V-101 bypass', 'Bypass, end']]; },
    state: function (v, o) { return v.items.separator.draw === 'in' ? 'PCV-101 ' + low(RIG().valveText(v.valves.pcv101, o.fmt)) : ''; } },
  { id: 'tanks', name: 'Tanks', items: ['surge', 'surge2', 'gauge', 'pump'], az: -28, el: 17, fov: 26, hide: { items: [], lines: [] },
    reads: function (v) {
      var one = v.items.surge.draw === 'in', two = v.items.surge2.draw === 'in', L = [], g = side(v), gt = v.reads['t301a.vol'] && v.src !== 'live' ? '.vol' : ''; if (one) L.push(['t201.p', 'Surge tank T-201', 'T-201']);
      if (one && two) L.push([['lvl.t201a', 'lvl.t201b'], 'T-201, sides A and B', 'T-201 A and B']); else if (one) L.push(['lvl.t201a', 'T-201A' + way(v, 't201a'), 'T-201A' + way(v, 't201a')], ['lvl.t201b', 'T-201B' + way(v, 't201b'), 'T-201B' + way(v, 't201b')]);
      if (two) L.push(['t202.p', 'Surge tank T-202', 'T-202'], [['lvl.t202a', 'lvl.t202b'], 'T-202, sides A and B', 'T-202 A and B']);
      if (v.items.gauge.draw === 'in') [g, g === 'a' ? 'b' : 'a'].forEach(function (s) { var S = s.toUpperCase(); L.push([gt ? 't301' + s + gt : 'lvl.t301' + s, 'Gauge tank T-301' + S + way(v, 't301' + s), 'T-301' + S + way(v, 't301' + s)]); });
      if (v.items.pump.draw === 'in') L.push(['p201.q', 'Transfer pump P-201', 'P-201']); if (one) L.push(['t201.t', 'T-201 temperature', 'T-201']); return L;
    },
    state: function (v, o) { var q = v.items.surge.draw === 'in' ? 'lcv201' : 'lcv202', x = v.valves[q]; return x ? x.tag + ' ' + low(RIG().valveText(x, o.fmt)) : ''; } },
  { id: 'flare', name: 'Flare', items: ['flare', 'lp'], az: 48, el: 9, fov: 30, hide: { items: [], lines: [] },
    reads: function (v) { return v.items.flare.draw === 'in' ? [['flr.hp', 'Gas to the flare', 'Gas to flare'], ['flr.lp', 'Tank gas to the LP tip', 'Tank gas'], ['flr.p', 'Flare header', 'Flare header'], ['gl.p', 'Gas line before PCV-101', 'Before PCV-101'], ['lp.p', 'Tank gas line', 'Tank gas line'], ['lp.dp', 'Tank gas meter, differential', 'Tank gas meter']] : [rate(v, 'FE-101', 'Gas'), ['gl.p', 'Gas line before PCV-101', 'Before PCV-101'], ['lp.now', 'Tank gas', 'Tank gas'], ['lp.p', 'Tank gas line', 'Tank gas line'], ['lp.dp', 'Tank gas meter, differential', 'Tank gas meter']]; },
    state: function (v) { var f = v.flames; return v.items.flare.draw !== 'in' || v.src === 'none' ? '' : f.hpTip === 'flame' ? 'flame at the HP tip' : f.lpTip === 'flame' ? 'flame at the LP tip only' : f.pilot ? 'pilot only' : ''; } }
];
var PAIRS = ['Tree, choke, heater and separator', 'Tanks and flare'], PAIR2 = ['Tree to separator', 'Tanks, flare'];
var OF = {}; CAMS.forEach(function (c, i) { c.items.forEach(function (k) { OF[k] = i; }); });
function low(t) { return DOOR.kit.cad().lower(t); }
function bean(v) { var r = v.reads['ck.bean']; return r && isNum(r.v) ? ', ' + RIG().readText(r) : ''; }
function rate(v, ref, what) { var r = v.reads[ref]; return r && /average/.test(r.note) ? [ref, what + ' rate, 10 min average', what + ', 10 min avg'] : [ref, what + ' rate', what + ' rate']; }      // the meters of the simulator are averages, a linked rate is not
function way(v, k) { var l = v.levels[k]; return !l ? '' : l.filling && l.emptying ? ' fills, empties' : l.filling ? ' fills' : l.emptying ? ' empties' : ''; }
// the side of T-301 that is told first: the one that fills, else the fuller one
function side(v) { var a = v.levels.t301a || {}, b = v.levels.t301b || {}; return b.filling && !a.filling ? 'b' : a.filling ? 'a' : (b.liquid || 0) > (a.liquid || 0) ? 'b' : 'a'; }
// does this part stand in the window: nothing of a neighbour that its window tells of
function shown(c, q) { if (q.eq && has(c.hide.items, q.eq)) return false; if (q.line && !q.eq) return q.line.split(' ').some(function (l) { return !has(c.hide.lines, l); }); return true; }

// ═══ 2 Facts ════════════════════════════════════════════════════════════
var RANK = { alarm: 3, warn: 2, hyd: 1 };
function camOf(a) { var k = a.item || (a.line && RIG().TABLE.lines[a.line] ? RIG().TABLE.lines[a.line].item : ''); return OF[k] === undefined ? -1 : OF[k]; }
// alarms and warnings of a window, the worst first; a pipe or an item that has several stands once for each
function alarmsOf(v, i) { return v.alarms.map(function (a, n) { return [a, n]; }).filter(function (q) { return RANK[q[0].st] && camOf(q[0]) === i; }).sort(function (a, b) { return RANK[b[0].st] - RANK[a[0].st] || worst(a[0]) - worst(b[0]) || a[1] - b[1]; }).map(function (q) { return q[0]; }); }
function worst(a) { return /^[A-Z]+(HH|LL)-/.test(a.tag) ? 0 : 1; }      // high-high before high
// alarms whose tag is a valve or a vessel, and whose state alone does not tell what is wrong
var SAYS = { CARRYOVER: 'water over the weir', GAS_BLOWBY: 'gas goes through to the surge tank', OIL_IN_WATER: 'oil goes out with the water', CUSH_DUMP: 'more cushion water than it passes', SEPBY_RATING: 'bypass above its design pressure' };
var WORD = { HIHI: 'high-high', HI: 'high', LO: 'low', LOLO: 'low-low', BAD: 'no good reading', FLAT: 'does not move', COMMS: 'no contact' };
// one alarm in words, every number through the page: 'PAH-201 52.4 psig, limit 32.0 psig'
function sayAlarm(v, a, o) {
  var R = RIG(), t = v.trips[a.tag], k, x, r; if (a.st === 'hyd') return tagOf(v, a) + ': hydrates can form'; if (SAYS[a.id]) return tagOf(v, a) + ': ' + SAYS[a.id]; if (a.why) return tagOf(v, a) + ': ' + low(a.why);
  if (t) { x = R.limitText(t, o.fmt); return a.tag + (t.from ? ', ' + t.from : '') + (t.v === null ? '' : ' ' + R.tripText(t, o.fmt)) + (x ? ', limit ' + x : '') + (t.latched ? ', latched' : back(t, a.tag) && R.tripText(t, o.fmt) !== x ? ', not reset yet' : ''); }
  if (a.level !== undefined) { r = a.read && R.TABLE.reads[a.read] ? low(R.TABLE.reads[a.read].label) : ''; return String(a.tag).slice(0, 40) + (r ? ', ' + r : '') + (WORD[a.level] ? ' ' + WORD[a.level] : ''); }
  if (a.line) { x = null; for (k in v.runs) if (has(v.runs[k].lines, a.line)) x = v.runs[k]; return R.TABLE.lines[a.line].name + (x && isNum(x.pct) ? ': ' + o.fmt(x.pct, 'percent') + ' of its speed limit' : ': line speed'); }
  for (k in v.valves) if (v.valves[k].tag === a.tag && v.valves[k].sim && !/^ck/.test(k)) return a.tag + ' ' + low(R.valveText(v.valves[k], o.fmt));
  if (a.item && /^CK-/.test(a.tag)) return a.tag + (a.id !== 'CK1_SUBCRIT' && has(v.items[a.item].words, 'LIMITED') ? ' limits the rate' : a.id === 'CK1_SUBCRIT' ? ': subcritical, its rate follows the pressure behind it' : ': see the alarm list');
  if (/^XV-\d+$/.test(a.tag)) return a.tag + 'A and B shut'; return a.tag + ': ' + (a.st === 'alarm' ? 'alarm' : 'warning');
}
function back(t, tag) { return isNum(t.v) && isNum(t.limit) && (/^(PAL|PDAL|LAL|LSL)/.test(tag) ? t.v > t.limit : t.v < t.limit); }      // over the limit no longer, but the switch still stands
function tagOf(v, a) { return a.tag || (a.item ? v.items[a.item].tag : ''); }
// the readings an alarm speaks of
function hot(v) {
  var R = RIG(), T = R.TABLE, out = {}, S = { 'oil bucket': 'lvl.bucket', 'total liquid': 'lvl.v101', water: 'lvl.iface', accumulator: 'lvl.ds101' }; function put(r, st) { if (r && (!out[r] || RANK[st] > RANK[out[r]])) out[r] = st; }
  v.alarms.forEach(function (a) { if (a.st !== 'alarm' && a.st !== 'warn') return; if (a.read) { put(a.read, a.st); return; } var t = v.trips[a.tag], k; if (!t) return; if (t.cat === 'percent') { put(S[t.from] || (/^T-\d+[AB]$/.test(t.from) ? 'lvl.t' + t.from.slice(2).toLowerCase() : ''), a.st); if (/^T-301/.test(t.from)) put('t' + t.from.slice(2).toLowerCase() + '.vol', a.st); } else for (k in T.instruments) if (has(T.instruments[k].trips, a.tag)) T.instruments[k].reads.forEach(function (r) { put(r, a.st); }); }); return out;
}
// the limit that shuts something, for a pressure or a level: the line in its curve
var LIMIT = { 'sep.p': 'PSHH-101', 't201.p': 'PSHH-201', 't202.p': 'PSHH-202' };
function limitOf(v, ref) { var t = v.trips[LIMIT[ref]], l; if (t) return t.limit; if (ref.slice(0, 4) !== 'lvl.') return null; l = v.levels[ref.slice(4)]; if (!l) return null; l = l.marks.filter(function (m) { return m.does === 'trip' && m.at > 0.5; })[0]; return l ? l.at * 100 : null; }
// the state of a window: 'alarm' | 'warn' | 'hyd' | 'ok' | 'none' (nothing of it is measured, so nothing can be said)
function stateOf(v, i, list) { if (list.length) return list[0].st; if (v.src === 'none' || CAMS[i].items.every(function (k) { return v.items[k].draw !== 'in'; })) return 'none'; if (v.src === 'live' && !CAMS[i].items.some(function (k) { return v.items[k].linked; })) return 'none'; return 'ok'; }
function outOf(v, i) { return CAMS[i].items.filter(function (k) { return v.items[k].draw === 'out'; }); }
// what an item that is out leaves: 'V-101 is out: the stream goes to T-201'
function sayOut(v, ids) {
  var by = [], and = function (l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]; }; ids.forEach(function (k) { var i = v.items[k], to = i.to, t = !to ? '' : to === 'gravity' ? 'T-301 drains by gravity' : /vent/.test(to) || k === 'flare' ? 'gas to ' + to : 'flow to ' + to, g = by.filter(function (q) { return q[0] === t; })[0]; if (g) g[1].push(i.tag); else by.push([t, [i.tag]]); });
  return by.map(function (g) { return and(g[1]) + (g[1].length > 1 ? ' are out' : ' is out') + (g[0] ? ', ' + g[0] : ''); }).join('; ');
}
function sayAll(v) { var a = 0, w = 0, h = 0; v.alarms.forEach(function (q) { if (q.st === 'alarm') a++; else if (q.st === 'warn') w++; else if (q.st === 'hyd') h++; }); return [a ? a + (a > 1 ? ' alarms' : ' alarm') : '', w ? w + (w > 1 ? ' warnings' : ' warning') : ''].filter(String).join(', ') || (h ? 'hydrates can form' : 'no alarms'); }

// ═══ 3 Where the windows stand ══════════════════════════════════════════
// tiles(W, H, n, first, o) → [{cam, x, y, w, h, title, img, num, rows: the most readings, grid, low}]. o: {touch, phone, keep: boxes of the page, report, top: height of the row of names}
var BETWEEN = 6;
function tiles(W, H, n, first, o) {
  var top = o.top || 0, cols = n === 4 ? 2 : n === 2 && W >= (H - top) * 1.05 ? 2 : 1, rowsN = n === 4 ? 2 : n === 2 && cols === 1 ? 2 : 1, w = Math.floor((W - BETWEEN * (cols - 1)) / cols), h = Math.floor((H - top - BETWEEN * (rowsN - 1)) / rowsN), out = [], i;
  for (i = 0; i < n; i++) {
    var t = { cam: (first + i) % 4, x: (i % cols) * (w + BETWEEN), y: top + Math.floor(i / cols) * (h + BETWEEN), w: w, h: h }, th = o.phone ? 46 : h < 230 ? 25 : o.report ? 32 : 28; if (cols === 2 && i % 2) t.w = W - t.x;
    var tall = w < 330 || (n === 1 && w < 560 && h > w * 0.9) || (n === 2 && h > w * 1.25), keep = (o.keep || []).filter(function (k) { return k.x < t.x + t.w && k.x + k.w > t.x && k.y < t.y + t.h && k.y + k.h > t.y; })[0];
    if (tall) {      // the numbers between the title and the picture, two in a row
      var rh = clamp(Math.floor((h - th) * 0.17), 56, 96), g = Math.max(1, (t.w >= 300 ? 2 : 1)); t.rows = 4; t.grid = g; t.num = { x: t.x, y: t.y + th, w: t.w, h: rh * Math.ceil(4 / g) }; t.title = { x: t.x, y: t.y, w: t.w, h: th }; t.img = { x: t.x, y: t.y + th + t.num.h, w: t.w, h: h - th - t.num.h };
    } else {
      var nw = Math.round(o.phone ? t.w * 0.47 : n === 1 ? clamp(t.w * 0.27, 200, o.report ? 460 : 340) : clamp(t.w * 0.33, 140, 260)), nh = h; if (keep && keep.x + keep.w > t.x + t.w - nw) nh = Math.max(110, keep.y - t.y - 4); t.grid = 1; t.num = { x: t.x + t.w - nw, y: t.y, w: nw, h: nh, all: h }; t.title = { x: t.x, y: t.y, w: t.w - nw, h: th }; t.img = { x: t.x, y: t.y + th, w: t.w - nw, h: h - th };
      if (o.phone) { t.title.w = t.w; t.num.y += th; t.num.h = Math.max(100, nh - th); t.num.all = h - th; nh = t.num.h; }      // the way to the next camera goes over the whole width
      t.rows = nh / 5 >= 66 ? 5 : nh / 4 >= 35 ? 4 : 3;
    }
    t.low = t.num.h / (t.grid === 1 ? t.rows : 2) < 64; var y1 = t.img.h - 10; if (keep) { var a = Math.max(0, Math.min(keep.x + keep.w, t.img.x + t.img.w) - Math.max(keep.x, t.img.x)); if (a > t.img.w * 0.3 && keep.y > t.img.y) y1 = Math.min(y1, keep.y - t.img.y + (o.phone ? Math.round(keep.h * 0.55) : -4)); }      // on a phone the ground at the foot may run under it, else the spread gets too small
    t.room = { x0: 10, y0: t.img.h > 190 ? 22 : 12, x1: t.img.w - 10, y1: Math.max(40, y1) }; out.push(t);
  }
  return out;
}

// ═══ 4 What is written ══════════════════════════════════════════════════
function cut(t, w, s, weight, m) { if (m(t, s, weight) <= w) return t; while (t.length > 1 && m(t + '…', s, weight) > w) t = t.slice(0, -1); return t.replace(/[\s,]+$/, '') + '…'; }
// the sign of a state: its colour and its form
function sign(st, x, y, r) {
  if (st === 'alarm') return [['p', 'M' + (x - r) + ' ' + (y - r) + 'h' + 2 * r + 'v' + 2 * r + 'h' + -2 * r + 'Z', RED, '', 0], ['r', x - 1, y - r * 0.62, 2, r * 0.78, '#ffffff', '', 0], ['r', x - 1, y + r * 0.42, 2, 2, '#ffffff', '', 0]];
  if (st === 'warn') return [['p', 'M' + x + ' ' + (y - r - 1) + 'L' + (x + r + 1.5) + ' ' + (y + r) + 'L' + (x - r - 1.5) + ' ' + (y + r) + 'Z', '#f2a900', '#7a4d00', 1]];
  var c = st === 'ok' ? '#1f8a4c' : st === 'hyd' ? '#1565c0' : ''; return [['p', 'M' + (x - r + 0.5) + ' ' + y + 'a' + (r - 0.5) + ' ' + (r - 0.5) + ' 0 1 0 ' + (2 * r - 1) + ' 0a' + (r - 0.5) + ' ' + (r - 0.5) + ' 0 1 0 ' + (1 - 2 * r) + ' 0Z', c || '#ffffff', c ? '' : '#6d767d', c ? 0 : 1.6]];
}
var SAY = { alarm: 'alarm', warn: 'warning', hyd: 'hydrates can form', ok: 'no alarm', none: 'nothing measured here' };
// one reading or a pair as the page writes it: {v, u, st: 'alarm' | …, off}
function valueOf(view, ref, o, warm) {
  var L = DOOR.kit.cad(), one = Array.isArray(ref) ? ref : [ref], c = one.map(function (r) { return L.cell(view, r, o); }), st = one.reduce(function (a, r) { return warm[r] && (!a || RANK[warm[r]] > RANK[a]) ? warm[r] : a; }, ''), k = view.reads[one[0]], off = one.every(function (r) { return !view.reads[r] || view.reads[r].v === null; });
  if (off) return { v: '—', u: !k ? '' : { none: 'not linked', nodata: 'no data yet', bad: 'bad reading', init: 'waiting' }[k.q] || '', st: st, off: true };
  if (one.length === 1) return { v: c[0].v, u: String(c[0].u || '').replace(' average', ''), st: st }; return { v: c[0].v, v2: c[1] ? c[1].v : '—', u: c[1] && c[1].u || c[0].u, st: st };
}
// the readings of a window: the first ones that this spread has; with Modbus data the linked ones come first, and at least three stand there, so that it is seen what is missing
function rowsOf(view, i, most, warm) { var all = readsOf(view, i), L = firstOf(view, all, most), more; warm = warm || hot(view); function isHot(q) { return [].concat(q[0]).some(function (r) { return !!warm[r]; }); }
  more = all.filter(function (q) { return L.indexOf(q) < 0 && isHot(q); }); if (!more.length) return L; L = L.slice(); more.forEach(function (q) { for (var k = L.length - 1; k >= 0; k--) if (!isHot(L[k])) { L[k] = q; return; } }); return all.filter(function (q) { return L.indexOf(q) >= 0; }); }      // a reading in alarm is always among them
function readsOf(view, i) { return CAMS[i].reads(view).filter(function (q) { return [].concat(q[0]).every(function (r) { return !!view.reads[r]; }); }); }
function firstOf(view, all, most) {
  if (view.src !== 'live') return all.slice(0, most);
  var on = all.filter(function (q) { return [].concat(q[0]).some(function (r) { return view.reads[r].q !== 'none'; }); }), n = on.length >= 3 ? on.slice(0, most) : on.concat(all.filter(function (q) { return on.indexOf(q) < 0; })).slice(0, Math.min(3, most)); return all.filter(function (q) { return n.indexOf(q) >= 0; });
}
var LEAST = { percent: 6, temperature: 4, gasRate: 0.05, volume: 2, pressureTank: 2, pressureG: 2 };
// the curve of one or two readings in the box b. past(ref) → points or null
function curves(view, refs, b, x) {
  var K = DOOR.kit, D = [], P = refs.map(function (r) { var p = x.past(r), v = view.reads[r] ? view.reads[r].v : null; return p ? p.filter(function (q) { return q.t < -1e-6; }).concat(isNum(v) ? [{ t: 0, v: v }] : []) : null; }), cat = view.reads[refs[0]].cat, lim = refs.length === 1 ? limitOf(view, refs[0]) : null, r0 = refs[0], warm = x.warm[r0] === 'alarm';
  var all = [].concat.apply([], P.map(function (p) { return p || []; })), s = K.span(all, LEAST[cat]); if (P.every(function (p) { return !p || p.filter(function (q) { return isNum(q.v); }).length < 2; })) { var t0 = ['Nothing is kept of this reading yet', 'no record yet', 'no record'].filter(function (t) { return x.measure(t, 11, 400) <= b.w; })[0]; return { none: true, D: t0 && b.h > 11 ? [['t', b.x, b.y + b.h / 2 + 4, t0, 11, 400, '#5d676e', 'start']] : [] }; }
  if (isNum(lim) && warm) { s = { lo: Math.min(s.lo, lim), hi: Math.max(s.hi, lim) }; }
  if (isNum(lim) && lim >= s.lo && lim <= s.hi) { var y = Math.round((b.y + b.h - (lim - s.lo) / (s.hi - s.lo) * b.h) * 10) / 10, dash = '', k; for (k = 0; k + 5 <= b.w; k += 9) dash += 'M' + (b.x + k) + ' ' + y + 'h5'; D.push(['p', dash, '', RED, 1.2]); }
  P.forEach(function (p, n) { if (!p) return; D = D.concat(K.T.curve({ x: b.x, y: b.y, w: b.w, h: b.h, pts: K.thin(p, Math.max(36, Math.round(b.w * (b.w > 200 ? 0.8 : 0.6)))), t0: -x.span, t1: 0, lo: s.lo, hi: s.hi, col: n ? TEAL : BLUE, width: x.report ? 1.8 : b.w < 120 ? 1.3 : 1.6, base: !n }).D); });
  return { D: D, lo: s.none ? null : Math.min.apply(null, all.filter(function (q) { return isNum(q.v) && q.t >= -x.span; }).map(function (q) { return q.v; })), hi: s.none ? null : Math.max.apply(null, all.filter(function (q) { return isNum(q.v) && q.t >= -x.span; }).map(function (q) { return q.v; })) };
}
// a cell with one reading. x: {o, measure, past, span, warm, report}
function cellOf(view, q, b, x, small, k) {
  var T = DOOR.kit.T, m = x.measure, D = [], pad = b.w < 170 ? 8 : 14, w = b.w - 2 * pad, v = valueOf(view, q[0], x.o, x.warm), bad = v.st === 'alarm' || v.st === 'warn', ls = k.label, vs = small ? k.lowValue : k.value, us = k.unit, name = m(q[1], ls, 400) <= w ? q[1] : cut(q[2], w, ls, 400, m), px = b.x + pad, ink = v.st === 'alarm' ? RED : v.st === 'warn' ? '#8a4f00' : v.off ? '#5d676e' : INK, y, c, refs = [].concat(q[0]);
  if (bad) D.push(['r', b.x + 1, b.y + 1, 4, b.h - 2, v.st === 'alarm' ? RED : '#f2a900', '', 0]); D.push(T.text(px, b.y + (small ? 5 : 9), name, { size: ls }));
  y = b.y + (small ? 5 + ls * 1.2 + 2 : 9 + ls * 1.25 + 3); var at = px; function put(t, s, weight, col) { D.push(['t', at, y + vs * 0.86, t, s, weight, col, 'start']); at += m(t, s, weight); }
  put(v.v, vs, 600, v.v2 !== undefined ? (bad ? ink : BLUE) : ink); if (v.v2 !== undefined) { at += 4; put('/', vs, 400, SOFT); at += 4; put(v.v2, vs, 600, bad ? ink : TEAL); } if (v.u) { at += 5; put(cut(v.u.replace(/^\s+/, ''), px + w - at, us, 400, m), us, 400, v.off ? '#5d676e' : SOFT); }
  if (small && k.side) { var cb = { x: Math.max(px + k.col, at + 8), y: b.y + 5 + ls * 1.3 + 2 }; cb.w = px + w - cb.x - 4; cb.h = b.y + b.h - 8 - cb.y; if (cb.w > 34 && cb.h > 9 && !v.off) D = D.concat(curves(view, refs, cb, x).D); }
  else { var top = y + vs * 1.12 + (small ? 3 : 5), axis = b.h > 118 ? 17 : 0, B = { x: px, y: top, w: w - 4, h: b.y + b.h - (small ? 7 : 11) - axis - top }; if (B.h > 9 && (!v.off || x.past(refs[0]))) { c = curves(view, refs, B, x); D = D.concat(c.D);
    if (axis && !c.none) { D.push(['t', B.x, B.y + B.h + 15, x.ago, 11, 400, '#5d676e', 'start'], ['t', B.x + B.w, B.y + B.h + 15, 'now', 11, 400, '#5d676e', 'end']); }
    if (!c.none && isNum(c.lo) && c.hi > c.lo) { var cat = view.reads[refs[0]].cat, dg = RIG().steady(view.reads[refs[0]].v, cat, x.o.fmt), a = String(x.o.fmtParts(c.lo, cat, dg).v), z = String(x.o.fmtParts(c.hi, cat, dg).v), t = a + ' to ' + z; if (a !== z && at + 14 + m(t, 11, 400) <= px + w) D.push(['t', px + w, y + vs * 0.86, t, 11, 400, '#5d676e', 'end']); } } }
  return D;
}
// title, notes and numbers of a window. x.split: the readings go into x.cells, one list each, so that a reading that changes its form does not move the others
function chrome(view, t, x, nav) {
  var c = CAMS[t.cam], m = x.measure, D = [], T = t.title, N = t.num, list = alarmsOf(view, t.cam), st = stateOf(view, t.cam, list), big = T.h >= 30, fs = x.report ? 15 : 14, tint = st === 'alarm' ? '#fdeceb' : st === 'warn' ? '#fff5dc' : '#fafbfb', mid = T.y + T.h / 2;
  if (nav) {      // a phone: the name in the middle between the two ways on, and which of the four it is
    var ww = m(c.name, 15, 600), X = T.x + T.w / 2; D.push(['r', T.x, T.y, T.w, T.h, tint, '', 0]); D = D.concat(sign(st, X - ww / 2 - 13, T.y + 17, 5)); D.push(['t', X, T.y + 22, c.name, 15, 600, INK, 'middle']); for (var k = 0; k < 4; k++) D.push(['p', 'M' + (X - 24 + k * 13) + ' ' + (T.y + 35) + 'a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0Z', k === t.cam ? '#3f4a53' : '#ffffff', '#6d767d', 1.2]);
    [[T.x + 23, 1], [T.x + T.w - 23, -1]].forEach(function (q) { D.push(['p', 'M' + (q[0] + 4 * q[1]) + ' ' + (mid - 8) + 'L' + (q[0] - 4 * q[1]) + ' ' + mid + 'L' + (q[0] + 4 * q[1]) + ' ' + (mid + 8), '', INK, 2.2]); });
  } else {
    D.push(['r', T.x, T.y, T.w, T.h, tint, '', 0]); D = D.concat(sign(st, T.x + 15, mid, 5)); var right = T.x + T.w - (x.report ? 12 : 30), n0 = cut(c.name, right - T.x - 27, fs, 600, m), s = c.state(view, x.o), at = T.x + 27 + m(n0, fs, 600); D.push(['t', T.x + 27, mid + fs * 0.36, n0, fs, 600, INK, 'start']);
    if (s && !(list.length && sayAlarm(view, list[0], x.o) === s) && at + 14 + m(s, 12.5, 400) <= right) D.push(['t', right, mid + 4.5, s, 12.5, 400, SOFT, 'end']);
    if (!x.report) { var g = T.x + T.w - 20, q = t.large ? 'M' + (g + 4.5) + ' ' + (mid - 6) + 'v4.5h-4.5M' + (g + 7.5) + ' ' + (mid + 1.5) + 'h4.5M' + (g + 7.5) + ' ' + (mid + 6) + 'v-4.5' : 'M' + g + ' ' + (mid - 1.5) + 'v-4.5h4.5M' + (g + 11) + ' ' + (mid + 1.5) + 'v4.5h-4.5M' + g + ' ' + (mid - 6) + 'l4.5 4.5M' + (g + 11) + ' ' + (mid + 6) + 'l-4.5 -4.5'; if (t.large) q = 'M' + g + ' ' + (mid - 1) + 'h4.5v-4.5M' + (g + 11.5) + ' ' + (mid + 1.5) + 'h-4.5v4.5M' + (g + 4.5) + ' ' + (mid - 1) + 'l-4.5 -4.5M' + (g + 7) + ' ' + (mid + 1.5) + 'l4.5 4.5'; D.push(['p', q, '', '#5d676e', 1.5]); }
  }
  D.push(['p', 'M' + T.x + ' ' + (T.y + T.h - 0.5) + 'h' + T.w, '', '#b9c0c5', 1]);
  // what is wrong and what is out, in one line each over the picture
  var y = t.img.y, notes = [], out = outOf(view, t.cam), room = t.img.h > 330 ? 3 : t.img.h > 200 ? 2 : 1, w = t.img.w, ice = list.filter(function (a) { return a.st === 'hyd'; }); if (ice.length > 1) { list = list.filter(function (a) { return a.st !== 'hyd'; }).concat({ st: 'hyd', all: ice }); } list.slice(0, out.length && room > 1 ? room - 1 : room).forEach(function (a, i, L) { var rest = i === L.length - 1 ? list.length - L.length : 0; notes.push([a.st, a.all ? a.all.map(function (q) { return tagOf(view, q); }).join(', ') + ': hydrates can form' : sayAlarm(view, a, x.o), rest ? '+' + rest : '']); }); if (out.length && (notes.length < room || !notes.length)) { var full = sayOut(view, out); notes.push(['out', m(full, 12, 600) <= w - 18 ? full : out.map(function (k) { return view.items[k].tag; }).join(', ') + ' out', '']); }
  notes.forEach(function (q) { var h = 20, r = q[2] ? m(q[2], 12, 600) + 8 : 0; if (m(q[1], 12, 600) > w - 18 - r) q[1] = q[1].replace(/^SDV-101 shut, tripped/, 'Tripped'); D.push(['r', t.img.x, y, w, h, q[0] === 'alarm' ? RED : q[0] === 'warn' ? '#f2a900' : q[0] === 'hyd' ? '#1565c0' : '#e6eaec', '', 0], ['t', t.img.x + 9, y + 14.2, cut(q[1], w - 18 - r, 12, 600, m), 12, 600, q[0] === 'alarm' || q[0] === 'hyd' ? '#ffffff' : INK, 'start']); if (r) D.push(['t', t.img.x + w - 9, y + 14.2, q[2], 12, 600, q[0] === 'warn' ? INK : '#ffffff', 'end']); y += h + 1; }); t.noted = y - t.img.y;
  // the numbers
  D.push(['r', N.x, N.y, N.w, N.all || N.h, '#ffffff', '', 0]); var rows = rowsOf(view, t.cam, t.rows, x.warm), g1 = t.grid, nr = g1 === 1 ? Math.max(rows.length, 1) : Math.ceil(t.rows / g1), rh = N.h / nr, cw = N.w / g1, small = rh < 80 && cw >= 120, kk = { label: rh < 42 || cw < 170 ? 11.5 : x.report ? 14 : 12.5, value: rh > 130 ? 26 : rh > 84 ? 21 : 18, lowValue: rh < 42 ? 14 : 16, unit: rh > 84 && cw > 170 ? 13 : 12, col: 0 };
  if (small) { rows.forEach(function (q) { var v = valueOf(view, q[0], x.o, x.warm); kk.col = Math.max(kk.col, m(v.v + (v.v2 !== undefined ? ' / ' + v.v2 : ''), kk.lowValue, 600) + m(v.u || '', kk.unit, 400) + 16); }); kk.side = rh < 58 || (rh < 70 && cw - 2 * (cw < 170 ? 8 : 14) - kk.col > 70); kk.col = Math.min(kk.col, cw * 0.56); }
  if (!rows.length) D.push(['t', N.x + (cw < 170 ? 8 : 14), N.y + 22, m('Its items are out: no readings', 12, 400) < N.w - 24 ? 'Its items are out: no readings' : 'No readings: out', 12, 400, '#5d676e', 'start']);
  rows.forEach(function (q, i) { var b = { x: N.x + (i % g1) * cw, y: N.y + Math.floor(i / g1) * rh, w: cw, h: rh }; if (i >= g1) D.push(['p', 'M' + b.x + ' ' + (Math.round(b.y) + 0.5) + 'h' + b.w, '', RULE, 1]); if (i % g1) D.push(['p', 'M' + (Math.round(b.x) + 0.5) + ' ' + b.y + 'v' + b.h, '', RULE, 1]); x.cells = x.cells || []; if (x.split) x.cells.push(cellOf(view, q, b, x, small, kk)); else D = D.concat(cellOf(view, q, b, x, small, kk)); });
  D.push(['p', t.grid === 1 && N.x > t.x ? 'M' + (N.x + 0.5) + ' ' + N.y + 'V' + (t.y + t.h) : 'M' + t.x + ' ' + (N.y + N.h - 0.5) + 'h' + t.w, '', '#b9c0c5', 1]); D.push(['r', t.x + 0.5, t.y + 0.5, t.w - 1, t.h - 1, '', x.look === t.cam ? BLUE : st === 'alarm' ? RED : EDGE, x.look === t.cam || st === 'alarm' ? 1.6 : 1]);
  return D;
}
// signs in the picture: the tag of what is out or in alarm; in a large picture the tag of every item that carries no plate of its own
var PLATE = { heater: 1, separator: 1 };
function signs(view, t, x, w, cam) {
  var c = CAMS[t.cam], L = [], big = t.img.w >= 520, I = t.img, C = RIG().COLOURS.states;
  c.items.forEach(function (k) {
    var i = view.items[k], bad = i.status === 'alarm' || i.status === 'warn', P, p, at, b, s = 11.5; if (i.draw === 'absent' || (k === 'lp' && !bad) || !(bad || i.draw === 'out' || (big && !PLATE[k]))) return; P = w.placeOf(k); if (!P.length) return; at = DOOR.kit.cad().lay(w.view).place[k][2]; p = w.project(cam, I.w, I.h, at); if (p.behind || p.x < 4 || p.y < 4 || p.x > I.w - 4 || p.y > I.h - 4) return;
    var text = i.tag + (i.draw === 'out' ? ' out' : ''); b = Math.ceil(x.measure(text, s, 600)) + (bad ? 26 : 12); L.push({ px: p.x, py: p.y, w: b, h: 20, prio: bad ? 0 : i.draw === 'out' ? 1 : 2, text: text, st: bad ? i.status : i.draw === 'out' ? 'out' : '', s: s });
  });
  if (!L.length) return []; DOOR.kit.cad().spots(L, { x0: 4, y0: (t.noted || 0) + 4, x1: I.w - 4, y1: t.room.y1 + 6 }, { keep: x.keepIn || [] }); var D = [];
  L.forEach(function (q) { if (!q.ok) return; var X = I.x + q.x, Y = I.y + q.y, col = q.st === 'alarm' ? RED : q.st === 'warn' ? '#9a5b00' : '#3c444b'; if (q.lead) D.push(['p', 'M' + (I.x + q.px).toFixed(1) + ' ' + (I.y + q.py).toFixed(1) + 'l' + q.lead[0].toFixed(1) + ' ' + q.lead[1].toFixed(1), '', col, 1.2]); D.push(['r', X, Y, q.w, q.h, q.st === 'out' ? '#eef0f1' : '#ffffff', col, q.st === 'alarm' || q.st === 'warn' ? 1.6 : 1]); if (C[q.st] && (q.st === 'alarm' || q.st === 'warn')) D = D.concat(sign(q.st, X + 11, Y + 10, 4.5)); D.push(['t', X + (q.st === 'alarm' || q.st === 'warn' ? 21 : 6), Y + 14.2, q.text, q.s, 600, q.st === 'alarm' ? RED : INK, 'start']); });
  return D;
}

// ═══ 5 The picture ══════════════════════════════════════════════════════
var AIM = 0.62, HOLD = 8;      // seconds a camera takes to its new place, and stays with an item at least, so that an alarm that comes and goes does not swing it
function own(cx) {
  var K = DOOR.kit, L = K.cad(), o = cx.o, F = cx.F, stage = F.stage, doc = stage.ownerDocument, cv = doc.createElement('canvas'), svg = doc.createElementNS(L.NS, 'svg'), gBack = doc.createElementNS(L.NS, 'g'), gSign = doc.createElementNS(L.NS, 'g'), bar = doc.createElement('div'), w = null, over = false;
  var S = cx.S, box = { w: 0, h: 0 }, list = [], cams = {}, btns = [], names = [], keep = [], dDraw = true, dText = true, moving = false, reduced = o.reducedMotion === true, tDraw = -1e9, tText = -1e9, ratio = 0, wish = 'auto', slow = 0, kept = {}, seenAlarms = null, drag = null, stats = { drawCalls: 0, triangles: 0, draws: 0, ms: 0 };
  cv.className = 'wts3d-canvas cams-cv'; cv.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'cams-ov'); svg.setAttribute('role', 'group'); svg.setAttribute('aria-label', 'Readings of the cameras'); svg.appendChild(gBack); svg.appendChild(gSign); bar.className = 'cams-bar'; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'Which camera'); stage.appendChild(cv); stage.appendChild(svg); stage.appendChild(bar);
  cx.atEnd(function () { over = true; if (w) w.end(); [cv, svg, bar].concat(btns).forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); });
  function n() { return +cx.val.n; }
  function phone() { return box.w < 560 && box.h >= box.w * 0.7; }
  function now() { return G.performance && G.performance.now ? G.performance.now() : Date.now(); }
  function best() { var r = Math.min(1.5, Math.max(1, G.devicePixelRatio || 1)); return wish === 'low' ? 1 : wish === 'high' ? 1.5 : r; }
  var pen = null; function exact(t, s, weight) { pen = pen || doc.createElement('canvas').getContext('2d'); pen.font = (weight || 400) + ' ' + s + 'px ' + L.FONT; var q = pen.measureText(String(t)); return q && q.width > 0 ? q.width : String(t).length * s * 0.56; }      // for the report: its figures are not all as wide as each other
  // ── the past, looked up again when a new point can be there: every half percent of the time that is shown, and in a fast run at most twice a second ──
  function span() { return cx.val.time === 'short' ? 600 : 3600; }
  function past(ref) { var v = cx.view(), t = v.src === 'live' ? (v.page.at || 0) / (v.page.at > 1e11 ? 1000 : 1) : v.page.t || 0, q = kept[ref], s = span(), r = now(); if (!q || q.s !== s || t < q.t || t - q.t > s / 10 || (t - q.t > s / 200 && r - q.r > 500)) q = kept[ref] = { s: s, t: t, r: r, p: K.thin(K.past(o, ref, s), 240) }; if (!q.p.length) return null; var d = t - q.t; return d > 0 ? q.p.map(function (a) { return { t: a.t - d, v: a.v }; }).filter(function (a) { return a.t >= -s; }) : q.p; }
  function ctx(report) { return { o: { fmt: o.fmt, fmtParts: o.fmtParts, units: o.units }, measure: F.measure, past: past, span: span(), ago: span() === 600 ? '10 min ago' : '1 h ago', warm: hot(cx.view()), report: report, look: report ? -1 : S.look }; }
  // ── cameras ──
  function points(i) { var c = CAMS[i], v = w.view, P = []; c.items.forEach(function (k) { if (k !== 'lp' && k !== 'pump' && v.items[k].draw !== 'absent') P = P.concat(w.placeOf(k)); }); if (c.id === 'flare') P = P.concat(P.slice(0, 1).map(function (q) { return [q[0] + 0.8, 9.4, q[2] + 0.8]; }), [[P[0][0] - 1.6, 0, P[0][2] + 0.8]]); return P; }
  function lineBox(line) { var c = L.middle(w.view, line), P = [], k; if (!c) return []; for (k = 0; k < 8; k++) P.push([c[0] + (k & 1 ? 1.5 : -1.5), Math.max(0, c[1] + (k & 2 ? 0.9 : -0.9)), c[2] + (k & 4 ? 0.8 : -0.8)]); return P; }
  function fitOf(t, aim) {
    var c = CAMS[t.cam], P = aim ? aim.item ? w.view.items[aim.item].draw === 'in' ? w.placeOf(aim.item) : [] : lineBox(aim.line) : [], r = t.room, m; if (!P.length) { P = points(t.cam); aim = null; } if (!P.length) return null; if (aim) { var big = P[7][1] - P[0][1] > 3.6 || P[7][0] - P[0][0] > 5; m = [(r.x1 - r.x0) * (big ? 0.05 : 0.13), (r.y1 - r.y0) * (big ? 0.03 : 0.13)]; r = { x0: r.x0 + m[0], y0: r.y0 + m[1] + (big ? 0 : 10), x1: r.x1 - m[0], y1: r.y1 - m[1] }; }
    var a = w.around(P, c.az, c.el, c.fov, t.img.w, t.img.h, r); a.pivot = [0, 1, 2].map(function (k) { return P.reduce(function (s, p) { return s + p[k]; }, 0) / P.length; }); return a;
  }
  function same(a, b) { return a && b && Math.abs(a.az - b.az) + Math.abs(a.el - b.el) + Math.abs(a.fov - b.fov) + Math.abs(a.eye[0] - b.eye[0]) + Math.abs(a.eye[1] - b.eye[1]) + Math.abs(a.eye[2] - b.eye[2]) < 1e-3; }
  function mix(a, b, k) { return { eye: a.eye.map(function (q, i) { return q + (b.eye[i] - q) * k; }), az: a.az + (b.az - a.az) * k, el: a.el + (b.el - a.el) * k, fov: a.fov + (b.fov - a.fov) * k, pivot: b.pivot }; }
  // where each camera has to stand now; jump = at once (another size, another spread, the user asks for less motion)
  function aimAll(jump) {
    if (!w || w.busy || !w.view) return; list.forEach(function (t) { var q = cams[t.cam] || (cams[t.cam] = {}), sig = [t.img.w, t.img.h, t.room.x1, t.room.y1, t.room.y0, w.view.key, w.view.items.heaterChoke.pos].join(), to; if (q.user && q.sig === sig && !jump) return; if (q.user && q.sig !== sig) { q.user = false; } to = fitOf(t, q.aim); if (!to) return; if (!q.at || jump || reduced || q.sig !== sig) { q.at = to; q.way = null; dDraw = true; } else if (!same(q.way ? q.way.to : q.at, to)) { q.way = { from: q.at, to: to, k: 0 }; moving = true; } q.sig = sig; });
  }
  function step(s) { var any = false; Object.keys(cams).forEach(function (i) { var q = cams[i]; if (!q.way) return; q.way.k = Math.min(1, q.way.k + Math.max(0.001, s) / AIM); var k = q.way.k; q.at = mix(q.way.from, q.way.to, k * k * (3 - 2 * k)); if (k >= 1) { q.at = q.way.to; q.way = null; } else any = true; dDraw = true; }); moving = any; if (!any) dText = true; }
  // an alarm turns the camera of its window to the item. The newest of the worst; when it has gone the camera goes back, not before HOLD seconds
  function follow(v, first) {
    var on = v.alarms.filter(function (a) { return (a.st === 'alarm' || a.st === 'warn') && camOf(a) >= 0; }), ids = on.map(function (a) { return a.id + '|' + a.tag; }), fresh = seenAlarms ? on.filter(function (a, i) { return !has(seenAlarms, ids[i]); }) : on; seenAlarms = ids;
    if (cx.val.turn !== 'turn') return; var t = now(), top = null;
    CAMS.forEach(function (c, i) { var q = cams[i] || (cams[i] = {}), mine = alarmsOf(v, i).filter(function (a) { return a.st !== 'hyd'; }), a = fresh.filter(function (f) { return mine.indexOf(f) >= 0 && f.st === mine[0].st; })[0] || (q.by && mine.filter(function (f) { return f.id === q.by && f.st === mine[0].st; })[0]) || mine[0]; if (a) { if (q.by !== a.id) { q.by = a.id; q.since = t; q.user = false; } q.aim = a.item && v.items[a.item].draw === 'in' ? { item: a.item } : a.line ? { line: a.line } : null; q.gone = 0; } else if (q.by) { if (t - q.since > HOLD * 1000) { q.by = ''; q.aim = null; } } });
    fresh.forEach(function (a) { var k = RANK[a.st] * 2 - (a.item === 'esd' ? 1 : 0); if (!top || k > top.k) top = { a: a, k: k }; });      // of a trip the cause goes before SDV-101, which only follows it
    if (top && n() < 4) go(camOf(top.a), true); aimAll();
  }
  // ── which windows ──
  function first() { return n() === 4 ? 0 : n() === 2 ? S.at - S.at % 2 : S.at; }
  function go(i, quiet) { i = (i + 4) % 4; if (n() < 4 && (n() === 1 ? S.at !== i : S.at - S.at % 2 !== i - i % 2)) { S.at = i; place(); } else S.at = i; if (!quiet) dText = true; }
  // more pictures than fit are not offered, and the switch says how many there are; with more room the choice of the user is back
  function fits() { S.most = box.w >= 700 && box.h >= 300 ? 4 : box.w >= 560 || (box.w >= 330 && box.h >= 620) ? 2 : 1; if (n() > S.most) { S.want = S.want || cx.val.n; cx.val.n = String(S.most); } else if (S.want && +S.want <= S.most) { cx.val.n = S.want; S.want = ''; } F.show(); }
  function place() {
    if (box.w < 2 || box.h < 2) return; var ph = n() === 1 && phone(), top = n() === 4 || ph ? 0 : F.touch ? 46 : 34; names0(top); list = tiles(box.w, box.h, n(), first(), { touch: F.touch, phone: ph, keep: keep, top: top }); list.forEach(function (t) { t.large = n() === 1 && S.most > 1; }); S.nav = ph;
    while (btns.length < list.length + (ph ? 2 : 0)) btns.push(button()); btns.forEach(function (b, i) { var t = list[i], k = i - list.length; b.style.display = t || (ph && k < 2) ? '' : 'none'; if (t) { b.className = 'cams-w'; b._cam = t.cam; b._to = 0; b.style.left = t.x + 'px'; b.style.top = t.y + 'px'; b.style.width = t.w + 'px'; b.style.height = t.h + 'px'; } else if (ph && k < 2) { b.className = 'cams-go'; b._to = k ? 1 : -1; b.style.left = (k ? box.w - 46 : 0) + 'px'; b.style.top = '0px'; b.style.width = '46px'; b.style.height = '46px'; b.setAttribute('aria-label', k ? 'Next camera' : 'Previous camera'); b.title = k ? 'Next camera' : 'Previous camera'; stage.appendChild(b); } });
    put(svg, 'width', box.w); put(svg, 'height', box.h); if (w) aimAll(); dDraw = dText = true;
  }
  function put(e, k, v) { v = String(v); if (e.getAttribute(k) !== v) e.setAttribute(k, v); }
  // the row of names, with fewer than four pictures: each with the sign of its state, so that an alarm behind the picture is seen
  function names0(top) {
    bar.style.display = top ? '' : 'none'; bar.style.height = top + 'px'; if (!top) return; var two = n() === 2, m = F.measure, texts = two ? PAIRS : CAMS.map(function (c) { return c.name; }); if (texts.reduce(function (a, t) { return a + m(t, 13, 600) + 46; }, 0) > box.w) texts = two ? PAIR2 : ['Tree', 'Separator', 'Tanks', 'Flare'];
    texts.forEach(function (t, i) { var b = names[i]; if (!b) { b = names[i] = doc.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.appendChild(doc.createElement('i')); b.appendChild(doc.createElement('span')); b.addEventListener('click', function () { S.at = n() === 2 ? i * 2 : i; place(); }); bar.appendChild(b); } b.style.display = ''; if (b.lastChild.textContent !== t) b.lastChild.textContent = t; var on = two ? first() === i * 2 : first() === i; put(b, 'aria-selected', on); b.tabIndex = on ? 0 : -1; }); names.slice(texts.length).forEach(function (b) { b.style.display = 'none'; });
  }
  bar.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, k = n() === 2 ? 2 : 4, i; if (/^Arrow|^Home$|^End$|^Enter$|^ $/.test(e.key)) e.stopPropagation(); if (!d) return; e.preventDefault(); i = (names.indexOf(doc.activeElement) + d + k) % k; S.at = k === 2 ? i * 2 : i; place(); names[i].focus({ preventScroll: true }); });
  // ── a window is a button: a press makes it large, another press brings the others back; pulled, it turns the camera ──
  function button() { var b = doc.createElement('button'); b.type = 'button'; b.addEventListener('pointerdown', down); b.addEventListener('pointermove', pull); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('click', function (e) { if (b._to) { go(S.at + b._to); place(); return; } if (drag === 'was' && e.detail !== 0) { drag = null; return; } drag = null; press(b._cam); }); b.addEventListener('keydown', key); b.addEventListener('focus', function () { if (!b._to && visible(b)) { S.look = b._cam; dText = true; } }); b.addEventListener('blur', function () { if (S.look === b._cam) { S.look = -1; dText = true; } }); stage.insertBefore(b, bar); return b; }
  function visible(b) { try { return b.matches(':focus-visible'); } catch (e) { return false; } }
  function press(i) { if (n() === 1) { if (!S.back) { if (S.most < 2) return; S.back = S.most >= 4 ? '4' : '2'; } cx.val.n = S.back; S.back = ''; S.at = i; } else { S.back = cx.val.n; cx.val.n = '1'; S.at = i; } F.show(); held(i); }
  // the windows anew, and the keyboard stays with the window it was at: a button that goes would take it out of the picture
  function held(i) { var was = btns.indexOf(doc.activeElement) >= 0; place(); if (!was) return; var l = btns.filter(function (q) { return !q._to && q.style.display !== 'none'; }), b = l.filter(function (q) { return q._cam === i; })[0] || l[0]; if (b && doc.activeElement !== b) b.focus({ preventScroll: true }); }
  function down(e) { if (this._to || (e.button && e.button > 0)) return; drag = { b: this, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, on: false, touch: e.pointerType === 'touch' }; }
  function pull(e) { if (!drag || !drag.b || drag.b !== this) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.on) { if (Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 7) return; drag.on = true; try { this.setPointerCapture(e.pointerId); } catch (x) {} } drag.x = e.clientX; drag.y = e.clientY; turn(this._cam, -dx * 0.35, drag.touch ? 0 : dy * 0.25); }
  function up() { if (drag && drag.on) drag = 'was'; else if (drag !== 'was') drag = null; }
  function turn(i, daz, del, f) {
    var q = cams[i], c = q && q.at; if (!c || !c.pivot) return; q.way = null; var b0 = w.basis(c.az, c.el), d = [0, 1, 2].map(function (k) { return c.eye[k] - c.pivot[k]; }), a = [b0.x, b0.y, b0.z].map(function (v) { return d[0] * v[0] + d[1] * v[1] + d[2] * v[2]; }), az = c.az + (daz || 0), el = clamp(c.el + (del || 0), 3, 80), b = w.basis(az, el), z = clamp(a[2] / (f || 1), 3, 90), r = z / a[2]; a = [a[0] * r, a[1] * r, z];
    q.at = { az: az, el: el, fov: c.fov, pivot: c.pivot, eye: [0, 1, 2].map(function (k) { return c.pivot[k] + b.x[k] * a[0] + b.y[k] * a[1] + b.z[k] * a[2]; }) }; q.at.eye[1] = Math.max(0.25, q.at.eye[1]); q.user = true; dDraw = dText = true;
  }
  function key(e) {
    var k = e.key, i = this._cam, d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[k]; if (k === 'Enter' || k === ' ') { e.stopPropagation(); return; } if (this._to || e.ctrlKey || e.metaKey || e.altKey) return;
    if (d) turn(i, d[0], d[1]); else if (k === '+' || k === '=') turn(i, 0, 0, 1.2); else if (k === '-') turn(i, 0, 0, 1 / 1.2); else if (k === 'Home') { reset(i); } else if (k === 'PageDown' && n() < 4) { go(S.at + n()); place(); } else if (k === 'PageUp' && n() < 4) { go(S.at - n()); place(); } else return; e.preventDefault(); e.stopPropagation();
  }
  function reset(i) { var q = cams[i]; if (!q) return; q.user = false; q.aim = null; q.by = q.by || ''; aimAll(); }
  // ── drawing ──
  function size1() { if (!w || box.w < 2) return; if (!ratio) ratio = best(); w.size(box.w, box.h, ratio); dDraw = true; }
  function windows(l) { return l.filter(function (t) { return cams[t.cam] && cams[t.cam].at && t.img.w > 1 && t.img.h > 1; }).map(function (t) { var c = CAMS[t.cam]; return { id: c.id, x: t.img.x, y: t.img.y, w: t.img.w, h: t.img.h, cam: cams[t.cam].at, sky: true, arrows: c.arrows || (c.arrows = function (ids) { return ids.some(function (q) { return !has(c.hide.lines, q); }); }), signs: c.signs || (c.signs = function (id) { return !has(c.hide.items, id); }) }; }); }
  function render(s) {
    var a = now(); if (!w.draw(windows(list))) return; var ms = now() - a; dDraw = false; drew = true; tDraw = a; stats.draws++; stats.ms += (ms - stats.ms) * (stats.draws < 4 ? 0.5 : 0.15); stats.drawCalls = w.stats.drawCalls; stats.triangles = w.stats.triangles; stats.ratio = ratio;
    // too slow while a camera moves (or a picture takes long by itself): fewer points of the screen for one of the page, down to 0.75
    if (wish !== 'auto') return; slow = Math.max(0, slow + (ms > 30 || (moving && s > 0.045 && s < 0.5) ? 1 : -0.34)); if (slow > 6 && ratio > 0.76) { slow = 0; ratio = Math.max(0.75, ratio * 0.8); size1(); }
  }
  var heads = [], cells = [], gCell = doc.createElementNS(L.NS, 'g'); svg.insertBefore(gCell, gSign);
  function group(i) { if (!heads[i]) gBack.appendChild(heads[i] = doc.createElementNS(L.NS, 'g')); return heads[i]; } function cell(i) { if (!cells[i]) gCell.appendChild(cells[i] = doc.createElementNS(L.NS, 'g')); return cells[i]; }
  function write() {
    var v = cx.view(); if (!v || !list.length) return; dText = false; tText = now(); var x = ctx(false), D; x.split = true; x.cells = []; list.forEach(function (t, i) { L.svgPaint(group(i), chrome(v, t, x, S.nav)); }); for (var i = list.length; i < heads.length; i++) L.svgPaint(heads[i], []); x.cells.forEach(function (c, i) { L.svgPaint(cell(i), c); }); for (i = x.cells.length; i < cells.length; i++) L.svgPaint(cells[i], []); D = [];
    if (!moving && w && w.view && !w.busy) list.forEach(function (t) { var q = cams[t.cam]; if (!q || !q.at) return; x.keepIn = keep.map(function (k) { return { x0: k.x - t.img.x, y0: k.y - t.img.y, x1: k.x + k.w - t.img.x, y1: k.y + k.h - t.img.y }; }); D = D.concat(signs(v, t, x, w, q.at)); }); L.svgPaint(gSign, D);
    btns.forEach(function (b) { if (b._to || b.style.display === 'none') return; var c = CAMS[b._cam], st = stateOf(v, b._cam, alarmsOf(v, b._cam)); put(b, 'aria-label', c.name + ', ' + SAY[st] + (n() === 1 ? S.most > 1 ? '. Press to see all cameras' : '' : '. Press for a large picture')); put(b, 'title', n() === 1 ? S.most > 1 ? 'Press: all cameras again. Pull: turn the camera' : 'Pull sideways: turn the camera' : 'Press: large picture. Pull: turn the camera'); });
    if (bar.style.display !== 'none') names.forEach(function (b, i) { if (b.style.display === 'none') return; var st = (n() === 2 ? [i * 2, i * 2 + 1] : [i]).map(function (k) { return stateOf(v, k, alarmsOf(v, k)); }).sort(function (a, z) { return (RANK[z] || 0) - (RANK[a] || 0); })[0]; put(b.firstChild, 'class', 'is-' + st); put(b, 'title', SAY[st].charAt(0).toUpperCase() + SAY[st].slice(1)); });
  }
  // pics.n: the state asks for another picture, 2 = something has changed its form. lag: how long the last pictures held up the page (s, seen at the frame after them): a slow device gets fewer of them, so that the page and the test go on
  var pics = { n: 0 }, lag = 0, drew = false;
  return L.world(cv, { getState: o.getState, getLive: o.getLive, fmt: o.fmt, fmtParts: o.fmtParts, units: o.units, onError: o.onError, gone: o.gone, own: true, sky: SKY, sun: [-30, 48], section: function (id) { return id === 'separator' || id === 'heater' || id === 'surge' || id === 'surge2' || id === 'gauge'; }, paint: function (q, v, base, api, id) { var c = CAMS.filter(function (k) { return k.id === id; })[0]; return c && !shown(c, q) ? { a: 0 } : null; } }).then(function (x) {
    if (over) { x.end(); throw new Error('given up'); } w = x; w.onBuilt = function () { aimAll(true); dDraw = dText = true; };
    return {
      caps: { live: true, zoom: true, quality: ['auto', 'high', 'low'], views: [['all', 'All cameras', '0']].concat(CAMS.map(function (c, i) { return [c.id, c.name, String(i + 1)]; })) }, stats: stats, pending: function () { return w && w.busy ? 1 : 0; },
      size: function (s) { box = { w: Math.floor(s.w), h: Math.floor(s.h) }; if (box.w < 2 || box.h < 2) return; fits(); size1(); place(); aimAll(true); },
      setInsets: function (i) { var k = (i && i.keep || []).concat(i && i.card ? [] : []), s = JSON.stringify(k); if (s === JSON.stringify(keep)) return; keep = k; place(); },
      // d is there only when the state has changed. Needles and levels are drawn at most four times a second, the words with them; a camera on its way with every frame
      frame: function (v, s, d, state, live) {
        if (over || !w) return; if (d) { if (d.first || d.key) kept = {}; w.take(state, live, v); follow(v, d.first); dText = true; if (d.first || d.alarms) tText = -1e9; if (d.first) dDraw = true; else pics.n = d.key || d.sizes || d.valves.length || d.items.length || d.flames || d.lines.length ? 2 : pics.n || 1; }
        if (drew) { drew = false; lag = s > 0.06 && s < 2 ? lag + (s - lag) * 0.5 : lag * 0.5; }
        if (moving) step(s || 0.016); var t = now(), drawn = false, wait = clamp(lag * 5000, 100, 1200); if (pics.n && t - tDraw >= (pics.n > 1 ? wait : Math.max(250, wait))) { pics.n = 0; dDraw = true; } if (dDraw && !w.busy && list.length && box.w > 1 && (moving || drag || t - tDraw >= 100)) { render(s); drawn = true; }
        if (dText && (d && d.first || t - tText >= (drawn ? 400 : 200))) write();      // the words in a frame of their own: neither of the two makes a frame long
      },
      change: function (k) { if (k === 'n') { S.want = ''; S.back = ''; place(); aimAll(true); } else if (k === 'turn') { if (cx.val.turn === 'turn') { seenAlarms = null; if (cx.view()) follow(cx.view(), true); } else Object.keys(cams).forEach(function (i) { cams[i].aim = null; cams[i].by = ''; }); aimAll(); } dText = true; },
      refreshUnits: function () { dText = true; write(); }, setReducedMotion: function (yes) { reduced = !!yes; if (reduced) aimAll(true); }, setPaused: function () { dDraw = dText = true; },
      setQuality: function (q) { if (!has(['auto', 'high', 'low'], q)) return false; wish = q; slow = 0; ratio = best(); size1(); return true; },
      fit: function () { Object.keys(cams).forEach(function (i) { cams[i].user = false; cams[i].aim = null; }); aimAll(); dText = true; return true; }, zoomBy: function (f) { var i = S.look >= 0 ? [S.look] : list.map(function (t) { return t.cam; }); i.forEach(function (k) { turn(k, 0, 0, f); }); return true; },
      focus: function (id) { var i = OF[id], v = cx.view(); if (i === undefined || !v || !v.items[id] || v.items[id].draw !== 'in') return false; if (n() < 4) go(i); (cams[i] || (cams[i] = {})).aim = { item: id }; cams[i].user = false; aimAll(); return true; },
      view: function (name) { if (name === 'all') { if (S.most < 4) return false; cx.val.n = '4'; } else { var i = CAMS.map(function (c) { return c.id; }).indexOf(name); if (i < 0) return false; if (n() > 1) S.back = cx.val.n; cx.val.n = '1'; S.at = i; } if (name === 'all') S.back = ''; F.show(); held(S.at); return true; },
      peek: function () { return { world: w, tiles: list, cams: cams, S: S, moving: moving, ratio: ratio, draws: stats.draws, parts: w.parts, still: !moving && !dDraw && !dText }; },
      report: function (p, b, v) {
        var was = list, many = S.want && !S.back ? +S.want : n(), l = tiles(b.w - 24, b.h - 44, many, many === 4 ? 0 : many === 2 ? S.at - S.at % 2 : S.at, { report: true }), old = cams, x = ctx(true), cap; x.measure = exact; l.forEach(function (t) { chrome(v, t, x, false); t.room.y0 = t.noted + 14; }); cams = {}; l.forEach(function (t) { cams[t.cam] = { at: old[t.cam] && old[t.cam].aim && !w.busy ? fitOf(t, old[t.cam].aim) : w.busy ? null : fitOf(t, null) }; }); cap = w.busy ? null : w.still(windows(l), b.w - 24, b.h - 44, 1.5);
        if (cap) p.drawImage(cap, 12, 6, b.w - 24, b.h - 44); l.forEach(function (t) { L.inkPaint(p, chrome(v, t, x, false), 12, 6); if (cap && cams[t.cam].at) L.inkPaint(p, signs(v, t, x, w, cams[t.cam].at), 12, 6); }); cams = old; list = was; dDraw = true;
        L.inkPaint(p, [['t', 14, b.h - 14, 'Curves: ' + (span() === 600 ? 'the last 10 minutes' : 'the last hour') + (v.src === 'sim' ? ' of test time' : '') + ', each on a scale of its own; the point is the present reading. Dashed red line: the limit that shuts something. State: ' + sayAll(v) + '.', 13, 400, SOFT, 'start']]);
      }
    };
  });
}

var GROUPS = function (S) { return [
  { key: 'n', label: 'Pictures', values: [['1', '1', 'One camera at a time'], ['2', '2', 'Two cameras'], ['4', '4', 'All four cameras']], def: '4', why: function (v) { return S.most && +v > S.most ? 'No room for ' + v + ' pictures in this window' : ''; } },
  { key: 'time', label: 'Curves', values: [['hour', 'Last hour', 'The curves show the last hour'], ['short', 'Last 10 min', 'The curves show the last ten minutes']], def: 'hour' },
  { key: 'turn', label: 'When an alarm comes', values: [['turn', 'Alarm turns the camera', 'An alarm turns the camera of its window to the item, and back when it has gone'], ['stay', 'Stay', 'The cameras stay where they are']], def: 'stay' }]; };

DOOR.register({ id: 'cams', kind: '3d', label: 'Four cameras', ready: true, needs: ['webgl2'],
  desc: 'Tree and choke, heater and separator, tanks, flare: each with its numbers and the last hour',
  icon: '<path d="M4 4h30v17H4zM38 4h30v17H38zM4 24h30v17H4zM38 24h30v17H38z" fill="#fff" stroke="#8c959c"/><path d="M9 18V9h3v9M16 18h7" stroke="#20262b" stroke-width="1.6" fill="none"/><rect x="42" y="9" width="14" height="7" rx="3.5" fill="#d3d8db" stroke="#20262b"/><path d="M9 38V29h6v9zM17 38v-6h8v6z" fill="#d3d8db" stroke="#20262b"/><path d="M47 38V29" stroke="#20262b" stroke-width="2"/><path d="M47 29c-3-3 0-4 1-6 1 3 2 4-1 6z" fill="#f2b457"/><path d="M27 8l5 3-3 4 3 3M59 8l6 2-4 4 5 3M27 28l5 2-4 4 4 4M59 30l6 1-5 3 5 4" fill="none" stroke="#1b5fa6"/>',
  css: '.wsv .cams-cv{position:absolute;left:0;top:0;width:100%;height:100%;cursor:default}.wsv .cams-ov{position:absolute;left:0;top:0;pointer-events:none}.wsv .cams-ov text{font-family:inherit}' +
    '.wsv .cams-w,.wsv .cams-go{appearance:none;-webkit-appearance:none;position:absolute;margin:0;padding:0;border:0;border-radius:0;min-height:0;background:none;cursor:pointer;touch-action:pan-y}.wsv .cams-w:focus-visible{outline-offset:-4px}.wsv .cams-go{touch-action:manipulation}@media (hover:hover){.wsv .cams-w:hover{box-shadow:inset 0 0 0 1.5px #1b5fa6}}' +
    '.wsv .cams-bar{position:absolute;left:0;right:0;top:0;display:flex;background:#eef0f1;border-bottom:1px solid #b9c0c5;overflow:hidden}.wsv .cams-bar button{appearance:none;-webkit-appearance:none;flex:none;margin:0;padding:0 16px;height:100%;min-height:0;border:0;border-right:1px solid #c5cbd0;border-radius:0;background:none;color:#14191d;font-size:13px;font-weight:500;line-height:1;font-family:inherit;display:flex;align-items:center;gap:8px;cursor:pointer;white-space:nowrap}.wsv .cams-bar button[aria-selected=true]{background:#fff;font-weight:600;box-shadow:inset 0 -3px 0 #3f4a53}.wsv .cams-bar button:focus-visible{outline-offset:-3px}' +
    '.wsv .cams-bar i{flex:none;width:9px;height:9px;border-radius:50%;background:#1f8a4c}.wsv .cams-bar i.is-none{background:#fff;box-shadow:inset 0 0 0 1.6px #6d767d}.wsv .cams-bar i.is-hyd{background:#1565c0}.wsv .cams-bar i.is-warn{border-radius:0;background:#f2a900;clip-path:polygon(50% 0,100% 100%,0 100%);width:12px;height:11px}.wsv .cams-bar i.is-alarm{border-radius:0;background:#c62828;width:10px;height:10px}',
  mount: function (el, o) {
    var S = { at: 0, back: '', want: '', most: 0, look: -1, nav: false };
    return DOOR.kit.mount(el, o, { id: 'cams', name: 'Four cameras', groups: GROUPS(S), change: function (k, v, cx) { if (cx.own) cx.own.change(k); }, own: function (cx) { cx.S = S; return own(cx); },
      say: function (view) { var a = sayAll(view); return view.src === 'none' ? 'No data yet' : view.src === 'live' ? 'Modbus data, ' + a : view.page.clock + (view.page.running ? ', ' : ', paused, ') + a; } });
  } });
DOOR.cams = { CAMS: CAMS, tiles: tiles, rowsOf: rowsOf, alarmsOf: alarmsOf, sayAlarm: sayAlarm, stateOf: stateOf, hot: hot, limitOf: limitOf, sayAll: sayAll, sayOut: sayOut, shown: shown };      // for tests
})();

// === SELF-TEST ===
(function () {
  var V = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView, d = V.def ? V.def('cams') : V._q.filter(function (q) { return q.id === 'cams'; })[0], bad = [];
  function ok(c, t) { if (!c) bad.push(t); }
  ok(d && d.kind === '3d' && d.ready === true && d.desc && d.icon, 'registered'); var t = V.cams.tiles(1000, 606, 4, 0, {}); ok(t.length === 4 && t[3].x === 503 && t[3].y === 303 && t[0].h === 300 && t[1].x + t[1].w === 1000, 'four windows');
  ok(t.every(function (q) { return q.num.x + q.num.w <= q.x + q.w && q.img.y + q.img.h === q.y + q.h; }), 'numbers and picture inside'); t = V.cams.tiles(364, 440, 1, 2, { phone: true }); ok(t.length === 1 && t[0].cam === 2 && t[0].grid === 2, 'phone');
  if (bad.length) console.error('[49-calc-simview-cams] self-test FAILED: ' + bad.join('; ')); else console.log('[49-calc-simview-cams] self-test passed');
})();
