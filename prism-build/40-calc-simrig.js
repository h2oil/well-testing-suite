/* ═══════════════════════════════════════
 * 40-calc-simrig.js — the rig view of the well test simulator: window.WTS_simRig (data module, no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * One answer, worked out from the engine's state, for every picture of the spread (CAD model, live P&ID): which item is in, which
 * valve stands where, which line flows and to whom, what every reading, level, switch and controller says, what is in alarm.
 * No picture works any of this out by itself, so two pictures can never disagree.
 *
 *   view(state, {live}?)      the rig view (below), a new object. With `live` (Modbus data) the state is not read at all.
 *                             view(null) = the default spread without any number ("no data yet")
 *   diff(before, now)         the ids that changed: {any, key, sizes, items, valves, lines, levels, reads, trips, loops, runs, …}
 *   rows(view, id)            the longer list of an item (or 'seg:<line>'): for an opened flag, a properties table, screen readers
 *   actions(view, id)         what can be worked at an item: [{valve, label, act}]; the label says what the button does ("Shut XV-201A", "Trip ESD", after a trip "Reset ESD")
 *   text helpers              readText, tripText, limitText, valveText, statusText, rowText, say: words and numbers, numbers only through the
 *                             fmt(value, category, digits) of the page
 *   TABLE, COLOURS, SHOWN, sampleState()
 *
 * view = { src: 'sim' | 'live' | 'none', key, sizes, dest, items, lines, runs, valves, levels, reads, trips, loops, interlocks,
 *          flames, tags, alarms, ranges, page }
 *   items[id]   {tag, name, draw: 'in'|'out'|'absent', to, status, words[], alarms[], hyd, linked}
 *   lines[id]   {from, to, st: 'flow'|'still'|'unknown', service, status, hyd, run, vel, pct, P, T, nps, wide, via, blind}   from / to = TABLE.nodes ids; blind = nothing feeds this pipe in this spread;
 *               nps = the pipe size in inches as the state gives it, null = not known, never print one then; wide = inches for the drawn width alone, never printed
 *   runs[id]    the six calculated runs and the tank gas line: {no, lines[], nps, sch, vel, limit, pct, dP, status, hyd}
 *   valves[id]  {tag, item, x: 0…1|null, st, why, status, sim, act}
 *               st: open shut opening closing held tripped failed blocked lowdp lifting seated running standby bypassed unknown
 *   levels[id]  {liquid, water, vol, cap, marks: [{tag, at, does}], weir, filling, emptying, side, word, status}   fractions 0…1
 *   reads[id]   {v, cat, note, q}      note says when a number is not simply "now" (the four meters are averages); q: '' | good | stale | bad | init | none | nodata ; v null = "—"
 *   trips[tag]  {v, limit, cat, vcat, from, on, latched, cause, does, acts[]}   levels in percent; cat = quantity of the limit, vcat = of the reading (tripText)
 *   loops[tag]  {v, cat, sp, opens, shuts, from, valve}
 *   flames      {hp, lp: 0…1 (size), hpTip, lpTip: 'flame'|'pilot'|'none', pilot}
 *
 * Rules: contract of the new pictures, chapters 2 and 5. A missing number stays null and is never filled in; what is out of the
 * spread has no number at all; "flows" comes from the engine, never from an open valve or a meter,
 * and it stands still behind a shut valve and where the pipe before or after it stands still (the engine keeps the flows of the last step while paused); an alarm comes only from the
 * engine's alarm list; a limit the engine does not publish is null until its alarm brings it. Field units, never written to.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var VERSION = '1.0.0';
var NONE = Object.freeze({}), NOLIST = Object.freeze([]);
function isNum(v) { return typeof v === 'number' && isFinite(v); }
function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
function obj(v) { return v && typeof v === 'object' ? v : NONE; }
function arr(v) { return Array.isArray(v) || (v && typeof v === 'object' && typeof v.length === 'number') ? v : NOLIST; }
function pct(v) { return isNum(v) ? v * 100 : null; }
function sub(a, b) { return isNum(a) && isNum(b) ? a - b : null; }
function add2(a, b) { return isNum(a) && isNum(b) ? a + b : null; }
function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function freeze(o) { Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object' && !Object.isFrozen(o[k])) freeze(o[k]); }); return Object.freeze(o); }

// ═══ 1 The fixed arrangement ════════════════════════════════════════════
// Items. kind: always | core (stays visible when out) | optional (no trace when out). main = what stands in sight at the item,
// rows = the longer list. A reference: a reading id, 'v:' valve, 't:' switch with its limit, 'c:' controller, 'r:' calculated run, 'w:' words.
var ITEMS = {
  wellhead: { tag: 'WH-101', name: 'Wellhead', kind: 'always', main: ['wh.p', 'wh.t'],
    rows: ['w:', 'wh.p', 'wh.t', 'wh.th', 'wh.ann', 'wh.bhp', 'wh.bht', 'wh.cushion', 'r:wh_esd', 'tot.gas', 'tot.oil', 'tot.water'] },
  esd: { tag: 'SDV-101', name: 'ESD Valve (SSV)', kind: 'always', main: ['v:sdv101', 'esd.p'], rows: ['v:sdv101', 'esd.p', 'esd.t', 'esd.th', 'r:esd_choke'] },
  desander: { tag: 'DS-101', name: 'Desander (cyclonic)', kind: 'optional', main: ['ds.pin', 'ds.pout', 'ds.dp', 'lvl.ds101'],
    rows: ['w:', 'ds.pin', 'ds.pout', 'ds.dp', 'ds.t', 'lvl.ds101', 'ds.left', 'v:hv104', 'v:xv103', 't:LAH-103', 't:LAHH-103', 't:PDAH-103', 't:PDAL-103', 't:PSHH-103'] },
  choke: { tag: 'CK-101', name: 'Choke Manifold', kind: 'always', main: ['ck.bean', 'ck.pin', 'ck.pout'],
    rows: ['w:', 'ck.bean', 'ck.other', 'ck.pin', 'ck.pout', 'ck.dp', 'ck.t', 'ck.jt', 'ck.th', 'ck.max', 'r:choke_heater'] },
  heaterChoke: { tag: 'CK-102', name: 'Heater inlet choke', kind: 'optional', main: ['ck2.bean', 'ck2.pin', 'ck2.pout'],
    rows: ['w:', 'ck2.bean', 'ck2.pin', 'ck2.pout', 'ck2.dp', 'ck2.t', 'ck2.jt', 'ck2.th', 'ck2.max', 't:PAH-102'] },
  heater: { tag: 'H-101', name: 'Line Heater', kind: 'core', main: ['htr.tin', 'htr.t'],
    rows: ['w:', 'htr.tin', 'htr.t', 'htr.sp', 'htr.p', 'htr.duty', 'htr.fire', 'htr.th', 'r:heater_sep'] },
  separator: { tag: 'V-101', name: 'Test Separator', kind: 'core', main: ['sep.p', 'lvl.v101'],
    rows: ['w:', 'sep.p', 'sep.sp', 'sep.t', 'lvl.v101', 'lvl.iface', 'lvl.bucket', 'sep.tres', 'FE-101', 'FT-102', 'FT-101', 'gor', 'gor1', 'gor2', 'bsw', 'byp.p', 'byp.p0', 'gl.p',
      'v:pcv101', 'v:lcv101', 'lcv101.q', 'v:lcv102', 'lcv102.q', 'v:psv101', 't:PAL-101', 't:PAH-101', 't:PSHH-101', 't:LAH-102', 't:LSHH-102', 't:LALL-102', 't:LAHH-101', 't:PSV-101',
      't:PSHH-104', 'r:sep_flare'] },
  flare: { tag: 'FS-401', name: 'Flare Stack', kind: 'core', main: ['flr.hp', 'flr.p'], rows: ['w:', 'flr.hp', 'flr.lp', 'flr.p', 'flr.t', 'tot.flare'] },
  surge: { tag: 'T-201', name: 'Surge Tank', kind: 'core', main: ['t201.p', 'lvl.t201a', 'lvl.t201b'],
    rows: ['w:', 't201.p', 't201.sp', 't201.t', 'lvl.t201a', 't201a.vol', 'lvl.t201b', 't201b.vol', 'v:xv201a', 'v:xv201b', 'v:sv201a', 'v:sv201b', 'v:lcv201', 't201.xfer', 't201.dp',
      'v:pcv201', 'v:pcv202', 'v:psv201', 't:PAH-201', 't:PSHH-201', 't:LAH-201', 't:LSHH-201', 't:LSLL-201', 't:PSV-201', 'r:surge_gauge'] },
  surge2: { tag: 'T-202', name: 'Surge Tank 2', kind: 'optional', main: ['t202.p', 'lvl.t202a', 'lvl.t202b'],
    rows: ['w:', 't202.p', 't202.sp', 't202.t', 'lvl.t202a', 't202a.vol', 'lvl.t202b', 't202b.vol', 'v:xv202a', 'v:xv202b', 'v:sv202a', 'v:sv202b', 'v:lcv202', 't202.xfer', 't202.dp',
      'v:pcv203', 'v:pcv204', 'v:psv202', 't:PAH-202', 't:PSHH-202', 't:LAH-202', 't:LSHH-202', 't:LSLL-202', 't:PSV-202', 'r:surge_gauge'] },
  gauge: { tag: 'T-301', name: 'Gauge Tank', kind: 'core', main: ['lvl.t301a', 't301a.vol', 'lvl.t301b', 't301b.vol'],
    rows: ['w:', 'lvl.t301a', 't301a.vol', 'lvl.t301b', 't301b.vol', 't301.t', 'v:xv301a', 'v:xv301b', 'v:drain_a', 'v:drain_b', 't:LAH-301', 't:LSHH-301'] },
  pump: { tag: 'P-201', name: 'Transfer Pump', kind: 'core', main: ['v:p201', 'p201.q'], rows: ['w:', 'p201.q'] },
  lp: { tag: 'FT-201', name: 'LP flare line', kind: 'line', main: ['FT-201'], rows: ['w:', 'FT-201', 'lp.now', 'lp.p', 'lp.dp', 't:FT-201', 'r:lp_flare'] }
};
var ITEM_IDS = Object.keys(ITEMS);
var THROUGH = { esd: 1, desander: 1, choke: 1, heater: 1, pump: 1 };              // items a stream only passes: what goes in comes out
var STOPS = { shut: 1, tripped: 1, failed: 1, blocked: 1, seated: 1, standby: 1, bypassed: 1 };   // states of a valve or pump nothing passes
var OPTIONAL = { desander: 1, surge2: 1, heaterChoke: 1 };
var KEY9 = ['heater', 'separator', 'surge', 'gauge', 'pump', 'flare', 'desander', 'surge2', 'heaterChoke'];
var POS2 = { inlet: 'Heater inlet choke', midcoil: 'Heater choke, between the coil passes' };

// Where a line starts or ends: an item (or a side of it), a joint in the pipework, or an end of the spread. text = what is printed there.
var NODES = {
  wellhead: { item: 'wellhead' }, esd: { item: 'esd' }, desander: { item: 'desander' }, choke: { item: 'choke' }, heater: { item: 'heater' }, separator: { item: 'separator' },
  flare: { item: 'flare', text: 'burner / flare line' }, flare_lp: { item: 'flare', text: 'LP tip of FS-401' }, surge: { item: 'surge' }, surge2: { item: 'surge2' }, gauge: { item: 'gauge' }, pump: { item: 'pump' },
  t201a: { item: 'surge', text: 'T-201A' }, t201b: { item: 'surge', text: 'T-201B' }, t202a: { item: 'surge2', text: 'T-202A' }, t202b: { item: 'surge2', text: 'T-202B' },
  t301a: { item: 'gauge', text: 'T-301A' }, t301b: { item: 'gauge', text: 'T-301B' },
  j_ds: { joint: 1 }, j_ck: { joint: 1 }, j_htr_in: { joint: 1 }, j_htr_out: { joint: 1 }, j_header: { joint: 1, text: 'dump header' }, j_t201_in: { joint: 1 }, j_t202_in: { joint: 1 },
  j_t201_out: { joint: 1 }, j_t202_out: { joint: 1 }, j_t301_in: { joint: 1 }, j_lp: { joint: 1, text: 'LP flare line' },
  skip: { end: 1, text: 'sand skip' }, export: { end: 1, text: 'export / burner line' }, line: { end: 1, text: 'production line' }, vent: { end: 1, text: 'vent' }, air: { end: 1, text: 'air' }
};
Object.keys(NODES).forEach(function (k) { var n = NODES[k]; if (n.item && !n.text) n.text = ITEMS[n.item].tag; });

// Lines: name, the item whose list they belong to, the fluid service, the calculated run they are part of (null = none).
var LINES = {
  wh_esd: ['Wellhead to SDV-101', 'esd', 'well', 'wh_esd'], esd_choke: ['SDV-101 to CK-101', 'choke', 'well', 'esd_choke'],
  ds_in: ['Inlet of DS-101', 'desander', 'well', 'esd_choke'], ds_out: ['Outlet of DS-101', 'desander', 'well', 'esd_choke'],
  ds_run: ['Straight run to CK-101', 'choke', 'well', 'esd_choke'], ds_dump: ['Sand dump', 'desander', 'sand', null],
  ck_adj: ['Adjustable leg', 'choke', 'well', null], ck_pos: ['Positive leg', 'choke', 'well', null],
  choke_heater: ['CK-101 to the heater', 'choke', 'well', 'choke_heater'], heater_in: ['Inlet of H-101', 'heater', 'well', 'choke_heater'],
  heater_bypass: ['Heater bypass', 'heater', 'well', 'choke_heater'], heater_out: ['Outlet of H-101', 'heater', 'well', 'heater_sep'],
  heater_sep: ['Heater to V-101', 'separator', 'well', 'heater_sep'], sep_flare: ['Separator gas line', 'separator', 'gas', 'sep_flare'],
  sep_bypass: ['Bypass of V-101', 'separator', 'well', 'sep_flare'], psv_sep: ['Relief of V-101', 'separator', 'gas', null],
  sep_water: ['Water dump', 'separator', 'water', null], sep_oil: ['Oil dump', 'separator', 'oil', null],
  hdr_t201: ['Dump header to T-201', 'surge', 'liquids', null], hdr_t202: ['Dump header to T-202', 'surge2', 'liquids', null], hdr_next: ['Dump header', 'separator', 'liquids', null],
  in_201a: ['Inlet of T-201A', 'surge', 'liquids', null], in_201b: ['Inlet of T-201B', 'surge', 'liquids', null],
  in_202a: ['Inlet of T-202A', 'surge2', 'liquids', null], in_202b: ['Inlet of T-202B', 'surge2', 'liquids', null],
  out_201a: ['Outlet of T-201A', 'surge', 'liquids', null], out_201b: ['Outlet of T-201B', 'surge', 'liquids', null],
  out_202a: ['Outlet of T-202A', 'surge2', 'liquids', null], out_202b: ['Outlet of T-202B', 'surge2', 'liquids', null],
  blanket: ['Blanket gas to T-201', 'surge', 'blanket', null], blanket2: ['Blanket gas to T-202', 'surge2', 'blanket', null],
  surge_vent: ['Tank gas of T-201', 'surge', 'lpgas', null], surge2_vent: ['Tank gas of T-202', 'surge2', 'lpgas', null],
  psv_surge: ['Relief of T-201', 'surge', 'lpgas', null], psv_surge2: ['Relief of T-202', 'surge2', 'lpgas', null],
  surge_gauge: ['Transfer line of T-201', 'surge', 'liquids', 'surge_gauge'], surge2_gauge: ['Transfer line of T-202', 'surge2', 'liquids', 'surge_gauge'],
  lp_flare: ['LP flare line', 'lp', 'lpgas', 'lp_flare'],
  in_301a: ['Inlet of T-301A', 'gauge', 'liquids', null], in_301b: ['Inlet of T-301B', 'gauge', 'liquids', null],
  drain_301a: ['Drain of T-301A', 'gauge', 'drain', null], drain_301b: ['Drain of T-301B', 'gauge', 'drain', null],
  gauge_vent: ['Vent of T-301', 'gauge', 'lpgas', null], pump_export: ['Export line', 'pump', 'drain', null]
};
Object.keys(LINES).forEach(function (k) { var a = LINES[k]; LINES[k] = { name: a[0], item: a[1], service: a[2], run: a[3] }; });
var RUN_IDS = ['wh_esd', 'esd_choke', 'choke_heater', 'heater_sep', 'sep_flare', 'surge_gauge'];
var RUN_NO = { wh_esd: 1, esd_choke: 2, choke_heater: 3, heater_sep: 4, sep_flare: 5, surge_gauge: 6, lp_flare: 7 };
// lines whose service is the well stream carry the cushion liquid while a cushion is unloaded
var WELL_LINES = { wh_esd: 1, esd_choke: 1, ds_in: 1, ds_out: 1, ds_run: 1, ck_adj: 1, ck_pos: 1, choke_heater: 1, heater_in: 1, heater_bypass: 1, heater_out: 1, heater_sep: 1, sep_bypass: 1 };

// Valves: tag (null = the app has none, never make one up), plain name, kind, item, line. sim false: the engine has no state for it,
// it is drawn in its normal position, grey, "not simulated", and cannot be worked. act = the message of a tap.
function V(tag, name, kind, item, line, act) { return { tag: tag, name: name, kind: kind, item: item, line: line, act: act || null, sim: true, fails: null }; }
function hand(name, item, line, normal, tag) { return { tag: tag || null, name: name, kind: tag ? 'line' : normal === 'check' ? 'check' : 'gate', item: item, line: line, act: null, sim: false, fails: null, normal: normal === 'check' ? 'open' : normal }; }
var VALVES = {
  sdv101: V('SDV-101', 'ESD valve', 'esd', 'esd', 'wh_esd', { type: 'esd-trip' }),
  ck_adj: V('CK-101', 'adjustable choke', 'choke', 'choke', 'ck_adj', { type: 'ckleg', eq: 'choke', leg: 'adj' }), ck_pos: V('CK-101', 'positive choke', 'choke', 'choke', 'ck_pos', { type: 'ckleg', eq: 'choke', leg: 'fixed' }),
  ck_g1: V(null, 'gate valve before the adjustable choke', 'gate', 'choke', 'ck_adj', { type: 'ckleg', eq: 'choke', leg: 'adj' }), ck_g2: V(null, 'gate valve after the adjustable choke', 'gate', 'choke', 'ck_adj', { type: 'ckleg', eq: 'choke', leg: 'adj' }),
  ck_g3: V(null, 'gate valve before the positive choke', 'gate', 'choke', 'ck_pos', { type: 'ckleg', eq: 'choke', leg: 'fixed' }), ck_g4: V(null, 'gate valve after the positive choke', 'gate', 'choke', 'ck_pos', { type: 'ckleg', eq: 'choke', leg: 'fixed' }),
  ck102: V('CK-102', 'heater choke', 'choke', 'heaterChoke', 'heater_in'),
  ds_g1: V(null, 'inlet valve of DS-101', 'gate', 'desander', 'ds_in'), ds_g2: V(null, 'outlet valve of DS-101', 'gate', 'desander', 'ds_out'),
  hv104: V('HV-104', 'bypass valve of DS-101', 'gate', 'desander', 'ds_run', { type: 'bypass', eq: 'desander' }), xv103: V('XV-103', 'sand dump valve', 'onoff', 'desander', 'ds_dump', { type: 'dump', eq: 'desander' }),
  htr_in: V(null, 'inlet valve of H-101', 'gate', 'heater', 'heater_in'), htr_out: V(null, 'outlet valve of H-101', 'gate', 'heater', 'heater_out'), htr_byp: V(null, 'heater bypass valve', 'gate', 'heater', 'heater_bypass'),
  pcv101: V('PCV-101', 'separator pressure control valve', 'control', 'separator', 'sep_flare'), lcv101: V('LCV-101', 'water level valve', 'control', 'separator', 'sep_water'), lcv102: V('LCV-102', 'oil level valve', 'control', 'separator', 'sep_oil'),
  psv101: V('PSV-101', 'relief valve of V-101', 'relief', 'separator', 'psv_sep'),
  lmv: hand('lower master valve', 'wellhead', null, 'open'), umv: hand('upper master valve', 'wellhead', null, 'open'), wing: hand('wing valve', 'wellhead', 'wh_esd', 'open'),
  killwing: hand('kill wing valve', 'wellhead', null, 'shut'), swab: hand('swab valve', 'wellhead', null, 'shut'),
  nrv501: hand('non-return valve at the production line', 'separator', 'sep_bypass', 'check', 'NRV-501'), xv501: hand('isolation valve at the production line', 'separator', 'sep_bypass', 'open', 'XV-501'),
  p201: V('P-201', 'transfer pump', 'pump', 'pump', 'pump_export'), pump_chk: hand('check valve after P-201', 'pump', 'pump_export', 'check'),
  drain_a: V(null, 'drain valve of T-301A', 'gate', 'gauge', 'drain_301a'), drain_b: V(null, 'drain valve of T-301B', 'gate', 'gauge', 'drain_301b')
};
(function () {
  function tank(n, item, lcv, bpv, blk, psv, vent, blanket, relief, xfer) {
    ['a', 'b'].forEach(function (q, i) { var Q = q.toUpperCase();
      VALVES['xv' + n + q] = V('XV-' + n + Q, 'inlet of T-' + n + ' side ' + Q, 'onoff', item, 'in_' + n + q, { type: 'valve', eq: item, idx: i });
      if (n !== '301') VALVES['sv' + n + q] = V('SV-' + n + Q, 'outlet of T-' + n + ' side ' + Q, 'onoff', item, 'out_' + n + q, { type: 'suction', eq: item, idx: i }); });
    if (!lcv) return;
    VALVES[lcv[0]] = V(lcv[1], 'transfer valve of T-' + n, 'control', item, xfer);
    VALVES[bpv[0]] = V(bpv[1], 'pressure control valve of T-' + n, 'control', item, vent); VALVES[blk[0]] = V(blk[1], 'blanket gas valve of T-' + n, 'control', item, blanket);
    VALVES[psv[0]] = V(psv[1], 'relief valve of T-' + n, 'relief', item, relief);
  }
  tank('201', 'surge', ['lcv201', 'LCV-201'], ['pcv201', 'PCV-201'], ['pcv202', 'PCV-202'], ['psv201', 'PSV-201'], 'surge_vent', 'blanket', 'psv_surge', 'surge_gauge');
  tank('202', 'surge2', ['lcv202', 'LCV-202'], ['pcv203', 'PCV-203'], ['pcv204', 'PCV-204'], ['psv202', 'PSV-202'], 'surge2_vent', 'blanket2', 'psv_surge2', 'surge2_gauge');
  tank('301', 'gauge');
  VALVES.sdv101.fails = 'closed';
})();

// Levels: the vessel or side, its gauge, the readings of it (id of the total level, id of the water).
var LEVELS = {
  v101: { item: 'separator', name: 'V-101, inlet side', gauges: ['LG-101A', 'LG-101B'], read: 'lvl.v101', water: 'lvl.iface' }, bucket: { item: 'separator', name: 'V-101, oil bucket', gauges: ['LG-101C'], read: 'lvl.bucket' },
  t201a: { item: 'surge', name: 'T-201A', gauges: ['LG-201'], read: 'lvl.t201a' }, t201b: { item: 'surge', name: 'T-201B', gauges: ['LG-201'], read: 'lvl.t201b' },
  t202a: { item: 'surge2', name: 'T-202A', gauges: ['LG-202'], read: 'lvl.t202a' }, t202b: { item: 'surge2', name: 'T-202B', gauges: ['LG-202'], read: 'lvl.t202b' },
  t301a: { item: 'gauge', name: 'T-301A', gauges: [], read: 'lvl.t301a' }, t301b: { item: 'gauge', name: 'T-301B', gauges: [], read: 'lvl.t301b' },
  ds101: { item: 'desander', name: 'Sand accumulator of DS-101', gauges: [], read: 'lvl.ds101' }
};
// Readings: label, item, category of the page's fmt ('bean' and 'time' are written here, see readText), short word for a flag.
var AVG = 'average, 10 min';
var READS = {
  'wh.p': ['Pressure', 'wellhead', 'pressureG'], 'wh.t': ['Temperature', 'wellhead', 'temperature'], 'wh.th': ['Hydrates form below', 'wellhead', 'temperature'], 'wh.cushion': ['Cushion still in the well', 'wellhead', 'volume', 'cushion left'],
  'wh.ann': ['Annulus pressure', 'wellhead', 'pressureG', 'annulus'], 'wh.bhp': ['Bottom-hole pressure', 'wellhead', 'pressureG', 'bottom hole'], 'wh.bht': ['Bottom-hole temperature', 'wellhead', 'temperature', 'bottom hole'],
  'esd.p': ['Pressure behind SDV-101', 'esd', 'pressureG'], 'esd.t': ['Temperature', 'esd', 'temperature'], 'esd.th': ['Hydrates form below', 'esd', 'temperature'],
  'ds.pin': ['Inlet pressure', 'desander', 'pressureG', 'in'], 'ds.pout': ['Outlet pressure', 'desander', 'pressureG', 'out'], 'ds.dp': ['Pressure drop', 'desander', 'pressure', 'drop'], 'ds.t': ['Outlet temperature', 'desander', 'temperature'],
  'ds.left': ['Time left in this step', 'desander', 'time', 'left'], 'lvl.ds101': ['Sand in the accumulator', 'desander', 'percent', 'sand'],
  'ck.bean': ['Bean in service', 'choke', 'bean'], 'ck.other': ['Bean of the other leg', 'choke', 'bean'], 'ck.adj': ['Adjustable bean', 'choke', 'bean'], 'ck.pos': ['Positive bean', 'choke', 'bean'],
  'ck.pin': ['Inlet pressure', 'choke', 'pressureG', 'in'], 'ck.pout': ['Outlet pressure', 'choke', 'pressureG', 'out'], 'ck.dp': ['Pressure drop', 'choke', 'pressure', 'drop'], 'ck.t': ['Outlet temperature', 'choke', 'temperature'],
  'ck.jt': ['Cooling across the choke', 'choke', 'tempDelta'], 'ck.th': ['Hydrates form below', 'choke', 'temperature'], 'ck.max': ['Most gas this bean passes', 'choke', 'gasRate'],
  'ck2.bean': ['Bean', 'heaterChoke', 'bean'], 'ck2.pin': ['Inlet pressure', 'heaterChoke', 'pressureG', 'in'], 'ck2.pout': ['Outlet pressure', 'heaterChoke', 'pressureG', 'out'], 'ck2.dp': ['Pressure drop', 'heaterChoke', 'pressure', 'drop'],
  'ck2.t': ['Outlet temperature', 'heaterChoke', 'temperature'], 'ck2.jt': ['Cooling across the choke', 'heaterChoke', 'tempDelta'], 'ck2.th': ['Hydrates form below', 'heaterChoke', 'temperature'], 'ck2.max': ['Most gas the two chokes pass', 'heaterChoke', 'gasRate'],
  'htr.tin': ['Inlet temperature', 'heater', 'temperature', 'in'], 'htr.t': ['Outlet temperature', 'heater', 'temperature', 'out'], 'htr.sp': ['Outlet set point', 'heater', 'temperature', 'set'], 'htr.p': ['Outlet pressure', 'heater', 'pressureG'],
  'htr.duty': ['Duty', 'heater', 'powerLarge'], 'htr.fire': ['Firing', 'heater', 'percent'], 'htr.th': ['Hydrates form below', 'heater', 'temperature'],
  'sep.p': ['Pressure', 'separator', 'pressureG'], 'sep.sp': ['Pressure set point', 'separator', 'pressureG', 'set'], 'sep.t': ['Temperature', 'separator', 'temperature'], 'sep.mawp': ['Design pressure', 'separator', 'pressureG', 'design'],
  'lvl.v101': ['Liquid level, LG-101A', 'separator', 'percent', 'level'], 'lvl.iface': ['Oil-water interface, LG-101B', 'separator', 'percent', 'interface'], 'lvl.bucket': ['Oil bucket level, LG-101C', 'separator', 'percent', 'bucket'],
  'sep.tres': ['Residence time', 'separator', 'time'], 'sep.over': ['Liquid over the weir', 'separator', 'liquidRate'],
  'FE-101': ['Gas rate, FE-101', 'separator', 'gasRate'], 'FT-102': ['Oil rate, FT-102', 'separator', 'oilRate'], 'FT-101': ['Water rate, FT-101', 'separator', 'liquidRate'],
  gor: ['Gas-oil ratio', 'separator', 'gor'], gor1: ['Gas-oil ratio, separator', 'separator', 'gor'], gor2: ['Gas-oil ratio, tank gas', 'separator', 'gor'], bsw: ['BS&W', 'separator', 'percent'],
  'lcv101.q': ['Flow through LCV-101', 'separator', 'liquidRate', 'now'], 'lcv102.q': ['Flow through LCV-102', 'separator', 'liquidRate', 'now'], 'gl.p': ['Gas line pressure before PCV-101', 'separator', 'pressureG'],
  'byp.p': ['Pressure at the bypass inlet', 'separator', 'pressureG'], 'byp.p0': ['Pressure at the end of the bypass', 'separator', 'pressureG'],
  'lp.now': ['Tank gas to the tip', 'lp', 'gasRateSmall', 'now'], 'FT-201': ['Tank gas, FT-201', 'lp', 'gasRateSmall'], 'lp.p': ['Line pressure', 'lp', 'pressureG'], 'lp.dp': ['Differential at the tank gas meter', 'lp', 'pressureSmall60'],
  't301.t': ['Temperature', 'gauge', 'temperature'], 'p201.q': ['Rate', 'pump', 'liquidRate'],
  'flr.hp': ['Gas to the HP tip', 'flare', 'gasRate', 'now'], 'flr.lp': ['Tank gas to the LP tip', 'flare', 'gasRateSmall', 'now'], 'flr.p': ['Header pressure', 'flare', 'pressureG', 'header'], 'flr.t': ['Temperature', 'flare', 'temperature'],
  'tot.gas': ['Gas since the start', 'wellhead', 'gasVolume', 'total'], 'tot.oil': ['Oil since the start', 'wellhead', 'oilVolume', 'total'], 'tot.water': ['Water since the start', 'wellhead', 'volume', 'total'], 'tot.flare': ['Gas flared since the start', 'flare', 'gasVolume', 'total']
};
[['201', 'surge'], ['202', 'surge2']].forEach(function (q) { var t = 't' + q[0], T = 'T-' + q[0], i = q[1];
  READS[t + '.p'] = ['Pressure', i, 'pressureTank']; READS[t + '.sp'] = ['Pressure set point', i, 'pressureG', 'set']; READS[t + '.t'] = ['Temperature', i, 'temperature']; READS[t + '.mawp'] = ['Design pressure', i, 'pressureG', 'design'];
  READS[t + '.xfer'] = ['Transfer rate', i, 'liquidRate', 'now']; READS[t + '.dp'] = ['Pressure drop over the transfer valve', i, 'pressure', 'drop'];
  READS[t + '.cap'] = ['Capacity', i, 'volume']; ['a', 'b'].forEach(function (s) { var S = s.toUpperCase(); READS['lvl.' + t + s] = ['Level ' + T + S, i, 'percent', S]; READS[t + s + '.vol'] = ['Volume ' + T + S, i, 'volume', S]; }); });
['a', 'b'].forEach(function (s) { var S = s.toUpperCase(); READS['lvl.t301' + s] = ['Level T-301' + S, 'gauge', 'percent', S]; READS['t301' + s + '.vol'] = ['Volume T-301' + S, 'gauge', 'volume', S]; READS['t301' + s + '.cap'] = ['Capacity T-301' + S, 'gauge', 'volume']; });
Object.keys(READS).forEach(function (k) { var a = READS[k]; READS[k] = { label: a[0], item: a[1], cat: a[2], short: a[3] || '' }; });

// Switches: item, does (trip | alarm | relief), what a trip works. pi = beside a pressure, li = beside a level.
var ESD = ['sdv101'];
var TRIPS = {
  'PSHH-101': ['separator', 'trip', ESD], 'PAH-101': ['separator', 'alarm'], 'PAL-101': ['separator', 'alarm'], 'PSV-101': ['separator', 'relief', ['psv101']],
  'LSHH-102': ['separator', 'trip', ESD], 'LAH-102': ['separator', 'alarm'], 'LALL-102': ['separator', 'alarm'], 'LAHH-101': ['separator', 'alarm'],
  'PSHH-201': ['surge', 'trip', ESD], 'PAH-201': ['surge', 'alarm'], 'PSV-201': ['surge', 'relief', ['psv201']], 'LSHH-201': ['surge', 'trip', ['sdv101', 'xv201a', 'xv201b']], 'LAH-201': ['surge', 'alarm'], 'LSLL-201': ['surge', 'trip', ['lcv201']],
  'PSHH-202': ['surge2', 'trip', ['sdv101', 'xv202a', 'xv202b']], 'PAH-202': ['surge2', 'alarm'], 'PSV-202': ['surge2', 'relief', ['psv202']], 'LSHH-202': ['surge2', 'trip', ['xv202a', 'xv202b']], 'LAH-202': ['surge2', 'alarm'], 'LSLL-202': ['surge2', 'trip', ['lcv202']],
  'LSHH-301': ['gauge', 'trip', ['lcv201', 'lcv202', 'xv301a', 'xv301b']], 'LAH-301': ['gauge', 'alarm'],
  'PSHH-103': ['desander', 'trip', ESD], 'PDAH-103': ['desander', 'alarm'], 'PDAL-103': ['desander', 'alarm'], 'LAH-103': ['desander', 'alarm'], 'LAHH-103': ['desander', 'alarm'],
  'PAH-102': ['heaterChoke', 'alarm'], 'PSHH-104': ['separator', 'trip', ESD], 'FT-201': ['lp', 'alarm']
};
Object.keys(TRIPS).forEach(function (k) { var a = TRIPS[k]; TRIPS[k] = { item: a[0], does: a[1], acts: a[2] || [] }; });
// Controllers (tags of the approved sheet; PIC-203, PIC-204 and LIC-202 follow the same rule for T-202): the valve they move.
var LOOPS = { 'PIC-101': ['separator', 'pcv101', 'above'], 'LIC-101': ['separator', 'lcv101', 'snap'], 'LIC-102': ['separator', 'lcv102', 'snap'],
  'PIC-201': ['surge', 'pcv201', 'above'], 'PIC-202': ['surge', 'pcv202', 'below'], 'LIC-201': ['surge', 'lcv201', 'snap'], 'PIC-203': ['surge2', 'pcv203', 'above'], 'PIC-204': ['surge2', 'pcv204', 'below'], 'LIC-202': ['surge2', 'lcv202', 'snap'] };
Object.keys(LOOPS).forEach(function (k) { var a = LOOPS[k]; LOOPS[k] = { item: a[0], valve: a[1], rule: a[2] }; });
// Instruments a picture draws: kind, item, line it sits on, the readings it shows, the switches in the same bubble. tag null = a plain gauge.
var INSTRUMENTS = {
  pi_wh: [null, 'dial', 'wellhead', null, ['wh.p']], pi_ckin: [null, 'dial', 'choke', 'ds_run', ['ck.pin']], pi_ckout: [null, 'dial', 'choke', 'choke_heater', ['ck.pout']],
  hs_esd: [null, 'button', 'esd', null, []], pi_sep: [null, 'dial', 'separator', null, ['sep.p']], pi_gas: [null, 'dial', 'separator', 'sep_flare', ['gl.p']], pi_srg: [null, 'dial', 'surge', null, ['t201.p']], pi_srg2: [null, 'dial', 'surge2', null, ['t202.p']],
  fe101: ['FE-101', 'orifice', 'separator', 'sep_flare', ['FE-101']], ft101: ['FT-101', 'meter', 'separator', 'sep_water', ['FT-101']], ft102: ['FT-102', 'meter', 'separator', 'sep_oil', ['FT-102']], ft201: ['FT-201', 'insertion', 'lp', 'lp_flare', ['FT-201']],
  lg101a: ['LG-101A', 'gauge', 'separator', null, ['lvl.v101']], lg101b: ['LG-101B', 'gauge', 'separator', null, ['lvl.iface']], lg101c: ['LG-101C', 'gauge', 'separator', null, ['lvl.bucket']],
  lg201: ['LG-201', 'gauge', 'surge', null, ['lvl.t201a', 'lvl.t201b']], lg202: ['LG-202', 'gauge', 'surge2', null, ['lvl.t202a', 'lvl.t202b']],
  ps101: [null, 'switch', 'separator', null, ['sep.p'], ['PSHH-101', 'PAH-101', 'PAL-101']], ls102: [null, 'switch', 'separator', null, [], ['LSHH-102', 'LAH-102', 'LALL-102']], ls101: [null, 'switch', 'separator', null, [], ['LAHH-101']],
  ps104: [null, 'switch', 'separator', 'sep_bypass', ['byp.p'], ['PSHH-104']], ps102: [null, 'switch', 'heaterChoke', 'heater_in', ['ck2.pin'], ['PAH-102']],
  ps201: [null, 'switch', 'surge', null, ['t201.p'], ['PSHH-201', 'PAH-201']], ls201: [null, 'switch', 'surge', null, [], ['LSHH-201', 'LAH-201']], ll201: [null, 'switch', 'surge', null, [], ['LSLL-201']],
  ps202: [null, 'switch', 'surge2', null, ['t202.p'], ['PSHH-202', 'PAH-202']], ls202: [null, 'switch', 'surge2', null, [], ['LSHH-202', 'LAH-202']], ll202: [null, 'switch', 'surge2', null, [], ['LSLL-202']],
  ls301: [null, 'switch', 'gauge', null, [], ['LSHH-301', 'LAH-301']], ps103: [null, 'switch', 'desander', 'ds_in', ['ds.pin'], ['PSHH-103']], pd103: [null, 'switch', 'desander', null, ['ds.dp'], ['PDAH-103', 'PDAL-103']], ls103: [null, 'switch', 'desander', null, ['lvl.ds101'], ['LAH-103', 'LAHH-103']]
};
Object.keys(INSTRUMENTS).forEach(function (k) { var a = INSTRUMENTS[k]; INSTRUMENTS[k] = { tag: a[0], kind: a[1], item: a[2], line: a[3], reads: a[4], trips: a[5] || [] }; });
// Small flags beside the items' own flags: what each shows.
var FLAGS = { 'FE-101': ['separator', ['FE-101']], 'PCV-101': ['separator', ['v:pcv101', 'gl.p']], 'LCV-101': ['separator', ['v:lcv101', 'lcv101.q']], 'LCV-102': ['separator', ['v:lcv102', 'lcv102.q']],
  'LCV-201': ['surge', ['v:lcv201', 't201.xfer']], 'LCV-202': ['surge2', ['v:lcv202', 't202.xfer']], 'FT-201': ['lp', ['FT-201']], 'PCV-201': ['surge', ['v:pcv201']], 'PCV-203': ['surge2', ['v:pcv203']] };
Object.keys(FLAGS).forEach(function (k) { FLAGS[k] = { item: FLAGS[k][0], shows: FLAGS[k][1] }; });

// Tags in the alarm list that stand for more than one element, or for a part of one.
var TAG_OF = { 'XV-201': ['xv201a', 'xv201b'], 'XV-202': ['xv202a', 'xv202b'], 'XV-301': ['xv301a', 'xv301b'], 'DS-101A': ['ds101'], 'CK-101': ['ck_adj', 'ck_pos'] };
// The alarm that can shut the well in → its switch (esd.cause of the engine).
// Switch → the alarms of the engine that are its own. Not by tag alone: two capacity warnings of the V-101 bypass borrow the tags of PCV-201 and PSV-201.
var TRIP_IDS = { 'PSHH-101': ['PSHH_SEP'], 'PAH-101': ['PSH_SEP'], 'PAL-101': ['PSL_SEP'], 'PSV-101': ['PSV_SEP'], 'LSHH-102': ['LSHH_SEP'], 'LAH-102': ['LSH_SEP'], 'LALL-102': ['LSLL_SEP'], 'LAHH-101': ['ISHH_SEP'], 'PSHH-104': ['PSHH_SEPBY'],
  'PSHH-201': ['PSHH_SURGE'], 'PAH-201': ['PSH_SURGE'], 'PSV-201': ['PSV_SURGE'], 'LSHH-201': ['LSHH_SURGE'], 'LAH-201': ['LAH_SURGE_BOTH'], 'LSLL-201': ['LSLL_SURGE', 'PUMP_DRYRUN'],
  'PSHH-202': ['PSHH_SURGE2'], 'PAH-202': ['PSH_SURGE2'], 'PSV-202': ['PSV_SURGE2'], 'LSHH-202': ['LSHH_SURGE2'], 'LAH-202': ['LAH_SURGE_ALL', 'LAH_SURGE2_BOTH'], 'LSLL-202': ['LSLL_SURGE2', 'XFER2_DRYRUN'], 'LSHH-301': ['LSHH_GT'], 'LAH-301': ['LAH_GT', 'LAH_GT_BOTH'],
  'PSHH-103': ['DES_PSHH'], 'PDAH-103': ['DES_DP_HIGH'], 'PDAL-103': ['DES_DP_LOW'], 'LAH-103': ['DES_LAH'], 'LAHH-103': ['DES_LAHH'], 'PAH-102': ['PAH_CK2'], 'FT-201': ['PAH_LP'] };
var CAUSE = { PSHH_SEP: 'PSHH-101', LSHH_SEP: 'LSHH-102', PSHH_SURGE: 'PSHH-201', LSHH_SURGE: 'LSHH-201', PSHH_SURGE2: 'PSHH-202', LSHH_SURGE2: 'LSHH-202', DES_PSHH: 'PSHH-103', PSHH_SEPBY: 'PSHH-104' };
var TAG_CAUSE = {}; Object.keys(CAUSE).forEach(function (k) { TAG_CAUSE[CAUSE[k]] = k; });

// ═══ 2 Colours and marks ════════════════════════════════════════════════
// One table for every picture, for a light sheet and for the dark page. Red belongs to alarm and trip and to the ESD button alone:
// no service colour comes near it. line = a stroke or a small sign on the ground, fill = a filled mark, ink = text on that mark.
var COLOURS = {
  services: {
    well: { label: 'Well stream', light: '#8a3f74', dark: '#c98ab8' }, cushion: { label: 'Cushion liquid', light: '#74828b', dark: '#a9b6be' }, gas: { label: 'Separator gas', light: '#cf9f2f', dark: '#e0b74f' },
    lpgas: { label: 'Tank gas', light: '#dcc268', dark: '#e6d38c' }, oil: { label: 'Oil', light: '#6d4a2e', dark: '#b58a63' }, water: { label: 'Water', light: '#3f8460', dark: '#6fb892' },
    liquids: { label: 'Oil and water', light: '#6f7f3c', dark: '#a6b86a' }, blanket: { label: 'Blanket gas', light: '#8f7fa8', dark: '#b5a7cc' }, drain: { label: 'Tank drain and export', light: '#4a5055', dark: '#9aa3aa' },
    sand: { label: 'Sand and water', light: '#a08a62', dark: '#c9b48c' }
  },
  states: {
    alarm: { label: 'Alarm or trip', sign: '⚠', light: { line: '#c62828', fill: '#c62828', ink: '#ffffff' }, dark: { line: '#ff6b63', fill: '#d8342c', ink: '#ffffff' } },
    warn: { label: 'Warning', sign: '▲', light: { line: '#9a5b00', fill: '#f2a900', ink: '#1d2328' }, dark: { line: '#f2b33d', fill: '#f2a900', ink: '#1d2328' } },
    hyd: { label: 'Hydrates can form', sign: '❄', light: { line: '#1565c0', fill: '#1565c0', ink: '#ffffff' }, dark: { line: '#6fb1ff', fill: '#2f7fd6', ink: '#ffffff' } },
    event: { label: 'Note', sign: '●', light: { line: '#6a4fb3', fill: '#6a4fb3', ink: '#ffffff' }, dark: { line: '#b9a2ff', fill: '#7a5fd0', ink: '#ffffff' } },
    ok: { label: 'Normal', sign: '', light: { line: '#20262b', fill: '#ffffff', ink: '#20262b' }, dark: { line: '#e6edf3', fill: '#1d2328', ink: '#e6edf3' } }
  },
  valve: { open: { light: '#ffffff', dark: '#e6edf3' }, shut: { light: '#363d43', dark: '#0d1117' }, notSimulated: { light: '#b9bec2', dark: '#6d767d' } },
  ink: { light: '#20262b', dark: '#e6edf3' }, live: { light: '#0b4f9e', dark: '#79b8ff' }, selected: { light: '#1b5fa6', dark: '#58a6ff' }, esdButton: { light: '#c62828', dark: '#d8342c' },
  unknown: { light: '#8b959d', dark: '#8b959d' },
  // colour by pressure, temperature and share of the velocity limit: t 0…1 over ranges.P (on a logarithmic scale), ranges.T, 0…120 %
  scales: { pressure: [[0, '#3f7fbf'], [0.35, '#6b6bc4'], [0.7, '#8a3f74'], [1, '#4d1f45']], temperature: [[0, '#2f6fb5'], [0.4, '#3f9c98'], [0.7, '#c4a63a'], [1, '#a34d00']], erosion: [[0, '#3f8460'], [0.6666, '#3f8460'], [0.6666, '#f2a900'], [0.8333, '#f2a900'], [0.8333, '#c62828'], [1, '#c62828']] }      // the share of the speed limit goes in steps: green, amber from 80 %, red from 100 %, as the engine warns
};
var RANK = { ok: 0, event: 1, hyd: 2, warn: 3, alarm: 4 };
var SEV = { trip: 'alarm', alarm: 'alarm', warn: 'warn', hyd: 'hyd', info: 'event' };
var LEVEL = { HIHI: 'alarm', LOLO: 'alarm', ALARM: 'alarm', COMMS: 'alarm', HI: 'warn', LO: 'warn', BAD: 'warn', FLAT: 'warn', WARN: 'warn', INFO: 'event' };
// Alarms that no instrument carries: the reason in a few words, without numbers. A picture prints it at the item (alarms[].why)
var REASON = { SAND_CHOKE: 'SAND REACHING THE CHOKE', SAND_SEP: 'SAND BUILDING UP', DES_RATE: 'FLOW OUTSIDE ITS RANGE', DES_RATING: 'NOT RATED FOR THIS WELL', HTR_FULL: 'AT FULL FIRING', SEPBY_RATING: 'ABOVE ITS DESIGN PRESSURE', SEPBY_SURGE_CAP: 'MORE GAS THAN THE TANK VALVE PASSES',
  SEPBY_PSV_CAP: 'MORE GAS THAN THE RELIEF VALVE PASSES', SEPBY_VENT: 'TANK GAS TO THE VENT', OVP_SURGE: 'ABOVE ITS DESIGN PRESSURE', OVP_SURGE2: 'ABOVE ITS DESIGN PRESSURE', CUSH_NOLIFT: 'NO LIFT LEFT', CUSH_BURNER: 'CUSHION LIQUID TO THE BURNER', CUSH_LIMIT: 'BEAN LIMITS THE UNLOADING' };
// ESD_MANUAL is an info alarm of the engine, but SDV-101 shut by hand counts as a warning
function sevOf(a) { return a.id === 'ESD_MANUAL' ? 'warn' : SEV[a.sev] || 'event'; }
function worse(a, b) { return RANK[b] > RANK[a] ? b : a; }
// linear mix of the stops of a scale; t outside 0…1 is held at the end
function scaleColour(name, t) {
  var S = COLOURS.scales[name]; if (!S || !isNum(t)) return null;
  t = t < 0 ? 0 : t > 1 ? 1 : t; var i = 1; while (i < S.length - 1 && t > S[i][0]) i++;
  var a = S[i - 1], b = S[i], k = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0, o = '#';
  for (var c = 1; c < 7; c += 2) { var x = parseInt(a[1].substr(c, 2), 16), y = parseInt(b[1].substr(c, 2), 16), z = Math.round(x + (y - x) * k); o += (z < 16 ? '0' : '') + z.toString(16); }
  return o;
}
// where a line stands on a colour mode, 0…1, or null: 'pressure' | 'temperature' | 'erosion'
function scaleAt(view, lineId, mode) {
  var l = view.lines[lineId], R = view.ranges; if (!l) return null;
  if (mode === 'erosion') return l.pct === null ? null : Math.min(1, l.pct / 120);
  if (mode === 'temperature') return l.T === null || !R.T ? null : R.T[1] > R.T[0] ? (l.T - R.T[0]) / (R.T[1] - R.T[0]) : 0;
  if (mode === 'pressure') { if (l.P === null || !R.P) return null; var a = Math.log(1 + Math.max(0, R.P[0])), b = Math.log(1 + Math.max(0, R.P[1])); return b > a ? (Math.log(1 + Math.max(0, l.P)) - a) / (b - a) : 0; }
  return null;
}
// scaleKey(view, mode, o): the key of a colour mode, the same in every picture: {title, cat, r: [low, high] or null, min, max, marks: [[place 0…1, text]]}. o = the page's fmt, fmtParts, units.
// Marks: pressure (logarithmic) the round values 10, 100, 1000 of the page's unit; share of the speed limit 80 and 100 %, where the colour changes
function scaleKey(view, mode, o) {
  var E = mode === 'erosion', p = mode === 'pressure', cat = p ? 'pressureG' : E ? 'percent' : 'temperature', r = E ? [0, 120] : (p ? view.ranges.P : view.ranges.T) || null, M = [], u = o.units, one, a, b, x, P, k;
  if (E) M = [[80 / 120, o.fmt(80, 'percent')], [100 / 120, o.fmt(100, 'percent')]];
  else if (p && r) { one = u && u.conv ? u.conv(1000, cat).value / 1000 : 1; a = Math.log(1 + Math.max(0, r[0])); b = Math.log(1 + Math.max(0, r[1])); if (one > 0 && b > a) for (x = 1; x <= 1e6 && M.length < 6; x *= 10) { P = x / one; k = (Math.log(1 + P) - a) / (b - a); if (P > 5 && k > 0.03 && k < 0.97) M.push([k, String(o.fmtParts(P, cat, 0).v)]); } }
  return { title: p ? 'Pressure, logarithmic scale' : E ? 'Share of the speed limit' : 'Temperature', cat: cat, r: r, min: r ? o.fmt(r[0], cat) : 'no values', max: r && !E ? o.fmt(r[1], cat) : '', marks: M };      // 120 % is only where the colours end, so it is not printed
}
// share of the stack height a flame gets: cube-root-like growth with the gas burned, 25 MMSCFD = 1; one law for both tips
function flameSize(mmscfd) { return mmscfd > 0 ? Math.max(0.12, Math.min(1, Math.pow(mmscfd / 25, 0.4))) : 0; }

// the two sides of a tank (one side only for a T-202 without a baffle); a state without them gives two empty ones, never numbers
function sides(T, key, n) {
  var l = T[key]; if (!l || !l.length) return [{ tag: 'T-' + n + 'A', valveTag: 'XV-' + n + 'A' }, { tag: 'T-' + n + 'B', valveTag: 'XV-' + n + 'B' }];
  return T.compartments === 1 ? [obj(l[0])] : [obj(l[0]), obj(l[1])];
}
// nominal pipe size: of a calculated run as the state gives it, of any other line from its inside diameter; null = not known
function sizeOf(g) { var n = parseFloat(g.nps); return isNum(n) ? n : null; }
function npsOf(l) { var d = l ? l.ID_in : null; return !(d > 0) ? null : d < 1.2 ? 1 : d < 2.3 ? 2 : d < 3.4 ? 3 : d < 4.4 ? 4 : 6; }

// ═══ 3 The rig view ═════════════════════════════════════════════════════
function view(state, o) {
  var live = o && o.live ? o.live : null;
  if (live) return liveView(live);
  return state && typeof state === 'object' && (obj(state.nodes) !== NONE || obj(state.lines) !== NONE) ? simView(state, 'sim') : quiet(simView(NONE, 'none'), 'nodata');
}
function simView(s, src) {
  var R = obj(s.rigup), L = obj(s.lines), N = obj(s.nodes), S = arr(s.segs), E = obj(s.esd), A = obj(s.sep), U1 = obj(s.surge), U2 = obj(s.surge2), GT = obj(s.gauge), LP = obj(s.lp), SB = obj(s.sepBy), Q = obj(s.rates), D = obj(s.desander),
    C = obj(s.cushion), IN = obj(s.inputs), CU = obj(s.cum), real = src === 'sim', routes = obj(R.routes);
  var nWH = obj(N.wellhead), nE = obj(N.esd), nC = obj(N.choke), nC2 = obj(N.heaterChoke), nH = obj(N.heater), nF = obj(N.flare);
  var isIn = {}, i, k; KEY9.forEach(function (q) { isIn[q] = OPTIONAL[q] ? R[q] === true : R[q] !== false; });
  var sep = isIn.separator, t1 = isIn.surge, t2 = isIn.surge2, gt = isIn.gauge, pu = isIn.pump, fl = isIn.flare, ht = isIn.heater, ds = isIn.desander, c2 = isIn.heaterChoke;
  var dest = sep ? '' : (SB.dest === 'line' || SB.dest === 'surge') ? SB.dest : 'flare';
  var lp = real ? LP.on === true : true, lpTo = LP.to === 'vent' ? 'vent' : 'lp';
  var key = ''; for (i = 0; i < 9; i++) key += isIn[KEY9[i]] ? '1' : '0'; if (dest) key += '|' + dest; if (lp) key += '|' + lpTo;
  var cushion = C.on === true;                                          // C.phase stays 'done' after the last of it is out, so `on` counts
  // ── lines ──
  var lines = {};
  function on(id) { var l = L[id]; return l ? l.active === true : null; }                            // null: this state does not say
  function and(a, b) { return a === false || b === false ? false : a === null || b === null ? null : true; }
  function or(a, b) { return a === true || b === true ? true : a === null || b === null ? null : false; }
  function rate(v) { return isNum(v) ? v > 1e-6 : null; }                                              // the engine's own limit for a line that flows, so a side and its header agree
  function line(id, from, to, flows, P, T, nps, via, wide) {
    var d = LINES[id], l = L[id];
    lines[id] = { from: from, to: to, st: flows === null ? 'unknown' : flows ? 'flow' : 'still', service: cushion && WELL_LINES[id] ? 'cushion' : d.service, status: 'ok', hyd: false, run: d.run, vel: null, pct: null, P: num(P), T: num(T), nps: nps === undefined ? npsOf(l) : nps, wide: 0, via: via || null, blind: false };
    lines[id].wide = lines[id].nps || wide || 3;
    if (flows && !d.run && l && isNum(l.vel)) lines[id].vel = l.vel;
  }
  var seg = function (n) { return obj(S[n]); }, n0 = sizeOf(seg(0)), n1 = sizeOf(seg(1)), n2 = sizeOf(seg(2)), n3 = sizeOf(seg(3)), n4 = sizeOf(seg(4)), n5 = sizeOf(seg(5));
  var leg = nC === NONE ? '' : nC.leg === 'fixed' ? 'fixed' : 'adj';          // a state from before the two legs has one, the adjustable
  var byHeater = !ht ? true : typeof nH.bypass === 'boolean' ? nH.bypass : null, notBy = byHeater === null ? null : !byHeater, dsBy = ds ? D.bypass === true : false;
  var well = on('esd_choke'), toHeater = on('choke_heater'), offHeater = on('heater_sep');
  // trap: the engine keeps this line active for minutes behind a shut SDV-101
  line('wh_esd', 'wellhead', 'esd', and(on('wh_esd'), isNum(E.travel) ? E.travel > 0 : null), seg(0).P0, seg(0).T0, n0);
  line('esd_choke', 'esd', 'j_ds', well, seg(1).P0, seg(1).T0, n1);
  if (ds) { line('ds_in', 'j_ds', 'desander', and(well, !dsBy), D.Pin, D.T, n1); line('ds_out', 'desander', 'choke', and(well, !dsBy), D.Pout, D.Tout, n1); line('ds_dump', 'desander', 'skip', on('ds_dump'), null, null); }
  line('ds_run', 'j_ds', 'choke', and(well, !ds || dsBy), seg(1).P0, seg(1).T0, n1);                  // with DS-101 in this is its bypass, with HV-104
  line('ck_adj', 'choke', 'j_ck', leg === '' ? null : and(well, leg === 'adj'), nC.Pin, nE.T, null, null, n1); line('ck_pos', 'choke', 'j_ck', leg === '' ? null : and(well, leg === 'fixed'), nC.Pin, nE.T, null, null, n1);
  line('choke_heater', 'j_ck', 'j_htr_in', toHeater, seg(2).P0, seg(2).T0, n2);
  if (ht) line('heater_in', 'j_htr_in', 'heater', and(toHeater, notBy), seg(2).P0, seg(2).T0, n2, c2 ? 'heaterChoke' : null);
  line('heater_bypass', 'j_htr_in', 'j_htr_out', and(toHeater, byHeater), seg(2).P0, seg(2).T0, n2);
  if (ht) line('heater_out', 'heater', 'j_htr_out', and(offHeater, notBy), seg(3).P0, seg(3).T0, n3);
  if (sep) {
    line('heater_sep', 'j_htr_out', 'separator', offHeater, seg(3).P0, seg(3).T0, n3); line('sep_flare', 'separator', fl ? 'flare' : 'export', on('sep_flare'), A.P, A.T, n4);
    line('psv_sep', 'separator', fl ? 'flare' : 'vent', on('psv_sep'), A.P, A.T); line('sep_water', 'separator', 'j_header', on('sep_water'), A.P, A.T); line('sep_oil', 'separator', 'j_header', on('sep_oil'), A.P, A.T);
  } else line('sep_bypass', 'j_htr_out', dest === 'surge' ? 'j_header' : dest === 'line' ? 'line' : 'flare', dest === 'surge' ? on('sepby_surge') : on('sep_flare'), seg(4).P0, seg(4).T0, n4);
  // what comes out of the dump header: two liquids, or the whole well stream while V-101 is bypassed into the tanks
  var dump = sep ? or(on('sep_water'), on('sep_oil')) : dest === 'surge' ? on('sepby_surge') : false, feeds = sep || dest === 'surge', whole = !sep, hdrT = sep ? A.T : seg(4).T0;
  function mix(id) { if (whole) lines[id].service = cushion ? 'cushion' : 'well'; }
  var fill = gt ? 'j_t301_in' : pu ? 'pump' : 'export';
  if (feeds && t1) { line('hdr_t201', 'j_header', 'j_t201_in', and(dump, !(t2 && U2.route === 'surge2')), U1.P, hdrT, null); mix('hdr_t201'); }
  if (feeds && t2) { line('hdr_t202', 'j_header', 'j_t202_in', and(dump, on('sep_surge2')), U2.P, hdrT, null); mix('hdr_t202'); }
  if (sep && !t1 && !t2) line('hdr_next', 'j_header', gt ? 'j_t301_in' : 'export', dump, null, hdrT, null);
  var comps1 = sides(U1, 'comps', '201'), comps2 = sides(U2, 'comps', '202');
  function tank(T, comps, n, id, blk, vent, rel, xf) {
    var gasTo = lp ? 'j_lp' : fl ? 'flare' : 'vent';                     // without its own LP line the tank gas goes to the HP header, or to the vent
    if (sep) line(blk, 'separator', id, on(blk), A.P, A.T);
    line(vent, id, gasTo, on(vent), T.P, T.T); line(rel, id, gasTo, on(rel), T.P, T.T);
    comps.forEach(function (c, i) { var q = 'ab'.charAt(i); line('in_' + n + q, 'j_t' + n + '_in', 't' + n + q, rate(c.fill_bpd), T.P, hdrT, null); if (feeds) mix('in_' + n + q); else lines['in_' + n + q].blind = true; line('out_' + n + q, 't' + n + q, 'j_t' + n + '_out', rate(c.draw_bpd), T.P, c.T, null); });
    line(xf, 'j_t' + n + '_out', fill, on(xf), T.P, obj(T.transfer).T, n5);
  }
  if (t1) tank(U1, comps1, '201', 'surge', 'blanket', 'surge_vent', 'psv_surge', 'surge_gauge');
  if (t2) tank(U2, comps2, '202', 'surge2', 'blanket2', 'surge2_vent', 'psv_surge2', 'surge2_gauge');
  if (lp) line('lp_flare', 'j_lp', lpTo === 'vent' ? 'vent' : 'flare_lp', on('lp_flare'), LP.P_in_psig, t1 ? U1.T : U2.T, isNum(LP.nps) ? LP.nps : null);
  var tanks = sides(GT, 'tanks', '301');
  if (gt) {
    tanks.forEach(function (c, i) { var q = 'ab'.charAt(i); line('in_301' + q, 'j_t301_in', 't301' + q, rate(c.fill_bpd), 0, obj(N.gauge).T, null); if (!t1 && !t2 && !sep) lines['in_301' + q].blind = true; line('drain_301' + q, 't301' + q, pu ? 'pump' : 'export', rate(c.drain_bpd), 0, c.T, null); });
    line('gauge_vent', 'gauge', 'air', on('gauge_vent'), 0, obj(N.gauge).T, null);
  }
  if (pu) line('pump_export', 'pump', 'export', gt ? on('gauge_drain') : or(t1 ? on('surge_gauge') : false, t2 ? on('surge2_gauge') : false), null, obj(N.gauge).T, null);
  // ── valves ──
  var valves = {};
  function valve(id, x, st, why, tag) {
    var d = VALVES[id], t = tag === undefined ? d.tag : tag;
    valves[id] = { tag: t, item: d.item, x: x === null ? null : num(x), st: st, why: why || '', q: '', status: 'ok', sim: d.sim, act: d.act && st !== 'unknown' ? d.act : null };
  }
  function ctl(id, x) { valve(id, x, !isNum(x) ? 'unknown' : x > 0 ? 'open' : 'shut'); }                  // open from the first opening: the line flows from there on
  function two(id, open, why) { valve(id, open === null ? null : open ? 1 : 0, open === null ? 'unknown' : open ? 'open' : 'shut', why); }
  function relief(id, lifting) { valve(id, null, lifting === true ? 'lifting' : lifting === false ? 'seated' : 'unknown'); }
  function inlet(c) { return c.hold === true ? 'held' : c.moving === true ? (c.inlet ? 'opening' : 'closing') : c.inlet === true ? 'open' : c.inlet === false ? 'shut' : 'unknown'; }   // held first: the engine calls a held valve moving
  valve('sdv101', E.travel, !isNum(E.travel) ? 'unknown' : E.moving === true ? (E.tripped ? 'closing' : 'opening') : E.travel > 0.99 ? 'open' : 'shut', E.tripped === true ? (E.manual ? 'by hand' : 'tripped') : '');
  valves.sdv101.cause = E.tripped === true && !E.manual ? CAUSE[E.cause] || '' : ''; valves.sdv101.msg = E.tripped === true ? String(E.causeMsg || '') : '';
  if (E.tripped === true) valves.sdv101.act = null;                                                     // there is nothing left to trip
  var a0 = leg === '' ? null : leg === 'adj', a1 = a0 === null ? null : !a0;
  two('ck_adj', a0); two('ck_g1', a0); two('ck_g2', a0); two('ck_pos', a1); two('ck_g3', a1); two('ck_g4', a1);
  (a0 ? ['ck_adj', 'ck_g1', 'ck_g2'] : ['ck_pos', 'ck_g3', 'ck_g4']).forEach(function (q) { valves[q].act = null; });    // the leg in service: a tap would change nothing
  if (ds) { var dm = obj(D.dump), ph = String(dm.phase || 'idle'); two('ds_g1', !dsBy); two('ds_g2', !dsBy); two('hv104', dsBy);
    valve('xv103', dm.open === true ? 1 : 0, dm.failed === true ? 'failed' : ph === 'held' ? 'held' : dm.open === true ? 'open' : 'shut', ph === 'idle' ? '' : ph); if (ph !== 'idle' || E.tripped === true) valves.xv103.act = null; }      // the engine refuses a second dump, and any while the ESD is tripped
  if (c2) valve('ck102', null, byHeater ? 'bypassed' : byHeater === false ? 'open' : 'unknown');
  if (ht) { two('htr_in', notBy); two('htr_out', notBy); } two('htr_byp', byHeater);
  ['lmv', 'umv', 'wing', 'killwing', 'swab'].forEach(fixed);
  function fixed(id) { var d = VALVES[id]; valve(id, d.normal === 'open' ? 1 : 0, d.normal); }
  if (sep) { ctl('pcv101', obj(A.pcv).u); ctl('lcv101', obj(A.waterDump).x); ctl('lcv102', obj(A.oilDump).x); relief('psv101', obj(A.psv).lifting); }
  else if (dest === 'line') { fixed('nrv501'); fixed('xv501'); }
  function tankValves(T, comps, n, lcv, bpv, blk, psv) {
    comps.forEach(function (c, i) { var q = 'ab'.charAt(i); valve('xv' + n + q, c.pos, inlet(c), '', c.valveTag); two('sv' + n + q, typeof c.suction === 'boolean' ? c.suction : null); });
    var t = obj(T.transfer || T.pump);
    // a valve that has tripped or failed stands shut, although the engine's opening is still that of the last step while paused; asked to open without opening yet = shut
    valve(lcv, t.tripped || t.failed || t.blocked ? 0 : t.x, t.tripped ? 'tripped' : t.failed ? 'failed' : t.blocked ? 'blocked' : t.on === true ? (!(t.x > 0) ? 'shut' : t.lowDP ? 'lowdp' : 'open') : t.on === false ? 'shut' : 'unknown', t.tripped ? (t.trip === 'LSHH_GT' ? 'LSHH-301' : t.trip ? 'LSLL-' + n : '') : '');
    ctl(bpv, obj(T.bpv).u); ctl(blk, obj(T.blanket).u); relief(psv, obj(T.psv).lifting);
  }
  if (t1) tankValves(U1, comps1, '201', 'lcv201', 'pcv201', 'pcv202', 'psv201'); if (t2) tankValves(U2, comps2, '202', 'lcv202', 'pcv203', 'pcv204', 'psv202');
  if (!sep) { delete valves.pcv202; delete valves.pcv204; }                                             // no V-101, no blanket gas line
  if (gt) tanks.forEach(function (c, i) { var q = 'ab'.charAt(i); valve('xv301' + q, c.pos, inlet(c), '', c.valveTag); two('drain_' + q, c.state === undefined ? null : c.state === 'draining'); });
  var P = obj(GT.pump);
  if (pu) { valve('p201', null, P.failed === true ? 'failed' : P.on === true ? 'running' : P.on === false ? 'standby' : 'unknown', P.mode === 'booster' ? 'booster' : ''); fixed('pump_chk'); }
  // ── a pipe stands still behind a shut valve, and where nothing flows into its beginning or out of its end ──
  // The engine refreshes its state after every action but keeps the flows of the last step: one step while running, as long as it lasts while paused.
  function stop(id) { lines[id].st = 'still'; lines[id].vel = null; }
  for (k in valves) { var vl = VALVES[k].line; if (valves[k].sim && lines[vl] && lines[vl].st === 'flow' && (STOPS[valves[k].st] || valves[k].x === 0)) stop(vl); }
  (function () {
    var ids = Object.keys(lines), again = true, moves = function (end, node) { return ids.some(function (l) { return lines[l][end] === node && lines[l].st !== 'still'; }); };
    while (again) { again = false; ids.forEach(function (l) { var x = lines[l]; if (x.st === 'flow' && ((passes(x.from) && !moves('to', x.from)) || (passes(x.to) && !moves('from', x.to)))) { stop(l); again = true; } }); }
  })();
  if (pu && P.mode === 'booster' && valves.p201.st === 'running' && lines.pump_export.st === 'still') valves.p201.st = 'standby';      // the booster runs only while a transfer valve feeds it
  function passes(n) { return NODES[n].joint || THROUGH[n]; }
  // ── the calculated runs: which pipes carry their marks and numbers ──
  var flowing = function (l) { return !!lines[l] && lines[l].st === 'flow'; }, x1 = flowing('surge_gauge'), x2 = flowing('surge2_gauge');
  function pipesOf(id) {
    if (id === 'heater_sep') return sep ? ['heater_sep'] : [byHeater ? 'heater_bypass' : 'heater_out'];         // V-101 out: that pipe is not drawn, the one before it takes over
    if (id === 'sep_flare') return [sep ? 'sep_flare' : 'sep_bypass'];
    if (id === 'surge_gauge') return x1 && x2 ? ['surge_gauge', 'surge2_gauge'] : x2 ? ['surge2_gauge'] : x1 ? ['surge_gauge'] : t1 && t2 ? ['surge_gauge', 'surge2_gauge'] : t1 ? ['surge_gauge'] : t2 ? ['surge2_gauge'] : [];   // the engine counts both transfer valves together
    return [id];
  }
  var runs = {};
  function run(id, g, lim, vPct, vSt, dP) {
    var ls = pipesOf(id).filter(function (l) { return lines[l]; }); if (!ls.length) return;
    var f = ls.some(flowing), st = !f ? 'ok' : vSt === 'EXCEED' ? 'alarm' : vSt === 'WARNING' ? 'warn' : 'ok';
    runs[id] = { no: RUN_NO[id], lines: ls, nps: g.nps === undefined || g.nps === '' ? null : g.nps, sch: g.sch === undefined || g.sch === '' ? null : g.sch, vel: f ? num(g.vel === undefined ? g.vel_fts : g.vel) : null, limit: f ? num(lim) : null, pct: f ? num(vPct) : null, dP: f ? num(dP) : null, status: st, hyd: g.hydR === true };
    // every flowing pipe of the run takes its speed (arrows, colours); the mark stands at the pipes above
    Object.keys(lines).forEach(function (l) { var x = lines[l]; if (x.run === id || ls.indexOf(l) >= 0) { if (x.st === 'flow') { x.vel = runs[id].vel; x.pct = runs[id].pct; } } });
    ls.forEach(function (l) { lines[l].status = worse(lines[l].status, st); if (g.hydR === true) lines[l].hyd = true; });
  }
  RUN_IDS.forEach(function (id, n) { var g = seg(n); run(id, g, g.ve, g.vPct, g.vSt, g.dP); });
  if (lp) run('lp_flare', LP, LP.ve_fts, LP.vPct, LP.vSt, LP.dP_psi);
  if (leg && flowing(leg === 'adj' ? 'ck_adj' : 'ck_pos')) { var kv = lines[leg === 'adj' ? 'ck_adj' : 'ck_pos']; kv.vel = lines.esd_choke.vel; kv.pct = lines.esd_choke.pct; }
  // ── items ──
  var items = {}, alarms = [], tags = {}, byId = {};
  ITEM_IDS.forEach(function (q) {
    var d = ITEMS[q], inn = d.kind === 'always' || (q === 'lp' ? lp : isIn[q]);
    items[q] = { tag: d.tag, name: d.name, draw: inn ? 'in' : d.kind === 'core' ? 'out' : 'absent', to: inn || d.kind !== 'core' ? '' : String(routes[q] || ''), status: 'ok', words: [], alarms: [], hyd: false, linked: true };
  });
  items.heaterChoke.pos = c2 ? (nC2.pos === 'midcoil' ? 'midcoil' : 'inlet') : ''; if (items.heaterChoke.pos === 'midcoil') items.heaterChoke.name = POS2.midcoil;
  arr(s.alarms).forEach(function (a) {
    if (!a || !a.id) return; var st = sevOf(a), eq = String(a.eq || ''), tag = String(a.tag || ''), rec = { id: a.id, tag: tag, st: st, item: null, line: null, msg: String(a.msg || ''), why: REASON[a.id] || '' };
    if (eq.slice(0, 4) === 'seg:') { var ls = pipesOf(eq.slice(4)).filter(function (l) { return lines[l]; }); ls.forEach(function (l) { lines[l].status = worse(lines[l].status, st); }); rec.line = ls[0] || null; if (runs[eq.slice(4)]) runs[eq.slice(4)].status = worse(runs[eq.slice(4)].status, st); }
    else if (items[eq]) { rec.item = eq; items[eq].status = worse(items[eq].status, st); items[eq].alarms.push(a.id); if (st === 'hyd') items[eq].hyd = true; if (eq === 'lp' && lines.lp_flare) lines.lp_flare.status = worse(lines.lp_flare.status, st); }
    tags[tag] = tags[tag] ? worse(tags[tag], st) : st; byId[a.id] = a; alarms.push(rec);
  });
  // ── the marks of the valves ──
  for (k in valves) if (valves[k].tag && tags[valves[k].tag]) valves[k].status = tags[valves[k].tag];
  Object.keys(TAG_OF).forEach(function (t) { if (!tags[t]) return; TAG_OF[t].forEach(function (id) { if (valves[id]) valves[id].status = worse(valves[id].status, tags[t]); }); });
  // ── readings; what is out of the spread has none ──
  var reads = {};
  function r(id, v, note) { reads[id] = { v: num(v), cat: READS[id].cat, note: note || '', q: '' }; }
  function flow(id, v, line, note) { r(id, v > 1e-6 && lines[line] && lines[line].st === 'still' ? null : v, note); }      // the rate of a pipe that stands still is not the one of the last step
  r('wh.p', nWH.P); r('wh.t', nWH.T); r('wh.th', nWH.th); if (cushion) r('wh.cushion', C.Vleft_bbl);
  r('tot.gas', CU.gasIn_mmscf); r('tot.oil', CU.oilIn_stb); r('tot.water', CU.waterIn_bbl);
  r('esd.p', nE.P); r('esd.t', nE.T); r('esd.th', nE.th);
  if (ds) { r('ds.pin', D.Pin); r('ds.pout', D.Pout); r('ds.dp', D.dP_psi); r('ds.t', D.Tout); r('lvl.ds101', pct(obj(D.sand).acc_frac)); if (obj(D.dump).phase !== 'idle' && obj(D.dump).phase !== 'held') r('ds.left', obj(D.dump).left_s); }
  var bA = nC.beanAdj === undefined ? nC.bean : nC.beanAdj; r('ck.adj', bA); r('ck.pos', nC.beanFix); r('ck.bean', leg === 'fixed' ? nC.beanFix : bA); r('ck.other', leg === 'fixed' ? bA : nC.beanFix);
  r('ck.pin', nC.Pin); r('ck.pout', nC.P); r('ck.dp', sub(nC.Pin, nC.P)); r('ck.t', nC.T); r('ck.jt', nC.dTjt); r('ck.th', nC.th); r('ck.max', nC.QmaxMMscfd);
  if (c2) { r('ck2.bean', nC2.bean); if (byHeater === false) { r('ck2.pin', nC2.Pin); r('ck2.pout', nC2.P); r('ck2.dp', sub(nC2.Pin, nC2.P)); r('ck2.t', nC2.T); r('ck2.jt', nC2.dTjt); r('ck2.th', nC2.th); r('ck2.max', nC2.QmaxMMscfd); } }
  if (ht) { r('htr.tin', nH.Tin); r('htr.t', nH.T); r('htr.p', nH.P); r('htr.th', nH.th); if (!byHeater) { r('htr.sp', IN.Thtr); r('htr.duty', nH.dutyMMBtuHr); r('htr.fire', pct(nH.firing)); } }
  if (sep) {
    var oD = obj(A.oilDump), wD = obj(A.waterDump), c1 = obj(A.c1), bk = obj(A.bucket);
    r('sep.p', A.P); r('sep.sp', A.SPeff); r('sep.t', A.T); r('sep.mawp', A.mawp); r('sep.tres', isNum(A.tRes_min) && A.tRes_min < 9999 ? A.tRes_min * 60 : null); r('sep.over', A.overWeir_bpd);
    r('lvl.v101', pct(c1.fracL)); r('lvl.iface', pct(c1.fracW)); r('lvl.bucket', pct(bk.frac)); flow('lcv101.q', wD.q_bpd, 'sep_water'); flow('lcv102.q', oD.q_bpd, 'sep_oil'); r('gl.p', nF.Pline);
    r('FE-101', Q.gas_mmscfd, AVG); r('FT-102', Q.oil_stbd, AVG); r('FT-101', Q.water_bpd, AVG); r('gor', Q.gorTot_scf_stb === undefined ? Q.gor_scf_stb : Q.gorTot_scf_stb, AVG); r('gor1', Q.gor1_scf_stb, AVG); r('gor2', Q.gor2_scf_stb, AVG); r('bsw', Q.bsw_pct, AVG);
  } else { r('byp.p', nH.P); r('byp.p0', SB.P0_psig); }
  function tankReads(T, comps, n, node) { var t = 't' + n, x = obj(T.transfer || T.pump); r(t + '.p', T.P); r(t + '.sp', T.SPeff); r(t + '.t', obj(node).T); r(t + '.mawp', T.mawp); r(t + '.cap', T.cap_bbl); flow(t + '.xfer', x.q_bpd, n === '201' ? 'surge_gauge' : 'surge2_gauge'); r(t + '.dp', x.dP_psi);
    comps.forEach(function (c, i) { var q = 'ab'.charAt(i); r('lvl.' + t + q, pct(c.frac)); r(t + q + '.vol', add2(c.Vo_bbl, c.Vw_bbl)); }); }
  if (t1) tankReads(U1, comps1, '201', N.surge); if (t2) tankReads(U2, comps2, '202', N.surge2);
  if (lp) { r('FT-201', LP.meter_mscfd, AVG); flow('lp.now', LP.q_mscfd, 'lp_flare'); r('lp.p', LP.P_in_psig); if (!real) r('lp.dp', null); }
  if (gt) { tanks.forEach(function (c, i) { var q = 'ab'.charAt(i); r('lvl.t301' + q, pct(c.frac)); r('t301' + q + '.vol', add2(c.Vo_bbl, c.Vw_bbl)); r('t301' + q + '.cap', c.cap_bbl); }); r('t301.t', obj(N.gauge).T); }
  if (pu) flow('p201.q', P.q_bpd, 'pump_export');
  var toHP = Object.keys(lines).some(function (l) { return lines[l].to === 'flare' && lines[l].st !== 'still'; }), qHP = nF.qHP_mmscfd === undefined ? nF.qMMscfd : nF.qHP_mmscfd;
  if (fl) { r('flr.hp', qHP > 0.01 && !toHP ? null : qHP); if (lp && lpTo === 'lp') flow('flr.lp', isNum(nF.qLP_mmscfd) ? nF.qLP_mmscfd * 1000 : null, 'lp_flare'); r('flr.p', nF.P); r('flr.t', nF.T); r('tot.flare', CU.flare_mmscf); }
  if (!real) { r('wh.ann', null); r('wh.bhp', null); r('wh.bht', null); }
  // ── levels with their marks ──
  var levels = {};
  function lvl(id, liquid, water, marks, more) { var o = { liquid: num(liquid), water: num(water), vol: null, cap: null, marks: marks.filter(function (m) { return isNum(m.at); }), weir: null, filling: false, emptying: false, side: '', word: '', q: '', status: 'ok' }; for (var q in more) o[q] = more[q]; levels[id] = o; }
  function m(tag, at, does) { return { tag: tag, at: at, does: does }; }
  function bring(id) { var a = byId[id]; return a && isNum(a.limit) ? a.limit : null; }                 // a limit only its alarm tells
  function part(v) { return v === null ? null : v / 100; }
  if (sep) {
    var snapW = wD.mode !== 'pi', snapO = oD.mode !== 'pi';
    lvl('v101', c1.fracL, c1.fracW, [m('LSHH-102', A.lahhTotal, 'trip'), m('LAHH-101', wD.lshh, 'alarm'), m('LCV-101', snapW ? wD.lsh : null, 'opens'), m('LCV-101', snapW ? wD.lsl : null, 'shuts')], { weir: num(A.hWeirFrac) });
    lvl('bucket', bk.frac, bk.fracW, [m('LSHH-102', oD.lshh, 'trip'), m('LAH-102', part(bring('LSH_SEP')), 'alarm'), m('LCV-102', snapO ? oD.lsh : null, 'opens'), m('LCV-102', snapO ? oD.lsl : null, 'shuts'), m('LALL-102', oD.lsll, 'alarm')]);
  }
  function tankLevels(T, comps, n, lcv, auto) { comps.forEach(function (c, i) { var q = 'ab'.charAt(i);
    lvl('t' + n + q, c.frac, c.fracW, [m('LSHH-' + n, T.lshh, 'trip'), m('LAH-' + n, auto.on === true ? auto.sp : null, 'swap'), m(lcv, c.suction === true ? T.lsh : null, 'opens'), m(lcv, c.suction === true ? T.lsl : null, 'shuts'), m('LSLL-' + n, T.lsll, 'trip')],
      { side: comps.length > 1 ? q.toUpperCase() : '', vol: add2(c.Vo_bbl, c.Vw_bbl), cap: num(c.cap_bbl), filling: flowing('in_' + n + q), emptying: flowing('out_' + n + q) }); }); }
  if (t1) tankLevels(U1, comps1, '201', 'LCV-201', obj(U1.auto)); if (t2) tankLevels(U2, comps2, '202', 'LCV-202', obj(U2.divert));
  var autoG = obj(GT.auto);
  // T-301 changes sides at this mark with auto-divert off as well, as long as the other side is ready; LAH-301 sounds only when it is not
  if (gt) tanks.forEach(function (c, i) { var q = 'ab'.charAt(i), sw = autoG.on === true ? autoG.sp : c.switchFrac;
    lvl('t301' + q, c.frac, c.fracW, [m('LSHH-301', c.lahh, 'trip'), m('LAH-301', sw, 'swap')], { side: q.toUpperCase(), vol: add2(c.Vo_bbl, c.Vw_bbl), cap: num(c.cap_bbl), filling: flowing('in_301' + q), emptying: flowing('drain_301' + q), word: String(c.state || '').toUpperCase(), latched: c.hh === true }); });
  if (ds) lvl('ds101', obj(D.sand).acc_frac, null, [m('LAH-103', obj(D.sand).lah, 'alarm'), m('LAHH-103', obj(D.sand).lahh, 'alarm')]);
  if (levels.ds101 && tags['DS-101A']) levels.ds101.status = tags['DS-101A'];
  // ── switches ──
  var trips = {};
  function trip(tag, v, limit, cat, from, more) {
    var d = TRIPS[tag], o = { v: num(v), limit: num(limit), cat: cat, vcat: cat, from: from || '', on: TRIP_IDS[tag].some(function (q) { return !!byId[q]; }), latched: false, cause: E.tripped === true && !E.manual && E.cause === TAG_CAUSE[tag] && !!TAG_CAUSE[tag], does: d.does, acts: d.acts.filter(function (q) { return !!valves[q]; }) };
    for (var q in more) o[q] = more[q]; trips[tag] = o;
  }
  if (real) {
    if (sep) {
      trip('PSHH-101', A.P, A.pshh, 'pressureG'); trip('PAH-101', A.P, A.psh, 'pressureG'); trip('PAL-101', A.P, A.psl, 'pressureG', '', { armed: !(s.f <= 0.5) }); trip('PSV-101', A.P, A.mawp, 'pressureG');
      var useB = !(isNum(c1.fracL) && isNum(A.lahhTotal)) || bk.frac / oD.lshh >= c1.fracL / A.lahhTotal;    // the one closer to its limit
      trip('LSHH-102', pct(useB ? bk.frac : c1.fracL), pct(useB ? oD.lshh : A.lahhTotal), 'percent', useB ? 'oil bucket' : 'total liquid');
      trip('LAH-102', pct(bk.frac), bring('LSH_SEP'), 'percent', 'oil bucket'); trip('LALL-102', pct(bk.frac), pct(oD.lsll), 'percent', 'oil bucket'); trip('LAHH-101', pct(c1.fracW), pct(wD.lshh), 'percent', 'water');
    } else trip('PSHH-104', nH.P, bring('PSHH_SEPBY'), 'pressureG', 'bypass');
    if (t1) tankTrips(U1, comps1, '201', obj(U1.auto), byId.PUMP_DRYRUN, ''); if (t2) tankTrips(U2, comps2, '202', obj(U2.divert), byId.XFER2_DRYRUN, 'LAH_SURGE_ALL');
    if (gt) gaugeTrips();
    if (ds) { trip('PSHH-103', D.Pin, bring('DES_PSHH'), 'pressureG'); trip('PDAH-103', D.dP_psi, bring('DES_DP_HIGH'), 'pressure'); trip('PDAL-103', D.dP_psi, bring('DES_DP_LOW'), 'pressure');
      trip('LAH-103', pct(obj(D.sand).acc_frac), pct(obj(D.sand).lah), 'percent', 'accumulator'); trip('LAHH-103', pct(obj(D.sand).acc_frac), pct(obj(D.sand).lahh), 'percent', 'accumulator'); }
    if (c2) trip('PAH-102', byHeater === false ? nC2.Pin : null, bring('PAH_CK2'), 'pressureG', 'between the chokes');
    if (lp) trip('FT-201', LP.P_in_psig, bring('PAH_LP'), 'pressureG', 'line pressure');
  }
  function fuller(cs) { return cs.reduce(function (a, b) { return a === null || b.frac > a.frac ? b : a; }, null); }
  function tankTrips(T, comps, n, au, dry, both) {
    var hi = fuller(comps) || NONE, suc = comps.filter(function (c) { return c.suction === true; }), low = suc.length ? suc.reduce(function (p, c) { return p + c.frac; }, 0) / suc.length : null;
    ['PSHH-', 'PAH-', 'PSV-'].forEach(function (q, i) { trip(q + n, T.P, [T.pshh, T.psh, T.mawp][i], 'pressureG', '', { vcat: READS['t' + n + '.p'].cat }); });      // the reading in the words of the tank's own gauge
    trip('LSHH-' + n, pct(hi.frac), pct(T.lshh), 'percent', hi.tag);
    trip('LSLL-' + n, pct(low), pct(T.lsll), 'percent', suc.map(function (c) { return c.tag; }).join(' and '), { latched: obj(T.transfer || T.pump).trip === (n === '201' ? 'PUMP_DRYRUN' : 'XFER2_DRYRUN') });
    // auto-divert on: both sides high, read on the fuller one; off: the side being filled that the transfer valve does not draw from
    var un = au.on === true ? hi : comps.filter(function (c) { return c.inlet === true && c.suction === false; })[0] || NONE, lim = au.sp, v = un.frac, from = un.tag;
    if (both && byId[both]) { lim = part(bring(both)); v = comps.concat(comps1).reduce(function (p, c) { return Math.min(p, c.frac); }, 9); from = 'all sides of T-201 and T-202'; }
    trip('LAH-' + n, pct(v), un === NONE ? null : pct(lim), 'percent', from);
  }
  function gaugeTrips() {
    var hh = tanks.filter(function (c) { return c.hh === true; }), up = tanks.filter(function (c) { return c.inlet === true || c.pos > 0; }), t = fuller(hh.length ? hh : up.length ? up : tanks) || NONE;
    trip('LSHH-301', pct(t.frac), pct(t.lahh), 'percent', t.tag, { latched: hh.length > 0 });
    var act = tanks[GT.active] || NONE, f = fuller(tanks.filter(function (c) { return c.inlet === true; })), byAuto = byId.LAH_GT_BOTH ? true : byId.LAH_GT ? false : autoG.on === true && !!f, q = byAuto ? f || act : act;
    trip('LAH-301', pct(q.frac), byAuto ? pct(autoG.sp) : pct(q.switchFrac), 'percent', q.tag);
  }
  // ── controllers ──
  var loops = {};
  function loop(tag, v, cat, sp, opens, shuts, from) { loops[tag] = { v: num(v), cat: cat, sp: num(sp), opens: num(opens), shuts: num(shuts), from: from || '', valve: LOOPS[tag].valve, q: '' }; }
  if (sep) { loop('PIC-101', A.P, 'pressureG', A.SPeff); loop('LIC-101', pct(c1.fracW), 'percent', null, snapW ? pct(wD.lsh) : null, snapW ? pct(wD.lsl) : null, 'water'); loop('LIC-102', pct(bk.frac), 'percent', null, snapO ? pct(oD.lsh) : null, snapO ? pct(oD.lsl) : null, 'oil bucket'); }
  function tankLoops(T, comps, pc, bl, lc) { var suc = comps.filter(function (c) { return c.suction === true; }); loop(pc, T.P, 'pressureTank', T.SPeff); if (sep) loop(bl, T.P, 'pressureTank', T.SPeff);
    loop(lc, suc.length ? pct(suc.reduce(function (p, c) { return p + c.frac; }, 0) / suc.length) : null, 'percent', null, pct(T.lsh), pct(T.lsl), suc.map(function (c) { return c.tag; }).join(' and ')); }
  if (t1) tankLoops(U1, comps1, 'PIC-201', 'PIC-202', 'LIC-201'); if (t2) tankLoops(U2, comps2, 'PIC-203', 'PIC-204', 'LIC-202');
  // ── flames ──
  var hpOn = fl && nF.qHP_mmscfd > 0.01 && toHP, lpOnTip = fl && lp && lpTo === 'lp' && nF.qLP_mmscfd > 0 && flowing('lp_flare');
  var flames = !real ? { hp: 0, lp: 0, hpTip: 'none', lpTip: 'none', pilot: false } : { hp: hpOn ? flameSize(nF.qHP_mmscfd) : 0, lp: lpOnTip ? flameSize(nF.qLP_mmscfd) : 0, hpTip: !fl || nF === NONE ? 'none' : hpOn ? 'flame' : 'pilot', lpTip: !fl || nF === NONE || !lp || lpTo !== 'lp' ? 'none' : lpOnTip ? 'flame' : 'pilot', pilot: fl && nF !== NONE };
  // ── words at the items ──
  words();
  function words() {
    ITEM_IDS.forEach(function (q) { if (items[q].draw === 'out') items[q].words.push('OUT'); });
    if (!real) return;
    function w(id, t) { if (t) items[id].words.push(t); }
    if (cushion) w('wellhead', { stalled: 'CUSHION STALLED', breakthrough: 'CUSHION, GAS BREAKING THROUGH', tail: 'LAST OF THE CUSHION', done: 'CUSHION OUT' }[C.phase] || 'CUSHION UNLOADING');
    var v = valves.sdv101; w('esd', VALVE_WORD[v.st]); w('esd', v.why.toUpperCase());
    if (ds) { if (dsBy) w('desander', 'BYPASSED'); w('desander', DUMP_WORD[obj(D.dump).phase]); if (obj(D.dump).failed) w('desander', 'DUMP FAILED'); }
    w('choke', { fixed: 'POSITIVE LEG', adj: 'ADJUSTABLE LEG' }[leg]); w('choke', String(nC.regime || '').toUpperCase()); if (nC.flowLimited && !(c2 && nC2.limiter === 'CK-102')) w('choke', 'LIMITED');   // the engine flags the pair; the word stands at the choke that limits
    if (c2) { if (byHeater) w('heaterChoke', 'BYPASSED'); else { w('heaterChoke', String(nC2.regime || '').toUpperCase()); if (nC2.flowLimited && (nC2.limiter === 'CK-102' || nC2.limiter === 'both')) w('heaterChoke', 'LIMITED'); } }
    if (ht && byHeater) w('heater', 'BYPASSED');
    if (sep) { if (A.carryOver) w('separator', 'WATER OVER THE WEIR'); if (A.blowby) w('separator', 'GAS THROUGH LCV-102'); }
    if (flames.hpTip === 'pilot' && flames.lpTip !== 'flame') w('flare', 'PILOT');
    // "into" and "out of" only while liquid moves there, else how the valves stand
    function side(id, T, comps, standby, auto) { var n = id === 'surge' ? '201' : '202', by = function (pipe) { return comps.filter(function (c, i) { return flowing(pipe + n + 'ab'.charAt(i)); }); }, into = by('in_'), from = by('out_'),
      inl = comps.filter(function (c) { return c.inlet === true || c.pos > 0; }), out = comps.filter(function (c) { return c.suction === true; }), AB = function (l, one, two) { return l.length > 1 ? two + ' A AND B' : one + ' ' + String(l[0].tag || '').slice(-1); };
      if (T.wellStream) w(id, 'WHOLE WELL STREAM');
      if (!inl.length) { if (standby) w(id, 'STANDBY'); else if (comps.every(function (c) { return c.inlet === false; })) w(id, 'INLETS SHUT'); } else if (comps.length > 1) w(id, into.length ? AB(into, 'INTO SIDE', 'INTO SIDES') : AB(inl, 'INLET', 'INLETS') + ' OPEN');
      if (out.length && comps.length > 1) w(id, from.length ? AB(from, 'OUT OF SIDE', 'OUT OF SIDES') : AB(out, 'OUTLET', 'OUTLETS') + ' OPEN'); if (auto) w(id, 'AUTO'); }
    if (t1) side('surge', U1, comps1, t2 && U2.route === 'surge2', obj(U1.auto).on === true); if (t2) { side('surge2', U2, comps2, U2.route === 'surge', obj(U2.divert).on === true); if (obj(U2.auto).on) w('surge2', 'AUTO ROUTE'); }
    if (gt) { tanks.forEach(function (c, i) { w('gauge', 'AB'.charAt(i) + ' ' + String(c.state || '').toUpperCase()); if (c.hh) w('gauge', 'AB'.charAt(i) + ' HIGH-HIGH'); }); if (GT.blocked) w('gauge', 'INLETS SHUT'); if (autoG.on === true) w('gauge', 'AUTO'); }
    if (pu) { w('pump', VALVE_WORD[valves.p201.st]); if (P.mode === 'booster') w('pump', 'BOOSTER'); }
    if (lp) w('lp', lpTo === 'vent' ? 'TO THE VENT' : 'TO THE LP TIP');
  }
  // ── pressures and temperatures of the spread, for the colour modes ──
  var ranges = { P: null, T: null };
  function span(id, v) { if (!isNum(v)) return; var q = ranges[id]; if (!q) ranges[id] = [v, v]; else { if (v < q[0]) q[0] = v; if (v > q[1]) q[1] = v; } }
  for (k in lines) { span('P', lines[k].P); span('T', lines[k].T); }
  var H = obj(s.health);
  return { src: src, key: key, sizes: [n0, n1, n2, n3, n4, n5, lp && isNum(LP.nps) ? LP.nps : '', items.heaterChoke.pos === 'midcoil' ? 'mid' : ''].join('|'), dest: dest, items: items, lines: lines, runs: runs, valves: valves, levels: levels, reads: reads, trips: trips, loops: loops,
    interlocks: real ? interlocks() : [], flames: flames, tags: tags, alarms: alarms, ranges: ranges,
    page: { t: num(s.t), clock: String(s.clock || ''), running: s.running === true, speed: num(s.speed), lag: H.speedLag === true, invalid: H.flowInvalid === true, at: null } };

  // Interlocks of this spread, for the sheet: causes are switch tags (their limits stand in trips), acts are valve ids
  function interlocks() {
    // the numbers belong to the spread: an interlock that is switched off (auto-divert) keeps its number, so that the others do not change theirs while the test runs
    var out = [], no = 0, esd = Object.keys(TRIPS).filter(function (q) { return trips[q] && TRIPS[q].does === 'trip' && TRIPS[q].acts.indexOf('sdv101') >= 0; });
    function row(id, causes, acts, does, more) { acts = acts.filter(function (q) { return !!valves[q]; }); if (!acts.length) return; no++; if (more && more.off) return; var o = { no: no, id: id, causes: causes, button: false, side: '', limit: null, acts: acts, does: does }; for (var q in more) if (q !== 'off') o[q] = more[q]; out.push(o); }
    row('esd', esd, ['sdv101'], 'shut', { button: true });
    if (t1) { row('swap201', [], ['xv201a', 'xv201b', 'sv201a', 'sv201b'], 'swap', { side: 'T-201', limit: pct(obj(U1.auto).sp), off: obj(U1.auto).on !== true }); row('hh201', ['LSHH-201'], ['xv201a', 'xv201b'], 'shut'); row('ll201', ['LSLL-201'], ['lcv201'], 'shut'); }
    if (t2) { row('swap202', [], ['xv202a', 'xv202b', 'sv202a', 'sv202b'], 'swap', { side: 'T-202', limit: pct(obj(U2.divert).sp), off: obj(U2.divert).on !== true }); row('hh202', ['PSHH-202', 'LSHH-202'], ['xv202a', 'xv202b'], 'shut'); row('ll202', ['LSLL-202'], ['lcv202'], 'shut'); }
    if (gt) { row('swap301', [], ['xv301a', 'xv301b'], 'swap', { side: 'T-301', limit: pct(autoG.on === true ? autoG.sp : obj(tanks[0]).switchFrac) }); row('hh301', ['LSHH-301'], ['lcv201', 'lcv202', 'xv301a', 'xv301b'], 'shut'); }
    return out;
  }
}

// ═══ 4 Modbus data, and no data ═════════════════════════════════════════
// The default spread with nothing filled in: every reading "—" with its reason (q), no level, no limit, no flame, no flow proved or disproved.
function quiet(v, q) {
  var k; for (k in v.reads) { v.reads[k].v = null; v.reads[k].q = q; v.reads[k].note = ''; }
  for (k in v.levels) { var l = v.levels[k]; l.liquid = l.water = l.vol = l.cap = l.weir = null; l.marks = []; l.word = ''; l.q = q; }
  for (k in v.loops) { var o = v.loops[k]; o.v = o.sp = o.opens = o.shuts = null; o.from = ''; o.q = q; }
  for (k in v.items) v.items[k].linked = false;
  for (k in v.valves) { v.valves[k].act = null; if (v.valves[k].sim) v.valves[k].q = q; }
  v.trips = {}; v.interlocks = []; v.ranges = { P: null, T: null };
  return v;
}
// Every variable of the live data set: the item it belongs to and the reading, level or valve it feeds.
var VARS = {
  whp: ['wellhead', 'wh.p'], wht: ['wellhead', 'wh.t'], ann_p: ['wellhead', 'wh.ann'], bhp: ['wellhead', 'wh.bhp'], bht: ['wellhead', 'wh.bht'], esd_open: ['esd'], esd_tripped: ['esd'], choke_bean: ['choke', 'ck.bean'], choke_dn_p: ['choke', 'ck.pout'],
  heater_t: ['heater', 'htr.t'], heater_bypass: ['heater'], sep_p: ['separator', 'sep.p'], sep_t: ['separator', 'sep.t'], sep_liq_lvl: ['separator', 'lvl.v101', 'v101', 'liquid'], sep_int_lvl: ['separator', 'lvl.iface', 'v101', 'water'], sep_oil_lvl: ['separator', 'lvl.bucket', 'bucket', 'liquid'],
  lcv_oil: ['separator', null, null, null, 'lcv102'], lcv_water: ['separator', null, null, null, 'lcv101'], pcv_sep: ['separator', null, null, null, 'pcv101'], gas_rate: ['separator', 'FE-101'], oil_rate: ['separator', 'FT-102'], water_rate: ['separator', 'FT-101'],
  flare_rate: ['flare', 'flr.hp'], flare_p: ['flare', 'flr.p'], surge_p: ['surge', 't201.p'], surge_t: ['surge', 't201.t'], surge_dp: ['lp', 'lp.dp'], surge_lvl_a: ['surge', 'lvl.t201a', 't201a', 'liquid'], surge_lvl_b: ['surge', 'lvl.t201b', 't201b', 'liquid'],
  xv201a: ['surge', null, null, null, 'xv201a'], xv201b: ['surge', null, null, null, 'xv201b'], pump_running: ['surge', null, null, null, 'lcv201'], gauge_lvl_a: ['gauge', 'lvl.t301a', 't301a', 'liquid'], gauge_lvl_b: ['gauge', 'lvl.t301b', 't301b', 'liquid'],
  xv301a: ['gauge', null, null, null, 'xv301a'], xv301b: ['gauge', null, null, null, 'xv301b'], p201_running: ['pump', null, null, null, 'p201']
};
Object.keys(VARS).forEach(function (k) { var a = VARS[k]; VARS[k] = { item: a[0], read: a[1] || null, level: a[2] || null, part: a[3] || null, valve: a[4] || null }; });
VARS.esd_open.valve = VARS.esd_tripped.valve = 'sdv101'; VARS.heater_bypass.valve = 'htr_byp';
var SWITCH = { esd_open: 1, esd_tripped: 1, heater_bypass: 1, xv201a: 1, xv201b: 1, xv301a: 1, xv301b: 1, pump_running: 1, p201_running: 1 };      // on or off: true and false count too
var PERCENT_VALVE = { lcv102: 1, lcv101: 1, pcv101: 1 };
function liveView(live) {
  var v = quiet(simView(NONE, 'live'), 'none'), X = obj(live.vars), k;
  v.page.at = num(live.at);
  function q(key) { var x = X[key]; return !x ? 'none' : x.q === 'good' && (isNum(x.v) || (typeof x.v === 'boolean' && SWITCH[key])) ? 'good' : x.q === 'stale' ? 'stale' : x.q === 'init' ? 'init' : 'bad'; }
  function shown(key) { var s = q(key); return s === 'good' || (s === 'stale' && (isNum(X[key].v) || (typeof X[key].v === 'boolean' && SWITCH[key]))) ? +X[key].v : null; }   // the last value of a stale reading stays, and says so
  function known(key) { return q(key) === 'good' ? +X[key].v : null; }                                     // only a good reading proves anything
  for (k in VARS) {
    if (!X[k]) continue; var d = VARS[k], s = q(k), val = shown(k); v.items[d.item].linked = true;
    if (d.read) { v.reads[d.read].v = val; v.reads[d.read].q = s; }
    if (d.level) { v.levels[d.level][d.part] = val === null ? null : Math.max(0, Math.min(1, val / 100)); if (d.part === 'liquid' || v.levels[d.level].q === 'none') v.levels[d.level].q = s; }
    if (d.valve && k !== 'esd_open' && k !== 'esd_tripped' && k !== 'heater_bypass') { var w = v.valves[d.valve], pcv = PERCENT_VALVE[d.valve]; w.q = s;
      if (val !== null) { w.x = pcv ? Math.max(0, Math.min(1, val / 100)) : d.valve === 'p201' ? null : val ? 1 : 0; w.st = d.valve === 'p201' ? (val ? 'running' : 'standby') : val > 0 ? 'open' : 'shut'; } }
  }
  v.reads['flr.hp'].label = 'Flare gas';                                                                  // the variable is the gas at the flare, not at one tip
  // loops read what their instrument reads; set points are the simulator's and are not shown
  [['PIC-101', 'sep.p'], ['LIC-101', 'lvl.iface'], ['LIC-102', 'lvl.bucket'], ['PIC-201', 't201.p'], ['PIC-202', 't201.p']].forEach(function (a) { v.loops[a[0]].v = v.reads[a[1]].v; v.loops[a[0]].q = v.reads[a[1]].q; });
  // SDV-101: the open contact counts; "tripped" is told beside it and stands alone only while the contact is not linked
  var eo = shown('esd_open'), et = shown('esd_tripped'), sdv = v.valves.sdv101; sdv.q = X.esd_open ? q('esd_open') : q('esd_tripped');
  if (eo !== null) { sdv.x = eo ? 1 : 0; sdv.st = eo ? 'open' : 'shut'; } else if (!X.esd_open && et) { sdv.x = 0; sdv.st = 'shut'; }
  if (et) sdv.why = 'tripped';
  var hb = shown('heater_bypass'); if (X.heater_bypass) ['htr_byp', 'htr_in', 'htr_out'].forEach(function (id) { var o = v.valves[id], open = id === 'htr_byp' ? hb : !hb; o.q = q('heater_bypass'); if (hb !== null) { o.x = open ? 1 : 0; o.st = open ? 'open' : 'shut'; } });
  // ── what flows: true, false, or null = no good reading proves it, or two of them contradict each other ──
  function both(a, b) { return a === null ? b : b === null ? a : a === b ? a : null; }
  function put(id, f) { v.lines[id].st = f === null ? 'unknown' : f ? 'flow' : 'still'; }
  function yes(key) { var x = known(key); return x === null ? null : x > 0; }
  var gas = yes('gas_rate'), oil = yes('oil_rate'), water = yes('water_rate'), open = yes('esd_open'), trip = yes('esd_tripped');
  if (!X.esd_open && trip) open = false;
  var rates = gas || oil || water ? true : gas === false && oil === false && water === false ? false : null;
  var stream = open === false ? (rates ? null : false) : yes('esd_open') && trip ? null : rates;          // shut and a rate over 0: the picture repairs neither
  var by = yes('heater_bypass');
  ['wh_esd', 'esd_choke', 'ds_run', 'choke_heater', 'heater_sep'].forEach(function (id) { put(id, stream); });
  ['ck_adj', 'ck_pos'].forEach(function (id) { put(id, stream === false ? false : null); });               // which leg is in service is not measured
  put('heater_in', stream === false || by === true ? false : by === null ? null : stream); put('heater_out', stream === false || by === true ? false : by === null ? null : stream); put('heater_bypass', stream === false || by === false ? false : by === null ? null : stream);
  // a valve alone proves flow only while its meter is not linked at all; valve and meter against each other prove nothing
  function through(valve, meter) { var o = yes(valve), m = yes(meter); if (X[meter]) return m === null ? (o === false ? false : null) : both(o === true ? null : o, m); return o; }
  var g1 = through('pcv_sep', 'gas_rate'), w1 = through('lcv_water', 'water_rate'), o1 = through('lcv_oil', 'oil_rate');
  put('sep_flare', g1); put('sep_water', w1); put('sep_oil', o1);
  var hdr = w1 || o1 ? true : w1 === false && o1 === false ? false : null, xf = yes('pump_running'), pump = yes('p201_running');
  put('hdr_t201', hdr); inlets('hdr_t201', 'in_201', yes('xv201a'), yes('xv201b'), hdr); put('surge_gauge', xf); inlets('surge_gauge', 'in_301', yes('xv301a'), yes('xv301b'), xf); put('pump_export', pump);
  ['out_201a', 'out_201b'].forEach(function (id) { put(id, xf === false ? false : null); }); ['drain_301a', 'drain_301b'].forEach(function (id) { put(id, pump === false ? false : null); });
  function inlets(line, id, a, b, f) { var none = f && a === false && b === false; if (none) put(line, null); put(id + 'a', f === false || (a === false && !none) ? false : a && f ? true : null); put(id + 'b', f === false || (b === false && !none) ? false : b && f ? true : null); }
  // ── flame ──
  var qf = known('flare_rate'); v.flames = { hp: qf > 0.01 ? flameSize(qf) : 0, lp: 0, hpTip: qf > 0.01 ? 'flame' : 'none', lpTip: 'none', pilot: false };
  // ── words: only what a reading says ──
  function says(id, word, key) { v.items[id].words.push(word + (q(key) === 'stale' ? ' ' + QUALITY.stale : '')); }
  if (sdv.st !== 'unknown') says('esd', VALVE_WORD[sdv.st], X.esd_open ? 'esd_open' : 'esd_tripped'); if (sdv.why) says('esd', 'TRIPPED', 'esd_tripped');
  if (hb) says('heater', 'BYPASSED', 'heater_bypass'); if (v.valves.p201.st !== 'unknown') says('pump', VALVE_WORD[v.valves.p201.st], 'p201_running');
  // ── alarms of the live data mark the item of their variable ──
  arr(live.alarms).forEach(function (a, i) {
    if (!a || a.active === false) return; var d = VARS[a.key], st = LEVEL[a.level] || 'warn', tag = String(a.tag || ''), rec = { id: 'live' + i, tag: tag, st: st, item: d ? d.item : null, line: null, msg: String(a.msg || ''), level: String(a.level || ''), read: d ? d.read : null, valve: d ? d.valve : null };
    v.alarms.push(rec); v.tags[tag] = v.tags[tag] ? worse(v.tags[tag], st) : st; if (!d) return;
    var it = v.items[d.item]; it.status = worse(it.status, st); it.alarms.push(rec.id); if (d.valve) v.valves[d.valve].status = worse(v.valves[d.valve].status, st);
  });
  return v;
}

// ═══ 5 What changed ═════════════════════════════════════════════════════
function same(a, b) {
  if (a === b) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return a !== a && b !== b;
  var k, n = 0; for (k in a) { n++; if (!same(a[k], b[k])) return false; } for (k in b) n--; return n === 0;
}
var PARTS = ['items', 'valves', 'lines', 'levels', 'reads', 'trips', 'loops', 'runs'];
// diff(before, now): the ids a picture has to touch; before null = everything. key = build again, sizes = pipe sizes changed
function diff(a, b) {
  var o = { any: false, key: !a || a.key !== b.key || a.src !== b.src, sizes: !a || a.sizes !== b.sizes };
  PARTS.forEach(function (p) { var x = a ? a[p] : NONE, y = b[p], l = [], k; for (k in y) if (!has(x, k) || !same(x[k], y[k])) l.push(k); for (k in x) if (!has(y, k)) l.push(k); o[p] = l; if (l.length) o.any = true; });
  ['flames', 'tags', 'alarms', 'interlocks', 'ranges', 'page'].forEach(function (p) { o[p] = !a || !same(a[p], b[p]); if (o[p]) o.any = true; });
  if (o.key || o.sizes) o.any = true;
  return o;
}

// ═══ 6 Words and numbers ════════════════════════════════════════════════
// Every number goes through fmt(value, category, digits) → text with its unit, the page's own function.
var DASH = '—';
var QUALITY = { good: '', '': '', stale: '(stale)', bad: 'bad', init: 'waiting', none: 'not linked', nodata: 'no data yet' };
var VALVE_WORD = { open: 'OPEN', shut: 'SHUT', opening: 'OPENING', closing: 'CLOSING', held: 'HELD', tripped: 'TRIPPED', failed: 'FAILED', blocked: 'BLOCKED', lowdp: 'TOO LITTLE PRESSURE', lifting: 'LIFTING', seated: 'SEATED', running: 'RUNNING', standby: 'STANDBY', bypassed: 'BYPASSED', unknown: 'NOT MEASURED' };
var DUMP_WORD = { isolate: 'DUMP: CLOSING OFF', bleed: 'DUMP: BLEEDING DOWN', flush: 'DUMP: FLUSHING', equalise: 'DUMP: EQUALISING', reopen: 'DUMP: OPENING UP', held: 'DUMP HELD' };
var LINE_WORD = { flow: 'flowing', still: 'no flow', unknown: 'not measured' };
var UNIT = { pressureSmall60: 'inH2O' };
var FLOWCAT = { gasRate: 1, gasRateSmall: 1, liquidRate: 1, oilRate: 1 };
function small(t) { var m = /^-?(\d+(?:[.,]\d+)?)(\D.*)?$/.exec(t); return m && /^[0.,]+$/.test(m[1]) ? '<' + m[1].slice(0, -1) + '1' + (m[2] || '') : t; }      // "0 BPD" → "<1 BPD"
function timeText(s) { if (!isNum(s)) return DASH; s = Math.round(s); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? h + ' h ' + m + ' min' : m ? m + ' min' + (x ? ' ' + x + ' s' : '') : x + ' s'; }
// decimals of a number: the page gives fewer from 10 and from 100 on; 9.998 is then written as 10.0 and not as 10.00, so that a steady reading keeps its form
function steady(v, cat, fmt) { var a = /^-?10*([.,]0+)(?!\d)/.exec(String(fmt(v, cat))), b = a && /^-?[\d.,]*?(?:[.,](\d{1,2}))?(?![\d.,])/.exec(String(fmt(v * 1.004, cat))), n = b && b[1] ? b[1].length : 0; return a && n < a[1].length - 1 ? n : undefined; }
function numText(v, cat, fmt, digits, on) {
  if (!isNum(v)) return DASH;
  if (cat === 'bean') return String(Math.round(v * 100) / 100) + '/64"'; if (cat === 'time') return timeText(v);
  var t = String(fmt(v, cat, digits === undefined ? steady(v, cat, fmt) : digits)); if (UNIT[cat] && !/[^\d.,\s-]/.test(t)) t += ' ' + UNIT[cat];                // a page function that does not know this quantity yet gives a bare number
  return on && v > 1e-9 ? small(t) : t;                                       // a flow that is on never reads 0
}
// readText(reading, fmt, digits?) → "152 psig", "—", "148 psig (stale)", "bad"
function readText(r, fmt, digits) { if (!r) return ''; var q = QUALITY[r.q] || ''; return r.v === null ? (r.q === 'init' || r.q === 'bad' ? DASH + ' ' + q : DASH) : numText(r.v, r.cat, fmt, digits, FLOWCAT[r.cat] && r.note !== AVG) + (q ? ' ' + q : ''); }
function openText(v, fmt) { if (!v || v.x === null) return DASH; return v.x > 0 && v.x < 0.01 ? '<' + fmt(1, 'percent') : fmt(v.x * 100, 'percent'); }
// valveText(valve, fmt) → "OPEN 49 %", "CLOSING 40 %", "SHUT, by hand", "OPEN <1 %"
function valveText(v, fmt) {
  if (!v) return ''; var w = VALVE_WORD[v.st] || '', x = v.x;
  if (v.st === 'held') w = x > 0 ? 'HELD OPEN' : 'HELD SHUT'; else if (v.st === 'lowdp') w = 'OPEN, TOO LITTLE PRESSURE'; else if (v.st === 'bypassed') w = 'BYPASSED';
  else if ((v.st === 'open' && x !== null && x < 0.995) || v.st === 'opening' || v.st === 'closing') w += ' ' + openText(v, fmt);
  if (v.st === 'unknown' && v.q && QUALITY[v.q]) w = QUALITY[v.q].toUpperCase(); else if (v.q === 'stale') w += ' (stale)';
  return w + (v.why === 'by hand' ? ', by hand' : v.why === 'tripped' && v.st !== 'tripped' ? ', tripped' + (v.cause ? ' by ' + v.cause : '') : v.st === 'tripped' && v.why ? ' by ' + v.why : '');
}
function limitText(t, fmt) { return !t || t.limit === null ? '' : numText(t.limit, t.cat, fmt); }
function tripText(t, fmt) { return t ? numText(t.v, t.vcat, fmt) : ''; }                          // the reading a switch looks at, in the same words as its gauge
function statusText(st) { return COLOURS.states[st] ? COLOURS.states[st].label : ''; }
// loopText(loop, fmt) → "set 150 psig" | "opens 45 %, shuts 20 %" | "opens below the set point"
function loopText(tag, l, fmt) { if (!l) return ''; var d = LOOPS[tag]; if (d.rule === 'below') return l.sp === null ? '' : 'opens below the set point'; if (d.rule === 'snap') return l.opens === null || l.shuts === null ? '' : 'opens ' + fmt(l.opens, 'percent') + ', shuts ' + fmt(l.shuts, 'percent'); return l.sp === null ? '' : 'set ' + fmt(l.sp, 'pressureG'); }

// rows(view, id): the longer list of an item, or of a pipe ('seg:<line>'). Every row {ref, kind, label, v, cat, note, q, …}; rowText gives its text.
var XFER = { surge: 'surge_gauge', surge2: 'surge2_gauge' };                     // the engine has one run for both transfer lines: each tank tells of its own
function row(view, ref, item) {
  var p = ref.slice(0, 2), id = ref.slice(2), x, d;
  if (p === 'v:') { x = view.valves[id]; d = VALVES[id]; return x ? { ref: ref, kind: 'valve', label: (x.tag || (d.name.charAt(0).toUpperCase() + d.name.slice(1))), valve: x, status: x.status } : null; }
  if (p === 't:') { x = view.trips[id]; return x && x.limit !== null ? { ref: ref, kind: 'limit', label: id + (x.does === 'trip' ? ' trip' : x.does === 'relief' ? ' relief' : ' alarm'), v: x.limit, cat: x.cat, note: x.from, q: '', status: view.tags[id] || 'ok' } : null; }
  if (p === 'c:') { x = view.loops[id]; return x ? { ref: ref, kind: 'loop', label: id, loop: x, tag: id, status: 'ok' } : null; }
  if (p === 'r:') { x = view.runs[id]; if (x && XFER[item] && view.lines[XFER[item]].st !== 'flow') x = { no: x.no, lines: [XFER[item]], nps: x.nps, sch: x.sch, vel: null, limit: null, pct: null, dP: null, status: 'ok', hyd: false };
    return x ? { ref: ref, kind: 'run', label: 'Line speed', run: x, status: x.status } : null; }
  if (ref === 'w:') return null;
  x = view.reads[ref]; return x ? { ref: ref, kind: 'read', label: x.label || READS[ref].label, v: x.v, cat: x.cat, note: x.note, q: x.q, status: 'ok' } : null;
}
function rows(view, id) {
  var out = [];
  if (id.slice(0, 4) === 'seg:') {
    var l = view.lines[id.slice(4)], r = l && l.run ? view.runs[l.run] : null; if (!l) return out;
    out.push({ ref: id, kind: 'word', label: COLOURS.services[l.service].label, word: LINE_WORD[l.st], status: l.status });
    if (l.vel !== null) out.push({ ref: id, kind: 'read', label: 'Speed', v: l.vel, cat: 'velocity', note: '', q: '', status: l.status });
    if (r) { var on = l.st === 'flow'; if (on && r.pct !== null) out.push({ ref: id, kind: 'read', label: 'Share of the speed limit', v: r.pct, cat: 'percent', note: '', q: '', status: l.status }); if (on && r.dP !== null) out.push({ ref: id, kind: 'read', label: 'Pressure drop', v: r.dP, cat: 'pressure', note: '', q: '', status: 'ok' }); if (r.nps !== null) out.push({ ref: id, kind: 'word', label: 'Pipe', word: sizeText(r), status: 'ok' }); }
    if (l.hyd) out.push({ ref: id, kind: 'word', label: 'Hydrates', word: 'can form here', status: 'hyd' });
    return out;
  }
  var it = view.items[id], d = ITEMS[id]; if (!it || it.draw === 'absent') return out;
  if (it.draw === 'out') { out.push({ ref: id, kind: 'word', label: 'Taken out', word: it.to === 'gravity' ? 'drains by gravity' : it.to ? 'flow goes to: ' + it.to : 'nothing arrives here', status: it.status }); if (id === 'separator') d.rows.forEach(function (q) { var x = row(view, q, id); if (x) out.push(x); }); return out; }
  d.rows.forEach(function (q) { if (q === 'w:') it.words.forEach(function (w) { out.push({ ref: q, kind: 'word', label: 'State', word: w, status: it.status }); }); else { var x = row(view, q, id); if (x) out.push(x); } });
  return out;
}
function sizeText(r) { return r && r.nps !== null ? r.nps + '"' + (r.sch !== null ? ' Sch ' + r.sch : '') : ''; }
function rowText(r, fmt) {
  if (!r) return ''; if (r.kind === 'word') return r.word; if (r.kind === 'valve') return valveText(r.valve, fmt); if (r.kind === 'loop') return loopText(r.tag, r.loop, fmt);
  if (r.kind === 'run') return r.run.vel === null ? DASH : fmt(r.run.vel, 'velocity') + ', ' + fmt(r.run.pct, 'percent') + ' of the limit';
  return readText(r, fmt) + (r.note ? ' (' + r.note + ')' : '') + (r.v === null && r.q === 'none' ? ' not linked' : '');
}
// actions(view, id): the buttons of an item. A label says what the button does, never how the valve stands. After a trip the ESD button takes the trip back
// ({type: 'esd-reset'}); valves.sdv101.act stays null then, so that a tap on the valve itself does nothing
function actions(view, id) {
  var out = [], legs = {}; Object.keys(view.valves).forEach(function (k) {
    var v = view.valves[k], a = v.act, t = ''; if (VALVES[k].item !== id) return; if (k === 'sdv101' && !a && view.src === 'sim' && (v.why === 'tripped' || v.why === 'by hand')) a = { type: 'esd-reset' }; if (!a) return;
    if (a.type === 'esd-trip') t = 'Trip ESD'; else if (a.type === 'esd-reset') t = 'Reset ESD'; else if (a.type === 'dump') t = 'Dump sand';
    else if (a.type === 'ckleg') { if (legs[a.leg]) return; legs[a.leg] = 1; t = 'Change to the ' + (a.leg === 'adj' ? 'adjustable' : 'positive') + ' leg'; }
    else t = (v.st === 'open' || v.st === 'opening' ? 'Shut ' : 'Open ') + v.tag;
    out.push({ valve: k, label: t, act: a });
  });
  return out;
}
// say(view, ref, fmt): one spoken line for an item, 'v:<valve>', 'line:<line>' or 'lvl:<level>', the same words as the picture
function say(view, ref, fmt) {
  var id, x;
  if (ref.slice(0, 2) === 'v:') { id = ref.slice(2); x = view.valves[id]; if (!x) return ''; return (x.tag ? x.tag + ', ' : '') + VALVES[id].name + ', ' + (x.sim ? valveText(x, fmt).toLowerCase() : 'not simulated') + (x.status !== 'ok' ? ', ' + statusText(x.status).toLowerCase() : ''); }
  if (ref.slice(0, 5) === 'line:') { id = ref.slice(5); x = view.lines[id]; return x ? LINES[id].name + ', ' + COLOURS.services[x.service].label.toLowerCase() + ', ' + LINE_WORD[x.st] + (x.status !== 'ok' ? ', ' + statusText(x.status).toLowerCase() : '') : ''; }
  if (ref.slice(0, 4) === 'lvl:') { id = ref.slice(4); x = view.levels[id]; return x ? LEVELS[id].name + ', ' + readText(view.reads[LEVELS[id].read], fmt) : ''; }
  x = view.items[ref]; if (!x || x.draw === 'absent') return '';
  var p = [x.tag, x.name]; if (x.draw === 'out') p.push(x.to ? 'taken out, flow goes to ' + x.to : 'taken out');
  else { ITEMS[ref].main.forEach(function (q) { var r = row(view, q, ref); if (r) p.push(r.kind === 'valve' ? rowText(r, fmt).toLowerCase() : r.label.charAt(0).toLowerCase() + r.label.slice(1) + ' ' + rowText(r, fmt)); }); if (view.src !== 'sim' && !x.linked) p.push(view.src === 'none' ? 'no data yet' : 'not linked'); }
  if (x.status !== 'ok') p.push(statusText(x.status).toLowerCase());
  return p.join(', ');
}

// ═══ 7 A state for demos and tests, in the engine's shape. Never shown in place of missing data. ═══
function sampleState() {
  function node(tag, P, T, o) { var n = { tag: tag, P: P, T: T, th: 40, hyd: false }; for (var k in o) n[k] = o[k]; return n; }
  function side(tag, xv, cap, f, w, inl, suc, fill, draw) { return { tag: tag, valveTag: xv, cap_bbl: cap, h: f * 10, frac: f, hW: w * 10, fracW: w, Vo_bbl: (f - w) * cap, Vo_stb: (f - w) * cap, Vw_bbl: w * cap, inlet: inl, suction: suc, fill_bpd: fill, draw_bpd: draw, T: 140, pos: inl ? 1 : 0, moving: false, hold: false }; }
  function tk(tag, xv, f, w, st, inl, fill) { return { tag: tag, valveTag: xv, D: 9, H: 8, cap_bbl: 100, h: f * 8, frac: f, hW: w * 8, fracW: w, Vo_bbl: (f - w) * 100, Vo_stb: (f - w) * 100, Vw_bbl: w * 100, T: 135, state: st, stateSince: 0, inlet: inl, drain_bpd: 0, switchFrac: 0.9, lahh: 0.97, fill_bpd: fill, pos: inl ? 1 : 0, moving: false, hold: false, hh: false, avail: !inl }; }
  function ln(q, vel, on, id) { return { q: q, frac: q ? 1 : 0, vel: vel, ID_in: id, active: on, unit: '', phase: '' }; }
  function sg(id, from, to, nps, vel, p, dP, P0, T0) { return { id: id, from: from, to: to, label: id, phase: 'multi', nps: nps, sch: '40', ID: nps === '4' ? 4.026 : nps === '3' ? 3.068 : 6.065, L: 100, vel: vel, ve: vel / p * 100, vPct: p, vSt: 'OK', dP: dP, P0: P0, Pout: P0 - dP, T0: T0, Tout: T0, hydR: false, flowing: true }; }
  function xfer(tag, on, q, suc) { return { tag: tag, on: on, tripped: false, failed: false, blocked: false, q_bpd: q, design_bpd: 3800, suction: suc, trip: null, tripMsg: '', canReset: false, resetBlock: '', starved: false, T: 140, mode: 'pressure', x: on ? 1 : 0, dP_psi: 20, dPdesign_psi: 20, Cv: 18, sg: 0.85, lowDP: false, dest: 'gauge', inRig: true }; }
  function tank(tag, n, inRig, P, a, b, t, bpv, blk) { var o = { tag: tag, inRig: inRig, D: 6, H: 12, cap_bbl: 100, P: P, SP: 25, SPeff: 25, T: 140, psh: 32, pshh: 40, mawp: 50, h: 5, frac: (a.frac + b.frac) / 2, hW: 1, fracW: 0.07, Vo_bbl: 37, Vo_stb: 36, Vw_bbl: 7, flash_mscfd: 20, tFull_s: null, gas_scf: 900,
    bpv: { tag: bpv, u: 0 }, blanket: { tag: blk, u: inRig && n === 1 ? 0.14 : 0, held: false }, psv: { tag: 'PSV-20' + n, lifting: false }, lsll: 0.05, lsl: 0.25, lsh: 0.7, lshh: 0.9, comps: [a, b], suction: 'B', blocked: false, auto: { on: n === 1, sp: 0.8, hyst: 0.1 }, strokeS: 6, wellStream: false, transfer: t }; return o; }
  var t201 = xfer('LCV-201', true, 3650, 'B'), s1 = tank('T-201', 1, true, 23.7, side('T-201A', 'XV-201A', 50, 0.38, 0.06, true, false, 0, 0), side('T-201B', 'XV-201B', 50, 0.5, 0.08, false, true, 0, 3650), t201, 'PCV-201', 'PCV-202'),
    s2 = tank('T-202', 2, false, 25, side('T-202A', 'XV-202A', 50, 0, 0, false, false, 0, 0), side('T-202B', 'XV-202B', 50, 0, 0, false, true, 0, 0), xfer('LCV-202', false, 0, 'B'), 'PCV-203', 'PCV-204');
  s1.pump = t201; s2.route = 'surge'; s2.share = 0; s2.compartments = 2; s2.divert = { on: true, sp: 0.8, hyst: 0.1 }; s2.fill = [true, false]; s2.valveTag = 'XV-202A/B'; s2.inlet = false; s2.pos = 0; s2.moving = false; s2.fill_bpd = 0; s2.Ph = 25; s2.psv.Cv = 0;
  var off = { heater: '', separator: '', surge: '', gauge: '', pump: '', flare: '', esd: '', choke: '', desander: 'CK-101', surge2: 'T-201', heaterChoke: 'H-101' };
  function dv(tag, lsll, lsl, lsh, lshh) { return { tag: tag, mode: 'snap', cmd: 0, x: 0, q_bpd: 0, Cv: 20, lsll: lsll, lsl: lsl, lsh: lsh, lshh: lshh }; }
  return { v: 1, t: 120, clock: '00:02:00', speed: 10, running: true, mode: 'steady', flowSeq: 1, flowTs: 0, geomVersion: 1, alarmVersion: 0, f: 1, fInst: 1,
    inputs: { Pwh: 3000, Twh: 180, Qg: 10, Qo: 1000, Qw: 200, SGg: 0.7, API: 35, bean: 32, Cd: 0.85, bypass: false, Psep: 150, Thtr: 150, bean2: null, ck2Pos: null }, fluid: { API: 35, SGo: 0.85, SGg: 0.7 },
    esd: { tag: 'SDV-101', travel: 1, open: true, moving: false, tripped: false, manual: false, cause: null, causeMsg: '', tripT: null, canReset: false, blocking: [] },
    nodes: { wellhead: node('WH-101', 3000, 180), esd: node('SDV-101', 3000, 180), choke: node('CK-101', 157, 126, { Pin: 3000, regime: 'Critical', bean: 32, flowLimited: false, QmaxMMscfd: 10.7, dTjt: 54, leg: 'adj', beanAdj: 32, beanFix: 24 }),
      heater: node('H-101', 151, 150, { Tin: 126, bypass: false, dutyMMBtuHr: 0.6, firing: 1 }), separator: node('V-101', 149, 150), flare: { tag: 'FS-401', P: 5, Pline: 148, T: 145, qMMscfd: 10, flame: 1, qHP_mmscfd: 10, qLP_mmscfd: 0, Plp_psig: 1 },
      surge: { tag: 'T-201', P: 23.7, T: 140 }, gauge: { tag: 'T-301', P: 0, T: 135 }, desander: { tag: 'DS-101', P: 3000, Pin: 3000, dP: 0, T: 180, Tout: 180, Tacc: 60, th: 40, hyd: false }, surge2: { P: 25, T: 60 },
      heaterChoke: { tag: 'CK-102', inRig: false, active: false, bypassed: false, P: 157, Pin: 157, T: 126, Tin: 126, th: 40, hyd: false, dTjt: 0, regime: '', bean: 0, pos: 'inlet', flowLimited: false, limiter: '', QmaxMMscfd: 0, designP_psig: 1440, note: '' } },
    segs: [sg('wh_esd', 'wellhead', 'esd', '4', 8, 30, 0.2, 3000, 180), sg('esd_choke', 'esd', 'choke', '4', 8, 30, 0.5, 3000, 180), sg('choke_heater', 'choke', 'heater', '6', 55, 52, 1.9, 157, 126), sg('heater_sep', 'heater', 'separator', '6', 59, 54, 1, 151, 150), sg('sep_flare', 'separator', 'flare', '6', 59, 41, 1.7, 149, 150), sg('surge_gauge', 'surge', 'gauge', '3', 4.6, 46, 1.1, 23.7, 140)],
    lines: { wh_esd: ln(10, 8, true, 4.026), esd_choke: ln(10, 8, true, 4.026), choke_heater: ln(10, 55, true, 6.065), heater_sep: ln(10, 59, true, 6.065), sep_flare: ln(10, 59, true, 6.065), sep_water: ln(0, 0, false, 3.068), sep_oil: ln(0, 0, false, 3.068), surge_gauge: ln(3650, 4.6, true, 3.068),
      surge_vent: ln(0, 0, false, 2.067), blanket: ln(0.02, 9, true, 1.049), gauge_drain: ln(0, 0, false, 3.068), gauge_vent: ln(0.01, 0, true, 0), psv_sep: ln(0, 0, false, 2.067), psv_surge: ln(0, 0, false, 1.049), sep_surge2: ln(0, 0, false, 3.068), surge2_gauge: ln(0, 0, false, 3.068), surge2_vent: ln(0, 0, false, 2.067),
      blanket2: ln(0, 0, false, 1.049), psv_surge2: ln(0, 0, false, 1.049), ds_dump: ln(0, 0, false, 2.067), lp_flare: ln(0, 0, false, 3.068), sepby_surge: ln(0, 0, false, 6.065) },
    sep: { tag: 'V-101', D: 3, R: 1.5, Lss: 10, xWeir: 7.5, hWeir: 1.65, xWeirFrac: 0.75, hWeirFrac: 0.55, headDepth: 0.75, vol_bbl: 13, P: 149, SP: 150, SPeff: 150, T: 150, psh: 165, pshh: 180, psl: 120, mawp: 1440, lahhTotal: 0.7, pcv: { tag: 'PCV-101', u: 0.5, Cv: 200 }, psv: { tag: 'PSV-101', lifting: false },
      c1: { hW: 0.8, hL: 1.7, fracW: 0.27, fracL: 0.56, Vw_bbl: 2, Vo_bbl: 3, Vo_stb: 2.9 }, bucket: { hW: 0, h: 1, fracW: 0, frac: 0.34, Vw_bbl: 0, Vo_bbl: 1, Vo_stb: 0.9 }, overWeir_bpd: 1290, weirHead_in: 0.5, carryOver: false, blowby: false, gasVol_ft3: 40, gas_scf: 400,
      oilDump: dv('LCV-102', 0.08, 0.2, 0.45, 0.52), waterDump: dv('LCV-101', 0.05, 0.15, 0.35, 0.5), gasIn_mmscfd: 10, gasOut_mmscfd: 10, liqIn_bpd: 1250, tRes_min: 8 },
    surge: s1, surge2: s2,
    gauge: { tag: 'T-301', active: 0, count: 2, tanks: [tk('T-301A', 'XV-301A', 0.35, 0.07, 'filling', true, 3650), tk('T-301B', 'XV-301B', 0, 0, 'ready', false, 0)], batches: [], blocked: false, auto: { on: false, sp: 0.9, hyst: 0.1 }, strokeS: 6, mf: { v: 0, n: 0, tankOil_stb: 0, meterOil_stb: 0, hours: 0, factor: null, twaRate_stbd: null, last: null }, allowInterrupt: false, lshhReset: 0.9,
      pump: { tag: 'P-201', inRig: true, mode: 'pump', on: false, failed: false, q_bpd: 0, design_bpd: 7500, dest: 'export', suction: 'gauge' } },
    rigup: { esd: true, choke: true, heater: true, separator: true, surge: true, gauge: true, pump: true, flare: true, desander: false, surge2: false, heaterChoke: false, full: true, sig: '11111111000', notes: [], extras: [], refused: '', v: 1, routing: 'chain', dest: 'surge', routes: off },
    cum: { oilIn_stb: 1.4, waterIn_bbl: 0.3, gasIn_mmscf: 0.014, flare_mmscf: 0.014, flash_mscf: 0, gaugeFlash_mscf: 0, gaugeVent_mscf: 0, vacBreak_scf: 0, gaugeOil_stb: 0, gaugeWater_bbl: 0, drainedOil_stb: 0, drainedWater_bbl: 0, liquidToFlareOil_stb: 0, liquidToFlareWater_bbl: 0, spillOil_stb: 0, spillWater_bbl: 0,
      toLine_gas_mscf: 0, toLine_oil_stb: 0, toLine_water_bbl: 0, toVent_gas_mscf: 0, lpGas_mscf: 0, toSurge_gas_mscf: 0, toSurge_oil_stb: 0, toSurge_water_bbl: 0 },
    rates: { gas_mmscfd: 10, oil_stbd: 1000, water_bpd: 200, oilMeter_stbd: 1000, waterMeter_bpd: 200, gor_scf_stb: 10016, bsw_pct: 16.7, tank_stbd: null, shrink_pct: null, separated: true, gor1_scf_stb: 10000, gor2_scf_stb: 16, gorTot_scf_stb: 10016, lpGas_mscfd: 16 },
    lp: { on: true, to: 'lp', tag: 'FT-201', lineTag: 'LP flare line', nps: 3, sch: 40, ID_in: 3.068, L_ft: 150, q_mscfd: 0, meter_mscfd: 16, meterType: 'usm', unc_txt: '', turndown_txt: '', lowCut_fts: 0.3, belowCut: false, P_in_psig: 0.2, P0_psig: 0.2, dP_psi: 0, vel_fts: 0, ve_fts: 300, vPct: 0, mach: 0, vSt: 'OK', sources: { t201: 0, t202: 0, psv: 0 }, psvIn: false, note: '' },
    alarms: [], alarmLog: [], faults: {}, health: { substeps: 1, lagging: false, droppedSimSec: 0, massErr: { oil: 0, water: 0, gas: 0, sand: 0 }, flowInvalid: false, dumpCycles: { oil: 0, water: 0 }, clampSimSec: 0, achievedSpeed: null, speedLag: false },
    desander: { tag: 'DS-101', inRig: false, bypass: false, bypassTag: 'HV-104', Pin: 3000, Pout: 3000, dP_psi: 0, dPclean_psi: 0, dPexp_psi: 0, dPdesign_psi: 0, T: 180, Tout: 180, vIn_fts: 0, rate: 'none', gvf: 0, rhoMix: 0, carrier: 'liquid', mu_cp: 0, d50c_um: 0, eff: 0, effClean: 0,
      sand: { in_lbd: 0, capt_lbd: 0, out_lbd: 0, acc_lb: 0, acc_frac: 0, cap_lb: 900, buf_lb: 0, buf_frac: 0, bufCap_lb: 0, lah: 0.8, lahh: 0.95 }, dump: { tag: 'XV-103', phase: 'idle', heldFrom: '', phaseT_s: 0, left_s: 0, open: false, Pacc: 0, count: 0, lastT: null, failed: false, failMsg: '' }, auto: { on: false, sp: 0.8, blocked: false },
      rating_psi: 10000, sithp_psi: 3300, sithpEst: true, ratingOK: true, tempMax_F: 250, tempOK: true },
    sand: { on: false, pptb: 0, lbPerMMscf: 0, d50_um: 0, sigmaG: 0, in_lbd: 0, toChoke_lbd: 0, flowback: { on: false, W0_lbph: 0, tau_h: 0, t_h: 0, d50_um: 0, sigmaG: 0 }, choke: { Up_fts: 0, C2: 0, erosion_mpy: 0, erosion_mild: 0, band: 'none', warn_mild: 0, high_mild: 0, loss_mil: 0 }, sep: { lb: 0, ft3: 0, frac: 0 }, cum: { in_lb: 0, capt_lb: 0, toChoke_lb: 0, toSep_lb: 0, toFlare_lb: 0, dumped_lb: 0, toSurge_lb: 0 } },
    sepBy: { dest: 'surge', P_psig: 150, P0_psig: 5, active: false, vent: false, note: '', recv: '', gasCap_mmscfd: null, gasCap1_mmscfd: 0, gasCap2_mmscfd: 0 },
    cushion: { on: false, phase: 'off', V_bbl: 0, SG: 0, q_set_bpd: 0, q_bpd: 0, qcap_bpd: 0, WHPtgt_psig: 0, column_ft: 0, Vleft_bbl: 0, recovered_bbl: 0, fUnload: 0, wJT: 0, dutyCapped: false, tBreak: null, out: { flare: 0, line: 0, sep: 0, surge: 0 } } };
}

G.WTS_simRig = {
  version: VERSION, view: view, diff: diff, rows: rows, actions: actions, sampleState: sampleState,
  readText: readText, numText: numText, valveText: valveText, openText: openText, tripText: tripText, limitText: limitText, loopText: loopText, statusText: statusText, rowText: rowText, sizeText: sizeText, timeText: timeText, say: say,
  scaleAt: scaleAt, scaleColour: scaleColour, scaleKey: scaleKey, steady: steady, flameSize: flameSize,
  COLOURS: freeze(COLOURS), SHOWN: freeze({ quality: QUALITY, valve: VALVE_WORD, line: LINE_WORD }),
  TABLE: freeze({ items: ITEMS, nodes: NODES, lines: LINES, runs: RUN_IDS.concat('lp_flare'), valves: VALVES, levels: LEVELS, reads: READS, trips: TRIPS, tripAlarms: TRIP_IDS, loops: LOOPS, instruments: INSTRUMENTS, flags: FLAGS, tagOf: TAG_OF, vars: VARS, keyOrder: KEY9 })
};
})();
// === SELF-TEST ===
(function () {
  var G = (typeof window !== 'undefined') ? window : globalThis, R = G.WTS_simRig, bad = [];
  function ok(c, t) { if (!c) bad.push(t); }
  var v = R.view(R.sampleState()), n = R.view(null);
  ok(v.key === '111111000|lp', 'key ' + v.key); ok(v.lines.sep_flare.st === 'flow' && v.lines.sep_oil.st === 'still', 'lines'); ok(v.valves.sdv101.st === 'open', 'SDV-101');
  ok(Object.keys(n.reads).every(function (k) { return n.reads[k].v === null; }), 'no data, no number'); ok(!R.diff(v, R.view(R.sampleState())).any, 'diff');
  if (bad.length) console.error('[40-calc-simrig] self-test failed: ' + bad.join('; ')); else console.log('[40-calc-simrig] self-test ok');
})();
