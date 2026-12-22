// prism-build/tests/_schem-l3a.js — lane L3a (drawing core) test models for the Well Schematic Builder (docs/WELL-SCHEMATIC-PLAN.md
// section 6 and section 14 'L3a'). Plain models in field units, built by hand: pipe sizes are rows of WTS_tubulars (plan D7), every
// other number (depths, tool lengths, ratings) is neutral example input. A metric model is authored on round metres (<m> / 0.3048).
//
// Row kinds that the wave-0 catalogue does not list are symbol keys of the frozen SYMBOL_KEYS list (the drawing falls back to the
// symbol of that name), so the models do not depend on the catalogue lane's new entries.
//
// MODELS.<key> = { name, metric, M, ctx(E) | null, survey? }
//   dual      dual completion: long string centred, short string beside it, dual packer, two control lines, two zones
//   test      cased-hole test string under a flowhead (metric): jar, safety joint, reversing sub, tester valve, gauge carrier, test
//             packer, shock absorber, ported sub, firing head, guns across a planned interval; two groups
//   gaslift   gas-lift well with control lines: four mandrels, a chemical mandrel, a gauge below the packer (its cable passes the
//             packer, which has no feed-through set), a tapered 9-5/8" x 7" production casing; barrier tags (primary: valve, packer and
//             the tubing between them; secondary: the hanger and the production casing)
//   sand      sand-control completion in open hole (metric): a screen liner with swell packers hung in the 9-5/8", open hole to TD
//   deviated  build-and-hold well with a survey (ctx from WTS_wellbore.surveyMC, an analytic double without it); view.tvd on
//   zones     eleven formations (every rock of the wave-0 list, an unknown one, one without a rock), every perforation status, every
//             plug kind; datum KB with a name
//   esp       electric submersible pump on a Y-tool (metric): the bypass leg beside the pump, a power cable of three channels
//   subsea    offshore well (metric): water depth, seabed, a subsea tree, casing strings that start at the seabed, a 30" conductor
//             with a blank ID
'use strict';

const FT = 1, M_ = 1 / 0.3048;

function blankView(v) {
  return Object.assign({ labels: 'tools', line2: 'md', shoes: true, marks: true, rock: true, scale: 'fit', barriers: false, theme: 'auto', keep: true, numbers: true, tvd: false }, v || {});
}

// pipe specs (WTS_tubulars rows)
const P = {
  c30: { kind: 'casing', od_in: 30, id_in: null, wt_ppf: null, grade: '', conn: '' },
  c20: { kind: 'casing', od_in: 20, id_in: 19.124, wt_ppf: 94, grade: 'K55', conn: '' },
  c1338: { kind: 'casing', od_in: 13.375, id_in: 12.415, wt_ppf: 68, grade: 'K55', conn: '' },
  c958: { kind: 'casing', od_in: 9.625, id_in: 8.681, wt_ppf: 47, grade: 'L80', conn: '' },
  c7: { kind: 'casing', od_in: 7, id_in: 6.184, wt_ppf: 29, grade: 'L80', conn: '' },
  l7: { kind: 'liner', od_in: 7, id_in: 6.184, wt_ppf: 29, grade: 'L80', conn: '' },
  l512: { kind: 'liner', od_in: 5.5, id_in: 4.892, wt_ppf: 17, grade: 'L80', conn: '' },
  t412: { kind: 'tubing', od_in: 4.5, id_in: 3.958, wt_ppf: 12.75, grade: 'L80', conn: '' },
  t312: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', conn: '' },
  t278: { kind: 'tubing', od_in: 2.875, id_in: 2.441, wt_ppf: 6.5, grade: 'L80', conn: '' },
  t238: { kind: 'tubing', od_in: 2.375, id_in: 1.995, wt_ppf: 4.7, grade: 'L80', conn: '' }
};
const PIPE_KINDS = { tubing: 1, casing: 1, liner: 1 };
const NAMES = { tubing: 'Tubing', casing: 'Casing', liner: 'Liner', shoe: 'Float shoe', collar: 'Float collar', hanger_tbg: 'Tubing hanger', sssv: 'Subsurface valve',
  nipple: 'Landing nipple', guide: 'Wireline entry guide', packer: 'Production packer', xover: 'Crossover', hanger_liner: 'Liner hanger' };

