// =============================================================================
// WTS — 49-calc-wp-integ-ct.js  (Round 9; helper module: no page in window.WTS_calcRegistry)
// -----------------------------------------------------------------------------
// Release 6.1, lane L4 (docs/V61-PLAN.md sections 3.7 and 10, item 4.1): hanging-load check of a coiled tubing or velocity string, merged into
// window.WTS_wp_integrity as `ct`. Page part: 49-calc-integ-ctui.js. Pure: no DOM, storage, timers; nothing throws on user data. Field units.
//
//   ct(rec, o) → {ok:true, verdict:'ok'|'warn'|'needsRating'|'fail', governing, checks:{tension, triaxial, burst, collapse}, sections, surface, weight, pull, …}
//             | {ok:false, code:'INCOMPLETE'|'REFUSED'|'GRADE_YIELD', missing:[names], errors:[text]}      no value is assumed for a blank
//     rec = integrity.ct {use:'job'|'hung', topMd, botMd, sec:[{od_in, wall_in, len_ft}] top down, grade, Yp_psi, collapse_psi, hostId_in, end:'open'|'closed',
//           inPpg, outPpg, pIn_psig, whp_psig, bha_lbf (buoyed)};   o = {survey: rows of the well model, deepest: its deepest string or perforation MD, used without a survey, df: {tension, triaxial, burst, collapse}}
//
// METHOD (provisional): tension > 0, z = TVD, g = 0.052·ppg.  p_i = p_in + g_i·z, p_o = whp + g_o·z.  Buoyed weight w_b = w + g_i·A_i − g_o·A_o.
//   Effective force at the end = the buoyed weight of the tools; upwards dF_eff/ds = w_b·cos(inclination), so F_eff grows by w_b per foot of TVD; it is
//   continuous where the size changes.  Real force F_a = F_eff + p_i·A_i − p_o·A_o.
//   job: weight at the injector = F_eff(top) − whp·A_o (below 0 = the pipe has to be pushed in); balance depth = where the weight in the well equals whp·A_o.
//   Tension Yp·A/F_a; von Mises (WTS_wp_integrity.vme) with F_a/A ± bendingStress(OD, dogleg); burst from WTS_wp_integrity.ratings; collapse only
//   against an entered rating (never derived, never ✓ without it).  A closed end is checked a second time with the inside bled to 0 at surface.
//   A job string is checked a third time above the stripper, at the top: the outside is the atmosphere (p_o = 0) and the force in the wall is the one just
//   below it (no friction in the stripper).
//   Pull left = the least over the string of (tension limit, von Mises limit) less F_a.
//   Stretch (item 4.2) against the unloaded length: sum of the integral of [F_a − 2ν(p_i·A_i − p_o·A_o)] ds/(E·A), E 30e6 psi, ν 0.30.  Free length of a
//   pull test {F1_lbf, F2_lbf, stretch_in}: the length from the top whose stretch under F2 − F1 is the measured one (one size: E·A·ΔL/(F2 − F1)).
//   NOT in it: fatigue, reel and guide-arch bending, corrosion, welds, H2S allowance, friction, buckling, lock-up. stringForces is not used: its end
//   force is a packer formula.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NS = G.WTS_wp_integrity = G.WTS_wp_integrity || {};        // merge, never replace; never NOT_BUILT on the namespace
    var PROVISIONAL = 'provisional — not verified against a published example', LABEL = 'screening — not a design certification';
    var DF_DEF = { burst: 1.10, collapse: 1.00, tension: 1.30, triaxial: 1.25 }, KINDS = ['tension', 'triaxial', 'burst', 'collapse'], STEP = 100, E_STEEL = 30e6, NU = 0.30;
    var NAMES = { use: 'use of the string', botMd: 'end depth', od: 'outside diameter', wall: 'wall', Yp_psi: 'yield strength', end: 'end type', inPpg: 'fluid density inside', outPpg: 'fluid density outside',
        pIn_psig: 'pressure inside at surface', whp_psig: 'wellhead pressure', hostId_in: 'smallest bore it runs through', len: 'length of a section' };
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _w(code, msg) { return { code: code, msg: String(msg).slice(0, 290) }; }
    function _no(code, errors, missing) { return { ok: false, code: code, errors: errors, missing: missing || [], warnings: [], verified: false, label: PROVISIONAL, screening: LABEL }; }
    function _path(survey, bot) {      // the trajectory only: a stand-in string, so the strings of the well model do not matter here
        var WB = G.WTS_wp_well; if (!WB || typeof WB.build !== 'function') return null;
        try { var W = WB.build({ survey: Array.isArray(survey) ? survey : [], strings: [{ kind: 'casing', od: 20, id: 19, topMd: 0, botMd: bot }], midPerfMd: bot }, {}); return W && W.ok ? W : null; } catch (e) { return null; }
    }
    function _dls(W, md) { var st = W.stations || []; for (var k = 1; k < st.length; k++) if (md <= st[k].md + 1e-9) return _fin(st[k].dls) ? st[k].dls : 0; return 0; }
    // the pull test: {ok, free_ft} | {ok:false, text}; null when nothing is entered
    function _pullTest(t, S, L, incMax) {
        if (!_isObj(t) || !['F1_lbf', 'F2_lbf', 'stretch_in'].some(function (k) { return _fin(t[k]); })) return null;
        var miss = [['F1_lbf', 'first pull'], ['F2_lbf', 'second pull'], ['stretch_in', 'measured stretch']].filter(function (k) { return !_fin(t[k[0]]); }).map(function (k) { return k[1]; });
        if (miss.length) return { ok: false, text: 'Still to enter: ' + miss.join(', ') + '.' };
        if (!(t.F2_lbf > t.F1_lbf) || !(t.stretch_in > 0)) return { ok: false, text: 'The second pull must be more than the first one, and the stretch above 0.' };
        var left = t.stretch_in / (t.F2_lbf - t.F1_lbf), len = 0;                       // inches per lbf still to be found
        for (var i = 0; i < S.length; i++) {
            var c = 12 / (E_STEEL * S[i].A), part = S[i].bot - S[i].top;
            if (left <= part * c + 1e-15) return { ok: true, free_ft: len + left / c, short: incMax > 20 };
            left -= part * c; len += part;
        }
        return { ok: false, text: 'The stretch gives a free length of more than the string: check the two pulls and the measurement.' };
    }
    // axial stresses at which the von Mises stress at the inner wall equals lim: sa² − sa(sr + st) + sr² + st² − sr·st = lim²; the upper one, or null
    function _saMax(V, lim) { var d = lim * lim - 0.75 * (V.st - V.sr) * (V.st - V.sr); return d >= 0 ? (V.sr + V.st) / 2 + Math.sqrt(d) : null; }

    function ct(rec, o) {
        o = o || {};
        if (!_isObj(rec)) return _no('NO_RECORD', ['no coiled tubing record']);
        var CP = G.WTS_ctpipe;
        if (!CP || typeof CP.props !== 'function' || typeof NS.vme !== 'function' || typeof NS.ratings !== 'function' || typeof NS.bendingStress !== 'function') return _no('MISSING_ENGINE', ['the pipe engines are not loaded']);
        var miss = [], bad = [], sec = Array.isArray(rec.sec) ? rec.sec.filter(_isObj) : [], top = _fin(rec.topMd) ? rec.topMd : 0;
        function need(k, name) { if (miss.indexOf(name || NAMES[k]) === -1) miss.push(name || NAMES[k]); }
        if (rec.use !== 'job' && rec.use !== 'hung') need('use');
        if (rec.use === 'hung' && !_fin(rec.topMd)) need('topMd', 'hang-off depth');
        if (!sec.length) { need('od'); need('wall'); }
        sec.forEach(function (s, i) { if (!_fin(s.od_in)) need('od'); if (!_fin(s.wall_in)) need('wall'); if (!_fin(s.len_ft) && i < sec.length - 1) need('len'); });
        ['botMd', 'Yp_psi', 'inPpg', 'outPpg', 'pIn_psig', 'whp_psig', 'hostId_in'].forEach(function (k) { if (!_fin(rec[k])) need(k); });
        if (rec.end !== 'open' && rec.end !== 'closed') need('end');
        if (miss.length) return _no('INCOMPLETE', ['Still to enter: ' + miss.join(', ') + '.'], miss);
        var bot = rec.botMd;
        if (sec.length > 4) bad.push('At most 4 sections.');
        if (!(rec.Yp_psi > 0)) bad.push('The yield strength must be above 0.');
        ['inPpg', 'outPpg', 'pIn_psig', 'whp_psig'].forEach(function (k) { if (rec[k] < 0) bad.push('The ' + NAMES[k] + ' must not be below 0.'); });
        // a slip of the unit is refused, not worked out
        ['inPpg', 'outPpg'].forEach(function (k) { if (rec[k] > 25) bad.push('The ' + NAMES[k] + ' is out of range: at most 25 ppg (3.0 kg/L). Check its unit.'); });
        ['pIn_psig', 'whp_psig'].forEach(function (k) { if (rec[k] > 30000) bad.push('The ' + NAMES[k] + ' is out of range: at most 30,000 psig (206,843 kPa). Check its unit.'); });
        // a collapse rating above what the strongest section can hold (1.2 × the yield of its inner wall) is a slip (6.6)
        if (rec.collapse_psi > 0 && rec.Yp_psi > 0 && typeof NS.ratingBounds === 'function') {
            var most = sec.reduce(function (m, s) { var B = s.od_in > 0 && s.wall_in > 0 && s.wall_in < s.od_in / 2 ? NS.ratingBounds({ od_in: s.od_in, id_in: s.od_in - 2 * s.wall_in, Yp_psi: rec.Yp_psi }) : null; return B ? Math.max(m, B.collapse.max) : m; }, 0);
            if (most > 0 && rec.collapse_psi > most) bad.push('The collapse rating is more than this pipe can hold: check the entry.');
        }
        if (rec.Yp_psi > 200000) bad.push('The yield strength is out of range: at most 200,000 psi (1,378,951 kPa). Check its unit.');
        if (top < 0 || !(bot > top)) bad.push('The end depth must be below the top.');
        if (rec.use === 'job' && top > 100) bad.push('A job string starts at the wellhead: its top is not deeper than 100 ft.');
        sec.forEach(function (s, i) {
            var n = sec.length > 1 ? 'Section ' + (i + 1) + ': ' : '';
            if (!(s.od_in > 0)) bad.push(n + 'the outside diameter must be above 0.'); else if (!(s.wall_in > 0) || s.wall_in >= s.od_in / 2) bad.push(n + 'the wall must be above 0 and less than half of the outside diameter.');
            if (_fin(s.len_ft) && !(s.len_ft > 0)) bad.push(n + 'the length must be above 0.');
            if (s.od_in >= rec.hostId_in) bad.push(n + 'the outside diameter does not pass the smallest bore it runs through.');
        });
        if (bad.length) return _no('REFUSED', bad);
        // the grade carries its own yield: another typed value is asked, not chosen
        if (rec.grade && CP.GRADES[rec.grade] && Math.abs(CP.GRADES[rec.grade] - rec.Yp_psi) > 0.5) return _no('GRADE_YIELD', ['The grade ' + rec.grade + ' and the typed yield strength do not agree.']);
        var known = sec.reduce(function (a, s) { return a + (_fin(s.len_ft) ? s.len_ft : 0); }, 0), last = sec[sec.length - 1], L = bot - top;
        if (_fin(last.len_ft) ? Math.abs(known - L) > 1 : !(L - known > 0)) return _no('REFUSED', ['The lengths of the sections do not add up to the length of the string: the end less the top.']);
        var W = _path(o.survey, bot); if (!W) return _no('MISSING_ENGINE', ['the well path cannot be worked out']);
        var hasSurvey = W.survey.kind !== 'vertical';
        if (hasSurvey && bot > W.survey.tdMd + 1e-6) return _no('REFUSED', ['The end depth is below the last survey station of the well model.']);
        // no survey: the deepest string or perforation is the depth of the well as far as the model knows it
        if (!hasSurvey && _fin(o.deepest) && o.deepest > 0 && bot > o.deepest + 1e-6) return _no('REFUSED', ['The end depth is below the deepest string and perforation of the well model. If the hole goes deeper, enter the survey there.']);

        var gi = 0.052 * rec.inPpg, go = 0.052 * rec.outPpg, warn = [], md = top, df = {};
        KINDS.forEach(function (k) { var v = o.df && o.df[k]; df[k] = _fin(v) && v > 0 ? v : DF_DEF[k]; });
        var S = sec.map(function (s, i) {
            var p = CP.props(s.od_in, s.wall_in), len = i < sec.length - 1 ? s.len_ft : bot - md, Ai = Math.PI / 4 * p.id_in * p.id_in, Ao = Math.PI / 4 * s.od_in * s.od_in;
            var R = NS.ratings({ od_in: s.od_in, id_in: p.id_in, Yp_psi: rec.Yp_psi, collapse_psi: rec.collapse_psi });
            var q = { od_in: s.od_in, wall_in: s.wall_in, id_in: p.id_in, A: p.area_in2, Ai: Ai, Ao: Ao, w: p.wt_ppf, wb: p.wt_ppf + gi * Ai - go * Ao, top: md, bot: md + len, burst_psi: R && R.ok ? R.burst_psi : null };
            md += len; return q;
        });
        // points top down, F_eff by exact steps of TVD
        var pts = [], F = _fin(rec.bha_lbf) ? rec.bha_lbf : 0, tvd = W.tvdAt, stn = hasSurvey ? W.stations.map(function (x) { return x.md; }) : [], incMax = 0;
        for (var i = S.length - 1; i >= 0; i--) {
            var q = S[i], m = [q.top, q.bot]; for (var k = Math.floor(q.top / STEP) + 1; k * STEP < q.bot; k++) m.push(k * STEP);
            stn.forEach(function (x) { if (x > q.top && x < q.bot) m.push(x); });
            m = m.sort(function (a, b) { return b - a; }).filter(function (x, j, a) { return j === 0 || a[j - 1] - x > 1e-9; });
            for (var j = 0; j < m.length; j++) {
                if (j) F += q.wb * (tvd(m[j - 1]) - tvd(m[j]));
                pts.push({ md: m[j], z: tvd(m[j]), s: q, Feff: F, dls: hasSurvey ? _dls(W, m[j]) : 0 });
                if (hasSurvey) { var a0 = W.at(m[j]); if (a0 && _fin(a0.inc) && a0.inc > incMax) incMax = a0.inc; }
            }
        }
        pts.reverse();
        var stretch = 0;
        pts.forEach(function (p) { var q = p.s, pi = rec.pIn_psig + gi * p.z, po = rec.whp_psig + go * p.z, x = pi * q.Ai - po * q.Ao; p.e = (p.Feff + x - 2 * NU * x) / (E_STEEL * q.A); });
        for (var g = 1; g < pts.length; g++) if (pts[g].s === pts[g - 1].s) stretch += (pts[g].e + pts[g - 1].e) / 2 * (pts[g].md - pts[g - 1].md) * 12;
        // the two states: as entered, and a closed end with the inside bled off
        var states = [{ key: 'entered', pIn: rec.pIn_psig }]; if (rec.end === 'closed' && rec.pIn_psig > 0) states.push({ key: 'bled', pIn: 0 });
        var checks = {}, pull = null;
        KINDS.forEach(function (c) { checks[c] = { kind: c, sf: null, df: df[c], md: null, state: null, verdict: 'ok' }; });
        function take(c, sf, p, st, more) { var x = checks[c]; if (x.sf === null || sf < x.sf) { x.sf = sf; x.md = p.md; x.state = st.key; Object.assign(x, more || {}); } }
        function check(p, st, pi, po, Fa, sb) {        // the four checks at one point; returns the von Mises stress
            var q = p.s, sa = Fa / q.A, V = NS.vme(sa + sb, pi, po, q.od_in, q.id_in), V2 = sb > 0 ? NS.vme(sa - sb, pi, po, q.od_in, q.id_in) : V, v = Math.max(V.vme, V2.vme);
            if (Math.abs(Fa) > 0) take('tension', rec.Yp_psi * q.A / Math.abs(Fa), p, st, { Fa: Fa });
            if (v > 0) take('triaxial', rec.Yp_psi / v, p, st, { vme: v });
            if (pi > po && q.burst_psi > 0) take('burst', q.burst_psi / (pi - po), p, st, { dp: pi - po });
            if (po > pi && rec.collapse_psi > 0) take('collapse', rec.collapse_psi / (po - pi), p, st, { dp: po - pi });
            var sm = _saMax(V, rec.Yp_psi / df.triaxial), left = Math.min(rec.Yp_psi * q.A / df.tension, sm === null ? -Infinity : (sm - sb) * q.A) - Fa;
            if (pull === null || left < pull.left) pull = { left: left, md: p.md, state: st.key };
            return v;
        }
        states.forEach(function (st) {
            pts.forEach(function (p, i) {
                var q = p.s, pi = st.pIn + gi * p.z, po = rec.whp_psig + go * p.z, Fa = p.Feff + pi * q.Ai - po * q.Ao, v = check(p, st, pi, po, Fa, NS.bendingStress(q.od_in, p.dls) || 0);
                if (st.key === 'entered') { p.pi = pi; p.po = po; p.Fa = Fa; p.vme = v; }
                if (i === 0 && rec.use === 'job') check(p, { key: 'stripper' }, st.pIn, 0, Fa, 0);
            });
        });
        var t = pts[0], e = pts[pts.length - 1], q0 = S[0];
        KINDS.forEach(function (c) { var x = checks[c]; x.verdict = x.sf !== null && x.sf < x.df - 1e-9 ? 'fail' : 'ok'; });
        if (!(rec.collapse_psi > 0)) { checks.collapse.verdict = 'needsRating'; warn.push(_w('COLLAPSE_RATING_NEEDED', '⚠ Collapse rating needed: no collapse rating is derived. Enter the one of the pipe certificate.')); }
        if (pull && !_fin(pull.left)) pull = { left: null, md: pull.md, state: pull.state };
        var endDp = e.pi - e.po, inj = rec.use === 'job' ? t.Feff - rec.whp_psig * q0.Ao : null, bal = null;
        if (rec.end === 'open' && Math.abs(endDp) > 50) warn.push(_w('OPEN_END_DP', '⚠ The end is open, but the entered pressures and densities do not balance there: check the surface pressures and the two densities. No pass is given.'));
        if (rec.use === 'job') {
            // running in: the lowest d feet of the string (its last section first) and the tools against whp on the section that passes the seal
            var d = 0, w = _fin(rec.bha_lbf) ? rec.bha_lbf : 0, n = Math.max(200, Math.ceil(L / 50)), h = L / n, at = function (x) { var y = bot - x; for (var u = S.length - 1; u > 0; u--) if (y >= S[u].top) return S[u]; return S[0]; };
            if (rec.whp_psig * S[S.length - 1].Ao <= w) bal = 0;
            for (var r = 1; bal === null && r <= n; r++) {
                d = r * h;
                // weight of the lowest d feet at depths 0 … d: section by section, bottom up
                var w1 = _fin(rec.bha_lbf) ? rec.bha_lbf : 0; for (var u = S.length - 1, from = d; u >= 0 && from > 0; u--) { var len = Math.min(from, S[u].bot - S[u].top); w1 += S[u].wb * (tvd(top + from) - tvd(top + from - len)); from -= len; }
                var g1 = w1 - rec.whp_psig * at(d).Ao, g0 = w - rec.whp_psig * at(d - h).Ao;
                if (g1 >= 0) bal = g1 === g0 ? d : top + (d - h) + h * Math.max(0, Math.min(1, -g0 / (g1 - g0)));
                w = w1;
            }
            if (inj < 0) warn.push(_w('PUSH_IN', '⚠ The pipe has to be pushed in at its end depth: the wellhead pressure on it is more than its weight. The part under compression is not checked for buckling.'));
        }
        if (!hasSurvey) warn.push(_w('NO_SURVEY', 'ℹ No survey in the well model: a vertical well is taken, without bending' + (_fin(o.deepest) && o.deepest > 0 ? '.' : '; the end depth is not checked against the depth of the well.')));
        if (!_fin(rec.bha_lbf)) warn.push(_w('NO_BHA', 'ℹ No tool weight entered: 0 is used.'));
        var verdict = KINDS.some(function (c) { return checks[c].verdict === 'fail'; }) ? 'fail' : checks.collapse.verdict === 'needsRating' ? 'needsRating' : warn.some(function (x) { return x.code === 'OPEN_END_DP' || x.code === 'PUSH_IN'; }) ? 'warn' : 'ok';
        var gov = null; KINDS.forEach(function (c) { var x = checks[c]; if (x.sf !== null && (!gov || x.sf / x.df < gov.sf / gov.df)) gov = x; });
        if (verdict === 'needsRating') gov = checks.collapse;
        return { ok: true, verdict: verdict, governing: gov ? { kind: gov.kind, sf: gov.sf, df: gov.df, md: gov.md, state: gov.state } : null, checks: checks, df: df, sections: S, pts: pts, use: rec.use, end: rec.end, top: top, bot: bot, length: L, bled: states.length > 1,
            surface: { Fa: t.Fa, Feff: t.Feff, vme: t.vme, pi: t.pi, po: t.po }, endDp: endDp, injector_lbf: inj, balance_ft: bal, pull: pull, stretch_in: stretch, test: _pullTest(rec.test, S, L, incMax), incMax: incMax, survey: hasSurvey, warnings: warn, errors: [], verified: false, label: PROVISIONAL, screening: LABEL };
    }
    NS.ct = ct;

    G.WTS_methods = G.WTS_methods || { queue: [] };
    (G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); })({
        key: 'integrity.ct.hanging', module: 'integrity', title: 'Coiled tubing or velocity string: hanging load, weight at the injector, balance depth, pull left', status: 'provisional', kind: 'method',
        source: 'static force balance with effective force (hydrostatics, elasticity); von Mises with Lamé stresses', test: null, usedBy: ['integrity'], isDefault: false,
        note: PROVISIONAL + '; checked by integ-ct.test.js (own arithmetic). Also the stretch and the free length of a pull test. No fatigue, reel bending, friction, buckling or lock-up' });
})();
