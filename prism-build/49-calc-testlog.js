// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 plug-in calculator — Test Data Sheet (route testlog, ids tl_*), release 5.0 lane L1
// (docs/V5-PLAN.md §3.1, §4.1; contract tests/_v5-l1-shapes.js). Engine: WTS_testlog (49-calc-testlog-engine.js).
//
//   ① Set-up card (oil / gas / water modes, meter factor, shrinkage, API and temperatures for CTL, orifice meter run, local
//     atmospheric pressure, tolerances, clean-up criteria) — id'd controls, autosaved to wts_page_testlog by the host.
//   ② Readings grid — cells have NO ids (they are not page scalars) and the grid is .rp-skip (kept out of reports); the rows
//     are stored canonical (field units) in wts_testlog_rows through WTS_lsSet (≤ 400 kB; a larger sheet is not saved and a
//     notice says so). A cell converts from the display unit system only when it is edited (no round-trip drift). Text cells
//     read the app number format (decimal comma) through WTS_numFormat.parse. Add / insert / delete rows, paste a block
//     (from a spreadsheet: tab, semicolon or comma separated), Import… (WTS_import when built), Fill from historian (a button
//     press; WTS_historian.query 'twa' buckets for pressures, temperatures and rates, raw samples for meters and the choke (6.1) — no
//     polling), CSV export (cell rule as the host _csvCell).
//   ③ Periods table #tl_res (.rbox, table.dtable, ✓ / ⚠ verdicts, Notes) ④ clean-up advisory ⑤ data checks
//   ⑥ hand-offs: Send to PRiSM (writes PRiSM events with stable ids — a re-send updates them — and seeds the rate history),
//     Copy to Gas Deliverability (CSV in its import format on the clipboard), Copy to Well Performance tests (after a confirm).
//
// Publishes window.calcTestLog, WTS_state.testlog = {ok, periods, findings, ts}, document event 'wts:testlog-changed'
// {wellId, periods: n, rows: n}, and WTS_testlog_store.load() → {rows, setup} (the engine's no-argument calls).
// No timers, polling or function wrapping.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var KEY = 'testlog', ROWS_KEY = 'wts_testlog_rows', PAGE_KEY = 'wts_page_testlog', CAP = 400000, VIEW = 400, MAXROWS = 5000;
    var ST = { rows: null, setup: null, page: 0, msg: '', last: null };

    function _doc() { return typeof document !== 'undefined' ? document : null; }
    function $(id) { var d = _doc(); return d ? d.getElementById(id) : null; }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _ls() { try { return G.localStorage || null; } catch (e) { return null; } }
    function _U() { var U = G.WTS_units; return (U && typeof U.getSystem === 'function' && typeof U.convertCategory === 'function') ? U : null; }
    function _metric() { var U = _U(); return !!(U && U.getSystem() === 'metric'); }
    function _dc() { var N = G.WTS_numFormat; try { return !!(N && N.decimalComma && N.decimalComma()); } catch (e) { return false; } }
    function _parse(s) {
        s = String(s == null ? '' : s).trim();
        if (s === '') return null;
        var N = G.WTS_numFormat, v = (N && typeof N.parse === 'function') ? N.parse(s) : parseFloat(s.replace(',', '.'));
        return _fin(v) ? v : NaN;
    }
    function _fmt(v, d) {
        if (!_fin(v)) return '—';
        return (typeof G.WTS_fmtNum === 'function') ? G.WTS_fmtNum(v, d, d) : Number(v).toFixed(d);
    }
    function _uf(v, cat, d, imp, dMet) {
        if (!_fin(v)) return '—';
        var U = _U();
        if (U && _metric() && cat && typeof U.format === 'function') { var f = U.format(v, cat); return _fmt(f.value, dMet == null ? d : dMet) + ' ' + f.label; }
        return _fmt(v, d) + (imp ? ' ' + imp : '');
    }
    function _ulab(cat, imp) { var U = _U(); if (U && _metric() && cat && typeof U.format === 'function') return U.format(1, cat).label; return imp; }
    function _toDisp(v, cat) { var U = _U(); return (U && cat && _metric()) ? U.convertCategory(v, cat, 'imperial', 'metric') : v; }
    function _fromDisp(v, cat) { var U = _U(); return (U && cat && _metric()) ? U.convertCategory(v, cat, 'metric', 'imperial') : v; }
    function _cellText(v, cat) {
        if (!_fin(v)) return '';
        var x = _toDisp(v, cat), s = String(Number(Number(x).toPrecision(10)));
        return _dc() ? s.replace('.', ',') : s;
    }
    function _csvCell(v) {
        if (typeof G.WTS_csvCell === 'function') { var h = String(G.WTS_csvCell(v)); return (h.indexOf(';') !== -1 && h.charAt(0) !== '"') ? '"' + h.replace(/"/g, '""') + '"' : h; }   // + ';' (the 1,5 separator)
        var s = v == null ? '' : String(v);
        if (/^[=+\-@\t\r]/.test(s) && !/^[-+]?(\d+[.,]?\d*|[.,]\d+)([eE][-+]?\d+)?$/.test(s)) s = "'" + s;
        return /[",;\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }

    // ── storage ───────────────────────────────────────────────────────
    function _rowsLoad() {
        var ls = _ls(), raw = null;
        try { raw = ls ? ls.getItem(ROWS_KEY) : null; } catch (e) { raw = null; }
        if (!raw) return [];
        try { var o = JSON.parse(raw); return (o && Array.isArray(o.rows)) ? o.rows.slice(0, MAXROWS) : (Array.isArray(o) ? o.slice(0, MAXROWS) : []); } catch (e) { return []; }
    }
    function _clean(r) {   // the stored row: input fields only (no computed values)
        var o = {};
        ['t', 'clock', 'period', 'kind', 'event', 'choke_64', 'ck_leg', 'whp_psig', 'whp2_psig', 'wht_F', 'csg_psig', 'dsc_psig', 'dsc_F', 'sep_psig', 'sep_F',
            'oil', 'gas', 'water', 'bsw_pct', 'sand_pptb', 'sand_lbd', 'h2s_ppm', 'co2_pct', 'cl_ppm', 'gauge', 'sample', 'remark'].forEach(function (k) {
            var v = r[k];
            if (v === null || v === undefined || v === '') return;
            if (typeof v === 'object') { var c = {}, any = false; Object.keys(v).forEach(function (kk) { if (v[kk] !== null && v[kk] !== undefined && v[kk] !== '') { c[kk] = v[kk]; any = true; } }); if (any) o[k] = c; }
            else o[k] = v;
        });
        return o;
    }
    function _rowsSave(rows) {
        var s = JSON.stringify({ v: 1, rows: rows.map(_clean) });
        if (s.length > CAP) { ST.msg = 'The sheet is ' + Math.round(s.length / 1024) + ' kB: more than the ' + Math.round(CAP / 1000) + ' kB this device keeps for it — the last changes were NOT saved. Press Save to write the project to a file, or remove rows.'; return false; }
        var ok = false;
        try { ok = (typeof G.WTS_lsSet === 'function') ? G.WTS_lsSet(ROWS_KEY, s) !== false : (_ls() ? (_ls().setItem(ROWS_KEY, s), true) : false); } catch (e) { ok = false; }   /* ls-raw: no host (smoke stub) */
        if (!ok) ST.msg = 'The readings could not be saved on this device (storage full or unavailable).';
        return ok;
    }
    function _savedScalars() {
        var ls = _ls(), raw = null;
        try { raw = ls ? ls.getItem(PAGE_KEY) : null; } catch (e) { raw = null; }
        try { var o = raw ? JSON.parse(raw) : null; return (o && o.f && typeof o.f === 'object') ? o.f : {}; } catch (e) { return {}; }
    }

    // ── set-up (scalars → engine set-up; canonical values) ────────────
    var NUM = { mf: 'tl_mf', shrink: 'tl_shrink', api_obs: 'tl_api', t_hyd_F: 'tl_thyd', t_line_F: 'tl_tline', D_in: 'tl_D', d_in: 'tl_d', sg: 'tl_sg', co2_pct: 'tl_co2', h2s_pct: 'tl_h2s',
        n2_pct: 'tl_n2', mu_cp: 'tl_mu', k: 'tl_k', patm_psia: 'tl_patm', window_rows: 'tl_win', tol_pct: 'tl_tol', gapMax_h: 'tl_gap', frozenN: 'tl_frozen', dual_psi: 'tl_dual',
        clock_min: 'tl_clockmin', mass_pct: 'tl_mass', bsw_pct_max: 'tl_c_bsw', sand_pptb_max: 'tl_c_sand', loadRecovered_pct_min: 'tl_c_load', load_bbl: 'tl_c_loadbbl',
        whp_trend_tol_pct: 'tl_c_whp', rows: 'tl_c_rows', id_in: 'tl_sand_id' };
    var SEL = { oilmode: 'tl_oilmode', gasmode: 'tl_gasmode', watmode: 'tl_watmode', cl: 'tl_c_cl', pc: 'tl_pc' };
    function _setupFrom(get) {
        var n = function (k) { var v = get(NUM[k]); if (v === null || v === undefined || v === '') return null; var x = (typeof v === 'number') ? v : _parse(v); return _fin(x) ? x : null; };
        var s = function (k) { var v = get(SEL[k]); return v == null ? '' : String(v); };
        var om = s('oilmode') || 'meter', gm = s('gasmode') || 'orifice', wm = s('watmode') || 'bsw';
        var setup = {
            oil: { mode: om === 'rate' ? 'rate' : 'meter', mf: n('mf'), shrink: n('shrink'), api_obs: n('api_obs'), t_hyd_F: n('t_hyd_F'), t_line_F: n('t_line_F'), gross: get('tl_gross') === true || get('tl_gross') === 'true' },
            gas: { mode: gm === 'rate' ? 'rate' : 'orifice', D_in: n('D_in'), d_in: n('d_in'), sg: n('sg'), co2_pct: n('co2_pct'), h2s_pct: n('h2s_pct'), n2_pct: n('n2_pct'), mu_cp: n('mu_cp'), k: n('k') },
            water: { mode: wm === 'meter' ? 'meter' : (wm === 'rate' ? 'rate' : null) },
            patm_psia: n('patm_psia'), sand: { id_in: n('id_in') },
            tol: {}, criteria: {}, periodKinds: {}
        };
        if (s('pc') === 'sutton') setup.gas.pc = 'sutton';
        ['window_rows', 'tol_pct', 'gapMax_h', 'frozenN', 'dual_psi', 'clock_min', 'mass_pct'].forEach(function (k) { var v = n(k); if (v !== null) setup.tol[k] = v; });
        ['bsw_pct_max', 'sand_pptb_max', 'loadRecovered_pct_min', 'load_bbl', 'whp_trend_tol_pct', 'rows'].forEach(function (k) { var v = n(k); if (v !== null) setup.criteria[k] = v; });
        if (s('cl') === 'falling' || s('cl') === 'flat') setup.criteria.cl_ppm_trend = s('cl');
        String(get('tl_cleanup') || '').split(/[\s,;]+/).forEach(function (id) { if (id) setup.periodKinds[id] = 'cleanup'; });
        return setup;
    }
    function _setupDom() {
        return _setupFrom(function (id) { var e = $(id); if (!e) return null; if (e.type === 'checkbox') return !!e.checked; return e.value; });
    }
    function _mounted() { return !!$('tl_root') && Array.isArray(ST.rows); }
    G.WTS_testlog_store = {
        load: function () {
            if (_mounted()) return { rows: ST.rows, setup: ST.setup || _setupFrom(function (id) { return _savedScalars()[id]; }) };
            var f = _savedScalars();
            return { rows: _rowsLoad(), setup: _setupFrom(function (id) { return f[id]; }) };
        },
        save: function (rows) { var ok = _rowsSave(rows || []); if (_mounted()) { ST.rows = _rowsLoad(); } return ok; },
        KEY: ROWS_KEY, CAP: CAP
    };

    // ── grid columns ──────────────────────────────────────────────────
    function _cols(setup) {
        var c = [
            { k: 't', l: 't', u: 'h' }, { k: 'clock', l: 'Clock', type: 'text', w: 5 }, { k: 'event.type', l: 'Event', type: 'sel', opts: ['', 'open', 'choke', 'close', 'sampling', 'note'] },
            { k: 'period', l: 'Period', type: 'text', w: 3 }, { k: 'choke_64', l: 'Choke', u: '/64"' },
            { k: 'whp_psig', l: 'WHP', cat: 'pressureG', u: 'psig' }, { k: 'whp2_psig', l: 'WHP 2', cat: 'pressureG', u: 'psig' }, { k: 'wht_F', l: 'WHT', cat: 'temperature', u: '°F' },
            { k: 'csg_psig', l: 'Casing', cat: 'pressureG', u: 'psig' }, { k: 'dsc_psig', l: 'Dn choke', cat: 'pressureG', u: 'psig' }, { k: 'sep_psig', l: 'Sep P', cat: 'pressureG', u: 'psig' },
            { k: 'sep_F', l: 'Sep T', cat: 'temperature', u: '°F' }
        ];
        if (setup.oil.mode === 'rate') c.push({ k: 'oil.rate_stbd', l: 'Oil rate', cat: 'liquidRate', u: 'STB/d' });
        else c.push({ k: 'oil.m1_bbl', l: 'Oil meter', cat: 'volumeReading', u: 'bbl' });
        c.push({ k: 'bsw_pct', l: 'BS&W', u: '%' });
        if (setup.gas.mode === 'rate') c.push({ k: 'gas.rate_mscfd', l: 'Gas rate', cat: 'gasRateSmall', u: 'Mscf/d' });
        else c.push({ k: 'gas.hw_inH2O', l: 'hw', cat: 'pressureSmall60', u: 'inH2O' }, { k: 'gas.ps_psig', l: 'Static', cat: 'pressureG', u: 'psig' }, { k: 'gas.tf_F', l: 'Gas T', cat: 'temperature', u: '°F' });
        if (setup.water.mode === 'meter') c.push({ k: 'water.m1_bbl', l: 'Water meter', cat: 'volumeReading', u: 'bbl' });
        else if (setup.water.mode === 'rate') c.push({ k: 'water.rate_bwpd', l: 'Water rate', cat: 'liquidRate', u: 'bbl/d' });
        c.push({ k: 'sand_pptb', l: 'Sand', u: 'lb/1000 bbl' }, { k: 'h2s_ppm', l: 'H2S', u: 'ppm' }, { k: 'co2_pct', l: 'CO2', u: '%' }, { k: 'cl_ppm', l: 'Cl', u: 'mg/l' },
            { k: 'sample.id', l: 'Sample', type: 'text', w: 5 }, { k: 'sample.kind', l: 'Kind', type: 'sel', opts: ['', 'oil', 'gas', 'water'] }, { k: 'remark', l: 'Remark', type: 'text', w: 10 });
        return c;
    }
    function _get(r, k) { var p = k.split('.'); var v = r[p[0]]; if (p.length === 1) return v; return (v && typeof v === 'object') ? v[p[1]] : undefined; }
    function _set(r, k, v) {
        var p = k.split('.');
        if (p.length === 1) { if (v === null || v === '') delete r[k]; else r[k] = v; return; }
        var o = (r[p[0]] && typeof r[p[0]] === 'object') ? r[p[0]] : {};
        if (v === null || v === '') delete o[p[1]]; else o[p[1]] = v;
        if (Object.keys(o).length) r[p[0]] = o; else delete r[p[0]];
        if (p[0] === 'event') { if (r.event && r.event.type) r.kind = 'event'; else { delete r.event; delete r.kind; } }
    }
    function _colUnit(c) { return c.cat ? _ulab(c.cat, c.u) : (c.u || ''); }

    function _gridHtml() {
        var setup = ST.setup, cols = _cols(setup), rows = ST.rows, n = rows.length;
        var pages = Math.max(1, Math.ceil(n / VIEW));
        if (ST.page >= pages) ST.page = pages - 1;
        var a = ST.page * VIEW, b = Math.min(n, a + VIEW);
        var comp = ST.last ? ST.last.rows : [];
        var h = '<div class="tl-gridwrap" style="max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch"><table class="dtable tl-grid" id="tl_grid" aria-label="Readings" style="font-size:12px;white-space:nowrap"><thead><tr><th>#</th>';
        cols.forEach(function (c) { var u = _colUnit(c); h += '<th>' + _esc(c.l) + (u ? '<br><span style="font-weight:400;opacity:.75">' + _esc(u) + '</span>' : '') + '</th>'; });
        h += '<th>Oil<br><span style="font-weight:400;opacity:.75">' + _esc(_ulab('liquidRate', 'STB/d')) + '</span></th><th>Gas<br><span style="font-weight:400;opacity:.75">' + _esc(_ulab('gasRateSmall', 'Mscf/d')) +
            '</span></th><th>Water<br><span style="font-weight:400;opacity:.75">' + _esc(_ulab('liquidRate', 'bbl/d')) + '</span></th><th>GOR<br><span style="font-weight:400;opacity:.75">' + _esc(_ulab('gor', 'scf/STB')) + '</span></th></tr></thead><tbody>';
        for (var i = a; i < b; i++) {
            var r = rows[i] || {};
            h += '<tr data-r="' + i + '"><td><input type="checkbox" class="tl-sel" data-r="' + i + '" aria-label="Select row ' + (i + 1) + '"> ' + (i + 1) + '</td>';
            cols.forEach(function (c) {
                var v = _get(r, c.k), aria = ' aria-label="' + _esc(c.l + ' row ' + (i + 1)) + '"';
                if (c.type === 'sel') {
                    h += '<td><select class="tl-cell" data-r="' + i + '" data-k="' + c.k + '"' + aria + '>' + c.opts.map(function (o) { return '<option value="' + o + '"' + (String(v || '') === o ? ' selected' : '') + '>' + (o || '—') + '</option>'; }).join('') + '</select></td>';
                } else if (c.type === 'text') {
                    h += '<td><input type="text" class="tl-cell" data-r="' + i + '" data-k="' + c.k + '" value="' + _esc(v == null ? '' : v) + '" size="' + (c.w || 6) + '"' + aria + '></td>';
                } else {
                    h += '<td><input type="text" inputmode="decimal" class="tl-cell" data-r="' + i + '" data-k="' + c.k + '"' + (c.cat ? ' data-cat="' + c.cat + '"' : '') + ' value="' + _esc(_cellText(v, c.cat)) + '" size="6"' + aria + '></td>';
                }
            });
            var cr = comp[i] || {};
            h += '<td class="tl-c" data-c="oil">' + _cmp(cr.oil_stbd, 'liquidRate', 1) + '</td><td class="tl-c" data-c="gas">' + _cmp(cr.gas_mscfd, 'gasRateSmall', 1) + '</td><td class="tl-c" data-c="water">' +
                _cmp(cr.water_bwpd, 'liquidRate', 1) + '</td><td class="tl-c" data-c="gor">' + _cmp(cr.gor_scf_stb, 'gor', 0) + '</td></tr>';
        }
        h += '</tbody></table></div>';
        if (pages > 1) h += '<div class="btn-row" style="margin-top:6px"><button type="button" class="btn btn-secondary" id="tl_prev"' + (ST.page === 0 ? ' disabled' : '') + '>&#9664; Rows</button><span style="align-self:center">Rows ' + (a + 1) + '–' + b + ' of ' + n +
            '</span><button type="button" class="btn btn-secondary" id="tl_next"' + (ST.page >= pages - 1 ? ' disabled' : '') + '>Rows &#9654;</button></div>';
        return h;
    }
    function _cmp(v, cat, d) { if (!_fin(v)) return '—'; var x = _toDisp(v, cat); return _fmt(x, d); }
    function _renderGrid() { var g = $('tl_gridhost'); if (g) g.innerHTML = _gridHtml(); var c = $('tl_count'); if (c) c.textContent = ST.rows.length + ' row' + (ST.rows.length === 1 ? '' : 's'); }

    // ── page ──────────────────────────────────────────────────────────
    function _fg(id, label, val, extra) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input type="number" step="any" id="' + id + '" value="' + (val == null ? '' : val) + '"' + (extra || '') + '></div>'; }
    function _sel(id, label, opts, val) {
        return '<div class="fg-item"><label for="' + id + '">' + label + '</label><select id="' + id + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>';
    }
    function render(body) {
        if (!body) return;
        var h = '<div id="tl_root">';
        h += '<div class="card"><div class="card-title">① Set-up</div><div class="fg">' +
            _sel('tl_oilmode', 'Oil reading', [['meter', 'Meter readings (cumulative, ' + _ulab('volumeReading', 'bbl') + ')'], ['rate', 'Rate (' + _ulab('liquidRate', 'STB/d') + ')']], 'meter') +
            _fg('tl_mf', 'Meter factor', 1, ' min="0.5" max="1.5"') + _fg('tl_shrink', 'Shrinkage factor', 1) + _fg('tl_api', 'Oil gravity (observed, °API)', '') +
            _fg('tl_thyd', 'Hydrometer temperature (°F)', 60) + _fg('tl_tline', 'Oil line / meter temperature (°F)', 60) +
            '<div class="fg-item"><label for="tl_gross"><input type="checkbox" id="tl_gross"> Oil meter reads gross liquid (two-phase separator: BS&amp;W gives the water)</label></div>' +
            _sel('tl_gasmode', 'Gas reading', [['orifice', 'Orifice (hw, static, T)'], ['rate', 'Rate (' + _ulab('gasRateSmall', 'Mscf/d') + ')']], 'orifice') +
            _fg('tl_D', 'Meter run ID (in)', 4.026) + _fg('tl_d', 'Orifice bore (in)', 2) + _fg('tl_sg', 'Gas gravity (air = 1, real)', 0.65) +
            _fg('tl_co2', 'CO2 (mol %)', 0) + _fg('tl_h2s', 'H2S (mol %)', 0) + _fg('tl_n2', 'N2 (mol %)', 0) +
            _fg('tl_patm', 'Local atmospheric pressure (psia; blank = site setting, else 14.696)', '') + _fg('tl_mu', 'Gas viscosity (cP; blank = 0.012)', '') + _fg('tl_k', 'Isentropic exponent k (blank = 1.3)', '') +
            _sel('tl_pc', 'Pseudo-criticals', [['standing', 'Standing (AGA-3 page default)'], ['sutton', 'Sutton']], 'standing') +
            _fg('tl_sand_id', 'Flowline ID for the sand erosion check (in; blank = no check)', '') +
            _sel('tl_watmode', 'Water reading', [['bsw', 'From the BS&W of a liquid meter'], ['meter', 'Water meter readings (' + _ulab('volumeReading', 'bbl') + ')'], ['rate', 'Water rate (' + _ulab('liquidRate', 'bbl/d') + ')']], 'bsw') +
            '</div></div>';
        h += '<div class="card"><div class="card-title">Tolerances and clean-up criteria (your criteria — not a standard)</div><div class="fg">' +
            _fg('tl_win', 'Stability window (rated rows)', 3, ' min="2"') + _fg('tl_tol', 'Stability tolerance (± %)', 5) + _fg('tl_gap', 'Largest time gap (h)', 2) +
            _fg('tl_frozen', 'Frozen value: identical rows', 4, ' min="3"') + _fg('tl_dual', 'Dual WHP gauges: largest difference (psi)', 5) + _fg('tl_clockmin', 'Clock vs elapsed time (min)', 10) +
            _fg('tl_mass', 'Water balance tolerance (%)', 5) +
            '<div class="fg-item"><label for="tl_cleanup">Clean-up periods (ids, e.g. P1)</label><input type="text" id="tl_cleanup" value=""></div>' +
            _fg('tl_c_rows', 'Criteria hold on the last n rows', 3) + _fg('tl_c_bsw', 'BS&amp;W at most (%)', '') + _fg('tl_c_sand', 'Sand at most (lb/1000 bbl)', '') +
            _sel('tl_c_cl', 'Chlorides', [['', '—'], ['falling', 'Falling'], ['flat', 'Flat (within 5 %)']], '') +
            _fg('tl_c_load', 'Load fluid recovered at least (%)', '') + _fg('tl_c_loadbbl', 'Load fluid pumped (bbl)', '') + _fg('tl_c_whp', 'WHP steady within (± %)', '') +
            '</div></div>';
        h += '<div class="card"><div class="card-title">② Readings <span id="tl_count" style="font-weight:400;opacity:.75"></span></div>' +
            '<div class="rp-skip" data-rp-nosnap data-no-persist>' +
            '<div class="btn-row" style="flex-wrap:wrap"><button type="button" class="btn btn-secondary" id="tl_add">Add row</button><button type="button" class="btn btn-secondary" id="tl_ins">Insert above selected</button>' +
            '<button type="button" class="btn btn-secondary" id="tl_del">Delete selected</button><button type="button" class="btn btn-secondary" id="tl_import">Import…</button>' +
            '<button type="button" class="btn btn-secondary" id="tl_csv">Export CSV</button><button type="button" class="btn btn-secondary" id="tl_clear">Clear sheet</button></div>' +
            '<div id="tl_gridhost"></div>' +
            '<details style="margin-top:8px"><summary>Paste rows from a spreadsheet</summary><textarea id="tl_paste" rows="4" style="width:100%" aria-label="Rows to paste (columns in the grid order, or with headings and units; tab / semicolon / comma separated)"></textarea>' +
            '<div class="btn-row"><button type="button" class="btn btn-secondary" id="tl_paste_go">Append pasted rows</button></div></details><div id="tl_pv"></div>' +
            '<details style="margin-top:8px"><summary>Fill from historian (Live Data)</summary><div class="fg" id="tl_hist">' +
            '<div class="fg-item"><label for="tl_h_from">From</label><input type="datetime-local" id="tl_h_from"></div><div class="fg-item"><label for="tl_h_to">To</label><input type="datetime-local" id="tl_h_to"></div>' +
            '<div class="fg-item"><label for="tl_h_step">Row every (min)</label><input type="text" inputmode="decimal" id="tl_h_step" value="60"></div>' +
            HCH.map(function (c) { return '<div class="fg-item" data-hist="' + c.k + '"><label for="' + c.id + '">' + c.l + ' tag</label><input type="text" id="' + c.id + '"></div>'; }).join('') +
            '</div><div class="btn-row"><button type="button" class="btn btn-secondary" id="tl_h_go">Fill rows</button></div></details>' +
            '<div id="tl_msg" class="info-bar" style="margin-top:8px;display:none"></div></div></div>';
        h += '<div id="tl_res"></div>';
        h += '<div class="card rp-skip" data-rp-nosnap><div class="card-title">⑥ Hand-offs</div><div class="btn-row" style="flex-wrap:wrap">' +
            '<button type="button" class="btn btn-primary" id="tl_toprism">Send periods to PRiSM</button><button type="button" class="btn btn-secondary" id="tl_togd">Copy to Gas Deliverability</button>' +
            '<button type="button" class="btn btn-secondary" id="tl_towp">Copy to Well Performance tests</button></div><div id="tl_hand" class="info-bar" style="margin-top:8px;display:none"></div></div>';
        h += '</div>';
        body.innerHTML = h;
        var U = _U();
        if (U && typeof U.tagInput === 'function') {
            [['tl_thyd', 'temperature'], ['tl_tline', 'temperature'], ['tl_D', 'lengthSmall'], ['tl_d', 'lengthSmall'], ['tl_patm', 'pressureA'], ['tl_sand_id', 'lengthSmall'], ['tl_dual', 'pressure'], ['tl_c_loadbbl', 'volume']].forEach(function (x) { try { U.tagInput(x[0], x[1]); } catch (e) { /* ignore */ } });
        }
        ST.rows = _rowsLoad(); ST.page = Math.max(0, Math.ceil(ST.rows.length / VIEW) - 1); ST.msg = ''; ST.pv = null; ST.histAsk = null; ST.ckUndo = null;
        var root = $('tl_root');
        if (root && typeof root.addEventListener === 'function') {
            root.addEventListener('input', _onCell);
            root.addEventListener('change', _onChange);
            root.addEventListener('click', _onClick);
            root.addEventListener('paste', _onPaste);
        }
        G.calcTestLog();
        _histBoxes();
        _mountExt(root);
    }
    // 5.5 (L1): step ⑦ and later steps from G.WTS_testlog_ext = [{id, order, render(el), status?()}] — each gets its own
    // <div data-tl-ext="<id>"> after ⑥ inside #tl_root (ascending order); a throwing extension is logged and the rest still mount.
    G.WTS_testlog_ext = Array.isArray(G.WTS_testlog_ext) ? G.WTS_testlog_ext : [];
    function _mountExt(root) {
        var d = _doc(); if (!root || !d || typeof d.createElement !== 'function') return;
        G.WTS_testlog_ext.filter(function (x) { return x && typeof x.render === 'function'; }).slice().sort(function (a, b) { return (+a.order || 0) - (+b.order || 0); }).forEach(function (x) {
            var el = d.createElement('div'); el.setAttribute('data-tl-ext', String(x.id || '')); root.appendChild(el);
            try { x.render(el); } catch (e) { if (typeof console !== 'undefined') console.error('[testlog] extension ' + String(x.id) + ' failed', e); }
        });
    }

    function _onCell(ev) {
        var t = ev && ev.target;
        if (!t || !t.classList || !t.classList.contains('tl-cell')) return;
        var i = +t.getAttribute('data-r'), k = t.getAttribute('data-k'), cat = t.getAttribute('data-cat');
        var r = ST.rows[i]; if (!r) return;
        if (t.tagName === 'SELECT' || t.type === 'text' && !t.hasAttribute('inputmode')) { _set(r, k, t.value === '' ? null : String(t.value).slice(0, k === 'remark' ? 300 : 40)); return; }
        var v = _parse(t.value);
        if (v === null) _set(r, k, null);
        else if (_fin(v)) _set(r, k, _fromDisp(v, cat));
        else t.setAttribute('aria-invalid', 'true');
        if (_fin(v) || v === null) t.removeAttribute('aria-invalid');
    }
    function _onChange(ev) {
        var t = ev && ev.target;
        if (!t) return;
        if (t.classList && t.classList.contains('tl-cell')) { _onCell(ev); if (t.getAttribute('data-k') === 'choke_64') _chokeTyped(+t.getAttribute('data-r')); _rowsSave(ST.rows); G.calcTestLog(); return; }
        if (t.classList && t.classList.contains('tl-sel')) return;
        if (t.id && /^tl_(oilmode|gasmode|watmode)$/.test(t.id)) { G.calcTestLog(); _renderGrid(); _histBoxes(); return; }
        if (t.id && /^tl_(?!paste|h_)/.test(t.id)) G.calcTestLog();
    }
    // a choke typed into a row added in this visit: a size other than the one in the row above sets its Event to "choke" (shown in the grid, can be
    // set back). Stored, pasted and imported rows are never touched here: the button under ③ does that when it is pressed
    function _chokeTyped(i) {
        var r = ST.rows[i]; if (!r || (ST.fresh || []).indexOf(r) === -1) return;
        var auto = (ST.autoEv || []).indexOf(r) !== -1; if (r.event && !(auto && r.event.type === 'choke')) return;
        var before = ST.rows.slice(0, i).reverse(), a = before.filter(function (q) { return _fin(q.choke_64); })[0], e = before.filter(function (q) { return q.event && /^(open|choke|close)$/.test(q.event.type); })[0];
        var above = a ? a.choke_64 : null, shut = !!e && e.event.type === 'close';       // after a shut-in the well is opened: that is the user's own event
        var want = !shut && above > 0 && r.choke_64 > 0 && r.choke_64 !== above;
        if (want === !!r.event) return;
        _set(r, 'event.type', want ? 'choke' : null);
        ST.autoEv = (ST.autoEv || []).filter(function (x) { return x !== r; }); if (want) ST.autoEv.push(r);
        var d = _doc(), s = d && d.querySelector('#tl_grid select[data-r="' + i + '"][data-k="event.type"]'); if (s) s.value = want ? 'choke' : '';
        _note(want ? 'Row ' + (i + 1) + ': the choke changed from ' + above + ' to ' + r.choke_64 + ' /64 in, so Event is set to "choke" and a new period starts here. Set Event back to — if it does not.' : '');
    }
    // "Start a period at each choke change": the event "choke" goes into the rows where the size changes inside a flow period, with Undo. A row that has
    // another event keeps it and is named (a row holds one event)
    function _chokeSplit() {
        var T = G.WTS_testlog, done = [], kept = [];
        T.mixedChokes(ST.rows, { setup: ST.setup }).forEach(function (m) { m.changes.forEach(function (i) { var r = ST.rows[i]; if (r.event && r.event.type) kept.push(i + 1); else { _set(r, 'event.type', 'choke'); done.push({ r: r, i: i }); } }); });
        ST.ckUndo = done.length ? done : null;
        _note((done.length ? 'Event "choke" set in row' + (done.length > 1 ? 's ' : ' ') + done.map(function (x) { return x.i + 1; }).join(', ') + '.' : '') +
            (kept.length ? ' Row' + (kept.length > 1 ? 's ' : ' ') + kept.join(', ') + ' already ha' + (kept.length > 1 ? 've' : 's') + ' another event: set "choke" there by hand if the period starts there.' : ''));
        _commit(true);
    }
    function _chokeUndo() {
        // the rows themselves, not their numbers: rows may have been inserted, deleted or sorted since
        var L = ST.ckUndo || [], n = 0;
        L.forEach(function (x) { if (ST.rows.indexOf(x.r) !== -1 && x.r.event && x.r.event.type === 'choke') { _set(x.r, 'event.type', null); n++; } });
        ST.ckUndo = null;
        _note(n === L.length ? 'The events are taken out again.' : n ? n + ' of the ' + L.length + ' events are taken out; the other rows were changed or deleted.' : 'Nothing to take out: those rows were changed or deleted.');
        _commit(true);
    }
    function _selected() { var d = _doc(); if (!d) return []; return Array.prototype.slice.call(d.querySelectorAll('#tl_grid .tl-sel')).filter(function (c) { return c.checked; }).map(function (c) { return +c.getAttribute('data-r'); }); }
    function _fresh(r) { ST.fresh = (ST.fresh || []).filter(function (x) { return ST.rows.indexOf(x) !== -1; }); ST.fresh.push(r); return r; }
    function _newRow() {
        var last = ST.rows[ST.rows.length - 1], r = _fresh({});
        if (last && _fin(last.t)) r.t = Math.round((last.t + 1) * 1e6) / 1e6; else if (!last) r.t = 0;
        if (last && _fin(last.choke_64)) r.choke_64 = last.choke_64;
        return r;
    }
    function _onClick(ev) {
        var t = ev && ev.target; if (!t || !t.id) return;
        var id = t.id;
        if (id === 'tl_add') { if (ST.rows.length >= MAXROWS) return _note('The sheet holds at most ' + MAXROWS + ' rows.'); ST.rows.push(_newRow()); ST.page = Math.ceil(ST.rows.length / VIEW) - 1; _commit(true); }
        else if (id === 'tl_ins') { var s = _selected(); if (!s.length) return _note('Tick a row first.'); var r0 = ST.rows[s[0]] || {}, prev = ST.rows[s[0] - 1]; var nr = {}; if (_fin(r0.t)) nr.t = prev && _fin(prev.t) ? (prev.t + r0.t) / 2 : r0.t; _fresh(nr); ST.rows.splice(s[0], 0, nr); _commit(true); }
        else if (id === 'tl_del') { var sd = _selected(); if (!sd.length) return _note('Tick the rows to delete.'); sd.sort(function (a, b) { return b - a; }).forEach(function (i) { ST.rows.splice(i, 1); }); _commit(true); }
        else if (id === 'tl_clear') { if (typeof G.confirm === 'function' && !G.confirm('Clear every reading of this well\'s test data sheet?')) return; ST.rows = []; _commit(true); }
        else if (id === 'tl_paste_go') { var ta = $('tl_paste'); var n = _pasteBlock(ta ? ta.value : '', ST.rows.length, 0, true); if (ta && n > 0) ta.value = ST.pasteLeft; }
        else if (id === 'tl_pv_ok') _pvStore();
        else if (id === 'tl_pv_no') { _pvClose(); _note('Nothing was stored.'); }
        else if (id === 'tl_ck_split') _chokeSplit();
        else if (id === 'tl_ck_undo') _chokeUndo();
        else if (id === 'tl_csv') _exportCsv();
        else if (id === 'tl_import') _import();
        else if (id === 'tl_h_go') _fillHistorian();
        else if (id === 'tl_prev') { ST.page = Math.max(0, ST.page - 1); _renderGrid(); }
        else if (id === 'tl_next') { ST.page++; _renderGrid(); }
        else if (id === 'tl_toprism') _toPrism();
        else if (id === 'tl_togd') _toGd();
        else if (id === 'tl_towp') _toWp();
    }
    function _note(s) { ST.msg = s; _showMsg(); }
    function _showMsg() { var m = $('tl_msg'); if (!m) return; m.textContent = ST.msg || ''; m.style.display = ST.msg ? '' : 'none'; }
    function _commit(regrid) { _rowsSave(ST.rows); if (regrid) _renderGrid(); G.calcTestLog(); }

    // paste: a block in the grid's column order (the visible editable columns), from the given row / column. A first line without a number is
    // a line of headings (6.1): the block then goes through the heading map and its preview, and nothing is stored before the press there.
    function _splitBlock(text) {
        var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter(function (l) { return l.trim() !== ''; });
        if (!lines.length) return [];
        var sep = lines[0].indexOf('\t') !== -1 ? '\t' : (lines[0].indexOf(';') !== -1 ? ';' : ',');
        return lines.map(function (l) { return l.split(sep).map(function (x) { return x.trim().replace(/^"(.*)"$/, '$1'); }); });
    }
    function _isStamp(x) { var I = G.WTS_import; try { return !!(I && typeof I.parseStamp === 'function' && I.parseStamp(x, true, false)); } catch (e) { return false; } }
    function _isWord(x) { return x !== '' && !_fin(_parse(x)) && !_isStamp(x); }
    function _isHeadLine(line, cols, col0) {
        var full = line.filter(function (x) { return x !== ''; });
        return full.length > 0 && full.every(_isWord) && line.some(function (x, m) { var c = cols[col0 + m]; return x !== '' && !/^[-–—]+$/.test(x) && (!c || !c.type); });
    }
    function _q(x) { x = String(x == null ? '' : x); return '"' + (x.length > 24 ? x.slice(0, 23) + '…' : x) + '"'; }
    function _badText(bad) { return bad.length ? ' Not stored: ' + bad.slice(0, 4).map(function (b) { return 'row ' + b.row + ' (' + b.why + ')'; }).join('; ') + (bad.length > 4 ? '; and ' + (bad.length - 4) + ' more' : '') + '.' : ''; }
    // one line in the order of the sheet → { set: [[key, value]] } | { why }
    function _readLine(line, cols, col0) {
        var out = [], why = null;
        line.forEach(function (txt, m) {
            var c = cols[col0 + m]; if (why) return;
            if (!c) { if (txt !== '') why = _q(txt) + ' has no column in the sheet'; return; }
            if (c.type !== 'text' && /^(?:[-–—]+|#?n\/a|na|nil)$/i.test(txt)) return;      // a dash or n/a = no value: the cell stays as it is
            if (c.type === 'sel') { if (txt !== '' && c.opts.indexOf(txt) === -1) why = _q(txt) + ' is not in the list of ' + c.l + ': ' + c.opts.slice(1).join(', '); else out.push([c.k, txt || null]); return; }
            if (c.type === 'text') { out.push([c.k, txt === '' ? null : txt.slice(0, c.k === 'remark' ? 300 : 40)]); return; }
            var v = _parse(txt);
            if (v === null) out.push([c.k, null]); else if (_fin(v)) out.push([c.k, _fromDisp(v, c.cat)]); else why = c.l + ' ' + _q(txt) + ' is not a number';
        });
        return why ? { why: why } : { set: out };
    }
    // → the number of rows stored; the text of the rows that were not is left in ST.pasteLeft
    function _pasteBlock(text, row0, col0, fromBox) {
        var cells = _splitBlock(text), cols = _cols(ST.setup), src = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter(function (l) { return l.trim() !== ''; });
        ST.pasteLeft = '';
        if (!cells.length) { _note('Nothing to paste: copy rows from a spreadsheet into the box first.'); return 0; }
        if (_isHeadLine(cells[0], cols, col0)) { _headOpen(cells, row0, fromBox); return 0; }
        _pvClose();
        if (row0 + cells.length > MAXROWS) { _note('The sheet holds at most ' + MAXROWS + ' rows.'); cells = cells.slice(0, Math.max(0, MAXROWS - row0)); }
        var n0 = ST.rows.length, bad = [], n = 0;
        cells.forEach(function (line, j) {
            var R = _readLine(line, cols, col0);
            if (R.why) { bad.push({ row: j + 1, why: R.why }); ST.pasteLeft += (ST.pasteLeft ? '\n' : '') + src[j]; return; }
            var r = row0 + j < n0 ? ST.rows[row0 + j] : null; if (!r) { r = {}; ST.rows.push(r); }
            R.set.forEach(function (x) { _set(r, x[0], x[1]); }); n++;
        });
        ST.page = Math.max(0, Math.ceil(ST.rows.length / VIEW) - 1);
        _commit(true);
        _note('Pasted ' + n + ' row' + (n === 1 ? '' : 's') + '.' + _badText(bad));
        return n;
    }

    // ── headings (6.1): a table with its own headings and units, from a paste or from Import… ──
    // name of a heading (letters and digits only) → column of the sheet; fam = the unit family it must have; free = unit spellings the unit
    // table does not hold. A heading without a unit is not placed: it is named with the way out.
    var HEADS = [
        { k: 't', fam: 'time', n: 't time elapsedtime elapsed testtime hours timeelapsed' }, { k: 'choke_64', fam: 'choke', n: 'choke bean chokesize beansize' },
        { k: 'whp_psig', fam: 'gauge', n: 'whp whp1 thp ftp fthp wellheadpressure tubingpressure tubingheadpressure tubingheadpress whpressure' }, { k: 'whp2_psig', fam: 'gauge', n: 'whp2' },
        { k: 'wht_F', fam: 'temp', n: 'wht tht wellheadtemperature wellheadtemp whtemperature' }, { k: 'csg_psig', fam: 'gauge', n: 'casing csg chp casingpressure casingheadpressure csgpressure' },
        { k: 'dsc_psig', fam: 'gauge', n: 'dnchoke downstreamchoke downstreamchokepressure dschoke dscp' }, { k: 'sep_psig', fam: 'gauge', n: 'sepp seppressure separatorpressure separatorp' },
        { k: 'sep_F', fam: 'temp', n: 'sept septemperature septemp separatortemperature separatortemp' }, { k: 'oil.rate_stbd', fam: 'liq', n: 'oilrate oil qo' },
        { k: 'oil.m1_bbl', fam: 'vol', n: 'oilmeter oilmeterreading' }, { k: 'bsw_pct', fam: 'pct', n: 'bsw bsandw' }, { k: 'gas.rate_mscfd', fam: 'gas', n: 'gasrate gas qg' },
        { k: 'gas.hw_inH2O', fam: 'diff', n: 'hw differential differentialpressure gasdifferential dp' }, { k: 'gas.ps_psig', fam: 'gauge', n: 'static staticpressure gasstatic gasstaticpressure' },
        { k: 'gas.tf_F', fam: 'temp', n: 'gast gastemperature gastemp' }, { k: 'water.m1_bbl', fam: 'vol', n: 'watermeter watermeterreading' }, { k: 'water.rate_bwpd', fam: 'liq', n: 'waterrate water qw' },
        { k: 'sand_pptb', free: 'lb/1000bbl pptb', n: 'sand' }, { k: 'h2s_ppm', free: 'ppm ppmv', n: 'h2s' }, { k: 'co2_pct', free: '% mol% mole%', n: 'co2' }, { k: 'cl_ppm', free: 'mg/l ppm', n: 'cl chloride chlorides' },
        { k: 'clock', n: 'clock timeofday' }, { k: 'event.type', n: 'event' }, { k: 'period', n: 'period' }, { k: 'sample.id', n: 'sample sampleid' }, { k: 'sample.kind', n: 'kind samplekind' },
        { k: 'remark', n: 'remark remarks comment comments note notes' }
    ];
    var MODE_OF = { 'oil.rate_stbd': 'Oil reading', 'oil.m1_bbl': 'Oil reading', 'gas.rate_mscfd': 'Gas reading', 'gas.hw_inH2O': 'Gas reading', 'gas.ps_psig': 'Gas reading', 'gas.tf_F': 'Gas reading', 'water.m1_bbl': 'Water reading', 'water.rate_bwpd': 'Water reading' };
    function _headName(s) { var a = String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); return HEADS.filter(function (h) { return h.n.split(' ').indexOf(a) !== -1; })[0] || null; }
    // the keys of the sheet as headings, whole or without their group when that is clear: choke_64, sep_psig, oil.m1_bbl (not m1_bbl: oil or water)
    var KEY_UNIT = { 64: '1/64', psig: 'psig', f: 'degF', stbd: 'STB/d', bbl: 'bbl', pct: '%', mscfd: 'Mscf/d', inh2o: 'inH2O', bwpd: 'bbl/d', pptb: 'pptb', ppm: 'ppm' };
    function _keyHead(s) {
        var a = s.toLowerCase(), hit = HEADS.filter(function (h) { var k = h.k.toLowerCase(); return /_/.test(k) && (k === a || k.split('.').pop() === a); });
        return hit.length === 1 ? { h: hit[0], unit: KEY_UNIT[a.split('_').pop()] } : null;
    }
    // "WHP (barg)", "WHP [kPa(g)]", "WHP barg", "WHP/barg", "WHP" → { h: the entry of HEADS | null, unit: text | null }
    function _headSplit(s) {
        s = String(s || '').replace(/^\uFEFF/, '').replace(/\s+/g, ' ').trim();
        var m = /^(.*?)\s*[\(\[]\s*(.*?)\s*[\)\]]$/.exec(s), whole = _headName(s), own = _keyHead(s);
        if (own) return own;
        if (m && m[1]) return { h: _headName(m[1]), unit: m[2] };
        if (whole) return { h: whole, unit: null };
        var two = [/^(.+?)[ ,_]+(\S+)$/, /^(.+?)\s*\/\s*(\S+)$/];
        for (var i = 0; i < two.length; i++) {
            m = two[i].exec(s);
            var h = m ? _headName(m[1]) : null;
            if (h && (h.fam || h.free) && _headConv(h, m[2])) return { h: h, unit: m[2] };
        }
        return { h: null, unit: null };
    }
    function _headConv(h, unit) {
        if (h.free) return h.free.split(' ').indexOf(_uNorm(unit)) !== -1 ? { f: function (v) { return v; } } : null;
        if (!h.fam) return null;
        var c = _unitConv(unit, h.fam); return c.err ? null : c;
    }
    // table: rows of cells, the first one the headings → { cols, left, notes, rows: [{ set }], bad: [{ row, why }] }
    function _headRead(table) {
        var I = G.WTS_import, cols = _cols(ST.setup), head = table[0].map(function (x) { return String(x == null ? '' : x).trim(); }), data = table.slice(1), M = { head: head, cols: [], left: [], notes: [], rows: [], bad: [] }, used = {}, dates = [], lost = [];
        var cell = function (r, j) { var x = r[j]; return typeof x === 'number' ? x : String(x == null ? '' : x).trim(); };
        // a second line that holds only units belongs to the headings
        if (data.length > 1 && data[0].some(function (x) { return x !== ''; }) && data[0].every(function (x) { x = String(x == null ? '' : x).trim(); return x === '' || (_isWord(x) && I.unit(x.replace(/^[\(\[](.*)[\)\]]$/, '$1'))); })) {
            head = head.map(function (h, j) { var u = String(data[0][j] == null ? '' : data[0][j]).trim(); return h && u ? h + ' (' + u.replace(/^[\(\[](.*)[\)\]]$/, '$1') + ')' : h; }); M.head = head; data = data.slice(1);
        }
        head.forEach(function (hd, j) {
            var filled = data.filter(function (r) { return cell(r, j) !== ''; }).length;
            if (hd === '') { if (filled) M.left.push('column ' + (j + 1) + ' has no heading'); return; }
            var S = _headSplit(hd), h = S.h, isTime = h && (h.k === 't' || h.k === 'clock');
            var isDay = /\b(date|datetime|time ?stamp|days?)\b/i.test(hd.replace(/_/g, ' '));
            // day and month in either order: I.map below finds which one from the days after the 12th
            var stamp = function (x, serial) { return I.parseStamp(x, true, serial) || I.parseStamp(x, false, serial); };
            if ((isTime || isDay) && (S.unit === null || !_headConv(HEADS[0], S.unit))) {
                var st = data.map(function (r) { var x = cell(r, j); return x === '' ? null : stamp(x, true); }).filter(Boolean);
                if (st.length) {
                    dates.push({ j: j, hd: hd, clockOnly: st.every(function (x) { return x.kind === 'clock'; }) }); return;
                }
            }
            if (!h && filled && (isDay || data.every(function (r) { var x = cell(r, j), p = x === '' ? null : stamp(x, false); return x === '' || (p && p.kind !== 'clock'); }))) {
                lost.push(hd); M.left.push(_q(hd) + ' (its dates cannot be taken over: write them as 2026-12-05 under the heading "Date")'); return;
            }
            if (!h) { M.left.push(_q(hd) + ' is not a heading this sheet knows'); return; }
            var c = cols.filter(function (x) { return x.k === h.k; })[0];
            if (!c) { M.left.push(_q(hd) + ' (choose the matching ' + MODE_OF[h.k] + ' in the set-up first)'); return; }
            if (used[h.k]) { M.left.push(_q(hd) + ' (' + c.l + ' is already taken from ' + _q(used[h.k]) + ')'); return; }
            if (c.type) { used[h.k] = hd; M.cols.push({ j: j, hd: hd, c: c }); return; }
            var ex = h.k === 't' ? 'h' : h.fam === 'choke' ? '1/64 in' : _colUnit(c);
            if (S.unit === null || S.unit === '') { M.left.push(_q(hd) + ' has no unit: write it behind the name, for example ' + _q(c.l + ' (' + ex + ')')); return; }
            var cv = _headConv(h, S.unit);
            if (!cv) { M.left.push(_q(hd) + ' (the unit "' + S.unit.slice(0, 20) + '" is not known for ' + c.l + ')'); return; }
            used[h.k] = hd; M.cols.push({ j: j, hd: hd, c: c, f: cv.f, unit: S.unit });
            if (cv.bare) M.notes.push(_q(hd) + ' is read as a gauge pressure.');
            if (cv.abs) M.notes.push(_q(hd) + ' is absolute: ' + _uf(_patmSheet(), 'pressureA', 3, 'psia', 3) + ' is taken off.');
        });
        // times of day without a date go to the Clock column as they are written
        var clk = dates.filter(function (d) { return d.clockOnly; })[0] || null, day = dates.some(function (d) { return !d.clockOnly; });
        // a time of day beside days that are left out would be stored as if it were all one day: refused
        if (clk && !day && lost.length && !used.t) { M.refuse = 'The days in ' + lost.map(_q).join(', ') + ' could not be taken over, and with the time of day alone the days would be lost: nothing was stored. Write the dates as 2026-12-05 under the heading "Date".'; return M; }
        if (clk && !day) { if (!used.clock) { used.clock = clk.hd; M.cols.push({ j: clk.j, hd: clk.hd, c: cols.filter(function (x) { return x.k === 'clock'; })[0] }); } dates = []; }
        else if (dates.length) M.dates = dates.map(function (d) { return d.hd; });
        // decimal mark: as the importer finds it; only groups of three behind the commas say nothing, then the mark of the app counts
        var dc = I.detect([head].concat(data)).decimalComma, amb = false, clear = false;
        data.forEach(function (r) { M.cols.forEach(function (m) { if (!m.f) return; var x = String(cell(r, m.j)); if (/^[-+]?\d{1,3}(,\d{3})+$/.test(x)) amb = true; else if (/[.,]/.test(x)) clear = true; }); });
        if (dc === null || (amb && !clear)) dc = _dc();
        if (amb && !clear) M.notes.push('Numbers such as 1,500 are read ' + (dc ? 'with a decimal comma (1.5)' : 'as thousands (1500)') + '.');
        else if (dc && !_dc()) M.notes.push('Numbers are read with a decimal comma.');
        var whole = null, dh = dates.map(function (d) { return d.hd; }), tpl = null;
        if (dates.length) {
            tpl = { columns: dh.map(function (x) { return { match: x, key: 't' }; }), skipRows: 0 };
            whole = I.map([dh].concat(data.map(function (r) { return dates.map(function (d) { return cell(r, d.j); }); })), tpl);
            whole.warnings.forEach(function (w) { if (w.code === 'DATE_AMBIGUOUS') M.notes.push('⚠ These dates can be read in two ways: they are read with the day first. If the month stands first, press Cancel and write them as 2026-12-05 (year, month, day).'); else if (w.code === 'TZ_DEFAULT') M.notes.push('No site time zone is set for this well: local times are read as UTC.'); });
            tpl.dayFirst = whole.template ? whole.template.dayFirst : null; tpl.tz = whole.tz; M.tz = whole.tz;
        }
        data.forEach(function (r, i) {
            if (r.every(function (x) { return String(x == null ? '' : x).trim() === ''; })) return;
            var set = [], why = null, ms = null;
            M.cols.forEach(function (m) {
                if (why) return;
                var x = cell(r, m.j), c = m.c; if (x === '' || (typeof x === 'string' && c.type !== 'text' && /^(?:[-–—]+|#?n\/a|na|nil)$/i.test(x))) return;
                if (c.type === 'sel') { if (c.opts.indexOf(String(x)) === -1) why = _q(x) + ' is not in the list of ' + c.l + ': ' + c.opts.slice(1).join(', '); else set.push([c.k, String(x)]); return; }
                if (c.type === 'text') { x = String(x); if (/^'[=+\-@\t\r]/.test(x)) x = x.slice(1); set.push([c.k, x.slice(0, c.k === 'remark' ? 300 : 40)]); return; }
                var v = I.parseNumber(x, dc); if (_fin(v)) v = m.f(v);
                if (_fin(v)) set.push([c.k, v]); else why = c.l + ' ' + _q(x) + ' is not a number';
            });
            if (!why) for (var j = head.length; j < r.length; j++) if (String(r[j] == null ? '' : r[j]).trim() !== '') { why = _q(r[j]) + ' has no column'; break; }
            if (!why && dates.length && !(set.some(function (x) { return x[0] === 't'; }) && dates.every(function (d) { return cell(r, d.j) === ''; }))) {
                var one = I.map([dh, dates.map(function (d) { return cell(r, d.j); })], tpl); ms = one.t_ms && _fin(one.t_ms[0]) ? one.t_ms[0] : null;
                if (ms === null) why = 'its date ' + _q(cell(r, dates[0].j)) + ' cannot be read';
            }
            if (why) M.bad.push({ row: i + 1, why: why, raw: r }); else if (set.length || ms !== null) M.rows.push({ set: set, ms: ms });
        });
        return M;
    }
    // fresh = the rows from here down hold nothing but a time and a choke (Add row): the block takes their place
    function _freshFrom(row0) {
        for (var i = row0; i < ST.rows.length; i++) if (Object.keys(_clean(ST.rows[i] || {})).some(function (k) { return k !== 't' && k !== 'choke_64'; })) return ST.rows.length;
        return Math.min(row0, ST.rows.length);
    }
    function _headOpen(table, row0, fromBox) {
        var I = G.WTS_import;
        _pvClose();
        if (!I || I.NOT_BUILT || typeof I.map !== 'function') { _note('A table with headings needs the importer, which is not available in this build: paste the rows without the headings, in the order of the sheet.'); return null; }
        var M = _headRead(table), left = M.left.length ? ' Left out: ' + M.left.slice(0, 6).join('; ') + (M.left.length > 6 ? '; and ' + (M.left.length - 6) + ' more' : '') + '.' : '';
        if (M.refuse) { _note(M.refuse); return M; }
        if (!M.cols.length && !M.dates) { _note('None of the headings could be placed: nothing was stored.' + left); return M; }
        if (!M.rows.length) { _note('No row could be read below the headings: nothing was stored.' + left + _badText(M.bad)); return M; }
        ST.pv = { M: M, at: _freshFrom(row0), rows: ST.rows, n: ST.rows.length, box: !!fromBox };
        _pvPaint();
        _note('Headings found: check the preview above, then press Store. Nothing is stored yet.');
        return M;
    }
    function _pvClose() { ST.pv = null; var e = $('tl_pv'); if (e) e.innerHTML = ''; }
    function _pvPaint() {
        var e = $('tl_pv'), P = ST.pv; if (!e || !P) return;
        var M = P.M, n = M.rows.length, hasT = M.cols.some(function (m) { return m.c.k === 't' || m.c.k === 'clock'; }) || !!M.dates, last = P.at ? ST.rows[P.at - 1] : null;
        var t0 = M.rows[0].set.filter(function (x) { return x[0] === 't'; })[0], warn = function (s) { return '<div style="color:var(--yellow);font-size:12px;margin-top:4px">⚠ ' + _esc(s) + '</div>'; };
        var h = '<div class="tl-gridwrap" style="max-width:100%;overflow-x:auto;margin-top:8px"><table class="dtable" aria-label="Preview of the headings" style="font-size:12px"><thead><tr><th>Heading</th><th>Column</th><th>First values, as they will be stored</th></tr></thead><tbody>';
        (M.dates || []).forEach(function (d) { h += '<tr><td>' + _esc(d) + '</td><td>Clock and t</td><td>' + _esc(M.rows.slice(0, 3).map(function (r) { return _fin(r.ms) ? _wall(r.ms, _siteTz() || M.tz).replace('T', ' ') : '—'; }).join(' · ')) + '</td></tr>'; });
        M.cols.forEach(function (m) {
            var v = M.rows.slice(0, 3).map(function (r) { var x = r.set.filter(function (y) { return y[0] === m.c.k; })[0]; return !x ? '—' : m.c.type ? String(x[1]).slice(0, 24) : _uf(x[1], m.c.cat, 2, m.c.u); });
            h += '<tr><td>' + _esc(m.hd) + '</td><td>' + _esc(m.c.l) + '</td><td>' + _esc(v.join(' · ')) + '</td></tr>';
        });
        h += '</tbody></table></div>';
        M.left.slice(0, 12).forEach(function (x) { h += warn('Left out: ' + x + '.'); });
        if (M.left.length > 12) h += warn('Left out: ' + (M.left.length - 12) + ' more columns.');
        if (M.bad.length) h += warn(_badText(M.bad).trim());
        if (P.at < P.n) h += warn('Row' + (P.n - P.at > 1 ? 's ' + (P.at + 1) + ' to ' + P.n + ' hold' : ' ' + P.n + ' holds') + ' only a time or a choke: this table takes ' + (P.n - P.at > 1 ? 'their' : 'its') + ' place.');
        if (!hasT) h += warn('No time column: these rows are stored without a time and stay out of the periods.');
        if (t0 && last && _fin(last.t) && t0[1] <= last.t) h += warn('The times start at ' + _fmt(t0[1], 2) + ' h, not after the last row of the sheet (' + _fmt(last.t, 2) + ' h).');
        M.notes.forEach(function (x) { h += '<div style="font-size:12px;margin-top:4px">' + _esc(x) + '</div>'; });
        h += '<div class="btn-row" style="margin-top:8px"><button type="button" class="btn btn-primary" id="tl_pv_ok">Store ' + n + ' row' + (n === 1 ? '' : 's') + (P.at ? ' below row ' + P.at : '') + '</button><button type="button" class="btn btn-secondary" id="tl_pv_no">Cancel</button></div>';
        e.innerHTML = h;
    }
    function _pvStore() {
        var P = ST.pv; if (!P) return 0;
        if (P.rows !== ST.rows || P.n !== ST.rows.length) { _pvClose(); _note('The sheet changed since the preview: nothing was stored. Paste the table again.'); return 0; }
        var M = P.M, n = M.rows.length;
        if (P.at + n > MAXROWS) { _note('The sheet holds at most ' + MAXROWS + ' rows and this table has ' + n + ': nothing was stored.'); return 0; }
        ST.rows.length = P.at;
        var place = M.dates ? _placer(M.rows.map(function (r) { return r.ms; }), M.tz) : null;
        M.rows.forEach(function (x) {
            var r = {}, pl = place ? place(x.ms) : null;
            if (pl) { r.t = pl.t; r.clock = pl.clock; }
            x.set.forEach(function (y) { _set(r, y[0], y[1]); });
            ST.rows.push(r);
        });
        var ta = $('tl_paste'); if (ta && P.box) ta.value = M.bad.length ? [M.head].concat(M.bad.map(function (b) { return b.raw; })).map(function (r) { return r.join('\t'); }).join('\n') : '';
        _pvClose();
        ST.page = Math.max(0, Math.ceil(ST.rows.length / VIEW) - 1);
        _commit(true);
        _note('Stored ' + n + ' row' + (n === 1 ? '' : 's') + '.' + (M.left.length ? ' Left out: ' + M.left.slice(0, 6).join('; ') + '.' : '') + _badText(M.bad));
        return n;
    }
    function _onPaste(ev) {
        var t = ev && ev.target;
        if (!t || !t.classList || !t.classList.contains('tl-cell')) return;
        var cd = ev.clipboardData || G.clipboardData, text = cd && typeof cd.getData === 'function' ? cd.getData('text') : '';
        if (!text || !/[\t\n;]/.test(text)) return;   // one value: the browser's own paste
        if (ev.preventDefault) ev.preventDefault();
        var cols = _cols(ST.setup), k = t.getAttribute('data-k'), c0 = 0;
        for (var i = 0; i < cols.length; i++) if (cols[i].k === k) { c0 = i; break; }
        _pasteBlock(text, +t.getAttribute('data-r'), c0);
    }

    function _exportCsv() {
        var cols = _cols(ST.setup), sep = _dc() ? ';' : ',';
        var head = cols.map(function (c) { var u = _colUnit(c); return _csvCell(c.l + (u ? ' (' + u + ')' : '')); });
        var lines = [head.join(sep)];
        ST.rows.forEach(function (r) {
            lines.push(cols.map(function (c) {
                var v = _get(r, c.k);
                if (c.type) return _csvCell(v == null ? '' : v);
                if (!_fin(v)) return '';
                var s = String(Number(Number(_toDisp(v, c.cat)).toPrecision(12)));
                return _csvCell(_dc() ? s.replace('.', ',') : s);
            }).join(sep));
        });
        var text = lines.join('\r\n') + '\r\n';
        ST.csv = text;
        try {
            var d = _doc(), blob = new G.Blob([text], { type: 'text/csv' }), a = d.createElement('a');
            a.href = G.URL.createObjectURL(blob); a.download = 'test-data-sheet.csv'; a.click();
        } catch (e) { _note('CSV export is not available in this browser.'); }
        return text;
    }
    function _import() {
        var I = G.WTS_import;
        if (!I || I.NOT_BUILT || typeof I.map !== 'function') return _note('Import uses the unified importer (column mapper with units and dates), which is not available in this build: paste the rows instead.');
        var d = _doc(); if (!d) return;
        var inp = d.createElement('input'); inp.type = 'file'; inp.accept = '.csv,.txt';
        inp.onchange = function () {
            var f = inp.files && inp.files[0]; if (!f || typeof G.FileReader !== 'function') return;
            var fr = new G.FileReader();
            fr.onload = function () { _importText(String(fr.result || '')); };
            fr.readAsText(f);
        };
        inp.click();
    }
    // a file: the sheet's own Export CSV is read column by column (every input field, text included, converted by the unit in its
    // heading, imperial or metric, either decimal mark); any other file goes through the heading map and its preview (5.0 review: round trip; 6.1)
    function _importText(text) {
        var I = G.WTS_import, table = null;
        try { table = (I && typeof I.table === 'function') ? I.table(text) : _splitBlock(text); } catch (e) { table = _splitBlock(text); }
        var n = _readOwn(table);
        if (n === null) {      // another table: the heading map and its preview (6.1), nothing is stored before the press there
            if (!I || I.NOT_BUILT || typeof I.map !== 'function') { _note('Import uses the unified importer, which is not available in this build: paste the rows instead.'); return null; }
            var skip = 0; try { skip = I.detect(table).skipRows || 0; } catch (e) { skip = 0; }
            table = (table || []).slice(skip);
            if (table.length < 2 || !_isHeadLine(table[0].map(function (x) { return String(x == null ? '' : x).trim(); }), [], 0)) { _note('Import: no line of headings was found in the file. Write the headings with their units in the first line, for example "Time (h)" and "WHP (' + _ulab('pressureG', 'psig') + ')".'); return null; }
            var M = _headOpen(table, ST.rows.length, false);
            return { n: 0, how: 'preview', rows: M ? M.rows.length : 0, unmatched: M ? M.left.slice() : [] };
        }
        _commit(true); _note('Imported ' + n + ' row' + (n === 1 ? '' : 's') + '.' + (UNMATCHED.length ? ' Columns not matched to the sheet (left out): ' + UNMATCHED.slice(0, 6).join(', ') + (UNMATCHED.length > 6 ? ', …' : '') + '.' : ''));
        return { n: n, how: 'own', unmatched: UNMATCHED.slice() };
    }
    function _ownNum(x) {
        if (typeof x === 'number') return isFinite(x) ? x : null;
        var s = String(x == null ? '' : x).trim(); if (s === '') return null;
        if (s.indexOf('.') === -1) s = s.replace(',', '.');
        return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? parseFloat(s) : NaN;
    }
    // null = not the sheet's own layout (needs the "t (h)" heading and at least three other headings of this sheet)
    function _readOwn(table) {
        if (!Array.isArray(table) || table.length < 1 || !Array.isArray(table[0])) return null;
        var U = _U(), CAT = U && U.CATEGORIES ? U.CATEGORIES : null, cols = _cols(ST.setup), byHead = {};
        var norm = function (h) { return String(h == null ? '' : h).replace(/^\uFEFF/, '').trim().toLowerCase(); };
        cols.forEach(function (c) {
            byHead[norm(c.l + (c.u ? ' (' + c.u + ')' : ''))] = { c: c, sys: 'imperial' };
            var ml = (c.cat && CAT && CAT[c.cat] && CAT[c.cat].metric) ? CAT[c.cat].metric.label : null;
            if (ml && !byHead[norm(c.l + ' (' + ml + ')')]) byHead[norm(c.l + ' (' + ml + ')')] = { c: c, sys: 'metric' };
        });
        var head = table[0], map = head.map(function (h) { return byHead[norm(h)] || null; });
        var hasT = map.some(function (m) { return m && m.c.k === 't'; }), hits = map.filter(Boolean).length;
        if (!hasT || hits < 4) return null;
        UNMATCHED = []; head.forEach(function (h, j) { if (!map[j] && String(h || '').trim()) UNMATCHED.push(String(h).trim()); });
        var n = 0;
        table.slice(1).forEach(function (cells) {
            if (!Array.isArray(cells) || ST.rows.length >= MAXROWS) return;
            var r = {}, any = false;
            map.forEach(function (m, j) {
                if (!m) return;
                var raw = cells[j], c = m.c;
                if (c.type) {
                    var tx = String(raw == null ? '' : raw);
                    if (/^'[=+\-@\t\r]/.test(tx)) tx = tx.slice(1);      // the export's formula guard
                    if (tx.trim() === '') return;
                    _set(r, c.k, tx); any = true; return;
                }
                var v = _ownNum(raw);
                if (!_fin(v)) return;
                if (m.sys === 'metric' && U && c.cat) v = U.convertCategory(v, c.cat, 'metric', 'imperial');
                _set(r, c.k, v); any = true;
            });
            if (any) { ST.rows.push(r); n++; }
        });
        return n;
    }
    // ── one wall-time rule for rows made from absolute times (import t_ms, historian buckets) ──
    // clock text = the wall time in the well's site zone (WTS_wells.meta(active).tz '+hh:mm'), else the zone given with the data (the
    // importer's tz), else the browser's local zone — the same wall-text basis the engine parses typed clocks on. t (h) continues the sheet:
    // from the last row's clock when it has one, else one data step (or the sheet's last interval, else 1 h) after the last row; 0 on an
    // empty sheet.
    function _tzOff(tz) { var m = /^([+-])(\d{2}):(\d{2})$/.exec(String(tz || '')); return m ? (m[1] === '-' ? -1 : 1) * ((+m[2]) * 60 + (+m[3])) * 60000 : null; }
    function _siteTz() { var W = G.WTS_wells; try { var m = (W && typeof W.meta === 'function') ? W.meta() : null; return m && m.tz ? m.tz : null; } catch (e) { return null; } }
    function _wall(ms, tz) {
        var off = _tzOff(tz);
        if (off !== null) return new Date(ms + off).toISOString().slice(0, 16);
        var d = new Date(ms), p2 = function (x) { return (x < 10 ? '0' : '') + x; };
        return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes());
    }
    function _placer(msList, dataTz) {
        var tz = _siteTz() || dataTz || null, L = ST.rows.length, base = L ? ST.rows[L - 1] : null, prev = L > 1 ? ST.rows[L - 2] : null;
        var baseT = base && _fin(base.t) ? base.t : null, baseC = base && base.clock ? Date.parse(base.clock) : NaN;
        var ms0 = null, step = null;
        for (var j = 0; j < msList.length; j++) if (_fin(msList[j])) { ms0 = msList[j]; for (var k = j + 1; k < msList.length; k++) if (_fin(msList[k]) && msList[k] > ms0) { step = (msList[k] - ms0) / 3600000; break; } break; }
        var gap = step || (baseT !== null && prev && _fin(prev.t) && baseT > prev.t ? baseT - prev.t : 1);
        return function (ms) {
            if (!_fin(ms) || ms0 === null) return null;
            var cl = _wall(ms, tz), t = null;
            if (baseT !== null && isFinite(baseC)) { var tc = baseT + (Date.parse(cl) - baseC) / 3600000; if (tc > baseT) t = tc; }
            if (t === null) t = (baseT === null ? 0 : baseT + gap) + (ms - ms0) / 3600000;
            return { t: Math.round(t * 1e6) / 1e6, clock: cl };
        };
    }
    // rows of a WTS_import.map result (IMPORT_RESULT of _v5-l2-shapes.js): canonical values keyed by the grid keys; time from t_ms (UTC
    // epoch ms) through the wall-time rule unless the file gave t.
    // importer keys (WTS_import slug + unit suffix, e.g. oil_rate_stbd, bs_w_pct) → grid keys (oil.rate_stbd, bsw_pct); integration fix 5.0
    var IMP_ALIAS = { bs_w_pct: 'bsw_pct', bsw: 'bsw_pct', choke: 'choke_64', bean: 'choke_64', choke_size: 'choke_64', h2s: 'h2s_ppm', co2: 'co2_pct',
        chloride_ppm: 'cl_ppm', chlorides_ppm: 'cl_ppm', casing_pressure_psig: 'csg_psig', separator_pressure_psig: 'sep_psig', sep_pressure_psig: 'sep_psig',
        // the sheet's own headings as the importer slugs them (5.0 review)
        t_h: 't', whp_2_psig: 'whp2_psig', casing_psig: 'csg_psig', dn_choke_psig: 'dsc_psig', sep_p_psig: 'sep_psig', sep_t_F: 'sep_F', sep_t_f: 'sep_F',
        oil_meter_bbl: 'oil.m1_bbl', water_meter_bbl: 'water.m1_bbl', static_psig: 'gas.ps_psig', gas_t_F: 'gas.tf_F', gas_t_f: 'gas.tf_F' };
    // importer value (its canonical unit) → the grid column's unit; the differential arrives in psi, the grid keeps inH2O at 60 °F
    var IMP_FACTOR = { hw_psi: ['gas.hw_inH2O', 27.707] };
    var UNMATCHED = [];
    function _impKey(k, keys) {
        if (keys[k]) return k;
        if (IMP_FACTOR[k] && keys[IMP_FACTOR[k][0]]) return IMP_FACTOR[k][0];
        var m = /^(oil|gas|water|sample|event)_(.+)$/.exec(k);
        if (m && keys[m[1] + '.' + m[2]]) return m[1] + '.' + m[2];
        return IMP_ALIAS[k] && keys[IMP_ALIAS[k]] ? IMP_ALIAS[k] : null;
    }
    function _addImported(res) {
        var keys = {}; _cols(ST.setup).forEach(function (c) { keys[c.k] = 1; });
        UNMATCHED = [];
        var tms = res.t_ms && typeof res.t_ms.length === 'number' ? Array.prototype.slice.call(res.t_ms) : [], n = 0;
        var place = _placer(tms, res.tz);
        res.rows.forEach(function (row, i) {
            if (!row || typeof row !== 'object' || ST.rows.length >= MAXROWS) return;
            var r = {};
            Object.keys(row).forEach(function (k) {
                var g = k === 't' ? 't' : _impKey(k, keys), v = row[k];
                if (g && IMP_FACTOR[k] && IMP_FACTOR[k][0] === g && _fin(v)) v = v * IMP_FACTOR[k][1];
                if (g) _set(r, g, v); else if (UNMATCHED.indexOf(k) === -1) UNMATCHED.push(k);
            });
            if (!_fin(r.t)) { var pl = place(tms[i]); if (pl) { r.t = pl.t; if (r.clock == null) r.clock = pl.clock; } }
            ST.rows.push(r); n++;
        });
        return n;
    }
    // ── one unit reader for the historian fill and for pasted headings (6.1) ──
    // The spellings are those of WTS_import (its unitTable), never a list of our own. A unit the app itself shows in Metric (kPa, °C) keeps the
    // app's own factor, so that the sheet shows in Metric what the gauge said (as before 6.1).
    // fam → [family of the spelling table, a key of that family for WTS_import.toCanon, the unit of the sheet in plain words]
    var FAM = { gauge: ['pressure', 'x_psig', 'psig'], diff: ['pressure', 'x_psi', 'inH2O'], temp: ['temperature', 'x_F', '°F'], time: ['time', 'x_h', 'h'], pct: ['percent', 'x_pct', '%'],
        liq: ['liquidRate', 'x_stbd', 'STB/d'], gas: ['gasRate', 'x_mscfd', 'Mscf/d'], vol: ['liquidVolume', 'x_bbl', 'bbl'], choke: ['choke', 'x_64', '1/64 in'] };
    var INH2O_PER_PSI = 27.707;     // inH2O at 60 °F, as the importer
    function _patmSheet() {
        var v = ST.setup && ST.setup.patm_psia; if (_fin(v)) return v;
        var B = G.WTS_baseConditions;
        try { if (B && B.patm && typeof B.patm.resolve === 'function') return B.patm.resolve(14.696).psia; } catch (e) { /* default below */ }
        return 14.696;
    }
    function _uNorm(u) { return String(u == null ? '' : u).trim().toLowerCase().replace(/\s+/g, ''); }
    // → { f: function (value) → field units, abs, bare } | { err: why it cannot be read }
    function _unitConv(unit, fam) {
        var I = G.WTS_import, F = FAM[fam], sp = _uNorm(unit), u = null, no = { err: 'the unit "' + String(unit).slice(0, 20) + '" is not known here' };
        if (!I || typeof I.unit !== 'function' || !F) return { err: 'units cannot be read in this build' };
        if (fam === 'choke') {
            if (/^1?\/64(ths?|in|inch|")?$/.test(sp)) return { f: function (v) { return v; } };
            u = I.unit(unit, 'lengthSmall');
            if (u && u.family === 'lengthSmall') return { f: function (v) { return (v * u.factor + u.offset) * 64; } };
            u = I.unit(unit, 'choke');
            return u && u.family === 'choke' ? { f: function (v) { return v * u.factor + u.offset; } } : no;
        }
        u = I.unit(unit, F[0]);
        if (!u || u.family !== F[0]) return no;
        if (fam === 'gauge' || fam === 'temp') {
            var U = _U(), e = U && typeof U.unitTable === 'function' ? U.unitTable().filter(function (x) { return x.spelling === sp; })[0] : null, cat = fam === 'temp' ? 'temperature' : 'pressureG';
            if (e && u.abs !== true && e.system === 'metric' && (fam === 'temp' ? e.cat === 'temperature' : (e.cat === 'pressure' || e.cat === 'pressureG')))
                return { f: function (v) { return U.convertCategory(v, cat, 'metric', 'imperial'); }, bare: fam === 'gauge' && !/(g|\(g\))$/.test(sp) };
        }
        if (fam === 'gauge') {
            var pa = u.abs === true ? _patmSheet() : 0;
            return { f: function (v) { return v * u.factor + u.offset - pa; }, abs: u.abs === true, bare: u.abs !== true && !/(g|\(g\)|gauge|gage)$/.test(sp) };
        }
        if (fam === 'diff') {
            if (u.abs === true && /a$|\(a\)$|abs|absolute/.test(sp)) return { err: '"' + String(unit).slice(0, 20) + '" is an absolute pressure, not a differential' };
            return { f: function (v) { return (v * u.factor + u.offset) * INH2O_PER_PSI; } };
        }
        return { f: function (v) { return I.toCanon(v, unit, F[1]); } };     // Sm³ and Nm³ as the importer reads them
    }

    // Fill from historian: one row per step. Pressures, temperatures and rates = time-weighted bucket means (WTS_historian.query 'twa'; a bucket
    // is labelled with its start, so a mean covers the step that starts at the row time). Meters and the choke are never means: raw samples, the
    // latest at or before the row time (6.1). Units through _unitConv; a tag without a unit is asked about, an unknown unit leaves the column out.
    // m: the reading this set-up needs (oil / gas / water mode); pt: a reading at the row time
    var HCH = [
        { id: 'tl_h_whp', k: 'whp_psig', l: 'WHP', fam: 'gauge' }, { id: 'tl_h_wht', k: 'wht_F', l: 'WHT', fam: 'temp' }, { id: 'tl_h_csg', k: 'csg_psig', l: 'Casing', fam: 'gauge' },
        { id: 'tl_h_dsc', k: 'dsc_psig', l: 'Downstream choke pressure', fam: 'gauge' }, { id: 'tl_h_sep', k: 'sep_psig', l: 'Separator pressure', fam: 'gauge' }, { id: 'tl_h_sept', k: 'sep_F', l: 'Separator temperature', fam: 'temp' },
        { id: 'tl_h_choke', k: 'choke_64', l: 'Choke', fam: 'choke', pt: true },
        { id: 'tl_h_mo', k: 'oil.m1_bbl', l: 'Oil meter', fam: 'vol', pt: true, m: ['oil', 'meter'] }, { id: 'tl_h_qo', k: 'oil.rate_stbd', l: 'Oil rate', fam: 'liq', m: ['oil', 'rate'] },
        { id: 'tl_h_hw', k: 'gas.hw_inH2O', l: 'Gas differential', fam: 'diff', m: ['gas', 'orifice'] }, { id: 'tl_h_ps', k: 'gas.ps_psig', l: 'Gas static pressure', fam: 'gauge', m: ['gas', 'orifice'] },
        { id: 'tl_h_tf', k: 'gas.tf_F', l: 'Gas temperature', fam: 'temp', m: ['gas', 'orifice'] }, { id: 'tl_h_qg', k: 'gas.rate_mscfd', l: 'Gas rate', fam: 'gas', m: ['gas', 'rate'] },
        { id: 'tl_h_mw', k: 'water.m1_bbl', l: 'Water meter', fam: 'vol', pt: true, m: ['water', 'meter'] }, { id: 'tl_h_qw', k: 'water.rate_bwpd', l: 'Water rate', fam: 'liq', m: ['water', 'rate'] }
    ];
    var PT_FRESH = 5 * 60000, PT_HOLD = 35 * 60000;      // Live Data logs an unchanged value at least every 30 min
    function _histOn(c) { return !c.m || !!(ST.setup && ST.setup[c.m[0]] && ST.setup[c.m[0]].mode === c.m[1]); }
    function _histBoxes() {
        HCH.forEach(function (c) { var e = $(c.id), w = e && e.parentNode; if (w && w.style) w.style.display = _histOn(c) ? '' : 'none'; });
    }
    // the reading of a raw series at a row time → { v } | { why, age (min, no later sample) }
    function _pointAt(s, tm) {
        var T = s.t || [], i = -1, lo = 0, hi = T.length - 1;
        while (lo <= hi) { var mid = (lo + hi) >> 1; if (T[mid] <= tm) { i = mid; lo = mid + 1; } else hi = mid - 1; }
        if (i < 0 || tm - T[i] > PT_HOLD) return { why: 'none' };
        if (s.rollup && s.rollup[i]) return { why: 'avg' };
        if (!_fin(s.v && s.v[i]) || (s.q && s.q[i] !== 0)) return { why: 'bad' };
        if (tm - T[i] <= PT_FRESH) return { v: s.v[i] };
        if (i + 1 < T.length && !(s.rollup && s.rollup[i + 1]) && T[i + 1] - T[i] <= PT_HOLD) return { v: s.v[i] };
        return { why: 'old', age: Math.round((tm - T[i]) / 60000) };
    }
    function _list(a) { return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : (a[0] || ''); }
    function _fillHistorian() {
        var H = G.WTS_historian;
        if (!H || typeof H.query !== 'function') return _note('The historian is not available (Live Data → Mini WellOS).');
        // From / To are wall times: in the site zone when the well has one, else the browser's zone (the same rule as the clock text)
        var soff = _tzOff(_siteTz()), wallMs = function (v) { v = String(v || ''); return soff === null ? Date.parse(v) : Date.parse(v.length === 16 ? v + ':00Z' : v + 'Z') - soff; };
        var from = wallMs(($('tl_h_from') || {}).value), to = wallMs(($('tl_h_to') || {}).value), step = _parse(($('tl_h_step') || {}).value || '60');
        if (!isFinite(from) || !isFinite(to) || !(to > from)) return _note('Enter the From and To times (To after From).');
        if (!(_fin(step) && step >= 1)) return _note('Row step must be at least 1 min.');
        var b = Math.round(step * 60000), want = [];
        HCH.forEach(function (c) { var v = (($(c.id) || {}).value || '').trim(); if (v && _histOn(c)) want.push({ c: c, tag: v }); });
        if (!want.length) return _note('Name at least one tag.');
        var tagsOf = function (pt) { var a = []; want.forEach(function (w) { if (!!w.c.pt === pt && a.indexOf(w.tag) === -1) a.push(w.tag); }); return a; };
        var means = tagsOf(false), pts = tagsOf(true), rows0 = ST.rows, n0 = rows0.length, req = JSON.stringify([from, to, b, want.map(function (w) { return [w.c.k, w.tag]; })]);
        if (pts.length && (to - from) / b > MAXROWS) return _note('The sheet holds at most ' + MAXROWS + ' rows: choose a longer row step or a shorter window.');
        _note('Reading the historian…');
        var q1 = means.length ? H.query({ tags: means, from: from, to: to, agg: 'twa', bucketMs: b }) : { series: [] };
        return Promise.resolve(q1).then(function (r1) {
            if (!pts.length) return _histStore(r1, null);
            var last = Math.max(to, _maxT(r1));
            return Promise.resolve(H.query({ tags: pts, from: Math.min(from, _minT(r1, from)) - PT_HOLD, to: last + PT_HOLD, agg: 'raw', maxPoints: 0 })).then(function (r2) { return _histStore(r1, r2); });
        }).catch(function (e) { _note('Historian: ' + ((e && e.message) || 'read failed') + '.'); });

        function _histStore(r1, r2) {
            if (ST.rows !== rows0 || rows0.length !== n0) return _note('The sheet changed while the historian was read: nothing was filled. Press Fill rows again.');
            var by = function (r, tag) { return ((r && r.series) || []).filter(function (s) { return s && s.tag === tag; })[0] || null; };
            var has = function (s) { return !!(s && s.t && s.t.length); };
            var left = [], blank = [], use = [], bare = [], abs = [], said = [], held = 0;      // held: tags with readings that were left out
            want.forEach(function (w) {
                var s = by(w.c.pt ? r2 : r1, w.tag);
                if (!has(s)) { left.push(w.c.l + ' (' + (s && s.missing ? 'no tag "' + w.tag.slice(0, 40) + '" in the historian' : 'no data in that window') + ')'); return; }
                held++;
                if (w.c.pt && s.decimated) { left.push(w.c.l + ' (the historian gave thinned readings)'); return; }
                var unit = s.unit == null ? '' : String(s.unit).trim();
                if (unit === '' && w.c.fam === 'choke') { left.push('Choke (the tag has no unit: 1/64 in, in or mm)'); return; }
                if (unit === '') { blank.push(w.c.l + ' as ' + FAM[w.c.fam][2]); use.push({ w: w, s: s, f: function (v) { return v; } }); return; }
                var cv = _unitConv(unit, w.c.fam);
                if (cv.err) { left.push(w.c.l + ' (' + cv.err + ')'); return; }
                if (cv.bare) bare.push(w.c.l + ' in ' + unit);
                if (cv.abs) abs.push(w.c.l);
                use.push({ w: w, s: s, f: cv.f });
            });
            var leftTxt = left.length ? ' Left out: ' + left.join('; ') + '.' : '';
            if (blank.length) {
                var k = req + '|' + blank.join('|');
                if (ST.histAsk !== k) { ST.histAsk = k; return _note('No unit is recorded with ' + (blank.length > 1 ? 'these tags' : 'this tag') + '. Press Fill rows again to read ' + _list(blank) + ', or give the tag its unit in Live Data first. Nothing was filled.' + leftTxt); }
                said.push('No unit recorded, read as you confirmed: ' + _list(blank) + '.');
            }
            ST.histAsk = null;
            // the row times: the buckets of the means and, with a meter or the choke, every step of the window
            var at = {}, put = function (t, key, v) { (at[t] = at[t] || {})[key] = v; };
            use.forEach(function (x) { if (x.w.c.pt) return; x.s.t.forEach(function (t, j) { var v = x.s.v && x.s.v[j]; if (_fin(v)) put(t, x.w.c.k, x.f(v)); }); });
            var pt = use.filter(function (x) { return x.w.c.pt; }), grid = Object.keys(at).map(Number);
            if (pt.length) for (var g = Math.ceil(from / b) * b; g <= to; g += b) if (!at[g]) grid.push(g);
            pt.forEach(function (x) { x.miss = []; grid.forEach(function (t) { var r = _pointAt(x.s, t); if (_fin(r.v)) put(t, x.w.c.k, x.f(r.v)); else x.miss.push({ t: t, why: r.why, age: r.age }); }); });
            var times = Object.keys(at).map(Number).sort(function (p, q) { return p - q; });
            if (!times.length) {
                // readings there are, but none that may be used: say why, not "no data"
                var why0 = pt.map(function (x) { var w = {}; x.miss.forEach(function (y) { w[y.why] = 1; }); return w.avg ? x.w.c.l + ' (only minute averages are kept for that time)' : w.bad ? x.w.c.l + ' (the readings are bad)' : w.old ? x.w.c.l + ' (no reading close enough to a row time)' : ''; }).filter(Boolean);
                return _note((why0.length ? 'Nothing was filled: ' + why0.join('; ') + '.' : held && !use.length ? 'Nothing was filled.' : 'The historian has no data for these tags in that window.') + leftTxt);
            }
            if (n0 + times.length > MAXROWS) return _note('The sheet holds at most ' + MAXROWS + ' rows and this fill has ' + times.length + ': nothing was filled. Choose a longer row step or a shorter window.');
            var place = _placer(times, null), clockOf = {}, anyMean = use.some(function (x) { return !x.w.c.pt; }), anyPt = pt.some(function (x) { return x.miss.length < grid.length; });
            var remark = anyMean ? 'historian (time-weighted mean' + (anyPt ? '; meters and choke at the row time' : '') + ')' : 'historian (reading at the row time)';
            times.forEach(function (tm) {
                var pl = place(tm), r = { t: pl.t, clock: pl.clock, remark: remark };
                clockOf[tm] = pl.clock;
                Object.keys(at[tm]).forEach(function (key) { _set(r, key, at[tm][key]); });
                ST.rows.push(r);
            });
            pt.forEach(function (x) {
                var m = x.miss.filter(function (y) { return at[y.t]; }).sort(function (p, q) { return p.t - q.t; }); if (!m.length) return;
                var why = m[0].why === 'old' ? ' (last reading ' + m[0].age + ' min before the row)' : m[0].why === 'bad' ? ' (the last reading before the row is bad)' : m[0].why === 'avg' ? ' (only minute averages are kept for that time)' : '';
                said.push(x.w.c.l + ': no reading for ' + m.length + ' row' + (m.length === 1 ? '' : 's') + ' from ' + String(clockOf[m[0].t]).slice(11) + why + '.');
            });
            if (abs.length) said.push('Absolute, taken to gauge with ' + _uf(_patmSheet(), 'pressureA', 3, 'psia', 3) + ': ' + _list(abs) + '.');
            if (bare.length) said.push('Read as gauge pressure: ' + _list(bare) + '.');
            if (anyMean) said.push('Pressures, temperatures and rates are means over the step that starts at the row time.');
            if (anyPt) said.push('Meters and choke are the last reading at or before the row time.');
            _commit(true);
            _note('Filled ' + times.length + ' row' + (times.length === 1 ? '' : 's') + ' from the historian.' + leftTxt + (said.length ? ' ' + said.join(' ') : ''));
        }
    }
    function _maxT(r) { var m = -Infinity; ((r && r.series) || []).forEach(function (s) { (s.t || []).forEach(function (t) { if (t > m) m = t; }); }); return m; }
    function _minT(r, d) { var m = d; ((r && r.series) || []).forEach(function (s) { (s.t || []).forEach(function (t) { if (t < m) m = t; }); }); return m; }

    // ── hand-offs ─────────────────────────────────────────────────────
    function _hand(html) { var h = $('tl_hand'); if (h) { h.innerHTML = html; h.style.display = html ? '' : 'none'; } }
    function _toPrism() {
        var T = G.WTS_testlog; if (!T || typeof T.sendToPrism !== 'function') return;
        var r = T.sendToPrism(null, {});
        if (!r.ok) return _hand(_esc((r.errors || ['Nothing to send.'])[0]));
        _hand('&#10003; ' + r.events.length + ' event' + (r.events.length === 1 ? '' : 's') + ' sent to PRiSM (' + _esc(r.fluid) + ' rates; a re-send updates them)' + (r.seed && r.seed.ok ? ', rate history seeded from them' : '') +
            '. The sheet\'s t = 0 is taken as the dataset\'s t = 0. In PRiSM they stand in Data, Gauges &amp; events.' + (r.warnings.length ? '<br>&#9888; ' + r.warnings.map(_esc).join('<br>&#9888; ') : ''));
    }
    function _toGd() {
        var T = G.WTS_testlog; if (!T) return;
        var r = T.toGasdeliv(null, {});
        if (!r.ok) return _hand(_esc((r.errors || ['Nothing to copy.'])[0]));
        var csv = 'type,q (MSCFD),pwf (psia),pws (psia)\n' + r.rows.map(function (p) { return [p.kind, Number(p.q.toPrecision(10)), Number(p.pwf.toPrecision(10)), p.pws == null ? '' : Number(p.pws.toPrecision(10))].join(','); }).join('\n');
        ST.clip = csv;
        try { if (G.navigator && G.navigator.clipboard && typeof G.navigator.clipboard.writeText === 'function') G.navigator.clipboard.writeText(csv); } catch (e) { /* shown below */ }
        _hand('&#10003; ' + r.rows.length + ' test point' + (r.rows.length === 1 ? '' : 's') + ' copied in the Gas Deliverability import format. No need to paste: on Gas Deliverability &amp; AOF, Take from, Test Data Sheet brings them over.<br>&#9888; ' + r.warnings.map(_esc).join('<br>&#9888; ') +
            '<pre style="white-space:pre-wrap;margin:6px 0 0">' + _esc(csv) + '</pre>');
    }
    function _toWp() {
        var T = G.WTS_testlog, M = G.WTS_wp_model; if (!T) return;
        var r = T.toWpTests(null, {});
        if (!r.ok) return _hand(_esc((r.errors || ['Nothing to copy.'])[0]));
        if (!M || typeof M.read !== 'function' || typeof M.write !== 'function') return _hand('Well Performance is not available.');
        if (typeof G.confirm === 'function' && !G.confirm('Add ' + r.rows.length + ' test' + (r.rows.length === 1 ? '' : 's') + ' from this sheet to the Well Performance tests of the active well?')) return;
        var cur = (M.read().tests || []).filter(function (x) { return !r.rows.some(function (y) { return y.id === x.id; }); });
        var all = cur.concat(r.rows).slice(0, 50);
        var w = M.write({ tests: JSON.parse(JSON.stringify(all)) });
        _hand(w && w.ok ? '&#10003; ' + r.rows.length + ' test' + (r.rows.length === 1 ? '' : 's') + ' written to Well Performance (tests with the same id are replaced).' + (r.warnings || []).map(function (x) { return '<br>&#9888; ' + _esc(x); }).join('') : '&#10007; ' + _esc((w && w.errors && w.errors[0]) || 'not written'));
    }

    // ── calc ──────────────────────────────────────────────────────────
    var FMT = { n: _fmt, vol: function (v, u) { return _uf(v, 'volume', 1, u); } };      // the engine words its cumulative findings in the units and number format of the page
    G.WTS_testlog_store.fmt = FMT;      // the job report lists the findings of the stored sheet in the same words
    function _wellId() { var W = G.WTS_wells; try { return (W && typeof W.active === 'function') ? W.active() : null; } catch (e) { return null; } }
    G.calcTestLog = function () {
        G.WTS_state = G.WTS_state || {};
        if (!$('tl_root')) return;
        if (!Array.isArray(ST.rows)) ST.rows = _rowsLoad();
        ST.setup = _setupDom();
        var T = G.WTS_testlog, res = $('tl_res');
        if (!T || typeof T.compute !== 'function' || T.NOT_BUILT) { if (res) res.innerHTML = '<div class="val-error">The Test Data Sheet engine is not loaded.</div>'; return; }
        var c = T.compute(ST.rows, ST.setup);
        ST.last = c;
        var P = T.periods(c.rows, { setup: ST.setup }), Fd = T.validate(c.rows, ST.setup.tol, { fmt: FMT }), cu = T.cleanup(c.rows, ST.setup.criteria);
        G.WTS_state.testlog = { ok: c.ok, periods: P, findings: Fd, cleanup: cu, ts: Date.now() };
        if (!$('tl_grid')) _renderGrid();
        else {   // refresh the computed cells in place (keeps the focus in the grid)
            var d = _doc();
            Array.prototype.slice.call(d.querySelectorAll('#tl_grid tr[data-r]')).forEach(function (tr) {
                var cr = c.rows[+tr.getAttribute('data-r')] || {};
                Array.prototype.slice.call(tr.querySelectorAll('.tl-c')).forEach(function (td) {
                    var w = td.getAttribute('data-c');
                    td.textContent = w === 'oil' ? _cmp(cr.oil_stbd, 'liquidRate', 1) : w === 'gas' ? _cmp(cr.gas_mscfd, 'gasRateSmall', 1) : w === 'water' ? _cmp(cr.water_bwpd, 'liquidRate', 1) : _cmp(cr.gor_scf_stb, 'gor', 0);
                });
            });
            var cn = $('tl_count'); if (cn) cn.textContent = ST.rows.length + ' row' + (ST.rows.length === 1 ? '' : 's');
        }
        if (res) res.innerHTML = _resHtml(c, P, Fd, cu);
        _showMsg();
        try { var d2 = _doc(); if (d2 && typeof G.CustomEvent === 'function') d2.dispatchEvent(new G.CustomEvent('wts:testlog-changed', { detail: { wellId: _wellId(), periods: P.length, rows: ST.rows.length } })); } catch (e) { /* ignore */ }
    };
    function _resHtml(c, P, Fd, cu) {
        var h = '<div class="rbox"><div class="rbox-title">③ Flow periods and stabilised rates</div>';
        if (!P.length) h += '<div class="info-bar">No readings yet: add rows, paste a block or fill from the historian.</div>';
        else {
            var anyU = P.some(function (p) { return p.u95; });
            h += '<div style="max-width:100%;overflow-x:auto"><table class="dtable" id="tl_ptable"><thead><tr><th>Period</th><th>Kind</th><th>Start (h)</th><th>End (h)</th><th>Oil (' + _esc(_ulab('liquidRate', 'STB/d')) + ')</th><th>Gas (' + _esc(_ulab('gasRateSmall', 'Mscf/d')) +
                ')</th><th>Water (' + _esc(_ulab('liquidRate', 'bbl/d')) + ')</th><th>GOR (' + _esc(_ulab('gor', 'scf/STB')) + ')</th><th>Cum oil (' + _esc(_ulab('volume', 'bbl')) + ')</th><th>Cum gas (' + _esc(_ulab('gasVolume', 'MMscf')) + ')</th><th>Stable</th>' + (anyU ? '<th>±U95 oil (%)</th><th>±U95 gas (%)</th>' : '') + '</tr></thead><tbody>';
            P.forEach(function (p) {
                h += '<tr><td>' + _esc(p.id) + '</td><td>' + _esc(p.kind) + '</td><td>' + _fmt(p.t0, 2) + '</td><td>' + _fmt(p.t1, 2) + '</td><td>' + _cmp(p.rates.oil_stbd, 'liquidRate', 1) + '</td><td>' + _cmp(p.rates.gas_mscfd, 'gasRateSmall', 1) +
                    '</td><td>' + _cmp(p.rates.water_bwpd, 'liquidRate', 1) + '</td><td>' + _cmp(p.gor_scf_stb, 'gor', 0) + '</td><td>' + _cmp(p.cum.oil_stb, 'volume', 1) + '</td><td>' + (_fin(p.cum.gas_mscf) ? _cmp(p.cum.gas_mscf / 1000, 'gasVolume', 4) : '—') +
                    '</td><td>' + (p.stable === null ? '—' : (p.stable ? '&#10003; yes' : '&#9888; no')) + '</td>' +
                    (anyU ? '<td>' + (p.u95 && _fin(p.u95.oil_pct) ? '±' + _fmt(p.u95.oil_pct, 2) : '—') + '</td><td>' + (p.u95 && _fin(p.u95.gas_pct) ? '±' + _fmt(p.u95.gas_pct, 2) : '—') + '</td>' : '') + '</tr>';
            });
            h += '</tbody></table></div>';
            // a period with more than one choke size, said at the periods; the periods change only with the button
            var mix = Fd.filter(function (f) { return f.code === 'CHOKE_MIX'; });
            mix.forEach(function (f) { h += '<div class="verdict-warn" style="color:var(--yellow)">⚠ ' + _esc(f.text) + '</div>'; });
            if (mix.length || ST.ckUndo) h += '<div class="btn-row rp-skip">' + (mix.length ? '<button type="button" class="btn btn-secondary" id="tl_ck_split">Start a period at each choke change</button>' : '') +
                (ST.ckUndo ? '<button type="button" class="btn btn-secondary" id="tl_ck_undo">Undo the choke events</button>' : '') + '</div>';
            var lastFlow = P.filter(function (p) { return p.kind !== 'shutin'; }).pop();
            if (lastFlow) {
                h += '<div class="rrow"><span class="rl">Last flow period</span><span class="rv">' + _esc(lastFlow.id) + '</span></div>' +
                    '<div class="rrow"><span class="rl">Oil rate</span><span class="rv">' + _uf(lastFlow.rates.oil_stbd, 'liquidRate', 1, 'STB/d') + '</span></div>' +
                    '<div class="rrow"><span class="rl">Gas rate</span><span class="rv">' + _uf(lastFlow.rates.gas_mscfd, 'gasRateSmall', 1, 'Mscf/d') + '</span></div>' +
                    '<div class="rrow"><span class="rl">Water rate</span><span class="rv">' + _uf(lastFlow.rates.water_bwpd, 'liquidRate', 1, 'bbl/d') + '</span></div>' +
                    '<div class="rrow"><span class="rl">GOR</span><span class="rv">' + _uf(lastFlow.gor_scf_stb, 'gor', 0, 'scf/STB') + '</span></div>' +
                    '<div class="rrow"><span class="rl">WGR</span><span class="rv">' + _uf(lastFlow.wgr_bbl_mmscf, 'cgr', 1, 'bbl/MMscf') + '</span></div>' +
                    '<div class="rrow"><span class="rl">CGR</span><span class="rv">' + _uf(lastFlow.cgr_bbl_mmscf, 'cgr', 1, 'bbl/MMscf') + '</span></div>';
                if (lastFlow.sepAtSample) h += '<div class="rrow"><span class="rl">Separator at sample ' + _esc(lastFlow.sepAtSample.id || '') + '</span><span class="rv">' + _uf(lastFlow.sepAtSample.sep_psig, 'pressureG', 0, 'psig') + ', ' + _uf(lastFlow.sepAtSample.sep_F, 'temperature', 0, '°F') + '</span></div>';
                var eroAll = lastFlow.rows.map(function (i) { return c.rows[i] && c.rows[i].erosion; }).filter(Boolean), ero = eroAll.filter(function (e) { return e.ok; });
                if (ero.length) {
                    var worst = ero.reduce(function (a, e) { return (e.E_mm_y > a.E_mm_y) ? e : a; }, ero[0]), vr = ero.reduce(function (a, e) { return Math.max(a, e.ratio); }, 0);
                    h += '<div class="rrow"><span class="rl">Sand erosion (largest, Erosional Velocity engine)</span><span class="rv">' + _fmt(worst.E_mm_y, 3) + ' mm/y</span></div>' +
                        '<div class="rrow"><span class="rl">Flowline velocity / erosional velocity (largest)</span><span class="rv">' + _fmt(vr, 2) + '</span></div>';
                    if (ero.some(function (e) { return e.sandOk === false || e.velOk === false; })) h += '<div class="verdict-warn" style="color:var(--yellow)">⚠ Sand erosion above 0.1 mm/y or flowline velocity above the erosional velocity on a row of ' + _esc(lastFlow.id) + ' (Erosional Velocity page rules).</div>';
                }
                // 6.2: a check the engine refused is said, with its reason: rows and warning that only stay away would read as "no erosion"
                if (eroAll.length > ero.length) {
                    var pa = _patmSheet(), refused = eroAll.filter(function (e) { return !e.ok; });
                    var whyE = (pa >= 4 && pa <= 16) ? _esc((refused[0].errors || [])[0] || 'the Erosional Velocity engine refused the inputs') :
                        'the atmospheric pressure of the sheet, ' + _uf(pa, 'pressureA', 2, 'psia', 2) + ', must be between ' + _uf(4, 'pressureA', 2, 'psia', 2) + ' and ' + _uf(16, 'pressureA', 2, 'psia', 2);
                    h += '<div class="verdict-warn" style="color:var(--yellow)">⚠ Sand erosion not worked out on ' + refused.length + ' of ' + eroAll.length + ' row' + (eroAll.length === 1 ? '' : 's') + ' of ' + _esc(lastFlow.id) + ': ' + whyE.replace(/\.$/, '') + '.</div>';
                }
                var st = lastFlow.stability;
                if (lastFlow.stable === true) h += '<div class="verdict-ok" style="color:var(--green)">✓ ' + _esc(lastFlow.id) + ' is stable: the last ' + st.window_rows + ' rated rows are within ±' + _fmt(st.tol_pct, 1) + ' % of their mean (worst ' + _fmt(st.worst_pct, 2) + ' %, ' + _esc(st.channel) + ').</div>';
                else if (lastFlow.stable === false) h += '<div class="verdict-warn" style="color:var(--yellow)">⚠ ' + _esc(lastFlow.id) + ' is not yet stable: ' + _esc(st.channel) + ' varies ' + _fmt(st.worst_pct, 2) + ' % from its mean on the last ' + st.window_rows + ' rated rows (tolerance ±' + _fmt(st.tol_pct, 1) + ' %).</div>';
                else h += '<div class="verdict-warn" style="color:var(--yellow)">⚠ ' + _esc(lastFlow.id) + ': fewer than ' + st.window_rows + ' rated rows after the period start — no stability verdict yet.</div>';
            }
        }
        h += '</div>';
        // ④ clean-up
        h += '<div class="rbox"><div class="rbox-title">④ Clean-up advisory (your criteria — not a standard)</div>';
        if (!cu.items.length) h += '<div class="info-bar">Set clean-up criteria in the set-up card to see the advisory.</div>';
        else {
            cu.items.forEach(function (it) { h += '<div class="rrow"><span class="rl">' + _esc(it.label) + '</span><span class="rv">' + (it.pass === null ? '— not enough rows' : (it.pass ? '✓ ' : '⚠ ') + (_fin(it.value) ? _fmt(it.value, 2) : _esc(it.value)) + ' (criterion ' + (_fin(it.limit) ? _fmt(it.limit, 2) : _esc(it.limit)) + ')') + '</span></div>'; });
            h += cu.advisory === 'complete' ? '<div style="color:var(--green)">✓ Clean-up complete against your criteria (advice, not a standard).</div>' : '<div style="color:var(--yellow)">⚠ Clean-up not yet complete against your criteria (advice, not a standard).</div>';
        }
        h += '</div>';
        // ⑤ checks
        h += '<div class="rbox"><div class="rbox-title">⑤ Data checks</div>';
        if (!Fd.length) h += '<div style="color:var(--green)">✓ No data-check findings.</div>';
        else {
            h += '<table class="dtable" id="tl_ftable"><thead><tr><th>Check</th><th>Rows</th><th>Finding</th></tr></thead><tbody>';
            Fd.forEach(function (f) { h += '<tr><td>' + (f.severity === 'warn' ? '⚠ ' : 'ⓘ ') + _esc(f.code) + '</td><td>' + _esc(f.rows.slice(0, 12).map(function (x) { return x + 1; }).join(', ') + (f.rows.length > 12 ? ' …' : '')) + '</td><td>' + _esc(f.text) + '</td></tr>'; });
            h += '</tbody></table>';
        }
        (c.warnings || []).slice(0, 5).forEach(function (w) { h += '<div style="color:var(--yellow);margin-top:4px">⚠ ' + _esc(w.msg) + '</div>'; });
        (c.errors || []).forEach(function (e) { h += '<div class="val-error">' + _esc(e) + '</div>'; });
        h += '</div>';
        h += '<div class="info-bar" style="margin-top:8px"><b>Notes</b> Oil: (m1 − m0) × meter factor × CTL (API MPMS 11.1 Table 6A, as the Oil &amp; Gas Rate page) × (1 − BS&amp;W) × shrinkage × 1440 / interval. Gas: the AGA-3 engine of the AGA-3 page (flange taps). ' +
            'Cumulatives: a rate from two meter readings counts from the earlier reading, a typed or orifice rate from the previous row; no hour is counted twice, the row that opens a period adds no volume, ' +
            'and hours without a rate are left out and named under ⑤. A period is stable when its last rated rows are within the tolerance of their mean — your criteria, not a standard. ' +
            'The rate-vs-bean check uses the Choke Performance engine and is provisional — not verified against a published example. Shut-in periods have no stability verdict. ' +
            'Sand erosion (with a flowline ID): the Erosional Velocity page engine at the downstream-of-choke (else separator) pressure and temperature and the atmospheric pressure of this sheet, liquid SG 0.85, Z 0.9, 250 µm sand, bend R/D 1.5, continuous service — its page defaults. ' +
            'U95 (when shown): screening estimate — input uncertainties are your judgement (provisional).</div>';
        return h;
    }

    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    G.WTS_calcRegistry.testlog = {
        key: 'testlog',
        title: 'Test Data Sheet',
        sub: 'Hourly readings, flow periods, stabilised rates and data checks',
        group: 'Well Test & Flowlines',
        icon: '&#9783;',
        desc: 'Log the test readings; periods, net rates, GOR, cumulatives, stability and data checks',
        status: function () {
            var r = _status0();
            // 5.5 (L1): an extension may add a short text (the cost card: its P50 once estimated); nothing changes without one
            G.WTS_testlog_ext.forEach(function (x) { if (!x || typeof x.status !== 'function') return; try { var t = x.status(); if (t && t.text) r.text = (r.text + ' · ' + String(t.text)).slice(0, 80); } catch (e) { /* ignore */ } });
            return r;
        },
        hooks: { silent: true, after: function () { if ($('tl_root')) { ST.rows = _rowsLoad(); G.calcTestLog(); _renderGrid(); } } },
        render: render
    };
    function _status0() {
        var s = G.WTS_state && G.WTS_state.testlog, rows = Array.isArray(ST.rows) ? ST.rows : _rowsLoad();
        if (!rows.length) return { state: 'empty', at: null, text: 'No readings yet', next: null };
        if (!s || !Array.isArray(s.periods)) return { state: 'inputs', at: null, text: rows.length + ' readings', next: null };
        var at = s.ts ? new Date(s.ts).toISOString() : null, warn = (s.findings || []).some(function (f) { return f.severity === 'warn'; });
        var txt = (s.periods.length + ' period' + (s.periods.length === 1 ? '' : 's') + ', ' + rows.length + ' readings' + (warn ? ', data checks to review' : '')).slice(0, 80);
        return { state: warn ? 'warn' : 'result', at: at, text: txt, next: s.periods.length ? { route: 'prism', label: 'Send the periods to PRiSM' } : null };
    }
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('wts:unit-system-changed', function () { if ($('tl_root') && Array.isArray(ST.rows)) { G.calcTestLog(); _renderGrid(); } });
        // 6.2: a change of the site atmospheric pressure (Settings) works the open sheet out again: orifice gas and sand check follow it when the
        // sheet has no pressure of its own. A sheet the Quick Report has captured is captured again, so that both say the same.
        document.addEventListener('wts:site-patm-changed', function () {
            if (!$('tl_root') || !Array.isArray(ST.rows)) return;
            G.calcTestLog();
            try { if (typeof G.WTS_snapshotNow === 'function' && (JSON.parse(G.localStorage.getItem('wts_report_snapshots') || '{}') || {}).testlog) G.WTS_snapshotNow(); } catch (e) { /* the page is right; the capture follows with the next click */ }
        });
        document.addEventListener('wts:number-format-changed', function () { if ($('tl_root') && Array.isArray(ST.rows)) _renderGrid(); });
        // another well or project: the rows are read again from storage on the next calc / store read
        ['wts:project-loaded', 'wts:project-new', 'wts:well-changed'].forEach(function (t) { document.addEventListener(t, function () { ST.rows = $('tl_root') ? _rowsLoad() : null; ST.ckUndo = null; _pvClose(); ST.histAsk = null; ST.last = null; ST.setup = null; if (G.WTS_state) G.WTS_state.testlog = null; }); });
    }
    // test hook
    G.WTS_testlog_page = { state: function () { return ST; }, paste: function (text, row, col) { return _pasteBlock(text, row == null ? ST.rows.length : row, col || 0); }, csv: function () { return _exportCsv(); }, imported: function (res) { var n = _addImported(res); _commit(true); return n; }, importText: function (text) { return _importText(text); }, cols: function () { return _cols(ST.setup || _setupDom()); } };
    if (Array.isArray(G.__V5_STUBS)) { var ix = G.__V5_STUBS.indexOf('testlog page'); if (ix !== -1) G.__V5_STUBS.splice(ix, 1); }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var e = G.WTS_calcRegistry && G.WTS_calcRegistry.testlog;
    var ok = !!e && e.key === 'testlog' && typeof e.render === 'function' && typeof G.calcTestLog === 'function';
    if (!ok && typeof console !== 'undefined') console.error('[testlog page self-test] registry entry or calcTestLog missing');
})();
