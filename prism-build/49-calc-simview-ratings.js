/* ═══════════════════════════════════════
 * 49-calc-simview-ratings.js — Pressure ratings: picture 'ratings' behind the 3D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * What it shows: every part in the colour of its pressure rating, the share in use now, with the well shut in and in the worst case, where one
 * rating ends and a lower one begins, and what warns, shuts the well or relieves before the weak side is overloaded.
 * A SCREENING AID. The ratings are examples until the user confirms them for each part; nothing here ever says that a spread is fit for a well.
 * Registers with the door (49-calc-simview.js); frame and record from the kit, the model from the CAD file. docs/VIEWS-PLAN.md, section 4.
 *
 * WHERE THE EXAMPLE RATINGS COME FROM (psig; the source is named in the box "Ratings of your equipment")
 *   tree    Tree to choke        10,000  the 10K two-choke manifold the simulator draws; not above the rating of DS-101 when it is in
 *   mid     CK-101 to CK-102     state nodes.heaterChoke.designP_psig (1,440, itself an assumption of the simulator)
 *   line    Choke to V-101        1,440  as V-101; coil of H-101 and heater bypass belong to it
 *   bypass  V-101 taken out       1,440  design pressure the simulator assumes for the bypass
 *   sep     V-101 and its lines  reading sep.mawp (1,440); up to the next valve that can shut: PCV-101, PCV-202, XV-201A/B
 *   flare | export | lp            285  steel flange of Class 150, not hot: an example only
 *   t201, t202                   reading t20x.mawp (50); up to XV-301A/B
 *   gauge   T-301                 none  open to the air
 *   Test pressure: never an example. Not entered = not known.
 *
 * WORST CASE: ONE THING GOES WRONG, THE TRIPS ARE NOT COUNTED ON, A RELIEF VALVE WORKS WHERE IT IS CONNECTED
 *   part    highest pressure                                  because                                      assumption
 *   tree    shut-in wellhead pressure S                       well shut in                                 S = entry of the user, else what the simulator uses (its input, or 1.2 × flowing pressure); never below the present reading
 *   mid     S                                                 CK-102 plugged, CK-101 open                  PAH-102 only warns; no relief valve between the chokes
 *   line    S                                                 way through H-101 blocked, CK-101 open       PSV-101 and PSHH-101 sit at V-101, behind the block; choke leaks full pressure when nothing flows
 *   bypass  S                                                 outlet blocked, CK-101 open                  PSHH-104 is a trip: not counted on
 *   sep     min(S, setting of PSV-101)                        outlets shut, CK-101 open                    PSV-101 passes all that comes; the rise above its setting while it blows is not counted
 *   export  as sep                                            export line shut in, PCV-101 open            no relief valve after PCV-101
 *   flare,  not worked out ("—") until the user enters the    open end: only what the flow builds up       the page Flowline works it out
 *   lp      back pressure at full relief
 *   (a relief valve that the simulator reports as too small, SEPBY_PSV_CAP, is not counted on: the tank then has the worst case of what feeds it, in red)
 *   t201/2  min(worst case of what feeds it, setting of PSV)  gas breaks through LCV-101/102, or the       as for PSV-101. With nothing connected that feeds it: the present pressure
 *                                                             whole stream with V-101 out
 *   gauge   0                                                 open to the air
 *   A setting that is not known (Modbus data without an entry) is not guessed: the part then has no worst case, and the view asks for the setting.
 *   WELL SHUT IN: tree = S; behind SDV-101 nothing comes in, so nothing rises above the present pressure.
 * RED: more pressure than the rating, or a relief valve or trip set above the rating of what it protects. AMBER: a test pressure below the rating.
 * Colour steps of "Share in use" (50, 80, 100 %) are for reading only.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
var INK = '#14191d', SOFT = '#3c444b', RULE = '#c9ced2', RED = '#b3151d', AMBER = '#8a4b00', PLAIN = '#e4e7e9', OPEN = '#f4f5f6', UNKNOWN = '#d9dee1';
var MOST = 30000, LEAST = 0.1;                                                  // psig an entry may have
var ZONES = ['tree', 'mid', 'line', 'bypass', 'sep', 'flare', 'export', 'lp', 't201', 't202'];
var RELIEF = { sep: 'PSV-101', t201: 'PSV-201', t202: 'PSV-202' }, PSV = { sep: 'psv101', t201: 'psv201', t202: 'psv202' };
function isNum(v) { return typeof v === 'number' && isFinite(v); }
function obj(v) { return v && typeof v === 'object' ? v : {}; }
function high(list) { var m = null; list.forEach(function (v) { if (isNum(v) && (m === null || v > m)) m = v; }); return m; }
function low(a, b) { return a === null ? b : b === null ? a : Math.min(a, b); }
function over(p, rating) { return isNum(p) && isNum(rating) && p > rating + Math.max(0.05, rating * 1e-4); }

// ═══ 1 What the user enters ═════════════════════════════════════════════
// {sithp, z: {part: {p: rating, test, psv: setting of its relief valve, max: back pressure at full relief, note, ok: confirmed}}}, pressures in psig
var LOST = 'Shut-in pressure not known';
function pressure(v) { return isNum(v) && v >= LEAST && v <= MOST ? v : null; }
function clean(r) {
  var o = { sithp: null, z: {} }; if (!r) return o; o.sithp = pressure(r.sithp); var z = obj(r.z);
  ZONES.forEach(function (k) {
    if (!Object.prototype.hasOwnProperty.call(z, k)) return; var a = obj(z[k]), b = { p: pressure(a.p), test: pressure(a.test), psv: RELIEF[k] ? pressure(a.psv) : null, max: k === 'flare' || k === 'lp' ? pressure(a.max) : null, note: typeof a.note === 'string' ? a.note.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 120) : '', ok: false };
    b.ok = a.ok === true && b.p !== null; if (b.p !== null || b.test !== null || b.psv !== null || b.max !== null || b.note) o.z[k] = b;
  }); return o;
}

// ═══ 2 The parts and their pressures ════════════════════════════════════
// study(view, state, record) → {sithp: {v, from}, list: [part …], of: {id: part}, feed, fill, red, open}. Pure: no page, no text with a number in it.
// part: {id, name, tag, parts, rating, src: 'example' | 'entered' | 'yours', from, test, now, at, shut, worst, why, relief: {tag, set, from, sim} | null, warns: [tag], trips: [tag], bad: [{k, …}]}
function study(view, state, rec) {
  var it = view.items, R = view.reads, T = view.trips, sim = view.src === 'sim', s = obj(state), D = obj(s.desander), out = { list: [], of: {} };
  function inn(id) { return !!it[id] && it[id].draw === 'in'; }
  function rd(id) { return R[id] && isNum(R[id].v) && R[id].q !== 'bad' ? R[id].v : null; }
  var sep = inn('separator'), c2 = inn('heaterChoke'), ds = inn('desander'), ht = inn('heater'), t1 = inn('surge'), t2 = inn('surge2'), fl = inn('flare'), dest = sep ? '' : view.dest, by2 = c2 && view.valves.ck102 && view.valves.ck102.st === 'bypassed';
  var wh = high(['wh.p', 'esd.p', 'ds.pin', 'ck.pin'].map(rd)), S = { v: rec.sithp, from: 'yours' };
  if (S.v === null && sim && isNum(D.sithp_psi) && D.sithp_psi > 0) S = { v: D.sithp_psi, from: D.sithpEst === false ? 'input' : 'estimate' };
  if (S.v === null) S.from = 'none'; else if (wh !== null && wh > S.v) S = { v: wh, from: 'reading' };
  out.sithp = S; out.to = dest; out.feed = sep ? 'sep' : dest === 'surge' ? 'bypass' : ''; out.fill = t1 ? 't201' : t2 ? 't202' : 'sep';
  function part(id, name, tag, parts, example, from, reads) {
    var u = rec.z[id] || {}, p = { id: id, name: name, tag: tag, parts: parts, example: example, from: from, rating: isNum(u.p) ? u.p : example, src: isNum(u.p) ? (u.ok ? 'yours' : 'entered') : 'example', test: isNum(u.test) ? u.test : null, note: u.note || '', max: isNum(u.max) ? u.max : null, now: null, at: '', old: false, shut: null, worst: null, why: '', relief: null, warns: [], trips: [], bad: [] };
    reads.forEach(function (q) { var v = rd(q); if (v !== null && (p.now === null || v > p.now)) { p.now = v; p.at = q; p.old = R[q].q === 'stale'; } }); p.shut = p.now;
    if (RELIEF[id]) { var t = T[RELIEF[id]], e = sim && t && isNum(t.limit) ? t.limit : null; p.relief = { tag: RELIEF[id], set: isNum(u.psv) ? u.psv : e, from: isNum(u.psv) ? 'yours' : e !== null ? 'sim' : 'none', sim: e }; }
    out.list.push(p); out.of[id] = p; return p;
  }
  function guard(p, warn, trip) { p.warns = warn.filter(function (t) { return !!T[t]; }); p.trips = trip.filter(function (t) { return !!T[t]; }); }
  var a, e;
  // before the choke
  e = 10000; if (ds && isNum(D.rating_psi) && D.rating_psi > 0) e = Math.min(e, D.rating_psi);
  a = part('tree', 'Tree to choke', 'WH-101', 'WH-101, SDV-101' + (ds ? ', DS-101' : '') + ', CK-101 with its four gate valves', e, 'the 10K choke manifold in the picture' + (ds ? ' and DS-101' : '') + '; tree and flowline can be lower', ['wh.p', 'esd.p', 'ds.pin', 'ck.pin']);
  if (ds && isNum(D.rating_psi) && D.rating_psi > 0 && D.rating_psi < a.rating) { a.bad.push({ k: 'ds', v: D.rating_psi, than: a.rating }); a.rating = D.rating_psi; }
  a.worst = a.shut = S.v; a.why = S.from === 'none' ? LOST : S.from === 'estimate' ? 'Well shut in (estimate)' : 'Well shut in'; guard(a, [], ['PSHH-103']);
  // after the choke
  if (c2) { a = part('mid', 'CK-101 to CK-102', 'CK-102', 'the line between the two chokes', isNum(obj(obj(s.nodes).heaterChoke).designP_psig) ? s.nodes.heaterChoke.designP_psig : 1440, 'what the simulator assumes between the chokes', by2 || rd('ck2.pin') === null ? ['ck.pout'] : ['ck2.pin', 'ck.pout']); a.worst = S.v; a.why = S.v === null ? LOST : by2 ? 'Line blocked, no relief' : 'CK-102 blocked, no relief'; guard(a, ['PAH-102'], []); }
  var htOn = ht && !(view.valves.htr_byp && view.valves.htr_byp.x === 1);      // with H-101 bypassed a block at it stops nothing
  var after = c2 && !by2 && rd('ck2.pout') !== null ? 'ck2.pout' : 'ck.pout';
  if (sep) { a = part('line', (c2 ? 'CK-102' : 'Choke') + ' to V-101', 'H-101', (ht ? 'the line, coil and bypass of H-101' : 'the line') + ' up to the inlet of V-101', 1440, 'as V-101. Heater coils and the pipe before them are often built for more: read the plates', [after, 'htr.p']); a.worst = S.v; a.why = S.v === null ? LOST : (htOn ? 'H-101 blocked' : 'Line blocked') + ', no relief there'; }
  else { a = part('bypass', (c2 ? 'CK-102' : 'Choke') + (dest === 'surge' ? ' to the tanks' : dest === 'line' ? ' to the line' : ' to the flare'), 'H-101', (ht ? 'the line, coil and bypass of H-101, ' : 'the line, ') + 'the way round V-101' + (dest === 'surge' ? ' up to the inlet valves of the tank' : dest === 'line' ? ' up to XV-501' : ' up to FS-401'), 1440, 'what the simulator assumes for the bypass of V-101', [after, 'htr.p', 'byp.p']); a.worst = S.v; a.why = S.v === null ? LOST : (dest === 'surge' ? 'Tank inlet shut' : dest === 'line' ? 'XV-501 shut' : 'Line blocked') + ', no relief there'; guard(a, [], ['PSHH-104']); }
  var into = null, SP = null;                                                    // what can stand before the tanks
  function relieved(p, from, text) { var q = p.relief.set; p.worst = q === null ? null : low(from, q); p.why = q === null ? 'Setting of ' + p.relief.tag + ' not known' : from !== null && from <= q ? text + ', below ' + p.relief.tag : text + ', ' + p.relief.tag + ' opens'; }
  if (sep) {
    a = SP = part('sep', 'V-101 and its lines', 'V-101', 'V-101 up to PCV-101 and PCV-202, the dump lines up to the inlet valves of the tank', rd('sep.mawp') === null ? 1440 : rd('sep.mawp'), sim ? 'the design pressure of V-101 in the simulator' : 'a separator of Class 600', ['sep.p', 'gl.p']);
    relieved(a, S.v, 'Outlets shut'); guard(a, ['PAH-101'], ['PSHH-101']); into = a.worst;
    if (fl) a = part('flare', 'Lines to the flare', 'FS-401', 'after PCV-101 and the relief valves, and the LP line of the tanks', 285, 'a steel flange of Class 150, not hot', ['flr.p', 'lp.p']);
    else { a = part('export', 'Gas line to export', '', 'after PCV-101', 285, 'a steel flange of Class 150, not hot', []); a.worst = into; a.why = into === null ? SP.why : SP.relief.set !== null && SP.worst === SP.relief.set ? 'Export shut, PSV-101 opens' : 'Export shut in'; }
  } else if (dest === 'surge') into = S.v;
  if (!out.of.flare && view.lines.lp_flare) { e = view.lines.lp_flare.to === 'vent'; a = part('lp', e ? 'LP vent line' : 'LP flare line', '', 'after the pressure control and relief valves', 285, 'a steel flange of Class 150, not hot', ['lp.p']); }
  ['flare', 'lp'].forEach(function (k) { var p = out.of[k]; if (!p) return; p.worst = p.max; p.why = p.max === null ? 'Open end, not worked out' : 'Full relief, your figure'; });
  [['t201', t1, '201', 'surge'], ['t202', t2, '202', 'surge2']].forEach(function (q) {
    if (!q[1]) return; var p = part(q[0], 'T-' + q[2] + ' and its lines', 'T-' + q[2], 'T-' + q[2] + ' from its inlet valves up to the valves of T-301', rd(q[0] + '.mawp') === null ? 50 : rd(q[0] + '.mawp'), sim ? 'the design pressure of T-' + q[2] + ' in the simulator' : 'a low pressure tank', [q[0] + '.p']);
    if (!out.feed) { p.worst = p.now; p.why = 'Nothing feeds it'; } else relieved(p, into, sep ? 'Gas from V-101' : 'Well stream');
    // the simulator itself says that the relief valve does not pass the whole stream: then nothing holds the pressure at its setting
    if (out.feed && view.alarms.some(function (z) { return z.id === 'SEPBY_PSV_CAP' && z.tag === p.relief.tag; })) { p.worst = into; p.why = p.relief.tag + ' too small for it'; p.bad.push({ k: 'small', tag: p.relief.tag, v: into, than: p.rating }); }
    // while nothing flows nobody has compared the two
    else if (out.feed === 'bypass' && p.relief.set !== null && (!view.lines.wh_esd || view.lines.wh_esd.st !== 'flow')) p.why = 'Well stream, if ' + p.relief.tag + ' passes it'; guard(p, ['PAH-' + q[2]], ['PSHH-' + q[2]]);
  });
  if (inn('gauge')) { a = part('gauge', 'T-301', 'T-301', 'T-301 behind its inlet valves', null, '', []); a.rating = null; a.src = ''; a.why = 'Open to the air, not built for pressure'; }
  // what does not fit together
  out.list.forEach(function (p) {
    if (p.rating === null) return; if (p.worst !== null && p.now !== null && p.now > p.worst) { p.worst = p.now; p.why = 'More than that now'; }
    if (p.relief && over(p.relief.set, p.rating)) p.bad.push({ k: 'relief', tag: p.relief.tag, v: p.relief.set, than: p.rating }); p.trips.forEach(function (t) { if (over(T[t].limit, p.rating)) p.bad.push({ k: 'trip', tag: t, v: T[t].limit, than: p.rating }); });
    if (over(p.now, p.rating)) p.bad.push({ k: 'now', v: p.now, than: p.rating }); else if (over(p.worst, p.rating)) p.bad.push({ k: 'worst', v: p.worst, than: p.rating }); if (p.test !== null && over(p.rating, p.test)) p.bad.push({ k: 'test', v: p.test, than: p.rating });
  });
  return out;
}
function valueOf(p, which) { return p[which === 'worst' ? 'worst' : which === 'shut' ? 'shut' : 'now']; }
function share(p, which) { var v = valueOf(p, which); return p.rating === null || v === null ? null : Math.max(0, v) / p.rating * 100; }
function redOf(p) { return p.bad.some(function (b) { return b.k !== 'test'; }); }
// where one rating ends and a lower one begins, in the order of the flow: [{id, a, b, at}]
function ends(view, A) {
  var L = DOOR.def('cad').lib, at = L.lay(view).at, out = [], O = A.of;
  function end(id, a, b, p) { a = O[a]; b = O[b]; if (!a || !b || !p || a.rating === null || (b.rating !== null && b.rating >= a.rating - 1e-6)) return; out.push({ id: id, a: a, b: b, at: p }); }
  function v(id) { return view.valves[id] && at[id] ? at[id][3] : null; }
  end('choke', 'tree', O.mid ? 'mid' : O.line ? 'line' : 'bypass', [-5.93, 1.24, -1.12]); if (O.mid) end('ck102', 'mid', O.line ? 'line' : 'bypass', v('ck102')); end('vessel', 'line', 'sep', [2.02, 2.3, 0]);
  end('gas', 'sep', O.flare ? 'flare' : 'export', v('pcv101')); if (A.feed) { end('t201', A.feed, 't201', v('xv201a')); end('t202', A.feed, 't202', v('xv202a')); } end('t301', A.fill, 'gauge', v('xv301a')); return out;
}

// PCV-101 often stands behind T-201: the flag then points to the first place of the gas line after it that is seen, not to the tank in front
function inSight(view, p, sees) {
  if (typeof sees !== 'function' || sees(p)) return p; var i, k, n, w = null; DOOR.def('cad').lib.routes(view).forEach(function (r) { if (r[0] === 'sep_flare' && !w) w = cutPipe(r[1], p); }); if (!w) return p; w = w[1];
  for (i = 1; i < w.length; i++) { var a = w[i - 1], b = w[i], L = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2) + Math.pow(b[2] - a[2], 2)); n = Math.max(1, Math.ceil(L / 0.3)); for (k = 1; k <= n; k++) { var q = [0, 1, 2].map(function (j) { return a[j] + (b[j] - a[j]) * k / n; }); if (sees(q)) return q; } } return p;
}

// ═══ 3 Which part of the model belongs to which part of the spread ══════
var BARE = {}; 'skid support platform ladder handrail stack band flame guy anchor cable concrete panel button fuel grid instrument face needle glass board marks fireTube bath bathTop inside rim front oil oilTop water waterTop sand limit meterHead post'.split(' ').forEach(function (r) { BARE[r] = 1; });
var OF_LINE = { wh_esd: 'tree', esd_choke: 'tree', ds_in: 'tree', ds_out: 'tree', ds_run: 'tree', ck_adj: 'tree', ck_pos: 'tree', heater_out: 'line', heater_sep: 'line', sep_bypass: 'line', sep_water: 'sep', sep_oil: 'sep', hdr_next: 'sep', sep_flare: 'gas', psv_sep: 'vent', surge_vent: 'vent', surge2_vent: 'vent', psv_surge: 'vent', psv_surge2: 'vent', lp_flare: 'vent',
  blanket: 'sep', blanket2: 'sep', out_201a: 't201', out_201b: 't201', surge_gauge: 't201', out_202a: 't202', out_202b: 't202', surge2_gauge: 't202', in_301a: 'fill', in_301b: 'fill', drain_301a: 'gauge', drain_301b: 'gauge', choke_heater: 'mid', heater_in: 'mid', heater_bypass: 'mid', hdr_t201: 'feed1', in_201a: 'feed1', in_201b: 'feed1', hdr_t202: 'feed2', in_202a: 'feed2', in_202b: 'feed2' };
var OF_VALVE = { ck102: 'mid', htr_in: 'mid', htr_byp: 'mid', htr_out: 'line', pcv101: 'sep', lcv101: 'sep', lcv102: 'sep', psv101: 'sep', pcv202: 'sep', pcv204: 'sep', xv201a: 'feed1', xv201b: 'feed1', xv202a: 'feed2', xv202b: 'feed2', sv201a: 't201', sv201b: 't201', lcv201: 't201', pcv201: 't201', psv201: 't201', sv202a: 't202', sv202b: 't202', lcv202: 't202', pcv203: 't202', psv202: 't202', xv301a: 'fill', xv301b: 'fill', drain_a: 'gauge', drain_b: 'gauge', nrv501: 'line', xv501: 'line', pump_chk: '' };
var OF_ITEM = { wellhead: 'tree', esd: 'tree', desander: 'tree', choke: 'tree', heaterChoke: 'mid', heater: 'line', separator: 'sep', surge: 't201', surge2: 't202', gauge: 'gauge', lp: 'vent', flare: 'stack', pump: '' };
// pipes with a control or relief valve in them change their part at that valve: line → [valve, before, after]
var CUT = { sep_flare: ['pcv101', 'sep', 'gas'], blanket: ['pcv202', 'sep', 't201'], blanket2: ['pcv204', 'sep', 't202'], surge_vent: ['pcv201', 't201', 'vent'], surge2_vent: ['pcv203', 't202', 'vent'], heater_in: ['ck102', 'mid', 'line'], heater_bypass: ['htr_byp', 'mid', 'line'] };
var TWO = { psv_sep: ['sep', 'vent'], psv_surge: ['t201', 'vent'], psv_surge2: ['t202', 'vent'] };      // the piece before the relief valve ends at it, the ones after it begin there
// the words above in the parts of this spread. '' = not covered by this view
function real(k, A) {
  var O = A.of; if (k === 'stack') k = O.flare ? 'flare' : O.bypass && A.to === 'flare' ? 'bypass' : 'lp'; else if (k === 'gas') k = O.flare ? 'flare' : 'export'; else if (k === 'vent') k = O.flare ? 'flare' : 'lp'; else if (k === 'fill') k = A.fill; else if (k === 'feed1') k = A.feed || 't201'; else if (k === 'feed2') k = A.feed || 't202'; if (k === 'mid' && !O.mid) k = 'line'; if (k === 'line' && !O.line) k = 'bypass'; return O[k] ? k : '';
}
function zoneOf(q, view) {
  if (q.zone !== undefined) return q.zone; var l = (q.line || '').split(' ').filter(function (id, i, all) { return all.length < 2 || !view || !!view.lines[id]; }), a, b; if (BARE[q.role] || q.role === 'marks') return ''; if (q.valve && OF_VALVE[q.valve] !== undefined) return OF_VALVE[q.valve];
  if (q.eq === 'heater') return /^(shell|head|actuator)$/.test(q.role) || q.filler ? 'air' : q.role === 'coil' ? 'line' : 'line'; if (q.eq) return OF_ITEM[q.eq] || ''; a = OF_LINE[l[0]] || ''; b = l[1] ? OF_LINE[l[1]] || a : a; return a === b ? a : a === 't202' && b === 't201' ? 'both' : a;
}
function cutPipe(pts, p) {      // the way before and after the point p, or null when it does not pass there
  for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], b = pts[i], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L, q; if (t < 0.02 || t > 0.98) continue; q = [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]; if (Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 0.08) return [pts.slice(0, i).concat([q]), [q].concat(pts.slice(i))]; } return null;
}
// own pipes for the lines that have two ratings: the model draws them in one piece
function split(m, view) {
  var L = DOOR.def('cad').lib, at = L.lay(view).at, seen = {};
  L.routes(view).forEach(function (r) {
    var id = r[0], r1 = L.pipeR(L.wideOf(view, id)), seg = r1 > 0.08 ? 18 : r1 > 0.03 ? 14 : 8, c, w; function one(pts, zone) { m.part({ role: 'pipe', line: id, zone: zone, small: r1 < 0.03, name: 'piece' }).sweep(pts, r1, seg, 3); }
    if (TWO[id]) { one(r[1], TWO[id][seen[id] ? 1 : 0]); seen[id] = 1; return; } if (!CUT[id]) return; c = CUT[id]; w = at[c[0]] && view.valves[c[0]] ? cutPipe(r[1], at[c[0]][3]) : null;
    if (w) { one(w[0], c[1]); one(w[1], c[2]); } else { one(r[1], id === 'heater_in' && seen[id] ? c[2] : id === 'heater_in' || id === 'heater_bypass' ? c[1] : c[1] === 'sep' && id !== 'sep_flare' ? c[2] : c[1]); seen[id] = 1; }
  });
}

// ═══ 4 Colours ══════════════════════════════════════════════════════════
var CLASS = [[7500, '#123a63', '#ffffff'], [3500, '#1f5790', '#ffffff'], [1000, '#2f78b7', '#ffffff'], [150, '#8dbfe3', INK], [0, '#cfe3f1', INK]];
var STEPS = [[50, '#c3d5e0', INK, 'to 50 %'], [80, '#f3d48f', INK, 'to 80 %'], [100.01, '#e59a3e', INK, 'to 100 %'], [1e12, '#c0222b', '#ffffff', 'over 100 %']];
var TESTS = { none: [UNKNOWN, INK, 'no test pressure entered'], good: ['#5f93bd', '#ffffff', 'to the rating or more'], low: ['#e59a3e', INK, 'below the rating'], bad: ['#c0222b', '#ffffff', 'below the worst case'] };
function classOf(v) { if (v === null) return [0, OPEN, INK]; for (var i = 0; i < CLASS.length; i++) if (v >= CLASS[i][0]) return CLASS[i]; return CLASS[CLASS.length - 1]; }
function testOf(p) { return p.rating === null ? [OPEN, INK, ''] : p.test === null ? TESTS.none : over(p.worst, p.test) ? TESTS.bad : over(p.rating, p.test) ? TESTS.low : TESTS.good; }
// → [colour, letters on it]
function toneOf(p, mode, which) {
  if (mode === 'test') return testOf(p); if (mode !== 'share' || p.rating === null) { var c = classOf(p.rating); return [c[1], c[2]]; }
  var s = share(p, which), i; if (s === null) return [UNKNOWN, INK]; for (i = 0; i < STEPS.length; i++) if (s <= STEPS[i][0]) return [STEPS[i][1], STEPS[i][2]]; return [UNKNOWN, INK];
}
function pale(c) { var v = parseInt(c.slice(1), 16), k = 0.72; return '#' + [v >> 16, (v >> 8) & 255, v & 255].map(function (x) { var y = Math.round(x * (1 - k) + 245 * k); return (y < 16 ? '0' : '') + y.toString(16); }).join(''); }

// ═══ 5 Words ════════════════════════════════════════════════════════════
// a round figure is written without decimals (50 psig, not 50.0), any other one as the page writes it
function digits(o, v) { var c = o.units && o.units.conv ? o.units.conv(v, 'pressureG') : null; return c && isNum(+c.value) && Math.abs(c.value - Math.round(c.value)) < 0.02 ? 0 : undefined; }
function P(o, v) { return v === null ? '—' : o.fmt(v, 'pressureG', digits(o, v)); }
function bare(o, v) { if (v === null) return '—'; return o.fmtParts ? String(o.fmtParts(v, 'pressureG', digits(o, v)).v) : String(o.fmt(v, 'pressureG', digits(o, v))); }
function pct(o, s) { return s === null ? '—' : s > 0 && s < 0.5 ? '<' + o.fmt(1, 'percent') : o.fmt(Math.round(s), 'percent', 0); }
var SOURCE = { example: 'example', entered: 'entered', yours: 'confirmed', '': '' }, CASES = { now: 'Now', shut: 'Well shut in', worst: 'Worst case' };
function finding(o, p, b) {
  var a = p.src === 'yours' ? '' : p.src === 'entered' ? ' (rating not confirmed)' : ' (example rating)'; if (b.k === 'relief' || b.k === 'trip') return b.tag + ' is set to ' + P(o, b.v) + ', above the rating of ' + p.name + ', ' + P(o, b.than) + a;
  if (b.k === 'small') return p.relief.tag + ' does not pass the whole well stream in the simulator: ' + p.name + ' can go above ' + P(o, b.than) + a;
  if (b.k === 'now') return p.name + ' stands at ' + P(o, b.v) + ' now, above its rating of ' + P(o, b.than) + a; if (b.k === 'worst') return p.name + ' can see ' + P(o, b.v) + ', above its rating of ' + P(o, b.than) + a; if (b.k === 'ds') return 'DS-101 is rated ' + P(o, b.v) + ' in the simulator, below the ' + P(o, b.than) + ' entered for this part'; return p.name + ' was tested to ' + P(o, b.v) + ' only, below its rating of ' + P(o, b.than) + a;
}
var WEIGHT = { now: 0, small: 0.5, relief: 1, trip: 2, worst: 3, ds: 4, test: 5 };
function findings(o, A) { var l = []; A.list.forEach(function (p) { p.bad.forEach(function (b) { l.push({ w: WEIGHT[b.k], text: finding(o, p, b), red: b.k !== 'test' }); }); }); 
  var need = A.sithp.v === null ? ['the shut-in wellhead pressure'] : [], set = A.list.filter(function (p) { return p.relief && p.relief.set === null; }).map(function (p) { return p.relief.tag; }); if (set.length) need.push((set.length > 1 ? 'the settings of ' : 'the setting of ') + set.join(' and ')); if (need.length) l.push({ w: 2.5, text: 'Enter ' + need.join(' and ') + ': without ' + (need.length + set.length > 2 || set.length > 1 ? 'them' : 'it') + ' the worst case is not known', red: false });
  return l.sort(function (a, b) { return a.w - b.w; }); }
function atWord(p) { var r = G.WTS_simRig.TABLE.reads[p.at]; if (!r) return 'No reading'; var t = G.WTS_simRig.TABLE.items[r.item]; return 'Read at ' + (p.at === 'htr.p' ? 'the outlet of H-101' : p.at === 'ck.pout' ? 'the outlet of CK-101' : p.at === 'flr.p' ? 'the flare header' : p.at === 'lp.p' ? 'the LP line' : /^byp/.test(p.at) ? 'the bypass of V-101' : t.tag); }
function whyOf(p, which) { return p.rating === null ? p.why : which === 'worst' ? p.why : which === 'shut' ? (p.id === 'tree' ? p.why : p.now === null ? 'No reading' : 'Not above now, nothing comes in' + (p.old ? ' (old reading)' : '')) : atWord(p) + (p.old ? ', old reading' : ''); }
function guardText(o, view, tag, plain) { var t = view.trips[tag]; return tag + (t && isNum(t.limit) ? ' ' + (plain ? bare : P)(o, t.limit) : ''); }

// ═══ 6 The panel ════════════════════════════════════════════════════════
function panel(w, c, view, cx) {
  var K = DOOR.kit, T = K.T, o = cx.o, A = cx.A, mode = cx.val.show, which = cx.val.at, D = [], y = 0, big = c.report, fs = big ? 13.5 : 12, rh = big ? 27 : cx.A && cx.A.list.length > 7 ? 19 : cx.A && cx.A.list.length > 6 ? 21 : 23, wide = w >= 980, mid = !wide && w >= 560, a, X, m = c.measure; if (!A) return { D: [], h: 0 };
  function put(x, yy, t, q) { q = q || {}; var s = q.size || fs, W = q.w || 0, k = q.weight || 400; t = String(t); if (W && m(t, s, k) > W) { while (t.length > 1 && m(t + '…', s, k) > W) t = t.slice(0, -1); t += '…'; } D.push(['t', q.a === 'end' && W ? x + W : x, yy, t, s, k, q.col || SOFT, q.a || 'start']); }
  function bar(p, x, yy, W, h) {
    var s = share(p, 'now'), a = share(p, which), z = share(p, 'worst'), f = function (v) { return Math.max(0, Math.min(1, v / 100)) * W; }, tone = toneOf(p, mode === 'test' ? 'rating' : mode, which)[0]; if (p.rating === null) return;
    D.push(['r', x, yy, W, h, '#e9ecee', '', 0]); if (a !== null && which !== 'now' && a > (s || 0)) D.push(['r', x, yy, f(a), h, pale(tone), '', 0]); if (s !== null) D.push(['r', x, yy, Math.max(2, f(s)), h, tone, '', 0]); if (p.src !== 'yours') D.push(['p', 'M' + x + ' ' + (yy + 0.5) + 'h' + W + 'M' + x + ' ' + (yy + h - 0.5) + 'h' + W, '', '#a9b2b8', 1]); else D.push(['r', x, yy, W, h, '', '#5d676e', 1]);
    if (z !== null) D.push(['r', x + f(z) - (z >= 100 ? 3 : 1.5), yy - 3, 3, h + 6, RED, '', 0]); if (z !== null && z > 100.01) D.push(['p', 'M' + (x + W + 1) + ' ' + (yy + h / 2 - 4.5) + 'l6 4.5l-6 4.5Z', RED, '', 0]);
  }
  // the head with the key of the bars
  function keys(x, yy, right) {
    var l = [], X0 = right, i; if (mode === 'share') STEPS.forEach(function (q) { l.push([q[1], q[3]]); }); else if (mode === 'test') ['good', 'low', 'bad'].forEach(function (k) { l.push([TESTS[k][0], TESTS[k][2]]); }); else l = [['now', 'now'], which === 'now' ? null : ['case', CASES[which].toLowerCase()], ['mark', 'worst case']].filter(Boolean); if (mode === 'rating' && which === 'worst') l = [l[0], l[2]]; if (mode === 'share') l.push(['mark', 'worst']);
    for (i = l.length - 1; i >= 0; i--) { var t = l[i][1], n = Math.ceil(m(t, fs, 400)), k = l[i][0]; if (X0 - n - 24 < x) break; X0 -= n; put(X0, yy, t, {}); X0 -= 20; if (k === 'mark') D.push(['r', X0 + 7, yy - fs * 0.86, 3, fs + 1, RED, '', 0]); else D.push(['r', X0, yy - fs * 0.8, 14, fs * 0.86, k === 'now' ? '#2f78b7' : k === 'case' ? pale('#2f78b7') : k, k === 'now' || k === 'case' ? '' : '#5d676e', 0.8]); X0 -= 16; }
  }
  var shown = A.list, TEST = mode === 'test', title = (TEST ? 'Test pressure against the rating' : 'How much of each rating is in use') + ', ' + unitOf(o);
  function rows(x, W, cols, y0) {      // cols: {key: [x, width]}
    shown.forEach(function (p, i) {
      var Y = y0 + i * rh, b = Y + rh / 2 + fs * 0.36, v = valueOf(p, which), s = share(p, which), red = over(v, p.rating); if (cx.zone === p.id && !big) D.push(['r', x - 6, Y, W + 12, rh, '#dfeaf4', '', 0]);
      D.push(['r', cols.name[0], Y + (rh - 14) / 2, 14, 14, toneOf(p, mode, which)[0], '#5d676e', 0.8]); put(cols.name[0] + 22, b, p.name, { weight: 600, col: INK, w: cols.name[1] - 24 });
      if (p.rating === null) { put(cols.bar[0], b, p.why, { w: W - cols.bar[0] + x }); return; }
      bar(p, cols.bar[0], Y + (rh - (big ? 15 : 13)) / 2, cols.bar[1], big ? 15 : 13); put(cols.share[0], b, pct(o, s), { weight: 600, col: red ? RED : INK, w: cols.share[1], a: 'end' });
      put(cols.p[0], b, bare(o, v), { col: red ? RED : INK, w: cols.p[1], a: 'end' }); put(cols.rating[0], b, bare(o, p.rating), { col: INK, w: cols.rating[1], a: 'end' }); put(cols.src[0], b, SOURCE[p.src], { col: p.src === 'yours' ? SOFT : AMBER, w: cols.src[1] });
      if (TEST) { var t = testOf(p); put(cols.why[0], b, p.test === null ? 'No test pressure entered' : 'Tested to ' + P(o, p.test) + (t === TESTS.bad ? ', below the worst case' : t === TESTS.low ? ', below the rating' : ''), { w: cols.why[1], col: t === TESTS.bad ? RED : t === TESTS.low ? AMBER : SOFT }); }
      else put(cols.why[0], b, whyOf(p, which), { w: cols.why[1], col: which === 'worst' && red ? RED : SOFT });
    });
  }
  function guards(x, W, y0, names) {      // names: the part in a column of its own
    var n = names ? W * 0.28 : 0, k = (W - n) / 3, cap = [[x + n, 'Warns at'], [x + n + k, 'Shuts the well at'], [x + n + 2 * k, 'Relief valve opens at']]; cap.forEach(function (q) { put(q[0], y0 - 6, q[1], { size: Math.max(11, fs - 1), w: k - 6 }); });
    shown.forEach(function (p, i) {
      var b = y0 + i * rh + rh / 2 + fs * 0.36, r = p.relief, bad = p.bad.some(function (q) { return q.k === 'relief'; }), badT = p.bad.some(function (q) { return q.k === 'trip'; }); if (cx.zone === p.id && !big) D.unshift(['r', x - 6, y0 + i * rh, W + 12, rh, '#dfeaf4', '', 0]); if (names) put(x, b, p.name, { weight: 600, col: INK, w: n - 6 });
      put(x + n, b, p.warns.length ? guardText(o, view, p.warns[0], true) : '—', { w: k - 8 }); put(x + n + k, b, p.trips.length ? guardText(o, view, p.trips[0], true) : '—', { w: k - 8, col: badT ? RED : SOFT });
      put(x + n + 2 * k, b, p.id === 'gauge' ? 'open vent' : r ? r.tag + ' ' + (r.set === null ? 'not entered' : bare(o, r.set)) : p.id === 'flare' || p.id === 'lp' ? 'open end' : 'no relief valve', { w: k - 2, weight: bad ? 600 : 400, col: bad ? RED : r && r.set === null ? AMBER : r ? INK : redOf(p) ? AMBER : SOFT });
    });
  }
  // what matters most, what the figures are, and the two buttons
  var BW = Math.ceil(m('Enter your ratings', 12, 600)) + 24, BH = Math.ceil(m('How it is worked out', 12, 600)) + 24;
  function buttons(x, yy) { if (big) return 0; D.push(['b', x + BH + 9, yy, BW, c.button, '#1b5fa6', 'Enter your ratings', 12, 'edit'], ['b', x + 1, yy, BH, c.button, '#3f4a53', 'How it is worked out', 12, 'how']); return c.button; }
  function matter(yy, W) { var l = findings(o, A), q; if (!l.length) return 0; q = T.para(0, yy, l[0].text + '.' + (l.length > 1 ? ' ' + (l.length === 2 ? 'One more point is red or amber.' : (l.length - 1) + ' more points are red or amber.') : ''), W, m, { size: fs, col: l[0].red ? RED : AMBER, weight: 600 }); D = D.concat(q.D); return q.h; }
  function note(yy, W) { var all = shown.filter(function (p) { return p.src; }).length, n = shown.filter(function (p) { return p.src && p.src !== 'yours'; }).length, q = T.para(0, yy, n ? (n === all ? 'All ratings are' : n + ' of ' + all + ' ratings are') + ' examples or not confirmed: enter those of the name plates. A screening aid, no proof that the spread is fit.' : 'Ratings confirmed by the user. A screening aid, no proof that the spread is fit.', W, m, { size: fs }); D = D.concat(q.D); return q.h; }
  if (wide) {
    var gap = 28, W2 = big ? 460 : Math.min(400, Math.round((w - 28) * 0.345)), W1 = w - gap - W2, sh = big ? 68 : 58, pw = big ? 92 : 74, rw = big ? 78 : 60, sw = big ? 72 : 62, nw = big ? 184 : 154, why = big ? 230 : 196, bw = W1 - nw - sh - pw - rw - sw - why - 16; if (bw < 60) { why += bw - 60; bw = 60; }
    D.push(T.head(0, 0, title, { size: big ? 16 : 14 })); keys(m(title, big ? 16 : 14, 600) + 20, big ? 14 : 12.5, W1); D.push(T.head(W1 + gap, 0, 'What protects it, ' + unitOf(o), { size: big ? 16 : 14 })); y = big ? 46 : cx.A.list.length > 7 ? 36 : 39;
    X = { name: [0, nw], bar: [nw, bw] }; X.share = [nw + bw, sh]; X.p = [X.share[0] + sh, pw]; X.rating = [X.p[0] + pw, rw]; X.src = [X.rating[0] + rw + 8, sw]; X.why = [X.src[0] + sw + 8, W1 - X.src[0] - sw - 8];
    var cs = Math.max(11, fs - 1); [[X.share, 'Share', 'end'], [X.p, CASES[which], 'end'], [X.rating, 'Rating', 'end'], [X.why, TEST ? 'Test pressure' : which === 'now' ? 'Where' : 'Why']].forEach(function (q) { put(q[0][0], y - 6, q[1], { size: cs, w: q[0][1], a: q[2] }); }); D.push(['p', 'M0 ' + (y - 0.5) + 'H' + W1 + 'M' + (W1 + gap) + ' ' + (y - 0.5) + 'H' + w, '', RULE, 1]);
    rows(0, W1, X, y); guards(W1 + gap, W2, y); y += shown.length * rh + (rh < 20 ? 5 : 8); X = big ? w : w - BW - BH - 34; a = matter(y, X); a += note(y + a, X); return end(y + Math.max(a, buttons(w - BW - BH - 10, y)) + 2);
  }
  if (mid) {
    var top = Math.max(17, buttons(w - BW - BH - 10, 0)); D.push(T.head(0, (top - 16) / 2, title)); if (mode === 'rating') keys(m(title, 14, 600) + 16, top / 2 + 4.5, w - BW - BH - 26); y = top + 5; a = matter(y, w); y += a; if (mode !== 'rating') { keys(0, y + 14, Math.min(w, 480)); y += 20; } y += 21; var a1 = 148, a3 = 58, a4 = 74, a5 = 60, a6 = 62, a7 = 0, rest = w - a1 - a3 - a4 - a5 - a6 - 16; a7 = Math.min(200, Math.round(rest * 0.64)); rest -= a7;
    X = { name: [0, a1], bar: [a1, rest] }; X.share = [a1 + rest, a3]; X.p = [X.share[0] + a3, a4]; X.rating = [X.p[0] + a4, a5]; X.src = [X.rating[0] + a5 + 8, a6]; X.why = [X.src[0] + a6 + 8, w - X.src[0] - a6 - 8]; [[X.share, 'Share', 'end'], [X.p, CASES[which], 'end'], [X.rating, 'Rating', 'end'], [X.why, TEST ? 'Test pressure' : which === 'now' ? 'Where' : 'Why']].forEach(function (q) { put(q[0][0], y - 6, q[1], { size: 11, w: q[0][1], a: q[2] }); }); D.push(['p', 'M0 ' + (y - 0.5) + 'H' + w, '', RULE, 1]);
    rows(0, w, X, y); y += shown.length * rh + 8; y += note(y, w) + 14; D.push(T.head(0, y, 'What protects it, ' + unitOf(o))); y += 39; D.push(['p', 'M0 ' + (y - 0.5) + 'H' + w, '', RULE, 1]); guards(0, w, y, true); return end(y + shown.length * rh + 4);
  }
  // a narrow panel: every part with its bar and its words below
  if (BW + BH + 10 <= w) y = buttons(0, 0) + 9; else { D.push(['b', 1, 0, BW, c.button, '#1b5fa6', 'Enter your ratings', 12, 'edit'], ['b', 1, c.button + 8, BH, c.button, '#3f4a53', 'How it is worked out', 12, 'how']); y = 2 * c.button + 17; }
  y += matter(y, w); y += 8; D.push(T.head(0, y, TEST ? 'Test pressure' : 'Share of each rating in use')); y += 24;
  shown.forEach(function (p) {
    var v = valueOf(p, which), red = over(v, p.rating), s = share(p, which), q, t; D.push(['r', 0, y, 14, 14, toneOf(p, mode, which)[0], '#5d676e', 0.8]); put(22, y + 11.5, p.name, { size: 13, weight: 600, col: INK, w: w - 80 }); if (p.rating === null) { put(22, y + 28, p.why, {}); y += 42; return; } put(w - 60, y + 11.5, pct(o, s), { size: 13, weight: 600, col: red ? RED : INK, a: 'end', w: 60 }); bar(p, 0, y + 20, w, 11);
    t = (v === null ? 'Rated ' : bare(o, v) + ' of ') + P(o, p.rating) + ', ' + SOURCE[p.src] + '. ' + (TEST ? (p.test === null ? 'No test pressure entered' : 'Tested to ' + P(o, p.test)) : whyOf(p, which)) + '.'; q = T.para(0, y + 37, t, w, m, { size: 12, col: red ? RED : SOFT }); D = D.concat(q.D); y += 37 + q.h + 1;
    t = [p.warns.length ? guardText(o, view, p.warns[0]) + ' warns' : '', p.trips.length ? guardText(o, view, p.trips[0]) + ' shuts the well' : '', p.relief ? p.relief.tag + (p.relief.set === null ? ', setting not known' : ' opens at ' + P(o, p.relief.set)) : ''].filter(String).join(', '); if (t) { q = T.para(0, y, t, w, m, { size: 12, col: p.bad.some(function (z) { return z.k === 'relief' || z.k === 'trip'; }) ? RED : SOFT }); D = D.concat(q.D); y += q.h; } y += 11;
  }); return end(y + note(y, w));
  function end(h) { return { D: D, h: h }; }
}

// ═══ 7 The picture ══════════════════════════════════════════════════════
// a flag where one rating ends: both numbers on the colours of their parts, as on the pipe
function endFlag(cx, e) {
  var o = cx.o, mode = cx.val.show, which = cx.val.at, a = e.a, b = e.b, ta = toneOf(a, mode, which), tb = toneOf(b, mode, which), hot = mode === 'test' ? testOf(b) === TESTS.bad : redOf(b), text = function (p, unit) { return mode === 'share' ? (p.rating === null ? 'open' : pct(o, share(p, which))) : mode === 'test' ? (p.rating === null ? 'open' : p.test === null ? 'no test' : unit ? P(o, p.test) : bare(o, p.test)) : p.rating === null ? 'open' : unit ? P(o, p.rating) : bare(o, p.rating); };
  return { id: 'end:' + e.id, at: e.at, rank: hot ? 1 : 2, status: 'ok', big: true, tag: '', say: 'Here the rating goes down from ' + P(o, a.rating) + ', ' + a.name + ', to ' + (b.rating === null ? 'open to the air' : P(o, b.rating)) + ', ' + b.name + (hot ? '. Red: see the panel' : ''),
    shape: function (f, how) { var z = cx.F.stageSize(), src = [a, b].map(function (p) { return p.src; }), soft = mode !== 'test' && !how.report && z.mode === 'sheet' && !z.open ? src.indexOf('example') >= 0 ? 'example' : src.indexOf('entered') >= 0 ? 'not confirmed' : '' : '', s = how.report ? 14 : how.tier.items === 1 ? 12 : 13, h = Math.round(s * 1.9),      // the panel is shut: the flag itself says that a figure is an example
      t1 = text(a), t2 = text(b, b.rating !== null), w = Math.max(48, Math.ceil(Math.max(how.measure(t1, s, 600), how.measure(t2, s, 600))) + 16); f.w = 2 * w + 7; f.h = h + (soft ? 15 : 0); f.draw = (soft ? [['r', 0, h, f.w, 15, '#ffffff', hot ? RED : INK, 1], ['t', f.w / 2, h + 11.5, soft, 11, 500, AMBER, 'middle']] : []).concat([['r', 0, 0, f.w, h, '#ffffff', '', 0], ['r', 0, 0, w, h, ta[0], '', 0], ['r', w + 7, 0, w, h, tb[0], '', 0], ['r', 0, 0, f.w, h, '', hot ? RED : INK, hot ? 2 : 1], ['t', w / 2, h / 2 + s * 0.36, t1, s, 600, ta[1], 'middle'], ['t', w * 1.5 + 7, h / 2 + s * 0.36, t2, s, 600, tb[1], 'middle']]); return f; } };
}
// a small sign: a few lines [text, colour, weight] at a switch or a relief valve
function sign(id, at, rows, o) { var s = o.size, lh = Math.round(s * 1.36), w = 0, D, h = rows.length * lh + 6; rows.forEach(function (q) { w = Math.max(w, o.measure(q[0], s, q[2])); }); w = Math.ceil(w) + 13; D = [['r', 0, 0, w, h, o.fill, o.line, o.line === RED ? 2 : 1]]; rows.forEach(function (q, i) { D.push(['t', 7, 3 + (i + 0.5) * lh + s * 0.36, q[0], s, q[2], q[1], 'start']); }); return { id: id, at: at, w: w, h: h, draw: D, col: o.line, prio: o.prio, say: o.say, press: true, item: o.item, clear: true }; }
var PLATES = [['wellhead', 'tree'], ['esd', 'tree'], ['desander', 'tree'], ['choke', 'tree'], ['heaterChoke', 'mid'], ['heater', 'line'], ['separator', 'sep'], ['surge', 't201'], ['surge2', 't202'], ['gauge', 'gauge'], ['flare', '']];
function marksOf(view, how, cx) {
  var out = [], A = cx.A, o = cx.o, L = DOOR.def('cad').lib, T = L.lay(view), m = cx.api.measure, one = how.tier.items === 1, few = how.tier.items < 12, s = how.report ? 12.5 : how.tier.rows === 2 && !one ? 12 : 11, SW = { sep: ['PAH-101', 'PSHH-101'], t201: ['PAH-201', 'PSHH-201'], t202: ['PAH-202', 'PSHH-202'], ps102: ['PAH-102'], ps103: ['PSHH-103'], ps104: ['PSHH-104'] };
  if (!A) return out;
  // one sign for each vessel with all that guards it, at its relief valve; at the switch where there is none
  var spots = []; T.heads.forEach(function (q) { if (q[0] === 'ps102' || q[0] === 'ps103') spots.push([q[0], q[2], '', SW[q[0]]]); }); if (view.lines.sep_bypass) spots.push(['ps104', view.lines.sep_bypass.to === 'line' ? [1.85, 1.38, 1.5] : view.lines.sep_bypass.to === 'j_header' ? [2.7, 0.92, 2.4] : [3.0, 3.98, -1.25], '', SW.ps104]);
  ['sep', 't201', 't202'].forEach(function (k) { var a = A.of[k] && T.at[PSV[k]] ? T.at[PSV[k]][3] : null; if (a && (!one || k === 'sep')) spots.push([k, [a[0], a[1] + 0.25, a[2]], k, SW[k]]); });
  spots.forEach(function (q) {
    var p = q[2] ? A.of[q[2]] : null, tags = cx.val.signs.alarms && !(one && p) ? q[3].filter(function (t) { return !!view.trips[t]; }) : [], bad = false, on = tags.some(function (t) { return view.trips[t].on; }), rows = [], say = [], R = G.WTS_simRig.TABLE.trips; if (few && tags.length > 1) tags = tags.slice(-1);
    tags.forEach(function (t) { var b = A.list.some(function (z) { return z.bad.some(function (x) { return x.k === 'trip' && x.tag === t; }); }); bad = bad || b; rows.push([guardText(o, view, t), b ? RED : view.trips[t].on ? AMBER : SOFT, 500]); say.push(guardText(o, view, t) + (R[t].does === 'trip' ? ' shuts the well' : ' warns') + (view.trips[t].on ? ', in alarm now' : '')); });
    if (p && p.relief && cx.val.signs.relief) { var b = p.bad.some(function (x) { return x.k === 'relief'; }), t = p.relief.tag + (p.relief.set === null ? ' not entered' : ' ' + P(o, p.relief.set)); bad = bad || b; rows.push([t, b ? RED : '#123a63', 600]); say.push(p.relief.set === null ? p.relief.tag + ', setting not known' : p.relief.tag + ' opens at ' + P(o, p.relief.set) + (b ? ', above the rating of what it protects' : '')); }
    if (rows.length) out.push(sign('guard:' + q[0], q[1], rows, { measure: m, size: s, line: bad ? RED : on ? '#b35a00' : '#4f6b84', fill: bad ? '#fdecec' : on ? '#fff1de' : '#ffffff', prio: 1, item: p ? (q[2] === 'sep' ? 'separator' : q[2] === 't201' ? 'surge' : 'surge2') : R[q[3][0]].item, say: say.join(', ') }));
  });
  if (!how.report && cx.api.size().h < 250) return out;                           // a very low picture: the signs of the protection and the flags, no names
  PLATES.forEach(function (q) {
    var it = view.items[q[0]], z = q[1] ? A.of[real(q[1], A)] : null, t, w, a = T.place[q[0]]; if (!it || it.draw !== 'in' || !a || (one && !/^(wellhead|separator|surge|gauge)$/.test(q[0]))) return; t = it.tag; if (cx.val.show === 'share' && z && z.rating !== null && q[0] !== 'heater') t += '  ' + pct(o, share(z, cx.val.at));
    var s2 = s + (one ? 0 : 0.5), hot = cx.val.show === 'share' && z && share(z, cx.val.at) > 100.01, lh = Math.round(s2 * 1.45); w = Math.ceil(m(t, s2, 600)) + 8;
    out.push({ id: 'tag:' + q[0], at: a[2], w: w, h: lh, on: true, up: Math.round(lh * 0.6), clear: true, col: '#5d676e', prio: 3, say: it.tag + (z ? ', ' + z.name + (z.rating === null ? ', open to the air' : ', rated ' + P(o, z.rating) + ' (' + SOURCE[z.src] + ')') : ''), press: true, item: q[0], draw: [['r', 0, 0, w, lh, 'rgba(246,247,248,0.86)', '', 0], ['t', w / 2, lh / 2 + s2 * 0.36, t, s2, 600, hot ? RED : INK, 'middle']] });
  });
  return out;
}

// ═══ 8 The boxes ════════════════════════════════════════════════════════
var N = { p: 'Rating', test: 'Test pressure', psv: 'Relief valve opens at', max: 'Back pressure at full relief' };
function unitOf(o) { return o.fmtParts ? String(o.fmtParts(0, 'pressureG').u || '') : String(o.fmt(0, 'pressureG')).replace(/^[^A-Za-z]*/, ''); }
// text of a field → psig, null (empty) or a sentence
function readEntry(o, text, label) {
  var t = String(text).trim(), U = G.WTS_units, r; if (!t) return { v: null }; if (t.length > 40) return { error: label + ': type one pressure.' }; if (!U || typeof U.parseEntry !== 'function') return { error: label + ': the units of the page are missing.' };
  r = U.parseEntry('pressureG', t); if (!r || r.error) return { error: label + ': ' + (r ? String(r.error) : 'type a number.') }; if (!(r.value >= LEAST && r.value <= MOST)) return { error: label + ': type a pressure from ' + P(o, LEAST) + ' to ' + P(o, MOST) + '.' }; return { v: r.value };
}
function edit(cx, rec) {
  var o = cx.o, A = cx.A, r = rec.get(), unit = unitOf(o); if (!A) return;
  cx.F.box({ title: 'Ratings of your equipment', wide: true, make: function (body, done) {
    var doc = body.ownerDocument, F = [], small = cx.F.W < 820, err = el('p', ''), list = A.list.filter(function (p) { return p.id !== 'gauge'; });
    function el(tag, text, css) { var e = doc.createElement(tag); if (text) e.textContent = text; if (css) e.style.cssText = css; return e; }
    function field(k, zone, name, v, hint) { var i = el('input'); i.type = 'text'; i.setAttribute('inputmode', 'text'); i.setAttribute('autocomplete', 'off'); i.setAttribute('aria-label', name); i.placeholder = hint || ''; i.maxLength = k === 'note' ? 120 : 40; i.value = k === 'note' ? v || '' : v === null || v === undefined ? '' : bare(o, v); F.push({ k: k, zone: zone, name: name, el: i, was: i.value, v: v === undefined ? null : v }); return i; }
    function saidOf(p) { return p.src === 'example' ? 'Example: ' + p.from + '.' : p.src === 'entered' ? 'Entered, not confirmed.' : 'Confirmed.'; }
    body.appendChild(el('p', 'Take the figures from the name plates and certificates. For each part enter the lowest rating of everything that belongs to it. Pressures in ' + unit + '; another unit can be typed with the number, for example 100 bar.', 'margin:0 0 10px;line-height:1.45'));
    var top = el('label', '', 'display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin:0 0 12px;font-weight:600'), S = A.sithp; top.appendChild(el('span', 'Highest shut-in wellhead pressure')); var si = field('sithp', '', 'Highest shut-in wellhead pressure', r.sithp, S.from === 'input' || S.from === 'estimate' ? bare(o, S.v) : ''); si.style.width = '130px'; top.appendChild(si);
    top.appendChild(el('span', S.from === 'estimate' ? 'Empty: ' + P(o, S.v) + ', the estimate of the simulator, 1.2 × the flowing pressure.' : S.from === 'input' ? 'Empty: ' + P(o, S.v) + ' from the inputs of the simulator.' : S.from === 'reading' ? 'The well shows ' + P(o, S.v) + ' now, that counts.' : S.from === 'none' ? 'Needed: without it no worst case is worked out.' : '', 'font-weight:400;flex:1 1 220px')); body.appendChild(top);
    var heads = ['Part', 'Rating', 'Test pressure', 'Relief valve opens at', 'Where the figures come from', 'Confirmed'], T = null; if (!small) { T = el('table'); var h = el('tr'); heads.forEach(function (t, i) { var c = el('th', t); c.style.width = [ '27%', '12%', '12%', '15%', '25%', '9%'][i]; h.appendChild(c); }); T.appendChild(h); body.appendChild(T); }
    list.forEach(function (p) {
      var u = r.z[p.id] || {}, name = el('div', p.name, 'font-weight:600'), what = el('div', p.parts.charAt(0).toUpperCase() + p.parts.slice(1) + '. ' + saidOf(p), 'font-size:12px;line-height:1.35;color:' + SOFT), c = [];
      c.push(field('p', p.id, p.name + ', rating', p.src === 'example' ? p.example : u.p)); c.push(field('test', p.id, p.name + ', test pressure', u.test)); if (p.relief) c.push(field('psv', p.id, p.relief.tag + ' opens at', u.psv, p.relief.sim === null ? 'not known' : bare(o, p.relief.sim) + ' (simulator)')); else if (p.id === 'flare' || p.id === 'lp') c.push(field('max', p.id, p.name + ', back pressure at full relief', u.max, 'back pressure')); else c.push(null);
      c.push(field('note', p.id, p.name + ', where the figures come from', u.note, 'plate, certificate, date')); var ok = el('input'); ok.type = 'checkbox'; ok.style.cssText = 'color-scheme:light;accent-color:#1b5fa6;flex:none'; ok.checked = u.ok === true; ok.setAttribute('aria-label', p.name + ': this is the rating of my equipment'); F.push({ k: 'ok', zone: p.id, el: ok, name: p.name });
      if (T) { var tr = el('tr'), td = el('td'); td.appendChild(name); td.appendChild(what); tr.appendChild(td); c.concat([ok]).forEach(function (e, i) { var d = el('td'); d.style.verticalAlign = 'top'; if (e) { d.appendChild(e); if (i === 2 && !p.relief) d.appendChild(el('div', 'Back pressure at full relief (page Flowline)', 'font-size:11px;line-height:1.3;color:' + SOFT)); } else d.appendChild(el('div', 'none', 'padding:7px 2px;color:' + SOFT)); if (i === 4) d.style.textAlign = 'center'; tr.appendChild(d); }); T.appendChild(tr); return; }
      var box = el('div', '', 'border-top:1px solid ' + RULE + ';padding:10px 0'), grid = el('div', '', 'display:flex;flex-wrap:wrap;gap:8px 10px;margin-top:6px'); box.appendChild(name); box.appendChild(what); c.forEach(function (e, i) { if (!e) return; var l = el('label', '', 'flex:1 1 ' + (i === 3 ? '200px' : '120px') + ';font-size:12px;color:' + SOFT); l.appendChild(el('span', i === 2 && !p.relief ? 'Back pressure at full relief' : heads[i + 1], 'display:block;margin-bottom:3px')); l.appendChild(e); grid.appendChild(l); }); box.appendChild(grid);
      var l2 = el('label', '', 'display:flex;gap:10px;align-items:center;margin-top:8px;min-height:32px'); l2.appendChild(ok); l2.appendChild(el('span', 'This is the rating of my equipment')); box.appendChild(l2); body.appendChild(box);
    });
    err.setAttribute('role', 'alert'); err.style.cssText = 'margin:10px 0 0;min-height:18px;font-weight:600;color:' + RED;
    var row = el('div', '', 'display:flex;flex-wrap:wrap;gap:8px 0;margin-top:8px'); [['Save', 'svk-b is-main', save], ['Cancel', 'svk-b', function () { done(); }], ['Back to the examples', 'svk-b', back]].forEach(function (q) { var b = el('button', q[0]); b.type = 'button'; b.className = q[1]; b.addEventListener('click', q[2]); row.appendChild(b); }); body.appendChild(err); body.appendChild(row);
    body.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); save(); } });
    function stop(f, t) { err.textContent = t; if (f) { f.el.setAttribute('aria-invalid', 'true'); f.el.focus(); } }
    function save() {
      var n = rec.get(), i, f, q, z; if (unitOf(o) !== unit) { stop(null, 'The page changed to ' + unitOf(o) + ' while this box was open. The figures here are in ' + unit + ': cancel and open the box again.'); return; } F.forEach(function (x) { x.el.removeAttribute('aria-invalid'); }); list.forEach(function (p) { n.z[p.id] = { p: null, test: null, psv: null, max: null, note: '', ok: false }; });
      for (i = 0; i < F.length; i++) { f = F[i]; z = n.z[f.zone]; if (f.k === 'ok') { z.ok = f.el.checked; if (z.ok && z.p === null) { stop(F.filter(function (x) { return x.k === 'p' && x.zone === f.zone; })[0], f.name + ': enter the rating before you confirm it.'); return; } continue; } if (f.k === 'note') { z.note = DOOR.kit.words(f.el.value, 120).trim(); continue; }
        q = f.el.value === f.was ? { v: isNum(f.v) ? f.v : null } : readEntry(o, f.el.value, f.name); if (q.error) { stop(f, q.error); return; } if (f.k === 'sithp') n.sithp = q.v; else z[f.k] = q.v; }
      // a figure nobody touched and nobody confirmed stays an example
      list.forEach(function (p) { var w = n.z[p.id], g = F.filter(function (x) { return x.k === 'p' && x.zone === p.id; })[0]; if (!w.ok && p.src === 'example' && g.el.value === g.was) w.p = null; }); keep(rec.set(n));
    }
    function back() { keep(rec.clear()); }
    function keep(s) { if (!s.ok) { stop(null, s.error); return; } done(); cx.fresh(); cx.api.tell('Saved'); }
  } });
}
function how(cx) {
  var A = cx.A; if (!A) return; cx.F.box({ title: 'How it is worked out', wide: true, make: function (body) {
    var doc = body.ownerDocument, t = doc.createElement('table'); function p(s) { var e = doc.createElement('p'); e.textContent = s; e.style.cssText = 'margin:0 0 9px;line-height:1.5'; body.appendChild(e); } function row(l, tag) { var r = doc.createElement('tr'); l.forEach(function (s) { var c = doc.createElement(tag); c.textContent = s; r.appendChild(c); }); t.appendChild(r); }
    p('One thing goes wrong at a time: an outlet is shut or a line is blocked while the choke is open. Nothing flows then, so the full shut-in pressure of the well comes through the choke. Alarms and trips can fail and are not counted on. A relief valve counts where nothing can shut between it and the part.'); row(['Part', 'Worst case', 'What is assumed'], 'th');
    A.list.forEach(function (q) { row([q.name, q.rating === null ? 'none' : q.worst === null ? 'not known' : bare(cx.o, q.worst) + ' of ' + P(cx.o, q.rating), REASON[q.id](q, A) + (q.relief && q.relief.from === 'yours' && q.relief.sim !== null && Math.abs(q.relief.sim - q.relief.set) > 0.05 ? ' The simulator opens it at ' + P(cx.o, q.relief.sim) + '.' : '')], 'td'); }); body.appendChild(t); var g = doc.createElement('div'); g.style.height = '10px'; body.appendChild(g);
    p('Not looked at: the size of a relief valve, the rise above its setting while it blows and the back pressure behind it; fire; liquid that is shut in and warms up; pressure surges; temperature (hot steel holds less, very cold steel can crack); gas that goes with the liquid into T-301; wear, sour service, elevation, hoses and small fittings, and the export line after P-201.'); p('Well shut in: behind SDV-101 nothing comes in, so the present readings are taken. A part that is shut at both ends and warms up can go higher.'); p('Test pressure: amber means below the rating, no more. How high a test has to be, with what and how long, is for your site to say.'); p('A screening aid. It does not replace the pressure study, the test certificates and the procedure of your site.');
  } });
}
// what a real spread does about a part between the choke and the vessel: said in words, the choice is that of the site
var ANSWER = 'Sites answer this with a line built for the shut-in pressure, a pressure switch on it that shuts the well in, or a relief valve: see your pressure study.';
var REASON = {
  tree: function (p, A) { var f = A.sithp.from; return 'The well shut in. ' + (f === 'estimate' ? 'Its pressure is an estimate of the simulator, 1.2 times the flowing pressure. Enter the measured one.' : f === 'input' ? 'Its pressure comes from the inputs of the simulator.' : f === 'yours' ? 'Its pressure is your entry.' : f === 'reading' ? 'The well shows more now than was entered, so the reading counts.' : 'Its pressure is not known: enter it.'); },
  mid: function (p) { return (/^Line/.test(p.why) ? 'The line behind CK-101 is blocked.' : 'CK-102 plugs.') + ' PAH-102 only warns, and there is no relief valve between the chokes. ' + ANSWER; }, line: function (p) { return 'The way to V-101 is blocked, by hydrates or a shut valve' + (/^H-101/.test(p.why) ? ' at H-101' : '') + '. PSHH-101 and PSV-101 stand behind the block and do not see it. ' + ANSWER; }, bypass: function () { return 'The outlet is shut or the line is blocked. PSHH-104 is a trip and is not counted on.'; },
  sep: function (p) { return 'All outlets shut. ' + (p.relief.set === null ? 'The setting of PSV-101 is not known, so it is not counted on.' : 'PSV-101 opens. That it passes all that comes is assumed: check its size.'); }, flare: function (p) { return p.max === null ? 'The end is open, only the flow builds up pressure. Work it out on the page Flowline and enter it.' : 'Your figure for the back pressure at full relief.'; }, lp: function (p) { return REASON.flare(p); }, export: function () { return 'The export line is shut in and PCV-101 is open.'; },
  t201: function (p, A) { return !A.feed ? 'Nothing feeds the tank in this spread: the present pressure.' : (A.feed === 'sep' ? 'LCV-101 or LCV-102 stays open and gas of V-101 comes through. ' : 'The whole well stream comes in. ') + (p.relief.set === null ? 'The setting of ' + p.relief.tag + ' is not known.' : /too small/.test(p.why) ? p.relief.tag + ' does not pass all of it in the simulator, so it is not counted on.' : p.relief.tag + ' opens. That it passes all that comes is assumed: check its size.'); }, t202: function (p, A) { return REASON.t201(p, A); }, gauge: function () { return 'Open to the air through its vent.'; }
};

