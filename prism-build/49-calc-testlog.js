// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 plug-in calculator — Test Data Sheet (route testlog, ids tl_*), release 5.0 lane L1
// (docs/V5-PLAN.md §3.1, §4.1; contract tests/_v5-l1-shapes.js). Engine: WTS_testlog (49-calc-testlog-engine.js).
//
//   Form of release 6.6 (docs/UI-PLAN.md 5.3): one tool row (Import ▾ Columns ▾ Send to ▾ More ▾ + Reading), the answers of one period, four tabs.
//   Set-up      how oil, gas and water are read, stability, clean-up criteria — id'd controls, autosaved to wts_page_testlog by the host.
//   Readings    the sheet: cells have NO ids but the one in use (they are not page scalars) and it is .rp-skip (kept out of reports); the rows are stored canonical (field
//     units) in wts_testlog_rows through WTS_lsSet (≤ 400 kB; a larger sheet is not saved and a line says so), with the choice of columns as `view`
//     when one was made. A cell converts from the display unit system only when it is edited (no round-trip drift), shows few decimals while nobody is
//     in it and takes another unit ("150 bar"). Entry by keys alone: see "typing in the sheet". On the phone one reading is a form.
//     Under it the flow periods. A row that holds only its time and choke is grey: not stored, not counted, not printed.
//   Checks      data checks, clean-up advisory, method. Programme & cost: the card of G.WTS_testlog_ext.
//   Import ▾    a file (WTS_import), a pasted table (headings with units, or the order of the sheet), historian tags (a press; WTS_historian.query 'twa'
//     buckets for pressures, temperatures and rates, raw samples for meters and the choke (6.1) — no polling). Undo for all of them.
//   Send to ▾   PRiSM (events with stable ids — a re-send updates them — and the rate history), Gas Deliverability, Nodal Analysis tests.
//
// Publishes window.calcTestLog, WTS_state.testlog = {ok, periods, findings, ts}, document event 'wts:testlog-changed'
// {wellId, periods: n, rows: n}, and WTS_testlog_store.load() → {rows, setup} (the engine's no-argument calls).
// No timers, polling or function wrapping.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var KEY = 'testlog', ROWS_KEY = 'wts_testlog_rows', PAGE_KEY = 'wts_page_testlog', CAP = 400000, VIEW = 400, MAXROWS = 5000;
    var ST = { rows: null, setup: null, page: 0, msg: '', last: null, view: null, seen: {}, fresh: [], typed: [], sc: 1e9 };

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
    // the choice of columns stands beside the rows; a sheet without one (all until 6.5) has the default
    function _viewLoad() {
        var ls = _ls(), o = null, a = function (x) { return Array.isArray(x) ? x.filter(function (k) { return typeof k === 'string'; }) : []; }; try { o = JSON.parse((ls && ls.getItem(ROWS_KEY)) || 'null'); } catch (e) { o = null; }
        o = o && o.view && typeof o.view === 'object' ? o.view : {}; var v = { set: SETS[o.set] ? o.set : 'sep', on: a(o.on), off: a(o.off) }; if (o.rep === false) v.rep = false; return v;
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
        var V = _mounted() ? _view() : _viewLoad(), o = { v: 1, rows: rows.map(_clean) }; if (V.set !== 'sep' || V.on.length || V.off.length || V.rep === false) o.view = { set: V.set, on: V.on, off: V.off }; if (V.rep === false) o.view.rep = false;
        var s = JSON.stringify(o);
        if (s.length > CAP) { ST.msg = 'The sheet is ' + Math.round(s.length / 1024) + ' kB: more than the ' + Math.round(CAP / 1000) + ' kB this device keeps for it — the last changes were NOT saved. Press Save to write the project to a file, or remove rows.'; _keep(ST.msg); return false; }
        var ok = false;
        try { ok = (typeof G.WTS_lsSet === 'function') ? G.WTS_lsSet(ROWS_KEY, s) !== false : (_ls() ? (_ls().setItem(ROWS_KEY, s), true) : false); } catch (e) { ok = false; }   /* ls-raw: no host (smoke stub) */
        if (!ok) ST.msg = 'The readings could not be saved on this device (storage full or unavailable).';
        _keep(ok ? null : ST.msg);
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
            if (_mounted()) return { rows: _real(), setup: ST.setup || _setupFrom(function (id) { return _savedScalars()[id]; }) };
            var f = _savedScalars();
            return { rows: _rowsLoad(), setup: _setupFrom(function (id) { return f[id]; }) };
        },
        save: function (rows) { var ok = _rowsSave(rows || []); if (_mounted()) { ST.rows = _rowsLoad(); _renderGrid(); } return ok; },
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
        c.push({ k: 'sand_pptb', l: 'Sand', cat: 'sandLiquid', u: 'lb/1000 bbl' }, { k: 'h2s_ppm', l: 'H2S', u: 'ppm' }, { k: 'co2_pct', l: 'CO2', u: '%' }, { k: 'cl_ppm', l: 'Cl', u: 'mg/l' },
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

    // ── which columns stand on the screen (6.6) ───────────────────────
    // Always: time, event, choke, wellhead and separator readings and what the set-up needs. The others stand there as soon as one row has a value in them, when a
    // set of columns asks for them (Columns ▾), or when they were ticked by hand. The choice belongs to the sheet: key `view` beside the rows, only when one was made.
    var BASE = /^(t|event\.type|choke_64|whp_psig|wht_F|sep_psig|sep_F|bsw_pct)$|^(oil|gas|water)\./;
    var SETS = { sep: ['Separator test', []], clean: ['Clean-up', ['sand_pptb', 'cl_ppm']], gas: ['Gas well', ['csg_psig', 'dsc_psig', 'h2s_ppm', 'co2_pct']] };
    // the full name of a column (tooltip, Columns ▾, messages)
    var NAME = { t: 'Time', clock: 'Clock', 'event.type': 'Event', period: 'Period name', choke_64: 'Choke', whp_psig: 'Wellhead pressure', whp2_psig: 'Second wellhead gauge', wht_F: 'Wellhead temperature', csg_psig: 'Casing pressure',
        dsc_psig: 'Pressure downstream of the choke', sep_psig: 'Separator pressure', sep_F: 'Separator temperature', 'oil.rate_stbd': 'Oil rate', 'oil.m1_bbl': 'Oil meter reading', bsw_pct: 'BS&W', 'gas.rate_mscfd': 'Gas rate',
        'gas.hw_inH2O': 'Gas differential, hw', 'gas.ps_psig': 'Gas static pressure', 'gas.tf_F': 'Gas temperature', 'water.m1_bbl': 'Water meter reading', 'water.rate_bwpd': 'Water rate', sand_pptb: 'Sand', h2s_ppm: 'H2S', co2_pct: 'CO2',
        cl_ppm: 'Chlorides', 'sample.id': 'Sample', 'sample.kind': 'Kind of sample', remark: 'Remark' };
    function _view() { return ST.view || (ST.view = { set: 'sep', on: [], off: [] }); }
    function _hasVal(k) { return (ST.rows || []).some(function (r) { var v = _get(r, k); return v !== undefined && v !== null && v !== ''; }); }
    function _isOn(c) {
        var V = _view(), k = c.k; if (k === 't' || V.on.indexOf(k) !== -1) return true; if (V.off.indexOf(k) !== -1) return false;
        if (BASE.test(k) || (SETS[V.set] || SETS.sep)[1].indexOf(k) !== -1) return true;
        if (_hasVal(k)) { ST.seen[k] = 1; return true; } return !!ST.seen[k];      // a column that had a value does not go away under the fingers
    }
    function _vis() { return _cols(ST.setup || _setupDom()).filter(_isOn); }
    function _measured(c) { return !c.type && c.k !== 't' && c.k !== 'choke_64'; }
    function _colOf(k) { return _cols(ST.setup).filter(function (c) { return c.k === k; })[0] || null; }

    // A row from "+ Reading" or "Insert" that holds nothing but the offered time and choke: grey, not stored, not counted, not printed. A time or a choke that somebody typed counts (6.6)
    function _draft(r) { return (ST.fresh || []).indexOf(r) !== -1 && (ST.typed || []).indexOf(r) === -1 && !Object.keys(_clean(r)).some(function (k) { return k !== 't' && k !== 'choke_64'; }); }
    function _real() { return (ST.rows || []).filter(function (r) { return !_draft(r); }); }
    function _numbers() { var n = 0; return (ST.rows || []).map(function (r) { return _draft(r) ? null : ++n; }); }      // the number of each row as the results count them

    // Decimals of a cell that nobody edits: [Field units, Metric]. What was typed with few decimals stays as typed; the exact value stands in the cell while it has the focus
    var DEC = { temperature: [1, 1], liquidRate: [1, 2], volumeReading: [1, 2], gasRateSmall: [1, 3], pressureSmall60: [2, 3] };
    function _cellShow(v, c) {
        var s = _cellText(v, c.cat), m = /[.,](\d+)$/.exec(s), i = _metric() && c.cat ? 1 : 0, d = (DEC[c.cat] || [1, 1])[i];
        if (!m || m[1].length <= (i ? Math.max(d, 2) : 3) || /e/i.test(s)) return s;
        s = String(Number(Number(_toDisp(v, c.cat)).toFixed(d))); return _dc() ? s.replace('.', ',') : s;
    }

    function _th(l, u, tip, cls) { return '<th' + (cls ? ' class="' + cls + '"' : '') + (tip ? ' title="' + _esc(tip) + '"' : '') + '>' + _esc(l) + (u ? '<br><span class="tl-u">' + _esc(u) + '</span>' : '') + '</th>'; }
    function _ctl(c, r, i) {
        var v = _get(r, c.k), a = ' data-r="' + i + '" data-k="' + c.k + '" aria-label="' + _esc((NAME[c.k] || c.l) + ' row ' + (i + 1)) + '"';
        if (c.type === 'sel') return '<select class="tl-cell"' + a + '>' + c.opts.map(function (o) { return '<option value="' + o + '"' + (String(v || '') === o ? ' selected' : '') + '>' + (o || '—') + '</option>'; }).join('') + '</select>';
        if (c.type === 'text') return '<input type="text" class="tl-cell" value="' + _esc(v == null ? '' : v) + '" autocomplete="off"' + (c.k === 'clock' ? ' placeholder="hh:mm"' : '') + a + '>';
        // the digit keys of a phone have no minus: a temperature gets the keys with all signs
        return '<input type="text" inputmode="' + (c.cat === 'temperature' ? 'text" autocapitalize="off" spellcheck="false' : 'decimal') + '" class="tl-cell"' + (c.cat ? ' data-cat="' + c.cat + '"' : '') + ' value="' + _esc(_cellShow(v, c)) + '" autocomplete="off"' + a + '>';
    }
    var COMP = [['oil', 'Oil', 'liquidRate', 'STB/d', 1], ['gas', 'Gas', 'gasRateSmall', 'Mscf/d', 1], ['water', 'Water', 'liquidRate', 'bbl/d', 1], ['gor', 'GOR', 'gor', 'scf/STB', 0]];
    function _comp(w, cr) { var x = COMP.filter(function (q) { return q[0] === w; })[0], v = !cr ? null : w === 'oil' ? cr.oil_stbd : w === 'gas' ? cr.gas_mscfd : w === 'water' ? cr.water_bwpd : cr.gor_scf_stb; return _cmp(v, x[2], x[4]); }
    function _form() { var d = _doc(), m = d && d.querySelector ? d.querySelector('.main') : null; return !!(m && m.getAttribute && m.getAttribute('data-w') === 's'); }      // the phone: one reading as a form

    function _emptyHtml() {
        var c = _clrGet().pop();
        return '<div class="tl-empty"><b>No readings yet</b><div>Type them hour by hour, or take over what is there already.</div><div class="tl-empty-b"><button type="button" class="wts-b" data-tl="add">+ Reading</button>' +
            '<button type="button" class="wts-b" data-tl="paste">Paste a table…</button><button type="button" class="wts-b" data-tl="file">From a file…</button><button type="button" class="wts-b" data-tl="hist">Historian tags…</button>' + (c ? '<button type="button" class="wts-b" data-tl="back">Bring back the cleared sheet (' + _many(c.rows.length) + ')</button>' : '') + '</div>' +
            '<div>Enter goes to the next reading of the same hour, Ctrl+Enter begins the next hour. A cell takes another unit too: “150 bar”.</div></div>';
    }
    function _gridHtml() {
        var cols = _vis(), rows = ST.rows, n = rows.length, pages = Math.max(1, Math.ceil(n / VIEW)), num = _numbers(), F = ST.form = _form();
        if (!n) return _emptyHtml();
        if (F) return _formHtml(cols, num);
        if (ST.page >= pages) ST.page = pages - 1;
        var a = ST.page * VIEW, b = Math.min(n, a + VIEW), comp = _compOf();
        var h = '<div class="tl-gridwrap" style="max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch"><table class="dtable tl-grid" id="tl_grid" aria-label="Readings" data-no-stack><colgroup><col>' + cols.map(function () { return '<col>'; }).join('') + '<col><col><col><col></colgroup><thead><tr>' + _th('#', '', 'Tick rows to delete them or to insert above them', 'tl-nr');
        cols.forEach(function (c) { h += _th(c.l, _colUnit(c), NAME[c.k], c.k === 't' ? 'tl-t' : ''); });
        COMP.forEach(function (x) { h += _th(x[1], _ulab(x[2], x[3]), x[1] + ', worked out from this row and the one before it', 'tl-cc'); });
        h += '</tr></thead><tbody>';
        for (var i = a; i < b; i++) {
            var r = rows[i] || {};
            h += '<tr data-r="' + i + '"' + (num[i] === null ? ' class="tl-draft"' : '') + '><td class="tl-nr"><label><input type="checkbox" class="tl-sel" data-r="' + i + '" aria-label="Select row ' + (i + 1) + '"><span class="tl-n">' + (num[i] === null ? 'new' : num[i]) + '</span></label></td>';
            cols.forEach(function (c) { h += '<td' + (c.k === 't' ? ' class="tl-t"' : '') + '>' + _ctl(c, r, i) + '</td>'; });
            COMP.forEach(function (x) { h += '<td class="tl-c" data-c="' + x[0] + '">' + _comp(x[0], comp[i]) + '</td>'; });
            h += '</tr>';
        }
        h += '</tbody></table></div>';
        if (pages > 1) h += '<div class="tl-pages"><button type="button" class="wts-b" id="tl_prev"' + (ST.page === 0 ? ' disabled' : '') + '>◀ Rows</button><span>Rows ' + (a + 1) + '–' + b + ' of ' + n +
            '</span><button type="button" class="wts-b" id="tl_next"' + (ST.page >= pages - 1 ? ' disabled' : '') + '>Rows ▶</button></div>';
        return h;
    }
    function _line(q, j, num) { var p = []; if (_fin(q.t)) p.push(_num(q.t) + ' h'); else if (q.clock) p.push(q.clock); if (_fin(q.choke_64)) p.push(_num(q.choke_64) + '/64'); if (_fin(q.whp_psig)) p.push(_cellShow(q.whp_psig, { cat: 'pressureG' }) + ' ' + _ulab('pressureG', 'psig')); return (num[j] === null ? 'New reading' : num[j] + ' of ' + num.filter(Boolean).length) + (p.length ? ': ' + p.join(' · ') : ''); }
    // one reading, its fields two abreast; ‹ › and the list between them go to the others
    function _formHtml(cols, num) {
        var rows = ST.rows, i = ST.cur = Math.max(0, Math.min(rows.length - 1, ST.cur == null ? rows.length - 1 : ST.cur)), r = rows[i], comp = _compOf();
        var h = '<div class="tl-fnav"><button type="button" class="wts-b wts-b--ic" data-tl="prev" aria-label="Reading before"' + (i === 0 ? ' disabled' : '') + '>‹</button><select data-tl-pick aria-label="Reading">' + rows.map(function (q, j) { return '<option value="' + j + '"' + (j === i ? ' selected' : '') + '>' + _esc(_line(q, j, num)) + '</option>'; }).join('') +
            '</select><button type="button" class="wts-b wts-b--ic" data-tl="next" aria-label="Next reading"' + (i === rows.length - 1 ? ' disabled' : '') + '>›</button></div><table id="tl_grid" class="tl-fm" aria-label="Reading ' + (i + 1) + '" data-no-stack><tbody>';
        cols.forEach(function (c) { var u = _colUnit(c); h += '<tr data-r="' + i + '"' + (c.k === 'remark' ? ' class="tl-w"' : '') + '><th scope="row">' + _esc(c.k === 'dsc_psig' ? 'Downstream choke' : (NAME[c.k] || c.l).replace('Wellhead pressure', 'WHP').replace('Wellhead temperature', 'WHT').replace('Separator', 'Sep.').replace(' reading', '').replace(', hw', '')) + (u ? ' <span class="tl-u">' + _esc(u) + '</span>' : '') + '</th><td>' + _ctl(c, r, i) + '</td></tr>'; });
        COMP.forEach(function (x) { h += '<tr data-r="' + i + '" class="tl-fc"><th scope="row">' + x[1] + ' <span class="tl-u">' + _esc(_ulab(x[2], x[3])) + '</span></th><td class="tl-c" data-c="' + x[0] + '">' + _comp(x[0], comp[i]) + '</td></tr>'; });
        return h + '</tbody></table>';
    }
    function _num(v) { var s = String(Number(Number(v).toPrecision(8))); return _dc() ? s.replace('.', ',') : s; }
    // the worked-out rows by the index of the row on the sheet (the engine never sees a grey row)
    function _compOf() { var out = [], c = ST.last ? ST.last.rows : [], k = 0; (ST.rows || []).forEach(function (r, i) { if (!_draft(r)) out[i] = c[k++]; }); return out; }
    function _cmp(v, cat, d) { if (!_fin(v)) return '—'; var x = _toDisp(v, cat); return _fmt(x, d); }
    function _renderGrid() {
        var g = $('tl_gridhost'); if (!g) return; var w = g.querySelector ? g.querySelector('.tl-gridwrap') : null, x = w ? w.scrollLeft : 0;
        ST.paint = !ST.edit; g.innerHTML = _gridHtml(); ST.paint = false; ST.colKey = _vis().map(function (c) { return c.k; }).join(); w = g.querySelector ? g.querySelector('.tl-gridwrap') : null; if (w && w.addEventListener) w.addEventListener('scroll', function () { if (w.offsetHeight && w.style.maxHeight && _open('readings')) ST.sc = w.scrollTop; });
        _count(); _widths(); if (w && x) w.scrollLeft = x; _answers(); _marks(); _fit();
    }
    function _count() {
        var c = $('tl_count'); if (!c) return; var n = _real().length, V = _view(), hid = _cols(ST.setup).filter(function (q) { return !_isOn(q) && _hasVal(q.k); }).length;
        var sb = $('tl_status'); if (sb) sb.hidden = !ST.rows.length;
        c.textContent = n + ' reading' + (n === 1 ? '' : 's') + (hid ? ' · ' + hid + ' column' + (hid === 1 ? '' : 's') + ' with values hidden (Columns)' : '');
    }
    // every column as wide as its longest text; what is left over is shared out
    function _widths() {
        var t = $('tl_grid'), cg = t && t.querySelector ? t.querySelectorAll('col') : []; if (!cg.length || !cg[0].style) return;
        var cols = _vis(), a = ST.page * VIEW, R = ST.rows.slice(a, a + VIEW), comp = _compOf().slice(a, a + VIEW), touch = !!(G.matchMedia && G.matchMedia('(pointer:coarse)').matches), px = touch ? 10.3 : 8.2, sum = touch ? 58 : 46;
        var head = function (l, u) { return String(l + ' ' + (u || '')).split(' ').reduce(function (m, q) { return Math.max(m, q.length); }, 0) * 6.5 + 10; }, W = [sum];
        cols.forEach(function (c) { var n = c.type === 'sel' ? 0 : R.reduce(function (m, r) { var v = _get(r, c.k); return Math.max(m, c.type ? String(v == null ? '' : v).length : _cellShow(v, c).length); }, 0); W.push(Math.round(Math.max(c.type === 'sel' ? (touch ? 96 : 76) : c.k === 'remark' ? 110 : 40, head(c.l, _colUnit(c)), Math.min(n, 26) * px + 14))); });
        COMP.forEach(function (x) { W.push(Math.round(Math.max(44, head(x[1], _ulab(x[2], x[3])), comp.reduce(function (m, r) { return Math.max(m, _comp(x[0], r).length); }, 0) * 7.2 + 12))); });
        W.forEach(function (w, i) { if (cg[i]) cg[i].style.width = w + 'px'; }); t.style.minWidth = W.reduce(function (m, w) { return m + w; }, 0) + 'px'; t.parentNode.style.setProperty('--tl-left', W[0] + 'px'); t.parentNode.style.setProperty('--tl-stick', (W[0] + W[1]) + 'px');
    }
    // the readings of the period that stands in the answers carry a mark at their number
    function _marks() {
        var d = _doc(), p = _period(), num = _numbers(), on = {}; if (!d) return; if (p) (p.rows || []).forEach(function (i) { on[i + 1] = 1; });
        Array.prototype.slice.call(d.querySelectorAll('#tl_grid tr[data-r]')).forEach(function (tr) {
            var i = +tr.getAttribute('data-r'), n = num[i], s = tr.querySelector('.tl-n'); if (!tr.classList) return; tr.classList.toggle('tl-draft', n === null); tr.classList.toggle('is-p', n !== null && !!on[n]); if (s) s.textContent = n === null ? 'new' : String(n);
        });
        var L = ST.form ? d.querySelector('#tl_gridhost [data-tl-pick]') : null; if (L) Array.prototype.slice.call(L.options || []).forEach(function (o, j) { var q = ST.rows[j], x = q ? _line(q, j, num) : ''; if (q && o.textContent !== x) o.textContent = x; });      // the phone: the list of the readings says what was just typed
        Array.prototype.slice.call(d.querySelectorAll('#tl_ptable tbody tr')).forEach(function (tr) { if (p && tr.getAttribute('data-p') === String(p.id)) tr.setAttribute('aria-current', 'true'); else tr.removeAttribute('aria-current'); });
    }
    function _open(id) { return !ST.panes || !ST.panes.id || ST.panes.id() === id; }
    // the sheet takes the height that is left over the periods and slides in its own box. ST.sc = where it stood: to measure, the box is opened, and that throws it back to reading 1
    function _fit() {
        var r = $('tl_root'), w = r && r.querySelector ? r.querySelector('.tl-gridwrap') : null, k = G.WTS_ui; if (!w || !k || !k.room || !w.offsetHeight) return;
        var res = $('tl_res'), b = res && res.querySelector('[data-wts-pane~="readings"]'), s = $('tl_status'), pg = r.querySelector('.tl-pages'), y = ST.sc; w.style.maxHeight = '';
        w.style.maxHeight = Math.max(150, k.room(w, { below: (b ? b.offsetHeight + 8 : 0) + (s ? s.offsetHeight + 6 : 0) + (pg ? pg.offsetHeight + 6 : 0) + 10 })) + 'px'; w.scrollTop = y;
    }

    // ── page (6.6): four tabs over one sheet (docs/UI-PLAN.md 5.3) ────
    var ID = 'tl_bar';
    var CSS = '.tl [hidden]{display:none}.tl #tl_c_sand+.wts-u{font-size:9.5px;letter-spacing:-.3px;padding-left:0;padding-right:0}.tl .card,.tl .rbox{margin:0 0 8px}.tl .rbox-title[data-short],.tl .wts-line>.fg-item>label[data-short]{font-size:0;line-height:0}.tl .rbox-title[data-short]::before{content:attr(data-short);font-size:12.5px;line-height:16px}.tl .wts-line>.fg-item>label[data-short]::before{content:attr(data-short) "\\00a0";font-size:12px;line-height:13px}' +
        // the sheet
        '.tl .tl-card{padding:0;overflow:hidden}.tl .tl-gridwrap{overflow:auto!important;scroll-padding:44px 8px 6px calc(var(--tl-stick,90px) + 6px)}.tl .tl-grid{table-layout:fixed;width:100%;border-collapse:separate;border-spacing:0;font-size:13px;white-space:nowrap}' +
        '.tl .tl-grid th{position:sticky;top:0;z-index:2;background:var(--bg3);padding:4px 5px;font-size:11px;line-height:14px;font-weight:600;text-transform:none;letter-spacing:0;vertical-align:bottom;text-align:left;white-space:normal;border-bottom:1px solid var(--border);color:var(--text)}.tl .tl-u{font-weight:400;color:var(--text2);font-size:11px}' +
        '.tl .tl-grid td{padding:0;height:26px;border-right:1px solid var(--border);border-bottom:1px solid var(--border);background:var(--bg2)}.tl .tl-grid :is(.tl-nr,.tl-t){position:sticky;left:0;z-index:1}.tl .tl-grid .tl-t{left:var(--tl-left,46px);border-right:2px solid var(--border-light)}.tl .tl-grid th:is(.tl-nr,.tl-t){z-index:3}' +
        '.tl .tl-cell{width:100%;height:26px;min-width:0;min-height:0;box-sizing:border-box;padding:0 5px;border:1px solid transparent;border-radius:0;background:transparent;color:var(--text);font:inherit;font-size:13px;font-variant-numeric:tabular-nums}.tl select.tl-cell{padding:0 0 0 2px;font-size:12px}.tl .tl-cell:focus{border-color:var(--accent);background:var(--bg0);outline:none;box-shadow:inset 0 0 0 1px var(--accent)}.tl .tl-cell::placeholder{color:var(--text3);font-size:11px}.tl .tl-cell.input-err{border-color:var(--red)}' +
        '.tl .tl-grid .tl-c{padding:0 6px;text-align:right;background:var(--bg3);font-variant-numeric:tabular-nums}.tl .tl-grid .tl-cc{text-align:right}.tl .tl-nr label{display:flex;align-items:center;gap:4px;height:25px;margin:0;padding:0 4px;font-size:11.5px;font-weight:400;color:var(--text2);cursor:pointer;text-transform:none;letter-spacing:0}.tl .tl-nr input{margin:0;width:13px;height:13px;flex:none}' +
        '.tl .tl-grid tr.is-p .tl-nr{box-shadow:inset 3px 0 0 var(--accent)}.tl .tl-draft :is(.tl-cell:not(:focus),.tl-c,.tl-n){color:var(--text2);font-style:italic}.tl .tl-grid tr:focus-within td{background:var(--bg3)}.tl .tl-grid tr:focus-within .tl-c{background:var(--bg4)}' +
        '.main:not([data-w=s]) .tl #tl_bar_col+.wts-p:not([hidden]){display:grid;grid-template-columns:1fr 1fr;width:520px;max-width:min(520px,calc(100vw - 32px));column-gap:4px}.tl #tl_bar_col+.wts-p>:is(.wts-h,.wts-sep){grid-column:1/-1;width:100%}.tl #tl_bar_col+.wts-p .wts-row{min-height:30px;gap:8px}.tl #tl_bar_col+.wts-p .wts-row>span{flex:none}' +
        '.main[data-w=m] .tl .wts-ans{grid-template-columns:repeat(4,minmax(0,1fr))}.main[data-w=s] .tl #tl_ftable :is(tbody,tr,td){display:block;width:auto!important}.main[data-w=s] .tl #tl_ftable thead{display:none}.main[data-w=s] .tl #tl_ftable tr{padding:6px 0;border-bottom:1px solid var(--border)}.main[data-w=s] .tl #tl_ftable td{padding:0;border:0}' +
        '.tl .tl-pages{display:flex;align-items:center;gap:8px;padding:6px 8px 0;font-size:12px;height:32px}.tl .tl-empty{padding:26px 20px;text-align:center;font-size:13px;line-height:1.6;color:var(--text2)}.tl .tl-empty>b{font-size:15px;color:var(--text)}.tl .tl-empty-b{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:14px 0}' +
        // the periods under it
        '.tl .tl-per{padding:7px 12px 6px}.tl .tl-per .rbox-title{margin:0 0 3px}.tl .tl-pwrap{max-height:136px;overflow-y:auto}.tl #tl_ptable{white-space:nowrap}.tl #tl_ptable :is(th,td){padding:0 8px;height:22px;font-size:12px;line-height:15px;text-transform:none}.tl #tl_ptable th{position:sticky;top:0;background:var(--bg2);font-size:11px;z-index:1}.tl #tl_ptable tbody tr{cursor:pointer}.tl #tl_ptable .tl-all>td{position:sticky;bottom:0;background:var(--bg3);border-top:1px solid var(--border-light);cursor:default}.tl .tl-per>.tl-lost{padding:3px 8px;font-size:12.5px}.tl .tl-per>.tl-lost .rv{font-family:inherit;font-size:12.5px}.tl #tl_ptable tr[aria-current]{background:var(--bg4);box-shadow:inset 3px 0 0 var(--accent)}.tl #tl_ptable tr:focus-visible{outline:2px solid var(--focus);outline-offset:-2px}' +
        '.tl :is(.verdict-ok,.verdict-warn,.tl-l){font-size:12.5px;line-height:1.4;margin:4px 0 0}.tl .tl-per .btn-row{margin:4px 0 0}.tl .tl-per .btn-row .btn{height:26px;min-height:0;padding:0 10px;font-size:12px}.tl .tl-per .wts-fold{margin:3px -12px 0;border-width:1px 0 0;border-radius:0;background:none}.tl .tl-per .wts-fold-b{min-height:25px}.tl .tl-per .wts-fold-p>.tl-rows{columns:3 260px;column-gap:24px}.tl .tl-rows .rrow{break-inside:avoid;padding:1.5px 0}.tl .tl-rows .rrow .rv{font-size:12.5px;font-family:inherit}' +
        '.tl .wts-status{margin:0}.tl #tl_count{flex:none}.tl .tl-tip{color:var(--text2);overflow:hidden;text-overflow:ellipsis;min-width:0}.main:is([data-w=m],[data-w=s]) .tl .tl-tip{display:none}' +
        // checks and set-up
        '.tl .tl-two{display:flex;flex-wrap:wrap;gap:0 10px;align-items:flex-start}.tl .tl-two>.rbox{flex:999 1 520px;min-width:0;box-sizing:border-box}.tl .tl-two>.tl-cu{flex:1 1 340px;order:1}.tl .tl-two .rrow{max-width:none}.main:not([data-w=s]) .tl .tl-fwrap{max-height:max(180px,calc(var(--wts-room,600px) - 92px));overflow-y:auto}.tl #tl_ftable th{position:sticky;top:0;z-index:1;background:var(--bg2);text-transform:none;font-size:11px}.tl #tl_ftable td{font-size:12.5px;line-height:1.4;vertical-align:top}.tl #tl_ftable td:first-child{white-space:nowrap}.tl [data-word]{font-size:0}.tl [data-word]::before{content:attr(data-word);font-size:12.5px}' +
        '.tl .tl-go{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;color:var(--blue);cursor:pointer;border-radius:4px}.tl #tl_ftable .tl-rowsof{font-size:0;width:170px;min-width:120px;padding-top:4px}.tl .tl-rowsof>span{font-size:12.5px}.tl .tl-go:hover{background:var(--bg4)}.tl .tl-go:focus-visible{outline:2px solid var(--focus)}' +
        '.tl .tl-set{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 10px;align-items:start}.main[data-w=m] .tl .tl-set{grid-template-columns:repeat(2,minmax(0,1fr))}.main[data-w=s] .tl .tl-set{grid-template-columns:minmax(0,1fr)}.tl .tl-set .card{padding:8px 12px 10px}.tl .tl-h{font-size:12.5px;line-height:16px;font-weight:700;color:var(--accent);margin:0 0 6px}.tl .fg+.tl-h{margin-top:12px}.tl .tl-set .wts-fold{margin:8px -12px -10px;border-width:1px 0 0;border-radius:0;background:none}' +
        '.tl .wts-line>.fg-item.tl-long{grid-template-columns:max-content minmax(0,1fr);column-gap:10px}.tl .wts-line>.tl-long>select{grid-column:2;font-size:12px;padding:2px 0 2px 5px}.tl .wts-line>.tl-tick{display:block}.tl .wts-line>.tl-tick>label{display:flex;align-items:flex-start;gap:7px;min-height:24px;padding-top:5px;overflow:visible}.tl .wts-line>.tl-tick input{margin:0;flex:none}.tl .tl-dim :is(input,select){opacity:.6}.tl .tl-dim>label{font-style:italic}.tl .tl-why{font-size:12px;line-height:1.35;color:var(--text2);margin:0 0 5px}.tl .tl-why:empty{display:none}.tl .tl-set input[type=text]{height:26px;padding:2px 7px;font-size:13px;grid-column:2/-1;width:100%;min-width:0;box-sizing:border-box}' +
        // the programme and its cost
        '.tl #tc_root{padding:8px 12px}.tl .tc-bar{margin:0 0 8px}.tl .tc-bar>.wts-tabs--sub{flex:0 1 auto;margin-right:8px}.tl .tc-bar>.wts-b{height:28px}.tl #tc_root .fg.wts-line{--wts-n:3;--wts-uw:0px;--wts-fw:150px}.tl #tc_root .wts-line>.fg-item{grid-template-columns:minmax(0,1fr) 150px}.tl #tc_root .wts-line>.fg-item.tl-long{grid-template-columns:max-content minmax(0,1fr);column-gap:10px}.main[data-w=m] .tl #tc_root .fg.wts-line{--wts-n:2}.tl #tc_root .wts-line :is(input,select){height:26px;padding:2px 7px;font-size:13px;grid-column:2;width:100%;min-width:0;box-sizing:border-box}.tl #tc_root .btn-row{margin:8px 0;flex-direction:row;flex-wrap:wrap;gap:6px}.tl #tc_root .btn-row>.wts-b{width:auto;flex:none}' +
        '.tl .tc-h{font-size:12.5px;color:var(--text2);margin:8px 0 2px}.tl .tc-h b{color:var(--accent)}.main:not([data-w=s]) .tl .tc-slide{max-height:max(200px,calc(var(--wts-room,600px) - 170px));overflow:auto}.tl :is(#tc_steps,#tc_rtab){width:auto}.tl :is(#tc_steps,#tc_rtab) :is(th,td){padding:0 6px 0 0;height:28px;text-transform:none;border:0}.tl :is(#tc_steps,#tc_rtab) :is(input,select){height:26px;padding:2px 6px;font-size:13px;box-sizing:border-box}.tl :is(#tc_steps,#tc_rtab) .btn{height:26px;min-height:0;min-width:26px;padding:0 6px}' +
        '.tl #tc_res{display:flex;flex-wrap:wrap;gap:0 10px;align-items:flex-start}.main:not([data-w=s]) .tl #tc_res:not(.wts-pane-off){max-height:max(240px,calc(var(--wts-room,600px) - 84px));overflow:auto}.tl #tc_res>.rbox{flex:1 1 430px;min-width:0;box-sizing:border-box;padding:8px 12px}.tl #tc_res>.info-bar{flex:1 1 100%;font-size:12px;line-height:1.4;margin:0!important}.tl #tc_res .rrow{max-width:none;padding:2.5px 0}.tl #tc_res .rrow .rv{font-family:inherit;font-size:12.5px;font-variant-numeric:tabular-nums}.tl #tc_res .chart-wrap{height:auto!important;margin:8px 0 0;padding:6px}.tl #tc_res .chart-wrap>canvas[style]{max-width:none}.tl #tc_res .dtable :is(th,td){text-transform:none;padding:2px 8px 2px 0}' +
        // boxes over the page
        // the help panel lies at the right of a dialog, on a narrow screen under it: the dialog makes room, so its buttons can be pressed
        'body:has(#help_dock.is-over:not(.is-sheet)) .tl .tl-dlg{padding-right:calc(clamp(320px,100vw - 480px,400px) + 16px)}body:has(#help_dock.is-over.is-sheet) .tl .tl-dlg{padding-bottom:64vh}' +
        '.tl .tl-dlg.is-file :is(.tl-p,textarea,.btn-row:has(#tl_paste_go)),.tl .tl-dlg.is-rest .tl-p{display:none}.tl .tl-dlg .wts-take{width:760px}.tl .tl-dlg textarea{display:block;width:100%;height:120px;box-sizing:border-box;padding:8px;border:1px solid var(--border);border-radius:6px;background:var(--bg0);color:var(--text);font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;resize:vertical}.tl .tl-p{font-size:12.5px;line-height:1.45;color:var(--text2);margin:0 0 8px}.tl .tl-order{display:block;font-size:12px;color:var(--text)}.tl .tl-dsay{font-size:12.5px;line-height:1.45;margin:8px 0 0}.tl .tl-dsay:empty{display:none}.tl .tl-dlg .btn-row{margin:8px 0 0}.tl #tl_hist{--wts-fw:150px;--wts-uw:0px}.tl #tl_hist .fg-item{grid-template-columns:minmax(0,1fr) minmax(0,190px)}.tl #tl_hist .fg-item>input{grid-column:2;height:28px;box-sizing:border-box;padding:2px 7px;width:100%;min-width:0;font-size:13px}.main:not([data-w=s]) .tl #tl_hist{grid-template-columns:1fr 1fr}' +
        // the phone: one reading as a form; the answers stand in one line over it, which slides, so the form keeps its place while one types
        '.main:is([data-w=s],[data-h=min]) .tl #tl_ans.is-line{display:flex;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none}.main:is([data-w=s],[data-h=min]) .tl #tl_ans.is-line>.wts-a{flex:none}' +
        '.tl .tl-fnav{display:flex;gap:6px;padding:8px}.tl .tl-fnav select{flex:1 1 0;min-width:0;height:36px;padding:0 8px;border:1px solid var(--border);border-radius:6px;background:var(--bg3);color:var(--text);font:inherit;font-size:16px;text-overflow:ellipsis}.tl .tl-fm,.tl .tl-fm tbody{display:block;width:100%}.tl .tl-fm tbody{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px;padding:0 8px 10px;box-sizing:border-box}.tl .tl-fm tr{display:block;min-width:0}.tl .tl-fm tr.tl-w{grid-column:1/-1}.tl .tl-fm :is(th,td){display:block;padding:0;border:0;background:none;text-align:left}.tl .tl-fm th{font-size:12px;line-height:16px;font-weight:500;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        '.tl .tl-fm .tl-cell{height:36px;padding:0 9px;border:1px solid var(--border);border-radius:6px;background:var(--bg3);font-size:16px}.tl .tl-fm .tl-c{height:24px;font-size:15px;font-weight:600;line-height:24px}.tl .tl-fm .tl-fc{border-top:1px solid var(--border);padding-top:4px}' +
        '@media (pointer:coarse){.tl .wts-fold-v{white-space:normal;line-height:1.3;font-size:12px}.tl .wts-fold-b,.tl .tl-per .wts-fold-b{height:auto;min-height:36px}.tl .tc-bar>.wts-b,.tl :is(#tc_steps,#tc_rtab) :is(input,select,.btn),.tl #tc_root .wts-line :is(input,select){height:36px}.tl #tc_root :is(input,select){font-size:16px}.tl :is(#tc_steps,#tc_rtab) .btn{min-width:36px}.tl :is(#tc_steps,#tc_rtab) :is(th,td){height:40px}.tl .tl-cell,.tl .tl-grid td{height:36px}.tl .tl-cell,.tl select.tl-cell{font-size:16px;padding:0 3px}.tl .tl-nr label{height:36px;gap:6px}.tl .tl-nr input{width:18px;height:18px}.tl #tl_ptable td{height:36px}.tl .tl-pwrap{max-height:212px}.tl .tl-go{min-width:36px;height:36px}.tl .tl-pages{height:40px}.tl .tl-per .btn-row .btn{height:36px}.tl .tl-set input[type=text],.tl #tl_hist .fg-item>input{height:36px;font-size:16px}.tl .tl-dlg textarea{font-size:16px}.tl .wts-line>.tl-tick>label{min-height:36px;align-items:center;padding:0}.tl .wts-line>.tl-tick input{width:18px;height:18px}}';
    function _css() { var d = _doc(); if (!d || !d.head || !d.createElement || $('wts_testlog_css')) return; var s = d.createElement('style'); s.id = 'wts_testlog_css'; s.textContent = CSS; d.head.appendChild(s); }

    function _fg(id, label, val, extra, short) { return '<div class="fg-item"><label for="' + id + '"' + (short ? ' data-short="' + short + '"' : '') + '>' + label + '</label><input type="number" step="any" id="' + id + '" value="' + (val == null ? '' : val) + '"' + (extra || '') + '></div>'; }
    function _sel(id, label, opts, val, long) {
        return '<div class="fg-item' + (long === false ? '' : ' tl-long') + '"><label for="' + id + '">' + label + '</label><select id="' + id + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>';
    }
    function _foldHtml(title, html) { return '<section class="wts-fold"><button type="button" class="wts-fold-b"><span class="wts-fold-t">' + title + '</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' + html + '</div></section>'; }
    // the report goes on printing the fields under their two headings, in the order they had until 6.5 (docs/UI-PLAN.md 3.15)
    var OILS = ['tl_mf', 'tl_shrink', 'tl_api', 'tl_thyd', 'tl_tline', 'tl_gross'], ORIF = ['tl_D', 'tl_d', 'tl_mu', 'tl_k', 'tl_pc'], T1 = '① Set-up', T2 = 'Tolerances and clean-up criteria (your criteria — not a standard)';
    (G.WTS_rpOrder = G.WTS_rpOrder || {}).testlog = [
        { title: T1, ids: ['tl_oilmode'].concat(OILS, ['tl_gasmode', 'tl_D', 'tl_d', 'tl_sg', 'tl_co2', 'tl_h2s', 'tl_n2', 'tl_patm', 'tl_mu', 'tl_k', 'tl_pc', 'tl_sand_id', 'tl_watmode']) },
        { title: T2, ids: ['tl_win', 'tl_tol', 'tl_gap', 'tl_frozen', 'tl_dual', 'tl_clockmin', 'tl_mass', 'tl_cleanup', 'tl_c_rows', 'tl_c_bsw', 'tl_c_sand', 'tl_c_cl', 'tl_c_load', 'tl_c_loadbbl', 'tl_c_whp'] }];
    // [name, lowest, highest, unit word, { above, blank }]: the limits of the engines behind the sheet (orifice, meter, checks)
    var P = Infinity, RULES = { tl_mf: ['Meter factor', 0.5, 1.5, '', {}], get tl_shrink() { return ['Shrinkage factor (15 % shrinkage is ' + _fmt(0.85, 2) + ')', 0.3, 1, '', { above: true }]; }, tl_api: ['Oil gravity', 0, 100, '°API', { above: true, blank: true }], tl_thyd: ['Hydrometer temperature', -60, 500, '', {}], tl_tline: ['Oil line temperature', -60, 500, '', {}],
        tl_D: ['Meter run ID', 0, P, '', { above: true }], tl_d: ['Orifice bore', 0, P, '', { above: true }], tl_sg: ['Gas gravity', 0.5, 1.8, '', {}], tl_co2: ['CO2', 0, 100, 'mol %', {}], tl_h2s: ['H2S', 0, 100, 'mol %', {}], tl_n2: ['N2', 0, 100, 'mol %', {}],
        tl_patm: ['Local atmospheric pressure', 4, 16, '', { blank: true }], tl_mu: ['Gas viscosity', 0, 1, 'cP', { above: true, blank: true }], tl_k: ['Isentropic exponent k', 1, 2, '', { above: true, blank: true }], tl_sand_id: ['Flowline ID', 0, P, '', { above: true, blank: true }],
        tl_win: ['Stability window', 2, P, 'rows', {}], tl_tol: ['Stability tolerance', 0, P, '%', { above: true }], tl_gap: ['Largest time gap', 0, P, 'h', { above: true }], tl_frozen: ['Frozen value', 3, P, 'rows', {}], tl_dual: ['Largest difference of the two gauges', 0, P, '', {}], tl_clockmin: ['Clock against elapsed time', 0, P, 'min', {}],
        tl_mass: ['Water balance tolerance', 0, P, '%', {}], tl_c_rows: ['Rows of the criteria', 1, P, 'rows', {}], tl_c_bsw: ['BS&W', 0, 100, '%', { blank: true }], tl_c_sand: ['Sand', 0, P, 'lb/1000 bbl', { blank: true }], tl_c_load: ['Load fluid recovered', 0, P, '%', { blank: true }], tl_c_loadbbl: ['Load fluid pumped', 0, P, '', { blank: true }], tl_c_whp: ['WHP steady within', 0, P, '%', { blank: true }] };

    function _setHtml() {
        var pane = ' data-wts-pane="setup"';
        return '<div class="tl-set"' + pane + '>' +
            '<div class="card" data-help="setup"><div class="card-title wts-vh">' + T1 + '</div><div class="tl-h">Oil and water</div><div class="fg wts-line">' +
            _sel('tl_oilmode', 'Oil reading', [['meter', 'Meter readings (cumulative, ' + _ulab('volumeReading', 'bbl') + ')'], ['rate', 'Rate (' + _ulab('liquidRate', 'STB/d') + ')']], 'meter') + '</div><div class="tl-why" id="tl_why_oil"></div><div class="fg wts-line">' +
            _fg('tl_mf', 'Meter factor', 1, ' min="0.5" max="1.5"') + _fg('tl_shrink', 'Shrinkage factor', 1) + _fg('tl_api', 'Oil gravity (observed, °API)', '', ' placeholder="no CTL" title="Empty: no temperature correction of the oil volume"') +
            _fg('tl_thyd', 'Hydrometer temperature (°F)', 60) + _fg('tl_tline', 'Oil line / meter temperature (°F)', 60) +
            '<div class="fg-item tl-tick"><label for="tl_gross"><input type="checkbox" id="tl_gross"> Oil meter reads gross liquid (two-phase separator: BS&amp;W gives the water)</label></div>' +
            _sel('tl_watmode', 'Water reading', [['bsw', 'From the BS&W of a liquid meter'], ['meter', 'Water meter readings (' + _ulab('volumeReading', 'bbl') + ')'], ['rate', 'Water rate (' + _ulab('liquidRate', 'bbl/d') + ')']], 'bsw') + '</div></div>' +
            '<div class="card" data-help="setup"><div class="card-title wts-vh">' + T1 + '</div><div class="tl-h">Gas</div><div class="fg wts-line">' +
            _sel('tl_gasmode', 'Gas reading', [['orifice', 'Orifice (hw, static, T)'], ['rate', 'Rate (' + _ulab('gasRateSmall', 'Mscf/d') + ')']], 'orifice') + '</div><div class="tl-why" id="tl_why_gas"></div><div class="fg wts-line">' +
            _fg('tl_D', 'Meter run ID (in)', 4.026) + _fg('tl_d', 'Orifice bore (in)', 2) + _fg('tl_sg', 'Gas gravity (air = 1, real)', 0.65) +
            _fg('tl_co2', 'CO2 (mol %)', 0) + _fg('tl_h2s', 'H2S (mol %)', 0) + _fg('tl_n2', 'N2 (mol %)', 0) +
            _fg('tl_patm', 'Local atmospheric pressure (psia; blank = site setting, else 14.696)', '', ' placeholder="site" title="Empty: the site setting of the Units menu, else 14.696 psia"', 'Local atmospheric pressure') +
            _fg('tl_sand_id', 'Flowline ID for the sand erosion check (in; blank = no check)', '', ' placeholder="no check"', 'Flowline ID, sand erosion check') + '</div>' +
            _foldHtml('Viscosity, k, pseudo-criticals', '<div class="fg wts-line">' + _fg('tl_mu', 'Gas viscosity (cP; blank = 0.012)', '', ' placeholder="0.012"', 'Gas viscosity (cP)') + _fg('tl_k', 'Isentropic exponent k (blank = 1.3)', '', ' placeholder="1.3"', 'Isentropic exponent k') +
                _sel('tl_pc', 'Pseudo-criticals', [['standing', 'Standing (AGA-3 page default)'], ['sutton', 'Sutton']], 'standing') + '</div>') + '</div>' +
            '<div class="card" data-help="setup"><div class="card-title wts-vh">' + T2 + '</div><div class="tl-h">When is a period stable</div><div class="fg wts-line">' +
            _fg('tl_win', 'Stability window (rated rows)', 3, ' min="2"') + _fg('tl_tol', 'Stability tolerance (± %)', 5) + '</div>' +
            '<div class="tl-h">Clean-up criteria (yours, not a standard)</div><div class="fg wts-line"><div class="fg-item"><label for="tl_cleanup">Clean-up periods (ids, e.g. P1)</label><input type="text" id="tl_cleanup" value=""></div>' +
            _fg('tl_c_rows', 'Criteria hold on the last n rows', 3) + _fg('tl_c_bsw', 'BS&amp;W at most (%)', '') + _fg('tl_c_sand', 'Sand at most (lb/1000 bbl)', '') +
            _sel('tl_c_cl', 'Chlorides', [['', '—'], ['falling', 'Falling'], ['flat', 'Flat (within 5 %)']], '') +
            _fg('tl_c_load', 'Load fluid recovered at least (%)', '') + _fg('tl_c_loadbbl', 'Load fluid pumped (bbl)', '') + _fg('tl_c_whp', 'WHP steady within (± %)', '') + '</div>' +
            _foldHtml('Limits of the data checks', '<div class="fg wts-line">' + _fg('tl_gap', 'Largest time gap (h)', 2) + _fg('tl_frozen', 'Frozen value: identical rows', 4, ' min="3"') + _fg('tl_dual', 'Dual WHP gauges: largest difference (psi)', 5) + _fg('tl_clockmin', 'Clock vs elapsed time (min)', 10) +
                _fg('tl_mass', 'Water balance tolerance (%)', 5) + '</div>') + '</div></div>';
    }
    function _box(id, label, l, more, help) { return '<span class="wts-m"' + (more || '') + '><button type="button" class="wts-b' + (/_more$/.test(id) ? ' wts-more' : '') + '" id="' + id + '">' + label + ' ▾</button><div class="wts-p' + (l ? ' wts-p--l' : '') + '"' + (help ? ' data-help="' + help + '"' : '') + '></div></span>'; }
    function render(body) {
        if (!body) return; _css();
        var h = '<div id="tl_root" class="tl" data-help="setup"><div class="wts-top"><div class="wts-bar">' + _box(ID + '_imp', 'Import', true, '', 'import') + _box(ID + '_col', 'Columns', true, ' data-more', 'readings') + '<span class="wts-sp"></span>' + _box(ID + '_send', 'Send to', false, ' data-more="rare"', 'handoff') + _box(ID + '_more', 'More', false, ' data-end', 'readings') +
            '<button type="button" class="wts-b wts-b--main" id="tl_add" title="A new row: the time goes on by the last step, the choke stays (Ctrl+Enter)">+ Reading</button></div><div class="wts-ans rp-skip" id="tl_ans" data-help="readings"></div></div><div class="wts-body">' + _setHtml() +
            '<div class="card tl-card" data-wts-pane="readings" data-help="readings"><div class="card-title wts-vh">② Readings</div><div class="rp-skip" data-rp-nosnap data-no-persist data-entry><div id="tl_gridhost"></div></div></div>' +
            '<div id="tl_res" aria-live="off"></div><div class="wts-status rp-skip" id="tl_status" data-wts-pane="readings"><span id="tl_count"></span><span class="tl-tip">Enter: next reading of the row · Ctrl+Enter: new row · ↑ ↓: same column · another unit can be typed</span></div></div>';
        h += _dlgHtml('paste', 'Paste a table', '<p class="tl-p">Copy the rows in the spreadsheet and paste them here. With a line of headings and their units, such as Time (h) and WHP (barg), the columns may stand in any order. Rows without headings are read in the order of the columns you see: <b class="tl-order" id="tl_order"></b></p>' +
            '<textarea id="tl_paste" rows="4" spellcheck="false" aria-label="Rows to paste (columns in the grid order, or with headings and units; tab / semicolon / comma separated)"></textarea>' +
            '<div class="btn-row"><button type="button" class="wts-b wts-b--main" id="tl_paste_go">Read the table</button></div><div id="tl_pv"></div>');
        h += _dlgHtml('hist', 'Rows from the historian', '<p class="tl-p">One row per step from the tags the historian has recorded. Pressures, temperatures and rates are means over the step, meters and the choke the last reading at the row time.</p><div class="fg wts-line" id="tl_hist">' +
            '<div class="fg-item"><label for="tl_h_from">From</label><input type="datetime-local" id="tl_h_from"></div><div class="fg-item"><label for="tl_h_to">To</label><input type="datetime-local" id="tl_h_to"></div>' +
            '<div class="fg-item"><label for="tl_h_step">Row every (min)</label><input type="text" inputmode="decimal" id="tl_h_step" value="60"></div>' +
            HCH.map(function (c) { return '<div class="fg-item" data-hist="' + c.k + '"><label for="' + c.id + '">' + c.l + ' tag</label><input type="text" id="' + c.id + '" autocomplete="off"></div>'; }).join('') +
            '</div><div class="btn-row"><button type="button" class="wts-b wts-b--main" id="tl_h_go">Fill rows</button></div>');
        // the buttons of the page until 6.5: out of sight, a script or a recipe can still press them; the last message and the last hand-over as text
        h += '<div class="rp-skip wts-pane-off" data-rp-nosnap data-no-persist inert aria-hidden="true">' + [['tl_ins', 'Insert above selected'], ['tl_del', 'Delete selected'], ['tl_import', 'Import…'], ['tl_csv', 'Export CSV'], ['tl_clear', 'Clear sheet'], ['tl_toprism', 'Send periods to PRiSM'], ['tl_togd', 'Copy to Gas Deliverability'], ['tl_towp', 'Copy to Well Performance tests']].map(function (b) { return '<button type="button" id="' + b[0] + '">' + b[1] + '</button>'; }).join('') +
            '<div id="tl_msg"></div><div id="tl_hand"></div></div></div>';
        body.innerHTML = h;
        var U = _U();
        if (U && typeof U.tagInput === 'function') {
            [['tl_thyd', 'temperature'], ['tl_tline', 'temperature'], ['tl_D', 'lengthSmall'], ['tl_d', 'lengthSmall'], ['tl_patm', 'pressureA'], ['tl_sand_id', 'lengthSmall'], ['tl_dual', 'pressure'], ['tl_c_loadbbl', 'volume'], ['tl_c_sand', 'sandLiquid']].forEach(function (x) { try { if (x[0] === 'tl_dual') $(x[0]).setAttribute('data-wts-dp', '1'); U.tagInput(x[0], x[1]); } catch (e) { /* ignore */ } });
        }
        ST.rows = _rowsLoad(); ST.view = _viewLoad(); ST.seen = {}; ST.page = Math.max(0, Math.ceil(ST.rows.length / VIEW) - 1); ST.msg = ''; ST.pv = null; ST.histAsk = null; ST.ckUndo = null; ST.fresh = []; ST.typed = []; ST.edit = null; ST.at = null; ST.cur = null; ST.pick = null; ST.seenP = null; ST.dlg = null; ST.panes = null; ST.full = false; ST.sc = 1e9;
        var root = $('tl_root');
        if (root && typeof root.addEventListener === 'function') {
            root.addEventListener('change', _onEmpty, true);
            root.addEventListener('change', _onRule);
            if (G.WTS_perfkit && G.WTS_perfkit.entry) G.WTS_perfkit.entry(root, {}, function () {});
            root.addEventListener('change', _onChange);
            root.addEventListener('pointerdown', _onDown);
            root.addEventListener('click', _onClick);
            root.addEventListener('paste', _onPaste);
            root.addEventListener('focusin', _onFocus);
            root.addEventListener('focusout', _onBlur);
            root.addEventListener('keydown', _onKey);
        }
        _dlgWire($('tl_dlg_paste')); _dlgWire($('tl_dlg_hist'));
        G.calcTestLog();
        _histBoxes(); _gates();
        _mountExt(root);
        _frame(root);
    }
    // a value of the set-up that cannot be: the one before comes back and the reason stands at the field (the limits stand in the stored unit)
    function _onRule(ev) {
        var t = ev.target, r = t && RULES[t.id], K = G.WTS_pageKit, w; if (!r || t.type !== 'number' || !K || !G.WTS_ui || !(ev.isTrusted || (ev.detail && ev.detail.user))) return;
        w = K._why(t, r); if (w) { ev.stopImmediatePropagation(); G.WTS_ui.refuse(t, w); }
    }
    function _frame(root) {
        var k = G.WTS_ui; if (!root || !k || typeof G.WTS_panes !== 'function' || !root.querySelector || !root.querySelector('.wts-bar')) return;
        ST.panes = G.WTS_panes(root, { key: 'testlog', host: root.querySelector('.wts-bar'), label: 'Test Data Sheet views', first: ST.rows.length ? 'readings' : 'setup', remember: false, tabs: [
            { id: 'setup', label: 'Set-up', title: 'How oil, gas and water are read, when a period is stable, clean-up criteria', help: 'setup' }, { id: 'readings', label: 'Readings', title: 'The sheet and the flow periods', help: 'readings' },
            { id: 'checks', label: 'Checks', title: 'What the data checks and the clean-up criteria say', help: 'checks' }, { id: 'cost', label: 'Programme & cost', title: 'Time and cost of the test programme', help: 'cost' }],
            onOpen: function (id) { _answers(); if (id === 'readings') { if (!!ST.form !== _form()) _renderGrid(); else _fit(); if (!ST.shown) { ST.shown = true; _toEnd(); } _seeP(true); } } });
        ST.shown = false; var c = G.WTS_state && G.WTS_state.testlog; if (c) _marksOf(c);
        Array.prototype.slice.call(root.querySelectorAll('.tl-set .wts-fold')).forEach(function (s, i) { var ids = Array.prototype.slice.call(s.querySelectorAll('input,select')).map(function (e) { return e.id; }); k.fold(s, { key: 'testlog_' + (i ? 'checks' : 'gas'), ids: ids }); });
        var M = function (id, rows) { var b = $(ID + '_' + id); if (b && k.menu) k.menu(b, b.nextElementSibling, { rows: rows }); };
        M('imp', _importRows); M('col', _columnRows); M('send', _sendRows); M('more', _moreRows);
        if (G.WTS_perfkit && G.WTS_perfkit.live) G.WTS_perfkit.live(root, function () { if (!!ST.form !== _form()) _renderGrid(); else _fit(); });
        k.layout(); _fit(); if (ST.panes.id() === 'readings') { ST.shown = true; _toEnd(); _seeP(true); }
    }
    // the closed lines of the set-up say what stands in their fields: once more when the stored values are back
    function _folds() { var r = $('tl_root'); if (r && r.querySelectorAll) Array.prototype.slice.call(r.querySelectorAll('.tl-set .wts-fold-p')).forEach(function (p) { if (p.__fold) p.__fold.sum(); }); }
    function _importRows() {
        return [{ label: 'From a file…', hint: '.csv, .txt', run: _import }, { label: 'Paste a table…', hint: 'from a spreadsheet', run: function () { _dlgOpen('paste'); } }, { label: 'Historian tags…', hint: 'Live Data', why: G.WTS_historian && typeof G.WTS_historian.query === 'function' ? null : 'The historian is not available', run: function () { _dlgOpen('hist'); } }];
    }
    function _columnRows() {
        var V = _view(), cust = V.on.length || V.off.length, done = function () { ST.seen = {}; _rowsSave(_real()); _renderGrid(); };
        return [{ head: 'Sets' }].concat(Object.keys(SETS).map(function (s) { var x = SETS[s]; return { label: x[0], checked: V.set === s, stay: true, view: true, hint: x[1].length ? '+ ' + x[1].map(function (k) { return (_colOf(k) || { l: k }).l; }).join(', ') : 'the readings of the set-up', run: function () { var rep = _view().rep; ST.view = { set: s, on: [], off: [] }; if (rep === false) ST.view.rep = false; done(); } }; }),
            [{ sep: true }, { head: 'Columns' + (cust ? ' (changed by hand)' : '') }], _cols(ST.setup).filter(function (c) { return c.k !== 't'; }).map(function (c) {
                return { label: _colName(c), checked: _isOn(c), stay: true, view: true, hint: !_isOn(c) && _hasVal(c.k) ? 'has values' : '', run: function () { var k = c.k, on = _isOn(c); V = _view(); V.on = V.on.filter(function (q) { return q !== k; }); V.off = V.off.filter(function (q) { return q !== k; }); (on ? V.off : V.on).push(k); delete ST.seen[k]; done(); } };
            }));
    }
    function _moreRows() {
        var V0 = _view(), t = _selected(true), s = _selected(), num = _numbers(), n = s.length, nm = n === 1 ? (num[s[0]] === null ? 'the new row' : 'row ' + num[s[0]]) : '', no = n ? null : 'Tick a row or go into one first';
        return [{ label: 'Insert a row above' + (nm ? ' ' + nm : ''), why: no, run: _insert }, { label: 'Delete ' + (t.length > 1 ? t.length + ' ticked rows' : nm || 'a row'), why: no, run: function () { _rm(s); } }, { sep: true },
            { label: 'Readings in the report', checked: V0.rep !== false, stay: true, view: true, hint: 'the columns you see, at most ' + REPN + ' rows', run: function () { V0 = _view(); if (V0.rep === false) delete V0.rep; else V0.rep = false; _rowsSave(_real()); G.calcTestLog(); } },
            { label: 'Readings as .csv', hint: 'all columns', why: _real().length ? null : 'No readings yet', run: _exportCsv }, { label: 'Clear the sheet', why: ST.rows.length ? null : 'No readings yet', run: _clear }].concat(_clrGet().reverse().map(function (e, i, a) { return { label: 'Bring back the cleared sheet', hint: _many(e.rows.length) + (a.length > 1 ? ', ' + e.at : ''), run: function () { _back(e.id); } }; }));
    }
    // Send to ▾: the values go over, the other page opens where they arrive, and the message with its Undo stands there
    function _sendRows() {
        var T = G.WTS_testlog, R = _real(), none = !R.length ? 'No readings yet' : null, ask = function (f) { if (none) return none; try { var r = T[f](null, {}); return r.ok ? null : (r.errors || ['Nothing to send'])[0].replace(/\.$/, ''); } catch (e) { return 'Nothing to send'; } };
        var warn = function (r) { var w = (r.warnings || []); return w.length ? ' ⚠ ' + w.join(' ⚠ ') : ''; }, nav = function (p) { return typeof G.WTS_nav === 'function' ? (G.WTS_nav(p), true) : false; }, done = function (s, o) { if (G.WTS_ui) G.WTS_ui.done(s, o); };
        return [{ label: 'PRiSM', hint: 'periods as events, rate history', why: ask('toPrism'), run: function () {
            var r = T.sendToPrism(null, {}); if (!r.ok) return _note((r.errors || ['Nothing to send.'])[0]); if (nav('prism') && typeof G.PRiSM_showView === 'function') G.PRiSM_showView(1, 'gauges');
            done(r.events.length + ' event' + (r.events.length === 1 ? '' : 's') + ' from the Test Data Sheet (' + r.fluid + ' rates)' + (r.seed && r.seed.ok ? ', rate history filled from them' : '') + '. t = 0 of the sheet is t = 0 of the data set.' + warn(r));
        } }].concat([['aga3', 'AGA-3 Gas Metering', 'last gas reading, plate, run, gas'], ['oilgas', 'Oil & Gas Rate', 'last readings, plate, factors']].map(function (x) {
            var F = G.WTS_takeFrom, q = none || !F || !F.menu ? null : G.WTS_testlog_store.last(); return { label: x[1], hint: x[2], why: none || (q && (q.gas || (x[0] === 'oilgas' && q.oil)) ? null : 'No complete ' + (x[0] === 'aga3' ? 'gas ' : '') + 'reading yet'), run: function () { nav(x[0]); var y = F.menu(x[0]).filter(function (m) { return m.label === 'Test Data Sheet'; })[0]; if (y && y.run) y.run(); } };
        }), [{ label: 'Gas Deliverability', hint: 'periods as test points', why: ask('toGasdeliv'), run: function () {
            nav('gasdeliv'); var F = G.WTS_takeFrom, x = F && F.menu ? F.menu('gasdeliv').filter(function (q) { return q.label === 'Test Data Sheet'; })[0] : null; if (x && x.run) x.run(); else done('Take the test points there with Take from, Test Data Sheet');
        } }, { label: 'Nodal Analysis', hint: 'periods as production tests', why: ask('toWpTests'), run: function () {
            var M = G.WTS_wp_model, r = T.toWpTests(null, {}); if (!M || !M.read || !M.write || !r.ok) return _note('Nodal Analysis is not available.');
            var was = JSON.parse(JSON.stringify(M.read().tests || [])), w = M.write({ tests: JSON.parse(JSON.stringify(was.filter(function (x) { return !r.rows.some(function (y) { return y.id === x.id; }); }).concat(r.rows).slice(0, 50))) }); if (!w || !w.ok) return _note((w && w.errors && w.errors[0]) || 'The tests were not taken over.');
            var go = function () { if (nav('wellperf') && G.WTS_wellperf_page && G.WTS_wellperf_page.goStep) G.WTS_wellperf_page.goStep(6); }; go();
            done(r.rows.length + ' production test' + (r.rows.length === 1 ? '' : 's') + ' from the Test Data Sheet; a test of the same name is replaced.' + warn(r), { undo: function () { M.write({ tests: was }); go(); done('The tests are as before.'); } });
        } }]);
    }
    // fields that count for nothing in the chosen reading are pale and say why; they can still be edited
    function _gates() {
        var S = ST.setup || {}, dim = function (ids, on, box, why) { ids.forEach(function (id) { var e = $(id), f = e && e.closest ? e.closest('.fg-item') : null; if (f && f.classList) { f.classList.toggle('tl-dim', on); if (on) f.title = why; else f.removeAttribute('title'); } }); var b = $(box); if (b) b.textContent = on ? why : ''; };
        dim(OILS, !!(S.oil && S.oil.mode === 'rate'), 'tl_why_oil', 'The oil rate is taken as typed: the pale fields count for meter readings only.'); dim(ORIF, !!(S.gas && S.gas.mode === 'rate'), 'tl_why_gas', 'The gas rate is taken as typed: the pale fields count for an orifice only.');
    }
    // 5.5 (L1): further cards from G.WTS_testlog_ext = [{id, order, render(el), status?()}] — each gets its own <div data-tl-ext="<id>"> in the
    // tab "Programme & cost" (ascending order); a throwing extension is logged and the rest still mount.
    G.WTS_testlog_ext = Array.isArray(G.WTS_testlog_ext) ? G.WTS_testlog_ext : [];
    function _mountExt(root) {
        var d = _doc(), host = root && root.querySelector ? root.querySelector('.wts-body') : null; if (!root || !d || typeof d.createElement !== 'function') return;
        G.WTS_testlog_ext.filter(function (x) { return x && typeof x.render === 'function'; }).slice().sort(function (a, b) { return (+a.order || 0) - (+b.order || 0); }).forEach(function (x) {
            var el = d.createElement('div'); el.setAttribute('data-tl-ext', String(x.id || '')); el.setAttribute('data-wts-pane', 'cost'); el.setAttribute('data-help', 'cost'); (host || root).appendChild(el);
            try { x.render(el); } catch (e) { if (typeof console !== 'undefined') console.error('[testlog] extension ' + String(x.id) + ' failed', e); }
        });
    }

    // ── answers over every tab: the period that is picked (a press on its row), else the last flow period ──
    function _period() { var P0 = (G.WTS_state && G.WTS_state.testlog && G.WTS_state.testlog.periods) || []; return P0.filter(function (p) { return p.id === ST.pick; })[0] || P0.filter(function (p) { return p.kind !== 'shutin'; }).pop() || P0[P0.length - 1] || null; }
    // the periods slide in their own box: the row that is marked is brought into it, once for every change
    function _seeP(always) {
        var p = _period(), w = $('tl_res') && $('tl_res').querySelector ? $('tl_res').querySelector('.tl-pwrap') : null; if (!p || !w || !w.offsetHeight || (!always && ST.seenP === p.id)) return; ST.seenP = p.id;
        var tr = w.querySelector('tr[aria-current]'); if (tr && (tr.offsetTop < w.scrollTop + 22 || tr.offsetTop + tr.offsetHeight > w.scrollTop + w.clientHeight)) w.scrollTop = Math.max(0, tr.offsetTop + tr.offsetHeight - w.clientHeight);
    }
    function _pick(id) { ST.pick = id; _answers(); _marks(); _seeP(); var d = _doc(), e = d.querySelector('#tl_ptable tr[data-p="' + String(id).replace(/"/g, '') + '"]'); if (e && e.focus && d.activeElement !== e) e.focus({ preventScroll: true }); var p = _period(), i = p && p.rows && p.rows.length ? _numbers().indexOf(p.rows[0] + 1) : -1; if (i >= 0) _see(i); }
    function _see(i) { if (ST.form) { ST.cur = i; _renderGrid(); return; } if (Math.floor(i / VIEW) !== ST.page) { ST.page = Math.floor(i / VIEW); _renderGrid(); } var d = _doc(), tr = d.querySelector('#tl_grid tr[data-r="' + i + '"]'), w = tr && tr.closest ? tr.closest('.tl-gridwrap') : null; if (w && (tr.offsetTop < w.scrollTop + 40 || tr.offsetTop + tr.offsetHeight > w.scrollTop + w.clientHeight)) { w.scrollTop = Math.max(0, tr.offsetTop - 44); ST.sc = w.scrollTop; } }
    function _goRow(n) { if (ST.panes) ST.panes.open('readings'); var i = _numbers().indexOf(n); if (i < 0) return; _see(i); _focusCell(i, 't'); }      // n: the number as the checks count it
    function _answers() {
        var a = $('tl_ans'), k = G.WTS_ui, p = _period(), c = ST.last; if (!a || !k || !k.answers) return; if (a.classList) a.classList.toggle('is-line', !!ST.panes && ST.panes.id() === 'readings');
        // before the first period the row stands there already, so the sheet does not jump down under the first value
        if (!p || !c) { k.answers(a, ST.rows.length ? ['Period', 'Oil', 'Gas', 'Water', 'GOR', 'Cum ' + _ulab('volume', 'bbl') + ' · ' + _ulab('gasVolume', 'MMscf'), 'Stable'].map(function (l) { return { label: l, value: '—', open: 'readings' }; }) : [], function (id) { if (ST.panes) ST.panes.open(id); }); return; }
        var ck = []; (p.rows || []).forEach(function (i) { var v = c.rows[i] && c.rows[i].choke_64; if (_fin(v) && ck.indexOf(v) === -1) ck.push(v); }); var s = p.stability || {}, open = { ok: 'readings', warn: 'readings' };
        var look = function (ph) { return (p.rows || []).slice(1).some(function (i) { var r = c.rows[i] || {}, d = ph === 'gas' && r.aga3 && r.aga3.doubt; return !!(r.refused && r.refused[ph]) || !!(d && Object.keys(d).length); }) ? 'warn' : null; };      // 6.6: a rate with a ⚠ line below is no plain number here
        var L = [{ label: 'Period ' + p.id + ({ cleanup: ', clean-up', shutin: ', shut-in' }[p.kind] || ''), value: ck.length ? ck.map(_num).join(', ') + ' /64 in' : _fmt(p.t0, 1) + '–' + _fmt(p.t1, 1) + ' h', open: 'readings', title: 'Period ' + p.id + ', ' + _fmt(p.t0, 2) + ' to ' + _fmt(p.t1, 2) + ' h. A press on another row of the periods shows that one here' },
            { label: 'Oil', value: _uf(p.rates.oil_stbd, 'liquidRate', 1, 'STB/d'), open: 'readings', st: look('oil') }, { label: 'Gas', value: _uf(p.rates.gas_mscfd, 'gasRateSmall', 1, 'Mscf/d', Math.abs(p.rates.gas_mscfd) >= 35 ? 0 : 1), open: 'readings', st: look('gas') }, { label: 'Water', value: _uf(p.rates.water_bwpd, 'liquidRate', 1, 'bbl/d'), open: 'readings' },
            { label: 'GOR', value: _uf(p.gor_scf_stb, 'gor', 0, 'scf/STB'), open: 'readings' }, { label: 'Cum ' + _ulab('volume', 'bbl') + ' · ' + _ulab('gasVolume', 'MMscf'), value: _cmp(p.cum.oil_stb, 'volume', 1) + ' · ' + (_fin(p.cum.gas_mscf) ? _cmp(p.cum.gas_mscf / 1000, 'gasVolume', 3) : '—'), open: 'readings', title: 'Oil and gas of this period' },
            { label: 'Stable', value: p.kind === 'shutin' ? 'shut in' : p.stable === null ? 'too few rows' : p.stable ? 'yes, ±' + _fmt(s.worst_pct, 1) + ' %' : (s.channel ? s.channel + ' ' : '') + _fmt(s.worst_pct, 1) + ' %', st: p.stable === true ? 'ok' : p.stable === false ? 'warn' : null, open: open.warn, title: 'Largest distance of the last rated rows from their mean; the limit stands in Set-up' }];
        k.answers(a, L, function (id) { if (ST.panes) ST.panes.open(id); });
    }
    function _marksOf(s) {
        var p = ST.panes; if (!p || !p.badge) return; var c = ST.last || {}, n = (s.findings || []).filter(function (f) { return f.severity === 'warn'; }).length + (c.warnings || []).filter(_newWarn).length + (c.errors || []).length + (s.cleanup && s.cleanup.items.length && s.cleanup.advisory !== 'complete' ? 1 : 0);
        p.badge('checks', n || null); p.mark('checks', n ? 'warn' : null, n ? n + ' to look at' : '');
    }

    // ── typing in the sheet (6.6) ─────────────────────────────────────
    // A value counts when it is finished: Enter, Tab, an arrow key, leaving the cell. Enter goes to the next reading of the same row, after the last one to "+ Reading";
    // ↑ ↓ stay in the column; Tab goes cell by cell; Esc gives the old value back; Ctrl+Enter begins a new reading. What cannot be is refused in words and the cell keeps
    // the focus. Limits: those of the check "Value out of range" of the engine; readings of a meter, a rate or a content are never below zero.
    function _limits(c) {
        if (/^(whp|whp2|csg|dsc|sep)_psig$|^gas\.ps_psig$/.test(c.k)) return [-_patmSheet(), 30000];
        if (/^(wht_F|sep_F|gas\.tf_F)$/.test(c.k)) return [-60, 500];
        return c.k === 'choke_64' ? [0, 192] : /^(bsw_pct|co2_pct)$/.test(c.k) ? [0, 100] : c.k === 'h2s_ppm' ? [0, 1e6] : c.k === 't' ? null : [0, Infinity];
    }
    function _colName(c) { return NAME[c.k] || c.l; }
    function _withUnit(v, c, d) { return c.cat ? _uf(v, c.cat, d == null ? 1 : d, c.u) : _num(v) + (c.k === 'choke_64' ? ' /64 in' : c.u ? ' ' + c.u : ''); }
    // the text of a cell → { v: value in field units | null, say: how it was read } | { why }
    function _readCell(c, txt) {
        txt = String(txt == null ? '' : txt).trim(); if (txt === '') return { v: null }; var nm = _colName(c), say = '';
        if (c.k === 'clock') return _readClock(txt); if (c.type) return { v: txt.slice(0, c.k === 'remark' ? 300 : 40) };
        txt = txt.replace(/^−/, '-'); var v = _parse(txt), m, h, pt = _commaRead(txt);
        if (pt) { txt = pt.t; v = _parse(txt); say = pt.say; }
        if (_fin(v)) v = _fromDisp(v, c.cat);
        else if (c.k === 't' && (m = /^(\d+):([0-5]\d)$/.exec(txt))) v = +m[1] + (+m[2]) / 60;
        else if (c.k === 'choke_64' && (m = /^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)\s*(?:in|inch|"|″)?$/.exec(txt)) && +m[3] > 0) { v = ((+(m[1] || 0)) + (+m[2]) / (+m[3])) * 64; if (m[3] !== '64') say = txt + ' = ' + _num(v) + ' /64 in'; }
        else {
            m = /^([-+]?[\d.,]*\d)\s*([^\d\s.,][^]*)$/.exec(txt); h = HEADS.filter(function (x) { return x.k === c.k; })[0]; var q = m ? _parse(m[1]) : NaN;
            if (!m || !_fin(q)) return { why: nm + ' needs a number; “' + txt.slice(0, 24) + '” is not one' };
            var cv = h ? (h.fam ? _unitConv(m[2], h.fam) : _headConv(h, m[2])) : null;
            if (!cv || cv.err) return { why: 'The unit “' + m[2].slice(0, 16) + '” is not known for ' + nm + '. Type the number alone for ' + (c.k === 'choke_64' ? '1/64 in' : _colUnit(c) || 'the unit of the column') };
            v = cv.f(q); if (_uNorm(m[2]) !== _uNorm(_colUnit(c))) say = (say ? say + '. ' : '') + txt + ' = ' + _withUnit(v, c) + (cv.abs ? ' (absolute, less ' + _uf(_patmSheet(), 'pressureA', 3, 'psia', 3) + ')' : '');
        }
        var L = _limits(c); if (L && !(v >= L[0] - 1e-9 && v <= L[1] + 1e-9)) return { why: L[1] === Infinity ? nm + ' cannot be below zero' : nm + ' goes from ' + _withUnit(L[0], c).replace(/ [^ ]*( in)?$/, '') + ' to ' + _withUnit(L[1], c, 0) };
        return { v: v, say: say };
    }
    // The keypad of a phone set to a comma region has no point: 0,5 or 45,12 can only be a decimal comma, so it is read as one and said. 1,500 is a thousand here;
    // on a phone the cell says so and where the decimal comma is switched on. With 1234,5 switched on there is nothing to do
    function _commaRead(txt) {
        var m = _dc() ? null : /^([-+]?)(\d*),(\d+)(\s*[^\d\s.,][^]*)?$/.exec(txt), set = '1234,5 under Numbers in the Units menu (phone: ⋯)'; if (!m) return null;
        if (/^[1-9]\d{0,2}$/.test(m[2]) && m[3].length === 3) return G.matchMedia && G.matchMedia('(pointer:coarse)').matches ? { t: txt, say: m[1] + m[2] + ',' + m[3] + ' is read as ' + m[1] + m[2] + m[3] + '. For a decimal comma choose ' + set } : null;
        var t = m[1] + (m[2] || '0') + '.' + m[3]; return { t: t + (m[4] || ''), say: m[1] + m[2] + ',' + m[3] + ' is read as ' + t };
    }
    var MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
    // Clock: a time of day or a day with a time. 20.04.2026 14:30 and 5/12/2026 14:30 are read with the day first, as Import does, and the cell says how
    function _readClock(x) {
        var I = G.WTS_import, no = { why: 'Clock needs a time or a day with its time: 14:30 or 2026-12-05 14:30' }, m; if (!I || typeof I.parseStamp !== 'function') return { v: x.slice(0, 40) };
        if ((m = /^(\d{1,2})[.:hH](\d{2})$/.exec(x))) return +m[1] < 24 && +m[2] < 60 ? { v: m[1] + ':' + m[2] } : no;
        var p = I.parseStamp(x, true, false); if (!p) return no; if (p.kind === 'clock') return p.wall < 86400000 ? { v: x } : no; if (p.abs || (p.kind === 'datetime' && /^\d{4}-/.test(x))) return { v: x };
        var d = new Date(p.wall), iso = d.toISOString().slice(0, 16); if (!isFinite(d)) return no; return { v: iso, say: 'Read as ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + ' ' + iso.slice(11) + (p.amb && p.amb[0] <= 12 && p.amb[1] <= 12 ? ' (day first)' : '') };
    }
    function _cellNote(t, s) { var U = _U(); if (U && typeof U.entryNote === 'function' && t.getBoundingClientRect && t.getClientRects().length) { U.entryNote(t, s); if (t.classList) t.classList.remove('input-err'); } if (G.WTS_ui && G.WTS_ui.say) G.WTS_ui.say(s); }
    // what is refused by the press that leaves the page is said on the next page (WTS_ui.settle asks for it with 'wts:page-leave'); the cards of the tab Programme & cost use it too
    var PRESS = 0;
    function _refused(t, typed, why, rest) { _cellNote(t, why + '. ' + rest); ST.no = { press: PRESS, say: typed + ' (' + why + ')' }; }
    function _exact(r, c) { var v = _get(r, c.k); return c.type ? String(v == null ? '' : v) : _cellText(v, c.cat); }
    // → false: refused, the old value stands there again
    function _entry(t) {
        var i = +t.getAttribute('data-r'), k = t.getAttribute('data-k'), r = ST.rows[i], c = _colOf(k), E = ST.edit && ST.edit.el === t ? ST.edit : null; if (!r || !c) return true;
        if (E && t.value === E.text) return true;
        if (c.type === 'sel') { _set(r, k, t.value || null); _stored(); return true; }
        var R = _readCell(c, t.value), was = _get(r, k);
        if (R.why) { var bad = t.value; t.value = _exact(r, c); if (E) E.text = t.value; _refused(t, bad, R.why, (t.value === '' ? 'The cell is empty again.' : 'It is still ' + t.value + '.')); if (t.classList) t.classList.add('input-err'); if (_doc().activeElement === t && t.select) t.select(); return false; }
        if (was === R.v || ((was == null || was === '') && R.v === null)) { t.value = _exact(r, c); if (E) E.text = t.value; return true; }
        _set(r, k, R.v); if (R.v !== null && (k === 't' || k === 'choke_64') && ST.typed.indexOf(r) === -1) ST.typed.push(r); t.value = E ? _exact(r, c) : c.type ? t.value : _cellShow(_get(r, k), c); if (E) E.text = t.value;
        if (k === 'choke_64') _chokeTyped(i); if (R.say) _cellNote(t, R.say);
        _stored(); return true;
    }
    function _stored() { _rowsSave(_real()); G.calcTestLog(); if (_vis().map(function (c) { return c.k; }).join() !== ST.colKey && !(ST.edit && ST.edit.el)) _renderGrid(); else _widths(); }
    function _isCell(t) { return !!(t && t.classList && t.classList.contains('tl-cell')); }
    function _focusCell(i, k) {
        var d = _doc(); if (ST.form && ST.cur !== i) { ST.cur = i; _renderGrid(); } var e = d.querySelector('#tl_grid .tl-cell[data-r="' + i + '"][data-k="' + k + '"]'); if (!e || !e.focus) return false;
        e.focus(); if (e.select) e.select(); return true;
    }
    function _next(t) {      // Enter: the next reading that is measured, of the same row; then "+ Reading"
        var i = +t.getAttribute('data-r'), k = t.getAttribute('data-k'), cols = _vis(), j = cols.map(function (c) { return c.k; }).indexOf(k), n = cols.slice(j + 1).filter(_measured)[0];
        if (n) _focusCell(i, n.k); else { var b = $('tl_add'); if (b && b.focus) b.focus(); }
    }
    // the cell in use has an id made of its column (one at a time, not a page scalar), so the help panel beside the page lights the line of that column
    function _named(t, c) { if (ST.named && ST.named !== t && ST.named.removeAttribute) ST.named.removeAttribute('id'); t.id = 'tl_r_' + c.k.replace('.', '_'); ST.named = t; }
    function _onFocus(ev) {
        var t = ev.target; if (!_isCell(t)) return; var i = +t.getAttribute('data-r'), c = _colOf(t.getAttribute('data-k')), r = ST.rows[i]; if (!c || !r) return; ST.at = i; _named(t, c);
        if (c.type !== 'sel') { if (!c.type) t.value = _exact(r, c); if (!ST.press && t.select) t.select(); } ST.edit = { el: t, text: t.value };
    }
    function _onBlur(ev) {
        var t = ev.target; if (!_isCell(t) || ST.paint) return; var c = _colOf(t.getAttribute('data-k')), r = ST.rows[+t.getAttribute('data-r')]; if (!c || !r) { ST.edit = null; return; }      // ST.paint: the cell goes because the sheet is drawn again; what it showed is old (a paste)
        _entry(t); ST.edit = null; if (!c.type) t.value = _cellShow(_get(r, c.k), c);
    }
    function _onKey(ev) {
        var t = ev.target, k = ev.key;
        if (k === 'Enter' && (ev.ctrlKey || ev.metaKey) && !ST.dlg) { ev.preventDefault(); if (!_isCell(t) || _entry(t)) _add(); return; }
        if (t && t.getAttribute && t.getAttribute('data-p') && (k === 'Enter' || k === ' ')) { ev.preventDefault(); _pick(t.getAttribute('data-p')); return; }
        if (t && t.getAttribute && t.getAttribute('data-go') && (k === 'Enter' || k === ' ')) { ev.preventDefault(); _goRow(+t.getAttribute('data-go')); return; }
        if (!_isCell(t)) return; if (String(k).toLowerCase() === 's' && (ev.ctrlKey || ev.metaKey)) { _entry(t); return; }      // Save by the keys: what stands in the cell is saved too
        if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
        if (k === 'Enter') { ev.preventDefault(); if (_entry(t)) _next(t); }
        else if (k === 'Tab') { if (!_entry(t)) ev.preventDefault(); }
        else if (k === 'Escape') { if (ST.edit && ST.edit.el === t && t.value !== ST.edit.text) { ev.preventDefault(); ev.stopPropagation(); t.value = ST.edit.text; if (t.select) t.select(); } }
        else if ((k === 'ArrowDown' || k === 'ArrowUp') && t.tagName !== 'SELECT' && !ST.form) {
            ev.preventDefault(); var n = +t.getAttribute('data-r') + (k === 'ArrowDown' ? 1 : -1); if (_entry(t) && n >= ST.page * VIEW && n < Math.min(ST.rows.length, (ST.page + 1) * VIEW)) _focusCell(n, t.getAttribute('data-k'));
        }
    }
    // the first press into a cell marks what stands there; a second one sets the caret
    function _onDown(ev) { var t = ev.target; ST.press = ((_isCell(t) && t.tagName === 'INPUT') || t.id === 'tl_h_step') && _doc().activeElement !== t ? { el: t, x: ev.clientX || 0, y: ev.clientY || 0 } : null; }
    function _markPress(ev) { var p = ST.press; ST.press = null; if (p && p.el === ev.target && _doc().activeElement === p.el && Math.abs((ev.clientX || 0) - p.x) < 5 && Math.abs((ev.clientY || 0) - p.y) < 5 && p.el.select) p.el.select(); }

    function _onChange(ev) {
        var t = ev && ev.target; if (!t) return;
        if (_isCell(t)) { if (!ST.paint) _entry(t); return; }
        if (t.getAttribute && t.getAttribute('data-tl-pick') !== null) { ST.cur = +t.value; _renderGrid(); return; }
        if (t.classList && t.classList.contains('tl-sel')) return;
        if (t.id && /^tl_(oilmode|gasmode|watmode)$/.test(t.id)) { G.calcTestLog(); _renderGrid(); _histBoxes(); _gates(); return; }
        if (t.id && /^tl_(?!paste|h_)/.test(t.id)) G.calcTestLog();
    }
    // an emptied field of the set-up that has a typical value gets it back at once, and says so
    function _onEmpty(ev) {
        var t = ev.target; if (!t || t.type !== 'number' || !/^tl_/.test(t.id || '') || !(ev.isTrusted || (ev.detail && ev.detail.user))) return; var U = _U(), shown = U && U.displayValue ? U.displayValue(t) : t.value;
        if (String(shown).trim() !== '' || (t.validity && t.validity.badInput) || !t.defaultValue) return; if (!(U && U.applyCanonical && U.applyCanonical(t, Number(t.defaultValue)) !== null)) t.value = t.defaultValue;
        _cellNote(t, 'Empty: the typical value ' + (U && U.displayValue ? U.displayValue(t) : t.value) + ' stands there again.');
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
        _note(want ? 'Row ' + (_numbers()[i] || i + 1) + ': the choke changed from ' + above + ' to ' + r.choke_64 + ' /64 in, so Event is set to "choke" and a new period starts here. Set Event back to — if it does not.' : '');
    }
    // "Start a period at each choke change": the event "choke" goes into the rows where the size changes inside a flow period, with Undo. A row that has
    // another event keeps it and is named (a row holds one event)
    function _chokeSplit() {
        var T = G.WTS_testlog, done = [], kept = [], R = _real();
        T.mixedChokes(R, { setup: ST.setup }).forEach(function (m) { m.changes.forEach(function (i) { var r = R[i]; if (r.event && r.event.type) kept.push(i + 1); else { _set(r, 'event.type', 'choke'); done.push({ r: r, i: i }); } }); });
        ST.ckUndo = done.length ? done : null;
        _commit(true);
        _note((done.length ? 'Event "choke" set in row' + (done.length > 1 ? 's ' : ' ') + done.map(function (x) { return x.i + 1; }).join(', ') + '.' : '') +
            (kept.length ? ' Row' + (kept.length > 1 ? 's ' : ' ') + kept.join(', ') + ' already ha' + (kept.length > 1 ? 've' : 's') + ' another event: set "choke" there by hand if the period starts there.' : ''), done.length ? { undo: _chokeUndo } : null);
    }
    function _chokeUndo() {
        // the rows themselves, not their numbers: rows may have been inserted, deleted or sorted since
        var L = ST.ckUndo || [], n = 0;
        L.forEach(function (x) { if (ST.rows.indexOf(x.r) !== -1 && x.r.event && x.r.event.type === 'choke') { _set(x.r, 'event.type', null); n++; } });
        ST.ckUndo = null;
        _commit(true);
        _note(n === L.length ? 'The events are taken out again.' : n ? n + ' of the ' + L.length + ' events are taken out; the other rows were changed or deleted.' : 'Nothing to take out: those rows were changed or deleted.');
    }
    // the row(s) a command works on: the ticked ones, else the one that had the focus last
    function _selected(only) {
        var d = _doc(), l = d ? Array.prototype.slice.call(d.querySelectorAll('#tl_grid .tl-sel')).filter(function (c) { return c.checked; }).map(function (c) { return +c.getAttribute('data-r'); }) : [];
        return l.length || only ? l : ST.form && ST.rows.length ? [ST.cur] : ST.at != null && ST.at < ST.rows.length ? [ST.at] : [];
    }
    function _fresh(r) { ST.fresh = (ST.fresh || []).filter(function (x) { return ST.rows.indexOf(x) !== -1; }); ST.fresh.push(r); ST.typed = (ST.typed || []).filter(function (x) { return ST.rows.indexOf(x) !== -1; }); return r; }
    // the time goes on by the last step of the sheet (30 min stay 30 min; 1 h while there is only one row), the choke is the same
    function _newRow() {
        var n = ST.rows.length, last = ST.rows[n - 1], prev = ST.rows[n - 2], r = _fresh({}), step = last && prev && _fin(last.t) && _fin(prev.t) && last.t > prev.t ? last.t - prev.t : 1;
        if (last && _fin(last.t)) r.t = Math.round((last.t + step) * 1e6) / 1e6; else if (!last) r.t = 0;
        if (last && _fin(last.choke_64)) r.choke_64 = last.choke_64;
        return r;
    }
    function _firstEmpty(r) { var c = _vis().filter(_measured), e = c.filter(function (x) { return _get(r, x.k) == null; })[0] || c[0]; return e ? e.k : 't'; }
    function _toEnd() { var r = $('tl_root'), w = r && r.querySelector ? r.querySelector('.tl-gridwrap') : null; ST.sc = 1e9; if (w) w.scrollTop = w.scrollHeight; }
    function _add() {
        if (ST.panes) ST.panes.open('readings'); var L = ST.rows.length, last = ST.rows[L - 1];
        if (!(last && _draft(last))) { if (_real().length >= MAXROWS) return _note('The sheet holds at most ' + MAXROWS + ' rows.'); ST.rows.push(_newRow()); L++; }
        ST.page = Math.ceil(L / VIEW) - 1; ST.cur = L - 1; _renderGrid(); _toEnd(); if (ST.form) { var nv = $('tl_root').querySelector('.tl-fnav'); if (nv && nv.scrollIntoView) nv.scrollIntoView({ block: 'start' }); }
        _focusCell(L - 1, _firstEmpty(ST.rows[L - 1]));
    }
    function _dropDrafts() { for (var i = ST.rows.length - 1; i >= 0; i--) if (_draft(ST.rows[i])) ST.rows.splice(i, 1); }
    // Undo works on the rows themselves, not on their numbers: what was typed since stays.
    // o: { added: rows that came, gone: [{ r, after: the row before it | null }], cells: [{ r, was: text of the row before }] }
    function _undoOf(o) {
        return function () {
            var n = 0;
            (o.cells || []).forEach(function (x) { if (ST.rows.indexOf(x.r) === -1) return; var w = JSON.parse(x.was); Object.keys(x.r).forEach(function (k) { delete x.r[k]; }); Object.keys(w).forEach(function (k) { x.r[k] = w[k]; }); n++; });
            (o.added || []).forEach(function (r) { var i = ST.rows.indexOf(r); if (i !== -1) { ST.rows.splice(i, 1); n++; } });
            (o.gone || []).forEach(function (x) { if (ST.rows.indexOf(x.r) !== -1) return; var i = x.after ? ST.rows.indexOf(x.after) : -1; ST.rows.splice(x.after && i === -1 ? ST.rows.length : i + 1, 0, x.r); n++; });
            ST.page = Math.max(0, Math.min(ST.page, Math.ceil(ST.rows.length / VIEW) - 1)); _commit(true); _note(n ? 'Done: ' + n + ' row' + (n === 1 ? ' is' : 's are') + ' as before.' : 'Those rows are not on the sheet any more.');
        };
    }
    function _rm(list, word, quiet) {      // list: indexes, any order
        var S = list.slice().sort(function (a, b) { return a - b; }), gone = S.map(function (i) { return { r: ST.rows[i], after: ST.rows[i - 1] || null }; }), num = _numbers(), n = S.filter(function (i) { return num[i] !== null; }).length, one = num[S[0]];
        S.reverse().forEach(function (i) { ST.rows.splice(i, 1); }); ST.at = null; if (ST.form) ST.cur = Math.min(ST.cur, ST.rows.length - 1); _commit(true);
        if (n && !quiet) _note(word || (n === 1 ? 'Row ' + one + ' is deleted.' : n + ' rows are deleted.'), { undo: _undoOf({ gone: gone }) });
    }
    // Clear the sheet (6.6): the rows are kept apart from the one message with Undo, for each well, until New or Open: More ▾ and the empty sheet bring them back. The last three
    // of them stand in the session store, so a reload keeps them too; another tab and a project file never see them.
    var CLR = 'wts_testlog_cleared', CLRM = {};
    function _clrAll() { try { var o = JSON.parse(G.sessionStorage.getItem(CLR) || 'null'); if (o && typeof o === 'object') return o; } catch (e) { /* memory below */ } return CLRM; }
    function _clrWell() { return String(_wellId() || 'w1'); }
    function _born() { var W = G.WTS_wells, m = null; try { m = W && W.list ? W.list().filter(function (w) { return w.active; })[0] : null; } catch (e) { m = null; } return (m && m.created) || null; }      // a new well may get the id of a deleted one
    function _clrGet() { var a = _clrAll()[_clrWell()], b = _born(); return Array.isArray(a) ? a.filter(function (x) { return x && Array.isArray(x.rows) && (!x.born || !b || x.born === b); }) : []; }
    function _clrPut(L) { var o = _clrAll(); if (L.length) o[_clrWell()] = L.slice(-3); else delete o[_clrWell()]; CLRM = o; try { G.sessionStorage.setItem(CLR, JSON.stringify(o)); } catch (e) { try { G.sessionStorage.removeItem(CLR); } catch (x) { /* memory only */ } } }
    function _clear() {
        var R = _real(), n = R.length, d = new Date(), e = { id: d.getTime() + '-' + n, at: ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2), born: _born(), rows: R.map(_clean) };
        if (n) { var L = _clrGet(); while (L.some(function (x) { return x.id === e.id; })) e.id += 'a'; _clrPut(L.concat([e])); } _rm(ST.rows.map(function (r, i) { return i; }), null, true);
        if (n) _note('The sheet is empty. ' + _many(n) + ' can be brought back in More ▾ until the next New or Open.', { undo: function () { _back(e.id); } });
    }
    function _many(n) { return n + ' reading' + (n === 1 ? '' : 's'); }
    // the old readings stand over what was typed since; the Undo of this takes them off again, and they stay kept
    function _back(id) {
        var L = _clrGet(), e = id ? L.filter(function (x) { return x.id === id; })[0] : L[L.length - 1]; if (!e) return _note('Those readings stand on the sheet already.');
        if (ST.rows.length + e.rows.length > MAXROWS) return _note('The sheet holds at most ' + MAXROWS + ' rows: with the ' + _many(e.rows.length) + ' of the cleared sheet there would be more.');
        var R = JSON.parse(JSON.stringify(e.rows)); Array.prototype.unshift.apply(ST.rows, R); _clrPut(L.filter(function (x) { return x !== e; })); ST.at = null; ST.page = Math.max(0, Math.ceil(ST.rows.length / VIEW) - 1); ST.cur = ST.rows.length - 1; if (ST.panes) ST.panes.open('readings'); _commit(true);
        _note(_many(R.length) + (R.length === 1 ? ' is' : ' are') + ' back on the sheet' + (ST.rows.length > R.length ? ', before the rows typed since' : '') + '.', { undo: function () { _clrPut(_clrGet().concat([e])); _undoOf({ added: R })(); } });
    }
    function _insert() {
        var s = _selected(); if (!s.length) return _note('Tick a row first.'); var i = s[0], r0 = ST.rows[i] || {}, prev = ST.rows[i - 1], nr = {};
        if (_fin(r0.t)) nr.t = prev && _fin(prev.t) ? (prev.t + r0.t) / 2 : r0.t; _fresh(nr); ST.rows.splice(i, 0, nr); ST.cur = i; _commit(true); _focusCell(i, 't');
    }
    function _onClick(ev) {
        var t = ev && ev.target; if (!t) return; _markPress(ev);
        var a = t.closest ? t.closest('[data-tl],[data-go],[data-p],[data-x]') : null, w = a && a.getAttribute('data-tl');
        if (a && a.getAttribute('data-x') !== null) return _dlgClose();
        if (w === 'back') return _back(); if (w === 'add') return _add(); if (w === 'paste') return _dlgOpen('paste'); if (w === 'hist') return _dlgOpen('hist'); if (w === 'file') return _import();
        if (w === 'prev' || w === 'next') { ST.cur += w === 'next' ? 1 : -1; _renderGrid(); return; }
        if (a && a.getAttribute('data-go')) return _goRow(+a.getAttribute('data-go')); if (a && a.getAttribute('data-p') && !(t.closest && t.closest('button'))) return _pick(a.getAttribute('data-p'));
        var id = t.id; if (!id) return;
        if (id === 'tl_add') _add();
        else if (id === 'tl_ins') _insert();
        else if (id === 'tl_del') { var sd = _selected(); if (!sd.length) return _note('Tick the rows to delete.'); _rm(sd); }
        else if (id === 'tl_clear') { if (ST.rows.length) _clear(); }
        else if (id === 'tl_paste_go') { var ta = $('tl_paste'); _dropDrafts(); var tx = ta ? ta.value : '', bc = _boxCols(tx), n = _pasteBlock(tx, ST.rows.length, 0, true, bc, bc.length === _cols(ST.setup).length ? '' : _names(bc.slice(0, _splitBlock(tx).reduce(function (m, l) { return Math.max(m, l.length); }, 0)))); if (ta && n > 0) ta.value = ST.pasteLeft; if (n > 0 && !ST.pasteLeft) _dlgClose(); }
        else if (id === 'tl_pv_ok') _pvStore();
        else if (id === 'tl_pv_no') { _pvClose(); _note('Nothing was stored.'); if (ST.fromFile) _dlgClose(); }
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
    // a message of the page: in the box that is open, else where every message stands (with Undo when there is one). #tl_msg keeps the last one
    function _note(s, o) {
        ST.msg = s; var m = $('tl_msg'); if (m) m.textContent = s || ''; if (!s) return; var k = G.WTS_ui, D = ST.dlg;
        if (D) { var e = D.el.querySelector('.tl-dsay'); if (e) e.textContent = s; D.last = o && o.undo ? { text: s, o: o } : D.last; if (k && k.say) k.say(s); }
        else if (k && k.done) k.done(s, o);
    }
    function _showMsg() { var m = $('tl_msg'); if (m) m.textContent = ST.msg || ''; }
    function _commit(regrid) { _rowsSave(_real()); if (regrid) { ST.edit = null; G.calcTestLog(); _renderGrid(); } else G.calcTestLog(); }
    // storage full: a line that stays until the sheet can be kept again
    function _keep(bad) { var k = G.WTS_ui; if (k && k.note && $('tl_root') && !!bad !== !!ST.full) { ST.full = !!bad; if (bad) k.note({ id: 'tl_full', text: bad, bad: true }); else k.note('tl_full'); } }

    // ── the boxes over the page: a table to paste, historian tags ─────
    // the box of a table: pasted, or read from a file (then it holds the preview alone, and after Store the rows that could not be read)
    function _dlgSrc(file) { var h = $('tl_dlg_paste_h'), e = $('tl_dlg_paste'); if (h) h.textContent = file ? 'Rows from a file' : 'Paste a table'; if (e && e.classList) { e.classList.toggle('is-file', !!file); e.classList.remove('is-rest'); } }
    function _dlgOpen(n, keep) {
        _dlgClose(); if (n === 'paste') { _dlgSrc(false); var old = $('tl_paste'); if (!keep) _pvClose(); if (old && (!keep || ST.fromFile)) old.value = ''; ST.fromFile = false; }      // opened by its row of the menu it is empty: what was pasted before never stands before the new table
        var e = $('tl_dlg_' + n), d = _doc(); if (!e) return; ST.dlg = { el: e, n: n, back: d.activeElement && d.activeElement !== d.body && !(d.activeElement.closest && d.activeElement.closest('.wts-p')) ? d.activeElement : $('tl_bar_imp') }; e.hidden = false; var s = e.querySelector('.tl-dsay'); if (s) s.textContent = '';
        if (n === 'paste') { var o = $('tl_order'); if (o) o.textContent = _vis().map(function (c) { var u = _colUnit(c); return c.l + (u ? ' (' + u + ')' : ''); }).join(' · '); }
        var f = e.querySelector('textarea,input'); if (f && f.focus) f.focus({ preventScroll: true });
    }
    function _dlgClose() {
        var D = ST.dlg; if (!D) return; ST.dlg = null; D.el.hidden = true; if (D.back && D.back.focus && D.back.isConnected !== false) D.back.focus({ preventScroll: true });
        if (D.last && G.WTS_ui && G.WTS_ui.done) G.WTS_ui.done(D.last.text, D.last.o); if (D.last) { if (ST.panes) ST.panes.open('readings'); _toEnd(); }
    }
    function _dlgHtml(n, title, html) { return '<div class="wts-take-ov rp-skip tl-dlg" id="tl_dlg_' + n + '" data-rp-nosnap data-no-persist hidden><div class="wts-take" role="dialog" data-help="import" aria-modal="true" aria-labelledby="tl_dlg_' + n + '_h"><h3 class="wts-take-h" id="tl_dlg_' + n + '_h">' + title + '</h3>' + html + '<div class="tl-dsay" role="status"></div><div class="wts-take-f"><button type="button" class="wts-b" data-x>Close</button></div></div></div>'; }
    function _dlgWire(e) {
        if (!e || !e.addEventListener) return;
        e.addEventListener('pointerdown', function (x) { if (x.target === e) _dlgClose(); });
        e.addEventListener('keydown', function (x) {
            if (x.key === 'Escape') { x.preventDefault(); x.stopPropagation(); _dlgClose(); return; } if (x.key !== 'Tab') return;
            var a = Array.prototype.slice.call(e.querySelectorAll('textarea,button,input,select')).filter(function (y) { return y.getClientRects().length && !y.disabled; }), i = a.indexOf(_doc().activeElement); if (a.length && i === (x.shiftKey ? 0 : a.length - 1)) { x.preventDefault(); a[x.shiftKey ? a.length - 1 : 0].focus(); }
        });
    }

    // paste: a block in the grid's column order (the visible editable columns), from the given row / column. A first line without a number is
    // a line of headings (6.1): the block then goes through the heading map and its preview, and nothing is stored before the press there.
    // lines that are one number each are one column: "174,05" is no row of two (in a cell at every time, in the box with the decimal comma switched on)
    function _splitBlock(text, cell) {
        var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter(function (l) { return l.trim() !== ''; });
        if (!lines.length) return [];
        var sep = lines[0].indexOf('\t') !== -1 ? '\t' : (lines[0].indexOf(';') !== -1 ? ';' : (cell || _dc()) && lines.every(function (l) { return /^\s*[-+]?\d+([.,]\d+)?\s*$/.test(l); }) ? '\t' : ',');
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
    function _names(l) { l = l.map(function (c) { return c.l; }); return l.length > 5 ? l.slice(0, 4).join(', ') + ' to ' + l[l.length - 1] : l.join(', '); }
    // the box, rows without headings: the columns one sees; rows wider than those are in the order of the whole sheet, as its .csv has it
    function _boxCols(text) { var v = _vis(), all = _cols(ST.setup), w = _splitBlock(text).reduce(function (m, l) { return Math.max(m, l.length); }, 0); return w > v.length ? all : v; }
    // → the number of rows stored; the text of the rows that were not is left in ST.pasteLeft
    // cols: the columns the block goes into; without it all columns in the order of the sheet (the box, scripts). into: said in the message
    function _pasteBlock(text, row0, col0, fromBox, cols, into) {
        cols = cols || _cols(ST.setup); var cells = _splitBlock(text, !fromBox), src = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter(function (l) { return l.trim() !== ''; });
        ST.pasteLeft = '';
        if (!cells.length) { _note('Nothing to paste: copy rows from a spreadsheet into the box first.'); return 0; }
        if (_isHeadLine(cells[0], cols, col0)) { _headOpen(cells, row0, fromBox); return 0; }
        _pvClose();
        if (row0 + cells.length > MAXROWS) { _note('The sheet holds at most ' + MAXROWS + ' rows.'); cells = cells.slice(0, Math.max(0, MAXROWS - row0)); }
        var n0 = ST.rows.length, bad = [], n = 0, was = [], added = [];
        cells.forEach(function (line, j) {
            var R = _readLine(line, cols, col0);
            if (R.why) { bad.push({ row: j + 1, why: R.why }); ST.pasteLeft += (ST.pasteLeft ? '\n' : '') + src[j]; return; }
            var r = row0 + j < n0 ? ST.rows[row0 + j] : null; if (!r) { r = {}; ST.rows.push(r); added.push(r); } else was.push({ r: r, was: JSON.stringify(r) });
            R.set.forEach(function (x) { _set(r, x[0], x[1]); }); n++;
        });
        if (fromBox || row0 >= n0) { ST.page = Math.max(0, Math.ceil(ST.rows.length / VIEW) - 1); ST.cur = ST.rows.length - 1; }
        _commit(true);
        _note('Pasted ' + n + ' row' + (n === 1 ? '' : 's') + (into && n ? ' into ' + into : '') + '.' + _badText(bad), n ? { undo: _undoOf({ added: added, cells: was }) } : null);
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
        { k: 'sand_pptb', free: 'lb/1000bbl pptb g/m3 g/m³ mg/l', n: 'sand' }, { k: 'h2s_ppm', free: 'ppm ppmv', n: 'h2s' }, { k: 'co2_pct', free: '% mol% mole%', n: 'co2' }, { k: 'cl_ppm', free: 'mg/l ppm', n: 'cl chloride chlorides' },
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
        if (h.free) return h.free.split(' ').indexOf(_uNorm(unit)) !== -1 ? { f: h.k === 'sand_pptb' && /^(g|mg)\//.test(_uNorm(unit)) ? function (v) { return v * 158.987294928 / 453.59237; } : function (v) { return v; } } : null;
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
    function _headOpen(table, row0, fromBox, file) {
        var I = G.WTS_import;
        _pvClose();
        if (!I || I.NOT_BUILT || typeof I.map !== 'function') { _note('A table with headings needs the importer, which is not available in this build: paste the rows without the headings, in the order of the sheet.'); return null; }
        var M = _headRead(table), left = M.left.length ? ' Left out: ' + M.left.slice(0, 6).join('; ') + (M.left.length > 6 ? '; and ' + (M.left.length - 6) + ' more' : '') + '.' : '';
        if (M.refuse) { _note(M.refuse); return M; }
        if (!M.cols.length && !M.dates) { _note('None of the headings could be placed: nothing was stored.' + left); return M; }
        if (!M.rows.length) { _note('No row could be read below the headings: nothing was stored.' + left + _badText(M.bad)); return M; }
        if ($('tl_dlg_paste') && !(ST.dlg && ST.dlg.n === 'paste')) _dlgOpen('paste', true);      // a file or a cell: the preview stands in the box
        if (file) { _dlgSrc(true); ST.fromFile = true; }
        ST.pv = { M: M, at: _freshFrom(row0), rows: ST.rows, n: ST.rows.length, box: !!fromBox };
        _pvPaint();
        _note('Headings found: check the preview above, then press Store. Nothing is stored yet.');
        return M;
    }
    function _pvClose() { ST.pv = null; var e = $('tl_pv'), go = $('tl_paste_go'); if (e) e.innerHTML = ''; if (go && go.classList) go.classList.add('wts-b--main'); }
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
        h += '<div class="btn-row" style="margin-top:8px"><button type="button" class="wts-b wts-b--main" id="tl_pv_ok">Store ' + n + ' row' + (n === 1 ? '' : 's') + (P.at ? ' below row ' + P.at : '') + '</button><button type="button" class="wts-b" id="tl_pv_no">Cancel</button></div>';
        e.innerHTML = h; var go = $('tl_paste_go'), ok = $('tl_pv_ok'); if (go && go.classList) go.classList.remove('wts-b--main'); if (ok && ok.focus && ST.dlg) ok.focus();
    }
    function _pvStore() {
        var P = ST.pv; if (!P) return 0;
        if (P.rows !== ST.rows || P.n !== ST.rows.length) { _pvClose(); _note('The sheet changed since the preview: nothing was stored. Paste the table again.'); return 0; }
        var M = P.M, n = M.rows.length;
        if (P.at + n > MAXROWS) { _note('The sheet holds at most ' + MAXROWS + ' rows and this table has ' + n + ': nothing was stored.'); return 0; }
        var gone = ST.rows.slice(P.at).filter(function (r) { return !_draft(r); }).map(function (r, i, a) { return { r: r, after: i ? a[i - 1] : ST.rows[P.at - 1] || null }; }), added = [];
        ST.rows.length = P.at;
        var place = M.dates ? _placer(M.rows.map(function (r) { return r.ms; }), M.tz) : null;
        M.rows.forEach(function (x) {
            var r = {}, pl = place ? place(x.ms) : null;
            if (pl) { r.t = pl.t; r.clock = pl.clock; }
            x.set.forEach(function (y) { _set(r, y[0], y[1]); });
            ST.rows.push(r); added.push(r);
        });
        var ta = $('tl_paste'), D = $('tl_dlg_paste'); if (D && D.classList) { D.classList.remove('is-file'); D.classList.toggle('is-rest', !!M.bad.length && ST.fromFile === true); } if (ta && (P.box || M.bad.length)) ta.value = M.bad.length ? [M.head].concat(M.bad.map(function (b) { return b.raw; })).map(function (r) { return r.join('\t'); }).join('\n') : '';
        _pvClose();
        ST.page = Math.max(0, Math.ceil(ST.rows.length / VIEW) - 1); ST.cur = ST.rows.length - 1;
        _commit(true);
        var all = !M.bad.length; _note('Stored ' + n + ' row' + (n === 1 ? '' : 's') + '.' + (M.left.length ? ' Left out: ' + M.left.slice(0, 6).join('; ') + '.' : '') + _badText(M.bad), { undo: _undoOf({ added: added, gone: gone }) });
        var say = !all && ST.dlg ? ST.dlg.el.querySelector('.tl-dsay') : null; if (say) say.textContent += ' Correct ' + (M.bad.length === 1 ? 'it' : 'them') + ' here and press Read the table.';
        if (all) _dlgClose(); else if (ta && ta.focus && ST.dlg) ta.focus();
        return n;
    }
    function _onPaste(ev) {
        var t = ev && ev.target;
        if (!t || !t.classList || !t.classList.contains('tl-cell')) return;
        var cd = ev.clipboardData || G.clipboardData, text = cd && typeof cd.getData === 'function' ? cd.getData('text') : '';
        if (!text || !/[\t\n;]/.test(text)) return;   // one value: the browser's own paste
        if (ev.preventDefault) ev.preventDefault();
        // one cell of a spreadsheet: its text ends with a line break. It is typed into the cell, with everything a cell reads
        var one = text.replace(/[\r\n]+$/, ''); if (!/[\t\n;]/.test(one)) { if (t.tagName !== 'SELECT') { t.value = one.trim().replace(/^"(.*)"$/, '$1'); if (_entry(t) && t.select && _doc().activeElement === t) t.select(); } return; }
        // into the columns one sees; a block wider than what is left of them fits only the whole sheet, hidden columns included
        var cols = _vis(), all = _cols(ST.setup), k = t.getAttribute('data-k'), at = function (l) { return l.map(function (c) { return c.k; }).indexOf(k); }, c0 = at(cols), a0 = at(all), w = _splitBlock(text, true).reduce(function (m, l) { return Math.max(m, l.length); }, 0), r0 = +t.getAttribute('data-r');
        if (w > cols.length - c0 && w <= all.length - a0) { cols = all; c0 = a0; }
        ST.edit = null; _pasteBlock(text, r0, c0, false, cols, _names(cols.slice(c0, c0 + w))); if (!ST.pv) _focusCell(r0, k);
    }

    function _exportCsv() {
        var cols = _cols(ST.setup), sep = _dc() ? ';' : ',';
        var head = cols.map(function (c) { var u = _colUnit(c); return _csvCell(c.l + (u ? ' (' + u + ')' : '')); });
        var lines = [head.join(sep)];
        _real().forEach(function (r) {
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
        _dropDrafts(); var had = ST.rows.length, n = _readOwn(table);
        if (n === null) {      // another table: the heading map and its preview (6.1), nothing is stored before the press there
            if (!I || I.NOT_BUILT || typeof I.map !== 'function') { _note('Import uses the unified importer, which is not available in this build: paste the rows instead.'); return null; }
            var skip = 0; try { skip = I.detect(table).skipRows || 0; } catch (e) { skip = 0; }
            table = (table || []).slice(skip);
            if (table.length < 2 || !_isHeadLine(table[0].map(function (x) { return String(x == null ? '' : x).trim(); }), [], 0)) { _note('Import: no line of headings was found in the file. Write the headings with their units in the first line, for example "Time (h)" and "WHP (' + _ulab('pressureG', 'psig') + ')".'); return null; }
            var M = _headOpen(table, ST.rows.length, false, true);
            return { n: 0, how: 'preview', rows: M ? M.rows.length : 0, unmatched: M ? M.left.slice() : [] };
        }
        ST.page = Math.max(0, Math.ceil(ST.rows.length / VIEW) - 1); ST.cur = ST.rows.length - 1; if (ST.panes) ST.panes.open('readings');
        _commit(true); _toEnd(); _note('Imported ' + n + ' row' + (n === 1 ? '' : 's') + '.' + (UNMATCHED.length ? ' Columns not matched to the sheet (left out): ' + UNMATCHED.slice(0, 6).join(', ') + (UNMATCHED.length > 6 ? ', …' : '') + '.' : ''), n ? { undo: _undoOf({ added: ST.rows.slice(had) }) } : null);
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
        var H = G.WTS_historian; _dropDrafts();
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
            var place = _placer(times, null), clockOf = {}, added = [], anyMean = use.some(function (x) { return !x.w.c.pt; }), anyPt = pt.some(function (x) { return x.miss.length < grid.length; });
            var remark = anyMean ? 'historian (time-weighted mean' + (anyPt ? '; meters and choke at the row time' : '') + ')' : 'historian (reading at the row time)';
            times.forEach(function (tm) {
                var pl = place(tm), r = { t: pl.t, clock: pl.clock, remark: remark };
                clockOf[tm] = pl.clock;
                Object.keys(at[tm]).forEach(function (key) { _set(r, key, at[tm][key]); });
                ST.rows.push(r); added.push(r);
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
            ST.page = Math.max(0, Math.ceil(ST.rows.length / VIEW) - 1); ST.cur = ST.rows.length - 1;
            _commit(true);
            _note('Filled ' + times.length + ' row' + (times.length === 1 ? '' : 's') + ' from the historian.' + leftTxt + (said.length ? ' ' + said.join(' ') : ''), { undo: _undoOf({ added: added }) });
            if (!left.length) _dlgClose();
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
        var c = T.compute(_real(), ST.setup);      // a grey row is not on the sheet yet
        ST.last = c;
        var P = T.periods(c.rows, { setup: ST.setup }), Fd = T.validate(c.rows, ST.setup.tol, { fmt: FMT }), cu = T.cleanup(c.rows, ST.setup.criteria);
        G.WTS_state.testlog = { ok: c.ok, periods: P, findings: Fd, cleanup: cu, ts: Date.now() };
        if (ST.pick && !P.some(function (p) { return p.id === ST.pick; })) ST.pick = null;
        if (!$('tl_grid') || !ST.rows.length) _renderGrid();
        else {   // refresh the computed cells in place (keeps the focus in the grid)
            var d = _doc(), comp = _compOf();
            Array.prototype.slice.call(d.querySelectorAll('#tl_grid tr[data-r]')).forEach(function (tr) {
                Array.prototype.slice.call(tr.querySelectorAll('.tl-c')).forEach(function (td) { td.textContent = _comp(td.getAttribute('data-c'), comp[+tr.getAttribute('data-r')]); });
            });
            _count();
        }
        if (res) {
            var top = res.querySelector && res.querySelector('.tl-pwrap'), y = top ? top.scrollTop : 0; res.innerHTML = _resHtml(c, P, Fd, cu);
            if (y && res.querySelector('.tl-pwrap')) res.querySelector('.tl-pwrap').scrollTop = y;
            if (G.WTS_ui && G.WTS_ui.fold && res.querySelectorAll) Array.prototype.slice.call(res.querySelectorAll('.wts-fold')).forEach(function (s) { var m = s.getAttribute('data-sum'); G.WTS_ui.fold(s, { key: m === null ? 'testlog_method' : 'testlog_period', sum: function () { return m || ''; } }); });
            if (ST.panes) ST.panes.refresh();
        }
        _answers(); _marks(); _marksOf(G.WTS_state.testlog); _fit(); _seeP();
        _showMsg();
        try { var d2 = _doc(); if (d2 && typeof G.CustomEvent === 'function') d2.dispatchEvent(new G.CustomEvent('wts:testlog-changed', { detail: { wellId: _wellId(), periods: P.length, rows: ST.rows.length } })); } catch (e) { /* ignore */ }
    };
    function _resHtml(c, P, Fd, cu) {
        // nothing on the sheet: nothing was judged, so no ✓ and nothing to print
        if (!c.rows.length) return '<div class="rbox rp-skip" data-wts-pane="checks"><div class="tl-l">Nothing to check yet: the sheet has no readings.</div></div>' + _method();
        var h = '<div class="rbox tl-per" data-wts-pane="readings" data-help="readings"><div class="rbox-title" data-short="Flow periods">③ Flow periods and stabilised rates</div>', lf = '';
        if (!P.length) h += '<div class="info-bar">No flow period yet: no row has a time.</div>';
        else {
            var anyU = P.some(function (p) { return p.u95; });
            h += '<div class="tl-pwrap" style="max-width:100%;overflow-x:auto"><table class="dtable" id="tl_ptable" data-no-stack><thead><tr><th>Period</th><th>Kind</th><th>Start (h)</th><th>End (h)</th><th>Oil (' + _esc(_ulab('liquidRate', 'STB/d')) + ')</th><th>Gas (' + _esc(_ulab('gasRateSmall', 'Mscf/d')) +
                ')</th><th>Water (' + _esc(_ulab('liquidRate', 'bbl/d')) + ')</th><th>GOR (' + _esc(_ulab('gor', 'scf/STB')) + ')</th><th>Cum oil (' + _esc(_ulab('volume', 'bbl')) + ')</th><th>Cum gas (' + _esc(_ulab('gasVolume', 'MMscf')) + ')</th><th>Stable</th>' + (anyU ? '<th>±U95 oil (%)</th><th>±U95 gas (%)</th>' : '') + '</tr></thead><tbody>';
            P.forEach(function (p) {
                h += '<tr data-p="' + _esc(p.id) + '" tabindex="0" data-rp-nosnap title="Show this period above"><td>' + _esc(p.id) + '</td><td>' + _esc(p.kind) + '</td><td>' + _fmt(p.t0, 2) + '</td><td>' + _fmt(p.t1, 2) + '</td><td>' + _cmp(p.rates.oil_stbd, 'liquidRate', 1) + '</td><td>' + _cmp(p.rates.gas_mscfd, 'gasRateSmall', 1) +
                    '</td><td>' + _cmp(p.rates.water_bwpd, 'liquidRate', 1) + '</td><td>' + _cmp(p.gor_scf_stb, 'gor', 0) + '</td><td>' + _cmp(p.cum.oil_stb, 'volume', 1) + '</td><td>' + (_fin(p.cum.gas_mscf) ? _cmp(p.cum.gas_mscf / 1000, 'gasVolume', 4) : '—') +
                    '</td><td>' + (p.stable === null ? '—' : (p.stable ? '&#10003; yes' : '&#9888; no')) + '</td>' +
                    (anyU ? '<td>' + (p.u95 && _fin(p.u95.oil_pct) ? '±' + _fmt(p.u95.oil_pct, 2) : '—') + '</td><td>' + (p.u95 && _fin(p.u95.gas_pct) ? '±' + _fmt(p.u95.gas_pct, 2) : '—') + '</td>' : '') + '</tr>';
            });
            var all = P.length > 1 && G.WTS_testlog.wholeTest ? G.WTS_testlog.wholeTest(c.rows, { setup: ST.setup, of: P }) : null;
            if (all) h += '<tr class="tl-all"><td><b>Whole test</b></td><td></td><td>' + _fmt(all.t0, 2) + '</td><td>' + _fmt(all.t1, 2) + '</td><td></td><td></td><td></td><td></td><td>' + _cmp(all.cum.oil_stb, 'volume', 1) + '</td><td>' + (_fin(all.cum.gas_mscf) ? _cmp(all.cum.gas_mscf / 1000, 'gasVolume', 4) : '—') + '</td><td></td>' + (anyU ? '<td></td><td></td>' : '') + '</tr>';
            h += '</tbody></table></div>';
            if (all) h += _lostRow(all);
            // a period with more than one choke size, said at the periods; the periods change only with the button
            var mix = Fd.filter(function (f) { return f.code === 'CHOKE_MIX'; });
            mix.forEach(function (f) { h += '<div class="verdict-warn" style="color:var(--yellow)">⚠ ' + _esc(f.text) + '</div>'; });
            // 6.6: what makes a rate doubtful or keeps it away stands at the rates too
            Fd.filter(function (f) { return f.code === 'GAS_RANGE' || f.code === 'FACTOR' || f.code === 'METER_BACK'; }).forEach(function (f) { h += '<div class="verdict-warn" style="color:var(--yellow)">⚠ ' + _esc(f.text) + '</div>'; });
            if (mix.length || ST.ckUndo) h += '<div class="btn-row rp-skip">' + (mix.length ? '<button type="button" class="btn btn-secondary" id="tl_ck_split">Start a period at each choke change</button>' : '') +
                (ST.ckUndo ? '<button type="button" class="btn btn-secondary" id="tl_ck_undo">Undo the choke events</button>' : '') + '</div>';
            var lastFlow = P.filter(function (p) { return p.kind !== 'shutin'; }).pop();
            if (lastFlow) {
                lf = '<div class="rrow"><span class="rl">Last flow period</span><span class="rv">' + _esc(lastFlow.id) + '</span></div>' +
                    '<div class="rrow"><span class="rl">Oil rate</span><span class="rv">' + _uf(lastFlow.rates.oil_stbd, 'liquidRate', 1, 'STB/d') + '</span></div>' +
                    '<div class="rrow"><span class="rl">Gas rate</span><span class="rv">' + _uf(lastFlow.rates.gas_mscfd, 'gasRateSmall', 1, 'Mscf/d') + '</span></div>' +
                    '<div class="rrow"><span class="rl">Water rate</span><span class="rv">' + _uf(lastFlow.rates.water_bwpd, 'liquidRate', 1, 'bbl/d') + '</span></div>' +
                    '<div class="rrow"><span class="rl">GOR</span><span class="rv">' + _uf(lastFlow.gor_scf_stb, 'gor', 0, 'scf/STB') + '</span></div>' +
                    '<div class="rrow"><span class="rl">WGR</span><span class="rv">' + _uf(lastFlow.wgr_bbl_mmscf, 'cgr', 1, 'bbl/MMscf') + '</span></div>' +
                    '<div class="rrow"><span class="rl">CGR</span><span class="rv">' + _uf(lastFlow.cgr_bbl_mmscf, 'cgr', 1, 'bbl/MMscf') + '</span></div>';
                if (lastFlow.sepAtSample) lf += '<div class="rrow"><span class="rl">Separator at sample ' + _esc(lastFlow.sepAtSample.id || '') + '</span><span class="rv">' + _uf(lastFlow.sepAtSample.sep_psig, 'pressureG', 0, 'psig') + ', ' + _uf(lastFlow.sepAtSample.sep_F, 'temperature', 0, '°F') + '</span></div>';
                var eroAll = lastFlow.rows.map(function (i) { return c.rows[i] && c.rows[i].erosion; }).filter(Boolean), ero = eroAll.filter(function (e) { return e.ok; });
                var say = '';
                if (ero.length) {
                    var worst = ero.reduce(function (a, e) { return (e.E_mm_y > a.E_mm_y) ? e : a; }, ero[0]), vr = ero.reduce(function (a, e) { return Math.max(a, e.ratio); }, 0);
                    lf += '<div class="rrow"><span class="rl">Sand erosion (largest, Erosional Velocity engine)</span><span class="rv">' + _fmt(worst.E_mm_y, 3) + ' mm/y</span></div>' +
                        '<div class="rrow"><span class="rl">Flowline velocity / erosional velocity (largest)</span><span class="rv">' + _fmt(vr, 2) + '</span></div>';
                    if (ero.some(function (e) { return e.sandOk === false || e.velOk === false; })) say += '<div class="verdict-warn" style="color:var(--yellow)">⚠ Sand erosion above 0.1 mm/y or flowline velocity above the erosional velocity on a row of ' + _esc(lastFlow.id) + ' (Erosional Velocity page rules).</div>';
                }
                // 6.2: a check the engine refused is said, with its reason: rows and warning that only stay away would read as "no erosion"
                if (eroAll.length > ero.length) {
                    var pa = _patmSheet(), refused = eroAll.filter(function (e) { return !e.ok; });
                    var whyE = (pa >= 4 && pa <= 16) ? _esc((refused[0].errors || [])[0] || 'the Erosional Velocity engine refused the inputs') :
                        'the atmospheric pressure of the sheet, ' + _uf(pa, 'pressureA', 2, 'psia', 2) + ', must be between ' + _uf(4, 'pressureA', 2, 'psia', 2) + ' and ' + _uf(16, 'pressureA', 2, 'psia', 2);
                    say += '<div class="verdict-warn" style="color:var(--yellow)">⚠ Sand erosion not worked out on ' + refused.length + ' of ' + eroAll.length + ' row' + (eroAll.length === 1 ? '' : 's') + ' of ' + _esc(lastFlow.id) + ': ' + whyE.replace(/\.$/, '') + '.</div>';
                }
                // 6.6 (C2): sand entered, a flowline ID in Set-up and not one row with a rate the check could take: said, or it would read as "no erosion". The first rows of a period have no rate yet: nothing to say
                if (!eroAll.length && ST.setup.sand.id_in > 0 && lastFlow.rows.some(function (i) { var r = c.rows[i]; return r && r.rated && (r.sand_pptb > 0 || r.sand_lbd > 0); }))
                    say += '<div class="verdict-warn" style="color:var(--yellow)">⚠ Sand erosion not worked out on ' + _esc(lastFlow.id) + ': no row has sand, a gas rate, a liquid rate, a pressure and a temperature together.</div>';
                // the rows of the last flow period stand folded: the answers over the page hold the same numbers; in the report they are printed as before
                h += '<section class="wts-fold" data-sum="' + _esc('WGR ' + _uf(lastFlow.wgr_bbl_mmscf, 'cgr', 1, 'bbl/MMscf') + ' · CGR ' + _uf(lastFlow.cgr_bbl_mmscf, 'cgr', 1, 'bbl/MMscf')) + '"><button type="button" class="wts-fold-b"><span class="wts-fold-t">' + _esc(lastFlow.id) + ', the last flow period</span><span class="wts-fold-v"></span></button><div class="wts-fold-p"><div class="tl-rows">' + lf + '</div></div></section>' + say;
                var st = lastFlow.stability;
                if (lastFlow.stable === true) h += '<div class="verdict-ok" style="color:var(--green)">✓ ' + _esc(lastFlow.id) + ' is stable: the last ' + st.window_rows + ' rated rows are within ±' + _fmt(st.tol_pct, 1) + ' % of their mean (worst ' + _fmt(st.worst_pct, 2) + ' %, ' + _esc(st.channel) + ').</div>';
                else if (lastFlow.stable === false) h += '<div class="verdict-warn" style="color:var(--yellow)">⚠ ' + _esc(lastFlow.id) + ' is not yet stable: ' + _esc(st.channel) + ' varies ' + _fmt(st.worst_pct, 2) + ' % from its mean on the last ' + st.window_rows + ' rated rows (tolerance ±' + _fmt(st.tol_pct, 1) + ' %).</div>';
                else h += '<div class="verdict-warn" style="color:var(--yellow)">⚠ ' + _esc(lastFlow.id) + ': fewer than ' + st.window_rows + ' rated rows after the period start — no stability verdict yet.</div>';
            }
        }
        h += '</div>';
        // ④ clean-up
        h += '<div class="tl-two" data-wts-pane="checks"><div class="rbox tl-cu"><div class="rbox-title" data-short="Clean-up (your criteria, not a standard)">④ Clean-up advisory (your criteria — not a standard)</div>';
        if (!cu.items.length) h += '<div class="tl-l">No criteria are set, so clean-up is not judged. They stand in Set-up.</div>';
        else {
            cu.items.forEach(function (it) {
                if (it.key === 'sand' && _metric()) it = { label: it.label.replace('lb/1000 bbl', _ulab('sandLiquid')), pass: it.pass, value: _toDisp(it.value, 'sandLiquid'), limit: _toDisp(it.limit, 'sandLiquid') };
                h += '<div class="rrow"><span class="rl">' + _esc(it.label) + '</span><span class="rv">' + (it.pass === null ? '— not enough rows' : (it.pass ? '✓ ' : '⚠ ') + (_fin(it.value) ? _fmt(it.value, 2) : _esc(it.value)) + ' (criterion ' + (_fin(it.limit) ? _fmt(it.limit, 2) : _esc(it.limit)) + ')') + '</span></div>'; });
            h += cu.advisory === 'complete' ? '<div style="color:var(--green)">✓ Clean-up complete against your criteria (advice, not a standard).</div>' : '<div style="color:var(--yellow)">⚠ Clean-up not yet complete against your criteria (advice, not a standard).</div>';
        }
        h += '</div>';
        // ⑤ checks
        h += '<div class="rbox"><div class="rbox-title" data-short="Data checks">⑤ Data checks</div>';
        if (!Fd.length) h += (c.warnings || []).some(_newWarn) || (c.errors || []).length ? '' : '<div style="color:var(--green)">✓ No data-check findings.</div>';
        else {
            h += '<div class="tl-fwrap" style="max-width:100%;overflow-x:auto"><table class="dtable" id="tl_ftable" data-no-stack><thead><tr><th>Check</th><th>Rows</th><th>Finding</th></tr></thead><tbody>';
            Fd.forEach(function (f) { h += '<tr><td>' + (f.severity === 'warn' ? '⚠ ' : 'ⓘ ') + '<span data-word="' + _esc(WORD[f.code] || f.code) + '">' + _esc(f.code) + '</span></td><td class="tl-rowsof">' + f.rows.slice(0, 12).map(function (x) { return '<span class="tl-go" role="link" tabindex="0" data-go="' + (x + 1) + '" title="Go to this row">' + (x + 1) + '</span>'; }).join(', ') + (f.rows.length > 12 ? '<span class="tl-more"> …</span>' : '') + '</td><td>' + _finding(f) + '</td></tr>'; });
            h += '</tbody></table></div>';
        }
        (c.warnings || []).filter(_newWarn).slice(0, 5).forEach(function (w) { h += '<div style="color:var(--yellow);margin-top:4px">⚠ ' + _esc(w.msg) + '</div>'; });
        (c.errors || []).forEach(function (e) { h += '<div class="val-error">' + _esc(e) + '</div>'; });
        return h + '</div></div>' + _readingsBox() + _method();
    }
    // 6.6: what flowed between two periods stands in none of them; said under the periods with its volumes (engine: wholeTest)
    function _lostText(a) {
        var g = a.gaps, L = a.lost, h = Math.max(a.h, g.reduce(function (m, x) { return m + x.h; }, 0)), v = []; if (!(h > 0.005)) return null;
        if (_fin(L.oil_stb)) v.push(_uf(L.oil_stb, 'volume', 1, 'STB') + ' oil'); if (_fin(L.water_bbl)) v.push(_uf(L.water_bbl, 'volume', 1, 'bbl') + ' water'); if (_fin(L.gas_mscf)) v.push(_uf(L.gas_mscf / 1000, 'gasVolume', 4, 'MMscf', 3) + ' gas');
        return ['In no period: ' + _fmt(h, 2) + ' h ' + (g.length === 1 ? 'between ' + g[0].from + ' and ' + g[0].to : 'between the periods'), v.length ? v.join(' · ') : 'no rate on the row that opens the next period'];
    }
    function _lostRow(a) { var x = _lostText(a); return x ? '<div class="rrow tl-lost"><span class="rl">' + _esc(x[0]) + '</span><span class="rv">' + _esc(x[1]) + '</span></div>' : ''; }
    // 6.6: the readings for the report: the columns that stand on the sheet and hold a value, the worked-out rates, the last REPN rows. Out of sight on the page
    var REPN = 60;
    // → { head, rows, note } | { note } | null (no reading)
    function _readingsOf() {
        var R = [], num = _numbers(), comp = _compOf(), n;
        (ST.rows || []).forEach(function (r, i) { if (num[i] !== null) R.push({ r: r, n: num[i], c: comp[i] }); }); n = R.length; if (!n) return null;
        if (_view().rep === false) return { note: 'The ' + _many(n) + ' of the sheet ' + (n === 1 ? 'is' : 'are') + ' not in this report: Readings in the report is switched off (More).' };
        R = R.slice(-REPN); var cols = _vis().filter(function (c) { return R.some(function (x) { var v = _get(x.r, c.k); return v !== undefined && v !== null && v !== ''; }); }), cs = COMP.filter(function (x) { return R.some(function (y) { return _comp(x[0], y.c) !== '—'; }); });
        var th = function (l, u) { return l + (u ? ' (' + u + ')' : ''); };
        return { head: ['Row'].concat(cols.map(function (c) { return th(c.l, _colUnit(c)); }), cs.map(function (x) { return th(x[1], _ulab(x[2], x[3])); })), rows: R.map(function (x) {
            return [String(x.n)].concat(cols.map(function (c) { var v = _get(x.r, c.k); return c.type ? String(v == null ? '' : v) : _cellShow(v, c); }), cs.map(function (y) { return _comp(y[0], x.c); }));
        }), note: n > REPN ? 'The last ' + REPN + ' of ' + n + ' readings. All of them: More, Readings as .csv.' : '' };
    }
    function _readingsBox() {
        var m = _readingsOf(), row = function (l, t) { return '<tr>' + l.map(function (x) { return '<' + t + '>' + _esc(x) + '</' + t + '>'; }).join('') + '</tr>'; }; if (!m) return '';
        return '<div class="rbox wts-pane-off" inert aria-hidden="true"><div class="rbox-title">Readings</div>' + (m.head ? '<table class="dtable"><thead>' + row(m.head, 'th') + '</thead><tbody>' + m.rows.map(function (r) { return row(r, 'td'); }).join('') + '</tbody></table>' : '') + (m.note ? '<div><b>Notes</b> ' + _esc(m.note) + '</div>' : '') + '</div>';
    }
    // the job reports (host) ask for the same table and for the whole test also while the page is closed: the stored sheet stands in for a moment
    function _asPage(f) {
        if (_mounted()) return f(); var K = ['rows', 'setup', 'view', 'seen', 'last', 'fresh', 'typed'], was = K.map(function (k) { return ST[k]; }), T = G.WTS_testlog, s = G.WTS_testlog_store.load();
        try { ST.rows = s.rows; ST.setup = s.setup; ST.view = _viewLoad(); ST.seen = {}; ST.fresh = []; ST.typed = []; ST.last = T.compute(s.rows, s.setup); return f(); } catch (e) { return null; } finally { K.forEach(function (k, i) { ST[k] = was[i]; }); }
    }
    G.WTS_testlog_store.readings = function () { return _asPage(_readingsOf); };
    // 6.6: the last complete readings as other pages take them (Field units): the gas row with differential, static pressure and temperature; the last two readings of
    // the oil meter with the minutes between them; the set-up they are worked out with. A sheet that holds rates has no such readings
    G.WTS_testlog_store.last = function () {
        return _asPage(function () {
            var R = _real(), S = ST.setup, o = { patm: _patmSheet() }, i, k, r, g, a, b;
            if (S.gas.mode === 'orifice') {
                for (i = R.length - 1; i >= 0 && !o.gas; i--) { g = R[i].gas; if (g && _fin(g.hw_inH2O) && _fin(g.ps_psig) && _fin(g.tf_F)) o.gas = { t: R[i].t, hw: g.hw_inH2O, ps: g.ps_psig, tf: g.tf_F }; }
                o.set = { D: S.gas.D_in, d: S.gas.d_in, sg: S.gas.sg, co2: S.gas.co2_pct || 0, h2s: S.gas.h2s_pct || 0, n2: S.gas.n2_pct || 0, mu: S.gas.mu_cp > 0 ? S.gas.mu_cp : 0.012, k: S.gas.k > 1 ? S.gas.k : 1.3, pc: S.gas.pc === 'sutton' ? 'sutton' : 'standing' }; k = G.WTS_testlog.aga3Input({}, S); o.set.TbF = k.TbF; o.set.Pb = k.Pb;
            }
            if (S.oil.mode === 'meter') for (i = R.length - 1; i > 0 && !o.oil; i--) {
                r = R[i]; b = r.oil && _fin(r.oil.m1_bbl) && _fin(r.t); if (!b) continue; for (k = i - 1; k >= 0 && !a; k--) if (R[k].oil && _fin(R[k].oil.m1_bbl) && _fin(R[k].t)) a = R[k];
                if (a && r.t > a.t && r.oil.m1_bbl >= a.oil.m1_bbl) o.oil = { t: r.t, m0: a.oil.m1_bbl, m1: r.oil.m1_bbl, min: Math.round((r.t - a.t) * 6e5) / 1e4, bsw: _fin(r.bsw_pct) ? r.bsw_pct : null, mf: S.oil.mf, shrink: S.oil.shrink, api: S.oil.api_obs, th: S.oil.t_hyd_F, tline: S.oil.t_line_F }; else break;
            }
            // the shut-in wellhead pressure: the highest of the last shut-in period
            var c = ST.last && G.WTS_testlog.periods(ST.last.rows, { setup: S }).filter(function (p) { return p.kind === 'shutin'; }).pop(), w = c ? c.rows.map(function (j) { return ST.last.rows[j].whp_psig; }).filter(_fin) : []; if (w.length) o.pws = Math.max.apply(null, w);
            return o;
        });
    };
    G.WTS_testlog_store.whole = function () { return _asPage(function () { var T = G.WTS_testlog, a = T.wholeTest(ST.last ? ST.last.rows : [], { setup: ST.setup }); return a.periods > 1 ? { t0: a.t0, t1: a.t1, cum: a.cum, lost: _lostText(a) } : null; }); };
    // on the screen a finding names the reading and not its key; the report keeps the words of the engine
    function _finding(f) {
        var x = String(f.text), n = f.code === 'RANGE' && f.field ? NAME[f.field] || { oil_stbd: 'Oil rate', gas_mscfd: 'Gas rate', water_bwpd: 'Water rate', dsc_F: 'Temperature downstream of the choke' }[f.field] : null, y = n ? x.split('Value of ' + f.field).join(n) : f.code === 'FROZEN' && f.field === 'sep_psig' ? x.replace(/check the gauge\.$/, 'check the gauge. A steady controller does this too.') : x;
        return y === x ? _esc(x) : '<span data-word="' + _esc(y) + '">' + _esc(x) + '</span>';
    }
    function _newWarn(w) { return w.code !== 'METER_BACK'; }      // 6.6: the check of that name says it with its rows
    // the checks by their name on the screen; the report and the exports keep the code
    var WORD = { NO_TIME: 'No time', TIME_GAP: 'Time gap', FROZEN: 'Frozen value', DUAL_GAUGE: 'Two gauges', CLOCK: 'Clock', MASS: 'Water balance', CHOKE_RATE: 'Rate for the choke', CHOKE_MIX: 'Choke sizes', RANGE: 'Out of range', GAS_RANGE: 'Gas rate in doubt', FACTOR: 'Factor out of limits', METER_BACK: 'Meter ran backwards', CUM_GAP: 'Hours without a rate', INTERVAL_SPANS: 'Volume over a change' };
    function _method() {
        return '<section class="wts-fold" data-wts-pane="checks"><button type="button" class="wts-fold-b"><span class="wts-fold-t">Method and limits</span><span class="wts-fold-v"></span></button><div class="wts-fold-p"><div class="info-bar"><b>Notes</b> Oil: (m1 − m0) × meter factor × CTL (API MPMS 11.1 Table 6A, as the Oil &amp; Gas Rate page) × (1 − BS&amp;W) × shrinkage × 1440 / interval. Gas: the AGA-3 engine of the AGA-3 page (flange taps). ' +
            'Cumulatives: a rate from two meter readings counts from the earlier reading, a typed or orifice rate from the previous row; no hour is counted twice, the row that opens a period adds no volume, ' +
            'and hours without a rate are left out and named under ⑤. A period is stable when its last rated rows are within the tolerance of their mean — your criteria, not a standard. ' +
            'The rate-vs-bean check uses the Choke Performance engine and is provisional — not verified against a published example. Shut-in periods have no stability verdict. ' +
            'Sand erosion (with a flowline ID): the Erosional Velocity page engine at the downstream-of-choke (else separator) pressure and temperature and the atmospheric pressure of this sheet, liquid SG 0.85, Z 0.9, 250 µm sand, bend R/D 1.5, continuous service — its page defaults. ' +
            'U95 (when shown): screening estimate — input uncertainties are your judgement (provisional).</div></div></section>';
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
        hooks: { silent: true, after: function () { if ($('tl_root')) { ST.rows = _rowsLoad(); ST.view = _viewLoad(); G.calcTestLog(); _renderGrid(); _histBoxes(); _gates(); _folds(); if (ST.panes && !ST.shown) ST.panes.open(ST.rows.length ? 'readings' : 'setup'); } } },
        find: _find,
        render: render
    };
    // the fields of the two boxes for the search of the header: they stand on no tab, a press opens their box
    function _find() {
        var go = function (n, id) { return function () { if (!ST.dlg || ST.dlg.n !== n) _dlgOpen(n); var e = $(id), P = G.WTS_panes; if (e && P && P.reveal) P.reveal(e, { focus: true, ring: true }); else if (e && e.focus) e.focus(); }; }, H = G.WTS_historian, out = [];
        if (!$('tl_root') || ST.dlg) return out; out.push({ id: 'tl_paste', label: 'Rows to paste · Paste a table', names: ['Paste a table', 'Rows to paste'], run: go('paste', 'tl_paste') });
        if (!H || typeof H.query !== 'function') return out;
        return out.concat([['tl_h_from', 'From'], ['tl_h_to', 'To'], ['tl_h_step', 'Row every']].concat(HCH.filter(_histOn).map(function (c) { return [c.id, c.l + ' tag']; })).map(function (x) { return { id: x[0], label: x[1] + ' · Rows from the historian', names: [x[1], x[1] + ' historian'], run: go('hist', x[0]) }; }));
    }
    function _status0() {
        var s = G.WTS_state && G.WTS_state.testlog, rows = Array.isArray(ST.rows) ? _real() : _rowsLoad();
        if (!rows.length) return { state: 'empty', at: null, text: 'No readings yet', next: null };
        if (!s || !Array.isArray(s.periods)) return { state: 'inputs', at: null, text: rows.length + ' readings', next: null };
        var at = s.ts ? new Date(s.ts).toISOString() : null, warn = (s.findings || []).some(function (f) { return f.severity === 'warn'; });
        var txt = (s.periods.length + ' period' + (s.periods.length === 1 ? '' : 's') + ', ' + rows.length + ' readings' + (warn ? ', data checks to review' : '')).slice(0, 80);
        return { state: warn ? 'warn' : 'result', at: at, text: txt, next: s.periods.length ? { route: 'prism', label: 'Send the periods to PRiSM' } : null };
    }
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('wts:unit-system-changed', function () { if ($('tl_root') && Array.isArray(ST.rows)) { ST.edit = null; G.calcTestLog(); _renderGrid(); } });
        // the name of a column pressed in the help: its cell in the row used last gets the id, so the panel finds it and rings it
        document.addEventListener('click', function (ev) {
            var b = ev.target && ev.target.closest ? ev.target.closest('[data-help-field^="tl_r_"]') : null; if (!b || !$('tl_root') || !Array.isArray(ST.rows)) return;
            var id = b.getAttribute('data-help-field'), c = _vis().filter(function (x) { return 'tl_r_' + x.k.replace('.', '_') === id; })[0], q = c ? '#tl_grid .tl-cell[data-k="' + c.k + '"]' : '', e = c ? document.querySelector(q + '[data-r="' + ST.at + '"]') || document.querySelector(q) : null; if (e) _named(e, c);
        }, true);
        // the page is left: a grey row goes, what was typed in it is on the sheet already
        document.addEventListener('wts:page-leave', function (ev) { var a = document.activeElement; if (_mounted() && (_isCell(a) || (a && a.closest && a.closest('#tc_root')))) a.blur(); if (ST.no && ST.no.press === PRESS && _mounted() && ev && ev.detail && ev.detail.left) ev.detail.left.push(ST.no.say); ST.no = null; if (_mounted()) _dropDrafts(); });
        ['pointerdown', 'keydown'].forEach(function (t) { document.addEventListener(t, function () { PRESS++; }, true); });
        // the browser goes or the app falls asleep with a cell still open: what stands in it and can be counts
        var keep = function () { var E = ST.edit, t = E && E.el, c = t && _colOf(t.getAttribute('data-k')); if (!t || !c || !_mounted() || t.value === E.text || _readCell(c, t.value).why) return; _entry(t); };
        if (G.addEventListener) G.addEventListener('pagehide', keep); document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') keep(); });
        // 6.2: a change of the site atmospheric pressure (Settings) works the open sheet out again: orifice gas and sand check follow it when the
        // sheet has no pressure of its own. A sheet the Quick Report has captured is captured again, so that both say the same.
        document.addEventListener('wts:site-patm-changed', function () {
            if (!$('tl_root') || !Array.isArray(ST.rows)) return;
            G.calcTestLog();
            try { if (typeof G.WTS_snapshotNow === 'function' && (JSON.parse(G.localStorage.getItem('wts_report_snapshots') || '{}') || {}).testlog) G.WTS_snapshotNow(); } catch (e) { /* the page is right; the capture follows with the next click */ }
        });
        document.addEventListener('wts:number-format-changed', function () { if ($('tl_root') && Array.isArray(ST.rows)) { ST.edit = null; _renderGrid(); _answers(); } });
        // another well or project: the rows are read again from storage on the next calc / store read
        ['wts:project-loaded', 'wts:project-new', 'wts:well-changed'].forEach(function (t) { document.addEventListener(t, function (ev) { if (t !== 'wts:well-changed' && !(ev && ev.detail && ev.detail.source === 'well')) { CLRM = {}; try { G.sessionStorage.removeItem(CLR); } catch (e) { /* none */ } } ST.rows = $('tl_root') ? _rowsLoad() : null; ST.view = null; ST.seen = {}; ST.fresh = []; ST.typed = []; ST.edit = null; ST.at = null; ST.cur = null; ST.pick = null; ST.seenP = null; ST.sc = 1e9; ST.ckUndo = null; _pvClose(); ST.histAsk = null; ST.last = null; ST.setup = null; if (G.WTS_state) G.WTS_state.testlog = null; }); });
    }
    // test hook
    G.WTS_testlog_page = { add: _add, refused: _refused, justRefused: function () { return !!(ST.no && ST.no.press === PRESS); }, cleared: _clrGet, back: _back, visible: function () { return _vis().map(function (c) { return c.k; }); }, read: function (k, text) { return _readCell(_colOf(k), text); }, state: function () { return ST; }, paste: function (text, row, col) { return _pasteBlock(text, row == null ? ST.rows.length : row, col || 0); }, csv: function () { return _exportCsv(); }, imported: function (res) { var n = _addImported(res); _commit(true); return n; }, importText: function (text) { return _importText(text); }, cols: function () { return _cols(ST.setup || _setupDom()); } };
    if (Array.isArray(G.__V5_STUBS)) { var ix = G.__V5_STUBS.indexOf('testlog page'); if (ix !== -1) G.__V5_STUBS.splice(ix, 1); }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var e = G.WTS_calcRegistry && G.WTS_calcRegistry.testlog;
    var ok = !!e && e.key === 'testlog' && typeof e.render === 'function' && typeof G.calcTestLog === 'function';
    if (!ok && typeof console !== 'undefined') console.error('[testlog page self-test] registry entry or calcTestLog missing');
})();
