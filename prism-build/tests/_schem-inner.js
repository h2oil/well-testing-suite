// prism-build/tests/_schem-inner.js — base models of a string inside the tubing (docs/WELL-SCHEMATIC-PLAN.md sections 19.4, 19.13), shared by the
// schem-inner-*.test.js files. Not a test. Plain models in ft / in; the string inside is written row by row here, not made by op.addInner, so a test of the
// engine never compares the engine with itself. Pipe sizes are rows of the pipe table (WTS_tubulars); tool bores and the coiled tubing are free example values.
//
// The host is the Tubing of example A-1 (3-1/2" 9.3 lb/ft, ID 2.992, drift 2.867):
//   tubing 0-310 | valve 310-316 | tubing 316-7440 | sleeve 7440-7444 | tubing 7444-7510 | packer 7510-7516 | tubing 7516-7570 | nipple 7570-7572 |
//   tubing 7572-7598 | entry guide 7598-7600; 9-5/8" casing (ID 8.681) to 8000, liner from 7700; perforations from 9850.
//
//   models(E) → {<key>: model}   E = engines of schem-inner tests (B.load() of _schem-inner-base.js); every call makes new models
//     IN1   1.9" 2.9 lb/ft from 330 to 7000 in a hang-off packer        IN2   the same from the wellhead (a tubing hanger)
//     IN3   IN1 with a valve bore of 1.80 in                            IN4   IN1 without a size
//     IN5   coiled tubing job, 50 / 40 mm, wellhead to 2100 m           IN6   IN1 to 7650 (50 ft below the tubing) with a packer at 7630
//     IN7   the dual well E-5 with 1.9" from 460 to 8000 in its short string
//     IN8   a seal assembly landed in the nipple at 7570 (its own bore), tail to 7598        IN9   IN1 with a closed plug in the tubing at 5000
//     IN10  IN1 in a tapered tubing: 4-1/2" 12.75 lb/ft to 4000, crossover, 3-1/2" to 7600    SZ1   IN2 without `in`: inside by its size alone
//   ID    the ids of the string and its rows      NUM   numbers by hand, in ft and in; volumes are written as terms in the tests
'use strict';

const { plain } = require('./_schem-env.js');

const FT_M = 1 / 0.3048;
const P19 = { kind: 'tubing', od_in: 1.9, id_in: 1.61, wt_ppf: 2.9, grade: '', conn: '', jt_ft: 31 };
const CT = { kind: 'ct', od_in: 50 / 25.4, id_in: 40 / 25.4, wt_ppf: null, grade: '', conn: '', jt_ft: null };
const NAMES = { hangpack: 'Hang-off packer (seals in the tubing)', hangslip: 'Hang-off tool (no seal)', thanger: 'Tubing hanger', nipple: 'Landing nipple', muleshoe: 'Mule shoe', packer: 'Production packer',
  seal: 'Seal assembly', tubing: 'Tubing', ct: 'Coiled tubing', plug: 'Nipple plug', xover: 'Crossover' };

// a row; more = field overrides. A pipe row carries the pipe of its string and a joint count
function row(id, kind, len, pipe, more) {
  const r = { id, kind, name: NAMES[kind], len_ft: len };
  if (pipe) { ['od_in', 'id_in', 'wt_ppf', 'jt_ft'].forEach((k) => { if (pipe[k] != null) r[k] = pipe[k]; }); if (pipe.grade) r.grade = pipe.grade; if (pipe.jt_ft) r.count = Math.max(1, Math.round(len / pipe.jt_ft)); }
  else r.lenNom = true;
  return Object.assign(r, more || {});
}
// the string s100 with rows r101 … inside `host` (a string id); rows = [[kind, len, more | 'pipe']]
function put(M, host, x) {
  let n = 101;
  const s = { id: 's100', role: 'tubing', kind: x.kind || 'tubing', name: x.name || 'Velocity string', top_ft: x.top, pipe: Object.assign({}, x.pipe), hole_in: null, toc_ft: null,
    rows: x.rows.map(([kind, len, more]) => row('r' + (n++), kind, len, kind === x.pipe.kind ? x.pipe : null, more)) };
  if (host) s.in = host;
  M.strings.push(s); M.next = Math.max(M.next, n);
  return M;
}
const TBG = 's13';                                                             // the Tubing of example A-1
const string = (M, id) => M.strings.filter((s) => s.id === id)[0];
const rowOf = (M, id) => { let r = null; M.strings.forEach((s) => s.rows.forEach((x) => { if (x.id === id) r = x; })); return r; };
const TAIL = [['nipple', 2], ['tubing', 31], ['muleshoe', 2, { opts: { style: 'mule' } }]];
const SEALED = { top: 330, pipe: P19, rows: [['hangpack', 6], ['tubing', 6629]].concat(TAIL) };          // 330 + 6 + 6629 + 2 + 31 + 2 = 7000
const SURFACE = { top: 0, pipe: P19, rows: [['thanger', 1], ['tubing', 6964]].concat(TAIL) };             // 1 + 6964 + 35 = 7000

