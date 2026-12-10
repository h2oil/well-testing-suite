// prism-build/tests/_v53-hyd-double.js — lane 5.3/L2 test double of WTS_hydraulics (the frozen contract of docs/V5X-PLAN.md §5.3.5).
//
// 5.3/L2 reads WTS_hydraulics only through the frozen contract; on the lane branch 49-calc-hydraulics.js is still the Wave-0 stub (lane 5.3/L1
// builds it in parallel). The 5.3/L2 tests load this double in place of the stub (sourceOverrides) ONLY while the shipped file is the stub;
// once 5.3/L1 is merged, opts() returns no override and the same tests run on the real engine. The tests assert only frozen FLOW fields
// (v, nre, f, grad, dp, regime) and fixture values that are R-NEWT arithmetic, so they hold on both.
//   pipe / annulus 'newtonian' = R-NEWT exactly (pipe = the wellkill formula; annulus = 757 / 21.1, Colebrook on 0.816·(d2 − d1), laminar
//   μV / (1000·(d2 − d1)²)); other models: R-LAM laminar only (Herschel-Bulkley law, Simpson 128 + bisection; no turbulence — a double).
'use strict';
const fs = require('fs');
const path = require('path');

const SRC = `(function () {
  'use strict';
  var G = window;
  function fanning(nre, rr) {
    if (nre < 2100) return 16 / nre;
    var x = -4 * Math.log(rr / 3.7 + 5.74 / Math.pow(nre, 0.9)) / Math.LN10;
    for (var k = 0; k < 60; k++) { var xn = -4 * Math.log(rr / 3.7 + 1.255 * x / nre) / Math.LN10; if (Math.abs(xn - x) < 1e-12) { x = xn; break; } x = xn; }
    return 1 / (x * x);
  }
  function simpson(fn, a, b, n) { var h = (b - a) / n, s = fn(a) + fn(b); for (var i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * fn(a + i * h); return s * h / 3; }
  function bisect(fn, lo, hi) { var flo = fn(lo); for (var i = 0; i < 200; i++) { var m = 0.5 * (lo + hi), fm = fn(m); if ((fm > 0) === (flo > 0)) { lo = m; flo = fm; } else hi = m; if (hi - lo < 1e-13 * Math.max(1, hi)) break; } return 0.5 * (lo + hi); }
  function gam(t, tY, K, n) { return t <= tY ? 0 : Math.pow((t - tY) / K, 1 / n); }
  function rheo(spec) {
    spec = spec || {};
    var m = spec.model || 'newtonian';
    if (m === 'newtonian') { var mu = +spec.mu_cp; if (!(mu > 0)) return { ok: false, errors: ['viscosity'], warnings: [] }; return { ok: true, model: m, ty: 0, K: 0.0020885 * mu, n: 1, KAnn: 0.0020885 * mu, nAnn: 1, mu_cp: mu, src: 'input', verified: null }; }
    var r = spec.readings;
    if (m === 'powerLaw' && r) { var n = 3.32 * Math.log10(r.r600 / r.r300), K = 1.0678 * r.r600 / Math.pow(1022, n), na = 0.657 * Math.log10(r.r100 / r.r3), Ka = 1.0678 * r.r100 / Math.pow(170.2, na);
      return { ok: true, model: m, ty: 0, K: K, n: n, KAnn: Ka, nAnn: na, src: 'readings', verified: false }; }
    if (m === 'bingham' && r) { var pv = r.r600 - r.r300; return { ok: true, model: m, ty: 1.0678 * (r.r300 - pv), K: 0.0020885 * pv, n: 1, KAnn: 0.0020885 * pv, nAnn: 1, src: 'readings', verified: false }; }
    return { ok: true, model: m, ty: +spec.ty || 0, K: +spec.K, n: +spec.n, KAnn: +(spec.KAnn || spec.K), nAnn: +(spec.nAnn || spec.n), src: 'input', verified: false };
  }
  function lam(gN, tY, K, n, slot) {
    var f = slot ? function (tw) { return (3 / (tw * tw)) * simpson(function (t) { return t * gam(t, tY, K, n); }, tY, tw, 128) - gN; }
                 : function (tw) { return (4 / (tw * tw * tw)) * simpson(function (t) { return t * t * gam(t, tY, K, n); }, tY, tw, 128) - gN; };
    return bisect(f, tY * (1 + 1e-12) + 1e-12, 1e4);
  }
  function pipe(o) {
    var rh = o.rheo || {}, q = +o.q_gpm, d = +o.d_in, rho = +o.rho_ppg, L = +o.L_ft || 0, v = q / (2.448 * d * d);
    if ((rh.model || 'newtonian') === 'newtonian') {
      var mu = rh.mu_cp > 0 ? +rh.mu_cp : rh.K / 0.0020885, nre = 928 * rho * v * d / mu, f = fanning(nre, (+o.rough_in || 0) / d), g = f * rho * v * v / (25.8 * d);
      return { ok: true, v: v, gN: 96 * v / d, tw: g * 300 * d, nre: nre, nPrime: 1, regime: nre < 2100 ? 'laminar' : 'turbulent', f: f, grad: g, dp: g * L, method: 'double R-NEWT pipe', verified: null };
    }
    var gN = 96 * v / d, tw = lam(gN, rh.ty || 0, rh.K, rh.n, false), gr = tw / (300 * d);
    return { ok: true, v: v, gN: gN, tw: tw, nre: null, nPrime: null, regime: 'laminar', f: null, grad: gr, dp: gr * L, method: 'double R-LAM pipe', verified: false };
  }
  function annulus(o) {
    var rh = o.rheo || {}, q = +o.q_gpm, d2 = +o.d2_in, d1 = +o.d1_in, dd = d2 - d1, rho = +o.rho_ppg, L = +o.L_ft || 0, v = q / (2.448 * (d2 * d2 - d1 * d1));
    if ((rh.model || 'newtonian') === 'newtonian') {
      var mu = rh.mu_cp > 0 ? +rh.mu_cp : rh.K / 0.0020885, nre = 757 * rho * v * dd / mu, f = null, g;
      if (nre < 2100) g = mu * v / (1000 * dd * dd); else { f = fanning(nre, (+o.rough_in || 0) / (0.816 * dd)); g = f * rho * v * v / (21.1 * dd); }
      return { ok: true, v: v, gN: 144 * v / dd, tw: g * 300 * dd, nre: nre, nPrime: 1, regime: nre < 2100 ? 'laminar' : 'turbulent', f: f, grad: g, dp: g * L, method: 'double R-NEWT annulus', verified: false };
    }
    var gN = 144 * v / dd, tw = lam(gN, rh.ty || 0, rh.KAnn || rh.K, rh.nAnn || rh.n, true), gr = tw / (300 * dd);
    return { ok: true, v: v, gN: gN, tw: tw, nre: null, nPrime: null, regime: 'laminar', f: null, grad: gr, dp: gr * L, method: 'double R-LAM slot', verified: false };
  }
  G.WTS_hydraulics = { VERSION: 'double', DOUBLE: true, METHODS: [], rheo: rheo, pipe: pipe, annulus: annulus,
    fitReadings: function () { return { ok: false, code: 'DOUBLE' }; }, circulate: function () { return { ok: false, code: 'DOUBLE' }; }, surgeSwab: function () { return { ok: false, code: 'DOUBLE' }; } };
})();
`;

// the shipped 49-calc-hydraulics.js is still the Wave-0 stub → the double replaces it; else no override (the real engine)
function isStub() {
  const src = fs.readFileSync(path.join(__dirname, '..', '49-calc-hydraulics.js'), 'utf8');
  return /WAVE-0 STUB/.test(src) && /NOT_BUILT: true/.test(src);
}
function overrides() { return isStub() ? { '49-calc-hydraulics.js': SRC } : {}; }
module.exports = { SRC, isStub, overrides, opts: (extra) => ({ sourceOverrides: Object.assign(overrides(), (extra && extra.sourceOverrides) || {}) }) };
