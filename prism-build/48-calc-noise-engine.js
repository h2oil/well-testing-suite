// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 data module (no page): WTS_noise — noise of a well test, pipe walls cracked by sound, lines shaken by flow, start of cavitation (6.8).
// The page is 49-calc-noise.js. Pure: no document, no storage, no timer. Field units at the door (psig, °F, in, ft, MMSCFD, STB/d, lb/ft³), SI inside.
//
//   valve(i)       gas through a choke, control valve or relief valve into a pipe → level 1 m from the pipe, dBA
//                  IEC 60534-8-3:2010, standard valve: five regimes, share of the stream power turned into sound, widening behind the valve as a second
//                  source above Mach 0.3, loss through the pipe wall and A-weighting in 33 third octaves. _iec(o) is the same in SI, for the examples of the standard.
//                  The Cv the rate needs is the gas equation of the Separator Handling page; the Cv of a bean is 29.84·Cd·(bean/64)²/F_L (ASSUMED: a round hole).
//   vent(i)        relief valve or vent open to the air → level at 30 m; simple method of API Std 521, its chart read as two straight lines
//   point(PWL, r)  flare: the formula of the Flare Simulation page; known(L, rm, r) a measured level; fromPipe(L1, r, Do, len) a pipe of finite length,
//                  the person opposite its middle (plain geometry, ASSUMED: the same level along the bare pipe, the ground not counted)
//   stay(rule, L) · dose(rule, list) · judge(…)   85 dBA / 3 dB (NIOSH 98-126), 90 dBA / 5 dB (29 CFR 1910.95 Table G-16), daily exposure (Directive 2003/10/EC)
//   aiv(i)         sound power inside the pipe (Carucci and Mueller 1982) against the D/t line (Eisinger 1996); + 6 dB for choked flow is ASSUMED
//   fiv(i)         ρv² against a support factor (Energy Institute 2008 form, constants as in Walia et al. 2023); the class of the support from a beam on two rests (ASSUMED)
//   cav(i)         start of cavitation, full cavitation and flashing in a liquid valve (IEC 60534-8-4:2015, 60534-2-1). No level in dB
//   compute(input) the whole page: {src, ppl, wall, shake, liq}, each {ok, errors: [{id, msg}], …}. A field is named by its id without the prefix ns_
//   wall(id_in)    rule W: outside diameter and wall of a pipe of which only the bore is known, or null when the wall found is not to be believed
// Screening. No credit for hearing protection anywhere.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var PI = Math.PI, R = 8314.462618, MA = 28.9647, PSI = 6894.757, IN = 0.0254, FT = 0.3048, RHO = 16.018463, LB = 0.45359237, PREF = 101325, C0 = 343, CP = 5000, RP = 7800, PATM = 14.696;
    var BPD_KGS = 0.00183842;                      // kg/s of 1 STB/d of water (62.37 lb/ft³)
    var F = [12.5, 16, 20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000];
    var A = [-63.4, -56.7, -50.5, -44.7, -39.4, -34.6, -30.2, -26.2, -22.5, -19.1, -16.1, -13.4, -10.9, -8.6, -6.6, -4.8, -3.2, -1.9, -0.8, 0, 0.6, 1.0, 1.2, 1.3, 1.2, 1.0, 0.5, -0.1, -1.1, -2.5, -4.3, -6.6, -9.3];
    var DEF = { choke: { fl: 0.9, fd: 1, an: -3.8, st: 0.2, cd: 0.85 }, valve: { fl: 0.9, fd: 0.46, an: -3.8, st: 0.2 }, psvline: { fl: 0.9, fd: 1, an: -3.8, st: 0.2 } };
    var PIPED = { choke: 1, valve: 1, psvline: 1 }, KIND = { choke: 'Choke', valve: 'Control valve', psvline: 'Relief valve', vent: 'Relief valve or vent', flare: 'Flare', level: 'Known level' };
    var REG = ['', 'I, below the speed of sound', 'II, just at the speed of sound', 'III, above it, with shocks', 'IV, shocks rule', 'V, shocks at their highest share'];
    function lg(x) { return Math.log(x) / Math.LN10; }
    function fin(x) { return typeof x === 'number' && isFinite(x); }
    function sumdB(l) { var s = 0; l.forEach(function (x) { s += Math.pow(10, x / 10); }); return s > 0 ? 10 * lg(s) : -Infinity; }
    function siteAtm(v) { if (fin(v) && v > 0) return v; try { if (typeof _siteAtm === 'function') return _siteAtm(PATM); } catch (e) { /* no host */ } return PATM; } // eslint-disable-line no-undef
    // lb-mol: scf at the base conditions of the app
    function molar() { var b = { Tb_F: 60, Pb_psia: 14.696 }, B = G.WTS_baseConditions, r = B && B.resolve ? B.resolve(60, 14.696) : null; if (r && fin(r.Tb_F) && fin(r.Pb_psia)) b = r; return 10.7316 * (b.Tb_F + 459.67) / b.Pb_psia; }
    function gasMass(q, sg) { return q * 1e6 / molar() * MA * sg * LB / 86400; }

    // ── gas valve, SI ────────────────────────────────────────────────
    // {m kg/s, P1, P2 Pa, rho1, rho2 kg/m³, c2 m/s, k, Cv, FL, Fd, d valve outlet, Di, t pipe m, An, St, cp, rp, Pa}
    function iec(i) {
        var k = i.k, x = (i.P1 - i.P2) / i.P1, FL = i.FL, xv = 1 - Math.pow(2 / (k + 1), k / (k - 1)), xc = FL * FL * xv, a = (1 - xv) / (1 - xc), xB = 1 - Math.pow(1 / k, k / (k - 1)) / a, xE = 1 - 1 / (22 * a);
        var reg = x <= xc ? 1 : x <= xv ? 2 : x <= xB ? 3 : x <= xE ? 4 : 5, Dj = 0.0046 * i.Fd * Math.sqrt(i.Cv * FL), M5 = Math.sqrt(2 / (k - 1) * (Math.pow(22, (k - 1) / k) - 1)), An = i.An == null ? -3.8 : i.An, St = i.St == null ? 0.2 : i.St, e0 = Math.pow(10, An), M, c, Wm, fp, eta;
        if (reg === 1) {
            var q = 1 - x / (FL * FL); M = Math.sqrt(2 / (k - 1) * (Math.pow(q, (1 - k) / k) - 1)); c = Math.sqrt(k * i.P1 / i.rho1 * Math.pow(q, (k - 1) / k)); Wm = 0.5 * i.m * M * c * M * c; fp = St * M * c / Dj; eta = e0 * FL * FL * M * M * M;
        } else {
            c = Math.sqrt(2 * k * i.P1 / ((k + 1) * i.rho1)); Wm = 0.5 * i.m * c * c; M = reg === 5 ? M5 : Math.min(M5, Math.sqrt(2 / (k - 1) * (Math.pow(1 / (a * (1 - x)), (k - 1) / k) - 1)));
            fp = reg <= 3 ? St * M * c / Dj : 1.4 * St * c / (Dj * Math.sqrt(M * M - 1)); var p = 6.6 * FL * FL;
            eta = reg === 2 ? e0 * (x / xv) * Math.pow(M, p) : reg === 3 ? e0 * Math.pow(M, p) : e0 * (M * M / 2) * Math.pow(Math.SQRT2, p);
        }
        var Wa = eta * Wm, U2 = 4 * i.m / (PI * i.Di * i.Di * i.rho2), M2 = U2 / i.c2, Lg = 16 * lg(1 / (1 - Math.min(M2, 0.3))), Lof = function (W) { return 10 * lg(3.2e9 * W * i.rho2 * i.c2 / (i.Di * i.Di)) + Lg; };
        var Lpi = Lof(Wa), LpiR = null, fpR = null, WaR = 0, MR = null;
        if (M2 > 0.3) { var b2 = i.d * i.d / (i.Di * i.Di), UR = U2 / (0.93 * b2), WmR = 0.5 * i.m * UR * UR * ((1 - b2) * (1 - b2) + 0.2); MR = UR / i.c2; fpR = St * UR / i.d; WaR = e0 * MR * MR * MR * WmR; LpiR = Lof(WaR); }
        var cp = i.cp || CP, rp = i.rp || RP, t = i.t, fr = cp / (PI * i.Di), fo = fr / 4 * i.c2 / C0, fg = Math.sqrt(3) * C0 * C0 / (PI * t * cp), d = i.d, dTL = d > 0.15 ? 0 : d < 0.05 ? 9 : -16660 * d * d * d + 6370 * d * d - 813 * d + 35.8;
        var shape = function (f, f0) { return -8 - 10 * lg((1 + Math.pow(f / (2 * f0), 2.5)) * (1 + Math.pow(f0 / (2 * f), 1.7))); }, far = 10 * lg((i.Di + 2 * t + 2) / (i.Di + 2 * t));
        var loss = F.map(function (f) {
            var Gx, Gy; if (f < fo) { Gx = Math.pow(fo / fr, 2 / 3) * Math.pow(f / fo, 4); Gy = fo < fg ? fo / fg : 1; } else { Gx = f < fr ? Math.sqrt(f / fr) : 1; Gy = f < fg ? f / fg : 1; }
            var es = Math.sqrt(0.01 / f); return 10 * lg(8.25e-7 * Math.pow(i.c2 / (t * f), 2) * Gx / ((i.rho2 * i.c2 + 2 * PI * t * f * rp * es) / (415 * Gy) + 1) * (i.Pa || PREF) / PREF) - dTL;
        });
        var bands = F.map(function (f, n) { var l = Lpi + shape(f, fp); if (LpiR != null) l = sumdB([l, LpiR + shape(f, fpR)]); return l + loss[n] - far + A[n]; }), pk = 0;
        bands.forEach(function (v, n) { if (v > bands[pk]) pk = n; });
        return { x: x, xc: xc, xv: xv, alpha: a, xB: xB, xE: xE, reg: reg, Dj: Dj, M: M, c: c, Wm: Wm, eta: eta, Wa: Wa, WaR: WaR, fp: fp, fpR: fpR, U2: U2, M2: M2, MR: MR, Lg: Lg, Lpi: Lpi, LpiR: LpiR, fr: fr, fo: fo, fg: fg, dTL: dTL, bands: bands, loss: loss, peak: pk, lossPeak: loss[pk], L1: sumdB(bands), Lw: 10 * lg((Wa + WaR) / 1e-12) };
    }
    // the Cv the gas rate needs, as the Separator Handling page has it (pressures psia, q MMSCFD, t °F)
    function cvNeed(q, sg, p1, p2, t) { var dp = Math.min(p1 - p2, p1 / 2), b = p1 - dp; return q * 1e6 / 24 / (963 * Math.sqrt(dp * (p1 + b) / (sg * (t + 459.67)))); }
    function cvBean(bean, cd, fl) { return 29.84 * cd * Math.pow(bean / 64, 2) / fl; }
    var COLD = 'The gas is outside the range of the gas property method (too cold or too high a pressure).';
    function state(sg, p, t) { var S = G.WTS_gaspvt_state, r = null; try { r = typeof S === 'function' ? S(sg, p, t, 0, 0, 0) : null; } catch (e) { r = null; } return r && fin(r.rho) && r.rho > 0 && fin(r.c) && fin(r.k) && r.k > 1 ? r : null; }
    // field units: {kind, q, liq, sg, p1, p2 psig, t1 °F, cv, bean, vd, id, wt in, lag dB, fl, fd, an, st, cd, patm?}
    function valve(i) {
        var e = [], bad = function (k, m) { e.push({ key: k, msg: m }); }, D = DEF[i.kind] || DEF.valve, v = function (k) { return fin(i[k]) ? i[k] : D[k]; };
        if (!(i.q > 0)) bad('q', 'This is for gas. For liquid use the tab Liquid valves.');
        if (!(i.p2 < i.p1)) bad('p2', 'The pressure after the valve has to be below the pressure before it.');
        if (!e.length && i.id < 0.5 * i.vd) bad('id', 'The pipe after the valve has to be at least half as wide as the valve outlet.');
        if (e.length) return { ok: false, errors: e, warnings: [] };
        var pa = siteAtm(i.patm), p1 = i.p1 + pa, p2 = i.p2 + pa, s1 = state(i.sg, p1, i.t1), J = G.WTS_gaspvt_isenthalpic, j = null, t2 = null, s2 = null;
        try { j = typeof J === 'function' ? J({ sg: i.sg, p1: p1, t1: i.t1, p2: p2 }) : null; } catch (x) { j = null; }
        if (j && j.ok && fin(j.cooling)) { t2 = i.t1 - j.cooling; s2 = state(i.sg, p2, t2); }
        if (!s1 || !s2) return { ok: false, errors: [{ key: 't1', msg: COLD }], warnings: [] };
        var fl = v('fl'), fd = v('fd'), cd = v('cd'), m = gasMass(i.q, i.sg), need = cvNeed(i.q, i.sg, p1, p2, i.t1), given = i.kind === 'choke' ? cvBean(i.bean, cd, fl) : fin(i.cv) ? i.cv : null, Cv = given == null ? need : given;
        var r = iec({ m: m, P1: p1 * PSI, P2: p2 * PSI, rho1: s1.rho * RHO, rho2: s2.rho * RHO, c2: s2.c * FT, k: s1.k, Cv: Cv, FL: fl, Fd: fd, d: i.vd * IN, Di: i.id * IN, t: i.wt * IN, An: v('an'), St: v('st'), Pa: pa * PSI }), w = [];
        var f2 = function (x) { return x >= 10 ? String(Math.round(x * 10) / 10) : String(Math.round(x * 100) / 100); };
        if (r.M2 > 0.8 || (r.MR != null && r.MR > 1)) w.push({ code: 'SONIC', st: 'bad', text: 'The gas is near the speed of sound in the pipe. The method does not hold here, the noise is higher than shown. Take a larger pipe.' });
        else if (r.M2 > 0.3) w.push({ code: 'WIDEN', st: 'warn', v: r.M2, text: 'The gas is fast in the pipe (Mach ' + f2(r.M2) + '): the widening after the valve is a second source, it is counted.' });
        if (given != null && (given / need > 2 || need / given > 2)) w.push({ code: 'CV', st: 'warn', a: given, b: need, text: 'Cv ' + f2(given) + ' and the rate do not fit together: the rate needs about ' + f2(need) + '. Check bean, pressures and rate.' });
        if (i.liq > 0) w.push({ code: 'WET', st: 'warn', text: 'Liquid in the stream: the method is for dry gas. The number is for the gas alone and has no verified accuracy.' });
        if (j.clamped) w.push({ code: 'COLD', st: 'warn', text: 'The gas gets colder than the gas property method can follow. The level is an estimate.' });
        if (i.id / i.wt > 200 || i.wt < 0.1) w.push({ code: 'THIN', st: 'warn', text: 'Thin pipe: levels are uncertain.' });
        var lag = fin(i.lag) ? i.lag : 0;
        return { ok: true, errors: [], warnings: w, wet: i.liq > 0, cold: !!j.clamped, sonic: w.some(function (x) { return x.code === 'SONIC'; }), kind: i.kind, m: m, mLiq: (i.liq > 0 ? i.liq : 0) * BPD_KGS, p1a: p1, p2a: p2, t2: t2, z1: s1.z, rho1: s1.rho * RHO, k: s1.k, c1: s1.c * FT, z2: s2.z, rho2: s2.rho * RHO, c2: s2.c * FT,
            Cv: Cv, cvNeed: need, cvGiven: given, fl: fl, fd: fd, L1: r.L1 - lag, lag: lag, Do_m: (i.id + 2 * i.wt) * IN, regime: REG[r.reg], iec: r };
    }
    // ── other sources and distance ───────────────────────────────────
    function ventL(rp) { var g = lg(rp), lo = 87.9084 * g + 12.7647, hi = 4.8239 * g + 51.6217; if (rp < 2.92) return lo; if (rp > 2.93) return hi; var a = 87.9084 * lg(2.92) + 12.7647, b = 4.8239 * lg(2.93) + 51.6217; return a + (b - a) * (rp - 2.92) / 0.01; }
    function ventSI(m, rp, c) { var L = ventL(rp), L30 = L + 10 * lg(0.5 * m * c * c); return { L: L, L30: L30, at: function (r) { return L30 - 20 * lg(r / 30) - 0.005 * Math.max(0, r - 30); } }; }
    function vent(i) {
        if (!(i.q > 0)) return { ok: false, errors: [{ key: 'q', msg: 'A vent needs a gas rate.' }], warnings: [] };
        var pa = siteAtm(i.patm), p1 = i.p1 + pa, s = state(i.sg, p1, i.t1); if (!s) return { ok: false, errors: [{ key: 't1', msg: COLD }], warnings: [] };
        var m = gasMass(i.q, i.sg), rp = p1 / pa, r = ventSI(m, rp, s.c * FT), w = [];
        if (rp < 1.5) w.push({ code: 'VENT_LOW', st: 'warn', text: 'Low pressure ratio: outside the range the chart is read for.' });
        if (rp > 10) w.push({ code: 'VENT_HIGH', st: 'warn', text: 'The chart ends at a pressure ratio of 10. The line goes on, the value is a guess on the loud side.' });
        return { ok: true, errors: [], warnings: w, m: m, rp: rp, c: s.c * FT, L: r.L, L30: r.L30, at: r.at };
    }
    function point(PWL, r) { return PWL - 20 * lg(r) - 7.98 - 0.005 * r; }
    function known(L, rm, r) { return L - 20 * lg(r / rm) - 0.005 * Math.max(0, r - rm); }
    function fromPipe(L1, r, Do, len) { var a = 1 + Do / 2, b = r + Do / 2, g = len > 0 ? Math.atan(len / (2 * b)) / Math.atan(len / (2 * a)) : 1; return L1 + 10 * lg(a / b * g) - 0.005 * Math.max(0, r - 1); }
    // the level of one worked source at r metres
    function levelAt(s, r) { return s.kind === 'vent' ? s.v.at(r) : s.kind === 'flare' ? point(s.pwl, r) : s.kind === 'level' ? known(s.lv, s.lr * FT, r) : fromPipe(s.v.L1, r, s.v.Do_m, fin(s.len) ? s.len * FT : 0); }

    // ── time and dose ────────────────────────────────────────────────
    function stay(rule, L) { return rule === '90/5' ? 8 / Math.pow(2, (L - 90) / 5) : rule === 'eu' ? 8 * Math.pow(10, (85 - L) / 10) : 8 / Math.pow(2, (L - 85) / 3); }      // eu: to the upper action value
    function lex(l) { var s = 0; l.forEach(function (x) { s += x.h * Math.pow(10, x.L / 10); }); return s > 0 ? 10 * lg(s / 8) : -Infinity; }
    function dose(rule, l) { var d = 0; if (rule === 'eu') return lex(l); l.forEach(function (x) { if (x.L >= 80) d += x.h / stay(rule, x.L); }); return d; }
    // ok | warn | bad for stays [{L, Lp, h}]: L as calculated, Lp with the margin
    function judge(rule, l) {
        var d = dose(rule, l.map(function (x) { return { L: x.L, h: x.h }; })), dp = dose(rule, l.map(function (x) { return { L: x.Lp, h: x.h }; })), loud = l.some(function (x) { return x.L >= 115; }), near = l.some(function (x) { return x.Lp >= 115; }), st;
        if (rule === 'eu') st = d >= 85 ? 'bad' : dp < 80 ? 'ok' : 'warn'; else st = dp <= 1 ? 'ok' : d <= 1 ? 'warn' : 'bad';
        if (loud) st = 'bad'; else if (near && st === 'ok') st = 'warn';
        return { st: st, d: d, dp: dp, loud: loud, near: !loud && near };
    }

    // ── pipe wall and sound ──────────────────────────────────────────
    function aivPower(P1, P2, W, TK, M) { return 10 * lg(Math.pow((P1 - P2) / P1, 3.6) * W * W * Math.pow(TK / M, 1.2)) + 126.1; }
    function aivLimit(dt) { return 173.6 - 0.125 * dt; }
    function aivJudge(p, pc, lim, dt) { return p > lim ? 'bad' : pc > lim ? 'near' : pc >= 155 ? 'warn' : dt > 115 ? 'thin' : 'ok'; }      // thin: no data for such a wall, so no pass
    // one source: v = the result of valve()
    function aiv(v, i) { var W = v.m + v.mLiq, p = aivPower(v.p1a, v.p2a, W, (i.t1 + 459.67) / 1.8, MA * i.sg), pc = p + (v.iec.reg >= 2 ? 6 : 0), dt = i.id / i.wt, lim = aivLimit(dt); return { W: W, pwl: p, pwlc: pc, dt: dt, lim: lim, st: aivJudge(p, pc, lim, dt) }; }

    // ── a line shaken by its flow ────────────────────────────────────
    var CLASS = { stiff: { name: 'stiff', f: 14, d: 60, a: function (D) { return 446187 + 646 * D + 9.17e-4 * D * D * D; }, b: function (D) { return 0.1 * Math.log(D) - 1.3739; } }, medstiff: { name: 'medium stiff', f: 7, d: 60, a: function (D) { return 283921 + 370 * D; }, b: function (D) { return 0.1106 * Math.log(D) - 1.501; } },
        medium: { name: 'medium', f: 4, d: 273, a: function (D) { return 150412 + 209 * D; }, b: function (D) { return 0.0815 * Math.log(D) - 1.3269; } }, flexible: { name: 'flexible', f: 1, d: 273, a: function (D) { return 41.21 * D + 49397; }, b: function (D) { return 0.0815 * Math.log(D) - 1.3842; } } };
    function classOf(f) { return f >= 14 ? 'stiff' : f >= 7 ? 'medstiff' : f >= 4 ? 'medium' : f >= 1 ? 'flexible' : null; }
    function factor(cls, Dmm, Tmm) { var c = CLASS[cls]; return c && Dmm >= c.d - 0.5 && Dmm <= 762.5 ? { a: c.a(Dmm), b: c.b(Dmm), Fv: c.a(Dmm) * Math.pow(Dmm / Tmm, c.b(Dmm)) } : null; }
    function beam(od, wt, rho) { var D = od * IN, d = D - 2 * wt * IN, I = PI / 64 * (Math.pow(D, 4) - Math.pow(d, 4)), m = PI / 4 * (D * D - d * d) * 7850 + PI / 4 * d * d * rho * RHO, s = Math.sqrt(203e9 * I / m); return { I: I, m: m, f1: function (L) { return PI / 2 * s / (L * L); }, span: function (f) { return Math.sqrt(PI / 2 / f * s); } }; }
    var RHO_GAS = 25;      // lb/ft³: contents above it are no gas, the relief for dry gas is not given (ASSUMED)
    // {od, wt in, rv2 lb/ft·s², rho lb/ft³, mu cp (dry gas) or null, span ft, f Hz}
    function fiv(i) {
        var B = beam(i.od, i.wt, i.rho), D = i.od * 25.4, T = i.wt * 25.4, rv = i.rv2 * 1.488164, f = i.f > 0 ? i.f : i.span > 0 ? B.f1(i.span * FT) : null, cls = f == null ? null : classOf(f), gas = i.mu > 0 && i.rho <= RHO_GAS, visc = gas ? Math.sqrt(i.mu) : 1;      // √(μ / 10⁻³ Pa·s), μ in cp
        var o = { m: B.m, I: B.I, f1: f, measured: i.f > 0, cls: cls, clsName: cls ? CLASS[cls].name : null, rv2: rv, visc: visc, spanStiff_ft: B.span(14) / FT, spanMed_ft: B.span(7) / FT, strong: rv > 20000, heavy: i.mu > 0 && !gas, Fv: null, lof: null };
        if (f == null) { o.st = null; o.code = 'NO_SPAN'; return o; }
        if (!cls) { o.st = 'bad'; o.code = 'TOO_LONG'; return o; }
        var F1 = factor(cls, D, T); if (!F1) {      // softer than the method knows. When the flow is too much for the next stiffer class already, it is too much here
            var F2 = factor('medstiff', D, T); o.lofMed = F2 ? rv / F2.Fv * visc : null; o.st = o.lofMed >= 1 ? 'bad' : 'warn'; o.code = 'NOT_COVERED'; return o;
        }
        o.a = F1.a; o.b = F1.b; o.Fv = F1.Fv; o.lof = rv / F1.Fv * visc; o.st = o.lof < 0.3 ? 'ok' : o.lof < 1 ? 'warn' : 'bad'; o.code = o.lof < 0.3 ? 'LOW' : o.lof < 0.5 ? 'BRANCH' : o.lof < 1 ? 'BRACE' : 'SHAKES'; return o;
    }
    // rule W: the usual outside diameters; a wall above a tenth of the diameter is not believed
    var OD = [2.375, 3.5, 4.5, 5.563, 6.625, 8.625, 10.75, 12.75, 14, 16, 18, 20, 24];
    function wall(id) { for (var k = 0; k < OD.length; k++) if (OD[k] >= id + 0.15 - 1e-9) { var w = (OD[k] - id) / 2; return w > 0.1 * OD[k] + 1e-9 ? null : { od: OD[k], wt: Number(w.toFixed(4)) }; } return null; }

    // ── liquid valves ────────────────────────────────────────────────
    var N4 = [0.11670521452767e4, -0.72421316703206e6, -0.17073846940092e2, 0.12020824702470e5, -0.32325550322333e7, 0.14915108613530e2, -0.48232657361591e4, 0.40511340542057e6, -0.23855557567849, 0.65017534844798e3];
    function psat(tF) { var T = (tF - 32) / 1.8 + 273.15, h = T + N4[8] / (T - N4[9]), a = h * h + N4[0] * h + N4[1], b = N4[2] * h * h + N4[3] * h + N4[4], c = N4[5] * h * h + N4[6] * h + N4[7]; return Math.pow(2 * c / (-b + Math.sqrt(b * b - 4 * a * c)), 4) * 1e6 / PSI; }      // water, psia
    // SI: {P1, P2, Pv, Pc Pa, Cv, FL, Fd}
    function cavSI(i) { var x = (i.P1 - i.P2) / (i.P1 - i.Pv), z = 0.9 / Math.sqrt(1 + 3 * i.Fd * Math.sqrt(i.Cv / (1.17 * i.FL))), z1 = z * Math.pow(6e5 / i.P1, 0.125), FF = 0.96 - 0.28 * Math.sqrt(i.Pv / i.Pc), dp = i.FL * i.FL * (i.P1 - FF * i.Pv); return { xF: x, xFz: z, xFz1: z1, FF: FF, dpChoke: dp, choked: i.P1 - i.P2 >= dp }; }
    // {p1, p2 psig, t °F, liquid 'sepwater'|'water'|'oil'|'other', pv, pc psia, cv, fl, fd, patm?}
    function cav(i) {
        var pa = siteAtm(i.patm), p1 = i.p1 + pa, p2 = i.p2 + pa, water = i.liquid === 'water' || i.liquid === 'sepwater', oil = i.liquid === 'oil', pv = fin(i.pv) ? i.pv : water ? psat(i.t) : oil ? p1 : NaN, pc = fin(i.pc) ? i.pc : water ? 3206.2 : NaN, e = [];
        if (!(p2 < p1)) e.push({ key: 'p2', msg: 'The pressure after the valve has to be below the pressure before it.' });
        if (!fin(pv)) e.push({ key: 'pv', msg: 'Type the vapour pressure of this liquid.' });
        if (!oil && !fin(pc)) e.push({ key: 'pc', msg: 'Type the critical pressure of this liquid.' });
        if (!e.length && !oil && !(pv < p1)) e.push({ key: fin(i.pv) ? 'pv' : 't', msg: 'The liquid boils before the valve already: its vapour pressure is not below the pressure before the valve.' });
        if (!e.length && !oil && !(pv < pc)) e.push({ key: 'pc', msg: 'The critical pressure has to be above the vapour pressure.' });
        if (e.length) return { ok: false, errors: e };
        var o = { ok: true, errors: [], pv: pv, pc: pc, dp: p1 - p2, gassy: i.liquid === 'sepwater', liquid: i.liquid };
        if (oil && !fin(i.pv)) { o.st = 'warn'; o.code = 'GAS_OUT'; return o; }      // oil at its bubble point: any drop frees gas
        if (oil && !fin(i.pc)) { if (p2 < pv) { o.st = 'warn'; o.code = 'GAS_OUT'; return o; } o.st = 'warn'; o.code = 'NO_PC'; return o; }
        var fl = fin(i.fl) ? i.fl : 0.9, fd = fin(i.fd) ? i.fd : 0.46, c = cavSI({ P1: p1 * PSI, P2: p2 * PSI, Pv: pv * PSI, Pc: pc * PSI, Cv: i.cv, FL: fl, Fd: fd });
        o.xF = c.xF; o.xFz = c.xFz; o.xFz1 = c.xFz1; o.FF = c.FF; o.dpChoke = c.dpChoke / PSI; o.choked = c.choked;
        o.code = p2 <= pv ? 'FLASH' : c.choked ? 'FULL' : c.xF >= c.xFz1 ? 'STARTS' : 'NONE'; o.st = o.code === 'FLASH' || o.code === 'FULL' ? 'bad' : o.code === 'STARTS' || o.gassy || oil ? 'warn' : 'ok'; return o;
    }

    // ── the whole page ───────────────────────────────────────────────
    // [name for a message, lowest, highest, {above, blank}] in field units; the page takes its rules from here
    var LIM = { q: ['Gas rate', 0, 500, { above: true }], liq: ['Liquid in the stream', 0, 200000, { blank: true }], sg: ['Gas gravity', 0.55, 1.5], p1: ['Pressure before', 0, 15000, { above: true }], p2: ['Pressure after', 0, 15000], t1: ['Temperature before', -50, 400], cv: ['Cv in use', 0.01, 10000, { blank: true }], bean: ['Bean', 1, 256], vd: ['Valve outlet bore', 0.5, 48], id: ['Pipe inside diameter', 0.5, 60], wt: ['Pipe wall', 0.05, 3],
        len: ['Bare pipe', 3, 10000, { blank: true }], lag: ['Noise lagging', 0, 25, { blank: true }], pwl: ['Sound power', 60, 200], lv: ['Level', 30, 150], lr: ['Distance of the measurement', 1, 3000], hl: ['Pipe length to the header', 0, 100000, { blank: true }], fl: ['Recovery factor', 0.3, 1, { blank: true }], fd: ['Style factor', 0.02, 1, { blank: true }], an: ['Efficiency exponent', -5, -3, { blank: true }], st: ['Strouhal number', 0.1, 0.3, { blank: true }], cd: ['Bean discharge factor', 0.5, 1, { blank: true }] };
    var NEED = { choke: ['q', 'liq', 'sg', 'p1', 'p2', 't1', 'bean', 'vd', 'id', 'wt', 'len', 'lag', 'hl', 'fl', 'fd', 'an', 'st', 'cd'], valve: ['q', 'liq', 'sg', 'p1', 'p2', 't1', 'cv', 'vd', 'id', 'wt', 'len', 'lag', 'hl', 'fl', 'fd', 'an', 'st'], psvline: ['q', 'liq', 'sg', 'p1', 'p2', 't1', 'cv', 'vd', 'id', 'wt', 'len', 'lag', 'hl', 'fl', 'fd', 'an', 'st'], vent: ['q', 'sg', 'p1', 't1'], flare: ['pwl'], level: ['lv', 'lr'] };
    var LLIM = { od: ['outside diameter', 2.375, 30], wt: ['wall', 0.05, 3], rv2: ['ρv²', 0, 1e6], rho: ['density', 0.01, 100], mu: ['gas viscosity', 0.005, 0.1, { blank: true }], span: ['span between supports', 1, 200, { blank: true }], f: ['measured frequency', 0.2, 100, { blank: true }] };
    var VLIM = { p1: ['pressure before', 0, 15000, { above: true }], p2: ['pressure after', 0, 15000], t: ['temperature', 32, 600], pv: ['vapour pressure', 0, 15000, { above: true, blank: true }], pc: ['critical pressure', 0, 15000, { above: true, blank: true }], cv: ['Cv', 0.01, 10000], fl: ['recovery factor', 0.3, 1, { blank: true }], fd: ['style factor', 0.02, 1, { blank: true }] };
    function off(L, v) { var o = L[3] || {}; if (!fin(v)) return !o.blank; return v < L[1] || v > L[2] || (o.above && v <= L[1]); }
    function check(errs, pre, who, L, keys, row) { keys.forEach(function (k) { if (off(L[k], row[k])) errs.push({ id: pre + k, key: k, blank: !fin(row[k]), lim: L[k], who: who, msg: who + ': ' + L[k][0].charAt(0).toLowerCase() + L[k][0].slice(1) + (fin(row[k]) ? ' goes from ' + L[k][1] + ' to ' + L[k][2] : ' is missing') + '.' }); }); }

    function compute(inp) {
        var o = { src: { ok: true, errors: [], list: [] }, ppl: { ok: true, errors: [], rows: [] }, wall: { ok: true, errors: [], rows: [], header: null }, shake: { ok: true, errors: [], rows: [] }, liq: { ok: true, errors: [], rows: [] } }, S = o.src, P = o.ppl;
        // sources
        (inp.sources || []).forEach(function (s, k) {
            if (!s || !KIND[s.kind]) return; var n = s.n || k + 1, who = s.name || KIND[s.kind], c = Object.assign({}, s, { n: n, name: who, relief: s.kind === 'vent' || s.kind === 'psvline', piped: !!PIPED[s.kind] }), before = S.errors.length; S.list.push(c);
            check(S.errors, 's' + n + '_', who, LIM, NEED[s.kind], s); if (S.errors.length > before) return;
            if (c.piped || s.kind === 'vent') { c.v = c.piped ? valve(Object.assign({ patm: inp.patm }, s)) : vent(Object.assign({ patm: inp.patm }, s)); if (!c.v.ok) { c.v.errors.forEach(function (e) { S.errors.push({ id: 's' + n + '_' + e.key, key: e.key, who: who, msg: who + ': ' + e.msg }); }); return; } c.warnings = c.v.warnings; } else c.warnings = [];
            c.done = true; c.L1 = c.piped ? c.v.L1 : null; c.L100 = levelAt(c, 100 * FT); c.wet = !!(c.v && c.v.wet); c.sonic = !!(c.v && c.v.sonic); c.cold = !!(c.v && c.v.cold) || c.warnings.some(function (x) { return x.code === 'THIN'; }); c.cvOff = c.warnings.some(function (x) { return x.code === 'CV'; });
        });
        if (!S.list.length) S.errors.push({ id: 's1_kind', key: 'kind', msg: 'Add at least one source.' });
        S.ok = !S.errors.length;
        // people
        var bg = fin(inp.bg) ? inp.bg : 60, rule = inp.rule || '85/3', margin = fin(inp.margin) ? inp.margin : 5, hours = 0, anyD = false, relief = S.list.some(function (s) { return s.relief; });
        o.bg = bg; o.rule = rule; o.margin = margin; o.relief = relief;
        if (bg !== 0 && (bg < 30 || bg > 110)) P.errors.push({ id: 'bg', msg: 'Background level goes from 30 to 110 dBA (0 = none).' });
        if (margin < 0 || margin > 10) P.errors.push({ id: 'margin', msg: 'The margin goes from 0 to 10 dB.' });
        if (S.ok) (inp.places || []).forEach(function (p, k) {
            var n = p.n || k + 1, name = p.name || 'Place ' + n, r = { n: n, name: name, h: fin(p.h) ? p.h : null, missing: [], parts: [], wet: false, sonic: false }, some = false, d = p.d || {};
            if (fin(p.h) && (p.h < 0 || p.h > 24)) P.errors.push({ id: 'p' + n + '_h', msg: name + ': hours go from 0 to 24.' });
            S.list.forEach(function (s) {
                var x = d[s.n]; if (!fin(x)) { r.missing.push(s.name); if (s.relief) r.openR = true; else r.open = true; return; } some = true;
                if (x * FT < 0.999) { P.errors.push({ id: 'p' + n + '_d' + s.n, near: true, msg: 'Nearer than 1 m (3.3 ft) the method does not hold.' }); return; }
                if (x > 30000) { P.errors.push({ id: 'p' + n + '_d' + s.n, far: true, msg: name + ': the distance goes up to 30000 ft.' }); return; }
                r.parts.push({ s: s, d: x, L: levelAt(s, x * FT) }); if (s.wet) r.wet = true; if (s.sonic) r.sonic = true; if (s.cold) r.cold = true; if (s.cvOff) r.cvOff = true;
            });
            if (!some && r.h == null) return;      // an unused column
            anyD = anyD || some; r.some = some; hours += r.h || 0; P.rows.push(r);
        });
        if (S.ok && hours > 24 + 1e-9) P.errors.push({ id: 'p' + P.rows.filter(function (r) { return r.h > 0; }).slice(-1)[0].n + '_h', msg: 'The hours of all places together are more than 24.' });
        if (S.ok && !anyD && !P.errors.length) P.errors.push({ id: 'p1_d' + S.list[0].n, none: true, msg: 'Give the distance to at least one source.' });
        P.ok = S.ok && !P.errors.length;
        if (P.ok) {
            P.rows.forEach(function (r) {
                var lvl = function (all) { var a = [], b = []; r.parts.forEach(function (p) { if (!all && p.s.relief) return; a.push(p.L); b.push(p.L + (p.s.kind === 'level' ? 0 : margin)); }); if (bg > 0) { a.push(bg); b.push(bg); } return a.length ? { L: sumdB(a), Lp: sumdB(b) } : null; };
                var N = lvl(false), Q = r.parts.some(function (p) { return p.s.relief; }) ? lvl(true) : null, e = N ? Math.pow(10, N.L / 10) : 0; r.L = N && r.some ? N.L : null; r.Lp = N && r.some ? N.Lp : null; r.Lr = Q ? Q.L : null; r.Lrp = Q ? Q.Lp : null;
                r.parts.forEach(function (p) { p.share = !p.s.relief && e > 0 ? Math.pow(10, p.L / 10) / e : null; p.shareR = Q ? Math.pow(10, p.L / 10) / Math.pow(10, Q.L / 10) : p.share; });
                if (r.parts.some(function (p) { return p.s.sonic && !p.s.relief; })) r.open = true;      // louder than shown, or a source left out: the longest stay is not known
                r.stay = r.Lp == null ? null : r.L >= 115 ? 0 : r.open ? null : Math.min(24, stay(rule, r.Lp)); r.stayBare = r.L == null || r.open ? null : Math.min(24, stay(rule, r.L)); r.stayR = Q ? (Q.L >= 115 ? 0 : r.open || r.openR || r.sonic ? null : Math.min(24, stay(rule, Q.Lp))) : null;
                if (r.L != null && r.h > 0) { r.j = judge(rule, [{ L: r.L, Lp: r.Lp, h: r.h }]); r.why = r.missing.length ? 'missing' : r.sonic ? 'sonic' : r.wet ? 'wet' : r.cvOff ? 'cv' : r.cold ? 'cold' : ''; r.st = r.j.st === 'ok' && r.why ? 'warn' : r.j.st; } else r.st = r.L >= 115 ? 'bad' : null;
            });
            var W = P.rows.filter(function (r) { return r.L != null; }), top = null; W.forEach(function (r) { if (!top || r.L > top.L + 1e-9 || (r.L > top.L - 1e-9 && (r.Lr || 0) > (top.Lr || 0))) top = r; }); P.worst = top;
            var stays = W.filter(function (r) { return r.h > 0; }); if (stays.length > 1) { P.day = judge(rule, stays.map(function (r) { return { L: r.L, Lp: r.Lp, h: r.h }; })); P.day.hours = hours; P.day.n = stays.length; if (P.day.st === 'ok' && stays.some(function (r) { return r.why; })) P.day.st = 'warn'; }
        }
        // pipe walls
        if (S.ok) {
            var pw = [], pc = [], HD = inp.header || {};
            S.list.forEach(function (s) { if (!s.piped) return; var a = aiv(s.v, s), hl = fin(s.hl) ? s.hl : 0; a.s = s; a.loss = 3 * hl / (50 * s.id / 12); o.wall.rows.push(a); pw.push(a.pwl - a.loss); pc.push(a.pwlc - a.loss); });
            if (HD.on && pw.length) {
                [['id', 'Header inside diameter', 0.5, 60], ['wt', 'Header wall', 0.05, 3]].forEach(function (x) { if (!(HD[x[0]] >= x[2] && HD[x[0]] <= x[3])) o.wall.errors.push({ id: 'hd_' + x[0], key: 'hd_' + x[0], blank: !fin(HD[x[0]]), lim: [x[1], x[2], x[3]], msg: x[1] + ' goes from ' + x[2] + ' to ' + x[3] + ' in.' }); });
                if (!o.wall.errors.length) { var h = { pwl: sumdB(pw), pwlc: sumdB(pc), dt: HD.id / HD.wt }; h.lim = aivLimit(h.dt); h.st = aivJudge(h.pwl, h.pwlc, h.lim, h.dt); o.wall.header = h; }
            }
        }
        o.wall.ok = S.ok && !o.wall.errors.length;
        // lines
        (inp.lines || []).forEach(function (l, k) {
            var any = Object.keys(LLIM).some(function (x) { return fin(l[x]); }); if (!any) return; var n = l.n || k + 1, who = l.name || 'Line ' + n, b = o.shake.errors.length; check(o.shake.errors, 'l' + n + '_', who, LLIM, Object.keys(LLIM), l);
            if (o.shake.errors.length === b && 2 * l.wt >= l.od) o.shake.errors.push({ id: 'l' + n + '_wt', msg: who + ': the wall is as thick as the pipe.' }); if (o.shake.errors.length > b) return;
            var r = fiv(l); r.n = n; r.name = who; r.guess = !!l.guess; r.slug = !!l.slug; r.shown = r.st === 'ok' && (r.guess || r.slug) ? 'warn' : r.st; o.shake.rows.push(r);
        });
        o.shake.ok = !o.shake.errors.length;
        // liquid valves
        (inp.valves || []).forEach(function (v, k) {
            var any = ['p1', 'p2', 't', 'cv', 'pv', 'pc'].some(function (x) { return fin(v[x]); }); if (!any) return; var n = v.n || k + 1, who = v.name || 'Valve ' + n, b = o.liq.errors.length;
            check(o.liq.errors, 'v' + n + '_', who, VLIM, ['p1', 'p2', 't', 'pv', 'pc', 'cv', 'fl', 'fd'], v); if (o.liq.errors.length > b) return;
            var r = cav(Object.assign({ patm: inp.patm }, v)); if (!r.ok) { r.errors.forEach(function (e) { o.liq.errors.push({ id: 'v' + n + '_' + e.key, msg: who + ': ' + e.msg }); }); return; } r.n = n; r.name = who; o.liq.rows.push(r);
        });
        o.liq.ok = !o.liq.errors.length;
        return o;
    }

    G.WTS_noise = { compute: compute, valve: valve, _iec: iec, vent: vent, ventSI: ventSI, point: point, known: known, fromPipe: fromPipe, levelAt: levelAt, sumdB: sumdB, stay: stay, dose: dose, lex: lex, judge: judge, aivPower: aivPower, aivLimit: aivLimit, aiv: aiv, fiv: fiv, factor: factor, beam: beam, CLASS: CLASS, wall: wall, psat: psat, cav: cav, cavSI: cavSI, gasMass: gasMass, molar: molar, F: F, A: A, DEF: DEF, KIND: KIND, LIM: LIM, NEED: NEED, LLIM: LLIM, VLIM: VLIM };

    // ── methods register ─────────────────────────────────────────────
    var M = G.WTS_methods = G.WTS_methods || { queue: [] }, reg = function (k, st, t, src, test) { var e = { key: 'noise.' + k, module: 'noise', title: t, status: st, kind: st === 'assumption' ? 'assumption' : 'method', source: src, test: test || null, usedBy: ['noise'], isDefault: false }; if (M.register) M.register(e); else M.queue.push(e); };
    reg('valveGas', 'verified', 'Noise of gas in a valve, level 1 m from the pipe', 'IEC 60534-8-3:2010, standard valve', 'noise-engine.test.js N1');
    reg('vent', 'verified', 'Noise of a relief valve or vent open to the air', 'API Std 521, noise of a discharge to the air (chart read as two straight lines)', 'noise-engine.test.js N4');
    reg('fromPipe', 'assumption', 'Level at a distance from a bare pipe', 'Geometry of a line source; the ground is not counted');
    reg('margin', 'assumption', 'Margin of 5 dB on calculated levels', 'Own choice');
    reg('beanCv', 'assumption', 'Cv of a bean, F_L 0.90, F_d 1, C_d 0.85', 'A single round hole; own choice');
    reg('dose', 'verified', 'Stay and dose in a day', '29 CFR 1910.95 Table G-16; NIOSH 98-126 (1998); Directive 2003/10/EC', 'noise-engine.test.js N6');
    reg('aivPower', 'provisional', 'Sound power inside the pipe', 'Carucci and Mueller 1982');
    reg('aivLimit', 'provisional', 'Limit of the sound power by D/t', 'Eisinger 1996');
    reg('aivChoked', 'assumption', 'Addition of 6 dB for choked flow', 'Energy Institute 2008 form; only moves a result to ⚠');
    reg('fivFactor', 'verified', 'ρv² against the support factor', 'Energy Institute 2008 form; Walia et al. 2023', 'noise-engine.test.js F1 F2');
    reg('fivClass', 'assumption', 'Support class from a beam on two rests', 'Own choice; steel 203 GPa, 7850 kg/m³');
    reg('cavitation', 'verified', 'Start of cavitation in a liquid valve', 'IEC 60534-8-4:2015; IEC 60534-2-1', 'noise-engine.test.js C1');
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, N = G.WTS_noise, bad = [], n = 0;
    function near(a, b, tol, w) { n++; if (!(Math.abs(a - b) <= tol)) bad.push(w + ': ' + a + ' for ' + b); }
    var r = N._iec({ m: 2.22, P1: 1e6, P2: 7.2e5, rho1: 5.3, rho2: 5.3 * 0.72, c2: Math.sqrt(1.22 * 8314.462618 * 450 / 19.8), k: 1.22, Cv: 90, FL: 0.792 / 0.98, Fd: 0.2959450058448346, d: 0.1, Di: 0.2031, t: 0.008, rp: 8000 });
    near(r.L1, 91.6763, 1e-3, 'example 1 of the standard'); near(N.ventSI(14.6, 330e3 / 101325, 353).L30, 113.684, 1e-3, 'vent'); near(N.stay('85/3', 88), 4, 1e-12, 'stay'); near(N.psat(212), 14.71, 0.02, 'water at 212 °F');
    if (typeof console !== 'undefined') console[bad.length ? 'error' : 'log']('[noise-engine self-test] ' + (bad.length ? 'FAILED ' + bad.join('; ') : n + '/' + n + ' checks passed'));
    if (bad.length && typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1;
})();
