// ════════════════════════════════════════════════════════════════════
// WTS — 49-calc-api.js  (Round 9 data module: no page in window.WTS_calcRegistry, no route, no sidebar row)
// Release 5.5, lane 5.5/L3 — the CALCULATION API (docs/V5X-PLAN.md §5.5-3 C55-4, §5.5-6; fixture tests/_v5x-55-shapes.js;
// the case-file format is documented in docs/CASE-FORMAT.md).
//
// A documented JSON case format ("wts-cases" v1) and a runner over an ALLOW-LIST of existing pure engines. A case file can only name a
// key of ENGINES (rule A1: the function is G[ENGINES[key].fn], resolved at call time — never window[name] from the file). Inputs are
// checked against a hand-written schema read from each engine's own header and validation (A2, pinned by the API-SCHEMA source test),
// converted to field units by the units layer (A3), and run inside WTS_units.runCanonical (A4). Nothing is stored, no DOM is touched,
// no timer is started by parse / runCase / to* (the Job runner of the Batch card drives job() with PRiSM_autoInterp.drive).
//
// PUBLIC  window.WTS_calcApi = {
//   VERSION, FORMAT 'wts-cases', RESULTS 'wts-results', LIMITS {bytes, cases, idRe},
//   ENGINES {<key>: {fn, module, title, version, inputs {<name>: FIELD}, outputs [dot paths], example {input}, pure:true}},
//   list() → [{key, title, module, version, available, inputs}]
//   parse(text) → {ok, errors[{code, id?, msg}], warnings[], cases[CASE]}
//   runCase(case) → RESULT {id, engine, ok, errors[{code, path?, msg}], warnings[{code, msg}], output, expect, ms}
//   job(cases, o?) → Job {step() → {done, progress, label}, result() → RESULTS, cancel(), done, progress}
//   results(list, o?) → RESULTS (summary + hashes over finished RESULT rows)
//   toCsv(results) / toJson(results) → string;  toWorkbook(results) → Uint8Array | null (5.1 WTS_xlsx at call time)
//   formatDoc(key?) → plain text generated from ENGINES (the in-app "Format" view)
//   example(key?) → a case file object with the example of one / every listed engine
//   hashOutput(output) → the object that enters hashes.outputs (rule A5)
// }
// FIELD = {type 'number'|'text'|'bool'|'enum'|'object', cat: WTS_units category | null, unit: imperial unit id | null, req, values?,
//          valuesFrom?: 'tubulars' (enum keys read from WTS_tubulars at call time), fields?: {<name>: FIELD}, schema?: 'PROG' | 'RHEO'}
// Codes — parse: BAD_JSON, BAD_FORMAT, BAD_VERSION, TOO_BIG, TOO_MANY, BAD_ID, DUP_ID, BAD_TOL (frozen); run: UNKNOWN_ENGINE,
// MISSING_ENGINE, BAD_FIELD, BAD_UNIT, GAS_BASIS_UNIT (frozen), ENGINE_ERROR (the engine threw), plus the engine's own codes.
// D17: the API is a file format and a runner — no engineering method of its own (§5.5-4: N/A); each engine keeps its own labels.
// No timers, polling or function wrapping. Field units inside.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var VERSION = '1.0.0';
    var FORMAT = 'wts-cases', RESULTS = 'wts-results';
    var MAX_BYTES = 2 * 1024 * 1024, MAX_CASES = 500, ID_RE = /^[A-Za-z0-9_.-]{1,40}$/, TOL_DEFAULT = 1e-9;
    var HASH_DROP_KEYS = { errors: 1, warnings: 1, msg: 1, text: 1 };
    var ENUM_STR = /^[A-Za-z0-9_.:-]{0,40}$/;

    // ── helpers (realm-safe: no instanceof) ──────────────────────────
    function _tag(x) { return Object.prototype.toString.call(x); }
    function _isObj(x) { return x !== null && typeof x === 'object' && _tag(x) === '[object Object]'; }
    function _isArr(x) { return _tag(x) === '[object Array]'; }
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _str(s, n) { return String(s == null ? '' : s).slice(0, n || 300); }
    function _now() { try { return (G.performance && typeof G.performance.now === 'function') ? G.performance.now() : Date.now(); } catch (e) { return Date.now(); } }
    function _units() { var U = G.WTS_units; return (U && U.CATEGORIES) ? U : null; }

    function F(type, cat, unit, req, extra) {
        var f = { type: type, cat: cat || null, unit: unit || null, req: !!req };
        if (extra) Object.keys(extra).forEach(function (k) { f[k] = extra[k]; });
        return f;
    }
    function num(cat, unit, req) { return F('number', cat, unit, req); }

    // ── the allow-list (C55-4 table; inputs from each engine's header comment and validation) ──
    // flareghg y: the engine's own COMP keys (43-calc-flareghg.js var COMP, iterated over inp.y), each mol %, no category (§5.5-3).
    var FLARE_COMP = ['c1', 'c2', 'c3', 'ic4', 'nc4', 'ic5', 'nc5', 'c6', 'c7', 'co2', 'n2', 'h2s'];
    var Y_FIELDS = {};
    FLARE_COMP.forEach(function (k) { Y_FIELDS[k] = F('number', null, '%', false); });
    var FLARE_Y_EXAMPLE = { c1: 85, c2: 6, c3: 3, ic4: 0.6, nc4: 0.8, ic5: 0.3, nc5: 0.3, c6: 0.2, c7: 0.2, co2: 2, n2: 1.5, h2s: 0.1 };

    var ENGINES = {
        gradient: {
            fn: 'WTS_gradient_compute', module: '48-calc-wellkill.js', title: 'Liquid / mixed gradient (surface ↔ bottomhole)', version: '1',
            inputs: {
                dir: F('enum', null, null, false, { values: ['s2b', 'b2s'] }),
                p: num('pressureG', 'psig', true), tvd: num('length', 'ft', true), gasLen: num('length', 'ft', false), mixLen: num('length', 'ft', false),
                hl: num('percent', '%', true), rho: num('densityLiquid', 'lb/gal', true), sg: num('sg', 'sg', true), t: num('temperature', 'F', true),
                z: num('dimensionless', null, true)
            },
            outputs: ['pSurf', 'pBot', 'avgGrad', 'liqGrad', 'gasGradBot'],
            outUnits: ['psig', 'psig', 'psi/ft', 'psi/ft', 'psi/ft'],
            example: { dir: 's2b', p: 1500, tvd: 10000, gasLen: 2000, mixLen: 1000, hl: 40, rho: 8.6, sg: 0.65, t: 150, z: 0.9 },
            pure: true
        },
        wellkill: {
            fn: 'WTS_wellkill_compute', module: '48-calc-wellkill.js', title: 'Well kill & bullhead (kill weight, volumes, surface pressure limits)', version: '1',
            inputs: {
                pres: num('pressure', 'psi', true), tvd: num('length', 'ft', true), ob: num('pressure', 'psi', true), kwo: num('densityLiquid', 'lb/gal', false),
                fg: num('densityLiquid', 'lb/gal', true), wf: num('densityLiquid', 'lb/gal', true), ann: num('densityLiquid', 'lb/gal', true),
                stvd: num('length', 'ft', false), sfg: num('densityLiquid', 'lb/gal', false),
                tub: F('enum', null, null, true, { valuesFrom: 'tubulars' }), cas: F('enum', null, null, true, { valuesFrom: 'tubulars' }),
                pmd: num('length', 'ft', true), ptvd: num('length', 'ft', true), tmd: num('length', 'ft', true), bmd: num('length', 'ft', true),
                pbtd: num('length', 'ft', true), tpmd: num('length', 'ft', false),
                to: F('enum', null, null, false, { values: ['top', 'bot', 'pbtd'] }),
                od: num('percent', '%', true), pump: num('volume', 'bbl', true), spm: num('count', null, false), mu: num('viscosity', 'cp', false),
                rough: num('lengthSmall', 'in', false),
                // 5.3 (K3d): optional non-Newtonian kill-fluid rheology for the bullhead friction, validated by the engine / WTS_hydraulics
                // (absent or model 'newtonian' = the Newtonian default; any other model is provisional)
                rheo: F('object', null, null, false, { schema: 'RHEO' })
            },
            outputs: ['kill.kwf', 'kill.used', 'bullhead.vol', 'bullhead.pumped', 'bullhead.strokes', 'limits.maspStart', 'limits.maspEnd'],
            outUnits: ['lb/gal', 'lb/gal', 'bbl', 'bbl', '', 'psi', 'psi'],
            example: { pres: 5400, tvd: 10000, ob: 200, kwo: null, fg: 15, wf: 1.9, ann: 8.6, stvd: null, sfg: null, tub: 'tubing-2.875-6.5', cas: 'casing-7-29',
                       pmd: 9800, ptvd: 9620, tmd: 10150, bmd: 10250, pbtd: 10400, tpmd: null, to: 'top', od: 10, pump: 0.1, spm: 40, mu: 2, rough: 0.0018 },
            pure: true
        },
        flareghg: {
            fn: 'WTS_flareghg_compute', module: '43-calc-flareghg.js', title: 'Flare & burner emissions (CO2, CH4, N2O, CO2e)', version: '1',
            inputs: {
                qg: num('gasRate', 'MMSCFD', true), qo: num('liquidRate', 'bbl/d', false), hrs: num('time', 'hr', true), ce: num('percent', '%', true),
                ox1: F('bool', null, null, false), gwp: F('enum', null, null, false, { values: ['ar5', 'ar6', 'ar4'] }),
                tb: num('temperature', 'F', true), pbase: num('pressureBase', 'psia', true), api: num('api', 'API', false), wc: num('percent', '%', false),
                c7n: num(null, null, true),
                y: F('object', null, null, true, { fields: Y_FIELDS })
            },
            outputs: ['co2e_t', 'co2_t', 'ch4_t', 'n2o_kg', 'so2_t', 'E_MMBtu'],
            outUnits: ['t', 't', 't', 'kg', 't', 'MMBtu'],
            example: { qg: 5, hrs: 24, ce: 98, ox1: false, gwp: 'ar5', tb: 60, pbase: 14.696, y: FLARE_Y_EXAMPLE, c7n: 7, qo: 0, api: 40, wc: 85 },
            pure: true
        },
        h2sroe: {
            fn: 'WTS_h2sroe_compute', module: '44-calc-h2sroe.js', title: 'H2S radius of exposure, SO2 from flaring, scavenger dosing', version: '1',
            inputs: {
                q: num('gasRate', 'MMSCFD', true), ppm: num('concentration', 'ppm', true),
                fq: num('gasRate', 'MMSCFD', true), fppm: num('concentration', 'ppm', true), fce: num('percent', '%', true),
                sq: num('gasRate', 'MMSCFD', true), sin: num('concentration', 'ppm', true), sout: num('concentration', 'ppm', true),
                ratio: num('volPerMass', 'gal/lb', true)
            },
            outputs: ['roe.x100_ft', 'roe.x500_ft', 'so2.so2_lbhr', 'so2.h2s_lbhr', 'scav.gal_d', 'scav.lb_d'],
            outUnits: ['ft', 'ft', 'lb/hr', 'lb/hr', 'gal/d', 'lb/d'],
            example: { q: 10, ppm: 10000, fq: 5, fppm: 10000, fce: 98, sq: 5, sin: 50, sout: 4, ratio: 1.5 },
            pure: true
        },
        testcost: {
            // 5.5/L1 engine through its thin wrapper WTS_testcost_compute(input) = WTS_testcost.estimate(input.prog, input.opts);
            // until that lane is loaded the case answers MISSING_ENGINE (A1). allowSmallN and actuals are not accepted from files.
            fn: 'WTS_testcost_compute', module: '49-calc-testcost.js', title: 'Test programme time & cost (P10 / P50 / P90)', version: '1',
            inputs: {
                prog: F('object', null, null, true, { schema: 'PROG' }),
                opts: F('object', null, null, false, { fields: { keepSamples: F('bool', null, null, false), asOf_h: num('time', 'hr', false) } })
            },
            outputs: ['ml.time_h', 'ml.cost', 'mean.cost', 'p.P10.cost', 'p.P50.cost', 'p.P90.cost'],
            outUnits: ['hr', '', '', '', '', ''],   // costs in the programme's own currency label
            example: {
                prog: { v: 1, name: 'Example programme', currency: '', sim: { n: 1000, seed: 1, corr: 'independent' },
                    steps: [{ id: 's1', kind: 'rigup', label: 'Rig-up', dur: { lo: 10, ml: 12, hi: 18 }, src: 'rule', periodId: null, actual_h: null, perHour: 0, fixed: 0 },
                            { id: 's2', kind: 'flow', label: 'Flow', dur: { lo: 18, ml: 24, hi: 36 }, src: 'user', periodId: null, actual_h: null, perHour: 0, fixed: 0 },
                            { id: 's3', kind: 'shutin', label: 'Build-up', dur: { lo: 28.8, ml: 36, hi: 54 }, src: 'user', periodId: null, actual_h: null, perHour: 0, fixed: 0 },
                            { id: 's4', kind: 'rigdown', label: 'Rig-down', dur: { lo: 8, ml: 10, hi: 14 }, src: 'rule', periodId: null, actual_h: null, perHour: 0, fixed: 0 }],
                    resources: [{ id: 'r1', name: 'well-test package', kind: 'equipment', rate_day: 0, from: 's1', to: 's4', mob: 0, demob: 0 }] }
            },
            pure: true
        }
    };

    // ── units (A3) ───────────────────────────────────────────────────
    function _gasSign(U, cat) {
        var gb = U && U.gasBasis && U.gasBasis.CATEGORIES;
        if (gb && _has(gb, cat) && (gb[cat] === 1 || gb[cat] === -1)) return gb[cat];
        var c = U && U.CATEGORIES && U.CATEGORIES[cat];
        return (c && (c.gasStd === 1 || c.gasStd === -1)) ? c.gasStd : 0;
    }
    function _ids(U, cat) {
        var c = U && U.CATEGORIES && U.CATEGORIES[cat];
        return c ? { imp: c.imperial ? c.imperial.unit : null, met: c.metric ? c.metric.unit : null } : null;
    }

    function _enumValues(f) {
        if (_isArr(f.values)) return f.values;
        if (f.valuesFrom === 'tubulars') {
            var T = G.WTS_tubulars;
            if (T && typeof T.all === 'function') return T.all().map(function (r) { return r && r.key; }).filter(function (k) { return typeof k === 'string'; });
            return null;   // no table loaded: the engine itself refuses an unknown key
        }
        return null;
    }

    // check / convert one value; errs collects {code, path, msg}; returns {v} or null
    function _field(name, f, raw, path, errs) {
        var p = path ? path + '.' + name : name;
        if (raw === undefined) {
            if (f.req) errs.push({ code: 'BAD_FIELD', path: p, msg: p + ' is required' });
            return null;
        }
        if (raw === null) {
            if (f.req) { errs.push({ code: 'BAD_FIELD', path: p, msg: p + ' is required (null given)' }); return null; }
            return { v: null };
        }
        if (f.type === 'number') {
            if (_fin(raw)) return { v: raw };
            if (_isObj(raw) && _has(raw, 'value') && _has(raw, 'unit')) {
                var keys = Object.keys(raw);
                if (keys.length !== 2) { errs.push({ code: 'BAD_FIELD', path: p, msg: p + ': a unit value has exactly the keys "value" and "unit"' }); return null; }
                if (!_fin(raw.value)) { errs.push({ code: 'BAD_FIELD', path: p, msg: p + '.value must be a finite number' }); return null; }
                var unit = String(raw.unit);
                if (!f.cat) {
                    if (f.unit != null && unit === f.unit) return { v: raw.value };
                    errs.push({ code: 'BAD_UNIT', path: p, msg: p + ': unit "' + _str(unit, 20) + '" is not accepted' + (f.unit != null ? ' (use "' + f.unit + '" or a plain number)' : ' (a plain number only)') });
                    return null;
                }
                var U = _units(), id = _ids(U, f.cat);
                if (!id) { errs.push({ code: 'BAD_UNIT', path: p, msg: p + ': the units layer has no category ' + f.cat }); return null; }
                if (unit === id.imp) return { v: raw.value };
                if (_gasSign(U, f.cat) !== 0) {
                    errs.push({ code: 'GAS_BASIS_UNIT', path: p, msg: p + ': a standard gas quantity is accepted in "' + id.imp + '" only (the meaning of a metric standard volume depends on the gas basis setting)' });
                    return null;
                }
                if (unit === id.met && typeof U.convertCategory === 'function') return { v: U.convertCategory(raw.value, f.cat, 'metric', 'imperial') };
                errs.push({ code: 'BAD_UNIT', path: p, msg: p + ': unit "' + _str(unit, 20) + '" is not "' + id.imp + '" or "' + id.met + '"' });
                return null;
            }
            errs.push({ code: 'BAD_FIELD', path: p, msg: p + ' must be a finite number or {"value", "unit"}' });
            return null;
        }
        if (f.type === 'text') { if (typeof raw === 'string') return { v: raw }; errs.push({ code: 'BAD_FIELD', path: p, msg: p + ' must be text' }); return null; }
        if (f.type === 'bool') { if (typeof raw === 'boolean') return { v: raw }; errs.push({ code: 'BAD_FIELD', path: p, msg: p + ' must be true or false' }); return null; }
        if (f.type === 'enum') {
            var vals = _enumValues(f);
            if (typeof raw === 'string' && (!vals || vals.indexOf(raw) !== -1)) return { v: raw };
            errs.push({ code: 'BAD_FIELD', path: p, msg: p + ' must be one of ' + (vals ? vals.slice(0, 12).join(', ') + (vals.length > 12 ? ', …' : '') : 'the listed values') });
            return null;
        }
        if (f.type === 'object') {
            if (!_isObj(raw)) { errs.push({ code: 'BAD_FIELD', path: p, msg: p + ' must be an object' }); return null; }
            if (f.schema) return { v: JSON.parse(JSON.stringify(raw)) };   // validated by the engine itself; never converted
            var out = {}, n0 = errs.length;
            _fields(f.fields || {}, raw, p, errs, out);
            return errs.length > n0 ? null : { v: out };
        }
        errs.push({ code: 'BAD_FIELD', path: p, msg: p + ': unknown field type' });
        return null;
    }
    function _fields(schema, raw, path, errs, out) {
        Object.keys(raw).forEach(function (k) {
            if (!_has(schema, k)) errs.push({ code: 'BAD_FIELD', path: path ? path + '.' + k : k, msg: (path ? path + '.' + k : k) + ' is not an input of this calculation' });
        });
        Object.keys(schema).forEach(function (k) {
            var r = _field(k, schema[k], _has(raw, k) ? raw[k] : undefined, path, errs);
            if (r) out[k] = r.v;
        });
        return out;
    }
    function convert(key, input) {
        var E = _has(ENGINES, key) ? ENGINES[key] : null;
        if (!E) return { ok: false, errors: [{ code: 'UNKNOWN_ENGINE', msg: 'no listed calculation "' + _str(key, 40) + '"' }], input: null };
        var errs = [], out = {};
        if (!_isObj(input)) errs.push({ code: 'BAD_FIELD', path: 'input', msg: 'input must be an object' });
        else _fields(E.inputs, input, '', errs, out);
        return { ok: !errs.length, errors: errs, input: errs.length ? null : out };
    }

    // ── output cleaning and hashing (A5) ─────────────────────────────
    function _clean(v, stack) {
        if (v === null || v === undefined) return null;
        var t = typeof v;
        if (t === 'number') return isFinite(v) ? (v === 0 ? 0 : v) : null;
        if (t === 'boolean' || t === 'string') return v;
        if (t === 'function' || t === 'symbol' || t === 'bigint') return undefined;
        if (stack.indexOf(v) !== -1) return null;
        stack.push(v);
        var out;
        if (_isArr(v) || (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(v) && _tag(v) !== '[object DataView]')) {
            out = [];
            for (var i = 0; i < v.length; i++) { var c = _clean(v[i], stack); out.push(c === undefined ? null : c); }
        } else if (_tag(v) === '[object Date]') {
            out = isFinite(v.getTime()) ? v.toISOString() : null;
        } else {
            out = {};
            Object.keys(v).forEach(function (k) { var c = _clean(v[k], stack); if (c !== undefined) out[k] = c; });
        }
        stack.pop();
        return out;
    }
    // The part of an output that enters hashes.outputs: numbers, booleans, null and short identifier-like strings (enum values such as
    // 'turbulent', 'ar5', 'tubing-2.875-6.5'); every other string (messages, labels, unit text — they follow the display units) and
    // the keys errors / warnings / msg / text are left out (55-D8).
    function hashOutput(v) {
        if (v === null || v === undefined) return null;
        var t = typeof v;
        if (t === 'number' || t === 'boolean') return v;
        if (t === 'string') return ENUM_STR.test(v) ? v : undefined;
        if (_isArr(v)) return v.map(function (x) { var c = hashOutput(x); return c === undefined ? null : c; });
        if (t === 'object') {
            var o = {};
            Object.keys(v).forEach(function (k) { if (HASH_DROP_KEYS[k]) return; var c = hashOutput(v[k]); if (c !== undefined) o[k] = c; });
            return o;
        }
        return undefined;
    }
    function _sha() {
        var R = G.WTS_runSnap;
        if (R && !R.NOT_BUILT && typeof R.sha256 === 'function') return R.sha256;
        var B = G.WTS_buildup && G.WTS_buildup.review;
        if (B && typeof B.sha256 === 'function') return B.sha256;
        return null;
    }
    function _canon(x) {
        var A = G.PRiSM_autoInterp;
        return (A && typeof A.canon === 'function') ? A.canon(x, 'inputs') : null;
    }
    function _hash(x) {
        var s = _sha(), c = _canon(x);
        return (s && c != null) ? s(c) : null;
    }

    // ── parse ────────────────────────────────────────────────────────
    function parse(text) {
        var res = { ok: false, errors: [], warnings: [], cases: [] };
        var s = typeof text === 'string' ? text : (text == null ? '' : String(text));
        if (s.length > MAX_BYTES) { res.errors.push({ code: 'TOO_BIG', msg: 'the file is larger than 2 MB' }); return res; }
        var j;
        try { j = JSON.parse(s.replace(/^﻿/, '')); } catch (e) { res.errors.push({ code: 'BAD_JSON', msg: 'not JSON: ' + _str(e && e.message, 120) }); return res; }
        if (!_isObj(j) || j.format !== FORMAT) { res.errors.push({ code: 'BAD_FORMAT', msg: 'format must be "' + FORMAT + '"' }); return res; }
        if (!_fin(j.v) || j.v > 1 || j.v < 1 || Math.floor(j.v) !== j.v) { res.errors.push({ code: 'BAD_VERSION', msg: 'v must be 1 (this reader knows version 1)' }); return res; }
        if (j.units != null && j.units !== 'field') res.warnings.push({ code: 'UNITS', msg: 'units "' + _str(j.units, 20) + '" read as "field": per-value units go in {"value", "unit"}' });
        var cs = j.cases;
        if (!_isArr(cs)) { res.errors.push({ code: 'BAD_FORMAT', msg: 'cases must be a list' }); return res; }
        if (cs.length > MAX_CASES) { res.errors.push({ code: 'TOO_MANY', msg: 'more than ' + MAX_CASES + ' cases (' + cs.length + ')' }); return res; }
        var seen = {};
        cs.forEach(function (c, i) {
            var where = 'case ' + (i + 1);
            if (!_isObj(c)) { res.errors.push({ code: 'BAD_FORMAT', msg: where + ' is not an object' }); return; }
            var id = c.id, bad = false;
            if (typeof id !== 'string' || !ID_RE.test(id)) { res.errors.push({ code: 'BAD_ID', id: typeof id === 'string' ? _str(id, 40) : null, msg: where + ': id must match [A-Za-z0-9_.-], 1–40 characters' }); bad = true; }
            else if (_has(seen, id)) { res.errors.push({ code: 'DUP_ID', id: id, msg: 'id "' + id + '" is used twice' }); bad = true; }
            else seen[id] = 1;
            var tol = TOL_DEFAULT;
            if (_has(c, 'tol')) {
                if (!_fin(c.tol) || c.tol < 0) { res.errors.push({ code: 'BAD_TOL', id: typeof id === 'string' ? _str(id, 40) : null, msg: where + ': tol must be a finite number ≥ 0' }); bad = true; }
                else tol = c.tol;
            }
            if (bad) return;
            res.cases.push({ id: id, engine: typeof c.engine === 'string' ? c.engine : String(c.engine), input: _has(c, 'input') ? c.input : undefined,
                             expect: _isObj(c.expect) ? c.expect : null, tol: tol });
        });
        res.ok = res.errors.length === 0;
        return res;
    }

    // ── run ──────────────────────────────────────────────────────────
    function _get(o, path) {
        var parts = String(path).split('.'), cur = o;
        for (var i = 0; i < parts.length; i++) {
            if (cur === null || typeof cur !== 'object' || !_has(cur, parts[i])) return undefined;
            cur = cur[parts[i]];
        }
        return cur;
    }
    function _engineMsgs(out, key) {
        var list = [];
        function add(x) {
            if (x == null) return;
            if (typeof x === 'string') list.push({ code: key === 'warnings' ? 'ENGINE_WARNING' : 'ENGINE', msg: _str(x, 300) });
            else if (_isObj(x)) list.push({ code: _str(x.code || (key === 'warnings' ? 'ENGINE_WARNING' : 'ENGINE'), 40), msg: _str(x.msg || x.text || x.message || x.code || '', 300) });
        }
        if (!_isObj(out)) return list;
        if (_isArr(out[key])) out[key].forEach(add);
        else Object.keys(out).forEach(function (k) { var c = out[k]; if (_isObj(c) && _isArr(c[key])) c[key].forEach(add); });   // h2sroe: per card
        return list;
    }
    function _expect(c, output) {
        if (!_isObj(c.expect)) return null;
        var tol = _fin(c.tol) ? c.tol : TOL_DEFAULT, fails = [];
        Object.keys(c.expect).forEach(function (path) {
            var want = c.expect[path], got = _get(output, path);
            if (got === undefined) got = null;
            var pass = (typeof want === 'number') ? (_fin(got) && Math.abs(got - want) <= tol) : (got === want);
            if (!pass) fails.push({ path: path, want: want, got: got, tol: tol });
        });
        return { pass: fails.length === 0, fails: fails };
    }
    function runCase(c) {
        var t0 = _now();
        c = _isObj(c) ? c : {};
        var res = { id: typeof c.id === 'string' ? c.id : null, engine: typeof c.engine === 'string' ? c.engine : null, ok: false, errors: [], warnings: [], output: null, expect: null, ms: 0 };
        var E = (typeof c.engine === 'string' && _has(ENGINES, c.engine)) ? ENGINES[c.engine] : null;
        if (!E) { res.errors.push({ code: 'UNKNOWN_ENGINE', msg: 'no listed calculation "' + _str(c.engine, 40) + '" (see Format)' }); res.ms = _now() - t0; return res; }
        var fn = G[E.fn];
        if (typeof fn !== 'function') { res.errors.push({ code: 'MISSING_ENGINE', msg: E.title + ' (' + E.module + ') is not loaded in this build' }); res.ms = _now() - t0; return res; }
        var cv = convert(c.engine, c.input);
        if (!cv.ok) { res.errors = cv.errors; res.ms = _now() - t0; return res; }
        var U = G.WTS_units, out;
        try { out = (U && typeof U.runCanonical === 'function') ? U.runCanonical(function () { return fn(cv.input); }) : fn(cv.input); }
        catch (e) { res.errors.push({ code: 'ENGINE_ERROR', msg: 'the calculation stopped: ' + _str(e && e.message, 200) }); res.ms = _now() - t0; return res; }
        res.output = _clean(out, []);
        res.ok = !!(_isObj(out) && out.ok !== false);
        if (!res.ok) res.errors = _engineMsgs(out, 'errors');
        if (!res.ok && !res.errors.length) res.errors.push({ code: 'ENGINE', msg: 'the calculation refused the inputs' });
        res.warnings = _engineMsgs(out, 'warnings');
        res.expect = _expect(c, res.output);
        res.ms = _now() - t0;
        return res;
    }

    function results(list, o) {
        o = o || {};
        var rows = (list || []).slice().filter(function (r) { return r && typeof r.id === 'string'; });
        var sorted = rows.slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
        var ins = sorted.map(function (r) { var c = (o.byId || {})[r.id], cv = c ? convert(c.engine, c.input) : null; return { id: r.id, engine: r.engine, input: cv && cv.ok ? cv.input : null }; });
        var outs = sorted.map(function (r) { return { id: r.id, output: r.output == null ? null : hashOutput(r.output) }; });
        var sum = { n: rows.length, ok: 0, failed: 0, expectPass: 0, expectFail: 0 };
        rows.forEach(function (r) { if (r.ok) sum.ok++; else sum.failed++; if (r.expect) { if (r.expect.pass) sum.expectPass++; else sum.expectFail++; } });
        var ver = (G.RELEASE_NOTES && G.RELEASE_NOTES[0] && G.RELEASE_NOTES[0].ver) || null;
        if (!ver && typeof document !== 'undefined' && document.getElementById) { var lab = document.getElementById('appVersionLabel'); if (lab && lab.textContent) ver = String(lab.textContent).replace(/^\s*v/i, '').trim().slice(0, 20); }
        var at = o.at || new Date(Date.now()).toISOString();
        var src = o.source || {};
        return {
            format: RESULTS, v: 1, app: { ver: ver }, at: at,
            source: { name: _str(src.name || '', 120), sha256: typeof src.text === 'string' && _sha() ? _sha()(src.text) : (src.sha256 || null) },
            cases: rows, summary: sum, hashes: { inputs: _hash(ins), outputs: _hash(outs) }
        };
    }

    // Job (PRiSM_autoInterp.drive shape): one case per step
    function job(cases, o) {
        o = o || {};
        var list = _isArr(cases) ? cases.slice() : [], i = 0, done = [], cancelled = false, byId = {};
        list.forEach(function (c) { if (c && typeof c.id === 'string') byId[c.id] = c; });
        var J = { done: list.length === 0, progress: list.length ? 0 : 1, cancelled: false };
        J.step = function () {
            if (cancelled || i >= list.length) { J.done = true; J.progress = 1; return { done: true, progress: 1, label: cancelled ? 'cancelled' : 'done' }; }
            var c = list[i++];
            done.push(runCase(c));
            J.progress = i / list.length;
            J.done = i >= list.length;
            return { done: J.done, progress: J.progress, label: 'case ' + i + ' of ' + list.length + (c && c.id ? ' (' + _str(c.id, 40) + ')' : '') };
        };
        J.result = function () { var r = results(done, { source: o.source, at: o.at, byId: byId }); if (cancelled) { r.cancelled = true; r.planned = list.length; } return r; };
        J.cancel = function () { cancelled = true; J.cancelled = true; };
        return J;
    }
    function runAll(cases, o) { var j = job(cases, o); while (!j.done) j.step(); return j.result(); }

    // ── exports ──────────────────────────────────────────────────────
    function toJson(r) { return JSON.stringify(r, null, 1); }
    function _csvCell(v) {
        if (v === null || v === undefined) return '';
        if (typeof v === 'number') return isFinite(v) ? String(v) : '';
        if (typeof v === 'boolean') return v ? 'true' : 'false';
        var s = String(v);
        return /[",\r\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    function _cols(r) {
        var cols = [];
        ((r && r.cases) || []).forEach(function (c) {
            var E = c && _has(ENGINES, c.engine) ? ENGINES[c.engine] : null;
            if (E) E.outputs.forEach(function (p) { var k = c.engine + ':' + p; if (cols.indexOf(k) === -1) cols.push(k); });
        });
        return cols;
    }
    function _table(r) {
        var cols = _cols(r), head = ['id', 'engine', 'ok', 'expect', 'errors', 'ms'].concat(cols), rows = [head];
        ((r && r.cases) || []).forEach(function (c) {
            var row = [c.id, c.engine, !!c.ok, c.expect ? (c.expect.pass ? 'pass' : 'fail') : '', (c.errors || []).map(function (e) { return e.code + (e.path ? ' ' + e.path : ''); }).join('; '),
                       _fin(c.ms) ? Math.round(c.ms * 1000) / 1000 : null];
            cols.forEach(function (k) {
                var i = k.indexOf(':'), eng = k.slice(0, i), p = k.slice(i + 1), v = (c.engine === eng && c.output) ? _get(c.output, p) : undefined;
                row.push(typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string' ? v : null);
            });
            rows.push(row);
        });
        return rows;
    }
    function toCsv(r) { return _table(r).map(function (row) { return row.map(_csvCell).join(','); }).join('\r\n') + '\r\n'; }
    function toWorkbook(r) {
        var X = G.WTS_xlsx;
        if (!X || X.NOT_BUILT || typeof X.build !== 'function') return null;
        var s = (r && r.summary) || {}, h = (r && r.hashes) || {};
        var summary = [['Batch run'], ['Results format', RESULTS + ' v1'], ['Source file', (r && r.source && r.source.name) || ''], ['Source SHA-256', (r && r.source && r.source.sha256) || ''],
            ['Run at', (r && r.at) || ''], ['Cases', s.n || 0], ['Ran', s.ok || 0], ['Failed', s.failed || 0], ['Expected values met', s.expectPass || 0],
            ['Expected values missed', s.expectFail || 0], ['Inputs hash', h.inputs || ''], ['Outputs hash', h.outputs || ''],
            ['Note', 'The hashes are taken at 6 significant figures: a change detector, not exact equality. Expected values are checked exactly within each case tol.']];
        try {
            var b = X.build({ props: { title: 'Batch run' }, sheets: [{ name: 'Summary', rows: summary }, { name: 'Cases', rows: _table(r), freeze: { rows: 1 } }] }, { now: r && r.at });
            return (b && b.ok && b.bytes) ? b.bytes : null;
        } catch (e) { return null; }
    }

    // ── documentation (the in-app Format view; generated, no help bytes) ──
    function _fieldDoc(name, f, ind) {
        var U = _units(), id = f.cat ? _ids(U, f.cat) : null, gas = f.cat && U ? _gasSign(U, f.cat) !== 0 : false;
        var unit = f.cat ? (id ? '"' + id.imp + '"' + (gas ? ' only (standard gas quantity)' : (id.met && id.met !== id.imp ? ' or "' + id.met + '"' : '')) : f.unit || '') : (f.unit ? '"' + f.unit + '"' : '—');
        var vals = f.type === 'enum' ? (f.valuesFrom === 'tubulars' ? ' — a key of the tubular table, e.g. "tubing-2.875-6.5"' : ' — ' + (f.values || []).join(' | ')) : '';
        var line = ind + name + (f.req ? ' (required)' : '') + ': ' + f.type + (f.type === 'number' ? ', unit ' + unit : '') + vals +
            (f.schema === 'PROG' ? ' — a programme object, checked by the engine (see the Programme & cost card)' : f.schema === 'RHEO' ? ' — optional rheology {model, …}, checked by the engine (provisional)' : '');
        var out = [line];
        if (f.type === 'object' && f.fields) Object.keys(f.fields).forEach(function (k) { out = out.concat(_fieldDoc(k, f.fields[k], ind + '  ')); });
        return out;
    }
    function formatDoc(key) {
        var keys = key ? [key] : Object.keys(ENGINES), out = [];
        if (!key) {
            out.push('Case file: {"format": "' + FORMAT + '", "v": 1, "units": "field", "cases": [{"id", "engine", "input", "expect"?, "tol"?}]}');
            out.push('A value is a number in field units, or {"value": <number>, "unit": "<unit id>"} in the metric unit of its quantity. Up to ' + MAX_CASES + ' cases, 2 MB.');
            out.push('expect: {"<output path>": value}; numbers pass within the case tol (default 1e-9). Well Performance solves: see Well Performance → Run all wells.');
            out.push('');
        }
        keys.forEach(function (k) {
            var E = _has(ENGINES, k) ? ENGINES[k] : null;
            if (!E) { out.push('No listed calculation "' + _str(k, 40) + '".'); return; }
            out.push(k + ' — ' + E.title + ' (' + E.module + (typeof G[E.fn] === 'function' ? '' : ', not loaded in this build') + ')');
            Object.keys(E.inputs).forEach(function (n) { out = out.concat(_fieldDoc(n, E.inputs[n], '  ')); });
            out.push('  outputs for the table: ' + E.outputs.map(function (o, i) { var u = E.outUnits && E.outUnits[i]; return o + (u ? ' (' + u + ')' : ''); }).join(', '));
            out.push('  example input: ' + JSON.stringify(E.example));
            out.push('');
        });
        return out.join('\n');
    }
    function example(key) {
        var keys = key ? [key] : Object.keys(ENGINES).filter(function (k) { return typeof G[ENGINES[k].fn] === 'function'; });
        return { format: FORMAT, v: 1, units: 'field', cases: keys.filter(function (k) { return _has(ENGINES, k); }).map(function (k) {
            return { id: 'example-' + k, engine: k, input: JSON.parse(JSON.stringify(ENGINES[k].example)) };
        }) };
    }
    function list() {
        return Object.keys(ENGINES).map(function (k) {
            var E = ENGINES[k], avail = typeof G[E.fn] === 'function';
            var ver = (k === 'testcost' && G.WTS_testcost && G.WTS_testcost.VERSION && !G.WTS_testcost.NOT_BUILT) ? String(G.WTS_testcost.VERSION) : E.version;
            return { key: k, title: E.title, module: E.module, version: ver, available: avail, inputs: Object.keys(E.inputs) };
        });
    }

    var ns = G.WTS_calcApi && !G.WTS_calcApi.NOT_BUILT ? G.WTS_calcApi : {};
    ns.VERSION = VERSION; ns.FORMAT = FORMAT; ns.RESULTS = RESULTS;
    ns.LIMITS = { bytes: MAX_BYTES, cases: MAX_CASES, idRe: ID_RE.source, tol: TOL_DEFAULT, hashSF: 6 };
    ns.ENGINES = ENGINES; ns.FLARE_COMP = FLARE_COMP.slice();
    ns.list = list; ns.parse = parse; ns.convert = convert; ns.runCase = runCase; ns.job = job; ns.runAll = runAll; ns.results = results;
    ns.toCsv = toCsv; ns.toJson = toJson; ns.toWorkbook = toWorkbook; ns.formatDoc = formatDoc; ns.example = example; ns.hashOutput = hashOutput;
    delete ns.NOT_BUILT;
    G.WTS_calcApi = ns;
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_calcApi'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, A = G.WTS_calcApi, bad = [];
    if (!A || typeof A.parse !== 'function') bad.push('namespace');
    else {
        var p = A.parse('{"format":"wts-cases","v":1,"cases":[{"id":"a","engine":"gradient","input":{"p":0,"tvd":10000,"hl":100,"rho":8.6,"sg":0.65,"t":150,"z":0.9}}]}');
        if (!p.ok || p.cases.length !== 1) bad.push('parse');
        if (A.parse('{').errors[0].code !== 'BAD_JSON') bad.push('BAD_JSON');
        if (typeof G.WTS_gradient_compute === 'function') { var r = A.runCase(p.cases[0]); if (!r.ok || Math.abs(r.output.pBot - 4472) > 1e-9) bad.push('gradient 4472'); }
    }
    if (bad.length && typeof console !== 'undefined') console.error('[49-calc-api.js self-test] ' + bad.join('; '));
})();
