// =============================================================================
// PRiSM — Pressure Reservoir Inversion & Simulation Model
// Layer 01 — Foundation
// -----------------------------------------------------------------------------
// This file is the first in a multi-part build for the PRiSM advanced Well
// Test Analysis module. It is designed to be pasted INSIDE the existing
// well-testing-app.html main IIFE. It assumes the following helpers are
// already in scope:
//
//   $(id)             — getElementById shorthand
//   el(tag, cls, html) — element factory
//   fmt(n, dp)        — number formatter (locale, fixed dp)
//   loadInputs(key, ids), saveInputs(key, ids) — localStorage I/O
//
// Contents (in file order):
//   1. Stehfest Laplace inversion engine + precomputed weight tables
//   2. Math utilities — Bessel K0/K1, Exponential Integral, logspace
//   3. Model #1 — Homogeneous reservoir (vertical well + WBS + skin)
//      with pd and Bourdet derivative (S < 0 via effective wellbore radius)
//   4. renderPRiSM() — five-step workflow shell (header, step bar,
//      workspace, results rail) over the seven tab hosts; tab-panel and
//      tab-hook registries; PRiSM_renderTab(n)
//   5. Dataset — demo sample + well metadata, commit/restore, basic Data
//      tab (fallback for 07), parser, multi-rate editor
//   6. SELF-TEST block at the very bottom
//
// All public symbols are PRiSM_* / window.PRiSM to avoid collisions with the
// existing app namespace.
// =============================================================================


// =============================================================================
// SECTION 1 — STEHFEST LAPLACE INVERSION
// =============================================================================
// Numerical inversion of Laplace transforms via Stehfest's algorithm.
//
//   f(t) ≈ (ln 2 / t) · Σ_{i=1..N} V_i · F̂( i·ln 2 / t )
//
// where the V_i (the "Stehfest weights") are
//
//   V_i = (-1)^(i + N/2) · Σ_{k=⌊(i+1)/2⌋}^{min(i, N/2)}
//             k^(N/2) · (2k)!  /
//             [ (N/2 - k)! · k! · (k - 1)! · (i - k)! · (2k - i)! ]
//
// N MUST be even. Larger N → more accuracy but more cancellation noise from
// alternating signs; the textbook sweet-spot for double precision is N = 12.
// We provide pre-computed tables for N ∈ {8, 12, 14, 16}.
//
// Reference: Stehfest, H. (1970). "Numerical Inversion of Laplace Transforms",
// Comm. ACM 13(1), 47–49 (and erratum 13(10), 624).
// =============================================================================

// Factorial helper (small N — direct loop, no recursion). Returns Number, not
// BigInt; for N ≤ 16 every intermediate fits comfortably in double precision.
const PRiSM_factorial = (function() {
    const cache = [1];
    return function(n) {
        if (n < 0) throw new Error('PRiSM_factorial: n must be ≥ 0');
        for (let i = cache.length; i <= n; i++) cache[i] = cache[i - 1] * i;
        return cache[n];
    };
})();

// Compute one Stehfest weight V_i for a given even N.
function PRiSM_stehfestWeight(i, N) {
    const N2 = N / 2;
    const kMin = Math.floor((i + 1) / 2);
    const kMax = Math.min(i, N2);
    let sum = 0;
    for (let k = kMin; k <= kMax; k++) {
        const num = Math.pow(k, N2) * PRiSM_factorial(2 * k);
        const den = PRiSM_factorial(N2 - k) *
                    PRiSM_factorial(k) *
                    PRiSM_factorial(k - 1) *
                    PRiSM_factorial(i - k) *
                    PRiSM_factorial(2 * k - i);
        sum += num / den;
    }
    return ((i + N2) % 2 === 0 ? 1 : -1) * sum;
}

// Pre-computed weight tables. Built once at load time. Keys are the even N
// values; each entry is a length-N array of weights V_1 .. V_N (1-indexed in
// the formula, 0-indexed in the array).
const PRiSM_STEHFEST_W = (function() {
    const tbl = {};
    [8, 12, 14, 16].forEach(N => {
        const arr = new Array(N);
        for (let i = 1; i <= N; i++) arr[i - 1] = PRiSM_stehfestWeight(i, N);
        tbl[N] = arr;
    });
    return tbl;
})();

// Public inverter. Given F̂(s) and a real time t > 0, return f(t).
//   Fhat — function (s: number) -> number, the Laplace-domain function
//   t    — real time, > 0
//   N    — even number of terms; default 12. Must be in PRiSM_STEHFEST_W or
//          the function falls back to computing weights on the fly (slow).
function PRiSM_stehfest(Fhat, t, N) {
    if (typeof Fhat !== 'function') throw new Error('PRiSM_stehfest: Fhat must be a function');
    if (!isFinite(t) || t <= 0) throw new Error('PRiSM_stehfest: t must be > 0 (got ' + t + ')');
    N = (N == null) ? 12 : (N | 0);
    if (N <= 0 || (N % 2) !== 0) throw new Error('PRiSM_stehfest: N must be a positive even integer (got ' + N + ')');

    let weights = PRiSM_STEHFEST_W[N];
    if (!weights) {
        weights = new Array(N);
        for (let i = 1; i <= N; i++) weights[i - 1] = PRiSM_stehfestWeight(i, N);
    }

    const ln2_t = Math.LN2 / t;
    let acc = 0;
    for (let i = 1; i <= N; i++) {
        acc += weights[i - 1] * Fhat(i * ln2_t);
    }
    return ln2_t * acc;
}


// =============================================================================
// SECTION 2 — MATH UTILITIES (Bessel, Ei, logspace)
// =============================================================================
// Polynomial approximations from Abramowitz & Stegun, Handbook of Mathematical
// Functions, 1972 reprint. Accuracy is ~1e-7 absolute, plenty for type-curve
// generation where the eyeball / data noise dominate. If we ever need more,
// these can be swapped for higher-order Chebyshev expansions without changing
// the API.
// =============================================================================

// ── Bessel I0(x) — needed inside the K0 / K1 large-x expansions ──
// A&S 9.8.1 / 9.8.2.
function PRiSM_besselI0(x) {
    const ax = Math.abs(x);
    if (ax < 3.75) {
        const y = (x / 3.75); const y2 = y * y;
        return 1.0 + y2 * (3.5156229 + y2 * (3.0899424 + y2 * (1.2067492 +
               y2 * (0.2659732 + y2 * (0.0360768 + y2 * 0.0045813)))));
    }
    const y = 3.75 / ax;
    return (Math.exp(ax) / Math.sqrt(ax)) * (0.39894228 + y * (0.01328592 +
           y * (0.00225319 + y * (-0.00157565 + y * (0.00916281 +
           y * (-0.02057706 + y * (0.02635537 + y * (-0.01647633 +
           y * 0.00392377))))))));
}

// ── Bessel I1(x) — needed inside the K1 large-x expansion ──
// A&S 9.8.3 / 9.8.4.
function PRiSM_besselI1(x) {
    const ax = Math.abs(x);
    let result;
    if (ax < 3.75) {
        const y = (x / 3.75); const y2 = y * y;
        result = ax * (0.5 + y2 * (0.87890594 + y2 * (0.51498869 +
                 y2 * (0.15084934 + y2 * (0.02658733 + y2 * (0.00301532 +
                 y2 * 0.00032411))))));
    } else {
        const y = 3.75 / ax;
        result = 0.39894228 + y * (-0.03988024 + y * (-0.00362018 +
                 y * (0.00163801 + y * (-0.01031555 + y * (0.02282967 +
                 y * (-0.02895312 + y * (0.01787654 + y * -0.00420059)))))));
        result *= (Math.exp(ax) / Math.sqrt(ax));
    }
    return x < 0 ? -result : result;
}

// ── Modified Bessel function of the 2nd kind, order 0 ──
// A&S 9.8.5 (small x) / 9.8.6 (large x). Domain: x > 0.
function PRiSM_besselK0(x) {
    if (!(x > 0) || !isFinite(x)) throw new Error('PRiSM_besselK0: x must be > 0 and finite (got ' + x + ')');
    if (x <= 2.0) {
        const y = x * x / 4.0;
        return (-Math.log(x / 2.0) * PRiSM_besselI0(x)) +
               (-0.57721566 + y * (0.42278420 + y * (0.23069756 +
                y * (0.03488590 + y * (0.00262698 + y * (0.00010750 +
                y * 0.00000740))))));
    }
    const y = 2.0 / x;
    return (Math.exp(-x) / Math.sqrt(x)) * (1.25331414 + y * (-0.07832358 +
           y * (0.02189568 + y * (-0.01062446 + y * (0.00587872 +
           y * (-0.00251540 + y * 0.00053208))))));
}

// ── Modified Bessel function of the 2nd kind, order 1 ──
// A&S 9.8.7 (small x) / 9.8.8 (large x). Domain: x > 0.
function PRiSM_besselK1(x) {
    if (!(x > 0) || !isFinite(x)) throw new Error('PRiSM_besselK1: x must be > 0 and finite (got ' + x + ')');
    if (x <= 2.0) {
        const y = x * x / 4.0;
        return (Math.log(x / 2.0) * PRiSM_besselI1(x)) +
               (1.0 / x) * (1.0 + y * (0.15443144 + y * (-0.67278579 +
                y * (-0.18156897 + y * (-0.01919402 + y * (-0.00110404 +
                y * -0.00004686))))));
    }
    const y = 2.0 / x;
    return (Math.exp(-x) / Math.sqrt(x)) * (1.25331414 + y * (0.23498619 +
           y * (-0.03655620 + y * (0.01504268 + y * (-0.00780353 +
           y * (0.00325614 + y * -0.00068245))))));
}

// ── Exponential integral E1(x) and the exponential integral Ei(x) ──
// Definitions (Abramowitz & Stegun 1964, §5.1.1-5.1.2):
//   E1(x) = ∫_x^∞ e^{-t}/t dt,           x > 0   (the Theis well function W(u))
//   Ei(x) = −PV∫_{−x}^∞ e^{-t}/t dt,     x ≠ 0,  so  Ei(−x) = −E1(x)  (A&S 5.1.7)
//
//   PRiSM_E1(x)  — E1(x), x > 0. A&S 5.1.11 power series for 0 < x ≤ 1 and
//                  the continued fraction (A&S 5.1.22, Lentz) for x > 1.
//   PRiSM_Ei(x)  — the true exponential integral for every real x ≠ 0:
//                  x < 0 → −E1(−x) (the line-source form pD = −½Ei(−rD²/4tD));
//                  x > 0 → γ + ln x + Σ xⁿ/(n·n!) (A&S 5.1.10) for x ≤ 40,
//                  asymptotic eˣ/x·Σ k!/xᵏ (A&S 5.1.51) above; Ei(0) = −∞.
//   (Before v3.0 PRiSM_Ei(x > 0) returned E1(x), which is neither convention;
//   nothing in the app called it with a positive argument.)

function PRiSM_E1(x) {
    if (!(x > 0) || !isFinite(x)) throw new Error('PRiSM_E1: x must be > 0 and finite (got ' + x + ')');
    if (x <= 1.0) {
        // A&S 5.1.11: -ln(x) - γ - Σ ((-x)^n / (n·n!)). Converges fast for x ≤ 1.
        let sum = 0;
        let term = 1;
        for (let n = 1; n <= 60; n++) {
            term *= -x / n;
            const add = -term / n;
            sum += add;
            if (Math.abs(add) < 1e-16 * Math.abs(sum)) break;
        }
        return -Math.log(x) - 0.5772156649015329 + sum;
    }
    // Continued fraction (Lentz's method). Converges for x > 1.
    const TINY = 1e-300;
    let b = x + 1.0;
    let c = 1.0 / TINY;
    let d = 1.0 / b;
    let h = d;
    for (let i = 1; i <= 200; i++) {
        const a = -i * i;
        b += 2.0;
        d = 1.0 / (a * d + b); if (d === 0) d = TINY;
        c = b + a / c;          if (c === 0) c = TINY;
        const delta = c * d;
        h *= delta;
        if (Math.abs(delta - 1.0) < 1e-14) break;
    }
    return h * Math.exp(-x);
}

// Exponential integral Ei(x) for all real x (see the block comment above).
function PRiSM_Ei(x) {
    if (typeof x !== 'number' || x !== x) return NaN;
    if (x === 0) return -Infinity;
    if (x === -Infinity) return 0;
    if (x === Infinity) return Infinity;
    if (x < 0) return -PRiSM_E1(-x);                 // A&S 5.1.7
    if (x <= 40) {                                   // A&S 5.1.10
        let sum = 0, term = 1;
        for (let n = 1; n <= 200; n++) {
            term *= x / n;
            const add = term / n;
            sum += add;
            if (add < 1e-17 * sum) break;
        }
        return 0.5772156649015329 + Math.log(x) + sum;
    }
    let s = 1, t = 1;                                // A&S 5.1.51 asymptotic
    for (let k = 1; k <= 40; k++) {
        const tn = t * k / x;
        if (tn > t) break;
        t = tn; s += t;
        if (t < 1e-17) break;
    }
    return Math.exp(x) / x * s;
}

// Expose foundation versions on window; 09-interference-multilateral uses
// window.PRiSM_E1 for its line-source (Theis) well function.
if (typeof window !== 'undefined') {
    if (typeof window.PRiSM_E1 !== 'function') window.PRiSM_E1 = PRiSM_E1;
    if (typeof window.PRiSM_Ei !== 'function') window.PRiSM_Ei = PRiSM_Ei;
}

// ── logspace ──
// Returns n logarithmically spaced points from 10^min to 10^max (inclusive).
// Mirrors numpy.logspace. n must be ≥ 2.
function PRiSM_logspace(min, max, n) {
    if (!(n >= 2)) throw new Error('PRiSM_logspace: n must be ≥ 2');
    if (min >= max) throw new Error('PRiSM_logspace: min must be < max');
    const out = new Array(n);
    const step = (max - min) / (n - 1);
    for (let i = 0; i < n; i++) out[i] = Math.pow(10, min + i * step);
    return out;
}


// =============================================================================
// SECTION 3 — MODEL #1 — HOMOGENEOUS RESERVOIR (vertical well + WBS + skin)
// =============================================================================
// Vertical well in an infinite-acting homogeneous reservoir, with wellbore
// storage (Cd) and a constant skin (S). Closed-form Laplace-domain pressure
// solution (Mavor & Cinco-Ley, SPE 7977; see also Bourdet 2002 §3.2):
//
//   Numerator   = K0(√s) + S · √s · K1(√s)              ← line-source + skin
//   Denominator = √s · K1(√s) + Cd · s · Numerator      ← WBS coupling
//   P̂_wd(s)    = Numerator / [ s · Denominator ]
//
// Inverted with Stehfest to get pwd(td). The Bourdet derivative
//
//   pwd' = td · d(pwd) / d(ln td)
//
// has the well-known shape: unit-slope WBS hump → maximum → flat ½-line at
// the radial-flow value of 0.5 (in dimensionless units).
//
// Inputs are dimensionless (td, Cd, S). Real-world conversion (k, h, μ, ct,
// φ, rw) lives in the parameter layer that calls this function.
// =============================================================================

/**
 * Forward pwd(td) for the homogeneous reservoir model.
 *
 * @param {number|number[]} td  Dimensionless time. Scalar or array.
 * @param {{Cd:number, S:number}} params Dimensionless wellbore-storage and skin.
 * @returns {number|number[]} pwd at each td.
 */
function PRiSM_model_homogeneous(td, params) {
    PRiSM_validateHomogeneousParams(params);
    const Cd = params.Cd, S = params.S;
    const N = (params.N != null) ? params.N : 12;

    // Negative skin (stimulated well): evaluate through the effective
    // wellbore radius instead of putting S < 0 into the Laplace fold, where
    // it creates a pole. See PRiSM_homogeneousNegSkin below.
    if (S < 0) return PRiSM_homogeneousNegSkin(td, Cd, S, N, false);

    // Closed-form Laplace-domain pwd. s is the Laplace variable.
    const Phat = function(s) {
        const sqs = Math.sqrt(s);
        const k0 = PRiSM_besselK0(sqs);
        const k1 = PRiSM_besselK1(sqs);
        const num = k0 + S * sqs * k1;
        const denom = sqs * k1 + Cd * s * num;
        return num / (s * denom);
    };

    if (Array.isArray(td)) {
        return td.map(t => PRiSM_stehfest(Phat, t, N));
    }
    if (!(td > 0) || !isFinite(td)) throw new Error('PRiSM_model_homogeneous: td must be > 0 (got ' + td + ')');
    return PRiSM_stehfest(Phat, td, N);
}

/**
 * Bourdet derivative pwd' = td · d(pwd)/d(ln td) for the homogeneous model.
 *
 * Because we have the closed-form Laplace solution we can evaluate pwd' by
 * inverting s · P̂(s) (the Laplace identity for d/dt) and then multiplying by
 * td. This avoids numerical differentiation in the time domain and gives a
 * smooth Bourdet curve at any td.
 *
 * @param {number|number[]} td
 * @param {{Cd:number, S:number}} params
 * @returns {number|number[]}
 */
function PRiSM_model_homogeneous_pd_prime(td, params) {
    PRiSM_validateHomogeneousParams(params);
    const Cd = params.Cd, S = params.S;
    const N = (params.N != null) ? params.N : 12;

    // Negative skin: same effective-wellbore-radius route (pd' is invariant
    // under the time rescaling, so no extra factor is needed).
    if (S < 0) return PRiSM_homogeneousNegSkin(td, Cd, S, N, true);

    // P̂_pd_prime(s) for pwd' = t · d(pwd)/dt. The Laplace transform of
    // t · d(f)/dt is -d/ds [s · F̂(s)] = -F̂(s) - s · F̂'(s). Rather than
    // differentiate symbolically we use the fact that d(pwd)/dt has Laplace
    // transform s · F̂(s) - f(0+) = s · F̂(s) (since pwd(0+) = 0), then
    // multiply by t in the time domain after inversion.
    const Phat = function(s) {
        const sqs = Math.sqrt(s);
        const k0 = PRiSM_besselK0(sqs);
        const k1 = PRiSM_besselK1(sqs);
        const num = k0 + S * sqs * k1;
        const denom = sqs * k1 + Cd * s * num;
        return num / (s * denom);
    };
    // Stehfest-invert F̂_dot(s) = s · F̂(s) to get d(pwd)/dt, then multiply
    // by td. This is mathematically equivalent to td · d(pwd)/d(ln td).
    const Fdot = function(s) { return s * Phat(s); };

    if (Array.isArray(td)) {
        return td.map(t => t * PRiSM_stehfest(Fdot, t, N));
    }
    if (!(td > 0) || !isFinite(td)) throw new Error('PRiSM_model_homogeneous_pd_prime: td must be > 0 (got ' + td + ')');
    return td * PRiSM_stehfest(Fdot, td, N);
}

// Common input validator for the homogeneous model.
function PRiSM_validateHomogeneousParams(params) {
    if (!params || typeof params !== 'object') throw new Error('PRiSM_model_homogeneous: params object required');
    if (!(params.Cd > 0) || !isFinite(params.Cd)) throw new Error('PRiSM_model_homogeneous: Cd must be positive and finite (got ' + params.Cd + ')');
    if (!isFinite(params.S)) throw new Error('PRiSM_model_homogeneous: S must be finite (got ' + params.S + ')');
}

// ── K1(x)/K0(x) without the exp(−x) factor ──
// Same A&S polynomials as PRiSM_besselK0/K1. For x > 2 both carry
// exp(−x)/√x, which cancels in the ratio; computing the ratio directly keeps
// it finite for x > ~700, where exp(−x) underflows to 0 and K0/K1 would give
// 0/0.
function PRiSM_besselK1overK0(x) {
    if (x <= 2.0) return PRiSM_besselK1(x) / PRiSM_besselK0(x);
    const y = 2.0 / x;
    const p0 = 1.25331414 + y * (-0.07832358 + y * (0.02189568 + y * (-0.01062446 +
               y * (0.00587872 + y * (-0.00251540 + y * 0.00053208)))));
    const p1 = 1.25331414 + y * (0.23498619 + y * (-0.03655620 + y * (0.01504268 +
               y * (-0.00780353 + y * (0.00325614 + y * -0.00068245)))));
    return p1 / p0;
}

// ── Negative skin through the effective wellbore radius ──
// rwa = rw·e^(−S). With f = e^(2S):
//     pd (td; Cd, S) = pd_{S=0}(td·f; Cd·f)
//     pd'(td; Cd, S) = pd'_{S=0}(td·f; Cd·f)      (td·d/dtd is scale-invariant)
// The S = 0 Laplace solution K0/[s(√s·K1 + Cd·s·K0)] is written as
// 1/[s(√s·K1/K0 + Cd·s)] so a tiny td·f (large s) never forms 0/0. At very
// large s this tends to 1/(Cd·f·s²), i.e. pure storage pd = td/Cd.
function PRiSM_homogeneousNegSkin(td, Cd, S, N, wantDeriv) {
    const f = Math.exp(2 * S);
    const Cda = Cd * f;
    const Phat = function (s) {
        const x = Math.sqrt(s);
        return 1 / (s * (x * PRiSM_besselK1overK0(x) + Cda * s));
    };
    const Fdot = function (s) { return s * Phat(s); };
    const one = function (t) {
        const ta = t * f;
        return wantDeriv ? ta * PRiSM_stehfest(Fdot, ta, N) : PRiSM_stehfest(Phat, ta, N);
    };
    if (Array.isArray(td)) return td.map(one);
    if (!(td > 0) || !isFinite(td)) {
        throw new Error((wantDeriv ? 'PRiSM_model_homogeneous_pd_prime' : 'PRiSM_model_homogeneous') +
                        ': td must be > 0 (got ' + td + ')');
    }
    return one(td);
}