// build(spec, u): spec in the unit u (FT or M_ = feet per metre). strings: [{ref, role, kind, name, top, pipe, jt, hole, toc, rows:[[kind, len, more]]}]
// a pipe row takes the string's pipe spec (or more.pipe) and a joint count; ids are numbered in the order of the spec
function build(spec, u) {
  let n = 1;
  const id = (p) => p + (n++), sids = {}, rids = {};
  const M = {
    v: 1, next: 0,
    ref: Object.assign({ datum: 'RKB', name: '', elev_ft: null, gl_ft: null, water_ft: null, offshore: false }, spec.ref || {}),
    strings: [], openHole: null, surface: spec.surface || null, perfs: [], plugs: [], forms: [], marks: [], lines: [],
    doc: { title: spec.title, no: '', by: '', chk: '', app: '', status: '', notes: [] },
    sheet: { paper: 'A4', land: false, parts: { rows: true, casing: true, lines: true, rock: true, notes: true, checks: true } },
    view: blankView(spec.view), revs: [], asm: [], asmNext: 1, ignore: []
  };
  ['elev_ft', 'gl_ft', 'water_ft'].forEach((k) => { if (M.ref[k] != null) M.ref[k] *= u; });
  spec.strings.forEach((s) => {
    const sid = id('s'), jt = (s.jt || (u === FT ? 40 : 12)) * u, pipe = Object.assign({}, s.pipe, { jt_ft: jt });
    sids[s.ref] = sid;
    const rows = s.rows.map(([kind, len, more]) => {
      const rid = id('r'), m = more || {}, r = { id: rid, kind, name: m.name || NAMES[kind] || kind, len_ft: len * u };
      if (m.ref) rids[m.ref] = rid;
      if (PIPE_KINDS[kind]) {
        const pp = Object.assign({}, pipe, m.pipe || {});
        ['od_in', 'id_in', 'wt_ppf'].forEach((k) => { if (pp[k] != null) r[k] = pp[k]; });
        if (pp.grade) r.grade = pp.grade;
        r.jt_ft = jt; r.count = Math.max(1, Math.round(r.len_ft / jt));
      }
      Object.keys(m).forEach((k) => { if (k !== 'name' && k !== 'ref' && k !== 'pipe') r[k] = m[k]; });
      return r;
    });
    M.strings.push({ id: sid, role: s.role, kind: s.kind, name: s.name, top_ft: (s.top || 0) * u, pipe, hole_in: s.role === 'casing' ? (s.hole || null) : null,
      toc_ft: s.role === 'casing' && s.toc != null ? s.toc * u : null, rows });
  });
  if (spec.openHole) M.openHole = { dia_in: spec.openHole.dia, td_ft: spec.openHole.td * u };
  (spec.perfs || []).forEach((p) => M.perfs.push({ id: id('p'), top_ft: p[0] * u, bot_ft: p[1] * u, spf: p[3] || null, phase: p[4] || null, status: p[2], name: p[5] || '' }));
  (spec.plugs || []).forEach((p) => M.plugs.push({ id: id('k'), kind: p[0], top_ft: p[1] * u, bot_ft: p[2] == null ? null : p[2] * u, name: p[3] || '', note: '' }));
  (spec.forms || []).forEach((f) => M.forms.push({ id: id('f'), name: f[0], top_ft: f[1] * u, bot_ft: f[3] == null ? null : f[3] * u, rock: f[2] || '' }));
  (spec.marks || []).forEach((m) => M.marks.push({ id: id('m'), name: m[0], md_ft: m[1] * u }));
  (spec.lines || []).forEach((l) => M.lines.push({ id: id('l'), kind: l.kind, name: l.name, sid: sids[l.str], toRow: rids[l.to], side: l.side, clamp: l.clamp || 'cross', ch: l.ch || 1 }));
  M.next = n;
  return M;
}

