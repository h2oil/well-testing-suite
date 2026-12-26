// =============================================================================
// WTS — 49-calc-wp-wcdui.js  (Round 9; helper module: no page in window.WTS_calcRegistry — a part of the Well Performance page)
// -----------------------------------------------------------------------------
// Release 5.3, lane 5.3/L2 — the worst-case discharge (WCD) part of Well Performance (docs/V5X-PLAN.md §5.3.7 page part; Wave-0 correction
// W0-C1: ids wpv_wcd_* — the page hands only wpv_* controls to an extension's change() — and the inputs card carries data-no-persist, so the
// generic autosave never stores them and the re-fill from the authoritative M.wcd wins after a revisit or a well switch).
//
// Registered as window.WTS_wellperf_ext.wcd (the page's extension hooks, called at call time in name order):
//   stepHtml(5)  the card "Worst-case discharge — inputs" on step ⑤ System (.rp-skip + data-no-persist): paths (on / weight; open-hole size,
//                shoe MD, roughness), uncertain inputs (distribution and values in the display units; the kmult / skin rows are off for a
//                non-Darcy inflow model with the WTS_wp_sens message), n, seed, keep restrictions, zero skin, Run (a Job) — Cancel is the page's
//   resHtml()    '' until a WCD result exists in memory (so the page report before a run is unchanged); after a run one rbox
//                "Worst-case discharge" inside #wp_res: the run spec echoed, a table per path (base, P90 / P50 / P10, mean, failed, floor-up,
//                exit check, exit pressure / sonic), the weighted rate, the highest credible rate, the sandface AOF bound, a histogram, the
//                provisional label, "engineering screening — not a regulatory submission" and a stale chip on wts:wellperf-model-changed
//   change(el)   one edited control → one field of M.wcd through WTS_wp_model.write (the other fields keep their stored canonical values)
//   render()     re-fills the controls from M.wcd in the display units (except the control being edited) and redraws the result box
//   studies() / csv() / notes()   report and Quick Report capture once a result exists (nothing before a run)
//   reset()      clears the result (a well switch, a project open)
// The run: WTS_wp_wcd.job through the page's Job driver (WTS_wellperf_page.ui().drive — main-thread slices, one solve per slice, cancel).
// PRiSM_runAsync kind 'study' would abort a running Studies-tab job and vice versa (W53-C8), so the page driver is used. Results are never
// stored: WTS_state.wcd = {result, ts, stale} in memory only. Field units in the engine; display units on the card.
// No timers, polling or function wrapping.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wellperf_ext.wcd';
    var PATHS = ['tubing', 'annulus', 'openhole'], KEYS = ['pr', 'kmult', 'skin', 'gor', 'cgr', 'wc'];
    var PATH_T = { tubing: 'Tubing (open tubing, choke and flowline removed)', annulus: 'Annulus (casing × tubing)', openhole: 'Open hole (string out)' };
    var KEY_T = { pr: 'Reservoir pressure p̄r', kmult: 'Permeability multiplier on k·h', skin: 'Skin S', gor: 'Producing GOR', cgr: 'Condensate-gas ratio', wc: 'Water cut' };
    var KEY_CAT = { pr: ['pressureA', 'psia'], kmult: [null, '×'], skin: [null, ''], gor: ['gor', 'scf/STB'], cgr: ['cgr', 'STB/MMscf'], wc: ['percent', '%'] };
    var DIST_T = { none: 'none', uniform: 'uniform', tri: 'triangular', logn: 'lognormal' };
    // the values a distribution reads: only those stand in the row (the others keep what was typed)
    var USES = { none: [], uniform: ['lo', 'hi'], tri: ['lo', 'mode', 'hi'], logn: ['p90', 'p10'] }, F_T = { lo: 'Low', mode: 'Mode', hi: 'High', p90: 'P90', p10: 'P10' };
    var FIELDS = ['lo', 'mode', 'hi', 'p90', 'p10'];
    var S = { res: null, stale: false, ts: null, key: null };   // key: the page's model key (ui().mkey) of the run — the Studies rule for staleness

    function P() { var p = G.WTS_wellperf_page; return p && p.ui ? (typeof p.ui === 'function' ? p.ui() : null) : null; }
    function _byId(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _num(v) { if (v === null || v === undefined || v === '') return null; var x = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return _fin(x) ? x : null; }
    function _clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function _C() { var C = G.WTS_wp_wcd; return C && !C.NOT_BUILT && typeof C.job === 'function' ? C : null; }
    function _model() { var Mm = G.WTS_wp_model; try { return Mm && typeof Mm.read === 'function' ? Mm.read() : null; } catch (e) { return null; } }
    function _rec() { var M = _model(), C = _C(); var r = M && M.wcd ? M.wcd : null; return C ? C.spec(r) : (r || {}); }
    function _dv(p, v, cat) { return (p && cat && _fin(v)) ? p.dv(v, cat) : v; }
    function _fromD(p, v, cat) { return (p && cat && _fin(v)) ? p.fromDisp(v, cat) : v; }
    function _lab(p, cat, imp) { return (p && cat) ? p.lab(cat, imp) : imp; }
    function _show(v) { return _fin(v) ? String(Math.round(v * 1e6) / 1e6) : ''; }
    function _unc(R, k) { return (R.unc || []).filter(function (u) { return u.key === k; })[0] || { key: k, dist: 'none' }; }
    // applicability of the uncertain inputs for the current model (WTS_wp_sens.vars: fluid type and inflow model)
    function _appl(M) {
        var S0 = G.WTS_wp_sens, out = {}, list = [];
        try { list = S0 && typeof S0.vars === 'function' && M ? S0.vars(M) : []; } catch (e) { list = []; }
        var by = {}; list.forEach(function (v) { by[v.key] = v; });
        KEYS.forEach(function (k) { var v = by[k === 'kmult' ? 'kh' : k]; out[k] = v ? (v.applicable ? null : (v.why || 'does not apply')) : null; });
        return out;
    }

    // ── step ⑤ inputs card ──────────────────────────────────────────────────────────────────────────────────────────────────────────
    function stepHtml(n) {
        if (n !== 5 || !_C()) return null;
        var p = P(), R = _rec(), M = p && p.ST && p.ST.M ? p.ST.M : _model(), ap = _appl(M);
        var rows = PATHS.map(function (k) {
            var x = R.paths[k] || {};
            var extra = k === 'openhole' ? '<div class="wpw-oh" style="display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center">' +
                '<label for="wpv_wcd_hole">Hole size (' + _esc(_lab(p, 'lengthSmall', 'in')) + ')</label><input id="wpv_wcd_hole" type="number" step="any" inputmode="decimal" value="' + _esc(_show(_dv(p, x.holeId_in, 'lengthSmall'))) + '">' +
                '<label for="wpv_wcd_shoe">Shoe MD (' + _esc(_lab(p, 'length', 'ft')) + ')</label><input id="wpv_wcd_shoe" type="number" step="any" inputmode="decimal" value="' + _esc(_show(_dv(p, x.shoeMd, 'length'))) + '">' +
                '<label for="wpv_wcd_ohr">Open-hole roughness (' + _esc(_lab(p, 'lengthSmall', 'in')) + ', blank = ' + _esc(_show(_dv(p, 0.06, 'lengthSmall'))) + ' ' + _esc(_lab(p, 'lengthSmall', 'in')) + ')</label><input id="wpv_wcd_ohr" type="number" step="any" inputmode="decimal" value="' + _esc(_show(_dv(p, x.rough_in, 'lengthSmall'))) + '"></div>' : '';
            return '<tr><td><label for="wpv_wcd_on_' + k + '"><input type="checkbox" id="wpv_wcd_on_' + k + '"' + (x.on ? ' checked' : '') + '> ' + _esc(PATH_T[k]) + '</label></td>' +
                '<td><input id="wpv_wcd_w_' + k + '" type="number" step="any" min="0" max="1" inputmode="decimal" aria-label="' + _esc('Weight of the ' + (k === 'openhole' ? 'open hole' : k) + ' path') + '" value="' + _esc(_show(x.w)) + '"></td></tr>' +
                (extra ? '<tr class="wpw-ohr' + (x.on ? '' : ' wp-off') + '"><td colspan="2">' + extra + '</td></tr>' : '');
        }).join('');
        var urows = KEYS.map(function (k) {
            var u = _unc(R, k), why = ap[k], cat = KEY_CAT[k];
            var sel = '<select id="wpv_wcd_d_' + k + '" aria-label="' + _esc(KEY_T[k] + ' distribution') + '"' + (why ? ' disabled title="' + _esc(why) + '"' : '') + '>' +
                Object.keys(DIST_T).map(function (d) { return '<option value="' + d + '"' + (u.dist === d ? ' selected' : '') + '>' + _esc(DIST_T[d]) + '</option>'; }).join('') + '</select>';
            var ins = FIELDS.map(function (f) {
                return '<span class="wpw-v' + ((USES[u.dist] || []).indexOf(f) < 0 ? ' wp-off' : '') + '" data-f="' + f + '"><label for="wpv_wcd_' + f + '_' + k + '">' + F_T[f] + '</label><input id="wpv_wcd_' + f + '_' + k + '" type="number" step="any" inputmode="decimal" aria-label="' + _esc(KEY_T[k] + ' ' + ({ lo: 'low', hi: 'high', p90: 'P90', p10: 'P10' }[f] || f)) + '" value="' + _esc(_show(_dv(p, u[f], cat[0]))) + '"' + (why ? ' disabled' : '') + '></span>';
            }).join('');
            var ul = _lab(p, cat[0], cat[1]);
            return '<tr><td>' + _esc(KEY_T[k]) + (ul ? ' <span class="wp-u">(' + _esc(ul) + ')</span>' : '') + '</td><td>' + sel + '</td><td class="wpw-vs' + (why ? ' is-why' : '') + '">' + (why ? '<span class="wpw-why">' + _esc(why) + '</span>' : '') + ins + '</td></tr>';
        }).join('');
        return '<div class="card rp-skip" id="wpv_wcd_card" data-no-persist data-no-stack style="display:flex;flex-direction:column"><div class="card-title">Worst-case discharge — inputs</div>' +
            '<div class="wp-note" id="wpv_wcd_note">Each path flows with the choke and the flowline removed, from the lowest stable exit pressure (zero gauge, or the floor the solve allows). ' +
            'Weights of the paths that are on must sum to 1. Uncertain inputs are sampled independently with the seed (Monte Carlo). Provisional — engineering screening, not a regulatory submission.</div>' +
            '<div class="wp-tw"><table class="dtable"><thead><tr><th>Path</th><th>Weight</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
            '<div class="wp-tw"><table class="dtable"><thead><tr><th>Uncertain input</th><th>Distribution</th><th>Values</th></tr></thead><tbody>' + urows + '</tbody></table></div>' +
            '<div class="fg wts-line">' +
            '<div class="fg-item"><label for="wpv_wcd_n">Samples n (20–1000)</label><input id="wpv_wcd_n" type="number" step="1" min="20" max="1000" value="' + _esc(R.n) + '"></div>' +
            '<div class="fg-item"><label for="wpv_wcd_seed">Seed</label><input id="wpv_wcd_seed" type="number" step="1" min="0" value="' + _esc(R.seed) + '"></div>' +
            '<div class="fg-item wp-check"><label for="wpv_wcd_keep"><input type="checkbox" id="wpv_wcd_keep"' + (R.keepRestrictions ? ' checked' : '') + '> Keep the downhole restrictions</label></div>' +
            '<div class="fg-item wp-check"><label for="wpv_wcd_zskin"><input type="checkbox" id="wpv_wcd_zskin"' + (R.zeroSkin ? ' checked' : '') + '> Zero skin (Darcy inflow models)</label></div></div>' +
            '<div class="wp-btns"><button type="button" class="wts-b wp-run" data-act="wcdrun" id="wpv_wcd_run">Run the worst case</button></div>' +
            '<div id="wpv_wcd_job" class="rp-skip"></div><div id="wpv_wcd_msg" class="rp-skip"></div></div>';
    }

    // the size, shoe and roughness of the open hole stand there while that path is on
    function _ohShow(on) { var r = (_byId('wpv_wcd_hole') || {}).closest ? _byId('wpv_wcd_hole').closest('tr') : null; if (r && r.classList) r.classList.toggle('wp-off', !on); }

    function _valShow(k, dist) { FIELDS.forEach(function (f) { var e = _byId('wpv_wcd_' + f + '_' + k), s = e && e.closest ? e.closest('.wpw-v') : null; if (s && s.classList) s.classList.toggle('wp-off', (USES[dist] || []).indexOf(f) < 0); }); }

    // one edited control → one field of the stored record
    function _patch(el) {
        var p = P(), R = _clone(_rec()), id = el.id, raw = String(el.value == null ? '' : el.value).trim(), num = raw === '' ? null : _num(raw);
        var m;
        if ((m = /^wpv_wcd_on_(tubing|annulus|openhole)$/.exec(id))) { R.paths[m[1]].on = !!el.checked; if (m[1] === 'openhole') _ohShow(el.checked); return R; }
        if ((m = /^wpv_wcd_w_(tubing|annulus|openhole)$/.exec(id))) { R.paths[m[1]].w = num == null ? 0 : num; return R; }
        if (id === 'wpv_wcd_hole') { R.paths.openhole.holeId_in = num == null ? null : _fromD(p, num, 'lengthSmall'); return R; }
        if (id === 'wpv_wcd_shoe') { R.paths.openhole.shoeMd = num == null ? null : _fromD(p, num, 'length'); return R; }
        if (id === 'wpv_wcd_ohr') { R.paths.openhole.rough_in = num == null ? null : _fromD(p, num, 'lengthSmall'); return R; }
        if (id === 'wpv_wcd_n') { R.n = num == null ? 200 : Math.max(20, Math.min(1000, Math.round(num))); return R; }
        if (id === 'wpv_wcd_seed') { R.seed = num == null ? 1 : Math.max(0, Math.round(Math.abs(num))); return R; }
        if (id === 'wpv_wcd_keep') { R.keepRestrictions = !!el.checked; return R; }
        if (id === 'wpv_wcd_zskin') { R.zeroSkin = !!el.checked; return R; }
        if ((m = /^wpv_wcd_(d|lo|mode|hi|p90|p10)_(pr|kmult|skin|gor|cgr|wc)$/.exec(id))) {
            var k = m[2], u = _unc(R, k);
            if (!R.unc.some(function (x) { return x.key === k; })) { u = { key: k, dist: 'none', lo: null, mode: null, hi: null, p90: null, p10: null }; R.unc.push(u); }
            if (m[1] === 'd') { u.dist = raw || 'none'; _valShow(k, u.dist); }
            else u[m[1]] = num == null ? null : _fromD(p, num, KEY_CAT[k][0]);
            R.unc.sort(function (a, b) { return KEYS.indexOf(a.key) - KEYS.indexOf(b.key); });
            return R;
        }
        return null;
    }
    function change(el) {
        if (!el || !el.id || el.id.indexOf('wpv_wcd_') !== 0) return false;
        var Mm = G.WTS_wp_model; if (!Mm || typeof Mm.write !== 'function' || !_C()) return true;
        var R = _patch(el); if (!R) return true;
        var r = Mm.write({ wcd: R }), box = _byId('wpv_wcd_msg');
        if (box) box.innerHTML = (r && !r.ok) ? '<div class="wp-v fail" style="color:var(--red)">✗ ' + _esc((r.errors || []).join(' ') || r.code) + '</div>' : '';
        return true;
    }
    // re-fill from M.wcd in the display units (a unit switch, a well switch, a project open), except the control being edited
    function render(live) {
        if (live) return;                                    // a drag solve: nothing of this part changes
        _staleCheck();
        if (!_byId('wpv_wcd_card')) { _mount(); return; }
        var p = P(), R = _rec(), ae = (typeof document !== 'undefined') ? document.activeElement : null, M = p && p.ST && p.ST.M ? p.ST.M : _model(), ap = _appl(M);
        var put = function (id, v, chk) { var e = _byId(id); if (!e || e === ae) return; if (chk) e.checked = !!v; else e.value = v; };
        PATHS.forEach(function (k) { var x = R.paths[k] || {}; put('wpv_wcd_on_' + k, x.on, true); put('wpv_wcd_w_' + k, _show(x.w)); });
        var oh = R.paths.openhole || {}; _ohShow(oh.on);
        put('wpv_wcd_hole', _show(_dv(p, oh.holeId_in, 'lengthSmall'))); put('wpv_wcd_shoe', _show(_dv(p, oh.shoeMd, 'length'))); put('wpv_wcd_ohr', _show(_dv(p, oh.rough_in, 'lengthSmall')));
        KEYS.forEach(function (k) {
            var u = _unc(R, k), why = ap[k];
            put('wpv_wcd_d_' + k, u.dist || 'none'); _valShow(k, u.dist || 'none');
            var d = _byId('wpv_wcd_d_' + k); if (d) { d.disabled = !!why; if (why) d.setAttribute('title', why); else d.removeAttribute('title'); }
            FIELDS.forEach(function (f) { put('wpv_wcd_' + f + '_' + k, _show(_dv(p, u[f], KEY_CAT[k][0]))); var e = _byId('wpv_wcd_' + f + '_' + k); if (e) e.disabled = !!why; });
        });
        put('wpv_wcd_n', String(R.n)); put('wpv_wcd_seed', String(R.seed)); put('wpv_wcd_keep', R.keepRestrictions, true); put('wpv_wcd_zskin', R.zeroSkin, true);
        _mount();
    }

    // ── the result box ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _rc(r) { return r && r.rateUnit === 'Mscf/d' ? ['gasRateSmall', 'Mscf/d'] : ['liquidRate', 'STB/d']; }
    function _q(p, r, v) { var c = _rc(r); return _fin(v) ? p.u(v, c[0], 0, c[1]) : '—'; }
    function _distTxt(p, u) {
        var c = KEY_CAT[u.key], f = function (v) { return _fin(v) ? p.fmt(_dv(p, v, c[0]), 3) : '—'; }, un = _lab(p, c[0], c[1]);
        if (u.dist === 'uniform') return 'uniform ' + f(u.lo) + ' … ' + f(u.hi) + (un ? ' ' + un : '');
        if (u.dist === 'tri') return 'triangular ' + f(u.lo) + ' / ' + f(u.mode) + ' / ' + f(u.hi) + (un ? ' ' + un : '');
        if (u.dist === 'logn') return 'lognormal P90 ' + f(u.p90) + ', P10 ' + f(u.p10) + (un ? ' ' + un : '');
        return 'none';
    }
    function _inner() {
        var p = P(), r = S.res; if (!p || !r) return '';
        var row = function (l, v) { return '<div class="rrow"><span class="rl">' + _esc(l) + '</span><span class="rv">' + _esc(v) + '</span></div>'; };
        var warn = function (t) { return '<div class="wp-v warn" style="color:var(--yellow)">⚠ ' + _esc(t) + '</div>'; };
        var sp = r.spec || {}, h = '<div class="rbox' + (S.stale ? ' wts-old' : '') + '" id="wpv_wcd_rbox"><div class="rbox-title">Worst-case discharge' + (S.stale ? ' <span class="wts-oldchip rp-skip" id="wpv_wcd_stale" role="status">Inputs changed</span>' : '') + '</div>';
        if (!r.paths) { h += '<div class="wp-v fail" style="color:var(--red)">✗ ' + _esc((r.errors || [])[0] || r.code || 'no result') + '</div></div>'; return h; }
        var on = r.paths.filter(function (x) { return x.on; });
        h += '<div class="wp-txt">'; h += row('Paths (weight)', on.map(function (x) { return x.label + ' ' + p.fmt(x.w, 3); }).join(' · ') || 'none');
        var act = (sp.unc || []).filter(function (u) { return u.dist !== 'none'; });
        h += row('Uncertain inputs', act.length ? act.map(function (u) { return KEY_T[u.key] + ': ' + _distTxt(p, u); }).join('; ') : 'none (percentiles = the base rate)');
        h += row('Samples n / seed', String(r.n) + ' / ' + String(r.seed));
        h += row('Options', (sp.keepRestrictions ? 'restrictions kept' : 'restrictions dropped') + ', ' + (sp.zeroSkin ? 'zero skin' : 'skin as entered') + ', choke and flowline removed') + '</div>';
        var c = _rc(r), rl = _lab(p, c[0], c[1]);
        h += '<div class="wp-tw"><table class="dtable"><thead><tr><th>Path</th><th>Base (' + _esc(rl) + ')</th><th>P90 (low)</th><th>P50</th><th>P10 (high)</th><th>Mean</th><th>Failed</th><th>Floor-up</th><th>Exit Mach &gt; 1.05</th><th>Exit (' + _esc(_lab(p, 'pressureG', 'psig')) + ')</th></tr></thead><tbody>' +
            on.map(function (x) {
                var m = x.mc || {}, f0 = function (v) { return _fin(v) ? p.fmt(_dv(p, v, c[0]), 0) : '—'; }, e = x.base && x.base.exit;
                return '<tr><td>' + _esc(x.label) + '</td><td class="num">' + (x.base ? f0(x.base.q) : '—') + '</td><td class="num">' + f0(m.P90) + '</td><td class="num">' + f0(m.P50) + '</td><td class="num">' + f0(m.P10) + '</td><td class="num">' + f0(m.mean) +
                    '</td><td class="num">' + (_fin(m.failed) ? m.failed : '—') + '</td><td class="num">' + (_fin(m.floorUp) ? m.floorUp : '—') + '</td><td class="num">' + (_fin(m.exitCheck) ? m.exitCheck : '—') +
                    '</td><td>' + (x.base ? _esc(p.fmt(_dv(p, x.base.thp_psig, 'pressureG'), 1) + (e && e.sonic ? ' (sonic)' : '')) : '—') + '</td></tr>';
            }).join('') + '</tbody></table></div>';
        h += row('Probability-weighted rate (on the means)', r.weighted ? _q(p, r, r.weighted.q) : '✗ the weights of the paths that are on do not sum to 1');
        if (r.maxP10) h += row('Highest credible rate (largest P10)', _q(p, r, r.maxP10.q) + ' — ' + ((r.paths.filter(function (x) { return x.key === r.maxP10.key; })[0] || {}).label || r.maxP10.key));
        if (_fin(r.aof)) h += row('Sandface AOF (upper bound, no wellbore)', _q(p, r, r.aof));
        // without an uncertain input every path is one solve: a histogram of one number says nothing
        if (!act.length) h += '<div class="wp-v info">ℹ No spread: one solve per path. Give an input a distribution to see the histogram.</div>'; else h += '<div class="chart-wrap"><canvas id="wp_cv_wcd" width="640" height="220" aria-label="Worst-case discharge: histogram of the sampled rates per path"></canvas></div>';
        on.forEach(function (x) {
            if (!x.ok) h += '<div class="wp-v fail" style="color:var(--red)">✗ ' + _esc(x.label + ': ' + (x.reason || 'does not flow')) + '</div>';
            (x.notes || []).forEach(function (n) { h += warn(x.label + ': ' + n.msg); });
        });
        (r.warnings || []).forEach(function (w) { h += warn(w.msg); });
        h += warn('Worst-case discharge: ' + (r.label || 'provisional — not verified against a published example') + '. ' + (r.screening || 'engineering screening — not a regulatory submission') + '.');
        return h + '</div>';
    }
    // a scalar edit (p̄r, GOR, WC, the inflow model …) changes the page's model key without a table write: stale as well (the Studies rule)
    function _staleCheck() {
        var p = P(); if (!S.res || S.stale || !p || !p.ST || !p.ST.M || typeof p.mkey !== 'function' || S.key == null) return;
        if (p.mkey(p.ST.M) !== S.key) { S.stale = true; if (G.WTS_state && G.WTS_state.wcd) G.WTS_state.wcd.stale = true; }
    }
    function resHtml() { return (S.res && _C()) ? '<div id="wpv_wcd_wrap" data-wts-view="r_wcd">' + _inner() + '</div>' : ''; }
    // put the box into #wp_res after a run (resHtml was '' when the page rendered): before #wp_valid, the element that follows the
    // extension blocks in #wp_res
    function _mount() {
        var w = _byId('wpv_wcd_wrap');
        if (!S.res) { if (w && w.parentNode) w.parentNode.removeChild(w); return; }
        if (!w) {
            var anchor = _byId('wp_valid'); if (!anchor || !anchor.parentNode || typeof document === 'undefined') return;
            w = document.createElement('div'); w.id = 'wpv_wcd_wrap'; w.setAttribute('data-wts-view', 'r_wcd'); if (anchor.parentNode.id !== 'wp_res') anchor = anchor.parentNode; anchor.parentNode.insertBefore(w, anchor);
        }
        w.innerHTML = _inner();
        _drawHist();
    }
    function _drawHist() {
        var cv = _byId('wp_cv_wcd'), r = S.res, p = P(); if (!cv || !cv.getContext || !r || !r.paths || !p) return;
        var ctx = cv.getContext('2d'); if (!ctx) return;
        var on = r.paths.filter(function (x) { return x.on && x.mc && x.mc.hist && x.mc.hist.length; }); if (!on.length) return;
        var Wd = +cv.width || 640, Ht = +cv.height || 220, L = 46, R0 = 10, T = 14, B = 28;
        var lo = Math.min.apply(null, on.map(function (x) { return x.mc.min; })), hi = Math.max.apply(null, on.map(function (x) { return x.mc.max; }));
        if (!(hi > lo)) hi = lo + 1;
        var nMax = Math.max.apply(null, on.map(function (x) { return Math.max.apply(null, x.mc.hist.map(function (b) { return b.n; })); })) || 1;
        var X = function (v) { return L + (v - lo) / (hi - lo) * (Wd - L - R0); }, Y = function (n) { return T + (1 - n / nMax) * (Ht - T - B); };
        var css = (typeof getComputedStyle === 'function' && typeof document !== 'undefined') ? getComputedStyle(document.documentElement) : null;
        var col = function (n, d) { var v = css && css.getPropertyValue ? String(css.getPropertyValue(n)).trim() : ''; return v || d; };
        var cols = [col('--accent', '#4a90e2'), col('--green', '#3fb950'), col('--yellow', '#d29922')];
        ctx.clearRect(0, 0, Wd, Ht);
        ctx.strokeStyle = col('--text3', '#888'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L, Ht - B); ctx.lineTo(Wd - R0, Ht - B); ctx.stroke();
        on.forEach(function (x, i) {
            ctx.globalAlpha = 0.45; ctx.fillStyle = cols[i % cols.length];
            x.mc.hist.forEach(function (b) { if (b.n > 0) ctx.fillRect(X(b.lo), Y(b.n), Math.max(1, X(b.hi) - X(b.lo) - 1), (Ht - B) - Y(b.n)); });
            ctx.globalAlpha = 1; ctx.font = '11px sans-serif'; ctx.fillText(x.label, Wd - 110, T + 12 * (i + 1));
        });
        var c = _rc(r);
        ctx.fillStyle = col('--text2', '#999'); ctx.font = '11px sans-serif';
        ctx.fillText(p.fmt(_dv(p, lo, c[0]), 0), L, Ht - 8); ctx.fillText(p.fmt(_dv(p, hi, c[0]), 0) + ' ' + _lab(p, c[0], c[1]), Wd - 120, Ht - 8);
    }

    // ── actions, report hooks ──────────────────────────────────────────────────────────────────────────────────────────────────────
    function act(a) {
        if (a !== 'wcdrun') return false;
        var p = P(), C = _C(), msg = _byId('wpv_wcd_msg'); if (!p || !C) return true;
        var M = p.ST && p.ST.M ? p.ST.M : _model(); if (!M) return true;
        var key = typeof p.mkey === 'function' ? p.mkey(M) : null;
        var spec = _rec(), on = PATHS.filter(function (k) { return spec.paths[k].on; });
        if (!on.length) { if (msg) msg.innerHTML = p.vHtml({ st: 'warn', t: '⚠ Switch at least one path on.' }); return true; }
        if (msg) msg.innerHTML = '';
        p.drive(C.job(M, spec), function (r) {
            if (!r) return;
            S.res = r; S.stale = false; S.ts = Date.now(); S.key = key;
            G.WTS_state = G.WTS_state || {};
            G.WTS_state.wcd = { result: r, ts: S.ts, stale: false };
            _mount();
            if (typeof p.renderStudies === 'function') { try { p.renderStudies(); } catch (e) { /* the page's own error handling */ } }
            if (typeof p.renderNotes === 'function') { try { p.renderNotes(); } catch (e) { /* idem */ } }
        }, 'Worst-case discharge', 'wpv_wcd_job', 'wcd');
        return true;
    }
    function studies() {
        var p = P(), r = S.res; if (!p || !r || !r.paths) return null;
        var rows = [];
        if (r.weighted) rows.push(['Worst-case discharge, weighted' + (S.stale ? ' (previous inputs)' : ''), _q(p, r, r.weighted.q)]);
        if (r.maxP10) rows.push(['Worst-case discharge, highest P10', _q(p, r, r.maxP10.q)]);
        return rows.length ? { rows: rows } : null;
    }
    function csv() {
        var r = S.res; if (!r || !r.paths) return [];
        var L = ['Worst-case discharge (' + (r.label || '') + '; ' + (r.screening || '') + ')', 'Path,Weight,Base (' + r.rateUnit + '),P90,P50,P10,Mean,Failed,FloorUp,ExitCheck,Exit psig,Sonic'];
        r.paths.filter(function (x) { return x.on; }).forEach(function (x) {
            var m = x.mc || {}, b = x.base || {};
            L.push([x.key, x.w, b.q, m.P90, m.P50, m.P10, m.mean, m.failed, m.floorUp, m.exitCheck, b.thp_psig, b.exit && b.exit.sonic ? 'yes' : 'no'].map(function (v) { return v == null ? '' : String(v); }).join(','));
        });
        L.push('Weighted (mean basis),' + (r.weighted ? r.weighted.q : '') + ',seed ' + r.seed + ',n ' + r.n);
        return [L.join('\n')];
    }
    function notes() {
        if (!S.res) return [];
        return ['Worst-case discharge (provisional — not verified against a published example; engineering screening, not a regulatory submission): each path is the well model with the choke and the flowline removed, solved by the same nodal solve at the lowest stable exit pressure of the ladder 0 … 500 psig; the open hole is a pseudo-string of the hole size from the shoe to TD; gas exits are held at or below the speed of sound; Monte Carlo on independent inputs with the seeded generator, failed samples count as zero; P90 is the low percentile; the weighted rate uses the entered weights on the path means.'];
    }
    function reset() {
        S.res = null; S.stale = false; S.ts = null; S.key = null;
        if (G.WTS_state && G.WTS_state.wcd) G.WTS_state.wcd = null;
        var w = _byId('wpv_wcd_wrap'); if (w && w.parentNode) w.parentNode.removeChild(w);
    }
    function resize() { _drawHist(); }
    function old(a) { if (a !== 'wcdrun') return null; _staleCheck(); return !S.res || S.stale; }      // the main button of the page is orange then

    var X = G.WTS_wellperf_ext = G.WTS_wellperf_ext || {};   // merge, never replace
    X.wcd = { stepHtml: stepHtml, resHtml: resHtml, render: render, act: act, change: change, studies: studies, csv: csv, notes: notes, reset: reset, resize: resize, old: old };
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf(NAME); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('wts:wellperf-model-changed', function () {
            if (!S.res) return;
            S.stale = true; if (G.WTS_state && G.WTS_state.wcd) G.WTS_state.wcd.stale = true;
            var t = _byId('wpv_wcd_rbox'); if (t) _mount();
        });
    }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, E = G.WTS_wellperf_ext && G.WTS_wellperf_ext.wcd;
    if (!(E && typeof E.resHtml === 'function' && E.act('other') === false && E.resHtml() === '') && typeof console !== 'undefined') console.error('[wp-wcdui self-test] extension malformed');
})();
