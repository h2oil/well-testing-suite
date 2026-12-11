// prism-build/tests/_v54-plan-double.js — lane 5.4/L2 contract double of the 5.4/L1 engine WTS_wp_plan and of the 5.4/L1 well-model
// additions (docs/V5X-PLAN.md section 5.4 §3.1, §3.2, §3.5; Wave-0 correction W0-C7: "the double must cover the model side too").
//
// 5.4/L2 calls the engine and the model only through the frozen contract; on the lane branch 49-calc-wp-plan.js is still the Wave-0 stub and
// 49-calc-wp-model.js has no 'plan' key (lane 5.4/L1 builds both in parallel). The 5.4/L2 tests load this double in place of the stub
// (sourceOverrides) ONLY while the shipped file is the stub, and the model patch ONLY while the shipped model has no 'plan' in TABLE_KEYS;
// once 5.4/L1 is merged, overrides() returns nothing and the same tests run on the real engine and model. The tests assert only frozen
// fields (§3.2 design: legs[].md0 / md1 / inc1 / azi1 / tvd1 / n1 / e1 / dls, rows, keyRows, targets[].inside, checks[].code, tdMd, tdTvd;
// adoptRows rows; §3.5 toDfitSurvey rows / datum / NO_SURVEY) and fixture values (PL-F1, PL-F3, PL-F6), which hold on both.
//   engine: every position through the shipped WTS_wellbore.surveyMC (rows) and the minimum-curvature step ΔP = (L/2)·RF·(t0 + t1) (exact on an
//   arc); hold / curve (toolface or end angles) / toTarget (§3.2 solveTangent) / sTarget (solveTangent2, start in the target's vertical plane);
//   rule T1 (fromSurveyMd: the survey rows above the tie, the station at the tie from surveyMC(...).at(m), then the plan rows); checks DLS_OVER,
//   DLS_EQUIP, TARGET_MISSED, TARGET_INSIDE_TURN, NOT_IN_PLANE, TVD_UNREACHED, TIE_BELOW_SURVEY. offsets / separation: centre-to-centre only
//   (uncertainty answers DOUBLE). Not the L1 engine: no performance claims, no uncertainty arithmetic.
//   model: the shipped 49-calc-wp-model.js text with six additive edits (TABLE_KEYS + 'plan', SCALARS wp_pl_* → planOpts.*, DEFAULTS.planOpts,
//   validate keeps an object plan ≤ 16 kB, read sets M.plan only when the record has it (W0-C4), toDfitSurvey).
'use strict';
const fs = require('fs');
const path = require('path');