// =============================================================================
// SECTION 4 — SHELL: extension registries (C7) + five-step workflow (C9)
// =============================================================================
// renderPRiSM(body) draws the whole PRiSM module:
//
//   .wts-top          the bar #prism_header (page kit 29, release 6.4): the five steps
//                     #prism_steps as tabs with ✓ ⚠ marks, test type, undo / redo, the grey
//                     text #prism_status, More ▾ (the drawer), ▶ Analyse; under it the strip
//                     #prism_strip (37-prism-workflow.js)
//   #prism_workspace  #prism_row2 = small tabs of the step and the tools of the open view
//                     (#prism_viewtools); #prism_main = the seven tab hosts #prism_tab_1..7
//                     (+ a panel host #prism_tab_N_panels after each) and the step-② view
//                     #prism_step2. Which part belongs to which small tab: PRiSM_VIEWS.
//                     #prism_tabs (Model · Parameters · …) stays in the page, never shown.
//   #prism_rail       results rail: a 288 px column beside the work area, a bottom sheet
//                     ('prism-rail--sheet') on a narrow page. Filled by
//                     window.PRiSM_renderRail(railEl) when present.
//
// Steps sit on top of the tabs: ① → tab 1, ③ → tab 2, ④ → tabs 3–6,
// ⑤ → tab 7, ② → window.PRiSM_stepViews[2](host). PRiSM_renderTab(n) and
// window.PRiSM.setTab(n) keep working for every module that uses tabs.
//
// Registries (merge, never replace):
//   window.PRiSM_tabPanels[n]  = [{id, title, order, when?(), render(hostEl), collapsed?}]
//   window.PRiSM_tabHooks      = {any:[fn(n)], 1:[fn(n)], …}   called after each tab render
//   window.PRiSM_postDrawHooks = [fn({canvas, plotKey, data, opts, axes})]   (called by 04)
//   window.PRiSM_stepViews     = {2: fn(hostEl)}
//   window.PRiSM_VIEWS         = [{step, id, label, tab, …}]   the small tabs (below); a workspace mode brings its own in ext.views[step]
// Exports: PRiSM_showView, PRiSM_currentView, PRiSM_viewRows, PRiSM_viewForTool,
//   PRiSM_renderTab, PRiSM_registerTabPanel, PRiSM_gotoStep,
//   PRiSM_currentStep, PRiSM_stepStatus, PRiSM_refreshShell,
//   PRiSM_commitDataset, PRiSM_seedDefaultSample, PRiSM_loadDemoData,
//   PRiSM_DEFAULT_SAMPLE_META, PRiSM_DEFAULT_SAMPLE_CSV.
// Events fired: prism:step-changed {step, prev, tab}, prism:tab-open {tab},
//   prism:dataset-loaded {source, dataset}, prism:mode-changed {mode}.
// =============================================================================

if (typeof window !== 'undefined') {
    if (!window.PRiSM_tabPanels || typeof window.PRiSM_tabPanels !== 'object') window.PRiSM_tabPanels = {};
    if (!window.PRiSM_tabHooks || typeof window.PRiSM_tabHooks !== 'object') window.PRiSM_tabHooks = {};
    if (!Array.isArray(window.PRiSM_tabHooks.any)) window.PRiSM_tabHooks.any = [];
    if (!Array.isArray(window.PRiSM_postDrawHooks)) window.PRiSM_postDrawHooks = [];
    if (!window.PRiSM_stepViews || typeof window.PRiSM_stepViews !== 'object') window.PRiSM_stepViews = {};
}

