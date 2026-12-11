// Release 5.5 Wave 0 — the frozen fixture tests/_v5x-55-shapes.js and the re-checks it rests on (docs/V5X-PLAN.md §5.5-3, §5.5-5, §5.5-9, §5.5-12).
//
//   X55-1 the fixture (VERSION v5x-55-2) and the frozen copy tests/_v55-frozen/29-multiwell-v53.js are pinned (SHA-256 of the LF text); plain data;
//         the frozen copy is 29-multiwell.js of the 5.3 tag 42d1cb5 with the self-test stripped.
//   X55-2 every time & cost number of the fixture recomputed here from the frozen rules alone (R-TC-COST / TRI / DRAW / PCT / PAIR / ACT / PLAN;
//         mulberry32 + type-7 percentiles; no engine): rates, most likely, mean, σ, the corr:'full' analytic and sampled pins, the first sample,
//         n = 5, n = 4,000 for A / B / C, the pairing counts, actuals, the plan spreads. A wrong pairing (C drawing only its own 5 values) misses.
//   X55-3 the shipped primitives the lanes reuse: PRiSM_rng(1) gives the TC_S1 draws; 05's _percentile source (the one PRiSM_percentile will alias)
//         gives TC_PCT_5; WTS_gradient_compute gives API_GRAD_1 / API_UNIT_1 with WTS_units.convertCategory; the gas-basis list is read at call time
//         and holds gasRate (metric id 'Mm3/d'); 'atm' is not a pressureG unit; flareghg COMP keys = the y sub-schema source.
//   X55-4 W0-C1: WTS_testlog.periods() on the fixture readings gives TC_ACT.periods (t1 = the last reading) and the explicit list keeps t1 null;
//         the W0 done / open rule gives TC_ACT.states from both lists.
//   X55-5 W0-C2 on the frozen 5.3 module: meta() writes wts_wells_meta only; a switch rebuilds wts_wells without parent / tree (HIER_1 h6: every
//         well kept, tree gone); W0-C3: wts_audit_journal is job-level and wts_audit_project would be a well key; the 5.0 journal folds 520 → 500
//         + one summary ending at seq 20 and verifies, and an edited entry 3 reads brokenAt 3 (AUDIT_1).
//   X55-6 R55-C4: PRiSM_design.plan() gives the PLAN shape R-TC-PLAN reads; the design tool has #prism_dz_res and the footer row #prism_dz_foot.
//   X55-7 the Wave-0 hook WTS_wellsPageExt: with the list emptied the page has no extension container, and — while 29-multiwell has no 5.5/L2 tree
//         API yet — it is byte-equal to the frozen 5.3 module's page; extensions (one pushed at load by a probe Round-9 file, three pushed before the
//         render) render in ascending order, once each, in their own container at the end of #mw_root, and a failing one does not stop the page.
//         Only the probe ids are asserted, so the lanes' own cards (Batch run) do not break it.
//   X55-8 the five Wave-0 stubs: present, NOT_BUILT, listed in __V5_STUBS, no window.WTS_testcost_compute / calc*, nothing pushed into
//         WTS_wellsPageExt, WTS_explain.register only queues.
//   X55-9 W0-C4 (R55-C11): a PRiSM Analyse fires window 'prism:fit-updated' and no 'wts:autosaved'; a host button click autosaves (document
//         'wts:autosaved'); the 5.1 'wts:job-done' emitters (wellperf, welldyn, DFIT, Build-up; autoreport.test.js runs them) and the window
//         dispatch of the PRiSM / DFIT events are in the sources — the four EXPLAIN_1.listeners.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const WP = 'V55W0';
const DIR = __dirname;
const FILE = '_v5x-55-shapes.js';
const PIN = { version: 'v5x-55-2', sha256: '09430dd97b68db1b55af5f29e8a2adb787cb322bb9da39b9475a85169ec359f4' };
const FROZEN = { '_v55-frozen/29-multiwell-v53.js': '81784dfff094427acd8f880a3b73d4e17af5ab7815f18247d20d2b773699d496' };
const F = require(path.join(DIR, FILE));
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
const frozen29 = () => fs.readFileSync(path.join(DIR, '_v55-frozen', '29-multiwell-v53.js'), 'utf8');
const near = (assert, got, want, m, tol) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want + ' (tol ' + tol + ')');

