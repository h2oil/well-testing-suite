// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 plug-in calculator — Cement & Completion Fluids (complfluids)
//
// PURPOSE (kept modest, roadmap #17)
//   A. Cement slurry: water requirement and yield of a neat slurry from its
//      density (absolute-volume mass balance), annular and shoe-track slurry
//      volume with open-hole excess, sacks, mix water and displacement.
//   B. Brine blending: density of a blend of two clear brines (volume
//      fractions) and the volumes of each for a target density, with
//      crystallisation-point and compatibility cautions. The salt list and
//      maximum densities are the Well Kill page's brine guide
//      (window.WTS_wellkill_brines, 48-calc-wellkill.js), not a copy.
//
// METHOD (references in brackets)
//   Absolute volume of cement = 1 / (SG·8.33) gal/lb (Class G / H SG 3.14
//   to 3.18 → 0.0382 gal/lb). Per sack of mass m (94 lb US):
//     ρ = (m + 8.33·w) / (m·v_c + w)  →  w = (m − ρ·m·v_c) / (ρ − 8.33)   gal/sk
//     yield Y = (m·v_c + w) / 7.4805 ft³/sk                               [API RP 10B-2 / Nelson & Guillot,
//                                                                            Well Cementing (2006) ch. 4]
//     Check: Class G neat at 15.8 ppg → 4.97 gal/sk (44 % water), 1.15 ft³/sk.
//   Capacities: annulus (Dh² − OD²)/1029.4 bbl/ft, pipe ID²/1029.4 bbl/ft.
//   Slurry = annulus·L·(1 + excess) + shoe track; sacks = slurry ft³ / Y;
//   mix water = sacks·w / 42 bbl; displacement = casing capacity × (shoe − shoe track).
//   Brine blend (ideal volume additivity, mass balance):
//     ρ_mix = (ρA·VA + ρB·VB) / (VA + VB);   VA = V·(ρt − ρB)/(ρA − ρB)    [API RP 13J, clear brine practice]
//
// PUBLIC API (window.*)
//   renderComplFluids(body), calcComplFluids()
//   WTS_complfluids_compute(input) → {ok, cement, blend} (each card validated separately)
//   WTS_cement_slurry(input), WTS_brine_blend(input)
//
//   C. Fluid rheology (release 5.3, lane 5.3/L1, docs/V5X-PLAN.md §5.3.6 K3a): rotational-viscometer dial readings θ600 … θ3 fitted to
//      Newtonian, Bingham plastic, power law (pipe and annulus) and Herschel-Bulkley by WTS_hydraulics.fitReadings (49-calc-hydraulics.js,
//      resolved at call time), with the residual sum of squares per model (information only) and a rheogram; "Save as fluid" keeps up to 8
//      fluids in the project-wide list wts_rheo_fluids (JOB_KEYS) that the Bottoms Up circulation card (and the Well Kill page) offer.
//      The card sits after the brine card, starts closed and is .rp-skip until opened (cmf_rh_on): the cement / brine results, their state and
//      the default report are unchanged. Every fit is provisional — not verified against a published example (D17).
//
// STATE  WTS_state.complfluids = {slurryBbl, sacks, yieldFt3, waterGalSk, mixWaterBbl, dispBbl,
//                                 blendPpg, vA, vB, ts, cement, blend};  WTS_state.hydraulics.fit = the last rheology fit (5.3)
// Registers window.WTS_calcRegistry.complfluids (group "Test System Safety", next to Well Kill).
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var WATER_PPG = 8.33, GAL_FT3 = 7.4805, GAL_BBL = 42, K_CAP = 1029.4;
    var FT3_BBL = 5.6146;
    // Fallback when the Well Kill page is not loaded (same values, guidance only).
    var FALLBACK = [
        { name: 'Fresh water', ppg: 8.33 }, { name: 'Seawater', ppg: 8.55 },
        { name: 'Potassium chloride, KCl', ppg: 9.7 }, { name: 'Sodium chloride, NaCl', ppg: 10.0 },
        { name: 'Calcium chloride, CaCl2', ppg: 11.6 }, { name: 'Calcium bromide, CaBr2', ppg: 14.2 }
    ];
    function _brines() {
        var b = G.WTS_wellkill_brines;
        return (b && b.length) ? b : FALLBACK;
    }
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _isCa(n) { return /calcium|CaCl2|CaBr2/i.test(n); }
    function _isSulphateOrFormate(n) { return /seawater|formate/i.test(n); }

    // ── A. Cement slurry ─────────────────────────────────────────────
    // input = {dh in (hole), od in (casing OD), cid in (casing ID), shoe ft MD, toc ft MD,
    //          track ft (shoe track), excess %, rho ppg, sgc (cement SG), sack lb}
    function cement(input) {
        var i = input || {}, errors = [], bad = [];
        function need(ok, key, msg) { if (!ok) { errors.push(msg); bad.push(key); } return ok; }
        var dh = Number(i.dh), od = Number(i.od), cid = Number(i.cid), shoe = Number(i.shoe), toc = Number(i.toc);
        var track = Number(i.track), ex = Number(i.excess), rho = Number(i.rho), sgc = Number(i.sgc), sack = Number(i.sack);
        var odOk = need(_fin(od) && od > 0 && od <= 30, 'od', 'Casing OD must be above 0 and no more than 30 in.');
        need(_fin(dh) && dh > 0 && dh <= 48 && (!odOk || dh > od), 'dh', 'Hole diameter must be larger than the casing OD and no more than 48 in.');
        need(_fin(cid) && cid > 0 && (!odOk || cid < od), 'cid', 'Casing ID must be above 0 and below the casing OD.');
        var shoeOk = need(_fin(shoe) && shoe > 0 && shoe <= 40000, 'shoe', 'Casing shoe depth must be above 0 and no more than 40,000 ft.');
        need(_fin(toc) && toc >= 0 && (!shoeOk || toc < shoe), 'toc', 'Top of cement must be 0 or deeper and above the casing shoe.');
        need(_fin(track) && track >= 0 && (!shoeOk || track < shoe), 'track', 'Shoe track length must be 0 or more and shorter than the shoe depth.');
        need(_fin(ex) && ex >= 0 && ex <= 300, 'excess', 'Open-hole excess must be between 0 and 300 %.');
        var sgOk = need(_fin(sgc) && sgc >= 2 && sgc <= 4, 'sgc', 'Cement specific gravity must be between 2 and 4.');
        need(_fin(sack) && sack > 0 && sack <= 200, 'sack', 'Sack weight must be above 0 and no more than 200 lb.');
        var rhoMax = sgOk ? sgc * WATER_PPG : 30;
        need(_fin(rho) && rho > WATER_PPG + 0.5 && rho < rhoMax - 0.5, 'rho', 'Slurry density must be above 8.83 ppg (water + 0.5 ppg) and below the dry cement density minus 0.5 ppg.');
        if (errors.length) return { ok: false, errors: errors, bad: bad };

        var vc = 1 / (sgc * WATER_PPG);                 // gal/lb absolute volume
        var absGal = sack * vc;                         // gal per sack
        var w = (sack - rho * absGal) / (rho - WATER_PPG);
        var yieldFt3 = (absGal + w) / GAL_FT3;
        var wcr = w * WATER_PPG / sack;                 // water / cement mass ratio
        var annCap = (dh * dh - od * od) / K_CAP, pipeCap = cid * cid / K_CAP;
        var annLen = shoe - toc;
        var annBbl = annCap * annLen, annEx = annBbl * (1 + ex / 100), trackBbl = pipeCap * track;
        var slurry = annEx + trackBbl, slurryFt3 = slurry * FT3_BBL;
        var sacks = slurryFt3 / yieldFt3;
        var mixWater = sacks * w / GAL_BBL;
        var disp = pipeCap * (shoe - track);
        return {
            ok: true, waterGalSk: w, yieldFt3: yieldFt3, wcr: wcr, absGalSk: absGal,
            annCap: annCap, pipeCap: pipeCap, annLen: annLen, annBbl: annBbl, annExBbl: annEx, excessBbl: annEx - annBbl,
            trackBbl: trackBbl, slurryBbl: slurry, slurryFt3: slurryFt3, sacks: sacks, sacksRounded: Math.ceil(sacks - 1e-9),
            mixWaterBbl: mixWater, dispBbl: disp,
            lowWater: wcr < 0.35, highWater: wcr > 0.60
        };
    }

    // ── B. Brine blend ────────────────────────────────────────────────
    // input = {a, b: brine indices into the guide (or -1 = other), ra, rb ppg, va, vb bbl,
    //          target ppg (blank → none), vt bbl (final volume for the target)}
    function blend(input) {
        var i = input || {}, errors = [], bad = [];
        function need(ok, key, msg) { if (!ok) { errors.push(msg); bad.push(key); } return ok; }
        var list = _brines();
        var ia = parseInt(i.a, 10), ib = parseInt(i.b, 10);
        var A = (ia >= 0 && ia < list.length) ? list[ia] : null, B = (ib >= 0 && ib < list.length) ? list[ib] : null;
        var ra = Number(i.ra), rb = Number(i.rb), va = Number(i.va), vb = Number(i.vb);
        var tgt = (i.target == null || i.target === '' || (typeof i.target === 'number' && isNaN(i.target))) ? null : Number(i.target);
        var vt = Number(i.vt);
        var raOk = need(_fin(ra) && ra >= 6 && ra <= 25, 'ra', 'Brine A density must be between 6 and 25 ppg.');
        var rbOk = need(_fin(rb) && rb >= 6 && rb <= 25, 'rb', 'Brine B density must be between 6 and 25 ppg.');
        need(_fin(va) && va >= 0 && va <= 1e5, 'va', 'Brine A volume must be between 0 and 100,000 bbl.');
        need(_fin(vb) && vb >= 0 && vb <= 1e5 && (!_fin(va) || va + vb > 0), 'vb', 'Brine B volume must be 0 or more, with a total above 0.');
        if (tgt != null) {
            var lo = Math.min(ra, rb), hi = Math.max(ra, rb);
            need(_fin(tgt) && raOk && rbOk && Math.abs(ra - rb) > 1e-6 && tgt >= lo - 1e-9 && tgt <= hi + 1e-9, 'target',
                'Target density must lie between the two brine densities, and the brines must differ.');
            need(_fin(vt) && vt > 0 && vt <= 1e5, 'vt', 'Final blend volume must be above 0 and no more than 100,000 bbl.');
        }
        if (errors.length) return { ok: false, errors: errors, bad: bad };
        var v = va + vb, mix = (ra * va + rb * vb) / v;
        var out = {
            ok: true, a: A ? A.name : 'Other brine', b: B ? B.name : 'Other brine', aMax: A ? A.ppg : null, bMax: B ? B.ppg : null,
            ra: ra, rb: rb, va: va, vb: vb, vol: v, fa: va / v, fb: vb / v, mix: mix, sg: mix / WATER_PPG, kgm3: mix * 119.826,
            target: null, cautions: []
        };
        if (tgt != null) {
            var fa = Math.abs(ra - rb) > 1e-9 ? (tgt - rb) / (ra - rb) : 1;
            out.target = { ppg: tgt, vt: vt, fa: fa, va: vt * fa, vb: vt * (1 - fa) };
        }
        // Cautions (guidance). Fresh water is no salt, and it is typed as 8.34 ppg or 1 kg/L too
        var FRESH = 'Fresh water';
        [['A', A, ra], ['B', B, rb]].forEach(function (x) {
            if (!x[1]) return;
            if (x[2] < 8.3) out.cautions.push({ lvl: 'bad', t: 'Brine ' + x[0] + ' is lighter than fresh water (8.33 ppg): check the density.' });      // 8.3 is typed for fresh water
            else if (x[2] > x[1].ppg + (x[1].name === FRESH ? 0.02 : 1e-9)) out.cautions.push({ lvl: 'bad', t: 'Brine ' + x[0] + ' is above the usual maximum density of ' + x[1].name + ' (' + x[1].ppg.toFixed(2) + ' ppg). It cannot be made or will crystallise.' });
            else if (x[2] >= 0.97 * x[1].ppg && x[1].ppg > 8.6) out.cautions.push({ lvl: 'warn', t: 'Brine ' + x[0] + ' is within 3 % of the maximum density of ' + x[1].name + ': the crystallisation temperature rises steeply here.' });
        });
        if (A && B && A.name !== B.name && A.name !== FRESH && B.name !== FRESH) out.cautions.push({ lvl: 'warn', t: 'Two different salts: the blend crystallisation temperature is not the average of the two. Confirm TCT with the supplier.' });
        if (A && B && ((_isCa(A.name) && _isSulphateOrFormate(B.name)) || (_isCa(B.name) && _isSulphateOrFormate(A.name))))
            out.cautions.push({ lvl: 'warn', t: 'Calcium brine with seawater or formate: calcium sulphate, carbonate or formate may precipitate. Test compatibility.' });
        return out;
    }

    function compute(input) {
        var i = input || {};
        return { ok: true, cement: cement(i.cement), blend: blend(i.blend) };
    }
    G.WTS_cement_slurry = cement;
    G.WTS_brine_blend = blend;
    G.WTS_complfluids_compute = compute;

    // ── Page ─────────────────────────────────────────────────────────
    var TITLE = 'Cement & Completion Fluids';
    var SUB = 'Neat cement slurry water requirement, yield, sacks and volumes; two-brine blending density with crystallisation cautions';
    var UNITS = {
        cmf_dh: 'lengthSmall', cmf_od: 'lengthSmall', cmf_cid: 'lengthSmall', cmf_shoe: 'length', cmf_toc: 'length',
        cmf_track: 'length', cmf_ex: 'percent', cmf_rho: 'densityLiquid', cmf_sgc: 'sg', cmf_sack: 'mass',
        cmf_ra: 'densityLiquid', cmf_rb: 'densityLiquid', cmf_va: 'volume', cmf_vb: 'volume', cmf_tgt: 'densityLiquid', cmf_vt: 'volume'
    };
    var CIDS = { dh: 'cmf_dh', od: 'cmf_od', cid: 'cmf_cid', shoe: 'cmf_shoe', toc: 'cmf_toc', track: 'cmf_track', excess: 'cmf_ex', rho: 'cmf_rho', sgc: 'cmf_sgc', sack: 'cmf_sack' };
    var BIDS = { ra: 'cmf_ra', rb: 'cmf_rb', va: 'cmf_va', vb: 'cmf_vb', target: 'cmf_tgt', vt: 'cmf_vt' };

    function _byId(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
    function _num(id) { var e = _byId(id); if (!e) return NaN; var s = String(e.value).trim(); return s === '' ? NaN : parseFloat(s); }
    function _str(id) { var e = _byId(id); return e ? String(e.value) : ''; }
    function _fmt(v, d) {
        if (v == null || !isFinite(v)) return '—';
        return (G.WTS_fmtNum ? G.WTS_fmtNum(v, 0, (d == null ? 2 : d)) : Number(v).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: (d == null ? 2 : d) }));
    }
    function _fx(v, d) {
        if (v == null || !isFinite(v)) return '—';
        return (G.WTS_fmtNum ? G.WTS_fmtNum(v, d, d) : Number(v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }));
    }
    function _metric() { var U = G.WTS_units; return !!(U && U.getSystem && U.getSystem() === 'metric'); }
    function _u(v, cat, d, impLabel, dMet) {
        var U = G.WTS_units;
        if (_metric() && U.format) { var f = U.format(v, cat); return _fmt(f.value, dMet == null ? d : dMet) + ' ' + f.label; }
        return _fmt(v, d) + ' ' + impLabel;
    }
    function _tag(map) { var U = G.WTS_units; if (!U || !U.tagInput) return; for (var id in map) U.tagInput(id, map[id]); }
    function _canon(fn) { var U = G.WTS_units; return (U && U.runCanonical) ? U.runCanonical(fn) : fn(); }
    function _fg(id, label, val, extra) {
        return '<div class="fg-item"><label for="' + id + '">' + label + '</label>' +
            '<input type="number" id="' + id + '" value="' + val + '" step="any"' + (extra || '') + '></div>';
    }
    function _sel(id, label, opts, val) {
        var h = '<div class="fg-item"><label for="' + id + '">' + label + '</label><select id="' + id + '">';
        opts.forEach(function (o) { h += '<option value="' + o.v + '"' + (o.v === val ? ' selected' : '') + '>' + o.t + '</option>'; });
        return h + '</select></div>';
    }
    function _row(l, v) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    function _ok(t) { return '<div style="color:var(--green)">✓ ' + t + '</div>'; }
    function _warn(t) { return '<div style="color:var(--yellow)">⚠ ' + t + '</div>'; }
    function _bad(t) { return '<div style="color:var(--red)">✗ ' + t + '</div>'; }
    function _note(t) { return '<div style="margin-top:10px;font-size:12px;color:var(--text2)"><b>Notes</b> ' + t + '</div>'; }
    // the same as a closed line: the frame folds the notes of what is printed, and the rheology is not until it is ticked
    function _fold(t) { return '<section class="wts-fold"><button type="button" class="wts-fold-b"><span class="wts-fold-t">Method and limits</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' + _note(t) + '</div></section>'; }
    function _tbl(head, rows) {
        return '<div style="overflow-x:auto"><table class="dtable"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') +
            '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
            '</tbody></table></div>';
    }
    function _den(v) { return _u(v, 'densityLiquid', 2, 'ppg', 3); }
    // v3.1: Metric mode leads with kg/m³ (ppg follows), like the rest of the page.
    function _ppg3(v) {
        return _metric() ? _fmt(v * 119.826, 0) + ' kg/m³ · SG ' + _fx(v / WATER_PPG, 3) + ' · ' + _fx(v, 2) + ' ppg'
                         : _fx(v, 2) + ' ppg · SG ' + _fx(v / WATER_PPG, 3) + ' · ' + _fmt(v * 119.826, 0) + ' kg/m³';
    }
    function _perSack(v, imp, f, met, dImp, dMet) {   // per-sack quantity: metric first in Metric mode
        return _metric() ? _fx(v * f, dMet) + ' ' + met + ' (' + _fx(v, dImp) + ' ' + imp + ')' : _fx(v, dImp) + ' ' + imp + ' (' + _fx(v * f, dMet) + ' ' + met + ')';
    }
    function _ppgText(t) { return _metric() ? String(t).replace(/(\d+(?:\.\d+)?) ppg/g, function (m, x) { return _fmt(parseFloat(x) * 119.826, 0) + ' kg/m³'; }) : String(t).replace(/(\d+\.\d\d) ppg/g, function (m, x) { return _fx(parseFloat(x), 2) + ' ppg'; }); }
    var V = function (v) { return _u(v, 'volume', 1, 'bbl', 2); };
    var MSG = {
        od: function () { return 'Casing OD must be above 0 and no more than ' + _u(30, 'lengthSmall', 0, 'in') + '.'; },
        dh: function () { return 'Hole diameter must be larger than the casing OD and no more than ' + _u(48, 'lengthSmall', 0, 'in') + '.'; },
        shoe: function () { return 'Casing shoe depth must be above 0 and no more than ' + _u(40000, 'length', 0, 'ft') + '.'; },
        rho: function () { return 'Slurry density must be above ' + _den(8.83) + ' (water + ' + _den(0.5) + ') and below the dry cement density minus ' + _den(0.5) + '.'; },
        sack: function () { return 'Sack weight must be above 0 and no more than ' + _u(200, 'mass', 0, 'lb') + '.'; },
        ra: function () { return 'Brine A density must be between ' + _den(6) + ' and ' + _den(25) + '.'; },
        rb: function () { return 'Brine B density must be between ' + _den(6) + ' and ' + _den(25) + '.'; },
        va: function () { return 'Brine A volume must be between 0 and ' + _u(1e5, 'volume', 0, 'bbl') + '.'; },
        vt: function () { return 'Final blend volume must be above 0 and no more than ' + _u(1e5, 'volume', 0, 'bbl') + '.'; }
    };
    function _errors(resId, ids, r) {
        var res = _byId(resId), items = '', seen = {};
        r.bad.forEach(function (k, j) {
            var el = _byId(ids[k]); if (el && el.classList) el.classList.add('input-err');
            if (seen[k]) return; seen[k] = 1;
            items += '<li>' + (MSG[k] ? MSG[k]() : r.errors[j]) + '</li>';
        });
        if (res) { res.innerHTML = '<div class="val-error"><strong>Please fix the following:</strong><ul>' + items + '</ul></div>'; res.setAttribute('data-done', '1'); }
    }

    function _paintCement(r) {
        var res = _byId('cmf_cres');
        if (!res) return;
        if (!r.ok) { _errors('cmf_cres', CIDS, r); return; }
        var v = '';
        if (r.lowWater) v += _warn('Water-to-cement ratio ' + _fx(r.wcr, 2) + ' is below about 0.35: a dispersant is needed to mix and pump this slurry.');
        else if (r.highWater) v += _warn('Water-to-cement ratio ' + _fx(r.wcr, 2) + ' is above about 0.60: expect free water and low strength without an extender.');
        else v += _ok('Water-to-cement ratio ' + _fx(r.wcr, 2) + ' is in the normal neat-slurry range.');
        res.innerHTML =
            '<div class="rbox"><div class="rbox-title">Slurry Design</div>' +
            _row('Water requirement', _perSack(r.waterGalSk, 'gal/sack', 3.78541, 'L/sack', 2, 1)) +
            _row('Water-to-cement ratio', _fx(r.wcr * 100, 1) + ' % by mass') +
            _row('Slurry yield', _perSack(r.yieldFt3, 'ft³/sack', 28.3168, 'L/sack', 3, 1)) +
            v + '</div>' +
            '<div class="rbox"><div class="rbox-title">Slurry Volume &amp; Sacks</div>' +
            _tbl(['Section', 'Length', 'Capacity', 'Volume'], [
                ['Annulus, casing x hole', _u(r.annLen, 'length', 0, 'ft', 1), _u(r.annCap, 'capacity', 5, 'bbl/ft', 5), V(r.annBbl)],
                ['Open-hole excess', '', '', V(r.excessBbl)],
                ['Shoe track', '', _u(r.pipeCap, 'capacity', 5, 'bbl/ft', 5), V(r.trackBbl)]
            ]) +
            _row('Total slurry', V(r.slurryBbl) + (_metric() ? '' : ' (' + _fmt(r.slurryFt3, 0) + ' ft³)')) +
            _row('Cement', _fmt(r.sacksRounded, 0) + ' sacks') +
            _row('Mix water', V(r.mixWaterBbl)) +
            _row('Displacement to the float collar', V(r.dispBbl)) +
            _note('Neat cement only: additives change the absolute volume and water demand, so use the laboratory yield for a ' +
                'designed slurry. Yield and water from the absolute-volume mass balance (API RP 10B-2). Excess applies to the ' +
                'open-hole annulus; use a caliper log where available.') +
            '</div>';
        res.setAttribute('data-done', '1');
    }

    function _paintBlend(r) {
        var res = _byId('cmf_bres');
        if (!res) return;
        if (!r.ok) { _errors('cmf_bres', BIDS, r); return; }
        var h = '<div class="rbox"><div class="rbox-title">Brine Blend</div>' +
            _tbl(['Brine', 'Density', 'Volume', 'Fraction', 'Guide max'], [
                ['A: ' + r.a, _den(r.ra), V(r.va), _fx(r.fa * 100, 1) + ' %', r.aMax == null ? '—' : _den(r.aMax)],
                ['B: ' + r.b, _den(r.rb), V(r.vb), _fx(r.fb * 100, 1) + ' %', r.bMax == null ? '—' : _den(r.bMax)]
            ]) +
            _row('Blend volume', V(r.vol)) +
            _row('Blend density', _ppg3(r.mix));
        if (r.target) {
            h += _row('Target density', _ppg3(r.target.ppg)) +
                _row('Brine A for target', V(r.target.va) + ' (' + _fx(r.target.fa * 100, 1) + ' %)') +
                _row('Brine B for target', V(r.target.vb));
        }
        var v = r.cautions.map(function (c) { return c.lvl === 'bad' ? _bad(_ppgText(c.t)) : _warn(_ppgText(c.t)); }).join('');
        // a brine that is not in the list has no limit to compare with: that is no passed check
        var un = [r.aMax == null ? 'A' : '', r.bMax == null ? 'B' : ''].filter(Boolean);
        if (un.length) v += _warn(un.length > 1 ? 'Brines A and B are not in the list: their density limits, crystallisation and compatibility are not checked.' : 'Brine ' + un[0] + ' is not in the list: its density limit, crystallisation and compatibility are not checked.');
        else if (!r.cautions.length) v = _ok('No crystallisation or compatibility flags for this pair.');
        h += v + _note('Densities at surface temperature (about ' + (_metric() ? '21 °C' : '70 °F') + '). Volumes are taken as additive; real blends can shrink by up to about 1 %. ' +
            'Brine density falls as temperature rises. The crystallisation temperature (TCT) rises steeply near the maximum density ' +
            'and with pressure; order the blend to a TCT below the lowest temperature it will see, including seabed and surface lines. ' +
            'Guide densities from the Well Kill page brine guide.') + '</div>';
        res.innerHTML = h;
        res.setAttribute('data-done', '1');
    }

    function _readCement() {
        return { dh: _num('cmf_dh'), od: _num('cmf_od'), cid: _num('cmf_cid'), shoe: _num('cmf_shoe'), toc: _num('cmf_toc'),
            track: _num('cmf_track'), excess: _num('cmf_ex'), rho: _num('cmf_rho'), sgc: _num('cmf_sgc'), sack: _num('cmf_sack') };
    }
    function _readBlend() {
        return { a: _str('cmf_a'), b: _str('cmf_b'), ra: _num('cmf_ra'), rb: _num('cmf_rb'), va: _num('cmf_va'), vb: _num('cmf_vb'),
            target: _num('cmf_tgt'), vt: _num('cmf_vt') };
    }
    function _calcImpl() {
        var root = _byId('cmf_root');
        if (!root) return null;
        var ins = root.querySelectorAll ? root.querySelectorAll('input,select') : [];
        for (var n = 0; n < ins.length; n++) if (ins[n].classList) ins[n].classList.remove('input-err');
        var c = cement(_readCement()), b = blend(_readBlend());
        _paintCement(c);
        _paintBlend(b);
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.complfluids = {
            slurryBbl: c.ok ? c.slurryBbl : null, sacks: c.ok ? c.sacks : null, yieldFt3: c.ok ? c.yieldFt3 : null,
            waterGalSk: c.ok ? c.waterGalSk : null, mixWaterBbl: c.ok ? c.mixWaterBbl : null, dispBbl: c.ok ? c.dispBbl : null,
            blendPpg: b.ok ? b.mix : null, vA: b.ok && b.target ? b.target.va : null, vB: b.ok && b.target ? b.target.vb : null,
            ts: Date.now(), cement: c, blend: b
        };
        return { cement: c, blend: b };
    }
    function _framed(r) { var F = G.WTS_pageKit ? G.WTS_pageKit.get('complfluids') : null; if (F && F.panes) F.after(); return r; }      // errors on their tab, marks, the line of the phone
    G.calcComplFluids = function () { return _framed(_canon(_calcImpl)); };

    // ── C. Fluid rheology card (5.3, lane 5.3/L1) ─────────────────────────────────────────────────────────────────
    var RH_LABEL = 'provisional — not verified against a published example';
    var RH_KEY = 'wts_rheo_fluids', RH_MAX = 8, RH_NAME = 24;
    var RH_R = [['r600', 600], ['r300', 300], ['r200', 200], ['r100', 100], ['r6', 6], ['r3', 3]];
    var RH_DEF = { r600: '56', r300: '34', r200: '26', r100: '17', r6: '4', r3: '3' };
    var RH_UNITS = { cmf_rh_ppg: 'densityLiquid', cmf_rh_t: 'temperature' };   // dial readings are dimensionless (untagged)
    var RH_MODELS = [{ v: 'bingham', t: 'Bingham plastic' }, { v: 'powerLaw', t: 'Power law' }, { v: 'hb', t: 'Herschel-Bulkley' }, { v: 'newtonian', t: 'Newtonian' }];
    var RH_MNAME = { newtonian: 'Newtonian', bingham: 'Bingham plastic', powerLaw: 'Power law', hb: 'Herschel-Bulkley' };
    var _rhSeq = 0;
    function _esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
    function _ls() { try { return (typeof G.localStorage !== 'undefined' && G.localStorage) ? G.localStorage : null; } catch (e) { return null; } }
    function _lsSet(k, v) {
        if (typeof G.WTS_lsSet === 'function') { try { return G.WTS_lsSet(k, v) !== false; } catch (e) { return false; } }
        var ls = _ls(); try { if (!ls) return false; ls.setItem(k, v); return true; } catch (e) { return false; }   /* ls-raw: no host (smoke stub) */
    }
    function _rhStored() {
        var ls = _ls(), a = null;
        try { a = JSON.parse((ls && ls.getItem(RH_KEY)) || '[]'); } catch (e) { a = null; }
        return Array.isArray(a) ? a.filter(function (f) { return f && typeof f.id === 'string' && f.readings && typeof f.readings === 'object'; }).slice(0, RH_MAX) : [];
    }
    function _rhCleanName(n) { return String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, RH_NAME); }
    function _rhCard() {
        var f = '';
        RH_R.forEach(function (r) { f += _fg('cmf_rh_' + r[0], 'Dial reading θ' + r[1] + ' (' + r[1] + ' rpm)', RH_DEF[r[0]], ' min="0"'); });
        // 6.6: the card is the left side of the tab "Fluid rheology"; its tick says whether fit and readings stand in the report
        return '<div class="card rp-skip" id="cmf_rh_card">' +
            '<div class="card-title"><span>Fluid Rheology</span> <span>Open</span></div>' +      // "Open" was the word at the tick; reports have carried it in this heading since 5.3, so it stays (nobody sees it here)
            '<label class="cmf-on rp-skip" for="cmf_rh_on"><input type="checkbox" id="cmf_rh_on"> <span>Include in the report</span> <i>provisional</i></label>' +
            '<div id="cmf_rh_closed" class="rp-skip">Dial readings of the rotational viscometer give the constants of four flow models. A saved fluid can be picked on Bottoms Up (Circulate, Trip) and Well Kill.</div>' +
            '<div id="cmf_rh_body">' +
            '<div class="fg">' + f +
            _fg('cmf_rh_ppg', 'Fluid density (ppg)', '10', ' min="0"') +
            _fg('cmf_rh_t', 'Test temperature, information (°F)', '120') +
            '</div>' +
            '<div class="btn-row"><button type="button" class="btn btn-primary" id="cmf_rh_calc">Fit</button></div>' +
            '<div id="cmf_rh_res"></div>' +
            '<div class="rp-skip"><div class="fg-head">Project fluid list, up to ' + RH_MAX + ', the same for all wells</div><div class="fg">' +
            '<div class="fg-item cmf-name"><label for="cmf_rh_name">Fluid name</label><input type="text" id="cmf_rh_name" maxlength="' + RH_NAME + '" value=""></div>' +
            _sel('cmf_rh_model', 'Model the fluid uses', RH_MODELS, 'powerLaw') +
            '<div class="fg-item"><label for="cmf_rh_list">Saved fluids</label><select id="cmf_rh_list" data-no-persist></select></div>' +
            '</div><div class="btn-row"><button type="button" class="btn btn-secondary" id="cmf_rh_save">Save as fluid</button>' +
            '<button type="button" class="btn btn-secondary" id="cmf_rh_load">Load readings</button>' +
            '<button type="button" class="btn btn-secondary" id="cmf_rh_del">Delete</button></div>' +
            '<div id="cmf_rh_msg"></div><div id="cmf_rh_tbl"></div></div>' +
            '</div></div>';
    }
    function _rhIsOpen() { var c = _byId('cmf_rh_on'); return !!(c && c.checked); }
    function _rhOpen() {
        var on = _rhIsOpen();
        ['cmf_rh_card', 'cmf_rh_res'].forEach(function (id) { var e = _byId(id); if (e && e.classList) { if (on) e.classList.remove('rp-skip'); else e.classList.add('rp-skip'); } });
    }
    function _rhReadings() { var o = {}; RH_R.forEach(function (r) { var v = _num('cmf_rh_' + r[0]); o[r[0]] = isFinite(v) ? v : null; }); return o; }
    function _rhDone() { var r = _byId('cmf_rh_res'); return !!(r && r.getAttribute && r.getAttribute('data-done') === '1'); }
    function _rhChange(id) {
        if (id === 'cmf_rh_on') { _rhOpen(); if (_rhIsOpen() && !_rhDone()) G.calcRheology(); return; }      // also when the saved page comes back: the report holds the fit then
        if (id === 'cmf_rh_name' || id === 'cmf_rh_list' || id === 'cmf_rh_model') return;
        if (_rhDone()) G.calcRheology();
    }
    function _rhMsg(h) { var m = _byId('cmf_rh_msg'); if (m) m.innerHTML = h; }
    function _rhList() {
        var list = _rhStored(), sel = _byId('cmf_rh_list'), tb = _byId('cmf_rh_tbl');
        if (sel) {
            var cur = sel.value;
            sel.innerHTML = list.length ? list.map(function (f) { return '<option value="' + _esc(f.id) + '">' + _esc(f.name) + '</option>'; }).join('') : '<option value="">(none saved)</option>';
            if (list.some(function (f) { return f.id === cur; })) sel.value = cur;
        }
        if (tb) tb.innerHTML = list.length ? _tbl(['Fluid', 'Model', 'θ600 / θ300 / θ200 / θ100 / θ6 / θ3', 'Density'], list.map(function (f) {
            return [_esc(f.name), _esc(RH_MNAME[f.model] || f.model), RH_R.map(function (r) { var v = f.readings[r[0]]; return v == null ? '—' : _esc(v); }).join(' / '),
                typeof f.ppg === 'number' ? _den(f.ppg) : '—'];
        })) : '';
        return list;
    }
    function _rhClick(id) {
        if (id === 'cmf_rh_calc') { G.calcRheology(); return; }
        if (id === 'cmf_rh_save') { _canon(_rhSave); return; }
        var sel = _byId('cmf_rh_list'), list = _rhStored(), f = sel ? list.filter(function (x) { return x.id === sel.value; })[0] : null;
        if (id === 'cmf_rh_del') {
            if (!f) { _rhMsg(_warn('Select a saved fluid first.')); return; }
            _lsSet(RH_KEY, JSON.stringify(list.filter(function (x) { return x.id !== f.id; })));
            _rhList(); _rhMsg(_ok('Deleted "' + _esc(f.name) + '".'));
        } else if (id === 'cmf_rh_load') {
            if (!f) { _rhMsg(_warn('Select a saved fluid first.')); return; }
            _canon(function () {
                RH_R.forEach(function (r) { var e = _byId('cmf_rh_' + r[0]); if (e) e.value = f.readings[r[0]] == null ? '' : String(f.readings[r[0]]); });
                var p = _byId('cmf_rh_ppg'); if (p && typeof f.ppg === 'number') p.value = String(f.ppg);
                var tt = _byId('cmf_rh_t'); if (tt && typeof f.t_F === 'number') tt.value = String(f.t_F);
                var m = _byId('cmf_rh_model'); if (m && RH_MNAME[f.model]) m.value = f.model;
                var n = _byId('cmf_rh_name'); if (n) n.value = f.name;
            });
            G.calcRheology(); _rhMsg(_ok('Loaded "' + _esc(f.name) + '".'));
        }
    }
    function _rhSave() {
        var name = _rhCleanName(_str('cmf_rh_name')), model = _str('cmf_rh_model'), H = G.WTS_hydraulics;
        if (!name) { _rhMsg(_warn('Type a fluid name first.')); return { ok: false, code: 'NO_NAME' }; }
        if (!RH_MNAME[model]) model = 'powerLaw';
        var rd = _rhReadings();
        if (H && typeof H.fitReadings === 'function' && !H.NOT_BUILT) {
            var fit = H.fitReadings(rd);
            if (!fit.ok) { _rhMsg(_warn('Not saved: ' + _esc(fit.errors.join(' ')))); return { ok: false, code: 'BAD_READINGS' }; }
            var R = H.rheo({ model: model, readings: rd });
            if (!R.ok) { _rhMsg(_warn('Not saved: ' + _esc(R.errors.join(' ')))); return { ok: false, code: 'BAD_MODEL' }; }
        }
        var list = _rhStored(), same = list.filter(function (x) { return String(x.name).toLowerCase() === name.toLowerCase(); })[0];
        if (!same && list.length >= RH_MAX) { _rhMsg(_warn('The list holds ' + RH_MAX + ' fluids: delete one first.')); return { ok: false, code: 'FULL' }; }
        var ppg = _num('cmf_rh_ppg'), tF = _num('cmf_rh_t');
        var e = { id: same ? same.id : 'f' + Date.now().toString(36) + (++_rhSeq).toString(36), name: name, model: model, readings: rd,
            ppg: isFinite(ppg) ? ppg : null, t_F: isFinite(tF) ? tF : null, at: Date.now() };
        var out = same ? list.map(function (x) { return x.id === same.id ? e : x; }) : list.concat([e]);
        if (!_lsSet(RH_KEY, JSON.stringify(out))) { _rhMsg(_bad('The fluid could not be saved (storage full or blocked).')); return { ok: false, code: 'STORAGE' }; }
        _rhList();
        var sel = _byId('cmf_rh_list'); if (sel) sel.value = e.id;
        _rhMsg(_ok((same ? 'Updated' : 'Saved') + ' "' + _esc(name) + '" (' + RH_MNAME[model] + ').'));
        return { ok: true, id: e.id };
    }
    function _rhShear(v) { return _u(v, 'shearStress', 3, 'lbf/100 ft²', 3); }   // a physical shear stress (22-units shearStress)
    function _rhYp(v) {      // a dial-unit yield point: ×1.0678 into lbf/100 ft², then shearStress (0.51126 Pa per dial unit), never the plain factor on the dial value
        return _metric() ? _rhShear(v * 1.0678) : _fmt(v, 2) + ' dial units';   // 5.3 review: a unit the CSV / workbook Number|Unit split keeps
    }
    function _rhK(v) { return _u(v, 'consistency', 4, 'lbf·sⁿ/100 ft²', 4); }
    function _rhChart(fit) {
        var cv = _byId('cmf_rh_chart');
        var draw = (typeof drawLineChart === 'function') ? drawLineChart : (typeof G.drawLineChart === 'function' ? G.drawLineChart : null); // eslint-disable-line no-undef
        if (!cv || !draw || !cv.getContext) return;
        var U = G.WTS_units, f = (_metric() && U && U.convertCategory) ? U.convertCategory(1, 'shearStress', 'imperial', 'metric') : 1, K0 = 0.0020885, gs = [];
        for (var k = 0; k <= 40; k++) gs.push(1022 * k / 40);
        var curve = function (fn) { return gs.map(function (g) { return { x: g, y: fn(g) * f }; }); };
        var ds = [{ label: 'Dial readings', color: '#e6edf3', points: true, width: 0, data: RH_R.filter(function (r) { return fit.readings[r[0]] != null; }).map(function (r) { return { x: 1.7033 * r[1], y: 1.0678 * fit.readings[r[0]] * f }; }) },
            { label: 'Newtonian', color: '#8b949e', dash: [4, 4], data: curve(function (g) { return K0 * fit.newtonian.mu_cp * g; }) },
            { label: 'Bingham', color: '#58a6ff', data: curve(function (g) { return fit.bingham.ty + K0 * fit.bingham.pv_cp * g; }) },
            { label: 'Power law', color: '#3fb950', data: curve(function (g) { return fit.powerLaw.pipe.K * Math.pow(g, fit.powerLaw.pipe.n); }) }];
        if (fit.hb) ds.push({ label: 'Herschel-Bulkley', color: '#f0883e', data: curve(function (g) { return fit.hb.ty + fit.hb.K * Math.pow(g, fit.hb.n); }) });
        var go = function (c) { try { draw(c, ds, { xLabel: 'Shear rate (1/s)', yLabel: 'Shear stress (' + (_metric() ? 'Pa' : 'lbf/100 ft²') + ')', xDec: 0, yDec: 1 }); } catch (e) {} };
        if (G.WTS_pageKit && G.WTS_pageKit.chart) G.WTS_pageKit.chart(cv, go); else go(cv);
    }
    function _rhCalc() {
        var res = _byId('cmf_rh_res'); if (!res) return null;
        var H = G.WTS_hydraulics;
        if (!H || H.NOT_BUILT || typeof H.fitReadings !== 'function') { res.innerHTML = _warn('The hydraulics engine is not loaded.'); return null; }
        var fit = H.fitReadings(_rhReadings());
        if (!fit.ok) {
            res.innerHTML = '<div class="val-error"><strong>Please fix the following:</strong><ul>' + fit.errors.map(function (e) { return '<li>' + _esc(e) + '</li>'; }).join('') + '</ul></div>';
            res.setAttribute('data-done', '1'); return fit;
        }
        var v = fit.warnings.map(function (w) { return _warn(_esc(w.msg)); }).join('');
        var rss = [['newtonian', 'Newtonian'], ['bingham', 'Bingham plastic'], ['powerLaw', 'Power law (pipe constants)'], ['hb', 'Herschel-Bulkley']].map(function (m) {
            var x = fit.rss[m[0]];
            var cf = _metric() && G.WTS_units && G.WTS_units.convertCategory ? G.WTS_units.convertCategory(1, 'shearStress', 'imperial', 'metric') : 1;
            return [m[1] + (fit.best === m[0] ? ' (best fit)' : ''), x == null ? 'no fit' : (_metric() ? _fmt(x * cf * cf, 3) + ' Pa²' : _fmt(x, 3) + ' lbf²/10⁴ ft⁴')];
        });
        res.innerHTML = v +
            '<div class="rbox"><div class="rbox-title">Rheology Fit</div>' +
            _row('Bingham plastic viscosity PV', _fmt(fit.bingham.pv_cp, 2) + ' cp') +
            _row('Bingham yield point YP', _rhYp(fit.bingham.yp)) +
            _row('Yield stress τy used in the calculations', _rhShear(fit.bingham.ty)) +
            _row('Apparent viscosity AV (θ600 / 2)', _fmt(fit.newtonian.av_cp, 2) + ' cp') +
            _row('Newtonian viscosity (least squares)', _fmt(fit.newtonian.mu_cp, 2) + ' cp') +
            _row('Power law, pipe: n', _fmt(fit.powerLaw.pipe.n, 5)) + _row('Power law, pipe: K', _rhK(fit.powerLaw.pipe.K)) +
            (fit.powerLaw.ann ? _row('Power law, annulus: n', _fmt(fit.powerLaw.ann.n, 5)) + _row('Power law, annulus: K', _rhK(fit.powerLaw.ann.K)) : '') +
            (fit.hb ? _row('Herschel-Bulkley τy', _rhShear(fit.hb.ty)) + _row('Herschel-Bulkley n', _fmt(fit.hb.n, 5)) + _row('Herschel-Bulkley K', _rhK(fit.hb.K)) : '') +
            _tbl(['Model', 'Residual sum of squares'], rss) +
            '<div class="chart-wrap"><canvas id="cmf_rh_chart" width="560" height="260" style="max-width:100%"></canvas></div>' +
            _fold('Every fit is ' + RH_LABEL + '. Shear stress τ = 1.0678·θ lbf/100 ft², shear rate 1.7033·rpm s⁻¹. PV = θ600 − θ300; YP = θ300 − PV in dial units ' +
                '(×1.0678 for τy). Power law: pipe n = 3.32·log(θ600/θ300), annulus n = 0.657·log(θ100/θ3). Herschel-Bulkley: τy from 2θ3 − θ6, three-point fit. ' +
                'The best fit is information only; the model a page uses is chosen there. Readings are used at their test temperature (no temperature correction).') +
            '</div>';
        res.setAttribute('data-done', '1');
        if (G.WTS_perfkit && G.WTS_perfkit.folds) G.WTS_perfkit.folds(res, 'cmf_method');
        _rhChart(fit);
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.hydraulics = G.WTS_state.hydraulics || {};
        G.WTS_state.hydraulics.fit = fit;
        return fit;
    }
    G.calcRheology = function () { return _framed(_canon(_rhCalc)); };
    G.WTS_complfluidsRheo = { KEY: RH_KEY, MAX: RH_MAX, list: _rhStored, save: function () { return _canon(_rhSave); } };

    // ── the form of the page (6.6): three jobs, three tabs; fields left, results right (48-calc-pagekit.js) ──
    var FORM = {
        res: ['cmf_cres', 'cmf_bres', 'cmf_rh_res'], width: '390px', out: '440px',
        tabs: [{ id: 'cement', label: 'Cement' }, { id: 'brine', label: 'Brine blend' }, { id: 'rheo', label: 'Fluid rheology' }],
        left: [{ tab: 'cement', head: 'Hole and casing', ids: ['cmf_dh', 'cmf_od', 'cmf_cid', 'cmf_shoe', 'cmf_toc', 'cmf_track', 'cmf_ex'] }, { tab: 'cement', head: 'Slurry', ids: ['cmf_rho', 'cmf_sgc', 'cmf_sack'] },
            { tab: 'brine', head: 'Brine A', ids: ['cmf_a', 'cmf_ra', 'cmf_va'] }, { tab: 'brine', head: 'Brine B', ids: ['cmf_b', 'cmf_rb', 'cmf_vb'] }, { tab: 'brine', head: 'For a target density', ids: ['cmf_tgt', 'cmf_vt'] },
            { tab: 'rheo', card: 'Fluid Rheology', vh: true }],
        right: { cement: ['Slurry Design', { box: 'Slurry Volume', wide: true }], brine: [{ box: 'Brine Blend', wide: true }], rheo: [{ box: 'Rheology Fit', wide: true }] },
        keep: ['#cmf_rh_save', '#cmf_rh_load', '#cmf_rh_del'], chartMin: 200, chartMax: 420,
        short: { cmf_a: 'Brine', cmf_b: 'Brine', cmf_ra: 'Density', cmf_rb: 'Density', cmf_va: 'Volume', cmf_vb: 'Volume', cmf_tgt: 'Target density, optional', cmf_vt: 'Final blend volume', cmf_rh_t: 'Test temperature (information)', cmf_rh_ppg: 'Fluid density (information)',
            cmf_rh_r600: 'Dial reading θ600', cmf_rh_r300: 'Dial reading θ300', cmf_rh_r200: 'Dial reading θ200', cmf_rh_r100: 'Dial reading θ100', cmf_rh_r6: 'Dial reading θ6', cmf_rh_r3: 'Dial reading θ3', cmf_rh_model: 'Model it uses' },
        // the limits are those of cement() and blend(); the ones between two fields are said by the calculation
        rules: { cmf_dh: ['Hole diameter', 0, 48, 'in', { above: true }], cmf_od: ['Casing OD', 0, 30, 'in', { above: true }], cmf_cid: ['Casing ID', 0, Infinity, 'in', { above: true }], cmf_shoe: ['Casing shoe depth', 0, 40000, 'ft', { above: true }], cmf_toc: ['Top of cement', 0, Infinity, 'ft'],
            cmf_track: ['Shoe track length', 0, Infinity, 'ft'], cmf_ex: ['Open-hole excess', 0, 300, '%'], cmf_rho: ['Slurry density', 8.83, Infinity, 'ppg', { above: true }], cmf_sgc: ['Cement specific gravity', 2, 4, ''], cmf_sack: ['Sack weight', 0, 200, 'lb', { above: true }],
            cmf_ra: ['Brine A density', 6, 25, 'ppg'], cmf_rb: ['Brine B density', 6, 25, 'ppg'], cmf_va: ['Brine A volume', 0, 1e5, 'bbl'], cmf_vb: ['Brine B volume', 0, 1e5, 'bbl'], cmf_tgt: ['Target density', 6, 25, 'ppg', { blank: true }], cmf_vt: ['Final blend volume', 0, 1e5, 'bbl', { above: true, blank: true }] },
        now: function (F) { var t = F.panes ? F.panes.id() : 'cement', q = t === 'brine' ? ['Blend density', 'Brine Blend'] : t === 'rheo' ? ['Bingham plastic viscosity PV', 'Rheology Fit'] : ['Total slurry', 'Slurry Volume'], v = F.val(q[0], q[1]); return v === '—' ? null : [q[0].replace('Bingham plastic viscosity PV', 'Plastic viscosity'), v.split(' · ')[0]]; },
        // an error stands on the tab whose fields it names, and that tab is marked (6.6)
        after: function (F) {
            var any = false; [['cmf_cres', 'cement'], ['cmf_bres', 'brine'], ['cmf_rh_res', 'rheo']].forEach(function (x) { var r = _byId(x[0]), e = r && r.querySelector('.val-error'); if (!e) return; any = true; e.setAttribute('data-wts-pane', x[1]); if (F.panes) F.panes.mark(x[1], 'bad', 'an entry is not right'); });
            var d = _byId('cmf_rh_ppg'); if (d) d.title = 'Kept with the saved fluid; the fit does not use it'; d = _byId('cmf_rh_t'); if (d) d.title = 'Kept with the saved fluid; the readings are used at this temperature, nothing is corrected'; if (any && F.panes) F.panes.refresh();
        },
        onTab: function (id, F) { if (F.panes) F.after(); if (id === 'rheo' && _byId('cmf_rh_res') && !_rhDone()) G.calcRheology(); }
    };
    // the lines of the fit (no reading for a model, a negative yield point) are printed under the heading of their fields, not under the cement
    function _rhOwn() {
        var r = _byId('cmf_rh_res'), w = document.createElement('div'); if (!r || !r.parentNode || r.closest('#cmf_rh_card')) return;
        w.className = 'card pgk-bare'; w.innerHTML = '<div class="card-title wts-vh">Fluid Rheology Open</div>'; r.parentNode.insertBefore(w, r); w.appendChild(r);
    }
    var CSS = '#cmf_root .fg-item.pgk-long{grid-template-columns:58px minmax(0,1fr)}#cmf_root .cmf-on{display:flex;align-items:center;gap:8px;min-height:24px;font-size:12.5px;cursor:pointer;color:var(--text)}#cmf_root .cmf-on input{margin:0}#cmf_root .cmf-on i{font-style:normal;color:var(--text2);margin-left:auto;font-size:12px}#cmf_rh_closed{font-size:12px;line-height:1.4;color:var(--text2);margin:2px 0 6px}#cmf_root .cmf-keep,#cmf_rh_card .btn-row{margin:6px 0 4px;display:flex;flex-direction:row;flex-wrap:wrap;gap:6px}#cmf_rh_card .fg-head{margin:8px 0 3px}#cmf_root .cmf-name{grid-template-columns:minmax(0,1fr) minmax(0,1.4fr)}#cmf_rh_card .btn-row .btn{width:auto;height:28px;min-height:0;padding:0 10px;font-size:12px}#cmf_rh_card .dtable :is(td,th){font-size:11.5px;padding:3px 6px 3px 0}#cmf_rh_msg{font-size:12.5px;line-height:1.4}' +
        '#cmf_rh_res .rbox{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 16px;align-content:start}#cmf_rh_res .rbox>*{grid-column:1}#cmf_rh_res .rbox>:is(.rbox-title,.wts-fold){grid-column:1/-1}#cmf_rh_res .rbox>.chart-wrap{grid-column:2;grid-row:2/span 14;margin:0;align-self:start}.main:is([data-w=m],[data-w=s]) #cmf_rh_res .rbox{display:block}' +
        '@media (pointer:coarse){#cmf_root .cmf-on{min-height:36px}#cmf_rh_card .btn-row .btn{height:36px}}';

    function _brineOpt(b) { return b.name + ' (max ' + _u(b.ppg, 'densityLiquid', 1, 'ppg', 3) + ')'; }
    function render(body) {
        if (!body) return;
        var t = _byId('pgTitle'), s = _byId('pgSub');
        if (t) t.textContent = TITLE;
        if (s) s.textContent = SUB;
        var bl = _brines();
        // 5.0 (audit safety-complfluids-metric-ppg): the maximum density in the display system (was ppg in Metric too)
        var opts = bl.map(function (b, k) { return { v: String(k), t: _brineOpt(b) }; });
        opts.push({ v: '-1', t: 'Other brine' });
        function idx(re, def) { for (var k = 0; k < bl.length; k++) if (re.test(bl[k].name)) return String(k); return def; }
        var btn = '<div class="btn-row"><button class="btn btn-primary" onclick="calcComplFluids()">Calculate</button></div>';
        body.innerHTML =
            '<div id="cmf_root"><style>' + CSS + '</style><div class="cols-2">' +
            '<div>' +
            '<div class="card"><div class="card-title">Cement Slurry</div><div class="fg">' +
            _fg('cmf_dh', 'Hole diameter (in)', '8.5', ' min="0"') +
            _fg('cmf_od', 'Casing OD (in)', '7', ' min="0"') +
            _fg('cmf_cid', 'Casing ID (in)', '6.276', ' min="0"') +
            _fg('cmf_shoe', 'Casing shoe depth, MD (ft)', '10000', ' min="0"') +
            _fg('cmf_toc', 'Top of cement, MD (ft)', '8000', ' min="0"') +
            _fg('cmf_track', 'Shoe track length (ft)', '80', ' min="0"') +
            _fg('cmf_ex', 'Open-hole excess (%)', '20', ' min="0"') +
            _fg('cmf_rho', 'Slurry density (ppg)', '15.8', ' min="0"') +
            _fg('cmf_sgc', 'Cement specific gravity', '3.14', ' min="0"') +
            _fg('cmf_sack', 'Sack weight (lb)', '94', ' min="0"') +
            '</div>' + btn.replace('<button', '<button id="cmf_calc"') + '<div id="cmf_cres"></div></div>' +
            '</div>' +
            '<div>' +
            '<div class="card"><div class="card-title">Brine Blending</div><div class="fg">' +
            _sel('cmf_a', 'Brine A', opts, idx(/^Calcium bromide/i, '0')) +
            _fg('cmf_ra', 'Brine A density (ppg)', '14.2', ' min="0"') +
            _fg('cmf_va', 'Brine A volume (bbl)', '100', ' min="0"') +
            _sel('cmf_b', 'Brine B', opts, idx(/^Calcium chloride/i, '0')) +
            _fg('cmf_rb', 'Brine B density (ppg)', '11.6', ' min="0"') +
            _fg('cmf_vb', 'Brine B volume (bbl)', '100', ' min="0"') +
            _fg('cmf_tgt', 'Target density, optional (ppg)', '13.0', ' min="0"') +
            _fg('cmf_vt', 'Final blend volume for the target (bbl)', '300', ' min="0"') +
            '</div>' + btn.replace('<button', '<button id="cmf_bcalc"') + '<div id="cmf_bres"></div></div>' +
            _rhCard() +
            '</div>' +
            '</div></div>';
        _tag(UNITS);
        _tag(RH_UNITS);
        var root = _byId('cmf_root');
        if (root && G.WTS_pageKit) { _byId('cmf_rh_card').classList.remove('rp-skip'); G.WTS_pageKit.mount('complfluids', root, FORM); _rhOwn(); }      // before the listeners below: a value that cannot be is refused first
        if (root && root.addEventListener) {
            root.addEventListener('change', function (e) {
                var id = (e && e.target && e.target.id) || '';
                if (/^cmf_rh_/.test(id)) { _rhChange(id); return; }   // 5.3: the rheology card never re-runs the cement / brine calculation
                if (/^cmf_/.test(id)) G.calcComplFluids();
            });
            root.addEventListener('click', function (e) {
                var t = e && e.target, b = t && (typeof t.closest === 'function' ? t.closest('button') : t);
                if (b && /^cmf_rh_/.test(b.id || '')) _rhClick(b.id);
            });
        }
        _rhList();
        _rhOpen();
        G.calcComplFluids();
        var F = G.WTS_pageKit ? G.WTS_pageKit.get('complfluids') : null;
        if (F && F.panes && F.panes.id() === 'rheo' && !_rhDone()) G.calcRheology();
    }
    G.renderComplFluids = render;

    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    G.WTS_calcRegistry.complfluids = {
        key: 'complfluids',
        title: TITLE,
        navTitle: 'Cement & Brines',
        sub: SUB,
        group: 'Test System Safety',
        icon: '&#9707;',
        badge: 'Completions',
        bc: 'dc-b-blue',
        desc: 'Neat cement water requirement, yield, sacks and displacement; two-brine blend density and target volumes with crystallisation cautions.',
        render: function (body) { return G.renderComplFluids(body); }
    };

    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('wts:unit-system-changed', function () {
            // 5.0: the brine list labels follow the unit system (option values are indices, so the choice is kept)
            ['cmf_a', 'cmf_b'].forEach(function (sid) {
                var sel = _byId(sid), bl = sel && sel.options ? _brines() : null;
                if (bl) for (var o = 0; o < sel.options.length && o < bl.length; o++) if (sel.options[o].value === String(o)) sel.options[o].textContent = _brineOpt(bl[o]);
            });
            var rr = _byId('cmf_rh_res');
            if (rr && rr.getAttribute && rr.getAttribute('data-done') === '1') G.calcRheology();
            var ids = ['cmf_cres', 'cmf_bres'];
            for (var n = 0; n < ids.length; n++) {
                var r = _byId(ids[n]);
                if (r && r.getAttribute && r.getAttribute('data-done') === '1') { G.calcComplFluids(); return; }
            }
        });
    }
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var fails = [], n = 0;
    function near(a, b, tol, what) { n++; if (!(isFinite(a) && Math.abs(a - b) <= tol)) fails.push(what + ': got ' + a + ', expected ' + b); }
    // Class G neat, 15.8 ppg: 4.97 gal/sk and 1.15 ft³/sk (API Class G, 44 % water)
    var c = G.WTS_cement_slurry({ dh: 8.5, od: 7, cid: 6.276, shoe: 10000, toc: 8000, track: 80, excess: 20, rho: 15.8, sgc: 3.14, sack: 94 });
    near(c.waterGalSk, 4.97, 0.03, 'Class G water'); near(c.yieldFt3, 1.15, 0.01, 'Class G yield');
    var b = G.WTS_brine_blend({ a: -1, b: -1, ra: 12, rb: 10, va: 30, vb: 70, target: 11, vt: 100 });
    near(b.mix, 10.6, 1e-9, 'blend'); near(b.target.va, 50, 1e-9, 'target');
    if (fails.length) {
        if (typeof console !== 'undefined') console.error('[complfluids self-test] ' + fails.length + '/' + n + ' FAILED:\n  ' + fails.join('\n  '));
        if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1;
    } else if (typeof console !== 'undefined') {
        console.log('[complfluids self-test] ' + n + '/' + n + ' checks passed');
    }
})();
