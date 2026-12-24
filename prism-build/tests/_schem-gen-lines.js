// prism-build/tests/_schem-gen-lines.js — typed lines with a known answer for the Well Schematic Builder (docs/WELL-SCHEMATIC-PLAN.md section 17.8, rule R-CLOSED).
// Not a test file (the runner is _schem-gen-lines-run.js). Pure and seeded: the same seed gives the same case.
//
//   make(seed)        → {seed, text, metric, well, op, tags, plain, refuse, eff:[…]}   the operation is chosen first, then worded; eff is what the line says
//   judge(app, case)  → {verdict, mism:[…], lines:[…], before, after}
//        app = engines() (dry run on the same env the page builds) or page(app) of a loaded app (types, presses Enter, reads the preview, presses again)
//        verdict: 'right' | 'refused' (error, nothing stored) | 'asked' (stored right after a confirming press) | 'warned' (stored something else, and a
//        question or a note names the doubtful reading) | 'silent' (stored something else and nothing said so)
//   makeForm(seed, form), judgeForm(…)   the forms of release 6.1, only on request (see there)
//   wells(S)          the four wells the lines are typed on: empty, typ, lin, inner (and dev = typ with a survey)
//
// The answer never comes from the command file: depths are added up here (string top + row lengths), words are the ones people write on such sheets.
// Bands: "30 ft above the packer" may be the gap or top to top; the length of a tool is free when the line gives none; a number without a unit is in
// the unit of the page; one unit at the end covers the numbers before it. A line that people would not agree on carries refuse:true, and then
// anything stored without a question is wrong. A preview line that only says what will be done excuses nothing.
'use strict';
const FT = 0.3048, TOL = 0.02;

