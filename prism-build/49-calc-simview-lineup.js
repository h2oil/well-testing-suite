/* ═══════════════════════════════════════
 * 49-calc-simview-lineup.js — Valve line-up: picture 'lineup' behind the 3D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * What it shows: open and shut valves with a sign at each, the way of the flow in colour, dead legs, parts shut at both ends, a job in
 * numbered steps, the hand valves as found, the check sheet. How a view is built: docs/VIEWS-PLAN.md, section 4.
 *
 * How it knows
 *   net(view)            the lines of the rig view (from, to) cut into pieces at their valves, with the tree of the well before them. Nothing is listed per spread:
 *                        what is out has no line, so another spread is another net
 *   stateOf(view, id)    how a valve stands and WHO says so: the test, the line-up (a hand valve: never a measurement), the bypass signal, the user, or nobody
 *   way, parts, prune    walks over the net: is there a way from the well to a vessel or an outlet; which pieces hang together through open valves; which pieces cannot flow
 *   job(…)               the steps of a job: branches of the net between two joints, opened from the far end, shut from the near end. After every step the net is walked again; the words come from that walk
 * What flows NOW comes from the rig view alone. The walks tell what COULD flow (plan, steps) and what is shut at both ends.
 * A choke is not a shut-off valve: it is never counted, and it never closes a part. A check valve lets out what it lets out; it is no isolation.
 * For tests: WTS_simView.def('lineup').lib
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
function RIG() { return G.WTS_simRig; }
function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
function list(a, word) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ' + (word || 'and') + ' ' + a[a.length - 1]; }
var OPEN = '#1f8a4c', SHUT = '#c0222b', HOLD = '#d98a1c', HOLDINK = '#8a4b00', DEAD = '#8795a0', IDLE = '#ccd2d6', DIM = '#6d767d', BLUE = '#1b5fa6', INK = '#14191d', SOFT = '#3c444b';

// ═══ 1 The valves ═══════════════════════════════════════════════════════
// hand = turned by a person, nothing reports it; esd, onoff, control = worked by the package; relief, check = by the fluid itself; '' = no shut-off valve (choke, pump)
var CHECK = { nrv501: 1, pump_chk: 1 };
function cls(id) { var d = RIG().TABLE.valves[id]; if (!d || d.kind === 'choke' || d.kind === 'pump') return ''; if (CHECK[id]) return 'check'; return d.kind === 'gate' || d.kind === 'line' ? 'hand' : d.kind; }
var TREE = { lmv: [-15, 0.52, 0], umv: [-15, 0.86, 0], swab: [-15, 1.58, 0], wing: [-14.42, 1.2, 0], killwing: [-15.52, 1.2, 0] };
// names for the picture: a tag where the app has one, else plain words (no tag is made up)
var SHORT = { lmv: 'Lower master', umv: 'Upper master', swab: 'Swab', wing: 'Wing', killwing: 'Kill wing', ck_g1: 'Adjustable, inlet', ck_g2: 'Adjustable, outlet', ck_g3: 'Positive, inlet', ck_g4: 'Positive, outlet', ds_g1: 'DS-101 inlet', ds_g2: 'DS-101 outlet',
  htr_in: 'Heater inlet', htr_out: 'Heater outlet', htr_byp: 'Heater bypass', drain_a: 'Drain A', drain_b: 'Drain B', pump_chk: 'Check valve' };
var LONG = { lmv: 'lower master valve', umv: 'upper master valve', swab: 'swab valve', wing: 'wing valve', killwing: 'kill wing valve', ck_g1: 'inlet gate of the adjustable leg', ck_g2: 'outlet gate of the adjustable leg', ck_g3: 'inlet gate of the positive leg', ck_g4: 'outlet gate of the positive leg',
  ds_g1: 'inlet valve of DS-101', ds_g2: 'outlet valve of DS-101', hv104: 'DS-101 bypass valve HV-104', htr_in: 'heater inlet valve', htr_out: 'heater outlet valve', htr_byp: 'heater bypass valve', drain_a: 'drain valve of T-301A', drain_b: 'drain valve of T-301B', xv501: 'isolation valve XV-501', pump_chk: 'check valve after P-201' };
var ORDER = ['lmv', 'umv', 'swab', 'killwing', 'wing', 'sdv101', 'ds_g1', 'ds_g2', 'hv104', 'xv103', 'ck_g1', 'ck_g2', 'ck_g3', 'ck_g4', 'htr_in', 'htr_out', 'htr_byp', 'nrv501', 'xv501', 'pcv101', 'lcv101', 'lcv102', 'psv101', 'xv201a', 'xv201b', 'sv201a', 'sv201b', 'lcv201', 'pcv201', 'pcv202', 'psv201', 'xv202a', 'xv202b', 'sv202a', 'sv202b', 'lcv202', 'pcv203', 'pcv204', 'psv202', 'xv301a', 'xv301b', 'drain_a', 'drain_b', 'pump_chk'];
function valvesOf(view) { return ORDER.filter(function (id) { return !!view.valves[id] && cls(id) !== ''; }); }
function handOf(view) { return valvesOf(view).filter(function (id) { return cls(id) === 'hand'; }); }
function tagOf(view, id) { return (view.valves[id] && view.valves[id].tag) || RIG().TABLE.valves[id].tag || ''; }
function nameOf(view, id) { var t = tagOf(view, id); return LONG[id] || (t ? t : RIG().TABLE.valves[id].name); }
function shortOf(view, id) { return tagOf(view, id) || SHORT[id] || cap(RIG().TABLE.valves[id].name); }
// → {x: 1 open | 0 shut | null not known, part: it moves or stands between, by: 'test' | 'lineup' | 'signal' | 'found' | ''}. A hand valve never says 'test'
function stateOf(view, id, found) {
  var v = view.valves[id], c = cls(id), f = found && found[id], live = view.src === 'live', x;
  if (c === 'check') return { x: null, part: false, by: 'fluid' };
  if (c === 'relief') return { x: v.st === 'lifting' ? 1 : v.st === 'seated' ? 0 : null, part: false, by: v.st === 'unknown' ? '' : 'test' };
  if (c === 'hand') {
    if (view.src === 'sim' && v.sim && v.st !== 'unknown') return { x: v.x > 0 ? 1 : 0, part: false, by: 'lineup' };
    if (live && v.sim && v.st !== 'unknown') return { x: v.x > 0 ? 1 : 0, part: false, by: 'signal', q: v.q };
    if (f) return { x: f === 'open' ? 1 : 0, part: false, by: 'found' };
    return view.src === 'sim' && !v.sim ? { x: v.x > 0 ? 1 : 0, part: false, by: 'lineup' } : { x: null, part: false, by: '' };
  }
  x = v.x; if (v.st === 'unknown' || x === null || x === undefined) return { x: null, part: false, by: '' };
  return { x: x > 0 ? 1 : 0, part: c !== 'control' && x > 0 && x < 0.99, by: 'test', q: v.q };
}
function statesOf(view, found) { var S = {}; valvesOf(view).forEach(function (id) { S[id] = stateOf(view, id, found).x; }); return S; }
function change(S, id, x) { var o = {}, k; for (k in S) o[k] = S[k]; o[id] = x; return o; }

// ═══ 2 The net ══════════════════════════════════════════════════════════
var SAME = { t201a: 'surge', t201b: 'surge', t202a: 'surge2', t202b: 'surge2', t301a: 'gauge', t301b: 'gauge' };                      // both sides of a tank have one gas space
var VESSEL = { separator: 1, surge: 1, surge2: 1, gauge: 1 }, OUT = { flare: 1, flare_lp: 1, export: 1, line: 1, vent: 1, air: 1, skip: 1 }, BLIND = { cap: 1, kill: 1 };
var FIRST = { wh_esd: ['wing', 'sdv101'], sep_bypass: ['nrv501', 'xv501'], ck_adj: ['ck_g1', 'ck_g2'], ck_pos: ['ck_g3', 'ck_g4'] };       // the order along the flow where a line has two
function net(view) {
  var N = { lines: {}, pieces: {}, at: {} }, T = RIG().TABLE.valves, by = {};
  Object.keys(view.valves).forEach(function (id) { var l = T[id].line; if (l && cls(id)) (by[l] = by[l] || []).push(id); });
  function line(id, from, to, vs, blind) { var L = N.lines[id] = { from: from, to: to, valves: vs, blind: !!blind }, i; for (i = 0; i <= vs.length; i++) { var p = N.pieces[id + ':' + i] = { line: id, no: i, a: i ? 'v:' + vs[i - 1] : from, b: i < vs.length ? 'v:' + vs[i] : to, blind: !!blind }; [p.a, p.b].forEach(function (q) { (N.at[q] = N.at[q] || []).push(id + ':' + i); }); } return L; }
  function pick(l) { return l.filter(function (v) { return !!view.valves[v]; }); }
  line('tree', 'well', 'wellhead', pick(['lmv', 'umv'])); line('swab', 'wellhead', 'cap', pick(['swab'])); line('kill', 'wellhead', 'kill', pick(['killwing']));
  Object.keys(view.lines).forEach(function (id) { var l = view.lines[id], a = SAME[l.from] || l.from, b = SAME[l.to] || l.to; line(id, a, b, FIRST[id] ? pick(FIRST[id]) : by[id] || [], l.blind); });
  return N;
}
function isEnd(n) { return n === 'well' || !!VESSEL[n] || !!OUT[n]; }
// is there a way from the well to the first vessel or an outlet, along the direction of the lines → the pieces of it, or null. o.dim: valves nobody knows count as open
function way(N, S, o) {
  function pass(id) { return cls(id) === 'check' ? true : cls(id) === 'relief' ? false : S[id] === 1 || (S[id] === null && !!(o && o.dim)); }
  function walk(start, near, far, goal) { var seen = {}, got = {}, st = start.slice(), any = false; st.forEach(function (n) { seen[n] = 1; }); while (st.length) { var n = st.pop(); (N.at[n] || []).forEach(function (p) { var q = N.pieces[p]; if (q[near] !== n || got[p]) return; got[p] = 1; var e = q[far]; if (goal(e)) { any = true; return; } if (isEnd(e) || BLIND[e] || seen[e]) return; if (e.slice(0, 2) === 'v:' && !pass(e.slice(2))) return; seen[e] = 1; st.push(e); }); } return { got: got, any: any, seen: seen }; }
  var goals = {}, f = walk(['well'], 'a', 'b', function (n) { if (VESSEL[n] || (OUT[n] && n !== 'skip')) { goals[n] = 1; return true; } return false; }); if (!f.any) return null;
  var b = walk(Object.keys(goals), 'b', 'a', function (n) { return n === 'well'; }), out = {}; Object.keys(f.got).forEach(function (p) { if (b.got[p]) out[p] = 1; }); return Object.keys(out).length ? out : null;
}
// pieces that hang together through open valves, whatever the direction → [{pieces, nodes, shut: valves, dim: valves nobody knows, leak: check valves it can leave through}]
function parts(N, S) {
  var done = {}, out = []; Object.keys(N.pieces).forEach(function (p0) {
    if (done[p0]) return; var c = { pieces: [], nodes: {}, shut: [], dim: [], leak: [], keep: [] }, st = [p0]; done[p0] = 1;
    while (st.length) { var p = st.pop(), q = N.pieces[p]; c.pieces.push(p); ['a', 'b'].forEach(function (s) { var e = q[s]; if (e.slice(0, 2) === 'v:') { var v = e.slice(2), k = cls(v); if (k === 'check') { (s === 'b' ? c.leak : c.keep).push(v); return; } if (S[v] !== 1) { var L = S[v] === null ? c.dim : c.shut; if (L.indexOf(v) < 0) L.push(v); return; } } else c.nodes[e] = 1; N.at[e].forEach(function (r) { if (!done[r]) { done[r] = 1; st.push(r); } }); }); }
    ['shut', 'dim'].forEach(function (k) { c[k] = c[k].filter(function (v) { return N.at['v:' + v].some(function (p) { return c.pieces.indexOf(p) < 0; }); }); });      // a shut valve with this part on both sides is no end of it
    out.push(c);
  });
  // a check valve lets out only as long as what lies behind it is not shut in itself: before a shut end the part holds its pressure as well
  function tight(c, on) { return !Object.keys(c.nodes).some(isEnd) && !c.nodes.kill && !c.dim.length && c.leak.every(function (v) { if (on[v]) return true; on[v] = 1; return out.some(function (q) { return q.keep.indexOf(v) >= 0 && tight(q, on); }); }); }
  out.forEach(function (c) { if (!c.leak.length || !tight(c, {})) return; var far = []; c.leak.forEach(function (v) { out.forEach(function (q) { if (q.keep.indexOf(v) >= 0) far = far.concat(q.shut); }); }); far.forEach(function (v) { if (c.shut.indexOf(v) < 0) c.shut.push(v); }); c.leak = []; });
  return out;
}
// shut at both ends: no vessel, no outlet, not the well, every end a shut valve. A part nobody knows the ends of is not called so
function trapped(c, N) { return !Object.keys(c.nodes).some(isEnd) && !c.nodes.kill && !(c.nodes.cap && c.pieces.length < 2) && !c.dim.length && !c.leak.length && c.shut.length > 0 && !c.pieces.every(function (p) { return N.pieces[p].blind; }); }
// what is left when every piece that ends at a shut valve, or at a joint nothing goes on from, is taken away, again and again: only there something can flow. pass(id) → may pass
function prune(N, pass) {
  var left = {}, again = true; Object.keys(N.pieces).forEach(function (p) { left[p] = 1; });
  function dead(e, p) { if (isEnd(e)) return false; if (BLIND[e]) return true; if (e.slice(0, 2) === 'v:' && !pass(e.slice(2))) return true; return !N.at[e].some(function (q) { return q !== p && left[q]; }); }
  while (again) { again = false; Object.keys(left).forEach(function (p) { if (dead(N.pieces[p].a, p) || dead(N.pieces[p].b, p)) { delete left[p]; again = true; } }); } return left;
}
function passes(S, relief) { return function (id) { var c = cls(id); return c === 'check' || c === 'control' ? true : c === 'relief' ? !!relief : S[id] !== 0; }; }
// the name of a part that is shut in
function partName(c, view, fmt) {
  var P = {}, l = {}; c.pieces.forEach(function (p) { P[p] = 1; l[p.split(':')[0]] = 1; }); function b(ref) { var t = fmt && view.reads[ref] ? RIG().readText(view.reads[ref], fmt) : ''; return t && t !== '—' ? ', ' + t + ' bean' : ''; }
  if (P['wh_esd:1'] && l.esd_choke) return 'Flowline from the wing valve to CK-101' + (c.nodes.desander ? ', with DS-101' : ''); if (P['wh_esd:1']) return 'Pipe between the wing valve and SDV-101'; if (l.tree) return 'Tree above the upper master valve';
  if (l.esd_choke) return 'Pipe from SDV-101 to CK-101' + (c.nodes.desander ? ', with DS-101' : ''); if (c.nodes.desander) return 'DS-101 with its pipes'; if (P['ck_pos:1'] && !l.choke_heater) return 'Positive leg' + b('ck.pos'); if (P['ck_adj:1'] && !l.choke_heater) return 'Adjustable leg' + b('ck.adj');
  if (c.nodes.heater) return l.choke_heater ? 'Pipe after CK-101, with the coil of H-101' : 'Coil of H-101'; if (c.nodes.j_header) return 'Dump header'; if (l.surge_gauge || l.surge2_gauge || l.in_301a) return 'Transfer line' + (view.items.gauge.draw === 'in' ? ' to T-301' : ''); if (l.out_201a || l.out_201b) return 'Outlet pipes of T-201'; if (l.out_202a || l.out_202b) return 'Outlet pipes of T-202';
  var n = RIG().TABLE.lines[c.pieces[0].split(':')[0]]; return n ? n.name : 'Pipe';
}
function atText(c, view) { return list(c.shut.map(function (v) { return nameOf(view, v); })); }

// ═══ 3 What each piece is ═══════════════════════════════════════════════
// → {piece: 'flow' | 'hold' (shut at both ends) | 'dead' (full, but no way through it) | 'idle' (no flow just now) | 'down' (runs down) | '' (not known)}, and the parts that are shut in
// how: '' = now, what flows comes from the rig view; 'plan' = what could flow; 'step' = the well stream by the walk, the rest as now while the well flows
function classes(view, N, S, how) {
  var K = {}, C = parts(N, S), H = C.filter(function (c) { return trapped(c, N); }), left = prune(N, passes(S, true)), W = how ? way(N, S) : null, full = {}, run = null, on = !!view.lines.wh_esd && view.lines.wh_esd.st === 'flow';
  if (how === 'plan') run = prune(N, passes(S, false)); var well = how ? way(N, allOpen(N), { dim: true }) || {} : {};
  function st(p) { var l = view.lines[N.pieces[p].line]; if (!l) return how && W && W[p] ? 'flow' : 'still'; if (how === 'plan') return well[p] ? (W && W[p] ? 'flow' : 'still') : W && run[p] && !N.pieces[p].blind ? 'flow' : 'still'; if (how === 'step') { if (well[p] && view.src === 'sim') return on && W && W[p] ? 'flow' : 'still'; if (well[p]) return l.st === 'unknown' ? 'unknown' : W && W[p] ? l.st : 'still'; return l.st === 'flow' && on && !W ? 'down' : l.st; } return l.st; }
  C.forEach(function (c) { var f = Object.keys(c.nodes).some(function (n) { return n === 'well' || !!VESSEL[n]; }) || c.pieces.some(function (p) { return st(p) === 'flow'; }); c.pieces.forEach(function (p) { if (f) full[p] = 1; }); });
  C.forEach(function (c) { var h = H.indexOf(c) >= 0; c.pieces.forEach(function (p) { var q = st(p); K[p] = q === 'flow' ? 'flow' : q === 'down' ? 'down' : h ? 'hold' : q === 'unknown' ? '' : !left[p] && full[p] ? 'dead' : 'idle'; }); });
  return { k: K, hold: H, way: W };
}
function allOpen(N) { var S = {}; Object.keys(N.lines).forEach(function (l) { N.lines[l].valves.forEach(function (v) { S[v] = 1; }); }); return S; }
// the best a shared piece of pipe can say
var RANK = ['flow', 'down', 'hold', 'dead', 'idle', ''];
function best(K, ids) { var b = 9; ids.forEach(function (p) { if (!has(K, p)) return; var r = RANK.indexOf(K[p]); if (r < b) b = r; }); return b === 9 ? '' : RANK[b]; }

// ═══ 4 The plan ═════════════════════════════════════════════════════════
// The normal line-up of this spread: the adjustable leg, H-101 and DS-101 in line when they are there. Only valves that somebody sets: tank and control valves work by themselves
function normal(view) {
  var o = { sdv101: 1, lmv: 1, umv: 1, wing: 1, swab: 0, killwing: 0, ck_g1: 1, ck_g2: 1, ck_g3: 0, ck_g4: 0, ds_g1: 1, ds_g2: 1, hv104: 0, htr_in: 1, htr_out: 1, htr_byp: view.items.heater.draw === 'in' ? 0 : 1, xv501: 1, drain_a: 0, drain_b: 0 }, P = {}; if (view.src === 'sim') ['drain_a', 'drain_b'].forEach(function (id) { if (view.valves[id] && view.valves[id].x > 0) o[id] = 1; });      // T-301 is drained side by side: that is its normal work
 
  valvesOf(view).forEach(function (id) { if (has(o, id)) P[id] = o[id]; }); return P;
}
function planOf(view, mine) { var P = normal(view), k; for (k in P) if (mine && has(mine, k)) P[k] = mine[k]; return P; }
// the states for a walk over the plan: tank valves as they stand, side A where none is open
function planStates(view, P, S) { var o = {}, k; for (k in S) o[k] = has(P, k) ? P[k] : S[k]; [['xv201a', 'xv201b'], ['xv202a', 'xv202b'], ['xv301a', 'xv301b'], ['sv201b', 'sv201a'], ['sv202b', 'sv202a']].forEach(function (q) { if (has(o, q[0]) && o[q[0]] !== 1 && o[q[1]] !== 1) { o[q[0]] = 1; o[q[1]] = 0; } }); return o; }
// valves that are not where the plan wants them → [{id, plan, now, by, found}]
function differences(view, P, found) {
  return Object.keys(P).sort(function (a, b) { return ORDER.indexOf(a) - ORDER.indexOf(b); }).map(function (id) { var s = stateOf(view, id, found), f = cls(id) === 'hand' && found && found[id] ? (found[id] === 'open' ? 1 : 0) : null; return { id: id, plan: P[id], now: s.x, by: s.by, found: f }; }).filter(function (q) { return (q.now !== null && q.now !== q.plan) || (q.found !== null && (q.found !== q.plan || (q.now !== null && q.found !== q.now))); });
}

// ═══ 5 The jobs ═════════════════════════════════════════════════════════
// the ways between two joints: [[line, …], …]
function branches(N, a, b) { var out = []; (function go(n, l) { if (l.length > 6) return; Object.keys(N.lines).forEach(function (id) { var q = N.lines[id]; if (q.from !== n || l.indexOf(id) >= 0) return; if (q.to === b) out.push(l.concat(id)); else if (!isEnd(q.to) && !BLIND[q.to]) go(q.to, l.concat(id)); }); })(a, []); return out; }
function handles(N, br) { return br.reduce(function (a, l) { return a.concat(N.lines[l].valves.filter(function (v) { return cls(v) === 'hand'; })); }, []); }
function sum(S, l) { var n = 0, d = false; l.forEach(function (v) { if (S[v] === null) d = true; else n += S[v]; }); return d ? null : n === l.length ? 1 : n === 0 ? 0 : 0.5; }      // all open 1, all shut 0, between 0.5, not known null
// job(view, N, S, key, fmt) → {key, title, why: '' or why there is no plan, before: [texts], steps: [{id, to, text, sub, S, way, hold}], after: [parts shut in at the end], keeps: always a way}
function job(view, N, S, key, fmt) {
  var J = { key: key, title: '', why: '', before: [], steps: [], after: [], keeps: key !== 'shut' }, R = RIG(), rd = function (ref) { return view.reads[ref] ? R.readText(view.reads[ref], fmt) : '—'; }, from = null, to = null, seq = [], inn = view.items;
  function ask(l) { return 'It is not known how these valves stand: ' + list(l.filter(function (v) { return S[v] === null; }).map(function (v) { return nameOf(view, v); })) + '. Enter them as found first.'; }
  // two ways between two joints: into the new one from its far end, out of the old one from its near end
  function over(a, b, first) {
    var B = branches(N, a, b).map(function (l) { var h = handles(N, l); return { lines: l, v: h, on: sum(S, h) }; }); if (B.length !== 2) { J.why = 'There is only one way here.'; return; } var all = B[0].v.concat(B[1].v); if (all.some(function (v) { return S[v] === null; })) { J.why = ask(all); return; }
    var on = B.filter(function (q) { return q.on === 1; }); from = on.length === 1 ? on[0] : B.filter(function (q) { return q.lines[0] === first; })[0]; to = B[0] === from ? B[1] : B[0];
    to.v.slice().reverse().forEach(function (v) { if (S[v] !== 1) seq.push([v, 1]); }); from.v.forEach(function (v) { if (S[v] !== 0) seq.push([v, 0]); });
  }
  if (key === 'heater') {
    J.title = 'Bypass the heater'; if (inn.heater.draw !== 'in') { J.why = 'H-101 is out of the spread.'; return J; }
    over('j_htr_in', 'j_htr_out', 'heater_in'); if (J.why) return J;
    if (to.v.indexOf('htr_byp') >= 0) {
      J.before.push('Turn the burner of H-101 off: without flow the hot bath goes on heating what stands in the coil.');
      if (view.reads['ck.t'] && view.reads['ck.t'].v !== null && view.reads['ck.th'] && view.reads['ck.th'].v !== null) J.before.push('Without the heater the stream goes on at ' + rd('ck.t') + '; hydrates can form below ' + rd('ck.th') + '.' + (view.reads['ck.t'].v < view.reads['ck.th'].v ? ' It is colder than that: inhibitor first, or shut the well in instead.' : ''));
      if (inn.heaterChoke.draw === 'in') J.before.push('CK-102 is bypassed with it: the bypass valve opens against the pressure drop of CK-102, and the whole drop then comes at CK-101. Bring the rate down first.');
    } else { J.title = 'Put the heater back in line'; J.before.push('Warm the bath before the stream comes back, but never with the coil shut at both ends: what stands in it expands, and no relief valve protects it.'); if (inn.heaterChoke.draw === 'in') J.before.push('When the bypass is shut the pressure between the chokes comes up: watch it.'); }
  } else if (key === 'leg') {
    J.title = 'Change the choke leg'; over('choke', 'j_ck', 'ck_adj'); if (J.why) return J;
    var pos = to.lines[0] === 'ck_pos', bean = rd(pos ? 'ck.pos' : 'ck.adj'); J.leg = pos ? 'fixed' : 'adj'; J.title = 'Change to the ' + (pos ? 'positive' : 'adjustable') + ' leg';
    J.before.push(bean === '—' ? 'Check which bean stands in the ' + (pos ? 'positive' : 'adjustable') + ' leg.' : 'The bean of the ' + (pos ? 'positive' : 'adjustable') + ' leg is ' + bean + ', of the leg in service ' + rd(pos ? 'ck.adj' : 'ck.pos') + '.');
    if (way(N, S)) J.before.push('While both legs are open the well flows through both beans: rate and pressure behind the choke go up.');
    // the adjustable choke itself is worked by hand between the gates: it is no valve of the net, so the words say when
    var off = seq.map(function (q) { return q[1]; }).indexOf(0) + 1; if (off) J.before.push(pos ? 'Close the adjustable choke before step ' + off + ', so that its gates do not shut against the flow. Shut, it holds pressure on both sides: bleed both.' : 'Keep the adjustable choke shut while its gates are opened, then open it slowly. It must be open before step ' + off + ', else the well is shut in.');
    if (S[to.v[0]] !== 1) J.before.splice(1, 0, 'Open the inlet gate slowly until the leg has filled, then fully. No gate valve stays half open.');
  } else {
    J.title = 'Shut in at the choke manifold'; var legs = branches(N, 'choke', 'j_ck').map(function (l) { return handles(N, l); }), hv = [].concat.apply([], legs); if (hv.some(function (v) { return S[v] === null; })) { J.why = ask(hv); return J; }
    legs.forEach(function (v) { if (S[v[0]] !== 0) seq.push([v[0], 0]); }); ['wing', 'umv'].forEach(function (v) { if (has(S, v) && S[v] !== 0) seq.push([v, 0]); });
    var runsNow = !!way(N, S); J.before.push('This is the order for a planned shut-in. In an emergency press the ESD button.'); if (runsNow) J.before.push('The wellhead pressure rises after the flow stops' + (view.reads['wh.p'] && view.reads['wh.p'].v !== null ? ' (now ' + rd('wh.p') + ')' : '') + ': check it against the rating of what stands upstream.'); if (runsNow && S.ck_g1 === 1 && S.ck_g2 === 1) J.before.push('Close the adjustable choke first, so that no gate valve shuts against the full flow.'); if (runsNow && S.ck_g3 === 1 && S.ck_g4 === 1) J.before.push('A positive bean cannot be closed: its inlet gate shuts against the flow. Shut it in one go, or change to the adjustable leg first.'); if (inn.heater.draw === 'in' && S.htr_byp !== 1) J.before.push('Turn the burner of H-101 off.');
    J.before.push('For a build-up test read at the wellhead, leave the upper master valve open.'); J.before.push('Everything behind the choke keeps its pressure until you bleed it. A downhole safety valve is not in this picture.');
  }
  // what stands shut at both ends now and is opened by the job: it may hold pressure
  var H0 = parts(N, S).filter(function (c) { return trapped(c, N); }), was = {}, now = S, w0 = way(N, S), two, nm = function (c) { return partName(c, view, fmt); }; H0.forEach(function (c) { was[nm(c)] = 1; });
  H0.forEach(function (c) { var q1 = seq.filter(function (q) { return q[1] === 1 && c.shut.indexOf(q[0]) >= 0; })[0]; if (q1) J.before.splice(key === 'leg' ? 1 : J.before.length, 0, nm(c) + ' is shut at both ends: read its pressure, and bring it to that beyond the ' + nameOf(view, q1[0]) + ' before you open it.'); });      // in the order of the work
  function lines(w) { var o = {}; Object.keys(w || {}).forEach(function (p) { o[p.split(':')[0]] = 1; }); return o; }
  function runs(w, br) { var l = lines(w); return !!br && br.lines.every(function (q) { return l[q]; }); }
  function called(br) { return br.lines.indexOf('heater_bypass') >= 0 ? 'the bypass' : br.lines.indexOf('heater_in') >= 0 ? 'the heater' : br.lines[0] === 'ck_pos' ? 'the positive leg' : 'the adjustable leg'; }
  J.steps = seq.map(function (q) {
    var before = way(N, now), s = change(now, q[0], q[1]), w = way(N, s), h = parts(N, s).filter(function (c) { return trapped(c, N); }), fresh = h.filter(function (c) { return !was[nm(c)]; }), t = '', p; was = {}; h.forEach(function (c) { was[nm(c)] = 1; }); now = s; two = from && runs(w, from) && runs(w, to);
    if (fresh.length) t = (fresh.length === 1 ? nm(fresh[0]).split(',')[0] : list(fresh.map(nm))) + (fresh.length === 1 ? ' is' : ' are') + ' now shut at both ends: bleed ' + (fresh.length === 1 ? 'it' : 'them') + ' down' + (fresh.some(function (c) { return c.nodes.heater; }) ? ' at once, a warm bath still heats it.' : '.');
    else if (q[1] === 1) t = two ? 'Both ways are open now: open first, shut after.' : runs(w, to) && !before ? 'The flow has a way again.' : to.v.every(function (v) { return s[v] === 1; }) ? 'Open now, but the well is shut in: no flow.' : 'No flow through it yet: ' + nameOf(view, to.v[0]) + ' is still shut.';
    else if (before && !w) t = 'The flow stops here.'; else if (!before && !w && !from && q[0].slice(0, 3) === 'ck_') t = 'There is no way for the flow already.'; else if (from && w && runs(w, to) && !runs(w, from) && runs(before, from)) t = 'All the flow takes ' + called(to) + ' now.';
    else if (q[0] === 'umv') t = 'The second shut valve; the lower master valve stays open as the last one.'; else if (q[0] === 'wing') t = 'The tree is off the line.'; else t = 'No change in the flow.';
    if (q[0] === 'umv' && fresh.length) t = 'The second shut valve; the lower master valve stays open as the last one. Bleed the tree down.';
    p = nameOf(view, q[0]); return { id: q[0], to: q[1], text: (q[1] ? 'Open ' : 'Shut ') + (/^[A-Z]+-\d/.test(p) ? '' : 'the ') + p, sub: t, S: s, way: w, hold: h };
  });
  if (!J.steps.length) J.why = 'Nothing to do: the valves stand like this already.'; J.hadWay = !!w0; J.after = J.steps.length ? J.steps[J.steps.length - 1].hold.map(function (c) { return { name: nm(c), at: atText(c, view), c: c }; }) : [];
  if (J.keeps && w0 && J.steps.some(function (s) { return !s.way; })) { J.steps = []; J.why = 'No order of these valves keeps a way for the flow.'; } return J;
}
// valves of which one alone stops the flow (or, with no flow, one alone lets it go) → ids
function keys(N, S) { var w = way(N, S), o = { stop: [], free: [] }; Object.keys(S).forEach(function (id) { var c = cls(id); if (c !== 'hand' && c !== 'esd' && c !== 'onoff') return; if (w && S[id] === 1 && !way(N, change(S, id, 0))) o.stop.push(id); if (!w && S[id] === 0 && way(N, change(S, id, 1))) o.free.push(id); }); return o; }
function names(view, ids) {
  var l = ids.slice(), out = []; function pair(a, b, t) { if (l.indexOf(a) >= 0 && l.indexOf(b) >= 0) { l.splice(l.indexOf(a), 1, '=' + t); l.splice(l.indexOf(b), 1); } }
  pair('lmv', 'umv', 'a master valve'); pair('ck_g1', 'ck_g2', 'a gate of the adjustable leg'); pair('ck_g3', 'ck_g4', 'a gate of the positive leg'); pair('ds_g1', 'ds_g2', 'inlet or outlet of DS-101'); pair('htr_in', 'htr_out', 'inlet or outlet of H-101'); l.forEach(function (id) { out.push(id.charAt(0) === '=' ? id.slice(1) : nameOf(view, id)); }); return out;
}
// relief valves with nothing shut between the vessel and the outlet
function relief(view, N, S) { return valvesOf(view).filter(function (id) { return cls(id) === 'relief'; }).map(function (id) { var l = N.lines[RIG().TABLE.valves[id].line], ok = false, seen = {}, st = [l.to], n; while (st.length) { n = st.pop(); if (OUT[n]) { ok = true; break; } if (seen[n] || isEnd(n)) continue; seen[n] = 1; (N.at[n] || []).forEach(function (p) { var q = N.pieces[p]; if (q.a !== n) return; if (q.b.slice(0, 2) === 'v:' && cls(q.b.slice(2)) !== 'check' && S[q.b.slice(2)] !== 1) return; st.push(q.b); }); } return { id: id, tag: tagOf(view, id), free: ok }; }); }

// ═══ 6 The pipes of the model, cut at the valves ════════════════════════
function dist(a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); }
function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
// → [{ids: [pieces], line, pts, w: wide}] for every pipe of the model
function runsOf(view, N, L) {
  var at = {}, seen = { wh_esd: 1 }, out = [], mid = view.items.heaterChoke.pos === 'midcoil'; L.lay(view).valves.forEach(function (q) { at[q[0]] = q[3]; });
  L.routes(view).forEach(function (r) {
    var ids = r[0].split(' ').filter(function (l) { return !!N.lines[l]; }); if (!ids.length) return; var P = r[1], cuts = [], own = ids[0], i;
    function idx() { return ids.map(function (l) { var n = N.lines[l].valves.length; return l + ':' + (ids.length > 1 && l !== own ? n : mid && l === 'heater_out' && P[0][1] > 2.9 ? 0 : Math.min(n, seen[l] || 0)); }); }
    N.lines[own].valves.forEach(function (v, n) { if (!at[v] || n < (seen[own] || 0)) return; for (i = 1; i < P.length; i++) { var d = dist(P[i], P[i - 1]), a = lerp(P[i - 1], P[i], d ? Math.max(0, Math.min(1, ((at[v][0] - P[i - 1][0]) * (P[i][0] - P[i - 1][0]) + (at[v][1] - P[i - 1][1]) * (P[i][1] - P[i - 1][1]) + (at[v][2] - P[i - 1][2]) * (P[i][2] - P[i - 1][2])) / (d * d))) : 0), e = dist(a, at[v]); if (e < 0.03 || (e < 0.25 && i === P.length - 1 && dist(P[i], at[v]) < 0.25)) { cuts.push({ i: i, p: e < 0.03 ? a : P[i] }); return; } } });
    var from = 0, start = P[0]; cuts.forEach(function (c) { var q = [start].concat(P.slice(from + 1, c.i)); if (dist(q[q.length - 1], c.p) > 0.01) q.push(c.p); if (q.length > 1) out.push({ ids: idx(), line: r[0], pts: q }); seen[own] = (seen[own] || 0) + 1; start = c.p; from = c.i - 1; });
    var e = [start].concat(P.slice(from + 1)); if (e.length > 1 && dist(e[0], e[1]) < 0.01) e.splice(1, 1); if (e.length > 1) out.push({ ids: idx(), line: r[0], pts: e });
  }); return out;
}

// ═══ 7 Signs ════════════════════════════════════════════════════════════
function r1(v) { return Math.round(v * 10) / 10; }
function ring(cx, cy, r, gaps) { if (!gaps) return 'M' + r1(cx - r) + ' ' + r1(cy) + 'a' + r1(r) + ' ' + r1(r) + ' 0 1 0 ' + r1(2 * r) + ' 0a' + r1(r) + ' ' + r1(r) + ' 0 1 0 ' + r1(-2 * r) + ' 0Z'; var d = '', n = 7, i; for (i = 0; i < n; i++) { var a = (i + 0.16) / n * 2 * Math.PI, b = (i + 0.84) / n * 2 * Math.PI, x0 = cx + r * Math.cos(a), y0 = cy + r * Math.sin(a); d += 'M' + r1(x0) + ' ' + r1(y0) + 'a' + r1(r) + ' ' + r1(r) + ' 0 0 1 ' + r1(cx + r * Math.cos(b) - x0) + ' ' + r1(cy + r * Math.sin(b) - y0); } return d; }
// a sign in the box x, y, 2r × 2r: hollow green = open, full red = shut, with a bar = moving, "?" = nobody knows. Ring with gaps = not a reading. An angle = relief valve, an arrow = check valve
function sign(x, y, r, c, st, loose, pale) {
  var k = r / 11.5, cx = x + r, cy = y + r, col = c === 'check' ? DIM : st === 'open' ? OPEN : st === 'shut' ? SHUT : st === 'part' ? '#9a5b00' : DIM, X = function (v) { return r1(cx + v * k); }, Y = function (v) { return r1(cy + v * k); }, w = pale ? 1.3 * k : 2 * k, D; if (pale) col = st === 'open' ? '#a5cdb5' : st === 'shut' ? '#e2a9ad' : '#b9bfc4';
  D = [['p', ring(cx, cy, r - 1), '#ffffff', loose ? '#ffffff' : col, w]]; if (loose) D.push(['p', ring(cx, cy, r - 1, true), '', col, w]);
  if (c === 'check') return D.concat([['p', 'M' + X(-6) + ' ' + Y(-5) + 'V' + Y(5) + 'L' + X(4) + ' ' + Y(0) + 'Z', '', col, 1.8 * k], ['p', 'M' + X(5.4) + ' ' + Y(-5) + 'V' + Y(5), '', col, 2 * k]]);
  if (!st) return D.concat([['t', cx, r1(cy + 5 * k), '?', r1(Math.max(11, 14 * k)), 700, col, 'middle']]);
  if (c === 'relief') return D.concat([['p', 'M' + X(-5) + ' ' + Y(7) + 'H' + X(3) + 'L' + X(-1) + ' ' + Y(0) + 'L' + X(7) + ' ' + Y(-4) + 'V' + Y(4) + 'L' + X(-1) + ' ' + Y(0) + 'Z', st === 'shut' ? col : '', col, 1.7 * k], ['p', 'M' + X(-1) + ' ' + Y(0) + 'V' + Y(-7) + 'M' + X(-4) + ' ' + Y(-3) + 'h' + r1(6 * k) + 'M' + X(-4) + ' ' + Y(-6) + 'h' + r1(6 * k), '', col, 1.5 * k]]);
  D.push(['p', 'M' + X(-6.5) + ' ' + Y(-4.5) + 'V' + Y(4.5) + 'L' + X(6.5) + ' ' + Y(-4.5) + 'V' + Y(4.5) + 'Z', st === 'shut' ? col : '', col, w]); if (st === 'part') D.push(['p', 'M' + r1(cx) + ' ' + Y(-7) + 'V' + Y(7), '', col, w]); return D;
}
function number(cx, cy, r, n, done) { return [['p', ring(cx, cy, r), done ? DIM : BLUE, '#ffffff', 1.6], ['t', cx, r1(cy + r * 0.4), String(n), r1(r * 1.15), 700, '#ffffff', 'middle']]; }

// ═══ 8 What is kept per well ════════════════════════════════════════════
function clean(raw) {
  var K = DOOR.kit, T = RIG().TABLE.valves, o = { found: {}, who: '', when: '', note: '', plan: null, planBy: '' }, k; if (!raw) return o; function isO(v) { return !!v && typeof v === 'object' && !Array.isArray(v); } function text(v, n) { return typeof v === 'string' ? K.words(v, n).trim() : ''; }
  if (isO(raw.found)) for (k in T) if (cls(k) === 'hand' && has(raw.found, k) && (raw.found[k] === 'open' || raw.found[k] === 'shut')) o.found[k] = raw.found[k];
  o.who = text(raw.who, 60); o.when = text(raw.when, 40); o.note = text(raw.note, 400); if (isO(raw.plan)) { o.plan = {}; for (k in T) if ((cls(k) === 'hand') && has(raw.plan, k) && (raw.plan[k] === 1 || raw.plan[k] === 0)) o.plan[k] = raw.plan[k]; if (!Object.keys(o.plan).length) o.plan = null; o.planBy = text(raw.planBy, 60); } return o;
}

// ═══ 9 The picture ══════════════════════════════════════════════════════
var PALE = '#f4f5f6', ABOVE = { esd: 1, desander: 1, heaterChoke: 1 };
var GROUPS = [
  { key: 'show', label: 'Line-up', values: [['now', 'Now', 'How the valves stand now'], ['plan', 'As planned', 'The planned line-up of this spread'], ['diff', 'Difference', 'Only what is not as planned']], def: 'now' },
  { key: 'parts', label: 'In the picture', multi: true, values: [['valves', 'Valves', 'A sign at every valve'], ['path', 'Flow path', 'The way of the flow in colour'], ['dead', 'Dead legs', 'Pipes without a way through, and parts shut at both ends'], ['tags', 'Tags', 'Name of each valve at its sign']], def: ['valves', 'path', 'dead'] },
  { key: 'job', label: 'Job', values: [['none', 'No job'], ['heater', 'Bypass the heater', 'The steps with the bypass of H-101, or back in line'], ['leg', 'Change the choke leg', 'The steps to the other leg of CK-101'], ['shut', 'Shut in', 'The steps to shut the well in at the choke manifold']], def: 'none' }];
var WAIT = 2.6;                                                          // seconds a step stands while the steps are played

function mount(el, o) {
  var K = DOOR.kit, L = K.cad(), rec = K.record('lineup', clean), R = RIG();
  return K.mount(el, o, {
    id: 'lineup', name: 'Valve line-up', groups: GROUPS.map(function (g) { if (g.key !== 'job') return g; var q = {}, k; for (k in g) q[k] = g[k]; q.why = noJob; return q; }), options: { acts: false },
    foot: { title: 'Valves, job and checks', cols: [{ name: 'The line-up, or the steps of a job', w: 1, min: 268, draw: turn(0) }, { name: 'The check of the line-up, or a job and its steps', w: 1.12, min: 290, draw: turn(1) }, { name: 'Before a valve is turned', w: 1, min: 268, draw: turn(2) }] },
    say: function (view, cx) { var p = cx.play, m = cx.M; if (p && m && m.job) return p.i ? 'Step ' + p.i + ' of ' + m.job.steps.length : 'Before step 1'; return cx.val.show === 'plan' ? 'The plan, not the state now' : view.page.clock || (view.src === 'live' ? 'Modbus data' : ''); },
    change: function (key, v, cx) { if (key === 'job') { cx.play = null; if (v !== null && cx.api && cx.api.tier().items === 1 && cx.val.job !== 'none') near(cx); if (cx.F.stageSize().mode === 'sheet' && cx.val.job !== 'none' && v !== null) cx.F.openFoot(true); } if (key === 'show') cx.play = null; think(cx); },
    seen: function (view, d, cx) { think(cx); var k = view.src + view.key; if (cx.spread !== k) { cx.spread = k; cx.F.show(); if (cx.api) cx.api.repaint(); } }, press: pressed,      // the arrows of a new spread were asked for before it was thought about
    look: look
  });
  // the reason why a job has no plan here; asked for every press, so it reads the last state
  function noJob(id) { return id === 'heater' && last && last.items.heater.draw !== 'in' ? 'H-101 is out of the spread' : ''; }

  // ── what is worked out with every new state, once for picture, signs, flags and panel ──
  function think(cx) {
    var view = cx.view(); if (!view) return; last = view; var r = cx.keep || (cx.keep = rec.get()), N = net(view), S = statesOf(view, r.found), P = planOf(view, r.plan), key = has(cx.val, 'job') ? cx.val.job : 'none', M = { N: N, S: S, P: P, rec: r }; if (key === 'heater' && noJob(key)) key = 'none';
    M.now = classes(view, N, S, ''); M.job = key === 'none' ? null : job(view, N, S, key, o.fmt); if (cx.play && (!M.job || !M.job.steps.length || cx.play.sig !== M.job.steps.map(function (s) { return s.id + s.to; }).join())) cx.play = null;
    M.i = cx.play ? cx.play.i : 0; M.Sp = planStates(view, P, S); M.show = cx.play ? 'step' : cx.val.show === 'plan' ? 'plan' : 'now'; M.Sx = M.show === 'plan' ? M.Sp : M.show === 'step' && M.i ? M.job.steps[M.i - 1].S : S; M.c = M.show === 'now' || (M.show === 'step' && !M.i) ? M.now : classes(view, N, M.Sx, M.show === 'plan' ? 'plan' : 'step');
    M.diff = differences(view, P, r.found); M.hands = handOf(view); M.seenN = M.hands.filter(function (id) { return has(r.found, id); }).length; M.keys = keys(N, S); M.relief = relief(view, N, S); cx.M = M; if (cx.sel && !view.valves[cx.sel]) cx.sel = '';
  }
  function redo(cx) { cx.keep = null; think(cx); if (cx.api) { cx.api.repaint(); cx.api.relabel(); } cx.F.say(cx.def.say(cx.view(), cx)); cx.F.refresh(); }
  function goes(cx) { think(cx); cx.api.repaint(); cx.api.relabel(); cx.F.say(cx.def.say(cx.view(), cx)); cx.F.refresh(); }

  // ── the model with this look ──
  function look(cx) {
    var val = cx.val; cx.onWell(rec, function () { cx.F.shut(); cx.play = null;      // an open list belongs to the well it was opened for
      cx.sel = ''; redo(cx); });
    function mine(q) { return q.pc ? best(cx.M.c.k, q.pc) : ''; }
    return {
      start: { az: -13, el: 25 }, views: { start: { of: val.job === 'leg' || val.job === 'shut' ? ['wellhead', 'esd', 'choke'] : ['choke', 'heater', 'separator'], az: -17, el: 30 } }, legend: false, list: false, cube: false,
      // where the width decides the size there is height to spare: the spread moves up, so that the names under it and the buttons of the page have their place
      room: function (a, ins) { var free = (a.y1 - a.y0) - (a.x1 - a.x0) / 2.95; if (free > 0) a.y1 -= Math.min(free, (ins.keep || []).length ? 60 : 24); },
      // the pipes are laid again, cut at the valves, so that each side of a valve has its own colour
      drop: function (q) { return (q.role === 'pipe' && !q.pc && q.name !== 'tee' && q.name !== 'drain boot') || q.role === 'grid'; },
      add: function (m, view) {
        var N = net(view), W = runsOf(view, N, L), n0 = m.parts.length; W.forEach(function (w) { var r = L.pipeR(L.wideOf(view, w.line)); m.part({ role: 'pipe', line: w.line, pc: w.ids, small: r < 0.03 }).sweep(w.pts, r, r > 0.08 ? 18 : r > 0.03 ? 14 : 8, 3); });
        // tees and the flanges of a pipe take the colour of the piece they stand on: found by their middle
        m.parts.slice(0, n0).forEach(function (q, i) { if (!q.line || (q.role !== 'pipe' && q.role !== 'flange')) return; if (q.role === 'pipe' && q.name !== 'tee') { q.pc = N.lines[q.line] ? [q.line + ':' + N.lines[q.line].valves.length] : null; return; } var a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], j, k, e = i + 1 < m.parts.length ? m.parts[i + 1].i0 : m.I.length; for (j = q.i0; j < e; j++) for (k = 0; k < 3; k++) { var v = m.P[m.I[j] * 3 + k]; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; } var c = lerp(a, b, 0.5), pc = []; if (q.role !== 'pipe') return; W.forEach(function (w) { if (L.near(w.pts, c, 0.12)) pc = pc.concat(w.ids); }); q.pc = pc.length ? pc : null; });
      },
      paint: function (q, view, base) {
        var M = cx.M; if (!M) return null; if (q.eq && !q.valve && view.items[q.eq] && view.items[q.eq].draw !== 'in' && q.role !== 'pipe') return { lc: '#c3c9ce', lw: 0.6 };
        if (q.role === 'pipe') { var s = mine(q), l = q.line && view.lines[q.line.split(' ').filter(function (n) { return view.lines[n]; })[0]], c = PALE, lc = '#7d878e'; if (s === 'flow' || s === 'down') { if (val.parts.path) { q.line.split(' ').forEach(function (n) { if (view.lines[n] && best(M.c.k, q.pc.filter(function (p) { return p.split(':')[0] === n; })) === 'flow') l = view.lines[n]; }); c = l ? R.COLOURS.services[l.service].light : c; lc = '#4b3d47'; if (s === 'down') { c = K.cad().mixW(K.cad().rgb(c), 0.62); lc = '#7d878e'; } } } else if (val.parts.dead && s === 'hold') { c = HOLD; lc = '#7a4a05'; } else c = val.parts.dead && s === 'dead' ? DEAD : val.parts.path || val.parts.dead ? IDLE : PALE; return { c: c, lc: lc, lw: q.small ? 0.45 : 0.8 }; }
        if (q.role === 'flame' || q.role === 'button' || q.role === 'needle' || q.role === 'face' || q.role === 'marks') return null; if (/^(oil|water|oilTop|waterTop|sand|limit)$/.test(q.role)) return null;
        return { c: /^(shell|head|wall|roof|stack|concrete|platform)$/.test(q.role) ? '#fbfcfc' : /^(skid|support|ladder|handrail|band)$/.test(q.role) ? '#dfe3e6' : '#e6e9eb', lc: q.valve && q.valve === cx.sel ? BLUE : '#87919a', lw: q.valve && q.valve === cx.sel ? 1.8 : Math.min(base.lw, 0.7) };
      },
      arrows: function (ids, view, flows) { var M = cx.M; if (!val.parts.path || !M) return false; if (M.show === 'now') return flows; return ids.some(function (l) { var n = M.N.lines[l]; return n && n.valves.concat(1).every(function (v, i) { return M.c.k[l + ':' + i] === 'flow'; }); }); },
      flags: function (all, view, how) { return flagsOf(cx, view, how); }, marks: function (view, how) { return marksOf(cx, view, how); },
      press: function (w) {
        if (w.flag) { if (w.flag === 'lineup:valve') { cx.sel = ''; goes(cx); } else if (w.flag === 'lineup:step' && cx.play) pressed(cx.play.i >= cx.M.job.steps.length ? 'now' : 'next', 'mouse', cx); return true; } if (w.mark && w.mark.slice(0, 5) === 'item:') { if (o.onPick) o.onPick(w.mark.slice(5)); return true; }
        var id = w.valve; if (id && cls(id)) { cx.sel = cx.sel === id ? '' : id; goes(cx); if (cx.sel) cx.api.tell(spoken(cx, cx.view(), id)); return true; } return false;
      },
      tick: function (s) { var p = cx.play; if (!cx.aimed) { cx.aimed = true; if (cx.api.tier().items === 1 && val.job !== 'none' && cx.M && cx.M.job) near(cx); } if (!p || !p.run || !cx.M || !cx.M.job) return; p.t += Math.min(s, 0.5); if (p.t < WAIT) return; p.t = 0; if (p.i < cx.M.job.steps.length) { step(cx, p.i + 1, true); } if (cx.play && cx.play.i >= cx.M.job.steps.length) { cx.play.run = false; cx.F.refresh(); } },
      end: function () { cx.M = null; }
    };
  }
  function near(cx) { cx.api.show(cx.val.job === 'heater' ? ['heater'] : cx.val.job === 'leg' ? ['choke'] : ['wellhead', 'esd', 'choke']); }      // on a phone: the items of the job
  function step(cx, i, run) {
    var J = cx.M.job, s = i ? J.steps[i - 1] : null; cx.play = { i: i, t: 0, run: !!run, sig: J.steps.map(function (q) { return q.id + q.to; }).join() }; cx.sel = ''; if (cx.F.stageSize().mode === 'sheet') cx.F.openFoot(false); goes(cx); if (s) cx.api.tell('Step ' + i + ' of ' + J.steps.length + ', in the picture only: ' + s.text + '. ' + s.sub);
    if (cx.api.tier().items === 1) near(cx);
  }

  // ── signs ──
  function word(s) { return s.x === null ? 'not known' : s.part ? 'moving' : s.x ? 'open' : 'shut'; }
  function source(view, id, s) {
    var c = cls(id); if (c === 'check') return 'lets the flow through one way; not simulated'; if (s.by === 'lineup') return view.valves[id].sim ? 'by the line-up of the simulator, no reading' : 'by the line-up, not simulated'; if (s.by === 'signal') return 'by the heater bypass signal, not at the valve'; if (s.by === 'found') return 'as found by the user';
    if (s.by === 'test') return view.src === 'live' ? 'Modbus data' + (s.q === 'stale' ? ', stale' : '') : 'simulator'; return c === 'hand' ? 'not looked at yet' : view.src === 'live' ? 'not linked' : 'no data yet';
  }
  function drawn(cx, view, id) {      // {st, loose} for the line-up on show
    var M = cx.M, s = stateOf(view, id, M.rec.found), c = cls(id), x = s.x; if (c === 'check') return { st: '', loose: true };
    if (M.show === 'plan') { if (!has(M.P, id)) return { st: '', loose: true, self: true }; return { st: M.P[id] ? 'open' : 'shut', loose: true }; }
    if (M.show === 'step' && M.Sx[id] !== M.S[id]) return { st: M.Sx[id] ? 'open' : 'shut', loose: true, changed: true }; return { st: x === null ? '' : s.part ? 'part' : x ? 'open' : 'shut', loose: s.by === 'lineup' || s.by === 'signal' || s.by === 'found' || s.by === '' || s.q === 'stale' };
  }
  function spoken(cx, view, id) { var s = stateOf(view, id, cx.M.rec.found), c = cls(id), d = drawn(cx, view, id), w = c === 'check' ? 'check valve' : cx.M.show === 'plan' ? (d.self ? 'works by itself' : 'planned ' + d.st) : d.changed ? d.st + ' after step ' + cx.M.i : c === 'relief' ? (s.x === null ? 'not known' : s.x ? 'lifting' : 'seated') : word(s); return cap(nameOf(view, id)) + ', ' + w + ', ' + source(view, id, s); }
  function marksOf(cx, view, how) {
    var M = cx.M; if (!M) return []; var T = how.tier, val = cx.val, at = {}, out = [], r = how.report ? 11 : T.items === 1 ? 10 : cx.api.size().h < 240 ? 7.5 : T.rows === 2 ? 9.5 : 8.5, num = {}, df = {}, diff = val.show === 'diff' && !cx.play, size = how.report ? 12 : 11; L.lay(view).valves.forEach(function (q) { at[q[0]] = q[3]; }); var k; for (k in TREE) at[k] = TREE[k];
    if (M.job) M.job.steps.forEach(function (s, i) { num[s.id] = i + 1; }); M.diff.forEach(function (q) { df[q.id] = q; });
    valvesOf(view).forEach(function (id) {
      if (!at[id]) return; var n = num[id], q = diff ? df[id] : null; if (!val.parts.valves && !n && !q && cx.sel !== id) return; var d = drawn(cx, view, id), pale = (diff && !q && !n) || (d.self && !n), rr = pale ? r * 0.72 : r, name = (val.parts.tags || q) && !pale && (id !== 'sdv101' || q) ? shortOf(view, id) : '', D = [], w = 2 * rr, h = 2 * rr, x = 0, y = 0, two = '';
      if (d.self) d.st = ''; if (n) { y = 7; h = 2 * rr + 8; y = 8; w = 2 * rr + 15; } if (q) two = 'plan ' + (q.plan ? 'open' : 'shut') + (q.now !== null && q.now !== q.plan ? ', now ' + (q.now ? 'open' : 'shut') : '') + (q.found !== null && q.found !== q.now ? ', found ' + (q.found ? 'open' : 'shut') : '');
      if (name) { var tw = Math.max(cx.api.measure(name, size, 600), two ? cx.api.measure(two, size, 400) : 0), th = two ? 31 : 17, X = x + w + 2, hh = Math.max(h, th); if (hh > h) { y += (hh - h) / 2; h = hh; } D.push(['r', x + w - rr, r1(y + rr - th / 2), r1(rr + 6 + tw), th, 'rgba(255,255,255,0.93)', two ? HOLD : '#b9c0c5', two ? 1.4 : 0.8]); D.push(['t', X, r1(y + rr + (two ? -2.5 : 4)), name, size, 600, INK, 'start']); if (two) D.push(['t', X, r1(y + rr + 11), two, size, 400, HOLDINK, 'start']); w += tw + 7; }
      D = D.concat(d.self ? sign(x, y, rr, cls(id), M.S[id] === 1 ? 'open' : M.S[id] === 0 ? 'shut' : '', false, true) : sign(x, y, rr, cls(id), d.st, d.loose, pale)); if (cx.sel === id) D.push(['p', ring(x + rr, y + rr, rr + 1.5), '', BLUE, 2]); if (n) D = D.concat(number(x + 2 * rr + 5, y + (y >= 7 ? 1 : 7), 9.6, n, M.show === 'step' && n <= M.i));
      out.push({ id: id, at: at[id], w: Math.ceil(w), h: Math.ceil(h), draw: D, col: pale ? '#b9bfc4' : d.st === 'open' ? OPEN : d.st === 'shut' ? SHUT : DIM, round: !name && !n, on: !name || !!q, prio: n ? 0 : q ? 1 : pale ? 8 : 3, say: spoken(cx, view, id) + (n ? ', number ' + n + ' of the job' : '') + (two ? ', ' + two : ''), press: !how.report, pressed: cx.sel === id, valve: id });
    });
    // the names of the items: centred under what is seen of each one (over it for the small ones between others, beside the tip of the stack)
    var cm = cx.api.cam(), bs = L.basis(cm.az, cm.el), px = 1 / (how.report ? Math.max(cm.s, cm.s * 1600 / cx.api.size().w * 0.85) : cm.s), s = how.report ? 14 : T.items === 1 ? 12 : 12.5; function dt(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    Object.keys(view.items).forEach(function (id) {
      var it = view.items[id]; if (!it || it.draw === 'absent' || id === 'lp' || !L.lay(view).place[id]) return; var t = it.tag + (it.draw === 'out' ? ', out' : ''), w = cx.api.measure(t, s, 600) + 8, h = Math.round(s * 1.35), B = L.lay(view).place[id], f = id === 'flare', up = !!ABOVE[id], p = [f ? B[1][0] : (B[0][0] + B[1][0]) / 2, up || f ? B[1][1] : 0, up || f ? (B[0][2] + B[1][2]) / 2 : B[1][2]], u = dt(p, bs.x) + (f ? (w / 2 + 4) * px : 0), v = dt(p, bs.y) + (f ? -h : up ? h / 2 + 3 : -h / 2 - 3) * px, z = dt(p, bs.z);
      // no room under the well: beside its foot, or over the tree
      if (id === 'wellhead' && !how.report) { var z0 = cx.api.size(), g = cx.api.project([0, 1, 2].map(function (i) { return bs.x[i] * u + bs.y[i] * v + bs.z[i] * z; })); if (g.y + h / 2 > z0.h - 4) { var q0 = [B[0][0], 0, B[1][2]], u2 = dt(q0, bs.x) - (w / 2 + 2) * px, g2 = cx.api.project([0, 1, 2].map(function (i) { return bs.x[i] * u2 + bs.y[i] * dt(q0, bs.y) + bs.z[i] * z; })); if (g2.x - w / 2 > 2) { u = u2; v = dt(q0, bs.y) + 0.2; } else { q0 = [p[0], B[1][1], 0]; u = dt(q0, bs.x); v = dt(q0, bs.y) + (h / 2 + 3) * px; } } }
      out.push({ id: 'item:' + id, at: [0, 1, 2].map(function (i) { return bs.x[i] * u + bs.y[i] * v + bs.z[i] * z; }), w: Math.ceil(w), h: h, draw: [['r', 0, 0, Math.ceil(w), h, 'rgba(246,247,248,0.86)', '', 0], ['t', r1(w / 2), r1(s * 1.04), t, s, 600, it.draw === 'out' ? DIM : INK, 'middle']], col: '#aab2b8', on: true, prio: -1, say: it.tag + ', ' + it.name + (it.draw === 'out' ? ', out of the spread' : ''), press: !how.report && !!o.onPick, item: id });
    }); return out;
  }
  // ── flags: parts that are shut in, and the valve that was pressed ──
  function flagsOf(cx, view, how) {
    var M = cx.M, out = [], one = how.tier.items === 1; if (!M) return out; var runs = null;
    function spot(c) { if (c.nodes.heater) return [-1.4, 2.95, 0.5]; if (c.nodes.desander) return [-9.25, 3.2, -1.9]; if (!runs) runs = runsOf(view, M.N, L); var b = 0, p = null; runs.forEach(function (w) { if (!w.ids.some(function (q) { return c.pieces.indexOf(q) >= 0; })) return; for (var i = 1; i < w.pts.length; i++) { var d = dist(w.pts[i], w.pts[i - 1]); if (d > b) { b = d; p = lerp(w.pts[i - 1], w.pts[i], 0.5); } } }); return p || (c.pieces.some(function (q) { return q.slice(0, 4) === 'tree'; }) ? [-15, 1.3, 0.1] : null); }
    var low = cx.play && cx.F.stageSize().mode === 'sheet' && !how.report, J = M.job; if (low && J) { var q0 = J.steps[Math.max(0, cx.play.i - 1)], a0 = L.lay(view).at[q0.id], last1 = cx.play.i >= J.steps.length; out.push({ id: 'lineup:step', at: a0 ? a0[3] : TREE[q0.id], tag: 'Step', rank: 0, status: 'ok', say: (cx.play.i ? 'Step ' + cx.play.i + ': ' + q0.text + '. ' + q0.sub : 'Before step 1') + (last1 ? ' Press to end' : ' Press for the next step'), shape: note(cx.play.i ? cx.play.i + ' of ' + J.steps.length + ': ' + q0.text : 'Before step 1', (cx.play.i ? [q0.sub] : []).concat(['In the picture only. Press here: ' + (last1 ? 'end.' : 'next step.')]), BLUE, '#ffffff', 232) }); }
    if (cx.val.parts.dead && !(low && one)) M.c.hold.forEach(function (c, i) { var p = spot(c); if (!p || (i > 2 && !how.report) || (one && i)) return; var nm = partName(c, view, o.fmt), t = nm + '. Read its pressure and bleed it before anybody opens it.'; out.push({ id: 'lineup:hold' + i, at: p, tag: 'Shut at both ends', rank: 1 + i, status: 'ok', say: 'Shut at both ends, may hold pressure: ' + t + ' It is shut at the ' + atText(c, view), shape: note('Shut at both ends: may hold pressure', one || cx.api.size().h < 240 && !how.report ? [nm + '.'] : [t], HOLD, '#fff7e8', one || cx.api.size().h < 240 && !how.report ? 210 : how.report ? 330 : 262) }); });
    if (cx.sel && view.valves[cx.sel] && !how.report) { var l = card(cx, view, cx.sel), a = L.lay(view).at[cx.sel]; out.push({ id: 'lineup:valve', at: a ? a[3] : TREE[cx.sel], tag: l[0], rank: 0, status: 'ok', say: l.join('. ') + '. Press to close', shape: note(l[0], l.slice(1), BLUE, '#ffffff', one ? 230 : 262) }); } return out;
  }
  function note(head, paras, line, ground, w) { return function (f, how) { var T = K.T, s = how.report ? 13 : 12, y = 7, D = [], m = how.measure, wide = w; D.push(T.head(10, y, head, { size: s + 0.5 })); y += Math.round(s * 1.5) + 1; wide = Math.max(w, m(head, s + 0.5, 600) + 20); paras.forEach(function (t) { var p = T.para(10, y, t, wide - 20, m, { size: s }); D = D.concat(p.D); y += p.h + 2; }); f.w = Math.ceil(wide); f.h = Math.ceil(y + 5); f.draw = [['r', 0, 0, f.w, f.h, ground, line, 1.5]].concat(D); }; }
  function card(cx, view, id) {
    var M = cx.M, s = stateOf(view, id, M.rec.found), c = cls(id), l = [cap(nameOf(view, id)) + (LONG[id] && tagOf(view, id) && LONG[id].indexOf(tagOf(view, id)) < 0 ? ', ' + tagOf(view, id) : '')]; if (!LONG[id] && RIG().TABLE.valves[id].name) l[0] += ', ' + RIG().TABLE.valves[id].name;
    l.push(c === 'check' ? 'Check valve: ' + source(view, id, s) + '.' : cap(c === 'relief' ? (s.x === null ? 'not known' : s.x ? 'lifting' : 'seated') : c === 'control' && s.x !== null ? R.valveText(view.valves[id], o.fmt).toLowerCase() : word(s)) + ' (' + source(view, id, s) + ').'); if (has(M.P, id)) l.push('Plan: ' + (M.P[id] ? 'open' : 'shut') + (has(M.rec.found, id) ? '. As found: ' + M.rec.found[id] : c === 'hand' ? '. As found: not entered' : '') + '.'); if (c === 'control' || c === 'onoff') l.push(c === 'control' ? 'Moved by its controller.' : 'Worked by the package.');
    if (s.x !== null && (c === 'hand' || c === 'esd' || c === 'onoff')) { var x = s.x ? 0 : 1, s2 = change(M.S, id, x), a = way(M.N, M.S), b = way(M.N, s2), old = {}; parts(M.N, M.S).forEach(function (q) { if (trapped(q, M.N)) old[partName(q, view, o.fmt)] = 1; }); var fresh = parts(M.N, s2).filter(function (q) { return trapped(q, M.N) && !old[partName(q, view, o.fmt)]; }).map(function (q) { return partName(q, view, o.fmt); }); l.push((x ? 'Opened alone: ' : 'Shut alone: ') + (a && !b ? 'the flow stops' : !a && b ? 'the flow has a way' : (a ? 'the flow keeps a way' : 'the well stays shut in')) + (fresh.length ? '; shut at both ends then: ' + list(fresh.map(lower1)) : '') + '.'); } return l;
  }

  // ── the panel ──
  // one under the other a job comes first: its steps are what is read while valves are turned
  function turn(i) { return function (w, c, view, cx) { var z = cx.F.stageSize(), low = !c.report && cx.M && cx.M.job && (z.mode !== 'foot' || cx.F.W < 906); return [[colState, colJob, colBefore], [colJob, colBefore, colState]][low ? 1 : 0][i](w, c, view, cx); }; }
  function title(cx, view) {
    var M = cx.M, w = M.c.way || way(M.N, M.Sx), it = [], n = {}, flows = view.lines.wh_esd && view.lines.wh_esd.st, head = M.show === 'plan' ? 'As planned: ' : M.show === 'step' ? (M.i ? 'After step ' + M.i + ', in the picture only: ' : 'Before the job: ') : 'Now: ', d = null; Object.keys(w || {}).forEach(function (p) { n[M.N.pieces[p].line] = 1; });
    if (!w) d = way(M.N, M.Sx, { dim: true }); if (!w && M.show === 'now' && flows === 'flow') return head + (d ? 'the well flows; not every valve on its way is known' : 'the well flows, but a valve on its way reads or was entered as shut');
    if (!w) { return head + (d ? 'some valves are not known' : view.src === 'live' ? 'a shut valve on the way of the well' : 'the well is shut in'); } if (M.show === 'now' && view.src === 'sim' && flows !== 'flow') return head + 'no flow';
    if (n.ds_in) it.push('desander'); if (n.heater_in) it.push('heater'); if (view.items.separator.draw === 'in') it.push('separator'); var t = [['surge', 'xv201'], ['surge2', 'xv202'], ['gauge', 'xv301']].filter(function (q) { return view.items[q[0]].draw === 'in' && (M.Sx[q[1] + 'a'] === 1 || M.Sx[q[1] + 'b'] === 1); }).map(function (q) { return view.items[q[0]].tag; }); if (n.sep_bypass) return head + (it.length ? list(it) + ' in line, ' : '') + 'V-101 bypassed' + (view.dest === 'surge' ? ' into the tanks' : view.dest === 'line' ? ' to the production line' : ' to the burner') + (n.heater_bypass && view.items.heater.draw === 'in' ? ', heater bypassed' : ''); it = it.concat(t); return head + list(it) + ' in line' + (n.heater_bypass && view.items.heater.draw === 'in' ? ', heater bypassed' : '');
  }
  function colState(w, c, view, cx) {
    var M = cx.M, T = K.T, D = [], y = 0, n = { open: 0, shut: 0, no: 0, rel: 0 }, m = c.measure; if (!M) return null; var h = T.para(0, 0, title(cx, view), w, m, { size: 14, weight: 600, col: INK, most: 2 }), key = []; y = h.h + 6;
    valvesOf(view).forEach(function (id) { var k = cls(id), q = drawn(cx, view, id); if (k === 'check' || k === 'relief') { if (k === 'relief') n.rel++; return; } if (q.self) q.st = M.S[id] === null ? '' : M.S[id] ? 'open' : 'shut'; n[q.st === 'open' || q.st === 'part' ? 'open' : q.st === 'shut' ? 'shut' : 'no']++; });
    var x = 0; [['open', 'open'], ['shut', 'shut'], ['no', 'not known']].forEach(function (q) { if (q[0] === 'no' && !n.no) return; var t = n[q[0]] + ' ' + q[1]; D = D.concat(sign(x, y, 10, 'gate', q[0] === 'no' ? '' : q[0])); D.push(T.text(x + 27, y + 3, t, { size: 14, weight: 600, col: INK })); x += 27 + m(t, 14, 600) + 20; }); y += 28;
    var sw = [], used = {}; if (cx.val.parts.path) { Object.keys(M.c.k).forEach(function (p) { if (M.c.k[p] !== 'flow') return; var l = view.lines[M.N.pieces[p].line]; if (l) used[l.service] = 1; }); ['well', 'cushion', 'gas', 'lpgas', 'blanket', 'oil', 'water', 'liquids', 'sand', 'drain'].forEach(function (s) { if (used[s]) sw.push({ col: R.COLOURS.services[s].light, text: R.COLOURS.services[s].label, line: true }); }); }
    if (cx.val.parts.dead) { if (M.c.hold.length) sw.push({ col: HOLD, text: 'Shut at both ends', line: true }); if (Object.keys(M.c.k).some(function (p) { return M.c.k[p] === 'dead'; })) sw.push({ col: DEAD, text: 'Dead leg, full', line: true }); } if (cx.val.parts.path || cx.val.parts.dead) sw.push({ col: IDLE, text: view.src === 'sim' ? 'No flow' : 'No flow or not known', line: true }); if (sw.length) { var s = T.swatches(0, y, w, sw, m, { size: 12, line: 19 }); key = s.D; y += s.h + 5; }
    var lg = [[view.src === 'live' ? 'Ring with gaps: no reading, or an old one' : M.seenN ? 'Ring with gaps: by the line-up or as found' : 'Ring with gaps: by the line-up, not a reading', true, 'gate', 'open']]; lg.forEach(function (q) { D = D.concat(sign(2, y, 7.5, q[2], q[3], q[1])); D.push(T.text(24, y + 1, q[0], { size: 12 })); y += 20; }); if (n.rel) { D = D.concat(sign(2, y, 7.5, 'relief', 'shut')); D.push(T.text(24, y + 1, 'Relief valve, not counted as shut', { size: 12 })); y += 20; }
    return { D: D.concat(h.D, key), h: y };      // what comes and goes stands last in the list: nothing before it is made anew
  }
  function lineOf(M) { var k = M.diff.length; return k ? k + (k === 1 ? ' valve is' : ' valves are') + ' not as planned.' : M.hands.concat('sdv101').every(function (id) { return M.S[id] === null; }) ? 'Nothing to compare yet: no valve of the plan is known.' : M.hands.concat('sdv101').some(function (id) { return M.S[id] === null; }) ? 'No difference in the valves that are known.' : 'The line-up is as planned.'; }
  function byWhom(r) { return r.who || r.when ? 'Checked' + (r.who ? ' by ' + r.who : '') + (r.when ? ', ' + r.when : '') + '.' : 'No name and time entered.'; }
  function buttons(D, y, w, c, l) { var x = 0; if (c.report) return y; l.forEach(function (q) { var b = Math.ceil(c.measure(q[1], 12, 600)) + 22; if (x && x + b > w) { x = 0; y += c.button + 6; } D.push(['b', x, y, Math.min(b, w), c.button, q[2] || SOFT, q[1], 12, q[0]]); x += b + 8; }); return y + c.button + 2; }
  function colJob(w, c, view, cx) {
    var M = cx.M, J, T = K.T, D = [], y = 24, m = c.measure, p; if (!M) return null; J = M.job;
    if (cx.val.show === 'plan' && !J) {
      D.push(T.head(0, 0, 'The plan')); p = T.para(0, y, M.rec.plan ? 'Your own plan for this well' + (M.rec.planBy ? ', set by ' + M.rec.planBy : '') + '.' : 'The normal line-up of this spread: ' + list([M.P.ds_g1 !== undefined ? 'DS-101' : '', 'the adjustable leg of CK-101', view.items.heater.draw === 'in' ? 'H-101' : ''].filter(String)) + ' in line, kill wing and swab valve shut, the drains of T-301 as its sides are drained.', w, m); D = D.concat(p.D); y += p.h + 4; if (!way(M.N, M.Sp)) { p = T.para(0, y, 'This plan has no way for the flow.', w, m, { weight: 600, col: SHUT }); D = D.concat(p.D); y += p.h + 4; }
      p = T.para(0, y, 'Small signs: tank and control valves work by themselves and stand as they are now.', w, m); D = D.concat(p.D); y += p.h + 8; y = buttons(D, y, w, c, [['asplan', 'Take the line-up now as the plan']].concat(M.rec.plan ? [['noplan', 'Normal plan again']] : []).concat([['print', 'Print the check sheet']])); return { D: D, h: y };
    }
    if (!J) {
      D.push(T.head(0, 0, cx.val.show === 'diff' ? 'Difference from the plan' : 'Check of the line-up')); p = T.para(0, y, lineOf(M), w, m, { weight: 600, col: M.diff.length ? HOLDINK : INK }); D = D.concat(p.D); y += p.h + 2;
      if (M.diff.length) { var most = c.report ? 12 : 4, rows = M.diff.slice(0, M.diff.length > most ? most - 1 : most).map(function (q) { function t(v) { return v === null ? '—' : v ? 'open' : 'shut'; } return [cap(shortOf(view, q.id)), t(q.plan), { t: t(q.now), weight: q.now !== null && q.now !== q.plan ? 700 : 400 }, { t: t(q.found), weight: q.found !== null && q.found !== q.plan ? 700 : 400 }]; }); if (M.diff.length > most) rows.push(['and ' + (M.diff.length - most + 1) + ' more', '', '', '']); p = T.table({ x: 0, y: y, w: w, cols: [{ w: 2.1 }, { w: 0.8 }, { w: 0.8 }, { w: 0.9 }], head: ['Valve', 'Plan', 'Now', 'Found'], rows: rows, size: 12, line: 19 }, m); D = D.concat(p.D); y += p.h + 6; }
      p = T.para(0, y, 'Hand valves as found: ' + M.seenN + ' of ' + M.hands.length + ' looked at. ' + (M.seenN ? byWhom(M.rec) : 'Nothing reports a hand valve: go and look.'), w, m); D = D.concat(p.D); y += p.h + 8;
      if (c.report) { var half = Math.ceil(M.hands.length / 2), high = 0; [M.hands.slice(0, half), M.hands.slice(half)].forEach(function (l, i) { if (!l.length) return; var b = T.table({ x: i * (w / 2 + 8), y: y, w: w / 2 - 8, cols: [{ w: 2 }, { w: 0.8 }, { w: 1 }], head: ['Hand valve', 'Plan', 'Found'], rows: l.map(function (id) { return [shortOf(view, id), M.P[id] ? 'open' : 'shut', M.rec.found[id] || '—']; }), size: 12, line: 18 }, m); D = D.concat(b.D); high = Math.max(high, b.h); }); y += high + 4; } y = buttons(D, y, w, c, [['found', 'Enter valves as found', BLUE], ['print', 'Print the check sheet']]); return { D: D, h: y };
    }
    D.push(T.head(0, 0, 'Job: ' + lower1(J.title))); if (J.why) { p = T.para(0, y, J.why, w, m); D = D.concat(p.D); y += p.h + 8; y = buttons(D, y, w, c, [['found', 'Enter valves as found', BLUE]]); return { D: D, h: y }; }
    J.steps.forEach(function (s, i) { var on = cx.play && cx.play.i === i + 1, y0 = y, a; if (on) D.push(['r', -6, y - 4, 3, 0, BLUE, '', 0]); var bar = D.length - 1; D = D.concat(number(11, y + 13, 11, i + 1, cx.play && cx.play.i > i + 1)); a = T.para(32, y, s.text, w - 32, m, { size: 13, weight: 600, col: INK, line: 17 }); D = D.concat(a.D); y += a.h; a = T.para(32, y, s.sub, w - 32, m, { size: 12, line: 16 }); D = D.concat(a.D); y += Math.max(a.h, 8) + 6; if (on) D[bar] = ['r', -8, y0 - 1, 3, y - y0 - 5, BLUE, '', 0]; });
    var run = cx.play && cx.play.run, i = cx.play ? cx.play.i : 0, l = [[run ? 'halt' : 'play', run ? 'Pause' : i && i < J.steps.length ? 'Go on' : 'Play the steps', BLUE]]; if (cx.play) l.push(['back', 'Back'], ['next', 'Next'], ['now', 'End']); else { l.push(['print', 'Print the check sheet']); } y = buttons(D, y + 1, w, c, l);
    return { D: D, h: y };
  }
  function lower1(t) { return /^[A-Z]{1,3}-?\d/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1); }
  function works(cx, view) { var J = cx.M.job; if (!J || !o.onAction || o.host !== 'sim' || J.why || J.key === 'heater') return null; if (J.key === 'leg') return { label: 'Change it in the simulator', act: { type: 'ckleg', eq: 'choke', leg: J.leg } }; var a = R.actions(view, 'esd')[0]; return a && a.act.type === 'esd-trip' ? { label: 'Trip ESD in the simulator', act: a.act } : null; }
  function colBefore(w, c, view, cx) {
    var M = cx.M, J, T = K.T, D = [], y = 24, m = c.measure; if (!M) return null; J = M.job; function row(h, t, col) { var p; D.push(T.text(0, y, h, { size: 12.5, weight: 600, col: col || INK })); y += 16; p = T.para(0, y, t, w, m, { size: 12, line: 16 }); D = D.concat(p.D); y += p.h + 5; }
    if (J && !J.why) {
      D.push(T.head(0, 0, 'Before the first step')); J.before.forEach(function (t) { var p = T.para(12, y, t, w - 12, m, { size: 12, line: 16 }); D.push(['r', 1, y + 5, 4, 4, SOFT, '', 0]); D = D.concat(p.D); y += p.h + 3; }); y += 2; row('Shut at both ends after the job', J.after.length ? cap(list(J.after.map(function (q) { return lower1(q.name); }))) + '. Bleed down and prove it.' : 'Nothing.', J.after.length ? HOLDINK : INK);
      var a = works(cx, view), p = T.para(0, y, 'Follow the procedure of your site.' + (J.key === 'heater' && o.host === 'sim' ? ' The steps play in the picture only; the simulator has Bypass under H-101 on Set-up.' : ' Steps: picture only.'), w, m, { size: 12 }); D = D.concat(p.D); y += p.h + 6; if (a) y = buttons(D, y, w, c, [['work', a.label]]); return { D: D, h: y };
    }
    D.push(T.head(0, 0, 'Before you turn a valve')); var s = M.keys, dim = !way(M.N, M.S) && !!way(M.N, M.S, { dim: true }), wo;
    var odd = !way(M.N, M.S) && !dim && view.lines.wh_esd && view.lines.wh_esd.st === 'flow' ? Object.keys(M.S).filter(function (id) { return M.S[id] === 0 && !way(M.N, change(allOpen(M.N), id, 0)); }) : null;
    if (odd) row('This does not fit together', 'The well flows, but ' + (odd.length ? list(odd.map(function (id) { return nameOf(view, id) + ' (' + source(view, id, stateOf(view, id, M.rec.found)) + ')'; })) + (odd.length > 1 ? ' are' : ' is') : 'more than one valve on its way is') + ' shut. Go and look again.', SHUT); else if (dim) row('What stops the flow', 'Not known: ' + Object.keys(M.S).filter(function (id) { return M.S[id] === null && cls(id) !== 'relief' && cls(id) !== 'control'; }).length + ' valves are not measured or not looked at.'); else if (way(M.N, M.S)) row('Any one of these stops the flow', cap(list(names(view, s.stop), 'or')) + '.'); else if (view.src === 'live') row('A shut valve on the way of the well', cap(list(Object.keys(M.S).filter(function (id) { return M.S[id] === 0 && !way(M.N, change(allOpen(M.N), id, 0)); }).map(function (id) { return nameOf(view, id); }))) + '. Valves not known: ' + Object.keys(M.S).filter(function (id) { return M.S[id] === null && cls(id) !== 'relief' && cls(id) !== 'control'; }).length + '.'); else row('The well is shut in', s.free.length ? 'Opened alone, this one gives the flow a way: ' + list(names(view, s.free), 'or') + '.' + (view.valves.sdv101.cause && s.free.indexOf('sdv101') >= 0 ? ' It was tripped by ' + view.valves.sdv101.cause + ': find and clear the cause before you reset it.' : '') : 'More than one shut valve stands in the way.');
    row('Parts shut at both ends', M.now.hold.length ? cap(list(M.now.hold.map(function (q) { return lower1(partName(q, view, o.fmt)); }))) + '. Read and bleed before opening.' : (dim || Object.keys(M.S).some(function (id) { return M.S[id] === null; }) ? 'None as far as the valves are known.' : 'None.'), M.now.hold.length ? HOLDINK : INK);
    wo = view.items.separator; row('Gas on the liquid side', view.dest === 'surge' ? 'V-101 is out: the whole stream goes into the tanks.' : wo.draw !== 'in' ? 'V-101 is out: no dump valve can pass gas.' : view.src !== 'sim' ? 'Not known from this data.' : wo.words.indexOf('GAS THROUGH LCV-102') >= 0 ? 'Gas is going through LCV-102 now.' : 'None through the dump valves now.', wo.words.indexOf('GAS THROUGH LCV-102') >= 0 ? SHUT : INK);
    var f = M.relief.filter(function (q) { return q.free; }), b = M.relief.filter(function (q) { return !q.free; }), small = view.alarms.filter(function (q) { return /^SEPBY_PSV_CAP/.test(q.id); }).length; if (M.relief.length) row(b.length ? 'A relief way is shut' : small ? 'Relief valve too small' : view.src === 'live' ? 'The relief way: look on site' : 'The relief way is free, as drawn', view.src === 'live' && !b.length && !small ? 'No reading tells it. The drawing has no shut-off valve at ' + list(f.map(function (q) { return q.tag; })) + '.' : (b.length ? list(b.map(function (q) { return q.tag; })) + ': a shut valve stands behind it.' : list(f.map(function (q) { return q.tag; })) + ': no shut-off valve on the way.') + (small ? ' Too small for the whole stream.' : '') + ' No relief valve stands between CK-101 and ' + (view.items.separator.draw === 'in' ? 'V-101' : view.dest === 'surge' ? 'the tanks' : view.dest === 'line' ? 'the production line' : 'the burner') + '.', b.length || small ? SHUT : INK); return { D: D, h: y };
  }

  // ── buttons ──
  function pressed(id, via, cx) {
    var M = cx.M, J = M && M.job, p = cx.play, n = J ? J.steps.length : 0, s; if (!M) return;
    if (id === 'found') return ask(cx); if (id === 'print') return printSheet(cx); if (id === 'noplan' || id === 'asplan') { var P = null; if (id === 'asplan') { P = {}; M.hands.forEach(function (v) { if (M.S[v] !== null && v.slice(0, 5) !== 'drain') P[v] = M.S[v]; }); if (!Object.keys(P).length) { cx.api.tell('No hand valve is known yet.'); return; } } s = rec.set({ plan: P, planBy: '' }); if (!s.ok) cx.api.tell(s.error); redo(cx); cx.api.tell(P ? 'The line-up now is the plan of this well' : 'The normal line-up is the plan again'); return; }
    if (id === 'work') { var a = works(cx, cx.view()), c = {}, k; if (!a) return; for (k in a.act) c[k] = a.act[k]; c.via = via; o.onAction(c); return; } if (!n) return;
    if (id === 'play') { step(cx, p && p.i < n ? p.i : 0, true); cx.play.t = p && p.i && p.i < n ? WAIT : WAIT - 0.6; } else if (id === 'halt') { p.run = false; cx.F.refresh(); } else if (id === 'next') step(cx, Math.min(n, (p ? p.i : 0) + 1)); else if (id === 'back') step(cx, Math.max(0, (p ? p.i : 0) - 1)); else if (id === 'now') { cx.play = null; goes(cx); if (cx.api.tier().items === 1 && cx.h) cx.h.view('overview'); }
  }
  // the list of hand valves as found
  function ask(cx) {
    cx.F.box({ title: 'Hand valves as found', make: function (body, done) {
      var doc = body.ownerDocument, view = cx.view(), M = cx.M, r = rec.get(), sel = {}, t = mk('table'), tr = mk('tr'), who = field('Checked by', r.who, 60), when = field('Date and time', r.when, 40), note1 = field('Note', r.note, 400), say = mk('p', ''); function mk(n, text, c) { var e = doc.createElement(n); if (text) e.textContent = text; if (c) e.className = c; return e; }
      function field(l, v, n) { var b = mk('label', ''), i = mk('input'); b.style.cssText = 'display:block;flex:1 1 170px;font-weight:600'; b.appendChild(mk('span', l)); i.type = 'text'; i.maxLength = n; i.value = v; i.setAttribute('aria-label', l); b.appendChild(i); return { el: b, i: i }; }
      body.appendChild(mk('p', 'Nothing reports a hand valve. Go to each one, look, and set what you saw. What you do not set stays "not looked at".')); var slim = cx.F.W < 480; ['Valve', 'Plan', slim ? 'Line-up' : 'By the line-up', 'As found'].forEach(function (h) { if (slim && h === 'Plan') return; tr.appendChild(mk('th', h)); }); t.appendChild(tr);
      M.hands.forEach(function (id) { var q = mk('tr'), s = mk('select'), d = mk('td'), v = view.valves[id], now = view.src === 'sim' || v.sim && v.x !== null ? (v.x > 0 ? 'open' : 'shut') : 'not known'; q.appendChild(mk('td', cap(nameOf(view, id)))); if (!slim) q.appendChild(mk('td', M.P[id] ? 'open' : 'shut')); q.appendChild(mk('td', now)); [['', 'not looked at'], ['open', 'open'], ['shut', 'shut']].forEach(function (k) { var e = mk('option', k[1]); e.value = k[0]; s.appendChild(e); }); s.value = r.found[id] || ''; s.setAttribute('aria-label', cap(nameOf(view, id)) + ', as found'); s.style.minWidth = '112px'; d.appendChild(s); q.appendChild(d); t.appendChild(q); sel[id] = s; }); body.appendChild(t);
      var f = mk('div'); f.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin:12px 0'; [who, when, note1].forEach(function (q) { f.appendChild(q.el); }); body.appendChild(f); say.setAttribute('role', 'status'); say.style.cssText = 'color:' + SHUT + ';font-weight:600'; 
      function btn(l, main, fn) { var b = mk('button', l, 'svk-b' + (main ? ' is-main' : '')); b.type = 'button'; b.addEventListener('click', fn); body.appendChild(b); return b; }
      btn('Save', true, function () { var o1 = {}, k, any = false; for (k in r.found) if (!sel[k]) o1[k] = r.found[k]; for (k in sel) if (sel[k].value) { o1[k] = sel[k].value; any = true; } if (any && (!who.i.value.trim() || !when.i.value.trim())) { say.textContent = 'Enter who looked, and when.'; (who.i.value.trim() ? when : who).i.focus(); return; } var s = rec.set({ found: o1, who: who.i.value, when: when.i.value, note: note1.i.value }); if (!s.ok) { say.textContent = s.error; return; } done(); redo(cx); cx.api.tell('Valves as found saved'); });
      btn('Time now', false, function () { var d = new Date(); when.i.value = d.toLocaleDateString('en-GB') + ' ' + d.toTimeString().slice(0, 5); }); btn('Set all to not looked at', false, function () { for (var k in sel) sel[k].value = ''; }); body.appendChild(say);
    } });
  }
  // the check sheet: the report window of the app (on the iPhone its own PDF), with the picture, the list of valves and the steps
  function printSheet(cx) {
    var h = sheet(cx, cx.view(), cx.h && cx.h.snapshot ? cx.h.snapshot() : null), t = 'Valve line-up check sheet'; if (typeof exportReport === 'function') exportReport(t, h, 'Screening aid: hand valves stand by the line-up, not by a reading'); else if (typeof G.__reportOverride === 'function') G.__reportOverride(t, h); else cx.api.tell('Printing is not available here. Use the report picture.');
  }
  function sheet(cx, view, png) { return sheetHtml(view, cx.M, png, o.fmt, title(cx, view)); }
}
var last = null;
// the check sheet as HTML, every text escaped
function sheetHtml(view, M, png, fmt, head) {
  var e = DOOR.kit.esc, J = M.job, h = '', T = RIG().TABLE.items, item = function (id) { return view.items[RIG().TABLE.valves[id].item].tag; }; function w(x) { return x === null ? 'not known' : x ? 'open' : 'shut'; } function table(hd, rows) { return '<table><tr>' + hd.map(function (q) { return '<th>' + e(q) + '</th>'; }).join('') + '</tr>' + rows.map(function (r) { return '<tr>' + r.map(function (q) { return '<td>' + e(q) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'; }
  h += '<p><b>' + e(head) + '.</b> ' + e(view.src === 'sim' ? 'Simulator, test time ' + view.page.clock : view.src === 'live' ? 'Modbus data' : 'No data yet') + '. Hand valves stand by the line-up, not by a reading. This sheet is an aid: follow the procedure of your site.</p>'; if (png) h += '<div class="rp-fig"><img alt="Valve line-up" src="' + e(png) + '"></div>';
  h += '<h2>Hand valves</h2>' + table(['No.', 'Valve', 'At', 'Plan', 'By the line-up', 'As found', 'Checked on site'], M.hands.map(function (id, i) { return [i + 1, cap(nameOf(view, id)), item(id), w(M.P[id]), view.src !== 'sim' && !view.valves[id].sim ? 'not known' : w(view.valves[id].x), M.rec.found[id] || 'not looked at', '☐ open   ☐ shut']; }));
  h += '<h2>Valves of the package</h2>' + table(['Valve', 'What it is', 'At', 'Now'], valvesOf(view).filter(function (id) { return cls(id) !== 'hand'; }).map(function (id) { var c = cls(id), s = stateOf(view, id, {}); return [tagOf(view, id) || cap(nameOf(view, id)), RIG().TABLE.valves[id].name, item(id), c === 'check' ? 'check valve, not simulated' : c === 'relief' ? (s.x === null ? 'not known' : s.x ? 'lifting' : 'seated') : c === 'control' && s.x !== null ? RIG().valveText(view.valves[id], fmt).toLowerCase() : w(s.x)]; }));
  h += '<h2>Shut at both ends now: may hold pressure</h2>' + (M.now.hold.length ? table(['Part', 'Shut at', 'Pressure read', 'Bled down'], M.now.hold.map(function (c) { return [partName(c, view, fmt), atText(c, view), '', '☐']; })) : '<p>None in this line-up, as far as the valves are known.</p>');
  if (J && !J.why) h += '<h2>Job: ' + e(J.title.charAt(0).toLowerCase() + J.title.slice(1)) + '</h2><ul>' + J.before.map(function (t) { return '<li>' + e(t) + '</li>'; }).join('') + '</ul>' + table(['Step', 'What to do', 'Then', 'Done, time'], J.steps.map(function (s, i) { return [i + 1, s.text, s.sub, '☐']; })) + (J.after.length ? '<h2>Shut at both ends after the job: bleed down and prove it</h2>' + table(['Part', 'Shut at', 'Pressure read', 'Bled down'], J.after.map(function (q) { return [q.name, q.at, '', '☐']; })) : '');
  h += '<h2>Check</h2>' + table(['Checked by', 'Date and time', 'Note', 'Signature'], [[M.rec.who, M.rec.when, M.rec.note, '']]).replace('<td></td></tr></table>', '<td><br><br></td></tr></table>'); return h;
}

DOOR.register({ id: 'lineup', kind: '3d', label: 'Valve line-up', ready: true, needs: ['webgl2'],
  desc: 'Which valve is open and which is shut, the way of the flow, dead legs, and the steps of a job',
  icon: '<path d="M4 28h24l10-10h30" fill="none" stroke="#8a3f74" stroke-width="3"/><path d="M28 28h20l8-10" fill="none" stroke="#c3c8cc" stroke-width="3"/><circle cx="16" cy="28" r="8" fill="#fff" stroke="#1f8a4c" stroke-width="1.6"/><path d="M11.5 25v6l9-6v6z" fill="none" stroke="#1f8a4c" stroke-width="1.6"/><circle cx="42" cy="33" r="8" fill="#fff" stroke="#c0222b" stroke-width="1.6"/><path d="M37.5 30v6l9-6v6z" fill="#c0222b" stroke="#c0222b" stroke-width="1.6"/><circle cx="57" cy="12" r="6.5" fill="#1b5fa6"/><path d="M55.5 10l2-1.5V16" fill="none" stroke="#fff" stroke-width="1.6"/>',
  lib: { cls: cls, valvesOf: valvesOf, handOf: handOf, stateOf: stateOf, statesOf: statesOf, net: net, way: way, parts: parts, trapped: trapped, prune: prune, passes: passes, classes: classes, partName: partName, normal: normal, planOf: planOf, planStates: planStates, differences: differences, job: job, keys: keys, names: names, relief: relief, runsOf: runsOf, sign: sign, clean: clean, sheetHtml: sheetHtml },
  mount: mount });
})();

// === SELF-TEST ===
(function () {
  var G = (typeof window !== 'undefined') ? window : globalThis, V = G.WTS_simView, d = V.def ? V.def('lineup') : V._q.filter(function (q) { return q.id === 'lineup'; })[0], bad = [];
  function ok(c, t) { if (!c) bad.push(t); } ok(d && d.kind === '3d' && d.desc && d.icon, 'registered');
  if (d && G.WTS_simRig) { var L = d.lib, v = G.WTS_simRig.view(G.WTS_simRig.sampleState()), N = L.net(v), S = L.statesOf(v, {}), J = L.job(v, N, S, 'heater', String); ok(L.way(N, S), 'the sample flows'); ok(J.steps.map(function (s) { return s.id; }).join() === 'htr_byp,htr_in,htr_out', 'bypass the heater: ' + J.steps.length); ok(J.after.some(function (q) { return /H-101/.test(q.name); }), 'the coil is shut in'); }
  if (bad.length) console.error('[49-calc-simview-lineup] self-test FAILED: ' + bad.join('; ')); else console.log('[49-calc-simview-lineup] self-test passed');
})();
