// prism-build/tests/_schem-tv.js — lane TV (True view) test models for the Well Schematic Builder (docs/WELL-SCHEMATIC-PLAN.md 17.3, 18).
// Plain models in field units. Pipe sizes are rows of WTS_tubulars (plan D7); depths, tool lengths and surveys are neutral example input.
//
//   env(o)        a bare vm context with the schematic files, the symbols, the wellbore engine and this lane's file (o as _schem-env engines)
//   ANALYTIC      ctx doubles written from geometry, not from the survey code: vertical, slant45, quarter (circle), turning
//   MODELS        {name, metric, M, survey: [[md, inc, azi]]}: vertical, slant, sshape, horizontal, pasthz, wander, dual, notubing, short, offshore
//   withSurvey(M, rows)   a copy of the model with M.survey
//   big(n)        a slant well with n rows in its tubing
'use strict';

const fs = require('fs');
const path = require('path');
const { engines, plain } = require('./_schem-env.js');
const FX = require('./_schem-shapes.js');

const BASE = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '48-calc-wellbore.js', '49-calc-schem-checks.js', '49-calc-schem-draw.js', '49-calc-schem-model.js', '49-calc-schem-sym.js', '49-calc-schem-sym2.js', '49-calc-schem-true.js'];
const env = (o) => engines(Object.assign({ files: BASE }, o || {}));

const P = {
  c20: { kind: 'casing', od_in: 20, id_in: 19.124 }, c1338: { kind: 'casing', od_in: 13.375, id_in: 12.415 }, c958: { kind: 'casing', od_in: 9.625, id_in: 8.681 },
  l7: { kind: 'liner', od_in: 7, id_in: 6.184 }, l412: { kind: 'liner', od_in: 4.5, id_in: 3.958 }, t312: { kind: 'tubing', od_in: 3.5, id_in: 2.992 },
  t278: { kind: 'tubing', od_in: 2.875, id_in: 2.441 }, t238: { kind: 'tubing', od_in: 2.375, id_in: 1.995 }
};
const PIPE = { tubing: 1, casing: 1, liner: 1 };
// build(title, u, strings, extra): lengths and depths in the unit u (feet per unit); strings [role, kind, name, pipe, top, hole, toc, rows [[kind, len, name, more]]]
function build(title, u, strings, x) {
  let k = 1; const M = plain(FX.FIX.wellA); x = x || {};
  M.doc.title = title; M.strings = []; M.perfs = []; M.plugs = []; M.forms = []; M.marks = []; M.lines = []; M.openHole = null; M.surface = x.surface || null;
  M.ref = Object.assign({ datum: 'RKB', name: '', elev_ft: null, gl_ft: null, water_ft: null, offshore: false }, x.ref || {});
  ['elev_ft', 'gl_ft', 'water_ft'].forEach((q) => { if (M.ref[q] != null) M.ref[q] *= u; });
  strings.forEach(([role, kind, name, pipe, top, hole, toc, rows]) => {
    const sid = 's' + (k++);
    M.strings.push({ id: sid, role, kind, name, top_ft: top * u, pipe: Object.assign({ wt_ppf: null, grade: 'L80', conn: '', jt_ft: 40 }, pipe), hole_in: hole, toc_ft: toc == null ? null : toc * u,
      rows: rows.map(([rk, len, nm, more]) => Object.assign({ id: 'r' + (k++), kind: rk, name: nm || (rk[0].toUpperCase() + rk.slice(1)), len_ft: len * u }, PIPE[rk] ? { od_in: pipe.od_in, id_in: pipe.id_in } : {}, more || {})) });
  });
  if (x.oh) M.openHole = { dia_in: x.oh[0], td_ft: x.oh[1] * u };
  (x.perfs || []).forEach((p) => M.perfs.push({ id: 'p' + (k++), top_ft: p[0] * u, bot_ft: p[1] * u, spf: 6, phase: 60, status: p[2] || 'open', name: p[3] || '' }));
  (x.plugs || []).forEach((p) => M.plugs.push({ id: 'k' + (k++), kind: p[0], top_ft: p[1] * u, bot_ft: p[2] == null ? null : p[2] * u, name: p[3] || '', note: '' }));
  (x.forms || []).forEach((f) => M.forms.push({ id: 'f' + (k++), name: f[0], top_ft: f[1] * u, bot_ft: null, rock: f[2] || '' }));
  (x.marks || []).forEach((m) => M.marks.push({ id: 'm' + (k++), name: m[0], md_ft: m[1] * u }));
  (x.lines || []).forEach((l) => { const S = M.strings.filter((s) => s.name === l[1])[0]; M.lines.push({ id: 'l' + (k++), kind: l[0], name: l[3] || '', sid: S.id, toRow: S.rows.filter((r) => r.kind === l[2])[0].id, side: 'L', clamp: 'cross', ch: 1 }); });
  M.next = k;
  return M;
}
const tub = (len, tools) => ['tubing', 'tubing', 'Tubing', P.t312, 0, null, null, [['hanger_tbg', 1, 'Tubing hanger'], ['tubing', 449], ['sssv', 6, 'Subsurface valve'], ['tubing', len - 456]].concat(tools)];
const pack = [['sleeve', 4, 'Sliding sleeve'], ['tubing', 62], ['packer', 6, 'Production packer', { rating_psi: 5000 }], ['tubing', 93], ['nipple', 2, 'Landing nipple'], ['tubing', 31], ['guide', 2, 'Wireline entry guide']];
const cas = (kind, name, pipe, top, hole, toc, len) => ['casing', kind, name, pipe, top, hole, toc, [[kind === 'liner' ? 'liner' : 'casing', len - 2], ['shoe', 2, 'Float shoe']]];