const dual = build({
  title: 'Dual test well D-1', ref: { elev_ft: 95, gl_ft: 70 }, surface: { kind: 'tree', size: '', rating_psi: 5000, note: '' },
  strings: [
    { ref: 'cond', role: 'casing', kind: 'conductor', name: 'Conductor', pipe: P.c20, hole: 26, toc: 0, rows: [['casing', 300]] },
    { ref: 'surf', role: 'casing', kind: 'surface', name: 'Surface casing', pipe: P.c1338, hole: 17.5, toc: 0, rows: [['casing', 2998], ['shoe', 2]] },
    { ref: 'prod', role: 'casing', kind: 'production', name: 'Production casing', pipe: P.c958, hole: 12.25, toc: 6500, rows: [['casing', 9700], ['collar', 2], ['casing', 96], ['shoe', 2]] },
    { ref: 'long', role: 'tubing', kind: 'long', name: 'Long string', pipe: P.t278, jt: 31, rows: [
      ['hanger_tbg', 1], ['tubing', 449], ['sssv', 6, { ref: 'lsv', name: 'Subsurface valve (long)', lenNom: true }], ['tubing', 7744],
      ['packer_dual', 8, { name: 'Dual packer', rating_psi: 5000 }], ['tubing', 482], ['blast', 80, { name: 'Blast joint' }], ['tubing', 520],
      ['packer', 8, { name: 'Lower packer', rating_psi: 5000 }], ['tubing', 62], ['nipple', 2], ['tubing', 31], ['guide', 2]] },
    { ref: 'short', role: 'tubing', kind: 'short', name: 'Short string', pipe: P.t238, jt: 31, rows: [
      ['tubing', 460], ['sssv', 6, { ref: 'ssv', name: 'Subsurface valve (short)', lenNom: true }], ['tubing', 7724], ['seal', 10, { name: 'Seal assembly' }]] }
  ],
  perfs: [[8700, 8760, 'open', 6, 60, 'Upper zone'], [9450, 9520, 'open', 6, 60, 'Lower zone']],
  plugs: [['pbtd', 9700, null, 'PBTD']],
  forms: [['Cap shale', 8500, 'shale'], ['Upper sand', 8680, 'sand'], ['Mid shale', 8800, 'shale'], ['Lower sand', 9420, 'sand'], ['Base shale', 9560, 'shale']],
  lines: [{ kind: 'hyd', name: 'Control line (long)', str: 'long', to: 'lsv', side: 'L' }, { kind: 'hyd', name: 'Control line (short)', str: 'short', to: 'ssv', side: 'R' }]
}, FT);

const test = build({
  title: 'Test string T-1', ref: { elev_ft: 28 }, surface: { kind: 'flowhead', size: '', rating_psi: null, note: '' },
  strings: [
    { ref: 'surf', role: 'casing', kind: 'surface', name: 'Surface casing', pipe: P.c1338, hole: 17.5, toc: 0, rows: [['casing', 898], ['shoe', 2]] },
    { ref: 'prod', role: 'casing', kind: 'intermediate', name: 'Intermediate casing', pipe: P.c958, hole: 12.25, toc: 1800, rows: [['casing', 2598], ['shoe', 2]] },
    { ref: 'liner', role: 'casing', kind: 'liner', name: 'Liner', top: 2450, pipe: P.l7, hole: 8.5, toc: 2450, rows: [['hanger_liner', 3], ['liner', 745], ['shoe', 2]] },
    { ref: 'ts', role: 'tubing', kind: 'work', name: 'Test string', pipe: P.t312, jt: 9.5, rows: [
      ['tubing', 2915], ['jar', 3, { name: 'Hydraulic jar', grp: 'DST tools' }], ['safetyjoint', 1.5, { name: 'Safety joint', grp: 'DST tools' }],
      ['circsub', 1, { name: 'Reversing sub', state: 'closed', grp: 'DST tools' }], ['tester', 3, { name: 'Tester valve', state: 'closed', grp: 'DST tools' }],
      ['carrier', 4, { name: 'Gauge carrier', grp: 'DST tools' }], ['tubing', 9.5], ['packer_ret', 2.5, { name: 'Test packer', state: 'set' }],
      ['shock', 2, { name: 'Shock absorber', grp: 'TCP guns' }], ['debris', 1.5, { name: 'Ported sub', grp: 'TCP guns' }], ['tubing', 102],
      ['firinghead', 5, { name: 'Firing head', grp: 'TCP guns' }], ['tcpgun', 30, { name: 'Perforating guns', grp: 'TCP guns' }], ['bullplug', 0.5, { name: 'Bull plug', grp: 'TCP guns' }]] }
  ],
  perfs: [[3050, 3080, 'planned', 12, 60, 'Test interval']],
  plugs: [['pbtd', 3170, null, 'PBTD']],
  forms: [['Cap shale', 2980, 'shale'], ['Test sand', 3040, 'sand'], ['Base shale', 3110, 'shale']]
}, M_);