// ═══ 9 The view ═════════════════════════════════════════════════════════
var GROUPS = [{ key: 'show', label: 'Colours', values: [['rating', 'Rating', 'What every part is built for'], ['share', 'Share in use', 'Pressure as a share of the rating'], ['test', 'Test pressure', 'To what pressure every part was tested']], def: 'rating' },
  { key: 'signs', label: 'Signs', multi: true, values: [['ends', 'Weak points', 'Where one rating ends and a lower one begins'], ['alarms', 'Alarms', 'Pressure alarms and trips with their settings'], ['relief', 'Relief valves', 'Relief valves with the pressure they open at']], def: ['ends', 'alarms', 'relief'] },
  { key: 'at', label: 'Pressure', values: [['now', 'Now', 'The present readings'], ['shut', 'Well shut in', 'The well is shut in at SDV-101'], ['worst', 'Worst case', 'One outlet blocked while the choke is open']], def: 'worst' }];
function mountRatings(el, o) {
  var K = DOOR.kit, rec = K.record('ratings', clean);
  return K.mount(el, o, { id: 'ratings', name: 'Pressure ratings', groups: GROUPS, options: { acts: false }, foot: { title: 'Ratings, pressures and protection', cols: [{ name: 'How much of each rating is in use, and what protects it', w: 1, min: 200, draw: panel }] },
    say: function (view, cx) { var A = cx.A; if (!A) return ''; var n = A.list.filter(function (p) { return redOf(p); }).length, x = A.list.some(function (p) { return p.src && p.src !== 'yours'; }); return [n ? n + (n === 1 ? ' part' : ' parts') + ' in red' : '', x ? 'example ratings' : '', view.src === 'live' ? 'Modbus data' : view.page.clock].filter(String).join(' · '); },
    press: function (id, via, cx) { if (id === 'edit') edit(cx, rec); else if (id === 'how') how(cx); },
    look: function (cx) {
      cx.A = null; cx.zone = ''; cx.rec = rec; cx.fresh = function () { work(cx.view()); if (cx.api) { cx.api.repaint(); cx.api.relabel(); } cx.F.refresh(); }; cx.onWell(rec, function () { cx.F.shut(); cx.zone = ''; cx.fresh(); });
      function work(view) { if (!view) return; cx.A = study(view, o.getLive && o.getLive() ? null : o.getState(), rec.get()); if (cx.zone && !cx.A.of[cx.zone]) cx.zone = ''; }
      function light(id) { cx.zone = cx.zone === id ? '' : id; cx.api.repaint(); cx.F.refresh(); var p = cx.A && cx.A.of[cx.zone]; if (p) cx.api.tell(p.name + ': ' + p.parts); }
      return { start: { az: -17, el: 20 }, views: { start: { of: ['choke', 'heater', 'separator', 'surge', 'surge2'], az: -36, el: 24 } }, legend: false, cube: false, arrows: false,
        section: function (id) { return id === 'heater' ? 'glass' : false; },
        add: function (m, view) { split(m, view); }, drop: function (q) { return q.role === 'pipe' && q.zone === undefined && q.name !== 'tee' && !!(CUT[q.line] || TWO[q.line]) || q.role === 'guy' || q.role === 'anchor'; },
        seen: function (view) { work(view); },
        paint: function (q, view, base) {
          var A = cx.A, it = q.eq ? view.items[q.eq] : null, z, k, p, c, bad, r; if (!A) return null; if (it && it.draw !== 'in' && !(q.valve && DOOR.def('cad').lib.lay(view).at[q.valve])) return base.lw > 1 ? { lc: '#8b959d', lw: 0.6 } : null; if (q.role === 'grid' || q.role === 'flame') return null; z = q.zoned === undefined ? (q.zoned = zoneOf(q, view)) : q.zoned; if (z === 'both') { p = A.of.t201; c = A.of.t202; k = p && c ? (p.rating <= c.rating ? 't201' : 't202') : p ? 't201' : 't202'; } else k = z === 'air' ? 'air' : z ? real(z, A) : '';
          r = { lc: BARE[q.role] ? base.lc : INK }; if (base.lw > 1 && !(it && cx.api.set.select === q.eq) && !cx.api.set.hover) r.lw = 0.75; if (base.lw > 1 && it && cx.api.set.select === q.eq) r.lc = base.lc;
          if (k === 'air') { r.c = OPEN; if (q.role === 'shell' || q.role === 'head') r.c = '#eef0f1'; return r; } p = A.of[k]; if (!p) { r.c = q.role === 'front' || q.role === 'bath' || q.role === 'bathTop' ? base.c : PLAIN; return r; }
          c = toneOf(p, cx.val.show, cx.val.at)[0]; if (cx.zone && cx.zone !== k) c = pale(c); r.c = c; bad = cx.val.show !== 'test' && over(valueOf(p, cx.val.at), p.rating); if (bad && !(it && cx.api.set.select === q.eq)) { r.lc = RED; r.lw = q.small ? 0.8 : 1.3; } return r;
        },
        flags: function (list, view) { return cx.A && cx.val.signs.ends ? ends(view, cx.A).map(function (e) { if (e.id === 'gas') e.at = inSight(view, e.at, cx.api.sees); return endFlag(cx, e); }) : []; },
        marks: function (view, how) { return marksOf(view, how, cx); },
        // a flag, a sign or a name lights up its part in the picture and in the panel; an item itself opens its card as ever
        press: function (w) { var A = cx.A, e, k; if (!A || !(w.flag || w.mark)) return false; if (w.flag) { e = ends(cx.view(), A).filter(function (q) { return 'end:' + q.id === w.flag; })[0]; k = e ? e.b.id : ''; } else { k = String(w.mark).split(':'); k = k[0] === 'guard' ? { ps102: 'mid', ps103: 'tree', ps104: 'bypass' }[k[1]] || k[1] : (PLATES.filter(function (q) { return q[0] === k[1]; })[0] || [])[1] || (A.of.flare ? 'flare' : 'lp'); if (k === 'mid' || k === 'line') k = real(k, A); } if (A.of[k]) light(k); return true; } };
    } });
}
DOOR.register({ id: 'ratings', kind: '3d', label: 'Pressure ratings', ready: true, needs: ['webgl2'],
  desc: 'What every part is built for, how much of it is in use, and what protects the weak side',
  icon: '<path d="M3 16h18" stroke="#123a63" stroke-width="5"/><path d="M21 16h20" stroke="#2f78b7" stroke-width="5"/><path d="M41 16h16" stroke="#8dbfe3" stroke-width="5"/><path d="M57 16h12" stroke="#cfe3f1" stroke-width="5"/><path d="M21 10v12M41 10v12M57 10v12" stroke="#14191d"/><path d="M6 28h60v4H6zM6 36h60v4H6z" fill="#e0e4e7"/><path d="M6 28h20v4H6z" fill="#123a63"/><path d="M6 36h9v4H6z" fill="#2f78b7"/><path d="M36 26v8M61 34v8" stroke="#c0222b" stroke-width="2.4"/>',
  mount: mountRatings, lib: { study: study, clean: clean, share: share, ends: ends, zoneOf: zoneOf, real: real, cutPipe: cutPipe, findings: findings, readEntry: readEntry } });
})();

// === SELF-TEST ===
(function () {
  var V = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView, d = V.def ? V.def('ratings') : V._q.filter(function (q) { return q.id === 'ratings'; })[0], bad = [], c;
  if (!d || d.kind !== '3d' || !d.desc || !d.icon) bad.push('not registered');
  else { c = d.lib.clean({ sithp: -5, z: { sep: { p: 1440, test: 1e9, ok: true, note: 'a\u0000b' }, gauge: { p: 5 }, tree: 'x' } }); if (c.sithp !== null || c.z.sep.p !== 1440 || c.z.sep.test !== null || c.z.sep.note !== 'a b' || c.z.gauge || c.z.tree) bad.push('clean'); if (d.lib.cutPipe([[0, 0, 0], [2, 0, 0], [2, 3, 0]], [2, 1, 0])[0].length !== 3) bad.push('cut'); }
  if (bad.length) console.error('[49-calc-simview-ratings] self-test FAILED: ' + bad.join('; ')); else console.log('[49-calc-simview-ratings] self-test passed');
})();
