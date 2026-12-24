// =============================================================================
// WTS — 49-calc-circ.js  (Round 9; helper module: does not add a page to window.WTS_calcRegistry — the host route keeps renderBottomsUp)
// -----------------------------------------------------------------------------
// Release 5.3, lane 5.3/L1 — the "Circulation hydraulics" card on the host Bottoms Up page (docs/V5X-PLAN.md §5.3.6 K3b / K3c).
// Mounted by WTS_circUi.mount(body) from the one-line host patch v53-host-patch.js B1 (end of renderBottomsUp, after loadInputs).
//
//   ① Circulate: forward / reverse circulation of the test string — pump pressure, BHP, ECD (without back pressure), EMW at bottom incl.
//      back pressure (the fracture verdict), a per-section table, an ECD profile and the string / annulus volumes with bottoms-up both ways;
//      "Use the string volume above" writes the legacy Tubing Volume field (bu_vol) through WTS_units.applyCanonical and recalculates it.
//   ② Trip (surge / swab, option): surge and swab EMW at a trip speed, closed / open end, K_c, and the maximum trip speeds.
//   Geometry: up to five string sections and five hole / casing sections (bottom MD each, from the row above; 4 and 5 show, and are in the
//   report, only when used), or "Take the strings and survey from the Well Performance well model" (read-only at call time: WTS_wp_model.read
//   + WTS_wp_well.build; MD → TVD by the survey), or "Take the strings from the schematic" (release 6.1; WTS_schem_take.path, read-only).
//   Fluid: Newtonian μ (default), inline PV / YP (Bingham, YP in dial units) or a fluid saved on Cement & Completion Fluids (wts_rheo_fluids).
// Engine: WTS_hydraulics (49-calc-hydraulics.js), resolved at call time. Every number is provisional — not verified against a published
// example (D17).
//
// Storage: ids circ_* go through the generic page autosave into wts_page_bottomsup (no data-no-persist; W53-C6). The card starts closed
// and is .rp-skip until opened (circ_on), so the default report and Quick Report snapshot of Bottoms Up are unchanged. The id prefix is
// circ_ (ci_ belongs to Client & Well Info). Listeners on #circ_root only. State: WTS_state.hydraulics.{circulate, surge}.
// circ_inner (not shown) keeps the string inside the tubing that "Take the strings" left out, with the string sections it was said of: while the
// sections are still those, the results say that they are for the tubing alone (well schematic plan 19.9).
// circ_schem (not shown, 6.1, docs/V61-PLAN.md section 8) keeps what was taken from the schematic: {v:1, h: hash, n: name, tub / inn: [[from, to, id, od]],
// cas: [[from, to, id]], inj: [[name, od, top, bot]], sv: [[md, tvd]] | null, to: the last survey station (only when the survey ends above the string end),
// obs: [[md, 'p' set packer | 'c' plug or closed valve in the tubing | 'i' in the string inside]] (only when there are any), flow: '' | 'in' | 'host', sec / hol: the rows as written}. It counts while it is
// there; the sections are compared with sec, not cleared on a change event. While it is there: a string inside asks for circ_flow, a blank TVD without a
// survey is refused (the engine would take TVD = MD), and the source line says when the rows were edited or the schematic was changed since (hash).
// PUBLIC: window.WTS_circUi = { VERSION, mount(body), calc(), take(), takeSchem() }, window.calcCirc()
// No timers, polling or function wrapping.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_circUi';
    var VERSION = '1.0.0';
    var LABEL = 'provisional — not verified against a published example';
    var FLUIDS_KEY = 'wts_rheo_fluids';
    var NROW = 5, NOLD = 3;      // rows of the card; rows of release 6.0
    var UNITS = {
        circ_q: 'liquidRateSmall', circ_rho: 'densityLiquid', circ_mu: 'viscosity', circ_tvd: 'length',
        circ_surf: 'pressure', circ_tools: 'pressure', circ_back: 'pressure', circ_frac: 'densityLiquid',
        circ_vp: 'tripSpeed', circ_pore: 'densityLiquid', circ_tfrac: 'densityLiquid'
    };
    for (var _i = 1; _i <= NROW; _i++) {
        UNITS['circ_s' + _i + '_md'] = 'length'; UNITS['circ_s' + _i + '_id'] = 'lengthSmall'; UNITS['circ_s' + _i + '_od'] = 'lengthSmall'; UNITS['circ_s' + _i + '_rough'] = 'lengthSmall';
        UNITS['circ_h' + _i + '_md'] = 'length'; UNITS['circ_h' + _i + '_id'] = 'lengthSmall'; UNITS['circ_h' + _i + '_rough'] = 'lengthSmall';
    }

    function _byId(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
    function _num(id) { var e = _byId(id); if (!e) return NaN; var s = String(e.value).trim(); return s === '' ? NaN : parseFloat(s); }
    function _str(id) { var e = _byId(id); return e ? String(e.value) : ''; }
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
    function _fmt(v, d) {
        if (v == null || !isFinite(v)) return '—';
        return (G.WTS_fmtNum ? G.WTS_fmtNum(v, 0, (d == null ? 2 : d)) : Number(v).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: (d == null ? 2 : d) }));
    }
    function _metric() { var U = G.WTS_units; return !!(U && U.getSystem && U.getSystem() === 'metric'); }
    function _u(v, cat, d, impLabel, dMet) {
        var U = G.WTS_units;
        if (v == null || !isFinite(v)) return '—';
        if (_metric() && U.format) { var f = U.format(v, cat); return _fmt(f.value, dMet == null ? d : dMet) + ' ' + f.label; }
        return _fmt(v, d) + ' ' + impLabel;
    }
    function _den(v) { return _u(v, 'densityLiquid', 4, 'ppg', 4); }
    function _p(v) { return _u(v, 'pressure', 1, 'psi', 0); }
    function _tag(map) { var U = G.WTS_units; if (!U || !U.tagInput) return; for (var id in map) U.tagInput(id, map[id]); }
    function _canon(fn) { var U = G.WTS_units; return (U && U.runCanonical) ? U.runCanonical(fn) : fn(); }
    function _setVal(id, v) {   // a canonical (imperial) value into a control, whatever the unit system and context
        var el = _byId(id); if (!el) return;
        var U = G.WTS_units, s = v == null ? '' : String(v);
        if (s !== '' && U && typeof U.applyCanonical === 'function' && U.applyCanonical(el, s) !== null) return;
        el.value = s;
    }
    function _fg(id, label, val, extra) {
        return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input type="number" id="' + id + '" value="' + val + '" step="any"' + (extra || '') + '></div>';
    }
    function _sel(id, label, opts, val) {
        return '<div class="fg-item"><label for="' + id + '">' + label + '</label><select id="' + id + '">' + _opts(opts, val) + '</select></div>';
    }
    function _opts(opts, val) {
        var h = '';
        opts.forEach(function (o) {
            if (o.group != null) { h += o.group ? '<optgroup label="' + _esc(o.group) + '">' : '</optgroup>'; return; }
            h += '<option value="' + _esc(o.v) + '"' + (o.v === val ? ' selected' : '') + '>' + _esc(o.t) + '</option>';
        });
        return h;
    }
    function _row(l, v) { return '<div class="rrow" style="gap:12px"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    function _ok(t) { return '<div style="color:var(--green)">✓ ' + t + '</div>'; }
    function _warn(t) { return '<div style="color:var(--yellow)">⚠ ' + t + '</div>'; }
    function _bad(t) { return '<div style="color:var(--red)">✗ ' + t + '</div>'; }
    function _note(t) { return '<div style="margin-top:10px;font-size:12px;color:var(--text2)"><b>Notes</b> ' + t + '</div>'; }
    function _tbl(head, rows) {
        return '<div style="overflow-x:auto;max-width:100%"><table class="dtable"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') +
            '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
            '</tbody></table></div>';
    }
    function _errs(resId, list) {
        var res = _byId(resId); if (!res) return;
        res.innerHTML = '<div class="val-error"><strong>Please fix the following:</strong><ul>' + list.map(function (e) { return '<li>' + _esc(e) + '</li>'; }).join('') + '</ul></div>';
        res.setAttribute('data-done', '1');
    }
    function _H() { var H = G.WTS_hydraulics; return (H && !H.NOT_BUILT && typeof H.circulate === 'function') ? H : null; }

    // ── the project fluid list (written by Cement & Completion Fluids) ─────────────────────────────────────────────
    function _fluids() {
        try {
            var ls = G.localStorage, raw = ls ? ls.getItem(FLUIDS_KEY) : null, a = raw ? JSON.parse(raw) : [];
            return Array.isArray(a) ? a.filter(function (f) { return f && typeof f.id === 'string' && f.readings && typeof f.readings === 'object'; }).slice(0, 8) : [];
        } catch (e) { return []; }
    }
    var MODEL_NAME = { newtonian: 'Newtonian', bingham: 'Bingham plastic', powerLaw: 'power law', hb: 'Herschel-Bulkley' };
    function _fluidOpts() {
        var o = [{ v: 'newtonian', t: 'Newtonian (viscosity)' }, { v: 'pvyp', t: 'Bingham plastic (PV / YP typed here)' }];
        _fluids().forEach(function (f) { o.push({ v: 'f:' + f.id, t: 'Saved fluid: ' + String(f.name || '').slice(0, 24) + ' (' + (MODEL_NAME[f.model] || f.model) + ')' }); });
        return o;
    }
    function _tubOpts(kind) {
        var T = G.WTS_tubulars, o = [{ v: '', t: 'Custom (type the sizes)' }];
        if (!T) return o;
        if (kind === 'string') {
            o.push({ group: 'Tubing' }); T.tubing.forEach(function (e) { o.push({ v: e.key, t: e.label }); }); o.push({ group: '' });
            if (T.drillpipe) { o.push({ group: 'Drill pipe' }); T.drillpipe.forEach(function (e) { o.push({ v: e.key, t: e.label }); }); o.push({ group: '' }); }
        } else {
            o.push({ group: 'Casing' }); T.casing.forEach(function (e) { o.push({ v: e.key, t: e.label }); }); o.push({ group: '' });
            if (T.liners) { o.push({ group: 'Liner' }); T.liners.forEach(function (e) { o.push({ v: e.key, t: e.label }); }); o.push({ group: '' }); }
        }
        return o;
    }

    // ── markup ──────────────────────────────────────────────────────────────────────────────────────────────────────
    // the size lists of rows 4 and 5 are filled when the row is first shown (or comes back with a saved card)
    var NOSIZE = [{ v: '', t: 'Custom (type the sizes)' }];
    function _fillList(root, c, i) {
        var e = root.querySelector('#circ_' + c + i + (c === 's' ? '_tub' : '_cas'));
        if (e && e.options.length < 2) e.innerHTML = _opts(_tubOpts(c === 's' ? 'string' : 'hole'), '');
    }
    function _html() {
        var s = '', h = '';
        for (var i = 1; i <= NROW; i++) {
            var sec = function (k) { return i > NOLD ? '<div class="circ-sec rp-skip" data-circ-row="' + k + i + '" style="margin-top:8px;display:none">' : '<div class="circ-sec" style="margin-top:8px">'; };
            s += sec('s') + '<div style="font-size:12px;font-weight:600;color:var(--text2)">String section ' + i + (i === 1 ? ' (from surface)' : ' (below the one above; blank = none)') + '</div><div class="fg">' +
                _sel('circ_s' + i + '_tub', 'Size', i > NOLD ? NOSIZE : _tubOpts('string'), '') +
                _fg('circ_s' + i + '_md', 'Bottom MD (ft)', i === 1 ? '10000' : '', ' min="0"') +
                _fg('circ_s' + i + '_id', 'ID (in)', i === 1 ? '2.992' : '', ' min="0"') +
                _fg('circ_s' + i + '_od', 'OD (in)', i === 1 ? '3.5' : '', ' min="0"') +
                _fg('circ_s' + i + '_rough', 'Roughness (in)', i === 1 ? '0.0018' : '', ' min="0"') + '</div></div>';
            h += sec('h') + '<div style="font-size:12px;font-weight:600;color:var(--text2)">Hole / casing section ' + i + (i === 1 ? ' (from surface)' : ' (below the one above; blank = none)') + '</div><div class="fg">' +
                _sel('circ_h' + i + '_cas', 'Size', i > NOLD ? NOSIZE : _tubOpts('hole'), '') +
                _fg('circ_h' + i + '_md', 'Bottom MD (ft)', i === 1 ? '10000' : '', ' min="0"') +
                _fg('circ_h' + i + '_id', 'ID / hole diameter (in)', i === 1 ? '6.276' : '', ' min="0"') +
                _fg('circ_h' + i + '_rough', 'Roughness (in)', i === 1 ? '0.0018' : '', ' min="0"') + '</div></div>';
        }
        return '' +
            '<div class="card-title" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between">' +
              '<span>Circulation hydraulics</span>' +
              '<span class="rp-skip"><label for="circ_on" style="font-size:12px;font-weight:600;cursor:pointer"><input type="checkbox" id="circ_on"> Open</label></span></div>' +
            '<div id="circ_closed" style="font-size:12px;color:var(--text2)">Pump pressure, BHP and ECD while circulating or reverse circulating the test string, bottoms-up both ways, and surge / swab while tripping. Open to use (' + LABEL + ').</div>' +
            '<div id="circ_body" style="display:none">' +
              '<div class="info-bar" style="margin-bottom:10px">Every result on this card is ' + LABEL + ' (engineering screening). Readings are used at their test temperature.</div>' +
              '<div class="tabs" role="tablist"><button type="button" class="tab-btn active" id="circ_tab1" data-circ-tab="1">① Circulate</button>' +
                '<button type="button" class="tab-btn" id="circ_tab2" data-circ-tab="2">② Trip (surge / swab)</button></div>' +
              '<div id="circ_fluid_box"><div class="fg">' +
                _sel('circ_fluid', 'Fluid', _fluidOpts(), 'newtonian') +
                _fg('circ_rho', 'Fluid density (ppg)', '10', ' min="0"') +
                '<div class="fg-item" id="circ_mu_box"><label for="circ_mu">Viscosity (cp)</label><input type="number" id="circ_mu" value="1.5" step="any" min="0"></div>' +
                '<div class="fg-item" id="circ_pv_box" style="display:none"><label for="circ_pv">Plastic viscosity PV (cp)</label><input type="number" id="circ_pv" value="22" step="any" min="0"></div>' +
                '<div class="fg-item" id="circ_yp_box" style="display:none"><label for="circ_yp">Yield point YP (dial units)</label><input type="number" id="circ_yp" value="12" step="any" min="0"></div>' +
              '</div></div>' +
              // 5.3 review: the tabs switch only their own inputs; the shared geometry and both result boxes stay visible (reports / snapshots)
              '<div id="circ_geom">' +
                '<div class="fg">' +
                  _sel('circ_tvdsrc', 'MD to TVD', [{ v: 'linear', t: 'Linear to the string bottom TVD' }, { v: 'model', t: 'Survey of the Well Performance well model' }, { v: 'schem', t: 'Survey of the well schematic' }], 'linear') +
                  _fg('circ_tvd', 'String bottom TVD (ft)', '10000', ' min="0"') +
                  _fg('circ_back', 'Back pressure at the outlet (psi)', '0', ' min="0"') +
                '</div>' +
                '<div id="circ_flow_box" class="rp-skip" style="display:none"><div class="fg">' +
                  _sel('circ_flow', 'Flow with the string inside', [{ v: '', t: 'Choose' }, { v: 'in', t: 'Through it, the space around it is shut' }, { v: 'host', t: 'The tubing alone' }], '') + '</div>' +
                  '<div style="font-size:12px;color:var(--text2)">Down the inner string and back up around it is not worked out here.</div></div>' +
                '<div style="overflow-x:auto;max-width:100%">' + s + h + '</div>' +
                '<div class="btn-row"><button type="button" class="btn btn-secondary" id="circ_take">Take the strings and survey from the Well Performance well model</button> ' +
                  '<button type="button" class="btn btn-secondary" id="circ_take_schem">Take the strings from the schematic</button></div>' +
                '<div id="circ_src" class="rp-skip"></div>' +
                '<div id="circ_msg" class="rp-skip"></div>' +
                '<div class="rp-skip" style="display:none"><input type="text" id="circ_inner" value="" aria-hidden="true" tabindex="-1"><input type="text" id="circ_schem" value="" aria-hidden="true" tabindex="-1"></div>' +
              '</div>' +
              '<div id="circ_t1">' +
                '<div class="fg">' +
                  _sel('circ_mode', 'Direction', [{ v: 'forward', t: 'Forward (down the string, up the annulus)' }, { v: 'reverse', t: 'Reverse (down the annulus, up the string)' }], 'forward') +
                  _fg('circ_q', 'Circulation rate (gpm)', '84', ' min="0"') +
                  _fg('circ_surf', 'Surface-line Δp (psi)', '0', ' min="0"') +
                  _fg('circ_tools', 'Tool Δp (psi)', '0', ' min="0"') +
                  _fg('circ_frac', 'Fracture EMW at bottom, optional (ppg)', '', ' min="0"') +
                '</div>' +
                '<div class="btn-row"><button type="button" class="btn btn-primary" id="circ_calc">Calculate</button></div>' +
              '</div>' +
              '<div id="circ_t2" style="display:none">' +
                '<div class="fg">' +
                  _fg('circ_vp', 'Trip speed (ft/min)', '90', ' min="0"') +
                  _sel('circ_end', 'String end', [{ v: 'closed', t: 'Closed end' }, { v: 'open', t: 'Open end (inner flow ignored, ASSUMED)' }], 'closed') +
                  _fg('circ_kc', 'Clinging constant K_c (ASSUMED 0.45)', '0.45', ' min="0" max="1"') +
                  _fg('circ_pore', 'Pore-pressure EMW, optional (ppg)', '', ' min="0"') +
                  _fg('circ_tfrac', 'Fracture EMW, optional (ppg)', '', ' min="0"') +
                '</div>' +
                '<div style="font-size:12px;color:var(--text2)">The string, hole, fluid, TVD and back pressure are the inputs above.</div>' +
                '<div class="btn-row"><button type="button" class="btn btn-primary" id="circ_scalc">Calculate</button></div>' +
              '</div>' +
              '<div id="circ_results">' +
                '<div id="circ_res" style="margin-top:12px"></div>' +
                '<div id="circ_sres" style="margin-top:12px"></div>' +
              '</div>' +
            '</div>';
    }

    // ── reading the card ───────────────────────────────────────────────────────────────────────────────────────────
    function _rows(prefix, hasOd) {
        var out = [], top = 0;
        for (var i = 1; i <= NROW; i++) {
            var md = _num(prefix + i + '_md');
            if (!_fin(md)) continue;
            var r = { md0: top, md1: md, d_in: _num(prefix + i + '_id'), rough_in: _num(prefix + i + '_rough') };
            if (hasOd) r.od_in = _num(prefix + i + '_od');
            if (!_fin(r.rough_in)) delete r.rough_in;
            out.push(r); top = md;
        }
        return out;
    }
    function _rheoSpec() {
        var f = _str('circ_fluid'), warn = null;
        if (f === 'pvyp') return { spec: { model: 'bingham', pv_cp: _num('circ_pv'), yp: _num('circ_yp') }, warn: null, name: 'Bingham plastic, PV / YP typed' };
        if (f.indexOf('f:') === 0) {
            var id = f.slice(2), fl = _fluids().filter(function (x) { return x.id === id; })[0];
            if (fl) return { spec: { model: fl.model, readings: fl.readings }, warn: null, name: 'saved fluid "' + _esc(String(fl.name || '').slice(0, 24)) + '" (' + (MODEL_NAME[fl.model] || '') + ')', fluid: fl };
            warn = 'The saved fluid is no longer in the project list: the Newtonian viscosity is used.';
        }
        return { spec: { model: 'newtonian', mu_cp: _num('circ_mu') }, warn: warn, name: 'Newtonian' };
    }
    function _modelSurvey(md) {   // [{md, tvd}] along the stored well model's trajectory, or null
        var WM = G.WTS_wp_model, WW = G.WTS_wp_well;
        if (!WM || !WW || typeof WM.read !== 'function' || typeof WW.build !== 'function') return null;
        try {
            var M = WM.read(), W = WW.build(M.well);
            if (!W || W.ok === false || typeof W.tvdAt !== 'function') return null;
            var pts = [], n = 40;
            for (var k = 0; k <= n; k++) { var z = md * k / n, t = W.tvdAt(z); if (_fin(t)) pts.push({ md: z, tvd: t }); }
            return pts.length >= 2 ? pts : null;
        } catch (e) { return null; }
    }
    function _spec() {
        var str = _rows('circ_s', true), hole = _rows('circ_h', false);
        var md = str.length ? str[str.length - 1].md1 : NaN, src = _str('circ_tvdsrc'), survey = null, tvd = _num('circ_tvd');
        if (src === 'model' && _fin(md)) { survey = _modelSurvey(md); if (survey) tvd = survey[survey.length - 1].tvd; }
        if (src === 'schem') { var tk = _rec(); survey = tk && tk.sv ? tk.sv.map(function (p) { return { md: p[0], tvd: p[1] }; }) : null; if (survey) tvd = NaN; }      // the engine reads the TVD at the string end
        var back = _num('circ_back'), frac = _num('circ_frac');
        return {
            mode: _str('circ_mode') === 'reverse' ? 'reverse' : 'forward', q_gpm: _num('circ_q'), rho_ppg: _num('circ_rho'), md_ft: md,
            tvd_ft: _fin(tvd) ? tvd : undefined, survey: survey || undefined, string: str, hole: hole,
            surface_psi: _num('circ_surf'), tools_psi: _num('circ_tools'), back_psi: _fin(back) ? back : 0, frac_ppg: _fin(frac) ? frac : undefined,
            tvdSrc: src, surveyMissing: (src === 'model' || src === 'schem') && !survey
        };
    }

    // ── a string inside the tubing that was left out ───────────────────────────────────────────────────────────────
    function _key(p, fs) { var a = []; for (var i = 1; i <= NROW; i++) a.push(fs.map(function (f) { var v = _num(p + i + '_' + f); return _fin(v) ? Math.round(v * 1000) / 1000 : null; })); return a; }
    function _secKey() { return _key('circ_s', ['md', 'id', 'od']); }
    function _holKey() { return _key('circ_h', ['md', 'id']); }
    function _same(now, was) { return now.every(function (r, i) { return r.every(function (v, j) { var w = was[i] ? was[i][j] : null; return _fin(v) && _fin(w) ? Math.abs(v - w) <= (j ? 0.002 : 0.02) : !_fin(v) && !_fin(w); }); }); }
    // the sentence about it while the string sections are still those that were taken, else ''. Compared, not cleared on a change event: a reload fires those too
    function _innerSaid() {
        var t = _str('circ_inner'), k = null;
        if (!t) return '';
        try { k = JSON.parse(t); } catch (e) { return ''; }
        if (!k || !Array.isArray(k.inner) || !k.inner.length || !Array.isArray(k.sec)) return '';
        if (!_same(_secKey(), k.sec)) return '';
        return 'The string inside the tubing (' + k.inner.slice(0, 3).map(function (p) { return (p[0] === null ? 'size not entered,' : _u(Number(p[0]), 'lengthSmall', 3, 'in', 1)) + ' to ' + _u(Number(p[1]), 'length', 0, 'ft', 1) + ' MD'; }).join('; ') +
            ') is not taken: these numbers are for the tubing alone. With that string in place the pump pressure is higher and the string volume is smaller.';
    }

    // a completion that stands inside another one, sent to the well model as one flow path: a row there holds one pipe, so over the shared length the annulus is
    // taken around the inner, smaller pipe (review of 6.1, NUM2-1). Known when the taken rows are those that the stored schematic sends → [[inner, outer, from, to]]
    function _stungOf(tub) {
        var S = G.WTS_schem, M, x, a, by = {};
        try {
            M = S.store.read(); var R = S.flowRuns(M, { flow: 'host' }); if (!R.ok || !R.joins.length) return [];
            x = S.wp.exportTo(M, { flow: 'host' }); if (!x || !x.ok) return [];
            a = x.patch.strings.filter(function (s) { return s.kind === 'tubing' && _fin(s.id) && _fin(s.od); }).sort(function (p, q) { return (p.topMd || 0) - (q.topMd || 0); });
            var W = G.WTS_wp_well, inn = typeof W.innerTubing === 'function' ? W.innerTubing(a) : []; a = a.filter(function (s, i) { return inn.indexOf(i) === -1; });
            if (a.length !== tub.length || !a.every(function (s, i) { return Math.abs(s.botMd - tub[i].botMd) <= 0.02 && Math.abs(s.id - tub[i].id) <= 0.002 && Math.abs(s.od - tub[i].od) <= 0.002; })) return [];
            M.strings.forEach(function (s) { by[s.id] = s.name; });
            return R.joins.map(function (j) { return [String(by[j.inner]).slice(0, 40), String(by[j.inner === j.upper ? j.lower : j.upper]).slice(0, 40), j.from, j.to]; });
        } catch (e) { return []; }
    }
    // a check that passes on numbers known to read too good is no pass (a ✗ stays one)
    function _pass(t) { return _stungSaid() ? _warn('Not assessed, because the annulus is taken around the smaller pipe: ' + t.replace(/\.$/, '') + ' on these numbers.') : _ok(t); }
    function _stungSaid() {
        var t = _str('circ_inner'), k = null; if (!t) return '';
        try { k = JSON.parse(t); } catch (e) { return ''; }
        if (!k || !Array.isArray(k.stung) || !k.stung.length || !Array.isArray(k.sec) || !_same(_secKey(), k.sec)) return '';
        return k.stung.slice(0, 3).map(function (j) { return _esc(j[0]) + ' stands ' + _u(Number(j[3]) - Number(j[2]), 'length', 0, 'ft', 1) + ' inside ' + _esc(j[1]); }).join('; ') +
            ': the annulus there is taken around the smaller pipe. The annulus loss, ECD and EMW read too low and the fracture check too good. Use "Take the strings from the schematic".';
    }

    // ── what was taken from the well schematic (6.1) ───────────────────────────────────────────────────────────────
    // the record, or null when there is none or it is not one this card wrote
    function _rec() {
        var t = _str('circ_schem'), k = null;
        function list(a, w, max, free) { return Array.isArray(a) && a.length <= max && a.every(function (g) { return Array.isArray(g) && g.length === w && g.every(function (v, i) { return _fin(v) || (free && free.indexOf(i) !== -1 && v === null); }); }); }
        if (!t || t.length > 6000) return null;
        try { k = JSON.parse(t); } catch (e) { return null; }
        if (!k || k.v !== 1 || typeof k.h !== 'string' || typeof k.n !== 'string' || ['', 'in', 'host'].indexOf(k.flow) === -1) return null;
        if (!list(k.tub, 4, 200) || !k.tub.length || !list(k.inn, 4, 200, [2, 3]) || !list(k.cas, 3, 200) || !list(k.sec, 3, NROW, [0, 1, 2]) || (k.hol !== null && !list(k.hol, 2, NROW, [0, 1]))) return null;
        if (!Array.isArray(k.inj) || !k.inj.every(function (g) { return Array.isArray(g) && g.length === 4 && typeof g[0] === 'string' && (g[1] === null || _fin(g[1])) && _fin(g[2]) && _fin(g[3]); })) return null;
        if (k.sv !== null && !(list(k.sv, 2, 60) && k.sv.length >= 2 && k.sv.every(function (p, i) { return !i || p[0] > k.sv[i - 1][0]; }))) return null;
        if (k.to !== undefined && !(_fin(k.to) && k.to > 0)) return null;
        if (k.obs !== undefined && !(Array.isArray(k.obs) && k.obs.length <= 40 && k.obs.every(function (g) { return Array.isArray(g) && g.length === 2 && _fin(g[0]) && ['p', 'c', 'i'].indexOf(g[1]) !== -1; }))) return null;
        return k;
    }
    function _keep(k) { var e = _byId('circ_schem'); if (e) e.value = k ? JSON.stringify(k) : ''; }
    function _edited(k) { return !_same(_secKey(), k.sec); }
    function _asks(k) { return k.inn.length > 0 && k.flow === '' && !_edited(k); }
    // was the schematic or its survey changed since: '' | the sentence
    function _changed(k) {
        var S = G.WTS_schem, T = G.WTS_schem_take, M = null, p;
        try { M = S && S.store ? S.store.read() : null; p = T.path(M, { flow: 'host' }); } catch (e) { p = null; }
        return p && p.ok && p.hash && p.hash === k.h ? '' : 'The well schematic or its survey was changed since the strings were taken: take them again.';
    }
    // the rows of the card for one way of the flow: {ok, str:[{from, to, id_in, od_in}], hole:[{to, id}], gap, end, vol, ann | null}
    function _lay(k, flow) {
        var T = G.WTS_schem_take, obj = function (g) { return { from: g[0], to: g[1], id_in: g[2], od_in: g[3], name: 'The string inside the tubing' }; };
        var tub = k.tub.map(obj), t = flow === 'in' ? T.through({ ok: true, tubing: tub, inner: k.inn.map(obj) }) : { ok: true, rows: T.merge(tub) };
        if (!t.ok) return t;
        var str = t.rows, end = str[str.length - 1].to, hole = [], gap = null, at = 0, ann = 0;
        k.cas.forEach(function (c) {
            var a = Math.max(0, c[0]), b = Math.min(c[1], end); if (!(b > a)) return;
            if (a - at > 0.01) gap = gap ? [gap[0], a] : [at, a];
            var l = hole[hole.length - 1]; if (l && Math.abs(l.id - c[2]) <= 0.0005) l.to = b; else hole.push({ to: b, id: c[2] });
            str.forEach(function (g) { var L = Math.min(b, g.to) - Math.max(a, g.from); if (L > 0) ann += (c[2] * c[2] - g.od_in * g.od_in) / 1029.4 * L; });
            at = b;
        });
        if (end - at > 0.01) gap = gap ? [gap[0], end] : [at, end];
        return { ok: true, str: str, hole: hole, gap: gap, end: end, vol: T.volume(str), ann: gap ? null : ann };
    }
    function _tooMany(z, what) {
        return what + ' has ' + z.str.length + ' string sections and the card holds ' + NROW + ': nothing was taken. Worked out from all of them: string volume ' + _u(z.vol, 'volume', 2, 'bbl', 3) +
            ', annulus volume ' + (z.ann === null ? 'not known (no casing around a part of it)' : _u(z.ann, 'volume', 2, 'bbl', 3)) + '.';
    }
    var OLD_APP = 'Release 6.0 and older show only the first three sections.';
    function _putStr(z) {
        for (var i = 1; i <= NROW; i++) {
            var g = z.str[i - 1], p = 'circ_s' + i, ts = _byId(p + '_tub'); if (ts) ts.value = '';
            _setVal(p + '_md', g ? _rnd(g.to, 1e3) : ''); _setVal(p + '_id', g ? _rnd(g.id_in, 1e4) : ''); _setVal(p + '_od', g ? _rnd(g.od_in, 1e4) : ''); _setVal(p + '_rough', '');
        }
    }
    function _rnd(v, k) { return Math.round(v * k) / k; }
    // → the hole rows were written; notes takes the reason when they were not
    function _putHole(z, notes) {
        if (z.gap) { notes.push('The schematic has no casing of known size around the string between ' + _u(z.gap[0], 'length', 0, 'ft', 1) + ' and ' + _u(z.gap[1], 'length', 0, 'ft', 1) + ' MD: enter the hole / casing sections yourself (they were left as they were).'); return false; }
        if (z.hole.length > NROW) { notes.push('The schematic has ' + z.hole.length + ' casing sections around the string; only ' + NROW + ' fit on the card, so the hole / casing sections were left as they were.'); return false; }
        for (var i = 1; i <= NROW; i++) {
            var g = z.hole[i - 1], p = 'circ_h' + i, cs = _byId(p + '_cas'); if (cs) cs.value = '';
            _setVal(p + '_md', g ? _rnd(g.to, 1e3) : ''); _setVal(p + '_id', g ? _rnd(g.id, 1e4) : ''); _setVal(p + '_rough', '');
        }
        return true;
    }
    function _roughs(p) { var a = []; for (var i = 1; i <= NROW; i++) { var v = _num(p + i + '_rough'); if (_fin(v) && Math.abs(v - 0.0018) > 1e-9) a.push(v); } return a; }
    function _roughSaid(a) { return 'The roughness typed before (' + a.map(function (v) { return _u(v, 'lengthSmall', 5, 'in', 4); }).join(', ') + ') is not kept: the schematic holds none, and a blank field is ' + _u(0.0018, 'lengthSmall', 4, 'in', 4) + '.'; }
    // the TVD at a depth from the taken survey, or null
    function _svAt(k, end) {
        var i, a = k.sv, t = null;
        if (a) for (i = 1; i < a.length && t === null; i++) if (end <= a[i][0] + 1e-6) t = a[i - 1][1] + (end - a[i - 1][0]) / (a[i][0] - a[i - 1][0]) * (a[i][1] - a[i - 1][1]);
        return t === null ? null : _rnd(t, 10);
    }
    // the TVD of the string end; without a survey the field is emptied and asked for, never filled with the MD
    function _putTvd(k, end) { var t = _svAt(k, end); _setVal('circ_tvd', t === null ? '' : t); return t; }
    function _takeSchem() {
        var S = G.WTS_schem, T = G.WTS_schem_take, M = null, p;
        if (!S || !S.store || !T || typeof T.path !== 'function') { _msg(_warn('The well schematic engine is not loaded.')); return { ok: false, code: 'MISSING_ENGINE' }; }
        try { M = S.store.read(); } catch (e) { M = null; }
        if (!M) { _msg(_warn('There is no well schematic for this well, or it could not be read: nothing was taken.')); return { ok: false, code: 'NO_SCHEMATIC' }; }
        p = T.path(M, { flow: 'host' });
        if (!p.ok) { _msg(_warn('Nothing was taken. ' + _esc(p.text))); return { ok: false, code: p.code }; }
        var four = function (g) { return [_rnd(g.from, 1e3), _rnd(g.to, 1e3), g.id_in, g.od_in]; };
        var k = { v: 1, h: p.hash, n: p.name, tub: T.merge(p.tubing).map(four), inn: p.inner.map(four), cas: [], inj: p.inject.map(function (x) { return [x.name, x.od_in, x.top_ft, x.bot_ft]; }), sv: p.survey, flow: p.inner.length ? '' : 'host', sec: [], hol: null };
        var low = Math.max(p.end.tubing, p.end.inner || 0), obs = p.packers.filter(function (x) { return x.set; }).map(function (x) { return [_rnd(x.md, 1e3), 'p']; }).concat(p.closed.map(function (x) { return [_rnd(x.md, 1e3), x.inner ? 'i' : 'c']; }));
        if (p.survey && _fin(p.surveyTo) && low > p.surveyTo + 0.5) k.to = _rnd(p.surveyTo, 1e3);
        if (obs.length) k.obs = obs.slice(0, 40);
        p.casing.forEach(function (c) { if (c.from < low) k.cas.push([_rnd(c.from, 1e3), _rnd(Math.min(c.to, low), 1e3), c.id_in]); });
        var z = _lay(k, 'host'), n = p.inner.length ? _lay(k, 'in') : null, notes = p.said.map(_esc), flag = _byId('circ_inner'), src = _byId('circ_tvdsrc'), fl = _byId('circ_flow');
        if (z.str.length > NROW) { _msg(_warn(_tooMany(z, 'The tubing')) + (n && n.ok ? _warn('Through the string inside it: string volume ' + _u(n.vol, 'volume', 2, 'bbl', 3) + '.') : '')); return { ok: false, code: 'TOO_MANY', string_bbl: z.vol, annulus_bbl: z.ann }; }
        if (JSON.stringify(k).length > 5400) { _msg(_warn('The strings of the schematic have too many sizes for this card: nothing was taken. String volume ' + _u(z.vol, 'volume', 2, 'bbl', 3) + '.')); return { ok: false, code: 'TOO_BIG', string_bbl: z.vol, annulus_bbl: z.ann }; }
        var ro = _roughs('circ_s'), rh = _roughs('circ_h');
        _putStr(z); var took = _putHole(z, notes);
        if (took) ro = ro.concat(rh);
        if (ro.length) notes.push(_roughSaid(ro));
        var kept = notes.length;      // these stay on the page when the flow is chosen
        if (z.str.length > NOLD || (took && z.hole.length > NOLD)) notes.push(OLD_APP);
        k.sec = _secKey(); k.hol = took ? _holKey() : null; _keep(k);
        if (flag) flag.value = k.inn.length ? _innerKey(k) : '';
        if (fl) fl.value = k.flow === 'host' ? '' : k.flow;
        _putTvd(k, z.end); if (src) src.value = k.sv ? 'schem' : 'linear';
        _msg('<div style="font-size:12px;color:var(--text2)">Taken from the well schematic: ' + z.str.length + ' string section(s) to ' + _u(z.end, 'length', 0, 'ft', 1) + ' MD' + (took ? ', ' + z.hole.length + ' hole / casing section(s)' : '') +
            (k.sv ? '; MD to TVD by its survey' : '') + '. Tubing volume ' + _u(z.vol, 'volume', 2, 'bbl', 3) + ', with the tools counted as pipe.</div><div data-circ-take="1">' + notes.slice(0, kept).map(_warn).join('') + '</div>' + notes.slice(kept).map(_warn).join(''));
        G.calcCirc(); if (_done('circ_sres')) G.calcCircSurge();
        return { ok: true, strings: z.str.length, hole: took ? z.hole.length : 0, flow: k.flow, survey: !!k.sv, notes: notes };
    }
    // what circ_inner holds for the tubing alone; also before the choice, so that release 6.0, which does not ask, says its sentence
    function _innerKey(k) { return JSON.stringify({ inner: k.inn.map(function (g) { return [g[3], g[1]]; }), sec: k.sec }); }
    // the choice "Flow with the string inside". A reload fires the change event too: then the choice is the one of the record and nothing is done
    function _pickFlow() {
        var k = _rec(), fl = _byId('circ_flow'), flag = _byId('circ_inner'), f = _str('circ_flow'), notes = [], z;
        if (!k || !k.inn.length || !fl || f === k.flow) return;
        if (_edited(k) || !f) { fl.value = k.flow; return; }      // a choice that was made is changed, not taken back
        z = _lay(k, f);
        if (!z.ok || z.str.length > NROW) { fl.value = k.flow; _msgFlow(_warn(z.ok ? _tooMany(z, 'The way through the string inside') : _esc(z.text))); return; }
        var was = k.sec.reduce(function (a, r) { return _fin(r[0]) ? r[0] : a; }, 0), moved = Math.abs(was - z.end) > 0.02, ro = _roughs('circ_s');
        _putStr(z); if (ro.length) notes.push(_roughSaid(ro));
        if (moved && k.hol && _same(_holKey(), k.hol)) k.hol = _putHole(z, notes) ? _holKey() : null;
        else if (moved) notes.push('The string ends at another depth now and the hole / casing sections were left as they were: check them.');
        if (moved) {
            // a TVD that is not the one of the taken survey was typed or confirmed for the old end: it is named before it goes
            var had = _num('circ_tvd'), old = _svAt(k, was), own = _fin(had) && (old === null || Math.abs(had - old) > 0.1), t = _putTvd(k, z.end);
            if (own) notes.push('The string bottom TVD of ' + _u(had, 'length', 0, 'ft', 1) + ' was for the string end at ' + _u(was, 'length', 0, 'ft', 1) + ' MD. The string ends at ' + _u(z.end, 'length', 0, 'ft', 1) + ' MD now: ' +
                (t === null ? 'enter the TVD again.' : 'it is replaced by ' + _u(t, 'length', 0, 'ft', 1) + ' from the survey of the well schematic.'));
        }
        if (z.str.length > NOLD) notes.push(OLD_APP);
        k.flow = f; k.sec = _secKey(); _keep(k);
        if (flag) flag.value = f === 'in' ? '' : _innerKey(k);
        _msgFlow(notes.map(_warn).join(''));
    }
    function _vertical() {
        var k = _rec(), md = _key('circ_s', ['md']).reduce(function (a, r) { return _fin(r[0]) ? r[0] : a; }, NaN);
        if (!k || k.sv || !_fin(md)) return;
        _setVal('circ_tvd', md); G.calcCirc(); if (_done('circ_sres')) G.calcCircSurge();
    }
    // why nothing may be calculated yet: [] | the sentences. [] for every card on which nothing was taken from a schematic
    function _stop(sp) {
        var out = [], k = _rec(), raw = _str('circ_schem') !== '';
        if (raw && !k) return ['What was taken from the well schematic cannot be read any more: take the strings again.'];
        if (k && _asks(k)) out.push('A string stands inside the tubing: choose "Flow with the string inside" above.');
        if ((raw || sp.tvdSrc === 'schem') && !sp.survey && !_fin(_num('circ_tvd'))) out.push('The string bottom TVD is not known' + (sp.tvdSrc === 'model' ? ': the Well Performance well model has no usable survey. Enter the TVD, or choose another MD to TVD.' : k && !k.sv ? ': the well schematic has no survey. Enter the TVD, or say that the well is vertical.' : ': enter it.'));
        if (sp.tvdSrc === 'schem' && k && k.sv && sp.md_ft > k.sv[k.sv.length - 1][0] + 0.02) out.push('The string now ends below the survey that was taken from the schematic (to ' + _u(k.sv[k.sv.length - 1][0], 'length', 0, 'ft', 1) + ' MD): take the strings again, or choose another MD to TVD.');
        return out;
    }
    function _forget(what) { if (G.WTS_state && G.WTS_state.hydraulics) G.WTS_state.hydraulics[what] = null; }
    // for the results: where the sections come from, and the injection strings that were left out
    function _origin(k) { return 'Well schematic "' + _esc(k.n) + '"' + (_edited(k) ? ', edited' : ''); }
    function _injSaid(k) {
        return _edited(k) ? [] : k.inj.map(function (x) {
            return 'The injection string ' + _esc(x[0]) + ' (' + _u(x[2], 'length', 0, 'ft', 1) + ' to ' + _u(x[3], 'length', 0, 'ft', 1) + ' MD) is not taken: ' + (x[1] ? 'it takes up ' + _u(x[1] * x[1] * (x[3] - x[2]) / 1029.4, 'volume', 2, 'bbl', 3) + ' of the tubing volume, and the pump pressure is higher with it.' : 'it has no OD entered. The pump pressure is higher with it.');
        });
    }
    // for the results of both tabs: what the numbers take from somewhere else than the drawing, or against it. They come from the record, so that they are there after
    // the choice of the flow and after a reload, and stand in the report
    function _takenSaid(k, sp) {
        var out = [], ft = function (v) { return _u(v, 'length', 0, 'ft', 1); }, z, at, t, one = function (c, what) {
            var a = (k.obs || []).filter(function (g) { return g[1] === c && g[0] < sp.md_ft - 0.02; }).map(function (g) { return g[0]; });
            return a.length ? [what + ' at ' + a.slice(0, 3).map(ft).join(', ') + ' MD' + (a.length > 3 ? ' and ' + (a.length - 3) + ' more' : '')] : [];
        };
        if (k.hol === null) {
            z = _lay(k, k.flow === 'in' ? 'in' : 'host');
            out.push('The hole / casing sections are those of this card, not of the well schematic' + (z.ok && z.gap ? ' (no casing of known size between ' + ft(z.gap[0]) + ' and ' + ft(z.gap[1]) + ' MD)' : '') + ': check them.');
        }
        if (k.to !== undefined && k.sv && sp.md_ft > k.to + 0.5) {
            at = _svAt(k, sp.md_ft); t = _num('circ_tvd');
            if (sp.tvdSrc === 'schem' || (sp.tvdSrc === 'linear' && at !== null && _fin(t) && Math.abs(t - at) <= 0.1)) out.push('The survey of the well schematic ends at ' + ft(k.to) + ' MD: below it the TVD is worked out with its last direction carried on.');
        }
        // one sentence each: the report takes lines under 300 characters
        one('p', 'a set packer').concat(one('c', 'a plug, check valve or closed valve in the tubing'), k.flow === 'in' ? one('i', 'a plug, check valve or closed valve in the string inside') : []).forEach(function (t) {
            out.push('The well schematic shows ' + t + '. These numbers are for a way that is open past it.');
        });
        return out;
    }
    function _holOrigin(k) { return k.hol === null ? 'this card, not the well schematic' : 'Well schematic "' + _esc(k.n) + '"' + (_same(_holKey(), k.hol) ? '' : ', edited'); }
    // rows 4 and 5, the question and the source line
    function _schemUi() {
        var root = _byId('circ_root'), k = _rec(), box = _byId('circ_flow_box'), line = _byId('circ_src'), h = '';
        if (!root) return;
        ['s', 'h'].forEach(function (c) {
            for (var used = false, i = NROW; i > NOLD; i--) {
                used = used || ['md', 'id'].concat(c === 's' ? ['od'] : []).some(function (f) { return _fin(_num('circ_' + c + i + '_' + f)); });
                if (used) _fillList(root, c, i);
                _show(root.querySelector('[data-circ-row="' + c + i + '"]'), used);
            }
        });
        _show(box, !!(k && k.inn.length && !_edited(k)));
        if (!line) return;
        if (k) {
            var ch = _changed(k), md = _key('circ_s', ['md']).reduce(function (a, r) { return _fin(r[0]) ? r[0] : a; }, NaN);
            h = '<div style="font-size:12px;color:var(--text2);margin-top:6px">Source: ' + _origin(k) + '.</div>';
            if (ch) h += _warn(ch) + '<div class="btn-row"><button type="button" class="btn btn-secondary" id="circ_again">Take the strings again</button></div>';
            if (!k.sv && _str('circ_tvdsrc') !== 'model' && !_fin(_num('circ_tvd')) && _fin(md)) h += _warn('The well schematic has no survey. Is the well vertical to ' + _u(md, 'length', 0, 'ft', 1) + '? If not, enter the string bottom TVD above.') +
                '<div class="btn-row"><button type="button" class="btn btn-secondary" id="circ_vert">Yes, vertical to ' + _u(md, 'length', 0, 'ft', 1) + '</button></div>';
        }
        line.innerHTML = h;
    }
    function _show(el, on) {
        if (!el) return;
        el.style.display = on ? '' : 'none';
        if (el.classList) { if (on) el.classList.remove('rp-skip'); else el.classList.add('rp-skip'); }
    }

    // ── ① circulate ────────────────────────────────────────────────────────────────────────────────────────────────
    function _drawProfile(r) {
        var cv = _byId('circ_chart');
        var draw = (typeof drawLineChart === 'function') ? drawLineChart : (typeof G.drawLineChart === 'function' ? G.drawLineChart : null); // eslint-disable-line no-undef
        if (!cv || !draw || !cv.getContext) return;
        var U = G.WTS_units, met = _metric();
        var cx = function (v, cat) { return met && U && U.convertCategory ? U.convertCategory(v, cat, 'imperial', 'metric') : v; };
        var data = r.profile.map(function (p) { return { x: cx(p.md, 'length'), y: cx(p.ecd, 'densityLiquid') }; });
        var ds = [{ label: 'Annulus ECD (without back pressure)', color: '#f0883e', data: data }];
        if (r.frac_ppg) ds.push({ label: 'Fracture EMW', color: '#f85149', dash: [6, 4], data: [{ x: data[0].x, y: cx(r.frac_ppg, 'densityLiquid') }, { x: data[data.length - 1].x, y: cx(r.frac_ppg, 'densityLiquid') }] });
        try { draw(cv, ds, { xLabel: 'MD (' + (met ? 'm' : 'ft') + ')', yLabel: 'Annulus ECD (' + (met ? 'kg/L' : 'ppg') + ')', yDec: 3, xDec: 0 }); } catch (e) {}
    }
    function _calcCirc() {
        var res = _byId('circ_res'); if (!res) return null;
        var H = _H();
        if (!H) { res.innerHTML = _warn('The hydraulics engine is not loaded.'); return null; }
        var sp = _spec(), rs = _rheoSpec(), R = H.rheo(rs.spec), k = _rec(), no = _stop(sp);
        _schemUi();
        if (no.length) { _errs('circ_res', no); _forget('circulate'); return null; }
        if (!R.ok) { _errs('circ_res', R.errors); return null; }
        sp.rheo = R;
        var r = H.circulate(sp);
        if (!r.ok) { _errs('circ_res', r.errors); return r; }
        var v = '', inn = _innerSaid();
        if (inn) v += _warn(inn);
        if (_stungSaid()) v += _warn(_stungSaid());
        if (k) {
            _takenSaid(k, sp).forEach(function (t) { v += _warn(t); });
            _injSaid(k).forEach(function (t) { v += _warn(t); });
            if (_edited(k) && (k.inn.length || k.inj.length)) v += _warn('The string sections were edited after they were taken: the numbers are for the sections as typed, and what stands inside the tubing on the schematic is not in them.');
            if (_changed(k)) v += _warn(_changed(k));
        }
        if (rs.warn) v += _warn(rs.warn);
        if (sp.surveyMissing && sp.tvdSrc === 'schem') v += _warn('No survey was taken from the well schematic: MD to TVD is linear to the TVD above.');
        else if (sp.surveyMissing) v += _warn('The Well Performance well model has no usable survey: MD to TVD is linear to the TVD above.');
        if (r.fracOk === true) v += _pass('EMW at bottom incl. back pressure ' + _den(r.emwBottom_ppg) + ' is at or below the fracture EMW ' + _den(r.frac_ppg) + '.');
        else if (r.fracOk === false) v += _bad('EMW at bottom incl. back pressure ' + _den(r.emwBottom_ppg) + ' is above the fracture EMW ' + _den(r.frac_ppg) + '.');
        var turbAnn = r.sections.some(function (x) { return x.kind === 'annulus' && x.regime !== 'laminar'; });
        if (R.model !== 'newtonian' && turbAnn) v += _warn('Turbulent annulus flow with a rheology model: the result is below the Newtonian rule (smooth-wall fit), so the ECD and fracture margin read low.');
        var cmp = '';
        if (R.model !== 'newtonian' && turbAnn && rs.spec.readings) {   // the same fluid's Newtonian fit, side by side (plan §5.3.12)
            var fit = H.fitReadings(rs.spec.readings), sp2 = Object.assign({}, sp, { rheo: H.rheo({ model: 'newtonian', mu_cp: fit.newtonian.mu_cp }) }), r2 = H.circulate(sp2);
            if (r2.ok) cmp = _row('ECD with the same fluid\'s Newtonian fit (' + _fmt(fit.newtonian.mu_cp, 1) + ' cp)', _den(r2.ecd_ppg));
        }
        var rows = r.sections.map(function (x) {
            var dia = x.kind === 'string' ? _u(x.d_in, 'lengthSmall', 3, 'in', 1) : _u(x.d2_in, 'lengthSmall', 3, 'in', 1) + ' × ' + _u(x.d1_in, 'lengthSmall', 3, 'in', 1);
            return [x.kind === 'string' ? 'String' : 'Annulus', _u(x.md0, 'length', 0, 'ft', 1) + ' – ' + _u(x.md1, 'length', 0, 'ft', 1), dia,
                _u(x.v, 'velocity', 2, 'ft/s', 2), _fmt(x.nre, 0), x.regime, _p(x.dp)];
        });
        var mode = r.mode === 'forward' ? 'forward' : 'reverse';
        res.innerHTML = v +
            '<div class="rbox"><div class="rbox-title">Circulation, ' + mode + '</div>' +
            _row('Circulation rate', _u(sp.q_gpm, 'liquidRateSmall', 1, 'gpm', 0)) +
            _row('Pump pressure', _p(r.pump_psi)) +
            _row('Bottom-hole pressure', _p(r.bhp_psi)) +
            _row('ECD at the string bottom (without back pressure)', _den(r.ecd_ppg)) +
            _row('EMW at bottom incl. back pressure', _den(r.emwBottom_ppg)) + cmp +
            _row('Δp string', _p(r.dpString)) + _row('Δp annulus', _p(r.dpAnnulus)) +
            _row('Surface-line + tool Δp', _p(r.surface_psi + r.tools_psi)) + _row('Back pressure', _p(r.back_psi)) +
            _row('String bottom MD / TVD', _u(r.md_ft, 'length', 0, 'ft', 1) + ' / ' + _u(r.tvd_ft, 'length', 0, 'ft', 1)) +
            (k ? _row('String sections from', _origin(k)) + _row('Hole / casing sections from', _holOrigin(k)) + (k.inn.length && !_edited(k) ? _row('Flow', k.flow === 'in' ? 'through the string inside, the space around it is shut' : 'the tubing alone') : '') : '') +
            _tbl(['Section', 'MD', 'Diameter', 'Velocity', 'Re', 'Regime', 'Δp'], rows) +
            '<div class="chart-wrap"><canvas id="circ_chart" width="640" height="260" style="max-width:100%"></canvas></div>' +
            '</div>' +
            '<div class="rbox"><div class="rbox-title">Volumes &amp; bottoms-up</div>' +
            _row('String volume', _u(r.bottomsUp.string_bbl, 'volume', 2, 'bbl', 3)) +
            _row('Annulus volume', _u(r.bottomsUp.annulus_bbl, 'volume', 2, 'bbl', 3)) +
            _row('Bottoms-up, forward (annulus)', _fmt(r.bottomsUp.fwd_min, 1) + ' min') +
            _row('Bottoms-up, reverse (string)', _fmt(r.bottomsUp.rev_min, 1) + ' min') +
            '<div class="btn-row rp-skip"><button type="button" class="btn btn-secondary" id="circ_usevol">Use the string volume above (Tubing Volume)</button></div>' +
            '</div>' +
            _note('Fluid: ' + rs.name + '. ' + LABEL + '. Pressures are gauge. Forward: BHP = back pressure + 0.052·ρ·TVD + Δp annulus; reverse: + Δp string. ' +
                'ECD = (BHP − back pressure)/(0.052·TVD); the fracture verdict uses the EMW incl. back pressure. Newtonian: Fanning / Colebrook in the string ' +
                '(the Well Kill method) and the annulus rule 757 / 21.1 on 0.816·(d2 − d1); rheology models: exact laminar flow and a smooth-wall turbulent fit ' +
                '(roughness ignored). Switching between Newtonian and a rheology model changes the turbulent annulus correlation. No tool-joint, eccentricity or ' +
                'temperature effects; MD to TVD ' + (sp.surveyMissing || (sp.tvdSrc !== 'model' && sp.tvdSrc !== 'schem') ? 'linear' : (sp.tvdSrc === 'schem' ? 'by the survey of the well schematic' : 'by the well model survey')) + '.');
        res.setAttribute('data-done', '1');
        _drawProfile(r);
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.hydraulics = G.WTS_state.hydraulics || {};
        G.WTS_state.hydraulics.circulate = r;
        G.WTS_state.hydraulics.ts = Date.now();
        return r;
    }

    // ── ② trip ─────────────────────────────────────────────────────────────────────────────────────────────────────
    function _calcSurge() {
        var res = _byId('circ_sres'); if (!res) return null;
        var H = _H();
        if (!H) { res.innerHTML = _warn('The hydraulics engine is not loaded.'); return null; }
        var sp = _spec(), rs = _rheoSpec(), R = H.rheo(rs.spec), k = _rec(), no = _stop(sp);
        if (no.length) { _errs('circ_sres', no); _forget('surge'); return null; }
        if (!R.ok) { _errs('circ_sres', R.errors); return null; }
        // the annulus sections of the circulation geometry (same rule as circulate)
        var c = H.circulate(Object.assign({}, sp, { q_gpm: 1, rheo: R }));
        if (!c.ok) { _errs('circ_sres', c.errors); return c; }
        var end = _str('circ_end') === 'open' ? 'open' : 'closed';
        var secs = c.sections.filter(function (x) { return x.kind === 'annulus'; }).map(function (x) {
            var st = sp.string.filter(function (s) { return s.md0 <= x.md0 + 1e-9 && s.md1 >= x.md1 - 1e-9; })[0];
            return { d2_in: x.d2_in, d1_in: x.d1_in, di_in: st ? st.d_in : null, L_ft: x.md1 - x.md0 };
        });
        var kc = _num('circ_kc'), pore = _num('circ_pore'), fr = _num('circ_tfrac');
        var r = H.surgeSwab({ vp_ftmin: _num('circ_vp'), end: end, kc: _fin(kc) ? kc : undefined, sections: secs, tvd_ft: c.tvd_ft, rho_ppg: sp.rho_ppg,
            back_psi: sp.back_psi, rheo: R, pore_ppg: _fin(pore) ? pore : undefined, frac_ppg: _fin(fr) ? fr : undefined });
        if (!r.ok) { _errs('circ_sres', r.errors); return r; }
        var v = '';
        if (rs.warn) v += _warn(rs.warn);
        if (_stungSaid()) v += _warn(_stungSaid());
        if (k) _takenSaid(k, sp).forEach(function (t) { v += _warn(t); });
        if (k && _changed(k)) v += _warn(_changed(k));
        if (r.swabOk === true) v += _pass('Swab EMW ' + _den(r.swabEmw) + ' stays at or above the pore-pressure EMW ' + _den(r.pore_ppg) + '.');
        else if (r.swabOk === false) v += _bad('Swab EMW ' + _den(r.swabEmw) + ' is below the pore-pressure EMW ' + _den(r.pore_ppg) + ': trip slower.');
        if (r.surgeOk === true) v += _pass('Surge EMW ' + _den(r.surgeEmw) + ' stays at or below the fracture EMW ' + _den(r.frac_ppg) + '.');
        else if (r.surgeOk === false) v += _bad('Surge EMW ' + _den(r.surgeEmw) + ' is above the fracture EMW ' + _den(r.frac_ppg) + ': trip slower.');
        var lim = function (x) { return x == null ? 'above ' + _u(1000, 'tripSpeed', 0, 'ft/min', 0) : _u(x, 'tripSpeed', 1, 'ft/min', 1); };
        res.innerHTML = v +
            '<div class="rbox"><div class="rbox-title">Surge / swab, ' + (end === 'open' ? 'open end' : 'closed end') + '</div>' +
            _row('Trip speed', _u(r.vp, 'tripSpeed', 1, 'ft/min', 1)) +
            (k && k.inn.length && !_edited(k) ? _row('String that moves', k.flow === 'in' ? 'the tubing, together with the string inside it' : 'the tubing alone, without the string inside it') : '') +
            _row('Annular velocity at the bottom section', _u(r.vae, 'velocity', 3, 'ft/s', 3)) +
            _row('Annulus Δp', _p(r.dp)) +
            _row('Surge EMW (incl. back pressure)', _den(r.surgeEmw)) +
            _row('Swab EMW', _den(r.swabEmw)) +
            (r.pore_ppg != null ? _row('Maximum trip speed, swab', lim(r.vMaxSwab)) : '') +
            (r.frac_ppg != null ? _row('Maximum trip speed, surge', lim(r.vMaxSurge)) : '') +
            _tbl(['Trip speed', 'Δp', 'Surge EMW', 'Swab EMW'], r.table.map(function (x) { return [_u(x.vp, 'tripSpeed', 0, 'ft/min', 1), _p(x.dp), _den(x.surgeEmw), _den(x.swabEmw)]; })) +
            '</div>' +
            _note('Fluid: ' + rs.name + '. ' + LABEL + '. Annular velocity v = (trip speed / 60)·(displaced area / annulus area + K_c); K_c ' + _fmt(r.kc, 2) +
                ' and the open-end rule (flow into the string ignored) are ASSUMED. Surge EMW = ρ + (Δp + back pressure)/(0.052·TVD); swab EMW = ρ − Δp/(0.052·TVD). ' +
                'Steady flow only (no pressure waves, gel breaking or heave).');
        res.setAttribute('data-done', '1');
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.hydraulics = G.WTS_state.hydraulics || {};
        G.WTS_state.hydraulics.surge = r;
        G.WTS_state.hydraulics.ts = Date.now();
        return r;
    }

    // ── take from the well model ───────────────────────────────────────────────────────────────────────────────────
    function _msg(html) { var m = _byId('circ_msg'); if (m) m.innerHTML = html; }
    // the message of the choice of the flow: what the button said of the take stays above it
    function _msgFlow(html) { var m = _byId('circ_msg'), t = m && m.querySelector ? m.querySelector('[data-circ-take]') : null; _msg((t ? '<div data-circ-take="1">' + t.innerHTML + '</div>' : '') + html); }
    function _take() {
        var WM = G.WTS_wp_model, WW = G.WTS_wp_well;
        if (!WM || typeof WM.read !== 'function' || !WW || typeof WW.build !== 'function') { _msg(_warn('The Well Performance engines are not loaded.')); return { ok: false, code: 'MISSING_ENGINE' }; }
        var M, W;
        try { M = WM.read(); W = WW.build(M.well); } catch (e) { _msg(_warn('The Well Performance well model could not be read.')); return { ok: false, code: 'READ' }; }
        var strings = (M.well && Array.isArray(M.well.strings)) ? M.well.strings : [];
        // a string inside the tubing is no section of the tubing (WTS_wp_well.innerTubing; [] for every other well): it is left out and said
        var inn = typeof WW.innerTubing === 'function' ? WW.innerTubing(strings) : [];
        var tub = strings.filter(function (s, i) { return s && s.kind === 'tubing' && inn.indexOf(i) === -1 && _fin(s.botMd) && _fin(s.id) && _fin(s.od); }).sort(function (a, b) { return (a.topMd || 0) - (b.topMd || 0); });
        if (!tub.length) { _msg(_warn('The Well Performance well model has no tubing string: nothing was taken.')); return { ok: false, code: 'NO_TUBING' }; }
        var notes = [], flag = _byId('circ_inner');
        if (tub.length > NROW) { notes.push('The well model has ' + tub.length + ' tubing sections; the first ' + NROW + ' were taken.'); tub = tub.slice(0, NROW); }
        var bot = tub[tub.length - 1].botMd;
        // casing / liner (innermost) around the string from the surface to its bottom
        var cas = strings.filter(function (s) { return s && (s.kind === 'casing' || s.kind === 'liner') && _fin(s.topMd) && _fin(s.botMd) && _fin(s.id); });
        var cut = [0, bot]; cas.forEach(function (s) { [s.topMd, s.botMd].forEach(function (z) { if (z > 0 && z < bot) cut.push(z); }); });
        cut = cut.sort(function (a, b) { return a - b; }).filter(function (z, i, a) { return !i || z - a[i - 1] > 1e-6; });
        var hole = [], gap = null;
        for (var k = 0; k < cut.length - 1; k++) {
            var mid = 0.5 * (cut[k] + cut[k + 1]), c = cas.filter(function (s) { return s.topMd <= mid && s.botMd >= mid; }).sort(function (a, b) { return a.id - b.id; })[0];
            if (!c) { if (!gap) gap = [cut[k], cut[k + 1]]; else gap[1] = cut[k + 1]; continue; }
            var last = hole[hole.length - 1];
            if (last && last.id === c.id && last.rough === c.rough) last.md = cut[k + 1]; else hole.push({ md: cut[k + 1], id: c.id, rough: c.rough });
        }
        // what was taken from the schematic before is replaced
        _keep(null); if (_byId('circ_flow')) _byId('circ_flow').value = '';
        for (var i = 1; i <= NROW; i++) {
            var t = tub[i - 1];
            var ts = _byId('circ_s' + i + '_tub'); if (ts) ts.value = '';
            _setVal('circ_s' + i + '_md', t ? t.botMd : ''); _setVal('circ_s' + i + '_id', t ? t.id : ''); _setVal('circ_s' + i + '_od', t ? t.od : '');
            _setVal('circ_s' + i + '_rough', t && _fin(t.rough) ? t.rough : '');
        }
        // said with the results, so that it comes back with the saved card and stands in the report
        var stung = _stungOf(tub), keep = { inner: inn.map(function (i) { return [strings[i].od, strings[i].botMd]; }), sec: _secKey() }; if (stung.length) keep.stung = stung;
        if (flag) flag.value = inn.length || stung.length ? JSON.stringify(keep) : '';
        var holeTaken = false;
        if (gap) notes.push('The well model has no casing around the tubing between ' + _u(gap[0], 'length', 0, 'ft', 1) + ' and ' + _u(gap[1], 'length', 0, 'ft', 1) + ' MD: enter the hole / casing sections yourself (they were left as they were).');
        else if (hole.length > NROW) notes.push('The well model has ' + hole.length + ' casing sections around the tubing; only ' + NROW + ' fit on the card, so the hole / casing sections were left as they were.');
        else {
            holeTaken = true;
            for (var j = 1; j <= NROW; j++) {
                var hh = hole[j - 1], cs = _byId('circ_h' + j + '_cas'); if (cs) cs.value = '';
                _setVal('circ_h' + j + '_md', hh ? hh.md : ''); _setVal('circ_h' + j + '_id', hh ? hh.id : ''); _setVal('circ_h' + j + '_rough', hh && _fin(hh.rough) ? hh.rough : '');
            }
        }
        if (tub.length > NOLD || (holeTaken && hole.length > NOLD)) notes.push(OLD_APP);
        var tvd = (W && W.ok !== false && typeof W.tvdAt === 'function') ? W.tvdAt(bot) : NaN;
        if (_fin(tvd)) _setVal('circ_tvd', Math.round(tvd * 10) / 10);
        var src = _byId('circ_tvdsrc'); if (src) src.value = 'model';
        _msg('<div style="font-size:12px;color:var(--text2)">Taken from the Well Performance well model: ' + tub.length + ' string section(s) to ' + _u(bot, 'length', 0, 'ft', 1) + ' MD' +
            (holeTaken ? ', ' + hole.length + ' hole / casing section(s)' : '') + '; MD to TVD by its survey.' + (stung.length || tub.length < 2 ? '' : ' A row there holds one pipe: take a completion that stands inside another one from the schematic.') + '</div>' + (stung.length ? _warn(_stungSaid()) : '') + notes.map(_warn).join(''));
        G.calcCirc();
        if (_innerSaid()) notes.unshift(_innerSaid());
        if (_stungSaid()) notes.unshift(_stungSaid());
        return { ok: true, strings: tub.length, hole: holeTaken ? hole.length : 0, tvd: tvd, notes: notes };
    }

    function _useVol() {
        var r = G.WTS_state && G.WTS_state.hydraulics && G.WTS_state.hydraulics.circulate, el = _byId('bu_vol');
        if (!r || !r.ok || !el) return false;
        _setVal('bu_vol', String(Math.round(r.bottomsUp.string_bbl * 100) / 100));
        if (typeof G.calcBottomsUp === 'function') G.calcBottomsUp();
        return true;
    }

    // ── view state ─────────────────────────────────────────────────────────────────────────────────────────────────
    function _isOpen() { var c = _byId('circ_on'); return !!(c && c.checked); }
    function _applyOpen() {
        var root = _byId('circ_root'), on = _isOpen(), b = _byId('circ_body'), cl = _byId('circ_closed');
        if (!root) return;
        if (root.classList) { if (on) root.classList.remove('rp-skip'); else root.classList.add('rp-skip'); }
        if (b) b.style.display = on ? '' : 'none';
        if (cl) cl.style.display = on ? 'none' : '';
    }
    function _tab(n) {
        [1, 2].forEach(function (k) {
            var b = _byId('circ_tab' + k), p = _byId('circ_t' + k);
            if (b && b.classList) { if (k === n) b.classList.add('active'); else b.classList.remove('active'); }
            if (p) p.style.display = k === n ? '' : 'none';
        });
    }
    function _fluidUi() {
        var f = _str('circ_fluid'), mu = _byId('circ_mu_box'), pv = _byId('circ_pv_box'), yp = _byId('circ_yp_box');
        var newt = f === 'newtonian' || (f.indexOf('f:') === 0 && !_fluids().some(function (x) { return 'f:' + x.id === f; }));
        if (mu) mu.style.display = newt ? '' : 'none';
        if (pv) pv.style.display = f === 'pvyp' ? '' : 'none';
        if (yp) yp.style.display = f === 'pvyp' ? '' : 'none';
    }
    function _fillSize(sel) {
        var m = /^circ_([sh])(\d)_(tub|cas)$/.exec(sel.id || ''), T = G.WTS_tubulars;
        if (!m || !T || !sel.value) return;
        var e = T.find(sel.value); if (!e) return;
        var p = 'circ_' + m[1] + m[2] + '_';
        _setVal(p + 'id', e.id);
        if (m[1] === 's') _setVal(p + 'od', e.od);
    }
    function _done(id) { var r = _byId(id); return !!(r && r.getAttribute && r.getAttribute('data-done') === '1'); }
    function _recalc() { if (!_isOpen()) return; G.calcCirc(); if (_done('circ_sres')) G.calcCircSurge(); }

    function _bind(root) {
        if (!root || !root.addEventListener) return;
        root.addEventListener('change', function (e) {
            var t = e && e.target, id = (t && t.id) || '';
            if (!/^circ_/.test(id)) return;
            if (id === 'circ_on') { _applyOpen(); if (_isOpen() && !_done('circ_res')) G.calcCirc(); return; }
            if (/^circ_[sh]\d_(tub|cas)$/.test(id)) _fillSize(t);
            if (id === 'circ_fluid') _fluidUi();
            if (id === 'circ_flow') _canon(_pickFlow);
            _canon(_schemUi);
            if (_done('circ_res') || _done('circ_sres')) _recalc();
        });
        root.addEventListener('click', function (e) {
            var t = e && e.target; if (!t) return;
            var b = (typeof t.closest === 'function') ? t.closest('button') : t;
            if (!b || !b.id) return;
            if (b.id === 'circ_tab1') _tab(1);
            else if (b.id === 'circ_tab2') { _tab(2); if (_isOpen() && !_done('circ_sres')) G.calcCircSurge(); }
            else if (b.id === 'circ_calc') G.calcCirc();
            else if (b.id === 'circ_scalc') G.calcCircSurge();
            else if (b.id === 'circ_take') _canon(_take);
            else if (b.id === 'circ_take_schem' || b.id === 'circ_again') _canon(_takeSchem);
            else if (b.id === 'circ_vert') _canon(_vertical);
            else if (b.id === 'circ_usevol') _useVol();
        });
    }

    // values to put on a freshly built card BEFORE its inputs are tagged (canonical imperial text, as the host restore stores it):
    // the card it replaces (a second mount) or, as the fallback for a restore that ran before the mount, the page's autosave record
    function _ctrls(root) { return root && root.querySelectorAll ? Array.prototype.slice.call(root.querySelectorAll('input[id],select[id],textarea[id]')) : []; }
    function _carry(old) {
        var f = {};
        if (old) {
            _canon(function () { _ctrls(old).forEach(function (el) { if (/^circ_/.test(el.id)) f[el.id] = (el.type === 'checkbox') ? !!el.checked : String(el.value); }); });
            return f;
        }
        try {
            var ls = G.localStorage, raw = ls ? ls.getItem('wts_page_bottomsup') : null, rec = raw ? JSON.parse(raw) : null;
            if (rec && rec.f && typeof rec.f === 'object') Object.keys(rec.f).forEach(function (k) { if (/^circ_/.test(k) && rec.f[k] != null && typeof rec.f[k] !== 'object') f[k] = rec.f[k]; });
        } catch (e) {}
        return f;
    }
    function _put(root, f) {
        _ctrls(root).forEach(function (el) {
            if (!Object.prototype.hasOwnProperty.call(f, el.id)) return;
            var v = f[el.id];
            if (el.type === 'checkbox') { el.checked = !!v; return; }
            if (el.tagName === 'SELECT') { var ok = Array.prototype.some.call(el.options, function (o) { return o.value === String(v); }); if (ok) el.value = String(v); return; }
            el.value = String(v);
        });
    }
    function mount(body) {
        if (!body || typeof document === 'undefined' || !document.createElement) return { ok: false, code: 'NO_BODY' };
        var old = _byId('circ_root'), carried = _carry(old);
        var root = document.createElement('div');
        root.id = 'circ_root';
        root.className = 'card rp-skip';
        root.setAttribute('style', 'margin-top:16px');
        root.innerHTML = _html();
        ['s', 'h'].forEach(function (c) { for (var i = NOLD + 1; i <= NROW; i++) if (carried['circ_' + c + i + (c === 's' ? '_tub' : '_cas')]) _fillList(root, c, i); });
        _put(root, carried);
        if (old && old.parentNode) old.parentNode.replaceChild(root, old);
        else body.appendChild(root);
        _tag(UNITS);
        _bind(root);
        _fluidUi();
        _canon(_schemUi);
        _applyOpen();
        if (_isOpen()) G.calcCirc();
        return { ok: true, restored: Object.keys(carried).length };
    }

    G.calcCirc = function () { return _canon(_calcCirc); };
    G.calcCircSurge = function () { return _canon(_calcSurge); };
    G.WTS_circUi = { VERSION: VERSION, mount: mount, calc: function () { return G.calcCirc(); }, surge: function () { return G.calcCircSurge(); },
        take: function () { return _canon(_take); }, takeSchem: function () { return _canon(_takeSchem); }, useVolume: _useVol, FLUIDS_KEY: FLUIDS_KEY };
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf(NAME); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('wts:unit-system-changed', function () { if (_byId('circ_root') && (_done('circ_res') || _done('circ_sres'))) _recalc(); });
    }
})();
