// Release 6.0 lane L3b — the symbol set of the Well Schematic Builder (docs/WELL-SCHEMATIC-PLAN.md section 6 and section 14 "L3b").
//
// Pure-engine tests: the two symbol source files (49-calc-schem-sym.js with 69 keys, 49-calc-schem-sym2.js with 33) are loaded into a
// bare vm context (no app, no DOM), so every registered key is checked, whoever registered it. What the contract says holds for every
// key (SY2, SY3, SY5 reach, SY6, SY7, SY8, SY9, SY15 and the house rules of SY12); what each file promises is checked for its own keys:
// part 1's frozen primitive names (that file on its own — part 2 adds names), the 102 keys in the frozen order, wide only for the four
// surface keys, the bore colour, the listed states, a sealing key listing 'unset', and the layout of both files.
// Nothing here compares a drawing with a stored picture: the checks are the contract of a fragment, read from its own text.
//   SY1  load: a bare context (no console, no window), window = the context, and a namespace another file filled first — the 102 keys
//        are registered in all three (in the frozen order), nothing else of the namespace is replaced, symbol / SYMBOL_KEYS are never
//        defined here, part 1 exports the frozen primitive names and part 2 adds its own without replacing one; part 2 loads alone (a
//        plain body inside the box, never '' or a throw), before part 1 (it reads the primitives when it draws) and after it.
//   SY2  symbolInfo: minH a sensible number, seals / wide booleans, sym 'mirror' | 'asym', optional states / end from the known words;
//        only the four surface keys are wide.
//   SY3  the valid matrix (9 boxes × 7 states × 3 variants per key; one box is a wide pipe in a short band): a non-empty string without NaN / undefined / Infinity, only the six
//        allowed elements and the allowed attributes, numbers with at most 2 decimals, every coordinate of every element inside
//        [cx − rc, cx + rc] × [y0, y1] (3.2 × rc for wide keys), no id without the uid prefix, deterministic, and NO rescue: the clamp,
//        non-finite, fallback and colour counters stay where they were.
//   SY4  colours: with a 13-colour sentinel palette every fill and stroke is one of them or 'none', and the bore colour is there unless
//        the key closes the bore; without a palette the theme fallback is used (dark and paper differ); a table without `steel` is ignored.
//   SY5  seals: a sealing key paints out to rc (its points never beyond: an outline on the wall is drawn half its width inside), lists
//        the unset state and draws clear of the wall when unset.
//   SY6  symmetry: a mirror key has a symmetric x extent; an asym key turns with opts.side.
//   SY7  states and identity: every listed state can be told from another one, a state that is not listed draws as the default, no key
//        draws the same fragment as `generic`, and what each state shows (valve colours, plugs, burst discs, the frac ball's fall, the flapper).
//   SY8  hostile input: null / numbers / strings as g, NaN and Infinity fields, rc <= ro, ri >= ro, y1 < y0, heights far below minH and
//        zero, entered radii beyond the wall or inside the bore, wild options, a hostile palette, state and uid — never a throw, always a
//        well-formed fragment inside the repaired box; far below minH a symbol is body and bore only (at most four elements).
//   SY9  size: a fragment at the normal box stays under 8 kB; a 20,000 px band stays under 40 kB (patterns repeat with a capped count).
//   SY10 options: the crossover follows roBelow both ways (and g.ro2), the entry guide draws its half-cut end, the check valve turns over,
//        pipe draws its coupling ticks, the entered rt / rb change the body.
//   SY11 gallery: both themes give one well-formed self-contained SVG with a background, a caption per key and three sizes per key;
//        keys / cols / sizes are honoured, SYMBOL_KEYS orders it, a wide key gets a wider cell, a key that throws does not break it.
//   SY12 house rules for the source files: LF only, no closing script tag, no web address, no banned name, no storage method name, no
//        timer / clock / random / document use, one module IIFE and one self-test block.
//   SY13 primitives, numbers and layout: n / clamp / lerp, the box clamp of the path builder (H / V shorthand, inward rounding, the
//        counters), rect / circle / poly at the box edge, rep (count cap, bad pitch) and stack (natural, shrunk, stretched), ctx (the light
//        weight is sw on a small pipe or in a short band) / rad / bor / reach, onSeat (the ball touches the seat face) and reg (info defaults).
//   SY14 primitives, drawing: every shape primitive draws a well-formed fragment inside its box at four sizes without a rescue, with
//        palette colours only — the contract the second symbol file builds on.
//   SY15 seeded fuzz: 15,000 random valid boxes (any radii with rc > ro > ri >= 0, heights from minH to 30 × minH, states, entered radii,
//        options, stroke widths) — every fragment well-formed, inside its box, without a rescue.
//   SY16 part 2's primitives (ellipse, wheel, valveV, valveH, dots, teeth, neck, jag, joint): inside their box at four sizes, palette
//        colours only, no rescue, and '' without part 1.
//   SY17 part 2's own promises: surface keys stand on y1 at their natural height (minH) with the bore open to y1 — the wellhead and the
//        preventer stack continue the string up a taller band as a plain spool, the tree and the flowhead draw nothing above themselves —,
//        the number of wellhead sections and opts.hanger, the drill-pipe joints, the states of the valves and the reamer, and the look-alike
//        families (tubulars, plain subs, wireline bars, ball-valve tools, fishing bowls) draw different fragments in one common box.
//   SY18 paint and weights: at sw 1 the painted extent (strokes at their real width, butt caps, round joins) stays inside the box (every
//        box of SY3 but the 1 px annulus, including the wide pipe in a short band that the drawing core hands over); every
//        stroke is one of the three family weights (light = 0.7 × sw or sw on a small pipe / short band, never below 0.5; sw; heavy 1.6 × sw)
//        at sw 0.5, 1 and 2, and the widths at sw 2 are twice those at sw 1.
//   SY19 contrast: on every element the fill and the stroke drawn on it differ by at least 1.5:1 in both fallback themes; the accent and the
//        rubber read on the sheet and the rubber against the bore.
//   SY20 clean geometry: no element drawn twice, no zero-length line, no lone moveto and no collapsed subpath (ri 0, small, normal).
//   SY21 tall bands and small states: the details of the listed keys keep their natural size at 600 and 1,200 px; at the smallest box
//        (ro 6, minH) every pair of listed states differs in at least two 2 × 2 blocks of 1 px cells (a raster of the topmost colour).
//   SY22 the redrawn keys: the on-off J-slot (legs of at least 1.5 px) and its lug, the circulating sub's plugs, arrow and opts.ball, the
//        casing patch liner (2 px) and hole (3 px) at the smallest size, the fishing magnet's bounded horseshoe, the annular safety valve's
//        gate and arrow, and the Y-tool bypass leg open at y1.
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WP = 'WSB-L3b';
const DIR = path.join(__dirname, '..');
const FILES = ['49-calc-schem-sym.js', '49-calc-schem-sym2.js'].filter((f) => fs.existsSync(path.join(DIR, f)));
const KEYS69 = ['pipe', 'pup', 'coupling', 'xover', 'blast', 'flowcpl', 'perfpup', 'slotted', 'guide', 'bullplug', 'shoe', 'collar', 'generic', 'packer',
  'packer_ret', 'packer_dual', 'packer_swell', 'packer_inf', 'anchor', 'hanger_liner', 'hanger_tbg', 'bridgeplug', 'retainer', 'whipstock', 'seal', 'pbr',
  'expjoint', 'onoff', 'latch', 'nipple', 'nipple_nogo', 'plug', 'standing', 'checkv', 'shearout', 'sssv', 'sssv_wr', 'asv', 'injv', 'sleeve', 'icv', 'icd',
  'choke_dh', 'circsub', 'spm', 'glm', 'cim', 'esp_pump', 'esp_intake', 'esp_seal', 'esp_motor', 'esp_sensor', 'ytool', 'rodpump', 'rods', 'pcp', 'jetpump',
  'plunger', 'gasanchor', 'gauge', 'carrier', 'flowmeter', 'screen', 'screen_mesh', 'fracsleeve', 'toevalve', 'centralizer', 'dvtool', 'patch'];
// part 2's keys in the frozen order of the plan (SYMBOL_KEYS of the drawing core = KEYS69 then KEYS33)
const KEYS33 = ['tree', 'wellhead', 'flowhead', 'bop', 'sstt', 'lubricator', 'tester', 'safetyjoint', 'jar', 'tcpgun', 'firinghead', 'shock', 'debris', 'marker',
  'collars', 'bit', 'motor', 'mwd', 'stab', 'dp', 'hwdp', 'reamer', 'ct', 'nozzle', 'ropesocket', 'stem', 'overshot', 'spear', 'junkbasket', 'magnet', 'mill', 'fish',
  'washpipe'];
const KEYS = KEYS69.concat(KEYS33);
const SURF = ['tree', 'wellhead', 'flowhead', 'bop'];
// the primitives part 2 adds (under new names)
const PRIM2 = ['dots', 'ellipse', 'jag', 'joint', 'neck', 'teeth', 'valveH', 'valveV', 'wheel'];
const STATES = ['', 'open', 'closed', 'set', 'unset', 'live', 'dummy'];
const PAL_KEYS = ['steel', 'steelEdge', 'tool', 'toolEdge', 'rubber', 'ring', 'slip', 'bore', 'ink', 'accent', 'line', 'hatch', 'warn'];
const SENTINEL = {}; PAL_KEYS.forEach((k, i) => { SENTINEL[k] = '#0a0b' + (10 + i).toString(16).padStart(2, '0'); });
// keys that close the bore by nature (no bore colour needed)
const NO_BORE = { bridgeplug: 1, whipstock: 1, esp_sensor: 1, stem: 1 };
// the frozen names of the shared primitives (49-calc-schem-sym2.js builds on them)
const PRIM = ['BG', 'KEYS', 'PAL', 'STATES', 'arrow', 'ball', 'ballv', 'band', 'body', 'bor', 'bore', 'capsule', 'circle', 'clamp', 'col', 'collapsed', 'ctl', 'ctx',
  'diag', 'element', 'espBody', 'flapper', 'floatValve', 'hatch', 'hatchInto', 'holes', 'innerSleeve', 'jacket', 'lerp', 'line', 'mesh', 'mirror', 'n',
  'nippleBody', 'onSeat', 'palette', 'path', 'pathD', 'pipe', 'pocket', 'poly', 'ports', 'ports1', 'rad', 'rad0', 'reach', 'rect', 'reg', 'rep', 'sealBands',
  'seat', 'seatSleeve', 'shape', 'shoulder', 'sideX', 'slips', 'slots', 'spring', 'stack', 'swell', 'taper', 'tick', 'wrap'];

function load(ctx, files) {
  ctx = ctx || {};
  vm.createContext(ctx);
  for (const f of (files || FILES)) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f });
  return ctx;
}
let shared = null;
function draw() { if (!shared) shared = load({}).WTS_schem_draw; return shared; }