// Escape text for innerHTML.
function PRiSM_escHTML(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Fire a window CustomEvent. Returns true when dispatched.
function PRiSM_emit(type, detail) {
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return false;
    try {
        let ev = null;
        if (typeof CustomEvent === 'function') ev = new CustomEvent(type, { detail: detail });
        else if (typeof document !== 'undefined' && document.createEvent) {
            ev = document.createEvent('CustomEvent');
            ev.initCustomEvent(type, false, false, detail);
        }
        if (!ev) return false;
        window.dispatchEvent(ev);
        return true;
    } catch (e) { return false; }
}

// ── C7: register a collapsible panel card under tab n ──
// spec = {id, title, order?, when?(), render(hostEl), collapsed?}. Same id →
// replaced in place. When tab n is on screen the panels re-mount at once.
function PRiSM_registerTabPanel(n, spec) {
    n = parseInt(n, 10);
    if (!(n >= 1 && n <= 7) || !spec || typeof spec.render !== 'function') return false;
    if (typeof window === 'undefined') return false;
    if (!window.PRiSM_tabPanels || typeof window.PRiSM_tabPanels !== 'object') window.PRiSM_tabPanels = {};
    const reg = window.PRiSM_tabPanels;
    if (!Array.isArray(reg[n])) reg[n] = [];
    if (spec.id == null || spec.id === '') spec.id = 'panel' + (reg[n].length + 1);
    spec.id = String(spec.id);
    const i = reg[n].findIndex(p => p && String(p.id) === spec.id);
    if (i >= 0) reg[n][i] = spec; else reg[n].push(spec);
    if (typeof document !== 'undefined' && document.getElementById('prism_tab_' + n + '_panels')) {
        PRiSM_mountTabPanels(n);
    }
    return true;
}

// ── Workspace-mode extensions (generic; resolved at call time) ──
// window.PRiSM_modeExt[key] = { label, … } adds a workspace mode next to the
// built-in transient / decline / combined modes (docs: §3.12 of the DFIT
// plan). Built-in keys are never taken from the registry.
const PRiSM_BUILTIN_MODES = ['transient', 'decline', 'combined'];
function PRiSM_modeExtFor(mode) {
    if (typeof window === 'undefined' || typeof mode !== 'string' || PRiSM_BUILTIN_MODES.indexOf(mode) !== -1) return null;
    const X = window.PRiSM_modeExt;
    if (!X || typeof X !== 'object' || !Object.prototype.hasOwnProperty.call(X, mode)) return null;
    const e = X[mode];
    return (e && typeof e === 'object' && typeof e.label === 'string' && e.label) ? e : null;
}
function PRiSM_modeExtKeys() {
    const X = (typeof window !== 'undefined') ? window.PRiSM_modeExt : null;
    if (!X || typeof X !== 'object') return [];
    return Object.keys(X).filter(k => !!PRiSM_modeExtFor(k));
}
function PRiSM_activeModeExt() {
    const P = (typeof window !== 'undefined') ? window.PRiSM : null;
    return PRiSM_modeExtFor(P && P.mode);
}
// C7 mode filter: in an ext mode a panel mounts only when ext.showsPanel(n,
// spec) is true (default: spec.modes lists the mode or the id is in
// ext.panelAllow); in a built-in mode a spec whose modes list leaves the
// mode out is skipped. Specs without modes mount as before.
function PRiSM_panelModeAllows(n, spec) {
    const P = (typeof window !== 'undefined') ? window.PRiSM : null;
    const mode = (P && typeof P.mode === 'string') ? P.mode : 'transient';
    const ext = PRiSM_modeExtFor(mode);
    if (ext) {
        if (typeof ext.showsPanel === 'function') {
            try { return !!ext.showsPanel(n, spec); } catch (e) { return false; }
        }
        if (Array.isArray(spec.modes) && spec.modes.indexOf(mode) !== -1) return true;
        return Array.isArray(ext.panelAllow) && ext.panelAllow.indexOf(String(spec.id)) !== -1;
    }
    if (Array.isArray(spec.modes)) return spec.modes.indexOf(mode) !== -1;
    return true;
}

// ── The views of a step: small tabs under the strip (release 6.4) ──
// One row per view. tab: the tab host the view lives in · body:true: the whole body of that host belongs to it, or parts: ids of single
// cards of the body (tab 1) · panels: ids of registered panels (C7); one may stand in two views, one that nobody names goes into the last
// view of its tab · side: panels beside the body, 'right' 300 px, 'left' 200 px, 'half' (under it when the work area is narrow) · modes:
// kinds of data in which the view always stands in the list (missing = all); in another kind it comes in as soon as one of its panels
// applies (its own when()) · needs: the view is greyed with the reason `why` unless this panel applies · tools: entries of the drawer that
// open this view · all:true: its cards stand open together · look: the arrangement of another view it uses (its CSS) · under:true: its panels stand under the plot, which gives them the
// height · when(): of a workspace mode, false = the view is greyed with the reason `why`. A closed view stays in the page with height 0 (kit rule), so a panel is drawn when it was drawn before 6.4.
const PRiSM_VIEWS = [
    { step: 1, id: 'load', label: 'Load & check', tab: 1, panels: ['prism_ds_notrestored'],
      parts: ['prism_load_card', 'prism_sheet_card', 'prism_map_card', 'prism_units_card', 'prism_stats_card', 'prism_preview_card'] },
    { step: 1, id: 'well', label: 'Well & fluid', tab: 1, panels: ['prism_well_test', 'prism_ct_builder'], tools: ['pvt'] },
    { step: 1, id: 'rates', label: 'Rates', tab: 1, parts: ['prism_mrate_card'], panels: [] },
    { step: 1, id: 'clean', label: 'Clean & trim', tab: 1, side: 'half', parts: ['prism_clean_card'], panels: ['crop', 'prism_tide'], tools: ['cleanup', 'crop', 'tide'] },
    { step: 1, id: 'gauges', label: 'Gauges & events', tab: 1, panels: ['prism_gauge_register', 'prism_events_log'] },
    { step: 1, id: 'stored', label: 'Stored data', tab: 1, panels: ['prism_datasets'], tools: ['gauges', 'datasets', 'dsets', 'project'] },
    { step: 3, id: 'plot', label: 'Plot', tab: 2, body: true, panels: ['prism_gauge_resolution'], tools: ['annotations', 'gaugecheck'] },
    { step: 3, id: 'line', label: 'Straight line', tab: 2, body: true, panels: ['semilog'], side: 'right', modes: ['transient', 'combined'], needs: 'semilog', why: 'Needs pressure data', tools: ['semilog'] },
    { step: 3, id: 'pick', label: 'Pick on plot', tab: 2, body: true, panels: ['linetools'], side: 'left', tools: ['keys'] },
    { step: 3, id: 'gas', label: 'Gas / deliverability', tab: 2, panels: ['prism_deliverability', 'prism_gas_basis', 'prism_rate_skin'], modes: ['transient', 'combined'],
      why: 'Needs gas data or a flow period with a rate', tools: ['gas', 'rateskin', 'deliv'] },
    { step: 3, id: 'rta', label: 'Rate-transient', tab: 2, panels: ['rta'], modes: ['decline', 'combined'], why: 'Needs pressure and rate over time', tools: ['rta'] },
    { step: 3, id: 'tc', label: 'Type curves', tab: 2, panels: ['rtaTC'], modes: ['decline', 'combined'], why: 'Needs pressure and rate over time' },
    { step: 3, id: 'mb', label: 'Material balance', tab: 2, panels: ['prism_mb'], modes: ['decline'], why: 'Needs rates over time' },
    { step: 3, id: 'deconv', label: 'Deconvolution', tab: 2, panels: ['prism_deconvolution'], tools: ['deconv'] },
    { step: 3, id: 'compare', label: 'Compare', tab: 2, body: true, side: 'right', panels: ['plottools', 'prism_fit_compare', 'regimes'], tools: ['overlays', 'diff', 'clipboard', 'plottools'] },
    { step: 4, id: 'fit', label: 'Fit', tab: 6, body: true, panels: [], tools: ['automatch'] },
    { step: 4, id: 'hand', label: 'Match by hand', tab: 5, body: true, panels: [],
      when: () => { const m = (window.PRiSM_MODELS || {})[(window.PRiSM_state || {}).model]; return !(m && m.kind === 'rate'); }, why: 'Needs a pressure model: a decline is fitted under Fit' },
    { step: 4, id: 'models', label: 'Models', tab: 3, body: true, panels: ['prism_model_browser'], tools: ['browser'] },
    { step: 4, id: 'skin', label: 'Skin check', tab: 6, panels: ['prism_skincheck'], modes: ['transient', 'combined'], why: 'Needs pressure data', tools: ['skincheck'] },
    { step: 4, id: 'forecast', label: 'Forecast & EUR', tab: 6, panels: ['dcaResults'], modes: ['decline'], why: 'Needs a decline fit', tools: ['decline'] },
    { step: 4, id: 'saved', label: 'Saved fits', tab: 6, panels: ['prism_fit_workspace'], tools: ['workspace'] },
    { step: 4, id: 'interp', label: 'Interpretation', tab: 6, panels: ['prism_interp_panel', 'prism_plt_inverse'], why: 'Needs a fit', tools: ['interp', 'pltinv'] }
];
const PRiSM_VIEW_ORDER = {      // order of the small tabs where it differs from the table: rate data
    decline: { 3: ['plot', 'rta', 'tc', 'mb', 'pick', 'line', 'gas', 'deconv', 'compare'], 4: ['fit', 'forecast', 'models', 'hand', 'skin', 'saved', 'interp'] }
};
// would this panel of tab n be mounted now? (the rule of PRiSM_mountTabPanels)
function PRiSM_panelApplies(n, id) {
    const reg = (typeof window !== 'undefined' && window.PRiSM_tabPanels) || {};
    const spec = (Array.isArray(reg[n]) ? reg[n] : []).find(p => p && String(p.id) === id);
    if (!spec || typeof spec.render !== 'function') return false;
    if (typeof spec.when === 'function') { try { if (!spec.when()) return false; } catch (e) { return false; } }
    return PRiSM_panelModeAllows(n, spec);
}
// the views of a step for the kind of data that is open: [] for a workspace mode without ext.views (its step shows everything, as before)
function PRiSM_viewRows(step) {
    step = parseInt(step, 10);
    const ext = PRiSM_activeModeExt();
    if (ext) return ((ext.views && ext.views[step]) || []).map(v => Object.assign({ step: step }, v));
    const P = (typeof window !== 'undefined') ? window.PRiSM : null, mode = (P && P.mode) || 'transient';
    const L = PRiSM_VIEWS.filter(v => v.step === step && (!v.modes || v.modes.indexOf(mode) !== -1 || v.panels.some(id => PRiSM_panelApplies(v.tab, id))));
    const o = (PRiSM_VIEW_ORDER[mode] || {})[step];
    return o ? L.sort((a, b) => o.indexOf(a.id) - o.indexOf(b.id)) : L;
}
function PRiSM_viewUsable(v) {
    if (typeof v.when === 'function') { try { return !!v.when(); } catch (e) { return false; } }
    if (v.needs) return PRiSM_panelApplies(v.tab, v.needs);
    return !!(v.body || (v.parts && v.parts.length)) || !(v.panels || []).length || v.panels.some(id => PRiSM_panelApplies(v.tab, id));
}
// the card a drawer entry means, where its view holds several
const PRiSM_TOOL_PANEL = { crop: 'crop', tide: 'prism_tide', overlays: 'plottools', diff: 'plottools', clipboard: 'plottools', plottools: 'plottools', gas: 'prism_gas_basis', rateskin: 'prism_rate_skin',
    deliv: 'prism_deliverability', gaugecheck: 'prism_gauge_resolution', interp: 'prism_interp_panel', pltinv: 'prism_plt_inverse' };
// the view that a drawer entry opens (its catalogue id, or 'tabN:panelId'), when it can be used now: {step, view, label} or null
function PRiSM_viewForTool(id) {
    const m = /^tab(\d):(.+)$/.exec(String(id));
    for (let n = 1; n <= 5; n++) {
        const v = PRiSM_viewRows(n).find(x => (x.tools && x.tools.indexOf(String(id)) !== -1) || (m && +m[1] === x.tab && (x.panels || []).indexOf(m[2]) !== -1));
        if (v) return PRiSM_viewUsable(v) ? { step: n, view: v.id, label: v.label, panel: m ? m[2] : PRiSM_TOOL_PANEL[id] || null } : null;
    }
    return null;
}
// writes on the body, the parts and the panels of tab n which views they belong to
function PRiSM_stampViews(n) {
    if (typeof document === 'undefined') return;
    const host = document.getElementById('prism_tab_' + n), pn = document.getElementById('prism_tab_' + n + '_panels');
    const P = (typeof window !== 'undefined') ? window.PRiSM : null, step = PRiSM_activeModeExt() ? (P && P.step) : { 1: 1, 2: 3, 3: 4, 4: 4, 5: 4, 6: 4, 7: 5 }[n];
    const rows = PRiSM_viewRows(step), T = rows.length > 1 ? rows.filter(v => v.tab === n) : [];
    const put = (el, ids) => { if (!el) return; if (ids) { if (el.getAttribute('data-wts-view') !== ids) el.setAttribute('data-wts-view', ids); } else if (el.hasAttribute('data-wts-view')) el.removeAttribute('data-wts-view'); };
    const ids = L => L.map(v => v.id).join(' ');
    // tab 4 (dimensionless parameters, presets) has no small tab of its own: it opens from Fit and stands in its place
    put(host, rows.length < 2 ? '' : n === 4 && !T.length ? 'fit' : ids(T.filter(v => v.body || (v.parts && v.parts.length))) || '-');
    const parts = {};
    T.forEach(v => (v.parts || []).forEach(p => { (parts[p] = parts[p] || []).push(v); }));
    Object.keys(parts).forEach(p => put(document.getElementById(p), ids(parts[p])));
    if (n === 1) { const X = PRiSM_activeModeExt(); ((X && X.noParts) || []).forEach(p => put(document.getElementById(p), rows.length > 1 ? '-' : '')); }      // cards that mean nothing in a workspace mode stay closed
    if (pn) Array.prototype.forEach.call(pn.children, c => {
        const id = c.getAttribute && c.getAttribute('data-panel-id');
        if (!id) return;
        const L = T.filter(v => (v.panels || []).indexOf(id) !== -1);
        put(c, L.length ? ids(L) : T.length ? T[T.length - 1].id : rows.length > 1 && n === 4 ? 'fit' : '');
    });
}

// Collapsed/expanded choice per "tab:id", kept for the session.
const PRiSM_panelCollapsed = {};

// Render every registered panel of tab n into #prism_tab_n_panels (created
// next to #prism_tab_n when missing). A panel that throws gets an inline
// error card; a collapsed panel renders on first expand.
function PRiSM_mountTabPanels(n) {
    if (typeof document === 'undefined') return 0;
    n = parseInt(n, 10);
    const tabHost = document.getElementById('prism_tab_' + n);
    let host = document.getElementById('prism_tab_' + n + '_panels');
    if (!host) {
        if (!tabHost || !tabHost.parentNode) return 0;
        host = document.createElement('div');
        host.id = 'prism_tab_' + n + '_panels';
        host.className = 'prism-panels';
        tabHost.parentNode.insertBefore(host, tabHost.nextSibling);
    }
    if (tabHost) host.style.display = (tabHost.style.display === 'none') ? 'none' : '';
    const reg = (typeof window !== 'undefined' && window.PRiSM_tabPanels) || {};
    const list = (Array.isArray(reg[n]) ? reg[n] : []).filter(p => p && typeof p.render === 'function');
    const order = (p) => (typeof p.order === 'number' && isFinite(p.order)) ? p.order : 100;
    const sorted = list.map((p, i) => ({ p, i })).sort((a, b) => (order(a.p) - order(b.p)) || (a.i - b.i)).map(x => x.p);
    host.innerHTML = '';
    let mounted = 0;
    sorted.forEach(spec => {
        if (typeof spec.when === 'function') {
            let show = false;
            try { show = !!spec.when(); } catch (e) { show = false; }
            if (!show) return;
        }
        if (!PRiSM_panelModeAllows(n, spec)) return;
        const id = String(spec.id);
        const safe = id.replace(/[^A-Za-z0-9_-]/g, '_');
        const key = n + ':' + id;
        const collapsed = (PRiSM_panelCollapsed[key] != null) ? PRiSM_panelCollapsed[key] : !!spec.collapsed;
        const card = document.createElement('div');
        card.className = 'card prism-panel';
        card.id = 'prism_panel_' + n + '_' + safe;
        card.setAttribute('data-panel-id', id);
        const head = document.createElement('button');
        head.type = 'button';
        head.className = 'prism-panel-head';
        head.id = card.id + '_head';
        head.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        head.setAttribute('aria-controls', card.id + '_body');
        head.innerHTML = '<span class="prism-panel-title">' + PRiSM_escHTML(spec.title || id) + '</span>' + (typeof spec.count === 'function' ? '<span class="prism-panel-n"></span>' : '') +
                         '<span class="prism-panel-chev" aria-hidden="true">' + (collapsed ? '▸' : '▾') + '</span>';
        // what the card holds, also while it is closed ("3 events"); PRiSM_panelCounts() writes it again
        if (typeof spec.count === 'function') { card.__prismCount = () => { let t = ''; try { t = String(spec.count() || ''); } catch (e) { t = ''; } const c = head.querySelector('.prism-panel-n'); if (c && c.textContent !== t) c.textContent = t; }; card.__prismCount(); }
        const bodyEl = document.createElement('div');
        bodyEl.className = 'prism-panel-body';
        bodyEl.id = card.id + '_body';
        card.appendChild(head);
        card.appendChild(bodyEl);
        host.appendChild(card);
        let rendered = false;
        const renderBody = () => {
            rendered = true;
            try { spec.render(bodyEl); }
            catch (e) {
                if (typeof console !== 'undefined') console.warn('PRiSM panel "' + id + '" (tab ' + n + ') failed:', e);
                bodyEl.innerHTML = '<div class="prism-error-note" role="alert">This panel could not be displayed: <code>' +
                    PRiSM_escHTML(e && e.message ? e.message : e) + '</code></div>';
            }
        };
        const setCollapsed = (c) => {
            PRiSM_panelCollapsed[key] = c;
            bodyEl.style.display = c ? 'none' : '';
            head.setAttribute('aria-expanded', c ? 'false' : 'true');
            const chev = head.querySelector('.prism-panel-chev');
            if (chev) chev.textContent = c ? '▸' : '▾';
            if (!c && !rendered) renderBody();
        };
        head.onclick = () => { const on = bodyEl.style.display === 'none'; setCollapsed(!on); PRiSM_SHELL.oneOpen(n, on ? id : null); };
        card.__prismClose = () => { if (bodyEl.style.display !== 'none') setCollapsed(true); };
        card.__prismIsOpen = () => bodyEl.style.display !== 'none';
        card.__prismOpen = () => { if (bodyEl.style.display === 'none') setCollapsed(false); };      // a card alone in its view stands open
        bodyEl.style.display = collapsed ? 'none' : '';
        if (!collapsed || !spec.collapsed) renderBody();      // one that only gave way to another card of its view is drawn as before
        mounted++;
    });
    PRiSM_stampViews(n);
    PRiSM_SHELL.panelsMounted(n);
    return mounted;
}

// C7 hooks: window.PRiSM_tabHooks.any + window.PRiSM_tabHooks[n], each isolated.
function PRiSM_runTabHooks(n) {
    const hooks = (typeof window !== 'undefined' && window.PRiSM_tabHooks) || {};
    const run = (list) => {
        if (!Array.isArray(list)) return;
        list.slice().forEach(fn => {
            if (typeof fn !== 'function') return;
            try { fn(n); } catch (e) { if (typeof console !== 'undefined') console.warn('PRiSM tab hook failed (tab ' + n + '):', e); }
        });
    };
    run(hooks.any);
    run(hooks[n]);
}

// Error card for a tab whose renderer is missing or threw.
function PRiSM_renderTabError(host, n, err) {
    const titles = { 1: 'Data', 2: 'Diagnostic plots', 3: 'Model', 4: 'Parameters', 5: 'Type-curve match', 6: 'Regression', 7: 'Report' };
    const msg = err
        ? 'It stopped with an error: <code>' + PRiSM_escHTML(err.message || String(err)) + '</code>'
        : 'The module that draws this view is not loaded in this build.';
    host.innerHTML =
        '<div class="card prism-error-card" role="alert">' +
        '<div class="card-title" style="color:var(--red); border-bottom-color:var(--border);">' +
        PRiSM_escHTML(titles[n] || ('Tab ' + n)) + ' could not be displayed</div>' +
        '<div style="font-size:12px; color:var(--text2); line-height:1.5;">' + msg + '</div>' +
        '</div>';
}

// Render tab n into #prism_tab_n, then its C7 panels, then the tab hooks and
// 'prism:tab-open'. opts.silent skips hooks + event (hidden pre-render).
function PRiSM_renderTab(n, opts) {
    n = parseInt(n, 10);
    opts = opts || {};
    if (!(n >= 1 && n <= 7) || typeof document === 'undefined') return false;
    const host = document.getElementById('prism_tab_' + n);
    if (!host) return false;
    // Delegate to the wired renderers. They are exposed on window by their
    // layers and re-render fresh each time, so the view reflects the latest
    // data. No setTab-wrapping or polling.
    const wired = {
        1: window.PRiSM_renderDataTabEnhanced,
        2: window.PRiSM_renderPlotsTab,
        3: window.PRiSM_renderModelTab,
        4: window.PRiSM_renderParamsTab,
        5: window.PRiSM_renderMatchTab,
        6: window.PRiSM_renderRegressTab,
        7: window.PRiSM_renderReportTab
    };
    let ok = false, err = null;
    if (typeof wired[n] === 'function') {
        window.PRiSM_tabDelegationActive = true;   // tells legacy setTab wrappers to stand down
        try { wired[n](); ok = true; }
        catch (e) { err = e; if (typeof console !== 'undefined') console.warn('PRiSM tab ' + n + ' renderer failed:', e); }
    }
    if (!ok && n === 1) {
        try { PRiSM_renderTabData(host); ok = true; }
        catch (e) { err = err || e; if (typeof console !== 'undefined') console.warn('PRiSM basic Data tab failed:', e); }
    }
    if (!ok) PRiSM_renderTabError(host, n, err);
    host.dataset.prismRendered = '1';
    PRiSM_mountTabPanels(n);
    if (!opts.silent) {
        PRiSM_runTabHooks(n);
        PRiSM_emit('prism:tab-open', { tab: n });
    }
    return ok;
}

// ── The five-step shell ──
const PRiSM_SHELL = (function () {
    const STEPS = [
        null,
        { n: 1, num: '①', label: 'Data',         tab: 1 },
        { n: 2, num: '②', label: 'Flow periods', tab: null },
        { n: 3, num: '③', label: 'Diagnose',     tab: 2 },
        { n: 4, num: '④', label: 'Model & fit',  tab: null },   // sub-tabs 3–6
        { n: 5, num: '⑤', label: 'Report',       tab: 7 }
    ];
    const SUBTABS = [
        { tab: 3, label: 'Model' },
        { tab: 4, label: 'Parameters' },
        { tab: 5, label: 'Type-curve match' },
        { tab: 6, label: 'Regression' }
    ];
    const STEP_FOR_TAB = { 1: 1, 2: 3, 3: 4, 4: 4, 5: 4, 6: 4, 7: 5 };
    const MODES = PRiSM_BUILTIN_MODES;
    const modes = () => MODES.concat(PRiSM_modeExtKeys());
    const extOf = (m) => PRiSM_modeExtFor(m);
    const curExt = () => extOf(hasWin() && window.PRiSM ? window.PRiSM.mode : null);
    // ext.stepView[n] → the renderer of step n (into #prism_stepview), else null
    const extStepView = (n, ext) => {
        ext = ext === undefined ? curExt() : ext;
        const sv = ext && ext.stepView;
        return (sv && typeof sv[n] === 'function') ? sv[n] : null;
    };
    // the word on the button; a workspace mode may give a shorter one than its full name: ext.steps[n] = {label, short}
    function stepShort(n, ext) {
        ext = ext === undefined ? curExt() : ext;
        const v = ext && ext.steps ? ext.steps[n] : null;
        return (v && typeof v === 'object' && typeof v.short === 'string' && v.short) || stepLabel(n, ext);
    }
    // the help topic of a step, for the ? button: ext.help[n] in a workspace mode (the small tabs carry the topic of their view)
    function stepHelp(n) {
        const ext = curExt();
        return (ext && ext.help && ext.help[n]) || { 1: 'load', 2: 'periods', 3: 'plot', 4: 'fit', 5: 'report' }[n];
    }
    function stepLabel(n, ext) {
        ext = ext === undefined ? curExt() : ext;
        const v = ext && ext.steps ? ext.steps[n] : null;
        if (typeof v === 'string' && v) return v;
        if (v && typeof v === 'object' && typeof v.label === 'string' && v.label) return v.label;
        return STEPS[n].label;
    }
    const TEST_TYPES = ['auto', 'drawdown', 'buildup', 'injection', 'falloff'];
    const TEST_LABELS = { auto: 'Auto-detect', drawdown: 'Drawdown', buildup: 'Build-up', injection: 'Injection',
                          falloff: 'Fall-off', rate: 'Rate only (decline)', combined: 'Pressure + rate' };
    const NARROW_MQ = '(max-width: 1023px)';
    const STATE_EVENTS = ['prism:fit-updated', 'prism:well-changed', 'prism:step-changed', 'prism:dataset-loaded',
                          'prism:dataset-cleared', 'prism:period-changed', 'prism:model-changed'];
    const CSS_ID = 'prism-shell-css';

    let body = null;              // element that holds the current shell
    let listenersOn = false;
    let mql = null;
    let refreshing = false, refreshAgain = false, refreshCount = 0;
    let railExpanded = false;     // fallback bottom sheet only (WP13 keeps its own)
    const viewId = {};            // the open view (small tab) of each step, kept for the session; the device remembers it too (wtspref_tab_prism_<step>)
    let VP = null;                // {step, sig, P}: the list of small tabs on the page (WTS_panes)
    let making = false;           // that list is being built
    let marks = '';               // the marks of the step bar as they were painted last
    let stateVer = 0;
    let adataCache = null;
    let mrateLoaded = false;

    const hasWin = () => typeof window !== 'undefined';
    const hasDoc = () => typeof document !== 'undefined';

    function byId(id) {
        if (!hasDoc()) return null;
        const e = document.getElementById(id);
        if (e) return e;
        if (body && body.querySelector) { try { return body.querySelector('#' + id); } catch (err) { return null; } }
        return null;
    }

    function tabForStep(n, P) {
        const ext = curExt();
        if (ext) {
            if (extStepView(n, ext)) return null;
            const et = ext.tabs ? parseInt(ext.tabs[n], 10) : NaN;
            if (et >= 1 && et <= 7) return et;
        }
        if (n === 4) return P && P.sub4 === 4 ? 4 : (viewFor(4) || { tab: 6 }).tab;
        return STEPS[n] ? STEPS[n].tab : null;
    }

    // ── views of a step ──
    // The view that step n opens with: the one asked for by id, the one that shows the tab asked for, else the one of last time.
    function viewFor(n, opts) {
        opts = opts || {};
        const R = PRiSM_viewRows(n);
        if (R.length < 2) return R[0] || null;
        const has = (id) => R.find(v => v.id === id) || null;
        if (opts.view && has(opts.view)) return has(opts.view);
        const cur = has(viewId[n]) || has(remembered(n)) || R[0], t = parseInt(opts.tab, 10);
        if (!(t >= 1 && t <= 7) || cur.tab === t) return cur;
        return R.find(v => v.tab === t && (v.body || v.parts)) || R.find(v => v.tab === t) || (n === 4 && has('fit')) || cur;
    }
    function remembered(n) { try { return window.localStorage.getItem('wtspref_tab_prism_' + n); } catch (e) { return null; } }
    function kit() { return hasWin() && window.WTS_ui && typeof window.WTS_panes === 'function' && byId('prism_main') ? window.WTS_ui : null; }
    function dropViews() { if (VP) { try { VP.P.destroy(); } catch (e) { /* the page was drawn again */ } } VP = null; }
    // Makes the small tabs of the open step, or opens a view in the list that is there.
    function syncViews(id) {
        const U = kit(), P = state(), n = P.step, R = PRiSM_viewRows(n), sig = P.mode + '|' + n + '|' + R.map(v => v.id).join(' ');
        if (!U) return;
        for (let t = 1; t <= 7; t++) PRiSM_stampViews(t);
        if (R.length < 2) { dropViews(); applyView(null); return; }
        if (!VP || VP.sig !== sig || !VP.P.root.isConnected) {
            dropViews();
            making = true;
            const main = byId('prism_main');
            try {
                VP = { step: n, sig: sig, P: window.WTS_panes(main, { key: 'prism_' + n, sub: true, attr: 'data-wts-view', host: byId('prism_row2'), panel: main,
                    label: 'Views of ' + stepLabel(n), first: id || viewId[n], start: R[0].id, onOpen: (v) => { if (!making) opened(v); },
                    tabs: R.map(v => ({ id: v.id, label: v.label, help: v.help || v.id, title: v.title || '', when: () => PRiSM_viewUsable(v), why: v.why || 'Nothing to show for these data yet' })) }) };
            } finally { making = false; }
        } else if (id && VP.P.id() !== id) { const was = VP.P.id(); VP.P.open(id); if (!VP || VP.P.id() !== was) return; }      // its onOpen did the rest
        opened(VP.P.id());
    }
    // a small tab opened: another tab host is drawn when the view lives there, then sides, tools and heights
    function opened(id) {
        const P = state(), v = PRiSM_viewRows(P.step).find(x => x.id === id);
        if (!v) return;
        viewId[P.step] = id;
        if (v.tab && v.tab !== P.tab && !(P.step === 4 && P.tab === 4 && id === 'fit')) { gotoStep(P.step, { tab: v.tab, view: id }); return; }
        applyView(v);
    }
    function applyView(v) {
        const main = byId('prism_main'), row = byId('prism_row2'), U = kit(), P = state();
        if (!main || !U) return;
        if (typeof window.PRiSM_lineView === 'function') { try { window.PRiSM_lineView(!!v && v.id === 'line'); } catch (e) { /* the plot stays */ } }
        if (v) main.setAttribute('data-view', v.look || v.id); else main.removeAttribute('data-view');
        main.classList.toggle('is-under', !!(v && v.under));
        main.classList.toggle('is-report', !v && P.step === 5 && !!PRiSM_activeModeExt());      // the report of a workspace mode: its options beside the preview
        main.setAttribute('data-help', v ? v.help || v.id : stepHelp(P.step));
        // the results beside the page: line and model of a pressure test, the decline of rate data, the table of a workspace mode
        var rw = document.getElementById('prism_railwrap'), xt = PRiSM_activeModeExt();
        if (rw) rw.setAttribute('data-help', xt ? xt.railHelp || 'rail' : P.mode === 'decline' ? 'forecast' : 'rail');
        if (v) (v.panels || []).forEach(id => { const L = v.panels.filter(x => panelCard(v.tab, x)), c = panelCard(v.tab, id); if (c) { const solo = L.length === 1 && !v.parts && !(v.body && !v.side); c.classList.toggle('is-solo', solo); if (solo && c.__prismOpen) c.__prismOpen(); } });
        oneOpen(v && v.tab, null, v);
        side(v);
        // the tools of the open view: the plot tools stand over the body of tab 2, the options of the fit over tab 6
        const own = extStepView(P.step);      // a step drawn by a workspace mode itself has no plot of tab 2
        const plot = byId('prism_tools_plot'), fit = byId('prism_tools_fit'), sub = VP && VP.P.list;
        if (plot) plot.style.display = !own && P.tab === 2 && (!v || v.body) ? 'contents' : 'none';
        if (fit) { fit.style.display = v && v.id === 'fit' ? 'contents' : 'none'; const b = fit.querySelector('[data-prism-back]'); if (b) b.style.display = P.tab === 4 ? '' : 'none'; }
        if (row) { row.hidden = !sub && !(plot && plot.style.display !== 'none'); row.classList.toggle('is-one', !(plot && plot.style.display !== 'none')); }
        U.layout();
        fitPlots();
    }
    // one card of a view stands open at a time: the one just opened, else the one that was opened last, else the first
    const lastOpen = {};
    function oneOpen(n, id, v) {
        v = v || (VP ? PRiSM_viewRows(VP.step).find(x => x.id === VP.P.id()) : null);
        if (!kit() || !v || v.tab !== n || (v.panels || []).length < 2 || v.all) { if (kit() && VP) fitPlots(); return; }
        const L = v.panels.map(x => panelCard(n, x)).filter(c => c && c.__prismIsOpen), open = L.filter(c => c.__prismIsOpen()), of = c => c.getAttribute('data-panel-id');
        if (id) lastOpen[v.id] = id;
        if (open.length > 1) { const keep = open.find(c => of(c) === (id || lastOpen[v.id])) || open[0]; open.forEach(c => { if (c !== keep) c.__prismClose(); }); }
        if (id) fitPlots();
    }
    function panelCard(n, id) { const h = byId('prism_tab_' + n + '_panels'); return h ? Array.prototype.find.call(h.children, c => c.getAttribute('data-panel-id') === id) || null : null; }
    function side(v) {
        const main = byId('prism_main'), ws = byId('prism_workspace');
        if (!main || !ws) return;
        const on = v && v.side && (v.panels || []).some(id => panelCard(v.tab, id)) && !(ws.clientWidth > 0 && ws.clientWidth < 560);
        const was = main.getAttribute('data-side') || '', now = on ? v.side : '';
        if (was === now) return;
        if (on) main.setAttribute('data-side', now); else main.removeAttribute('data-side');
        const U = kit(); if (U) U.refit();      // the charts of the panels have another width now: they draw again on 'resize'
    }
    // on a narrow page a short view still reaches the lower edge, so the sheet with the results always lies there
    function footer() {
        const b = byId('prism_body'), pg = byId('pgBody');
        if (!b || !pg || !b.style || typeof b.getBoundingClientRect !== 'function' || !(pg.clientHeight > 0)) return;
        const foot = parseFloat((window.getComputedStyle(pg) || {}).paddingBottom) || 0;
        const h = b.classList.contains('prism-body--narrow') ? Math.floor(pg.clientHeight - foot - (b.getBoundingClientRect().top - pg.getBoundingClientRect().top + pg.scrollTop)) : 0;
        b.style.minHeight = h > 200 ? h + 'px' : '';
    }
    function fitPlots() { footer(); if (typeof window.PRiSM_fitPlots === 'function') { try { window.PRiSM_fitPlots(); } catch (e) { if (typeof console !== 'undefined') console.warn('PRiSM plot height failed:', e); } } }
    // the panels of a tab were mounted again (a new fit, other data): their places, and the list when a view came or went
    function panelsMounted(n) {
        if (making || !VP || !shellPresent()) return;
        const P = state(), R = PRiSM_viewRows(P.step);
        if (VP.step !== P.step) return;
        if (VP.sig !== P.mode + '|' + P.step + '|' + R.map(v => v.id).join(' ')) { syncViews(viewId[P.step]); return; }
        VP.P.refresh();
        const v = R.find(x => x.id === VP.P.id());
        if (v && v.tab === n) applyView(v);
    }
    // PRiSM_showView(step, id): opens the step and the view, whatever was open
    function showView(step, id, panel) {
        const v = PRiSM_viewRows(step).find(x => x.id === id);
        if (!v) return gotoStep(step);
        const P = state(), there = P.step === +step && VP && VP.step === P.step && P.tab === v.tab;
        const ok = there ? (VP.P.open(id), true) : gotoStep(step, { tab: v.tab, view: id }), c = panel && kit() ? panelCard(v.tab, panel) : null;
        if (c && c.__prismOpen) { c.__prismOpen(); oneOpen(v.tab, panel, v); }
        return ok;
    }

    // window.PRiSM — the per-session UI state (mode, tab, step, multiRate).
    function state() {
        if (!hasWin()) return { mode: 'transient', tab: 1, step: 1, sub4: 3, multiRate: [] };
        let P = window.PRiSM;
        if (!P || typeof P !== 'object') P = window.PRiSM = {};
        if (modes().indexOf(P.mode) === -1) P.mode = 'transient';
        let t = parseInt(P.tab, 10);
        if (!(t >= 1 && t <= 7)) t = 1;
        P.tab = t;
        let s = parseInt(P.step, 10);
        if (!(s >= 1 && s <= 5)) s = STEP_FOR_TAB[t];
        const ext = extOf(P.mode);
        if (ext) {
            // ext mode: keep a step that has a step view; else the step of the tab
            if (!extStepView(s, ext) && tabForStep(s, P) !== t) s = stepForTabExt(t, ext);
        } else if (s !== 2 && STEP_FOR_TAB[t] !== s) s = STEP_FOR_TAB[t];
        P.step = s;
        if ([3, 4, 5, 6].indexOf(P.sub4) === -1) P.sub4 = (t >= 3 && t <= 6) ? t : 6;
        if (!Array.isArray(P.multiRate)) P.multiRate = [];
        // Multi-rate table: read 'wts_prism_mrate' once per session (another
        // layer may already have created window.PRiSM with an empty table).
        if (!mrateLoaded) {
            mrateLoaded = true;
            if (!P.multiRate.length) P.multiRate = PRiSM_storedRates();
        }
        if (typeof P.setTab !== 'function')   P.setTab   = function (n) { return setTab(n); };
        if (typeof P.setMode !== 'function')  P.setMode  = function (m) { return setMode(m); };
        if (typeof P.getState !== 'function') P.getState = function () { return getState(); };
        if (typeof P.gotoStep !== 'function') P.gotoStep = function (n, o) { return gotoStep(n, o); };
        return P;
    }

    function stepForTabExt(t, ext) {
        if (ext && ext.tabs) {
            for (let n = 1; n <= 5; n++) if (parseInt(ext.tabs[n], 10) === t && !extStepView(n, ext)) return n;
        }
        return STEP_FOR_TAB[t];
    }

    function getState() {
        const P = state();
        return {
            mode: P.mode, tab: P.tab, step: P.step,
            multiRate: (P.multiRate || []).slice(),
            dataset: (hasWin() && window.PRiSM_dataset) || null
        };
    }

    function shellPresent() { return !!byId('prism_shell'); }

    // The width of the page column decides (data-w of .main: m and s), not the window: the left menu and the help take room from it.
    // Without measured sizes (test harness) the window, as before.
    function isNarrow() {
        if (!hasWin()) return false;
        const m = hasDoc() && document.querySelector ? document.querySelector('.main') : null, h = m && document.querySelector('.page-header'), w = m && m.getAttribute ? m.getAttribute('data-w') : null;
        if (w && h && m.clientWidth && m.offsetHeight > h.offsetHeight) return w === 'm' || w === 's';
        try { if (typeof window.matchMedia === 'function') return !!window.matchMedia(NARROW_MQ).matches; } catch (e) { /* fall through */ }
        return (window.innerWidth || 1280) < 1024;
    }

    // ── styles (scoped 'prism-' classes, host dark-theme variables) ──
    const CSS = [
        '.prism-shell{min-width:0;max-width:100%}',
        '.prism-shell *,.prism-shell *::before,.prism-shell *::after{box-sizing:border-box}',
        // the bar: the five steps are tabs of the page kit, the test type a list, More ▾ opens the drawer
        '.prism-step-num{font-size:12.5px;line-height:1}.prism-step .wts-mk:empty{display:none}',
        '.wts-bar>#prism_testtype{max-width:170px;padding:0 6px;cursor:pointer}',
        '#prism_status.is-bad{color:var(--red)}#prism_status.is-good{color:var(--green)}',
        '.prism-units-note{margin:0 0 6px;font-size:12px;color:var(--text2)}',
        '.prism-units-note[hidden]{display:none}',
        // the strip: marks at the name of a cell
        '.wts-strip .is-typical>label::after{content:"⚠ typical";font-size:11px;line-height:14px;color:var(--yellow)}.wts-strip.is-tight .is-typical>label::after{content:"⚠"}',
        '.wts-strip .fg-item>label.prism-sh::before{content:none}.prism-sh>span{font-size:11px;line-height:14px;color:var(--text2);font-weight:600;margin-right:3px}.prism-sh>span::before{content:attr(data-a)}.prism-sh>span::after{content:attr(data-b);font-size:.78em;line-height:0;vertical-align:-.25em}#prism_rail sub{font-size:.78em;line-height:0;vertical-align:-.25em}',
        '.wts-strip .fg-item[data-mark]>label::after{content:attr(data-mark);font-size:11px;line-height:14px;color:var(--blue)}',
        '.wts-strip .is-data>label::after{content:"data";font-size:11px;line-height:14px;color:var(--blue)}.wts-strip .is-table>label::after{content:"table"}',
        '.wts-strip .fg-item.has-back{position:relative}.prism-qback{position:absolute;left:22px;top:2px;height:18px;min-height:0;padding:0 5px;border:1px solid var(--border);border-radius:4px;background:var(--bg3);color:var(--blue);font:inherit;font-size:11px;line-height:1;cursor:pointer}',
        '.wts-strip .fg-item.has-back.is-set>label::after,.wts-strip .fg-item.has-back[data-say]>.prism-qback{content:none;display:none}',
        // work area and rail
        '.prism-body{display:grid;grid-template-columns:minmax(0,1fr) 288px;gap:10px;align-items:start;min-width:0}',
        '.prism-body--narrow{display:flex;flex-direction:column;align-items:stretch}.prism-body--narrow>*{min-width:0}.prism-body--narrow>#prism_workspace{margin-bottom:8px}.prism-body--narrow>.prism-railwrap{margin-top:auto}',
        '.prism-workspace{min-width:0}',
        '#prism_workspace .card{padding:10px 12px;margin:0 0 8px}#prism_workspace .prism-panel{padding:0}',
        // the old sub-tabs of step ④: in the page for the modules that ask for them, never on the screen
        '.prism-subtabs{position:absolute;width:0;height:0;margin:0;padding:0;border:0;overflow:hidden;visibility:hidden}',
        '#prism_row2[hidden]{display:none}.prism-vt-l{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--text2)}.prism-vt-l input{width:54px;height:28px;padding:2px 6px;font-size:13px;background:var(--bg0);border:1px solid var(--border);border-radius:6px;color:var(--text)}',
        '#prism_row2 .wts-b{height:28px}#prism_row2.is-one{flex-wrap:nowrap}#prism_row2.is-one>.wts-tabs--sub{flex:1 1 auto}',      // one button only: it stands behind the small tabs
        // panels beside the body of a view: the side column has the height of the body and scrolls in itself
        '#prism_main[data-side]{display:grid;gap:0 8px;align-items:start}#prism_main[data-side]>*{min-width:0}',
        '#prism_main[data-side=right]{grid-template-columns:minmax(0,1fr) 300px}.main[data-w=l] #prism_main[data-side=right]{grid-template-columns:minmax(0,1fr) 250px}',
        '#prism_main[data-side=left]{grid-template-columns:200px minmax(0,1fr)}#prism_main[data-side=left]>.prism-panels{order:-1}',
        '#prism_main[data-side=half]{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}',
        '#prism_main:is([data-side=right],[data-side=left])>.prism-panels{max-height:var(--prism-body-h);overflow:auto}#prism_main:is([data-side=right],[data-side=left])>.prism-panels>.card:last-child{margin-bottom:0}',
        // step ①: file and columns at the left, what was read at the right; its other views use the whole width
        '#prism_main[data-view] #prism_tab_1>.cols-2{display:block}#prism_main[data-view=load] #prism_tab_1>.cols-2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 8px;margin:0;align-items:start}.main[data-w=s] #prism_main[data-view=load] #prism_tab_1>.cols-2{grid-template-columns:minmax(0,1fr)}',
        '#prism_main[data-view=load]{display:flex;flex-direction:column}#prism_main[data-view=load]>*{min-width:0}#prism_main[data-view=load]>#prism_tab_1_panels{order:-1}',
        // plain buttons and marks: orange fill is only the open step and the main button of the bar
        '#prism_workspace :is(.btn,.prism-btn,.prism-ft-btn,.prism-skc-btn,.prism-ws-btn,.prism-gas-btn):not(.prism-panel-head){display:inline-flex;align-items:center;justify-content:center;min-height:30px;padding:0 10px;border:1px solid var(--border);border-radius:6px;background:var(--bg3);color:var(--text);font-size:12px;font-weight:500;line-height:1.2;box-shadow:none}#prism_workspace :is(.btn,.prism-btn,.prism-ft-btn,.prism-skc-btn,.prism-ws-btn,.prism-gas-btn):disabled{opacity:.5}',
        '#prism_workspace .btn-primary[style]{background:var(--bg3)!important;border-color:var(--border)!important;color:var(--text)!important}',
        '#prism_workspace :is(.btn[role=tab][aria-selected=true],.prism-btn[aria-pressed=true]){background:var(--bg4);border-color:var(--accent);color:var(--accent)}',      // small tabs and plots a view still draws itself (DFIT step 4, rate-transient): the open one in the look of the kit
        '@media (hover:hover){#prism_workspace :is(.btn,.prism-btn,.prism-ft-btn,.prism-skc-btn,.prism-ws-btn,.prism-gas-btn):not(:disabled):hover{border-color:var(--accent);color:var(--accent)}}',
        '.prism-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 24px;align-items:start}.main[data-w=s] .prism-two{grid-template-columns:minmax(0,1fr)}.fg.wts-line.prism-two{--wts-n:2}.main[data-w=s] .fg.wts-line.prism-two{--wts-n:1}.prism-sub{margin:6px 0 2px;font-size:11px;color:var(--text3)}',
        '#prism_workspace .wts-line>.fg-item>input[type=checkbox]{width:16px;height:16px;min-height:0;justify-self:start}#prism_well_card .fg.wts-line{--wts-uw:52px}#prism_well_card .wts-lu{display:none}#prism_workspace .wts-fold{position:relative}#prism_workspace .wts-fold>.wts-help-icon{position:absolute;right:10px;top:8px}#prism_workspace .prism-fp-times{--wts-n:2;--wts-fw:92px;--wts-uw:28px;margin:0 0 6px}.main:is([data-w=l],[data-w=m]) #prism_workspace .prism-fp-times{--wts-n:1}@media (max-width:520px){#prism_workspace .prism-fp-times{--wts-n:1}}@media (max-width:374px){#prism_row2 .wts-row2,#prism_row2,#prism_viewtools>*{flex-wrap:wrap}}',
        // the mark for an explanation takes no width of its own: it stays behind its label and breaks no line
        '#prism_workspace :is(td,th,label,span,small,.prism-nb,.prism-k)>.wts-help-icon{margin-left:4px;margin-right:-18px}#prism_workspace .prism-nb>.wts-help-icon{margin-right:0}#prism_workspace :is(td,th):has(>.wts-help-icon){padding-right:20px;position:relative}#prism_workspace :is(td,th)>.wts-help-icon{position:absolute;margin-right:0}',
        '#prism_record_canvas,#prism_rate_canvas,#prism_crop_canvas{display:block}#prism_preview_fold{margin:0}.prism-hid{display:none}.prism-nb{display:inline-flex;align-items:center;white-space:nowrap}.prism-akeys{display:flex;flex-wrap:wrap;gap:4px}#prism_main[data-side=left] .prism-akeys>.btn{width:100%;justify-content:flex-start;text-align:left;min-height:26px;padding:3px 8px;font-size:11.5px}.prism-wf .prism-wf-title{margin:0 0 6px}.prism-wf .prism-row{margin:0 0 6px}.prism-wf .prism-row>*{margin:0}.prism-wf,.prism-wf-grid{gap:8px}.prism-wf-card{padding:8px 12px}',
        // a chart with one column beside it that scrolls in itself (under it on a narrow page); the result tiles of the rate tools stand there as rows
        '.prism-io{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:flex-start}.prism-io-l{flex:999 1 350px;min-width:0}.prism-io-r{flex:1 1 285px;min-width:0;max-height:calc(var(--wts-room,640px) - 66px);overflow-y:auto}.prism-body--narrow .prism-io-r{max-height:calc(var(--wts-room,640px) - 120px)}.main[data-w=s] .prism-io>.prism-io-r{max-height:none}',
        '#prism_workspace .prism-io-r .prism-kv-grid{display:block;margin:4px 0}#prism_workspace .prism-io-r .prism-kv{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 6px;padding:3px 0;border:0;border-top:1px solid var(--border);border-radius:0;background:none;font-size:12px}.prism-io-r .prism-kv>:first-child{flex:1 1 90px;font-size:12px;color:var(--text2)}.prism-io-r .prism-kv>:nth-child(2){font-size:12.5px;font-weight:600;color:var(--text)}.prism-io-r .prism-kv--key>:nth-child(2){color:var(--accent)}.prism-io-r .prism-kv>:nth-child(3){font-size:11px;color:var(--text2)}',
        '#prism_workspace .prism-io-r .prism-note{margin:4px 0;font-size:12px}#prism_workspace .prism-io-r .prism-card{padding:0;border:0;background:none}',
        '.prism-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px}.prism-row>.wts-sp{flex:1 1 0}.prism-gap{margin-top:8px}.wts-b--s{height:26px;padding:0 8px}',
        '.prism-one{font-size:12px;line-height:16px;color:var(--text2);margin:6px 0}.prism-row>.prism-one{margin:0;min-width:0}',
        '.prism-file{position:relative;overflow:hidden;display:inline-flex;align-items:center}.prism-file>input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:0}.prism-file:focus-within{outline:2px solid var(--blue);outline-offset:1px}',
        '.prism-fname{flex:1 1 60px;min-width:0;font-size:12px;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
        '#prism_data_paste{min-height:0;height:110px;width:100%;font-family:monospace;font-size:12px}#prism_paste_fold{margin:0 0 6px}#prism_data_msg,#prism_unit_msg,#prism_clean_msg{font-size:12px;line-height:16px;color:var(--text2);overflow-wrap:anywhere}#prism_data_msg{min-height:16px}#prism_unit_msg{margin-top:6px}',
        '#prism_workspace .card-title.prism-row{display:flex;align-items:center}',
        '.prism-map{overflow:auto;max-height:max(150px,calc(var(--wts-room,600px) - 330px))}.prism-map table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px}.prism-map th{position:sticky;top:0;z-index:1;background:var(--bg2);text-align:left;font-size:11px;font-weight:500;color:var(--text3);padding:0 6px 3px 0}.prism-map th:nth-child(2){width:27%}.prism-map th:nth-child(3){width:33%}.prism-map th:nth-child(4){width:17%}.main[data-w=s] .prism-map th:nth-child(2){width:33%}.main[data-w=s] .prism-map th:nth-child(3){width:31%}',
        '.prism-map td{padding:2px 6px 2px 0;height:30px;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.prism-map td:last-child,.prism-map th:last-child{padding-right:0}.prism-map label{display:block;margin:0;font-size:12px;font-weight:500;color:var(--text);text-transform:none;letter-spacing:0;line-height:13px;max-height:26px;white-space:normal;overflow:hidden;overflow-wrap:anywhere}.prism-map select{width:100%;height:26px;padding:1px 4px;font-size:12px;min-width:0}.prism-map select.is-open{border-color:var(--yellow);color:var(--yellow)}',
        '.prism-say{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:6px;font-size:12px;color:var(--yellow)}',
        '#prism_data_stats .rbox{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 20px;margin:8px 0 0;padding:0;border:0;background:none}#prism_data_stats .rrow{padding:2.5px 0;font-size:12px;gap:8px}#prism_data_stats .rv{font-family:inherit;font-weight:600;color:var(--text);white-space:nowrap}.main[data-w=l] #prism_data_stats .rbox{grid-template-columns:minmax(0,1fr)}#prism_record_canvas,#prism_rate_canvas{display:block;width:100%;border-radius:6px}',
        '.prism-rates{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:flex-start}.prism-rates>*{min-width:0}.prism-rates>:first-child{flex:1 1 250px;max-width:300px}.prism-rates>:last-child{flex:3 1 320px}.main[data-w=s] .prism-rates>*{flex:1 1 100%;max-width:none}.prism-rates-t{overflow:auto;max-height:max(150px,calc(var(--wts-room,600px) - 170px))}.prism-rates-t th{position:sticky;top:0;background:var(--bg2);z-index:1}.prism-rates-t td{padding:2px 6px 2px 0}.prism-rates-t input{width:100%;height:26px;padding:2px 7px;font-size:13px}.prism-rates-t button{padding:0;width:26px;height:26px}',
        '.prism-railwrap{position:sticky;top:calc(var(--wts-stick,0px) + 2px);min-width:0}',
        '.prism-rail{background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:8px 10px;max-height:calc(var(--wts-room,100vh) - 2px);overflow:auto;font-size:12px;color:var(--text);min-width:0}',
        '.prism-railwrap--sheet{position:sticky;top:auto;bottom:calc(-1*var(--prism-foot,12px));z-index:28;margin:8px 0 calc(-1*var(--prism-foot,12px))}',
        '#prism_strip_period{padding-left:5px;padding-right:0;letter-spacing:-.2px}',
        '.prism-rail.prism-rail--sheet{max-height:none;overflow:visible;padding:0;border-bottom:0;background:var(--bg2);border-radius:10px 10px 0 0;box-shadow:0 -6px 18px rgba(0,0,0,.4)}',
        '.prism-rail-fb{display:flex;flex-direction:column;gap:8px}',
        '.prism-rail-fb-title{font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--text2)}',
        '.prism-rail-fb-row{display:flex;justify-content:space-between;gap:10px;min-width:0}',
        '.prism-rail-fb-row span{color:var(--text2)}',
        '.prism-rail-fb-row b{color:var(--text);font-weight:600;text-align:right;overflow-wrap:anywhere;min-width:0}',
        '.prism-rail-fb-warn{border-left:3px solid var(--yellow);padding:6px 8px;color:var(--text);background:var(--bg3)}',
        '.prism-rail-fb-hint{color:var(--text3)}',
        '.prism-sheetbar{width:100%;display:flex;align-items:center;gap:8px;min-height:44px;padding:8px 10px;background:transparent;border:0;color:var(--text);font-size:13px;font-weight:600;text-align:left;cursor:pointer}',
        '.prism-sheetbar span.prism-sheetbar-sum{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.prism-panels{display:flex;flex-direction:column}',
        '.prism-panel{padding:0;overflow:hidden}.prism-panels>.prism-panel{flex:none}',
        '.prism-panel-head{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;background:transparent;border:0;color:var(--accent);font-size:12.5px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;padding:6px 12px;cursor:pointer;text-align:left;min-height:34px}',
        '.prism-panel-body{padding:0 12px 10px;min-width:0}',
        // a card alone in its view needs no heading of its own: the small tab says it
        '.prism-panel-n{margin-left:auto;font-size:12px;font-weight:500;text-transform:none;letter-spacing:0;color:var(--text2)}',
        '.prism-panel.is-solo>.prism-panel-head{display:none}.prism-panel.is-solo>.prism-panel-body{padding-top:10px}',
        '.prism-error-card{border-color:var(--red)}',
        '.prism-error-note{font-size:12px;color:var(--red);line-height:1.5}',
        '.prism-note{font-size:12.5px;color:var(--text2);line-height:1.55}',
        '.prism-note b{color:var(--text)}',
        // a box to tick in a table is pressed anywhere in its cell
        '.prism-hit{display:flex;align-items:center;justify-content:center;min-width:26px;min-height:24px;cursor:pointer}',
        '#prism_workspace details>summary{line-height:24px}#prism_shell .wts-help-icon{opacity:1}.main:is([data-w=s],[data-w=m]) .prism-main :is(input,select,button,textarea,summary,[tabindex]){scroll-margin-bottom:64px}#prism_workspace .prism-crop-controls{--wts-n:2;--wts-fw:112px;--wts-uw:10px;column-gap:10px;margin-top:8px}#prism_workspace .prism-crop-controls>.is-row{--wts-fw:72px}.main[data-w=l] #prism_workspace .prism-crop-controls{--wts-fw:98px}.main[data-w=l] #prism_workspace .prism-crop-controls input{font-size:12.5px;padding:2px 5px}.main[data-w=l] #prism_workspace .prism-crop-controls>.is-row{--wts-fw:72px}.main[data-w=s] #prism_workspace .prism-crop-controls{--wts-n:1}#prism_workspace [data-well-accept],[data-well-estimates],#prism_well_accept_all,#prism_workspace [data-prism-cat]{min-height:24px}#prism_well_card label[for=prism_well_q_fromdata]{padding:2px 0}',
        '@media (pointer:coarse){#prism_workspace{--prism-tap:36px}#prism_workspace :is(input[type=number],input[type=text],input[type=search],input:not([type]),select,[data-prism-cat],[data-well-accept],[data-well-estimates],#prism_well_accept_all,.prism-linetools button){min-height:36px}#prism_row2 .wts-tabs--sub>.wts-tab,#prism_row2 .wts-tabs>button,#prism_strip .fg-item>:is(input,select){height:36px}#prism_workspace input[type=checkbox]{min-width:24px;min-height:24px}#prism_workspace .prism-crop-controls{--wts-n:1}#prism_workspace .prism-crop-controls,#prism_workspace .prism-crop-controls>.is-row{--wts-fw:128px}.main[data-w=m] #prism_workspace .prism-crop-controls{grid-template-columns:repeat(auto-fill,minmax(196px,1fr));--wts-fw:112px}.main[data-w=m] #prism_workspace .prism-crop-controls>.is-row{--wts-fw:80px}#prism_well_card .wts-line>.fg-item>label{-webkit-line-clamp:3}#prism_well_card label[for=prism_well_q_fromdata]{padding:6px 0;overflow:visible}#prism_well_card #prism_well_q_fromdata{margin-left:12px}#prism_workspace .prism-fp-times{--wts-uw:40px}#prism_workspace :is(.prism-map td,.prism-map label){white-space:normal;overflow:visible;overflow-wrap:anywhere}#prism_workspace .wts-fold-v{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal;overflow:hidden;overflow-wrap:anywhere;max-height:2.9em;line-height:1.4;min-width:76px}#prism_workspace .wts-fold-t{flex:0 1 auto}#prism_workspace details>summary{line-height:36px}#prism_workspace .prism-file{min-height:36px;display:inline-flex;align-items:center}#prism_workspace :is(.wts-seg,.wts-seg--in)>button{height:36px}#prism_row2 .wts-tabs>*{min-height:36px}#prism_workspace :is(.btn,.prism-btn,.prism-ft-btn,.prism-skc-btn,.prism-ws-btn,.prism-gas-btn):not(.prism-panel-head){min-height:36px}#prism_workspace .wts-b{min-height:36px}#prism_workspace :is(.prism-fp-times,.prism-fitopt,.prism-fitt) :is(input[type=number],select){height:36px;font-size:16px}#prism_workspace .prism-fitopt .prism-field input{width:66px}.prism-fitopt{flex-wrap:wrap}.prism-fitopt .prism-field--obj{flex:1 1 112px}#prism_workspace .prism-fitt td>input[type=number]{width:92px;padding:2px 4px}#prism_workspace .prism-fitt .prism-hit{min-width:26px}#prism_rail button{min-height:36px}.prism-hit{min-height:36px;min-width:36px}#prism_workspace .prism-field{min-height:36px}.prism-map td{height:42px}.prism-map select,.prism-rates-t input{height:36px;font-size:16px}.prism-rates-t button{width:36px;height:36px}.wts-b--s{height:36px}.prism-panel-head{min-height:44px}#prism_row2 .wts-b{height:36px}.prism-vt-l input{height:36px;font-size:16px;width:62px}.wts-bar>#prism_testtype{font-size:16px}.prism-qback{height:24px;top:0}}'
    ].join('\n');

    function ensureCss() {
        if (!hasDoc() || document.getElementById(CSS_ID)) return;
        const s = document.createElement('style');
        s.id = CSS_ID;
        s.textContent = CSS;
        (document.head || document.body || document.documentElement).appendChild(s);
    }

    // ── markup ──
    function markup(P) {
        const steps = [1, 2, 3, 4, 5].map(n => {
            const s = STEPS[n], lbl = stepLabel(n), on = n === P.step;
            return '<button type="button" class="wts-tab prism-step" role="tab" id="prism_step_btn_' + n + '" data-prism-step="' + n + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '"' +
                   ' data-help="' + stepHelp(n) + '" title="' + PRiSM_escHTML(lbl) + '">' +
                   '<span class="wts-mk prism-step-tick" id="prism_step_tick_' + n + '" aria-hidden="true"></span>' +
                   '<span class="prism-step-num" aria-hidden="true">' + s.num + '</span>' +
                   '<span class="prism-step-label">' + PRiSM_escHTML(stepShort(n)) + '</span></button>';
        }).join('');
        const sub = SUBTABS.map(t =>
            '<button type="button" class="tab-btn" role="tab" data-prism-tab="' + t.tab + '">' + PRiSM_escHTML(t.label) + '</button>'
        ).join('');
        const tt = ['auto', 'drawdown', 'buildup', 'injection', 'falloff', 'rate', 'combined'].map(v =>
            '<option value="' + v + '">' + PRiSM_escHTML(TEST_LABELS[v]) + '</option>'
        ).join('') + PRiSM_modeExtKeys().map(k =>
            '<option value="' + PRiSM_escHTML(k) + '">' + PRiSM_escHTML(extOf(k).listLabel || extOf(k).label) + '</option>'
        ).join('');
        let tabs = '';
        // an extension mode may mount the C7 panels of some tabs above the tab body (ext.panelsFirst = [tab numbers]): DFIT puts
        // its Tests / demo card above the generic data cards; built-in modes keep the body first
        const pxt = extOf(P.mode), pFirst = (pxt && Array.isArray(pxt.panelsFirst)) ? pxt.panelsFirst : [];
        for (let i = 1; i <= 7; i++) {
            const tb = '<div id="prism_tab_' + i + '" class="prism-tab" style="display:none;"></div>',
                  pn = '<div id="prism_tab_' + i + '_panels" class="prism-panels" style="display:none;"></div>';
            tabs += pFirst.indexOf(i) !== -1 ? pn + tb : tb + pn;
        }
        return '' +
        '<div class="prism-shell" id="prism_shell" data-mode="' + PRiSM_escHTML(P.mode) + '" data-help="prism">' +
          '<div class="wts-top">' +
            '<div class="wts-bar" id="prism_header">' +
              '<nav class="wts-tabs prism-steps" id="prism_steps" role="tablist" aria-label="Analysis steps" data-rp-nosnap>' + steps + '</nav>' +
              '<select class="wts-b" id="prism_testtype" aria-label="Test type" title="Test type — drives the Δp sign, reference pressure and which models and plots are offered">' + tt + '</select>' +
              '<button type="button" class="wts-b wts-b--ic" id="prism_undo" title="Undo" aria-label="Undo" data-more>↶</button>' +
              '<button type="button" class="wts-b wts-b--ic" id="prism_redo" title="Redo" aria-label="Redo" data-more>↷</button>' +
              '<span class="wts-sp"></span>' +
              '<span class="is-soft" id="prism_status"></span>' +
              (curExt() && typeof curExt().sendTo === 'function' ? '<span class="wts-m" id="prism_sendto_m" data-more="rare"><button type="button" class="wts-b" id="prism_sendto" data-rp-nosnap>Send to ▾</button><div class="wts-p"></div></span>' : '') +
              '<button type="button" class="wts-b wts-more" id="prism_tools_btn" aria-haspopup="dialog" aria-expanded="false" title="More tools, and a search over all of them" data-rp-nosnap>More ▾</button>' +
              '<button type="button" class="wts-b" id="prism_analyse_btn" data-end title="Run the automatic analysis on the current data">▶ Analyse</button>' +
            '</div>' +
            '<div class="card wts-strip rp-skip" id="prism_strip" data-no-persist data-help="strip" style="display:none;"></div>' +
          '</div>' +
          '<div class="prism-units-note" id="prism_units_note" role="note"' + (isMetric() ? '' : ' hidden') + '>' +
            PRiSM_escHTML(UNITS_NOTE) + '</div>' +
          '<div class="prism-body wts-body" id="prism_body">' +
            '<div class="prism-workspace" id="prism_workspace" role="tabpanel" aria-labelledby="prism_step_btn_' + P.step + '">' +
              '<div class="tabs prism-subtabs" id="prism_tabs" role="tablist" aria-label="Model and fit" aria-hidden="true" style="display:none;">' + sub + '</div>' +
              '<div class="wts-row2" id="prism_row2" hidden><span id="prism_viewtools" style="display:contents"></span></div>' +
              '<div class="prism-main" id="prism_main">' +
                '<div id="prism_step2" class="prism-stepview" style="display:none;"></div>' +
                // generic step-view host, only in a workspace mode (built-in markup unchanged)
                (curExt() ? '<div id="prism_stepview" class="prism-stepview" style="display:none;"></div>' : '') +
                tabs +
              '</div>' +
            '</div>' +
            '<div class="prism-railwrap" id="prism_railwrap" data-help="rail">' +
              '<aside class="prism-rail" id="prism_rail" aria-label="Results"></aside>' +
            '</div>' +
          '</div>' +
        '</div>';
    }

    function wire(root) {
        if (window.WTS_ui && window.WTS_ui.markOnPress) window.WTS_ui.markOnPress(byId('prism_workspace'));      // the first press into a filled number field marks it
        const q = (sel) => (root && root.querySelector) ? root.querySelector(sel) : null;
        const qa = (sel) => (root && root.querySelectorAll) ? Array.prototype.slice.call(root.querySelectorAll(sel)) : [];
        qa('[data-prism-step]').forEach(b => { b.onclick = () => gotoStep(parseInt(b.getAttribute('data-prism-step'), 10)); });
        qa('#prism_tabs [data-prism-tab]').forEach(b => { b.onclick = () => setTab(parseInt(b.getAttribute('data-prism-tab'), 10)); });
        const sel = q('#prism_testtype');
        if (sel) sel.onchange = () => onTestType(sel.value);
        const an = q('#prism_analyse_btn');
        if (an) an.onclick = analyse;
        const un = q('#prism_undo');
        if (un) un.onclick = () => callHistory('PRiSM_undo');
        const re = q('#prism_redo');
        if (re) re.onclick = () => callHistory('PRiSM_redo');
        const to = q('#prism_sendto');
        if (to && window.WTS_ui && window.WTS_ui.menu) window.WTS_ui.menu(to, to.nextElementSibling, { rows: () => { const x = curExt(); return x && typeof x.sendTo === 'function' ? x.sendTo() : []; } });
        const tb = q('#prism_tools_btn');
        if (tb) tb.onclick = openTools;
    }

    function setStatus(text, tone) {
        const el = byId('prism_status');
        if (!el) return;
        el.textContent = el.title = text || '';
        el.classList.toggle('is-bad', tone === 'bad');
        el.classList.toggle('is-good', tone === 'good');
        if (text && hasWin() && window.WTS_ui) window.WTS_ui.say(text);
    }

    // ── viewport: desktop column vs bottom sheet ──
    function applyViewport() {
        if (!shellPresent()) return;
        const narrow = isNarrow();
        const bodyEl = byId('prism_body'), rail = byId('prism_rail'), wrap = byId('prism_railwrap');
        const was = !!(rail && rail.classList.contains('prism-rail--sheet'));
        if (bodyEl) bodyEl.classList.toggle('prism-body--narrow', narrow);
        if (wrap) {
            wrap.classList.toggle('prism-railwrap--sheet', narrow);
            if (narrow) wrap.setAttribute('data-wts-low', ''); else wrap.removeAttribute('data-wts-low');      // a message of the app stands above it (WTS_ui.done)
            // the sheet lies on the lower edge of the page, whatever the page keeps free there (phone 24 px)
            const pg = byId('pgBody'), f = narrow && pg && typeof window.getComputedStyle === 'function' ? parseFloat(window.getComputedStyle(pg).paddingBottom) : NaN;
            if (f >= 0 && f < 60) wrap.style.setProperty('--prism-foot', f + 'px');
        }
        if (rail) rail.classList.toggle('prism-rail--sheet', narrow);
        if (rail && was !== narrow) refreshRail();
    }

    function onViewportChange() {
        if (!shellPresent()) return;
        applyViewport();
        if (kit()) { side(VP ? PRiSM_viewRows(state().step).find(x => x.id === VP.P.id()) : null); fitPlots(); }
    }

    // PRiSM is deliberately field-unit only (psia, h, STB/d | Mscf/d, md, ft,
    // cp, 1/psi): the units layer (22) does not convert it. In Metric mode the
    // shell says so instead of showing field-unit labels without comment.
    const UNITS_NOTE = 'Type any unit. Results stay in field units (psia, STB/d, md, ft).';
    function isMetric() {
        try {
            const U = hasWin() ? window.WTS_units : null;
            if (U && typeof U.getSystem === 'function') return U.getSystem() === 'metric';
            return hasWin() && window.WTS_unitsSystem === 'metric';
        } catch (e) { return false; }
    }
    function syncUnitsNote() {
        const el = byId('prism_units_note');
        if (!el) return;
        if (isMetric()) el.removeAttribute('hidden'); else el.setAttribute('hidden', '');
    }
    function ensureListeners() {
        if (listenersOn || !hasWin()) return;
        listenersOn = true;
        if (hasDoc() && typeof document.addEventListener === 'function') document.addEventListener('wts:unit-system-changed', syncUnitsNote);
        if (typeof window.addEventListener === 'function') {
            STATE_EVENTS.forEach(t => window.addEventListener(t, onStateEvent));
        }
        try {
            if (typeof window.matchMedia === 'function') {
                mql = window.matchMedia(NARROW_MQ);
                if (mql && typeof mql.addEventListener === 'function') mql.addEventListener('change', onViewportChange);
                else if (mql && typeof mql.addListener === 'function') mql.addListener(onViewportChange);
                else mql = null;
            }
        } catch (e) { mql = null; }
        // Always listen to resize too: some embedded / emulated viewports resize
        // without firing the media-query change event (applyViewport is idempotent).
        if (typeof window.addEventListener === 'function') window.addEventListener('resize', onViewportChange);
    }

    function onStateEvent(e) {
        const t = e && e.type;
        if (t === 'prism:well-changed' || t === 'prism:dataset-loaded' || t === 'prism:dataset-cleared' || t === 'prism:period-changed') {
            stateVer++;
            adataCache = null;
        }
        if (!shellPresent()) return;
        const P = state();
        if (P.step === 2 && !extStepView(2) && (t === 'prism:dataset-loaded' || t === 'prism:dataset-cleared') &&
            !(hasWin() && window.PRiSM_stepViews && typeof window.PRiSM_stepViews[2] === 'function')) {
            renderStep2();
        }
        refresh();
    }

    // ── cached per-refresh facts (analysis data is the expensive one) ──
    function activePeriod() {
        const st = hasWin() ? window.PRiSM_state : null;
        const ap = st ? st.activePeriod : null;
        return (ap != null && ap !== '' && isFinite(ap) && +ap >= 0) ? +ap : null;
    }

    function periodCount(ds) {
        if (!ds || !ds.t || !ds.t.length) return 0;
        if (typeof window.PRiSM_detectPeriods === 'function' && ds.q && ds.q.length === ds.t.length) {
            try {
                const r = window.PRiSM_detectPeriods(ds.t, ds.q);
                if (Array.isArray(r) && r.length) return r.length;
                if (r && Array.isArray(r.periods) && r.periods.length) return r.periods.length;
            } catch (e) { /* fall back */ }
        }
        const q = ds.q;
        if (!q || !q.length) return 1;
        let maxQ = 0;
        for (let i = 0; i < q.length; i++) if (isFinite(q[i]) && Math.abs(q[i]) > maxQ) maxQ = Math.abs(q[i]);
        if (!(maxQ > 0)) return 1;
        const thr = 0.01 * maxQ;
        let n = 1;
        for (let i = 1; i < q.length; i++) {
            if (isFinite(q[i]) && isFinite(q[i - 1]) && Math.abs(q[i] - q[i - 1]) > thr) n++;
        }
        return n;
    }

    function lastFit() {
        if (!hasWin()) return null;
        if (typeof window.PRiSM_getLastFit === 'function') {
            try { return window.PRiSM_getLastFit() || null; } catch (e) { return null; }
        }
        const st = window.PRiSM_state;
        return (st && st.lastFit) ? st.lastFit : null;
    }

    function analysisData(ds) {
        if (typeof window.PRiSM_getAnalysisData !== 'function') return null;
        const st = window.PRiSM_state || {};
        const key = [stateVer, activePeriod(), st.timeFn || '', st.bourdetL == null ? '' : st.bourdetL].join('|');
        if (adataCache && adataCache.ds === ds && adataCache.key === key) return adataCache.value;
        let v;
        try { v = window.PRiSM_getAnalysisData(); } catch (e) { v = { ok: false, reason: e && e.message }; }
        adataCache = { ds: ds, key: key, value: v };
        return v;
    }

    function snapshot() {
        const ds = hasWin() ? window.PRiSM_dataset : null;
        const has = !!(ds && ds.t && ds.t.length);
        const snap = { ds: ds, has: has, adata: null, fit: lastFit(), well: null,
                       nPeriods: has ? periodCount(ds) : 0, activePeriod: activePeriod() };
        if (has) snap.adata = analysisData(ds);
        if (typeof window.PRiSM_getWell === 'function') { try { snap.well = window.PRiSM_getWell(); } catch (e) { snap.well = null; } }
        return snap;
    }

    function stepStatus(snap) {
        snap = snap || snapshot();
        const ext = curExt();
        if (ext && typeof ext.status === 'function') {
            let r = null;
            try { r = ext.status(snap); } catch (e) { r = null; }
            if (r && typeof r === 'object') {
                const o = {};
                for (let n = 1; n <= 5; n++) o[n] = (n === 5 && r[5] === undefined) ? true : !!r[n];
                return o;
            }
        }
        const s = { 1: snap.has, 2: false, 3: false, 4: false, 5: true };
        if (snap.has) {
            s[2] = snap.activePeriod != null || snap.nPeriods <= 1;
            if (typeof window.PRiSM_getAnalysisData === 'function') s[3] = !!(snap.adata && snap.adata.ok);
            else {
                const p = snap.ds.p;
                s[3] = !!(p && p.length >= 3 && snap.ds.t.length === p.length);
            }
        }
        const f = snap.has ? snap.fit : null;      // a fit without its record is nothing done
        s[4] = !!(f && f.converged && !f.stale);
        return s;
    }

    // ── labels ──
    function datasetLabel(ds) {
        if (!ds || !ds.t || !ds.t.length) return 'No data loaded';
        const name = ds.name || (ds.source === 'sample' ? 'Demo data' : 'Data');
        let n = String(ds.t.length);
        if (!_f47dc()) n = n.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return name + ' · ' + n + ' pts';
    }
    function _f47dc() { var NF = (typeof window !== 'undefined' ? window : globalThis).WTS_numFormat; try { return !!(NF && NF.decimalComma && NF.decimalComma()); } catch (e) { return false; } }   // 4.7: decimal-comma option on → no thousands separator, decimal comma

    function storedTestType(snap) {
        let tt = null;
        if (snap && snap.well && snap.well.testType) tt = snap.well.testType;
        if (!tt && hasWin() && window.PRiSM_pvt && window.PRiSM_pvt.testType) tt = window.PRiSM_pvt.testType;
        if (!tt) tt = state().testType;
        return TEST_TYPES.indexOf(tt) !== -1 ? tt : 'auto';
    }

    function chipValue(snap) {
        const P = state();
        if (P.mode === 'decline') return 'rate';
        if (P.mode === 'combined') return 'combined';
        if (extOf(P.mode)) return P.mode;
        return storedTestType(snap);
    }

    function inferredTestType(snap) {
        const a = snap && snap.adata;
        const tt = a && a.testType;
        return (TEST_TYPES.indexOf(tt) !== -1 && tt !== 'auto') ? tt : null;
    }

    function fmtNum(v) {
        if (typeof v !== 'number' || !isFinite(v)) return '—';
        const a = Math.abs(v);
        if (a !== 0 && (a < 1e-3 || a >= 1e6)) return v.toExponential(2);
        return String(+v.toPrecision(4));
    }

    // ── refresh header / steps / rail ──
    function refreshHeader(snap) {
        const P = state();
        const shell = byId('prism_shell');
        if (shell) shell.setAttribute('data-mode', P.mode);
        const sel = byId('prism_testtype');
        if (sel) {
            const inf = inferredTestType(snap);
            const autoOpt = sel.querySelector ? sel.querySelector('option[value="auto"]') : null;
            if (autoOpt) autoOpt.textContent = inf ? 'Auto: ' + TEST_LABELS[inf].toLowerCase() : 'Auto-detect';
            const v = chipValue(snap);
            if (sel.value !== v) sel.value = v;
        }
        const hist = (fnName, canName, id) => {
            const b = byId(id);
            if (!b) return;
            const has = typeof window[fnName] === 'function';
            let can = has;
            if (has && typeof window[canName] === 'function') { try { can = !!window[canName](); } catch (e) { can = true; } }
            b.disabled = !can;
            if (!has) b.title = (id === 'prism_undo' ? 'Undo' : 'Redo') + ' is not available in this build';
        };
        hist('PRiSM_undo', 'PRiSM_canUndo', 'prism_undo');
        hist('PRiSM_redo', 'PRiSM_canRedo', 'prism_redo');
        // ▶ Analyse is orange while there is no fit or the inputs changed after it (page kit 3.4, 3.11: chip in the header, reason in its tooltip)
        const f = snap.has ? snap.fit : null, U = kit(), run = byId('prism_analyse_btn');
        if (!U || !run) return;
        let why = f && f.stale ? f.staleVals || f.staleText || 'The data or the model changed after the fit' : '';
        if (!why && f && typeof window.PRiSM_fitPeriodNote === 'function') { try { why = window.PRiSM_fitPeriodNote(f, snap.adata) || ''; } catch (e) { why = ''; } }
        // a workspace mode answers for itself: ext.runState() = {done, why}
        const ext = curExt();
        let xs = null;
        if (ext) { try { xs = typeof ext.runState === 'function' ? ext.runState() : null; } catch (e) { xs = null; } why = (xs && xs.why) || ''; }
        if ((U.staleWhy() || '') !== why) U.stale(!!why, { why: why, run: run });
        run.classList.toggle('wts-b--main', snap.has && run.getAttribute('aria-busy') !== 'true' && (ext ? !!xs && (!xs.done || !!why) : !f || !!why));
        const to = byId('prism_sendto');
        if (to) to.disabled = !snap.has;
    }

    function refreshSteps(snap) {
        const P = state();
        const done = stepStatus(snap);
        let now = '';
        for (let n = 1; n <= 5; n++) {
            const b = byId('prism_step_btn_' + n);
            if (!b) continue;
            const active = (n === P.step), warn = n === 4 && snap.has && !!snap.fit && !!snap.fit.stale;
            b.classList.toggle('is-active', active);
            b.classList.toggle('is-done', !!done[n] && n < 5);
            b.setAttribute('aria-selected', active ? 'true' : 'false');
            b.setAttribute('tabindex', active ? '0' : '-1');
            if (active) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
            const tick = byId('prism_step_tick_' + n);
            if (tick) { tick.textContent = (n < 5 && done[n]) ? '✓' : warn ? '⚠' : ''; tick.classList.toggle('is-warn', warn); }
            b.setAttribute('data-help', stepHelp(n));
            b.title = stepLabel(n) + (n < 5 ? (done[n] ? ' — done' : warn ? ' — inputs changed after the fit' : ' — to do') : '');
            b.setAttribute('aria-label', b.title.replace(' — ', ', '));
            if (n === 1 && snap.has) b.title += ' · ' + datasetLabel(snap.ds);      // which file is loaded
            now += (tick ? tick.textContent : '') + '|';
        }
        const ws = byId('prism_workspace');
        if (ws) ws.setAttribute('aria-labelledby', 'prism_step_btn_' + P.step);
        if (now !== marks) { marks = now; const U = kit(); if (U) U.bar(byId('prism_header')); }      // a mark more or less: the bar may need another form
    }

    function fallbackRail(rail, snap) {
        const rows = [];
        const row = (k, v) => rows.push('<div class="prism-rail-fb-row"><span>' + PRiSM_escHTML(k) + '</span><b>' + PRiSM_escHTML(v) + '</b></div>');
        row('Dataset', datasetLabel(snap.ds));
        const cv = chipValue(snap), inf = inferredTestType(snap);
        row('Test', cv === 'auto' ? ('Auto' + (inf ? ' — ' + TEST_LABELS[inf].toLowerCase() : '')) : TEST_LABELS[cv]);
        const f = snap.fit;
        let summary = snap.has ? datasetLabel(snap.ds) : 'No data loaded';
        if (f) {
            const ph = f.phys || {};
            const model = f.modelKey || f.model || '—';
            row('Model', model);
            if (typeof ph.k === 'number' && isFinite(ph.k)) row('k', fmtNum(ph.k) + ' md');
            if (typeof ph.kh === 'number' && isFinite(ph.kh)) row('kh', fmtNum(ph.kh) + ' md·ft');
            if (typeof ph.S === 'number' && isFinite(ph.S)) row('Skin S', fmtNum(ph.S));
            if (typeof ph.C === 'number' && isFinite(ph.C)) row('C', fmtNum(ph.C) + ' bbl/psi');
            const r2 = (typeof f.r2 === 'number') ? f.r2 : f.R2;
            if (typeof r2 === 'number' && isFinite(r2)) row('Fit R²', r2.toFixed(4) + (f.converged ? ' ✓' : ''));
            summary = model + (typeof ph.k === 'number' && isFinite(ph.k) ? ' · k ' + fmtNum(ph.k) + ' md' : '') +
                      (typeof ph.S === 'number' && isFinite(ph.S) ? ' · S ' + fmtNum(ph.S) : '');
        }
        const missing = (snap.well && Array.isArray(snap.well.missing)) ? snap.well.missing : [];
        let html = '<div class="prism-rail-fb">' +
                   '<div class="prism-rail-fb-title">Results</div>' + rows.join('');
        if (missing.length) html += '<div class="prism-rail-fb-warn">⚠ Missing well inputs: ' + PRiSM_escHTML(missing.join(', ')) + '</div>';
        if (!f) html += '<div class="prism-rail-fb-hint">' + (snap.has ? 'No fit yet — press ▶ Analyse or fit a model on step ④.' : 'Load a file or press Example in ① Data.') + '</div>';
        html += '</div>';
        if (rail.classList.contains('prism-rail--sheet')) {
            rail.innerHTML =
                '<button type="button" class="prism-sheetbar" id="prism_rail_sheetbar" aria-expanded="' + (railExpanded ? 'true' : 'false') + '" aria-controls="prism_rail_body">' +
                '<span class="prism-sheetbar-sum">' + PRiSM_escHTML(summary) + '</span><span aria-hidden="true">' + (railExpanded ? '▾' : '▴') + '</span></button>' +
                '<div id="prism_rail_body" style="display:' + (railExpanded ? 'block' : 'none') + '; max-height:70vh; overflow:auto; padding:4px 4px 8px;">' + html + '</div>';
            const bar = rail.querySelector ? rail.querySelector('#prism_rail_sheetbar') : null;
            if (bar) bar.onclick = () => { railExpanded = !railExpanded; fallbackRail(rail, snapshot()); };
        } else {
            rail.innerHTML = html;
        }
    }

    function refreshRail(snap) {
        const rail = byId('prism_rail');
        if (!rail) return;
        if (hasWin() && typeof window.PRiSM_renderRail === 'function') {
            try { window.PRiSM_renderRail(rail); }
            catch (e) {
                if (typeof console !== 'undefined') console.warn('PRiSM_renderRail failed:', e);
                rail.innerHTML = '<div class="prism-error-note" role="alert">Results unavailable: ' + PRiSM_escHTML(e && e.message) + '</div>';
            }
            return;
        }
        const ext = curExt();
        if (ext && typeof ext.rail === 'function') {
            try { ext.rail(rail); return; } catch (e) { if (typeof console !== 'undefined') console.warn('PRiSM mode rail failed:', e); }
        }
        fallbackRail(rail, snap || snapshot());
    }

    function refresh(opts) {
        if (!shellPresent()) return;
        if (opts && opts.stepView) {
            const P0 = state();
            if (extStepView(P0.step)) renderStepView(P0.step);
        }
        if (refreshing) { refreshAgain = true; return; }
        const railNow = byId('prism_rail');
        if (railNow && isNarrow() !== railNow.classList.contains('prism-rail--sheet')) applyViewport();
        refreshing = true;
        let guard = 0;
        try {
            do {
                refreshAgain = false;
                const snap = snapshot();
                refreshHeader(snap);
                refreshSteps(snap);
                refreshRail(snap);
                if (typeof window.PRiSM_renderStrip === 'function') window.PRiSM_renderStrip();
            } while (refreshAgain && ++guard < 3);
        } finally {
            refreshing = false;
            refreshCount++;
        }
    }

    // ── show / hide the step views ──
    function showStep(n, tab) {
        for (let i = 1; i <= 7; i++) {
            const disp = (i === tab) ? 'block' : 'none';
            const t = byId('prism_tab_' + i);
            if (t) t.style.display = disp;
            const p = byId('prism_tab_' + i + '_panels');
            if (p) p.style.display = (i === tab) ? '' : 'none';
        }
        const ext = curExt();
        const sv = extStepView(n, ext);
        const s2 = byId('prism_step2');
        if (s2) s2.style.display = (n === 2 && !sv && !tab) ? 'block' : 'none';
        const hostV = byId('prism_stepview');
        if (hostV) hostV.style.display = sv ? 'block' : 'none';
        const sub = byId('prism_tabs');
        if (sub) {
            sub.style.display = (n === 4 && !ext) ? 'flex' : 'none';
            const btns = sub.querySelectorAll ? sub.querySelectorAll('[data-prism-tab]') : [];
            Array.prototype.forEach.call(btns, b => {
                const on = parseInt(b.getAttribute('data-prism-tab'), 10) === tab;
                b.classList.toggle('active', on);
                b.setAttribute('aria-selected', on ? 'true' : 'false');
            });
        }
    }

    // ext step views render into #prism_stepview (any step n)
    function renderStepView(n) {
        const host = byId('prism_stepview');
        const fn = extStepView(n);
        if (!host || !fn) return false;
        try { fn(host); }
        catch (e) {
            if (typeof console !== 'undefined') console.warn('PRiSM step view ' + n + ' failed:', e);
            PRiSM_renderTabError(host, 0, e);
            const title = host.querySelector ? host.querySelector('.card-title') : null;
            if (title) title.textContent = stepLabel(n) + ' could not be displayed';
        }
        return true;
    }
    function renderStepHost(n, tab) {
        if (extStepView(n)) renderStepView(n);
        else if (tab) PRiSM_renderTab(tab);
        else renderStep2();
    }

    function renderStep2() {
        const host = byId('prism_step2');
        if (!host) return;
        const fn = hasWin() && window.PRiSM_stepViews ? window.PRiSM_stepViews[2] : null;
        if (typeof fn === 'function') {
            try { fn(host); }
            catch (e) {
                if (typeof console !== 'undefined') console.warn('PRiSM step ② view failed:', e);
                PRiSM_renderTabError(host, 0, e);
                const title = host.querySelector ? host.querySelector('.card-title') : null;
                if (title) title.textContent = 'Flow periods could not be displayed';
            }
            return;
        }
        const ds = hasWin() ? window.PRiSM_dataset : null;
        const has = !!(ds && ds.t && ds.t.length);
        const n = has ? periodCount(ds) : 0;
        let msg;
        if (!has) msg = 'No data is loaded yet. Load a file or press Example in ① Data first.';
        else if (!ds.p) msg = 'This dataset has rates but no pressure — it is analysed as a rate history (decline).';
        else if (n <= 1) msg = 'The data is one flow period at a constant rate, so it is analysed as a single period.';
        else msg = 'The rate history has <b>' + n + ' flow periods</b>. Pick the period to analyse on step ③ (Diagnose); Δt restarts at the start of that period.';
        host.innerHTML =
            '<div class="card">' +
            '<div class="card-title">Flow periods</div>' +
            '<div class="prism-note">' + msg + '</div>' +
            '<div class="prism-note" style="margin-top:8px;">To trim the start or end of the record, use the crop tool on step ①.</div>' +
            '<div style="margin-top:12px; display:flex; flex-wrap:wrap; gap:8px;">' +
            '<button type="button" class="btn btn-secondary" id="prism_step2_crop">Open the crop tool</button>' +
            (has && ds.p ? '<button type="button" class="btn btn-primary" id="prism_step2_next">Go to Diagnose ›</button>' : '') +
            '</div></div>';
        const crop = host.querySelector ? host.querySelector('#prism_step2_crop') : null;
        if (crop) crop.onclick = () => focusCrop();
        const next = host.querySelector ? host.querySelector('#prism_step2_next') : null;
        if (next) next.onclick = () => gotoStep(3);
    }

    function focusCrop() {
        showView(1, 'clean', 'crop');
        const el = byId('prism_crop_tool_host') || byId('prism_tab_1_panels');
        if (el && typeof el.scrollIntoView === 'function') { try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* ignore */ } }
    }

    // ── navigation ──
    function gotoStep(n, opts) {
        opts = opts || {};
        n = parseInt(n, 10);
        if (!(n >= 1 && n <= 5)) return false;
        const P = state();
        const prev = P.step, v = viewFor(n, opts), ask = parseInt(opts.tab, 10);
        if (n === 4) P.sub4 = ask === 4 ? 4 : (v && v.tab) || 6;
        const tab = v && v.tab && !extStepView(n) && !(n === 4 && ask === 4) ? v.tab : tabForStep(n, P);
        if (v) viewId[n] = v.id;
        P.step = n;
        if (tab) P.tab = tab;
        if (!shellPresent()) return true;
        if (VP && VP.step !== n) dropViews();      // before the step is drawn: the old list would keep its parts closed
        if (!v || !v.side) { const m = byId('prism_main'); if (m) m.removeAttribute('data-side'); }      // the step is drawn at its full width
        showStep(n, tab);
        making = true;                             // one look at the views, after the step is drawn
        try { renderStepHost(n, tab); } finally { making = false; }
        syncViews(v && v.id);
        const before = refreshCount;
        PRiSM_emit('prism:step-changed', { step: n, prev: prev, tab: tab });
        if (refreshCount === before) refresh();   // no listener reached (e.g. events unavailable)
        if (prev !== n && kit()) window.WTS_panes.changed('prism', String(n), String(prev));
        return true;
    }

    function setTab(n) {
        n = parseInt(n, 10);
        if (!(n >= 1 && n <= 7)) return false;
        return gotoStep(STEP_FOR_TAB[n], { tab: n });
    }

    function setMode(m) {
        if (modes().indexOf(m) === -1) return false;
        const P = state();
        const prev = P.mode;
        const changed = prev !== m;
        const prevExt = changed ? extOf(prev) : null;
        if (prevExt && typeof prevExt.onLeave === 'function') {
            try { prevExt.onLeave(m, true); /* true: chosen on the page; opening a project calls it without */ } catch (e) { if (typeof console !== 'undefined') console.warn('PRiSM mode onLeave failed:', e); }
        }
        P.mode = m;
        if (body && body.querySelector && body.querySelector('#prism_shell')) renderPRiSM(body);
        const ext = changed ? extOf(m) : null;
        if (ext && typeof ext.onEnter === 'function') {
            try { ext.onEnter(prev); } catch (e) { if (typeof console !== 'undefined') console.warn('PRiSM mode onEnter failed:', e); }
        }
        if (changed) PRiSM_emit('prism:mode-changed', { mode: m });
        return true;
    }

    function onTestType(v) {
        const P = state();
        if (v === 'rate') { setMode('decline'); return; }
        if (v === 'combined') { setMode('combined'); return; }
        if (extOf(v)) { setMode(v); return; }
        if (TEST_TYPES.indexOf(v) === -1) return;
        if (typeof window.PRiSM_setWell === 'function') {
            try { window.PRiSM_setWell({ testType: v }, { source: 'user' }); }
            catch (e) { if (typeof console !== 'undefined') console.warn('PRiSM_setWell(testType) failed:', e); }
        } else {
            P.testType = v;
            stateVer++; adataCache = null;
        }
        if (P.mode !== 'transient') setMode('transient');
        else refresh();
    }

    function analyse() {
        if (hasWin() && typeof window.PRiSM_cancelAnalyse === 'function' && window.PRiSM_cancelAnalyse()) return;      // it reads Cancel while a run goes on
        setStatus('');
        if (hasWin() && typeof window.PRiSM_analyse === 'function') {
            let r;
            try { r = window.PRiSM_analyse(); }
            catch (e) { setStatus('Analysis failed: ' + (e && e.message ? e.message : e), 'bad'); return; }
            if (r && typeof r.then === 'function') {
                r.then(() => refresh(), (e) => { setStatus('Analysis failed: ' + (e && e.message ? e.message : e), 'bad'); refresh(); });
            } else refresh();
            return;
        }
        const ext = curExt();
        if (ext && typeof ext.analyse === 'function') {
            let r2;
            try { r2 = ext.analyse({}); }
            catch (e) { setStatus('Analysis failed: ' + (e && e.message ? e.message : e), 'bad'); return; }
            if (r2 && typeof r2.then === 'function') r2.then(() => refresh(), () => refresh()); else refresh();
            return;
        }
        // Without the one-click pipeline, open the regression view.
        gotoStep(4, { tab: 6 });
        setStatus('Automatic analysis is not available in this build — fit a model here.');
    }

    function callHistory(fnName) {
        if (!hasWin() || typeof window[fnName] !== 'function') return;
        try { window[fnName](); }
        catch (e) { setStatus((fnName === 'PRiSM_undo' ? 'Undo' : 'Redo') + ' failed: ' + (e && e.message ? e.message : e), 'bad'); }
        refresh();
    }

    // ── More ▾: the drawer with its search (37-prism-workflow.js) ──
    function openTools() {
        if (!hasWin() || typeof window.PRiSM_openTools !== 'function') { setStatus('More tools are not available in this build.', 'bad'); return; }
        try { window.PRiSM_openTools(); }
        catch (e) { setStatus('Tools failed to open: ' + (e && e.message ? e.message : e), 'bad'); }
    }

    // ── dataset on first open / after a reload ──
    // Empty dataset → promote the persisted Data-tab text (C8), else seed the
    // demo data unless the user cleared it.
    function autoPromote() {
        const ds = window.PRiSM_dataset;
        if (ds && ds.t && ds.t.length) return false;
        const text = PRiSM_persistedPaste();
        if (text && text.trim()) {
            const isSample = text.trim() === PRiSM_DEFAULT_SAMPLE_CSV.trim();
            const meta = isSample ? { name: 'Demo data', source: 'sample' } : { source: 'restored' };
            const built = PRiSM_datasetFromTextAny(text, meta);
            if (built) {
                if (isSample) { built.name = 'Demo data'; built.source = 'sample'; }
                PRiSM_commitDataset(built, { source: 'restored' });
                // Re-apply a crop window saved for this record (12-data-crop.js).
                if (typeof window.PRiSM_restorePersistedCrop === 'function') {
                    try { window.PRiSM_restorePersistedCrop(); } catch (e) { /* optional */ }
                }
                return true;
            }
            return false;
        }
        return PRiSM_seedDefaultSample('prism_data_paste');
    }

    function render(bodyEl) {
        if (!bodyEl) return;
        if (typeof $ === 'function') {
            if ($('pgTitle')) $('pgTitle').textContent = 'PRiSM — Well Test Analysis';
            if ($('pgSub')) $('pgSub').textContent = 'Pressure Reservoir Inversion & Simulation Model';
        }
        const P = state();
        ensureCss();
        ensureListeners();
        try { autoPromote(); } catch (e) { if (typeof console !== 'undefined') console.warn('PRiSM dataset restore failed:', e); }
        body = bodyEl;
        dropViews();
        marks = '';
        bodyEl.innerHTML = markup(P);
        wire(bodyEl);
        const U = kit();
        // the steps have their own switch: they only register, so that jumps, search box and help know them
        if (U) { window.WTS_panes.register({ key: 'prism', root: byId('prism_shell'), id: () => String(state().step), ids: () => ['1', '2', '3', '4', '5'], open: (n) => gotoStep(+n),
            idOf: (el) => { const m = /^prism_tab_(\d)(_panels)?$/.exec(el.id || ''); return m ? [String(STEP_FOR_TAB[m[1]])] : el.id === 'prism_step2' ? ['2'] : null; } });
            U.slide(byId('prism_steps')); }
        if (typeof window.PRiSM_renderStrip === 'function') window.PRiSM_renderStrip(true);
        if (U) U.layout();
        applyViewport();
        const tab = tabForStep(P.step, P);
        if (tab) P.tab = tab;
        // Tab 1 is always drawn (hidden when not current) so the Data inputs
        // and their persistence exist whichever step is open.
        making = true;
        try {
            if (tab !== 1) PRiSM_renderTab(1, { silent: true });
            showStep(P.step, tab);
            renderStepHost(P.step, tab);
        } finally { making = false; }
        syncViews(viewId[P.step]);
        refresh();
    }

    return {
        render: render,
        gotoStep: gotoStep,
        setTab: setTab,
        setMode: setMode,
        currentStep: () => state().step,
        stepStatus: () => stepStatus(),
        refresh: refresh,
        applyViewport: applyViewport,
        stepForTab: (n) => STEP_FOR_TAB[parseInt(n, 10)] || null,
        tabForStep: (n) => tabForStep(parseInt(n, 10), state()),
        showView: showView, oneOpen: oneOpen,
        currentView: () => { const P = state(); return { step: P.step, id: (VP && VP.step === P.step && VP.P.id()) || null }; },
        panelsMounted: panelsMounted,
        setStatus: setStatus,
        state: state
    };
})();

