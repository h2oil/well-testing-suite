// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 data module (no page) — Unified import (WTS_import), release 5.0 lane L2
// (docs/V5-PLAN.md §3.2 / §4.2, frozen contract tests/_v5-l2-shapes.js).
//
// PURPOSE
//   One column mapper for every importer: header units (with the gauge rule), day-first / month-first
//   dates from the values, spreadsheet serial dates, ISO stamps, the per-well site time zone, decimal
//   comma, saved templates, LAS 2.0 read / write and the LAS 3.0 test-section read, gauge-to-gauge
//   difference and datum (gradient) correction. Arithmetic and conformance only (D17 N/A).
//
// UNIT RULES (frozen, fixture U1–U4)
//   U1 one spelling table. 22-units' unitTable() (Wave 0) lists only the CATEGORIES units and labels; the spellings
//      it lacks (bar, barg, bara, MPa, Sm3/d, kg/cm2, inH2O, …) were to be added there by the lead and are not yet,
//      so the field-unit spelling table lives HERE (SPELL, exact definition factors, EXACT below) as the one table
//      that the importers and Live Data (61) read; WTS_import.unitTable() returns it for the lead to lift into
//      22-units (plan §10.2 record). A spelling shared by two families (m3/d: liquid or standard gas) is resolved by
//      the target key's family. Factors are the exact definitions, never the 6-digit display factors.
//   U2 a bare psi / kPa / bar / MPa / kg/cm2 is GAUGE; psia, kPa(a), bara … absolute; psig, barg, kPa(g) … gauge.
//      Gauge → absolute adds the site atmospheric pressure WTS_baseConditions.patm.resolve(14.696).psia (a template's
//      patm_psia wins), absolute → gauge subtracts it.
//   U3 an Sm³ with gasBasis 'scf' is 35.31466672 scf; with '15C' it is that × WTS_units.gasBasis.k() (null = the
//      job setting wts_metric_gas_basis).
//   U4 an app CSV (Number / Unit columns or "NAME [unit]" headers) re-imports to the canonical values.
//
// PUBLIC API (window.WTS_import)
//   map(table, template) → {ok, errors, warnings[{code, col?, row?, msg}], columns[{src, key, unit, cat, factor, offset}],
//                           t_ms, rows[{key: canonical value}], tz, template}
//   detect(table) → template guess          table(text) → array of rows (CSV / ';' / tab text)
//   las.read(text) / las.write(obj) / las.toTable(las)
//   datum(ds, {from_ft, to_ft, grad_psi_ft}) / gaugeDiff(a, b)
//   unit(spelling, family?) → {family, factor, offset, abs} | null   unitTable() → the spelling table
//   templates.list() / get(id) / save(t) / remove(id)   (device pref wtspref_import_templates, ≤ 30, through WTS_lsSet)
//   headerUnit(text) → {name, unit}     toCanon(v, spelling, targetKeyOrFamily, opts) → number
// No DOM, no timers; the only storage is the template pref.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var VERSION = '5.0.0';
    var EXACT = { kPa_per_psi: 6.894757293168, kPa_per_bar: 100, kPa_per_MPa: 1000, m3_per_bbl: 0.158987294928, m3_per_ft3: 0.028316846592, kPa_atm: 101.325 };
    var PSI_PER_KPA = 1 / EXACT.kPa_per_psi, ATM_PSIA = EXACT.kPa_atm * PSI_PER_KPA, FT3_PER_M3 = 1 / EXACT.m3_per_ft3, BBL_PER_M3 = 1 / EXACT.m3_per_bbl;
    var KGCM2_KPA = 98.0665, MMHG_KPA = 0.133322387415, INH2O60_PSI = 1 / 27.707;
    var TPL_KEY = 'wtspref_import_templates', TPL_MAX = 30;

    // ── the spelling table: spelling → [family, factor, offset, abs] — canonical families:
    //    pressure (psi; abs true = absolute, false = gauge, 'd' = differential), temperature (°F), liquidRate (bbl/d),
    //    gasRate (Mscf/d), liquidVolume (bbl), gasVolume (Mscf), length (ft), lengthSmall (in), time (h), percent (%), choke (1/64 in)
    var SPELL = {};
    function add(list, fam, f, o, abs) { list.forEach(function (s) { (SPELL[norm(s)] = SPELL[norm(s)] || []).push({ family: fam, factor: f, offset: o || 0, abs: abs === undefined ? null : abs }); }); }
    function norm(u) {
        return String(u == null ? '' : u).toLowerCase().replace(/10³/g, '10^3').replace(/10⁶/g, '10^6').replace(/²/g, '2').replace(/³/g, '3').replace(/°/g, 'deg').replace(/\s+/g, '')
            .replace(/\((g|gauge|gage)\)$/, 'g').replace(/\((a|abs|absolute)\)$/, 'a').replace(/(gauge|gage)$/, 'g').replace(/(abs|absolute)$/, 'a');
    }
    add(['psi', 'psig', 'psi(g)', 'lbf/in2', 'lb/in2', 'lbf/in2g'], 'pressure', 1, 0, false);
    add(['psia', 'psi(a)', 'lbf/in2a'], 'pressure', 1, 0, true);
    add(['psid', 'psi(d)'], 'pressure', 1, 0, 'd');
    add(['kpa', 'kpag', 'kpa(g)'], 'pressure', PSI_PER_KPA, 0, false);
    add(['kpaa', 'kpa(a)'], 'pressure', PSI_PER_KPA, 0, true);
    add(['bar', 'barg', 'bar(g)'], 'pressure', EXACT.kPa_per_bar * PSI_PER_KPA, 0, false);
    add(['bara', 'bar(a)'], 'pressure', EXACT.kPa_per_bar * PSI_PER_KPA, 0, true);
    add(['mbar', 'mbarg', 'mbar(g)'], 'pressure', 0.1 * PSI_PER_KPA, 0, false);
    add(['mbara', 'mbar(a)'], 'pressure', 0.1 * PSI_PER_KPA, 0, true);
    add(['mpa', 'mpag', 'mpa(g)'], 'pressure', EXACT.kPa_per_MPa * PSI_PER_KPA, 0, false);
    add(['mpaa', 'mpa(a)'], 'pressure', EXACT.kPa_per_MPa * PSI_PER_KPA, 0, true);
    add(['kg/cm2', 'kgf/cm2', 'kg/cm2g', 'kgf/cm2g', 'kg/cm2(g)', 'kgf/cm2(g)'], 'pressure', KGCM2_KPA * PSI_PER_KPA, 0, false);
    add(['kg/cm2a', 'kgf/cm2a', 'kg/cm2(a)', 'kgf/cm2(a)', 'ata'], 'pressure', KGCM2_KPA * PSI_PER_KPA, 0, true);
    add(['atm', 'atma', 'atm(a)'], 'pressure', ATM_PSIA, 0, true);
    add(['inh2o', 'inwc', 'in.h2o', '"h2o'], 'pressure', INH2O60_PSI, 0, 'd');
    add(['mmhg', 'torr'], 'pressure', MMHG_KPA * PSI_PER_KPA, 0, true);
    add(['degf', 'f', 'degreef', 'fahrenheit'], 'temperature', 1, 0);
    add(['degc', 'c', 'degreec', 'celsius'], 'temperature', 9 / 5, 32);
    add(['k', 'kelvin'], 'temperature', 9 / 5, 32 - 273.15 * 9 / 5);
    add(['degr', 'r', 'rankine'], 'temperature', 1, -459.67);
    add(['bbl/d', 'bpd', 'stb/d', 'stbd', 'bopd', 'bwpd', 'blpd', 'bfpd', 'b/d', 'bbl/day', 'stb/day', 'bbls/d'], 'liquidRate', 1, 0);
    add(['bbl/h', 'bph', 'bbl/hr'], 'liquidRate', 24, 0);
    add(['bbl/min', 'bpm'], 'liquidRate', 1440, 0);
    add(['m3/d', 'm3/day', 'sm3/d', 'sm3/day'], 'liquidRate', BBL_PER_M3, 0);
    add(['m3/h', 'm3/hr', 'sm3/h'], 'liquidRate', 24 * BBL_PER_M3, 0);
    add(['l/min', 'lpm'], 'liquidRate', 1440 * BBL_PER_M3 / 1000, 0);
    add(['l/s', 'lps'], 'liquidRate', 86400 * BBL_PER_M3 / 1000, 0);
    add(['gpm', 'gal/min', 'usgpm'], 'liquidRate', 1440 / 42, 0);
    add(['mscf/d', 'mscfd', 'mcf/d', 'mcfd', 'kscf/d', 'mscf/day'], 'gasRate', 1, 0);
    add(['mmscf/d', 'mmscfd', 'mmcf/d', 'mmcfd', 'mmscf/day'], 'gasRate', 1000, 0);
    add(['scf/d', 'scfd', 'scf/day'], 'gasRate', 1e-3, 0);
    add(['scf/h', 'scfh', 'scf/hr'], 'gasRate', 0.024, 0);
    add(['m3/d', 'm3/day', 'sm3/d', 'sm3/day'], 'gasRate', FT3_PER_M3 / 1000, 0);
    add(['m3/h', 'm3/hr', 'sm3/h'], 'gasRate', 24 * FT3_PER_M3 / 1000, 0);
    add(['e3m3/d', 'e3sm3/d', '10^3m3/d', '10^3sm3/d', '1000m3/d', '1000sm3/d', 'km3/d'], 'gasRate', FT3_PER_M3, 0);
    add(['e6m3/d', 'e6sm3/d', '10^6m3/d', '10^6sm3/d', 'mmsm3/d'], 'gasRate', 1000 * FT3_PER_M3, 0);
    // normal cubic metres (0 °C / 101.325 kPa): the volume factor, then referred to the app scf base at conversion (NORMAL below)
    add(['nm3/d', 'nm3/day'], 'gasRate', FT3_PER_M3 / 1000, 0);
    add(['nm3/h', 'nm3/hr'], 'gasRate', 24 * FT3_PER_M3 / 1000, 0);
    add(['lb/h', 'lb/hr', 'lbm/h'], 'massRate', 1, 0);
    add(['kg/h', 'kg/hr'], 'massRate', 1 / 0.45359237, 0);
    add(['t/d', 'tonne/d', 'te/d'], 'massRate', 1000 / 0.45359237 / 24, 0);
    add(['bbl', 'stb', 'bbls'], 'liquidVolume', 1, 0);
    add(['m3', 'sm3'], 'liquidVolume', BBL_PER_M3, 0);
    add(['mscf', 'mcf'], 'gasVolume', 1, 0);
    add(['mmscf', 'mmcf'], 'gasVolume', 1000, 0);
    add(['scf'], 'gasVolume', 1e-3, 0);
    add(['m3', 'sm3'], 'gasVolume', FT3_PER_M3 / 1000, 0);
    add(['ft', 'feet'], 'length', 1, 0);
    add(['m', 'metre', 'meter'], 'length', 1 / 0.3048, 0);
    add(['in', 'inch'], 'lengthSmall', 1, 0);
    add(['mm'], 'lengthSmall', 1 / 25.4, 0);
    add(['h', 'hr', 'hrs', 'hour', 'hours'], 'time', 1, 0);
    add(['min', 'mins', 'minute', 'minutes'], 'time', 1 / 60, 0);
    add(['s', 'sec', 'secs', 'second', 'seconds'], 'time', 1 / 3600, 0);
    add(['d', 'day', 'days'], 'time', 24, 0);
    add(['%', 'pct', 'percent'], 'percent', 1, 0);
    add(['1/64in', '/64', '64ths', '1/64'], 'choke', 1, 0);
    // Gas volumes and rates in Sm³ follow U3 (scaled at conversion time when the basis is 15 °C)
    var NORMAL = { 'nm3/d': 1, 'nm3/day': 1, 'nm3/h': 1, 'nm3/hr': 1 };
    var SM3 = { 'sm3/d': 1, 'sm3/day': 1, 'sm3/h': 1, 'e3sm3/d': 1, '10^3sm3/d': 1, '1000sm3/d': 1, 'e6sm3/d': 1, '10^6sm3/d': 1, 'mmsm3/d': 1, sm3: 1 };

    var SUFFIX = { massRate: 'lbh', temperature: 'F', liquidRate: 'stbd', gasRate: 'mscfd', liquidVolume: 'bbl', gasVolume: 'mscf', length: 'ft', lengthSmall: 'in', time: 'h', percent: 'pct', choke: '64' };
    var SUFFIX_FAM = { lbh: ['massRate'], psia: ['pressure', true], psig: ['pressure', false], psi: ['pressure', 'd'], F: ['temperature'], stbd: ['liquidRate'], bwpd: ['liquidRate'], bpd: ['liquidRate'],
        mscfd: ['gasRate'], bbl: ['liquidVolume'], mscf: ['gasVolume'], ft: ['length'], in: ['lengthSmall'], h: ['time'], pct: ['percent'], 64: ['choke'] };

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _patm(tpl) {
        var v = tpl && Number(tpl.patm_psia);
        if (_fin(v) && v >= 4 && v <= 16) return v;
        var B = G.WTS_baseConditions;
        try { if (B && B.patm && typeof B.patm.resolve === 'function') return B.patm.resolve(14.696).psia; } catch (e) {}
        return 14.696;
    }
    function _appBase() {
        var B = G.WTS_baseConditions, r = null;
        try { r = B && typeof B.resolve === 'function' ? B.resolve(60, 14.696) : null; } catch (e) { r = null; }
        return r && _fin(+r.Tb_F) && _fin(+r.Pb_psia) && +r.Pb_psia > 0 ? { Tb_F: +r.Tb_F, Pb_psia: +r.Pb_psia } : { Tb_F: 60, Pb_psia: 14.696 };
    }
    function _gasK(tpl) {
        var basis = tpl && tpl.gasBasis, U = G.WTS_units;
        if (basis === 'scf') return 1;
        if (basis === '15C' || (basis == null && U && U.gasBasis && U.gasBasis.get && U.gasBasis.get() === '15C')) {
            try { var k = U && U.gasBasis && U.gasBasis.k ? Number(U.gasBasis.k()) : NaN; if (_fin(k) && k > 0) return k; } catch (e) {}
        }
        return 1;
    }
    // unit(spelling, family?) — family may be a target key ('whp_psig') or a family name
    function famOfKey(key) {
        var m = /_([a-zA-Z0-9]+)$/.exec(String(key || ''));
        return m && SUFFIX_FAM[m[1]] ? { family: SUFFIX_FAM[m[1]][0], abs: SUFFIX_FAM[m[1]].length > 1 ? SUFFIX_FAM[m[1]][1] : null } : null;
    }
    function unit(sp, fam) {
        var defs = SPELL[norm(sp)];
        if (!defs) {
            // fallback: 22-units' table (classification + its factors), for a spelling this table does not hold
            var U = G.WTS_units, t = null;
            try { t = U && typeof U.unitTable === 'function' ? U.unitTable() : null; } catch (e) { t = null; }
            var k = String(sp == null ? '' : sp).toLowerCase().replace(/\s+/g, '');
            var hit = t ? t.filter(function (x) { return x.spelling === k; })[0] : null;
            if (!hit) return null;
            var C = U.CATEGORIES && U.CATEGORIES[hit.cat], imp = C && C.imperial;
            if (!imp) return null;
            var map = { pressure: 'pressure', pressureG: 'pressure', pressureA: 'pressure', temperature: 'temperature', liquidRate: 'liquidRate', gasRateSmall: 'gasRate', length: 'length', lengthSmall: 'lengthSmall' };
            var f2 = map[hit.cat]; if (!f2) return null;
            // value → internal: (v − off)·factor; internal → imperial: x / imp.factor + imp.offset
            var a = hit.factor / imp.factor, b = imp.offset - hit.offset * hit.factor / imp.factor;
            return { family: f2, factor: a, offset: b, abs: hit.abs, from: 'units' };
        }
        var want = typeof fam === 'string' && !SUFFIX_FAM[fam] && fam.indexOf('_') < 0 ? fam : (famOfKey(fam) || {}).family;
        var d = (want ? defs.filter(function (x) { return x.family === want; })[0] : null) || (defs.length === 1 || !want ? defs[0] : null);
        return d ? { family: d.family, factor: d.factor, offset: d.offset, abs: d.abs, sm3: !!SM3[norm(sp)], normal: !!NORMAL[norm(sp)] } : null;
    }
    function unitTable() {
        var out = [];
        Object.keys(SPELL).forEach(function (s) { SPELL[s].forEach(function (d) { out.push({ spelling: s, family: d.family, factor: d.factor, offset: d.offset, abs: d.abs }); }); });
        return out;
    }
    // canonical conversion: target family / basis from the key; gauge ↔ absolute with the site atmosphere
    // pick(spelling, key, header name) — the family of a shared spelling: the target key's suffix, else the header name
    // (gas / oil / water …), else an Sm³ is a standard (gas) volume and a plain m³ a liquid one
    function pick(sp, key, name) {
        var tf = famOfKey(key); if (tf) return unit(sp, tf.family);
        var defs = SPELL[norm(sp)];
        if (defs && defs.length > 1) {
            var n = String(name || '').toLowerCase();
            var want = /gas|\bqg\b|\bgor\b/.test(n) ? ['gasRate', 'gasVolume'] : /oil|water|liq|fluid|cond|\bq[ow]\b|\bq\b/.test(n) ? ['liquidRate', 'liquidVolume'] : (SM3[norm(sp)] ? ['gasRate', 'gasVolume'] : null);
            if (want) { var d = defs.filter(function (x) { return want.indexOf(x.family) >= 0; })[0]; if (d) return unit(sp, d.family); }
        }
        return unit(sp);
    }
    function conv(sp, key, tpl, name) {
        var tf = famOfKey(key), u = pick(sp, key, name);
        if (!u) return null;
        var f = u.factor, o = u.offset;
        if (u.family === 'pressure' && tf && tf.family === 'pressure' && u.abs !== 'd' && tf.abs !== 'd' && tf.abs !== null) {
            var pa = _patm(tpl);
            if (u.abs === false && tf.abs === true) o += pa;
            else if (u.abs === true && tf.abs === false) o -= pa;
        }
        if (u.sm3 && (u.family === 'gasRate' || u.family === 'gasVolume')) f *= _gasK(tpl);
        if (u.normal) { var ab = _appBase(); f *= (ATM_PSIA / ab.Pb_psia) * ((ab.Tb_F + 459.67) / 491.67); }
        return { family: u.family, factor: f, offset: o, abs: u.abs };
    }
    function toCanon(v, sp, key, tpl) { var c = conv(sp, key, tpl, null); return c && _fin(v) ? v * c.factor + c.offset : NaN; }

    // ── header "Name (unit)" / "Name [unit]" ─────────────────────────
    function headerUnit(h) {
        var s = String(h == null ? '' : h).trim(), mb = /^(.*?)[\s_]*\[\s*(.+?)\s*\]\s*$/.exec(s);
        if (mb && mb[2] && unit(mb[2])) return { name: mb[1].trim(), unit: mb[2] };     // "WHP [kPa(g)]"
        var m = /^(.*?)[\s_]*[\(\[]\s*([^\)\]]*?)\s*[\)\]]\s*$/.exec(s);
        if (m && m[2] && unit(m[2])) return { name: m[1].trim(), unit: m[2] };
        // nested "(bar(g))" / "(kPa(a))"
        var m2 = /^(.*?)[\s_]*\(\s*(.+\([ag]\))\s*\)\s*$/i.exec(s);
        if (m2 && unit(m2[2])) return { name: m2[1].trim(), unit: m2[2] };
        return { name: s, unit: null };
    }
    function slug(name) { return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'col'; }
    function keyFor(name, u) {
        var s = slug(name);
        if (!u) return s;
        if (u.family === 'pressure') return s + '_' + (u.abs === true ? 'psia' : u.abs === 'd' ? 'psi' : 'psig');
        return SUFFIX[u.family] ? s + '_' + SUFFIX[u.family] : s;
    }

    // ── numbers ──────────────────────────────────────────────────────
    function parseNum(c, dc) {
        if (typeof c === 'number') return isFinite(c) ? c : NaN;
        if (c === null || c === undefined) return NaN;
        var t = String(c).trim().replace(/^"(.*)"$/, '$1').replace(/[\s  ]/g, '');
        if (!t) return NaN;
        if (dc) { t = t.replace(/\.(?=\d{3}(\D|$))/g, ''); t = t.replace(',', '.'); }
        else t = t.replace(/,(?=\d{3}(\D|$))/g, '');
        return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t) ? parseFloat(t) : NaN;
    }
    // ── dates ────────────────────────────────────────────────────────
    var RE_DMY = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d+))?)?)?$/;
    var RE_ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d+))?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i;
    var RE_CLK = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d+))?)?$/;
    function _tzMin(tz) { var m = /^([+-])(\d{2}):?(\d{2})$/.exec(String(tz || '')); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : null; }
    function _isDateHeader(h) { return /\b(date|time|datetime|timestamp|stamp|clock)\b|date\/time|time_utc/i.test(String(h || '')) && !/elapsed|delta|dt\b/i.test(String(h || '')); }
    // → {wall:ms (wall clock as UTC), abs:bool, kind:'date'|'clock'|'datetime'|'serial', amb:[a,b]} | null
    function parseStamp(c, dayFirst, serialOk) {
        if (typeof c === 'number') return serialOk && c > 20000 && c < 80000 ? { wall: Math.round((c - 25569) * 86400000), abs: false, kind: 'serial' } : null;
        var s = String(c == null ? '' : c).trim();
        if (!s) return null;
        var m = RE_ISO.exec(s);
        if (m) {
            var ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) + (m[7] ? Math.round(+('0.' + m[7]) * 1000) : 0);
            if (m[8]) { var off = /z/i.test(m[8]) ? 0 : _tzMin(m[8]); return { wall: ms - off * 60000, abs: true, kind: m[4] ? 'datetime' : 'date' }; }
            return { wall: ms, abs: false, kind: m[4] ? 'datetime' : 'date' };
        }
        m = RE_DMY.exec(s);
        if (m) {
            var a = +m[1], b = +m[2], y = +m[3]; if (y < 100) y += 2000;
            var df = dayFirst === false ? false : true;
            var day = df ? a : b, mon = df ? b : a;
            if (mon < 1 || mon > 12 || day < 1 || day > 31) return null;
            return { wall: Date.UTC(y, mon - 1, day, +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) + (m[7] ? Math.round(+('0.' + m[7]) * 1000) : 0), abs: false, kind: m[4] ? 'datetime' : 'date', amb: [a, b] };
        }
        m = RE_CLK.exec(s);
        if (m) return { wall: ((+m[1]) * 3600 + (+m[2]) * 60 + (+(m[3] || 0))) * 1000 + (m[4] ? Math.round(+('0.' + m[4]) * 1000) : 0), abs: false, kind: 'clock' };
        var n = parseNum(s, false);
        if (serialOk && _fin(n) && n > 20000 && n < 80000) return { wall: Math.round((n - 25569) * 86400000), abs: false, kind: 'serial' };
        return null;
    }

    // ── text → table ─────────────────────────────────────────────────
    function table(text) {
        var C = G.WTS_csv;
        if (C && typeof C.parse === 'function') { try { var p = C.parse(String(text || '')); if (p && Array.isArray(p.rows)) return p.rows; } catch (e) {} }
        var s = String(text || ''); if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
        var first = (s.split(/\r\n|\n|\r/).filter(function (l) { return l.trim(); })[0]) || '';
        var cnt = function (ch) { return first.split(ch).length - 1; }, d = cnt('\t') > cnt(',') && cnt('\t') >= cnt(';') ? '\t' : cnt(';') > cnt(',') ? ';' : ',';
        var rows = [], row = [], cell = '', q = false;
        for (var i = 0; i < s.length; i++) {
            var ch = s[i];
            if (q) { if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
            if (ch === '"') q = true; else if (ch === d) { row.push(cell); cell = ''; }
            else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(function (x) { return String(x).trim(); })) rows.push(row); row = []; }
            else cell += ch;
        }
        row.push(cell); if (row.some(function (x) { return String(x).trim(); })) rows.push(row);
        return rows;
    }

    // ── detection ────────────────────────────────────────────────────
    function _isTextCell(c) { if (typeof c === 'number') return false; var s = String(c == null ? '' : c).trim(); return !!s && !_fin(parseNum(s, true)) && !parseStamp(s, true, false); }
    function detect(tbl) {
        var t = Array.isArray(tbl) ? tbl : [], skip = 0;
        while (skip < Math.min(t.length - 1, 20) && !(Array.isArray(t[skip]) && t[skip].filter(_isTextCell).length >= Math.max(1, Math.ceil((t[skip] || []).length / 2)) &&
            Array.isArray(t[skip + 1]) && t[skip + 1].length >= (t[skip] || []).length)) skip++;
        if (skip >= Math.min(t.length - 1, 20)) skip = 0;
        var head = t[skip] || [], data = t.slice(skip + 1);
        var dc = null, sawComma = false, sawDot = false;
        data.slice(0, 200).forEach(function (r) { (r || []).forEach(function (c) {
            if (typeof c !== 'string') return; var s = c.trim();
            if (/^[-+]?\d+,\d+$/.test(s) || /^[-+]?\d{1,3}(\.\d{3})+,\d+$/.test(s)) sawComma = true;
            if (/^[-+]?\d*\.\d+$/.test(s) || /^[-+]?\d{1,3}(,\d{3})+\.\d+$/.test(s)) sawDot = true;
        }); });
        if (sawComma && !sawDot) dc = true; else if (sawDot) dc = false;
        var df = null;
        head.forEach(function (h, c) {
            if (!_isDateHeader(h)) return;
            data.slice(0, 500).forEach(function (r) { var m = typeof r[c] === 'string' ? RE_DMY.exec(r[c].trim()) : null; if (!m) return; if (+m[1] > 12) df = true; else if (+m[2] > 12 && df === null) df = false; });
        });
        var stampCol = function (c) { var n = 0, hit = 0; for (var i = 0; i < data.length && n < 50; i++) { var x = data[i] && data[i][c]; if (x === null || x === undefined || String(x).trim() === '') continue; n++; if (parseStamp(x, true, true)) hit++; } return n > 0 && hit > 0; };   // 5.0 review: an all-blank date column is not a date column (it dropped every row)
        var cols = head.map(function (h, c) { var hu = headerUnit(h), u = hu.unit ? pick(hu.unit, null, hu.name) : null; return { match: String(h), key: _isDateHeader(h) && !hu.unit && stampCol(c) ? 't' : keyFor(hu.name, u), unit: hu.unit }; });
        return { id: null, name: 'detected', dayFirst: df, decimalComma: dc, tz: null, gasBasis: null, columns: cols, skipRows: skip, sheet: null };
    }

    // ── map ──────────────────────────────────────────────────────────
    function _matches(colSpec, h) {
        var m = colSpec && colSpec.match;
        if (m == null) return false;
        var s = String(m);
        if (s.charAt(0) === '/' && s.lastIndexOf('/') > 0) { try { return new RegExp(s.slice(1, s.lastIndexOf('/')), s.slice(s.lastIndexOf('/') + 1) || 'i').test(String(h)); } catch (e) { return false; } }
        var a = String(h).trim().toLowerCase(), b = s.trim().toLowerCase();
        return a === b || headerUnit(h).name.toLowerCase() === b;
    }
    function _wellTz() {
        var W = G.WTS_wells;
        try { var m = W && typeof W.meta === 'function' ? W.meta() : null; if (m && typeof m.tz === 'string' && _tzMin(m.tz) !== null) return m.tz; } catch (e) {}
        return null;
    }
    function map(tbl, template) {
        var out = { ok: true, errors: [], warnings: [], columns: [], t_ms: [], rows: [], tz: null, template: null };
        function warn(code, msg, col, row) { var w = { code: code, msg: msg }; if (col !== undefined) w.col = col; if (row !== undefined) w.row = row; out.warnings.push(w); }
        if (typeof tbl === 'string') tbl = table(tbl);
        if (!Array.isArray(tbl) || !tbl.length || !tbl.every(Array.isArray)) { out.ok = false; out.errors.push('The table is empty or not a list of rows.'); return out; }
        var tp = Object.assign({}, template || {}), det = detect(tbl);
        var skip = (tp.skipRows === undefined || tp.skipRows === null) ? det.skipRows : Math.max(0, Math.floor(+tp.skipRows) || 0);
        var head = tbl[skip] || [], data = tbl.slice(skip + 1);
        if (!head.length) { out.ok = false; out.errors.push('No header row.'); return out; }
        var dc = (tp.decimalComma === true || tp.decimalComma === false) ? tp.decimalComma : det.decimalComma;
        if (tp.decimalComma == null && dc === true) warn('DECIMAL_COMMA', 'Numbers read with a decimal comma (12,5 = 12.5): none had a decimal point.');
        var df = (tp.dayFirst === true || tp.dayFirst === false) ? tp.dayFirst : null;
        // columns
        var specs = Array.isArray(tp.columns) ? tp.columns : [];
        var dateCols = [], valCols = [];
        // a "Time" column of elapsed numbers (0, 0.5, 1 …) is a value column, not a date: at least one cell must read as a stamp
        var stampCol = function (c) { var n = 0, hit = 0; for (var i = 0; i < data.length && n < 50; i++) { var x = data[i][c]; if (x === null || x === undefined || String(x).trim() === '') continue; n++; if (parseStamp(x, true, true)) hit++; } return n > 0 && hit > 0; };   // 5.0 review: an all-blank date column is not a date column (it dropped every row)
        head.forEach(function (h, c) {
            var hs = String(h == null ? '' : h).trim();
            var sp = specs.filter(function (s) { return _matches(s, hs); })[0] || null;
            var hu = headerUnit(hs);
            if ((sp && sp.key === 't') || (!sp && _isDateHeader(hs) && !hu.unit && stampCol(c))) { dateCols.push(c); out.columns.push({ src: hs, key: 't', unit: 'date', cat: 'date', factor: null, offset: null }); return; }
            var uText = (sp && sp.unit) || hu.unit;
            if (sp && sp.key === null) return;   // a template may drop a column
            var key = (sp && sp.key) || keyFor(hu.name, uText ? pick(uText, null, hu.name) : null);
            var cv = uText ? conv(uText, key, tp, hu.name) : null;
            if (uText && !cv) warn('UNIT_ASSUMED', 'Unit "' + uText + '" of column "' + hs + '" is not known: values kept as read.', c);
            if (cv && cv.family === 'pressure' && cv.abs === false && /^(psi|kpa|bar|mpa|kg\/cm2|kgf\/cm2)$/i.test(String(uText).replace(/\s+/g, '')))
                warn('UNIT_ASSUMED', 'Column "' + hs + '": a bare "' + uText + '" is read as a gauge pressure' + (famOfKey(key) && famOfKey(key).abs === true ? ' and the site atmospheric pressure (' + _patm(tp) + ' psia) is added' : '') + '.', c);
            var col = { src: hs, key: key, unit: uText || null, cat: cv ? cv.family : null, factor: cv ? cv.factor : 1, offset: cv ? cv.offset : 0 };
            out.columns.push(col); valCols.push({ c: c, col: col });
        });
        // dates: day-first from the values when the template leaves it open
        if (dateCols.length && df === null) {
            var sawD = false, sawM = false, amb = false;
            data.forEach(function (r) { dateCols.forEach(function (c) { var s = typeof r[c] === 'string' ? r[c].trim() : ''; var m = RE_DMY.exec(s); if (!m) return; if (+m[1] > 12) sawD = true; else if (+m[2] > 12) sawM = true; else amb = true; }); });
            if (sawD && !sawM) df = true; else if (sawM && !sawD) df = false;
            else if (amb || (sawD && sawM)) { df = true; warn('DATE_AMBIGUOUS', 'Dates such as 03/04/2026 can be day-first or month-first: read day-first; choose the order in the template if not.'); }
        }
        var tz = (typeof tp.tz === 'string' && _tzMin(tp.tz) !== null) ? tp.tz : null;
        if (!tz && dateCols.length) { tz = _wellTz(); }
        var tzDefaulted = false;
        if (!tz) { tz = '+00:00'; tzDefaulted = true; }
        out.tz = tz;
        var offMs = _tzMin(tz) * 60000, anyLocal = false;
        var skipped = 0, firstSkip = null;
        data.forEach(function (r, i) {
            var rowNo = skip + 2 + i;
            var t = null;
            if (dateCols.length) {
                var dayPart = null, clock = null, full = null, absT = null;
                dateCols.forEach(function (c) {
                    var st = parseStamp(r[c], df, true);
                    if (!st) return;
                    if (st.abs) absT = st.wall;
                    else if (st.kind === 'clock') clock = st.wall;
                    else if (st.kind === 'date') dayPart = st.wall;
                    else full = st.wall;
                });
                if (absT !== null) t = absT;
                else if (full !== null) { t = full - offMs; anyLocal = true; }
                else if (dayPart !== null) { t = dayPart + (clock || 0) - offMs; anyLocal = true; }
                if (t === null) { skipped++; if (firstSkip === null) firstSkip = rowNo; return; }
            }
            var o = {}, any = false;
            valCols.forEach(function (vc) {
                var v = parseNum(r[vc.c], dc);
                if (!_fin(v)) { o[vc.col.key] = null; return; }
                o[vc.col.key] = v * vc.col.factor + vc.col.offset; any = true;
            });
            if (!any && valCols.length) { skipped++; if (firstSkip === null) firstSkip = rowNo; return; }
            out.rows.push(o); if (dateCols.length) out.t_ms.push(t);
        });
        if (skipped) warn('ROW_SKIPPED', skipped + ' row(s) had no readable time or value and were skipped (first: row ' + firstSkip + ').', undefined, firstSkip);
        if (tzDefaulted && anyLocal) warn('TZ_DEFAULT', 'No site time zone: local times read as UTC. Set the time zone in the template or on the well.');
        if (!dateCols.length) out.t_ms = null;
        out.template = { id: tp.id || null, name: tp.name || det.name, dayFirst: df, decimalComma: dc, tz: (typeof tp.tz === 'string' ? tp.tz : null), gasBasis: tp.gasBasis == null ? null : tp.gasBasis,
            columns: out.columns.map(function (c) { return { match: c.src, key: c.key, unit: c.key === 't' ? null : c.unit }; }), skipRows: skip, sheet: tp.sheet || null };
        if (!out.rows.length) { out.ok = false; out.errors.push('No rows could be read.'); }
        return out;
    }

    // ── LAS ──────────────────────────────────────────────────────────
    var LAS_NULL = -999.25;
    function _lasNum(v) { return (v === null || v === undefined || !isFinite(v)) ? String(LAS_NULL) : String(+(+v).toPrecision(12)); }
    function lasWrite(o) {
        o = o || {};
        var curves = Array.isArray(o.curves) ? o.curves : [];
        if (!curves.length) return { ok: false, errors: ['No curves to write.'], text: '' };
        var n = curves[0].data ? curves[0].data.length : 0;
        if (!curves.every(function (c) { return c && Array.isArray(c.data) && c.data.length === n && /^[A-Za-z][A-Za-z0-9_\-]{0,31}$/.test(String(c.mnem || '')); }))
            return { ok: false, errors: ['Every curve needs a mnemonic (letters, digits, _ or -) and the same number of values.'], text: '' };
        var line = function (mn, un, val, desc) { var a = ' ' + mn + '.' + (un || ''); while (a.length < 16) a += ' '; var b = ' ' + (val == null ? '' : String(val)); while (a.length + b.length < 40) b += ' '; return a + b + ' : ' + (desc || '') + '\n'; };
        var clean = function (s) { return String(s == null ? '' : s).replace(/[\r\n:~]/g, ' ').slice(0, 80); };
        var c0 = curves[0].data, w = o.well || {};
        var t = '~VERSION INFORMATION\n' + line('VERS', '', '2.0', 'LAS VERSION 2.0') + line('WRAP', '', 'NO', 'ONE LINE PER INDEX STEP');
        t += '~WELL INFORMATION\n' + line('STRT', curves[0].unit, _lasNum(c0[0]), 'START') + line('STOP', curves[0].unit, _lasNum(c0[n - 1]), 'STOP') +
            line('STEP', curves[0].unit, w.STEP != null ? _lasNum(w.STEP) : '0', 'STEP (0 = irregular)') + line('NULL', '', String(LAS_NULL), 'NULL VALUE');
        Object.keys(w).forEach(function (k) { if (/^(STRT|STOP|STEP|NULL)$/i.test(k) || !/^[A-Za-z][A-Za-z0-9_]{0,15}$/.test(k)) return; t += line(k.toUpperCase(), '', clean(w[k]), k.toUpperCase()); });
        t += '~CURVE INFORMATION\n';
        curves.forEach(function (c) { t += line(String(c.mnem).toUpperCase(), clean(c.unit).replace(/\s+/g, ''), '', clean(c.desc)); });
        if (o.params && typeof o.params === 'object') { t += '~PARAMETER INFORMATION\n'; Object.keys(o.params).forEach(function (k) { if (/^[A-Za-z][A-Za-z0-9_]{0,15}$/.test(k)) t += line(k.toUpperCase(), '', clean(o.params[k]), ''); }); }
        t += '~ASCII\n';
        for (var i = 0; i < n; i++) t += curves.map(function (c) { return _lasNum(c.data[i]); }).join(' ') + '\n';
        return { ok: true, errors: [], text: t };
    }
    function _lasLine(l) {
        var s = l.replace(/^\s+/, ''), dot = s.indexOf('.');
        if (dot <= 0) return null;
        var mn = s.slice(0, dot).trim(), rest = s.slice(dot + 1), sp = rest.search(/\s/), un = sp < 0 ? rest : rest.slice(0, sp), after = sp < 0 ? '' : rest.slice(sp);
        var col = after.lastIndexOf(':');
        return { mnem: mn, unit: un.trim(), value: (col < 0 ? after : after.slice(0, col)).trim(), desc: col < 0 ? '' : after.slice(col + 1).trim() };
    }
    function lasRead(text) {
        var out = { ok: true, errors: [], warnings: [], version: null, wrap: false, well: {}, params: {}, curves: [], data: {}, nul: LAS_NULL, rows: 0, sets: {} };
        var lines = String(text == null ? '' : text).replace(/^﻿/, '').split(/\r\n|\n|\r/);
        var sec = null, secName = '', tokens = [], dlm = null, v3 = {}, cur3 = null;
        lines.forEach(function (raw) {
            var l = raw.replace(/\s+$/, '');
            if (!l.trim() || l.trim().charAt(0) === '#') return;
            if (l.charAt(0) === '~') {
                secName = l.slice(1).trim(); var c = secName.charAt(0).toUpperCase(); sec = c;
                var m3 = /^([A-Za-z]+)_(Parameter|Definition|Data)\b/i.exec(secName);
                if (m3 && out.version >= 3) { var set = m3[1]; v3[set] = v3[set] || { params: {}, curves: [], rows: [] }; cur3 = { set: set, kind: m3[2].toLowerCase() }; sec = '3'; }
                else if (out.version >= 3 && /^A/i.test(secName)) { cur3 = { set: 'Log', kind: 'data' }; v3.Log = v3.Log || { params: {}, curves: out.curves, rows: [] }; sec = '3'; }
                else cur3 = null;
                return;
            }
            if (sec === 'A') { l.trim().split(/\s+/).forEach(function (x) { tokens.push(x); }); return; }
            if (sec === '3' && cur3) {
                if (cur3.kind === 'data') { var d = dlm === 'COMMA' ? l.split(',') : dlm === 'TAB' ? l.split('\t') : l.trim().split(/\s+/); v3[cur3.set].rows.push(d.map(function (x) { return x.trim(); })); return; }
                var p3 = _lasLine(l); if (!p3) return;
                if (cur3.kind === 'definition') v3[cur3.set].curves.push({ mnem: p3.mnem, unit: p3.unit, desc: p3.desc });
                else v3[cur3.set].params[p3.mnem.toUpperCase()] = { unit: p3.unit, value: p3.value, desc: p3.desc };
                return;
            }
            var p = _lasLine(l); if (!p) return;
            var M = p.mnem.toUpperCase();
            if (sec === 'V') { if (M === 'VERS') out.version = parseFloat(p.value); else if (M === 'WRAP') out.wrap = /^Y/i.test(p.value); else if (M === 'DLM') dlm = String(p.value).toUpperCase(); }
            else if (sec === 'W') { out.well[M] = { unit: p.unit, value: p.value, desc: p.desc }; if (M === 'NULL' && isFinite(parseFloat(p.value))) out.nul = parseFloat(p.value); }
            else if (sec === 'C') out.curves.push({ mnem: p.mnem, unit: p.unit, desc: p.desc });
            else if (sec === 'P') out.params[M] = { unit: p.unit, value: p.value, desc: p.desc };
        });
        if (!(out.version >= 1.2)) { out.ok = false; out.errors.push('Not a LAS file (no ~VERSION section with VERS).'); return out; }
        var nul = out.nul, val = function (x) { var v = parseFloat(String(x).replace(dlm === 'COMMA' ? /^$/ : /,/, '.')); return (!isFinite(v) || Math.abs(v - nul) < 1e-9) ? null : v; };
        if (out.version < 3) {
            var nc = out.curves.length;
            if (!nc) { out.ok = false; out.errors.push('No ~CURVE section.'); return out; }
            out.curves.forEach(function (c) { out.data[c.mnem] = []; });
            if (tokens.length % nc) out.warnings.push({ code: 'ROW_SKIPPED', msg: 'The data section does not divide into whole rows of ' + nc + ' values; the last partial row is dropped.' });
            for (var i = 0; i + nc <= tokens.length; i += nc) { for (var k = 0; k < nc; k++) out.data[out.curves[k].mnem].push(val(tokens[i + k])); out.rows++; }
        } else {
            out.dlm = dlm || 'SPACE';
            Object.keys(v3).forEach(function (s) {
                var S = v3[s], d = {};
                S.curves.forEach(function (c, k) { d[c.mnem] = S.rows.map(function (r) { var v = val(r[k]); return v === null && r[k] != null && !isFinite(parseFloat(r[k])) && String(r[k]).trim() !== '' ? String(r[k]).trim() : v; }); });
                out.sets[s] = { params: S.params, curves: S.curves, data: d, rows: S.rows.length };
            });
            var tset = out.sets.Test || null;
            if (tset) { out.curves = tset.curves; out.data = tset.data; out.rows = tset.rows; out.params = Object.assign({}, out.params, tset.params); }
            else { out.warnings.push({ code: 'LAS3_PARTIAL', msg: 'LAS 3.0: only the test sections are read (no ~Test_ section in this file).' }); if (out.sets.Log) { out.curves = out.sets.Log.curves; out.data = out.sets.Log.data; out.rows = out.sets.Log.rows; } }
        }
        return out;
    }
    function lasToTable(las) {
        if (!las || !las.ok || !las.curves || !las.curves.length) return [];
        var head = las.curves.map(function (c) { return c.unit ? c.mnem + ' (' + c.unit + ')' : c.mnem; }), rows = [head];
        for (var i = 0; i < las.rows; i++) rows.push(las.curves.map(function (c) { var v = las.data[c.mnem][i]; return v === null || v === undefined ? '' : v; }));
        return rows;
    }

    // ── datum and gauge-to-gauge ─────────────────────────────────────
    function datum(ds, o) {
        o = o || {};
        var a = +o.from_ft, b = +o.to_ft, g = +o.grad_psi_ft;
        if (!(_fin(a) && _fin(b) && _fin(g))) return { ok: false, errors: ['Enter the gauge depth, the datum depth (TVD, ft) and the gradient (psi/ft).'] };
        if (g < 0 || g > 1.5) return { ok: false, errors: ['The gradient must be between 0 and 1.5 psi/ft.'] };
        var shift = g * (b - a), src = Array.isArray(ds) ? ds : (ds && (ds.p || ds.values)) || [];
        var p = Array.prototype.map.call(src, function (v) { return _fin(+v) && v !== null ? +v + shift : null; });
        return { ok: true, errors: [], shift_psi: shift, p: p, note: 'p_datum = p_gauge + gradient × (datum TVD − gauge TVD)' };
    }
    function gaugeDiff(A, B) {
        var ta = A && A.t, pa = A && A.p, tb = B && B.t, pb = B && B.p;
        if (!ta || !pa || !tb || !pb || !ta.length || tb.length < 2) return { ok: false, errors: ['Two gauge records with times and pressures are needed.'] };
        var out = { ok: true, errors: [], t: [], d: [], n: 0, outside: 0, mean: null, sd: null, min: null, max: null };
        var j = 0, s = 0, s2 = 0;
        for (var i = 0; i < ta.length; i++) {
            var t = ta[i]; if (!_fin(t) || !_fin(pa[i])) continue;
            if (t < tb[0] || t > tb[tb.length - 1]) { out.outside++; continue; }
            while (j < tb.length - 2 && tb[j + 1] < t) j++;
            var t0 = tb[j], t1 = tb[j + 1], p0 = pb[j], p1 = pb[j + 1];
            if (!_fin(p0) || !_fin(p1)) continue;
            var pbv = t1 === t0 ? p0 : p0 + (p1 - p0) * (t - t0) / (t1 - t0), d = pa[i] - pbv;
            out.t.push(t); out.d.push(d); out.n++; s += d; s2 += d * d;
            out.min = out.min === null ? d : Math.min(out.min, d); out.max = out.max === null ? d : Math.max(out.max, d);
        }
        if (!out.n) { out.ok = false; out.errors.push('The two records do not overlap in time.'); return out; }
        out.mean = s / out.n; out.sd = out.n > 1 ? Math.sqrt(Math.max(0, (s2 - s * s / out.n) / (out.n - 1))) : 0;
        return out;
    }

    // ── templates (device pref) ──────────────────────────────────────
    function _tplRead() { try { var s = G.localStorage, a = s ? JSON.parse(s.getItem(TPL_KEY) || '[]') : []; return Array.isArray(a) ? a.filter(function (x) { return x && typeof x.id === 'string'; }) : []; } catch (e) { return []; } }
    function _tplWrite(a) {
        var txt = JSON.stringify(a);
        try { if (typeof G.WTS_lsSet === 'function') return G.WTS_lsSet(TPL_KEY, txt, { raw: true }) !== false; } catch (e) {}   // the host's one write path
        return false;
    }
    function _cleanTpl(t) {
        var o = { id: (typeof t.id === 'string' && /^u[a-z0-9]{1,20}$/.test(t.id)) ? t.id : null, name: String(t.name || 'Template').slice(0, 60),
            dayFirst: t.dayFirst === true || t.dayFirst === false ? t.dayFirst : null, decimalComma: t.decimalComma === true || t.decimalComma === false ? t.decimalComma : null,
            tz: typeof t.tz === 'string' && _tzMin(t.tz) !== null ? t.tz : null, gasBasis: t.gasBasis === 'scf' || t.gasBasis === '15C' ? t.gasBasis : null,
            columns: (Array.isArray(t.columns) ? t.columns : []).slice(0, 64).map(function (c) { return { match: String(c && c.match != null ? c.match : '').slice(0, 80), key: c && c.key === null ? null : String(c && c.key || '').slice(0, 40), unit: c && c.unit ? String(c.unit).slice(0, 20) : null }; }),
            skipRows: Math.max(0, Math.min(1000, Math.floor(+t.skipRows) || 0)), sheet: t.sheet ? String(t.sheet).slice(0, 60) : null };
        if (_fin(+t.patm_psia) && +t.patm_psia >= 4 && +t.patm_psia <= 16) o.patm_psia = +t.patm_psia;
        return o;
    }
    var templates = {
        KEY: TPL_KEY, MAX: TPL_MAX,
        list: function () { return _tplRead(); },
        get: function (id) { return _tplRead().filter(function (x) { return x.id === id; })[0] || null; },
        save: function (t) {
            if (!t || typeof t !== 'object') return { ok: false, error: 'not a template' };
            var a = _tplRead(), o = _cleanTpl(t), ix = o.id ? a.map(function (x) { return x.id; }).indexOf(o.id) : -1;
            if (ix < 0 && a.length >= TPL_MAX) return { ok: false, error: 'at most ' + TPL_MAX + ' templates: remove one first' };
            if (!o.id) { var n = 0; do { o.id = 'u' + (Date.now().toString(36) + (n++).toString(36)).slice(-12); } while (a.some(function (x) { return x.id === o.id; })); }
            if (ix < 0) a.push(o); else a[ix] = o;
            return _tplWrite(a) ? { ok: true, template: o } : { ok: false, error: 'storage is full' };
        },
        remove: function (id) { var a = _tplRead(), b = a.filter(function (x) { return x.id !== id; }); if (b.length === a.length) return false; return _tplWrite(b); }
    };

    G.WTS_import = {
        VERSION: VERSION, EXACT: EXACT, ATM_PSIA: ATM_PSIA,
        map: map, detect: detect, table: table, datum: datum, gaugeDiff: gaugeDiff,
        las: { read: lasRead, write: lasWrite, toTable: lasToTable, NULL: LAS_NULL },
        unit: unit, unitTable: unitTable, headerUnit: headerUnit, toCanon: toCanon, parseNumber: parseNum, parseStamp: parseStamp, normUnit: norm,
        templates: templates
    };
    if (G.__V5_STUBS && G.__V5_STUBS.indexOf) { var ix = G.__V5_STUBS.indexOf('WTS_import'); if (ix !== -1) G.__V5_STUBS.splice(ix, 1); }
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var I = G.WTS_import; if (!I || !I.map) return;
    var r = I.map([['Date', 'Time', 'WHP (bar)', 'Oil (m3/d)'], ['03/04/2026', '06:00', '10', '100']], { dayFirst: true, tz: '+04:00' });
    var ok = r.ok && r.t_ms[0] === 1775181600000 && Math.abs(r.rows[0].whp_psig - 145.037738) < 1e-4 && Math.abs(r.rows[0].oil_stbd - 628.9811) < 1e-4;
    if (!ok && typeof console !== 'undefined') console.error('[import self-test] L2-IMP-1 failed', JSON.stringify(r).slice(0, 300));
})();
