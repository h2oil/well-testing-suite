// =============================================================================
// WTS — 49-calc-wp-model.js  (Round 9; helper module: no page in window.WTS_calcRegistry)
// -----------------------------------------------------------------------------
// window.WTS_wp_model — the Well Performance model reader / writer (docs/WELL-PERFORMANCE-PLAN.md §2.8, §3.1, §3.11; WP0).
// The ONLY code that reads or writes the module's storage. Engines are pure and take the frozen model M it returns.
//
// Storage (both keys start with "wts_", so 29-multiwell makes them per well and project files carry them; no project module):
//   wts_page_wellperf   host autosave of the page's id'd scalar controls ({f: {id: value}}; unit-tagged inputs canonical imperial)
//   wts_wellperf_model  tables, JSON v1: {v:1, survey, strings, restrictions, geo, flowline, rating, beans, tests, lab, pump, cases,
//                       corrSections (v4.5 WP21: per-section correlations → M.system.corr.sections)
//                       (B, WP22: geo.layers [[topMd, botMd, U, ke|null]] — heat-transfer layers by depth → M.well.heat.layers [{topMd,
//                       botMd, U, ke}], present only when the record has layers)
//                       layers (B, WP24: multilayer rows → M.res.layers),
//                       glValves (B, WP25: installed gas-lift valves [{md ft, port /64 in, ptro psig, R, kind 'ipo'|'orifice'|'dummy'}], ≤ 20,
//                       sorted by MD → M.lift.gl.valves),
//                       dyn (v4.6, Well Dynamics: {v:1, cases ≤ 20, res, preset} ≤ 24 kB → M.dyn, present only when the record has dyn),
//                       integrity (5.0 A52-1: annulus limits + SCP log, WTS_wp_integrity.validateRec, ≤ 24 kB → M.integrity, present only when the record has it),
//                       wcd (5.3/L2, docs/V5X-PLAN.md §5.3.5: the worst-case discharge inputs {v:1, paths, unc ≤ 6, n, seed, keepRestrictions, zeroSkin}
//                       ≤ 4 kB, cleaned by _wcdClean → M.wcd, present only when the record has it),
//                       plan (5.4/L1, docs/V5X-PLAN.md section 5.4 §3.1: the well path plan {v:1, tie, legs ≤ 20, targets ≤ 10, datumAt, slot, unc,
//                       adopted} ≤ 16 kB, cleaned by _planClean → M.plan, present only when the record has it (W0-C4))};
//                       read() also copies the perforations to M.res.perf
//
// API (field units, §3.0; nothing throws for user data)
//   SCALARS                      control id → {path, kind:'num'|'str'|'bool'|'list', scale?} — the page's scalar contract (wp_*)
//                                plus the prefix rule wp_ip_<name> → res.params.<name> (numeric IPR parameters)
//   DEFAULTS                     the default model (Appendix B), a frozen M
//   empty()                      a new v1 table record
//   readRaw(o?)                  {status:'none'|'ok'|'bad'|'future', rec, bytes}   (o.storage for tests)
//   read(o?)                     → M, deep-frozen (§3.1) + M.meta {status, readOnly, notes[]};
//                                o.scalars {id: value} overrides the stored page values (the page passes its live, canonical values)
//   write(patch, o?)             merges table keys into the stored record (validated, survey decimated above 2,000 rows, 256 kB cap),
//                                writes through WTS_lsSet, fires document 'wts:wellperf-model-changed' {keys}
//                                → {ok, bytes, keys, decimated, warnings, errors}; refused (READ_ONLY) for a future-version record
//   migrate(rec)                 → {ok, rec, notes} (v0 / missing v → v1; v > 1 → {ok:false, code:'FUTURE_VERSION'})
//   validate(rec)                → {rec (cleaned copy), warnings}
//   decimate(survey, max?)       max-dogleg rule → {rows, removed}
//   dfitTests()                  read-only list of the DFIT tests of this well: [{id, zone, survey:n, strings:n, datumTvd, datumMd}]
//   fromDfit(test | id)          DFIT test inputs → {ok, patch:{survey, strings}, scalars:{wp_midPerf?}, warnings}
//   toDfitSurvey(o?)             5.4/L1: the well's survey as DFIT rows [[md, tvd]] below the well's depth datum (read-only; no datum conversion,
//                                like fromDfit) → {ok, rows, n, decimated, datum:{datum, datumOffset_ft}} (≤ 2,000 rows); vertical → NO_SURVEY
//   planClean(plan)              5.4/L1: the cleaner of the plan key → {rec, warnings} (rec null when the plan is above 16 kB)
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;

    var KEY = 'wts_wellperf_model', PAGE_KEY = 'wts_page_wellperf', VERSION = 1;
    var CAP_BYTES = 256 * 1024, MAX_SURVEY = 2000, MAX_ROWS = 500, INTEGRITY_CAP = 24576, WCD_CAP = 4096, PLAN_CAP = 16384;   // INTEGRITY_CAP: 5.0 A52-1; WCD_CAP: 5.3/L2; PLAN_CAP: 5.4/L1
    var TABLE_KEYS = ['survey', 'strings', 'restrictions', 'geo', 'flowline', 'rating', 'beans', 'tests', 'lab', 'pump', 'cases', 'corrSections', 'layers', 'glValves', 'dyn', 'integrity', 'wcd', 'plan'];   // 5.0 A52-1: 'integrity' APPENDED; 5.3/L2: 'wcd' appended after it; 5.4/L1: 'plan' appended after 'wcd' (XR-7; never reorder); corrSections: v4.5 WP21; layers: B (WP24); glValves: B (WP25); dyn: Well Dynamics (v4.6)
    var SEC_BY = ['md', 'inc'], SEC_MAX = 12;
    var RESTR_KINDS = ['sssv', 'nipple', 'sleeve', 'xo', 'downholeChoke'];
    var STRING_KINDS = ['tubing', 'casing', 'liner'];

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _num(v) {
        if (typeof v === 'number') return isFinite(v) ? v : null;
        if (typeof v === 'string') {
            var s = v.trim().replace(/,/g, '');
            if (s === '' || !/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return null;
            var x = +s; return isFinite(x) ? x : null;
        }
        return null;
    }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function _freeze(o) {
        if (o && typeof o === 'object' && !Object.isFrozen(o)) {
            Object.freeze(o);
            Object.keys(o).forEach(function (k) { _freeze(o[k]); });
        }
        return o;
    }
    function _store(o) {
        if (o && o.storage) return o.storage;
        try { return (typeof localStorage !== 'undefined') ? localStorage : null; } catch (e) { return null; }
    }
    function _get(o, k) { var s = _store(o); if (!s) return null; try { return s.getItem(k); } catch (e) { return null; } }
    function _setPath(obj, path, v) {
        var ks = path.split('.'), o = obj;
        for (var i = 0; i < ks.length - 1; i++) { if (!_isObj(o[ks[i]])) o[ks[i]] = {}; o = o[ks[i]]; }
        o[ks[ks.length - 1]] = v;
    }
    function _w(code, msg) { return { code: code, msg: String(msg).slice(0, 299), sev: 'warn' }; }

    // ── the default model (Appendix B; ratings have no default — Q20) ─────────
    function _defaults() {
        return {
            v: VERSION,
            fluid: { type: 'oil', api: 35, sgg: 0.65, sggBasis: 'separator', psep_psig: 100, tsep_F: 80, gor: 500, cgr: 0, wgr: 0, wc: 0,
                     sgw: 1.07, salinity_ppm: 0, yN2: 0, yCO2: 0, yH2S: 0, pbUser: null,
                     corr: { pb: 'standing', rs: 'standing', bo: 'standing', muod: 'beggsRobinson', muo: 'beggsRobinson', muou: 'vasquezBeggs',
                             co: 'vasquezBeggs', z: 'dranchukAbouKassem', mug: 'leeGonzalezEakin', sigma: 'bakerSwerdloff' },
                     match: null, bc: 1.0,
                     // B (WP23): modified black oil (Rv) for a wet gas and the emulsion viscosity; 'none' = the A1 / A2 behaviour
                     rv: { mode: 'none', pd: null, rows: [] }, emul: { model: 'none', tight: 'medium', inv: 0.6, rows: [] }, lab: null },
            res: { model: 'pi', pr: null, T_F: 200, pb: null, params: {}, points: [], layers: [], provenance: {} },
            well: { datum: 'RKB', datumOffset_ft: 0, survey: [], perfTopMd: null, perfBotMd: null, midPerfMd: null,
                    strings: [], path: 'tubing', restrictions: [],
                    geo: { surfT_F: 60, points: [] },
                    heat: { mode: 'linear', tht_F: null, thtMeasured: false, U_to: 2, tProd_d: 30, ke: 1.4, alpha: 0.04, Ubasis: 'to', dwb_in: null } },
            surface: { choke: { present: true, bean64: 32, corr: 'gilbert', cd: 0.75, subcritical: 'bound', rateFactor: null }, flowline: [], psep_psig: 100, ambient_F: 60,
                       rating: { wellhead_psi: null, tht_max_F: null }, beans: [16, 20, 24, 32, 40, 48] },
            lift: { type: 'none', gl: { packerMd: null, qinjList_Mscfd: [], sginj: 0.65, pinj_psig: null, dpValve: 100, qinj_Mscfd: null, incGor: 0,
                    // B (WP25): the unloading design settings (blank = the engine defaults) and the installed valves (table glValves)
                    design: { pko_psig: null, gs: null, ftub: null, minsp: null, dpdrop: null, port64: null, R: null, qL: null, dmaxMd: null }, valves: [] }, esp: null },
            system: { node: 'bottom', mode: 'rate', thp_psig: null, target: { kind: 'bean', q: null }, corr: { well: null, line: 'bb', sections: [] },
                      mult: { hl: 1, f: 1 }, eroC: 100, stepFt: 100, stepFtLine: 50, refine: true },
            tests: [],
            cases: []
        };
    }
    // 5.4/L1 (docs/V5X-PLAN.md section 5.4 §3.1): the well path planner options (scalars wp_pl_*; blank = the engine default). P-O3: DLS limit
    // 10 °/100 ft (= WTS_wp_well HIGH_DLS), equipment limit off; uncertainty off (P-O2); SF warning band 1.5 (P-O8, an assumption).
    // M.planOpts is present only when the record has a plan or a wp_pl_* scalar is stored (lane record: integ-identity ID2 pins the hash of the
    // whole read() of a record without plan, so a model without the planner reads exactly as before); DEFAULTS.planOpts carries the defaults.
    function _planOptsDefaults() { return { step: 100, dlsMax: 10, dlsEquip: null, vsAzi: null, unc: false, allWells: false, sfWarn: 1.5, od: null }; }
    // system.mode: 'rate' = the rate for the surface boundary (through the choke and flowline to the separator when
    // surface.choke.present, else at the fixed wellhead pressure system.thp_psig); 'pressure' = pwf / THP for the rate system.target.q;
    // 'max' = the maximum rate (lowest admissible THP, no choke); 'design' = the bean (target.kind 'bean') or the THP ('thp') that
    // gives the rate target.q (a Job).
    // system.corr.well null = the default by fluid type (Hagedorn & Brown for oil, Gray for gas / condensate — D5), resolved by
    // the engines; a registry key string otherwise (D3).

    // ── scalar controls (the page contract) ───────────────────────────────────
    var SCALARS = {
        wp_ftype: { path: 'fluid.type', kind: 'str', enumv: ['oil', 'gas', 'condensate', 'water', 'gasinj', 'waterinj'] },
        wp_api: { path: 'fluid.api', kind: 'num' }, wp_sgg: { path: 'fluid.sgg', kind: 'num' },
        wp_sggBasis: { path: 'fluid.sggBasis', kind: 'str', enumv: ['total', 'separator'] },
        wp_fpsep: { path: 'fluid.psep_psig', kind: 'num' }, wp_ftsep: { path: 'fluid.tsep_F', kind: 'num' },
        wp_gor: { path: 'fluid.gor', kind: 'num' }, wp_cgr: { path: 'fluid.cgr', kind: 'num' }, wp_wgr: { path: 'fluid.wgr', kind: 'num' },
        wp_wc: { path: 'fluid.wc', kind: 'num', scale: 0.01 },            // the control is in %, the model 0..1
        wp_sgw: { path: 'fluid.sgw', kind: 'num' }, wp_sal: { path: 'fluid.salinity_ppm', kind: 'num' },
        wp_n2: { path: 'fluid.yN2', kind: 'num' }, wp_co2: { path: 'fluid.yCO2', kind: 'num' }, wp_h2s: { path: 'fluid.yH2S', kind: 'num' },
        wp_pbUser: { path: 'fluid.pbUser', kind: 'num' }, wp_bc: { path: 'fluid.bc', kind: 'num' },
        // B (WP23): Rv mode and dew point; emulsion model, tightness and inversion point (the control is in % water, the model 0..1)
        wp_rvmode: { path: 'fluid.rv.mode', kind: 'str', enumv: ['none', 'table'] }, wp_pdew: { path: 'fluid.rv.pd', kind: 'num' },
        wp_emul: { path: 'fluid.emul.model', kind: 'str', enumv: ['none', 'woelflin', 'brinkman', 'table'] },
        wp_emulT: { path: 'fluid.emul.tight', kind: 'str', enumv: ['loose', 'medium', 'tight'] }, wp_emulInv: { path: 'fluid.emul.inv', kind: 'num', scale: 0.01 },
        wp_corr_pb: { path: 'fluid.corr.pb', kind: 'str' }, wp_corr_rs: { path: 'fluid.corr.rs', kind: 'str' },
        wp_corr_bo: { path: 'fluid.corr.bo', kind: 'str' }, wp_corr_muod: { path: 'fluid.corr.muod', kind: 'str' },
        wp_corr_muo: { path: 'fluid.corr.muo', kind: 'str' }, wp_corr_muou: { path: 'fluid.corr.muou', kind: 'str' },
        wp_corr_co: { path: 'fluid.corr.co', kind: 'str' }, wp_corr_z: { path: 'fluid.corr.z', kind: 'str' },
        wp_corr_mug: { path: 'fluid.corr.mug', kind: 'str' }, wp_corr_sigma: { path: 'fluid.corr.sigma', kind: 'str' },
        wp_ipr: { path: 'res.model', kind: 'str' }, wp_pr: { path: 'res.pr', kind: 'num' }, wp_tres: { path: 'res.T_F', kind: 'num' },
        wp_respb: { path: 'res.pb', kind: 'num' },
        wp_datum: { path: 'well.datum', kind: 'str', enumv: ['RKB', 'GL', 'MSL'] }, wp_datumOff: { path: 'well.datumOffset_ft', kind: 'num' },
        wp_perfTop: { path: 'well.perfTopMd', kind: 'num' }, wp_perfBot: { path: 'well.perfBotMd', kind: 'num' },
        wp_midPerf: { path: 'well.midPerfMd', kind: 'num' }, wp_path: { path: 'well.path', kind: 'str', enumv: ['tubing', 'annulus'] },
        wp_surfT: { path: 'well.geo.surfT_F', kind: 'num' },
        wp_heat: { path: 'well.heat.mode', kind: 'str', enumv: ['linear', 'relax', 'enthalpy'] }, wp_tht: { path: 'well.heat.tht_F', kind: 'num' },
        wp_thtMeas: { path: 'well.heat.thtMeasured', kind: 'bool' },
        wp_Uto: { path: 'well.heat.U_to', kind: 'num' }, wp_tprod: { path: 'well.heat.tProd_d', kind: 'num' },
        wp_ke: { path: 'well.heat.ke', kind: 'num' }, wp_alpha: { path: 'well.heat.alpha', kind: 'num' },
        wp_Ubasis: { path: 'well.heat.Ubasis', kind: 'str', enumv: ['to', 'ti'] }, wp_dwb: { path: 'well.heat.dwb_in', kind: 'num' },   // A2 (WP14)
        wp_choke: { path: 'surface.choke.present', kind: 'bool' }, wp_bean: { path: 'surface.choke.bean64', kind: 'num' },
        wp_ckcorr: { path: 'surface.choke.corr', kind: 'str' }, wp_ckcd: { path: 'surface.choke.cd', kind: 'num' },
        // A2 (WP15): the sub-critical rule ('sachdeva' = the continuous Sachdeva et al. branch scaled to the critical correlation;
        // 'bound' = the A1 conservative bound p1 ≥ p2 / 0.588) and the rate factor of the Sachdeva model (blank = 1)
        wp_cksub: { path: 'surface.choke.subcritical', kind: 'str', enumv: ['bound', 'sachdeva'] }, wp_ckrf: { path: 'surface.choke.rateFactor', kind: 'num' },
        wp_psep: { path: 'surface.psep_psig', kind: 'num' }, wp_tamb: { path: 'surface.ambient_F', kind: 'num' },
        wp_lift: { path: 'lift.type', kind: 'str', enumv: ['none', 'gaslift', 'esp'] },
        wp_gl_packer: { path: 'lift.gl.packerMd', kind: 'num' }, wp_gl_sg: { path: 'lift.gl.sginj', kind: 'num' },
        wp_gl_pinj: { path: 'lift.gl.pinj_psig', kind: 'num' }, wp_gl_dpv: { path: 'lift.gl.dpValve', kind: 'num' },
        wp_gl_qlist: { path: 'lift.gl.qinjList_Mscfd', kind: 'list' },
        // A2 (WP18): the operating lift-gas rate (Mscf/d; blank or 0 = natural flow) and the incremental gas-oil ratio limit of the
        // economic point (scf/STB; 0 = the optimum)
        wp_gl_qinj: { path: 'lift.gl.qinj_Mscfd', kind: 'num' }, wp_gl_incgor: { path: 'lift.gl.incGor', kind: 'num' },
        // B (WP25): gas-lift unloading design (kickoff psig, kill-fluid gradient psi/ft, design tubing effect %, minimum spacing ft MD, surface
        // pressure drop per valve psi, port /64 in, R, design liquid rate STB/d, deepest mandrel ft MD)
        wp_gld_pko: { path: 'lift.gl.design.pko_psig', kind: 'num' }, wp_gld_gs: { path: 'lift.gl.design.gs', kind: 'num' },
        wp_gld_ftub: { path: 'lift.gl.design.ftub', kind: 'num' }, wp_gld_minsp: { path: 'lift.gl.design.minsp', kind: 'num' },
        wp_gld_dpdrop: { path: 'lift.gl.design.dpdrop', kind: 'num' }, wp_gld_port: { path: 'lift.gl.design.port64', kind: 'num' },
        wp_gld_R: { path: 'lift.gl.design.R', kind: 'num' }, wp_gld_qL: { path: 'lift.gl.design.qL', kind: 'num' }, wp_gld_dmax: { path: 'lift.gl.design.dmaxMd', kind: 'num' },
        wp_thp: { path: 'system.thp_psig', kind: 'num' },
        wp_node: { path: 'system.node', kind: 'str', enumv: ['bottom', 'wellhead', 'separator'] },
        wp_mode: { path: 'system.mode', kind: 'str', enumv: ['rate', 'pressure', 'max', 'design'] },
        wp_tkind: { path: 'system.target.kind', kind: 'str', enumv: ['bean', 'thp', 'tubingId', 'qinj'] }, wp_tq: { path: 'system.target.q', kind: 'num' },
        wp_corr_well: { path: 'system.corr.well', kind: 'str' }, wp_corr_line: { path: 'system.corr.line', kind: 'str' },
        wp_mult_hl: { path: 'system.mult.hl', kind: 'num' }, wp_mult_f: { path: 'system.mult.f', kind: 'num' },
        wp_eroC: { path: 'system.eroC', kind: 'num' }, wp_stepFt: { path: 'system.stepFt', kind: 'num' },
        wp_refine: { path: 'system.refine', kind: 'bool' },
        // 5.4/L1 (section 5.4 §3.1): the well path planner (station spacing ft, DLS limit and equipment DLS limit °/100 ft, vertical-section azimuth °,
        // position uncertainty on, scan all wells, SF warning band, pipe OD in for the bending stress)
        wp_pl_step: { path: 'planOpts.step', kind: 'num' }, wp_pl_dlsMax: { path: 'planOpts.dlsMax', kind: 'num' },
        wp_pl_dlsEquip: { path: 'planOpts.dlsEquip', kind: 'num' }, wp_pl_vsAzi: { path: 'planOpts.vsAzi', kind: 'num' },
        wp_pl_unc: { path: 'planOpts.unc', kind: 'bool' }, wp_pl_allWells: { path: 'planOpts.allWells', kind: 'bool' },
        wp_pl_sfWarn: { path: 'planOpts.sfWarn', kind: 'num' }, wp_pl_od: { path: 'planOpts.od', kind: 'num' }
    };
    var IP_PREFIX = 'wp_ip_';
    // B (WP26): the ESP setting and equipment (M.lift.esp; the pump curve itself is the table key 'pump' → M.lift.esp.pump). Defaults live in
    // WTS_wp_esp (60 Hz, natural separation and the viscosity correction OFF — both provisional, opt-in (D17, review fix v4.5) — no
    // separator, 4.0 in OD, #2 cable to the pump MD + 100 ft)
    [['wp_esp_md', 'lift.esp.pumpMd', 'num'], ['wp_esp_freq', 'lift.esp.freq', 'num'], ['wp_esp_stages', 'lift.esp.stages', 'num'], ['wp_esp_sep', 'lift.esp.sepEff', 'num', 0.01],
     ['wp_esp_nat', 'lift.esp.natSep', 'bool'], ['wp_esp_visc', 'lift.esp.visc', 'bool'], ['wp_esp_od', 'lift.esp.od_in', 'num'], ['wp_esp_hp', 'lift.esp.motor.hp', 'num'],
     ['wp_esp_volt', 'lift.esp.motor.volt', 'num'], ['wp_esp_amp', 'lift.esp.motor.amp', 'num'], ['wp_esp_clen', 'lift.esp.cable.len_ft', 'num']].forEach(function (r) {
        SCALARS[r[0]] = r[3] ? { path: r[1], kind: r[2], scale: r[3] } : { path: r[1], kind: r[2] };
    });
    SCALARS.wp_esp_awg = { path: 'lift.esp.cable.awg', kind: 'str', enumv: ['1/0', '1', '2', '4', '6'] };

    function _scalarValue(spec, raw) {
        if (raw === undefined) return undefined;
        if (spec.kind === 'bool') {
            if (typeof raw === 'boolean') return raw;
            var s = String(raw).toLowerCase();
            return s === 'true' || s === '1' || s === 'on' || s === 'yes';
        }
        if (spec.kind === 'str') {
            var t = raw == null ? '' : String(raw).trim();
            if (t === '') return undefined;
            if (spec.enumv && spec.enumv.indexOf(t) === -1) return undefined;
            return t;
        }
        if (spec.kind === 'list') {
            // the page hands an already-parsed array (display units and decimal comma resolved there); a string from storage or a
            // script: whitespace / ';' separate, ',' only without whitespace, 'd,ddd' is a thousands group (review fix)
            var str = String(raw == null ? '' : raw).trim();
            var a = Array.isArray(raw) ? raw : (/[;\s]/.test(str) ? str.split(/[;\s]+/) : str.split(',')).map(function (t) { return /^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) ? t.replace(/,/g, '') : t; });
            return a.map(_num).filter(_fin);
        }
        var x = _num(raw);
        if (x === null) return null;                 // blank / not a number → null (engines report "needed", never a default)
        return spec.scale ? x * spec.scale : x;
    }
    function _applyScalars(M, f, notes) {
        Object.keys(f || {}).forEach(function (id) {
            var raw = f[id], spec = SCALARS[id];
            if (!spec && id.indexOf(IP_PREFIX) === 0 && /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(id.slice(IP_PREFIX.length))) {
                var x = _num(raw);
                M.res.params[id.slice(IP_PREFIX.length)] = x;
                return;
            }
            if (!spec) return;
            var v = _scalarValue(spec, raw);
            if (v === undefined) { if (raw != null && String(raw).trim() !== '' && spec.kind === 'str') notes.push('unknown value for ' + id + ' ignored'); return; }
            _setPath(M, spec.path, v);
        });
    }

    // ── table record: empty / migrate / validate / decimate ───────────────────
    function empty() {
        return { v: VERSION, survey: [], strings: [], restrictions: [], geo: { points: [] }, flowline: [],
                 rating: { wellhead_psi: null, tht_max_F: null }, beans: [16, 20, 24, 32, 40, 48], tests: [], lab: null, pump: null, cases: [], corrSections: [], layers: [], glValves: [] };
    }
    function migrate(rec) {
        if (!_isObj(rec)) return { ok: false, code: 'BAD_RECORD', notes: ['the stored model is not an object'] };
        var v = rec.v == null ? 0 : _num(rec.v);
        if (v === null || v < 0) return { ok: false, code: 'BAD_RECORD', notes: ['the stored model has no valid version'] };
        if (v > VERSION) return { ok: false, code: 'FUTURE_VERSION', notes: ['model version ' + v + ' was saved by a newer app; it opens read-only'] };
        var out = _clone(rec), notes = [];
        if (v === 0) notes.push('model without a version read as version 1');
        out.v = VERSION;
        return { ok: true, rec: out, notes: notes };
    }
    function _rowsNum(list, n) {
        var out = [];
        (Array.isArray(list) ? list : []).forEach(function (r) {
            if (!Array.isArray(r) || r.length < n) return;
            var row = r.slice(0, n).map(_num);
            if (row.every(_fin)) out.push(row);
        });
        return out;
    }
    function validate(rec) {
        var r = _isObj(rec) ? rec : {}, out = empty(), warnings = [], invalid = [];
        // survey: [[md, tvd]] or [[md, inc, azi]] (one form per record), MD strictly ascending
        var raw = Array.isArray(r.survey) ? r.survey : [];
        var three = raw.length && Array.isArray(raw[0]) && raw[0].length >= 3;
        var sv = _rowsNum(raw, three ? 3 : 2), keep = [], last = -Infinity;
        sv.forEach(function (row) {
            if (!(row[0] > last) || row[0] < 0) return;
            if (three && (row[1] < 0 || row[1] > 180 || row[2] < 0 || row[2] > 360)) return;
            if (!three && (row[1] > row[0] + 1e-6 || row[1] < -50000)) return;   // TVD cannot exceed MD
            keep.push(row); last = row[0];
        });
        if (keep.length !== raw.length) warnings.push(_w('ROWS_DROPPED', 'survey: ' + (raw.length - keep.length) + ' row(s) dropped (not numbers, MD not ascending or out of range)'));
        out.survey = keep;
        // strings (WTS_wellbore.column schema + kind / rough)
        out.strings = (Array.isArray(r.strings) ? r.strings : []).filter(_isObj).map(function (s) {
            var c = { kind: STRING_KINDS.indexOf(s.kind) !== -1 ? s.kind : 'tubing', tubKey: (typeof s.tubKey === 'string' && s.tubKey) ? s.tubKey : null,
                      id: _num(s.id), od: _num(s.od), wall: _num(s.wall), rough: _num(s.rough), topMd: _num(s.topMd), botMd: _num(s.botMd) };
            if (c.wall === null && _fin(c.id) && _fin(c.od)) c.wall = (c.od - c.id) / 2;
            if (s.inner === true && c.kind === 'tubing') c.inner = true;       // the mark of a string inside the tubing (WTS_wp_well.innerTubing); kept only when set
            return c;
        }).filter(function (c, i) {
            var ok = _fin(c.id) && c.id > 0 && _fin(c.od) && c.od > c.id && _fin(c.topMd) && _fin(c.botMd) && c.botMd > c.topMd;
            if (!ok) {
                // 5.0 (wellperf-11 / -17): the row is kept in the record's additive 'invalid' list (never in strings, so no engine uses it)
                // and named in the warning; WTS_wp_check / the solve refuse with a row-specific error until it is corrected
                var why = !(_fin(c.id) && c.id > 0) ? 'ID must be above 0' : (!(_fin(c.od) && c.od > c.id) ? 'ID must be below the OD' : 'top MD must be above the bottom MD');
                invalid.push({ table: 'strings', at: i, why: why, row: c });
                warnings.push(_w('ROWS_DROPPED', 'strings: row ' + (i + 1) + ' (' + why + ') is not used until it is corrected'));
            }
            return ok;
        }).slice(0, 10);
        out.restrictions = (Array.isArray(r.restrictions) ? r.restrictions : []).filter(_isObj).map(function (x) {
            return { kind: RESTR_KINDS.indexOf(x.kind) !== -1 ? x.kind : 'nipple', md: _num(x.md), id: _num(x.id), k: _num(x.k) };
        }).filter(function (x) { return _fin(x.md) && x.md >= 0 && _fin(x.id) && x.id > 0; }).slice(0, 20);
        var geo = _isObj(r.geo) ? r.geo : {};
        out.geo = { points: _rowsNum(geo.points, 2).filter(function (p) { return p[0] >= 0; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 50) };
        // B (WP22): heat-transfer layers by depth [[topMd, botMd, U, ke | null]] (U on the model's basis); kept only when present
        if (Array.isArray(geo.layers) && geo.layers.length) {
            var ly = [];
            geo.layers.forEach(function (r) {
                if (!Array.isArray(r) || r.length < 3) return;
                var a = _num(r[0]), b = _num(r[1]), u = _num(r[2]), k = _num(r[3]);
                if (_fin(a) && _fin(b) && a >= 0 && b > a && _fin(u) && u > 0) ly.push([a, b, u, _fin(k) && k > 0 ? k : null]);
            });
            if (ly.length !== geo.layers.length) warnings.push(_w('ROWS_DROPPED', 'heat layers: ' + (geo.layers.length - ly.length) + ' row(s) dropped (top MD < bottom MD and U > 0 needed)'));
            if (ly.length) out.geo.layers = ly.sort(function (x, y) { return x[0] - y[0]; }).slice(0, 20);
        }
        out.flowline = (Array.isArray(r.flowline) ? r.flowline : []).filter(_isObj).map(function (s) {
            return { name: String(s.name == null ? '' : s.name).slice(0, 40), len: _num(s.len), id: _num(s.id), dz: _num(s.dz) || 0 };
        }).filter(function (s, i) {
            var ok = _fin(s.len) && s.len > 0 && _fin(s.id) && s.id > 0;
            if (!ok) {   // 5.0 (wellperf-11): kept as invalid, not silently dropped
                var why = !(_fin(s.len) && s.len > 0) ? 'length must be above 0' : 'ID must be above 0';
                invalid.push({ table: 'flowline', at: i, why: why, row: s });
                warnings.push(_w('ROWS_DROPPED', 'flowline: row ' + (i + 1) + ' (' + why + ') is not used until it is corrected'));
            }
            return ok;
        }).slice(0, 10);
        // invalid rows carried from the stored record for a table this validation did not receive new rows for (write() clears a table's
        // entries when it writes that table); present only when there are any, so a valid record validates exactly as before
        (Array.isArray(r.invalid) ? r.invalid : []).filter(function (x) { return _isObj(x) && (x.table === 'strings' || x.table === 'flowline') && !invalid.some(function (y) { return y.table === x.table; }); })
            .slice(0, 20).forEach(function (x) { invalid.push({ table: x.table, at: Math.max(0, Math.min(99, Math.floor(+x.at || 0))), why: String(x.why || 'invalid').slice(0, 80), row: _isObj(x.row) ? _clone(x.row) : {} }); });
        if (invalid.length) out.invalid = invalid;
        var rt = _isObj(r.rating) ? r.rating : {};
        out.rating = { wellhead_psi: _num(rt.wellhead_psi), tht_max_F: _num(rt.tht_max_F) };
        var bn = (Array.isArray(r.beans) ? r.beans : out.beans).map(_num).filter(function (b) { return _fin(b) && b >= 4 && b <= 192; });
        out.beans = bn.filter(function (b, i) { return bn.indexOf(b) === i; }).sort(function (a, b) { return a - b; }).slice(0, 20);
        out.tests = (Array.isArray(r.tests) ? r.tests : []).filter(_isObj).slice(0, 50).map(function (t, i) {
            var o = { id: (typeof t.id === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(t.id)) ? t.id : 'T' + (i + 1),
                      date: typeof t.date === 'string' ? t.date.slice(0, 24) : '', use: t.use !== false,
                      note: typeof t.note === 'string' ? t.note.slice(0, 200) : '' };
            ['q_o', 'q_w', 'q_g', 'thp_psig', 'tht_F', 'bean64', 'gaugeMd', 'gauge_psia', 'chp_psig', 'qinj_Mscfd'].forEach(function (k) { o[k] = _num(t[k]); });
            return o;
        });
        // B (WP24): multilayer rows {name, topMd, botMd, tvdTop?, tvdBot? (stored by the page from the well path), pr, J, pb, k, h, S, a, b, use}
        out.layers = (Array.isArray(r.layers) ? r.layers : []).filter(_isObj).slice(0, 10).map(function (x, i) {
            var o = { name: String(x.name == null ? '' : x.name).slice(0, 24), use: x.use !== false };
            ['topMd', 'botMd', 'tvdTop', 'tvdBot', 'pr', 'J', 'pb', 'k', 'h', 'S', 'a', 'b'].forEach(function (k) { o[k] = _num(x[k]); });
            return o;
        }).filter(function (x) { return _fin(x.topMd) && _fin(x.botMd) && x.botMd > x.topMd; });
        // B (WP25): installed gas-lift valves {md ft, port /64 in, ptro psig (test-rack opening), R (port / bellows), kind}
        out.glValves = (Array.isArray(r.glValves) ? r.glValves : []).filter(_isObj).map(function (x) {
            var o = { md: _num(x.md), port: _num(x.port), ptro: _num(x.ptro), R: _num(x.R), kind: ['ipo', 'orifice', 'dummy'].indexOf(x.kind) !== -1 ? x.kind : 'ipo' };
            if (!(o.port > 0 && o.port <= 64)) o.port = null; if (!(o.R > 0 && o.R < 0.5)) o.R = null; if (!(o.ptro > 0)) o.ptro = null;
            return o;
        }).filter(function (x) { return _fin(x.md) && x.md > 0; }).sort(function (a, b) { return a.md - b.md; }).slice(0, 20);
        out.lab = _isObj(r.lab) ? _labClean(r.lab) : null;
        out.pump = _isObj(r.pump) ? _pumpClean(r.pump) : null;
        out.cases = Array.isArray(r.cases) ? _clone(r.cases).slice(0, 20) : [];
        // Well Dynamics (v4.6, docs/WELL-DYNAMICS-PLAN.md §7): {v:1, cases:[Case] ≤ 20, res, preset} ≤ 24 kB; kept only when present
        // (a record without dyn validates and reads exactly as before)
        if (_isObj(r.dyn)) out.dyn = _dynClean(r.dyn);
        // 5.0 amendment A52-1 (docs/V5X-PLAN.md XR-7 / XR-8): the additive integrity key — handed to WTS_wp_integrity.validateRec when that is
        // built, else kept as a plain object; over 24 kB (JSON) it is dropped with INTEGRITY_TOO_BIG. A record without it validates exactly as before.
        if (_isObj(r.integrity)) {
            var IV = G.WTS_wp_integrity, vi = null;
            if (IV && !IV.NOT_BUILT && typeof IV.validateRec === 'function') { try { vi = IV.validateRec(r.integrity); } catch (e) { vi = null; } }
            if (!vi || vi.code === 'NOT_BUILT') vi = { ok: true, rec: _clone(r.integrity), warnings: [] };
            if (vi.ok && vi.rec && JSON.stringify(vi.rec).length <= INTEGRITY_CAP) out.integrity = vi.rec;
            else warnings.push(_w('INTEGRITY_TOO_BIG', (vi.warnings && vi.warnings[0] && vi.warnings[0].msg) || ('integrity: the record is above the 24 kB limit — not kept')));
            (vi.ok && vi.warnings ? vi.warnings : []).forEach(function (w) { warnings.push(_w(w.code || 'INTEGRITY', w.msg || String(w))); });
        }
        // 5.3/L2 (docs/V5X-PLAN.md §5.3.5 Storage, XR-7): the additive worst-case discharge inputs; kept only when present, so a record without
        // wcd validates and reads exactly as before (WCD-ID-1); over 4 kB (JSON) it is dropped with WCD_TOO_BIG
        if (_isObj(r.wcd)) {
            var wc = _wcdClean(r.wcd);
            if (JSON.stringify(wc).length <= WCD_CAP) out.wcd = wc;
            else warnings.push(_w('WCD_TOO_BIG', 'wcd: the worst-case discharge inputs are above the 4 kB limit — not kept'));
        }
        // 5.4/L1 (section 5.4 §3.1, XR-7, W0-C4): the additive well path plan; kept only when present, so a record without plan validates and
        // reads exactly as before; over 16 kB (JSON) it is dropped with PLAN_TOO_BIG
        if (_isObj(r.plan)) {
            var pc = planClean(r.plan);
            if (pc.rec) out.plan = pc.rec;
            pc.warnings.forEach(function (w) { warnings.push(w); });
        }
        // per-section correlations (v4.5 WP21): [{by:'md'|'inc', from, to, corr}] — MD in ft, inclination in degrees from vertical; a key
        // string of WTS_flowline_corr (checked by the engines: an unknown key is skipped there, with a warning)
        out.corrSections = (Array.isArray(r.corrSections) ? r.corrSections : []).filter(_isObj).map(function (x) {
            var by = SEC_BY.indexOf(x.by) !== -1 ? x.by : 'md', k = typeof x.corr === 'string' ? x.corr.trim() : '';
            return { by: by, from: _num(x.from), to: _num(x.to), corr: /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(k) ? k : '' };
        }).filter(function (x) { return x.corr && (x.from === null || x.from >= 0) && (x.to === null || x.from === null || x.to > x.from); }).slice(0, SEC_MAX);
        TABLE_KEYS.forEach(function (k) { if (Array.isArray(out[k]) && out[k].length > MAX_ROWS && k !== 'survey') out[k] = out[k].slice(0, MAX_ROWS); });
        return { rec: out, warnings: warnings };
    }

    // Well Dynamics cases and transient-reservoir inputs (v4.6): the cases are the page's own JSON (settings, events, summary); numbers
    // in res are cleaned; the record is cut to ≤ 20 cases and ≤ 24 kB (the oldest go first)
    function _dynClean(d) {
        var o = { v: 1, cases: (Array.isArray(d.cases) ? d.cases : []).filter(function (c) { return _isObj(c) && typeof c.id === 'string'; }).map(_clone).slice(-20), res: null,
                  preset: typeof d.preset === 'string' ? d.preset.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) : null };
        if (_isObj(d.res)) {
            o.res = {};
            ['k', 'h', 'phi', 'ct', 'mu', 'B', 'rw', 're', 'S'].forEach(function (k) { o.res[k] = _num(d.res[k]); });
            o.res.source = typeof d.res.source === 'string' ? d.res.source.replace(/[\u0000-\u001f<>]/g, '').slice(0, 40) : null;
        }
        while (o.cases.length > 1 && JSON.stringify(o).length > 24000) o.cases.shift();
        return o;
    }
    // 5.3/L2: the worst-case discharge inputs (§5.3.5): paths {tubing, annulus, openhole} each {on, w} (+ open hole: holeId_in, shoeMd, rough_in),
    // uncertain inputs [{key, dist, lo, mode, hi, p90, p10}] ≤ 6 (keys pr, kmult, skin, gor, cgr, wc; dist none | uniform | tri | logn), n 20–1000
    // (default 200), seed (integer, default 1), keepRestrictions / zeroSkin (default false). Numbers are field units (pr psia, wc %).
    var WCD_PATHS = ['tubing', 'annulus', 'openhole'], WCD_KEYS = ['pr', 'kmult', 'skin', 'gor', 'cgr', 'wc'], WCD_DISTS = ['none', 'uniform', 'tri', 'logn'];
    function _wcdClean(d) {
        var o = { v: 1, paths: {}, unc: [], n: 200, seed: 1, keepRestrictions: d.keepRestrictions === true, zeroSkin: d.zeroSkin === true };
        var P = _isObj(d.paths) ? d.paths : {};
        WCD_PATHS.forEach(function (k) {
            var p = _isObj(P[k]) ? P[k] : {}, w = _num(p.w);
            var x = { on: p.on === true, w: _fin(w) && w >= 0 && w <= 1 ? w : 0 };
            if (k === 'openhole') ['holeId_in', 'shoeMd', 'rough_in'].forEach(function (f) { var v = _num(p[f]); x[f] = _fin(v) && v >= 0 ? v : null; });
            o.paths[k] = x;
        });
        var seen = {};
        o.unc = (Array.isArray(d.unc) ? d.unc : []).filter(function (u) { return _isObj(u) && WCD_KEYS.indexOf(u.key) !== -1 && !seen[u.key] && (seen[u.key] = 1); }).slice(0, 6).map(function (u) {
            var x = { key: u.key, dist: WCD_DISTS.indexOf(u.dist) !== -1 ? u.dist : 'none' };
            ['lo', 'mode', 'hi', 'p90', 'p10'].forEach(function (f) { x[f] = _num(u[f]); });
            return x;
        });
        var n = _num(d.n); if (_fin(n)) o.n = Math.max(20, Math.min(1000, Math.round(n)));
        var sd = _num(d.seed); if (_fin(sd)) o.seed = Math.max(0, Math.min(4294967295, Math.round(Math.abs(sd))));
        return o;
    }
    // the pump curve (B, WP26): {v, name, f0 Hz, rows:[[q bbl/d, head ft/stage, efficiency %, BHP hp/stage]], qMin, qMax (bbl/d at f0), od_in,
    // example} — numbers cleaned, ≤ 40 rows (WTS_wp_esp.normPump checks the curve itself)
    // 5.4/L1 the well path plan (section 5.4 §3.1). Idempotent: a cleaned plan cleans to itself. Legs / targets that are not usable are
    // dropped with ROWS_DROPPED (≤ 20 legs, ≤ 10 targets); rule V1 inside the record: a slot elevation ≠ 0 on an MSL datum → DATUM_MISMATCH
    // (kept; the live datum of the page is checked by WTS_wp_plan.datumCheck, which sees the scalars).
    var PLAN_DATUMS = ['RKB', 'GL', 'MSL'];
    function _nn(v, lo) { var x = _num(v); return (_fin(x) && (lo == null || x >= lo)) ? x : null; }
    function _azi(v) { var x = _num(v); return _fin(x) ? ((x % 360) + 360) % 360 : null; }
    function _planLeg(x) {
        if (!_isObj(x)) return null;
        var t = x.type, o;
        if (t === 'hold') {
            var len = _nn(x.len, 0), toMd = _nn(x.toMd, 0), toTvd = _nn(x.toTvd, 0);
            if (len != null && len > 0) return { type: 'hold', len: len };
            if (toMd != null) return { type: 'hold', toMd: toMd };
            if (toTvd != null) return { type: 'hold', toTvd: toTvd };
            return null;
        }
        if (t === 'curve') {
            var dls = _nn(x.dls, 0);
            if (dls == null || dls <= 0 || dls > 100) return null;
            var toInc = _nn(x.toInc, 0), toAzi = _azi(x.toAzi), tf = _num(x.tf), ln = _nn(x.len, 0);
            if (toInc != null && toInc <= 180 && toAzi != null) return { type: 'curve', dls: dls, toInc: toInc, toAzi: toAzi };
            if (_fin(tf) && ln != null && ln > 0) return { type: 'curve', dls: dls, tf: tf, len: ln };
            return null;
        }
        if (t === 'toTarget' || t === 'sTarget') {
            var tg = typeof x.target === 'string' ? x.target.trim().slice(0, 16) : '', d1 = _nn(x.dls, 0);
            if (!tg || d1 == null || d1 <= 0 || d1 > 100) return null;
            o = { type: t, target: tg, dls: d1 };
            if (t === 'sTarget') {
                var d2 = _nn(x.dropDls, 0), ie = x.incEnd == null || x.incEnd === '' ? 0 : _nn(x.incEnd, 0);
                if (d2 == null || d2 <= 0 || d2 > 100 || ie == null || ie >= 90) return null;
                o.dropDls = d2; o.incEnd = ie;
            }
            return o;
        }
        return null;
    }
    function planClean(p) {
        var warnings = [];
        if (!_isObj(p)) return { rec: null, warnings: warnings };
        var o = { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [], targets: [], datumAt: null, slot: null, unc: null, adopted: null };
        var tie = _isObj(p.tie) ? p.tie : {};
        var fm = _nn(tie.fromSurveyMd, 0);
        if (fm != null) o.tie = { fromSurveyMd: fm };
        else {
            var ti = _nn(tie.inc, 0);
            o.tie = { md: _nn(tie.md, 0) || 0, inc: ti != null && ti <= 180 ? ti : 0, azi: _azi(tie.azi) || 0 };
        }
        var rawT = Array.isArray(p.targets) ? p.targets : [], seen = {};
        rawT.forEach(function (x) {
            if (!_isObj(x) || o.targets.length >= 10) return;
            var id = typeof x.id === 'string' ? x.id.trim().slice(0, 16) : '';
            var n = _num(x.n_ft), e = _num(x.e_ft), z = _num(x.tvd_ft), r = _nn(x.r_ft, 0);
            if (!id || seen[id] || !_fin(n) || !_fin(e) || !_fin(z) || z < 0) return;
            seen[id] = 1;
            o.targets.push({ id: id, label: typeof x.label === 'string' ? x.label.slice(0, 40) : '', n_ft: n, e_ft: e, tvd_ft: z, r_ft: r == null ? 0 : r });
        });
        if (o.targets.length !== rawT.length) warnings.push(_w('ROWS_DROPPED', 'plan targets: ' + (rawT.length - o.targets.length) + ' target(s) dropped (id, N, E and TVD needed, ids unique, at most 10)'));
        var rawL = Array.isArray(p.legs) ? p.legs : [];
        rawL.forEach(function (x) { if (o.legs.length >= 20) return; var l = _planLeg(x); if (l) o.legs.push(l); });
        if (o.legs.length !== rawL.length) warnings.push(_w('ROWS_DROPPED', 'plan legs: ' + (rawL.length - o.legs.length) + ' leg(s) dropped (not a usable hold / curve / toTarget / sTarget, at most 20)'));
        if (_isObj(p.datumAt) && PLAN_DATUMS.indexOf(p.datumAt.datum) !== -1) o.datumAt = { datum: p.datumAt.datum, datumOffset_ft: _fin(_num(p.datumAt.datumOffset_ft)) ? _num(p.datumAt.datumOffset_ft) : 0 };
        if (_isObj(p.slot)) {
            var sn = _num(p.slot.n_ft), se = _num(p.slot.e_ft), sz = p.slot.datumElev_ft == null || p.slot.datumElev_ft === '' ? null : _num(p.slot.datumElev_ft);
            if (_fin(sn) && _fin(se)) o.slot = { n_ft: sn, e_ft: se, datumElev_ft: _fin(sz) ? sz : null };
            else warnings.push(_w('ROWS_DROPPED', 'plan slot: N and E are needed — not kept'));
        }
        if (_isObj(p.unc)) {
            var u = {};
            ['sigSurf_ft', 'misalign_deg', 'azi_deg', 'depthScale', 'k'].forEach(function (k) { u[k] = _nn(p.unc[k], 0); });
            o.unc = u;
        }
        if (_isObj(p.adopted) && typeof p.adopted.hash16 === 'string' && /^[0-9a-f]{16}$/.test(p.adopted.hash16)) {
            var at = p.adopted.at;
            o.adopted = { at: (typeof at === 'string' ? at.slice(0, 40) : (_fin(_num(at)) ? _num(at) : null)), hash16: p.adopted.hash16, n: Math.max(0, Math.floor(_num(p.adopted.n) || 0)),
                          prevHash16: typeof p.adopted.prevHash16 === 'string' && /^[0-9a-f]{16}$/.test(p.adopted.prevHash16) ? p.adopted.prevHash16 : null };
        }
        // rule V1 (section 5.4 §3.1) inside the record: an MSL datum has Z_d = 0, so a slot elevation ≠ 0 contradicts it
        if (o.datumAt && o.datumAt.datum === 'MSL' && o.slot && _fin(o.slot.datumElev_ft) && o.slot.datumElev_ft !== 0)
            warnings.push(_w('DATUM_MISMATCH', 'plan: the targets were entered below MSL but the slot gives a datum elevation of ' + o.slot.datumElev_ft + ' ft — an MSL datum has none'));
        if (JSON.stringify(o).length > PLAN_CAP) { warnings.push(_w('PLAN_TOO_BIG', 'plan: the well path plan is above the 16 kB limit — not kept')); return { rec: null, warnings: warnings }; }
        return { rec: o, warnings: warnings };
    }
    function _pumpClean(p) {
        var o = { v: 1, name: String(p.name == null ? '' : p.name).replace(/[\u0000-\u001f<>]/g, '').slice(0, 48), f0: _num(p.f0), qMin: _num(p.qMin), qMax: _num(p.qMax), od_in: _num(p.od_in), example: p.example === true };
        o.rows = (Array.isArray(p.rows) ? p.rows : []).filter(Array.isArray).slice(0, 40).map(function (r) { return [_num(r[0]), _num(r[1]), _num(r[2]), _num(r[3])]; })
            .filter(function (r) { return _fin(r[0]) && r[0] >= 0 && _fin(r[1]); });
        return o;
    }
    // the lab record (B, WP23): {v, T_F, basis, pb, rsbF, bobF, rows:[{p, rs, bo, muo}], rv:[[p, rv]], emul:[[fw, ratio]], example,
    // adopt:{on, pbFactor, mult{rs, bo, muo}, shift{rs, bo, muo}, corr{rs, bo, muod, muo}, T_F, mare, ts, edited}} — numbers cleaned, ≤ 60 rows each
    function _labClean(L) {
        var o = { v: 1, T_F: _num(L.T_F), basis: L.basis === 'differential' ? 'differential' : 'flash', pb: _num(L.pb), rsbF: _num(L.rsbF), bobF: _num(L.bobF), example: L.example === true };
        o.rows = (Array.isArray(L.rows) ? L.rows : []).filter(_isObj).slice(0, 60).map(function (x) { return { p: _num(x.p), rs: _num(x.rs), bo: _num(x.bo), muo: _num(x.muo) }; })
            .filter(function (x) { return _fin(x.p) && x.p > 0 && (_fin(x.rs) || _fin(x.bo) || _fin(x.muo)); });
        o.rv = _rowsNum(L.rv, 2).filter(function (x) { return x[0] > 0 && x[1] >= 0; }).slice(0, 60);
        o.emul = _rowsNum(L.emul, 2).filter(function (x) { return x[0] >= 0 && x[0] <= 1 && x[1] > 0; }).slice(0, 60);
        var a = _isObj(L.adopt) ? L.adopt : null;
        if (a && a.on === true) {
            var num3 = function (m, d) { var r = {}; ['rs', 'bo', 'muo'].forEach(function (k) { var v = _isObj(m) ? _num(m[k]) : null; r[k] = v == null ? d : v; }); return r; };
            var c = _isObj(a.corr) ? a.corr : {}, cc = {};
            ['rs', 'bo', 'muod', 'muo'].forEach(function (k) { if (typeof c[k] === 'string' && /^[A-Za-z0-9_]{1,32}$/.test(c[k])) cc[k] = c[k]; });
            o.adopt = { on: true, pbFactor: _num(a.pbFactor), mult: num3(a.mult, 1), shift: num3(a.shift, 0), rsPb: _num(a.rsPb), corr: cc, T_F: _num(a.T_F), edited: a.edited === true,
                        mare: _isObj(a.mare) ? _clone(a.mare) : null, ts: _num(a.ts), labKey: typeof a.labKey === 'string' ? a.labKey.slice(0, 64) : null };
        } else o.adopt = null;
        return o;
    }
    // dogleg at each interior station (rad): angle between the unit tangents of the two adjacent intervals
    function _tangents(rows) {
        var three = rows.length && rows[0].length >= 3, t = [];
        for (var i = 1; i < rows.length; i++) {
            if (three) {
                var inc = (rows[i - 1][1] + rows[i][1]) / 2 * Math.PI / 180, az = (rows[i - 1][2] + rows[i][2]) / 2 * Math.PI / 180;
                t.push([Math.sin(inc) * Math.cos(az), Math.sin(inc) * Math.sin(az), Math.cos(inc)]);
            } else {
                var dm = rows[i][0] - rows[i - 1][0], dv = rows[i][1] - rows[i - 1][1], c = dm > 0 ? Math.max(-1, Math.min(1, dv / dm)) : 1;
                t.push([Math.sqrt(Math.max(0, 1 - c * c)), 0, c]);
            }
        }
        return t;
    }
    function decimate(survey, max) {
        var rows = Array.isArray(survey) ? survey.slice() : [], cap = _fin(max) && max >= 3 ? Math.floor(max) : MAX_SURVEY;
        if (rows.length <= cap) return { rows: rows, removed: 0 };
        var t = _tangents(rows), dl = [];
        for (var i = 1; i < rows.length - 1; i++) {
            var a = t[i - 1], b = t[i], d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
            dl.push({ i: i, g: Math.acos(Math.max(-1, Math.min(1, d))) });
        }
        // keep the stations with the largest dogleg (ties: the one nearer to an even spacing — lower index first, stable)
        dl.sort(function (x, y) { return y.g - x.g || x.i - y.i; });
        var keep = { 0: 1 }; keep[rows.length - 1] = 1;
        for (var k = 0; k < cap - 2 && k < dl.length; k++) keep[dl[k].i] = 1;
        var out = rows.filter(function (r, j) { return keep[j] === 1; });
        return { rows: out, removed: rows.length - out.length };
    }

    // ── read ───────────────────────────────────────────────────────────────────
    function readRaw(o) {
        var s = _get(o, KEY);
        if (s == null || s === '') return { status: 'none', rec: null, bytes: 0 };
        var p; try { p = JSON.parse(s); } catch (e) { return { status: 'bad', rec: null, bytes: s.length }; }
        var m = migrate(p);
        if (!m.ok) return { status: m.code === 'FUTURE_VERSION' ? 'future' : 'bad', rec: m.code === 'FUTURE_VERSION' ? p : null, bytes: s.length, notes: m.notes };
        return { status: 'ok', rec: m.rec, bytes: s.length, notes: m.notes };
    }
    function _pageScalars(o) {
        var s = _get(o, PAGE_KEY); if (!s) return {};
        try { var p = JSON.parse(s); return (p && _isObj(p.f)) ? p.f : {}; } catch (e) { return {}; }
    }
    function read(o) {
        o = o || {};
        var M = _defaults(), notes = [];
        var raw = readRaw(o), readOnly = raw.status === 'future';
        if (raw.notes) notes = notes.concat(raw.notes);
        if (raw.status === 'bad') notes.push('the stored well performance model could not be read; defaults are used');
        var rec = null;
        if (raw.status === 'ok') rec = validate(raw.rec).rec;
        else if (readOnly) rec = validate(raw.rec).rec;
        if (rec) {
            M.well.survey = rec.survey; M.well.strings = rec.strings; M.well.restrictions = rec.restrictions;
            M.well.geo.points = rec.geo.points; M.surface.flowline = rec.flowline;
            if (rec.geo.layers) M.well.heat.layers = rec.geo.layers.map(function (r) { return { topMd: r[0], botMd: r[1], U: r[2], ke: r[3] }; });   // B (WP22)
            M.surface.rating = rec.rating; M.surface.beans = rec.beans.length ? rec.beans : M.surface.beans; M.tests = rec.tests;
            M.cases = rec.cases; if (rec.pump) M.lift.esp = { pump: rec.pump };
            if (rec.lab) {
                // B (WP23): the lab record; an adopted match goes to fluid.match (WTS_wp_fluid applies it while the correlations agree)
                M.fluid.lab = rec.lab;
                M.fluid.match = rec.lab.adopt && rec.lab.adopt.on ? { lab: rec.lab, on: true, pbFactor: rec.lab.adopt.pbFactor, mult: rec.lab.adopt.mult, shift: rec.lab.adopt.shift, rsPb: rec.lab.adopt.rsPb,
                    corr: rec.lab.adopt.corr, T_F: rec.lab.adopt.T_F, edited: rec.lab.adopt.edited } : { lab: rec.lab };
                M.fluid.rv.rows = rec.lab.rv; M.fluid.emul.rows = rec.lab.emul;
            }
            M.system.corr.sections = rec.corrSections || [];
            M.res.layers = rec.layers || [];
            M.lift.gl.valves = rec.glValves || [];   // B (WP25)
            if (rec.dyn) M.dyn = rec.dyn;                // Well Dynamics (v4.6): present only when the record has dyn
            if (rec.integrity) M.integrity = rec.integrity;   // 5.0 A52-1: present only when the record has integrity
            if (rec.wcd) M.wcd = rec.wcd;                // 5.3/L2: present only when the record has wcd
            if (rec.plan) M.plan = rec.plan;             // 5.4/L1: present only when the record has plan (W0-C4)
        }
        var f = Object.assign({}, _pageScalars(o), _isObj(o.scalars) ? o.scalars : {});
        if (M.plan || Object.keys(f).some(function (k) { return k.indexOf('wp_pl_') === 0 && f[k] !== undefined; })) M.planOpts = _planOptsDefaults();   // 5.4/L1
        _applyScalars(M, f, notes);
        // B (WP24): the perforation interval travels with the inflow spec (horizontal lateral length, multilayer reference depth)
        M.res.perf = { topMd: M.well.perfTopMd, botMd: M.well.perfBotMd, midMd: M.well.midPerfMd };
        M.meta = { status: raw.status, readOnly: readOnly, notes: notes, bytes: raw.bytes };
        if (rec && rec.invalid) M.meta.invalid = _clone(rec.invalid);   // 5.0 (wellperf-11): rows kept as invalid (the page shows them; the solve refuses)
        return _freeze(M);
    }

    // ── write ──────────────────────────────────────────────────────────────────
    function _emit(keys) {
        try {
            if (typeof document === 'undefined' || !document.dispatchEvent) return;
            var ev;
            if (typeof CustomEvent === 'function') ev = new CustomEvent('wts:wellperf-model-changed', { detail: { keys: keys } });
            else if (document.createEvent) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent('wts:wellperf-model-changed', false, false, { keys: keys }); }
            if (ev) document.dispatchEvent(ev);
        } catch (e) { /* no document in the smoke stub */ }
    }
    function write(patch, o) {
        o = o || {};
        if (!_isObj(patch)) return { ok: false, code: 'BAD_PATCH', errors: ['patch must be an object'], warnings: [] };
        var raw = readRaw(o);
        if (raw.status === 'future') return { ok: false, code: 'READ_ONLY', errors: ['this model was saved by a newer app version and is read-only'], warnings: [] };
        var base = raw.status === 'ok' ? raw.rec : empty(), keys = [];
        Object.keys(patch).forEach(function (k) { if (TABLE_KEYS.indexOf(k) !== -1) { base[k] = _clone(patch[k]); keys.push(k); } });
        if (Array.isArray(base.invalid)) { base.invalid = base.invalid.filter(function (x) { return x && keys.indexOf(x.table) === -1; }); if (!base.invalid.length) delete base.invalid; }   // 5.0 (wellperf-11)
        if (!keys.length) return { ok: false, code: 'NO_KEYS', errors: ['nothing to write (table keys: ' + TABLE_KEYS.join(', ') + ')'], warnings: [] };
        var dec = decimate(Array.isArray(base.survey) ? base.survey : [], MAX_SURVEY);
        base.survey = dec.rows;
        var v = validate(base), warnings = v.warnings.slice();
        if (dec.removed) warnings.push(_w('SURVEY_DECIMATED', 'survey reduced to ' + MAX_SURVEY + ' stations by the largest-dogleg rule (' + dec.removed + ' removed)'));
        var s = JSON.stringify(v.rec), bytes = s.length;
        if (bytes > CAP_BYTES) return { ok: false, code: 'TOO_BIG', bytes: bytes, errors: ['the model is ' + Math.round(bytes / 1024) + ' kB; the limit is 256 kB'], warnings: warnings };
        var ok = false, st = _store(o);
        try {
            if (!o.storage && typeof G.WTS_lsSet === 'function') ok = G.WTS_lsSet(KEY, s) !== false;
            else if (st) { st.setItem(KEY, s); ok = true; }   /* ls-raw: a storage passed in (tests) or no host (smoke stub) */
        } catch (e) { ok = false; }
        if (!ok) return { ok: false, code: 'STORAGE', bytes: bytes, errors: ['the model could not be saved (storage full or unavailable)'], warnings: warnings };
        _emit(keys);
        return { ok: true, bytes: bytes, keys: keys, decimated: dec.removed, warnings: warnings, errors: [] };
    }

    // ── DFIT geometry import (read-only, §2.10; owner Q17: a shared record later) ──
    function _dfitState() { var st = G.PRiSM_state; return (st && _isObj(st.dfit) && Array.isArray(st.dfit.tests)) ? st.dfit : null; }
    function dfitTests() {
        var d = _dfitState(); if (!d) return [];
        return d.tests.filter(function (t) { return _isObj(t) && typeof t.id === 'string'; }).map(function (t) {
            var I = _isObj(t.inputs) ? t.inputs : {};
            return { id: t.id, zone: typeof t.zone === 'string' ? t.zone : '', survey: Array.isArray(I.survey) ? I.survey.length : 0,
                     strings: Array.isArray(I.strings) ? I.strings.length : 0, datumTvd: _num(I.datumTvd), datumMd: _num(I.datumMd) };
        });
    }
    function fromDfit(test) {
        var t = test;
        if (typeof test === 'string') { var d = _dfitState(); t = d ? d.tests.filter(function (x) { return x && x.id === test; })[0] : null; }
        if (!_isObj(t) || !_isObj(t.inputs)) return { ok: false, code: 'NO_DFIT_TEST', errors: ['no DFIT test with well inputs was found'], warnings: [] };
        var I = t.inputs, warnings = [];
        var survey = _rowsNum(I.survey, 2);
        var strings = (Array.isArray(I.strings) ? I.strings : []).filter(_isObj).map(function (s) {
            var od = _num(s.od);
            return { kind: (_fin(od) && od > 5) ? 'casing' : 'tubing', tubKey: (typeof s.tubKey === 'string' && s.tubKey) ? s.tubKey : null,
                     id: _num(s.id), od: od, wall: _num(s.wall), rough: null, topMd: _num(s.topMd), botMd: _num(s.botMd) };
        });
        var v = validate({ survey: survey, strings: strings });
        warnings = warnings.concat(v.warnings);
        if (!v.rec.survey.length) warnings.push(_w('NO_SURVEY', 'the DFIT test has no survey; the well is treated as vertical until one is entered'));
        if (!v.rec.strings.length) warnings.push(_w('NO_STRINGS', 'the DFIT test has no strings'));
        var scalars = {}, md = _num(I.datumMd);
        if (_fin(md) && md > 0) scalars.wp_midPerf = md;
        return { ok: true, id: t.id, patch: { survey: v.rec.survey, strings: v.rec.strings }, scalars: scalars, warnings: warnings, errors: [] };
    }

    // ── 5.4/L1 the survey for the DFIT survey card (section 5.4 §2 item 8, §3.5): [[md, tvd]] below the well model's depth datum, ≤ 2,000 rows (the
    // DFIT _clampInputs cap, so a normal survey is not decimated). The MDs are the survey's own; TVD from WTS_wellbore.surveyMC for [md, inc, azi]
    // rows (a row list starting below 0 ft is tied in at the surface as the well engine does). No datum conversion (fromDfit converts none either).
    var DFIT_CAP = 2000;
    function toDfitSurvey(o) {
        o = o || {};
        var M = read(o), sv = M.well.survey || [], datum = { datum: M.well.datum, datumOffset_ft: M.well.datumOffset_ft };
        if (!sv.length) return { ok: false, code: 'NO_SURVEY', errors: ['the well has no survey (vertical): there is nothing to send'], warnings: [], datum: datum };
        var rows = [];
        if (sv[0].length >= 3) {
            var WB = G.WTS_wellbore;
            if (!WB || typeof WB.surveyMC !== 'function') return { ok: false, code: 'MISSING_ENGINE', errors: ['the minimum-curvature engine is not loaded'], warnings: [], datum: datum };
            var mc = WB.surveyMC(sv);
            if (!mc.ok) return { ok: false, code: 'NO_SURVEY', errors: ['the survey has no usable row'], warnings: [], datum: datum };
            var first = sv[0][0];
            mc.stations.forEach(function (s) { if (s.md >= first - 1e-9) rows.push([s.md, Math.round(s.tvd * 1e4) / 1e4]); });
        } else rows = sv.map(function (r) { return [r[0], r[1]]; });
        var dec = decimate(rows, DFIT_CAP);
        return { ok: true, rows: dec.rows, n: dec.rows.length, decimated: dec.removed, datum: datum, warnings: dec.removed ? [_w('SURVEY_DECIMATED', 'survey reduced to ' + DFIT_CAP + ' rows for DFIT')] : [], errors: [] };
    }

    var W = G.WTS_wp_model = G.WTS_wp_model || {};
    W.VERSION = VERSION; W.KEY = KEY; W.PAGE_KEY = PAGE_KEY; W.CAP_BYTES = CAP_BYTES; W.MAX_SURVEY = MAX_SURVEY;
    W.TABLE_KEYS = TABLE_KEYS.slice(); W.SCALARS = SCALARS; W.IP_PREFIX = IP_PREFIX;
    W.DEFAULTS = _freeze(Object.assign(_defaults(), { planOpts: _planOptsDefaults() }));   // 5.4/L1: planOpts defaults (M.planOpts only with a plan)
    W.empty = empty; W.readRaw = readRaw; W.read = read; W.write = write; W.migrate = migrate; W.validate = validate;
    W.decimate = decimate; W.dfitTests = dfitTests; W.fromDfit = fromDfit;
    W.toDfitSurvey = toDfitSurvey; W.planClean = planClean; W.PLAN_CAP = PLAN_CAP;   // 5.4/L1
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var W = G.WTS_wp_model, bad = [];
    function mem() { var d = {}; return { getItem: function (k) { return k in d ? d[k] : null; }, setItem: function (k, v) { d[k] = String(v); }, removeItem: function (k) { delete d[k]; } }; }
    try {
        var s = mem();
        var M0 = W.read({ storage: s });
        if (!Object.isFrozen(M0) || M0.fluid.type !== 'oil' || M0.meta.status !== 'none') bad.push('defaults');
        var r = W.write({ survey: [[0, 0], [5000, 5000], [9000, 8500]] }, { storage: s });
        if (!r.ok) bad.push('write ' + JSON.stringify(r));
        var M1 = W.read({ storage: s, scalars: { wp_wc: '30', wp_pr: '3000', wp_ip_J: '2' } });
        if (M1.well.survey.length !== 3 || Math.abs(M1.fluid.wc - 0.3) > 1e-12 || M1.res.pr !== 3000 || M1.res.params.J !== 2) bad.push('read');
        var big = []; for (var i = 0; i < 2500; i++) big.push([i * 4, i * 4]);
        if (W.decimate(big, 2000).rows.length !== 2000) bad.push('decimate');
        s.setItem(W.KEY, JSON.stringify({ v: 9 }));
        if (!W.read({ storage: s }).meta.readOnly || W.write({ beans: [32] }, { storage: s }).code !== 'READ_ONLY') bad.push('future');
    } catch (e) { bad.push('threw ' + e.message); }
    if (bad.length) { if (typeof console !== 'undefined') console.error('[wp-model self-test] FAILED: ' + bad.join('; ')); }
    else if (typeof console !== 'undefined') console.log('[wp-model self-test] ok');
})();