function renderPRiSM(body) {
    return PRiSM_SHELL.render(body);
}

if (typeof window !== 'undefined') {
    window.PRiSM_renderTab = PRiSM_renderTab;
    window.PRiSM_registerTabPanel = PRiSM_registerTabPanel;
    window.PRiSM_mountTabPanels = PRiSM_mountTabPanels;
    window.PRiSM_gotoStep = function (n, opts) { return PRiSM_SHELL.gotoStep(n, opts); };
    window.PRiSM_VIEWS = PRiSM_VIEWS;
    window.PRiSM_showView = function (step, id, panel) { return PRiSM_SHELL.showView(step, id, panel); };
    window.PRiSM_currentView = function () { return PRiSM_SHELL.currentView(); };
    window.PRiSM_viewRows = PRiSM_viewRows;
    window.PRiSM_panelCounts = function () { if (typeof document !== 'undefined' && document.querySelectorAll) document.querySelectorAll('.prism-panel').forEach(c => { if (c.__prismCount) c.__prismCount(); }); };
    window.PRiSM_viewForTool = PRiSM_viewForTool;
    window.PRiSM_setStatus = function (text, tone) { return PRiSM_SHELL.setStatus(text, tone); };
    window.PRiSM_currentStep = function () { return PRiSM_SHELL.currentStep(); };
    window.PRiSM_stepStatus = function () { return PRiSM_SHELL.stepStatus(); };
    window.PRiSM_refreshShell = function (opts) { return PRiSM_SHELL.refresh(opts); };
    window.PRiSM_activeModeExt = PRiSM_activeModeExt;
    window.PRiSM_modeExtFor = PRiSM_modeExtFor;
    window.PRiSM_panelModeAllows = PRiSM_panelModeAllows;
    window.PRiSM_modes = function () { return PRiSM_BUILTIN_MODES.concat(PRiSM_modeExtKeys()); };
}


