// =============================================================================
// WTS — 49-calc-integ-tsfui.js  (Round 9; helper module: no page in window.WTS_calcRegistry)
// -----------------------------------------------------------------------------
// Release 5.2, lane 5.2/L2 (docs/V5X-PLAN.md §5.2.4 WTS_integrity_ext, §5.2.5 tab ④): tab ④ "Test string" of the Well Integrity page
// as the page extension window.WTS_integrity_ext.tsf = {tabHtml(n), render(ctx), act(a, btn), change(el), notes(), csv(), reset()}.
// It sorts BEFORE the page file 49-calc-integrity.js, so WTS_integrity_ext is merge-created here (the page never replaces it).
//
// Page contract (5.2/L1 host): ctx = {model, box(name) → #ig_res_<name>, …}; render(ctx) recomputes from ctx.model (else WTS_wp_model.read())
// and fills ctx.box('tsf') (= #ig_res_tsf inside #ig_res, so the results reach the report); without a host box it fills #ig_tsf_res, the
// fallback container of tabHtml(4) (left empty when #ig_res_tsf exists). render returns {html}. The stored
// data are the 5.2 sub-keys `steps` and `annT` of wts_wellperf_model.integrity, written ONLY through WTS_integrity_page.write (the one
// sub-key writer, fixture STORAGE.write). The input cards carry data-no-persist (model-backed, like the 5.0 Well Performance card): they
// are refilled from the stored record in the display units on every render, so a unit switch never re-reads stale text.
// Buttons carry data-act: tsf-add, tsf-del (data-tsf-i), tsf-defaults, tsf-layers ("Use these U values on Well Performance": writes geo.layers
// of the well model on click only, O52-8). "Steps from the Test Data Sheet" is the page's own button (data-act steps, 5.2/L1, §5.2.8), which
// calls WTS_wp_integrity.steps.fromTestlog.
// The rate of a step is shown in the units of its basis: liquidRate for injection / stimulation and liquid wells, gasRateSmall for gas wells.
// Result boxes (frozen titles, §5.2.5): "Test-string movement", "Packer forces", "Space-out", "Annulus temperatures".
// Units: pressures pressureG, temperatures temperature / tempDiff, gradients pressureGradient, k thermalConductivity, U heatTransferCoef
// (never heatTransfer), movement lengthSmall, seal length length, forces force (22-units / the wellperf add-if-absent block, repeated here).
// No timers, polling or function wrapping.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var PROVISIONAL = 'provisional — not verified against a published example';
    var LABEL = 'screening — not a design certification';
    var X = G.WTS_integrity_ext = G.WTS_integrity_ext || {};   // merge, never replace

    // the unit categories the 5.2 pages use (identical add-if-absent block of 49-calc-wellperf.js _cats(), V52-D10)
    function _cats() {
        var U = G.WTS_units, C = U && U.CATEGORIES;
        if (!C) return;
        function add(k, iu, il, f, mu, ml) { if (!C[k]) C[k] = { imperial: { unit: iu, label: il, factor: f, offset: 0 }, metric: { unit: mu, label: ml, factor: 1, offset: 0 } }; }
        add('pressureGradient', 'psi/ft', 'psi/ft', 6.894757 / 0.3048, 'kPa/m', 'kPa/m');
        add('heatTransferCoef', 'Btu/hr/ft2/F', 'Btu/hr·ft²·°F', 5.678263, 'W/m2/K', 'W/m²·K');
        add('thermalConductivity', 'Btu/hr/ft/F', 'Btu/hr·ft·°F', 1.730735, 'W/m/K', 'W/m·K');
        add('tempDiff', 'dF', '°F', 5 / 9, 'dC', '°C');
    }
    _cats();

    var state = { annStep: null, msg: null, last: null };
    var W_PER_M = 0.29307107 / 0.3048;   // 1 Btu/hr·ft = 0.961519 W/m (heat loss per length; no 22-units category)
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _byId(id) { return (typeof document !== 'undefined' && document && document.getElementById) ? document.getElementById(id) : null; }
    function _clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function _parse(v) {
        if (v === null || v === undefined) return null;
        var t = String(v).trim(); if (t === '') return null;
        var NF = G.WTS_numFormat, x = NF && typeof NF.parse === 'function' ? NF.parse(t) : parseFloat(t.replace(',', '.'));
        return _fin(x) ? x : null;
    }
    // units (display)
    function _U() { return G.WTS_units; }
    function _metric() { var U = _U(); try { return !!(U && U.getSystem && U.getSystem() === 'metric'); } catch (e) { return false; } }
    function _has(cat) { var U = _U(); return !!(U && U.CATEGORIES && U.CATEGORIES[cat]); }
    function _dv(v, cat) { var U = _U(); _cats(); return (_fin(v) && cat && _metric() && _has(cat) && U.convertCategory) ? U.convertCategory(v, cat, 'imperial', 'metric') : v; }
    function _fromD(v, cat) { var U = _U(); _cats(); return (_fin(v) && cat && _metric() && _has(cat) && U.convertCategory) ? U.convertCategory(v, cat, 'metric', 'imperial') : v; }
    function _lab(cat, imp) { var U = _U(); return (cat && _metric() && _has(cat)) ? U.CATEGORIES[cat].metric.label : imp; }
    function _fmt(v, dp) {
        if (!_fin(v)) return '—';
        var NF = G.WTS_numFormat;
        if (NF && typeof NF.format === 'function') { try { return NF.format(v, 0, dp); } catch (e) { /* fall back */ } }
        var f = Math.pow(10, dp); return String(Math.round(v * f) / f);
    }
    function _fv(v, cat, dp) { return _fmt(_dv(v, cat), dp); }
    function _inVal(v, cat) { return _fin(v) ? String(Math.round(_dv(v, cat) * 1e6) / 1e6) : ''; }

    function _model(ctx) {
        if (ctx && ctx.model && ctx.model.well) return ctx.model;
        if (ctx && ctx.M && ctx.M.well) return ctx.M;
        var Mm = G.WTS_wp_model; try { return Mm && typeof Mm.read === 'function' ? Mm.read() : null; } catch (e) { return null; }
    }
    function _rec(M) { return (M && M.integrity && typeof M.integrity === 'object') ? M.integrity : {}; }
    function _steps(M) { var s = _rec(M).steps; return Array.isArray(s) ? s : []; }
    function _annT(M) { var a = _rec(M).annT; return (a && typeof a === 'object' && !Array.isArray(a)) ? a : {}; }
    function _write(patch) {
        var P = G.WTS_integrity_page;
        if (!P || typeof P.write !== 'function') return { ok: false, errors: ['the integrity writer is not loaded'] };
        try { return P.write(patch) || { ok: false }; } catch (e) { return { ok: false, errors: [String(e && e.message)] }; }
    }
    function _I() { return G.WTS_wp_integrity || {}; }

    // step table columns: [field, label, category, imperial unit]
    var COLS = [['id', 'Step', null, ''], ['kind', 'Kind', null, ''], ['thp_psig', 'Tubing head', 'pressureG', 'psig'], ['csg_psig', 'Casing head', 'pressureG', 'psig'],
        ['q', 'Rate', null, ''], ['tInj_F', 'Injection T', 'temperature', '°F'], ['tht_F', 'THT', 'temperature', '°F'],
        ['tubGrad', 'Tubing gradient', 'pressureGradient', 'psi/ft'], ['annGrad', 'Annulus gradient', 'pressureGradient', 'psi/ft']];
    var KIND_LABEL = { set: 'Set (packer set)', test: 'Pressure test', flow: 'Flow', shutin: 'Shut-in', inject: 'Injection', stim: 'Stimulation', custom: 'Custom' };
    var KINDS = ['set', 'test', 'flow', 'shutin', 'inject', 'stim', 'custom'];
    var ANNK = [['k_steel', 'Steel conductivity'], ['k_ann_A', 'Annulus A conductivity'], ['k_ann_B', 'Annulus B conductivity'], ['k_ann_C', 'Annulus C conductivity'], ['k_cem', 'Cement conductivity']];
    var ANN_DEF = { k_steel: 26, k_ann_A: 0.36, k_ann_B: 0.36, k_ann_C: 0.36, k_cem: 0.5 };
    function _annVal(a, k) {
        if (k.indexOf('k_ann_') === 0) { var n = k.slice(6); return a.k_ann && _fin(a.k_ann[n]) ? a.k_ann[n] : ANN_DEF[k]; }
        return _fin(a[k]) ? a[k] : ANN_DEF[k];
    }
    function _qText(q) {
        if (_fin(q)) return String(q);
        // the Test Data Sheet rates in the display units, each with its unit (5.2 review fix)
        if (q && typeof q === 'object') return [_fin(q.qo) && q.qo ? 'oil ' + _fv(q.qo, 'liquidRate', 1) + ' ' + _lab('liquidRate', 'BPD') : null, _fin(q.qw) && q.qw ? 'water ' + _fv(q.qw, 'liquidRate', 1) + ' ' + _lab('liquidRate', 'BPD') : null,
            _fin(q.qg_Mscfd) && q.qg_Mscfd ? 'gas ' + _fv(q.qg_Mscfd, 'gasRateSmall', 1) + ' ' + _lab('gasRateSmall', 'Mscf/d') : null].filter(Boolean).join(', ') || '';
        return '';
    }
    function _isGas(M) { var t = M && M.fluid && (M.fluid.type || M.fluid.fluidType); return typeof t === 'string' && /gas|cond/i.test(t); }
    function _qCat(M, s) { return (s && (s.kind === 'inject' || s.kind === 'stim')) || !_isGas(M) ? 'liquidRate' : 'gasRateSmall'; }
    function _qLab(M, s) { var c = _qCat(M, s); return _lab(c, c === 'liquidRate' ? 'BPD' : 'MSCFD'); }
    function _stepRows(M) {
        var S = _steps(M);
        if (!S.length) return '<tr><td colspan="' + (COLS.length + 2) + '">No steps yet: <b>Default steps</b> adds a set and a pressure-test step; <b>Take from, Test Data Sheet</b> copies the last reading of each period.</td></tr>';
        return S.map(function (s, i) {
            var cells = COLS.map(function (c) {
                var id = 'ig_tsf_s' + i + '_' + c[0], aria = ' aria-label="' + _esc('Step ' + (i + 1) + ', ' + c[1]) + '" data-tsf-i="' + i + '" data-tsf-f="' + c[0] + '"';
                if (c[0] === 'kind') return '<td><select id="' + id + '"' + aria + '>' + KINDS.map(function (k) { return '<option value="' + k + '"' + (s.kind === k ? ' selected' : '') + '>' + _esc(KIND_LABEL[k]) + '</option>'; }).join('') + '</select></td>';
                if (c[0] === 'id') return '<td><input id="' + id + '" type="text" maxlength="24" value="' + _esc(s.id == null ? '' : s.id) + '"' + aria + '></td>';
                if (c[0] === 'q' && s.q && typeof s.q === 'object') return '<td><input id="' + id + '" type="text" value="' + _esc(_qText(s.q)) + '" title="rates from the Test Data Sheet (type a number to replace them)"' + aria + '></td>';
                if (c[0] === 'q') return '<td><input id="' + id + '" type="number" step="any" inputmode="decimal" value="' + _esc(_inVal(s.q, _qCat(M, s))) + '"' + aria + '> <span class="ig-u" id="' + id + '_u">' + _esc(_qLab(M, s)) + '</span></td>';
                return '<td><input id="' + id + '" type="number" step="any" inputmode="decimal" value="' + _esc(_inVal(s[c[0]], c[2])) + '"' + aria + '></td>';
            }).join('');
            return '<tr>' + cells + '<td>' + _esc(s.source || 'user') + '</td><td><button type="button" class="btn btn-secondary" data-act="tsf-del" data-tsf-i="' + i + '" aria-label="Remove step ' + (i + 1) + '">✕</button></td></tr>';
        }).join('');
    }
    // the steps to choose from for the annulus temperatures; written again when a step is added, renamed or removed (6.6)
    function _annOpts(S, a) {
        return (S.length ? S : [{ id: 'static', kind: 'set' }]).map(function (s) {
            var v = String(s.id == null ? '' : s.id); return '<option value="' + _esc(v) + '"' + (state.annStep === v || (state.annStep === null && a.stepId === v) ? ' selected' : '') + '>' + _esc(v + ' — ' + (KIND_LABEL[s.kind] || s.kind)) + '</option>';
        }).join('');
    }
    function tabHtml(n) {
        if (n !== 4) return null;
        var M = _model(), a = _annT(M), S = _steps(M);
        var head = COLS.map(function (c) { return '<th>' + _esc(c[1]) + (c[3] ? ' (' + _esc(_lab(c[2], c[3])) + ')' : '') + '</th>'; }).join('') + '<th>Source</th><th></th>';
        var sel = '<select id="ig_tsf_annstep" aria-label="Step for the annulus temperatures">' + _annOpts(S, a) + '</select>';
        var kin = ANNK.map(function (k) {
            return '<div class="fg-item"><label for="ig_tsf_' + k[0] + '">' + _esc(k[1]) + ' (' + _esc(_lab('thermalConductivity', 'Btu/hr·ft·°F')) + ')</label><input id="ig_tsf_' + k[0] + '" type="number" step="any" inputmode="decimal" value="' + _esc(_inVal(_annVal(a, k[0]), 'thermalConductivity')) + '"></div>';
        }).join('');
        return '<div class="card" id="ig_tsf_steps_card" data-no-persist><div class="card-title" title="Every step counts from the set step (packer set). Pressures at surface; packer type, seal bore and slack-off stand on Well &amp; pipe.">Test string — operating steps</div>' +
            '<div class="wp-tw"><table class="dtable" id="ig_tsf_steps" data-no-stack><thead><tr>' + head + '</tr></thead><tbody>' + _stepRows(M) + '</tbody></table></div>' +
            '<div class="btn-row"><button type="button" class="btn btn-secondary" data-act="tsf-add">+ Add step</button> <button type="button" class="btn btn-secondary" data-act="tsf-defaults">Default steps</button></div><div id="ig_tsf_note" class="rp-skip" style="font-size:12px;line-height:1.4;color:var(--text2)"></div></div>' +
            '<section class="wts-fold" data-ig-fold="annt"><button type="button" class="wts-fold-b"><span class="wts-fold-t">Conductivities of the completion</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' +
            '<div class="card" id="ig_tsf_annt_card" data-no-persist><div class="card-title wts-vh">Annulus temperatures — completion conductivities</div>' +
            '<div class="fg wts-line ig-cond">' + kin + '<div class="fg-item ig-long"><label for="ig_tsf_conv">Annulus convection</label><select id="ig_tsf_conv"><option value="0"' + (a.convection ? '' : ' selected') + '>Conduction only (assumption)</option><option value="1"' + (a.convection ? ' selected' : '') + '>Convection (not modelled — warning)</option></select></div>' +
            '<div class="fg-item ig-long"><label for="ig_tsf_annstep">Step</label>' + sel + '</div></div>' +
            '</div></div></section><div class="wts-pane-off rp-skip" inert aria-hidden="true"><button type="button" tabindex="-1" data-act="tsf-layers">Use these U values in Nodal Analysis</button></div>' +
            '<div id="ig_tsf_res">' + (state.last ? state.last : '') + '</div>';
    }

    // ── results ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _compute(M) {
        var I = _I();
        if (typeof I.stringForces !== 'function' || I.stringForces.NOT_BUILT) return { sf: null, at: null };
        var S = _steps(M), sf = S.length ? I.stringForces(M, S) : null;
        var a = _annT(M), want = state.annStep !== null ? state.annStep : (a.stepId != null ? String(a.stepId) : null), st = null;
        S.forEach(function (s) { if (st === null && want !== null && String(s.id) === want) st = s; });
        if (!st) S.forEach(function (s) { if (!st && s.kind === 'flow') st = s; });
        if (!st && S.length) st = S[0];
        var at = typeof I.annulusTemps === 'function' ? I.annulusTemps(M, st || { id: 'static', kind: 'set' }) : null;
        return { sf: sf, at: at };
    }
    function _dfs(M) { var I = _I(); return typeof I.dfOf === 'function' ? I.dfOf(M) : { burst: 1.1, collapse: 1, tension: 1.3, triaxial: 1.25 }; }
    function _df(M) { return _dfs(M).triaxial; }
    // 6.6: every step after the set step against the ratings of the string (typed ones count): tension at the top of each section, the largest
    // pressure difference each way for burst and collapse, von Mises at both ends → {verdict 'ok'|'needsRating'|'fail', worst, min:{burst, tri}, bad:{kind:[…]}, open:{what:[step ids]}}
    function _checks(M, r) {
        var I = _I(), D = _dfs(M), R = {}, all = [], open = {}, need = function (w, id) { open[w] = open[w] || []; if (open[w].indexOf(id) < 0) open[w].push(id); };
        if (!r || !r.ok || r.steps.length < 2) return null;
        var rat = function (i) { if (!(i in R)) { var P = typeof I.pipeFor === 'function' ? I.pipeFor(M, i) : null; R[i] = P && P.rating && P.rating.ok ? P.rating : {}; } return R[i]; };
        r.steps.slice(1).forEach(function (s) {
            var put = function (kind, md, load, rating, sf, df) { all.push({ id: String(s.id), kind: kind, md: md, load: load, rating: rating, sf: sf, df: df, ok: !(sf < df) }); };
            (s.sections || []).forEach(function (q) {
                var g = rat(q.str);
                if (q.Ftop > 0) { if (g.tension_lbf > 0) put('tension', q.topMd, q.Ftop, g.tension_lbf, g.tension_lbf / q.Ftop, D.tension); else need('grade', s.id); }
                if (q.out.dp > 0.5) { if (g.collapse_psi > 0) put('collapse', q.out.md, q.out.dp, g.collapse_psi, g.collapse_psi / q.out.dp, D.collapse); else need('collapse rating', s.id); }
                if (q.in.dp > 0.5) { if (g.burst_psi > 0) put('burst', q.in.md, q.in.dp, g.burst_psi, g.burst_psi / q.in.dp, D.burst); else need('grade', s.id); }
            });
            [[s.top, 0], [s.bottom, r.packer.md]].forEach(function (e) { if (_fin(e[0].sf)) put('triaxial', e[1], e[0].vme, null, e[0].sf, D.triaxial); else need('grade', s.id); });
        });
        all.sort(function (a, b) { return a.sf / a.df - b.sf / b.df; });
        var fail = all.some(function (x) { return !x.ok; }), min = function (k) { return all.reduce(function (m, x) { return x.kind === k && (m === null || x.sf < m) ? x.sf : m; }, null); };
        return { verdict: fail ? 'fail' : Object.keys(open).length ? 'needsRating' : 'ok', worst: all[0] || null, min: { burst: min('burst'), tri: min('triaxial') }, all: all, open: open, pkMd: r.packer.md };
    }
    var LOADTXT = { tension: 'tension', collapse: 'from outside', burst: 'from inside' };
    function _checkLines(K) {     // one line per kind that fails: the worst step with its numbers, then the other steps
        var h = '';
        ['tension', 'collapse', 'burst'].forEach(function (k) {
            var L = K.all.filter(function (x) { return x.kind === k && !x.ok; }), x = L[0]; if (!x) return;
            var ids = L.map(function (y) { return y.id; }).filter(function (i, n, a) { return i !== x.id && a.indexOf(i) === n; }), at = x.md < 1 ? 'at the top' : Math.abs(x.md - K.pkMd) < 1 ? 'at the packer' : 'at ' + _fv(x.md, 'length', 0) + ' ' + _lab('length', 'ft'), sf = _fmt(x.sf, 2); if (sf === _fmt(x.df, 2)) sf = _fmt(Math.floor(x.sf * 1000) / 1000, 3);
            var c = k === 'tension' ? 'force' : 'pressure', u = ' ' + _lab(c, k === 'tension' ? 'lbf' : 'psi');
            h += _v('fail', '✗', 'Step ' + x.id + ': ' + (k === 'tension' ? 'tension ' + at + ' ' + _fv(x.load, c, 0) + u : _fv(x.load, c, 0) + u + ' ' + LOADTXT[k] + ' ' + at) + ' on a ' + k + ' rating of ' + _fv(x.rating, c, 0) + u + ', safety factor ' + sf + ', needed ' + _fmt(x.df, 2) + '.' + (ids.length ? ' Also in step ' + ids.join(', ') + '.' : ''));
        });
        if (K.open['collapse rating']) h += _v('warn', '⚠', 'Collapse rating needed for step ' + K.open['collapse rating'].join(', ') + ': the pressure is higher outside than inside. Type it on Well & pipe.');
        return h;
    }
    // verdict lines carry the colour of their symbol inline (the page's verdict rule; .wp-v colours are scoped to Well Performance) — 5.2 integration
    var VCOL = { ok: 'var(--green)', warn: 'var(--yellow)', fail: 'var(--red)' };
    function _v(cls, sym, text) { return '<div class="wp-v ' + cls + '"' + (VCOL[cls] ? ' style="color:' + VCOL[cls] + '"' : '') + '>' + sym + ' ' + _esc(String(text).slice(0, 290)) + '</div>'; }
    // the profile of a flow step in the units of the page: where it comes from, and the rate it was solved at when the step has another one (6.6)
    function _trText(w) {
        var v = w.v, g = function (x) { return _fv(x, 'pressureGradient', 3) + ' ' + _lab('pressureGradient', 'psi/ft'); }; if (!v) return ['warn', '⚠', w.msg];
        if (w.code === 'NO_TRAVERSE') return ['warn', '⚠', 'Step ' + v.id + ': the well is not solved, so a plain column of ' + g(v.g) + ' stands in for the flow. Press Solve in Nodal Analysis and come back, or type the tubing gradient.'];
        if (w.code !== 'TRAVERSE_SHAPE') return ['warn', '⚠', w.msg];
        var tot = function (q) { return !q ? null : typeof q === 'object' ? (v.gas ? +q.qg_Mscfd || 0 : (+q.qo || 0) + (+q.qw || 0)) : +q; }, a = tot(v.q), b = tot(v.step), c = v.gas ? 'gasRateSmall' : 'liquidRate', u = ' ' + _lab(c, v.gas ? 'MSCFD' : 'BPD'), same = _fin(a) && b > 0 && Math.abs(a - b) <= 0.05 * b;
        return [same || !_fin(a) || !(b > 0) ? 'info' : 'warn', same || !_fin(a) || !(b > 0) ? 'ℹ' : '⚠', 'Step ' + v.id + ': the pressure profile is that of the well solved in Nodal Analysis' + (_fin(a) ? ' at ' + _fv(a, c, 0) + u : '') + ', set on the tubing head pressure of the step.' + (same || !_fin(a) || !(b > 0) ? '' : ' The step has ' + _fv(b, c, 0) + u + ': the profile at that rate is not worked out.')];
    }
    function resHtml(M) {
        var C = _compute(M), r = C.sf, at = C.at, h = ''; state.sf = r && r.ok ? r : null; state.at = at && at.ok && at.layers.length ? at : null; state.dfT = _df(M);
        var K = _checks(M, r); state.K = r ? K || { verdict: r.ok ? null : 'open', worst: null, min: {} } : null;
        var inL = _lab('lengthSmall', 'in'), fL = _lab('force', 'lbf'), pL = _lab('pressure', 'psi'), dfT = _df(M);
        if (!r) h += '<div class="rbox"><div class="rbox-title">Test-string movement</div><div class="rrow"><span class="rl">Status</span><span class="rv">add the operating steps (a set step and at least one more)</span></div></div>';
        else if (!r.ok) h += '<div class="rbox"><div class="rbox-title">Test-string movement</div>' + _v('fail', '✗', (r.errors || []).join(' ') || r.code) + '</div>';
        else {
            h += '<div class="rbox"><div class="rbox-title">Test-string movement</div><div class="wp-tw"><table class="dtable"><thead><tr><th>Step</th><th>ΔT̄ (' + _esc(_lab('tempDiff', '°F')) + ')</th><th>Piston (' + _esc(inL) + ')</th><th>Ballooning (' + _esc(inL) + ')</th><th>Buckling (' + _esc(inL) + ')</th><th>Temperature (' + _esc(inL) + ')</th><th>Packer-force stretch (' + _esc(inL) + ')</th><th>Seal movement (' + _esc(inL) + ')</th><th>Free movement (' + _esc(inL) + ')</th></tr></thead><tbody>' +
                r.steps.map(function (s) {
                    return '<tr><td>' + _esc(s.id) + '</td><td class="num">' + _fv(s.dTbar, 'tempDiff', 1) + '</td><td class="num">' + _fv(s.dL.piston, 'lengthSmall', 2) + '</td><td class="num">' + _fv(s.dL.balloon, 'lengthSmall', 2) +
                        '</td><td class="num">' + _fv(s.dL.buckle, 'lengthSmall', 2) + '</td><td class="num">' + _fv(s.dL.temp, 'lengthSmall', 2) + '</td><td class="num">' + _fv(s.dL.hooke, 'lengthSmall', 2) + '</td><td class="num">' + _fv(s.dL.total, 'lengthSmall', 2) + '</td><td class="num">' + _fv(s.dLfree, 'lengthSmall', 2) + '</td></tr>';
                }).join('') + '</tbody></table></div>' +
                '<div class="rrow"><span class="rl">Sign rule</span><span class="rv">movement &gt; 0 = elongation (the seals move down); &lt; 0 = shortening (up)</span></div></div>';
            var bad = [];
            h += '<div class="rbox"><div class="rbox-title">Packer forces</div><div class="wp-tw"><table class="dtable"><thead><tr><th>Step</th><th>Packer</th><th>Packer force (' + _esc(fL) + ')</th><th>Fictitious force (' + _esc(fL) + ')</th><th>Buckling</th><th>Neutral point (' + _esc(_lab('length', 'ft')) + ')</th><th>Bottom VME (' + _esc(pL) + ')</th><th>Bottom SF</th><th>Top VME (' + _esc(pL) + ')</th><th>Top SF</th><th>Top tension (' + _esc(fL) + ')</th><th>Packer-to-casing (' + _esc(fL) + ')</th></tr></thead><tbody>' +
                r.steps.map(function (s) {
                    var sfB = s.bottom.sf, sfT = s.top.sf;
                    if ((_fin(sfB) && sfB < dfT) || (_fin(sfT) && sfT < dfT)) bad.push(s.id);
                    return '<tr><td>' + _esc(s.id) + '</td><td>' + _esc(s.mode) + '</td><td class="num">' + _fv(s.Fpk, 'force', 0) + '</td><td class="num">' + _fv(s.Ff, 'force', 0) + '</td><td>' + _esc(s.buckling.state) +
                        '</td><td class="num">' + (s.nFt > 0 ? _fv(s.nFt, 'length', 0) : '—') + '</td><td class="num">' + _fv(s.bottom.vme, 'pressure', 0) + '</td><td class="num">' + (_fin(sfB) ? (sfB > 99 ? '&gt; 99' : _fmt(sfB, 2)) : '—') +
                        '</td><td class="num">' + _fv(s.top.vme, 'pressure', 0) + '</td><td class="num">' + (_fin(sfT) ? (sfT > 99 ? '&gt; 99' : _fmt(sfT, 2)) : '—') + '</td><td class="num">' + _fv(s.top.Fa, 'force', 0) + '</td><td class="num">' + (s.packerToCasing === null ? '—' : _fv(s.packerToCasing, 'force', 0)) + '</td></tr>';
                }).join('') + '</tbody></table></div>' +
                (bad.length ? _v('fail', '✗', 'Triaxial SF below the design factor ' + _fmt(dfT, 2) + ' in step ' + bad.join(', ') + ' (tubing yield / von Mises).') :
                    (r.steps.some(function (s) { return _fin(s.bottom.sf); }) ? (K && K.verdict !== 'ok' ? '' : _v('ok', '✓', 'Tubing triaxial SF at or above the design factor ' + _fmt(dfT, 2) + ' in every step (top and above the packer)' + (K ? '; tension, burst and collapse hold too' : '') + '.')) : _v('warn', '⚠', 'Tubing grade / yield needed on tab ① for the safety factors.'))) + (K ? _checkLines(K) : '') +
                (r.steps.some(function (s) { return s.buckling.state === 'helical'; }) ? _v('warn', '⚠', 'Helical buckling above the packer in step ' + r.steps.filter(function (s) { return s.buckling.state === 'helical'; }).map(function (s) { return s.id; }).join(', ') + ' (bending stress included in the bottom VME).') : '') +
                '<div class="rrow"><span class="rl">Sign rule</span><span class="rv">force &gt; 0 = tension; packer force &gt; 0 = the packer pulls the tubing down, &lt; 0 = set-down</span></div></div>';
            var se = r.seal;
            h += '<div class="rbox ig-half"><div class="rbox-title">Space-out</div>' +
                '<div class="rrow"><span class="rl">Largest upward movement</span><span class="rv">' + _fv(se.upMax_in, 'lengthSmall', 2) + ' ' + _esc(inL) + (se.governingSteps[0] ? ' (step ' + _esc(se.governingSteps[0]) + ')' : '') + '</span></div>' +
                '<div class="rrow"><span class="rl">Largest downward movement</span><span class="rv">' + _fv(se.downMax_in, 'lengthSmall', 2) + ' ' + _esc(inL) + (se.governingSteps[1] ? ' (step ' + _esc(se.governingSteps[1]) + ')' : (r.packer.type === 'landed' ? ' (locator: no downward travel)' : '')) + '</span></div>' +
                '<div class="rrow"><span class="rl">Seal travel</span><span class="rv">' + _fv(se.travel_in, 'lengthSmall', 2) + ' ' + _esc(inL) + '</span></div>' +
                '<div class="rrow"><span class="rl">Seal length needed (margin ' + _fv(se.margin_ft, 'length', 1) + ' ' + _esc(_lab('length', 'ft')) + ', assumed)</span><span class="rv">' + _fv(se.need_ft, 'length', 2) + ' ' + _esc(_lab('length', 'ft')) + '</span></div>' +
                (r.packer.type === 'free' ? _v('info', 'ℹ', 'Free packer: the seal assembly must take the whole travel — the envelope over every step, not one step.') : '') + '</div>';
            (r.warnings || []).slice(0, 6).forEach(function (w) { var t = _trText(w); h += _v(t[0], t[1], t[2]); });
        }
        h += '<div class="rbox ig-half"><div class="rbox-title">Annulus temperatures</div>';
        if (!at) h += '<div class="rrow"><span class="rl">Status</span><span class="rv">the temperature engine is not loaded</span></div>';
        else if (!at.ok) h += _v('warn', '⚠', (at.errors || []).join(' ') || at.code);
        else {
            var tL = _lab('temperature', '°F');
            h += '<div class="rrow"><span class="rl">Step</span><span class="rv">' + _esc(at.step) + ' (' + _esc(at.tempSource) + ' tubing profile)</span></div>' +
                '<div class="wp-tw"><table class="dtable"><thead><tr><th>Annulus</th><th>From (' + _esc(_lab('length', 'ft')) + ')</th><th>To (' + _esc(_lab('length', 'ft')) + ')</th><th>Mean (' + _esc(tL) + ')</th><th>At the top (' + _esc(tL) + ')</th><th>At the bottom (' + _esc(tL) + ')</th></tr></thead><tbody>' +
                at.annuli.map(function (a) { return '<tr><td>' + _esc(a.name) + '</td><td class="num">' + _fv(a.topMd, 'length', 0) + '</td><td class="num">' + _fv(a.botMd, 'length', 0) + '</td><td class="num">' + _fv(a.tMean, 'temperature', 1) + '</td><td class="num">' + _fv(a.tAt(a.topMd), 'temperature', 1) + '</td><td class="num">' + _fv(a.tAt(a.botMd), 'temperature', 1) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
                '<div class="rrow"><span class="rl">U (tubing outside radius, wellbore) at ' + _fv(at.md, 'length', 0) + ' ' + _esc(_lab('length', 'ft')) + '</span><span class="rv">' + _fv(at.Uto, 'heatTransferCoef', 3) + ' ' + _esc(_lab('heatTransferCoef', 'Btu/hr·ft²·°F')) + '</span></div>' +
                '<div class="rrow"><span class="rl">Heat loss at that depth</span><span class="rv">' + (_metric() ? _fmt(at.q * W_PER_M, 2) + ' W/m' : _fmt(at.q, 2) + ' Btu/hr·ft') + '</span></div>' +
                '<div class="rrow"><span class="rl">Completion sections for Well Performance</span><span class="rv">' + at.layers.length + ' (U ' + at.layers.map(function (l) { return _fv(l[2], 'heatTransferCoef', 3); }).join(' / ') + ')</span></div>';
            (at.warnings || []).slice(0, 4).forEach(function (w) { h += _v('warn', '⚠', w.msg); });
        }
        h += _v('warn', '⚠', PROVISIONAL + ' — ' + LABEL + '. Annulus by conduction only and its temperature as the mean of its walls are assumptions.') + '</div>';
        if (state.msg) h += state.msg;
        return h;
    }
    function render(ctx) {
        var M = _model(ctx), ae = (typeof document !== 'undefined' && document) ? document.activeElement : null;
        var html = resHtml(M);
        state.last = html;
        if (ctx && ctx.state) ctx.state.tsf = state.K;       // the summary, the answers on top and the row on Nodal Analysis judge with it (6.6)
        // refill the inputs from the stored record (except the control being edited)
        var S = _steps(M), a = _annT(M);
        S.forEach(function (s, i) {
            COLS.forEach(function (c) {
                var e = _byId('ig_tsf_s' + i + '_' + c[0]); if (!e || e === ae) return;
                if (c[0] === 'id') e.value = s.id == null ? '' : String(s.id);
                else if (c[0] === 'kind') e.value = s.kind || 'custom';
                else if (c[0] === 'q') e.value = _fin(s.q) ? _inVal(s.q, _qCat(M, s)) : _qText(s.q);
                else e.value = _inVal(s[c[0]], c[2]);
            });
        });
        var se = _byId('ig_tsf_annstep'), so = _annOpts(S, a); if (se && se !== ae && se.__opts !== so) { se.__opts = so; se.innerHTML = so; var on = state.at && state.at.step; if (on != null && !/ selected>/.test(so)) se.value = String(on); }
        ANNK.forEach(function (k) { var e = _byId('ig_tsf_' + k[0]); if (e && e !== ae) e.value = _inVal(_annVal(a, k[0]), 'thermalConductivity'); });
        _idleSay(S);
        var hb = null;
        try { hb = ctx && typeof ctx.box === 'function' ? ctx.box('tsf') : null; } catch (e) { hb = null; }
        if (!hb) hb = (ctx && ctx.resEl) || _byId('ig_res_tsf');
        var fb = _byId('ig_tsf_res');
        if (hb) { hb.innerHTML = html; if (fb && fb !== hb) fb.innerHTML = ''; }
        else if (fb) fb.innerHTML = html;
        return { html: html };
    }
    // entries that count for nothing in the kind of their step are pale and say why: a temperature typed beside a rate moved no number and nothing told it (6.6)
    function _idle(s, r) {
        var q = s.q, rate = q && typeof q === 'object' ? +q.qo > 0 || +q.qw > 0 || +q.qg_Mscfd > 0 : q > 0, k = s.kind, o = {};
        if (k !== 'custom' && !(k === 'flow' && !(rate && r && r.tempSource === 'relax'))) o.tht_F = k === 'flow' ? 'with a rate the page works out the temperatures along the well itself' : 'only a Flow step without a rate and a Custom step use it';
        if (k !== 'inject' && k !== 'stim') o.tInj_F = 'only Injection and Stimulation use it';
        if (k !== 'flow' && k !== 'inject' && k !== 'stim') o.q = 'only Flow, Injection and Stimulation use it';
        return o;
    }
    function _idleSay(S) {
        var by = {}, R = state.sf && state.sf.steps || [];
        S.forEach(function (s, i) {
            var o = _idle(s, R[i]); ['q', 'tInj_F', 'tht_F'].forEach(function (f) {
                var e = _byId('ig_tsf_s' + i + '_' + f), has = f === 'q' ? s.q != null && s.q !== '' : _fin(s[f]), off = o[f] && has && !(f === 'q' && s.q === 0), n = { q: 'Rate', tInj_F: 'Injection T', tht_F: 'THT' }[f];
                if (e) { if (e.style) e.style.opacity = off ? '0.6' : ''; if (off) e.title = 'Not used: ' + o[f]; else if (/^Not used/.test(e.title)) e.title = ''; }
                if (off) { var k = n + '|' + o[f]; (by[k] = by[k] || []).push(String(s.id == null ? i + 1 : s.id)); }
            });
        });
        var b = _byId('ig_tsf_note'); if (b) b.innerHTML = Object.keys(by).map(function (k) { var p = k.split('|'); return '<div>' + _esc(p[0] + ' is not used in step ' + by[k].slice(0, 6).join(', ') + (by[k].length > 6 ? ' and ' + (by[k].length - 6) + ' more' : '') + ': ' + p[1] + '.') + '</div>'; }).join('');
    }
    function _rerender() {
        var body = _byId('ig_tsf_steps');
        if (body && typeof body.querySelector === 'function') { var tb = body.querySelector('tbody'); if (tb) tb.innerHTML = _stepRows(_model()); }
        render(null);
    }
    function _msg(cls, sym, text) { state.msg = _v(cls, sym, text); }

    function change(el) {
        if (!el || !el.id || String(el.id).indexOf('ig_tsf_') !== 0) return false;
        var M = _model(), id = String(el.id), raw = el.value;
        state.msg = null;
        if (id === 'ig_tsf_annstep') { state.annStep = String(raw); var a0 = _clone(_annT(M)); a0.stepId = String(raw); _write({ annT: a0 }); render(null); return true; }
        if (id === 'ig_tsf_conv') { var a1 = _clone(_annT(M)); a1.convection = String(raw) === '1'; _write({ annT: a1 }); render(null); return true; }
        var kk = ANNK.filter(function (k) { return 'ig_tsf_' + k[0] === id; })[0];
        if (kk) {
            var a = _clone(_annT(M)), v = _parse(raw); v = v === null ? null : _fromD(v, 'thermalConductivity');
            if (kk[0].indexOf('k_ann_') === 0) { a.k_ann = Object.assign({}, a.k_ann || {}); if (v > 0) a.k_ann[kk[0].slice(6)] = v; else delete a.k_ann[kk[0].slice(6)]; }
            else if (v > 0) a[kk[0]] = v; else delete a[kk[0]];
            var w = _write({ annT: a }); if (w && w.ok === false) _msg('fail', '✗', (w.errors || []).join(' ') || w.code);
            render(null); return true;
        }
        var i = parseInt(el.getAttribute ? el.getAttribute('data-tsf-i') : '', 10), f = el.getAttribute ? el.getAttribute('data-tsf-f') : null;
        var S = _clone(_steps(M)), col = COLS.filter(function (c) { return c[0] === f; })[0];
        if (!(i >= 0 && i < S.length) || !col) return true;
        var s = S[i];
        if (f === 'id') s.id = String(raw == null ? '' : raw).trim().slice(0, 24) || ('S' + (i + 1));
        else if (f === 'kind') s.kind = KINDS.indexOf(raw) >= 0 ? raw : 'custom';
        else { var x = _parse(raw); if (x !== null && (col[2] || f === 'q')) x = _fromD(x, f === 'q' ? _qCat(M, s) : col[2]); if (x === null) { if (!(f === 'q' && s.q && typeof s.q === 'object' && String(raw).trim() !== '')) delete s[f]; } else s[f] = x; }
        if (s.source && String(s.source).indexOf('testlog:') === 0 && f !== 'id') s.source = 'user';
        var r = _write({ steps: S }); if (r && r.ok === false) _msg('fail', '✗', (r.errors || []).join(' ') || r.code);
        render(null);
        return true;
    }
    function _nextId(S, base) { var n = S.length + 1, id = base + n; while (S.some(function (s) { return String(s.id) === id; })) id = base + (++n); return id; }
    function act(a, btn) {
        if (typeof a !== 'string' || a.indexOf('tsf-') !== 0) return false;
        var M = _model(), S = _clone(_steps(M)), r = null;
        state.msg = null;
        if (a === 'tsf-add') {
            if (S.length >= 20) { _msg('warn', '⚠', 'At most 20 steps.'); render(null); return true; }
            if (!S.length) S.push({ id: 'set', kind: 'set', thp_psig: 0, csg_psig: 0, source: 'user' });
            else S.push({ id: _nextId(S, 'S'), kind: 'custom', thp_psig: 0, csg_psig: 0, source: 'user' });
            r = _write({ steps: S });
        } else if (a === 'tsf-del') {
            var i = parseInt(btn && btn.getAttribute ? btn.getAttribute('data-tsf-i') : '', 10);
            if (i >= 0 && i < S.length) {
                var gone = S.splice(i, 1)[0], P = G.WTS_integrity_page; r = _write({ steps: S.length ? S : null });
                if (r && r.ok !== false && P && P.removed) P.removed('Step ' + (i + 1) + ' removed (' + String(gone.id == null ? '' : gone.id) + ')', 'steps removed', function () { var T = _clone(_steps(_model())); T.splice(Math.min(i, T.length), 0, gone); state.msg = null; _write({ steps: T }); _rerender(); if (P.dress) P.dress(); });
            }
        } else if (a === 'tsf-defaults') {
            if (S.length) { _msg('info', 'ℹ', 'Steps exist already: remove them first to start from the defaults.'); render(null); return true; }
            var pt = _rec(M).loads && _fin(_rec(M).loads.pTest_psig) ? _rec(M).loads.pTest_psig : 3000;
            S = [{ id: 'set', kind: 'set', thp_psig: 0, csg_psig: 0, source: 'user' }, { id: 'test', kind: 'test', thp_psig: pt, csg_psig: 0, source: 'user' }];
            r = _write({ steps: S });
        } else if (a === 'tsf-layers') {
            var C = _compute(M), at = C.at;
            if (!at || !at.ok || !at.layers.length) { _msg('warn', '⚠', 'No annulus temperature result: nothing written.'); render(null); return true; }
            var Mm = G.WTS_wp_model, raw = Mm && typeof Mm.readRaw === 'function' ? Mm.readRaw() : null;
            var geo = raw && raw.status === 'ok' && raw.rec && raw.rec.geo ? _clone(raw.rec.geo) : {};
            geo.layers = at.layers.slice(0, 20).map(function (l) { return [l[0], l[1], l[2], l[3]]; });
            var w = Mm && typeof Mm.write === 'function' ? Mm.write({ geo: geo }) : { ok: false, errors: ['the well model is not loaded'] };
            if (w && w.ok) _msg('ok', '✓', geo.layers.length + (geo.layers.length === 1 ? ' heat-transfer layer' : ' heat-transfer layers') + ' written to the well model (Nodal Analysis uses them with the relaxation or enthalpy temperature). The single U of Nodal Analysis is unchanged.');
            else _msg('fail', '✗', (w && w.errors && w.errors.join(' ')) || 'not written');
            _rerender(); return true;
        } else return false;
        if (r && r.ok === false) _msg('fail', '✗', (r.errors || []).join(' ') || r.code);
        _rerender();
        return true;
    }
    function notes() {
        return ['Test string: ' + PROVISIONAL + ' (Lubinski, Althouse & Logan 1962; Hammerlindl 1977 / 1980) — ' + LABEL + '.',
            'Every step is relative to the set step; buckling shortening from zero compressive force at every inclination (conservative); seal margin ' + _fmt(_dv(2, 'length'), _metric() ? 2 : 0) + ' ' + _lab('length', 'ft') + ' assumed.',
            'Annulus temperatures: concentric resistances (Willhite 1967, Hasan & Kabir f(t_D)), annulus by conduction only and the mean of its walls (assumptions).'];
    }
    function csv() {
        var M = _model(), I = _I();
        if (typeof I.stringForces !== 'function' || !_steps(M).length) return [];
        var r = I.stringForces(M, _steps(M)); if (!r || !r.ok) return [];
        var L = ['Test-string movement and packer forces (' + PROVISIONAL + '; field units)', 'Step,Kind,dT mean (F),Piston (in),Ballooning (in),Buckling (in),Temperature (in),Packer force term (in),Seal movement (in),Packer force (lbf),Fictitious force (lbf),Buckling,Bottom VME (psi),Bottom SF,Top VME (psi),Top SF,Top tension (lbf)'];
        var n = function (v, d) { return _fin(v) ? String(Math.round(v * Math.pow(10, d)) / Math.pow(10, d)) : ''; };
        r.steps.forEach(function (s) {
            L.push([String(s.id).replace(/[,\r\n"]/g, ' '), s.kind, n(s.dTbar, 2), n(s.dL.piston, 4), n(s.dL.balloon, 4), n(s.dL.buckle, 4), n(s.dL.temp, 4), n(s.dL.hooke, 4), n(s.dL.total, 4),
                n(s.Fpk, 1), n(s.Ff, 1), s.buckling.state, n(s.bottom.vme, 1), n(s.bottom.sf, 3), n(s.top.vme, 1), n(s.top.sf, 3), n(s.top.Fa, 0)].join(','));
        });
        L.push('Seal travel (in),' + n(r.seal.travel_in, 4) + ',Seal length needed (ft),' + n(r.seal.need_ft, 4));
        return [L.join('\n')];
    }
    function reset() { state.annStep = null; state.msg = null; state.last = null; }

    // for the line of answers and the menu of the page
    function answer() {
        var r = state.sf, f = null; if (!r) return null;
        r.steps.forEach(function (s) { if (_fin(s.Fpk) && (!f || Math.abs(s.Fpk) > Math.abs(f.F))) f = { F: s.Fpk, id: String(s.id), bad: false }; });
        if (f) { f.bad = !!(state.K && state.K.verdict === 'fail'); f.open = !!(state.K && state.K.verdict === 'needsRating'); }
        return f;
    }
    X.tsf = { columns: function () { return COLS.filter(function (c) { return c[0] !== 'id'; }).map(function (c) { return [c[0], c[1]]; }); }, answer: answer, temps: function () { return state.at || null; }, said: function () { var d = document.createElement('div'); d.innerHTML = state.msg || ''; return d.textContent; }, tab: 4, tabHtml: tabHtml, render: render, act: act, change: change, notes: notes, csv: csv, reset: reset, resHtml: function (M) { return resHtml(M || _model()); } };
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_integrity_ext.tsf'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
})();
