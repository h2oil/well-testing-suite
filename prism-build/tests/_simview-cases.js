// _simview-cases.js — frozen test list for the new pictures of the well test simulator (contract chapter 4): 32 rig-ups (R), 22 states (S), 16 faults (F).
//   CASES   how to set the engine for each case: page inputs that differ from the defaults, rig-up switches that differ, then the engine calls
//   EXPECT  what must come out of WTS_simRig.view for each case. Worked out BY HAND from the engine rules (31-wts-sim.js, contract 2.3 to 2.9) and
//           from the engine's own numbers at that moment (its state object), never copied from the rig view. Do not regenerate it from the code under test.
//   open / flowFor / start / play   the runs: the page's own calcWTS makes the flow, seed 12345, steady start, speed 10
// Pinned by hash in simrig-cases.test.js (SRC1). A change needs a reason in the commit that names the case.
'use strict';
const VERSION = 'simview-cases-2';
const adv = (s, t, dt) => { dt = dt || 1; for (let i = 0; i < t / dt; i++) s.advance(dt); };

const SAND = { wts_sandPptb: '10' };
const LOW = { wts_Qg: '0.1', wts_Qo: '300', wts_Qw: '60', wts_bean: '16' };              // a rate the tank valves can pass with V-101 out
const fault = (id, before, after, o) => (s, W) => { adv(s, before); s.setFault(id, true); if (o) o(s); adv(s, after); };
const CASES = [
  // ── rig-ups ──
  { id: 'R01', name: 'Default', rig: {} },
  { id: 'R02', name: 'Heater bypassed on the form', inp: { wts_bypass: '1' }, rig: {} },
  { id: 'R03', name: 'H-101 out', rig: { heater: false } },
  { id: 'R04', name: 'V-101 out, to T-201, low rate (flows)', inp: Object.assign({ wts_sepByDest: 'surge' }, LOW), rig: { separator: false } },
  { id: 'R05', name: 'V-101 out, to T-201, default rate (trips)', inp: { wts_sepByDest: 'surge' }, rig: { separator: false } },
  { id: 'R06', name: 'V-101 out, to the burner', inp: { wts_sepByDest: 'flare' }, rig: { separator: false } },
  { id: 'R07', name: 'V-101 out, to the production line', inp: { wts_sepByDest: 'line', wts_sepByP: '300' }, rig: { separator: false } },
  { id: 'R08', name: 'V-101 and FS-401 out, production line', inp: { wts_sepByDest: 'line' }, rig: { separator: false, flare: false } },
  { id: 'R09', name: 'V-101 and FS-401 out, to T-201, low rate', inp: Object.assign({ wts_sepByDest: 'surge' }, LOW), rig: { separator: false, flare: false } },
  { id: 'R10', name: 'H-101 and V-101 out, to the burner', inp: { wts_sepByDest: 'flare' }, rig: { heater: false, separator: false } },
  { id: 'R11', name: 'T-201 out', rig: { surge: false } },
  { id: 'R12', name: 'T-201 out, T-202 in', rig: { surge: false, surge2: true } },
  { id: 'R13', name: 'V-101 and T-201 out, T-202 in, low rate', inp: Object.assign({ wts_sepByDest: 'surge' }, LOW), rig: { separator: false, surge: false, surge2: true } },
  { id: 'R14', name: 'T-301 out (P-201 as booster)', rig: { gauge: false } },
  { id: 'R15', name: 'T-301 and P-201 out', rig: { gauge: false, pump: false } },
  { id: 'R16', name: 'T-301 out, both surge tanks in, route both', rig: { gauge: false, surge2: true }, go: (s, W) => { s.setSurgeRoute('both'); adv(s, 600); } },
  { id: 'R17', name: 'T-201 and T-301 out, T-202 in', rig: { surge: false, gauge: false, surge2: true } },
  { id: 'R18', name: 'T-201 and T-301 out', rig: { surge: false, gauge: false } },
  { id: 'R19', name: 'P-201 out (gravity drain)', rig: { pump: false } },
  { id: 'R20', name: 'FS-401 out', rig: { flare: false } },
  { id: 'R21', name: 'DS-101 in, sand on', inp: SAND, rig: { desander: true }, go: (s, W) => adv(s, 3600, 10) },
  { id: 'R22', name: 'DS-101 in, bypassed', inp: SAND, rig: { desander: true }, go: (s, W) => { s.setDesander(W({ bypass: true })); adv(s, 60); } },
  { id: 'R23', name: 'T-202 in, on standby', rig: { surge2: true } },
  { id: 'R24', name: 'T-202 in, route both', rig: { surge2: true }, go: (s, W) => { s.setSurgeRoute('both'); adv(s, 600); } },
  { id: 'R25', name: 'T-202 in, route T-202', rig: { surge2: true }, go: (s, W) => { s.setSurgeRoute('surge2'); adv(s, 600); } },
  { id: 'R26', name: 'CK-102 in, on the heater inlet', rig: { heaterChoke: true } },
  { id: 'R27', name: 'CK-102 in, between the coil passes', inp: { wts_ck2Pos: 'midcoil' }, rig: { heaterChoke: true } },
  { id: 'R28', name: 'CK-102 in, heater bypassed', inp: { wts_bypass: '1' }, rig: { heaterChoke: true } },
  { id: 'R29', name: 'Positive leg of CK-101 in service', inp: { wts_ckLeg: 'fixed' }, rig: {} },
  { id: 'R30', name: 'All three optional items in', inp: SAND, rig: { desander: true, surge2: true, heaterChoke: true } },
  { id: 'R31', name: 'All that can go is out, production line', inp: { wts_sepByDest: 'line' }, rig: { heater: false, separator: false, surge: false, gauge: false, pump: false, flare: false } },
  { id: 'R32', name: 'Changed while running: T-201 out for 60 s, then in again', rig: {}, go: (s, W) => { adv(s, 60); s.setRigup(W({ surge: false })); adv(s, 60); s.setRigup(W({ surge: true })); adv(s, 60); } },
  // ── states ──
  { id: 'S01', name: 'Start from empty', rig: {}, go: (s, W) => { s.reset('empty'); adv(s, 20); } },
  { id: 'S02', name: 'SDV-101 closing', rig: {}, go: (s, W) => { adv(s, 60); s.tripESD('manual'); adv(s, 3); } },
  { id: 'S03', name: 'Closed by hand, 30 min later', rig: {}, go: (s, W) => { adv(s, 60); s.tripESD('manual'); adv(s, 1800, 5); } },
  { id: 'S04', name: 'SDV-101 opening again after the reset', rig: {}, go: (s, W) => { adv(s, 60); s.tripESD('manual'); adv(s, 60); s.resetESD(); adv(s, 7); } },
  { id: 'S05', name: 'Both T-201 inlets shut', rig: {}, go: (s, W) => { s.setAutoDivert('surge', false); s.setValve('surge', 0, false); s.setValve('surge', 1, false); adv(s, 120); } },
  { id: 'S06', name: 'Both T-301 inlets shut', rig: {}, go: (s, W) => { s.setAutoDivert('gauge', false); s.setValve('gauge', 0, false); s.setValve('gauge', 1, false); adv(s, 120); } },
  { id: 'S07', name: 'XV-201B travelling (stroke 6 s)', rig: {}, go: (s, W) => { adv(s, 60); s.setValve('surge', 1, true); adv(s, 3); } },
  { id: 'S08', name: 'XV-201A shut by hand, held open until B is open', rig: {}, go: (s, W) => { adv(s, 60); s.setValve('surge', 1, true); s.setValve('surge', 0, false); adv(s, 3); } },
  { id: 'S09', name: 'T-301 filled to LSHH-301: LCV-201 tripped', rig: {}, go: (s, W) => { s.setAutoDivert('gauge', false); s.setFault('surgePumpFail', true); s.setValve('gauge', 1, false); for (let i = 0; i < 4000 && !s.getState().surge.transfer.tripped; i++) s.advance(10); adv(s, 30); } },
  { id: 'S10', name: 'T-301 settling, then draining through P-201', rig: {}, go: (s, W) => { for (let i = 0; i < 6000; i++) { s.advance(10); if (s.getState().gauge.tanks.some((t) => t.state === 'draining')) break; } adv(s, 60); } },
  { id: 'S11', name: 'Cold well: hydrate risk at CK-101', inp: { wts_Twh: '60' }, rig: {} },
  { id: 'S12', name: 'High rate: lines over the velocity limit', inp: { wts_Qg: '18', wts_bean: '48' }, rig: {} },
  { id: 'S13', name: 'Bean too small for the rate: CK-101 limits', inp: { wts_Qg: '20' }, rig: {} },
  { id: 'S14', name: 'CK-102 small: the pair limits, PAH-102', inp: { wts_bean2: '16' }, rig: { heaterChoke: true } },
  { id: 'S15', name: 'Dry gas: no oil, no water (GOR and BS&W are null)', inp: { wts_Qo: '0', wts_Qw: '0' }, rig: {} },
  { id: 'S16', name: 'No gas', inp: { wts_Qg: '0' }, rig: {} },
  { id: 'S17', name: 'Cushion unloading', rig: {}, go: (s, W) => { adv(s, 30); s.startCushion(W({ V_bbl: 50 })); adv(s, 600); } },
  { id: 'S18', name: 'Dump of DS-101 running (bleed)', inp: SAND, rig: { desander: true }, go: (s, W) => { adv(s, 3600, 10); s.dumpDesander('start'); adv(s, 120); } },
  { id: 'S19', name: 'Dump held by an ESD', inp: SAND, rig: { desander: true }, go: (s, W) => { adv(s, 3600, 10); s.dumpDesander('start'); adv(s, 400); s.tripESD('manual'); adv(s, 10); } },
  { id: 'S20', name: 'Paused', rig: {}, go: (s, W) => { adv(s, 60); s.pause(); } },
  { id: 'S21', name: 'Inputs invalid: the last valid flow is held', rig: {}, go: (s, W) => { adv(s, 60); s.setFlow(null); adv(s, 10); } },
  { id: 'S22', name: 'LCV-201 open with too little pressure (surge set to 0 psig)', inp: { wts_Psurge: '0' }, rig: {}, go: (s, W) => adv(s, 900) },
  // ── faults (switched on after 20 min of steady running) ──
  { id: 'F01', name: 'PCV-101 stuck closed', rig: {}, go: fault('pcvStuckClosed', 1200, 7200) },
  { id: 'F02', name: 'PCV-101 stuck open', rig: {}, go: fault('pcvStuckOpen', 1200, 7200) },
  { id: 'F03', name: 'LCV-102 stuck open', rig: {}, go: fault('oilDumpStuckOpen', 1200, 7200) },
  { id: 'F04', name: 'LCV-102 stuck closed', rig: {}, go: fault('oilDumpStuckClosed', 1200, 7200) },
  { id: 'F05', name: 'LCV-101 stuck closed', rig: {}, go: fault('waterDumpStuckClosed', 1200, 7200) },
  { id: 'F06', name: 'P-201 failed', rig: {}, go: fault('surgePumpFail', 1200, 14400) },
  { id: 'F07', name: 'Slug flow', rig: {}, go: fault('slugging', 1200, 7200) },
  { id: 'F08', name: 'LCV-201 stuck closed', rig: {}, go: fault('xferStuckClosed', 1200, 7200) },
  { id: 'F09', name: 'DS-101 liner plugged', inp: SAND, rig: { desander: true }, go: fault('desanderPlugged', 1200, 3600) },
  { id: 'F10', name: 'DS-101 liner washed out', inp: SAND, rig: { desander: true }, go: fault('desanderWashout', 1200, 3600) },
  { id: 'F11', name: 'XV-103 stuck closed (a dump is started)', inp: SAND, rig: { desander: true }, go: fault('desanderDumpStuck', 1200, 3600, (s, W) => s.dumpDesander('start')) },
  { id: 'F12', name: 'DS-101 isolation passing (a dump is started)', inp: SAND, rig: { desander: true }, go: fault('desanderIsoPassing', 1200, 3600, (s, W) => s.dumpDesander('start')) },
  { id: 'F13', name: 'HV-104 passing', inp: SAND, rig: { desander: true }, go: fault('desanderBypassPassing', 1200, 3600) },
  { id: 'F14', name: 'Sand flow-back', rig: { desander: true }, go: fault('sandFlowback', 1200, 21600) },
  { id: 'F15', name: 'LCV-202 stuck closed, route T-202', rig: { surge2: true }, go: (s, W) => { s.setSurgeRoute('surge2'); fault('xfer2StuckClosed', 1200, 7200)(s, W); } },
  { id: 'F16', name: 'PCV-203 stuck closed, route T-202', rig: { surge2: true }, go: (s, W) => { s.setSurgeRoute('surge2'); fault('bpv2StuckClosed', 1200, 3600)(s, W); } },
];
// ── what must be seen ──
// Notation. Every list is written against the DEFAULT SPREAD (case R01), which stands here in full:
const WELL = 'wh_esd esd_choke ds_run ck_adj choke_heater heater_in heater_out heater_sep sep_flare';     // the way of the well stream and of the separator gas
const BYP = 'wh_esd esd_choke ds_run ck_adj choke_heater heater_bypass heater_sep sep_flare';             // the same past H-101
const IN201 = 'wh_esd esd_choke ds_run ck_adj choke_heater heater_in heater_out sep_bypass';              // V-101 out, through H-101
const XFER = 'surge_gauge out_201b gauge_vent in_301a';                                                   // LCV-201 empties T-201B into T-301A
const L201 = 'hdr_t201 in_201a in_201b out_201a out_201b blanket surge_vent psv_surge surge_gauge';       // the pipes that go with T-201 …
const L202 = 'hdr_t202 in_202a in_202b out_202a out_202b blanket2 surge2_vent psv_surge2 surge2_gauge';   // … T-202
const L301 = 'in_301a in_301b drain_301a drain_301b gauge_vent';                                          // … T-301
const LDS = 'ds_in ds_out ds_dump', LSEP = 'heater_sep sep_flare psv_sep sep_water sep_oil';              // … DS-101 and V-101
const BASE = {
  lines: 'wh_esd esd_choke ds_run ck_adj ck_pos choke_heater heater_in heater_bypass heater_out ' + LSEP + ' ' + L201 + ' lp_flare ' + L301 + ' pump_export',
  valves: { sdv101: 'open 100', ck_adj: 'open', ck_g1: 'open', ck_g2: 'open', ck_pos: 'shut', ck_g3: 'shut', ck_g4: 'shut', htr_in: 'open', htr_out: 'open', htr_byp: 'shut', pcv101: 'open 50', lcv101: 'shut', lcv102: 'shut', psv101: 'seated',
    xv201a: 'open', xv201b: 'shut', sv201a: 'shut', sv201b: 'open', lcv201: 'open 100', pcv201: 'shut', pcv202: 'open 14', psv201: 'seated', xv301a: 'open', xv301b: 'shut', drain_a: 'shut', drain_b: 'shut', p201: 'standby',
    lmv: 'open', umv: 'open', wing: 'open', killwing: 'shut', swab: 'shut', pump_chk: 'open' },
  words: { esd: 'OPEN', choke: 'ADJUSTABLE LEG, CRITICAL', surge: 'INTO SIDE A, OUT OF SIDE B, AUTO', gauge: 'A FILLING, B READY', pump: 'STANDBY', lp: 'TO THE LP TIP' }
};
// Valves that go with an item: when it is not in the spread they are not there either (PCV-202 and PCV-204 also go with V-101, whose gas they pass).
const VALVES_OF = { heater: 'htr_in htr_out', separator: 'pcv101 lcv101 lcv102 psv101 pcv202 pcv204', surge: 'xv201a xv201b sv201a sv201b lcv201 pcv201 pcv202 psv201', gauge: 'xv301a xv301b drain_a drain_b', pump: 'p201 pump_chk' };
// One entry: key = the scene key; out = item > receiver as the engine names it; add, drop = pipes against the default spread; flow = every pipe that flows,
// all others are still; valves = what differs from the default line-up (percent only where a control valve has it); lv = level / water in percent, one decimal, from
// the engine's state; st = items that are not normal; marks = pipes over the limit; vs = valves with a mark; hyd = ❄; al = alarm ids; words = what differs;
// tips = HP tip, LP tip; on = switches in alarm; cause = the switch that shut the well in; nul = readings that must be "—"; lim = limits that must be printed.
const T0 = 't301b 0/0';
const DUMP60 = 'v101 56.3/26.2 bucket 33.0/0 t201a 36.6/5.6 t201b 54.8/8.8 t301a 32.6/6.4 ' + T0;         // one minute after the start: LCV-102 is dumping
const FLOW60 = WELL + ' sep_oil hdr_t201 in_201a surge_vent lp_flare ' + XFER;
const V63 = 'v101 56.4/26.3 bucket 30.8/0 t201a 36.9/5.6 t201b 54.5/8.8 t301a 32.7/6.4 ' + T0;
const SHUTIN = { esd: 'SHUT, TRIPPED', choke: 'ADJUSTABLE LEG, NO FLOW', flare: 'PILOT' };
const DEAD = { sdv101: 'shut', pcv101: 'shut', lcv201: 'shut', pcv202: 'shut' };                           // shut in for a long time: every control valve has shut too
const EXPECT = {
  R01: { key: '111111000|lp', flow: WELL + ' blanket ' + XFER, lv: 'v101 56.4/27.5 bucket 33.7/0 t201a 38.3/5.6 t201b 49.6/8.0 t301a 35.2/6.8 ' + T0, tips: 'flame pilot' },
  R02: { key: '111111000|lp', flow: BYP + ' blanket ' + XFER, valves: { htr_in: 'shut', htr_out: 'shut', htr_byp: 'open', pcv202: 'open 12' }, lv: 'v101 56.4/27.5 bucket 33.4/0 t201a 38.3/5.7 t201b 49.7/8.1 t301a 35.1/6.8 ' + T0, words: { heater: 'BYPASSED' }, tips: 'flame pilot', gone: 'htr.duty htr.fire htr.sp' },
  R03: { key: '011111000|lp', out: 'heater>V-101', drop: 'heater_in heater_out', flow: BYP + ' blanket ' + XFER, valves: { htr_byp: 'open', pcv202: 'open 8' }, lv: 'v101 56.4/27.5 bucket 32.1/0 t201a 38.4/5.6 t201b 49.7/8.0 t301a 35.1/6.8 ' + T0, tips: 'flame pilot' },
  R04: { key: '101111000|surge|lp', out: 'separator>T-201', drop: LSEP + ' blanket', add: 'sep_bypass', flow: IN201 + ' hdr_t201 in_201a surge_vent lp_flare ' + XFER, valves: { pcv201: 'open 95' }, lv: 't201a 36.0/5.7 t201b 56.8/9.0 t301a 31.6/6.3 ' + T0,
    words: { surge: 'WHOLE WELL STREAM, INTO SIDE A, OUT OF SIDE B, AUTO' }, tips: 'pilot flame' },
  R05: { key: '101111000|surge|lp', out: 'separator>T-201', drop: LSEP + ' blanket', add: 'sep_bypass', flow: 'surge_vent lp_flare ' + XFER, valves: { sdv101: 'shut', pcv201: 'open 100' }, lv: 't201a 35.2/5.7 t201b 46.9/7.5 t301a 36.6/7.1 ' + T0,
    st: { esd: 'alarm', separator: 'warn', surge: 'alarm' }, vs: { sdv101: 'alarm', pcv201: 'warn', psv201: 'warn' }, al: 'ESD_TRIPPED PSH_SURGE SEPBY_PSV_CAP SEPBY_SURGE_CAP', on: 'PAH-201', cause: 'PSHH-201',
    words: { esd: 'SHUT, TRIPPED', choke: 'ADJUSTABLE LEG, NO FLOW', surge: 'WHOLE WELL STREAM, INTO SIDE A, OUT OF SIDE B, AUTO' }, tips: 'pilot flame' },
  R06: { key: '101111000|flare|lp', out: 'separator>burner / flare line', drop: LSEP + ' blanket hdr_t201', add: 'sep_bypass', flow: IN201 + ' ' + XFER, lv: 't201a 35.0/5.6 t201b 49.9/8.0 t301a 35.0/6.8 ' + T0,
    marks: { choke_heater: 'warn', heater_out: 'alarm', sep_bypass: 'alarm' }, al: 'VEL_heater_sep VEL_sep_flare VEL_choke_heater', tips: 'flame pilot', runs: { choke_heater: 97, heater_sep: 113, sep_flare: 120 } },
  R07: { key: '101111000|line|lp', out: 'separator>production line', drop: LSEP + ' blanket hdr_t201', add: 'sep_bypass', flow: IN201 + ' ' + XFER, valves: { nrv501: 'open', xv501: 'open' }, lv: 't201a 35.0/5.6 t201b 49.9/8.0 t301a 35.0/6.8 ' + T0, words: { flare: 'PILOT' }, tips: 'pilot pilot', reads: { 'byp.p0': 300 } },
  R08: { key: '101110000|line|vent', out: 'separator>production line flare>vent', drop: LSEP + ' blanket hdr_t201', add: 'sep_bypass', flow: IN201 + ' ' + XFER, valves: { nrv501: 'open', xv501: 'open' }, lv: 't201a 35.0/5.6 t201b 49.9/8.0 t301a 35.0/6.8 ' + T0, words: { lp: 'TO THE VENT' }, tips: 'none none', reads: { 'byp.p0': 150 } },
  R09: { key: '101110000|surge|vent', out: 'separator>T-201 flare>vent', drop: LSEP + ' blanket', add: 'sep_bypass', flow: IN201 + ' hdr_t201 in_201a surge_vent lp_flare ' + XFER, valves: { pcv201: 'open 95' }, lv: 't201a 36.0/5.7 t201b 56.8/9.0 t301a 31.6/6.3 ' + T0,
    st: { flare: 'warn' }, al: 'SEPBY_VENT', words: { surge: 'WHOLE WELL STREAM, INTO SIDE A, OUT OF SIDE B, AUTO', lp: 'TO THE VENT' }, tips: 'none none' },
  R10: { key: '001111000|flare|lp', out: 'heater>burner / flare line separator>burner / flare line', drop: LSEP + ' blanket hdr_t201 heater_in heater_out', add: 'sep_bypass', flow: 'wh_esd esd_choke ds_run ck_adj choke_heater heater_bypass sep_bypass ' + XFER, valves: { htr_byp: 'open' }, lv: 't201a 35.0/5.6 t201b 50.0/8.0 t301a 35.0/6.8 ' + T0,
    marks: { choke_heater: 'warn', heater_bypass: 'alarm', sep_bypass: 'alarm' }, al: 'VEL_heater_sep VEL_sep_flare VEL_choke_heater', tips: 'flame pilot', runs: { choke_heater: 97, heater_sep: 113, sep_flare: 120 } },
  R11: { key: '110111000', out: 'surge>T-301', drop: L201 + ' lp_flare', add: 'hdr_next', flow: WELL, valves: { pcv101: 'open 51' }, lv: 'v101 56.4/27.5 bucket 35.0/0 t301a 31.6/6.0 ' + T0, tips: 'flame none' },
  R12: { key: '110111010|lp', out: 'surge>T-202', drop: L201, add: L202, flow: WELL + ' surge2_vent lp_flare', valves: { pcv101: 'open 51', xv202a: 'open', xv202b: 'shut', sv202a: 'shut', sv202b: 'open', lcv202: 'shut', pcv203: 'open 100', pcv204: 'shut', psv202: 'seated' }, lv: 'v101 56.4/27.5 bucket 33.5/0 t202a 3.3/0 t202b 0/0 t301a 30.0/6.0 ' + T0,
    words: { surge2: 'INTO SIDE A, OUT OF SIDE B, AUTO' }, tips: 'flame flame' },
  R13: { key: '100111010|surge|lp', out: 'separator>T-202 surge>T-202', drop: LSEP + ' ' + L201, add: 'sep_bypass hdr_t202 in_202a in_202b out_202a out_202b surge2_vent psv_surge2 surge2_gauge', flow: IN201 + ' hdr_t202 in_202a surge2_vent lp_flare', valves: { xv202a: 'open', xv202b: 'shut', sv202a: 'shut', sv202b: 'open', lcv202: 'shut', pcv203: 'open 100', psv202: 'seated' },
    lv: 't202a 1.0/0.2 t202b 0/0 t301a 30.0/6.0 ' + T0, words: { surge2: 'WHOLE WELL STREAM, INTO SIDE A, OUT OF SIDE B, AUTO' }, tips: 'pilot flame' },
  R14: { key: '111011000|lp', out: 'gauge>P-201 → export', drop: L301, flow: WELL + ' blanket surge_gauge out_201b pump_export', valves: { pcv202: 'open 44', p201: 'running' }, lv: 'v101 56.4/27.5 bucket 33.8/0 t201a 38.3/5.6 t201b 44.0/7.1', words: { pump: 'RUNNING, BOOSTER' }, tips: 'flame pilot' },
  R15: { key: '111001000|lp', out: 'gauge>export / burner line pump>', drop: L301 + ' pump_export', flow: WELL + ' blanket surge_gauge out_201b', valves: { pcv101: 'open 51', pcv202: 'open 18' }, lv: 'v101 56.4/27.5 bucket 33.8/0 t201a 38.3/5.6 t201b 48.8/7.8', tips: 'flame pilot' },
  R16: { key: '111011010|lp', out: 'gauge>P-201 → export', drop: L301, add: L202, flow: WELL + ' sep_water hdr_t201 hdr_t202 in_201a in_202a surge_vent surge2_vent lp_flare', valves: { lcv101: 'open 100', lcv201: 'shut', pcv201: 'open 7', pcv202: 'shut', xv202a: 'open', xv202b: 'shut', sv202a: 'shut', sv202b: 'open', lcv202: 'shut', pcv203: 'open 5', pcv204: 'shut', psv202: 'seated' },
    lv: 'v101 55.8/29.9 bucket 28.4/0 t201a 44.3/6.4 t201b 25.0/4.0 t202a 8.5/0.9 t202b 0/0', words: { surge2: 'INTO SIDE A, OUT OF SIDE B, AUTO', pump: 'STANDBY, BOOSTER' }, tips: 'flame flame' },
  R17: { key: '110011010|lp', out: 'surge>T-202 gauge>P-201 → export', drop: L201 + ' ' + L301, add: L202, flow: WELL + ' surge2_vent lp_flare', valves: { pcv101: 'open 51', xv202a: 'open', xv202b: 'shut', sv202a: 'shut', sv202b: 'open', lcv202: 'shut', pcv203: 'open 100', pcv204: 'shut', psv202: 'seated' },
    lv: 'v101 56.4/27.5 bucket 33.5/0 t202a 3.3/0 t202b 0/0', words: { surge2: 'INTO SIDE A, OUT OF SIDE B, AUTO', pump: 'STANDBY, BOOSTER' }, tips: 'flame flame' },
  R18: { key: '110001000', out: 'surge>export / burner line gauge>export / burner line pump>', drop: L201 + ' lp_flare ' + L301 + ' pump_export', add: 'hdr_next', flow: WELL, valves: { pcv101: 'open 51' }, lv: 'v101 56.4/27.5 bucket 35.0/0', tips: 'flame none' },
  R19: { key: '111101000|lp', out: 'pump>gravity', drop: 'pump_export', flow: WELL + ' blanket ' + XFER, valves: { pcv101: 'open 51' }, lv: 'v101 56.4/27.5 bucket 33.8/0 t201a 38.3/5.6 t201b 49.6/8.0 t301a 35.2/6.8 ' + T0, tips: 'flame pilot' },
  R20: { key: '111110000|vent', out: 'flare>export + vent', flow: WELL + ' blanket ' + XFER, valves: { pcv101: 'open 51' }, lv: 'v101 56.4/27.5 bucket 33.8/0 t201a 38.3/5.6 t201b 49.6/8.0 t301a 35.2/6.8 ' + T0, words: { lp: 'TO THE VENT' }, tips: 'none none' },
  R21: { key: '111111100|lp', add: LDS, flow: 'wh_esd esd_choke ds_in ds_out ck_adj choke_heater heater_in heater_out heater_sep sep_flare blanket ' + XFER, valves: { ds_g1: 'open', ds_g2: 'open', hv104: 'shut', xv103: 'shut', pcv202: 'open 1' }, lv: 'v101 56.4/21.0 bucket 29.2/0 t201a 28.3/3.6 t201b 67.5/13.3 t301a 81.2/14.0 ds101 0.1 ' + T0, tips: 'flame pilot' },
  R22: { key: '111111100|lp', add: LDS, flow: FLOW60, valves: { ds_g1: 'shut', ds_g2: 'shut', hv104: 'open', xv103: 'shut', pcv101: 'open 49', lcv102: 'open 100', pcv201: 'open 14', pcv202: 'shut' }, lv: DUMP60 + ' ds101 0', st: { choke: 'warn' }, vs: { ck_adj: 'warn', ck_pos: 'warn' }, al: 'SAND_CHOKE', words: { desander: 'BYPASSED' }, tips: 'flame flame' },
  R23: { key: '111111010|lp', add: L202, flow: WELL + ' blanket ' + XFER, valves: { pcv101: 'open 51', xv202a: 'shut', xv202b: 'shut', sv202a: 'shut', sv202b: 'open', lcv202: 'shut', pcv203: 'shut', pcv204: 'shut', psv202: 'seated' }, lv: 'v101 56.4/27.5 bucket 33.8/0 t201a 38.3/5.6 t201b 49.6/8.0 t202a 0/0 t202b 0/0 t301a 35.2/6.8 ' + T0,
    words: { surge2: 'STANDBY, OUT OF SIDE B, AUTO' }, tips: 'flame pilot' },
  R24: { key: '111111010|lp', add: L202, flow: WELL + ' sep_water hdr_t201 hdr_t202 in_201a in_202a surge2_vent lp_flare', valves: { lcv101: 'open 100', lcv201: 'shut', pcv202: 'shut', xv202a: 'open', xv202b: 'shut', sv202a: 'shut', sv202b: 'open', lcv202: 'shut', pcv203: 'open 5', pcv204: 'shut', psv202: 'seated' },
    lv: 'v101 55.8/29.9 bucket 28.4/0 t201a 44.4/6.5 t201b 25.0/4.0 t202a 8.4/0.8 t202b 0/0 t301a 47.4/8.8 ' + T0, words: { surge2: 'INTO SIDE A, OUT OF SIDE B, AUTO' }, tips: 'flame flame' },
  R25: { key: '111111010|lp', add: L202, flow: WELL + ' sep_water hdr_t202 in_202a blanket surge2_vent lp_flare', valves: { lcv101: 'open 100', xv201a: 'shut', lcv201: 'shut', pcv202: 'open 1', xv202a: 'open', xv202b: 'shut', sv202a: 'shut', sv202b: 'open', lcv202: 'shut', pcv203: 'open 6', pcv204: 'shut', psv202: 'seated' },
    lv: 'v101 55.8/29.9 bucket 28.2/0 t201a 35.0/5.6 t201b 25.0/4.0 t202a 17.9/1.7 t202b 0/0 t301a 47.4/8.8 ' + T0, words: { surge: 'STANDBY, OUT OF SIDE B, AUTO', surge2: 'INTO SIDE A, OUT OF SIDE B, AUTO' }, tips: 'flame flame' },
  R26: { key: '111111001|lp', flow: WELL + ' blanket ' + XFER, valves: { pcv101: 'open 51', ck102: 'open' }, lv: 'v101 56.4/27.5 bucket 33.8/0 t201a 38.3/5.6 t201b 49.6/8.0 t301a 35.2/6.8 ' + T0, words: { heaterChoke: 'CRITICAL' }, name: 'Heater inlet choke', tips: 'flame pilot', reads: { 'ck2.pin': 854, 'ck.pout': 854 } },
  R27: { key: '111111001|lp', flow: WELL + ' blanket ' + XFER, valves: { pcv101: 'open 51', ck102: 'open' }, lv: 'v101 56.4/27.5 bucket 33.8/0 t201a 38.3/5.6 t201b 49.6/8.0 t301a 35.2/6.8 ' + T0, words: { heaterChoke: 'CRITICAL' }, name: 'Heater choke, between the coil passes', tips: 'flame pilot', reads: { 'ck2.pin': 854, 'ck.pout': 854 } },
  R28: { key: '111111001|lp', flow: BYP + ' blanket ' + XFER, valves: { pcv101: 'open 51', ck102: 'bypassed', htr_in: 'shut', htr_out: 'shut', htr_byp: 'open', pcv202: 'open 12' }, lv: 'v101 56.4/27.5 bucket 33.4/0 t201a 38.3/5.7 t201b 49.7/8.1 t301a 35.1/6.8 ' + T0, words: { heaterChoke: 'BYPASSED', heater: 'BYPASSED' }, tips: 'flame pilot', gone: 'ck2.pin ck2.pout ck2.t htr.duty' },
  R29: { key: '111111000|lp', flow: 'wh_esd esd_choke ds_run ck_pos choke_heater heater_in heater_out heater_sep sep_flare ' + XFER, valves: { ck_adj: 'shut', ck_g1: 'shut', ck_g2: 'shut', ck_pos: 'open', ck_g3: 'open', ck_g4: 'open', pcv101: 'open 51', pcv202: 'shut' }, lv: 'v101 56.2/27.1 bucket 28.2/0 t201a 38.3/5.6 t201b 51.1/8.2 t301a 34.4/6.7 ' + T0,
    st: { choke: 'alarm' }, vs: { ck_adj: 'alarm', ck_pos: 'alarm' }, al: 'CHOKE_LIMIT', words: { choke: 'POSITIVE LEG, CRITICAL, LIMITED' }, tips: 'flame pilot', reads: { 'ck.bean': 24, 'ck.other': 32, 'ck.max': 8.5 } },
  R30: { key: '111111111|lp', add: LDS + ' ' + L202, flow: 'wh_esd esd_choke ds_in ds_out ck_adj choke_heater heater_in heater_out heater_sep sep_flare blanket ' + XFER, valves: { pcv101: 'open 51', ck102: 'open', ds_g1: 'open', ds_g2: 'open', hv104: 'shut', xv103: 'shut', xv202a: 'shut', xv202b: 'shut', sv202a: 'shut', sv202b: 'open', lcv202: 'shut', pcv203: 'shut', pcv204: 'shut', psv202: 'seated' },
    lv: 'v101 56.4/27.5 bucket 33.8/0 t201a 38.3/5.6 t201b 49.6/8.0 t202a 0/0 t202b 0/0 t301a 35.2/6.8 ds101 0 ' + T0, words: { heaterChoke: 'CRITICAL', surge2: 'STANDBY, OUT OF SIDE B, AUTO' }, tips: 'flame pilot' },
  R31: { key: '000000000|line', out: 'heater>production line separator>production line surge> gauge>export / burner line pump> flare>vent', drop: LSEP + ' ' + L201 + ' lp_flare ' + L301 + ' pump_export heater_in heater_out', add: 'sep_bypass', flow: 'wh_esd esd_choke ds_run ck_adj choke_heater heater_bypass sep_bypass',
    valves: { htr_byp: 'open', nrv501: 'open', xv501: 'open' }, lv: '', tips: 'none none' },
  R32: { key: '111111000|lp', flow: FLOW60, valves: { pcv101: 'open 49', lcv102: 'open 100', pcv201: 'open 36', pcv202: 'shut' }, lv: 'v101 56.3/28.7 bucket 27.7/0 t201a 39.0/5.6 t201b 49.7/8.0 t301a 36.0/6.8 ' + T0, tips: 'flame flame' },

  S01: { key: '111111000|lp', flow: WELL + ' blanket', valves: { pcv101: 'open 21', lcv201: 'shut', pcv202: 'open 100' }, lv: 'v101 3.4/1.0 bucket 0/0 t201a 0/0 t201b 0/0 t301a 0/0 ' + T0, tips: 'flame pilot', nul: 'gor bsw' },
  S02: { key: '111111000|lp', flow: FLOW60, valves: { sdv101: 'closing 40', pcv101: 'open 49', lcv102: 'open 100', pcv201: 'open 23', pcv202: 'shut' }, lv: V63, st: { esd: 'warn' }, vs: { sdv101: 'warn' }, al: 'ESD_MANUAL', words: { esd: 'CLOSING, BY HAND' }, tips: 'flame flame' },
  S03: { key: '111111000|lp', flow: '', valves: DEAD, lv: 'v101 54.5/26.3 bucket 20.4/0 t201a 38.0/5.6 t201b 24.9/4.0 t301a 47.3/8.8 ' + T0, st: { esd: 'warn' }, vs: { sdv101: 'warn' }, al: 'ESD_MANUAL', words: { esd: 'SHUT, BY HAND', choke: 'ADJUSTABLE LEG, NO FLOW', flare: 'PILOT' }, tips: 'pilot pilot', reads: { 'FT-102': 56, 'FT-101': 9 } },
  S04: { key: '111111000|lp', flow: WELL + ' blanket ' + XFER, valves: { sdv101: 'opening 47', pcv202: 'open 25' }, lv: 'v101 55.6/26.4 bucket 20.8/0 t201a 38.1/5.6 t201b 49.0/7.9 t301a 35.5/6.9 ' + T0, words: { esd: 'OPENING' }, tips: 'flame pilot' },
  S05: { key: '111111000|lp', flow: XFER, valves: { sdv101: 'shut', pcv101: 'shut', lcv102: 'open 100', xv201a: 'shut', pcv202: 'shut' }, lv: 'v101 55.5/26.5 bucket 55.5/0 t201a 35.0/5.6 t201b 49.8/8.0 t301a 35.1/6.8 ' + T0,
    st: { esd: 'alarm', separator: 'alarm', surge: 'alarm' }, vs: { sdv101: 'alarm', xv201a: 'alarm', xv201b: 'alarm' }, al: 'ESD_TRIPPED LSHH_SEP SURGE_BLOCKED LSH_SEP', on: 'LSHH-102 LAH-102', cause: 'LSHH-102', lim: { 'LAH-102': 48, 'LSHH-102': 52 }, words: Object.assign({ surge: 'INLETS SHUT, OUT OF SIDE B' }, SHUTIN), tips: 'pilot pilot' },
  S06: { key: '111111000|lp', flow: WELL, valves: { pcv101: 'open 51', lcv201: 'blocked', pcv202: 'shut', xv301a: 'shut' }, lv: 'v101 56.4/27.5 bucket 33.7/0 t201a 38.3/5.6 t201b 59.5/9.6 t301a 30.3/6.0 ' + T0, st: { surge: 'alarm' }, vs: { lcv201: 'alarm' }, al: 'PUMP_BLOCKED', words: { gauge: 'A SETTLING, B READY, INLETS SHUT' }, tips: 'flame pilot' },
  S07: { key: '111111000|lp', flow: FLOW60 + ' in_201b', valves: { xv201b: 'opening 50', pcv101: 'open 49', lcv102: 'open 100', pcv201: 'open 23', pcv202: 'shut' }, lv: 'v101 56.4/26.3 bucket 30.8/0 t201a 36.9/5.6 t201b 54.6/8.8 t301a 32.7/6.4 ' + T0, words: { surge: 'INTO SIDES A AND B, OUT OF SIDE B, AUTO' }, tips: 'flame flame' },
  S08: { key: '111111000|lp', flow: FLOW60 + ' in_201b', valves: { xv201a: 'held 100', xv201b: 'opening 50', pcv101: 'open 49', lcv102: 'open 100', pcv201: 'open 23', pcv202: 'shut' }, lv: 'v101 56.4/26.3 bucket 30.8/0 t201a 36.9/5.6 t201b 54.6/8.8 t301a 32.7/6.4 ' + T0, words: { surge: 'INTO SIDES A AND B, OUT OF SIDE B, AUTO' }, tips: 'flame flame' },
  S09: { key: '111111000|lp', flow: WELL + ' blanket', valves: { pcv101: 'open 51', lcv201: 'tripped LSHH-301', pcv202: 'open 7', xv301a: 'shut', drain_a: 'open', p201: 'failed' }, lv: 'v101 56.3/21.9 bucket 44.8/0 t201a 25.0/2.7 t201b 75.6/16.0 t301a 89.5/15.8 t301b 97.0/14.9',
    st: { surge: 'alarm', gauge: 'alarm', pump: 'alarm' }, vs: { lcv201: 'alarm', p201: 'alarm' }, al: 'LSHH_GT PUMP_FAIL LAH_GT PUMP_BLOCKED', on: 'LSHH-301 LAH-301', latched: 'LSHH-301', from: { 'LSHH-301': 'T-301B', 'LAH-301': 'T-301B' }, lim: { 'LSHH-301': 97, 'LAH-301': 90 },
    words: { gauge: 'A DRAINING, B SETTLING, B HIGH-HIGH, INLETS SHUT', pump: 'FAILED' }, tips: 'flame pilot' },
  S10: { key: '111111000|lp', flow: WELL + ' sep_water hdr_t201 in_201a surge_vent lp_flare drain_301a pump_export', valves: { lcv101: 'open 100', lcv201: 'shut', pcv201: 'open 10', pcv202: 'shut', xv301a: 'shut', xv301b: 'open', drain_a: 'open', p201: 'running' }, lv: 'v101 55.6/24.8 bucket 22.9/0 t201a 53.9/6.8 t201b 25.0/4.9 t301a 84.9/14.9 t301b 12.1/2.4',
    words: { gauge: 'A DRAINING, B FILLING', pump: 'RUNNING' }, tips: 'flame flame' },
  S11: { key: '111111000|lp', flow: WELL + ' blanket ' + XFER, lv: 'v101 56.4/27.5 bucket 33.7/0 t201a 38.3/5.6 t201b 49.6/8.0 t301a 35.2/6.8 ' + T0, st: { wellhead: 'hyd', esd: 'hyd', choke: 'hyd' }, vs: { sdv101: 'hyd', ck_adj: 'hyd', ck_pos: 'hyd' }, hyd: 'wellhead esd choke', cold: 'wh_esd esd_choke choke_heater', al: 'HYD_choke HYD_esd HYD_wellhead', tips: 'flame pilot' },
  S12: { key: '111111000|lp', flow: WELL + ' blanket ' + XFER, lv: 'v101 56.4/27.5 bucket 33.7/0 t201a 38.3/5.6 t201b 49.6/8.0 t301a 35.2/6.8 ' + T0, marks: { choke_heater: 'warn', heater_sep: 'warn' }, al: 'VEL_choke_heater VEL_heater_sep', tips: 'flame pilot', runs: { choke_heater: 82, heater_sep: 88, sep_flare: 74 }, reads: { 'ck.bean': 48 } },
  S13: { key: '111111000|lp', flow: WELL + ' ' + XFER, valves: { pcv202: 'shut' }, lv: 'v101 56.1/26.9 bucket 24.5/0 t201a 38.3/5.6 t201b 52.1/8.4 t301a 33.9/6.6 ' + T0, st: { choke: 'alarm' }, vs: { ck_adj: 'alarm', ck_pos: 'alarm' }, marks: { sep_flare: 'warn' }, al: 'CHOKE_LIMIT VEL_sep_flare', words: { choke: 'ADJUSTABLE LEG, CRITICAL, LIMITED' }, tips: 'flame pilot', runs: { sep_flare: 83 } },
  S14: { key: '111111001|lp', flow: FLOW60, valves: { ck102: 'open', lcv102: 'open 100', pcv201: 'open 20', pcv202: 'shut' }, lv: 'v101 55.7/26.2 bucket 31.4/0 t201a 36.9/5.6 t201b 56.1/9.0 t301a 31.9/6.3 ' + T0, st: { heaterChoke: 'alarm', choke: 'warn' }, vs: { ck102: 'alarm', ck_adj: 'warn', ck_pos: 'warn' }, al: 'CHOKE2_LIMIT CK1_SUBCRIT PAH_CK2', on: 'PAH-102', lim: { 'PAH-102': 1296 },
    words: { choke: 'ADJUSTABLE LEG, SUBCRITICAL', heaterChoke: 'CRITICAL, LIMITED' }, tips: 'flame flame' },
  S15: { key: '111111000|lp', flow: WELL + ' ' + XFER, valves: { pcv202: 'shut' }, lv: 'v101 55.0/25.0 bucket 32.5/0 t201a 35.0/7.0 t201b 58.6/11.7 t301a 30.7/6.1 ' + T0, tips: 'flame pilot', nul: 'gor bsw', reads: { 'FT-102': 0, 'FT-101': 0 } },
  S16: { key: '111111000|lp', flow: 'blanket ' + XFER, valves: { pcv101: 'shut', pcv202: 'open 15' }, lv: 'v101 56.4/27.5 bucket 33.6/0 t201a 38.4/5.6 t201b 49.5/7.9 t301a 35.2/6.8 ' + T0, words: { choke: 'ADJUSTABLE LEG, NO FLOW', flare: 'PILOT' }, tips: 'pilot pilot' },
  S17: { key: '111111000|lp', flow: WELL + ' sep_water hdr_t201 in_201a surge_vent lp_flare', valves: { pcv101: 'open 3', lcv101: 'open 100', lcv201: 'shut', pcv201: 'open 10', pcv202: 'shut' }, lv: 'v101 55.9/55.0 bucket 34.4/23.4 t201a 56.4/17.2 t201b 25.0/4.0 t301a 47.4/8.8 ' + T0, st: { separator: 'alarm' }, vs: { lcv101: 'warn' }, al: 'ISHH_SEP CUSH_DUMP CARRYOVER', on: 'LAHH-101', lim: { 'LAHH-101': 50 },
    words: { wellhead: 'CUSHION UNLOADING', separator: 'WATER OVER THE WEIR' }, tips: 'flame flame', reads: { 'wh.cushion': 39.9 }, service: { heater_sep: 'cushion', sep_flare: 'gas' } },
  S18: { key: '111111100|lp', add: LDS, flow: 'wh_esd esd_choke ds_in ds_out ck_adj choke_heater heater_in heater_out heater_sep sep_flare blanket ' + XFER, valves: { ds_g1: 'open', ds_g2: 'open', hv104: 'shut', xv103: 'shut', pcv202: 'open 5' }, lv: 'v101 56.4/23.6 bucket 31.2/0 t201a 31.6/3.6 t201b 57.1/11.2 t301a 86.3/15.1 ds101 0.1 ' + T0,
    words: { desander: 'DUMP: BLEEDING DOWN' }, tips: 'flame pilot', reads: { 'ds.left': 923 } },
  S19: { key: '111111100|lp', add: LDS, flow: 'sep_oil hdr_t201 in_201a blanket surge_gauge out_201b gauge_vent in_301b', valves: { sdv101: 'shut', ds_g1: 'open', ds_g2: 'open', hv104: 'shut', xv103: 'held', pcv101: 'shut', lcv102: 'open 100', pcv202: 'open 17', xv301a: 'shut', xv301b: 'open' }, lv: 'v101 55.9/29.3 bucket 40.3/0 t201a 38.8/3.6 t201b 32.8/6.4 t301a 90.2/15.8 t301b 8.2/1.6 ds101 0.1',
    st: { esd: 'warn' }, vs: { sdv101: 'warn' }, al: 'ESD_MANUAL', words: { esd: 'SHUT, BY HAND', choke: 'ADJUSTABLE LEG, NO FLOW', desander: 'DUMP HELD', gauge: 'A SETTLING, B FILLING', flare: 'PILOT' }, tips: 'pilot pilot' },
  S20: { key: '111111000|lp', flow: FLOW60, valves: { pcv101: 'open 49', lcv102: 'open 100', pcv201: 'open 14', pcv202: 'shut' }, lv: DUMP60, tips: 'flame flame', page: { running: false } },
  S21: { key: '111111000|lp', flow: FLOW60, valves: { pcv101: 'open 49', lcv102: 'open 100', pcv201: 'open 41', pcv202: 'shut' }, lv: 'v101 56.4/26.5 bucket 25.4/0 t201a 37.6/5.6 t201b 53.9/8.7 t301a 33.0/6.5 ' + T0, tips: 'flame flame', page: { invalid: true } },
  S22: { key: '111111000|lp', flow: WELL + ' sep_oil hdr_t201 in_201a surge_vent lp_flare', valves: { pcv101: 'open 49', lcv102: 'open 100', lcv201: 'lowdp 100', pcv201: 'open 100', pcv202: 'shut' }, lv: 'v101 56.4/16.7 bucket 42.1/0 t201a 60.1/11.6 t201b 51.2/8.2 t301a 34.3/6.7 ' + T0, st: { surge: 'warn' }, vs: { lcv201: 'warn' }, al: 'XFER_LOW_DP', tips: 'flame flame' },

  F01: { key: '111111000|lp', flow: 'blanket', valves: { sdv101: 'shut', pcv101: 'shut', lcv201: 'shut', pcv202: 'open 0.16' }, lv: 'v101 54.0/23.6 bucket 38.2/0 t201a 68.9/11.5 t201b 24.7/4.0 t301a 46.9/8.8 ' + T0, st: { esd: 'alarm', separator: 'alarm' }, vs: { sdv101: 'alarm' }, al: 'ESD_TRIPPED PSHH_SEP PSH_SEP', on: 'PSHH-101 PAH-101', cause: 'PSHH-101', lim: { 'PSHH-101': 180, 'PAH-101': 165 },
    words: SHUTIN, tips: 'pilot pilot', nul: 'gor bsw', first: 'ESD_TRIPPED PSHH_SEP PSH_SEP' },
  F02: { key: '111111000|lp', flow: WELL + ' sep_water hdr_t201 in_201a', valves: { pcv101: 'open 100', lcv101: 'open 100', lcv201: 'shut', pcv202: 'shut', xv301a: 'shut', xv301b: 'open' }, lv: 'v101 55.9/30.3 bucket 38.4/0 t201a 55.0/6.4 t201b 25.0/4.5 t301a 2.0/0.3 t301b 67.1/11.8', st: { separator: 'warn' }, al: 'PSL_SEP', on: 'PAL-101', lim: { 'PAL-101': 120 }, words: { gauge: 'A READY, B FILLING' }, tips: 'flame pilot', first: 'PSL_SEP' },
  F03: { key: '111111000|lp', flow: '', valves: Object.assign({}, DEAD, { lcv102: 'open 100' }), lv: 'v101 54.1/24.8 bucket 0/0 t201a 72.9/11.5 t201b 24.7/4.0 t301a 46.9/8.8 ' + T0, st: { esd: 'alarm' }, vs: { sdv101: 'alarm' }, al: 'ESD_TRIPPED', cause: 'PSHH-201', words: SHUTIN, tips: 'pilot pilot', nul: 'gor bsw', first: 'LSLL_SEP GAS_BLOWBY PSH_SURGE ESD_TRIPPED PSHH_SURGE PSV_SURGE VEL_LP' },
  F04: { key: '111111000|lp', flow: '', valves: DEAD, lv: 'v101 54.5/25.0 bucket 54.2/0 t201a 68.9/11.5 t201b 24.7/4.0 t301a 46.9/8.8 ' + T0, st: { esd: 'alarm', separator: 'alarm' }, vs: { sdv101: 'alarm' }, al: 'ESD_TRIPPED LSHH_SEP LSH_SEP', on: 'LSHH-102 LAH-102', cause: 'LSHH-102', lim: { 'LAH-102': 48 }, words: SHUTIN, tips: 'pilot pilot', nul: 'gor bsw', first: 'LSH_SEP ESD_TRIPPED LSHH_SEP' },
  F05: { key: '111111000|lp', flow: WELL, valves: { pcv101: 'open 51', lcv201: 'shut', pcv202: 'shut', xv301a: 'shut', xv301b: 'open' }, lv: 'v101 56.3/52.7 bucket 42.2/9.2 t201a 53.6/8.3 t201b 25.0/3.5 t301a 2.0/0.3 t301b 67.5/9.4', st: { separator: 'alarm' }, al: 'ISHH_SEP CARRYOVER', on: 'LAHH-101', words: { separator: 'WATER OVER THE WEIR', gauge: 'A READY, B FILLING' }, tips: 'flame pilot', first: 'ISHH_SEP CARRYOVER' },
  F06: { key: '111111000|lp', flow: '', valves: { sdv101: 'shut', pcv101: 'shut', lcv101: 'open 100', lcv201: 'tripped LSHH-301', pcv202: 'shut', xv201a: 'shut', xv301a: 'shut', drain_a: 'open', drain_b: 'open', p201: 'failed' }, lv: 'v101 54.3/19.2 bucket 20.3/0 t201a 90.1/13.5 t201b 75.4/16.0 t301a 89.2/15.8 t301b 96.5/14.9',
    st: { esd: 'alarm', surge: 'alarm', gauge: 'alarm', pump: 'alarm' }, vs: { sdv101: 'alarm', lcv201: 'alarm', p201: 'alarm', xv201a: 'alarm', xv201b: 'alarm' }, al: 'LSHH_GT ESD_TRIPPED LSHH_SURGE PUMP_FAIL LAH_GT PUMP_BLOCKED SURGE_BLOCKED', on: 'LSHH-301 LAH-301 LSHH-201', cause: 'LSHH-201', latched: 'LSHH-301', from: { 'LSHH-201': 'T-201A', 'LSLL-201': 'T-201B', 'LSHH-301': 'T-301B' },
    words: Object.assign({ surge: 'INLETS SHUT, OUT OF SIDE B, AUTO', gauge: 'A DRAINING, B DRAINING, B HIGH-HIGH, INLETS SHUT', pump: 'FAILED' }, SHUTIN), tips: 'pilot pilot', first: 'PUMP_FAIL LAH_GT LSHH_GT PUMP_BLOCKED LAH_SURGE_BOTH ESD_TRIPPED LSHH_SURGE SURGE_BLOCKED' },
  F07: { key: '111111000|lp', flow: WELL, valves: { pcv101: 'open 51', lcv201: 'shut', pcv202: 'shut', xv301a: 'shut', xv301b: 'open' }, lv: 'v101 55.6/15.0 bucket 24.4/0 t201a 55.3/8.8 t201b 25.0/5.2 t301a 2.0/0.4 t301b 67.6/11.4', words: { gauge: 'A READY, B FILLING' }, tips: 'flame pilot', first: '' },
  F08: { key: '111111000|lp', flow: '', valves: { sdv101: 'shut', pcv101: 'shut', xv201a: 'shut', sv201a: 'open', sv201b: 'shut', lcv201: 'failed', pcv202: 'shut' }, lv: 'v101 54.2/25.4 bucket 24.0/0 t201a 79.9/11.5 t201b 89.5/15.8 t301a 46.9/8.8 ' + T0, st: { esd: 'alarm', surge: 'alarm' }, vs: { sdv101: 'alarm', lcv201: 'alarm', xv201a: 'alarm', xv201b: 'alarm' },
    al: 'ESD_TRIPPED LSHH_SURGE XFER_FAIL SURGE_BLOCKED', on: 'LSHH-201', cause: 'LSHH-201', from: { 'LSHH-201': 'T-201B', 'LSLL-201': 'T-201A' }, words: Object.assign({ surge: 'INLETS SHUT, OUT OF SIDE A, AUTO' }, SHUTIN), tips: 'pilot pilot', first: 'XFER_FAIL LAH_SURGE_BOTH ESD_TRIPPED LSHH_SURGE SURGE_BLOCKED' },
  F09: { key: '111111100|lp', add: LDS, flow: 'wh_esd esd_choke ds_in ds_out ck_adj choke_heater heater_in heater_out heater_sep sep_flare sep_oil hdr_t201 in_201a surge_vent lp_flare drain_301a pump_export', valves: { ds_g1: 'open', ds_g2: 'open', hv104: 'shut', xv103: 'shut', pcv101: 'open 49', lcv102: 'open 76', lcv201: 'shut', pcv201: 'open 100', pcv202: 'shut', xv301a: 'shut', xv301b: 'open', drain_a: 'open', p201: 'running' },
    lv: 'v101 56.4/19.1 bucket 19.6/0 t201a 63.2/9.5 t201b 25.0/4.9 t301a 57.1/10.0 t301b 12.1/2.4 ds101 0.1', st: { desander: 'alarm' }, al: 'DES_DP_HIGH', on: 'PDAH-103', lim: { 'PDAH-103': 8.9 }, words: { gauge: 'A DRAINING, B FILLING', pump: 'RUNNING' }, tips: 'flame flame', first: 'DES_DP_HIGH' },
  F10: { like: 'F09', st: { desander: 'warn' }, al: 'DES_DP_LOW', on: 'PDAL-103', lim: { 'PDAL-103': 2.0 }, first: 'DES_DP_LOW' },
  F11: { like: 'F09', lv: 'v101 56.4/19.1 bucket 20.4/0 t201a 63.1/9.5 t201b 25.0/4.9 t301a 57.1/10.0 t301b 12.1/2.4 ds101 0.1', over: { xv103: 'failed', lcv102: 'open 100' }, vs: { xv103: 'alarm' }, al: 'DES_DUMP_FAIL', on: '', lim: {}, words: { gauge: 'A DRAINING, B FILLING', pump: 'RUNNING', desander: 'DUMP FAILED' }, first: 'DES_DUMP_FAIL' },
  F12: { like: 'F09', over: { xv103: 'failed' }, vs: { xv103: 'alarm' }, al: 'DES_DUMP_FAIL', on: '', lim: {}, words: { gauge: 'A DRAINING, B FILLING', pump: 'RUNNING', desander: 'DUMP FAILED' }, first: 'DES_DUMP_FAIL' },
  F13: { like: 'F09', st: {}, al: '', on: '', lim: {}, first: '' },
  F14: { key: '111111100|lp', add: LDS, flow: 'wh_esd esd_choke ds_in ds_out ck_adj choke_heater heater_in heater_out heater_sep sep_flare blanket surge_gauge out_201b gauge_vent in_301b', valves: { ds_g1: 'open', ds_g2: 'open', hv104: 'shut', xv103: 'shut', pcv202: 'open 22', xv301a: 'shut', xv301b: 'open' }, lv: 'v101 56.3/24.2 bucket 35.2/0 t201a 25.2/2.8 t201b 75.7/15.6 t301a 2.0/0.3 t301b 85.6/12.6 ds101 99.1',
    st: { desander: 'alarm', choke: 'alarm', separator: 'warn' }, vs: { ck_adj: 'alarm', ck_pos: 'alarm' }, al: 'DES_LAH SAND_CHOKE DES_LAHH SAND_SEP', on: 'LAH-103 LAHH-103', lim: { 'LAH-103': 80, 'LAHH-103': 95 }, words: { gauge: 'A READY, B FILLING' }, tips: 'flame pilot', first: 'DES_LAH SAND_CHOKE DES_LAHH SAND_SEP' },
  F15: { key: '111111010|lp', add: L202, flow: '', valves: { sdv101: 'shut', pcv101: 'shut', lcv102: 'open 100', xv201a: 'shut', lcv201: 'shut', pcv202: 'shut', xv202a: 'shut', xv202b: 'shut', sv202a: 'open', sv202b: 'shut', lcv202: 'failed', pcv203: 'shut', pcv204: 'shut', psv202: 'seated' },
    lv: 'v101 54.6/18.1 bucket 54.5/0 t201a 34.6/5.6 t201b 24.7/4.0 t202a 80.1/11.8 t202b 90.3/17.6 t301a 46.9/8.8 ' + T0, st: { esd: 'alarm', separator: 'alarm', surge: 'alarm', surge2: 'alarm' }, vs: { sdv101: 'alarm', xv201a: 'alarm', xv201b: 'alarm', lcv202: 'alarm' },
    al: 'LSHH_SURGE2 ESD_TRIPPED LSHH_SEP XFER2_FAIL SURGE_BLOCKED LSH_SEP', on: 'LSHH-202 LSHH-102 LAH-102', cause: 'LSHH-102', from: { 'LSHH-202': 'T-202B', 'LSLL-202': 'T-202A' }, words: Object.assign({ surge: 'INLETS SHUT, OUT OF SIDE B, AUTO', surge2: 'INLETS SHUT, OUT OF SIDE A, AUTO' }, SHUTIN), tips: 'pilot pilot',
    first: 'XFER2_FAIL LAH_SURGE2_BOTH LSHH_SURGE2 SURGE_BLOCKED LSH_SEP ESD_TRIPPED LSHH_SEP' },
  F16: { key: '111111010|lp', add: L202, flow: '', valves: { sdv101: 'shut', pcv101: 'shut', lcv102: 'open 100', xv201a: 'shut', lcv201: 'shut', pcv202: 'shut', xv202a: 'shut', xv202b: 'shut', sv202a: 'shut', sv202b: 'open', lcv202: 'shut', pcv203: 'shut', pcv204: 'shut', psv202: 'seated' },
    lv: 'v101 54.1/15.6 bucket 32.8/0 t201a 34.7/5.6 t201b 24.8/4.0 t202a 61.8/11.9 t202b 0/0 t301a 47.1/8.8 ' + T0, st: { esd: 'alarm', surge: 'alarm', surge2: 'alarm' }, vs: { sdv101: 'alarm', xv201a: 'alarm', xv201b: 'alarm' }, al: 'ESD_TRIPPED PSH_SURGE2 SURGE_BLOCKED', on: 'PAH-202', cause: 'PSHH-202', words: Object.assign({ surge: 'INLETS SHUT, OUT OF SIDE B, AUTO', surge2: 'INLETS SHUT, OUT OF SIDE B, AUTO' }, SHUTIN), tips: 'pilot pilot',
    first: 'PSH_SURGE2 ESD_TRIPPED PSHH_SURGE2 SURGE_BLOCKED' }
};
// 'like': the same moment of the same run as another case, only the entries given differ (F09 to F13 start alike); 'over' = valves on top of that case
Object.keys(EXPECT).forEach((k) => { const e = EXPECT[k]; if (!e.like) return; const b = EXPECT[e.like]; EXPECT[k] = Object.assign({}, b, e, { valves: Object.assign({}, b.valves, e.over || {}) }); });

