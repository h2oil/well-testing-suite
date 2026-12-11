// 5.0 lane L4 — PRiSM large records in 34-semilog-skin.js (docs/V5-PLAN.md §4.4, fixture _v5-l4-shapes.js case L4-34-ID; the 4.6.2
// open item) and the straight-line plumbing of audit prism-17.
//   P1  the O(n) Bourdet derivative equals the original backward / forward scans bit for bit (copied below as the reference),
//       including NaN, repeated times and the non-monotone fallback.
//   P2  semilog results on the existing-style fixtures (≤ 2,000 points) equal the values recorded on the 4.8.1 / Wave-0 tree
//       (BASE, captured from v5/w0 with the same generators) — identity, passes on the base by design.
//   P3  a 20,000-row record: the IARF search runs on ≤ N_THIN (2,000) log-thinned points (windowSearch), k / S stay within 0.2 % /
//       0.02 of the truth, and the semilog + dataset commit take seconds instead of minutes (base: 127 s semilog and 129 s commit
//       in this harness; the bound below is a 10× margin, not a budget — the Chromium measurement is in plan §10.4).
//   P4  prism-17: nothing compared → crossCheck.pass null and no "disagree" warning; an entered non-positive value is named.
//   P5  res.indicative for the last-cycle fallback / failed plateau check / storage-dominated window.
'use strict';
const R = require('./prism-refs.test.js').gen;
function lcg(seed){let s=seed>>>0||1;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296-0.5;};}
const list=[
 {id:'sample'},
 {id:'bu_noC', c:{k:25,h:50,phi:0.15,mu:0.8,B:1.2,ct:1.5e-5,rw:0.3,S:4,C:0,q:600,tp:48,pi:5000,tshut:96}},
 {id:'bu_wbs', c:{k:25,h:50,phi:0.15,mu:0.8,B:1.2,ct:1.5e-5,rw:0.3,S:5,C:0.01,q:600,tp:48,pi:5000,tshut:96}},
 {id:'bu_neg', c:{k:100,h:30,phi:0.2,mu:1.5,B:1.1,ct:1e-5,rw:0.35,S:-2,C:0.05,q:1000,tp:72,pi:4000,tshut:48}},
 {id:'bu_noisy', c:{k:25,h:50,phi:0.15,mu:0.8,B:1.2,ct:1.5e-5,rw:0.3,S:5,C:0.01,q:600,tp:48,pi:5000,tshut:96,noise:1,seed:7}},
 {id:'bu_lowk', c:{k:1,h:40,phi:0.1,mu:1,B:1.3,ct:1.2e-5,rw:0.3,S:0,C:0.02,q:100,tp:120,pi:6000,tshut:200}},
 {id:'dd1500', dd:{n:1500,dt:0.004}},
 {id:'dd2000', dd:{n:2000,dt:0.003}}
];
function ddData(o,R){ const k=40,h=35,phi=0.18,mu=1.1,B=1.25,ct=1.2e-5,rw=0.354,S=2,q=850,pi=4200; const rnd=lcg(11);
 const t=[],p=[],qq=[]; for(let i=1;i<=o.n;i++){ const tt=i*o.dt; const tD=0.0002637*k*tt/(phi*mu*ct*rw*rw); t.push(tt); p.push(pi-141.2*q*B*mu/(k*h)*(0.5*R.E1(1/(4*tD))+S)+0.02*rnd()); qq.push(q); }
 return {d:{t,p,q:qq},well:{fluidType:'oil',q,Bo:B,mu_o:mu,ct,h,phi,rw,p_res:pi,testType:'drawdown'}}; }
function run(app,c,R){
 const w=app.win;
 if(c.id==='sample'){ app.seedSample(); }
 else if(c.dd){ const x=ddData(c.dd,R); w.PRiSM_commitDataset(app.toWin(x.d),app.toWin({source:'paste'})); w.PRiSM_setWell(app.toWin(x.well),app.toWin({source:'user'})); }
 else { const d=R.buildupCase(c.c); if(c.c.noise){ const rnd=lcg(c.c.seed); d.p=d.p.map(v=>v+2*c.c.noise*rnd()); }
   w.PRiSM_commitDataset(app.toWin({t:d.t,p:d.p,q:d.q}),app.toWin({source:'paste'}));
   w.PRiSM_setWell(app.toWin({fluidType:'oil',q:c.c.q,Bo:c.c.B,mu_o:c.c.mu,ct:c.c.ct,h:c.c.h,phi:c.c.phi,rw:c.c.rw,testType:'auto',tp:c.c.tp}),app.toWin({source:'user'})); }
 const res={};
 for(const [tag,o] of [['auto',{}],['L05',{L:0.5}],['mdh',{method:'mdh'}]]){
   const s=w.PRiSM_semilogAnalysis(null,null,app.toWin(o));
   let ck=0; const dv=s.plot?s.plot.deriv:[]; for(let i=0;i<dv.length;i++){ const v=dv[i]; if(v===v) ck+=v*((i%7)+1); }
   res[tag]=[s.ok,s.method,s.k,s.S,s.m,s.window&&s.window.i0,s.window&&s.window.i1,s.p1hr,s.pStar,s.crossCheck&&s.crossCheck.dpPrime_r,s.C,ck,s.warnings.length];
 }
 return res;
}


