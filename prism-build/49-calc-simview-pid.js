/* ═══════════════════════════════════════
 * 49-calc-simview-pid.js — the live P&ID of the well test simulator: picture 'pid' of WTS_simView (2D; no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * One sheet, arranged by rules for every spread (never one drawing per rig-up), drawn as one list of shapes with two painters: SVG on the
 * screen, canvas for the report. Every fact comes from the rig view (WTS_simRig); this file only decides where it stands and how it looks.
 *
 *   arrange(view, box)        where everything stands: columns, heights, the route of every line. box = {w, h, left}; left = where the lower row may start
 *   need(view, few)           the smallest sheet in units on which nothing touches {w, h}; few = with fewer texts; midNeed(view), tiny(view, slim) = the same for the two smaller steps
 *   fitBox(view, w, h)        the step of detail for a box in px: all texts | fewer texts (one circle for a group of switches: the one that acted; no set points, sizes,
 *                             line numbers) | the items with every valve and its tag, no circles | the items with their main numbers (slim = narrow columns, two rows of
 *                             heads). Zoom gives more room and so more texts, until all of them stand there; from then on it makes them larger
 *   openBox(view, w, h)       how the picture opens: the whole sheet; on a phone the smallest step in pages side by side (paged()): every page holds whole items, so no text is
 *                             cut at the edge, the first one starts at the wellhead, a line at the foot names what lies on the others, and the lower right corner is free
 *   shapes(view, A, say, o)   the list: layers of ['p', class, path] and ['t', class, anchor, x, y, text]. The same spread always gives the same number of
 *                             shapes in the same order (what is not there now has an empty path or text), so a painter only writes what differs
 *   sheet(view, say)          the full sheet with frame, tables, legend and title block, 1.6 to 1
 *   A unit is one px at scale 1; small letters are 11 units, so "at least 11 px" means "scale at least 1".
 *
 * In the hand: drag shifts, the wheel zooms to the pointer (after a press, with Ctrl, in full screen), two fingers do both, double click goes close and back; arrow keys go from
 * item to item and to the valves that can be worked, Enter opens or works. Targets come with the shapes: A.acts (valves), A.insts (circles), A.picks (items); a finger gets the
 * nearest one within 44 px. A click on a pipe marks it with its figures and tells the page onPick(null, {line}). What the pointer rests on, or the keyboard has reached, shows a
 * short list (about(), read only: set points and valves are worked on the page's cards or by onAction). Without onPick the picture marks items itself and keeps their list open.
 *   setOverlay  phase = the plain sheet; pressure, temperature, erosion = a band under every line that flows, with a key in the quietest place (keyPlace, quiet)
 *   setLabels   all | equip (the items with their main numbers, whatever the room) | off (drawing, signs and the words of an alarm)
 *   setOption   sheet (the full sheet; in full screen it comes by itself when its letters keep 11 px) | fluids (lines in the colour of their fluid) | legend (the key of a colour
 *               mode, there from the start; without a colour mode the signs of the sheet, once the user asks for them. The full sheet has its own at the foot)
 * For screen readers one part per item and valve lies over the sheet, named by WTS_simRig.say; the root points at the one the keyboard is on.
 *
 * Rules: contract of the new pictures, chapters 1, 2, 5 and 6; design note: three bands (well stream, lanes, tanks); a core item keeps its place
 * when it is out, an optional item that is absent takes no room; right angles only; the higher a lane, the further left it ends.
 * Loading touches nothing: no element, listener, timer or storage.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var V = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
function rig() { return G.WTS_simRig; }

// ═══ 1 Letters ══════════════════════════════════════════════════════════
// Arial, as on the approved sheet: on every device or with a twin of the same widths. So the room a text takes is known without a page.
var REG = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
var BOLD = '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number);
var ODD = { '▲': 990, '°': 400, '—': 1000, '×': 584, '³': 333, '₂': 333, '…': 1000, '½': 834, '⅞': 834, '≤': 549, ' ': 278 }, FONT = 'Arial,Helvetica,"Liberation Sans",sans-serif';
function tw(s, size, bold) { var t = bold ? BOLD : REG, w = 0; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i) - 32; w += t[c] || ODD[s.charAt(i)] || 600; } return w * size / 1000; }

// ═══ 2 How things look ══════════════════════════════════════════════════
// one table for both painters. lines: [colour, width, fill, dashes]; letters: [size, weight, colour, 1 = with a white rim]
var INK = 'ink', LIVE = 'live';
var LOOK = {
  still: [INK, 1.05], flow: [INK, 2.35], minor: [INK, 1.75], unk: ['unknown', 1.3, , '6 4'], tap: [INK, 0.9], elec: [INK, 1, , '4.5 2.8'], tick: [INK, 1],
  ves: [INK, 2, '#fff'], vline: [INK, 2], hair: [INK, 0.65], thin: [INK, 0.95], med: [INK, 1.3], medw: [INK, 1.3, '#fff'], solid: [INK, 0.9, INK], thick: [INK, 2.1], way: ['unknown', 0.9, '#fff'], box: [INK, 0.95, , '10 3 2 3'], ghost: ['unknown', 1.3, , '7 4'],
  oil: [, 0, '#f1e6cc'], water: [, 0, '#d3e4f1'], bath: [, 0, '#e4eef6'], sand: [, 0, '#e2d3b0'], white: [, 0, '#fff'],
  vo: [INK, 1.25, '#fff'], vs: [INK, 1.25, INK], vu: ['unknown', 1.25, '#fff', '3 2'], vno: ['unknown', 1.25, '#fff'], vns: ['unknown', 1.25, 'nosim'], vt: ['alarm', 1.6, 'alarm'], cross: ['alarm', 2.2], ncheck: ['unknown', 1.25, 'nosim'],
  bu: [INK, 1.2, '#fff'], 'bu-alarm': ['alarm', 2, 'alarm'], 'bu-cause': ['alarm', 2.6, '#fff'], 'bu-warn': [INK, 1.4, 'warnfill'], 'bu-event': ['event', 2, '#fff'], 'bu-hyd': ['hyd', 2, '#fff'], 'bl-alarm': ['#fff', 1], bl: [INK, 1],
  rb: [LIVE, 0.95, '#fff'], 'rb-old': ['warn', 0.95, '#fff'], 'rb-bad': ['alarm', 0.95, '#fff'], 'rb-alarm': ['alarm', 1.8, '#fff'], 'rb-warn': ['warn', 1.8, '#fff'], 'pw-alarm': ['alarm', 7], 'pw-warn': ['warnfill', 7], esd: ['alarm', 1.2, 'alarm'],
  'm-alarm': ['alarm', 1, 'alarm'], 'm-warn': ['warn', 1, 'warnfill'], 'm-hyd': ['hyd', 1, 'hyd'], 'm-event': ['event', 1, 'event'], 's-w': ['#fff', 1.5], 's-k': [INK, 1.5], sel: ['selected', 2.4], hov: ['selected', 1.1, , '3 2.5'], cur: ['selected', 3], pipe: ['selsoft', 14], lab: ['selected', 1.2, '#fff'], 'tk-t': [INK, 1.4], 'tk-s': ['muted', 1.1], row: ['#8a9298', 0.4], head: [INK, 1.3]
};
var TYPE = {
  h: [13.2, 700, INK, 1], n: [11, 400, INK, 1], b: [11, 700, INK, 1], v: [11, 700, LIVE, 1], va: [11, 700, 'alarm', 1], vw: [11, 700, 'warn', 1], g: [11, 400, 'muted', 1], m: [11, 400, 'muted'], bn: [11, 700, INK], vn: [11, 700, LIVE], nn: [11, 400, INK], tt: [11.5, 700, INK], ti: [13.2, 700, INK], vh: [12, 700, LIVE],
  c: [11, 400, INK], 'c-alarm': [11, 700, '#fff'], c3: [11.4, 400, INK], k: [11.4, 700, INK], x: [11, 700, INK], ga: [13.2, 700, 'muted', 1], r: [11, 700, LIVE], 'r-alarm': [11, 700, 'alarm'], 'r-warn': [11, 700, 'warn'], z: [11, 400, INK], ft: [11, 400, 'muted']
};
TYPE.ha = TYPE.h; TYPE.lb = TYPE.bn;                                        // the tag of an item in alarm and the words at a marked pipe: they stay when the labels are off
// Colour modes. A broad band under the line, as with a highlighter on a printed sheet, only where it flows: nine steps of a scale, or the colour of the fluid
var MODES = { pressure: ['hp', 'Pressure', 'pressureG'], temperature: ['ht', 'Temperature', 'temperature'], erosion: ['he', 'Share of the speed limit', 'percent'] }, FLUIDS = 'well cushion gas lpgas oil water liquids blanket drain sand'.split(' ');
Object.keys(MODES).forEach(function (m) { for (var i = 0; i < 9; i++) LOOK[MODES[m][0] + i] = [MODES[m][0] + i, 9]; }); FLUIDS.forEach(function (k) { LOOK['hs-' + k] = ['hs-' + k, 9]; }); LOOK.fla = ['alarm', 3.4];
// the pale twins (name + 'P') of what is black or blue: items without a linked reading, and the sheet without data
Object.keys(LOOK).forEach(function (k) { var a = LOOK[k]; if (/^(flow|minor|sel|hov|cur|pipe|lab|row|head)$/.test(k) || (a[0] !== INK && a[0] !== LIVE && k !== 'bath')) return; LOOK[k + 'P'] = k === 'bath' ? [, 0, '#f3f6f9'] : ['unknown', a[1], a[2] === INK ? 'unknown' : a[2], a[3]]; });
Object.keys(TYPE).forEach(function (k) { var a = TYPE[k]; if (a[2] === INK || a[2] === LIVE) TYPE[k + 'P'] = [a[0], a[1], 'muted', a[3]]; });
function paint() {                                                        // the names of the colours → colours, from the one table of the rig view
  var Rg = rig(), C = Rg ? Rg.COLOURS : null, s = C ? C.states : null, P = { ink: C ? C.ink.light : '#20262b', live: C ? C.live.light : '#0b4f9e', unknown: C ? C.unknown.light : '#8b959d', selected: C ? C.selected.light : '#1b5fa6', selsoft: '#8fb8e6', nosim: C ? C.valve.notSimulated.light : '#b9bec2', muted: '#4c565e',
    alarm: s ? s.alarm.light.line : '#c62828', warn: s ? s.warn.light.line : '#9a5b00', warnfill: s ? s.warn.light.fill : '#f2a900', hyd: s ? s.hyd.light.line : '#1565c0', event: s ? s.event.light.line : '#6a4fb3' };
  if (C) { Object.keys(MODES).forEach(function (m) { for (var i = 0; i < 9; i++) P[MODES[m][0] + i] = paler(Rg.scaleColour(m, i / 8), PALE); }); FLUIDS.forEach(function (k) { P['hs-' + k] = paler(C.services[k].light, PALE); }); }
  return P;
}
var PALE = 0.3;
function paler(c, k) { var o = '#'; for (var i = 1; i < 7; i += 2) { var x = parseInt(c.substr(i, 2), 16); x = Math.round(x + (255 - x) * k); o += (x < 16 ? '0' : '') + x.toString(16); } return o; }
function css() {
  var P = paint(), o = '', k, col = function (c) { return P[c] || c || 'none'; };
  for (k in LOOK) { var a = LOOK[k]; o += '.wsv .q-' + k + '{stroke:' + (a[0] && a[1] ? col(a[0]) : 'none') + ';stroke-width:' + a[1] + ';fill:' + (a[2] ? col(a[2]) : 'none') + (a[3] ? ';stroke-dasharray:' + a[3] : '') + '}\n'; }
  for (k in TYPE) { var t = TYPE[k]; o += '.wsv .w-' + k + '{font-size:calc(' + t[0] + 'px * var(--f,1));font-weight:' + t[1] + ';fill:' + col(t[2]) + (t[3] ? ';paint-order:stroke;stroke:#fff;stroke-width:3px;stroke-linejoin:round' : '') + '}\n'; }
  return o + '.wsv svg.pid{position:absolute;font-family:' + FONT + ';stroke-linejoin:round;shape-rendering:geometricPrecision}\n.wsv svg.pid text{white-space:pre}\n.wsv svg.nol text{visibility:hidden}\n.wsv svg.nol .w-va,.wsv svg.nol .w-vw,.wsv svg.nol .w-r-alarm,.wsv svg.nol .w-r-warn,.wsv svg.nol .w-ha,.wsv svg.nol .w-lb{visibility:visible}\n' +
    '.wsv svg.pid-key{position:absolute;pointer-events:none;font-family:' + FONT + '}\n.wsv:focus-visible{outline:3px solid ' + P.selected + ';outline-offset:-3px}\n' +
    '.wsv .pid-parts{position:absolute;left:0;top:0;width:0;height:0;transform-origin:0 0;pointer-events:none}\n.wsv .pid-parts div{position:absolute;opacity:0}\n' +
    '.wsv .pid-pop{display:none;position:absolute;background:#fff;border:1.5px solid ' + P.ink + ';padding:6px 9px;font:11.5px/16px ' + FONT + ';color:' + P.ink + ';pointer-events:none;white-space:nowrap;overflow:hidden}\n.wsv .pid-pop.on{display:block}\n.wsv .pid-pop .x{display:none}\n.wsv .pid-pop .t{font-size:12.5px;height:19px;border-bottom:1px solid #b9bec2;margin-bottom:4px;overflow:hidden;text-overflow:ellipsis}\n.wsv .pid-pop .t span{font-size:11.5px;margin-left:8px;color:' + P.muted + '}\n' +
    '.wsv .pid-pop .r{display:flex;justify-content:space-between;height:16px}\n.wsv .pid-pop .r b{color:' + P.live + ';margin-left:14px;overflow:hidden;text-overflow:ellipsis}\n.wsv .pid-pop .s-alarm b{color:' + P.alarm + '}\n.wsv .pid-pop .s-warn b{color:' + P.warn + '}\n.wsv .pid-pop .s-hyd b{color:' + P.hyd + '}\n.wsv .pid-pop .s-event b{color:' + P.event + '}\n.wsv .pid-pop .f{margin-top:4px;border-top:1px solid #b9bec2;padding-top:1px;color:' + P.muted + '}\n' +
    '.wsv .pid-hint{position:absolute;left:14px;bottom:14px;background:#20262b;color:#fff;padding:5px 10px;font:12px/16px ' + FONT + ';visibility:hidden;pointer-events:none;white-space:nowrap}\n.wsv .pid-hint.on{visibility:visible}\n';
}

// ═══ 3 Paths ════════════════════════════════════════════════════════════
function poor(s) { return s.indexOf('(stale)') >= 0 ? 1 : /(^|— )bad$/.test(s) ? 2 : 0; }                  // the words of the rig view for a reading that is not good
function r1(n) { return Math.round(n * 10) / 10; }
function poly(a) { return a.length ? 'M' + a.map(function (p) { return r1(p[0]) + ' ' + r1(p[1]); }).join('L') : ''; }
function oblong(x, y, w, h) { return 'M' + r1(x) + ' ' + r1(y) + 'H' + r1(x + w) + 'V' + r1(y + h) + 'H' + r1(x) + 'Z'; }
function circ(x, y, r) { return 'M' + r1(x - r) + ' ' + r1(y) + 'A' + r + ' ' + r + ' 0 0 1 ' + r1(x + r) + ' ' + r1(y) + 'A' + r + ' ' + r + ' 0 0 1 ' + r1(x - r) + ' ' + r1(y) + 'Z'; }
// a symbol (letters M L C Z only) at x, y, size k, turned by q quarter turns to the right
var memo = {}, nMemo = 0;
function symbol(d, x, y, k, q) {
  var id = d + '|' + x + '|' + y + '|' + k + '|' + (q || 0); if (memo[id]) return memo[id];
  if (nMemo++ > 4000) { memo = {}; nMemo = 0; }
  var m = d.match(/[MLCZ]|-?\d+(?:\.\d+)?/g), o = '', i = 0;
  while (i < m.length) { if (/[MLCZ]/.test(m[i])) { o += m[i++]; continue; } var a = +m[i++] * k, b = +m[i++] * k, X = a, Y = b; if (q === 1) { X = -b; Y = a; } else if (q === 2) { X = -a; Y = -b; } else if (q === 3) { X = b; Y = -a; } if (/\d$/.test(o)) o += ' '; o += r1(x + X) + ' ' + r1(y + Y); }
  return (memo[id] = o);
}
var rect = oblong, ring = circ, at = symbol;                               // shapes() has its own three, which remember
var K = 0.88, TURN = { u: 0, r: 1, d: 2, l: 3 }, WAY = { r: 0, d: 1, l: 2, u: 3 };
var S = {
  bow: 'M-11 -7.5L-11 7.5L11 -7.5L11 7.5Z', half: 'M11 -7.5L11 7.5L0 0Z', bar: 'M0 -7.5L0 7.5', cross: 'M-9 -9L9 9M9 -9L-9 9', arrow: 'M7 0L-5 -5L-5 5Z', small: 'M6 0L-4 -4L-4 4Z',
  ctlS: 'M0 0L0 -15', ctl: 'M-11 -15C-11 -29.7 11 -29.7 11 -15Z', offS: 'M0 0L0 -14', off: 'M-8 -28L8 -28L8 -14L-8 -14ZM-8 -21L8 -21', esdS: 'M0 0L0 -20', esd: 'M-10 -46L10 -46L10 -20L-10 -20ZM-10 -28L10 -28M0 -28L-5 -30.5L5 -34L-5 -37.5L5 -41L0 -43.5L0 -46',
  rel: 'M0 0L-7.5 12L7.5 12ZM0 0L12 -7.5L12 7.5Z', spring: 'M0 0L0 -5L-5 -7.5L5 -11.5L-5 -15.5L5 -19.5L0 -22L0 -26', adj: 'M-12 11L11 -12', adjA: 'M14 -15L5.5 -12L11 -6.5Z', pos: 'M0 -10.5L0 -2M0 10.5L0 2',
  meter: 'M-9 -7L9 -7L9 7L-9 7Z', meterA: 'M-6 0L6 0M3 -3L6 0L3 3', check: 'M-11 -7.5L-11 7.5M11 -7.5L11 7.5M-11 -7.5L11 7.5', checkA: 'M11 7.5L3 5.5L6 0Z', dia: 'M0 -15L15 0L0 15L-15 0Z', dia2: 'M0 -15L20 0L0 15L-20 0Z', hex: 'M-11 0L-5.5 -9.5L5.5 -9.5L11 0L5.5 9.5L-5.5 9.5Z',
  flame: 'M0 0C-9 -8 -5 -16 1 -26C1 -18 9 -14 0 0Z', nozV: 'M0 -7L0 7', nozH: 'M-7 0L7 0',
  tri: 'M0 -7L7.6 6.2L-7.6 6.2Z', bang: 'M0 -2.6L0 1.6M0 3.6L0 4.3', dot: 'M-6 0C-6 -8 6 -8 6 0C6 8 -6 8 -6 0Z', flake: 'M0 -4.4L0 4.4M-3.8 -2.2L3.8 2.2M-3.8 2.2L3.8 -2.2', blk: 'M-7 -7L7 -7L7 7L-7 7Z'
};
var LOGO = 'M41 522H96V604H186V522H240V735H186V646H96V735H41ZM727 506H782V735H727ZM830 506H886V692H983V735H830ZM264 862L269 840L279 818L298 793L336 755L345 734L341 717L333 711L322 711L314 717L308 736L266 735L272 705L281 690L298 677L314 673L340 673L350 676L367 683L378 696L384 709L386 739L382 756L374 772L324 825L387 825L387 870L264 870Z' +
  'M534.5 153C554.5 192 704 476 704 573C704 677 628 762 534.5 762S365 677 365 573C365 476 514.5 192 534.5 153ZM534.5 457a132 132 0 1 0 0 264a132 132 0 1 0 0-264ZM534.5 508a81 81 0 1 0 0 162a81 81 0 1 0 0-162Z';
function logo(x, y, k) { var m = LOGO.match(/[A-Za-z]|-?\d+(?:\.\d+)?/g), o = '', c = '', i = 0, n; while (i < m.length) { if (/[A-Za-z]/.test(m[i])) { c = m[i++]; o += c; if (c === 'Z') continue; }
  if (c === 'H') o += r1(x + (m[i++] - 41) * k); else if (c === 'V') o += r1(y + (m[i++] - 153) * k); else if (c === 'a') { o += r1(m[i] * k * 10) / 10 + ' ' + r1(m[i + 1] * k * 10) / 10 + ' 0 1 0 ' + Math.round(m[i + 5] * k * 100) / 100 + ' ' + Math.round(m[i + 6] * k * 100) / 100; i += 7; }
  else { n = c === 'C' ? 6 : c === 'S' ? 4 : 2; for (var j = 0; j < n; j += 2) o += (j ? ' ' : '') + r1(x + (m[i++] - 41) * k) + ' ' + r1(y + (m[i++] - 153) * k); if (/\d/.test(m[i] || '')) o += ' '; } } return o; }

// ═══ 4 Where everything stands ══════════════════════════════════════════
var R0 = 20, TANK = 128, BESIDE = { l: { at: 'l' }, r: { at: 'r' } }, Q1 = { v: ['vw', 'va'], vn: ['r-warn', 'r-alarm'], r: ['r-warn', 'r-alarm'] };   // radius of a circle, width of a surge tank, places for the word of a reading's quality, letters of a stale and of a bad reading
// natural widths, all texts (0) and fewer texts (1): sand item, second choke, second blanket line, surge tank block, gauge tank block, the well stream without them, height, more with two surge tanks
var WIDE = { ds: 176, ck2: 96, blk2: 132, tk: 510, gt: 372, top: 1404, h: 654, h2: 54 }, FEW = { ds: 158, ck2: 106, blk2: 84, tk: 384, gt: 306, top: 1130, h: 639, h2: 47 };
function shown(v, id) { return v.items[id].draw !== 'absent'; }
function isIn(v, id) { return v.items[id].draw === 'in'; }
// the smallest step: the items with their main numbers, no instruments
var SMALL = { wellhead: 76, esd: 74, desander: 78, choke: 72, heaterChoke: 72, heater: 74, separator: 150, flare: 88 };
var SLIM = { wellhead: 61, esd: 60, desander: 48, choke: 56, heaterChoke: 46, heater: 60, separator: 126, flare: 81 };       // still narrower: the texts of DS-101 and CK-102 stand in a row over the others
function tinyWide(v, id, slim) { return !slim ? SMALL[id] : id === 'esd' && !shown(v, 'desander') ? 72 : id === 'choke' && !shown(v, 'heaterChoke') ? 64 : SLIM[id]; }
function tiny(v, slim) {
  var w = 16, up = slim && (shown(v, 'desander') || shown(v, 'heaterChoke')) ? 52 : 0; Object.keys(SMALL).forEach(function (id) { if (shown(v, id)) w += tinyWide(v, id, slim); });
  return { w: Math.max(w, 16 + (shown(v, 'surge2') ? 2 : 1) * (slim ? 134 : 150) + (slim ? 242 : 272)), h: (pair2(v) ? 360 : 352) + up, up: up };
}
// the step between: the items with their valves and tags
var MID = { wellhead: 92, esd: 92, desander: 96, choke: 112, heaterChoke: 84, heater: 106, separator: 200, flare: 230 };
function midWide(v, id) { return id === 'flare' && pair2(v) && isIn(v, 'separator') ? MID.flare + 68 : id === 'heaterChoke' && mid2(v) ? 98 : MID[id]; }
// a phone: the items in pages side by side, each as wide as the box, with whole items only. LIFT = units under the lowest line for the key of a colour mode, the line at the foot and the round button of the page in the
// corner; ROOM = more room for V-101 where it comes first on its page, for the rates left of its valves
var LIFT = 56, ROOM = 50;
function paged(v, w, h) {
  var top = Object.keys(SMALL).filter(function (id) { return shown(v, id); }), low = ['surge2', 'surge', 'gauge'].filter(function (id) { return id !== 'surge2' || shown(v, id); }), best = null;
  function pack(l, wide, u, slim) {
    var o = [], s = 1e9, ok = true; function shut() { var p = o[o.length - 1]; if (p && s + tail(p, slim) > u - 16) ok = false; }
    l.forEach(function (id) { var x = wide(id, false); if (s + x > u - 16) { shut(); o.push([]); s = 0; x = wide(id, true); } o[o.length - 1].push(id); s += x; }); shut(); return ok ? o : null;
  }
  for (var n = 1; n < 5 && !(best && best.k >= 0.995); n++) [false, true].forEach(function (slim) {
    if (best && best.k >= 0.995) return; for (var u = 150, a, b; u < 900; u += 2) { a = pack(top, function (id, first) { return tinyWide(v, id, slim) + (first && id === 'separator' ? ROOM : 0); }, u, slim); b = pack(low, function (id) { return lowWide(id, slim); }, u, slim); if (a && b && Math.max(a.length, b.length) <= n) break; }
    var th = tiny(v, slim).h + LIFT, k = Math.min(1.3, w / u, Math.max(1, h / th)); if (!best || k > best.k) best = { w: n * w / k, h: Math.max(h / k, th), k: k, small: true, slim: slim, few: true, mid: false, f: 1, ax: n, z: 1, page: { n: n, top: a, low: b, lift: Math.min(8, Math.max(0, (th - h / k) / 2)) } };      // lift: a sheet a little higher than the box is cut at both ends, the foot line stands above the cut
  });
  return best;
}
// what the last item of a page has right of its own width: the valves of a surge tank, the long texts over a narrow column
function tail(l, slim) { var id = l[l.length - 1]; return /^surge/.test(id) ? 28 : slim && /^(desander|heaterChoke)$/.test(id) ? 30 : 0; }
function lowWide(id, slim) { return id === 'gauge' ? (slim ? 242 : 272) : slim ? 134 : 150; }
function midNeed(v) { var w = 16; Object.keys(MID).forEach(function (id) { if (shown(v, id)) w += midWide(v, id); }); return { w: Math.max(w, 16 + (shown(v, 'surge2') ? 2 : 1) * 310 + 368), h: 440 + (pair2(v) ? 30 : 0) }; }
function pair2(v) { return isIn(v, 'surge') && isIn(v, 'surge2'); }                      // both surge tanks in: only then their lines pass each other
function mid2(v) { return isIn(v, 'heaterChoke') && /coil/.test(v.items.heaterChoke.name); }
function need(v, few) {
  var t2 = shown(v, 'surge2'), M = few ? FEW : WIDE;
  var top = M.top + (shown(v, 'desander') ? M.ds : 0) + (shown(v, 'heaterChoke') && !mid2(v) ? M.ck2 : 0) + (pair2(v) && isIn(v, 'separator') ? M.blk2 : 0), low = (t2 ? 2 : 1) * M.tk + M.gt + 150;
  return { w: Math.max(top, low), top: top, low: low, h: M.h + (pair2(v) ? M.h2 : 0) };
}
function arrange(v, b) {
  if (b.small || b.mid) return { small: !!b.small, mid: !!b.mid, slim: !!b.slim, page: b.page || null, t2: shown(v, 'surge2'), few: true, lanes: pair2(v), w: b.w, h: b.h, x: {}, y: { my: 0 }, route: {}, sep: isIn(v, 'separator') };
  var few = !!b.few, M = few ? FEW : WIDE, n = need(v, few), A = { few: few, w: b.w, h: b.h, x: {}, y: {}, route: {}, t2: shown(v, 'surge2'), lanes: pair2(v), sep: isIn(v, 'separator'), n: n }, x = A.x, y = A.y;
  var x0 = b.x0 === undefined ? 8 : b.x0, x1 = b.w - x0, y0 = b.y0 === undefined ? 8 : b.y0, y1 = b.y1 === undefined ? b.h - y0 : b.y1, left = b.left === undefined ? x0 : b.left;
  // ── heights ──
  var E = Math.max(0, y1 - y0 - n.h), two = A.lanes;
  A.E = E; y.head = y0 + 12; y.bub = y0 + (few ? 63 : 76) + E * 0.05; y.gas = y.bub + 51 + E * 0.05; y.vt = y.gas + 27 + E * 0.05; y.vb = y.vt + 112 + E * 0.12; y.my = y.vt + (y.vb - y.vt) * 0.37; y.meter = y.vb + 24 + E * 0.02; y.lcv = y.meter + 50 + E * 0.07;
  y.hdr = y.lcv + 41 + E * 0.03; y.blk = y.hdr + 16 + E * 0.02; y.blk2 = y.blk; y.psvD = 29 + E * 0.03;
  if (two) { y.blk = y.blk2 + 13; y.lp2 = y.blk + 14; } y.psv = (two ? y.lp2 : y.blk) + (two ? 31 : 29) + E * 0.03; y.lp = y.psv + 20 + E * 0.03; y.tt = y.lp + 6;
  y.xfer = y1 - 17 - (two ? 20 : 0); y.xfer2 = y.xfer + 21; y.tb = y.xfer - 43 - E * 0.04; y.sv = (y.tb + y.xfer) / 2 + 2;
  var tall = y.tb - y.tt - 215; if (tall > 0) { ['hdr', 'blk', 'blk2', 'lp2', 'psv', 'lp'].forEach(function (q) { if (y[q]) y[q] += tall * 0.5; }); y.tt += tall; }                              // a surge tank is never taller than 1.7 times its width
  y.xv = two ? (y.lp2 + y.tt) / 2 - 10 : (y.blk + y.tt) / 2 - 15;
  y.fill = y.lp + 27 + E * 0.18; y.g1 = y.fill + 53 + E * 0.05; y.dr = y1 - 21; y.g2 = y.dr - 36 - E * 0.04; y.base = y.hdr + 14; y.low = y1 - (two ? (few ? 20 : 18) : 0);
  // ── top band ──
  var g = Math.max(0, x1 - x0 - n.top) / 7, q = x0 + 46;
  x.wh = q; x.wing = q + 30; x.no1 = q + (few ? 58 : 66) + g * 0.5; x.sdv = q + (few ? 94 : 107) + g; q = x.sdv; x.no2 = q + (few ? 28 : 36); q += (few ? 52 : 62) + g * 0.6;
  if (shown(v, 'desander')) { x.ds0 = q; x.ds1 = q + M.ds - 14; q += M.ds; }
  x.ckb = q; x.ckb1 = q + (few ? 150 : 182); x.cki = q + (few ? 13 : 15); x.cko = x.ckb1 - x.cki + q; q = x.ckb1 + g * 0.6; x.no3 = q + 17; x.tee3 = q + (few ? 24 : 30); q = x.tee3;
  if (shown(v, 'heaterChoke') && !mid2(v)) { x.ck2 = q + (few ? 60 : 54); q += M.ck2; }
  x.hin = q + (few ? 20 : 26); x.hn0 = q + (few ? 36 : 44); x.h0 = q + (few ? 42 : 50) + g * 0.2; x.h1 = x.h0 + (few ? 112 : 136) + g * 0.5; q = x.h1; x.hn1 = q + 6; x.hout = q + 25 + g * 0.2; x.tee4 = q + (few ? 42 : 53) + g * 0.3; x.no4 = x.tee4 + (few ? 12 : 32); x.vn = x.tee4 + (few ? 26 : 69) + g * 0.5; x.v0 = x.vn + 24; x.v1 = x.v0 + (few ? 226 : 264) + g * 1.2; x.weir = x.v0 + (few ? 0.71 : 0.75) * (x.v1 - x.v0);
  q = x.v1 + (few ? 112 : 182) + g; x.blk = q; x.blk2 = q; if (two && A.sep) { x.blk = q + M.blk2; x.blk2 = q + (few ? 20 : 42); } x.hp = x.blk + (few ? 74 : 90) + g * 0.5; x.fs = x.hp + 29; x.lp = x.fs + 33;
  x.lp = Math.min(x.lp + g * 0.5, x1 - 28);
  // ── bottom band ──
  var pairs = A.t2, low = (pairs ? 2 : 1) * M.tk + M.gt, end = Math.min(x1, x.lp + 20, b.right || 1e9), s = Math.max(0, end - left - low - 150);
  q = left + (left > x0 ? 0 : s * 0.3) + (few ? 8 : 0); if (pairs) { x.t202 = q; q += M.tk + s * 0.12; } x.t201 = q; q += M.tk + s * 0.2; x.fill = q; x.gt = q + 30 + Math.min(20, s * 0.1); x.gt1 = x.gt + (few ? 192 : 200) + Math.min(60, s * 0.2); x.pump = x.gt1 + 36;
  x.ft = Math.max(x.gt1 + (few ? 130 : 175), (x.gt1 + x.lp) / 2 + 60);
  routes(v, A);
  return A;
}
function tank(A, n) {                                                       // the inner places of a surge tank block
  var b = n === '201' ? A.x.t201 : A.x.t202, y = A.y, s0 = b + (A.few ? 96 : 136), s1 = s0 + TANK, m = s0 + TANK / 2;
  return { b: b, s0: s0, s1: s1, m: m, lock: b + (A.few ? 15 : 13), pair: b + (A.few ? 56 : 74), da: s0 - 15, db: m + 13, blk: m + 27, psv: m + 42, vent: m + 57, pi: s1 + 47, pc: s1 + (A.few ? 58 : 154), ya: y.tt + 27 + (y.tb - y.tt - 140) * 0.12, sa: s0 + 20, sb: s1 - 22, in_: y.tt + 17 };
}
// The route of every line of the spread, from the table of rig-view lines. Right angles only.
function routes(v, A) {
  var x = A.x, y = A.y, r = A.route, L = v.lines, my = y.my, up = my - 34 - (y.vb - y.vt - 112) * 0.12, dn = my + 42 + (y.vb - y.vt - 112) * 0.12, by = Math.max(my + 96, y.vb + 24);
  A.ckU = up; A.ckD = dn; A.byp = by;
  A.lptop = y.gas + 16; var tee4 = [x.tee4, my];
  function set(id, pts) { if (L[id]) r[id] = pts; }
  set('wh_esd', [[x.wh, my], [x.sdv, my]]);
  var hasDs = isIn(v, 'desander'), ck = [[x.cki, my]];
  if (hasDs) {
    set('esd_choke', [[x.sdv, my], [x.ds0, my]]); set('ds_run', [[x.ds0, my], [x.ds1, my]]); ck = [[x.ds1, my], [x.cki, my]]; A.dsm = (x.ds0 + x.ds1) / 2; A.dst = my + 30; A.dsb = my + 96;
    set('ds_in', [[x.ds0, my], [x.ds0, A.dst + 14], [A.dsm - 14, A.dst + 14]]); set('ds_out', [[A.dsm, A.dst], [A.dsm, my + 16], [x.ds1, my + 16], [x.ds1, my]]); set('ds_dump', [[A.dsm, A.dsb], [A.dsm, A.dsb + 40]]);
  } else { set('esd_choke', [[x.sdv, my], [x.sdv + 14, my]]); set('ds_run', [[x.sdv + 14, my], [x.cki, my]]); }
  set('ck_adj', ck.concat([[x.cki, up], [x.cko, up], [x.cko, my]])); set('ck_pos', ck.concat([[x.cki, dn], [x.cko, dn], [x.cko, my]]));
  set('choke_heater', [[x.cko, my], [x.tee3, my]]); set('heater_in', [[x.tee3, my], [x.h0, my]]); set('heater_out', [[x.h1, my], tee4]);
  set('heater_bypass', [[x.tee3, my], [x.tee3, by], [x.tee4, by], tee4]);
  set('heater_sep', [tee4, [x.v0 - 18, my]]);
  // V-101 and its lines
  var fl = L.sep_flare ? L.sep_flare.to === 'flare' : isIn(v, 'flare'), gx = x.v1 - 20, stk = y.hdr - 22; A.gx = gx; A.stk = stk; A.wo = x.weir - 22; A.oo = x.weir + 44;
  set('sep_flare', fl ? [[gx, y.vt], [gx, y.gas], [x.hp, y.gas], [x.hp, stk], [x.fs - 5, stk]] : [[gx, y.vt], [gx, y.gas], [x.hp + 10, y.gas]]);
  A.psv = [x.v0 + (A.few ? 92 : 150) + (x.v1 - x.v0 - (A.few ? 226 : 264)) * 0.55, y.gas - 3]; A.reljoin = x.blk + 40;
  set('psv_sep', [[A.psv[0], y.vt], [A.psv[0], A.psv[1]], [A.psv[0] + 14, A.psv[1]], [A.psv[0] + 14, y.head + 32]].concat(fl ? [[A.reljoin, y.head + 32], [A.reljoin, y.gas]] : [[A.reljoin, y.head + 32]]));
  set('sep_water', [[A.wo, y.vb], [A.wo, y.hdr]]); set('sep_oil', [[A.oo, y.vb], [A.oo, y.hdr], [A.wo, y.hdr]]);
  // where the dump header starts: under the water valve; with V-101 out at the end of its bypass
  var hx = A.sep ? A.wo : x.vn, H = [hx, y.hdr]; A.hx = hx;
  if (L.sep_bypass) {
    var to = L.sep_bypass.to, low = Math.min(y.vb + 34, y.hdr - 24); A.bylow = low;
    set('sep_bypass', to === 'j_header' ? [tee4, [hx, my], H] : to === 'line' ? [tee4, [hx, my], [hx, low], [x.blk + (A.few ? -14 : 14), low]] : [tee4, [hx, my], [hx, low], [x.hp, low], [x.hp, stk], [x.fs - 5, stk]]);
  }
  var t1 = L.in_201a || L.in_201b ? tank(A, '201') : null, t2 = L.in_202a || L.in_202b ? tank(A, '202') : null; A.k1 = shown(v, 'surge') ? tank(A, '201') : null; A.k2 = A.t2 ? tank(A, '202') : null;
  function side(t, n, xf, xe) {
    if (!t) return; var lx = xe, one = !L['in_' + n + 'b'], hd = 'hdr_t' + n;
    set(hd, [H, [t.db, y.hdr]]); set('in_' + n + 'b', [[t.db, y.hdr], [t.db, y.tt + 2]]);
    set('in_' + n + 'a', one ? [[t.db, y.hdr], [t.da, y.hdr], [t.da, t.in_], [t.s0, t.in_]] : [[t.db, y.hdr], [t.da, y.hdr], [t.da, t.in_], [t.s0, t.in_]]);
    var sec = n === '202' && A.lanes, bl = sec ? y.blk2 : y.blk, bx = sec ? x.blk2 : x.blk, vlane = sec ? y.lp2 : y.lp, by0 = y.vt + 22;
    var t2 = n === '202'; set(t2 ? 'blanket2' : 'blanket', [[x.v1 + 15, by0], [bx, by0], [bx, bl], [t.blk, bl], [t.blk, y.tt + 3]]);
    var join = t.pc + 58, px = sec ? join : lx;
    set(t2 ? 'surge2_vent' : 'surge_vent', sec ? [[t.vent, y.tt + 9], [t.vent, y.lp2], [A.j2, y.lp2], [A.j2, y.lp]] : [[t.vent, y.tt + 9], [t.vent, y.lp], [px, y.lp]]);
    set(t2 ? 'psv_surge2' : 'psv_surge', [[t.psv, y.tt + 5], [t.psv, y.psv], [join, y.psv], [join, sec ? y.lp2 : y.lp]]);
    var tx = sec ? y.xfer2 : y.xfer;
    set('out_' + n + 'b', [[t.sb, y.tb - 3], [t.sb, tx]]); set('out_' + n + 'a', [[t.sa, y.tb - 3], [t.sa, tx], [t.sb, tx]]);
    var gt = L[xf] ? L[xf].to : '';
    set(xf, gt === 'j_t301_in' ? [[t.sb, tx], [x.fill, tx], [x.fill, y.fill], [x.gt + 48, y.fill]] : gt === 'pump' ? [[t.sb, tx], [x.pump - 26, tx], [x.pump - 26, y.dr], [x.pump - 13, y.dr]] : [[t.sb, tx], [x.gt + 40, tx]]);
  }
  A.j2 = t1 ? tank(A, '201').pc + 80 : t2 ? tank(A, '202').pc + 80 : 0;
  var lpj = L.lp_flare ? (A.k1 || A.k2).pc + 58 : 0; if (t2 && t1) lpj = A.j2; A.lpj = lpj;
  side(t1, '201', 'surge_gauge', L.lp_flare ? lpj : gasEnd()); side(t2, '202', 'surge2_gauge', lpj);
  function gasEnd() { return x.lp; }
  if (t2 && L.surge2_vent && !t1) { var u = tank(A, '202'); r.surge2_vent = [[u.vent, y.tt + 9], [u.vent, y.lp], [lpj, y.lp]]; if (r.psv_surge2) r.psv_surge2 = [[u.psv, y.tt + 5], [u.psv, y.psv], [u.pc + 58, y.psv], [u.pc + 58, y.lp]]; }
  if (L.lp_flare) { var vnt = L.lp_flare.to === 'vent'; set('lp_flare', vnt ? [[lpj, y.lp], [x.lp, y.lp]] : [[lpj, y.lp], [x.lp, y.lp], [x.lp, A.lptop]]); }
  set('hdr_next', L.hdr_next && L.hdr_next.to === 'j_t301_in' ? [H, [x.fill, y.hdr], [x.fill, y.fill], [x.gt + 48, y.fill]] : [H, [x.fill, y.hdr], [x.fill, y.fill], [x.gt + 30, y.fill]]);
  // T-301 and P-201
  A.ga = x.gt + 48; A.gm = (x.gt + x.gt1) / 2; A.gb = A.gm + (A.few ? 40 : 48) + (x.gt1 - x.gt - (A.few ? 192 : 200)) / 4;
  set('in_301a', [[A.ga, y.fill], [A.ga, y.g1]]); set('in_301b', [[A.ga, y.fill], [A.gb, y.fill], [A.gb, y.g1]]);
  var pe = isIn(v, 'pump') ? [x.pump - 13, y.dr] : [x.pump - 14, y.dr];
  set('drain_301a', [[A.ga, y.g2], [A.ga, y.dr], [A.gb, y.dr], pe]); set('drain_301b', [[A.gb, y.g2], [A.gb, y.dr], pe]);
  set('gauge_vent', [[x.gt1 - 14, y.g1], [x.gt1 - 14, y.g1 - 13], [x.gt1 - 4, y.g1 - 13], [x.gt1 - 4, y.g1 - 7]]);
  A.ey = y.dr - 34 - (A.E || 0) * 0.14; set('pump_export', [[x.pump, y.dr - 12], [x.pump, A.ey], [x.pump + 82, A.ey]]);
}

// ═══ 5 The shapes ═══════════════════════════════════════════════════════
var LAY = ['tint', 'under', 'still', 'flow', 'sig', 'sym', 'inst', 'text'], Lt = 0, Lu = 1, Ls = 2, Lf = 3, Lg = 4, Ly = 5, Li = 6, Lx = 7;
// say = {fmt, parts}: the page's number functions
function shapes(v, A, say, o) {
  o = o || {}; var Rg = rig(), out = LAY.map(function () { return []; }), x = A.x, y = A.y, my = y.my, fmt = say.fmt, boxes = A.boxes = [], heads = A.heads = {}, picks = A.picks = [], acts = A.acts = [], insts = A.insts = [], here = '', real = v.src === 'sim', few = A.few;
  // the paths of routes and taps stay as long as the arrangement stands: worked out once, found again by their order
  var store = A.store || (A.store = []), nth = 0, slots = A.slots || (A.slots = []), ns = 0, at = again(symbol), ring = again(circ), rect = again(oblong);
  // a path of the last picture is taken again when nothing of it has moved: found by its order, compared by its numbers (no text is put together for that)
  function again(f) { return function (a, b, c, d, e) { var q = slots[ns++]; if (q && q[0] === f && q[1] === a && q[2] === b && q[3] === c && q[4] === d && q[5] === e) return q[6]; q = f(a, b, c, d, e); slots[ns - 1] = [f, a, b, c, d, e, q]; return q; }; }
  var pale = false, lastId = '', lastText = '', red = {};
  function of(id) { here = id; pale = !real && !v.items[id].linked; }                 // from here on this item is drawn, pale while nothing of it is linked
  function nl() { return pale && v.src === 'live' ? 'not linked' : ''; }
  if (!real) v.alarms.forEach(function (a) { if (a.read) red[a.read] = a.st; });
  function hot(s) { return !real && s && lastId && red[lastId] && lastText.indexOf(s) === 0 ? red[lastId] : ''; }      // a reading of the Modbus data that has an alarm: its colour goes with the number, wherever it stands
  function p(l, c, d, on) { if (pale && LOOK[c + 'P']) c += 'P'; out[l].push(['p', c, on === false ? '' : d]); }
  function t(l, c, a, X, Y, s) { if (!real && s && Q1[c]) c = poor(s) ? Q1[c][poor(s) - 1] : hot(s) === 'alarm' ? Q1[c][1] : hot(s) ? Q1[c][0] : c; if (pale && TYPE[c + 'P']) c += 'P'; out[l].push(['t', c, a, r1(X), r1(Y), s === null || s === undefined ? '' : String(s)]); }
  function T(X, Y, s, c, a) { t(Lx, c || 'n', a || 'l', X, Y, s); }
  function rd(id, dp) { var q = v.reads[id]; lastId = id; return (lastText = q ? Rg.readText(q, fmt, dp) : ''); }
  // Modbus data: a reading that is not good says so in words, stale amber and bad red. parted() takes the word off, for places where it stands under or beside the number
  function parted(s) { var m = real || !s ? null : /^(.+?) (\(stale\)|bad|waiting)$/.exec(s); return m ? [m[1], m[2], m[2] === 'bad' ? 'va' : m[2] === 'waiting' ? 'v' : 'vw'] : [s || '', '', '']; }
  function stack(X, Y, s, a) { var q = parted(s); T(X, Y, q[0], q[2] || 'v', a); if (!real) T(X, Y + 13, q[1], q[2] || 'v', a); }
  // two readings under each other with their words, three lines at most: number, number, the word both share; or number, word, number; or number, number, word. Two different words: the second reading gives way
  function trio(X, Y, a, b, ca, cb) {
    var p2 = parted(a), p3 = parted(b), L = !p2[1] ? [[p2[0], ca], [p3[0], p3[2] || cb], [p3[1], p3[2]]] : p2[1] === p3[1] ? [[p2[0], p2[2]], [p3[0], p3[2]], [p2[1], p2[2]]] : [[p2[0], p2[2]], [p2[1], p2[2]], [p3[1] ? '' : p3[0], cb]];
    L.forEach(function (q, i) { if (i < 2 || !real) T(X, Y + 13 * i, q[0], q[1] || 'v'); });
  }
  function lim(tag, bare) { var q = v.trips[tag]; if (!q || q.limit === null) return ''; return bare ? say.parts(q.limit, q.cat).v : Rg.limitText(q, fmt); }
  function st(tag) { return v.tags[tag] || 'ok'; }
  function sz(id) { var l = v.lines[id]; return l && l.nps ? l.nps + '"' : ''; }
  function some(id) { var s = rd(id); return s === '—' && !real ? '' : s; }          // a free text: no lonely dash where nothing is linked
  function hc(it, out) { return out ? 'ga' : it.status === 'alarm' || it.status === 'warn' ? 'ha' : 'h'; }
  function wcls(it) { return it.status === 'alarm' ? 'va' : it.status === 'warn' ? 'vw' : 'v'; }      // words are blue; amber and red belong to warning and alarm
  // the tag behind the mark of an item: with Modbus data the alarm (level and tag), in the smaller steps the switch that is in alarm now (high-high before high), else the one that shut the well in
  function said(id) {
    var TR = Rg.TABLE.trips || {}, it = v.items[id], n = function (q) { return (q.st === 'alarm' ? 2 : 0) + (/^[A-Z]*(HH|LL)-/.test(q.tag) ? 1 : 0); }, a = v.alarms.filter(function (q) { return q.item === id && (q.st === 'alarm' || q.st === 'warn') && (!real || q.tag !== it.tag); }).sort(function (m, k) { return n(k) - n(m); })[0];
    var by = it.status === 'alarm' && !(a && a.st === 'alarm') ? Object.keys(v.trips).filter(function (g) { return v.trips[g].cause && TR[g] && TR[g].item === id; })[0] : '', s = by || (a ? (real ? '' : a.level + ' ') + a.tag : ''); return s.length > 16 ? s.slice(0, 15) + '…' : s;
  }
  // a word that has an alarm of its own takes the colour of that one, not of the worst at the item
  function own(id, first) { var t = v.items[id].words.join(), k = (/WATER OVER/.test(t) ? 'CARRYOVER ' : '') + (/GAS THROUGH/.test(t) ? 'GAS_BLOWBY ' : ''), l = v.alarms.filter(function (q) { return q.item === id && k.indexOf(q.id + ' ') >= 0; }).map(function (q) { return q.st; }); if (first) l.push(whyst(id)); return l.indexOf('alarm') >= 0 ? 'va' : l.indexOf('warn') >= 0 ? 'vw' : 'v'; }
  function wsaid(id, s) { return real && v.tags[s] === 'warn' ? 'vw' : wcls(v.items[id]); }
  function tsaid(id, s) { return s && wsaid(id, s) === 'vw' && v.items[id].status === 'alarm' ? '▲ ' + s : s; }      // beside the red mark of the item an amber word brings its own
  function whyst(id) { var a = real && v.alarms.filter(function (q) { return q.item === id && q.why; })[0]; return a ? a.st : 'ok'; }
  function whyc(id) { return wcls({ status: whyst(id) }); }
  // why an item is in warning or alarm, where its tag alone does not say it
  function why(id) { var a = real && v.alarms.filter(function (q) { return q.item === id && q.why; })[0]; return a ? a.why.charAt(0) + a.why.slice(1).toLowerCase() : ''; }
  function box(id, X, Y, w, h) { boxes.push({ id: id, x: X, y: Y, w: w, h: h }); }
  function mark(X, Y, s, l) { l = l === undefined ? Lx : l; p(l, 'm-' + (s === 'ok' ? 'event' : s), at(s === 'alarm' || s === 'warn' ? S.tri : S.dot, X, Y, 1), s !== 'ok'); p(l, s === 'warn' ? 's-k' : 's-w', at(s === 'hyd' ? S.flake : S.bang, X, Y, 1), s === 'alarm' || s === 'warn' || s === 'hyd'); if (s !== 'ok') box('sign', X - 6.5, Y - 6, 13, 12); }
  function head(id, X, Y, lines, name) {                                   // tag, name, up to three lines; [text, class]; the mark of the item stands behind its tag
    var it = v.items[id], outOf = it.draw === 'out'; heads[id] = { x: X, y: Y - 12, w: 112, h: 16 + 13 * (lines.length + 1) }; T(X, Y, it.tag, outOf ? 'ga' : 'h'); mark(X + tw(it.tag, 13.2, true) + 12, Y - 5, it.status); var tg = real ? '' : said(id), two = few && id === 'separator' && !!tg; T(X + tw(it.tag, 13.2, true) + 22, Y, two ? '' : tg, wcls(it)); var y1 = few && !outOf ? why(id) : ''; T(X, Y + 13, two ? tg : y1 || name || it.name, outOf ? 'g' : two ? wcls(it) : y1 ? whyc(id) : 'n');       // PSV-101 stands close to V-101 there: the alarm of the Modbus data takes the second row
    lines.forEach(function (q, i) { T(X, Y + 26 + i * 13, outOf ? '' : i === 0 && v.src === 'live' && !it.linked ? 'not linked' : /^— *$/.test(q[0]) ? '' : q[0], i === 0 && v.src === 'live' && !it.linked ? 'g' : q[1] || 'v'); });
  }
  function ghost(id, X, Y, w, h) { var it = v.items[id]; p(Ly, 'ghost', rect(X, Y, w, h)); T(X + w / 2, Y + h / 2 - 3, it.tag + ' taken out', 'ga', 'm'); var tx = it.to === 'gravity' ? 'drains by gravity' : it.to ? 'flow goes to ' + it.to : 'nothing arrives here', wide = tw(tx, 11) > w - 6, y2 = why(id); T(X + w / 2, Y + h / 2 + 12, wide ? 'flow goes to' : tx, 'g', 'm'); if (h > 55) T(X + w / 2, Y + h / 2 + 25, wide ? it.to : y2, wide ? 'g' : whyc(id), 'm'); mark(X + w / 2, Y + h / 2 - 24, it.status); box('out:' + id, X, Y, w, h); pick(id, X, Y, w, h); }
  function pick(id, X, Y, w, h) { picks.push({ id: id, x: X, y: Y, w: w, h: h }); }
  if (A.mid) return middle(); if (A.small) return overview();
  lines();
  function hue(id, l) { if (o.mode === 'fluid') return 'hs-' + l.service; var q = MODES[o.mode], k = q ? Rg.scaleAt(v, id, o.mode) : null; return k === null ? '' : q[0] + (o.mode === 'erosion' ? (k < 0.6666 ? Math.floor(k * 9) : k < 0.8333 ? 6 : 7) : Math.round(clamp(k, 0, 1) * 8)); }
  function lines() { Object.keys(A.route).forEach(function (id) {
    var l = v.lines[id], u = l.run && v.runs[l.run] ? v.runs[l.run].status : 'ok', s = l.status === 'alarm' || u === 'alarm' ? 'alarm' : l.status === 'warn' || u === 'warn' ? 'warn' : 'ok', d = kept(A.route[id]), big = l.wide >= 4 && l.run !== null || id === 'ck_adj' || id === 'ck_pos' || (l.service === 'well' && l.wide > 3);
    var hu = s === 'ok' && o.mode && l.st === 'flow' ? hue(id, l) : ''; p(Lu, hu || (s === 'alarm' ? 'pw-alarm' : 'pw-warn'), d, l.st === 'flow' && (s !== 'ok' || !!hu)); p(Ls, l.st === 'unknown' ? 'unk' : 'still', d, l.st !== 'flow'); p(Lf, big ? 'flow' : 'minor', d, l.st === 'flow');
  }); }
  function arrow(id, X, Y, q) { var l = v.lines[id], f = !!l && l.st === 'flow', was = pale; pale = false; p(Ly, f ? 'solid' : 'way', at(f ? S.arrow : S.small, X, Y, f ? 0.95 : 0.8, WAY[q]), !!l && l.st !== 'unknown'); pale = was; if (l && l.st !== 'unknown') box('arrow', X - 5, Y - 4, 10, 8); }        // filled = flows now; open and grey = the way it would flow
  function num(run, X, Y, lab, dir, line, ox, oy) {                                       // number of the line with its size; speed warning and hydrate sign beside it
    var r = v.runs[run]; if (!r) return; var idle = !!line && v.lines[line].st !== 'flow', s = idle ? 'ok' : r.status !== 'ok' ? r.status : r.hyd ? 'hyd' : 'ok';      // one run for both transfer lines: only the one that flows is marked
    if (!few) { p(Li, 'medw', at(S.hex, X, Y, K)); t(Li, 'x', 'm', X, Y + 3.9, r.no); box('no' + r.no, X - 10, Y - 9, 20, 18); } if (!few) T(X, Y - 13, lab === undefined ? (r.nps === null ? '' : r.nps + '"') : lab, 'n', 'm');
    // the share of the speed limit: in one line where the line runs free, in two lines over the short pieces between the items, the number alone beside SDV-101
    var hot = !idle && (r.status === 'alarm' || r.status === 'warn') && r.pct !== null, pc = hot ? fmt(r.pct, 'percent') : '', bare = dir === 'c' || dir === 'v', free = dir === 'd' || bare || dir === 'r' || lab === '', cl = r.status === 'alarm' ? 'va' : 'vw', w1 = tw(pc, 11, true), tight = dir === 'b' || dir === 'a';
    var dy = dir === 'b' ? 22 : dir === 'a' ? -28 : dir === 'd' ? 36 : dir === 'r' || dir === 'c' ? 0 : dir === 'u' || dir === 'v' ? 11.5 : lab === '' ? -20 : few ? -29 : mid2(v) ? -41 : -43, dx = dir === 'r' ? 20 : dir === 'a' ? -13 : dir === 'u' ? -64 - w1 : pc ? -w1 / 2 - (dir === 'b' ? few ? 14 : 9 : 1) - (free && !bare ? 21 : 0) : 0;
    if (s === 'hyd' && tight) dx = 0; dx += s === 'hyd' && tight ? 0 : ox || 0; dy += oy || 0; mark(X + dx, Y + dy, s); T(X + dx + 10, Y + dy + 4, pc, cl); T(free ? X + dx + 13 + w1 : X, free ? Y + dy + 4 : Y + dy + 17, hot && !tight && !bare ? 'of limit' : '', cl, free ? 'l' : 'm');
  }
  function noz(X, Y, h) { p(Ly, 'med', at(h ? S.nozH : S.nozV, X, Y, K)); }
  function setAt(tag, X, Y) { var l = v.loops[tag]; T(X, Y, l && l.sp !== null ? 'set' : ''); T(X, Y + 13, l && l.sp !== null ? Rg.numText(l.sp, 'pressureG', fmt) : ''); }
  function snap(tag, X, Y, a) { var l = v.loops[tag], q = l && l.opens !== null; T(X, Y, q ? 'opens ' + fmt(l.opens, 'percent') : '', 'n', a); T(X, Y + 12, q ? 'shuts ' + fmt(l.shuts, 'percent') : '', 'n', a); }
  function kept(pts) { var i = nth++; return i < store.length ? store[i] : (store[i] = poly(pts)); }
  function tap(pts) { p(Lg, 'tap', kept(pts)); }
  function elec(pts, on) { p(Lg, 'elec', poly(pts), on); }
  function pneu(pts, step) {                                               // thin line with pairs of short strokes
    tap(pts); var n0 = nth++, d = store[n0]; if (d === undefined) { d = ''; for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], b = pts[i], len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]), n = len < 14 ? 0 : Math.max(1, Math.round(len / (step || 56))), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
      for (var j = 0; j < n; j++) for (var s = -1.8; s < 2; s += 3.6) { var k = len * (j + 0.5) / n + s, X = a[0] + ux * k, Y = a[1] + uy * k; d += poly([[X - ux * 2.1 + uy * 4.4, Y - uy * 2.1 - ux * 4.4], [X + ux * 2.1 - uy * 4.4, Y + uy * 2.1 + ux * 4.4]]); } } store[n0] = d; }
    p(Lg, 'tick', d);
  }
  // ── valves: every state of the rig view ──
  function valve(id, X, Y, dir, act, extra) {
    var q = v.valves[id], q1 = dir === 'v' ? 1 : 0; if (!q) return; var s = q.st, i = Rg.TABLE.valves[id], kind = i.kind, open = s === 'open' || s === 'lowdp' || s === 'lifting' || s === 'bypassed' || (s === 'held' && q.x >= 0.995);
    var part = s === 'opening' || s === 'closing' || (s === 'held' && !(q.x >= 0.995 || q.x <= 0.005)), cl = !q.sim ? (s === 'open' ? 'vno' : 'vns') : s === 'unknown' ? 'vu' : s === 'tripped' || s === 'failed' ? 'vt' : open || part ? 'vo' : 'vs';
    if (act) { var a = TURN[act], S1 = kind === 'control' ? 'ctl' : kind === 'esd' ? 'esd' : 'off'; p(Ly, 'med', at(S[S1 + 'S'], X, Y, K, a)); p(Ly, 'medw', at(S[S1], X, Y, K, a)); var a0 = kind === 'esd' ? 41 : 25, a1 = kind === 'control' ? 13 : kind === 'esd' ? 17 : 12, hw = kind === 'control' ? 9 : kind === 'esd' ? 9 : 7; box('act:' + id, act === 'l' ? X - a0 : act === 'r' ? X + a1 : X - hw, act === 'u' ? Y - a0 : act === 'd' ? Y + a1 : Y - hw, act === 'l' || act === 'r' ? a0 - a1 : 2 * hw, act === 'l' || act === 'r' ? 2 * hw : a0 - a1); }
    if (q.act) acts.push(kind === 'esd' ? { id: i.item, name: id, act: q.act, tag: q.tag, x: X - 12, y: Y - 44, w: 24, h: 28 } : { id: i.item, name: i.tag === 'CK-101' || !i.tag ? (q.act.leg === 'fixed' ? 'ck_pos' : 'ck_adj') : id, act: q.act, tag: q.tag, x: X - 12, y: Y - 12, w: 24, h: 24 });
    if (kind === 'relief') { p(Ly, cl, at(S.rel, X, Y, K)); p(Ly, 'med', at(S.spring, X, Y, K)); box(id, X - 7, Y - 23, 18, 34); return; }
    p(Ly, cl, at(S.bow, X, Y, K, q1)); if (part || (q.sim && kind !== 'control' && !/[cC]hoke$/.test(i.item))) p(Ly, 'vs', at(S.half, X, Y, K, q1), part); if (/^(lcv20|xv103)/.test(id) || s === 'failed') p(Ly, 'cross', at(S.cross, X, Y, K), s === 'failed');
    if (extra) extra(q); box(id, X - (q1 ? 7 : 10), Y - (q1 ? 10 : 7), q1 ? 14 : 20, q1 ? 20 : 14);
  }
  function gate(id, X, Y, dir) { valve(id, X, Y, dir, null, function (q) { p(Ly, q.sim ? 'med' : 'vno', at(S.bar, X, Y, K, dir === 'v' ? 1 : 0), q.st === 'open'); }); }
  function word(id) { var q = v.valves[id]; if (!q || (v.src === 'live' && q.q === 'none')) return ''; if (q.st === 'unknown') return q.q === 'bad' ? 'bad' : q.q === 'init' ? 'waiting' : '—'; var ctl = Rg.TABLE.valves[id].kind === 'control'; return ctl && (q.st === 'open' || q.st === 'shut') ? Rg.openText(q, fmt) : ctl && q.st === 'lowdp' ? Rg.openText(q, fmt) + ', too little pressure' : Rg.valveText(q, fmt); }
  function sgn(id) { var q = v.valves[id]; return q && real && (q.status === 'warn' || q.status === 'alarm') && q.st !== 'tripped' && q.st !== 'failed' ? '▲ ' : ''; }      // a warning at a valve: never by colour alone
  function wc(id) { var q = v.valves[id]; return !q ? 'v' : q.status === 'alarm' || q.st === 'tripped' || q.st === 'failed' ? 'va' : q.status === 'warn' || q.st === 'blocked' || q.st === 'lowdp' || q.q === 'stale' ? 'vw' : 'v'; }
  function named(id, X, Y, a, one) {                                         // tag and state: under each other, or on one line
    var q = v.valves[id]; if (!q) return; var tag = q.tag, w = sgn(id) + word(id); if (one) { var full = tw(tag, 11, true) + 5 + tw(w, 11, true), l = a === 'm' ? X - full / 2 : a === 'r' ? X - full : X; T(l, Y, tag, 'b'); T(l + tw(tag, 11, true) + 5, Y, w, wc(id)); } else { T(X, Y, tag, 'b', a); T(X, Y + 13, w, wc(id), a); }
  }
  function roomy(a) { var m = 0; for (var i = 1; i < a.length; i++) m = Math.max(m, a[i] - a[i - 1]); return m; }
  function av(id) { return v.reads[id] && v.reads[id].note ? 'avg ' : ''; }       // the meters show a mean of 10 minutes
  function room(a) { var b = 0; for (var i = 1; i < a.length; i++) if (a[i] - a[i - 1] > a[b + 1] - a[b]) b = i - 1; return (a[b] + a[b + 1]) / 2; }                 // the middle of the largest zone, so that no level line runs through a text
  // ── instruments ──
  // the reading in its box. The word for its quality stands under the number, with how = 1 behind it, with how = {at: 'l' | 'r', up, word} beside the circle
  function read(X, Y, s, state, how) {
    var q = parted(s || '—'), at1 = how && how.at, side = at1 && (q[1] === '(stale)' || how.word !== undefined), under = !real && !how, main = under || side ? q[0] : s || '—', w = Math.max(38, Math.ceil(Math.max(tw(main, 11, true), under ? tw(q[1], 11, true) : 0)) + 9), h = under && q[1] ? 29 : 16;
    state = hot(q[0]) || state; var c = state === 'alarm' || state === 'warn' ? '-' + state : '', word = side ? (how.word !== undefined ? how.word : q[1]) : '', bad = q[1] === 'bad' || /bad$/.test(word), old = q[1] === '(stale)' || /stale/.test(word), k = c || (bad ? '-alarm' : old ? '-warn' : '');
    p(Li, 'rb' + (c || (bad ? '-bad' : old ? '-old' : '')), rect(X - w / 2, Y, w, h)); t(Li, 'r' + k, 'm', X, Y + 12, main); box('read', X - w / 2, Y, w, h); if (under) t(Li, 'r' + k, 'm', X, Y + 24.5, q[1]);
    if (at1 && !real) T(X + (at1 === 'l' ? -R0 - 2 : R0 + 3) - (how.dx || 0), Y - R0 - 1 + (how.up ? -5 : 4), at1 === 'l' ? word.replace(/[()]/g, '') : word, bad ? 'va' : old ? 'vw' : 'v', at1 === 'l' ? 'r' : 'l'); return w;
  }
  function circle(X, Y, a, b, panel, tag) {
    var s = tag ? st(tag) : 'ok', tr = tag ? v.trips[tag] : null, c = s === 'ok' ? (tr && (tr.cause || tr.latched) ? 'bu-cause' : 'bu') : 'bu-' + s, w = s === 'alarm' ? 'c-alarm' : 'c'; p(Li, c, ring(X, Y, R0)); if (few || panel) p(Li, s === 'alarm' ? 'bl-alarm' : 'bl', poly([[X - R0, Y], [X + R0, Y]]), !!panel);
    t(Li, b ? w : s === 'alarm' ? w : 'c3', 'm', X, b ? Y - 3 : Y + 4, a); t(Li, w, 'm', X, Y + 11.5, b || ''); box(tag || a, X - R0, Y - R0, 2 * R0, 2 * R0); if (here) insts.push({ id: here, tag: tag || '', x: X - R0, y: Y - R0, w: 2 * R0, h: 2 * R0 + 17 });
  }
  // with fewer texts one circle stands for a group of switches: the one in alarm, else in warning, else the one that shut something, else the trip switch; among equals the one that shuts, high-high first
  function chosen(tags) {
    if (!few || tags.length < 2) return tags; var rk = { ok: 0, event: 1, hyd: 1, warn: 2, alarm: 3 }, shut = function (g) { var q = v.trips[g]; return q && q.does === 'trip' ? q.cause || q.latched ? 2 : 1 : 0; };
    return [tags.slice().sort(function (a, b) { var p = Math.max(1, rk[st(a)]), q = Math.max(1, rk[st(b)]); return q - p || shut(b) - shut(a) || rk[st(b)] - rk[st(a)] || (/HH/.test(b) ? 1 : 0) - (/HH/.test(a) ? 1 : 0); })[0]];
  }
  function inst(tags, X, Y, text, state, dx, how) {                            // touching circles with one reading under them; with fewer texts one circle for all: it names the switch that is in alarm
    tags = chosen(tags);
    var worst = 'ok'; tags.forEach(function (g, i) { var m = /^([A-Z]+)(?:-(\w+))?$/.exec(g); circle(X + (i - (tags.length - 1) / 2) * 2 * R0, Y, m[1], m[2], /^[PL]A/.test(m[1]), m[2] ? g : null); var s = m[2] ? st(g) : 'ok'; if (s === 'alarm' || (s === 'warn' && worst === 'ok')) worst = s; });
    var bw = text === null ? 0 : read(X + (dx || 0), Y + R0 + 1, text, state || worst, how); mark(text === null ? X - 24.5 : how === 'r' ? X + (dx || 0) + bw / 2 + 10 : X + (dx || 0) - bw / 2 - 10, text === null ? Y + 15.5 : Y + R0 + 9, worst, Li);
  }
  // the diamond with the numbers of its interlocks. tags = the circles it stands at: it is drawn only while one of them, as shown, is a cause
  function lock(ids, X, Y, tags) {
    var who = tags ? chosen(tags) : null, n = v.interlocks.filter(function (q) { return [].concat(ids).indexOf(q.id) >= 0 && (!who || q.causes.some(function (c) { return who.indexOf(c) >= 0; })); }).map(function (q) { return q.no; });
    var w = n.length > 1 ? 17.6 : 13.2; p(Li, 'medw', at(n.length > 1 ? S.dia2 : S.dia, X, Y, K), n.length > 0); t(Li, 'k', 'm', X, Y + 4, n.join()); if (n.length) box('lock', X - w, Y - 13, 2 * w, 26); return n.length > 0;
  }
  function causes(tag) { return v.interlocks.filter(function (q) { return q.causes.indexOf(tag) >= 0; }).map(function (q) { return q.id; }); }
  // ── WH-101 and SDV-101 ──
  var tr = my - 56, foot = my + 100, wst = wcls(v.items.wellhead); of('wellhead');
  head('wellhead', x.wh - 40, y.head, few && v.items.wellhead.words[0] ? [['cushion' + (v.reads['wh.cushion'] ? ', ' + rd('wh.cushion') + ' left' : ''), wst], ['']] : [[rd('wh.t')], [v.items.wellhead.words[0] ? v.items.wellhead.words[0] + (v.reads['wh.cushion'] ? ', ' + rd('wh.cushion') + ' left' : '') : '', wst]]);
  if (!real) {                                                             // only the Modbus data have these three
    var lv0 = v.src === 'live', an = lv0 && v.reads['wh.ann'].q !== 'none', bh = lv0 && (v.reads['wh.bhp'].q !== 'none' || v.reads['wh.bht'].q !== 'none'); p(Lg, 'tap', poly([[x.wh, foot - 6], [x.wh + 11, foot - 6]]), an); T(x.wh + 13, foot - 2, an ? 'Annulus' : ''); T(x.wh + 56, foot - 2, an ? rd('wh.ann') : '', 'v');
    T(x.wh - 40, foot + 26, bh ? 'Bottom hole' : ''); T(x.wh - 40, foot + 39, bh ? rd('wh.bhp') : '', 'v'); T(x.wh - 40, foot + 52, bh ? rd('wh.bht') : '', 'v');
  }
  p(Ly, v.lines.wh_esd.st === 'flow' ? 'flow' : v.lines.wh_esd.st === 'unknown' ? 'unk' : 'still', poly([[x.wh, foot], [x.wh, my]])); p(Ly, 'thin', poly([[x.wh, my], [x.wh, tr]]) + poly([[x.wh, my], [x.wh - 45, my]])); p(Ly, 'thick', poly([[x.wh - 14, foot], [x.wh + 14, foot]]) + poly([[x.wh - 14, tr], [x.wh + 14, tr]]) + poly([[x.wh - 45, my - 8], [x.wh - 45, my + 8]]));
  p(Ly, 'thin', 'M' + (x.wh - 20) + ' ' + r1(foot + 6) + 'H' + (x.wh + 20) + [-16, -7, 2, 11].map(function (d) { return poly([[x.wh + d, foot + 11], [x.wh + d + 5, foot + 6]]); }).join(''));
  gate('lmv', x.wh, foot - 24, 'v'); gate('umv', x.wh, foot - 59, 'v'); gate('swab', x.wh, my - 32, 'v'); gate('killwing', x.wh - 26, my, 'h'); gate('wing', x.wing, my, 'h'); p(Ly, 'medw', at(S.blk, x.wh, my, K));
  T(x.wh + 12, foot - 20, 'Master valves'); if (!few) T(x.wh + 12, my - 28, 'Swab'); T(x.wh - 27, my + 20, 'Kill', 'n', 'm'); T(x.wing, my - 12, 'Wing', 'n', 'm');
  tap([[x.wh, tr], [x.wh, y.bub]]); inst(['PI'], x.wh, y.bub, rd('wh.p'), null, few && parted(rd('wh.p'))[1] ? -8 : 0); num('wh_esd', x.no1, my, undefined, 'b'); num('esd_choke', x.no2, my, undefined, 'a'); box('wellhead', x.wh - 46, tr, 60, foot - tr); pick('wellhead', x.wh - 46, y.bub - 22, 92, foot - y.bub + 34);
  of('esd'); head('esd', x.sdv - (few ? 62 : 48), y.head, real ? [] : [['']]); valve('sdv101', x.sdv, my, 'h', 'u'); T(x.sdv, my + 21, 'SDV-101', 'b', 'm'); T(x.sdv, my + 34, word('sdv101').split(',')[0], wc('sdv101'), 'm'); T(x.sdv, my + 47, (word('sdv101').split(', ')[1] || '').replace('tripped by', 'by'), wc('sdv101'), 'm');
  T(x.sdv - 12, my - 21, 'FC', 'n', 'r'); var yl = my - (few ? 61 : 72), hs = x.sdv - (few ? 44 : 47); if (lock('esd', x.sdv, yl)) { elec([[x.sdv, yl + 13], [x.sdv, my - 41]]); elec([[hs + R0, yl], [x.sdv - 13, yl]]); } else { elec([]); elec([]); }
  circle(hs, yl, 'HS', '', false, null); var ea = Rg.actions(v, 'esd')[0]; if (ea) acts.push({ id: 'esd', name: v.valves.sdv101.act ? '' : 'sdv101', act: ea.act, tag: 'HS', x: hs - R0, y: yl - R0, w: 2 * R0, h: 2 * R0 }); T(hs, yl + 32, few ? 'ESD' : 'ESD station', 'n', 'm'); pick('esd', x.sdv - 24, my - 42, 48, 84);
  var nxt = isIn(v, 'desander') ? x.ds0 : x.ckb; arrow('esd_choke', ((few ? x.sdv + 12 : x.no2 + 11) + nxt) / 2, my, 'r');       // the well stream shows its way twice: behind SDV-101 and before V-101
  // ── DS-101 ──
  if (isIn(v, 'desander')) {
    of('desander'); var dm = A.dsm, dt = A.dst, db = A.dsb, yy = (dt + db) / 2, lv = v.levels.ds101; var dw = v.items.desander.words.join(', '), dc = wcls(v.items.desander); head('desander', x.ds0 + 4, y.head, few && dw ? [[dw, dc], ['']] : [['Drop ' + rd('ds.dp')], [dw, dc]]);
    var sf = lv && lv.liquid !== null ? lv.liquid : 0; p(Lt, 'sand', rect(dm - 9, db - 22 * sf, 18, 22 * sf), sf > 0);
    p(Ly, 'med', 'M' + (dm - 14) + ' ' + dt + 'H' + (dm + 14) + 'V' + (yy - 6) + 'L' + (dm + 5) + ' ' + (db - 26) + 'H' + (dm - 5) + 'L' + (dm - 14) + ' ' + (yy - 6) + 'Z'); p(Ly, 'med', 'M' + (dm - 5) + ' ' + (db - 26) + 'H' + (dm + 9) + 'V' + db + 'H' + (dm - 9) + 'V' + (db - 26) + 'Z');
    valve('ds_g1', x.ds0, my + 28, 'v'); valve('ds_g2', (dm + x.ds1) / 2 + 6, my + 16, 'h'); valve('hv104', dm, my, 'h'); var xd = dm + (few ? 26 : 34); T(few ? dm + 20 : dm + 28, my - 11, 'HV-104 ' + word('hv104'), 'n', 'r'); valve('xv103', dm, db + 18, 'v', 'l'); T(dm + 13, db + 16, 'XV-103', 'b'); T(dm + 13, db + 29, word('xv103'), wc('xv103')); T(dm, db + 52, 'sand skip', 'n', 'm');
    if (lock('esd', x.ds0 - 22, y.bub, ['PSHH-103'])) elec([[x.ds0 - 9, y.bub], [x.ds0 - 4, y.bub]]); else elec([]); inst(['PSHH-103'], x.ds0 + 16, y.bub, rd('ds.pin')); tap([[x.ds0 + 16, y.bub + 37], [x.ds0 + 16, my]]); inst(['PDAH-103', 'PDAL-103'], xd, y.bub, rd('ds.dp')); tap([[xd, y.bub + 37], [xd, my + 16]]); T(dm + 20, db - 8, 'sand ' + rd('lvl.ds101'), st('LAHH-103') === 'alarm' ? 'va' : st('LAH-103') === 'warn' ? 'vw' : 'v'); box('desander', dm - 14, dt, 28, db - dt); pick('desander', x.ds0, dt, x.ds1 - x.ds0, db - dt + 40);
  }
  // ── CK-101 ──
  of('choke');
  var wd = v.items.choke.words, reg = wd.filter(function (w) { return /CRITICAL|NO FLOW/.test(w); })[0] || '', ltd = wd.indexOf('LIMITED') >= 0, ru = A.ckU, rdn = A.ckD, cm = (x.cki + x.cko) / 2;
  head('choke', x.ckb + 3, y.head, [[reg ? (reg.charAt(0) + reg.slice(1).toLowerCase() + (/NO/.test(reg) ? '' : ' flow') + (v.reads['ck.dp'].v !== null && !/NO/.test(reg) ? ', drop ' + rd('ck.dp') : '')) : ''], [ltd ? 'LIMITED to ' + rd('ck.max') : few ? '' : why('choke'), ltd ? 'va' : whyc('choke')]].slice(few && ltd ? 1 : 0).concat(few && ltd ? [['']] : []));
  p(Ly, 'box', rect(x.ckb, ru - 24, x.ckb1 - x.ckb, rdn - ru + 58)); box('choke', x.cki, ru, x.cko - x.cki, 2);
  [['ck_g1', x.cki + 28, ru], ['ck_g2', x.cko - 28, ru], ['ck_g3', x.cki + 28, rdn], ['ck_g4', x.cko - 28, rdn]].forEach(function (g) { gate(g[0], g[1], g[2], 'h'); });
  valve('ck_adj', cm, ru, 'h', null, function () { p(Ly, 'med', at(S.adj, cm, ru, K)); p(Ly, 'solid', at(S.adjA, cm, ru, K)); }); valve('ck_pos', cm, rdn, 'h', null, function () { p(Ly, 'thick', at(S.pos, cm, rdn, K)); });
  var a0 = v.valves.ck_adj.st, a1 = v.valves.ck_pos.st, legs = function (q) { return q === 'open' ? ', in service' : q === 'shut' ? ', shut in' : ''; };
  if (real) { T(cm, ru + 24, rd('ck.adj'), 'v', 'm'); T(cm, ru + 37, 'Adjustable' + legs(a0), 'n', 'm'); T(cm, rdn - 13, rd('ck.pos'), 'v', 'm'); T(cm, rdn + 24, 'Positive' + legs(a1), 'n', 'm'); }
  else { T(cm, ru + 24, 'Adjustable', 'n', 'm'); T(cm, ru + 41, 'Bean ' + rd('ck.bean').replace(/^—$/, '— '), 'v', 'm'); T(cm, ru + 54, v.src === 'live' ? 'leg not known' : '', 'g', 'm'); T(cm, rdn + 24, 'Positive', 'n', 'm'); }       // no variable tells which leg is in service
  tap([[x.cki, ru], [x.cki, y.bub]]); inst(['PI'], x.cki, y.bub, rd('ck.pin')); tap([[x.cko, ru], [x.cko, y.bub]]); inst(['PI'], x.cko, y.bub, rd('ck.pout')); num('choke_heater', x.no3, my, undefined, undefined, undefined, few ? 0 : 7); pick('choke', x.ckb, ru - 24, x.ckb1 - x.ckb, rdn - ru + 58);
  // ── CK-102 ──
  function choke2(X, Y) {
    valve('ck102', X, Y, 'h', null, function () { p(Ly, 'med', at(S.adj, X, Y, K)); p(Ly, 'solid', at(S.adjA, X, Y, K)); });
    var it = v.items.heaterChoke, w = it.words.join(', ').toLowerCase().replace(/bypassed/, 'BYPASSED').replace(/limited/, 'LIMITED'), pout = v.reads['ck2.pout'] ? 'out ' + rd('ck2.pout') : '', cl = wcls(it), Q = Y + 21;
    if (mid2(v)) {                                                         // between the coil passes: its texts beside the heater
      var XX = x.h1 + 8, yy = my - 74; T(XX, yy, 'CK-102', 'b'); T(XX + 45, yy, rd('ck2.bean')); mark(XX + 45 + tw(rd('ck2.bean'), 11, true) + 11, yy - 4, it.status); T(XX, yy + 13, few ? 'between coil passes' : 'between the coil passes', 'n'); T(XX, yy + 26, w + (w && pout && !few ? ', ' : ''), cl); T(few ? XX : XX + (w ? tw(w + ', ', 11, true) : 0), few && w ? yy + 39 : yy + 26, pout, 'v');
      pick('heaterChoke', X - 24, Y - 20, 48, 30); return;
    }
    T(X, Q, 'CK-102', 'b', 'm'); T(X, Q + 12.5, rd('ck2.bean'), 'v', 'm'); T(X, Q + 25, w, cl, 'm'); T(X, Q + 37.5, pout, 'v', 'm'); mark(X + 30, Q - 4, it.status); pick('heaterChoke', X - 24, Y - 18, 48, 70);
  }
  // ── H-101 ──
  of('heater'); var h0 = x.h0, h1 = x.h1, ht = my - 28, mc = isIn(v, 'heaterChoke') && mid2(v), sku = mc ? 38 : 47, hb = Math.max(my + 63, my + 63 + (y.vb - y.vt - 112) * 0.3), hm = h0 + (h1 - h0) * 0.55, by = A.byp;
  T((x.tee3 + x.tee4) / 2, by + 20, 'Heater bypass', 'n', 'm'); gate('htr_byp', (x.tee3 + x.tee4) / 2, by, 'h');
  if (isIn(v, 'heater')) {
    head('heater', h0 - 20, y.head, [[rd('htr.duty') === '' ? (v.items.heater.words[0] || '') : rd('htr.duty')], [v.reads['htr.sp'] && v.reads['htr.sp'].v !== null && !few ? 'Outlet set at ' + rd('htr.sp') : '', 'n']]); var sh = 'M' + r1(h0 + 11) + ' ' + r1(ht) + 'H' + r1(h1 - 11) + 'Q' + r1(h1) + ' ' + r1(ht + 11) + ' ' + r1(h1) + ' ' + r1((ht + hb) / 2) + 'T' + r1(h1 - 11) + ' ' + r1(hb) + 'H' + r1(h0 + 11) + 'Q' + r1(h0) + ' ' + r1(hb - 11) + ' ' + r1(h0) + ' ' + r1((ht + hb) / 2) + 'T' + r1(h0 + 11) + ' ' + r1(ht) + 'Z';
    p(Lt, 'bath', 'M' + r1(h0 + 3) + ' ' + r1(my - 11) + 'H' + r1(h1 - 3) + 'Q' + r1(h1) + ' ' + r1(my) + ' ' + r1(h1) + ' ' + r1((ht + hb) / 2) + 'T' + r1(h1 - 11) + ' ' + r1(hb) + 'H' + r1(h0 + 11) + 'Q' + r1(h0) + ' ' + r1(hb - 11) + ' ' + r1(h0) + ' ' + r1((ht + hb) / 2) + 'T' + r1(h0 + 3) + ' ' + r1(my - 11) + 'Z');
    p(Ly, 'thin', poly([[h0 + 3, my - 11], [h1 - 3, my - 11]])); p(Ly, 'vline', sh);
    var fy = hb - 14, fx = h1 - 28, sk = h0 + 21; p(Ly, 'med', 'M' + r1(h0 - 11) + ' ' + r1(fy) + 'H' + r1(fx) + 'Q' + r1(fx + 9) + ' ' + r1(fy) + ' ' + r1(fx + 9) + ' ' + r1(fy - 8) + 'T' + r1(fx) + ' ' + r1(fy - 16) + 'H' + r1(sk + 11)); p(Ly, 'medw', rect(sk, ht - sku, 11, fy - 12 - ht + sku)); p(Ly, 'med', poly([[sk - 3, ht - sku], [sk + 14, ht - sku]]));
    var stc = v.lines.heater_in ? v.lines.heater_in.st : 'still', co = [[h0, my], [h0 + 20, my]], n = 6, c0 = h0 + 31, c1 = h1 - 24, ca = h0 + (few ? 46 : 54), cb = h1 - (few ? 26 : 38), yk = ht - 22, i;
    if (mc) co = co.concat([[c0, my - 9], [(c0 + ca) / 2, my + 9], [ca, my - 2], [ca, yk], [cb, yk], [cb, my - 2], [cb + (h1 - 10 - cb) * 0.4, my + 9], [cb + (h1 - 10 - cb) * 0.75, my - 9]]); else for (i = 0; i <= n; i++) co.push([c0 + (c1 - c0) * i / n, my + (i % 2 ? 9 : -9)]); co.push([mc ? h1 - 8 : h1 - 16, my], [h1, my]);
    p(Ly, 'white', rect(sk - 1.5, my - 8, 14, 15)); p(Ly, stc === 'flow' ? 'flow' : stc === 'unknown' ? 'unk' : 'still', poly(co));
    var fire = v.reads['htr.fire'], burn = !!fire && fire.v > 0; p(Ly, 'medw', rect(h0 - 20, fy - 5, 9, 10)); p(Ly, burn ? 'solid' : 'medw', 'M' + r1(h0 - 11) + ' ' + r1(fy - 4) + 'L' + r1(h0 + 3) + ' ' + r1(fy) + 'L' + r1(h0 - 11) + ' ' + r1(fy + 4) + 'Z'); T(h0 - 1, fy + 19, 'Burner', 'n', 'r'); T(h0 - 1, fy + 32, real && fire && fire.v !== null ? rd('htr.fire') : '', 'v', 'r'); T(h0 + 15, fy + 24, '', 'v');
    if (mc) hm = h1 - 12; if (!few) { tap([[hm, my - (mc ? 6 : 1)], [hm, y.bub]]); circle(hm, y.bub, 'TI', '', false, null); T(hm + 23, y.bub - 2, 'Bath,'); T(hm + 23, y.bub + 11, 'local dial'); }
    gate('htr_in', x.hin, my, 'h'); gate('htr_out', x.hout, my, 'h'); noz(x.hn0, my); noz(x.hn1, my); T(x.hin - 15.5, my + 25, some('htr.tin'), 'v'); var ho = parted(some('htr.t')); if (few) stack(x.hout - 21, my + 20, some('htr.t'), 'l'); else T(A.sep ? x.no4 + 2 : x.vn - 5, my + 24, ho[0], ho[2] || 'v', A.sep ? 'm' : 'r'); if (!few) T(A.sep ? x.v0 - 21 : x.vn - 5, my + 37, ho[1] || some('htr.p'), ho[2] || 'v', 'r');
    if (isIn(v, 'heaterChoke')) { of('heaterChoke'); var xp = mc ? ca : x.ck2 - (few ? 14 : 22), yp = y.bub; if (mc) { noz(ca, ht - 4, 1); noz(cb, ht - 4, 1); choke2((ca + cb) / 2, yk); tap([[xp, yp], [xp, yk]]); } else { choke2(x.ck2, my); tap([[xp, y.bub], [xp, my]]); } inst(['PAH-102'], xp, yp, v.reads['ck2.pin'] ? rd('ck2.pin') : '—', null, 0, 'r'); T(xp - 12, yp - 25, lim('PAH-102') ? 'H ' + lim('PAH-102') : '', 'n'); } box('heater', h0, ht, h1 - h0, hb - ht); pick('heater', h0, ht, h1 - h0, hb - ht);
  } else ghost('heater', h0 - 6, ht, h1 - h0 + 12, hb - ht);
  T((x.cko + x.tee4) / 2, by + 48, v.src === 'none' ? 'No data yet' : '', 'h', 'm'); of('separator'); num('heater_sep', x.no4, my); arrow(v.lines.heater_sep ? 'heater_sep' : 'sep_bypass', ((few ? x.tee4 + 4 : x.no4 + 11) + x.vn - 3) / 2, my, 'r'); separator(); of('flare'); flare(); of('lp'); lp();
  if (A.k1) { of('surge'); tankBlock('201', 'surge', A.k1); } if (A.k2) { of('surge2'); tankBlock('202', 'surge2', A.k2); }
  gauge(); return { layers: out, boxes: boxes, picks: picks };

  // ── the two smaller steps ──
  function round(xa, ya, xb, yb, r) { return 'M' + r1(xa + r) + ' ' + r1(ya) + 'H' + r1(xb - r) + 'Q' + r1(xb) + ' ' + r1(ya) + ' ' + r1(xb) + ' ' + r1(ya + r) + 'V' + r1(yb - r) + 'Q' + r1(xb) + ' ' + r1(yb) + ' ' + r1(xb - r) + ' ' + r1(yb) + 'H' + r1(xa + r) + 'Q' + r1(xa) + ' ' + r1(yb) + ' ' + r1(xa) + ' ' + r1(yb - r) + 'V' + r1(ya + r) + 'Q' + r1(xa) + ' ' + r1(ya) + ' ' + r1(xa + r) + ' ' + r1(ya) + 'Z'; }
  function pot(xa, xb, ya, yb, f, c1) { var Y0 = yb - (yb - ya) * (f || 0), e = Math.min(6, Math.max(0, yb - Y0)); p(Lt, c1, poly([[xa, Y0], [xb, Y0], [xb, yb - e], [xb - e, yb], [xa + e, yb], [xa, yb - e]]) + 'Z', f > 0.01); p(Ly, 'thin', poly([[xa, Y0], [xb, Y0]]), f > 0.01); }
  function halves(id, a, m, b, ya, yb, mid) {                              // the two sides of a surge tank with their numbers
    ['a', 'b'].forEach(function (s, j) { var l = v.levels['t' + id + s]; if (!l) return; var xa = j ? m : a, xb = j || !v.levels['t' + id + 'b'] ? b : m, w = mid && l.filling ? 'filling' : mid && l.emptying ? 'emptying' : ''; pot(xa, xb, ya, yb, l.liquid, 'oil'); pot(xa, xb, ya, yb, l.water, 'water');
      var zs = [ya + 4, yb - (yb - ya) * (l.liquid || 0), yb - (yb - ya) * Math.min(l.water || 0, l.liquid || 0), yb], cy = room(zs), lq = parted(rd('lvl.t' + id + s)); if (roomy(zs) < 46) w = ''; if (lq[1] || w) cy -= 8; T((xa + xb) / 2, cy - 3, (mid ? 'T-' + id : '') + s.toUpperCase(), 'bn', 'm'); T((xa + xb) / 2, cy + 10, lq[0], lq[2] || 'vn', 'm'); T((xa + xb) / 2, cy + 23, (xb - xa < 44 ? lq[1].replace('waiting', 'wait') : lq[1]) || w, lq[1] ? lq[2] : 'nn', 'm'); });
    p(Ly, 'vline', round(a, ya, b, yb, 10) + poly([[m, ya + 8], [m, yb]]));
  }
  // the share of the speed limit of a run that is over its mark, or the sign that hydrates can form in it
  function over(id, X0, Y0, a) { var z = v.runs[id]; if (!z) return; var on = (z.status === 'alarm' || z.status === 'warn') && z.pct !== null, s = on ? fmt(z.pct, 'percent') : '', w = tw(s, 11, true) + 16, l = a === 'm' ? X0 - w / 2 : a === 'r' ? X0 - w : X0; l = held(l, w); mark(l + 7, Y0 - 4, on ? z.status : z.hyd ? 'hyd' : 'ok'); T(l + 16, Y0, s, z.status === 'alarm' ? 'va' : 'vw'); }
  // on a phone nothing stands across the edge of a page: a thing of width w at l moves to the side where its middle is
  function held(l, w) { if (!A.page) return l; var U = A.w / A.page.n, i = clamp(Math.floor((l + w / 2) / U), 0, A.page.n - 1); return clamp(l, i * U + 3, (i + 1) * U - 3 - w); }
  function point(id, X, Y, q) { arrow(id, held(X - 7, 14) + 7, Y, q); }
  function overview() {
    var W = A.w, H = A.h, slim = !!A.slim, pg = A.page, U = pg ? W / pg.n : W, n = tiny(v, slim), up = n.up, Hb = H - (pg ? LIFT : 0), E = Math.max(0, Hb - n.h), ids = Object.keys(SMALL).filter(function (id) { return shown(v, id); }), X = {}, gp = {}, R = A.route = {};
    (pg ? pg.top : [ids]).forEach(function (l, i) {                        // one row over the whole sheet, or one on every page
      var room1 = pg && l[0] === 'separator' ? ROOM : 0, sum = 16 + room1, more = slim && l[0] === 'wellhead' ? Math.max(0, tw(rd('wh.p'), 11, true) + 7 - tinyWide(v, 'wellhead', true)) : 0, q = i * U + 8 + room1; l.forEach(function (id) { sum += tinyWide(v, id, slim); }); if (pg) sum += tail(l, slim);
      var gm = Math.min(more, U - sum), g = (U - sum - gm) / l.length; l.forEach(function (id) { X[id] = q + g * 0.3; gp[id] = g; q += tinyWide(v, id, slim) + g + (id === 'wellhead' ? gm : 0); }); if (more > gm && X.esd) X.esd += more - gm; });      // a long pressure moves what follows
    var c = 106 + up + E * 0.16, hdr = c + 78 + E * 0.12, lpy = hdr + (A.lanes ? 22 : 16) + E * 0.05, b1 = lpy - 8, b2 = hdr + 6, xvy = A.lanes ? hdr + 20 : (lpy + hdr) / 2, tt = lpy + (A.lanes ? 13 : 14) + E * 0.05, tb = Hb - 60 - E * 0.1, xf = Hb - 26, wx = X.wellhead + 26, ex = X.esd + 22, kx = X.choke + 22, h0 = X.heater + (slim ? 4 : 6), h1 = h0 + (slim ? 44 : 62) + gp.heater * 0.2, s0 = X.separator + (slim ? 8 : 12), s1 = s0 + (slim ? 108 : 122) + gp.separator * 0.5, we = s0 + (s1 - s0) * 0.68, vt = c - 24 - E * 0.04, vb = c + 38 + E * 0.05, fx = X.flare + (slim ? 35 : 40), lx = fx + (slim ? 26 : 28), gy = vt - 13, wo = we - 14, oo = we + 20, dx = X.desander + 26, k2 = X.heaterChoke + 22, by = c + 40;
    var two = shown(v, 'surge2'), TB = slim ? 134 : 150, TL = slim ? 56 : 62, TW = slim ? 74 : 84, L = v.lines, ta = {}, gl = 0, gx = 0; (pg ? pg.low : [two ? ['surge2', 'surge', 'gauge'] : ['surge', 'gauge']]).forEach(function (l, i) {
      var sum = 16; l.forEach(function (id) { sum += lowWide(id, slim); }); if (pg) sum += tail(l, slim); var g1 = Math.max(0, U - sum) / (l.length + 1), q = i * U + 8 + g1 * 0.4; l.forEach(function (id) { if (id === 'gauge') gx = q + (slim ? 24 : 28); else { ta[id] = q; gl = g1; } q += lowWide(id, slim) + g1; }); });
    var gx1 = gx + (slim ? 104 : 116) + gl * 0.2, px = gx1 + (slim ? 30 : 34);
    function set(id, pts) { if (L[id]) R[id] = pts; } function lab(id, x0, l2, l3, c2, c3) { var it = v.items[id], o = it.draw === 'out', sd = o ? '' : said(id), dy = up && id !== 'desander' && id !== 'heaterChoke' ? up : 0; of(id); heads[id] = { x: x0, y: 8 + dy, w: tinyWide(v, id, slim) - 4, h: 55 }; var up1 = real && id === 'separator', to = o && it.to ? (it.to === 'gravity' ? 'by gravity' : 'to ' + it.to.split(' /')[0]) : ''; T(up1 ? x0 + tw(it.tag, 13.2, true) + 20 : x0, (up1 ? 20 : 60) + dy, sd === (l3 || '').replace(/^by /, '') ? '' : tsaid(id, sd), wsaid(id, sd)); T(x0, 20 + dy, it.tag, hc(it, o)); mark(x0 + tw(it.tag, 13.2, true) + 10, 15 + dy, it.status); o = o ? 'out' : v.src === 'live' && !it.linked ? 'not linked' : ''; trio(x0, 34 + dy, o || l2, o === 'out' ? (tw(to, 11) < tinyWide(v, id, slim) - 4 ? to : '') : l3, o ? 'g' : c2, o === 'out' ? 'g' : c3); }
    // lines
    var ds = isIn(v, 'desander'), hin = shown(v, 'heaterChoke') && !mid2(v) ? X.heaterChoke : X.heater, hj = h1 + 12, sp = isIn(v, 'separator'); set('wh_esd', [[wx, c], [ex, c]]); set('esd_choke', [[ex, c], [ds ? dx - 20 : ex + 14, c]]); set('ds_run', [[ds ? dx - 20 : ex + 14, c], [ds ? dx + 20 : kx, c]]); if (ds) { set('ck_adj', [[dx + 20, c], [kx, c]]); set('ck_pos', [[dx + 20, c], [kx, c]]); } set('ds_in', [[dx - 20, c], [dx - 20, c + 26], [dx - 8, c + 26]]); set('ds_out', [[dx, c + 18], [dx, c + 11], [dx + 20, c + 11], [dx + 20, c]]);
    set('choke_heater', [[kx, c], [hin - 6, c]]); set('heater_in', [[hin - 6, c], [h0, c]]); set('heater_out', [[h1, c], [hj, c]]); set('heater_bypass', [[hin - 6, c], [hin - 6, by], [hj, by], [hj, c]]); set('heater_sep', [[hj, c], [s0, c]]);
    var ff = isIn(v, 'flare'); set('sep_flare', [[s1 - 14, vt], [s1 - 14, gy], ff ? [fx - 16, gy] : [fx + 10, gy]].concat(ff ? [[fx - 16, c + 44], [fx - 5, c + 44]] : [])); set('sep_water', [[wo, vb], [wo, hdr]]); set('sep_oil', [[oo, vb], [oo, hdr], [wo, hdr]]); var hx = sp ? wo : hj + 10;
    if (L.sep_bypass) { var to = L.sep_bypass.to; set('sep_bypass', to === 'j_header' ? [[hj, c], [hx, c], [hx, hdr]] : to === 'line' ? [[hj, c], [hx, c], [hx, vb + 14], [fx - 60, vb + 14]] : [[hj, c], [hx, c], [hx, vb + 14], [fx - 16, vb + 14], [fx - 16, c + 44], [fx - 5, c + 44]]); }
    var lpj = lx; ['surge', 'surge2'].forEach(function (id) { var x0 = ta[id]; if (x0 === undefined || !isIn(v, id)) return; var s2 = id === 'surge2', n1 = s2 ? '202' : '201', a = x0 + TL, b = a + TW, m = a + TW / 2, xl = id === 'surge2' && isIn(v, 'surge') ? xf + 13 : xf; set('hdr_t' + n1, [[hx, hdr], [m + 10, hdr]]); set('in_' + n1 + 'b', [[m + 10, hdr], [m + 10, tt]]); set('in_' + n1 + 'a', [[m + 10, hdr], [a + 12, hdr], [a + 12, tt]]); if (sp) { var bq = s2 && A.lanes ? [s1 + 17, b2] : [s1 + 9, b1]; set(s2 ? 'blanket2' : 'blanket', [[s1, vt + 12], [bq[0], vt + 12], [bq[0], bq[1]], [m + 22, bq[1]], [m + 22, tt]]); }
      if (L.lp_flare) { var j1 = ta.surge + TB + 30; set(s2 ? 'surge2_vent' : 'surge_vent', s2 && A.lanes ? [[b - 8, tt], [b - 8, hdr - 10], [j1, hdr - 10], [j1, lpy]] : [[b - 8, tt], [b - 8, lpy], [b + 34, lpy]]); if (!R.lp_flare) set('lp_flare', L.lp_flare.to === 'vent' ? [[b + 34, lpy], [lx, lpy]] : [[b + 34, lpy], [lx, lpy], [lx, c - 34]]); }
      set('out_' + n1 + 'a', [[a + 16, tb], [a + 16, xl], [b - 16, xl]]); set('out_' + n1 + 'b', [[b - 16, tb], [b - 16, xl]]); var xid = s2 ? 'surge2_gauge' : 'surge_gauge'; if (L[xid]) { var end = L[xid].to; set(xid, end === 'j_t301_in' ? [[b - 16, xl], [gx - 14, xl], [gx - 14, tt - 2], [gx + 26, tt - 2]] : [[b - 16, xl], [end === 'pump' ? px - 12 : gx + 40, xl]]); } });
    set('hdr_next', [[hx, hdr], [gx - 14, hdr], [gx - 14, tt - 2], [gx + 26, tt - 2]]); set('in_301a', [[gx + 26, tt - 2], [gx + 26, tt + 26]]); set('in_301b', [[gx + 26, tt - 2], [gx1 - 26, tt - 2], [gx1 - 26, tt + 26]]); var pe = isIn(v, 'pump') ? px - 12 : px; set('drain_301a', [[gx + 26, tb], [gx + 26, xf], [gx1 - 26, xf], [pe, xf]]); set('drain_301b', [[gx1 - 26, tb], [gx1 - 26, xf], [pe, xf]]); set('pump_export', [[px, xf - 12], [px, xf - 26], [px + 40, xf - 26]]);
    lines();
    A.ext = ids.map(function (id) { return { id: id, a: X[id], b: id === 'separator' ? s1 + 20 : X[id] + tinyWide(v, id, slim) - 6 }; }).concat(Object.keys(ta).map(function (id) { return { id: id, a: ta[id], b: ta[id] + TL + TW }; }), [{ id: 'gauge', a: gx, b: gx1 + 8 + 56 }, { id: 'pump', a: px - 14, b: px + 18 + 58 }]);
    // the share of the speed limit at every run that is over its mark
    var bt = L.sep_bypass ? L.sep_bypass.to : '', bk = isIn(v, 'surge') ? 'surge' : 'surge2'; over('wh_esd', wx + 11, c + 21, 'l'); over('esd_choke', ex - 4, c + 38, 'l'); over('choke_heater', kx + 1, c - 28, 'l'); over('heater_sep', h1 - (!mid2(v) ? 20 : slim ? 7 : 15), c - 28, 'l'); over('sep_flare', bt ? hx + (bt === 'j_header' ? 8 : 40) : fx - 30, bt ? vb + 28 : c + 72, 'l'); over('lp_flare', lx - (L.lp_flare && L.lp_flare.to === 'vent' ? 30 : 8), lpy - 6, 'r');
    if (L.surge_gauge || L.surge2_gauge) { over('surge_gauge', ta[bk], tt + 67, 'l'); T(ta[bk], tt + 79, v.runs.surge_gauge && /alarm|warn/.test(v.runs.surge_gauge.status) && v.runs.surge_gauge.pct !== null ? 'of limit' : '', v.runs.surge_gauge && v.runs.surge_gauge.status === 'alarm' ? 'va' : 'vw'); }
    // well stream
    lab('wellhead', X.wellhead, rd('wh.p'), v.items.wellhead.words[0] ? 'cushion' : rd('wh.t'), 'v', v.items.wellhead.words[0] ? wcls(v.items.wellhead) : 'v'); p(Ly, 'thin', poly([[wx, c - 26], [wx, c]])); p(Ly, L.wh_esd.st === 'flow' ? 'flow' : L.wh_esd.st === 'unknown' ? 'unk' : 'still', poly([[wx, c], [wx, c + 42]])); p(Ly, 'thick', poly([[wx - 10, c + 42], [wx + 10, c + 42]]) + poly([[wx - 9, c - 26], [wx + 9, c - 26]])); gate('lmv', wx, c + 24, 'v'); gate('wing', wx + 20, c, 'h'); p(Ly, 'medw', at(S.blk, wx, c, K)); pick('wellhead', wx - 22, c - 30, 46, 76);
    var wq = word('sdv101').split(', '); lab('esd', X.esd, wq[0].replace(/^(OPEN|CLOS)ING/, function (z) { return z.charAt(0) + z.slice(1).toLowerCase(); }), (wq[1] || '').replace('tripped by', 'by'), wc('sdv101'), wc('sdv101')); valve('sdv101', ex, c, 'h', 'u'); pick('esd', ex - 22, c - 42, 44, 56);
    if (shown(v, 'desander')) { lab('desander', X.desander, v.items.desander.words[0] ? (v.items.desander.words.some(function (w) { return /^DUMP:/.test(w); }) ? 'dumping' : v.items.desander.words[v.items.desander.words.length - 1].toLowerCase()) : 'drop ' + rd('ds.dp'), 'sand ' + rd('lvl.ds101'), v.items.desander.words[0] ? wcls(v.items.desander) : 'v'); p(Ly, 'medw', poly([[dx - 8, c + 18], [dx + 8, c + 18], [dx + 8, c + 34], [dx + 3, c + 48], [dx - 3, c + 48], [dx - 8, c + 34]]) + 'Z'); valve('hv104', dx, c, 'h'); pick('desander', dx - 22, c + 12, 44, 44); }
    var fixed = v.valves.ck_pos.st === 'open', cw = v.items.choke.words; lab('choke', X.choke, rd('ck.bean'), rd('ck.pout')); p(Ly, 'medw', at(S.bow, kx, c, K)); p(Ly, fixed ? 'thick' : 'med', at(fixed ? S.pos : S.adj, kx, c, K)); p(Ly, 'solid', at(S.adjA, kx, c, K), !fixed); T(kx, c + 22, cw.indexOf('LIMITED') >= 0 ? 'LIMITED' : cw.indexOf('NO FLOW') >= 0 ? 'no flow' : fixed ? 'positive' : '', cw.indexOf('LIMITED') >= 0 ? 'va' : 'n', 'm'); box('choke', kx - 10, c - 7, 20, 14); pick('choke', kx - 22, c - 22, 44, 44);
    if (shown(v, 'heaterChoke')) { lab('heaterChoke', X.heaterChoke, rd('ck2.bean'), v.reads['ck2.pout'] ? rd('ck2.pout') : 'BYPASSED'); if (!mid2(v)) { valve('ck102', k2, c, 'h', null, function () { p(Ly, 'med', at(S.adj, k2, c, K)); p(Ly, 'solid', at(S.adjA, k2, c, K)); }); } var l2 = v.items.heaterChoke.words.indexOf('LIMITED') >= 0; T(mid2(v) ? (h0 + h1) / 2 + 15 : k2, mid2(v) ? c - 31 : c + 22, l2 ? 'LIMITED' : '', 'va', mid2(v) ? 'l' : 'm'); pick('heaterChoke', k2 - 22, c - 22, 44, 44); }
    lab('heater', X.heater, rd('htr.t'), v.items.heater.words[0] || ''); heaterBox(h0, h1, c, 20, 27, isIn(v, 'heaterChoke') && mid2(v)); of('separator'); valve('htr_byp', (h0 + h1) / 2, by, 'h');
    // V-101
    lab('separator', s0 - 4, sp ? rd('sep.p') : 'to ' + v.items.separator.to, sp ? (v.items.separator.words[0] ? v.items.separator.words[0].toLowerCase().replace('lcv', 'LCV') : rd('sep.t')) : '', 'v', own('separator')); if (sp) { var la = v.levels.v101, lb = v.levels.bucket; pot(s0, we, vt, vb, la.liquid, 'oil'); pot(s0, we, vt, vb, la.water, 'water'); pot(we, s1, vt, vb, lb.liquid, 'oil'); p(Ly, 'vline', round(s0, vt, s1, vb, 12)); p(Ly, 'thick', poly([[we, vb - (vb - vt) * (la.weir === null ? 0.55 : la.weir)], [we, vb]])); stack((s0 + we) / 2, vt + 16, rd('lvl.v101'), 'm'); stack((we + s1) / 2, vt + 16, rd('lvl.bucket'), 'm');
      valve('pcv101', (s1 + fx - 16) / 2, gy, 'h'); var fq = parted(rd('FE-101')), fxr = (s1 + fx - 16) / 2 - 12; T(fxr, gy - 8, av('FE-101') + (slim ? rd('FE-101') : fq[0]), fq[2] || 'v', 'r'); if (!real) T(fxr, gy - 21, slim ? '' : fq[1], fq[2] || 'v', 'r'); valve('lcv101', wo, vb + 16, 'v'); valve('lcv102', oo, vb + 16, 'v'); T(wo - 11, vb + 17, 'water ' + av('FT-101') + rd('FT-101'), 'v', 'r'); T(wo - 11, vb + 30, 'oil ' + av('FT-102') + rd('FT-102'), 'v', 'r'); if (R.blanket) valve('pcv202', R.blanket[1][0], c + (A.lanes ? 33 : 14), 'v'); if (R.blanket2) valve('pcv204', R.blanket2[1][0], c + 8, 'v'); if (L.blanket || L.blanket2) arrow(L.blanket ? 'blanket' : 'blanket2', oo, L.blanket ? b1 : A.lanes ? b2 : b1, 'l'); if (L.sep_flare.to !== 'flare') T(fx + 10, gy + 14, 'export', 'n', 'm'); } else { p(Ly, 'ghost', rect(s0 + 14, vt, s1 - s0 - 14, vb - vt)); T((s0 + 14 + s1) / 2, c, 'flow goes to', 'g', 'm'); T((s0 + 14 + s1) / 2, c + 13, v.items.separator.to, 'g', 'm'); if (L.sep_bypass && L.sep_bypass.to === 'line') { T(fx - 56, vb + 18, 'production line'); } } pick('separator', s0, vt, s1 - s0, vb - vt);
    // FS-401
    var top = c - 18, fl = v.flames; lab('flare', X.flare, rd('flr.hp'), v.reads['flr.lp'] ? rd('flr.lp') : ''); T(X.flare, 58.5 + up, real && ff ? 'gas now' : ''); T(fx + 8, top + 7, ff ? 'HP' : '', 'b'); T(lx + 5, c - 24, ff && L.lp_flare && L.lp_flare.to === 'flare_lp' ? 'LP' : '', 'b'); if (ff) { p(Ly, 'medw', rect(fx - 5, top, 10, c + 56 - top)); p(Ly, 'thick', poly([[fx - 9, c + 56], [fx + 9, c + 56]])); p(Ly, 'medw', at(S.flame, fx, top - 2, fl.hpTip === 'flame' ? 0.6 + 0.35 * fl.hp : 0.3), fl.hpTip !== 'none'); p(Ly, 'medw', at(S.flame, lx, c - 35, fl.lpTip === 'flame' ? 0.45 + 0.35 * fl.lp : 0.28), !!L.lp_flare && fl.lpTip !== 'none'); } else p(Ly, 'ghost', rect(fx - 8, top, 16, c + 56 - top)); pick('flare', fx - 14, top - 24, 28, c + 80 - top);
    // tanks
    ['surge', 'surge2'].forEach(function (id) { var x0 = ta[id]; if (x0 === undefined) return; of(id); var it = v.items[id], n1 = id === 'surge2' ? '202' : '201', a = x0 + TL, b = a + TW, m = a + TW / 2, o = it.draw !== 'in'; heads[id] = { x: x0, y: tt, w: TL, h: 58 }; T(x0, tt + 12, it.tag, hc(it, o)); mark(x0 + 48, tt + 7, it.status); T(x0, tt + 52, o ? '' : said(id), wcls(it)); trio(x0, tt + 26, o ? 'out, to' : nl() || rd('t' + n1 + '.p'), o ? it.to.split(' /')[0] : nl() ? '' : rd('t' + n1 + '.t'), o || nl() ? 'g' : 'v', o ? 'g' : 'v'); if (o) { p(Ly, 'ghost', rect(a, tt, TW, tb - tt)); pick(id, a, tt, TW, tb - tt); return; }
      halves(n1, a, m, b, tt, tb); ['a', 'b'].forEach(function (s, j) { valve('xv' + n1 + s, j ? m + 10 : a + 12, xvy, 'v'); });
      var xl = id === 'surge2' && isIn(v, 'surge') ? xf + 13 : xf, lc = id === 'surge2' ? 'lcv202' : 'lcv201', lxv = b + 4 + gl * 0.35; valve(lc, lxv, xl, 'h'); var free = gl > 26; T(free ? lxv : m, xl - (free ? 13 : 9), sgn(lc) + word(lc).split(/ by |,/)[0].toLowerCase().replace(/ \(stale\)/, ''), wc(lc), 'm'); valve(id === 'surge2' ? 'pcv203' : 'pcv201', b + 20, id === 'surge2' && A.lanes ? hdr - 10 : lpy, 'h', null); pick(id, a, tt, TW, tb - tt); });
    of('lp'); if (L.lp_flare) { var lm = Math.max(R.lp_flare[0][0] + 8, gx1 - 14); p(Ly, 'medw', ring(lm, lpy, 5)); T(lm + 9, lpy + 14, nl() || (v.reads['FT-201'].note ? 'avg ' : '') + (v.src === 'live' && v.reads['lp.dp'] && v.reads['lp.dp'].q !== 'none' ? 'diff. ' + rd('lp.dp') : rd('FT-201')), nl() ? 'g' : 'v'); pick('lp', lm - 22, lpy - 14, 110, 28); if (L.lp_flare.to === 'vent') T(lx, lpy - 5, 'vent', 'n', 'r'); }
    of('gauge'); var Q = v.items.gauge, o3 = Q.draw !== 'in', g1 = tt + 26, gm = (gx + gx1) / 2; heads.gauge = { x: gx1 + 8, y: g1, w: 58, h: 56 }; heads.pump = { x: px + 18, y: xf - 16, w: 60, h: 30 }; T(gx1 + 8, g1 + 12, Q.tag, hc(Q, o3)); mark(gx1 + 56, g1 + 7, Q.status); T(gx1 + 8, g1 + 26, o3 ? 'out' : nl() ? nl() : Q.words[0] ? Q.words[0].toLowerCase().replace(/^./, function (z) { return z.toUpperCase(); }) : '', o3 || nl() ? 'g' : 'v'); T(gx1 + 8, g1 + 52, o3 ? '' : said('gauge'), wcls(Q)); T(gx1 + 8, g1 + 39, o3 && Q.to ? (Q.to === 'gravity' ? 'by gravity' : 'to ' + Q.to.split(' /')[0]) : !o3 && Q.words[1] ? Q.words[1].toLowerCase().replace(/^./, function (z) { return z.toUpperCase(); }) : '', o3 ? 'g' : /HIGH/.test(Q.words[1]) ? 'va' : 'v'); if (o3) { p(Ly, 'ghost', rect(gx, g1, gx1 - gx, tb - g1)); } else { [['a', gx, gm], ['b', gm, gx1]].forEach(function (z) { var l = v.levels['t301' + z[0]], h = tb - g1; p(Lt, 'oil', rect(z[1], tb - h * (l.liquid || 0), z[2] - z[1], h * (l.liquid || 0)), l.liquid > 0); p(Lt, 'water', rect(z[1], tb - h * (l.water || 0), z[2] - z[1], h * (l.water || 0)), l.water > 0); p(Ly, 'thin', poly([[z[1], tb - h * (l.liquid || 0)], [z[2], tb - h * (l.liquid || 0)]]), l.liquid > 0); T((z[1] + z[2]) / 2, room([g1, tb - h * (l.liquid || 0), tb]) + 4, z[0].toUpperCase() + ' ' + parted(rd('lvl.t301' + z[0]))[0], l.latched ? 'r-alarm' : parted(rd('lvl.t301' + z[0]))[2] || 'vn', 'm'); if (!real) T((z[1] + z[2]) / 2, room([g1, tb - h * (l.liquid || 0), tb]) + 17, parted(rd('lvl.t301' + z[0]))[1], parted(rd('lvl.t301' + z[0]))[2] || 'vn', 'm'); valve('xv301' + z[0], z[0] === 'a' ? gx + 26 : gx1 - 26, tt + 12, 'v'); gate('drain_' + z[0], z[0] === 'a' ? gx + 26 : gx1 - 26, (tb + xf) / 2, 'v'); }); p(Ly, 'vline', rect(gx, g1, gx1 - gx, tb - g1) + poly([[gm, g1], [gm, tb]])); } pick('gauge', gx, g1, gx1 - gx, tb - g1);
    of('pump'); var P = v.items.pump, on = v.valves.p201 ? v.valves.p201.st : ''; T(px + 18, xf - 4, P.tag, hc(P, P.draw !== 'in')); mark(px + 66, xf - 9, P.status); T(px + 60, xf - 4, /stale/.test(word('p201')) ? 'stale' : '', 'vw'); T(px + 18, xf + 10, P.draw === 'in' ? nl() || word('p201').replace(' (stale)', '') : 'out', P.draw === 'in' && !nl() ? wc('p201') : 'g'); if (P.draw === 'in') { p(Ly, 'medw', ring(px, xf, 12)); p(Ly, on === 'running' ? 'solid' : 'med', poly([[px - 6, xf - 10], [px + 12, xf], [px - 6, xf + 10]]) + 'Z'); p(Ly, 'cross', at(S.cross, px, xf, 1.1), on === 'failed'); T(px + 46, xf - 22, 'export'); arrow('pump_export', px + 38, xf - 26, 'r'); box('pump', px - 12, xf - 12, 24, 24); } pick('pump', px - 14, xf - 14, 30, 28); pale = false;
    point('esd_choke', (ex + 12 + (ds ? dx - 20 : kx - 10)) / 2, c, 'r'); point('choke_heater', (kx + 11 + hin - 6) / 2, c, 'r');
    if (pg) { pg.feet = []; for (var pn = 0; pn < pg.n; pn++) foot(pn); }
    T(pg ? U / 2 : W / 2, H - (pg ? 34 : 6), v.src === 'none' ? 'No data yet' : '', 'h', 'm'); if (sp && slim) point('sep_flare', fx - 16, c + 12, 'd'); else point(sp ? 'sep_flare' : 'sep_bypass', sp ? (s1 - 24 + (s1 + fx - 16) / 2) / 2 : hx + 40, sp ? gy : L.sep_bypass && L.sep_bypass.to !== 'j_header' ? vb + 14 : -50, 'r'); if (L.hdr_t201) point('hdr_t201', (hx + ta.surge + 118) / 2, hdr, 'l'); if (L.lp_flare) point('lp_flare', lx, c + 60, 'u'); if (L.surge_gauge && L.surge_gauge.to === 'j_t301_in') point('surge_gauge', gx - 14, (tt + xf) / 2, 'u');
    return { layers: out, boxes: boxes, picks: picks };
    // the line at the foot of a page: what lies on the other ones, first what is in alarm there, with a small arrow to it
    function foot(i) {
      var far = function (a, b) { var l = []; for (var j = a; j < b; j++) l = l.concat(pg.top[j] || [], pg.low[j] || []); var bad = function (id) { var q = v.items[id].status; return q === 'alarm' ? 2 : q === 'warn' ? 1 : 0; }; l.sort(function (m, k) { return bad(k) - bad(m); }); var o = l.map(function (id) { return v.items[id].tag + ['', ' in warning', ' in alarm'][bad(id)]; }); o.cls = ['n', 'vw', 'va'][l.length ? bad(l[0]) : 0]; return o; }, most = U - 80, x1 = i * U + 8, one = function (l, head, Y, q) { var t = l.length ? head : ''; for (var j = 0; j < l.length; j++) { var z = t + (j ? ', ' : '') + l[j]; if (tw(z, 11, l.cls !== 'n') > most - (j < l.length - 1 ? 14 : 0)) { t += ' …'; break; } t = z; } p(Ly, 'solid', at(S.small, x1 + 5, Y - 4, 1, WAY[q]), !!t); T(x1 + 15, Y, t, l.cls); };
      var R1 = far(i + 1, pg.n), L1 = far(0, i), Hf = H - (pg.lift || 0); one(R1, 'More to the right: ', Hf - 8, 'r'); one(L1, 'More to the left: ', Hf - (R1.length ? 22 : 8), 'l'); if (R1.length) pg.feet.push({ x: x1, y: Hf - 19, w: most, h: 19, to: i + 1 }); if (L1.length) pg.feet.push({ x: x1, y: R1.length ? Hf - 38 : Hf - 19, w: most, h: 19, to: i - 1 });
    }
  }

  // Between the two: every valve with its tag, relief valves, blanket gas, both legs of CK-101, the switch in alarm; no circles, no set points
  function middle() {
    var W = A.w, H = A.h, n = midNeed(v), E = Math.max(0, H - n.h), L = v.lines, R = A.route = {}, ids = Object.keys(MID).filter(function (id) { return shown(v, id); }), X = {}, q = 8, i, two = A.lanes, sp = isIn(v, 'separator'), ds = isIn(v, 'desander'), ck2 = shown(v, 'heaterChoke'), mc = mid2(v), ff = isIn(v, 'flare'), b2 = two && sp, sum = 16;
    ids.forEach(function (id) { sum += midWide(v, id); }); var g = Math.max(0, W - sum) / ids.length; ids.forEach(function (id) { X[id] = q + g * 0.25; q += midWide(v, id) + g; });
    var c = 138 + E * 0.12, vt = c - 30 - E * 0.03, vb = c + 38 + E * 0.06, gy = vt - 17 - E * 0.02, ry = gy - 21, hdr = vb + 47 + E * 0.08, l2 = hdr + 14, l1 = two ? l2 + 13 : l2, lp2 = l1 + 13, psv = (two ? lp2 : l1) + 28 + E * 0.02, lpy = psv + 18 + E * 0.01, tt = lpy + 7, xf = H - 26 - (two ? 19 : 0), tb = xf - 40 - E * 0.03, up = c - 22, dn = c + 24, by = c + 52 + E * 0.04;
    var wx = X.wellhead + 24, ex = X.esd + 30, dx = X.desander + 34, cki = X.choke + 14, cko = cki + 84 + g * 0.2, cm = (cki + cko) / 2, k2 = X.heaterChoke + 34, hin = ck2 && !mc ? X.heaterChoke + 4 : X.heater + 2, h0 = X.heater + 14, h1 = h0 + 78 + g * 0.2, hj = h1 + 10, s0 = X.separator + 14, s1 = s0 + 176 + g * 0.6, we = s0 + (s1 - s0) * 0.68, wo = we - 14, oo = we + 20, hx = sp ? wo : s0 - 2, px = s0 + 104, x2 = s1 + 90 + g * 0.2, x1 = b2 ? x2 + 68 : x2, pv = s1 + 112 + g * 0.1, fx = Math.max(X.flare + 172 + (b2 ? 68 : 0), x1 + 74), lx = fx + 31, bl = Math.max(vb + 16, c + 52);
    var two0 = A.t2, low = (two0 ? 2 : 1) * 310 + 368, gl = Math.max(0, W - 16 - low) / (two0 ? 4 : 3), ta = {}, tq = 8 + gl * 0.4; if (two0) { ta.surge2 = tq; tq += 310 + gl; } ta.surge = tq; tq += 310 + gl; var gx = tq + 26, gx1 = gx + 168 + gl * 0.2, g1 = tt + 32, ga = gx + 58, gb = gx1 - 58, pp = gx1 + 40, fill = tt + 3;
    function set(id, pts) { if (L[id]) R[id] = pts; }
    // tag, mark, three lines; the switch in alarm (or the one that shut the well in) in the fourth
    function lab(id, x0, l) { var it = v.items[id], o = it.draw === 'out', s = o ? '' : said(id); of(id); heads[id] = { x: x0, y: 8, w: 88, h: 68 }; T(x0, 20, it.tag, o ? 'ga' : 'h'); mark(x0 + tw(it.tag, 13.2, true) + 10, 15, it.status); if (o) l = [['out', 'g']]; else if (nl()) l = [[nl(), 'g']]; for (var k = 0; k < 3; k++) { var a = l[k] || ['']; T(x0, 34 + 13 * k, a[0], a[1] || 'v'); } var s1 = s === (l[1] || [''])[0].replace(/^by /, '') ? '' : s; T(x0, (l[2] || [''])[0] ? 73 : 60, tsaid(id, s1) || (o ? '' : why(id)), s1 ? wsaid(id, s1) : whyc(id)); }
    function brief(id) { var z = v.valves[id], w = word(id); return !z ? '' : z.st === 'opening' || z.st === 'closing' ? fmt(z.x * 100, 'percent') : z.st === 'held' ? (z.x > 0 ? 'HELD OPEN' : 'HELD SHUT') : /\(stale\)/.test(w) ? 'stale' : w.split(/ by |,/)[0]; }
    function tagged(id, X0, Y0, a, one) { var z = v.valves[id]; if (!z) return; var b = sgn(id) + brief(id); if (one) { var f = tw(z.tag, 11, true) + 5 + tw(b, 11, true), l = a === 'm' ? X0 - f / 2 : a === 'r' ? X0 - f : X0; T(l, Y0, z.tag, 'b'); T(l + tw(z.tag, 11, true) + 5, Y0, b, wc(id)); } else { T(X0, Y0, z.tag, 'b', a); T(X0, Y0 + 13, b, wc(id), a); } }
    // ── lines ──
    set('wh_esd', [[wx, c], [ex, c]]); set('esd_choke', [[ex, c], [ds ? dx - 24 : ex + 14, c]]); set('ds_run', [[ds ? dx - 24 : ex + 14, c], [ds ? dx + 24 : cki, c]]); set('ds_in', [[dx - 24, c], [dx - 24, c + 28], [dx - 9, c + 28]]); set('ds_out', [[dx, c + 20], [dx, c + 12], [dx + 24, c + 12], [dx + 24, c]]);
    var j0 = ds ? [[dx + 24, c]] : []; set('ck_adj', j0.concat([[cki, c], [cki, up], [cko, up], [cko, c]])); set('ck_pos', j0.concat([[cki, c], [cki, dn], [cko, dn], [cko, c]]));
    set('choke_heater', [[cko, c], [hin, c]]); set('heater_in', [[hin, c], [h0, c]]); set('heater_out', [[h1, c], [hj, c]]); set('heater_bypass', [[hin, c], [hin, by], [hj, by], [hj, c]]); set('heater_sep', [[hj, c], [s0, c]]);
    var fe = [[fx - 16, c + 46], [fx - 5, c + 46]], rj = fx - 34; set('sep_flare', ff ? [[s1 - 16, vt], [s1 - 16, gy], [fx - 16, gy]].concat(fe) : [[s1 - 16, vt], [s1 - 16, gy], [fx - 4, gy]]); set('psv_sep', [[px, vt], [px, gy], [px + 14, gy], [px + 14, ry], [rj, ry]].concat(ff ? [[rj, gy]] : []));
    set('sep_water', [[wo, vb], [wo, hdr]]); set('sep_oil', [[oo, vb], [oo, hdr], [wo, hdr]]);
    if (L.sep_bypass) { var to = L.sep_bypass.to; set('sep_bypass', to === 'j_header' ? [[hj, c], [hx, c], [hx, hdr]] : to === 'line' ? [[hj, c], [hx, c], [hx, bl], [fx - 100, bl]] : [[hj, c], [hx, c], [hx, bl], [fx - 16, bl]].concat(fe)); }
    var xj = { surge: ta.surge + 306, surge2: ta.surge2 + 306 };
    ['surge', 'surge2'].forEach(function (id) {
      var x0 = ta[id]; if (x0 === undefined || !isIn(v, id)) return; var s2 = id === 'surge2', no = s2 ? '202' : '201', a = x0 + 66, b = a + 132, m = a + 66, sec = s2 && two, xl = sec ? xf + 19 : xf, bxl = sec || (s2 && !two) ? x2 : x1, bn = sec ? l2 : l1, lv = sec ? lp2 : lpy, xid = s2 ? 'surge2_gauge' : 'surge_gauge', J = x0 + 306;
      set('hdr_t' + no, [[hx, hdr], [m + 12, hdr]]); set('in_' + no + 'b', [[m + 12, hdr], [m + 12, tt]]); set('in_' + no + 'a', [[m + 12, hdr], [a + 12, hdr], [a + 12, tt]]);
      set(s2 ? 'blanket2' : 'blanket', [[s1, vt + 14], [bxl, vt + 14], [bxl, bn], [m + 24, bn], [m + 24, tt]]); set(s2 ? 'psv_surge2' : 'psv_surge', [[m + 37, tt], [m + 37, psv], [J, psv], [J, lv]]);
      set(s2 ? 'surge2_vent' : 'surge_vent', sec ? [[b - 8, tt], [b - 8, lp2], [xj.surge + 8, lp2], [xj.surge + 8, lpy]] : [[b - 8, tt], [b - 8, lpy], [two ? J + 8 : J, lpy]]);
      set('out_' + no + 'b', [[b - 18, tb], [b - 18, xl]]); set('out_' + no + 'a', [[a + 18, tb], [a + 18, xl], [b - 18, xl]]);
      if (L[xid]) { var end = L[xid].to; set(xid, end === 'j_t301_in' ? [[b - 18, xl], [gx - 14, xl], [gx - 14, fill], [ga, fill]] : end === 'pump' ? [[b - 18, xl], [pp - 26, xl], [pp - 26, xf], [pp - 12, xf]] : [[b - 18, xl], [gx + 40, xl]]); }
    });
    if (L.lp_flare) { var l0 = isIn(v, 'surge') ? xj.surge + (two ? 8 : 0) : xj.surge2; set('lp_flare', L.lp_flare.to === 'vent' ? [[l0, lpy], [lx, lpy]] : [[l0, lpy], [lx, lpy], [lx, c - 30]]); }
    set('hdr_next', L.hdr_next && L.hdr_next.to === 'export' ? [[hx, hdr], [gx - 14, hdr], [gx - 14, fill], [gx + 30, fill]] : [[hx, hdr], [gx - 14, hdr], [gx - 14, fill], [ga, fill]]); set('in_301a', [[ga, fill], [ga, g1]]); set('in_301b', [[ga, fill], [gb, fill], [gb, g1]]);
    var pe = isIn(v, 'pump') ? pp - 12 : pp - 6; set('drain_301a', [[ga, tb], [ga, xf], [gb, xf], [pe, xf]]); set('drain_301b', [[gb, tb], [gb, xf], [pe, xf]]); set('pump_export', [[pp, xf - 12], [pp, xf - 28], [pp + 42, xf - 28]]);
    pale = false; lines();
    // the share of the speed limit at every run that is over its mark
    var yo = mc ? c - 57 : c - 29; over('wh_esd', (wx + 33 + ex - 11) / 2, c - 9, 'm'); over('esd_choke', (ex + 12 + (ds ? dx - 26 : cki)) / 2, c - 9, 'm'); over('choke_heater', hin - 4, yo, 'l'); over('heater_sep', hj + 4, yo, 'r'); over('sep_flare', !L.sep_bypass ? fx - 22 : hx + (L.sep_bypass.to === 'j_header' ? 100 : 140), L.sep_bypass ? (L.sep_bypass.to === 'j_header' ? hdr - 34 : bl + 17) : c + 8, L.sep_bypass ? 'l' : 'r'); over('lp_flare', lx - (L.lp_flare && L.lp_flare.to === 'vent' ? 36 : 8), lpy - 6, 'r');
    var bx0 = isIn(v, 'surge') ? ta.surge : ta.surge2; if (L.surge_gauge || L.surge2_gauge) over('surge_gauge', bx0 + 299, (isIn(v, 'surge') || !two ? xf : xf + 19) - 8, 'm');
    arrow('esd_choke', (ex + 14 + (ds ? dx - 24 : cki)) / 2, c, 'r'); arrow(L.heater_sep ? 'heater_sep' : 'sep_bypass', (hj + s0) / 2 + 1, c, 'r');
    // ── well stream ──
    var cu = v.items.wellhead.words[0]; lab('wellhead', X.wellhead, [[rd('wh.p')], [rd('wh.t')], cu ? ['cushion' + (v.reads['wh.cushion'] ? ', ' + rd('wh.cushion') : ''), wcls(v.items.wellhead)] : ['']]); p(Ly, 'thin', poly([[wx, c - 38], [wx, c]]) + poly([[wx, c], [wx - 20, c]])); p(Ly, L.wh_esd.st === 'flow' ? 'flow' : L.wh_esd.st === 'unknown' ? 'unk' : 'still', poly([[wx, c], [wx, c + 62]])); p(Ly, 'thick', poly([[wx - 12, c + 62], [wx + 12, c + 62]]) + poly([[wx - 10, c - 38], [wx + 10, c - 38]]) + poly([[wx - 20, c - 6], [wx - 20, c + 6]]));
    gate('swab', wx, c - 22, 'v'); gate('umv', wx, c + 22, 'v'); gate('lmv', wx, c + 44, 'v'); gate('wing', wx + 22, c, 'h'); p(Ly, 'medw', at(S.blk, wx, c, K)); T(wx + 11, c + 38, 'Master'); T(wx + 11, c + 51, 'valves'); pick('wellhead', wx - 24, c - 42, 48, 108);
    if (!real) { var lv0 = v.src === 'live', an = lv0 && v.reads['wh.ann'].q !== 'none', bh = lv0 && (v.reads['wh.bhp'].q !== 'none' || v.reads['wh.bht'].q !== 'none'); T(wx + 17, c + 67, an ? 'Annulus' : ''); T(wx + 62, c + 67, an ? rd('wh.ann') : '', 'v'); T(wx + 17, c + 80, bh ? 'Hole' : ''); T(wx + 44, c + 80, bh ? rd('wh.bhp') : '', 'v'); T(wx + 50 + tw(rd('wh.bhp'), 11, true), c + 80, bh ? rd('wh.bht') : '', 'v'); }
    var wq = word('sdv101').split(', '), wv = wc('sdv101'); lab('esd', X.esd, [[wq[0], wv], [(wq[1] || '').replace('tripped by', 'by'), wv]]); valve('sdv101', ex, c, 'h', 'u'); T(ex - 12, c - 24, 'FC', 'n', 'r'); T(ex, c + 21, 'SDV-101', 'b', 'm'); pick('esd', ex - 22, c - 42, 44, 66);
    if (ds) { var dw = v.items.desander.words; lab('desander', X.desander, [['drop ' + rd('ds.dp')], ['sand ' + rd('lvl.ds101')], [(dw.length ? dw[dw.length - 1] : '').replace(/^DUMP: /, '').toLowerCase(), wcls(v.items.desander)]]); p(Ly, 'medw', poly([[dx - 9, c + 20], [dx + 9, c + 20], [dx + 9, c + 38], [dx + 4, c + 54], [dx - 4, c + 54], [dx - 9, c + 38]]) + 'Z'); valve('hv104', dx, c, 'h'); T(dx + 2, c - 12, 'HV-104', 'b', 'm'); p(Ly, 'thin', poly([[dx, c + 54], [dx, c + 80]])); valve('xv103', dx, c + 68, 'v'); tagged('xv103', dx + 12, c + 66, 'l'); pick('desander', dx - 22, c + 14, 44, 44); box('desander', dx - 9, c + 20, 18, 34); }
    var cw = v.items.choke.words, reg = cw.filter(function (w) { return /CRITICAL|NO FLOW/.test(w); })[0] || '', ltd = cw.indexOf('LIMITED') >= 0; lab('choke', X.choke, real ? [['in ' + rd('ck.pin')], ['out ' + rd('ck.pout')], [ltd ? 'LIMITED' : reg.toLowerCase(), ltd ? 'va' : 'v']] : [['out ' + rd('ck.pout')], ['bean ' + rd('ck.bean')], [v.src === 'live' ? 'leg not known' : '', 'g']]);
    valve('ck_adj', cm, up, 'h', null, function () { p(Ly, 'med', at(S.adj, cm, up, K)); p(Ly, 'solid', at(S.adjA, cm, up, K)); }); valve('ck_pos', cm, dn, 'h', null, function () { p(Ly, 'thick', at(S.pos, cm, dn, K)); }); gate('ck_g1', cki + 17, up, 'h'); gate('ck_g2', cko - 17, up, 'h'); gate('ck_g3', cki + 17, dn, 'h'); gate('ck_g4', cko - 17, dn, 'h');
    T(cm, c - 3, real ? rd('ck.adj') : '', v.valves.ck_adj.st === 'open' ? 'v' : 'g', 'm'); T(cm, c + 10, real ? rd('ck.pos') : '', v.valves.ck_pos.st === 'open' ? 'v' : 'g', 'm'); T(cm, dn + 21, 'CK-101', 'b', 'm'); box('choke', cki, up, cko - cki, 2); pick('choke', cki, up - 14, cko - cki, dn - up + 38);
    if (ck2) { lab('heaterChoke', X.heaterChoke, v.reads['ck2.pout'] ? [['in ' + rd('ck2.pin')], ['out ' + rd('ck2.pout')], [v.items.heaterChoke.words.join(', ').toLowerCase().replace('limited', 'LIMITED').replace(/^critical, /, ''), wcls(v.items.heaterChoke)]] : [['BYPASSED']]); if (!mc) { valve('ck102', k2, c, 'h', null, function () { p(Ly, 'med', at(S.adj, k2, c, K)); p(Ly, 'solid', at(S.adjA, k2, c, K)); }); T(k2, c + 21, 'CK-102', 'b', 'm'); T(k2, c + 34, rd('ck2.bean'), 'v', 'm'); pick('heaterChoke', k2 - 22, c - 22, 44, 60); } }
    lab('heater', X.heater, [[rd('htr.tin') === '—' ? '' : 'in ' + rd('htr.tin')], ['out ' + rd('htr.t')], [v.items.heater.words[0] || '']]); heaterBox(h0, h1, c, 22, 32, mc); valve('htr_byp', (hin + hj) / 2, by, 'h'); T((hin + hj) / 2, by + 20, 'Bypass', 'n', 'm');
    // ── V-101 ──
    var it = v.items.separator; of('separator'); lab('separator', s0 - 6, sp ? [[rd('sep.p')], [rd('sep.t')], [(it.words[0] || '').toLowerCase().replace('lcv', 'LCV').replace('gas through ', 'gas in '), own('separator')]] : []);
    if (sp) {
      var la = v.levels.v101, lb = v.levels.bucket; pot(s0, we, vt, vb, la.liquid, 'oil'); pot(s0, we, vt, vb, la.water, 'water'); pot(we, s1, vt, vb, lb.liquid, 'oil'); pot(we, s1, vt, vb, lb.water, 'water'); p(Ly, 'vline', round(s0, vt, s1, vb, 14)); p(Ly, 'thick', poly([[we, vb - (vb - vt) * (la.weir === null ? 0.55 : la.weir)], [we, vb]]));
      stack((s0 + we) / 2, vt + 15, rd('lvl.v101'), 'm'); var hw = (vb - vt) * (la.water || 0); T((s0 + we) / 2, hw < 14 ? vb - hw - 4 : vb - 5, 'water ' + rd('lvl.iface'), 'nn', 'm'); stack((we + s1) / 2, vt + 15, rd('lvl.bucket'), 'm'); box('separator', s0, vt, s1 - s0, vb - vt);
      valve('psv101', px, gy, 'h'); tagged('psv101', px - 10, gy - 7, 'r'); valve('pcv101', pv, gy, 'h'); tagged('pcv101', pv, gy + 18, 'm', true); var fq = parted(rd('FE-101')); T(s1 - 9, gy - 6, fq[0], fq[2] || 'v'); T(s1 - 9, gy + 13, real ? 'FE-101, avg' : fq[1], real ? 'n' : fq[2] || 'v'); if (L.sep_flare.to !== 'flare') T(fx, gy + 14, 'export', 'n', 'm');
      valve('lcv101', wo, vb + 22, 'v'); valve('lcv102', oo, vb + 22, 'v'); tagged('lcv101', wo - 11, vb + 18, 'r', true); tagged('lcv102', oo + 11, vb + 18, 'l', true); T(wo - 11, vb + 31, av('FT-101') + rd('FT-101'), 'v', 'r'); T(oo + 11, vb + 31, rd('FT-102') + (av('FT-102') ? ' avg' : ''), 'v');
      [['blanket', 'pcv202'], ['blanket2', 'pcv204']].forEach(function (z) { var r = R[z[0]]; if (!r) return; var yb = vb - 2 + E * 0.05; valve(z[1], r[1][0], yb, 'v'); tagged(z[1], r[1][0] + 11, yb - 3, 'l'); arrow(z[0], (Math.max(r[4][0], wx) + hx) / 2 + 40, r[2][1], 'l'); });
      arrow('sep_flare', s1 + 62 + g * 0.05, gy, 'r'); arrow('sep_water', wo, vb + 40, 'd');
    } else {
      p(Ly, 'ghost', rect(s0 + 14, vt, s1 - s0 - 14, vb - vt)); box('out:separator', s0 + 14, vt, s1 - s0 - 14, vb - vt); var y3 = why('separator'), cut = tw(y3, 11, true) > s1 - s0 - 24 ? y3.lastIndexOf(' ', y3.length * 0.6) : y3.length; T((s0 + 14 + s1) / 2, c - (y3 ? 12 : 2), 'V-101 taken out', 'ga', 'm'); T((s0 + 14 + s1) / 2, c + (y3 ? 2 : 13), it.to ? 'flow goes to ' + it.to : '', 'g', 'm'); T((s0 + 14 + s1) / 2, c + 16, y3.slice(0, cut), whyc('separator'), 'm'); T((s0 + 14 + s1) / 2, c + 29, y3.slice(cut + 1), whyc('separator'), 'm'); var bt = L.sep_bypass ? L.sep_bypass.to : ''; T(hx + 10, bt === 'j_header' ? hdr - 22 : bl + 17, 'PSHH-104', 'b'); T(hx + 72, bt === 'j_header' ? hdr - 22 : bl + 17, rd('byp.p'), 'v'); T(fx - 94, bl + 4, bt === 'line' ? 'production line' : ''); T(fx - 94, bl + 17, bt === 'line' ? rd('byp.p0') : '', 'v'); if (bt === 'line') { valve('xv501', fx - 140, bl, 'h'); valve('nrv501', fx - 190, bl, 'h', null, function () { p(Ly, 'ncheck', at(S.checkA, fx - 190, bl, K)); }); } arrow('sep_bypass', bt === 'j_header' ? hx : hx + 60, bt === 'j_header' ? hdr - 12 : bl, bt === 'j_header' ? 'd' : 'r');
    }
    pick('separator', s0, vt, s1 - s0, vb - vt);
    // ── FS-401 ──
    var top = c - 30, f = v.flames, hasLp = !!L.lp_flare && L.lp_flare.to === 'flare_lp'; lab('flare', fx - 86, real ? [['HP now ' + rd('flr.hp')], [v.reads['flr.lp'] ? 'LP now ' + rd('flr.lp') : ''], ['header ' + rd('flr.p')]] : [[rd('flr.hp')], ['header ' + rd('flr.p')]]); of('flare');
    if (ff) { p(Ly, 'medw', rect(fx - 5, top, 10, c + 60 - top)); p(Ly, 'thick', poly([[fx - 12, c + 60], [fx + 12, c + 60]])); p(Ly, 'medw', at(S.flame, fx, top - 2, f.hpTip === 'flame' ? 0.6 + 0.35 * f.hp : 0.3), f.hpTip !== 'none'); p(Ly, 'medw', at(S.flame, lx, c - 31, hasLp && f.lpTip === 'flame' ? 0.45 + 0.35 * f.lp : 0.28), hasLp && f.lpTip !== 'none'); T(fx + 8, top + 8, 'HP', 'b'); T(lx + 6, c - 19, hasLp ? 'LP' : '', 'b'); box('flare', fx - 5, top, 10, c + 60 - top); } else { p(Ly, 'ghost', rect(fx - 8, top, 16, c + 60 - top)); }
    pick('flare', fx - 14, top - 26, 28, c + 86 - top);
    // ── surge tanks ──
    ['surge', 'surge2'].forEach(function (id) {
      var x0 = ta[id]; if (x0 === undefined) return; of(id); var z = v.items[id], s2 = id === 'surge2', no = s2 ? '202' : '201', a = x0 + 66, b = a + 132, m = a + 66, o = z.draw !== 'in', sec = s2 && two, xl = sec ? xf + 19 : xf, lv = sec ? lp2 : lpy, u = s2 ? ['pcv203', 'psv202', 'lcv202'] : ['pcv201', 'psv201', 'lcv201'], yh = tt + 24; heads[id] = { x: x0, y: yh - 12, w: 66, h: 56 };
      T(x0, yh, z.tag, o ? 'ga' : 'h'); mark(x0 + 48, yh - 5, z.status); trio(x0, yh + 14, o ? 'out, to' : nl() || rd('t' + no + '.p'), o ? z.to.split(' /')[0] : nl() ? '' : rd('t' + no + '.t'), o || nl() ? 'g' : 'v', o ? 'g' : 'v'); T(x0, yh + 40, o ? '' : said(id), wcls(z)); if (o) { p(Ly, 'ghost', rect(a, tt, 132, tb - tt)); box('out:' + id, a, tt, 132, tb - tt); pick(id, a, tt, 132, tb - tt); return; }
      halves(no, a, m, b, tt, tb, true); var one = !v.levels['t' + no + 'b'], yx = (psv - 24 + tt) / 2 - 2; valve('xv' + no + 'a', a + 12, yx, 'v'); tagged('xv' + no + 'a', a + 1, yx - 3, 'r'); if (!one) { valve('xv' + no + 'b', m + 12, yx, 'v'); tagged('xv' + no + 'b', m + 1, yx - 3, 'r'); }
      valve(u[1], m + 37, psv, 'h'); tagged(u[1], sec ? b - 3 : m + 52, psv - 5, 'l', true); valve(u[0], b + 22, lv, 'h'); tagged(u[0], b + (sec ? 36 : 14), lv + (sec ? -5 : 18), 'l', true);
      var ys = (tb + xf) / 2; valve('sv' + no + 'a', a + 18, ys, 'v'); tagged('sv' + no + 'a', a + 29, ys - 2, 'l'); if (!one) { valve('sv' + no + 'b', b - 18, ys, 'v'); tagged('sv' + no + 'b', b - 7, ys - 2, 'l'); } valve(u[2], b + 62, xl, 'h'); tagged(u[2], b + 62, xl + (two && !s2 ? 14.6 : 17), 'm', true); box(id, a, tt, 132, tb - tt); pick(id, a, tt, 132, tb - tt);
    });
    of('lp'); if (L.lp_flare) { var lm = Math.max(R.lp_flare[0][0] + 24, gx + 90), dq = v.reads['lp.dp']; p(Ly, 'medw', ring(lm, lpy, 6)); p(Ly, 'med', poly([[lm, lpy - 6], [lm, lpy + 3]])); T(lm + 11, lpy - 6, 'FT-201', 'b'); T(lm + 54, lpy - 6, nl() || av('FT-201') + (v.src === 'live' && dq && dq.q !== 'none' ? 'differential ' + rd('lp.dp') : rd('FT-201')), nl() ? 'g' : 'v'); mark(lm - 14, lpy - 11, v.items.lp.status); pick('lp', lm - 22, lpy - 14, 150, 28); if (L.lp_flare.to === 'vent') { arrow('lp_flare', lx + 2, lpy, 'r'); T(lx - 6, lpy - 6, 'vent', 'n', 'r'); } else arrow('lp_flare', lx, c + 74, 'u'); }
    // ── T-301, P-201 ──
    of('gauge'); var Q = v.items.gauge, o3 = Q.draw !== 'in', gm = (gx + gx1) / 2, tx = gx1 + 10; heads.gauge = { x: tx, y: g1, w: 80, h: 56 }; heads.pump = { x: pp + 18, y: xf - 16, w: 90, h: 30 }; T(tx, g1 + 12, Q.tag, o3 ? 'ga' : 'h'); mark(tx + 48, g1 + 7, Q.status); var low1 = function (s) { return (s || '').toLowerCase().replace(/^./, function (z) { return z.toUpperCase(); }); }; T(tx, g1 + 26, o3 ? 'out' + (Q.to ? ', to ' + Q.to.split(' ')[0] : '') : nl() || low1(Q.words[0]), o3 || nl() ? 'g' : 'v'); T(tx, g1 + 39, !o3 && !nl() ? low1(Q.words[1]) : '', /HIGH/.test(Q.words[1]) ? 'va' : 'v'); T(tx, g1 + 52, o3 ? '' : said('gauge'), wcls(Q));
    if (o3) { p(Ly, 'ghost', rect(gx, g1, gx1 - gx, tb - g1)); box('out:gauge', gx, g1, gx1 - gx, tb - g1); } else {
      [['a', gx, gm], ['b', gm, gx1]].forEach(function (z) { var l = v.levels['t301' + z[0]], h = tb - g1, F = l.liquid || 0, w = l.water || 0; p(Lt, 'oil', rect(z[1], tb - h * F, z[2] - z[1], h * F), F > 0); p(Lt, 'water', rect(z[1], tb - h * w, z[2] - z[1], h * w), w > 0); p(Ly, 'thin', poly([[z[1], tb - h * F], [z[2], tb - h * F]]), F > 0); var lq = parted(rd('lvl.t301' + z[0])), cy = room([g1, tb - h * F, tb]) + 4, X0 = (z[1] + z[2]) / 2; T(X0, cy, z[0].toUpperCase() + ' ' + lq[0], l.latched ? 'r-alarm' : lq[2] || 'vn', 'm'); T(X0, cy + 13, lq[1], lq[2] || 'vn', 'm');
        valve('xv301' + z[0], z[0] === 'a' ? ga : gb, (fill + g1) / 2, 'v'); tagged('xv301' + z[0], z[0] === 'a' ? ga - 11 : gb + 11, (fill + g1) / 2 - 1.5, z[0] === 'a' ? 'r' : 'l'); gate('drain_' + z[0], z[0] === 'a' ? ga : gb, (tb + xf) / 2, 'v'); }); p(Ly, 'vline', rect(gx, g1, gx1 - gx, tb - g1) + poly([[gm, g1], [gm, tb]])); box('gauge', gx, g1, gx1 - gx, tb - g1); }
    pick('gauge', gx, g1, gx1 - gx, tb - g1); of('pump'); var P = v.items.pump, on = v.valves.p201 ? v.valves.p201.st : '', pin = P.draw === 'in'; T(pp + 18, xf - 4, P.tag, pin ? 'h' : 'ga'); mark(pp + 66, xf - 9, P.status); T(pp + 18, xf + 10, pin ? nl() || word('p201') + (on === 'running' && v.reads['p201.q'].v !== null ? ' ' + rd('p201.q') : '') : 'out', !pin || nl() ? 'g' : wc('p201'));
    if (pin) { p(Ly, 'medw', ring(pp, xf, 12)); p(Ly, on === 'running' ? 'solid' : 'med', poly([[pp - 6, xf - 10], [pp + 12, xf], [pp - 6, xf + 10]]) + 'Z'); p(Ly, 'cross', at(S.cross, pp, xf, 1.1), on === 'failed'); T(pp + 48, xf - 24, 'export'); arrow('pump_export', pp + 40, xf - 28, 'r'); box('pump', pp - 12, xf - 12, 24, 24); } pick('pump', pp - 14, xf - 14, 30, 28); pale = false;
    if (L.hdr_t201 || L.hdr_t202) { var hq = L.hdr_t201 && (!L.hdr_t202 || L.hdr_t201.st === 'flow') ? 'hdr_t201' : 'hdr_t202'; arrow(hq, (hx + R[hq][1][0]) / 2, hdr, 'l'); } if (L.surge_gauge && L.surge_gauge.to === 'j_t301_in') arrow('surge_gauge', gx - 14, (tt + xf) / 2, 'u'); else if (L.surge2_gauge && L.surge2_gauge.to === 'j_t301_in') arrow('surge2_gauge', gx - 14, (tt + xf) / 2, 'u');
    ['surge_gauge', 'surge2_gauge'].forEach(function (id) { if (L[id] && L[id].to === 'export') { arrow(id, gx + 42, R[id][1][1], 'r'); T(gx + 52, R[id][1][1] + 4, 'export'); } }); if (L.hdr_next) { arrow('hdr_next', (hx + gx) / 2, hdr, hx > gx ? 'l' : 'r'); if (L.hdr_next.to === 'export') { arrow('hdr_next', gx + 32, fill, 'r'); T(gx + 42, fill + 4, 'export'); } } if (L.drain_301a && L.drain_301a.to === 'export') { arrow('drain_301a', pp - 4, xf, 'r'); }
    T(W / 2, H - 5, v.src === 'none' ? 'No data yet' : '', 'h', 'm'); return { layers: out, boxes: boxes, picks: picks };
  }
  // the heater of the smaller steps: shell, bath, coil; with CK-102 between the coil passes the stream comes out of the shell, passes the choke and goes back in
  function heaterBox(h0, h1, c, up, dn, mc) {
    of('heater'); if (!isIn(v, 'heater')) { p(Ly, 'ghost', rect(h0, c - up, h1 - h0, up + dn)); box('out:heater', h0, c - up, h1 - h0, up + dn); pick('heater', h0, c - up, h1 - h0, up + dn); return; }
    var L = v.lines, w = h1 - h0, a = h0 + w * 0.3, b = h1 - w * 0.3, yk = c - up - 15, co = [[h0, c], [h0 + 6, c]], i; p(Lt, 'bath', rect(h0, c - up + 7, w, up + dn - 8)); p(Ly, 'vline', round(h0, c - up, h1, c + dn, 9));
    if (mc) co = co.concat([[h0 + w * 0.16, c - 7], [h0 + w * 0.23, c + 7], [a, c], [a, yk], [b, yk], [b, c], [h1 - w * 0.23, c + 7], [h1 - w * 0.16, c - 7]]); else for (i = 0; i <= 5; i++) co.push([h0 + 12 + (w - 24) * i / 5, c + (i % 2 ? 7 : -7)]); co.push([h1 - 6, c], [h1, c]);
    p(Ly, L.heater_in.st === 'flow' ? 'flow' : L.heater_in.st === 'unknown' ? 'unk' : 'still', poly(co)); box('heater', h0, c - up, w, up + dn); pick('heater', h0, c - up, w, up + dn); if (mc) { of('heaterChoke'); var X = (h0 + h1) / 2; valve('ck102', X, yk, 'h', null, function () { p(Ly, 'med', at(S.adj, X, yk, K)); p(Ly, 'solid', at(S.adjA, X, yk, K)); }); pick('heaterChoke', X - 22, yk - 16, 44, 26); }
  }

  // ── V-101 ──
  function separator() {
    var X0 = x.v0, X1 = x.v1, vt = y.vt, vb = y.vb, H = vb - vt, ym = (vt + vb) / 2, wx = x.weir, hd = 18, k; if (!A.sep) { bypass(); return; }
    function Y(f) { return vb - f * H; } function ex(Q) { var q = (Q - ym) / (H / 2); return hd * Math.sqrt(Math.max(0, 1 - q * q)); }
    function band(c, xa, xb, f1, f0, on) { var a = [], b = []; for (k = 0; k <= 6; k++) { var Q = Y(f1) + (Y(f0) - Y(f1)) * k / 6; a.push([xa === X0 ? X0 - ex(Q) : xa, Q]); b.unshift([xb === X1 ? X1 + ex(Q) : xb, Q]); } p(Lt, c, poly(a.concat(b)) + 'Z', on); p(Ly, 'thin', poly([a[0], b[b.length - 1]]), on); }
    var a = v.levels.v101, b = v.levels.bucket; band('oil', X0, wx, a.liquid || 0, 0, a.liquid !== null); band('water', X0, wx, Math.min(a.water || 0, a.liquid === null ? 1 : a.liquid), 0, a.water !== null); band('oil', wx, X1, b.liquid || 0, 0, b.liquid !== null); band('water', wx, X1, b.water || 0, 0, b.water > 0.004);
    p(Ly, 'vline', 'M' + r1(X0) + ' ' + r1(vt) + 'H' + r1(X1) + 'A' + hd + ' ' + r1(H / 2) + ' 0 0 1 ' + r1(X1) + ' ' + r1(vb) + 'H' + r1(X0) + 'A' + hd + ' ' + r1(H / 2) + ' 0 0 1 ' + r1(X0) + ' ' + r1(vt) + 'Z'); p(Ly, 'hair', poly([[X0, vt], [X0, vb]]) + poly([[X1, vt], [X1, vb]]));
    p(Ly, 'vline', poly([[wx, Y(a.weir === null ? 0.55 : a.weir)], [wx, vb]])); p(Ly, 'med', poly([[X0 + 7, my - 17], [X0 - 2, my - 12], [X0 - 2, my + 12], [X0 + 7, my + 17]])); var mx = A.gx - 14; p(Ly, 'thin', 'M' + r1(mx) + ' ' + r1(vt + 3) + 'V' + r1(vt + 18) + 'H' + r1(mx + 28) + 'V' + r1(vt + 3) + 'M' + r1(mx) + ' ' + r1(vt + 18) + 'L' + r1(mx + 15) + ' ' + r1(vt + 3) + 'M' + r1(mx + 9) + ' ' + r1(vt + 18) + 'L' + r1(mx + 24) + ' ' + r1(vt + 3) + 'M' + r1(mx + 19) + ' ' + r1(vt + 18) + 'L' + r1(mx + 28) + ' ' + r1(vt + 9));
    marks(a.marks, X0, wx, Y, X0 + 1); marks(b.marks, wx, X1, Y, X1 - 7); var cx = X0 + (wx - X0) * 0.4, zone = function (hi, lo) { return (hi - lo) * H; };
    T(cx, Y(1) + 38, 'Gas', 'nn', 'm'); T(cx, (Y(a.liquid || 0) + Y(a.water || 0)) / 2 + 4, zone(a.liquid || 0, a.water || 0) > 13 ? 'Oil' : '', 'nn', 'm'); T(cx, (Y(a.water || 0) + vb) / 2 + 4, zone(a.water || 0, 0) > 13 ? 'Water' : '', 'nn', 'm'); T(wx - 5, Y(0.55) + 13, 'Weir', 'nn', 'r'); T((wx + X1) / 2 - 2, room([vt + 30, Y(b.liquid || 0), vb]) + 4, 'Oil bucket', 'nn', 'm');
    var it = v.items.separator; var hx = X0 - 50; head('separator', hx, y.head, few ? [[rd('sep.t')]] : [[v.reads['sep.mawp'].v === null ? '' : 'Design ' + rd('sep.mawp'), 'n']]); if (!few) T(hx + tw(it.name, 11) + 7, y.head + 13, some('sep.t'), 'v'); T(X0 + (X1 - X0) * 0.42, vt + 14, it.words.concat(few ? [] : [why('separator')]).filter(Boolean).join(', ').toLowerCase().replace('lcv', 'LCV'), own('separator', !few), 'm'); noz(x.vn, my);
    // above the vessel: switches, dial, relief, controller
    var tb = y.bub, xa = X0 + (few ? 32 : 24), xl0 = few ? 38 : 78, xp = xa + 82, xr = A.psv[0], xc = xr + (few ? 52 : 56); tap([[xa, vt], [xa, tb]]); if (lock('esd', xa - xl0, tb, ['PSHH-101', 'PAH-101', 'PAL-101'])) elec([[xa - xl0 + 13, tb], [xa - xl0 + 18, tb]]); else elec([]); inst(['PSHH-101', 'PAH-101', 'PAL-101'], xa, tb, rd('sep.p')); if (real) { var l0 = lim('PSHH-101', 1), l1 = lim('PAH-101', 1), l2 = lim('PAL-101'); if (!few) T(xa, tb - 25, l0 ? 'HH ' + l0 + ', H ' + l1 + ', L ' + l2 : '', 'n', 'm'); }
    if (!few) { tap([[xp, vt], [xp, tb]]); inst(['PI'], xp, tb, rd('sep.p')); } valve('psv101', xr, A.psv[1], 'h'); noz(xr, vt - 5, 1); T(xr + 15, y.head + 1, 'PSV-101', 'b', 'r'); if (!few) T(xr + 15, y.head + 14, lim('PSV-101') ? 'set ' + lim('PSV-101') : '', 'n', 'r'); T(xr + 15, y.head + (few ? 14 : 27), sgn('psv101') + word('psv101'), wc('psv101') === 'v' && v.valves.psv101.st === 'lifting' ? 'va' : wc('psv101'), 'r'); if (!few) T(A.reljoin - 120, y.head + 27, sz('psv_sep'), 'n', 'm');
    tap([[xc, vt], [xc, tb]]); inst(['PIC-101'], xc, tb, rd('sep.p')); var sp = v.loops['PIC-101'], sq = sp && sp.sp !== null ? say.parts(sp.sp, 'pressureG') : null; if (!few) { T(xc + 33, tb - 3, sq ? 'set ' + sq.v : ''); T(xc + 33, tb + 10, sq ? sq.u : ''); }
    // gas line
    var gy = y.gas, xf = X1 + (few ? 38 : 43), xg = few ? xf : xf + 88, xv = few ? xf + 72 : xg + 58, el = v.lines.sep_flare; arrow('psv_sep', A.reljoin - xv > 30 ? (A.reljoin + xv) / 2 : Math.abs(A.reljoin - 60 - xv) < 16 ? xv + 24 : A.reljoin - 60, y.head + 32, 'r');      // clear of the strokes of the signal line under it
    noz(A.gx, vt - 5, 1); arrow('sep_flare', X1 + 4, gy, 'r'); if (el.to === 'flare') arrow('sep_flare', x.hp, (gy + A.stk) / 2, 'd'); else { arrow('sep_flare', x.hp + 14, gy, 'r'); T(x.hp + 2, gy - 8, Rg.TABLE.nodes[el.to].text, 'n', 'm'); }
    p(Ly, 'thick', poly([[xf - 2, gy - 9], [xf - 2, gy + 9]]) + poly([[xf + 2, gy - 9], [xf + 2, gy + 9]])); tap([[xf, gy - 9], [xf, tb]]); inst(['FE-101'], xf, tb, rd('FE-101'), null, 0, 1); T(xf, gy + 22, v.reads['FE-101'].note ? 'average' : '', 'n', 'm'); num('sep_flare', few ? x.hp - 27 : (xf + xg) / 2 + 1, few ? gy + 17 : gy, '', few ? 'c' : 'd'); if (!few) { T((xf + xg) / 2 + 1, gy + 22, sz('sep_flare'), 'n', 'm'); tap([[xg, gy], [xg, tb]]); inst(['PI'], xg, tb, rd('gl.p')); }
    valve('pcv101', xv, gy, 'h', 'u'); named('pcv101', xv, gy + 21, 'm'); pneu([[xc + R0, tb], [xc + 28, tb], [xc + 28, tb - 27], [xv, tb - 27], [xv, gy - 23]]);
    // bucket end
    var bx = X1 + (few ? 46 : 82), lq = few ? 38 : 78, yq = y.my + 22, bxs = bx; tap([[X1 + 17, yq], [bx, yq]]); var g2s = ['LAH-102', 'LSHH-102', 'LALL-102'], tl = v.trips[few ? chosen(g2s)[0] : 'LSHH-102']; inst(g2s, bxs, yq, Rg.tripText(tl, fmt), null, 0, real && few ? 'r' : undefined); if (lock('esd', bx + lq, yq, g2s)) elec([[bx + lq - 18, yq], [bx + lq - 13, yq]]); else elec([]); if (!few) { T(bx, yq - 25, lim('LSHH-102') ? 'HH ' + lim('LSHH-102') + ', LL ' + lim('LALL-102') : '', 'n', 'm'); T(bx + 28, yq + 33, v.trips['LSHH-102'] ? v.trips['LSHH-102'].from : '', 'n'); } else T(bx, yq - 25, tl && tl.v !== null ? tl.from : '', 'n', 'm');
    // below the vessel
    var yl = y.lcv, ym2 = y.meter, wo = A.wo, oo = A.oo, xb = X0 - 14, li = wo - 109, y2 = ym2 + 20; var lx = few ? X0 - 14 : X0 - 67, mt = v.reads['FT-101'].note ? 'average' : ''; var yh = function (d) { return ym + H / 2 * Math.sqrt(1 - d * d / hd / hd); }; tap(few ? [[lx, yh(14)], [lx, y2]] : [[lx, y2], [lx, yh(15.2)], [X0 - 15.2, yh(15.2)]]); inst(['LG-101A'], lx, y2, rd('lvl.v101')); if (!few) { tap([[xb, yh(14)], [xb, y2]]); inst(['LG-101B'], xb, y2, rd('lvl.iface'), null, real ? 0 : -6); }
    tap([[li, vb], [li, yl]]); inst(few ? ['LIC-101', 'LAHH-101'] : ['LIC-101'], li, yl, rd('lvl.iface'), null, few && parted(rd('lvl.iface'))[1] ? 17 : 0, 1); if (!few) { snap('LIC-101', li + 23, yl + 20); inst(['LAHH-101'], li - 40, yl, null); T(li - 23, yl + 35.5, lim('LAHH-101') ? 'HH ' + lim('LAHH-101') : '', 'n', 'r'); }
    function meter(X) { p(Ly, 'medw', at(S.meter, X, ym2, K, 1)); p(Ly, 'med', at(S.meterA, X, ym2, K, 1)); box('meter', X - 6, ym2 - 8, 12, 16); }
    meter(wo); tap([[wo - 40, ym2], [wo - 6, ym2]]); inst(['FT-101'], wo - 40, ym2, rd('FT-101'), null, 0, BESIDE.l); if (real) T(wo - 63, ym2 + 4, mt, 'n', 'r'); valve('lcv101', wo, yl, 'v', 'l'); pneu([[li + R0, yl], [wo - 23, yl]], 34); named('lcv101', wo + 11, yl - 1); T(wo + 7, yl - 17, few ? '' : sz('sep_water')); noz(wo, vb + 5, 1); arrow('sep_water', wo, yl + 22, 'd');
    meter(oo); tap([[oo + 6, ym2], [oo + 37, ym2]]); inst(['FT-102'], oo + 40, ym2, rd('FT-102'), null, 5, BESIDE.r); if (real) T(oo + 63, ym2 + 4, mt, 'n'); valve('lcv102', oo, yl, 'v', 'r'); named('lcv102', oo + 8, yl + 20); T(oo - 6, yl - 17, few ? '' : sz('sep_oil'), 'n', 'r'); noz(oo, vb + 5, 1);
    var c2 = oo + 118 - (few ? 6 : 0), g2 = few ? c2 : c2 + 58, yt = vb - 5; tap([[X1 + 8, yt], [g2, yt], [g2, yl]]); tap([[c2, yt], [c2, yl]]); inst(['LIC-102'], c2, yl, rd('lvl.bucket')); if (!few) inst(['LG-101C'], g2, yl, rd('lvl.bucket')); pneu([[c2 - R0, yl], [oo + 23, yl]], 34); if (!few) T(c2 + 15, yl + 49, Rg.loopText('LIC-102', v.loops['LIC-102'], fmt), 'n', 'm');
    box('separator', X0 - hd, vt, X1 - X0 + 2 * hd, H); pick('separator', X0 - hd, vt, X1 - X0 + 2 * hd, H);
    // blanket gas
    [['blanket', 'pcv202', 'PIC-202', x.blk, 'T-201', 't201.p'], ['blanket2', 'pcv204', 'PIC-204', x.blk2, 'T-202', 't202.p']].forEach(function (q) { if (!v.valves[q[1]] || !A.route[q[0]]) return; var X = q[3], yb = (vb + y.lcv) / 2 - 6 - (q[0] === 'blanket2' && A.route.blanket && !few ? 78 : 0); valve(q[1], X, yb, 'v', 'r'); T(X + 7, yb - 31, v.valves[q[1]].tag, 'b'); T(X + 7, yb - 18, sgn(q[1]) + word(q[1]), wc(q[1])); if (few) return; of(q[0] === 'blanket' ? 'surge' : 'surge2'); pneu([[X + 23, yb], [X + 32, yb]]); inst([q[2]], X + 52, yb, rd(q[5]));
      var sl = v.loops[q[2]] && v.loops[q[2]].sp !== null; T(X + 9, yb + 49, sl ? q[4] + ' pressure,' : ''); T(X + 9, yb + 61, sl ? 'opens below' : ''); T(X + 9, yb + 73, sl ? 'the set point' : ''); }); if (A.route.blanket || A.route.blanket2) noz(X1 + 22, y.vt + 22);
    of('separator'); var lb = A.route.blanket || A.route.blanket2; if (lb) { var ln = lb[2], q = v.lines.blanket ? 'blanket' : 'blanket2', bxm = (A.hx + lb[3][0]) / 2; T(bxm, ln[1] - 4, (few ? '' : sz(q) + ' ') + 'blanket gas', 'n', 'm'); arrow(q, bxm + 70, ln[1], 'l'); }
  }
  function bypass() {
    var hx = x.vn, l = v.lines.sep_bypass, to = l.to; ghost('separator', x.v0, y.vt, x.v1 - x.v0, y.vb - y.vt); var tx = 'Bypass of V-101' + (sz('sep_bypass') ? ', ' + sz('sep_bypass') : ''), hy = (y.my + A.bylow) / 2 + 6; num('sep_flare', hx, hy, '', 'r', undefined, to === 'j_header' ? 0 : tw(tx, 11) + 6, (to === 'j_header' ? y.vb + 12 : A.bylow - 10) - hy);       // its share beside its name, never on the outline of V-101
    T(to === 'j_header' ? hx - 10 : hx + 12, to === 'j_header' ? y.hdr - 34 : A.bylow - 6, tx, 'n', to === 'j_header' ? 'r' : 'l');
    if (to === 'line') { var xb = x.blk + (few ? -14 : 14); valve('nrv501', xb - 96, A.bylow, 'h', null, function () { p(Ly, 'ncheck', at(S.checkA, xb - 96, A.bylow, K)); }); T(xb - 96, A.bylow + 21, 'NRV-501', 'n', 'm'); valve('xv501', xb - 42, A.bylow, 'h'); T(xb - 42, A.bylow + 21, 'XV-501', 'n', 'm'); arrow('sep_bypass', xb + 2, A.bylow, 'r'); T(xb + 10, A.bylow + 4, 'production line'); T(xb + 10, A.bylow + 18, rd('byp.p0'), 'v'); }
    else if (to === 'flare') arrow('sep_bypass', (hx + x.hp) / 2, A.bylow, 'r'); else arrow('sep_bypass', hx, y.hdr - 26, 'd');
    var px = hx + 62, py = to === 'j_header' ? y.meter + 16 : A.bylow + 38; tap(to === 'j_header' ? [[hx, py], [px, py]] : [[px, A.bylow], [px, py]]); inst(['PSHH-104'], px, py, rd('byp.p')); if (lock('esd', px + 46, py)) elec([[px + R0, py], [px + 33, py]]); else elec([]);
  }
  function marks(l, xa, xb, Y, X) { var d = '', e = ''; l.forEach(function (m) { var s = poly([[X, Y(m.at)], [X + 6, Y(m.at)]]); if (m.does === 'trip' || m.does === 'alarm') d += s; else e += s; }); p(Ly, 'tk-t', d); p(Ly, 'tk-s', e); }

  // ── FS-401 ──
  function flare() {
    var fx = x.fs, top = y.bub + 48, bs = y.base, f = v.flames; if (!isIn(v, 'flare')) { ghost('flare', fx - 86, y.gas + 24, 138, 62); T(A.reljoin + 13, y.head + 36, v.lines.psv_sep ? 'vent' : ''); arrow('psv_sep', A.reljoin + 4, y.head + 32, 'r'); return; }
    head('flare', fx - 52, y.head, [], real ? v.items.flare.name + ', gas now' : nl() || v.items.flare.name); T(fx - 52, y.head + 26, nl() ? '' : 'HP tip'); if (!real) stack(fx - 17, y.head + 26, nl() ? '' : rd('flr.hp')); else { T(fx - 17, y.head + 26, rd('flr.hp'), 'v'); T(fx - 52, y.head + 39, v.reads['flr.lp'] ? 'LP tip' : ''); T(fx - 17, y.head + 39, rd('flr.lp'), 'v'); }      // no Modbus variable tells of the LP tip
    p(Ly, 'medw', rect(fx - 5, top, 10, bs - top)); p(Ly, 'thick', poly([[fx - 17, bs], [fx + 17, bs]])); p(Ly, 'medw', rect(fx - 9, top - 7, 18, 7)); fl(fx, top - 8, f.hp, f.hpTip); T(fx - 14, top - 10, 'HP', 'b', 'r');
    var hasLp = v.lines.lp_flare && v.lines.lp_flare.to === 'flare_lp', lx = x.lp, lt = A.lptop; p(Ly, 'medw', rect(lx - 6, lt - 7, 12, 7), !!hasLp); fl(lx, lt - 8, f.lp, hasLp ? f.lpTip : 'none', 0.72); T(lx + 8, lt - 8, hasLp ? 'LP' : '', 'b'); [0.25, 0.75].forEach(function (k) { var q = top + (bs - top) * k + 14; p(Ly, 'thin', poly([[fx + 5, q], [lx, q]]) + poly([[fx + 5, q + 4], [lx, q + 4]]) + rect(lx - 4, q - 3, 8, 10), !!hasLp); });
    if (v.lines.sep_flare || (v.lines.sep_bypass && v.lines.sep_bypass.to === 'flare')) noz(fx - 12, A.stk);
    // the pressure of the header stands at the pipe that feeds the stack, without one at the stack itself
    var feed = v.lines.sep_flare ? y.gas + (A.stk - y.gas) * (few ? 0.36 : 0.5) : v.lines.sep_bypass && v.lines.sep_bypass.to === 'flare' ? (A.bylow + A.stk) / 2 : null, hxx = feed === null ? fx - 14 : x.hp - 6, hyy = feed === null ? A.stk - 4 : feed; if (nl()) { T(hxx, hyy, ''); T(hxx, hyy, ''); T(hxx, hyy, ''); } else { stack(hxx, hyy - (parted(rd('flr.p'))[1] ? 15 : 2), rd('flr.p'), 'r'); T(hxx - 2, hyy + 11, 'header', 'n', 'r'); } box('flare', fx - 8, top - 8, 16, bs - top + 8); pick('flare', fx - 24, y.bub, 50, bs - y.bub);
    T(fx - 14, top - 23, f.hpTip === 'pilot' ? 'pilot' : '', 'n', 'r'); T(lx + 8, lt - 21, hasLp && f.lpTip === 'pilot' ? 'pilot' : '');
    function fl(X, Y, size, tip, k) { var s = (k || 1) * (tip === 'flame' ? 0.75 + 0.75 * size : 0.34); p(Ly, 'medw', at(S.flame, X, Y, s), tip !== 'none'); }
  }
  // ── tank gas line ──
  function lp() {
    var l = v.lines.lp_flare; if (!l) return; var X = Math.max(A.lpj + 40, x.ft), ly = y.lp; var gapX = x.gt - 26 - A.lpj; num('lp_flare', gapX > 90 ? A.lpj + gapX / 2 : (A.lpj + X) / 2 - 30, ly, ''); if (!few) T(gapX > 90 ? A.lpj + gapX / 2 + 20 : (A.lpj + X) / 2 + 4, ly - 5, sz('lp_flare'), 'n', 'm'); arrow('lp_flare', (A.lpj + X) / 2 + 40, ly, 'r'); p(Ly, 'medw', ring(X, ly, 7)); p(Ly, 'med', poly([[X, ly - 7], [X, ly + 3]]));
    tap([[X, ly + 7], [X, ly + 20]]); inst(['FT-201'], X, ly + 33, rd('FT-201')); T(X - 24, ly + 37, v.reads['FT-201'].note ? 'average' : '', 'n', 'r'); pick('lp', X - 22, ly - 8, 44, 80); mark(X + 30, ly + 22, v.items.lp.status === 'event' ? 'event' : 'ok'); if (!real) { var dq = v.reads['lp.dp'], dn = v.src === 'live' && !!dq && dq.q !== 'none'; T(X, ly + 88, dn ? 'differential' : nl(), dn ? 'n' : 'g', 'm'); T(X, ly + 101, dn ? rd('lp.dp') : '', 'v', 'm'); } if (l.to === 'vent') { arrow('lp_flare', x.lp + 2, ly, 'r'); T(x.lp - 4, ly - 9, 'vent', 'n', 'm'); } else arrow('lp_flare', x.lp, (ly + A.lptop) / 2 + 20, 'u');
  }
  // ── T-201, T-202 ──
  function tankBlock(n, id, k) {
    if (!isIn(v, id)) { ghost(id, k.s0 - 40, y.tt, TANK + 80, y.tb - y.tt); return; }
    var t = 't' + n, T0 = 'T-' + n, sh = 14, s0 = k.s0, s1 = k.s1, m = k.m, tt = y.tt, tb = y.tb, hw = TANK / 2, one = !v.levels[t + 'b'], sd = one ? ['a'] : ['a', 'b'], two = n === '202', ids = two ? ['pcv203', 'psv202', 'lcv202', 'PIC-203', 'LIC-202', 'surge2_vent', 'psv_surge2', 'surge2_gauge'] : ['pcv201', 'psv201', 'lcv201', 'PIC-201', 'LIC-201', 'surge_vent', 'psv_surge', 'surge_gauge'], it = v.items[id];
    function dome(X) { var q = (X - m) / hw; return sh * Math.sqrt(Math.max(0, 1 - q * q)); } function Y(f) { return tb - f * (tb - tt); }
    function body(c, xa, xb, f, on) { var a = [], b = [], i; for (i = 0; i <= 6; i++) { var X = xa + (xb - xa) * i / 6; a.push([X, Math.max(Y(f), tt + sh - dome(X))]); b.unshift([X, tb - sh + dome(X)]); } p(Lt, c, poly(a.concat(b)) + 'Z', on); p(Ly, 'thin', poly([[xa, Y(f)], [xb, Y(f)]]), on); }
    sd.forEach(function (q, i) { var l = v.levels[t + q], xa = i ? m : s0, xb = i || one ? s1 : m; body('oil', xa, xb, l.liquid || 0, l.liquid !== null && l.liquid > 0.02); body('water', xa, xb, Math.min(l.water || 0, l.liquid === null ? 1 : l.liquid), l.water !== null && l.water > 0.02); marks(l.marks, xa, xb, Y, i ? xb - 8 : xa + 2);
      var cx = (xa + xb) / 2, zs = [tt + 4, Y(l.liquid || 0), Y(Math.min(l.water || 0, l.liquid || 0)), tb - 4], cy = room(zs) - 16; T(cx, cy, T0 + q.toUpperCase(), 'bn', 'm'); var lq = parted(rd('lvl.' + t + q)); T(cx, cy + 14, lq[0], lq[2] || 'vn', 'm'); T(cx, cy + 27, real ? rd(t + q + '.vol') : lq[1], lq[2] || 'vn', 'm'); T(cx, cy + 40, roomy(zs) < 58 ? '' : l.filling ? 'filling' : l.emptying ? 'emptying' : '', 'nn', 'm'); });
    var e = sh * 4 / 3; p(Ly, 'vline', 'M' + r1(s0) + ' ' + r1(tt + sh) + 'C' + r1(s0) + ' ' + r1(tt + sh - e) + ' ' + r1(s1) + ' ' + r1(tt + sh - e) + ' ' + r1(s1) + ' ' + r1(tt + sh) + 'V' + r1(tb - sh) + 'C' + r1(s1) + ' ' + r1(tb - sh + e) + ' ' + r1(s0) + ' ' + r1(tb - sh + e) + ' ' + r1(s0) + ' ' + r1(tb - sh) + 'Z'); p(Ly, 'vline', poly([[m, Y(0.86)], [m, tb]]), !one);
    // tag beside the inlet, left of the tank
    var hy = k.ya - (few ? 39 : 52), hxx = k.b - 5 + Math.min(41, A.E * 0.5), wh = it.words.filter(function (w) { return /WHOLE|STANDBY|INLETS SHUT|AUTO ROUTE/.test(w); }).slice(0, 1).join('').toLowerCase().replace(few ? 'whole ' : '', ''); heads[id] = { x: hxx, y: hy - 12, w: 90, h: 42 }; T(hxx, hy, T0, 'h'); mark(hxx + tw(T0, 13.2, true) + 11, hy - 5, it.status); var nlk = nl(); T(hxx + tw(T0, 13.2, true) + 21, hy, real ? '' : said(id), wcls(it)); T(Math.min(hxx, k.da - 7 - tw(wh, 11, true)), hy + 13, nlk || wh || (few ? rd(t + '.t') : it.name), nlk ? 'g' : wh || few ? 'v' : 'n'); if (!few) { var ct = v.reads[t + '.cap'].v === null ? '' : rd(t + '.cap'); T(hxx, hy + 26, ct); T(hxx + (ct ? tw(ct, 11) + 6 : 0), hy + 26, some(t + '.t'), 'v'); } 
    // inlets
    var yx = y.xv, hd = 'hdr_t' + n; valve('xv' + n + 'a', k.da, yx, 'v', 'r'); named('xv' + n + 'a', k.da - 12, yx - (few ? A.lanes ? 4 : 9 : 2), 'r'); if (!one) { valve('xv' + n + 'b', k.db, yx, 'v', 'l'); T(k.db - 8, yx + 24, v.valves['xv' + n + 'b'].tag, 'b', 'r'); T(k.db - 8, yx + 36, sgn('xv' + n + 'b') + word('xv' + n + 'b'), wc('xv' + n + 'b'), 'r'); var lm = (k.da + k.db) / 2, ok = lock(['swap' + n, 'hh' + n], lm, yx); elec([[k.da + 25, yx], [lm - 17.6, yx]], ok); elec([[lm + 17.6, yx], [k.db - 25, yx]], ok); }
    if (v.lines[hd]) { arrow(hd, (A.hx + k.db) / 2 + 40, y.hdr, 'l'); if (!two || !A.lanes) T((A.hx + k.db) / 2 - 20, y.hdr - 5, sz(hd), 'n', 'm'); } arrow('in_' + n + 'a', k.da, k.in_ - 9, 'd'); noz(s0 - 6, k.in_); [k.db, k.blk, k.psv].forEach(function (X, i) { if (i !== 1 || A.route[two ? 'blanket2' : 'blanket']) noz(X, tt - 5 + (i === 2 ? 3 : i), 1); });
    // switches, left
    var ya = k.ya, yc = A.y.low - 38, yb = (ya + yc) / 2, trip = function (g) { return Rg.tripText(v.trips[g], fmt); }, hi = v.trips['LSHH-' + n], lo = v.trips['LSLL-' + n];
    function row(tags, Y0, text, from, how) { if (from && Y0 < tb - 9 && Y0 + 41 > tb - 9) { text = from.slice(-1) + ' ' + text; from = ''; }      // no room under it for the name of the side: it goes into the box
      var X = tags.length > 1 || few ? k.pair : k.pair - R0, nt = few ? 1 : tags.length, yt = Math.min(Y0, tb - 9); var low = Y0 - yt > R0 - 9, xe = s0 - (few ? 11 : 30), ye = Math.min(yt, tb - sh); var yh = Math.min(Y0 - 16, y.sv - 17); tap(low ? [[X + 12, Y0 - 16], [X + 12, yh], [xe, yh], [xe, ye], [s0, ye]] : [[X, yt], [s0 + (yt > tb - sh ? 4 : 0), yt]]); inst(tags, X, Y0, text, null, few && parted(text)[1] ? -9 : 0, how); if (!few) T(X + 23, Y0 + 33, from || '', 'n');
      var act = few ? chosen(tags)[0] : tags[0], il = causes(act), y2 = Y0 + 29; lock(few ? il : il[0] || '', k.lock, Y0); elec([[k.lock + (few && il.length > 1 ? 17.6 : 13), Y0], [X - nt * R0, Y0]], il.length > 0); lock(few ? '' : il[1] || '', k.lock, y2); elec([[k.lock, Y0 + 13], [k.lock, y2 - 13]], !few && il.length > 1); }     // every interlock this switch works
    var gP = ['PSHH-' + n, 'PAH-' + n], gH = ['LSHH-' + n, 'LAH-' + n], hq = few ? v.trips[chosen(gH)[0]] : hi;
    row(gP, ya, trip(few ? chosen(gP)[0] : gP[0]) || rd(t + '.p'), '', 1); row(gH, yb, hq ? Rg.tripText(hq, fmt) : '', hq && !one ? hq.from : ''); row(['LSLL-' + n], yc, lo ? trip('LSLL-' + n) : '', lo && !one ? lo.from : '');
    // relief, tank gas, pressure control
    var sec = two && A.lanes, yv = sec ? y.lp2 : y.lp, pc = k.pc; valve(ids[1], k.psv, y.psv, 'h'); arrow(ids[6], pc + 20, y.psv, 'r'); var pv = k.psv + (sec ? 19 : 15); if (sec && few) { T(pv, y.psv - 6, v.valves[ids[1]].tag, 'b'); T(pv, y.psv + 13, sgn(ids[1]) + word(ids[1]), wc(ids[1])); } else named(ids[1], pv, y.psv - 6, 'l', true); var wd1 = tw(v.valves[ids[1]].tag, 11, true) + tw(sgn(ids[1]) + word(ids[1]), 11, true); var over = yv < y.psv; if (!few) T(over ? pv : pv + 12 + wd1, over ? y.psv + 13 : y.psv - 6, lim('PSV-' + n) ? 'set ' + lim('PSV-' + n) : '');
    valve(ids[0], pc, yv, 'h', 'd'); if (sgn(ids[0]) && !few && !sec) { T(pc + 14, yv + 17, v.valves[ids[0]].tag, 'b'); T(pc + 24, yv + 30, sgn(ids[0]) + word(ids[0]), wc(ids[0])); } else named(ids[0], pc + 14, yv + (sec ? -5 : 17), 'l', true); if (!few) T(pc - 62, over ? yv - 5 : yv + 13, sz(ids[5]), 'n', 'm'); var yp = Math.max(ya, y.lp + 49); tap([[s1, yp], [pc, yp]]); if (!few) inst(['PI'], k.pi, yp, rd(t + '.p'), null, 0, 1); inst([ids[3]], pc, yp, rd(t + '.p'), null, 0, 1); pneu([[pc, yp - R0], [pc, yv + 23]], 200); if (!few) setAt(ids[3], pc + 24, yp - 2);
    // levels and transfer
    var yd = Math.min(yp + 58 + Math.max(0, tb - tt - 140) * 0.6, y.xfer - 62), xl = sec ? y.xfer2 : y.xfer, lp0 = v.loops[ids[4]]; tap([[s1, yd], [pc, yd]]); if (!few) { var qa = parted(rd('lvl.' + t + 'a')), qb = parted(rd('lvl.' + t + 'b')); inst(['LG-' + n], k.pi, yd, one ? qa[0] : 'A ' + qa[0] + ', B ' + qb[0], null, 0, { at: 'r', up: 1, word: one || qa[1] === qb[1] ? qa[1] : qa[1] ? 'A ' + qa[1] : 'B ' + qb[1] }); } inst([ids[4]], pc, yd, lp0 && lp0.v !== null ? fmt(lp0.v, 'percent') : '—');
    if (!few) { T(pc + 24, yd - 10, lp0 && !one ? lp0.from : ''); snap(ids[4], pc + 24, yd + 3); }
    var ys = y.sv; valve('sv' + n + 'a', k.sa, ys, 'v', one ? 'l' : 'r'); if (few) named('sv' + n + 'a', k.sa - 4, xl + 12, 'l', true); else named('sv' + n + 'a', k.sa - (one ? 27 : 11), ys + 1, 'r'); if (!one) { valve('sv' + n + 'b', k.sb, ys, 'v', 'l'); named('sv' + n + 'b', k.sb + 11, ys + 1); var l2 = (k.sa + k.sb) / 2, ok2 = lock('swap' + n, l2, ys); elec([[k.sa + 25, ys], [l2 - 13, ys]], ok2); elec([[l2 + 13, ys], [k.sb - 25, ys]], ok2); noz(k.sb, tb + 4, 1); } noz(k.sa, tb + 4, 1);
    valve(ids[2], pc, xl, 'h', 'u'); pneu([[pc, yd + R0 + 17], [pc, xl - 23]], 44); T(pc + 56, xl - 12, '', 'n'); var lt = pc + 44; if (lock(few ? ['ll' + n, 'hh301'] : 'll' + n, lt, xl - 26)) elec([[lt - (few ? 14 : 11), xl - 24], [pc + 11, xl - 17]]); else elec([]); if (!few) { if (lock('hh301', pc - 44, xl - 26)) elec([[pc - 33, xl - 24], [pc - 11, xl - 17]]); else elec([]); }
    named(ids[2], pc - 43, xl + (A.lanes && !sec ? 15 : 16.5), 'l', true); var xq = v.reads[t + '.xfer']; T(pc - 33 + tw(v.valves[ids[2]].tag, 11, true) + tw(sgn(ids[2]) + word(ids[2]), 11, true), xl + (A.lanes && !sec ? 15 : 16.5), real && xq && xq.v > 1e-6 && (isIn(v, 'gauge') || !isIn(v, 'pump')) && !(few && v.runs.surge_gauge && /alarm|warn/.test(v.runs.surge_gauge.status)) ? rd(t + '.xfer') : '', 'v'); num('surge_gauge', few ? pc + 78 : k.sb + 78, xl, '', few ? 'v' : 'u', ids[7]); if (!few) T(k.sb + 98, xl - 5, sz(ids[7]), 'n'); arrow(ids[7], few && !A.lanes ? pc + 70 : sec ? pc + 75 : Math.min(pc + 100, (pc + x.fill) / 2 + 8), xl, 'r'); box(id, s0, tt, TANK, tb - tt); pick(id, s0, tt, TANK, tb - tt);
  }
  // ── T-301 and P-201 ──
  function gauge() {
    of('gauge');
    var g0 = x.gt, g1 = x.gt1, gm = A.gm, yt = y.g1, yb = y.g2, it = v.items.gauge, X = x.pump, dr = y.dr;
    if (it.draw === 'in') {
      heads.gauge = { x: g0 - 36, y: y.fill - 22, w: 190, h: 18 }; T(g0 - 18, y.fill - 9, 'T-301', 'h'); mark(g0 - 29, y.fill - 14, it.status); var cap = v.reads['t301a.cap'], s = it.name + (few ? '' : (cap && cap.v !== null ? ', 2 × ' + rd('t301a.cap') : '') + ', atmospheric'); if (nl()) s = it.name; T(g0 + 28, y.fill - 9, s); T(g0 + 34 + tw(s, 11), y.fill - 9, nl() || (real ? rd('t301.t') : said('gauge')), nl() ? 'g' : real ? 'v' : wcls(it));
      [['a', g0, gm], ['b', gm, g1]].forEach(function (q) { var l = v.levels['t301' + q[0]], Y = function (f) { return yb - f * (yb - yt); }, c = (q[1] + q[2]) / 2, m = room([yt, Y(l.liquid || 0), Y(l.water || 0), yb]), w = l.word || (l.filling ? 'FILLING' : ''); p(Lt, 'oil', rect(q[1], Y(l.liquid || 0), q[2] - q[1], yb - Y(l.liquid || 0)), l.liquid > 0); p(Lt, 'water', rect(q[1], Y(l.water || 0), q[2] - q[1], yb - Y(l.water || 0)), l.water > 0); p(Ly, 'thin', poly([[q[1], Y(l.liquid || 0)], [q[2], Y(l.liquid || 0)]]) + poly([[q[1], Y(l.water || 0)], [q[2], Y(l.water || 0)]]), l.liquid > 0); marks(l.marks, q[1], q[2], Y, q[0] === 'a' ? q[1] + 2 : q[2] - 8);
        var tg = (few && w ? '' : 'T-301') + q[0].toUpperCase(), ww = w; m -= l.latched ? 6 : 0; T(c, m + 25, l.latched ? 'HIGH-HIGH' : '', 'r-alarm', 'm'); var wl = c - (tw(tg, 11, true) + 6 + tw(ww, 11, true)) / 2; T(ww ? wl : c, m - 3, tg, 'bn', ww ? 'l' : 'm'); T(wl + tw(tg, 11, true) + 6, m - 3, ww, 'vn'); T(c, m + 11, rd('lvl.t301' + q[0]) + (v.reads['t301' + q[0] + '.vol'] && v.reads['t301' + q[0] + '.vol'].v !== null ? ', ' + rd('t301' + q[0] + '.vol') : ''), 'vn', 'm'); });
      p(Ly, 'vline', rect(g0, yt, g1 - g0, yb - yt) + poly([[gm, yt], [gm, yb]])); var yx = (y.fill + yt) / 2; valve('xv301a', A.ga, yx, 'v', 'r'); valve('xv301b', A.gb, yx, 'v', 'l'); named('xv301a', A.ga - 11, yx - 2, 'r'); named('xv301b', A.gb + 11, yx - 2); var lm = (A.ga + A.gb) / 2, ok = lock(['swap301', 'hh301'], lm, yx); elec([[A.ga + 25, yx], [lm - 17.6, yx]], ok); elec([[lm + 17.6, yx], [A.gb - 25, yx]], ok); noz(A.ga, yt - 5, 1); noz(A.gb, yt - 5, 1);
      var hh = v.trips['LSHH-301'], yq = yt + 4 + (yb - yt - 60) * 0.3, xq = g1 + (few ? 40 : 62), xk = few ? xq : xq + 20; tap([[g1, yq], [xq, yq]]); inst(['LAH-301', 'LSHH-301'], xq, yq, hh ? Rg.tripText(hh, fmt) : ''); T(xq + 26, yq + 33, hh ? hh.from : ''); if (lock('hh301', xk, yq - 40)) elec([[xk, yq - 27], [xk, yq - R0]]); else elec([]); if (!few) T(xq - 4, yq - 26, hh ? 'HH ' + lim('LSHH-301') : '', 'n', 'r');
      var yv = (yb + dr) / 2 + 1; gate('drain_a', A.ga, yv, 'v'); gate('drain_b', A.gb, yv, 'v'); T(A.ga + 12, yv + 4, few ? 'A' : 'Drain A'); T(A.gb + 12, yv + 4, few ? 'B' : 'Drain B'); noz(A.ga, yb + 5, 1); noz(A.gb, yb + 5, 1); if (v.lines.surge_gauge || v.lines.surge2_gauge) arrow(v.lines.surge_gauge && v.lines.surge_gauge.st === 'flow' || !v.lines.surge2_gauge ? 'surge_gauge' : 'surge2_gauge', x.fill, y.fill + (y.xfer - y.fill) * 0.3, 'u'); box('gauge', g0, yt, g1 - g0, yb - yt); pick('gauge', g0, yt, g1 - g0, yb - yt);
    } else ghost('gauge', g0, yt - 10, g1 - g0, yb - yt + 10);
    of('pump'); var P = v.items.pump, ey = A.ey; if (P.draw === 'in') {
      var on = v.valves.p201.st; p(Ly, 'medw', poly([[X - 10, dr + 9], [X - 14, dr + 17], [X + 14, dr + 17], [X + 10, dr + 9]]) + 'Z'); p(Ly, 'medw', ring(X, dr, 12)); p(Ly, on === 'running' ? 'solid' : 'med', poly([[X - 6, dr - 10], [X + 12, dr], [X - 6, dr + 10]]) + 'Z'); p(Ly, 'cross', at(S.cross, X, dr, 1.1), on === 'failed'); valve('pump_chk', X + 44, ey, 'h', null, function () { p(Ly, 'ncheck', at(S.checkA, X + 44, ey, K)); }); arrow('pump_export', X + 80, ey, 'r'); T(X + 90, ey + 4, few ? 'export' : Rg.TABLE.nodes.export.text);
      var up = A.lanes && it.draw !== 'in', pt = nl() || P.words.join(', ') + (on === 'running' && v.reads['p201.q'].v !== null ? '  ' + rd('p201.q') : ''), pr = X - 20 - tw(pt, 11, true), nm = up ? '' : P.name, pn = nm ? pr - 7 - tw(nm, 11) : pr, dy = up ? y.xfer - 7 : dr + 17; heads.pump = { x: pn - 26 - tw('P-201', 13.2, true), y: dy - 12, w: X + 14 - (pn - 26 - tw('P-201', 13.2, true)), h: 16 }; T(pr, dy, pt, nl() ? 'g' : on === 'failed' ? 'va' : wc('p201')); T(pn, dy, nm); T(pn - 7 - tw('P-201', 13.2, true), dy, 'P-201', 'h'); mark(pn - 19 - tw('P-201', 13.2, true), dy - 5, P.status); box('pump', X - 13, dr - 13, 26, 30); pick('pump', X - 14, dr - 16, 32, 34);
    } else { var gx0 = Math.min(X - 4, (A.table || 1e9) - 158); ghost('pump', gx0, dr - (A.block && gx0 + 150 > A.block ? 72 : 34), 150, 40); }
    ['surge_gauge', 'surge2_gauge'].forEach(function (q) { var l = v.lines[q]; if (l && l.to === 'export') { arrow(q, x.gt + 42, A.route[q][1][1], 'r'); T(x.gt + 52, A.route[q][1][1] + 4, Rg.TABLE.nodes.export.text); } }); if (v.lines.drain_301a && v.lines.drain_301a.to === 'export') arrow('drain_301a', X - 12, dr, 'r'); if (v.lines.hdr_next) { arrow('hdr_next', x.fill, (y.hdr + y.fill) / 2, 'd'); if (v.lines.hdr_next.to === 'export') { arrow('hdr_next', x.gt + 32, y.fill, 'r'); T(x.gt + 42, y.fill + 4, Rg.TABLE.nodes.export.text); } }
  }
}

// ═══ 6 The full sheet: frame, tables, legend, title block ═══════════════
// The signs of the sheet: [name, room for the sign, drawing at a point]; put(class, path) takes the shapes. The first 22 stand at the foot of the full sheet
function signs(v, put) {
  var k = 0.8; return [['Open', 24, function (a, b) { put('vo', at(S.bow, a, b, k)); }], ['Shut', 24, function (a, b) { put('vs', at(S.bow, a, b, k)); }], ['Flow now', 40, function (a, b) { put('flow', poly([[a - 16, b], [a + 16, b]])); put('solid', at(S.arrow, a, b, 0.8)); }], ['No flow now', 40, function (a, b) { put('still', poly([[a - 16, b], [a + 16, b]])); put('way', at(S.small, a, b, 0.8)); }],
    ['Electric signal', 40, function (a, b) { put('elec', poly([[a - 16, b], [a + 16, b]])); }], ['Pneumatic signal', 40, function (a, b) { put('tap', poly([[a - 16, b], [a + 16, b]])); put('tick', poly([[a - 4, b + 4], [a - 1, b - 4]]) + poly([[a, b + 4], [a + 3, b - 4]])); }], ['Diaphragm actuator', 26, function (a, b) { put('med', at(S.ctlS, a, b + 9, k)); put('medw', at(S.ctl, a, b + 10, k)); }], ['Piston actuator', 26, function (a, b) { put('med', at(S.offS, a, b + 9, 0.62)); put('medw', at(S.off, a, b + 9, 0.62)); }],
    ['Adjustable choke', 26, function (a, b) { put('vo', at(S.bow, a, b, k)); put('med', at(S.adj, a, b, k)); put('solid', at(S.adjA, a, b, k)); }], ['Positive choke', 26, function (a, b) { put('vo', at(S.bow, a, b, k)); put('thick', at(S.pos, a, b, k)); }], ['In the field', 24, function (a, b) { put('bu', ring(a, b, 7.5)); }], ['Alarm on the panel', 24, function (a, b) { put('bu', ring(a, b, 7.5)); put('bl', poly([[a - 7.5, b], [a + 7.5, b]])); }],
    ['Interlock', 24, function (a, b) { put('medw', at(S.dia, a, b, 0.62)); }], ['Line number', 24, function (a, b) { put('medw', at(S.hex, a, b, 0.85)); }], ['Live reading', 34, function (a, b) { put('rb', rect(a - 13, b - 5.5, 26, 11)); }], v.src === 'sim' ? ['Not simulated', 24, function (a, b) { put('vno', at(S.bow, a, b, k)); }] : ['Not measured', 24, function (a, b) { put('unk', poly([[a - 9, b], [a + 9, b]])); }], ['Warning', 22, function (a, b) { put('m-warn', at(S.tri, a, b, 0.95)); put('s-k', at(S.bang, a, b, 0.95)); }], ['Alarm or trip', 22, function (a, b) { put('m-alarm', at(S.tri, a, b, 0.95)); put('s-w', at(S.bang, a, b, 0.95)); }],
    ['In-line meter', 28, function (a, b) { put('medw', at(S.meter, a, b, k)); put('med', at(S.meterA, a, b, k)); }], ['Orifice plate', 28, function (a, b) { put('med', poly([[a - 10, b], [a + 10, b]])); put('thick', poly([[a - 2, b - 6], [a - 2, b + 6]]) + poly([[a + 2, b - 6], [a + 2, b + 6]])); }], ['HH, LL trip set point', 0, function () {}], ['H, L alarm set point', 0, function () {}],
    ['Oil', 34, function (a, b) { put('oil', rect(a - 13, b - 5, 26, 10)); put('hair', rect(a - 13, b - 5, 26, 10)); }], ['Water', 34, function (a, b) { put('water', rect(a - 13, b - 5, 26, 10)); put('hair', rect(a - 13, b - 5, 26, 10)); }]];
}
// lower left corner: the tables; the lower band starts beside them. Not enough room = more units on the same paper
function paper(v) { var n = need(v), W = Math.max(1440, n.w + 78, 588 + n.low - 144), H = Math.max(W * 0.625, n.h + 114); return [H / 0.625, H]; }
function sheet(v, say, o) {
  o = o || {}; var Rg = rig(), fmt = say.fmt, F0 = 27, tabW = 326, W = paper(v)[0], H = paper(v)[1];
  var A = arrange(v, { w: W, h: H, x0: F0 + 14, y0: F0 + 12, y1: H - F0 - 51, left: F0 + 14 + 288, right: W - F0 - 224 }), X, i; A.block = W - F0 - 256; A.table = W - F0 - 218; A.tables = []; var g = shapes(v, A, say, o), out = g.layers;
  function p(l, c, d, on) { out[l].push(['p', c, on === false ? '' : d]); }
  function T(x, y, s, c, a) { out[Lx].push(['t', c || 'z', a || 'l', r1(x), r1(y), s === null || s === undefined ? '' : String(s)]); }
  // frame with its fields
  p(Ly, 'med', rect(9, 9, W - 18, H - 18)); p(Ly, 'ves', '', false); p(Ly, 'vline', rect(F0, F0, W - 2 * F0, H - 2 * F0));
  var cols = 8, rows = 5, d = ''; for (i = 1; i < cols; i++) { X = r1(W * i / cols); d += 'M' + X + ' 9V' + F0 + 'M' + X + ' ' + r1(H - F0) + 'V' + r1(H - 9); } for (i = 1; i < rows; i++) { X = r1(9 + (H - 18) * i / rows); d += 'M9 ' + X + 'H' + F0 + 'M' + r1(W - F0) + ' ' + X + 'H' + r1(W - 9); } p(Ly, 'thin', d);
  for (i = 0; i < cols; i++) { T(W * (i + 0.5) / cols, 22, i + 1, 'z', 'm'); T(W * (i + 0.5) / cols, H - 14, i + 1, 'z', 'm'); } for (i = 0; i < rows; i++) { X = 9 + (H - 18) * (i + 0.5) / rows + 4; T(18, X, 'ABCDE'.charAt(i), 'z', 'm'); T(W - 18, X, 'ABCDE'.charAt(i), 'z', 'm'); }
  // cols: [heading, x, align]; a cell: text, or [text, class], or a list of lines {l: […]}
  function table(x, y, w, title, cs, rs, rh) {
    T(x, y, title, 'tt'); p(Ly, 'head', poly([[x, y + 6], [x + w, y + 6]])); cs.forEach(function (c) { T(x + c[1], y + 18.5, c[0], 'm', c[2]); }); p(Ly, 'hair', poly([[x, y + 24], [x + w, y + 24]])); var yy = y + 24;
    rs.forEach(function (r) { var nl = 1; r.forEach(function (c, k) { var l = c && c.l ? c.l : [c]; nl = Math.max(nl, l.length); l.forEach(function (q, j) { var a = q instanceof Array ? q : [q]; T(x + cs[k][1], yy + 12.5 + j * 13, a[0], a[1] || 'z', cs[k][2]); }); }); yy += (rh || 16.6) + (nl - 1) * 13; p(Ly, 'row', poly([[x, yy], [x + w, yy]])); });
    A.tables.push({ x: x, y: y - 9, w: w, h: yy - y + 9 }); return yy;
  }
  var lv0 = v.src === 'live', x0 = F0 + 14, y0 = A.y.my + (isIn(v, 'desander') ? 164 : 136), tag = function (id) { var q = v.lines[id], N = Rg.TABLE.nodes; return [N[q.from], N[q.to]]; };
  var ends = { wh_esd: 'WH-101, SDV-101', esd_choke: 'SDV-101, CK-101', choke_heater: 'CK-101, ' + (v.items.heater.draw === 'in' ? 'H-101' : 'bypass'), heater_sep: (v.items.heater.draw === 'in' ? 'H-101' : 'Bypass') + ', ' + (A.sep ? 'V-101' : 'bypass'), sep_flare: A.sep ? 'V-101, ' + short('sep_flare') : 'Bypass, ' + short('sep_bypass'), surge_gauge: (isIn(v, 'surge') ? 'T-201' : 'T-202') + (isIn(v, 'surge') && isIn(v, 'surge2') ? ' / 202' : '') + ', ' + short(v.lines.surge_gauge ? 'surge_gauge' : 'surge2_gauge'), lp_flare: (isIn(v, 'surge') ? 'T-201' : 'T-202') + ', ' + short('lp_flare') };
  function short(id) { var q = v.lines[id]; if (!q) return ''; return { flare: 'FS-401 HP', flare_lp: 'FS-401 LP', export: 'export', line: 'prod. line', vent: 'vent', j_header: 'tanks', j_t301_in: 'T-301', pump: 'P-201' }[q.to] || tag(id)[1].text || ''; }
  function vc(s) { return s === 'alarm' ? 'r-alarm' : s === 'warn' ? 'r-warn' : 'vn'; }
  var rs = Object.keys(v.runs).sort(function (a, b) { return v.runs[a].no - v.runs[b].no; }).map(function (id) { var r = v.runs[id], still = r.vel === null; return [r.no, ends[id], Rg.sizeText(r), [still ? '—' : fmt(r.vel, 'velocity'), 'vn'], [r.pct === null ? '—' : fmt(r.pct, 'percent'), vc(r.status)], [r.dP === null ? '—' : fmt(r.dP, 'pressure'), 'vn']]; });
  // Modbus data tell neither speeds nor interlocks: their sheet has no tables of them
  var yb = lv0 ? 0 : table(x0, y0, tabW - 6, 'Lines', [['No.', 0], ['From, to', 22], ['Size', 128], ['Velocity', 218, 'r'], ['Of limit', 268, 'r'], ['Drop', tabW - 6, 'r']], rs, 15.6);
  // interlocks as the rig view knows them: causes with their limits, what they work
  function wrap(a, w) { var l = [], c = ''; a.forEach(function (q, k) { var s = q + (k < a.length - 1 ? ',' : ''); if (c && tw(c + ' ' + s, 11) > w) { l.push(c); c = s; } else c = c ? c + ' ' + s : s; }); if (c) l.push(c); return l; }
  function pair(l) { return l.join(', ').replace(/([A-Z]+-\d+)A, \1B/g, '$1A / B').split(', '); }
  var ir = v.interlocks.map(function (q) { var c = q.causes.map(function (g) { var t = v.trips[g], s = g + (t && t.limit !== null ? '  ' + Rg.limitText(t, fmt) : ''); return t && (t.on || t.cause || t.latched) ? [s, 'r-alarm'] : s; }); if (q.button) c.push('ESD station'); if (q.side) { c.push(q.side + ', side being'); c.push('filled at ' + (q.limit === null ? 'its mark' : fmt(q.limit, 'percent'))); }
    var alt = q.id.slice(0, 2) === 'll' && v.interlocks.some(function (s) { return s.id === 'swap' + q.id.slice(2); });       // low-low: the suction changes over first; the transfer valve shuts when there is no other side
    return [q.no, { l: c }, { l: (alt ? ['SV-' + q.id.slice(2) + 'A / B', 'change over, or'] : []).concat(wrap(pair(q.acts.map(function (a) { return v.valves[a].tag; })).concat(q.does === 'swap' ? ['change over'] : ['shut']), 96)) }]; });
  if (!lv0) table(x0, yb + 24, 250, 'Interlocks', [['No.', 0], ['Cause', 22], ['Acts on', 152]], ir, 16);
  // lower right corner: production and the title block
  var bw = 256, bh = 98, bx = W - F0 - bw, by = H - F0 - bh, rd = function (id) { return v.reads[id] ? Rg.readText(v.reads[id], fmt) : '—'; };
  var lv = v.src === 'live', cell = function (id) { var s = rd(id); return [s, lv && poor(s) ? Q1.vn[poor(s) - 1] : 'vn']; }, pw = 206, px = W - F0 - 12 - pw, pr = [['Gas', cell('FE-101'), cell('tot.gas')], ['Oil', cell('FT-102'), cell('tot.oil')], ['Water', cell('FT-101'), cell('tot.water')]].concat(lv ? [] : [['GOR', cell('gor'), ''], ['BS&W', cell('bsw'), '']]);
  table(px, A.y.lp + (v.src === 'live' ? 122 : 92), pw, 'Production', [['', 0], ['Rate' + (v.reads['FE-101'] && v.reads['FE-101'].note ? ', average' : ''), lv ? pw : 122, 'r'], [lv ? '' : 'Total', pw, 'r']], lv ? pr.map(function (q) { return [q[0], q[1], '']; }) : pr, 16.4);
  p(Lx, 'ves', rect(bx, by, bw, bh)); p(Lx, 'thin', poly([[bx, by + 60], [bx + bw, by + 60]]) + poly([[bx + 72, by], [bx + 72, by + 60]]) + poly([[bx + 72, by + 60], [bx + 72, by + bh]]) + poly([[bx + 147, by + 60], [bx + 147, by + bh]])); p(Lx, 'solid', logo(bx + 9, by + 9, 0.0573));
  T(bx + 81, by + 23, 'Surface well test spread', 'ti'); T(bx + 81, by + 38, 'Piping and instrumentation'); T(bx + 81, by + 51, v.src === 'live' ? 'diagram, Modbus data' : v.src === 'none' ? 'diagram, no data yet' : 'diagram, simulator');
  var al = v.alarms.filter(function (q) { return q.st === 'alarm' || q.st === 'warn' || q.st === 'hyd'; }).length, worst = v.alarms.some(function (q) { return q.st === 'alarm'; }); var lt = v.src === 'live' && o.at; T(bx + 7, by + (lt ? 71 : 73), v.src === 'live' ? 'Read at' : 'Test time', 'm'); T(bx + 7, by + (lt ? 83 : 89), v.src === 'live' ? (lt ? o.at[0] : '—') : v.page.clock || '—', lt ? 'z' : 'vh'); T(bx + 7, by + 95, lt ? o.at[1] : ''); T(bx + 79, by + 73, 'State', 'm'); T(bx + 79, by + 89, v.src !== 'sim' ? '—' : v.page.running ? 'RUNNING' : 'PAUSED', 'vh'); T(bx + 154, by + 73, 'Alarms', 'm');
  T(bx + 154, by + 89, al ? al + ' active' : 'none active', worst ? 'r-alarm' : al ? 'r-warn' : 'vh'); T(W - F0 - 12, by - 8, v.page.invalid ? 'Inputs not valid: the last valid flow is held' : '', 'r-warn', 'r');
  if (o.mode) { var kk = keyPlace(v, o.mode, say, A, out, [F0 + 6, F0 + 6, W - 2 * F0 - 12, H - 2 * F0 - 56], x0, y0 - 60, A.tables.concat([{ x: bx, y: by - 20, w: bw, h: bh + 20 }]), 1), kq = kk.q, kp = kk.p; A.key = { x: kp[0] + 8, y: kp[1] + 7, w: kq.w, h: kq.h, over: kp[2] }; kq.draw(kp[0] + 8, kp[1] + 7).forEach(function (q) { out[Lx].push(q); }); }
  legend(x0, H - F0 - 40, bx - 14 - x0); A.cells = [[bx, by, 72, 60], [bx + 72, by, bw - 72, 60], [bx, by + 60, 72, bh - 60], [bx + 72, by + 60, 75, bh - 60], [bx + 147, by + 60, bw - 147, bh - 60]]; return { layers: out, w: W, h: H, A: A };
  function legend(x, y, w) {
    var S0 = signs(v, function (c, d) { p(Ly, c, d); }).slice(0, 22);
    var nat = 0, ws = [], j; for (j = 0; j < S0.length; j += 2) { ws.push(Math.max(S0[j][1] + tw(S0[j][0], 11), S0[j + 1][1] + tw(S0[j + 1][0], 11))); nat += ws[ws.length - 1]; } var gap = Math.min(22, (w - nat) / (ws.length - 1)), xx = x;
    for (j = 0; j < S0.length; j += 2) { for (var h = 0; h < 2; h++) { var q = S0[j + h], yy = y + h * 16; if (gap < 4 && j >= 18) { q[2](-99, -99); T(xx, yy + 12, ''); continue; } q[2](xx + q[1] / 2 - 4, yy + 8); T(xx + q[1], yy + 12, q[0]); } xx += ws[j / 2] + gap; }
  }
}

// where step i of nine begins on the scale, 0…1. The share of the speed limit has its steps where the colour changes: six to 80 %, one to 100 %, two above
function edge(mode, i) { return mode !== 'erosion' ? i / 9 : i < 7 ? i / 9 : i === 7 ? 5 / 6 : i === 8 ? 11 / 12 : 1; }
function fluidsOf(v, A, seen) { var S = rig().COLOURS.services, has = seen || {}; Object.keys(v.lines).forEach(function (id) { if ((!A || A.route[id]) && v.lines[id].st === 'flow') has[v.lines[id].service] = 1; }); return FLUIDS.filter(function (k) { return has[k]; }).map(function (k) { return [k, S[k].label]; }); }
// The signs that are on the sheet now, for the legend over the picture: fewer in the smaller steps. The oil and the water of a vessel are named where the vessel has no words
function signBox(v, A, cols, bare) {
  var out = [], all = signs(v, function (c, d) { out.push(['p', c, d]); }), l = (A.small || A.mid ? [0, 1, 2, 3, 8].concat(A.mid ? [9] : [], [22, 23, 15, 16, 17]) : A.few ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 19, 15, 16, 17] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 19, 15, 16, 17, 20, 21]).map(function (i) { return all[i]; }), n = Math.ceil(l.length / (cols || 1)), R = [], X = [0];
  l.forEach(function (q, i) { var c = Math.floor(i / n); R[c] = Math.max(R[c] || 0, q[1]); }); l.forEach(function (q, i) { var c = Math.floor(i / n); X[c + 1] = Math.max(X[c + 1] || 0, X[c] + (q[1] ? R[c] : 0) + tw(q[0], 11) + 16); });
  var top = bare ? -2 : 13;                            // bare = without its title
  return { w: Math.max(X[X.length - 1] - 16, bare ? 0 : tw('Signs', 11.5, true)), h: 17 * n + (bare ? -3 : 13), n: l.length, draw: function (x, y) { out.length = 0; if (!bare) out.push(['t', 'tt', 'l', r1(x), r1(y + 9), 'Signs']); l.forEach(function (q, i) { var c = Math.floor(i / n), X0 = x + X[c], Y = y + top + 11 + 17 * (i % n); q[2](r1(X0 + R[c] / 2 - 4), r1(Y)); out.push(['t', 'z', 'l', r1(X0 + (q[1] ? R[c] : 0)), r1(Y + 4), q[0]]); }); return out.slice(); } };
}
// The key of a colour mode: title, scale with the range that is there now (scaleKey of the rig view), or the fluids of the spread. draw(x, y) gives the same number of shapes every time
function keyBox(v, mode, say, A, cols, seen) {
  if (mode === 'signs') return signBox(v, A, cols);
  if (mode === 'fluid') { var l = fluidsOf(v, A, seen); if (!l.length) l = [['', 'nothing flows now']]; var head = 'Fluids, where they flow now', n = Math.ceil(l.length / (cols || 1)), cw = [0]; l.forEach(function (q, i) { var c = Math.floor(i / n); cw[c + 1] = Math.max(cw[c + 1] || 0, cw[c] + 48 + tw(q[1], 11)); });
    return { w: Math.max(cw[cw.length - 1] - 10, tw(head, 11.5, true)), h: 13 + 14 * n, n: l.length, draw: function (x, y) { var a = [['t', 'tt', 'l', r1(x), r1(y + 9), head]]; FLUIDS.forEach(function (k, i) { var q = l[i], X = x + cw[q ? Math.floor(i / n) : 0], Y = y + 21 + 14 * (i % n); a.push(['p', q && q[0] ? 'hs-' + q[0] : 'hs-well', q && q[0] ? poly([[X, Y], [X + 26, Y]]) : ''], ['p', 'flow', q && q[0] ? poly([[X, Y], [X + 26, Y]]) : ''], ['t', 'z', 'l', r1(X + (q && !q[0] ? 0 : 32)), r1(Y + 4), q ? q[1] : '']); }); return a; } }; }
  var R = rig().scaleKey(v, mode, { fmt: say.fmt, fmtParts: say.parts, units: say.units }), a0 = tw(R.min, 11) + 7, b0 = tw(R.max, 11) + 7, nat = Math.max(mode === 'erosion' ? 190 : 144, tw(R.title, 11.5, true) + 4, a0 + b0 + 2), W = Math.max(cols > 4 ? cols : 0, nat), M = [], few = function (w) { M = R.marks.map(function (q) { var t = tw(q[1], 11) / 2, x = q[0] * w; return [x, x - t > a0 && x + t < w - b0 ? q[1] : '']; }); return M.filter(function (q) { return q[1]; }).length; };
  while (few(W) < Math.min(2, R.marks.length) && W < 250 && !(cols > 4)) W += 10; var c = W / 9; return { w: W, h: 38, draw: function (x, y) { var a = [['t', 'tt', 'l', r1(x), r1(y + 9), R.title]], i; for (i = 0; i < 9; i++) a.push(['p', MODES[mode][0] + i, poly([[x + W * edge(mode, i), y + 19], [x + W * edge(mode, i + 1), y + 19]])]); a.push(['p', 'tk-t', M.map(function (q) { return poly([[x + q[0], y + 14.5], [x + q[0], y + 25]]); }).join('')]); M.forEach(function (q) { if (q[1]) a.push(['t', 'z', 'm', r1(x + q[0]), r1(y + 35), q[1]]); }); a.push(['t', 'z', 'l', r1(x), r1(y + 35), R.min], ['t', 'z', 'r', r1(x + W), r1(y + 35), R.max]); return a; } };
}
// the key in the quietest place, in the arrangement (one to four columns; a scale has one) that covers least. k = px per unit of the sheet, the key itself is drawn in px → {q, p}
function keyPlace(v, mode, say, A, layers, win, px, py, more, k, seen) {
  var best = null; [1, 2, 3, 4].forEach(function (c) { if ((c > 1 && mode !== 'fluid' && mode !== 'signs') || (best && !best.p[2])) return; var q = keyBox(v, mode, say, A, c, seen), w = q.w + 16, p; if ((w + 6) / k > win[2]) return; p = quiet(layers, A, win, (w + 6) / k, (q.h + 20) / k, px, py, more); if (!best || p[2] < best.p[2]) best = { q: q, p: p }; });
  return best;
}
// The quietest place for something of w x h units in the window [x, y, w, h]: nothing of the drawing under it, else as little as can be, and near to px, py. Raster of 6 units. → [x, y, fields covered]
function quiet(layers, A, win, w, h, px, py, more, price) {
  var q = 6, nx = Math.max(1, Math.floor(win[2] / q)), ny = Math.max(1, Math.floor(win[3] / q)), m = new Uint8Array(nx * ny), S = new Int32Array((nx + 1) * (ny + 1)), i, j;
  function block(a, b, c, d, z) { var i0 = Math.max(0, Math.floor((a - win[0]) / q)), i1 = Math.min(nx - 1, Math.floor((c - win[0]) / q)), j1 = Math.min(ny - 1, Math.floor((d - win[1]) / q)); for (var y = Math.max(0, Math.floor((b - win[1]) / q)); y <= j1; y++) for (var x = i0; x <= i1; x++) if (m[y * nx + x] < z) m[y * nx + x] = z; }
  layers.forEach(function (l) { l.forEach(function (s) {
    if (s[0] === 't') { if (!s[5]) return; var t = TYPE[s[1]], wd = tw(s[5], t[0], t[1] === 700), x = s[2] === 'l' ? s[3] : s[2] === 'm' ? s[3] - wd / 2 : s[3] - wd; block(x - 3, s[4] - t[0], x + wd + 3, s[4] + 4, 6); return; }
    if (!s[2] || /^(oil|water|bath|sand|white|hair|tk-|h[pte]\d|hs-)/.test(s[1]) || /[CQAT]/.test(s[2])) return; var a = null, z = /^(med|thick|solid|vline)/.test(s[1]) ? 3 : 1, re = /([MLHV])(-?[\d.]+)(?: (-?[\d.]+))?/g, k; while ((k = re.exec(s[2]))) { var b = k[1] === 'H' ? [+k[2], a[1]] : k[1] === 'V' ? [a[0], +k[2]] : [+k[2], +k[3]]; if (a && k[1] !== 'M') block(Math.min(a[0], b[0]) - 3, Math.min(a[1], b[1]) - 3, Math.max(a[0], b[0]) + 3, Math.max(a[1], b[1]) + 3, z); a = b; } }); });
  A.picks.concat(A.boxes, more || []).forEach(function (b) { block(b.x - 2, b.y - 2, b.x + b.w + 2, b.y + b.h + 2, 3); });
  for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) S[(j + 1) * (nx + 1) + i + 1] = m[j * nx + i] + S[j * (nx + 1) + i + 1] + S[(j + 1) * (nx + 1) + i] - S[j * (nx + 1) + i];
  var kw = Math.min(nx, Math.ceil(w / q)), kh = Math.min(ny, Math.ceil(h / q)), best = null, bc = 1e12; for (j = 0; j + kh <= ny; j++) for (i = 0; i + kw <= nx; i++) { var n = S[(j + kh) * (nx + 1) + i + kw] - S[j * (nx + 1) + i + kw] - S[(j + kh) * (nx + 1) + i] + S[j * (nx + 1) + i], X = win[0] + i * q, Y = win[1] + j * q, c = n * (price || 1e5) + Math.abs(X - px) + Math.abs(Y - py); if (c < bc) { bc = c; best = [X, Y, n]; } }
  return best || [win[0], win[1], 0];
}

function stamp(d) { function n(x) { return (x < 10 ? '0' : '') + x; } return [d.getDate() + ' ' + 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getMonth()] + ' ' + d.getFullYear(), n(d.getHours()) + ':' + n(d.getMinutes()) + ':' + n(d.getSeconds())]; }

// ═══ 7 The two painters ═════════════════════════════════════════════════
var NS = 'http:' + '//www' + '.w3.org/2000/svg', ANCHOR = { l: 'start', m: 'middle', r: 'end' };
function Screen(doc, svg) {                                                // writes only what differs; elements are made once per spread
  var els = [], last = [], g = doc.createElementNS(NS, 'g'); svg.appendChild(g);
  function make(l) { var e; if (l[0] === 'p') { e = doc.createElementNS(NS, 'path'); e.setAttribute('class', 'q-' + l[1]); e.setAttribute('d', l[2]); } else { e = doc.createElementNS(NS, 'text'); e.setAttribute('class', 'w-' + l[1]); e.setAttribute('text-anchor', ANCHOR[l[2]]); e.setAttribute('x', l[3]); e.setAttribute('y', l[4]); e.appendChild(doc.createTextNode(l[5])); } return e; }
  return {
    count: function () { return els.length; },
    write: function (layers) {
      var flat = [], i, n = 0; layers.forEach(function (l) { for (var j = 0; j < l.length; j++) flat.push(l[j]); });
      var same = flat.length === last.length; for (i = 0; same && i < flat.length; i++) if (flat[i][0] !== last[i][0]) same = false;
      if (!same) { var h = doc.createElementNS(NS, 'g'); els = flat.map(function (q) { var e = make(q); h.appendChild(e); return e; }); svg.replaceChild(h, g); g = h; last = flat; return flat.length; }
      for (i = 0; i < flat.length; i++) { var a = last[i], b = flat[i], e = els[i];
        if (b[0] === 'p') { if (a[1] !== b[1]) { e.setAttribute('class', 'q-' + b[1]); n++; } if (a[2] !== b[2]) { e.setAttribute('d', b[2]); n++; } }
        else { if (a[1] !== b[1]) { e.setAttribute('class', 'w-' + b[1]); n++; } if (a[2] !== b[2]) { e.setAttribute('text-anchor', ANCHOR[b[2]]); n++; } if (a[3] !== b[3]) { e.setAttribute('x', b[3]); n++; } if (a[4] !== b[4]) { e.setAttribute('y', b[4]); n++; } if (a[5] !== b[5]) { e.firstChild.nodeValue = b[5]; n++; } } }
      last = flat; return n;
    }
  };
}
function toCanvas(c, sh, k) {                                             // the same list on a canvas, k px per unit
  var P = paint(), col = function (q) { return P[q] || q; }, x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, 0, 0); x.lineJoin = 'round'; x.textBaseline = 'alphabetic';
  sh.layers.forEach(function (l) { l.forEach(function (q) {
    if (q[0] === 'p') { if (!q[2]) return; var a = LOOK[q[1]], d = new G.Path2D(q[2]); if (a[2]) { x.fillStyle = col(a[2]); x.fill(d); } if (a[0] && a[1]) { x.strokeStyle = col(a[0]); x.lineWidth = a[1]; x.setLineDash(a[3] ? a[3].split(' ').map(Number) : []); x.stroke(d); } }
    else if (q[5]) { var t = TYPE[q[1]]; x.font = t[1] + ' ' + t[0] + 'px ' + FONT; x.textAlign = { l: 'left', m: 'center', r: 'right' }[q[2]]; if (t[3]) { x.setLineDash([]); x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeText(q[5], q[3], q[4]); } x.fillStyle = col(t[2]); x.fillText(q[5], q[3], q[4]); }
  }); });
}

// ═══ 8 The picture ══════════════════════════════════════════════════════
var RW = 2400, RH = 1500;
// the sheet in units for a box of w x h px: all texts where they fit with letters of 11 px, else fewer; never letters over 1.3 times
function fitBox(v, w, h, only) {                                            // only = the items with their main numbers, whatever the room (labels: equipment only)
  var n = need(v), k = Math.min(w / n.w, h / n.h), few = false; if (k < 1) { n = need(v, true); few = true; k = Math.min(w / n.w, h / n.h); }
  var small = false, mid = false, slim = false; if (only || k < 0.9525) { n = midNeed(v); mid = true; k = Math.min(w / n.w, h / n.h); if (only || k < 0.955) { mid = false; n = tiny(v); small = true; k = Math.min(w / n.w, h / n.h); if (k < 0.999) { var n2 = tiny(v, true), k2 = Math.min(w / n2.w, h / n2.h); if (k2 > k) { n = n2; k = k2; slim = true; } } } }
  k = Math.min(1.3, k); return { w: w / k, h: h / k, k: k, few: few, small: small, mid: mid, slim: slim, f: k < 1 && few && !small ? Math.min(1.05, 1 / k) : 1 };      // f: the letters alone a little larger, so that they keep 11 px
}
// how the picture opens in a box: the whole sheet, or (a phone) in pages. ax = how many box widths the sheet is
function openBox(v, w, h, only) { var q = fitBox(v, w, h, only); if (q.small && q.k < 0.995) return paged(v, w, h); q.ax = q.z = 1; return q; }
// the left edge of a window of width w so that as few items as possible are cut and the wanted ones are whole; the nearest to x of the best
function whole(ext, W, w, x, want) {
  var best = x, bs = -1e9, c = [x]; ext.forEach(function (e) { c.push(e.a - 4, e.b + 4 - w); });
  c.forEach(function (q) { q = Math.max(0, Math.min(W - w, q)); var s = -Math.abs(q - x) / W; ext.forEach(function (e) { var inn = e.a >= q - 0.5 && e.b <= q + w + 0.5, cut = !inn && e.b > q + 1 && e.a < q + w - 1; s += inn ? want.indexOf(e.id) >= 0 ? 20 : 2 : cut ? -1 : 0; }); if (s > bs) { bs = s; best = q; } }); return best;
}
var serial = 0;                                                            // several pictures on one page: every one has its own ids
var VIEWS = { wellhead: ['wellhead', 'esd', 'desander', 'choke'], separator: ['separator'], tanks: ['surge2', 'surge', 'gauge', 'pump'], flare: ['flare', 'lp'], process: ['heaterChoke', 'heater', 'separator'] };
function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function mount(el, o) {
  var doc = el.ownerDocument || G.document, D = G.WTS_simView, R = rig(), over = false, paused = false, W = 0, H = 0, base = o.insets || { top: 0, bottom: 0, left: 0, right: 0, card: null }, foot = 0, footAt = '', ins = base, root, svg, scr, low, top, hint, voice, car, ro = null, A = null, last = null, tV = -1e9, tN = -1e9, dirty = true;
  // the view: z = zoom, ax = how many box widths the sheet is wide at zoom 1 (over 1 only on a phone), cx, cy = the middle of what is in sight as shares of the sheet, off = px moved to make room for an open card, own = the user has moved it
  var z = 1, ax = 1, cx = 0.5, cy = 0.5, off = [0, 0], own = false, aim = false, pages = false, glide = null, asked = o.options.sheet === true, refused = false, full = false, vb = null, geo = '', letters = 1, dressed = '', boxed = '';
  var sel = null, hov = null, cur = null, max = false, ptr = {}, press = null, engaged = -1e9, hintT = 0, lastClick = { t: -1e9, x: 0, y: 0 }, tHov = 0;
  // choices of the menus: colour mode, fluids in colour, labels, the key; pipe = the line the user has marked; rest = what the pointer rests on; pop = the list beside it; flash = a new alarm shows its place once
  var overlay = MODES[o.overlay] ? o.overlay : 'phase', fluids = o.options.fluids === true, labels = step(o.labels), keyOn = o.options.legend === undefined ? 'auto' : o.options.legend ? 'asked' : '', calm = o.reducedMotion, pipe = null, rest = null, pop = null, shown1 = null, flash = null, keyBx = null, tKey = 0, keyDue = false, parts = null, tName = -1e9, told = null, tStat = 0;
  function step(m) { return m === 'equip' || m === 'off' ? m : 'all'; }
  function mode() { return overlay !== 'phase' ? overlay : fluids ? 'fluid' : ''; }
  // what the legend over the picture shows: the key of the colour mode ('auto' = from the start), else the signs once the user has asked for them; '' = nothing
  function keyMode() { return keyOn && (mode() || (keyOn === 'asked' ? 'signs' : '')); }
  var say = { fmt: o.fmt, parts: o.fmtParts, units: o.units }, stats = { quality: 'high', drawCalls: 0, triangles: 0, dpr: 1, lowPerf: false, cpuMs: 0, writes: 0 }, canPick = !!o.onPick || o.host !== 'sim';
  var now = function () { return G.performance && G.performance.now ? G.performance.now() : 0; };
  // ── the window on the sheet ──
  function room() { return [Math.max(60, W - ins.left - ins.right), Math.max(60, H - ins.top - ins.bottom)]; }
  function scale() { var b = room(); return (full ? Math.min(b[0] / vb[0], b[1] / vb[1]) : b[0] * ax / vb[0]) * z; }                       // px per unit
  function win() { var b = room(), s = scale(), w = b[0] / s, h1 = b[1] / s, x = w >= vb[0] ? (vb[0] - w) / 2 : clamp(cx * vb[0] - w / 2, 0, vb[0] - w), y = h1 >= vb[1] ? (vb[1] - h1) / 2 : clamp(cy * vb[1] - h1 / 2, 0, vb[1] - h1); return [x - off[0] / s, y - off[1] / s, w, h1]; }
  function setBox() { if (!svg || !vb) return; var w = win(), t = w.map(r1).join(' '); if (t !== boxed) { boxed = t; svg.setAttribute('viewBox', t); keyDue = true; var k = scale(); parts.box.setAttribute('style', 'transform:translate(' + r1(ins.left - w[0] * k) + 'px,' + r1(ins.top - w[1] * k) + 'px) scale(' + Math.round(k * 1e4) / 1e4 + ')'); if (shown1) showPop(shown1); } }
  function loose() { var w = win(); return w[2] < vb[0] - 1 || w[3] < vb[1] - 1; }                                    // only a part of the sheet is in sight
  // more zoom = more room = more texts, until all of them stand there; from then on it only makes larger. Where even the smallest step has letters under 11 px (a phone) the sheet opens on a part of it
  function reach(v) { if (labels !== 'all') return 1; var b = room(), n = need(v); return Math.min(z, Math.max(1, n.w / (b[0] * ax), n.h / b[1]) * 1.001); }
  function plan(v) {
    var b = room(), q, only = labels !== 'all'; if (!own) { q = openBox(v, b[0], b[1], only); ax = q.ax; z = 1; pages = !!q.page; aim = pages; cx = pages ? 0 : 0.5; cy = pages ? 0 : 0.5; return q; }
    var zz = reach(v); q = fitBox(v, b[0] * ax * zz, b[1] * zz, only); return pages && q.small ? paged(v, b[0], b[1]) : q;      // the pages stay until there is room for the next step of detail
  }
  // the full sheet: when the user asks for it, and by itself in full screen when its letters keep 11 px there
  function wantFull(v) { if (asked) return true; if (!max || refused) return false; var b = room(), p = paper(v); return Math.min(b[0] / p[0], b[1] / p[1]) >= 1; }
  function anew() { A = null; pages = false; z = ax = 1; cx = cy = 0.5; own = false; off = [0, 0]; geo = ''; }
  // The signs the user has asked for. On the sheet they would cover pipes and readings: they stand in the free band above it when the page has one (insets.band, px), else in
  // a strip below it (foot px high) and the sheet gets that much lower, as long as it keeps its detail (signs that go away need no words) and stays in sight whole (not on a
  // low phone). Else over its quietest corner. As few rows as the width allows; a phone keeps its lower right corner free
  var signAt = '';
  function rowsOf(v, bare) { var b = W - base.left - base.right - 24 - (A.small ? 56 : 0), n = signBox(v, A, 1).n, r = 0, q; do { q = signBox(v, A, Math.ceil(n / ++r), bare); } while (q.w > b && r < n); return q; }
  function setFoot(n) { foot = n; ins = { top: base.top, bottom: base.bottom + foot, left: base.left, right: base.right, card: base.card }; }
  function detail() { return [A.small, A.mid, A.few, !!A.page].join(); }
  function lay(v) { var q = plan(v); A = arrange(v, q); vb = [q.w, q.h]; stats.scale = q.k; letters = q.f; }
  function makeFoot(v) {
    var on = !full && keyMode() === 'signs', id = [on, v.key, v.src, W, H, base.top, base.bottom, base.left, base.right, base.band, labels].join(), d; if (id === footAt) return; footAt = id; setFoot(0); if (!on) return;
    lay(v); geo = ''; if (rowsOf(v, true).h + 14 <= (base.band || 0)) { signAt = 'band'; return; } d = detail(); setFoot(rowsOf(v).h + 20); lay(v); signAt = 'foot'; if (detail() !== d || room()[1] / scale() < vb[1] - 1) { setFoot(0); signAt = ''; }
  }
  // the place of an item, or of a pipe: seg:<line> or seg:<run>
  function pipes(id) { var l = id.slice(4), r = last.runs[l], all = Object.keys(A.route).filter(function (q) { return q === l || (r && (r.lines.indexOf(q) >= 0 || last.lines[q].run === l)); }), on = all.filter(function (q) { return last.lines[q].st === 'flow'; }); return on.length ? on : all; }      // the pipes of a run that flow now
  function spot(id) {
    if (!A || !id) return null; if (id.slice(0, 4) !== 'seg:') return A.picks.filter(function (p) { return p.id === id; })[0] || null;
    var p = []; pipes(id).forEach(function (q) { p = p.concat(A.route[q]); }); if (!p.length) return null; var X = p.map(function (q) { return q[0]; }), Y = p.map(function (q) { return q[1]; }), a = Math.min.apply(null, X), b = Math.min.apply(null, Y); return { id: id, x: a, y: b, w: Math.max.apply(null, X) - a, h: Math.max.apply(null, Y) - b };
  }
  function centre(ids) {
    var w = win(), one = ids.length === 1, q = around(one ? ids.map(function (id) { var a = area(id); return a && a.w <= w[2] && a.h <= w[3] ? a : spot(id); }) : ids.map(spot)); if (!q) return false; cx = (q.x + q.w / 2) / vb[0]; cy = (q.y + q.h / 2) / vb[1];
    if (!full && A.page && z === 1) cx = (Math.floor(cx * A.page.n) + 0.5) / A.page.n; else if (!full && A.ext && w[2] < vb[0] - 1) cx = (whole(A.ext, vb[0], w[2], cx * vb[0] - w[2] / 2, ids) + w[2] / 2) / vb[0]; return true;
  }
  function around(l) { l = l.filter(Boolean); if (!l.length) return null; var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; l.forEach(function (q) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x + q.w); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y + q.h); }); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; }
  function area(id) { return around([spot(id), A.heads[id]]); }                 // an item with its tag, its name and its main numbers
  // the selected item stays beside an open card: the sheet moves by as little as possible, also past its edge
  function clear() {
    off = [0, 0]; var q = spot(sel), c = ins.card; if (!q || !vb) { setBox(); return; } var s = scale(), w = win(), b = room();
    if (loose() && (q.x < w[0] || q.y < w[1] || q.x + q.w > w[0] + w[2] || q.y + q.h > w[1] + w[3])) { centre([sel]); w = win(); }
    if (c) { var a = [(q.x - w[0]) * s, (q.y - w[1]) * s, (q.x + q.w - w[0]) * s, (q.y + q.h - w[1]) * s], k = [c.x - ins.left - 12, c.y - ins.top - 12, c.x - ins.left + c.w + 12, c.y - ins.top + c.h + 12];
      if (a[2] > k[0] && a[0] < k[2] && a[3] > k[1] && a[1] < k[3]) { var best = null; [[0, k[0], 0], [k[2], b[0], 0], [0, k[1], 1], [k[3], b[1], 1]].forEach(function (g) { var i = g[2], len = a[i + 2] - a[i], d = g[1] - g[0] < len ? (g[0] + g[1]) / 2 - (a[i] + a[i + 2]) / 2 : a[i] < g[0] ? g[0] - a[i] : a[i + 2] > g[1] ? g[1] - a[i + 2] : 0, cost = Math.abs(d) + 20 * Math.max(0, len - (g[1] - g[0])); if (!best || cost < best[0]) best = [cost, i ? [0, d] : [d, 0]]; }); off = best[1]; } }
    setBox();
  }
  // ── drawing ──
  function draw() {
    var t = now(), v = last, s, op = { at: null, mode: mode() }; if (!v || !W || !H || over) return; if (wantFull(v) !== full) { full = !full; anew(); } makeFoot(v); var id = [v.key, v.src, v.sizes, v.items.heaterChoke.pos, W, H, ins.top, ins.bottom, ins.left, ins.right, full, labels === 'all', own ? ownTag(v) : ''].join();
    if (full) { letters = 1; op.at = clock(); s = sheet(v, say, op); A = s.A; vb = [s.w, s.h]; if (geo !== id && !own) { ax = 1; z = 1; z = Math.max(1, 1 / scale()); if (z > 1) { cx = cy = 0; tell('Drag to see the rest of the sheet', 4000); } else cx = cy = 0.5; } }
    else { if (!A || geo !== id) lay(v); s = shapes(v, A, say, op); }
    layers = s.layers; stats.writes = scr.write(s.layers); dress(); if (geo !== id) { geo = id; if (aim) { aim = false; if (sel && spot(sel)) centre([sel]); } clear(); keyDue = true; } mark(); if (!building) { name(t); if (shown1) showPop(shown1); if (keyDue && !tKey) putKey(t); else if (keyBx) putKey(t, true); } dirty = false; stats.cpuMs = now() - t; stats.shapes = scr.count();
  }
  var building = true, layers = null, spotAt = '', spotXY = [0, 0];
  function clock() { var l = o.getLive && o.getLive(); return l && l.at ? stamp(new Date(l.at)) : null; }
  // what lies over the sheet: the selected item or pipe with its figures, the target under the pointer, the stop of the keyboard. Always the same shapes; the mark of a pipe lies under the sheet
  function mark() {
    if (!A || !top) return; var L = [], q, d = '', t = '', X = 0, Y = 0, long = 1e9; function r(p, m) { return p ? rect(p.x - m, p.y - m, p.w + 2 * m, p.h + 2 * m) : ''; }
    var on = pipe || (sel && sel.slice(0, 4) === 'seg:' ? sel : ''); if (on) { pipes(on).forEach(function (l) { d += poly(A.route[l]); });
      var ln = on.slice(4), run = last.runs[ln] || (last.lines[ln] && last.runs[last.lines[ln].run]), l0 = last.lines[pipes(on)[0]]; long = 0; pipes(on).forEach(function (l) { var p = A.route[l]; for (var i = 1; i < p.length; i++) { var n = Math.abs(p[i][0] - p[i - 1][0]); if (n > long) { long = n; X = (p[i][0] + p[i - 1][0]) / 2; Y = p[i][1]; } } });
      if (d && l0) t = (run && last.src === 'sim' ? 'Line ' + run.no : R.TABLE.lines[last.lines[ln] ? ln : pipes(on)[0]].name) + (!run || run.vel === null || l0.st !== 'flow' ? ': ' + { flow: 'flowing', still: 'no flow now', unknown: 'not measured' }[l0.st] : ': ' + [fmtOf(run.vel, 'velocity'), run.pct === null ? '' : fmtOf(run.pct, 'percent') + ' of limit', run.dP === null ? '' : 'drop ' + fmtOf(run.dP, 'pressure')].filter(Boolean).join(', ')); }
    var tl = tw(t, 11, true) + 14; if (t) { var at1 = [geo, on, l0.st, Math.round(tl / 8), off.join()].join(); if (at1 !== spotAt) { spotAt = at1; var wn = win(), pl = quiet(layers, A, wn, tl + 4, 22, X - tl / 2, Y + 8, cardAt(wn, scale()), 8); spotXY = [pl[0] + 2 + tl / 2, pl[1] - 7]; } X = spotXY[0]; Y = spotXY[1]; } q = sel && sel.slice(0, 4) !== 'seg:' ? spot(sel) : null;
    low.write([[['p', 'pipe', d]]]); L.push(['p', 'fla', flash ? flash.ids.map(function (i) { return r(spot(i), 8); }).join('') : ''], ['p', 'sel', r(q, 5)], ['p', 'hov', hov ? r(hov, 2) : ''], ['p', 'cur', cur ? r(stop1(cur), 3) : ''], ['p', 'lab', t ? rect(X - tl / 2, Y + 9, tl, 18) : ''], ['t', 'lb', 'm', r1(X), r1(Y + 22), t]); top.write([L]);
  }
  // ── the key of a colour mode: over the quietest corner of what is in sight ──
  function cardAt(x, k) { var c = ins.card, i, l = []; if (c) for (i = 0; i < 9; i++) l.push({ x: x[0] + (c.x - ins.left) / k, y: x[1] + (c.y - ins.top) / k, w: c.w / k, h: c.h / k }); return l; }      // an open card, as something nothing may stand under
  function putKey(t, same) {
    if (!same) { tKey = t; keyDue = false; } var m = keyMode(), v = last; if (!m || full || !vb || !layers) { if (keyBx) { keyBx = null; cor.write([[]]); corner.setAttribute('style', 'display:none'); } return; }
    var q, w, h1; function put1() { corner.setAttribute('viewBox', '0 0 ' + r1(w) + ' ' + r1(h1)); corner.setAttribute('style', 'left:' + keyBx.x + 'px;top:' + keyBx.y + 'px;width:' + r1(w) + 'px;height:' + r1(h1) + 'px'); }
    if (m === 'signs' && same && keyBx && keyBx.m === m) return;
    if (m === 'signs' && signAt) { q = rowsOf(v, signAt === 'band'); w = q.w + 16; h1 = q.h + 14; keyBx = { x: signAt === 'band' ? Math.round(W - ins.right - w - 4) : ins.left + 4, y: Math.round(signAt === 'band' ? ins.top - h1 - 2 : H - ins.bottom + 3), w: w, h: h1, over: 0, q: q }; put1(); }
    else if (!same || !keyBx) { var b = room(), k = scale(), x = win(), g = keyPlace(v, m, say, A, layers, [x[0] + 4 / k, x[1] + 4 / k, b[0] / k - 8 / k, b[1] / k - 8 / k], x[0], x[1] + b[1] / k, cardAt(x, k), k, seenF), p; if (!g) return; q = g.q; p = g.p; w = q.w + 16; h1 = q.h + 14; keyBx = { x: Math.round(ins.left + (p[0] - x[0]) * k + 3), y: Math.round(ins.top + (p[1] - x[1]) * k + 3), w: w, h: h1, over: p[2], q: q }; put1(); }
    else { w = keyBx.w; h1 = keyBx.h; q = m === 'fluid' ? keyBx.q : keyBox(v, m, say, A, w - 16); if (keyBx.m !== m || q.w > w - 15 || (m === 'fluid' && fluidsOf(v, A, seenF).length > q.n)) { keyDue = true; tKey = 0; } } keyBx.m = m;
    cor.write([[['p', 'lab', rect(0.6, 0.6, w - 1.2, h1 - 1.2)]].concat(q.draw(8, 7))]);
  }
  // ── the list beside what the pointer rests on, the keyboard has reached or, without a page that opens cards, the item that is marked ──
  // → {tag, name, rows: [label, text, status], foot}
  function about(q, key) {
    var v = last, T = R.TABLE, fmt = o.fmt, out = { tag: '', name: '', rows: [], foot: '' }, x, d, ref = ''; function row(l, t, s) { if (t !== '' && t !== null && t !== undefined) out.rows.push([l, t, s || 'ok', ref]); }
    function soft(t, first) { t = t.replace(/\b[A-Z]+\b(?!-\d)/g, function (w) { return w.toLowerCase(); }); return first ? t.charAt(0).toUpperCase() + t.slice(1) : t; }      // capitals to small letters, tags stay
    function lists(l, from) { l.forEach(function (r) { if (r.kind === 'limit' && r.status === 'ok') return; if (from && (r.kind === 'valve' || r.kind === 'run' || r.label === 'Taken out') && r.kind !== 'word') return; if (r.v === null && r.q === 'none') return; ref = r.ref || ''; row(r.label, R.rowText(r, fmt).replace('average, 10 min', 'average'), r.q === 'stale' ? 'warn' : r.q === 'bad' ? 'alarm' : r.status); }); }
    if (q.line) { var id = q.line, l = v.lines[id], u = l && l.run ? v.runs[l.run] : null; if (!l) return null; out.tag = u && v.src === 'sim' ? 'Line ' + u.no : 'Line'; out.name = T.lines[id].name; lists(R.rows(v, 'seg:' + id)); if (l.st === 'flow' || l.st === 'still') { row('Pressure', l.P === null ? '' : R.numText(l.P, 'pressureG', fmt)); row('Temperature', l.T === null ? '' : R.numText(l.T, 'temperature', fmt)); } return out; }
    // what a click works, in the words of the rig view; after a trip the button at the ESD station takes the trip back, the valve itself says where
    function does(id, t) { var a = R.actions(v, id).filter(function (x) { return x.act.type === t.type && x.act.idx === t.idx && x.act.leg === t.leg; })[0]; return a ? (key ? 'Enter: ' : 'Click: ') + a.label + (/^(esd-trip|dump|ckleg)$/.test(t.type) ? ', asks first' : '') : ''; }
    function reset() { var a = o.onPick && o.onAction ? R.actions(v, 'esd')[0] : null; return a && a.act.type === 'esd-reset' ? a.label + (A.acts.some(function (x) { return x.act.type === 'esd-reset'; }) ? ': ESD station, or its card' : ': on its card') : ''; }
    if (q.valve) { x = v.valves[q.valve]; d = T.valves[q.valve]; if (!x) return null; out.tag = x.tag || d.name.charAt(0).toUpperCase() + d.name.slice(1); out.name = x.tag ? d.name : ''; row('State', x.sim ? soft(R.valveText(x, fmt), true) : 'not simulated', x.status); if (d.line && v.lines[d.line]) row('Line', R.SHOWN.line[v.lines[d.line].st]);
      if (q.act && o.onAction) out.foot = does(d.item, q.act); if (q.valve === 'sdv101' && !q.act) out.foot = reset(); return out; }
    if (q.tag && !T.reads[q.tag] && (x = v.trips[q.tag])) { d = T.trips[q.tag]; out.tag = q.tag; out.name = { trip: 'trip switch', alarm: 'alarm', relief: 'relief valve' }[x.does]; var s = v.tags[q.tag] || 'ok', by = v.interlocks.filter(function (i) { return i.causes.indexOf(q.tag) >= 0; }); row('Reads', R.tripText(x, fmt) + (x.from ? ', ' + x.from : '')); row(x.does === 'trip' ? 'Trips at' : x.does === 'relief' ? 'Lifts at' : 'Alarm at', R.limitText(x, fmt)); row('Shuts', by.map(function (i) { return i.acts.map(function (a) { return v.valves[a].tag; }).join(', '); }).join(', ').split(', ').filter(function (a, i, l) { return a && l.indexOf(a) === i; }).join(', ')); row('Interlock', by.map(function (i) { return i.no; }).join(', ')); Object.keys(v.trips).forEach(function (g) { var c = v.trips[g]; if (g !== q.tag && c.cause && T.trips[g].item === d.item && g.charAt(0) === q.tag.charAt(0)) row(g, 'shut the well in', 'alarm'); }); row('State', x.cause ? 'shut the well in' : x.latched ? 'latched until reset' : s === 'ok' ? 'normal' : R.statusText(s).toLowerCase(), x.cause ? 'alarm' : s); return out; }
    if (q.tag && (x = v.loops[q.tag])) { d = v.valves[x.valve]; out.tag = q.tag; out.name = 'controller'; row('Reads', x.v === null ? '' : R.numText(x.v, x.cat, fmt) + (x.from ? ', ' + x.from : '')); row('Works', R.loopText(q.tag, x, fmt)); if (d) row('Moves', d.tag + ', ' + soft(R.valveText(d, fmt)), d.status); return out; }
    if (q.tag && (x = Object.keys(T.instruments).map(function (k) { return T.instruments[k]; }).filter(function (i) { return i.tag === q.tag; })[0])) { out.tag = q.tag; out.name = { orifice: 'orifice meter', meter: 'meter', insertion: 'insertion meter', gauge: 'level gauge' }[x.kind] || ''; x.reads.forEach(function (r) { if (v.reads[r]) lists([{ kind: 'read', label: T.reads[r].label, v: v.reads[r].v, cat: v.reads[r].cat, note: v.reads[r].note, q: v.reads[r].q, status: 'ok' }]); }); if ((d = v.trips[q.tag])) row('Line pressure', R.tripText(d, fmt), v.tags[q.tag]); if ((d = v.tags[q.tag]) && d !== 'ok') row('State', R.statusText(d).toLowerCase(), d); return out; }
    x = v.items[q.id]; if (!x) return null; out.tag = x.tag; out.name = x.name; if (v.src === 'live' && !x.linked) row('Modbus data', 'not linked'); var A1 = v.alarms.filter(function (a) { return a.item === q.id && (a.st === 'alarm' || a.st === 'warn'); })[0]; if (A1) row(R.statusText(A1.st), A1.why ? A1.why.charAt(0) + A1.why.slice(1).toLowerCase() : A1.tag !== x.tag ? A1.tag : 'see the alarm list', A1.st); lists(R.rows(v, q.id), true); if (q.id === 'esd') out.foot = reset(); return out;
  }
  function put(e, t) { if (e.firstChild.nodeValue !== t) e.firstChild.nodeValue = t; }
  function sty(e, k, t) { if (e['_' + k] !== t) { e['_' + k] = t; e.setAttribute(k, t); } }
  function hidePop() { rest = null; if (shown1) { shown1 = null; sty(pop.box, 'class', 'pid-pop'); } }
  function showPop(q) {
    var c = vb && last ? about(q, q.key) : null; if (!c || !c.tag) { hidePop(); return; } shown1 = q; var b = room(), most = b[0] < 500 ? 6 : b[1] < 500 ? 9 : pop.rows.length; if (c.rows.length > most) c.rows = c.rows.filter(function (r) { return !/^(sep\.sp|sep\.tres|gor1|gor2|gl\.p|t20[12]\.sp|tot\..*|ck\.other|ck\.jt|ck2\.jt)$/.test(r[3]); }); var n = Math.min(most, c.rows.length), wl = 0, wr = 0, i, X = ins.left, Y = ins.top;
    for (i = 0; i < pop.rows.length; i++) { var r = pop.rows[i], a = i < n ? c.rows[i] : null; sty(r.row, 'class', a ? 'r' + (a[2] === 'ok' ? '' : ' s-' + a[2]) : 'x'); if (a) { put(r.l, a[0]); put(r.v, a[1]); wl = Math.max(wl, tw(a[0], 11.5)); wr = Math.max(wr, tw(a[1], 11.5, true)); } }
    put(pop.tag, c.tag); put(pop.name, c.name); put(pop.foot, c.foot); sty(pop.foot, 'class', c.foot ? 'f' : 'x');
    var w = Math.ceil(Math.min(b[0] - 8, 340, Math.max(tw(c.tag, 12.5, true) + (c.name ? tw(c.name, 11.5) + 10 : 0), wl + wr + 18, tw(c.foot, 11.5)) + 22)), h1 = 30 + n * 16 + (c.foot ? 21 : 0) + (n ? 5 : 0), k = scale(), x = win(), L = (q.x - x[0]) * k, T1 = (q.y - x[1]) * k, W1 = q.w * k, H1 = q.h * k, m = 10, cd = ins.card, best = null;
    [[L + W1 + m, T1 + H1 / 2 - h1 / 2], [L - w - m, T1 + H1 / 2 - h1 / 2], [L + W1 / 2 - w / 2, T1 + H1 + m], [L + W1 / 2 - w / 2, T1 - h1 - m]].forEach(function (p, i) { var px = clamp(p[0], 4, Math.max(4, b[0] - w - 4)), py = clamp(p[1], 4, Math.max(4, b[1] - h1 - 4)), ox = Math.min(px + w, L + W1) - Math.max(px, L), oy = Math.min(py + h1, T1 + H1) - Math.max(py, T1), c0 = cd && Math.min(px + X + w, cd.x + cd.w) > Math.max(px + X, cd.x) && Math.min(py + Y + h1, cd.y + cd.h) > Math.max(py + Y, cd.y), cost = (ox > 0 && oy > 0 ? 500 + ox * oy * 0.01 : 0) + (c0 ? 3000 : 0) + i; if (!best || cost < best[0]) best = [cost, px, py]; });
    sty(pop.box, 'style', 'left:' + Math.round(best[1] + X) + 'px;top:' + Math.round(best[2] + Y) + 'px;width:' + w + 'px;height:' + h1 + 'px'); sty(pop.box, 'class', 'pid-pop on');
  }
  // without a page that opens cards the marked item keeps its list open
  function pinned() { if (o.onPick || !sel || !A) return; var p = spot(sel); if (p) showPop(p); }
  // ── what screen readers find: one part for every item and every valve that can be worked, with its state; it lies over its place on the sheet ──
  function name(t, now1) {
    var l = stops(), sig = l.map(function (q) { return q.ref; }).join(), at1 = geo + sig, i, e; if (!now1 && sig === parts.sig && at1 === parts.at && t - tName < 2000) return; tName = t; parts.sig = sig;
    while (parts.list.length < l.length) { e = doc.createElement('div'); e.id = parts.id + parts.list.length; e.setAttribute('role', 'button'); e.setAttribute('tabindex', '-1'); parts.box.appendChild(e); parts.list.push(e); }
    for (i = 0; i < parts.list.length; i++) { e = parts.list[i]; var q = l[i]; sty(e, 'data-wsv', q ? q.ref : ''); if (at1 !== parts.at) sty(e, 'style', q ? 'left:' + r1(q.p.x) + 'px;top:' + r1(q.p.y) + 'px;width:' + r1(q.p.w) + 'px;height:' + r1(q.p.h) + 'px' : 'display:none'); if (q) sty(e, 'aria-label', R.say(last, q.ref, o.fmt)); }
    parts.at = at1; active();
  }
  function active() { var k = cur ? stops().map(function (q) { return q.ref; }).indexOf(cur) : -1; if (k >= 0) sty(root, 'aria-activedescendant', parts.id + k); else if (root['_aria-activedescendant']) { root['_aria-activedescendant'] = ''; root.removeAttribute('aria-activedescendant'); } }
  function partClick(e) { var r = e.target && e.target.getAttribute && e.target.getAttribute('data-wsv'), p = r && A ? stop1(r) : null; if (p) work(p, 'key'); }
  function fmtOf(x, c) { return o.fmt(x, c); }
  // a valve, a line or an item in another state is drawn at once (10 times a second at most); openings, levels and readings are numbers (4 times a second)
  function turned(a, b, d) { function st(k) { return function (id) { return !a[k][id] || !b[k][id] || a[k][id].st !== b[k][id].st || a[k][id].status !== b[k][id].status; }; } return d.key || d.sizes || d.alarms || d.items.length > 0 || d.valves.some(st('valves')) || d.lines.some(st('lines')); }
  function report() {
    var live = o.getLive ? o.getLive() : null, v = R.view(live ? null : o.getState(), live ? { live: live } : undefined), s = sheet(v, say, { at: clock(), mode: mode() }), c = doc.createElement('canvas'); c.width = RW; c.height = RH; toCanvas(c, s, RW / s.w); return c.toDataURL('image/png');
  }
  function tell(t, ms) { if (!hint) return; if (hint.firstChild.nodeValue !== t || !hintT) { var w = tw(t, 12) + 22, b = room(), k = vb ? scale() : 1, x = vb ? win() : [0, 0], p = vb && layers ? quiet(layers, A, [x[0], x[1], b[0] / k, b[1] / k], w / k, 28 / k, x[0] + (b[0] - w) / 2 / k, x[1] + (b[1] - 40) / k, cardAt(x, k)) : null; hint.setAttribute('style', p ? 'left:' + Math.round(ins.left + (p[0] - x[0]) * k) + 'px;bottom:auto;top:' + Math.round(ins.top + (p[1] - x[1]) * k) + 'px' : ''); } if (hint.firstChild.nodeValue !== t) hint.firstChild.nodeValue = t; hint.setAttribute('class', 'pid-hint on'); hintT = now() + (ms || 1500); }
  function quietHint() { if (hintT && now() > hintT) { hintT = 0; hint.setAttribute('class', 'pid-hint'); } }
  // ── what is under the pointer: valves that can be worked before instruments, instruments before items, the smaller first ──
  function unit(e) { var b = svg.getBoundingClientRect(), w = win(), s = scale(); return [w[0] + (e.clientX - b.left) / s, w[1] + (e.clientY - b.top) / s, e.clientX - b.left, e.clientY - b.top]; }
  function under(l, X, Y) { var best = null; l.forEach(function (p) { if (X >= p.x && X <= p.x + p.w && Y >= p.y && Y <= p.y + p.h && (!best || p.w * p.h < best.w * best.h)) best = p; }); return best; }
  // a finger needs 44 px: the nearest target of that size
  function wide(l, X, Y, m) { var best = null, d0 = 1e9; l.forEach(function (p) { var dx = Math.abs(X - p.x - p.w / 2), dy = Math.abs(Y - p.y - p.h / 2); if (dx > Math.max(p.w / 2, m) || dy > Math.max(p.h / 2, m)) return; var d = Math.max(0, dx - p.w / 2) + Math.max(0, dy - p.h / 2) + (dx + dy) * 0.01; if (d < d0) { d0 = d; best = p; } }); return best; }
  function valveAt(X, Y) { var b = under(A.boxes.filter(function (q) { return !!R.TABLE.valves[q.id]; }), X, Y); if (!b) return null; var d = R.TABLE.valves[b.id]; return { id: d.item, tag: d.tag || '', valve: b.id, x: b.x, y: b.y, w: b.w, h: b.h }; }
  function pipeAt(X, Y, m) { var best = null, d0 = m; Object.keys(A.route).forEach(function (id) { var p = A.route[id]; for (var i = 1; i < p.length; i++) { var a = p[i - 1], b = p[i], dx = Math.max(Math.min(a[0], b[0]) - X, 0, X - Math.max(a[0], b[0])), dy = Math.max(Math.min(a[1], b[1]) - Y, 0, Y - Math.max(a[1], b[1])), d = dx + dy; if (d < d0 - 0.01 || (best && d <= d0 + 0.01 && last.lines[id].st === 'flow' && last.lines[best].st !== 'flow')) { d0 = d; best = id; } } }); return best ? { id: 'seg:' + (last.lines[best].run && last.runs[last.lines[best].run] ? last.lines[best].run : best), line: best, x: X, y: Y, w: 0, h: 0 } : null; }
  function core(p, X, Y) { return Math.abs(X - p.x - p.w / 2) <= p.w / 6 && Math.abs(Y - p.y - p.h / 2) <= p.h / 6; }
  function what(X, Y, touch) {
    if (!A) return null; var acts = o.onAction ? A.acts || [] : [], a = under(acts, X, Y), i = under(A.insts || [], X, Y), p = under(A.picks, X, Y), k = scale(); if (!touch || a) return a || i || p || valveAt(X, Y) || pipeAt(X, Y, 5 / k); if (p && core(p, X, Y)) return p;
    var m = 22 / k; return i || wide(acts, X, Y, m) || p || wide(A.insts || [], X, Y, m) || wide(A.picks, X, Y, m) || pipeAt(X, Y, 16 / k);
  }
  function valveOf(t) { if (t.valve || !t.act) return t; var c = {}, k; for (k in t) c[k] = t[k]; c.valve = t.name || 'sdv101'; return c; }
  function send(a, via) { var c = {}, k; for (k in a) c[k] = a[k]; c.via = via; o.onAction(c); }
  function work(t, via) {
    hidePop(); if (t && t.line) { var q = pipe === t.id ? null : t.id; if (o.onPick) o.onPick(null, { line: t.line }); else if (canPick) h.select(null); pipe = q; mark(); return; } if (pipe) { pipe = null; mark(); }
    if (t && t.act && o.onAction) { if (via === 'key' && t.name) told = { id: t.name, st: last.valves[t.name] && last.valves[t.name].st }; send(t.act, via); } else if (o.onPick) o.onPick(t ? t.id : null, t && t.tag ? { tag: t.tag } : undefined); else if (canPick) h.select(t && (t.id !== sel || t.tag || t.valve) ? t.id : null);
  }
  function click(u, type) {
    var t = now(), dbl = t - lastClick.t < 300 && Math.abs(u[2] - lastClick.x) + Math.abs(u[3] - lastClick.y) < 14, w = what(u[0], u[1], type === 'touch'); lastClick = { t: dbl ? -1e9 : t, x: u[2], y: u[3] };
    if (dbl && !(w && w.act && o.onAction)) { if (w) h.focus(w.id); else h.view('overview'); return; }
    var ft = pages && z === 1 && A.page && A.page.feet ? A.page.feet.filter(function (f) { return u[0] >= f.x && u[0] <= f.x + f.w && u[1] >= f.y && u[1] <= f.y + f.h; })[0] : null; if (ft && page(ft.to)) return;      // the line at the foot: a tap goes to that page
    work(w, type === 'touch' ? 'touch' : 'mouse');
  }
  function shift(dx, dy) { if (!vb || !loose()) return; off = [0, 0]; own = true; var s = scale(), w = win(); cx = clamp((w[0] - dx / s + w[2] / 2) / vb[0], 0, 1); cy = clamp((w[1] - dy / s + w[3] / 2) / vb[1], 0, 1); w = win(); if (w[2] < vb[0]) cx = (w[0] + w[2] / 2) / vb[0]; if (w[3] < vb[1]) cy = (w[1] + w[3] / 2) / vb[1]; keepGeo(); setBox(); }
  function ownTag(v) { return 'own' + ax + (pages ? 'p' : '') + '|' + (full ? 0 : Math.round(reach(v) * 1000)); }
  function keepGeo() { var i = geo.lastIndexOf(','); if (geo.slice(i + 1, i + 4) !== 'own' && last) geo = geo.slice(0, i + 1) + ownTag(last); }          // moved by hand: the arrangement stays as it is
  // zoom to the point px, py of the box: the item that lies there stays under it, also when the sheet arranges itself again
  function zoomAt(f, px, py) {
    if (!vb || !A || !last) return; var b = room(); if (px === undefined) { px = b[0] / 2; py = b[1] / 2; } var w = win(), s = scale(), X = w[0] + px / s, Y = w[1] + py / s, near = null, dn = 1e9, z1 = clamp(z * f, 1, 8); if (f < 1 && z * f <= 1.001) { h.view('overview'); return; }
    A.picks.forEach(function (p) { var d = Math.max(p.x - X, 0, X - p.x - p.w) + Math.max(p.y - Y, 0, Y - p.y - p.h) + p.w * p.h * 1e-6; if (d < dn) { dn = d; near = p; } }); var rx = near ? (X - near.x) / near.w : 0, ry = near ? (Y - near.y) / near.h : 0, fx = X / vb[0], fy = Y / vb[1], id = near && near.id;
    off = [0, 0]; own = true; z = z1; draw(); var p1 = spot(id), s1 = scale(); X = p1 && Math.abs(rx - 0.5) < 4 ? p1.x + rx * p1.w : fx * vb[0]; Y = p1 && Math.abs(ry - 0.5) < 4 ? p1.y + ry * p1.h : fy * vb[1]; cx = (X - px / s1 + b[0] / s1 / 2) / vb[0]; cy = (Y - py / s1 + b[1] / s1 / 2) / vb[1]; shift(0, 0); setBox(); mark();
  }
  // ── pointer, wheel, keys ──
  function gap() { var k = Object.keys(ptr), a = ptr[k[0]], b = ptr[k[1]]; return [Math.max(20, Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2))), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  function down(e) { glide = null; if (over || (e.pointerType === 'mouse' && e.button !== 0)) return; var u = unit(e); ptr[e.pointerId] = [u[2], u[3]]; try { svg.setPointerCapture(e.pointerId); } catch (x) {} engaged = now(); var two = Object.keys(ptr).length > 1; press = { x: u[2], y: u[3], x0: u[2], y0: u[3], drag: two, two: two ? gap() : null, touch: e.pointerType === 'touch' }; if (cur) { cur = null; mark(); active(); } if (o.onPick || pipe || !sel) hidePop(); }
  function move(e) {
    if (over || !vb) return; var u = unit(e); if (!ptr[e.pointerId] || !press) { if (e.pointerType === 'mouse') hover(u); return; } ptr[e.pointerId] = [u[2], u[3]]; engaged = now();
    if (Object.keys(ptr).length > 1) { var g = gap(), p = press.two; if (p) { shift(g[1] - p[1], g[2] - p[2]); if (Math.abs(g[0] / p[0] - 1) > 0.02) { zoomAt(g[0] / p[0], g[1], g[2]); press.two = g; } else press.two = [p[0], g[1], g[2]]; } else press.two = g; press.drag = true; return; }
    if (!press.drag && Math.abs(u[2] - press.x0) + Math.abs(u[3] - press.y0) < (press.touch ? 9 : 4)) return; press.drag = true; shift(u[2] - press.x, u[3] - press.y); press.x = u[2]; press.y = u[3]; if (hov) { hov = null; mark(); } if (!shown1 || o.onPick) hidePop();
  }
  function up(e) { if (!ptr[e.pointerId]) return; var u = unit(e), was = press; delete ptr[e.pointerId]; var n = Object.keys(ptr); if (n.length) { var k = ptr[n[0]]; press = { x: k[0], y: k[1], x0: k[0], y0: k[1], drag: true, two: null, touch: true }; return; } press = null; if (e.type === 'pointerup' && was && !was.drag) click(u, e.pointerType); else if (was && was.drag && pages) settle(u[2] - was.x0); }
  function letGo() { ptr = {}; press = null; }
  // on a phone the sheet settles on a whole page: the nearest one, or the next one in the direction of a swipe of more than 40 px. It glides there in the pictures that follow
  function page(i) { var n = A && A.page && pages && z === 1 && !full ? A.page.n : 0; if (!n) return false; glide = (clamp(i, 0, n - 1) + 0.5) / n; own = true; if (calm) slide(); return true; }
  function settle(dx) { var n = A && A.page ? A.page.n : 0, c = cx * n - 0.5; page(dx < -40 ? Math.ceil(c - 0.02) : dx > 40 ? Math.floor(c + 0.02) : Math.round(c)); }
  function slide() { if (calm || Math.abs(glide - cx) < 0.004) { cx = glide; glide = null; } else cx += (glide - cx) * 0.3; setBox(); }
  function hover(u) { var t = now(); if (t - tHov < 60) return; tHov = t; var w = what(u[0], u[1]), can = w && ((w.act && o.onAction) || canPick || w.line) ? w : null, more = w && w.act ? w : (!w || w.line ? null : valveAt(u[0], u[1])) || w, k = more ? (more.valve || more.name || '') + (more.tag || '') + (more.line || '') + more.id : '';
    if (w && w.line && w.id === pipe) k = ''; if (k !== (rest ? rest.k : '')) { if (o.onPick || !sel) hidePop(); rest = k && !(sel && o.onPick && more.id === sel && !more.act && !more.valve && !more.tag) ? { k: k, t: t, q: valveOf(more) } : null; }
    root.style.cursor = can ? 'pointer' : loose() ? 'grab' : 'default'; if ((can && can.id + can.x) !== (hov && hov.id + hov.x)) { hov = can; mark(); } }
  function leave() { if (hov) { hov = null; mark(); } hidePop(); pinned(); }
  function wheel(e) { if (over || !vb) return; if (!(now() - engaged < 4000 || max || e.ctrlKey)) { tell('Click the picture first, or hold Ctrl, to zoom with the wheel'); return; } e.preventDefault(); engaged = now(); var d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1) * (e.ctrlKey ? 3 : 1), u = unit(e); zoomAt(Math.exp(-clamp(d, -400, 400) * 0.0012), u[2], u[3]); }
  // the stops of the keyboard: every item, and every valve that can be worked. A stop is known by its name, so it stays when the sheet arranges itself again
  function stops() { return A.picks.map(function (p) { return { ref: p.id, p: p }; }).concat(o.onAction ? (A.acts || []).filter(function (a, i, l) { return a.name && l.findIndex(function (q) { return q.name === a.name; }) === i; }).map(function (a) { return { ref: 'v:' + a.name, p: a }; }) : []); }
  function stop1(ref) { var s = stops().filter(function (q) { return q.ref === ref; })[0]; return s ? s.p : null; }
  function go(dx, dy) {
    var l = stops(), a = cur && stop1(cur), best = null, c1 = 1e9; if (!a) best = l.filter(function (q) { return q.ref === sel; })[0] || l[0]; else { var X = a.x + a.w / 2, Y = a.y + a.h / 2; l.forEach(function (q) { var ex = q.p.x + q.p.w / 2 - X, ey = q.p.y + q.p.h / 2 - Y, al = ex * dx + ey * dy, pe = Math.abs(ex * dy) + Math.abs(ey * dx), k = al + 2.2 * pe + (q.ref.slice(0, 2) === 'v:' ? 40 : 0); if (q.ref !== cur && al > 4 && k < c1) { c1 = k; best = q; } }); }
    if (!best) return; cur = best.ref; var w = win(), p = best.p; if (loose() && (p.x < w[0] || p.y < w[1] || p.x + p.w > w[0] + w[2] || p.y + p.h > w[1] + w[3])) { own = true; keepGeo(); cx = (p.x + p.w / 2) / vb[0]; cy = (p.y + p.h / 2) / vb[1]; setBox(); } mark(); name(now(), true); showPop(keyed(best.p));
  }
  function keyed(p) { var c = valveOf(p), q = {}, k; for (k in c) q[k] = c[k]; q.key = true; return q; }
  function speak(t) { if (voice.firstChild.nodeValue !== t) voice.firstChild.nodeValue = t; }
  function key(e) {
    var k = e.key, on = true, way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; if (over || !A || e.altKey || e.metaKey || (e.ctrlKey && k !== '+' && k !== '-')) return;
    if (way && e.shiftKey) shift(-60 * way[0], -60 * way[1]); else if (way) go(way[0], way[1]); else if ((k === 'Enter' || k === ' ') && cur) { if (!e.repeat) work(stop1(cur), 'key'); } else if (k === '+' || k === '=') zoomAt(1.18); else if (k === '-' || k === '_') zoomAt(1 / 1.18);
    else if (k === 'Escape' && pipe) { pipe = null; mark(); } else if (k === 'h' || k === 'H') h.view('overview'); else { var m = MENU.filter(function (q) { return q[2] === k; })[0]; if (m) h.view(m[0]); else on = false; } if (on) { e.preventDefault(); e.stopPropagation(); engaged = now(); }
  }
  function gone() { if (cur) { cur = null; mark(); active(); } hidePop(); pinned(); }
  var EV = null;
  var MENU = [['overview', 'Overview', '0'], ['wellhead', 'Wellhead & Choke', '1'], ['separator', 'Separator', '2'], ['tanks', 'Tanks', '3'], ['flare', 'Flare', '4'], ['process', 'Process', '5']];
  // go close to some items: at least as close as all texts need
  function near(ids) {
    if (over || !A || !last) return false; ids = ids.filter(spot); if (!ids.length) return false; own = true; off = [0, 0]; if (shown1 && ids.indexOf(shown1.id) < 0) hidePop();
    if (!full) { var b = room(), n = need(last), i, q, w; z = Math.max(z, clamp(Math.max(n.w / b[0] / ax, n.h / b[1]), 1.4, 6)); draw(); for (i = 0; i < 4 && (ids.length === 1 || pages); i++) { q = around(ids.map(area)); w = win(); if ((q.w <= w[2] && q.h <= w[3]) || z <= 1) break; z = Math.max(1, z * Math.min(w[2] / q.w, w[3] / q.h) * 0.98); draw(); } } else z = Math.max(z, 1.8);
    centre(ids); keepGeo(); if (sel && ids.indexOf(sel) >= 0) clear(); else setBox(); mark(); return true;
  }
  var h = {
    stats: stats, caps: { live: true, views: MENU, overlays: ['phase'].concat(Object.keys(MODES)), labels: ['all', 'equip', 'off'], quality: ['auto'], orbit: false, zoom: true, options: [['sheet', 'Sheet', false], ['fluids', 'Fluids in colour', false], ['legend', 'Legend in the picture', true]], shows: [] },
    frame: function (state, seconds, live) {
      if (over || paused) return; var t = now(); if (glide !== null) slide(); quietHint(); if (rest && !shown1 && !press && t - rest.t >= 120) showPop(rest.q); if (flash && t > flash.t) { flash = null; mark(); } if (keyDue && t - tKey > 250) putKey(t); if (!dirty && t - tV < 100) return; tV = t;
      var v = R.view(live ? null : state, live ? { live: live } : undefined), d = last ? R.diff(last, v) : null; if (d && !d.any && !dirty) return;
      if (d && !dirty && t - tN < 250 && !turned(last, v, d)) return;
      if (d && !calm && !d.key && last.src === v.src) { var nu = Object.keys(v.items).filter(function (id) { return v.items[id].status === 'alarm' && last.items[id].status !== 'alarm' && v.items[id].draw !== 'absent'; }); if (nu.length) flash = { ids: nu, t: t + 600 }; }
      last = v; tN = t; draw(); if (told && last.valves[told.id] && last.valves[told.id].st !== told.st) { speak(R.say(last, 'v:' + told.id, o.fmt)); told = null; }
      if (o.onStats && t - tStat >= 1000) { tStat = t; o.onStats(stats); }
    },
    setPaused: function (b) { paused = !!b; letGo(); if (b && pop) { hidePop(); flash = null; } if (!b) { tV = -1e9; dirty = true; } }, resize: function () { if (over || !el.clientWidth || !el.clientHeight) return; if (el.clientWidth === W && el.clientHeight === H) return; W = el.clientWidth; H = el.clientHeight; place(); },
    setInsets: function (i) { if (over || !i) return; base = { top: +i.top || 0, bottom: +i.bottom || 0, left: +i.left || 0, right: +i.right || 0, card: i.card || null, band: +i.band || 0 }; setFoot(foot); keyDue = true; place(); if (A) clear(); }, setInteraction: function (i) { var m = !!(i && i.max); if (m === max) return; max = m; if (!m) refused = false; if (svg) { dress(); if (last) draw(); } },
    select: function (id) { if (over) return; sel = id || null; if (id) pipe = null; if (A) { clear(); mark(); if (o.onPick ? shown1 && (!shown1.key || shown1.id !== sel) : !sel) hidePop(); pinned(); } },
    focus: function (id) { return near([String(id)]); },
    view: function (n) { if (over) return false; if (VIEWS[n]) return near(VIEWS[n]); if (n !== 'overview') return false; own = pages = false; z = ax = 1; cx = cy = 0.5; off = [0, 0]; geo = ''; if (last) draw(); return true; },
    fit: function () { if (over) return false; pages = false; z = ax = 1; cx = cy = 0.5; off = [0, 0]; own = true; if (last) draw(); setBox(); mark(); return true; }, zoomBy: function (f) { if (over || !vb || !(f > 0)) return false; zoomAt(f); return true; },
    setOverlay: function (m) { if (over) return false; overlay = MODES[m] ? m : 'phase'; keyDue = true; tKey = 0; if (last) draw(); return true; }, setLabels: function (m) { if (over) return false; m = step(m); if (m === labels) return true; labels = m; if (!full) anew(); place(); return true; }, setQuality: function () { return false; }, setAutoOrbit: function () { return false; }, setOption: function (n, x) {
      if (over) return false; if (n === 'fluids' || n === 'legend') { if (n === 'fluids') { fluids = !!x; seenF = {}; } else keyOn = x ? 'asked' : ''; keyDue = true; tKey = 0; if (last) draw(); return true; }
      if (n !== 'sheet') return false; asked = !!x; refused = !x && max; hintT = hintT && 1; place(); return true; }, setReducedMotion: function (b) { calm = !!b; if (root) sty(root, 'data-wsv-calm', calm ? '1' : '0'); if (calm && flash) { flash = null; mark(); } },
    refreshUnits: function () { if (over) return; dirty = keyDue = true; tKey = 0; if (last) draw(); }, snapshot: function () { return over ? null : car.snapshot(); },
    legend: function () {
      var m = mode(), sc = MODES[m] && last ? R.scaleKey(last, m, { fmt: o.fmt, fmtParts: o.fmtParts, units: o.units }) : null, C = R.COLOURS, g = [{ label: 'Heavy line with filled arrow: flowing', sign: '➤' }, { label: 'Thin line with open arrow: no flow now', sign: '▷' }, { label: 'White valve: open', sign: '▷◁' }, { label: 'Dark valve: shut', sign: '▶◀' }], v = last; if (!v || v.src === 'sim') g.push({ label: 'Grey valve: not simulated', sign: '▷◁' }); else g.push({ label: 'Dashed line: not measured', sign: '╌' }, { label: 'Grey item: no linked reading', sign: '○' });
      if (v) v.interlocks.forEach(function (q) { var a = q.acts.map(function (x) { return v.valves[x].tag; }).join(', '); g.push({ label: q.does === 'swap' ? q.side + ', side being filled ' + (q.limit === null ? 'at its mark' : 'at ' + o.fmt(q.limit, 'percent')) + ': ' + a + ' change over' : q.causes.join(', ') + (q.button ? ', ESD button' : '') + ': ' + (q.id.slice(0, 2) === 'll' && v.interlocks.some(function (s) { return s.id === 'swap' + q.id.slice(2); }) ? 'the other side, or ' : '') + a + ' shut', sign: '◇ ' + q.no }); });
      var P = paint(), pt = function (x) { var p = sc && sc.r ? o.fmtParts(x, sc.cat) : { v: '0', u: '' }; return p; }, num = function (x) { var c = say.units && say.units.conv ? say.units.conv(x, sc.cat) : null; return c && isFinite(c.value) ? c.value : x; };       // the number itself, never read back from a text
      var sv = m === 'fluid' && v ? fluidsOf(v, A, seenF).map(function (q) { return { label: q[1], color: P['hs-' + q[0]] }; }) : [{ label: 'Oil in a vessel', color: LOOK.oil[2] }, { label: 'Water in a vessel', color: LOOK.water[2] }];
      return { mode: overlay, title: sc ? sc.title : m ? 'Fluids' : '', min: sc && sc.r ? num(sc.r[0]) : 0, max: sc && sc.r ? num(sc.r[1]) : 0, unit: sc && sc.r ? pt(sc.r[0]).u : '', minText: sc ? sc.min : '', maxText: sc ? sc.max || (sc.r ? o.fmt(sc.r[1], sc.cat) : '') : '', marks: sc ? sc.marks : [], stops: sc ? C.scales[overlay].map(function (q) { return { t: q[0], color: paler(q[1], PALE) }; }) : [], services: sv, signs: g, shown: full || !!keyMode(), fixed: full };
    },
    dispose: function () { if (over) return; over = true; if (EV) EV.forEach(function (q) { if (q[0] && q[0].removeEventListener) q[0].removeEventListener(q[1], q[2], q[3] || false); }); if (ro) ro.disconnect(); if (car) car.end(); if (root && root.parentNode) root.parentNode.removeChild(root); root = svg = scr = low = top = hint = voice = last = A = pop = parts = corner = cor = layers = shown1 = rest = flash = null; }
  };
  Object.defineProperty(h, 'disposed', { get: function () { return over; } }); Object.defineProperty(h, 'compilePending', { get: function () { return 0; } }); Object.defineProperty(h, 'plan', { get: function () { return A; } }); Object.defineProperty(h, 'window', { get: function () { return vb && { box: win(), sheet: vb, scale: scale(), zoom: z, off: off, full: full, key: keyBx }; } });
  function dress() { var s = 'left:' + ins.left + 'px;top:' + ins.top + 'px;width:' + Math.max(1, W - ins.left - ins.right) + 'px;height:' + Math.max(1, H - ins.top - ins.bottom) + 'px;touch-action:' + (max ? 'none' : 'pan-y') + ';--f:' + Math.round(letters * 1000) / 1000; if (s !== dressed) { dressed = s; svg.setAttribute('style', s); boxed = ''; setBox(); } sty(svg, 'class', labels === 'off' && !full ? 'pid nol' : 'pid'); }
  function place() { if (!svg || !W) return; dress(); if (last) draw(); dirty = true; }
  function div(c, into, tag) { var e = doc.createElement(tag || 'div'); e.setAttribute('class', c); e.appendChild(doc.createTextNode('')); (into || root).appendChild(e); return e; }
  var corner = null, cor = null, seenF = {};
  return D.steps([
    function () { root = doc.createElement('div'); root.className = 'wsv rp-skip'; root.setAttribute('role', 'application'); root.setAttribute('aria-roledescription', 'diagram'); root.setAttribute('tabindex', '0'); root.setAttribute('aria-label', 'Piping and instrumentation diagram of the well test spread. Arrow keys go from part to part, Enter opens a card or works a valve, plus and minus zoom, Shift and arrows move the sheet');
      svg = doc.createElementNS(NS, 'svg'); svg.setAttribute('class', 'pid'); svg.setAttribute('role', 'presentation'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('preserveAspectRatio', 'xMidYMid meet'); root.appendChild(svg); el.appendChild(root); low = Screen(doc, svg); scr = Screen(doc, svg); top = Screen(doc, svg);
      corner = doc.createElementNS(NS, 'svg'); corner.setAttribute('class', 'pid-key'); corner.setAttribute('aria-hidden', 'true'); corner.setAttribute('role', 'presentation'); corner.setAttribute('style', 'display:none'); root.appendChild(corner); cor = Screen(doc, corner);
      parts = { box: div('pid-parts'), list: [], id: 'wsvp' + (++serial) + '-', sig: null, at: '' }; pop = { box: div('pid-pop'), rows: [] }; pop.box.setAttribute('aria-hidden', 'true'); var hd = div('t', pop.box); pop.tag = div('', hd, 'b'); pop.name = div('', hd, 'span'); for (var i = 0; i < 12; i++) { var rw = div('x', pop.box); pop.rows.push({ row: rw, l: div('', rw, 'span'), v: div('', rw, 'b') }); } pop.foot = div('x', pop.box);
      hint = div('pid-hint'); hint.setAttribute('role', 'status'); voice = div('wsv-say'); voice.setAttribute('aria-live', 'polite'); sty(root, 'data-wsv-calm', calm ? '1' : '0');
      EV = [[svg, 'pointerdown', down], [svg, 'pointermove', move], [svg, 'pointerup', up], [svg, 'pointercancel', up], [svg, 'pointerleave', leave], [root, 'wheel', wheel, { passive: false }], [root, 'keydown', key], [root, 'blur', gone], [parts.box, 'click', partClick], [doc, 'visibilitychange', letGo], [G, 'blur', letGo]]; EV.forEach(function (q) { if (q[0] && q[0].addEventListener) q[0].addEventListener(q[1], q[2], q[3] || false); }); },
    function () { car = D.carrier(el, report, RW, RH); W = el.clientWidth || 0; H = el.clientHeight || 0; place(); var live = o.getLive ? o.getLive() : null; last = R.view(live ? null : o.getState(), live ? { live: live } : undefined); if (W && H) { var b = room(), q = openBox(last, b[0], b[1]); shapes(last, arrange(last, q), say, {}); } },      // worked out once ahead, so that the paths are known and the next step only makes the elements
    function () { draw(); }, function () { name(now(), true); }, function () { building = false; putKey(now());
      if (typeof G.ResizeObserver === 'function') { ro = new G.ResizeObserver(function () { h.resize(); }); ro.observe(el); } }
  ], { gone: function () { return over || o.gone(); } }).then(function () { return h; }, function (e) { h.dispose(); throw e; });
}
var def = { id: 'pid', kind: '2d', label: 'P&ID', ready: true, needs: [], mount: mount, desc: 'The live flow sheet with valves, instruments and alarms',
  icon: '<path d="M0 0h72v45H0z" fill="#fff"/><path d="M4 26h12M44 22h9V11h12M30 34v5h22" fill="none" stroke="#20262b" stroke-width="1.4"/><rect x="24" y="18" width="20" height="13" rx="6.5" fill="#fff" stroke="#20262b" stroke-width="1.4"/><path d="M16 22v8l8-8v8z" fill="#fff" stroke="#20262b"/><path d="M52 35v8l8-8v8z" fill="#363d43" stroke="#20262b"/><circle cx="34" cy="9" r="5" fill="#fff" stroke="#20262b"/><path d="M34 14v4M29 9h10" stroke="#20262b"/>', parts: { need: need, tiny: tiny, midNeed: midNeed, fitBox: fitBox, openBox: openBox, paged: paged, whole: whole, arrange: arrange, shapes: shapes, sheet: sheet, paper: paper, quiet: quiet, keyBox: keyBox, tw: tw, LOOK: LOOK, TYPE: TYPE, layers: LAY } };
Object.defineProperty(def, 'css', { enumerable: true, get: css });
V.register(def);
})();

// === SELF-TEST ===
(function () {
  var G = (typeof window !== 'undefined') ? window : globalThis, V = G.WTS_simView, d = V && (V.def ? V.def('pid') : (V._q || []).filter(function (q) { return q.id === 'pid'; })[0]);
  if (!d) { console.error('[49-calc-simview-pid] self-test FAILED: not registered'); return; }
  console.log('[49-calc-simview-pid] self-test passed');
})();
