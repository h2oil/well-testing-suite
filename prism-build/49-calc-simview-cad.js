/* ═══════════════════════════════════════
 * 49-calc-simview-cad.js — the CAD model of the well test spread: picture 'cad' behind the 3D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * The spread as a solid model with drawn outlines on a light ground, flags with leader lines and a view cube. Every fact comes from
 * WTS_simRig.view (40-calc-simrig.js): which item is in, which valve stands where, which line flows, every reading and level. This
 * file knows only where things stand and what they look like. It registers with the door (49-calc-simview.js), which loads after it.
 *
 * How it works
 *   shapes     one builder (Mesh) makes triangles and the edges between them; every part has a number. All fixed parts are one mesh;
 *              what moves (stems, needles, gauge glasses, pointers, flames) is a second, small one that is written again when it changes
 *   colours    a table on the graphics card, one entry per part for its face and one for its line: a change of state writes the table,
 *              never the shapes
 *   outlines   each edge knows the directions of its two faces. For a view, a sharp edge is drawn when one of them faces the viewer, a
 *              round one when exactly one does. That is one pass over a flat table, so the outline of a round vessel follows the view
 *   flags      sizes from the letters, places from a map of what is covered on the screen; a leader is upright or level. New places when the
 *              view comes to rest; a shift or a zoom takes the flags along, while the view turns they are out of sight. A flag of an alarm always gets a place. The flag of the selected item opens: the longer list and
 *              the buttons of what can be worked there, unless a card of the page stands beside the picture
 *   arrows     beside flowing pipes, at places where they stand nearer to their own pipe than to any other (clearOf)
 *   hands      a press takes the red ESD button and the valves first, then the item, then the pipe; a finger has 22 px round every valve and
 *              every flag. The model is one stop of the keyboard, the flags are the second (arrows, Enter), the buttons of the opened flag follow.
 *              Under the mouse a valve that a click would work is marked and a note says what the click does
 *   drawing    only when something changed. No timer, no loop of its own: frame() is the only drive
 *
 * Scales: metres, x along the spread from the well to the flare, y up, z towards the viewer. The picture is not to scale (contract H17).
 * For tests: WTS_simView.def('cad').lib holds the pure parts (build, live, camera, project, edges, flags, place, paint).
 * Every spread is drawn from the same tables: an item that is out stands pale and its pipes take the other way; DS-101, CK-102 and T-202 are there only while they are in.
 *
 * For the other views of the spread (release 6.7, docs/VIEWS-PLAN.md section 4):
 *   lib.mountWith(element, options, look)   this same picture with a look: own colours, glass, parts, signs, flags, presses, section per item, foot of the report
 *   lib.world(canvas, o)                    the built spread seen with perspective, in one or more windows of one canvas (Four cameras, Walk the line)
 * Without a look nothing of it runs and the picture is what it was.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
function rigView() { return G.WTS_simRig; }

// ═══ 1 Vectors ══════════════════════════════════════════════════════════
var PI = Math.PI, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], NX = [-1, 0, 0], NY = [0, -1, 0], NZ = [0, 0, -1];
function add(a, b, k) { k = k === undefined ? 1 : k; return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function len(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
function norm(a) { return mul(a, 1 / (len(a) || 1)); }
function perp(d) { return norm(cross(d, Math.abs(d[1]) < 0.9 ? Y : X)); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

// ═══ 2 The builder ══════════════════════════════════════════════════════
// Corners, face directions, triangles and edges. An edge is 14 numbers: two ends, the directions of its two faces, its kind and its part.
// kind: 0 round (drawn where the surface turns away from the viewer), 1 sharp, 2 always, 10 + n sharp but drawn only from n pixels per metre on.
function Mesh(first) { this.P = []; this.N = []; this.I = []; this.D = []; this.E = []; this.parts = []; this.first = first || 0; this.cur = 0; this.q = 1; this.s = 1; this.dx = 0; }                                                    // q: how finely round things are divided, s: small ones among them; dx: how far along the spread what comes now is moved
Mesh.prototype = {
  part: function (x) { var d = {}, k; for (k in x) d[k] = x[k]; d.id = this.cur = this.first + this.parts.length; d.i0 = this.I.length; this.parts.push(d); return this; },
  end: function () { for (var i = 0; i < this.parts.length; i++) this.parts[i].i1 = i + 1 < this.parts.length ? this.parts[i + 1].i0 : this.I.length; return this; },
  vert: function (p, n) { this.P.push(p[0] + this.dx, p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.D.push(this.cur); return this.D.length - 1; },
  tri: function (a, b, c) { this.I.push(a, b, c); return this; },
  edge: function (a, b, n, m, kind) { this.E.push(a[0] + this.dx, a[1], a[2], b[0] + this.dx, b[1], b[2], n[0], n[1], n[2], m[0], m[1], m[2], kind, this.cur); return this; },
  // a flat convex face; edges: false = none of its borders is drawn
  poly: function (q, n, edges) {
    var f = [0, 0, 0], k, b = [];
    for (k = 1; k < q.length - 1; k++) f = add(f, cross(sub(q[k], q[0]), sub(q[k + 1], q[0])));
    if (!n) n = norm(f);
    var flip = dot(f, n) < 0; for (k = 0; k < q.length; k++) b.push(this.vert(q[k], n));
    for (k = 1; k < q.length - 1; k++) { if (flip) this.tri(b[0], b[k + 1], b[k]); else this.tri(b[0], b[k], b[k + 1]); }
    if (edges !== false) for (k = 0; k < q.length; k++) this.edge(q[k], q[(k + 1) % q.length], n, n, 1);
    return this;
  },
  box: function (c, s, ex, ey, noEdges) {
    ex = norm(ex || X); ey = norm(ey || Y); var ez = norm(cross(ex, ey)), A = [ex, ey, ez], h = mul(s, 0.5), a, g, i, j;
    for (a = 0; a < 3; a++) for (g = 1; g >= -1; g -= 2) {
      var n = mul(A[a], g), b = (a + 1) % 3, d = (a + 2) % 3, u = mul(A[b], h[b]), w = mul(A[d], h[d]), m = add(c, n, h[a]);
      this.poly([add(sub(m, u), w, -1), add(add(m, u), w, -1), add(add(m, u), w), add(sub(m, u), w)], n, false);
    }
    if (!noEdges) for (a = 0; a < 3; a++) for (i = -1; i < 2; i += 2) for (j = -1; j < 2; j += 2) {
      var p = (a + 1) % 3, q = (a + 2) % 3, o = add(add(c, A[p], i * h[p]), A[q], j * h[q]);
      this.edge(add(o, A[a], -h[a]), add(o, A[a], h[a]), mul(A[p], i), mul(A[q], j), 1);
    }
    return this;
  },
  // body of revolution about o, d: profile [[r, t], …], walked with the outside on the right hand side
  // opt.fine: list of profile points whose sharp ring is drawn only when the picture is large enough (opt.from = pixels per metre)
  lathe: function (o, d, prof, seg, opt) {
    opt = opt || {}; var most = 0, z; for (z = 0; z < prof.length; z++) if (prof[z][0] > most) most = prof[z][0]; seg = seg > 6 ? Math.max(7, Math.round((seg || 24) * this.q * (most < 0.24 ? this.s : 1))) : seg || 24; d = norm(d);
    var u = opt.ref ? norm(sub(opt.ref, mul(d, dot(opt.ref, d)))) : perp(d), w = cross(d, u), p0 = opt.phi0 || 0, pl = opt.phiLen || 2 * PI, whole = !opt.phiLen, cr = Math.cos((opt.crease || 32) * PI / 180), S = [], k, j, self = this;
    for (k = 0; k < prof.length - 1; k++) { var dr = prof[k + 1][0] - prof[k][0], dt = prof[k + 1][1] - prof[k][1], L = Math.sqrt(dr * dr + dt * dt); if (L > 1e-7) S.push({ a: prof[k], b: prof[k + 1], n: [dt / L, -dr / L] }); }
    var dir = [], mid = [];
    for (j = 0; j <= seg; j++) { var a = p0 + pl * j / seg, m = a + pl / seg / 2; dir.push(add(mul(u, Math.cos(a)), w, Math.sin(a))); mid.push(add(mul(u, Math.cos(m)), w, Math.sin(m))); }
    function mean(a, b) { var s = [a[0] + b[0], a[1] + b[1]], L = Math.sqrt(s[0] * s[0] + s[1] * s[1]); return [s[0] / L, s[1] / L]; }
    function at(q, j) { return add(add(o, dir[j], q[0]), d, q[1]); }
    function face(k, j) { return add(mul(mid[(j + seg) % seg], S[k].n[0]), d, S[k].n[1]); }
    function ring(q, n) { var id = []; for (var j = 0; j <= seg; j++) id.push(self.vert(at(q, j), norm(add(mul(dir[j], n[0]), d, n[1])))); return id; }
    var prev = null;
    for (k = 0; k < S.length; k++) {
      var g = S[k], pv = S[k - 1], nx = S[k + 1], sp = pv && g.n[0] * pv.n[0] + g.n[1] * pv.n[1] > cr, sn = nx && g.n[0] * nx.n[0] + g.n[1] * nx.n[1] > cr;
      var A = prev && sp ? prev : ring(g.a, sp ? mean(g.n, pv.n) : g.n), B = ring(g.b, sn ? mean(g.n, nx.n) : g.n); prev = B;
      for (j = 0; j < seg; j++) { if (g.a[0] > 1e-7) this.tri(A[j], A[j + 1], B[j]); if (g.b[0] > 1e-7) this.tri(A[j + 1], B[j + 1], B[j]); }
      if (opt.mute) continue;
      if (Math.abs(g.n[0]) > 0.02) for (j = whole ? 0 : 1; j < seg; j++) this.edge(at(g.a, j), at(g.b, j), face(k, j - 1), face(k, j), 0);                 // along the body: only where it turns away
      if (nx && g.b[0] > 1e-7) for (j = 0; j < seg; j++) this.edge(at(g.b, j), at(g.b, j + 1), face(k, j), face(k + 1, j), sn ? 0 : opt.fine && opt.fine.indexOf(g.b) >= 0 ? 10 + opt.from : 1);
      if (opt.open && k === 0 && g.a[0] > 1e-7) for (j = 0; j < seg; j++) this.edge(at(g.a, j), at(g.a, j + 1), face(k, j), face(k, j), 1);
      if (opt.open && !nx && g.b[0] > 1e-7) for (j = 0; j < seg; j++) this.edge(at(g.b, j), at(g.b, j + 1), face(k, j), face(k, j), 1);
    }
    return this;
  },
  cyl: function (a, b, r, seg, r2) { var d = sub(b, a), L = len(d); return this.lathe(a, d, [[0, 0], [r, 0], [r2 === undefined ? r : r2, L], [0, L]], seg || 16); },
  tube: function (a, b, r, seg) { var d = sub(b, a); return this.lathe(a, d, [[r, 0], [r, len(d)]], seg || 16); },
  rod: function (a, b, r, seg) { return this.tube(a, b, r, seg || 6); },
  torus: function (o, d, R, r, seg, s2) { var q = [], k; s2 = s2 || 5; for (k = 0; k <= s2; k++) { var a = k / s2 * 2 * PI - PI / 2; q.push([R + r * Math.cos(a), r * Math.sin(a)]); } return this.lathe(o, d, q, seg || 16, { crease: 100 }); },
  // round pipe along a path with long-radius bends, one skin
  sweep: function (pts, r, seg, bend, caps) {
    var path = [], N = pts.length, last = pts[0], k, j, i, self = this; seg = Math.max(6, Math.round((seg || 16) * this.q)); bend = bend || 3;
    path.push({ p: pts[0], t: norm(sub(pts[1], pts[0])), bend: false });
    for (k = 1; k < N - 1; k++) {
      var a = norm(sub(pts[k], pts[k - 1])), b = norm(sub(pts[k + 1], pts[k])), th = Math.acos(clamp(dot(a, b), -1, 1)); if (th < 1e-3) continue;
      var lim = Math.min(len(sub(pts[k], last)), len(sub(pts[k + 1], pts[k])) * (k === N - 2 ? 1 : 0.5)) * 0.98, R = Math.min(r * bend, lim / Math.tan(th / 2)), T = R * Math.tan(th / 2);
      var s = add(pts[k], a, -T), inw = norm(sub(b, mul(a, dot(a, b)))), c = add(s, inw, R), m = Math.max(3, Math.ceil(th / (PI / 2) * (r > 0.08 ? 7 : r > 0.03 ? 5 : 3) * Math.min(1.4, this.q)));
      for (j = 0; j <= m; j++) { var q = th * j / m; path.push({ p: add(add(c, inw, -R * Math.cos(q)), a, R * Math.sin(q)), t: add(mul(a, Math.cos(q)), inw, Math.sin(q)), bend: true }); }
      last = add(pts[k], b, T);
    }
    path.push({ p: pts[N - 1], t: norm(sub(pts[N - 1], pts[N - 2])), bend: false });
    var u = perp(path[0].t), rings = [];
    path.forEach(function (q) {
      u = norm(sub(u, mul(q.t, dot(u, q.t)))); var w = cross(q.t, u), id = [], pt = [], nn = [];
      for (var j = 0; j <= seg; j++) { var a = 2 * PI * j / seg, e = add(mul(u, Math.cos(a)), w, Math.sin(a)); pt.push(add(q.p, e, r)); nn.push(e); id.push(self.vert(pt[j], e)); }
      rings.push({ id: id, p: pt, n: nn, bend: q.bend, t: q.t });
    });
    function face(i, j) { j = (j + seg) % seg; return norm(add(add(rings[i].n[j], rings[i].n[j + 1]), add(rings[i + 1].n[j], rings[i + 1].n[j + 1]))); }
    for (i = 0; i < rings.length - 1; i++) {
      var A = rings[i], B = rings[i + 1];
      for (j = 0; j < seg; j++) {
        this.tri(A.id[j], A.id[j + 1], B.id[j]); this.tri(A.id[j + 1], B.id[j + 1], B.id[j]);
        this.edge(A.p[j], B.p[j], face(i, j - 1), face(i, j), 0);
        if (i && A.bend) this.edge(A.p[j], A.p[j + 1], face(i - 1, j), face(i, j), 0);
      }
    }
    if (caps !== false) [[rings[0], -1], [rings[rings.length - 1], 1]].forEach(function (c) {
      var q = c[0], n = mul(q.t, c[1]); self.poly(q.p.slice(0, seg), n, false);
      for (var j = 0; j < seg; j++) self.edge(q.p[j], q.p[j + 1], n, norm(add(q.n[j], q.n[j + 1])), 1);
    });
    return this;
  },
  // rolled I-section from a to b
  beam: function (a, b, h, w, up) { var d = sub(b, a), L = len(d), e = norm(d), c = mul(add(a, b), 0.5), t = Math.max(0.012, h * 0.09); up = up || Y; up = norm(sub(up, mul(e, dot(up, e)))); this.box(add(c, up, h / 2 - t / 2), [L, t, w], e, up); this.box(add(c, up, -h / 2 + t / 2), [L, t, w], e, up); return this.box(c, [L, h - 2 * t, t], e, up, true); },
  // upright plate between a lower and an upper line of points, thickness t along n; only its outline is drawn
  strip: function (lo, hi, n, t) {
    var f = mul(n, t / 2), k, L = lo.length - 1, self = this;
    for (k = 0; k < L; k++) { [1, -1].forEach(function (s) { self.poly([add(lo[k], f, s), add(lo[k + 1], f, s), add(hi[k + 1], f, s), add(hi[k], f, s)], mul(n, s), false); }); var up = norm(cross(sub(hi[k + 1], hi[k]), n)); if (up[1] < 0) up = mul(up, -1);
      [1, -1].forEach(function (s) { self.edge(add(hi[k], f, s), add(hi[k + 1], f, s), mul(n, s), up, 1); self.edge(add(lo[k], f, s), add(lo[k + 1], f, s), mul(n, s), NY, 1); }); }
    [[0, 1], [L, -1]].forEach(function (q) { var a = lo[q[0]], b = hi[q[0]], out = norm(sub(lo[q[0]], lo[q[0] + q[1]])); self.poly([add(a, f), add(a, f, -1), add(b, f, -1), add(b, f)], out, false); [1, -1].forEach(function (s) { self.edge(add(a, f, s), add(b, f, s), mul(n, s), out, 1); }); });
    return this;
  }
};
function arc(R, h, t0, s, n) { var o = []; n = n || 8; for (var k = 0; k <= n; k++) { var a = PI / 2 * k / n; o.push(s < 0 ? [R * Math.sin(a), t0 + h * (1 - Math.cos(a))] : [R * Math.cos(a), t0 + h * Math.sin(a)]); } return o; }

// ═══ 3 Where things stand ═══════════════════════════════════════════════
var OD = { 1: 0.0334, 2: 0.0603, 3: 0.0889, 4: 0.1143, 5: 0.1413, 6: 0.1683, 8: 0.2191 };
// radius a pipe is drawn with: its outside diameter, 1.3 times as wide so that small bore still reads; nothing wider than 8"
function pipeR(nps) { nps = nps || 3; return (OD[nps] || Math.min(nps * 0.0254 + 0.012, 0.2191)) / 2 * 1.3; }
// Pipes: [id of the line (or two that share the piece), points, drawn size if the line does not give it]
var WIDE = { wh_esd: 4, esd_choke: 4, ds_run: 4, ck_adj: 4, ck_pos: 4, choke_heater: 6, heater_in: 6, heater_bypass: 6, heater_out: 6, heater_sep: 6, sep_flare: 6, psv_sep: 2, blanket: 1, surge_vent: 2, psv_surge: 1 };   // drawn width where the data say nothing (Modbus data), never printed
var PIPES = [
  ['wh_esd', [[-14.14, 1.2, 0], [-11.6, 1.2, 0]]], ['esd_choke', [[-11.6, 1.2, 0], [-10.2, 1.2, 0]]], ['ds_run', [[-10.2, 1.2, 0], [-8.95, 1.2, 0], [-8.95, 1.2, 1.35], [-8.4, 1.2, 1.35], [-7.92, 1.2, 0.87]]],
  ['ds_in', [[-10.2, 1.2, 0], [-10.2, 2.35, 0], [-10.2, 2.35, -1.9], [-9.62, 2.35, -1.9]]], ['ds_out', [[-9.25, 3.1, -1.9], [-9.25, 3.5, -1.9], [-9.25, 3.5, 0], [-9.25, 1.2, 0]]], ['ds_dump', [[-9.25, 0.58, -1.9], [-9.25, 0.36, -1.9], [-8.2, 0.36, -1.9], [-8.2, 0.36, -2.55], [-8.2, 1.08, -2.55], [-7.62, 1.08, -2.55], [-7.62, 0.72, -2.55]], 2],
  ['ck_adj', [[-7.63, 1.2, 0.75], [-6.47, 1.2, 0.75]]], ['ck_adj', [[-6.3, 1.2, 0.58], [-6.3, 1.2, -0.58]]], ['ck_pos', [[-7.8, 1.2, 0.58], [-7.8, 1.2, -0.58]]], ['ck_pos', [[-7.63, 1.2, -0.75], [-6.47, 1.2, -0.75]]],
  ['choke_heater', [[-6.18, 1.2, -0.87], [-5.7, 1.2, -1.35], [-4.75, 1.2, -1.35], [-4.75, 1.2, 0.5]]], ['heater_in', [[-4.75, 1.2, 0.5], [-4.75, 2.3, 0.5], [-3.32, 2.3, 0.5]]],
  ['heater_bypass', [[-4.75, 1.2, 0.5], [-4.75, 1.2, 1.5], [1.4, 1.2, 1.5], [1.4, 2.3, 1.5], [1.4, 2.3, 0]]], ['heater_out', [[0.44, 2.3, -0.5], [1.4, 2.3, -0.5], [1.4, 2.3, 0]]], ['heater_sep', [[1.4, 2.3, 0], [2.02, 2.3, 0]]],
  ['sep_flare', [[8.1, 3.02, 0], [8.1, 3.6, 0], [18.6, 3.6, 0], [18.6, 3.6, -4.5], [18.6, 1.0, -4.5], [19.14, 1.0, -4.5]]],
  ['sep_water', [[6.3, 1.02, 0], [6.3, 0.55, 0], [6.3, 0.55, 2.4], [8.1, 0.55, 2.4]]], ['sep_oil', [[8.1, 1.02, 0], [8.1, 0.55, 0], [8.1, 0.55, 2.4]]],
  ['hdr_t201', [[8.1, 0.55, 2.4], [8.1, 0.55, 4.0], [8.1, 4.2, 4.0], [8.36, 4.2, 4.0]]], ['in_201a', [[8.36, 4.2, 4.0], [8.88, 4.2, 4.0]]],
  ['in_201b', [[8.36, 4.2, 4.0], [8.36, 4.2, 3.4], [8.36, 6.0, 3.4], [12.1, 6.0, 3.4], [12.1, 4.2, 3.4], [12.1, 4.2, 4.0], [11.52, 4.2, 4.0]]],
  ['blanket', [[4.1, 3.02, 0], [4.1, 3.3, 0], [4.1, 3.3, 1.15], [7.8, 3.3, 1.15], [7.8, 3.3, 4.0], [7.8, 4.9, 4.0], [8.88, 4.9, 4.0]], 1],
  ['psv_sep', [[5.2, 3.02, 0], [5.2, 3.94, 0]], 2], ['psv_sep', [[5.2, 4.05, -0.12], [5.2, 4.05, -0.6], [12.4, 4.05, -0.6], [12.4, 4.05, 0], [12.4, 3.6, 0]], 2],
  ['surge_vent', [[10.2, 5.86, 4.0], [10.2, 6.3, 4.0], [12.4, 6.3, 4.0]], 2], ['lp_flare', [[12.4, 6.3, 4.0], [13.0, 6.3, 4.0], [13.0, 6.3, 0.6], [13.0, 0.35, 0.6], [19.05, 0.35, 0.6], [19.05, 0.35, -3.5], [19.05, 6.7, -3.5], [19.05, 6.7, -4.05], [19.05, 7.35, -4.05]], 3],
  ['psv_surge', [[10.65, 5.86, 4.35], [10.65, 6.54, 4.35]], 1], ['psv_surge', [[10.74, 6.62, 4.35], [12.4, 6.62, 4.35], [12.4, 6.62, 4.0], [12.4, 6.3, 4.0]], 1],
  ['out_201a', [[9.75, 0.86, 4.0], [9.75, 0.38, 4.0], [10.65, 0.38, 4.0]]], ['out_201b', [[10.65, 0.86, 4.0], [10.65, 0.38, 4.0]]],
  ['surge_gauge', [[10.65, 0.38, 4.0], [13.45, 0.38, 4.0], [13.45, 3.65, 4.0], [13.45, 3.65, 3.6], [15.2, 3.65, 3.6]]], ['in_301a', [[15.2, 3.65, 3.6], [15.2, 2.98, 3.6]]], ['in_301b', [[15.2, 3.65, 3.6], [17.6, 3.65, 3.6], [17.6, 2.98, 3.6]]],
  ['drain_301a', [[15.4, 0.45, 5.44], [15.4, 0.45, 6.3], [17.9, 0.45, 6.3]]], ['drain_301b', [[17.9, 0.45, 5.44], [17.9, 0.45, 6.3]]], ['drain_301a drain_301b', [[17.9, 0.45, 6.3], [19.94, 0.45, 6.3]]],
  ['pump_export', [[20.3, 0.80, 6.3], [20.3, 1.3, 6.3], [21.9, 1.3, 6.3], [21.9, 0.35, 6.3], [22.3, 0.35, 6.3]]]
];
// Tees: point, line that gives size and colour, directions of the legs
var TEES = [[[-10.2, 1.2, 0], 'esd_choke', [NX, X, Y]], [[-9.25, 1.2, 0], 'ds_run ds_out', [NX, X, Y]], [[-4.75, 1.2, 0.5], 'choke_heater', [NZ, Z, Y]], [[1.4, 2.3, 0], 'heater_sep', [X, Z, NZ]], [[12.4, 3.6, 0], 'sep_flare', [X, NX, Y]], [[8.1, 0.55, 2.4], 'hdr_t201', [NX, Z, NZ]], [[8.36, 4.2, 4.0], 'hdr_t201', [X, NX, NZ]],
  [[10.65, 0.38, 4.0], 'surge_gauge', [X, NX, Y]], [[15.2, 3.65, 3.6], 'surge_gauge', [X, NX, NY]], [[17.9, 0.45, 6.3], 'drain_301a drain_301b', [X, NX, NZ]], [[12.4, 6.3, 4.0], 'lp_flare', [X, NX, Y]], [[19.05, 0.35, -3.5], 'lp_flare', [Y, Z]]];
// Flange pairs in the long runs
var JOINTS = [['wh_esd', [-13.0, 1.2, 0], X], ['ds_run', [-9.9, 1.2, 0], X], ['choke_heater', [-4.75, 1.2, -0.45], Z], ['heater_bypass', [-3.4, 1.2, 1.5], X], ['heater_bypass', [0.5, 1.2, 1.5], X], ['sep_flare sep_bypass', [14.0, 3.6, 0], X], ['sep_flare sep_bypass', [16.6, 3.6, 0], X], ['sep_flare sep_bypass', [18.6, 3.6, -2.0], Z], ['sep_flare sep_bypass', [18.6, 2.2, -4.5], Y],
  ['hdr_t201', [8.1, 2.3, 4.0], Y], ['in_201b', [10.2, 6.0, 3.4], X], ['psv_sep', [8.6, 4.05, -0.6], X], ['lp_flare', [13.0, 6.3, 2.9], Z], ['lp_flare', [13.0, 3.2, 0.6], Y], ['lp_flare', [15.5, 0.35, 0.6], X], ['lp_flare', [19.05, 0.35, -1.6], Z], ['lp_flare', [19.05, 3.4, -3.5], Y], ['surge_gauge', [13.45, 2.0, 4.0], Y], ['drain_301a', [16.7, 0.45, 6.3], X]];
// Nozzles: item, flange face, direction, neck length, line that ends there, name of the pad (its distance along the neck)
var NOZZLES = [['desander', [-9.62, 2.35, -1.9], NX, 0.14, 'ds_in'], ['desander', [-9.25, 3.1, -1.9], Y, 0.2, 'ds_out'], ['desander', [-9.25, 0.58, -1.9], NY, 0.12, 2], ['heater', [-3.32, 2.3, 0.5], NX, 0.24, 'heater_in', 0.04], ['heater', [0.44, 2.3, -0.5], X, 0.16, 'heater_out', 0.04], ['heater', [-2.3, 2.95, 0], Y, 0.2, 4, 0.04, 'filler'],
  ['separator', [2.02, 2.3, 0], NX, 0.32, 'heater_sep', 0.13], ['separator', [8.1, 3.02, 0], Y, 0.24, 'sep_flare', 0.065], ['separator', [5.2, 3.02, 0], Y, 0.24, 2], ['separator', [4.1, 3.02, 0], Y, 0.24, 1], ['separator', [6.3, 1.02, 0], NY, 0.2, 'sep_water', 0.065], ['separator', [8.1, 1.02, 0], NY, 0.2, 'sep_oil', 0.065],
  ['surge', [8.88, 4.2, 4.0], NX, 0.2, 3, 0.075], ['surge', [11.52, 4.2, 4.0], X, 0.2, 3, 0.075], ['surge', [8.88, 4.9, 4.0], NX, 0.2, 1], ['surge', [10.2, 5.86, 4.0], Y, 0.2, 2], ['surge', [10.65, 5.86, 4.35], Y, 0.32, 1], ['surge', [9.75, 0.86, 4.0], NY, 0.16, 3, 0.075], ['surge', [10.65, 0.86, 4.0], NY, 0.16, 3, 0.075],
  ['gauge', [15.2, 2.98, 3.6], Y, 0.16, 3, 0.03], ['gauge', [17.6, 2.98, 3.6], Y, 0.16, 3, 0.03], ['gauge', [15.4, 0.45, 5.44], Z, 0.18, 3, 0.03], ['gauge', [17.9, 0.45, 5.44], Z, 0.18, 3, 0.03], ['pump', [19.94, 0.45, 6.3], NX, 0.2, 3], ['pump', [20.3, 0.80, 6.3], Y, 0.2, 3], ['flare', [19.14, 1.0, -4.5], NX, 0.24, 'sep_flare']];
// Valves on the pipes: id of the rig view, shape, line, place, direction of the pipe, direction of the stem
var VALVES = [['sdv101', 'esd', 'wh_esd', [-11.6, 1.2, 0], X, Y], ['ck_g1', 'gate', 'ck_adj', [-7.05, 1.2, 0.75], X, Y], ['ck_g2', 'gate', 'ck_adj', [-6.3, 1.2, 0], Z, Y], ['ck_g3', 'gate', 'ck_pos', [-7.8, 1.2, 0], Z, Y], ['ck_g4', 'gate', 'ck_pos', [-7.05, 1.2, -0.75], X, Y],
  ['ds_g1', 'gate', 'ds_in', [-10.2, 1.78, 0], Y, Z], ['ds_g2', 'gate', 'ds_out', [-9.25, 2.2, 0], Y, Z], ['hv104', 'gate', 'ds_run', [-9.73, 1.2, 0], X, Y], ['xv103', 'onoff', 'ds_dump', [-8.72, 0.36, -1.9], X, Y],
  ['ck_adj', 'choke', 'ck_adj', [-6.3, 1.2, 0.75], X, NZ], ['ck_pos', 'choke', 'ck_pos', [-7.8, 1.2, -0.75], NZ, X], ['htr_in', 'gate', 'heater_in', [-3.95, 2.3, 0.5], X, Y], ['htr_out', 'gate', 'heater_out', [0.79, 2.3, -0.5], X, Y, 1], ['htr_byp', 'gate', 'heater_bypass', [-1.4, 1.2, 1.5], X, Y],
  ['pcv101', 'control', 'sep_flare', [10.9, 3.6, 0], X, Y], ['lcv101', 'control', 'sep_water', [6.3, 0.55, 1.75], Z, Y], ['lcv102', 'control', 'sep_oil', [8.1, 0.55, 1.75], Z, Y], ['psv101', 'relief', 'psv_sep', [5.2, 4.05, 0], Y, NZ], ['pcv202', 'control', 'blanket', [7.8, 3.3, 2.5], Z, Y],
  ['xv201a', 'onoff', 'in_201a', [8.62, 4.2, 4.0], X, Z], ['xv201b', 'onoff', 'in_201b', [11.78, 4.2, 4.0], X, Z], ['sv201a', 'onoff', 'out_201a', [10.18, 0.38, 4.0], X, Z], ['sv201b', 'onoff', 'out_201b', [10.65, 0.66, 4.0], Y, Z], ['pcv201', 'control', 'surge_vent', [11.5, 6.3, 4.0], X, Y], ['psv201', 'relief', 'psv_surge', [10.65, 6.62, 4.35], Y, X],
  ['lcv201', 'control', 'surge_gauge', [12.3, 0.38, 4.0], X, Y], ['xv301a', 'onoff', 'in_301a', [15.2, 3.22, 3.6], Y, Z], ['xv301b', 'onoff', 'in_301b', [17.6, 3.22, 3.6], Y, Z], ['drain_a', 'gate', 'drain_301a', [15.4, 0.45, 5.82], Z, Y], ['drain_b', 'gate', 'drain_301b', [17.9, 0.45, 5.82], Z, Y], ['pump_chk', 'check', 'pump_export', [21.1, 1.3, 6.3], X, Y]];
// Gauges with a needle: place, root, reading. A dial whose needle would follow nothing is not drawn
var DIALS = { pi_ds: ['desander', [-9.25, 2.42, -1.4], [-9.25, 2.42, -1.66], 'ds.pin'], pi_wh: ['wellhead', [-15, 2.45, 0.02], [-15, 2.2, 0], 'wh.p'], pi_ckin: ['choke', [-7.8, 1.72, 0.77], [-7.8, 1.37, 0.75], 'ck.pin'], pi_ckout: ['choke', [-6.3, 1.72, -0.73], [-6.3, 1.37, -0.75], 'ck.pout'],
  pi_sep: ['separator', [6.75, 3.14, 0.02], [6.75, 2.84, 0], 'sep.p'], pi_gas: ['separator', [10.2, 4.0, 0.02], [10.2, 3.7, 0], 'gl.p'], pi_srg: ['surge', [9.98, 3.3, 5.36], [9.98, 3.3, 5.17], 't201.p'] };
// Gauge glasses: item, level of the rig view, x, z, bottom and top of the glass, height of 0 % and of the whole vessel; lone = shows only the water line (the interface)
var GLASSES = { ds101: ['desander', 'ds101', -9.33, -1.5, 0.84, 1.4, 0.65, 0.92], lg101a: ['separator', 'v101', 4.35, 1.03, 1.25, 2.75, 1.165, 1.67], lg101b: ['separator', 'v101', 4.9, 1.03, 1.25, 2.75, 1.165, 1.67], lg101c: ['separator', 'bucket', 7.85, 1.03, 1.25, 2.75, 1.165, 1.67],
  lg201a: ['surge', 't201a', 9.1, 4.80, 1.75, 4.85, 0.915, 4.77], lg201b: ['surge', 't201b', 10.36, 5.36, 1.75, 4.85, 0.915, 4.77] };
var BOARDS = [[15.16, 't301a'], [17.63, 't301b']];
// Heads of switches and transmitters: instrument, item, place, root
var HEADS = [['ps103', 'desander', [-9.92, 2.62, -1.9], [-9.92, 2.42, -1.9]], ['pd103', 'desander', [-8.78, 2.45, -1.9], [-9.0, 2.45, -1.9]], ['ls103', 'desander', [-8.75, 1.1, -1.9], [-8.96, 1.1, -1.9]], ['ps101', 'separator', [6.05, 3.05, 0], [6.05, 2.84, 0]], ['ls102', 'separator', [8.42, 2.15, 1.08], [8.42, 2.15, 0.8]], ['ls201', 'surge', [10.12, 4.82, 5.36], [10.12, 4.82, 5.18]], ['ps201', 'surge', [9.72, 5.82, 4.25], [9.72, 5.55, 4.25]], ['ls301', 'gauge', [16.9, 3.08, 4.5], [16.9, 2.85, 4.5]]];
// Supports: kind, x, z, top, line carried (its item goes with it), more
var SUPPORTS = [['post', -13.5, 0, 1.2, 'wh_esd'], ['post', -10.5, 0, 1.2, 'esd_choke'], ['post', -9.2, 0, 1.2, 'ds_run'], ['post', -4.75, -1.0, 1.2, 'choke_heater'], ['post', -4.75, 1.12, 1.2, 'heater_bypass'], ['post', -2.4, 1.5, 1.2, 'heater_bypass'], ['post', 1.0, 1.5, 1.2, 'heater_bypass'], ['post', 1.4, 0.75, 2.3, 'heater_bypass'],
  ['goal', 9.95, 0, 3.6, 'sep_flare sep_bypass', 1], ['goal', 12.0, 0, 3.6, 'sep_flare sep_bypass', 1], ['goal', 14.7, 0, 3.6, 'sep_flare sep_bypass'], ['goal', 17.6, 0, 3.6, 'sep_flare sep_bypass'], ['goal', 18.6, -3.0, 3.6, 'sep_flare sep_bypass', 0, 1], ['post', 8.1, 3.4, 0.55, 'hdr_t201'], ['guide', 7.95, 4.32, 3.6, 'hdr_t201', [[8.1, 2.6, 4.0], [7.8, 3.45, 4.0]]],
  ['block', 11.55, 4.0, 0.38, 'surge_gauge'], ['block', 13.1, 4.0, 0.38, 'surge_gauge'], ['guide', 13.45, 3.72, 2.9, 'surge_gauge', [[13.45, 2.7, 4.0]]], ['guide', 13.0, 2.3, 6.3, 'lp_flare', [], 1], ['post', 16.2, 6.3, 0.45, 'drain_301a'], ['post', 18.8, 6.3, 0.45, 'drain_301a drain_301b'],
  ['block', 14.4, 0.6, 0.35, 'lp_flare', 1], ['block', 16.4, 0.6, 0.35, 'lp_flare', 1], ['block', 18.4, 0.6, 0.35, 'lp_flare', 1], ['block', 19.05, -0.6, 0.35, 'lp_flare'], ['block', 19.05, -2.6, 0.35, 'lp_flare'], ['post', 21.55, 6.3, 1.3, 'pump_export']];
// Items: box for picking, going there and fitting; place the leader of the flag points to
var PLACE = {
  wellhead: [[-15.85, 0, -0.7], [-14.1, 2.65, 0.7], [-15, 2.56, 0]], esd: [[-12.05, 0, -0.35], [-11.15, 2.55, 0.35], [-11.6, 2.52, 0]], choke: [[-8.65, 0, -1.4], [-5.45, 2.0, 1.4], [-6.3, 1.78, -0.75]], heater: [[-3.6, 0, -1.0], [0.95, 5.95, 1.0], [-1.5, 2.8, 0]],
  desander: [[-9.85, 0, -2.5], [-8.72, 3.3, -1.3], [-9.25, 2.75, -1.62]],
  separator: [[2.05, 0, -1.0], [9.35, 3.1, 2.15], [4.7, 2.85, 0]], surge: [[8.95, 0, 2.75], [11.45, 5.75, 5.25], [9.75, 5.45, 3.7]], gauge: [[13.8, 0, 1.9], [19.4, 3.95, 5.45], [18.3, 2.86, 4.5]], pump: [[19.7, 0, 4.95], [21.0, 1.3, 6.85], [20.3, 0.72, 5.3]], flare: [[18.7, 0, -5.3], [20.3, 8.2, -3.4], [19.5, 7.75, -4.5]], lp: [[12.4, 5.9, 0.4], [13.2, 6.8, 4.2], [13.0, 6.55, 1.7]]
};
var SMALL_AT = { 'FE-101': [9.45, 3.95, 0], 'PCV-101': [10.9, 4.05, 0], 'LCV-101': [6.3, 0.72, 1.75], 'LCV-102': [8.1, 0.72, 1.75], 'LCV-201': [12.3, 0.55, 4.0], 'FT-201': [13.0, 6.65, 1.7], 'PCV-201': [11.5, 6.72, 4.0] };
// Arrows beside flowing pipes: line, place on the pipe, direction
var ARROWS = [['ds_in', [-10.2, 2.35, -1.1], NZ], ['ds_out', [-9.25, 3.5, -0.75], Z], ['ds_dump', [-8.2, 0.75, -2.55], Y], ['wh_esd', [-12.45, 1.2, 0], X], ['ds_run', [-9.6, 1.2, 0], X], ['choke_heater', [-4.75, 1.2, -0.85], Z], ['heater_in', [-4.75, 1.85, 0.5], Y], ['heater_bypass', [-2.4, 1.2, 1.5], X], ['heater_out', [1.4, 2.3, -0.3], Z], ['sep_flare', [8.85, 3.6, 0], X], ['sep_flare sep_bypass', [15.3, 3.6, 0], X], ['sep_flare sep_bypass', [18.6, 3.6, -2.7], NZ],
  ['sep_water', [6.75, 0.55, 2.4], X], ['sep_oil', [8.1, 0.55, 0.5], Z], ['hdr_t201', [8.1, 1.6, 4.0], Y], ['in_201b', [9.4, 6.0, 3.4], X], ['blanket', [5.9, 3.3, 1.15], X], ['surge_vent', [10.85, 6.3, 4.0], X], ['psv_sep', [7.4, 4.05, -0.6], X], ['psv_surge', [11.6, 6.62, 4.35], X], ['lp_flare', [13.0, 4.7, 0.6], NY], ['lp_flare', [16.0, 0.35, 0.6], X], ['lp_flare', [19.05, 4.8, -3.5], Y],
  ['surge_gauge', [13.45, 1.35, 4.0], Y], ['surge_gauge', [11.4, 0.38, 4.0], X], ['in_301b', [16.5, 3.65, 3.6], X], ['drain_301a', [16.9, 0.45, 6.3], X], ['drain_301a drain_301b', [18.6, 0.45, 6.3], X], ['pump_export', [21.55, 1.3, 6.3], X]];
// where the three guy wires of FS-401 are anchored, 5 m from the stack
var GUY = [60, 180, 300].map(function (a) { return [19.5 + 5 * Math.cos(a * PI / 180), 0.24, -4.5 + 5 * Math.sin(a * PI / 180)]; });

var SIGNS = [['separator', 'V-101', [6.35, 2.0, 0.858], [1.08, 0.34]], ['heater', 'H-101', [-1.4, 2.0, 0.808], [1.08, 0.34]], ['surge', 'A', [9.1, 5.12, 4.93], [0.38, 0.38]], ['surge', 'B', [10.36, 5.12, 5.44], [0.38, 0.38]], ['gauge', 'A', [14.67, 2.0, 5.375], [0.38, 0.46]], ['gauge', 'B', [18.13, 2.0, 5.375], [0.38, 0.46]], ['esd', 'ESD', [-12.6, 1.27, 1.603], [0.34, 0.14]]];   // letters on plates: item, text, middle, size

// T-202 is the twin of T-201 and stands beside it. What comes after T-201 (T-301, P-201, FS-401 and the ends of the lines) then stands ROOM further along.
// lay(view) → all tables of this chapter for the spread: the ones above, or with that move and the parts of T-202
var SIDE = 4.4, ROOM = 4, LAY = {};
function wide2(view) { return view.items.surge2.draw === 'in'; }
function midcoil(view) { return view.items.heaterChoke.pos === 'midcoil'; }
function lay(view) { var k = (wide2(view) ? 1 : 0) + (midcoil(view) ? 2 : 0); return LAY[k] || (LAY[k] = arrange(!!(k & 1), !!(k & 2))); }
function far(D) { return function (x) { return x > 13.2 ? x + D : x; }; }
function arrange(two, mid) {
  var D = two ? ROOM : 0, f = far(D), t, k;
  function p(q) { return [f(q[0]), q[1], q[2]]; } function by(l, n) { return l.map(function (q) { q = q.slice(); q[n] = p(q[n]); return q; }); } function side(q) { return [q[0] + SIDE, q[1], q[2]]; }
  // CK-102 stands in the corner of the heater inlet, or on H-101 between the two passes of its coil
  var c2 = mid ? [-1.75, 3.42, 0] : [-4.75, 2.3, 0.5], CK2 = [['ck102', 'choke', 'heater_in', c2, Y, X]], over = mid ? [['heaterChoke', [-1.75, 3.04, 0], Y, 0.26, 'heater_in', 0.04], ['heaterChoke', [-0.72, 3.04, 0], Y, 0.26, 'heater_out', 0.04]] : [];
  t = { D: D, pipes: PIPES.map(function (q) { return [q[0], q[1].map(p), q[2]]; }), tees: by(TEES, 0), joints: by(JOINTS, 1), nozzles: by(NOZZLES, 1).concat(over), valves: by(VALVES.concat(CK2), 3), supports: SUPPORTS.map(function (q) { q = q.slice(); q[1] = f(q[1]); if (q[0] === 'guide') q[5] = q[5].map(p); return q; }),
    dials: DIALS, glasses: GLASSES, boards: BOARDS.map(function (q) { return [f(q[0]), q[1]]; }), heads: HEADS.map(function (q) { return [q[0], q[1], p(q[2]), p(q[3])]; }).concat([['ps102', 'heaterChoke', mid ? [-1.98, 3.16, 0] : [-4.98, 1.68, 0.5], mid ? [-1.86, 3.16, 0] : [-4.86, 1.68, 0.5]]]),
    place: {}, small: {}, arrows: by(ARROWS, 1), signs: by(SIGNS, 2) };
  for (k in PLACE) t.place[k] = PLACE[k].map(function (q) { return p(q); }); for (k in SMALL_AT) t.small[k] = p(SMALL_AT[k]);
  t.place.heaterChoke = [[c2[0] - 0.25, c2[1] - 0.3, c2[2] - 0.25], [c2[0] + (mid ? 1.2 : 0.3), c2[1] + 0.72, c2[2] + 0.25], [c2[0], c2[1] + 0.62, c2[2]]];
  if (two) {
    // what T-202 has just like T-201, moved to its place
    var twin = { lg201a: 'lg202a', lg201b: 'lg202b', pi_srg: 'pi_srg2', ls201: 'ls202', ps201: 'ps202', xv201a: 'xv202a', xv201b: 'xv202b', sv201a: 'sv202a', sv201b: 'sv202b', in_201a: 'in_202a', in_201b: 'in_202b', out_201a: 'out_202a', out_201b: 'out_202b', t201a: 't202a', t201b: 't202b' };
    t.glasses = {}; for (k in GLASSES) t.glasses[k] = GLASSES[k]; ['lg201a', 'lg201b'].forEach(function (g) { var q = GLASSES[g].slice(); q[0] = 'surge2'; q[1] = twin[q[1]]; q[2] += SIDE; t.glasses[twin[g]] = q; });
    t.dials = {}; for (k in DIALS) t.dials[k] = DIALS[k]; t.dials.pi_srg2 = ['surge2', side(DIALS.pi_srg[1]), side(DIALS.pi_srg[2]), 't202.p'];
    HEADS.forEach(function (q) { if (twin[q[0]]) t.heads.push([twin[q[0]], 'surge2', side(q[2]), side(q[3])]); }); SIGNS.forEach(function (q) { if (q[0] === 'surge') t.signs.push(['surge2', q[1], side(q[2]), q[3]]); });
    NOZZLES.forEach(function (q) { if (q[0] === 'surge') { q = q.slice(); q[0] = 'surge2'; q[1] = side(q[1]); t.nozzles.push(q); } }); VALVES.forEach(function (q) { if (twin[q[0]] && /^[xs]v/.test(q[0])) t.valves.push([twin[q[0]], q[1], twin[q[2]], side(q[3]), q[4], q[5]]); });
    t.place.surge2 = PLACE.surge.map(side); t.small['LCV-202'] = [16.7, 0.55, 4.0]; t.small['PCV-203'] = [13.75, 6.72, 4.0];
    t.valves.push(['pcv203', 'control', 'surge2_vent', [13.75, 6.3, 4.0], X, Y], ['pcv204', 'control', 'blanket2', [12.78, 4.9, 3.05], Z, Y], ['psv202', 'relief', 'psv_surge2', [15.05, 6.62, 4.35], Y, NX], ['lcv202', 'control', 'surge2_gauge', [16.7, 0.38, 4.0], X, Y]);
    // the pipes round the two tanks: the dump header passes behind T-201, its transfer line passes in front of T-202
    t.pipes = t.pipes.filter(function (q) { return q[0] !== 'surge_gauge'; }).concat([
      ['surge_gauge', [[10.65, 0.38, 4.0], [13.0, 0.38, 4.0], [13.0, 0.38, 5.75], [17.45, 0.38, 5.75], [17.45, 0.38, 4.0]]], ['surge2_gauge', [[15.05, 0.38, 4.0], [17.45, 0.38, 4.0]]], ['surge2_gauge surge_gauge', [[17.45, 0.38, 4.0], [17.45, 3.65, 4.0], [17.45, 3.65, 3.6], [19.2, 3.65, 3.6]]],
      ['hdr_t202', [[8.1, 0.55, 2.4], [12.55, 0.55, 2.4], [12.55, 4.2, 2.4], [12.55, 4.2, 3.4]]], ['in_202a', [[12.55, 4.2, 3.4], [12.55, 4.2, 4.0], [13.28, 4.2, 4.0]]], ['in_202b', [[12.55, 4.2, 3.4], [12.55, 6.0, 3.4], [16.5, 6.0, 3.4], [16.5, 4.2, 3.4], [16.5, 4.2, 4.0], [15.92, 4.2, 4.0]]],
      ['blanket2', [[7.8, 3.3, 1.15], [12.78, 3.3, 1.15], [12.78, 4.9, 1.15], [12.78, 4.9, 4.0], [13.28, 4.9, 4.0]], 1], ['surge2_vent', [[14.6, 5.86, 4.0], [14.6, 6.3, 4.0], [13.0, 6.3, 4.0]], 2],
      ['psv_surge2', [[15.05, 5.86, 4.35], [15.05, 6.54, 4.35]], 1], ['psv_surge2', [[14.96, 6.62, 4.35], [13.35, 6.62, 4.35], [13.35, 6.62, 4.0], [13.35, 6.3, 4.0]], 1], ['out_202a', [[14.15, 0.86, 4.0], [14.15, 0.38, 4.0], [15.05, 0.38, 4.0]]], ['out_202b', [[15.05, 0.86, 4.0], [15.05, 0.38, 4.0]]]]);
    t.tees.push([[12.55, 4.2, 3.4], 'hdr_t202'], [[15.05, 0.38, 4.0], 'surge2_gauge'], [[17.45, 0.38, 4.0], 'surge2_gauge surge_gauge'], [[17.45, 0.45, 6.3], 'surge2_gauge surge_gauge'], [[13.0, 6.3, 4.0], 'lp_flare'], [[13.35, 6.3, 4.0], 'surge2_vent'], [[7.8, 3.3, 1.15], 'blanket']);
    [['joints', 1], ['tees', 0], ['supports', 1]].forEach(function (g) { t[g[0]].forEach(function (q) { var n = g[0] === 'supports' ? 4 : g[0] === 'tees' ? 1 : 0, x = q[g[1]]; if (q[n] === 'surge_gauge' && (x[0] || x) > 13.2) q[n] = 'surge2_gauge surge_gauge'; }); });      // the riser is shared
    t.joints.push(['hdr_t202', [10.4, 0.55, 2.4], X], ['hdr_t202', [12.55, 2.4, 2.4], Y], ['in_202b', [14.6, 6.0, 3.4], X], ['surge_gauge', [15.3, 0.38, 5.75], X], ['sep_flare sep_bypass', [14.9, 3.6, 0], X]);
    t.supports.push(['block', 14.2, 5.75, 0.38, 'surge_gauge'], ['block', 16.4, 5.75, 0.38, 'surge_gauge'], ['block', 16.05, 4.0, 0.38, 'surge2_gauge'], ['post', 9.6, 2.4, 0.55, 'hdr_t202'], ['post', 11.6, 2.4, 0.55, 'hdr_t202'], ['guide', 12.55, 2.12, 3.7, 'hdr_t202', [[12.55, 2.6, 2.4], [12.55, 3.6, 2.4]]],
      ['goal', 15.4, 0, 3.6, 'sep_flare sep_bypass'], ['block', 14.6, 0.6, 0.35, 'lp_flare', 1], ['block', 16.5, 0.6, 0.35, 'lp_flare', 1]);
    t.arrows = t.arrows.filter(function (q) { return q[0] !== 'surge_gauge' || q[1][0] < 13; }).concat([['hdr_t202', [12.55, 1.5, 2.4], Y], ['in_202b', [13.7, 6.0, 3.4], X], ['surge2_vent', [14.25, 6.3, 4.0], NX], ['psv_surge2', [14.2, 6.62, 4.35], NX], ['surge2_gauge', [16.2, 0.38, 4.0], X], ['surge_gauge', [15.0, 0.38, 5.75], X], ['surge2_gauge surge_gauge', [17.45, 1.35, 4.0], Y]]);
  }
  // NRV-501 and XV-501 stand at the end of the production line, which leaves the spread in front of V-101
  t.valves.push(['nrv501', 'check', 'sep_bypass', [1.85, 1.0, 3.7], Z, Y], ['xv501', 'gate', 'sep_bypass', [1.85, 1.0, 4.9], Z, Y]); t.small['XV-501'] = [1.85, 1.75, 4.9]; t.small['NRV-501'] = [1.85, 1.3, 3.7];
  t.at = {}; t.valves.forEach(function (q) { t.at[q[0]] = q; }); return t;
}

// The pipes of a spread: the fixed list, with other ways where an item is out. An entry with a third part true is such a way: it gets its posts and arrows by rule
function near(pts, p, e) { for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], d = sub(pts[i], a), L = len(d), t = clamp(dot(sub(p, a), d) / (L * L), 0, 1); if (len(sub(p, add(a, d, t))) < (e || 0.03)) return true; } return false; }
var routesOf = { view: null, out: null };
function routes(view) { if (routesOf.view !== view) routesOf = { view: view, out: waysOf(view) }; return routesOf.out; }
function waysOf(view) {
  var L = view.lines, T = lay(view), f = far(T.D), out, has = function (q) { return q.split(' ').some(function (l) { return !!L[l]; }); }, I = view.items, no = function (id) { return !I[id] || I[id].draw !== 'in'; }, x = f(18.6);
  out = T.pipes.filter(function (q) { return has(q[0]); });
  function drop(id) { out = out.filter(function (q) { return q[0] !== id; }); }
  function way(id, pts, extra) { drop(id); out.push([id, pts, true].concat(extra || [])); }
  if (L.ds_in) { drop('ds_run'); out.push(['ds_run', [[-10.2, 1.2, 0], [-9.25, 1.2, 0]]], ['ds_run ds_out', [[-9.25, 1.2, 0], [-8.85, 1.2, 0], [-8.85, 1.2, 1.35], [-8.4, 1.2, 1.35], [-7.92, 1.2, 0.87]]]); }
  if (L.heater_in && I.heaterChoke.draw === 'in') {
    if (midcoil(view)) out.push(['heater_in', [[-1.75, 3.04, 0], [-1.75, 3.23, 0]]], ['heater_out', [[-1.56, 3.42, 0], [-0.72, 3.42, 0], [-0.72, 3.04, 0]]]);
    else { drop('heater_in'); out.push(['heater_in', [[-4.75, 1.2, 0.5], [-4.75, 2.11, 0.5]]], ['heater_in', [[-4.56, 2.3, 0.5], [-3.32, 2.3, 0.5]]]); }
  }
  // the gas goes to the stack, or straight on out of the spread
  var gas = no('flare') ? [[x + 3.6, 3.6, 0]] : [[x, 3.6, 0], [x, 3.6, -4.5], [x, 1.0, -4.5], [x + 0.54, 1.0, -4.5]];
  if (L.sep_flare && no('flare')) way('sep_flare', [[8.1, 3.02, 0], [8.1, 3.6, 0]].concat(gas));
  if (L.psv_sep && no('flare')) { out = out.filter(function (q) { return q[0] !== 'psv_sep' || q[1][0][2] === 0; }); out.push(['psv_sep', [[5.2, 4.05, -0.12], [5.2, 4.05, -0.6], [7.1, 4.05, -0.6], [7.1, 5.3, -0.6]], 2]); }
  if (L.sep_bypass) {
    if (L.sep_bypass.to === 'line') way('sep_bypass', [[1.4, 2.3, 0], [1.85, 2.3, 0], [1.85, 1.0, 0], [1.85, 1.0, 6.2]]);
    else if (L.sep_bypass.to === 'j_header') way('sep_bypass', [[1.4, 2.3, 0], [1.85, 2.3, 0], [1.85, 0.55, 0], [1.85, 0.55, 2.4], [8.1, 0.55, 2.4]]);
    else way('sep_bypass', [[1.4, 2.3, 0], [1.85, 2.3, 0], [1.85, 2.3, -1.25], [1.85, 3.6, -1.25], [8.1, 3.6, -1.25], [8.1, 3.6, 0]].concat(gas));
  }
  if (L.hdr_next) way('hdr_next', no('gauge') ? [[8.1, 0.55, 2.4], [8.1, 0.55, 6.6], [22.3, 0.55, 6.6]] : [[8.1, 0.55, 2.4], [8.1, 0.55, 6.0], [13.45, 0.55, 6.0], [13.45, 0.55, 4.0], [13.45, 3.65, 4.0], [13.45, 3.65, 3.6], [15.2, 3.65, 3.6]]);
  // without T-301 the transfer lines go on to P-201, or out of the spread
  ['surge_gauge', 'surge2_gauge'].forEach(function (q) {
    if (!L[q] || L[q].to === 'j_t301_in') return; var end = [L[q].to === 'pump' ? f(19.94) : f(22.3), 0.45, 6.3], both = 'surge2_gauge surge_gauge'; if (!T.D) { way(q, [[10.65, 0.38, 4.0], [13.0, 0.38, 4.0], [13.0, 0.45, 6.3], end]); return; }
    way(q, q === 'surge_gauge' ? [[10.65, 0.38, 4.0], [13.0, 0.38, 4.0], [13.0, 0.45, 6.3], [17.45, 0.45, 6.3]] : [[15.05, 0.38, 4.0], [17.45, 0.38, 4.0], [17.45, 0.45, 6.3]]); way(both, [[17.45, 0.45, 6.3], end]);
  });
  if (no('pump') && (L.drain_301a || L.drain_301b)) way('drain_301a drain_301b', [[f(17.9), 0.45, 6.3], [f(22.3), 0.45, 6.3]]);
  if (L.lp_flare) { var to = L.lp_flare.to === 'vent', b = to ? [[f(19.05), 4.6, -3.5]] : [[f(19.05), 6.7, -3.5], [f(19.05), 6.7, -4.05], [f(19.05), 7.35, -4.05]], a = L.surge_vent || !T.D ? [[12.4, 6.3, 4.0]] : []; drop('lp_flare'); out.push(['lp_flare', a.concat([[13.0, 6.3, 4.0], [13.0, 6.3, 0.6], [13.0, 0.35, 0.6], [f(19.05), 0.35, 0.6], [f(19.05), 0.35, -3.5]], b), 3]); }
  if (L.blanket2 && !L.blanket) out = out.map(function (q) { return q[0] === 'blanket2' ? [q[0], [[4.1, 3.02, 0], [4.1, 3.3, 0], [4.1, 3.3, 1.15]].concat(q[1].slice(1)), 1] : q; });
  return out;
}
function lies(list, id, p, e) { var a = id.split(' '); return list.some(function (q) { return q[0].split(' ').some(function (l) { return a.indexOf(l) >= 0; }) && near(q[1], p, e); }); }
// arrows of the spread: the fixed ones that still lie on their pipe, and one or two on every other way
var arrowsOf = { key: null, list: null };
function arrows(view) {
  var k = Object.keys(view.lines).map(function (l) { return l + view.lines[l].to; }).join() + view.items.flare.draw + view.items.heaterChoke.pos; if (arrowsOf.key === k) return arrowsOf.list;
  var r = routes(view), out = lay(view).arrows.filter(function (q) { return lies(r, q[0], q[1]); });
  r.forEach(function (q) { if (q[2] !== true) return; var a = []; for (var i = 1; i < q[1].length; i++) { var d = sub(q[1][i], q[1][i - 1]), L = len(d); if (L > 1.4) a.push([L, add(q[1][i - 1], d, 0.45), norm(d)]); } a.sort(function (x, y) { return y[0] - x[0]; }); a.slice(0, 3).forEach(function (x) { if (!out.some(function (o) { return o[0].split(' ').indexOf(q[0].split(' ')[0]) >= 0 && len(sub(o[1], x[1])) < 2; })) out.push([q[0], x[1], x[2]]); }); });
  arrowsOf = { key: k, list: clearOf(view, r, out.slice(0, ARROW_MAX)) }; return arrowsOf.list;
}
// An arrow must not be read as that of another pipe: seen from the start view and the views of the menu it stands nearer to its own pipe than to any other. One that does not is moved
// along its pipe, or to the other side of it (4th value -1), or closer to it (5th value 1). The places are the same for every angle, so nothing jumps while the view turns
var LOOKS = [[-40, 26], [-35.5, 23], [-31, 20], [-32, 27], [-30, 27], [-34, 22]];
function clearOf(view, r, list) {
  var S0 = 40, A = LOOKS.map(function (a) { var b = basis(a[0], a[1]), cam = { az: a[0], el: a[1], s: S0, c: [0, 0, 0] }; return { b: b, cam: cam, segs: [] }; }), T = lay(view), boxes = Object.keys(T.place).filter(function (k) { return view.items[k] && view.items[k].draw !== 'absent'; }).map(function (k) { return T.place[k]; }), done = [];
  r.forEach(function (q) { var id = q[0].split(' '), rad = pipeR(wideOf(view, q[0])) * S0; if (!id.some(function (l) { return view.lines[l]; })) return; A.forEach(function (a) { var P = q[1].map(function (p) { return [dot(p, a.b.x) * S0, -dot(p, a.b.y) * S0]; }); for (var i = 1; i < P.length; i++) a.segs.push([id, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], rad, Math.min(P[i - 1][0], P[i][0]), Math.max(P[i - 1][0], P[i][0]), Math.min(P[i - 1][1], P[i][1]), Math.max(P[i - 1][1], P[i][1])]); }); });
  function kin(x, y) { return x.some(function (a) { return y.some(function (b) { var p = view.lines[a], q = view.lines[b]; return a === b || (p && q && (p.from === q.from || p.to === q.to || p.from === q.to || p.to === q.from)); }); }); }      // the same way, or pipes that meet
  function off(s, x, y) { var dx = s[3] - s[1], dy = s[4] - s[2], L = dx * dx + dy * dy || 1, t = clamp(((x - s[1]) * dx + (y - s[2]) * dy) / L, 0, 1), u = s[1] + t * dx - x, v = s[2] + t * dy - y; return Math.sqrt(u * u + v * v) - s[5]; }
  function hidden(p, z) { return boxes.some(function (q) { var a = 0.05, b = 1e9, i; for (i = 0; i < 3; i++) { if (Math.abs(z[i]) < 1e-6) { if (p[i] < q[0][i] || p[i] > q[1][i]) return false; continue; } var u = (q[0][i] - p[i]) / z[i], v = (q[1][i] - p[i]) / z[i]; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } return b > a + 0.02; }); }
  function gap(q, plain) {      // how much nearer to its own pipe than to the next one, px at 40 px per m: the worst of the three start angles counts twice, that of the views once
    var w = [6, 6]; A.forEach(function (a, n) { var s = arrowSpot(view, q, a.cam, 0, 0), g = 6, d, L, k, i, e, x, y, my = (q[4] ? 3.4 : 6.5) * 0.93; if (!s) { g = 2; } else { d = [dot(q[2], a.b.x), -dot(q[2], a.b.y)]; L = Math.sqrt(d[0] * d[0] + d[1] * d[1]); for (k = -1; k < 2; k++) { x = s.x + d[0] / L * 11 * k; y = s.y + d[1] / L * 11 * k; for (i = 0; i < a.others.length; i++) { e = a.others[i]; if (e[6] - x < 20 && x - e[7] < 20 && e[8] - y < 20 && y - e[9] < 20) g = Math.min(g, off(e, x, y) - my); } } if (!plain && hidden(q[1], a.b.z)) g -= 8; } w[n < 3 ? 0 : 1] = Math.min(w[n < 3 ? 0 : 1], g); }); return 2 * w[0] + w[1];
  }
  list.forEach(function (q, k0) {
    var id = q[0].split(' '), far = {}, best = q, m; A.forEach(function (a) { a.others = a.segs.filter(function (e) { var k = e[0].join(); return far[k] === undefined ? (far[k] = !kin(id, e[0])) : far[k]; }); }); m = gap(q, true); if (m >= 2) { done.push(q); return; } m += 1;
    r.forEach(function (w) { if (!w[0].split(' ').some(function (l) { return id.indexOf(l) >= 0; })) return; for (var i = 1; i < w[1].length; i++) { var d = sub(w[1][i], w[1][i - 1]), L = len(d), t, e = L > 2.2 ? 0.35 + 5 * pipeR(wideOf(view, w[0])) : 0.35; if (L < 0.7) continue; for (t = e; t <= L - e; t += L > 4 ? 0.4 : 0.15) { var p = add(w[1][i - 1], d, t / L); if (T.valves.some(function (v) { return len(sub(v[3], p)) < 0.4; }) || ['FE-101', 'FT-201'].some(function (k) { var u = sub(T.small[k], p); return Math.abs(u[0]) + Math.abs(u[2]) < 0.7; }) || list.some(function (o, n) { o = done[n] || o; return n !== k0 && len(sub(o[1], p)) < 2.4 && o[0].split(' ').some(function (l) { return id.indexOf(l) >= 0; }); })) continue; [[1, 0], [-1, 0], [1, 1], [-1, 1]].forEach(function (side) { var c = [q[0], p, norm(d), side[0], side[1]], g = gap(c) - (side[0] < 0 ? 1.5 : 0) - side[1] - 1.2 * len(sub(p, q[1])); if (g > m) { m = g; best = c; } }); } } });
    done.push(best);
  });
  return done;
}

// where an arrow stands on the screen (its middle, px): beside its pipe, above it or to the right, the same sums as on the graphics card
function arrowSpot(view, q, cam, w, h) { var b = basis(cam.az, cam.el), p = project(cam, w, h, q[1], b), dx = dot(q[2], b.x), dy = dot(q[2], b.y), L = Math.sqrt(dx * dx + dy * dy), n, r = pipeR(wideOf(view, q[0])) * cam.s + (q[4] ? 3.4 : 6.5) * clamp(cam.s / 43, 0.78, 1.7); if (L < 0.25) return null; n = [-dy / L, dx / L]; if (n[1] < -0.05 || (Math.abs(n[1]) <= 0.05 && n[0] < 0)) n = [-n[0], -n[1]]; if (q[3] < 0) n = [-n[0], -n[1]]; return { x: p.x + n[0] * r, y: p.y - n[1] * r }; }

// ═══ 4 The shapes ═══════════════════════════════════════════════════════
// build(view) → list of steps; each adds its items to m. sizes come from the lines of the rig view
function wideOf(view, id) { var q = id.split(' ')[0], l = lineOf(view, id); return view.src === 'sim' && l ? l.wide : WIDE[q] || 3; }
function lineOf(view, id) { return view.lines[id.split(' ')[0]] || view.lines[id.split(' ')[1]]; }
var END = { export: 1, line: 1, vent: 1 };                                    // the ends of the spread
function ps104(view) { return view.lines.sep_bypass.to === 'j_header' ? [[2.7, 0.92, 2.4], [2.7, 0.66, 2.4]] : view.lines.sep_bypass.to === 'line' ? [[1.85, 1.38, 1.5], [1.85, 1.1, 1.5]] : [[3.0, 3.98, -1.25], [3.0, 3.7, -1.25]]; }
// Section: V-101, the tanks and T-301 with their front half taken away. Heights of a level: at 0 % and for the whole vessel, as in the gauge glasses
var SECT = { separator: 1, surge: 1, surge2: 1, gauge: 1 };
// cut: true = all of them are open (switch "Section"), false = none, or a function(id) of a view that opens them one by one. H-101 opens only for such a function
function cutAt(cut, id) { return typeof cut === 'function' ? !!cut(id) : !!cut; }
// 'glass' from such a function = open, and the front half that was taken away stands there in glass (role 'front')
function glassAt(cut, id) { return typeof cut === 'function' && cut(id) === 'glass'; }
function sectSig(section, v) { return section ? ['heater'].concat(Object.keys(SECT)).map(function (id) { var q = section(id, v); return q ? id + (q === 'glass' ? '*' : '') : ''; }).join(',') : ''; }
function shapes(view, fine, cut) {
  function open(id) { return cutAt(cut, id) && !!SECT[id] && view.items[id].draw === 'in'; }
  var T = lay(view), D = T.D, m = new Mesh(), more = (D ? 1 : 0) + (view.items.desander.draw === 'in' ? 1 : 0); m.q = fine ? 1.25 : D ? (more > 1 ? 0.64 : 0.68) : 0.77; m.s = fine ? 1 : [0.97, 0.84, 0.69][more];                     // more in the picture and a little smaller: small round things with fewer sides
  function R(id) { if (typeof id === 'number') return pipeR(id); return pipeR(wideOf(view, id)); }
  function has(id) { return !!lineOf(view, id); }
  var way = routes(view), f22 = far(D)(22.3); function on(id, p, e) { return lies(way, id, p, e); }
  var stands = T.valves.filter(function (q) { var V = rigView().TABLE.valves[q[0]]; return has(q[2]) && (q[1] === 'choke' || q[1] === 'relief' || on(q[2], q[3], 0.05)) && !(V && view.items[V.item].draw === 'absent'); });      // the valves of this spread
  // pair of flanges centred at c along d (pipe radius r); one: a single flange that faces the other way
  function flange(c, d, r, x, one) {
    var t = r * 0.34, h = r * 0.45, f = r * 1.75, u = r * 1.25, s = r > 0.07 ? 18 : r > 0.03 ? 14 : 10; d = norm(d); m.part(x);
    if (one) { m.lathe(c, mul(d, one), [[0, 0], [f, 0], [f, t], [u, t], [r * 1.02, t + h]], s); return; }
    var pr = [[r * 1.02, 0], [u, h], [f, h], [f, h + 2 * t], [u, h + 2 * t], [r * 1.02, 2 * h + 2 * t]], from = 3 / t; m.lathe(add(c, d, -t - h), d, pr, s, { fine: [pr[1], pr[4]], from: from });
    var a = perp(d), b = cross(d, a); s = Math.max(7, Math.round(s * m.q)); if (r > 0.05) for (var j = 0; j < s; j++) { var p = 2 * PI * j / s, q = p + 2 * PI / s, e = add(mul(a, Math.cos(p)), b, Math.sin(p)), g = add(mul(a, Math.cos(q)), b, Math.sin(q)); m.edge(add(c, e, f), add(c, g, f), norm(add(e, g)), norm(add(e, g)), 10 + from); }        // the joint between the two
  }
  function wheel(c, d, r) { var t = Math.max(0.008, r * 0.085), u, w, k; d = norm(d); m.torus(c, d, r, t, 18, 5); u = perp(d); w = cross(d, u); for (k = 0; k < 2; k++) { var a = k * PI / 2 + 0.4, e = add(mul(u, Math.cos(a)), w, Math.sin(a)); m.rod(add(c, e, -r), add(c, e, r), t * 0.8, 5); } m.cyl(add(c, d, -t * 1.8), add(c, d, t * 1.8), t * 2.4, 8); }
  function ends1(l, b) { return END[l.to] && b[0] < f22 + 3 && !T.nozzles.some(function (n) { return len(sub(n[1], b)) < 0.1; }) && !way.some(function (w) { return w[1].some(function (q, i) { return i < w[1].length - 1 && len(sub(q, b)) < 0.05; }); }); }      // where a line leaves the spread
  function pipes() {
    way.forEach(function (q) {
      var r = R(q[0]), a = q[1][0], b = q[1][q[1].length - 1], l = lineOf(view, q[0]); m.part({ role: 'pipe', line: q[0], small: r < 0.03 }).sweep(q[1], r, r > 0.08 ? 18 : r > 0.03 ? 14 : 8, 3);
      if (l.blind) { var d = norm(sub(q[1][1], a)); m.part({ role: 'flange', line: q[0] }).cyl(add(a, d, -0.03), add(a, d, 0.03), r * 1.75, 14); }                                                 // nothing feeds it: closed with a plate
      if (ends1(l, b)) { d = norm(sub(b, q[1][q[1].length - 2])); m.part({ role: 'flange', line: q[0] }); flange(b, d, r, { role: 'flange', line: q[0] }, -1); }
    });
    T.joints.forEach(function (q) { if (on(q[0], q[1]) && !stands.some(function (v) { return len(sub(v[3], q[1])) < 0.5; })) flange(q[1], q[2], R(q[0]), { role: 'flange', line: q[0] }); });
    T.tees.forEach(function (q) { var L = [X, NX, Y, NY, Z, NZ].filter(function (d) { return way.some(function (w) { return near(w[1], add(q[0], d, 0.12), 0.012) && near(w[1], q[0]); }); }); if (L.length < 3) return; var ln = has(q[1]) && on(q[1], q[0]) ? q[1] : (way.filter(function (w) { return near(w[1], q[0]); })[0] || [])[0], r = R(ln); m.part({ role: 'pipe', line: ln, name: 'tee' }); L.forEach(function (d) { m.lathe(q[0], d, [[r * 1.1, 0], [r * 1.1, r * 1.9], [r * 1.0, r * 1.95]], 14); }); m.lathe(add(q[0], Y, -r * 1.12), Y, [[0, 0], [r * 0.8, r * 0.35], [r * 1.12, r * 1.12], [r * 0.8, r * 1.9], [0, r * 2.24]], 12, { crease: 80, mute: true }); });
    T.nozzles.forEach(function (q) {
      var it = view.items[q[0]]; if (it.draw === 'absent') return; var r = R(typeof q[4] === 'number' ? q[4] : has(q[4]) ? q[4] : 6), x = { eq: q[0], role: 'nozzle' }; if (q[6]) x.filler = true;      // the filler of the bath: no pressure part, for a look that colours by pressure
      m.part(x).tube(add(q[1], q[2], -q[3]), q[1], r * 1.04, 16);
      if (q[5]) m.lathe(add(q[1], q[2], -q[3] + q[5]), q[2], [[r * 1.04, 0], [r * 1.5, 0], [r * 1.45, 0.03], [r * 1.04, 0.05]], 18);
      if (q[6] === 'filler') { flange(q[1], q[2], r, { eq: q[0], role: 'flange', filler: true }, -1); m.cyl(q[1], add(q[1], Y, 0.05), r * 1.75, 20); } else flange(q[1], q[2], r, { eq: q[0], role: 'flange' });
    });
  }
  // ── valves ──
  function ends(q, L, r, x) { flange(add(q[3], q[4], L), q[4], r, x); flange(add(q[3], q[4], -L), q[4], r, x); }
  function valves() {
    stands.forEach(function (q) {
      var V = rigView().TABLE.valves[q[0]], id = q[0], c = q[3], a = q[4], u = q[5], r = R(q[2]), eq = V.item, w = norm(cross(a, u)), X0 = function (role, name) { return { eq: eq, role: role, valve: id, name: name || '', small: r < 0.03 }; }, L, k;
      if (q[1] === 'gate') {
        L = r * (q[6] ? 2.0 : 2.5);
        m.part(X0('valveBody')).lathe(add(c, a, -L), a, [[r * 1.22, 0], [r * 1.22, L - r * 0.9], [r * 1.5, L - r * 0.6], [r * 1.5, L + r * 0.6], [r * 1.22, L + r * 0.9], [r * 1.22, 2 * L]], 16); m.lathe(add(c, u, -r * 1.75), u, [[0, 0], [r * 0.9, 0], [r * 1.3, r * 0.35], [r * 1.3, r * 3.3]], 16);
        ends(q, L, r, X0('valveFlange'));
        m.part(X0('bonnet')).lathe(add(c, u, r * 1.5), u, [[0, 0], [r * 1.75, 0], [r * 1.75, r * 0.6], [r * 1.0, r * 0.75], [r * 0.7, r * 2.0], [r * 0.7, r * 2.6], [0, r * 2.6]], 14); for (k = -1; k < 2; k += 2) m.box(add(add(c, w, k * r * 0.55), u, r * 4.7), [r * 0.22, r * 1.6, r * 0.45], w, u); m.cyl(add(c, u, r * 5.4), add(c, u, r * 5.9), r * 0.62, 10);
        m.part(X0('handwheel')); wheel(add(c, u, r * 6.15), u, r * 2.1);
      } else if (q[1] === 'control') {
        L = r * 2.9; var ac = Math.max(0.13, r * 1.9 + 0.045), y1 = r * 3.2 + 0.2, t = ac * 0.09, sd = Math.abs(w[2]) > 0.5 ? mul(w, w[2] > 0 ? 1 : -1) : a;
        m.part(X0('valveBody')).lathe(add(c, a, -L), a, [[r * 1.15, 0], [r * 1.2, r * 0.6], [r * 1.75, r * 1.7], [r * 1.95, L], [r * 1.75, 2 * L - r * 1.7], [r * 1.2, 2 * L - r * 0.6], [r * 1.15, 2 * L]], 16, { crease: 50 }); ends(q, L, r, X0('valveFlange'));
        m.part(X0('bonnet')).lathe(add(c, u, r * 1.4), u, [[0, 0], [r * 1.6, 0], [r * 1.6, r * 0.9], [r * 0.8, r * 1.0], [r * 0.8, r * 1.8], [0, r * 1.8]], 14); for (k = -1; k < 2; k += 2) m.rod(add(add(c, w, k * ac * 0.42), u, r * 2.8), add(add(c, w, k * ac * 0.42), u, y1), Math.max(0.01, r * 0.16)); m.box(add(c, u, r * 2.9), [ac, r * 0.3, r * 0.7], w, u); m.rod(add(c, u, r * 2), add(c, u, y1), Math.max(0.008, r * 0.14));
        m.part(X0('actuator')).lathe(add(c, u, y1), u, [[0, 0], [ac * 0.45, 0], [ac * 0.84, ac * 0.26], [ac, ac * 0.28], [ac, ac * 0.28 + 2 * t], [ac * 0.84, ac * 0.30 + 2 * t], [ac * 0.5, ac * 0.6], [ac * 0.14, ac * 0.66], [ac * 0.14, ac * 0.8], [0, ac * 0.8]], 22);
        m.part(X0('instrument', 'positioner')).box(add(add(c, sd, ac * 0.42 + 0.05), u, (r * 2.8 + y1) / 2 + 0.02), [0.09, 0.11, 0.09], sd, u);
      } else if (q[1] === 'onoff') {
        L = r * 1.75; var h = r * 3.3;
        m.part(X0('valveBody')).lathe(add(c, a, -L), a, [[r * 1.2, 0], [r * 1.35, r * 0.5], [r * 1.6, L - r * 0.4], [r * 1.6, L + r * 0.4], [r * 1.35, 2 * L - r * 0.5], [r * 1.2, 2 * L]], 16); ends(q, L, r, X0('valveFlange'));
        m.part(X0('bonnet')).tube(add(c, u, r * 1.2), add(c, u, r * 2.5), r * 0.55, 10);
        m.part(X0('actuator')).lathe(add(add(c, u, h), a, -r * 2.5), a, [[0, 0], [r * 0.95, 0], [r * 0.95, r * 0.3], [r * 0.82, r * 0.3], [r * 0.82, r * 4.7], [r * 0.95, r * 4.7], [r * 0.95, r * 5.0], [0, r * 5.0]], 14); m.cyl(add(c, u, h + r * 0.8), add(c, u, h + r * 1.35), r * 0.45, 10);
      } else if (q[1] === 'relief') {
        r = Math.max(r, 0.028); var o = q[5], s = norm(cross(o, Y));
        m.part(X0('valveBody')).lathe(add(c, Y, -r * 2.6), Y, [[0, 0], [r * 1.1, 0], [r * 1.2, r * 0.8], [r * 1.9, r * 1.7], [r * 1.9, r * 3.6], [r * 1.5, r * 4.0], [0, r * 4.0]], 14); m.tube(c, add(c, o, r * 2.8), r * 1.25, 12); flange(add(c, Y, -r * 2.7), Y, r, X0('valveFlange')); flange(add(c, o, r * 2.9), o, r, X0('valveFlange'));
        m.part(X0('bonnet')).lathe(add(c, Y, r * 1.4), Y, [[0, 0], [r * 2.0, 0], [r * 2.0, r * 0.55], [r * 1.25, r * 0.6], [r * 1.1, r * 5.2], [r * 0.75, r * 5.6], [r * 0.75, r * 7.4], [r * 0.5, r * 7.8], [0, r * 7.8]], 14);
        m.part(X0('handwheel', 'lift lever')).box(add(add(c, s, r), Y, r * 8.1), [r * 3.4, r * 0.35, r * 0.4], norm(add(s, Y, 0.18)), Y);
      } else if (q[1] === 'esd') {
        L = 0.27; var y = c[1] + 0.19, at = function (h) { return [c[0], y + h, c[2]]; };
        m.part(X0('valveBody')).lathe(add(c, a, -L), a, [[r * 1.3, 0], [r * 1.3, 2 * L]], 18); m.box(add(c, Y, -0.02), [0.3, 0.42, 0.32]); ends(q, L, r, X0('valveFlange'));
        m.part(X0('bonnet')); m.cyl(at(0), at(0.05), 0.17, 20); m.tube(at(0.05), at(0.24), 0.09, 14); m.cyl(at(0.24), at(0.28), 0.13, 16); for (k = 0; k < 4; k++) { var e = PI / 4 + k * PI / 2, ex = c[0] + Math.cos(e) * 0.105, ez = c[2] + Math.sin(e) * 0.105; m.rod([ex, y + 0.28, ez], [ex, y + 0.46, ez], 0.013); } m.rod(at(0.28), at(0.46), 0.022);
        m.part(X0('actuator')).lathe(at(0.46), Y, [[0, 0], [0.2, 0], [0.2, 0.035], [0.165, 0.035], [0.165, 0.82], [0.2, 0.82], [0.2, 0.855], [0, 0.855]], 24); m.cyl(at(0.855), at(1.03), 0.045, 10);
        var hp = [[c[0] - 0.2, y + 0.56, 0], [-12, y + 0.56, 0], [-12, 1.35, 0], [-12.6, 1.35, 0], [-12.6, 1.35, 0.16], [-12.6, 0.05, 0.16], [-12.6, 0.05, 1.36], [-12.6, 0.84, 1.36]]; m.part(X0('cable', 'hydraulic control line')); for (k = 1; k < hp.length; k++) { var p0 = hp[k - 1], p1 = hp[k]; m.box(mul(add(p0, p1), 0.5), [Math.abs(p1[0] - p0[0]) + 0.024, Math.abs(p1[1] - p0[1]) + 0.024, Math.abs(p1[2] - p0[2]) + 0.024], X, Y, true); m.edge(p0, p1, Y, Y, 2); }
      } else if (q[1] === 'choke') {
        var r4 = id === 'ck102' ? r : R('esd_choke'), B = id === 'ck102' ? 0.19 : 0.17, top = function (h) { return add(c, Y, h); };
        m.part(X0('valveBody')).box(c, [2 * B, 2 * B, 2 * B]); m.cyl(add(c, Y, B), add(c, Y, B + 0.03), B * 0.95, 18); flange(add(c, a, -B), a, r4, X0('valveFlange'), -1); flange(add(c, u, B), u, r4, X0('valveFlange'), 1); m.part(X0('bonnet'));
        if (id !== 'ck_pos') { m.lathe(top(B + 0.03), Y, [[0, 0], [0.12, 0], [0.12, 0.09], [0, 0.09]], 6); m.lathe(top(B + 0.12), Y, [[0, 0], [0.075, 0], [0.075, 0.2], [0.05, 0.23], [0.05, 0.3], [0, 0.3]], 14); m.rod(top(B + 0.4), top(B + 0.52), 0.02); m.part(X0('handwheel')); wheel(top(B + 0.47), Y, 0.17); }
        else { m.lathe(top(B + 0.03), Y, [[0, 0], [0.135, 0], [0.135, 0.12], [0, 0.12]], 6); m.lathe(top(B + 0.15), Y, [[0, 0], [0.07, 0], [0.06, 0.07], [0, 0.07]], 14); for (k = -1; k < 2; k += 2) m.box(add(top(B + 0.09), X, k * 0.165), [0.09, 0.05, 0.05]); }
      } else if (q[1] === 'check') { L = r * 2.4; m.part(X0('valveBody')).lathe(add(c, a, -L), a, [[r * 1.2, 0], [r * 1.7, L * 0.7], [r * 1.7, L * 1.3], [r * 1.2, 2 * L]], 16); m.tube(c, add(c, Y, r * 1.9), r * 1.3, 14); m.cyl(add(c, Y, r * 1.9), add(c, Y, r * 2.4), r * 1.7, 14); ends(q, L, r, X0('valveFlange')); }
    });
  }
  // ── instruments ──
  function instruments() {
    Object.keys(T.dials).forEach(function (k) { var q = T.dials[k], a = q[1], o = q[2]; if (view.items[q[0]].draw !== 'in' || (open(q[0]) && a[2] > 1.2)) return; m.part({ eq: q[0], role: 'instrument', inst: k }).rod(o, [a[0], a[1] - (Math.abs(o[1] - a[1]) > 0.05 ? 0.09 : 0), a[2]], 0.012); m.lathe(add(a, Z, -0.03), Z, [[0, 0], [0.095, 0], [0.1, 0.045], [0.085, 0.045], [0.085, 0.036]], 20); m.part({ eq: q[0], role: 'face', inst: k }).lathe(add(a, Z, 0.0065), Z, [[0.083, 0], [0, 0]], 20); });
    T.heads.concat(view.lines.sep_bypass ? [['ps104', 'separator'].concat(ps104(view), [1])] : []).forEach(function (q) { if ((view.items[q[1]].draw !== 'in' || (open(q[1]) && (q[2][2] > 4.2 || q[2][2] === 1.08) && q[1] !== 'gauge')) && !q[4]) return; var d = norm(sub(q[2], q[3])), e = add(q[2], d, 0.04); m.part(q[4] ? { role: 'instrument', inst: q[0], line: 'sep_bypass' } : { eq: q[1], role: 'instrument', inst: q[0] }).rod(q[3], q[2], 0.018); m.cyl(add(e, NZ, 0.07), add(e, Z, 0.07), 0.062, 14); m.cyl(add(e, Z, 0.07), add(e, Z, 0.085), 0.05, 14); m.rod(e, add(e, X, 0.11), 0.02); });
    Object.keys(T.glasses).forEach(function (k) {
      var q = T.glasses[k], x = q[2], z = q[3], y0 = q[4], y1 = q[5]; if (view.items[q[0]].draw !== 'in' || open(q[0])) return;
      m.part({ eq: q[0], role: 'glass', inst: k }).cyl([x, y0 - 0.1, z], [x, y1 + 0.1, z], 0.032, 10);
      [y0, y1].forEach(function (y) { var b; if (q[0] !== 'separator') { var c = q[0] === 'desander' ? [-9.25, -1.9, 0.29] : [q[0] === 'surge' ? 10.2 : 10.2 + SIDE, 4, 1.19], dx = x - c[0], dz = z - c[1], L = Math.sqrt(dx * dx + dz * dz); b = [c[0] + dx / L * c[2], y, c[1] + dz / L * c[2]]; } else b = [x, y, Math.sqrt(0.7225 - (y - 2) * (y - 2)) - 0.01]; m.rod([x, y, z], b, 0.017); var n = norm(sub([x, y, z], b)); m.cyl(add([x, y, z], n, -0.09), add([x, y, z], n, -0.055), 0.045, 10); });
      m.box([x, (y0 + y1) / 2, z + 0.042], [0.06, y1 - y0 + 0.04, 0.022]);
    });
    if (has('sep_flare')) { var r = R('sep_flare'), c = [9.45, 3.6, 0], x0 = { eq: 'separator', role: 'meter', inst: 'fe101' }; m.part(x0).cyl(add(c, X, -r * 0.7), add(c, X, r * 0.7), r * 1.9, 20); m.box(add(c, Y, r * 2.3), [r * 1.1, r * 1.6, r * 2.4]); m.rod(add(c, Y, r * 3), add(c, Y, r * 4.6), 0.014); m.part({ eq: 'separator', role: 'meterHead', inst: 'fe101' }).cyl(add(add(c, Y, r * 5), Z, -0.08), add(add(c, Y, r * 5), Z, 0.08), 0.07, 14); flange(add(c, X, -r), X, r, x0); flange(add(c, X, r), X, r, x0); }
    [['ft101', 'sep_water', [6.3, 0.55, 0.98], Z], ['ft102', 'sep_oil', [8.1, 0.55, 0.98], Z], ['ft201', 'lp_flare', [13.0, 6.3, 1.7], Z, 1]].forEach(function (q) {
      if (!has(q[1])) return; var r = R(q[1]), c = q[2], a = q[3], L = r * 3.4, x = { eq: q[4] ? 'lp' : 'separator', role: 'meter', inst: q[0] };
      m.part(x).cyl(add(c, a, -L), add(c, a, L), r * 1.3, 14); m.rod(add(c, Y, r), add(c, Y, r + 0.1), 0.028); if (q[4]) [1, -1].forEach(function (s) { m.rod(add(c, a, s * L * 0.6), add(add(c, a, s * L * 0.6), norm([0.8, 0.6, 0]), r + 0.1), 0.022); }); m.part({ eq: x.eq, role: 'meterHead', inst: q[0] }).box(add(c, Y, r + 0.17), [0.13, 0.14, 0.13]); m.cyl(add(add(c, Y, r + 0.17), Z, 0.06), add(add(c, Y, r + 0.17), Z, 0.08), 0.05, 12);
      flange(add(c, a, -L), a, r, x); flange(add(c, a, L), a, r, x);
    });
  }
  // ── supports ──
  function supports() {
    T.supports.forEach(function (q) {
      if (!has(q[4]) || !on(q[4], [q[1], q[0] === 'guide' && !q[6] ? 2.6 : q[3], q[2]], q[0] === 'guide' ? 0.45 : 0.14)) return; var k = q[0], x = q[1], z = q[2], r = R(q[4]), t; m.part({ role: 'support', line: q[4] });
      function base() { m.box([x, 0.012, z], [0.3, 0.024, 0.3]); }
      if (k === 'post') { t = q[3] - r - 0.05; base(); m.beam([x, 0.02, z], [x, t, z], 0.11, 0.11, Z); m.box([x, t + 0.012, z], [0.2, 0.024, 0.24]); m.box([x, t + 0.035, z], [0.1, 0.05, 0.1]); }
      else if (k === 'block') { t = q[3] - r; m.box([x, t / 2, z], [0.16, t, 0.36], q[5] ? X : Z); }
      else if (k === 'goal') { t = q[3] - r; var ax = q[6] ? X : Z, a0 = add([x, t - 0.07, z], ax, q[5] ? -0.85 : -0.4), a1 = add([x, t - 0.07, z], ax, 0.4); base(); m.beam([x, 0.02, z], [x, t - 0.14, z], 0.16, 0.16, Z); m.beam(a0, a1, 0.14, 0.12); if (q[5]) { m.beam([x, t, -0.6], [x, 4.05 - pipeR(2) - 0.02, -0.6], 0.07, 0.07, Z); m.box([x, 4.05 - pipeR(2) - 0.012, -0.6], [0.14, 0.02, 0.14]); } }
      else { base(); t = q[3] - (q[6] ? r + 0.03 : 0); m.beam([x, 0.02, z], [x, t, z], 0.11, 0.11, Z); if (q[6]) m.box([x, t + 0.015, z], [0.2, 0.03, 0.2]); q[5].forEach(function (p) { m.beam([x, p[1], z], p, 0.05, 0.05); m.torus(p, Y, R(3) + 0.012, 0.012, 12, 4); }); }
    });
    // posts under the ways that have no supports of their own: one about every 2.6 m, not where another post or a valve stands
    way.forEach(function (q) { if (q[2] !== true) return; var r = R(q[0]), i, n, k; for (i = 1; i < q[1].length; i++) { var a = q[1][i - 1], d = sub(q[1][i], a), L = len(d); if (Math.abs(d[1]) > 0.1 || L < 1.6) continue; n = Math.max(1, Math.round(L / 2.6)); for (k = 0; k < n; k++) { var p = add(a, d, (k + 0.5) / n), t = p[1] - r - 0.05; if (t < 0.12 || T.supports.some(function (o) { return Math.abs(o[1] - p[0]) + Math.abs(o[2] - p[2]) < 1.1 && on(o[4], [o[1], o[3], o[2]], 0.14); }) || inside(p) || stands.some(function (v) { return Math.abs(v[3][0] - p[0]) + Math.abs(v[3][2] - p[2]) < 0.3; })) continue;
      m.part({ role: 'support', line: q[0] }).box([p[0], 0.012, p[2]], [0.3, 0.024, 0.3]); m.beam([p[0], 0.02, p[2]], [p[0], t, p[2]], p[1] > 2 ? 0.15 : 0.11, p[1] > 2 ? 0.15 : 0.11, Z); m.box([p[0], t + 0.012, p[2]], [0.2, 0.024, 0.24]); m.box([p[0], t + 0.035, p[2]], [0.1, 0.05, 0.1]); } } });
    if (has('blanket blanket2')) { m.part({ role: 'support', line: 'blanket blanket2' }); [4.75, 7.1].forEach(function (x) { m.beam([x, 2.68, 0.5], [x, 3.24, 1.15], 0.05, 0.05); m.box([x, 3.262, 1.15], [0.1, 0.02, 0.1]); }); }
    if (has('psv_sep')) { m.part({ role: 'support', line: 'psv_sep' }).beam([6.7, 2.84, -0.1], [6.7, 3.98, -0.6], 0.05, 0.05); m.box([6.7, 3.995, -0.6], [0.12, 0.02, 0.12]); }
    [['in_201b', 0], ['in_202b', SIDE]].forEach(function (g) { if (!has(g[0])) return; m.part({ role: 'support', line: g[0] }); [9.4 + g[1], 11.0 + g[1]].forEach(function (x) { m.beam([x, 5.42, 3.5], [x, 5.9, 3.4], 0.05, 0.05); m.box([x, 5.92, 3.4], [0.12, 0.02, 0.12]); }); });
    if (has('lp_flare')) { m.part({ role: 'support', line: 'lp_flare' }); if (on('sep_flare sep_bypass', [12.0, 3.6, 0])) { m.beam([12.0, 3.4, 0], [13.0, 3.4, 0], 0.06, 0.06); m.beam([13.0, 3.4, 0], [13.0, 3.4, 0.55], 0.06, 0.06); m.torus([13.0, 3.4, 0.6], Y, R(3) + 0.012, 0.012, 12, 4); } m.dx = D; [2.2, 4.6].forEach(function (y) { m.beam([19.05, y, -3.55], [19.4, y, -4.35], 0.05, 0.05); m.torus([19.05, y, -3.5], Y, R(3) + 0.012, 0.012, 12, 4); }); m.dx = 0; }
    if (view.items.heaterChoke.draw === 'in' && !midcoil(view)) { m.part({ role: 'support', line: 'heater_in' }).box([-4.75, 0.012, 0.86], [0.3, 0.024, 0.3]); m.beam([-4.75, 0.02, 0.86], [-4.75, 1.9, 0.86], 0.11, 0.11, Z); m.beam([-4.75, 1.86, 0.86], [-4.75, 1.86, 0.62], 0.08, 0.08); }
  }
  function inside(p) { return [[2.2, 9.4, -1.0, 2.2], [8.9, 11.5, 2.8, 5.2], [13.8 + D, 19.1 + D, 1.9, 5.45], [19.7 + D, 21 + D, 4.9, 6.9], [18.7 + D, 20.3 + D, -5.3, -3.7]].concat(D ? [[13.3, 15.9, 2.8, 5.2]] : []).some(function (b) { return p[0] > b[0] && p[0] < b[1] && p[2] > b[2] && p[2] < b[3]; }); }
  // the cut wall between an outer and an inner line of points, with both drawn
  function rim(a, b) { for (var k = 1; k < a.length; k++) { if (len(sub(a[k], a[k - 1])) < 1e-4) continue; m.poly([a[k - 1], a[k], b[k], b[k - 1]], Z, false); m.edge(a[k - 1], a[k], Z, Z, 2); m.edge(b[k - 1], b[k], Z, Z, 2); } }
  function skid(eq, x0, x1, z0, z1, h, deck) {
    m.part({ eq: eq, role: 'skid' }); [z0 + 0.06, z1 - 0.06].forEach(function (z) { m.beam([x0, h / 2, z], [x1, h / 2, z], h, 0.12); }); var n = Math.max(2, Math.round((x1 - x0) / 1.1)), k;
    for (k = 0; k <= n; k++) { var x = x0 + 0.05 + (x1 - x0 - 0.1) * k / n; if (!deck || k === 0 || k === n) m.beam([x, h / 2, z0 + 0.12], [x, h / 2, z1 - 0.12], h * 0.85, 0.1); }
    [x0 + 0.35, x1 - 0.35].forEach(function (x) { [z0, z1].forEach(function (z) { m.torus([x, h * 0.55, z], Z, 0.05, 0.014, 12, 4); }); });
    if (deck) m.part({ eq: eq, role: 'platform' }).box([(x0 + x1) / 2, h + 0.006, (z0 + z1) / 2], [x1 - x0 - 0.02, 0.012, z1 - z0 - 0.02]);
  }
  function saddle(x, yc, rv, half, y0, back) {
    var w = 0.32, lo = [], hi = [], n = back ? 7 : 14, zt = rv * Math.sin(1.05), k;
    for (k = 0; k <= n; k++) { var z = -half + half * k / 7; lo.push([x, y0, z]); hi.push([x, yc - Math.sqrt(Math.max(0, rv * rv - Math.pow(Math.min(zt, Math.abs(z)), 2))) - (Math.abs(z) > zt ? (Math.abs(z) - zt) * 0.9 : 0), z]); }
    [-w / 2 + 0.06, w / 2 - 0.06].forEach(function (d) { m.strip(lo.map(function (p) { return add(p, X, d); }), hi.map(function (p) { return add(p, X, d); }), X, 0.03); });
    m.box([x, y0 + 0.012, 0], [w, 0.024, 2 * half + 0.06]); (back ? [-half * 0.55] : [-half * 0.55, 0, half * 0.55]).forEach(function (z) { var t = yc - Math.sqrt(rv * rv - z * z); m.box([x, (y0 + t) / 2, z], [w - 0.12, t - y0, 0.024]); });
    m.lathe([x - w / 2 - 0.02, yc, 0], X, [[rv - 0.004, 0], [rv + 0.014, 0], [rv + 0.014, w + 0.04], [rv - 0.004, w + 0.04]], 18, { phi0: back ? PI : PI - 1.08, phiLen: back ? 1.08 : 2.16, ref: Y });
  }
  function ladder(eq, x, z, ang, y0, y1, wall) {
    var t = [-Math.sin(ang), 0, Math.cos(ang)], n = [Math.cos(ang), 0, Math.sin(ang)], h = 0.21, y, k, rr = 0.36, cc = add([x, 0, z], n, 0.12), a = Math.max(y0 + 2.2, 2.4); m.part({ eq: eq, role: 'ladder' });
    [1, -1].forEach(function (s) { m.box([x + t[0] * h * s, (y0 + y1) / 2, z + t[2] * h * s], [0.02, y1 - y0, 0.055], t, Y); }); for (y = y0 + 0.3; y < y1 - 0.05; y += 0.3) m.rod([x + t[0] * h, y, z + t[2] * h], [x - t[0] * h, y, z - t[2] * h], 0.011, 4);
    if (wall) for (y = y0 + 1.7; y < y1 - 0.55; y += 1.3) [1, -1].forEach(function (s) { m.box([(x + wall[0]) / 2 + t[0] * h * s, y, (z + wall[1]) / 2 + t[2] * h * s], [Math.sqrt(Math.pow(x - wall[0], 2) + Math.pow(z - wall[1], 2)), 0.04, 0.012], n, Y); });
    for (y = a; y <= y1 + 0.01; y += 0.75) { var P = []; for (k = 0; k <= 8; k++) { var g = -PI / 2 + PI * k / 8; P.push(add(add([cc[0], y, cc[2]], n, rr * Math.cos(g) + 0.02), t, rr * Math.sin(g) * 0.95)); } for (k = 0; k < 8; k++) m.box(mul(add(P[k], P[k + 1]), 0.5), [len(sub(P[k + 1], P[k])) + 0.004, 0.04, 0.008], norm(sub(P[k + 1], P[k])), Y); }
    [-0.8, -0.3, 0.3, 0.8].forEach(function (q) { var p = add(add([cc[0], 0, cc[2]], n, rr * Math.cos(q * 1.4) + 0.02), t, rr * Math.sin(q * 1.4) * 0.95); m.box([p[0], (a + y1) / 2, p[2]], [0.035, y1 - a, 0.008], norm(add(mul(t, Math.cos(q * 1.4)), n, -Math.sin(q * 1.4))), Y); });
  }
  // ── the items ──
  function wellhead() {
    var x = -15, E = 'wellhead', r4 = R('wh_esd');
    function fl(y, r) { m.part({ eq: E, role: 'flange' }).cyl([x, y - 0.035, 0], [x, y + 0.035, 0], r || 0.2, 20); }
    m.part({ eq: E, role: 'valveBody', valve: 'tree' }).tube([x, 0, 0], [x, 0.3, 0], 0.17, 18); m.box([x, 1.2, 0], [0.32, 0.32, 0.32]); m.tube([x, 1.36, 0], [x, 1.42, 0], 0.11, 14); m.tube([x, 1.76, 0], [x, 1.8, 0], 0.11, 14); m.lathe([x, 1.86, 0], Y, [[0, 0], [0.13, 0], [0.13, 0.16], [0.09, 0.24], [0, 0.24]], 18); m.rod([x, 2.1, 0], [x, 2.24, 0], 0.028, 8); m.tube([x + 0.16, 1.2, 0], [x + 0.4, 1.2, 0], 0.1, 14); m.tube([x - 0.36, 1.2, 0], [x - 0.16, 1.2, 0], 0.1, 14);
    m.part({ eq: E, role: 'flange' }).cyl([x, -0.02, 0], [x, 0.05, 0], 0.31, 24); fl(0.30); fl(0.69, 0.19); fl(1.03, 0.19); fl(1.40, 0.18); fl(1.77, 0.17); fl(1.845, 0.17);
    [['lmv', 0.52], ['umv', 0.86], ['swab', 1.58]].forEach(function (q) { var c = [x, q[1], 0], d = { eq: E, role: 'valveBody', valve: q[0] }; m.part(d).box(c, [0.3, 0.29, 0.3]); m.part({ eq: E, role: 'bonnet', valve: q[0] }).cyl(add(c, Z, 0.15), add(c, Z, 0.19), 0.125, 16); m.tube(add(c, Z, 0.19), add(c, Z, 0.34), 0.07, 12); m.rod(add(c, Z, 0.34), add(c, Z, 0.46), 0.022); m.cyl(add(c, NZ, 0.15), add(c, NZ, 0.2), 0.11, 14); m.part({ eq: E, role: 'handwheel', valve: q[0] }); wheel(add(c, Z, 0.4), Z, 0.16); });
    [['wing', -14.42, 1], ['killwing', -15.52, -1]].forEach(function (q) { var c = [q[1], 1.2, 0], s = q[2]; m.part({ eq: E, role: 'valveBody', valve: q[0] }).box(c, [0.28, 0.29, 0.27]); m.tube(add(c, X, s * 0.14), add(c, X, s * 0.26), r4 * 1.2, 14); m.part({ eq: E, role: 'bonnet', valve: q[0] }).cyl(add(c, Y, 0.145), add(c, Y, 0.185), 0.12, 16); m.tube(add(c, Y, 0.185), add(c, Y, 0.32), 0.065, 12); m.rod(add(c, Y, 0.32), add(c, Y, 0.45), 0.02); m.part({ eq: E, role: 'handwheel', valve: q[0] }); wheel(add(c, Y, 0.38), Y, 0.15); m.part({ eq: E, role: 'flange' }).cyl(add(c, X, -s * 0.18), add(c, X, -s * 0.145), 0.17, 18); flange(add(c, X, s * 0.28), X, r4, { eq: E, role: 'flange' }); });
    m.part({ eq: E, role: 'flange' }).cyl([-15.845, 1.2, 0], [-15.8, 1.2, 0], r4 * 1.75, 18);
    m.part({ eq: E, role: 'concrete' }).lathe([x, 0, 0], Y, [[0.75, 0.1], [0.75, 0]], 32); m.lathe([x, 0, 0], Y, [[0.9, 0], [0.9, 0.1], [0.75, 0.1], [0.75, 0.099]], 32);
  }
  function choke() {
    var E = 'choke', g = Math.SQRT1_2, r4 = R('esd_choke'), r6 = R('choke_heater'); skid(E, -8.65, -5.45, -1.38, 1.38, 0.2, true);
    [[[-7.8, 1.2, 0.75], [-g, 0, g], r4], [[-6.3, 1.2, -0.75], [g, 0, -g], r6]].forEach(function (q) {
      var c = q[0], o = q[1], rr = q[2], k, p = add(c, o, 0.30), s2 = norm(cross(o, Y)); m.part({ eq: E, role: 'valveBody', name: 'studded tee' }).box(c, [0.34, 0.34, 0.34]); m.tube(add(c, o, 0.12), add(c, o, 0.21), rr * 1.25, 16); (o[0] < 0 ? [X, NZ] : [NX, Z]).forEach(function (s) { flange(add(c, s, 0.17), s, r4, { eq: E, role: 'flange' }, 1); });
      m.part({ eq: E, role: 'flange', name: 'hammer union' }).cyl(add(p, o, -0.09), add(p, o, -0.03), rr * 1.3, 16); m.cyl(add(p, o, -0.03), add(p, o, 0.06), rr * 1.6, 16); m.cyl(add(p, o, 0.06), add(p, o, 0.11), rr * 1.25, 16); for (k = 0; k < 3; k++) { var a = PI / 2 + k * 2 * PI / 3, e = add(mul(Y, Math.sin(a)), s2, Math.cos(a)); m.box(add(add(p, o, 0.015), e, rr * 1.6 + 0.035), [0.09, 0.05, 0.06], e, o); }
    });
    m.part({ eq: E, role: 'support' }); [[-7.8, 0.75], [-6.3, -0.75], [-6.3, 0.75], [-7.8, -0.75]].forEach(function (q) { m.box([q[0], 0.225, q[1]], [0.3, 0.02, 0.3]); m.beam([q[0], 0.235, q[1]], [q[0], 1.0, q[1]], 0.12, 0.12, Z); m.box([q[0], 1.015, q[1]], [0.26, 0.03, 0.26]); });
    // ESD station
    var px = -12.6, pz = 1.5; E = 'esd'; m.part({ eq: E, role: 'support' }).box([px, 0.012, pz], [0.4, 0.024, 0.3]); m.box([px - 0.17, 0.45, pz], [0.05, 0.86, 0.05]); m.box([px + 0.17, 0.45, pz], [0.05, 0.86, 0.05]); m.part({ eq: E, role: 'panel' }).box([px, 1.13, pz], [0.5, 0.6, 0.2]); m.box([px, 1.45, pz + 0.03], [0.56, 0.03, 0.28]);
    m.part({ eq: E, role: 'button', button: 1 }).cyl([px, 1.02, pz + 0.1], [px, 1.02, pz + 0.125], 0.06, 14); m.cyl([px, 1.02, pz + 0.125], [px, 1.02, pz + 0.16], 0.048, 14);
  }
  function heater() {
    var E = 'heater', y = 2, Ro = 0.8, L = 3.4, x0 = -3.1, k; skid(E, -3.35, 0.95, -0.95, 0.95, 0.22, true);
    var cu = typeof cut === 'function' && cutAt(cut, E) && view.items.heater.draw === 'in';
    if (cu) bath(E, x0, y, Ro, L); else m.part({ eq: E, role: 'shell' }).lathe([x0, y, 0], X, [[0, -0.03], [Ro + 0.05, -0.03], [Ro + 0.05, 0.05], [Ro, 0.05], [Ro, L - 0.05], [Ro + 0.05, L - 0.05], [Ro + 0.05, L + 0.03], [0, L + 0.03]], 48, { ref: Y });
    m.part({ eq: E, role: 'support' }); [-2.5, -0.3].forEach(function (x) { saddle(x, y, Ro, 0.72, 0.22, cu); });
    m.part({ eq: E, role: 'actuator', name: 'burner' }).cyl([0.33, 1.7, -0.3], [0.38, 1.7, -0.3], 0.27, 20); m.tube([0.38, 1.7, -0.3], [0.62, 1.7, -0.3], 0.21, 18); m.cyl([0.62, 1.7, -0.3], [0.86, 1.7, -0.3], 0.26, 20); m.cyl([0.86, 1.7, -0.3], [0.89, 1.7, -0.3], 0.12, 14);
    m.part({ eq: E, role: 'fuel' }).sweep([[0.5, 1.5, -0.3], [0.5, 0.42, -0.3], [0.88, 0.42, -0.3]], 0.02, 8, 4); m.box([0.5, 0.95, -0.3], [0.1, 0.14, 0.12]);
    m.part({ eq: E, role: 'stack' }).cyl([0.33, 1.7, 0.3], [0.37, 1.7, 0.3], 0.25, 18); m.sweep([[0.35, 1.7, 0.3], [0.62, 1.7, 0.3], [0.62, 5.55, 0.3]], 0.15, 20, 1.6, false); m.cyl([0.62, 3.6, 0.3], [0.62, 3.64, 0.3], 0.21, 20); m.cyl([0.62, 3.645, 0.3], [0.62, 3.685, 0.3], 0.21, 20); m.lathe([0.62, 5.68, 0.3], Y, [[0, 0], [0.27, 0], [0, 0.19]], 20);
    for (k = 0; k < 3; k++) { var a = k * 2 * PI / 3; m.rod([0.62 + Math.cos(a) * 0.14, 5.5, 0.3 + Math.sin(a) * 0.14], [0.62 + Math.cos(a) * 0.14, 5.7, 0.3 + Math.sin(a) * 0.14], 0.009, 4); }
  }
  // H-101 cut open: the front half of the shell is gone, both end plates stay. The coil and the fire tube run through the water bath; how full it is the engine does not say, so no number belongs to it
  function bath(E, x0, y, Ro, L) {
    var Ri = Ro - 0.04, o = [x0, y, 0], half = { ref: Y, phi0: PI, phiLen: PI, open: true }, xa = x0 + 0.05, xb = x0 + L - 0.05, top = y + 0.46, a = Math.sqrt(Ri * Ri - 0.46 * 0.46);
    m.part({ eq: E, role: 'shell' }).lathe(o, X, [[Ro, 0.05], [Ro, L - 0.05]], 26, half); m.part({ eq: E, role: 'head' }); [[-0.03, 0.05], [L - 0.05, L + 0.03]].forEach(function (q) { m.lathe(o, X, [[0, q[0]], [Ro + 0.05, q[0]], [Ro + 0.05, q[1]], [0, q[1]]], 40, { ref: Y }); });
    m.part({ eq: E, role: 'inside' }).lathe(o, X, [[Ri, L - 0.05], [Ri, 0.05]], 26, { ref: Y, phi0: PI, phiLen: PI, mute: true }); if (glassAt(cut, E)) m.part({ eq: E, role: 'front', alpha: 0.2 }).lathe(o, X, [[Ro, 0.05], [Ro, L - 0.05]], 26, { ref: Y, phiLen: PI, open: true });
    m.part({ eq: E, role: 'rim' }); [1, -1].forEach(function (s) { rim([[xa, y + s * Ro, 0], [xb, y + s * Ro, 0]], [[xa, y + s * Ri, 0], [xb, y + s * Ri, 0]]); });
    m.part({ eq: E, role: 'coil', name: 'coil' }).sweep([[xa, 2.3, 0.5], [-2.82, 2.3, 0.5], [-2.82, 2.3, -0.16], [0.02, 2.3, -0.16], [0.02, 2.08, -0.16], [-2.7, 2.08, -0.16], [-2.7, 2.08, -0.5], [0.02, 2.08, -0.5], [0.02, 2.3, -0.5], [xb, 2.3, -0.5]], 0.062, 12, 1.7, false);
    m.part({ eq: E, role: 'fireTube', name: 'fire tube' }).sweep([[xb, 1.7, -0.3], [-2.55, 1.7, -0.3], [-2.55, 1.7, 0.3], [xb, 1.7, 0.3]], 0.15, 16, 1.9, false);
    m.part({ eq: E, role: 'bath', name: 'water bath', alpha: 0.42 }).poly([[xa, y - Ri, 0.002], [xb, y - Ri, 0.002], [xb, top, 0.002], [xa, top, 0.002]], Z); m.part({ eq: E, role: 'bathTop', name: 'water bath', alpha: 0.5 }).poly([[xa, top, 0], [xb, top, 0], [xb, top, -a], [xa, top, -a]], Y);
  }
  function separator() {
    var E = 'separator', Ro = 0.85, h = 0.425, L = 6; skid(E, 2.3, 9.3, -0.95, 2.15, 0.22, false);
    var cu = open(E), H1 = cu ? { ref: Y, phi0: PI, phiLen: PI, open: true } : { ref: Y, open: true }, H2 = cu ? { ref: Y, phi0: PI, phiLen: PI } : { ref: Y }, o = [2.6, 2, 0], sg = cu ? 28 : 52;
    m.part({ eq: E, role: 'shell' }).lathe(o, X, [[Ro, 0], [Ro, L]], sg, H1); m.part({ eq: E, role: 'head' }).lathe(o, X, arc(Ro, h, -h, -1), sg, H2); m.lathe(o, X, arc(Ro, h, L, 1), sg, H2);
    if (cu) {
      var Ri = Ro - 0.035, hi = h - 0.035, line = arc(Ro, h, -h, -1).concat(arc(Ro, h, L, 1)), into = arc(Ri, hi, -hi, -1).concat(arc(Ri, hi, L, 1)); m.part({ eq: E, role: 'inside' }).lathe(o, X, [[Ri, L], [Ri, 0]], 28, { ref: Y, phi0: PI, phiLen: PI, mute: true }); m.lathe(o, X, arc(Ri, hi, L, 1).reverse(), 28, { ref: Y, phi0: PI, phiLen: PI, mute: true }); m.lathe(o, X, arc(Ri, hi, -hi, -1).reverse(), 28, { ref: Y, phi0: PI, phiLen: PI, mute: true });
      m.part({ eq: E, role: 'rim' }); [1, -1].forEach(function (s) { rim(line.map(function (q) { return [2.6 + q[1], 2 + s * q[0], 0]; }), into.map(function (q) { return [2.6 + q[1], 2 + s * q[0], 0]; })); });
      m.part({ eq: E, role: 'plate', name: 'inlet deflector' }).box([2.72, 2.3, -0.13], [0.03, 0.36, 0.26]); m.part({ eq: E, role: 'plate', name: 'mist extractor' }).box([8.1, 2.6, -0.24], [0.62, 0.1, 0.46]);
      if (glassAt(cut, E)) { m.part({ eq: E, role: 'front', alpha: 0.2 }).lathe(o, X, [[Ro, 0], [Ro, L]], 28, { ref: Y, phiLen: PI, open: true }); m.lathe(o, X, arc(Ro, h, -h, -1), 28, { ref: Y, phiLen: PI }); m.lathe(o, X, arc(Ro, h, L, 1), 28, { ref: Y, phiLen: PI }); }
    }
    m.part({ eq: E, role: 'support' }); [3.6, 7.6].forEach(function (x) { saddle(x, 2, Ro, 0.78, 0.22, cu); });
    m.part({ eq: E, role: 'nozzle' }).tube([8.9, 2, 0], [9.16, 2, 0], 0.27, 24); m.part({ eq: E, role: 'flange' }).cyl([9.16, 2, 0], [9.21, 2, 0], 0.36, 28); m.cyl([9.218, 2, 0], [9.268, 2, 0], 0.36, 28); m.part({ eq: E, role: 'support' }).sweep([[9.19, 1.9, 0.43], [9.19, 2.55, 0.43], [9.24, 2.55, 0], [9.24, 2.36, 0]], 0.016, 6, 4); [3.3, 7.0].forEach(function (x) { m.box([x, 2.9, 0], [0.16, 0.14, 0.025]); });
  }
  function surge(E, cx) {
    var cz = 4, Ro = 1.2, y0 = 1.5, L = 3.6, H = 0.6, o = [cx, y0, cz], k, la = PI / 2 - 0.62; skid(E, cx - 1.25, cx + 1.25, 2.85, 5.15, 0.2, false);
    var cu = open(E), sg = cu ? 30 : 56, q1 = cu ? { ref: X, phiLen: PI, open: true } : { ref: X, open: true }, q2 = cu ? { ref: X, phiLen: PI } : { ref: X };
    m.part({ eq: E, role: 'shell' }).lathe(o, Y, [[Ro, 0], [Ro, L]], sg, q1); m.part({ eq: E, role: 'head' }).lathe(o, Y, arc(Ro, H, -H, -1), sg, q2); m.lathe(o, Y, arc(Ro, H, L, 1), sg, q2);
    if (cu) {
      var Ri = Ro - 0.035, hi = H - 0.035, line = arc(Ro, H, -H, -1).concat(arc(Ro, H, L, 1)), into = arc(Ri, hi, -hi, -1).concat(arc(Ri, hi, L, 1)), q3 = { ref: X, phiLen: PI, mute: true }; m.part({ eq: E, role: 'inside' }).lathe(o, Y, [[Ri, L], [Ri, 0]], 30, q3); m.lathe(o, Y, arc(Ri, hi, L, 1).reverse(), 30, q3); m.lathe(o, Y, arc(Ri, hi, -hi, -1).reverse(), 30, q3);
      m.part({ eq: E, role: 'rim' }); [1, -1].forEach(function (s) { rim(line.map(function (q) { return [cx + s * q[0], y0 + q[1], cz]; }), into.map(function (q) { return [cx + s * q[0], y0 + q[1], cz]; })); });
      // the plate between side A and side B; it ends below the top, so both sides have the same gas pressure
      var P = [[cx, 4.95, cz], [cx, 4.95, cz - Ri], [cx, y0, cz - Ri]]; for (k = 1; k <= 6; k++) { var g = PI / 2 * k / 6; P.push([cx, y0 - hi * Math.sin(g), cz - Ri * Math.cos(g)]); } [NX, X].forEach(function (n) { m.part({ eq: E, role: 'plate', name: 'plate between A and B' }).poly(P.map(function (q) { return add(q, n, 0.016); }), n, false); }); m.box([cx, (4.95 + 0.935) / 2, cz], [0.036, 4.95 - 0.935, 0.02]);
      if (glassAt(cut, E)) { var q4 = { ref: X, phi0: PI, phiLen: PI }; m.part({ eq: E, role: 'front', alpha: 0.2 }).lathe(o, Y, [[Ro, 0], [Ro, L]], 30, { ref: X, phi0: PI, phiLen: PI, open: true }); m.lathe(o, Y, arc(Ro, H, -H, -1), 30, q4); m.lathe(o, Y, arc(Ro, H, L, 1), 30, q4); }
    }
    m.part({ eq: E, role: 'support' }); function p(g, y) { return [cx + Math.cos(g) * 1.13, y, cz + Math.sin(g) * 1.13]; }
    for (k = 0; k < 4; k++) { var e = PI / 4 + k * PI / 2; m.beam(p(e, 0.21), p(e, cu && Math.sin(e) > 0 ? 1.0 : 2.0), 0.13, 0.13, [Math.cos(e), 0, Math.sin(e)]); m.box(p(e, 0.215), [0.26, 0.022, 0.26]); if (k) { m.rod(p(e, 0.35), p(e + PI / 2, 1.1), 0.014, 5); m.rod(p(e, 1.1), p(e + PI / 2, 0.35), 0.014, 5); } }
    if (cu) return; ladder(E, cx + Math.cos(la) * 1.42, cz + Math.sin(la) * 1.42, la, 0.2, 5.75, [cx + Math.cos(la) * 1.2, cz + Math.sin(la) * 1.2]);
    var mw = function (d) { return [cx - 0.36 * d, 2.35, cz + 0.933 * d]; }; m.part({ eq: E, role: 'nozzle' }).tube(mw(1.12), mw(1.34), 0.25, 22); m.part({ eq: E, role: 'flange' }).cyl(mw(1.34), mw(1.38), 0.33, 24); m.cyl(mw(1.386), mw(1.426), 0.33, 24);
  }
  function gauge() {
    var E = 'gauge', x0 = 13.9, x1 = 18.9, y1 = 2.85, z0 = 2.7, z1 = 5.3, xm = 16.4, k, x, j; m.part({ eq: E, role: 'skid' }); [2.75, 5.25].forEach(function (z) { m.beam([13.8, 0.12, z], [19.0, 0.12, z], 0.24, 0.14); }); for (x = 13.87; x < 19; x += 1.0133) m.beam([x, 0.12, 2.7], [x, 0.12, 5.3], 0.2, 0.1);
    var cu = open(E); if (!cu) m.part({ eq: E, role: 'wall' }).box([xm, 1.55, 4], [5, 2.6, 2.6]); else {
      m.part({ eq: E, role: 'wall' }); [[[x0, 1.55, 4], NX], [[x1, 1.55, 4], X], [[xm, 1.55, z0], NZ]].forEach(function (g) { side(g[0], g[1], 0); }); m.part({ eq: E, role: 'inside' }); [[[x0 + 0.03, 1.55, 4], X], [[x1 - 0.03, 1.55, 4], NX], [[xm, 1.55, z0 + 0.03], Z]].forEach(function (g) { side(g[0], g[1], 0.03); }); m.part({ eq: E, role: 'platform' }).poly([[x0, 0.26, z0], [x1, 0.26, z0], [x1, 0.26, z1], [x0, 0.26, z1]], Y, false);
      m.part({ eq: E, role: 'plate', name: 'wall between A and B' }).box([xm, 1.5, 4], [0.05, 2.5, 2.56]); if (glassAt(cut, E)) { m.part({ eq: E, role: 'front', alpha: 0.2 }); side([xm, 1.55, z1], Z, 0); }
    }
    function side(c, n, t) { var a = Math.abs(n[0]) > 0.5 ? Z : X, w = (a === Z ? 1.3 : 2.5) - t, h = 1.3; m.poly([add(add(c, a, -w), Y, -h), add(add(c, a, w), Y, -h), add(add(c, a, w), Y, h), add(add(c, a, -w), Y, h)], n, !t); }
    m.part({ eq: E, role: 'roof' }).box([xm, y1 - 0.004, 4], [5.0, 0.012, 2.6]);
    m.part({ eq: E, role: 'support' }); [0.29, 2.82].forEach(function (y) { m.box([xm, y, z1 + 0.035], [5.12, 0.07, 0.07]); m.box([xm, y, z0 - 0.035], [5.12, 0.07, 0.07]); m.box([x0 - 0.035, y, 4], [0.07, 0.07, 2.6]); m.box([x1 + 0.035, y, 4], [0.07, 0.07, 2.6]); });
    for (k = 0; k <= 10; k++) { x = x0 + 0.03 + k * 0.494; if (!cu || k % 5 === 0) m.box([x, 1.55, z1 + 0.035], [0.05, 2.46, 0.07]); m.box([x, 1.55, z0 - 0.035], [0.05, 2.46, 0.07]); } for (k = 1; k < 5; k++) [x0 - 0.035, x1 + 0.035].forEach(function (x) { m.box([x, 1.55, z0 + k * 0.52], [0.07, 2.46, 0.05]); });
    BOARDS.forEach(function (q) { m.part({ eq: E, role: 'board', inst: q[1] }).box([q[0], 1.55, z1 + 0.085], [0.2, 2.4, 0.03]); m.part({ eq: E, role: 'marks', inst: q[1] }); for (j = 0; j <= 20; j++) { var w = j % 5 ? 0.075 : 0.13, y = 0.35 + 2.45 * j / 20, xa = q[0] + 0.095; m.poly([[xa - w, y - 0.006, z1 + 0.103], [xa, y - 0.006, z1 + 0.103], [xa, y + 0.006, z1 + 0.103], [xa - w, y + 0.006, z1 + 0.103]], Z, false); } });
    m.part({ eq: E, role: 'platform' }).box([xm, 2.86, 2.28], [5.2, 0.03, 0.7]); m.part({ eq: E, role: 'support' }).beam([13.8, 2.8, 1.98], [19.0, 2.8, 1.98], 0.1, 0.06); [14.0, 15.6, 17.2, 18.8].forEach(function (x) { m.beam([x, 2.8, 1.98], [x, 2.8, 2.63], 0.08, 0.05); m.beam([x, 2.78, 2.0], [x, 2.2, 2.63], 0.06, 0.05); });
    m.part({ eq: E, role: 'handrail' }); [[[18.98, 1.97], [13.82, 1.97]], [[13.82, 1.97], [13.82, 2.62]]].forEach(function (q) { var a = q[0], b = q[1], L = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)), n = Math.max(1, Math.round(L / 1.3)), y = 2.875; [1.05, 0.55].forEach(function (h) { m.rod([a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.019, 6); }); m.box([(a[0] + b[0]) / 2, y + 0.06, (a[1] + b[1]) / 2], [L, 0.1, 0.008], norm([b[0] - a[0], 0, b[1] - a[1]]), Y); for (j = 0; j <= n; j++) { var x = a[0] + (b[0] - a[0]) * j / n, z = a[1] + (b[1] - a[1]) * j / n; m.rod([x, y - 0.06, z], [x, y + 1.05, z], 0.019, 6); } });
    ladder(E, 19.17, 2.3, 0, 0, 3.85, null); [2.09, 2.51].forEach(function (z) { [1.4, 2.8].forEach(function (y) { m.box([19.09, y, z], [0.16, 0.05, 0.012]); }); });
    m.part({ eq: E, role: 'nozzle' }); [14.7, 17.1].forEach(function (x) { m.tube([x, y1, 3.05], [x, y1 + 0.14, 3.05], 0.13, 16); m.cyl([x, y1 + 0.14, 3.05], [x, y1 + 0.19, 3.05], 0.16, 16); m.box([x, y1 + 0.2, 2.88], [0.08, 0.04, 0.1]); }); [15.95, 18.4].forEach(function (x) { m.sweep([[x, y1 - 0.02, 4.7], [x, y1 + 0.55, 4.7], [x + 0.26, y1 + 0.55, 4.7], [x + 0.26, y1 + 0.33, 4.7]], pipeR(2), 12, 2.6); });
  }
  function pump() {
    var E = 'pump', x = 20.3, y = 0.45, r = R(3), k; skid(E, 19.75, 20.95, 4.95, 6.85, 0.16, true);
    m.part({ eq: E, role: 'valveBody', valve: 'p201' }).lathe([x, y, 6.2], Z, [[0, 0], [0.2, 0], [0.23, 0.03], [0.23, 0.17], [0.2, 0.2], [0.1, 0.22], [0, 0.22]], 26); m.tube([x, y, 6.02], [x, y, 6.2], 0.09, 14); m.box([x, 0.24, 6.28], [0.2, 0.16, 0.18]); m.box([x, 0.3, 6.06], [0.16, 0.26, 0.05]); m.tube([x, y + 0.1, 6.3], [x, y + 0.36, 6.3], r * 1.15, 14); m.tube([x - 0.36, y, 6.3], [x, y, 6.3], r * 1.15, 14);
    m.part({ eq: E, role: 'instrument' }).tube([x, y, 5.78], [x, y, 6.0], 0.12, 14); m.box([x, 0.3, 5.89], [0.24, 0.24, 0.18]);
    m.part({ eq: E, role: 'actuator', valve: 'p201', name: 'motor' }).lathe([x, y, 5.05], Z, [[0, 0], [0.17, 0], [0.19, 0.03], [0.19, 0.14], [0.175, 0.14], [0.175, 0.6], [0.19, 0.6], [0.19, 0.7], [0, 0.7]], 24); for (k = 0; k < 14; k++) { var a = k * PI / 7; if (Math.abs(Math.sin(a) + 1) < 0.35) continue; m.box([x + Math.cos(a) * 0.185, y + Math.sin(a) * 0.185, 5.42], [0.03, 0.007, 0.44], [Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0]); } m.box([x, 0.225, 5.4], [0.3, 0.12, 0.44]); m.box([x + 0.2, y + 0.09, 5.45], [0.1, 0.14, 0.16]);
    if (view.lines.pump_export) m.part({ eq: E, role: 'flange' }).cyl([22.3, 0.35, 6.3], [22.42, 0.35, 6.3], r * 1.5, 14), flange([22.27, 0.35, 6.3], X, r, { eq: E, role: 'flange' });
  }
  function flare() {
    var E = 'flare', x = 19.5, z = -4.5, k; m.part({ eq: E, role: 'concrete' }).box([x, 0.15, z], [1.5, 0.3, 1.5]); m.part({ eq: E, role: 'anchor' }); GUY.forEach(function (p) { m.box([p[0], 0.12, p[2]], [0.6, 0.24, 0.6]); });
    m.part({ eq: E, role: 'stack' }).cyl([x, 0.3, z], [x, 0.34, z], 0.36, 22); m.tube([x, 0.34, z], [x, 5, z], 0.17, 22); for (k = 0; k < 8; k++) { var a = (k + 0.5) * PI / 4; m.box([x + Math.cos(a) * 0.235, 0.43, z + Math.sin(a) * 0.235], [0.13, 0.18, 0.014], [Math.cos(a), 0, Math.sin(a)], Y); }
    for (k = 0; k < 4; k++) m.part({ eq: E, role: k % 2 ? 'stack' : 'band' }).lathe([x, 5 + 0.5 * k, z], Y, [[0.17, 0], [0.17, 0.5]], 22, { open: true });
    m.part({ eq: E, role: 'flange' }).cyl([x, 4.98, z], [x, 5.02, z], 0.27, 20); m.cyl([x, 7.0, z], [x, 7.04, z], 0.27, 20); m.cyl([x, 7.045, z], [x, 7.085, z], 0.27, 20);
    m.part({ eq: E, role: 'stack' }).lathe([x, 7.085, z], Y, [[0.17, 0], [0.17, 0.42], [0.2, 0.5], [0.25, 0.5], [0.25, 0.8], [0.235, 0.8], [0.235, 0.6], [0, 0.6]], 22);
    m.part({ eq: E, role: 'fuel' }).sweep([[x + 0.5, 0.35, z + 0.3], [x + 0.32, 0.35, z + 0.12], [x + 0.32, 7.95, z + 0.12], [x + 0.2, 8.02, z + 0.08]], 0.014, 6, 3); [1.5, 3.5, 5.6, 7.3].forEach(function (y) { m.box([x + 0.24, y, z + 0.09], [0.18, 0.03, 0.012], norm([0.32, 0, 0.12])); });
    if (has('lp_flare') && view.lines.lp_flare.to !== 'vent') { m.part({ eq: E, role: 'stack' }).lathe([19.05, 7.35, -4.05], Y, [[0.065, 0], [0.1, 0.03], [0.1, 0.3], [0.13, 0.3], [0.13, 0.5], [0.12, 0.5], [0.12, 0.35], [0, 0.35]], 16); flange([19.05, 7.33, -4.05], Y, R(3), { eq: E, role: 'flange', line: 'lp_flare' }); m.part({ eq: E, role: 'fuel' }).sweep([[19.18, 5.6, -3.6], [19.22, 7.0, -4.05], [19.22, 7.9, -4.05]], 0.012, 6, 3); }
    if (has('lp_flare')) { m.part({ role: 'pipe', line: 'lp_flare', name: 'drain boot' }).tube([19.05, 0.08, -3.5], [19.05, 0.35, -3.5], R(3) * 1.1, 14); m.cyl([19.05, 0, -3.5], [19.05, 0.08, -3.5], 0.11, 14); }
    m.part({ eq: E, role: 'guy' }); GUY.forEach(function (p) { m.edge([x + (p[0] - x) * 0.04, 6.4, z + (p[2] - z) * 0.04], p, Y, Y, 2); }); m.part({ eq: E, role: 'cable' }).torus([x, 6.4, z], Y, 0.18, 0.02, 14, 4);
    m.part({ eq: E, role: 'panel' }).box([18.2, 0.35, -3.35], [0.05, 0.7, 0.05]); m.box([18.2, 1.0, -3.35], [0.42, 0.62, 0.22]); m.box([18.2, 1.33, -3.33], [0.48, 0.03, 0.3]); m.box([18.2, 0.012, -3.35], [0.3, 0.024, 0.3]);
  }
  // a plain net on the ground, without a measure
  function ground() { var k, e = D ? 30 : 25; m.part({ role: 'grid' }); for (k = -15; k <= e; k += 5) m.edge([k, -0.02, -5], [k, -0.02, 10], Y, Y, 2); for (k = -5; k <= 10; k += 5) m.edge([-15, -0.02, k], [e, -0.02, k], Y, Y, 2); }
  // DS-101: the cyclone on top, the accumulator for the sand below it, four legs, and the skip the sand is dumped into
  function desander() {
    var E = 'desander', x = -9.25, z = -1.9, o = [x, 0, z], k; skid(E, -9.85, -8.72, -2.5, -1.3, 0.16, true);
    m.part({ eq: E, role: 'shell' }).lathe(o, Y, [[0.13, 1.74], [0.25, 2.1], [0.25, 2.78]], 26, { ref: X, open: true }); m.part({ eq: E, role: 'flange' }).cyl([x, 2.78, z], [x, 2.84, z], 0.35, 24); m.cyl([x, 2.846, z], [x, 2.906, z], 0.35, 24); m.cyl([x, 1.62, z], [x, 1.675, z], 0.21, 20); m.cyl([x, 1.68, z], [x, 1.735, z], 0.21, 20);
    m.part({ eq: E, role: 'shell' }).lathe(o, Y, arc(0.3, 0.15, 0.80 - 0.15, -1).concat([[0.3, 1.42]], arc(0.3, 0.15, 1.42, 1).slice(1, -2), [[0.13, 1.56], [0.13, 1.62]]), 28, { ref: X });
    m.part({ eq: E, role: 'support' }); for (k = 0; k < 4; k++) { var a = PI / 4 + k * PI / 2, c = Math.cos(a), s = Math.sin(a); m.beam([x + c * 0.36, 0.17, z + s * 0.36], [x + c * 0.36, 1.2, z + s * 0.36], 0.08, 0.08, [c, 0, s]); m.box([x + c * 0.36, 0.175, z + s * 0.36], [0.16, 0.018, 0.16]); }
    var kx = -7.42, kz = -2.55, w = 1.25, d = 0.8, h = 0.72, t = 0.04; m.part({ eq: E, role: 'skid', name: 'sand skip' }).box([kx, 0.03, kz], [w, 0.06, d]); m.box([kx, h / 2, kz - d / 2 + t / 2], [w, h, t]); m.box([kx, h / 2, kz + d / 2 - t / 2], [w, h, t]); m.box([kx - w / 2 + t / 2, h / 2, kz], [t, h, d]); m.box([kx + w / 2 - t / 2, h / 2, kz], [t, h, d]);
    [kz - d / 2 + t / 2, kz + d / 2 - t / 2].forEach(function (q) { m.box([kx, h, q], [w + 0.05, 0.05, 0.08]); }); [kx - w / 2 + t / 2, kx + w / 2 - t / 2].forEach(function (q) { m.box([q, h, kz], [0.08, 0.05, d + 0.04]); }); [-0.36, 0, 0.36].forEach(function (q) { m.box([kx + q, h / 2, kz + d / 2 + 0.012], [0.05, h - 0.08, 0.025]); });
  }
  function there(id, f, dx) { return function () { if (view.items[id].draw === 'absent') return; m.dx = dx || 0; try { f(); } finally { m.dx = 0; } }; }
  return { mesh: m, steps: [ground, there('wellhead', wellhead), there('choke', choke), there('heater', heater), there('separator', separator), there('surge', function () { surge('surge', 10.2); }), there('surge2', function () { surge('surge2', 10.2 + SIDE); }), there('desander', desander), there('gauge', gauge, D), there('pump', pump, D), there('flare', flare, D), pipes, valves, instruments, supports] };
}
function build(view, fine, cut) { var s = shapes(view, fine, cut); s.steps.forEach(function (f) { f(); }); return s.mesh.end(); }

// What moves: valve stems, needles, liquid in the gauge glasses, pointers of T-301, flames. Written again when live.sig changes.
function dialTop(v, old) { if (old && v <= old * 0.98) return old; var a = [30, 60, 100, 200, 300, 600, 1000, 1500, 2000, 3000, 5000, 10000, 15000, 20000, 30000]; for (var i = 0; i < a.length; i++) if (v * 1.2 <= a[i]) return a[i]; return v * 1.2; }
function px1(v, h, s) { var q = Math.max(10, Math.round(h * s)); return Math.round(v * q) / q; }                    // a level in steps of one pixel: what cannot be seen is not drawn again
function liveParts(view, scale, tops, cut) {
  var o = [], s = scale || 60, V = view.valves; tops = tops || {};
  var T = lay(view); T.valves.forEach(function (q) { var v = V[q[0]]; if (q[1] === 'gate' && v) o.push(['stem', q[0], v.x === null ? 0.5 : v.x]); });
  if (V.sdv101 && V.sdv101.x !== null) o.push(['sdv', 'sdv101', Math.round(V.sdv101.x * 20) / 20]);
  Object.keys(T.dials).forEach(function (k) { var r = view.reads[T.dials[k][3]]; if (view.items[T.dials[k][0]].draw === 'in' && !(cutAt(cut, T.dials[k][0]) && SECT[T.dials[k][0]] && T.dials[k][1][2] > 1.2) && r && r.v !== null) { tops[k] = dialTop(r.v, tops[k]); o.push(['needle', k, Math.round(clamp(r.v / tops[k], 0, 1) * 120) / 120]); } });
  Object.keys(T.glasses).forEach(function (k) { var q = T.glasses[k], l = view.levels[q[1]]; if (view.items[q[0]].draw === 'in' && !(cutAt(cut, q[0]) && SECT[q[0]]) && l && l.liquid !== null) o.push(['glass', k, px1(l.liquid, q[7], s), px1(l.water || 0, q[7], s)]); });
  T.boards.forEach(function (q) { var l = view.levels[q[1]]; if (view.items.gauge.draw === 'in' && l && l.liquid !== null) o.push(['pointer', q[1], px1(l.liquid, 2.45, s)]); });
  if (cut) Object.keys(view.levels).forEach(function (k) { var l = view.levels[k], g = FILL[k]; if (g && !cutAt(cut, g[0])) return; if (g && l.liquid !== null && (l.liquid > 0.002 || l.weir)) o.push(['fill', k, px1(l.liquid, g[2], s), px1(l.water || 0, g[2], s), l.weir === null ? 0 : l.weir]); if (g && view.items[g[0]].draw === 'in') l.marks.forEach(function (q) { if (q.does === 'trip') o.push(['limit', k, Math.round(q.at * 1000) / 1000]); }); });
  if (view.items.flare.draw === 'in') { if (view.flames.hpTip !== 'none') o.push(['flame', 'hp', view.flames.hpTip === 'pilot' ? 0 : Math.round(view.flames.hp * 25) / 25]); if (view.lines.lp_flare && view.flames.lpTip !== 'none') o.push(['flame', 'lp', view.flames.lpTip === 'pilot' ? 0 : Math.round(view.flames.lp * 25) / 25]); }
  return o;
}
// What a side holds, in the section: item, height of 0 %, height of the whole vessel
var FILL = { v101: ['separator', 1.165, 1.67], bucket: ['separator', 1.165, 1.67], t201a: ['surge', 0.915, 4.77], t201b: ['surge', 0.915, 4.77], t202a: ['surge2', 0.915, 4.77], t202b: ['surge2', 0.915, 4.77], t301a: ['gauge', 0.35, 2.45], t301b: ['gauge', 0.35, 2.45] }, WEIR = 7.15;
// one layer between two heights: the cut face and, for the upper one, its surface. half(y) gives how far the wall is from the axis there
function layer(m, id, y0, y1, role, top, T) {
  if (y1 - y0 < 0.004) return; var g = FILL[id], n = 10, F = [], S = [], k, y, a; m.part({ eq: g[0], role: role, inst: id });
  if (g[0] === 'gauge') { var xa = 13.93 + T.D, xb = 16.37 + T.D; if (id === 't301b') { xa = 16.43 + T.D; xb = 18.87 + T.D; } F = [[xa, y0, 5.27], [xb, y0, 5.27], [xb, y1, 5.27], [xa, y1, 5.27]]; S = [[xa, y1, 5.27], [xb, y1, 5.27], [xb, y1, 2.73], [xa, y1, 2.73]]; }
  else if (g[0] === 'separator') {
    var R0 = 0.812, h = 0.388, left = id === 'v101', end = function (y, z) { return h * Math.sqrt(Math.max(0, 1 - ((y - 2) * (y - 2) + z * z) / (R0 * R0))); }, wall = left ? WEIR - 0.02 : WEIR + 0.02;
    for (k = 0; k <= n; k++) { y = y0 + (y1 - y0) * k / n; F.push([left ? 2.6 - end(y, 0) : 8.6 + end(y, 0), y, 0.004]); } F.push([wall, y1, 0.004], [wall, y0, 0.004]);
    a = Math.sqrt(Math.max(0, R0 * R0 - (y1 - 2) * (y1 - 2))); for (k = 0; k <= n; k++) S.push([left ? 2.6 - end(y1, a * k / n) : 8.6 + end(y1, a * k / n), y1, -a * k / n]); S.push([wall, y1, -a], [wall, y1, 0]);
  } else {
    var R1 = 1.162, cx = g[0] === 'surge' ? 10.2 : 10.2 + SIDE, s = /a$/.test(id) ? -1 : 1, half = function (y) { return y >= 5.1 ? R1 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 5.1) / 0.56, 2))) : y >= 1.5 ? R1 : R1 * Math.sqrt(Math.max(0, 1 - Math.pow((1.5 - y) / 0.56, 2))); };
    var ys = [y0]; for (k = 1; k <= n; k++) { y = 0.94 + 0.56 * k / n; if (y > y0 && y < y1) ys.push(y); } if (y1 > 5.1) for (k = 1; k < 5; k++) { y = 5.1 + 0.56 * k / 5; if (y > y0 && y < y1) ys.push(y); } ys.push(y1); ys.forEach(function (y) { F.push([cx + s * half(y), y, 4.004]); }); F.push([cx + s * 0.018, y1, 4.004], [cx + s * 0.018, y0, 4.004]);
    a = half(y1); for (k = 0; k <= n; k++) { var q = PI / 2 * k / n; S.push([cx + s * Math.max(0.018, a * Math.cos(q)), y1, 4 - a * Math.sin(q)]); } S.push([cx + s * 0.018, y1, 4]);
  }
  m.poly(F, Z); if (top) m.part({ eq: g[0], role: role + 'Top', inst: id }).poly(S, Y);
}
// length of a flame in metres: a pilot is a small tongue; a tip that burns gas has a flame that is never taken for one
function flameLength(tip, size) { return !size ? 0.17 : tip === 'hp' ? 0.3 + 1.15 * size : 0.42 + 1.15 * size; }
function live(list, first, view, look) {
  var m = new Mesh(first), T = lay(view);
  list.forEach(function (o) {
    var q, c, r, y0, y1; if (o[0].charAt(1) === ':') { if (look && look.draw) look.draw(m, o, view); return; }      // 'x:…' = something that moves of a view
    if (o[0] === 'stem') { q = T.at[o[1]]; r = pipeR(wideOf(view, q[2])); c = q[3]; m.part({ eq: rigView().TABLE.valves[o[1]].item, role: 'stem', valve: o[1] }).cyl(add(c, q[5], r * 5.8), add(c, q[5], r * (6.7 + 1.5 * o[2])), r * 0.19, 6); }
    else if (o[0] === 'sdv') m.part({ eq: 'esd', role: 'stem', valve: 'sdv101' }).cyl([-11.6, 2.4, 0], [-11.6, 2.44 + 0.12 * o[2], 0], 0.022, 8);
    else if (o[0] === 'needle') { c = T.dials[o[1]][1]; var a = (225 - 270 * o[2]) * PI / 180, d = [Math.cos(a), Math.sin(a), 0]; m.part({ eq: T.dials[o[1]][0], role: 'needle', inst: o[1] }).box(add(add(c, d, 0.022), Z, 0.011), [0.088, 0.013, 0.004], d, [-d[1], d[0], 0], true); }
    else if (o[0] === 'glass') { q = T.glasses[o[1]]; y0 = q[4]; y1 = q[5]; [[0, o[3], 'water'], [o[3], o[2], o[1] === 'ds101' ? 'sand' : 'oil']].forEach(function (g) { var a = clamp(q[6] + g[0] * q[7], y0, y1), b = clamp(q[6] + g[1] * q[7], y0, y1); if (b - a > 0.004) m.part({ eq: q[0], role: g[2], inst: o[1] }).box([q[2], (a + b) / 2, q[3] + 0.056], [0.042, b - a, 0.012], X, Y, true); }); }
    else if (o[0] === 'fill') { q = FILL[o[1]]; var yo = q[1] + q[2] * o[2], yw = q[1] + q[2] * Math.min(o[3], o[2]), yb = q[0] === 'gauge' ? 0.27 : q[0] === 'separator' ? 1.19 : 0.94; layer(m, o[1], yb, yw, 'water', yo - yw < 0.004, T); layer(m, o[1], Math.max(yb, yw), yo, 'oil', true, T); if (o[4]) { var yt = 1.165 + 1.67 * o[4], P = [], az = Math.sqrt(Math.max(0, 0.66 - (yt - 2) * (yt - 2))), k; P.push([WEIR, yt, 0.004], [WEIR, yt, -az]); for (k = 1; k <= 8; k++) { var yy = yt + (1.19 - yt) * k / 8; P.push([WEIR, yy, -Math.sqrt(Math.max(0, 0.66 - (yy - 2) * (yy - 2)))]); } P.push([WEIR, 1.19, 0.004]); [NX, X].forEach(function (n) { m.part({ eq: 'separator', role: 'plate', inst: 'weir' }).poly(P.map(function (p) { return add(p, n, 0.014); }), n, false); }); m.box([WEIR, (yt + 1.19) / 2, 0.01], [0.04, yt - 1.19, 0.02]); } }
    else if (o[0] === 'limit') { q = FILL[o[1]]; var yq = q[1] + q[2] * o[2], g0 = q[0] === 'separator' ? [WEIR, 0.02, 0.55] : q[0] === 'gauge' ? [16.4 + T.D, 5.29, 0.6] : [q[0] === 'surge' ? 10.2 : 10.2 + SIDE, 4.03, 0.42], sg = /^v101$|a$/.test(o[1]) ? -1 : 1; m.part({ eq: q[0], role: 'limit', inst: o[1] }).edge([g0[0] + sg * 0.03, yq, g0[1]], [g0[0] + sg * g0[2], yq, g0[1]], Z, Z, 2); }
    else if (o[0] === 'pointer') { q = T.boards[o[1] === 't301a' ? 0 : 1]; m.part({ eq: 'gauge', role: 'needle', inst: o[1] }).box([q[0] - 0.05, 0.35 + 2.45 * o[2], 5.408], [0.1, 0.055, 0.012], X, Y, true); }
    else { var L = flameLength(o[1], o[2]), w = o[1] === 'hp' ? 1 : 0.8; m.part({ eq: 'flare', role: 'flame', inst: o[1] }).lathe(o[1] === 'hp' ? [19.5 + T.D, 7.86, -4.5] : [19.05 + T.D, 7.8, -4.05], [0.5, 0.86, 0], [[0, 0], [0.13, 0.05], [0.2, 0.2], [0.21, 0.36], [0.15, 0.62], [0.07, 0.85], [0, 1]].map(function (p) { return [p[0] * L * w, p[1] * L]; }), 14, { crease: 80 }); }
  });
  return m.end();
}

// ═══ 5 The view ═════════════════════════════════════════════════════════
// A view is {az, el, s, c}: compass angle and height of the viewer in degrees, pixels per metre, the point in the middle of the box. No perspective, as on a drawing.
function basis(az, el) { var a = az * PI / 180, e = el * PI / 180, z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], x = [Math.cos(a), 0, -Math.sin(a)]; return { x: x, y: cross(z, x), z: z }; }
function project(cam, w, h, p, b) { b = b || basis(cam.az, cam.el); var d = sub(p, cam.c); return { x: w / 2 + dot(d, b.x) * cam.s, y: h / 2 - dot(d, b.y) * cam.s, d: dot(d, b.z) }; }
function unproject(cam, w, h, x, y, b) { b = b || basis(cam.az, cam.el); return add(add(cam.c, b.x, (x - w / 2) / cam.s), b.y, (h / 2 - y) / cam.s); }
function corners(id, view) { var q = lay(view).place[id], o = [], k; for (k = 0; k < 8; k++) o.push([q[k & 1][0], q[(k >> 1) & 1][1], q[(k >> 2) & 1][2]]); return o; }
// the largest view from this side with all points inside the rectangle r (px of the box w × h)
function fitTo(points, az, el, w, h, r, most) {
  var b = basis(az, el), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, zz = 0, n = points.length / 3, i;
  for (i = 0; i < n; i++) { var X0 = points[3 * i], Y0 = points[3 * i + 1], Z0 = points[3 * i + 2], u = X0 * b.x[0] + Z0 * b.x[2], v = X0 * b.y[0] + Y0 * b.y[1] + Z0 * b.y[2]; zz += X0 * b.z[0] + Y0 * b.z[1] + Z0 * b.z[2]; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
  var s = Math.max(1, Math.min((r.x1 - r.x0) / Math.max(0.5, x1 - x0), (r.y1 - r.y0) / Math.max(0.5, y1 - y0), most || 1e9)), cx = (x0 + x1) / 2 - ((r.x0 + r.x1) / 2 - w / 2) / s, cy = (y0 + y1) / 2 + ((r.y0 + r.y1) / 2 - h / 2) / s;
  return { az: az, el: el, s: s, c: add(add(mul(b.x, cx), b.y, cy), b.z, zz / n) };
}
// the outermost corners of the shapes in 180 directions: enough for a fit from any side
function hull(P, skip, more, from, to) { var o = more ? more.o : [], seen = more ? more.seen : {}, k, i, n = P.length / 3; for (k = from || 0; k < (to || 180); k++) { var y = 1 - (k + 0.5) / 90, r = Math.sqrt(1 - y * y), a = k * 2.399963, dx = r * Math.cos(a), dz = r * Math.sin(a), b = -1e9, j = 0; for (i = 0; i < n; i++) { if (skip && skip[i]) continue; var d = P[3 * i] * dx + P[3 * i + 1] * y + P[3 * i + 2] * dz; if (d > b) { b = d; j = i; } } if (!seen[j]) { seen[j] = 1; o.push(P[3 * j], P[3 * j + 1], P[3 * j + 2]); } } return o; }
// The six views of the menu, the three plain sides and the angle of the approved picture. of: the items to fill the box with, null = the whole spread
var VIEWS = { overview: { of: null }, wellhead: { of: ['wellhead', 'esd', 'desander', 'choke'], az: -40, el: 26 }, separator: { of: ['heater', 'separator'], az: -34, el: 22 }, tanks: { of: ['surge', 'surge2', 'gauge', 'pump'], az: -30, el: 27 }, flare: { of: ['flare'], az: -40, el: 16 }, process: { of: ['separator', 'surge', 'surge2', 'gauge', 'pump'], az: -32, el: 27 },
  iso: { of: null, az: -40, el: 26 }, plan: { of: null, az: 0, el: 90 }, front: { of: null, az: 0, el: 0 }, left: { of: null, az: -90, el: 0 }, right: { of: null, az: 90, el: 0 }, back: { of: null, az: 180, el: 0 }, start: { of: ['separator', 'surge', 'surge2', 'gauge'], az: -54, el: 27 } };           // start: for a narrow box, looked at more from the end so that the row fills the height
var MENU = [['overview', 'Overview', '0'], ['wellhead', 'Wellhead & Choke', '1'], ['separator', 'Separator', '2'], ['tanks', 'Tanks', '3'], ['flare', 'Flare', '4'], ['process', 'Process', '5']];
// The start angle: the approved one (0), or a flatter one (up to 1) when that makes the spread clearly larger: 20 %, in a low box 8 %; same side, same order from left to right
function startAngle(points, w, h, r) {
  var best = null, t, plain = 0, need = h < 560 ? 1.08 : 1.2; for (t = 0; t <= 1.001; t += 0.125) { var az = -40 + 9 * t, el = 26 - 6 * t, f = fitTo(points, az, el, w, h, r), g = f.s * (1 - 0.1 * t); if (!t) plain = f.s; if (!best || (g > best.g && f.s > plain * need)) best = { g: g, az: az, el: el }; }
  return best;
}

// ═══ 6 Outlines, what is covered, what stands under the pointer ═════════
// edges(E, z, out, n, scale) writes [a, b, part] of every edge to draw from direction z behind the n already there; → new n
function edges(E, z, out, n, scale) {
  var zx = z[0], zy = z[1], zz = z[2], i = 0, L = E.length, o = n * 7;
  for (; i < L; i += 14) {
    var k = E[i + 12]; if (k !== 2) { if (k > 9 && k - 10 > scale) continue; var a = E[i + 6] * zx + E[i + 7] * zy + E[i + 8] * zz > 1e-4, b = E[i + 9] * zx + E[i + 10] * zy + E[i + 11] * zz > 1e-4; if (k ? !(a || b) : a === b) continue; }
    out[o] = E[i]; out[o + 1] = E[i + 1]; out[o + 2] = E[i + 2]; out[o + 3] = E[i + 3]; out[o + 4] = E[i + 4]; out[o + 5] = E[i + 5]; out[o + 6] = E[i + 13]; o += 7;
  }
  return o / 7;
}
var CELL = 6;
// cover(mesh, cam, w, h) → a net of 6 px cells: which are covered by the drawing, as running sums so that any rectangle is one look-up
function cover(P, I, cam, w, h) {
  var b = basis(cam.az, cam.el), n = P.length / 3, U = new Float32Array(n * 2), W = Math.ceil(w / CELL), H = Math.ceil(h / CELL), m = new Uint8Array(W * H), i, s = cam.s / CELL, x0 = w / 2 / CELL - (cam.c[0] * b.x[0] + cam.c[2] * b.x[2]) * s, y0 = h / 2 / CELL + (cam.c[0] * b.y[0] + cam.c[1] * b.y[1] + cam.c[2] * b.y[2]) * s;
  for (i = 0; i < n; i++) { var X0 = P[3 * i], Y0 = P[3 * i + 1], Z0 = P[3 * i + 2]; U[2 * i] = x0 + (X0 * b.x[0] + Z0 * b.x[2]) * s; U[2 * i + 1] = y0 - (X0 * b.y[0] + Y0 * b.y[1] + Z0 * b.y[2]) * s; }
  for (i = 0; i < I.length; i += 3) {
    var a = I[i] * 2, c = I[i + 1] * 2, d = I[i + 2] * 2, ax = U[a], ay = U[a + 1], bx = U[c], by = U[c + 1], cx = U[d], cy = U[d + 1], u0 = ax < bx ? ax : bx, u1 = ax < bx ? bx : ax, v0 = ay < by ? ay : by, v1 = ay < by ? by : ay, x, y; if (cx < u0) u0 = cx; else if (cx > u1) u1 = cx; if (cy < v0) v0 = cy; else if (cy > v1) v1 = cy;
    if (u1 < 0 || v1 < 0 || u0 >= W || v0 >= H) continue; u0 = (u0 + 4096 | 0) - 4096; u1 = (u1 + 4096 | 0) - 4096; v0 = (v0 + 4096 | 0) - 4096; v1 = (v1 + 4096 | 0) - 4096;
    if (u1 - u0 < 2 && v1 - v0 < 2) { x = ((ax + bx + cx) / 3 + 4096 | 0) - 4096; y = ((ay + by + cy) / 3 + 4096 | 0) - 4096; if (x >= 0 && y >= 0 && x < W && y < H) m[y * W + x] = 1; continue; }
    var ar = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(ar) < 1e-6) { x = Math.floor(ax); y = Math.floor(ay); if (x >= 0 && y >= 0 && x < W && y < H) m[y * W + x] = 1; continue; }
    for (y = Math.max(0, v0); y <= Math.min(H - 1, v1); y++) for (x = Math.max(0, u0); x <= Math.min(W - 1, u1); x++) { var px = x + 0.5, py = y + 0.5, e0 = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / ar, e1 = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) / ar; if (e0 > -0.08 && e1 > -0.08 && e0 + e1 < 1.08) m[y * W + x] = 1; }
  }
  var S = new Int32Array((W + 1) * (H + 1)); for (var r = 0; r < H; r++) { var q = 0; for (i = 0; i < W; i++) { q += m[r * W + i]; S[(r + 1) * (W + 1) + i + 1] = S[r * (W + 1) + i + 1] + q; } }
  return { W: W, H: H, S: S };
}
function covered(C, x0, y0, x1, y1) { var W = C.W + 1, a = clamp(Math.floor(x0 / CELL), 0, C.W), b = clamp(Math.floor(y0 / CELL), 0, C.H), c = clamp(Math.ceil(x1 / CELL), 0, C.W), d = clamp(Math.ceil(y1 / CELL), 0, C.H); return c <= a || d <= b ? 0 : C.S[d * W + c] - C.S[b * W + c] - C.S[d * W + a] + C.S[b * W + a]; }
// hit(mesh, bounds, cam, …) → the part nearest to the viewer under a point of the box
function bounds(m) { return m.parts.map(function (q) { var a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], i, k; for (i = q.i0; i < q.i1; i++) for (k = 0; k < 3; k++) { var v = m.P[m.I[i] * 3 + k]; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; } return q.i1 > q.i0 ? { c: mul(add(a, b), 0.5), r: len(sub(b, a)) / 2 } : null; }); }
function hit(m, B, cam, w, h, x, y) { var q = under(m, B, cam, w, h, x, y); return q ? q.part : null; }
// a part of a look that is out of sight (alpha 0) is no longer pressed: part.gone
function under(m, B, cam, w, h, x, y) {
  var b = basis(cam.az, cam.el), q = unproject(cam, w, h, x, y, b), qu = dot(q, b.x), qv = dot(q, b.y), best = -1e9, part = null, k, i, P = m.P;
  function U(j) { return P[j * 3] * b.x[0] + P[j * 3 + 2] * b.x[2]; } function V(j) { return P[j * 3] * b.y[0] + P[j * 3 + 1] * b.y[1] + P[j * 3 + 2] * b.y[2]; } function D(j) { return P[j * 3] * b.z[0] + P[j * 3 + 1] * b.z[1] + P[j * 3 + 2] * b.z[2]; }
  for (k = 0; k < B.length; k++) {
    var o = B[k]; if (!o || m.parts[k].gone) continue; var du = dot(o.c, b.x) - qu, dv = dot(o.c, b.y) - qv; if (du * du + dv * dv > o.r * o.r || dot(o.c, b.z) + o.r < best) continue;
    for (i = m.parts[k].i0; i < m.parts[k].i1; i += 3) { var j0 = m.I[i], j1 = m.I[i + 1], j2 = m.I[i + 2], ax = U(j0), ay = V(j0), bx = U(j1) - ax, by = V(j1) - ay, cx = U(j2) - ax, cy = V(j2) - ay, ar = bx * cy - cx * by; if (ar < 1e-12) continue; var e = ((qu - ax) * cy - (qv - ay) * cx) / ar, f = (bx * (qv - ay) - by * (qu - ax)) / ar; if (e < 0 || f < 0 || e + f > 1) continue; var z = D(j0) * (1 - e - f) + D(j1) * e + D(j2) * f; if (z > best) { best = z; part = m.parts[k]; } }
  }
  return part ? { part: part, d: best } : null;
}

// ═══ 7 Colours ══════════════════════════════════════════════════════════
var STEEL = { shell: '#d3d8db', head: '#d3d8db', wall: '#d3d8db', roof: '#d9dddf', nozzle: '#b3babf', flange: '#a9b1b7', valveFlange: '#a9b1b7', valveBody: '#aab2b8', bonnet: '#aab2b8', handwheel: '#8e979e', actuator: '#8b959d', instrument: '#5d666d', skid: '#8d969d', support: '#9ba3a9', ladder: '#8f989e', handrail: '#8f989e', platform: '#b9bfc4', stack: '#bcc2c7', band: '#a4acb2', cable: '#7c858b', concrete: '#d5d8da', anchor: '#d5d8da',
  inside: '#d3d8dc', rim: '#6d767d', coil: '#b3babf', front: '#dfe8ee', fireTube: '#9aa3aa', bath: '#8fc3bf', bathTop: '#a9d3cf', plate: '#9aa3aa', oilTop: '#8d6a4c', waterTop: '#62a283', meter: '#aab2b8', meterHead: '#e4e7e9', sand: '#a08a62', glass: '#f4f5f6', face: '#ffffff', board: '#ffffff', marks: '#23292e', panel: '#5d666d', fuel: '#8f989e', stem: '#7c858b', needle: '#0b4f9e', oil: '#6d4a2e', water: '#3f8460', flame: '#f2b457' };
var BIG = { shell: 1, head: 1, wall: 1, roof: 1, stack: 1, nozzle: 1, valveBody: 1, concrete: 1, pipe: 1, band: 1 }, MARKED = { shell: 1, head: 1, wall: 1, roof: 1, valveBody: 1, actuator: 1, bonnet: 1, stack: 1 };
var SHELL = { shell: 1, head: 1, wall: 1, roof: 1 }, HAS = { separator: 1, heater: 1, surge: 1, gauge: 1 };
function marks(q) { return !!q.eq && (HAS[q.eq] ? !!SHELL[q.role] : !!MARKED[q.role]); }      // the parts that carry the mark of an item
function rgb(c) { var v = parseInt(c.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; }
function mixW(a, k) { return a.map(function (v) { return Math.round(Math.pow((Math.pow(v / 255, 2.2) * (1 - k) + k), 1 / 2.2) * 255); }); }                  // towards white, mixed as light
// colour of a pipe on the present colour mode; null = this pipe says nothing in that mode
function pipeColour(view, line, mode) {
  var R = rigView(), C = R.COLOURS, l = null, ids = line.split(' '), any = null; ids.forEach(function (q) { var x = view.lines[q]; if (x) { any = any || q; if (!l || (x.st === 'flow' && l.st !== 'flow')) { l = x; any = q; } } }); if (!l) return null;
  if (l.st === 'unknown') return mixW(rgb(C.unknown.light), 0.45);
  if (mode && mode !== 'phase') { var t = R.scaleAt(view, any, mode); return t === null || l.st !== 'flow' ? mixW(rgb(C.unknown.light), 0.5) : rgb(R.scaleColour(mode, t)); }
  var c = rgb(C.services[l.service].light); return l.st === 'flow' ? c : mixW(c, l.wide <= 1 ? 0.35 : 0.56);
}
// paint(parts, view, o, T, size) writes the table: first row the faces (red, green, blue, shown), second row the lines (red, green, blue, width × 60)
var WAY = { opening: 1, closing: 1, held: 1 };                                 // states of a valve that is neither at rest open nor at rest shut
function paint(parts, view, o, T, size) {
  var C = rigView().COLOURS, S = C.states, sel = o.select === 'lp' ? 'seg:lp_flare' : o.select, hov = o.hover === 'lp' ? 'seg:lp_flare' : o.hover, at = lay(view).at, k;
  for (k = 0; k < parts.length; k++) {
    var q = parts[k], i = q.id * 4, j = i + size * 4, v = q.valve ? view.valves[q.valve] : null, it = q.eq ? view.items[q.eq] : null, c = null, off = it && ((it.draw !== 'in' && !at[q.valve]) ||   /* a valve that is drawn stands in a line, also when its item is out */ (view.src !== 'sim' && !it.linked)), role = q.role, line = q.line && (role === 'pipe' || role === 'flange') ? lineOf(view, q.line) : null;
    if (line) c = pipeColour(view, q.line, o.overlay);
    else if (role === 'button') c = rgb(C.esdButton.light);
    else if (v && !v.sim && (role === 'valveBody' || role === 'bonnet')) c = rgb(C.valve.notSimulated.light);
    else if (v && (role === 'valveBody' || role === 'bonnet') && (v.st === 'shut' || v.st === 'tripped' || v.st === 'failed' || v.st === 'blocked' || v.st === 'seated' || v.x === 0)) c = rgb(C.valve.shut.light);
    else if (v && WAY[v.st] && MARKED[role] && !(v.st === 'held' && v.x >= 0.995)) c = rgb('#717d87');      // held open is drawn open, with the edge
    if (!c) c = rgb(STEEL[role] || '#b9bec2');
    if (off && role !== 'button') c = mixW(c, 0.62);
    var lc = BIG[role] ? '#20262b' : '#3a4249', lw = BIG[role] && !q.small ? 0.75 : 0.42, st = line ? line.status : MARKED[role] && v && v.status !== 'ok' ? v.status : it && marks(q) && (!v || q.eq === 'esd' || q.eq === 'pump') ? it.status : 'ok';
    if (role === 'grid') { lc = '#c9ced2'; lw = 0.8; } else if (role === 'guy') { lc = '#b0b7bc'; lw = 0.55; } else if (role === 'pipe' && q.small) { lc = '#4b4458'; lw = 0.35; } else if (role === 'flame') { lc = '#a35a00'; lw = 0.6; }
    if (off) { lc = '#8b959d'; lw *= 0.8; }
    if (v && WAY[v.st] && MARKED[role]) { lc = S.event.light.line; lw = 1.5; }
    if (role === 'limit') { lc = INK; lw = 1.3; }
    if (st === 'alarm' || st === 'warn') { lc = S[st].light.line; lw = (q.small ? 1.1 : 1.8) * (o.flash && o.flash[q.eq] ? 2.2 : 1); }
    if (marks(q) && q.eq === sel) { if (st !== 'alarm' && st !== 'warn') lc = C.selected.light; lw = Math.max(lw, 1.9); }      // an item in alarm keeps its colour while it is selected; its flag and leader are blue
    else if (marks(q) && q.eq === hov) { lc = C.selected.light; lw = 1.2; }
    if (hov && hov.slice(0, 2) === 'v:' && (role === 'button' ? hov === 'v:sdv101' : q.valve === hov.slice(2) && MARKED[role])) { lc = C.selected.light; lw = q.small ? 1.5 : 2.1; }
    if (sel && sel.slice(0, 4) === 'seg:' && q.line && q.line.split(' ').indexOf(sel.slice(4)) >= 0 && role !== 'support') { lc = C.selected.light; lw = 1.9; }
    else if (hov && hov.slice(0, 4) === 'seg:' && role === 'pipe' && q.line && q.line.split(' ').indexOf(hov.slice(4)) >= 0) { lc = C.selected.light; lw = 1.2; }
    lc = rgb(lc); T[i] = c[0]; T[i + 1] = c[1]; T[i + 2] = c[2]; T[i + 3] = 255; T[j] = lc[0]; T[j + 1] = lc[1]; T[j + 2] = lc[2]; T[j + 3] = Math.round(lw * 60);
  }
}

// The look of another view over the standard colours: first what an own part says itself (col, alpha, lineCol, lineW), then look.paint(part, view, base) → {c, a, lc, lw} or null.
// a 1 = solid, between = glass, 0 = out of sight (not drawn, not pressed); lw = width of its lines in px
function rgbOf(c) { return typeof c === 'string' ? rgb(c) : c; }
function paintLook(parts, view, T, size, look, api, which) {
  for (var k = 0; k < parts.length; k++) {
    var q = parts[k], i = q.id * 4, j = i + size * 4, c, r;
    if (q.col) { c = rgbOf(q.col); T[i] = c[0]; T[i + 1] = c[1]; T[i + 2] = c[2]; } if (q.alpha !== undefined) T[i + 3] = Math.round(q.alpha * 255); if (q.lineCol) { c = rgbOf(q.lineCol); T[j] = c[0]; T[j + 1] = c[1]; T[j + 2] = c[2]; } if (q.lineW !== undefined) T[j + 3] = Math.round(q.lineW * 60);
    r = look.paint ? look.paint(q, view, { c: [T[i], T[i + 1], T[i + 2]], a: T[i + 3] / 255, lc: [T[j], T[j + 1], T[j + 2]], lw: T[j + 3] / 60 }, api, which) : null;
    if (r) { if (r.c) { c = rgbOf(r.c); T[i] = c[0]; T[i + 1] = c[1]; T[i + 2] = c[2]; } if (r.a !== undefined) T[i + 3] = Math.round(clamp(r.a, 0, 1) * 255); if (r.lc) { c = rgbOf(r.lc); T[j] = c[0]; T[j + 1] = c[1]; T[j + 2] = c[2]; } if (r.lw !== undefined) T[j + 3] = Math.min(255, Math.round(r.lw * 60)); }
    if (T[i + 3] < 2) T[j + 3] = 0; if (which === undefined) q.gone = T[i + 3] < 2;
  }
}
// takes parts out of a finished mesh: their triangles and lines go, their corners stay behind unused (part.out keeps them out of every fit)
function prune(m, view, drop) {
  var any = false, I = [], E = [], i, k; m.bare = {}; m.parts.forEach(function (q) { q.out = !!drop(q, view); any = any || q.out; if (q.eq) m.bare[q.eq] = q.out && m.bare[q.eq] !== false; });      // bare: items of which nothing is left, their plates go as well
  if (!any) return m;
  m.parts.forEach(function (q) { var a = q.i0, b = q.i1; q.i0 = I.length; if (!q.out) for (i = a; i < b; i++) I.push(m.I[i]); q.i1 = I.length; });
  for (i = 0; i < m.E.length; i += 14) if (!m.parts[m.E[i + 13] - m.first].out) for (k = 0; k < 14; k++) E.push(m.E[i + k]);
  m.I = I; m.E = E; return m;
}

// ═══ 8 Flags ════════════════════════════════════════════════════════════
// Everything over the model is a list of plain shapes: ['r', x, y, w, h, fill, line, width], ['t', x, y, text, size, weight, colour, anchor], ['p', path, fill, line, width], ['m', matrix, …text].
// One painter makes the elements of the page from it, another one the report picture, so both show the same.
var INK = '#14191d', SOFT = '#3c444b', RULE = '#c9ced2', FRAME = '#3c444b', FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';
var ORDER = ['separator', 'choke', 'wellhead', 'surge', 'surge2', 'esd', 'desander', 'heaterChoke', 'gauge', 'heater', 'flare', 'pump'];
// Small flags at valves and meters: tag, item, readings, line that must be there, who gives way first when there are too many (high goes first), only while V-101 is out: to where
var SMALL = [['FE-101', 'separator', ['FE-101'], 'sep_flare', 6], ['LCV-102', 'separator', ['v:lcv102', 'FT-102'], 'sep_oil', 14], ['LCV-101', 'separator', ['v:lcv101', 'FT-101'], 'sep_water', 15], ['FT-201', 'lp', ['FT-201'], 'lp_flare', 13], ['LCV-201', 'surge', ['v:lcv201', 't201.xfer'], 'surge_gauge', 11], ['LCV-202', 'surge2', ['v:lcv202', 't202.xfer'], 'surge2_gauge', 12],
  ['PCV-101', 'separator', ['v:pcv101', 'gl.p'], 'sep_flare', 10], ['PSHH-104', 'separator', ['byp.p'], 'sep_bypass', 16], ['PCV-201', 'surge', ['v:pcv201'], 'surge_vent', 17, 'surge'], ['PCV-203', 'surge2', ['v:pcv203'], 'surge2_vent', 17, 'surge'], ['XV-501', 'separator', [], 'sep_bypass', 18, 'line'], ['NRV-501', 'separator', [], 'sep_bypass', 19, 'line']];
var MOST = 16;                                                            // flags at once; alarms are never left out
// how many flags and how large: by the room there is
function tier(w, h) {
  if (w < 480) return { items: 1, small: 0, rows: 2, words: true, tag: 13, name: 12, val: 15, unit: 12, word: 12 };
  if (w < 900) return { items: 6, small: 0, rows: 1, words: false, tag: 12, name: 0, val: 12.5, unit: 11, word: 11 };
  if (h < 560 || w < 1060) return { items: 12, small: 6, rows: 1, words: false, tag: 11.5, name: 0, val: 12, unit: 11, word: 11 };
  var k = clamp(Math.min(w / 1600, h / 1000), 0.6, 1); k = (k - 0.6) / 0.4;
  return { items: 12, small: 6, rows: 2, words: true, tag: 12.5 + 1.5 * k, name: 11.5 + 1.5 * k, val: 14 + 3 * k, unit: 11.5 + 1.5 * k, word: 11 + 1.5 * k };
}
function lower(t) { return t.split(' ').map(function (w) { return /\d/.test(w) || /^(LP|HP|A|B|A,|B,|ESD|LSHH.*|LSLL.*)$/.test(w) ? w : w.toLowerCase(); }).join(' '); }
function capital(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
function sentence(words) { return capital(lower(words.join(', '))); }
// one reading as the words of a cell: small word before, number, unit
function cell(view, ref, o) {
  var R = rigView(), v, r, t, p;
  if (ref.slice(0, 2) === 'v:') { v = view.valves[ref.slice(2)]; if (!v) return null; if (v.q === 'none' && v.st === 'unknown') return { pre: '', v: 'not linked', u: '', off: true }; t = R.valveText(v, o.fmt); if (v.st === 'open' && v.x !== null && ref !== 'v:sdv101') t = R.openText(v, o.fmt); else if (v.st === 'shut' && !v.why && ref !== 'v:sdv101') t = R.openText(v, o.fmt); return { pre: '', v: t.charAt(0) === '—' ? '—' : t, u: '' }; }
  r = view.reads[ref]; if (!r) return null; var plain = r.cat === 'bean' || r.cat === 'time', dg = plain || r.v === null ? undefined : R.steady(r.v, r.cat, o.fmt); t = R.readText(r, o.fmt, dg); p = plain ? null : o.fmtParts(r.v === null ? 0 : r.v, r.cat, dg);
  var short = R.TABLE.reads[ref].short || '', c = { pre: short === 'now' ? '' : short, v: t, u: '' };
  if (r.v !== null && p && p.u && t.indexOf(p.u) > 0) { c.v = t.slice(0, t.indexOf(p.u)).trim(); c.u = t.slice(t.indexOf(p.u)); }
  p = !c.u && !plain ? /^(<?-?[\d.,]+) (.+)$/.exec(c.v) : null; if (p) { c.v = p[1]; c.u = p[2]; }                      // a unit that only the text has
  if (r.v !== null && r.note && r.note.slice(0, 7) === 'average') c.u += ' average';
  if (r.q === 'none') { c.v = 'not linked'; c.off = true; }
  if (r.q === 'stale') c.stale = true; if (r.q === 'bad') c.bad = true;
  return c;
}
// Modbus data: a flag shows what is linked before what is not. Linked readings that have no cell of their own take the cells that say "not linked"; what is left goes to the word line → its text
function linkedToo(view, id, f, main, o, most) {
  var more = rigView().rows(view, id).filter(function (q) { return q.kind === 'read' && q.q !== 'none' && main.indexOf(q.ref) < 0 && !(id === 'separator' && most > 1 && /^lvl\.(iface|bucket)$/.test(q.ref)) && !SMALL.some(function (s) { return s[1] === id && id !== 'lp' && s[2].indexOf(q.ref) >= 0; }); }).map(function (q) { return cell(view, q.ref, o); }), off = f.cells.filter(function (c) { return c.off; }), w = [], before = '', pre;
  if (!more.length) return ''; pre = off.map(function (c) { return c.pre; }).filter(String); f.cells = f.cells.filter(function (c) { return !c.off; });
  more.forEach(function (c, i) { if (i < Math.max(off.length, f.cells.length ? 0 : 1) || most === 1 && i < 1) f.cells.push(c); else { w.push((c.pre && c.pre !== before ? c.pre + ' ' : '') + c.v + (c.u ? ' ' + c.u : '')); before = c.pre; } }); if (pre.length && id !== 'lp') w.push((/^[AB]$/.test(pre[0]) ? pre.length > 1 ? 'levels ' : 'level ' : '') + pre.join(' and ') + ' not linked');
  return w.join(', ');
}
// The alarm behind the colour of an item: its instrument and what that reads. '' when the item itself is the instrument, or its words say it already
function cause(view, id, o) {
  var R = rigView(), i = view.items[id], a = null, best = 9, t, k; if (id === 'esd' || (i.status !== 'alarm' && i.status !== 'warn')) return '';
  view.alarms.forEach(function (q) { if (q.item !== id || q.st !== i.status || (q.tag === i.tag && !q.why)) return; var n = /^[A-Z]+(HH|LL)-/.test(q.tag) && view.trips[q.tag] ? 0 : view.trips[q.tag] ? 1 : q.why ? 3 : 2; if (n < best) { best = n; a = q; } }); if (!a) return '';
  if (a.why) return lower(a.why); if (i.words.some(function (w) { return w.indexOf(a.tag) >= 0; })) return '';
  t = view.trips[a.tag]; if (t) return a.tag + (t.from ? ', ' + t.from : '') + (t.v === null ? '' : ' ' + R.tripText(t, o.fmt));
  for (k in view.valves) if (view.valves[k].tag === a.tag) return a.tag + ' ' + lower(R.valveText(view.valves[k], o.fmt)); return /^XV-\d+$/.test(a.tag) ? '' : a.tag + (LEVELS[a.level] ? ' ' + LEVELS[a.level] : '');
}
// a second instrument in alarm at the same item, with another reading than the first: PAH-102 beside a CK-102 that limits the rate
function T2nd(view, id, o, first) { if (id === 'esd' || view.src !== 'sim') return ''; var one = null, R = rigView(), q; view.alarms.forEach(function (a) { var t = view.trips[a.tag]; if (t && t.v !== null && first.indexOf(a.tag + ' ') === 0) one = t; else if (t && t.v !== null && first.indexOf(a.tag + ',') === 0) one = t; }); q = view.alarms.filter(function (a) { var t = view.trips[a.tag]; return a.item === id && (a.st === 'alarm' || a.st === 'warn') && t && t.v !== null && a.tag !== view.items[id].tag && first.indexOf(a.tag) < 0 && !(one && one.v === t.v); })[0]; return q ? q.tag + ' ' + R.tripText(view.trips[q.tag], o.fmt) : ''; }
var LEVELS = { HIHI: 'high-high', HI: 'high', LO: 'low', LOLO: 'low-low', BAD: 'no good reading', FLAT: 'reading does not move' };      // alarms of Modbus tags
// inlet valves of a tank on their way, or held until the other one is open
var SIDES = { surge: '201', surge2: '202', gauge: '301' };
function moves(view, id, o) { var n = SIDES[id], out = []; if (n) ['a', 'b'].forEach(function (q) { var v = view.valves['xv' + n + q]; if (!v) return; if (v.st === 'held') out.push(v.tag + ' held ' + (v.x > 0 ? 'open' : 'shut') + ' until ' + (q === 'a' ? 'B' : 'A') + ' is open'); else if (v.st === 'opening' || v.st === 'closing') out.push(v.tag + ' ' + lower(rigView().valveText(v, o.fmt))); }); return out; }
// the word line of an item: first what is wrong, then what moves, then how it stands
function wordsOf(view, id, o) {
  var i = view.items[id], w = i.words.map(lower), a = cause(view, id, o), out = a ? [a] : [], m = moves(view, id, o);
  if (T2nd(view, id, o, a)) out.push(T2nd(view, id, o, a));
  function read(ref, before, after) { var c = view.reads[ref] ? cell(view, ref, o) : null; return c && !c.off && c.v !== '—' && !c.bad && view.reads[ref].v !== null ? (before ? before + ' ' : '') + c.v + (c.u ? ' ' + c.u : '') + (after || '') : ''; }
  if (id === 'esd') w = []; else if (id === 'pump') w = w.filter(function (q) { return q === 'booster'; });
  else if (id === 'wellhead') { if (w.length) w.push(read('wh.cushion', '', ' left')); }
  else if (id === 'choke') w.push(read('ck.other', 'other leg'));
  else if (id === 'heater') w.push(read('htr.fire', 'burner'));
  else if (id === 'desander') w.push(read('ds.left', '', ' left'));
  else if (id === 'separator') { if (a.indexOf(' water ') < 0) w.push(read('lvl.iface', 'water')); if (a.indexOf('oil bucket') < 0) w.push(read('lvl.bucket', 'oil bucket')); }
  else if (id === 'flare') { var F = view.flames; w = F.lpTip === 'flame' ? [F.hpTip === 'pilot' ? 'HP pilot' : '', read('flr.lp', 'LP tip')] : F.hpTip === 'pilot' ? [F.lpTip === 'pilot' ? 'HP and LP pilot' : 'pilot'] : F.lpTip === 'pilot' ? ['LP pilot'] : []; }
  else if (id === 'surge' || id === 'surge2') { if (m.length) w = w.filter(function (q) { return q === 'whole well stream'; }).concat(m, w.indexOf('auto') >= 0 ? ['auto'] : []); }
  else if (id === 'gauge') {
    var shut = w.indexOf('inlets shut') >= 0, hh = ['a', 'b'].filter(function (q) { var l = view.levels['t301' + q]; return l && l.latched; }); w = [];
    if (!a) hh.forEach(function (q) { w.push(q.toUpperCase() + ' high-high, latched'); }); if (hh.length && a) w.push('latched'); if (shut) w.push('inlets shut'); w = w.concat(m);
    if (!w.length && !a) ['a', 'b'].forEach(function (q) { var v = read('t301' + q + '.vol'), l = view.levels['t301' + q]; if (v && l) w.push(q.toUpperCase() + ' ' + (l.word || '').toLowerCase() + ' ' + v); });
  }
  return capital(out.concat(w).filter(String).join(', '));
}
// the one flag of a phone while nothing is selected: the item in alarm (SDV-101 only when no other is: it has a line of its own there), else V-101,
// with Modbus data the first of V-101, T-201 and the others that has a reading
function aim(view) { var a = ORDER.filter(function (id) { return view.items[id].status === 'alarm'; }), on = view.src === 'live' ? ['separator', 'surge'].concat(ORDER).filter(function (id) { return view.items[id].linked; }) : []; return a.filter(function (id) { return id !== 'esd'; })[0] || a[0] || on[0] || 'separator'; }
// a pipe by its own name, or by that of its run, as the alarms name it: with V-101 out the run to V-101 is the outlet of H-101
function pipeOf(view, id) { var k = String(id).slice(4), r = view.runs[k], l = view.lines[k] ? [k] : r ? r.lines.filter(function (q) { return view.lines[q]; }) : []; return l.filter(function (q) { return view.lines[q].st === 'flow'; })[0] || l[0] || ''; }
// what an opened flag and the list under the pointer hold: every reading that the flag, or with all of them a small flag beside it, does not show yet, and the buttons of what can be worked there
function listOf(view, id, o, words, all) {
  var R = rigView(), main = R.TABLE.items[id].main.slice(), none = false, L, w1; if (all) SMALL.forEach(function (q) { if (q[1] === id && view.lines[q[3]] && !q[5]) main = main.concat(q[2], q[2][0].slice(2) + '.q'); });
  L = R.rows(view, id).filter(function (q) { if (q.q === 'none' || (q.valve && q.valve.q === 'none')) { none = true; return false; } return main.indexOf(q.ref) < 0 && q.label !== 'Taken out' && q.ref !== 'w:'; })
    .map(function (q) { return [q.label, R.rowText(q, o.fmt).replace(' (average, 10 min)', ' average'), q.status]; }).filter(function (q) { return q[1] && q[1] !== '—'; });
  if (!words && (w1 = wordsOf(view, id, o))) L.unshift(['State', w1, view.items[id].status]); if (none) L.push(['Other readings', 'not linked', 'off']); return { rows: L, acts: o.acts ? R.actions(view, id) : [] };
}
function flags(view, T, o) {
  var R = rigView(), out = [], more = [], names = R.TABLE.items, order = ORDER.slice(), Y0 = lay(view), quiet = o.labels === 'off', bad = function (s) { return s === 'alarm' || s === 'warn'; };
  function rank(id) { var i = view.items[id]; return (id === o.select ? -40 : 0) + (i.status === 'alarm' ? -20 : i.status === 'warn' ? -10 : 0); }
  order = order.filter(function (id) { return view.items[id].draw !== 'absent'; }).map(function (id, i) { return [id, rank(id) + i]; }).sort(function (a, b) { return a[1] - b[1]; }).map(function (a) { return a[0]; });
  if (T.items === 1 && !o.select) { var first = aim(view); order = [first].concat(order.filter(function (i) { return i !== first; })); }
  order.slice(0, T.items).forEach(function (id) {
    var i = view.items[id], f = { id: id, item: id, at: Y0.place[id][2], tag: i.tag, name: T.name ? i.name : '', status: i.status, cells: [], words: '', sel: id === o.select, big: true, hyd: i.hyd && i.status !== 'hyd' };
    if (quiet && !bad(i.status)) return;
    if (i.draw === 'out') { f.off = true; f.cells.push({ pre: '', v: 'Taken out', u: '', small: true }); if (i.to) f.cells.push({ pre: i.to === 'gravity' ? '' : 'to', v: i.to === 'gravity' ? 'drains by gravity' : i.to, u: '', small: true }); if (T.words) f.words = capital(cause(view, id, o)); }
    else if (view.src !== 'sim' && !i.linked) { f.off = true; f.cells.push({ pre: '', v: view.src === 'live' ? 'not linked' : 'no data yet', u: '', small: true }); }
    else {
      var main = names[id].main, lpOnly = id === 'flare' && view.flames.lpTip === 'flame' && view.flames.hpTip !== 'flame';
      if (id === 'gauge') main = ['lvl.t301a', 'lvl.t301b']; else if (id === 'desander') main = T.rows === 1 ? ['ds.dp', 'lvl.ds101'] : ['ds.pin', 'ds.dp', 'lvl.ds101']; else if (lpOnly && T.rows === 1) main = ['flr.lp', 'flr.p'];
      main.forEach(function (q) { var c = cell(view, q, o); if (!c) return; if (q === 'flr.lp') c.pre = 'LP'; else if (q === 'flr.hp' && lpOnly) c.pre = 'HP'; f.cells.push(c); });
      var also = view.src === 'live' ? linkedToo(view, id, f, main, o, T.words ? 9 : 1) : ''; if (T.words) f.words = capital([wordsOf(view, id, o), also].filter(String).join(', ')); else [cause(view, id, o) || T2nd(view, id, o, '')].concat(moves(view, id, o)).filter(String).slice(0, 1).forEach(function (t) { f.cells.push({ pre: '', v: t, u: '', small: true }); });      // no word line: the reason, or what moves, in a cell of its own
    }
    out.push(f);
  });
  function small(id, item, tag, at, status, cells, rank) { var f = { id: id, item: item, at: at, tag: tag, name: '', status: status, cells: cells, words: '', sel: false, big: false, rank: bad(status) ? (status === 'alarm' ? 1 : 2) : rank }; if (!((quiet || o.labels === 'equip' || !T.small) && f.rank > 3)) more.push(f); return f; }
  SMALL.forEach(function (q) {
    if (!view.lines[q[3]]) return; var cells = [], st = view.tags[q[0]] || 'ok', f;
    q[2].forEach(function (r) { if (r.slice(0, 2) !== 'v:') { if (/^F[TE]-1/.test(r) && r !== q[0]) cells.push({ tag: r }); } else st = (view.valves[r.slice(2)] || {}).status || 'ok'; var c = cell(view, r, o); if (c) cells.push(c); });
    var ill = view.items[q[1]] && view.items[q[1]].status, no = q[4]; if (q[5] && view.dest !== q[5] && !bad(st) && ill !== 'alarm') return;
    if (bad(ill)) no = 4; else if (/^LCV-2/.test(q[0]) && view.items[q[1]].words.indexOf('STANDBY') >= 0) no += 10;       // first what belongs to an item in alarm, last what belongs to a tank on standby. Never by how far a valve is open just now: at x600 the flags would come and go
    if (view.src === 'live') { if (q[1] === 'lp') { f = { cells: cells }; linkedToo(view, 'lp', f, ['FT-201'], o, 1); cells = f.cells; } if (cells.length > 1 && cells.every(function (c) { return c.off; })) cells = cells.slice(0, 1); }
    f = small(q[0], q[1], q[0], q[0] === 'PSHH-104' ? ps104(view)[0] : Y0.small[q[0]], st, cells, no); if (view.src === 'live' && cells.length && cells.every(function (c) { return c.tag || c.off || c.v === '—'; })) f.off = true;
    if (q[0] === 'FT-201' && o.select === 'lp') { if (more.indexOf(f) < 0) more.push(f); f.rank = 0; f.sel = true; }
  });
  // valves that failed, tripped, are blocked or lift, where no other flag says it. A valve on its way is told in the word line of its tank: a flag that comes and goes with every change of sides would move all the others
  Y0.valves.forEach(function (q) { var v = view.valves[q[0]], id = q[0]; if (!v || !v.tag || !v.sim || /^(sdv101|ck_|ck102|p201)/.test(id) || (!/^(failed|tripped|blocked|lowdp|lifting)$/.test(v.st) && !bad(v.status)) || more.some(function (f) { return f.id === v.tag; })) return; small('v:' + id, v.item, v.tag, add(q[3], q[5], 0.25), v.status === 'ok' ? 'ok' : v.status, [{ pre: '', v: lower(R.valveText(v, o.fmt)), u: '' }], 3); });
  // a pipe over or near its speed limit, or cold enough for hydrates, says so at a place where it can be seen; one flag for each run, with its name
  Object.keys(view.runs).forEach(function (k) {
    var q = view.runs[k], l = q.lines.filter(function (n) { return view.lines[n].st === 'flow'; })[0] || q.lines[0], at = middle(view, l); if (!at) return;
    if (bad(q.status) && (k !== 'lp_flare' || q.pct >= 80)) small('seg:' + l, R.TABLE.lines[l].item, R.TABLE.lines[l].name, at, q.status, q.pct === null ? [] : [{ pre: '', v: o.fmt(q.pct, 'percent'), u: 'of the speed limit' }], 1).along = [l].concat(q.lines.filter(function (n) { return n !== l && view.lines[n]; }));
    if (q.hyd) small('hyd:' + l, R.TABLE.lines[l].item, '', at, 'hyd', [], 3).along = [l];
  });
  // a pipe that is selected: how fast, how close to its limit, how much it costs
  var sp = o.select && o.select.slice(0, 4) === 'seg:' ? pipeOf(view, o.select) : '', pf = null, spot1 = sp ? middle(view, sp) : null;
  if (spot1) { var ln = view.lines[sp], cs = [], few = T.items < 9; R.rows(view, 'seg:' + sp).forEach(function (q, i) { if (q.kind === 'read') { if (few && q.cat === 'pressure') return; var p = o.fmtParts(q.v, q.cat); cs.push({ pre: q.cat === 'pressure' ? 'drop' : '', v: String(p.v), u: p.u + (q.cat === 'percent' ? ' of the speed limit' : '') }); } else if (!few && q.label === 'Pipe') cs.push({ pre: '', v: q.word, u: '', small: true }); else if (!i && ln.st !== 'flow') cs.push({ pre: '', v: q.word, u: '', small: true }); });
    more = more.filter(function (f) { return f.id !== 'seg:' + sp; }); pf = small('seg:' + sp, R.TABLE.lines[sp].item, R.TABLE.lines[sp].name, spot1, ln.status, cs, 0); pf.along = [sp]; pf.sel = true; }
  // where a line leaves the spread
  routes(view).forEach(function (q) { var l = q[0].split(' ').filter(function (n) { return view.lines[n]; })[0], to = l && END[view.lines[l].to] ? view.lines[l].to : '', b = q[1][q[1].length - 1]; if (!to || l === 'pump_export' || l === 'psv_sep' || more.some(function (f) { return f.id === 'end:' + to; })) return; var c = to === 'line' ? cell(view, 'byp.p0', o) : null; small('end:' + to, view.lines[l].item || R.TABLE.lines[l].item, capital(R.TABLE.nodes[to].text), b, 'ok', c ? [c] : [], to === 'line' ? 4 : 13).run = l; });
  if (T.items === 1) { pf = pf || more.filter(function (f) { return f.sel; })[0]; return pf ? [pf] : out; } if (view.src === 'none') return out;
  more.forEach(function (f, i) { f.no = i; }); more.sort(function (a, b) { return a.rank - b.rank || a.no - b.no; }); var left = MOST - out.length; more = more.filter(function (f) { if (f.status === 'hyd' && !f.tag) return true; left--; return f.rank <= 2 || left >= 0; }).sort(function (a, b) { return a.no - b.no; });
  return out.concat(more);
}
// the middle of the longest straight piece of a line
function middle(view, line) { var best = null, L0 = 0; routes(view).forEach(function (q) { if (q[0].split(' ').indexOf(line) < 0) return; for (var i = 1; i < q[1].length; i++) { var d = sub(q[1][i], q[1][i - 1]), L = len(d); if (L > L0) { L0 = L; best = add(q[1][i - 1], d, 0.5); } } }); return best; }
// Sizes from the letters. measure(text, size, weight) → px. Writes f.w, f.h and f.draw (the shapes, from the flag's own corner).
// a word line that is too long for the box goes on in the next line
function wrap(t, w, wide) { var L = []; (t ? t.split(', ') : []).forEach(function (q, i, a) { var c = q + (i < a.length - 1 ? ',' : ''), n = L.length - 1; if (n >= 0 && wide(L[n] + ' ' + c) <= w) L[n] += ' ' + c; else L.push(c); }); return L; }
function shape(f, T, measure, keep) {
  var wide0 = f.list ? spread(f.list, measure, keep || {}) : 0;
  var C = rigView().COLOURS.states, st = f.status !== 'ok' ? C[f.status] : null, D = [], x = 0, sign = st && f.status !== 'event' ? st.sign + (f.tag ? ' ' : '') : '', dot1 = f.status === 'event' ? C.event : f.hyd ? C.hyd : null, pad = f.big && T.rows === 2 ? 8 : 6, two = f.big && T.rows === 2, line = f.sel ? rigView().COLOURS.selected.light : st && (f.status === 'alarm' || f.status === 'warn') ? st.light.line : f.off ? '#8b959d' : two ? FRAME : '#6d767d', tone = f.off ? '#5a646c' : INK, k = keep || {}, i;
  k.w = k.w || [];
  function put(px, cy, t, size, weight, col) { D.push(['t', px, cy + size * 0.36, t, size, weight, col || tone, 'start']); return measure(t, size, weight); }
  function cells(y, h, val, unit, x0, wide) {
    var ws = f.cells.map(function (c, i) { var t = c.tag ? measure(c.tag, val, 600) + 2 * pad : 2 * pad + (c.pre ? measure(c.pre, unit, 400) + 5 : 0) + measure(c.v, c.small ? unit : val, 600) + (c.u ? 4 + measure(c.u, unit, 400) : 0); t = Math.ceil(t); if (k.w[i] > t) t = k.w[i]; k.w[i] = t; return t; }), sum = ws.reduce(function (a, b) { return a + b; }, 0), rest = Math.max(0, (wide || 0) - sum) / Math.max(1, ws.length), px = x0;
    f.cells.forEach(function (c, i) {
      var w = ws[i] + rest, q = px + pad; if (c.tag) D.push(['r', px, y, w, h, '#eceef0', '', 0]); if (i || x0) D.push(['p', 'M' + r1(px) + ' ' + y + 'V' + (y + h), '', RULE, 1]);
      if (c.tag) put(q, y + h / 2, c.tag, val, 600); else { if (c.pre) q += put(q, y + h / 2, c.pre, unit, 400, SOFT) + 5; var s = c.small || c.off ? unit : val; q += put(q, y + h / 2, c.v, s, c.off ? 400 : 600, c.stale ? C.warn.light.line : c.bad ? C.alarm.light.line : c.off ? '#5a646c' : tone) + 4; if (c.u) put(q, y + h / 2, c.u, unit, 400, c.stale ? C.warn.light.line : SOFT); }
      px += w;
    });
    return Math.max(sum, wide || 0);
  }
  var head = sign + f.tag, tail = dot1 ? measure(' ' + dot1.sign, two ? T.tag : 11, 600) + 2 : 0;
  if (two) {
    var h1 = Math.round(T.tag * 1.62), h2 = Math.round(T.val * 1.62), WL = wrap(f.words, (f.most || 1e9) - 2 * pad, function (t) { return measure(t, T.word, 400); }), h3 = WL.length ? Math.round(T.word * (0.3 + 1.25 * WL.length)) : 0, tw = measure(head, T.tag, 700), wd = WL.reduce(function (a, t) { return Math.max(a, Math.ceil(measure(t, T.word, 400)) + 2 * pad); }, 0), btn = f.id === 'esd' && f.esd ? Math.ceil(measure(f.esd, Math.min(11.5, T.name), 600)) + 20 : 0, wh = Math.ceil(2 * pad + tw + tail + (f.name ? 7 + measure(f.name, T.name, 400) : 0)) + btn;
    var base = D.length, w = Math.max(wh, wd, k.all || 0, wide0); D.push(null); w = Math.ceil(cells(h1, h2, T.val, T.unit, 0, w)); if (k.all && w < k.all) w = k.all; k.all = w;                 // a flag does not shrink while its words change, so the others stay where they are
    var fill = st && (f.status === 'alarm' || f.status === 'warn' || f.status === 'hyd') ? st.light.fill : '#ffffff', ink = fill === '#ffffff' ? tone : st.light.ink;
    f.w = w; f.h = h1 + h2 + h3; D[base] = ['r', 0, 0, w, f.h, '#ffffff', line, f.sel ? 2 : 1];
    if (fill !== '#ffffff') D.push(['r', 0.5, 0.5, w - 1, h1 - 0.5, fill, '', 0]); x = pad + put(pad, h1 / 2, head, T.tag, 700, ink) + 7; if (dot1) { put(x - 3, h1 / 2, dot1.sign, T.tag, 600, fill === '#ffffff' ? dot1.light.line : ink); x += tail; } if (f.name) put(x, h1 / 2, f.name, T.name, 400, fill === '#ffffff' ? SOFT : ink);
    D.push(['p', 'M0 ' + h1 + 'H' + w, '', RULE, 1]); if (h3) { D.push(['p', 'M0 ' + (h1 + h2) + 'H' + w, '', RULE, 1]); WL.forEach(function (t, i) { put(pad, h1 + h2 + h3 / 2 + T.word * 1.25 * (i - (WL.length - 1) / 2), t, T.word, 400, SOFT); }); }
    if (btn) { f.btn = [w - btn / 2 - 2, h1 / 2, btn - 8, h1 - 5]; D.push(['b', w - btn + 2, 2.5, btn - 5, h1 - 5, esdInk(f.esd), f.esd, Math.min(11.5, T.name)]); }
  } else {
    var h = Math.round(Math.max(T.val, T.tag) * (f.big ? 1.62 : 1.55)), s = f.big ? T.tag : Math.max(11, Math.min(T.tag, T.val - 1.5)), v = f.big ? T.val : s, t0 = Math.ceil(measure(head, s, 600) + tail + 2 * pad), f2 = st && f.status !== 'event' ? st.light.fill : f.big ? '#ffffff' : '#eceef0', b2 = D.length;
    D.push(null, ['r', 0.5, 0.5, t0 - 0.5, h - 1, f2, '', 0]); put(pad, h / 2, head, s, f.big ? 700 : 600, st && f.status !== 'event' ? st.light.ink : tone); if (dot1) put(t0 - pad - tail + 4, h / 2, dot1.sign, 11, 600, st && f.status !== 'event' ? st.light.ink : dot1.light.line); w = Math.ceil(t0 + cells(0, h, v, Math.max(11, Math.min(T.unit, v)), t0, wide0 - t0)); var b1 = f.esd ? Math.ceil(measure(f.esd, 11, 600)) + 16 : 0; if (b1) { D.push(['b', w + 2, 2.5, b1 - 5, h - 5, esdInk(f.esd), f.esd, 11]); w += b1; }
    f.w = w; f.h = h; D[b2] = ['r', 0, 0, w, h, '#ffffff', line, f.sel ? 2 : 1];
  }
  f.draw = D; f.keep = k; if (f.list) unfold(f, line); return f;
}
function esdInk(t) { var C = rigView().COLOURS; return t === 'Trip ESD' ? C.esdButton.light : C.selected.light; }                       // red is for the trip alone
// the opened part: the readings in one column, below them the buttons. l = {rows, acts, high, wide: room in px, touch}; gives the width it needs
function spread(l, measure, k) {
  var most, n = l.rows.length, w = 0, x, lines; l.rh = l.touch ? 19 : 15.5; l.bh = l.touch ? 44 : 25; l.rows.forEach(function (q) { w = Math.max(w, measure(q[0], 11.5, 400) + measure(q[1], 11.5, 600) + 34); });
  k.lw = w = Math.min(l.wide, Math.ceil(Math.max(w, k.lw || 0, 200)));
  function high() { x = 0; lines = l.acts.length ? 1 : 0; l.acts.forEach(function (q) { q.w = Math.ceil(measure(q.label, 12, 600)) + 22; if (x && x + q.w > w - 16) { x = 0; lines++; } x += q.w + 6; }); most = Math.max(2, Math.floor((l.high - (lines ? lines * (l.bh + 6) + 8 : 0) - 11) / l.rh)); }
  high(); if (n > most) { l.acts.push({ valve: 'more', label: 'More readings' }); high(); var at = (l.page || 0) % Math.ceil(n / most) * most; if (at + most >= n) l.acts[l.acts.length - 1].label = 'First readings'; l.rows = l.rows.slice(at, at + most); } return w;
}
function unfold(f, line) {
  var l = f.list, D = f.more = [null], y0 = f.h, C = rigView().COLOURS, y = y0 + (l.rows.length ? l.rows.length * l.rh + 11 : 0), x = 8; f.tall = y0;
  l.rows.forEach(function (q, i) { var yy = y0 + 6 + l.rh * (i + 0.5) + 4, off = q[2] === 'off', st = q[2] === 'alarm' || q[2] === 'warn' ? C.states[q[2]].light.line : ''; D.push(['t', 9, yy, q[0], 11.5, 400, off ? '#5a646c' : SOFT, 'start']); if (q[1]) D.push(['t', f.w - 9, yy, q[1], 11.5, st ? 700 : off ? 400 : 600, st || (off ? '#5a646c' : INK), 'end']); });
  if (l.acts.length) { if (l.rows.length) D.push(['p', 'M0 ' + y + 'H' + f.w, '', RULE, 1]); y += 7; l.acts.forEach(function (q) { if (x > 8 && x + q.w > f.w - 8) { x = 8; y += l.bh + 6; } D.push(['b', x, y, q.w, l.bh, esdInk(q.label), q.label, 12, 'act:' + q.valve]); x += q.w + 6; }); y += l.bh + 7; }
  f.h = Math.ceil(y); D[0] = ['r', 0, y0, f.w, f.h - y0, '#ffffff', line, 2];
}
function r1(v) { return Math.round(v * 10) / 10; }
// place(list, room, C) puts every flag somewhere with an upright or level leader: not over the drawing, not over another flag, the leader short and clear.
// room {x0, y0, x1, y1, keep: [rectangles nothing may stand on]}; f.px, f.py = the point on the item. Writes f.x, f.y, f.ok, f.way ('v' | 'h')
function cut(a, b, g) { return a.x0 < b.x1 + g && a.x1 > b.x0 - g && a.y0 < b.y1 + g && a.y1 > b.y0 - g; }
function box(f, x, y) { return { x0: x, y0: y, x1: x + f.w, y1: y + f.h }; }
function lead(f, x, y, way) { if (way === 'v') return y + f.h <= f.py ? { x0: f.px, x1: f.px, y0: y + f.h, y1: f.py } : { x0: f.px, x1: f.px, y0: f.py, y1: y }; return x > f.px ? { x0: f.px, x1: x, y0: f.py, y1: f.py } : { x0: x + f.w, x1: f.px, y0: f.py, y1: f.py }; }
// spots(list, room, o): small signs at their points, for many of them at once (31 valves), quicker than the flags. list: {px, py, w, h, on: may stand on its point (up: that many px above it), prio: low = first}; o: {keep: boxes nothing
// may stand on, mind: boxes that cost something ({…, s: cost}), C: what the drawing covers}. Writes x, y (upper left corner), ok, and lead = the line from the point to the edge of the sign, or null when it stands on its point
function spots(list, room, o) {
  o = o || {}; var A = [], R, k, pass, keep = o.keep || [], mind = o.mind || [], L = list.map(function (q, i) { q.no = i; return q; }).sort(function (a, b) { return (a.prio || 0) - (b.prio || 0) || a.no - b.no; }); for (k = 0; k < 16; k++) A.push([Math.cos(k * PI / 8), Math.sin(k * PI / 8)]);
  function bx(q, cx, cy) { return { x0: cx - q.w / 2, y0: cy - q.h / 2, x1: cx + q.w / 2, y1: cy + q.h / 2 }; }
  function crosses(a, b) { function s(p, q, r) { return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); } return s(a[0], a[1], b[0]) * s(a[0], a[1], b[1]) < 0 && s(b[0], b[1], a[0]) * s(b[0], b[1], a[1]) < 0; }
  function best(q) {
    var m = 1e9, at = null, r, n; q.pos = null;
    function test(cx, cy, s, way) {
      var b = bx(q, cx, cy), i, p; if (b.x0 < room.x0 || b.y0 < room.y0 || b.x1 > room.x1 || b.y1 > room.y1) return; for (i = 0; i < keep.length; i++) if (cut(b, keep[i], 2)) return;
      for (i = 0; i < mind.length; i++) if (cut(b, mind[i], 1)) s += mind[i].s || 40; if (o.C) s += 46 * covered(o.C, b.x0, b.y0, b.x1, b.y1) * CELL * CELL / (q.w * q.h);
      for (i = 0; i < L.length && s < m; i++) { p = L[i]; if (p === q) continue; if (p.pos && cut(b, p.pos.b, 2)) return; if (p.px > b.x0 - 3 && p.px < b.x1 + 3 && p.py > b.y0 - 3 && p.py < b.y1 + 3) s += 90; if (p.pos && p.pos.way && way) { if (crosses(way, p.pos.way)) s += 160; } if (p.pos && way && segBox(way, p.pos.b)) s += 200; if (p.pos && p.pos.way && segBox(p.pos.way, b)) s += 200; }
      if (s < m) { m = s; at = { cx: cx, cy: cy, b: b, way: way }; }
    }
    if (q.on) test(q.px, q.py - (q.up || 0), 0, null);
    for (n = 0; n < 7; n++) { r = Math.max(q.w, q.h) * 0.5 + [9, 16, 26, 38, 54, 76, 104][n]; for (k = 0; k < 16; k++) { var cx = Math.round(q.px + A[k][0] * (r + (q.w - q.h) * 0.5 * Math.abs(A[k][0]))), cy = Math.round(q.py + A[k][1] * r); test(cx, cy, 14 + r * 0.9 + (A[k][1] > 0.5 ? 6 : 0), [[q.px, q.py], [cx, cy]]); } }
    q.pos = at; return m;
  }
  function segBox(w, b) { var n = 6, i; for (i = 1; i < n; i++) { var x = w[0][0] + (w[1][0] - w[0][0]) * i / n, y = w[0][1] + (w[1][1] - w[0][1]) * i / n; if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) return true; } return false; }
  L.forEach(function (q) { q.pos = null; q.ok = false; }); L = L.filter(function (q) { return q.px > room.x0 - 20 && q.px < room.x1 + 20 && q.py > room.y0 - 20 && q.py < room.y1 + 20; }); for (pass = 0; pass < 3; pass++) L.forEach(best);
  L.forEach(function (q) { if (!q.pos) return; var b = q.pos.b, dx = q.pos.cx - q.px, dy = q.pos.cy - q.py, t; q.ok = true; q.x = Math.round(b.x0); q.y = Math.round(b.y0); q.lead = null; if (q.pos.way) { t = Math.min(dx ? (q.w / 2) / Math.abs(dx) : 9, dy ? (q.h / 2) / Math.abs(dy) : 9, 1); if (q.round) t = Math.min(1, (q.w / 2) / Math.sqrt(dx * dx + dy * dy)); q.lead = [dx * (1 - t), dy * (1 - t)]; } }); return list;
}
// placing(…) gives a function run(ms): works for about that long, true when done; until then no flag has moved. place(…) does it in one go.
function place(list, room, C, effort) { placing(list, room, C, effort)(1e9); return list; }
function placing(list, room, C, effort) {
  var todo = [];
  var L = list.filter(function (f) { return f.w && !f.shy && f.px > room.x0 - 20 && f.px < room.x1 + 20 && f.py > room.y0 - 30 && f.py < room.y1 + 20; }), step = 6, best = null, bc = 1e12, i, S1 = L.filter(function (f) { return f.sel && f.on; })[0];
  function most(f) { return f.big ? 3000 : f.status === 'alarm' || f.status === 'warn' ? 2600 : f.rank < 11 ? 980 : 640; }      // a flag that would cost more than this is left out
  // every spot of a flag with the part of its cost that no other flag changes, the cheapest first
  L.forEach(function (f) { todo.push(function () {
    var K = f.K = [], y, d, k, ox = [-f.w / 2, -12, 12 - f.w, -f.w * 0.28, -f.w * 0.72], oy = [-f.h / 2, -8, 8 - f.h];
    function spot(x, y, way, d) {
      x = Math.round(x); if (x < room.x0 || y < room.y0 || x + f.w > room.x1 || y + f.h > room.y1) return;
      var b = box(f, x, y), l = lead(f, x, y, way), i, n, s = d * 0.26 + Math.max(0, d - 110) * 0.5 + (way === 'h' ? 48 + Math.max(0, d - (f.big ? 50 : 130)) * (f.big ? 6 : 2.2) : (l.y1 > f.py + 0.1) !== (f.at[1] < 1) ? (f.big ? 130 : 46) : 0), far = 9;
      for (i = 0; i < room.keep.length; i++) if (cut(b, room.keep[i], 4)) { if (!f.list || !room.keep[i].soft) return; s += 200; } else if (cut(l, room.keep[i], 1)) s += 150;
      for (i = 0; i < L.length; i++) if (f.big && L[i] !== f && L[i].big && L[i].on && way === 'h' && cut(l, L[i].on, -4)) s += 700;      // a level leader through another item reads as the leader of that one
      for (i = 0; i < L.length; i++) if (L[i] !== f && L[i].px > b.x0 - 5 && L[i].px < b.x1 + 5 && L[i].py > b.y0 - 5 && L[i].py < b.y1 + 5) s += 260;
      for (i = 0; i < (room.mind || []).length; i++) { if (cut(b, room.mind[i], 2)) s += room.mind[i].s || 420; if (room.mind[i].l && cut(l, room.mind[i], 2)) s += room.mind[i].l; }      // l: what it costs to draw a leader through this box
      // other flags keep off the item that is selected
      if (S1 && S1 !== f && cut(b, S1.on, 0)) s += 200 + 1500 * (Math.min(b.x1, S1.on.x1) - Math.max(b.x0, S1.on.x0)) * (Math.min(b.y1, S1.on.y1) - Math.max(b.y0, S1.on.y0)) / Math.min(f.w * f.h, (S1.on.x1 - S1.on.x0) * (S1.on.y1 - S1.on.y0));
      n = covered(C, x - 3, y - 3, x + f.w + 3, y + f.h + 3); if (n) s += (60 + (f.list ? 12000 : 3400) * n * CELL * CELL / ((f.w + 6) * (f.h + 6))) * (f.big && f.on && x > f.on.x0 && y > f.on.y0 && x + f.w < f.on.x1 && y + f.h < f.on.y1 ? 0.5 : 1);
      if (way === 'v') n = l.y1 - l.y0 <= far ? 0 : l.y1 >= f.py - 0.1 ? covered(C, l.x0, l.y0, l.x0 + 1, l.y1 - far) : covered(C, l.x0, l.y0 + far, l.x0 + 1, l.y1); else n = l.x1 - l.x0 <= far ? 0 : l.x0 <= f.px + 0.1 && l.x1 > f.px ? covered(C, l.x0 + far, l.y0, l.x1, l.y0 + 1) : covered(C, l.x0, l.y0, l.x1 - far, l.y0 + 1);
      s += n * 11; if (s < most(f) || f.sel) K.push({ x: x, y: y, way: way, s: s, b: b, l: l });
    }
    for (y = Math.ceil(room.y0 / step) * step; y + f.h <= room.y1; y += step) { d = y + f.h <= f.py ? f.py - y - f.h : y - f.py; if (d >= 13) for (k = 0; k < 5; k++) { var x = f.px + ox[k]; if (f.most || f.list) { x = Math.max(room.x0, Math.min(room.x1 - f.w, x)); if (f.px < x + 5 || f.px > x + f.w - 5) continue; } spot(x, y, 'v', d + (k ? 30 : 0)); } }
    for (d = 14; d < 280; d += 10) for (k = 0; k < 3; k++) { y = Math.round(f.py + oy[k]); spot(f.px + d, y, 'h', d); spot(f.px - d - f.w, y, 'h', d); }
    // an opened flag is large: where no place with a leader is left it stands at the edge of the picture, and only the dot stays at its item
    if (f.list) [room.x0, (room.x0 + room.x1 - f.w) / 2, room.x1 - f.w].forEach(function (x) { [room.y0, (room.y0 + room.y1 - f.h) / 2, room.y1 - f.h].forEach(function (y) { if (x < room.x0 - 0.5 || y < room.y0 - 0.5) return; x = Math.round(x); y = Math.round(y); var b = box(f, x, y), on = f.on || b, w1 = Math.min(b.x1, on.x1) - Math.max(b.x0, on.x0), h1 = Math.min(b.y1, on.y1) - Math.max(b.y0, on.y0), n = covered(C, b.x0, b.y0, b.x1, b.y1) * CELL * CELL / (f.w * f.h);
      K.push({ x: x, y: y, way: 'n', s: 320 + 12000 * n + (w1 > 0 && h1 > 0 ? 9000 * w1 * h1 / ((on.x1 - on.x0) * (on.y1 - on.y0) + 1) : 0) + room.keep.reduce(function (t, q) { return t + (cut(b, q, 4) ? q.soft ? 200 : 4000 : 0); }, 0), b: b, l: { x0: f.px, x1: f.px, y0: f.py, y1: f.py } }); }); });
    K.sort(function (a, b) { return a.s - b.s; });
  }); });
  function choose(f) {
    var c = null, m = f.sel ? 1e8 : most(f) + 20, i, j, q, k, s; f.at1 = null;
    for (i = 0; i < f.K.length; i++) {
      k = f.K[i]; if (k.s - 30 >= m) break; s = k.s;
      for (j = 0; j < L.length && s < m; j++) { q = L[j].at1; if (!q) continue; if (cut(k.b, q.b, 5)) { s = 1e9; break; } if (cut(k.l, q.b, 3)) s += 1300; if (cut(k.b, q.l, 3)) s += 1300; if (cut(k.l, q.l, 1)) s += 90; if (Math.abs(q.y - k.y) < 0.5 && Math.abs(q.x - k.x) < 420) s -= 6; }
      if (s < m) { m = s; c = k; }
    }
    f.at1 = c; f.cost = c ? m : most(f) + 240;
  }
  // First each flag in turn, then many small trials with a falling readiness to accept a worse one (always the same ones, so the same view gives the same places)
  function pair(a, b) { if (!a || !b) return 0; if (cut(a.b, b.b, 5)) return 5000; var s = 0; if (cut(a.l, b.b, 3)) s += 1300; if (cut(b.l, a.b, 3)) s += 1300; if (cut(a.l, b.l, 1)) s += 90; if (Math.abs(a.y - b.y) < 0.5 && Math.abs(a.x - b.x) < 420) s -= 6; return s; }
  function own(f, k) { return k ? k.s : most(f) + 240 + (f.sel ? 1e6 : f.status === 'alarm' ? 300 : 0) - 15 * L.indexOf(f); }
  function around(f, k, j) { var s = own(f, k), n; for (n = 0; n < L.length; n++) if (n !== j) s += pair(k, L[n].at1); return s; }
  function sum() { var t = 0, a, b; for (a = 0; a < L.length; a++) { t += own(L[a], L[a].at1); for (b = 0; b < a; b++) t += pair(L[a].at1, L[b].at1); } return t; }
  function hold() { return L.map(function (f) { return f.at1; }); }
  function back(a) { L.forEach(function (f, n) { f.at1 = a[n]; }); }
  var total = 0, seed = 7, N1 = L.length > 1 ? (effort || 420) * L.length : 0, N2 = N1 / 5; function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
  todo.push(function () { L.forEach(function (f) { f.at1 = null; }); for (var n = 0; n < 3; n++) L.forEach(choose); bc = total = sum(); best = hold(); });
  function trial(i) { var j = Math.floor(rnd() * L.length) % L.length, g = L[j], r = rnd(), T = 70 * Math.pow(0.02, i / N1); if (!g.K.length) return; var k = g.K[Math.floor(r * r * r * g.K.length) % g.K.length], was = around(g, g.at1, j), now = around(g, k, j); if (now < was || rnd() < Math.exp((was - now) / T)) { g.at1 = k; total += now - was; if (total < bc - 0.01) { bc = total; best = hold(); } } }
  // a push: one flag takes a good spot, those in its way find new ones
  function push(i) {
    var g = L[Math.floor(rnd() * L.length) % L.length], r = rnd(); if (!g.K.length) return; var k = g.K[Math.floor(r * r * r * Math.min(160, g.K.length)) % g.K.length]; if (k === g.at1) return;
    var old = hold(), out = L.filter(function (f) { return f !== g && f.at1 && pair(k, f.at1) > 400; }); g.at1 = k; out.forEach(function (f) { f.at1 = null; }); out.forEach(choose); var now = sum();
    if (now < total || rnd() < Math.exp((total - now) / (120 * (1 - i / N2) + 1))) { total = now; if (now < bc - 0.01) { bc = now; best = hold(); } } else back(old);
  }
  function chunk(from, to, f) { todo.push(function () { for (var i = from; i < to; i++) f(i); }); }
  for (i = 0; i < N1; i += 800) chunk(i, Math.min(N1, i + 800), trial);
  todo.push(function () { back(best); total = bc; }); for (i = 0; i < N2; i += 15) chunk(i, Math.min(N2, i + 15), push);
  // last: from the best places found, each flag in turn to its best one
  todo.push(function () { back(best); for (var n = 0; n < 4; n++) { L.forEach(function (f) { f.at1 = null; choose(f); }); var now = sum(); if (now < bc - 0.01) { bc = now; best = hold(); } } });
  todo.push(function () { list.cost = bc; list.forEach(function (f) { f.ok = false; }); L.forEach(function (f, i) { var k = best && best[i]; f.K = null; f.at1 = null; if (k) { f.ok = true; f.x = k.x; f.y = k.y; f.way = k.way; f.b = k.b; f.l = k.l; } }); });
  var at = 0; return function (ms) { var t = nowMs(); while (at < todo.length) { todo[at++](); if (at < todo.length && nowMs() - t > ms) return false; } return true; };
}
// an opened flag at the edge of the picture: level from its side, then upright to the dot at its item
function bent(f) { var x1 = f.x + f.w, y1 = f.y + f.h, x = f.px, y = f.py; if (x > f.x && x < x1 && y > f.y && y < y1) return 'M' + r1(x) + ' ' + r1(y); if (x > f.x + 4 && x < x1 - 4) return 'M' + r1(x) + ' ' + r1(y) + 'V' + r1(y < f.y ? f.y : y1); var yy = 'V' + r1(clamp(y, f.y + 12, y1 - 12)); return 'M' + r1(x) + ' ' + r1(y) + yy + 'H' + r1(x < f.x ? f.x : x1) + 'H' + r1(x) + 'V' + r1(y); }      // there and back, so that nothing between is filled
function leaders(list) { var a = '', s = ''; list.forEach(function (f) { if (!f.ok) return; var l = f.l, q = (f.way === 'n' ? bent(f) : 'M' + r1(l.x0) + ' ' + r1(l.y0) + 'L' + r1(l.x1) + ' ' + r1(l.y1)) + 'M' + r1(f.px - 2.4) + ' ' + r1(f.py) + 'a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0'; if (f.sel) s += q; else a += q; }); return [['p', a || 'M0 0', FRAME, FRAME, 1], ['p', s || 'M0 0', rigView().COLOURS.selected.light, rigView().COLOURS.selected.light, 1.2]]; }

// the valve of the P&ID as a small round sign: hollow and green = open, full and red = shut, with a bar = neither ('part'), grey = not known. Shapes from the corner of a box of 2r × 2r
function bow(r, st, col) { var k = r / 11.5, c = col || (st === 'open' ? '#1f8a4c' : st === 'shut' ? '#c0222b' : st === 'part' ? '#9a5b00' : '#6d767d'), x = function (v) { return r1(r + v * k); }, d = 'M' + x(-6.5) + ' ' + x(-4.5) + 'V' + x(4.5) + 'L' + x(6.5) + ' ' + x(-4.5) + 'V' + x(4.5) + 'Z', o = r1(r * 2 - 1), q = r1(r - 1); return [['p', 'M1 ' + r1(r) + 'a' + q + ' ' + q + ' 0 1 0 ' + r1(2 * (r - 1)) + ' 0a' + q + ' ' + q + ' 0 1 0 ' + r1(-2 * (r - 1)) + ' 0Z', '#ffffff', c, 2 * k], ['p', d, st === 'shut' ? c : '', c, 2 * k]].concat(st === 'part' ? [['p', 'M' + r1(r) + ' ' + x(-7) + 'V' + x(7), '', c, 2 * k]] : []); }
// The cube: which side of the spread faces the viewer. Six faces with their own directions of writing, so no word is ever mirrored
var FACES = [['TOP', Y, X, Z, 'plan', '#fbfcfc'], ['FRONT', Z, X, NY, 'front', '#e3e7ea'], ['BACK', NZ, NX, NY, 'back', '#e3e7ea'], ['RIGHT', X, NZ, NY, 'right', '#d0d6da'], ['LEFT', NX, Z, NY, 'left', '#d0d6da']];
function cube(az, el, cx, cy, s, axes) {
  var b = basis(az, el), out = []; function P(q) { return [cx + dot(q, b.x) * s, cy - dot(q, b.y) * s]; }
  FACES.forEach(function (f) { if (dot(f[1], b.z) < 0.03) return; var o = add(add(mul(f[1], 0.5), f[2], -0.5), f[3], -0.5), a = P(o), u = P(add(o, f[2])), v = P(add(o, f[3])), w = P(add(add(o, f[2]), f[3])), U = [(u[0] - a[0]) / 100, (u[1] - a[1]) / 100], W = [(v[0] - a[0]) / 100, (v[1] - a[1]) / 100], m = [U[0], U[1], W[0], W[1], (a[0] + w[0]) / 2, (a[1] + w[1]) / 2];
    out.push(['p', 'M' + [a, u, w, v].map(function (q) { return r1(q[0]) + ' ' + r1(q[1]); }).join('L') + 'Z', f[5], FRAME, 1.2, f[4]]); if (dot(f[1], b.z) > 0.18) var fs = f[0] === 'TOP' ? 38 : f[0].length > 4 ? 28.4 : 31; out.push(['m', m, 0, fs * 0.35, f[0], fs, 600, INK, f[4]]); });
  if (axes) [[X, '#a35a00', 'X'], [NZ, '#3b7d4c', 'Y'], [Y, '#2f5f9e', 'Z']].forEach(function (q) { var p = [dot(q[0], b.x) * s * 0.75, -dot(q[0], b.y) * s * 0.75], L = Math.sqrt(p[0] * p[0] + p[1] * p[1]), n, y = cy + s * 2.15; if (L < 6) return; n = [p[0] / L, p[1] / L]; out.push(['p', 'M' + r1(cx) + ' ' + r1(y) + 'l' + r1(p[0]) + ' ' + r1(p[1]), '', q[1], 2]); out.push(['p', 'M' + [[p[0] + n[0] * 8, p[1] + n[1] * 8], [p[0] - n[1] * 3.6, p[1] + n[0] * 3.6], [p[0] + n[1] * 3.6, p[1] - n[0] * 3.6]].map(function (k) { return r1(cx + k[0]) + ' ' + r1(y + k[1]); }).join('L') + 'Z', q[1], '', 0]); out.push(['t', r1(cx + p[0] + n[0] * 17), r1(y + p[1] + n[1] * 17 + 4.5), q[2], 12.5, 600, INK, 'middle']); });
  return out;
}
// The legend of the picture itself: the services that are there, and the signs
var SAYS = 'Representative equipment, piping enlarged and distances compressed for clarity';
// What the user must know about the picture: in the spread but without a shape here, else that sizes are not to scale
function missing(view) { return Object.keys(view.items).filter(function (k) { return view.items[k].draw !== 'absent' && !lay(view).place[k]; }).map(function (k) { return rigView().TABLE.items[k].tag; }); }
function remark(view) { var m = view ? missing(view) : []; return m.length ? 'Not in this picture: ' + m.join(', ') : (view && view.src === 'none' ? 'No data yet. ' : '') + SAYS; }
function services(view) { var S = rigView().COLOURS.services, seen = {}; routes(view).forEach(function (q) { q[0].split(' ').forEach(function (k) { if (view.lines[k]) seen[view.lines[k].service] = 1; }); }); return Object.keys(S).filter(function (k) { return seen[k]; }).map(function (k) { return { label: S[k].label, color: S[k].light }; }); }
// signs that are explained only where they can be seen: hydrates while they can form, the edge of a moving valve while there are valves that move
function signsOf(view) { var a = [], hyd = Object.keys(view.runs).some(function (k) { return view.runs[k].hyd; }) || Object.keys(view.items).some(function (k) { return view.items[k].hyd || view.items[k].status === 'hyd'; }); if (view.src === 'sim') a.push({ label: 'Violet edge: valve moving', sign: '▣' }); if (hyd) a.push({ label: 'Hydrates can form', sign: '❄' }); return a; }
function legendDraw(view, o, x, y, k) {
  var D = [], row = Math.round(17 * k), fs = Math.max(11.2, 11.5 * k), C = rigView().COLOURS, w = 34 * k, yy = y + 8 * k, right = 0, list = services(view), mode = o.overlay && o.overlay !== 'phase' ? o.overlay : '';
  function name(t, bold) { D.push(['t', bold ? x : x + w + 9 * k, yy + fs * 0.36, t, fs, bold ? 600 : 400, INK, 'start']); right = Math.max(right, (bold ? 0 : w + 9 * k) + t.length * fs * 0.55); }
  function bar(c, c2) { D.push(['r', x, yy - 3 * k, w, 6 * k, c, '#20262b', 0.8]); if (c2) D.push(['r', x + w / 2, yy - 3 * k, w / 2, 6 * k, c2, '#20262b', 0.8]); }
  if (mode) { var l = legend(view, o); name(l.title, true); yy += row; var wide = 225 * Math.max(k, fs / 11.5), half = function (t) { return t.length * fs * 0.27 + 3; }, last = x + 2 * half(l.minText), most = mode === 'erosion' ? '' : l.maxText, end = x + wide - 2 * half(most);      // 120 % is only where the colours end
   
    l.stops.slice(0, -1).forEach(function (s, i) { var n = 6, j, d = (l.stops[i + 1].t - s.t) / n; if (d > 0) for (j = 0; j < n; j++) D.push(['r', x + (s.t + d * j) * wide, yy - 4 * k, d * wide + 0.6, 8 * k, rigView().scaleColour(mode, s.t + d * (j + 0.5)), '', 0]); });
    l.marks.forEach(function (m) { var q = x + m[0] * wide, h = half(m[1]); D.push(['p', 'M' + r1(q) + ' ' + r1(yy - 5.5 * k) + 'v' + r1(11 * k), '', INK, 1.2]); if (q - h > last && q + h < end) { last = q + h; D.push(['t', q, yy + row + fs * 0.2, m[1], fs, 400, INK, 'middle']); } });
    yy += row; D.push(['t', x, yy + fs * 0.2, l.minText, fs, 400, INK, 'start'], ['t', x + wide, yy + fs * 0.2, most, fs, 400, INK, 'end']); right = Math.max(right, wide + 6); yy += row; }
  else { name('Pipe service', true); yy += row; list.forEach(function (s) { bar(s.color); name(s.label); yy += row; }); }
  if (mode) bar('rgb(' + mixW(rgb(C.unknown.light), 0.5) + ')'); else bar('rgb(' + mixW(rgb(C.services.well.light), 0.56) + ')', 'rgb(' + mixW(rgb(C.services.liquids.light), 0.56) + ')'); name('Pale: no flow now'); yy += row;
  if (view.src === 'live') { bar('rgb(' + mixW(rgb(C.unknown.light), 0.45) + ')'); name('Grey: not measured'); yy += row; }
  D.push(['p', 'M' + (x + 8 * k) + ' ' + (yy - 5 * k) + 'v' + 10 * k + 'l' + 9 * k + ' ' + -5 * k + 'l' + 9 * k + ' ' + 5 * k + 'v' + -10 * k + 'l' + -9 * k + ' ' + 5 * k + 'Z', C.valve.shut.light, '', 0]); name('Dark valve: shut'); yy += row;
  D.push(['p', 'M' + (x + 5 * k) + ' ' + yy + 'h' + 15 * k, '', INK, 1.6 * k], ['p', 'M' + (x + 28 * k) + ' ' + yy + 'l' + -9 * k + ' ' + -3.6 * k + 'v' + 7.2 * k + 'Z', INK, '', 0]); name('Flow direction'); yy += row;
  signsOf(view).forEach(function (s) { if (s.sign === '❄') D.push(['t', x + 16 * k, yy + fs * 0.4, '❄', fs * 1.15, 600, C.states.hyd.light.line, 'middle']); else D.push(['r', x + 8 * k, yy - 4.5 * k, 18 * k, 9 * k, '#aab2b8', C.states.event.light.line, 2.6 * k]); name(s.label); yy += row; });
  if (o.section) { D.push(['p', 'M' + (x + 5 * k) + ' ' + yy + 'h' + 24 * k, '', INK, 2 * k]); name('Line in a vessel: trip level'); yy += row; }
  return { draw: D, box: { x0: x - 4, y0: y - 4, x1: x + right + 4, y1: yy - row / 2 + 4 } };
}
// the corner for the legend: top left, or, when the drawing stands there, the one of the other two that is freer. r = room of the picture, low = height taken at the bottom right
// mind: what it must not stand on although it is not in C (the flame)
function legendSpot(view, o, C, r, k, low, mind) {
  function on(x0, y0, x1, y1) { return covered(C, x0, y0, x1, y1) + ((mind || []).some(function (q) { return cut({ x0: x0, y0: y0, x1: x1, y1: y1 }, q, 0); }) ? 60 : 0); }
  var a = legendDraw(view, o, r.x0 + 14, r.y0 + 12, k), w = a.box.x1 - a.box.x0, h = a.box.y1 - a.box.y0, n = C ? on(a.box.x0, a.box.y0, a.box.x1, a.box.y1) : 0; if (!n) return a;
  [[r.x0 + 14, r.y1 - h - 4], [r.x1 - w - 6, r.y1 - h - low]].forEach(function (q) { var m = on(q[0] - 4, q[1] - 4, q[0] + w, q[1] + h); if (m < n * 0.5) { n = m; a = legendDraw(view, o, q[0], q[1], k); } }); a.over = n > 0; return a;
}
// min and max are the numbers themselves in the unit of the page (o.units.conv), never read back from a text
function legend(view, o) {
  var R = rigView(), mode = o.overlay || 'phase', S = R.COLOURS.scales[mode], out = { mode: mode, min: 0, max: 0, unit: '', stops: [], services: services(view), signs: [{ label: 'Pale: no flow now', sign: 'pale' }, { label: 'Dark valve: shut', sign: 'dark' }, { label: 'Flow direction', sign: '→' }].concat(signsOf(view)), title: 'Pipe service', minText: '', maxText: '', marks: [], note: remark(view) };
  if (!S) return out; var K = R.scaleKey(view, mode, o), r = K.r, cat = K.cat;
  out.stops = S.map(function (q) { return { t: q[0], color: q[1] }; }); out.title = K.title; out.marks = K.marks; out.minText = K.min; out.maxText = K.max || (r ? o.fmt(r[1], cat) : '');
  function num(v) { var q = o.units && o.units.conv ? o.units.conv(v, cat) : null; return q && isFinite(q.value) ? q.value : v; }
  if (r) { out.min = num(r[0]); out.max = num(r[1]); out.unit = o.fmtParts(r[1], cat).u; }
  return out;
}

// ═══ 9 Two painters for the same shapes ═════════════════════════════════
var NS = 'http:' + '//www' + '.w3.org/2000/svg', KIND = { r: 'rect', t: 'text', p: 'path', m: 'text', b: 'g' };
function put(e, k, v) { v = String(v); if (e['_' + k] !== v) { e['_' + k] = v; e.setAttribute(k, v); } }
function word(e, t) { if (!e.firstChild) e.appendChild(e.ownerDocument.createTextNode(t)); else if (e.firstChild.nodeValue !== t) e.firstChild.nodeValue = t; }
// on the page: elements are kept and only what differs is written
function svgPaint(g, D) {
  var doc = g.ownerDocument, N = g._n || (g._n = []), i;
  for (i = 0; i < D.length; i++) {
    var d = D[i], e = N[i]; if (!e || e._k !== d[0]) { var n = doc.createElementNS(NS, KIND[d[0]]); n._k = d[0]; if (e) g.replaceChild(n, e); else g.appendChild(n); N[i] = e = n; if (d[0] === 'b') { e.appendChild(doc.createElementNS(NS, 'rect')); e.appendChild(doc.createElementNS(NS, 'text')); } }
    if (d[0] === 'r') { put(e, 'x', r1(d[1])); put(e, 'y', r1(d[2])); put(e, 'width', r1(d[3])); put(e, 'height', r1(d[4])); put(e, 'fill', d[5] || 'none'); put(e, 'stroke', d[6] || 'none'); if (d[6]) put(e, 'stroke-width', d[7]); }
    else if (d[0] === 't') { put(e, 'x', r1(d[1])); put(e, 'y', r1(d[2])); put(e, 'font-size', r1(d[4])); put(e, 'font-weight', d[5]); put(e, 'fill', d[6]); put(e, 'text-anchor', d[7]); word(e, d[3]); }
    else if (d[0] === 'm') { put(e, 'transform', 'matrix(' + d[1].map(function (v) { return Math.round(v * 1e4) / 1e4; }).join() + ')'); put(e, 'x', d[2]); put(e, 'y', d[3]); put(e, 'font-size', d[5]); put(e, 'font-weight', d[6]); put(e, 'fill', d[7]); put(e, 'text-anchor', 'middle'); put(e, 'data-wsv', d[8]); put(e, 'pointer-events', 'none'); word(e, d[4]); }
    else if (d[0] === 'p') { put(e, 'd', d[1]); put(e, 'fill', d[2] || 'none'); put(e, 'stroke', d[3] || 'none'); if (d[3]) put(e, 'stroke-width', d[4]); if (d[5]) put(e, 'data-wsv', d[5]); }
    else { var a = e.firstChild, b = e.lastChild; put(e, 'data-wsv', d[8] || 'esd'); if (d[8]) { put(e, 'role', 'button'); put(e, 'tabindex', 0); put(e, 'aria-label', d[6]); } put(a, 'x', r1(d[1])); put(a, 'y', d[2]); put(a, 'width', r1(d[3])); put(a, 'height', r1(d[4])); put(a, 'rx', 3); put(a, 'fill', '#ffffff'); put(a, 'stroke', d[5]); put(a, 'stroke-width', 1.3); put(b, 'x', r1(d[1] + d[3] / 2)); put(b, 'y', r1(d[2] + d[4] / 2 + d[7] * 0.36)); put(b, 'font-size', d[7]); put(b, 'font-weight', 600); put(b, 'fill', d[5]); put(b, 'text-anchor', 'middle'); word(b, d[6]); }
  }
  while (N.length > D.length) g.removeChild(N.pop());
}
// in the report picture
function inkPaint(x, D, dx, dy) {
  x.save(); x.translate(dx || 0, dy || 0);
  D.forEach(function (d) {
    if (d[0] === 'r') { if (d[5]) { x.fillStyle = d[5]; x.fillRect(d[1], d[2], d[3], d[4]); } if (d[6]) { x.strokeStyle = d[6]; x.lineWidth = d[7]; x.strokeRect(d[1], d[2], d[3], d[4]); } }
    else if (d[0] === 't') { x.fillStyle = d[6]; x.font = d[5] + ' ' + d[4] + 'px ' + FONT; x.textAlign = d[7] === 'middle' ? 'center' : d[7] === 'end' ? 'right' : 'left'; x.fillText(d[3], d[1], d[2]); }
    else if (d[0] === 'p') { if (typeof G.Path2D !== 'function') return; var p = new G.Path2D(d[1]); if (d[2]) { x.fillStyle = d[2]; x.fill(p); } if (d[3]) { x.strokeStyle = d[3]; x.lineWidth = d[4]; x.lineJoin = 'round'; x.stroke(p); } }
    else if (d[0] === 'm') { x.save(); x.transform.apply(x, d[1]); x.fillStyle = d[7]; x.font = d[6] + ' ' + d[5] + 'px ' + FONT; x.textAlign = 'center'; x.fillText(d[4], d[2], d[3]); x.restore(); }
  });
  x.restore();
}

// ═══ 10 The scene on the graphics card ══════════════════════════════════
var ARROW_MAX = 40, TABLE = 1024, SUN = [7.3, 43.9];                                      // parts at most; where the light stands: degrees beside the viewer, height above the ground. It goes with the viewer, so no side is ever dark
// does this arrow stand: where the line flows; a look may say otherwise (way: false = none, or a function(line ids, view, flows) → true | false | undefined = as it flows)
function arrowOn(view, q, way) { var ids = q[0].split(' ').filter(function (l) { return view.lines[l]; }), on = ids.some(function (l) { return view.lines[l].st === 'flow'; }), r; if (way === false) return false; if (typeof way !== 'function') return on; r = way(ids, view, on); return r === undefined ? on : !!r; }
var GLSL = 'vec3 lin(vec3 c){ return mix(c/12.92, pow((c+0.055)/1.055, vec3(2.4)), step(0.04045,c)); } vec3 enc(vec3 c){ c = clamp(c,0.0,1.0); return mix(c*12.92, 1.055*pow(c,vec3(1.0/2.4))-0.055, step(0.0031308,c)); }\n';
// how a look colours the solid shapes: the same light, but the table also says how much is seen of a part. uP 0: uE = direction to the viewer (drawing), 1: uE = the eye (perspective)
var LOOKV = 'attribute float aId; uniform sampler2D uT; uniform vec3 uL, uE; uniform float uP; varying vec4 vC; void main(){ vec4 t = texelFetch(uT, ivec2(int(aId+0.5),0), 0); vec3 light = mix(vec3(0.3372,0.3712,0.4020), vec3(1.0), normal.y*0.5+0.5)*0.6366 + 0.4934*max(dot(normal,uL),0.0); vC = vec4(lin(t.rgb)*light, t.a);';
var SOLIDL = LOOKV + ' gl_Position = t.a < 0.996 ? vec4(2.0,2.0,2.0,1.0) : projectionMatrix*viewMatrix*vec4(position,1.0); }',
  GLASSL = LOOKV + ' vec3 e = normalize(mix(uE, uE-position, uP)); float r = 1.0-abs(dot(normal,e)); vC.a = min(1.0, t.a+(1.0-t.a)*0.55*r*r*r); gl_Position = t.a > 0.996 || t.a < 0.006 ? vec4(2.0,2.0,2.0,1.0) : projectionMatrix*viewMatrix*vec4(position,1.0); }';
function Scene(THREE, canvas, look) {
  var self = this, U = { uT: { value: null }, uL: { value: new THREE.Vector3(0, 1, 0) }, uR: { value: new THREE.Vector2(1, 1) }, uK: { value: 1 }, uB: { value: 0.0004 }, uS: { value: 40 }, uX: { value: new THREE.Vector3() }, uY: { value: new THREE.Vector3() } };
  this.THREE = THREE; this.U = U; this.n = look ? 2 * TABLE : TABLE; this.data = new Uint8Array(this.n * 2 * 4); if (look) { U.uE = { value: new THREE.Vector3(0, 0, 1) }; U.uP = { value: 0 }; }
  var r = this.r = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'default' }); r.setClearColor(0xffffff, 0); r.info.autoReset = false;
  var t = this.table = new THREE.DataTexture(this.data, this.n, 2, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; U.uT.value = t;
  this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 140); this.cam.matrixAutoUpdate = false; this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false;
  var solid = this.solid = new THREE.ShaderMaterial({ uniforms: U, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    vertexShader: GLSL + (look ? SOLIDL : 'attribute float aId; uniform sampler2D uT; uniform vec3 uL; varying vec3 vC; void main(){ vec4 t = texelFetch(uT, ivec2(int(aId+0.5),0), 0); vec3 light = mix(vec3(0.3372,0.3712,0.4020), vec3(1.0), normal.y*0.5+0.5)*0.6366 + 0.4934*max(dot(normal,uL),0.0); vC = lin(t.rgb)*light; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }'),
    fragmentShader: GLSL + (look ? 'varying vec4 vC; void main(){ gl_FragColor = vec4(enc(vC.rgb),1.0); }' : 'varying vec3 vC; void main(){ gl_FragColor = vec4(enc(vC),1.0); }') });
  this.glass = look ? new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, vertexShader: GLSL + GLASSL, fragmentShader: GLSL + 'varying vec4 vC; void main(){ gl_FragColor = vec4(enc(vC.rgb),vC.a); }' }) : null;
  var line = this.line = new THREE.ShaderMaterial({ uniforms: U, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 sA; attribute vec3 sB; attribute float aId; uniform sampler2D uT; uniform vec2 uR; uniform float uK, uB; varying vec3 vC; void main(){ vec4 t = texelFetch(uT, ivec2(int(aId+0.5),1), 0); vC = t.rgb; vec4 a = projectionMatrix*viewMatrix*vec4(sA,1.0), b = projectionMatrix*viewMatrix*vec4(sB,1.0); vec2 d = (b.xy-a.xy)*uR; float L = length(d); d = L > 0.0001 ? d/L : vec2(1.0,0.0); vec4 p = position.x < 0.5 ? a : b; p.xy += (vec2(-d.y,d.x)*position.y + d*(position.x*2.0-1.0)*0.8)*(t.a*4.25*uK)/uR; p.z -= uB; gl_Position = p; }',
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC,1.0); }' });
  var quad = new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]);
  this.quad = quad; this.group = [];
  this.solidMesh = null; this.liveMesh = null;
  // lines: one buffer, written again for every view
  var g = this.lineGeo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; this.lines = new THREE.Mesh(g, line); this.lines.frustumCulled = false; this.lines.renderOrder = 5; this.scene.add(this.lines);
  // arrows: a flat arrow of fixed size on the screen beside its pipe
  var ag = this.arrowGeo = new THREE.InstancedBufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-13, -0.9, 0, 5, -0.9, 0, 5, 0.9, 0, -13, 0.9, 0, 14, 0, 0, 4, 4.2, 0, 4, -4.2, 0]), 3)); ag.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6]); ag.instanceCount = 0;
  this.arrowAt = new THREE.InstancedBufferAttribute(new Float32Array(ARROW_MAX * 7), 7); ag.setAttribute('sA', new THREE.InstancedBufferAttribute(new Float32Array(ARROW_MAX * 3), 3)); ag.setAttribute('sB', new THREE.InstancedBufferAttribute(new Float32Array(ARROW_MAX * 3), 3)); ag.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(ARROW_MAX), 1));
  this.arrow = new THREE.ShaderMaterial({ uniforms: U, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 sA; attribute vec3 sB; attribute float aR; uniform vec2 uR; uniform float uK, uS; uniform vec3 uX, uY; void main(){ float R = abs(aR), Q = step(5.0,R); R -= 10.0*Q; vec2 d = vec2(dot(sB,uX), dot(sB,uY)); float L = length(d); d = L > 0.001 ? d/L : vec2(1.0,0.0); vec2 n = vec2(-d.y,d.x); if (n.y < -0.05 || (abs(n.y) <= 0.05 && n.x < 0.0)) n = -n; if (aR < 0.0) n = -n; vec4 p = projectionMatrix*viewMatrix*vec4(sA,1.0); p.xy += (n*(R*uS + mix(6.5,3.4,Q)*uK) + (d*position.x + vec2(-d.y,d.x)*position.y)*uK*clamp(R*14.0,0.62,1.0))*2.0/uR; p.z -= R*0.018; gl_Position = L < 0.25 ? vec4(2.0,2.0,2.0,1.0) : p; }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.078,0.098,0.114,1.0); }' });
  this.arrows = new THREE.Mesh(ag, this.arrow); this.arrows.frustumCulled = false; this.arrows.renderOrder = 7; this.scene.add(this.arrows);
}
Scene.prototype = {
  // the fixed shapes: geometry, plates with letters, shadow
  fixed: function (m, view, doc, cut) {
    var T = this.THREE, g = new T.BufferGeometry(), self = this; if (m.parts.length > this.n - 80) throw new Error('too many parts');
    this.drop('solidMesh'); this.drop('signs'); this.drop('shade'); this.drop('cast'); this.shape = null;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(m.P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(m.N), 3)); g.setAttribute('aId', new T.BufferAttribute(new Float32Array(m.D), 1)); g.setIndex(new T.BufferAttribute(new Uint32Array(m.I), 1));
    var q = this.solidMesh = new T.Mesh(g, this.solid); q.frustumCulled = false; this.scene.add(q); this.pane('glassMesh', g, m);
    if (m.parts.some(function (p) { return p.shadow === false; })) { var J = []; m.parts.forEach(function (p) { if (p.shadow !== false) for (var i = p.i0; i < p.i1; i++) J.push(m.I[i]); }); this.shape = new T.BufferGeometry(); this.shape.setAttribute('position', g.attributes.position); this.shape.setIndex(new T.BufferAttribute(new Uint32Array(J), 1)); }      // a line painted on the ground throws none
    var list = lay(view).signs.filter(function (s) { return view.items[s[0]].draw !== 'absent' && !(m.bare && m.bare[s[0]]) && !(m.noPlate && m.noPlate(s[0])); }).map(function (s) { if (s[0] === 'heater' && typeof cut === 'function' && cut('heater') && view.items.heater.draw === 'in') return [s[0], s[1], [-1.4, 2.6, 0.012], [0.6, 0.19]]; if (!cutAt(cut, s[0]) || !SECT[s[0]] || view.items[s[0]].draw !== 'in') return s; var a = s[2], x = s[0] === 'surge' ? 10.2 : 10.2 + SIDE; return s[0] === 'separator' ? [s[0], s[1], [4.6, 2.62, 0.03], [0.76, 0.24]] : s[0] === 'gauge' ? [s[0], s[1], [a[0], 2.52, a[2]], s[3]] : [s[0], s[1], [x + (s[1] === 'A' ? -0.55 : 0.55), 4.72, 4.03], s[3]]; }), c = doc.createElement('canvas'), cw = 256, ch = 128, P = [], UV = [], I = []; c.width = cw * 4; c.height = ch * Math.ceil(list.length / 4); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    list.forEach(function (s, i) { var cx = (i % 4) * cw, cy = Math.floor(i / 4) * ch, k = Math.min((cw - 8) / s[3][0], (ch - 8) / s[3][1]), w = s[3][0] * k, h = s[3][1] * k, f = h * (s[1].length > 2 ? 0.74 : 0.82); x.fillStyle = view.items[s[0]].draw === 'in' ? INK : '#8b959d'; x.font = '700 ' + f + 'px ' + FONT; var tw = x.measureText(s[1]).width; if (tw > w * 0.9) { f *= w * 0.9 / tw; x.font = '700 ' + f + 'px ' + FONT; } x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s[1], cx + cw / 2, cy + ch / 2 + f * 0.04);
      var a = s[2], u0 = (cx + (cw - w) / 2) / c.width, u1 = (cx + (cw + w) / 2) / c.width, v0 = 1 - (cy + (ch + h) / 2) / c.height, v1 = 1 - (cy + (ch - h) / 2) / c.height, b = P.length / 3; P.push(a[0] - s[3][0] / 2, a[1] - s[3][1] / 2, a[2], a[0] + s[3][0] / 2, a[1] - s[3][1] / 2, a[2], a[0] + s[3][0] / 2, a[1] + s[3][1] / 2, a[2], a[0] - s[3][0] / 2, a[1] + s[3][1] / 2, a[2]); UV.push(u0, v0, u1, v0, u1, v1, u0, v1); I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    var t = new T.CanvasTexture(c); t.anisotropy = 4; var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); sg.setAttribute('uv', new T.BufferAttribute(new Float32Array(UV), 2)); sg.setIndex(I);
    var sm = new T.ShaderMaterial({ uniforms: { t: { value: t } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor = vec4(texture2D(t,u).rgb,1.0); }' }); this.signs = new T.Mesh(sg, sm); this.signs.frustumCulled = false; this.signs._t = [t]; this.signs._of = list.map(function (s) { return s[0]; }); this.scene.add(this.signs);
  },
  // soft shadow where things stand on the ground: a height picture from above, blurred, laid under the spread. Made once
  // sun (perspective only) = the direction to the light: the shadow it throws on the ground, as a second sheet (cast)
  shadow: function (sun) {
    var T = this.THREE, r = this.r, x0 = -20, x1 = sun ? 37 : 31, z0 = sun ? -19 : -10, z1 = 11, w = 1024, h = Math.round(w * (z1 - z0) / (x1 - x0)), top = new T.OrthographicCamera(x0, x1, -z0, -z1, 0.1, 40), o = { depthBuffer: false }, a = new T.WebGLRenderTarget(w, h, o), b = new T.WebGLRenderTarget(w, h, o), s = new T.Scene(), qs = new T.Scene(), qc = new T.Camera(), old = r.getClearAlpha();
    top.position.set(0, 20, 0); top.up.set(0, 0, -1); top.lookAt(0, 0, 0); top.updateMatrixWorld();
    var hm = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: sun ? 'varying float y; void main(){ y = position.y; vec3 q = position; q.xz -= vec2(' + (sun[0] / sun[1]).toFixed(5) + ',' + (sun[2] / sun[1]).toFixed(5) + ')*max(y,0.0); gl_Position = projectionMatrix*viewMatrix*vec4(q,1.0); }' : 'varying float y; void main(){ y = position.y; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }', fragmentShader: sun ? 'void main(){ gl_FragColor = vec4(1.0); }' : 'varying float y; void main(){ gl_FragColor = vec4(vec3(1.0), exp(-max(y,0.0)/1.7)); }', blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false });
    var hx = new T.Mesh(this.shape || this.solidMesh.geometry, hm); hx.frustumCulled = false; s.add(hx); r.setClearAlpha(0); r.setRenderTarget(a); r.clear(); r.render(s, top);
    var bl = new T.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new T.Vector2() } }, depthTest: false, depthWrite: false, blending: T.NoBlending, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy,0.0,1.0); }', fragmentShader: 'uniform sampler2D t; uniform vec2 d; varying vec2 u; void main(){ float s=0.0,w=0.0; for(int i=-8;i<=8;i++){ float k=exp(-float(i*i)/26.0); s+=k*texture2D(t,u+d*float(i)).a; w+=k; } gl_FragColor=vec4(1.0,1.0,1.0,s/w); }' }), q = new T.Mesh(new T.PlaneGeometry(2, 2), bl); q.frustumCulled = false; qs.add(q);
    (sun ? [0.22] : [0.75, 0.4]).forEach(function (k) { [[k / w, 0], [0, k / h]].forEach(function (d) { bl.uniforms.t.value = a.texture; bl.uniforms.d.value.set(d[0], d[1]); r.setRenderTarget(b); r.clear(); r.render(qs, qc); var c = a; a = b; b = c; }); });
    r.setRenderTarget(null); r.setClearAlpha(old); b.dispose(); hm.dispose(); bl.dispose(); q.geometry.dispose();
    var g = new T.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-PI / 2); g.translate((x0 + x1) / 2, -0.012, (z0 + z1) / 2);
    var m = new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { t: { value: a.texture } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ float a = texture2D(t,u).a*' + (sun ? '0.17' : '0.46') + '; gl_FragColor = vec4(vec3(0.16,0.19,0.22)*a, a); }' });
    q = this[sun ? 'cast' : 'shade'] = new T.Mesh(g, m); q.frustumCulled = false; q.renderOrder = -1; q._t = [a]; this.scene.add(q);
  },
  moving: function (m) { var T = this.THREE; this.drop('glassLive'); this.drop('liveMesh'); if (!m.I.length) return; var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(m.P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(m.N), 3)); g.setAttribute('aId', new T.BufferAttribute(new Float32Array(m.D), 1)); g.setIndex(m.I); this.liveMesh = new T.Mesh(g, this.solid); this.liveMesh.frustumCulled = false; this.scene.add(this.liveMesh); this.pane('glassLive', g, m); },
  // the parts that are glass, drawn after all that is solid: the same corners with an index of their own, written when another part becomes glass (panes, after the table; tables = one for each window)
  pane: function (k, g, m) { if (!this.glass) return; this.drop(k); var T = this.THREE, h = new T.BufferGeometry(), q; ['position', 'normal', 'aId'].forEach(function (a) { h.setAttribute(a, g.attributes[a]); }); h.setIndex(new T.BufferAttribute(new Uint32Array(0), 1)); q = this[k] = new T.Mesh(h, this.glass); q.frustumCulled = false; q.renderOrder = 3; q.visible = false; q._m = { parts: m.parts, I: Uint32Array.from(m.I), sig: '' }; this.scene.add(q); },
  panes: function (tables) { var self = this; ['glassMesh', 'glassLive'].forEach(function (k) { var q = self[k]; if (!q) return; var on = q._m.parts.filter(function (p) { return tables.some(function (d) { var a = d[p.id * 4 + 3]; return a > 1 && a < 254; }); }), sig = on.map(function (p) { return p.id; }).join(); q.visible = on.length > 0; if (sig === q._m.sig) return; q._m.sig = sig; var n = on.reduce(function (s, p) { return s + p.i1 - p.i0; }, 0), I = new Uint32Array(n), at = 0; on.forEach(function (p) { I.set(q._m.I.subarray(p.i0, p.i1), at); at += p.i1 - p.i0; }); q.geometry.setIndex(new self.THREE.BufferAttribute(I, 1)); }); },
  room: function (n) { if (this.buf && this.buf.length >= n * 7) return; var T = this.THREE, g = this.lineGeo; this.buf = new Float32Array(n * 7); if (this.ib) g.dispose(); this.ib = new T.InstancedInterleavedBuffer(this.buf, 7, 1); this.ib.setUsage(T.DynamicDrawUsage); g.setAttribute('sA', new T.InterleavedBufferAttribute(this.ib, 3, 0)); g.setAttribute('sB', new T.InterleavedBufferAttribute(this.ib, 3, 3)); g.setAttribute('aId', new T.InterleavedBufferAttribute(this.ib, 1, 6)); },
  outline: function (sets, z, s) { var n = 0, self = this; sets.forEach(function (E) { n += E.length / 14; }); this.room(n); n = 0; sets.forEach(function (E) { n = edges(E, z, self.buf, n, s); }); this.lineGeo.instanceCount = n; this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, n * 7); this.ib.needsUpdate = true; return n; },
  flow: function (view, way) { var g = this.arrowGeo, a = g.attributes.sA, d = g.attributes.sB, r = g.attributes.aR, n = 0; arrows(view).forEach(function (q) { if (!arrowOn(view, q, way) || n >= ARROW_MAX) return; a.setXYZ(n, q[1][0], q[1][1], q[1][2]); d.setXYZ(n, q[2][0], q[2][1], q[2][2]); r.setX(n, pipeR(wideOf(view, q[0])) * (q[3] || 1) + (q[4] ? 10 * (q[3] || 1) : 0)); n++; }); g.instanceCount = n; a.needsUpdate = d.needsUpdate = r.needsUpdate = true; },
  look: function (cam, w, h) {
    var b = basis(cam.az, cam.el), k = this.cam, hw = w / cam.s / 2, hh = h / cam.s / 2, p = add(cam.c, b.z, 70), U = this.U, l = basis(cam.az + SUN[0], clamp(SUN[1] + (cam.el - 26) * 0.35, 25, 75)).z;
    k.left = -hw; k.right = hw; k.top = hh; k.bottom = -hh; k.updateProjectionMatrix(); k.matrix.set(b.x[0], b.y[0], b.z[0], p[0], b.x[1], b.y[1], b.z[1], p[1], b.x[2], b.y[2], b.z[2], p[2], 0, 0, 0, 1); k.matrixWorld.copy(k.matrix); k.matrixWorldInverse.copy(k.matrixWorld).invert(); k.matrixWorldAutoUpdate = false;
    U.uL.value.set(l[0], l[1], l[2]); U.uR.value.set(w, h); U.uK.value = clamp(cam.s / 43, 0.78, 1.7); U.uS.value = cam.s; U.uX.value.set(b.x[0], b.x[1], b.x[2]); U.uY.value.set(b.y[0], b.y[1], b.y[2]); if (U.uE) { U.uP.value = 0; U.uE.value.set(b.z[0], b.z[1], b.z[2]); }
  },
  // the first use of each kind of shape makes its program: one by one, on a picture of 8 px, so that no step of the mount is long
  warm: function (k) { var a = this.scene.children, v = a.map(function (m) { return m.visible; }); if (!a[k]) return; a.forEach(function (m, i) { m.visible = i === k; }); this.r.setPixelRatio(1); this.r.setSize(8, 8, false); this._w = 0; this.r.render(this.scene, this.cam); a.forEach(function (m, i) { m.visible = v[i]; }); },
  draw: function () { this.r.info.reset(); this.r.render(this.scene, this.cam); },
  drop: function (k) { var m = this[k]; if (!m) return; this.scene.remove(m); m.geometry.dispose(); if (!/^(solidMesh|liveMesh|glassMesh|glassLive)$/.test(k)) m.material.dispose(); (m._t || []).forEach(function (t) { t.dispose(); }); this[k] = null; },
  end: function () { ['glassMesh', 'glassLive', 'solidMesh', 'liveMesh', 'signs', 'shade', 'cast'].forEach(this.drop, this); if (this.shape) this.shape.dispose(); this.lineGeo.dispose(); this.arrowGeo.dispose(); this.solid.dispose(); if (this.glass) this.glass.dispose(); this.line.dispose(); this.arrow.dispose(); this.table.dispose(); this.r.dispose(); try { this.r.forceContextLoss(); } catch (e) {} }
};

// ═══ 11 The picture in its box ══════════════════════════════════════════
function nowMs() { return G.performance && typeof G.performance.now === 'function' ? G.performance.now() : Date.now(); }
function mount(el, o) { return mountWith(el, o, null); }
// The same picture with the look of another view. look = an object of functions, all optional (docs/VIEWS-PLAN.md 4.3); null = the CAD model as it is. Every step of a look is behind "LK &&"
function mountWith(el, o, LK) {
  var doc = el.ownerDocument, R = rigView(), W3 = G.WTS_3d;
  if (!R || !W3 || typeof W3.loadThree !== 'function') return Promise.reject(new Error('the rig view or the 3D library loader is missing'));
  var over = false, paused = false, W = Math.max(0, el.clientWidth), H = Math.max(0, el.clientHeight), ins = o.insets, scene = null, mesh = null, first = null, E0 = null, E1 = null, B = null, P32 = null, I32 = null, FIT = null, view = null, waiting = null, building = false, tops = {}, lib = null;
  var cam = { az: -40, el: 26, s: 20, c: [2, 2, 0] }, fly = null, round = false, moved = false, opening = true, shown = 'overview', set = { select: null, hover: null, overlay: o.overlay, labels: o.labels, fmt: o.fmt, fmtParts: o.fmtParts, units: o.units, legend: LK && LK.legend === false ? false : o.options.legend === undefined ? 'auto' : o.options.legend ? 'asked' : false, section: !LK && o.options.section === true, list: LK ? LK.list !== false : o.options.list !== false }, quality = 'high', wanted = o.quality, calm = o.reducedMotion;
  var tView = -1e9, tText = -1e9, tMove = -1e9, tStats = 0, seen = '', liveSig = '', dirty = true, dView = true, dPaint = true, dFlags = true, dPlace = true, dText = false, bad = 0, max = false, engaged = -1e9, slow = 0, ratio = 0, list = [], T = tier(W, H), L = null, stats = { quality: 'high', drawCalls: 0, triangles: 0, outlines: 0, cpuMs: 0, dpr: 1, lowPerf: false, vsyncCapped: false }, frames = 0, spent = 0, ptr = {}, press = null, lastClick = { t: 0, x: 0, y: 0 }, hintT = 0, keep = {}, dead = null, stands = false, kind = 'mouse', aimed = '', busyMs = 0, tLast = 0, cubeOff = false, told = null, page = 0, tFlash = 0, foot = false;
  try { if (G.matchMedia && G.matchMedia('(pointer:coarse)').matches) kind = 'touch'; } catch (e) {}                       // how large buttons are drawn until the first press says it
  // ── elements ──
  var root = doc.createElement('div'); root.className = 'wsv rp-skip'; root.style.background = 'linear-gradient(#e6e9eb 0,#f4f5f6 46%,#fff 100%)'; root.setAttribute('role', 'group'); root.setAttribute('aria-label', LK && LK.name ? LK.name : 'CAD model of the well test spread');
  var cv = doc.createElement('canvas'); cv.className = 'wts3d-canvas'; cv.tabIndex = 0; cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', (LK && LK.name ? LK.name : 'CAD model') + '. Arrow keys turn it, plus and minus zoom, 0 to 5 go to the views, P goes from pipe to pipe. Tab goes to the flags of the items, Enter there opens the item.'); root.appendChild(cv);
  var svg = doc.createElementNS(NS, 'svg'); svg.setAttribute('class', 'cad-ov'); svg.setAttribute('role', 'group'); svg.setAttribute('aria-label', 'Flags of the items'); root.appendChild(svg);
  function group(c) { var g = doc.createElementNS(NS, 'g'); g.setAttribute('class', c); svg.appendChild(g); return g; }
  var gLeg = group('cad-leg'), gMark = LK && LK.marks ? group('cad-marks') : null, gLine = group('cad-lead'), gFlag = group('cad-flags'), gCube = group('cad-cube'), gSay = group('cad-say'), gOpen = group('cad-open'), gTip = group('cad-tip'); [gLeg, gLine, gCube, gSay, gTip].forEach(function (g) { g.setAttribute('aria-hidden', 'true'); });
  var hint = doc.createElement('div'); hint.className = 'cad-hint'; hint.textContent = 'Click the picture first, or hold Ctrl, to zoom with the wheel'; root.appendChild(hint);
  var speak = doc.createElement('div'); speak.className = 'wsv-say'; speak.setAttribute('role', 'status'); root.appendChild(speak); function tell(t) { word(speak, t); } el.appendChild(root);
  var pen = doc.createElement('canvas').getContext('2d'), wide = {}, car = null, sizer = null;
  function measure(t, size, weight) { var f = weight + ' ' + r1(size) + 'px ' + FONT, k = f + t; if (wide[k] === undefined) { if (Object.keys(wide).length > 1500) wide = {}; pen.font = f; var m = pen.measureText(t.replace(/\d/g, '0')); wide[k] = m && m.width > 0 ? m.width : t.length * size * 0.56; } return wide[k]; }
  // what a look gets to work with
  var API = !LK ? null : { lib: LIB(), view: function () { return view; }, cam: function () { return cam; }, size: function () { return { w: W, h: H }; }, tier: function () { return T; }, set: set, touch: function () { return kind === 'touch'; }, measure: measure, tell: tell,
    parts: function () { return first ? first.parts.concat(first.live || []) : []; }, project: function (p) { return project(cam, W, H, p); }, onTop: function (x, y) { return mesh ? hit(mesh, B, cam, W, H, x, y) : null; },
    // is this place of the spread in sight: nothing stands more than slack metres (0.3) before it
    sees: function (p, slack) { if (!mesh) return true; var q = project(cam, W, H, p), u = under(mesh, B, cam, W, H, q.x, q.y); return !u || u.d < dot(p, basis(cam.az, cam.el).z) + (slack || 0.3); },
    repaint: function () { dPaint = true; if (WAY1 !== undefined && first && !building) { flowing(); } }, live: function () { if (first && !building) moving(); }, refresh: function () { dFlags = true; }, relabel: function () { dFlags = dPlace = true; }, rebuild: function () { if (view) again(); },
    // to a camera of its own ({az, el, s, c}), or so that these items fill the picture
    go: function (c, quick) { if (view && c) { moved = true; round = false; go(c, quick); } }, show: function (ids, az, el) { if (!view) return; var a = clear(); a.y0 += 20; a.y1 -= 10; a.x0 += 10; a.x1 -= 10; moved = true; round = false; go(fitTo(pointsOf(ids), az === undefined ? cam.az : az, el === undefined ? cam.el : el, W, H, a, 150)); } };
  function fitPoints(v) { var ids = LK && LK.fit ? LK.fit(v || view) : null; return ids && ids.length ? pointsOf(ids) : FIT; }
  // the items a look opens, and what else its shapes depend on, as one word: another word = built again
  function cutOf(v) { return LK && LK.section ? function (id) { return LK.section(id, v); } : set.section; }
  function sigOf(v) { return LK ? sectSig(LK.section, v) + '|' + (LK.key ? LK.key(v) : '') : set.section; }
  function heard(d) { if (LK && LK.seen) LK.seen(view, d, API); }                  // the state has changed (d of WTS_simRig.diff, null = all is new): for the panel of the view
  // ── the view ──
  function room(m) { var a = { x0: ins.left + (m || 0), y0: ins.top + (m || 0), x1: W - ins.right - (m || 0), y1: H - ins.bottom - (m || 0) }; if (a.x1 - a.x0 < 60) { a.x0 = 0; a.x1 = W; } if (a.y1 - a.y0 < 60) { a.y0 = 0; a.y1 = H; } return a; }
  function clear(card) { var a = room(8), c = card === false ? null : ins.card; if (c && c.w && c.h) { var L0 = c.x - a.x0, R0 = a.x1 - c.x - c.w, U0 = c.y - a.y0, D0 = a.y1 - c.y - c.h, m = Math.max(L0, R0, U0 * 1.4, D0 * 1.4); if (m === L0) a.x1 = c.x - 8; else if (m === R0) a.x0 = c.x + c.w + 8; else if (m === U0 * 1.4) a.y1 = c.y - 8; else a.y0 = c.y + c.h + 8; } return a; }
  function pointsOf(ids) { var a = []; ids.forEach(function (id) { if (view && view.items[id] && view.items[id].draw === 'absent') return; corners(id, view).forEach(function (p) { a.push(p[0], p[1], p[2]); }); }); return a; }
  function narrow() { var a = room(0); return a.x1 - a.x0 < 1.2 * (a.y1 - a.y0); }
  // on a phone the picture opens on the separator and the tanks, where the readings can be read; Overview and Fit show the whole spread (all = asked for)
  function target(name, all) {
    var q = LK && LK.views && LK.views[name] || VIEWS[name]; if (!q) return null; if (name === 'overview' && opening && !all && T.items === 1 && narrow()) q = LK && LK.views && LK.views.start || VIEWS.start;
    var a = clear(), big = T.rows === 2 ? 1 : 0; if (q.of) { if (legendHere() && a.x1 - a.x0 > 700) a.x0 = Math.max(a.x0, ins.left + 182); a.y0 += T.items > 1 ? 26 + 20 * big : 50; a.y1 -= 16; a.x0 += 10; a.x1 -= 10; return fitTo(pointsOf(q.of), q.az, q.el, W, H, a); }
    // the whole spread: the room of its flags is in the two empty corners; only the tip of the flare needs a little air above
    a.y0 += 4; a.y1 -= 2; if (name !== 'overview') { if (name !== 'iso') { a.x0 += name === 'back' && legendHere() ? 205 : 30;      /* from behind the flare is at the left, where the legend stands */ a.x1 -= 30; a.y0 += 60; a.y1 -= 50; } return fitTo(FIT, q.az, q.el, W, H, a); }
    if (a.x1 - a.x0 > 700) { a.x0 += 12; a.x1 -= 12; }
    if (LK && LK.start) { if (LK.room) LK.room(a, ins); return fitTo(fitPoints(), LK.start.az, LK.start.el, W, H, a); }      // room(area, insets): a look may take something off the area the spread is fitted into, for its own names or the buttons of the page
    var g = startAngle(FIT, W, H, a); return fitTo(FIT, g.az, g.el, W, H, a);
  }
  function go(to, quick) { if (!to) return; if (calm || quick || !view) { cam = to; fly = null; } else { var d = ((to.az - cam.az + 540) % 360) - 180; fly = { a: cam, b: { az: cam.az + d, el: to.el, s: to.s, c: to.c }, t: 0 }; } camera(); }
  function camera() { net = null; dView = true; dirty = true; tMove = nowMs(); dPlace = true; }
  function least() { var t = target('overview', true); return t ? t.s : 10; }
  function zoom(f, x, y) { fly = null; round = false; if (x === undefined) { var a = clear(); x = (a.x0 + a.x1) / 2; y = (a.y0 + a.y1) / 2; } var p = unproject(cam, W, H, x, y), s = clamp(cam.s * f, Math.min(cam.s, least() * 0.7), 420), b = basis(cam.az, cam.el); cam = { az: cam.az, el: cam.el, s: s, c: add(add(p, b.x, -(x - W / 2) / s), b.y, -(H / 2 - y) / s) }; moved = true; camera(); }
  function whole() { return !(LK && LK.fit) && !moved && VIEWS[shown] && (!VIEWS[shown].of && !(opening && T.items === 1 && narrow())); }
  function turn(da, de) { fly = null; if (whole() || round) { round = true; moved = true; cam = fitTo(FIT, cam.az + da, clamp(cam.el + de, 0, 90), W, H, clear(), least()); camera(); return; } var a = clear(), mx = (a.x0 + a.x1) / 2, my = (a.y0 + a.y1) / 2, p = unproject(cam, W, H, mx, my), b = basis(cam.az, cam.el); if (cam.el > 8) p = add(p, b.z, -(p[1] - 1.5) / Math.max(0.15, b.z[1])); cam = { az: cam.az + da, el: clamp(cam.el + de, 0, 90), s: cam.s, c: p }; b = basis(cam.az, cam.el); cam.c = add(add(p, b.x, -(mx - W / 2) / cam.s), b.y, -(H / 2 - my) / cam.s); moved = true; camera(); }
  function shift(dx, dy) { fly = null; round = false; var b = basis(cam.az, cam.el); cam = { az: cam.az, el: cam.el, s: cam.s, c: add(add(cam.c, b.x, -dx / cam.s), b.y, dy / cam.s) }; moved = true; camera(); }
  // the start view again while the user has not moved it; the selected item, or on a phone the one in alarm, comes into sight in it
  function refit() { if (!moved) go(target(shown), true); if (set.select) bring(set.select); else if (T.items === 1 && !moved) bring(aimed = aim(view)); }
  // an item comes into sight beside an open card, with the smallest shift; a view the user has chosen keeps its angle and size
  function bring(id) { var pipe = id.slice(0, 4) === 'seg:' ? pipeOf(view, id) : '', k = pipe ? null : id, pts, b = basis(cam.az, cam.el), a = clear(), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, dx = 0, dy = 0; if ((T.items === 1 || (T.items === 6 && narrow())) && k && k === set.select && set.list && !(ins.card && ins.card.w)) a.y1 = a.y0 + (a.y1 - a.y0) * 0.42; if (k) { if (!lay(view).place[k]) return; pts = corners(k, view); } else { pts = []; routes(view).forEach(function (q) { if (q[0].split(' ').indexOf(pipe) >= 0) pts = pts.concat(q[1]); }); if (!pts.length) return; } pts.forEach(function (p) { var q = project(cam, W, H, p, b); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }); if (x1 - x0 > a.x1 - a.x0) dx = (a.x0 + a.x1 - x0 - x1) / 2; else dx = x0 < a.x0 ? a.x0 - x0 : x1 > a.x1 ? a.x1 - x1 : 0; if (y1 - y0 > a.y1 - a.y0) dy = (a.y0 + a.y1 - y0 - y1) / 2; else dy = y0 < a.y0 ? a.y0 - y0 : y1 > a.y1 ? a.y1 - y1 : 0; if (dx || dy) go({ az: cam.az, el: cam.el, s: cam.s, c: add(add(cam.c, b.x, -dx / cam.s), b.y, dy / cam.s) }); }
  // ── a new spread: built in steps while the old picture stays ──
  var fine = false, cutNow = false, sigNow = LK ? null : false;
  function quit() { return over || !!dead || (!stands && typeof o.gone === 'function' && o.gone()); }      // also: the host has given it up before it stood
  function make(v) {
    var cut = cutOf(v), sig = sigOf(v), s = shapes(v, fine, cut), m = s.mesh, pts = [], no = null, H3 = { o: [], seen: {} }; building = true;
    return DOOR.steps(s.steps.concat(LK && LK.add ? [function () { m.dx = 0; LK.add(m, v, API); }] : [], [function () { m.end(); if (LK && LK.drop) prune(m, v, LK.drop); }, function () { E1 = null; m.F = new Float32Array(m.E); }, function () { m.E = null; m.PF = new Float32Array(m.P); m.IF = new Uint32Array(m.I); }, function () { m.B = bounds(m); }, function () { arrows(v); }, function () { no = m.D.map(function (d) { return m.parts[d].role === 'anchor' || m.parts[d].out === true; }); }, function () { hull(m.PF, no, H3, 0, 60); }, function () { hull(m.PF, no, H3, 60, 120); }, function () { pts = hull(m.PF, no, H3, 120, 180); pts.push(20.4 + lay(v).D, 9.0, -4.5); },
      function () { scene.fixed(m, v, doc, cut); }, function () { scene.shadow(); if (scene.shape) { scene.shape.dispose(); scene.shape = null; } }, function () { first = m; mesh = { P: m.PF, I: m.IF, D: m.D, parts: m.parts }; E0 = m.F; B = m.B; P32 = m.PF; I32 = m.IF; FIT = pts; view = v; cutNow = cut; sigNow = sig; liveSig = ''; m.P = m.N = m.I = null; building = false; }]), { gone: quit });
  }
  function moving(force) { var l = liveParts(view, cam.s * (ratio || 1), tops, cutNow), k; if (LK && LK.live) l = LK.live(l, view, API) || l; k = JSON.stringify(l); if (k === liveSig && !force) return false; liveSig = k; var m = live(l, first.parts.length, view, LK); E1 = new Float32Array(m.E); scene.moving(m); first.live = m.parts; dView = true; dPaint = true; dirty = true; return true; }
  var was8 = null;                                                       // the table as it was last sent: a change nobody can see sends nothing and draws nothing
  function table(force) { paint(first.parts.concat(first.live || []), view, set, scene.data, scene.n); if (LK) { paintLook(first.parts.concat(first.live || []), view, scene.data, scene.n, LK, API); scene.panes([scene.data]); } dPaint = false; var d = scene.data, i, same = was8 && !force; if (same) for (i = 0; i < d.length; i++) if (d[i] !== was8[i]) { same = false; break; } if (same) return; was8 = d.slice(); scene.table.needsUpdate = true; dirty = true; }
  var flowSig = null, WAY1 = LK ? LK.arrows : undefined; function flowing() { var k = WAY1 === undefined ? Object.keys(view.lines).filter(function (q) { return view.lines[q].st === 'flow'; }).join() : arrows(view).map(function (q) { return arrowOn(view, q, WAY1) ? 1 : 0; }).join(''); if (k === flowSig) return; flowSig = k; scene.flow(view, WAY1); dirty = true; }
  // close by, round things are divided more finely; the shapes are made again while the view rests
  function again() { if (building) { waitCut = true; return; } waitCut = false; make(view).then(function () { if (over) return; was8 = null; flowSig = null; flowing(); dPaint = dFlags = dView = true; dirty = true; seen = ''; heard(null); }, function (e) { building = false; if (!over && !dead && o.onError) o.onError(e, true); }); }
  var waitCut = false;
  function closer() { if (sigOf(view) !== sigNow && !building) { again(); return; } var f = quality !== 'low' && cam.s > (fine ? 62 : 78); if (f === fine || building || fly) return; fine = f; again(); }
  // what the state says now → what has to be drawn
  function take(state, livedata) {
    var k = livedata ? 'l' + livedata.at : state ? [state.t, state.flowSeq, state.alarmVersion, state.running, state.rigup && state.rigup.v].join() : 'none'; if (k === seen && !livedata) return;
    var v = R.view(state, livedata ? { live: livedata } : undefined), d = R.diff(view, v); seen = k; if (!d.any) return;
    // from the simulator to Modbus data or back: no number of the other source stays while the pipes are drawn anew
    if (d.key || d.sizes) { if (v.src !== view.src && (d.key || building)) { list = []; pend = work = null; tText = -1e9; write(); } if (building) { waiting = [state, livedata]; return; } if (!d.key) { view = v; was8 = null; flowing(); moving(); dPaint = dFlags = true; } make(v).then(function () { if (over) return; was8 = null; flowSig = null; keep = {}; flowing(); dPaint = dFlags = dPlace = true; dirty = true; tMove = -1e9; if (!moved) refit(); seen = ''; heard(null); }, function (e) { building = false; if (!over && !dead && o.onError) o.onError(e, true); }); return; }
    // a new alarm shows its mark twice as wide for half a second, once
    if (building) return; if (!calm && view.src === v.src) d.items.forEach(function (k) { if (v.items[k].status === 'alarm' && view.items[k].status !== 'alarm') { set.flash = set.flash || {}; set.flash[k] = 1; tFlash = nowMs(); } }); view = v; if (T.items === 1 && !moved && !set.select && aim(v) !== aimed) refit();
    if (told && v.valves[told.id] && v.valves[told.id].st !== told.st) { told.st = v.valves[told.id].st; tell(R.say(v, 'v:' + told.id, o.fmt)); if (!/^(opening|closing|held)$/.test(told.st)) told = null; }
    if (d.lines.length || d.valves.length || d.items.length || d.ranges) { dPaint = true; if (d.lines.length) flowing(); }
    moving(); if (d.items.length || d.tags) dFlags = true; dText = true; heard(d);
  }
  // ── flags ──
  function reserved() { var a = (ins.keep || []).map(function (q) { return { x0: q.x - 4, y0: q.y - 4, x1: q.x + q.w + 4, y1: q.y + q.h + 4 }; }), c = ins.card, tx = strip(), far = T.items === 1 ? unseen()[0] : null; if (far) a.push({ x0: far[1], y0: far[2], x1: far[1] + far[3], y1: far[2] + far[4] + 3 });      /* the line that names what lies outside */ if (T.items === 1) a.push({ x0: W - 56, y0: H - 56, x1: W, y1: H });      /* a phone: the round full screen button of the page */ if (tx) a.push({ x0: ins.left + 8, y0: H - ins.bottom - 32, x1: ins.left + 26 + measure(tx, 12.5, 600), y1: H - ins.bottom - 8 }); if (L) { L.box.soft = true; a.push(L.box); } if (cubeAt()) { var q = cubeAt(); a.push({ x0: q.x - q.s * 1.05, y0: q.y - q.s * 1.05, x1: q.x + q.s * 1.05, y1: q.y + q.s * (q.axes ? 3 : 1.05) }); } if (c && c.w) a.push({ x0: c.x, y0: c.y, x1: c.x + c.w, y1: c.y + c.h }); if (says()) a.push({ x0: W - ins.right - 20 - measure(remark(view), 11, 600), y0: H - ins.bottom - 24, x1: W - ins.right, y1: H - ins.bottom }); return a; }
  // the stack of H-101 is a part of it that stands far above: flags of others keep off it
  function stackBox(c, w, h) { if (!view || view.items.heater.draw !== 'in') return []; var p = project(c, w, h, [0.62, 3.1, 0.3]), q = project(c, w, h, [0.62, 5.88, 0.3]), r = 0.3 * c.s; return [{ x0: Math.min(p.x, q.x) - r, y0: Math.min(p.y, q.y) - 2, x1: Math.max(p.x, q.x) + r, y1: Math.max(p.y, q.y) }]; }
  // the arrows beside flowing pipes: a flag may stand on one only when there is no better place
  function arrowBoxes(c, w, h) { var k = clamp(c.s / 43, 0.78, 1.7) * 12, a = []; arrows(view).forEach(function (q) { if (!arrowOn(view, q, WAY1)) return; var p = arrowSpot(view, q, c, w, h); if (p) a.push({ x0: p.x - k, y0: p.y - k, x1: p.x + k, y1: p.y + k, s: 110 }); }); return a; }
  // what no flag may cover: the ESD button and the flame
  function flameBox(c0, w0, h0) { if (!view) return []; if (c0) { var was = [cam, W, H], got; cam = c0; W = w0; H = h0; got = flameBox(); cam = was[0]; W = was[1]; H = was[2]; return got; } var pb = project(cam, W, H, [-12.87, 1.5, 1.5]), pc = project(cam, W, H, [-12.33, 0.8, 1.6]), pan = { x0: Math.min(pb.x, pc.x), y0: Math.min(pb.y, pc.y), x1: Math.max(pb.x, pc.x), y1: Math.max(pb.y, pc.y) }; if (view.flames.hpTip === 'none' || view.items.flare.draw !== 'in') return [pan]; var L1 = flameLength('hp', view.flames.hp), D = lay(view).D, a = project(cam, W, H, [19.5 + D, 7.8, -4.5]), b = project(cam, W, H, [19.5 + D + 0.5 * L1, 7.86 + 0.86 * L1, -4.5]); return [pan, { x0: Math.min(a.x, b.x) - 6, y0: b.y, x1: Math.max(a.x, b.x) + 4, y1: a.y }]; }
  function says() { return T.items > 6 && T.rows === 2 || !!view && missing(view).length > 0; }
  function cubeAt() { if (T.items === 1 || cubeOff || (LK && LK.cube === false)) return null; var a = room(0), s = T.rows === 2 ? clamp((a.y1 - a.y0) * 0.075, 51, 62) : 54, c = ins.card; if (c && c.w && c.x < a.x1 && c.x + c.w > a.x1 - s * 2.3 && c.y < a.y0 + s * 2.2) return null;      /* under an open card */ return { x: a.x1 - s * 1.15 - 6, y: a.y0 + s * 1.05 + 6, s: s, axes: T.rows === 2 && a.y1 - a.y0 > 540 && !(net && covered(net, a.x1 - s * 2.1, a.y0 + s * 2.2, a.x1, a.y0 + s * 4.1)) }; }
  // the legend: 'auto' = from the start where there is room for it, 'asked' = the user wants it, in a small box too, false = he has put it away
  function legendHere() { return set.legend === 'asked' || (set.legend === 'auto' && T.items > 6 && (T.rows === 2 || W > 1100)); }
  // The flag of the selected item opens: below its figures the longer list and the buttons. While a card of the page stands beside the picture it stays as it is, because the card holds the same.
  function making(o2, T2, keep2) {
    var open = !o2.report && set.list && !(ins.card && ins.card.w), a = room(6), works = o.host === 'sim' && !!o.onAction && !o2.report;
    var L2 = flags(view, T2, o2); if (LK && LK.flags) L2 = (LK.flags(L2, view, { tier: T2, report: !!o2.report, set: o2 }, API) || L2).filter(function (f) { return f.at; }).map(own1);
    return L2.map(function (f) {
      f.at0 = f.at; if (f.shape) { f.shape(f, { tier: T2, measure: measure, report: !!o2.report, touch: kind === 'touch' }); f.keep = {}; return f; } if (!o2.report && moor[f.id]) f.at = moor[f.id]; f.esd = works && f.id === 'esd' ? (R.actions(view, 'esd')[0] || { label: '' }).label : '';
      if (open && f.sel && (f.big || f.id === 'FT-201')) { var l = listOf(view, f.id === 'FT-201' ? 'lp' : f.id, { fmt: o2.fmt, fmtParts: o2.fmtParts, acts: works }, T2.words && f.big, T2.items > 9 && set.labels === 'all'); if (l.acts.length || l.rows.some(function (q) { return q[2] !== 'off'; })) { f.list = l; l.wide = a.x1 - a.x0 - 6; l.high = T2.items === 1 ? (a.y1 - a.y0) * 0.56 - (strip() ? 108 : 76) : Math.min(310, (a.y1 - a.y0) * 0.55); l.touch = kind === 'touch'; l.page = page; f.esd = ''; } }
      if (T2.items === 1) f.most = a.x1 - a.x0 - 4;
      var kk = f.id + f.status + (f.list ? '+' : ''); shape(f, T2, measure, keep2[kk] = keep2[kk] || {}); return f;
    });
  }
  // a flag that a look has made itself: what it leaves out. Without an item it stands where the look says, also when something is in front of that place
  function own1(f) { if (view.items[f.item] && !f.mine && f.cells) return f; f.mine = true; f.cells = f.cells || []; f.tag = f.tag || ''; f.name = f.name || ''; f.words = f.words || ''; f.status = f.status || 'ok'; f.big = f.big === true; f.rank = f.rank || 5; f.sel = f.sel === true; return f; }
  // ── the small signs of a look, at their points ──
  var marks = [], markEls = {};
  function marksOf(o2, T2) { return (LK.marks(view, { tier: T2, report: !!o2.report, set: o2, touch: kind === 'touch' }, API) || []).filter(function (q) { return q && q.at && q.draw; }); }
  function putMarks(l, c, w, h, keep, mind, C, r) { var b = basis(c.az, c.el); l.forEach(function (q) { var p = project(c, w, h, q.at, b); q.px = p.x; q.py = p.y; }); spots(l, r, { keep: keep, mind: mind, C: C }); return l.filter(function (q) { return q.ok; }).map(function (q) { return { x0: q.x, y0: q.y, x1: q.x + q.w, y1: q.y + q.h, s: 700, l: q.clear ? 500 : 0 }; }); }
  // a flag that found no other place lies on a sign: the signs look for a place again, now round the flags
  function asideMarks(l, fl, c, w, h, keep, mind, C, r) { var F = fl.filter(function (f) { return f.ok; }).map(function (f) { return { x0: f.x, y0: f.y, x1: f.x + f.w, y1: f.y + f.h }; }); if (l.some(function (q) { return q.clear; })) F = F.concat(fl.filter(function (f) { return f.ok && f.l; }).map(function (f) { return f.l; }));      // signs that ask for it keep off the leaders too
    if (l.some(function (q) { return q.ok && F.some(function (b) { return cut(b, { x0: q.x, y0: q.y, x1: q.x + q.w, y1: q.y + q.h }, 1); }); })) putMarks(l, c, w, h, keep.concat(F), mind, C, r); }
  function sameMarks() { if (!gMark || !view) return true; var n = marksOf(set, T), old = {}; marks.forEach(function (q) { old[q.id] = q; }); if (n.length !== marks.length || n.some(function (q) { var p = old[q.id]; return !p || p.w !== q.w || p.h !== q.h || p.at.join() !== q.at.join(); })) return false; n.forEach(function (q) { var p = old[q.id]; ['px', 'py', 'x', 'y', 'ok', 'lead'].forEach(function (k) { q[k] = p[k]; }); }); marks = n; return true; }
  function shiftMarks() { var b = basis(cam.az, cam.el); marks.forEach(function (q) { var p = project(cam, W, H, q.at, b); if (q.ok) { q.x += p.x - q.px; q.y += p.y - q.py; } q.px = p.x; q.py = p.y; }); }
  function markDraw(q) { return (q.lead ? [['p', 'M' + r1(q.px - q.x) + ' ' + r1(q.py - q.y) + 'l' + r1(q.lead[0]) + ' ' + r1(q.lead[1]) + 'M' + r1(q.px - q.x - 2.4) + ' ' + r1(q.py - q.y) + 'a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0', q.col || FRAME, q.col || FRAME, 1.3]] : []).concat(q.draw); }
  function writeMarks() {
    if (!gMark) return; var used = {}, tab = marks.filter(function (q) { return q.ok && q.press && markEls[q.id] && markEls[q.id]._tabindex === '0'; })[0] || marks.filter(function (q) { return q.ok && q.press; })[0];
    marks.forEach(function (q) { var g = markEls[q.id]; used[q.id] = 1; if (!g) { g = markEls[q.id] = doc.createElementNS(NS, 'g'); gMark.appendChild(g); } svgPaint(g, markDraw(q)); put(g, 'transform', 'translate(' + r1(q.x || 0) + ' ' + r1(q.y || 0) + ')'); put(g, 'visibility', q.ok ? 'visible' : 'hidden'); put(g, 'aria-label', q.say || q.id); put(g, 'role', q.press ? 'button' : 'img'); if (q.press) { put(g, 'data-wsv', 'mark:' + q.id); put(g, 'tabindex', q === tab ? 0 : -1); if (q.pressed !== undefined) put(g, 'aria-pressed', q.pressed ? 'true' : 'false'); } put(g, 'class', q.press ? 'cad-can' : ''); });
    Object.keys(markEls).forEach(function (k) { if (!used[k]) { gMark.removeChild(markEls[k]); delete markEls[k]; } });
  }
  function markClick(id, via) { var q = marks.filter(function (k) { return k.id === id; })[0]; if (q && q.press && LK.press) LK.press({ mark: id, item: q.item || null, valve: q.valve || null }, via, API); }
  function nearMark(x, y) { var best = null, d0 = 24; marks.forEach(function (q) { if (!q.ok || !q.press) return; var dx = Math.max(q.x - x, 0, x - q.x - q.w), dy = Math.max(q.y - y, 0, y - q.y - q.h), d = Math.max(dx, dy); if (d < d0 - Math.min(q.w, q.h) / 2) { d0 = d + Math.min(q.w, q.h) / 2; best = q; } }); return best; }
  function refresh() { var old = {}; if (LK && !sameMarks()) dPlace = true; list.forEach(function (f) { old[f.id] = f; }); var n = making(set, T, keep), tx = !!strip(), grown = n.length !== list.length || tx !== foot, k2 = null; foot = tx; n.forEach(function (f) { var q = old[f.id]; if (!q || q.sel !== f.sel || q.big !== f.big) { grown = true; if (!q) return; } ['px', 'py', 'x', 'y', 'ok', 'way', 'l', 'b'].forEach(function (k) { f[k] = q[k]; }); if (f.ok && (Math.abs(q.w - f.w) > 0.5 || q.h !== f.h)) f.new1 = true; if (!f.list !== !q.list) grown = true; });
    n.forEach(function (f) { if (!f.new1) return; if (f.way === 'v' ? f.px > f.x + f.w - 6 : f.x < f.px) f.x += f.way === 'v' ? Math.ceil(f.px - f.x - f.w + 8) : old[f.id].w - f.w; if (f.way === 'v' && f.y < f.py) f.y += old[f.id].h - f.h; f.b = box(f, f.x, f.y); f.l = lead(f, f.x, f.y, f.way); k2 = k2 || reserved().concat(flameBox()); var a = room(4); if (f.b.x0 < a.x0 || f.b.y0 < a.y0 || f.b.x1 > a.x1 || f.b.y1 > a.y1 || k2.some(function (q) { return cut(f.b, q, 2); }) || n.some(function (q) { return q !== f && q.ok && q.b && (cut(f.b, q.b, 3) || cut(f.b, q.l, 2) || cut(f.l, q.b, 2)); })) grown = true; });
    if (grown && list.length && list.some(function (f) { return f.ok; })) { pend = n; work = null; dPlace = true; dFlags = dText = false; return; }
    pend = null; list = n; work = null; L = legendHere() ? legendSpot(view, set, net, room(0), T.rows === 2 ? clamp(H / 760, 0.95, 1.15) : 0.95, 28, flameBox().slice(1)) : null; plate(); sentence1();  if (grown) dPlace = true; dFlags = false; dText = false; write(); }
  function anchors(l, c, w, h) { var b = basis(c.az, c.el); l.forEach(function (f) { var p = project(c, w, h, f.at, b); if (f.ok && f.way === 'n') f.l = { x0: p.x, x1: p.x, y0: p.y, y1: p.y }; else if (f.ok) { var dx = p.x - f.px, dy = p.y - f.py; f.x += dx; f.y += dy; f.l = { x0: f.l.x0 + dx, x1: f.l.x1 + dx, y0: f.l.y0 + dy, y1: f.l.y1 + dy }; } f.px = p.x; f.py = p.y; }); }
  function aside(busy) { if (!busy && !dPlace) rest = cam; if (pale !== (cam.az !== rest.az || cam.el !== rest.el)) { pale = !pale; put(svg, 'class', pale ? 'cad-ov cad-turn' : 'cad-ov'); } }
  var pale = false, rest = cam;                            // while the view turns the flags would slide over each other: they are out of sight until they have their new places. A shift or a zoom keeps them
  var work = null, pend = null;                             // pend: the flags to come, while their places are being looked for
  function boxes(l, c, w, h) { var b = basis(c.az, c.el); l.forEach(function (f) { f.on = null; if (!lay(view).place[f.item]) return; var o = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; corners(f.item, view).forEach(function (p) { var q = project(c, w, h, p, b); o.x0 = Math.min(o.x0, q.x); o.x1 = Math.max(o.x1, q.x); o.y0 = Math.min(o.y0, q.y); o.y1 = Math.max(o.y1, q.y); }); f.on = o; if (!f.big) f.on2 = 1; }); }
  // a phone shows the tanks and V-101: a shut SDV-101, far to the left of them, has a line of its own at the foot
  function esdSeen() { if (set.select) return set.select === 'esd'; if (aim(view) !== 'esd') return false; var a = room(0), p = project(cam, W, H, lay(view).place.esd[2]); return p.x > a.x0 && p.x < a.x1 && p.y > a.y0 && p.y < a.y1; }
  function strip() { var sd = view && view.valves.sdv101; return T.items === 1 && !esdSeen() && sd && !/^(open|unknown)$/.test(sd.st) ? '◀ SDV-101 ' + lower(R.valveText(sd, o.fmt)) : ''; }
  // the first view of a phone shows a part of the spread only: what lies outside stands at the top, until the view is moved
  function unseen() {
    if (!opening || moved || !view || shown !== 'overview' || set.select || !narrow()) return []; var b = basis(cam.az, cam.el), a = room(0);
    var l = Object.keys(VIEWS.wellhead.of.concat(VIEWS.separator.of, VIEWS.flare.of, VIEWS.tanks.of).reduce(function (o, k) { o[k] = 1; return o; }, {})).filter(function (k) { if (!view.items[k] || view.items[k].draw === 'absent' || !lay(view).place[k] || (LK && LK.never && LK.never(k, view))) return false; var c = corners(k, view), x = 0, y = 0, n = c.length; c.forEach(function (p) { var q = project(cam, W, H, p, b); x += q.x / n; y += q.y / n; }); return x < a.x0 || x > a.x1 || y < a.y0 || y > a.y1; }).map(function (k) { return view.items[k].tag; });
    if (!l.length) return []; var s = 11, most = a.x1 - a.x0 - 24, t = 'Outside: ' + l.join(', '), full = t + '. Fit shows all.', w; if (measure(full, s, 600) <= most) t = full; while (l.length > 1 && measure(t, s, 600) > most) { l.pop(); t = 'Outside: ' + l.join(', ') + ' …'; } w = measure(t, s, 600); return [['r', a.x0 + 6, a.y0 + 6, Math.min(w + 12, a.x1 - a.x0 - 12), 19, 'rgba(255,255,255,0.9)', '', 0], ['t', a.x0 + 12, a.y0 + 19.5, t, s, 600, INK, 'start']];
  }
  var plated2 = false; function sentence1(yes) { if (yes !== undefined) plated2 = !!yes; if (T.items === 1) { var tx = strip(), st = tx ? R.COLOURS.states[view.valves.sdv101.status === 'ok' ? 'event' : view.valves.sdv101.status] : null; svgPaint(gSay, unseen().concat(st ? [['r', ins.left + 8, H - ins.bottom - 32, measure(tx, 12.5, 600) + 18, 24, '#ffffff', st.light.line, 1.3], ['t', ins.left + 17, H - ins.bottom - 15.5, tx, 12.5, 600, st.light.line, 'start']] : [])); return; } var x = W - ins.right - 12, y = H - ins.bottom - 9, w = measure(remark(view), 11, 600); svgPaint(gSay, says() ? [['r', x - w - 6, y - 14, w + 12, 19, plated2 ? 'rgba(255,255,255,0.88)' : '', '', 0], ['t', x, y, remark(view), 11, view && missing(view).length ? 600 : 400, view && missing(view).length ? INK : '#4b555d', 'end']] : []); }
  var plated = false; function plate(yes) { if (yes !== undefined) plated = !!yes; svgPaint(gLeg, !L || list.some(function (f) { return f.list && f.ok && f.b && cut(box(f, f.x, f.y), L.box, 2); }) ? [] : [['r', L.box.x0 - 2, L.box.y0 - 2, L.box.x1 - L.box.x0 + 4, L.box.y1 - L.box.y0 + 4, plated ? 'rgba(255,255,255,0.9)' : '', plated ? RULE : '', 1]].concat(L.draw)); }
  // where a leader may point: the usual place, or, when something else stands in front of it, a place of the item that can be seen. A small flag whose valve is hidden is left out
  // the place of a pipe's flag: the middle of the longest piece of the pipe that can be seen
  function seen1(line) {
    var b = basis(cam.az, cam.el), best = null, most = 0; routes(view).forEach(function (q) { if (q[0].split(' ').indexOf(line) < 0) return; var P = [], i, k, n, from = 0, run = []; for (i = 1; i < q[1].length; i++) { var d = sub(q[1][i], q[1][i - 1]), L = len(d); n = Math.max(1, Math.min(14, Math.round(L / 0.35))); for (k = 0; k < n; k++) P.push(add(q[1][i - 1], d, (k + 0.5) / n)); }
      P.concat([null]).forEach(function (p) { var ok = false; if (p) { var s = project(cam, W, H, p, b), u = s.x > 8 && s.y > 8 && s.x < W - 8 && s.y < H - 8 ? under(mesh, B, cam, W, H, s.x, s.y) : null; ok = !!u && !!u.part.line && u.part.line.split(' ').indexOf(line) >= 0; } if (ok) run.push(p); else { if (run.length > 1 || (run.length && !best)) { var l = 0; for (i = 1; i < run.length; i++) l += len(sub(run[i], run[i - 1])); if (l > most || !best) { most = l; best = run[Math.floor(run.length / 2)]; } } run = []; } }); });
    return best;
  }
  function sight(f) {
    if (f.along) { var s0 = null, n0; for (n0 = 0; n0 < f.along.length && !s0; n0++) s0 = seen1(f.along[n0]); if (s0) { f.at = s0; moor[f.id] = s0; var p0 = project(cam, W, H, s0); f.px = p0.x; f.py = p0.y; } f.shy = !s0 && !f.sel && f.status !== 'alarm' && f.status !== 'warn'; return; } if (f.mine) { f.shy = false; return; }      // an alarm is told also where its pipe is hidden
    var b = basis(cam.az, cam.el), a = dot(f.at, b.z), q = under(mesh, B, cam, W, H, f.px, f.py), i, k, best = null, bd = 1e9; f.shy = false; if (!q || q.d < a + 0.45 || q.part.eq === f.id) return; if (!f.big) { if (q.part.valve && view.valves[q.part.valve] && view.valves[q.part.valve].tag === f.tag) return; f.shy = f.status === 'ok' && !f.sel; if (f.shy || !lay(view).place[f.item]) return; }
    // the middle of a valve is hidden: another place of the valve that can be seen, else the place of its vessel that is nearest to it
    if (!f.big) for (i = 1; i < 5 && !best; i++) for (k = 0; k < 12 && !best; k++) { var x1 = f.px + 4 * i * Math.cos(k * Math.PI / 6), y1 = f.py + 4 * i * Math.sin(k * Math.PI / 6); q = under(mesh, B, cam, W, H, x1, y1); if (q && q.part.valve && view.valves[q.part.valve] && view.valves[q.part.valve].tag === f.tag) best = [x1, y1]; }
    if (!best) for (i = 1; i < 8; i++) for (k = 1; k < 6; k++) { var x = f.on.x0 + (f.on.x1 - f.on.x0) * i / 8, y = f.on.y0 + (f.on.y1 - f.on.y0) * k / 6, d = f.big ? Math.abs(x - (f.on.x0 + f.on.x1) / 2) + 1.5 * (y - f.on.y0) : Math.abs(x - f.px) + Math.abs(y - f.py); if (d >= bd || x < 0 || y < 0 || x > W || y > H) continue; q = under(mesh, B, cam, W, H, x, y); if (q && q.part.eq === f.item) { bd = d; best = [x, y]; } }
    if (best) { var u = unproject(cam, W, H, best[0], best[1], b), z = under(mesh, B, cam, W, H, best[0], best[1]).d; f.at = add(u, b.z, z - dot(u, b.z)); moor[f.id] = f.at; f.px = best[0]; f.py = best[1]; }
    else if (f.big && !f.sel && f.status === 'ok' && f.px > 0 && f.py > 0 && f.px < W && f.py < H) f.shy = true;       // wholly behind other items: a leader would point at one of them
  }
  var net = null;                                                        // what the drawing covers in the present view, null while it moves
  var moor = {};                                           // places found by sight(), good for this angle only
  function settle(ms) { if (!work) work = finding(pend || list); if (work(ms || 1e9)) { work = null; dPlace = false; if (pend) { list = pend; pend = null; } write(); aside(false); } }
  // the places of all flags, worked out in steps: work(ms) goes on for about that long and is true when done
  function finding(list) {
    var a = room(6), map = null, job = null, P = [function () { list.forEach(function (f) { f.at = f.at0 || f.at; f.at0 = f.at; }); moor = {}; anchors(list, cam, W, H); boxes(list, cam, W, H); }].concat(list.map(function (f) { return function () { sight(f); }; }), [function () { map = net = cover(P32, I32, cam, W, H); }, function () {
      L = legendHere() ? legendSpot(view, set, map, room(0), T.rows === 2 ? clamp(H / 760, 0.95, 1.15) : 0.95, 28, flameBox().slice(1)) : null; cubeOff = false; var c = cubeAt(); cubeOff = !!c && T.rows === 1 && covered(map, c.x - c.s, c.y - c.s, c.x + c.s, c.y + c.s) > 4; drawCube();      // in a small box the cube goes where the drawing needs the room
      a.keep = reserved().concat(flameBox()); a.mind = stackBox(cam, W, H).concat(arrowBoxes(cam, W, H)); if (gMark) { marks = marksOf(set, T); a.mind = a.mind.concat(putMarks(marks, cam, W, H, a.keep, stackBox(cam, W, H), map, room(4))); } plate(!!L && !!L.over); sentence1(says() && covered(map, W - ins.right - 18 - measure(remark(view), 11, 600), H - ins.bottom - 24, W - ins.right, H - ins.bottom - 4) > 0); job = placing(list, a, map); }]);
    return function (m) { var t = nowMs(); while (P.length) { P.shift()(); if (nowMs() - t > m) return false; } if (!job(Math.max(1, m - nowMs() + t))) return false; if (gMark) asideMarks(marks, list, cam, W, H, a.keep, stackBox(cam, W, H), map, room(4)); return true; };
  }
  // writes the flags into the page; elements stay with their item
  var els = {};
  function write() {
    var used = {}; list.forEach(function (f, i) {
      var g = els[f.id]; if (!g) { g = els[f.id] = doc.createElementNS(NS, 'g'); g._in = doc.createElementNS(NS, 'g'); g.appendChild(g._in); gFlag.appendChild(g); put(g, 'data-wsv', 'flag:' + f.id); put(g, 'role', 'button'); put(g, 'tabindex', -1); }
      used[f.id] = 1; svgPaint(g._in, f.draw); put(g, 'transform', 'translate(' + r1((f.x || 0) + 0.5) + ' ' + r1((f.y || 0) + 0.5) + ')'); put(g, 'visibility', f.ok ? 'visible' : 'hidden'); put(g, 'aria-pressed', f.sel ? 'true' : 'false'); put(g, 'aria-label', f.mine ? f.say || f.tag || f.id : /^(seg|hyd):/.test(f.id) ? R.say(view, 'line:' + f.id.slice(4), o.fmt) : f.run ? f.tag + ', ' + R.say(view, 'line:' + f.run, o.fmt) : f.big ? R.say(view, f.id, o.fmt) : f.tag + ', ' + R.say(view, f.item, o.fmt)); put(g, 'class', o.onPick || o.host !== 'sim' ? 'cad-f cad-can' : 'cad-f');
    });
    Object.keys(els).forEach(function (k) { if (!used[k]) { gFlag.removeChild(els[k]); delete els[k]; } }); roving(); writeMarks(); svgPaint(gLine, leaders(list)); var u = list.filter(function (f) { return f.ok && f.more; })[0]; svgPaint(gOpen, u ? u.more : []); plate();
    if (u) { put(gOpen, 'transform', 'translate(' + r1(u.x + 0.5) + ' ' + r1(u.y + 0.5) + ')'); put(gOpen, 'role', 'group'); put(gOpen, 'aria-label', 'Readings of ' + u.tag + (u.list.acts.length ? ', and what can be worked there' : '')); }
  }
  function roving() { var f = list.filter(function (q) { return q.ok; }), any = f.some(function (q) { return els[q.id]._tabindex === '0'; }); f.forEach(function (q, i) { if (!any && !i) put(els[q.id], 'tabindex', 0); }); list.forEach(function (q) { if (!q.ok && els[q.id]) put(els[q.id], 'tabindex', -1); }); }
  function drawCube() { var c = cubeAt(), on = c && net && covered(net, c.x - c.s, c.y - c.s, c.x + c.s, c.y + c.s) > 2; svgPaint(gCube, c ? [['r', c.x - c.s * 1.02, c.y - c.s * 1.02, c.s * 2.04, c.s * 2.04, on ? 'rgba(255,255,255,0.9)' : '', on ? RULE : '', 1]].concat(cube(cam.az, cam.el, c.x, c.y, c.s, c.axes)) : []); }
  // ── drawing ──
  function size(moving) { var want = quality === 'low' ? 1 : 1.5; if (moving) want = Math.min(want, quality === 'low' ? 0.8 : 1); if (want === ratio && scene._w === W && scene._h === H) return; ratio = want; scene._w = W; scene._h = H; scene.r.setPixelRatio(want); scene.r.setSize(W, H, false); stats.dpr = want; dirty = true; }
  function render() { if (dView) { scene.look(cam, W, H); stats.outlines = scene.outline(E1 ? [E0, E1] : [E0], basis(cam.az, cam.el).z, cam.s); dView = false; } scene.draw(); stats.drawCalls = scene.r.info.render.calls; stats.triangles = scene.r.info.render.triangles; dirty = false; }
  var reading = false;
  function frame(state, seconds, livedata) {
    if (over || paused || dead || !scene || !view || W < 2 || H < 2) return;
    // reading the state and writing the flags fall on two different calls. A slow device calls only every 120 ms or later: there the two take turns, or the flags would keep their old readings
    var t = nowMs(), took = false, due = dFlags || (dText && !work && t - tText > 340);
    try {
      if (t - tView >= 120 && !(reading && due)) { tView = t; took = true; take(state, livedata || null); if (waiting && !building) { var q = waiting; waiting = null; seen = ''; take(q[0], q[1]); } }
      reading = took; if (LK && LK.tick && !building) LK.tick(seconds > 0 ? seconds : 0, view, API);
      if (fly) { fly.t = Math.min(1, fly.t + Math.min(0.1, seconds > 0 ? seconds : 0.016) / 0.35); var k = fly.t * fly.t * (3 - 2 * fly.t), a = fly.a, b = fly.b, z = Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * k); cam = { az: a.az + (b.az - a.az) * k, el: a.el + (b.el - a.el) * k, s: z, c: add(a.c, sub(b.c, a.c), k) }; if (fly.t === 1) { cam = b; fly = null; } camera(); }
      var busy = !!(fly || press && press.drag || t - tMove < 140); aside(busy); if (busy) busyMs += Math.min(500, t - tLast); tLast = t; if (hintT && t - hintT > 1500) { hintT = 0; hint.classList.remove('on'); }
      if (!took && (dFlags || (dText && !work && t - tText > 340))) { tText = t; refresh(); }
      if (dView) { moving(); if (gMark) shiftMarks(); if (list.length || marks.length) { anchors(list, cam, W, H); if (busy) write(); } drawCube(); }
      if (busy) work = null; else if (dPlace) settle(Math.max(2, Math.max(pend && pend.some(function (f) { return f.list; }) ? 12 : 5, seconds > 0 ? 250 * Math.min(0.1, seconds) : 0) - (nowMs() - t))); else closer();
      if (hovP && t - hovT >= 60) hover(hovP[0], hovP[1]);
      if (busy) noTip(); else if (set.hover && t - hovAt > (set.hover.slice(0, 2) === 'v:' ? 60 : 350)) tip();
      if (set.flash && t - tFlash > 500) { set.flash = null; dPaint = true; }
      if (dPaint) table();
      size(!!busy);
      if (dirty) { render(); frames++; if (busy && seconds > 0.05) slow++; else if (busy) slow = Math.max(0, slow - 1); if (wanted === 'auto' && slow > 25 && quality !== 'low') { quality = 'low'; stats.quality = 'low'; stats.lowPerf = true; } }
      spent += nowMs() - t; bad = 0;
      if (t - tStats > 1000) { if (frames) { stats.cpuMs = spent / frames; if (busyMs > 0.8 * (t - tStats)) stats.fps = Math.round(frames * 1000 / (t - tStats)); else delete stats.fps; if (o.onStats) o.onStats(stats); } tStats = t; frames = 0; spent = 0; busyMs = 0; }      // pictures a second only while the view moves all the time: at rest few are drawn on purpose
    } catch (e) { if (++bad >= 3) { bad = 0; if (o.onError) o.onError(e, true); } else if (bad === 1) { try { console.warn('[cad] ' + (e && e.stack || e)); } catch (x) {} } }
  }
  // ── picking and working ──
  // What stands under a point: the ESD button and the valves first, then the item, then the pipe. A finger covers 44 px: it takes the nearest valve within 22 px, but the
  // middle of an item is always the item, and the small red button on the panel is not worked by a finger (the card and the flag have a large one)
  function what(x, y, touch) {
    if (!view || !mesh) return null; var m = hit(mesh, B, cam, W, H, x, y), k, r, q, near = m && m.eq && touch && middleOf(m.eq, x, y), can = function (p) { return p.valve && view.valves[p.valve] && view.valves[p.valve].act; }, line = m && m.line && !m.eq && !m.valve && m.role !== 'support' ? m : null;
    if (o.onAction && !near && !(m && (can(m) || m.role === 'button'))) { if (touch) { r = 22; lay(view).valves.forEach(function (v) { if (!can({ valve: v[0] })) return; var p = project(cam, W, H, v[3]), d = Math.sqrt((p.x - x) * (p.x - x) + (p.y - y) * (p.y - y)); if (d < r && (q = hit(mesh, B, cam, W, H, p.x, p.y)) && q.valve === v[0]) { r = d; m = q; } }); }
      else for (k = 0; k < 8; k++) { q = hit(mesh, B, cam, W, H, x + 5 * Math.cos(k * PI / 4), y + 5 * Math.sin(k * PI / 4)); if (q && (q.role === 'button' || (can(q) && !(m && m.eq && m.eq !== q.eq)))) { m = q; break; } } }
    if (m && m.press) return { press: m.press, item: m.eq || null, part: m };
    if (m) { if (m.role === 'button') return touch ? { item: 'esd' } : { item: 'esd', act: view.valves.sdv101 && view.valves.sdv101.act, works: 'sdv101' }; if (m.valve === 'sdv101') return { item: 'esd' }; if (m.valve && view.valves[m.valve]) return { item: view.valves[m.valve].item, act: view.valves[m.valve].act, valve: m.valve, works: m.valve }; if (m.eq) return { item: m.eq }; }
    function pipe1(p) { var n = p.line.split(' ').filter(function (l) { return view.lines[l]; }); return { line: n.filter(function (l) { return view.lines[l].run === l; })[0] || n[0] || '', item: null }; }
    if (line) return pipe1(line);
    var best = null, d = 1e9; Object.keys(lay(view).place).forEach(function (id) { if (!view.items[id] || view.items[id].draw === 'absent') return; var a = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }; corners(id, view).forEach(function (p) { var q = project(cam, W, H, p); a.x0 = Math.min(a.x0, q.x); a.x1 = Math.max(a.x1, q.x); a.y0 = Math.min(a.y0, q.y); a.y1 = Math.max(a.y1, q.y); }); var mx = (a.x0 + a.x1) / 2, my = (a.y0 + a.y1) / 2, e = Math.max(Math.abs(x - mx) / Math.max(touch ? 22 : 10, (a.x1 - a.x0) * 0.3), Math.abs(y - my) / Math.max(touch ? 22 : 10, (a.y1 - a.y0) * 0.3)); if (e < 1 && e < d) { d = e; best = id; } }); if (best || m) return best ? { item: best } : null;
    for (r = touch ? 8 : 4; r < (touch ? 17 : 5) && !line; r += 8) for (k = 0; k < 8 && !line; k++) { q = hit(mesh, B, cam, W, H, x + r * Math.cos(k * PI / 4), y + r * Math.sin(k * PI / 4)); if (q && q.line && !q.eq && !q.valve && q.role !== 'support') line = q; }
    return line ? pipe1(line) : null;
  }
  function middleOf(id, x, y) { var f = { item: id, big: true }; if (!lay(view).place[id]) return false; boxes([f], cam, W, H); var b = f.on; return Math.abs(x - (b.x0 + b.x1) / 2) <= (b.x1 - b.x0) / 6 && Math.abs(y - (b.y0 + b.y1) / 2) <= (b.y1 - b.y0) / 6; }
  function act(a, via) { if (!a || !o.onAction) return false; var c = {}, k; for (k in a) c[k] = a[k]; c.via = via; o.onAction(c); return true; }
  function pick(id, detail) { if (o.onPick) o.onPick(id, detail); else H0.select(id === set.select ? null : id); }
  // a pipe: the card of the page closes as on the empty ground, and the picture marks the pipe and says how fast it flows. Once more takes the mark away
  function pipe(l, say) { var id = 'seg:' + l, off = set.select === id; if (o.onPick) o.onPick(null, { line: l }); set.select = off ? null : id; dPaint = dFlags = dPlace = true; if (!off && say) { bring(id); tell(R.say(view, 'line:' + l, o.fmt) + R.rows(view, id).filter(function (q) { return q.kind === 'read'; }).map(function (q) { return ', ' + q.label.toLowerCase() + ' ' + R.rowText(q, o.fmt); }).join('')); } }
  function work1(k, via) { if (k === 'more') { page++; dFlags = true; return; } R.actions(view, view.valves[k] ? view.valves[k].item : '').forEach(function (q) { if (q.valve !== k) return; if (via === 'key') told = { id: k, st: view.valves[k].st }; act(q.act, via); }); }
  function click(x, y, type) { noTip(); hovAt = Infinity; var t = nowMs(), dbl = t - lastClick.t < 300 && Math.abs(x - lastClick.x) + Math.abs(y - lastClick.y) < 14, touch = type === 'touch', w = what(x, y, touch), f = touch && !(w && (w.act || w.item) && hit(mesh, B, cam, W, H, x, y)) ? finger(x, y) : null; lastClick = { t: dbl ? -1e9 : t, x: x, y: y }; if (dbl) { if (w) H0.focus(w.item || 'seg:' + w.line); else H0.view('overview'); return; }
    if (LK) { var k1 = touch ? nearMark(x, y) : null; if (k1) { markClick(k1.id, 'touch'); return; } } if (f) { flagClick(f, null, 'touch'); return; } if (LK && w && LK.press && LK.press(w, touch ? 'touch' : 'mouse', API)) return; if (w && w.press) return; if (w && w.act && act(w.act, touch ? 'touch' : 'mouse')) return; if (w && w.line) { pipe(w.line); return; } pick(w ? w.item : null, w && w.valve && view.valves[w.valve].tag ? { tag: view.valves[w.valve].tag } : undefined); }
  // a finger beside a flag means the flag: each one is a target of at least 44 px
  function finger(x, y) { var best = null, d0 = 1e9; list.forEach(function (f) { if (!f.ok) return; var h = f.tall || f.h, dx = Math.max(f.x - x, 0, x - f.x - f.w), dy = Math.max(f.y - y, 0, y - f.y - h), d = dx + dy; if (dx <= Math.max(0, 22 - f.w / 2) && dy <= Math.max(0, 22 - h / 2) && d < d0) { d0 = d; best = f; } }); return best; }
  function rel(e) { var r = root.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function down(e) { if (over || (e.target !== cv)) return; if (e.pointerType === 'mouse' && e.button > 2) return; var p = rel(e); ptr[e.pointerId] = p; try { cv.setPointerCapture(e.pointerId); } catch (x) {} engaged = nowMs(); var n = Object.keys(ptr).length; press = { x: p.x, y: p.y, x0: p.x, y0: p.y, drag: n > 1, two: n > 1 ? gap() : 0, mid: n > 1 ? middle() : null, pan: e.button === 1 || e.button === 2 || e.shiftKey, touch: e.pointerType === 'touch' }; }
  function gap() { var k = Object.keys(ptr), a = ptr[k[0]], b = ptr[k[1]]; return Math.max(20, Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2))); } function middle() { var k = Object.keys(ptr), a = ptr[k[0]], b = ptr[k[1]]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  function move(e) {
    if (over) return; var p = rel(e); if (!ptr[e.pointerId] || !press) { if (e.pointerType === 'mouse') hover(p, e.target); return; } ptr[e.pointerId] = p; engaged = nowMs();
    if (Object.keys(ptr).length > 1) { var g = gap(), m = middle(); if (press.mid) { shift(m.x - press.mid.x, m.y - press.mid.y); zoom(g / press.two, m.x, m.y); } press.two = g; press.mid = m; press.drag = true; return; }
    if (!press.drag && Math.abs(p.x - press.x0) + Math.abs(p.y - press.y0) < (press.touch ? 9 : 4)) return; press.drag = true; var dx = p.x - press.x, dy = p.y - press.y; press.x = p.x; press.y = p.y; if (press.pan) shift(dx, dy); else turn(-dx * 0.35, dy * 0.28);
  }
  function up(e) { if (!ptr[e.pointerId]) return; var p = rel(e), was = press; delete ptr[e.pointerId]; var n = Object.keys(ptr).length; if (n) { var k = ptr[Object.keys(ptr)[0]]; press = { x: k.x, y: k.y, x0: k.x, y0: k.y, drag: true, touch: true }; return; } press = null; tMove = nowMs(); if (e.type === 'pointerup' && was && !was.drag && !was.pan) click(p.x, p.y, e.pointerType); }
  function letGo() { ptr = {}; press = null; }
  var hovT = 0, hovAt = 0, hovP = null; function hover(p, at) { var t = nowMs(); if (t - hovT < 60) { hovP = [p, at]; return; } hovP = null; hovT = t; var id = null, can = false; if (at === cv) { var w = what(p.x, p.y); id = w && !(w.press && !w.item) ? w.act && o.onAction ? 'v:' + w.works : w.item || 'seg:' + w.line : null; can = !!(w && (w.press || w.line || o.onPick || o.host !== 'sim' || (w.act && o.onAction))); } else { var f = flagAt(at); if (f) id = f.item; } cv.style.cursor = can ? 'pointer' : 'grab'; if (id !== set.hover) { set.hover = id; hovAt = t; noTip(); dPaint = true; } }
  function out() { hovP = null; if (set.hover) { set.hover = null; noTip(); dPaint = true; } }
  // what an item reads in full, beside its flag, once the pointer has rested on it
  var tipOf = null, tipSig = ''; function noTip() { if (tipOf) { tipOf = null; tipSig = ''; svgPaint(gTip, []); } }
  // a valve that a click would work: which one, how it stands and what the click does
  function valveTip(k) {
    var v = view.valves[k], a = v && v.act && R.actions(view, v.item).filter(function (q) { return q.valve === k || (v.act.leg && q.act.leg === v.act.leg); })[0]; if (!a) { noTip(); return; }
    var does = /^Shut /.test(a.label) ? 'Click shuts it' : /^Open /.test(a.label) ? 'Click opens it' : /ESD/.test(a.label) ? 'Click: ' + a.label : 'Click: ' + a.label.charAt(0).toLowerCase() + a.label.slice(1), head = (v.tag || capital(R.TABLE.valves[k].name)) + ', ' + lower(R.valveText(v, o.fmt)), at = k === 'sdv101' ? [-12.6, 1.02, 1.66] : lay(view).valves.filter(function (q) { return q[0] === k; })[0][3], p = project(cam, W, H, at), a1 = room(6);
    var w1 = measure(head, 12, 600), w = Math.ceil(w1 + measure(does, 12, 400)) + 30, h = 24, x = clamp(p.x - w / 2, a1.x0, Math.max(a1.x0, a1.x1 - w)), gap1 = Math.max(16, cam.s * 0.42), y = p.y - gap1 - h; if (y < a1.y0) y = Math.min(a1.y1 - h, p.y + gap1); var sig = head + does + Math.round(x) + ',' + Math.round(y); if (sig === tipSig) return; tipSig = sig; tipOf = 'v:' + k;
    svgPaint(gTip, [['r', x, y, w, h, '#ffffff', R.COLOURS.selected.light, 1.5], ['t', x + 10, y + 16.3, head, 12, 600, INK, 'start'], ['t', x + w - 10, y + 16.3, does, 12, 400, SOFT, 'end']]);
  }
  function tip() {
    if (set.hover && set.hover.slice(0, 2) === 'v:') { valveTip(set.hover.slice(2)); return; } var id = set.hover, f = list.filter(function (q) { return q.id === id && q.ok; })[0]; if (!id || !view.items[id] || !f || view.items[id].draw !== 'in' || T.items < 9 || f.list) { noTip(); return; }
    var L1 = listOf(view, id, o, T.words, set.labels === 'all').rows, room1 = room(6), most = clamp(Math.floor((room1.y1 - room1.y0 - 16) / 15.5), 4, 13), n = L1.length; if (n > most) L1 = L1.slice(0, most - 1).concat([[(n - most + 1) + ' more ' + (o.onPick ? 'with a click' : 'readings'), '']]); if (!n) { noTip(); return; } var k = id + JSON.stringify(L1) + Math.round(f.x) + ',' + Math.round(f.y); if (k === tipSig) return; tipSig = k; tipOf = id;
    var a = 0, b = 0; L1.forEach(function (q) { a = Math.max(a, measure(q[0], 11.5, 400)); b = Math.max(b, measure(q[1], 11.5, 600)); }); var w = Math.ceil(a + b + 36), h = L1.length * 15.5 + 12, x = 0, y = 0, cheap = Infinity; boxes([f], cam, W, H); var trip = list.filter(function (q) { return q.esd && q.ok && q !== f; })[0];
    // beside the flag, on the side where it hides least of the item itself, of the button of the trip and nothing of its own flag
    [[f.x + f.w + 8, f.y], [f.x - w - 8, f.y], [f.x, f.y - h - 5], [f.x + f.w - w, f.y - h - 5], [f.x, f.y + f.h + 8], [f.x + f.w - w, f.y + f.h + 8]].forEach(function (q, i) {
      var x1 = clamp(q[0], room1.x0, Math.max(room1.x0, room1.x1 - w)), y1 = clamp(q[1], room1.y0, Math.max(room1.y0, room1.y1 - h)), lap = function (b, g) { return b ? Math.max(0, Math.min(x1 + w, b.x1 + g) - Math.max(x1, b.x0 - g)) * Math.max(0, Math.min(y1 + h, b.y1 + g) - Math.max(y1, b.y0 - g)) : 0; };
      var c = lap({ x0: f.x, y0: f.y, x1: f.x + f.w, y1: f.y + f.h }, 1) * 20 + lap(f.on, 0) + i; if (trip) c += lap({ x0: trip.x, y0: trip.y, x1: trip.x + trip.w, y1: trip.y + trip.h }, 0); if (c < cheap) { cheap = c; x = x1; y = y1; }
    });
    var D = [['r', x, y, w, h, '#ffffff', R.COLOURS.selected.light, 1.2]]; L1.forEach(function (q, i) { var yy = y + 6 + 15.5 * (i + 0.5) + 4; D.push(['t', x + 10, yy, q[0], 11.5, 400, SOFT, 'start'], ['t', x + w - 10, yy, q[1], 11.5, 600, INK, 'end']); }); svgPaint(gTip, D);
  }
  function toFlag(f) { if (f && els[f.id] && els[f.id].focus) els[f.id].focus(); }
  function tagOf(n) { while (n && n !== root) { var v = n.getAttribute && n.getAttribute('data-wsv'); if (v) return v; n = n.parentNode; } return ''; }
  function flagAt(n) { while (n && n !== root) { var v = n.getAttribute && n.getAttribute('data-wsv'); if (v && v.slice(0, 5) === 'flag:') return list.filter(function (f) { return f.id === v.slice(5); })[0]; n = n.parentNode; } return null; }
  function flagClick(f, e, via) { if (LK && !(f.esd && e && tagOf(e.target) === 'esd')) { if (LK.press && LK.press({ flag: f.id, item: f.item || null }, via, API)) return; if (f.mine) { if (f.item) pick(f.item); return; } } if (f.esd && e && tagOf(e.target) === 'esd') { work1('sdv101', via); return; } if (/^(seg|hyd):/.test(f.id)) { pipe(f.id.slice(4)); return; } if (f.run) { pick(f.item); return; } pick(f.item, f.big ? undefined : { tag: f.tag }); }
  // a second click within 300 ms: go to the item, and do nothing twice
  function tap(e) {
    noTip(); hovAt = Infinity; var v = tagOf(e.target), f = flagAt(e.target), via = (e.pointerType || kind) === 'touch' ? 'touch' : 'mouse', t = nowMs(), dbl = t - lastClick.t < 300 && lastClick.v === v; lastClick = { t: dbl ? -1e9 : t, x: -99, y: -99, v: v };
    if (v.slice(0, 5) === 'mark:') { if (!dbl) markClick(v.slice(5), via); return; }
    if (v.slice(0, 4) === 'act:') { if (!dbl) work1(v.slice(4), via); return; } if (f) { if (dbl) H0.focus(/^(seg|hyd):/.test(f.id) ? 'seg:' + f.id.slice(4) : f.item); else flagClick(f, e, via); return; } if (VIEWS[v]) { e.preventDefault(); H0.view(v === 'front' || v === 'left' || v === 'plan' || v === 'right' || v === 'back' ? (shown === v && !moved ? 'iso' : v) : v); }
  }
  // the hint stands where it covers no flag: at the foot, else at the head of the free room
  function hintAt() { var a = room(12), w = Math.min(a.x1 - a.x0, 350), x = (a.x0 + a.x1 - w) / 2, at = null; [a.y1 - 26, a.y0, a.y1 - 60, a.y1 - 94, a.y0 + 34].forEach(function (y) { [x, a.x1 - w, a.x0, (x + a.x1 - w) / 2, (x + a.x0) / 2].forEach(function (u) { var q = { x0: u, y0: y, x1: u + w, y1: y + 26 }; if (!at && !reserved().some(function (b) { return cut(q, b, 0); }) && !list.some(function (f) { return f.ok && cut(q, box(f, f.x, f.y), 2); })) at = [u, y]; }); }); at = at || [x, a.y1 - 26]; hint.style.top = at[1] + 'px'; hint.style.left = at[0] + w / 2 + 'px'; hint.classList.add('on'); hintT = nowMs(); }
  function wheel(e) { if (over || !view) return; if (!(nowMs() - engaged < 4000 || max || e.ctrlKey)) { hintAt(); return; } e.preventDefault(); engaged = nowMs(); var d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1) * (e.ctrlKey ? 3 : 1), p = rel(e); zoom(Math.exp(-clamp(d, -400, 400) * 0.0012), p.x, p.y); }
  function key(e) {
    var k = e.key, on = true, f = flagAt(e.target), ok, i; if (e.altKey || e.metaKey || (e.ctrlKey && k !== '+' && k !== '-')) return;
    var tg = tagOf(e.target), bs, open; if (tg.slice(0, 4) === 'act:') {      // a button of the opened flag
      bs = gOpen._n.filter(function (n) { return n._k === 'b'; }); i = bs.indexOf(e.target); if (k === 'Enter' || k === ' ') work1(tg.slice(4), 'key'); else if (/^Arrow/.test(k) && bs.length) bs[(i + (k === 'ArrowLeft' || k === 'ArrowUp' ? bs.length - 1 : 1)) % bs.length].focus(); else if (k === 'Escape') { open = list.filter(function (q) { return q.list; })[0]; toFlag(open); if (!o.onPick) H0.select(null); else on = false; } else on = false; }
    else if (tg.slice(0, 5) === 'mark:' && /^Arrow|^Home$|^End$|^Enter$|^ $/.test(k)) { if (k === 'Enter' || k === ' ') markClick(tg.slice(5), 'key'); else { ok = marks.filter(function (q) { return q.ok && q.press; }).sort(function (a, b) { return a.x - b.x; }); i = ok.map(function (q) { return q.id; }).indexOf(tg.slice(5)); i = k === 'Home' ? 0 : k === 'End' ? ok.length - 1 : (i + (k === 'ArrowLeft' || k === 'ArrowUp' ? ok.length - 1 : 1)) % ok.length; ok.forEach(function (q, n) { put(markEls[q.id], 'tabindex', n === i ? 0 : -1); }); markEls[ok[i].id].focus(); } }
    else if (k === 'Escape' && set.select && (!o.onPick || set.select.slice(0, 4) === 'seg:')) H0.select(null);
    else if (f && /^Arrow|^Home$|^End$/.test(k)) { ok = list.filter(function (q) { return q.ok; }).sort(function (a, b) { return a.x - b.x; }); i = ok.indexOf(f); i = k === 'Home' ? 0 : k === 'End' ? ok.length - 1 : (i + (k === 'ArrowLeft' || k === 'ArrowUp' ? ok.length - 1 : 1)) % ok.length; ok.forEach(function (q) { put(els[q.id], 'tabindex', q === ok[i] ? 0 : -1); }); els[ok[i].id].focus(); }
    else if (f && (k === 'Enter' || k === ' ')) flagClick(f, e, 'key');
    else if (e.shiftKey && /^Arrow/.test(k)) shift(k === 'ArrowLeft' ? 60 : k === 'ArrowRight' ? -60 : 0, k === 'ArrowUp' ? 60 : k === 'ArrowDown' ? -60 : 0);
    else if (k === 'ArrowLeft') turn(10, 0); else if (k === 'ArrowRight') turn(-10, 0); else if (k === 'ArrowUp') turn(0, 6); else if (k === 'ArrowDown') turn(0, -6);
    else if (k === '+' || k === '=') zoom(1.18); else if (k === '-' || k === '_') zoom(1 / 1.18); else if (k === 'h' || k === 'H') H0.view('overview');
    else if (k === 'p' || k === 'P') { bs = Object.keys(view.runs).map(function (q) { return pipeOf(view, 'seg:' + q); }).filter(Boolean); i = set.select ? bs.indexOf(set.select.slice(4)) : -1; if (bs.length) pipe(bs[(i + 1) % bs.length], true); }
    else { ok = MENU.filter(function (q) { return q[2] === k; })[0]; if (ok) H0.view(ok[0]); else on = false; }
    if (on) { e.preventDefault(); e.stopPropagation(); engaged = nowMs(); }
  }
  function lost(e) { e.preventDefault(); if (over || dead) return; dead = new Error('graphics lost'); dead.code = 'context-lost'; if (stands && o.onError) o.onError(dead, true); }      // while it is still being built the mount itself fails with this error
  function menuOff(e) { e.preventDefault(); }
  var EV = [[cv, 'pointerdown', down], [root, 'pointermove', move], [cv, 'pointerup', up], [cv, 'pointercancel', up], [cv, 'contextmenu', menuOff], [root, 'pointerleave', out], [root, 'pointerdown', function (e) { kind = e.pointerType || 'mouse'; }, true], [svg, 'click', tap], [root, 'wheel', wheel, { passive: false }], [root, 'keydown', key], [cv, 'webglcontextlost', lost], [doc, 'visibilitychange', letGo], [G, 'blur', letGo]];
  EV.forEach(function (q) { if (q[0] && q[0].addEventListener) q[0].addEventListener(q[1], q[2], q[3] || false); });
  // ── the picture for reports: 2400 × 1500, the state of the moment of the call, drawn from the same side as on the screen ──
  function report() {
    if (over || dead || !scene || !view || building) return null; var RW = 1600, RH = 1000, R0 = 1000, f = 1.5, own = LK && LK.report || null, foot1 = 0, live2 = o.getLive ? o.getLive() : null, st = live2 ? null : o.getState(), v = R.view(st, live2 ? { live: live2 } : undefined), was = view, T2 = tier(RW, RH), s2 = {}, k; for (k in set) s2[k] = set[k]; s2.report = true; s2.hover = null;
    if (v.key === was.key && v.sizes === was.sizes && v.src === was.src) view = v; if (d3(view, was)) { moving(); scene.flow(view, WAY1); }
    if (own) { foot1 = Math.round((typeof own.foot === 'function' ? own.foot(view) : own.foot) || 0); RH -= foot1; T2 = tier(RW, 1000); }      // RH: the height of the spread alone; under it the look draws its own panel
    paint(first.parts.concat(first.live || []), view, s2, scene.data, scene.n); if (LK) { paintLook(first.parts.concat(first.live || []), view, scene.data, scene.n, LK, API); scene.panes([scene.data]); } scene.table.needsUpdate = true;
    var area = { x0: 14, y0: 44, x1: RW - 14, y1: RH - 34 }, c; if (!moved && shown === 'overview') c = LK && LK.start ? fitTo(fitPoints(), LK.start.az, LK.start.el, RW, RH, area) : fitTo(FIT, -40, 26, RW, RH, area); else if (!moved && VIEWS[shown] && !VIEWS[shown].of) c = fitTo(FIT, VIEWS[shown].az, VIEWS[shown].el, RW, RH, { x0: 60, y0: 120, x1: RW - 60, y1: RH - 90 }); else c = { az: cam.az, el: cam.el, s: cam.s * Math.min(RW / W, RH / H), c: cam.c };
    scene.r.setPixelRatio(f); scene.r.setSize(RW, RH, false); scene.look(c, RW, RH); scene.outline(E1 ? [E0, E1] : [E0], basis(c.az, c.el).z, c.s * 1.5); scene.draw();
    var cn = doc.createElement('canvas'), x; cn.width = RW * f; cn.height = R0 * f; x = cn.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, cn.width, cn.height); if (x.createLinearGradient) { var gr = x.createLinearGradient(0, 0, 0, cn.height); gr.addColorStop(0, '#e6e9eb'); gr.addColorStop(0.46, '#f4f5f6'); gr.addColorStop(1, '#ffffff'); x.fillStyle = gr; x.fillRect(0, 0, cn.width, cn.height); } x.drawImage(cv, 0, 0, cn.width, RH * f); x.scale(f, f);
    var fl = making(s2, T2, {}), mp = cover(P32, I32, c, RW, RH), lg = set.legend ? legendSpot(view, s2, mp, { x0: 6, y0: 50, x1: RW - 14, y1: RH - 30 }, 1.12, 4, flameBox(c, RW, RH).slice(1)) : null, cb = { x: RW - 84, y: 104, s: 62 }; anchors(fl, c, RW, RH); boxes(fl, c, RW, RH); var kp = (lg ? [lg.box] : []).concat(LK && LK.cube === false ? [] : [{ x0: cb.x - 66, y0: cb.y - 66, x1: cb.x + 66, y1: cb.y + 186 }]).concat(flameBox(c, RW, RH)), mk = gMark ? marksOf(s2, T2) : [], mb = gMark ? putMarks(mk, c, RW, RH, kp, stackBox(c, RW, RH), mp, { x0: 10, y0: 40, x1: RW - 10, y1: RH - 34 }) : [];
    place(fl, { x0: 10, y0: 40, x1: RW - 10, y1: RH - 34, keep: kp, mind: stackBox(c, RW, RH).concat(arrowBoxes(c, RW, RH), mb) }, mp, 120); if (gMark) asideMarks(mk, fl, c, RW, RH, kp, stackBox(c, RW, RH), mp, { x0: 10, y0: 40, x1: RW - 10, y1: RH - 34 }); mk.forEach(function (q) { if (q.ok) inkPaint(x, markDraw(q), q.x, q.y); });
    if (LK) { x.fillStyle = '#e8ebed'; x.fillRect(0, 0, RW, 38); }      // a look may fit only a part of the spread: what stands out above does not run through the head
    inkPaint(x, leaders(fl)); fl.forEach(function (q) { if (q.ok) inkPaint(x, q.draw, Math.round(q.x) + 0.5, Math.round(q.y) + 0.5); }); if (lg) { if (lg.over) inkPaint(x, [['r', lg.box.x0 - 2, lg.box.y0 - 2, lg.box.x1 - lg.box.x0 + 4, lg.box.y1 - lg.box.y0 + 4, 'rgba(255,255,255,0.9)', RULE, 1]]); inkPaint(x, lg.draw); } if (!(LK && LK.cube === false)) inkPaint(x, cube(c.az, c.el, cb.x, cb.y, cb.s, true));
    var when = new Date(), p = view.page, src = view.src === 'live' ? 'Modbus data' : view.src === 'none' ? 'No data yet' : 'Simulator', bits = [src]; if (view.src === 'sim') { bits.push('test time ' + p.clock, p.running ? 'running' : 'paused'); if (p.invalid) bits.push('inputs not valid, last valid flow'); } bits.push(when.toLocaleDateString('en-GB') + ' ' + when.toTimeString().slice(0, 5));
    inkPaint(x, [['t', 20, 27, 'Surface well test spread' + (own && own.title ? ': ' + own.title : ''), 17, 700, INK, 'start'], ['t', RW - 20, 27, bits.join(' · '), 13.5, 400, SOFT, 'end'], ['p', 'M20 38H' + (RW - 20), '', RULE, 1], ['t', 20, RH - 14, remark(view), 12.5, 400, SOFT, 'start']]);
    if (own && own.paint) { x.save(); x.translate(0, RH); x.fillStyle = '#ffffff'; x.fillRect(0, 0, RW, foot1); try { own.paint(x, { w: RW, h: foot1 }, view, API); } catch (e) { try { console.warn('[' + (LK.name || 'view') + '] report', e); } catch (z) {} } x.restore(); }
    var url = null; try { url = cn.toDataURL('image/png'); } catch (e) {}
    ratio = 0; dView = true; dPaint = true; dFlags = true; dirty = true; if (W > 1 && H > 1) { size(false); table(true); } return url;                // the next frame draws the screen again, before it is shown
  }
  function d3(a, b) { return a !== b; }
  // ── the handle ──
  function live1() { return !over && !!view; }
  var H0 = {
    frame: function (state, seconds, l) { frame(state, seconds, l); },
    setPaused: function (yes) { paused = !!yes; letGo(); noTip(); tLast = nowMs(); if (!yes) { tView = -1e9; seen = ''; dirty = true; dText = true; if (fly) { cam = fly.b; fly = null; dView = true; } } },
    resize: function () { if (over) return; var w = Math.round(el.clientWidth || 0), h = Math.round(el.clientHeight || 0); if (w < 2 || h < 2 || (w === W && h === H)) return; W = w; H = h; T = tier(W, H); put(svg, 'viewBox', '0 0 ' + W + ' ' + H); keep = {}; dFlags = dPlace = dView = dirty = true; tMove = -1e9; if (view) refit(); },
    setInsets: function (i) { if (over || !i) return; var n = { top: +i.top || 0, bottom: +i.bottom || 0, left: +i.left || 0, right: +i.right || 0, card: i.card || null, keep: i.keep || [] }; if (JSON.stringify(n) === JSON.stringify(ins)) return; ins = n; dFlags = dPlace = true; if (view) refit(); },
    setInteraction: function (i) { max = !!(i && i.max); cv.style.touchAction = max ? 'none' : 'pan-y'; },
    select: function (id) { if (over) return; var p = id && live1() && String(id).slice(0, 4) === 'seg:' ? pipeOf(view, id) : ''; id = p ? 'seg:' + p : id || null; if (id === set.select) return; set.select = id; page = 0; dPaint = dFlags = dPlace = true; if (id && live1()) bring(id); },
    focus: function (id) { if (!live1()) return false; var pts, a = clear(); if (String(id).slice(0, 4) === 'seg:') { var ln = pipeOf(view, id); if (!ln) return false; pts = []; routes(view).forEach(function (q) { if (q[0].split(' ').indexOf(ln) >= 0) q[1].forEach(function (p) { pts.push(p[0], p[1], p[2]); }); }); if (!pts.length) return false; } else { if (!lay(view).place[id] || !view.items[id] || view.items[id].draw === 'absent') return false; pts = pointsOf([id]); } var mx = (a.x1 - a.x0) * 0.17, my = (a.y1 - a.y0) * 0.17; a.x0 += mx; a.x1 -= mx; a.y0 += my + 14; a.y1 -= my; var f = fitTo(pts, cam.az, clamp(cam.el, 12, 40), W, H, a); f.s = Math.min(f.s, 150); moved = true; round = false; f = centre(f, pts, a); go(f); return true; },
    view: function (name) { if (over || !VIEWS[name]) return false; opening = false; shown = name; moved = false; round = false; if (view) go(target(name)); return true; },
    fit: function () { return H0.view('overview'); }, zoomBy: function (f) { if (!live1() || !(f > 0)) return false; zoom(f); return true; },
    setOverlay: function (m) { set.overlay = ['phase', 'pressure', 'temperature', 'erosion'].indexOf(m) >= 0 ? m : 'phase'; dPaint = dFlags = dPlace = true; }, setLabels: function (m) { set.labels = m === 'off' || m === 'equip' ? m : 'all'; dFlags = dPlace = true; },
    setQuality: function (q) { wanted = q === 'low' || q === 'high' ? q : q === 'medium' ? 'high' : 'auto'; quality = wanted === 'low' ? 'low' : 'high'; stats.quality = quality; stats.lowPerf = quality === 'low'; slow = 0; dirty = true; }, setAutoOrbit: function () { return false; },
    setOption: function (n, v) { if (n === 'section' && !LK) { set.section = v === true; if (live1()) again(); return true; } if (n !== 'legend' && n !== 'list') return false; set[n] = n === 'legend' ? (v !== false && 'asked') : v !== false; dFlags = dPlace = true; return true; }, setReducedMotion: function (yes) { calm = !!yes; if (calm && fly) go(fly.b, true); }, refreshUnits: function () { keep = {}; wide = {}; dFlags = dPlace = true; },
    legend: function () { var l = view ? legend(view, set) : { mode: 'phase', min: 0, max: 0, unit: '', stops: [], services: [], signs: [] }; l.shown = legendHere(); return l; }, snapshot: function () { return over || !car ? null : car.snapshot(); },
    dispose: function () { if (over) return; over = true; EV.forEach(function (q) { if (q[0] && q[0].removeEventListener) q[0].removeEventListener(q[1], q[2], q[3] || false); }); if (LK && LK.end) { try { LK.end(); } catch (e) {} } marks = []; markEls = {}; if (sizer) sizer.disconnect(); if (car) car.end(); if (scene) scene.end(); if (root.parentNode) root.parentNode.removeChild(root); scene = mesh = first = E0 = E1 = B = P32 = I32 = FIT = view = null; list = []; els = {}; wide = {}; routesOf = { view: null, out: null }; },
    stats: stats, caps: { live: true, views: MENU, overlays: ['phase', 'pressure', 'temperature', 'erosion'], labels: ['all', 'equip', 'off'], quality: ['auto', 'high', 'low'], orbit: false, zoom: true, options: LK ? (LK.legend === false ? [] : [['legend', 'Legend in the picture', true]]) : [['section', 'Section', false], ['legend', 'Legend in the picture', true], ['list', 'Readings at the selected item', true]], shows: [] },                 // third part: on or off at the start
    peek: function () { return { cam: cam, flags: list, marks: marks, w: W, h: H, room: room(6), keep: reserved(), parts: first && first.parts, arrows: scene ? scene.arrowGeo.instanceCount : 0, legend: L, moved: moved, still: !dPlace && !dFlags && !work && !fly && !building }; }      // for tests and tools
  };
  function centre(f, pts, a) { var b = basis(f.az, f.el), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, i; for (i = 0; i < pts.length; i += 3) { var q = project(f, W, H, [pts[i], pts[i + 1], pts[i + 2]], b); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } return { az: f.az, el: f.el, s: f.s, c: add(add(f.c, b.x, ((x0 + x1) / 2 - (a.x0 + a.x1) / 2) / f.s), b.y, -((y0 + y1) / 2 - (a.y0 + a.y1) / 2) / f.s) }; }
  Object.defineProperty(H0, 'disposed', { enumerable: true, get: function () { return over; } }); Object.defineProperty(H0, 'compilePending', { enumerable: true, get: function () { return building ? 1 : 0; } });
  put(svg, 'viewBox', '0 0 ' + Math.max(1, W) + ' ' + Math.max(1, H)); H0.setQuality(wanted); H0.setInteraction({ max: false });
  if (typeof G.ResizeObserver === 'function') { sizer = new G.ResizeObserver(function () { if (!over) H0.resize(); }); sizer.observe(el); }
  return Promise.resolve(W3.loadThree()).then(function (THREE) {
    if (quit()) throw new Error('given up'); lib = THREE; scene = new Scene(THREE, cv, !!LK); var l = o.getLive(); return make(R.view(l ? null : o.getState(), l ? { live: l } : undefined));
  }).then(function () {
    function shown1(f) { return function () { if (W > 1 && H > 1) f(); }; }
    return DOOR.steps([function () { car = DOOR.carrier(LK && LK.host || el, report); scene.flow(view, WAY1); H0.resize(); if (LK) H0.api = API; heard(null); }, shown1(function () { cam = target('overview'); if (T.items === 1) { bring(aimed = aim(view)); if (fly) { cam = fly.b; fly = null; } } dView = true; }), shown1(function () { refresh(); }), shown1(function () { moving(true); table(); }), shown1(function () { scene.look(cam, W, H); scene.outline(E1 ? [E0, E1] : [E0], basis(cam.az, cam.el).z, cam.s); })].concat((LK ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 1, 2, 3, 4, 5]).map(function (k) { return shown1(function () { scene.warm(k); }); }), [shown1(function () { size(false); })]).concat([1, 2, 3, 4, 5, 6].map(function () { return shown1(function () { if (dPlace) settle(25); }); }), [shown1(function () { if (dPlace) settle(); }), shown1(function () { drawCube(); render(); })]), { gone: quit });
  }).then(function () { if (dead) throw dead; tMove = -1e9; stands = true; return H0; }).catch(function (e) { var x = dead; if (!over) H0.dispose(); throw x || e; });
}

// ═══ 12 The spread with perspective: Four cameras, Walk the line ════════
// A camera here is {eye: [x, y, z], az, el, fov}: where the eye is (metres of the spread), where it looks (degrees; az and el as in the drawing: from which side and height the thing is seen, so a level
// look has el 0 and a look upwards a negative el), and the height of the picture in degrees. toward() makes one from an eye and a point, around() one that shows some points whole.
function toward(eye, at, fov) { var d = sub(eye, at), L = len(d) || 1; return { eye: eye, az: Math.atan2(d[0], d[2]) * 180 / PI, el: Math.asin(clamp(d[1] / L, -1, 1)) * 180 / PI, fov: fov || 45 }; }
function focal(cam, h) { return h / 2 / Math.tan((cam.fov || 45) * PI / 360); }                 // px at 1 m distance
function seen3(cam, w, h, p, b) { b = b || basis(cam.az, cam.el); var d = sub(p, cam.eye), z = -dot(d, b.z), f = focal(cam, h) / Math.max(0.01, z); return { x: w / 2 + dot(d, b.x) * f, y: h / 2 - dot(d, b.y) * f, d: z, s: f, behind: z < 0.1 }; }      // d = metres before the eye, s = px per metre there
// the nearest eye in this direction from which all points lie inside the rectangle r (px of the window w × h)
function around(points, az, el, fov, w, h, r) {
  var b = basis(az, el), f = h / 2 / Math.tan(fov * PI / 360), i, k, z0 = -1e9, q = points.map(function (p) { return [dot(p, b.x), dot(p, b.y), dot(p, b.z)]; }); r = r || { x0: 0, y0: 0, x1: w, y1: h }; q.forEach(function (p) { z0 = Math.max(z0, p[2]); });
  var L = [(r.x0 - w / 2) / f, (r.x1 - w / 2) / f, (h / 2 - r.y1) / f, (h / 2 - r.y0) / f];                                  // the four sides as slopes
  function at(D) { var a = [-1e9, 1e9, -1e9, 1e9]; q.forEach(function (p) { var z = D - p[2]; a[0] = Math.max(a[0], p[0] - L[1] * z); a[1] = Math.min(a[1], p[0] - L[0] * z); a[2] = Math.max(a[2], p[1] - L[3] * z); a[3] = Math.min(a[3], p[1] - L[2] * z); }); return a; }
  var lo = z0 + 0.3, hi = z0 + 400; for (i = 0; i < 40; i++) { k = (lo + hi) / 2; var a = at(k); if (a[0] <= a[1] && a[2] <= a[3]) hi = k; else lo = k; } a = at(hi);
  return { eye: add(add(mul(b.x, (a[0] + a[1]) / 2), b.y, (a[2] + a[3]) / 2), b.z, hi), az: az, el: el, fov: fov };
}
// the outline for an eye: which faces are turned to it is asked for every edge at its own place
function edgesFrom(E, cam, f, out, n) {
  var b = basis(cam.az, cam.el), ex = cam.eye[0], ey = cam.eye[1], ez = cam.eye[2], i = 0, L = E.length, o = n * 7;
  for (; i < L; i += 14) {
    var k = E[i + 12], x = ex - E[i], y = ey - E[i + 1], z = ez - E[i + 2], d = x * b.z[0] + y * b.z[1] + z * b.z[2]; if (d < 0 && (ex - E[i + 3]) * b.z[0] + (ey - E[i + 4]) * b.z[1] + (ez - E[i + 5]) * b.z[2] < 0) continue;      // behind the eye
    if (k !== 2) { if (k > 9 && k - 10 > f / Math.max(0.1, d)) continue; var p = E[i + 6] * x + E[i + 7] * y + E[i + 8] * z > 1e-5, q = E[i + 9] * x + E[i + 10] * y + E[i + 11] * z > 1e-5; if (k ? !(p || q) : p === q) continue; }
    out[o] = E[i]; out[o + 1] = E[i + 1]; out[o + 2] = E[i + 2]; out[o + 3] = E[i + 3]; out[o + 4] = E[i + 4]; out[o + 5] = E[i + 5]; out[o + 6] = E[i + 13]; o += 7;
  }
  return o / 7;
}
// what a straight look from o along d (length 1) meets first → {part, d, at}
function ray(m, B, o, d, most) {
  var best = most || 1e9, part = null, k, i, P = m.P; for (k = 0; k < B.length; k++) {
    var q = B[k]; if (!q || m.parts[k].gone) continue; var c = sub(q.c, o), t = dot(c, d); if (t + q.r < 0 || t - q.r > best || dot(c, c) - t * t > q.r * q.r) continue;
    for (i = m.parts[k].i0; i < m.parts[k].i1; i += 3) {
      var a = m.I[i] * 3, b = m.I[i + 1] * 3, e = m.I[i + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[e] - ax, vy = P[e + 1] - ay, vz = P[e + 2] - az, hx = d[1] * vz - d[2] * vy, hy = d[2] * vx - d[0] * vz, hz = d[0] * vy - d[1] * vx, det = ux * hx + uy * hy + uz * hz;
      if (det < 1e-12) continue; var sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * hx + sy * hy + sz * hz) / det; if (u < 0 || u > 1) continue; var wx = sy * uz - sz * uy, wy = sz * ux - sx * uz, wz = sx * uy - sy * ux, v = (d[0] * wx + d[1] * wy + d[2] * wz) / det; if (v < 0 || u + v > 1) continue; t = (vx * wx + vy * wy + vz * wz) / det; if (t > 0.02 && t < best) { best = t; part = m.parts[k]; }
    }
  }
  return part ? { part: part, d: best, at: add(o, d, best) } : null;
}
var SKY = { top: '#b9cbdc', low: '#eef1f1', ground: '#d9d9cf', far: '#e9ebe7', lines: 0.05 };
// world(canvas, o) → Promise of the spread as a scene for several windows of one canvas (one WebGL context). o, all optional:
//   getState(), getLive()          as the options of a picture
//   section(id, view)              items that stand open; key(view), drop(part, view), add(m, view), live(list, view), draw(m, o, view): as in a look
//   plate(item, view) → false      the plate with the letters of this item is left out (its parts are, too)
//   paint(part, view, base, null, window id)   colours, as in a look, for each window on its own when o.own is true
//   sun: [az, el]                  where the light stands (default -33, 46): it does not go with the eye. It throws a shadow on the ground (shadow: false = none)
//   onError(error, fatal), gone()  gone() → true = nobody waits for it any more (while it is built; hand on that of the picture)
function world(cv, o) {
  var doc = cv.ownerDocument, R = rigView(), W3 = G.WTS_3d, w = {}, over = false, dead = null, scene = null, view = null, m0 = null, E0 = null, E1 = null, seen = '', busy = false, later = null, tops = {}, liveSig = '', ver = 0, ver0 = 0, flowSig = null, cutNow = null, sigNow = '', wins = {}, set = { select: null, hover: null, overlay: 'phase', labels: 'all', fmt: o.fmt, fmtParts: o.fmtParts, units: o.units }, W = 1, H = 1, ratio = 1, T3 = null, sky = null, mat = {}, dPaint = true, sun = o.sun || [-33, 46];
  if (!R || !W3 || typeof W3.loadThree !== 'function') return Promise.reject(new Error('the rig view or the 3D library loader is missing'));
  function cutOf(v) { return o.section ? function (id) { return o.section(id, v); } : false; } function sigOf(v) { return sectSig(o.section, v) + '|' + (o.key ? o.key(v) : ''); }
  function lost(e) { e.preventDefault(); if (over || dead) return; dead = new Error('graphics lost'); dead.code = 'context-lost'; if (o.onError) o.onError(dead, true); }
  cv.addEventListener('webglcontextlost', lost, false);
  function quit() { return over || !!dead || (!m0 && typeof o.gone === 'function' && o.gone()); }
  function build(v) {
    var cut = cutOf(v), sig = sigOf(v), s = shapes(v, false, cut), m = s.mesh; busy = true; if (o.plate) m.noPlate = function (id) { return o.plate(id, v) === false; };
    return DOOR.steps(s.steps.concat(o.add ? [function () { m.dx = 0; o.add(m, v); }] : [], [function () { m.end(); if (o.drop) prune(m, v, o.drop); }, function () { m.F = new Float32Array(m.E); m.E = null; }, function () { m.PF = new Float32Array(m.P); m.IF = new Uint32Array(m.I); m.B = bounds(m); }, function () { arrows(v); },
      function () { scene.fixed(m, v, doc, cut); }, function () { scene.shadow(); }, function () { if (o.shadow !== false) scene.shadow(basis(sun[0], sun[1]).z); }, function () { if (scene.shape) { scene.shape.dispose(); scene.shape = null; } }, function () { m0 = { P: m.PF, I: m.IF, D: m.D, parts: m.parts, B: m.B }; E0 = m.F; m.P = m.N = m.I = null; view = v; cutNow = cut; sigNow = sig; liveSig = ''; flowSig = null; busy = false; ver++; ver0++; dPaint = true; moving(); flowing(); }]), { gone: quit });
  }
  function moving() { var l = liveParts(view, 60, tops, cutNow), k; if (o.live) l = o.live(l, view) || l; k = JSON.stringify(l); if (k === liveSig) return false; liveSig = k; var m = live(l, m0.parts.length, view, o); E1 = new Float32Array(m.E); scene.moving(m); m0.live = m.parts; ver++; dPaint = true; return true; }
  function flowing() { var k = Object.keys(view.lines).filter(function (q) { return view.lines[q].st === 'flow'; }).join(); if (k === flowSig) return false; flowSig = k; scene.flow(view); return true; }
  function again(v) { return build(v).then(function () { if (w.onBuilt) w.onBuilt(view); if (later) { var q = later; later = null; seen = ''; w.take(q[0], q[1]); } }, function (e) { busy = false; if (!over && !dead && o.onError) o.onError(e, true); }); }
  // what the state says now. → null = nothing new, else the difference (WTS_simRig.diff). Another spread, or another section, is built in steps beside the old one; onBuilt() tells when it stands
  // v: the rig view of this state when the caller has it already. Not more often than a view changes: K.mount gives a difference (d) at most every 120 ms
  w.take = function (state, lv, v) {
    if (over || dead || !view) return null; var k = lv ? 'l' + lv.at : state ? [state.t, state.flowSeq, state.alarmVersion, state.running, state.rigup && state.rigup.v].join() : 'none'; if (k === seen && !lv && sigOf(view) === sigNow) return null; if (busy) { later = [state, lv]; return null; }
    v = v || R.view(state, lv ? { live: lv } : undefined); var d = R.diff(view, v); seen = k; if (d.key || d.sizes || sigOf(v) !== sigNow) { again(v); return null; } if (!d.any) return null; view = v; var any = flowing(); any = moving() || any; if (d.lines.length || d.valves.length || d.items.length || d.ranges) dPaint = true; return d;
  };
  w.rebuild = function () { if (view && !busy) return again(view); return Promise.resolve(); };
  w.repaint = function () { dPaint = true; };
  w.size = function (ww, hh, r) { W = Math.max(1, ww); H = Math.max(1, hh); ratio = r || 1.5; scene.r.setPixelRatio(ratio); scene.r.setSize(W, H, false); };
  w.basis = basis; w.toward = toward; w.around = around; w.project = seen3;
  // the way a point of a window looks, and what stands there
  w.way = function (cam, ww, hh, x, y) { var b = basis(cam.az, cam.el), f = focal(cam, hh); return norm(add(add(mul(b.z, -1), b.x, (x - ww / 2) / f), b.y, (hh / 2 - y) / f)); };
  w.hit = function (cam, ww, hh, x, y) { return m0 ? ray(m0, m0.B, cam.eye, w.way(cam, ww, hh, x, y)) : null; };
  // is a place in sight: nothing stands more than slack metres before it
  w.sees = function (cam, p, slack) { if (!m0) return true; var d = sub(p, cam.eye), L = len(d), h = ray(m0, m0.B, cam.eye, mul(d, 1 / L), L); return !h || h.d > L - (slack || 0.3); };
  w.placeOf = function (id) { return view && lay(view).place[id] ? corners(id, view) : []; };
  function table(id) {
    var t = wins[id], own = o.own === true, q = own ? t : wins[''] || (wins[''] = {}); if (!q.data) { q.data = own ? new Uint8Array(scene.n * 8) : scene.data; q.tex = scene.table; if (own) { q.tex = new T3.DataTexture(q.data, scene.n, 2, T3.RGBAFormat, T3.UnsignedByteType); q.tex.minFilter = q.tex.magFilter = T3.NearestFilter; q.tex.generateMipmaps = false; } q.pv = -1; }
    if (dPaint || q.pv !== ver) { q.pv = ver; var parts = m0.parts.concat(m0.live || []); paint(parts, view, set, q.data, scene.n); paintLook(parts, view, q.data, scene.n, { paint: function (p, v, b) { var r = o.paint ? o.paint(p, v, b, null, own ? id : '') : null; return p.role === 'grid' && !r ? { a: 0 } : r; } }, null, own ? id : ''); q.tex.needsUpdate = true; }
    return q;
  }
  // the lines of a window: written again only when its camera or the shapes have changed; when only needles and levels move, only their few lines behind the others
  function outline(q, cam, h) {
    var sig = [ver0, cam.eye.join(), cam.az, cam.el, cam.fov, h].join('|'), g = q.geo, n = (E0.length + (E1 ? E1.length : 0)) / 14, all = q.sig !== sig; if (!all && q.live === ver) return; q.sig = sig; q.live = ver;
    if (!g) { g = q.geo = new T3.InstancedBufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(scene.quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); } if (!q.buf || q.buf.length < n * 7) { all = true; n += 400; if (q.ib) g.dispose(); q.buf = new Float32Array(n * 7); q.ib = new T3.InstancedInterleavedBuffer(q.buf, 7, 1); q.ib.setUsage(T3.DynamicDrawUsage); g.setAttribute('sA', new T3.InterleavedBufferAttribute(q.ib, 3, 0)); g.setAttribute('sB', new T3.InterleavedBufferAttribute(q.ib, 3, 3)); g.setAttribute('aId', new T3.InterleavedBufferAttribute(q.ib, 1, 6)); }
    if (all) q.n0 = edgesFrom(E0, cam, focal(cam, h), q.buf, 0); n = E1 ? edgesFrom(E1, cam, focal(cam, h), q.buf, q.n0) : q.n0; g.instanceCount = n; q.ib.clearUpdateRanges(); q.ib.addUpdateRange(all ? 0 : q.n0 * 7, (n - (all ? 0 : q.n0)) * 7); q.ib.needsUpdate = true;
  }
  function camera(cam, ww, hh) {
    var k = scene.eye || (scene.eye = new T3.Camera()), b = basis(cam.az, cam.el), e = cam.eye, near = 0.08, far = 170, t = near * Math.tan((cam.fov || 45) * PI / 360), r = t * ww / hh, U = scene.U, l = basis(sun[0], sun[1]).z; k.matrixAutoUpdate = false; k.matrixWorldAutoUpdate = false;
    k.projectionMatrix.set(near / r, 0, 0, 0, 0, near / t, 0, 0, 0, 0, -(far + near) / (far - near), -2 * far * near / (far - near), 0, 0, -1, 0); if (k.projectionMatrixInverse) k.projectionMatrixInverse.copy(k.projectionMatrix).invert();
    k.matrix.set(b.x[0], b.y[0], b.z[0], e[0], b.x[1], b.y[1], b.z[1], e[1], b.x[2], b.y[2], b.z[2], e[2], 0, 0, 0, 1); k.matrixWorld.copy(k.matrix); k.matrixWorldInverse.copy(k.matrixWorld).invert();
    U.uL.value.set(l[0], l[1], l[2]); U.uE.value.set(e[0], e[1], e[2]); U.uP.value = 1; U.uR.value.set(ww, hh); U.uK.value = 1; U.uF.value = focal(cam, hh); U.uX.value.set(b.x[0], b.x[1], b.x[2]); U.uY.value.set(b.y[0], b.y[1], b.y[2]); U.uZ.value.set(b.z[0], b.z[1], b.z[2]); U.uA.value.set(r / near, t / near); return k;
  }
  // the arrows of one window: only those for which q.arrows(list of line ids, view) is true, and still only where the line flows. A buffer of its own, written when the flow or the spread changes
  function arrowsIn(t, q) {
    var g = t.ag, sig = ver0 + '|' + flowSig; if (!g) { g = t.ag = new T3.InstancedBufferGeometry(); g.setAttribute('position', scene.arrowGeo.attributes.position); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6]); [['sA', 3], ['sB', 3], ['aR', 1]].forEach(function (a) { g.setAttribute(a[0], new T3.InstancedBufferAttribute(new Float32Array(ARROW_MAX * a[1]), a[1])); }); }
    if (t.asig !== sig || t.afn !== q.arrows) { t.asig = sig; t.afn = q.arrows; Scene.prototype.flow.call({ arrowGeo: g }, view, function (ids, v) { return q.arrows(ids, v) ? undefined : false; }); } return g;
  }
  // the plates with letters of one window: only those of the items for which q.signs(item, view) is true
  function signsIn(t, q) {
    var m = scene.signs, I = []; if (!m._all) m._all = m.geometry; if (t.sver === m && t.sfn === q.signs) return t.sg; if (t.sg) t.sg.dispose(); m._of.forEach(function (id, i) { if (q.signs(id, view)) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    t.sver = m; t.sfn = q.signs; t.sg = new T3.BufferGeometry(); t.sg.setAttribute('position', m._all.attributes.position); t.sg.setAttribute('uv', m._all.attributes.uv); t.sg.setIndex(I); return t.sg;
  }
  // draws every window of the list, over the whole canvas: [{id, x, y, w, h (px, from the upper left corner), cam, sky: false = clear ground, arrows: false = none, or a function(line ids, view) → true = here, signs: a function(item, view) → true = its plate with letters is here}]. Always all of them: what is not drawn is empty afterwards
  w.draw = function (list) {
    if (over || dead || !view || !m0) return false; var r = scene.r, tabs = []; r.info.reset(); r.setScissorTest(true); list.forEach(function (q) { var t = wins[q.id || 'one'] || (wins[q.id || 'one'] = {}); q._t = table(q.id || 'one'); if (tabs.indexOf(q._t.data) < 0) tabs.push(q._t.data); }); scene.panes(tabs);
    list.forEach(function (q) { if (!(q.w > 1 && q.h > 1)) return; var id = q.id || 'one', t = wins[id], k = camera(q.cam, q.w, q.h); scene.U.uT.value = q._t.tex; outline(t, q.cam, q.h); r.setViewport(q.x, H - q.y - q.h, q.w, q.h); r.setScissor(q.x, H - q.y - q.h, q.w, q.h); scene.lines.geometry = t.geo; sky.visible = q.sky !== false; scene.arrows.visible = q.arrows !== false; scene.arrows.geometry = typeof q.arrows === 'function' ? arrowsIn(t, q) : scene.arrowGeo; if (scene.signs && (q.signs || scene.signs._all)) scene.signs.geometry = q.signs ? signsIn(t, q) : scene.signs._all; r.clear(); r.render(scene.scene, k); });
    if (scene.signs && scene.signs._all) scene.signs.geometry = scene.signs._all; r.setScissorTest(false); dPaint = false; w.stats.drawCalls = r.info.render.calls; w.stats.triangles = r.info.render.triangles; return true;
  };
  // the same windows as a still picture for a report: a new canvas of ww × hh px times r
  w.still = function (list, ww, hh, r) { if (over || dead || !view) return null; var was = [W, H, ratio], c = doc.createElement('canvas'), x; w.size(ww, hh, r || 1.5); w.draw(list); c.width = Math.round(ww * (r || 1.5)); c.height = Math.round(hh * (r || 1.5)); x = c.getContext('2d'); x.drawImage(cv, 0, 0, c.width, c.height); w.size(was[0], was[1], was[2]); return c; };
  w.end = function () { if (over) return; over = true; cv.removeEventListener('webglcontextlost', lost, false); if (!scene) return; Object.keys(wins).forEach(function (k) { if (wins[k].geo) wins[k].geo.dispose(); if (wins[k].ag) wins[k].ag.dispose(); if (wins[k].sg) wins[k].sg.dispose(); if (wins[k].tex && wins[k].tex !== scene.table) wins[k].tex.dispose(); }); Object.keys(mat).forEach(function (k) { mat[k].dispose(); }); if (sky) { scene.scene.remove(sky); sky.geometry.dispose(); } scene.lines.geometry = scene.lineGeo; scene.lines.material = scene.line; scene.arrows.material = scene.arrow; scene.arrows.geometry = scene.arrowGeo; scene.end(); scene = m0 = E0 = E1 = view = null; wins = {}; };
  w.stats = { drawCalls: 0, triangles: 0 }; w.set = set;
  Object.defineProperty(w, 'view', { enumerable: true, get: function () { return view; } }); Object.defineProperty(w, 'busy', { enumerable: true, get: function () { return busy; } }); Object.defineProperty(w, 'parts', { enumerable: true, get: function () { return m0 ? m0.parts : []; } });
  function materials() {
    var U = scene.U, C = o.sky || SKY, v3 = function (c) { c = rgb(c); return 'vec3(' + c.map(function (q) { return (q / 255).toFixed(4); }).join() + ')'; }; U.uF = { value: 500 }; U.uZ = { value: new T3.Vector3() }; U.uA = { value: new T3.Vector2(1, 1) };
    // a line is cut off at the eye, and drawn a thousandth nearer than it is, which moves nothing on the picture but keeps it on its own surface. Far away it is thinner
    mat.line = new T3.ShaderMaterial({ uniforms: U, depthWrite: false, side: T3.DoubleSide,
      vertexShader: 'attribute vec3 sA; attribute vec3 sB; attribute float aId; uniform sampler2D uT; uniform vec2 uR; uniform float uF; varying vec3 vC; void main(){ vec4 t = texelFetch(uT, ivec2(int(aId+0.5),1), 0); vC = t.rgb; vec4 a = viewMatrix*vec4(sA,1.0), b = viewMatrix*vec4(sB,1.0); float N = -0.1; if ((a.z > N && b.z > N) || t.a < 0.001) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; } if (a.z > N) a = mix(a,b,(N-a.z)/(b.z-a.z)); else if (b.z > N) b = mix(b,a,(N-b.z)/(a.z-b.z)); a.xyz *= 0.9990; b.xyz *= 0.9990; vec4 A = projectionMatrix*a, B = projectionMatrix*b; vec2 d = (B.xy/B.w-A.xy/A.w)*uR; float L = length(d); d = L > 0.0001 ? d/L : vec2(1.0,0.0); vec4 p = position.x < 0.5 ? A : B; float k = clamp(uF/p.w/43.0, 0.45, 1.45); p.xy += (vec2(-d.y,d.x)*position.y + d*(position.x*2.0-1.0)*0.8)*(t.a*4.25*k)/uR*p.w; gl_Position = p; }',
      fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC,1.0); }' });
    mat.arrow = new T3.ShaderMaterial({ uniforms: U, depthWrite: false, side: T3.DoubleSide,
      vertexShader: 'attribute vec3 sA; attribute vec3 sB; attribute float aR; uniform vec2 uR; uniform float uF; void main(){ float R = abs(aR), Q = step(5.0,R); R -= 10.0*Q; vec4 v = viewMatrix*vec4(sA,1.0), u = viewMatrix*vec4(sA+sB*0.2,1.0); if (v.z > -0.6 || u.z > -0.3) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; } vec2 d = u.xy/-u.z-v.xy/-v.z; float L = length(d)*-v.z; d = L > 0.0001 ? normalize(d) : vec2(1.0,0.0); vec2 n = vec2(-d.y,d.x); if (n.y < -0.05 || (abs(n.y) <= 0.05 && n.x < 0.0)) n = -n; if (aR < 0.0) n = -n; vec4 p = projectionMatrix*v; float s = uF/p.w, k = clamp(s/43.0, 0.55, 1.7); p.xy += (n*(R*s + mix(6.5,3.4,Q)*k) + (d*position.x + vec2(-d.y,d.x)*position.y)*k*clamp(R*14.0,0.62,1.0))*2.0/uR*p.w; gl_Position = L < 0.05 ? vec4(2.0,2.0,2.0,1.0) : p; }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(0.078,0.098,0.114,1.0); }' });
    // sky and ground, one colour for every direction of the look; lines on the ground every 5 m, lost in the distance
    mat.sky = new T3.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy,0.0,1.0); }',
      fragmentShader: 'uniform vec3 uX, uY, uZ, uE; uniform vec2 uA; varying vec2 vP; void main(){ vec3 d = normalize(uX*(vP.x*uA.x) + uY*(vP.y*uA.y) - uZ); vec3 c; if (d.y > 0.0) c = mix(' + v3(C.low) + ',' + v3(C.top) + ', smoothstep(0.0,0.55,d.y)); else { float t = (uE.y+0.02)/max(-d.y,0.0005); vec2 g = (uE.xz + d.xz*t)/5.0; vec2 q = abs(fract(g-0.5)-0.5)/max(fwidth(g),vec2(1e-4)); float l = 1.0-min(min(q.x,q.y),1.0); c = ' + v3(C.ground) + '; c -= l*' + (C.lines || 0).toFixed(3) + '*exp(-t/40.0); c = mix(c,' + v3(C.far) + ', 1.0-exp(-t/55.0)); c = mix(c,' + v3(C.low) + ', smoothstep(-0.03,0.0,d.y)); } gl_FragColor = vec4(c,1.0); }' });
    sky = new T3.Mesh(new T3.PlaneGeometry(2, 2), mat.sky); sky.frustumCulled = false; sky.renderOrder = -10; scene.scene.add(sky); scene.lines.material = mat.line; scene.arrows.material = mat.arrow; scene.r.autoClear = false;
  }
  return Promise.resolve(W3.loadThree()).then(function (THREE) { if (quit()) throw new Error('given up'); T3 = THREE; scene = new Scene(THREE, cv, true); materials(); var l = o.getLive ? o.getLive() : null; return build(R.view(l ? null : o.getState ? o.getState() : null, l ? { live: l } : undefined)); }).then(function () { if (dead) throw dead; return w; }).catch(function (e) { var x = dead; if (!over) w.end(); throw x || e; });
}

// ═══ 13 A picture of some parts without the graphics card: Process train ═
// flat(view, o) → a canvas with a clear ground, drawn on the processor (needs no WebGL). It looks as the drawing does: same light, same outlines, no plates with letters, no arrows.
// o: {cam: {az, el, c: middle, s: px per metre}, w, h (px), ratio: px of the screen for one (2), keep(part) → true, move(part) → [dx, dy, dz] metres or null, section(id, view), paint(part, view, base) as in a look}
var flatOf = { sig: null, m: null };
function flat(view, o, doc) { var c = (doc || G.document).createElement('canvas'), q = o.ratio || 2, x, im, r; c.width = Math.max(1, Math.round(o.w * q)); c.height = Math.max(1, Math.round(o.h * q)); x = c.getContext('2d'); im = x.createImageData(c.width, c.height); if (!im || !im.data) return c; r = flatPixels(view, o); im.data.set(r.C); x.putImageData(im, 0, 0); return c; }
function flatPixels(view, o) {
  var q = o.ratio || 2, W = Math.max(1, Math.round(o.w * q)), H = Math.max(1, Math.round(o.h * q)), cam = o.cam, S = cam.s * q, cut = o.section ? function (id) { return o.section(id, view); } : false, sig = [view.key, JSON.stringify(view.sizes), sectSig(o.section, view)].join('|'), b = basis(cam.az, cam.el), l = basis(cam.az + SUN[0], clamp(SUN[1] + (cam.el - 26) * 0.35, 25, 75)).z;
  if (flatOf.sig !== sig) flatOf = { sig: sig, m: build(view, false, cut) }; var m0 = flatOf.m, m1 = live(liveParts(view, S, {}, cut), m0.parts.length, view), parts = m0.parts.concat(m1.parts), n = parts.length, T = new Uint8Array(n * 8), Zb = new Float32Array(W * H).fill(-1e9), C = new Uint8ClampedArray(W * H * 4), on = [], mv = [], enc = flat.enc, i;
  paint(parts, view, { select: null, hover: null, overlay: 'phase', labels: 'all' }, T, n); paintLook(parts, view, T, n, { paint: o.paint }, null, ''); if (!enc) { enc = flat.enc = new Uint8Array(4097); for (i = 0; i <= 4096; i++) { var e = i / 4096; enc[i] = Math.round(255 * (e < 0.0031308 ? e * 12.92 : 1.055 * Math.pow(e, 1 / 2.4) - 0.055)); } }
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  parts.forEach(function (p, k) { on[k] = !(o.keep && !o.keep(p)); mv[k] = on[k] && o.move ? o.move(p) : null; });
  var ox = W / 2 - dot(cam.c, b.x) * S, oy = H / 2 + dot(cam.c, b.y) * S, X3 = [0, 0, 0], Y3 = [0, 0, 0], D3 = [0, 0, 0], L3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  function put(k, p, d, r, g, u, a) { if (d <= Zb[p]) return; var j = p * 4; r = enc[Math.min(4096, r * 4096 | 0)]; g = enc[Math.min(4096, g * 4096 | 0)]; u = enc[Math.min(4096, u * 4096 | 0)]; if (a > 0.99) { Zb[p] = d; C[j] = r; C[j + 1] = g; C[j + 2] = u; C[j + 3] = 255; } else over(j, r, g, u, a); }
  function over(j, r, g, u, a) { var A = C[j + 3] / 255, t = a + A * (1 - a); if (t <= 0) return; C[j] = (r * a + C[j] * A * (1 - a)) / t; C[j + 1] = (g * a + C[j + 1] * A * (1 - a)) / t; C[j + 2] = (u * a + C[j + 2] * A * (1 - a)) / t; C[j + 3] = t * 255; }
  function solid(m, glass) {
    m.parts.forEach(function (p) {
      var k = p.id, a = T[k * 4 + 3] / 255, v = mv[k], i, j, x, y; if (!on[k] || a < 0.01 || (a < 0.99) !== glass) return; var c0 = lin(T[k * 4]), c1 = lin(T[k * 4 + 1]), c2 = lin(T[k * 4 + 2]), vx = v ? v[0] : 0, vy = v ? v[1] : 0, vz = v ? v[2] : 0;
      for (i = p.i0; i < p.i1; i += 3) {
        for (j = 0; j < 3; j++) { var t = m.I[i + j] * 3, px = m.P[t] + vx, py = m.P[t + 1] + vy, pz = m.P[t + 2] + vz, u = m.N[t + 1] * 0.5 + 0.5, f = 0.4934 * Math.max(0, m.N[t] * l[0] + m.N[t + 1] * l[1] + m.N[t + 2] * l[2]); X3[j] = ox + (px * b.x[0] + py * b.x[1] + pz * b.x[2]) * S; Y3[j] = oy - (px * b.y[0] + py * b.y[1] + pz * b.y[2]) * S; D3[j] = px * b.z[0] + py * b.z[1] + pz * b.z[2]; L3[j][0] = c0 * ((0.3372 + 0.6628 * u) * 0.6366 + f); L3[j][1] = c1 * ((0.3712 + 0.6288 * u) * 0.6366 + f); L3[j][2] = c2 * ((0.402 + 0.598 * u) * 0.6366 + f); }
        var ar = (X3[1] - X3[0]) * (Y3[2] - Y3[0]) - (X3[2] - X3[0]) * (Y3[1] - Y3[0]); if (ar >= -1e-6) continue;      // turned away
        var x0 = Math.max(0, Math.ceil(Math.min(X3[0], X3[1], X3[2]) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(X3[0], X3[1], X3[2]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(Y3[0], Y3[1], Y3[2]) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(Y3[0], Y3[1], Y3[2]) - 0.5)), g = 1 / ar;
        for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) { var qx = x + 0.5, qy = y + 0.5, w1 = ((qx - X3[0]) * (Y3[2] - Y3[0]) - (X3[2] - X3[0]) * (qy - Y3[0])) * g, w2 = ((X3[1] - X3[0]) * (qy - Y3[0]) - (qx - X3[0]) * (Y3[1] - Y3[0])) * g, w0 = 1 - w1 - w2; if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue; put(k, y * W + x, w0 * D3[0] + w1 * D3[1] + w2 * D3[2], w0 * L3[0][0] + w1 * L3[1][0] + w2 * L3[2][0], w0 * L3[0][1] + w1 * L3[1][1] + w2 * L3[2][1], w0 * L3[0][2] + w1 * L3[1][2] + w2 * L3[2][2], a); }
      }
    });
  }
  function lines(m) {
    var B = [], N = edges(m.E, b.z, B, 0, S / q), i, s;
    for (i = 0; i < N; i++) {
      var k = B[i * 7 + 6], lw = T[(n + k) * 4 + 3] / 60 * q; if (!on[k] || !(lw > 0)) continue; var v = mv[k] || [0, 0, 0], r = T[(n + k) * 4], g = T[(n + k) * 4 + 1], u = T[(n + k) * 4 + 2], A = [B[i * 7] + v[0], B[i * 7 + 1] + v[1], B[i * 7 + 2] + v[2]], E = [B[i * 7 + 3] + v[0], B[i * 7 + 4] + v[1], B[i * 7 + 5] + v[2]];
      var ax = ox + dot(A, b.x) * S, ay = oy - dot(A, b.y) * S, ex = ox + dot(E, b.x) * S, ey = oy - dot(E, b.y) * S, da = dot(A, b.z), de = dot(E, b.z), flatWay = Math.abs(ex - ax) >= Math.abs(ey - ay), L = Math.max(Math.abs(ex - ax), Math.abs(ey - ay)), st = Math.max(1, Math.ceil(L)), wide = Math.max(1, lw * Math.sqrt((ex - ax) * (ex - ax) + (ey - ay) * (ey - ay)) / (L || 1)), al = Math.min(1, lw);
      for (s = 0; s <= st; s++) { var t = s / st, cx = ax + (ex - ax) * t, cy = ay + (ey - ay) * t, d = da + (de - da) * t + 0.03, c = flatWay ? cy : cx, z; for (z = Math.floor(c - wide / 2); z <= c + wide / 2; z++) { var cov = Math.min(z + 1, c + wide / 2) - Math.max(z, c - wide / 2), xx = flatWay ? Math.floor(cx) : z, yy = flatWay ? z : Math.floor(cy); if (cov <= 0 || xx < 0 || yy < 0 || xx >= W || yy >= H || d < Zb[yy * W + xx]) continue; over((yy * W + xx) * 4, r, g, u, cov * al); } }
    }
  }
  solid(m0, false); solid(m1, false); solid(m0, true); solid(m1, true); lines(m0); lines(m1); return { W: W, H: H, C: C };
}

// ═══ 14 For the door ════════════════════════════════════════════════════
var L1 = { build: build, live: live, liveParts: liveParts, Mesh: Mesh, basis: basis, project: project, unproject: unproject, fitTo: fitTo, startAngle: startAngle, hull: hull, edges: edges, cover: cover, covered: covered, bounds: bounds, hit: hit, paint: paint, pipeColour: pipeColour, flags: flags, shape: shape, place: place, placing: placing, leaders: leaders, tier: tier, cube: cube, legend: legend, sentence: sentence, dialTop: dialTop,
    routes: routes, lay: lay, arrows: arrows, arrowSpot: arrowSpot, pipeR: pipeR, wideOf: wideOf, signsOf: signsOf, near: near, PIPES: PIPES, VALVES: VALVES, PLACE: PLACE, ARROWS: ARROWS, GLASSES: GLASSES, DIALS: DIALS, NOZZLES: NOZZLES, TEES: TEES, VIEWS: VIEWS, MENU: MENU, SAYS: SAYS, remark: remark, services: services,
    mountWith: mountWith, world: world, flat: flat, flatPixels: flatPixels, spots: spots, svgPaint: svgPaint, inkPaint: inkPaint, bow: bow, wrap: wrap, corners: corners, toward: toward, around: around, seen3: seen3, edgesFrom: edgesFrom, ray: ray, prune: prune, middle: middle, cell: cell, wordsOf: wordsOf, listOf: listOf, lower: lower, capital: capital, mixW: mixW, rgb: rgb, STEEL: STEEL, COL: { ink: INK, soft: SOFT, rule: RULE, frame: FRAME }, FONT: FONT, NS: NS };
function LIB() { return L1; }
DOOR.register({ id: 'cad', kind: '3d', label: 'CAD model', ready: true, needs: ['webgl2'], mount: mount, desc: 'The spread as a solid model with its readings at the items',
  icon: '<path d="M6 34l22-9 26 8 14-6" fill="none" stroke="#8a3f74" stroke-width="3"/><path d="M22 28l16-6 5 2v8l-16 6-5-2z" fill="#d3d8db" stroke="#20262b"/><path d="M50 14h9v16h-9z" fill="#d3d8db" stroke="#20262b"/><path d="M50 14c0-4 9-4 9 0" fill="#e4e7e9" stroke="#20262b"/><path d="M10 7h20v8H10z" fill="#fff" stroke="#3c444b"/><path d="M20 15v14" stroke="#3c444b"/>',
  css: '.wsv .wts3d-canvas{position:absolute;left:0;top:0;width:100%;height:100%;cursor:grab}.wsv .cad-ov{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:hidden}' +
    '.wsv .cad-flags,.wsv .cad-lead,.wsv .cad-open{transition:opacity .12s}.wsv .cad-turn .cad-flags,.wsv .cad-turn .cad-lead,.wsv .cad-turn .cad-open,.wsv .cad-turn .cad-marks{opacity:0}.wsv .cad-turn .cad-can,.wsv .cad-turn .cad-open>*{pointer-events:none}.wsv .cad-ov text{font-family:inherit}.wsv .cad-can{pointer-events:auto;cursor:pointer}.wsv .cad-cube [data-wsv]{pointer-events:auto;cursor:pointer}.wsv .cad-cube path[data-wsv]:hover{fill:#cfe0f3}.wsv .cad-ov text[data-wsv]{pointer-events:none}.wsv .cad-can:hover>g>rect:first-child{stroke:#1b5fa6}.wsv .cad-marks{transition:opacity .12s}.wsv .cad-marks .cad-can:hover{filter:drop-shadow(0 0 2px #1b5fa6)}' +
    '.wsv .cad-open>*{pointer-events:auto}.wsv .cad-open [role=button]{cursor:pointer}.wsv .cad-open [role=button]:hover>rect{fill:#e8f0f8}.wsv .cad-hint{position:absolute;left:50%;top:18px;transform:translateX(-50%);background:#20262b;color:#fff;padding:5px 10px;font-size:12px;opacity:0;pointer-events:none;white-space:nowrap}.wsv .cad-hint.on{opacity:.92}',
  lib: L1 });
})();

// === SELF-TEST ===
(function () {
  var G = (typeof window !== 'undefined') ? window : globalThis, V = G.WTS_simView, d = V && (V.def ? V.def('cad') : (V._q || []).filter(function (q) { return q.id === 'cad'; })[0]), bad = [];
  function ok(c, t) { if (!c) bad.push(t); }
  ok(d && d.kind === '3d' && d.ready === true, 'registered');
  if (d) { var L = d.lib, m = new L.Mesh(); m.part({}).box([0, 0, 0], [1, 1, 1]); ok(m.I.length === 36 && L.edges(m.E, L.basis(-40, 26).z, [], 0, 50) === 9, 'a box shows nine edges'); ok(L.dialTop(3000) === 5000, 'dial'); }
  if (bad.length) console.error('[49-calc-simview-cad] self-test failed: ' + bad.join('; ')); else console.log('[49-calc-simview-cad] self-test ok');
})();