const BASE = {"sample":{"auto":[true,"mdh",44.958825728195926,2.488908060977753,120.77002642939026,38,54,3340.9282524730093,null,52.46271816340165,null,17468.699190215317,1],"L05":[true,"mdh",44.958825728195926,2.488908060977753,120.77002642939026,38,54,3340.9282524730093,null,52.50360211344613,null,17449.426249930697,1],"mdh":[true,"mdh",44.958825728195926,2.488908060977753,120.77002642939026,38,54,3340.9282524730093,null,52.46271816340165,null,17468.699190215317,1]},"bu_noC":{"auto":[true,"horner",25.01234111504506,4.002432275316949,74.88911139442637,0,79,4873.396936164265,4999.974218679943,32.531808614625845,null,10210.192133572325,1],"L05":[true,"horner",25.01234111504506,4.002432275316949,74.88911139442637,0,79,4873.396936164265,4999.974218679943,32.53179239563348,null,10210.295051502804,1],"mdh":[true,"mdh",25.097385859661088,4.025595911659561,74.6353429187503,0,52,4873.538015927465,null,32.446681114122256,null,9230.967306447632,1]},"bu_wbs":{"auto":[true,"horner",24.37710697040677,4.694623600346894,76.84061944979616,65,79,4870.495569327706,5000.371283108714,33.251794667711536,0.010206363343832793,23310.49851544711,0],"L05":[true,"horner",24.37710697040677,4.694623600346894,76.84061944979616,65,79,4870.495569327706,5000.371283108714,33.45892568504787,0.010206363343832793,23319.339073425577,0],"mdh":[true,"mdh",41.12212395021156,12.287620861400704,45.55095457296687,64,79,4899.47160633175,null,19.858857834801437,0.010206363343832793,22210.737760132997,1]},"bu_neg":{"auto":[true,"horner",92.95458191976923,-2.3700346172482893,96.2082752168028,63,79,3823.5436294930914,4002.81070803732,41.384376536977406,0.05184609385387672,13520.61133111212,1],"L05":[true,"horner",92.95458191976923,-2.3700346172482893,96.2082752168028,63,79,3823.5436294930914,4002.81070803732,41.47034809927896,0.05184609385387672,13531.0784871966,1],"mdh":[true,"mdh",115.58210677855767,-1.4135336797221447,77.37356801372191,63,79,3837.0163758310173,null,33.73437049996649,0.05184609385387672,12869.207273644097,1]},"bu_noisy":{"auto":[true,"horner",24.360239513626652,4.686706100759952,76.89382524142239,64,79,4870.604525264158,5000.570167265608,33.46661071474879,null,23307.15871918374,2],"L05":[true,"horner",24.36187179074576,4.687283910248249,76.88867325504711,63,75,4870.598924065918,5000.555858200192,34.050155519365404,null,23347.069059962065,1],"mdh":[true,"mdh",41.16155249377884,12.306581345419275,45.50732143261866,64,79,4899.729440038441,null,20.04602617998687,null,22211.419587275195,2]},"bu_lowk":{"auto":[true,"horner",0.4847446929036015,-2.9855732826528585,1090.1614968378622,65,79,3878.4469611621244,6149.019378058307,412.55312001426887,0.020291284071865145,87617.74539103464,3],"L05":[true,"horner",0.4847446929036015,-2.9855732826528585,1090.1614968378622,65,79,3878.4469611621244,6149.019378058307,470.24053741502405,0.020291284071865145,89154.6533583569,2],"mdh":[true,"mdh",0.7808652855864369,-1.7524719741520736,676.7492546465672,65,79,4403.640369320381,null,260.7984978410716,0.020291284071865145,75259.42671404358,3]},"dd1500":{"auto":[true,"mdh",40.00991726360761,2.0000178031109446,135.70831790665366,3,1499,3299.168614903482,null,58.93795762477003,null,353331.40669740015,1],"L05":[true,"mdh",40.00991726360761,2.0000178031109446,135.70831790665366,3,1499,3299.168614903482,null,58.93838790644212,null,353336.61330566305,1],"mdh":[true,"mdh",40.00991726360761,2.0000178031109446,135.70831790665366,3,1499,3299.168614903482,null,58.93795762477003,null,353331.40669740015,1]},"dd2000":{"auto":[true,"mdh",40.01000707502639,2.0000343542856,135.70801327895018,3,1999,3299.1685537747135,null,58.93792947481521,null,471206.9235560643,1],"L05":[true,"mdh",40.01000707502639,2.0000343542856,135.70801327895018,3,1999,3299.1685537747135,null,58.938233726392326,null,471206.6645890108,1],"mdh":[true,"mdh",40.01000707502639,2.0000343542856,135.70801327895018,3,1999,3299.1685537747135,null,58.93792947481521,null,471206.9235560643,1]}};

