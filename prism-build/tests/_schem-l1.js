// prism-build/tests/_schem-l1.js — release 6.0 Well Schematic Builder, Wave 1 lane L1 (checks, statistics, revisions, hand-off).
// Lane fixture: scenario models written by hand from the rules of 49-calc-schem-checks.js (docs/WELL-SCHEMATIC-PLAN.md section 14), each
// with the checks it must raise, worked out before the engine ran them; plus the loader the schem-l1-*.test.js files share. Not a test.
// The frozen contract (shapes, severities, fix ops, the statistics of the two fixed wells) is key L1 of tests/_schem-shapes.js.
//
// A scenario: strings [{id, role, kind, name, top, pipe:<PIPES key>, hole?, toc?, rows}], rows [id, kind, len_ft, {fields}?]: kind 'pipe'
// = a run of the string's pipe, 'pipe:<key>' = a run of another pipe of PIPES (a joint count from its joint length, as the engine counts).
// more = model keys over the blank model (openHole, perfs, plugs, lines, ref / doc patches). Every scenario has the datum elevation and the
// drawing information entered unless it says otherwise, so REF_MISSING and INFO_MISSING stay out of the lists.
//   open   = exactly the errors and warnings (their keys)      notes = notes that must be there (others may be: catalogue growth)
//   rows   = the rows concerned of a check                      fix   = the fix of a check: [op, args]   ask = its asked distance
//   none   = codes that must not be there
'use strict';

const path = require('path');
const env = require('./_schem-env.js');

// Round-9 order (numeric prefix, then plain string compare): the checks file loads BEFORE the model ("checks" < "cmd" < "draw" < "model")
const FILES = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '48-calc-wellbore.js', '49-calc-schem-checks.js', '49-calc-schem-cmd.js',
  '49-calc-schem-draw.js', '49-calc-schem-model.js'];
// the same with the symbol files of the drawing lane (symbol info end:'top' | 'bot') and the methods register, when they are on disk
const FILES_ALL = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '48-calc-wellbore.js', '49-calc-methods.js', '49-calc-schem-checks.js',
  '49-calc-schem-cmd.js', '49-calc-schem-draw.js', '49-calc-schem-model.js', '49-calc-schem-sym.js', '49-calc-schem-sym2.js', '49-calc-wp-model.js'];

// rows of WTS_tubulars (key → the pipe spec the tests check against the table)
const PIPES = {
  c20: { key: 'casing-20-94', kind: 'casing', od_in: 20, id_in: 19.124, wt_ppf: 94, jt_ft: 40 },
  c133: { key: 'casing-13.375-68', kind: 'casing', od_in: 13.375, id_in: 12.415, wt_ppf: 68, jt_ft: 40 },
  c95: { key: 'casing-9.625-47', kind: 'casing', od_in: 9.625, id_in: 8.681, wt_ppf: 47, jt_ft: 40 },
  c758: { key: 'casing-7.625-39', kind: 'casing', od_in: 7.625, id_in: 6.625, wt_ppf: 39, jt_ft: 40 },
  l7: { key: 'liner-7-29', kind: 'liner', od_in: 7, id_in: 6.184, wt_ppf: 29, jt_ft: 40 },
  t35: { key: 'tubing-3.5-9.3', kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, jt_ft: 31 },
  t278: { key: 'tubing-2.875-6.5', kind: 'tubing', od_in: 2.875, id_in: 2.441, wt_ppf: 6.5, jt_ft: 31 },
  t238: { key: 'tubing-2.375-4.7', kind: 'tubing', od_in: 2.375, id_in: 1.995, wt_ppf: 4.7, jt_ft: 31 }
};
// drifts of those rows (the fit verdicts below are worked from them)
const DRIFT = { c95: 8.525, c758: 6.5, l7: 6.059, c133: 12.259, c20: 18.937 };

const CAS95 = { id: 's1', role: 'casing', kind: 'production', name: 'Production casing', top: 0, pipe: 'c95', rows: [['r2', 'pipe', 8000]] };

