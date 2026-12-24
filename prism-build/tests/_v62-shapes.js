// prism-build/tests/_v62-shapes.js — release 6.2 "Well Kill from the schematic, casing programmes, and totals that add up" — FROZEN contract fixture
// (docs/V62-PLAN.md section 3 = the shapes, sections 6, 9 and 10 = the known answers). Plain data only. Written at the 6.2 Wave 0, then frozen: a change goes
// through the lead (plan record, VERSION bump, new pin in v62-shapes.test.js). The lanes read the known answers from here and never retype them.
// Units: MD, TVD ft; bores in; volumes bbl; pressures psi (psig where named); densities ppg; rates bbl/min, STB/d, MMscf/d; time h.
// src: 'hand' = worked out without app code and again in v62-shapes.test.js; 'run' = seen on the engines of B0 (v62-shapes repeats the ones it can);
// 'scout' = seen on the 6.1 page by the scout of the plan and not repeated in Wave 0: the lane checks it before it relies on it.
//
// RULE R-CUM-2 (plan 3.4; refines R-CUM of _v5-l1-shapes.js, whose cases keep their values): a metered rate stands for the time it was measured over, and no hour
// is counted twice. For each channel, over the rated rows of a period in order of time, `last` = the time of the last row counted in that channel (at first t0):
//   implied row (its opening reading is an earlier row's AND its interval was worked out from the two times): start = max(time of that earlier row, t0, last)
//   every other row (typed rate, orifice, typed interval, own opening reading): start = time of the row before it in the period (= R-CUM)
//   cum = Σ q_i · (t_i − start_i) / 24. The time of the earlier row is stored on the row by compute(), never worked back from the minutes.
//   Water from BS&W takes the class and the start of the oil row it comes from. The rates do not change.
'use strict';

const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.keys(o).forEach((k) => freeze(o[k])); } return o; };

const VERSION = 'v62-1';
const B0 = '41b5e4227bd24769aed558210cd08f2e1ea5e5f4';      // the base commit: the 6.1 literals, the frozen files and the "injected blocks are equal" check are taken from it

// ── 3.1 path of a well for the kill, 3.2 records of the page ──
const PATH = {
  keys: ['sections', 'annulus', 'packer', 'perfs', 'pbtd', 'tvd', 'topTvd'],
  section: ['from', 'to', 'id_in', 'od_in', 'name', 'kind'], kinds: ['tubing', 'tailpipe', 'casing'],
  annulus: ['from', 'to', 'd2_in', 'd1_in'], packer: ['md', 'tvd'], perfs: ['top', 'bot'], tvd: ['basis', 'pts'], basis: ['survey', 'vertical'],
  api: { ns: 'WTS_wk_path', file: '48-calc-wk-path.js', fn: ['fromTake', 'ports'] },
  takeOk: ['ok', 'path', 'rec', 'said'], takeAsk: { ok: false, code: 'ASK', keys: ['ok', 'code', 'asks'], ask: ['key', 'text'], askOptional: ['choices'] }, takeNo: ['ok', 'code', 'text'],
  port: ['md', 'name', 'kind', 'sid', 'state'], portStates: ['open', 'live', null],
};
const REC = {
  wk_path: { v: 1, keys: ['v', 'name', 'flow', 'packer', 'confirmed', 'key', 'path', 'said'], maxBytes: 6000, keyLen: 16 },
  wk_dk_src: { v: 1, keys: ['v', 'key', 'label', 'md', 'tvd', 'pres', 'kind', 'inj', 'hash'] },
  wk_dk_lfmt: '62',
};
// a vertical well with one packer, two bores of tubing: what fromTake gives for it, by hand
const PATH_EXAMPLE = {
  sections: [{ from: 0, to: 4900, id_in: 2.992, od_in: 3.5, name: 'Tubing', kind: 'tubing' }, { from: 4900, to: 9800, id_in: 2.441, od_in: 2.875, name: 'Tubing', kind: 'tubing' },
    { from: 9800, to: 10200, id_in: 6.184, od_in: 7, name: 'Production casing', kind: 'casing' }],
  annulus: [{ from: 0, to: 4900, d2_in: 6.184, d1_in: 3.5 }, { from: 4900, to: 9800, d2_in: 6.184, d1_in: 2.875 }],
  packer: { md: 9800, tvd: 9800 }, perfs: { top: 10150, bot: 10180 }, pbtd: 10200, tvd: { basis: 'vertical', pts: null }, topTvd: 10150,
};