// the 4.8.1 Bourdet scan (34-semilog-skin.js before 5.0), verbatim logic
function refBourdet(x, y, L) {
  const isNum = (v) => typeof v === 'number' && isFinite(v);
  const n = x.length, d = new Array(n);
  L = isNum(L) && L > 0 ? L : 0;
  const lx = new Array(n);
  for (let i = 0; i < n; i++) lx[i] = x[i] > 0 ? Math.log(x[i]) : NaN;
  for (let i = 0; i < n; i++) {
    d[i] = NaN;
    if (!isNum(lx[i]) || !isNum(y[i])) continue;
    let i1 = i - 1, i2 = i + 1;
    while (i1 >= 0 && !(isNum(lx[i1]) && lx[i] - lx[i1] > 0 && lx[i] - lx[i1] >= L)) i1--;
    while (i2 < n && !(isNum(lx[i2]) && lx[i2] - lx[i] > 0 && lx[i2] - lx[i] >= L)) i2++;
    const hasL = i1 >= 0 && isNum(y[i1]), hasR = i2 < n && isNum(y[i2]);
    if (hasL && hasR) { const dl1 = lx[i] - lx[i1], dl2 = lx[i2] - lx[i], dlT = dl1 + dl2; d[i] = (y[i] - y[i1]) / dl1 * (dl2 / dlT) + (y[i2] - y[i]) / dl2 * (dl1 / dlT); }
    else if (hasL) d[i] = (y[i] - y[i1]) / (lx[i] - lx[i1]);
    else if (hasR) d[i] = (y[i2] - y[i]) / (lx[i2] - lx[i]);
  }
  return d;
}
function sameBits(a, b) { if (a.length !== b.length) return 'length'; for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return i; return -1; }

