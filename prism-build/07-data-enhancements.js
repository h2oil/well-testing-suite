// =============================================================================
// PRiSM — Layer 07 — Data Tab Enhancements (step ① Data)
// -----------------------------------------------------------------------------
// The normal Tab 1 renderer (the foundation's basic Data tab is only the
// fallback). PRiSM_renderTab(1) in 01-foundation calls
// window.PRiSM_renderDataTabEnhanced directly — no setTab wrapping, no polling.
//
//   1. Loader         — CSV / TSV / TXT / DAT / ASC / XLSX / XLS (XLSX via
//                       SheetJS lazy-loaded from CDN on first use), paste, and
//                       "Try demo data". Reading the data also makes it the
//                       active dataset (no separate "use this data" step).
//   2. Column mapper  — header words first (rate headers before any
//                       shape-based pressure guess), data shape second; per-
//                       column role picker; settings cached per header shape.
//   3. Units          — time → hours (canonical), pressure → psia, liquid
//                       rate → STB/d, gas rate → Mscf/d; units inferred from
//                       headers / date columns; psig and barg offsets.
//   4. Cleanup        — MAD / Hampel outlier masks, moving average,
//                       decimation (Nth / log-spaced / time-bin), time clip.
//   5. Preview        — role-labelled table + summary (N, range, Δt, gaps,
//                       rate periods).
//
// Dataset produced (window.PRiSM_dataset):
//   { t:[h], p:[psia]|null, q:[STB/d | Mscf/d]|null,
//     phases?:{oil,gas,water}, period?:[…], name, source,
//     timeUnit:'h', timeUnitOriginal, rateUnit, ratePhase }
// Rate-only files ({t,q}, p = null) are accepted and offer rate-only
// (decline) analysis.
//
// Exports: PRiSM_renderDataTabEnhanced, PRiSM_doParseData (= commit),
//   PRiSM_doUseData, PRiSM_loadFile(file) → Promise<dataset|null>,
//   PRiSM_datasetFromText(text, meta), PRiSM_parseTextEnhanced,
//   PRiSM_autoMapColumns, PRiSM_inferColumnUnits, PRiSM_convert*,
//   PRiSM_filter*, PRiSM_decimate*, PRiSM_loadXLSX, PRiSM_parseWorkbook.
// Events: 'prism:dataset-loaded' (through window.PRiSM_commitDataset),
//   'prism:dataset-cleared' on Clear.
//
// Persistence: 'wts_prism' (textarea, loadInputs/saveInputs pattern),
// 'wts_prism_mapping_<hash>' (mapping + units + rate phase + cleanup per
// header shape), 'wts_prism_units' (display name of the loaded text).
// =============================================================================