// ── 3.3 casing programme ──
const PROG = {
  ns: 'WTS_schem_prog', file: '49-calc-schem-prog.js', fn: ['is', 'read'],
  read: ['ok', 'rows', 'cols', 'reading', 'doubts', 'issues', 'lines'],
  row: ['line', 'kind', 'name', 'od_in', 'wt_ppf', 'grade', 'hole_in', 'top_ft', 'topStated', 'shoe_ft', 'toc_ft', 'tocSurface'],
  doubt: ['key', 'text', 'say'], issue: ['row', 'code', 'text'], tol: { ft: 0.01, in: 0.0005 },
};
// ── 3.5 atmosphere ──
const PATM = { key: 'patm', unit: 'psia', helper: '_siteAtm', erosionDefault: 14.696, separatorDefault: 14.7, site: 12.2 };

// ── section 6: Well Kill ──
const KCAP = { rule: 'π/4 · 12 / 9702 bbl/ft per in²' };
const WK = {
  tapered: { sections: [[0, 4900, 2.992], [4900, 9800, 2.441]], below: { len: 350, id_in: 6.184 }, od_pct: 10, kwo: 10.8, mu_cp: 2, rough_in: 0.0018,
    vol: { v1: 42.612, v2: 28.362, total: 70.974, oneSize: 56.725 }, tol: 5e-4, src: 'hand',
    friction: [{ bpm: 2, psi: 210.8, oneSize: 308.9 }, { bpm: 4, psi: 777.5, oneSize: 1144.0 }], fricTol: 0.05 },
  inner: { tubing: { od_in: 3.5, id_in: 2.992, to: 7600 }, inner: { od_in: 1.9, id_in: 1.61, from: 330, to: 7000 }, through: 24.883, both: 59.496, alone: 66.092, tol: 5e-4, src: 'hand' },
  casing2: { pieces: [[200, 8.681], [150, 6.184]], vol: 20.214, tol: 5e-4, src: 'hand' },
  schedule: { input: { pres: 4000, tvd: 7575, fg: 15, wf: 1.9, kwo: 10.8, pmd: 9800, ptvd: 7400, tmd: 10150 }, tubing_id: 2.441, casing_id: 6.184, survey: { kop: 5000, inc_deg: 60 }, vol: 69.727,
    rows: [{ pct: 20, frontMd: 2409.3, line: { tvd: 1819.2, masp: 4318.1 }, survey: { tvd: 2409.3, masp: 4045.1 } }, { pct: 40, frontMd: 4818.5, line: { tvd: 3638.5, masp: 3476.2 }, survey: { tvd: 4818.5, masp: 2930.1 } },
      { pct: 70, frontMd: 8432.4, line: { tvd: 6367.3, masp: 2213.3 }, survey: { tvd: 6716.2, masp: 2051.8 } }], tol: 0.06, src: 'hand' },
  // 6.6: the front is at most ΔT · (1 − ΔT/ΔM) deeper than the straight line; shown when ΔT < 0.98 ΔM on a leg
  frontErr: { packer: [7000, 7000], perfs: [12000, 8500], kill: 10.8, wf: 1.9, ratio: 0.98, dTvd: 1050, psi: 486, seenAt40: 436, tol: 0.5, src: 'hand' },
  defaults: { pmd: 9800, tmd: 10150, dM: 350, dT: 380 },      // the page opens with more TVD than MD between packer and perforations: that line shows
  // the example wells of the library: tubing volume when every question is confirmed; casing = tubing end to the top perforation
  samples: { src: 'run', tol: 6e-4, tubing: { a1: 66.092, b2: 48.615, c3: 173.75, g7: 77.223, i9: 79.31 }, casing: { a1: 87.191, b2: 76.641 }, i9: { choose: 'the tubing alone', through: 25.683 },
    asks: { a1: ['sleeve state'], b2: ['sleeve state'], c3: ['sleeve state'], g7: ['live valves'], i9: ['string'] }, verticalAsked: 'every well without a survey',
    refused: { d4: 'bull plug', e5: 'BESIDE', f6: 'no packer', h8: 'no open perforations' }, a1Sleeve_ft: 7440 },
  // Dynamic Kill of 6.1 (what goes wrong today)
  dk61: { src: 'scout', gpm: { tubingPath: 601, annulusPath: 3111, lostPath: 231 }, pumpPsi: { tubingTaken: 10735, injectionTaken: 9941 }, defaultPipe_in: 2.441 },
  // 6.4 lists: between digits a comma is refused with the decimal comma off, a point with three digits behind it with it on; ok = the numbers that may be used
  lists: [
    { text: '9 9.5 10', comma: false, ok: [9, 9.5, 10] }, { text: '9, 9.5, 10', comma: false, ok: [9, 9.5, 10] }, { text: '9;9.5;10', comma: false, ok: [9, 9.5, 10] },
    { text: '9,10', comma: false, ok: null }, { text: '9,10', comma: true, ok: [9.1] }, { text: '9,5 10', comma: true, ok: [9.5, 10] },
    { text: '9,9.5,10', comma: false, ok: null }, { text: '9,9.5,10 abc', comma: false, ok: null }, { text: '1,200', comma: false, ok: null }, { text: '1.200', comma: true, ok: null },
  ],
  curves: [
    { text: '200 5000\n400 4000', comma: false, ok: [[200, 5000], [400, 4000]] }, { text: '1,200 5000', comma: false, ok: null }, { text: '600 psi 3500', comma: false, ok: null }, { text: '800', comma: false, ok: null },
    { text: '200,50 4000', comma: false, ok: null }, { text: '200,50 4000', comma: true, ok: [[200.5, 4000]] },
    { text: '757.082 34473.8', comma: true, stamp: false, ok: [[757.082, 34473.8]] }, { text: '757.082 34473.8', comma: true, stamp: true, ok: null },
  ],
};