module.exports = [
  {
    name: 'P1 (L4-34-ID) O(n) Bourdet derivative = the original scans bit for bit (dense log and uniform times, L 0 / 0.1 / 0.3 / 0.5, NaN values, repeated times, unsorted fallback)',
    wp: 'V5-L4',
    run(app, assert) {
      const B = app.win.PRiSM_semilog.bourdet, rnd = lcg(5);
      const sets = [];
      const xl = [], yl = []; for (let i = 0; i < 3000; i++) { xl.push(Math.pow(10, -3 + 6 * i / 2999)); yl.push(100 * Math.log(xl[i]) + 3 * rnd()); }
      sets.push(['log', xl, yl]);
      const xu = [], yu = []; for (let i = 1; i <= 3000; i++) { xu.push(i * 0.001); yu.push(50 * Math.log(i) + rnd()); }
      sets.push(['uniform', xu, yu]);
      const xn = xu.slice(), yn = yu.slice(); [5, 6, 100, 2999].forEach((k) => { yn[k] = NaN; }); sets.push(['NaN y', xn, yn]);
      const xr = xu.slice(); for (let k = 10; k < 3000; k += 37) xr[k] = xr[k - 1]; sets.push(['repeated t', xr, yu]);
      const xz = xu.slice(); xz[0] = 0; sets.push(['zero t (fallback)', xz, yu]);
      const xs = xu.slice(); const tmp = xs[50]; xs[50] = xs[51]; xs[51] = tmp; sets.push(['unsorted (fallback)', xs, yu]);
      sets.forEach(([nm, x, y]) => [0, 0.1, 0.3, 0.5].forEach((L) => {
        const got = B(app.toWin(x), app.toWin(y), L), ref = refBourdet(x, y, L);
        assert.equal(sameBits(Array.from(got), ref), -1, nm + ' L ' + L + ': first differing index');
      }));
    }
  },
  {
    name: 'P2 (L4-34-ID) semilog results on the fixtures ≤ 2,000 points (sample, build-ups with / without storage, negative skin, noisy, low k, dense 1,500 / 2,000-row drawdowns; auto, L 0.5, MDH) equal the base values bit for bit (method, k, S, m, window, p1hr, p*, Δp′_r, C, derivative checksum, warning count)',
    wp: 'V5-L4',
    run(app, assert, ctx) {
      list.forEach((c) => {
        const a = c.id === 'sample' ? app : ctx.loadApp();
        const got = JSON.parse(JSON.stringify(run(a, c, R)));
        Object.keys(BASE[c.id]).forEach((tag) => assert.deepStrictEqual(got[tag], BASE[c.id][tag], c.id + ' / ' + tag));
        const s = a.win.PRiSM_semilogAnalysis();
        assert.ok(!s.windowSearch, c.id + ': a record of ' + s.n + ' points is not thinned');
      });
    }
  },
  {
    name: 'P3 (L4-34-ID, 4.6.2 open item) 20,000-row drawdown (0.001 h steps): window search on ≤ 2,000 log-thinned points, window mapped back to the full arrays, k within 0.2 % and S within 0.02 of the truth; semilog and dataset commit each ≤ 13 s in this harness (base 127 s / 129 s)',
    wp: 'V5-L4',
    timeoutMs: 300000,
    run(app, assert) {
      const w = app.win, x = ddData({ n: 20000, dt: 0.001 }, R);
      let t0 = Date.now();
      w.PRiSM_commitDataset(app.toWin(x.d), app.toWin({ source: 'paste' }));
      const commitMs = Date.now() - t0;
      w.PRiSM_setWell(app.toWin(x.well), app.toWin({ source: 'user' }));
      // best of 5 (the stored result equals the listener's, so every repeat does the same work): noise only adds time, budgets unchanged
      let s, slMs = Infinity;
      for (let k = 0; k < 5; k++) { t0 = Date.now(); const r = w.PRiSM_semilogAnalysis(); slMs = Math.min(slMs, Date.now() - t0); if (k === 0) s = r; }
      assert.ok(s.ok, 'semilog ok');
      assert.ok(s.windowSearch && s.windowSearch.thinned, 'thinned search reported');
      assert.equal(s.windowSearch.n, 20000);
      assert.ok(s.windowSearch.searched <= w.PRiSM_semilog.N_THIN && w.PRiSM_semilog.N_THIN === 2000, 'searched ' + s.windowSearch.searched + ' ≤ 2000');
      assert.ok(s.window.found && s.window.i1 > s.window.i0 && s.window.n === s.window.i1 - s.window.i0 + 1, 'window in full-array indices');
      assert.ok(s.window.n > 2000, 'the line is fitted on every point inside the window (' + s.window.n + ' points)');
      assert.rel(s.k, 40, 2e-3, 'k');
      assert.near(s.S, 2, 0.02, 'S');
      assert.ok(commitMs < 13000, 'commit ' + commitMs + ' ms');
      assert.ok(slMs < 13000, 'semilog ' + slMs + ' ms');
      const idx = w.PRiSM_semilog.logThinIdx(app.toWin([1, 2, 3]));
      assert.equal(idx, null, 'small records are never thinned');
    }
  },
  {
    name: 'P6 (4.6.2 open item, build-ups) 20,000-row build-ups after 48 h of flow — single rate (Horner) and two rates (superposition): the time function is monotone, the window search is thinned, k within 0.1 % and S within 0.01 of the truth (25 md, 4), semilog ≤ 13 s here',
    wp: 'V5-L4',
    timeoutMs: 300000,
    run(app, assert, ctx) {
      const c = { k: 25, h: 50, phi: 0.15, mu: 0.8, B: 1.2, ct: 1.5e-5, rw: 0.3, S: 4, pi: 5000 };
      const tDf = (t) => 0.0002637 * c.k * t / (c.phi * c.mu * c.ct * c.rw * c.rw), A = 141.2 * c.mu * c.B / (c.k * c.h);
      const pdl = (t) => (t <= 0 ? 0 : 0.5 * R.E1(1 / (4 * tDf(t))) + c.S);
      [false, true].forEach((multi) => {
        const a = multi ? ctx.loadApp() : app, w = a.win;
        const steps = multi ? [{ t: 0, q: 400 }, { t: 24, q: 800 }, { t: 48, q: 0 }] : [{ t: 0, q: 600 }, { t: 48, q: 0 }];
        const P = (t) => { let d = 0; for (let i = 0; i < steps.length; i++) { const dq = steps[i].q - (i ? steps[i - 1].q : 0); if (t > steps[i].t) d += dq * A * pdl(t - steps[i].t); } return c.pi - d; };
        const t = [], p = [], q = [];
        for (let i = 1; i <= 48; i++) { t.push(i); p.push(P(i)); q.push(multi ? (i <= 24 ? 400 : 800) : 600); }
        for (let i = 1; i <= 20000; i++) { const tt = 48 + i * 0.001; t.push(tt); p.push(P(tt)); q.push(0); }
        w.PRiSM_commitDataset(a.toWin({ t, p, q }), a.toWin({ source: 'paste' }));
        w.PRiSM_setWell(a.toWin({ fluidType: 'oil', q: multi ? 800 : 600, Bo: c.B, mu_o: c.mu, ct: c.ct, h: c.h, phi: c.phi, rw: c.rw, testType: 'auto', tp: 48 }), a.toWin({ source: 'user' }));
        // best of 5 (same stored state each repeat): noise only adds time, budgets unchanged
        let s, ms = Infinity;
        for (let k = 0; k < 5; k++) { const t0 = Date.now(), r = w.PRiSM_semilogAnalysis(); ms = Math.min(ms, Date.now() - t0); if (k === 0) s = r; }
        assert.equal(s.method, multi ? 'superposition' : 'horner');
        assert.ok(s.windowSearch && s.windowSearch.thinned && s.windowSearch.searched <= 2000, (multi ? 'superposition' : 'Horner') + ' thinned');
        assert.rel(s.k, 25, 1e-3, 'k'); assert.near(s.S, 4, 0.01, 'S');
        assert.ok(ms < 13000, 'semilog ' + ms + ' ms');
      });
    }
  },
  {
    name: 'P4 (prism-17) μ missing → nothing compared: crossCheck.pass null, no "disagree (kh —, ΔS —)" warning, slope / p1hr kept; h = −35 is named as an invalid input; a computable case still compares (pass true / false)',
    wp: 'V5-L4',
    run(app, assert, ctx) {
      app.seedSample();
      app.win.PRiSM_setWell(app.toWin({ mu_o: -1 }), app.toWin({ source: 'user' }));
      const s = app.win.PRiSM_semilogAnalysis();
      assert.ok(s.ok, 'slope-only result stays ok');
      assert.strictEqual(s.crossCheck.pass, null, 'pass null');
      assert.strictEqual(s.crossCheck.compared, false);
      assert.ok(!s.warnings.some((x) => /disagree/.test(x)), 'no disagree warning: ' + JSON.stringify(s.warnings));
      assert.finite(s.m, 'slope kept'); assert.finite(s.p1hr, 'p1hr kept');
      const a2 = ctx.loadApp(); a2.seedSample();
      a2.win.PRiSM_setWell(a2.toWin({ h: -35 }), a2.toWin({ source: 'user' }));
      const s2 = a2.win.PRiSM_semilogAnalysis();
      assert.ok(s2.warnings.some((x) => /Invalid input h = -35/.test(x)), JSON.stringify(s2.warnings));
      const a3 = ctx.loadApp(); a3.seedSample();
      const s3 = a3.win.PRiSM_semilogAnalysis();
      assert.strictEqual(s3.crossCheck.pass, true); assert.strictEqual(s3.crossCheck.compared, true);
    }
  },
  {
    name: 'P5 (prism-15 plumbing) res.indicative: false on a clean build-up with a found window, true when the plateau check fails (low-k storage-dominated build-up)',
    wp: 'V5-L4',
    run(app, assert, ctx) {
      run(app, list[1], R);
      assert.strictEqual(app.win.PRiSM_semilogAnalysis().indicative, false, 'clean');
      const a2 = ctx.loadApp(); run(a2, list[5], R);
      const s = a2.win.PRiSM_semilogAnalysis();
      assert.strictEqual(s.crossCheck.pass, false, 'low k: plateau check fails');
      assert.strictEqual(s.indicative, true, 'low k: indicative');
    }
  }
];