// =============================================================================
// SECTION 5 — DATASET: demo sample, commit, restore + basic Data tab
// =============================================================================
// The enhanced Data tab (07-data-enhancements.js) is the normal Tab 1. The
// basic renderer below is the fallback when 07 is missing or throws.
// Parsing commits the dataset — there is no separate "use this data" step.
// window.PRiSM_dataset = { t:[h], p:[psia]|null, q:[STB/d|Mscf/d]|null,
//                          name?, source?, timeUnit:'h', … }
// Persistence: the Data-tab text lives under 'wts_prism' (loadInputs /
// saveInputs pattern) and the multi-rate table under 'wts_prism_mrate'.
// =============================================================================

// ── Default sample dataset ──────────────────────────────────────────────
// A physically-correct homogeneous-reservoir drawdown (Cd=80, S=2.5,
// k=45 md, h=35 ft, q=850 STB/d) so PRiSM is immediately usable — the user
// can flip to Plots / Model / Match and see a textbook Bourdet (unit-slope
// wellbore storage → hump → 0.5 radial stabilisation) without loading
// anything. Seeded whenever PRiSM has no data, until the user clears it
// (guarded by localStorage 'wts_prism_sample_suppress').
const PRiSM_DEFAULT_SAMPLE_CSV =
`time,pressure,rate
0.01000,3861.4,850
0.01190,3823.1,850
0.01416,3783.2,850
0.01685,3743.4,850
0.02005,3705.0,850
0.02386,3668.2,850
0.02840,3633.4,850
0.03379,3602.4,850
0.04021,3575.4,850
0.04785,3551.4,850
0.05694,3530.4,850
0.06776,3512.9,850
0.08063,3497.6,850
0.09595,3483.3,850
0.1142,3470.1,850
0.1359,3458.5,850
0.1617,3447.2,850
0.1924,3435.7,850
0.2289,3425.0,850
0.2724,3415.1,850
0.3242,3405.0,850
0.3858,3394.7,850
0.4591,3385.2,850
0.5463,3375.9,850
0.6501,3366.0,850
0.7736,3356.1,850
0.9206,3347.0,850
1.095,3337.7,850
1.304,3327.8,850
1.551,3318.4,850
1.846,3309.6,850
2.197,3300.4,850
2.614,3290.8,850
3.111,3281.8,850
3.701,3273.0,850
4.405,3263.6,850
5.241,3254.0,850
6.237,3245.0,850
7.422,3236.1,850
8.832,3226.5,850
10.51,3217.2,850
12.51,3208.5,850
14.88,3199.5,850
17.71,3190.0,850
21.08,3181.0,850
25.08,3172.3,850
29.84,3163.0,850
35.51,3153.4,850
42.26,3144.5,850
50.29,3135.6,850
59.84,3126.1,850
71.21,3116.8,850
84.74,3108.2,850
100.8,3099.3,850
120.0,3089.8,850`;