// ── section 9: Test Data Sheet. Rows in the input form of WTS_testlog.compute; cum61 = the frozen 6.1 engine; codes = which of the two
// new findings must stand there ([] = neither, null = the lane decides; other codes may stand beside them); gap_h = the hours that CUM_GAP names ──
const oilM = (t, m1, x) => Object.assign({ t: t }, m1 == null ? {} : { oil: Object.assign({ mode: 'meter', m1_bbl: m1 }, x || {}) }), oilQ = (t, q) => ({ t: t, oil: { mode: 'rate', rate_stbd: q } });
const watM = (t, m1) => Object.assign({ t: t }, m1 == null ? {} : { water: { mode: 'meter', m1_bbl: m1 } }), P1 = (t0, t1) => [{ id: 'F1', kind: 'flow', t0: t0, t1: t1 }];
const CUM = {
  tol: 1e-9,
  cases: [
    { id: 'gaps-oil', what: 'pressure rows between the readings', rows: [oilM(0, 1000), oilM(0.5), oilM(1, 1050), oilM(1.5), oilM(2, 1100)], periods: P1(0, 2), ch: 'oil_stb', cum61: 50, cum: 100, codes: [] },
    { id: 'gaps-oil-none', what: 'the same without the pressure rows', rows: [oilM(0, 1000), oilM(1, 1050), oilM(2, 1100)], periods: P1(0, 2), ch: 'oil_stb', cum61: 100, cum: 100, codes: [] },
    { id: 'gaps-water', what: 'water meter 0 / – / 50 in 1 h', rows: [watM(0, 0), watM(0.5), watM(1, 50)], periods: P1(0, 1), ch: 'water_bbl', cum61: 25, cum: 50, codes: [] },
    { id: 'spans-start', what: 'readings at 0 and 2 h, the period begins at 1 h', rows: [oilM(0, 1000), oilM(1), oilM(2, 1100)], periods: P1(1, 2), ch: 'oil_stb', cum61: 50, cum: 50, codes: ['INTERVAL_SPANS'] },
    { id: 'spot', what: 'a spot test (own opening reading, 30 min) on a 1 h row', rows: [oilM(0), oilM(1, 125, { m0_bbl: 100, interval_min: 30 })], periods: P1(0, 1), ch: 'oil_stb', cum61: 50, cum: 50, codes: [] },
    { id: 'typed-gap', what: 'typed rates 1,200 / – / 1,200: nothing is filled in', rows: [oilQ(0, 1200), oilM(1), oilQ(2, 1200)], periods: P1(0, 2), ch: 'oil_stb', cum61: 50, cum: 50, codes: ['CUM_GAP'], gap_h: 1 },
    { id: 'twice-typed', what: 'a typed rate between two readings: not 150', rows: [oilM(0, 1000), oilQ(1, 1200), oilM(2, 1100)], periods: P1(0, 2), ch: 'oil_stb', cum61: 100, cum: 100, codes: ['INTERVAL_SPANS'] },
    { id: 'twice-bsw', what: 'water meter 10 bbl at 1 h, then water from BS&W over the oil interval 0 to 2 h: not 30', rows: [Object.assign(oilM(0, 1000), watM(0, 0)), watM(1, 10), Object.assign(oilM(2, 1100), { bsw_pct: 20 })], periods: P1(0, 2), ch: 'water_bbl',
      cum61: 20, cum: 20, codes: ['INTERVAL_SPANS'] },
    { id: 'typed-interval-row', what: 'typed interval 60 min, blank opening reading, a row between: not 200', rows: [oilM(0, 1000), oilM(1), oilM(2, 1100, { interval_min: 60 })], periods: P1(0, 2), ch: 'oil_stb', cum61: 100, cum: 100, codes: ['INTERVAL_SPANS', 'CUM_GAP'], gap_h: 1 },
    { id: 'typed-interval', what: 'the same without the row between: as in 6.1, and said', rows: [oilM(0, 1000), oilM(2, 1100, { interval_min: 60 })], periods: P1(0, 2), ch: 'oil_stb', cum61: 200, cum: 200, codes: ['INTERVAL_SPANS'] },
    { id: 'falling', what: 'a falling meter gives no volume', rows: [oilM(0, 1000), oilM(1, 990)], periods: P1(0, 1), ch: 'oil_stb', cum61: null, cum: null, codes: null },
    { id: 'L1-CUM-1', what: 'the case of _v5-l1-shapes.js', rows: [oilQ(0, 1000), oilQ(1, 1200), oilQ(2, 1200), oilQ(3, 1200), oilQ(4, 1200)], periods: P1(0, 4), ch: 'oil_stb', cum61: 200, cum: 200, codes: [] },
  ],
  findings: { CUM_GAP: 'info', INTERVAL_SPANS: 'info' }, text: 'Oil cumulative leaves out 1.50 h without a rate (rows 3, 5).',
};