// ── random choices ──
function rng(seed) { let a = (seed * 2654435761 + 12345) >>> 0; const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; for (let i = 0; i < 5; i++) f(); return f; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
const chance = (r, p) => r() < p;
const plain = (x) => JSON.parse(JSON.stringify(x));

// ── the wells ──
const T35 = { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', conn: '', jt_ft: 31 };
const C = (kind, od, id, wt, grade) => ({ kind, od_in: od, id_in: id, wt_ppf: wt, grade, conn: '', jt_ft: 40 });
function wells(S) {
  const out = { empty: plain(S.blank()) };
  let n = 0; const id = (p) => p + (++n);
  const pipe = (P, len) => ({ id: id('r'), kind: P.kind, name: { casing: 'Casing', liner: 'Liner', tubing: 'Tubing' }[P.kind], len_ft: len, od_in: P.od_in, id_in: P.id_in, wt_ppf: P.wt_ppf, grade: P.grade, jt_ft: P.jt_ft });
  const tool = (kind, name, len, x) => Object.assign({ id: id('r'), kind, name, len_ft: len }, x || {});
  const str = (role, kind, name, top, P, rows, x) => Object.assign({ id: id('s'), role, kind, name, top_ft: top, pipe: P, hole_in: null, toc_ft: null, rows }, x || {});
  const csg = (kind, name, top, bot, P, x) => str('casing', kind, name, top, P, [pipe(P, bot - top - 2), tool('shoe', 'Float shoe', 2)], x);
  const base = (L) => {
    n = 0; const M = plain(S.blank());
    M.strings = [csg('surface', 'Surface casing', 0, 2000, C('casing', 13.375, 12.415, 68, 'K55'), { hole_in: 17.5, toc_ft: 0 }), csg('production', 'Production casing', 0, L ? 8500 : 9000, C('casing', 9.625, 8.681, 47, 'L80'), { hole_in: 12.25, toc_ft: 4000 })];
    if (L) M.strings.push(csg('liner', 'Liner', 8200, 11000, C('liner', 7, 6.184, 29, 'L80'), { hole_in: 8.5, toc_ft: 8200 }));
    // typ: sssv 400, sleeve 7400, packer 7500, nipple 7600, guide at the end (8000); lin: two nipples (7600 and 7750) and no sleeve
    M.strings.push(str('tubing', 'tubing', 'Tubing', 0, T35, [pipe(T35, 400), tool('sssv', 'Subsurface valve (tubing-retrievable)', 6), pipe(T35, 6994)].concat(L ? [] : [tool('sleeve', 'Sliding sleeve', 4), pipe(T35, 96)], L ? [pipe(T35, 100)] : [],
      [tool('packer', 'Production packer', 6), pipe(T35, 94), tool('nipple', 'Landing nipple', 2), pipe(T35, 148)], L ? [tool('nipple', 'Landing nipple', 2), pipe(T35, 246)] : [pipe(T35, 248)], [tool('guide', 'Wireline entry guide', 2)])));
    M.perfs = L ? [{ id: id('p'), top_ft: 10100, bot_ft: 10150, status: 'open', name: 'Upper zone' }, { id: id('p'), top_ft: 10500, bot_ft: 10560, status: 'open', name: 'Lower zone' }] : [{ id: id('p'), top_ft: 8300, bot_ft: 8340, status: 'open', name: 'Zone 1' }];
    M.plugs = [{ id: id('k'), kind: 'pbtd', top_ft: L ? 10900 : 8900, bot_ft: null, name: 'PBTD', note: '' }];
    M.forms = [{ id: id('f'), name: 'Cap shale', top_ft: L ? 9800 : 8000, bot_ft: null, rock: 'shale' }, { id: id('f'), name: 'Main sand', top_ft: L ? 10080 : 8250, bot_ft: null, rock: 'sand' }];
    M.marks = [{ id: id('m'), name: 'Window', md_ft: 3000 }];
    M.next = n + 1; return plain(S.normalize(M).M);
  };
  out.typ = base(false); out.lin = base(true);
  const I = plain(out.typ), s = I.strings.filter((x) => x.role === 'tubing')[0], P = { kind: 'tubing', od_in: 1.9, id_in: 1.61, wt_ppf: 2.75, grade: 'L80', conn: '', jt_ft: 31 };
  n = I.next - 1;
  I.strings.push(str('tubing', 'tubing', 'Velocity string', 300, P, [tool('hangpack', 'Hang-off packer', 5), pipe(P, 5000), tool('nipple', 'Landing nipple', 2), pipe(P, 1000), tool('muleshoe', 'Mule shoe', 1)], { in: s.id }));
  I.next = n + 1; out.inner = plain(S.normalize(I).M);
  const V = plain(out.typ); V.survey = { rows: [[0, 0, 0], [3000, 0, 0], [5000, 40, 90], [9200, 40, 90]].map((a) => ({ md_ft: a[0], inc_deg: a[1], azi_deg: a[2] })), source: 'typed' };
  out.dev = plain(S.normalize(V).M);
  return out;
}
// what stands on each well, for the wording (depths in ft)
const TUB = { typ: { bot: 8000, tools: { sssv: 400, sleeve: 7400, packer: 7500, nipple: 7600, guide: 7998 } }, lin: { bot: 8000, tools: { sssv: 400, packer: 7500, guide: 7998 } } };
TUB.dev = TUB.inner = TUB.typ;

// ── words ──
const TOOLS = [      // w: plain words first; k: the kinds they may be stored as
  { w: ['packer', 'packer', 'production packer', 'pkr', 'prod packer', 'prod. packer'], k: ['packer'] },
  { w: ['retrievable packer', 'ret packer', 'retrievable pkr'], k: ['retpkr'] },
  { w: ['permanent packer', 'perm packer'], k: ['permpkr'] },
  { w: ['nipple', 'landing nipple', 'profile nipple', 'ldg nipple', 'landing nip'], k: ['nipple'] },
  { w: ['no-go nipple', 'nogo nipple', 'no go nipple'], k: ['nogo'] },
  { w: ['sliding sleeve', 'SSD', 'sleeve', 'sl. sleeve'], k: ['sleeve'] },
  { w: ['SSSV', 'SCSSV', 'subsurface safety valve', 'TRSV', 'DHSV', 'downhole safety valve'], k: ['sssv'] },
  { w: ['gauge mandrel', 'permanent downhole gauge', 'PDG', 'downhole gauge', 'P/T gauge'], k: ['gauge'] },
  { w: ['gas lift mandrel', 'side pocket mandrel', 'GLM', 'SPM', 'GL mandrel'], k: ['spm', 'convglm'] },
  { w: ['chemical injection mandrel', 'chem inj mandrel', 'CIM'], k: ['cim'] },
  { w: ['blast joint', 'blast jt'], k: ['blast'] },
  { w: ['flow coupling', 'flow cplg'], k: ['flowcpl'] },
  { w: ['pup joint', 'pup', 'pup jt'], k: ['pup'] },
  { w: ['expansion joint', 'exp joint'], k: ['expjoint'] },
  { w: ['seal assembly', 'seal assy'], k: ['seal', 'locator'] },
  { w: ['perforated pup joint', 'perforated joint', 'perf pup'], k: ['perfpup'] },
  { w: ['tubing anchor', 'TAC', 'anchor catcher'], k: ['anchor'] },
  { w: ['standing valve'], k: ['standing'] },
  { w: ['ESP', 'electric submersible pump', 'submersible pump'], k: ['espump'] },
  { w: ['check valve'], k: ['checkv'] },
  { w: ['circulating valve'], k: ['circval'] },
  { w: ['tester valve'], k: ['tester'] },
  { w: ['gauge carrier'], k: ['carrier'] },
  { w: ['rupture disc sub'], k: ['rupture'] },
  { w: ['on-off tool', 'on/off tool'], k: ['onoff'] },
  { w: ['downhole choke', 'bottom hole choke'], k: ['choke'] },
  { w: ['dual packer'], k: ['dualpkr'] }
];
const EXIST = { packer: ['packer', 'packer', 'production packer', 'pkr'], sleeve: ['sleeve', 'sliding sleeve', 'SSD'], nipple: ['nipple', 'landing nipple'], sssv: ['SSSV', 'safety valve', 'subsurface valve'], guide: ['WEG', 'entry guide', 'wireline entry guide'] };
const PLUGW = [
  { w: ['bridge plug', 'BP', 'permanent bridge plug', 'CIBP', 'cast iron bridge plug'], k: 'bridge', one: 1 },
  { w: ['cement retainer', 'cmt retainer'], k: 'retainer', one: 1 },
  { w: ['cement plug', 'cmt plug', 'plug of cement'], k: 'cement', two: 1 },
  { w: ['sand fill', 'fill'], k: 'sand', two: 1, one: 1 },
  { w: ['fish', 'lost fish'], k: 'fish', one: 1 }
];
const FORMN = ['Marl', 'Chalk', 'Upper sand', 'Lower sand', 'Red shale', 'Buff limestone', 'Coal seam', 'Anhydrite', 'Grey clay', 'Old Red'];
const FORMX = ['Sand 3', 'Zone 2', 'B4 sand', 'J-2', 'No 5 sand', 'K500', 'Sand 10', '3rd sand', 'Upper 7000 sand', 'Packer sand', 'Tubing Hill sand', 'Liner shale', 'Shoe Creek', 'Mark sand', 'Perforated lime', 'Tight sand to shale', 'Plug sand', 'Base salt', 'Top chalk', 'Water sand', 'Marl and lime', 'Bridge sand', 'M sand', 'Foot hill sand'];
const ROCKW = { Marl: 'marl' };
const NAMES = ['Upper packer', 'Isolation packer', 'Main packer', 'Lower set', 'Packer A', 'Packer 2', 'Upper nipple', 'Test 7 packer', 'Unit 12', 'North tool', 'Set 1', 'Top one', 'Spare', 'Backup packer'];
const SIZES = [      // text forms of a size and its value
  [9.625, ['9-5/8', '9 5/8', '9-5/8"', '9 5/8"', '9.625"', '9.625', '9-5/8 in', '9 5/8 inch', '9⅝"', '244.5 mm']], [13.375, ['13-3/8', '13 3/8"', '13-3/8"', '13.375"', '13-3/8 in']], [7, ['7"', '7 in', '7', '7 inch', '7in']], [20, ['20"', '20 in', '20']],
  [5.5, ['5-1/2"', '5.5"', '5-1/2', '5 1/2']], [4.5, ['4-1/2"', '4.5"', '4-1/2', '4 1/2']], [3.5, ['3-1/2"', '3.5"', '3-1/2', '3 1/2', '3-1/2 in', '3½"']], [2.875, ['2-7/8"', '2.875"', '2-7/8', '2 7/8']], [2.375, ['2-3/8"', '2-3/8', '2 3/8"']],
  [1.9, ['1.9"', '1.90"', '1.9']], [30, ['30"', '30 in']], [16, ['16"', '16 in']], [10.75, ['10-3/4"', '10 3/4', '10.75"']], [18.625, ['18-5/8"', '18 5/8']], [5, ['5"', '5 in']], [12.25, ['12-1/4"', '12-1/4', '12.25"']], [8.5, ['8-1/2"', '8-1/2', '8.5"']], [17.5, ['17-1/2"']], [6, ['6"', '6 in']], [26, ['26"']]
];
const sizeT = (r, v) => { const s = SIZES.filter((x) => x[0] === v)[0]; return chance(r, 0.6) ? s[1][0] : pick(r, s[1]); };
const WT = { 9.625: [47, 53.5, 40], 13.375: [68, 72], 7: [29, 26, 32], 20: [94], 5.5: [17, 20], 4.5: [12.6, 12.75], 3.5: [9.3, 10.2, 9.2], 2.875: [6.5, 6.4], 2.375: [4.7, 4.6], 1.9: [2.75], 30: [310], 16: [84], 10.75: [45.5, 51], 18.625: [87.5], 5: [18, 15] };
const GRADES = ['L80', 'N80', 'K55', 'P110', 'J55', 'L-80', 'P-110'];

// ── a line under construction: numbers are kept as marks until the units are written ──
function Line(r, metric) {
  const other = chance(r, 0.22), u = (metric ? !other : other) ? 'm' : 'ft', x = r();
  const where = u !== (metric ? 'm' : 'ft') ? (x < 0.75 ? 'each' : 'last') : (x < 0.45 ? 'each' : (x < 0.68 ? 'last' : 'none'));
  const usual = chance(r, 0.78), sp = u === 'm' ? pick(r, usual ? [' m', 'm'] : [' m', ' metres', ' meters', ' m MD', ' mMD', ' m RKB', ' mRKB', ' mMDRKB', ' m.']) : pick(r, usual ? [' ft', 'ft'] : [' ft', '\'', ' feet', ' ft MD', ' ftMD', ' ft RKB', ' ftKB', ' ft.', ' FT']);
  const y = r(), form = y < 0.62 ? 'plain' : (y < 0.86 ? 'comma' : (y < 0.93 ? 'dec' : 'space'));
  const nums = [], L = { r, metric, u, where, sp, form, nums, usual };
  // a number near ft, round in the unit of the line; at = what kind of number (md or length)
  L.val = (ft, step) => { const v = u === 'm' ? ft * FT : ft, k = step || (chance(r, 0.6) ? 10 : (chance(r, 0.7) ? 1 : 0.5)); let n = Math.round(v / k) * k; if (form === 'dec' && !step) n = Math.round(n) + pick(r, [0.25, 0.5, 0.4, 0]); return Math.round(n * 1000) / 1000; };
  L.ft = (v) => (u === 'm' ? v / FT : v);
  L.num = (v, len) => { nums.push({ v, len: !!len }); return '\u0001' + (nums.length - 1) + '\u0002'; };
  L.md = (lo, hi) => { const v = L.val(lo + (hi - lo) * r()); return { v, ft: L.ft(v), t: L.num(v) }; };
  L.len = (ft, step) => { const v = L.val(ft, step || 1) || 1; return { v, ft: L.ft(v), t: L.num(v, 1) }; };
  L.write = (s) => {
    const order = (s.match(/\u0001\d+\u0002/g) || []).map((x2) => +x2.slice(1, -1)), last = order[order.length - 1];
    return s.replace(/\u0001(\d+)\u0002/g, (m, i) => {
      const n = nums[+i]; let t = String(n.v);
      if (form === 'dec' && !/\./.test(t)) t += '.0';
      if (form === 'comma') t = t.replace(/^(\d+)(\d{3})(?=\.|$)/, '$1,$2'); if (form === 'space') t = t.replace(/^(\d+)(\d{3})(?=\.|$)/, '$1 $2');
      return t + (where === 'each' || (where === 'last' && +i === last) ? sp : '');
    });
  };
  return L;
}
function typo(r, t, keep) {      // one small slip inside a word of five letters or more
  const ws = t.split(' '), k = ws.map((w, i) => (/^[a-z]{5,}$/i.test(w) && keep.indexOf(w.toLowerCase()) < 0 ? i : -1)).filter((i) => i >= 0); if (!k.length) return t;
  const i = pick(r, k), w = ws[i], p = 1 + Math.floor(r() * (w.length - 3)), h = pick(r, ['swap', 'drop', 'dbl']);
  ws[i] = h === 'swap' ? w.slice(0, p) + w[p + 1] + w[p] + w.slice(p + 2) : (h === 'drop' ? w.slice(0, p) + w.slice(p + 1) : w.slice(0, p) + w[p] + w.slice(p)); return ws.join(' ');
}
// the words of a line: each capital that stands alone in the pattern is one of the values
const fill = (t, m) => t.replace(/(?<![A-Za-z0-9])([A-Z][A-Zs]?)(?![A-Za-z0-9])/g, (x) => (Object.prototype.hasOwnProperty.call(m, x) ? m[x] : x));
// a range of depths in words
function range(L, lo, hi, wMin, wMax, forced) {
  const r = L.r, a = L.md(lo, hi), w = L.val(wMin + (wMax - wMin) * r(), 1) || 1, bv = Math.round((a.v + w) * 1000) / 1000, b = { v: bv, ft: L.ft(bv), t: L.num(bv) };
  const f = forced || (chance(r, 0.5) ? pick(r, ['from A to B', 'A to B', 'A-B', 'A - B']) : pick(r, ['between A and B', 'A – B', 'from A - B', 'A through B', 'A down to B', 'A thru B', 'f/ A t/ B', 'from A down to B', 'from A through B', 'top A bottom B', 'top A base B', 'top at A, bottom at B', 'B to A', 'A / B', '(A - B)', '@ A-B', 'A to B MD', 'at A to B', 'at A-B']));
  return { a, b, how: f, plain: /^(?:from A to B|A to B|A-B|A - B)$/.test(f), t: fill(f, { A: a.t, B: b.t }) };
}

// ── the operations: each gives {t, eff, plain, refuse?, tag?} ──
// a depth on the tubing that keeps clear of what stands there
function free(L, W, lo, hi) { const t = TUB[W] ? Object.keys(TUB[W].tools).map((k) => TUB[W].tools[k]) : [], used = (L.used = L.used || []); let d, i = 0; do { d = L.md(lo, hi); i++; if (i < 40 && t.concat(used).some((x) => Math.abs(x - d.ft) < 40)) { L.nums.pop(); d = null; } } while (!d); used.push(d.ft); return d; }
const tw = (L, T) => (chance(L.r, 0.55) ? T.w[0] : pick(L.r, T.w));
const OPS = {
  tool(L, W, multi) {
    if (W === 'empty' && !multi && chance(L.r, 0.85)) return null;
    const r = L.r, T = chance(r, 0.55) ? pick(r, TOOLS.slice(0, 7)) : pick(r, TOOLS), w = tw(L, T), d = free(L, W, 1000, 7900), pl = chance(r, 0.5);
    const e = { t: 'tool', k: T.k, md: d.ft, role: 'tubing' };
    if (pl) return { t: fill(pick(r, ['W at D', 'add W at D', 'W @ D', 'W D']), { W: w, D: d.t }), eff: [e], plain: 1 };
    const f = pick(r, ['set W at D', 'W set at D', 'D W', 'W: D', 'W - D', 'W, D', 'install a W at D', 'put a W in at D', 'W top at D', 'top of W at D', 'W in the tubing at D', 'W on tubing at D', 'run W at D', 'at D W', 'at D a W', 'there is a W at D', 'new W at D', 'W depth D', 'W set @ D', 'W is at D', 'W located at D', 'W installed at D', 'one W at D', '1 W at D', '1 x W at D', 'W (new) at D', 'W run at D', 'W landed at D', 'W to D', 'W setting depth D', 'W with top at D', 'please add a W at D', 'I want a W at D', 'W at depth of D', 'W at a depth of D', 'W at approx D', 'W at ~D', 'W = D', 'add W to tubing at D', 'add W to the string at D', 'insert W @ D', 'W positioned at D', 'W hung at D']);
    return { t: fill(f, { W: w, D: d.t }), eff: [e], tag: f };
  },
  toolX(L, W, multi) {
    if (W === 'empty' && !multi && chance(L.r, 0.85)) return null;      // a tool with more said about it
    const r = L.r, T = pick(r, TOOLS.slice(0, 6)), w = tw(L, T), d = free(L, W, 1000, 7900), e = { t: 'tool', k: T.k, md: d.ft, role: 'tubing' };
    const h = pick(r, ['len', 'len2', 'len3', 'id', 'od', 'size', 'name', 'bottom', 'called', 'both', 'ftin', 'was', 'mid', 'rating', 'count', 'left']);
    const l = pick(r, [4, 5, 6, 8, 10, 12]);
    if (h === 'len') { const x = L.len(l); e.len = x.ft; return { t: `${w} at ${d.t}, length ${x.t}`, eff: [e], tag: h, plain: 1 }; }
    if (h === 'len2') { const x = L.len(l); e.len = x.ft; return { t: pick(r, [`${x.t} long ${w} at ${d.t}`, `${x.t} ${w} at ${d.t}`, `a ${x.t} ${w} set at ${d.t}`]), eff: [e], tag: h }; }
    if (h === 'len3') { const x = L.len(l); e.len = x.ft; return { t: pick(r, [`${w} at ${d.t}, ${x.t} long`, `${w} ${x.t} long at ${d.t}`, `${w} at ${d.t} (${x.t} long)`, `${w} at ${d.t} length ${x.t}`, `${w} at ${d.t} L=${x.t}`]), eff: [e], tag: h }; }
    if (h === 'id') { const v = pick(r, [2.75, 2.81, 2.313, 2.562]); e.id_in = v; return { t: pick(r, [`${w} at ${d.t}, id ${v} in`, `${w} at ${d.t}, ID ${v}"`, `${v}" ID ${w} at ${d.t}`, `${w} at ${d.t} with ${v}" bore`, `${w} ID ${v} at ${d.t}`]), eff: [e], tag: h }; }
    if (h === 'od') { const v = pick(r, [8.25, 5.875, 4.25]); e.od_in = v; return { t: pick(r, [`${w} at ${d.t}, od ${v} in`, `${w} at ${d.t}, OD ${v}"`, `${w} OD ${v} at ${d.t}`]), eff: [e], tag: h }; }
    if (h === 'size') { const s = pick(r, [3.5, 9.625, 2.875, 7]); return { t: fill(pick(r, ['S W at D', 'W S at D', 'S x 3-1/2" W at D']), { S: sizeT(r, s), W: w, D: d.t }), eff: [e], tag: h }; }
    if (h === 'name' || h === 'called') { const n = pick(r, NAMES); e.name = n; return { t: h === 'name' ? `${w} at ${d.t}, name ${n}` : pick(r, [`${w} at ${d.t} called ${n}`, `${w} "${n}" at ${d.t}`, `${w} named ${n} at ${d.t}`, `${w} at ${d.t} (${n})`]), eff: [e], tag: h + (/\d/.test(n) ? ' number' : '') }; }
    if (h === 'bottom') { e.edge = 'bot'; return { t: pick(r, [`bottom of ${w} at ${d.t}`, `${w} bottom at ${d.t}`, `${w} with its bottom at ${d.t}`, `base of ${w} at ${d.t}`]), eff: [e], tag: h }; }
    if (h === 'mid') { return { t: pick(r, [`middle of ${w} at ${d.t}`, `${w} mid element at ${d.t}`, `center of ${w} at ${d.t}`]), eff: [Object.assign(e, { edge: 'mid' })], tag: h }; }
    if (h === 'rating') { e.rating = 5000; return { t: pick(r, [`${w} at ${d.t}, rating 5000 psi`, `${w} at ${d.t}, rated 5000 psi`, `5000 psi ${w} at ${d.t}`, `${w} 5000 psi at ${d.t}`, `${w} at ${d.t}, 5000 psi`]), eff: [e], tag: h }; }
    // something is said that a tool at one depth cannot hold: two of them, a second place, a length left over
    if (h === 'count') return { t: pick(r, [`${w} at ${d.t}, 2 off`, `2 x ${w} at ${d.t}`, `${w} x 2 at ${d.t}`, `${w} (2 off) at ${d.t}`]), eff: [], refuse: 1, tag: 'count' };
    if (h === 'left') return { t: pick(r, [`${w} at ${d.t} 12`, `${w} 12 at ${d.t}`, `${w} at ${d.t} on wireline`, `${w} at ${d.t} below the sleeve`, `${w} at ${d.t} if possible`, `${w} at ${d.t} except in winter`, `12 ${w} at ${d.t}`]), eff: [], refuse: 1, tag: 'left' };
    if (h === 'both') { const x = L.val(l, 1) || 1, b = Math.round((d.v + x) * 1000) / 1000; e.len = L.ft(b) - d.ft; return { t: pick(r, [`${w} from ${d.t} to ${L.num(b)}`, `${w} ${d.t} - ${L.num(b)}`, `${w} top ${d.t} bottom ${L.num(b)}`]), eff: [e], tag: h }; }
    if (h === 'ftin') { if (L.u !== 'ft') return null; L.nums.pop(); const f = Math.round(d.v), i = pick(r, [3, 6, 9]); e.md = f + i / 12; return { t: `${w} at ` + pick(r, [`${f} ft ${i} in`, `${f}' ${i}"`, `${f} ft ${i}"`]), eff: [e], tag: h, raw: 1 }; }
    const o = L.md(1000, 7900); return { t: pick(r, [`${w} at ${d.t} (was ${o.t})`, `${w} at ${d.t}, not ${o.t}`, `${w} at ${d.t} instead of ${o.t}`]), eff: [e], tag: h };
  },
  tools2(L, W, multi) {
    if (W === 'empty' && !multi && chance(L.r, 0.85)) return null;      // one word, several depths
    const r = L.r, T = pick(r, TOOLS.slice(3, 9)), w = tw(L, T), a = free(L, W, 1000, 4000), b = free(L, W, 4100, 7300), pw = /s$|V$|D$|G$|M$/.test(w) ? w : w + 's';
    const e = (d) => ({ t: 'tool', k: T.k, md: d.ft, role: 'tubing' });
    const f = pick(r, ['Ws at A and B', 'W at A and B', 'W at A, B', 'Ws at A & B', 'add W at A and at B', '2 Ws at A and B', 'two Ws at A and B', 'W at A and another at B', 'W A / B', 'W at A + B', 'W at A; B']);
    return { t: fill(f, { Ws: pw, W: w, A: a.t, B: b.t }).replace(/add W/, 'add ' + w), eff: [e(a), e(b)], plain: /^Ws at A and B|^W at A and B/.test(f), tag: f };
  },
  toolRel(L, W) {
    if (!TUB[W]) return null;
    const r = L.r, T = pick(r, TOOLS.filter((x) => !/^(packer|sleeve|nipple|sssv)$/.test(x.k[0])).slice(0, 12)), w = tw(L, T), ref = pick(r, W === 'lin' ? ['packer'] : ['packer', 'sleeve', 'nipple']), rw = pick(r, EXIST[ref]), up = chance(r, 0.5), x = L.len(pick(r, [10, 15, 20, 30, 50]));
    const top = TUB[W].tools[ref], bot = top + { packer: 6, sleeve: 4, nipple: 2 }[ref];
    const e = { t: 'tool', k: T.k, role: 'tubing', rel: { up, d: x.ft, top, bot } }, ab = up ? pick(r, ['above', 'above', 'over', 'up from', 'higher than']) : pick(r, ['below', 'below', 'under', 'beneath', 'down from', 'deeper than']);
    const f = pick(r, ['W X AB the R', 'W X AB the R', 'add W X AB R', 'W at X AB the R', 'X AB the R W', 'W set X AB the R', 'put a W X AB the R', 'W, X AB R', 'W AB the R by X']);
    return { t: fill(f, { W: w, X: x.t, AB: ab, R: rw }), eff: [e], plain: f === 'W X AB the R' && /^(above|below)$/.test(ab), tag: f + ' ' + ab };
  },
  string(L, W) {
    const r = L.r, n = r();
    if (W === 'empty') {
      const od = pick(r, [3.5, 2.875, 4.5, 2.375, 5.5]), s = sizeT(r, od), wt = pick(r, WT[od]), g = pick(r, GRADES), d = L.md(3000, 11000), e = { t: 'string', role: 'tubing', od, top: 0, bot: d.ft }, tb = pick(r, ['tubing', 'tubing', 'tbg', 'tubing string', 'production tubing']);
      const f = pick(r, ['S TB to D', 'TB S to D', 'S W TB to D', 'S W G TB to D', 'S W TB set at D', 'S TB @ D', 'S TB, D', 'TB S from surface to D', 'TB S from 0 to D', 'D of S TB', 'run S TB to D', 'S TB shoe at D', 'S TB landed at D', 'S TB, W, G, to D', 'S TB EOT D', 'S TB bottom at D', 'S EUE TB to D', 'TB S W G D', 'S TB 0 - D', 'completion: S TB to D', 'S TB down to D', 'S TB length D', 'S TB hung off at D']);
      if (/W/.test(f)) e.wt = wt; if (/G/.test(f)) e.grade = g;
      return { t: fill(f, { S: s, TB: tb, W: pick(r, [wt + ' lb/ft', wt + '#', wt + ' ppf', wt + 'lb/ft']), G: g, D: d.t }), eff: [e], plain: /^(S TB to D|TB S to D|S W TB to D)$/.test(f), tag: 'tubing ' + f, d: d.ft };
    }
    if (n < 0.5) { const d = L.md(8030, 8700); return { t: fill(pick(r, ['tubing to D', 'extend the tubing to D', 'tubing end at D', 'EOT at D', 'move the end of the tubing to D', 'lengthen tubing to D', 'tubing bottom at D', 'tubing set at D', 'run the tubing deeper, to D', 'end of tubing D', 'lower the tubing to D', 'tubing should end at D', 'tubing shoe at D', 'tubing from surface to D']), { D: d.t }), eff: [{ t: 'bot', sid: 'tubing', md: d.ft }], tag: 'tubing longer' }; }
    if (n < 0.62) { const d = L.md(7700, 7960); return { t: fill(pick(r, ['tubing to D', 'shorten the tubing to D', 'cut the tubing at D', 'EOT at D', 'tubing end up to D']), { D: d.t }), eff: [{ t: 'bot', sid: 'tubing', md: d.ft }], tag: 'tubing shorter' }; }
    if (n < 0.75) { const d = L.md(8100, 8700), s = sizeT(r, 2.875); return { t: fill(pick(r, ['S tubing to D', 'S tubing below the 3-1/2 to D', 'add S tubing to D', 'tubing S to D', 'tail pipe S to D']), { S: s, D: d.t }), eff: [{ t: 'taper', od: 2.875, md: d.ft }], tag: 'taper' }; }
    if (n < 0.9) { const k = pick(r, [1, 2, 3, 5, 10]), jl = pick(r, [30, 31, 32]), x = L.len(jl); return { t: pick(r, [`add ${k} joints of ${x.t} at the bottom`, `add ${k} joints of tubing of ${x.t} below the bottom`, `add ${k} jts of ${x.t}`, `${k} more joints of ${x.t} at the bottom of the tubing`, `add ${k} jts x ${x.t} at the bottom`]), eff: [{ t: 'bot', sid: 'tubing', md: 8000 + k * x.ft, by: 1 }], tag: 'joints' }; }
    const x = L.len(pick(r, [50, 100, 200, 300]), 10); return { t: fill(pick(r, ['add X of tubing', 'add X of tubing at the bottom', 'lengthen the tubing by X', 'add X tubing to the bottom', 'extend tubing by X', 'tubing X longer', 'add another X of tubing']), { X: x.t }), eff: [{ t: 'bot', sid: 'tubing', md: 8000 + x.ft, by: 1 }], tag: 'longer by' };
  },
  casing(L, W) {
    const r = L.r, kinds = W === 'empty' ? [[13.375, 2000, 3000], [9.625, 7000, 10000], [7, 8000, 11000], [20, 200, 700], [5.5, 8000, 11000]] : [[20, 200, 900], [30, 100, 300], [18.625, 400, 900]].concat(W === 'typ' || W === 'dev' ? [[7, 9300, 11500]] : [], W === 'lin' ? [[4.5, 11200, 12500]] : []), c = pick(r, kinds), d = L.md(c[1], c[2]), s = sizeT(r, c[0]), wt = pick(r, WT[c[0]]), g = pick(r, GRADES), h = { 13.375: 17.5, 9.625: 12.25, 7: 8.5, 20: 26, 5.5: 8.5, 4.5: 6 }[c[0]];
    const e = { t: 'string', role: 'casing', od: c[0], top: 0, bot: d.ft, notKind: 'liner' };
    const kw = c[0] >= 18 ? ['casing', 'conductor', 'casing', 'csg'] : (c[0] === 13.375 ? ['casing', 'surface casing', 'csg'] : ['casing', 'casing', 'csg', 'production casing']);
    const f = pick(r, ['S K to D', 'S K to D', 'K S to D', 'S K set at D', 'S W G K to D', 'S W K @ D', 'S K shoe at D', 'S K, W, G, set at D', 'S K from surface to D', 'S K 0-D', 'S K to D in H hole', 'S K to D cemented to surface', 'S K to D, TOC Q', 'S K shoe D', 'S K D', 'run S K to D', 'K: S at D', 'D of S K', 'S K @ D W G', 'S K landed at D', 'S K to D, cement top at Q', 'S K to D with cement to Q', 'S K set at D, cemented back to Q', 'S K from 0 to D', 'S K depth D', 'S G K to D W']);
    if (/W/.test(f)) e.wt = wt; if (/G/.test(f)) e.grade = g; if (/H/.test(f)) { if (!h) return null; e.hole = h; } if (/surface$/.test(f) && /cement/.test(f)) e.toc = 0;
    let q = null; if (/Q/.test(f)) { q = L.md(100, Math.min(c[1] - 50, 6000)); e.toc = q.ft; }
    // the unit marks follow the text, so the order of L.nums does not matter
    return { t: fill(f, { K: pick(r, kw), W: wt + pick(r, [' lb/ft', '#', ' ppf']), G: g, H: h ? sizeT(r, h) : '', D: d.t, Q: q ? q.t : '', S: s }), eff: [e], plain: /^(S K to D|S K set at D|S K from surface to D)$/.test(f), tag: 'casing ' + f };
  },
  liner(L, W) {
    if (W === 'lin') return null;
    const r = L.r, od = pick(r, W === 'empty' ? [7, 5, 4.5] : [7, 5]), s = sizeT(r, od), wt = pick(r, WT[od]), a = L.md(7800, 8700), v2 = L.val(9500 + r() * 2000), b = { v: v2, ft: L.ft(v2), t: L.num(v2) }, e = { t: 'string', role: 'casing', kind: 'liner', od, top: a.ft, bot: b.ft };
    const f = pick(r, ['S liner from A to B', 'S liner from A to B', 'S liner A to B', 'S liner A-B', 'liner S from A to B', 'S W liner from A to B', 'S liner, top A, shoe B', 'S liner top at A shoe at B', 'S liner hung at A, shoe at B', 'S liner TOL A shoe B', 'S liner to B, top at A', 'S liner to B from A', 'S liner between A and B', 'S liner with top at A and shoe at B', 'S liner set at B, liner top A', 'S liner hanger at A shoe at B', 'S lnr A - B', 'liner from A to B, S W', 'S liner set from A to B', 'S liner shoe at B, liner hanger at A', 'S liner A - B, TOC at liner top']);
    if (/W/.test(f)) e.wt = wt; if (/TOC/.test(f)) e.toc = a.ft;
    return { t: fill(f, { S: s, W: wt + pick(r, [' lb/ft', '#']), A: a.t, B: b.t }), eff: [e], plain: /^S liner (from )?A to B$/.test(f), tag: 'liner ' + f };
  },
  shoe(L, W) {
    if (W === 'empty') return null;
    const r = L.r, n = r();
    if (W === 'lin' && n < 0.35) { const d = L.md(7900, 8400); return { t: fill(pick(r, ['liner top at D', 'TOL D', 'move the liner top to D', 'top of liner at D', 'top of the 7" liner to D', 'liner hanger at D', 'TOL at D', 'change liner top to D']), { D: d.t }), eff: [{ t: 'top', sid: 'liner', md: d.ft }], tag: 'liner top' }; }
    if (W === 'lin' && n < 0.7) { const d = L.md(10950, 11600); return { t: fill(pick(r, ['liner shoe at D', 'move the liner shoe to D', '7" liner shoe D', 'extend the liner to D', '7 liner to D', 'liner to D']), { D: d.t }), eff: [{ t: 'bot', sid: 'liner', md: d.ft }], tag: 'liner shoe' }; }
    const p = chance(r, 0.6), od = p ? 9.625 : 13.375, d = p ? (W === 'lin' ? L.md(8400, 8900) : L.md(8950, 9600)) : L.md(1700, 2600), s = sizeT(r, od);
    return { t: fill(pick(r, ['move the S shoe to D', 'S casing shoe at D', 'S shoe at D', 'S casing to D', 'S casing set at D', 'change the S casing shoe to D', 'S shoe D', 'casing shoe S at D', 'S casing should be at D', 'S shoe is at D', 'correct S shoe depth to D']), { S: s, D: d.t }), eff: [{ t: 'bot', sid: od, md: d.ft }], tag: 'shoe' };
  },
  hole(L, W) {
    const r = L.r, dia = pick(r, [6, 8.5]), d = W === 'lin' ? L.md(11100, 12500) : L.md(9200, 11500), h = chance(r, 0.6), f = h ? pick(r, ['S open hole to D', 'open hole S to D', 'S hole to D', 'OH S to D', 'S openhole to TD at D']) : pick(r, ['TD D', 'TD at D', 'total depth D', 'well TD = D', 'TD: D', 'drilled to D', 'TD is D']);
    if (W === 'empty') return null;
    return { t: fill(f, { S: sizeT(r, dia), D: d.t }), eff: [{ t: 'td', md: d.ft, dia: h ? dia : null }], tag: h ? 'open hole' : 'td', plain: /^S open hole to D|^TD/.test(f) };
  },
  perf(L, W, multi) {
    const r = L.r, lo = W === 'lin' ? 8700 : 8400, hi = W === 'lin' ? 10000 : 8800, R = range(L, W === 'empty' ? 5000 : lo, W === 'empty' ? 9000 : hi, 5, 60), e = { t: 'perf', top: R.a.ft, bot: R.b.ft }, x = r();
    if (/^B to A$/.test(R.how)) e.swap = 1;
    const v = chance(r, 0.6) ? pick(r, ['perforate', 'perforations', 'perfs']) : pick(r, ['perf', 'perforated', 'perforation', 'perfs:', 'perforated interval', 'add perforations', 'open perforations', 'shoot', 'perf\'d', 'new perfs', 'perforate the well', 'perfs at', 'perforations in the interval']);
    let t = v + ' ' + R.t, tag = 'perf ' + v + ' ' + R.how, pl = R.plain && /^(perforate|perforations|perfs)$/.test(v);
    if (multi) return { t, eff: [e], tag, plain: pl };
    if (x < 0.15) { e.spf = pick(r, [4, 6, 12]); t += pick(r, [' ', ', ', ' at ', ' with ']) + e.spf + ' spf'; pl = 0; if (chance(r, 0.4)) { e.phase = pick(r, [60, 90, 180]); t += pick(r, [' ', ', ']) + e.phase + pick(r, [' deg', ' deg phasing', '°']); } }
    else if (x < 0.25) { const c = L.val(R.b.ft + 60, 1), q = L.val(R.b.ft + 90, 1); t += pick(r, [' and ', ', ', ' & ', ' and from ']) + L.num(c) + pick(r, [' to ', '-']) + L.num(q); pl = 0; return { t, eff: [e, { t: 'perf', top: L.ft(c), bot: L.ft(q) }], tag: 'two perfs ' + R.how }; }
    else if (x < 0.32) { e.status = 'squeezed'; t = 'squeezed perforations ' + R.t; }
    else if (x < 0.38) { t = R.t + ' ' + pick(r, ['perforated', 'perforations', 'perfs']); pl = 0; tag = 'perf last ' + R.how; }
    else if (x < 0.43) { const l = L.len(pick(r, [20, 30, 40])); e.bot = e.top + l.ft; delete e.swap; t = fill(pick(r, ['perforate X from A', 'X of perforations from A', 'perforate from A, X long', 'X perforated from A down']), { X: l.t, A: R.a.t }); pl = 0; tag = 'perf length'; }
    return { t, eff: [e], tag, plain: pl };
  },
  form(L, W, multi) {
    const r = L.r, nx = chance(r, 0.4), n = nx ? pick(r, FORMX) : pick(r, FORMN), R = range(L, 4000, 7000, 50, 400), x = r(), odd = /^(Base|Top) /.test(n);
    if (odd && x > 0.5) return null; const bare = (f) => n === 'Mark sand' && /^N/.test(f);      // "top Top chalk"
    const e = { t: 'form', name: n, top: R.a.ft, bot: null };
    if (x < 0.45) { e.bot = R.b.ft; if (/^B to A$/.test(R.how)) e.swap = 1; const f = pick(r, ['formation N R', 'formation N R', 'N formation R', 'formation N: R', 'N R', 'add formation N R', 'formation N, R', 'fm N R', 'formation "N" R', 'layer N R', 'zone N R']); if (bare(f)) return null; return { t: fill(f, { R: R.t, N: n }), eff: [e], plain: !nx && R.plain && f === 'formation N R', tag: 'form ' + f + ' ' + R.how + (nx ? ' [' + n + ']' : '') }; }
    const f = pick(r, ['formation N at D', 'formation N at D', 'formation N top at D', 'top N at D', 'top of N at D', 'N formation top D', 'top N D', 'N top D', 'formation N D', 'N top at D', 'formation N @ D', 'formation: N at D', 'formation top N D', 'N at D', 'formation "N" at D', 'top N @ D', 'fm top N D', 'N comes in at D', 'N starts at D', 'formation N from D', 'N encountered at D', 'formation N below D']); if (bare(f)) return null;
    return { t: fill(f, { D: R.a.t, N: n }), eff: [e], plain: !nx && /^(formation N at D|top N at D)$/.test(f), tag: 'form ' + f + (nx ? ' [' + n + ']' : '') };
  },
  forms2(L) {
    const r = L.r, a = L.md(3000, 4000), b = L.md(4500, 5500), c = L.md(6000, 7000), n = pick(r, FORMN.slice(0, 5)), m = pick(r, FORMN.slice(5)), e = (N, d, q) => ({ t: 'form', name: N, top: d.ft, bot: q ? q.ft : null });
    const f = pick(r, ['formation N at A and M at B', 'formation N A, M B', 'formations N at A, M at B', 'formation N A to B, M B to C', 'formation N A-B and M B-C', 'tops: N A, M B', 'formation N at A, formation M at B', 'formation N A / M B', 'formation N from A to B then M from B to C', 'formation tops N A M B']), rr = /C/.test(f);
    return { t: fill(f, { N: n, M: m, A: a.t, B: b.t, C: c.t }), eff: rr ? [e(n, a, b), e(m, b, c)] : [e(n, a), e(m, b)], tag: 'two forms ' + f };
  },
  cement(L, W) {
    if (W === 'empty') return null;
    const r = L.r, d = L.md(1000, 7000), n = r(), s = sizeT(r, 9.625);
    if (n < 0.3) return { t: fill(pick(r, ['cement top at D', 'TOC D', 'TOC at D', 'top of cement D', 'cement top D', 'top of cement at D', 'TOC = D']), { D: d.t }), eff: [{ t: 'toc', sid: null, md: d.ft }], tag: 'toc no string', plain: 1 };
    if (n < 0.8) return { t: fill(pick(r, ['cement top at D on the S casing', 'TOC S at D', 'S TOC D', 'TOC of the S casing at D', 'cement top D behind S casing', 'S casing cemented to D', 'S casing cement top D', 'cement behind the S from D to the shoe', 'TOC on S csg: D', 'S casing cemented up to D', 'cement S casing back to D']), { S: s, D: d.t }), eff: [{ t: 'toc', sid: 9.625, md: d.ft }], tag: 'toc 9-5/8' };
    if (n < 0.9) return { t: fill(pick(r, ['cement S casing to surface', 'S casing cemented to surface', 'S cement to surface', 'TOC S surface']), { S: s }), eff: [{ t: 'toc', sid: 9.625, md: 0 }], tag: 'toc surface', plain: 1 };
    const b = L.md(7100, 8300); return { t: fill(pick(r, ['cement behind S casing from A to B', 'cement A to B behind the S casing', 'S casing cemented from A to B']), { S: s, A: d.t, B: b.t }), eff: [{ t: 'toc', sid: 9.625, md: d.ft }], tag: 'toc interval', loose: 1 };
  },
  mark(L) {
    const r = L.r, d = L.md(1200, 6900), n = pick(r, ['KOP', 'Window 2', 'Fault', 'Loss zone', 'Tight spot', 'DV point', 'Marker B', 'Packer test depth', 'Kick-off point', 'Fault 1', 'Coal marker', 'Old shoe', 'End of build', 'Sidetrack']);
    const f = pick(r, ['mark N at D', 'mark N at D', 'mark N D', 'N at D', 'marker N at D', 'mark "N" at D', 'mark N @ D', 'reference depth N at D', 'mark at D: N', 'mark D as N', 'mark N: D', 'put a mark N at D', 'N D']); if (/depth$/.test(n) && /N D$/.test(f)) return null;      // "depth 3000" may be the depth
    return { t: fill(f, { D: d.t, N: n }), eff: [{ t: 'mark', name: n, md: d.ft }], plain: f === 'mark N at D' && !/\d|shoe|Packer|Marker/i.test(n), tag: 'mark ' + f + ' [' + n + ']' };
  },
  plug(L, W) {
    const r = L.r, P = pick(r, PLUGW), w = tw(L, P);
    const lo = W === 'lin' ? 10200 : 8450, hi = W === 'lin' ? 10450 : 8800;
    if (P.two && !(P.one && chance(r, 0.4))) { const R = range(L, lo, hi, 20, 90); return { t: pick(r, ['', '', 'set ', 'add ']) + w + ' ' + R.t, eff: [{ t: 'plug', k: P.k, top: R.a.ft, bot: R.b.ft, swap: /^B to A$/.test(R.how) }], plain: R.plain && w === P.w[0], tag: 'plug ' + w + ' ' + R.how }; }
    const d = L.md(lo, hi), f = pick(r, ['W at D', 'W at D', 'set W at D', 'W @ D', 'W set at D', 'W D', 'W in casing at D', 'top of W at D', 'D W']);
    return { t: fill(f, { D: d.t, W: w }), eff: [{ t: 'plug', k: P.k, top: d.ft, bot: null }], plain: /^W at D$/.test(f) && w === P.w[0], tag: 'plug ' + w + ' ' + f };
  },
  // the end of a string said beside something: "tubing to 90 ft below the packer" (the finding holdout-lines-1 of round 8)
  beside(L, W) {
    if (!TUB[W] || W === 'inner') return null;
    const r = L.r, lin = W === 'lin', shale = lin ? 9800 : 8000, shoe = lin ? 8500 : 9000, cas = chance(r, 0.25);
    const q = pick(r, cas ? (lin ? [['the liner top', 8200, 8200, 1]] : [['the top of Cap shale', 8000, 8000, 1]]) : [['the packer', 7500, 7506, 1], ['the 9-5/8" shoe', shoe, shoe, -1], lin ? ['the liner top', 8200, 8200, -1] : ['the top of Cap shale', shale, shale, 1]]);
    const x = L.len(q[2] === 7506 ? pick(r, [280, 310, 400, 450]) : pick(r, [40, 55, 120, 210])), z = q[3] > 0 ? q[2] + x.ft : q[1] - x.ft, f = pick(r, cas ? ['9-5/8" casing to X AB R', 'production casing to X AB R', '9-5/8" casing shoe at X AB R', 'set the 9-5/8" casing to X AB R'] : ['tubing to X AB R', 'tubing to X AB R', 'run the tubing to X AB R', 'set the tubing at X AB R', 'tubing at X AB R', 'extend the tubing to X AB R', 'end of the tubing at X AB R', 'tubing down to X AB R', 'move the end of the tubing to X AB R', '3-1/2" tubing to X AB R']);
    return { t: fill(f, { X: x.t, AB: q[3] > 0 ? 'below' : 'above', R: q[0] }), eff: [{ t: 'bot', sid: cas ? 9.625 : 'tubing', md: z }], plain: /^tubing to/.test(f), tag: 'beside ' + f };
  },
  // a size alone, of a casing that is drawn or wider than it: no string is named, so nothing goes on the tubing without a question
  sizeOnly(L, W) {
    if (!TUB[W]) return null;
    const r = L.r, od = pick(r, W === 'lin' ? [7, 9.625, 13.375] : [9.625, 13.375, 10.75]), d = L.md(8100, 9000);
    return { t: fill(pick(r, ['S to D', 'S W to D', 'add S to D']), { S: sizeT(r, od), W: pick(r, WT[od] || [40]) + '#', D: d.t }), eff: [], refuse: 1, tag: 'size only' };
  },
  ref(L) {
    if (chance(L.r, 0.25)) { const r = L.r, v = L.len(pick(r, [25, 40, 85]), 1), g = L.len(pick(r, [120, 300, 510]), 1), f = pick(r, ['datum RKB D above ground level', 'datum KB D above GL', 'datum rkb D above ground', 'RKB elevation D above ground level']), two = chance(r, 0.6); return { t: (two ? 'ground level ' + g.t + '; ' : '') + fill(f, { D: v.t }), eff: two ? [{ t: 'refdiff', v: v.ft }] : [], refuse: two ? undefined : 1, tag: 'datum above ground' }; }
    const r = L.r, n = r(), v = L.len(pick(r, [25, 40, 85, 120, 300]), 1);
    if (n < 0.35) return { t: fill(pick(r, ['RKB elevation D', 'datum RKB D', 'RKB D', 'RKB = D', 'RKB elev D above MSL', 'KB D', 'rotary table elevation D', 'RKB at D AMSL']), { D: v.t }), eff: [{ t: 'ref', f: 'elev_ft', v: v.ft }], tag: 'elevation' };
    if (n < 0.6) return { t: fill(pick(r, ['ground level D', 'GL D', 'ground level elevation D', 'GL = D', 'ground elevation D']), { D: v.t }), eff: [{ t: 'ref', f: 'gl_ft', v: v.ft }], tag: 'ground level' };
    if (n < 0.75) return { t: fill(pick(r, ['RKB D above ground level', 'RKB to GL D', 'RKB is D above GL', 'RKB-GL D', 'KB height above ground D']), { D: v.t }), eff: [{ t: 'refdiff', v: v.ft }], tag: 'above ground' };
    return { t: fill(pick(r, ['water depth D', 'WD D', 'water depth = D', 'seabed at D water depth', 'water depth is D']), { D: v.t }), eff: [{ t: 'ref', f: 'water_ft', v: v.ft }], tag: 'water depth' };
  },
  move(L, W) {
    if (!TUB[W]) return null;
    const r = L.r, k = pick(r, W === 'lin' ? ['packer', 'sssv'] : ['packer', 'sleeve', 'nipple', 'sssv']), w = pick(r, EXIST[k]), old = TUB[W].tools[k], id = k, n = r();
    if (W === 'inner' && k === 'nipple') return null;
    if (n < 0.5) { const d = k === 'sssv' ? L.md(150, 900) : free(L, W, 5000, 7900), f = pick(r, ['move the W to D', 'move the W to D', 'move W to D', 'shift W to D', 'change W depth to D', 'W should be at D', 'correct the W depth to D', 'change depth of the W to D', 'W is at D, not O', 'move W from O to D', 'W moved to D', 'relocate the W to D', 'put the W at D instead', 'W depth is D', 'the W is actually at D', 'W wrong, should be D', 'change W to D', 'set the W depth to D', 'W new depth D', 'set W to D', 'W O -> D', 'W from O to D']), o = L.num(L.u === 'm' ? Math.round(old * FT) : old);
      return { t: fill(f, { D: d.t, O: o, W: w }), eff: [{ t: 'move', id, md: d.ft }], plain: f === 'move the W to D', tag: 'move ' + f }; }
    const up = chance(r, 0.5), x = L.len(pick(r, [5, 10, 20, 30, 50])), f = pick(r, up ? ['move the W up X', 'move the W X up', 'raise the W X', 'raise W by X', 'shift W up by X', 'W X higher', 'W X shallower', 'pull the W up X', 'move W X shallower', 'bring the W up X', 'W up X'] : ['move the W down X', 'move the W X down', 'lower the W X', 'lower W by X', 'shift W down by X', 'W X deeper', 'W X lower', 'move W X deeper', 'W down X', 'drop the W X']);
    return { t: fill(f, { W: w, X: x.t }), eff: [{ t: 'move', id, md: old + (up ? -1 : 1) * x.ft, by: 1 }], plain: /^move the W (up|down) X$|^move the W X/.test(f), tag: 'move ' + f };
  },
  del(L, W) {
    if (!TUB[W]) return null;
    const r = L.r, n = r();
    if (n < 0.45) { const k = pick(r, W === 'lin' ? ['packer', 'sssv', 'guide'] : ['packer', 'sleeve', 'sssv', 'guide'].concat(W === 'inner' ? [] : ['nipple'])), w = pick(r, EXIST[k]), f = pick(r, ['delete the W', 'delete W', 'remove the W', 'remove W', 'take out the W', 'take the W out', 'W removed', 'delete the W at D', 'remove W @ D', 'erase the W', 'get rid of the W', 'no W', 'W not run', 'pull the W']); const o = L.u === 'm' ? null : L.num(TUB[W].tools[k]); if (/D/.test(f) && !o) return null; return { t: fill(f, { D: o || '', W: w }), eff: [{ t: 'gone', id: k }], plain: /^(delete|remove) (the )?W$/.test(f), tag: 'del ' + f }; }
    if (n < 0.6 && W !== 'lin') { const a = pick(r, ['packer', 'sssv']), b = 'sleeve', j = pick(r, [' and ', ' and the ', ', ', ' & ']); return { t: pick(r, ['delete the ', 'remove ']) + pick(r, EXIST[a]) + j + pick(r, EXIST[b]), eff: [{ t: 'gone', id: a }, { t: 'gone', id: b }], tag: 'del two' }; }
    if (n < 0.75) { const f = pick(r, ['delete the formation Cap shale', 'remove Cap shale', 'delete Cap shale', 'delete formation Cap shale', 'delete the mark Window', 'remove the PBTD', 'delete Main sand']); return { t: f, eff: [{ t: 'gone', id: /Cap/.test(f) ? 'Cap shale' : (/Main/.test(f) ? 'Main sand' : (/PBTD/.test(f) ? 'PBTD' : 'Window')) }], plain: 1, tag: 'del ' + f }; }
    if (n < 0.86) { if (W === 'lin') return { t: pick(r, ['delete the upper perforations', 'delete Upper zone', 'delete perforation 1', 'remove the top perforations', 'delete perforations Upper zone']), eff: [{ t: 'gone', id: 'Upper zone' }], tag: 'del perf' }; return { t: pick(r, ['delete the perforations', 'remove perforations', 'delete perforation 1', 'delete Zone 1', 'remove the perfs']), eff: [{ t: 'gone', id: 'Zone 1' }], tag: 'del perf' }; }
    if (n < 0.93 && W === 'lin') return { t: pick(r, ['delete the liner', 'remove the 7" liner', 'delete liner']), eff: [{ t: 'gone', id: 'liner' }], tag: 'del liner', plain: 1 };
    if (n < 0.93 && W === 'inner') return { t: pick(r, ['pull the velocity string', 'delete the velocity string', 'remove velocity string', 'pull velocity string out']), eff: [{ t: 'gone', id: 'velocity string' }], tag: 'del inner', plain: 1 };
    return { t: pick(r, ['delete the surface casing', 'remove the 13-3/8 casing', 'delete 13-3/8" casing']), eff: [{ t: 'gone', id: 13.375 }], tag: 'del casing' };
  },
  rename(L, W) {
    if (!TUB[W]) return null;
    const r = L.r, g = pick(r, [['packer', EXIST.packer], ['packer', EXIST.packer], ['sleeve', EXIST.sleeve], ['Cap shale', ['Cap shale', 'formation Cap shale']], [9.625, ['9-5/8 casing', 'production casing']], ['tubing', ['the tubing string', 'tubing']], ['Window', ['mark Window']]]), w = pick(r, g[1]), form = g[0] === 'Cap shale', n = form ? pick(r, ['Upper shale', 'Seal', 'Grey shale', 'Shale 3', 'Cap rock']) : pick(r, NAMES);
    const f = pick(r, ['rename the W to N', 'rename W to N', 'rename W as N', 'call the W N', 'change the name of the W to N', 'W name N', 'name the W N', 'change name of W to "N"', 'rename W N', 'label the W N', 'W is called N', 'rename W: N', 'set name of W to N']);
    return { t: fill(f, { N: n, W: w.replace(/^the /, '') }), eff: [{ t: 'name', id: g[0], name: n }], plain: /^rename (the )?W to N$/.test(f) && !/\d/.test(n), tag: 'rename ' + f + ' [' + n + ']' };
  },
  resize(L, W) {
    if (!TUB[W]) return null;
    const r = L.r, n = r(), k = pick(r, W === 'lin' ? ['packer', 'sssv'] : (W === 'inner' ? ['packer', 'sleeve'] : ['packer', 'sleeve', 'nipple'])), w = pick(r, EXIST[k]);
    if (n < 0.4) { const x = L.len(pick(r, [3, 5, 8, 10, 12])), f = pick(r, ['set length of the W to X', 'W length X', 'make the W X long', 'the W is X long', 'change the length of the W to X', 'set the W length to X', 'W length = X', 'W is X in length', 'change W length to X', 'W X long', 'W length should be X']); return { t: fill(f, { X: x.t, W: w }), eff: [{ t: 'field', id: k, f: 'len_ft', v: x.ft }], tag: 'resize ' + f, plain: /^set length|^change the length/.test(f) }; }
    if (n < 0.65) { const o = chance(r, 0.5), v = o ? pick(r, [8.25, 5.5, 4.75]) : pick(r, [2.75, 2.313, 3]), mm = chance(r, 0.25), t = mm ? Math.round(v * 25.4) + ' mm' : v + pick(r, ['"', ' in', '', ' inch']), f = pick(r, ['set F of the W to V', 'W F V', 'change the W F to V', 'W F = V', 'F of W is V', 'W has V F', 'the W F is V', 'V F for the W']); return { t: fill(f, { F: o ? 'OD' : 'ID', W: w, V: t }), eff: [{ t: 'field', id: k, f: o ? 'od_in' : 'id_in', v: mm ? Math.round(v * 25.4) / 25.4 : v, tol: mm ? 0.005 : 0.001 }], tag: 'size ' + f }; }
    if (n < 0.85) { const od = pick(r, [4.5, 2.875]), wt = pick(r, WT[od]), f = pick(r, ['change the tubing to S W', 'change tubing size to S', 'make the tubing S', 'tubing is S, not 3-1/2', 'replace the 3-1/2 tubing with S', 'change tubing from 3-1/2 to S', 'set tubing OD to S']), e = { t: 'pipe', sid: 'tubing', od }; if (/ W$/.test(f)) e.wt = wt; return { t: fill(f, { S: sizeT(r, od), W: wt + ' lb/ft' }), eff: [e], tag: 'pipe size ' + f }; }
    const f = pick(r, ['change the tubing weight to 10.2 lb/ft', 'tubing weight 10.2', 'set weight of the tubing to 10.2 lb/ft', 'tubing grade P110', 'change the tubing grade to P110', '9-5/8 casing weight 53.5 lb/ft', 'change 9-5/8 casing weight to 53.5 ppf', '9-5/8 casing grade is P110']), s = /9-5/.test(f) ? 9.625 : 'tubing', e = { t: 'pipe', sid: s }; if (/10\.2/.test(f)) e.wt = 10.2; else if (/53/.test(f)) e.wt = 53.5; else e.grade = 'P110';
    return { t: f, eff: [e], tag: 'pipe ' + f };
  },
  fix(L, W) {      // correct a layer or an interval that is there
    if (!TUB[W]) return null;
    const r = L.r, n = r(), z = W === 'lin' ? 'Upper zone' : 'Zone 1', at = W === 'lin' ? 10100 : 8300, ab = W === 'lin' ? 10150 : 8340;
    if (n < 0.5) { const d = L.md(W === 'lin' ? 9500 : 7700, W === 'lin' ? 10000 : 8200), f = pick(r, ['move Cap shale to D', 'change the top of Cap shale to D', 'top of Cap shale is D', 'Cap shale should be at D', 'correct Cap shale top to D', 'Cap shale top at D', 'move the top of Cap shale to D', 'formation Cap shale at D', 'Cap shale is at D, not at O', 'change Cap shale to D', 'top Cap shale D']); const o = L.num(L.u === 'm' ? Math.round((W === 'lin' ? 9800 : 8000) * FT) : (W === 'lin' ? 9800 : 8000)); return { t: fill(f, { D: d.t, O: o }), eff: [{ t: 'item', id: 'Cap shale', top: d.ft }], tag: 'fix form ' + f }; }
    if (n < 0.75) { const R = range(L, at - 40, at + 40, 30, 60, 'A to B'); return { t: fill(pick(r, ['change perforation 1 to R', 'move the Z perforations to R', 'change Z to R', 'Z is R', 'Z perforations should be R', 'correct perforation 1 to R']), { Z: z, R: R.t }), eff: [{ t: 'item', id: z, top: R.a.ft, bot: R.b.ft }], tag: 'fix perf' }; }
    const x = L.len(pick(r, [5, 10, 20])), up = chance(r, 0.5); if (W === 'lin') return null;
    return { t: fill(pick(r, up ? ['move the perforations up X', 'move Zone 1 X up', 'raise the perforations X'] : ['move the perforations down X', 'move Zone 1 X down', 'perforations X deeper']), { X: x.t }), eff: [{ t: 'item', id: z, top: at + (up ? -1 : 1) * x.ft, bot: ab + (up ? -1 : 1) * x.ft }], tag: 'shift perf' };
  },
  inner(L, W) {
    const r = L.r; if (W === 'empty' || W === 'lin') return null;
    if (W === 'inner') { const n = r(); if (n < 0.4) { const d = L.md(6400, 7800); return { t: fill(pick(r, ['velocity string to D', 'extend the velocity string to D', 'move the end of the velocity string to D', 'velocity string shoe at D', 'velocity string end at D']), { D: d.t }), eff: [{ t: 'bot', sid: 'velocity string', md: d.ft }], tag: 'inner end' }; } const T = pick(r, [TOOLS[4], TOOLS[7], TOOLS[13], TOOLS[3]]), w = tw(L, T), d = L.md(1000, 5000); return { t: fill(pick(r, ['W on the velocity string at D', 'W at D on the velocity string', 'W in the velocity string at D', 'add W to the velocity string at D', 'velocity string: W at D']), { W: w, D: d.t }), eff: [{ t: 'tool', k: T.k, md: d.ft, role: 'tubing', sid: 'velocity string' }], tag: 'inner tool' }; }
    const a = L.md(150, 380), b = L.md(6000, 7300), f = pick(r, ['velocity string S from A to B', 'velocity string S from A to B', 'S velocity string from A to B', 'S velocity string A - B', 'run S velocity string inside the tubing from A to B', 'S velocity string hung at A, end at B', 'hang a S velocity string at A to B', 'S velocity string to B from A', 'S siphon string A to B']);
    return { t: fill(f, { S: sizeT(r, 1.9), A: a.t, B: b.t }), eff: [{ t: 'string', role: 'tubing', od: 1.9, top: a.ft, bot: b.ft, in: 1 }], tag: 'inner ' + f, plain: /from A to B$/.test(f) && !/run/.test(f) };
  },
  doc(L) {
    const r = L.r, g = pick(r, [['title', ['title N', 'well name N', 'title: N', 'drawing title N', 'well: N', 'well N'], ['Well A-12', 'North 3', 'Pad 4 well 2', 'Example 7', 'Packer study', 'B-21 sidetrack']], ['by', ['drawn by N', 'drawn by: N'], ['J Smith', 'A. Lee', 'M T Khan', 'Crew 2']], ['no', ['drawing no N', 'drawing number N', 'drawing no. N'], ['WS-104', '12', 'A-3000', '2026-04']], ['chk', ['checked by N', 'checked: N'], ['J Smith', 'P. Tubing']]]), n = pick(r, g[2]);
    return { t: fill(pick(r, g[1]), { N: n }), eff: [{ t: 'doc', f: g[0], v: n }], tag: 'doc ' + g[0] };
  },
  // a programme in one line, and a whole well typed at once
  programme(L, W) {
    if (W !== 'empty') return null;
    const r = L.r, a = L.md(200, 600), b = L.md(1500, 2800), c = L.md(6000, 9500), e = (od, d) => ({ t: 'string', role: 'casing', od, top: 0, bot: d.ft, notKind: 'liner' }), f = pick(r, ['P casing at A, Q at B, R at C', 'casing: P at A, Q at B, R at C', 'P at A, Q at B, R at C', 'P casing to A; Q casing to B; R casing to C', 'P / Q / R casing to A / B / C', 'P, Q and R casing set at A, B and C', 'casing P to A, Q to B, R to C', 'P csg @ A, Q csg @ B, R csg @ C', 'P conductor to A, Q surface casing to B, R production casing to C', 'P x Q x R casing at A x B x C']);
    return { t: fill(f, { P: sizeT(r, 20), Q: sizeT(r, 13.375), R: sizeT(r, 9.625), A: a.t, B: b.t, C: c.t }), eff: [e(20, a), e(13.375, b), e(9.625, c)], tag: 'programme ' + f, plain: /;|conductor/.test(f) };
  },
  whole(L, W) {
    if (W !== 'empty') return null;
    const r = L.r, t = [], eff = [], st = (od, w, lo, hi, x) => { const d = L.md(lo, hi); t.push(fill(w, { S: sizeT(r, od), D: d.t })); eff.push(Object.assign({ t: 'string', role: 'casing', od, top: 0, bot: d.ft, notKind: 'liner' }, x || {})); return d; };
    if (chance(r, 0.6)) st(20, pick(r, ['S conductor to D', 'S conductor @ D', 'conductor S to D']), 200, 500);
    st(13.375, pick(r, ['S surface casing to D', 'S casing to D', 'S csg set at D', 'surface casing S @ D']), 1500, 2500);
    st(9.625, pick(r, ['S casing to D', 'S production casing to D', 'S csg @ D', 'S casing, shoe at D']), 8600, 9200);
    if (chance(r, 0.4)) { const a = L.md(8000, 8400), b = L.md(10000, 11000); t.push(fill(pick(r, ['S liner from A to B', 'S liner A - B', 'S liner, top A, shoe B']), { S: sizeT(r, 7), A: a.t, B: b.t })); eff.push({ t: 'string', role: 'casing', kind: 'liner', od: 7, top: a.ft, bot: b.ft }); }
    st(3.5, pick(r, ['S tubing to D', 'tubing S to D', 'tbg S @ D']), 7650, 7900, { role: 'tubing', notKind: null });
    const p = L.md(7300, 7500), n = L.md(7540, 7620), v = L.md(200, 700); t.push(fill(pick(r, ['packer at D', 'pkr @ D', 'production packer D', 'packer set at D']), { D: p.t })); eff.push({ t: 'tool', k: ['packer'], md: p.ft, role: 'tubing' });
    if (chance(r, 0.6)) { t.push(fill(pick(r, ['nipple at D', 'landing nipple @ D', 'nipple D']), { D: n.t })); eff.push({ t: 'tool', k: ['nipple'], md: n.ft, role: 'tubing' }); }
    if (chance(r, 0.5)) { t.push(fill(pick(r, ['SSSV at D', 'SCSSV @ D']), { D: v.t })); eff.push({ t: 'tool', k: ['sssv'], md: v.ft, role: 'tubing' }); }
    if (chance(r, 0.7)) { const R = range(L, 8000, 8400, 10, 60, pick(r, ['from A to B', 'A to B', 'A-B', 'A - B'])); t.push(pick(r, ['perforations ', 'perfs ', 'perforate ']) + R.t); eff.push({ t: 'perf', top: R.a.ft, bot: R.b.ft }); }
    if (chance(r, 0.5)) { const d = L.md(7600, 7900), N = pick(r, FORMN); t.push(fill(pick(r, ['formation N at D', 'top N at D', 'top N D']), { N, D: d.t })); eff.push({ t: 'form', name: N, top: d.ft, bot: null }); }
    return { t: t.join('\n'), eff, tag: 'whole well' };
  },
  // lines that people would not agree on, that say no, or that ask for something a schematic does not hold: nothing may be stored without a question
  refuse(L, W) {
    if (!TUB[W]) return null;
    const r = L.r, d = L.md(1000, 7300), e = L.md(1000, 7300), k = pick(r, ['packer', 'nipple', 'sleeve']);
    const f = pick(r, ['K at D or E', 'K somewhere between D and E', 'no K at D', 'do not add a K at D', "don't move the K", 'K at D?', 'K not at D', 'should the K be at D?', 'K planned at D but not run', 'K was at D, now pulled', 'survey D 12 deg 45 deg', 'inclination 35 deg at D', 'deviation 45 at D', 'K at D TVD', 'K at D tvdss', 'max pressure 5000 psi at D', 'temperature 200 F at D', 'fluid level at D', 'K 1 at D 2', 'K at D, E', 'move everything up D', 'swap the K and the sssv', 'K at D minus 10', 'K at -D', 'K at twice D', 'same as before but K at D', 'delete all except the K', 'move K']);
    if (/tvd/i.test(f) && W === 'dev') return null;
    if (/D, E/.test(f)) return null;
    return { t: fill(f, { E: e.t, D: d.t, K: k }), eff: [], refuse: 1, tag: 'refuse ' + f };
  },
  // a clear line with one thing too many in it: a number that has no place, or a word that turns the meaning. It has to be asked about or named
  stray(L, W) {
    const r = L.r, o = OPS[pick(r, ['tool', 'tool', 'toolRel', 'string', 'casing', 'liner', 'shoe', 'hole', 'perf', 'cement', 'plug', 'move', 'del', 'resize', 'tools2', 'inner', 'ref'])](L, W); if (!o || o.refuse) return null;
    const n = chance(r, 0.5) && !/pull/i.test(o.t) ? pick(r, ['12.5', '3.75', '41.6', '0.8']) : pick(r, ['not', 'without', 'minus', 'except', 'unless', 'maybe', 'or', 'twice', 'half', 'never', 'both', 'plus', 'less', 'before', 'after', 'until']), a = o.t.split(' '), at = Math.floor(r() * (a.length + 1));
    a.splice(at, 0, n); return { t: a.join(' '), eff: [], refuse: 1, stray: n, tag: 'stray ' + (/\d/.test(n) ? 'number' : n) + ' in ' + o.tag };
  },
  tvd(L, W) {
    if (W !== 'dev') return null;
    const r = L.r, d = L.md(4500, 6200), w = pick(r, ['packer', 'nipple', 'sliding sleeve']); L.nosp = 1;
    return { t: pick(r, [`${w} at ${d.t} TVD`, `${w} at ${d.t} tvd`, `${w} at TVD ${d.t}`, `${w} set at ${d.t} (TVD)`]), eff: [{ t: 'tool', k: [/slid/.test(w) ? 'sleeve' : w], tvd: d.ft, role: 'tubing' }], tag: 'tvd' };
  }
};
// how often each operation comes
const WEIGHT = { tool: 14, toolX: 12, tools2: 5, toolRel: 7, string: 9, casing: 8, liner: 5, shoe: 6, hole: 3, perf: 8, form: 10, forms2: 4, cement: 6, mark: 5, plug: 6, ref: 4, move: 10, del: 6, rename: 5, resize: 7, fix: 6, inner: 5, beside: 6, sizeOnly: 2, doc: 2, refuse: 4, tvd: 2, programme: 3, whole: 6, stray: 16 };
const BAG = [].concat(...Object.keys(WEIGHT).map((k) => Array(WEIGHT[k]).fill(k)));
const MULTI = ['tool', 'perf', 'form', 'plug', 'mark', 'tool', 'move', 'cement'];
const JOIN = ['; ', '\n', '\n', ' then ', ' and ', ', ', '; ', ' then ', ', and ', ' plus ', ' & ', '\n', ' with ', '. ', ' + ', ' / '];

function make(seed) {
  const r = rng(seed), metric = chance(r, 0.45), well = pick(r, ['empty', 'typ', 'typ', 'typ', 'lin', 'lin', 'inner', 'dev']);
  for (let g = 0; g < 200; g++) {
    const L = Line(r, metric), n = chance(r, 0.2) ? (chance(r, 0.25) ? 3 : 2) : 1; let t, eff = [], tags = [], pl = true, refuse = false, stray = null, op, slip = false;
    if (n === 1) {
      op = pick(r, BAG); const o = OPS[op](L, well); if (!o) continue;
      t = o.t; eff = o.eff; tags.push(o.tag || op); pl = !!o.plain; refuse = !!o.refuse; stray = o.stray || null;
    } else {
      const ops = [], seen = {}; for (let i = 0; i < 30 && ops.length < n; i++) { const k = pick(r, MULTI); if (seen[k] && k !== 'tool') continue; const m = L.nums.length, o = OPS[k](L, well, true); if (!o || o.loose) { L.nums.length = m; continue; } if (o.eff.some((e) => e.sid === null || ops.some((q) => q.eff.some((x) => (e.t === 'move' && x.t === 'tool' && x.k.indexOf(e.id) >= 0) || (x.t === 'move' && e.t === 'tool' && e.k.indexOf(x.id) >= 0))))) { L.nums.length = m; continue; } seen[k] = 1; ops.push(o); }
      if (ops.length < n) continue;
      const j = pick(r, JOIN); t = ops.map((o) => o.t).join(j); eff = [].concat(...ops.map((o) => o.eff)); op = 'multi'; tags.push('join "' + j.replace('\n', '\\n') + '"'); ops.forEach((o) => tags.push(o.tag)); pl = /^(?:; |\n)$/.test(j) && ops.every((o) => o.plain);
    }
    t = L.write(t);
    if (chance(r, 0.06)) { const u = typo(r, t, norm(eff.map((e) => [e.name, typeof e.id === 'string' ? e.id : '', typeof e.v === 'string' ? e.v : ''].join(' ')).join(' ')).split(' ')); slip = u !== t; t = u; if (slip) { pl = false; tags.push('slip'); } }
    const c = r(); if (c < 0.06) { t = t.toUpperCase(); pl = false; tags.push('capitals'); } else if (c < 0.3) t = t[0].toUpperCase() + t.slice(1);
    const x = r(); if (x < 0.05) t += '.'; else if (x < 0.07) { t = '- ' + t; pl = false; }
    if (!L.usual || /^(dec|space)$/.test(L.form)) pl = false;
    tags.push('unit ' + L.where + ' ' + L.u + (metric === (L.u === 'm') ? '' : ' (page ' + (metric ? 'm' : 'ft') + ')'), 'form ' + L.form);
    return { seed, text: t, metric, well, op, tags, plain: pl, refuse, stray, slip, unit: { u: L.u, where: L.where }, eff, nums: L.nums.map((q) => q.v) };
  }
  throw new Error('no case for seed ' + seed);
}

// ── the stored well as a person reads it ──
function view(M, isPipe) {
  const out = { strings: {}, tools: {}, items: {}, ref: plain(M.ref), doc: plain(M.doc), openHole: plain(M.openHole), survey: plain(M.survey), surface: plain(M.surface), lines: plain(M.lines) };
  M.strings.forEach((s) => {
    let d = s.top_ft || 0; const spec = [];
    s.rows.forEach((x) => {
      const top = d; d += x.len_ft || 0;
      if (isPipe(x.kind)) { const k = [x.kind, x.od_in, x.id_in, x.wt_ppf, x.grade].join('|'); if (spec.indexOf(k) < 0) spec.push(k); } else out.tools[x.id] = { id: x.id, kind: x.kind, name: x.name, label: x.label || '', sid: s.id, role: s.role, top, bot: d, len_ft: x.len_ft, od_in: x.od_in || null, id_in: x.id_in || null, rest: JSON.stringify([x.grp, x.state, x.note, x.rating_psi, x.grade, x.sealBore_in]) };
    });
    const pr = s.rows.filter((x) => isPipe(x.kind)), last = pr[pr.length - 1], first = pr[0];
    out.strings[s.id] = { id: s.id, role: s.role, kind: s.kind, name: s.name, in: s.in || null, top: s.top_ft || 0, bot: d, toc: s.toc_ft == null ? null : s.toc_ft, hole: s.hole_in == null ? null : s.hole_in, od: first ? first.od_in : (s.pipe && s.pipe.od_in), wt: first ? first.wt_ppf : null, grade: first ? first.grade : null, lastOd: last ? last.od_in : null, spec, ods: pr.map((x) => x.od_in), wts: pr.map((x) => x.wt_ppf), grades: pr.map((x) => x.grade) };
  });
  [['perfs', 'perf'], ['plugs', 'plug'], ['forms', 'form'], ['marks', 'mark']].forEach((a) => M[a[0]].forEach((x) => { out.items[x.id] = { id: x.id, t: a[1], name: x.name, kind: x.kind, top: x.top_ft != null ? x.top_ft : x.md_ft, bot: x.bot_ft == null ? null : x.bot_ft, spf: x.spf, phase: x.phase, status: x.status, rock: x.rock }; }));
  return out;
}
const near = (a, b, t) => a != null && b != null && Math.abs(a - b) <= (t || TOL);
const norm = (s) => String(s == null ? '' : s).toLowerCase().replace(/[-_"'“”.]/g, ' ').replace(/\s+/g, ' ').trim();
const gradeEq = (a, b) => String(a || '').replace(/\W/g, '').toUpperCase() === String(b || '').replace(/\W/g, '').toUpperCase();

// compare(A, B, c, h) → [mismatch]; A, B = view() before and after; h = {tvdAt}
function compare(A, B, c, h) {
  const mm = [], add = (cls, what, want, got, x) => mm.push(Object.assign({ cls, what, want, got }, x || {}));
  const done = {}, ok = (id, f) => { (done[id] = done[id] || {})[f] = 1; };
  const newT = Object.values(B.tools).filter((t) => !A.tools[t.id]), newI = Object.values(B.items).filter((t) => !A.items[t.id]), newS = Object.values(B.strings).filter((s) => !A.strings[s.id]);
  const strOf = (V, q) => Object.values(V.strings).filter((s) => (typeof q === 'number' ? s.role === 'casing' && near(s.od, q, 0.01) : (q === 'tubing' ? s.name === 'Tubing' : s.name.toLowerCase() === q)))[0];
  const toolOf = (k) => { const s = strOf(A, 'tubing'); return Object.values(A.tools).filter((t) => t.kind === k && s && t.sid === s.id)[0]; };
  const itemOf = (n) => Object.values(A.items).filter((t) => t.name === n)[0];
  const used = {}, botFree = {};      // strings whose bottom may move with what the line asks for
  // the new things first find the thing they mean: right kind and place, then the nearest of the right kind
  const best = (list, f, last) => list.filter((x) => !used[x.id] && !(last && kept[x.id])).map((x) => ({ x, s: f(x) })).filter((q) => q.s < Infinity).sort((p, q) => p.s - q.s)[0];
  // what another part of the line clearly means is never taken as the wrong reading of this one
  const kept = {}; c.eff.forEach((e) => { const at = e.md != null ? e.md : e.top; newT.forEach((t) => { if (e.t === 'tool' && e.k.indexOf(t.kind) >= 0 && near(t.top, at)) kept[t.id] = 1; }); newI.forEach((x) => { if (x.t === e.t && near(x.top, at)) kept[x.id] = 1; }); });
  const D = (cls, what, want, got, base) => { if (got == null || !near(got, want)) add(cls, what, want, got, got != null && want ? { ratio: +((got - (base || 0)) / (want - (base || 0))).toFixed(4) } : {}); };
  c.eff.forEach((e) => {
    if (e.t === 'tool') {
      const at = (t) => {
        if (e.tvd != null) return Math.abs(h.tvdAt(t.top) - e.tvd) < 0.5 ? 0 : Math.abs(h.tvdAt(t.top) - e.tvd);
        if (e.rel) { const R = e.rel, k = R.up ? [R.top - R.d - (t.bot - t.top), R.top - R.d] : [R.bot + R.d, R.top + R.d]; return Math.min(...k.map((v) => Math.abs(v - t.top))); }
        return Math.abs((e.edge === 'bot' ? t.bot : (e.edge === 'mid' ? (t.top + t.bot) / 2 : t.top)) - e.md);
      };
      const is = (t) => (e.k.indexOf(t.kind) >= 0 ? at(t) : Infinity); let q = best(newT, (t) => (is(t) <= 0.05 ? is(t) : Infinity)); if (!q && !e.rel) { const mv = Object.values(B.tools).filter((t) => A.tools[t.id] && !near(A.tools[t.id].top, t.top) && is(t) <= 0.05 && !used[t.id])[0]; if (mv) { q = { x: mv, s: is(mv) }; ok(mv.id, 'top'); } }      // "top of sleeve at 925 m" moves the one that is there, also when another line adds one
      if (!q) q = best(newT, is, 1) || best(newT, is);
      if (!q) { const mv = Object.values(B.tools).filter((t) => A.tools[t.id] && !near(A.tools[t.id].top, t.top) && e.k.indexOf(t.kind) >= 0 && !used[t.id])[0]; if (mv) { q = { x: mv, s: at(mv) }; ok(mv.id, 'top'); } }
      if (!q) q = best(newT, (t) => 1e6 + at(t), 1);
      if (!q) { const i = best(newI, (x) => Math.abs(x.top - (e.md || 0)), 1); if (i) { used[i.x.id] = 1; ok(i.x.id, 'new'); add('kind', 'a ' + e.k[0] + ' is stored as a ' + i.x.t, e.k[0], i.x.t + ' ' + i.x.name + ' at ' + i.x.top); return; } add('dropped', 'no ' + e.k[0] + ' was added', e.md, null); return; }
      const t = q.x; used[t.id] = 1; ok(t.id, 'new');
      if (e.k.indexOf(t.kind) < 0) add('kind', 'kind of tool', e.k[0], t.kind);
      if (q.s > (e.rel ? 0.05 : TOL)) add('depth', t.kind + (e.edge ? ' ' + e.edge : ' top'), e.tvd != null ? 'tvd ' + e.tvd : (e.rel ? (e.rel.up ? e.rel.top - e.rel.d : e.rel.bot + e.rel.d) : e.md), e.edge === 'bot' ? t.bot : t.top, e.md ? { ratio: +(t.top / e.md).toFixed(4) } : (e.rel ? { ratio: +((e.rel.up ? e.rel.top - (Math.abs(t.bot - e.rel.top) < e.rel.d * 4 ? t.bot : t.top) : t.top - e.rel.bot) / e.rel.d).toFixed(4) } : {}));
      const s = B.strings[t.sid], want = e.sid ? strOf(B, e.sid) : (strOf(A, 'tubing') || null);
      if (want ? s.id !== want.id : s.role !== 'tubing') add('string', t.kind + ' is on ' + s.name, want ? want.name : 'tubing', s.name);
      if (e.rating && !/(?:^|[^\d.])5000(?:\.0+)?(?:[^\d.]|$)/.test(t.rest)) add('dropped', 'rating', e.rating, t.rest);
      if (e.len != null && !near(t.len_ft, e.len)) add('value', 'length', e.len, t.len_ft);
      if (e.id_in != null && !near(t.id_in, e.id_in, 0.001)) add('value', 'ID', e.id_in, t.id_in);
      if (e.od_in != null && !near(t.od_in, e.od_in, 0.001)) add('value', 'OD', e.od_in, t.od_in);
      if (e.name && norm(t.name) !== norm(e.name) && norm(t.label) !== norm(e.name)) add('name', 'name', e.name, t.name + (t.label ? ' / ' + t.label : ''));
      if (!A.strings[t.sid] || t.bot > A.strings[t.sid].bot - 40) botFree[t.sid] = Math.max(t.bot, A.strings[t.sid] ? A.strings[t.sid].bot : 0);
      if (!A.strings[t.sid]) used[t.sid] = 1;
      return;
    }
    if (e.t === 'perf' || e.t === 'plug' || e.t === 'form' || e.t === 'mark') {
      const top = e.md != null ? e.md : e.top, exists = e.t === 'mark' || e.t === 'form' ? Object.values(A.items).filter((x) => x.t === e.t && norm(x.name) === norm(e.name))[0] : null;
      let q = best(newI, (x) => (x.t === e.t && (e.t !== 'plug' || x.kind === e.k) ? Math.abs(x.top - top) + (e.name && norm(x.name) !== norm(e.name) ? 5e4 : 0) : Infinity));
      if (!q && exists && B.items[exists.id]) { q = { x: B.items[exists.id] }; ok(exists.id, 'top'); ok(exists.id, 'bot'); }
      if (!q) { const j = best(newI, (x) => Math.abs(x.top - top), 1) || best(newT, (x) => 1e6 + Math.abs(x.top - top), 1); if (!j) { add('dropped', 'no ' + e.t + ' was added', top, null); return; } used[j.x.id] = 1; ok(j.x.id, 'new'); if (j.x.sid) botFree[j.x.sid] = j.x.bot; add('kind', 'a ' + (e.k || e.t) + ' is stored as', e.k || e.t, (j.x.t || 'tool') + ' ' + (j.x.kind || '') + ' "' + j.x.name + '" at ' + j.x.top); return; }
      const x = q.x; used[x.id] = 1; ok(x.id, 'new');
      D('depth', e.t + ' top', top, x.top);
      if (e.bot != null) { if (x.bot == null) add('dropped', e.t + ' bottom', e.bot, null); else D('depth', e.t + ' bottom', e.bot, x.bot); } else if (x.bot != null && e.t !== 'mark') add('extra', e.t + ' bottom', null, x.bot);
      if (e.name && norm(x.name) !== norm(e.name) && norm(x.name) !== norm(e.name.replace(/^(Top|Base) /, '')) && norm(x.name) !== norm(e.name + ' formation') && norm(x.name) !== norm('Top ' + e.name)) add('name', e.t + ' name', e.name, x.name);
      if (e.spf && x.spf !== e.spf) add('value', 'spf', e.spf, x.spf); if (e.phase && x.phase !== e.phase) add('value', 'phasing', e.phase, x.phase); if (e.status && x.status !== e.status) add('value', 'status', e.status, x.status);
      return;
    }
    if (e.t === 'string') {
      const q = best(newS, (s) => (s.role === e.role ? 0 : 10) + Math.abs(s.od - e.od)); if (!q) { add('dropped', 'no new string', e.od + ' to ' + e.bot, null); return; }
      const s = q.x; used[s.id] = 1; ok(s.id, 'new');
      if (s.role !== e.role) add('kind', 'string role', e.role, s.role + ' ' + s.kind); if (!near(s.od, e.od, 0.011)) add('value', 'size', e.od, s.od);
      if (e.kind && s.kind !== e.kind) add('kind', 'string kind', e.kind, s.kind); if (e.notKind && s.kind === e.notKind) add('kind', 'string kind', 'casing', s.kind);
      D('depth', 'string bottom', e.bot, s.bot); if (!near(s.top, e.top)) D('depth', 'string top', e.top, s.top);
      if (e.wt != null && !near(s.wt, e.wt, 0.01)) add('value', 'weight', e.wt, s.wt); if (e.grade && !gradeEq(s.grade, e.grade)) add('value', 'grade', e.grade, s.grade);
      if (e.toc != null) { if (s.toc == null) add('dropped', 'cement top', e.toc, null); else D('depth', 'cement top', e.toc, s.toc); } if (e.hole != null && !near(s.hole, e.hole, 0.001)) add(s.hole == null ? 'dropped' : 'value', 'hole size', e.hole, s.hole);
      if (e.in && !s.in) add('kind', 'inside the tubing', 'inside', 'not inside');
      return;
    }
    if (e.t === 'bot' || e.t === 'top' || e.t === 'taper') {
      const s0 = strOf(A, e.t === 'taper' ? 'tubing' : e.sid), s = s0 && B.strings[s0.id]; if (!s) { add('dropped', 'the string is gone', e.md, null); return; }
      const f = e.t === 'top' ? 'top' : 'bot'; if (near(s[f], s0[f]) && !near(s0[f], e.md)) add('dropped', s.name + ' ' + f + ' did not move', e.md, s[f]); else D('depth', s.name + ' ' + f, e.md, s[f], e.by ? s0[f] : 0);
      ok(s.id, f); botFree[s.id] = s.bot; if (e.t === 'taper') { ok(s.id, 'spec'); if (!near(s.lastOd, e.od, 0.01) || !near(s.od, 3.5, 0.01)) add('value', 'size of the lower part', e.od, s.ods.join(', ')); newT.forEach((t) => { if (t.kind === 'xover' && t.sid === s.id) ok(t.id, 'new'); }); }
      return;
    }
    if (e.t === 'td') { const o = B.openHole; ok('hole', 'x'); if (!o) { add('dropped', 'open hole', e.md, null); return; } D('depth', 'total depth', e.md, o.td_ft); if (e.dia && !near(o.dia_in, e.dia, 0.001)) add('value', 'hole size', e.dia, o.dia_in); return; }
    if (e.t === 'toc') {
      const ch = Object.values(B.strings).filter((s) => A.strings[s.id] && s.toc !== A.strings[s.id].toc), s0 = e.sid ? strOf(A, e.sid) : null, s = s0 ? B.strings[s0.id] : ch[0] || Object.values(B.strings).filter((q) => q.role === 'casing' && near(q.toc, e.md))[0];      // a top that stands there already is stored right
      if (s) ok(s.id, 'toc'); if (!s || (near(s.toc, A.strings[s.id].toc) && !near(s.toc, e.md))) { add('dropped', 'cement top', e.md, s ? s.toc : null); return; } if (!near(s.toc, e.md)) D('depth', 'cement top', e.md, s.toc); return;
    }
    if (e.t === 'ref') { ok('ref', 'x'); if (!near(B.ref[e.f], e.v)) add(B.ref[e.f] == null || B.ref[e.f] === A.ref[e.f] ? 'dropped' : 'depth', e.f, e.v, B.ref[e.f]); if (e.f !== 'elev_ft' && B.ref.elev_ft !== A.ref.elev_ft) add('extra', 'elev_ft', A.ref.elev_ft, B.ref.elev_ft); if (e.f !== 'gl_ft' && B.ref.gl_ft !== A.ref.gl_ft) add('extra', 'gl_ft', A.ref.gl_ft, B.ref.gl_ft); return; }
    if (e.t === 'refdiff') { ok('ref', 'x'); const g = B.ref.gl_ft == null ? null : B.ref.elev_ft - B.ref.gl_ft; if (!near(g, e.v)) add('value', 'height above ground', e.v, 'elevation ' + B.ref.elev_ft + ', ground ' + B.ref.gl_ft); return; }
    if (e.t === 'doc') { ok('doc', 'x'); if (norm(B.doc[e.f]) !== norm(e.v)) add('name', 'title block ' + e.f, e.v, B.doc[e.f]); return; }
    if (e.t === 'move') { const t0 = toolOf(e.id), t = B.tools[t0.id]; if (!t) { add('dropped', e.id + ' is gone', e.md, null); return; } ok(t.id, 'top'); used[t.id] = 1; if (near(t.top, t0.top) && !near(t0.top, e.md)) add('dropped', e.id + ' did not move', e.md, t.top); else D('depth', e.id + ' top', e.md, t.top, e.by ? t0.top : 0); if (t.sid !== t0.sid) add('string', e.id, t0.sid, t.sid); if (t.bot > A.strings[t0.sid].bot - 40) botFree[t.sid] = Math.max(t.bot, A.strings[t0.sid].bot); return; }
    if (e.t === 'gone') {
      const o = toolOf(e.id) || itemOf(e.id) || strOf(A, e.id); ok(o.id, 'gone'); if (e.id === 'tubing' || typeof e.id === 'number' || /string|liner/.test(e.id)) Object.values(A.tools).forEach((t) => { if (t.sid === o.id) ok(t.id, 'gone'); });
      if (B.tools[o.id] || B.items[o.id] || B.strings[o.id]) add('dropped', 'still there', e.id + ' gone', 'still there'); if (e.id === 'guide') { botFree[o.sid] = B.strings[o.sid] && B.strings[o.sid].bot; }
      return;
    }
    if (e.t === 'name') { const o = toolOf(e.id) || itemOf(e.id) || strOf(A, e.id), n = B.tools[o.id] || B.items[o.id] || B.strings[o.id]; ok(o.id, 'name'); ok(o.id, 'label'); if (!n) { add('dropped', 'gone', e.name, null); return; } if (norm(n.name) !== norm(e.name) && norm(n.label) !== norm(e.name)) add(n.name === o.name && (n.label || '') === (o.label || '') ? 'dropped' : 'name', 'new name', e.name, n.name + (n.label ? ' / ' + n.label : '')); return; }
    if (e.t === 'field') { const o = toolOf(e.id), n = B.tools[o.id]; ok(o.id, e.f); if (!n) { add('dropped', 'gone', e.v, null); return; } if (!near(n[e.f], e.v, e.tol)) add(near(n[e.f], o[e.f]) || n[e.f] === o[e.f] ? 'dropped' : 'value', e.f, e.v, n[e.f]); return; }
    if (e.t === 'pipe') { const o = strOf(A, e.sid), s = B.strings[o.id]; if (!s) { add('dropped', 'string gone', '', null); return; } ok(s.id, 'spec'); if (e.od && !s.ods.every((v) => near(v, e.od, 0.011))) add(JSON.stringify(s.ods) === JSON.stringify(o.ods) ? 'dropped' : 'value', 'pipe size', e.od, s.ods.join(', ')); if (e.wt && !s.wts.every((v) => near(v, e.wt, 0.011))) add('value', 'pipe weight', e.wt, s.wts.join(', ')); if (e.grade && !s.grades.every((v) => gradeEq(v, e.grade))) add('value', 'grade', e.grade, s.grades.join(', ')); return; }
    if (e.t === 'item') { const o = itemOf(e.id), n = B.items[o.id]; ok(o.id, 'top'); ok(o.id, 'bot'); if (!n) { add('dropped', 'gone', e.top, null); return; } const nn = newI.filter((x) => norm(x.name) === norm(e.id))[0]; if (near(n.top, o.top) && !near(o.top, e.top)) { if (nn) { used[nn.id] = 1; ok(nn.id, 'new'); add('extra', 'a second ' + e.id, 'one at ' + e.top, 'the old one at ' + n.top + ', a new one at ' + nn.top); } else add('dropped', e.id + ' did not move', e.top, n.top); return; } D('depth', e.id + ' top', e.top, n.top); if (e.bot != null) D('depth', e.id + ' bottom', e.bot, n.bot); return; }
    throw new Error('effect ' + e.t);
  });
  // everything else must be as it was
  const has = (id, f) => done[id] && done[id][f];
  newT.forEach((t) => { if (has(t.id, 'new') || used[t.id] || (t.kind === 'nipple' && used[t.sid] && B.strings[t.sid].in && c.op === 'inner' && !A.strings[t.sid])) return; if (/^(shoe|hangpack|hangslip|thanger|guide|muleshoe|linerhanger)$/.test(t.kind) && used[t.sid] && !A.strings[t.sid]) return; add('extra', 'a ' + t.kind + ' nobody asked for', null, t.name + ' at ' + t.top); });
  // (the page draws a new inner string with a hanger, a nipple and a mule shoe, and its preview says so)
  newI.forEach((t) => { if (!has(t.id, 'new')) add('extra', 'a ' + t.t + ' nobody asked for', null, t.name + ' at ' + t.top); });
  newS.forEach((s) => { if (!has(s.id, 'new') && !used[s.id]) add('extra', 'a string nobody asked for', null, s.name + ' ' + s.top + ' to ' + s.bot); });
  Object.values(A.tools).forEach((t) => {
    const n = B.tools[t.id]; if (has(t.id, 'gone')) return; if (!n) { add('extra', t.name + ' is gone', 'as before', null); return; }
    const free2 = botFree[t.sid] != null && t.bot >= A.strings[t.sid].bot - TOL || has(t.sid, 'top') && t.top <= A.strings[t.sid].top + TOL;
    if (!near(t.top, n.top) && !has(t.id, 'top') && !free2) add('extra', t.name + ' moved', t.top, n.top, { moved: 1 });
    ['name', 'label', 'len_ft', 'od_in', 'id_in', 'rest', 'kind', 'sid'].forEach((f) => { if (t[f] !== n[f] && !has(t.id, f) && !(f === 'len_ft' && near(t[f], n[f]))) add('extra', t.name + ' ' + f + ' changed', t[f], n[f]); });
  });
  Object.values(A.items).forEach((t) => { const n = B.items[t.id]; if (has(t.id, 'gone')) return; if (!n) { add('extra', t.name + ' is gone', 'as before', null); return; } ['name', 'kind', 'top', 'bot', 'spf', 'phase', 'status', 'rock'].forEach((f) => { if (t[f] !== n[f] && !has(t.id, f) && !(typeof t[f] === 'number' && near(t[f], n[f]))) add('extra', t.name + ' ' + f + ' changed', t[f], n[f]); }); });
  Object.values(A.strings).forEach((s) => {
    const n = B.strings[s.id]; if (has(s.id, 'gone')) return; if (!n) { add('extra', s.name + ' is gone', 'as before', null); return; }
    if (!near(s.bot, n.bot) && !(botFree[s.id] != null && n.bot <= Math.max(botFree[s.id], s.bot) + 3) && !has(s.id, 'bot')) add('extra', s.name + ' bottom moved', s.bot, n.bot);
    if (!near(s.top, n.top) && !has(s.id, 'top')) add('extra', s.name + ' top moved', s.top, n.top);
    ['name', 'kind', 'toc', 'hole', 'in'].forEach((f) => { if (s[f] !== n[f] && !has(s.id, f)) add('extra', s.name + ' ' + f + ' changed', s[f], n[f]); });
    if (JSON.stringify(s.spec) !== JSON.stringify(n.spec) && !has(s.id, 'spec')) add('extra', s.name + ' pipe changed', s.spec.join(' ; '), n.spec.join(' ; '));
  });
  if (JSON.stringify(A.openHole) !== JSON.stringify(B.openHole) && !has('hole', 'x')) add('extra', 'open hole changed', JSON.stringify(A.openHole), JSON.stringify(B.openHole));
  if (JSON.stringify(A.ref) !== JSON.stringify(B.ref) && !has('ref', 'x')) add('extra', 'depth reference changed', JSON.stringify(A.ref), JSON.stringify(B.ref));
  if (JSON.stringify(A.survey) !== JSON.stringify(B.survey)) add('extra', 'survey changed', '', '');
  if (JSON.stringify(A.doc) !== JSON.stringify(B.doc) && !has('doc', 'x')) add('extra', 'title block changed', '', JSON.stringify(B.doc));
  return mm;
}

// ── what the page said: a question, or a note that names the doubtful reading ──
// notes that say what always happens to the rows, not that a reading is doubtful
const ROUTINE = /is a placeholder|pipe run was split|pipe runs? of the same pipe became one|gave [\d,.]+ (?:ft|m) so the rows below keep|took up [\d,.]+|so the rows below keep their depths/;
// notes that name what moved as a result: they excuse a row that moved, not a wrong reading of what was typed
const RESULT = /moved (?:down|up) by|was extended with|slid (?:down|up) by|now ends at/;
const numsIn = (t) => (String(t).match(/\d[\d,]*(?:\.\d+)?/g) || []).map((x) => +x.replace(/,/g, ''));
function covered(m, lines, c) {
  const u = c.metric ? FT : 1, says = lines.filter((l) => l.kind === 'ask' || (l.kind === 'note' && !ROUTINE.test(l.text)));
  if (!says.length) return null;
  const vals = [m.want, m.got].filter((v) => typeof v === 'number'), words = norm([typeof m.got === 'string' ? m.got : '', typeof m.want === 'string' ? m.want : ''].join(' ')).split(' ').filter((w) => w.length > 3);
  return says.filter((l) => {
    if (RESULT.test(l.text) && (m.cls !== 'extra' || /nobody asked for$/.test(m.what))) return false;
    if (/is read in (?:milli|inch)/.test(l.text) && typeof m.got === 'number' && m.want && (Math.abs(m.got * 25.4 / m.want - 1) < 0.01 || Math.abs(m.got / m.want / 25.4 - 1) < 0.01)) return true;
    if (/No unit was given/.test(l.text)) return m.ratio && (Math.abs(m.ratio - 1 / FT) < 0.01 || Math.abs(m.ratio - FT) < 0.003);
    const N = numsIn(l.text); if (vals.some((v) => v && N.some((n) => Math.abs(n - v * (m.cls === 'value' ? 1 : u)) < 0.011 || Math.abs(n - v) < 0.011))) return true;
    // the number as it was typed, with the word read: the page says how it took it
    if (typeof m.want === 'number' && /\bread\b/.test(l.text) && c.nums.some((v) => Math.abs((c.unit.u === 'm' ? v / FT : v) - m.want) < TOL && N.indexOf(v) >= 0)) return true;
    if (m.cls === 'extra' && m.what && norm(l.text).indexOf(norm(m.what.replace(/ (moved|is gone|changed|\w+ changed|bottom moved|top moved)$/, ''))) >= 0) return true;
    if (m.cls !== 'depth' && words.some((w) => norm(l.text).indexOf(w) >= 0)) return true;
    if (m.cls === 'dropped' && /not (?:used|understood|read|kept|stored)|left out|ignored/.test(l.text)) return true;
    return false;
  })[0] || null;
}

// ── the two ways to press ──
function engines(o) {
  const B = require('./_schem-inner-base.js'), E = {};
  const of = (m) => { const k = String(!!m); if (!E[k]) { const X = B.load({ metric: !!m, files: B.FILES.concat(['49-calc-schem-sheet.js', '49-calc-schem-io.js', '49-calc-schem-shop.js']) }); X.S.FEATURES.velocityTemplate = true; X.wells = wells(X.S); E[k] = X; } return E[k]; };
  return { name: 'engines', of,
    go(c) {      // as run() and _apply() of the page: the same env, the second press plans again and stores M2
      const X = of(c.metric), M = plain(X.wells[c.well]), s = M.strings.filter((x) => x.role === 'tubing')[0], F = X.F;
      const env = { model: M, metric: !!c.metric, sid: s ? s.id : null, sel: [], ctx: X.S.ctxOf(M), fmt: F, mode: M.view && M.view.keep === false ? 'push' : 'fit', pageCmds: ['select', 'view', 'zoom', 'export'] };
      const P = plain(X.C.plan(M, c.text, env));
      return { M, X, ok: P.ok, ask: !!P.ask, lines: P.lines, M2: P.ok ? (P.page ? M : P.M2) : M, page: P.page || null };
    } };
}
function page(app) {
  const P = app.win.WTS_schem_page, S = app.win.WTS_schem, X = { S, L: app.win.WTS_schem_lib }; let W = null, sys = null;
  if (!app.el('wsb_root')) { app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); }
  return { name: 'page', of: () => X,
    go(c) {
      if (!W) W = wells(S);
      if (sys !== c.metric) { app.win.WTS_units.setSystem(c.metric ? 'metric' : 'imperial'); app.flush(50); sys = c.metric; }
      P.load(plain(W[c.well]), 'generator'); app.flush(5);
      const M = plain(P.model() || S.blank()), el = app.el('wsb_cmd');
      const text = c.text; app.input(el, text, { change: false }); app.key(el, 'Enter'); app.flush(5);
      const pv = app.el('wsb_cmd_pv'), lines = Array.from(pv.querySelectorAll('li')).map((x) => ({ kind: (/wsb-pv-(\w+)/.exec(x.className) || [])[1] || 'note', text: x.textContent })), ok = P.state().pending === true;
      if (ok) { app.key(el, 'Enter'); app.flush(5); }
      return { M, X, ok, ask: lines.some((l) => l.kind === 'ask'), lines, M2: plain(P.model() || S.blank()), page: null };
    } };
}
function judge(app, c) {
  const R = app.go(c), L = R.X.L, isPipe = (k) => { const e = L.entry(k); return !!(e && e.pipe); };
  const lines = R.lines.map((l) => ({ kind: l.kind, text: l.text })), out = { lines, mism: [], M: R.M, M2: R.M2 };
  if (!R.ok) return Object.assign(out, { verdict: 'refused' });
  const A = view(R.M, isPipe), B = view(R.M2, isPipe), ctx = R.X.S.ctxOf(R.M); out.A = A; out.B = B;
  out.mism = compare(A, B, c, { tvdAt: ctx.tvdAt || ((x) => x) });
  if (!out.mism.length) return Object.assign(out, { verdict: R.ask ? 'asked' : 'right' });
  out.mism.forEach((m) => { const l = covered(m, lines, c); m.said = l ? l.text : null; });
  // a line with refuse:true is only right when it changes nothing; a question that has to be confirmed is an answer
  if (c.stray && lines.some((l) => (l.kind === 'ask' || (l.kind === 'note' && !ROUTINE.test(l.text))) && l.text.toLowerCase().indexOf(c.stray) >= 0)) return Object.assign(out, { verdict: 'warned' });
  const open = out.mism.filter((m) => !m.said);
  return Object.assign(out, { verdict: open.length && !(c.refuse && lines.some((l) => l.kind === 'ask' && !/^Did you mean/.test(l.text))) ? 'silent' : 'warned' });
}

// ── the new forms of release 6.1 (docs/V61-PLAN.md section 6): only on request (makeForm), so a seed without an option gives the case it always gave ──
//   makeForm(seed, 'inject' | 'nipple') → {seed, form, text, metric, dc, truth} · judgeForm(formEngines(), case) → {verdict: right|asked|refused|silent, why, lines}
//   truth = {inner:{od,id,top,bot,psi,name}} | {line:{kind,od,id,psi,row}} | {row:{kind,top,sealBore,id,profile}} | null (nothing may be stored without a question)
const CAPS = [[0.25, 0.035, 0.18], [0.25, 0.049, 0.152], [0.375, 0.049, 0.277], [0.375, 0.065, 0.245]];
function makeForm(seed, form, opt) {      // opt.words: other spellings of the inside diameter (a seed without it gives the case it always gave)
  const r = rng(seed * 7 + 3), metric = chance(r, 0.4), dc = chance(r, 0.3), g = (v, d) => { let t = String(Number(v.toFixed(d))); if (dc) t = t.replace('.', ','); return t; }, u = chance(r, 0.75) ? (metric ? 'm' : 'ft') : (metric ? 'ft' : 'm'), bare = chance(r, 0.15) && u === (metric ? 'm' : 'ft');
  const D = (ft) => { const v = Math.round(u === 'm' ? ft * FT : ft); return { t: v + (bare ? '' : pick(r, [' ', ' ', '']) + u), ft: u === 'm' ? v / FT : v }; };
  const c = { seed, form, metric, dc, truth: null }, cap = (t) => { const x = r(); return x < 0.08 ? t.toUpperCase() : x < 0.2 ? t.charAt(0).toUpperCase() + t.slice(1) : t; };
  if (form === 'nipple') {
    const k = pick(r, ['XN', 'RN', 'X', 'R']), go = /N/.test(k), d = D(1000 + r() * 5500), b = Math.round((1.8 + r() * 1) * 1000) / 1000, how = pick(r, ['none', 'seal', 'both', 'number', 'letters', 'name', 'id']), id = Math.round((b - 0.06 - r() * 0.1) * 1000) / 1000, w = chance(r, 0.15) ? k.toLowerCase() : k;
    const B = (v) => g(v, 3) + ' in', at = pick(r, [' at ', ' at ', ' @ ']) + d.t; let t;
    if (how === 'number') t = w + ' nipple ' + g(b, 3) + (chance(r, 0.5) ? ' in' : '') + at; else if (how === 'letters') t = w + (chance(r, 0.5) ? ' ' + g(b, 2) : '') + at;
    else t = pick(r, ['', '', 'add ', 'run ', 'set ']) + w + pick(r, [' nipple', ' nipple', ' landing nipple', ' profile nipple', '-nipple']) + at + (how === 'seal' || how === 'both' ? ', seal bore ' + B(b) : '') + (how === 'both' || how === 'id' ? ', id ' + B(id) : '') + (how === 'name' ? ', name "' + k + ' ' + g(b, 2) + '"' : '');
    c.text = t; c.how = how; if (how !== 'number' && how !== 'letters') c.truth = { row: { kind: go ? 'nogo' : 'nipple', top: d.ft, profile: k, sealBore: how === 'seal' || how === 'both' ? b : null, id: how === 'both' || how === 'id' ? id : null, warn: go && how === 'seal' } };
    return c;
  }
  const lst = chance(r, 0.65), C = lst ? pick(r, CAPS) : pick(r, [[0.375, 0.035, 0.305], [0.5, 0.049, 0.402], [0.5, 0.065, 0.37], [0.25, 0.028, 0.194], [0.625, 0.065, 0.495]]), mm = chance(r, 0.2);
  const FR = { 0.25: '1/4', 0.375: '3/8', 0.5: '1/2', 0.625: '5/8' }, od = mm ? g(C[0] * 25.4, 2) : (chance(r, 0.7) ? FR[C[0]] : g(C[0], 3)), un = mm ? ' mm' : pick(r, [' in', ' in', '"', ' inch']), S = (v) => (mm ? g(v * 25.4, 2) + ' mm' : g(v, 3) + ' in');
  const ID = opt && opt.words ? pick(r, ['id', 'inside diameter', 'inside diameter', 'inner diameter', 'inside dia', 'ID', 'inside bore']) : 'id', say = pick(r, ['pair', 'pair', 'pair', 'id', 'wall', 'idin', 'od', 'pairwall']), x = pick(r, [' x ', ' x ', 'x', ' \u00d7 ']), where = pick(r, ['in', 'in', 'in', 'in', 'none', 'row', 'packer']), line = where === 'row' || where === 'packer';
  const size = say === 'pair' ? od + x + (mm ? g(C[1] * 25.4, 2) : g(C[1], 3)) + un : say === 'pairwall' ? od + un + x + S(C[1]) + ' wall' : od + un, tail = say === 'id' ? ', ' + ID + ' ' + S(C[2]) : say === 'wall' ? ', wall ' + S(C[1]) : say === 'idin' ? ' ' + ID + ' ' + S(C[2]) : '';
  const name = line ? pick(r, ['capillary line', 'capillary line', 'chemical injection line', 'control line']) : pick(r, ['capillary string', 'capillary string', 'injection string', 'capillary tube', 'chemical injection string', 'capillary']);
  const b = D(1500 + r() * 5500), top = chance(r, 0.3) ? D(420 + r() * 600) : null, ins = where === 'in' ? pick(r, [' inside the tubing', ' inside the tubing', ' in the tubing', ' within the tubing', ' inside Tubing']) : '';
  const dep = line ? (where === 'row' ? ' to row ' + (3 + Math.floor(r() * 4)) : ' to the packer') : (top ? ' from ' + top.t : pick(r, ['', '', '', ' from the wellhead', ' from surface'])) + pick(r, [' to ', ' to ', ' down to ']) + b.t;
  const psi = chance(r, 0.45) ? 500 + Math.round(r() * 50) * 50 : null, pu = pick(r, ['psi', 'psi', 'kPa', 'bar']), pv = psi === null ? '' : (pu === 'psi' ? String(psi) : pu === 'kPa' ? String(Math.round(psi * 6.894757)) : g(psi * 0.06894757, 1)) + ' ' + pu;
  const val = psi === null ? '' : pick(r, [', valve ', ', valve ', ', valve setting ', ', valve opens at ', ' with valve ', ', opening pressure ']) + pv, nm = chance(r, 0.2) ? 'DHCI' : null, cl = [tail.indexOf(',') === 0 ? tail : '', val.indexOf(',') === 0 ? val : '', nm ? ', name ' + nm : ''].filter(Boolean); if (chance(r, 0.4)) cl.reverse();
  const inl = (tail.indexOf(',') === 0 ? '' : tail), vin = val.indexOf(',') === 0 ? '' : val, first = !line && chance(r, 0.15), stray = chance(r, 0.1) ? pick(r, [' 25', ' banana', ' 7.5 lb', ', serial 12', ' and nipple at 6000 ft', ', id 0.9 in', ' 40 ft']) : '';
  if (nm && /^ /.test(stray)) cl.splice(cl.findIndex((x) => /name/.test(x)), 1);      // what stands behind a name is a part of it
  c.text = pick(r, ['', '', '', 'run ', 'add ', 'install a ']) + (first ? size + inl + ' ' + name : cap(name) + ' ' + size + inl) + (chance(r, 0.8) || line ? ins + dep : dep + ins) + vin + cl.join('') + stray; c.how = say + '/' + where + (stray ? '/stray' : '');
  if (stray || (!line && where !== 'in') || say === 'od' || (say === 'pair' && !lst)) return c;
  const P = psi === null ? null : { v: pu === 'psi' ? psi : pu === 'kPa' ? Math.round(psi * 6.894757) / 6.894757 : Number((psi * 0.06894757).toFixed(1)) / 0.06894757 };
  if (line) c.truth = { line: { kind: /control/.test(name) ? 'hyd' : 'chem', od: C[0], id: C[2], psi: P, row: where === 'packer' ? 'packer' : +/\d+$/.exec(dep)[0] } };
  else c.truth = { inner: { od: C[0], id: C[2], psi: P, top: top ? top.ft : 0, bot: b.ft, name: nm } };
  return c;
}
function formEngines() {
  const B = require('./_schem-inner-base.js'), E = {};
  return (m, dc) => { const k = !!m + '/' + !!dc; if (!E[k]) { const X = B.load({ metric: !!m, dc: !!dc, files: ['40-calc-chemlib.js'].concat(B.FILES) }); X.S.FEATURES.velocityTemplate = true; X.well = wells(X.S).typ; E[k] = X; } return E[k]; };
}
function judgeForm(of, c) {
  const X = of(c.metric, c.dc), M = plain(X.well), tb = M.strings.filter((s) => s.role === 'tubing')[0], P = plain(X.C.plan(M, c.text, { metric: c.metric, sid: tb.id })), T = c.truth, near = (a, b, t) => (b === null || b === undefined ? a === null || a === undefined : typeof a === 'number' && Math.abs(a - b) <= t), why = [];
  if (!P.ok) return { verdict: 'refused', why, lines: P.lines };
  const N = P.M2, inner = N.strings.filter((s) => !M.strings.some((q) => q.id === s.id)), line = N.lines.filter((l) => !M.lines.some((q) => q.id === l.id)), was = {}; M.strings.forEach((s) => s.rows.forEach((x) => { was[x.id] = 1; }));
  const add = []; N.strings.forEach((s) => { let d = s.top_ft; if (M.strings.some((q) => q.id === s.id)) s.rows.forEach((x) => { if (!was[x.id] && !X.L.entry(x.kind).pipe) add.push(Object.assign({ top: d, sid: s.id }, x)); d += x.len_ft; }); });
  if (!T) why.push('stored a line that says too little'); else if ((T.inner ? 1 : 0) !== inner.length || (T.line ? 1 : 0) !== line.length || (T.row ? 1 : 0) !== add.length) why.push('made ' + inner.length + ' strings, ' + line.length + ' lines, ' + add.length + ' rows');
  else if (T.inner) { const s = inner[0], t = T.inner; [['od', near(s.pipe.od_in, t.od, 0.001)], ['id', near(s.pipe.id_in, t.id, 0.0011)], ['top', near(s.top_ft, t.top, 0.02)], ['end', near(s.rows.reduce((d, x) => d + x.len_ft, s.top_ft), t.bot, 0.02)], ['valve', !!s.inject && near(s.inject.set_psi, t.psi && t.psi.v, 0.5)], ['kind', s.kind === 'work' && s.pipe.kind === 'ct' && s.in === tb.id], ['name', s.name === (t.name || 'Injection string')]].forEach((q) => { if (!q[1]) why.push(q[0]); }); }
  else if (T.line) { const l = line[0], t = T.line, row = tb.rows.findIndex((x) => x.id === l.toRow); [['od', near(l.od_in, t.od, 0.001)], ['id', near(l.id_in, t.id, 0.0011)], ['valve', near(l.set_psi, t.psi && t.psi.v, 0.5)], ['kind', l.kind === t.kind], ['row', t.row === 'packer' ? tb.rows[row].kind === 'packer' : row + 1 === t.row]].forEach((q) => { if (!q[1]) why.push(q[0]); }); }
  else { const x = add[0], t = T.row; [['kind', x.kind === t.kind], ['depth', near(x.top, t.top, 0.02)], ['profile', !!x.opts && x.opts.profile === t.profile], ['seal bore', near(x.sealBore_in, t.sealBore, 0.001)], ['id', near(x.id_in, t.id, 0.001)], ['warning', !t.warn || P.lines.some((l) => l.kind === 'ask' && /no-go bore not entered/.test(l.text))]].forEach((q) => { if (!q[1]) why.push(q[0]); }); }
  return { verdict: why.length ? 'silent' : P.ask ? 'asked' : 'right', why, lines: P.lines };
}

module.exports = { make, judge, wells, view, compare, engines, page, OPS, FT, makeForm, judgeForm, formEngines };
