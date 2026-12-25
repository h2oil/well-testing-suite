// prism-build/tests/_schem-gen-tables.js — seeded tables with a known answer for the pasting dialogs of the Well Schematic Builder (rule R-CLOSED of
// docs/WELL-SCHEMATIC-PLAN.md: the stored well is what the text says, or the page asks, refuses or marks the doubtful reading). Not a test and not a fixture;
// the runner is tests/_schem-gen-tables-run.js.
//
//   make(seed, over?)      → case {seed, kind, f, page:{metric, comma, well}, text, truth}. Pure: the same seed gives the same case. `over` pins features of `f`
//                            to other values, everything else stays as drawn (each aspect has a random stream of its own), so a failing case can be made
//                            smaller one feature at a time. PLAIN(f) lists the ordinary value of every feature.
//   judge(app, case, o?)   → {outcome, diffs:[{topic, tier, what, stored, truth}], asked:[…], lines:[{kind, text}], button, stored}
//                            goes the way the page goes: the dialog module's own html() and act() over the page's api. o.page = true uses the real document
//                            (typing into the box, clicks); the answers are the same and it takes longer (checked by the runner with --page).
//   outcome                right    stored, and equal to the truth
//                          refused  nothing can be stored: the button is off, or a red line stands there
//                          warned   something stored differs, and a warning line or a second press names that value
//                          noted    something stored differs, and only a grey note names it (no press that confirms the reading)
//                          dropped  a value of the text is not stored (blank), and nothing says so
//                          silent   something stored is wrong, and nothing says so
//
// The truth is what the PRINTED numbers say (rounded first, summed after), never the well they came from. Every case can be decided by a person from its text
// alone; the one exception is f.foreign (no unit anywhere and a sheet in the other system), which is reported under a name of its own.
// Tolerances: depths and lengths 0.05 ft (feet and inches 0.001 ft), sizes 0.02 in, weights 2 %, angles 0.05°.
//
// Forms of release 6.2 (docs/V62-PLAN.md section 5, step 4), only on request through `over`; each has a random stream of its own, so the texts of the other cases do
// not move. truth.mustRefuse: refused is right, whatever is stored is wrong in silence. truth.mustAsk: a reading that is stored without a question is wrong in silence.
//   wrongHead:'ft'   tally, joints: the lengths are metres, the headings say feet                      mustAsk; the line has to name both units
//     wrongFi:true   with it: one tool (tally), one or two joints (joints) stand in feet and inches beside the metres. wrongHead:'none' has it too, and headings without a unit
//     unitSet        with it, tally: what "Numbers without a unit" was set to before the paste: 'ft' | 'm' | 'any' (drawn). It says nothing of a column whose heading has a unit
//   pups:true        tally: a right table in feet with more pup joints (counts needless questions)
//   ftin             tally, tops, joints in feet and inches: 'marks' 30' 6 1/2" · 'dash' 30-6 under a heading that says ft-in (mustAsk) · 'cols' Feet | Inches (mustAsk) ·
//                    'bad' one thing that nobody can read for certain (mustRefuse; c.f.bad names it)
//   blankName:true   tally: single joints under a joint, without a name (mustAsk)      blankTool:true  the name of one tool is gone (mustRefuse)
//   programme        heads:true (Setting depth, Casing size) · noTop:true (casing only, no Top column) · lostTop:true (a liner without its top, mustRefuse) ·
//                    swap:true (hole and OD of a row the other way round, mustAsk) · drawn:true (the surface casing is in the well already, mustAsk) ·
//                    ref:'land'|'sea' (the reference stands above the ground or the seabed; a cement top "surface", or 0 = mustAsk; both are stored as that depth)
'use strict';

const FT = 0.3048, KGM = 1.48816394, IN = 25.4;
const T_DEP = 0.05, T_SIZE = 0.02, T_WT = 0.02, T_ANG = 0.051;

// ── random numbers: one stream per aspect of a case ────────────────────────────────────────────────────────
function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(key) {
  let a = hash(key) || 1;
  const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.of = (l) => l[Math.floor(r() * l.length)];
  r.int = (a1, b1) => a1 + Math.floor(r() * (b1 - a1 + 1));
  r.num = (a1, b1) => a1 + r() * (b1 - a1);
  r.p = (x) => r() < x;
  r.w = (o) => { const k = Object.keys(o); let s = 0, x; k.forEach((q) => { s += o[q]; }); x = r() * s; for (const q of k) { x -= o[q]; if (x < 0) return q; } return k[k.length - 1]; };
  r.some = (l, n) => { const c = l.slice(), out = []; while (out.length < n && c.length) out.push(c.splice(Math.floor(r() * c.length), 1)[0]); return out; };
  r.mix = (l) => r.some(l, l.length);
  return r;
}
const rd = (v, dp) => { const k = Math.pow(10, dp); return Math.round(v * k) / k; };

// ── pipe: outside diameter, weight, bore (published nominal sizes) ───────────────────────────────────────────
const TUB = [[2.375, 4.7, 1.995], [2.875, 6.5, 2.441], [3.5, 9.3, 2.992], [4.5, 12.75, 3.958], [5.5, 17, 4.892]];
const CAS = [[13.375, 68, 12.415], [9.625, 47, 8.681], [9.625, 53.5, 8.535], [7, 29, 6.184], [7, 26, 6.276], [5.5, 20, 4.778], [10.75, 51, 9.85]];
const LIN = [[7, 29, 6.184], [7, 32, 6.094], [5, 18, 4.276], [5.5, 20, 4.778], [4.5, 12.6, 3.958]];
const DP = [[5, 19.5, 4.276], [4.5, 16.6, 3.826], [3.5, 13.3, 2.764], [4, 14, 3.34]];
const DC = [[6.5, 91, 2.8125], [4.75, 46.8, 2.25], [8, 147, 2.8125]];
const FRAC = { 0.125: '1/8', 0.25: '1/4', 0.375: '3/8', 0.5: '1/2', 0.625: '5/8', 0.75: '3/4', 0.875: '7/8' }, UNI = { 0.125: '⅛', 0.25: '¼', 0.375: '⅜', 0.5: '½', 0.625: '⅝', 0.75: '¾', 0.875: '⅞' };
const PIPES = { tubing: 1, casing: 1, liner: 1, dp: 1, hwdp: 1, dc: 1, pup: 1, ct: 1 };
// what a kind may be stored as: the words of a tally do not tell these apart
const SAME = { packer: ['packer', 'permpkr', 'retpkr'], retpkr: ['retpkr', 'packer'], tubing: ['tubing', 'pup'], pup: ['pup', 'tubing'], casing: ['casing', 'liner', 'pup'], liner: ['liner', 'casing', 'pup'], sssv: ['sssv', 'wrsv'], collar: ['collar', 'landcollar'], shoe: ['shoe', 'guideshoe'],
  muleshoe: ['muleshoe', 'guide'], nipple: ['nipple', 'nogo'], testpkr: ['testpkr', 'retpkr', 'packer'], guide: ['guide', 'muleshoe'], dp: ['dp'], dc: ['dc'] };

// ── known wells ──────────────────────────────────────────────────────────────────────────────────────────────
// a string as items in the unit of the sheet; every length has two decimals (or none), so sums of printed numbers are exact
function knownString(R, f) {
  const m = f.sys === 'm', L = (a, b) => rd(R.num(a, b) * (m ? FT : 1), 2), J = m ? 9.45 : 31, out = [];
  const pipe = (k, p, n, x) => out.push(Object.assign({ k: k, od: p[0], wt: p[1], id: p[2], n: n, len: rd(J * n * R.num(0.985, 1.015), 2), grade: x.grade, conn: x.conn }));
  const tool = (k, name, len, od, id) => out.push({ k: k, name: name, len: len, od: rd(od, 3), id: id == null ? null : rd(id, 3), n: 1 });
  const x = { grade: R.of(['L80', 'N80', 'P110', 'J55', 'L80']), conn: R.of(['EUE', 'BTC', 'LTC', 'STC']) };
  if (f.str === 'tubing') {
    const p = R.of(TUB), od = p[0] + 0.9;
    tool('thanger', 'Tubing hanger', L(0.8, 2.2), 10.8, p[2]);
    pipe('tubing', p, R.int(4, 14), x);
    if (R.p(0.7)) tool('sssv', R.of(['Subsurface safety valve', 'SSSV', 'Tubing retrievable safety valve']), L(4, 9), od + 0.6, p[2] - 0.2);
    pipe('tubing', p, R.int(70, 190), x);
    if (R.p(0.5)) { tool('sleeve', R.of(['Sliding sleeve', 'Sliding side door']), L(3, 5), od, p[2] - 0.18); pipe('tubing', p, R.int(1, 4), x); }
    if (R.p(0.4)) { tool('gauge', 'Permanent gauge mandrel', L(5, 8), od, p[2]); pipe('tubing', p, R.int(1, 3), x); }
    tool('packer', R.of(['Production packer', 'Packer', 'Hydraulic set packer']), L(4, 8), 5.95, p[2]);
    pipe('pup', p, 1, x); out[out.length - 1].len = L(6, 12);
    tool('nipple', R.of(['Landing nipple', 'Nipple']), L(0.9, 1.9), od, p[2] - 0.21);
    pipe('tubing', p, R.int(1, 3), x);
    tool(...(R.p(0.5) ? ['muleshoe', 'Mule shoe'] : ['guide', 'Wireline entry guide']), L(0.5, 1.5), od, p[2]);
  } else if (f.str === 'dst') {
    const p = R.of(DP), c = R.of(DC.slice(0, 2)), y = { grade: R.of(['S135', 'G105']), conn: 'NC50' };
    pipe('dp', p, R.int(140, 260), y);
    tool('slipjt', 'Slip joint', L(18, 30), 5, 2.25); if (R.p(0.6)) tool('slipjt', 'Slip joint', L(18, 30), 5, 2.25);
    pipe('dc', c, R.int(3, 9), { grade: '', conn: 'NC46' });
    tool('circval', 'Circulating valve', L(3, 7), 5, 2.25);
    tool('tester', 'Tester valve', L(12, 20), 5, 2.25);
    if (R.p(0.7)) tool('carrier', 'Gauge carrier', L(8, 14), 5.03, 2.25);
    if (R.p(0.6)) tool('jar', 'Hydraulic jar', L(6, 11), 5, 2.25);
    tool('safetyjt', 'Safety joint', L(1.5, 3), 5, 2.25);
    tool('testpkr', R.of(['Retrievable packer', 'Test packer']), L(4, 7), 5.75, 2.25);
    tool('bullplug', R.of(['Bull plug', 'Bull nose']), L(0.8, 2), 4.75, null);
  } else {
    const lin = f.str === 'liner', p = R.of(lin ? LIN : CAS), k = lin ? 'liner' : 'casing';
    if (lin) tool('linerhanger', 'Liner hanger', L(8, 16), p[0] + 1.2, p[2]); else if (R.p(0.5)) tool('changer', 'Casing hanger', L(1, 2.5), p[0] + 3, p[2]);
    pipe(k, p, R.int(lin ? 30 : 60, lin ? 90 : 230), x);
    if (R.p(0.3) && !lin) { const q = CAS.filter((c) => c[0] === p[0] && c[1] !== p[1])[0]; if (q) pipe(k, q, R.int(10, 40), x); }
    tool('collar', 'Float collar', L(1, 2), p[0] + 0.8, null);
    pipe(k, p, R.int(1, 3), x);
    tool('shoe', R.of(['Float shoe', 'Casing shoe']), L(1, 2.5), p[0] + 0.8, null);
  }
  return out;
}
// tangent / radius math of minimum curvature, only to print a TVD column
function tvdOf(st) {
  let v = st[0].md, p = st[0]; const out = [v], r = Math.PI / 180;
  st.slice(1).forEach((q) => { const c = Math.cos((q.inc - p.inc) * r) - Math.sin(p.inc * r) * Math.sin(q.inc * r) * (1 - Math.cos((q.azi - p.azi) * r)), b = Math.acos(Math.max(-1, Math.min(1, c))), k = b < 1e-9 ? 1 : 2 / b * Math.tan(b / 2);
    v += (q.md - p.md) / 2 * (Math.cos(p.inc * r) + Math.cos(q.inc * r)) * k; out.push(v); p = q; });
  return out;
}