// ── section 10: host pages ──
const HOST = {
  oilgas: { ps_psig: 10, patm: 12.2, factor: 0.9481, tol: 5e-5, note: '√(22.2 / 24.696), before the change of Z', src: 'hand', row: 'Atmospheric pressure 12.200 psia (site setting)' },
  pipesz: { id3_m: 0.07793, id4_m: 0.10226, vMax: 20, tol: 0.005, src: 'hand', assumed: { t_F: 80, z: 0.9 },
    cases: [{ p_psig: 100, q: 2, sg: 0.65, t_F: 80, z: 0.9, v3: 16.46, rec: '3"' }, { p_psig: 100, q: 2, sg: 0.65, t_F: 150, z: 0.9882, zFrom: 'WTS_gaspvt_z', v3: 20.42, rec: '4"' },
      { p_psig: 500, q: 5, sg: 0.65, t_F: 80, z: 0.9, v3: 9.17 }, { p_psig: 500, q: 5, sg: 0.65, t_F: 150, z: 0.9, v3: 10.36 }] },
  prv: { set_psig: 50, over_pct: 10, patm: 12.2, areaFactor: 1.0372, tol: 5e-5, src: 'hand' },
  separator: { input: { orient: 'H', ID_in: 36, Len_ft: 10, NLL: 0.5, P_psig: 10, T_F: 100, gasSG: 0.75, API: 35, Qg_MMscfd: 3.42, Qo_BPD: 1000, Qw_BPD: 100, foam: 'low' }, tol: 5e-4, src: 'run',
    none: { v: 7.148, allow: 7.345, ok: true }, site: { v: 7.956, allow: 7.75, ok: false } },
};

module.exports = freeze({ VERSION, B0, PATH, REC, PATH_EXAMPLE, PROG, PATM, KCAP, WK, CUM, HOST });