const gaslift = build({
  title: 'Gas-lift well G-1', ref: { elev_ft: 110, gl_ft: 80 }, surface: { kind: 'tree', size: '', rating_psi: 5000, note: '' },
  strings: [
    { ref: 'surf', role: 'casing', kind: 'surface', name: 'Surface casing', pipe: P.c1338, hole: 17.5, toc: 0, rows: [['casing', 2498], ['shoe', 2]] },
    { ref: 'prod', role: 'casing', kind: 'production', name: 'Production casing (tapered)', pipe: P.c958, hole: 8.5, toc: 7000, rows: [
      ['casing', 2400, { barrier: 'S' }], ['xover', 2, { topEnd: '9-5/8"', botEnd: '7"' }], ['casing', 8098, { pipe: { od_in: 7, id_in: 6.184, wt_ppf: 29 }, barrier: 'S' }],
      ['collar', 2], ['casing', 80, { pipe: { od_in: 7, id_in: 6.184, wt_ppf: 29 } }], ['shoe', 2]] },
    { ref: 'tbg', role: 'tubing', kind: 'tubing', name: 'Tubing', pipe: P.t312, jt: 31, rows: [
      ['hanger_tbg', 1, { barrier: 'S' }], ['tubing', 499], ['sssv', 6, { ref: 'sv', lenNom: true, barrier: 'P' }], ['tubing', 1994, { barrier: 'P' }],
      ['spm', 8, { name: 'Gas-lift mandrel 1', state: 'dummy' }], ['tubing', 1992], ['spm', 8, { name: 'Gas-lift mandrel 2', state: 'dummy' }], ['tubing', 1492],
      ['spm', 8, { name: 'Gas-lift mandrel 3', state: 'live' }], ['tubing', 992], ['spm', 8, { name: 'Gas-lift mandrel 4 (orifice)', state: 'live' }], ['tubing', 92],
      ['cim', 6, { ref: 'cim', name: 'Chemical injection mandrel' }], ['tubing', 194], ['packer', 8, { rating_psi: 7500, barrier: 'P' }], ['tubing', 62],
      ['gauge', 6, { ref: 'gauge', name: 'Gauge mandrel' }], ['tubing', 31], ['nipple', 2], ['tubing', 31], ['guide', 2]] }
  ],
  perfs: [[9800, 9900, 'open', 6, 60, 'Main zone']],
  plugs: [['pbtd', 10480, null, 'PBTD']],
  forms: [['Reservoir', 9700, 'sand'], ['Shale', 9950, 'shale']],
  lines: [{ kind: 'hyd', name: 'Valve control line', str: 'tbg', to: 'sv', side: 'L' }, { kind: 'chem', name: 'Chemical line', str: 'tbg', to: 'cim', side: 'R', clamp: 'mid' },
    { kind: 'elec', name: 'Gauge cable', str: 'tbg', to: 'gauge', side: 'R', clamp: 'both' }]
}, FT);

const sand = build({
  title: 'Sand-control well S-1', ref: { elev_ft: 32 }, surface: { kind: 'tree', size: '', rating_psi: null, note: '' },
  strings: [
    { ref: 'cond', role: 'casing', kind: 'conductor', name: 'Conductor', pipe: P.c20, hole: 26, toc: 0, rows: [['casing', 60]] },
    { ref: 'surf', role: 'casing', kind: 'surface', name: 'Surface casing', pipe: P.c1338, hole: 17.5, toc: 0, rows: [['casing', 798], ['shoe', 2]] },
    { ref: 'prod', role: 'casing', kind: 'production', name: 'Production casing', pipe: P.c958, hole: 12.25, toc: 1600, rows: [['casing', 2398], ['shoe', 2]] },
    { ref: 'scr', role: 'casing', kind: 'liner', name: 'Screen liner', top: 2350, pipe: P.l512, hole: 8.5, toc: null, rows: [
      ['hanger_liner', 2, { name: 'Packer hanger', state: 'set' }], ['liner', 98, { name: 'Blank pipe' }], ['screen', 120, { name: 'Sand screens' }],
      ['packer_swell', 10, { name: 'Swell packer' }], ['screen', 150, { name: 'Sand screens' }], ['packer_swell', 10, { name: 'Swell packer' }],
      ['screen', 200, { name: 'Sand screens' }], ['liner', 48, { name: 'Blank pipe' }], ['shoe', 1, { name: 'Bull-nose shoe' }]] },
    { ref: 'tbg', role: 'tubing', kind: 'tubing', name: 'Tubing', pipe: P.t412, jt: 12, rows: [
      ['hanger_tbg', 1], ['tubing', 99], ['sssv', 3, { ref: 'sv', lenNom: true }], ['tubing', 2147], ['nipple', 1], ['tubing', 49],
      ['packer', 3, { state: 'set' }], ['tubing', 37], ['seal', 10, { name: 'Seal assembly' }]] }
  ],
  openHole: { dia: 8.5, td: 3000 },
  forms: [['Cap rock', 2380, 'shale'], ['Reservoir sand', 2420, 'sand'], ['Shale break', 2568, 'shale'], ['Lower sand', 2584, 'sand'], ['Base', 2960, 'lime']],
  lines: [{ kind: 'hyd', name: 'Control line', str: 'tbg', to: 'sv', side: 'L' }]
}, M_);