// ── printing ────────────────────────────────────────────────────────────────────────────────────────────────
function prn(v, dp, f) {
  if (v == null || !isFinite(v)) return '';
  let s = Math.abs(v).toFixed(dp).split('.'), a = s[0], b = s[1];
  if (f.thou && a.length > 3) a = a.replace(/\B(?=(\d{3})+$)/g, f.dc ? (f.thou === 'space' && f.delim !== 'spaces' ? ' ' : '.') : ',');
  return (v < 0 ? '-' : '') + a + (b ? (f.dc ? ',' : '.') + b : '');
}
// a length in feet and inches, to 1/8 in; the printed value is the truth, so every value is put on a whole 1/8 in first (snap)
const snap = (v) => Math.round(v * 96) / 96;
function ftIn(v, st) {      // st: {way: 'marks'|'words'|'dashed'|'dash'|'dec', bad}
  const n = Math.round(v * 96), ft = Math.floor(n / 96), e = n - ft * 96, w = Math.floor(e / 8), q = (e - w * 8) / 8, i = q ? (w || /^dash/.test(st.way) ? w + ' ' : '') + FRAC[q] : String(w);      // 2-0 1/2: with a dash the inches keep their 0, else it reads as 2-1/2
  if (st.way === 'dec') return ft + '.' + w;
  return st.way === 'words' ? ft + ' ft ' + i + ' in' : st.way === 'dash' ? ft + '-' + i : ft + "'" + (st.way === 'dashed' ? '-' : ' ') + i + '"';
}
const inchOnly = (v) => { const e = Math.round(v * 96) % 96, w = Math.floor(e / 8), q = (e - w * 8) / 8; return q ? (w ? w + ' ' : '') + FRAC[q] : String(w); };
const footOnly = (v) => String(Math.floor(Math.round(v * 96) / 96));
function dist62(f, d) { return f.ftin ? /^(?:no|cum|rem|date|maxod|drift)$/.test(d) : f.blankName ? !/^(?:rem|serial|date)$/.test(d) : true; }      // the other columns of the new forms: none that is printed another way, none that says something of a joint
// how the depths of a table are printed: numbers, or feet and inches
function depText(seed, f, dp) {
  if (!f.ftin || f.ftin === 'cols') return (v) => prn(v, dp, f);
  const R = rng(seed + ':ftin'), st = { way: f.ftin === 'dash' ? 'dash' : f.bad === 'dashft' ? 'dash' : f.bad === 'dec' ? 'dec' : R.of(['marks', 'marks', 'words', 'dashed']) };
  return (v) => ftIn(v, st);
}
// 'bad': one cell of a feet and inches table is spoiled (12 inches or more, decimals in the feet, a minus)
function spoil(seed, f, C, rows, key) {
  if (!/^(?:over|decft|minus)$/.test(f.bad || '')) return;
  const R = rng(seed + ':spoil'), at = R.of(rows), c = C.filter((x) => x.key === key)[0], g = c.get;
  c.get = (r) => { const t = g(r); if (r !== at) return t; return f.bad === 'minus' ? '-' + t : f.bad === 'decft' ? t.replace(/^(\d+)/, '$1.5') : t.replace(/^(\d+)( ft |'-?\s?)(.*?)("| in)$/, (x, a, b, i, d) => a + b + (12 + R.int(0, 7)) + d); };
}
function inch(od, st, f) {
  const w = Math.floor(od), q = od - w;
  if (st === 'dec' || (q && !FRAC[q])) return prn(od, q === 0 ? 0 : (q * 10 % 1 ? (q * 100 % 1 ? 3 : 2) : 1), f);
  if (!q) return String(w);
  return st === 'uni' ? w + UNI[q] : (w + (st === 'space' ? ' ' : '-') + FRAC[q]);
}
const sizeText = (od, f, bare) => (f.dia === 'mm' ? prn(od * IN, 1, f) + (bare ? '' : ' mm') : inch(od, f.sizeFmt, f) + (bare ? '' : f.inMark));
const wtText = (w, f, bare) => (f.wtu === 'kg/m' ? prn(w * KGM, 2, f) + (bare ? '' : ' kg/m') : prn(w, rd(w, 0) === w ? 0 : (rd(w, 1) === w ? 1 : 2), f) + (bare ? '' : f.wtMark));
// rows of cells → text; a separator inside a cell is quoted as a spreadsheet does it
function join(grid, f) {
  const n = Math.max(...grid.map((r) => r.length)), pad = (r) => { const o = r.slice(); while (o.length < n) o.push(''); return o; };
  if (f.delim === 'spaces') { const g = grid.map(pad), w = []; for (let i = 0; i < n; i++) w[i] = Math.max(...g.map((r) => String(r[i]).length)); return g.map((r) => r.map((c, i) => String(c).padEnd(w[i] + 3)).join('').replace(/\s+$/, '')).join('\n'); }
  if (f.delim === 'pipes') return grid.map((r) => (f.bare ? pad(r).join(' | ') : '| ' + pad(r).join(' | ') + ' |')).join('\n');
  const d = { tab: '\t', comma: ',', semi: ';' }[f.delim], q = (c) => { c = String(c); return f.delim !== 'tab' && (c.includes(d) || c.includes('"')) ? '"' + c.replace(/"/g, '""') + '"' : c; };
  return grid.map((r) => pad(r).map(q).join(d)).join('\n');
}
// headings: [ordinary, others…]
const HEAD = {
  name: ['Item', 'Description', 'Component', 'Tool', 'Equipment', 'Item description', 'Tool description', 'Assembly', 'Joint / tool'], len: ['Length', 'Len', 'Lgth', 'Overall length', 'Total length', 'Tally length', 'Length run', 'Effective length'],
  top: ['Top', 'Top depth', 'From', 'Top MD', 'Depth top', 'Depth from', 'Start depth'], bot: ['Bottom', 'Btm', 'To', 'Bottom depth', 'Bottom MD', 'Depth to', 'End depth', 'Base', 'Btm depth'],
  od: ['OD', 'O.D.', 'Size', 'Nominal OD', 'Outside diameter', 'Nom. size', 'Body OD', 'Pipe size'], id: ['ID', 'I.D.', 'Inside diameter', 'Bore', 'Nominal ID', 'Min ID'], wt: ['Weight', 'Wt', 'Nominal weight', 'Unit weight', 'Lin. weight', 'Nom. wt'],
  n: ['Joints', 'Jts', 'No. of joints', 'Qty', 'Quantity', 'Number of joints', '# jts'], grade: ['Grade', 'Steel grade', 'Material'], conn: ['Connection', 'Conn.', 'Thread'], range: ['Interval', 'Depth range', 'Depth interval', 'From - to', 'Depth'],
  string: ['String', 'Casing', 'Casing string', 'Section', 'Type'], hole: ['Hole size', 'Hole', 'Bit size'], shoe: ['Shoe', 'Shoe depth', 'Setting depth', 'Set at', 'Shoe MD', 'Bottom'], toc: ['TOC', 'Cement top', 'Top of cement'],
  md: ['MD', 'Measured depth', 'Meas. depth', 'M.D.', 'Depth', 'AHD', 'MD RKB', 'Survey depth', 'Along hole depth'], inc: ['Inc', 'Inclination', 'Incl', 'Incl.', 'Deviation', 'Dev', 'Angle', 'Drift angle'], azi: ['Azi', 'Azimuth', 'Az', 'Azim', 'Azim.', 'Direction', 'Hole direction', 'Dir', 'Azi grid', 'Azimuth (true)'],
  form: ['Formation', 'Name', 'Marker', 'Zone', 'Layer', 'Reservoir', 'Unit', 'Formation name', 'Formation top', 'Stratigraphy'], ftop: ['Top', 'Top MD', 'MD', 'Depth', 'Top depth', 'MD top', 'From', 'Depth MD', 'Measured depth', 'Top (MD)'], fbot: ['Base', 'Bottom', 'Base MD', 'To', 'Bottom depth', 'Btm'],
  jno: ['Joint', 'Jt', 'No.', 'Jt no.', 'Joint no.', '#', 'Joint number'], jlen: ['Length', 'Joint length', 'Len', 'Measured length', 'Tally'],
};
const DIST = {      // columns that are not asked for: heading(s), unit kind
  no: [['No.', '#', 'Row', 'Pos', 'Nr', 'Item no.'], ''], cum: [['Cumulative', 'Cum. length', 'Running total', 'Cum', 'Accumulated length'], 'dep'], maxod: [['Max OD', 'Max. OD', 'Coupling OD', 'Upset OD', 'Tool joint OD'], 'dia'], drift: [['Drift', 'Drift ID', 'Drift diameter'], 'dia'],
  totwt: [['Total weight', 'Weight in air', 'String weight', 'Cum. weight'], 'lb'], tvd: [['TVD', 'Top TVD', 'TVD bottom'], 'dep'], avg: [['Joint length', 'Avg joint length', 'Length per joint', 'Average length'], 'dep'], rem: [['Remarks', 'Comment', 'Notes'], ''], date: [['Date', 'Date run'], ''],
  burst: [['Burst', 'Burst rating'], 'psi'], torque: [['Make-up torque', 'Torque'], 'ft-lb'], vol: [['Volume', 'Capacity'], 'bbl'], serial: [['Serial no.', 'S/N'], ''],
  ns: [['N/S', 'North', 'Northing'], 'dep'], ew: [['E/W', 'East', 'Easting'], 'dep'], dls: [['DLS', 'Dogleg', 'Dogleg severity'], 'dls'], vs: [['VS', 'V. Sect', 'Vertical section'], 'dep'], cl: [['CL', 'Course length', 'Course'], 'dep'], tf: [['Toolface', 'TFO'], '°'], tool: [['Survey tool', 'Tool'], ''],
  thick: [['Thickness', 'Gross thickness', 'Isopach'], 'dep'], tvdss: [['TVDSS', 'Top TVDSS', 'Subsea'], 'dep'], prog: [['Prognosis', 'Prognosed top', 'Planned top'], 'dep'], net: [['Net pay', 'Net'], 'dep'], age: [['Age'], 'Ma'], por: [['Porosity'], '%'], pres: [['Pressure'], 'psi'], rock: [['Lithology', 'Rock'], ''],
};

// ── the features of a case ───────────────────────────────────────────────────────────────────────────────────
function features(seed, kind) {      // kind: a forced kind. It is set after the kind of the seed is drawn, so the random stream stays in step, and before anything that depends on it
  const R = rng(seed + ':f'), f = {};
  f.kind = R.w({ tally: 48, survey: 18, tops: 18, joints: 6, prog: 7, stack: 3 }); if (kind) f.kind = kind;
  f.sys = R.p(0.5) ? 'ft' : 'm';
  f.dia = f.sys === 'ft' ? 'in' : (R.p(0.6) ? 'in' : 'mm');
  f.wtu = f.sys === 'ft' || R.p(0.55) ? 'lb/ft' : 'kg/m';
  f.str = R.w({ tubing: 50, dst: 20, casing: 16, liner: 14 });
  f.unitAt = R.w(f.kind === 'survey' || f.kind === 'tops' ? { brackets: 40, comma: 10, space: 8, row: 14, title: 8, column: f.kind === 'tops' ? 7 : 0, cell: 6, none: 14 } : { brackets: 42, comma: 9, space: 7, row: 14, title: 8, column: 5, cell: 7, none: 14 });
  f.delim = R.w({ tab: 58, comma: 14, semi: 10, pipes: 7, spaces: 11 });
  f.dc = R.p(f.sys === 'm' ? 0.3 : 0.08); f.thou = R.p(0.25) ? (R.p(0.5) ? 'space' : 'mark') : '';
  f.sizeFmt = R.w({ dash: 50, space: 14, dec: 28, uni: 8 }); f.inMark = R.w({ '"': 70, ' in': 20, '”': 10 }); f.wtMark = R.w({ '#': 45, ' lb/ft': 35, ' ppf': 20 });
  f.size = R.w({ both: 45, cols: 30, name: 25 });
  f.depths = R.w({ len: 34, all: 26, topbot: 14, botlen: 12, range: 8, toplen: 6 });
  f.start = R.p(0.45) ? 1 : 0; f.up = R.p(0.18); f.syn = R.p(0.55); f.shuf = R.p(0.35); f.case_ = R.w({ as: 80, upper: 14, lower: 6 });
  f.total = R.p(0.15); f.blank = R.p(0.15); f.title = R.p(0.2) || f.unitAt === 'title'; f.singles = R.p(0.25); f.jtName = R.p(0.3); f.count = R.w({ none: 45, col: 40, name: 15 }); f.repeat = R.p(0.05); f.head2 = R.p(0.06); f.nohead = R.p(0.05);
  const all = { tally: ['no', 'cum', 'maxod', 'drift', 'totwt', 'tvd', 'avg', 'rem', 'date', 'burst', 'torque', 'vol', 'serial'], survey: ['no', 'tvd', 'ns', 'ew', 'dls', 'vs', 'cl', 'tf', 'tool', 'date', 'rem', 'tvdss'], tops: ['no', 'tvd', 'tvdss', 'thick', 'prog', 'net', 'age', 'por', 'pres', 'rock', 'rem'], joints: ['cum', 'rem', 'date', 'drift'], prog: ['no', 'burst', 'drift', 'rem', 'totwt', 'vol'], stack: ['no', 'cum'] }[f.kind];
  f.dist = R.p(0.3) ? [] : R.some(all, R.of([1, 1, 2, 3]));
  f.quad = R.p(0.06); f.dp = R.w({ 2: 65, 1: 20, 0: 15 }) * 1; f.zero = R.p(0.75); f.base = R.p(0.35); f.numName = R.p(0.25); f.only = R.w({ md: 94, tvd: 6 });
  f.well = R.w({ empty: 50, cased: 22, full: 18, deviated: 10 }); f.route = R.p(0.5) ? 'tally' : 'describe';
  f.bare = f.delim === 'pipes' && hash(seed + ':bare') % 2 === 0;      // upright lines between the cells only, none at the edges: a blank first cell starts the line with one
  f.metric = R.p(0.72) ? f.sys === 'm' : f.sys !== 'm'; f.foreign = false; f.pageComma = f.dc && R.p(0.35);
  return f;
}
function settle(f) {      // features that need each other: only tables that a person can read
  if (f.unitAt === 'none' && f.sys !== (f.metric ? 'm' : 'ft')) f.foreign = true;
  if (f.kind === 'joints') { f.str = 'tubing'; f.well = 'full'; if (/^(row|title|column)$/.test(f.unitAt)) f.unitAt = 'brackets'; f.foreign = f.unitAt === 'none' && f.foreign; }
  if (f.kind === 'survey' && f.unitAt === 'cell') f.unitAt = 'brackets';
  if (f.unitAt === 'title') f.title = true;
  if (f.nohead) { if (/^(brackets|comma|space|row|column)$/.test(f.unitAt)) f.unitAt = 'cell'; f.dist = []; f.head2 = false; f.repeat = false; f.shuf = false; f.syn = false; if (f.kind !== 'tops' && f.kind !== 'joints') f.nohead = false; }
  if (f.head2) { if (f.kind !== 'survey') f.head2 = false; else if (f.unitAt === 'row') f.unitAt = 'brackets'; }
  if (f.delim === 'spaces' && f.thou === 'space') f.thou = 'mark';
  if (f.kind === 'tops' && f.only === 'tvd') { f.base = false; f.dist = f.dist.filter((d) => !/tvd|prog/.test(d)); if (f.nohead) f.only = 'md'; }
  if (f.up && f.kind === 'survey') f.up = false;
  if (f.str === 'dst' && f.start) f.start = 0;
  if (f.kind === 'prog' || f.kind === 'stack') { f.up = false; f.total = false; f.singles = false; }
  if (f.count === 'name' && f.size === 'cols') f.count = 'col';
  return f;
}
function settle62(seed, f) {      // the forms on request: what each needs to be one that a person can decide
  const head = () => { if (!/^(?:brackets|comma|space|row)$/.test(f.unitAt)) f.unitAt = 'brackets'; f.nohead = false; f.foreign = false; }, feet = () => { f.sys = 'ft'; f.dia = 'in'; f.wtu = 'lb/ft'; };
  if (f.wrongHead) { f.sys = 'm'; f.dia = 'in'; f.wtu = 'lb/ft'; head(); if (f.kind === 'tally') { if (f.str === 'dst') f.str = 'tubing'; if (f.count === 'none') f.count = 'col'; } }
  if (f.wrongHead === 'none') { f.wrongFi = true; f.unitAt = 'none'; }
  if (f.wrongFi) { f.depths = 'len'; f.total = false; f.thou = ''; f.dist = f.dist.filter((d) => dist62({ ftin: true }, d)); }
  if (f.unitSet === 'any') f.unitSet = rng(seed + ':unitSet').of(['', 'ft', 'm']);
  if (f.pups) { feet(); head(); f.str = 'tubing'; f.metric = false; }
  if (f.ftin) {
    feet(); head(); f.thou = ''; f.only = 'md'; f.head2 = false; f.dist = f.dist.filter((d) => dist62(f, d)); if (f.depths === 'range') f.depths = 'all';
    if (f.ftin === 'bad') { f.bad = f.bad || rng(seed + ':bad').of(['over', 'decft', 'minus', 'dashft', 'dec', 'metre']); if (f.unitAt === 'space') f.unitAt = 'brackets'; f.total = false; }
    if (f.ftin === 'cols') { f.total = false; f.repeat = false; f.base = false; f.depths = 'len'; f.unitAt = 'brackets'; f.dist = f.dist.filter((d) => d !== 'cum'); }
    if (f.ftin === 'dash') f.unitAt = f.unitAt === 'space' ? 'brackets' : f.unitAt;
  }
  if (f.blankName) { f.singles = true; f.up = false; f.repeat = false; f.blank = false; f.jtName = false; f.total = false; f.dist = f.dist.filter((d) => dist62(f, d)); if (f.count === 'name') f.count = 'none'; }
  if (f.blankTool && f.size === 'name') f.size = 'both';
  if (f.kind === 'prog' && (f.heads || f.noTop || f.lostTop || f.swap || f.drawn || f.ref)) { f.well = f.drawn ? 'surf' : f.ref ? 'ref' + f.ref : 'empty'; if (f.unitAt === 'none') { f.unitAt = 'brackets'; f.foreign = false; } }
  return f;
}
// the ordinary value of every feature, in the order in which a failing case is made smaller
const PLAIN = { well: 'empty', dist: [], syn: false, shuf: false, case_: 'as', bare: false, delim: 'tab', dc: false, pageComma: false, thou: '', total: false, blank: false, title: false, singles: false, jtName: false, count: 'none', repeat: false, head2: false, nohead: false, up: false, start: 0,
  unitAt: 'brackets', depths: 'len', size: 'both', sizeFmt: 'dash', inMark: '"', wtMark: '#', dp: 2, zero: true, base: false, numName: false, quad: false, only: 'md', dia: 'in', wtu: 'lb/ft', sys: 'ft', metric: false };

// a table: columns [{key, d (distractor), unit:'dep'|'dia'|'wt'|…, get(row)}] + rows → {text}
function table(seed, f, cols, rows, o) {
  o = o || {};
  const R = rng(seed + ':heads'), Q = rng(seed + ':order'), lab = { dep: f.sys, dia: f.dia, wt: f.wtu, lb: f.sys === 'ft' ? 'lb' : 'kg', psi: 'psi', 'ft-lb': 'ft-lb', bbl: 'bbl', '°': '°', dls: f.sys === 'ft' ? '°/100ft' : '°/30m', Ma: 'Ma', '%': '%' };
  const inch1 = R.p(0.5) ? 'in' : 'inch', dep0 = f.sys === 'm' ? 'm' : R.of(['ft', 'ft', 'feet']), br = R.of(['()', '()', '[]']);
  const dep1 = f.wrongHead ? rng(seed + ':wrongHead').of(['ft', 'ft', 'feet']) : f.ftin === 'dash' || f.bad === 'dec' ? rng(seed + ':ftinHead').of(['ft-in', 'ft-in', 'ft in']) : f.bad === 'metre' ? 'm' : dep0;
  let C = cols.map((c) => { const l = c.d ? DIST[c.d][0] : HEAD[c.key] || [c.head], pick = 1 + R.int(0, Math.max(0, l.length - 2)); return Object.assign({ head: f.syn ? (R.p(0.75) ? l[Math.min(pick, l.length - 1)] : l[0]) : l[0], unit: c.d ? DIST[c.d][1] : c.unit || '' }, c); });
  if (f.heads && f.kind === 'prog') C.forEach((c) => { const Q1 = rng(seed + ':heads62' + (c.key || c.d)); if (c.key === 'shoe') c.head = Q1.of(['Setting depth', 'Setting depth', 'Set depth', 'Shoe depth']); if (c.key === 'od') c.head = Q1.of(['Casing size', 'Casing size', 'Casing OD', 'Size']); if (c.key === 'string') c.head = Q1.of(['Casing string', 'String', 'Section']); });
  // two columns never carry one heading
  C.forEach((c, i) => { const l = c.d ? DIST[c.d][0] : HEAD[c.key] || [c.head]; const used = C.slice(0, i).map((x) => x.head.toLowerCase()); if (used.includes(c.head.toLowerCase())) c.head = l.filter((h) => !used.includes(h.toLowerCase()))[0] || c.head; });
  if (C.some((c) => c.key === 'len' && c.head === 'Total length') && C.some((c) => c.d === 'cum')) C.filter((c) => c.key === 'len')[0].head = 'Length';
  if (f.shuf) { const first = C.filter((c) => c.lead), rest = C.filter((c) => !c.lead); C = first.concat(Q.mix(rest)); if (Q.p(0.35) && !o.keepFirst) C = Q.mix(C); }
  const uname = (c) => (c.unit === 'dia' ? (f.dia === 'mm' ? 'mm' : inch1) : c.unit === 'dep' ? dep1 : lab[c.unit] || '');
  const cs = (h) => (f.case_ === 'upper' ? h.toUpperCase() : f.case_ === 'lower' ? h.toLowerCase() : h);
  // measuring units stand in the headings of the columns that are not depths even when the depths have theirs elsewhere (Burst (psi))
  const head = C.map((c) => { const u = uname(c), h = cs(c.head); if (!u) return h; if (f.unitAt === 'brackets' || (/^(psi|ft-lb|bbl|Ma|%|°|dls|lb)$/.test(c.unit) && f.unitAt !== 'row')) return h + ' ' + br[0] + u + br[1]; if (f.unitAt === 'comma') return h + ', ' + u; if (f.unitAt === 'space') return h + ' ' + u; return h; });
  let grid = [];
  if (!f.nohead) {
    if (f.head2) { const two = head.map((h) => { const i = h.indexOf(' '); return i < 0 ? [h, ''] : [h.slice(0, i), h.slice(i + 1)]; }); grid.push(two.map((x) => x[0])); grid.push(two.map((x) => x[1])); } else grid.push(head);
    if (f.unitAt === 'column') { const at = C.length; grid[0].splice(at, 0, cs('Unit')); }
    if (f.unitAt === 'row') { const b = R.p(0.4); grid.push(C.map((c) => { const u = uname(c); return u ? (b ? '(' + u + ')' : u) : ''; })); }
  }
  const nh = grid.length, body = rows.map((r) => { const l = C.map((c) => { let v = c.get(r); v = v == null ? '' : String(v); if (v && f.unitAt === 'cell' && (c.unit === 'dep' || c.unit === 'dia' || c.unit === 'wt') && !c.textUnit && !c.bare) v += c.unit === 'dia' && f.dia === 'in' ? (f.inMark === ' in' ? ' in' : f.inMark) : ' ' + uname(c); return v; }); if (f.unitAt === 'column' && !f.nohead) l.push(f.sys); return l; });
  if (f.ditto) {      // only on request (docs/V61-PLAN.md 1.4): what stands under the same value is written as a ditto mark; 'len' also under equal lengths
    const Q = rng(seed + ':ditto'), M = Q.of(['"', '"', "''", '\u201d', 'ditto', 'do', 'do.', '-do-', 'Ditto', 'mix']), was = body.map((r) => r.slice());
    for (let i = 1; i < body.length; i++) C.forEach((c, j) => { if (was[i][j] !== '' && was[i][j] === was[i - 1][j] && (/^(?:name|od|id|wt|grade)$/.test(c.key || '') || (f.ditto === 'len' && c.key === 'len')) && Q.p(0.8)) body[i][j] = M === 'mix' ? Q.of(['"', 'ditto', '-do-']) : M; });
  }
  if (f.repeat && body.length > 6 && !f.nohead) body.splice(Math.floor(body.length / 2), 0, ...grid.slice(0, nh).map((r) => r.slice()));
  if (f.blank && body.length > 3) { const at = R.int(2, body.length - 1); body.splice(at, 0, C.map(() => '')); }
  if (o.total) { const t = o.total, l = C.map((c) => (c.key === (o.nameKey || 'name') ? R.of(['Total', 'TOTAL', 'Total length', 'Sum']) : (c.key === 'len' || c.key === 'jlen' ? (t.text || ((v) => prn(v, 2, f)))(t.len) : (c.key === 'n' && t.n ? String(t.n) : '')))); if (f.total) body.push(l); }
  grid = grid.concat(body);
  let text = join(grid, f);
  if (f.blank && f.delim === 'tab') text = text.replace(/^\t+$/gm, '');
  if (f.title) {
    const t = [R.of(['Well A-12', 'Well 7/12-A-3', 'OPERATOR ENERGY LTD', 'Well B-04 ST2']) + ' ' + (o.what || 'tally')]; if (R.p(0.5)) t.push(R.of(['Rev 2, 14/03/2026', 'Date: 2026-03-14', 'Rig 21']));
    if (f.unitAt === 'title') t.push(R.of(['All depths in ', 'Depths and lengths in ']) + (f.sys === 'm' ? 'metres' : 'feet') + (o.dia ? ', diameters in ' + (f.dia === 'mm' ? 'mm' : 'inches') + ', weights in ' + f.wtu : ''));
    text = t.join('\n') + '\n' + text;
  }
  const heads = {}; if (!f.nohead) C.forEach((c) => { heads[c.d ? 'd:' + c.d : c.key] = c.head; });      // the heading of each column as it stands in the table, without its unit
  return { text: text, cols: C.map((c) => c.d || c.key), heads: heads };
}
const canon = (f) => (f.sys === 'm' ? 1 / FT : 1);      // a depth of the sheet in feet

function make(seed, over) {
  const f = settle62(seed, settle(Object.assign(features(seed, over && over.kind), over || {}))), c = { seed: seed, kind: f.kind, f: f, page: Object.assign({ metric: !!f.metric, comma: !!f.pageComma, well: f.well }, f.unitSet ? { unit: f.unitSet } : {}) };
  Object.assign(c, ({ tally: mkTally, survey: mkSurvey, tops: mkTops, joints: mkJoints, prog: mkProg, stack: mkStack })[f.kind](seed, f));
  return c;
}
function rowsOf(seed, f) {      // the items of a string as printed rows, top down, with depths
  const R = rng(seed + ':well:' + f.str + f.sys), items = knownString(R, f), S = rng(seed + ':singles'), out = [], jl = f.sys === 'm' ? 9.45 : 31;
  if (f.pups) { const V = rng(seed + ':pups'), i = items.findIndex((x) => x.k === 'tubing' && x.n > 20), n = V.int(1, 3); for (let k = 0; k < n; k++) items.splice(i + 1, 0, Object.assign({}, items[i], { k: 'pup', n: 1, len: rd(V.num(3.8, 14), 2) })); }
  let at = f.str === 'liner' ? rd((f.sys === 'm' ? 1 : 3.28) * R.num(1800, 2600), 1) : f.start ? rd(R.num(15, 95) * (f.sys === 'm' ? FT : 1), 2) : 0;
  if (f.ftin) at = snap(at);
  const top0 = at;
  if (f.singles) {      // some joints one by one beside the runs, as a tally comes from the pipe deck
    const i = items.findIndex((x) => PIPES[x.k] && x.k !== 'pup' && x.n > 3), p = items[i], n = S.int(2, 6), one = []; let L = 0;
    if (i >= 0) { for (let k = 0; k < n; k++) { const l = rd(jl * S.num(0.97, 1.03), 2); one.push(Object.assign({}, p, { n: 1, len: l, single: k + 1 })); L += l; } const rest = Object.assign({}, p, { n: p.n - n, len: rd(p.len - L, 2) }); items.splice(i, 1, ...(rest.len > 5 && rest.n > 0 ? one.concat([rest]) : one)); }
  }
  const D2 = f.ftin ? 9 : 2; if (f.ftin) items.forEach((x) => { x.len = snap(x.len); });
  if (f.wrongFi) { const t = rng(seed + ':wrongFi').of(items.filter((x) => !PIPES[x.k])); t.len = snap(t.len / FT) * FT; t.fi = true; }
  if (f.blankName) items.forEach((x) => { if (x.single > 1) x.blank = true; });
  if (f.blankTool) { const t = items.filter((x) => !PIPES[x.k] && x.len < 12 * (f.sys === 'm' ? FT : 1)); rng(seed + ':blankTool').of(t).blank = true; }      // short: a long tool without a name could be a joint
  items.forEach((x) => { const y = Object.assign({}, x, { top: rd(at, D2) }); at = rd(at + x.len, D2); y.bot = at; out.push(y); });
  return { rows: out, top: top0, bot: at };
}
const NOUN = { tubing: 'Tubing', casing: 'Casing', liner: 'Liner', dp: 'Drill pipe', dc: 'Drill collars', pup: 'Pup joint' };
function itemName(seed, f, r) {
  const st = rng(seed + ':name').int(0, 2);
  if (r.blank) return '';
  if (!PIPES[r.k]) return r.name;
  let n = NOUN[r.k];
  if (f.size !== 'cols') { const sz = sizeText(r.od, f), w = r.k === 'pup' ? '' : ' ' + wtText(r.wt, f), g = r.grade && st !== 2 ? ' ' + r.grade : ''; n = st === 1 ? sz + w + g + ' ' + n.toLowerCase() : n + ' ' + sz + w + g; }
  if (r.single && f.jtName) n += ' jt ' + r.single; else if (f.count === 'name' && r.n > 1) n += ' (' + r.n + ' jts)';
  return n;
}
function tallyCols(seed, f) {
  const d2 = depText(seed, f, 2), bare = f.blankName && rng(seed + ':blankCells').p(0.5), C = [{ key: 'name', lead: true, get: (r) => itemName(seed, f, r) }];
  if (f.count === 'col') C.push({ key: 'n', get: (r) => (r.blank && bare ? '' : r.n) });
  if (f.size !== 'name') { C.push({ key: 'od', unit: 'dia', get: (r) => sizeText(r.od, f, true) }, { key: 'id', unit: 'dia', get: (r) => (r.id == null ? '' : f.dia === 'mm' ? prn(r.id * IN, 1, f) : prn(r.id, 3, f)) }, { key: 'wt', unit: 'wt', get: (r) => (PIPES[r.k] ? wtText(r.wt, f, true) : '') }); if (rng(seed + ':g').p(0.5)) C.push({ key: 'grade', get: (r) => r.grade || '' }); }
  const D = { len: { key: 'len', unit: 'dep', get: (r) => (r.fi ? ftIn(r.len / FT, { way: 'marks' }) : d2(r.len)) }, top: { key: 'top', unit: 'dep', get: (r) => d2(r.top) }, bot: { key: 'bot', unit: 'dep', get: (r) => d2(r.bot) }, range: { key: 'range', unit: 'dep', get: (r) => d2(r.top) + rng(seed + ':dash').of([' - ', ' to ', ' – ', '-']) + d2(r.bot) } };
  if (bare) C.forEach((c) => { if (/^(?:od|id|wt|grade)$/.test(c.key)) { const g = c.get; c.get = (r) => (r.blank ? '' : g(r)); } });
  if (f.ftin === 'cols') C.push({ key: 'foot', head: 'Feet', get: (r) => footOnly(r.len) }, { key: 'inch', head: 'Inches', get: (r) => inchOnly(r.len) });
  else C.push(...({ len: ['len'], all: ['len', 'top', 'bot'], topbot: ['top', 'bot'], botlen: ['len', 'bot'], toplen: ['top', 'len'], range: ['range'] })[f.depths].map((k) => D[k]));
  const X = { no: (r) => r.i, cum: (r) => d2(r.cum), maxod: (r) => (f.dia === 'mm' ? prn((r.od + (PIPES[r.k] ? 0.9 : 0)) * IN, 1, f) : prn(r.od + (PIPES[r.k] ? 0.9 : 0), 3, f)), drift: (r) => (r.id == null ? '' : f.dia === 'mm' ? prn((r.id - 0.125) * IN, 1, f) : prn(r.id - 0.125, 3, f)), totwt: (r) => (r.wt ? prn(r.wt * r.len * (f.sys === 'm' ? KGM : 1), 0, f) : prn(120, 0, f)),
    tvd: (r) => d2(r.top * 0.93), avg: (r) => d2(r.len / r.n), rem: (r) => (r.i % 3 === 1 ? ['tested 5000 psi', 'run 2', 'drifted 2.867', 'checked 3 times'][r.i % 4] : ''), date: () => '14/03/2026', burst: (r) => (r.wt ? prn(rd(8000 + 137 * r.od, 0), 0, f) : ''), torque: (r) => (r.wt ? prn(2500, 0, f) : ''), vol: (r) => prn(r.len * 0.0087, 2, f), serial: (r) => (PIPES[r.k] ? '' : 'A' + (1200 + r.i)) };
  // a table without a length column gets no "joint length" beside its depths, and a cumulative length only where the string starts at 0
  f.dist.forEach((d) => { if (!X[d] || (d === 'avg' && (f.count !== 'col' || !/len|all/.test(f.depths))) || (d === 'cum' && f.depths !== 'len' && f.start)) return; const c = { d: d, get: X[d] }; if (d === 'no') C.unshift(Object.assign(c, { lead: true })); else if (d === 'rem' || d === 'date') C.push(c); else C.splice(C.length - (rng(seed + ':at' + d).p(0.5) ? 1 : 0), 0, c); });
  return C;
}
function strTruth(f, W) {      // canonical truth of a string; what the text does not state is null
  const k = canon(f), sized = f.size !== 'name';
  const dep = /all|topbot|botlen|toplen|range/.test(f.depths);
  return { role: f.str === 'tubing' || f.str === 'dst' ? 'tubing' : 'casing', topStated: dep, top: dep ? W.top * k : 0, items: W.rows.map((r) => ({ k: r.k, name: r.name || NOUN[r.k], pipe: !!PIPES[r.k], len: r.len * k, od: PIPES[r.k] || sized ? r.od : null, od0: r.od, id: sized ? r.id : null, id0: r.id, wt: PIPES[r.k] && !(f.size === 'name' && r.k === 'pup') ? r.wt : null, wt0: r.wt || null, n: f.count !== 'none' && PIPES[r.k] ? r.n : null, single: !!r.single })) };
}
function mkTally(seed, f) {
  const W = rowsOf(seed, f), C = tallyCols(seed, f), P = f.up ? W.rows.slice().reverse() : W.rows; let cum = 0;
  P.forEach((r, i) => { r.i = i + 1; cum = rd(cum + r.len, f.ftin ? 9 : 2); r.cum = cum; }); spoil(seed, f, C, P, /len|all|botlen|toplen/.test(f.depths) ? 'len' : 'bot');
  const T = table(seed, f, C, P, { total: { text: depText(seed, f, 2), len: cum, n: P.reduce((a, r) => a + r.n, 0) }, what: f.str === 'casing' ? 'casing tally' : f.str === 'liner' ? 'liner tally' : f.str === 'dst' ? 'test string' : 'tubing tally', dia: true });
  const S = strTruth(f, W); if (f.str === 'liner' && !S.topStated) S.askTop = W.top * canon(f);
  return { text: T.text, cols: T.cols, heads: T.heads, truth: must(f, { strings: [S] }) };
}
// what has to happen with a form that is not certain
function must(f, t) { if (f.ftin === 'bad' || f.blankTool || f.lostTop) t.mustRefuse = true; else if (f.wrongHead || f.ftin === 'dash' || f.ftin === 'cols' || f.blankName || f.swap || f.drawn) t.mustAsk = true; return t; }
function mkStack(seed, f) {      // two strings one under the other, each under a line with its name
  const g = Object.assign({}, f, { str: 'casing', dist: [] , start: 0, depths: f.depths }), h = Object.assign({}, g, { str: 'tubing' }), A = rowsOf(seed, g), B = rowsOf(seed + 1, h), C = tallyCols(seed, g), rows = [{ t: 'Casing string' }].concat(A.rows, [{ t: 'Tubing string' }], B.rows);
  rows.forEach((r, i) => { r.i = i + 1; r.cum = r.bot; });
  const T = table(seed, Object.assign({}, g), C.map((c) => Object.assign({}, c, { get: (r) => (r.t ? (c.key === 'name' ? r.t : '') : c.get(r)) })), rows, { what: 'tally', dia: true });
  return { text: T.text, cols: T.cols, heads: T.heads, truth: { strings: [strTruth(g, A), strTruth(h, B)] } };
}
function mkProg(seed, f) {      // a casing programme: one row per string
  const R = rng(seed + ':prog'), k = canon(f), m = f.sys === 'm', D = (a, b) => rd(R.num(a, b) * (m ? FT : 1), 0), rows = [
    { name: 'Surface casing', od: 13.375, wt: 68, g: 'K55', hole: 17.5, top: 0, bot: D(1800, 3800) }, { name: 'Intermediate casing', od: 9.625, wt: 47, g: 'L80', hole: 12.25, top: 0, bot: D(6500, 8800) }];
  if (R.p(0.4)) rows.unshift({ name: 'Conductor', od: 20, wt: 133, g: 'K55', hole: 26, top: 0, bot: D(250, 600) });
  const lin = R.p(0.6); rows.push((lin || f.lostTop) && !f.noTop ? { name: 'Production liner', od: 7, wt: 29, g: 'L80', hole: 8.5, top: rows[rows.length - 1].bot - (m ? 100 : 300), bot: D(9500, 12500) } : { name: 'Production casing', od: 7, wt: 29, g: 'L80', hole: 8.5, top: 0, bot: D(9500, 12500) });
  if (f.ref && rows[0].name === 'Conductor') rows.shift();      // its shoe may stand above the seabed
  rows.forEach((r, i) => { r.i = i + 1; r.toc = i < rows.length - 1 ? (i ? rd(rows[i - 1].bot - (m ? 100 : 300), 0) : 0) : rd(r.top || r.bot - (m ? 600 : 2000), 0); });
  const d = (v) => prn(v, 0, f), sz = (v) => sizeText(v, f, true), toc1 = R.p(0.5), hole1 = R.p(0.6), withToc = toc1 || !!f.ref, withHole = hole1 || !!f.swap, V = rng(seed + ':prog62'), SURF = { land: 30, sea: 380 };
  // 6.2: the reference above the ground or the seabed; "surface" is a word there, and 0 has to be asked about
  const zero = f.ref && V.p(0.4), word = V.of(['surface', 'Surface', 'to surface', 'SURFACE']), tocText = (r) => (f.ref && r.toc === 0 ? (zero ? '0' : word) : d(r.toc)), tocTrue = (r) => (f.ref && r.toc === 0 ? SURF[f.ref] : r.toc * k);
  if (f.swap) { const x = V.of(rows), h = x.hole; x.hole = x.od; x.od = h; }
  const minusToc = withToc && rows.some((r) => r.toc < 0);      // a cement top above the reference is no depth
  const C = [{ key: 'string', lead: true, get: (r) => r.name }]; if (withHole) C.push({ key: 'hole', unit: 'dia', get: (r) => sz(r.hole) });
  C.push({ key: 'od', unit: 'dia', get: (r) => sz(r.od) }, { key: 'wt', unit: 'wt', get: (r) => wtText(r.wt, f, true) }, { key: 'grade', get: (r) => r.g }, { key: 'top', unit: 'dep', get: (r) => (f.lostTop && r.top ? '' : d(r.top)) }, { key: 'shoe', unit: 'dep', get: (r) => d(r.bot) }); if (withToc) C.push({ key: 'toc', unit: 'dep', bare: !!f.ref, get: tocText });
  if (f.noTop || (f.lostTop && V.p(0.5))) C.splice(C.findIndex((c) => c.key === 'top'), 1);
  const X = { no: (r) => r.i, burst: (r) => prn(3450 + r.i * 1000, 0, f), drift: (r) => (f.dia === 'mm' ? prn((r.od - 1) * IN, 1, f) : prn(r.od - 1, 3, f)), rem: (r) => (r.i === 2 ? 'tested 5000 psi' : ''), totwt: (r) => prn(r.wt * r.bot, 0, f), vol: (r) => prn(r.bot * 0.08, 1, f) };
  f.dist.forEach((q) => { const c = { d: q, get: X[q] }; if (q === 'no') C.unshift(Object.assign(c, { lead: true })); else C.push(c); });
  if (R.p(0.3)) rows.reverse();
  const T = table(seed, f, C, rows, { what: 'casing programme', dia: true });
  return { text: T.text, cols: T.cols, heads: T.heads, truth: Object.assign(must(f, { strings: rows.filter((r) => !(f.drawn && r.name === 'Surface casing')).map((r) => ({ role: 'casing', kind: /conductor|surface|intermediate|liner|production/i.exec(r.name.replace('Production liner', 'liner'))[0].toLowerCase(), topStated: !f.noTop, top: r.top * k, toc: withToc ? tocTrue(r) : null, hole: withHole ? r.hole : null, items: [{ k: 'casing', name: r.name, pipe: true, len: (r.bot - r.top) * k, od: r.od, od0: r.od, id: null, id0: { 20: 18.73, 13.375: 12.415, 9.625: 8.681, 7: 6.184 }[r.od] || null, wt: r.wt, wt0: r.wt, grade: r.g, n: null }] })) }), minusToc ? { mustRefuse: true } : zero ? { mustAsk: true } : {}) };
}
function mkSurvey(seed, f) {
  const R = rng(seed + ':sv' + f.sys), k = canon(f), m = f.sys === 'm', st = [], n = R.int(8, 34), step = m ? 30 : 100, kop = rd(R.num(1000, 4000) * (m ? FT : 1) / step, 0) * step, az0 = R.num(5, 355), hold = R.num(12, 88); let md = kop, inc = 0, azi = az0;
  if (f.zero) st.push({ md: 0, inc: 0, azi: 0 });
  st.push({ md: rd(kop, f.dp), inc: rd(R.num(0, 0.9), 2), azi: rd(az0, 1) });
  for (let i = 1; i < n; i++) { md += step * R.num(0.85, 1.05); inc = Math.min(hold + R.num(-0.6, 0.6), inc + R.num(1.5, 3.2)); azi = (azi + R.num(-1.2, 1.2) + 360) % 360; st.push({ md: rd(md, f.dp), inc: rd(inc, 2), azi: rd(azi, 1) % 360 }); }
  const v = tvdOf(st), dep = (x) => prn(x, 2, f), quad = (a) => { const q = a <= 90 ? ['N', a, 'E'] : a <= 180 ? ['S', 180 - a, 'E'] : a <= 270 ? ['S', a - 180, 'W'] : ['N', 360 - a, 'W']; return q[0] + ' ' + prn(q[1], 1, f) + ' ' + q[2]; };
  st.forEach((s, i) => { s.i = i; s.tvd = v[i]; s.vs = i ? st[i - 1].vs + (s.md - st[i - 1].md) * Math.sin(s.inc * Math.PI / 180) : 0; s.cl = i ? s.md - st[i - 1].md : 0; });
  const C = [{ key: 'md', unit: f.sys === 'm' ? 'dep' : 'dep', lead: true, get: (s) => prn(s.md, f.dp, f) }, { key: 'inc', unit: '°', get: (s) => prn(s.inc, 2, f) }, { key: 'azi', unit: '°', get: (s) => (f.quad ? quad(s.azi) : prn(s.azi, 1, f)) }], X = { no: (s) => s.i, tvd: (s) => dep(s.tvd), ns: (s) => dep(s.vs * Math.cos(az0 * Math.PI / 180)), ew: (s) => dep(s.vs * Math.sin(az0 * Math.PI / 180)), dls: (s) => prn(s.i ? 2.1 + (s.i % 5) / 10 : 0, 2, f), vs: (s) => dep(s.vs), cl: (s) => dep(s.cl), tf: (s) => prn((s.i * 37) % 360, 0, f), tool: () => 'MWD', date: () => '14/03/2026', rem: (s) => (s.i === 3 ? '9-5/8 shoe' : s.i === 5 ? 'check 2.5' : ''), tvdss: (s) => dep(25 - s.tvd) };
  f.dist.forEach((q) => { const c = { d: q, get: X[q] }; if (q === 'no' || q === 'date') C.unshift(Object.assign(c, { lead: true })); else C.push(c); });
  // the angle unit is written as deg where units are written at all
  const T = table(seed, f, C, st, { what: 'directional survey' });
  return { text: T.text.replace(/\(°\)/g, '(deg)'), cols: T.cols, heads: T.heads, truth: { survey: st.map((s) => ({ md: s.md * k, inc: s.inc, azi: f.quad ? s.azi : s.azi })) } };
}
const LAYERS = ['Upper shale', 'Red marl', 'Base chalk', 'Main sand', 'Lower sand', 'Grey limestone', 'Top salt', 'Anhydrite', 'Brown shale', 'Deep sand', 'Basement', 'Middle sandstone', 'Coal seam', 'Dolomite'];
const NUMBERED = ['Sand 3', 'Zone A2', 'H40', 'Unit 200', 'Sand 12', 'Layer 4B', 'J2 sand', 'Zone 1', 'S-7', 'Reservoir 2 upper'];
function mkTops(seed, f) {
  const R = rng(seed + ':tops' + f.sys), k = canon(f), m = f.sys === 'm', n = R.int(3, 9), nm = R.some(LAYERS, n), num = R.some(NUMBERED, 3), out = []; let d = R.num(900, 2500) * (m ? FT : 1);
  if (f.numName) num.slice(0, R.int(1, 3)).forEach((x, i) => { nm[(i * 2 + 1) % n] = x; });
  for (let i = 0; i < n; i++) { const th = rd(R.num(60, 900) * (m ? FT : 1), f.dp), t = rd(d, f.dp); out.push({ i: i + 1, name: nm[i], top: t, bot: rd(t + th * (R.p(0.2) ? 0.6 : 1), f.dp), rock: R.of(['sandstone', 'shale', 'limestone']) }); d = Math.max(d + th, out[i].bot); }
  if (f.ftin) out.forEach((t) => { t.top = snap(t.top + (hash(seed + t.name) % 96) / 96); t.bot = snap(t.bot + (hash(seed + t.name + 'b') % 96) / 96 + 1); });
  const dp = depText(seed, f, f.dp), tvdOnly = f.only === 'tvd', C = [{ key: 'form', lead: true, get: (t) => t.name }];
  if (f.ftin === 'cols') C.push({ key: 'foot', head: 'Feet', get: (t) => footOnly(t.top) }, { key: 'inch', head: 'Inches', get: (t) => inchOnly(t.top) });
  else C.push(tvdOnly ? { key: 'tvd1', head: 'Top TVD', unit: 'dep', get: (t) => dp(t.top) } : { key: 'ftop', unit: 'dep', get: (t) => dp(t.top) }); if (f.base) C.push({ key: 'fbot', unit: 'dep', get: (t) => dp(t.bot) });
  const X = { no: (t) => t.i, tvd: (t) => dp(t.top * 0.94), tvdss: (t) => dp(25 - t.top * 0.94), thick: (t) => dp(t.bot - t.top), prog: (t) => dp(t.top + (t.i % 2 ? 12 : -9)), net: (t) => dp((t.bot - t.top) * 0.4), age: (t) => prn(60 + t.i * 7, 0, f), por: (t) => prn(12 + t.i, 1, f), pres: (t) => prn(rd(2000 + t.i * 310, 0), 0, f), rock: (t) => t.rock, rem: (t) => (t.i % 3 === 1 ? ['losses at 1200', 'pick +/- 5', '3 cores'][t.i % 3] : '') };
  if (tvdOnly) HEAD.tvd1 = ['Top TVD', 'TVD', 'TVD top'];
  f.dist.forEach((q) => { const c = { d: q, get: X[q] }; if (q === 'no') C.unshift(Object.assign(c, { lead: true })); else C.splice(rng(seed + ':at' + q).p(0.5) ? C.length : Math.max(1, C.length - 1), 0, c); });
  spoil(seed, f, C, out, 'ftop');
  const T = table(seed, f, C, f.up ? out.slice().reverse() : out, { what: 'formation tops' });
  return { text: T.text, cols: T.cols, heads: T.heads, truth: must(f, { tops: out.map((t) => ({ name: t.name, top: tvdOnly ? null : t.top * k, tvd: tvdOnly ? t.top * k : null, bot: f.base ? t.bot * k : null })) }) };
}
function mkJoints(seed, f) {
  const R = rng(seed + ':jt'), k = canon(f), jl = f.sys === 'm' ? 9.45 : 31, n = R.int(4, 45), J = []; let cum = 0;
  const Q = rng(seed + ':wrongFi'), fi = f.wrongFi ? [Q.int(0, n - 1), Q.int(0, n - 1)] : [];
  for (let i = 0; i < n; i++) { const l0 = rd(jl * R.num(0.95, 1.05), 2), l = f.ftin ? snap(l0) : fi.includes(i) ? snap(l0 / FT) * FT : l0; cum = rd(cum + l, f.ftin ? 9 : 2); J.push({ i: i + 1, len: l, cum: cum, fi: fi.includes(i) }); }
  const d2 = depText(seed, f, 2), C = [{ key: 'jno', lead: true, get: (r) => r.i }].concat(f.ftin === 'cols' ? [{ key: 'foot', head: 'Feet', get: (r) => footOnly(r.len) }, { key: 'inch', head: 'Inches', get: (r) => inchOnly(r.len) }] : [{ key: 'jlen', unit: 'dep', get: (r) => (r.fi ? ftIn(r.len / FT, { way: 'marks' }) : d2(r.len)) }]), X = { cum: (r) => d2(r.cum), rem: (r) => (r.i === 3 ? 'pup 2' : ''), date: () => '14/03/2026', drift: () => (f.dia === 'mm' ? prn(72.8, 1, f) : prn(2.867, 3, f)) };
  f.dist.forEach((q) => C.push({ d: q, get: X[q] })); if (f.nohead && R.p(0.6)) C.shift();
  spoil(seed, f, C, J, 'jlen');
  const T = table(seed, f, C, J, { total: { text: d2, len: cum }, nameKey: 'jno', what: 'joint list' });
  return { text: T.text, cols: T.cols, heads: T.heads, truth: must(f, { joints: J.map((r) => r.len * k) }) };
}

// ── the page ────────────────────────────────────────────────────────────────────────────────────────────────
const plain = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
const unesc = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const LINES_OF = {
  empty: null,
  cased: '13-3/8" 68 lb/ft casing to 3000 ft\n8-5/8" 32 lb/ft casing to 9000 ft',
  full: '13-3/8" 68 lb/ft casing to 3000 ft\n8-5/8" 32 lb/ft casing to 12500 ft\ntubing 4" 11 lb/ft to 9500 ft\npacker at 9300 ft\nformation "Old layer" at 5000 ft',
  surf: '13-3/8" 68 lb/ft surface casing to 2500 ft',      // 6.2: a string of the programme that is drawn already
  refland: 'ground level 0 ft\ndatum rkb 30 ft',
  refsea: 'datum rkb 80 ft\nwater depth 300 ft',
};
function drawn(app, w) {
  const K = app.__gt = app.__gt || { m: {} };
  if (w in K.m) return K.m[w];
  let M = null;
  if (w === 'deviated') M = plain(app.win.WTS_schem_lib.SAMPLES.d4.build());
  else if (LINES_OF[w]) { const r = app.win.WTS_schem_cmd.plan(null, LINES_OF[w], { metric: false }); if (!r.ok) throw new Error('the drawn well ' + w + ': ' + JSON.stringify(r.errors)); M = plain(r.M2); }
  return (K.m[w] = M);
}
function setPage(app, page) {
  const W = app.win, K = app.__gt = app.__gt || { m: {} }, key = page.metric + '|' + page.comma;
  if (!K.open) { app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); K.open = 1; }
  if (K.key !== key) { W.WTS_a11y.decimalComma(!!page.comma); W.WTS_units.setSystem(page.metric ? 'metric' : 'imperial'); app.flush(50); K.key = key; }
}
// the page's api over a model of its own; commit keeps what the page would store
function apiOf(app, page) {
  const real = app.win.WTS_schem_page.api(), S = app.win.WTS_schem, K = app.__gt, a = Object.create(real);
  let M = drawn(app, page.well), sid = null;
  if (M) { if (!K.sid) K.sid = {}; if (!(page.well in K.sid)) { app.win.WTS_schem_page.load(plain(M), 'gen'); app.flush(5); K.sid[page.well] = app.win.WTS_schem_page.state().sid; } sid = K.sid[page.well]; M = S.normalize(plain(M)); M = M.M || M; }
  a.M = () => M; a.sid = () => sid; a.sel = () => a.sel_ || []; a.ctx = () => (M ? S.ctxOf(M) : S.ctxOf(S.blank())); a.said = [];
  a.commit = (r, l) => { if (!r || !r.ok) { a.said.push({ kind: 'bad', text: r && r.error ? r.error.text : 'refused' }); return false; } const N = S.normalize(r.M); M = N && N.M ? N.M : N; a.done = r; a.label = l; (r.notes || []).forEach((n) => a.said.push({ kind: 'note', text: typeof n === 'string' ? n : n.text })); return true; };
  a.close = () => {}; a.setView = () => {}; a.open = () => {}; a.select = () => {}; a.setSid = (x) => { sid = x; }; a.flash = (t, k) => { a.said.push({ kind: k === 'error' ? 'bad' : 'note', text: String(t) }); };
  return a;
}
const linesOf = (h) => { const out = [], re = /<div class="wsb-v wsb-v-(\w+)"[^>]*>([\s\S]*?)<\/div>/g; let m; while ((m = re.exec(h))) out.push({ kind: m[1], text: unesc(m[2]) }); const w = /<tr class="wsb-why">([\s\S]*?)<\/tr>/g; while ((m = w.exec(h))) out.push({ kind: 'bad', text: unesc(m[1]) }); const l = /<li class="wsb-pv-(\w+)"[^>]*>([\s\S]*?)<\/li>/g; while ((m = l.exec(h))) out.push({ kind: /ask|error/.test(m[1]) ? 'bad' : 'pv-' + m[1], text: unesc(m[2]) }); const c = /<div class="wsb-cap">([\s\S]*?)<\/div>/g; while ((m = c.exec(h))) out.push({ kind: 'cap', text: unesc(m[1]) }); return out; };
function button(h, act) { const m = new RegExp('<button[^>]*data-act="' + act + '"[^>]*>([\\s\\S]*?)</button>').exec(h); return m ? { label: unesc(m[1]), off: /\sdisabled|aria-disabled="true"/.test(m[0].slice(0, m[0].indexOf('>') + 1)) } : null; }
const el = (attrs, extra) => Object.assign({ getAttribute: (k) => (k in attrs ? attrs[k] : null), closest: () => null, classList: { add() {}, remove() {} } }, extra || {});

const kindByWord = (n) => (/pup/i.test(n) ? 'pup' : /drill pipe/i.test(n) ? 'dp' : /drill collar/i.test(n) ? 'dc' : /tubing/i.test(n) ? 'tubing' : /liner/i.test(n) ? 'liner' : /casing/i.test(n) ? 'casing' : null);
// what a person answers to "say what this is": the tool with that name, else the pipe the words name
function answer(c, name) { const n = String(name).toLowerCase(), t = c.truth.strings[0].items.filter((x) => !x.pipe && n.includes(x.name.toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0]; return t ? t.k : kindByWord(n); }
// each driver → {off, asked:[…], lines, button, model, sids}
function drive(app, c, o) {
  setPage(app, c.page);
  if (o && o.page) return drivePage(app, c);
  const X = app.win.WTS_schem_ext, a = apiOf(app, c.page), before = plain(a.M()), sid0 = a.sid(), out = { asked: [], lines: [], button: '', off: false, before: before, sid0: sid0 };
  const root = null;
  if (c.kind === 'tally' || c.kind === 'stack' || (c.kind === 'prog' && c.f.route === 'tally')) {
    const T = X.tallypaste, P = X.tally.test.paste; P.root = root; T.act('ptclear', null, a); P.mode = ''; P.dc = 'auto'; P.unit = c.page.unit || ''; P.join = true; P.keep = false; P.sure = '';
    P.text = c.text; let h = T.html(a, {}), Q = X.tally.test.pasteNow(), b;
    // names the page does not know: answered as a person would, and counted as a question
    if (Q.ask && Q.ask.length && c.kind === 'tally') { Q.ask.forEach((q) => { const k = answer(c, q.name); out.asked.push('what is ' + q.name); if (k) P.alias[q.stem] = k; }); h = T.html(a, {}); Q = X.tally.test.pasteNow(); }
    if (Q.askTop && c.truth.strings[0].askTop != null) { out.asked.push('top of the liner'); P.top = c.truth.strings[0].askTop; h = T.html(a, {}); Q = X.tally.test.pasteNow(); }
    out.lines = linesOf(h); b = button(h, 'ptgo'); out.mode = Q.mode; out.button = b ? b.label : ''; out.off = !b || b.off; if (out.off) return out;
    const first = b ? b.label : ''; T.act('ptgo', el({}), a); if (!a.done) { if (/: correct$/.test(first) || c.kind === 'prog') out.asked.push(first); h = T.html(a, {}); b = button(h, 'ptgo'); out.button = b.label; if (c.kind !== 'prog' && !/^(?:Make the string|Replace the rows|Add the rows)$/.test(b.label)) out.asked.push(b.label); T.act('ptgo', el({}), a); }
  } else if (c.kind === 'prog') {
    const A = X.start.test.state; A.root = root; A.path = 'describe'; A.text = c.text; A.fresh = false; let h = X.start.html(a, null), b = button(h, 'stgo'); out.lines = linesOf(h); out.button = b ? b.label : ''; out.off = !b || b.off; if (out.off) { A.text = ''; return out; }
    const first = b.label; X.start.act('stgo', el({}), a); if (!a.done) { out.asked.push(first); h = X.start.html(a, null); b = button(h, 'stgo'); out.button = b ? b.label : ''; X.start.act('stgo', el({}), a); } A.text = '';      // a second press, as for a tally: the first one was a question
  } else if (c.kind === 'tops') {
    const W = X.well.test.state; W.sure = null; W.fopen = true; W.ftext = c.text; const h = X.well.html(a, { sec: 'forms' }), b = button(h, 'ftadd'); out.lines = linesOf(h); out.button = b ? b.label : ''; out.off = !b || b.off; if (out.off) { W.ftext = ''; return out; }
    const said0 = out.button; X.well.act('ftadd', el({}), a); if (!a.done) { out.asked.push(said0); out.button = (button(X.well.html(a, { sec: 'forms' }), 'ftadd') || {}).label; X.well.act('ftadd', el({}), a); } W.ftext = ''; W.fopen = false;
  } else if (c.kind === 'survey') {
    const W = X.well.test.state; W.sv = null; W.svPrev = []; W.sp = { text: c.text, unit: 'auto', dc: 'auto', cols: {} }; let h = X.well.html(a, { sec: 'survey' }), b = button(h, 'svput'); const s = h.slice(h.indexOf('data-wsb-key="svp"'), h.indexOf('data-wsb-key="svsum"')); out.lines = linesOf(s); out.button = b ? b.label : ''; out.off = !b || b.off || out.lines.some((l) => l.kind === 'bad');
    if (out.off) { W.sp = null; W.sv = null; return out; }
    const said0 = b.label; X.well.act('svput', el({}), a); if (W.sp) { out.asked.push(said0); X.well.act('svput', el({}), a); } h = X.well.html(a, { sec: 'survey' }); b = button(h, 'svgo'); out.lines = out.lines.concat(linesOf(h)); out.button = b.label; out.off = b.off; if (!b.off) X.well.act('svgo', el({}), a); W.sp = null; W.sv = null; if (b.off) return out;
  } else if (c.kind === 'joints') {
    const M = a.M(), s = M.strings.filter((q) => q.id === sid0)[0], r = s.rows.filter((q) => q.kind === 'tubing' && !q.lens_ft).sort((p, q) => q.len_ft - p.len_ft)[0], t = { value: c.text, getAttribute: () => 'joints', setAttribute() {}, removeAttribute() {}, classList: { add() {}, remove() {} }, closest: () => null, parentNode: null };
    a.sel_ = [r.id]; out.row = r.id; const B = { textContent: 'Use these joints' }, press = () => X.row.act('rowjoints', { set textContent(v) { B.textContent = v; }, get textContent() { return B.textContent; }, getAttribute: () => null, closest: () => ({ querySelector: (q) => (/joints/.test(q) ? t : null), getAttribute: () => r.id }) }, a); press();
    if (!a.done && a.said.some((l) => /press the button again/.test(l.text))) { out.asked.push(B.textContent); press(); } out.button = 'Use these joints'; out.lines = a.said.slice(); out.off = !a.done; if (out.off) return out;
  }
  out.lines = out.lines.concat(a.said.filter((l) => !out.lines.some((q) => q.text === l.text))); out.off = !a.done; out.model = plain(a.M()); return out;
}
// the same through the document: the text goes into the box as an input event, buttons are clicked
function drivePage(app, c) {
  const pg = app.win.WTS_schem_page, dlg = () => app.el('wsb_dlg'), out = { asked: [], lines: [], button: '', off: false };
  const field = (k) => Array.from(dlg().querySelectorAll('[data-k]')).filter((x) => x.getAttribute('data-k') === k)[0], put = (k, v) => { const e = field(k); if (String(e.tagName).toUpperCase() === 'SELECT') app.select(e, v); else app.input(e, v); app.flush(5); };
  const btn = (n) => { const b = dlg().querySelector('[data-act="' + n + '"]'); return b && { b: b, label: b.textContent, off: b.getAttribute('aria-disabled') === 'true' || b.hasAttribute('disabled') }; }, press = (n) => { app.click(btn(n).b); app.flush(5); };
  const verd = () => Array.from(dlg().querySelectorAll('.wsb-v')).map((x) => ({ kind: (/wsb-v-(\w+)/.exec(x.className) || [])[1], text: x.textContent })).concat(Array.from(dlg().querySelectorAll('.wsb-why')).map((x) => ({ kind: 'bad', text: x.textContent })), Array.from(dlg().querySelectorAll('.wsb-pv-l li')).map((x) => ({ kind: /ask|error/.test(x.className) ? 'bad' : 'pv-' + x.className.slice(7), text: x.textContent })), Array.from(dlg().querySelectorAll('.wsb-cap')).map((x) => ({ kind: 'cap', text: x.textContent })));
  pg.load(drawn(app, c.page.well) ? plain(drawn(app, c.page.well)) : null, 'gen'); app.flush(5); out.before = plain(pg.model()); out.sid0 = pg.state().sid; const u0 = JSON.stringify(pg.model());
  if (c.kind === 'tally' || c.kind === 'stack' || (c.kind === 'prog' && c.f.route === 'tally')) {
    pg.api().open('tallypaste', { mode: '' }); app.flush(5); const x = app.win.WTS_schem_ext.tally.test; x.paste.mode = ''; x.paste.unit = c.page.unit || ''; put('p.text', c.text); let Q = x.pasteNow();
    if (Q.ask && Q.ask.length && c.kind === 'tally') { x.paste.keep = false; Q.ask.slice().forEach((q) => { const k = answer(c, q.name); out.asked.push('what is ' + q.name); if (k) put('p.kind.' + q.stem, k); }); Q = x.pasteNow(); }
    if (Q.askTop && c.truth.strings[0].askTop != null) { out.asked.push('top of the liner'); const e = field('p.top'), v = c.truth.strings[0].askTop * (c.page.metric ? FT : 1); app.input(e, String(v).replace('.', c.page.comma ? ',' : '.')); app.change ? app.change(e) : 0; app.flush(5); }
    out.lines = verd(); const b = btn('ptgo'); out.button = b ? b.label : ''; out.off = !b || b.off; if (out.off) { pg.api().close(); return out; }
    const first = b.label; press('ptgo'); if (JSON.stringify(pg.model()) === u0 && btn('ptgo') && !btn('ptgo').off) { if (/: correct$/.test(first) || c.kind === 'prog') out.asked.push(first); out.button = btn('ptgo').label; if (c.kind !== 'prog' && !/^(?:Make the string|Replace the rows|Add the rows)$/.test(out.button)) out.asked.push(out.button); press('ptgo'); }
  } else if (c.kind === 'prog') {
    const A = app.win.WTS_schem_ext.start.test.state; A.fresh = false; A.text = ''; pg.api().open('start', { path: 'describe' }); app.flush(5); A.fresh = false; put('s.text', c.text); out.lines = verd(); const b = btn('stgo'); out.button = b ? b.label : ''; out.off = !b || b.off; if (out.off) { put('s.text', ''); pg.api().close(); return out; }
    const first = b.label; press('stgo'); if (JSON.stringify(pg.model()) === u0 && btn('stgo') && !btn('stgo').off) { out.asked.push(first); out.button = btn('stgo').label; press('stgo'); }
  } else if (c.kind === 'tops') {
    pg.api().open('well', { sec: 'forms' }); app.flush(5); if (!field('fp.text')) press('ftoggle'); put('fp.text', c.text); out.lines = verd(); const b = btn('ftadd'); out.button = b ? b.label : ''; out.off = !b || b.off; if (!out.off) { press('ftadd'); if (JSON.stringify(pg.model()) === u0 && btn('ftadd')) { out.asked.push(out.button); out.button = btn('ftadd').label; press('ftadd'); } } else { put('fp.text', ''); return out; }
  } else if (c.kind === 'survey') {
    app.win.WTS_schem_ext.well.test.state.sv = null; pg.api().open('well', { sec: 'survey' }); app.flush(5); if (!field('svp.text')) press('svpaste'); put('svp.text', c.text); const l = verd().filter((x) => x.kind !== 'cap'); const b = btn('svput'); out.lines = l; out.off = !b || b.off || l.some((x) => x.kind === 'bad'); if (out.off) { press('svpaste'); return out; }
    const said0 = b.label; press('svput'); if (btn('svput')) { out.asked.push(said0); press('svput'); } out.lines = out.lines.concat(verd()); const g = btn('svgo'); out.button = g.label; out.off = g.off; if (g.off) { app.win.WTS_schem_ext.well.test.state.sv = null; return out; } press('svgo');
  } else return null;
  out.off = JSON.stringify(pg.model()) === u0; out.model = plain(pg.model()); return out;
}

// ── comparing ────────────────────────────────────────────────────────────────────────────────────────────────
let DEP = T_DEP;      // the tolerance of a depth in the case at hand: 0.001 ft where feet and inches are printed
let ALLOFF = false;      // wrongHead: every length is off by the unit and is asked, so a run is compared with the stored run of its name that is most like it, not with the first one
const fin = (v) => typeof v === 'number' && isFinite(v), low = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const n2 = (v) => (fin(v) ? String(rd(v, 3)) : 'blank');
function cmpString(add, s, t) {      // a stored string against a string of the truth
  const top0 = s.top_ft || 0, L = (r) => (r.lens_ft ? r.lens_ft.reduce((a, b) => a + b, 0) : r.len_ft); let d = top0;
  const have = s.rows.map((r) => { const x = { r: r, top: d, bot: d + L(r) }; d = x.bot; return x; }), end = d; d = t.top;
  const want = t.items.map((x) => { const y = { x: x, top: d, bot: d + x.len }; d = y.bot; return y; });
  if (Math.abs(top0 - t.top) > DEP) add('depth', 'top of the string', n2(top0), n2(t.top));
  const sh = top0 - t.top, seen = {}, once = (tp, w, a, b) => { if (!seen[tp + w]) { seen[tp + w] = 1; add(tp, w, a, b); } };
  // runs of one pipe that follow each other may be one row
  const near = (a, b) => (a == null && b == null) || (a != null && b != null && Math.abs(a - b) < 1e-6), like = (p, q) => p.x.pipe && q.x.pipe && (p.x.k === q.x.k || p.x.k === 'pup' || q.x.k === 'pup') && near(p.x.od0, q.x.od0) && near(p.x.wt0, q.x.wt0);
  // where the lengths do not fit, a row is found by its place in the list or by its name, so one wrong length is one difference
  const off = Math.abs((end - top0) - (d - t.top)) > DEP, nameOf = (x) => { const l = have.filter((q) => low(q.r.name).includes(low(x.name)) && (x.pipe ? !!PIPES[q.r.kind] : (SAME[x.k] || [x.k]).includes(q.r.kind))), bad = (q) => (fin(q.r.od_in) && x.od0 != null && Math.abs(q.r.od_in - x.od0) > T_SIZE ? 1 : 0) + (fin(q.r.id_in) && x.id0 != null && Math.abs(q.r.id_in - x.id0) > T_SIZE ? 1 : 0) + (fin(q.r.wt_ppf) && x.wt0 != null && Math.abs(q.r.wt_ppf - x.wt0) > x.wt0 * T_WT ? 1 : 0); return ALLOFF ? l.sort((p, q) => bad(p) - bad(q))[0] : l[0]; };
  if (off) once('depth', 'the lengths', n2(end - top0) + ' in all', n2(d - t.top) + ' in all');
  want.forEach((w, i) => {
    const mid = (w.top + w.bot) / 2 + sh, x = w.x, h = off ? (have.length === want.length ? have[i] : nameOf(x)) : have.filter((q) => q.top <= mid && q.bot > mid)[0]; if (!h && off) return; if (!h) { once('depth', 'nothing at ' + x.name, 'nothing', n2(w.top)); return; }
    let a = i, b = i; if (x.pipe) { while (a > 0 && like(want[a - 1], w)) a--; while (b < want.length - 1 && like(want[b + 1], w)) b++; }
    const lo = want[a].top + sh - DEP, hi = want[b].bot + sh + DEP, r = h.r;
    if (off) { /* said once */ } else if (h.top < lo || h.bot > hi || (!x.pipe && Math.abs(h.bot - w.bot - sh) > DEP)) once('depth', 'place of ' + x.name, n2(h.top) + ' to ' + n2(h.bot), n2(w.top) + ' to ' + n2(w.bot));
    const okk = SAME[x.k] || [x.k]; if (!okk.includes(r.kind)) once('kind', x.name, r.kind, x.k);
    const val = (tp, name, v, tv, v0, tol) => { if (tv != null) { if (!fin(v)) once(tp + '-lost', name + ' of ' + (x.pipe ? 'pipe' : 'a tool') + ' (' + x.name + ')', 'blank', n2(tv)); else if (Math.abs(v - tv) > tol(tv)) once(tp, name + ' of ' + (x.pipe ? 'pipe' : 'a tool') + ' (' + x.name + ')', n2(v), n2(tv)); } else if (fin(v) && !(v0 != null && Math.abs(v - v0) <= tol(v0))) once(tp + '-made', name + ' of ' + (x.pipe ? 'pipe' : 'a tool') + ' (' + x.name + '), not in the text', n2(v), v0 == null ? 'none' : n2(v0) + ' (not stated)'); };
    val('od', 'OD', r.od_in, x.od, x.od0, () => T_SIZE); val('id', 'ID', r.id_in, x.id, x.id0, () => T_SIZE); val('wt', 'weight', r.wt_ppf, x.wt, x.wt0, (v) => v * T_WT);
    if (x.grade != null && low(r.grade).replace(/ /g, '') !== low(x.grade).replace(/ /g, '')) once(r.grade ? 'grade' : 'grade-lost', 'grade of ' + x.name, r.grade || 'blank', x.grade);      // a casing programme
    if (!off && x.n != null && x.pipe && x.k !== 'pup') { let n = 0, m = 0, all = true; for (let q = a; q <= b; q++) { if (want[q].x.k !== 'pup') n += want[q].x.n; } have.forEach((q) => { if (q.top >= lo && q.bot <= hi && q.r.kind === r.kind) { const k = q.r.lens_ft ? q.r.lens_ft.length : q.r.count || (L(q.r) < 56 ? 1 : null); if (k == null) all = false; else m += k; } }); if (!all) once('count-lost', 'joints of pipe', 'blank', String(n)); else if (Math.abs(m - n) > (want.slice(a, b + 1).some((q) => q.x.k === 'pup') ? 2 : 0)) once('count', 'joints of pipe', String(m), String(n)); }
  });
  if (t.kind != null && s.kind !== t.kind) add('kind', 'kind of string', s.kind, t.kind);
  if (t.toc != null && !(fin(s.toc_ft) && Math.abs(s.toc_ft - t.toc) <= 1)) add(fin(s.toc_ft) ? 'toc' : 'toc-lost', 'cement top', n2(s.toc_ft), n2(t.toc));
  if (t.hole != null && !(fin(s.hole_in) && Math.abs(s.hole_in - t.hole) <= T_SIZE)) add(fin(s.hole_in) ? 'hole' : 'hole-lost', 'hole size', n2(s.hole_in), n2(t.hole));
}
function compare(app, c, D) {
  DEP = c.f && c.f.ftin ? 0.001 : T_DEP; ALLOFF = !!(c.f && c.f.wrongHead);
  const out = [], add = (topic, what, stored, truth) => out.push({ topic: topic, what: what, stored: stored, truth: truth }), M = D.model, B = D.before || { strings: [], forms: [] }, T = c.truth;
  const same = (k) => JSON.stringify(plain(M)[k] || null) === JSON.stringify(plain(B)[k] || null);
  if (T.strings) {
    const old = {}, repl = D.mode === 'replace' || /Replace|replace/.test(D.button); B.strings.forEach((s) => { old[s.id] = JSON.stringify(s); });
    const now = M.strings.filter((s) => old[s.id] !== JSON.stringify(s)), gone = B.strings.filter((s) => !M.strings.some((q) => q.id === s.id));
    if (gone.length) add('strings', 'a string that was there is gone', gone[0].name, 'kept');
    now.forEach((s) => { if (old[s.id] && !(repl && s.id === D.sid0)) add('strings', 'a string that was there is changed', s.name, 'kept'); });
    if (now.length !== T.strings.length) add('strings', 'number of strings', String(now.length), String(T.strings.length));
    else { const key = (s) => (s.pipe && s.pipe.od_in) || 0, kt = (t) => (t.items.filter((x) => x.pipe)[0] || {}).od0, a = now.slice().sort((p, q) => key(q) - key(p)), b = T.strings.slice().sort((p, q) => kt(q) - kt(p)); a.forEach((s, i) => { let t = b[i]; if (!t.topStated && old[s.id]) t = Object.assign({}, t, { top: s.top_ft }); if (t.askTop != null) t = Object.assign({}, t, { top: t.askTop }); if (s.role !== t.role) add('role', 'kind of string', s.role + ' ' + s.kind, t.role); cmpString(add, s, t); }); }
  } else if (!same('strings') && !T.joints) add('strings', 'the strings changed', '', 'kept');
  if (T.tops) {
    const was = B.forms.map((x) => x.id), F = M.forms.filter((x) => !was.includes(x.id)), used = {}, cx = app.win.WTS_schem.ctxOf(M);
    if (F.length !== T.tops.length) add('rows', 'number of tops', String(F.length), String(T.tops.length));
    T.tops.forEach((t) => {
      const x = F.filter((q) => !used[q.id] && low(q.name) === low(t.name))[0]; if (!x) { const g = F.filter((q) => fin(t.top) && Math.abs(q.top_ft - t.top) <= DEP)[0]; add('name', 'name of a top', g ? g.name : F.map((q) => q.name).join(' / ').slice(0, 80), t.name); return; } used[x.id] = 1;
      if (t.top != null) { if (Math.abs(x.top_ft - t.top) > DEP) add('depth', 'top of ' + t.name, n2(x.top_ft), n2(t.top)); } else { const v = cx && cx.tvdAt ? cx.tvdAt(x.top_ft) : x.top_ft; if (!M.survey || Math.abs(v - t.tvd) > 0.2) add('depth', 'top of ' + t.name + ' (true vertical depth)', n2(v), n2(t.tvd)); }
      if (t.bot != null ? !(fin(x.bot_ft) && Math.abs(x.bot_ft - t.bot) <= DEP) : fin(x.bot_ft)) add(t.bot != null && !fin(x.bot_ft) ? 'base-lost' : 'base', 'base of ' + t.name, n2(x.bot_ft), n2(t.bot));
    });
  }
  if (T.survey) {
    let R = ((M.survey || {}).rows || []).slice(); if (R.length === T.survey.length + 1 && R[0].md_ft === 0 && T.survey[0].md > 0) R = R.slice(1);
    if (R.length !== T.survey.length) add('rows', 'number of stations', String(R.length), String(T.survey.length)); else T.survey.forEach((t, i) => { const r = R[i], n = 'station ' + (i + 1); if (Math.abs(r.md_ft - t.md) > DEP) add('depth', 'depth of ' + n, n2(r.md_ft), n2(t.md)); if (Math.abs(r.inc_deg - t.inc) > T_ANG) add('inc', 'inclination of ' + n, n2(r.inc_deg), n2(t.inc)); const da = fin(r.azi_deg) ? Math.abs(((r.azi_deg - t.azi + 540) % 360) - 180) : (t.inc === 0 ? 0 : 999); if (da > T_ANG + 0.05) add(da === 999 ? 'azi-lost' : 'azi', 'azimuth of ' + n, n2(r.azi_deg), n2(t.azi)); });
  }
  if (T.joints) { const s = M.strings.filter((q) => q.id === D.sid0)[0], r = s.rows.filter((q) => q.id === D.row)[0], l = (r && r.lens_ft) || []; if (l.length !== T.joints.length) add('count', 'number of joints', String(l.length), String(T.joints.length)); else T.joints.some((v, i) => { if (Math.abs(v - l[i]) > DEP) { add('depth', 'length of joint ' + (i + 1), n2(l[i]), n2(v)); return true; } return false; }); }
  if (!T.tops && !same('forms')) add('rows', 'the formations changed', '', 'kept');
  if (!T.survey && !same('survey')) add('rows', 'the survey changed', '', 'kept');
  return out;
}
// what a line speaks of; a line excuses only a difference of its own subject
const SPEAKS = { depth: /depth|length|feet|metres|\bunit\b|shallower|deeper|starts? at|bottom up|from the bottom|order|\btop\b|MD|TVD/i, od: /\bO\.?D\b|diameter|\bsizes?\b|millimet|inches|pipe is/i, id: /\bI\.?D\b|bore|drift|diameter|millimet|inches|\bsizes?\b/i, wt: /weight|\bwts?\b|lb\/ft|kg\/m/i, count: /joint|count|quantity/i, kind: /read as|is taken as|not known/i, name: /name/i, strings: /string|takes .* out|in the well already/i, role: /casing|tubing/i, rows: /left out|line|row|station/i, base: /base|bottom|next top|read in (?:feet|metres)/i, toc: /cement/i, hole: /hole/i, grade: /grade/i, inc: /inclin|angle|radian/i, azi: /azimuth|north|radian/i };
// does this line of the page name this difference? A statement about a unit covers a value that is wrong by that unit; a column that was left out covers a value
// that is missing; a line about one row, or about the pipe that a replaced string had, says nothing of another row
const RATIOS = { depth: [FT], base: [FT], od: [IN], id: [IN], hole: [IN], wt: [KGM], toc: [FT] };
const COLS = { od: ['od'], id: ['id'], wt: ['wt'], count: ['n'], depth: ['len', 'top', 'bot', 'range', 'ftop', 'tvd1', 'md', 'jlen'], base: ['fbot'], toc: ['toc'], hole: ['hole'], inc: ['inc'], azi: ['azi'] };
function excuses(text, d, c) {
  const topic = d.topic.replace(/-(lost|made)$/, ''), lost = /-lost$/.test(d.topic), re = SPEAKS[topic], a = parseFloat(d.stored), b = parseFloat(d.truth), t = text.replace(/^\W+/, ''), ratio = (l, tol) => l.some((k) => [k, 1 / k].some((q) => Math.abs(a / b / q - 1) < (tol || 0.02)));
  if (/^(?:The pasted pipe is|Press again)/.test(t)) return topic === 'strings';
  if (c.f.wrongHead && topic === 'depth') return /\b(?:ft|feet)\b/i.test(t) && /\bmet(?:re|er)s?\b/i.test(t);      // the question about metres under a heading in feet, whatever else stands in the same line
  if (/read with a decimal (?:point|comma)/.test(t)) return !lost && ratio([1000]);
  if (/^(?:No (?:depth )?unit|The (?:lengths|sizes|depths|weights) are read in)/.test(t)) return !lost && re.test(t.replace(/^The depths|^No depth/, 'depth')) && ratio(RATIOS[topic] || []);
  // what was left out is named by its heading: it covers the values of that very column and no others
  const col = /^The columns? ["\u201c](.*?)["\u201d]? was left out/.exec(t) || /\(?left out: ([^)]*)\)?/i.exec(t); if (col) { const mine = (COLS[topic] || []).map((k) => c.heads && c.heads[k]).filter(Boolean).filter((h) => (col[1] + ',').toLowerCase().split(/,\s*/).concat([col[1].toLowerCase()]).some((q) => q === h.toLowerCase() || new RegExp('^' + h.toLowerCase().replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&') + '[ ,]*[\\[(]?').test(q))); return mine.length > 0 && (lost || topic === 'depth'); }
  if (/gives .* for /.test(t) && /the size in its name/.test(t)) { const row = / for "([^"]+)"/.exec(t.replace(/(\d)"/g, '$1')), me = /\(([^()]+)\)/.exec(d.what); return topic === 'od' && !!row && !!me && low(row[1]).includes(low(me[1])); }
  // where the string starts, and that everything is shifted by one amount
  if (/^(?:Every pasted depth is|The first depth of the tally)/.test(t)) return d.what === 'top of the string';
  // the order of the rows says nothing of a length
  if (/turned round/.test(t)) return topic === 'depth' && /^place of/.test(d.what);
  if (topic === 'depth' && c.truth.strings) return /do(?:es)? not fit|differs? from the sum/.test(t);
  if (/^There is no azimuth|have no azimuth/.test(t)) return topic === 'azi';
  if (/true vertical depths/.test(t)) return false;
  if (lost) return /blank|missing|not read|not known|has no /i.test(t) && re.test(t);
  return re.test(t);
}
function judge(app, c, o) {
  const D = drive(app, c, o); if (!D) return null;
  const out = { outcome: '', diffs: [], asked: D.asked, lines: D.lines, button: D.button };
  if (D.off) { out.outcome = 'refused'; return out; }
  out.stored = c.truth.strings ? D.model.strings : c.truth.tops ? D.model.forms : c.truth.survey ? D.model.survey : null;
  const again = D.asked.filter((x) => /^Press again/.test(x)).map((x) => ({ kind: 'press', text: x }));
  const all = D.lines.concat(again).filter((l) => l.kind !== 'cap' && l.kind !== 'ok' && !/^pv-do/.test(l.kind));
  out.diffs = compare(app, c, D).map((d) => {
    const L = all.filter((l) => excuses(l.text, d, c)); d.tier = L.some((l) => /warn|bad|press/.test(l.kind)) ? 'warned' : L.length ? 'noted' : 'silent'; if (L.length) d.by = (L.filter((l) => /warn|bad|press/.test(l.kind))[0] || L[0]).text; return d;
  });
  if (c.truth.mustRefuse) out.diffs.push({ topic: 'refuse', tier: 'silent', what: 'stored, and nobody can read it for certain', stored: D.button, truth: 'refused' });
  else if (c.truth.mustAsk && !D.asked.length) out.diffs.push({ topic: 'ask', tier: 'silent', what: 'read without a question', stored: D.button, truth: 'a question' });
  const has = (t) => out.diffs.some((d) => d.tier === t); const S = out.diffs.filter((d) => d.tier === 'silent'); out.outcome = S.length ? (S.every((d) => /-lost$/.test(d.topic)) ? 'dropped' : 'silent') : has('noted') ? 'noted' : has('warned') ? 'warned' : 'right';
  return out;
}

module.exports = { make, judge, features, PLAIN, compare, rng, TOL: { T_DEP, T_SIZE, T_WT, T_ANG } };