// ── the frozen rules, written out once here (no engine) ──
function mulberry32(seed) { let s = (seed | 0) || 1; return function () { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return (((t ^ (t >>> 14)) >>> 0) / 4294967296); }; }
function pct7(s, q) { const n = s.length; if (!n) return NaN; if (n === 1) return s[0]; const pos = q * (n - 1), lo = Math.floor(pos), hi = Math.ceil(pos); return lo === hi ? s[lo] : s[lo] + (pos - lo) * (s[hi] - s[lo]); }
function tri(lo, ml, hi, u) { if (lo === hi) return lo; const fc = (ml - lo) / (hi - lo); return u < fc ? lo + Math.sqrt(u * (hi - lo) * (ml - lo)) : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - ml)); }
function triCdf(lo, ml, hi, x) { if (x <= lo) return 0; if (x >= hi) return 1; return x <= ml ? (x - lo) * (x - lo) / ((hi - lo) * (ml - lo)) : 1 - (hi - x) * (hi - x) / ((hi - lo) * (hi - ml)); }
function norm(p) { p = JSON.parse(JSON.stringify(p)); p.steps.forEach((s) => { s.perHour = s.perHour || 0; s.fixed = s.fixed || 0; }); p.resources.forEach((r) => { r.mob = r.mob || 0; r.demob = r.demob || 0; }); return p; }
function rates(p) {   // R-TC-COST
  const idx = {}; p.steps.forEach((s, i) => { idx[s.id] = i; });
  const c = p.steps.map((s) => s.perHour); let Fx = 0;
  p.resources.forEach((r) => { for (let j = idx[r.from]; j <= idx[r.to]; j++) c[j] += r.rate_day / 24; Fx += r.mob + r.demob; });
  p.steps.forEach((s) => { Fx += s.fixed; });
  return { c, F: Fx };
}
function sample(p, n, seed, corr, M, act) {   // R-TC-DRAW / R-TC-PAIR / R-TC-ACT
  const { c, F: Fx } = rates(p), r = mulberry32(seed), T = [], C = [];
  M = M || p.steps.length;
  for (let i = 0; i < n; i++) {
    const u = []; if (corr === 'full') { const v = r(); for (let j = 0; j < M; j++) u.push(v); } else for (let j = 0; j < M; j++) u.push(r());
    let t = 0, cc = Fx;
    p.steps.forEach((s, j) => {
      const a = act && act[s.id], { lo, ml, hi } = s.dur; let d;
      if (a && a.state === 'done') d = a.actual_h;
      else if (a && a.state === 'open') { const Fe = triCdf(lo, ml, hi, a.elapsed_h); d = a.elapsed_h >= hi ? a.elapsed_h : tri(lo, ml, hi, Fe + u[j] * (1 - Fe)); }
      else d = tri(lo, ml, hi, u[j]);
      t += d; cc += c[j] * d;
    });
    T.push(t); C.push(cc);
  }
  return { T, C };
}
const P3 = (a) => { const s = a.slice().sort((x, y) => x - y); return { P10: pct7(s, 0.1), P50: pct7(s, 0.5), P90: pct7(s, 0.9) }; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const mlOf = (p) => { const { c, F: Fx } = rates(p); let t = 0, cc = Fx; p.steps.forEach((s, j) => { t += s.dur.ml; cc += c[j] * s.dur.ml; }); return { t, c: cc }; };
const meanOf = (p) => { const { c, F: Fx } = rates(p); let t = 0, cc = Fx; p.steps.forEach((s, j) => { const m = (s.dur.lo + s.dur.ml + s.dur.hi) / 3; t += m; cc += c[j] * m; }); return { t, c: cc }; };
const sdOf = (p) => { const { c } = rates(p); let vt = 0, vc = 0; p.steps.forEach((s, j) => { const { lo, ml, hi } = s.dur, v = (lo * lo + ml * ml + hi * hi - lo * ml - lo * hi - ml * hi) / 18; vt += v; vc += c[j] * c[j] * v; }); return { t: Math.sqrt(vt), c: Math.sqrt(vc) }; };
function progB(A) { const B = JSON.parse(JSON.stringify(A)); B.steps[3].dur = JSON.parse(JSON.stringify(F.TC_RATES_B.s4)); B.steps[2].fixed += 6000; B.resources.push({ id: 'r5', name: 'tool rental', rate_day: 5000, from: 's3', to: 's4', mob: 0, demob: 0 }); return B; }
function progC(A) { const C = JSON.parse(JSON.stringify(A)); C.steps = C.steps.filter((s) => s.id !== 's5'); C.resources = C.resources.filter((r) => r.id !== 'r4'); return C; }
// W0-C1 rule on a period list (TC_ACT): done when the next period has started by asOf_h (d = its t0 − t0), else open from t0, else future.
function actStates(periods, links, asOf, typed) {
  const st = {}, byId = {};
  periods.forEach((p, i) => { const nx = periods[i + 1]; byId[p.id] = (nx && nx.t0 <= asOf) ? { state: 'done', actual_h: nx.t0 - p.t0 } : (p.t0 <= asOf ? { state: 'open', elapsed_h: asOf - p.t0 } : { state: 'future' }); });
  ['s1', 's2', 's3', 's4', 's5', 's6'].forEach((s) => { st[s] = typed[s] != null ? { state: 'done', actual_h: typed[s] } : (links[s] ? byId[links[s]] : { state: 'future' }); });
  return st;
}

module.exports = [
  {
    name: 'X55-1 the 5.5 fixture (v5x-55-2) and the frozen 29-multiwell copy are pinned; plain data; the copy is the 5.3 tag file without its self-test',
    wp: WP,
    opts: false,
    run(app, assert) {
      assert.strictEqual(sha(FILE), PIN.sha256, FILE + ' changed: a contract change needs a §5.5-12 record, a VERSION bump and a new pin');
      assert.strictEqual(F.VERSION, PIN.version, 'VERSION');
      Object.keys(FROZEN).forEach((f) => assert.strictEqual(sha(f), FROZEN[f], f + ' is frozen (never edit)'));
      const hasFn = (o) => typeof o === 'function' || (o && typeof o === 'object' && Object.keys(o).some((k) => hasFn(o[k])));
      assert.ok(!hasFn(F), 'plain data');
      let tag = null;
      try { tag = execFileSync('git', ['show', '42d1cb5:prism-build/29-multiwell.js'], { cwd: path.join(DIR, '..', '..'), encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { tag = null; }
      if (tag) {
        const { stripSelfTest } = require(path.join(DIR, '..', 'concat-round6.js'));
        const body = stripSelfTest(tag, '29-multiwell.js', { log() {}, warn() {} }).replace(/\r\n/g, '\n');
        assert.ok(frozen29().replace(/\r\n/g, '\n').endsWith(body), 'the frozen copy = 42d1cb5:prism-build/29-multiwell.js with the self-test stripped');
      }
    },
  },
  {
    name: 'X55-2 the time & cost numbers recomputed from the frozen rules alone (rates, ml, mean, σ, corr full, first sample, n 5, n 4,000 A / B / C, pairing, actuals, plan)',
    wp: WP,
    opts: false,
    run(app, assert) {
      const A = norm(F.FIX_TC_A), B = progB(A), C = progC(A);
      const ra = rates(A); ra.c.forEach((x, j) => near(assert, x, F.TC_RATES_A.c[j], 'A rate s' + (j + 1), 1e-9)); assert.strictEqual(ra.F, F.TC_RATES_A.F, 'A one-off');
      let m = mlOf(A); near(assert, m.t, F.TC_ML_A.time_h, 'ML A time', 1e-9); near(assert, m.c, F.TC_ML_A.cost, 'ML A cost', 1e-6);
      m = meanOf(A); near(assert, m.t, F.TC_MEAN_A.time_h, 'mean A time', 1e-9); near(assert, m.c, F.TC_MEAN_A.cost, 'mean A cost', 0.01);
      m = sdOf(A); near(assert, m.t, F.TC_SD_A.time_h, 'σ A time', 1e-3); near(assert, m.c, F.TC_SD_A.cost, 'σ A cost', 0.01);
      near(assert, tri(F.TC_TRI_1.lo, F.TC_TRI_1.ml, F.TC_TRI_1.hi, F.TC_TRI_1.u), F.TC_TRI_1.d, 'TC-TRI-1', 1e-12);
      ['P10', 'P50', 'P90'].forEach((k) => {
        const q = { P10: 0.1, P50: 0.5, P90: 0.9 }[k], { c, F: Fx } = rates(A); let t = 0, cc = Fx;
        A.steps.forEach((s, j) => { const d = tri(s.dur.lo, s.dur.ml, s.dur.hi, q); t += d; cc += c[j] * d; });
        near(assert, t, F.TC_CORR_A_ANALYTIC[k].time_h, 'corr analytic ' + k + ' time', 1e-4); near(assert, cc, F.TC_CORR_A_ANALYTIC[k].cost, 'corr analytic ' + k + ' cost', 0.01);
      });
      let S = sample(A, 4000, 1, 'full'), pt = P3(S.T), pc = P3(S.C);
      ['P10', 'P50', 'P90'].forEach((k) => { near(assert, pt[k], F.TC_CORR_A_MC.time_h[k], 'corr MC time ' + k, 1e-4); near(assert, pc[k], F.TC_CORR_A_MC.cost[k], 'corr MC cost ' + k, 0.01); });
      near(assert, mean(S.C), F.TC_CORR_A_MC.meanCost, 'corr MC mean', 0.01);
      const r1 = mulberry32(1); F.TC_S1.u.forEach((u, j) => near(assert, r1(), u, 'u' + j, 5e-9));
      S = sample(A, 1, 1, 'independent'); near(assert, S.T[0], F.TC_S1.time_h, 'S1 time', 1e-4); near(assert, S.C[0], F.TC_S1.cost, 'S1 cost', 0.01);
      A.steps.forEach((s, j) => near(assert, tri(s.dur.lo, s.dur.ml, s.dur.hi, F.TC_S1.u[j]), F.TC_S1.d[j], 'S1 d' + j, 1e-4));
      S = sample(A, 5, 1, 'independent');
      S.C.forEach((x, i) => near(assert, x, F.TC_N5_A.costs[i], 'N5 cost ' + i, 0.01)); S.T.forEach((x, i) => near(assert, x, F.TC_N5_A.times[i], 'N5 time ' + i, 1e-4));
      pc = P3(S.C); pt = P3(S.T);
      near(assert, pc.P10, F.TC_N5_A.P10, 'N5 P10', 0.01); near(assert, pc.P50, F.TC_N5_A.P50, 'N5 P50', 0.01); near(assert, pc.P90, F.TC_N5_A.P90, 'N5 P90', 0.01);
      near(assert, pt.P10, F.TC_N5_A.tP10, 'N5 tP10', 1e-4); near(assert, pt.P50, F.TC_N5_A.tP50, 'N5 tP50', 1e-4); near(assert, pt.P90, F.TC_N5_A.tP90, 'N5 tP90', 1e-4);
      const p5 = P3(F.TC_PCT_5.data); near(assert, p5.P10, F.TC_PCT_5.P10, 'pct 5 P10', 1e-12); near(assert, p5.P50, F.TC_PCT_5.P50, 'pct 5 P50', 0); near(assert, p5.P90, F.TC_PCT_5.P90, 'pct 5 P90', 1e-12);
      const SA = sample(A, 4000, 1, 'independent', 6), SB = sample(B, 4000, 1, 'independent', 6), SC = sample(C, 4000, 1, 'independent', 6);
      [[SA, F.TC_MC_A, 'A', 1e-3], [SB, F.TC_MC_B, 'B', 1e-3], [SC, F.TC_CMP_UNEQ.C_MC, 'C', 1e-4]].forEach(([s, f, nm, tt]) => {
        const a = P3(s.T), b = P3(s.C);
        ['P10', 'P50', 'P90'].forEach((k) => { near(assert, a[k], f.time_h[k], nm + ' time ' + k, tt); near(assert, b[k], f.cost[k], nm + ' cost ' + k, 0.01); });
        near(assert, mean(s.C), f.meanCost, nm + ' sample mean', 0.01);
      });
      const rb = rates(B); rb.c.forEach((x, j) => near(assert, x, F.TC_RATES_B.c[j], 'B rate s' + (j + 1), 1e-9)); assert.strictEqual(rb.F, F.TC_RATES_B.F, 'B one-off');
      m = mlOf(B); near(assert, m.t, F.TC_ML_B.time_h, 'ML B time', 1e-9); near(assert, m.c, F.TC_ML_B.cost, 'ML B cost', 1e-6);
      m = meanOf(B); near(assert, m.t, F.TC_MEAN_B.time_h, 'mean B time', 1e-9); near(assert, m.c, F.TC_MEAN_B.cost, 'mean B cost', 0.01);
      let n = 0; for (let i = 0; i < 4000; i++) if (SB.C[i] < SA.C[i]) n++;
      assert.strictEqual(n, F.TC_CMP.countCheaper, 'B cheaper than A count'); near(assert, n / 4000, F.TC_CMP.pCheaper[0][1], 'pCheaper[0][1]', 1e-12); near(assert, 1 - n / 4000, F.TC_CMP.pCheaper[1][0], 'pCheaper[1][0]', 1e-12);
      near(assert, P3(SB.C).P50 - P3(SA.C).P50, F.TC_CMP.dP50_B, 'dP50 B', 0.01);
      near(assert, SA.C[0], F.TC_CMP.firstPair.A, 'first pair A', 0.01); near(assert, SB.C[0], F.TC_CMP.firstPair.B, 'first pair B', 0.01);
      near(assert, tri(F.TC_RATES_B.s4.lo, F.TC_RATES_B.s4.ml, F.TC_RATES_B.s4.hi, F.TC_S1.u[3]), F.TC_CMP.firstPair.s4B, 'B s4 first', 1e-4);
      const rc = rates(C); assert.strictEqual(rc.F, F.TC_CMP_UNEQ.C_F, 'C one-off'); rc.c.forEach((x, j) => near(assert, x, F.TC_CMP_UNEQ.C_c[j], 'C rate ' + j, 1e-9));
      m = mlOf(C); near(assert, m.t, F.TC_CMP_UNEQ.C_ml.time_h, 'C ml time', 0); near(assert, m.c, F.TC_CMP_UNEQ.C_ml.cost, 'C ml cost', 1e-6);
      near(assert, meanOf(C).c, F.TC_CMP_UNEQ.C_meanCost, 'C mean cost', 0.01);
      near(assert, SC.C[0], F.TC_CMP_UNEQ.firstC.cost, 'C first', 0.01); near(assert, tri(8, 10, 14, F.TC_S1.u[4]), F.TC_CMP_UNEQ.firstC.s6, 'C s6 first (u_4)', 1e-5);
      n = 0; for (let i = 0; i < 4000; i++) if (SC.C[i] < SA.C[i]) n++;
      assert.strictEqual(n / 4000, F.TC_CMP_UNEQ.pCheaper[0][1], 'C cheaper in every sample');
      assert.ok(Math.abs(P3(sample(C, 4000, 1, 'independent', 5).C).P50 - F.TC_CMP_UNEQ.C_MC.cost.P50) > 0.01, 'the draft pairing (5 draws for C) misses the pin');
      // actuals (W0-C1 states) and the cost to date / EAC arithmetic
      const st = actStates(F.TC_ACT.periods, F.TC_ACT.links, F.TC_ACT.asOf_h, { s1: F.TC_ACT.s1Typed_h });
      const c = ra.c, toDate = A.resources[0].mob + A.steps[2].fixed + c[0] * st.s1.actual_h + c[1] * st.s2.actual_h + c[2] * st.s3.actual_h + c[3] * st.s4.elapsed_h;
      near(assert, st.s4.elapsed_h, F.TC_ACT.elapsed_h, 'elapsed', 0); near(assert, toDate, F.TC_ACT.toDate, 'cost to date', 1e-6);
      const rest = (d4, d5, d6) => toDate + c[3] * (d4 - st.s4.elapsed_h) + c[4] * d5 + A.steps[4].fixed + c[5] * d6 + A.resources[0].demob;
      near(assert, rest(36, 3, 10), F.TC_ACT.eacML, 'EAC ml', 1e-6); near(assert, rest(39.6, 10 / 3, 32 / 3), F.TC_ACT.eacMean, 'EAC mean', 0.01);
      near(assert, rest(36, 3, 10) + F.TC_ACT_MOB.r4mob, F.TC_ACT_MOB.eacML, 'EAC ml with r4 mob', 1e-6);
      assert.ok(Number.isFinite(P3(sample(A, 4000, 1, 'independent', 6, st).C).P50), 'EAC percentiles computable from the states');
      near(assert, 24 * 15 / 20, F.TC_PLAN_1.s3.lo, 'plan s3 lo', 1e-12); near(assert, 24 * 30 / 20, F.TC_PLAN_1.s3.hi, 'plan s3 hi', 1e-12);
      near(assert, 36 * 24 / 30, F.TC_PLAN_1.s4.lo, 'plan s4 lo', 1e-12); near(assert, 36 * 45 / 30, F.TC_PLAN_1.s4.hi, 'plan s4 hi', 1e-12);
      near(assert, 0.9 * 10, F.TC_PLAN_1.noObjective10h.lo, 'no objective lo', 1e-12); near(assert, 1.3 * 10, F.TC_PLAN_1.noObjective10h.hi, 'no objective hi', 1e-12);
      near(assert, 12 * 15 / 20, F.TC_PLAN_1.sameKindPeriod2_12h.lo, 'same kind lo', 1e-12); near(assert, 12 * 30 / 20, F.TC_PLAN_1.sameKindPeriod2_12h.hi, 'same kind hi', 1e-12);
    },
  },
  {
    name: 'X55-3 shipped primitives: PRiSM_rng(1) draws, 05 _percentile (type 7), gradient + kPa conversion (API_GRAD_1 / API_UNIT_1), gas-basis list, flareghg COMP',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const r = W.PRiSM_rng(1); F.TC_S1.u.forEach((u, j) => near(assert, r(), u, 'PRiSM_rng(1) u' + j, 5e-9));
      const src = fs.readFileSync(path.join(DIR, '..', '05-regression.js'), 'utf8');
      const mm = src.match(/function _percentile\(sorted, q\) \{[\s\S]*?\n\}/);
      assert.ok(mm, '05-regression.js has function _percentile(sorted, q)');
      const p = new Function(mm[0] + '\nreturn _percentile;')();   // eslint-disable-line no-new-func
      near(assert, p(F.TC_PCT_5.data, 0.1), F.TC_PCT_5.P10, '_percentile P10', 1e-12); near(assert, p(F.TC_PCT_5.data, 0.5), F.TC_PCT_5.P50, '_percentile P50', 0); near(assert, p(F.TC_PCT_5.data, 0.9), F.TC_PCT_5.P90, '_percentile P90', 1e-12);
      assert.strictEqual(W.PRiSM_percentile === undefined || typeof W.PRiSM_percentile === 'function', true, 'PRiSM_percentile absent (Wave 0) or the lane alias');
      if (typeof W.PRiSM_percentile === 'function') near(assert, W.PRiSM_percentile(F.TC_PCT_5.data, 0.9), 4.6, 'alias', 1e-12);
      const g = W.WTS_gradient_compute(app.toWin(F.API_GRAD_1.input));
      assert.ok(g && g.ok, 'gradient ok'); near(assert, g.pBot, F.API_GRAD_1.pBot, 'API_GRAD_1 pBot', 1e-9);
      const U = W.WTS_units, psig = U.convertCategory(F.API_UNIT_1.p_kPa, 'pressureG', 'metric', 'imperial');
      assert.strictEqual(U.CATEGORIES.pressureG.metric.unit, 'kPa', 'pressureG metric unit id'); assert.strictEqual(U.CATEGORIES.pressureG.imperial.unit, 'psig', 'imperial id');
      near(assert, psig, F.API_UNIT_1.p_psig, 'kPa → psig', 1e-9);
      const g2 = W.WTS_gradient_compute(app.toWin(Object.assign({}, F.API_GRAD_1.input, { p: psig })));
      near(assert, g2.pBot, F.API_UNIT_1.pBot, 'API_UNIT_1 pBot', 1e-6);
      ['metric', 'imperial'].forEach((s) => assert.notStrictEqual(U.CATEGORIES.pressureG[s].unit, F.API_BAD_UNIT.p.unit, "'atm' is no pressureG unit"));
      const GB = U.gasBasis && U.gasBasis.CATEGORIES;
      assert.ok(GB && GB.gasRate === 1 && GB.sandLoading === -1 && GB.heatingValue === -1, 'gas-basis list read at call time (gasRate, sandLoading, heatingValue)');
      assert.strictEqual(U.CATEGORIES.gasRate.metric.unit, F.API_GAS_BASIS.qg.unit, 'gasRate metric id = the GAS_BASIS_UNIT case unit');
      const fsrc = fs.readFileSync(path.join(DIR, '..', '43-calc-flareghg.js'), 'utf8');
      assert.ok(/var COMP = \[/.test(fsrc) && /inp\.y/.test(fsrc), 'flareghg iterates COMP over inp.y (the y sub-schema source)');
      ['WTS_gradient_compute', 'WTS_wellkill_compute', 'WTS_flareghg_compute', 'WTS_h2sroe_compute'].forEach((n) => assert.strictEqual(typeof W[n], 'function', n));
    },
  },
  {
    name: 'X55-4 W0-C1: WTS_testlog.periods() gives TC_ACT.periods (t1 = last reading); the explicit list keeps t1 null; the W0 rule gives TC_ACT.states from both',
    wp: WP,
    run(app, assert) {
      const W = app.win, rows = [];
      for (let t = 0; t <= 45; t++) {
        const row = { t, whp_psig: 1000, oil_stbd: t < 33 ? 500 : 0, gas_mscfd: t < 33 ? 800 : 0 };
        if (t < 9) row.period = 'C1'; else if (t < 33) row.period = 'F1'; else row.period = 'B1';
        if (t === 9) row.event = { type: 'open' }; if (t === 33) row.event = { type: 'close' };
        rows.push(row);
      }
      const P = JSON.parse(JSON.stringify(W.WTS_testlog.periods(app.toWin(rows), app.toWin({ kinds: { C1: 'cleanup' } }))));
      assert.deepStrictEqual(P.map((p) => ({ id: p.id, kind: p.kind, t0: p.t0, t1: p.t1 })), F.TC_ACT.periods, 'shipped period shape (t1 = last reading)');
      const P2 = JSON.parse(JSON.stringify(W.WTS_testlog.periods(app.toWin(rows), app.toWin({ periods: F.TC_ACT.periodsExplicit }))));
      assert.deepStrictEqual(P2.map((p) => ({ id: p.id, kind: p.kind, t0: p.t0, t1: p.t1 })), F.TC_ACT.periodsExplicit, 'explicit periods keep their t0 / t1 (t1 null stays null)');
      [F.TC_ACT.periods, F.TC_ACT.periodsExplicit].forEach((list, i) => assert.deepStrictEqual(actStates(list, F.TC_ACT.links, F.TC_ACT.asOf_h, { s1: F.TC_ACT.s1Typed_h }), F.TC_ACT.states, 'states from list ' + i));
      // the rule the plan drafted ("done when t1 set and t1 ≤ asOf_h; d = t1 − t0") misreads the shipped list: the last period is never open
      const draft = P.map((p) => (p.t1 != null && p.t1 <= F.TC_ACT.asOf_h ? 'done:' + (p.t1 - p.t0) : 'open'));
      assert.deepStrictEqual(draft, ['done:8', 'done:23', 'done:12'], 'the drafted rule loses an hour per boundary and closes the open shut-in');
    },
  },
  {
    name: 'X55-5 W0-C2 / C3 on the frozen 5.3 module: meta() writes wts_wells_meta only, a switch drops parent / tree (h6), journal job-level; 5.0 fold 520 → 500 + summary to seq 20; brokenAt 3',
    wp: WP,
    opts: { sourceOverrides: { '29-multiwell.js': frozen29() }, silentBuild: true },
    run(app, assert) {
      const W = app.win, ls = app.storage;
      W.WTS_wells.create('B-2'); app.flush(50); W.WTS_wells.create('C-3'); app.flush(50);
      assert.strictEqual(W.WTS_wells.list().length, 3, 'three wells');
      const before = ls.getItem('wts_wells');
      assert.ok(W.WTS_wells.meta('w1', { parent: 'f1' }).ok, 'meta() accepts a parent field');
      assert.strictEqual(ls.getItem('wts_wells'), before, 'but it does not reach wts_wells');
      assert.deepStrictEqual(JSON.parse(ls.getItem('wts_wells_meta')), { w1: { parent: 'f1' } }, 'meta() writes the job key wts_wells_meta');
      W.WTS_wells.meta('w1', { parent: null });
      const reg = JSON.parse(ls.getItem('wts_wells'));
      reg.wells[0].parent = 'p1'; reg.wells[1].parent = 'p1';
      reg.tree = { next: { f: 2, p: 2 }, nodes: [{ id: 'f1', kind: 'field', name: 'Alpha', parent: null }, { id: 'p1', kind: 'pad', name: 'Pad 1', parent: 'f1' }] };
      ls.setItem('wts_wells', JSON.stringify(reg));
      const blobs = () => Object.keys(ls.__snapshot ? ls.__snapshot() : {}).filter((k) => /^wts_well_w\d+$/.test(k)).length;
      const nb = blobs();
      W.WTS_wells.switchTo(reg.active === 'w1' ? 'w2' : 'w1'); app.flush(100);
      const after = JSON.parse(ls.getItem('wts_wells'));
      assert.strictEqual(after.wells.length, F.HIER_1.h6OldBuildAfterSwitch.wellsKept, 'every well kept');
      assert.strictEqual('tree' in after, F.HIER_1.h6OldBuildAfterSwitch.treeKept, 'tree dropped by the 5.3 code');
      assert.ok(after.wells.every((w) => !('parent' in w)), 'parent dropped by the 5.3 code');
      assert.ok(blobs() >= nb, 'parked blobs kept');
      assert.strictEqual(W.WTS_wells._isWellKey(F.AUDIT_1.journalKey), false, 'wts_audit_journal is job-level (JOB_KEYS)');
      assert.strictEqual(W.WTS_wells._isWellKey('wts_audit_project'), true, 'a new wts_audit_project would be parked with a well');
      const A = W.WTS_audit;
      ls.removeItem(A.KEY);
      for (let i = 0; i < F.AUDIT_1.fold.appended; i++) A.append({ kind: 'note', text: 'n' + i });
      const L = A.list(), s = A.summary();
      assert.strictEqual(L.length, F.AUDIT_1.fold.kept, 'kept'); assert.strictEqual(s.toSeq, F.AUDIT_1.fold.lastFoldedSeq, 'last folded seq'); assert.strictEqual(s.fromSeq, 1);
      assert.strictEqual(s.chainHash, L[0].prev, 'the summary keeps the chain hash'); assert.ok(A.verify().ok, 'verifies');
      ls.removeItem(A.KEY);
      ['a', 'b', 'c', 'd'].forEach((t) => A.append({ kind: 'note', text: t }));
      const j = JSON.parse(ls.getItem(A.KEY)); j.entries[F.AUDIT_1.tamper.edit - 1].text = 'edited'; ls.setItem(A.KEY, JSON.stringify(j));
      assert.strictEqual(A.verify().brokenAt, F.AUDIT_1.tamper.brokenAt, 'brokenAt');
    },
  },
  {
    name: 'X55-6 R55-C4: the shipped PLAN shape R-TC-PLAN reads; the design tool has #prism_dz_res and the footer row #prism_dz_foot',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const WELL = { fluid: 'oil', q: 1000, B: 1.2, mu: 1, ct: 1e-5, h: 50, phi: 0.2, rw: 0.354, pi: 4000, T_F: 200 };
      const p = W.PRiSM_design.plan(app.toWin({ model: 'homogeneous', well: WELL, params: { k: 10, S: 2, C: 0.01 }, schedule: [{ kind: 'flow', dur_h: 24, q: 1000 }, { kind: 'shutin', dur_h: 48 }],
        objectives: [{ kind: 'wbsEnd' }, { kind: 'radial' }, { kind: 'rinv', target_ft: 500 }], sweep: { n: 8, seed: 7, h_pct: 10, phi_pct: 10, ct_pct: 10, mu_pct: 10 } }));
      assert.ok(p && p.ok, 'plan ok');
      p.periods.forEach((q) => { assert.ok(/^(flow|shutin)$/.test(q.kind) && typeof q.dur_h === 'number' && Array.isArray(q.objectivesMet), 'period shape'); });
      p.objectives.forEach((o) => { assert.ok(typeof o.kind === 'string' && typeof o.met === 'boolean' && ['P10_h', 'P50_h', 'P90_h'].every((k) => o[k] === null || typeof o[k] === 'number'), 'objective shape ' + o.kind); });
      const src = fs.readFileSync(path.join(DIR, '..', '39-prism-design.js'), 'utf8');
      assert.ok(src.indexOf('id="prism_dz_res"') !== -1 && src.indexOf('id="prism_dz_foot"') !== -1, 'result container and footer row');
    },
  },
  {
    name: 'X55-7 WTS_wellsPageExt: an emptied list adds no container (and, before L2, the page = the frozen 5.3 page); probe extensions render in order, once, after the built-in cards; a failing one is caught',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const page = (opts, pre) => {
        const a = ctx.loadApp(Object.assign({ silentBuild: true }, opts));
        try {
          a.win.WTS_wells.create('B-2'); a.flush(50);
          if (pre) pre(a.win);
          a.hook.nav('home'); a.flush(10); a.hook.nav('wells'); a.flush(100);
          const b = a.el('pgBody'), m = a.win.collectPageReport(b, { charts: false });
          return { html: b.innerHTML, model: JSON.stringify({ t: m.title, i: m.inputs, r: m.results, n: m.notes }), tree: typeof a.win.WTS_wells.tree === 'function' };
        } finally { if (a.dispose) a.dispose(); }
      };
      const empty = (W) => { if (Array.isArray(W.WTS_wellsPageExt)) W.WTS_wellsPageExt.length = 0; };
      const cur = page({ fromSources: true }, empty);
      assert.ok(cur.html.indexOf('data-mw-ext=') === -1, 'an empty list adds no extension container');
      if (!cur.tree) {   // Wave-0 state: 29 has only the hook; 5.5/L2's Fields and pads card changes the page after that
        const old = page({ sourceOverrides: { '29-multiwell.js': frozen29() } });
        assert.strictEqual(cur.html, old.html, 'no extension: the page HTML is byte-equal to 5.3');
        assert.strictEqual(cur.model, old.model, 'and its report model');
      }
      const hits = [], PROBE = ['a', 'x', 'b', 'zz'];
      const zz = "(function(){var G=window;G.WTS_wellsPageExt=G.WTS_wellsPageExt||[];G.WTS_wellsPageExt.push({id:'zz',order:30,render:function(el){(G.__x55hits=G.__x55hits||[]).push('zz');el.textContent='Z';}});})();";
      const ext = page({ sourceOverrides: { '49-calc-zzprobe55.js': zz } }, (W) => {
        W.WTS_wellsPageExt.push({ id: 'b', order: 20, render(el) { hits.push('b'); el.innerHTML = '<div class="card"><div class="card-title">B</div></div>'; } });
        W.WTS_wellsPageExt.push({ id: 'x', order: 15, render() { hits.push('x'); throw new Error('probe'); } });
        W.WTS_wellsPageExt.push({ id: 'a', order: 10, render(el) { hits.push('a'); el.textContent = 'A'; } });
        W.__x55hits = hits;
      });
      assert.deepStrictEqual(hits.filter((h) => PROBE.indexOf(h) !== -1), PROBE, 'ascending order, once each (incl. the one pushed at load), a throwing one does not stop the rest');
      const ids = []; const re = /data-mw-ext="([^"]*)"/g; let mm; while ((mm = re.exec(ext.html))) if (PROBE.indexOf(mm[1]) !== -1) ids.push(mm[1]);
      assert.deepStrictEqual(ids, PROBE, 'one container per extension, in order');
      assert.ok(ext.html.indexOf('data-mw-ext="a"') > ext.html.lastIndexOf('<b>Notes</b>'), 'after the built-in cards');
    },
  },
  {
    name: 'X55-8 the five Wave-0 stubs: NOT_BUILT, listed in __V5_STUBS, no compute / calc globals, nothing pushed into WTS_wellsPageExt, register only queues',
    wp: WP,
    run(app, assert) {
      const W = app.win, S = Array.isArray(W.__V5_STUBS) ? W.__V5_STUBS : [];
      const NS = { WTS_testcost: ['estimate', 'compare', 'fromPlan', 'actualsFrom', 'rules', 'tri', 'triCdf', 'pct'], WTS_testcostUi: ['mount', 'fromPlan'],
        WTS_calcApi: ['list', 'parse', 'runCase', 'job', 'toCsv', 'toJson', 'toWorkbook', 'formatDoc'], WTS_batchUi: ['render'], WTS_explain: ['build', 'has', 'syncHeader', 'open'] };
      let stubs = 0;
      Object.keys(NS).forEach((n) => {
        const v = W[n]; assert.ok(v && NS[n].every((f) => typeof v[f] === 'function'), n + ' present');
        if (!v.NOT_BUILT) { assert.ok(S.indexOf(n) === -1, n + ' built: not in __V5_STUBS'); return; }
        stubs++;
        assert.ok(S.indexOf(n) !== -1, n + ' in __V5_STUBS');
        NS[n].forEach((f) => { const r = v[f](); assert.ok(r && r.ok === false && r.code === 'NOT_BUILT', n + '.' + f + ' NOT_BUILT'); });
      });
      if (W.WTS_testcost.NOT_BUILT) assert.strictEqual(W.WTS_testcost_compute, undefined, 'no WTS_testcost_compute before lane 5.5/L1');
      if (W.WTS_batchUi.NOT_BUILT) assert.ok(Array.isArray(W.WTS_wellsPageExt) && !W.WTS_wellsPageExt.some((x) => x && x.id === 'batch'), 'the stub pushes no Batch card');
      if (W.WTS_explain.NOT_BUILT) {
        const n0 = W.WTS_explain.queue.length; W.WTS_explain.register('units', () => ({ items: [] }));
        assert.strictEqual(W.WTS_explain.queue.length, n0 + 1, 'register queues'); assert.ok(!app.el('wts_explain_dlg'), 'no dialog');
      }
      assert.ok(!['calcTestCost', 'calcTestcost', 'calcCalcApi', 'calcExplain', 'calcBatch'].some((k) => typeof W[k] === 'function'), 'no window.calc* from the stubs');
      assert.ok(stubs === 0 || !W.WTS_calcRegistry.testcost, 'no registry page for 5.5 (no new route)');
    },
  },
  {
    name: 'X55-9 W0-C4: PRiSM Analyse → window prism:fit-updated only (no wts:autosaved); a host button click → wts:autosaved; job-done / window emitters in the sources',
    wp: WP,
    async run(app, assert) {
      const W = app.win, D = app.document, log = [];
      ['wts:autosaved', 'wts:job-done', 'prism:fit-updated', 'prism:dfit-updated'].forEach((t) => {
        D.addEventListener(t, () => log.push('document:' + t)); W.addEventListener(t, () => log.push('window:' + t));
      });
      app.seedSample(); W.WTS_nav('prism'); for (let i = 0; i < 4; i++) await app.flushAsync(250);
      log.length = 0;
      app.click('prism_analyse_btn');
      for (let n = 0; n < 200 && !(W.PRiSM_getLastFit && W.PRiSM_getLastFit()); n++) await app.flushAsync(250);
      for (let i = 0; i < 4; i++) await app.flushAsync(250);
      assert.ok(W.PRiSM_getLastFit && W.PRiSM_getLastFit(), 'Analyse produced a fit');
      assert.ok(log.indexOf('window:prism:fit-updated') !== -1, 'prism:fit-updated on window: ' + JSON.stringify(log));
      assert.ok(log.indexOf('document:prism:fit-updated') === -1 && log.indexOf('document:wts:autosaved') === -1, 'neither on document nor an autosave: ' + JSON.stringify(log));
      W.WTS_nav('aga3'); app.flush(100); log.length = 0;
      const btn = Array.from(app.el('pgBody').querySelectorAll('button')).filter((b) => !b.closest('[data-rp-nosnap]'))[0];
      assert.ok(btn, 'a page button'); app.click(btn); app.flush(1000);
      assert.ok(log.indexOf('document:wts:autosaved') !== -1, 'a button click autosaves: ' + JSON.stringify(log));
      const rd = (f) => fs.readFileSync(path.join(DIR, '..', f), 'utf8');
      ['49-calc-wellperf.js', '49-calc-welldyn.js', '59-prism-dfit-ui.js', '49-calc-buildup.js'].forEach((f) => assert.ok(/document\.dispatchEvent\(new CustomEvent\('wts:job-done'/.test(rd(f)), f + ' emits wts:job-done on document'));
      assert.ok(/_dispatch\('prism:fit-updated'/.test(rd('33-pta-core.js')) && /G\.dispatchEvent\(new CE\(name/.test(rd('33-pta-core.js')), 'the fit event goes to window (33 _dispatch)');
      assert.ok(/_emit\('prism:dfit-updated'/.test(rd('59-prism-dfit-ui.js')) && /typeof G\.dispatchEvent !== 'function'/.test(rd('59-prism-dfit-ui.js')), 'the DFIT event goes to window (59 _emit)');
      assert.deepStrictEqual(F.EXPLAIN_1.listeners.map((x) => x.join(':')).sort(), ['document:wts:autosaved', 'document:wts:job-done', 'window:prism:dfit-updated', 'window:prism:fit-updated'], 'the frozen listener list');
    },
  },
];