function models(E) {
  const a1 = () => plain(E.L.SAMPLES.a1.build()), e5 = () => plain(E.L.SAMPLES.e5.build()), out = {};
  out.IN1 = put(a1(), TBG, SEALED);
  out.IN2 = put(a1(), TBG, SURFACE);
  out.IN3 = put(a1(), TBG, SEALED); rowOf(out.IN3, 'r15').id_in = 1.8;
  const NONE = { kind: 'tubing', od_in: null, id_in: null, wt_ppf: null, grade: '', conn: '', jt_ft: null };
  out.IN4 = put(a1(), TBG, Object.assign({}, SEALED, { pipe: NONE }));
  out.IN5 = put(a1(), TBG, { kind: 'work', name: 'Coiled tubing', top: 0, pipe: CT, rows: [['ct', 2100 * FT_M]] });
  out.IN6 = put(a1(), TBG, { top: 330, pipe: P19, rows: [['hangpack', 6], ['tubing', 7294], ['packer', 6], ['tubing', 14]] });      // packer 7630-7636, end 7650
  out.IN7 = put(e5(), 's28', { top: 460, pipe: P19, rows: [['hangpack', 6], ['tubing', 7499]].concat(TAIL) });                     // end 8000
  out.IN8 = put(a1(), TBG, { top: 7570, pipe: P19, rows: [['seal', 2, { od_in: 2.31 }], ['tubing', 26]] });                       // end 7598
  rowOf(out.IN8, 'r15').id_in = 2.75; rowOf(out.IN8, 'r17').sealBore_in = 2.75; rowOf(out.IN8, 'r19').id_in = 2.8; rowOf(out.IN8, 'r21').sealBore_in = 2.31; rowOf(out.IN8, 'r23').id_in = 2.8;
  out.IN9 = put(a1(), TBG, SEALED);
  const t9 = string(out.IN9, TBG), long = t9.rows[2], pipe9 = Object.assign({}, t9.pipe);                                          // 316-7440 → 316-5000 | plug 5000-5002 | 5002-7440
  t9.rows.splice(2, 1, Object.assign({}, long, { len_ft: 4684, count: Math.round(4684 / 31) }), row('r120', 'plug', 2, null, { state: 'closed' }), row('r121', 'tubing', 2438, pipe9));
  out.IN9.next = 122;
  out.IN10 = put(a1(), TBG, SEALED);
  const t10 = string(out.IN10, TBG), big = Object.assign({}, t10.pipe, { od_in: 4.5, id_in: 3.958, wt_ppf: 12.75 });
  t10.rows = [row('r130', 'tubing', 4000, big), row('r131', 'xover', 2), row('r132', 'tubing', 3598, Object.assign({}, t10.pipe))];
  t10.pipe = big; out.IN10.lines = []; out.IN10.next = 133;
  out.SZ1 = put(a1(), null, SURFACE);
  return out;
}

const NUM = {
  host: { top: 0, bot: 7600, od: 3.5, id: 2.992, drift: 2.867 }, od: 1.9, id: 1.61, wt: 2.9, topPerf: 9850,
  IN1: { top: 330, bot: 7000, over: 6670, above: 330, below: 600, toPerf: 2850, clear: 2.867 - 1.9, wtLen: 6629 + 31 },
  valve: 'r15', sleeve: 'r17', packer: 'r19', nipple: 'r21'
};
module.exports = { models, put, row, string, rowOf, TBG, P19, CT, SEALED, SURFACE, NUM };