const SCEN = [
  { id: 'SC1', what: 'two sizes meet with no crossover; the entered connections differ',
    strings: [CAS95, { id: 's3', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35',
      rows: [['r4', 'pipe', 3000, { botEnd: 'EUE' }], ['r5', 'pipe:t278', 1000, { topEnd: 'NU' }]] }],
    open: ['XOVER_MISSING:r4:r5', 'CONN_MISMATCH:r4:r5'],
    rows: { 'XOVER_MISSING:r4:r5': ['r4', 'r5'], 'CONN_MISMATCH:r4:r5': ['r4', 'r5'] },
    fix: { 'XOVER_MISSING:r4:r5': ['insertRow', ['s3', 1, { kind: 'xover' }, { mode: 'fit' }]], 'CONN_MISMATCH:r4:r5': null } },
  { id: 'SC2', what: 'a packer wider than the drift of the casing (8.6 in against 8.525 in)',
    strings: [CAS95, { id: 's3', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35',
      rows: [['r4', 'pipe', 3000], ['r5', 'packer', 6, { od_in: 8.6 }], ['r6', 'pipe', 100]] }],
    open: ['TOO_WIDE:r5'], rows: { 'TOO_WIDE:r5': ['r5'] }, fix: { 'TOO_WIDE:r5': null }, none: ['ROW_NO_SIZE'] },
  { id: 'SC3', what: 'the tubing ends in the open hole, below the plug-back depth, inside an open-hole perforation',
    strings: [CAS95, { id: 's3', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35', rows: [['r4', 'pipe', 8200]] }],
    more: { openHole: { dia_in: 8.5, td_ft: 9000 }, perfs: [{ id: 'p5', top_ft: 8150, bot_ft: 8250, spf: 6, phase: 60, status: 'open', name: '' }],
      plugs: [{ id: 'k6', kind: 'pbtd', top_ft: 8100, bot_ft: null, name: 'PBTD', note: '' }] },
    open: ['BELOW_PBTD:s3:k6', 'STRING_BELOW_SHOE:s3', 'PERF_NOT_CASED:p5'], notes: ['IN_PERFS:s3:p5'],
    rows: { 'BELOW_PBTD:s3:k6': ['r4'], 'STRING_BELOW_SHOE:s3': ['r4'], 'PERF_NOT_CASED:p5': [], 'IN_PERFS:s3:p5': ['r4'] },
    // landing fixes: the default distance (100 ft) above the shoe (8000 ft) / the top perforation (8150 ft); the top perforation lies below
    // the shoe, so STRING_BELOW_SHOE offers only the shoe (a fix clears its own check)
    fix: { 'STRING_BELOW_SHOE:s3': ['setBottom', ['s3', 7900]], 'IN_PERFS:s3:p5': ['setBottom', ['s3', 8050]], 'BELOW_PBTD:s3:k6': null, 'PERF_NOT_CASED:p5': null },
    ask: { 'STRING_BELOW_SHOE:s3': 8000, 'IN_PERFS:s3:p5': 8150 } },
  { id: 'SC4', what: 'the tubing ends below the total depth (the open hole to 9000 ft)',
    strings: [CAS95, { id: 's3', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35', rows: [['r4', 'pipe', 9200]] }],
    more: { openHole: { dia_in: 8.5, td_ft: 9000 } },
    open: ['BELOW_TD:s3'], rows: { 'BELOW_TD:s3': ['r4'] }, none: ['STRING_BELOW_SHOE'] },
  { id: 'SC5', what: 'the open hole ends above the deepest shoe',
    strings: [CAS95], more: { openHole: { dia_in: 8.5, td_ft: 7000 } },
    open: ['OPENHOLE_IN_CASING'], rows: { OPENHOLE_IN_CASING: [] } },
  { id: 'SC6', what: 'tubing and no casing drawn',
    strings: [{ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35', rows: [['r2', 'pipe', 3000]] }],
    open: ['NOT_IN_CASING:s1'], rows: { 'NOT_IN_CASING:s1': ['r2'] } },
  { id: 'SC6B', what: 'a liner hung at 2000 ft with no casing above it: the tubing above it has no casing around it',
    strings: [{ id: 's1', role: 'casing', kind: 'liner', name: 'Liner', top: 2000, pipe: 'l7', rows: [['r2', 'pipe', 1000]] },
      { id: 's3', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35', rows: [['r4', 'pipe', 2500]] }],
    open: ['NOT_IN_CASING:s3', 'LINER_LAP:s1'], rows: { 'NOT_IN_CASING:s3': ['r4'], 'LINER_LAP:s1': [] }, sev: { 'LINER_LAP:s1': 'error' } },
  { id: 'SC7', what: 'a control line passes a packer with no feed-through; a second valve has no line',
    strings: [CAS95, { id: 's3', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35',
      rows: [['r4', 'pipe', 3000], ['r5', 'packer', 6, { od_in: 8.2 }], ['r6', 'pipe', 100], ['r7', 'sssv', 6], ['r8', 'pipe', 100], ['r9', 'sssv', 6], ['r10', 'pipe', 100]] }],
    more: { lines: [{ id: 'l11', kind: 'hyd', name: 'Control line', sid: 's3', toRow: 'r7', side: 'L', clamp: 'cross', ch: 1 }] },
    open: ['LINE_NO_FEED:r5', 'VALVE_NO_LINE:r9'], notes: ['ROW_NO_SIZE:r7', 'ROW_NO_SIZE:r9'],
    rows: { 'LINE_NO_FEED:r5': ['r5'], 'VALVE_NO_LINE:r9': ['r9'] },
    fix: { 'LINE_NO_FEED:r5': ['updateRow', ['s3', 'r5', { pen: '1' }, {}]],
      'VALVE_NO_LINE:r9': ['addLine', [{ kind: 'hyd', name: 'Hydraulic control line', sid: 's3', toRow: 'r9', side: 'L', clamp: 'cross', ch: 1 }]] },
    // joints: r4 round(3000 / 31) = 97, r6 / r8 / r10 round(100 / 31) = 3. The line ends at the top of r7: 3000 + 6 + 100 = 3106 ft.
    linePath: { l11: { id: 'l11', sid: 's3', kind: 'hyd', side: 'L', clamp: 'cross', ch: 1, toRow: 'r7', top_ft: 0, end_ft: 3106, len_ft: 3106, rows: ['r4', 'r5', 'r6'],
      feed: ['r5'], couplings: 100, joints: 100, cross: 100, mid: 0 } },
    protectors: { lines: [{ id: 'l11', cross: 100, mid: 0 }], bySide: { L: { cross: 100, mid: 0, byCh: { 1: 100 } }, R: { cross: 0, mid: 0, byCh: {} } }, byCh: { 1: 100 },
      cross: 100, mid: 0, total: 100 } },
  { id: 'SC7B', what: 'three lines pass the packer, which has one feed-through; a cable (both clamps, 2 channels) and a chemical line (mid-joint)',
    strings: [CAS95, { id: 's3', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35',
      rows: [['r4', 'pipe', 3000], ['r5', 'packer', 6, { od_in: 8.2, pen: '1' }], ['r6', 'pipe', 100], ['r7', 'sssv', 6], ['r8', 'pipe', 100], ['r9', 'sssv', 6], ['r10', 'pipe', 100]] }],
    more: { lines: [{ id: 'l11', kind: 'hyd', name: 'Control line', sid: 's3', toRow: 'r7', side: 'L', clamp: 'cross', ch: 1 },
      { id: 'l12', kind: 'elec', name: 'Cable', sid: 's3', toRow: 'r9', side: 'L', clamp: 'both', ch: 2 },
      { id: 'l13', kind: 'chem', name: 'Chemical line', sid: 's3', toRow: 'r9', side: 'R', clamp: 'mid', ch: 1 }] },
    open: ['FEED_NOT_SET:r5', 'VALVE_NO_LINE:r9'], rows: { 'FEED_NOT_SET:r5': ['r5'] }, fix: { 'FEED_NOT_SET:r5': null },
    // the cable and the chemical line end at the top of r9: 3000 + 6 + 100 + 6 + 100 = 3212 ft, passing r4 (97), r6 (3) and r8 (3) joints
    linePath: { l12: { id: 'l12', sid: 's3', kind: 'elec', side: 'L', clamp: 'both', ch: 2, toRow: 'r9', top_ft: 0, end_ft: 3212, len_ft: 3212, rows: ['r4', 'r5', 'r6', 'r7', 'r8'],
      feed: ['r5'], couplings: 103, joints: 103, cross: 103, mid: 103 } },
    // side L: r4 and r6 carry l11 + l12 (1 + 2 = 3 channels), r8 only l12 (2); mid-joint clamps of l12 on r4, r6, r8; side R: l13 mid-joint only
    protectors: { lines: [{ id: 'l11', cross: 100, mid: 0 }, { id: 'l12', cross: 103, mid: 103 }, { id: 'l13', cross: 0, mid: 103 }],
      bySide: { L: { cross: 103, mid: 103, byCh: { 2: 3, 3: 100 } }, R: { cross: 0, mid: 103, byCh: {} } }, byCh: { 2: 3, 3: 100 }, cross: 103, mid: 206, total: 309 } },
  { id: 'SC8', what: 'a float collar with no shoe below; nipple bores growing downward; an end item and a hanger in the wrong place',
    strings: [{ id: 's1', role: 'casing', kind: 'production', name: 'Production casing', top: 0, pipe: 'c95', rows: [['r2', 'pipe', 7000], ['r3', 'floatcollar', 2], ['r4', 'pipe', 80]] },
      { id: 's5', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35',
        rows: [['r6', 'pipe', 1000], ['r7', 'nipple', 2, { sealBore_in: 2.75 }], ['r8', 'pipe', 500], ['r9', 'nipple', 2, { sealBore_in: 2.813 }], ['r10', 'guide', 2], ['r11', 'pipe', 31],
          ['r12', 'hanger_tbg', 1]] }],
    open: ['FLOAT_POS:r3', 'NIPPLE_ORDER:r9', 'END_NOT_LAST:r10', 'HANGER_NOT_TOP:r12'], notes: ['ROW_NO_SIZE:r3', 'ROW_NO_SIZE:r10', 'ROW_NO_SIZE:r12'],
    rows: { 'NIPPLE_ORDER:r9': ['r7', 'r9'], 'FLOAT_POS:r3': ['r3'] },
    fix: { 'END_NOT_LAST:r10': ['moveBy', ['s5', ['r10'], 2]], 'HANGER_NOT_TOP:r12': ['moveBy', ['s5', ['r12'], -6]], 'FLOAT_POS:r3': null, 'NIPPLE_ORDER:r9': null },
    none: ['END_NOT_LAST:r3'] },
  { id: 'SC9', what: 'casing programme: a hole not larger than its pipe, a string set above the shoe outside it, a cement top outside its string, a gap above a liner, perforations outside the well',
    strings: [{ id: 's1', role: 'casing', kind: 'surface', name: 'Surface casing', top: 0, pipe: 'c133', hole: 13, rows: [['r2', 'pipe', 3000]] },
      { id: 's3', role: 'casing', kind: 'production', name: 'Production casing', top: 0, pipe: 'c95', toc: 2600, rows: [['r4', 'pipe', 2500]] },
      { id: 's5', role: 'casing', kind: 'liner', name: 'Liner', top: 3200, pipe: 'l7', hole: 8.5, toc: 3200, rows: [['r6', 'pipe', 800]] }],
    more: { perfs: [{ id: 'p7', top_ft: 3100, bot_ft: 3150, spf: null, phase: null, status: 'open', name: '' }, { id: 'p8', top_ft: 5000, bot_ft: 5050, spf: null, phase: null, status: 'open', name: 'Deep' }] },
    open: ['HOLE_TOO_SMALL:s1', 'LINER_LAP:s5', 'CASING_ORDER:s3', 'TOC_BAD:s3', 'PERF_ORPHAN:p7', 'PERF_ORPHAN:p8'],
    sev: { 'LINER_LAP:s5': 'error', 'HOLE_TOO_SMALL:s1': 'error' }, perfNames: { p7: 'P1', p8: 'P2' } },
  { id: 'SC10', what: 'a 7 in liner run through 7-5/8 in 39 lb/ft casing (drift 6.5 in); its hole is smaller than the pipe',
    strings: [{ id: 's1', role: 'casing', kind: 'intermediate', name: 'Intermediate casing', top: 0, pipe: 'c758', rows: [['r2', 'pipe', 6000]] },
      { id: 's3', role: 'casing', kind: 'liner', name: 'Liner', top: 5800, pipe: 'l7', hole: 6.5, toc: 5800, rows: [['r4', 'pipe', 1000]] }],
    open: ['HOLE_TOO_SMALL:s3', 'CASING_TOO_BIG:s3'], notes: ['LINER_LAP:s3'], sev: { 'LINER_LAP:s3': 'note' } },
  { id: 'SC11', what: 'dual completion: valves side by side, the two ODs against the drift, the short string not landed in the dual packer',
    strings: [CAS95, { id: 's3', role: 'tubing', kind: 'long', name: 'Long string', top: 0, pipe: 't35',
      rows: [['r4', 'pipe', 3000], ['r5', 'sssv', 6, { od_in: 5.8 }], ['r6', 'pipe', 2000], ['r7', 'packer_dual', 8, { od_in: 8.2 }], ['r8', 'pipe', 500]] },
      { id: 's9', role: 'tubing', kind: 'short', name: 'Short string', top: 0, pipe: 't238', rows: [['r10', 'pipe', 3002], ['r11', 'sssv', 6, { od_in: 4.2 }], ['r12', 'pipe', 1500]] }],
    // at 3002 ft the long string's valve (5.8 in) and the short string's valve (4.2 in) are side by side: 10 in against the drift 8.525 in
    open: ['DUAL_FIT:s3:s9', 'DUAL_STAGGER:r11:r5', 'DUAL_LAND:s9:r7', 'VALVE_NO_LINE:r5', 'VALVE_NO_LINE:r11'],
    rows: { 'DUAL_FIT:s3:s9': ['r5', 'r11'], 'DUAL_STAGGER:r11:r5': ['r11', 'r5'], 'DUAL_LAND:s9:r7': ['r12', 'r7'] },
    // one joint of the short string = 31 ft: the valve from 3002 to 3033 ft; the dual packer's top: 3000 + 6 + 2000 = 5006 ft
    fix: { 'DUAL_STAGGER:r11:r5': ['moveTo', ['s9', 'r11', 3033]], 'DUAL_LAND:s9:r7': ['setBottom', ['s9', 5006]], 'DUAL_FIT:s3:s9': null } },
  { id: 'SC11B', what: 'the same strings as a tubing string and a work string: one may run inside the other, so no dual check',
    strings: [CAS95, { id: 's3', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35',
      rows: [['r4', 'pipe', 3000], ['r5', 'sssv', 6, { od_in: 5.8 }], ['r6', 'pipe', 2000], ['r7', 'packer_dual', 8, { od_in: 8.2 }], ['r8', 'pipe', 500]] },
      { id: 's9', role: 'tubing', kind: 'work', name: 'Work string', top: 0, pipe: 't238', rows: [['r10', 'pipe', 3002], ['r11', 'sssv', 6, { od_in: 4.2 }], ['r12', 'pipe', 1500]] }],
    open: ['VALVE_NO_LINE:r5', 'VALVE_NO_LINE:r11'], none: ['DUAL_FIT', 'DUAL_STAGGER', 'DUAL_LAND'],
    // (plan section 19) the 2-3/8" pipe fits in the 3-1/2" pipe (2.992 in): drawn inside it, and asked whether it is
    notes: ['INNER_ASK:s9:s3'], fix: { 'INNER_ASK:s9:s3': ['updateString', ['s9', { in: 's3' }]] } },
  { id: 'SC12', what: 'a serial number used twice (letter case aside), a tool with no length, a casing row on tubing, no datum elevation, no drawing number',
    strings: [CAS95, { id: 's3', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35',
      rows: [['r4', 'pipe', 3000], ['r5', 'packer', 6, { serial: 'AB-1' }], ['r6', 'pipe', 100], ['r7', 'nipple', 2, { serial: 'ab-1' }], ['r8', 'sleeve', 0], ['r9', 'casing', 10]] }],
    more: { ref: { elev_ft: null }, doc: { no: '' } },
    open: ['SERIAL_DUP:r5:r7', 'REF_MISSING', 'ROW_NO_LEN:r8'], notes: ['ROLE_MISMATCH:r9', 'INFO_MISSING', 'ROW_NO_SIZE:r5', 'ROW_NO_SIZE:r7'],
    rows: { 'SERIAL_DUP:r5:r7': ['r5', 'r7'], REF_MISSING: [], 'ROW_NO_LEN:r8': ['r8'] } },
  // (added after the cross-check with the wave-1 catalogue's templates and samples: every completion starts with a tubing hanger)
  { id: 'SC13', what: 'a control line leaves the well through the tubing hanger at the top of the string: no feed-through to count there',
    strings: [CAS95, { id: 's3', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35', rows: [['r4', 'hanger_tbg', 1], ['r5', 'pipe', 300], ['r6', 'sssv', 6], ['r7', 'pipe', 2000]] }],
    more: { lines: [{ id: 'l8', kind: 'hyd', name: 'Control line', sid: 's3', toRow: 'r6', side: 'L', clamp: 'cross', ch: 1 }] },
    open: [], none: ['LINE_NO_FEED', 'FEED_NOT_SET', 'HANGER_NOT_TOP'],
    // r5: round(300 / 31) = 10 joints; the line ends at the top of r6: 1 + 300 = 301 ft; it passes the hanger, which is not a feed-through
    linePath: { l8: { id: 'l8', sid: 's3', kind: 'hyd', side: 'L', clamp: 'cross', ch: 1, toRow: 'r6', top_ft: 0, end_ft: 301, len_ft: 301, rows: ['r4', 'r5'],
      feed: [], couplings: 10, joints: 10, cross: 10, mid: 0 } } },
  { id: 'SC14', what: 'dual strings, each starting with a hanger and a pup joint side by side, the short string landed in the dual packer: nothing to stagger',
    strings: [CAS95, { id: 's3', role: 'tubing', kind: 'long', name: 'Long string', top: 0, pipe: 't35',
      rows: [['r4', 'hanger_tbg', 1], ['r5', 'pup', 10], ['r6', 'pipe', 3000], ['r7', 'packer_dual', 8, { od_in: 8.2 }], ['r8', 'pipe', 300]] },
      { id: 's9', role: 'tubing', kind: 'short', name: 'Short string', top: 0, pipe: 't238', rows: [['r10', 'hanger_tbg', 1], ['r11', 'pup', 10], ['r12', 'pipe', 3000]] }],
    // the short string ends at 1 + 10 + 3000 = 3011 ft = the top of the dual packer: landed
    open: [], none: ['DUAL_STAGGER', 'DUAL_LAND', 'DUAL_FIT', 'HANGER_NOT_TOP'] },
  { id: 'SC15', what: 'a work string carries a hanger part-way down (a landing string): not a hanger out of place',
    strings: [CAS95, { id: 's3', role: 'tubing', kind: 'work', name: 'Work string', top: 0, pipe: 't278', rows: [['r4', 'pipe', 1000], ['r5', 'hanger_tbg', 1], ['r6', 'pipe', 2000]] }],
    open: [], none: ['HANGER_NOT_TOP'] },
  { id: 'SC16', what: 'a slotted liner run to TD in the open hole below the production casing shoe: the open hole starts at the solid casing shoe (review L1-V3)',
    strings: [{ id: 's1', role: 'casing', kind: 'production', name: 'Production casing', top: 0, pipe: 'c95', rows: [['r2', 'pipe', 5000]] },
      { id: 's3', role: 'casing', kind: 'slotted', name: 'Slotted liner', top: 4900, pipe: 'l7', rows: [['r4', 'pipe', 1100]] }],
    more: { openHole: { dia_in: 8.5, td_ft: 6000 } },
    // the liner laps 100 ft inside the casing (a note); the open hole (5,000 → 6,000 ft) ends at the slotted liner's bottom, not inside casing
    open: [], notes: ['LINER_LAP:s3'], none: ['OPENHOLE_IN_CASING'] },
  { id: 'SC17', what: 'SC16 with 2-7/8 in tubing landed at 5,500 ft inside the slotted liner: inside casing, above the deepest shoe, nothing new',
    strings: [{ id: 's1', role: 'casing', kind: 'production', name: 'Production casing', top: 0, pipe: 'c95', rows: [['r2', 'pipe', 5000]] },
      { id: 's3', role: 'casing', kind: 'slotted', name: 'Slotted liner', top: 4900, pipe: 'l7', rows: [['r4', 'pipe', 1100]] },
      { id: 's5', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't278', rows: [['r6', 'pipe', 5500]] }],
    more: { openHole: { dia_in: 8.5, td_ft: 6000 } },
    open: [], notes: ['LINER_LAP:s3'], none: ['OPENHOLE_IN_CASING', 'NOT_IN_CASING', 'STRING_BELOW_SHOE', 'TOO_WIDE'] }
];

// fit verdicts (plan section 14, D8) of SC2's packer at other ODs in 9-5/8 in 47 lb/ft casing (ID 8.681 in, drift 8.525 in); opts = the
// packer's entered setting range. 8.525 − 8.4 = 0.125: on the line, so it passes.
const FITS = [
  { od: 8.3, verdict: 'passes', clear: 0.225 }, { od: 8.4, verdict: 'passes', clear: 0.125 }, { od: 8.45, verdict: 'close', clear: 0.075 },
  { od: 8.525, verdict: 'tooWide', clear: 0 }, { od: 8.7, verdict: 'tooWide', clear: -0.175 }, { od: null, verdict: 'noSize', clear: null },
  { od: 8.3, opts: { setMin_in: 8.0, setMax_in: 8.6 }, verdict: 'outsideRange', clear: 0.225 },
  { od: 8.3, opts: { setMin_in: 8.0, setMax_in: 8.7 }, verdict: 'passes', clear: 0.225 },
  { od: null, opts: { setMin_in: 8.7, setMax_in: 9.0 }, verdict: 'outsideRange', clear: null }
];

// build a model of a scenario: the engine's own blank model with the datum elevation and drawing information entered, the strings
// of the scenario, then the scenario's keys (ref / doc are patches)
function build(S, sc) {
  const M = env.plain(S.blank());
  M.ref.elev_ft = 80; M.doc.title = 'Scenario ' + sc.id; M.doc.no = 'SCN-1'; M.doc.by = 'L1';
  M.strings = sc.strings.map((x) => {
    const P = PIPES[x.pipe];
    const pipe = { kind: P.kind, od_in: P.od_in, id_in: P.id_in, wt_ppf: P.wt_ppf, grade: 'L80', conn: '', jt_ft: P.jt_ft };
    const rows = x.rows.map(([id, kind, len, more]) => {
      let r;
      if (kind === 'pipe' || kind.indexOf('pipe:') === 0) {
        const Q = kind === 'pipe' ? P : PIPES[kind.slice(5)];
        r = { id, kind: Q.kind, name: Q.kind.charAt(0).toUpperCase() + Q.kind.slice(1), len_ft: len, od_in: Q.od_in, id_in: Q.id_in, wt_ppf: Q.wt_ppf, grade: 'L80', jt_ft: Q.jt_ft,
          count: Math.max(1, Math.round(len / Q.jt_ft)) };
      } else {
        const e = S && typeof S.kindInfo === 'function' ? S.kindInfo(kind, x.role) : null;
        r = { id, kind, name: (e && e.known) ? e.name : kind.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), len_ft: len };
      }
      return Object.assign(r, more || {});
    });
    return { id: x.id, role: x.role, kind: x.kind, name: x.name, top_ft: x.top, pipe, hole_in: x.role === 'casing' ? (x.hole || null) : null,
      toc_ft: x.role === 'casing' ? (x.toc != null ? x.toc : null) : null, rows };
  });
  const more = env.plain(sc.more || {});
  Object.keys(more).forEach((k) => { if (k === 'ref' || k === 'doc') Object.assign(M[k], more[k]); else M[k] = more[k]; });
  M.next = 50;
  return M;
}

// the engines in Round-9 order with the checks file (o.all: also the symbol files, the methods register and the well model)
function load(o) {
  o = o || {};
  return env.engines(Object.assign({}, o, { files: o.files || (o.all ? FILES_ALL : FILES) }));
}

module.exports = { FILES, FILES_ALL, PIPES, DRIFT, SCEN, FITS, build, load, BUILD: env.BUILD, path };
