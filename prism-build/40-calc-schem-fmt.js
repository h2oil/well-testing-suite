// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: display helpers (schem-fmt)
// docs/WELL-SCHEMATIC-PLAN.md section 7 (release 6.0, Wave 0). Frozen contract: tests/_schem-shapes.js.
//
// PURPOSE
//   The ONE set of display helpers of the Well Schematic Builder: numbers in the app format, strict number reading,
//   depth / length / diameter text in the display unit system, nominal sizes as inch fractions, unit words typed by a
//   user, and "number + unit" quantities. A data module: no page in window.WTS_calcRegistry, no DOM, no storage, no timers.
//
// RULES (plan D2, D14)
//   - Every engine keeps field units with full-precision doubles (ft, in, lb/ft, psi, lbf·ft, °F, bbl); conversion happens
//     only here. "2500 m" is 2500 / 0.3048 ft and shows back as 2,500.00 m.
//   - Numbers are printed with WTS_fmtNum and read with WTS_numFormat.parse (strict), with own fallbacks when the host is
//     not loaded (the smoke-test stub, engine tests). Empty is an em dash, never NaN / undefined.
//   - Metric display: depths and lengths m, numeric diameters mm, weights kg/m, pressures kPa, torque N·m, volumes m³.
//     Nominal size NAMES stay inch fractions in both systems (9-5/8").
//   - A foreign unit (bar, MPa, cm) is converted by an exact decimal factor into the category's metric display unit and then
//     through WTS_units.convertCategory, so the typed value shows back unchanged (350 bar = 35,000 kPa exactly on screen).
//   - The linear-mass category (lb/ft ↔ kg/m, 0.45359237 / 0.3048) does not exist in the units layer: it is added once,
//     add-if-absent, the first time the units layer is seen (never at load). No other file of the module adds a category.
//
// PUBLIC API (window.WTS_schem_fmt)
//   metric()                 true when the display system is Metric
//   dc()                     true when the app's decimal comma is on
//   esc(s)                   HTML / SVG text and attribute escape (& < > " ')
//   lab(cat, impLabel)       unit label of a category in the display system ('m' | 'ft')
//   dv(v, cat)               canonical value → display value (a number; NaN when v is not a finite number)
//   fromDisp(v, cat)         display value → canonical value
//   fmt(v, min, max)         number text in the app format; fmt(v) = 0 to 2 decimals, fmt(v, d) = d decimals; '—' when not finite
//   num(text)                '' → null, one number in the app format → number, anything else → NaN
//   cellDepth(ft)            text of a depth or length field: at most two decimals of the display unit
//   cellNum(v, cat)          text of a size, weight or pressure field: short, as in the tables
//   cellText(v, cat)         editable text of a canonical value: display unit, 10 significant digits, app decimal mark, no groups
//   depth(md_ft), len(ft)    '2,500.00 m' | '8,202.10 ft'
//   dia(in)                  '8.681 in' | '220.5 mm'
//   sizeName(in)             '9-5/8"' for a 64th-exact value, else the decimal with the inch mark
//   parseSize(text)          {in, how:'frac'|'dec'|'mm'} | null — '9-5/8', '9 5/8', '9-5/8"', '9.625', '244.5 mm' ('9,625' in comma mode);
//                            a bare number is inches; a metric size snaps to the nearest 1/64 in when within 0.002 in
//   unitWord(text)           {cat, unit, metric, toCanon(v)} | null — m, meter(s), metre(s), mtr, ft, foot, feet, ', in, inch(es), ", mm, cm,
//                            psi, kPa, bar, MPa, lb/ft, ppf, #, kg/m, jt, jts, joint(s) and the unit labels of CATS
//   qty(text, defCat)        {v:<canonical>, cat, unit, assumed} | null — '2500m', '2 500 m', '8,200 ft', '350 bar'. The UNIT decides
//                            cat (the caller compares it with the category it wants); a number without a unit takes the display
//                            unit of defCat and says assumed:true
//   CATS                     the ten categories this module converts
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var DASH = '\u2014';

    // The app's display factors for the ten categories (22-units.js; metric = (imperial − off) · f). Used only when the units
    // layer is not loaded, and as the unit names of an assumed quantity. tests/schem-fmt.test.js checks them against the live layer.
    var F0 = {
        length:        { imp: 'ft',          met: 'm',          f: 0.3048,               off: 0 },
        lengthSmall:   { imp: 'in',          met: 'mm',         f: 25.4,                 off: 0 },
        pressure:      { imp: 'psi',         met: 'kPa',        f: 6.89476,              off: 0 },
        torque:        { imp: 'lbf\u00b7ft', met: 'N\u00b7m',   f: 1.35582,              off: 0 },
        capacity:      { imp: 'bbl/ft',      met: 'm\u00b3/m',  f: 0.52161186,           off: 0 },
        volume:        { imp: 'bbl',         met: 'm\u00b3',    f: 0.158987,             off: 0 },
        mass:          { imp: 'lb',          met: 'kg',         f: 0.453592,             off: 0 },
        densityLiquid: { imp: 'ppg',         met: 'kg/L',       f: 0.119826,             off: 0 },
        temperature:   { imp: '\u00b0F',     met: '\u00b0C',    f: 5 / 9,                off: 32 },
        linearMass:    { imp: 'lb/ft',       met: 'kg/m',       f: 0.45359237 / 0.3048,  off: 0 }
    };
    var CATS = ['length', 'lengthSmall', 'pressure', 'torque', 'capacity', 'volume', 'mass', 'densityLiquid', 'temperature', 'linearMass'];

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

    // ── the units layer, read at call time; the one add-if-absent category ──────────────────────────────────
    function _U() {
        var U = G.WTS_units;
        if (!(U && typeof U.getSystem === 'function' && typeof U.convertCategory === 'function')) return null;
        try {
            var C = U.CATEGORIES;
            if (C && !C.linearMass) {
                C.linearMass = { imperial: { unit: 'lb/ft', label: 'lb/ft', factor: 0.45359237 / 0.3048, offset: 0 },
                                 metric: { unit: 'kg/m', label: 'kg/m', factor: 1, offset: 0 } };
            }
        } catch (e) { /* a frozen table: the fallback factors apply */ }
        return U;
    }
    function _cat(cat) { var U = _U(), C = U && U.CATEGORIES; return (C && _own(C, cat) && C[cat] && C[cat].imperial && C[cat].metric) ? C[cat] : null; }
    function metric() { var U = _U(); try { return !!(U && U.getSystem() === 'metric'); } catch (e) { return false; } }
    function dc() { var N = G.WTS_numFormat; try { return !!(N && typeof N.decimalComma === 'function' && N.decimalComma()); } catch (e) { return false; } }
    // one conversion, the same arithmetic as the units layer: metric = (imperial − off) · f ; imperial = metric / f + off
    function _conv(v, cat, toMetric) {
        if (!_fin(v)) return NaN;
        if (_cat(cat)) return toMetric ? G.WTS_units.convertCategory(v, cat, 'imperial', 'metric') : G.WTS_units.convertCategory(v, cat, 'metric', 'imperial');
        var c = _own(F0, cat) ? F0[cat] : null;
        if (!c) return v;
        return toMetric ? (v - c.off) * c.f : v / c.f + c.off;
    }
    function dv(v, cat) { if (!_fin(v)) return NaN; return (cat && metric()) ? _conv(v, cat, true) : v; }
    function fromDisp(v, cat) { if (!_fin(v)) return NaN; return (cat && metric()) ? _conv(v, cat, false) : v; }
    function lab(cat, impLabel) {
        var c = _own(F0, cat) ? F0[cat] : null;
        if (metric()) {
            var C = _cat(cat);
            if (C && C.metric.label != null && C.metric.label !== '') return String(C.metric.label);
            if (c) return c.met;
        }
        if (impLabel != null && impLabel !== '') return String(impLabel);
        return c ? c.imp : '';
    }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; });
    }

    // ── numbers ────────────────────────────────────────────────────────────────────────────────────────────
    // Fallback printer (no host): fixed decimals trimmed to `min`, 1,234.5 in point mode, 1234,5 in comma mode.
    function _plain(v, min, max, comma) {
        var s = Math.abs(v).toFixed(max), i = s.indexOf('.'), ip = i < 0 ? s : s.slice(0, i), fp = i < 0 ? '' : s.slice(i + 1);
        while (fp.length > min && fp.charAt(fp.length - 1) === '0') fp = fp.slice(0, -1);
        if (!comma) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        var out = ip + (fp ? (comma ? ',' : '.') + fp : '');
        return (v < 0 && /[1-9]/.test(out) ? '-' : '') + out;
    }
    function _dig(x, d) { x = Math.floor(Number(x)); return (isFinite(x) && x >= 0 && x <= 12) ? x : d; }
    function fmt(v, min, max) {
        if (!_fin(v)) return DASH;
        var lo, hi;
        if (min == null && max == null) { lo = 0; hi = 2; }
        else if (max == null) { lo = hi = _dig(min, 2); }
        else { lo = _dig(min, 0); hi = _dig(max, 2); if (hi < lo) hi = lo; }
        var s = null;
        if (typeof G.WTS_fmtNum === 'function') { try { s = G.WTS_fmtNum(v, lo, hi); } catch (e) { s = null; } }
        if (typeof s !== 'string' || s === '') s = _plain(v, lo, hi, dc());
        return /^-0(?:[.,]0*)?$/.test(s) ? s.slice(1) : s;
    }
    // Fallback strict reader: the same accepted forms as the host parser (1,234.5 | 1234.5 | 1 234,5 | 1.234,5; a decimal comma
    // only in comma mode; 1,234 groups only in point mode; a leading U+2212 minus; exponents).
    function _strict(text, comma) {
        var t = String(text == null ? '' : text).trim().replace(/^\u2212/, '-');
        if (t === '') return NaN;
        if (/^[-+]?\d{1,3}([ \u00a0\u2009\u202f]\d{3})+([.,]\d+)?$/.test(t)) t = t.replace(/[ \u00a0\u2009\u202f]/g, '');
        if (/^[-+]?\d{1,3}(,\d{3})+\.\d+$/.test(t)) t = t.replace(/,/g, '');
        else if (/^[-+]?\d{1,3}(\.\d{3})+,\d+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
        else if (/^[-+]?(\d+,\d*|,\d+)([eE][-+]?\d+)?$/.test(t) && comma) t = t.replace(',', '.');
        else if (/^[-+]?\d{1,3}(,\d{3})+$/.test(t) && !comma) t = t.replace(/,/g, '');
        return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t) ? parseFloat(t) : NaN;
    }
    function num(text) {
        var s = String(text == null ? '' : text).trim();
        if (s === '') return null;
        var N = G.WTS_numFormat, v;
        try { v = (N && typeof N.parse === 'function') ? N.parse(s) : _strict(s, dc()); } catch (e) { v = NaN; }
        return _fin(v) ? v : NaN;
    }
    function cellText(v, cat) {
        if (!_fin(v)) return '';
        var x = dv(v, cat);
        if (!_fin(x)) return '';
        var s = String(Number(x.toPrecision(10)));
        return dc() ? s.replace('.', ',') : s;
    }

    // the text of a depth or length field: at most two decimals of the display unit (the stored value keeps its digits; a field whose text was
    // not changed is no edit). A length that would read 0 keeps the digits it needs
    function cellDepth(v) {
        if (!_fin(v)) return '';
        var x = dv(v, 'length'), r = Math.round(x * 100) / 100;
        if (!_fin(x) || (r === 0 && x !== 0)) return cellText(v, 'length');
        return dc() ? String(r).replace('.', ',') : String(r);
    }

    // the text of a size, weight or pressure field. A value that is a short number in the display unit (what was typed there: 75.25 mm) keeps
    // its digits; one that comes from the other unit is rounded as in the tables (75.9968 mm shows 76). As for a depth, a field that was not
    // changed is no edit
    var CELL_DP = { lengthSmall: [3, 1], linearMass: [2, 2], pressure: [0, 0], torque: [0, 0], densityLiquid: [2, 3], volume: [2, 2] };
    function cellNum(v, cat) {
        if (cat === 'length') return cellDepth(v);
        var x = dv(v, cat), d = _own(CELL_DP, cat) ? CELL_DP[cat][metric() ? 1 : 0] : 3, k, p, r;
        if (!_fin(v) || !_fin(x)) return '';
        for (k = 0; k <= d + 1; k++) { p = Math.pow(10, k); r = Math.round(x * p) / p; if (Math.abs(r - x) <= 1e-7 * Math.max(1, Math.abs(x))) break; }
        if (k > d + 1) { p = Math.pow(10, d); r = Math.round(x * p) / p; }
        if (r === 0 && x !== 0) return cellText(v, cat);
        return dc() ? String(r).replace('.', ',') : String(r);
    }

    // ── depth, length, diameter, size ──────────────────────────────────────────────────────────────────────
    function depth(md) { return _fin(md) ? fmt(dv(md, 'length'), 2, 2) + ' ' + lab('length', 'ft') : DASH; }
    function len(ft) { return _fin(ft) ? fmt(dv(ft, 'length'), 2, 2) + ' ' + lab('length', 'ft') : DASH; }
    function dia(d) {
        if (!_fin(d)) return DASH;
        return metric() ? fmt(dv(d, 'lengthSmall'), 1, 1) + ' ' + lab('lengthSmall', 'in') : fmt(d, 0, 3) + ' in';
    }
    function sizeName(d) {
        if (!_fin(d) || d <= 0) return DASH;
        var n64 = Math.round(d * 64);
        if (Math.abs(d * 64 - n64) > 1e-6) return fmt(d, 0, 3) + '"';
        var whole = Math.floor(n64 / 64), n = n64 - whole * 64, den = 64;
        while (n && n % 2 === 0) { n /= 2; den /= 2; }
        return (n ? (whole ? whole + '-' : '') + n + '/' + den : String(whole)) + '"';
    }

    // ── unit words ─────────────────────────────────────────────────────────────────────────────────────────
    // spelling → {cat, unit, sys:'i'|'m', k}: k = the exact decimal factor into the category's display unit of that system
    var WORDS = {};
    function _w(list, cat, unit, sys, k) { list.split(' ').forEach(function (s) { WORDS[s] = { cat: cat, unit: unit, sys: sys, k: k }; }); }
    _w("ft foot feet '", 'length', 'ft', 'i', 1);
    _w('m meter meters metre metres mtr mtrs', 'length', 'm', 'm', 1);
    _w('in inch inches "', 'lengthSmall', 'in', 'i', 1);
    _w('mm', 'lengthSmall', 'mm', 'm', 1);
    _w('cm', 'lengthSmall', 'cm', 'm', 10);
    _w('psi psig', 'pressure', 'psi', 'i', 1);
    _w('kpa', 'pressure', 'kPa', 'm', 1);
    _w('bar barg', 'pressure', 'bar', 'm', 100);
    _w('mpa', 'pressure', 'MPa', 'm', 1000);
    _w('lb/ft lbs/ft lbm/ft ppf #', 'linearMass', 'lb/ft', 'i', 1);
    _w('kg/m', 'linearMass', 'kg/m', 'm', 1);
    _w('lbf.ft lbfft lbf-ft ft-lbf ft.lbf ftlbf', 'torque', 'lbf\u00b7ft', 'i', 1);
    _w('n.m nm n-m', 'torque', 'N\u00b7m', 'm', 1);
    _w('bbl/ft', 'capacity', 'bbl/ft', 'i', 1);
    _w('m3/m', 'capacity', 'm\u00b3/m', 'm', 1);
    _w('bbl bbls', 'volume', 'bbl', 'i', 1);
    _w('m3', 'volume', 'm\u00b3', 'm', 1);
    _w('lb lbs lbm', 'mass', 'lb', 'i', 1);
    _w('kg', 'mass', 'kg', 'm', 1);
    _w('ppg lb/gal', 'densityLiquid', 'ppg', 'i', 1);
    _w('kg/l sg', 'densityLiquid', 'kg/L', 'm', 1);
    _w('\u00b0f degf', 'temperature', '\u00b0F', 'i', 1);
    _w('\u00b0c degc', 'temperature', '\u00b0C', 'm', 1);
    _w('jt jts joint joints', 'count', 'jt', 'i', 1);

    // typed on a phone or pasted: prime and double-prime marks, curly quotes, superscripts, a middle dot, a trailing full stop
    function _normUnit(t) {
        return String(t == null ? '' : t)
            .replace(/[\u2032\u2019\u2018`\u00b4]/g, "'").replace(/[\u2033\u201d\u201c]/g, '"').replace(/''/g, '"')
            .replace(/\u00b2/g, '2').replace(/\u00b3/g, '3').replace(/[\u00ba\u02da]/g, '\u00b0').replace(/[\u00b7\u22c5]/g, '.')
            .toLowerCase().replace(/\s+/g, '').replace(/\.+$/, '');
    }
    function unitWord(text) {
        var k = _normUnit(text);
        if (!k || !_own(WORDS, k)) return null;
        var w = WORDS[k];
        return {
            cat: w.cat, unit: w.unit, metric: w.sys === 'm',
            toCanon: function (v) {
                if (!_fin(v)) return NaN;
                if (w.cat === 'count' || w.sys === 'i') return v;
                return _conv(w.k === 1 ? v : v * w.k, w.cat, false);
            }
        };
    }

    // ── quantities and sizes ───────────────────────────────────────────────────────────────────────────────
    // "<number><unit>": the number may carry group spaces, a comma or a point and an exponent; the rest is the unit text
    var QTY_RE = /^([-+\u2212]?(?:\d|[.,]\d)(?:[\d.,\u00a0\u2009\u202f ]*\d)?(?:[eE][-+]?\d+)?)\s*(.*)$/;
    function _split(text) {
        var s = String(text == null ? '' : text).trim();
        var m = QTY_RE.exec(s);
        if (!m) return null;
        var n = num(m[1]);
        if (!_fin(n)) return null;
        return { n: n, unit: m[2].trim() };
    }
    function qty(text, defCat) {
        var p = _split(text);
        if (!p) return null;
        if (p.unit === '') {
            if (!defCat) return { v: p.n, cat: null, unit: '', assumed: true };
            if (!_own(F0, defCat)) return { v: p.n, cat: String(defCat), unit: '', assumed: true };
            return { v: fromDisp(p.n, defCat), cat: defCat, unit: metric() ? F0[defCat].met : F0[defCat].imp, assumed: true };
        }
        var w = unitWord(p.unit);
        if (!w) return null;
        var v = w.toCanon(p.n);
        return _fin(v) ? { v: v, cat: w.cat, unit: w.unit, assumed: false } : null;
    }
    var FRAC_RE = /^(?:(\d+)(?:\s*-\s*|\s+))?(\d+)\s*\/\s*(\d+)\s*(.*)$/;
    var SIZE_MAX_IN = 60;
    function parseSize(text) {
        var s = String(text == null ? '' : text).trim().replace(/\.+$/, '');
        if (s === '') return null;
        var m = FRAC_RE.exec(s), w, v;
        if (m) {
            var whole = m[1] == null ? 0 : parseInt(m[1], 10), n = parseInt(m[2], 10), den = parseInt(m[3], 10);
            if (!(den > 0 && n >= 1 && n < den)) return null;
            if (m[4].trim() !== '') { w = unitWord(m[4]); if (!w || w.unit !== 'in') return null; }
            v = whole + n / den;
            return (v > 0 && v <= SIZE_MAX_IN) ? { in: v, how: 'frac' } : null;
        }
        var p = _split(s);
        if (!p) return null;
        var how = 'dec';
        v = p.n;
        if (p.unit !== '') {
            w = unitWord(p.unit);
            if (!w || w.cat !== 'lengthSmall') return null;
            if (w.metric) {
                v = w.toCanon(p.n); how = 'mm';
                var r = Math.round(v * 64) / 64;
                if (Math.abs(r - v) <= 0.002) v = r;
            }
        }
        return (_fin(v) && v > 0 && v <= SIZE_MAX_IN) ? { in: v, how: how } : null;
    }

    var NS = G.WTS_schem_fmt = G.WTS_schem_fmt || {};
    NS.metric = metric; NS.dc = dc; NS.esc = esc; NS.lab = lab; NS.dv = dv; NS.fromDisp = fromDisp; NS.fmt = fmt; NS.num = num;
    NS.cellText = cellText; NS.cellDepth = cellDepth; NS.cellNum = cellNum; NS.depth = depth; NS.len = len; NS.dia = dia; NS.sizeName = sizeName; NS.parseSize = parseSize;
    NS.unitWord = unitWord; NS.qty = qty; NS.CATS = CATS.slice();
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var F = G.WTS_schem_fmt, fails = [];
    function eq(a, b, what) { if (a !== b) fails.push(what + ': ' + a + ' vs ' + b); }
    eq(F.sizeName(9.625), '9-5/8"', 'sizeName 9.625');
    eq(F.sizeName(7), '7"', 'sizeName 7');
    eq((F.parseSize('9 5/8') || {}).in, 9.625, 'parseSize 9 5/8');
    eq((F.parseSize('244.5 mm') || {}).in, 9.625, 'parseSize 244.5 mm');
    eq(F.unitWord('metres').toCanon(2500), 2500 / 0.3048, '2500 m in ft');
    if (!F.dc()) eq((F.qty('8,200 ft', 'length') || {}).v, 8200, 'qty 8,200 ft');      // a comma groups thousands only when the decimal mark is a point
    eq(F.num(''), null, 'num empty');
    eq(F.fmt(NaN), '\u2014', 'fmt NaN');
    if (fails.length && typeof console !== 'undefined') console.error('[schem-fmt self-test] FAILED:\n  ' + fails.join('\n  '));
})();