const deviated = build({
  title: 'Deviated well V-1', ref: { elev_ft: 88, gl_ft: 60 }, surface: { kind: 'tree', size: '', rating_psi: null, note: '' }, view: { tvd: true, line2: 'tvd' },
  strings: [
    { ref: 'surf', role: 'casing', kind: 'surface', name: 'Surface casing', pipe: P.c1338, hole: 17.5, toc: 0, rows: [['casing', 1998], ['shoe', 2]] },
    { ref: 'prod', role: 'casing', kind: 'production', name: 'Production casing', pipe: P.c958, hole: 12.25, toc: 5500, rows: [['casing', 7998], ['shoe', 2]] },
    { ref: 'liner', role: 'casing', kind: 'liner', name: 'Liner', top: 7800, pipe: P.l7, hole: 8.5, toc: 7800, rows: [['hanger_liner', 4], ['liner', 4194], ['shoe', 2]] },
    { ref: 'tbg', role: 'tubing', kind: 'tubing', name: 'Tubing', pipe: P.t312, jt: 31, rows: [
      ['hanger_tbg', 1], ['tubing', 599], ['sssv', 6, { ref: 'sv', lenNom: true }], ['tubing', 6894], ['nipple', 2], ['tubing', 98], ['packer', 8],
      ['tubing', 62], ['nipple', 2], ['tubing', 31], ['guide', 2]] }
  ],
  perfs: [[11200, 11400, 'open', 6, 60, 'Zone A']],
  plugs: [['pbtd', 11950, null, 'PBTD']],
  forms: [['Top reservoir', 11000, 'sand']],
  marks: [['Kick-off point', 1500], ['End of build', 4500]],
  lines: [{ kind: 'hyd', name: 'Control line', str: 'tbg', to: 'sv', side: 'L' }]
}, FT);
// survey: vertical to 1,500 ft, 2°/100 ft to 60° at 4,500 ft, then held (azimuth 45°)
const SURVEY = [[0, 0, 45], [1500, 0, 45], [2000, 10, 45], [2500, 20, 45], [3000, 30, 45], [3500, 40, 45], [4000, 50, 45], [4500, 60, 45], [12500, 60, 45]];
// the same trajectory in closed form (minimum curvature of a constant build is a circular arc): the double when WTS_wellbore is absent
function analytic() {
  const k = 2 / 100 * Math.PI / 180, R = 1 / k, a1 = 60 * Math.PI / 180;
  return {
    tvdAt: (md) => (md <= 1500 ? md : (md <= 4500 ? 1500 + R * Math.sin((md - 1500) * k) : 1500 + R * Math.sin(a1) + (md - 4500) * Math.cos(a1))),
    incAt: (md) => (md <= 1500 ? 0 : (md <= 4500 ? (md - 1500) * 2 / 100 : 60))
  };
}
function surveyCtx(E) {
  const W = E && E.win && E.win.WTS_wellbore;
  if (!W || typeof W.surveyMC !== 'function') return analytic();
  const s = W.surveyMC(SURVEY);
  if (!s || !s.ok) return analytic();
  return { tvdAt: (md) => s.at(md).tvd, incAt: (md) => s.at(md).inc };
}

