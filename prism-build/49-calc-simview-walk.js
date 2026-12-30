/* ═══════════════════════════════════════
 * 49-calc-simview-walk.js — Walk the line: picture 'walk' behind the 3D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * What it shows: the spread at eye height, from the wellhead to the flare, one stop at every item that is in, with the readings at the
 * item itself, what to look for there, the names of valves and gauges, and a quiz.
 * Registers with the door (49-calc-simview.js), which loads after it; the frame and the shared pieces come from the kit (49-calc-simview-kit.js),
 * the model from the CAD file (49-calc-simview-cad.js). How a view is built: docs/VIEWS-PLAN.md, section 4.
 *
 *   way       a line on the ground in front of the spread, the same for every rig-up (T-202 moves what comes after it, a production line makes it
 *             go round its end). Eye 1.7 m above it. The test walks it for every rig-up against the boxes of the items and the pipes
 *   stops     places on the way: only for items that are in. Each has the points it looks at; the look and the lens are worked out for the
 *             size of the window, so that these points fill the room between the buttons
 *   cards     readings through the CAD file's own cells (numbers and units of the page), only where nothing stands before the instrument.
 *             The blue one carries what to look for; a press on another card, or "next", makes that one the blue one
 *   names     tag and name at the valves and gauges in sight
 *   quiz      asks for a valve or gauge that is in sight from the stop; a press in the scene or one of four letters is the answer
 *   pressing  a part tells what it is and reads. Its buttons (Open XV-201A …) are there only when the page takes actions; nothing else works the test
 *
 * The advice at the stops is general practice in words, without numbers of its own. The spread is not to scale (contract H17).
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
var PI = Math.PI, EYE = 1.7, BLUE = '#1b5fa6', WAY = '#4f80b3', INK = '#14191d', SOFT = '#3c444b', FRAME = '#20262b', OFF = '#5a646c', GREEN = '#1f8a4c', RED = '#c0222b';
function rig() { return G.WTS_simRig; }
function cad() { return DOOR.def('cad').lib; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function nowMs() { return G.performance && typeof G.performance.now === 'function' ? G.performance.now() : Date.now(); }
function turnTo(a, b, k) { var d = (b - a) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return a + d * k; }
function ease(t) { return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t); }
function isIn(view, id) { return !!view.items[id] && view.items[id].draw === 'in'; }
function capital(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

// ═══ 1 The way ══════════════════════════════════════════════════════════
// Points on the ground [x, z] with the stop that stands there. far(x): what comes after T-201 stands further along with T-202 in. The way itself does not ask which items are in, so it never
// jumps when one is taken out; only the end of a production line, which leaves the spread to the front, is walked round
var ITEM = { wellhead: 'wellhead', esd: 'esd', desander: 'desander', choke: 'choke', heater: 'heater', separator: 'separator', surge: 'surge', surge2: 'surge2', gauge: 'gauge', pump: 'pump', flare: 'flare', heaterChoke: 'heater', lp: 'surge' };
var ORDER = ['wellhead', 'esd', 'desander', 'choke', 'heater', 'separator', 'surge', 'surge2', 'gauge', 'pump', 'flare'];
var LABEL = { wellhead: 'Wellhead', esd: 'ESD valve', desander: 'Desander', choke: 'Choke', heater: 'Heater', separator: 'Separator', surge: 'Surge tank', surge2: 'Surge tank 2', gauge: 'Gauge tank', pump: 'Pump', flare: 'Flare' };
function wide(view) { return cad().lay(view).D > 0; }
function toFront(view) { return !!view.lines.sep_bypass && view.lines.sep_bypass.to === 'line'; }
function points(view) {
  var D = cad().lay(view).D, two = D > 0;
  return [[-17.4, 3.3, 'wellhead'], [-14.4, 4.1, 'esd'], [-11.6, 4.3, 'desander'], [-9.6, 4.5, 'choke'], [-5.0, 5.6, 'heater']]
    .concat(toFront(view) ? [[-0.6, 7.2], [2.2, 7.9]] : [[-0.6, 6.2], [2.0, 6.4, 'separator'], [5.6, 5.3]])
    .concat([[7.2, 7.2], [7.2, 9.8, 'surge']], two ? [[11.6, 10.3, 'surge2']] : [], [[13.3 + D, 10.2, 'gauge'], [18.0 + D, 9.8, 'pump'], [24.4 + D, 9.0, 'flare']]);
}
// the line painted on the ground: about two metres nearer to the spread than the eye, so that it runs on through the picture and its rings lie before the feet
function painted(view) {
  var D = cad().lay(view).D;
  return [[-16.6, 1.9, 'wellhead'], [-13.6, 2.6, 'esd'], [-11.0, 2.7, 'desander'], [-8.6, 2.9, 'choke'], [-3.6, 3.7, 'heater']]
    .concat(toFront(view) ? [[-0.2, 6.6], [2.2, 7.3], [5.0, 7.0]] : [[-0.2, 3.7], [3.7, 3.7, 'separator'], [6.0, 4.4]])
    .concat([[7.3, 6.9], [9.4, 7.3, 'surge']], D ? [[13.6, 7.5, 'surge2']] : [], [[15.4 + D, 7.8, 'gauge'], [19.2 + D, 7.9, 'pump'], [23.7 + D, 7.6, 'flare']]);
}
// the way as many short pieces: {P: [[x, z]], L: length up to each point, at: {stop: length}, all: whole length}
function wayOf(view, line) {
  var Q = line || points(view), P = [], L = [0], at = {}, i, k, n, s = 0;
  function near(a, b, c, d, t) { var t2 = t * t, t3 = t2 * t; return [0, 1].map(function (q) { return 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3); }); }
  for (i = 0; i < Q.length - 1; i++) {
    var a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[i + 1], d = Q[Math.min(Q.length - 1, i + 2)]; n = Math.max(6, Math.round(Math.sqrt(Math.pow(c[0] - b[0], 2) + Math.pow(c[1] - b[1], 2)) / 0.22));
    for (k = 0; k < n; k++) { P.push(near(a, b, c, d, k / n)); if (P.length > 1) { s += dist(P[P.length - 1], P[P.length - 2]); L.push(s); } if (!k && b[2]) at[b[2]] = s; }
  }
  P.push(Q[i].slice(0, 2)); s += dist(P[P.length - 1], P[P.length - 2]); L.push(s); if (Q[i][2]) at[Q[i][2]] = s; return { P: P, L: L, at: at, all: s };
}
function dist(a, b) { return Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2)); }
// the place after s metres, and the nearest length for a place on the map
function placeAt(W, s) { var i = 1, L = W.L, n = L.length; s = clamp(s, 0, W.all); while (i < n - 1 && L[i] < s) i++; var k = L[i] > L[i - 1] ? (s - L[i - 1]) / (L[i] - L[i - 1]) : 0; return [W.P[i - 1][0] + (W.P[i][0] - W.P[i - 1][0]) * k, W.P[i - 1][1] + (W.P[i][1] - W.P[i - 1][1]) * k]; }
function nearest(W, x, z) { var b = 0, d = 1e9; W.P.forEach(function (p, i) { var e = dist(p, [x, z]); if (e < d) { d = e; b = i; } }); return W.L[b]; }
// the stops of this spread: only items that are in. Never empty: the wellhead is always there
function stopsOf(view) { return ORDER.filter(function (id) { return isIn(view, id); }); }
// what a stop looks at: points of the spread that shall lie inside the room of the window. slim = for a window that is higher than wide
var SEES = {
  wellhead: function () { return [[[-15.7, 0.3, 0.4], [-15, 2.6, 0], [-12.5, 0.4, 1.6], [-11.3, 2.3, 0]], [[-15.6, 0.4, 0.4], [-15, 2.6, 0], [-14.0, 0.5, 0.3]]]; },
  esd: function () { return [[[-13.6, 0.3, 0.6], [-12.7, 0.2, 1.7], [-11.6, 2.6, 0], [-10.0, 0.4, 0]], [[-12.7, 0.3, 1.6], [-11.6, 2.6, 0], [-11.1, 0.6, 0]]]; },
  desander: function () { return [[[-10.8, 0.4, -1.9], [-9.4, 3.5, -1.9], [-7.4, 0.3, -2.5], [-10.4, 0.6, 0.1]], [[-10.2, 0.4, -1.9], [-9.4, 3.4, -1.9], [-8.6, 0.4, -1.6]]]; },
  choke: function () { return [[[-8.7, 0.25, 1.4], [-7.6, 2.0, 0.8], [-5.4, 0.3, 1.0], [-4.6, 2.3, 0.4]], [[-8.2, 0.4, 1.0], [-6.9, 2.0, 0], [-5.9, 0.4, 1.0]]]; },
  heater: function () { return [[[-4.9, 0.4, 1.5], [-3.4, 3.4, 0], [1.4, 2.6, 0.4], [1.2, 0.3, 1.6]], [[-3.8, 0.5, 1.2], [-2.4, 3.2, 0], [0.7, 0.6, 1.0]]]; },
  separator: function () { return [[[2.2, 1.0, 0.8], [5.2, 4.4, 0], [10.9, 4.1, 0], [8.2, 0.3, 2.2], [4.2, 0.5, 1.0]], [[3.6, 0.9, 1.0], [5.2, 4.2, 0], [8.4, 0.4, 2.0]]]; },
  surge: function () { return [[[8.0, 0.4, 4.2], [10.2, 6.5, 4.2], [12.6, 0.3, 4.2], [12.6, 6.4, 4.0]], [[8.7, 0.3, 4.4], [10.2, 6.3, 4.2], [12.3, 0.3, 4.2]]]; },
  surge2: function () { return [[[12.8, 0.4, 4.2], [14.6, 6.5, 4.2], [17.0, 0.3, 4.2], [13.2, 6.4, 4.0]], [[13.1, 0.3, 4.4], [14.6, 6.3, 4.2], [16.7, 0.3, 4.2]]]; },
  gauge: function (D) { return [[[13.6 + D, 0.4, 5.5], [15.2 + D, 3.9, 3.6], [19.5 + D, 0.4, 5.5], [18.4 + D, 3.7, 3.6]], [[14.2 + D, 0.4, 5.5], [16.4 + D, 3.6, 4], [18.9 + D, 0.4, 5.5]]]; },
  pump: function (D) { return [[[19.0 + D, 0.2, 5.6], [20.3 + D, 1.9, 5.6], [22.3 + D, 0.3, 6.3]], [[19.6 + D, 0.2, 5.6], [20.3 + D, 1.7, 5.6], [21.6 + D, 0.4, 6.3]]]; },
  flare: function (D) { return [[[17.6 + D, 0.2, -4.5], [19.5 + D, 11.2, -4.5], [21.8 + D, 0.2, -2.0]], [[18.4 + D, 0.6, -4.5], [19.5 + D, 11.2, -4.5], [20.8 + D, 0.6, -4.5]]]; }
};
// the look from an eye that puts these points into the middle of the rectangle r and as large as they fit, within the lens lo … hi (height of the picture in degrees)
function aim(eye, pts, w, h, r, lo, hi) {
  var L = cad(), c = [0, 1, 2].map(function (k) { return pts.reduce(function (a, p) { return a + p[k]; }, 0) / pts.length; }), cam = L.toward(eye, c, 55), i, f, b, q;
  for (i = 0; i < 14; i++) {
    f = h / 2 / Math.tan(cam.fov * PI / 360); b = [1e9, 1e9, -1e9, -1e9]; pts.forEach(function (p) { q = L.seen3(cam, w, h, p); if (q.behind) return; b[0] = Math.min(b[0], q.x); b[1] = Math.min(b[1], q.y); b[2] = Math.max(b[2], q.x); b[3] = Math.max(b[3], q.y); });
    cam.az -= Math.atan(((b[0] + b[2]) / 2 - (r.x0 + r.x1) / 2) / f) * 180 / PI * 0.8; cam.el = clamp(cam.el + Math.atan(((b[1] + b[3]) / 2 - (r.y0 + r.y1) / 2) / f) * 180 / PI * 0.8, -50, 50);
    cam.fov = clamp(Math.atan(h / 2 / f * Math.max((b[2] - b[0]) / (r.x1 - r.x0), (b[3] - b[1]) / (r.y1 - r.y0))) * 360 / PI, lo, hi);
  }
  return cam;
}

// ═══ 2 What stands at the stops ═════════════════════════════════════════
// Cards of a stop: [id, where, tag, name, readings, what to look for, more]. where: 'v:' valve, 'd:' dial, 'g:' gauge glass, 'h:' head, 'p:' item, 's:' small flag, or a function(lay, view) → point.
// more: {main: item whose state and alarm the card carries, trips: [tags that colour it], when(view), words(view, fmt) → a line of text}
var HANDS = { lmv: [-15, 0.52, 0.42], umv: [-15, 0.86, 0.42], swab: [-15, 1.58, 0.42], wing: [-14.42, 1.56, 0], killwing: [-15.52, 1.56, 0] };      // the tree stands outside the list of valves of the model
function byHand(id) { return function (view) { var v = view.valves[id]; return view.src === 'live' ? 'Hand valve, no signal' : (v && v.x === 0 ? 'Shut' : 'Open') + ' by the line-up, not simulated'; }; }
function tank(n, x, item) {
  var t = 't' + n, T = 'T-' + n, two = n === '202', pb = two ? 'pcv203' : 'pcv201', PB = two ? 'PCV-203' : 'PCV-201';
  return [
    [item, 'd:pi_srg' + x, T, 'surge tank', [t + '.p', t + '.t'], 'The tank is built for a low pressure. A pressure that climbs means more gas than ' + PB + ' passes: find out why before the relief valve has to open.', { main: item, trips: ['PSHH-' + n, 'PAH-' + n] }],
    ['lga' + x, 'g:lg' + n + 'a', 'Side A', 'sight glass', ['lvl.' + t + 'a', t + 'a.vol'], 'Fill one side while the other one stands and settles. Note level, temperature and time at every change of sides: that is the check on the oil meter.', {}],
    ['lgb' + x, 'g:lg' + n + 'b', 'Side B', 'sight glass', ['lvl.' + t + 'b', t + 'b.vol'], 'Read the glass at eye level and compare it with the screen. A glass that does not move while the tank fills is blocked, or its cocks are shut.', {}],
    [pb, 'v:' + pb, PB, 'tank gas out', ['v:' + pb], 'It holds the pressure in the tank that drives the liquid out. Fully open and the pressure still climbs: there is more gas than it can pass.', {}],
    ['lcv' + n, 'v:lcv' + n, 'LCV-' + n, 'transfer', ['v:lcv' + n, t + '.xfer'], 'Watch the level of the side that empties. When it runs dry, gas goes through to the next tank.', {}],
    ['psv' + n, 'v:psv' + n, 'PSV-' + n, 'relief valve', ['v:psv' + n], 'A relief valve needs a free way out and no shut valve before it. Noise or frost at its outlet means that it passes.', {}]
  ];
}
var CARDS = {
  wellhead: [
    ['wellhead', 'd:pi_wh', 'WH-101', 'wellhead', ['wh.p', 'wh.t'], 'Read the gauge and compare it with the screen. After a change of bean wait until pressure and temperature are steady before you note them.', { main: 'wellhead' }],
    ['tree', function () { return HANDS.umv; }, 'Master valves', 'lower and upper', [], 'A gate valve stands fully open or fully shut. Half open, the flow cuts its gate and seats. Count the turns when you work one.', { words: byHand('umv') }],
    ['kill', function () { return HANDS.killwing; }, 'Kill wing', 'kill line side', ['wh.ann'], 'The kill line stays rigged up, tested and ready. An annulus pressure that rises more than the heat explains can be a leak: report it.', { words: byHand('killwing'), opt: true }],
    ['sdv0', 'v:sdv101', 'SDV-101', 'ESD valve', ['v:sdv101'], 'The valve that shuts the well in. Know where its buttons are before the well is opened.', { main: 'esd' }]
  ],
  esd: [
    ['esd', 'v:sdv101', 'SDV-101', 'ESD valve', ['v:sdv101', 'esd.p'], 'It needs its control pressure to stay open and shuts by itself without it. Test it before the well is opened and note how long it takes.', { main: 'esd' }],
    ['button', function () { return [-12.6, 1.05, 1.66]; }, 'ESD button', 'shuts the well in', [], 'Keep the way to every button free, day and night. Anyone on the site may press it.', {}],
    ['wing1', function () { return HANDS.wing; }, 'Wing valve', 'tree to flowline', [], 'It stands fully open during the test. Flow is started and stopped at the choke, not here.', { words: byHand('wing') }]
  ],
  desander: [
    ['desander', 'p:desander', 'DS-101', 'desander', ['ds.dp', 'ds.t'], 'Watch the pressure drop at a steady rate. Rising: the liner plugs. Falling: it is worn or washed out.', { main: 'desander', trips: ['PDAH-103', 'PDAL-103', 'PSHH-103'] }],
    ['accu', 'g:ds101', 'Accumulator', 'sand level', ['lvl.ds101'], 'Dump before it is full: what does not fit in goes on to the choke. Weigh the sand of each dump and note it.', { trips: ['LAH-103', 'LAHH-103'] }],
    ['pi_ds', 'd:pi_ds', 'Inlet', 'pressure gauge', ['ds.pin'], 'This vessel stands at the pressure of the well. No work on it before it is isolated, bled down and proved empty of pressure.', {}],
    ['hv104', 'v:hv104', 'HV-104', 'bypass valve', ['v:hv104'], 'Open, the stream and its sand go past DS-101 to the choke. Shut it again as soon as the desander is back in service.', {}],
    ['xv103', 'v:xv103', 'XV-103', 'sand dump', ['v:xv103', 'ds.left'], 'Dump only with the accumulator isolated and bled. Stand clear of the skip while it runs.', {}]
  ],
  choke: [
    ['ckin', 'd:pi_ckin', 'Before the choke', '', ['ck.pin'], 'Read both gauges. As long as the pressure after the choke is less than about half of that before it, a change after it does not reach the well.', {}],
    ['choke', function (T, view) { var p = view.items.choke.words.join().indexOf('POSITIVE') >= 0 || /^(shut|bypassed|standby)$/.test((view.valves.ck_adj || {}).st) ? T.at.ck_pos[3] : T.at.ck_adj[3]; return [[p[0], p[1], p[2] + 0.2], [p[0], p[1] + 0.22, p[2]]]; }, 'CK-101', 'choke manifold', ['ck.bean', 'ck.other'], 'The rate grows, or the wellhead pressure falls, and nobody touched the bean: it may be worn. Change to the other leg, bleed this one down and look.', { main: 'choke', warm: true }],
    ['ckout', 'd:pi_ckout', 'After the choke', '', ['ck.pout', 'ck.t'], 'The gas gets cold here. Frost on the pipe, a pressure that creeps up or a rate that falls: think of hydrates and check the heater and the inhibitor.', { cold: 'choke' }],
    ['byp0', function () { return [1.85, 2.35, 0]; }, 'Bypass of V-101', '', ['byp.p'], 'The whole well stream goes past the place of the separator. Nothing is separated and nothing is metered here.', { when: function (v) { return !isIn(v, 'heater') && !!v.lines.sep_bypass; }, trips: ['PSHH-104'] }]
  ],
  heater: [
    ['htrin', 'v:htr_in', 'Inlet', 'of the coil', ['htr.tin'], 'The stream is coldest right behind a choke and warms up in the coil. Between the two hydrates show first.', {}],
    ['ck2', 'v:ck102', 'CK-102', 'heater choke', ['ck2.bean', 'ck2.pin'], 'The pipe between the two chokes can come up to the pressure of the well. Watch this gauge before CK-101 is opened further.', { main: 'heaterChoke', trips: ['PAH-102'], when: function (v) { return isIn(v, 'heaterChoke'); } }],
    ['heater', 'p:heater', 'H-101', 'line heater', ['htr.fire'], 'Look at the flame, and at the level of the bath: coil and fire tube must be covered. A low bath burns the fire tube.', { main: 'heater' }],
    ['htrout', function (T) { return [up(T.at.htr_out), [1.05, 2.45, -0.5], [1.3, 2.45, -0.3], [1.4, 2.42, 0]]; }, 'Outlet', 'of the coil', ['htr.t', 'htr.sp'], 'Hot enough here means: no hydrates at the next pressure drop and oil that parts from the water. Hotter only burns fuel.', {}],
    ['htrbyp', 'v:htr_byp', 'Bypass', 'of the heater', ['v:htr_byp'], 'Shut while the heater works. When it passes, cold flow mixes in and the outlet temperature drops without a fault of the burner.', {}],
    ['byp1', function () { return [1.85, 2.35, 0]; }, 'Bypass of V-101', '', ['byp.p'], 'The whole well stream goes past the place of the separator. Nothing is separated and nothing is metered here.', { when: function (v) { return !!v.lines.sep_bypass; }, trips: ['PSHH-104'] }]
  ],
  separator: [
    ['separator', 'd:pi_sep', 'V-101', 'test separator', ['sep.p', 'sep.t'], 'Pressure and temperature belong to every rate you note. Wait for both to be steady: a rate at a moving pressure is not the rate of the well.', { main: 'separator', trips: ['PSHH-101', 'PAH-101', 'PAL-101'] }],
    ['lg101a', 'g:lg101a', 'LG-101A', 'liquid level', ['lvl.v101'], 'Compare it with the level on the screen. When the screen moves and the glass does not, it may be blocked: have it blown down to a safe place, as your site does it.', { trips: ['LSHH-102'], from: 'total liquid' }],
    ['lg101b', 'g:lg101b', 'LG-101B', 'oil-water line', ['lvl.iface'], 'Between water and oil can stand a layer of emulsion. When it grows, look at temperature and chemical before it reaches the weir.', { trips: ['LAHH-101'] }],
    ['psv101', 'v:psv101', 'PSV-101', 'relief valve', ['v:psv101'], 'It needs a free way to the flare and no shut valve before it. Noise or frost at its outlet means that it passes.', {}],
    ['fe101', 's:FE-101', 'FE-101', 'gas out', ['FE-101'], 'The orifice on the screen must be the one in the pipe. A plate put in the wrong way round reads too low.', {}],
    ['pcv101', 'v:pcv101', 'PCV-101', 'back pressure', ['v:pcv101', 'gl.p'], 'It holds the pressure of V-101. Nearly shut or fully open it has no room left to control.', {}],
    ['lcv102', 'v:lcv102', 'LCV-102', 'oil out', ['v:lcv102', 'FT-102'], 'If it hangs open, the oil runs out and gas goes through to the surge tank. Watch the level, not only the valve.', {}],
    ['lcv101', 'v:lcv101', 'LCV-101', 'water out', ['v:lcv101', 'FT-101'], 'Take the water sample here. Oil in it means that the line between water and oil stands too low, or that they do not part.', {}],
    ['lg101c', 'g:lg101c', 'LG-101C', 'oil bucket', ['lvl.bucket'], 'The oil that runs over the weir collects here and LCV-102 draws it off. A level that falls to the bottom lets gas through to the tank, one that climbs shuts the well in.', { trips: ['LSHH-102', 'LAH-102', 'LALL-102'], from: 'oil bucket' }]
  ],
  surge: tank('201', '', 'surge').concat([['ft201', 's:FT-201', 'FT-201', 'tank gas', ['FT-201'], 'Gas that comes out of the oil in the tank is part of the gas-oil ratio. Leave it out and the ratio is too low.', { trips: ['FT-201'], when: function (v) { return !isIn(v, 'surge2'); } }]]),
  surge2: tank('202', '2', 'surge2').concat([['ft201', 's:FT-201', 'FT-201', 'tank gas', ['FT-201'], 'Gas that comes out of the oil in the tank is part of the gas-oil ratio. Leave it out and the ratio is too low.', { trips: ['FT-201'] }]]),
  gauge: [
    ['t301a', function (T) { return [T.boards[0][0], 1.9, 5.46]; }, 'T-301A', 'gauge board', ['lvl.t301a', 't301a.vol'], 'Dip the tank by hand and compare. Let the liquid settle first and take its temperature with every dip.', { main: 'gauge', trips: ['LSHH-301', 'LAH-301'] }],
    ['t301b', function (T) { return [T.boards[1][0], 1.9, 5.46]; }, 'T-301B', 'gauge board', ['lvl.t301b', 't301b.vol'], 'One side fills, the other one settles or is pumped out. Note the time when you change over.', {}],
    ['roof', function (T) { return [T.place.gauge[0][0] + 2.2, 2.95, 3.3]; }, 'Roof', 'open to the air', [], 'Gas comes out of the oil here, and it may carry H₂S. Go up only as your site allows: gas detector, wind in your back, breathing air where it is asked for. No open flame, no ordinary phone.', {}],
    ['xv301a', 'v:xv301a', 'XV-301A', 'inlet A', ['v:xv301a'], 'Before you shut one inlet, see that the other one is open: the flow needs a way.', {}],
    ['drain', 'v:drain_a', 'Drain', 'of side A', ['v:drain_a'], 'Shut while the side fills or is dipped. A drain that passes makes the measured volume too small.', { when: function (v) { return !!v.lines.drain_301a; } }]
  ],
  pump: [
    ['pump', 'p:pump', 'P-201', 'transfer pump', ['v:p201', 'p201.q'], 'It must not run dry. Noise, shaking or a hot casing: stop it, then look at the level and at the valves before it.', { main: 'pump' }],
    ['check', 'v:pump_chk', 'Check valve', 'after the pump', [], 'It keeps the export line from running back into the tank while the pump stands.', { when: function (v) { return !!v.lines.pump_export; } }]
  ],
  flare: [
    ['flare', function (T, view) { var x = 19.5 + T.D; return [x, 8.0, -4.5]; }, 'FS-401', 'flare stack', ['flr.hp', 'flr.p'], 'Look at the flame with the wind in your back, from outside the radiation limit of the site. Black smoke: too little air. Drops or sparks: liquid comes over.', { main: 'flare', words: function (view) { var F = view.flames, w = []; if (F.hpTip === 'flame') w.push('HP tip burns'); else if (F.hpTip === 'pilot') w.push('HP tip: pilot only'); if (F.lpTip === 'flame') w.push('LP tip burns'); else if (F.lpTip === 'pilot') w.push('LP tip: pilot only'); return w.join(', '); } }],
    ['lptip', function (T) { return [19.05 + T.D, 6.9, -3.9]; }, 'LP tip', 'tank gas', ['flr.lp'], 'Tank gas has little pressure to mix with air, so it smokes and is blown out first. Look at its pilot in strong wind.', { when: function (v) { return !!v.lines.lp_flare && v.lines.lp_flare.to !== 'vent'; } }],
    ['base', function (T) { return [19.3 + T.D, 0.6, -4.5]; }, 'Foot of the stack', '', [], 'The pilot burns before the first gas comes. The stack is held by its wires: look at them after a windy night, with no gas at the flare.', {}]
  ]
};
// how a valve stands, in the words of the rig view: "open 50 %", OPEN, SHUT, SEATED
function valveCell(v, fmt) { var t = v.q === 'none' && v.st === 'unknown' ? null : rig().valveText(v, fmt), m = t && /^OPEN (\S+ ?%.*)$/.exec(t); return !t ? { pre: '', v: 'not linked', u: '', off: true } : m ? { pre: 'open', v: m[1], u: '' } : t.length > 13 ? { pre: '', v: t, u: '', small: true } : { pre: '', v: t, u: '' }; }
function up(q, k) { return [q[3][0] + q[5][0] * (k || 0.25), q[3][1] + q[5][1] * (k || 0.25), q[3][2] + q[5][2] * (k || 0.25)]; }
function where(w, view) {
  var T = cad().lay(view), k; if (typeof w === 'function') return w(T, view); k = w.slice(2);
  if (w.charAt(0) === 'v') { var q = T.at[k]; return q && view.valves[k] && q[2].split(' ').some(function (l) { return !!view.lines[l]; }) ? up(q) : null; }
  if (w.charAt(0) === 'd') return T.dials[k] && isIn(view, T.dials[k][0]) ? T.dials[k][1] : null; if (w.charAt(0) === 'g') { var g = T.glasses[k]; return g && isIn(view, g[0]) ? [g[2], g[4] + (g[5] - g[4]) * 0.62, g[3]] : null; }
  if (w.charAt(0) === 's') return T.small[k] && (k !== 'FT-201' || view.lines.lp_flare) && (k !== 'FE-101' || view.lines.sep_flare) ? T.small[k] : null; if (w.charAt(0) === 'p') return isIn(view, k) ? T.place[k][2] : null; return null;
}
// the state of an item without the readings that its card shows by itself. What an instrument in alarm reads stays: 'LSHH-102, oil bucket 55 %'
function stateWords(t) { var l = t.split(', '); return capital(l.filter(function (q, i) { return !(/^(water|oil bucket|other leg|burner) [^,]*\d/i.test(q) && !/^[A-Z]+-\d+$/.test(l[i - 1] || '')); }).join(', ')); }
// the cards of a stop as this state fills them: [{id, at, tag, name, cells, status, words, tip, off}]. o: fmt, fmtParts of the page
function cardsOf(view, stop, o) {
  var L = cad(), C = CARDS[stop] || [], out = [], RANK = { ok: 0, event: 1, hyd: 2, warn: 3, alarm: 4 };
  C.forEach(function (c) {
    var m = c[6] || {}, at, st = 'ok', words = [], cells, main = m.main && view.items[m.main]; if (m.when && !m.when(view)) return; at = where(c[1], view); if (!at) return; if (typeof at[0] !== 'number') at = at.filter(function (p, i) { return !o.sees || i === at.length - 1 || o.sees(p, stop + c[0] + i); })[0];
    function worst(s) { if (RANK[s] > RANK[st]) st = s; }
    cells = c[4].map(function (r) { var v = r.slice(0, 2) === 'v:' ? view.valves[r.slice(2)] : null, q = v ? valveCell(v, o.fmt) : L.cell(view, r, o); if (v) worst(v.status); var lv = /^lvl\./.test(r) ? view.levels[r.slice(4) === 'iface' ? 'v101' : r.slice(4)] : null; if (lv && r !== 'lvl.iface' && lv.status) worst(lv.status); if (q && r === 'htr.fire') q.pre = 'burner'; if (q && r === 'ck.other') q.pre = 'other leg'; if (q && r === 'esd.p') q.pre = 'line after it'; if (q && /\.vol$|^ck\.p|^htr\.t|^ds\.p/.test(r)) q.pre = ''; if (q && /^lvl\./.test(r)) q.pre = ''; return q; }).filter(Boolean);
    var had = cells.length; if (view.src === 'live') cells = cells.filter(function (q) { return !q.off; }); else if (view.src === 'none') cells = cells.length ? [{ pre: '', v: 'no data yet', u: '', off: true }] : [];
    cells = cells.filter(function (q, i) { return i === 0 && !m.opt || q.v !== '—'; });      // a reading that this state does not have takes no room beside one that it has
    (m.trips || []).forEach(function (t) { var s = view.trips[t] && view.tags[t]; if (!s || m.from && view.trips[t].from !== m.from) return; if (RANK[s] > RANK[st] && !main) words = [t + ' in alarm']; worst(s); });
    if (main) { if (!(m.warm && main.status === 'hyd')) worst(main.status); if (main.status === 'alarm' || main.status === 'warn') words = [stateWords(L.wordsOf(view, m.main, o))]; else if (main.words.indexOf('BYPASSED') >= 0) words = ['Bypassed, nothing flows through it']; } var ice = m.cold ? view.items[m.cold] : m.warm ? null : main; if (ice && (ice.hyd || ice.status === 'hyd')) { words.push('Hydrates can form here'); worst('hyd'); }
    if (m.words && view.src !== 'none') { var w = m.words(view, o.fmt); if (w) words.push(w); }
    if (view.src === 'live' && had && !cells.length && !m.opt) words.push('Not linked');
    out.push({ id: c[0], at: at, main: m.main || '', tag: c[2], name: c[3], cells: cells, status: st, words: words.filter(String), tip: c[5], none: !cells.length && !words.length, off: view.src === 'live' && had > 0 && !cells.length });
  });
  // a pipe that runs too fast says so at the stop of its item, or at the last stop before it when that item is out
  Object.keys(view.runs).forEach(function (k) {
    var q = view.runs[k], l, at, id; if (q.status !== 'alarm' && q.status !== 'warn' || q.pct === null) return; l = q.lines.filter(function (n) { return view.lines[n] && view.lines[n].st === 'flow'; })[0] || q.lines[0]; at = L.middle(view, l); id = ITEM[rig().TABLE.lines[l].item]; if (!at || !id) return; while (!isIn(view, id) && ORDER.indexOf(id) > 0) id = ORDER[ORDER.indexOf(id) - 1]; if (id !== stop) return;
    out.push({ id: 'run:' + k, at: [at[0], at[1] + 0.12, at[2]], main: '', tag: rig().TABLE.lines[l].name, name: '', cells: [{ pre: '', v: o.fmt(q.pct, 'percent'), u: 'of the speed limit' }], status: q.status, words: [], tip: 'Too fast for this pipe: it wears at the bends, shakes, and loses pressure. Take a smaller bean or a larger line, and measure the wall at the bends.', none: false, off: false });
  });
  return out;
}

// ═══ 3 The things that have a name: for Names, for a press and for the quiz ═
// does = the end of the sentences "Press the valve that …" and "PCV-101: it …"
var DOES = {
  sdv101: 'shuts the well in at a trip or when an ESD button is pressed', lmv: 'stands lowest in the tree and is kept in reserve', umv: 'is the upper one of the two master valves in the run of the tree', wing: 'lets the flow out of the tree into the flowline', killwing: 'lets kill fluid be pumped into the tree', swab: 'opens the top of the tree for tools on wire or coiled tubing',
  ck_g1: 'isolates the adjustable choke from the well', ck_g2: 'isolates the adjustable choke from the line after it', ck_g3: 'isolates the positive choke from the well', ck_g4: 'isolates the positive choke from the line after it', ck_adj: 'throttles the well and can be set while it flows', ck_pos: 'throttles the well through a fixed bean',
  ck102: 'takes a second pressure drop at the heater', ds_g1: 'lets the well stream into the desander', ds_g2: 'lets the clean stream out of the desander', hv104: 'leads the flow past the desander', xv103: 'empties the sand accumulator',
  htr_in: 'lets the well stream into the coil of the heater', htr_out: 'lets the warm stream out of the heater', htr_byp: 'leads the flow past the heater', pcv101: 'holds the pressure in the separator', lcv101: 'lets the water out of the separator', lcv102: 'lets the oil out of the separator', psv101: 'opens by itself when the pressure in the separator is too high',
  nrv501: 'keeps the production line from flowing back', xv501: 'isolates the spread from the production line', p201: 'moves the liquid of the tanks to export', pump_chk: 'keeps the export line from running back through the pump', drain_a: 'lets the liquid out of side A of the gauge tank', drain_b: 'lets the liquid out of side B of the gauge tank',
  xv301a: 'lets liquid into side A of the gauge tank', xv301b: 'lets liquid into side B of the gauge tank',
  pi_wh: 'shows the pressure of the wellhead', pi_ds: 'shows the pressure before the desander', pi_ckin: 'shows the pressure before the choke', pi_ckout: 'shows the pressure after the choke', pi_sep: 'shows the pressure in the separator', pi_gas: 'shows the pressure in the gas line before PCV-101',
  lg101a: 'shows the liquid level in the separator', lg101b: 'shows where the water ends and the oil begins', lg101c: 'shows the level in the oil bucket of the separator', ds101: 'shows how much sand the accumulator holds', fe101: 'measures the gas of the separator', ft101: 'measures the water of the separator', ft102: 'measures the oil of the separator', ft201: 'measures the gas of the surge tank',
  ps101: 'watches the pressure of the separator', ls102: 'watches the liquid level of the separator', ps102: 'watches the pressure between the two chokes', ps103: 'watches the inlet pressure of the desander', pd103: 'watches the pressure drop of the desander', ls103: 'watches the sand level of the desander', ps104: 'watches the pressure in the bypass of V-101', ls301: 'watches the level of the gauge tank',
  t301a: 'shows the level of side A of the gauge tank', t301b: 'shows the level of side B of the gauge tank', button: 'shuts the well in by hand'
};
[['201', 'pcv201', 'pcv202', ''], ['202', 'pcv203', 'pcv204', '2']].forEach(function (q) { var n = q[0], T = 'T-' + n; ['a', 'b'].forEach(function (s) { var S = 'side ' + s.toUpperCase() + ' of ' + T; DOES['xv' + n + s] = 'lets liquid into ' + S; DOES['sv' + n + s] = 'lets liquid out of ' + S; DOES['lg' + n + s] = 'shows the level of ' + S; });
  DOES['lcv' + n] = 'moves liquid out of ' + T; DOES[q[1]] = 'lets gas out of ' + T + ' to hold its pressure'; DOES[q[2]] = 'lets gas into ' + T + ' when its pressure falls'; DOES['psv' + n] = 'opens by itself when the pressure in ' + T + ' is too high'; DOES['pi_srg' + q[3]] = 'shows the pressure in ' + T; DOES['ps' + n] = 'watches the pressure of ' + T; DOES['ls' + n] = 'watches the level of ' + T; });
// what an instrument is called: [what it is, whose or where]
var CALLED = { pi_wh: ['pressure gauge', 'of the wellhead'], pi_ds: ['pressure gauge', 'at the inlet of DS-101'], pi_ckin: ['pressure gauge', 'before the choke'], pi_ckout: ['pressure gauge', 'after the choke'], pi_sep: ['pressure gauge', 'of V-101'], pi_gas: ['pressure gauge', 'of the gas line'], pi_srg: ['pressure gauge', 'of T-201'], pi_srg2: ['pressure gauge', 'of T-202'],
  lg101a: ['sight glass', 'liquid level'], lg101b: ['sight glass', 'oil-water line'], lg101c: ['sight glass', 'oil bucket'], ds101: ['sight glass', 'sand of DS-101'], lg201a: ['sight glass', 'side A'], lg201b: ['sight glass', 'side B'], lg202a: ['sight glass', 'side A'], lg202b: ['sight glass', 'side B'], t301a: ['gauge board', 'side A of T-301'], t301b: ['gauge board', 'side B of T-301'],
  fe101: ['orifice meter', 'of the gas line'], ft101: ['water meter', 'of V-101'], ft102: ['oil meter', 'of V-101'], ft201: ['gas meter', 'of the tank gas'], ps101: ['pressure switch', 'of V-101'], ls102: ['level switch', 'of V-101'], ps102: ['pressure switch', 'between the chokes'], ps103: ['pressure switch', 'of DS-101'], pd103: ['switch', 'pressure drop of DS-101'], ls103: ['level switch', 'sand of DS-101'], ps104: ['pressure switch', 'bypass of V-101'], ls301: ['level switch', 'of T-301'], ps201: ['pressure switch', 'of T-201'], ls201: ['level switch', 'of T-201'], ps202: ['pressure switch', 'of T-202'], ls202: ['level switch', 'of T-202'] };
// things(view) → [{id, valve or inst, at, tag, name, kind: 'valve'|'gauge', item, reads}]
function things(view) {
  var T = cad().lay(view), R = rig().TABLE, out = [], k;
  function valve(id, at, item) { var d = R.valves[id]; if (!d) return; out.push({ id: id, valve: id, at: at, tag: d.tag || '', name: d.name, kind: id === 'p201' ? 'pump' : 'valve', item: item || d.item }); }
  function inst(id, at, item, tag, reads) { var c = CALLED[id] || ['instrument', '']; out.push({ id: id, inst: id, at: at, tag: tag || '', name: /side/.test(c[1]) || !/^(of|at|before|after|between)/.test(c[1]) ? c[0] + ', ' + c[1] : c[0] + ' ' + c[1], what: c[0], whose: c[1], kind: 'gauge', item: item, reads: reads || [] }); }
  if (isIn(view, 'wellhead')) for (k in HANDS) valve(k, HANDS[k], 'wellhead');
  T.valves.forEach(function (q) { if (!view.valves[q[0]] || !q[2].split(' ').some(function (l) { return !!view.lines[l]; })) return; if (/^ck102$/.test(q[0]) && !isIn(view, 'heaterChoke')) return; if (/^ds_|^hv104|^xv103/.test(q[0]) && !isIn(view, 'desander')) return; if (/^(nrv|xv)501$/.test(q[0]) && !toFront(view)) return; valve(q[0], up(q)); });
  if (isIn(view, 'pump')) valve('p201', [T.place.pump[2][0], 0.62, 5.6]);
  for (k in T.dials) if (isIn(view, T.dials[k][0]) && (k !== 'pi_gas' || view.lines.sep_flare)) inst(k, T.dials[k][1], T.dials[k][0], '', [T.dials[k][3]]);
  for (k in T.glasses) { var g = T.glasses[k]; if (isIn(view, g[0])) inst(k, [g[2], g[4] + (g[5] - g[4]) * 0.62, g[3]], g[0], k === 'ds101' ? '' : k.toUpperCase().replace(/^LG(\d+)/, 'LG-$1'), [(R.levels[g[1]] || {}).read].filter(Boolean)); }
  if (isIn(view, 'gauge')) T.boards.forEach(function (b) { inst(b[1], [b[0], 1.9, 5.46], 'gauge', '', ['lvl.' + b[1]]); });
  T.heads.forEach(function (h) { var d = R.instruments[h[0]]; if (!isIn(view, h[1]) || !d) return; inst(h[0], h[2], h[1], d.trips.slice(0, 2).join(', '), d.reads); });
  if (view.lines.sep_bypass) inst('ps104', view.lines.sep_bypass.to === 'j_header' ? [2.7, 0.92, 2.4] : view.lines.sep_bypass.to === 'line' ? [1.85, 1.38, 1.5] : [3.0, 3.98, -1.25], 'separator', 'PSHH-104', ['byp.p']);      // the head on the bypass stands where the model puts it for each way out
  [['fe101', 'FE-101', 'sep_flare'], ['ft101', 'FT-101', 'sep_water'], ['ft102', 'FT-102', 'sep_oil'], ['ft201', 'FT-201', 'lp_flare']].forEach(function (q) { if (!view.lines[q[2]]) return; inst(q[0], METER[q[0]](T), q[0] === 'ft201' ? 'lp' : 'separator', q[1], [q[1]]); });
  if (isIn(view, 'esd')) out.push({ id: 'button', button: true, at: [-12.6, 1.03, 1.66], tag: 'ESD', name: 'button', kind: 'gauge', item: 'esd', reads: [] });
  return out;
}
var METER = { fe101: function (T) { return T.small['FE-101']; }, ft101: function () { return [6.3, 0.72, 0.95]; }, ft102: function () { return [8.1, 0.72, 0.95]; }, ft201: function (T) { return T.small['FT-201']; } };
// the thing a part of the model belongs to
function thingOf(list, part) { if (!part) return null; var q = part.valve || part.inst; if (part.role === 'button') q = 'button'; return q ? list.filter(function (t) { return t.id === q; })[0] || null : null; }
function fullName(t) { return t.tag ? t.tag + ', ' + t.name : capital(t.name); }
function word(t) { return t.id === 'button' ? 'button' : t.kind === 'pump' ? 'pump' : t.kind === 'valve' ? 'valve' : /^ft|^fe/.test(t.id) ? 'meter' : /^[pl]s|^pd/.test(t.id) ? 'switch' : 'gauge'; }

// ═══ 4 Cards on the picture ═════════════════════════════════════════════
// one card as shapes from its own corner. o: {w0: least width, tip: show the advice, wrap: width for text, next: '2 of 5' or '', touch, acts: [[id, label]], rows, narrow}. → {D, w, h}
function put(e, k, v) { v = String(v); if (e.getAttribute(k) !== v) e.setAttribute(k, v); }
function hold(t) { return String(t).replace(/(\d) (%|[A-Za-z°])/g, '$1\u00a0$2'); }      // a number and its unit stay on one line
function shapeOf(c, o, measure) {
  var K = DOOR.kit;
  var S = rig().COLOURS.states[c.status], bad = c.status === 'alarm' || c.status === 'warn', cold = c.status === 'hyd', col = o.tip || o.pick ? BLUE : bad ? S.light.line : c.off ? '#8b959d' : FRAME, P = 10, D = [], y = 0, big = o.narrow ? 14.5 : 16, hH = 25, w, x, cw = [], wrap = o.wrap || 300;
  var tw = c.tag ? measure(c.tag, 13, 600) : 0, nw = c.name ? measure(c.name, 12, 400) + (tw ? 8 : 0) : 0, sign = bad || cold ? S.sign + ' ' : '', sw = sign ? measure(sign, 13, 600) : 0, bw = o.next ? measure(o.next + ' ›', 12, 600) + 24 : 0, bh = o.touch ? 40 : 25;
  if (o.next && o.touch) hH = 40; w = Math.max(P * 2 + sw + tw + nw + bw, o.w0 || 0);
  var cells = c.cells || []; cells.forEach(function (q) { cw.push(P * 2 + (q.pre ? measure(q.pre, 12, 400) + 5 : 0) + measure(q.v, q.off || q.small ? 12.5 : big, q.off || q.small ? 400 : 600) + (q.u ? measure(q.u, 12, 400) + 5 : 0)); }); w = Math.max(w, cw.reduce(function (a, b) { return a + b; }, 0));
  if (o.tip) w = Math.max(w, wrap); var text = []; (c.words || []).forEach(function (t, i) { text.push([t, (bad || cold) && !i ? S.light.line : SOFT, (bad || cold) && !i ? 600 : 400]); }); if (text.length || o.rows) w = Math.max(w, Math.min(wrap, text.reduce(function (a, t) { return Math.max(a, measure(t[0], 12, t[2]) + P * 2); }, 0)));
  if (o.rows) o.rows.forEach(function (r) { w = Math.max(w, Math.min(wrap, measure(r[0], 12, 400) + measure(r[1], 12, 600) + P * 2 + 18)); });
  w = Math.ceil(w); D.push(['r', 0, 0, w, 0, '#ffffff', col, o.tip || o.pick ? 2 : bad ? 1.8 : 1.2]);
  x = P; if (sign) { D.push(['t', x, hH / 2 + 4.6, sign.trim(), 13, 600, S.light.line, 'start']); x += sw; } if (tw) { D.push(['t', x, hH / 2 + 4.6, c.tag, 13, 600, c.off ? OFF : INK, 'start']); x += tw + 8; } if (c.name) D.push(['t', x, hH / 2 + 4.6, c.name, 12, 400, SOFT, 'start']);
  if (o.next) D.push(['p', 'M' + (w - bw) + ' 0V' + hH, '', '#c9ced2', 1], ['t', w - bw / 2, hH / 2 + 4.4, o.next + ' ›', 12, 600, BLUE, 'middle']); y = hH;
  if (cells.length) { D.push(['p', 'M0 ' + y + 'H' + w, '', '#c9ced2', 1]); var rh = o.narrow ? 25 : 29, X = 0, extra = Math.max(0, w - cw.reduce(function (a, b) { return a + b; }, 0)) / cells.length; cells.forEach(function (q, i) {
    var a = X + P, z = y + rh / 2 + big * 0.36, plain = q.off || q.small; if (i) D.push(['p', 'M' + Math.round(X) + ' ' + y + 'v' + rh, '', '#c9ced2', 1]); D.push(['t', a, z, q.pre || '', 12, 400, SOFT, 'start']); if (q.pre) a += measure(q.pre, 12, 400) + 5;
    D.push(['t', a, z, q.v, plain ? 12.5 : big, plain ? 400 : 600, q.off || q.stale || q.bad ? OFF : INK, 'start']); a += measure(q.v, plain ? 12.5 : big, plain ? 400 : 600) + 5; D.push(['t', a, z, q.u || '', 12, 400, SOFT, 'start']); X += cw[i] + extra; }); y += rh; }
  if (text.length || o.tip || o.rows && o.rows.length) { D.push(['p', 'M0 ' + y + 'H' + w, '', '#c9ced2', 1]); y += 5; }
  text.forEach(function (t) { var r = K.T.para(P, y, hold(t[0]), w - P * 2, measure, { size: 12, weight: t[2], col: t[1], line: 16 }); D = D.concat(r.D); y += r.h; });
  if (o.rows) o.rows.forEach(function (r) { D.push(['t', P, y + 12, r[0], 12, 400, SOFT, 'start'], ['t', w - P, y + 12, r[1], 12, 600, INK, 'end']); y += 17; });
  if (o.tip) { if (text.length) y += 3; var t = K.T.para(P, y, c.tip, w - P * 2, measure, { size: 13, col: '#20262b', line: 17 }); D = D.concat(t.D); y += t.h; }
  if (text.length || o.tip || o.rows && o.rows.length) y += 6;
  if (o.acts && o.acts.length) { var by = y + 2, ah = o.touch ? 40 : 28; o.acts.forEach(function (a) { D.push(['b', P, by, w - P * 2, ah, a[2] || BLUE, a[1], 12.5, a[0]]); by += ah + 6; }); y = by + 4; }
  D[0][4] = Math.round(y); return { D: D, w: w, h: Math.round(y), next: o.next ? { x: w - bw, w: bw, h: hH } : null };
}
// A free place for every card. cards: [{px, py, w, h, tip, was: [x, y]}]; room; keep: boxes nothing may stand on; busy(x0, y0, x1, y1) → 0…1 how much of the drawing would be hidden there.
// The line goes up or down from the point and then level to the card, as on a drawing. Writes x, y, ok, lead: a path
function settle(cards, room, keep, busy, mind) {
  var pass, L = cards.slice().sort(function (a, b) { return (b.tip ? 1 : 0) - (a.tip ? 1 : 0); });
  function cut(a, b, g) { return a.x0 < b.x1 + g && a.x1 > b.x0 - g && a.y0 < b.y1 + g && a.y1 > b.y0 - g; }
  function legs(c, x, y) { var X = clamp(c.px, x + 8, x + c.w - 8), hY = clamp(y + 12, y, y + c.h); if (X === c.px) return c.py < y ? [[c.px, c.py, c.px, y]] : c.py > y + c.h ? [[c.px, c.py, c.px, y + c.h]] : []; return [[c.px, c.py, c.px, hY], [c.px, hY, c.px < x ? x : x + c.w, hY]]; }
  function through(l, b, g) { return l.some(function (s) { return Math.min(s[0], s[2]) < b.x1 + g && Math.max(s[0], s[2]) > b.x0 - g && Math.min(s[1], s[3]) < b.y1 + g && Math.max(s[1], s[3]) > b.y0 - g; }); }
  function cross(a, b) { return a.some(function (s) { return through(b, { x0: Math.min(s[0], s[2]), x1: Math.max(s[0], s[2]), y0: Math.min(s[1], s[3]), y1: Math.max(s[1], s[3]) }, 3); }); }
  function best(c) {
    var m = 1e9, at = null, ys = [], y, xs = [c.px - c.w / 2, c.px - 14, c.px - c.w + 14, c.px + 18, c.px - c.w - 18, c.px + 50, c.px - c.w - 50, c.px + 95, c.px - c.w - 95, c.px + 150, c.px - c.w - 150]; for (y = room.y0; y <= room.y1 - c.h; y += 13) ys.push(y); if (c.was) { xs.unshift(c.was[0]); ys.unshift(c.was[1]); } c.ok = false;
    xs.forEach(function (x) { x = Math.round(clamp(x, room.x0, Math.max(room.x0, room.x1 - c.w))); ys.forEach(function (y) {
      y = Math.round(y); var b = { x0: x, y0: y, x1: x + c.w, y1: y + c.h }, i, q, l, s; if (b.y1 > room.y1) return; for (i = 0; i < keep.length; i++) if (cut(b, keep[i], 6)) return; if (c.px > b.x0 - 6 && c.px < b.x1 + 6 && c.py > b.y0 - 10 && c.py < b.y1 + 10) return;
      l = legs(c, x, y); var far = l.reduce(function (a, g) { return a + Math.abs(g[2] - g[0]) + Math.abs(g[3] - g[1]); }, 0); s = l.reduce(function (a, g) { return a + Math.abs(g[2] - g[0]) * 0.6 + Math.abs(g[3] - g[1]) * 0.45; }, 0) + Math.max(0, far - 150) * 0.9 + busy(b.x0, b.y0, b.x1, b.y1) * 230; for (i = 0; i < keep.length; i++) if (through(l, keep[i], 2)) s += 400; for (i = 0; mind && i < mind.length; i++) if (mind[i][0] > b.x0 - 3 && mind[i][0] < b.x1 + 3 && mind[i][1] > b.y0 - 3 && mind[i][1] < b.y1 + 3) s += mind[i][2]; else if (Math.abs(mind[i][0] - c.px) > 9 && through(l, { x0: mind[i][0], x1: mind[i][0], y0: mind[i][1] - 14, y1: mind[i][1] + 14 }, 5)) s += mind[i][2] * 1.2;
      for (i = 0; i < L.length && s < m; i++) { q = L[i]; if (q === c) continue; if (q.px > b.x0 - 5 && q.px < b.x1 + 5 && q.py > b.y0 - 5 && q.py < b.y1 + 5) s += 240; if (!q.ok) continue; if (cut(b, q.box, 9)) return; if (through(l, q.box, 4)) s += 420; if (through(q.legs, b, 4)) s += 420; if (cross(l, q.legs)) s += 200; }
      if (c.was && x === c.was[0] && y === c.was[1]) s -= 90; if (s < m) { m = s; at = { x: x, y: y, box: b, legs: l }; } }); });
    if (at && m < 900) { c.ok = true; c.x = at.x; c.y = at.y; c.box = at.box; c.legs = at.legs; }
  }
  L.forEach(function (c) { c.ok = false; }); for (pass = 0; pass < 3; pass++) L.forEach(best);
  L.forEach(function (c) { c.lead = c.ok ? c.legs.map(function (s) { return 'M' + s.slice(0, 2).join(' ') + 'L' + s.slice(2).join(' '); }).join('') : ''; }); return cards;
}
var LIB = { painted: painted, ORDER: ORDER, LABEL: LABEL, CARDS: CARDS, DOES: DOES, EYE: EYE, points: points, wayOf: wayOf, placeAt: placeAt, nearest: nearest, stopsOf: stopsOf, things: things, thingOf: thingOf, cardsOf: cardsOf, aim: aim, settle: settle, fullName: fullName, wide: wide };

// ═══ 5 The picture ══════════════════════════════════════════════════════
var CSS = '.wsv .wk{position:absolute;inset:0;overflow:hidden}.wsv .wk>canvas{position:absolute;left:0;top:0;display:block;cursor:grab;touch-action:pan-y}.wsv .wk>canvas:focus{outline:none}.wsv .wk>canvas:focus-visible{outline:2px solid #1b5fa6;outline-offset:-3px}.wsv .wk-over{position:absolute;left:0;top:0;pointer-events:none;overflow:hidden}.wsv .wk-over text{font-family:inherit}.wsv .wk-over .wk-c{pointer-events:auto;cursor:pointer}.wsv .wk-over [role=button]{cursor:pointer}.wsv .wk-over .wk-c[role=group]{cursor:default}@media (hover:hover){.wsv .wk-over .wk-c[role=button]:hover>rect:first-child{fill:#f2f7fc}.wsv .wk-over .wk-c g[role=button]:hover>rect{fill:#e8f0f8}}.wsv .wk-over .wk-c:focus{outline:none}.wsv .wk-over .wk-c:focus-visible{outline:2px solid #1b5fa6;outline-offset:2px}' +
  '.wsv .wk-b{appearance:none;-webkit-appearance:none;box-sizing:border-box;position:absolute;display:flex;align-items:center;gap:10px;height:40px;min-height:0;margin:0;padding:0 14px;border:1px solid #20262b;border-radius:0;background:#fff;color:#14191d;font-size:13.5px;font-weight:600;line-height:1.35;font-family:inherit;cursor:pointer;white-space:nowrap;overflow:hidden}.wsv .wk-b span{overflow:hidden;text-overflow:ellipsis}.wsv .wk-b svg{flex:none}.wsv .wk-next{background:#3f4a53;border-color:#3f4a53;color:#fff;justify-content:space-between}.wsv .wk-b[aria-disabled=true]{color:#6d767d;background:#eef0f1;border-color:#b9c0c5;cursor:default}@media (hover:hover){.wsv .wk-b:not([aria-disabled=true]):hover{background:#e8f0f8}.wsv .wk-next:not([aria-disabled=true]):hover{background:#2f3840}}.wsv .wk-b:focus-visible,.wsv .wk-map svg:focus-visible{outline:2px solid #1b5fa6;outline-offset:2px}' +
  '.wsv .wk-map{position:absolute;background:#fff;border:1px solid #8c959c}.wsv .wk-map button{appearance:none;-webkit-appearance:none;display:block;box-sizing:border-box;width:100%;min-height:0;margin:0;padding:0 10px;border:0;border-bottom:1px solid #c9ced2;border-radius:0;background:#eceeef;color:#14191d;font-size:12.5px;font-weight:600;line-height:1;font-family:inherit;text-align:left;cursor:pointer}.wsv .wk-map svg{display:block;cursor:pointer;touch-action:manipulation}.wsv .wk-map text{font-family:inherit}' +
  '.wsv .wk-quiz{position:absolute;box-sizing:border-box;background:#fff;border:2px solid #1b5fa6;padding:10px 12px 12px;color:#14191d;font-size:13px;line-height:1.35}.wsv .wk-quiz .wk-qh{display:flex;justify-content:space-between;gap:10px;font-size:12px;color:#3c444b}.wsv .wk-quiz .wk-qt{margin-top:5px;font-size:15px;font-weight:600}.wsv .wk-quiz .wk-qa{margin-top:6px}.wsv .wk-quiz .is-right{color:#1f7a44;font-weight:600}.wsv .wk-quiz .is-wrong{color:#b01f29;font-weight:600}.wsv .wk-quiz .wk-qb{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.wsv .wk-quiz .wk-qb button{position:static;height:30px;padding:0 12px;font-size:13px;border-color:#8c959c}.wsv .wk-quiz .wk-qb button.is-main{background:#3f4a53;border-color:#3f4a53;color:#fff}.wsv .wk-quiz .wk-qb button.is-letter{min-width:38px;justify-content:center;border-color:#1b5fa6;color:#1b5fa6}@media (pointer:coarse){.wsv .wk-b{height:44px}.wsv .wk-quiz .wk-qb button{height:42px;min-width:44px}.wsv .wk-map button{height:40px}}' +
  '.wsv .wk.is-short .wk-b{padding:0 10px;gap:6px}.wsv .wk.is-short .wk-back{justify-content:center}.wsv .wk.is-short .wk-back span{display:none}.wsv .wk-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}';
var ARROW = { l: '<svg width="11" height="18" viewBox="0 0 11 18" aria-hidden="true" focusable="false"><path d="M9.5 1.5L2 9l7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>', r: '<svg width="11" height="18" viewBox="0 0 11 18" aria-hidden="true" focusable="false"><path d="M1.5 1.5L9 9l-7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>' };
function mk(doc, tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function strip(m, way, from, to, half) {      // a band on the ground along the way
  var pts = [], s, i; for (s = from; s < to; s += 0.25) pts.push(placeAt(way, s)); pts.push(placeAt(way, to)); if (pts.length < 2) return;
  var side = pts.map(function (p, k) { var a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], d = dist(a, b) || 1; return [-(b[1] - a[1]) / d * half, (b[0] - a[0]) / d * half]; });
  for (i = 1; i < pts.length; i++) m.poly([[pts[i - 1][0] - side[i - 1][0], 0.012, pts[i - 1][1] - side[i - 1][1]], [pts[i - 1][0] + side[i - 1][0], 0.012, pts[i - 1][1] + side[i - 1][1]], [pts[i][0] + side[i][0], 0.012, pts[i][1] + side[i][1]], [pts[i][0] - side[i][0], 0.012, pts[i][1] - side[i][1]]], [0, 1, 0], false);
}
function ring(m, c, r0, r1, y) { for (var k = 0; k < 40; k++) { var a = k * PI / 20, b = a + PI / 20; m.poly([[c[0] + r0 * Math.cos(a), y, c[1] + r0 * Math.sin(a)], [c[0] + r1 * Math.cos(a), y, c[1] + r1 * Math.sin(a)], [c[0] + r1 * Math.cos(b), y, c[1] + r1 * Math.sin(b)], [c[0] + r0 * Math.cos(b), y, c[1] + r0 * Math.sin(b)]], [0, 1, 0], false); } }

function own(cx) {
  var o = cx.o, F = cx.F, L = cad(), K = DOOR.kit, R = rig(), doc = F.stage.ownerDocument, NS = L.NS, w = null, S = { w: 0, h: 0 }, ins = { top: 0, bottom: 0, left: 0, right: 0, card: null, keep: [] }, over = false, max = false, calm = !!o.reducedMotion;
  var root = mk(doc, 'div', 'wk'), cv = doc.createElement('canvas'), svg = doc.createElementNS(NS, 'svg'), gLead = doc.createElementNS(NS, 'g'), gCards = doc.createElementNS(NS, 'g'), gSigns = doc.createElementNS(NS, 'g'), back = mk(doc, 'button', 'wk-b wk-back'), next = mk(doc, 'button', 'wk-b wk-next'), ahead = mk(doc, 'button', 'wk-b wk-ahead', 'Look ahead again'), mapB = mk(doc, 'button', 'wk-b wk-mapb', 'Map'), map = mk(doc, 'div', 'wk-map'), mapH = mk(doc, 'button', '', 'Map'), mapS = doc.createElementNS(NS, 'svg'), gMap = doc.createElementNS(NS, 'g'), gYou = doc.createElementNS(NS, 'g'), quizE = mk(doc, 'div', 'wk-quiz'), hint = mk(doc, 'div', 'cad-hint', 'Click the picture first, or hold Ctrl, to walk with the wheel'), sr = mk(doc, 'div', 'wk-sr');
  cv.className = 'wts3d-canvas'; cv.tabIndex = 0; cv.setAttribute('role', 'application'); svg.setAttribute('class', 'wk-over'); svg.setAttribute('role', 'group'); svg.setAttribute('aria-label', 'Readings and names in the picture'); [gLead, gSigns, gCards].forEach(function (g) { svg.appendChild(g); }); gLead.setAttribute('aria-hidden', 'true');
  [back, next, ahead, mapB, mapH].forEach(function (b) { b.type = 'button'; }); back.innerHTML = ARROW.l + '<span></span>'; next.innerHTML = '<span></span>' + ARROW.r; back.setAttribute('data-wk', 'back'); next.setAttribute('data-wk', 'next'); ahead.style.display = 'none'; mapS.appendChild(gMap); mapS.appendChild(gYou); gMap.setAttribute('aria-hidden', 'true'); gYou.setAttribute('aria-hidden', 'true'); mapS.setAttribute('role', 'slider'); mapS.setAttribute('tabindex', '0'); mapS.setAttribute('aria-label', 'Map: place on the way'); mapS.setAttribute('aria-valuemin', '1'); map.appendChild(mapH); map.appendChild(mapS); sr.setAttribute('role', 'status'); quizE.style.display = 'none'; quizE.setAttribute('role', 'group'); quizE.setAttribute('aria-label', 'Quiz');
  [cv, svg, hint, map, mapB, back, next, ahead, quizE, sr].forEach(function (e) { root.appendChild(e); }); F.stage.appendChild(root);

  // ── where the eye is ──
  var way = null, line = null, stops = [], T = [], cur = 'wellhead', at = 0, yaw = 0, pitch = 0, zoom = 1, move = null, moved = nowMs(), still = false, dirty = true, shown = null, cams = {}, quiet = false, mapOpen = null, tip = {}, pick = null;
  function v() { return shown || cx.view(); }
  function small() { return S.w < 620 || S.h < 330; }
  function spread(view) { shown = view; way = wayOf(view); line = wayOf(view, painted(view)); stops = stopsOf(view); T = things(view); cams = {}; still = false; dirty = true; pick = null; seenBy = {}; if (stops.indexOf(cur) < 0) { cur = stops.reduce(function (a, id) { return Math.abs(ORDER.indexOf(id) - ORDER.indexOf(cur)) < Math.abs(ORDER.indexOf(a) - ORDER.indexOf(cur)) ? id : a; }); at = way.at[cur]; move = null; } else if (!move && was !== null) at = Math.abs(was - at) < 0.02 ? way.at[cur] : clamp(at, 0, way.at[stops[stops.length - 1]]); was = way.at[cur]; tell(); F.show(); drawMap(); if (quiz && quiz.q) { quiz.q = null; marks = {}; } }
  var was = null, seenBy = {}, marks = {}, quiz = null;
  function room() { var c = ins.card, x1 = S.w - ins.right, x0 = ins.left; if (c && c.w > 0) { if (c.x > S.w * 0.4) x1 = Math.min(x1, c.x); else if (c.x + c.w < S.w * 0.6) x0 = Math.max(x0, c.x + c.w); } if (x1 - x0 < 200) { x0 = 0; x1 = S.w; } return { x0: x0 + 8, y0: ins.top + 8, x1: x1 - 8, y1: S.h - ins.bottom - 8 }; }
  function camOf(id, W, H, r) { var pts = SEES[id](L.lay(v()).D)[W / H < 1.25 ? 1 : 0], a = placeAt(way, way.at[id]), p, q; if (W / H >= 1.25 && H >= 460 && id !== 'desander' && id !== stops[stops.length - 1]) { for (p = line.at[id]; p < line.all; p += 0.2) { q = placeAt(line, p); if (dist(q, a) >= 4.3) { pts = pts.concat([[q[0], 0, q[1]]]); break; } } }      // the line on the ground runs on in sight
    return aim([a[0], EYE, a[1]], pts, W, H, r, 30, W / H < 1 ? 78 : 66); }
  // the room the points of a stop shall fill: between the buttons; in a small window over the card with the advice, or beside it in a low wide one, and under the quiz
  function stopCam(id) {
    if (cams[id]) return cams[id]; var r = room(), n = small(), top = navTop(), q; if (!n) q = { x0: r.x0 + 34, x1: r.x1 - 34, y0: r.y0 + 50, y1: r.y1 - (S.h < 460 ? 40 : 66) };
    else { q = { x0: r.x0 + 6, x1: r.x1 - 6, y0: r.y0 + 30, y1: top - 8 }; if (cx.val.show === 'show') { if (S.w >= 620) { q.x0 = r.x0 + 356; q.y0 = r.y0 + 12; q.y1 = S.h - 16; } else q.y1 = Math.max(q.y0 + 80, top - 116); } else if (cx.val.show === 'quiz') { if (S.w >= 620) { q.x0 = r.x0 + 356; q.y1 = S.h - 16; } else q.y0 = Math.min(r.y0 + 150, top - 100); } }
    return (cams[id] = camOf(id, S.w, S.h, q));
  }
  // small windows: the control of the page stands in the lower right corner; the buttons stand beside it when they fit, else over it
  function corner() { var k = null; (ins.keep || []).forEach(function (q) { if (q.y + q.h > S.h - 60 && q.x + q.w > S.w - 40) k = q; }); return k; }
  function navTop() { var r = room(), k = corner(), tall = F.touch ? 44 : 40; return (k && k.x - r.x0 < 196 ? Math.min(r.y1, k.y - 6) : r.y1) - tall; }
  function base(s) {
    var i = 0, n = stops.length, a, b, k, A, B, p = placeAt(way, s), sA; while (i < n - 1 && way.at[stops[i + 1]] <= s) i++; a = stops[i]; b = stops[Math.min(n - 1, i + 1)]; sA = way.at[a]; k = a === b || s <= sA ? 0 : clamp((s - sA) / (way.at[b] - sA), 0, 1); k = k * k * (3 - 2 * k); A = stopCam(a); B = stopCam(b);
    return { eye: [p[0], EYE, p[1]], az: turnTo(A.az, B.az, k), el: A.el + (B.el - A.el) * k, fov: A.fov + (B.fov - A.fov) * k };
  }
  function cam() { var c = base(at); c.az += yaw; c.el = clamp(c.el + pitch, -80, 60); c.fov = clamp(c.fov / zoom, 14, 84); return c; }
  function touchd() { moved = nowMs(); still = false; dirty = true; }
  function nearestStop(s) { return stops.reduce(function (a, id) { return Math.abs(way.at[id] - s) < Math.abs(way.at[a] - s) ? id : a; }); }
  function tell() {
    var i = stops.indexOf(cur), n = stops.length, a = stops[i - 1], b = stops[i + 1], view = v(); if (cx.val.stop !== cur) { quiet = true; F.take('walkStop', cur); quiet = false; } F.say('Stop ' + (i + 1) + ' of ' + n);
    [[back, a, 'Back: '], [next, b, 'Next stop: ']].forEach(function (q) { q[0].querySelector('span').textContent = q[1] ? LABEL[q[1]] : q[0] === back ? (small() ? 'Start' : 'Start of the line') : small() ? 'End' : 'End of the line'; if (q[1]) { q[0].removeAttribute('aria-disabled'); q[0].setAttribute('aria-label', q[2] + LABEL[q[1]]); } else { q[0].setAttribute('aria-disabled', 'true'); q[0].setAttribute('aria-label', q[0] === back ? 'Start of the line' : 'End of the line'); } });
    cv.setAttribute('aria-label', 'Walk the line, stop ' + (i + 1) + ' of ' + n + ': ' + (view && view.items[ITEM[cur]] ? view.items[ITEM[cur]].tag + ', ' : '') + LABEL[cur] + '. Arrow left and right look round, up and down walk, Page Down and Page Up go to the next stop and back, 0 looks ahead');
    mapS.setAttribute('aria-valuemax', String(n)); mapS.setAttribute('aria-valuenow', String(i + 1)); mapS.setAttribute('aria-valuetext', LABEL[cur]);
  }
  function arrive() { var n = nearestStop(at); if (n !== cur) { cur = n; pick = null; w.repaint(); tell(); drawMap(); } }
  // to a length on the way, looking as that place looks; a jump when less motion is asked for
  function goTo(s, look) { if (!way) return; s = clamp(s, 0, way.at[stops[stops.length - 1]]); pick = null; if (calm || !w) { at = s; yaw = pitch = 0; zoom = 1; move = null; arrive(); touchd(); return; } move = { a: at, b: s, yaw: yaw, pitch: pitch, zoom: zoom, t: 0, T: clamp(0.5 + Math.abs(s - at) * 0.22, 0.5, 3.2) }; touchd(); }
  function goStop(id) { if (way && stops.indexOf(id) >= 0) goTo(way.at[id]); }
  function step(m) { if (!way) return; move = null; at = clamp(at + m, 0, way.at[stops[stops.length - 1]]); arrive(); touchd(); }
  function jump(d) { var i = clamp(stops.indexOf(move ? nearestStop(move.b) : cur) + d, 0, stops.length - 1); if (!move && stops[i] === cur && Math.abs(at - way.at[cur]) < 0.05) return; F.set('stop', stops[i]) ; goStop(stops[i]); }
  function turn(a, e) { move = null; yaw = clamp(yaw + a, -180 * 2, 180 * 2); var b = base(at).el; pitch = clamp(b + pitch + e, -75, 55) - b; touchd(); }
  function straight() { goTo(way.at[cur]); }
  // turns the look to a point, as when the answer of the quiz stands outside the picture
  function lookAt(p) { var b = base(at), t = L.toward(b.eye, p, 50), y = turnTo(b.az, t.az, 1) - b.az, q = t.el - b.el; if (calm) { yaw = y; pitch = q; touchd(); } else { move = { a: at, b: at, yaw: yaw, pitch: pitch, zoom: zoom, yaw2: y, pitch2: q, t: 0, T: 0.6 }; touchd(); } }

  // ── the map ──
  var M = { k: 1, x: 0, z: 0, w: 0, h: 0 }, mapInk = [];
  function mapWanted() { return mapOpen === null ? !small() : mapOpen; }
  function drawMap() {
    var view = v(); if (!way || !view || !S.w) return; var D0 = L.lay(view).D, x0 = -18.8, x1 = 25.6 + D0, z0 = -6.4, z1 = 11.2, mw = M.w, D = [], states = R.COLOURS.states; M.k = mw / (x1 - x0); M.x = x0; M.z = z0; M.h = Math.round((z1 - z0) * M.k); mapS.setAttribute('width', mw); mapS.setAttribute('height', M.h); function X(x) { return Math.round((x - x0) * M.k * 10) / 10; } function Z(z) { return Math.round((z - z0) * M.k * 10) / 10; }
    var P = ''; L.routes(view).forEach(function (r) { r[1].forEach(function (p, i) { P += (i ? 'L' : 'M') + X(p[0]) + ' ' + Z(p[2]); }); }); D.push(['p', P, '', '#b4bbc0', 1]);
    Object.keys(view.items).forEach(function (id) { if (!isIn(view, id) || id === 'lp' || id === 'heaterChoke') return; var c = L.corners(id, view), a = c[0], b = c[7], st = view.items[id].status, bad = st === 'alarm' || st === 'warn'; D.push(['r', X(a[0]), Z(a[2]), Math.max(4, X(b[0]) - X(a[0])), Math.max(4, Z(b[2]) - Z(a[2])), bad ? states[st].light.fill : id === ITEM[cur] ? '#a9c3dc' : '#d3d8db', bad ? states[st].light.line : '#5d676e', 1]); });
    var W = '', i, end = line.at[stops[stops.length - 1]]; for (i = 0; i < line.P.length && line.L[i] <= end + 1e-6; i += 2) W += (W ? 'L' : 'M') + X(line.P[i][0]) + ' ' + Z(line.P[i][1]); i = placeAt(line, end); W += 'L' + X(i[0]) + ' ' + Z(i[1]); D.push(['p', W, '', BLUE, 2]);
    stops.forEach(function (id) { var p = placeAt(line, line.at[id]), r = 3.4; D.push(['p', 'M' + (X(p[0]) - r) + ' ' + Z(p[1]) + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0Z', '#ffffff', BLUE, 1.6]); });
    mapInk = D; L.svgPaint(gMap, D); drawYou();
  }
  function youOf(c, W, H) { var p = c.eye, half = Math.atan(Math.tan(c.fov * PI / 360) * W / H), a = Math.atan2(-Math.cos(c.az * PI / 180), -Math.sin(c.az * PI / 180)), l = 4.6 * M.k, x = (p[0] - M.x) * M.k, z = (p[2] - M.z) * M.k, r1 = function (q) { return Math.round(q * 10) / 10; }, r = 5; return [['p', 'M' + r1(x) + ' ' + r1(z) + 'L' + r1(x + l * Math.cos(a - half)) + ' ' + r1(z + l * Math.sin(a - half)) + 'L' + r1(x + l * Math.cos(a + half)) + ' ' + r1(z + l * Math.sin(a + half)) + 'Z', '#a9c6e4', '', 0], ['p', 'M' + r1(x - r) + ' ' + r1(z) + 'a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z', BLUE, '#ffffff', 1.2]]; }
  function drawYou() { if (way && M.w && map.style.display !== 'none') L.svgPaint(gYou, youOf(cam(), S.w, S.h)); }

  // ── sizes of the parts that lie over the picture ──
  var boxes = [], ratio = 1.5;      // ratio: points of the screen for one of the page; fewer while a walk is not smooth
  function place() {
    if (S.w < 2) return; var n = small(), r = room(), tall = F.touch ? 44 : 40, keep = ins.keep || [], floor = r.y1, right = r.x1, k0 = corner(), openMap = mapWanted(), mh, mw, y; boxes = [];
    keep.forEach(function (q) { boxes.push({ x0: q.x, y0: q.y, x1: q.x + q.w, y1: q.y + q.h }); });
    function put(e, x, y1, ww, h1) { e.style.left = Math.round(x) + 'px'; e.style.top = Math.round(y1) + 'px'; e.style.width = ww ? Math.round(ww) + 'px' : ''; if (h1) e.style.height = h1 + 'px'; }
    function long(b) { return Math.ceil(F.measure(b.textContent, 13.5, 600)) + 28 + 26; }
    mapB.style.display = n ? '' : 'none'; mapB.setAttribute('aria-expanded', openMap ? 'true' : 'false'); mapH.textContent = openMap ? 'Map ▾' : 'Map ▸'; mapH.setAttribute('aria-expanded', openMap ? 'true' : 'false'); mapH.setAttribute('aria-label', openMap ? 'Map, shut it' : 'Map, open it'); mapH.style.height = F.touch ? '40px' : '26px';
    if (n) {
      y = navTop(); floor = y + tall; var beside = k0 && y + tall > k0.y, end = beside ? k0.x - 8 : r.x1, short1 = end - r.x0 < 330, mid = short1 ? 54 : 62, bw1 = S.w >= 620 ? 135 : short1 ? 44 : Math.min(200, (end - r.x0 - mid - 12) / 2), nw1 = short1 ? Math.min(150, end - r.x0 - mid - 12 - bw1) : bw1; root.classList.toggle('is-short', !!short1); put(back, r.x0, y, bw1); put(mapB, r.x0 + bw1 + 6, y, mid); put(next, r.x0 + bw1 + mid + 12, y, nw1); boxes.push({ x0: r.x0, y0: y, x1: r.x0 + bw1 + nw1 + mid + 12, y1: floor });
      map.style.display = openMap ? '' : 'none'; mapH.style.display = 'none'; mw = Math.min(r.x1 - r.x0, 330); M.w = Math.round(mw) - 2; put(map, r.x0, r.y0, mw); mh = M.w * 17.6 / 44.4; map.style.top = Math.round(y - 6 - mh - 2) + 'px'; if (openMap) boxes.push({ x0: r.x0, y0: y - 8 - mh, x1: r.x0 + mw, y1: y - 6 });
    } else {
      root.classList.remove('is-short'); map.style.display = ''; mapH.style.display = ''; mapS.style.display = openMap ? '' : 'none'; mw = openMap ? clamp(S.w * 0.235, 210, 300) : 84; if (S.h < 430) mw = openMap ? Math.min(mw, 236) : mw; M.w = Math.round(mw) - 2; mh = (F.touch ? 40 : 26) + (openMap ? Math.round(M.w * 17.6 / (44.4 + (way ? L.lay(v()).D : 0))) : 0) + 2; floor = r.y1; if (k0 && k0.x < right) floor = Math.min(floor, k0.y - 6);
      put(map, right - mw, floor - mh, mw); boxes.push({ x0: right - mw, y0: floor - mh, x1: right, y1: floor }); var x1 = Math.min(right - mw, k0 && k0.x < right ? k0.x : 1e9) - 10, nw = clamp(long(next), 150, 210), bw = clamp(long(back), 150, 210); y = r.y1 - tall; if (x1 - r.x0 < nw + bw + 10) { nw = bw = Math.max(90, (x1 - r.x0 - 10) / 2); } put(next, x1 - nw, y, nw); put(back, r.x0, y, bw); boxes.push({ x0: x1 - nw, y0: y, x1: x1, y1: r.y1 }, { x0: r.x0, y0: y, x1: r.x0 + bw, y1: r.y1 });
    }
    var turned = !move && (Math.abs(yaw) > 5 || Math.abs(pitch) > 5 || Math.abs(zoom - 1) > 0.05 || way && Math.abs(at - way.at[cur]) > 0.6); ahead.style.display = turned ? '' : 'none'; if (turned) { ahead.textContent = 'Back to the stop'; var aw = Math.ceil(F.measure(ahead.textContent, 13.5, 600)) + 32, ax = n ? r.x1 - aw : Math.max(r.x0 + 220, (r.x0 + r.x1 - mw - aw) / 2), ay = n ? r.y0 : y; if (!n && ax + aw > parseFloat(next.style.left) - 10) { ax = r.x1 - aw; ay = r.y0; } put(ahead, ax, ay, aw); boxes.push({ x0: ax, y0: ay, x1: ax + aw, y1: ay + tall }); }
    if (quizE.style.display !== 'none') { var qw = quizWide(); quizE.style.width = qw + 'px'; quizE.style.left = r.x0 + 'px'; quizE.style.top = r.y0 + 'px'; var qh = quizE.offsetHeight || 120; boxes.push({ x0: r.x0, y0: r.y0, x1: r.x0 + qw, y1: r.y0 + qh }); }
  }

  function quizWide() { var r = room(); return Math.min(r.x1 - r.x0, S.w < 620 ? 420 : 340); }      // beside the scene in a low wide window, over it on a phone

  // ── what may be written where: a coarse raster of what stands in the picture, scanned once the eye rests ──
  var grid = null, GX = 20, GY = 12;
  function busyOf(g, W, H) { return function (x0, y0, x1, y1) { var a = clamp(Math.floor(x0 / W * GX), 0, GX - 1), b = clamp(Math.ceil(x1 / W * GX), a + 1, GX), c = clamp(Math.floor(y0 / H * GY), 0, GY - 1), d = clamp(Math.ceil(y1 / H * GY), c + 1, GY), s = 0, n = 0, i, j; for (i = a; i < b; i++) for (j = c; j < d; j++) { s += g[j * GX + i]; n++; } return n ? s / n : 0; }; }
  function weigh(h) { if (!h) return 0; var q = h.part; return q.role === 'way' || q.role === 'ring' || q.role === 'grid' ? 0 : q.valve || q.inst || q.role === 'button' ? 1 : /^(skid|support)$/.test(q.role) ? 0.25 : h.d > 14 ? 0.3 : q.role === 'pipe' ? 0.6 : /^(shell|head|wall|roof|ladder|platform)$/.test(q.role) ? 0.45 : 0.9; }
  function scan(g, c, W, H, from, n) { for (var i = from; i < Math.min(GX * GY, from + n); i++) g[i] = weigh(w.hit(c, W, H, (i % GX + 0.5) * W / GX, (Math.floor(i / GX) + 0.5) * H / GY)); return i; }
  // is a point in sight from here: kept as long as the eye stands
  function inSight(c, p, key) { var k = key + '|' + Math.round(at * 50); if (seenBy[k] === undefined) seenBy[k] = w.sees(c, p, 0.42); return seenBy[k]; }

  // ── cards and names ──
  var els = {}, wide0 = {}, list = [], signs = [];
  function fmtO() { return { fmt: o.fmt, fmtParts: o.fmtParts, units: o.units }; }
  function capOf(W, H) { return W < 620 ? 2 : H < 330 ? 3 : H < 460 ? 5 : W * H > 560000 ? 8 : W * H > 380000 ? 6 : W * H > 260000 ? 4 : 2; }
  // the cards for a window: texts and sizes, without places
  function cardsFor(view, stop, c, W, H, r, how) {
    var f = fmtO(); f.sees = how.sees; var all = cardsOf(view, stop, f), n = how.small, out = [], tipId = tip[stop], cap = capOf(W, H); all.forEach(function (q) { var p = L.seen3(c, W, H, q.at); q.px = p.x; q.py = p.y; q.sight = !p.behind && p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1 && p.d < 16 && how.sees(q.at, stop + q.id); });
    if (!all.some(function (q) { return q.id === tipId; })) { var seen1 = all.filter(function (q) { return q.sight; }); tipId = (seen1.filter(function (q) { return q.status === 'alarm'; })[0] || seen1.filter(function (q) { return q.status === 'warn' || q.status === 'hyd'; })[0] || seen1[0] || all[0] || {}).id; }      // until one is chosen: what is in alarm, else the first one
    all.forEach(function (q, i) { var isTip = q.id === tipId && !how.plain; if (how.plain && how.plain(q)) return; if (!isTip && (!q.sight || q.none || q.off || n && !q.cells.length)) return; if (!q.sight) { q.cells = []; q.words = []; } q.isTip = isTip; q.no = i; out.push(q); });
    out.sort(function (a, b) { return (b.isTip ? 1 : 0) - (a.isTip ? 1 : 0) || rank(b.status) - rank(a.status) || a.no - b.no; }); function rank(s) { return s === 'alarm' ? 2 : s === 'warn' ? 1 : 0; }
    out = out.slice(0, cap); out.forEach(function (q) { var key = how.key + stop + q.id + (q.isTip ? 't' : ''), s = shapeOf(q, { tip: q.isTip, wrap: q.isTip ? (n ? Math.min(W - 20, 344) : 300) : 230, w0: wide0[key], next: q.isTip && !how.report && all.length > 1 ? (q.no + 1) + ' of ' + all.length : '', touch: F.touch && !how.report, narrow: n }, F.measure); wide0[key] = s.w; q.shape = s; q.w = s.w; q.h = s.h; q.key = q.id; });
    return out;
  }
  function pickCard(view, c) {
    if (!pick) return null; var q = { id: 'pick', key: 'pick', at: pick.at, tag: '', name: '', cells: [], words: [], status: 'ok', isPick: true }, f = fmtO(), t = pick.thing, acts = [], rows = [], p;
    if (t) { q.tag = t.tag; q.name = t.name; if (!q.tag) { q.tag = capital(t.name); q.name = ''; } if (t.valve) { var val = view.valves[t.valve]; if (!val) return null; q.status = val.status; if (val.sim === false || R.TABLE.valves[t.valve].sim === false) q.words.push(byHand(t.valve)(view)); else q.cells = [valveCell(val, o.fmt)]; } else q.cells = (t.reads || []).map(function (r) { return L.cell(view, r, f); }).filter(Boolean); if (DOES[t.id]) q.words.push(capital(DOES[t.id])); }
    else if (pick.item && view.items[pick.item]) { q.tag = view.items[pick.item].tag; q.name = L.lower(view.items[pick.item].name); q.status = view.items[pick.item].status; if (view.src === 'none') q.cells = [{ pre: '', v: 'no data yet', u: '', off: true }]; else rows = L.listOf(view, pick.item, f, '', false).rows.map(function (z) { return z[0] === 'State' ? [z[0], stateWords(z[1])] : z; }).filter(function (z) { return z[1]; }).slice(0, S.h < 430 ? 4 : 7).map(function (z) { return [z[0], z[1]]; }), q.cells = R.TABLE.items[pick.item].main.slice(0, 2).map(function (z) { return z.slice(0, 2) === 'v:' ? valveCell(view.valves[z.slice(2)], o.fmt) : L.cell(view, z, f); }).filter(function (z) { return z && !z.off; }); }
    else if (pick.line && view.lines[pick.line]) { q.tag = R.TABLE.lines[pick.line].name; rows = R.rows(view, 'seg:' + pick.line).map(function (z) { return [z.label, R.rowText(z, o.fmt)]; }).filter(function (z) { return z[1]; }); }
    else return null;
    var id = t ? t.item : pick.item; if (o.onAction && o.host !== 'wellos' && view.src === 'sim' && id && view.items[id]) R.actions(view, id).forEach(function (a) { if (!t || t.valve === a.valve || t.id === 'button' && a.valve === 'sdv101' || t.valve && a.act.type === 'ckleg' && (a.act.leg === 'adj' ? /^ck_(adj|g1|g2)$/ : /^ck_(pos|g3|g4)$/).test(t.valve)) acts.push(['act:' + a.valve, a.label, a.valve === 'sdv101' ? RED : BLUE]); }); acts = acts.slice(0, 4);
    acts.push(['shut', 'Close', '#6d767d']); p = L.seen3(c, S.w, S.h, q.at); if (p.behind) return null; q.px = p.x; q.py = p.y; q.shape = shapeOf(q, { pick: true, rows: rows, wrap: 290, w0: Math.max(190, wide0.pick || 0), acts: acts, touch: F.touch, narrow: small() }, F.measure); wide0.pick = q.shape.w; q.w = q.shape.w; q.h = q.shape.h; q.tip = 'pick'; return q;
  }
  function names(view, c, W, H, r, sees) {
    var out = [], n = W < 700; T.forEach(function (t) { var p = L.seen3(c, W, H, t.at), a, b, b2 = null, w1; if (p.behind || p.d > (ITEM[t.item] === cur ? 13 : 7.5) || p.x < r.x0 + 6 || p.x > r.x1 - 6 || p.y < r.y0 + 6 || p.y > r.y1 - 6 || !sees(t.at, 'n' + t.id)) return; a = t.tag || capital(t.what || t.name); b = n ? '' : t.tag ? t.name : t.whose || ''; if (n && !t.tag) a = capital(t.name);
      var L1 = K.T.para(8, 5, a, 132, F.measure, { size: 12, weight: 600, col: INK, line: 15, most: 2 }), L2 = b ? K.T.para(8, 5 + L1.h, b, 132, F.measure, { size: 11, col: SOFT, line: 13.5, most: 2 }) : { D: [], h: 0 }, wd = L1.D.concat(L2.D).reduce(function (m, d) { return Math.max(m, F.measure(d[3], d[4], d[5])); }, 0); w1 = Math.ceil(wd) + 16; b2 = Math.round(L1.h + L2.h + 9);
      out.push({ id: t.id, thing: t, px: p.x, py: p.y, d: p.d, w: w1, h: b2, prio: p.d + (t.kind === 'gauge' && /^[pl]s|^pd/.test(t.id) ? 4 : 0) + (t.tag ? 0 : 2), D: [['r', 0, 0, w1, b2, '#ffffff', pick && pick.thing && pick.thing.id === t.id ? BLUE : '#6d767d', 1]].concat(L1.D, L2.D) }); });
    out.sort(function (a, b) { return a.prio - b.prio; }); return out.slice(0, W * H > 380000 ? 16 : W * H > 260000 ? 11 : 6);
  }
  function group(id) { var g = els[id]; if (!g) { g = els[id] = doc.createElementNS(NS, 'g'); g.setAttribute('class', 'wk-c'); g.setAttribute('data-card', id); gCards.appendChild(g); } return g; }
  function sayCard(q) { var a = [q.tag, q.name].filter(String).join(', '); (q.cells || []).forEach(function (c) { a += ', ' + (c.pre ? c.pre + ' ' : '') + c.v + (c.u ? ' ' + c.u : ''); }); (q.words || []).forEach(function (t) { a += '. ' + t; }); return a; }
  function hang(q) {
    var g = group(q.key), s = q.shape; L.svgPaint(g, s.D); put(g, 'transform', 'translate(' + q.x + ' ' + q.y + ')'); put(g, 'role', q.isPick ? 'group' : 'button'); if (q.isPick) g.removeAttribute('tabindex'); else put(g, 'tabindex', '0');
    put(g, 'aria-label', sayCard(q) + (q.isTip ? '. What to look for: ' + q.tip + (s.next ? ' Press for the next one' : '') : q.isPick ? '' : '. Press for what to look for'));
  }
  function wipe(keepIds) { Object.keys(els).forEach(function (k) { if (keepIds && keepIds[k]) return; if (els[k].parentNode) els[k].parentNode.removeChild(els[k]); delete els[k]; }); }
  // every straight piece is a path of its own (M … again): the list is filled as well, for its dots, and a bent line would fill its corner
  function leads(l) { var a = '', b = '', dots = ''; l.forEach(function (q) { if (!q.ok || !q.lead && !q.sight && !q.isPick) return; var d = q.lead || '', dot = 'M' + (q.px - 3) + ' ' + q.py + 'a3 3 0 1 0 6 0a3 3 0 1 0 -6 0'; if (q.isTip || q.isPick) b += d + dot; else { a += d; dots += dot; } }); return [['p', a + dots || 'M0 0', FRAME, FRAME, 1.2], ['p', b || 'M0 0', BLUE, BLUE, 1.6]]; }
  // places a card should leave free: valves and gauges near by, the gauge glasses in their whole length, the flame
  function mindOf(view, c, W, H) {
    var out = [], T1 = L.lay(view), k; function put(p, s, most) { var q = L.seen3(c, W, H, p); if (!q.behind && q.d < most) out.push([q.x, q.y, s * clamp(6 / q.d, 0.4, 1.2)]); }
    T.forEach(function (t) { put(t.at, 42, 12); }); for (k in T1.glasses) if (isIn(view, T1.glasses[k][0])) { var g = T1.glasses[k], i; for (i = 0; i < 6; i++) put([g[2], g[4] + (g[5] - g[4]) * i / 5, g[3]], 62, 14); }
    T1.signs.forEach(function (q) { if (isIn(view, q[0])) [-0.4, 0, 0.4].forEach(function (k) { put([q[2][0] + q[3][0] * k, q[2][1], q[2][2]], 70, 12); }); }); if (isIn(view, 'flare') && view.flames.hpTip !== 'none') [8.4, 8.9, 9.4, 9.9, 10.4].forEach(function (y) { [-0.25, 0.25].forEach(function (d) { put([19.5 + T1.D + d, y, -4.5], 160, 40); }); }); return out;
  }
  // everything that is written over the picture, for a window of any size: used on the page and for the report
  function compose(view, stop, c, W, H, r, keep, busy, how) {
    var l = cardsFor(view, stop, c, W, H, r, how), tipQ = l.filter(function (q) { return q.isTip; })[0], rest = l;
    if (tipQ && (how.small || !tipQ.sight)) {      // no room beside the point, or the point is not in sight: the advice stands at the foot, over the buttons
      var top = keep.filter(function (b) { return b.x0 < r.x0 + tipQ.w && b.y1 > H * 0.5; }).reduce(function (a, b) { return Math.min(a, b.y0); }, r.y1); tipQ.x = Math.round(r.x0); tipQ.y = Math.round(top - tipQ.h - 6); tipQ.ok = tipQ.y >= r.y0; tipQ.lead = '';
      if (tipQ.sight && tipQ.ok) { var x = clamp(tipQ.px, tipQ.x + 8, tipQ.x + tipQ.w - 8); if (tipQ.py < tipQ.y - 4) tipQ.lead = 'M' + tipQ.px + ' ' + tipQ.py + (x === tipQ.px ? '' : 'H' + x + 'M' + x + ' ' + tipQ.py) + 'V' + tipQ.y; else if (tipQ.py <= tipQ.y + tipQ.h) tipQ.sight = false; }
      rest = l.filter(function (q) { return q !== tipQ; }); keep = keep.concat(tipQ.ok ? [{ x0: tipQ.x, y0: tipQ.y, x1: tipQ.x + tipQ.w, y1: tipQ.y + tipQ.h }] : []);
    }
    rest.forEach(function (q) { var g = old[q.key]; q.was = g && !how.report && g.w === q.w ? [g.x, g.y] : null; }); rest.forEach(function (q) { q.tipText = q.tip; q.tip = q.isTip ? q.tip : ''; }); settle(rest, r, keep, busy, mindOf(view, c, W, H)); rest.forEach(function (q) { q.tip = q.tipText; }); return l.filter(function (q) { return q.ok; });
  }
  var old = {}, sigL = '';
  function write(fresh) {
    var view = cx.view(), c = cam(), r = room(), show = cx.val.show, l = [], p, how, busy = busyOf(grid, S.w, S.h); if (!view || !way || !grid) return;
    if (show === 'show') {
      p = pickCard(view, c); how = { small: small(), key: '', sees: function (q, k) { return inSight(c, q, k); }, plain: p ? sameAs : null }; l = cardsFor(view, cur, c, S.w, S.h, r, how); var sig = l.map(function (q) { return q.key + q.w + 'x' + q.h + q.isTip + q.sight; }).join() + (p ? 'P' + p.w + 'x' + p.h : '');
      if (fresh || sig !== sigL) { sigL = sig; if (p) { settle([p], r, boxes, busy); l = p.ok ? [p] : []; if (p.ok && !small()) l = l.concat(compose(view, cur, c, S.w, S.h, r, boxes.concat([p.box]), busy, how).slice(0, 5)); } else l = compose(view, cur, c, S.w, S.h, r, boxes, busy, how); }
      else { if (p) l = [p].concat(l); l = l.filter(function (q) { var g = old[q.key]; if (!g) return false; q.x = g.x; q.y = g.y; q.ok = true; q.lead = g.lead; q.sight = g.sight; return true; }); }
      signs = [];
    } else { p = pickCard(view, c); if (p) { settle([p], r, boxes, busy); if (p.ok) l = [p]; } }
    old = {}; var ids = {}; l.forEach(function (q) { old[q.key] = { x: q.x, y: q.y, w: q.w, lead: q.lead, sight: q.sight }; ids[q.key] = 1; }); wipe(ids); l.forEach(hang); list = l; L.svgPaint(gLead, leads(l));
    var D = []; if (show === 'names') { if (fresh || !signs.length) { signs = names(view, c, S.w, S.h, r, function (q, k) { return inSight(c, q, k); }); L.spots(signs, r, { keep: boxes.concat(l.map(function (q) { return { x0: q.x, y0: q.y, x1: q.x + q.w, y1: q.y + q.h }; })), mind: mindOf(view, c, S.w, S.h).map(function (m) { return { x0: m[0] - 9, y0: m[1] - 9, x1: m[0] + 9, y1: m[1] + 9, s: m[2] }; }) }); untangle(signs); } }
    else if (show === 'quiz') { if (fresh || quizNew) { quizNew = false; signs = quizSigns(c, r); L.spots(signs, r, { keep: boxes, mind: mindOf(view, c, S.w, S.h).map(function (m) { return { x0: m[0] - 7, y0: m[1] - 7, x1: m[0] + 7, y1: m[1] + 7, s: m[2] }; }) }); } }
    D = signsInk(signs); L.svgPaint(gSigns, D); if (svg.style.visibility) svg.style.visibility = '';
  }
  // a line of a sign that runs over the point of another one reads as if it belonged there: the two change places when that helps, else the one further away goes
  function untangle(l) {
    function over(a, b) { if (!a.ok || !a.lead || !b.ok) return false; var L2 = a.lead[0] * a.lead[0] + a.lead[1] * a.lead[1], t = clamp(((b.px - a.px) * a.lead[0] + (b.py - a.py) * a.lead[1]) / (L2 || 1), 0, 1); return Math.abs(b.px - a.px) + Math.abs(b.py - a.py) > 6 && Math.sqrt(Math.pow(a.px + a.lead[0] * t - b.px, 2) + Math.pow(a.py + a.lead[1] * t - b.py, 2)) < 13; }
    function lead(q) { var dx = q.x + q.w / 2 - q.px, dy = q.y + q.h / 2 - q.py, t = Math.min(dx ? q.w / 2 / Math.abs(dx) : 9, dy ? q.h / 2 / Math.abs(dy) : 9, 1); q.lead = [dx * (1 - t), dy * (1 - t)]; }
    function swap(a, b) { var ax = a.x + a.w / 2, ay = a.y, bx = b.x + b.w / 2, by = b.y; a.x = Math.round(bx - a.w / 2); a.y = by; b.x = Math.round(ax - b.w / 2); b.y = ay; lead(a); lead(b); }
    function hits(a) { return l.some(function (q) { return q !== a && q.ok && (over(a, q) || over(q, a) || a.x < q.x + q.w + 2 && q.x < a.x + a.w + 2 && a.y < q.y + q.h + 2 && q.y < a.y + a.h + 2); }); }
    l.forEach(function (a) { l.forEach(function (b) { if (a === b || !over(a, b)) return; swap(a, b); if (hits(a) || hits(b)) { swap(a, b); if ((a.prio || 0) >= (b.prio || 0)) a.ok = false; else b.ok = false; } }); });
  }
  function signsInk(l) { var D = [], P = ''; l.forEach(function (q) { if (!q.ok) return; if (q.lead) P += 'M' + q.px + ' ' + q.py + 'l' + q.lead[0] + ' ' + q.lead[1]; P += 'M' + (q.px - 2.4) + ' ' + q.py + 'a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0'; }); if (P) D.push(['p', P, FRAME, FRAME, 1.1]); l.forEach(function (q) { if (q.ok) D = D.concat(K.T.move(q.D, q.x, q.y)); }); return D; }
  function follow() { if (!list.length && !signs.length) return; svg.style.visibility = 'hidden'; }

  // ── the quiz ──
  var quizNew = false, seed = 1, quizSig = '';
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  // what can be asked here: in sight, of this stop or near by, and not under the quiz itself, a button or the map
  function pool() { var c = base(way.at[cur]), r = room(), a = at, under = { x: r.x0 + quizWide() + 10, y: r.y0 + 190 }; at = way.at[cur]; var l = T.filter(function (t) { var p = L.seen3(c, S.w, S.h, t.at); return DOES[t.id] && (ITEM[t.item] === cur || p.d < 5.5) && !p.behind && p.d < 13 && p.x > r.x0 + 4 && p.x < r.x1 - 4 && p.y > r.y0 + 4 && p.y < r.y1 - 4 && !(p.x < under.x && p.y < under.y) && !boxes.some(function (b) { return p.x > b.x0 - 6 && p.x < b.x1 + 6 && p.y > b.y0 - 6 && p.y < b.y1 + 6; }) && inSight(c, t.at, 'q' + t.id); }); at = a; return l; }
  function quizStart() { seed = (Math.floor(nowMs() * 7) + Date.now()) % 2147483646 + 1; quiz = { n: 0, right: 0, asked: {}, here: 0, stop: cur, q: null, done: false }; marks = {}; }
  function ask() {
    if (!quiz || quiz.done || quiz.q || !way || !w || w.busy) return; if (quiz.stop !== cur) { quiz.stop = cur; quiz.here = 0; } var l = pool(), left = l.filter(function (t) { return !quiz.asked[t.id]; }), i = stops.indexOf(cur), t;
    if (!left.length || quiz.here >= 3) { if (i >= stops.length - 1) { quiz.done = true; quizShow(); return; } jump(1); return; }
    t = left[Math.floor(rnd() * left.length)]; quiz.asked[t.id] = 1; quiz.here++; quiz.q = { t: t, byTag: !!t.tag && t.id !== 'button' && !/, /.test(t.tag) && rnd() < 0.5, st: 'ask', stop: cur, letters: null, said: null }; marks = {}; w.repaint(); quizNew = true; quizShow(); sr.textContent = question(quiz.q);
  }
  function question(q) { return 'Press the ' + word(q.t) + ' ' + (q.byTag ? q.t.tag : 'that ' + DOES[q.t.id]) + '.'; }
  function answer(t) {
    var q = quiz && quiz.q; if (!q || q.st !== 'ask') return; quiz.n++; q.said = t; q.st = t.id === q.t.id ? 'right' : 'wrong'; if (q.st === 'right') quiz.right++; marks = {}; marks[q.t.id] = GREEN; if (q.st === 'wrong') marks[t.id] = RED; w.repaint(); dirty = true; quizNew = true; quizShow(); sr.textContent = quizE.querySelector('.wk-qa').textContent;
    var p = L.seen3(cam(), S.w, S.h, q.t.at), r = room(); if (p.behind || p.x < r.x0 || p.x > r.x1 || p.y < r.y0 || p.y > r.y1) lookAt(q.t.at); still = false; moved = nowMs(); place(); var f = quizE.querySelector('button.is-main'); if (f && root.contains(doc.activeElement) && doc.activeElement !== cv) f.focus({ preventScroll: true });
  }
  function letters() { var q = quiz && quiz.q, l; if (!q || q.st !== 'ask' || q.letters) return; l = pool().filter(function (t) { return t.id !== q.t.id; }).map(function (t) { return [dist3(t.at, q.t.at) + (t.kind === q.t.kind ? 0 : 3), t]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 3).map(function (a) { return a[1]; }); l.push(q.t); var c = base(way.at[cur]); l.sort(function (a, b) { return L.seen3(c, S.w, S.h, a.at).x - L.seen3(c, S.w, S.h, b.at).x; }); q.letters = l; if (Math.abs(yaw) + Math.abs(pitch) > 5 || Math.abs(at - way.at[cur]) > 0.1) straight(); quizNew = true; still = false; moved = nowMs(); quizShow(); var f = quizE.querySelector('.is-letter'); if (f) f.focus({ preventScroll: true }); }
  function dist3(a, b) { return Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2) + Math.pow(a[2] - b[2], 2)); }
  function quizSigns(c, r) {
    var q = quiz && quiz.q, out = []; if (!q) return out; function sign(t, D, ww, h, prio) { var p = L.seen3(c, S.w, S.h, t.at); if (!p.behind && p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1) out.push({ id: t.id, thing: t, px: p.x, py: p.y, w: ww, h: h, prio: prio, D: D }); }
    if (q.st === 'ask') { (q.letters || []).forEach(function (t, i) { sign(t, [['r', 0, 0, 26, 26, '#ffffff', BLUE, 2], ['t', 13, 18.6, 'ABCD'.charAt(i), 15, 600, BLUE, 'middle']], 26, 26, i); }); return out; }
    [[q.t, GREEN, '✓ ']].concat(q.st === 'wrong' ? [[q.said, RED, '✗ ']] : []).forEach(function (a, i) { var tx = a[2] + (a[0].tag || capital(a[0].name)), ww = Math.ceil(F.measure(tx, 13, 600)) + 18; sign(a[0], [['r', 0, 0, ww, 25, '#ffffff', a[1], 2], ['t', 9, 17.2, tx, 13, 600, a[1], 'start']], ww, 25, i); }); return out;
  }
  function quizShow() {
    var on = cx.val.show === 'quiz' && quiz, q = quiz && quiz.q, b; quizE.style.display = on ? '' : 'none'; if (!on) { quizSig = ''; return; }
    // built again only when it says something else, so that the keyboard stays on its button; then it goes to the first button
    var sig = [quiz.done, quiz.n, quiz.right].concat(q ? [q.t.id, q.st, q.byTag, q.note || '', q.said ? q.said.id : '', (q.letters || []).map(function (t) { return t.id; }).join('/')] : []).join('|'), held = quizE.contains(doc.activeElement); if (sig === quizSig) { place(); return; } quizSig = sig; quizE.textContent = ''; var h = mk(doc, 'div', 'wk-qh'); h.appendChild(mk(doc, 'span', '', quiz.done ? 'Quiz finished' : 'Question ' + (quiz.n + (q && q.st !== 'ask' ? 0 : 1)))); h.appendChild(mk(doc, 'span', '', quiz.right + ' right of ' + quiz.n)); quizE.appendChild(h);
    function button(text, cls, fn, label) { var e = mk(doc, 'button', 'wk-b ' + (cls || ''), text); e.type = 'button'; if (label) e.setAttribute('aria-label', label); e.addEventListener('click', function (ev) { if (!echo(ev)) fn(); }); b.appendChild(e); return e; }
    if (quiz.done) quizE.appendChild(mk(doc, 'div', 'wk-qt', quiz.n ? 'You found ' + quiz.right + ' of ' + quiz.n + ' at the first press.' : 'There is nothing to ask at the stops that are left.'));
    else if (!q) quizE.appendChild(mk(doc, 'div', 'wk-qt', 'On to the next stop …')); else quizE.appendChild(mk(doc, 'div', 'wk-qt', question(q)));
    if (q && q.st !== 'ask') { var a = mk(doc, 'div', 'wk-qa'), ok = q.st === 'right'; a.appendChild(mk(doc, 'span', ok ? 'is-right' : 'is-wrong', ok ? '✓ Right. ' : '✗ No, that is ' + fullName(q.said) + '. ')); a.appendChild(doc.createTextNode((ok ? '' : 'The right one is marked green: ') + fullName(q.t) + (q.byTag || !ok ? '. It ' + DOES[q.t.id] + '.' : '.'))); quizE.appendChild(a); }
    else if (q && q.note) quizE.appendChild(mk(doc, 'div', 'wk-qa', q.note));
    b = mk(doc, 'div', 'wk-qb'); if (quiz.done) button('Start again', 'is-main', function () { quizStart(); jumpTo(stops[0]); quizShow(); place(); }); else if (q && q.st === 'ask') { if (q.letters) q.letters.forEach(function (t, i) { button('ABCD'.charAt(i), 'is-letter', function () { answer(t); }, 'Answer ' + 'ABCD'.charAt(i)); }); else button('Show choices', '', letters); button('Skip', '', function () { quiz.q = null; quiz.here = Math.min(quiz.here, 2); marks = {}; w.repaint(); dirty = true; quizNew = true; ask(); focusQuiz(); }); } else if (q) button('Next question', 'is-main', function () { quiz.q = null; marks = {}; w.repaint(); dirty = true; if (Math.abs(yaw) + Math.abs(pitch) > 5) straight(); quizNew = true; ask(); quizShow(); focusQuiz(); }); if (b.firstChild) quizE.appendChild(b); if (held) focusQuiz(); place();
  }
  function focusQuiz() { var f = quizE.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
  function jumpTo(id) { F.set('stop', id); goStop(id); }

  // ── presses, drags, wheel, keys ──
  // The browser sends the click of a finger after the press was worked: what came to stand under the finger by that press must not take it (a button of a card, the next question)
  var down = null, engaged = -1e9, hintT = 0, pressedAt = -1e9; function echo(e) { return e.detail !== 0 && nowMs() - pressedAt < 350; }
  function rel(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function thingAt(x, y, touch) { var c = cam(), h = w.hit(c, S.w, S.h, x, y), t = thingOf(T, h && h.part), best = null, d0 = touch ? 24 : 12; if (t) return { t: t, h: h }; T.forEach(function (q) { var p = L.seen3(c, S.w, S.h, q.at), d; if (p.behind || p.d > 14) return; d = Math.sqrt(Math.pow(p.x - x, 2) + Math.pow(p.y - y, 2)); if (d < d0 && w.sees(c, q.at, 0.42)) { d0 = d; best = q; } }); return { t: best, h: h }; }
  function press(x, y, touch) {
    var q = thingAt(x, y, touch), part = q.h && q.h.part; if (cx.val.show === 'quiz') { if (!quiz || !quiz.q) return; if (q.t) answer(q.t); else if (quiz.q.st === 'ask') { quiz.q.note = part && part.eq && v().items[part.eq] ? 'That is ' + v().items[part.eq].tag + ' itself. Press a valve, a gauge or a meter.' : 'Press a valve, a gauge or a meter.'; quizShow(); sr.textContent = quiz.q.note; } return; }
    var was1 = pick; pick = q.t ? { thing: q.t, at: q.t.at } : part && part.eq && v().items[part.eq] ? { item: part.eq, at: q.h.at } : part && part.line ? { line: part.line.split(' ').filter(function (k) { return !!v().lines[k]; })[0], at: q.h.at } : null; if (pick && !pick.thing && !pick.item && !pick.line) pick = null; if (was1 && pick && was1.thing && pick.thing && was1.thing.id === pick.thing.id) pick = null; wide0.pick = 0; w.repaint(); dirty = true; sigL = ''; if (still) write(true); if (pick && list[0] && list[0].isPick) sr.textContent = sayCard(list[0]);
  }
  function sameAs(q) { if (!pick) return false; if (pick.item) return q.main === pick.item; var t = pick.thing; return !!t && dist3(q.at, t.at) < 0.45; }
  function act(id, via) { var view = cx.view(), k = id.slice(4), item = pick && (pick.thing ? pick.thing.item : pick.item), a; if (id === 'shut') { pick = null; w.repaint(); dirty = true; sigL = ''; write(true); if (via === 'key') cv.focus({ preventScroll: true }); return; } if (!o.onAction || !item) return; a = R.actions(view, item).filter(function (q) { return q.valve === k; })[0]; if (a) { var m = { via: via }, n; for (n in a.act) m[n] = a.act[n]; o.onAction(m); } }
  function cardPress(id, e, via) {
    if (id === 'pick') { var n = e.target, t = ''; while (n && n !== svg && !t) { t = n.getAttribute && n.getAttribute('data-wsv') || ''; n = n.parentNode; } if (t) act(t, via); return; } var all = cardsOf(cx.view(), cur, fmtO()), i = all.map(function (q) { return q.id; }).indexOf(id); if ((list.filter(function (q) { return q.isTip; })[0] || {}).key === id) id = all[(i + 1) % all.length].id; tip[cur] = id; pick = null; sigL = ''; still = false; moved = -1e9; if (grid) { still = true; write(true); } var f = els[id]; if (f && via === 'key') f.focus({ preventScroll: true });
  }
  function pdown(e) { if (e.button) return; engaged = nowMs(); var p = rel(e); down = { id: e.pointerId, x: p.x, y: p.y, x0: p.x, y0: p.y, t: nowMs(), far: false, touch: e.pointerType === 'touch' }; if (cv.setPointerCapture && e.pointerId !== undefined) { try { cv.setPointerCapture(e.pointerId); } catch (x) {} } }
  function pmove(e) { if (!down || e.pointerId !== down.id) return; var p = rel(e), f; if (!down.far && Math.abs(p.x - down.x0) + Math.abs(p.y - down.y0) < (down.touch ? 9 : 5)) return; if (!down.far) { down.far = true; cv.style.cursor = 'grabbing'; } f = S.h / 2 / Math.tan(cam().fov * PI / 360); turn(Math.atan((p.x - down.x) / f) * 180 / PI, -Math.atan((p.y - down.y) / f) * 180 / PI); down.x = p.x; down.y = p.y; engaged = nowMs(); }
  function pup(e) { if (!down || e.pointerId !== down.id) return; var d = down; down = null; cv.style.cursor = ''; if (!d.far && e.type === 'pointerup' && nowMs() - d.t < 700) { pressedAt = nowMs(); press(d.x0, d.y0, d.touch); } }
  // the hint stands between the two buttons at the foot, or over them where there is no room
  function hintAt() { var a = parseFloat(back.style.left) + parseFloat(back.style.width), b = small() ? a : parseFloat(next.style.left), y = parseFloat(back.style.top), w1 = 350; if (ahead.style.display !== 'none' || b - a < w1 + 16) { hint.style.left = Math.round(S.w / 2) + 'px'; hint.style.top = y - 34 + 'px'; } else { hint.style.left = Math.round((a + b) / 2) + 'px'; hint.style.top = y + 8 + 'px'; } hint.classList.add('on'); hintT = nowMs(); }
  function wheel(e) { if (over || !way) return; if (!(nowMs() - engaged < 4000 || max || e.ctrlKey)) { hintAt(); return; } e.preventDefault(); engaged = nowMs(); step(-clamp(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? S.h : 1), -300, 300) * 0.008); }
  function key(e) {
    if (!way || e.altKey || e.metaKey || e.ctrlKey) return; var k = e.key, on = true; if (e.target === mapS) { if (k === 'ArrowRight' || k === 'ArrowUp' || k === 'PageDown') jump(1); else if (k === 'ArrowLeft' || k === 'ArrowDown' || k === 'PageUp') jump(-1); else if (k === 'Home') jumpTo(stops[0]); else if (k === 'End') jumpTo(stops[stops.length - 1]); else on = false; }
    else if (e.target === cv) { if (k === 'ArrowLeft') turn(8, 0); else if (k === 'ArrowRight') turn(-8, 0); else if (e.shiftKey && k === 'ArrowUp') turn(0, -5); else if (e.shiftKey && k === 'ArrowDown') turn(0, 5); else if (k === 'ArrowUp') step(0.6); else if (k === 'ArrowDown') step(-0.6); else if (k === 'PageDown') jump(1); else if (k === 'PageUp') jump(-1); else if (k === 'Home') jumpTo(stops[0]); else if (k === 'End') jumpTo(stops[stops.length - 1]); else if (k === '0') straight(); else if (k === '+' || k === '=') { zoom = clamp(zoom * 1.2, 0.8, 4); touchd(); } else if (k === '-' || k === '_') { zoom = clamp(zoom / 1.2, 0.8, 4); touchd(); } else if (k === 'Escape' && pick) act('shut', 'key'); else on = false; }
    else { var n = e.target, c = '', b = ''; while (n && n !== root) { if (!b) b = n.getAttribute && n.getAttribute('data-wsv') || ''; c = c || n.getAttribute && n.getAttribute('data-card') || ''; n = n.parentNode; } if (c && (k === 'Enter' || k === ' ')) cardPress(c, e, 'key'); else if (c === 'pick' && k === 'Escape') act('shut', 'key'); else on = false; if (!on && (k === 'Enter' || k === ' ' || /^Arrow/.test(k))) e.stopPropagation(); }
    if (on) { e.preventDefault(); e.stopPropagation(); }
  }
  function mapGo(e) { var r = mapS.getBoundingClientRect(), x = (e.clientX - r.left) / M.k + M.x, z = (e.clientY - r.top) / M.k + M.z, best = null, d0 = 1.6; stops.forEach(function (id) { var c = L.corners(ITEM[id], v()), p = placeAt(line, line.at[id]), d = dist(p, [x, z]); if (x >= c[0][0] - 0.3 && x <= c[7][0] + 0.3 && z >= c[0][2] - 0.3 && z <= c[7][2] + 0.3) d = 0; if (d < d0) { d0 = d; best = id; } }); if (best) jumpTo(best); else goTo(nearest(way, x, z)); }
  [[cv, 'pointerdown', pdown], [cv, 'pointermove', pmove], [cv, 'pointerup', pup], [cv, 'pointercancel', pup], [cv, 'contextmenu', function (e) { e.preventDefault(); }], [root, 'keydown', key], [mapS, 'click', mapGo], [back, 'click', function (e) { if (!echo(e) && back.getAttribute('aria-disabled') !== 'true') jump(-1); }], [next, 'click', function (e) { if (!echo(e) && next.getAttribute('aria-disabled') !== 'true') jump(1); }], [ahead, 'click', function (e) { if (echo(e)) return; straight(); if (e.detail === 0) cv.focus({ preventScroll: true }); }],
    [svg, 'click', function (e) { if (echo(e)) return; var n = e.target, c = ''; while (n && n !== svg && !c) { c = n.getAttribute && n.getAttribute('data-card') || ''; n = n.parentNode; } if (c) cardPress(c, e, 'mouse'); }]].forEach(function (q) { q[0].addEventListener(q[1], q[2]); }); root.addEventListener('wheel', wheel, { passive: false });
  [mapB, mapH].forEach(function (b) { b.addEventListener('click', function () { mapOpen = !mapWanted(); if (!small() && o.store) o.store('walkMap', mapOpen ? 'open' : 'shut'); place(); drawMap(); still = false; moved = nowMs(); }); });
  if (o.options && (o.options.walkMap === 'open' || o.options.walkMap === 'shut') && F.stageSize().w >= 620) mapOpen = o.options.walkMap === 'open';

  // ── every frame ──
  var tWas = nowMs(), n0 = 0, lazy = false, lag = 0, drew = false, tDraw = -1e9, slow = 0;      // lazy: only the state asks for another picture. lag: how long the last pictures held up the page (s); a slow device gets fewer of them while nobody moves
  function frame(view, s, d, state, live) {
    if (over || !w || S.w < 2) return; var t = nowMs(), dt = clamp((t - tWas) / 1000, 0, 0.1), k; if (drew) { drew = false; k = (t - tWas) / 1000; lag = k > 0.06 && k < 2 ? lag + (k - lag) * 0.5 : lag * 0.5; if (move || down) { slow = k > 0.06 && k < 2 ? slow + 1 : Math.max(0, slow - 0.34); if (slow > 6 && ratio > 0.76) { slow = 0; ratio = Math.max(0.75, ratio * 0.75); w.size(S.w, S.h, ratio); dirty = true; } } } tWas = t; if (d) { var q = w.take(state, live, view); if (q) { if (d.first) dirty = true; else lazy = true; } if (!w.busy) { shown = view; if (d.items && d.items.length) drawMap(); if (still) write(false); } }
    if (hintT && t - hintT > 1600) { hintT = 0; hint.classList.remove('on'); } if (w.busy || !way) return;
    if (move) { move.t += dt; k = ease(clamp(move.t / move.T, 0, 1)); at = move.a + (move.b - move.a) * k; yaw = turnBack(move.yaw, move.yaw2 || 0, k); pitch = move.pitch + ((move.pitch2 || 0) - move.pitch) * k; zoom = move.zoom + (1 - move.zoom) * k; arriveSoon(k); touchd(); if (move.t >= move.T) { move = null; arrive(); } }
    if (lazy && t - tDraw >= clamp(lag * 5000, 60, 1200)) dirty = true; if (dirty) { dirty = lazy = false; drew = true; tDraw = t; w.draw([{ id: 'eye', x: 0, y: 0, w: S.w, h: S.h, cam: cam(), sky: true, arrows: true }]); if (!still) { follow(); drawYou(); } }
    if (!still && !move && !down && t - moved > 110 || !still && down && !down.far && t - moved > 110) { if (!n0) { grid = grid || new Float32Array(GX * GY); place(); } n0 = scan(grid, cam(), S.w, S.h, n0, 60); if (n0 >= GX * GY) { n0 = 0; still = true; if (cx.val.show === 'quiz') { if (!quiz) quizStart(); if (quiz.q && quiz.q.stop !== cur) { quiz.q = null; marks = {}; w.repaint(); dirty = true; } if (!quiz.q) ask(); quizShow(); if (!still) return; } write(true); } } else if (!still) n0 = 0;
  }
  function turnBack(a, b, k) { return a + (b - a) * k; }
  function arriveSoon(k) { if (k > 0.5) { var n = nearestStop(move.b); if (n !== cur && Math.abs(at - way.at[n]) < Math.abs(at - way.at[cur])) { cur = n; w.repaint(); tell(); drawMap(); place(); } } }
  function report(x, b, view) {
    if (!w || !way) return; var all = cardsOf(view, cur, fmtO()), H1 = Math.min(640, b.h - 50 - Math.ceil(all.length / 2) * 59), W1 = b.w, r = { x0: 14, y0: 12, x1: W1 - 14, y1: H1 - 12 }, a = placeAt(way, at), c = camOf(cur, W1, H1, { x0: 60, y0: 60, x1: W1 - 60, y1: H1 - 60 }), mine = cam(); if (Math.abs(yaw) > 5 || Math.abs(pitch) > 5 || Math.abs(at - way.at[cur]) > 0.6) c = mine; c.eye = [a[0], EYE, a[1]];
    var pic = w.still([{ id: 'eye', x: 0, y: 0, w: W1, h: H1, cam: c, sky: true, arrows: true }], W1, H1, 1.5); dirty = true; if (pic) x.drawImage(pic, 0, 0, W1, H1); var g = new Float32Array(GX * GY); scan(g, c, W1, H1, 0, GX * GY); var sees = function (q) { return w.sees(c, q, 0.42); }, l;
    l = compose(view, cur, c, W1, H1, r, [], busyOf(g, W1, H1), { report: true, small: false, key: 'r', sees: sees }); L.inkPaint(x, leads(l)); l.forEach(function (q) { L.inkPaint(x, q.shape.D, q.x, q.y); });
    // under it: all readings of the stop, what to look for, the map
    var y0 = H1 + 14, i = stops.indexOf(cur), D = [['p', 'M0 ' + H1 + 'H' + W1, '', '#b9c0c5', 1], K.T.head(20, y0, 'Stop ' + (i + 1) + ' of ' + stops.length + ': ' + LABEL[cur] + ', what to look for')], y = y0 + 26, half = 560, left = all.slice(0, Math.ceil(all.length / 2)), rest = all.slice(left.length);
    [left, rest].forEach(function (part, n) { var yy = y; part.forEach(function (q) { var px = 20 + n * (half + 24), t = K.T.para(px, yy + 18, q.tip, half, F.measure, { size: 13, line: 17, most: 3 }); D.push(['t', px, yy + 13, q.tag, 13, 600, INK, 'start'], ['t', px + F.measure(q.tag, 13, 600) + 8, yy + 13, cellsText(q), 13, 400, SOFT, 'start']); D = D.concat(t.D); yy += 18 + t.h + 7; }); });
    L.inkPaint(x, D); var mw = 372; x.save(); x.translate(W1 - mw - 14, y0 + 22); L.inkPaint(x, [K.T.head(0, -22, 'Map')]); x.scale(mw / M.w, mw / M.w); L.inkPaint(x, mapInk.concat(youOf(c, W1, H1))); x.restore();
  }
  function cellsText(q) { return [q.name].concat(q.cells.map(function (c) { return (c.pre ? c.pre + ' ' : '') + c.v + (c.u ? ' ' + c.u : ''); }), q.words).filter(String).join(', '); }

  cx.walk = { go: goStop, state: function () { return { at: at, yaw: yaw, pitch: pitch, zoom: zoom, cur: cur, stops: stops, still: still, list: list, signs: signs, quiz: quiz, cam: cam(), way: way, things: T, boxes: boxes, w: w, S: S, move: move, pick: pick, marks: marks }; } };
  return L.world(cv, { getState: o.getState, getLive: o.getLive, fmt: o.fmt, fmtParts: o.fmtParts, units: o.units, onError: o.onError, gone: o.gone, key: function (view) { return stopsOf(view).join(); },
    plate: function (id, view) { return isIn(view, id); },
    drop: function (q, view) { if (!q.eq || !view.items[q.eq] || view.items[q.eq].draw === 'in') return false; var t = q.valve && R.TABLE.valves[q.valve]; return !(t && t.line && view.lines[t.line]); },      // an item that is out is not on the ground; a valve that stays with its pipe is
    add: function (m, view) { var W = wayOf(view, painted(view)), S1 = stopsOf(view), end = W.at[S1[S1.length - 1]]; m.part({ role: 'way', col: WAY, shadow: false }); strip(m, W, 0, end, 0.2); S1.forEach(function (id) { m.part({ role: 'ring', stop: id, col: BLUE, shadow: false }); ring(m, placeAt(W, W.at[id]), 0.42, 0.56, 0.02); }); },
    paint: function (q) { if (q.role === 'way') return { a: 1, lw: 0 }; if (q.role === 'ring') return { c: q.stop === cur ? BLUE : '#ffffff', a: 1, lw: 0 }; var id = q.valve || q.inst || (q.role === 'button' ? 'button' : ''), c = id && marks[id]; if (c) return { c: c, lc: '#10151a', lw: 1.6 }; if (pick && (pick.thing ? id && id === pick.thing.id : pick.line && q.line && !q.valve && q.line.split(' ').indexOf(pick.line) >= 0)) return { lc: BLUE, lw: 2.4 }; return null; }
  }).then(function (x) {
    w = x; if (over) { w.end(); return {}; } w.onBuilt = function (view) { spread(view); place(); drawMap(); }; if (LABEL[cx.val.stop]) cur = cx.val.stop; spread(w.view); at = way.at[cur]; tell();
    return { caps: { zoom: false }, corner: undefined, size: function (s) { S = s; if (s.w > 1 && s.h > 1) { w.size(s.w, s.h, ratio); cv.style.width = s.w + 'px'; cv.style.height = s.h + 'px'; svg.setAttribute('width', s.w); svg.setAttribute('height', s.h); cams = {}; wide0 = {}; tell(); place(); drawMap(); touchd(); } }, frame: frame, refreshUnits: function () { wide0 = {}; if (w.set) { w.set.fmt = o.fmt; w.set.fmtParts = o.fmtParts; } w.repaint(); dirty = true; if (still) write(true); }, setInsets: function (i) { var a = JSON.stringify(ins); ins = i; if (JSON.stringify(i) === a) return; cams = {}; if (S.w > 1) { place(); drawMap(); touchd(); } },
      setInteraction: function (i) { max = !!(i && i.max); cv.style.touchAction = max ? 'none' : 'pan-y'; }, setReducedMotion: function (y) { calm = !!y; if (calm && move) { at = move.b; yaw = move.yaw2 || 0; pitch = move.pitch2 || 0; zoom = 1; move = null; arrive(); touchd(); } },
      focus: function (id) { var q = ITEM[id]; if (!q || stops.indexOf(q) < 0) return false; goStop(q); return true; }, select: function (id) { if (!id) { if (pick) { pick = null; sigL = ''; if (still) write(true); } return; } var q = ITEM[id]; if (q && stops.indexOf(q) >= 0 && q !== cur) goStop(q); }, fit: function () { straight(); return true; }, report: report, peek: function () { return cx.walk.state(); }, switched: function (k) { if (k === 'stop') { if (!quiet) goStop(cx.val.stop); return; } if (k === 'show') { pick = null; cams = {}; marks = {}; w.repaint(); dirty = true; if (cx.val.show === 'quiz') { if (!quiz || quiz.done) quizStart(); quiz.q = null; } quizShow(); signs = []; place(); still = false; moved = nowMs(); } },
      dispose: function () { if (over) return; over = true; w.end(); wipe(); if (root.parentNode) root.parentNode.removeChild(root); } };
  });
}
var ICON = '<path d="M0 0h72v25H0z" fill="#cfdce8"/><path d="M0 25h72v20H0z" fill="#dcdcd2"/><path d="M4 31c0-22 34-15 34-15v17S6 40 4 31z" fill="#d3d8db" stroke="#20262b"/><path d="M52 33V7h12v29z" fill="#c3c9cd" stroke="#20262b"/><path d="M38 21h14" stroke="#cf9f2f" stroke-width="3"/><path d="M22 45c6-8 20-9 40-8" fill="none" stroke="#1b5fa6" stroke-width="4"/>';
DOOR.register({ id: 'walk', kind: '3d', label: 'Walk the line', ready: true, needs: ['webgl2'], css: CSS, lib: LIB,
  desc: 'At eye height from the wellhead to the flare, with the readings on the spot and a quiz', icon: ICON,
  mount: function (el, o) {
    var at0 = null; return DOOR.kit.mount(el, o, { id: 'walk', name: 'Walk the line',
      groups: [{ key: 'stop', label: 'Stop', values: ORDER.map(function (id) { return [id, LABEL[id]]; }), def: 'wellhead', there: function (id) { var view = at0 && at0.view(); return !view || isIn(view, id); } },
        { key: 'show', label: 'Show', values: [['show', 'Readings', 'The readings at the item, and what to look for'], ['names', 'Names', 'Tag and name of the valves and gauges in sight'], ['quiz', 'Quiz', 'Find the valve or gauge that is asked for']], def: 'show' }],
      change: function (k, val, cx) { if (cx.own && cx.own.switched) cx.own.switched(k); }, say: function (view, cx) { var s = cx.walk ? cx.walk.state() : null; return s ? 'Stop ' + (s.stops.indexOf(s.cur) + 1) + ' of ' + s.stops.length : ''; },
      own: function (cx) { at0 = cx; return own(cx); } });
  } });
})();

// === SELF-TEST ===
(function () {
  var V = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView, d = V.def ? V.def('walk') : V._q.filter(function (q) { return q.id === 'walk'; })[0], bad = [];
  if (!d || d.kind !== '3d' || !d.desc || !d.icon || !d.lib) bad.push('not registered'); else d.lib.ORDER.forEach(function (id) { if (!d.lib.CARDS[id] || !d.lib.LABEL[id]) bad.push('stop ' + id); });
  if (bad.length) console.error('[49-calc-simview-walk] self-test FAILED: ' + bad.join('; ')); else console.log('[49-calc-simview-walk] self-test passed');
})();