const ENGINE = `(function () {
  'use strict';
  var G = window, D = Math.PI / 180;
  function fin(x) { return typeof x === 'number' && isFinite(x); }
  function num(x) { var v = typeof x === 'number' ? x : parseFloat(x); return fin(v) ? v : null; }
  function tan(i, a) { return [Math.sin(i * D) * Math.cos(a * D), Math.sin(i * D) * Math.sin(a * D), Math.cos(i * D)]; }
  function ang(t) { var h = Math.sqrt(t[0] * t[0] + t[1] * t[1]), i = Math.atan2(h, t[2]) / D, a = h < 1e-12 ? null : Math.atan2(t[1], t[0]) / D; if (a !== null && a < 0) a += 360; return { inc: i, azi: a }; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function add(a, b, s) { return [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function nrm(a) { return Math.sqrt(dot(a, a)); }
  function unit(a) { var n = nrm(a); return n > 0 ? [a[0] / n, a[1] / n, a[2] / n] : a; }
  function beta(t0, t1) { return Math.acos(Math.max(-1, Math.min(1, dot(t0, t1)))); }
  function step(P, t0, t1, L) { var b = beta(t0, t1), rf = b < 1e-9 ? 1 : (2 / b) * Math.tan(b / 2); return add(P, add(t0, t1, 1), 0.5 * L * rf); }
  function slerp(t0, t1, f) { var b = beta(t0, t1); if (b < 1e-9) return t0.slice(); var s = Math.sin(b); return unit(add(t0.map(function (x) { return x * Math.sin((1 - f) * b) / s; }), t1, Math.sin(f * b) / s)); }
  function Rof(dls) { return 18000 / (Math.PI * dls); }
  function W(code, msg, sev) { return { code: code, msg: msg, sev: sev || 'warn' }; }
  function hl(inc, azi) { return { h: [Math.cos(inc * D) * Math.cos(azi * D), Math.cos(inc * D) * Math.sin(azi * D), -Math.sin(inc * D)], l: [-Math.sin(azi * D), Math.cos(azi * D), 0] }; }
  function toolfaceStep(inc, azi, tf, dogleg) {
    var t0 = tan(inc, azi), dir;
    if (inc < 0.5) dir = [Math.cos(tf * D), Math.sin(tf * D), 0];
    else { var q = hl(inc, azi); dir = add(q.h.map(function (x) { return x * Math.cos(tf * D); }), q.l, Math.sin(tf * D)); }
    var b = dogleg * D, t1 = unit(add(t0.map(function (x) { return x * Math.cos(b); }), dir, Math.sin(b))), a = ang(t1);
    return { ok: true, inc: a.inc, azi: a.azi == null ? azi : a.azi };
  }
  function solveTangent(a, b, R) {
    var L2 = (b - R) * (b - R) + a * a - R * R;
    if (L2 < 0) return { ok: false, code: 'TARGET_INSIDE_TURN', dlsMin: 18000 * 2 * b / (Math.PI * (a * a + b * b)), errors: ['target inside the turn'], warnings: [] };
    var L = Math.sqrt(L2), g = Math.atan2(b - R, a); return { ok: true, L: L, gamma: g, theta: g + Math.atan2(R, L) };
  }
  function solveTangent2(v, R1, R2) {
    var Rs = R1 + R2, L2 = v[0] * v[0] + v[1] * v[1] - Rs * Rs;
    if (L2 < 0) return { ok: false, code: 'TARGET_INSIDE_TURN', errors: ['target inside the turns'], warnings: [] };
    var L = Math.sqrt(L2), g = Math.atan2(v[0], v[1]); return { ok: true, L: L, gamma: g, theta: g + Math.atan2(Rs, L) };
  }
  function mcOf(rows) { var B = G.WTS_wellbore; return B && typeof B.surveyMC === 'function' ? B.surveyMC(rows) : { ok: false }; }
  function closest(pts, T) {
    var best = { d: Infinity, md: null };
    for (var i = 0; i + 1 < pts.length; i++) {
      var A = [pts[i].n, pts[i].e, pts[i].tvd], B = [pts[i + 1].n, pts[i + 1].e, pts[i + 1].tvd], AB = sub(B, A), L2 = dot(AB, AB);
      var f = L2 > 0 ? Math.max(0, Math.min(1, dot(sub(T, A), AB) / L2)) : 0, Q = add(A, AB, f), d = nrm(sub(T, Q));
      if (d < best.d) best = { d: d, md: pts[i].md + f * (pts[i + 1].md - pts[i].md) };
    }
    if (pts.length === 1) best = { d: nrm(sub(T, [pts[0].n, pts[0].e, pts[0].tvd])), md: pts[0].md };
    return best;
  }
  function design(plan, o) {
    o = o || {}; plan = plan || {};
    var errors = [], warnings = [], checks = [], legsOut = [], segs = [];
    var stepFt = num(o.step) > 0 ? num(o.step) : 100, dlsMax = num(o.dlsMax) > 0 ? num(o.dlsMax) : 10, dlsEq = num(o.dlsEquip);
    var tgt = {}; (plan.targets || []).forEach(function (t) { if (t && t.id) tgt[t.id] = t; });
    var tie = plan.tie || { md: 0, inc: 0, azi: 0 }, pre = [], md, P, t, inc, azi;
    if (tie.fromSurveyMd != null) {
      var m = num(tie.fromSurveyMd), sv = (o.survey || []).filter(function (r) { return Array.isArray(r) && r.length >= 3; }), S = sv.length ? mcOf(sv) : { ok: false };
      if (!S.ok || !fin(m) || m > S.tdMd + 1e-6) { checks.push({ code: 'TIE_BELOW_SURVEY', md0: m, md1: m, value: m, limit: S.ok ? S.tdMd : null, sev: 'fail' }); return { ok: false, errors: ['TIE_BELOW_SURVEY'], warnings: warnings, checks: checks, legs: [], rows: [], keyRows: [], targets: [] }; }
      var st = S.at(m); pre = sv.filter(function (r) { return r[0] < m - 1e-9; }).map(function (r) { return r.slice(0, 3); });
      md = m; inc = st.inc; azi = st.azi; P = [st.n, st.e, st.tvd];
    } else { md = num(tie.md) || 0; inc = num(tie.inc) || 0; azi = num(tie.azi) || 0; P = [0, 0, 0]; }
    t = tan(inc, azi);
    var startRow = [md, inc, azi], stop = false;
    function seg(type, t1, L, dls, extra) {
      if (!(L > 1e-9)) return;
      var a1 = ang(t1), P1 = step(P, t, t1, L), b = beta(t, t1) / D, q = hl(inc, azi), dir = sub(t1, t.map(function (x) { return x * Math.cos(b * D); })), tf = null;
      if (b > 1e-9) tf = inc < 0.5 ? Math.atan2(dir[1], dir[0]) / D : Math.atan2(dot(dir, q.l), dot(dir, q.h)) / D;
      var s = { i: legsOut.length, type: type, md0: md, md1: md + L, len: L, inc0: inc, azi0: azi, inc1: a1.inc, azi1: a1.azi == null ? azi : a1.azi, dogleg: b, dls: b / L * 100, tf: tf, tvd1: P1[2], n1: P1[0], e1: P1[1], t0: t, t1: t1 };
      if (extra) Object.keys(extra).forEach(function (k) { s[k] = extra[k]; });
      segs.push(s); md += L; P = P1; t = t1; inc = s.inc1; azi = s.azi1;
    }
    (plan.legs || []).forEach(function (lg, li) {
      if (stop || !lg) return;
      var dls = num(lg.dls);
      if (lg.type === 'hold') {
        var L = num(lg.len);
        if (L == null && num(lg.toMd) != null) L = num(lg.toMd) - md;
        if (L == null && num(lg.toTvd) != null) { if (t[2] < 1e-9 || (num(lg.toTvd) - P[2]) / t[2] < 0) { checks.push({ code: 'TVD_UNREACHED', md0: md, md1: md, value: num(lg.toTvd), limit: P[2], sev: 'fail' }); stop = true; return; } L = (num(lg.toTvd) - P[2]) / t[2]; }
        seg('hold', t, L || 0, 0, { leg: li });
      } else if (lg.type === 'curve' && dls > 0) {
        if (num(lg.toInc) != null) { var t1 = tan(num(lg.toInc), num(lg.toAzi) != null ? num(lg.toAzi) : azi); seg('curve', t1, beta(t, t1) / D / dls * 100, dls, { leg: li }); }
        else { var ln = num(lg.len) || 0, r = toolfaceStep(inc, azi, num(lg.tf) || 0, dls * ln / 100); seg('curve', tan(r.inc, r.azi), ln, dls, { leg: li }); }
      } else if (lg.type === 'toTarget' && dls > 0) {
        var T = tgt[lg.target]; if (!T) { errors.push('NO_TARGET'); stop = true; return; }
        var d = sub([T.n_ft, T.e_ft, T.tvd_ft], P), a = dot(d, t), w = add(d, t, -a), b = nrm(w), R = Rof(dls);
        if (b < 1e-9) { seg('hold', t, a, 0, { leg: li, target: T.id }); return; }
        var n = w.map(function (x) { return x / b; }), so = solveTangent(a, b, R);
        if (!so.ok) { checks.push({ code: 'TARGET_INSIDE_TURN', md0: md, md1: md, value: so.dlsMin, limit: dls, sev: 'fail', target: T.id }); stop = true; return; }
        seg('curve', unit(add(t.map(function (x) { return x * Math.cos(so.theta); }), n, Math.sin(so.theta))), so.theta * R, dls, { leg: li, target: T.id });
        seg('hold', t, so.L, 0, { leg: li, target: T.id });
      } else if (lg.type === 'sTarget' && dls > 0 && num(lg.dropDls) > 0) {
        var T2 = tgt[lg.target]; if (!T2) { errors.push('NO_TARGET'); stop = true; return; }
        var Az = Math.atan2(T2.e_ft - P[1], T2.n_ft - P[0]) / D, u = [Math.cos(Az * D), Math.sin(Az * D)];
        var dAz = Math.abs(((azi - Az) % 360 + 540) % 360 - 180);
        if (inc > 0.5 && dAz > 0.5) { checks.push({ code: 'NOT_IN_PLANE', md0: md, md1: md, value: dAz, limit: 0.5, sev: 'fail', target: T2.id }); stop = true; return; }
        var R1 = Rof(dls), R2 = Rof(num(lg.dropDls)), ie = (num(lg.incEnd) || 0) * D, i0 = inc * D;
        var H = (T2.n_ft - P[0]) * u[0] + (T2.e_ft - P[1]) * u[1], C1 = [R1 * Math.cos(i0), P[2] - R1 * Math.sin(i0)], C2 = [H - R2 * Math.cos(ie), T2.tvd_ft + R2 * Math.sin(ie)];
        var s2 = solveTangent2([C2[0] - C1[0], C2[1] - C1[1]], R1, R2);
        if (!s2.ok) { checks.push({ code: 'TARGET_INSIDE_TURN', md0: md, md1: md, value: null, limit: dls, sev: 'fail', target: T2.id }); stop = true; return; }
        var tv = function (i) { return [Math.sin(i) * u[0], Math.sin(i) * u[1], Math.cos(i)]; };
        seg('curve', tv(s2.theta), (s2.theta - i0) * R1, dls, { leg: li, target: T2.id });
        seg('hold', t, s2.L, 0, { leg: li, target: T2.id });
        seg('curve', tv(ie), (s2.theta - ie) * R2, num(lg.dropDls), { leg: li, target: T2.id });
      } else warnings.push(W('BAD_LEG', 'leg ' + (li + 1) + ' skipped'));
    });
    var keyRows = [startRow].concat(segs.map(function (s) { return [s.md1, s.inc1, s.azi1]; })), rows = [startRow];
    segs.forEach(function (s) {
      var n = Math.max(1, Math.ceil(s.len / stepFt - 1e-9));
      for (var k = 1; k <= n; k++) { var f = k / n, tt = slerp(s.t0, s.t1, f), aa = ang(tt); rows.push([s.md0 + f * s.len, aa.inc, aa.azi == null ? s.azi1 : aa.azi]); }
    });
    var full = pre.concat(rows), mc = mcOf(full);
    var vsAzi = num(o.vsAzi), tl = (plan.targets || []).filter(function (x) { return x && fin(x.n_ft) && fin(x.e_ft); });
    if (vsAzi == null && tl.length) vsAzi = Math.atan2(tl[tl.length - 1].e_ft, tl[tl.length - 1].n_ft) / D;
    if (vsAzi == null) vsAzi = segs.length ? Math.atan2(segs[segs.length - 1].e1, segs[segs.length - 1].n1) / D : 0;
    var maxDls = 0;
    segs.forEach(function (s) {
      s.vs1 = s.n1 * Math.cos(vsAzi * D) + s.e1 * Math.sin(vsAzi * D);
      if (s.dls > maxDls) maxDls = s.dls;
      if (s.type === 'curve' && s.dls > dlsMax + 1e-9) checks.push({ code: 'DLS_OVER', md0: s.md0, md1: s.md1, value: s.dls, limit: dlsMax, sev: 'warn' });
      if (s.type === 'curve' && dlsEq > 0 && s.dls > dlsEq + 1e-9) (o.equip || []).forEach(function (q) { if (q && q.md >= s.md0 && q.md <= s.md1) checks.push({ code: 'DLS_EQUIP', md0: s.md0, md1: s.md1, value: s.dls, limit: dlsEq, sev: 'warn', label: q.label }); });
      delete s.t0; delete s.t1; legsOut.push(s);
    });
    var pts = mc.ok ? mc.stations : [], used = {};
    (plan.legs || []).forEach(function (lg) { if (lg && lg.target) used[lg.target] = 1; });
    var targets = (plan.targets || []).map(function (T) {
      var c = closest(pts, [T.n_ft, T.e_ft, T.tvd_ft]), inside = c.d <= Math.max(num(T.r_ft) || 0, 0.5);
      if (used[T.id] && !inside && !checks.some(function (k) { return k.target === T.id; })) checks.push({ code: 'TARGET_MISSED', md0: c.md, md1: c.md, value: c.d, limit: Math.max(num(T.r_ft) || 0, 0.5), sev: 'fail', target: T.id });
      return { id: T.id, hitMd: c.md, miss_ft: c.d, inside: inside };
    });
    var fail = checks.some(function (k) { return k.sev === 'fail'; }) || errors.length > 0, last = pts.length ? pts[pts.length - 1] : null;
    return { ok: !fail && mc.ok !== false, legs: legsOut, keyRows: keyRows, rows: full, planFromIdx: pre.length, mc: mc, targets: targets, checks: checks,
      tdMd: last ? last.md : md, tdTvd: last ? last.tvd : P[2], maxDls: maxDls, vsAzi: vsAzi, warnings: warnings, errors: errors };
  }
  function adoptRows(Dz) {
    if (!Dz || !Array.isArray(Dz.rows) || !Dz.rows.length) return { ok: false, code: 'NO_PLAN', errors: ['no plan'], warnings: [] };
    var rows = Dz.rows.map(function (r) { return [r[0], r[1], r[2]]; }), M = G.WTS_wp_model, cap = (M && M.MAX_SURVEY) || 2000, dec = 0;
    if (rows.length > cap && M && M.decimate) { var pre = rows.slice(0, Dz.planFromIdx || 0), r2 = M.decimate(rows.slice(pre.length), cap - pre.length); dec = r2.removed; rows = pre.concat(r2.rows); }
    return { ok: true, rows: rows, n: rows.length, decimated: dec, warnings: [], errors: [] };
  }
  function doglegAt(M, md) {
    var sv = M && M.well && Array.isArray(M.well.survey) ? M.well.survey.filter(function (r) { return r.length >= 3; }) : [];
    if (!sv.length) return { ok: false, code: 'NO_SURVEY', errors: [], warnings: [] };
    var S = mcOf(sv); if (!S.ok) return { ok: false, code: 'NO_SURVEY', errors: [], warnings: [] };
    var st = S.stations, k = 1; while (k < st.length - 1 && st[k].md < md) k++;
    var a = S.at(md); return { ok: true, dls: st[k] ? st[k].dls : 0, inc: a.inc, azi: a.azi, source: 'survey' };
  }
  function bendingAt(M, md, od) {
    var d = doglegAt(M, md), I = G.WTS_wp_integrity; if (!d.ok) return d;
    var s = I && typeof I.bendingStress === 'function' ? I.bendingStress(od, d.dls) : null;
    return { ok: s != null, sigma_psi: s, dls: d.dls, od_in: od, provisional: true, source: d.source };
  }
  // offsets: {ok, wells:[{id, name, kind:'mc'|'vertical', pts:[{md, n, e, tvd}], unc, slot}], excluded:[{id, name, code}], warnings}
  function offsets(o) {
    o = o || {};
    var Bt = G.WTS_wp_batch, src = Bt && Bt.sources ? Bt.sources(o) : { wells: [] }, wells = [], excluded = [];
    (src.wells || []).forEach(function (s) {
      if (s.active) { excluded.push({ id: s.id, name: s.name, code: 'SAME_WELL' }); return; }
      var rd = Bt.readWell(s), M = rd && rd.M; if (!M) { excluded.push({ id: s.id, name: s.name, code: 'NO_DEPTH' }); return; }
      var pl = M.plan, slot = pl && pl.slot;
      if (!slot || !fin(slot.n_ft) || !fin(slot.e_ft)) { excluded.push({ id: s.id, name: s.name, code: 'NO_SLOT' }); return; }
      var sv = (M.well.survey || []), pts = null, kind = 'mc';
      if (sv.length && sv[0].length >= 3) { var S = mcOf(sv); pts = S.ok ? S.stations.map(function (x) { return { md: x.md, n: x.n + slot.n_ft, e: x.e + slot.e_ft, tvd: x.tvd }; }) : null; }
      else if (sv.length) { excluded.push({ id: s.id, name: s.name, code: 'TVD_SURVEY' }); return; }
      else {
        var dep = Math.max.apply(null, [M.well.midPerfMd].concat((M.well.strings || []).map(function (x) { return x.botMd; })).filter(fin).concat([0]));
        if (!(dep > 0)) { excluded.push({ id: s.id, name: s.name, code: 'NO_DEPTH' }); return; }
        kind = 'vertical'; pts = [{ md: 0, n: slot.n_ft, e: slot.e_ft, tvd: 0 }, { md: dep, n: slot.n_ft, e: slot.e_ft, tvd: dep }];
      }
      wells.push({ id: s.id, name: s.name, kind: kind, pts: pts, unc: pl.unc || null, slot: slot });
    });
    return { ok: true, wells: wells, excluded: excluded, warnings: [] };
  }
  // separation(ref {pts:[{md, n, e, tvd}]}, offsets.wells, o) — centre-to-centre in the double (sfMin null without uncertainty)
  function separation(ref, offs, o) {
    var rp = (ref && ref.pts) || [], rows = [];
    (offs || []).forEach(function (w) {
      var best = { cc: Infinity }, ladder = [];
      rp.forEach(function (p) { var c = closest(w.pts, [p.n, p.e, p.tvd]); ladder.push([p.md, c.d, null]); if (c.d < best.cc) best = { cc: c.d, at: p.md, off: c.md }; });
      rows.push({ id: w.id, name: w.name, ccMin_ft: best.cc, sfMin: null, atMd: best.at, offMd: best.off, ladder: ladder, uncFrom: null });
    });
    return { ok: true, rows: rows, warnings: [] };
  }
  var ns = { VERSION: 'double', DOUBLE: true,
    METHODS: [{ kind: 'well', key: 'planGeometry', status: 'pinned' }, { kind: 'well', key: 'posUncertainty', status: 'pending' }, { kind: 'well', key: 'separationFactor', status: 'pending' }],
    design: design, solveTangent: solveTangent, solveTangent2: solveTangent2, toolfaceStep: toolfaceStep,
    uncertainty: function () { return { ok: false, code: 'DOUBLE', errors: ['uncertainty is not in the L2 double'], warnings: [] }; },
    separation: separation, offsets: offsets, job: function () { return null; }, adoptRows: adoptRows, doglegAt: doglegAt, bendingAt: bendingAt,
    templates: {
      buildHold: function (x) { return [{ type: 'hold', toMd: x.kopMd }, { type: 'toTarget', target: x.target, dls: x.bur }]; },
      sWell: function (x) { return [{ type: 'hold', toMd: x.kopMd }, { type: 'sTarget', target: x.target, dls: x.bur, dropDls: x.dropRate, incEnd: x.incEnd }]; } } };
  G.WTS_wp_plan = ns;
  if (Array.isArray(G.__V5_STUBS)) { var i = G.__V5_STUBS.indexOf('WTS_wp_plan'); if (i !== -1) G.__V5_STUBS.splice(i, 1); }
})();
`;