const zones = build({
  title: 'Zones well Z-1', ref: { datum: 'KB', name: 'Rig KB', elev_ft: 45, gl_ft: 20 }, surface: null,
  strings: [
    { ref: 'surf', role: 'casing', kind: 'surface', name: 'Surface casing', pipe: P.c958, hole: 12.25, toc: 0, rows: [['casing', 2998], ['shoe', 2]] },
    { ref: 'prod', role: 'casing', kind: 'production', name: 'Production casing', pipe: P.c7, hole: 8.5, toc: 5000, rows: [['casing', 8918], ['collar', 2], ['casing', 78], ['shoe', 2]] },
    { ref: 'tbg', role: 'tubing', kind: 'tubing', name: 'Tubing', pipe: P.t278, jt: 31, rows: [
      ['hanger_tbg', 1], ['tubing', 5799], ['packer', 6], ['tubing', 62], ['nipple', 2], ['tubing', 31], ['guide', 2]] }
  ],
  perfs: [[6400, 6460, 'open', 6, 60, 'Zone 1'], [6800, 6830, 'squeezed', 4, 90, 'Zone 2'], [7200, 7260, 'planned', 6, 60, 'Zone 3'], [8000, 8040, 'open', 6, 60, 'Zone 4']],
  plugs: [['retainer', 6700, null, 'Cement retainer'], ['cement', 7640, 7700, 'Cement plug'], ['bridge', 7700, null, 'Bridge plug'], ['sand', 8500, 8600, 'Sand fill'],
    ['fish', 8700, 8760, 'Fish (parted tubing)'], ['pbtd', 8920, null, 'PBTD']],
  forms: [['Shale A', 6000, 'shale'], ['Sand 1', 6380, 'sand'], ['Limestone', 6500, 'lime'], ['Sand 2', 6780, 'sand'], ['Dolomite', 6900, 'dolo'], ['Sand 3', 7180, 'sand'],
    ['Salt', 7400, 'salt'], ['Coal seam', 7600, 'coal', 7620], ['Sand 4', 7980, 'sand'], ['Unknown rock', 8200, 'zzz'], ['Basement', 8800, '']],
  marks: [['Top of cement', 5000]]
}, FT);

const esp = build({
  title: 'Pump well P-1', ref: { elev_ft: 12 }, surface: { kind: 'tree', size: '', rating_psi: null, note: '' },
  strings: [
    { ref: 'surf', role: 'casing', kind: 'surface', name: 'Surface casing', pipe: P.c1338, hole: 17.5, toc: 0, rows: [['casing', 498], ['shoe', 2]] },
    { ref: 'prod', role: 'casing', kind: 'production', name: 'Production casing', pipe: P.c958, hole: 12.25, toc: 1200, rows: [['casing', 1998], ['shoe', 2]] },
    { ref: 'tbg', role: 'tubing', kind: 'tubing', name: 'Tubing', pipe: P.t312, jt: 9.5, rows: [
      ['hanger_tbg', 0.5], ['tubing', 1599.5], ['ytool', 2, { name: 'Y-tool', opts: { side: 'R' } }], ['esp_pump', 12, { name: 'Pump' }], ['esp_intake', 1, { name: 'Intake' }],
      ['esp_seal', 4, { name: 'Protector' }], ['esp_motor', 9, { ref: 'mot', name: 'Motor' }], ['esp_sensor', 1, { name: 'Sensor' }]] }
  ],
  perfs: [[1850, 1900, 'open', 6, 60, 'Producing zone']],
  plugs: [['pbtd', 1980, null, 'PBTD']],
  forms: [['Reservoir', 1830, 'sand']],
  lines: [{ kind: 'elec', name: 'Power cable', str: 'tbg', to: 'mot', side: 'L', clamp: 'cross', ch: 3 }]
}, M_);

