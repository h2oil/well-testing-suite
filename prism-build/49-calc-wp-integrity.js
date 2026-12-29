// =============================================================================
// WTS — 49-calc-wp-integrity.js  (Round 9; helper module + a Well Performance card: no page in window.WTS_calcRegistry)
// -----------------------------------------------------------------------------
// Release 5.0, lane L5 — annulus pressure limits (screening MAASP) and the sustained casing pressure log (docs/V5-PLAN.md §3.5, §4.5;
// frozen fixture tests/_v5-l5-shapes.js INTEGRITY_CASES / TUBULAR_RATING_FIELDS / A52_1).
//
// SCREENING ONLY — "screening — not a design certification"; every number here is provisional (D17: verified:false, "provisional — not
// verified against a published example"): the API TR 5C3 table values are not read (O2), so a burst rating is either the value the user
// enters (source 'table') or Barlow's formula with the 87.5 % wall tolerance (source 'barlow'); collapse ratings are entered only.
//
// LIMIT AT SURFACE for annulus X (field units: psi, psi/ft, ft TVD):
//   outer burst     P ≤ burst / DF_b − max(0, (G_ann − G_back)·TVD_bottom)   (TVD_bottom and G_back entered; else at the surface: burst / DF_b)
//   inner collapse  P ≤ collapse / DF_c − max(0, (G_ann − G_in)·TVD_bottom)  (G_in default 0 = an evacuated inner string, the worst case)
//   shoe            P ≤ (FG − G_ann)·TVD_shoe                                  (FG entered, or the DFIT closure gradient — a lower bound, provisional)
//   wellhead        P ≤ the wellhead / annulus valve rating
// every limit is listed with its basis and the governing (smallest) one is named; MAASP = the governing limit.
// Barlow: P_b = 0.875 · 2 · Yp · t / D (Yp minimum yield psi, t wall in, D OD in) — L5-BURST-1: 13-3/8" 68 lb/ft (t 0.480") at 80 ksi =
// 5,024.3 psi (5,020 rounded to 10 psi). Minimum yields of the API grades are specification data (GRADES).
// Sustained casing pressure log: bleed-down / build-up arithmetic on (t h, p psig, event) rows.
//
// STORAGE: the additive 'integrity' key of wts_wellperf_model (amendment A52-1; WTS_wp_model.validate hands it to validateRec): a plain JSON
// object ≤ 24 kB {v:1, annuli:[…], scp:[…]}; unknown sub-keys (a later release's, e.g. v52) pass through unchanged. No new localStorage key.
// The namespace is merged, never replaced (5.2 extends it).
//
// PUBLIC: window.WTS_wp_integrity = { compute(model, opts), sustained(log), validateRec(rec), barlow(od, wall, Yp), rating(spec), GRADES,
//                                      PROVISIONAL, LABEL, DF_DEFAULT }
//         window.WTS_wellperf_ext.integrity — the card on step ① of Well Performance (inputs wpv_int_*, results #wpv_int_res)
// No timers, polling or function wrapping.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var PROVISIONAL = 'provisional — not verified against a published example';
    var LABEL = 'screening — not a design certification';
    var DF_DEFAULT = { burst: 1.1, collapse: 1.0 };          // ASSUMED design factors (editable)
    var CAP_BYTES = 24576;
    // API 5CT minimum yield strength by grade (psi) — specification data
    var GRADES = { H40: 40000, J55: 55000, K55: 55000, N80: 80000, L80: 80000, C90: 90000, T95: 95000, C110: 110000, P110: 110000, Q125: 125000 };
    var KINDS = ['shoe', 'burst', 'collapse', 'wellhead'];

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _num(v) { if (v === null || v === undefined || v === '') return null; var x = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return _fin(x) ? x : null; }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function _w(code, msg) { return { code: code, msg: String(msg).slice(0, 299) }; }
    function _r2(x) { return Math.round(x * 100) / 100; }

    function barlow(od, wall, Yp) {
        od = _num(od); wall = _num(wall); Yp = _num(Yp);
        if (!(od > 0 && wall > 0 && wall < od / 2 && Yp > 0)) return null;
        return 0.875 * 2 * Yp * wall / od;
    }
    // TUBULAR_RATING_FIELDS: {key, grade, Yp_psi, burst_psi, collapse_psi, source} for a WTS_tubulars key or {od_in, wall_in}
    function rating(spec) {
        spec = _isObj(spec) ? spec : {};
        var T = G.WTS_tubulars, e = (spec.key && T && typeof T.find === 'function') ? T.find(spec.key) : null;
        var od = _num(spec.od_in) != null ? _num(spec.od_in) : (e ? e.od : null), wall = _num(spec.wall_in) != null ? _num(spec.wall_in) : (e ? e.wall : null);
        var grade = typeof spec.grade === 'string' && GRADES[spec.grade.toUpperCase()] ? spec.grade.toUpperCase() : null;
        var Yp = _num(spec.Yp_psi) != null ? _num(spec.Yp_psi) : (grade ? GRADES[grade] : null);
        var bTab = _num(spec.burst_psi), cTab = _num(spec.collapse_psi);
        var out = { key: e ? e.key : (spec.key || null), grade: grade, Yp_psi: Yp, burst_psi: null, collapse_psi: cTab != null && cTab > 0 ? cTab : null, source: null, od_in: od, wall_in: wall };
        if (bTab != null && bTab > 0) { out.burst_psi = bTab; out.source = 'table'; }
        else { var b = barlow(od, wall, Yp); if (b != null) { out.burst_psi = b; out.source = 'barlow'; } }
        return out;
    }

    // one annulus spec, flat (fixture L5-MAASP-1) or nested ({outer:{…}, inner:{…}})
    function _annulus(a, i, warnings) {
        var name = String(a.name == null ? ['A', 'B', 'C'][i] || ('X' + (i + 1)) : a.name).slice(0, 12);
        var G_ann = _num(a.G_ann_psi_ft) != null ? _num(a.G_ann_psi_ft) : (_num(a.ann_ppg) != null ? _num(a.ann_ppg) * 0.052 : null);
        var limits = [], errs = [];
        if (!(G_ann >= 0 && G_ann < 2)) { errs.push('annulus ' + name + ': enter the annulus fluid gradient (psi/ft) or density (ppg)'); return { name: name, limits: [], governing: null, maasp_psi: null, errors: errs }; }
        var tvdB = _num(a.bottom_tvd_ft), gBack = _num(a.G_back_psi_ft), gIn = _num(a.G_in_psi_ft) != null ? _num(a.G_in_psi_ft) : 0;
        var dfb = _num(a.DF_burst) > 0 ? _num(a.DF_burst) : DF_DEFAULT.burst, dfc = _num(a.DF_collapse) > 0 ? _num(a.DF_collapse) : DF_DEFAULT.collapse;
        // 6.6: a factor below 1 (collapse 0.8, pipe held by cement) would lift the limit above the rating: it is not used, and said
        if (dfb < 1) { dfb = DF_DEFAULT.burst; warnings.push(_w('DF_LOW', 'Annulus ' + name + ': the burst design factor is below 1 and is not used, the usual one is. Type 1 or more.')); }
        if (dfc < 0.8) { dfc = DF_DEFAULT.collapse; warnings.push(_w('DF_LOW', 'Annulus ' + name + ': the collapse design factor is too low and is not used, 1 is. Below 1 is only for pipe held by cement.')); }
        else if (dfc < 1) warnings.push(_w('DF_CEMENT', 'Annulus ' + name + ': the collapse design factor is below 1: only for pipe held by cement.'));
        // outer string burst
        var ob = _num(a.outer_burst_psi) != null ? { burst_psi: _num(a.outer_burst_psi), source: 'table' } : (_isObj(a.outer) ? rating(a.outer) : null);
        if (ob && ob.burst_psi > 0) {
            var bAt = ob.burst_psi / dfb, basisB = 'outer burst ' + Math.round(ob.burst_psi) + ' psi (' + (ob.source === 'barlow' ? 'Barlow, 87.5 % wall' : 'entered rating') + ') / DF ' + dfb;
            if (tvdB > 0 && gBack != null) { var dh = Math.max(0, (G_ann - gBack) * tvdB); bAt -= dh; basisB += ' − (' + G_ann.toFixed(3) + ' − ' + gBack.toFixed(3) + ') psi/ft × ' + Math.round(tvdB) + ' ft'; }
            else { basisB += ', at the surface (TVD 0)'; if (!(gBack != null)) warnings.push(_w('NO_BACKUP', 'Annulus ' + name + ': no back-up gradient entered — the burst limit is taken at the surface only.')); }
            limits.push({ kind: 'burst', psi: bAt, basis: basisB, source: ob.source });
        }
        // inner string collapse (entered ratings only until API TR 5C3 is read)
        var ic = _num(a.inner_collapse_psi) != null ? _num(a.inner_collapse_psi) : (_isObj(a.inner) ? rating(a.inner).collapse_psi : null);
        if (ic > 0) {
            var cAt = ic / dfc, basisC = 'inner collapse ' + Math.round(ic) + ' psi (entered rating) / DF ' + dfc;
            if (tvdB > 0) { cAt -= Math.max(0, (G_ann - gIn) * tvdB); basisC += ' − (' + G_ann.toFixed(3) + ' − ' + gIn.toFixed(3) + ' inside) psi/ft × ' + Math.round(tvdB) + ' ft'; }
            else basisC += ', at the surface (TVD 0)';
            limits.push({ kind: 'collapse', psi: cAt, basis: basisC, source: 'table' });
        }
        // shoe (fracture gradient; the DFIT closure gradient when chosen — a lower bound, provisional)
        var tvdS = _num(a.shoe_tvd_ft), FG = _num(a.FG_psi_ft), fgSrc = 'entered';
        if (a.FG_source === 'dfit') {
            var d = G.WTS_state && G.WTS_state.dfit, cg = d && _num(d.closureGrad);
            if (cg > 0) { FG = cg; fgSrc = 'DFIT closure gradient (minimum stress — a lower bound of the fracture gradient, provisional)'; }
            else warnings.push(_w('NO_DFIT_FG', 'Annulus ' + name + ': no DFIT closure gradient is available — the entered fracture gradient is used.'));
        }
        if (tvdS > 0 && FG > 0) {
            if (FG <= G_ann) warnings.push(_w('FG_LE_GANN', 'Annulus ' + name + ': the fracture gradient is not above the annulus fluid gradient — the shoe limit is zero or negative.'));
            limits.push({ kind: 'shoe', psi: (FG - G_ann) * tvdS, basis: '(' + FG.toFixed(3) + ' FG, ' + fgSrc + ' − ' + G_ann.toFixed(3) + ') psi/ft × ' + Math.round(tvdS) + ' ft shoe TVD', source: fgSrc === 'entered' ? 'entered' : 'dfit' });
        }
        var wh = _num(a.wellhead_psi);
        if (wh > 0) limits.push({ kind: 'wellhead', psi: wh, basis: 'wellhead / annulus valve rating', source: 'entered' });
        limits.sort(function (x, y) { return KINDS.indexOf(x.kind) - KINDS.indexOf(y.kind); });
        limits.forEach(function (l) { l.psi = _r2(l.psi); });
        var gov = null; limits.forEach(function (l) { if (!gov || l.psi < gov.psi) gov = l; });
        if (!limits.length) errs.push('annulus ' + name + ': no limit can be computed — enter at least a rating, the shoe depth with the fracture gradient, or the wellhead rating');
        if (gov && gov.psi < 0) warnings.push(_w('MAASP_NEGATIVE', 'Annulus ' + name + ': the governing limit is negative — the annulus fluid alone exceeds it.'));
        return { name: name, G_ann_psi_ft: G_ann, limits: limits, governing: gov ? gov.kind : null, maasp_psi: gov ? gov.psi : null, errors: errs };
    }
    // 5.2/L1 (V52-D3): the I1 rating of the bounding strings is taken ONLY when the 5.2 'ratings' sub-key is present; an entered annulus value
    // (outer burst, outer catalogue key / grade, inner collapse) always wins. Annulus A = production casing outside / tubing inside, B = the next
    // casing outside / production casing inside … (strings at the surface ordered by ID). Without integrity.ratings the specs pass unchanged.
    function _annStrings(model) {
        var S = model && model.well && Array.isArray(model.well.strings) ? model.well.strings : [], idx = [];
        var inn = G.WTS_wp_well && typeof G.WTS_wp_well.innerTubing === 'function' ? G.WTS_wp_well.innerTubing(S) : [];       // a string inside the tubing bounds no annulus here
        S.forEach(function (s, i) { if (inn.indexOf(i) === -1 && _isObj(s) && _num(s.id) > 0 && (_num(s.topMd) || 0) <= 1e-6) idx.push(i); });
        idx.sort(function (a, b) { return S[a].id - S[b].id; });
        return idx;
    }
    function fromRatings(model, specs) {
        var I = model && _isObj(model.integrity) ? model.integrity : null;
        if (!I || !Array.isArray(I.ratings) || !I.ratings.length || typeof NS.pipeFor !== 'function') return specs;
        var order = _annStrings(model);
        return specs.map(function (a, j) {
            var inner = order[j], outer = order[j + 1], s = Object.assign({}, a);
            if (outer != null && _num(a.outer_burst_psi) == null && !a.outer_key && !a.outer_grade && !_isObj(a.outer)) {
                var Po = NS.pipeFor(model, outer), row = Po && Po.ratingRow;
                if (row && Po.rating && Po.rating.ok && Po.rating.burst_psi > 0) {
                    s.outer = Po.rating.burstSource === 'barlow' ? { od_in: Po.od_in, wall_in: Po.wall_in, Yp_psi: Po.rating.Yp_psi } : { burst_psi: Po.rating.burst_psi, od_in: Po.od_in, wall_in: Po.wall_in };
                }
            }
            if (inner != null && _num(a.inner_collapse_psi) == null && !_isObj(a.inner)) {
                var Pi = NS.pipeFor(model, inner);
                if (Pi && Pi.ratingRow && Pi.rating && Pi.rating.collapse_psi > 0) s.inner_collapse_psi = Pi.rating.collapse_psi;
            }
            return s;
        });
    }
    function compute(model, opts) {
        opts = opts || {};
        var warnings = [], errors = [], src;
        if (Array.isArray(opts.annuli)) src = opts.annuli;
        else if (opts.G_ann_psi_ft != null || opts.ann_ppg != null) src = [opts];
        else { var I = model && _isObj(model.integrity) ? model.integrity : null; src = I && Array.isArray(I.annuli) ? I.annuli : []; }
        src = src.filter(_isObj).slice(0, 3);
        if (!Array.isArray(opts.annuli) && opts.G_ann_psi_ft == null && opts.ann_ppg == null) src = fromRatings(model, src);
        if (!src.length) return { ok: false, errors: ['no annulus entered'], warnings: [], annuli: [], verified: false, provisional: PROVISIONAL, label: LABEL };
        var annuli = src.map(function (a, i) { var r = _annulus(a, i, warnings); errors = errors.concat(r.errors); delete r.errors; return r; });
        return { ok: annuli.some(function (a) { return a.governing; }), errors: errors, warnings: warnings, annuli: annuli, verified: false, provisional: PROVISIONAL, label: LABEL };
    }

    // sustained casing pressure log: rows {t_h, p_psig, event: 'bleed' | 'reading', vol_bbl?} — a 'bleed' row marks the end of a bleed-down
    // that started at the previous row; the rows after it (to the next bleed) are its build-up
    function sustained(log) {
        var rows = (Array.isArray(log) ? log : []).filter(_isObj).map(function (r) { return { t: _num(r.t_h), p: _num(r.p_psig), ev: r.event === 'bleed' ? 'bleed' : 'reading', vol: _num(r.vol_bbl) }; })
            .filter(function (r) { return r.t != null && r.p != null; }).sort(function (a, b) { return a.t - b.t; });
        if (rows.length < 2) return { ok: false, errors: ['at least two readings (time h, pressure psig) are needed'], warnings: [], bleed: [], buildUp: [] };
        var bleed = [], build = [], warnings = [];
        for (var i = 1; i < rows.length; i++) {
            if (rows[i].ev !== 'bleed') continue;
            var a = rows[i - 1], b = rows[i];
            bleed.push({ t0_h: a.t, t1_h: b.t, p0_psig: a.p, p1_psig: b.p, dp_psi: _r2(a.p - b.p), vol_bbl: b.vol, hours: _r2(b.t - a.t) });
            var j = i + 1, seg = [];
            while (j < rows.length && rows[j].ev !== 'bleed') { seg.push(rows[j]); j++; }
            if (!seg.length) continue;
            var last = seg[seg.length - 1], dt = last.t - b.t, rate = dt > 0 ? (last.p - b.p) / dt : null, p24 = null;
            var all = [b].concat(seg);
            for (var k = 1; k < all.length; k++) if (all[k].t - b.t >= 24) { var x0 = all[k - 1], x1 = all[k]; p24 = x0.p + (x1.p - x0.p) * ((b.t + 24 - x0.t) / (x1.t - x0.t || 1)); break; }
            var rec = a.p > 0 ? (last.p - b.p) / (a.p - b.p || 1) : null;
            build.push({ from_h: b.t, to_h: last.t, p_start_psig: b.p, p_end_psig: last.p, rate_psi_h: rate != null ? _r2(rate) : null, p24_psig: p24 != null ? _r2(p24) : null,
                recovered_frac: rec != null ? Math.round(rec * 1000) / 1000 : null });
            if (rec != null && rec >= 0.9) warnings.push(_w('SCP_REBUILDS', 'The pressure built back to ' + Math.round(rec * 100) + ' % of the pre-bleed value after ' + _r2(dt) + ' h — sustained casing pressure (a source is feeding the annulus).'));
        }
        if (!bleed.length) warnings.push(_w('NO_BLEED', 'No bleed row: mark the reading that ends a bleed-down with event "bleed".'));
        return { ok: true, errors: [], warnings: warnings, bleed: bleed, buildUp: build, verified: false, provisional: PROVISIONAL };
    }

    // A52-1 delegate: a plain JSON object ≤ 24 kB; known numbers cleaned, unknown sub-keys pass through unchanged
    // 5.2/L1 (W0-C3): the 5.2 sub-keys are cleaned in place, never normalised or filled: a numeric field is coerced (a number string → number,
    // anything else → null), an enum outside its values is dropped, a wrong shape (an object where an array belongs, or the reverse) is removed
    // with INTEGRITY_52_SHAPE; v52, unknown keys and the shapes of the other lanes' sub-keys (steps / apb / annT) pass unchanged.
    var NUM52 = { df: ['burst', 'collapse', 'tension', 'triaxial'], fluids: ['packer_ppg', 'mudBehind_ppg', 'backup_psift', 'gas_psift', 'oil_psift'],
                  packer: ['md', 'bore_in', 'slackoff_lbf', 'margin_ft'], loads: ['pTest_psig', 'pInj_psig', 'injFluid_ppg', 'sithp_psig', 'evacTo_ft', 'tocMd'] };
    var ENUM52 = { fluids: { backup: ['pore', 'fluid'] }, packer: { type: ['free', 'anchored', 'landed'] } };
    var RATING_NUM = ['str', 'Yp_psi', 'burst_psi', 'collapse_psi', 'tension_lbf', 'lbft'], RATING_SRC = ['barlow', 'user', 'table'];
    function _clean52(o, warnings) {
        var bad = [];
        Object.keys(NUM52).forEach(function (k) {
            if (!(k in o)) return;
            if (!_isObj(o[k])) { delete o[k]; bad.push(k); return; }
            NUM52[k].forEach(function (f) { if (f in o[k] && o[k][f] !== null && typeof o[k][f] !== 'number') o[k][f] = _num(o[k][f]); else if (f in o[k] && typeof o[k][f] === 'number' && !_fin(o[k][f])) o[k][f] = null; });
            var en = ENUM52[k]; if (en) Object.keys(en).forEach(function (f) { if (f in o[k] && en[f].indexOf(o[k][f]) === -1) delete o[k][f]; });
        });
        if ('loads' in o && _isObj(o.loads) && 'use' in o.loads && !Array.isArray(o.loads.use)) delete o.loads.use;
        // the SITHP source choice of the Well Integrity page ('testlog:<period id>'; 5.2 review fix): a string of that form, else dropped
        if ('loads' in o && _isObj(o.loads) && 'sithpFrom' in o.loads) { var sf = o.loads.sithpFrom; if (typeof sf === 'string' && /^testlog:./.test(sf)) o.loads.sithpFrom = sf.slice(0, 48); else delete o.loads.sithpFrom; }
        if ('ratings' in o) {
            if (!Array.isArray(o.ratings)) { delete o.ratings; bad.push('ratings'); }
            else o.ratings = o.ratings.filter(_isObj).slice(0, 20).map(function (r) {
                RATING_NUM.forEach(function (f) { if (f in r && r[f] !== null && typeof r[f] !== 'number') r[f] = _num(r[f]); else if (f in r && typeof r[f] === 'number' && !_fin(r[f])) r[f] = null; });
                if ('source' in r && RATING_SRC.indexOf(r.source) === -1) delete r.source;
                if (r.grade != null) r.grade = String(r.grade).replace(/[^A-Za-z0-9]/g, '').slice(0, 8);
                return r;
            });
        }
        ['steps', 'apb', 'annT'].forEach(function (k) { if (k in o && o[k] !== null && (k === 'steps' ? !Array.isArray(o[k]) : !_isObj(o[k]))) { delete o[k]; bad.push(k); } });
        if (bad.length) warnings.push(_w('INTEGRITY_52_SHAPE', 'integrity: ' + bad.join(', ') + ' had the wrong shape and was not kept'));
    }
    var ANN_NUM = ['G_ann_psi_ft', 'ann_ppg', 'G_back_psi_ft', 'G_in_psi_ft', 'bottom_tvd_ft', 'shoe_tvd_ft', 'FG_psi_ft', 'DF_burst', 'DF_collapse', 'wellhead_psi', 'outer_burst_psi', 'inner_collapse_psi'];
    function validateRec(rec) {
        if (!_isObj(rec)) return { ok: false, rec: null, warnings: [_w('INTEGRITY_BAD', 'the integrity record is not an object')] };
        var o = _clone(rec), warnings = [];
        if (o.v == null) o.v = 1;
        if (Array.isArray(o.annuli)) o.annuli = o.annuli.filter(_isObj).slice(0, 3).map(function (a) { ANN_NUM.forEach(function (k) { if (k in a) a[k] = _num(a[k]); }); if (a.name != null) a.name = String(a.name).replace(/[\u0000-\u001f<>]/g, '').slice(0, 12); return a; });
        if (Array.isArray(o.scp)) o.scp = o.scp.filter(_isObj).slice(0, 500).map(function (r) { ['t_h', 'p_psig', 'vol_bbl'].forEach(function (k) { if (k in r) r[k] = _num(r[k]); }); if (r.event != null) r.event = r.event === 'bleed' ? 'bleed' : 'reading'; return r; });
        _clean52(o, warnings);
        var bytes = Math.max(JSON.stringify(o).length, JSON.stringify(rec).length);
        if (bytes > CAP_BYTES) return { ok: false, rec: null, bytes: bytes, warnings: [_w('INTEGRITY_TOO_BIG', 'integrity: ' + Math.round(bytes / 1024) + ' kB is above the 24 kB limit — not kept')] };
        return { ok: true, rec: o, bytes: bytes, warnings: warnings };
    }

    var NS = G.WTS_wp_integrity = (G.WTS_wp_integrity && !G.WTS_wp_integrity.NOT_BUILT) ? G.WTS_wp_integrity : {};   // merge, never replace (5.2 extends it)
    NS.compute = compute; NS.sustained = sustained; NS.validateRec = validateRec; NS.barlow = barlow; NS.rating = rating;
    NS.GRADES = Object.freeze(Object.assign({}, GRADES)); NS.PROVISIONAL = PROVISIONAL; NS.LABEL = LABEL; NS.DF_DEFAULT = Object.freeze(Object.assign({}, DF_DEFAULT)); NS.CAP_BYTES = CAP_BYTES;
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_wp_integrity'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }

    // methods register entries (queue pattern)
    G.WTS_methods = G.WTS_methods || { queue: [] };
    var reg = G.WTS_methods.register || function (e) { G.WTS_methods.queue.push(e); };
    reg({ key: 'integrity.burst.barlow', module: 'wellperf', title: 'Casing burst rating by Barlow (87.5 % wall) when no table value is entered', status: 'provisional', kind: 'method',
        source: 'Barlow thin-wall formula with the API 87.5 % minimum-wall tolerance; the API TR 5C3 table is not read (O2)', test: null, usedBy: ['wellperf'], isDefault: false,
        note: 'wp-integrity.test.js L5-BURST-1 reproduces the formula only (5,024.3 → 5,020 psi)' });
    reg({ key: 'integrity.maasp', module: 'wellperf', title: 'Annulus pressure limits (screening MAASP): shoe, burst, collapse, wellhead', status: 'provisional', kind: 'method',
        source: 'limit at surface = min(rating / DF − hydrostatic difference, (FG − G_ann)·TVD_shoe, wellhead rating) — screening arithmetic, no published worked example', test: null, usedBy: ['wellperf'], isDefault: false,
        note: 'design factors burst 1.1 / collapse 1.0 ASSUMED and editable; screening — not a design certification' });
    reg({ key: 'integrity.df', module: 'wellperf', title: 'Integrity design factors burst 1.10 / collapse 1.00 (MAASP card); tension 1.30 on body yield / triaxial 1.25 (Well Integrity load cases)', status: 'assumption', kind: 'assumption',
        source: 'engineering choice (editable; O52-3)', test: null, usedBy: ['wellperf', 'integrity'], isDefault: true });

    // ── the Well Performance card (step ①) ──────────────────────────────────────────────────────────────────────────────────────
    function _ui() { var P = G.WTS_wellperf_page; return P && P.ui ? (typeof P.ui === 'function' ? P.ui() : null) : null; }
    function _byId(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _model() { var M = G.WTS_wp_model; try { return M && typeof M.read === 'function' ? M.read() : null; } catch (e) { return null; } }
    function _rec() { var M = _model(); return M && _isObj(M.integrity) ? M.integrity : { v: 1, annuli: [], scp: [] }; }
    var FIELDS = [
        ['G_ann_psi_ft', 'Annulus fluid gradient', 'grad', 'psi/ft'], ['G_back_psi_ft', 'Back-up gradient (outside)', 'grad', 'psi/ft'],
        ['bottom_tvd_ft', 'Annulus bottom TVD', 'length', 'ft'], ['outer_burst_psi', 'Outer string burst (blank = Barlow)', 'pressure', 'psi'],
        ['outer_key', 'Outer string (catalogue key)', null, ''], ['outer_grade', 'Outer string grade', null, ''],
        ['inner_collapse_psi', 'Inner string collapse (entered)', 'pressure', 'psi'], ['shoe_tvd_ft', 'Shoe TVD', 'length', 'ft'],
        ['FG_psi_ft', 'Fracture gradient at the shoe', 'grad', 'psi/ft'], ['wellhead_psi', 'Wellhead / annulus rating', 'pressure', 'psi'],
        ['DF_burst', 'Design factor burst', null, ''], ['DF_collapse', 'Design factor collapse', null, '']];
    var TEXTF = { outer_key: 1, outer_grade: 1 };
    // the SCP log text in the display units (pressure gauge), one reading per line: "time_h pressure [bleed]"
    function _scpText(U, scp) { return (scp || []).map(function (r) { return [r.t_h, _fin(r.p_psig) ? Math.round(_dv(U, r.p_psig, 'pressureG') * 1000) / 1000 : ''].concat(r.event === 'bleed' ? ['bleed'] : []).join(' '); }).join('\n'); }
    // a pressure in the display units with the page's number format (groups / decimal comma)
    function _pfG(U, v) { var d = _dv(U, v, 'pressureG'); return (U && typeof U.fmt === 'function') ? U.fmt(d, 1) : String(Math.round(d * 10) / 10); }
    function _pf(U, v) { var d = _dv(U, v, 'pressure'); return (U && typeof U.fmt === 'function') ? U.fmt(d, 1) : String(Math.round(d * 10) / 10); }
    // 'grad' = a pressure gradient: 22-units has no category, so the card converts it here (1 psi/ft = 6.894757 kPa / 0.3048 m = 22.62059 kPa/m)
    var GRAD_K = 6.894757293168361 / 0.3048;
    function _isMetric(U) { return !!(U && typeof U.metric === 'function' && U.metric()); }
    function _dv(U, v, cat) { if (cat === 'grad') return (_fin(v) && _isMetric(U)) ? v * GRAD_K : v; return U && cat && typeof U.dv === 'function' && _fin(v) ? U.dv(v, cat) : v; }
    function _fromD(U, v, cat) { if (cat === 'grad') return _isMetric(U) ? v / GRAD_K : v; return (U && typeof U.fromDisp === 'function') ? U.fromDisp(v, cat) : v; }
    function _lab(U, cat, u) { if (cat === 'grad') return _isMetric(U) ? 'kPa/m' : u; return U && cat && typeof U.lab === 'function' ? U.lab(cat, u) : u; }
    function _annSpec(a) {   // the stored row → the compute spec (outer key / grade → rating)
        var s = Object.assign({}, a);
        if (!_num(a.outer_burst_psi) && (a.outer_key || a.outer_grade)) { s.outer = { key: a.outer_key || null, grade: a.outer_grade || null }; delete s.outer_burst_psi; }
        return s;
    }
    // 6.5: a limits card nobody has used is no part of a report: it stands there from the first value on
    function _used(R) { R = R || {}; return R.fgSource === 'dfit' || !!(R.scp && R.scp.length) || !!(Array.isArray(R.ratings) && R.ratings.length) || (R.annuli || []).some(function (a) { return a && FIELDS.some(function (f) { return a[f[0]] != null && a[f[0]] !== ''; }); }); }
    function _mark() { var u = _used(_rec()); ['wpv_int_card', 'wpv_int_res'].forEach(function (id) { var e = _byId(id); if (e && e.classList) e.classList.toggle('rp-skip', !u); }); }
    function stepHtml(n) {
        if (n !== 1) return null;
        var U = _ui(), R = _rec(), rows = (R.annuli && R.annuli.length) ? R.annuli : [{ name: 'A' }];
        var names = ['A', 'B', 'C'];
        var head = '<tr><th>Input</th>' + names.map(function (nm) { return '<th>Annulus ' + nm + '</th>'; }).join('') + '</tr>';
        var body = FIELDS.map(function (f) {
            return '<tr><td>' + _esc(f[1]) + (f[3] ? ' <span class="wp-u">(' + _esc(_lab(U, f[2], f[3])) + ')</span>' : '') + '</td>' + names.map(function (nm, i) {
                var a = rows[i] || {}, v = a[f[0]], txt = TEXTF[f[0]] ? (v == null ? '' : String(v)) : (_fin(v) ? String(Math.round(_dv(U, v, f[2]) * 1e6) / 1e6) : '');
                return '<td><input id="wpv_int_' + nm + '_' + f[0] + '" data-int="' + nm + '" data-f="' + f[0] + '" ' + (TEXTF[f[0]] ? 'type="text"' : 'type="number" step="any" inputmode="decimal"') + ' value="' + _esc(txt) + '" aria-label="' + _esc('Annulus ' + nm + ', ' + f[1]) + '"></td>';
            }).join('') + '</tr>';
        }).join('');
        return '<div class="card' + (_used(R) ? '' : ' rp-skip') + '" id="wpv_int_card" data-no-persist><div class="card-title">Annulus pressure limits (screening)</div>' +
            '<div class="wp-tw" data-no-stack><table class="dtable"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
            '<div class="fg wts-line wpi-line"><div class="fg-item"><label for="wpv_int_fgsrc">Fracture gradient source</label><select id="wpv_int_fgsrc"><option value="entered"' + (R.fgSource !== 'dfit' ? ' selected' : '') + '>Entered</option><option value="dfit"' + (R.fgSource === 'dfit' ? ' selected' : '') + '>DFIT closure gradient (provisional)</option></select></div>' +
            '<div class="fg-item"><label for="wpv_int_scp">Sustained casing pressure log (time h, pressure ' + _esc(_lab(U, 'pressureG', 'psig')) + ', bleed)</label><textarea id="wpv_int_scp" rows="2" placeholder="0 850&#10;0.5 120 bleed&#10;24 610">' + _esc(_scpText(U, R.scp)) + '</textarea></div></div>' +
            '<div class="rp-skip" id="wpv_int_link">' + _linkHtml() + '</div></div>';
    }
    // 6.5: the inputs stand on step ③ Well, Annuli; the limits on the right side (view Limits)
    function outHtml(n) { return n !== 1 ? null : '<div class="wp-vblk" data-wts-view="integ"><div id="wpv_int_res"' + (_used(_rec()) ? '' : ' class="rp-skip"') + '>' + resHtmlInner() + '</div></div>'; }
    // 5.2/L1 (V52-D11): one link to the Well Integrity page and, once that page has computed, one verdict row read from WTS_state.integrity
    // (no recompute). Both sit in an .rp-skip box, so the Well Performance report and its snapshot are unchanged.
    var VERD_TXT = { ok: '✓ all load cases within the design factors', fail: '✗ a load case is below its design factor', needsRating: '⚠ a rating is needed', warn: '⚠ no pass is given', none: 'no load case' };
    // the governing row in the display units and the app number format, built here from the raw fields (5.2 review fix); g.text is the fallback
    var GOV_CASE = { tleak: 'Tubing leak', test: 'Annulus pressure test', gts: 'Gas to surface', inj: 'Injection', shut: 'Shut-in on oil', evac: 'Full evacuation', tubEvac: 'Tubing evacuated' };
    var GOV_KIND = { burst: 'burst', collapse: 'collapse', axial: 'axial', tri: 'triaxial (von Mises)' };
    function _govText(g) {
        var U = _ui();
        if (g && g.name && _fin(g.sf)) return g.name + ', SF ' + (U && typeof U.fmt === 'function' ? U.fmt(Math.floor(g.sf * 1000) / 1000, 3) : String(Math.floor(g.sf * 1000) / 1000));      // test string, annulus, coiled tubing (6.6)
        if (g && g.name) return g.name + ' (open)';
        if (!g || !GOV_CASE[g.case] || !GOV_KIND[g.kind] || !_fin(g.md)) return g && g.text ? String(g.text) : '';
        var f = function (v, d) { return (U && typeof U.fmt === 'function') ? U.fmt(v, d) : String(Math.round(v * Math.pow(10, d)) / Math.pow(10, d)); };
        return GOV_CASE[g.case] + ', ' + GOV_KIND[g.kind] + ' at ' + f(_dv(U, g.md, 'length'), 0) + ' ' + _lab(U, 'length', 'ft') + ' MD' +
            (g.sf == null || !_fin(g.sf) ? ' (' + (g.kind === 'collapse' ? 'collapse rating' : g.kind === 'burst' ? 'burst rating or grade' : 'grade') + ' needed)' : ', SF ' + f(g.sf, 3));
    }
    function _linkHtml() {
        var S = G.WTS_state && G.WTS_state.integrity, row = '';
        var PG = G.WTS_integrity_page, old = !!(S && S.of && PG && typeof PG.wellKey === 'function' && PG.wellKey(_model()) !== S.of);
        if (S && S.ts && S.verdict && old) row = '<div class="rrow"><span class="rl">Well Integrity (load cases)</span><span class="rv">⚠ the well has changed since the last check: open Casing &amp; Integrity</span></div>';
        else if (S && S.ts && S.verdict) {
            var g = (S.governing || [])[0];
            row = '<div class="rrow"><span class="rl">Well Integrity (load cases)</span><span class="rv">' + _esc(S.says ? S.says.replace(' on this page', '') : S.verdict === 'needsRating' && S.needText ? '⚠ ' + S.needText : (VERD_TXT[S.verdict] || S.verdict)) +
                (g ? ' — ' + _esc(_govText(g)) : '') + '</span></div>';
        }
        return row + '<button type="button" class="wts-b" data-act="gointegrity" id="wpv_int_go">Open Casing &amp; Integrity</button>';
    }
    function resHtmlInner() {
        var U = _ui(), R = _rec();
        var anns = (R.annuli || []).map(function (a) { var s = _annSpec(a); if (R.fgSource === 'dfit') s.FG_source = 'dfit'; return s; });
        if (Array.isArray(R.ratings) && R.ratings.length) anns = fromRatings(_model(), anns);   // 5.2: the I1 ratings, only when that sub-key exists
        var C = compute(null, { annuli: anns.filter(function (a) { return a.G_ann_psi_ft != null; }) }), S = (R.scp && R.scp.length) ? sustained(R.scp) : null;
        var h = '<div class="rbox"><div class="rbox-title">Annulus limits at surface — ' + _esc(LABEL) + '</div>';
        if (!C.ok && !(C.annuli || []).length) h += '<div class="rrow"><span class="rl">Status</span><span class="rv">enter an annulus fluid gradient and at least one limit</span></div>';
        (C.annuli || []).forEach(function (a) {
            h += '<table class="dtable"><thead><tr><th>Annulus ' + _esc(a.name) + ' limit</th><th>At surface (' + _esc(_lab(U, 'pressure', 'psi')) + ')</th><th>Basis (field units)</th></tr></thead><tbody>' +
                a.limits.map(function (l) { var g = l.kind === a.governing; return '<tr' + (g ? ' style="font-weight:700"' : '') + '><td>' + _esc(l.kind) + (g ? ' (governing)' : '') + '</td><td class="num">' + _esc(_pf(U, l.psi)) + '</td><td>' + _esc(l.basis) + '</td></tr>'; }).join('') + '</tbody></table>';
            if (a.governing) h += '<div class="rrow"><span class="rl">MAASP annulus ' + _esc(a.name) + '</span><span class="rv">' + _esc(_pf(U, a.maasp_psi)) + ' ' + _esc(_lab(U, 'pressure', 'psi')) + ' (' + _esc(a.governing) + ')</span></div>';
        });
        (C.warnings || []).forEach(function (w) { h += '<div class="wp-v warn" style="color:var(--yellow)">⚠ ' + _esc(w.msg) + '</div>'; });
        (C.errors || []).forEach(function (e) { h += '<div class="wp-v info">ℹ ' + _esc(e) + '</div>'; });
        if (S && S.ok) {
            h += '<table class="dtable"><thead><tr><th>Build-up after bleed at (h)</th><th>Rate (' + _esc(_lab(U, 'pressure', 'psi')) + '/h)</th><th>p at 24 h (' + _esc(_lab(U, 'pressureG', 'psig')) + ')</th><th>Recovered</th></tr></thead><tbody>' +
                S.buildUp.map(function (b) { return '<tr><td class="num">' + b.from_h + '</td><td class="num">' + (b.rate_psi_h == null ? '—' : _esc(_pf(U, b.rate_psi_h))) + '</td><td class="num">' + (b.p24_psig == null ? '—' : _esc(_pfG(U, b.p24_psig))) + '</td><td class="num">' + (b.recovered_frac == null ? '—' : Math.round(b.recovered_frac * 100) + ' %') + '</td></tr>'; }).join('') + '</tbody></table>';
            S.warnings.forEach(function (w) { h += '<div class="wp-v warn" style="color:var(--yellow)">⚠ ' + _esc(w.msg) + '</div>'; });
        }
        h += '<div class="wp-v warn" style="color:var(--yellow)">⚠ ' + _esc(PROVISIONAL) + ': ratings by Barlow or as entered (the API TR 5C3 tables are not read), design factors assumed — ' + _esc(LABEL) + '.</div></div>';
        return h;
    }
    // one edited control → one field of the stored record (the other fields keep their stored canonical values: a unit switch or a well
    // switch between drawing and editing can never re-read stale or other-unit text into the model)
    function _patch(el) {
        var R = _clone(_rec()) || { v: 1 }, U = _ui();
        if (!Array.isArray(R.annuli)) R.annuli = [];
        if (el.id === 'wpv_int_fgsrc') { R.fgSource = el.value === 'dfit' ? 'dfit' : 'entered'; return R; }
        if (el.id === 'wpv_int_scp') {
            R.scp = String(el.value || '').split(/\r?\n/).map(function (l) { var p = l.trim().split(/[\s;\t]+/), pv = p.length >= 2 ? _num(p[1]) : null; return p.length >= 2 ? { t_h: _num(p[0]), p_psig: pv == null ? null : _fromD(U, pv, 'pressureG'), event: /^bleed$/i.test(p[2] || '') ? 'bleed' : 'reading' } : null; })
                .filter(function (r) { return r && r.t_h != null && r.p_psig != null; });
            return R;
        }
        var nm = el.getAttribute ? el.getAttribute('data-int') : null, k = el.getAttribute ? el.getAttribute('data-f') : null, idx = ['A', 'B', 'C'].indexOf(nm);
        var f = FIELDS.filter(function (x) { return x[0] === k; })[0]; if (idx < 0 || !f) return null;
        for (var j = 0; j <= idx; j++) if (!R.annuli[j]) R.annuli[j] = { name: ['A', 'B', 'C'][j] };
        var a = R.annuli[idx], raw = String(el.value == null ? '' : el.value).trim();
        a.name = nm;
        if (TEXTF[k]) a[k] = raw ? raw.slice(0, 40) : null;
        else { var v = raw === '' ? null : parseFloat(raw.replace(',', '.')); if (_fin(v) && f[2]) v = _fromD(U, v, f[2]); a[k] = _fin(v) ? v : null; }
        return R;
    }
    function change(el) {
        if (!el || !el.id || el.id.indexOf('wpv_int_') !== 0) return false;
        var Mm = G.WTS_wp_model; if (!Mm || typeof Mm.write !== 'function') return true;
        var R = _patch(el); if (!R) return true;
        var r = Mm.write({ integrity: R });
        var box = _byId('wpv_int_res'); if (box) box.innerHTML = (r && !r.ok ? '<div class="wp-v fail" style="color:var(--red)">✗ ' + _esc((r.errors || []).join(' ') || r.code) + '</div>' : '') + resHtmlInner(); _mark();
        return true;
    }
    // the inputs are refilled from the stored record in the display units on every page render (a unit switch, a well switch, a project
    // open), except the control being edited; the results follow
    function render() {
        var R = _rec(), U = _ui(), ae = (typeof document !== 'undefined') ? document.activeElement : null;
        ['A', 'B', 'C'].forEach(function (nm, i) {
            var a = (R.annuli && R.annuli[i]) || {};
            FIELDS.forEach(function (f) {
                var e = _byId('wpv_int_' + nm + '_' + f[0]); if (!e || e === ae) return;
                var v = a[f[0]];
                e.value = TEXTF[f[0]] ? (v == null ? '' : String(v)) : (_fin(v) ? String(Math.round(_dv(U, v, f[2]) * 1e6) / 1e6) : '');
            });
        });
        var fs = _byId('wpv_int_fgsrc'); if (fs && fs !== ae) fs.value = R.fgSource === 'dfit' ? 'dfit' : 'entered';
        var ta = _byId('wpv_int_scp'); if (ta && ta !== ae) ta.value = _scpText(U, R.scp);
        var box = _byId('wpv_int_res'); if (box) box.innerHTML = resHtmlInner(); _mark();
        var lk = _byId('wpv_int_link'); if (lk) lk.innerHTML = _linkHtml();
    }
    function csv() {
        var C = compute(_model()); if (!C.annuli || !C.annuli.length) return null;
        var L = ['Annulus pressure limits (screening; ' + PROVISIONAL + ')', 'Annulus,Limit,At surface (psi),Governing'];
        C.annuli.forEach(function (a) { a.limits.forEach(function (l) { L.push(a.name + ',' + l.kind + ',' + l.psi + ',' + (l.kind === a.governing ? 'yes' : '')); }); });
        return L.join('\n');   // one block (the page puts a blank line before each returned item)
    }
    G.WTS_wellperf_ext = G.WTS_wellperf_ext || {};
    // 5.2/L1: the link button goes through the page's data-act route (WTS_wellperf_ext[*].act)
    function act(a) { if (a !== 'gointegrity') return false; if (typeof G.WTS_nav === 'function') G.WTS_nav('integrity'); return true; }
    G.WTS_wellperf_ext.integrity = { stepHtml: stepHtml, outHtml: outHtml, change: change, render: render, csv: csv, act: act };
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, I = G.WTS_wp_integrity;
    if (!I || typeof I.barlow !== 'function') return;
    var b = I.barlow(13.375, 0.48, 80000);
    if (!(Math.abs(b - 5024.3) < 0.1) && typeof console !== 'undefined') console.warn('[49-calc-wp-integrity self-test] Barlow ' + b);
})();