// Well / fluid / test inputs that belong to the sample (contract C1). Applied
// through window.PRiSM_setWell(META, {source:'sample'}) when the sample is
// seeded, so pi = 4200 psia is a real reference, not p[0].
const PRiSM_DEFAULT_SAMPLE_META = {
    pi: 4200, testType: 'drawdown', q: 850, Bo: 1.25, mu_o: 1.1,
    ct: 1.2e-5, h: 35, phi: 0.18, rw: 0.354, fluidType: 'oil'
};

if (typeof window !== 'undefined') {
    window.PRiSM_DEFAULT_SAMPLE_CSV = PRiSM_DEFAULT_SAMPLE_CSV;
    window.PRiSM_DEFAULT_SAMPLE_META = PRiSM_DEFAULT_SAMPLE_META;
}

// The Data-tab text persisted under 'wts_prism' ({prism_data_paste: text}).
function PRiSM_persistedPaste() {
    try {
        const raw = localStorage.getItem('wts_prism');
        if (!raw) return '';
        const o = JSON.parse(raw);
        return (o && typeof o.prism_data_paste === 'string') ? o.prism_data_paste : '';
    } catch (e) { return ''; }
}

function PRiSM_persistPaste(text) {
    try {
        let o = {};
        const raw = localStorage.getItem('wts_prism');
        if (raw) { try { o = JSON.parse(raw); } catch (e) { o = {}; } }
        if (!o || typeof o !== 'object' || Array.isArray(o)) o = {};
        o.prism_data_paste = String(text == null ? '' : text);
        (typeof WTS_lsSet === 'function' ? WTS_lsSet('wts_prism', JSON.stringify(o), { raw: true }) : localStorage.setItem('wts_prism', JSON.stringify(o)));   /* ls-raw: fallback */
    } catch (e) { /* ignore quota / private mode */ }
}