const PLAN_OPTS = "planOpts: { step: 100, dlsMax: 10, dlsEquip: null, vsAzi: null, unc: false, allWells: false, sfWarn: 1.5, od: null }";
const TO_DFIT = `
    function toDfitSurvey(o) {
        var M = read(o), sv = M.well.survey || [], B = G.WTS_wellbore, rows;
        if (!sv.length) return { ok: false, code: 'NO_SURVEY', errors: ['no survey: the well is vertical'], warnings: [] };
        if (sv[0].length >= 3) { var S = B && B.surveyMC ? B.surveyMC(sv) : null; if (!S || !S.ok) return { ok: false, code: 'NO_SURVEY', errors: [], warnings: [] }; rows = S.stations.map(function (x) { return [x.md, x.tvd]; }); }
        else rows = sv.map(function (r) { return [r[0], r[1]]; });
        var n0 = rows.length; if (rows.length > 2000) rows = rows.filter(function (r, i) { return i % Math.ceil(n0 / 2000) === 0 || i === n0 - 1; }).slice(-2000);
        return { ok: true, rows: rows, n: rows.length, decimated: n0 - rows.length, datum: { datum: M.well.datum || 'RKB', datumOffset_ft: M.well.datumOffset_ft == null ? null : M.well.datumOffset_ft }, errors: [], warnings: [] };
    }
`;
function patchModel(s) {
  const nl = s.includes('\r\n') ? '\r\n' : '\n';
  const edits = [
    [/'integrity', 'wcd'\];/, "'integrity', 'wcd', 'plan'];"],
    [/(SCALARS\.wp_esp_awg = [^\n]*\n)/, "$1    ['step', 'dlsMax', 'dlsEquip', 'vsAzi', 'sfWarn', 'od'].forEach(function (k) { SCALARS['wp_pl_' + k] = { path: 'planOpts.' + k, kind: 'num' }; });" + nl +
      "    SCALARS.wp_pl_unc = { path: 'planOpts.unc', kind: 'bool' }; SCALARS.wp_pl_allWells = { path: 'planOpts.allWells', kind: 'bool' };" + nl],
    [/tests: \[\],(\r?\n\s*)cases: \[\](\r?\n\s*)\};/, 'tests: [],$1cases: [],$1' + PLAN_OPTS + '$2};'],
    [/(\s*)\/\/ per-section correlations \(v4\.5 WP21\)/, "$1if (_isObj(r.plan) && JSON.stringify(r.plan).length <= 16384) out.plan = _clone(r.plan);$&"],
    [/(if \(rec\.wcd\) M\.wcd = rec\.wcd;[^\n]*\n)/, '$1            if (rec.plan) M.plan = rec.plan;' + nl],
    [/(\s*)var W = G\.WTS_wp_model = G\.WTS_wp_model \|\| \{\};/, TO_DFIT.replace(/\n/g, nl) + '$&'],
    [/(W\.decimate = decimate;)/, '$1 W.toDfitSurvey = toDfitSurvey;'],
  ];
  edits.forEach(([re, to], i) => { if (!re.test(s)) throw new Error('_v54-plan-double: model patch ' + (i + 1) + ' found no anchor'); s = s.replace(re, to); });
  return s;
}

const BUILD = path.join(__dirname, '..');
function engineIsStub() { const s = fs.readFileSync(path.join(BUILD, '49-calc-wp-plan.js'), 'utf8'); return /WAVE-0 STUB/.test(s) && /NOT_BUILT: true/.test(s); }
function modelLacksPlan() { const s = fs.readFileSync(path.join(BUILD, '49-calc-wp-model.js'), 'utf8'); return !/'wcd', 'plan'\]/.test(s); }
function overrides() {
  const o = {};
  if (engineIsStub()) o['49-calc-wp-plan.js'] = ENGINE;
  if (modelLacksPlan()) o['49-calc-wp-model.js'] = patchModel(fs.readFileSync(path.join(BUILD, '49-calc-wp-model.js'), 'utf8'));
  return o;
}
module.exports = { ENGINE, patchModel, engineIsStub, modelLacksPlan, overrides,
  opts: (extra) => Object.assign({}, extra || {}, { sourceOverrides: Object.assign(overrides(), (extra && extra.sourceOverrides) || {}) }) };