// ── running a case ──
// open(app): goes to the simulator page of a loaded app and remembers its default inputs. app = loadApp({ fromSources: true })
function open(app) {
  // since 6.4 the page opens with the new pictures itself: here it keeps the classic ones, so only the picture the test mounts is counted
  require('./_harness.js').classicPictures(app);
  const b = app.find('.nav-btn[data-p="wts"]'); if (!b) throw new Error('no simulator page');
  app.click(b); app.flush(500);
  const base = {};
  app.findAll('#pgBody input, #pgBody select').forEach((e) => { if (e.id && /^wts_/.test(e.id)) base[e.id] = e.value; });
  return { app, base, flows: {} };
}
// the flow the page's own calcWTS makes from its defaults plus the given inputs
function flowFor(env, inp) {
  const key = JSON.stringify(inp || {}); if (env.flows[key]) return env.flows[key];
  const want = Object.assign({}, env.base, inp || {});
  Object.keys(want).forEach((k) => { const e = env.app.el(k); if (e && e.value !== want[k]) { e.disabled = false; e.value = want[k]; } });
  env.app.win.calcWTS();
  const F = env.app.win.WTS_lastCalc && env.app.win.WTS_lastCalc.flow; if (!F) throw new Error('no flow for ' + key);
  return (env.flows[key] = JSON.stringify(F));
}
function start(env, inp, rig) {
  const W = (o) => env.app.toWin(o);
  const s = env.app.win.WTS_sim.create(W(JSON.parse(flowFor(env, inp))), W({ mode: 'steady', seed: 12345, speed: 10 }));
  if (rig && Object.keys(rig).length) s.setRigup(W(rig));
  return s;
}
// play(env, case, each?) → the engine after the case; each(state, id) is called after every step of it
function play(env, c, each) {
  const s = start(env, c.inp, c.rig); let run = s;
  if (each) { run = Object.create(s); const step = s.advance.bind(s); run.advance = (d) => { step(d); each(s.getState(), c.id); }; }
  (c.go || ((x) => adv(x, 120)))(run, (o) => env.app.toWin(o));
  return s;
}
// the nine switches of the sweep and its 594 spreads: every combination the engine makes different, with its three destinations
const RIG9 = ['heater', 'separator', 'surge', 'gauge', 'pump', 'flare', 'desander', 'surge2', 'heaterChoke'];
function spreads(env) {
  const S = env.app.win.WTS_sim, W = (o) => env.app.toWin(o), seen = {}, out = [];
  for (let m = 0; m < 512; m++) for (const d of ['surge', 'flare', 'line']) {
    const q = {}; RIG9.forEach((k, i) => { q[k] = !!(m >> i & 1); });
    const r = S.normRigup(W(q), W({ routing: 'chain', sepByDest: d, P: 150 })), sig = r.sig + (r.rig.separator ? '' : '|' + r.dest);
    if (!seen[sig]) { seen[sig] = 1; out.push({ rig: q, dest: d, sig }); }
  }
  return out;
}
module.exports = { VERSION, CASES, EXPECT, BASE, VALVES_OF, RIG9, open, flowFor, start, play, spreads, adv };