// Basic text → {t, p, q} (column order time, pressure, rate).
function PRiSM_basicDatasetFromText(text) {
    const res = PRiSM_parseDataText(text);
    if (!res.rows.length) return null;
    const rows = res.rows;
    const t = rows.map(r => r[0]);
    const p = rows.map(r => r[1]);
    const q = rows.map(r => r.length >= 3 ? r[2] : null);
    return { t: t, p: p, q: q.every(v => v != null && isFinite(v)) ? q : null, timeUnit: 'h' };
}

// Text → dataset through the enhanced pipeline (07) when loaded, else basic.
function PRiSM_datasetFromTextAny(text, meta) {
    meta = meta || {};
    if (typeof window !== 'undefined' && typeof window.PRiSM_datasetFromText === 'function') {
        try {
            const ds = window.PRiSM_datasetFromText(text, meta);
            return (ds && ds.t && ds.t.length) ? ds : null;
        } catch (e) {
            if (typeof console !== 'undefined') console.warn('PRiSM enhanced parse failed, using the basic parser:', e);
        }
    }
    const ds = PRiSM_basicDatasetFromText(text);
    if (ds) {
        if (meta.name) ds.name = meta.name;
        if (meta.source) ds.source = meta.source;
    }
    return ds;
}

// Make ds the active dataset and announce it once ('prism:dataset-loaded').
// opts.source → event detail source ('paste' | 'file' | 'sample' | 'restored'
// | 'crop' | …); ds.source keeps where the data came from.
function PRiSM_commitDataset(ds, opts) {
    opts = opts || {};
    if (!ds || !ds.t || !ds.t.length) return null;
    if (opts.name && !ds.name) ds.name = opts.name;
    if (!ds.source && opts.source) ds.source = opts.source;
    if (!ds.timeUnit) ds.timeUnit = 'h';
    if (ds.p === undefined) ds.p = null;
    if (ds.q === undefined) ds.q = null;
    window.PRiSM_dataset = ds;
    const src = opts.source || ds.source || 'data';
    // A dataset that is not the demo and not derived from the current data
    // (paste, file, gauge / analysis set, project, …) must not inherit the demo
    // well's inputs (pi 4200, drawdown, h 35, …): reset every 'sample'-
    // provenance field to the store default so it shows amber on Well & Test.
    // Sources that derive a dataset from the current one keep the well inputs.
    const derived = { sample: 1, crop: 1, tide: 1, 'tide-correction': 1, 'tide-reset': 1,
                      deconvolution: 1, 'deconvolution-restore': 1, filter: 1, period: 1,
                      undo: 1 };      // ↶ brings a record back together with its well values (37)
    if (!derived[src] && !PRiSM_isSampleData(ds)) PRiSM_releaseSampleInputs();
    PRiSM_emit('prism:dataset-loaded', { source: src, dataset: ds });
    return ds;
}

// True when ds carries exactly the demo sample's samples.
let PRiSM__sampleSig = null;
function PRiSM_isSampleData(ds) {
    try {
        if (!ds || !ds.t || !ds.p) return false;
        if (!PRiSM__sampleSig) {
            const rows = PRiSM_DEFAULT_SAMPLE_CSV.trim().split(/\r?\n/).slice(1).map(function (l) { return l.split(','); });
            PRiSM__sampleSig = { n: rows.length, t: rows.map(function (r) { return +r[0]; }), p: rows.map(function (r) { return +r[1]; }) };
        }
        const S = PRiSM__sampleSig;
        if (ds.t.length !== S.n || ds.p.length !== S.n) return false;
        for (let i = 0; i < S.n; i++) {
            if (Math.abs(ds.t[i] - S.t[i]) > 1e-6 || Math.abs(ds.p[i] - S.p[i]) > 1e-6) return false;
        }
        return true;
    } catch (e) { return false; }
}

// Reset 'sample'-provenance Well & Test inputs to the store defaults with
// 'default' provenance (pi then resolves to null, testType to auto), so the
// demo's h, B, μ, ct, φ, rw never carry over to another well's data, and
// notify through PRiSM_setWell.
function PRiSM_releaseSampleInputs() {
    try {
        const s = window.PRiSM_pvt;
        if (!s || !s.provenance) return false;
        const released = [];
        Object.keys(s.provenance).forEach(function (k) {
            if (s.provenance[k] === 'sample') { s.provenance[k] = 'default'; released.push(k); }
        });
        if (!released.length) return false;
        const patch = {};
        const defs = (typeof window.PRiSM_pvt_defaults === 'function') ? window.PRiSM_pvt_defaults() : null;
        if (defs) {
            released.forEach(function (k) {
                if (k === 'testType' || k === 'provenance' || k === '_computed') return;
                if (Object.prototype.hasOwnProperty.call(defs, k)) patch[k] = defs[k];
            });
        }
        if (released.indexOf('testType') >= 0) patch.testType = 'auto';
        if (typeof window.PRiSM_setWell === 'function') {
            window.PRiSM_setWell(patch, { source: 'default', origin: 'dataset-change' });
            if (patch.testType) s.provenance.testType = 'default';
        }
        return true;
    } catch (e) { return false; }
}

// Seed the demo sample whenever PRiSM has no data — unless the user cleared
// it (Clear sets 'wts_prism_sample_suppress') or has their own text.
// opts.force (the "Try demo data" button) always loads it. Fills the textarea
// when it exists, persists the text, commits the dataset and applies the
// sample's well / fluid / test inputs. Returns true when it seeded.
function PRiSM_seedDefaultSample(textareaId, opts) {
    opts = opts || {};
    try {
        const ta = (typeof document !== 'undefined') ? document.getElementById(textareaId || 'prism_data_paste') : null;
        if (opts.force) {
            try { (typeof WTS_lsRemove === 'function' ? WTS_lsRemove('wts_prism_sample_suppress') : localStorage.removeItem('wts_prism_sample_suppress')); } catch (e) { /* ignore */ }   /* ls-raw: fallback */
        } else {
            if (localStorage.getItem('wts_prism_sample_suppress')) return false;       // user cleared
            const cur = window.PRiSM_dataset;
            if (cur && cur.t && cur.t.length) return false;                            // already have data
            const sample = PRiSM_DEFAULT_SAMPLE_CSV.trim();
            if (ta && ta.value && ta.value.trim() && ta.value.trim() !== sample) return false;   // user text
            const persisted = PRiSM_persistedPaste().trim();
            if (persisted && persisted !== sample) return false;
        }
        if (ta) ta.value = PRiSM_DEFAULT_SAMPLE_CSV;
        PRiSM_persistPaste(PRiSM_DEFAULT_SAMPLE_CSV);
        const ds = PRiSM_datasetFromTextAny(PRiSM_DEFAULT_SAMPLE_CSV, { name: 'Demo data', source: 'sample' });
        if (!ds) return false;
        ds.name = 'Demo data';
        ds.source = 'sample';
        if (typeof window.PRiSM_setWell === 'function') {
            try { window.PRiSM_setWell(Object.assign({}, PRiSM_DEFAULT_SAMPLE_META), { source: 'sample' }); }
            catch (e) { if (typeof console !== 'undefined') console.warn('PRiSM_setWell(sample) failed:', e); }
        }
        PRiSM_commitDataset(ds, { source: 'sample' });
        return true;
    } catch (e) { return false; }
}

// "Try demo data": load the sample regardless of what is there.
function PRiSM_loadDemoData() {
    if (!PRiSM_seedDefaultSample('prism_data_paste', { force: true })) return null;
    // The demo is a pressure drawdown — leave rate-only (decline) mode.
    if (window.PRiSM && window.PRiSM.mode === 'decline') {
        window.PRiSM.mode = 'transient';
        PRiSM_emit('prism:mode-changed', { mode: 'transient' });
        PRiSM_SHELL.refresh();
    }
    // Basic Data tab on screen (07 not loaded) → refresh its preview.
    if (typeof document !== 'undefined' && typeof window.PRiSM_datasetFromText !== 'function' &&
        document.getElementById('prism_data_stats')) {
        PRiSM_basicShowParse(PRiSM_parseDataText(PRiSM_DEFAULT_SAMPLE_CSV));
        const msg = document.getElementById('prism_data_msg');
        if (msg) msg.innerHTML = '<span style="color:var(--green);">Demo data loaded (55 points, homogeneous drawdown).</span>';
    }
    return window.PRiSM_dataset;
}

if (typeof window !== 'undefined') {
    window.PRiSM_seedDefaultSample = PRiSM_seedDefaultSample;
    window.PRiSM_loadDemoData = PRiSM_loadDemoData;
    window.PRiSM_commitDataset = PRiSM_commitDataset;
}

// ── Basic Data tab (fallback renderer) ──
function PRiSM_renderTabData(host) {
    host.innerHTML = `
    <div class="cols-2">
      <div>
        <div class="card">
          <div class="card-title">Pressure / Rate Data</div>
          <div style="font-size:12px; color:var(--text2); margin-bottom:10px;">
            Paste from Excel (tab-delimited) or CSV. Columns: <code>time</code> (hours),
            <code>pressure</code> (psia), <code>rate</code> (optional, STB/d or Mscf/d).
            A header row is detected and skipped.
          </div>
          <textarea id="prism_data_paste" class="data-textarea" style="min-height:220px; font-family:monospace; font-size:12px; width:100%;" placeholder="time,pressure,rate
0.01,3861.4,850
0.02,3705.0,850
..."></textarea>
          <div style="margin-top:10px; display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <input type="file" id="prism_data_file" accept=".csv,.txt" style="font-size:12px; color:var(--text2); max-width:100%;">
            <button class="btn btn-primary" id="prism_data_parse">Load data</button>
            <button class="btn btn-secondary" id="prism_data_demo">Try demo data</button>
            <button class="btn btn-secondary" id="prism_data_clear">Clear</button>
          </div>
          <div id="prism_data_msg" style="margin-top:8px; font-size:12px; color:var(--text2);"></div>
        </div>

        <div class="card">
          <div class="card-title">Multi-Rate History (optional)</div>
          <div style="font-size:12px; color:var(--text2); margin-bottom:10px;">
            For superposition. One [time (h), rate] pair per rate change; rate = 0
            for a shut-in. Leave empty for a single-rate test.
          </div>
          <table class="dtable" id="prism_mrate_table">
            <thead><tr><th>Time (h)</th><th>Rate</th><th></th></tr></thead>
            <tbody id="prism_mrate_body"></tbody>
          </table>
          <div style="margin-top:8px;"><button class="btn btn-secondary" id="prism_mrate_add">+ Add row</button></div>
        </div>
      </div>

      <div>
        <div class="card">
          <div class="card-title">Summary</div>
          <div id="prism_data_stats">
            <div style="color:var(--text3); font-size:12px;">No data parsed yet.</div>
          </div>
        </div>
        <div class="card">
          <div class="card-title">Preview (first 10 + last 5)</div>
          <div id="prism_data_preview" style="overflow-x:auto;">
            <div style="color:var(--text3); font-size:12px;">No data parsed yet.</div>
          </div>
        </div>
      </div>
    </div>`;

    const PERSIST_IDS = ['prism_data_paste'];
    loadInputs('prism', PERSIST_IDS);
    if (PRiSM_seedDefaultSample('prism_data_paste')) saveInputs('prism', PERSIST_IDS);
    if (!window.PRiSM) window.PRiSM = {};
    if (!Array.isArray(window.PRiSM.multiRate)) window.PRiSM.multiRate = [];
    PRiSM_renderMultiRateRows();

    $('prism_data_file').onchange = function(ev) {
        const f = ev.target.files && ev.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = function(e) {
            $('prism_data_paste').value = e.target.result;
            saveInputs('prism', PERSIST_IDS);
            PRiSM_doParseData({ source: 'file', name: f.name });
        };
        reader.readAsText(f);
    };
    $('prism_data_parse').onclick = function () { PRiSM_doParseData(); };
    $('prism_data_demo').onclick = function () { PRiSM_loadDemoData(); saveInputs('prism', PERSIST_IDS); };
    $('prism_data_clear').onclick = function() {
        $('prism_data_paste').value = '';
        $('prism_data_preview').innerHTML = '<div style="color:var(--text3); font-size:12px;">No data parsed yet.</div>';
        $('prism_data_stats').innerHTML   = '<div style="color:var(--text3); font-size:12px;">No data parsed yet.</div>';
        $('prism_data_msg').textContent   = '';
        window.PRiSM_dataset = null;
        try { (typeof WTS_lsSet === 'function' ? WTS_lsSet('wts_prism_sample_suppress', '1', { raw: true }) : localStorage.setItem('wts_prism_sample_suppress', '1')); } catch (e) {}   /* ls-raw: fallback */
        saveInputs('prism', PERSIST_IDS);
        PRiSM_emit('prism:dataset-cleared', { source: 'clear' });
    };
    $('prism_mrate_add').onclick = function() {
        PRiSM_ratesBefore();
        window.PRiSM.multiRate.push({ t: 0, q: 0 });
        PRiSM_renderMultiRateRows();
        PRiSM_persistMultiRate();
        PRiSM_ratesEdited();
    };

    // Show what is already there; commit only when nothing is active.
    const text = $('prism_data_paste').value;
    if (text.trim()) {
        const res = PRiSM_parseDataText(text);
        PRiSM_basicShowParse(res);
        const cur = window.PRiSM_dataset;
        if (!(cur && cur.t && cur.t.length) && res.rows.length) {
            PRiSM_commitDataset(PRiSM_basicDatasetFromText(text), { source: 'restored' });
        }
    }
}

// ── CSV / paste parser ──
// Handles tab, comma, semicolon, or whitespace separators. Auto-detects and
// skips a single header row by checking whether the first row contains any
// non-numeric cell. Returns { rows: [[...], ...], headerSkipped: bool,
// errors: [...] }.
function PRiSM_parseDataText(text) {
    if (typeof text !== 'string') return { rows: [], headerSkipped: false, errors: ['Empty input'] };
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
    if (!lines.length) return { rows: [], headerSkipped: false, errors: ['Empty input'] };

    // Detect separator from the first non-empty line. Priority: tab > comma >
    // semicolon > whitespace.
    const sample = lines[0];
    let sep = /\s+/;
    if (sample.indexOf('\t') >= 0)      sep = /\t/;
    else if (sample.indexOf(',') >= 0)  sep = /,/;
    else if (sample.indexOf(';') >= 0)  sep = /;/;

    const split = (line) => line.split(sep).map(s => s.trim()).filter(s => s.length > 0);

    // Auto-detect a header. If any cell in the first row fails parseFloat
    // we treat the whole row as a header and skip it.
    const firstCells = split(lines[0]);
    const headerSkipped = firstCells.some(c => isNaN(parseFloat(c)));
    const startIdx = headerSkipped ? 1 : 0;

    const rows = [];
    const errors = [];
    for (let i = startIdx; i < lines.length; i++) {
        const cells = split(lines[i]);
        if (cells.length < 2) { errors.push('Row ' + (i + 1) + ': < 2 columns, skipped'); continue; }
        const nums = cells.map(c => parseFloat(c));
        if (nums.some(n => isNaN(n))) { errors.push('Row ' + (i + 1) + ': non-numeric cell, skipped'); continue; }
        rows.push(nums);
    }
    return { rows: rows, headerSkipped: headerSkipped, errors: errors, cols: rows.length ? rows[0].length : 0 };
}

// Smallest / largest element of an array or typed array by a loop: the same result as Math.min.apply /
// Math.max.apply (NaN if any element is NaN, ±Infinity when empty) without the engine's argument-count limit,
// which throws "Maximum call stack size exceeded" above ≈ 125,000 elements (4.6.2: large gauge files).
function _prismArrMin01(a) { var m = Infinity; if (!a) return m; for (var i = 0, n = a.length; i < n; i++) { var v = +a[i]; if (v !== v) return NaN; if (v < m) m = v; } return m; }
function _prismArrMax01(a) { var m = -Infinity; if (!a) return m; for (var i = 0, n = a.length; i < n; i++) { var v = +a[i]; if (v !== v) return NaN; if (v > m) m = v; } return m; }