const MODELS = {
  vertical: { name: 'Vertical, no survey', M: plain(FX.FIX.wellA) },
  slant: { name: 'Build and hold 45°', M: build('Example well C-1', 1, [cas('conductor', 'Conductor', P.c20, 0, 26, 0, 300), cas('surface', 'Surface casing', P.c1338, 0, 17.5, 0, 2500), cas('production', 'Production casing', P.c958, 0, 12.25, 5200, 8200),
    cas('liner', 'Liner', P.l7, 7900, 8.5, 7900, 2500), tub(7700, pack)], { surface: { kind: 'tree', size: '', rating_psi: 5000, note: '' }, ref: { elev_ft: 85, gl_ft: 60 }, perfs: [[9850, 9960, 'open', 'Main zone']], plugs: [['pbtd', 10250, null, 'PBTD']],
    forms: [['Upper shale', 3000, 'shale'], ['Tight lime', 6500, 'limestone'], ['Cap shale', 9300, 'shale'], ['Main sand', 9800, 'sand']], marks: [['Liner top', 7900]], lines: [['hyd', 'Tubing', 'sssv', 'Control line']] }),
    survey: [[0, 0, 0], [2000, 0, 0], [3500, 45, 60], [10400, 45, 60]] },
  sshape: { name: 'S-shape', metric: true, M: build('Example well S-3', 1 / 0.3048, [cas('conductor', 'Conductor', P.c20, 0, 26, 0, 90), cas('surface', 'Surface casing', P.c1338, 0, 17.5, 0, 900), cas('production', 'Production casing', P.c958, 0, 12.25, 1500, 2900),
    cas('liner', 'Liner', P.l7, 2800, 8.5, 2800, 700), ['tubing', 'tubing', 'Tubing', P.t312, 0, null, null, [['tubing', 150], ['sssv', 2, 'Subsurface valve'], ['tubing', 1000], ['spm', 2.5, 'Gas-lift mandrel 1'], ['tubing', 700], ['spm', 2.5, 'Gas-lift mandrel 2'], ['tubing', 500], ['spm', 2.5, 'Gas-lift mandrel 3'], ['tubing', 340], ['gauge', 2, 'Gauge mandrel'], ['tubing', 20], ['packer', 2, 'Production packer'], ['tubing', 30], ['nipple', 0.5, 'Landing nipple'], ['guide', 0.5, 'Wireline entry guide']]]],
    { ref: { elev_ft: 26 }, perfs: [[3320, 3360, 'open', 'Zone 1'], [3400, 3430, 'planned', 'Zone 2']], forms: [['Marl', 1000, 'marl'], ['Shale', 2200, 'shale'], ['Reservoir', 3300, 'sand']] }),
    survey: [[0, 0, 0], [500, 0, 0], [1300, 40, 130], [2100, 40, 130], [2900, 5, 130], [3500, 5, 130]].map((r) => [r[0] / 0.3048, r[1], r[2]]) },
  horizontal: { name: 'Horizontal, long lateral', M: build('Example well H-7', 1, [cas('conductor', 'Conductor', P.c20, 0, 26, 0, 300), cas('surface', 'Surface casing', P.c1338, 0, 17.5, 0, 2800), cas('production', 'Production casing', P.c958, 0, 12.25, 4500, 8900),
    ['casing', 'liner', 'Lateral liner', P.l412, 8600, 8.5, null, [['hanger_liner', 8, 'Liner hanger'], ['liner', 700]].concat(...[1, 2, 3, 4, 5, 6].map(() => [['packer_swell', 12, 'Swell packer'], ['liner', 380], ['fracsleeve', 4, 'Stimulation sleeve'], ['liner', 400]]), [['liner', 200], ['shoe', 2, 'Float shoe']])], tub(8200, pack)],
    { surface: { kind: 'tree', size: '', rating_psi: 10000, note: '' }, oh: [8.5, 14400], forms: [['Upper shale', 3500, 'shale'], ['Marker lime', 6800, 'limestone'], ['Cap shale', 8000, 'shale'], ['Target sand', 8700, 'sand']], lines: [['hyd', 'Tubing', 'sssv', 'Control line']] }),
    survey: [[0, 0, 0], [7000, 0, 0], [8900, 90, 215], [14400, 90, 215]] },
  pasthz: { name: 'Past horizontal', M: build('Example well U-2', 1, [cas('surface', 'Surface casing', P.c1338, 0, 17.5, 0, 1200), cas('production', 'Production casing', P.c958, 0, 12.25, 1500, 4300), tub(3300, pack)],
    { oh: [8.5, 7600], forms: [['Shale', 1500, 'shale'], ['Heavy-oil sand', 4000, 'sand']], marks: [['Water contact', 5200]] }), survey: [[0, 0, 0], [1600, 0, 90], [4300, 88, 90], [4900, 97, 90], [7600, 97, 90]] },
  wander: { name: 'Near vertical, small wander', M: plain(FX.FIX.wellA), survey: Array.from({ length: 21 }, (_, i) => [i * 500, i ? 0.6 + 0.9 * Math.abs(Math.sin(i * 1.3)) : 0, (i * 47) % 360]) },
  dual: { name: 'Dual strings', M: build('Example well D-1', 1, [cas('surface', 'Surface casing', P.c1338, 0, 17.5, 0, 3000), cas('production', 'Production casing', P.c958, 0, 12.25, 6500, 9800),
    ['tubing', 'long', 'Long string', P.t278, 0, null, null, [['tubing', 450], ['sssv', 6, 'Subsurface valve (long)'], ['tubing', 7744], ['packer_dual', 8, 'Dual packer'], ['tubing', 1082], ['packer', 8, 'Lower packer'], ['tubing', 62], ['nipple', 2, 'Landing nipple'], ['guide', 2, 'Wireline entry guide']]],
    ['tubing', 'short', 'Short string', P.t238, 0, null, null, [['tubing', 460], ['sssv', 6, 'Subsurface valve (short)'], ['tubing', 7730], ['seal', 10, 'Seal assembly']]]],
    { perfs: [[8700, 8760, 'open', 'Upper zone'], [9450, 9520, 'open', 'Lower zone']], plugs: [['pbtd', 9700, null, 'PBTD']], forms: [['Upper sand', 8650, 'sand'], ['Lower sand', 9400, 'sand']] }),
    survey: [[0, 0, 0], [1500, 0, 0], [3000, 30, 310], [9800, 30, 310]] },
  notubing: { name: 'No tubing, open hole', M: build('Example well N-4', 1, [cas('conductor', 'Conductor', P.c20, 0, 26, 0, 200), cas('surface', 'Surface casing', P.c1338, 0, 17.5, 0, 2000), cas('intermediate', 'Intermediate casing', P.c958, 0, 12.25, 3000, 6200)],
    { oh: [8.5, 8400], plugs: [['cement', 8000, 8300, 'Cement plug']], forms: [['Shale', 2500, 'shale'], ['Objective', 7600, 'sand']] }), survey: [[0, 0, 0], [2500, 0, 0], [4500, 60, 20], [6200, 60, 20], [8400, 60, 100]] },
  short: { name: 'Survey ends above the bottom', M: plain(FX.FIX.wellB), metric: true, survey: [[0, 0, 0], [800, 0, 0], [1700, 35, 75], [2400, 35, 75]].map((r) => [r[0] / 0.3048, r[1], r[2]]) },
  offshore: { name: 'Offshore, subsea', metric: true, M: build('Example well O-5', 1 / 0.3048, [cas('conductor', 'Conductor', P.c20, 145, 26, 145, 80), cas('surface', 'Surface casing', P.c1338, 145, 17.5, 145, 900), cas('production', 'Production casing', P.c958, 145, 12.25, 1600, 2700),
    ['tubing', 'tubing', 'Tubing', P.t312, 145, null, null, [['hanger_tbg', 1, 'Tubing hanger'], ['tubing', 200], ['sssv', 2, 'Subsurface valve'], ['tubing', 2200], ['packer', 2, 'Production packer'], ['tubing', 20], ['guide', 1, 'Wireline entry guide']]]],
    { ref: { elev_ft: 25, water_ft: 120, offshore: true }, surface: { kind: 'subsea', size: '', rating_psi: null, note: '' }, perfs: [[2700, 2760, 'open', 'Reservoir']], forms: [['Reservoir', 2680, 'sand']] }),
    survey: [[0, 0, 0], [700, 0, 0], [1700, 55, 280], [2900, 55, 280]].map((r) => [r[0] / 0.3048, r[1], r[2]]) }
};
Object.keys(MODELS).forEach((k) => { const m = MODELS[k]; if (m.survey) m.M.survey = { rows: m.survey.map((r) => ({ md_ft: r[0], inc_deg: r[1], azi_deg: r[2] })), source: 'typed' }; });
function withSurvey(M, rows) { const c = plain(M); c.survey = rows ? { rows: rows.map((r) => ({ md_ft: r[0], inc_deg: r[1], azi_deg: r[2] })), source: 'typed' } : null; return c; }