const subsea = build({
  title: 'Subsea well X-1', ref: { elev_ft: 25, water_ft: 350, offshore: true }, surface: { kind: 'subsea', size: '', rating_psi: null, note: '' },
  strings: [
    { ref: 'cond', role: 'casing', kind: 'conductor', name: 'Conductor', top: 375, pipe: P.c30, hole: 36, toc: 375, rows: [['casing', 75]] },
    { ref: 'surf', role: 'casing', kind: 'surface', name: 'Surface casing', top: 375, pipe: P.c20, hole: 26, toc: 375, rows: [['casing', 523], ['shoe', 2]] },
    { ref: 'int', role: 'casing', kind: 'intermediate', name: 'Intermediate casing', top: 375, pipe: P.c1338, hole: 17.5, toc: 900, rows: [['casing', 1423], ['shoe', 2]] },
    { ref: 'prod', role: 'casing', kind: 'production', name: 'Production casing', top: 375, pipe: P.c958, hole: 12.25, toc: 2200, rows: [['casing', 2623], ['shoe', 2]] },
    { ref: 'tbg', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 375, pipe: P.t412, jt: 12, rows: [
      ['hanger_tbg', 1], ['tubing', 124], ['sssv', 3, { ref: 'sv', lenNom: true }], ['tubing', 2297], ['packer', 3, { pen: '1' }], ['tubing', 37], ['nipple', 1],
      ['tubing', 9], ['guide', 0.5]] }
  ],
  perfs: [[2900, 2950, 'open', 6, 60, 'Reservoir']],
  plugs: [['pbtd', 2980, null, 'PBTD']],
  forms: [['Reservoir', 2880, 'sand']],
  lines: [{ kind: 'hyd', name: 'Control line', str: 'tbg', to: 'sv', side: 'L' }]
}, M_);

function freezeDeep(x) { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.keys(x).forEach((k) => freezeDeep(x[k])); } return x; }

const MODELS = {
  dual: { name: 'dual completion', metric: false, M: dual, ctx: null },
  test: { name: 'cased-hole test string under a flowhead', metric: true, M: test, ctx: null },
  gaslift: { name: 'gas-lift well with control lines', metric: false, M: gaslift, ctx: null },
  sand: { name: 'sand-control completion in open hole', metric: true, M: sand, ctx: null },
  deviated: { name: 'deviated well with a survey', metric: false, M: deviated, ctx: surveyCtx, survey: SURVEY },
  zones: { name: 'formations, every perforation status and every plug kind', metric: false, M: zones, ctx: null },
  esp: { name: 'pump on a Y-tool', metric: true, M: esp, ctx: null },
  subsea: { name: 'subsea well', metric: true, M: subsea, ctx: null }
};
Object.keys(MODELS).forEach((k) => freezeDeep(MODELS[k].M));

// model(key) → a fresh, unfrozen copy of a model
function model(key) { return JSON.parse(JSON.stringify(MODELS[key].M)); }


// ── SVG reading helpers for the lane tests: groups by their start tag, the box of a fragment (rects, lines, circles, polygons, absolute
// path commands, curve control points included), the texts with their boxes (the drawing's own width rule, 0.56 × font size per
// character; the browser check measures the real boxes), and the 300-row speed case ──
// every file the drawing uses in the page (the symbol files and the survey engine included)
const FILES = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '48-calc-wellbore.js', '49-calc-schem-cmd.js', '49-calc-schem-draw.js',
  '49-calc-schem-model.js', '49-calc-schem-sym.js', '49-calc-schem-sym2.js'];