(function () {
    'use strict';
    // Smallest / largest element of an array or typed array by a loop: the same result as Math.min.apply /
    // Math.max.apply (NaN if any element is NaN, ±Infinity when empty) without the engine's argument-count limit,
    // which throws "Maximum call stack size exceeded" above ≈ 125,000 elements (4.6.2: large gauge files).
    function _aMin(a) { var m = Infinity; if (!a) return m; for (var i = 0, n = a.length; i < n; i++) { var v = +a[i]; if (v !== v) return NaN; if (v < m) m = v; } return m; }
    function _aMax(a) { var m = -Infinity; if (!a) return m; for (var i = 0, n = a.length; i < n; i++) { var v = +a[i]; if (v !== v) return NaN; if (v > m) m = v; } return m; }

    // -----------------------------------------------------------------------
    // SAFE ACCESSORS — tiny shims so the self-test can run outside the host
    // page (node) without crashing on missing globals.
    // -----------------------------------------------------------------------
    var _hasDoc = (typeof document !== 'undefined');
    var _hasWin = (typeof window !== 'undefined');
    var W = _hasWin ? window : (typeof globalThis !== 'undefined' ? globalThis : {});
    var _byId = function (id) {
        if (typeof $ === 'function') return $(id);
        if (_hasDoc) return document.getElementById(id);
        return null;
    };
    var _fmt = function (n, dp) {
        if (typeof fmt === 'function') return fmt(n, dp);
        if (n == null || isNaN(n)) return '—';
        return Number(n).toFixed(dp == null ? 4 : dp);
    };
    var _save = function (key, ids) {
        if (typeof saveInputs === 'function') return saveInputs(key, ids);
    };
    var _load = function (key, ids) {
        if (typeof loadInputs === 'function') return loadInputs(key, ids);
    };
    var _ls = function () {
        try { return (typeof localStorage !== 'undefined') ? localStorage : null; } catch (e) { return null; }
    };

    // Canonical role names. Order drives the column-mapper dropdown; the
    // first entry "" means "ignore this column".
    var ROLES = [
        { v: '',        label: '— ignore —' },
        { v: 'time',    label: 'Time' },
        { v: 'pressure',label: 'Pressure' },
        { v: 'rate',    label: 'Rate' },
        { v: 'rate_o',  label: 'Oil rate' },
        { v: 'rate_g',  label: 'Gas rate' },
        { v: 'rate_w',  label: 'Water rate' },
        { v: 'period',  label: 'Period marker' },
        // extra channels (DFIT and other special tests): ds.pSurf, ds.pAnn, ds.T, ds.qFb
        { v: 'pressure_surf', label: 'Surface pressure' },
        { v: 'pressure_ann',  label: 'Annulus pressure' },
        { v: 'temp',          label: 'Temperature' },
        { v: 'rate_fb',       label: 'Flowback rate' }
    ];
    var ROLE_LABELS = {
        time: 'Time (h)', pressure: 'Pressure (psia)', rate: 'Rate (STB/d)',
        rate_o: 'Oil (STB/d)', rate_g: 'Gas (Mscf/d)', rate_w: 'Water (STB/d)',
        period: 'Period',
        pressure_surf: 'Surface pressure (psia)', pressure_ann: 'Annulus pressure (psia)',
        temp: 'Temperature (°F)', rate_fb: 'Flowback rate (STB/d)'
    };
    // Extra channel roles → dataset field. A header that is the role name,
    // optionally followed by _<unit> (e.g. pressure_surf_psia, rate_fb_bbl/min,
    // temp_F), is recognised on re-parse, so CSV written with role headers
    // round-trips.
    var EXTRA_CHANNELS = { pressure_surf: 'pSurf', pressure_ann: 'pAnn', temp: 'T', rate_fb: 'qFb' };
    var RE_ROLE_HEADER = /^\s*(pressure_surf|pressure_ann|rate_fb|temp)(?:_[A-Za-z0-9\/.%°]+)*\s*(?:[\(\[][^\)\]]*[\)\]])?\s*$/;

    // Canonical units: hours, psia, STB/d (liquid), Mscf/d (gas).
    var TIME_UNITS = [
        { v: 'h',    label: 'hours',   factor: 1 },
        { v: 's',    label: 'seconds', factor: 1 / 3600 },
        { v: 'min',  label: 'minutes', factor: 1 / 60 },
        { v: 'd',    label: 'days',    factor: 24 },
        { v: 'date', label: 'date and time', factor: null } // special-cased
    ];
    var PRESSURE_UNITS = [
        { v: 'psi',  label: 'psia',   factor: 1,           offset: 0 },
        { v: 'psig', label: 'psig',   factor: 1,           offset: 14.696 },
        { v: 'bar',  label: 'bar(a)', factor: 14.5037738,  offset: 0 },
        { v: 'barg', label: 'barg',   factor: 14.5037738,  offset: 14.696 },
        { v: 'kPa',  label: 'kPa(a)', factor: 0.145037738, offset: 0 },
        { v: 'MPa',  label: 'MPa(a)', factor: 145.037738,  offset: 0 },
        { v: 'atm',  label: 'atm',    factor: 14.6959488,  offset: 0 },
        // 6.1: exact factors (kgf/cm² = 98.0665 kPa, mbar = 0.1 kPa, psi = 6.894757293168 kPa); the gauge twins of kPa and MPa
        { v: 'kPag',    label: 'kPa(g)',    factor: 0.145037738,             offset: 14.696 },
        { v: 'MPag',    label: 'MPa(g)',    factor: 145.037738,              offset: 14.696 },
        { v: 'kg/cm2',  label: 'kg/cm²(a)', factor: 98.0665 / 6.894757293168, offset: 0 },
        { v: 'kg/cm2g', label: 'kg/cm²(g)', factor: 98.0665 / 6.894757293168, offset: 14.696 },
        { v: 'mbar',    label: 'mbar(a)',   factor: 0.1 / 6.894757293168,     offset: 0 },
        { v: 'mbarg',   label: 'mbar(g)',   factor: 0.1 / 6.894757293168,     offset: 14.696 }
    ];
    var GAUGE_TWIN = { psi: 'psig', bar: 'barg', kPa: 'kPag', MPa: 'MPag', 'kg/cm2': 'kg/cm2g', mbar: 'mbarg' };
    var RATE_UNITS_LIQ = [
        { v: 'bbl/d', label: 'STB/d', factor: 1 },
        { v: 'stb/d', label: 'STB/d', factor: 1, same: 'bbl/d' },     // the same unit under the other spelling: read and stored, listed once
        { v: 'm3/d',  label: 'm³/d',          factor: 6.28981077 },
        { v: 'L/min', label: 'L/min',         factor: 1440 * 0.00628981077 },  // 9.0573 bbl/d
        { v: 'bbl/min', label: 'bbl/min',     factor: 1440 },
        { v: 'bbl/h', label: 'bbl/h',         factor: 24 },
        { v: 'm3/h',  label: 'm³/h',          factor: 24 * 6.28981077 }
    ];
    var RATE_UNITS_GAS = [
        { v: 'Mscf/d', label: 'Mscf/d',  factor: 1 },
        { v: 'MMscfd', label: 'MMscf/d', factor: 1000 },
        { v: 'scf/d',  label: 'scf/d',   factor: 1e-3 },
        { v: 'm3/d',   label: 'm³/d',    factor: 0.0353146667 },
        { v: 'e3m3/d', label: '10³ m³/d', factor: 35.3146667 },
        { v: 'm3/h',   label: 'm³/h',    factor: 24 * 0.0353146667 }
    ];
    var TEMP_UNITS = [
        { v: 'F', label: '°F', factor: 1, offset: 0 }, { v: 'C', label: '°C', factor: 1.8, offset: 32 },
        { v: 'K', label: 'K', factor: 1.8, offset: 32 - 273.15 * 1.8 }, { v: 'R', label: '°R', factor: 1, offset: -459.67 }
    ];
    // unit key of the state → [its list, the family of the import unit table, label]
    var UNIT_KEYS = {
        time: [TIME_UNITS, 'time', 'Time'], pressure: [PRESSURE_UNITS, 'pressure', 'Pressure'], rate: [RATE_UNITS_LIQ, 'liquidRate', 'Rate (liquid)'], rate_g: [RATE_UNITS_GAS, 'gasRate', 'Rate (gas)'],
        pressure_surf: [PRESSURE_UNITS, 'pressure', 'Surface pressure'], pressure_ann: [PRESSURE_UNITS, 'pressure', 'Annulus pressure'], rate_fb: [RATE_UNITS_LIQ, 'liquidRate', 'Flowback rate'], temp: [TEMP_UNITS, 'temperature', 'Temperature']
    };
    var DEFAULT_UNITS = { time: 'h', pressure: 'psi', rate: 'bbl/d', rate_g: 'Mscf/d' };
    var DEFAULT_CLEANUP = { filter: 'none', decim: 'none', decimN: 5, decimTarget: 200, decimBinMin: 5, tStart: '', tEnd: '' };


    // =======================================================================
    // SECTION 1 — TEXT PARSER (CSV / TSV / DAT / ASC / TXT)
    // =======================================================================
    // Returns { rows: [[numbers…], …], headers: [strings] | null, sep,
    //           dateCols: [bool per column] | null, errors: [...] }.
    //   • strips comment lines starting with #, *, !, //, ;;
    //   • respects double-quoted fields with embedded separators
    //   • keeps "(unit)" / "[unit]" header annotations for unit inference
    //   • date/time stamp columns → ms (UTC); clock columns (hh:mm[:ss]) →
    //     decimal hours with midnight roll-over
    // =======================================================================

    var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    var RE_DATE_ISO = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(.*)$/;
    var RE_DATE_DMY = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})(.*)$/;
    var RE_DATE_MON = /^(\d{1,2})[-\s]?([A-Za-z]{3})[A-Za-z]*[-\s,]*(\d{2,4})(.*)$/;
    var RE_CLOCK = /^(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?$/;

    function _unquote(s) {
        var t = String(s == null ? '' : s).trim();
        if (t.length > 1 && t.charAt(0) === '"' && t.charAt(t.length - 1) === '"') t = t.slice(1, -1).trim();
        return t;
    }

    function _looksDate(s) {
        var t = _unquote(s);
        return RE_DATE_ISO.test(t) || RE_DATE_DMY.test(t) || (RE_DATE_MON.test(t) && !!MONTHS[(t.match(RE_DATE_MON)[2] || '').toLowerCase()]);
    }

    // Date/time cell → ms since epoch (UTC, so no daylight-saving jumps).
    function _parseDateCell(s, dayFirst) {
        var t = _unquote(s);
        var m, y, mo, d, rest = '';
        if ((m = t.match(RE_DATE_ISO))) { y = +m[1]; mo = +m[2]; d = +m[3]; rest = m[4]; }
        else if ((m = t.match(RE_DATE_DMY))) {
            var a = +m[1], b = +m[2];
            y = +m[3]; if (y < 100) y += 2000;
            if (dayFirst) { d = a; mo = b; } else { mo = a; d = b; }
            rest = m[4];
        } else if ((m = t.match(RE_DATE_MON))) {
            mo = MONTHS[m[2].toLowerCase()];
            if (!mo) return NaN;
            d = +m[1]; y = +m[3]; if (y < 100) y += 2000; rest = m[4];
        } else return NaN;
        if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return NaN;
        var hh = 0, mi = 0, ss = 0;
        var tm = rest.match(/^[T\s,]+(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s*(am|pm)?/i);
        if (tm) {
            hh = +tm[1]; mi = +tm[2]; ss = tm[3] ? +tm[3] : 0;
            if (tm[4]) {
                var pm = /pm/i.test(tm[4]);
                if (pm && hh < 12) hh += 12;
                if (!pm && hh === 12) hh = 0;
            }
        } else if (rest.trim() && !/^\s*(Z|[+-]\d{2}:?\d{2})?\s*$/i.test(rest)) {
            return NaN;
        }
        return Date.UTC(y, mo - 1, d, hh, mi, 0) + ss * 1000;
    }

    // Classify each column from its first data cells: 'date' | 'clock' | 'num'.
    function _columnKinds(cellRows, start) {
        var ncols = 0;
        for (var r = start; r < Math.min(cellRows.length, start + 5); r++) ncols = Math.max(ncols, cellRows[r].length);
        var kinds = new Array(ncols).fill('num');
        for (var c = 0; c < ncols; c++) {
            var dates = 0, clocks = 0, seen = 0;
            for (var r2 = start; r2 < Math.min(cellRows.length, start + 5); r2++) {
                var cell = cellRows[r2][c];
                if (cell == null || cell === '') continue;
                seen++;
                if (typeof cell === 'string' && _looksDate(cell)) dates++;
                else if (typeof cell === 'string' && RE_CLOCK.test(_unquote(cell))) clocks++;
            }
            if (seen && dates === seen) kinds[c] = 'date';
            else if (seen && clocks === seen) kinds[c] = 'clock';
        }
        return kinds;
    }

    // Day-first or month-first for a d/m/y column (day-first when ambiguous).
    function _dayFirst(cellRows, start, c) {
        for (var r = start; r < cellRows.length; r++) {
            var m = _unquote(cellRows[r][c]).match(RE_DATE_DMY);
            if (!m) continue;
            if (+m[1] > 12) return true;
            if (+m[2] > 12) return false;
        }
        return true;
    }

    // Cells → numeric rows (shared by the text and workbook paths).
    function _rowsFromCells(cellRows, start, decimalComma) {
        var kinds = _columnKinds(cellRows, start);
        var dayFirst = kinds.map(function (k, c) { return k === 'date' ? _dayFirst(cellRows, start, c) : false; });
        var expectedLen = cellRows[start] ? cellRows[start].length : 0;
        var rows = [], errors = [];
        for (var r = start; r < cellRows.length; r++) {
            var cells = cellRows[r];
            if (!cells || cells.length < 2) { errors.push('Row ' + (r + 1) + ': < 2 columns'); continue; }
            var nums = cells.map(function (cv, c) {
                if (typeof cv === 'number') return cv;
                if (kinds[c] === 'date') return _parseDateCell(cv, dayFirst[c]);
                if (kinds[c] === 'clock') {
                    var m = _unquote(cv).match(RE_CLOCK);
                    return m ? (+m[1] + (+m[2]) / 60 + (m[3] ? +m[3] / 3600 : 0)) : NaN;
                }
                return _parseNumberLoose(cv, decimalComma);
            });
            if (nums.every(function (n) { return n == null || isNaN(n); })) {
                errors.push('Row ' + (r + 1) + ': all cells non-numeric');
                continue;
            }
            while (nums.length < expectedLen) nums.push(NaN);
            if (nums.length > expectedLen) nums.length = expectedLen;
            rows.push(nums);
        }
        // Clock columns roll over at midnight → keep them increasing.
        kinds.forEach(function (k, c) {
            if (k !== 'clock') return;
            var add = 0, prev = null;
            rows.forEach(function (row) {
                var v = row[c];
                if (!isFinite(v)) return;
                if (prev != null && v + add < prev - 12) add += 24;
                row[c] = v + add;
                prev = row[c];
            });
        });
        var dateCols = kinds.map(function (k) { return k === 'date'; });
        return { rows: rows, errors: errors, dateCols: dateCols.some(Boolean) ? dateCols : null, kinds: kinds };
    }

    function _isHeaderCell(cell) {
        if (typeof cell === 'number') return false;
        var s = _unquote(cell);
        var stripped = s.replace(/[\(\[].*?[\)\]]/g, '').trim();
        if (!stripped.length) return true;
        if (_looksDate(stripped) || RE_CLOCK.test(stripped)) return false;
        return isNaN(parseFloat(stripped));
    }

    function PRiSM_parseTextEnhanced(text) {
        if (typeof text !== 'string') return { rows: [], headers: null, sep: 'n/a', dateCols: null, errors: ['Empty input'] };

        // Strip BOM + normalise line endings.
        if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
        // 5.0 (L2): a LAS 2.0 / 3.0 file reads through the unified import (WTS_import) as "MNEM (unit)" columns.
        text = PRiSM_lasToText(text);
        var rawLines = text.split(/\r\n|\r|\n/);

        // Filter comments + empty lines.
        var lines = [];
        for (var i = 0; i < rawLines.length; i++) {
            var ln = rawLines[i].trim();
            if (!ln.length) continue;
            if (ln.charAt(0) === '#' || ln.charAt(0) === '*' ||
                ln.charAt(0) === '!' || ln.indexOf('//') === 0 ||
                ln.indexOf(';;') === 0) continue;
            lines.push(ln);
        }
        if (!lines.length) return { rows: [], headers: null, sep: 'n/a', dateCols: null, errors: ['Empty input'] };

        // Detect the separator from the first 5 lines — highest consistent
        // column count wins. Whitespace is tried last because date/time
        // stamps contain spaces.
        var candidates = [
            { name: 'tab',       re: /\t/ },
            { name: 'comma',     re: /,/ },
            { name: 'semicolon', re: /;/ },
            { name: 'pipe',      re: /\|/ },
            { name: 'whitespace',re: /\s+/ }
        ];
        var sample = lines.slice(0, Math.min(5, lines.length));
        var bestSep = null, bestScore = -1;
        for (var c = 0; c < candidates.length; c++) {
            var cand = candidates[c];
            var counts = sample.map(function (l) {
                return _splitRespectQuotes(l, cand.re).length;
            });
            if (counts.some(function (n) { return n < 2; })) continue;
            var avg = counts.reduce(function (a, b) { return a + b; }, 0) / counts.length;
            var consistent = counts.every(function (n) { return n === counts[0]; });
            var score = avg + (consistent ? 0.5 : 0);
            // "0,01;3861,4": semicolon-separated with decimal commas.
            if (cand.name === 'semicolon' && consistent && sample.every(function (l) { return l.indexOf(';') >= 0; })) score += 100;
            if (cand.name === 'whitespace' && bestSep) score = -1;   // only as a last resort
            if (score > bestScore) { bestScore = score; bestSep = cand; }
        }
        if (!bestSep) {
            return { rows: [], headers: null, sep: 'n/a', dateCols: null, errors: ['Could not detect a column separator'] };
        }

        var parsed = lines.map(function (l) {
            return _splitRespectQuotes(l, bestSep.re).map(function (s) { return s.trim(); });
        });

        // Header: the first row counts as a header if any cell is neither a
        // number nor a date / clock stamp. "0(s)" still counts as numeric.
        var first = parsed[0];
        var headers = null;
        var dataStart = 0;
        if (first.some(_isHeaderCell)) {
            headers = first.map(_unquote);
            dataStart = 1;
        }

        var built = _rowsFromCells(parsed, dataStart, bestSep.name !== 'comma');
        return { rows: built.rows, headers: headers, sep: bestSep.name, dateCols: built.dateCols, errors: built.errors };
    }

    // LAS text → comma-separated text with "MNEM (unit)" headers, through WTS_import (looked up at call time, so the load
    // order does not matter); any other text, or a LAS file the reader refuses, is returned unchanged.
    function PRiSM_lasToText(text) {
        var I = W.WTS_import;
        if (typeof text !== 'string' || !/^\s*~V/i.test(text) || !I || I.NOT_BUILT || !I.las || typeof I.las.read !== 'function') return text;
        var r = I.las.read(text);
        if (!r || !r.ok) return text;
        return I.las.toTable(r).map(function (row) { return row.join(','); }).join('\n');
    }

    // Split a single line respecting double-quoted fields. The separator may
    // be a regex; we don't try to be a full RFC-4180 parser, just handle the
    // common spreadsheet-export patterns. Empty fields ("1,,3") are kept so
    // later columns do not shift; only whitespace-separated lines drop them.
    function _splitRespectQuotes(line, sep) {
        var ws = sep && sep.source === '\\s+';
        var keep = function (arr) { return ws ? arr.filter(function (s) { return s.length > 0; }) : arr; };
        if (line.indexOf('"') < 0) {
            return keep(line.split(sep).map(function (s) { return s.trim(); }));
        }
        var out = [];
        var cur = '';
        var inQuote = false;
        for (var i = 0; i < line.length; i++) {
            var ch = line.charAt(i);
            if (ch === '"') {
                if (inQuote && line.charAt(i + 1) === '"') { cur += '"'; i++; }
                else inQuote = !inQuote;
                continue;
            }
            if (!inQuote) {
                var rest = line.slice(i);
                var m = rest.match(sep);
                if (m && m.index === 0) {
                    out.push(cur.trim());
                    cur = '';
                    i += m[0].length - 1;
                    continue;
                }
            }
            cur += ch;
        }
        out.push(cur.trim());
        return keep(out);
    }

    // Parse a number that might have a trailing unit ("12.3 psi") or commas
    // as thousands separators ("1,234.5"). decimalComma (files whose column
    // separator is not a comma) reads "3861,4" as 3861.4.
    function _parseNumberLoose(s, decimalComma) {
        if (s == null) return NaN;
        var t = String(s).trim();
        if (!t.length) return NaN;
        if (t.charAt(0) === '"' && t.charAt(t.length - 1) === '"') t = t.slice(1, -1);
        if (decimalComma) {
            var dm = t.match(/^([\-\+]?\d+,\d+(?:[eE][\-\+]?\d+)?)\s*[a-zA-Z%/³²]*$/);
            if (dm) return parseFloat(dm[1].replace(',', '.'));
        }
        var m = t.match(/^([\-\+]?\d[\d,]*(?:\.\d+)?(?:[eE][\-\+]?\d+)?)\s*[a-zA-Z%/³²]*$/);
        if (m) return parseFloat(m[1].replace(/,/g, ''));
        return parseFloat(t);
    }


    // =======================================================================
    // SECTION 2 — XLSX LOADER (lazy via CDN, hash-pinned)
    // =======================================================================
    // Loads SheetJS once on first XLSX upload; caches on window.XLSX. The file is fetched (CORS, no credentials), its
    // SHA-384 checked against the pinned hash and only then run from a blob: URL — the pattern of the historian (47)
    // and 3D (32) loaders (docs/ACCOUNTS-PLAN.md H16). Bytes that do not match are never run. Like the historian's
    // libSources (47), a local copy comes first: in the iOS app the copy bundled in ios-app/ios-additions/libs
    // (capacitor://localhost/xlsx.full.min.js, copied by sync-from-main.js), or window.WTS_XLSX_LIB_BASE + the file
    // name for a self-hosted copy. The local copy is checked too when WebCrypto is there; without WebCrypto only the
    // local copy is accepted (unverified, as the historian and 3D loaders do), never a remote one. If every source
    // fails (no local copy, offline, a mismatch), the caller shows a friendly notice and asks for CSV.
    // =======================================================================

    // xlsx@0.18.5 dist/xlsx.full.min.js — 881,727 bytes, identical on both pinned mirrors and in the published package
    // (checked 2026-11-08); the same file is bundled for the iOS app.
    var XLSX_FILE = 'xlsx.full.min.js';
    var XLSX_URLS = ['https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
                     'https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js'];
    var XLSX_SHA384 = 'vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw';
    function _b64(ab) {
        var b = new Uint8Array(ab), s = '', CH = 0x8000;
        for (var i = 0; i < b.length; i += CH) s += String.fromCharCode.apply(null, b.subarray(i, i + CH));
        return W.btoa(s);
    }
    function _isNativeShell() {
        try {
            if (W.location && W.location.protocol === 'capacitor:') return true;
            var C = W.Capacitor;
            return !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform());
        } catch (e) { return false; }
    }
    function _absUrl(u) { try { return new W.URL(u, W.location && W.location.href).href; } catch (e) { return u; } }
    // Sources in order: the local copy (native shell, or WTS_XLSX_LIB_BASE), then the pinned remote URLs.
    function _xlsxSources() {
        var src = [], base = W.WTS_XLSX_LIB_BASE != null ? String(W.WTS_XLSX_LIB_BASE) : (_isNativeShell() ? '' : null);
        if (base !== null) src.push({ url: _absUrl(base + XLSX_FILE), local: true });
        XLSX_URLS.forEach(function (u) { src.push({ url: u, local: false }); });
        return src;
    }
    // → Promise<ArrayBuffer> of the first source whose bytes match the pinned SHA-384 (a local copy without WebCrypto:
    // accepted unverified; a remote one without WebCrypto: skipped)
    function _xlsxFetchVerified() {
        var subtle = (W.crypto && W.crypto.subtle && typeof W.crypto.subtle.digest === 'function') ? W.crypto.subtle : null;
        if (typeof W.fetch !== 'function') return Promise.reject(new Error('fetch is not available'));
        var srcs = _xlsxSources(), tried = [], i = 0;
        function next() {
            if (i >= srcs.length) return Promise.reject(new Error('SheetJS could not be loaded — ' + tried.join('; ')));
            var s = srcs[i++], url = s.url;
            if (!s.local && !subtle) { tried.push(url + ' (skipped: no WebCrypto to check its SHA-384)'); return next(); }
            var init = s.local ? { credentials: 'same-origin' } : { mode: 'cors', credentials: 'omit' };
            return Promise.resolve(W.fetch(url, init))
                .then(function (r) { if (!r || !r.ok) throw new Error('HTTP ' + (r ? r.status : '?')); return r.arrayBuffer(); })
                .then(function (buf) {
                    if (!subtle) return buf;   // local copy only (checked above)
                    return subtle.digest('SHA-384', buf).then(function (d) {
                        if (_b64(d) !== XLSX_SHA384) { tried.push(url + ' (SHA-384 mismatch — not used)'); return next(); }
                        return buf;
                    });
                }, function (e) { tried.push(url + ' (' + ((e && e.message) || e) + ')'); return next(); });
        }
        return next();
    }
    var _xlsxLoadPromise = null;
    function PRiSM_loadXLSX() {
        if (!_hasWin || !_hasDoc) return Promise.reject(new Error('No window'));
        if (window.XLSX) return Promise.resolve(window.XLSX);
        if (_xlsxLoadPromise) return _xlsxLoadPromise;
        _xlsxLoadPromise = _xlsxFetchVerified().then(function (buf) {
            return new Promise(function (resolve, reject) {
                if (!W.Blob || !W.URL || typeof W.URL.createObjectURL !== 'function') { reject(new Error('Blob URLs are not available')); return; }
                var url = W.URL.createObjectURL(new W.Blob([buf], { type: 'text/javascript' }));
                var done = function () { try { W.URL.revokeObjectURL(url); } catch (e) { /* ignore */ } };
                var s = document.createElement('script');
                s.src = url;   // blob: URL of the verified bytes (pinned loader)
                s.async = true;
                s.onload = function () {
                    done();
                    if (window.XLSX) resolve(window.XLSX);
                    else reject(new Error('XLSX failed to register on window'));
                };
                s.onerror = function () { done(); reject(new Error('SheetJS could not run')); };
                document.head.appendChild(s);
            });
        });
        _xlsxLoadPromise.then(null, function () { _xlsxLoadPromise = null; });
        return _xlsxLoadPromise;
    }
    PRiSM_loadXLSX.PINNED = { urls: XLSX_URLS.slice(), sha384: XLSX_SHA384, bytes: 881727, version: '0.18.5', file: XLSX_FILE };
    PRiSM_loadXLSX.sources = function () { return _xlsxSources().map(function (x) { return { url: x.url, local: x.local }; }); };

    // Parse a workbook ArrayBuffer with SheetJS. Returns
    // { sheets: [{name, rows, headers, dateCols}], defaultIdx }.
    function PRiSM_parseWorkbook(arrayBuffer) {
        if (!window.XLSX) throw new Error('XLSX not loaded');
        var wb = window.XLSX.read(arrayBuffer, { type: 'array' });
        var out = [];
        wb.SheetNames.forEach(function (name) {
            var ws = wb.Sheets[name];
            var aoa = window.XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
            aoa = aoa.filter(function (r) {
                return r.some(function (c) { return c !== '' && c != null; });
            });
            if (!aoa.length) {
                out.push({ name: name, rows: [], headers: null, dateCols: null, empty: true });
                return;
            }
            var first = aoa[0];
            var headerLikely = first.some(function (cell) { return cell === '' || cell == null || _isHeaderCell(cell); });
            var headers = headerLikely ? first.map(function (c) { return String(c == null ? '' : c); }) : null;
            var cells = aoa.map(function (r) { return r.map(function (c) { return (typeof c === 'number') ? c : String(c == null ? '' : c); }); });
            var built = _rowsFromCells(cells, headerLikely ? 1 : 0);
            out.push({ name: name, rows: built.rows, headers: headers, dateCols: built.dateCols, empty: built.rows.length === 0 });
        });
        var def = out.findIndex(function (s) { return !s.empty; });
        if (def < 0) def = 0;
        return { sheets: out, defaultIdx: def };
    }


    // =======================================================================
    // SECTION 3 — COLUMN AUTO-MAPPER + UNIT INFERENCE
    // =======================================================================
    // Header words decide first. A column whose header names a rate is never
    // taken as pressure by shape; shape scoring only applies to columns with
    // no recognisable header (or to header-less files).
    // =======================================================================

    var RE_EXCL   = /\b(gor|glr|wor|cut|wc|wcut|watercut|ratio|bsw|api|temp|temperature|choke|density|sg|salinity|depth|tvd|comments?|notes?|flag|status|cum|cumulative|np|gp|wp|volume|total)\b/;
    var RE_PERIOD = /\b(period|stage|interval|event|flowperiod)\b/;
    var RE_TIME   = /\b(time|t|elapsed|etime|hours?|hrs?|hr|h|minutes?|mins?|seconds?|secs?|days?|date|datetime|timestamp|dt|delta t|epoch)\b/;
    var RE_PRES   = /\b(p|pres|press|pressure|pwf|pws|pwh|bhp|fbhp|sbhp|bhfp|whp|fwhp|swhp|thp|ftp|psia?|psig|barg?|bara|kpa|mpa|gauge|gage|bottomhole)\b/;
    var RE_PRES_BH = /\b(p|pwf|pws|bhp|fbhp|sbhp|bhfp|bottomhole|gauge|gage)\b/;
    var RE_RATE   = /\b(rate|q|flow|flowrate|prod|production|liquid|liq|ql|qliq|qt|bpd|bfpd|blpd|stbd|stb|bbl|m3d)\b/;
    var RE_OIL    = /\b(qo|oil|bopd|stbo)\b/;
    var RE_GAS    = /\b(qg|gas|mscf|mscfd|mmscf|mmscfd|scf|scfd|mcf|mcfd|mmcfd)\b/;
    var RE_WAT    = /\b(qw|water|wat|bwpd)\b/;

    // Header → {raw, words, unit}: unit = text inside ()/[]; words = the rest,
    // camelCase split, lower-cased, punctuation → spaces, Δ → "delta ".
    function _normHeader(h) {
        var raw = String(h == null ? '' : h);
        var um = raw.match(/[\(\[]([^\)\]]*)[\)\]]/);
        var unit = um ? um[1].toLowerCase().replace(/\s+/g, ' ').trim() : '';
        var words = raw.replace(/[\(\[].*?[\)\]]/g, ' ')
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .toLowerCase()
            .replace(/[δΔ]/g, 'delta ')
            .replace(/[_\-.,:;\/\\|#*+=~]+/g, ' ')
            .replace(/\s+/g, ' ').trim();
        return { raw: raw, words: words, unit: unit };
    }

    // Header → role scores ({} when unrecognised, {ignore:1} for
    // non-rate/pressure quantities such as GOR or water cut).
    function _headerRoles(h) {
        var rm = RE_ROLE_HEADER.exec(String(h == null ? '' : h));
        if (rm) { var rs = {}; rs[rm[1]] = 13; return rs; }
        var w = _normHeader(h).words;
        if (!w) return {};
        if (RE_EXCL.test(w)) return { ignore: 1 };
        if (RE_PERIOD.test(w)) return { period: 10 };
        var isT = RE_TIME.test(w), isP = RE_PRES.test(w), isR = RE_RATE.test(w);
        var isO = RE_OIL.test(w), isG = RE_GAS.test(w), isW = RE_WAT.test(w);
        var anyRate = isR || isO || isG || isW;
        var s = {};
        if (/\b(time|date|datetime|timestamp)\b/.test(w) || (isT && !isP && !anyRate)) { s.time = 10; return s; }
        if (isP && !isR) { s.pressure = RE_PRES_BH.test(w) ? 11 : 9; return s; }
        if (isO) s.rate_o = 12;
        if (isG) s.rate_g = 12;
        if (isW) s.rate_w = 12;
        if (isR) s.rate = 10;
        return s;
    }

    // Data-shape scores for a column (used only without a header match).
    function _shapeScore(col) {
        var s = {};
        var clean = col.filter(function (v) { return isFinite(v); });
        if (clean.length < 2) return s;
        var n = clean.length;
        var min = _aMin(clean), max = _aMax(clean);
        var mono = true;
        for (var i = 1; i < clean.length; i++) {
            if (clean[i] < clean[i - 1] - 1e-12) { mono = false; break; }
        }
        if (mono && (max - min) > 0) s.time = 3;
        var zeros = clean.filter(function (v) { return Math.abs(v) < 1e-12; }).length;
        var positives = clean.filter(function (v) { return v > 0; }).length;
        if (zeros >= 0.05 * n && positives >= 0.3 * n) s.rate = 2;
        var uniques = new Set(clean.map(function (v) { return Math.round(v * 100) / 100; })).size;
        if (min >= 0.1 && max <= 1e6 && uniques > Math.min(50, n / 4)) s.pressure = 2;
        if (uniques <= 10 && Number.isInteger(min) && Number.isInteger(max)) s.period = 1;
        return s;
    }

    function PRiSM_autoMapColumns(headers, rows, dateCols) {
        rows = rows || [];
        var ncols = (rows[0]) ? rows[0].length : (headers ? headers.length : 0);
        var map = new Array(ncols).fill('');
        if (!ncols) return map;
        var hs = [], ss = [], known = [];
        for (var c = 0; c < ncols; c++) {
            var h = headers ? _headerRoles(headers[c]) : {};
            if (dateCols && dateCols[c]) h = { time: 11 };
            hs.push(h);
            known.push(Object.keys(h).length > 0);
            ss.push(_shapeScore(rows.map(function (r) { return r[c]; })));
        }
        var taken = new Array(ncols).fill(false);
        var best = function (scoreFn) {
            var bc = -1, bs = 0;
            for (var c2 = 0; c2 < ncols; c2++) {
                if (taken[c2]) continue;
                var s = scoreFn(c2) || 0;
                if (s > bs) { bs = s; bc = c2; }
            }
            return bc;
        };
        var assign = function (c3, role) {
            if (c3 < 0) return false;
            map[c3] = role; taken[c3] = true;
            return true;
        };
        var has = function (roles) { return map.some(function (r) { return roles.indexOf(r) !== -1; }); };

        // 1. Time — header, else the monotone column among unrecognised ones.
        if (!assign(best(function (k) { return hs[k].time; }), 'time')) {
            assign(best(function (k) { return known[k] ? 0 : ss[k].time; }), 'time');
        }
        // 2. Rates named in headers — phase-specific first, then generic.
        ['rate_o', 'rate_g', 'rate_w'].forEach(function (r) { assign(best(function (k) { return hs[k][r]; }), r); });
        assign(best(function (k) { return hs[k].rate; }), 'rate');
        // 3. Pressure — header, else shape among unrecognised columns that do
        //    not look more like a rate.
        if (!assign(best(function (k) { return hs[k].pressure; }), 'pressure')) {
            assign(best(function (k) {
                if (known[k]) return 0;
                var p = ss[k].pressure || 0, r = ss[k].rate || 0;
                return p > r ? p : 0;
            }), 'pressure');
        }
        // 4. Rate by shape (unrecognised columns) when no rate is mapped yet.
        if (!has(['rate', 'rate_o', 'rate_g', 'rate_w'])) {
            assign(best(function (k) { return known[k] ? 0 : ss[k].rate; }), 'rate');
        }
        // 5. Period marker — header only.
        assign(best(function (k) { return hs[k].period; }), 'period');
        // 5b. Extra channels — role headers only.
        Object.keys(EXTRA_CHANNELS).forEach(function (r) { assign(best(function (k) { return hs[k][r]; }), r); });
        // 6. Header-less files keep the classic order time, pressure, rate.
        if (!headers) {
            if (!has(['time']) && !taken[0]) assign(0, 'time');
            if (!has(['pressure']) && ncols > 1 && !taken[1] && !has(['rate', 'rate_o', 'rate_g', 'rate_w'])) assign(1, 'pressure');
            if (!has(['rate', 'rate_o', 'rate_g', 'rate_w']) && ncols > 2 && !taken[2]) assign(2, 'rate');
        }
        if (!has(['time']) && !taken[0] && !known[0]) assign(0, 'time');
        return map;
    }

    // Unit hints from one header ("time (d)", "BHP psig", "Gas (MMscf/d)").
    function _unitHints(header) {
        var n = _normHeader(header);
        var u = n.unit, w = n.words, all = (u + ' ' + w).trim();
        var hint = {};
        if (/\b(date|datetime|timestamp)\b/.test(w)) hint.time = 'date';
        else if (/\b(days?|d)\b/.test(u) || /\bdays?\b/.test(w)) hint.time = 'd';
        else if (/\b(hours?|hrs?|hr|h)\b/.test(u) || /\b(hours?|hrs?)\b/.test(w)) hint.time = 'h';
        else if (/\b(minutes?|mins?|min)\b/.test(u) || /\b(minutes?|mins?)\b/.test(w)) hint.time = 'min';
        else if (/\b(seconds?|secs?|sec|s)\b/.test(u) || /\b(seconds?|secs?)\b/.test(w)) hint.time = 's';
        if (/\bpsig\b/.test(all)) hint.pressure = 'psig';
        else if (/\bpsia?\b/.test(all)) hint.pressure = 'psi';
        else if (/\bbarg\b/.test(all)) hint.pressure = 'barg';
        else if (/\bbara?\b/.test(all)) hint.pressure = 'bar';
        else if (/\bkpa\b/.test(all)) hint.pressure = 'kPa';
        else if (/\bmpa\b/.test(all)) hint.pressure = 'MPa';
        else if (/\batm\b/.test(all)) hint.pressure = 'atm';
        if (/\b(degc|deg c|celsius)\b/.test(all) || /°c/.test(all) || /^c$/.test(u) || /\btemp (c|degc)$/.test(w)) hint.temp = 'C';
        else if (/\b(degf|deg f|fahrenheit)\b/.test(all) || /°f/.test(all) || /^f$/.test(u)) hint.temp = 'F';
        if (/\bmmscf|\bmmcf/.test(all)) hint.rateGas = 'MMscfd';
        else if (/\bmscf|\bmcf/.test(all)) hint.rateGas = 'Mscf/d';
        else if (/\bscf/.test(all)) hint.rateGas = 'scf/d';
        if (/\b(s?m3|m³)/.test(all)) { hint.rateLiq = 'm3/d'; if (!hint.rateGas) hint.rateGasM3 = true; }
        else if (/\b(bpm|bbl min|bbls min)\b/.test(all) || /\bbbls?\/min\b/.test(u)) hint.rateLiq = 'bbl/min';
        else if (/\b(bph|bbl h|bbls h)\b/.test(all) || /\bbbls?\/h\b/.test(u)) hint.rateLiq = 'bbl/h';
        else if (/\b(bbl|stb|bopd|bwpd|bpd|bfpd|blpd|stbd)\b/.test(all)) hint.rateLiq = 'bbl/d';
        else if (/\b(l min|lpm)\b/.test(all) || /\bl\/min\b/.test(u)) hint.rateLiq = 'L/min';
        return hint;
    }

    // Units implied by the headers of the mapped columns.
    // → { units:{time?,pressure?,rate?,rate_g?}, source:{…:'header'|'data'},
    //     genericIsGas:bool }
    function PRiSM_inferColumnUnits(headers, mapping, dateCols) {
        var units = {}, source = {}, genericIsGas = false;
        (mapping || []).forEach(function (role, c) {
            if (!role) return;
            var hint = headers ? _unitHints(headers[c]) : {};
            if (role === 'time') {
                if (dateCols && dateCols[c]) { units.time = 'date'; source.time = 'data'; }
                else if (hint.time) { units.time = hint.time; source.time = 'header'; }
            } else if (role === 'pressure') {
                if (hint.pressure && !units.pressure) { units.pressure = hint.pressure; source.pressure = 'header'; }
            } else if (role === 'rate_g') {
                if (hint.rateGas && !units.rate_g) { units.rate_g = hint.rateGas; source.rate_g = 'header'; }
                else if (hint.rateGasM3 && !units.rate_g) { units.rate_g = 'm3/d'; source.rate_g = 'header'; }
            } else if (role === 'rate' && hint.rateGas && !hint.rateLiq) {
                genericIsGas = true;
                if (!units.rate_g) { units.rate_g = hint.rateGas; source.rate_g = 'header'; }
            } else if (role === 'rate' || role === 'rate_o' || role === 'rate_w') {
                if (hint.rateLiq && !units.rate) { units.rate = hint.rateLiq; source.rate = 'header'; }
            } else if (role === 'pressure_surf' || role === 'pressure_ann') {
                if (hint.pressure && !units[role]) { units[role] = hint.pressure; source[role] = 'header'; }
            } else if (role === 'rate_fb') {
                if (hint.rateLiq && !units.rate_fb) { units.rate_fb = hint.rateLiq; source.rate_fb = 'header'; }
            } else if (role === 'temp') {
                if (hint.temp && !units.temp) { units.temp = hint.temp; source.temp = 'header'; }
            }
        });
        return { units: units, source: source, genericIsGas: genericIsGas };
    }

    // ── 6.1: the unit written in a heading, read exactly ──────────────────
    // PRiSM_inferColumnUnits looks for unit words anywhere in a heading: it takes "(m3/h)" for m³/d, "(kPa(g))" for absolute and "(kg/cm²)"
    // for nothing (psia). A user load therefore reads the unit, in brackets or not, through the one unit table of WTS_import and
    // matches it to the lists above by factor; a unit that matches none is asked about. Data stored before 6.1 keeps its reading.
    // Words in brackets that name a gauge, a place or a phase, not a unit: "(quartz gauge A)", "(SN 12345)", "(at 9500 ft)".
    var RE_NAME = /\bs\/?n\b[ :.#]*[\w.-]+|\b(gauge|gage|sensor|probe|well|channel|run|string|zone|no\.?) ?(#?[\w.-]*\d[\w.-]*|[a-z](?![\w\/]))|(\bat |@ ?)?\b\d[\d.,]* ?(ft|m)\b( ?(md|tvd|tvdss|mdrt|rkb|msl)\b)?/gi;
    var RE_NOT_UNIT = /^(elapsed|raw|corrected|smoothed|filtered|measured|calculated|average|avg|mean|cumulative|quartz|memory|emr|dhpg|data|downhole|bottom|hole|bottomhole|surface|upper|lower|top|mid|middle|datum|mudline|main|backup|reference|test|oil|gas|water|liquid|total|gross|net|bhp|whp|thp|utc|gmt|local|site|to|hh|h{1,2}:mm(:ss)?|#?\d{1,3})$/i;
    function _noUnit(x) { return x.replace(RE_NAME, ' ').split(/[\s,;]+/).every(function (w) { return !w || RE_NOT_UNIT.test(w); }); }
    function _groups(h) {      // the bracketed parts at the outer level: "P (kPa(g)) [2]" → ["kPa(g)", "2"]
        var out = [], d = 0, a = 0;
        for (var i = 0; i < h.length; i++) {
            var ch = h.charAt(i);
            if (ch === '(' || ch === '[') { if (!d++) a = i + 1; }
            else if ((ch === ')' || ch === ']') && d && !--d) out.push(h.slice(a, i).trim());
        }
        if (d) out.push(h.slice(a).trim());      // a bracket that is not closed
        return out.filter(Boolean);
    }
    // text + unit key → { v, bare } when it is a unit of that list, else null
    function _unitOf(text, key) {
        var I = W.WTS_import, K = UNIT_KEYS[key];
        if (!I || typeof I.unit !== 'function' || !K) return null;
        var u = I.unit(text, K[1]);
        if (!u || u.family !== K[1] || u.normal || u.abs === 'd') return null;
        var gauge = K[1] === 'pressure' && u.abs === false && /(g|gauge|gage)\)?$/i.test(String(text).trim());
        var hit = K[0].filter(function (x) {
            return x.factor && Math.abs(x.factor / u.factor - 1) < 1e-4 && (K[1] !== 'pressure' || !!x.offset === gauge) && (K[1] !== 'temperature' || Math.abs(x.offset - u.offset) < 0.01);
        })[0];
        return hit ? { v: hit.v, bare: K[1] === 'pressure' && u.abs === false && !gauge } : null;
    }
    // One stretch of a heading (a bracket, or what stands outside the brackets) → the units in it: [{ v, bare } | { unknown }]. Every word
    // counts, not only the last one; "g", "gauge", "a", "abs" behind the unit are its basis, but "gauge 1" and "gauge A" are names of a gauge
    // (the unit then stays bare, which the page says). A factor beside the unit ("1000 bbl/d", "bbl/d x1000") is not understood.
    var RE_G = /^(g|gauge|gage)$/i, RE_A = /^(a|abs|absolute)$/i, RE_TIMES = /^(x\d*|10{2,}|10[\^³⁶²]\S*|x?1?e\d+|thousand|million)$/i;
    var RE_LIKE = {
        pressure: /^([mc]mhg|inhg|[mc]?mh2o|fth2o|torr|h?pa|gpa|ksi|ksc|at[aeuü]|dynes?|(kgf?|k?n|lbf?|tf?|tonf?|dynes?)\/(cm|mm|m|in|ft|sqin|sqcm)[²2]?)$/i,
        liquidRate: /^(?!.*(cf|[ns]m3|[ns]m³))[^\/]+\/(s|sec|min|h|hr|hour|d|day|wk|week|mo|month|y|yr|year)$/i,
        gasRate: /^([^\/]*(cf|[ns]m3|[ns]m³)[^\/]*)\/(s|sec|min|h|hr|hour|d|day|wk|week|mo|month|y|yr|year)$/i, time: /^(ms|weeks?|months?|years?|yrs?)$/i
    };
    function _scanUnits(seg, key, group) {
        var K = UNIT_KEYS[key][1], I = W.WTS_import, isP = K === 'pressure', out = [], like = null;
        var w = seg.replace(/\s*\/\s*/g, '/').replace(/\s+per\s+/gi, '/').replace(/([a-z])\.(?=[a-z])/gi, '$1 ').replace(/([a-z\d²³])[(\[]\s*(g|a|gauge|gage|abs|absolute)\s*[)\]]/gi, '$1 $2')
            .split(/[\s_,;:=|()\[\]]+|-(?=[a-z])/i).map(function (x) { return x.replace(/\.$/, ''); }).filter(Boolean);
        var fam = function (x) { var u = I.unit(x, K); return !!u && u.family === K; };
        for (var i = 0; i < w.length; i++) {
            var a = w[i], n = 1, u = null, two = i + 1 < w.length && !RE_G.test(w[i + 1]) && !RE_A.test(w[i + 1]);
            if (two && fam(a + '/' + w[i + 1])) { u = a + '/' + w[i + 1]; n = 2; }
            else if (two && fam(a + w[i + 1]) && !fam(w[i + 1])) { u = a + w[i + 1]; n = 2; }
            else if (two && RE_TIMES.test(a) && fam(a + w[i + 1])) { u = a + w[i + 1]; n = 2; }
            else if (fam(a)) u = a;
            else { var m = /^([a-z][a-z\d]*)\/(.+)$/i.exec(a); if (m && fam(m[2])) { if (fam(m[1])) { out.push({ unknown: a }); continue; } u = m[2]; } }      // "WHP/psig", but not "psi/bar"
            if (u && isP && !group && !i && /^pa$/i.test(u)) u = null;      // "PA (psi)": the annulus
            if (u && u.length === 1 && ((i && /^(gauge|gage|sensor|probe|well|channel|run|string|zone|no\.?)$/i.test(w[i - 1])) || (!group && i + n < w.length && !w.slice(i + n).every(function (x) { return RE_NOT_UNIT.test(x); })))) u = null;      // one letter: a name
            if (!u) { if (!like && !(isP && !group && !i) && RE_LIKE[K] && RE_LIKE[K].test(a)) like = { unknown: a }; continue; }
            var next = w[i + n] || '', prev = i ? w[i - 1] : '', r;
            if (RE_TIMES.test(prev) || RE_TIMES.test(next) || (group && /^[\d.^]+$/.test(prev)) || (!isP && /^(k|m|mm)$/i.test(prev))) r = { unknown: seg.trim() };
            else {
                var b = '';
                if (isP && RE_A.test(next)) b = '(a)';
                else if (isP && RE_G.test(next) && !(next.length > 1 && /^(#?\d\S*|[a-z])$/i.test(w[i + n + 1] || ''))) b = '(g)';
                if (b && /(psi|pa|bar|cm2|cm²|in2|atm|2o|hg|torr)$/i.test(u)) u += b;      // a unit that already says its basis keeps it
                r = _unitOf(u, key) || { unknown: u };
                if (r.bare && /^(abs|absolute)$/i.test(prev)) r.bare = false;
            }
            out.push(r); i += n - 1;
        }
        return out.length ? out : like ? [like] : [];
    }
    // heading → { v, bare } | { unknown: text } | null (no unit in the heading)
    function _unitIn(header, key) {
        var h = String(header == null ? '' : header).trim(), G2 = _groups(h), hits = [], odd = [], basis = '';
        G2.forEach(function (g) {
            var r = _unitOf(g, key), a = r ? [r] : _scanUnits(g, key, true);
            if (a.length) hits = hits.concat(a); else if (RE_G.test(g)) basis = 'g'; else if (RE_A.test(g)) basis = 'a'; else if (!_noUnit(g)) odd.push(g);
        });
        var rest = h, d = 0;
        rest = rest.split('').map(function (ch) { if (ch === '(' || ch === '[') { d++; return ' '; } if (ch === ')' || ch === ']') { if (d) d--; return ' '; } return d ? ' ' : ch; }).join('');
        if (!hits.length || UNIT_KEYS[key][1] === 'pressure') hits = hits.concat(_scanUnits(rest, key, false));
        var after = /[)\]] *(g|gauge|gage|a|abs|absolute)\b(?! *(#?\d|[a-z]\b))/i.exec(h);      // "Pressure (bar) gauge"
        if (after && !basis) basis = RE_G.test(after[1]) ? 'g' : 'a';
        if (basis && hits.length) hits.forEach(function (r) { if (r.bare) { if (basis === 'g') r.v = GAUGE_TWIN[r.v] || r.v; r.bare = false; } });
        if (!hits.length) return odd.length || (basis && !after) ? { unknown: odd[0] || G2[0] } : null;
        var no = hits.filter(function (r) { return r.unknown; })[0]; if (no) return no;
        var sure = hits.filter(function (r) { return !r.bare; }), one = sure[0] || hits[0];
        // two units in one heading: "psi / bar", "(psia) barg"; a bare unit beside its own (g) or (a) is the same one
        return hits.every(function (r) { return r.v === one.v || (r.bare && GAUGE_TWIN[r.v] === one.v); }) ? one : { unknown: h.slice(0, 24) };
    }
    // every mapped heading → { units, source, unknown: {key: {hd, text}}, bare: [{key, hd}], none: [as bare: a pressure without a unit], mixed: [text], genericIsGas }
    function _readUnits(headers, mapping, dateCols) {
        // the second column is taken as the pressure when nothing else is mapped (_buildDataset): its heading is read as one
        if (mapping && mapping.length > 1 && !mapping[1] && !mapping.some(function (r) { return /^(pressure|rate|rate_o|rate_g|rate_w)$/.test(r); })) { mapping = mapping.slice(); mapping[1] = 'pressure'; }
        var inf = PRiSM_inferColumnUnits(headers, mapping, dateCols), out = { units: inf.units, source: inf.source, unknown: {}, bare: [], none: [], mixed: [], genericIsGas: inf.genericIsGas }, first = {};
        if (!W.WTS_import || typeof W.WTS_import.unit !== 'function') return out;
        (mapping || []).forEach(function (role, c) {
            if (!role || role === 'period' || !headers || headers[c] == null || (role === 'time' && dateCols && dateCols[c])) return;
            var hd = String(headers[c]), key = role === 'rate_o' || role === 'rate_w' ? 'rate' : role, r = _unitIn(hd, key);
            if (role === 'rate' && (!r || r.unknown)) { var g = _unitIn(hd, 'rate_g'); if (g && (!g.unknown || inf.genericIsGas || !r)) { r = g; key = 'rate_g'; out.genericIsGas = true; } }
            if (!r) { if (UNIT_KEYS[key][1] === 'pressure') { if (!inf.source[key]) out.none.push({ key: key, hd: hd, v: 'psi' }); else if (GAUGE_TWIN[inf.units[key]]) out.bare.push({ key: key, hd: hd, v: inf.units[key] }); } return; }
            var q = '"' + hd + '"';
            if (first[key]) { if (first[key].v !== r.v || r.unknown) out.mixed.push(q + ' has another unit than "' + first[key].hd + '": one unit is used for both'); return; }
            first[key] = { hd: hd, v: r.v };
            if (r.unknown) { delete out.units[key]; delete out.source[key]; out.unknown[key] = { hd: hd, text: r.unknown }; return; }
            out.units[key] = r.v; out.source[key] = 'header';
            if (r.bare) out.bare.push({ key: key, hd: hd, v: r.v });
        });
        return out;
    }
    function _askKeys(st) { return Object.keys(st.unknown || {}); }
    function _askHTML(st) {
        return '<span style="color:var(--yellow);">' + _askKeys(st).map(function (k) {
            var x = st.unknown[k];
            return 'The heading "' + _escapeHTML(String(x.hd).slice(0, 40)) + '" gives no unit that is known here ("' + _escapeHTML(String(x.text).slice(0, 24)) + '").';
        }).join(' ') + (W.PRiSM_importPending && W.PRiSM_importPending() && W.PRiSM_dataset ? ' The record in use is still the one before, "' + _escapeHTML(String(W.PRiSM_dataset.name || 'loaded data').slice(0, 60)) + '".' : '') + ' Pick ' + _askKeys(st).map(function (k) { return UNIT_KEYS[k][2]; }).join(', ') + ' under Units: the data is used after that. If the unit is not in the list, convert the column first or set it to ignore.</span>';
    }

    // FNV-1a 32-bit.
    function _fnv(s) {
        var h = 0x811C9DC5;
        for (var i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = (h * 0x01000193) >>> 0;
        }
        return h.toString(16);
    }

    // Hash a header signature so settings can be kept per file shape.
    function _headerHash(headers, ncols) {
        var s = (headers || []).slice(0, ncols).map(function (h) {
            return String(h || '').toLowerCase().trim();
        }).join('|') + '#' + ncols;
        return _fnv(s);
    }


    // =======================================================================
    // SECTION 4 — UNIT CONVERSION + DATE PARSING
    // =======================================================================

    function PRiSM_convertTime(rawCol, unit) {
        // Returns { hours: [...], factor: number, fromDate: bool }.
        var u = TIME_UNITS.find(function (x) { return x.v === unit; }) || TIME_UNITS[0];
        if (u.v === 'date') {
            // Numbers: Excel serial days (25 500 – 80 000) or ms since epoch;
            // strings: Date.parse. Hours are measured from the earliest stamp.
            var ms = rawCol.map(function (v) {
                if (typeof v === 'number' && isFinite(v)) {
                    if (v > 25500 && v < 80000) return (v - 25569) * 86400000;
                    return v;
                }
                var t = Date.parse(v);
                return isFinite(t) ? t : NaN;
            });
            var origin = Infinity;
            for (var i = 0; i < ms.length; i++) if (isFinite(ms[i]) && ms[i] < origin) origin = ms[i];
            if (!isFinite(origin)) return { hours: rawCol.slice(), factor: 1, fromDate: true, error: 'no parseable dates' };
            var hours = ms.map(function (m) { return (m - origin) / 3600000; });
            return { hours: hours, factor: 1 / 3600000, fromDate: true, originMs: origin };
        }
        return {
            hours: rawCol.map(function (v) { return v * u.factor; }),
            factor: u.factor,
            fromDate: false
        };
    }

    function PRiSM_convertPressure(col, unit) {
        var u = PRESSURE_UNITS.find(function (x) { return x.v === unit; }) || PRESSURE_UNITS[0];
        return { values: col.map(function (v) { return v * u.factor + u.offset; }), factor: u.factor, offset: u.offset };
    }

    function PRiSM_convertRate(col, unit, isGas) {
        var arr = isGas ? RATE_UNITS_GAS : RATE_UNITS_LIQ;
        var u = arr.find(function (x) { return x.v === unit; }) || arr[0];
        return { values: col.map(function (v) { return v * u.factor; }), factor: u.factor };
    }


    // =======================================================================
    // SECTION 5 — FILTERS & DECIMATION
    // =======================================================================

    // MAD-based outlier rejection. Keeps points within k median-absolute-
    // deviations of the median. Default k = 5 (conservative).
    function PRiSM_filterMAD(values, k) {
        if (k == null) k = 5;
        var n = values.length;
        if (n < 5) return new Array(n).fill(true);
        var sorted = values.slice().filter(function (v) { return isFinite(v); }).sort(function (a, b) { return a - b; });
        var median = sorted[Math.floor(sorted.length / 2)];
        var devs = sorted.map(function (v) { return Math.abs(v - median); }).sort(function (a, b) { return a - b; });
        var mad = devs[Math.floor(devs.length / 2)] || 1e-9;
        var thresh = k * 1.4826 * mad; // 1.4826 = scale to σ for normal data
        return values.map(function (v) { return Math.abs(v - median) <= thresh; });
    }

    // Moving average (low-pass). Returns a NEW array same length; edge points
    // use shorter windows.
    function PRiSM_filterMovingAvg(values, win) {
        if (win == null) win = 5;
        var half = Math.floor(win / 2);
        var n = values.length;
        var out = new Array(n);
        for (var i = 0; i < n; i++) {
            var sum = 0, ct = 0;
            for (var j = Math.max(0, i - half); j <= Math.min(n - 1, i + half); j++) {
                if (isFinite(values[j])) { sum += values[j]; ct++; }
            }
            out[i] = ct ? sum / ct : values[i];
        }
        return out;
    }

    // Hampel filter — windowed MAD-based outlier mask (true = keep).
    function PRiSM_filterHampel(values, win, k) {
        if (win == null) win = 7;
        if (k == null) k = 3;
        var half = Math.floor(win / 2);
        var n = values.length;
        var keep = new Array(n).fill(true);
        for (var i = 0; i < n; i++) {
            var wnd = [];
            for (var j = Math.max(0, i - half); j <= Math.min(n - 1, i + half); j++) {
                if (isFinite(values[j])) wnd.push(values[j]);
            }
            if (wnd.length < 3) continue;
            wnd.sort(function (a, b) { return a - b; });
            var med = wnd[Math.floor(wnd.length / 2)];
            var devs = wnd.map(function (v) { return Math.abs(v - med); }).sort(function (a, b) { return a - b; });
            var mad = devs[Math.floor(devs.length / 2)] || 1e-9;
            if (Math.abs(values[i] - med) > k * 1.4826 * mad) keep[i] = false;
        }
        return keep;
    }

    // Decimation: every Nth point.
    function PRiSM_decimateNth(times, indices, N) {
        if (N == null || N < 2) return indices.slice();
        var out = [];
        for (var i = 0; i < indices.length; i += N) out.push(indices[i]);
        if (out[out.length - 1] !== indices[indices.length - 1]) out.push(indices[indices.length - 1]);
        return out;
    }

    // Decimation: log-spaced — pick approximately N indices whose times are
    // roughly log-uniform. Always preserves first + last index.
    function PRiSM_decimateLog(times, indices, target) {
        if (target == null || indices.length <= target) return indices.slice();
        var t0 = times[indices[0]], tN = times[indices[indices.length - 1]];
        var offset = 0;
        if (t0 <= 0) {
            var minPos = Infinity;
            for (var i = 0; i < indices.length; i++) {
                var v = times[indices[i]];
                if (v > 0 && v < minPos) minPos = v;
            }
            offset = (minPos === Infinity) ? 1 : minPos / 2;
        }
        var lo = Math.log(t0 + offset || 1e-12);
        var hi = Math.log(tN + offset);
        var picked = [];
        var seen = new Set();
        for (var k = 0; k < target; k++) {
            var lt = lo + (hi - lo) * (k / (target - 1));
            var tt = Math.exp(lt) - offset;
            var bestIdx = 0, bestD = Infinity;
            for (var j = 0; j < indices.length; j++) {
                var d = Math.abs(times[indices[j]] - tt);
                if (d < bestD) { bestD = d; bestIdx = j; }
            }
            if (!seen.has(bestIdx)) { seen.add(bestIdx); picked.push(indices[bestIdx]); }
        }
        if (picked[0] !== indices[0]) picked.unshift(indices[0]);
        if (picked[picked.length - 1] !== indices[indices.length - 1]) picked.push(indices[indices.length - 1]);
        picked.sort(function (a, b) { return a - b; });
        return picked;
    }

    // Decimation: time-bin (1 sample per X minutes). Keeps the first sample
    // in each bin window.
    function PRiSM_decimateTimeBin(times, indices, binMinutes) {
        if (binMinutes == null || binMinutes <= 0) return indices.slice();
        var binHours = binMinutes / 60;
        var out = [];
        var lastBin = -Infinity;
        for (var i = 0; i < indices.length; i++) {
            var t = times[indices[i]];
            var bin = Math.floor(t / binHours);
            if (bin > lastBin) { out.push(indices[i]); lastBin = bin; }
        }
        if (out[out.length - 1] !== indices[indices.length - 1]) out.push(indices[indices.length - 1]);
        return out;
    }


    // =======================================================================
    // SECTION 6 — STATE + PERSISTENCE
    // =======================================================================

    var _st = null;
    function _getState() {
        if (!_st) {
            _st = {
                source: null,        // 'paste' | 'workbook'
                fileName: null,
                workbook: null,      // {sheets, defaultIdx}
                sheetIdx: 0,
                rawRows: null,
                headers: null,
                dateCols: null,
                mapping: null,       // [role per column]
                hash: null,
                units: Object.assign({}, DEFAULT_UNITS),
                unitSource: {},
                genericIsGas: false,
                ratePhase: 'auto',
                cleanup: Object.assign({}, DEFAULT_CLEANUP),
                lastApplied: null,   // last built dataset (preview)
                sorted: false,
                errors: []
            };
        }
        return _st;
    }

    function _resetState() { _st = null; return _getState(); }

    function _loadShapeSettings(hash) {
        var ls = _ls();
        if (!ls || !hash) return null;
        try {
            var raw = ls.getItem('wts_prism_mapping_' + hash);
            if (!raw) return null;
            var o = JSON.parse(raw);
            if (Array.isArray(o)) return { mapping: o };      // older builds stored the mapping only
            return (o && typeof o === 'object') ? o : null;
        } catch (e) { return null; }
    }

    function _saveShapeSettings(st) {
        var ls = _ls();
        if (!ls || !st.hash) return;
        try {
            var mapTxt = JSON.stringify({
                v: 2, mapping: st.mapping, units: st.units, ratePhase: st.ratePhase, cleanup: st.cleanup
            });
            if (_askKeys(st).length) { var o61 = JSON.parse(mapTxt); o61.units = Object.assign({}, st.units); _askKeys(st).forEach(function (k) { delete o61.units[k]; }); o61.ask = _askKeys(st); mapTxt = JSON.stringify(o61); }
            (typeof WTS_lsSet === 'function' ? WTS_lsSet('wts_prism_mapping_' + st.hash, mapTxt, { raw: true }) : ls.setItem('wts_prism_mapping_' + st.hash, mapTxt));   /* ls-raw: fallback */
        } catch (e) { /* ignore */ }
    }

    // Display name of a text (file name / "Demo data"), kept by content hash.
    function _rememberName(text, name) {
        var st = _getState();
        st.nameFor = { hash: _fnv(String(text || '')), name: name };
        var o = { v: 2, name: name, hash: st.nameFor.hash };
        if (_isFresh(text)) o.u61 = 1;
        _textNote(o);
    }
    function _textNote(o) {
        var ls = _ls(), txt = JSON.stringify(o);
        if (ls) { try { (typeof WTS_lsSet === 'function' ? WTS_lsSet('wts_prism_units', txt, { raw: true }) : ls.setItem('wts_prism_units', txt)); } catch (e) { /* ignore */ } }   /* ls-raw: fallback */
    }
    // A text loaded by the user in 6.1 or later has its headings read by _readUnits, also after a reload; a text without this mark was
    // loaded before 6.1 and keeps the reading it was stored with.
    function _markFresh(text) {
        var ls = _ls(), h = _fnv(String(text || '')), o = null;
        if (!ls) return;
        try { o = JSON.parse(ls.getItem('wts_prism_units') || 'null'); } catch (e) { o = null; }
        if (!o || typeof o !== 'object' || o.hash !== h) o = { v: 2, name: null, hash: h };
        o.u61 = 1;
        _textNote(o);
    }
    function _isFresh(text) {
        var ls = _ls();
        try { var o = ls ? JSON.parse(ls.getItem('wts_prism_units') || 'null') : null; return !!(o && o.u61 && o.hash === _fnv(String(text || ''))); } catch (e) { return false; }
    }
    // The mark of a text that was loaded and still waits for its unit. It stands beside the text, so it comes back with a reload, a well switch
    // and a project; any new record takes it off.
    function _textNoteGet() { var ls = _ls(); try { var o = ls ? JSON.parse(ls.getItem('wts_prism_units') || 'null') : null; return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }
    function _markAsk(on) { var o = _textNoteGet(); if (!o || !!o.ask === !!on) return; if (on) o.ask = 1; else delete o.ask; _textNote(o); }
    // A text with the mark, read again: it is asked for its unit also when the unit was picked for the same headings in another well since (the picks are kept per
    // heading on the device). Else the page would hold Analyse without the question that lets it go
    function _askAgain(st, text) {
        var o = _textNoteGet(); if (!o || !o.ask || o.hash !== _fnv(String(text || '')) || _askKeys(st).length) return;
        var inf = _readUnits(st.headers, st.mapping, st.dateCols);
        Object.keys(inf.unknown).forEach(function (k) { st.unknown[k] = inf.unknown[k]; delete st.unitSource[k]; });
        if (!_askKeys(st).length) _markAsk(false);
    }
    function _nameForText(text) {
        var st = _getState();
        var h = _fnv(String(text || ''));
        if (st.nameFor && st.nameFor.hash === h) return st.nameFor.name;
        var ls = _ls();
        if (ls) {
            try {
                var o = JSON.parse(ls.getItem('wts_prism_units') || 'null');
                if (o && o.hash === h && o.name) { st.nameFor = { hash: h, name: o.name }; return o.name; }
            } catch (e) { /* ignore */ }
        }
        return null;
    }

    // Persist the Data-tab text without needing the textarea on screen.
    function _persistText(text) {
        var ls = _ls();
        if (!ls) return;
        try {
            var o = {};
            var raw = ls.getItem('wts_prism');
            if (raw) { try { o = JSON.parse(raw); } catch (e) { o = {}; } }
            if (!o || typeof o !== 'object' || Array.isArray(o)) o = {};
            o.prism_data_paste = String(text == null ? '' : text);
            (typeof WTS_lsSet === 'function' ? WTS_lsSet('wts_prism', JSON.stringify(o), { raw: true }) : ls.setItem('wts_prism', JSON.stringify(o)));   /* ls-raw: fallback */
        } catch (e) { /* ignore */ }
    }

    // Adopt parsed rows into the state: mapping (cached per header shape or
    // auto), units (cached, else inferred from headers), rate phase, cleanup.
    // fresh: a load by the user (6.1), whose headings are read by _readUnits
    function _adoptRows(st, rows, headers, dateCols, errors, fresh) {
        st.rawRows = rows;
        st.headers = headers || null;
        st.dateCols = dateCols || null;
        st.errors = errors || [];
        var ncols = rows[0] ? rows[0].length : (headers ? headers.length : 0);
        st.hash = _headerHash(st.headers, ncols);
        var saved = _loadShapeSettings(st.hash);
        var auto = PRiSM_autoMapColumns(st.headers, rows, st.dateCols);
        st.mapping = (saved && Array.isArray(saved.mapping) && saved.mapping.length === ncols) ? saved.mapping.slice() : auto;
        var inf = fresh ? _readUnits(st.headers, st.mapping, st.dateCols) : PRiSM_inferColumnUnits(st.headers, st.mapping, st.dateCols);
        st.fresh = !!fresh;
        st.unknown = {};
        Object.keys(inf.unknown || {}).forEach(function (k) { if (!saved || !saved.units || (Array.isArray(saved.ask) && saved.ask.indexOf(k) !== -1)) st.unknown[k] = inf.unknown[k]; });
        st.units = Object.assign({}, DEFAULT_UNITS, inf.units, (saved && saved.units) || {});
        st.unitSource = Object.assign({}, inf.source);
        if (saved && saved.units) Object.keys(saved.units).forEach(function (k) { st.unitSource[k] = 'saved'; });
        st.genericIsGas = !!inf.genericIsGas;
        st.ratePhase = (saved && saved.ratePhase) || 'auto';
        st.cleanup = Object.assign({}, DEFAULT_CLEANUP, (saved && saved.cleanup) || {});
    }

    function _adoptText(text, fresh) {
        var st = _getState();
        var res = PRiSM_parseTextEnhanced(String(text == null ? '' : text));
        if (!res.rows.length) { st.parseErrors = res.errors; return false; }
        st.source = 'paste';
        st.textHash = _fnv(String(text));
        st.workbook = null;
        st.sheetIdx = 0;
        st.sep = res.sep;
        _adoptRows(st, res.rows, res.headers, res.dateCols, res.errors, fresh);
        return true;
    }

    function _adoptSheet(st) {
        var s = st.workbook && st.workbook.sheets[st.sheetIdx];
        if (!s) return false;
        _adoptRows(st, s.rows.slice(), s.headers ? s.headers.slice() : null, s.dateCols, [], true);
        return s.rows.length > 0;
    }

    // Make ds the active dataset (single commit path in 01-foundation).
    function _commit(ds, source) {
        if (typeof W.PRiSM_commitDataset === 'function') return W.PRiSM_commitDataset(ds, { source: source });
        W.PRiSM_dataset = ds;
        try {
            if (typeof W.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                W.dispatchEvent(new CustomEvent('prism:dataset-loaded', { detail: { source: source, dataset: ds } }));
            }
        } catch (e) { /* CustomEvent not supported */ }
        return ds;
    }

    function _setMsg(html) {
        var msg = _byId('prism_data_msg');
        if (msg) msg.innerHTML = html;
    }

    function _activeStatusHTML() {
        var ds = W.PRiSM_dataset;
        if (!ds || !ds.t || !ds.t.length) return '';
        return '<span style="color:var(--text2);">Active dataset: <b style="color:var(--text);">' +
            _escapeHTML(ds.name || 'Data') + '</b> · ' + ds.t.length + ' points' +
            (ds.p ? '' : ' (rates only)') + '.</span>';
    }
    // A dataset committed from elsewhere (e.g. a DFIT demo) refreshes the Load Data card's active-dataset line; this tab's
    // own commits set their message after the commit, so theirs wins.
    // views of the record in use, and that record coming back after a reload: a file that waits for its unit still waits
    var KEEP_ASK = { restored: 1, crop: 1, tide: 1, 'tide-correction': 1, 'tide-reset': 1, deconvolution: 1, 'deconvolution-restore': 1, filter: 1, period: 1 };
    if (typeof W.addEventListener === 'function') {
        W.addEventListener('prism:dataset-loaded', function (e) {
            if (!KEEP_ASK[String((e && e.detail && e.detail.source) || '')]) _markAsk(false);
            _followExternal(String((e && e.detail && e.detail.source) || ''));
            if (_byId('prism_data_msg')) _setMsg(_askKeys(_getState()).length && W.PRiSM_importPending() ? _askHTML(_getState()) : _activeStatusHTML());
        });
        W.addEventListener('prism:dataset-cleared', function () { _markAsk(false); });
    }
    // A record committed from elsewhere (a DFIT demo, a build-up hand-off, a gauge record): the Summary and Preview cards show
    // it, and the mapping cards follow the text that came with it. A project (its page is drawn again) and the views of the
    // record in use keep their own way.
    function _followExternal(src) {
        var ds = W.PRiSM_dataset, st = _getState();
        if (!ds || !ds.t || !ds.t.length || st.lastApplied === ds || KEEP_ASK[src] || src === 'project') return;
        var withText = src === 'dfit-demo' || src === 'buildup' || src === 'sample';      // these put their own text in the box
        if (!_byId('prism_data_preview')) { if (withText && st.rawRows) _resetState(); return; }     // read when the page is drawn
        var ta = _byId('prism_data_paste'), text = ta ? ta.value : '';
        if (withText && text.trim() && _fnv(text) !== st.textHash && _adoptText(text, false)) { st.fileName = _nameForText(text); _paintAll(); }
        st.lastApplied = ds; st.sorted = false; st.errors = [];
        if (st.fileName && ds.name && st.fileName !== ds.name) st.fileName = ds.name;
        _renderPreview();
    }
    // Another well or another project was opened: the table that was read, its open unit and the box belong to the one before. All of it goes before the page is
    // drawn again, and the box takes the stored text of what was opened, so that no unit pick and no late save can carry the old numbers over (review of 6.1, GUI3-1, GUI3-2)
    function _otherRecord() {
        var ls = _ls(), o = null, ta = _byId('prism_data_paste');
        _resetState();
        if (typeof PRiSM_rateDraftClear === 'function') PRiSM_rateDraftClear();
        try { o = ls ? JSON.parse(ls.getItem('wts_prism') || 'null') : null; } catch (e) { o = null; }
        if (ta) ta.value = o && typeof o.prism_data_paste === 'string' ? o.prism_data_paste : '';
    }
    if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
        document.addEventListener('wts:project-loaded', _otherRecord);      // Open, and every well that is opened, created or duplicated (29-multiwell)
        document.addEventListener('wts:project-new', _otherRecord);
        document.addEventListener('wts:project-changed', function (e) {
            var d = (e && e.detail) || {};
            if ((d.keys || []).some(function (k) { return k === 'wts_prism' || k === 'wts_prism_units'; })) _otherRecord();
        });
    }


    // =======================================================================
    // SECTION 7 — RENDER THE ENHANCED DATA TAB
    // =======================================================================

    var NONE = '<div class="prism-one">No data loaded yet.</div>';
    function PRiSM_renderDataTabEnhanced() {
        var host = _byId('prism_tab_1');
        if (!host) return;
        var st = _getState();

        // a workspace mode brings its own examples: ext.examples() = rows of a menu
        var EX = typeof PRiSM_activeModeExt === 'function' && PRiSM_activeModeExt(), UX = W.WTS_ui;
        // rate data (6.4): a decline to try beside the drawdown, which leaves this kind of data
        if (!EX && W.PRiSM && W.PRiSM.mode === 'decline') EX = { examples: function () { return [{ label: 'Decline of one year (rates and pressure)', run: _loadDecline }, { label: 'Drawdown (a pressure test)', run: _loadDemo }]; } };
        EX = EX && typeof EX.examples === 'function' && UX && UX.menu ? EX : null;
        // The cards of step ① (6.4): file, paste and columns at the left, what was read at the right. Each card carries the small tabs it
        // belongs to (PRiSM_VIEWS in 01), so all of them stand in the page whatever is open.
        var fold = function (id, title, body) {
            return '<section class="wts-fold" id="' + id + '"><button type="button" class="wts-fold-b" data-rp-nosnap><span class="wts-fold-t">' + title + '</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' + body + '</div></section>';
        };
        var line = function (id, label, ctl, unit) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label>' + ctl + (unit ? '<span class="wts-u0">' + unit + '</span>' : '') + '</div>'; };
        host.innerHTML = ''
            + '<div class="cols-2 prism-d">'
            + '  <div class="prism-d-l">'
            // ── Loader card ──
            + '    <div class="card" id="prism_load_card">'
            + '      <div class="card-title">Load data</div>'
            + '      <div class="prism-row">'
            + '        <span class="wts-b prism-file">Choose file…<input type="file" id="prism_data_file" aria-label="Choose a data file" accept=".csv,.tsv,.txt,.dat,.asc,.las,.xls,.xlsx"></span>'
            + (EX ? '        <span class="wts-m"><button class="wts-b" id="prism_data_demo" type="button" title="Made-up tests to try the module">Example ▾</button><div class="wts-p wts-p--l"></div></span>'
                  : '        <button class="wts-b" id="prism_data_demo" type="button" title="Loads a synthetic drawdown test to try the module">Example</button>')
            + '        <button class="wts-b" id="prism_data_clear" type="button" title="Takes the loaded record away">Clear</button>'
            + '        <span id="prism_data_filename" class="prism-fname"></span>'
            + '      </div>'
            + '      <div class="prism-one" title="CSV, TSV, TXT, DAT, ASC, LAS or a workbook (.xlsx). Header, separator, columns and units are read by themselves and the data is used at once.">CSV, TXT, LAS or workbook (.xlsx). Check the columns below.</div>'
            + fold('prism_paste_fold', 'Paste from a spreadsheet',
                  '<textarea id="prism_data_paste" class="data-textarea" aria-label="Pasted data" placeholder="time,pressure,rate&#10;0.01,3861.4,850&#10;0.02,3705.0,850"></textarea>'
                + '<div class="prism-row"><button class="wts-b" id="prism_data_parse" type="button">Load data</button></div>')
            + '      <div id="prism_data_msg" role="status" aria-live="polite"></div>'
            + '    </div>'

            // ── Sheet picker (only when a workbook is loaded) ──
            + '    <div class="card" id="prism_sheet_card" style="display:' + (st.workbook ? 'block' : 'none') + ';">'
            + '      <div class="fg wts-line" style="--wts-fw:200px;--wts-uw:0px">' + line('prism_sheet_pick', 'Sheet of the workbook', '<select id="prism_sheet_pick"></select>') + '</div>'
            + '    </div>'

            // ── Columns: one row each, with its unit ──
            + '    <div class="card" id="prism_map_card" style="display:none;">'
            + '      <div class="card-title prism-row"><span>Columns and units</span><span class="wts-sp"></span>'
            + '        <button class="wts-b wts-b--s" id="prism_map_reset" type="button" title="Reads the columns from the headings again">Detect again</button></div>'
            + '      <div id="prism_map_grid" class="prism-map"></div>'
            + '      <button class="prism-hid" id="prism_map_apply" type="button">Apply mapping</button>'
            + '      <div id="prism_units_card" style="display:none;">'
            + '        <div class="prism-hid" id="prism_units_home">'
            + '          <select id="prism_unit_time" aria-label="Unit of the time"></select><select id="prism_unit_pressure" aria-label="Unit of the pressure"></select>'
            + '          <select id="prism_unit_rate" aria-label="Unit of the liquid rate"></select><select id="prism_unit_rate_g" aria-label="Unit of the gas rate"></select>'
            + '        </div>'
            + '        <div class="fg wts-line" id="prism_rate_phase_item" style="display:none;--wts-fw:150px;--wts-uw:0px">' + line('prism_rate_phase', 'Rate used for the analysis', '<select id="prism_rate_phase"></select>') + '</div>'
            + '        <div id="prism_unit_ask" class="prism-hid"></div>'
            + '        <div id="prism_unit_msg"></div>'
            + '      </div>'
            + '    </div>'

            // ── Cleanup ──
            + '    <div class="card" id="prism_clean_card" style="display:none;">'
            + '      <div class="card-title">Clean up</div>'
            + '      <div class="fg wts-line" style="--wts-fw:190px;--wts-uw:0px">'
            + line('prism_clean_filter', 'Filter', '<select id="prism_clean_filter"><option value="none">none</option><option value="mad">Outlier removal (MAD)</option><option value="ma">Low-pass (5-pt moving average)</option><option value="hampel">Hampel (median outlier)</option></select>')
            + line('prism_clean_decim', 'Thin out points', '<select id="prism_clean_decim"><option value="none">none</option><option value="nth">Every Nth point</option><option value="log">Log-spaced (target N)</option><option value="bin">One point per X minutes</option></select>')
            + '      </div>'
            + '      <div class="fg wts-line prism-gap" style="--wts-fw:96px;--wts-uw:40px">'
            + line('prism_clean_decimN', 'N: every Nth point, or points to keep', '<input id="prism_clean_decimN" type="number" min="2" value="5" step="1">', 'pts')
            + line('prism_clean_bin', 'X: one point per', '<input id="prism_clean_bin" type="number" min="0.1" value="5" step="0.5">', 'min')
            + line('prism_clean_tstart', 'Use from', '<input id="prism_clean_tstart" type="number" step="any" placeholder="start">', 'h')
            + line('prism_clean_tend', 'Use to', '<input id="prism_clean_tend" type="number" step="any" placeholder="end">', 'h')
            + '      </div>'
            + '      <div class="prism-row prism-gap">'
            + '        <button class="wts-b" id="prism_clean_preview" type="button">Preview</button>'
            + '        <button class="wts-b" id="prism_clean_apply" type="button">Apply</button>'
            + '        <span id="prism_clean_msg" role="status" aria-live="polite"></span>'
            + '      </div>'
            + '      <canvas id="prism_clean_canvas" width="480" height="120" role="img" aria-label="The record after the clean-up" style="margin-top:8px; width:100%; max-width:480px; background:var(--bg1); border:1px solid var(--border); border-radius:6px; display:none;"></canvas>'
            + '    </div>'

            // ── Rate table ──
            + '    <div class="card" id="prism_mrate_card">'
            + '      <div class="prism-rates">'
            + '        <div><div class="card-title">Rate changes</div>'
            + '          <div class="prism-one" title="One row per rate change. 0 = shut in. Leave the table empty when the rates stand in the file or the rate never changed.">One row per change, 0 = shut in. Enter goes on; two columns can be pasted.</div>'
            + '          <div class="prism-rates-t"><table class="dtable" id="prism_mrate_table">'
            + '            <thead><tr><th>From (h)</th><th id="prism_mrate_unit">Rate (STB/d)</th><th></th></tr></thead>'
            + '            <tbody id="prism_mrate_body"></tbody>'
            + '          </table></div>'
            + '          <div class="prism-row prism-gap"><button class="wts-b" id="prism_mrate_add" type="button">+ Add row</button><span id="prism_mrate_msg" class="prism-one" role="status" aria-live="polite"></span></div>'
            + '        </div>'
            + '        <div><div class="card-title">Rate and pressure against time</div><canvas id="prism_rate_canvas" role="img" aria-label="Rate steps and pressure against time"></canvas>'
            + '          <div class="prism-one" id="prism_rate_src"></div></div>'
            + '      </div>'
            + '    </div>'
            + '  </div>'

            // ── What was read ──
            + '  <div class="prism-d-r">'
            + '    <div class="card" id="prism_stats_card">'
            + '      <div class="card-title">What was read</div>'
            + '      <canvas id="prism_record_canvas" role="img" aria-label="Pressure and rate of the record against time" style="display:none"></canvas>'
            + '      <div id="prism_use_note" class="prism-say" style="display:none"></div>'
            + '      <div id="prism_rates_note" class="prism-say" style="display:none"><span>⚠ The rates typed under Rates are in use, not those of the file.</span><button class="wts-b wts-b--s" id="prism_rates_clear" type="button">Clear them</button></div>'
            + '      <div id="prism_data_stats">' + NONE + '</div>'
            + '      <div id="prism_norate" class="prism-say" style="display:none"><span>⚠ No rate in the file.</span><button class="wts-b wts-b--s" id="prism_norate_btn" type="button">Enter rates</button></div>'
            + '      <div id="prism_rateonly_banner" class="prism-say" style="display:none;"><span>⚠ Rates but no pressure: this looks like production data.</span>'
            + '        <button class="wts-b wts-b--s" id="prism_rateonly_switch" type="button">Analyse as rate-only (decline)</button></div>'
            + '      <div class="prism-row prism-gap" id="prism_load_next" style="display:none"><span class="wts-sp"></span><button class="wts-b" type="button">Next: ' + (typeof PRiSM_activeModeExt === 'function' && PRiSM_activeModeExt() ? 'ISIP' : 'Flow periods') + ' ›</button></div>'
            + '    </div>'
            + '    <div id="prism_preview_card">' + fold('prism_preview_fold', 'Rows', '<div id="prism_data_preview" style="overflow:auto;max-height:260px">' + NONE + '</div>') + '</div>'
            + '  </div>'
            + '</div>';

        // Persisted textarea (also registers the host autosave for it).
        _load('prism', ['prism_data_paste']);

        var fi = _byId('prism_data_file');
        if (fi) fi.onchange = function (ev) {
            var f = ev.target.files && ev.target.files[0];
            if (f) W.PRiSM_loadFile(f);
        };
        var pb = _byId('prism_data_parse');
        if (pb) pb.onclick = W.PRiSM_doParseData;
        var db = _byId('prism_data_demo');
        // several examples stand in a menu. Over a record of one's own the question stands in the button, and the second press takes the row that was picked
        var ASKX = 'Press again to replace this record (Undo brings it back)', SAIDX = 'The example was loaded. Undo brings back what was here before.', want = null;
        if (db && EX) {
            db.addEventListener('click', function (e) { if (!want || !db.classList.contains('is-ask')) { want = null; return; } var r = want; want = null; e.stopImmediatePropagation(); _swap(db, ASKX, r.run, SAIDX); });
            UX.menu(db, db.nextElementSibling, { rows: function () { return EX.examples().map(function (r) { return Object.assign({}, r, { run: function () { want = _swap(db, ASKX, r.run, SAIDX) ? r : null; } }); }); } });
        } else if (db) db.onclick = function () { _swap(db, ASKX, _loadDemo, SAIDX); };
        var cb = _byId('prism_data_clear');
        if (cb) cb.onclick = function () { if (!W.PRiSM_dataset && !(_byId('prism_data_paste') || {}).value) return _clearData();      // nothing there: no step for Undo
            _swap(cb, 'Press again to clear the record (Undo brings it back)', _clearData, 'The record was cleared. Undo brings it back.'); };
        var rs = _byId('prism_rateonly_switch');
        if (rs) rs.onclick = function () {
            if (W.PRiSM && typeof W.PRiSM.setMode === 'function') W.PRiSM.setMode('decline');
            else if (W.PRiSM) W.PRiSM.mode = 'decline';
            _renderRateOnlyBanner(W.PRiSM_dataset);
        };

        var rcl = _byId('prism_rates_clear');
        if (rcl) rcl.onclick = _clearRates;
        var nb = _byId('prism_norate_btn');
        if (nb) nb.onclick = function () { _view(1, 'rates'); var i = _byId('prism_mrate_new_t'); if (i) i.focus(); };
        var go = _byId('prism_load_next');
        if (go) go.lastChild.onclick = function () { _view(2); };
        if (_byId('prism_map_reset')) _byId('prism_map_reset').disabled = false;
        var UI = W.WTS_ui;
        if (UI && UI.fold) {
            var refit = function () { if (W.PRiSM_fitPlots) W.PRiSM_fitPlots(); };
            UI.fold(_byId('prism_paste_fold'), { onOpen: refit, open: !(W.PRiSM_dataset && W.PRiSM_dataset.t && W.PRiSM_dataset.t.length), sum: function () { var t = _byId('prism_data_paste'), n = t && t.value.trim() ? t.value.trim().split('\n').length : 0, x = n ? n + ' lines in the box' : '', v = _byId('prism_paste_fold').querySelector('.wts-fold-v'); if (v) v.title = x; return x; } });
            UI.fold(_byId('prism_preview_fold'), { sum: function () { return 'the first and the last of the record'; }, onOpen: refit });
        }
        _charts();

        if (typeof PRiSM_renderMultiRateRows === 'function') PRiSM_renderMultiRateRows();
        var mra = _byId('prism_mrate_add');
        if (mra) mra.onclick = function () {
            if (!W.PRiSM) W.PRiSM = {};
            if (!Array.isArray(W.PRiSM.multiRate)) W.PRiSM.multiRate = [];
            if (typeof PRiSM_ratesBefore === 'function') PRiSM_ratesBefore();
            W.PRiSM.multiRate.push({ t: 0, q: 0 });
            if (typeof PRiSM_renderMultiRateRows === 'function') PRiSM_renderMultiRateRows();
            if (typeof PRiSM_persistMultiRate === 'function') PRiSM_persistMultiRate();
            if (typeof PRiSM_ratesEdited === 'function') PRiSM_ratesEdited();
        };

        var fnl = _byId('prism_data_filename');
        if (fnl) fnl.textContent = st.fileName || '';

        var active = W.PRiSM_dataset;
        var hasActive = !!(active && active.t && active.t.length);
        if (st.rawRows && st.rawRows.length) {
            // Same session: repaint from state, never re-commit (keeps a crop).
            _paintAll();
            _renderPreview();
            _setMsg(_askKeys(st).length ? _askHTML(st) : _activeStatusHTML());
        } else {
            var ta = _byId('prism_data_paste');
            var text = ta ? ta.value : '';
            if (text.trim() && _adoptText(text, _isFresh(text))) {
                _askAgain(st, text);
                st.fileName = _nameForText(text);
                if (fnl) fnl.textContent = st.fileName || '';
                _paintAll();
                var ds = _askKeys(st).length ? null : _buildDataset(true);
                if (!hasActive && ds && ds.t.length) {
                    ds.name = st.fileName || 'Pasted data';
                    ds.source = st.fileName ? 'file' : 'paste';
                    _commit(ds, 'restored');
                    if (typeof W.PRiSM_restorePersistedCrop === 'function') {
                        try { W.PRiSM_restorePersistedCrop(); } catch (e) { /* optional */ }
                    }
                }
                _renderPreview();
                _setMsg(_askKeys(st).length ? _askHTML(st) : _activeStatusHTML());
            } else if (hasActive) {
                _setMsg(_activeStatusHTML());
            }
        }
        _renderRateOnlyBanner(W.PRiSM_dataset);
    }

    function _view(step, id) {
        if (typeof W.PRiSM_showView === 'function' && id) W.PRiSM_showView(step, id);
        else if (typeof W.PRiSM_gotoStep === 'function') W.PRiSM_gotoStep(step);
    }
    // the two charts of this step take the free height of the page (PRiSM_fitPlots in 04) and draw the record as step ② does
    function _charts() {
        var R = W.PRiSM_roomCharts = W.PRiSM_roomCharts || {}, draw = function (c, w, h) { if (typeof W.PRiSM_recordChart === 'function') W.PRiSM_recordChart(c, w, h); };
        R.prism_record_canvas = { box: 'prism_tab_1', min: 150, max: 420, below: 8, draw: draw };
        R.prism_rate_canvas = { box: 'prism_tab_1', min: 180, max: 480, draw: draw };
    }
    // the paste box closes once its text is in use: the columns stand there then
    function _closePaste() { var f = _byId('prism_paste_fold'), p = f && f.querySelector('.wts-fold-p'); if (p && p.__fold) { p.__fold.open(false); p.__fold.sum(); } }

    // Repaint every card that depends on the parsed state.
    function _paintAll() {
        var st = _getState();
        if (st.workbook) PRiSM_renderSheetPicker();
        PRiSM_renderColumnMapper();
        PRiSM_renderUnitPickers();
        PRiSM_renderCleanupPanel();
    }

    function _renderRateOnlyBanner(ds) {
        var ban = _byId('prism_rateonly_banner');
        if (!ban) return;
        var mode = W.PRiSM && W.PRiSM.mode;
        var show = !!(ds && ds.t && ds.t.length && !ds.p && ds.q && mode !== 'decline');
        ban.style.display = show ? '' : 'none';
        var has = !!(ds && ds.t && ds.t.length), nr = _byId('prism_norate'), nx = _byId('prism_load_next'), rc = _byId('prism_record_canvas');
        if (nr) nr.style.display = has && ds.p && !ds.q && mode !== 'decline' && !((W.PRiSM && W.PRiSM.multiRate) || []).length ? '' : 'none';
        if (nx) nx.style.display = has && mode !== 'decline' ? '' : 'none';
        if (rc) rc.style.display = has ? 'block' : 'none';
        _useNotes();
        if (typeof W.PRiSM_fitPlots === 'function') W.PRiSM_fitPlots();
    }

    // What is in use when it is not what was read: a trimmed record, and rates typed for a record (they stay when another file is opened).
    function _useNotes() {
        var e = _byId('prism_use_note'), r = _byId('prism_rates_note'), ds = W.PRiSM_dataset, c = W.PRiSM_cropState, full = c && c.fullDataset, mr = ((W.PRiSM && W.PRiSM.multiRate) || []).filter(function (x) { return x && isFinite(x.t) && isFinite(x.q); });
        var has = !!(ds && ds.t && ds.t.length), cut = has && full && full.t && c.owned === ds && ds.t.length < full.t.length;
        if (e) {
            e.style.display = cut ? '' : 'none';
            e.innerHTML = cut ? '<span style="color:var(--text2)">Trimmed: ' + ds.t.length + ' of ' + full.t.length + ' points in use, ' + +(+ds.t[0]).toPrecision(5) + ' to ' + +(+ds.t[ds.t.length - 1]).toPrecision(5) + ' h.</span><button class="wts-b wts-b--s" type="button">Clean &amp; trim</button>' : '';
            if (cut) e.lastChild.onclick = function () { _view(1, 'clean'); };
        }
        if (r) {
            // a workspace mode (DFIT) writes the table itself and reads the rates of the file: no such line there
            r.style.display = has && !(typeof PRiSM_activeModeExt === 'function' && PRiSM_activeModeExt()) && mr.some(function (x) { return x.q; }) ? '' : 'none';
            r.firstChild.textContent = ds && ds.q ? '⚠ The rates typed under Rates are in use, not those of the file.' : 'The rates typed under Rates are in use.';
        }
    }
    function _setRates(rows) {
        if (typeof PRiSM_ratesBefore === 'function') PRiSM_ratesBefore();
        W.PRiSM.multiRate = rows;
        if (typeof PRiSM_renderMultiRateRows === 'function') PRiSM_renderMultiRateRows();
        if (typeof PRiSM_persistMultiRate === 'function') PRiSM_persistMultiRate();
        if (typeof PRiSM_ratesEdited === 'function') PRiSM_ratesEdited();
        _renderRateOnlyBanner(W.PRiSM_dataset);
    }
    function _clearRates() {
        var was = ((W.PRiSM && W.PRiSM.multiRate) || []).slice();
        _setRates([]);
        if (W.WTS_ui && W.WTS_ui.done) W.WTS_ui.done('Rate table cleared.', { undo: function () { _setRates(was); } });
    }
    if (typeof W.addEventListener === 'function') ['prism:dataset-loaded', 'prism:dataset-cleared', 'prism:period-changed', 'prism:well-changed'].forEach(function (t) { W.addEventListener(t, function () { if (_byId('prism_use_note')) _useNotes(); }); });

    var DECLINE_EX = 'Example: decline of one year';
    // 13 monthly rows of 800 STB/d falling by 0.002 a day at a steady 1,500 psia, with the well values that belong to them: volume in place
    // q_i / (D·c_t·(p_i − p_wf)) = 10.58 MMSTB, all that can be produced q_i / D = 400,000 STB (help: rta, tc, forecast)
    function _loadDecline() {
        var L = ['time (d),oil rate (STB/d),pressure (psia)'];
        for (var i = 0; i < 13; i++) { var t = i ? 30 * i : 1; L.push(t + ',' + Math.round(800 * Math.exp(-0.002 * t)) + ',1500'); }
        var txt = L.join('\n'), ta = _byId('prism_data_paste'), nm = DECLINE_EX;
        if (ta) ta.value = txt;
        _persistText(txt); _rememberName(txt, nm);
        var ds = _enhParse(txt, { source: 'paste', name: nm });
        if (ds && ds.t && typeof W.PRiSM_setWell === 'function') W.PRiSM_setWell({ pi: 4200, h: 42, phi: 0.19, B: 1.28, mu: 0.9, ct: 1.4e-5, rw: 0.354 }, { source: 'sample' });
        var fnl = _byId('prism_data_filename'); if (fnl) fnl.textContent = '';
        _closePaste(); _renderRateOnlyBanner(W.PRiSM_dataset);
        return ds;
    }

    // ── Example and Clear take the record away (docs/UI-PLAN.md 4.3). A record that holds work is asked for first, as in the schematic: the first press writes the
    // question into the button. The step (PRiSM_recordChange in 37) keeps the record with its rates, periods and well values, so one Undo, in the message or ↶,
    // brings all of it back ──
    function _ownWork() {                        // an example as it was loaded holds none; a workspace mode says what was set by hand in it (DFIT: picks)
        var ds = W.PRiSM_dataset, pv = (W.PRiSM_pvt && W.PRiSM_pvt.provenance) || {}, X = typeof PRiSM_activeModeExt === 'function' && PRiSM_activeModeExt();
        if (!ds || !ds.t || !ds.t.length) return false;
        if (!(typeof PRiSM_isSampleData === 'function' && PRiSM_isSampleData(ds)) && ds.source !== 'dfit-demo' && ds.name !== DECLINE_EX && !(X && typeof X.isExample === 'function' && X.isExample())) return true;
        if (X && typeof X.ownWork === 'function') return !!X.ownWork();
        return !!((W.PRiSM && W.PRiSM.multiRate) || []).length || Object.keys(pv).some(function (k) { return pv[k] === 'user'; });
    }
    function _swap(b, ask, fn, said) {           // true = it asked, nothing is done yet
        var UI = W.WTS_ui || {}, own = _ownWork(), back;
        if (own && UI.ask && UI.ask(b, ask)) return true;
        back = typeof W.PRiSM_recordChange === 'function' ? W.PRiSM_recordChange(fn) : (fn(), null);
        if (own && UI.done) UI.done(said, back ? { undo: back } : {});
        return false;
    }
    // what belongs to the record in use: the record before it was trimmed, the table that was read with its columns, units and steps, the text in the box, its name
    // and its open question for a unit, the trim window
    W.PRiSM_recordKeep = function () {
        var ls = _ls(), C = W.PRiSM_cropState, ds = W.PRiSM_dataset || null, st = Object.assign({}, _getState()), ta = _byId('prism_data_paste'), o = null;
        var get = function (k) { try { return ls ? ls.getItem(k) : null; } catch (e) { return null; } };
        ['units', 'unitSource', 'cleanup', 'unknown'].forEach(function (k) { if (st[k]) st[k] = Object.assign({}, st[k]); });
        if (st.mapping) st.mapping = st.mapping.slice();
        try { o = JSON.parse(get('wts_prism') || 'null'); } catch (e) { o = null; }
        return { ds: ds && C && C.owned === ds && C.fullDataset ? C.fullDataset : ds, cut: !!(ds && C && C.owned === ds && C.fullDataset), st: st, text: ta ? ta.value : String((o && o.prism_data_paste) || ''),
                 note: get('wts_prism_units'), crop: get('wts_prism_crop'), off: get('wts_prism_sample_suppress'), mode: W.PRiSM && W.PRiSM.mode };
    };
    W.PRiSM_recordBack = function (k) {
        var ls = _ls(), put = function (key, v) {
            if (!ls) return;
            try {
                if (v == null) (typeof WTS_lsRemove === 'function' ? WTS_lsRemove(key) : ls.removeItem(key));   /* ls-raw: fallback */
                else (typeof WTS_lsSet === 'function' ? WTS_lsSet(key, v, { raw: true }) : ls.setItem(key, v));   /* ls-raw: fallback */
            } catch (e) { /* ignore */ }
        }, ta = _byId('prism_data_paste');
        _st = Object.assign({}, k.st);
        if (ta) ta.value = k.text;
        _persistText(k.text);
        put('wts_prism_sample_suppress', k.off); put('wts_prism_crop', k.crop);
        if (k.mode === 'decline' && W.PRiSM && W.PRiSM.mode !== 'decline' && typeof W.PRiSM.setMode === 'function') W.PRiSM.setMode('decline');
        if (k.ds) {
            _st.lastApplied = k.ds;
            _commit(k.ds, 'undo');
            if (k.cut && typeof W.PRiSM_restorePersistedCrop === 'function') { try { W.PRiSM_restorePersistedCrop(); } catch (e) { /* the whole record stands */ } }
        } else {
            W.PRiSM_dataset = null;
            try { if (typeof CustomEvent === 'function') W.dispatchEvent(new CustomEvent('prism:dataset-cleared', { detail: { source: 'undo' } })); } catch (e) { /* ignore */ }
        }
        put('wts_prism_units', k.note);
        if (_byId('prism_data_preview') && !(W.PRiSM && W.PRiSM.tab === 1)) { try { W.PRiSM_renderDataTabEnhanced(); } catch (e) { /* drawn when its step opens */ } }      // the step in sight is drawn by the undo itself
    };

    function _loadDemo() {
        var ds = null;
        if (typeof W.PRiSM_loadDemoData === 'function') {
            ds = W.PRiSM_loadDemoData();
        } else if (typeof W.PRiSM_DEFAULT_SAMPLE_CSV === 'string') {
            try { var ls = _ls(); if (ls) (typeof WTS_lsRemove === 'function' ? WTS_lsRemove('wts_prism_sample_suppress') : ls.removeItem('wts_prism_sample_suppress')); } catch (e) { /* ignore */ }   /* ls-raw: fallback */
            var ta = _byId('prism_data_paste');
            if (ta) ta.value = W.PRiSM_DEFAULT_SAMPLE_CSV;
            _persistText(W.PRiSM_DEFAULT_SAMPLE_CSV);
            _rememberName(W.PRiSM_DEFAULT_SAMPLE_CSV, 'Demo data');
            ds = _enhParse(W.PRiSM_DEFAULT_SAMPLE_CSV, { source: 'sample', name: 'Demo data' });
        }
        var fnl = _byId('prism_data_filename');
        if (fnl) fnl.textContent = '';
        if (ds && ds.t) {
            _closePaste();
            _setMsg('<span style="color:var(--green);">Example loaded: ' + ds.t.length +
                ' points, homogeneous-reservoir drawdown (q = 850 STB/d, pi = 4200 psia).</span>');
        } else {
            _setMsg('<span style="color:var(--red);">The example could not be loaded.</span>');
        }
        _renderRateOnlyBanner(W.PRiSM_dataset);
        return ds;
    }

    function _clearData() {
        var ta = _byId('prism_data_paste'), fp = _byId('prism_paste_fold');
        if (ta) ta.value = '';
        fp = fp && fp.querySelector ? fp.querySelector('.wts-fold-p') : null; if (fp && fp.__fold) fp.__fold.sum();      // "56 lines in the box" goes too
        _setMsg('');
        var fnl = _byId('prism_data_filename');
        if (fnl) fnl.textContent = '';
        var prev = _byId('prism_data_preview'), stats = _byId('prism_data_stats');
        if (prev) prev.innerHTML = NONE;
        if (stats) stats.innerHTML = NONE;
        ['prism_map_card', 'prism_units_card', 'prism_clean_card', 'prism_sheet_card'].forEach(function (id) {
            var e = _byId(id); if (e) e.style.display = 'none';
        });
        W.PRiSM_dataset = null;
        _resetState();
        try { var ls = _ls(); if (ls) (typeof WTS_lsSet === 'function' ? WTS_lsSet('wts_prism_sample_suppress', '1', { raw: true }) : ls.setItem('wts_prism_sample_suppress', '1')); } catch (e) { /* ignore */ }   /* ls-raw: fallback */
        if (ta) _save('prism', ['prism_data_paste']);
        else _persistText('');
        _renderRateOnlyBanner(null);
        try {
            if (typeof W.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                W.dispatchEvent(new CustomEvent('prism:dataset-cleared', { detail: { source: 'clear' } }));
            }
        } catch (e) { /* ignore */ }
    }


    // =======================================================================
    // SECTION 8 — FILE LOADER (CSV/TSV/TXT/DAT/ASC/XLSX)
    // =======================================================================
    // Resolves with the committed dataset (or null). Works without the Data
    // tab on screen (e.g. from the gauge-data manager).

    W.PRiSM_loadFile = function (file) {
        if (!file) return Promise.resolve(null);
        var st = _getState();
        var name = file.name || 'file';
        var fnl = _byId('prism_data_filename');
        if (fnl) fnl.textContent = name;
        var isXlsx = /\.(xlsx|xls|xlsm|xlsb|ods)$/i.test(name);

        if (isXlsx) {
            _setMsg('<span style="color:var(--text3);">Loading the spreadsheet reader…</span>');
            return PRiSM_loadXLSX().then(function () {
                return _readArrayBuffer(file);
            }).then(function (buf) {
                var wb = PRiSM_parseWorkbook(buf);
                st.source = 'workbook';
                st.workbook = wb;
                st.sheetIdx = wb.defaultIdx;
                st.fileName = name;
                _adoptSheet(st);
                return _enhParse(undefined, { fromWorkbook: true });
            }).catch(function (e) {
                _setMsg('<span style="color:var(--red);">'
                    + 'Reading XLSX needs an internet connection the first time; please save the sheet as CSV instead. '
                    + '(' + _escapeHTML(e && e.message ? e.message : 'load failed') + ')</span>');
                return null;
            });
        }

        return _readText(file).then(function (text) {
            var ta = _byId('prism_data_paste');
            if (ta) { ta.value = text; _save('prism', ['prism_data_paste']); }
            else _persistText(text);
            _rememberName(text, name);
            st.source = 'paste';
            st.workbook = null;
            return _enhParse(text);
        }).catch(function (e) { return _loadFailed(e); });
    };

    function _readArrayBuffer(file) {
        return new Promise(function (resolve, reject) {
            var r = new FileReader();
            r.onload = function (e) { resolve(e.target.result); };
            r.onerror = function () { reject(new Error('FileReader failed')); };
            r.readAsArrayBuffer(file);
        });
    }
    function _readText(file) {
        return new Promise(function (resolve, reject) {
            var r = new FileReader();
            r.onload = function (e) { resolve(e.target.result); };
            r.onerror = function () { reject(new Error('FileReader failed')); };
            r.readAsText(file);
        });
    }


    // =======================================================================
    // SECTION 9 — PARSE = COMMIT
    // =======================================================================
    // window.PRiSM_doParseData (the "Load data" button): read the textarea
    // (or the current workbook sheet), map, convert, clean, and make the
    // result the active dataset — 'prism:dataset-loaded' fires once.

    // A failure anywhere in reading, mapping or committing a file (for example a record too large for the browser)
    // shows a red message that names the dataset still active, instead of an uncaught error and an empty message.
    function _enhParse(textArg, meta) {
        try {
            return _enhParseInner(textArg, meta);
        } catch (e) {
            return _loadFailed(e);
        }
    }
    function _loadFailed(e) {
        var cur = W.PRiSM_dataset, n = cur && cur.t ? cur.t.length : 0;
        _setMsg('<span style="color:var(--red);">The data could not be loaded ('
            + _escapeHTML(String(e && e.message ? e.message : e).slice(0, 160)) + '). '
            + (n ? 'The active dataset is still ' + _escapeHTML(String(cur.name || 'the previous dataset').slice(0, 80)) + ' (' + n + ' points).' : 'No dataset is active.')
            + '</span>');
        try { if (typeof console !== 'undefined' && console.error) console.error('[PRiSM] data load failed', e); } catch (e2) { /* ignore */ }
        return null;
    }
    function _enhParseInner(textArg, meta) {
        var st = _getState();
        meta = (meta && typeof meta === 'object') ? meta : {};
        var fromText = (typeof textArg === 'string');
        var source;
        var useSheet = !fromText && st.source === 'workbook' && !!st.workbook;
        if (useSheet && !meta.fromWorkbook) {
            // "Load data" after a workbook: use the sheet only while the
            // textarea still holds the text written from it; new text wins.
            var taW = _byId('prism_data_paste');
            if (taW && _fnv(taW.value) !== st.wbCsvHash) { useSheet = false; st.source = 'paste'; st.workbook = null; }
        }
        if (useSheet) {
            source = 'file';
        } else {
            var text = fromText ? textArg : null;
            if (text == null) {
                var ta = _byId('prism_data_paste');
                if (!ta) return null;
                text = ta.value;
                _save('prism', ['prism_data_paste']);
            }
            if (!_adoptText(text, meta.source !== 'sample')) {
                _setMsg('<span style="color:var(--red);">No valid data rows. '
                    + _escapeHTML((st.parseErrors || []).slice(0, 3).join(' · ')) + '</span>');
                var prev0 = _byId('prism_data_preview'), stats0 = _byId('prism_data_stats');
                if (prev0) prev0.innerHTML = NONE;
                if (stats0) stats0.innerHTML = NONE;
                return null;
            }
            if (meta.name) _rememberName(text, meta.name);
            st.fileName = meta.name || _nameForText(text);
            source = meta.source || (st.fileName ? 'file' : 'paste');
            if (source !== 'sample') _markFresh(text);
        }
        var fnl = _byId('prism_data_filename');
        if (fnl) fnl.textContent = st.fileName || '';
        _paintAll();
        if (_askKeys(st).length) {      // 6.1: nothing becomes the active dataset before the unit is known
            st.lastApplied = null; st.sheetOpen = st.source === 'workbook';
            st.askOver = { ds: W.PRiSM_dataset || null }; if (!useSheet) _markAsk(true);
            _renderPreview();
            _setMsg(_askHTML(st));
            if (typeof W.PRiSM_renderRail === 'function') { try { W.PRiSM_renderRail(); } catch (e) { /* ignore */ } }
            return null;
        }
        var ds = _buildDataset(true);
        if (!ds || !ds.t || !ds.t.length) {
            _renderPreview();
            _setMsg('<span style="color:var(--red);">Parsed ' + st.rawRows.length + ' rows but none are usable — check the column mapping, units and cleanup.</span>');
            return null;
        }
        ds.name = st.fileName || meta.name || 'Pasted data';
        ds.source = source;
        _commit(ds, source);
        _closePaste();
        // A workbook sheet is kept as canonical CSV text so a reload restores it.
        if (source === 'file' && st.source === 'workbook') _keepSheet(st, ds);
        else if (source !== 'sample') _keepCanonical(st, ds);
        _renderPreview();
        _renderRateOnlyBanner(ds);
        var ncols = st.rawRows[0] ? st.rawRows[0].length : 0;
        _setMsg('<span style="color:var(--green);">Parsed ' + st.rawRows.length + ' rows (' + ncols + ' cols). '
            + 'Dataset active: ' + ds.t.length + ' points' + (ds.p ? '' : ' (rates only)') + '.</span>'
            + (st.errors && st.errors.length ? ' <span style="color:var(--yellow);">' + st.errors.length + ' rows skipped.</span>' : '') + _keptHTML(st));
        return ds;
    }

    // ── a record that release 6.0 would read in another unit (review of 6.1, C60-1) ──
    // 6.0 reads the text again after a reload: a unit it does not know counts as psia (or bbl/d, Mscf/d, °F) there. The text that is kept therefore holds the
    // converted numbers, with a heading that both releases read the same way; every column stays. It is written only when a second reading gives the same record.
    var NEW61 = { pressure: { kPag: 1, MPag: 1, 'kg/cm2': 1, 'kg/cm2g': 1, mbar: 1, mbarg: 1 }, liquidRate: { 'm3/h': 1 }, gasRate: { 'm3/h': 1, 'e3m3/d': 1 }, temperature: { K: 1, R: 1 }, time: {} };
    var CANON = { time: ['h', 'h', 'Time'], pressure: ['psi', 'psia', 'Pressure'], liquidRate: ['bbl/d', 'bbl/d', 'Rate'], gasRate: ['Mscf/d', 'Mscf/d', 'Gas rate'], temperature: ['F', 'F', 'Temperature'] };
    var ROLE_HEAD = { pressure: 'Pressure', rate_o: 'Oil rate', rate_w: 'Water rate', rate_g: 'Gas rate', time: 'Time' };      // the other channels keep the role name that both releases map
    function _roleKey(st, role, gas) { return role === 'rate_o' || role === 'rate_w' ? 'rate' : role === 'rate' ? (gas ? 'rate_g' : 'rate') : role; }
    // the unit of a key as _buildDataset takes it: the surface and annulus pressure and the flowback rate follow the main one
    function _effUnit(units, k) { return units[k] || (k === 'pressure_surf' || k === 'pressure_ann' ? units.pressure : k === 'rate_fb' ? units.rate : k === 'temp' ? 'F' : DEFAULT_UNITS[k]); }
    function _unitRow(k, v) { var L = UNIT_KEYS[k][0]; return L.filter(function (u) { return u.v === v; })[0] || L[0]; }
    function _keepCanonical(st, ds) {
        st.keptNote = null;
        try {
            if (st.source !== 'paste' || !st.rawRows || !st.mapping || !ds) return;
            var saved = _loadShapeSettings(st.hash), i60 = PRiSM_inferColumnUnits(st.headers, st.mapping, st.dateCols), u60 = Object.assign({}, DEFAULT_UNITS, i60.units, (saved && saved.units) || {}), differs = !!i60.genericIsGas !== !!st.genericIsGas, from = [];
            var cols = st.rawRows[0].map(function (_, c) {
                var role = st.mapping[c] || (c === 0 && st.mapping.indexOf('time') === -1 ? 'time' : c === 1 && ds.p && st.mapping.indexOf('pressure') === -1 ? 'pressure' : ''), k = _roleKey(st, role, st.genericIsGas);
                if (!role || !UNIT_KEYS[k]) return { role: role };
                if (role === 'time' && st.units.time === 'date') return { role: role, date: true };
                var u = _unitRow(k, _effUnit(st.units, k)), k6 = _roleKey(st, role, i60.genericIsGas), v6 = _effUnit(u60, k6), fam = UNIT_KEYS[k][1], six = NEW61[fam][v6] ? UNIT_KEYS[k6][0][0] : _unitRow(k6, v6);
                if (u.factor !== six.factor || (u.offset || 0) !== (six.offset || 0)) { differs = true; from.push(u.label); }
                return { role: role, f: u.factor, o: u.offset || 0, fam: fam };
            });
            if (!differs) return;
            var names = {}, heads = cols.map(function (x, c) {
                var h = x.date ? 'Date' : x.fam ? (EXTRA_CHANNELS[x.role] ? x.role + '_converted (' : (x.role === 'rate' ? CANON[x.fam][2] : ROLE_HEAD[x.role]) + ' converted (') + CANON[x.fam][1] + ')' : String((st.headers && st.headers[c]) || 'Column ' + (c + 1)).replace(/[\t\r\n"]+/g, ' ').trim();
                while (names[h.toLowerCase()]) h = h.replace(/( \d+)?( \([^)]*\))?$/, function (m, n, u) { return ' ' + ((+n || 1) + 1) + (u || ''); });
                names[h.toLowerCase()] = 1; return h;
            });
            var lines = [heads.join('\t')].concat(st.rawRows.map(function (r) {
                return r.map(function (v, c) {
                    var x = cols[c]; if (typeof v !== 'number' || !isFinite(v)) return '';
                    if (st.dateCols && st.dateCols[c]) return new Date(v).toISOString().replace('T', ' ').replace('Z', '');
                    return String(x.fam ? v * x.f + x.o : v);
                }).join('\t');
            }));
            var text = lines.join('\n'), units = Object.assign({}, st.units), old = Object.assign({}, st);
            cols.forEach(function (x) { if (x.fam) units[_roleKey(st, x.role, st.genericIsGas)] = CANON[x.fam][0]; });
            var hash = _headerHash(heads, heads.length), set = { hash: hash, mapping: cols.map(function (x, c) { return x.role || st.mapping[c] || ''; }), units: units, ratePhase: st.ratePhase, cleanup: st.cleanup };
            _saveShapeSettings(set);
            // the second reading, as 6.0 does it
            var again = null;
            try { if (_adoptText(text, false)) again = _buildDataset(true, true); } finally { Object.keys(st).forEach(function (k) { if (!(k in old)) delete st[k]; }); Object.assign(st, old); }
            var same = function (a, b) { return (!a && !b) || (!!a && !!b && a.length === b.length && Array.prototype.every.call(a, function (v, i) { return v === b[i] || (v !== v && b[i] !== b[i]) || (v == null && b[i] !== b[i]) || Math.abs(v - b[i]) <= 1e-9 * Math.max(1, Math.abs(v)); })); };
            if (!again || !['t', 'p', 'q', 'pSurf', 'pAnn', 'T', 'qFB', 'period'].concat(Object.keys(EXTRA_CHANNELS).map(function (k) { return EXTRA_CHANNELS[k]; })).every(function (f) { return same(ds[f], again[f]); }) || again.rateUnit !== ds.rateUnit) { st.keptNote = 'Release 6.0 and older read this record in other units: open it only in this release.'; return; }
            var ta = _byId('prism_data_paste');
            if (ta) { ta.value = text; _save('prism', ['prism_data_paste']); } else _persistText(text);
            if (st.fileName) _rememberName(text, st.fileName);
            _markFresh(text);
            st.keptNote = 'The box now holds the converted numbers (from ' + from.filter(function (x, i) { return from.indexOf(x) === i; }).join(', ') + '), so that older releases read the same data.';
        } catch (e) { try { if (typeof console !== 'undefined' && console.warn) console.warn('[PRiSM] converted copy not written', e); } catch (e2) { /* ignore */ } }
    }
    function _keptHTML(st) { var n = st.keptNote; return n ? ' <span style="color:var(--text2);">' + _escapeHTML(n) + '</span>' : ''; }
    // the reason while a loaded file waits for its unit and the record of before is still the active one, else ''
    W.PRiSM_importPending = function PRiSM_importPending() {
        var st = _getState(), ds = W.PRiSM_dataset || null, o = _textNoteGet();
        if (!(o && o.ask) && !(_askKeys(st).length && st.askOver && st.askOver.ds === ds)) return '';
        return 'The file loaded last waits for its unit (step \u2460, Units)' + (ds ? ': the record still in use is the one before, "' + String(ds.name || 'loaded data').slice(0, 60) + '", ' + (ds.t || []).length + ' points.' : '.');
    };

    function _keepSheet(st, ds) {
        var csv = _datasetToCSV(ds);
        var ta2 = _byId('prism_data_paste');
        if (ta2) { ta2.value = csv; _save('prism', ['prism_data_paste']); } else _persistText(csv);
        _rememberName(csv, ds.name);
        st.wbCsvHash = _fnv(csv);
        st.sheetOpen = false;
    }

    function _datasetToCSV(ds) {
        var cols = ['time'], get = [function (i) { return ds.t[i]; }];
        if (ds.p) { cols.push('pressure'); get.push(function (i) { return ds.p[i]; }); }
        if (ds.q) { cols.push(ds.rateUnit === 'Mscf/d' ? 'gas rate' : 'rate'); get.push(function (i) { return ds.q[i]; }); }
        var lines = [cols.join(',')];
        for (var i = 0; i < ds.t.length; i++) {
            lines.push(get.map(function (g) { var v = g(i); return (v == null || !isFinite(v)) ? '' : String(v); }).join(','));
        }
        return lines.join('\n');
    }

    W.PRiSM_doParseData = function PRiSM_doParseData(arg) {
        return _enhParse(typeof arg === 'string' ? arg : undefined);
    };

    // API compatibility: build with the current settings and commit.
    W.PRiSM_doUseData = function PRiSM_doUseData() {
        var st = _getState();
        if (!st.rawRows || !st.rawRows.length) return _enhParse();
        if (_askKeys(st).length) { _setMsg(_askHTML(st)); return null; }
        var ds = _buildDataset(true);
        if (!ds || !ds.t || !ds.t.length) {
            _setMsg('<span style="color:var(--red);">No usable rows after cleanup. Loosen the filter or time range.</span>');
            return null;
        }
        ds.name = st.fileName || 'Pasted data';
        ds.source = st.fileName ? 'file' : 'paste';
        _commit(ds, ds.source);
        if (st.sheetOpen && st.source === 'workbook') _keepSheet(st, ds);
        else _keepCanonical(st, ds);
        _renderPreview();
        _renderRateOnlyBanner(ds);
        _setMsg('<span style="color:var(--green);">Dataset of ' + ds.t.length + ' points active.</span>' + _keptHTML(st));
        return ds;
    };

    // Text → dataset through this pipeline, adopted into the Data tab state
    // (and repainted when the tab is on screen). Does NOT commit — the caller
    // (01-foundation seed / restore) does.
    function PRiSM_datasetFromText(text, meta) {
        meta = meta || {};
        var st = _getState();
        text = String(text == null ? '' : text);
        if (!_adoptText(text, meta.source !== 'sample' && _isFresh(text))) return null;
        _askAgain(st, text);
        if (_askKeys(st).length) return null;      // loaded in 6.1 with a unit that was never picked
        if (meta.name) _rememberName(text, meta.name);
        st.fileName = meta.name || _nameForText(text);
        var ta = _byId('prism_data_paste');
        if (ta && ta.value !== text) ta.value = text;
        var ds = _buildDataset(true);
        if (!ds || !ds.t || !ds.t.length) return null;
        ds.name = st.fileName || 'Pasted data';
        if (meta.source) ds.source = meta.source;
        if (_byId('prism_map_card')) {
            var fnl = _byId('prism_data_filename');
            if (fnl) fnl.textContent = (meta.source === 'sample') ? '' : (st.fileName || '');
            _paintAll();
            _renderPreview();
            _renderRateOnlyBanner(ds);
        }
        return ds;
    }


    // =======================================================================
    // SECTION 10 — SHEET PICKER + COLUMN MAPPER UI
    // =======================================================================

    function PRiSM_renderSheetPicker() {
        var st = _getState();
        var card = _byId('prism_sheet_card');
        var sel = _byId('prism_sheet_pick');
        if (!card || !sel || !st.workbook) return;
        card.style.display = 'block';
        sel.innerHTML = '';
        st.workbook.sheets.forEach(function (s, i) {
            var o = document.createElement('option');
            o.value = String(i);
            o.textContent = s.name + (s.empty ? ' (empty)' : ' — ' + s.rows.length + ' rows');
            if (i === st.sheetIdx) o.selected = true;
            sel.appendChild(o);
        });
        sel.onchange = function () {
            st.sheetIdx = parseInt(sel.value, 10);
            st.source = 'workbook';
            _adoptSheet(st);
            _enhParse(undefined, { fromWorkbook: true });
        };
    }

    function PRiSM_renderColumnMapper() {
        var st = _getState();
        var card = _byId('prism_map_card');
        var grid = _byId('prism_map_grid');
        if (!card || !grid || !st.rawRows || !st.rawRows.length) return;
        card.style.display = 'block';
        var ncols = st.rawRows[0].length;
        _unitsHome();
        var rows = '';
        for (var c = 0; c < ncols; c++) {
            var label = (st.headers && st.headers[c]) ? st.headers[c] : ('Column ' + (c + 1));
            var preview = [];
            for (var r = 0; r < Math.min(3, st.rawRows.length); r++) {
                var v = st.rawRows[r][c];
                preview.push((st.dateCols && st.dateCols[c] && isFinite(v)) ? new Date(v).toISOString().slice(0, 16).replace('T', ' ') : _fmt(v, 3));
            }
            var optsHTML = ROLES.map(function (ro) {
                return '<option value="' + ro.v + '"' + (st.mapping[c] === ro.v ? ' selected' : '') + '>' + ro.label + '</option>';
            }).join('');
            rows += '<tr><td><label for="prism_mapcol_' + c + '" title="' + _escapeHTML(String(label)) + '">' + _escapeHTML(String(label)) + '</label></td>'
                + '<td><select id="prism_mapcol_' + c + '" data-mapcol="' + c + '">' + optsHTML + '</select></td>'
                + '<td data-unit-of="' + c + '"></td>'
                + '<td class="prism-ex" title="e.g. ' + _escapeHTML(preview.join(', ')) + '">' + _escapeHTML(preview[0] == null ? '' : preview[0]) + '</td></tr>';
        }
        grid.innerHTML = '<table><thead><tr><th>Column</th><th>Holds</th><th>Unit</th><th>First value</th></tr></thead><tbody>' + rows + '</tbody></table>';
        grid.querySelectorAll('select[data-mapcol]').forEach(function (s) {
            s.onchange = function () {
                var i = parseInt(s.dataset.mapcol, 10);
                st.mapping[i] = s.value;
                if (apply) apply.onclick();      // a choice counts at once
            };
        });
        var apply = _byId('prism_map_apply');
        var reset = _byId('prism_map_reset');
        if (apply) apply.onclick = function () {
            var inf = _readUnits(st.headers, st.mapping, st.dateCols);
            st.fresh = true;
            st.unknown = {};
            Object.keys(inf.unknown).forEach(function (k) { if (st.unitSource[k] !== 'user' && st.unitSource[k] !== 'saved') st.unknown[k] = inf.unknown[k]; });
            if (_askKeys(st).length) { PRiSM_renderUnitPickers(); _setMsg(_askHTML(st)); return; }
            if (st.source === 'paste') { var taF = _byId('prism_data_paste'); if (taF) _markFresh(taF.value); }
            Object.keys(inf.units).forEach(function (k) {
                if (st.unitSource[k] !== 'user' && st.unitSource[k] !== 'saved') { st.units[k] = inf.units[k]; st.unitSource[k] = inf.source[k]; }
            });
            st.genericIsGas = !!inf.genericIsGas;
            _saveShapeSettings(st);
            PRiSM_renderUnitPickers();
            _recommit('Columns set.');
        };
        if (reset) reset.onclick = function () {
            var before = JSON.stringify(st.mapping || []);
            st.mapping = PRiSM_autoMapColumns(st.headers, st.rawRows, st.dateCols);
            var changed = JSON.stringify(st.mapping || []) !== before;
            PRiSM_renderColumnMapper();
            PRiSM_renderUnitPickers();
            if (changed) _byId('prism_map_apply').onclick();
            else _setMsg('<span style="color:var(--text2);">Columns re-detected — no change to the mapping.</span>');
        };
    }

    // Rebuild with the current settings and commit (mapping / units / phase /
    // cleanup changes all change the dataset).
    function _recommit(note) {
        var ds = W.PRiSM_doUseData();
        if (ds && note) {
            _setMsg('<span style="color:var(--green);">' + _escapeHTML(note) + ' Dataset active: ' + ds.t.length + ' points.</span>' + _keptHTML(_getState()));
        }
        return ds;
    }


    // =======================================================================
    // SECTION 11 — UNITS + CLEANUP UI
    // =======================================================================

    function _ratePhasesPresent(st) {
        var m = st.mapping || [];
        var out = [];
        if (m.indexOf('rate') !== -1) out.push({ v: 'rate', label: st.genericIsGas ? 'Rate column (gas)' : 'Rate column' });
        if (m.indexOf('rate_o') !== -1) out.push({ v: 'oil', label: 'Oil' });
        if (m.indexOf('rate_g') !== -1) out.push({ v: 'gas', label: 'Gas' });
        if (m.indexOf('rate_w') !== -1) out.push({ v: 'water', label: 'Water' });
        return out;
    }

    // The unit lists stand in the row of the column they belong to. A second column of the same quantity follows the first one, a surface
    // or annulus pressure and a flow-back rate follow the pressure and the rate until a unit of their own was picked.
    var OWN_LIST = { time: 1, pressure: 1, rate: 1, rate_g: 1 };
    function _unitsHome() {
        var home = _byId('prism_units_home'), ask = _byId('prism_unit_ask');
        if (home) Object.keys(OWN_LIST).forEach(function (k) { var e = _byId('prism_unit_' + k); if (e && e.parentNode !== home) home.appendChild(e); });
        if (ask) ['pressure_surf', 'pressure_ann', 'rate_fb', 'temp'].forEach(function (k) { var e = _byId('prism_unit_' + k); if (e && e.parentNode !== ask) ask.appendChild(e); });
    }
    function _unitsToRows() {
        var st = _getState(), grid = _byId('prism_map_grid'), used = {};
        if (!grid) return;
        (st.mapping || []).forEach(function (role, c) {
            var cell = grid.querySelector('[data-unit-of="' + c + '"]'), k = _roleKey(st, role, st.genericIsGas);
            if (!cell) return;
            while (cell.firstChild) cell.removeChild(cell.firstChild);
            if (!UNIT_KEYS[k]) return;
            var e = !used[k] && _byId('prism_unit_' + k), n = _effUnit(st.units, k);
            if (e) { used[k] = 1; cell.appendChild(e); }
            else { var u = _unitRow(k, n); cell.textContent = u ? u.label : ''; }
        });
    }
    function PRiSM_renderUnitPickers() {
        var st = _getState();
        var card = _byId('prism_units_card');
        if (!card) return;
        card.style.display = 'block';
        var fill = function (selId, list, current, key) {
            var s = _byId(selId);
            if (!s) return;
            var open = !!(st.unknown && st.unknown[key]);
            s.classList.toggle('is-open', open);
            s.innerHTML = (open ? '<option value="" selected>— pick the unit —</option>' : '') + list.filter(function (u) {
                return !open && list.some(function (x) { return x.v === current && x.same; }) ? u.v === current || !list.some(function (x) { return x.v === current && x.same === u.v; }) : !u.same;
            }).map(function (u) {
                return '<option value="' + u.v + '"' + (!open && u.v === current ? ' selected' : '') + '>' + u.label + '</option>';
            }).join('');
            s.onchange = function () {
                if (!s.value) return;
                st.units[key] = s.value;
                st.unitSource[key] = 'user';
                if (st.unknown) delete st.unknown[key];
                _saveShapeSettings(st);
                _showUnitMsg();
                _recommit('Units updated.');
            };
        };
        _unitsHome();
        fill('prism_unit_time',     TIME_UNITS,      st.units.time,     'time');
        fill('prism_unit_pressure', PRESSURE_UNITS,  st.units.pressure, 'pressure');
        fill('prism_unit_rate',     RATE_UNITS_LIQ,  st.units.rate,     'rate');
        fill('prism_unit_rate_g',   RATE_UNITS_GAS,  st.units.rate_g,   'rate_g');
        // the other channels have a unit box only when their heading leaves the unit open
        var ask = _byId('prism_unit_ask'), more = ['pressure_surf', 'pressure_ann', 'rate_fb', 'temp'].filter(function (k) { return (st.unknown && st.unknown[k]) || st.unitSource[k] === 'user'; });
        if (ask) {
            ask.innerHTML = more.map(function (k) { return '<select id="prism_unit_' + k + '" aria-label="Unit: ' + _escapeHTML(UNIT_KEYS[k][2]) + '"></select>'; }).join('');
            more.forEach(function (k) { fill('prism_unit_' + k, UNIT_KEYS[k][0], st.units[k], k); });
        }

        _unitsToRows();
        var phases = _ratePhasesPresent(st);
        var item = _byId('prism_rate_phase_item'), ps = _byId('prism_rate_phase');
        if (item && ps) {
            item.style.display = phases.length > 1 ? '' : 'none';
            ps.innerHTML = '<option value="auto">Automatic</option>' + phases.map(function (p) {
                return '<option value="' + p.v + '">' + p.label + '</option>';
            }).join('');
            ps.value = st.ratePhase || 'auto';
            ps.onchange = function () {
                st.ratePhase = ps.value;
                _saveShapeSettings(st);
                _recommit('Rate column changed.');
            };
        }
        _showUnitMsg();
    }

    function _showUnitMsg() {
        var st = _getState();
        var msg = _byId('prism_unit_msg');
        if (!msg) return;
        var u = TIME_UNITS.find(function (x) { return x.v === st.units.time; });
        var tLabel = u ? u.label : st.units.time;
        var parts = [], open = function (k) { return !!(st.unknown && st.unknown[k]); };
        if (st.units.time === 'date') parts.push('Time: date/time stamps → hours from the first stamp');
        else if (open('time')) parts.push('Time: unit not picked');
        else parts.push('Time: ' + tLabel + ' → hours' + (st.unitSource.time === 'header' ? ' (from the header)' : ''));
        var m = st.mapping || [], has = function (r) { return m.some(function (x) { return r.test(x || ''); }); };
        if (has(/^pressure/)) parts.push(open('pressure') ? 'Pressure: unit not picked' : 'Pressure: ' + st.units.pressure + ' → psia');
        if (has(/^rate(_o|_w|_fb)?$/) && !(st.genericIsGas && !has(/^rate_(o|w|fb)$/))) parts.push(open('rate') ? 'Liquid: unit not picked' : 'Liquid: ' + st.units.rate + ' → STB/d');
        if (has(/^rate_g$/) || (st.genericIsGas && has(/^rate$/))) parts.push(open('rate_g') ? 'Gas: unit not picked' : 'Gas: ' + st.units.rate_g + ' → Mscf/d');
        var html = _escapeHTML(parts.join(' · '));
        var mapsTime = (st.mapping || []).indexOf('time') !== -1;
        if (mapsTime && !st.unitSource.time && st.units.time === 'h') {
            html = '<span style="color:var(--yellow);">The time unit could not be read from the file — hours assumed. Change it above if the time column is in other units.</span><br>' + html;
        }
        // 6.1: what a heading leaves open is said, with one press to change it
        var R = _readUnits(st.headers, st.mapping, st.dateCols), say = [], abs = [];
        R.bare.forEach(function (b) { if ((st.units[b.key] || st.units.pressure) === b.v && !(st.unknown && st.unknown[b.key])) abs.push(b); });
        var names = function (a) { return a.map(function (b) { return '"' + _escapeHTML(b.hd.slice(0, 40)) + '"'; }).join(', '); }, said = abs.length ? names(abs) + ' read as absolute.' : '';
        var none = st.fresh ? R.none.filter(function (b) { return (st.units[b.key] || st.units.pressure) === 'psi' && !st.unitSource[b.key]; }) : [];
        if (none.length) { said += (said ? ' ' : '') + names(none) + (none.length > 1 ? ' give' : ' gives') + ' no unit: read as psia.'; abs = abs.concat(none); }
        if (abs.length) say.push('<span style="color:var(--yellow);">' + said + '</span> <button class="btn btn-secondary" id="prism_unit_gauge" type="button">Read as gauge</button>');
        R.mixed.forEach(function (x) { say.push('<span style="color:var(--yellow);">' + _escapeHTML(x) + '.</span>'); });
        if (_askKeys(st).length) say.push(_askHTML(st));
        else Object.keys(R.unknown).concat(Object.keys(R.units)).forEach(function (k) {      // stored before 6.1, or a saved choice: not what the heading says
            var x = R.unknown[k], used = st.units[k], L = UNIT_KEYS[k] && UNIT_KEYS[k][0], a = L && L.filter(function (u) { return u.v === used; })[0], b = !x && L ? L.filter(function (u) { return u.v === R.units[k]; })[0] : null;
            if (!a || st.unitSource[k] === 'user' || k === 'time' && used === 'date') return;
            if (x) say.push('<span style="color:var(--yellow);">"' + _escapeHTML(x.hd.slice(0, 40)) + '" is read as ' + a.label + ', as stored. Pick the unit above to change it.</span>');
            else if (b && a.factor && b.factor && (Math.abs(a.factor / b.factor - 1) > 1e-6 || (b.offset && !a.offset))) say.push('<span style="color:var(--yellow);">The heading says ' + b.label + ', the data is read as ' + a.label + ', as stored. Pick the unit above to change it.</span>');
        });
        if (say.length) html = say.join('<br>') + '<br>' + html;
        msg.innerHTML = html;
        var gb = _byId('prism_unit_gauge');
        if (gb) gb.onclick = function () {
            abs.forEach(function (b) { st.units[b.key] = GAUGE_TWIN[b.v] || b.v; st.unitSource[b.key] = 'user'; });
            _saveShapeSettings(st);
            PRiSM_renderUnitPickers();
            _recommit('Pressure read as gauge.');
        };
    }

    function PRiSM_renderCleanupPanel() {
        var st = _getState();
        var card = _byId('prism_clean_card');
        if (!card) return;
        card.style.display = 'block';
        var f = _byId('prism_clean_filter'); if (f) f.value = st.cleanup.filter;
        var d = _byId('prism_clean_decim');  if (d) d.value = st.cleanup.decim;
        var n = _byId('prism_clean_decimN'); if (n) n.value = String(st.cleanup.decimN);
        var b = _byId('prism_clean_bin');    if (b) b.value = String(st.cleanup.decimBinMin);
        var ts = _byId('prism_clean_tstart'); if (ts) ts.value = st.cleanup.tStart;
        var te = _byId('prism_clean_tend');   if (te) te.value = st.cleanup.tEnd;

        if (f) f.onchange = function () { st.cleanup.filter = f.value; };
        if (d) d.onchange = function () { st.cleanup.decim  = d.value; };
        if (n) n.oninput  = function () { st.cleanup.decimN = parseFloat(n.value) || 5; st.cleanup.decimTarget = st.cleanup.decimN; };
        if (b) b.oninput  = function () { st.cleanup.decimBinMin = parseFloat(b.value) || 5; };
        if (ts) ts.oninput = function () { st.cleanup.tStart = ts.value; };
        if (te) te.oninput = function () { st.cleanup.tEnd   = te.value; };

        var prev = _byId('prism_clean_preview');
        var apply = _byId('prism_clean_apply');
        if (prev) prev.onclick = function () { _previewCleanup(); };
        if (apply) apply.onclick = function () {
            _saveShapeSettings(st);
            var ds = _recommit('Cleanup applied.');
            var msg = _byId('prism_clean_msg');
            if (msg) msg.innerHTML = ds ? '<span style="color:var(--green);">Cleanup applied: ' + ds.t.length + ' points.</span>'
                                        : '<span style="color:var(--red);">No points left — loosen the settings.</span>';
        };
    }

    function _previewCleanup() {
        var before = _buildDataset(false, true);
        var after  = _buildDataset(true, true);
        var msg = _byId('prism_clean_msg');
        if (msg) msg.innerHTML = (before && after)
            ? ('<span style="color:var(--text2);">Before: ' + (before.t ? before.t.length : 0)
               + ' points → After: ' + (after.t ? after.t.length : 0) + ' points</span>')
            : '<span style="color:var(--red);">Nothing to preview.</span>';
        var cvs = _byId('prism_clean_canvas');
        if (!cvs || !after || !after.t || !after.t.length) return;
        cvs.style.display = 'block';
        _drawTinyCurve(cvs, after.t, after.p || after.q || after.t);
    }

    function _drawTinyCurve(cvs, x, y) {
        var ctx = cvs.getContext && cvs.getContext('2d');
        if (!ctx) return;
        var Wd = cvs.width, H = cvs.height;
        ctx.clearRect(0, 0, Wd, H);
        var pad = 6;
        var xMin = _aMin(x), xMax = _aMax(x);
        var yMin = Infinity, yMax = -Infinity;
        for (var i = 0; i < y.length; i++) { if (isFinite(y[i])) { if (y[i] < yMin) yMin = y[i]; if (y[i] > yMax) yMax = y[i]; } }
        if (!isFinite(xMin) || xMin === xMax) xMax = xMin + 1;
        if (!isFinite(yMin) || yMin === yMax) yMax = yMin + 1;
        ctx.strokeStyle = '#f0883e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (var k = 0; k < x.length; k++) {
            var px = pad + (Wd - 2 * pad) * (x[k] - xMin) / (xMax - xMin);
            var py = H - pad - (H - 2 * pad) * (y[k] - yMin) / (yMax - yMin);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();
    }


    // =======================================================================
    // SECTION 12 — BUILD DATASET (mapping + units + cleanup)
    // =======================================================================

    function _buildDataset(applyCleanup, dryRun) {
        var st = _getState();
        if (!st.rawRows || !st.rawRows.length) return null;
        var rows = st.rawRows;
        var ncols = rows[0].length;

        var idx = { time: -1, pressure: -1, rate: -1, rate_o: -1, rate_g: -1, rate_w: -1, period: -1,
                    pressure_surf: -1, pressure_ann: -1, temp: -1, rate_fb: -1 };
        for (var c = 0; c < ncols; c++) {
            var role = st.mapping[c];
            if (role && idx[role] === -1) idx[role] = c;
        }
        var anyRate = idx.rate >= 0 || idx.rate_o >= 0 || idx.rate_g >= 0 || idx.rate_w >= 0;
        if (idx.time < 0) {
            var free0 = !st.mapping[0];
            if (!free0) return null;
            idx.time = 0;
        }
        // Classic default: column 1 is pressure — only when nothing else is
        // mapped and column 1 is not assigned to another role.
        if (idx.pressure < 0 && !anyRate && ncols > 1 && !st.mapping[1] && idx.time !== 1) idx.pressure = 1;

        var col = function (k) { return k >= 0 ? rows.map(function (r) { return r[k]; }) : null; };
        var rawT = col(idx.time);
        var rawP = col(idx.pressure);
        var rawQ = col(idx.rate);
        var rawO = col(idx.rate_o);
        var rawG = col(idx.rate_g);
        var rawW = col(idx.rate_w);
        var rawPer = col(idx.period);

        var psigConv = {};
        var presUnit = function (u) { return PRESSURE_UNITS.find(function (x) { return x.v === u; }) || PRESSURE_UNITS[0]; };
        if (rawP && presUnit(st.units.pressure).offset) psigConv.p = presUnit(st.units.pressure).offset;
        var extra = {};
        Object.keys(EXTRA_CHANNELS).forEach(function (role) {
            var raw = col(idx[role]);
            if (!raw) return;
            var field = EXTRA_CHANNELS[role];
            if (role === 'pressure_surf' || role === 'pressure_ann') {
                var pu = st.units[role] || st.units.pressure;
                extra[field] = PRiSM_convertPressure(raw, pu).values;
                if (presUnit(pu).offset) psigConv[field] = presUnit(pu).offset;
            } else if (role === 'rate_fb') {
                extra[field] = PRiSM_convertRate(raw, st.units.rate_fb || st.units.rate, false).values;
            } else {
                var tu = TEMP_UNITS.filter(function (x) { return x.v === st.units.temp; })[0];
                extra[field] = (tu && tu.v !== 'F') ? raw.map(function (v) { return v * tu.factor + tu.offset; }) : raw.slice();
            }
        });

        var tConv = PRiSM_convertTime(rawT, st.units.time);
        var t = tConv.hours;
        var p = rawP ? PRiSM_convertPressure(rawP, st.units.pressure).values : null;
        var qGen = rawQ ? (st.genericIsGas ? PRiSM_convertRate(rawQ, st.units.rate_g, true).values
                                            : PRiSM_convertRate(rawQ, st.units.rate, false).values) : null;
        var qo = rawO ? PRiSM_convertRate(rawO, st.units.rate, false).values : null;
        var qg = rawG ? PRiSM_convertRate(rawG, st.units.rate_g, true).values : null;
        var qw = rawW ? PRiSM_convertRate(rawW, st.units.rate, false).values : null;

        // Rate used for analysis: the picked phase, else generic → oil → gas → water.
        var cand = { rate: qGen, oil: qo, gas: qg, water: qw };
        var phase = st.ratePhase || 'auto';
        var order = ['rate', 'oil', 'gas', 'water'];
        if (phase !== 'auto' && cand[phase]) order = [phase];
        var q = null, qPhase = null;
        for (var oi = 0; oi < order.length; oi++) { if (cand[order[oi]]) { q = cand[order[oi]]; qPhase = order[oi]; break; } }
        var qIsGas = (qPhase === 'gas') || (qPhase === 'rate' && st.genericIsGas);

        // Valid rows: finite time, and finite pressure (or rate, for rate-only data).
        var indices = [];
        for (var i = 0; i < t.length; i++) {
            if (!isFinite(t[i])) continue;
            if (p) { if (!isFinite(p[i])) continue; }
            else if (q && !isFinite(q[i])) continue;
            indices.push(i);
        }
        // Keep time increasing (logger exports are sometimes newest-first).
        var sorted = false;
        for (var s2 = 1; s2 < indices.length; s2++) {
            if (t[indices[s2]] < t[indices[s2 - 1]]) { sorted = true; break; }
        }
        if (sorted) indices.sort(function (a, b) { return (t[a] - t[b]) || (a - b); });

        if (applyCleanup) {
            var tStart = parseFloat(st.cleanup.tStart);
            var tEnd   = parseFloat(st.cleanup.tEnd);
            indices = indices.filter(function (k) {
                if (isFinite(tStart) && t[k] < tStart) return false;
                if (isFinite(tEnd)   && t[k] > tEnd)   return false;
                return true;
            });
            var sig = p || q;
            if (sig && st.cleanup.filter !== 'none') {
                var sub = indices.map(function (k) { return sig[k]; });
                var keep = null;
                if (st.cleanup.filter === 'mad') keep = PRiSM_filterMAD(sub, 5);
                else if (st.cleanup.filter === 'hampel') keep = PRiSM_filterHampel(sub, 7, 3);
                else if (st.cleanup.filter === 'ma') {
                    var smoothed = PRiSM_filterMovingAvg(sub, 5);
                    indices.forEach(function (k, j) { sig[k] = smoothed[j]; });
                }
                if (keep) indices = indices.filter(function (_, j) { return keep[j]; });
            }
            if (st.cleanup.decim === 'nth') {
                indices = PRiSM_decimateNth(t, indices, Math.max(2, Math.floor(st.cleanup.decimN)));
            } else if (st.cleanup.decim === 'log') {
                indices = PRiSM_decimateLog(t, indices, Math.max(10, Math.floor(st.cleanup.decimTarget)));
            } else if (st.cleanup.decim === 'bin') {
                indices = PRiSM_decimateTimeBin(t, indices, Math.max(0.1, st.cleanup.decimBinMin));
            }
        }

        var pickAt = function (arr) { return indices.map(function (k) { return arr[k]; }); };
        var ds = { t: pickAt(t) };
        ds.p = p ? pickAt(p) : null;
        ds.q = q ? pickAt(q) : null;
        if (qo || qg || qw) ds.phases = {
            oil:   qo ? pickAt(qo) : null,
            gas:   qg ? pickAt(qg) : null,
            water: qw ? pickAt(qw) : null
        };
        if (rawPer) ds.period = pickAt(rawPer);
        Object.keys(extra).forEach(function (field) { ds[field] = pickAt(extra[field]); });
        // psig / barg columns converted with the fixed +14.696 psi offset
        if (Object.keys(psigConv).length) ds.meta = { psigConverted: psigConv };
        ds.timeUnit = 'h';
        ds.timeUnitOriginal = st.units.time;
        if (ds.q) {
            ds.rateUnit = qIsGas ? 'Mscf/d' : 'STB/d';
            ds.ratePhase = qPhase === 'rate' ? (st.genericIsGas ? 'gas' : 'liquid') : qPhase;
        }

        if (!dryRun) { st.lastApplied = ds; st.sorted = sorted; }
        return ds;
    }


    // =======================================================================
    // SECTION 13 — PREVIEW TABLE + STATS
    // =======================================================================

    function PRiSM_renderPreview() {
        var st = _getState();
        var ds = st.lastApplied;
        var prev = _byId('prism_data_preview');
        var statsEl = _byId('prism_data_stats');
        if (!prev || !statsEl) return;
        if (!ds || !ds.t || !ds.t.length) {
            prev.innerHTML = NONE;
            statsEl.innerHTML = NONE;
            return;
        }

        var qLabel = 'Rate for analysis (' + (ds.rateUnit || 'STB/d') + ')';
        var cols = [];
        cols.push({ label: ROLE_LABELS.time, values: ds.t });
        if (ds.p) cols.push({ label: ROLE_LABELS.pressure, values: ds.p });
        if (ds.q) cols.push({ label: qLabel, values: ds.q });
        if (ds.phases) {
            if (ds.phases.oil && ds.phases.oil !== ds.q)     cols.push({ label: ROLE_LABELS.rate_o, values: ds.phases.oil });
            if (ds.phases.gas && ds.phases.gas !== ds.q)     cols.push({ label: ROLE_LABELS.rate_g, values: ds.phases.gas });
            if (ds.phases.water && ds.phases.water !== ds.q) cols.push({ label: ROLE_LABELS.rate_w, values: ds.phases.water });
        }
        if (ds.period) cols.push({ label: ROLE_LABELS.period, values: ds.period });

        var N = ds.t.length;
        var tMin = _aMin(ds.t);
        var tMax = _aMax(ds.t);
        var dts = [];
        for (var i = 1; i < ds.t.length; i++) dts.push(ds.t[i] - ds.t[i - 1]);
        var dtSorted = dts.slice().sort(function (a, b) { return a - b; });
        var medianDt = dtSorted.length ? dtSorted[Math.floor(dtSorted.length / 2)] : NaN;
        var gaps = 0;
        if (medianDt > 0) dts.forEach(function (d) { if (d > 10 * medianDt) gaps++; });

        // Rate periods: jumps larger than 1 % of the largest rate.
        var periodCount = 1;
        var rateForPeriod = ds.q || (ds.phases && (ds.phases.oil || ds.phases.gas || ds.phases.water));
        if (rateForPeriod) {
            var maxRate = 0;
            rateForPeriod.forEach(function (v) { if (isFinite(v) && Math.abs(v) > maxRate) maxRate = Math.abs(v); });
            var thresh = 0.01 * maxRate;
            for (var k = 1; k < rateForPeriod.length; k++) {
                if (Math.abs(rateForPeriod[k] - rateForPeriod[k - 1]) > thresh) periodCount++;
            }
        } else if (ds.period) {
            periodCount = new Set(ds.period).size;
        }

        var statsHTML = '<div class="rbox" style="margin-bottom:0;">';
        statsHTML += '<div class="rrow"><span class="rl">N points</span><span class="rv">' + N + '</span></div>';
        statsHTML += '<div class="rrow"><span class="rl">Time (h)</span><span class="rv">' + _fmt(tMin, tMax > 100 ? 2 : 4) + ' to ' + _fmt(tMax, tMax > 100 ? 2 : 4) + '</span></div>';
        statsHTML += '<div class="rrow"><span class="rl">Median Δt</span><span class="rv">' + _fmt(medianDt, 5) + ' h</span></div>';
        if (gaps) statsHTML += '<div class="rrow"><span class="rl" style="color:var(--yellow);">Gaps (over 10 × median Δt)</span><span class="rv">' + gaps + '</span></div>';
        if (ds.p) {
            var pMin = _aMin(ds.p), pMax = _aMax(ds.p);
            statsHTML += '<div class="rrow"><span class="rl">Pressure (psia)</span><span class="rv">' + _fmt(pMin, 1) + ' to ' + _fmt(pMax, 1) + '</span></div>';
        } else {
            statsHTML += '<div class="rrow"><span class="rl">Pressure</span><span class="rv">— (rates only)</span></div>';
        }
        if (rateForPeriod) {
            statsHTML += '<div class="rrow"><span class="rl">Rate periods (auto)</span><span class="rv">' + periodCount + '</span></div>';
        }
        if (st.sorted) statsHTML += '<div class="rrow"><span class="rl" style="color:var(--yellow);">Rows re-ordered</span><span class="rv">by time</span></div>';
        if (st.errors && st.errors.length) statsHTML += '<div class="rrow"><span class="rl" style="color:var(--yellow);">Warnings</span><span class="rv">' + st.errors.length + ' rows skipped</span></div>';
        statsHTML += '</div>';
        statsEl.innerHTML = statsHTML;

        var html = '<table class="dtable"><thead><tr>';
        cols.forEach(function (c) { html += '<th>' + _escapeHTML(c.label) + '</th>'; });
        html += '</tr></thead><tbody>';
        var head = Math.min(10, N);
        var tail = N > 15 ? 5 : 0;
        var cell = function (v) { return '<td>' + (typeof v === 'number' ? _fmt(v, 4) : _escapeHTML(String(v == null ? '' : v))) + '</td>'; };
        for (var ii = 0; ii < head; ii++) {
            html += '<tr>';
            cols.forEach(function (c) { html += cell(c.values[ii]); });
            html += '</tr>';
        }
        if (tail) {
            html += '<tr><td colspan="' + cols.length + '" style="text-align:center; color:var(--text3); font-style:italic;">… ' + (N - head - tail) + ' rows omitted …</td></tr>';
            for (var jj = N - tail; jj < N; jj++) {
                html += '<tr>';
                cols.forEach(function (c) { html += cell(c.values[jj]); });
                html += '</tr>';
            }
        }
        html += '</tbody></table>';
        prev.innerHTML = html;
    }
    var _renderPreview = PRiSM_renderPreview;

    function _escapeHTML(s) {
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }


    // =======================================================================
    // EXPORT — helpers for other layers and tests.
    // =======================================================================
    W.PRiSM_renderDataTabEnhanced = PRiSM_renderDataTabEnhanced;
    W.PRiSM_datasetFromText       = PRiSM_datasetFromText;
    W.PRiSM_parseTextEnhanced     = PRiSM_parseTextEnhanced;
    W.PRiSM_lasToText             = PRiSM_lasToText;
    W.PRiSM_autoMapColumns        = PRiSM_autoMapColumns;
    W.PRiSM_inferColumnUnits      = PRiSM_inferColumnUnits;
    W.PRiSM_convertTime           = PRiSM_convertTime;
    W.PRiSM_convertPressure       = PRiSM_convertPressure;
    W.PRiSM_convertRate           = PRiSM_convertRate;
    W.PRiSM_filterMAD             = PRiSM_filterMAD;
    W.PRiSM_filterMovingAvg       = PRiSM_filterMovingAvg;
    W.PRiSM_filterHampel          = PRiSM_filterHampel;
    W.PRiSM_decimateNth           = PRiSM_decimateNth;
    W.PRiSM_decimateLog           = PRiSM_decimateLog;
    W.PRiSM_decimateTimeBin       = PRiSM_decimateTimeBin;
    W.PRiSM_loadXLSX              = PRiSM_loadXLSX;
    W.PRiSM_parseWorkbook         = PRiSM_parseWorkbook;
    W.PRiSM_dataTabState          = function () { return _getState(); };


    // =======================================================================
    // SELF-TEST
    // =======================================================================
    // === SELF-TEST ===
    (function PRiSM_dataEnhSelfTest() {
        var log = (typeof console !== 'undefined' && console.log) ? console.log.bind(console) : function () {};
        var err = (typeof console !== 'undefined' && console.error) ? console.error.bind(console) : function () {};
        var checks = [];
        var mapOf = function (text) { var r = PRiSM_parseTextEnhanced(text); return PRiSM_autoMapColumns(r.headers, r.rows, r.dateCols); };

        var t1 = PRiSM_parseTextEnhanced('time,pressure,rate\n0,1000,500\n1,990,500\n2,985,500\n');
        checks.push({ name: 'CSV w/ header parses 3 rows × 3 cols',
            ok: t1.rows.length === 3 && t1.rows[0].length === 3 && t1.headers && t1.headers[0] === 'time' });
        checks.push({ name: 'CSV separator detected as comma', ok: t1.sep === 'comma' });

        var t2 = PRiSM_parseTextEnhanced('0  1000  500\n1  990  500\n2  985  500');
        checks.push({ name: 'Whitespace ASCII: no header, 3 rows', ok: t2.rows.length === 3 && t2.headers == null });

        var t3 = PRiSM_parseTextEnhanced('time(h),pressure(psi),rate(bbl/d)\n0,1000,500\n1,990,500\n');
        checks.push({ name: 'Units-in-header parses + first row numeric',
            ok: t3.rows.length === 2 && t3.headers && t3.headers[0].indexOf('time') >= 0 });

        var t4 = PRiSM_parseTextEnhanced('﻿# this is a comment\n# another\ntime,pressure\n0,1000\n1,990\n');
        checks.push({ name: 'Comments + BOM stripped', ok: t4.rows.length === 2 && t4.headers && t4.headers[0] === 'time' });

        var map1 = PRiSM_autoMapColumns(['time', 'pressure', 'rate'], t1.rows);
        checks.push({ name: 'Auto-map: time/pressure/rate by header',
            ok: map1[0] === 'time' && map1[1] === 'pressure' && map1[2] === 'rate' });

        var rowsShape = [];
        for (var i = 0; i < 100; i++) rowsShape.push([i * 0.1, 2000 + i * 5, i % 10 === 0 ? 0 : 500]);
        var mapShape = PRiSM_autoMapColumns(null, rowsShape);
        checks.push({ name: 'Auto-map: shape detects time at col 0', ok: mapShape[0] === 'time' && mapShape[1] === 'pressure' && mapShape[2] === 'rate' });

        // Rate headers are never shape-mapped to pressure.
        var mA = mapOf('time,rate\n0,500\n1,480\n2,470\n3,460\n4,455\n5,450\n');
        checks.push({ name: 'time,rate → [time, rate]', ok: mA[0] === 'time' && mA[1] === 'rate', val: mA });
        var mB = mapOf('days,oil_rate\n1,900\n2,850\n3,810\n');
        checks.push({ name: 'days,oil_rate → [time, rate_o]', ok: mB[0] === 'time' && mB[1] === 'rate_o', val: mB });
        var mC = mapOf('time,oil,gas\n1,900,1500\n2,850,1450\n');
        checks.push({ name: 'time,oil,gas → [time, rate_o, rate_g]', ok: mC[0] === 'time' && mC[1] === 'rate_o' && mC[2] === 'rate_g', val: mC });
        var mD = mapOf('Date,Production\n2024-01-01,900\n2024-02-01,850\n2024-03-01,810\n');
        checks.push({ name: 'Date,Production → [time, rate]', ok: mD[0] === 'time' && mD[1] === 'rate', val: mD });
        var mE = mapOf('Time,Water cut,Pressure\n0,0.1,3000\n1,0.1,2990\n');
        checks.push({ name: 'water cut is not a rate', ok: mE[0] === 'time' && mE[1] === '' && mE[2] === 'pressure', val: mE });

        // Unit inference + conversions.
        var rB = PRiSM_parseTextEnhanced('days,oil_rate\n1,900\n');
        var uB = PRiSM_inferColumnUnits(rB.headers, ['time', 'rate_o'], rB.dateCols);
        checks.push({ name: 'days header → time unit d', ok: uB.units.time === 'd' });
        var rD = PRiSM_parseTextEnhanced('Date,Production\n2024-01-01,900\n2024-01-02,850\n');
        checks.push({ name: 'date column detected', ok: !!(rD.dateCols && rD.dateCols[0]) });
        var tD = PRiSM_convertTime(rD.rows.map(function (r) { return r[0]; }), 'date');
        checks.push({ name: 'date column → hours from first stamp', ok: Math.abs(tD.hours[1] - 24) < 1e-9 });
        var dmy = _parseDateCell('13/02/2024 06:30', true) - _parseDateCell('13/02/2024 00:00', true);
        checks.push({ name: 'dd/mm/yyyy hh:mm parsed', ok: Math.abs(dmy - 6.5 * 3600000) < 1 });
        var gs = PRiSM_parseTextEnhanced('time,gas rate (MMscf/d)\n0,1.5\n');
        var uG = PRiSM_inferColumnUnits(gs.headers, PRiSM_autoMapColumns(gs.headers, gs.rows), null);
        checks.push({ name: 'MMscf/d header → gas unit', ok: uG.units.rate_g === 'MMscfd' });
        checks.push({ name: 'gas MMscf/d → 1500 Mscf/d', ok: Math.abs(PRiSM_convertRate([1.5], 'MMscfd', true).values[0] - 1500) < 1e-9 });
        checks.push({ name: 'L/min → 9.057 bbl/d', ok: Math.abs(PRiSM_convertRate([1], 'L/min', false).values[0] - 9.0573) < 1e-3 });
        checks.push({ name: 'psig → psia (+14.696)', ok: Math.abs(PRiSM_convertPressure([100], 'psig').values[0] - 114.696) < 1e-9 });

        var keep = PRiSM_filterMAD([1, 2, 3, 4, 100, 5, 6], 3);
        checks.push({ name: 'MAD drops the 100 outlier', ok: keep[4] === false && keep[0] === true && keep[3] === true });
        var keepH = PRiSM_filterHampel([1, 2, 3, 4, 100, 5, 6], 5, 3);
        checks.push({ name: 'Hampel drops the 100 outlier', ok: keepH[4] === false });
        var ma = PRiSM_filterMovingAvg([1, 2, 3, 4, 100, 5, 6], 5);
        checks.push({ name: 'Moving avg attenuates spike (val < 100)', ok: ma[4] < 100 && ma[4] > 5 });

        var times = [];
        for (var k = 0; k < 1000; k++) times.push(Math.pow(10, -3 + 6 * k / 999));
        var idxAll = times.map(function (_, j) { return j; });
        var picked = PRiSM_decimateLog(times, idxAll, 50);
        checks.push({ name: 'Log decimation: ~50 unique picks from 1000', ok: picked.length >= 40 && picked.length <= 60 });
        checks.push({ name: 'Log decimation preserves endpoints', ok: picked[0] === 0 && picked[picked.length - 1] === 999 });
        var nth = PRiSM_decimateNth(times, idxAll, 10);
        checks.push({ name: 'Nth decimation roughly 1/N', ok: nth.length >= 95 && nth.length <= 105 });
        var binIdx = PRiSM_decimateTimeBin([0, 0.5, 1, 1.5, 2, 2.5, 3], [0, 1, 2, 3, 4, 5, 6], 60);
        checks.push({ name: 'Time-bin decimation collapses by 1h bins', ok: binIdx.length === 4 || binIdx.length === 5 });

        var tConv = PRiSM_convertTime([0, 60, 120], 'min');
        checks.push({ name: 'Time minutes → hours',
            ok: Math.abs(tConv.hours[0]) < 1e-9 && Math.abs(tConv.hours[1] - 1) < 1e-9 && Math.abs(tConv.hours[2] - 2) < 1e-9 });
        var pConv = PRiSM_convertPressure([1, 10], 'bar');
        checks.push({ name: 'Pressure bar → psi (≈ ×14.504)', ok: Math.abs(pConv.values[0] - 14.5037738) < 1e-4 });

        var h1 = _headerHash(['time', 'p', 'q'], 3);
        var h2 = _headerHash(['time', 'p', 'q'], 3);
        var h3 = _headerHash(['time', 'p', 'r'], 3);
        checks.push({ name: 'Header hash stable + sensitive', ok: h1 === h2 && h1 !== h3 });

        var fails = checks.filter(function (c) { return !c.ok; });
        if (fails.length) {
            err('PRiSM data-enhancements self-test FAILED:', fails);
        } else {
            log('✓ data enhancements self-test passed (' + checks.length + ' checks).');
        }
    })();

})();