// ── fragment reader ──────────────────────────────────────────────────────────────────────────────────────
const PAINT = ['fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap', 'stroke-dasharray', 'fill-opacity', 'stroke-opacity', 'opacity', 'fill-rule', 'id'];
const GEOM = { path: ['d'], rect: ['x', 'y', 'width', 'height', 'rx', 'ry'], line: ['x1', 'y1', 'x2', 'y2'], circle: ['cx', 'cy', 'r'], polygon: ['points'], g: [] };
const NUM = /^-?\d+(?:\.\d{1,2})?$/;
// returns { els:[{tag, a:{}, pts:[[x, y]]}], err:[], colours:Set }
function read(frag, uid) {
  const out = { els: [], err: [], colours: new Set() };
  if (typeof frag !== 'string' || !frag) { out.err.push('not a non-empty string'); return out; }
  if (/NaN|undefined|Infinity/.test(frag)) out.err.push('NaN / undefined / Infinity in the text');
  const TOK = /<(\/?)([A-Za-z][A-Za-z0-9]*)((?:\s+[A-Za-z_:][-A-Za-z0-9_:.]*="[^"<>]*")*)\s*(\/?)>/y;
  let i = 0, depth = 0;
  while (i < frag.length) {
    TOK.lastIndex = i;
    const m = TOK.exec(frag);
    if (!m) { out.err.push('text or broken markup at ' + i + ': ' + JSON.stringify(frag.slice(i, i + 40))); break; }
    i = TOK.lastIndex;
    const tag = m[2];
    if (m[1]) { if (tag !== 'g' || depth === 0) out.err.push('stray closing tag ' + tag); else depth--; continue; }
    if (!Object.prototype.hasOwnProperty.call(GEOM, tag)) { out.err.push('element not allowed: ' + tag); continue; }
    if (tag === 'g') { if (m[4]) out.err.push('empty g'); else depth++; } else if (!m[4]) out.err.push(tag + ' not self-closed');
    const a = {}, AT = /([A-Za-z_:][-A-Za-z0-9_:.]*)="([^"]*)"/g; let am;
    while ((am = AT.exec(m[3]))) {
      const k = am[1], v = am[2];
      if (Object.prototype.hasOwnProperty.call(a, k)) out.err.push('attribute twice: ' + k);
      a[k] = v;
      if (GEOM[tag].indexOf(k) === -1 && PAINT.indexOf(k) === -1) out.err.push('attribute not allowed on ' + tag + ': ' + k);
      if (/^on/i.test(k) || k === 'style' || k === 'href' || k === 'xlink:href' || k === 'transform' || k === 'class') out.err.push('forbidden attribute ' + k);
      if (/var\s*\(/i.test(v)) out.err.push('var() in ' + k);
      if (/url\s*\(/i.test(v) && !(uid && v.indexOf('url(#' + uid) === 0)) out.err.push('url( without the uid in ' + k);
      if (k === 'id' && !(uid && v.indexOf(uid) === 0)) out.err.push('id without the uid prefix: ' + v);
    }
    const num = (k, req) => {
      if (a[k] === undefined) { if (req) out.err.push(tag + ' without ' + k); return 0; }
      if (!NUM.test(a[k])) out.err.push(tag + ' ' + k + ' is not a number with at most 2 decimals: ' + a[k]);
      return parseFloat(a[k]);
    };
    const pts = [];
    if (tag === 'rect') {
      const x = num('x', 1), y = num('y', 1), w = num('width', 1), h = num('height', 1); num('rx'); num('ry');
      if (w < 0 || h < 0) out.err.push('negative rect size'); pts.push([x, y], [x + w, y + h]);
    } else if (tag === 'line') { pts.push([num('x1', 1), num('y1', 1)], [num('x2', 1), num('y2', 1)]); } else if (tag === 'circle') {
      const x = num('cx', 1), y = num('cy', 1), r = num('r', 1); if (r < 0) out.err.push('negative radius'); pts.push([x - r, y - r], [x + r, y + r]);
    } else if (tag === 'polygon') {
      const ps = (a.points || '').trim().split(/\s+/);
      if (ps.length < 3) out.err.push('polygon with fewer than 3 points');
      for (const q of ps) { const xy = q.split(','); if (xy.length !== 2 || !NUM.test(xy[0]) || !NUM.test(xy[1])) out.err.push('bad polygon point ' + q); else pts.push([parseFloat(xy[0]), parseFloat(xy[1])]); }
    } else if (tag === 'path') {
      const d = a.d || '';
      if (!/^M/.test(d)) out.err.push('path does not start with M');
      if (/[^MLHVQCZ0-9.\- ]/.test(d)) out.err.push('path command or character not allowed: ' + (d.match(/[^MLHVQCZ0-9.\- ]/) || [''])[0]);
      const CM = /([MLHVQCZ])([^MLHVQCZ]*)/g; let cm, cx = 0, cy = 0;
      while ((cm = CM.exec(d))) {
        const c = cm[1], raw = cm[2].trim(), ns = raw ? raw.split(/\s+/) : [], need = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, Z: 0 }[c];
        if (ns.length !== need) { out.err.push('path ' + c + ' with ' + ns.length + ' numbers'); continue; }
        for (const s of ns) if (!NUM.test(s)) out.err.push('path number is not a number with at most 2 decimals: ' + s);
        const v = ns.map(parseFloat);
        if (c === 'H') { cx = v[0]; pts.push([cx, cy]); } else if (c === 'V') { cy = v[0]; pts.push([cx, cy]); } else if (c !== 'Z') {
          for (let k = 0; k < v.length; k += 2) pts.push([v[k], v[k + 1]]);
          cx = v[v.length - 2]; cy = v[v.length - 1];
        }
      }
    }
    if (tag !== 'g') {
      if (tag !== 'line' && a.fill === undefined) out.err.push(tag + ' without a fill');
      if (a.stroke === undefined) out.err.push(tag + ' without a stroke');
    }
    if (a.fill !== undefined) out.colours.add(a.fill);
    if (a.stroke !== undefined) out.colours.add(a.stroke);
    if (a['stroke-width'] !== undefined) { if (!NUM.test(a['stroke-width']) || !(parseFloat(a['stroke-width']) > 0)) out.err.push('bad stroke-width ' + a['stroke-width']); }
    if (a.stroke !== undefined && a.stroke !== 'none' && a['stroke-width'] === undefined) out.err.push(tag + ' with a stroke but no stroke-width');
    out.els.push({ tag, a, pts });
  }
  if (depth !== 0) out.err.push('g not closed');
  if (!out.els.some((e) => e.tag !== 'g')) out.err.push('no drawn element');
  return out;
}
function extent(R) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const e of R.els) for (const p of e.pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  return { x0, x1, y0, y1 };
}
// ── painted geometry: subpaths with curves flattened; the painted box of an element (fills by their points, strokes at their real width:
// butt caps unless round, and only the outer sector of each round join); a raster of the topmost colour at cell centres ──────────────
function subpathsOf(e) {
  const a = e.a, out = [];
  if (e.tag === 'rect') { const x = +a.x, y = +a.y, w = +a.width, h = +a.height; out.push({ pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], closed: true }); } else if (e.tag === 'polygon') {
    const v = a.points.trim().split(/[\s,]+/).map(Number), pts = []; for (let i = 0; i < v.length; i += 2) pts.push([v[i], v[i + 1]]); out.push({ pts, closed: true });
  } else if (e.tag === 'line') out.push({ pts: [[+a.x1, +a.y1], [+a.x2, +a.y2]], closed: false }); else if (e.tag === 'circle') {
    const cx = +a.cx, cy = +a.cy, r = +a.r, pts = []; for (let i = 0; i < 16; i++) pts.push([cx + r * Math.cos(i * Math.PI / 8), cy + r * Math.sin(i * Math.PI / 8)]); out.push({ pts, closed: true, circle: { cx, cy, r } });
  } else if (e.tag === 'path') {
    const CM = /([MLHVQCZ])([^MLHVQCZ]*)/g; let cm, cur = null, x = 0, y = 0, sx = 0, sy = 0;
    while ((cm = CM.exec(a.d))) {
      const c = cm[1], v = cm[2].trim() ? cm[2].trim().split(/\s+/).map(Number) : [];
      if (c === 'M') { if (cur && cur.pts.length > 1) out.push(cur); cur = { pts: [[v[0], v[1]]], closed: false }; x = sx = v[0]; y = sy = v[1]; } else if (c === 'L') { x = v[0]; y = v[1]; cur.pts.push([x, y]); } else if (c === 'H') { x = v[0]; cur.pts.push([x, y]); } else if (c === 'V') { y = v[0]; cur.pts.push([x, y]); } else if (c === 'Q') {
        for (let t = 1; t <= 8; t++) { const s = t / 8, u = 1 - s; cur.pts.push([u * u * x + 2 * u * s * v[0] + s * s * v[2], u * u * y + 2 * u * s * v[1] + s * s * v[3]]); } x = v[2]; y = v[3];
      } else if (c === 'C') {
        for (let t = 1; t <= 8; t++) { const s = t / 8, u = 1 - s; cur.pts.push([u * u * u * x + 3 * u * u * s * v[0] + 3 * u * s * s * v[2] + s * s * s * v[4], u * u * u * y + 3 * u * u * s * v[1] + 3 * u * s * s * v[3] + s * s * s * v[5]]); } x = v[4]; y = v[5];
      } else if (c === 'Z') { cur.closed = true; out.push(cur); cur = { pts: [[sx, sy]], closed: false }; x = sx; y = sy; }
    }
    if (cur && cur.pts.length > 1) out.push(cur);
  }
  return out;
}
function paintedOf(e) {
  const a = e.a, sp = subpathsOf(e), fill = a.fill && a.fill !== 'none', stroke = a.stroke && a.stroke !== 'none', hw = stroke ? +a['stroke-width'] / 2 : 0, round = a['stroke-linecap'] === 'round';
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const add = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  const join = (p, d1, d2) => {           // the outer sector of a round join between the incoming and the outgoing unit directions
    const n1 = [-d1[1], d1[0]], n2 = [-d2[1], d2[0]], sg = (d2[0] * n1[0] + d2[1] * n1[1]) > 0 ? -1 : 1, o1 = [sg * n1[0], sg * n1[1]], o2 = [sg * n2[0], sg * n2[1]], cr = o1[0] * o2[1] - o1[1] * o2[0];
    if (Math.abs(cr) < 1e-9 && o1[0] * o2[0] + o1[1] * o2[1] > 0) return;
    for (const v of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c1 = o1[0] * v[1] - o1[1] * v[0], c2 = v[0] * o2[1] - v[1] * o2[0];
      if ((cr >= 0 ? (c1 >= -1e-12 && c2 >= -1e-12) : (c1 <= 1e-12 && c2 <= 1e-12)) && v[0] * (o1[0] + o2[0]) + v[1] * (o1[1] + o2[1]) > 0) add(p[0] + hw * v[0], p[1] + hw * v[1]);
    }
  };
  for (const s of sp) {
    if (s.circle) { const r = s.circle.r + hw; add(s.circle.cx - r, s.circle.cy - r); add(s.circle.cx + r, s.circle.cy + r); continue; }
    const P = [];
    for (const p of s.pts) if (!P.length || Math.hypot(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]) > 1e-9) P.push(p);
    if (s.closed && P.length > 1 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1e-9) P.pop();
    if (fill && P.length > 2) for (const p of P) add(p[0], p[1]);
    if (!stroke || P.length < 2) continue;
    const n = P.length, segs = s.closed ? n : n - 1, dir = [];
    for (let i = 0; i < segs; i++) {
      const p = P[i], q = P[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), nx = -dy / L * hw, ny = dx / L * hw;
      dir.push([dx / L, dy / L]); add(p[0] + nx, p[1] + ny); add(p[0] - nx, p[1] - ny); add(q[0] + nx, q[1] + ny); add(q[0] - nx, q[1] - ny);
    }
    for (let i = 0; i < n; i++) {
      if (!s.closed && (i === 0 || i === n - 1)) { if (round) { add(P[i][0] - hw, P[i][1] - hw); add(P[i][0] + hw, P[i][1] + hw); } continue; }
      join(P[i], dir[(i - 1 + segs) % segs], dir[i % segs]);
    }
  }
  return x0 <= x1 ? { x0, x1, y0, y1 } : null;
}
function paintExt(R) {
  const r = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  for (const e of R.els) { if (e.tag === 'g') continue; const b = paintedOf(e); if (b) { r.x0 = Math.min(r.x0, b.x0); r.x1 = Math.max(r.x1, b.x1); r.y0 = Math.min(r.y0, b.y0); r.y1 = Math.max(r.y1, b.y1); } }
  return r;
}
function segDist(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)) : 0;
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}
// the colour of the topmost paint at every cell centre of the box (nonzero fill rule; a stroke covers what lies within half its width)
function raster(R, box, cell) {
  const x0 = box.cx - box.lim, W = Math.ceil(2 * box.lim / cell), H = Math.ceil((box.y1 - box.y0) / cell), g = new Array(W * H).fill('');
  for (const e of R.els) {
    if (e.tag === 'g') continue;
    const sp = subpathsOf(e), fill = e.a.fill !== 'none' ? e.a.fill : null, st = e.a.stroke !== 'none' ? e.a.stroke : null, hw = st ? +e.a['stroke-width'] / 2 : 0;
    let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
    for (const s of sp) for (const p of s.pts) { bx0 = Math.min(bx0, p[0]); bx1 = Math.max(bx1, p[0]); by0 = Math.min(by0, p[1]); by1 = Math.max(by1, p[1]); }
    const i0 = Math.max(0, Math.floor((bx0 - hw - x0) / cell)), i1 = Math.min(W - 1, Math.ceil((bx1 + hw - x0) / cell)), j0 = Math.max(0, Math.floor((by0 - hw - box.y0) / cell)), j1 = Math.min(H - 1, Math.ceil((by1 + hw - box.y0) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = x0 + (i + 0.5) * cell, y = box.y0 + (j + 0.5) * cell;
      if (fill) {
        let w = 0;
        for (const s of sp) for (let k = 0, P = s.pts, n = P.length; k < n; k++) {
          const a = P[k], b = P[(k + 1) % n], cr = (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]);
          if (a[1] <= y) { if (b[1] > y && cr > 0) w++; } else if (b[1] <= y && cr < 0) w--;
        }
        if (w !== 0) g[j * W + i] = fill;
      }
      if (st) for (const s of sp) {
        if (s.circle) { if (Math.abs(Math.hypot(x - s.circle.cx, y - s.circle.cy) - s.circle.r) <= hw) g[j * W + i] = st; continue; }
        const P = s.pts, n = P.length, m = s.closed ? n : n - 1; let on = false;
        for (let k = 0; k < m && !on; k++) on = segDist(x, y, P[k], P[(k + 1) % n]) <= hw;
        if (on) { g[j * W + i] = st; break; }
      }
    }
  }
  return { g, W, H };
}
// 2 x 2 blocks of cells that all differ between two rasters of one box
function blocks(A, B) {
  let n = 0; const W = A.W, d = (i) => A.g[i] !== B.g[i];
  for (let j = 0; j + 1 < A.H; j++) for (let i = 0; i + 1 < W; i++) if (d(j * W + i) && d(j * W + i + 1) && d((j + 1) * W + i) && d((j + 1) * W + i + 1)) n++;
  return n;
}
function lum(hex) { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }
function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
// box = {cx, y0, y1, lim}; tol in px
function inBox(R, box, tol) {
  const e = extent(R), bad = [];
  if (e.x0 < box.cx - box.lim - tol) bad.push('x ' + e.x0 + ' < ' + (box.cx - box.lim));
  if (e.x1 > box.cx + box.lim + tol) bad.push('x ' + e.x1 + ' > ' + (box.cx + box.lim));
  if (e.y0 < box.y0 - tol) bad.push('y ' + e.y0 + ' < ' + box.y0);
  if (e.y1 > box.y1 + tol) bad.push('y ' + e.y1 + ' > ' + box.y1);
  return bad;
}
const snap = (d) => [d.clamp, d.nonFinite, d.fallback, d.colour].join('/');
function info(D, k) { return D.symbolInfo[k] || {}; }
function boxes(minH) {
  return [
    { n: 'small', cx: 40, y0: 10, ro: 6, ri: 4.3, rc: 18, h: minH },
    { n: 'normal', cx: 100, y0: 50, ro: 12, ri: 9, rc: 34, h: 2 * minH },
    { n: 'huge', cx: 300, y0: 20, ro: 30, ri: 23, rc: 90, h: 400 },
    { n: 'very tall', cx: 80, y0: 0, ro: 9, ri: 6.6, rc: 27, h: 2400 },
    { n: 'ri 0', cx: 60, y0: 5, ro: 8, ri: 0, rc: 24, h: 2 * minH },
    { n: 'odd numbers', cx: 137.37, y0: 91.613, ro: 7.31, ri: 5.07, rc: 21.9, h: 1.37 * minH },
    { n: '1 px annulus', cx: 50, y0: 10, ro: 12, ri: 9, rc: 13, h: 2 * minH },
    { n: 'slim in a wide hole', cx: 90, y0: 10, ro: 5, ri: 3.5, rc: 60, h: 2 * minH },
    { n: 'wide pipe in a short band', cx: 120, y0: 10, ro: 34, ri: 29, rc: 84, h: 26 }      // a tool row as the wave-0 drawing core hands it over
  ];
}
function gOf(b, more) { return Object.assign({ cx: b.cx, y0: b.y0, y1: b.y0 + b.h, ro: b.ro, ri: b.ri, rc: b.rc }, more || {}); }
function limOf(D, k, g) { return (info(D, k).wide ? 3.2 : 1) * g.rc; }