function attrs(s) {
  const a = {};
  for (const m of String(s).matchAll(/([a-zA-Z_:-]+)="([^"]*)"/g)) a[m[1]] = (m[2] !== '' && isFinite(+m[2])) ? +m[2] : m[2];
  return a;
}
// every <g …> whose start tag matches re, with its content up to the matching </g>
function groups(svg, re) {
  const out = [], rx = /<g\b[^>]*>/g;
  let m;
  while ((m = rx.exec(svg))) {
    if (!re.test(m[0])) continue;
    const tag = /<g\b[^>]*>|<\/g>/g;
    tag.lastIndex = rx.lastIndex;
    let depth = 1, t = null;
    while (depth && (t = tag.exec(svg))) depth += t[0] === '</g>' ? -1 : 1;
    out.push({ start: m[0], a: attrs(m[0]), body: svg.slice(m.index, t ? tag.lastIndex : svg.length) });
  }
  return out;
}
function pathPts(d, px, py) {
  const tok = String(d).match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
  let cmd = '', i = 0;
  const num = () => +tok[i++];
  while (i < tok.length) {
    if (/[A-Za-z]/.test(tok[i])) { cmd = tok[i++]; if (cmd === 'Z' || cmd === 'z') continue; }
    if ('MLCQST'.includes(cmd)) { px(num()); py(num()); }
    else if (cmd === 'H') px(num());
    else if (cmd === 'V') py(num());
    else if (cmd === 'A') { const rx = num(), ry = num(); num(); num(); num(); const x = num(), y = num(); px(x - rx); px(x + rx); py(y - ry); py(y + ry); }
    else throw new Error('a relative or unknown path command: ' + cmd);
  }
}
// the box of a fragment (control points of curves included: a box that holds the curve)
function bbox(frag) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const px = (x) => { if (x < x0) x0 = x; if (x > x1) x1 = x; }, py = (y) => { if (y < y0) y0 = y; if (y > y1) y1 = y; };
  for (const m of frag.matchAll(/<rect\b([^>]*)>/g)) { const a = attrs(m[1]); px(a.x); px(a.x + a.width); py(a.y); py(a.y + a.height); }
  for (const m of frag.matchAll(/<line\b([^>]*)>/g)) { const a = attrs(m[1]); px(a.x1); px(a.x2); py(a.y1); py(a.y2); }
  for (const m of frag.matchAll(/<circle\b([^>]*)>/g)) { const a = attrs(m[1]); px(a.cx - a.r); px(a.cx + a.r); py(a.cy - a.r); py(a.cy + a.r); }
  for (const m of frag.matchAll(/<ellipse\b([^>]*)>/g)) { const a = attrs(m[1]); px(a.cx - a.rx); px(a.cx + a.rx); py(a.cy - a.ry); py(a.cy + a.ry); }
  for (const m of frag.matchAll(/<(?:polygon|polyline)\b[^>]*\bpoints="([^"]*)"/g)) {
    const v = m[1].trim().split(/[\s,]+/).map(Number);
    for (let i = 0; i + 1 < v.length; i += 2) { px(v[i]); py(v[i + 1]); }
  }
  for (const m of frag.matchAll(/<path\b[^>]*\sd="([^"]*)"/g)) pathPts(m[1], px, py);
  return { x0, x1, y0, y1 };
}
const unesc = (t) => t.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// the texts of a fragment with their boxes (font size from the text, else fs0; anchor start | middle | end)
function texts(frag, fs0) {
  return [...frag.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map((m) => {
    const a = attrs(m[1]), t = unesc(m[2]), f = typeof a['font-size'] === 'number' ? a['font-size'] : fs0, w = t.length * f * 0.56;
    const x0 = a['text-anchor'] === 'end' ? a.x - w : (a['text-anchor'] === 'middle' ? a.x - w / 2 : a.x);
    return { t, x: a.x, y: a.y, f, box: { x0, x1: x0 + w, y0: a.y - f * 0.82, y1: a.y + 2 } };
  });
}
const overlap = (a, b, pad) => a.x0 < b.x1 - (pad || 0) && a.x1 > b.x0 + (pad || 0) && a.y0 < b.y1 - (pad || 0) && a.y1 > b.y0 + (pad || 0);
const rootSize = (svg) => { const a = attrs(svg.slice(0, svg.indexOf('>'))); return { w: a.width, h: a.height, fs: a['font-size'] }; };

// a 300-row string (150 tools): the speed case of the plan (300 rows in under 60 ms)
function bigString(nTools) {
  const rows = []; let id = 2;
  for (let i = 0; i < nTools; i++) {
    rows.push({ id: 'r' + (id++), kind: 'tubing', name: 'Tubing', len_ft: 94, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, jt_ft: 31, count: 3 });
    rows.push({ id: 'r' + (id++), kind: ['packer', 'nipple', 'sleeve', 'sssv', 'pup', 'xover', 'spm', 'guide'][i % 8], name: 'Tool ' + (i + 1), len_ft: 6 });
  }
  return { v: 1, next: id, strings: [
    { id: 's1', role: 'casing', kind: 'production', name: 'Production casing', top_ft: 0, pipe: { kind: 'casing', od_in: 9.625, id_in: 8.681, wt_ppf: 47, grade: '', conn: '', jt_ft: 40 }, hole_in: 12.25, toc_ft: 3000,
      rows: [{ id: 'r1', kind: 'casing', name: 'Casing', len_ft: nTools * 100 + 500, od_in: 9.625, id_in: 8.681, wt_ppf: 47, jt_ft: 40 }] },
    { id: 's9', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: '', conn: '', jt_ft: 31 }, hole_in: null, toc_ft: null, rows }],
  openHole: null, perfs: [], plugs: [], forms: [], marks: [], lines: [], view: { labels: 'tools', line2: 'md', shoes: true, marks: true, rock: true, scale: 'fit', barriers: false, theme: 'auto' } };
}

module.exports = { MODELS, model, SURVEY, analytic, surveyCtx, P, FILES, attrs, groups, bbox, pathPts, texts, overlap, rootSize, unesc, bigString };