// known answers, from geometry
const D = Math.PI / 180, R = 3000;                                            // R = the radius of the quarter circle, ft
const ANALYTIC = {
  vertical: { path: { at: (md) => ({ tvd: md, n: 0, e: 0, inc: 0, azi: 0 }) } },
  slant45: { path: { at: (md) => ({ tvd: md * Math.SQRT1_2, n: 0, e: md * Math.SQRT1_2, inc: 45, azi: 90 }) } },
  quarter: { R, L: R * Math.PI / 2, path: { at: (md) => { const a = Math.min(md / R, Math.PI / 2), t = Math.max(0, md - R * Math.PI / 2); return { tvd: R * Math.sin(a), n: R * (1 - Math.cos(a)) + t, e: 0, inc: a / D, azi: 0 }; } } },
  // horizontal circle to the right of due south at constant inclination 60: the coordinate along an azimuth of 0 goes negative first
  turning: { path: { at: (md) => { const s = md * Math.sin(60 * D), r = 4000, t = Math.PI + s / r; return { tvd: md * 0.5, n: r * (Math.sin(t) - Math.sin(Math.PI)), e: r * (Math.cos(Math.PI) - Math.cos(t)), inc: 60, azi: ((t / D) % 360 + 360) % 360 }; } } }
};
function big(count) {
  const rows = [], kinds = ['packer', 'nipple', 'sleeve', 'sssv', 'pup', 'xover', 'spm', 'guide'];
  for (let i = 0; i < count / 2; i++) rows.push(['tubing', 60], [kinds[i % 8], 6, 'Tool ' + (i + 1)]);
  return build('Big', 1, [cas('surface', 'Surface casing', P.c1338, 0, 17.5, 0, 2000), cas('production', 'Production casing', P.c958, 0, 12.25, 4000, count * 33 + 300), ['tubing', 'tubing', 'Tubing', P.t312, 0, null, null, rows]], {});
}
module.exports = { env, BASE, MODELS, ANALYTIC, withSurvey, build, big, P };