// Summary + preview for a basic parse result (no commit).
function PRiSM_basicShowParse(result) {
    const stats = $('prism_data_stats'), prev = $('prism_data_preview');
    if (!stats || !prev) return;
    if (!result.rows.length) {
        prev.innerHTML = '<div style="color:var(--text3); font-size:12px;">No data parsed yet.</div>';
        stats.innerHTML = '<div style="color:var(--text3); font-size:12px;">No data parsed yet.</div>';
        return;
    }
    const t = result.rows.map(r => r[0]);
    const p = result.rows.map(r => r[1]);
    const q = result.rows.map(r => r.length >= 3 ? r[2] : null);
    const hasRate = q.every(v => v != null && !isNaN(v));
    const tMin = _prismArrMin01(t), tMax = _prismArrMax01(t);
    const pMin = _prismArrMin01(p), pMax = _prismArrMax01(p);
    const ratesSeen = hasRate ? Array.from(new Set(q.map(v => Math.round(v * 100) / 100))).sort((a, b) => a - b) : [];

    let statsHTML = '<div class="rbox" style="margin-bottom:0;">';
    statsHTML += '<div class="rrow"><span class="rl">Rows parsed</span><span class="rv">' + result.rows.length + '</span></div>';
    statsHTML += '<div class="rrow"><span class="rl">Header row</span><span class="rv">' + (result.headerSkipped ? 'detected &amp; skipped' : 'none') + '</span></div>';
    statsHTML += '<div class="rrow"><span class="rl">Time (h)</span><span class="rv">' + fmt(tMin, 4) + ' .. ' + fmt(tMax, 4) + '</span></div>';
    statsHTML += '<div class="rrow"><span class="rl">Pressure (psia)</span><span class="rv">' + fmt(pMin, 2) + ' .. ' + fmt(pMax, 2) + '</span></div>';
    if (hasRate) {
        const rateLabel = ratesSeen.length <= 6
            ? ratesSeen.map(v => fmt(v, 2)).join(', ')
            : (ratesSeen.length + ' distinct (' + fmt(_prismArrMin01(ratesSeen), 2) + ' .. ' + fmt(_prismArrMax01(ratesSeen), 2) + ')');
        statsHTML += '<div class="rrow"><span class="rl">Rates seen</span><span class="rv">' + rateLabel + '</span></div>';
    } else {
        statsHTML += '<div class="rrow"><span class="rl">Rates</span><span class="rv">— (no rate column)</span></div>';
    }
    if (result.errors.length) {
        statsHTML += '<div class="rrow"><span class="rl" style="color:var(--yellow);">Warnings</span><span class="rv">' + result.errors.length + ' rows skipped</span></div>';
    }
    statsHTML += '</div>';
    stats.innerHTML = statsHTML;

    const cols = result.rows[0].length;
    const headers = ['Time (h)', 'Pressure (psia)', 'Rate'].slice(0, cols);
    let html = '<table class="dtable"><thead><tr>';
    headers.forEach(h => { html += '<th>' + h + '</th>'; });
    html += '</tr></thead><tbody>';
    const showHead = Math.min(10, result.rows.length);
    const showTail = result.rows.length > 15 ? 5 : 0;
    for (let i = 0; i < showHead; i++) {
        html += '<tr>' + result.rows[i].map(v => '<td>' + fmt(v, 4) + '</td>').join('') + '</tr>';
    }
    if (showTail) {
        html += '<tr><td colspan="' + cols + '" style="text-align:center; color:var(--text3); font-style:italic;">… ' +
                (result.rows.length - showHead - showTail) + ' rows omitted …</td></tr>';
        for (let i = result.rows.length - showTail; i < result.rows.length; i++) {
            html += '<tr>' + result.rows[i].map(v => '<td>' + fmt(v, 4) + '</td>').join('') + '</tr>';
        }
    }
    html += '</tbody></table>';
    prev.innerHTML = html;
}

// ── Parse the textarea, show it, and make it the active dataset ──
function PRiSM_doParseData(meta) {
    meta = (meta && typeof meta === 'object' && !meta.type) ? meta : {};
    const ta = $('prism_data_paste');
    if (!ta) return null;
    const text = ta.value;
    const result = PRiSM_parseDataText(text);
    saveInputs('prism', ['prism_data_paste']);
    const msg = $('prism_data_msg');
    PRiSM_basicShowParse(result);
    if (!result.rows.length) {
        if (msg) msg.innerHTML = '<span style="color:var(--red);">No valid data rows. ' +
            PRiSM_escHTML(result.errors.length ? result.errors.slice(0, 3).join(' · ') : '') + '</span>';
        return null;
    }
    if (!window.PRiSM) window.PRiSM = {};
    window.PRiSM._parsed = result.rows;
    const ds = PRiSM_basicDatasetFromText(text);
    ds.name = meta.name || 'Pasted data';
    ds.source = meta.source || 'paste';
    PRiSM_commitDataset(ds, { source: ds.source });
    if (msg) msg.innerHTML = '<span style="color:var(--green);">Parsed ' + result.rows.length + ' rows (' + result.cols + ' cols). ' +
        'Dataset active: ' + ds.t.length + ' points.</span>' +
        (result.errors.length ? ' <span style="color:var(--yellow);">' + result.errors.length + ' rows skipped.</span>' : '');
    return ds;
}

// Kept for API compatibility: parsing already commits.
function PRiSM_doUseData() {
    return PRiSM_doParseData();
}

if (typeof window !== 'undefined') {
    // The enhanced Data tab (07) replaces these on load.
    if (typeof window.PRiSM_doParseData !== 'function') window.PRiSM_doParseData = PRiSM_doParseData;
    if (typeof window.PRiSM_doUseData !== 'function') window.PRiSM_doUseData = PRiSM_doUseData;
}

// ── Multi-rate history editor (table of [time, rate] rows) ──
// What stands in the empty row before both cells are filled: it is still there when the step is opened again ({ds, t, q}).
var _prismRateDraft = null;
function PRiSM_rateDraftClear() { _prismRateDraft = null; }      // another well or project (07)
function PRiSM_renderMultiRateRows() {
    if (typeof document === 'undefined') return;
    const tbody = document.getElementById('prism_mrate_body');
    if (!tbody) return;
    if (!window.PRiSM) window.PRiSM = {};
    if (!Array.isArray(window.PRiSM.multiRate)) window.PRiSM.multiRate = [];
    const rows = window.PRiSM.multiRate;
    const pv = window.PRiSM_pvt || {}, gas = pv.fluidType === 'gas', unit = gas ? 'Mscf/d' : 'STB/d', head = document.getElementById('prism_mrate_unit');
    if (head) head.textContent = 'Rate (' + unit + ')';
    // a time or a rate can be typed with its unit; what is stored is hours and STB/d (gas: Mscf/d)
    const en = { t: 'time|h', q: gas ? 'gasRateSmall|MSCFD|Mscf/d' : 'liquidRate|BPD|STB/d' }, nm = { t: 'Time (h)', q: 'Rate (' + unit + ')' };
    let html = '';
    rows.forEach((row, idx) => {
        html += '<tr>' + ['t', 'q'].map(k => '<td><input type="number" inputmode="decimal" step="any" value="' + row[k] + '" data-mrate-i="' + idx + '" data-mrate-k="' + k + '" data-wts-entry="' + en[k] + '" aria-label="' + nm[k] + ', row ' + (idx + 1) + '"></td>').join('') +
            '<td><button type="button" class="wts-b" data-mrate-rm="' + idx + '" aria-label="Remove row ' + (idx + 1) + '" title="Remove this row">×</button></td></tr>';
    });
    // one empty row always stands at the end: it becomes a rate change when time and rate are typed
    html += '<tr>' + ['t', 'q'].map(k => '<td><input type="number" inputmode="decimal" step="any" id="prism_mrate_new_' + k + '" data-wts-entry="' + en[k] + '" placeholder="' + (k === 't' ? 'time' : 'rate') + '" aria-label="' + nm[k] + ', new row"></td>').join('') + '<td></td></tr>';
    tbody.innerHTML = html;
    if (_prismRateDraft && _prismRateDraft.ds === window.PRiSM_dataset) ['t', 'q'].forEach(k => { const e = document.getElementById('prism_mrate_new_' + k); if (e && _prismRateDraft[k]) e.value = _prismRateDraft[k]; });
    tbody.querySelectorAll('input[data-mrate-i]').forEach(inp => {
        inp.oninput = function() {
            const i = parseInt(inp.dataset.mrateI, 10);
            const k = inp.dataset.mrateK;
            const v = parseFloat(inp.value);
            if (!isNaN(v) && window.PRiSM.multiRate[i]) {
                PRiSM_ratesBefore();
                window.PRiSM.multiRate[i][k] = v;
                PRiSM_persistMultiRate();
            }
        };
        inp.onchange = PRiSM_ratesEdited;      // once per entry (Tab / Enter), not per keystroke
        inp.onkeydown = ev => { if (ev.key === 'Enter') PRiSM_rateNext(inp); };
    });
    const nt = document.getElementById('prism_mrate_new_t'), nq = document.getElementById('prism_mrate_new_q');
    let done = false, on = false;      // one entry gives one row: the browser sends 'change' once more while the table is drawn again. on: Enter or Tab finished the entry: the cursor goes on to the next empty row; a press elsewhere keeps its own focus
    [nt, nq].forEach(inp => {
        inp.onkeydown = ev => { on = ev.key === 'Enter' || (ev.key === 'Tab' && !ev.shiftKey); if (ev.key === 'Enter') { if (inp === nt && nt.value !== '') nq.focus(); else add(); } };
        inp.oninput = () => { if (!done) _prismRateDraft = { ds: window.PRiSM_dataset, t: nt.value, q: nq.value }; };
        inp.onchange = () => { inp.oninput(); add(); };
    });
    const add = () => {
        const t = parseFloat(nt.value), q = parseFloat(nq.value);
        if (done || isNaN(t) || isNaN(q) || !nt.isConnected) return;
        done = true; _prismRateDraft = null;
        PRiSM_ratesBefore();
        window.PRiSM.multiRate.push({ t: t, q: q });
        PRiSM_renderMultiRateRows();
        PRiSM_persistMultiRate();
        PRiSM_ratesEdited();
        if (on) { const e = document.getElementById('prism_mrate_new_t'); if (e) e.focus(); }
    };
    tbody.onpaste = PRiSM_ratesPaste;
    PRiSM_rateChart();
    tbody.querySelectorAll('button[data-mrate-rm]').forEach(btn => {
        btn.onclick = function() {
            const i = parseInt(btn.dataset.mrateRm, 10);
            PRiSM_ratesBefore();
            window.PRiSM.multiRate.splice(i, 1);
            PRiSM_renderMultiRateRows();
            PRiSM_persistMultiRate();
            PRiSM_ratesEdited();
        };
    });
}

// Enter in a cell of the table goes to the next cell, from the last one to the empty row
function PRiSM_rateNext(inp) {
    const all = Array.prototype.slice.call(document.querySelectorAll('#prism_mrate_body input')), i = all.indexOf(inp);
    if (i !== -1 && all[i + 1]) all[i + 1].focus();
}
function PRiSM_ratesSay(text) { const m = document.getElementById('prism_mrate_msg'); if (m) m.textContent = m.title = text; }
// Two columns from a spreadsheet, time in hours and rate: they go in at the row of the cursor. Text without two columns of numbers is a normal paste.
function PRiSM_ratesPaste(ev) {
    const d = ev && (ev.clipboardData || window.clipboardData), text = d ? String(d.getData('text') || '') : '', num = x => { const N = window.WTS_parseNumber, v = typeof N === 'function' ? N(x) : parseFloat(x); return typeof v === 'number' && isFinite(v) ? v : NaN; };
    const L = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => (/\t/.test(l) ? l.split('\t') : /;/.test(l) ? l.split(';') : l.split(/[,\s]+/)).map(x => x.trim()).filter(Boolean));
    if (!L.length || !L.some(c => c.length > 1)) return;
    ev.preventDefault();
    const bad = L.filter(c => isNaN(num(c[0])) || isNaN(num(c[1]))), rows = L.filter(c => bad.indexOf(c) === -1).map(c => ({ t: num(c[0]), q: num(c[1]) }));
    if (!rows.length || L.some(c => c.length !== 2 && bad.indexOf(c) === -1)) { PRiSM_ratesSay('Not taken: two columns are needed, time in hours and rate.'); return; }
    const at = parseInt(ev.target && ev.target.dataset && ev.target.dataset.mrateI, 10), M = window.PRiSM.multiRate;
    PRiSM_ratesBefore();
    if (at >= 0) M.splice.apply(M, [at, rows.length].concat(rows)); else rows.forEach(x => M.push(x));
    PRiSM_renderMultiRateRows();
    PRiSM_persistMultiRate();
    PRiSM_ratesEdited();
    PRiSM_ratesSay(rows.length + (rows.length === 1 ? ' row' : ' rows') + ' taken' + (bad.length ? ', ' + bad.length + ' without numbers left out' : '') + '.');
}
// the chart beside the table and the word where the rates in use come from
function PRiSM_rateChart() {
    const c = document.getElementById('prism_rate_canvas'), m = document.getElementById('prism_rate_src');
    if (!c) return;
    const ds = window.PRiSM_dataset, typed = ((window.PRiSM && window.PRiSM.multiRate) || []).some(x => x && x.q), col = !!(ds && ds.q);
    if (m) m.textContent = m.title = typed ? 'The rates of the table are in use' + (col ? ', in place of the rate column of the file.' : '.') : col ? 'The rates of the file are in use. A row in the table takes their place.' : 'No rates yet: the test counts as one flow period.';
    c.__room = '';
    if (typeof window.PRiSM_fitPlots === 'function') window.PRiSM_fitPlots();
}

// The stored rate table ('wts_prism_mrate') as rows [{t, q}]; [] when there is none.
function PRiSM_storedRates() {
    try {
        const raw = localStorage.getItem('wts_prism_mrate');
        const arr = raw ? JSON.parse(raw) : null;
        if (!Array.isArray(arr)) return [];
        const rows = arr.filter(r => r && isFinite(r.t) && isFinite(r.q)).map(r => ({ t: +r.t, q: +r.q }));
        // A lone {t:0, q:0} row is the old editor's placeholder, not a schedule.
        return (rows.length === 1 && rows[0].t === 0 && rows[0].q === 0) ? [] : rows;
    } catch (e) { return []; }
}
if (typeof window !== 'undefined') window.PRiSM_storedRates = PRiSM_storedRates;

// The user edits the rate table: the flow periods, the rate q and the test type of every result can change.
// PRiSM_ratesBefore() keeps the steps in use before the first keystroke; PRiSM_ratesEdited() compares and tells the
// other cards once. When the number of periods changes, the chosen period number would mean another period: back to the
// automatic choice. Nothing is sent when the steps stay the same (a new empty row).
var _prismRatesWas = null;
function PRiSM_ratesBefore() {
    const ds = window.PRiSM_dataset;
    if (_prismRatesWas && _prismRatesWas.ds === ds) return;
    let rh = null;
    try { rh = (ds && ds.t && ds.t.length && typeof window.PRiSM_rateHistory === 'function') ? window.PRiSM_rateHistory(ds) : null; } catch (e) { rh = null; }
    _prismRatesWas = rh ? { ds: ds, sig: JSON.stringify(rh.steps), n: rh.periods.length } : null;
}
function PRiSM_ratesEdited() {
    const was = _prismRatesWas, st = window.PRiSM_state || (window.PRiSM_state = {});
    _prismRatesWas = null;
    PRiSM_ratesBefore();
    const now = _prismRatesWas;
    _prismRatesWas = null;
    if (!now || (was && was.ds === now.ds && was.sig === now.sig)) return;
    if (!was || was.ds !== now.ds || was.n !== now.n) st.activePeriod = null;
    PRiSM_rateChart();
    PRiSM_emit('prism:period-changed', { source: 'rates', period: st.activePeriod == null ? null : st.activePeriod });
    PRiSM_emit('prism:well-changed', { source: 'rates', keys: ['multiRate'] });
}

function PRiSM_persistMultiRate() {
    try { (typeof WTS_lsSet === 'function' ? WTS_lsSet('wts_prism_mrate', JSON.stringify((window.PRiSM && window.PRiSM.multiRate) || []), { raw: true }) : localStorage.setItem('wts_prism_mrate', JSON.stringify((window.PRiSM && window.PRiSM.multiRate) || []))); }   /* ls-raw: fallback */
    catch (e) { /* ignore quota errors */ }
}


// =============================================================================
// SECTION 6 — SELF-TEST
// =============================================================================
// Quick checks run when this file is executed on its own (node
// prism-build/01-foundation.js). Stripped from the app build by
// concat-phase1-2.js. Failures print to console.error.
// =============================================================================

// === SELF-TEST ===
(function PRiSM_selfTest() {
    const log = (typeof console !== 'undefined' && console.log) ? console.log.bind(console) : function(){};
    const err = (typeof console !== 'undefined' && console.error) ? console.error.bind(console) : function(){};
    const results = [];
    const near = (a, b, tol) => Math.abs(a - b) <= tol;
    // 1. Stehfest on F̂(s) = 1/s should give f(t) = 1 for any t.
    const t1 = PRiSM_stehfest(s => 1 / s, 1.0, 12);
    results.push({ name: 'Stehfest 1/s -> 1', ok: near(t1, 1, 1e-6), val: t1 });
    // 2. Stehfest on F̂(s) = 1/s² should give f(t) = t.
    const t2 = PRiSM_stehfest(s => 1 / (s * s), 2.5, 12);
    results.push({ name: 'Stehfest 1/s^2 -> t', ok: near(t2, 2.5, 1e-5), val: t2 });
    // 3. Bessel K0(1) ≈ 0.4210244382. K1(1) ≈ 0.6019072302.
    results.push({ name: 'K0(1) ≈ 0.4210', ok: near(PRiSM_besselK0(1), 0.4210244382, 1e-5), val: PRiSM_besselK0(1) });
    results.push({ name: 'K1(1) ≈ 0.6019', ok: near(PRiSM_besselK1(1), 0.6019072302, 1e-5), val: PRiSM_besselK1(1) });
    // 4. K1/K0 ratio: matches the direct ratio on both sides of x = 2, finite at x = 2000.
    const rA = PRiSM_besselK1overK0(3), rB = PRiSM_besselK1(3) / PRiSM_besselK0(3);
    results.push({ name: 'K1/K0 ratio matches direct (x=3)', ok: near(rA, rB, 1e-9), val: [rA, rB] });
    results.push({ name: 'K1/K0 ratio finite at x=2000', ok: isFinite(PRiSM_besselK1overK0(2000)) && near(PRiSM_besselK1overK0(2000), 1, 1e-3) });
    // 5. Homogeneous-reservoir model returns finite, monotone-increasing pwd.
    const pwd = PRiSM_model_homogeneous([0.1, 1, 10], { Cd: 100, S: 0 });
    const monotone = pwd.every((v, i) => isFinite(v) && (i === 0 || v >= pwd[i - 1]));
    results.push({ name: 'Homogeneous pwd finite & monotone', ok: monotone, val: pwd });
    // 6. Negative skin = S=0 at the scaled time (effective wellbore radius).
    const f = Math.exp(2 * -1.5);
    const a = PRiSM_model_homogeneous(50, { Cd: 20, S: -1.5 });
    const b = PRiSM_model_homogeneous(50 * f, { Cd: 20 * f, S: 0 });
    results.push({ name: 'S<0 equals S=0 at rwa scaling', ok: near(a, b, 1e-6 * Math.max(1, Math.abs(b))), val: [a, b] });
    // 7. S = −3, Cd = 100: monotone and late pd = 0.5(ln td + 0.80907) − 3.
    const tds = [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7];
    const pn = PRiSM_model_homogeneous(tds, { Cd: 100, S: -3 });
    const mono3 = pn.every((v, i) => isFinite(v) && (i === 0 || v > pn[i - 1]));
    const late = 0.5 * (Math.log(1e7) + 0.80907) - 3;
    results.push({ name: 'S=-3 monotone', ok: mono3, val: pn });
    results.push({ name: 'S=-3 late pd = 0.5(ln td+0.80907)-3', ok: near(pn[pn.length - 1], late, 0.01), val: [pn[pn.length - 1], late] });
    const dn = PRiSM_model_homogeneous_pd_prime(1e7, { Cd: 100, S: -3 });
    results.push({ name: 'S=-3 late derivative 0.5', ok: near(dn, 0.5, 0.01), val: dn });
    // 8. S = −7, Cd = 1e4: finite for td 1 … 1e6.
    const tds7 = [1, 3, 10, 20, 30, 100, 1e3, 1e4, 1e5, 1e6];
    const p7 = PRiSM_model_homogeneous(tds7, { Cd: 1e4, S: -7 });
    const d7 = PRiSM_model_homogeneous_pd_prime(tds7, { Cd: 1e4, S: -7 });
    results.push({ name: 'S=-7 pd finite td 1..1e6', ok: p7.every(v => isFinite(v) && v > 0), val: p7 });
    results.push({ name: 'S=-7 pd\' finite td 1..1e6', ok: d7.every(v => isFinite(v)), val: d7 });
    // 9. Early time with S < 0 is pure storage: pd ≈ td/Cd.
    const pe = PRiSM_model_homogeneous(1e-4, { Cd: 1e4, S: -7 });
    results.push({ name: 'S=-7 early pd = td/Cd', ok: near(pe, 1e-8, 1e-10), val: pe });
    // 10. Shell mapping: steps ↔ tabs.
    results.push({ name: 'step for tab 1..7', ok: [1, 2, 3, 4, 5, 6, 7].map(PRiSM_SHELL.stepForTab).join(',') === '1,3,4,4,4,4,5' });
    results.push({ name: 'every view has a step, an id and a tab', ok: PRiSM_VIEWS.every(v => v.step >= 1 && v.id && v.label && v.tab >= 1 && Array.isArray(v.panels)) });
    // 11. Basic parser: sample → 55 rows × 3 cols.
    const pr = PRiSM_parseDataText(PRiSM_DEFAULT_SAMPLE_CSV);
    results.push({ name: 'sample parses 55×3', ok: pr.rows.length === 55 && pr.cols === 3 && pr.headerSkipped });
    const fails = results.filter(r => !r.ok);
    if (fails.length) {
        err('PRiSM self-test FAILED:', fails);
    } else {
        log('PRiSM self-test passed (' + results.length + ' checks).');
    }
})();