module.exports = [
  {
    name: 'SY1 load: bare context, window context, a namespace filled first, either file alone and both orders; 102 keys; primitive names',
    wp: WP, opts: false,
    run(app, assert) {
      // (a) nothing but the language: no console, no window
      assert.deepStrictEqual(FILES, ['49-calc-schem-sym.js', '49-calc-schem-sym2.js'], 'both symbol files are on disk');
      const a = load({});
      const D = a.WTS_schem_draw;
      assert.ok(D && typeof D.symbols === 'object' && typeof D.symbolInfo === 'object' && typeof D.prim === 'object', 'namespace made in a bare context');
      KEYS.forEach((k) => { assert.strictEqual(typeof D.symbols[k], 'function', 'symbol ' + k); assert.ok(D.symbolInfo[k], 'info ' + k); });
      assert.strictEqual(new Set(KEYS).size, 102, 'the frozen list has 102 keys');
      assert.deepStrictEqual(Object.keys(D.symbols), KEYS, 'registered in the frozen order (the gallery follows it when the drawing core is absent)');
      assert.strictEqual(typeof D.gallery, 'function', 'gallery');
      assert.strictEqual(D.symbol, undefined, 'symbol() belongs to the drawing core'); assert.strictEqual(D.SYMBOL_KEYS, undefined, 'SYMBOL_KEYS belongs to the drawing core');
      const alone = load({}, FILES.slice(0, 1)).WTS_schem_draw;          // this lane's file without the second one
      assert.deepStrictEqual(Object.keys(alone.prim).sort(), PRIM.slice().sort(), 'the exported primitive names are frozen');
      assert.deepStrictEqual(Object.keys(alone.symbols).sort(), KEYS69.slice().sort(), 'this file registers its 69 keys and nothing else');
      PRIM.forEach((n) => { if (['BG', 'KEYS', 'PAL', 'STATES', 'diag'].indexOf(n) === -1) assert.strictEqual(typeof D.prim[n], 'function', 'prim.' + n + ' (the second file may add names, never take one away)'); });
      assert.deepStrictEqual(Array.from(D.prim.KEYS), PAL_KEYS, 'palette keys'); assert.deepStrictEqual(Array.from(D.prim.STATES), STATES.slice(1), 'state words');
      // (b) window = the context, with a console that records
      const lines = [], b = load((() => { const c = { console: { log: (s) => lines.push(String(s)), error: (s) => lines.push('ERR ' + s), warn() {} } }; c.window = c; return c; })());
      assert.ok(b.window.WTS_schem_draw === b.WTS_schem_draw && Object.keys(b.WTS_schem_draw.symbols).length === 102, 'registered on window');
      assert.ok(lines.length === 2 && lines.every((s) => !/^ERR|FAILED/.test(s)), 'self-test lines of both files: ' + lines.join(' | '));
      // (c) the drawing core loaded first: its members stay, its symbols of the same key are replaced, others are kept
      const stub = () => 'STUB', core = { SYMBOL_KEYS: ['generic', 'pipe', 'zzz'], symbol: stub, svg: stub, symbols: { pipe: stub, generic: stub, zzz: stub }, symbolInfo: { zzz: { minH: 9 } } };
      const c = load({ WTS_schem_draw: core });
      assert.ok(c.WTS_schem_draw === core, 'the namespace object is merged into, not replaced');
      assert.ok(core.symbol === stub && core.svg === stub && core.SYMBOL_KEYS.length === 3, 'core members untouched');
      assert.ok(core.symbols.zzz === stub && core.symbolInfo.zzz.minH === 9, 'a key of another file is kept');
      assert.ok(core.symbols.pipe !== stub && core.symbols.generic !== stub && core.symbols.pipe({ cx: 0, y0: 0, y1: 10, ro: 6, ri: 4, rc: 18 }) !== 'STUB', 'this lane provides its keys unconditionally');
      assert.ok(KEYS33.every((k) => typeof core.symbols[k] === 'function'), 'part 2 registers into the same object');
      // a broken container is repaired rather than trusted, whichever file comes first
      const d = load({ WTS_schem_draw: { symbols: 5, symbolInfo: null, prim: 'x' } });
      assert.strictEqual(typeof d.WTS_schem_draw.symbols.packer, 'function'); assert.strictEqual(typeof d.WTS_schem_draw.symbols.tree, 'function');
      const d2 = load({ WTS_schem_draw: { symbols: 5, symbolInfo: null, prim: 'x' } }, FILES.slice(1));
      assert.ok(typeof d2.WTS_schem_draw.symbols.jar === 'function' && typeof d2.WTS_schem_draw.prim.valveV === 'function', 'part 2 alone repairs the container too');
      // (e) part 2 alone: its 33 keys and its own primitive names, each symbol a plain body inside its box, never '' or a throw
      const e = load({}, FILES.slice(1)).WTS_schem_draw;
      assert.deepStrictEqual(Object.keys(e.symbols), KEYS33, 'part 2 registers its 33 keys and nothing else');
      assert.deepStrictEqual(Object.keys(e.prim).sort(), PRIM2, 'part 2 adds only its own primitive names');
      const hostile = [null, 7, { cx: NaN, y0: 5, y1: 1 }, { cx: 10, y0: 0, y1: 0, ro: 6, ri: 4, rc: 18 }, { cx: 100.337, y0: 10.004, y1: 90.006, ro: 12, ri: 9, rc: 34, theme: 'paper' }];
      KEYS33.forEach((k) => {
        hostile.forEach((g, i) => {
          let s; try { s = e.symbols[k](g); } catch (err) { assert.fail(k + ' alone threw: ' + err.message); }
          const R = read(s);
          assert.strictEqual(R.err.length, 0, k + ' alone #' + i + ': ' + R.err.join('; '));
          if (g && typeof g === 'object' && g.ro) assert.deepStrictEqual(inBox(R, { cx: g.cx, y0: Math.min(g.y0, g.y1), y1: Math.max(g.y0, g.y1), lim: g.rc }, 0.011), [], k + ' alone #' + i + ': inside the box');
        });
        assert.strictEqual(e.prim.valveV({}, 0, 10, 5, 6, 2, 1, 9), '', 'a part 2 primitive without part 1 draws nothing');
      });
      // (f) part 2 first, then part 1: part 2 draws with part 1's primitives once they are there
      const f2 = load({}, FILES.slice().reverse()).WTS_schem_draw;
      assert.deepStrictEqual(Object.keys(f2.symbols).slice(0, 33), KEYS33, 'part 2 first');
      KEYS33.forEach((k) => {
        const g = { cx: 100, y0: 0, y1: 2 * f2.symbolInfo[k].minH, ro: 12, ri: 9, rc: 34 };
        assert.strictEqual(f2.symbols[k](g), D.symbols[k](g), k + ': the same drawing whichever file loads first');
        assert.notStrictEqual(f2.symbols[k](g), e.symbols[k](g), k + ': more than the plain body once part 1 is there');
      });
      assert.deepStrictEqual(Object.keys(f2.prim).sort(), PRIM.concat(PRIM2).sort(), 'both name lists, nothing else');
      // (g) part 2 never replaces one of part 1's primitives
      const g1 = load({}, FILES.slice(0, 1)), before = Object.assign({}, g1.WTS_schem_draw.prim);
      vm.runInContext(fs.readFileSync(path.join(DIR, FILES[1]), 'utf8'), g1, { filename: FILES[1] });
      PRIM.forEach((n) => assert.ok(g1.WTS_schem_draw.prim[n] === before[n], 'prim.' + n + ' is the same object after part 2 loads'));
    }
  },
  {
    name: 'SY2 symbolInfo: minH, seals, wide, sym and the optional states / end for every registered key',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), keys = Object.keys(D.symbols);
      assert.strictEqual(keys.length, 102);
      keys.forEach((k) => {
        const f = D.symbolInfo[k];
        assert.ok(f && typeof f === 'object', k + ': info');
        assert.ok(typeof f.minH === 'number' && f.minH >= 4 && f.minH <= 200, k + ': minH ' + f.minH);
        assert.strictEqual(typeof f.seals, 'boolean', k + ': seals'); assert.strictEqual(typeof f.wide, 'boolean', k + ': wide');
        assert.ok(f.sym === 'mirror' || f.sym === 'asym', k + ': sym');
        if (f.states !== undefined) { assert.ok(Array.isArray(f.states) && f.states.length >= 1 && f.states.every((s) => STATES.indexOf(s) > 0), k + ': states ' + f.states); assert.strictEqual(new Set(f.states).size, f.states.length, k + ': states unique'); }
        if (f.end !== undefined) assert.ok(['bot', 'top', 'both'].indexOf(f.end) !== -1, k + ': end');
      });
      KEYS.forEach((k) => assert.strictEqual(D.symbolInfo[k].wide, SURF.indexOf(k) !== -1, k + (SURF.indexOf(k) !== -1 ? ' is surface equipment' : ' is not surface equipment')));
      KEYS33.forEach((k) => assert.strictEqual(D.symbolInfo[k].seals, false, k + ': no key of part 2 reaches the wall'));
      const ends = { tree: 'top', flowhead: 'top', ropesocket: 'top', bit: 'bot', nozzle: 'bot', overshot: 'bot', spear: 'bot', junkbasket: 'bot', magnet: 'bot', mill: 'bot', washpipe: 'bot', fish: 'both' };
      KEYS33.forEach((k) => assert.strictEqual(D.symbolInfo[k].end, ends[k], k + ': end flag'));
      const sts = { tree: ['open', 'closed'], flowhead: ['open', 'closed'], bop: ['open', 'closed'], sstt: ['open', 'closed'], lubricator: ['open', 'closed'], tester: ['closed', 'open'], reamer: ['open', 'closed'] };
      KEYS33.forEach((k) => assert.deepStrictEqual(D.symbolInfo[k].states ? Array.from(D.symbolInfo[k].states) : undefined, sts[k], k + ': states'));
      // what the lane promises for the keys an engineer looks for first
      ['packer', 'packer_ret', 'packer_dual', 'packer_swell', 'packer_inf', 'bridgeplug', 'retainer', 'hanger_liner', 'hanger_tbg'].forEach((k) => assert.strictEqual(D.symbolInfo[k].seals, true, k + ' seals'));
      ['pipe', 'pup', 'nipple', 'sssv', 'sleeve', 'spm', 'screen', 'gauge', 'esp_pump'].forEach((k) => assert.strictEqual(D.symbolInfo[k].seals, false, k + ' does not reach the wall'));
      assert.deepStrictEqual(Array.from(D.symbolInfo.sleeve.states), ['closed', 'open']); assert.deepStrictEqual(Array.from(D.symbolInfo.spm.states), ['live', 'dummy']);
      assert.deepStrictEqual(Array.from(D.symbolInfo.packer.states), ['set', 'unset']);
    }
  },
  {
    name: 'SY3 valid matrix: well-formed, allowed elements only, 2 decimals, inside the box, deterministic, no rescue',
    wp: WP, opts: false, timeoutMs: 240000,
    run(app, assert) {
      const D = draw(), d = D.prim.diag, fails = []; let count = 0;
      for (const k of Object.keys(D.symbols)) {
        for (const b of boxes(info(D, k).minH)) {
          for (const st of STATES) {
            const variants = [gOf(b, { state: st }), gOf(b, { state: st, rt: b.ro * 1.3, rb: b.ri * 0.8, pal: SENTINEL, uid: 'u7' }), gOf(b, { state: st, theme: 'paper', sw: 1.5, opts: { side: 'L' } })];
            for (let v = 0; v < variants.length; v++) {
              const g = variants[v], before = snap(d), s = D.symbols[k](g), R = read(s, g.uid), tag = k + ' / ' + b.n + ' / state "' + st + '" / variant ' + v;
              count++;
              if (R.err.length) fails.push(tag + ': ' + R.err.slice(0, 3).join('; '));
              const out = R.err.length ? [] : inBox(R, { cx: g.cx, y0: g.y0, y1: g.y1, lim: limOf(D, k, g) }, 1e-9);
              if (out.length) fails.push(tag + ': outside the box: ' + out.join('; '));
              if (snap(d) !== before) fails.push(tag + ': rescued (' + before + ' → ' + snap(d) + ') ' + (d.error || ''));
              if (D.symbols[k](JSON.parse(JSON.stringify(g))) !== s) fails.push(tag + ': not deterministic');
              if (fails.length > 25) break;
            }
            if (fails.length > 25) break;
          }
          if (fails.length > 25) break;
        }
        if (fails.length > 25) break;
      }
      assert.ok(count > 10000 || fails.length, 'matrix size ' + count);
      assert.strictEqual(fails.length, 0, fails.length + ' failures, first ones:\n  ' + fails.slice(0, 12).join('\n  '));
    }
  },
  {
    name: 'SY4 colours: palette-only with a sentinel table, the bore colour present, theme fallbacks, a foreign table ignored',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), P = D.prim, allowed = new Set(Object.values(SENTINEL).concat(['none'])), fails = [];
      const b = { cx: 100, y0: 50, ro: 12, ri: 9, rc: 34 };
      for (const k of Object.keys(D.symbols)) {
        const h = 2 * info(D, k).minH;
        for (const st of STATES) {
          const R = read(D.symbols[k](gOf(Object.assign({ h }, b), { state: st, pal: SENTINEL })));
          for (const c of R.colours) if (!allowed.has(c)) fails.push(k + ' "' + st + '": colour outside the palette: ' + c);
          if (!NO_BORE[k] && KEYS.indexOf(k) !== -1 && !R.colours.has(SENTINEL.bore)) fails.push(k + ' "' + st + '": the bore colour is missing');
        }
        // fallback palettes
        const dark = read(D.symbols[k](gOf(Object.assign({ h }, b), { theme: 'dark' }))), paper = read(D.symbols[k](gOf(Object.assign({ h }, b), { theme: 'paper' })));
        const dv = new Set(Object.values(P.PAL.dark).concat(['none'])), pv = new Set(Object.values(P.PAL.paper).concat(['none']));
        for (const c of dark.colours) if (!dv.has(c)) fails.push(k + ': dark fallback colour ' + c);
        for (const c of paper.colours) if (!pv.has(c)) fails.push(k + ': paper fallback colour ' + c);
        if (Array.from(dark.colours).sort().join() === Array.from(paper.colours).sort().join()) fails.push(k + ': the themes draw the same colours');
      }
      assert.strictEqual(fails.length, 0, fails.slice(0, 12).join('\n  '));
      // the fallback tables themselves: 13 colours each, all different inside a theme, plain hex
      ['dark', 'paper'].forEach((t) => {
        assert.deepStrictEqual(Object.keys(P.PAL[t]), PAL_KEYS, t + ' keys');
        Object.values(P.PAL[t]).forEach((c) => assert.ok(/^#[0-9a-f]{6}$/.test(c), t + ' colour ' + c));
        assert.strictEqual(new Set(Object.values(P.PAL[t])).size, 13, t + ': 13 different colours');
      });
      assert.strictEqual(P.BG.dark, '#0d1117'); assert.strictEqual(P.BG.paper, '#ffffff');
      // palette(): key by key from a table that carries `steel`; a table without it (another module's own) is ignored as a whole
      assert.deepStrictEqual(Object.assign({}, P.palette('dark', SENTINEL)), SENTINEL);
      assert.strictEqual(P.palette('paper', { steel: '#123456' }).steel, '#123456'); assert.strictEqual(P.palette('paper', { steel: '#123456' }).tool, P.PAL.paper.tool);
      assert.deepStrictEqual(Object.assign({}, P.palette('dark', { tool: '#f0883e', ink: '#ffffff', line: { hyd: '#58a6ff' }, bg: '#000000' })), Object.assign({}, P.PAL.dark));
      assert.deepStrictEqual(Object.assign({}, P.palette('nonsense', null)), Object.assign({}, P.PAL.dark));
      assert.strictEqual(P.palette('dark', { steel: 'rgb(10, 20, 30)', tool: 'teal', bore: 'hsl(210 20% 12% / 0.9)' }).bore, 'hsl(210 20% 12% / 0.9)', 'functional colour notations pass');
      ['url(#x)', 'var(--c)', '"><path', "red' onload='x", '', 'a'.repeat(60), 7, null].forEach((bad) => {
        assert.strictEqual(P.palette('dark', { steel: '#111111', tool: bad }).tool, P.PAL.dark.tool, 'refused colour ' + String(bad).slice(0, 12));
      });
    }
  },
  {
    name: 'SY5 seals: a sealing key paints out to rc (its points never beyond), and is drawn clear of the wall when unset',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), fails = [];
      for (const k of Object.keys(D.symbols)) {
        const f = info(D, k); if (!f.seals) continue;
        for (const b of boxes(f.minH)) {
          // the reach is read from the paint: an outline on the wall is drawn half its width inside it, so its paint ends on rc
          const g = gOf(b), R = read(D.symbols[k](g)), e = extent(R), pe = paintExt(R), reach = Math.max(g.cx - pe.x0, pe.x1 - g.cx), pts = Math.max(g.cx - e.x0, e.x1 - g.cx), w = g.rc - g.ro;
          if (!(reach >= g.rc - 0.011 && (f.wide || pts <= g.rc + 1e-9))) fails.push(k + ' / ' + b.n + ': paints to ' + reach + ' (points to ' + pts + '), rc ' + g.rc);
          const set = paintExt(read(D.symbols[k](gOf(b, { state: 'set' }))));
          if (Math.max(g.cx - set.x0, set.x1 - g.cx) < g.rc - 0.011) fails.push(k + ' / ' + b.n + ': state set does not reach the wall');
          const lists = !!f.states && f.states.indexOf('unset') !== -1;
          if (!lists) { if (KEYS69.indexOf(k) !== -1) fails.push(k + ': a sealing key of this lane lists the unset state'); continue; }
          // clear of the wall in paint; in an annulus narrower than two strokes (where an outline alone fills it) by its points
          const Ru = read(D.symbols[k](gOf(b, { state: 'unset' }))), u = w >= 2 ? paintExt(Ru) : extent(Ru), ur = Math.max(g.cx - u.x0, u.x1 - g.cx);
          if (!(ur <= g.rc - Math.min(0.5, 0.05 * w))) fails.push(k + ' / ' + b.n + ': unset still at ' + ur + ' of ' + g.rc);
        }
      }
      assert.strictEqual(fails.length, 0, fails.slice(0, 12).join('\n  '));
    }
  },
  {
    name: 'SY6 symmetry: mirror keys have a symmetric x extent; asym keys turn with opts.side',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), fails = [];
      for (const k of Object.keys(D.symbols)) {
        const f = info(D, k);
        for (const b of boxes(f.minH).slice(0, 3)) {
          for (const st of STATES) {
            const g = gOf(b, { state: st }), e = extent(read(D.symbols[k](g)));
            if (f.sym === 'mirror') {
              if (Math.abs((e.x0 + e.x1) / 2 - g.cx) > 0.011) fails.push(k + ' / ' + b.n + ' "' + st + '": extent ' + e.x0 + ' … ' + e.x1 + ' is not symmetric about ' + g.cx);
            } else {
              const sR = D.symbols[k](gOf(b, { state: st, opts: { side: 'R' } })), sL = D.symbols[k](gOf(b, { state: st, opts: { side: 'L' } }));
              const r = extent(read(sR)), l = extent(read(sL));
              if (sR !== D.symbols[k](g)) fails.push(k + ': side R is not the default');
              if (sL === sR) fails.push(k + ' / ' + b.n + ': side L draws the same as side R');
              if (Math.abs((g.cx - l.x0) - (r.x1 - g.cx)) > 0.021 || Math.abs((l.x1 - g.cx) - (g.cx - r.x0)) > 0.021) fails.push(k + ' / ' + b.n + ' "' + st + '": side L is not the mirror of side R');
              if (Math.abs((r.y1 - r.y0) - (l.y1 - l.y0)) > 0.021) fails.push(k + ': height changes with the side');
            }
          }
        }
      }
      assert.strictEqual(fails.length, 0, fails.slice(0, 12).join('\n  '));
      ['whipstock', 'spm', 'glm', 'cim', 'gauge', 'ytool', 'packer_dual', 'packer_inf', 'flowmeter', 'sssv', 'sssv_wr', 'icv', 'esp_motor', 'asv', 'tree', 'flowhead', 'sstt', 'lubricator'].forEach((k) => assert.strictEqual(D.symbolInfo[k].sym, 'asym', k));
      KEYS33.forEach((k) => { if (['tree', 'flowhead', 'sstt', 'lubricator'].indexOf(k) === -1) assert.strictEqual(D.symbolInfo[k].sym, 'mirror', k); });
    }
  },
  {
    name: 'SY7 states can be told apart, unlisted states draw as the default, and no key draws as generic',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), fails = [];
      for (const k of Object.keys(D.symbols)) {
        const f = info(D, k);
        for (const b of boxes(f.minH).slice(0, 3)) {
          const base = D.symbols[k](gOf(b));
          if (k !== 'generic' && base === D.symbols.generic(gOf(b))) fails.push(k + ' / ' + b.n + ' draws as generic');
          const listed = f.states || [];
          for (const st of STATES.slice(1)) {
            const s = D.symbols[k](gOf(b, { state: st }));
            if (KEYS.indexOf(k) !== -1 && listed.indexOf(st) === -1 && s !== base) fails.push(k + ' / ' + b.n + ': reacts to the unlisted state ' + st);
          }
          if (listed.length > 1) {
            const seen = new Set(listed.map((st) => D.symbols[k](gOf(b, { state: st }))));
            if (seen.size !== listed.length) fails.push(k + ' / ' + b.n + ': listed states draw the same fragment');
          }
          if (listed.length && KEYS.indexOf(k) !== -1 && ['sssv', 'sssv_wr'].indexOf(k) === -1 && D.symbols[k](gOf(b, { state: listed[0] })) !== base) fails.push(k + ': its first state is not what the empty state draws');
          if (D.symbols[k](gOf(b, { state: 'nonsense' })) !== base || D.symbols[k](gOf(b, { state: 7 })) !== base) fails.push(k + ': an unknown state word is not ignored');
        }
      }
      assert.strictEqual(fails.length, 0, fails.slice(0, 12).join('\n  '));
      // what each state shows, in the terms of the drawing: open ports / shifted sleeve, flapper across the bore, valve colour
      const b = { cx: 100, y0: 0, h: 80, ro: 12, ri: 9, rc: 34 }, pal = SENTINEL;
      const acc = (k, st) => (D.symbols[k](gOf(b, { state: st, pal })).match(new RegExp(pal.accent, 'g')) || []).length;
      assert.ok(acc('spm', 'live') > acc('spm', 'dummy'), 'a live valve carries the accent, a dummy does not');
      assert.ok(acc('shearout', 'closed') > acc('shearout', 'open'), 'the pump-out plug is gone when open');
      // the frac sleeve's ball: above the seat on its way down while closed, landed lower on the seat when open
      const ballY = (st) => read(D.symbols.fracsleeve(gOf(b, { state: st, pal }))).els.filter((e) => e.tag === 'circle' && e.a.fill === pal.accent).map((e) => +e.a.cy);
      assert.ok(ballY('closed').length === 1 && ballY('open').length === 1 && ballY('open')[0] > ballY('closed')[0] + 2, 'the ball lands on the seat when the sleeve is open');
      assert.ok(acc('toevalve', 'closed') > acc('toevalve', 'open'), 'burst discs only while closed');
      const fl = (st) => extent({ els: read(D.symbols.sssv(gOf(b, { state: st, pal }))).els.filter((e) => e.tag === 'polygon' && e.a.fill === pal.accent) });
      const closed = fl('closed'), open = fl('open');
      assert.ok(closed.x1 - closed.x0 > 1.7 * b.ri && closed.y1 - closed.y0 < 0.5 * b.ri, 'closed flapper lies across the bore');
      assert.ok(open.x1 - open.x0 < 0.6 * b.ri && open.y1 - open.y0 > b.ri, 'open flapper hangs along the wall');
    }
  },
  {
    name: 'SY8 hostile input: never a throw, always a well-formed fragment inside the repaired box',
    wp: WP, opts: false, timeoutMs: 240000,
    run(app, assert) {
      const D = draw(), P = D.prim, fails = [];
      const base = { cx: 100, y0: 50, y1: 130, ro: 12, ri: 9, rc: 34 };
      const hostile = [
        null, undefined, 42, 'x', [], {}, { cx: NaN, y0: Infinity, y1: -Infinity, ro: NaN, ri: 'a', rc: null },
        Object.assign({}, base, { rc: 5 }), Object.assign({}, base, { rc: 12 }), Object.assign({}, base, { ri: 12 }), Object.assign({}, base, { ri: 40 }), Object.assign({}, base, { ri: -3 }),
        Object.assign({}, base, { ro: 0 }), Object.assign({}, base, { ro: -8 }), Object.assign({}, base, { y1: 10 }), Object.assign({}, base, { y1: 50 }), Object.assign({}, base, { y1: 50.004 }),
        Object.assign({}, base, { y1: 50.3 }), Object.assign({}, base, { y1: 51 }), Object.assign({}, base, { y1: 53 }), Object.assign({}, base, { y1: 57.5 }),
        Object.assign({}, base, { rt: 34 }), Object.assign({}, base, { rt: 500 }), Object.assign({}, base, { rt: 10 }), Object.assign({}, base, { rt: 3 }), Object.assign({}, base, { rt: -2, rb: -5 }),
        Object.assign({}, base, { rb: 33 }), Object.assign({}, base, { rb: 0 }), Object.assign({}, base, { rt: 13, rb: 12.99 }), Object.assign({}, base, { rt: NaN, rb: Infinity }),
        Object.assign({}, base, { opts: { roBelow: 0.01 } }), Object.assign({}, base, { opts: { roBelow: 500, riBelow: 499 } }), Object.assign({}, base, { opts: { roBelow: -4 } }), Object.assign({}, base, { opts: { roBelow: NaN, riBelow: 'x' } }),
        Object.assign({}, base, { ro2: 1e9, ri2: -1 }), Object.assign({}, base, { opts: { side: 5, x2: 1e9, r2: -3, joint: -1, style: 9, dir: {} } }), Object.assign({}, base, { opts: { x2: -1e9, r2: 1e9, joint: 1e-9 } }),
        Object.assign({}, base, { opts: { joint: 6 }, y1: 30000 }), Object.assign({}, base, { opts: 'x' }), Object.assign({}, base, { opts: [1, 2] }),
        Object.assign({}, base, { pal: { steel: 'url(#x)', tool: '"><x' } }), Object.assign({}, base, { pal: 7 }), Object.assign({}, base, { pal: { steel: '#010203', bore: 'var(--b)', ink: {} } }),
        Object.assign({}, base, { state: {} }), Object.assign({}, base, { state: '"><x onload=1>' }), Object.assign({}, base, { uid: '"><x' }), Object.assign({}, base, { sw: 0 }), Object.assign({}, base, { sw: -1 }),
        Object.assign({}, base, { sw: 1e9 }), Object.assign({}, base, { sw: NaN }), Object.assign({}, base, { theme: {} }), Object.assign({}, base, { cx: 1e7, y0: -1e7, y1: -1e7 + 60 }),
        { cx: 0.004, y0: 0.004, y1: 0.006, ro: 0.001, ri: 0.0005, rc: 0.003 }
      ];
      for (const k of Object.keys(D.symbols)) {
        hostile.forEach((g, i) => {
          for (const st of ['', 'open', 'unset']) {
            let s, gg = (g && typeof g === 'object' && !Array.isArray(g)) ? Object.assign({}, g, st && g.state === undefined ? { state: st } : {}) : g;
            try { s = D.symbols[k](gg); } catch (e) { fails.push(k + ' #' + i + ': threw ' + e.message); return; }
            const c = P.ctx(gg, info(D, k)), R = read(s, c.uid);
            if (R.err.length) { fails.push(k + ' #' + i + ': ' + R.err.slice(0, 2).join('; ')); return; }
            const degenerate = (c.y1 - c.y0) < 0.05 || c.rc < 0.05;
            const out = inBox(R, { cx: c.cx, y0: c.y0, y1: c.y1, lim: (info(D, k).wide ? 3.2 : 1) * c.rc }, degenerate ? 0.011 : 1e-9);
            if (out.length) fails.push(k + ' #' + i + ' "' + st + '": outside the repaired box: ' + out.join('; '));
          }
        });
        if (fails.length > 30) break;
      }
      assert.strictEqual(fails.length, 0, fails.length + ' failures, first ones:\n  ' + fails.slice(0, 12).join('\n  '));
      // the repaired context keeps rc > ro > ri >= 0 and y1 >= y0 whatever comes in
      hostile.forEach((g, i) => { const c = P.ctx(g, {}); assert.ok(c.rc > c.ro && c.ro > c.ri && c.ri >= 0 && c.y1 >= c.y0 && isFinite(c.cx + c.y0 + c.y1 + c.rc + c.sw) && c.sw > 0, 'ctx #' + i); });
      // far below minH a symbol is body and bore only: at most three elements, and still the right reach
      KEYS.forEach((k) => {
        const f = info(D, k), g = Object.assign({}, base, { y1: base.y0 + f.minH * 0.2 }), R = read(D.symbols[k](g)), e = extent(R);
        assert.ok(R.err.length === 0 && R.els.length <= 4, k + ': collapsed form has ' + R.els.length + ' elements');
        if (f.seals) assert.ok(Math.max(g.cx - e.x0, e.x1 - g.cx) >= g.rc - 0.011, k + ': collapsed form still reaches the wall');
      });
      // the wrapper of reg(): a draw function that throws, returns '' or returns NaN text falls back and counts it
      const before = P.diag.fallback;
      P.reg('zz_throw', { minH: 10 }, () => { throw new Error('boom'); });
      P.reg('zz_empty', { minH: 10 }, () => '');
      P.reg('zz_nan', { minH: 10 }, () => '<path d="MNaN 0"/>');
      ['zz_throw', 'zz_empty', 'zz_nan'].forEach((k) => { const R = read(D.symbols[k](base)); assert.strictEqual(R.err.length, 0, k + ': ' + R.err.join('; ')); delete D.symbols[k]; delete D.symbolInfo[k]; });
      assert.strictEqual(P.diag.fallback, before + 3, 'each rescue is counted');
      P.diag.fallback = before; P.diag.error = '';
    }
  },
  {
    name: 'SY9 size: under 8 kB at the normal box, under 40 kB in a 20,000 px band',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), big = [], t0 = Date.now(); let total = 0, n = 0;
      for (const k of Object.keys(D.symbols)) {
        const minH = info(D, k).minH;
        for (const st of STATES) {
          const s = D.symbols[k]({ cx: 100, y0: 50, y1: 50 + 2 * minH, ro: 12, ri: 9, rc: 34, state: st });
          total += s.length; n++;
          if (s.length > 8000) big.push(k + ' "' + st + '": ' + s.length + ' B at the normal box');
        }
        for (const b of [{ ro: 12, ri: 9, rc: 34 }, { ro: 30, ri: 23, rc: 90 }, { ro: 4, ri: 3, rc: 9 }]) {
          const g = { cx: 200, y0: 0, y1: 20000, ro: b.ro, ri: b.ri, rc: b.rc }, s = D.symbols[k](g), R = read(s);
          if (s.length > 40000) big.push(k + ': ' + s.length + ' B in a 20,000 px band');
          if (R.err.length) big.push(k + ' in a 20,000 px band: ' + R.err[0]);
          const out = R.err.length ? [] : inBox(R, { cx: g.cx, y0: g.y0, y1: g.y1, lim: limOf(D, k, g) }, 1e-9);
          if (out.length) big.push(k + ' in a 20,000 px band: ' + out[0]);
        }
      }
      assert.strictEqual(big.length, 0, big.slice(0, 12).join('\n  '));
      assert.ok(total / n < 3000, 'mean fragment size ' + Math.round(total / n) + ' B');
      assert.ok(Date.now() - t0 < 20000, 'drawing time');
    }
  },
  {
    name: 'SY10 options: crossover sizes, half-cut entry guide, check valve direction, pipe ticks, entered radii',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), b = { cx: 100, y0: 0, y1: 60, ro: 12, ri: 9, rc: 34 };
      const atBottom = (s) => { const R = read(s); let m = 0; R.els.forEach((e) => e.pts.forEach((p) => { if (Math.abs(p[1] - b.y1) < 1e-9) m = Math.max(m, Math.abs(p[0] - b.cx)); })); return m; };
      const atTop = (s) => { const R = read(s); let m = 0; R.els.forEach((e) => e.pts.forEach((p) => { if (Math.abs(p[1] - b.y0) < 1e-9) m = Math.max(m, Math.abs(p[0] - b.cx)); })); return m; };
      const down = D.symbols.xover(Object.assign({}, b, { opts: { roBelow: 8 } })), up = D.symbols.xover(Object.assign({}, b, { opts: { roBelow: 18, riBelow: 14 } })), plain = D.symbols.xover(b);
      assert.strictEqual(atTop(down), 12); assert.strictEqual(atBottom(down), 8, 'crossover ends at the smaller pipe below');
      assert.strictEqual(atTop(up), 12); assert.strictEqual(atBottom(up), 18, 'crossover ends at the larger pipe below');
      assert.strictEqual(atTop(plain), 12); assert.strictEqual(atBottom(plain), 12, 'without a size below the crossover returns to the pipe');
      assert.strictEqual(D.symbols.xover(Object.assign({}, b, { ro2: 8, ri2: 6 })), D.symbols.xover(Object.assign({}, b, { opts: { roBelow: 8, riBelow: 6 } })), 'g.ro2 / g.ri2 read as roBelow / riBelow');
      assert.strictEqual(D.symbols.xover(Object.assign({}, b, { opts: { roBelow: 12.2 } })), plain, 'an equal size below is no taper');
      // every other key meets the pipe above and below at the pipe radius (wall edge on ro), unless the string ends at it
      Object.keys(D.symbols).forEach((k) => {
        const f = D.symbolInfo[k], s = D.symbols[k](Object.assign({}, b, { y1: b.y0 + Math.max(60, 2 * f.minH) })), R = read(s), yb = b.y0 + Math.max(60, 2 * f.minH);
        if (KEYS.indexOf(k) === -1 || f.wide) return;            // surface keys stand on y1 (SY17)
        const has = (y) => R.els.some((e) => e.pts.some((p) => Math.abs(p[1] - y) < 1e-9 && Math.abs(Math.abs(p[0] - b.cx) - b.ro) < 0.011));
        if (f.end !== 'top' && f.end !== 'both' && k !== 'stem') assert.ok(has(b.y0), k + ': a wall edge at the pipe radius on the top edge');      // a stem starts with its fishing neck
        if (f.end !== 'bot' && f.end !== 'both') assert.ok(has(yb), k + ': a wall edge at the pipe radius on the bottom edge');
      });
      const bell = D.symbols.guide(b), mule = D.symbols.guide(Object.assign({}, b, { opts: { style: 'mule' } })), eb = extent(read(bell)), em = extent(read(mule));
      assert.ok(mule !== bell && eb.x1 - b.cx > b.ro + 1 && Math.abs(em.x1 - b.cx - b.ro) < 0.011, 'bell flares, the half-cut end keeps the pipe radius');
      assert.ok(D.symbols.guide(Object.assign({}, b, { opts: { style: 'mule', side: 'L' } })) !== mule, 'the cut turns with the side');
      const cu = D.symbols.checkv(Object.assign({}, b, { pal: SENTINEL })), cd = D.symbols.checkv(Object.assign({}, b, { pal: SENTINEL, opts: { dir: 'down' } }));
      const pop = (s) => extent({ els: read(s).els.filter((e) => e.tag === 'polygon' && e.a.fill === SENTINEL.accent) });
      assert.ok(cu !== cd && Math.abs((pop(cu).y0 + pop(cu).y1) / 2 + (pop(cd).y0 + pop(cd).y1) / 2 - (b.y0 + b.y1)) < 0.05, 'the check valve turns over about the middle of its band');
      const p0 = D.symbols.pipe(Object.assign({}, b, { y1: 200 })), p1 = D.symbols.pipe(Object.assign({}, b, { y1: 200, opts: { joint: 40 } }));
      assert.strictEqual(read(p1).els.length - read(p0).els.length, 4, 'coupling ticks at 40, 80, 120 and 160 px');
      // entered radii: the body follows rt, the bore follows rb
      const maxR = (s) => { const e = extent(read(s)); return Math.max(b.cx - e.x0, e.x1 - b.cx); };
      assert.ok(Math.abs(maxR(D.symbols.nipple(Object.assign({}, b, { rt: 20 }))) - 20) < 0.011 && Math.abs(maxR(D.symbols.nipple(Object.assign({}, b, { rt: 15 }))) - 15) < 0.011, 'nipple body at the entered radius');
      assert.ok(D.symbols.nipple(Object.assign({}, b, { rb: 6 })) !== D.symbols.nipple(b) && D.symbols.sssv(Object.assign({}, b, { y1: 90, rb: 6 })) !== D.symbols.sssv(Object.assign({}, b, { y1: 90 })), 'entered bore changes the drawing');
      assert.ok(maxR(D.symbols.generic(Object.assign({}, b, { rt: 500 }))) < b.rc - 0.5, 'a body never sits on the casing wall');
    }
  },
  {
    name: 'SY11 gallery: one self-contained SVG per theme with every key at three sizes; keys, cols, sizes, order, wide cells',
    wp: WP, opts: false,
    run(app, assert) {
      const ctx = load({}), D = ctx.WTS_schem_draw, NS = 'http:' + '//www' + '.w3.org/2000/svg';
      const wellFormed = (svg) => {
        const stack = [], T = /<(\/?)([A-Za-z][A-Za-z0-9]*)((?:\s+[A-Za-z_:][-A-Za-z0-9_:.]*="[^"<>]*")*)\s*(\/?)>|([^<]+)/y; let i = 0, m;
        while (i < svg.length) { T.lastIndex = i; m = T.exec(svg); if (!m) return 'broken at ' + i + ': ' + svg.slice(i, i + 40); i = T.lastIndex; if (m[5] !== undefined) { if (stack[stack.length - 1] !== 'text') return 'text outside a text element'; continue; } if (m[1]) { if (stack.pop() !== m[2]) return 'unbalanced ' + m[2]; } else if (!m[4]) stack.push(m[2]); }
        return stack.length ? 'unclosed ' + stack.join() : '';
      };
      const all = Object.keys(D.symbols);
      ['dark', 'paper'].forEach((th) => {
        const svg = D.gallery(th);
        assert.ok(svg.indexOf('<svg xmlns="' + NS + '"') === 0 && /<\/svg>$/.test(svg), th + ': an svg element');
        assert.strictEqual(wellFormed(svg), '', th + ': well formed');
        assert.ok(!/NaN|undefined|Infinity/.test(svg) && !/<script|<style|\son[a-z]+=|href=|url\(|var\(/i.test(svg), th + ': clean');
        const m = svg.match(/^<svg[^>]* width="([\d.]+)" height="([\d.]+)" viewBox="0 0 ([\d.]+) ([\d.]+)"/);
        assert.ok(m && +m[1] === +m[3] && +m[2] === +m[4] && +m[1] > 400 && +m[2] > 400, th + ': width, height and viewBox');
        assert.ok(svg.indexOf('<rect x="0" y="0" width="' + m[1] + '" height="' + m[2] + '" fill="' + D.prim.BG[th] + '"/>') !== -1, th + ': own background');
        all.forEach((k) => assert.ok(svg.indexOf('>' + k + '</text>') !== -1, th + ': caption ' + k));
        assert.strictEqual(D.gallery(th), svg, th + ': deterministic');
        assert.ok(!/ id="/.test(svg), th + ': no ids');
      });
      assert.ok(D.gallery('dark') !== D.gallery('paper'));
      assert.strictEqual(D.gallery('nonsense'), D.gallery('dark'), 'an unknown theme is dark');
      // keys: limits and orders the list; unknown keys are skipped
      const two = D.gallery('paper', { keys: ['sssv', 'nope', 'pipe', 'sssv'] });
      assert.ok(two.indexOf('>sssv</text>') !== -1 && two.indexOf('>pipe</text>') !== -1 && two.indexOf('>packer</text>') === -1 && two.indexOf('>sssv</text>') < two.indexOf('>pipe</text>'));
      // three sizes for every key and one more drawing per state that looks different
      const count = (svg, label) => (svg.match(new RegExp('>' + label + '</text>', 'g')) || []).length;
      const one = D.gallery('dark', { keys: ['pipe'] }), sl = D.gallery('dark', { keys: ['sleeve'] }), sv = D.gallery('dark', { keys: ['sssv'] });
      assert.ok(count(one, 'S') === 1 && count(one, 'M') === 1 && count(one, 'L') === 1 && count(one, 'open') === 0, 'pipe: three sizes, no state');
      assert.ok(count(sl, 'open') === 1 && count(sl, 'closed') === 0, 'sleeve: the open state is shown, closed is the default drawing');
      assert.ok(count(sv, 'open') === 1 && count(sv, 'closed') === 1, 'sssv: both states beside its neutral drawing');
      const casing = (svg) => (svg.match(/stroke-width="2"/g) || []).length;
      assert.strictEqual(casing(one), 6, 'two casing wall lines per drawing');
      // cols and sizes
      const w = (svg) => +svg.match(/ width="([\d.]+)"/)[1], h = (svg) => +svg.match(/ height="([\d.]+)"/)[1];
      const k8 = KEYS69.slice(0, 8), c2 = D.gallery('dark', { keys: k8, cols: 2 }), c4 = D.gallery('dark', { keys: k8, cols: 4 });
      assert.ok(w(c4) > w(c2) * 1.5 && h(c2) > h(c4) * 1.5, 'cols changes the grid');
      const small = D.gallery('dark', { keys: ['packer'], sizes: [{ name: 'only', ro: 6, ri: 4.3, rc: 18, k: 1 }] });
      assert.ok(count(small, 'only') === 1 && count(small, 'M') === 0 && w(small) < w(D.gallery('dark', { keys: ['packer'] })), 'sizes replaces the three sizes');
      // captions are text: a title or a size name with markup characters is escaped, a colour that is not one is not used
      const esc = D.gallery('paper', { keys: ['pipe', 'a<b'], title: 'T <1> & "2" \'3\'', pal: { steel: 'red"><' },
                                       sizes: [{ name: '<S&>"', ro: 6, ri: 4.3, rc: 18, k: 1, state: '<x>', opts: { side: '<L>' } }] });
      assert.strictEqual(wellFormed(esc), '', 'captions with markup characters: well formed');
      assert.ok(esc.indexOf('>T &lt;1&gt; &amp; &quot;2&quot; &#39;3&#39;</text>') !== -1 && esc.indexOf('>&lt;S&amp;&gt;&quot;</text>') !== -1, 'title and size name are escaped');
      assert.ok(esc.indexOf('a<b') === -1 && esc.indexOf('red') === -1 && esc.indexOf('<x>') === -1 && esc.indexOf('<L>') === -1, 'nothing of the input reaches the markup unescaped');
      // SYMBOL_KEYS of the drawing core orders the default list; keys it does not know come after
      D.SYMBOL_KEYS = ['packer', 'pipe', 'unknown_key'];
      const ord = D.gallery('dark');
      assert.ok(ord.indexOf('>packer</text>') < ord.indexOf('>pipe</text>') && ord.indexOf('>pipe</text>') < ord.indexOf('>pup</text>') && ord.indexOf('unknown_key') === -1);
      delete D.SYMBOL_KEYS;
      // a wide key gets a wider cell; a key that throws or returns nothing does not break the sheet
      D.prim.reg('zz_wide', { minH: 20, wide: true }, (c) => D.prim.rect(c, c.cx - 3 * c.rc, c.y0, c.cx + 3 * c.rc, c.y1, 'tool', 'toolEdge'));
      D.symbols.zz_bad = () => { throw new Error('x'); };
      const wd = D.gallery('dark', { keys: ['zz_wide'] }), nr = D.gallery('dark', { keys: ['generic'] }), bad = D.gallery('dark', { keys: ['zz_bad', 'pipe'] });
      assert.ok(w(wd) > w(nr) * 2.5, 'wide cell ' + w(wd) + ' against ' + w(nr));
      assert.strictEqual(wellFormed(bad), ''); assert.ok(bad.indexOf('>zz_bad</text>') !== -1 && bad.indexOf('>pipe</text>') !== -1);
      const R = read(D.symbols.zz_wide({ cx: 0, y0: 0, y1: 40, ro: 6, ri: 4, rc: 10 }));
      assert.deepStrictEqual(inBox(R, { cx: 0, y0: 0, y1: 40, lim: 32 }, 1e-9), [], 'a wide key may reach 3.2 × rc'); assert.ok(extent(R).x1 > 29);
      // the string end flags keep a pipe stub away
      const stubs = (k) => (D.gallery('dark', { keys: [k], sizes: [{ name: 'a', ro: 6, ri: 4.3, rc: 18, k: 1 }] }).length);
      assert.ok(stubs('bullplug') > 0 && D.symbolInfo.bullplug.end === 'bot' && D.symbolInfo.hanger_tbg.end === 'top' && D.symbolInfo.bridgeplug.end === 'both');
    }
  },
  {
    name: 'SY13 primitives: numbers, the box clamp, repetition, layout, context and registration',
    wp: WP, opts: false,
    run(app, assert) {
      const D = load({}).WTS_schem_draw, P = D.prim, d = P.diag;
      // numbers
      assert.strictEqual(P.n(1.006), '1.01'); assert.strictEqual(P.n(1.004), '1'); assert.strictEqual(P.n(-0.004), '0'); assert.strictEqual(P.n(12), '12'); assert.strictEqual(P.n(3.10), '3.1'); assert.strictEqual(P.n(-7.256), '-7.26');
      const nf = d.nonFinite; assert.strictEqual(P.n(NaN), '0'); assert.strictEqual(P.n(Infinity), '0'); assert.strictEqual(P.n('5'), '0'); assert.strictEqual(d.nonFinite, nf + 3); d.nonFinite = nf;
      assert.strictEqual(P.clamp(5, 0, 3), 3); assert.strictEqual(P.clamp(-1, 0, 3), 0); assert.strictEqual(P.clamp(2, 4, 1), 4, 'the lower bound wins'); assert.strictEqual(P.lerp(2, 6, 0.25), 3);
      // the path builder: absolute commands, H / V shorthand, repeated points dropped, Z returns to the start
      const c = P.ctx({ cx: 100, y0: 10, y1: 50, ro: 6, ri: 4, rc: 18 });
      assert.strictEqual(P.pathD(c).M(90, 20).L(95, 20).L(95, 30).L(95, 30).L(97.123, 31.987).Z().L(90, 25).d(), 'M90 20H95V30L97.12 31.99ZV25');
      assert.strictEqual(P.pathD(c).M(90, 20).Q(91, 21, 92, 22).C(93, 23, 94, 24, 95, 25).d(), 'M90 20Q91 21 92 22C93 23 94 24 95 25');
      assert.strictEqual(P.pathD(c).poly([[90, 20], [95, 20], [95, 30]], true).d(), 'M90 20H95V30Z'); assert.strictEqual(P.pathD(c).d(), '');
      // the box clamp: a point outside is pulled onto the edge and counted; float noise at the edge is not
      let k = d.clamp;
      assert.strictEqual(P.pathD(c).M(60, 0).L(140, 90).d(), 'M82 10L118 50'); assert.strictEqual(d.clamp, k + 4);
      assert.strictEqual(P.pathD(c).M(82 - 1e-9, 10).L(118 + 1e-9, 50).d(), 'M82 10L118 50'); assert.strictEqual(d.clamp, k + 4, 'no count for float noise');
      k = d.nonFinite; assert.strictEqual(P.pathD(c).M(NaN, Infinity).d(), 'M100 10'); assert.strictEqual(d.nonFinite, k + 2);
      d.clamp = 0; d.nonFinite = 0;
      // rounding goes inwards when the edge itself has more than 2 decimals
      const c2 = P.ctx({ cx: 100.337, y0: 10.004, y1: 50.006, ro: 6, ri: 4, rc: 18 });
      assert.strictEqual(P.pathD(c2).M(c2.cx - 18, c2.y0).L(c2.cx + 18, c2.y1).d(), 'M82.34 10.01L118.33 50'); assert.strictEqual(d.clamp, 0);
      assert.ok(/ x="82\.34" y="10\.01" width="35\.99" height="39\.99"/.test(P.rect(c2, c2.cx - 18, c2.y0, c2.cx + 18, c2.y1, 'tool', 'none')));
      assert.strictEqual(P.rect(c, 90, 20, 90, 30, 'tool', 'none'), '', 'a rect without area is not drawn'); assert.strictEqual(P.rect(c, 90, 20, 95, 20.001, 'tool', 'none'), '');
      assert.ok(/<rect x="90" y="20" width="5" height="10" fill="#[0-9a-f]{6}" stroke="none"\/>/.test(P.rect(c, 95, 30, 90, 20, 'tool', 'none')), 'corners in any order');
      assert.ok(/ r="1.5"/.test(P.circle(c, 116, 30, 5, 'accent', 'ink')) && / r="2"/.test(P.circle(c, 116, 30, 5, 'accent', 'none')) && /stroke-width="1"/.test(P.circle(c, 116, 30, 5, 'accent', 'ink')), 'a circle shrinks to keep its paint inside');
      assert.ok(/<rect x="82.5" y="10.5" width="35" height="39"/.test(P.rect(c, 60, 0, 140, 90, 'tool', 'ink')), 'a stroked rect on the box edge keeps its outline inside');
      assert.strictEqual(P.circle(c, 118, 30, 5, 'accent', 'ink'), ''); assert.strictEqual(P.poly(c, [[90, 20], [95, 20]], 'tool', 'none'), '', 'a polygon needs three points');
      assert.ok(/stroke-linejoin="round"/.test(P.path(c, 'M90 20L95 30', 'none', 'ink')) && !/stroke-width/.test(P.path(c, 'M90 20L95 30', 'tool', 'none')), 'round joins on stroked paths, no width without a stroke');
      assert.strictEqual(P.path(c, P.pathD(c), 'tool', 'none'), '', 'an empty path is not drawn');
      assert.strictEqual(P.col(c, 'none'), 'none'); assert.strictEqual(P.col(c, ''), 'none'); assert.strictEqual(P.col(c, 'tool'), P.PAL.dark.tool);
      k = d.colour; assert.strictEqual(P.col(c, '#ff0000'), P.PAL.dark.ink, 'only palette keys are colours'); assert.strictEqual(d.colour, k + 1); d.colour = k;
      // rep: centres of equal cells, at least one, never more than the cap, never a loop
      assert.deepStrictEqual(Array.from(P.rep(0, 10, 2.5)), [1.25, 3.75, 6.25, 8.75]); assert.deepStrictEqual(Array.from(P.rep(0, 10, 100)), [5]);
      assert.strictEqual(P.rep(0, 1e6, 1).length, 160); assert.strictEqual(P.rep(0, 1e6, 1, { max: 7 }).length, 7); assert.strictEqual(P.rep(0, 10, 0).length, 1); assert.strictEqual(P.rep(0, 10, NaN).length, 1);
      assert.strictEqual(P.rep(0, 10, -3, { min: 3 }).length, 3); assert.strictEqual(P.rep(10, 10, 1).length, 0); assert.strictEqual(P.rep(10, 0, 1).length, 0); assert.strictEqual(P.rep(0, Infinity, 1).length, 0);
      // stack: natural heights with the spare to the flex parts; shrinks towards the minima; below them in proportion
      const parts = [['a', 2, 4, 1], ['b', 6, 10, 0], ['c', 2, 6, 3]];
      let L = P.stack(100, 140, parts); assert.deepStrictEqual([L.a.h, L.b.h, L.c.h], [9, 10, 21]); assert.deepStrictEqual([L.a.a, L.a.b, L.b.b, L.c.b], [100, 109, 119, 140]);
      L = P.stack(0, 20, parts); assert.deepStrictEqual([L.a.h, L.b.h, L.c.h], [4, 10, 6]);
      L = P.stack(0, 15, parts); assert.deepStrictEqual([L.a.h, L.b.h, L.c.h], [3, 8, 4]);
      L = P.stack(0, 5, parts); assert.deepStrictEqual([L.a.h, L.b.h, L.c.h], [1, 3, 1]);
      L = P.stack(0, 0, parts); assert.strictEqual(L.a.h + L.b.h + L.c.h, 0);
      L = P.stack(0, 40, [['a', 1, 4, 0], ['b', 1, 6, 0]]); assert.deepStrictEqual([L.a.h, L.b.h], [16, 24], 'without a flex part the whole stack scales');
      // ctx: what a symbol reads
      const cc = P.ctx({ cx: 5, y0: 40, y1: 10, ro: 6, ri: 4, rc: 18, rt: 9, rb: 3, sw: 2, state: 'open', theme: 'paper', uid: 'a b"c', opts: { side: 'L', roBelow: 4, riBelow: 3 } }, { minH: 20, wide: true });
      assert.deepStrictEqual([cc.y0, cc.y1, cc.h, cc.w, cc.t, cc.rt, cc.rb, cc.sw, cc.state, cc.theme, cc.side, cc.uid, cc.ro2, cc.ri2, cc.lim, cc.xa, cc.xb, cc.wide], [10, 40, 30, 12, 2, 9, 3, 2, 'open', 'paper', -1, 'abc', 4, 3, 57.6, -52.6, 62.6, true]);
      assert.ok(cc.small && cc.th === cc.sw && cc.hv > cc.sw && cc.u === 2 && cc.pal.tool === P.PAL.paper.tool && cc.hn === 30, 'on a small pipe the light weight is the stroke width');
      const cb = P.ctx({ cx: 0, y0: 0, y1: 200, ro: 12, ri: 9, rc: 34, sw: 2 }, { minH: 20 });
      assert.ok(!cb.small && cb.th === 1.4 && cb.hv === 3.2, 'a large pipe in a tall band keeps the light weight 0.7 × sw');
      assert.ok(P.ctx({ cx: 0, y0: 0, y1: 39, ro: 12, ri: 9, rc: 34 }, { minH: 20 }).small && P.ctx({ cx: 0, y0: 0, y1: 200, ro: 12, ri: 9, rc: 34, sw: 0.5 }, { minH: 20 }).th === 0.5, 'a short band is small too; the light weight never drops below 0.5');
      assert.strictEqual(P.ctx({ cx: 0, y0: 0, y1: 500, ro: 6, ri: 4, rc: 18 }, { minH: 20 }).hn, 34, 'natural height: 1.7 × minH at the small radial scale');
      assert.strictEqual(P.ctx({ cx: 0, y0: 0, y1: 500, ro: 12, ri: 9, rc: 34 }, { minH: 20 }).hn, 68, 'and in proportion to the pipe radius');
      const c0 = P.ctx({});
      assert.ok(c0.side === 1 && c0.state === '' && c0.rt === null && c0.rb === null && c0.ro2 === null && c0.sw === 1 && c0.theme === 'dark' && c0.uid === '');
      // rad / rad0 / bor / reach
      const cm = P.ctx({ cx: 0, y0: 0, y1: 40, ro: 12, ri: 9, rc: 34 });
      assert.strictEqual(P.rad(cm, 0.25, 1, 0.5), 17.5); assert.strictEqual(P.rad(cm, 0.5, 1, 0.3), 15.6, 'capped by the pipe radius'); assert.strictEqual(P.rad(cm, 0.01, 2, 1), 14, 'at least the minimum');
      assert.ok(Math.abs(P.rad(cm, 5, 1, 9) - (12 + 22 * 0.86)) < 1e-9, 'a body stays off the wall');
      assert.strictEqual(P.rad(cm, 0.25), 17.5, 'the floor and the cap are optional'); assert.strictEqual(P.rad0(cm, 0.25), 17.5); assert.strictEqual(P.rad(cm), 17.5, 'a quarter of the annulus without a share');
      const ce = P.ctx({ cx: 0, y0: 0, y1: 40, ro: 12, ri: 9, rc: 34, rt: 20, rb: 5 });
      assert.strictEqual(P.rad(ce, 0.25, 1, 0.5), 20); assert.strictEqual(P.rad0(ce, 0.25, 1, 0.5), 17.5, 'rad0 never reads the entered radius'); assert.strictEqual(P.bor(ce, 20), 5); assert.strictEqual(P.bor(cm, 17.5), 9);
      assert.strictEqual(P.bor(cm, 17.5, 0.5), 4.5); assert.strictEqual(P.bor(P.ctx({ cx: 0, y0: 0, y1: 40, ro: 12, ri: 9, rc: 34, rb: 99 }), 16), 14.4, 'a bore stays inside its body');
      assert.strictEqual(P.reach(cm), 34); assert.strictEqual(P.reach(P.ctx({ cx: 0, y0: 0, y1: 40, ro: 12, ri: 9, rc: 34, state: 'unset' })), 23);
      assert.strictEqual(P.reach(P.ctx({ cx: 0, y0: 0, y1: 40, ro: 12, ri: 9, rc: 34, state: 'unset', rt: 28 })), 28, 'an unset tool is drawn at its entered radius');
      // onSeat: the ball rests on the tapered face (distance from its centre to the face = its radius)
      const r = 9, rh = 4, ya = 100, t = 4, rb = 5, yc = P.onSeat(r, rh, ya, t, rb), len = Math.hypot(r - rh, t);
      assert.ok(Math.abs(Math.abs((0 - r) * t - (yc - ya) * (rh - r)) / len - rb) < 1e-9 && yc < ya + t, 'ball centre ' + yc);
      assert.strictEqual(P.onSeat(4, 4, 100, 3, 2), 100, 'no seat, no drop');
      // sideX and mirror
      assert.strictEqual(P.sideX(P.ctx({ cx: 50, opts: { side: 'L' } }))(7), 43); assert.strictEqual(P.sideX(P.ctx({ cx: 50 }))(7), 57); assert.strictEqual(P.mirror((sd) => (sd > 0 ? 'R' : 'L')), 'RL');
      // reg: info is normalised, the symbol is returned and registered, the draw function gets the context
      let seen = null;
      const f = P.reg('zz_reg', { minH: -5, seals: 1, sym: 'weird', states: ['open', 'closed'], end: 'sideways', extra: 1 }, (cx) => { seen = cx; return P.pipe(cx, cx.y0, cx.y1); }, { fill: 'steel' });
      assert.deepStrictEqual(JSON.parse(JSON.stringify(D.symbolInfo.zz_reg)), { minH: 16, seals: true, wide: false, sym: 'mirror', states: ['open', 'closed'] });
      assert.ok(f === D.symbols.zz_reg && f({ cx: 0, y0: 0, y1: 30, ro: 6, ri: 4, rc: 18 }).indexOf('<rect') === 0 && seen && seen.h === 30 && seen.hn === 16 * 1.7);
      assert.strictEqual(read(f({ cx: 0, y0: 0, y1: 2, ro: 6, ri: 4, rc: 18 })).err.length, 0, 'below the collapse height the draw function is not called');
      assert.strictEqual(d.clamp + d.nonFinite + d.fallback + d.colour, 0);
    }
  },
  {
    name: 'SY14 primitives: every shape primitive draws inside its box at four sizes, palette colours only, no rescue',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), P = D.prim, d = P.diag, fails = [], allowed = new Set(Object.values(SENTINEL).concat(['none']));
      const sizes = [{ ro: 6, ri: 4.3, rc: 18, h: 40 }, { ro: 12, ri: 9, rc: 34, h: 80 }, { ro: 30, ri: 23, rc: 90, h: 400 }, { ro: 12, ri: 9, rc: 13, h: 60 }];
      sizes.forEach((z, zi) => {
        const g = { cx: 200.5, y0: 30.25, y1: 30.25 + z.h, ro: z.ro, ri: z.ri, rc: z.rc, pal: SENTINEL }, c = P.ctx(g), cx = c.cx, a = c.y0 + z.h * 0.2, b = c.y1 - z.h * 0.2, R = P.rad(c, 0.26, 1.5, 0.45), ym = (a + b) / 2;
        const draws = {
          band: () => P.band(c, c.ro, c.rc, a, b, 'tool', 'toolEdge'), bandSolid: () => P.band(c, 0, c.ro, a, b, 'tool', 'none'), bore: () => P.bore(c, c.ri, c.y0, c.y1),
          pipe: () => P.pipe(c, c.y0, c.y1), pipeTool: () => P.pipe(c, a, b, { fill: 'tool', edge: 'toolEdge', bore: false, ro: R, ri: c.ri * 0.5 }),
          shape: () => P.shape(c, [[c.ro, c.y0], [R, a], [R, b], [c.ro, c.y1]], [[c.ri, c.y0], [c.ri * 0.6, ym], [c.ri, c.y1]], 'tool', 'toolEdge'),
          shapeSolid: () => P.shape(c, [[c.ro, a], [R, ym], [c.ro, b]], null, 'tool', 'toolEdge'), shapeCaps: () => P.shape(c, [[R, c.y0], [R, c.y1]], c.ri, 'tool', 'toolEdge', c.sw, { capTop: true, capBot: true, bore: 'hatch' }),
          body: () => P.body(c, c.y0, c.y1, R, P.bor(c, R)), bodyOpts: () => P.body(c, a, b, R, c.ri * 0.5, { rTop: R, rBot: c.ri + 0.5, riTop: 0, riBot: c.ri, fill: 'steel', edge: 'steelEdge', slope: 0.4, chMax: 0.1 }),
          taper: () => P.taper(c, a, b, c.ro, c.ri, c.rc, c.ro), swell: () => P.swell(c, c.ro, c.rc, a, b, 0.2, 'rubber', 'line', c.th), swellFlat: () => P.swell(c, c.ro, c.rc, a, b, 0, 'rubber', 'none'),
          shoulderUp: () => P.shoulder(c, c.ro, c.rc, a, b, 1, 'tool', 'toolEdge'), shoulderDn: () => P.shoulder(c, c.ro, c.rc, a, b, -1, 'tool', 'toolEdge'),
          element: () => P.element(c, c.ro, c.rc, a, b), element1: () => P.element(c, c.ro, c.rc, a, a + 4, { n: 1, rings: false }), slipsUp: () => P.slips(c, c.ro, c.rc, a, ym, 1), slipsDn: () => P.slips(c, c.ro, c.rc, ym, b, -1, { cone: false, fill: 'steel' }),
          ports: () => P.ports(c, c.ri, R, [a, ym, b], 3), portsEdge: () => P.ports(c, c.ri, c.rc, [c.y0, c.y1], 6, { fill: 'accent', edge: 'ink' }), ports1: () => P.ports1(c, -1, c.ri, R, [ym], 3, 'steelEdge'),
          slots: () => P.slots(c, c.ro, a, b), holes: () => P.holes(c, c.ro * 0.8, a, b), wrap: () => P.wrap(c, c.ro, c.rc, a, b), wrapFull: () => P.wrap(c, 0, c.ro, a, b, { pitch: 3, stroke: 'line' }),
          mesh: () => P.mesh(c, c.ro, c.rc, a, b), meshFull: () => P.mesh(c, 0, c.rc, c.y0, c.y1), hatch: () => P.hatch(c, cx - c.rc, cx + c.rc, c.y0, c.y1), hatchBack: () => P.hatch(c, cx + c.rc, cx - c.ro, a, b, { dir: -1, pitch: 2.5 }),
          hatchInto: () => P.path(c, P.hatchInto(P.pathD(c), cx - c.ro, cx + c.ro, a, b, 3, 1, 50), 'none', 'hatch', c.th),
          spring: () => P.spring(c, cx - c.ri, cx + c.ri, a, b), flapperClosed: () => P.flapper(c, c.ri, ym, 1, { pos: 'closed' }), flapperOpen: () => P.flapper(c, c.ri, a, -1, { pos: 'open', len: b - a }), flapperHalf: () => P.flapper(c, c.ri, a, 1, { pos: 'half', len: b - a }),
          ball: () => P.ball(c, cx, ym, c.ri * 0.7), ballvOpen: () => P.ballv(c, c.ri, ym, true), ballvShut: () => P.ballv(c, c.ri, ym, false), seatUp: () => P.seat(c, c.ri, c.ri * 0.4, a, ym, 1), seatDn: () => P.seat(c, c.ri, c.ri * 0.4, ym, b, -1, 'accent', 'ink'),
          capsule: () => P.capsule(c, cx + c.ro, cx + c.rc, a, b, 'accent', 'ink', c.th), capsuleWide: () => P.capsule(c, cx - c.rc, cx + c.rc, ym - 2, ym + 2, 'ring', 'ink', c.th),
          pocket: () => P.pocket(c, 1, P.rad(c, 0.55, 3, 1.1), a, b).s, pocketLeft: () => P.pocket(c, -1, P.rad(c, 0.55, 3, 1.1), c.y0, c.y1, { open: 0.5, fill: 'steel', edge: 'steelEdge' }).s,
          tick: () => P.tick(c, c.ri, R, ym), arrowDn: () => P.arrow(c, cx, a, b), arrowUp: () => P.arrow(c, cx, b, a, 'ink', c.hv), ctl: () => P.ctl(c, 1, R, a), ctlBare: () => P.ctl(c, -1, R, c.y0 + 0.5, true),
          floatValve: () => P.floatValve(c, c.ri, a, b), sealBands: () => P.sealBands(c, c.ro, R, a, b), sealOne: () => P.sealBands(c, c.ro, R, a, a + 5, 1), nipple: () => P.nippleBody(c).s, nogo: () => P.nippleBody(c, { nogo: true }).s,
          innerSleeve: () => P.innerSleeve(c, c.ri, a, b).s, seatSleeve: () => P.seatSleeve(c, c.ri, a, b, true), seatSleeveEmpty: () => P.seatSleeve(c, c.ri, a, b, false), espBody: () => P.espBody(c).s,
          jacket: () => P.jacket(c, (ya, yb, Rj) => P.wrap(c, c.ro, Rj, ya, yb)), collapsed: () => P.collapsed(c, { seals: true }, {}), collapsedSteel: () => P.collapsed(c, { seals: false }, { fill: 'steel' }), collapsedShut: () => P.collapsed(c, { seals: false }, { closed: true }),
          line: () => P.line(c, cx - c.rc, c.y0, cx + c.rc, c.y1, 'accent', c.hv), circle: () => P.circle(c, cx, ym, c.ri, 'accent', 'ink', c.th), poly: () => P.poly(c, [[cx - c.rc, c.y0], [cx + c.rc, c.y0], [cx, c.y1]], 'tool', 'toolEdge')
        };
        Object.keys(draws).forEach((name) => {
          const before = snap(d); let s;
          try { s = draws[name](); } catch (e) { fails.push(name + ' #' + zi + ': threw ' + e.message); return; }
          if (typeof s !== 'string' || !s) { fails.push(name + ' #' + zi + ': drew nothing'); return; }
          const R2 = read(s);
          if (R2.err.length) fails.push(name + ' #' + zi + ': ' + R2.err.slice(0, 2).join('; '));
          const out = R2.err.length ? [] : inBox(R2, { cx: c.cx, y0: c.y0, y1: c.y1, lim: c.rc }, 1e-9);
          if (out.length) fails.push(name + ' #' + zi + ': ' + out.join('; '));
          for (const col of R2.colours) if (!allowed.has(col)) fails.push(name + ' #' + zi + ': colour ' + col);
          if (snap(d) !== before) fails.push(name + ' #' + zi + ': rescued');
          if (draws[name]() !== s) fails.push(name + ' #' + zi + ': not deterministic');
        });
        // every exported drawing primitive is exercised above (the list is frozen in SY1)
        if (zi === 0) {
          const used = Object.keys(draws).join(' ') + ' hatchInto pathD path rect', skip = ['BG', 'KEYS', 'PAL', 'STATES', 'diag', 'n', 'clamp', 'lerp', 'palette', 'ctx', 'rad', 'rad0', 'bor', 'reach', 'col', 'rep', 'stack', 'mirror', 'onSeat', 'sideX', 'reg', 'nippleBody', 'body'];
          PRIM.forEach((n) => { if (skip.indexOf(n) === -1 && !new RegExp('\\b' + n).test(used)) fails.push('primitive without a drawing check: ' + n); });
        }
      });
      // geometry of a few primitives, read back from their text
      const c = P.ctx({ cx: 100, y0: 0, y1: 100, ro: 12, ri: 9, rc: 34, pal: SENTINEL });
      const el = read(P.element(c, 12, 34, 20, 60)), ex = extent(el);
      assert.ok(ex.x0 === 66 && ex.x1 === 134 && ex.y0 === 20 && ex.y1 === 60, 'element block fills its band out to r1');
      assert.strictEqual(el.els.filter((e) => e.a.fill === SENTINEL.rubber).length, 1); assert.strictEqual(el.els.filter((e) => e.a.fill === SENTINEL.ring).length, 2, 'rubber between two end rings');
      const sl = extent(read(P.slips(c, 12, 34, 20, 40, 1))); assert.ok(sl.x1 === 134 && sl.x0 === 66 && sl.y0 === 20 && sl.y1 === 40, 'slips bite at r1');
      assert.strictEqual((P.wrap(c, 12, 20, 0, 30, { pitch: 3 }).match(/M/g) || []).length, 20, 'ten wraps on each side');
      assert.ok(P.wrap(c, 12, 20, 0, 1e5, { pitch: 3 }).length < 12000 && P.mesh(c, 12, 20, 0, 1e5).length < 30000 && P.slots(c, 12, 0, 1e5).length < 30000 && P.holes(c, 12, 0, 1e5).length < 30000, 'repeated patterns are capped');
      const sp = read(P.spring(c, 95, 105, 10, 50)).els[0].pts; assert.ok(sp[0][0] === 95 && sp[1][0] === 105 && sp[0][1] === 10 && sp[sp.length - 1][1] === 50, 'spring with flat end turns');
      assert.strictEqual(fails.length, 0, fails.slice(0, 12).join('\n  '));
    }
  },
  {
    name: 'SY15 seeded fuzz over valid boxes: well-formed, inside the box, no rescue',
    wp: WP, opts: false, timeoutMs: 240000,
    run(app, assert) {
      const D = draw(), d = D.prim.diag, keys = Object.keys(D.symbols), fails = [];
      let seed = 20260412; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      for (let i = 0; i < 15000 && fails.length < 12; i++) {
        const k = keys[Math.floor(rnd() * keys.length)], f = info(D, k), ro = 3 + rnd() * 37, ri = rnd() < 0.1 ? 0 : ro * (0.2 + 0.75 * rnd());
        const rc = ro + (rnd() < 0.15 ? 0.5 + rnd() * 2 : ro * (0.2 + rnd() * 4)), h = f.minH * (rnd() < 0.3 ? 1 + rnd() : 1 + rnd() * 29);
        const g = { cx: rnd() * 500, y0: rnd() * 300, ro, ri, rc, state: STATES[Math.floor(rnd() * 7)], sw: rnd() < 0.2 ? 0.5 + rnd() * 2 : 1, theme: rnd() < 0.5 ? 'paper' : 'dark', opts: {} };
        g.y1 = g.y0 + h;
        if (rnd() < 0.3) g.rt = ro * (0.9 + rnd() * 2.5); if (rnd() < 0.3) g.rb = ri * (0.3 + rnd() * 1.5); if (rnd() < 0.3) g.opts.side = 'L';
        if (rnd() < 0.2) g.opts.roBelow = ro * (0.4 + rnd() * 1.6); if (rnd() < 0.1) g.opts.style = 'mule'; if (rnd() < 0.1) g.opts.dir = 'down'; if (rnd() < 0.1) g.opts.joint = 6 + rnd() * 60;
        const before = snap(d), s = D.symbols[k](g), R = read(s), tag = k + ' ' + JSON.stringify(g);
        if (R.err.length) fails.push(tag + ': ' + R.err.slice(0, 2).join('; '));
        else { const out = inBox(R, { cx: g.cx, y0: g.y0, y1: g.y1, lim: limOf(D, k, g) }, 1e-9); if (out.length) fails.push(tag + ': ' + out.join('; ')); }
        if (snap(d) !== before) fails.push(tag + ': rescued ' + (d.error || ''));
      }
      assert.strictEqual(fails.length, 0, fails.slice(0, 6).join('\n  '));
    }
  },
  {
    name: 'SY16 part 2 primitives: inside their box at four sizes, palette colours only, no rescue',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), P = D.prim, d = P.diag, fails = [], allowed = new Set(Object.values(SENTINEL).concat(['none']));
      const sizes = [{ ro: 6, ri: 4.3, rc: 18, h: 40 }, { ro: 12, ri: 9, rc: 34, h: 80 }, { ro: 30, ri: 23, rc: 90, h: 400 }, { ro: 12, ri: 9, rc: 13, h: 60 }];
      sizes.forEach((z, zi) => {
        const g = { cx: 200.5, y0: 30.25, y1: 30.25 + z.h, ro: z.ro, ri: z.ri, rc: z.rc, pal: SENTINEL }, c = P.ctx(g), cx = c.cx, a = c.y0 + z.h * 0.2, b = c.y1 - z.h * 0.2, ym = (a + b) / 2, R = P.rad(c, 0.26, 1.5, 0.45);
        const draws = {
          ellipse: () => P.ellipse(c, cx, ym, c.ro, z.h * 0.2, 'ring', 'ink', c.th), wheel: () => P.wheel(c, cx + c.ro * 0.5, ym, 1.5, z.h * 0.2),
          valveV: () => P.valveV(c, a, b, R, Math.min(R * 1.1, c.rc * 0.98), c.ri, 1, c.rc * 0.95), valveVShut: () => P.valveV(c, a, b, R, Math.min(R * 1.1, c.rc * 0.98), c.ri, -1, c.rc * 0.95, { closed: true }),
          valveVAct: () => P.valveV(c, a, b, R * 0.9, R, c.ri * 0.7, 1, c.rc * 0.95, { act: true }),
          valveH: () => P.valveH(c, cx - c.rc * 0.9, cx + c.rc * 0.9, ym + z.h * 0.1, z.h * 0.12, z.h * 0.14, z.h * 0.06, -1, a),
          valveHAct: () => P.valveH(c, cx + c.rc * 0.9, cx - c.rc * 0.9, ym - z.h * 0.1, z.h * 0.12, z.h * 0.14, z.h * 0.06, 1, b, { act: true, closed: true }),
          dots: () => P.dots(c, cx - c.rc, cx + c.rc, a, b, 1.2), dotsThin: () => P.dots(c, cx + c.ro, cx + c.ro + 0.4, a, b),
          teethDn: () => P.teeth(c, cx - c.rc, cx + c.rc, ym, z.h * 0.1, 1), teethUp: () => P.teeth(c, cx + c.ro, cx - c.ro, ym, z.h * 0.1, -1, { fill: 'accent', stroke: 'ink', n: 3 }),
          neck: () => P.neck(c, a, b, c.ro, c.ro * 0.6), neckFill: () => P.neck(c, c.y0, ym, c.ro * 0.9, c.ro * 0.4, 'tool'),
          jag: () => P.jag(c, c.ri, c.ro, ym, z.h * 0.08, 1, 3), jagLeft: () => P.jag(c, c.ro, c.ri, ym, z.h * 0.04, -1, 5),
          joint: () => P.joint(c, ym, c.ro + (c.rc - c.ro) * 0.3, c.ri * 0.8, z.h * 0.1, 'tj'), pad: () => P.joint(c, ym, c.ro + (c.rc - c.ro) * 0.25, c.ri, z.h * 0.1, 'pad')
        };
        Object.keys(draws).forEach((name) => {
          const before = snap(d); let s2;
          try { s2 = draws[name](); } catch (e) { fails.push(name + ' #' + zi + ': threw ' + e.message); return; }
          if (typeof s2 !== 'string' || !s2) { fails.push(name + ' #' + zi + ': drew nothing'); return; }
          const R2 = read(s2);
          if (R2.err.length) fails.push(name + ' #' + zi + ': ' + R2.err.slice(0, 2).join('; '));
          const out = R2.err.length ? [] : inBox(R2, { cx: c.cx, y0: c.y0, y1: c.y1, lim: c.rc }, 1e-9);
          if (out.length) fails.push(name + ' #' + zi + ': ' + out.join('; '));
          for (const col of R2.colours) if (!allowed.has(col)) fails.push(name + ' #' + zi + ': colour ' + col);
          if (snap(d) !== before) fails.push(name + ' #' + zi + ': rescued');
          if (draws[name]() !== s2) fails.push(name + ' #' + zi + ': not deterministic');
        });
        if (zi === 0) PRIM2.forEach((n) => { if (!new RegExp('\\b' + n).test(Object.keys(draws).join(' '))) fails.push('part 2 primitive without a drawing check: ' + n); });
      });
      assert.strictEqual(fails.length, 0, fails.slice(0, 12).join('\n  '));
      // a closed gate crosses the bore, an open one stays in its bonnet
      const c = P.ctx({ cx: 100, y0: 0, y1: 40, ro: 12, ri: 9, rc: 34, pal: SENTINEL });
      const gate = (o) => extent({ els: read(P.valveV(c, 10, 30, 16, 18, 6, 1, 30, o)).els.filter((e) => e.a.fill === SENTINEL.steel && e.a.stroke === SENTINEL.ink) });
      assert.ok(gate({ closed: true }).x0 < 100 - 6 && gate({}).x0 > 100 + 6, 'gate across the bore when closed, beside it when open');
    }
  },
  {
    name: 'SY17 part 2 promises: surface keys on y1, wellhead sections, drill-pipe joints, states, look-alike families',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), fails = [];
      // surface keys stand on y1 at their natural height (minH, in proportion to the pipe radius): the same equipment in any band taller
      // than that, the bore open down to y1. Above it the wellhead and the preventer stack continue the string up the band as a plain
      // spool (steel and bore only, from y0 to the top flange); the tree and the flowhead top the string and draw nothing above themselves.
      SURF.forEach((k) => {
        const f = info(D, k);
        [{ ro: 6, ri: 4.3, rc: 18 }, { ro: 12, ri: 9, rc: 34 }, { ro: 9, ri: 6.6, rc: 27 }].forEach((z) => {
          const hs = Math.max(0.5, Math.min(z.ro, (3.2 * z.rc - 0.6) / 5.2)), H = f.minH * Math.max(1, hs / 6), top = 3000 - H - 0.01, up = (x) => x.pts.some((p) => p[1] < top);
          const g = (y0) => ({ cx: 300, y0, y1: 3000, ro: z.ro, ri: z.ri, rc: z.rc, pal: SENTINEL }), R = read(D.symbols[k](g(0))), T = read(D.symbols[k](g(-4000)));
          const eq = R.els.filter((x) => !up(x)), con = R.els.filter(up), e = extent({ els: eq });
          if (JSON.stringify(eq) !== JSON.stringify(T.els.filter((x) => !up(x)))) fails.push(k + ' ro ' + z.ro + ': the equipment moves with the top of a tall band');
          if (Math.abs(e.y1 - 3000) > 1e-9) fails.push(k + ': does not stand on y1');
          if (!(e.y0 > top)) fails.push(k + ' ro ' + z.ro + ': taller than its natural height (' + (3000 - e.y0) + ')');
          if (!(Math.max(300 - e.x0, e.x1 - 300) > z.rc)) fails.push(k + ' ro ' + z.ro + ': no wider than rc');
          const bore = R.els.filter((x) => x.a.fill === SENTINEL.bore && x.pts.some((p) => Math.abs(p[1] - 3000) < 1e-9 && Math.abs(Math.abs(p[0] - 300) - Math.min(z.ri, z.ro * 0.78)) < 0.011));
          if (!bore.length) fails.push(k + ' ro ' + z.ro + ': the bore is not open down to y1');
          if (k === 'wellhead' || k === 'bop') {
            const ce = extent({ els: con }), plain = con.every((x) => [SENTINEL.steel, SENTINEL.steelEdge, SENTINEL.bore, 'none'].indexOf(x.a.fill || 'none') !== -1 && [SENTINEL.steelEdge, 'none'].indexOf(x.a.stroke) !== -1);
            if (!con.length || !plain || ce.y0 !== 0 || !(ce.y1 < top + 3) || !(Math.max(300 - ce.x0, ce.x1 - 300) < Math.max(300 - e.x0, e.x1 - 300) * 0.5)) fails.push(k + ' ro ' + z.ro + ': a plain spool narrower than the equipment continues the string up to y0');
            if (read(D.symbols[k](Object.assign(g(3000 - H), { y0: 3000 - H }))).els.some(up)) fails.push(k + ' ro ' + z.ro + ': a spool in a band of the natural height');
          } else if (con.length) fails.push(k + ' ro ' + z.ro + ': draws above its natural height');
        });
      });
      // the wellhead draws opts.heads flanged sections (1 … 6, default 2); opts.hanger false leaves the top bowl empty (the tubing hanger is
      // then a row of its own, so it is not drawn twice)
      const wh = (n, o) => D.symbols.wellhead({ cx: 200, y0: 0, y1: 300, ro: 12, ri: 9, rc: 34, pal: SENTINEL, opts: Object.assign(n === undefined ? {} : { heads: n }, o) });
      const bowls = (s2) => (read(s2).els.filter((x) => x.a.fill === SENTINEL.slip)[0].a.d.match(/Z/g) || []).length / 2;
      if (wh() !== wh(2) || wh('x') !== wh(2) || wh(99) !== wh(6) || wh(0) !== wh(1)) fails.push('wellhead: heads default 2, clamped to 1 … 6');
      [1, 2, 3, 6].forEach((n) => { if (bowls(wh(n)) !== n) fails.push('wellhead: ' + n + ' sections draw ' + bowls(wh(n)) + ' hanger bowls'); });
      [2, 3].forEach((n) => { if (bowls(wh(n, { hanger: false })) !== n - 1 || wh(n, { hanger: true }) !== wh(n)) fails.push('wellhead: opts.hanger false leaves the top bowl of ' + n + ' empty'); });
      // drill pipe: one joint at its smallest height, every opts.joint px in a long row; heavy-weight pipe adds a wear pad between joints
      const joints = (k, g) => { const el = read(D.symbols[k](Object.assign({ pal: SENTINEL }, g))).els.filter((x) => x.a.fill === SENTINEL.steel && x.a.stroke === SENTINEL.steelEdge)[0]; return el ? (el.a.d.match(/Z/g) || []).length / 2 : 0; };
      if (joints('dp', { cx: 50, y0: 0, y1: D.symbolInfo.dp.minH, ro: 6, ri: 4.3, rc: 18 }) !== 1) fails.push('dp: one tool joint at minH');
      if (joints('dp', { cx: 50, y0: 0, y1: 200, ro: 12, ri: 9, rc: 34, opts: { joint: 40 } }) !== 4) fails.push('dp: a tool joint every 40 px');
      if (joints('dp', { cx: 50, y0: 0, y1: 20000, ro: 12, ri: 9, rc: 34, opts: { joint: 6 } }) !== 50) fails.push('dp: the joint count is capped');
      if (joints('hwdp', { cx: 50, y0: 0, y1: D.symbolInfo.hwdp.minH, ro: 6, ri: 4.3, rc: 18 }) !== 2) fails.push('hwdp: a joint and a wear pad at minH');
      if (joints('hwdp', { cx: 50, y0: 0, y1: 200, ro: 12, ri: 9, rc: 34, opts: { joint: 50 } }) !== 7) fails.push('hwdp: joints at 50, 100, 150 px with pads at 25 … 175: ' + joints('hwdp', { cx: 50, y0: 0, y1: 200, ro: 12, ri: 9, rc: 34, opts: { joint: 50 } }));
      // states: the gate of a closed tree / test tree / preventer stack crosses the bore; reamer arms out to the wall only when open
      const b = { cx: 100, y0: 0, y1: 160, ro: 12, ri: 9, rc: 34, pal: SENTINEL };
      ['tree', 'flowhead'].forEach((k) => { if (!(D.symbols[k](b) === D.symbols[k](Object.assign({}, b, { state: 'open' })) && D.symbols[k](b) !== D.symbols[k](Object.assign({}, b, { state: 'closed' })))) fails.push(k + ': open is the default, closed differs'); });
      const ram = (st) => { const R = read(D.symbols.bop(Object.assign({}, b, { state: st }))); return R.els.filter((x) => x.a.fill === SENTINEL.slip).some((x) => x.pts.some((p) => Math.abs(p[0] - 100) < 0.011)); };
      if (!ram('closed') || ram('')) fails.push('bop: the rams meet in the bore only when closed');
      const reach = (st) => { const e = extent(read(D.symbols.reamer(Object.assign({}, b, { state: st })))); return Math.max(100 - e.x0, e.x1 - 100); };
      if (!(reach('') > 12 + 22 * 0.85 && reach('closed') < 12 + 22 * 0.5 && reach('open') === reach(''))) fails.push('reamer: arms out to the wall when open (' + reach('') + '), in their pockets when closed (' + reach('closed') + ')');
      if (D.symbols.tester(b) !== D.symbols.tester(Object.assign({}, b, { state: 'closed' }))) fails.push('tester: runs closed');
      ['tester', 'lubricator', 'sstt'].forEach((k) => { if (D.symbols[k](Object.assign({}, b, { state: 'open' })) === D.symbols[k](Object.assign({}, b, { state: 'closed' }))) fails.push(k + ': open and closed draw the same'); });
      // look-alike families draw different fragments in one common box
      const fam = [['pipe', 'ct', 'dp', 'hwdp', 'collars', 'washpipe', 'pup', 'perfpup', 'slotted', 'blast', 'fish'], ['coupling', 'flowcpl', 'debris', 'marker', 'collar', 'firinghead', 'safetyjoint', 'pup', 'shock'],
                   ['stem', 'ropesocket', 'plunger', 'bullplug'], ['tester', 'lubricator', 'sstt', 'circsub', 'sleeve'], ['overshot', 'washpipe', 'junkbasket', 'spear', 'magnet', 'mill', 'bit', 'nozzle', 'guide'],
                   ['tree', 'flowhead', 'wellhead', 'bop'], ['jar', 'shock', 'expjoint', 'safetyjoint', 'motor', 'mwd', 'pcp']];
      fam.forEach((list) => {
        const g = { cx: 100, y0: 0, y1: 90, ro: 12, ri: 9, rc: 34 }, seen = {};
        list.forEach((k) => { const s2 = D.symbols[k](g); if (seen[s2]) fails.push(k + ' draws the same as ' + seen[s2]); seen[s2] = k; });
      });
      assert.strictEqual(fails.length, 0, fails.slice(0, 14).join('\n  '));
    }
  },
  {
    name: 'SY18 paint and weights: the paint stays inside the box at sw 1; every stroke is a family weight and scales with sw',
    wp: WP, opts: false, timeoutMs: 240000,
    run(app, assert) {
      const D = draw(), P = D.prim, fails = [];
      for (const k of Object.keys(D.symbols)) {
        const f = info(D, k);
        for (const b of [0, 1, 2, 3, 5, 7, 8].map((i) => boxes(f.minH)[i])) {     // every box but the 1 px annulus, where an outline alone fills it
          for (const st of [''].concat(f.states || [])) {
            const g = (sw) => gOf(b, { state: st, sw }), lim = limOf(D, k, g(1)), pe = paintExt(read(D.symbols[k](g(1))));
            if (pe.x0 < b.cx - lim - 0.02 || pe.x1 > b.cx + lim + 0.02 || pe.y0 < b.y0 - 0.02 || pe.y1 > b.y0 + b.h + 0.02) fails.push(k + ' / ' + b.n + ' "' + st + '": paint past the box ' + [pe.x0, pe.x1, pe.y0, pe.y1].map((v) => v.toFixed(2)).join(' '));
            const ws = (sw) => read(D.symbols[k](g(sw))).els.filter((e) => e.a.stroke && e.a.stroke !== 'none').map((e) => +e.a['stroke-width']);
            for (const sw of [0.5, 1, 2]) {      // the light weight (0.7 × sw, sw itself on a small pipe or in a short band, at least 0.5), sw, the heavy 1.6 × sw
              const c = P.ctx(g(sw), f), fam = [c.th, c.sw, c.hv].map((v) => +v.toFixed(2)), odd = ws(sw).filter((v) => fam.indexOf(v) === -1);
              if (odd.length) fails.push(k + ' / ' + b.n + ' "' + st + '" sw ' + sw + ': stroke widths ' + Array.from(new Set(odd)).join(', ') + ' outside ' + fam.join(' / '));
            }
            // twice the width at sw 2 in the gallery-shaped boxes (in a squashed box a part too thin for its outline drops it)
            if (b.n !== 'odd numbers' && b.n !== 'slim in a wide hole' && b.n !== 'wide pipe in a short band' && ws(1).sort((x, y) => x - y).map((v) => +(2 * v).toFixed(2)).join() !== ws(2).sort((x, y) => x - y).join()) fails.push(k + ' / ' + b.n + ' "' + st + '": the strokes at sw 2 are not twice those at sw 1');
          }
        }
      }
      assert.strictEqual(fails.length, 0, fails.slice(0, 12).join('\n  '));
    }
  },
  {
    name: 'SY19 contrast: a fill and the stroke drawn on it differ by at least 1.5:1 in both themes; accent and rubber read on the sheet',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), P = D.prim, fails = [];
      for (const th of ['dark', 'paper']) {
        const pal = P.palette(th), bg = P.BG[th];
        assert.ok(contrast(pal.accent, bg) >= 3 && contrast(pal.rubber, bg) >= 2 && contrast(pal.rubber, pal.bore) >= 1.5, th + ': accent ' + contrast(pal.accent, bg).toFixed(2) + ', rubber ' + contrast(pal.rubber, bg).toFixed(2) + ' on the sheet');
        for (const k of Object.keys(D.symbols)) {
          const f = info(D, k);
          for (const b of boxes(f.minH).slice(0, 2)) for (const st of [''].concat(f.states || [])) {
            for (const e of read(D.symbols[k](gOf(b, { state: st, theme: th }))).els) {
              if (!e.a.fill || e.a.fill === 'none' || !e.a.stroke || e.a.stroke === 'none') continue;
              const cr = contrast(e.a.fill, e.a.stroke);
              if (cr < 1.5) fails.push(th + ' ' + k + ' "' + st + '": ' + e.a.fill + ' under ' + e.a.stroke + ' at ' + cr.toFixed(2) + ':1');
            }
          }
        }
      }
      assert.strictEqual(fails.length, 0, Array.from(new Set(fails)).slice(0, 12).join('\n  '));
    }
  },
  {
    name: 'SY20 clean geometry: no duplicate element, zero-length line, lone moveto or collapsed subpath (ri 0, small and normal boxes)',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), fails = [];
      for (const k of Object.keys(D.symbols)) {
        const f = info(D, k);
        for (const b of [boxes(f.minH)[4], boxes(f.minH)[0], boxes(f.minH)[1]]) for (const st of [''].concat(f.states || [])) {
          const frag = D.symbols[k](gOf(b, { state: st })), seen = new Set();
          for (const el of (frag.match(/<[^>]+\/>/g) || [])) { if (seen.has(el)) fails.push(k + ' / ' + b.n + ' "' + st + '": an element drawn twice ' + el.slice(0, 50)); seen.add(el); }
          for (const e of read(frag).els) {
            if (e.tag === 'line' && e.a.x1 === e.a.x2 && e.a.y1 === e.a.y2) fails.push(k + ' / ' + b.n + ': a zero-length line');
            if (e.tag !== 'path') continue;
            if (/M[^MLHVQCZ]*(?=M|$)/.test(e.a.d)) fails.push(k + ' / ' + b.n + ': a lone moveto');
            for (const s of subpathsOf(e)) if (s.pts.every((p) => p[0] === s.pts[0][0] && p[1] === s.pts[0][1])) fails.push(k + ' / ' + b.n + ': a collapsed subpath');
          }
        }
      }
      assert.strictEqual(fails.length, 0, fails.slice(0, 12).join('\n  '));
    }
  },
  {
    name: 'SY21 tall bands and small states: details keep their natural size in a tall band; listed states differ by 2 × 2 px at the smallest box',
    wp: WP, opts: false, timeoutMs: 240000,
    run(app, assert) {
      const D = draw(), P = D.prim, fails = [], pal = SENTINEL, DET = [pal.accent, pal.rubber, pal.ring, pal.slip, pal.warn];
      // the tallest detail piece (one subpath in the accent, rubber, ring, slip, warning or ink colour; the bows of the centralizer; the
      // sensor of the gauge without the shaft that runs up a tall housing) of these keys is the same at 600 and at 1,200 px and no taller
      // than the natural height: their bodies stretch, their details do not
      const COLS = { centralizer: new Set([pal.toolEdge]), esp_sensor: new Set(DET) }, ALL = new Set(DET.concat([pal.ink]));
      const tallest = (k, h) => {
        let mx = 0;
        for (const e of read(D.symbols[k]({ cx: 100, y0: 0, y1: h, ro: 12, ri: 9, rc: 34, pal })).els) {
          if (!(COLS[k] || ALL).has(e.a.fill !== 'none' ? e.a.fill : e.a.stroke)) continue;
          for (const s of subpathsOf(e)) { let a = Infinity, z = -Infinity; for (const p of s.pts) { a = Math.min(a, p[1]); z = Math.max(z, p[1]); } mx = Math.max(mx, z - a); }
        }
        return mx;
      };
      ['generic', 'injv', 'flowmeter', 'magnet', 'ropesocket', 'centralizer', 'firinghead', 'retainer', 'plunger', 'overshot', 'onoff', 'patch', 'circsub', 'esp_sensor', 'fracsleeve', 'sleeve', 'jar'].forEach((k) => {
        const hn = P.ctx({ cx: 0, y0: 0, y1: 600, ro: 12, ri: 9, rc: 34 }, info(D, k)).hn, a = tallest(k, 600), b = tallest(k, 1200);
        if (!(a > 0) || Math.abs(a - b) > 0.05 || a > hn + 0.05) fails.push(k + ': tallest detail ' + a.toFixed(2) + ' at 600 px, ' + b.toFixed(2) + ' at 1,200 px (natural height ' + hn.toFixed(2) + ')');
      });
      // states at the smallest box: every pair of listed states differs in at least two 2 x 2 blocks of 1 px cells
      for (const k of Object.keys(D.symbols)) {
        const f = info(D, k), sts = f.states || []; if (sts.length < 2) continue;
        const box = { cx: 50.37, y0: 10.13, y1: 10.13 + f.minH, lim: (f.wide ? 3.2 : 1) * 18 };
        const R = sts.map((st) => raster(read(D.symbols[k]({ cx: box.cx, y0: box.y0, y1: box.y1, ro: 6, ri: 4.3, rc: 18, state: st, pal })), box, 1));
        for (let i = 0; i < sts.length; i++) for (let j = i + 1; j < sts.length; j++) { const n = blocks(R[i], R[j]); if (n < 2) fails.push(k + ': ' + sts[i] + ' and ' + sts[j] + ' differ in ' + n + ' 2 x 2 px blocks at the smallest box'); }
      }
      assert.strictEqual(fails.length, 0, fails.slice(0, 12).join('\n  '));
    }
  },
  {
    name: 'SY22 the redrawn keys: on-off J-slot and lug, circulating sub states and ball seat, casing patch, fishing magnet, annular safety valve, Y-tool bypass',
    wp: WP, opts: false,
    run(app, assert) {
      const D = draw(), pal = SENTINEL, S = { cx: 50.37, y0: 10.13, ro: 6, ri: 4.3, rc: 18 }, M = { cx: 100, y0: 0, ro: 12, ri: 9, rc: 34 };
      const els = (k, box, h, more) => read(D.symbols[k](Object.assign({}, box, { y1: box.y0 + h, pal }, more || {}))).els;
      const fillOf = (list, col, tag) => list.filter((e) => e.a.fill === col && (!tag || e.tag === tag));
      // on-off tool at its smallest: a J-slot (8-point bore polygon) through each skirt wall, legs at least 1.5 px wide, and a lug in each
      const on = els('onoff', S, D.symbolInfo.onoff.minH), J = [];
      fillOf(on, pal.bore, 'path').forEach((e) => subpathsOf(e).forEach((s) => { if (s.pts.length === 8 && (s.pts.every((p) => p[0] - S.cx > S.ro) || s.pts.every((p) => S.cx - p[0] > S.ro))) J.push(s.pts); }));
      const lugs = fillOf(on, pal.accent, 'circle');
      assert.ok(J.length === 2 && J.every((q) => Math.abs(q[7][0] - q[0][0]) >= 1.49), 'on-off: two J-slots, legs ' + J.map((q) => Math.abs(q[7][0] - q[0][0]).toFixed(2)).join(' / '));
      assert.ok(lugs.length === 2 && lugs.every((e) => +e.a.r >= 0.7), 'on-off: a lug of at least 0.7 px radius in each J');
      // circulating sub: the plugs fill the ports only while closed; the arrow runs out into the annulus only when open; opts.ball adds the
      // seat, and the landed ball when open
      const reachOf = (list, col) => { const e = extent({ els: list.filter((x) => x.a.fill === col || x.a.stroke === col) }); return Math.max(M.cx - e.x0, e.x1 - M.cx); };
      const cC = els('circsub', M, 80, { state: 'closed' }), cO = els('circsub', M, 80, { state: 'open' });
      assert.ok(fillOf(cC, pal.warn).length === 2 && fillOf(cO, pal.warn).length === 0, 'circulating sub: a plug in each port while closed');
      assert.ok(reachOf(cO, pal.accent) > M.ro + 0.5 * (M.rc - M.ro) && reachOf(cC, pal.accent) < M.ro + 0.3 * (M.rc - M.ro), 'circulating sub: the arrow leaves through the port only when open');
      const bO = els('circsub', M, 80, { state: 'open', opts: { ball: true } }), bC = els('circsub', M, 80, { state: 'closed', opts: { ball: true } });
      assert.ok(fillOf(bO, pal.accent, 'circle').length === 1 && fillOf(bC, pal.accent, 'circle').length === 0 && fillOf(cO, pal.accent, 'circle').length === 0 && JSON.stringify(bC) !== JSON.stringify(cC), 'circulating sub: opts.ball draws the seat, the ball landed when open');
      // casing patch at its smallest: a liner at least 2 px thick inside the pipe, a hole at least 3 px tall through the full wall
      const pa = els('patch', S, D.symbolInfo.patch.minH), drift = Math.min.apply(null, fillOf(pa, pal.tool).map((e) => Math.min.apply(null, subpathsOf(e).map((s) => Math.min.apply(null, s.pts.map((p) => Math.abs(p[0] - S.cx)))))));
      assert.ok(S.ri - drift >= 1.99, 'patch: the liner is ' + (S.ri - drift).toFixed(2) + ' px thick');
      assert.ok(fillOf(pa, pal.bore, 'rect').some((e) => Math.abs(+e.a.width - 2 * S.ro) < 0.02 && +e.a.height >= 3), 'patch: a hole of at least 3 px through the full wall');
      // fishing magnet in a tall band: the horseshoe is at most about as tall as it is wide
      const hs = extent({ els: fillOf(els('magnet', M, 600), pal.accent) });
      assert.ok(hs.y1 - hs.y0 <= 1.1 * (hs.x1 - hs.x0) && hs.y1 - hs.y0 > 0, 'magnet: horseshoe ' + (hs.x1 - hs.x0).toFixed(1) + ' wide, ' + (hs.y1 - hs.y0).toFixed(1) + ' tall');
      // annular safety valve: the gate across the bypass channel while closed; the flow arrow up the channel when open
      const aC = els('asv', M, 100, { state: 'closed' }), aO = els('asv', M, 100, { state: 'open' });
      assert.ok(fillOf(aC, pal.accent, 'rect').length === fillOf(aO, pal.accent, 'rect').length + 1 && fillOf(aC, pal.accent, 'polygon').length === 0 && fillOf(aO, pal.accent, 'polygon').length === 1, 'asv: gate while closed, arrow when open (the control-line port is accent in both)');
      // Y-tool: the bypass leg is open at the band bottom beside the string's own leg
      assert.ok(fillOf(els('ytool', M, 100), pal.bore).some((e) => subpathsOf(e).some((s) => s.pts.some((p) => Math.abs(p[1] - 100) < 0.011 && p[0] - M.cx > M.ro))), 'ytool: the bypass leg is open at y1');
    }
  },
  {
    name: 'SY12 house rules for the symbol source files',
    wp: WP, opts: false,
    run(app, assert) {
      const names = fs.readFileSync(path.join(__dirname, 'wellperf-names.test.js'), 'utf8');
      const list = (n) => { const m = names.match(new RegExp('const ' + n + ' = (\\[[\\s\\S]*?\\]);\\n')); return JSON.parse(m[1].replace(/\s+/g, '').replace(/,\]/g, ']')).map((a) => String.fromCharCode.apply(null, a)); };
      const CI = list('CI'), CS = list('CS');
      assert.ok(CI.length > 30 && CS.length >= 6, 'banned-name lists read');
      const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      FILES.concat(['tests/schem-sym.test.js']).forEach((f) => {
        const src = fs.readFileSync(path.join(DIR, f), 'utf8');
        assert.ok(src.indexOf('\r') === -1, f + ': LF line endings');
        assert.ok(src.toLowerCase().indexOf('</scr' + 'ipt') === -1, f + ': no closing script tag');
        assert.ok(!/\b(?:https?:\/\/|www\.)[^\s'"`)<>\]]+/i.test(src), f + ': no web address');
        CI.forEach((w) => assert.ok(!new RegExp('\\b' + esc(w) + '\\b', 'i').test(src), f + ': a banned name (list CI, entry ' + CI.indexOf(w) + ')'));
        CS.forEach((w) => assert.ok(!new RegExp('\\b' + esc(w) + '\\b').test(src), f + ': a banned name (list CS, entry ' + CS.indexOf(w) + ')'));
        if (/^tests\//.test(f)) return;
        assert.ok(!/\.\s*(setItem|removeItem)\s*\(/.test(src), f + ': no storage method name');
        const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
        assert.ok(!/\b(setTimeout|setInterval|requestAnimationFrame|Date\b|Math\.random|document\b|localStorage|fetch\b|XMLHttpRequest)/.test(code), f + ': no timer, clock, random number, DOM, storage or network');
        assert.strictEqual((src.match(/^\/\/ === SELF-TEST ===$/gm) || []).length, 1, f + ': one self-test marker');
        assert.strictEqual((src.match(/^\(function \(\) \{$/gm) || []).length, 2, f + ': the module IIFE and the self-test IIFE');
        assert.strictEqual((src.match(/^\}\)\(\);$/gm) || []).length, 2, f + ': both closed at column 0');
        assert.ok(/^    'use strict';$/m.test(src), f + ': strict mode');
        assert.ok(src.indexOf('// === SELF-TEST ===') > Math.max(src.indexOf('D.gallery = gallery'), src.indexOf("expose('joint'")), f + ': the self-test is last');
        assert.ok(!/\bkey:\s*['"]/.test(src), f + ': no literal key: text (the help test reads it as a page registration)');
      });
    }
  }
];
