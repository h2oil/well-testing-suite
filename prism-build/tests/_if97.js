// Specific volume of liquid water, IAPWS-IF97 region 1, written for the tests on its own (plain powers, no derivatives): the page works with the analytic
// derivatives in 49-calc-wp-integ-apb.js. CHECK = the three specific volumes of the verification table of the release (T K, p MPa, v m³/kg).
'use strict';
const N = `1 -9 0.28319080123804e-3|1 -7 -0.60706301565874e-3|1 -1 -0.18990068218419e-1|1 0 -0.32529748770505e-1|1 1 -0.21841717175414e-1|1 3 -0.52838357969930e-4|2 -3 -0.47184321073267e-3|2 0 -0.30001780793026e-3
2 1 0.47661393906987e-4|2 3 -0.44141845330846e-5|2 17 -0.72694996297594e-15|3 -4 -0.31679644845054e-4|3 0 -0.28270797985312e-5|3 6 -0.85205128120103e-9|4 -5 -0.22425281908000e-5|4 -2 -0.65171222895601e-6
4 10 -0.14341729937924e-12|5 -8 -0.40516996860117e-6|8 -11 -0.12734301741641e-8|8 -6 -0.17424871230634e-9|21 -29 -0.68762131295531e-18|23 -31 0.14478307828521e-19|29 -38 0.26335781662795e-22
30 -39 -0.11947622640071e-22|31 -40 0.18228094581404e-23|32 -41 -0.93537087292458e-25`.split(/[|\n]/).map((l) => l.trim().split(' ').map(Number));
const v = (T, p) => 0.461526e-3 * T / 16.53 * N.reduce((s, [i, j, n]) => s - n * i * Math.pow(7.1 - p / 16.53, i - 1) * Math.pow(1386 / T - 1.222, j), 0);
const CHECK = [[300, 3, 0.100215168e-2], [300, 80, 0.971180894e-3], [500, 3, 0.120241800e-2]];
const K = (F) => (F + 459.67) / 1.8, MPA = 0.006894757293168361, vf = (F, psia) => v(K(F), psia * MPA);
// thermal expansion 1/°F and compressibility 1/psi by differences over ±1 °F and ±20 psi
const alpha = (psia, F) => (vf(F + 1, psia) - vf(F - 1, psia)) / 2 / vf(F, psia), comp = (psia, F) => -(vf(F, psia + 20) - vf(F, psia - 20)) / 40 / vf(F, psia);
module.exports = { v, vf, alpha, comp, CHECK };
