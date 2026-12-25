// ════════════════════════════════════════════════════════════════════
// WTS — Layer 38 — Live Well Test Simulator controller (Round-7)
//
// window.WTS_live — the single owner of the live view's animation loop,
// HMI chrome and mode logic for the Well Test Simulator page:
//
//   host renderWTS ─► WTS_live.mount(#wts_viz)
//   host calcWTS ─► 'wts:calc' (WTS_lastCalc.flow v1) ─► sim.setFlow(flow)
//   rAF loop: sim.step(dt) ─► state ─┬─► Handle3D.frame(state, dt)   (32, 3D mode)
//                                    ├─► draw2dLive(state)            (2D mode, 10 Hz)
//                                    └─► HUD / pill / card (4 Hz), WTS_state.sim (5 s)
//
// Owns: toolbar, alarm pill + drawer (operator lifecycle UNACK/ACK/RTN),
// HUD, Tier-3 info card, trends, legend, loading / fallback / recovery,
// 2D live overlay + "Levels & Pressures" strip, keyboard shortcuts,
// prefs (localStorage 'h2viz3d_prefs'), GA events, all HMI CSS (#wtsl-css).
//
// Depends on: window.WTS_sim (31, required), window.WTS_3d (32, optional —
// without it the view runs in 2D), host bridges window.wtsDrawDiag /
// window.WTS_DIAG_LAYOUT (host edit H5), window.WTS_units (22, optional).
//
// Conventions: single outer IIFE; public symbols on window.WTS_live only;
// no DOM / timers / storage / listeners at load; field units internally,
// display through WTS_units; no dynamic module loading here.
// ════════════════════════════════════════════════════════════════════
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;

// ═══════════════════════════════════════════════════════════════════
// §A CONSTANTS
// ═══════════════════════════════════════════════════════════════════
// 1.2.0 (release 4.1): T-202 twin compartments, LP flare line / FT-201 and the GOR split, rig-up chain texts
var VERSION = '1.2.0';
var PREFS_KEY = 'h2viz3d_prefs';
var SPEEDS = [1, 10, 60, 600];
var IMP = { pressureG: 'psig', pressureTank: 'psig', temperature: '°F', gasRate: 'MMSCFD', liquidRate: 'BPD',
    oilRate: 'STB/d', volume: 'bbl', oilVolume: 'STB', gasVolume: 'MMSCF', velocity: 'ft/s', length: 'ft',
    lengthSmall: 'in', percent: '%', gor: 'scf/STB', powerLarge: 'MMBtu/hr', count: '', pressure: 'psi', tempDelta: '°F',
    // v3.3.1 equipment (DS-101 sand, accumulator; steel-equivalent choke erosion screening)
    mass: 'lb', volumeSmall: 'gal', erosionRate: 'mpy', erosionDay: 'mil/d',
    // release 4.1: tank gas on the LP flare line (FT-201) in MSCFD
    gasRateSmall: 'MSCFD' };
var CAT_BASE = { pressureTank: 'pressureG', oilRate: 'liquidRate', oilVolume: 'volume' };
var UNITLESS = { percent: 1, count: 1 };          // gor converts (scf/STB → sm³/sm³ in Metric)
var STATUS_MAP_LOCAL = { trip: 'alarm', alarm: 'alarm', warn: 'warn', hyd: 'hyd', info: 'evt' };
var ST_RANK = { ok: 0, evt: 1, hyd: 2, warn: 3, alarm: 4 };
var SEV_RANK = { info: 1, hyd: 2, warn: 3, alarm: 4, trip: 5 };
// v3.3.1: the optional rig-up items DS-101 (cyclonic desander upstream of the choke) and T-202 (second surge tank) are
// appended; they are out by default and every view hides them while out (docs/SIM-EQUIPMENT-PLAN.md D18)
// v1.5.0 (docs/SIM-FOLLOWUP-PLAN.md): CK-102 heater inlet choke appended (optional, out by default)
// release 4.1: 'lp' = the LP flare line with FT-201 (a card and a 3D pick, not a rig-up item)
var EQ_IDS = ['wellhead', 'esd', 'choke', 'heater', 'separator', 'flare', 'surge', 'pump', 'gauge', 'desander', 'surge2', 'heaterChoke', 'lp'];
// STEP: the v3.3 numbering, kept as the fallback when WTS_sim.stepFor is missing (see stepMap)
var STEP = { wellhead: '①', esd: '②', choke: '③', heater: '④', separator: '⑤',
    flare: '⑥', surge: '⑦', gauge: '⑧', pump: '⑨' };          // P-201 is downstream of the gauge tank (T-301 → export)
var TAG = { wellhead: 'WH-101', esd: 'SDV-101', choke: 'CK-101', heater: 'H-101', separator: 'V-101',
    flare: 'FS-401', surge: 'T-201', pump: 'P-201', gauge: 'T-301', desander: 'DS-101', surge2: 'T-202', heaterChoke: 'CK-102', lp: 'FT-201' };
var NAME = { wellhead: 'Wellhead', esd: 'ESD Valve (SSV)', choke: 'Choke Manifold', heater: 'Line Heater',
    separator: 'Test Separator', flare: 'Flare Stack', surge: 'Surge Tank', pump: 'Transfer Pump', gauge: 'Gauge Tank',
    desander: 'Desander (cyclonic)', surge2: 'Surge Tank 2', heaterChoke: 'Heater inlet choke', lp: 'LP flare line' };
var EQ_ABBR = { wellhead: 'WH', esd: 'ESD', choke: 'CHK', heater: 'HTR', separator: 'SEP', flare: 'FLR',
    surge: 'SURGE', pump: 'PUMP', gauge: 'GT', desander: 'DSND', surge2: 'T-202', heaterChoke: 'CK2', lp: 'LP' };
// host-node names / snapshot keys of liveNodes (append only: positional readers use the first 8; desander = 8, surge2 = 9,
// heaterChoke = 10)
var HOST_NM = ['Wellhead', 'SSV', 'Choke', 'Heater', 'Separator', 'Flare', 'Surge Tank', 'Atm Tank', 'Desander', 'Surge Tank 2', 'Heater Choke'];
var NODE_KEYS = ['wellhead', 'esd', 'choke', 'heater', 'separator', 'flare', 'surge', 'gauge', 'desander', 'surge2', 'heaterChoke'];
// Equipment lookup for valve actions (a 'surge2' click must never operate a T-201 or T-301 valve). Unknown eq → no action.
var EQV = { surge: { kind: 'comps', valves: ['XV-201A', 'XV-201B'], suction: true }, surge2: { kind: 'comps', valves: ['XV-202A', 'XV-202B'], suction: true },
    gauge: { kind: 'tanks', valves: ['XV-301A', 'XV-301B'] }, desander: { kind: 'desander', dump: 'XV-103', bypass: 'HV-104' } };
// release 4.1: T-202 has two compartments A | B like T-201 (XV-202A / XV-202B, LCV-202 suction A | B | both). A T-202 with one
// compartment (cfg.surge2.compartments 1, or an older engine without the snapshot key) keeps the single inlet XV-202.
var EQV_U2_SINGLE = { kind: 'single', valves: ['XV-202'] };
function u2Dual(st) { var u = st && st.surge2; return !!(u && u.compartments === 2 && Array.isArray(u.comps) && u.comps.length === 2); }
function eqvOf(eq, st) {
    if (typeof eq !== 'string' || !Object.prototype.hasOwnProperty.call(EQV, eq)) return null;
    return eq === 'surge2' && !u2Dual(st) ? EQV_U2_SINGLE : EQV[eq];
}
var SEG_DEF = [['4', 'multi', 4.026], ['4', 'multi', 4.026], ['6', 'multi', 6.065], ['6', 'multi', 6.065],
    ['6', 'gas', 6.065], ['3', 'liquid', 3.068]];
var FAULTS = [['pcvStuckClosed', 'PCV-101 stuck closed'], ['pcvStuckOpen', 'PCV-101 stuck open'],
    ['oilDumpStuckOpen', 'LCV-102 stuck open'], ['oilDumpStuckClosed', 'LCV-102 stuck closed'],
    ['waterDumpStuckClosed', 'LCV-101 stuck closed'], ['xferStuckClosed', 'LCV-201 stuck closed (surge transfer)'],
    ['surgePumpFail', 'P-201 failed (gauge tank pump)'], ['slugging', 'Slug flow'],
    // v3.3.1 (fallback rows and the descriptive labels used by the Scenarios menu and the fault toasts)
    ['desanderPlugged', 'DS-101 liner plugged'], ['desanderWashout', 'DS-101 liner washed out'],
    ['desanderDumpStuck', 'XV-103 stuck closed (desander dump)'], ['desanderIsoPassing', 'DS-101 upper isolation passing (dump interlock)'],
    ['desanderBypassPassing', 'HV-104 passing (desander bypass)'], ['sandFlowback', 'Sand / proppant flow-back (clean-up)'],
    ['xfer2StuckClosed', 'LCV-202 stuck closed (T-202 transfer)'], ['bpv2StuckClosed', 'PCV-203 stuck closed (T-202 back-pressure)']];
// Rig-up (which equipment is in the spread) — persisted in localStorage 'wts_sim_rigup' (a wts_* key, so it travels in
// project files); the list and the rules come from WTS_sim.RIGUP / normRigup, this is the fallback.
var RIG_KEY = 'wts_sim_rigup';
// [key, tag, name, locked, optional] in display (process) order; optional items are out by default
var RIG_FALLBACK = [['esd', 'SDV-101', 'ESD valve (SSV)', 1], ['desander', 'DS-101', 'Cyclonic desander (upstream of the choke)', 0, 1],
    ['choke', 'CK-101', 'Choke manifold / data header', 1], ['heaterChoke', 'CK-102', 'Heater inlet choke', 0, 1],
    ['heater', 'H-101', 'Line heater'],
    ['separator', 'V-101', 'Test separator'], ['surge', 'T-201', 'Surge tank'], ['surge2', 'T-202', 'Second surge tank', 0, 1], ['gauge', 'T-301', 'Gauge tank'],
    ['pump', 'P-201', 'Transfer pump (gauge tank → export / burner)'], ['flare', 'FS-401', 'Flare / burner']];
var VIEWS = [['overview', 'Overview', '0'], ['wellhead', 'Wellhead & Choke', '1'], ['separator', 'Separator', '2'],
    ['tanks', 'Tanks', '3'], ['flare', 'Flare', '4'], ['process', 'Process', '5']];
var OVERLAYS = [['phase', 'Phase'], ['pressure', 'Pressure'], ['temperature', 'Temperature'], ['erosion', 'Erosion']];
var QUALS = [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];
var LABEL_MODES = [['all', 'All'], ['equip', 'Equipment'], ['off', 'Off']];
var INPUT_FOR = { wellhead: 'wts_Pwh', esd: 'wts_Pwh', choke: 'wts_bean', heater: 'wts_Thtr', separator: 'wts_Psep',
    surge: 'wts_Psurge', pump: 'wts_nps6', gauge: 'wts_gtCap', flare: 'wts_nps5', desander: 'wts_sandPptb', surge2: 'wts_surge2Cap',
    heaterChoke: 'wts_bean2', lp: 'wts_lpNps' };
var DEF_COL = { gas: '#b8d4f0', oil: '#c98a2b', water: '#1f7fe0', emulsion: '#a08650', sand: '#c4a46b' };
var PREF_DEFAULTS = { mode: '3d', labels: 'all', overlay: 'phase', quality: 'auto', speed: 10,
    legend: false, trends: false, trends2d: true, orbit: false, ctl: null, ctlUser: null,
    // 6.3 the pictures (49-calc-simview.js): the one the user has picked per button. '' = he has not picked any: then the standard of the
    // release stands (WTS_simView.DEFAULTS), and nothing is stored. picOpt = the picture's own switches he has set ({section: true})
    pic3d: '', pic2d: '', picOpt: null };        // trends = the 3D panel, trends2d = the strip under the 2D drawing
// v3.3.4 operator line-up prefs: ctl = the last getControls(); ctlUser = the groups the operator changed by hand ({surge, gauge,
// surge2, desander: true}). Only those groups are restored on the next start, so an engine default line-up change (v3.3.4: T-201
// A fills while B transfers, auto-divert on) reaches a user who never touched T-201. Prefs written before v3.3.4 have no ctlUser:
// their T-201 part counts as a deliberate choice only when it differs from the v3.3.1 default (both inlets open, suction A + B,
// auto-divert off, set point 80 %, hysteresis 10 %, stroke 6 s); the other groups' defaults did not change and are kept.
// Old prefs stored every control event, automatic ones too (auto-divert, an LSHH-201 closure), so they cannot tell a hand change
// from an automatic one: the inlet states are ignored for them (a part that differs from the v3.3.1 default only by its inlets
// counts as untouched), and a saved T-201 line-up with both inlets shut is never restored (that start would be blocked).
var CTL_GROUPS = ['surge', 'gauge', 'surge2', 'desander'];
// the toast shown when T-202 enters the rig-up (empty, XV-202 shut, separator dumps still to T-201)
var U2_IN_TXT = 'T-202 in (standby, XV-202A/B shut — A fills first, B on LCV-202): set Route to T-202 or Both on its card';
var U2_IN_TXT1 = 'T-202 in (standby, XV-202 shut): set Route to T-202 or Both on its card';   // single-compartment T-202
var CTL_USER_WHAT = { inlet: 1, suction: 1, auto: 1, options: 1, bypass: 1, route: 1, divert: 1 };
// the fields a hand 'options' / 'auto' event changes (31 setOptsNow / surge2Opts, setAutoNow / surge2Auto, the desander auto-dump);
// the other line-up events ('inlet', 'suction', 'bypass', 'route') replace the group's saved part
// release 4.1: a hand T-202 compartment auto-divert change ('divert') merges only the dotted comp fields; 'auto' on T-202 stays
// the T-201 ↔ T-202 auto route (top-level auto / sp / hyst)
var CTL_MERGE_KEYS = { options: ['strokeS', 'allowInterrupt'], auto: ['auto', 'sp', 'hyst'], divert: ['comp.auto', 'comp.sp', 'comp.hyst'] };
// one merge field: a top-level key as before; a dotted key walks into the nested object (created when the saved part has none,
// so an older saved part gains only the fields the operator changed)
function mergeKey(dst, src, k) {
    var p = String(k).split('.'), o = src, i, d = dst, last = p[p.length - 1];
    if (p.length === 1) { if (Object.prototype.hasOwnProperty.call(src, k)) dst[k] = deepClone(src[k]); return; }
    for (i = 0; i < p.length - 1; i++) o = o && typeof o === 'object' ? o[p[i]] : undefined;
    if (!o || typeof o !== 'object' || !Object.prototype.hasOwnProperty.call(o, last)) return;
    for (i = 0; i < p.length - 1; i++) { if (!d[p[i]] || typeof d[p[i]] !== 'object') d[p[i]] = {}; d = d[p[i]]; }
    d[last] = deepClone(o[last]);
}
function legacySurgeDefault(su, anyInlet) {
    if (!su || typeof su !== 'object') return true;
    var inl = su.inlet, eq = function (v, d) { return v === undefined || v === null || (typeof v === 'number' && Math.abs(v - d) < 1e-9); };
    return (anyInlet || inl === undefined || (Array.isArray(inl) && inl.length === 2 && inl[0] === true && inl[1] === true)) &&
        (su.suction === undefined || su.suction === 'both') && (su.auto === undefined || su.auto === false) &&
        eq(su.sp, 0.8) && eq(su.hyst, 0.1) && eq(su.strokeS, 6);
}
// the saved line-up to hand to setControls at a start: only the groups in ctlUser (null when nothing is to be restored)
function ctlRestore(p) {
    if (!p || !p.ctl || !p.ctlUser) return null;
    var out = {}, n = 0;
    CTL_GROUPS.forEach(function (g) { if (p.ctlUser[g] === true && p.ctl[g] && typeof p.ctl[g] === 'object') { out[g] = deepClone(p.ctl[g]); n++; } });
    // never restore T-201 with both inlets shut (an LSHH-201 closure, or a stop that left it so): the engine default inlets apply
    var si = out.surge && out.surge.inlet;
    if (Array.isArray(si) && si.length === 2 && si[0] === false && si[1] === false) delete out.surge.inlet;
    return n ? out : null;
}

// Metric alarm-message templates (§6.9), wording as 31 (tag stripped): [text, operator, category, suffix?].
var ALM_T = {
    PSHH_SEP: ['separator', ' ≥ ', 'pressureG'], PSH_SEP: ['separator pressure high', ' ≥ ', 'pressureG'],
    PSL_SEP: ['separator pressure low', ' ≤ ', 'pressureG'], PSV_SEP: ['lifting — separator', ' (set ', 'pressureG', ')'],
    PSHH_SURGE: ['surge tank', ' ≥ ', 'pressureG'], PSH_SURGE: ['surge tank pressure high', ' ≥ ', 'pressureG'],
    PSV_SURGE: ['lifting — surge tank', ' (set ', 'pressureG', ')'],
    // release 4.1: LP flare line (FT-201)
    // (VEL_LP carries the velocity as a percentage of the limit, as the engine raises it)
    PAH_LP: ['LP flare line back pressure high', ' ≥ ', 'pressureG'], VEL_LP: ['LP flare line velocity', ' ≥ ', 'percent', ' of the limit']
};

// Inline 16 px icons (stroke 1.6, currentColor). No <title> children (they leak into textContent).
var ICON = (function () {
    function s(p) { return '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; }
    return {
        play: s('<path d="M5 3.2v9.6L12.6 8z" fill="currentColor" stroke="none"/>'),
        pause: s('<path d="M5.2 3.5v9M10.8 3.5v9"/>'),
        reset: s('<path d="M3 8a5 5 0 1 0 1.6-3.7"/><path d="M3 2.6v2.8h2.8"/>'),
        esd: s('<path d="M5.5 1.8h5l3.7 3.7v5l-3.7 3.7h-5l-3.7-3.7v-5z"/><path d="M8 5v3.4"/><circle cx="8" cy="10.9" r=".5" fill="currentColor"/>'),
        scen: s('<path d="M6 2h4M6.8 2v4.2L3 12.6a1 1 0 0 0 .9 1.4h8.2a1 1 0 0 0 .9-1.4L9.2 6.2V2"/><path d="M4.6 10h6.8"/>'),
        bell: s('<path d="M4 11.5V7.2a4 4 0 0 1 8 0v4.3l1 1.2H3z"/><path d="M6.8 14h2.4"/>'),
        cam: s('<rect x="1.8" y="4.5" width="12.4" height="8.5" rx="1.6"/><circle cx="8" cy="8.8" r="2.4"/><path d="M5.5 4.5l1-1.6h3l1 1.6"/>'),
        drop: s('<path d="M8 1.8s4.5 4.8 4.5 8a4.5 4.5 0 0 1-9 0c0-3.2 4.5-8 4.5-8z"/>'),
        tag: s('<path d="M2 2.5h5.5l6.5 6.5-5 5-6.5-6.5V2.5z"/><circle cx="5" cy="5.5" r="1"/>'),
        legend: s('<path d="M2.5 4h2M2.5 8h2M2.5 12h2M6.5 4h7M6.5 8h7M6.5 12h7"/>'),
        trends: s('<path d="M1.8 12.5l3.5-4 3 2.6 5.5-6.6"/><path d="M1.8 14.2h12.4"/>'),
        gem: s('<path d="M4.2 2.5h7.6L14.5 6 8 14 1.5 6z"/><path d="M1.5 6h13M6 2.5 5 6l3 8 3-8-1-3.5"/>'),
        max: s('<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>'),
        min: s('<path d="M6 2.5V6H2.5M13.5 6H10V2.5M10 13.5V10h3.5M2.5 10H6v3.5"/>'),
        x: s('<path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/>'),
        more: s('<circle cx="3.5" cy="8" r="1" fill="currentColor"/><circle cx="8" cy="8" r="1" fill="currentColor"/><circle cx="12.5" cy="8" r="1" fill="currentColor"/>'),
        caret: '<svg class="wtsl-caret" viewBox="0 0 10 10" aria-hidden="true" focusable="false"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
        check: s('<path d="M3 8.5l3 3 7-7"/>'),
        rig: s('<path d="M1.8 13.2h12.4M3.2 13.2V8.4h3.4v4.8M9.4 13.2V4.2h3.4v9"/><path d="M4.9 8.4V6.2M11.1 4.2V2.4M6.6 10.8h2.8"/>'),
        orbit: s('<ellipse cx="8" cy="8" rx="6.2" ry="2.8"/><circle cx="8" cy="8" r="1.6" fill="currentColor" stroke="none"/><path d="M12.8 3.6l1.4 1.8-2.2.4"/>')
    };
})();

// ═══════════════════════════════════════════════════════════════════
// §B PURE HELPERS (Node-testable; exported)
// ═══════════════════════════════════════════════════════════════════
function isNum(x) { return typeof x === 'number' && isFinite(x); }
function num(x, d) { return isNum(x) ? x : d; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function deepClone(x) {
    var S = G.WTS_sim;
    if (S && typeof S.deepClone === 'function') { try { return S.deepClone(x); } catch (e) {} }
    return x === undefined ? undefined : JSON.parse(JSON.stringify(x));
}
function unitsApi() { var U = G.WTS_units; return (U && typeof U === 'object') ? U : null; }
function unitsSys() {
    var U = unitsApi();
    if (!U) return 'imperial';
    try { return (typeof U.getSystem === 'function' ? U.getSystem() : U.system) === 'metric' ? 'metric' : 'imperial'; }
    catch (e) { return 'imperial'; }
}
// v3.3.1 equipment display categories the units layer has no entry for (sand rate per day, steel-equivalent erosion per
// day, cumulative metal loss), plus imperial labels for units-layer categories that IMP does not list. f = imperial →
// metric factor (none: the units layer converts).
var EQ_CAT = { massDay: { imp: 'lb/d', met: 'kg/d', f: 0.45359237 }, erosionDay: { imp: 'mil/d', met: 'mm/d', f: 0.0254 },
    lossMil: { imp: 'mil', met: 'mm', f: 0.0254 }, volumeFt3: { imp: 'ft³' },
    gasRateSmall: { imp: 'MSCFD', met: 'm³/d', f: 28.316846592 } };   // 1 Mscf = 28.3168 m³ (standard)
// Numeric conversion for display (also handed to 32 as opts.units.conv).
function unitsConv(v, cat) {
    var base = CAT_BASE[cat] || cat;
    var lc = Object.prototype.hasOwnProperty.call(EQ_CAT, cat) ? EQ_CAT[cat] : null;
    if (lc && lc.f && unitsSys() === 'metric') return { value: v * lc.f, unit: lc.met };
    if (lc && !lc.f && unitsSys() !== 'metric') return { value: v, unit: lc.imp };
    var U = unitsApi();
    if (!UNITLESS[base] && U && typeof U.format === 'function' && unitsSys() === 'metric') {
        try {
            var f = U.format(v, base);
            if (f && f.label && isNum(+f.value)) return { value: +f.value, unit: String(f.label) };
        } catch (e) {}
    }
    return { value: v, unit: lc ? lc.imp : IMP[cat] != null ? IMP[cat] : (IMP[base] || '') };
}
// three significant figures (small screening numbers: erosion per day, sand rates), through fmtU
function fmtS(v, cat) {
    if (!isNum(v)) return fmtU(v, cat);
    var c = unitsConv(v, cat).value, a = Math.abs(c);
    var dp = !(a > 0) ? 0 : clamp(2 - Math.floor(Math.log(a) / Math.LN10 + 1e-9), 0, 6);
    var p = fmtParts(v, cat, dp), s = dp > 0 ? p.v.replace(/([.,]\d*?)0+$/, '$1').replace(/[.,]$/, '') : p.v;
    return p.u ? s + ' ' + p.u : s;
}
function dpFor(cat, v) {
    var a = Math.abs(v);
    switch (CAT_BASE[cat] || cat) {
        case 'pressureG': return a < 100 ? 1 : 0;
        case 'temperature': return 0;
        case 'percent': return 0;
        case 'volume': return a < 100 ? 1 : 0;
        case 'gasRate': case 'gasVolume': return a < 10 ? 2 : 1;
        case 'liquidRate': return 0;
        case 'velocity': return a < 10 ? 1 : 0;
        case 'gor': return 0;
        case 'length': case 'lengthSmall': return 1;
        case 'powerLarge': return 2;
        default: return a < 10 ? 2 : a < 100 ? 1 : 0;
    }
}
// the app's decimal mark (option "1,5"): then a comma and no groups of thousands, as everywhere in the app since 4.7. Text only, never read back
function decComma() { var F = G.WTS_numFormat; try { return !!(F && typeof F.decimalComma === 'function' && F.decimalComma()); } catch (e) { return false; } }
function numStr(v, dp, sep) {
    var s = v.toFixed(dp);
    if (s === '-0' || /^-0\.0*$/.test(s)) s = s.slice(1);
    if (decComma()) return s.replace('.', ',');
    if (!sep) return s;
    var p = s.split('.'), neg = p[0].charAt(0) === '-', i = neg ? p[0].slice(1) : p[0];
    i = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + i + (p.length > 1 ? '.' + p[1] : '');
}
// fmtParts(v, cat, dp?) → {v:string, u:string}  (§6.9)
function fmtParts(v, cat, dp) {
    if (!isNum(v)) return { v: '—', u: unitsConv(0, cat).unit };
    if (cat === 'pressureTank' && Math.abs(v) < 0.5) return { v: 'ATM', u: '' };
    var c = unitsConv(v, cat), val = c.value;
    if (!isNum(val)) return { v: '—', u: c.unit };
    var d = isNum(dp) ? dp : dpFor(cat, val);
    var base = CAT_BASE[cat] || cat;
    return { v: numStr(val, d, cat === 'gor' || (Math.abs(val) >= 1e4 && base !== 'pressureG' && base !== 'temperature')), u: c.unit };
}
function fmtU(v, cat, dp) { var p = fmtParts(v, cat, dp); return p.u ? p.v + ' ' + p.u : p.v; }
// ftIn(12.375) → "12′ 4-½″" (nearest quarter inch)
function ftIn(ft) {
    if (!isNum(ft)) return '—';
    var neg = ft < 0, q = Math.round(Math.abs(ft) * 48);
    var f = Math.floor(q / 48), r = q - f * 48, inch = Math.floor(r / 4), fr = r % 4;
    var F = ['', '¼', '½', '¾'][fr];
    var inStr = fr ? (inch ? inch + '-' + F : F) : String(inch);
    return (neg ? '-' : '') + f + '′ ' + inStr + '″';
}
// Calc-shaped nodes for host wtsDrawDiag (host nm names; Qmax in MSCF/D).
// flow (optional, default: the last flow handed to the sim) supplies th for
// nodes whose snapshot carries none (flare / surge / gauge — §3.3 defines no
// th there); the host's flow v1 nodes[i].th is pressure-dependent.
function liveNodes(st, flow) {
    var N = (st && st.nodes) || {}, I = (st && st.inputs) || {}, out = [];
    if (flow === undefined) flow = _lastFlowObj;
    var FN = (flow && Array.isArray(flow.nodes)) ? flow.nodes : [];
    for (var i = 0; i < NODE_KEYS.length; i++) {             // 11 nodes (the host diagram reads the first 8)
        var k = NODE_KEYS[i], n = N[k] || {}, fn = FN[i] || {};
        if (fn.id && fn.id !== k) { fn = {}; for (var j = 0; j < FN.length; j++) if (FN[j] && FN[j].id === k) { fn = FN[j]; break; } }
        var th = (Object.prototype.hasOwnProperty.call(n, 'th') && isNum(n.th)) ? n.th : num(fn.th, 32);
        var o = { nm: HOST_NM[i], P: num(n.P, i === 7 ? 0 : num(I.Psep, 0)), T: num(n.T, 60), th: th };
        if (k === 'choke') {
            o.regime = n.regime || 'No Flow'; o.bean = num(n.bean, num(I.bean, 0)); o.Pci = num(n.Pin, o.P);
            o.Qmax = num(n.QmaxMMscfd, 0) * 1000; o.flowLimited = !!n.flowLimited;
        } else if (k === 'heater') {
            o.duty = num(n.dutyMMBtuHr, 0); o.bypass = !!(n.bypass != null ? n.bypass : I.bypass);
        } else if (k === 'heaterChoke') {                     // v1.5.0 CK-102 (live 2D reads it at index 10 while it is in line)
            o.Pin = num(n.Pin, o.P); o.regime = typeof n.regime === 'string' ? n.regime : ''; o.bean = num(n.bean, 0);
            o.active = n.active === true; o.bypassed = n.bypassed === true; o.flowLimited = !!n.flowLimited;
        }
        out.push(o);
    }
    return out;
}
// Calc-shaped segments (live P/T/vel/vPct/vSt/hydR/dP).
function liveSegs(st) {
    var S = (st && st.segs) || [], out = [];
    for (var i = 0; i < 6; i++) {
        var s = S[i] || {}, T0 = num(s.T0, 60), Tout = num(s.Tout, T0), P0 = num(s.P0, 0);
        out.push({ nps: String(s.nps != null ? s.nps : SEG_DEF[i][0]), sch: String(s.sch != null ? s.sch : '40'),
            ID: num(s.ID, SEG_DEF[i][2]), L: num(s.L, 0), phase: s.phase || SEG_DEF[i][1], P0: P0, Pout: num(s.Pout, P0),
            T0: T0, Tout: Tout, vel: num(s.vel, 0), ve: num(s.ve, 100), vPct: num(s.vPct, 0),
            vSt: (s.vSt === 'EXCEED' || s.vSt === 'WARNING') ? s.vSt : 'OK', dP: num(s.dP, 0), dT: T0 - Tout, hydR: !!s.hydR });
    }
    return out;
}
function statusMap() {
    var W = G.WTS_3d;
    return (W && W.STATUS_MAP && typeof W.STATUS_MAP === 'object') ? W.STATUS_MAP : STATUS_MAP_LOCAL;
}
// statusOf(eqId, simAlarms) → 'alarm'|'warn'|'hyd'|'evt'|'ok' (precedence alarm > warn > hyd > evt > ok)
function statusOf(eqId, alarms) {
    var M = statusMap(), best = 'ok';
    if (!alarms || !alarms.length) return best;
    for (var i = 0; i < alarms.length; i++) {
        var a = alarms[i];
        if (!a || a.eq !== eqId) continue;
        var s = M[a.sev] || 'ok';
        if (ST_RANK[s] > ST_RANK[best]) best = s;
    }
    return best;
}
// Count of alarms that matter to the operator (D38): sev ≠ info, plus an active ESD_MANUAL.
function alarmCount(alarms) {
    var n = 0, worst = 0;
    for (var i = 0; alarms && i < alarms.length; i++) {
        var a = alarms[i];
        if (!a) continue;
        if (a.sev === 'info' && a.id !== 'ESD_MANUAL') continue;
        n++;
        var r = a.sev === 'info' ? 2.5 : (SEV_RANK[a.sev] || 0);   // ESD_MANUAL ranks like a warning (amber)
        if (r > worst) worst = r;
    }
    return { n: n, level: worst >= 4 ? 'alarm' : worst >= 2.5 ? 'warn' : worst >= 2 ? 'hyd' : 'ok' };
}
// alarmReduce(prevMap, simAlarms, tSim, ackIds) → map id → entry (pure; never mutates prevMap).
function alarmReduce(prevMap, simAlarms, tSim, ackIds) {
    prevMap = prevMap || {};
    var out = {}, seen = {}, id, e, a, i;
    for (i = 0; simAlarms && i < simAlarms.length; i++) {
        a = simAlarms[i];
        if (!a || !a.id || seen[a.id]) continue;
        seen[a.id] = 1;
        e = prevMap[a.id];
        var base = { id: a.id, sev: a.sev, tag: a.tag, eq: a.eq, msg: a.msg,
            value: isNum(a.value) ? a.value : null, limit: isNum(a.limit) ? a.limit : null, active: true };
        if (e && e.active) {
            base.tOn = e.tOn; base.acked = e.acked; base.state = e.state;
        } else {
            base.tOn = isNum(a.since) ? a.since : num(tSim, 0);
            base.acked = a.sev === 'info'; base.state = base.acked ? 'ACK' : 'UNACK';
        }
        out[a.id] = base;
    }
    for (id in prevMap) {
        if (!Object.prototype.hasOwnProperty.call(prevMap, id) || seen[id]) continue;
        e = prevMap[id];
        if (e.active) {
            if (e.acked) continue;                                   // cleared + acked → removed
            out[id] = copyEntry(e, { active: false, state: 'RTN' });
        } else if (e.state === 'RTN') out[id] = copyEntry(e, {});
    }
    for (i = 0; ackIds && i < ackIds.length; i++) {
        e = out[ackIds[i]];
        if (!e) continue;
        if (e.active) out[e.id] = copyEntry(e, { acked: true, state: 'ACK' });
        else delete out[e.id];
    }
    return out;
}
function copyEntry(e, over) {
    var o = {}, k;
    for (k in e) if (Object.prototype.hasOwnProperty.call(e, k)) o[k] = e[k];
    for (k in over) if (Object.prototype.hasOwnProperty.call(over, k)) o[k] = over[k];
    return o;
}
// pillPick(map) → entry | null (D38): UNACK active > RTN > active sev ≥ hyd; info never.
function pillPick(map) {
    var best = null, bestK = -1;
    for (var id in map) {
        if (!Object.prototype.hasOwnProperty.call(map, id)) continue;
        var e = map[id];
        if (!e || e.sev === 'info') continue;
        var tier = (e.active && e.state === 'UNACK') ? 3 : (!e.active && e.state === 'RTN') ? 2
            : (e.active && SEV_RANK[e.sev] >= 2) ? 1 : 0;
        if (!tier) continue;
        var k = tier * 1e12 + (SEV_RANK[e.sev] || 0) * 1e10 + clamp(num(e.tOn, 0), 0, 9e9);
        if (k > bestK) { bestK = k; best = e; }
    }
    return best;
}
function unackCount(map) {
    var n = 0;
    for (var id in map) if (Object.prototype.hasOwnProperty.call(map, id) && map[id].state === 'UNACK' && map[id].sev !== 'info') n++;
    return n;
}
// Operator-facing alarm text; rebuilt from {value, limit} in metric (§6.9).
function alarmText(a) {
    if (!a) return '';
    if (unitsSys() === 'metric' && isNum(a.value) && isNum(a.limit)) {
        var t = ALM_T[a.id];
        if (t) return t[0] + ' ' + fmtU(a.value, t[2]) + t[1] + fmtU(a.limit, t[2]) + (t[3] || '');
        if (/^HYD_/.test(a.id)) return (NAME[a.id.slice(4)] || a.tag || 'Node') + ': ' + fmtU(a.value, 'temperature') + ' below hydrate ' + fmtU(a.limit, 'temperature');
    }
    var m = String(a.msg || a.id || '');
    if (a.tag && m.indexOf(a.tag + ' ') === 0) m = m.slice(a.tag.length + 1);     // the tag is shown separately
    return m;
}
// review 4.1 (31 keeps the seg-5 label 'Sep→Flare' on the reused run): with V-101 bypassed to the surge tank or a production line
// the velocity alarm on that run is shown under the route it really carries
function sepRunAlias(st) {
    if (!rigOut(st, 'separator')) return '';
    var ru = st.rigup || {}, d = typeof ru.dest === 'string' ? ru.dest : sepByOf(st).dest;
    return d === 'surge' ? 'V-101 bypass→' + surgeRecv(st) : d === 'line' ? 'V-101 bypass→line' : '';
}
function almShow(a, st) {
    var al = a && /Sep→Flare/.test(String(a.tag || '') + String(a.msg || '')) ? sepRunAlias(st) : '';
    if (!al) return a;
    var o = {}; for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) o[k] = a[k];
    if (typeof o.tag === 'string') o.tag = o.tag.replace('Sep→Flare', al);
    if (typeof o.msg === 'string') o.msg = o.msg.replace(/Sep→Flare/g, al);
    return o;
}
function flowValid(f) {
    if (!f || typeof f !== 'object' || !f.inputs) return false;
    var I = f.inputs, k = ['Qg', 'Qo', 'Qw', 'SGg', 'API', 'Psep'];
    for (var i = 0; i < k.length; i++) if (!isNum(+I[k[i]]) || +I[k[i]] < 0) return false;
    return +I.Psep > 0;
}
function shortNum(x) { return isNum(+x) ? String(+(+x).toFixed(2)) : String(x); }
// Setpoint-change events for sim.logEvent (§6.5).
// rig (optional, review round 2 / [23]): the requested rig-up {surge, surge2, …} — names the tank that takes the stream with
// dest 'surge' (T-201; T-202 when T-201 is out and T-202 in; none → the engine falls back to the burner / flare line)
function surgeDestTxt(rig) {
    if (!rig || typeof rig !== 'object') return 'the surge tank';
    if (rig.surge !== false) return 'the surge tank T-201';
    return rig.surge2 === true ? 'the surge tank T-202 (T-201 out)' : 'the surge tank (none in the rig-up: burner / flare line)';
}
// review round 2 ([32]): why a V-101-out-to-the-tank run trips — the static SEPBY_SURGE_CAP warning (well gas above the receiving
// tank's back-pressure valve capacity at its PSHH), for the ESD banner and the trip toast; '' when it is not raised
// The over-capacity explanation belongs only to the trips it causes: the surge tanks' PSHH (PSHH-201 / PSHH-202). Any other trip
// (LSHH, PSHH-104, a fault, ...) is not explained by it, even while SEPBY_SURGE_CAP stands (it is static).
function capWhy(st, cause) {
    if (cause !== 'PSHH_SURGE' && cause !== 'PSHH_SURGE2') return '';
    var A = (st && st.alarms) || [];
    for (var i = 0; i < A.length; i++) {
        var a = A[i];
        if (a && a.id === 'SEPBY_SURGE_CAP' && a.state !== 'RTN' && isNum(a.value) && isNum(a.limit))
            return 'why: well gas ' + fmtU(a.value, 'gasRate') + ' is over the ' + (a.tag || 'PCV-201') + ' capacity ' + fmtU(a.limit, 'gasRate') + ' with V-101 out to the surge tank';
    }
    return '';
}
function inputsDiff(prev, next, rig) {
    var out = [];
    if (!prev || !next || !prev.inputs || !next.inputs) return out;
    var a = prev.inputs, b = next.inputs;
    if (+a.bean !== +b.bean) out.push(['Choke bean ' + shortNum(a.bean) + '→' + shortNum(b.bean) + '/64″', 'CK-101']);
    if (+a.Psep !== +b.Psep) { var pa = fmtParts(+a.Psep, 'pressureG'), pb = fmtParts(+b.Psep, 'pressureG'); out.push(['Separator SP ' + pa.v + '→' + pb.v + ' ' + pb.u, 'PCV-101']); }
    if (!!a.bypass !== !!b.bypass) out.push(['Heater bypass ' + (b.bypass ? 'ON' : 'OFF'), 'H-101']);
    if (+a.Qg !== +b.Qg || +a.Qo !== +b.Qo || +a.Qw !== +b.Qw) out.push(['Well rates updated', 'WH-101']);
    // v1.5.0 (docs/SIM-FOLLOWUP-PLAN.md §3.4): CK-102 bean / position (flow.ck2, or flow.sepBy.ck2) and the V-101-out destination
    // (flow.sim) — logged only when both flows carry the field (an old flow without it logs nothing)
    var ka = ck2Of(prev), kb = ck2Of(next);
    if (ka && kb && isNum(+ka.bean) && isNum(+kb.bean) && +ka.bean !== +kb.bean) out.push(['Heater choke bean ' + shortNum(ka.bean) + '→' + shortNum(kb.bean) + '/64″', 'CK-102']);
    if (ka && kb && typeof ka.pos === 'string' && typeof kb.pos === 'string' && ka.pos !== kb.pos) out.push(['CK-102 position ' + posTxt(ka.pos) + '→' + posTxt(kb.pos), 'CK-102']);
    var sa = prev.sim || {}, sb = next.sim || {};
    if (typeof sa.sepByDest === 'string' && typeof sb.sepByDest === 'string' && sa.sepByDest !== sb.sepByDest)
        out.push(['With V-101 out, well stream to ' + (sb.sepByDest === 'line' ? 'the production line' : sb.sepByDest === 'surge' ? surgeDestTxt(rig) : 'the burner / flare line'), 'V-101']);
    if (isNum(sa.sepByP_psig) && isNum(sb.sepByP_psig) && sa.sepByP_psig !== sb.sepByP_psig) {
        var la = fmtParts(sa.sepByP_psig, 'pressureG'), lb = fmtParts(sb.sepByP_psig, 'pressureG');
        out.push(['Production line pressure ' + la.v + '→' + lb.v + ' ' + lb.u, 'V-101']);
    }
    return out;
}
function ck2Of(f) {
    if (!f || typeof f !== 'object') return null;
    var b = f.ck2 && typeof f.ck2 === 'object' ? f.ck2 : (f.sepBy && typeof f.sepBy === 'object' && f.sepBy.ck2 && typeof f.sepBy.ck2 === 'object' ? f.sepBy.ck2 : null);
    return b;
}
function posTxt(p) { return p === 'midcoil' ? 'between the coil passes' : 'on the heater inlet'; }
// release 4.1 GOR split: GOR1 = separator gas (FE-101), GOR2 = tank gas (FT-201), Total = rates.gor_scf_stb; null while V-101 is
// out of the rig-up (no separator meters) or the engine has no such key
function gorOf(st, k) {
    var R = st && st.rates; if (!R || R.separated === false) return null;
    if (k === 'tot') return isNum(R.gorTot_scf_stb) ? R.gorTot_scf_stb : isNum(R.gor_scf_stb) ? R.gor_scf_stb : null;
    var v = R[k === 1 ? 'gor1_scf_stb' : 'gor2_scf_stb']; return isNum(v) ? v : null;
}
function gorTxt(v) { return isNum(v) ? fmtU(v, 'gor') : '—'; }
function lpOn(st) { return !!(st && st.lp && st.lp.on === true); }
// a snapshot with the LP flare line keys (an older engine has none: its rows stay hidden)
function lpHas(st) { return !!(st && st.lp && typeof st.lp === 'object'); }
var LP_METER_TXT = { usm: 'Insertion ultrasonic', thermal: 'Thermal dispersion', vortex: 'Vortex', orifice: 'Orifice run (DP)' };
function lpSrcTxt(lp) {
    var sr = (lp && lp.sources) || {}, f = function (v) { return fmtU(num(v, 0), 'gasRateSmall', 1); };
    return 'T-201 ' + f(sr.t201) + ' · T-202 ' + f(sr.t202) + ' · PSV ' + f(sr.psv);
}
// review 4.1: FT-201 reading (the meter's 10-min average, the GOR2 basis) and what flows now (PCV-201 / PCV-203 cycle shut)
function lpMeterTxt(st) { var R = (st && st.rates) || {}, l = (st && st.lp) || {}; return fmtU(isNum(R.lpGas_mscfd) ? R.lpGas_mscfd : l.meter_mscfd, 'gasRateSmall', 1); }
function lpNowTxt(st, full) {
    var l = st && st.lp; if (!l || l.on !== true) return null;
    var q = num(l.q_mscfd, 0), now = !(q > 0.05) ? 'no flow now (back-pressure valves shut)' : l.belowCut ? 'below the meter low-cut now (FT-201 reads 0)' : null;
    return full ? '10-min average' + (now ? ' · ' + now : ' · now ' + fmtU(q, 'gasRateSmall', 1)) : now;
}
// meter texts in the unit system: the low-cut with 2 decimals when small (0.03 m/s, not 0.0), the engine's ft/s turndown range converted
function lpCutTxt(v) { if (!isNum(v)) return '—'; var c = unitsConv(v, 'velocity').value; return fmtU(v, 'velocity', isNum(c) && Math.abs(c) < 0.095 ? 2 : 1); }
function lpTurndownTxt(t) {
    t = String(t == null ? '' : t);
    if (unitsConv(1, 'velocity').unit === 'ft/s') return t;
    return t.replace(/\(([\d.]+)\s*[–-]\s*([\d.]+) ft\/s\)/, function (m, a, b) {
        var p1 = fmtParts(+a, 'velocity', +a < 0.33 ? 2 : 1), p2 = fmtParts(+b, 'velocity', 0);
        return '(' + p1.v + '–' + p2.v + ' ' + p2.u + ')';
    });
}
// the 2D strip line "GOR1 sep n · GOR2 tank n · total n" (only while the LP line is in service)
function gorLine(st) {
    var g = function (k) { return fmtParts(gorOf(st, k), 'gor').v; };
    return 'GOR1 sep ' + g(1) + ' · GOR2 tank ' + g(2) + ' · total ' + g('tot') + ' ' + fmtParts(0, 'gor').u;
}
// HUD GOR sub-line (review 4.1, round 2): 'GOR1 sep n · GOR2 tank n' on its own line under the rates group
// (the headline GOR cell is the total), worded like the 2D strip line
function gorSub(st) {
    var g = function (k) {
        var v = gorOf(st, k); return isNum(v) ? fmtParts(v, 'gor').v : '—';
    };
    return 'GOR1 sep ' + g(1) + ' · GOR2 tank ' + g(2);
}
// Plain-JSON summary for WTS_state.sim (§6.12); deep-copied, never a live reference.
function summaryOf(st) {
    if (!st) return null;
    var C = st.cum || {}, R = st.rates || {}, B = (st.gauge && st.gauge.batches) || [], A = st.alarms || [];
    var ids = [];
    for (var i = 0; i < A.length; i++) if (A[i] && A[i].id) ids.push(A[i].id);
    return deepClone({
        elapsed_h: num(st.t, 0) / 3600, clock: st.clock || '', running: !!st.running, speed: num(st.speed, 10),
        cum: { oil_stb: num(C.oilIn_stb, 0), water_bbl: num(C.waterIn_bbl, 0), gas_mmscf: num(C.gasIn_mmscf, 0),
            flared_mmscf: num(C.flare_mmscf, 0) },
        rates: { gas_mmscfd: num(R.gas_mmscfd, 0), oil_stbd: num(R.oilMeter_stbd, num(R.oil_stbd, 0)),
            water_bpd: num(R.waterMeter_bpd, num(R.water_bpd, 0)),
            gor: isNum(R.gor_scf_stb) ? R.gor_scf_stb : null, bsw_pct: isNum(R.bsw_pct) ? R.bsw_pct : null,
            // release 4.1 (appended): GOR1 separator, GOR2 tank (FT-201), total; tank gas on the LP flare line
            gor1: isNum(R.gor1_scf_stb) ? R.gor1_scf_stb : null, gor2: isNum(R.gor2_scf_stb) ? R.gor2_scf_stb : null,
            gorTot: isNum(R.gorTot_scf_stb) ? R.gorTot_scf_stb : null, lpGas_mscfd: isNum(R.lpGas_mscfd) ? R.lpGas_mscfd : null },
        shrink_pct: isNum(R.shrink_pct) ? R.shrink_pct : null,
        batches: B.slice(Math.max(0, B.length - 10)),
        // 4.8 (appended): running batch meter factor and time-weighted batch rate over every non-cushion batch since the reset
        designVsLive: (function (dv) { return dv ? { basis: dv.basis, rows: dv.rows.map(function (r) { return { k: r.k, design: r.design, live: r.live, d: r.d }; }) } : null; })(designVsLive(st, _sim, designOf())),
        meterFactor: (function (m) { return m ? { n: m.n, factor: isNum(m.factor) ? m.factor : null, twaRate_stbd: isNum(m.twaRate_stbd) ? m.twaRate_stbd : null,
            tankOil_stb: num(m.tankOil_stb, 0), meterOil_stb: num(m.meterOil_stb, 0) } : null; })(mfOf(st)),
        alarms: ids,
        rigup: st.rigup ? { full: !!st.rigup.full, sig: String(st.rigup.sig || ''), notes: (st.rigup.notes || []).slice(),
            out: rigItems().filter(function (it) { return !it.optional && st.rigup[it.key] === false; }).map(function (it) { return it.tag; }),
            extras: rigItems().filter(function (it) { return it.optional && st.rigup[it.key] === true; }).map(function (it) { return it.key; }) } : null,
        // v3.3.1 optional equipment (null while out of the rig-up)
        desander: rigIn(st, 'desander') && st.desander ? (function (d) { var sd = d.sand || {}, dm = d.dump || {}, sc = (st.sand && st.sand.cum) || {};
            return { acc_frac: num(sd.acc_frac, 0), capt_lb: num(sc.capt_lb, 0), dumps: num(dm.count, 0), toChoke_lbd: num(st.sand && st.sand.toChoke_lbd, 0) }; })(st.desander) : null,
        surge2: rigIn(st, 'surge2') && st.surge2 ? { frac: num(st.surge2.frac, 0), P: num(st.surge2.P, 0) } : null
    });
}
function bpOf(w) { return w >= 1000 ? 'lg' : w >= 768 ? 'md' : 'sm'; }
function fmtClockLocal(t) {
    t = Math.max(0, Math.floor(num(t, 0)));
    var h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60;
    var p = function (x) { return (x < 10 ? '0' : '') + x; };
    if (h >= 100) return Math.floor(h / 24) + 'd ' + p(h % 24) + ':' + p(m) + ':' + p(s);
    return p(h) + ':' + p(m) + ':' + p(s);
}
function pctStr(f) { return isNum(f) ? Math.round(f * 100) + '%' : '—'; }
function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function oilCss(api) {
    var W = G.WTS_3d;
    if (W && typeof W.oilColor === 'function') { try { var c = W.oilColor(api); if (c && c.css) return c.css; } catch (e) {} }
    var t = clamp((num(api, 35) - 10) / 40, 0, 1);
    var r = Math.round(120 + 110 * t), g = Math.round(62 + 110 * t), b = Math.round(20 + 40 * t);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
}
function palCol(key) {
    var W = G.WTS_3d, P = W && W.palette;
    if (P && typeof P === 'object') {
        var cands = { gas: ['gas', 'gasCap', 'gasBody'], water: ['water', 'waterBody', 'waterSurface'],
            emulsion: ['emulsion', 'emulsionBand'], sand: ['sand', 'sandBody'] }[key] || [key];
        for (var i = 0; i < cands.length; i++) if (typeof P[cands[i]] === 'string' && /^#/.test(P[cands[i]])) return P[cands[i]];
    }
    return DEF_COL[key];
}
// Minimal schema-shaped snapshot (tests / no-sim previews only).
function miniSnapshot() {
    return { v: 1, t: 0, clock: '00:00:00', speed: 10, running: true, inputs: { Psep: 150, bean: 32, Qg: 10, Qo: 1000, Qw: 200, API: 35 },
        nodes: { wellhead: { P: 3000, T: 180, th: 75 }, esd: { P: 2999.8, T: 180, th: 75 },
            choke: { P: 157.7, Pin: 2999.3, T: 68.7, th: 36.6, regime: 'Critical', bean: 32, flowLimited: false, QmaxMMscfd: 10.71 },
            heater: { P: 151, T: 150, th: 36, bypass: false, dutyMMBtuHr: 2.1, firing: 1 }, separator: { P: 150, T: 150, th: 36 },
            flare: { P: 5, T: 150, qMMscfd: 10 }, surge: { P: 25, T: 150 }, gauge: { P: 0, T: 150 } },
        segs: [{ vel: 8 }, { vel: 8 }, { vel: 48.7 }, { vel: 59.3 }, { vel: 59.2 }, { vel: 1.5 }], alarms: [] };
}

// ═══════════════════════════════════════════════════════════════════
// §C CSS (#wtsl-css, injected once)
// ═══════════════════════════════════════════════════════════════════
var CSS = [
'.wtsl-card.wtsl-card--live{padding:0!important;overflow:hidden}',
'.wtsl-viz{--hmi-ok:var(--green,#3fb950);--hmi-warn:var(--yellow,#d29922);--hmi-alarm:var(--red,#f85149);--hmi-hyd:var(--blue,#58a6ff);',
' --hmi-evt:var(--purple,#bc8cff);--hmi-sel:var(--accent,#f0883e);--hmi-neutral:rgba(139,148,158,.55);',
' --hmi-glass:rgba(13,17,23,.72);--hmi-glass-strong:rgba(13,17,23,.86);--hmi-solid:rgba(13,17,23,.9);--hmi-line:rgba(48,54,61,.9);',
' --hmi-mono:ui-monospace,"SF Mono",SFMono-Regular,Menlo,Consolas,monospace;position:relative;display:flex;flex-direction:column;',
' background:#05080d;border-radius:8px;overflow:hidden;color:#e6edf3;font:12px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
' -webkit-tap-highlight-color:transparent;isolation:isolate;box-sizing:border-box}',
'.wtsl-viz *,.wtsl-viz *::before,.wtsl-viz *::after{box-sizing:border-box}',
'.wtsl-viz [hidden]{display:none!important}',
'.wtsl-viz button{min-height:0;margin:0;font:inherit;color:inherit;-webkit-appearance:none;appearance:none}',
'.wtsl-tb button,.wtsl-alarm button,.wtsl-hud button,.wtsl-icard button,.wtsl-drawer button,.wtsl-menu button,.wtsl-pop button,.wtsl-notice button,.wtsl-toasts button,.wtsl-loading button{position:relative}',
'.wtsl-viz[data-bp=lg]{height:clamp(420px,62vh,700px)}',
'.wtsl-viz[data-bp=md]{height:clamp(380px,58vh,560px)}',
'.wtsl-stage{position:relative;min-height:0;overflow:hidden;flex:1 1 0}',
'.wtsl-viz[data-bp=sm] .wtsl-stage{flex:none;height:clamp(320px,58vh,480px)}',
'.wtsl-view3d{position:absolute;inset:0;touch-action:pan-y}',
'.wtsl-viz[data-mode="2d"] .wtsl-view3d{display:none}',
'.wtsl-viz[data-mode="3d"] .wtsl-view2d{display:none}',
'.wtsl-viz.loading3d.back2d .wtsl-view2d{display:flex!important;position:absolute;inset:0;align-items:center;justify-content:center;opacity:.3;pointer-events:none;padding:0 12px}',
'.wtsl-viz[data-mode="2d"] .wtsl-stage{display:flex;flex-direction:column;justify-content:center;gap:6px;padding:4px 8px}',
'.wtsl-sheet{position:absolute;inset:0;display:none}.wtsl-viz[data-sheet] .wtsl-sheet{display:block}',
'.wtsl-view2d{position:relative;flex:none;min-width:0}',
'.wtsl-view2d canvas{display:block;cursor:default}',
'.wtsl-viz[data-bp=sm] .wtsl-view2d{overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch}',
'.wtsl-viz[data-bp=sm] .wtsl-view2d canvas{width:900px!important;max-width:none}',
'.wtsl-viz[data-bp=sm][data-mode="2d"] .wtsl-stage::after{content:"";position:absolute;right:0;top:0;bottom:0;width:26px;background:linear-gradient(90deg,rgba(5,8,13,0),rgba(5,8,13,.92));pointer-events:none;z-index:3}',
/* toolbar */
'.wtsl-tb{z-index:10;display:flex;align-items:center;gap:6px;row-gap:4px;flex-wrap:wrap;min-height:40px;padding:3px 5px;border-radius:10px;background:var(--hmi-glass-strong);border:1px solid var(--hmi-line);box-shadow:0 6px 22px rgba(0,0,0,.35);min-width:0;overflow:hidden;flex:none}',
'.wtsl-viz[data-mode="3d"]:not([data-bp=sm]) .wtsl-tb{position:absolute;top:10px;left:10px;right:10px}',
'.wtsl-viz[data-mode="2d"] .wtsl-tb,.wtsl-viz[data-bp=sm] .wtsl-tb{margin:8px 8px 0}',
'.wtsl-sep{width:1px;height:20px;background:var(--hmi-line);flex:none}',
'.wtsl-sp{flex:1 1 auto;min-width:0}',
'.wtsl-b{height:32px;min-width:32px;padding:0 9px;border-radius:6px;background:rgba(22,27,34,.9);border:1px solid #30363d;color:#e6edf3;font-size:12px;',
' display:inline-flex;align-items:center;justify-content:center;gap:5px;cursor:pointer;white-space:nowrap;flex:none;transition:border-color .12s,background .12s}',
'.wtsl-b:hover{border-color:#484f58;background:rgba(33,38,45,.95)}',
'.wtsl-b.on{border-color:var(--hmi-sel);color:var(--hmi-sel);background:rgba(240,136,62,.16)}',
'.wtsl-b:focus-visible,.wtsl-mi:focus-visible,.wtsl-tile:focus-visible,.wtsl-hgb:focus-visible{outline:2px solid var(--hmi-sel);outline-offset:2px}',
'.wtsl-b:disabled{opacity:.42;cursor:not-allowed}',
'.wtsl-b svg{width:16px;height:16px;flex:none}',
'.wtsl-b .wtsl-caret{width:9px;height:9px;opacity:.7}',
'.wtsl-b.ic{padding:0;width:32px}',
'.wtsl-b small{font-size:10px;color:#8b949e}',
'.wtsl-b.on small{color:inherit}',
'.wtsl-esd{border-color:rgba(248,81,73,.7);color:#ff7b72;font-weight:700;letter-spacing:.4px}',
'.wtsl-esd:hover{background:rgba(248,81,73,.14);border-color:#f85149}',
'.wtsl-esd.rst{border-color:rgba(210,153,34,.8);color:#e3b341}',
'.wtsl-segc{display:inline-flex;height:32px;width:76px;border:1px solid #30363d;border-radius:6px;overflow:hidden;flex:none}',
'.wtsl-segc button{flex:1 1 0;border:0;background:rgba(22,27,34,.9);color:#8b949e;font-weight:700;font-size:11.5px;cursor:pointer}',
'.wtsl-segc button.on{background:var(--hmi-sel);color:#fff}',
'.wtsl-segc button:disabled{opacity:.4;cursor:not-allowed}',
'.wtsl-segc button:focus-visible{outline:2px solid #fff;outline-offset:-2px}',
'.wtsl-speeds{display:inline-flex;gap:2px;flex:none}',
'.wtsl-speeds .wtsl-b{height:28px;min-width:0;padding:0 7px;font:600 11px/1 var(--hmi-mono)}',
'.wtsl-speedchip{font:600 11px/1 var(--hmi-mono)!important}',
'.wtsl-lag{color:#d29922!important}',
'.wtsl-badge{display:inline-block;min-width:16px;height:16px;padding:0 4px;border-radius:8px;font:700 10px/16px system-ui,sans-serif;text-align:center;color:#fff;background:#f85149}',
'.wtsl-badge[data-l=warn]{background:#9e6a03}.wtsl-badge[data-l=hyd]{background:#1f6feb}',
'.wtsl-brand{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 9px 0 8px;border-radius:12px;background:rgba(63,185,80,.08);border:1px solid rgba(63,185,80,.32);',
' font:700 10.5px/1 system-ui,sans-serif;letter-spacing:1px;color:#e6edf3;flex:none;white-space:nowrap}',
'.wtsl-dot{width:7px;height:7px;border-radius:50%;background:#3fb950;box-shadow:0 0 6px rgba(63,185,80,.8)}',
'.wtsl-brand[data-s=run] .wtsl-dot{animation:wtsl-pulse 2s ease-in-out infinite}',
'.wtsl-brand[data-s=paused]{background:rgba(139,148,158,.08);border-color:rgba(139,148,158,.3)}.wtsl-brand[data-s=paused] .wtsl-dot{background:#6e7681;box-shadow:none}',
'.wtsl-brand[data-s=trip]{background:rgba(248,81,73,.12);border-color:rgba(248,81,73,.5)}.wtsl-brand[data-s=trip] .wtsl-dot{background:#f85149;box-shadow:0 0 6px #f85149}',
'.wtsl-brand[data-s=manual]{background:rgba(210,153,34,.12);border-color:rgba(210,153,34,.5)}.wtsl-brand[data-s=manual] .wtsl-dot{background:#d29922;box-shadow:0 0 6px #d29922}',
'.wtsl-only-sm{display:none!important}',
'.wtsl-viz[data-bp=sm] .wtsl-only-sm{display:inline-flex!important}',
'.wtsl-viz[data-bp=sm] .wtsl-hide-sm{display:none!important}',
'.wtsl-viz[data-bp=md] .wtsl-hide-md{display:none!important}',
'.wtsl-viz[data-bp=md] .wtsl-txt-md,.wtsl-viz[data-tight] .wtsl-txt-md{display:none}',      // data-tight and data-short: fitBar()
'.wtsl-viz[data-tight="2"] .wtsl-brand{display:none}',
'.wtsl-viz[data-short] :is([data-act=viewmenu],.wtsl-maxb) .wtsl-txt-md,.wtsl-viz[data-short] .wtsl-tb .wtsl-cap.wtsl-sep{display:none}',
// v3.3.4 review: the Rig-up button keeps its text at md (the icon alone reads as a chart control); at sm the button is hidden and
// the More menu carries Rig-up

'.wtsl-viz[data-bp=lg] .wtsl-only-mdsm,.wtsl-viz[data-bp=lg] .wtsl-speedchip{display:none!important}',
'.wtsl-viz:not([data-bp=lg]) .wtsl-speeds{display:none}',
'.wtsl-tb .wtsl-nocap{display:none!important}',
/* menus, popovers */
'.wtsl-menu,.wtsl-pop{position:absolute;z-index:20;min-width:196px;max-width:calc(100% - 16px);max-height:calc(100% - 16px);overflow:auto;padding:5px;border-radius:9px;',
' background:var(--hmi-solid);border:1px solid var(--hmi-line);box-shadow:0 14px 34px rgba(0,0,0,.55);animation:wtsl-in .14s ease-out}',
'.wtsl-mi{display:flex;width:100%;height:32px;align-items:center;gap:8px;padding:0 10px;border:0;border-radius:6px;background:none;color:#e6edf3;text-align:left;cursor:pointer;font-size:12.5px}',
'.wtsl-mi:hover{background:rgba(240,136,62,.13)}',
'.wtsl-mi .ck{width:14px;height:14px;flex:none;color:var(--hmi-sel)}',
'.wtsl-mi .ck svg{width:14px;height:14px}',
'.wtsl-mi .k{margin-left:auto;padding-left:14px;color:#6e7681;font:600 10.5px/1 var(--hmi-mono)}',
'.wtsl-mi.dng{color:#ff7b72}',
'.wtsl-mh{font:700 9.5px/1 system-ui,sans-serif;letter-spacing:.8px;text-transform:uppercase;color:#6e7681;padding:9px 10px 5px}',
// toolbar Rig-up menu rows (tag · name / status · switch); a disabled row (locked item, refused or not allowed) shows its reason
'.wtsl-menu--rig{min-width:300px}',
'.wtsl-mi.wtsl-mrig{height:auto;min-height:40px;padding:5px 10px;gap:10px}',
'.wtsl-mrig .tg{flex:none;width:58px;font:700 11px/1.2 var(--hmi-mono);color:#e6edf3}',
'.wtsl-mrig .nm{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;line-height:1.25}',
'.wtsl-mrig .nm em{font-style:normal;font-size:9.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:#d29922;margin-left:4px}',
'.wtsl-mrig .nm small{font-size:10.5px;color:#8b949e;white-space:normal}',
'.wtsl-msw{position:relative;flex:none;box-sizing:border-box;width:34px;height:20px;border-radius:10px;border:1px solid #30363d;background:#0d1117}',
'.wtsl-msw i{position:absolute;top:50%;left:2px;width:14px;height:14px;margin-top:-7px;border-radius:50%;background:#6e7681}',
'.wtsl-mrig[aria-checked=true] .wtsl-msw{background:rgba(63,185,80,.22);border-color:#3fb950}',
'.wtsl-mrig[aria-checked=true] .wtsl-msw i{left:16px;background:#3fb950}',
'.wtsl-mi:disabled{cursor:not-allowed;opacity:.62}',
'.wtsl-mi:disabled:hover{background:none}',
'.wtsl-conf{padding:10px 10px 6px;font-size:12.5px;max-width:280px}',
'.wtsl-conf p{margin:0 0 9px;color:#e6edf3}.wtsl-conf .sub{color:#8b949e;font-size:11.5px;margin-top:-5px}',
'.wtsl-conf .row{display:flex;gap:6px;justify-content:flex-end}',
'.wtsl-b.pri{background:#da3633;border-color:#f85149;color:#fff;font-weight:600}',
'.wtsl-b.pri:hover{background:#f85149}',
'.wtsl-b.acc{background:rgba(240,136,62,.9);border-color:#f0883e;color:#fff;font-weight:600}',
/* alarm pill / banner */
'.wtsl-alarm{z-index:10;display:flex;align-items:center;gap:8px;height:30px;padding:0 5px 0 12px;border-radius:15px;max-width:min(640px,calc(100% - 20px));',
' font-size:12px;cursor:pointer;border:1px solid transparent;white-space:nowrap;background:var(--hmi-solid);align-self:center;flex:none}',
'.wtsl-viz[data-mode="3d"]:not([data-bp=sm]) .wtsl-alarm{position:absolute;top:calc(58px + var(--tbx,0px));left:50%;transform:translateX(-50%)}',
'.wtsl-viz[data-mode="2d"] .wtsl-alarm,.wtsl-viz[data-bp=sm] .wtsl-alarm{margin:6px 8px 0}',
'.wtsl-alarm .g{font-size:13px}.wtsl-alarm .eq{font-weight:700;letter-spacing:.5px}.wtsl-alarm .tg{font:600 11px/1 var(--hmi-mono);opacity:.9}',
'.wtsl-alarm .msg{overflow:hidden;text-overflow:ellipsis;min-width:0;color:#e6edf3}',
'.wtsl-alarm .more{font:700 10.5px/1 var(--hmi-mono);opacity:.85}',
'.wtsl-alarm .rtn{font:700 9.5px/1 system-ui;letter-spacing:.6px;padding:3px 5px;border-radius:4px;background:rgba(139,148,158,.25);color:#e6edf3}',
'.wtsl-alarm .wtsl-b{height:22px;padding:0 8px;font-size:11px;border-radius:11px}',
'.wtsl-alarm[data-sev=alarm]{background:rgba(58,17,19,.92);border-color:rgba(248,81,73,.6);color:#ff7b72}',
'.wtsl-alarm[data-sev=warn]{background:rgba(52,39,8,.92);border-color:rgba(210,153,34,.6);color:#e3b341}',
'.wtsl-alarm[data-sev=hyd]{background:rgba(12,33,60,.92);border-color:rgba(88,166,255,.55);color:#79c0ff}',
'.wtsl-alarm.unack{animation:wtsl-flash 1s steps(1,end) infinite}',
'.wtsl-alarm.isrtn{opacity:.55}',
'.wtsl-alarm.banner{height:auto;min-height:32px;padding:5px 5px 5px 12px;border-radius:9px;white-space:normal;cursor:default;animation:none;opacity:1}',
'.wtsl-alarm.banner .msg{white-space:nowrap}.wtsl-alarm.banner .msg small{font-size:11px;font-weight:500;opacity:.9}',
'.wtsl-alarm.banner.trip{background:rgba(70,16,18,.95);border-color:#f85149;color:#ffa198;box-shadow:0 0 22px rgba(248,81,73,.35)}',
'.wtsl-alarm.banner.manual{background:rgba(58,43,6,.95);border-color:#d29922;color:#e3b341}',
'.wtsl-alarm.banner b{letter-spacing:.6px}',
'.wtsl-alarm.banner .wtsl-b{height:24px;border-radius:6px}',
/* drawer */
'.wtsl-drawer{position:absolute;z-index:20;left:50%;transform:translateX(-50%);top:8px;width:min(460px,calc(100% - 20px));max-height:calc(100% - 16px);',
' display:flex;flex-direction:column;border-radius:10px;background:var(--hmi-glass-strong);background:rgba(13,17,23,.95);border:1px solid var(--hmi-line);box-shadow:0 14px 36px rgba(0,0,0,.55)}',
'.wtsl-viz[data-mode="3d"]:not([data-bp=sm]) .wtsl-drawer{top:calc(96px + var(--tbx,0px));max-height:calc(100% - 182px - var(--tbx,0px))}',
'.wtsl-dtabs{display:flex;gap:4px;padding:6px 6px 0;border-bottom:1px solid var(--hmi-line)}',
'.wtsl-dtabs button{height:30px;padding:0 12px;border:0;border-bottom:2px solid transparent;background:none;color:#8b949e;cursor:pointer;font-weight:600}',
'.wtsl-dtabs button.on{color:#e6edf3;border-bottom-color:var(--hmi-sel)}',
'.wtsl-dbody{overflow:auto;padding:4px 6px;min-height:60px;flex:1 1 auto}',
'.wtsl-row{display:grid;grid-template-columns:auto 58px 70px 1fr auto;gap:8px;align-items:center;padding:6px 6px;border-radius:6px;cursor:pointer;font-size:12px}',
'.wtsl-row:hover{background:rgba(240,136,62,.08)}',
'.wtsl-row .t{font:11px/1 var(--hmi-mono);color:#8b949e}.wtsl-row .tg{font:600 11px/1 var(--hmi-mono)}',
'.wtsl-row .m{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wtsl-row .s{font:700 9.5px/1 system-ui;letter-spacing:.5px;color:#8b949e}',
'.wtsl-row .wtsl-b{height:22px;padding:0 8px;font-size:11px}',
'.wtsl-sev{display:inline-block;min-width:44px;padding:3px 5px;border-radius:4px;font:700 9px/1 system-ui;letter-spacing:.6px;text-align:center;text-transform:uppercase}',
'.wtsl-sev[data-s=trip],.wtsl-sev[data-s=alarm]{background:rgba(248,81,73,.2);color:#ff7b72}',
'.wtsl-sev[data-s=warn]{background:rgba(210,153,34,.2);color:#e3b341}.wtsl-sev[data-s=hyd]{background:rgba(88,166,255,.18);color:#79c0ff}',
'.wtsl-sev[data-s=info],.wtsl-sev[data-s=event],.wtsl-sev[data-s=evt]{background:rgba(188,140,255,.16);color:#d2a8ff}',
'.wtsl-row.unack .m{font-weight:700}.wtsl-row.rtn{opacity:.6}',
'.wtsl-ev{display:grid;grid-template-columns:62px 58px 1fr;gap:8px;padding:4px 6px;font-size:11.5px;border-bottom:1px solid rgba(48,54,61,.45)}',
'.wtsl-ev .t{font:11px/1.3 var(--hmi-mono);color:#8b949e}.wtsl-ev .ty{font:700 9px/1.4 system-ui;letter-spacing:.5px;text-transform:uppercase;color:#6e7681}',
'.wtsl-dh{font:700 9.5px/1 system-ui;letter-spacing:.8px;text-transform:uppercase;color:#6e7681;padding:10px 6px 4px}',
'.wtsl-dw{padding:4px 6px;font-size:11.5px;color:#c9d1d9}',
'.wtsl-empty{padding:14px 8px;color:#6e7681;font-size:12px;text-align:center}',
'.wtsl-dfoot{display:flex;gap:6px;justify-content:flex-end;padding:6px;border-top:1px solid var(--hmi-line)}',
/* HUD */
'.wtsl-hud{z-index:10;flex:none;height:56px;border-radius:10px;background:var(--hmi-glass-strong);border:1px solid var(--hmi-line);box-shadow:0 6px 22px rgba(0,0,0,.35);overflow:hidden}',
'.wtsl-viz[data-mode="3d"]:not([data-bp=sm]) .wtsl-hud{position:absolute;left:10px;right:10px;bottom:10px}',
'.wtsl-viz[data-mode="2d"] .wtsl-hud,.wtsl-viz[data-bp=sm] .wtsl-hud{margin:0 8px 8px}',
// review round 2 (4.1): a group never gets narrower than its values (minmax(min-content, …)) and the rates group has
// the larger share, so the headline rates are whole at 1366 / 1440 / 1600 px
'.wtsl-hgrid{display:grid;grid-template-columns:minmax(150px,176px) minmax(min-content,1.2fr) minmax(min-content,1.55fr) minmax(min-content,.85fr) minmax(158px,172px);height:100%}',
'.wtsl-viz[data-bp=md] .wtsl-hgrid{grid-template-columns:150px minmax(min-content,1.35fr) minmax(min-content,1fr) 158px}',
'.wtsl-viz[data-bp=md] .g-cum,.wtsl-viz[data-bp=md] .h-bsw,.wtsl-viz[data-bp=md] .h-gor,.wtsl-viz[data-bp=md] .wtsl-hsub{display:none}',
'.wtsl-viz:not([data-bp=lg])[data-tight] .wtsl-tb{gap:3px}.wtsl-viz:not([data-bp=lg])[data-tight] .wtsl-tb .wtsl-b:not(.ic){padding:0 6px}',
'.wtsl-viz[data-bp=sm][data-tight] .wtsl-tb{gap:2px}.wtsl-viz[data-bp=sm][data-tight] .wtsl-tb .wtsl-b:not(.ic){padding:0 4px}.wtsl-viz[data-bp=sm][data-tight] .wtsl-tb .wtsl-badge{position:absolute;top:1px;right:1px;min-width:14px;height:14px;padding:0 3px;font-size:9px;line-height:14px}',
'.wtsl-viz[data-bp=md] .wtsl-tb{gap:4px}.wtsl-viz[data-bp=md] .wtsl-sep,.wtsl-viz[data-bp=md] [data-act=labels] small{display:none}',
'.wtsl-hg{padding:5px 10px;border-left:1px solid var(--hmi-line);min-width:0;display:flex;flex-direction:column;justify-content:center;gap:1px;overflow:hidden}',
'.wtsl-hg:first-child{border-left:0}',
'.wtsl-hgb{cursor:pointer}.wtsl-hgb:hover{background:rgba(127,127,127,.08)}',   // 4.8: pressure / rate groups open their pop-up (Design vs live) at md / lg
'.wtsl-hl{font:600 9px/1.15 system-ui,sans-serif;letter-spacing:.5px;text-transform:uppercase;color:#6e7681;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'.wtsl-hl i{font-style:normal;font-size:8.5px;letter-spacing:0;text-transform:none;color:#565d66;margin-left:3px}',
'.wtsl-hv{font:600 15px/1.2 var(--hmi-mono);font-variant-numeric:tabular-nums;color:#e6edf3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'.wtsl-hv.p{color:#f0883e}',
'.wtsl-hu{font:500 10px/1 system-ui,sans-serif;color:#6e7681;margin-left:2px}',
'.wtsl-ha{font-size:9px;color:#8b949e;margin-left:2px;display:inline-block;width:8px}',
'.wtsl-hrow{display:flex;gap:8px;min-width:0}',
// a cell is as wide as its value at least (the label and the arrow do not widen it; the label is cut first)
'.wtsl-hi{display:flex;flex-direction:column;flex:1 1 auto}.wtsl-hsep{flex:1.4 1 auto}.wtsl-hi>.wtsl-hl{width:0;min-width:100%}',
// review round 2: the GOR split is one line under the whole rates group (not inside the GOR cell, where it squeezed the rates)
'.wtsl-hsub{font:9px/1.1 var(--hmi-mono);color:#8b949e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:0;min-width:100%}',
'.wtsl-clock{font:600 18px/1.1 var(--hmi-mono);font-variant-numeric:tabular-nums;letter-spacing:.3px;white-space:nowrap}',
'.wtsl-clock small{font-size:11px;color:#6e7681;margin-right:3px}',
'.wtsl-hst{display:flex;align-items:center;gap:7px;margin-top:2px}',
'.wtsl-hst .wtsl-b{height:20px;padding:0 6px;font:600 10.5px/1 var(--hmi-mono)}',
'.wtsl-state{font:700 9.5px/1 system-ui,sans-serif;letter-spacing:.8px;display:inline-flex;align-items:center;gap:5px;color:#3fb950;white-space:nowrap}',
'.wtsl-state::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}',
'.wtsl-state[data-s=run]::before{animation:wtsl-pulse 2s ease-in-out infinite}',
'.wtsl-state[data-s=paused]{color:#6e7681}.wtsl-state[data-s=trip]{color:#f85149}.wtsl-state[data-s=manual]{color:#d29922}',
'.wtsl-sepbar{position:relative;width:100%;max-width:120px;height:6px;margin-top:2px;border-radius:3px;background:#21262d;overflow:visible}',
'.wtsl-sepbar .band{position:absolute;top:0;bottom:0;background:rgba(63,185,80,.45);border-radius:2px}',
'.wtsl-sepbar .tk{position:absolute;top:-2px;width:2px;height:10px;border-radius:1px}',
'.wtsl-sepbar .mk{position:absolute;top:-3px;width:3px;height:12px;border-radius:1px;background:#fff;box-shadow:0 0 4px rgba(255,255,255,.6);margin-left:-1px}',
'.wtsl-tl{font:500 11px/1.28 var(--hmi-mono);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#c9d1d9}',
'.wtsl-tl.u2{font-size:10.5px}',   // final pass: the T-201 + T-202 line fits the 1280 px tank cell
'.wtsl-tl b{color:#e6edf3;font-weight:600}.wtsl-tl .a{color:var(--hmi-sel)}.wtsl-tl .x{color:#3fb950;margin-left:1px}',
'.wtsl-tl.al{color:#6e7681}.wtsl-tl.al[data-l=alarm]{color:#ff7b72}.wtsl-tl.al[data-l=warn]{color:#e3b341}.wtsl-tl.al[data-l=hyd]{color:#79c0ff}',
'.wtsl-tiles{display:none;grid-template-columns:repeat(3,1fr);grid-template-rows:64px 64px;height:128px}',
'.wtsl-viz[data-bp=sm] .wtsl-hud{height:128px}',
'.wtsl-viz[data-bp=sm] .wtsl-hgrid{display:none}.wtsl-viz[data-bp=sm] .wtsl-tiles{display:grid}',
'.wtsl-tile{padding:7px 9px;border-left:1px solid var(--hmi-line);border-top:1px solid var(--hmi-line);min-width:0;overflow:hidden;cursor:pointer;display:flex;flex-direction:column;justify-content:center;gap:1px}',
'.wtsl-tile:nth-child(3n+1){border-left:0}.wtsl-tile:nth-child(-n+3){border-top:0}',
'.wtsl-tile .v{font:600 13px/1.25 var(--hmi-mono);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'.wtsl-tile .v2{font:500 10px/1.25 var(--hmi-mono);color:#8b949e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'.wtsl-pop{padding:8px 10px;min-width:220px}',
'.wtsl-pop .r{display:flex;justify-content:space-between;gap:14px;padding:3px 0;font-size:12px}.wtsl-pop .r span:first-child{color:#8b949e}',
'.wtsl-pop .r span:last-child{font:600 12px/1.3 var(--hmi-mono)}',
'.wtsl-dvl td:not(:first-child),.wtsl-dvl th{text-align:right;font:600 11px/1.3 var(--hmi-mono)}.wtsl-dvl-n{font-size:10px;color:#8b949e;margin-top:4px;max-width:320px}',
/* stage overlays */
'.wtsl-paused{position:absolute;z-index:10;left:10px;top:8px;padding:5px 9px;border-radius:5px;background:rgba(13,17,23,.88);border:1px solid #30363d;',
' font:700 10px/1 system-ui,sans-serif;letter-spacing:1.6px;color:#8b949e;pointer-events:none}',
'.wtsl-viz[data-mode="3d"]:not([data-bp=sm]) .wtsl-paused{top:calc(60px + var(--tbx,0px))}',
'.wtsl-loading{position:absolute;inset:0;z-index:25;display:flex;align-items:center;justify-content:center;transition:opacity .5s ease}',
'.wtsl-loading.out{opacity:0;pointer-events:none}',
'.wtsl-viz[data-sheet] .wtsl-loading{display:none}',   // 3D goes on loading behind a new 2D picture
'.wtsl-lcard{width:240px;padding:16px 16px 12px;border-radius:12px;background:var(--hmi-solid);border:1px solid var(--hmi-line);text-align:center;box-shadow:0 14px 40px rgba(0,0,0,.5)}',
'.wtsl-lcard .ttl{font:700 10px/1 system-ui;letter-spacing:1.4px;color:#8b949e;text-transform:uppercase}',
'.wtsl-lcard .st{margin-top:4px;font-size:12.5px;color:#e6edf3;min-height:17px}',
'.wtsl-lcard .slow{margin-top:4px;font-size:11px;color:#8b949e}',
'.wtsl-shim{position:relative;width:160px;height:2px;margin:12px auto;background:#21262d;overflow:hidden;border-radius:1px}',
'.wtsl-shim::after{content:"";position:absolute;top:0;bottom:0;left:-40%;width:40%;background:linear-gradient(90deg,transparent,#f0883e,transparent);animation:wtsl-shim 1.2s linear infinite}',
'.wtsl-link{border:0;background:none;color:#58a6ff;cursor:pointer;font-size:12px;padding:4px 6px;text-decoration:underline;text-underline-offset:2px}',
'.wtsl-notice{position:absolute;z-index:25;top:10px;left:10px;max-width:calc(100% - 20px);padding:7px 7px 7px 12px;border-radius:8px;background:var(--hmi-solid);',
' border:1px solid var(--hmi-line);border-left:3px solid #58a6ff;font-size:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;box-shadow:0 10px 26px rgba(0,0,0,.45)}',
'.wtsl-viz[data-mode="3d"]:not([data-bp=sm]) .wtsl-notice{top:calc(60px + var(--tbx,0px))}',
'.wtsl-notice .wtsl-b{height:26px}',
// 2D: dock the notice in the stage flow above the host diagram so it never covers the diagram title.
'.wtsl-viz[data-mode="2d"] .wtsl-notice{position:static;order:-1;align-self:flex-start;flex:none;flex-wrap:nowrap;max-width:100%;box-shadow:none;margin:0}',
// …and never let the in-flow 2D content be clipped at the top (safe centring) or overflow the HUD on phones (grow the stage).
'.wtsl-viz[data-mode="2d"] .wtsl-stage{justify-content:safe center}',
'.wtsl-viz[data-bp=sm][data-mode="2d"]:not(.is-max) .wtsl-stage{height:auto;min-height:clamp(320px,58vh,480px)}',
'.wtsl-toasts{position:absolute;z-index:30;left:10px;bottom:10px;display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:none;max-width:calc(100% - 20px)}',
'.wtsl-viz[data-mode="3d"]:not([data-bp=sm]) .wtsl-toasts{bottom:76px}',
// an open menu lies above every message
'.wtsl-viz[data-menu] .wtsl-toasts{z-index:19}.wtsl-viz[data-menu] .wtsl-notice{z-index:19}',
'.wtsl-toast{pointer-events:auto;max-width:380px;padding:7px 11px;border-radius:8px;background:var(--hmi-solid);border:1px solid var(--hmi-line);',
' font-size:12px;color:#e6edf3;box-shadow:0 8px 22px rgba(0,0,0,.45);animation:wtsl-in .18s ease-out;display:flex;gap:8px;align-items:center;flex-wrap:wrap}',
'.wtsl-toast.bad{border-color:rgba(248,81,73,.6)}.wtsl-toast.ok{border-color:rgba(63,185,80,.5)}',
'.wtsl-toast .wtsl-b{height:24px;padding:0 8px}',
'.wtsl-toast.gone{opacity:0;transition:opacity .3s}',
/* info card */
'.wtsl-icard{position:absolute;z-index:12;right:10px;top:10px;bottom:10px;width:320px;border-radius:12px;background:var(--hmi-glass-strong);',
' border:1px solid var(--hmi-line);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 16px 40px rgba(0,0,0,.5);animation:wtsl-cardin .18s ease-out}',
'.wtsl-viz[data-mode="3d"]:not([data-bp=sm]) .wtsl-icard{top:calc(60px + var(--tbx,0px));bottom:76px}',
'.wtsl-viz[data-bp=md] .wtsl-icard{width:280px}',
'.wtsl-viz[data-bp=sm] .wtsl-icard{left:0;right:0;bottom:0;top:auto;width:auto;height:min(52vh,420px);max-height:100%;border-radius:14px 14px 0 0;background:rgba(13,17,23,.97);animation:wtsl-sheet .2s ease-out}',
'.wtsl-grab{display:none;width:36px;height:4px;border-radius:2px;background:#484f58;margin:7px auto 0;flex:none}',
'.wtsl-viz[data-bp=sm] .wtsl-grab{display:block}',
'.wtsl-ch{display:flex;align-items:center;gap:8px;height:48px;padding:0 6px 0 12px;border-bottom:1px solid var(--hmi-line);flex:none}',
'.wtsl-ch .n{font-size:17px;color:var(--hmi-sel)}',
'.wtsl-ch .tt{min-width:0;flex:1 1 auto}.wtsl-ch .tt b{display:block;font:700 12px/1.2 var(--hmi-mono)}.wtsl-ch .tt span{display:block;font-size:11px;color:#8b949e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'.wtsl-chip{font:700 9.5px/1 system-ui;letter-spacing:.7px;padding:4px 7px;border-radius:10px;background:rgba(63,185,80,.14);color:#56d364;text-transform:uppercase}',
'.wtsl-chip[data-s=alarm]{background:rgba(248,81,73,.18);color:#ff7b72}.wtsl-chip[data-s=warn]{background:rgba(210,153,34,.18);color:#e3b341}',
'.wtsl-chip[data-s=hyd]{background:rgba(88,166,255,.16);color:#79c0ff}.wtsl-chip[data-s=evt]{background:rgba(188,140,255,.16);color:#d2a8ff}',
'.wtsl-cb{overflow:auto;padding:8px 12px 10px;flex:1 1 auto;display:flex;flex-direction:column;gap:9px}',
'.wtsl-kv{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px}',
'.wtsl-kv div{min-width:0}.wtsl-kv .l{font:600 9.5px/1.2 system-ui;letter-spacing:.6px;text-transform:uppercase;color:#6e7681}',
'.wtsl-kv .v{font:600 13.5px/1.3 var(--hmi-mono);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'.wtsl-kv>div.f{grid-column:1/-1}.wtsl-kv .v.f,.wtsl-kv div.f .d{white-space:normal;overflow-wrap:anywhere}'+
'.wtsl-kv .v.w{white-space:normal;font-size:12px}.wtsl-kv .v.p{color:#f0883e}.wtsl-kv .v.t{color:#58a6ff}.wtsl-kv .d{font:500 10px/1.2 var(--hmi-mono);color:#6e7681;white-space:normal;overflow-wrap:anywhere}',
'.wtsl-sk{display:block;width:100%;height:56px;border-radius:6px;background:rgba(1,4,9,.55)}',
'.wtsl-skl{display:flex;justify-content:space-between;font:10px/1.2 system-ui;color:#6e7681;margin-top:-4px}',
'.wtsl-sh{font:700 9.5px/1 system-ui;letter-spacing:.8px;text-transform:uppercase;color:#6e7681;margin-bottom:-3px}',
'.wtsl-bar{position:relative;height:10px;border-radius:5px;background:#21262d;overflow:hidden}',
'.wtsl-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:5px;background:linear-gradient(90deg,#3fb950,#56d364)}',
'.wtsl-bar[data-l=warn] i{background:linear-gradient(90deg,#9e6a03,#d29922)}.wtsl-bar[data-l=alarm] i{background:linear-gradient(90deg,#b62324,#f85149)}',
'.wtsl-barl{display:flex;justify-content:space-between;font:500 10.5px/1.3 var(--hmi-mono);color:#8b949e;margin-top:3px}',
'.wtsl-act{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
'.wtsl-act .wtsl-b{height:28px}',
'.wtsl-act .val{font:600 13px/1 var(--hmi-mono);min-width:52px;text-align:center}',
'.wtsl-actr{display:flex;flex-wrap:wrap;gap:6px;align-items:center;width:100%}',
'.wtsl-actr>.wtsl-hl{min-width:74px}',
'.wtsl-b.vopen{border-color:#3fb950;color:#3fb950;background:rgba(63,185,80,.14)}',
'.wtsl-b.vshut{border-color:#f85149;color:#f85149}',
'.wtsl-b.vmove{border-color:#d29922;color:#d29922;background:rgba(210,153,34,.14)}',
'.wtsl-b.trip{border-color:#f85149;color:#fff;background:rgba(248,81,73,.3)}',
/* v3.3.1 DS-101 / T-202: red-bordered "Dump sand", card notes, four HUD tank lines in the same 56 px HUD, five trend cells */
'.wtsl-b.dump{border-color:#f85149;color:#ff7b72}',
'.wtsl-note{font-size:10.5px;line-height:1.35;color:#8b949e}',
'.wtsl-hint{font-size:11.5px;color:#e3b341;background:rgba(210,153,34,.1);border-radius:6px;padding:5px 8px;width:100%}',
'.wtsl-hud.ds4 .wtsl-tl{font-size:10px;line-height:1.15}',
'.wtsl-viz[data-mode="2d"] .wtsl-trends.inflow.has5{grid-template-columns:repeat(5,minmax(0,1fr))}',
/* zoomed tank valve inset (phones / coarse pointers): every control ≥ 44 × 44 CSS px (WCAG 2.5.5, Apple HIG) */
'.wtsl-vin{position:absolute;z-index:22;left:50%;bottom:10px;transform:translateX(-50%);width:min(380px,calc(100% - 16px));max-height:calc(100% - 20px);overflow:auto;',
' padding:10px 12px;border-radius:12px;background:rgba(13,17,23,.97);border:1px solid var(--hmi-line);box-shadow:0 18px 44px rgba(0,0,0,.6)}',
'.wtsl-vin h4{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 6px;font:700 11px/1.2 system-ui;letter-spacing:.8px;text-transform:uppercase;color:#8b949e}',
'.wtsl-vin .wtsl-actr{margin:6px 0}.wtsl-vin .val{font:600 13px/1.2 var(--hmi-mono)}',
'.wtsl-viz .wtsl-vin .wtsl-b{min-height:44px;height:44px;min-width:44px;padding:0 12px;font-size:13px}',
'.wtsl-bt{width:100%;border-collapse:collapse;font:11px/1.3 var(--hmi-mono)}',
'.wtsl-bt th{font:600 9px/1.2 system-ui;letter-spacing:.5px;text-transform:uppercase;color:#6e7681;text-align:right;padding:2px 3px}',
'.wtsl-bt td{text-align:right;padding:2px 3px;border-top:1px solid rgba(48,54,61,.5)}.wtsl-bt th:first-child,.wtsl-bt td:first-child{text-align:left}',
'.wtsl-cf{flex:none;padding:6px 12px 8px;border-top:1px solid var(--hmi-line)}',
'.wtsl-cvs{display:block}',
/* legend and trends */
'.wtsl-legend{position:absolute;z-index:10;left:10px;bottom:10px;width:236px;padding:9px 11px;border-radius:10px;background:var(--hmi-glass-strong);background:rgba(13,17,23,.9);border:1px solid var(--hmi-line);font-size:11.5px}',
'.wtsl-viz[data-mode="3d"]:not([data-bp=sm]) .wtsl-legend{bottom:76px}',
'.wtsl-legend .lh{font:700 9.5px/1 system-ui;letter-spacing:.8px;text-transform:uppercase;color:#6e7681;margin:6px 0 4px}',
'.wtsl-legend .lh:first-child{margin-top:0}',
'.wtsl-viz[data-mode="2d"] .wtsl-legend{position:static;width:auto;display:flex;flex-wrap:wrap;align-items:center;gap:2px 0;padding:4px 10px;flex:none;background:rgba(13,17,23,.6)}',
'.wtsl-viz[data-mode="2d"] .wtsl-legend .lh{margin:0 8px 0 4px}.wtsl-viz[data-mode="2d"] .wtsl-legend .li{margin:0 9px 0 0}',
'.wtsl-legend .li{display:inline-flex;align-items:center;gap:5px;margin:0 9px 3px 0;color:#c9d1d9}',
'.wtsl-legend .sw{width:11px;height:11px;border-radius:3px;display:inline-block;border:1px solid rgba(255,255,255,.15)}',
'.wtsl-legend .ln{width:16px;height:4px;border-radius:2px;display:inline-block;flex:none;background:#c9d1d9}.wtsl-legend .sg{display:flex;margin-right:0}.wtsl-legend .sg b{align-self:flex-start;min-width:22px;text-align:center;font:600 11px/1.2 system-ui;color:#e6edf3;flex:none}',
'.wtsl-legend .cb{height:8px;border-radius:4px;margin:2px 0 2px}',
'.wtsl-legend .cbl{display:flex;justify-content:space-between;font:10px/1.2 var(--hmi-mono);color:#8b949e}',
'.wtsl-legend .cbm{position:relative;height:16px;font:10px/1.2 var(--hmi-mono);color:#8b949e}.wtsl-legend .cbm i{position:absolute;top:0;padding-top:5px;transform:translateX(-50%);font-style:normal}.wtsl-legend .cbm i::before{content:"";position:absolute;left:50%;top:0;height:5px;border-left:1px solid #8b949e}',
'.wtsl-legend .note{margin-top:6px;font-size:10px;color:#6e7681;line-height:1.3}',
'.wtsl-trends{position:absolute;z-index:10;right:10px;bottom:10px;padding:8px 10px;border-radius:10px;background:rgba(13,17,23,.9);border:1px solid var(--hmi-line);',
' display:grid;grid-template-columns:160px 160px;gap:6px 10px}',
'.wtsl-viz[data-mode="3d"]:not([data-bp=sm]) .wtsl-trends{bottom:76px}',
'.wtsl-viz.card-open:not([data-bp=sm]) .wtsl-trends{right:340px}',
'.wtsl-viz[data-bp=sm] .wtsl-trends{left:8px;right:56px;bottom:8px;grid-template-columns:1fr 1fr;gap:4px 8px;padding:6px 8px}',
'.wtsl-viz[data-bp=sm][data-mode="3d"] .wtsl-legend{left:8px;right:8px;top:8px;bottom:auto;width:auto;padding:6px 9px}',
'.wtsl-viz[data-bp=sm] .wtsl-legend .note,.wtsl-viz[data-bp=sm] .wtsl-legend .lh{display:none}',
'.wtsl-viz[data-mode="2d"] .wtsl-trends.inflow{position:static;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));background:rgba(13,17,23,.6);flex:none}',
'.wtsl-tr .l{font:600 9.5px/1.2 system-ui;letter-spacing:.6px;text-transform:uppercase;color:#6e7681;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'.wtsl-tr .l b{font:600 10.5px/1 var(--hmi-mono);color:#c9d1d9;letter-spacing:0;text-transform:none;float:right}',
'.wtsl-tr canvas{display:block;width:100%;height:40px;border-radius:4px;background:rgba(1,4,9,.5)}',
'.wtsl-fsbtn{position:absolute;z-index:10;right:10px;bottom:10px;width:40px;height:40px;border-radius:20px;display:none;align-items:center;justify-content:center;',
' background:rgba(13,17,23,.9);border:1px solid var(--hmi-line);color:#e6edf3;cursor:pointer}',
'.wtsl-viz[data-bp=sm][data-mode="3d"] .wtsl-fsbtn{display:flex}.wtsl-viz.card-open .wtsl-fsbtn{display:none!important}',
'.wtsl-fsbtn svg{width:18px;height:18px}',
'.wtsl-sr{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}',
'.wtsl-keys{position:absolute;z-index:25;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,calc(100% - 20px));max-height:calc(100% - 20px);overflow:auto;',
' padding:12px 14px;border-radius:12px;background:rgba(13,17,23,.96);border:1px solid var(--hmi-line);box-shadow:0 18px 44px rgba(0,0,0,.6)}',
'.wtsl-keys h4{margin:0 0 8px;font:700 10px/1 system-ui;letter-spacing:1.2px;text-transform:uppercase;color:#8b949e}',
'.wtsl-keys .kr{display:flex;justify-content:space-between;gap:10px;padding:3px 0;font-size:12px;border-bottom:1px solid rgba(48,54,61,.4)}',
'.wtsl-keys kbd{font:600 11px/1 var(--hmi-mono);padding:3px 6px;border-radius:4px;background:#21262d;border:1px solid #30363d;color:#e6edf3}',
/* glass: only toolbar, HUD and card, desktop pointers only, never when low-perf (§6.2, K19/K43) */
'@media (pointer:fine){.wtsl-viz:not(.lowperf)[data-mode="3d"] .wtsl-tb,.wtsl-viz:not(.lowperf)[data-mode="3d"] .wtsl-hud,.wtsl-viz:not(.lowperf) .wtsl-icard{',
' background:var(--hmi-glass);-webkit-backdrop-filter:blur(8px) saturate(1.2);backdrop-filter:blur(8px) saturate(1.2)}}',
'@media (pointer:coarse){.wtsl-b{height:40px;min-width:40px}.wtsl-b.ic{width:40px}.wtsl-tb{min-height:48px}.wtsl-segc{height:40px}',
' .wtsl-speeds .wtsl-b,.wtsl-hst .wtsl-b,.wtsl-alarm .wtsl-b,.wtsl-row .wtsl-b,.wtsl-act .wtsl-b,.wtsl-notice .wtsl-b,.wtsl-toast .wtsl-b{height:32px}',
' .wtsl-viz[data-mode="3d"]:not([data-bp=sm]) .wtsl-alarm{top:calc(66px + var(--tbx,0px))}',
' .wtsl-b::before,.wtsl-mi::before,.wtsl-segc button::before,.wtsl-fsbtn::before{content:"";position:absolute;inset:-6px}}',
/* 6.3: the new pictures are light. Glass over white leaves grey letters on grey: toolbar, readings, cards and menus are solid there */
'.wtsl-viz[data-pic]:not([data-pic^=classic]){--hmi-glass:#0d1117;--hmi-glass-strong:#0d1117;--hmi-solid:#0d1117}',
'.wtsl-viz[data-pic]:not([data-pic^=classic]) :is(.wtsl-legend,.wtsl-trends,.wtsl-icard,.wtsl-drawer,.wtsl-vin){background:#0d1117}',
'.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm]) .wtsl-legend{max-height:calc(100% - 144px - var(--tbx,0px));overflow:auto}.wtsl-viz[data-bp=sm][data-pic]:not([data-pic^=classic]) .wtsl-legend{max-height:calc(100% - 64px);overflow:auto}',
'.wtsl-viz[data-pic]:not([data-pic^=classic]) .wtsl-alarm[data-sev=alarm]{background:#3a1113}.wtsl-viz[data-pic]:not([data-pic^=classic]) .wtsl-alarm[data-sev=warn]{background:#342708}.wtsl-viz[data-pic]:not([data-pic^=classic]) .wtsl-alarm[data-sev=hyd]{background:#0c213c}',
'.wtsl-viz[data-pic]:not([data-pic^=classic]) .wtsl-alarm.banner.trip{background:#461012}.wtsl-viz[data-pic]:not([data-pic^=classic]) .wtsl-alarm.banner.manual{background:#3a2b06}.wtsl-viz[data-pic]:not([data-pic^=classic]) .wtsl-alarm.isrtn{opacity:1;filter:saturate(.45)}',
/* the trends on a phone: two beside each other at the foot, low ones, the name on a line of its own above the value (nothing is cut, and the height stays the same);
   the picture keeps its height above them, and below a notice (--trh: pushInsets) */
'.wtsl-viz[data-pic]:not([data-pic^=classic]) .wtsl-tr .l b{line-height:1.3}.wtsl-viz[data-bp=sm][data-pic]:not([data-pic^=classic]) .wtsl-trends{grid-template-columns:repeat(2,minmax(0,1fr))}.wtsl-viz[data-bp=sm][data-pic]:not([data-pic^=classic]) .wtsl-tr .l span{display:block}.wtsl-viz[data-bp=sm][data-pic]:not([data-pic^=classic]) .wtsl-tr canvas{height:28px}.wtsl-viz[data-bp=sm][data-pic]:not([data-pic^=classic]):not(.is-max) .wtsl-stage{height:calc(clamp(320px,58vh,480px) + var(--trh,0px))}',
/* …and they get the height of the window below the header (--wts-it and --wts-ib: the insets of the app on a phone or tablet). A phone keeps its heights */
'@media (min-width:769px){.wtsl-viz[data-pic]:not([data-pic^=classic]):not(.is-max){height:clamp(560px,calc(100vh - 84px - var(--wts-it,0px) - var(--wts-ib,0px)),900px)}',
' .wtsl-viz[data-bp=sm][data-pic]:not([data-pic^=classic]):not(.is-max) .wtsl-stage{flex:1 1 0;height:auto;min-height:0}}',
/* the trends stand in one row below them, and the picture ends above that row (computeInsets): no tag lies under it */
'.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm]) .wtsl-trends{left:10px;grid-template-columns:repeat(4,minmax(0,1fr))}.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm]) .wtsl-trends.has5{grid-template-columns:repeat(5,minmax(0,1fr))}.wtsl-viz.card-open[data-bp=md][data-pic]:not([data-pic^=classic]) .wtsl-trends{grid-template-columns:repeat(2,minmax(0,1fr))}',
/* the band between toolbar and picture carries what comes and goes, so that nothing of it stands on a tag: PAUSED and the alarm line at the left, messages at the right.
   Alone each of them may be as wide as it needs, together (data-share) each has its half. On a phone the band is missing: a message stands over the sky of the 3D picture, over the foot of the sheet */
'.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm]) .wtsl-alarm{left:10px;transform:none;max-width:calc(100% - 20px)}.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm])[data-paused] .wtsl-alarm{left:92px;max-width:calc(100% - 102px)}.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm])[data-share] .wtsl-alarm{max-width:calc(50% - 14px)}.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm])[data-share][data-paused] .wtsl-alarm{max-width:calc(50% - 96px)}',
'.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm]) .wtsl-toasts{left:auto;right:10px;bottom:auto;top:calc(55px + var(--tbx,0px));align-items:flex-end;max-width:min(640px,calc(100% - 102px))}.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm])[data-share] .wtsl-toasts{max-width:calc(50% - 14px)}.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm]) .wtsl-toast{max-width:100%;flex-wrap:nowrap}.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm]) .wtsl-icard{top:calc(106px + var(--tbx,0px))}',
'.wtsl-viz[data-pic]:not([data-pic^=classic]) .wtsl-notice{flex-wrap:nowrap}.wtsl-viz[data-pic]:not([data-pic^=classic]) .wtsl-notice .wtsl-b{flex:none}.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm]) .wtsl-notice{left:auto;right:10px;top:calc(55px + var(--tbx,0px));max-width:calc(100% - 102px)}.wtsl-viz[data-pic]:not([data-pic^=classic]):not([data-bp=sm])[data-share] .wtsl-notice{max-width:calc(50% - 14px)}',
'.wtsl-viz[data-bp=sm][data-pic]:not([data-pic^=classic]):not([data-sheet]) .wtsl-toasts{top:10px;bottom:auto}.wtsl-viz[data-bp=sm][data-pic]:not([data-pic^=classic]) .wtsl-paused{display:none}',      // the tile CLOCK says PAUSED
'body.wtsl-max{overflow:hidden!important}',
'.wtsl-viz.is-max{position:fixed;inset:0;z-index:1000;height:auto!important;border-radius:0;',
' padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}',
'.wtsl-viz.is-max .wtsl-stage{height:auto;flex:1 1 0;min-height:0}',
'@media (orientation:landscape) and (max-height:500px){.wtsl-viz.is-max[data-bp=sm] .wtsl-hud{height:44px}.wtsl-viz.is-max[data-bp=sm] .wtsl-tiles{grid-template-columns:repeat(6,1fr);grid-template-rows:44px;height:44px}',
' .wtsl-viz.is-max[data-bp=sm] .wtsl-tile{border-top:0!important;border-left:1px solid var(--hmi-line)!important;padding:4px 7px}.wtsl-viz.is-max[data-bp=sm] .wtsl-tile .v2{display:none}}',
/* Rig-up card (a page card below the live view, host theme; report-friendly .rrow rows + Note boxes) */
'.wtsl-rig-intro{font-size:12px;color:var(--text2,#8b949e);margin:-2px 0 8px;line-height:1.4}',
'.wtsl-rig-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:28px}',
'@media (max-width:760px){.wtsl-rig-list{grid-template-columns:minmax(0,1fr)}}',
'.wtsl-rig .rrow.wtsl-rig-row{gap:10px;padding:6px 0}',
'.wtsl-rig .wtsl-rig-row .rl{flex:1 1 auto;min-width:0;font-size:13px;position:relative}',        // holds its hidden words (H-101): without it they lengthen the whole page area
'.wtsl-rig .wtsl-rig-row .rv{font-size:12px;font-weight:600;white-space:nowrap;color:var(--green,#3fb950)}',
'.wtsl-rig .wtsl-rig-row.off .rv{color:var(--yellow,#d29922)}.wtsl-rig .wtsl-rig-row.info .rv{color:var(--text2,#8b949e);white-space:normal;text-align:right}',
'.wtsl-rig .wtsl-rig-row.off .rl{color:var(--text2,#8b949e)}',
'.wtsl-sw{position:relative;flex:none;box-sizing:border-box;width:42px;height:24px;margin:0;padding:0;border-radius:12px;border:1px solid var(--border,#30363d);',
' background:var(--bg3,#21262d);cursor:pointer;transition:background .15s,border-color .15s}',
'.wtsl-sw i{position:absolute;top:50%;left:3px;width:16px;height:16px;margin-top:-8px;border-radius:50%;background:var(--text3,#6e7681);transition:left .15s,background .15s}',
'.wtsl-sw[aria-checked=true]{background:rgba(63,185,80,.22);border-color:var(--green,#3fb950)}',
'.wtsl-sw[aria-checked=true] i{left:21px;background:var(--green,#3fb950)}',
'.wtsl-sw:disabled{opacity:.5;cursor:not-allowed}',
'.wtsl-sw:focus-visible,.wtsl-rig-all:focus-visible{outline:2px solid var(--accent,#f0883e);outline-offset:2px}',
'.wtsl-rig-note{margin-top:8px;padding:7px 10px;border-left:3px solid var(--yellow,#d29922);background:rgba(210,153,34,.08);border-radius:4px;font-size:12px;line-height:1.45;color:var(--text,#e6edf3)}',
'.wtsl-rig-note b{margin-right:6px;color:var(--yellow,#d29922)}',
'.wtsl-rig-foot{margin-top:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}',
'.wtsl-rig-all{height:28px;padding:0 12px;border-radius:6px;border:1px solid var(--border,#30363d);background:var(--bg2,#161b22);color:var(--text,#e6edf3);font:inherit;font-size:12px;cursor:pointer}',
'.wtsl-rig-all:disabled{opacity:.5;cursor:default}',
'.wtsl-rigout{font-size:11.5px;color:#e3b341;background:rgba(210,153,34,.12);border-radius:6px;padding:6px 8px}',
/* v1.5.0 (docs/SIM-FOLLOWUP-PLAN.md §8.3): five HUD tank lines (DS-101 + cushion), the HUD totals to the production line / vent,
   and the Scenarios → Cushion unload form (a modal <dialog>, like the Chemical Injection info dialog; iOS safe-area rule in
   ios-additions/ios-styles.css) */
'.wtsl-hud.l5 .wtsl-tl{font-size:9.5px;line-height:1.06}',
'.wtsl-cush-ov{position:fixed;inset:0;z-index:10050;display:none;align-items:center;justify-content:center;box-sizing:border-box;width:auto;height:auto;',
' max-width:none;max-height:none;margin:0;padding:16px;border:0;background:rgba(1,4,9,.72);color:#e6edf3;overflow:hidden;overscroll-behavior:contain}',
'.wtsl-cush-ov[open]{display:flex}.wtsl-cush-ov::backdrop{background:transparent}',
'.wtsl-cush{display:flex;flex-direction:column;width:min(440px,100%);max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);box-sizing:border-box;',
' background:#0d1117;border:1px solid var(--hmi-line,#30363d);border-radius:10px;box-shadow:0 12px 40px rgba(0,0,0,.45);font:13px/1.4 system-ui,sans-serif}',
'.wtsl-cush-hd{display:flex;align-items:center;gap:10px;padding:12px 14px 8px;border-bottom:1px solid var(--hmi-line,#30363d)}',
'.wtsl-cush-hd h3{flex:1;min-width:0;margin:0;font-size:15px;color:#e6edf3}',
'.wtsl-cush-bd{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:10px 14px}',
'.wtsl-cush-lead{margin:0 0 8px;color:#8b949e;font-size:12px}',
'.wtsl-cush-units{margin:0 0 8px;color:#8b949e;font-size:11px;font-style:italic}',
'.wtsl-cush-f{display:grid;grid-template-columns:minmax(0,1fr) 150px;gap:6px 10px;align-items:center}',
'.wtsl-cush-f label{color:#c9d1d9;font-size:12.5px}',
'.wtsl-cush-f select{grid-column:1 / -1}',   // the tubing labels are long: the select takes the whole row (review round)
'.wtsl-cush-f input,.wtsl-cush-f select{height:30px;box-sizing:border-box;width:100%;padding:0 8px;border-radius:6px;border:1px solid #30363d;background:#161b22;color:#e6edf3;font:inherit;font-size:13px}',
'.wtsl-cush-st{margin:10px 0 0;padding:6px 8px;border-radius:6px;background:rgba(56,139,253,.1);color:#c9d1d9;font-size:12px}',
'.wtsl-cush-st:empty{display:none}',
'.wtsl-cush-warn{margin:8px 0 0;padding:6px 8px;border-radius:6px;background:rgba(210,153,34,.12);color:#e3b341;font-size:12px}',
'.wtsl-cush-warn:empty{display:none}',
'.wtsl-cush-ft{display:flex;gap:8px;justify-content:flex-end;padding:10px 14px;border-top:1px solid var(--hmi-line,#30363d)}',
'@media (max-width:600px){.wtsl-cush-ov{padding:10px}.wtsl-cush{max-height:calc(100vh - 20px);max-height:calc(100dvh - 20px)}.wtsl-cush-f{grid-template-columns:minmax(0,1fr) 128px}}',
'@keyframes wtsl-pulse{0%,100%{opacity:1}50%{opacity:.35}}',
'@keyframes wtsl-flash{0%{opacity:1}50%{opacity:.55}}',
'@keyframes wtsl-shim{0%{left:-40%}100%{left:100%}}',
'@keyframes wtsl-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}',
'@keyframes wtsl-cardin{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}',
'@keyframes wtsl-sheet{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}',
'@media (prefers-reduced-motion:reduce){.wtsl-viz *,.wtsl-viz *::before,.wtsl-viz *::after{animation:none!important;transition:none!important}}'
].join('\n');
// 6.3 a new 2D picture stands on the sheet box like a 3D picture stands in its own: the toolbar, readings and panels lie over it. While it is
// on show #wts_viz has data-sheet: the 3D rules hold for it as well, the rules for today's 2D drawing (a column with its own height) do not
CSS = CSS.replace(/([^{}\n]*\[data-mode="3d"\][^{}\n]*)\{/g, function (all, sel) {
    return sel.split(',').filter(function (x) { return x.indexOf('[data-mode="3d"]') >= 0; }).map(function (x) { return x.replace('[data-mode="3d"]', '[data-sheet]'); }).join(',') + ',' + all;
}).replace(/\[data-mode="2d"\](?! \.wtsl-view3d\{)/g, '[data-mode="2d"]:not(:where([data-sheet]))');

// ═══════════════════════════════════════════════════════════════════
// §D SESSION STATE (survives navigation within the page session, D10)
// ═══════════════════════════════════════════════════════════════════
var _sim = null, _ctlBase = null;   // _ctlBase: the line-up the run started from (saveCtl fallback)
                            // _sim: the live sim instance
var _lastFlowObj = null;    // identity of the last flow handed to the sim (K57: never compare seq/ts)
var _resetPending = false;  // project Open/New → reset on the next applied flow
var _alarmMap = {};         // operator lifecycle map (UNACK/ACK/RTN)
var _ctl = null;            // current controller
var _sessionHooked = false;
var _rigPending = false;     // project Open/New → re-apply the saved rig-up on the next applied flow

function hookSession() {
    if (_sessionHooked || typeof document === 'undefined' || !document.addEventListener) return;
    _sessionHooked = true;
    var onProj = function () { _resetPending = true; _alarmMap = {}; _rigPending = true; };
    document.addEventListener('wts:project-loaded', onProj);
    document.addEventListener('wts:project-new', onProj);
}

function readPrefs() {
    var p = {}, k;
    for (k in PREF_DEFAULTS) p[k] = PREF_DEFAULTS[k];
    try {
        var raw = G.localStorage && G.localStorage.getItem(PREFS_KEY);
        var o = raw ? JSON.parse(raw) : null;
        if (o && typeof o === 'object') {
            if (o.mode === '3d' || o.mode === '2d') p.mode = o.mode;
            if (/^(all|equip|off)$/.test(o.labels)) p.labels = o.labels;
            if (/^(phase|pressure|temperature|erosion)$/.test(o.overlay)) p.overlay = o.overlay;
            if (/^(auto|high|medium|low)$/.test(o.quality)) p.quality = o.quality;
            if (SPEEDS.indexOf(+o.speed) >= 0) p.speed = +o.speed;
            ['legend', 'trends', 'trends2d', 'orbit'].forEach(function (b) { if (typeof o[b] === 'boolean') p[b] = o[b]; });
            // operator lineup (divert valves, pump suction, auto-divert): shape-checked here, value-checked by WTS_sim.setControls
            if (o.ctl && typeof o.ctl === 'object' && o.ctl.surge && typeof o.ctl.surge === 'object' && o.ctl.gauge && typeof o.ctl.gauge === 'object') {
                p.ctl = deepClone(o.ctl);
                var cu = {};
                if (o.ctlUser && typeof o.ctlUser === 'object' && !Array.isArray(o.ctlUser)) CTL_GROUPS.forEach(function (g) { if (o.ctlUser[g] === true) cu[g] = true; });
                else CTL_GROUPS.forEach(function (g) { if (g !== 'surge' || !legacySurgeDefault(o.ctl.surge, true)) cu[g] = true; });   // pre-v3.3.4 prefs (inlets ignored)
                p.ctlUser = cu;
            }
            if (o.cushion !== undefined) p.cushion = cushionPrefs(o.cushion);
            // the test builds of 6.3 wrote 'cad' and 'pid' with every setting, picked or not (their picTest: false tells): that is no choice
            ['pic3d', 'pic2d'].forEach(function (k) { if (typeof o[k] === 'string' && /^[a-z][a-z0-9]{0,23}$/.test(o[k]) && !(o.picTest === false && o[k] === (k === 'pic3d' ? 'cad' : 'pid'))) p[k] = o[k]; });
            p.picOpt = picOptions(o.picOpt);
        }
    } catch (e) {}
    if (!p.cushion) p.cushion = cushionPrefs(null);
    return p;
}
// the picture's own switches as stored: at most 20, plain values only (null = none)
function picOptions(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
    var r = {}, n = 0;
    Object.keys(o).forEach(function (k) {
        var v = o[k];
        if (n < 20 && /^[a-z][A-Za-z0-9]{0,23}$/.test(k) && (typeof v === 'boolean' || isNum(v) || (typeof v === 'string' && v.length < 40))) { r[k] = v; n++; }
    });
    return n ? r : null;
}
// ── the door to the pictures (WTS_simView, round 9): loaded after this file, so it is looked up at every use. Without it (a build of some
// rounds only) the page keeps today's way: WTS_3d behind 3D, its own drawing behind 2D ──
function door() { var V = G.WTS_simView; return V && typeof V.pick === 'function' && typeof V.mount === 'function' ? V : null; }
function pickPic(kind, p) { var V = door(); return (V && V.pick(kind, p['pic' + kind])) || 'classic' + kind; }
// the pictures that can be chosen behind a button; a single one is no choice
function picList(kind) { var V = door(), l = V ? Array.prototype.filter.call(V.list(kind), function (p) { return p.ready; }) : []; return l.length > 1 ? l : []; }
function picName(id) { var V = door(), d = V && V.def(id), l = d ? Array.prototype.filter.call(V.list(d.kind), function (p) { return p.id === id; }) : []; return l.length ? l[0].label : 'picture'; }
function writePrefs(p) {
    try {
        if (!G.localStorage) return;
        var o = p, k;
        if (p && typeof p === 'object') {   // a picture or a switch of it is written only when the user has picked it; the cushion form block is validated on the way out too
            o = {}; for (k in p) if (Object.prototype.hasOwnProperty.call(p, k) && (p[k] || !/^pic/.test(k))) o[k] = p[k];
            if (Object.prototype.hasOwnProperty.call(p, 'cushion')) o.cushion = cushionPrefs(p.cushion);
        }
        G.localStorage.setItem(PREFS_KEY, JSON.stringify(o));
    } catch (e) {}
}
// v1.5.0 cushion-unload form values (Scenarios → Cushion unload; device prefs, not host inputs — docs/SIM-FOLLOWUP-PLAN.md D5,
// §3.4): {V bbl, SG, q bbl/d, tbg (tubing size id → capacity), depth ft}, each clamped by WTS_sim.DEFAULTS.cushion.lim; a missing
// or invalid field takes the default (D7)
var CUSH_TBG = [['2-3/8', 0.00387, '2-3/8″ 4.7 lb/ft (1.995″ ID)'], ['2-7/8', 0.00579, '2-7/8″ 6.5 lb/ft (2.441″ ID)'],
    ['3-1/2', 0.00870, '3-1/2″ 9.2 lb/ft (2.992″ ID)'], ['4-1/2', 0.01522, '4-1/2″ 12.75 lb/ft (3.958″ ID)']];
var CUSH_LIM = { V: [1, 500], SG: [0.80, 1.50], q: [100, 6000], depth: [500, 25000] };
function cushionDefs() {
    var S = G.WTS_sim, C = S && S.DEFAULTS && S.DEFAULTS.cushion ? S.DEFAULTS.cushion : null, L = C && C.lim ? C.lim : CUSH_LIM;
    return { d: { V: num(C && C.V_bbl, 50), SG: num(C && C.SG, 1.03), q: num(C && C.q_bpd, 1500), tbg: '3-1/2', depth: num(C && C.depth_ft, 10000) },
        lim: { V: L.V || CUSH_LIM.V, SG: L.SG || CUSH_LIM.SG, q: L.q || CUSH_LIM.q, depth: L.depth || CUSH_LIM.depth } };
}
function cushionPrefs(o) {
    var D = cushionDefs(), out = { V: D.d.V, SG: D.d.SG, q: D.d.q, tbg: D.d.tbg, depth: D.d.depth };
    if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
    ['V', 'SG', 'q', 'depth'].forEach(function (k) { var v = o[k]; if (isNum(v)) out[k] = clamp(v, D.lim[k][0], D.lim[k][1]); });
    for (var i = 0; i < CUSH_TBG.length; i++) if (o.tbg === CUSH_TBG[i][0]) out.tbg = o.tbg;
    return out;
}
function cushionCap(tbg) { for (var i = 0; i < CUSH_TBG.length; i++) if (CUSH_TBG[i][0] === tbg) return CUSH_TBG[i][1]; return 0.00870; }
// ── v1.5.0 HMI (WP-L, docs/SIM-FOLLOWUP-PLAN.md §8.3): CK-102 card, bypass destination, cushion unload ──
var CUSH_SCEN = 'Cushion unload (clean-up)';                       // Scenarios menu entry (_wts-fu-shapes LABELS.scenario)
var CK2_BYP = 'Bypassed with H-101';                                // CK-102 in the rig-up, heater bypassed or H-101 out
var CUSH_PHASE_TXT = { off: 'off', unloading: 'unloading', stalled: 'STALLED (no lift)', breakthrough: 'gas breakthrough', tail: 'tail', done: 'recovered' };
// the cushion form → startCushion options (the keys of WTS_sim.DEFAULTS.cushion.lim: V bbl, SG, q bbl/d, cap bbl/ft, depth ft)
function cushionOpts(p) { var c = cushionPrefs(p); return { V: c.V, SG: c.SG, q: c.q, cap: cushionCap(c.tbg), depth: c.depth }; }
// CK-102: in the rig-up (strictly true) but not in line — heater bypassed or H-101 out (§3.4 predicate; the node flag when present)
function ck2Bypassed(st) {
    if (!rigIn(st, 'heaterChoke')) return false;
    var n = st && st.nodes && st.nodes.heaterChoke;
    if (n && typeof n.bypassed === 'boolean' && n.inRig === true) return n.bypassed;
    var h = st && st.nodes && st.nodes.heater, I = (st && st.inputs) || {};
    return rigOut(st, 'heater') || !!(h && h.bypass != null ? h.bypass : I.bypass);
}
function ck2Active(st) { return rigIn(st, 'heaterChoke') && !ck2Bypassed(st); }
// V-101 out: destination of the whole stream (snapshot sepBy; older snapshots: the burner / flare line)
function sepByOf(st) { var b = st && st.sepBy; return b && typeof b === 'object' ? b : { dest: 'flare', P_psig: 150, P0_psig: 5, active: false, vent: false, note: '' }; }
function bypLine(st) { return rigOut(st, 'separator') && sepByOf(st).dest === 'line'; }
// release 4.1: V-101 out to the surge tank (the whole well stream into T-201, or T-202 by its route / with T-201 out)
function bypSurge(st) { return rigOut(st, 'separator') && sepByOf(st).dest === 'surge'; }
function surgeRecv(st) { var r = sepByOf(st).recv; return r === 'T-202' ? 'T-202' : r === 'both' ? 'T-201 + T-202' : 'T-201'; }
function rigChain(st) { return !!(st && st.rigup && st.rigup.routing === 'chain'); }
// review 4.1: chain rig-up with T-201 out and T-202 in — T-202 takes the dumps (the live views show T-202 in T-201's place)
function t2Alone(st) { return rigChain(st) && rigOut(st, 'surge') && rigIn(st, 'surge2'); }
// gas to the atmospheric vent: V-101 out to a production line / the surge tank with FS-401 out; under the chain rules FS-401 out
// always sends the LP and relief gas to vent
function ventOn(st) {
    if (rigChain(st) && rigOut(st, 'flare')) return true;
    return (bypLine(st) || bypSurge(st)) && (sepByOf(st).vent === true || rigOut(st, 'flare'));
}
function destTxt(st) {
    var b = sepByOf(st);
    return b.dest === 'line' ? 'production line (' + fmtU(b.P_psig, 'pressureG') + ')' : b.dest === 'surge' ? 'surge tank ' + surgeRecv(st) : 'burner / flare line';
}
// the receiver of an item that is out, from the engine's chain table (rigup.routes; '' while in or with an older engine)
function rigRoute(st, k) { var r = st && st.rigup && st.rigup.routes; return r && typeof r === 'object' && typeof r[k] === 'string' ? r[k] : ''; }
function cushOf(st) { var c = st && st.cushion; return c && typeof c === 'object' && typeof c.phase === 'string' ? c : null; }
function cushShown(st) { var c = cushOf(st); return !!(c && c.phase !== 'off'); }
// Rig-up items [{key, tag, name, locked, why}] from WTS_sim (fallback: local list)
var _rigSrc = null, _rigList = null;
function rigItems() {
    var S = G.WTS_sim;
    // 6.3: H-101 is shown as a line heater; the engine's own list still adds "(steam exchanger)", and so does the printed Rig-up card (old), which reads as before
    if (S && _rigSrc === S.RIGUP && _rigList) return _rigList;
    if (S && Array.isArray(S.RIGUP) && S.RIGUP.length) return (_rigSrc = S.RIGUP, _rigList = S.RIGUP.map(function (r) {
        if (!r || !/ \(steam exchanger\)$/.test(r.name)) return r;
        var o = {}; for (var k in r) if (Object.prototype.hasOwnProperty.call(r, k)) o[k] = r[k];
        o.name = r.name.replace(/ \(.*$/, ''); o.old = r.name.slice(o.name.length); return o;
    }));
    return RIG_FALLBACK.map(function (r) {
        var it = { key: r[0], tag: r[1], name: r[2], locked: !!r[3], why: '' };
        if (r[4]) { it.optional = true; it.def = false; }
        return it;
    });
}
// default state of a rig-up item (WTS_sim.RIG_DEFAULTS; fallback: core in, optional out)
function rigDef(it) { return it.optional ? it.def === true : it.def !== false; }
// requested value of item it in request rq (D2): a missing key → the item's default; optional items are in only when
// strictly true, core items unless false
function rigReqVal(rq, it) {
    if (!rq || !Object.prototype.hasOwnProperty.call(rq, it.key) || rq[it.key] == null) return rigDef(it);
    return it.optional ? rq[it.key] === true : rq[it.key] !== false;
}
// saved rig-up request {key: bool} (only booleans for known keys; anything else → null = full rig-up)
function readRig() {
    try {
        var raw = G.localStorage && G.localStorage.getItem(RIG_KEY);
        var o = raw ? JSON.parse(raw) : null;
        if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
        var out = {}, n = 0;
        rigItems().forEach(function (it) { if (typeof o[it.key] === 'boolean') { out[it.key] = o[it.key]; n++; } });
        return n ? out : null;
    } catch (e) { return null; }
}
// The default request (= RIG_DEFAULTS: every core item in, both optional items out) removes the key; any other request is
// stored with every item key (a request with only an optional item in must be kept).
function writeRig(r) {
    try {
        if (!G.localStorage) return;
        var out = {}, dflt = true;
        rigItems().forEach(function (it) { var v = rigReqVal(r, it); out[it.key] = v; if (v !== rigDef(it)) dflt = false; });
        if (dflt) G.localStorage.removeItem(RIG_KEY); else G.localStorage.setItem(RIG_KEY, JSON.stringify(out));
    } catch (e) {}
}
// v1.5.0 (docs/SIM-FOLLOWUP-PLAN.md §3.4, §4.5): hand the effective rig-up to the host's display-only renderer of the
// rig-dependent result rows (CK-102 rbox, node-table rows, warnings). It never saves, dispatches wts:calc, calls setFlow or
// reads storage; a host without it (before WP-C) is left alone.
// 4.8 speed lag (audit simulator-speed-lag-unreported): the engine reports the speed achieved in step() over ≥ 1 s of real time;
// speedLagOf(st) → null, or {ach (rounded), msg} while it is below 0.9 × the chosen speed
function speedLagOf(st) {
    var hl = st && st.health;
    if (!hl || hl.speedLag !== true || !isNum(hl.achievedSpeed) || !st.running) return null;
    var sp = num(st.speed, 0), a = Math.max(0, hl.achievedSpeed), ach = a < 9.95 ? Math.round(a * 10) / 10 : Math.round(a), t = numStr(ach, ach % 1 ? 1 : 0);
    return { ach: ach, txt: t, msg: 'This device cannot keep up with ×' + sp + ': the simulation runs at about ×' + t + ' (simulated time runs slower than the chosen speed; a timed exercise takes longer)' };
}
// 4.8 (audit simulator-improve-results-match-live) Design vs live: the host's rig-aware design point (window.wtsDesignView, the
// steady walk of the rig-up handed over) against the live run. Pressures: the mean of the engine history over the last 300 s of sim
// time (Pwh, Pchoke = the CK-101 outlet, Psep); separator temperature: now; rates, GOR and BS&W: the separator meters (already
// smoothed, τ 600 s). designVsLive(st, sim, design) → {basis, rows: [{k, label, cat, design, live, d, dTxt}]} (field units)
var DVL_WIN_S = 300;
function histMean(sim, key, tNow) {
    try {
        var h = sim && typeof sim.getHistory === 'function' ? sim.getHistory(key) : null;
        if (!h || !h.t || !h.t.length) return NaN;
        var s = 0, n = 0;
        for (var i = 0; i < h.t.length; i++) if (h.t[i] >= tNow - DVL_WIN_S - 1e-9 && isNum(h.y[i])) { s += h.y[i]; n++; }
        return n ? s / n : NaN;
    } catch (e) { return NaN; }
}
function designVsLive(st, sim, D) {
    if (!st) return null;
    var d = D && typeof D === 'object' ? D : {}, R = st.rates || {}, sepd = R.separated !== false, t = num(st.t, 0);
    var gor = isNum(R.gorTot_scf_stb) ? R.gorTot_scf_stb : R.gor_scf_stb;
    var rows = [
        { k: 'Pwh', label: 'Wellhead P', cat: 'pressureG', design: d.Pwh, live: histMean(sim, 'Pwh', t), pct: true },
        { k: 'Pco', label: 'Choke out P (CK-101)', cat: 'pressureG', design: d.Pco, live: histMean(sim, 'Pchoke', t), pct: true },
        { k: 'Psep', label: 'Separator P', cat: 'pressureG', design: d.Psep, live: sepd ? histMean(sim, 'Psep', t) : NaN, pct: true },
        { k: 'Tsep', label: 'Separator T', cat: 'temperature', design: d.Tsep, live: sepd && st.sep ? st.sep.T : NaN, abs: 'tempDelta' },
        { k: 'gas', label: 'Gas', cat: 'gasRate', design: d.Qg, live: sepd ? R.gas_mmscfd : NaN, pct: true },
        { k: 'oil', label: 'Oil', cat: 'oilRate', design: d.Qo, live: sepd ? num(R.oilMeter_stbd, R.oil_stbd) : NaN, pct: true },
        { k: 'water', label: 'Water', cat: 'liquidRate', design: d.Qw, live: sepd ? num(R.waterMeter_bpd, R.water_bpd) : NaN, pct: true },
        { k: 'gor', label: 'GOR', cat: 'gor', design: d.gor, live: sepd ? gor : NaN, pct: true },
        { k: 'bsw', label: 'BS&W', cat: 'percent', design: d.bsw, live: sepd ? R.bsw_pct : NaN, pts: true }];
    rows.forEach(function (r) {
        r.design = isNum(r.design) ? r.design : null; r.live = isNum(r.live) ? r.live : null; r.d = null; r.dTxt = '—';
        if (r.design === null || r.live === null) return;
        // 4.8 review: % whenever the design value is non-zero; a zero design shows the difference in the row's own unit
        if (r.pct && Math.abs(r.design) > 0) { r.d = (r.live - r.design) / Math.abs(r.design) * 100; r.dTxt = (r.d >= 0 ? '+' : '') + fmtU(r.d, 'ratio', 1) + ' %'; }
        else if (r.pct) { r.d = r.live - r.design; r.dTxt = (r.d >= 0 ? '+' : '') + fmtU(r.d, r.cat); }
        else if (r.abs) { r.d = r.live - r.design; r.dTxt = (r.d >= 0 ? '+' : '') + fmtU(r.d, r.abs, 1); }
        else { r.d = r.live - r.design; r.dTxt = (r.d >= 0 ? '+' : '') + fmtU(r.d, 'ratio', 1) + (r.pts ? ' pts' : ''); }
    });
    return { basis: d.basis || (D ? 'full rig-up' : 'no design calculation yet'), win_s: DVL_WIN_S, separated: sepd, rows: rows };
}
function designOf() { try { return typeof G.wtsDesignView === 'function' ? G.wtsDesignView() : null; } catch (e) { return null; } }
// 4.8 batch meter factor block of the snapshot (gauge.mf) once a batch has closed; null before (or from an older engine)
function mfOf(st) { var m = st && st.gauge && st.gauge.mf; return m && m.n > 0 ? m : null; }
function hostResults(rig) {
    var fn = G.wtsRenderResults, L = G.WTS_lastCalc;
    if (typeof fn !== 'function' || !L || !L.flow || !rig || typeof rig !== 'object') return false;
    try { fn(L.flow, deepClone(rig)); return true; } catch (e) { return false; }
}
// v3.3.4 CK-101 choke manifold: two legs, A = adjustable choke, B = positive (fixed-bean) choke. ckLegs(st) → {leg, beanAdj,
// beanFix, bean} from the snapshot (nodes.choke.leg / beanAdj / beanFix), falling back to the host inputs #wts_ckLeg / #wts_bean /
// #wts_beanFix; leg is 'adj' unless strictly 'fixed'; bean = the in-service leg's bean (NaN when unknown); has = the snapshot or the
// page knows the two-leg manifold (else the v3.3.3 single bean is shown unchanged)
var CK_LEGS = { adj: 'Adjustable choke', fixed: 'Positive (fixed) choke' };
// final pass: the HUD Gas / Oil / Water figures are the separator meters (smoothed), so a bean or leg change moves them slowly
var SETTLE_TXT = ' — metered rates settle over a few minutes';
var HUD_GAS_TIP = 'separator gas meter (smoothed); the choke rate is on the CK-101 card';
var HUD_GOR_TIP = 'Total GOR = GOR1 separator (FE-101) + GOR2 tank (FT-201) ÷ oil meter';
function ckLegs(st) {
    var c = (st && st.nodes && st.nodes.choke) || {}, hasN = typeof c.leg === 'string';
    var lEl = hostEl('wts_ckLeg'), hv = lEl ? String(lEl.value) : '';
    var leg = (hasN ? c.leg : hv) === 'fixed' ? 'fixed' : 'adj';
    var ba = isNum(c.beanAdj) ? c.beanAdj : readHost('wts_bean'), bf = isNum(c.beanFix) ? c.beanFix : readHost('wts_beanFix');
    if (!isNum(ba) && isNum(c.bean) && leg === 'adj') ba = c.bean;
    var b = leg === 'fixed' ? bf : ba;
    return { leg: leg, beanAdj: isNum(ba) ? ba : NaN, beanFix: isNum(bf) ? bf : NaN, bean: isNum(b) ? b : num(c.bean, NaN), has: hasN || !!lEl || !!hostEl('wts_beanFix') };
}
// equipment out of the rig-up (snapshot st.rigup; older snapshots: everything in)
function rigOut(st, id) { var r = st && st.rigup; return !!(r && r[id] === false); }
// optional equipment in the rig-up (only a strict true counts; older snapshots: out)
function rigIn(st, id) { var r = st && st.rigup; return !!(r && r[id] === true); }
// step numbers for the effective rig-up: WTS_sim.stepFor when present, else the v3.3 STEP table
function stepFor(rig) {
    var S = G.WTS_sim;
    if (S && typeof S.stepFor === 'function') { try { var m = S.stepFor(rig || {}); if (m && typeof m === 'object') return m; } catch (e) {} }
    return STEP;
}
function stepMap(st) { return stepFor(st && st.rigup); }
// surge outlet transfer LCV-201 (no pump; snapshot surge.transfer, legacy surge.pump) — short state text
function xferOf(st) { var su = st && st.surge; return su ? (su.transfer || su.pump || null) : null; }
function xferShort(st) {
    var p = xferOf(st);
    if (!p) return '—';
    if (rigOut(st, 'surge')) return 'OUT';
    return p.failed ? 'STUCK SHUT' : p.tripped ? 'TRIP' : p.blocked ? 'BLOCKED' : p.on ? (p.lowDP ? 'OPEN · LOW ΔP' : 'OPEN') : 'SHUT';
}
// release 4.1 chain: T-301 out → P-201 runs as a booster on the T-201 transfer to export (30 psi head)
function boostOn(st) { var p = st && st.gauge && st.gauge.pump; return !!(p && p.mode === 'booster'); }
// where LCV-201 / LCV-202 send the tank liquid: T-301, or P-201 as the booster to export while T-301 is out
function xferDest(st) { return boostOn(st) ? 'P-201 booster → export' : 'T-301'; }
// the LP rows of the T-201 card: LP line in service and T-201 in the rig-up
function lpU1(st) { return lpOn(st) && !rigOut(st, 'surge'); }
// P-201 (gauge tank → export / burner) — state text
function pumpShort(st) {
    var p = st && st.gauge && st.gauge.pump;
    if (!p) return '—';
    if (p.mode === 'none') return 'OUT (no gauge tank)';
    if (p.mode === 'gravity') return 'NOT IN RIG-UP · gravity drain';
    if (p.mode === 'booster') return 'BOOSTER · ' + (p.failed ? 'FAILED' : p.on ? 'RUNNING' : 'STANDBY');   // 4.1 chain: T-301 out
    return p.failed ? 'FAILED' : p.on ? 'RUNNING' : 'STANDBY';
}
// Scenarios list [[id, label]]: ids from WTS_sim.FAULTS when present (the local FAULTS is the fallback). Order: the v3.3 local
// order for the ids 38 knows, then the remaining engine ids in WTS_sim.FAULTS order; label: the local one when 38 has one
// (more descriptive; also used by the fault toasts), else the engine label.
function faultList() {
    var S = G.WTS_sim, E = (S && Array.isArray(S.FAULTS) && S.FAULTS.length) ? S.FAULTS : null;
    if (!E) return FAULTS.map(function (x) { return [x[0], x[1]]; });
    var ids = {}, out = [];
    E.forEach(function (f) { if (f && typeof f.id === 'string') ids[f.id] = f.label || f.id; });
    FAULTS.forEach(function (x) { if (Object.prototype.hasOwnProperty.call(ids, x[0])) { out.push([x[0], x[1]]); delete ids[x[0]]; } });
    E.forEach(function (f) { if (f && Object.prototype.hasOwnProperty.call(ids, f.id)) { out.push([f.id, String(ids[f.id])]); delete ids[f.id]; } });
    return out;
}
function faultLabel(id) {
    var L = faultList();
    for (var i = 0; i < L.length; i++) if (L[i][0] === id) return L[i][1];
    for (var j = 0; j < FAULTS.length; j++) if (FAULTS[j][0] === id) return FAULTS[j][1];
    return String(id);
}
// faults of an optional item: accepted while the item is out, they act once it is added (plan §4.7) — the menu and the toast
// say so ("armed")
var FAULT_ITEM = { desanderPlugged: 'desander', desanderWashout: 'desander', desanderDumpStuck: 'desander', desanderIsoPassing: 'desander',
    desanderBypassPassing: 'desander', xfer2StuckClosed: 'surge2', bpv2StuckClosed: 'surge2' };
var FAULT_ITEM_TAG = { desander: 'DS-101', surge2: 'T-202' };
function faultArmed(st, id) { var k = FAULT_ITEM[id]; return k && st && rigOut(st, k) ? FAULT_ITEM_TAG[k] : ''; }
function faultMenuLabel(st, x) { var a = faultArmed(st, x[0]); return a ? x[1] + ' (armed: ' + a + ' not in the rig-up)' : x[1]; }
// optional rig-up item (DS-101, T-202): out unless strictly in; core items: in unless strictly out
function isOptKey(id) { var it = rigItems().filter(function (x) { return x.key === id; })[0]; return !!(it && it.optional); }
function eqOut(st, id) { return isOptKey(id) ? !rigIn(st, id) : rigOut(st, id); }
// T-202 route text (snapshot surge2.route)
function routeTxt(r) { return r === 'surge2' ? 'T-202' : r === 'both' ? 'T-201 + T-202' : r === 'none' ? 'NONE (dumps blocked)' : 'T-201'; }
// DS-101 dump phase → operator text
var DUMP_TXT = { idle: 'IDLE', isolate: 'ISOLATING', bleed: 'BLEEDING', flush: 'FLUSHING', equalise: 'EQUALISING', reopen: 'REOPENING', held: 'HELD' };
function dumpBusy(d) { var p = d && d.dump && d.dump.phase; return !!p && p !== 'idle'; }
// LCV-202 short state
function xfer2Short(st) {
    var x = st && st.surge2 && st.surge2.transfer;
    if (!x) return '—';
    return x.failed ? 'STUCK SHUT' : x.tripped ? 'TRIP' : x.blocked ? 'BLOCKED' : x.on ? (x.lowDP ? 'OPEN · LOW ΔP' : 'OPEN') : 'SHUT';
}
// Rig-up card status rows (§8.4; '' while the item is out). Plain text; numbers through fmtU (Metric).
// rating checked against an estimated SITHP (1.2 × WHP) with less than 1.5 × margin: a caution, not a pass (the real SITHP is
// often well above 1.2 × the flowing WHP); a measured SITHP keeps the plain ✓ / ✗ (DES_RATING is the alarm)
function dsSithpWeak(d) { return !!(d && d.sithpEst && d.ratingOK !== false && isNum(d.rating_psi) && isNum(d.sithp_psi) && d.rating_psi < 1.5 * d.sithp_psi); }
function dsSithpNote(d) { return d && d.sithpEst ? (dsSithpWeak(d) ? ' (estimated as 1.2 × WHP — enter the measured SITHP)' : ' (estimated)') : ''; }
function rigStatusDs(st) {
    if (!rigIn(st, 'desander') || !st.desander) return '';
    var d = st.desander, sd = d.sand || {}, dm = d.dump || {};
    var t = 'ΔP ' + fmtU(d.dP_psi, 'pressure', 1) + ' (clean ' + fmtU(d.dPclean_psi, 'pressure', 1) + ')' +
        ' · cut ' + (isNum(d.d50c_um) ? Math.round(d.d50c_um) : '—') + ' µm · capture ' + (isNum(d.eff) ? numStr(d.eff * 100, 1) + ' %' : '—') +
        ' · accumulator ' + pctStr(sd.acc_frac) + ' (' + fmtU(sd.acc_lb, 'mass', 0) + ' of ' + fmtU(sd.cap_lb, 'mass', 0) + ')' +
        ' · last dump ' + (isNum(dm.lastT) ? 'T+' + fmtClockLocal(dm.lastT).replace(/:\d\d$/, '') : 'none');
    if (dumpBusy(d)) t += ' · dump ' + (DUMP_TXT[dm.phase] || String(dm.phase).toUpperCase());
    if (d.bypass) t += ' · BYPASSED (HV-104)';
    t += ' · rating ' + fmtU(d.rating_psi, 'pressure', 0) + ' ' + (d.ratingOK === false ? '✗ <' : dsSithpWeak(d) ? '⚠ ≥' : '✓ ≥') + ' max SITHP ' + fmtU(d.sithp_psi, 'pressureG', 0) +
        dsSithpNote(d) + (d.tempOK === false ? ' · ✗ outside the temperature class' : '');
    return t;
}
function rigStatusU2(st) {
    if (!rigIn(st, 'surge2') || !st.surge2) return '';
    var u = st.surge2;
    return 'level ' + pctStr(u.frac) + ' · P ' + fmtU(u.P, 'pressureTank') + ' · route ' + routeTxt(u.route) + ' · share ' + pctStr(u.share) +
        (u2Dual(st) ? ' · XV-202A ' + (u.comps[0].inlet ? 'OPEN' : 'SHUT') + ' · XV-202B ' + (u.comps[1].inlet ? 'OPEN' : 'SHUT')
            : ' · XV-202 ' + (u.inlet ? 'OPEN' : 'SHUT')) + ' · LCV-202 ' + xfer2Short(st);
}
function ssGet(k) { try { return G.sessionStorage ? G.sessionStorage.getItem(k) : null; } catch (e) { return null; } }
function ssSet(k, v) { try { if (G.sessionStorage) G.sessionStorage.setItem(k, v); } catch (e) {} }
function track(name, params) { try { if (typeof G.h2oilTrack === 'function') G.h2oilTrack(name, params || {}); } catch (e) {} }
function nowMs() { try { if (G.performance && typeof G.performance.now === 'function') return G.performance.now(); } catch (e) {} return Date.now(); }
function hostEl(id) { try { return document.getElementById(id); } catch (e) { return null; } }
// readHost(id): canonical (imperial) value of a host input (K65: never the snapshot).
function readHost(id) {
    var U = unitsApi();
    if (U && unitsSys() === 'metric' && typeof U.readInput === 'function') {
        try { var v = U.readInput(id); if (isNum(v)) return v; } catch (e) {}
    }
    var el = hostEl(id);
    return el ? parseFloat(el.value) : NaN;
}
// setHostInput(id, canonical, cat, evt): write a canonical value into a host input and let the host recalc.
function setHostInput(id, canonical, cat, evt) {
    var el = hostEl(id);
    if (!el) return false;
    var U = unitsApi();
    var tagged = !!(el.getAttribute && el.getAttribute('data-wts-unit-cat'));
    var st = parseFloat(el.step), dp = (isNum(st) && st > 0) ? clamp(Math.ceil(-Math.log(st) / Math.LN10 - 1e-9), 0, 6) : 2;
    try {
        if (typeof canonical === 'string') el.value = canonical;
        else if (tagged && U && typeof U.runCanonical === 'function') {
            // Inside a canonical context an assignment is taken as imperial and shown converted (22-units).
            var cv = +canonical.toFixed(Math.max(dp, 2));
            U.runCanonical(function () { el.value = String(cv); });
        } else {
            var v = canonical;
            if (cat && U && unitsSys() === 'metric' && typeof U.format === 'function') {
                try { var f = U.format(canonical, cat); if (f && isNum(+f.value)) v = +f.value; } catch (e2) {}
            }
            el.value = String(+v.toFixed(dp));
        }
        if (typeof Event === 'function') el.dispatchEvent(new Event(evt || 'input', { bubbles: true }));
    } catch (e) { console.warn('[WTS] host input', id, e); return false; }
    return true;
}

// ═══════════════════════════════════════════════════════════════════
// §E CONTROLLER
// ═══════════════════════════════════════════════════════════════════
function createController(vizEl, mopts) {
    var ctl = { disposed: false };
    var prefs = readPrefs();
    var mode = prefs.mode || '3d';
    var h3 = null, mountTok = 0, loading = false, failed = false, fails = [], okSince = 0, pendingRemount = false;
    // 6.3: h2 = the handle of a new 2D picture (null with today's drawing, which this file paints itself); h3Tok = the mount h3 came from;
    // failed2 = the 2D picture could not be built; forced = today's picture after an incomplete one (this page visit only)
    var h2 = null, h3Tok = 0, mountTok2 = 0, loading2 = false, failed2 = false, forced = {};
    var raf = 0, rafIsTimer = false, last = 0, t2d = 0, tHud = 0, tPub = 0, tSr = 0, tSlow = 0, tDraw = 0;
    var onScreen = true, dirty2d = true, flowGain = 1, dash = [0, 0, 0, 0, 0, 0, 0, 0];
    var bp = 'lg', isMax = false, reduced = false, lastDpr = 0;
    var listeners = [], timers = [], simHooks = [], lastU2 = false;   // lastU2: T-202 in the rig-up at the last rigup event
    var E = {};                          // DOM refs
    var cardId = null, cardRefs = null, menu = null, drawerOpen = false, drawerTab = 'alarms', drawerSig = '';
    var popGroup = null, keysOpen = false;
    var pointerInside = false, loadingVisMs = 0, loadStepT = 0, loadStep = 0;
    var trendBuf = { gas: [], oil: [], water: [], gor: [], bsw: [], gor2: [] };
    var stats = null, lowFpsSince = 0, lowFpsShown = false, lastLowPerf = false;
    var lastFlowInvalid = false, lastAlarmVersion = -1, lastSpeedLag = false;
    var injected = [], orig = null, cssInjected = false;
    var supported3d = null;

    // ── small DOM helpers ────────────────────────────────────────────
    function on(t, type, fn, o) { if (!t || !t.addEventListener) return; t.addEventListener(type, fn, o || false); listeners.push([t, type, fn, o || false]); }
    function later(fn, ms) { var id = setTimeout(function () { var i = timers.indexOf(id); if (i >= 0) timers.splice(i, 1); if (!ctl.disposed) fn(); }, ms); timers.push(id); return id; }
    function mk(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
    function q(sel, root) { return (root || vizEl).querySelector(sel); }
    function setText(el, s) { if (el && el.__t !== s) { el.textContent = s; el.__t = s; } }
    function setHTML(el, s) { if (el && el.__h !== s) { el.innerHTML = s; el.__h = s; } }
    function setAttr(el, k, v) { if (el && el.getAttribute(k) !== v) el.setAttribute(k, v); }
    function show(el, v) { if (el && el.hidden === !!v) el.hidden = !v; }
    function state() { return _sim ? _sim.getState() : null; }
    function btn(act, inner, o) {
        o = o || {};
        return '<button type="button" data-wts-ui class="wtsl-b' + (o.cls ? ' ' + o.cls : '') + '" data-act="' + act + '"' +
            (o.v != null ? ' data-v="' + esc(o.v) + '"' : '') + ' aria-label="' + esc(o.label || '') + '" title="' + esc(o.title || o.label || '') + '"' +
            (o.pressed != null ? ' aria-pressed="' + (o.pressed ? 'true' : 'false') + '"' : '') +
            (o.menu ? ' aria-haspopup="true" aria-expanded="false"' : '') + '>' + inner + '</button>';
    }

    // ── build ───────────────────────────────────────────────────────
    function injectCss() {
        if (hostEl('wtsl-css')) return;
        var s = document.createElement('style'); s.id = 'wtsl-css'; s.textContent = CSS;
        (document.head || document.documentElement).appendChild(s);
        cssInjected = s;
    }
    function buildDom() {
        var hostCard = vizEl.closest ? (vizEl.closest('.wtsl-card') || vizEl.parentElement) : vizEl.parentElement;
        var v2 = vizEl.querySelector('#wts_view2d') || hostEl('wts_view2d');
        orig = { v2: v2, parent: v2 && v2.parentNode, next: v2 && v2.nextSibling, card: hostCard,
            cardPad: hostCard ? hostCard.style.padding : '', title: hostCard ? hostCard.querySelector('.card-title.wts-vh') : null, vizCls: vizEl.className, vizMode: vizEl.getAttribute('data-mode') };
        if (hostCard) { hostCard.classList.add('wtsl-card--live'); hostCard.style.padding = '0'; }
        vizEl.classList.add('wtsl-viz');
        vizEl.setAttribute('data-rp-nosnap', '');
        vizEl.setAttribute('role', 'region');
        vizEl.setAttribute('aria-label', 'Live well test simulation');

        // Toolbar
        var tb = mk('div', 'wtsl-tb rp-skip');
        tb.id = 'wtsl_tb'; tb.setAttribute('role', 'toolbar'); tb.setAttribute('aria-label', 'Live simulation controls'); tb.setAttribute('data-wts-ui', '');
        tb.innerHTML =
            '<span class="wtsl-brand wtsl-hide-sm wtsl-hide-md" data-s="run"><i class="wtsl-dot"></i><span class="bt">LIVE 3D</span></span>' +
            '<div class="wtsl-segc" role="group" aria-label="View mode">' +
                '<button type="button" data-wts-ui data-act="mode3d" aria-pressed="true" title="3D view (V)">3D</button>' +
                '<button type="button" data-wts-ui data-act="mode2d" aria-pressed="false" title="2D schematic (V)">2D</button></div>' +
            '<span class="wtsl-sep wtsl-hide-sm"></span>' +
            btn('play', ICON.pause, { cls: 'ic', label: 'Pause', title: 'Pause (Space)', pressed: true }) +
            '<div class="wtsl-speeds" role="group" aria-label="Simulation speed">' +
                SPEEDS.map(function (s) { return btn('speed', '×' + s, { v: s, label: 'Speed ' + s + ' times', title: s === 1 ? 'Real time' : s + '× real time' }); }).join('') + '</div>' +
            btn('speedcycle', '×10', { cls: 'wtsl-speedchip', label: 'Simulation speed', title: 'Simulation speed ([ / ])' }) +
            btn('resetmenu', ICON.reset + '<span class="wtsl-txt-md">Reset</span>' + ICON.caret, { cls: 'wtsl-hide-sm', label: 'Reset', title: 'Reset the test (R)', menu: 1 }) +
            '<span class="wtsl-sep wtsl-hide-sm"></span>' +
            btn('esd', 'ESD', { cls: 'wtsl-esd', label: 'ESD', title: 'Trip the ESD valve SDV-101 (E)' }) +
            btn('scen', ICON.scen + '<span class="wtsl-txt-md">Scenarios</span>' + ICON.caret, { cls: 'wtsl-hide-sm', label: 'Scenarios', title: 'Fault scenarios', menu: 1 }) +
            btn('rigmenu', ICON.rig + '<span class="wtsl-txt-rig">Rig-up</span>' + ICON.caret, { cls: 'wtsl-hide-sm', label: 'Rig-up', title: 'Rig-up: equipment in or out of the spread', menu: 1 }) +
            btn('alarms', ICON.bell + '<span class="wtsl-txt-md wtsl-hide-sm">Alarms</span><span class="wtsl-badge" hidden>0</span>', { label: 'Alarms', title: 'Alarms and events' }) +
            '<span class="wtsl-sep wtsl-hide-sm wtsl-cap"></span>' +
            btn('viewmenu', ICON.cam + '<span class="wtsl-txt-md">View</span>' + ICON.caret, { cls: 'wtsl-hide-sm wtsl-cap', label: 'View', title: 'Views (0–5) and choice of the picture', menu: 1 }) +
            btn('colour', ICON.drop + '<span class="wtsl-txt-md">Colour</span>' + ICON.caret, { cls: 'wtsl-hide-sm wtsl-cap', label: 'Colour', title: 'Colour overlay', menu: 1 }) +
            btn('labels', ICON.tag + '<span class="wtsl-txt-md">Labels</span> <small>All</small>' + ICON.caret, { cls: 'wtsl-hide-sm wtsl-cap', label: 'Labels', title: 'Labels: All / Equipment / Off (L cycles)', menu: 1 }) +
            btn('legend', ICON.legend + '<span class="wtsl-txt-md">Legend</span>', { cls: 'wtsl-hide-sm', label: 'Legend', title: 'Legend', pressed: false }) +
            btn('trends', ICON.trends + '<span class="wtsl-txt-md">Trends</span>', { cls: 'wtsl-hide-sm', label: 'Trends', title: 'Trends', pressed: false }) +
            btn('quality', ICON.gem + '<span class="wtsl-txt-md">Quality</span>' + ICON.caret, { cls: 'wtsl-hide-sm wtsl-cap', label: 'Quality', title: 'Rendering quality', menu: 1 }) +
            '<span class="wtsl-sp"></span>' +
            btn('max', ICON.max + '<span class="wtsl-txt-md">Max</span>', { cls: 'wtsl-hide-sm wtsl-maxb', label: 'Max', title: 'Maximise (F)' }) +
            btn('more', ICON.more, { cls: 'ic wtsl-only-sm', label: 'More', title: 'More controls', menu: 1 });
        // Alarm pill / banner
        var al = mk('div', 'wtsl-alarm rp-skip'); al.id = 'wtsl_alarm'; al.setAttribute('data-wts-ui', ''); al.hidden = true;
        // Stage
        var stage = mk('div', 'wtsl-stage'); stage.id = 'wtsl_stage'; stage.setAttribute('aria-describedby', 'wtsl_sr');
        var v3 = mk('div', 'wtsl-view3d'); v3.id = 'wtsl_view3d';
        var sh2 = mk('div', 'wtsl-sheet'); sh2.id = 'wtsl_sheet';                       // the box of a new 2D picture
        stage.appendChild(v3); stage.appendChild(sh2);
        if (v2) { v2.classList.add('wtsl-view2d'); stage.appendChild(v2); }
        var paused = mk('div', 'wtsl-paused rp-skip', 'PAUSED'); paused.hidden = true;
        var loadEl = mk('div', 'wtsl-loading rp-skip',
            '<div class="wtsl-lcard" role="status" aria-live="polite"><div class="ttl">Live 3D</div><div class="st">Loading 3D engine…</div>' +
            '<div class="wtsl-shim"></div><div class="slow" hidden>Still loading (slow connection)…</div>' +
            '<button type="button" data-wts-ui class="wtsl-link" data-act="use2d">Use 2D</button></div>');
        loadEl.id = 'wtsl_loading'; loadEl.hidden = true;
        var notice = mk('div', 'wtsl-notice rp-skip'); notice.id = 'wtsl_notice'; notice.hidden = true; notice.setAttribute('role', 'status');
        var toasts = mk('div', 'wtsl-toasts rp-skip'); toasts.id = 'wtsl_toast'; toasts.setAttribute('aria-live', 'polite');
        var card = mk('div', 'wtsl-icard rp-skip'); card.id = 'wtsl_card'; card.hidden = true; card.setAttribute('data-wts-ui', '');
        card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Equipment details');
        var legend = mk('div', 'wtsl-legend rp-skip'); legend.id = 'wtsl_legend'; legend.hidden = true;
        var trends = mk('div', 'wtsl-trends rp-skip'); trends.id = 'wtsl_trends'; trends.hidden = true;
        // the 'ds' cell (DS-101 accumulator sand · ΔP) is shown only while DS-101 is in the rig-up
        trends.innerHTML = [['sep', 'Sep P vs SP'], ['lvl', 'Bucket · interface'], ['surge', 'Surge A · B'], ['gt', 'Gauge A · B'], ['ds', 'Desander sand · ΔP']].map(function (t) {
            return '<div class="wtsl-tr" data-k="' + t[0] + '"' + (t[0] === 'ds' ? ' hidden' : '') + '><div class="l"><span>' + t[1] + '</span><b></b></div><canvas class="wtsl-cvs" width="160" height="40"></canvas></div>';
        }).join('');
        var drawer = mk('div', 'wtsl-drawer rp-skip'); drawer.id = 'wtsl_drawer'; drawer.hidden = true; drawer.setAttribute('data-wts-ui', '');
        drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-label', 'Alarms and events');
        var fsb = mk('button', 'wtsl-fsbtn rp-skip', ICON.max); fsb.type = 'button'; fsb.setAttribute('data-wts-ui', ''); fsb.setAttribute('data-act', 'max');
        fsb.setAttribute('aria-label', 'Maximise'); fsb.title = 'Maximise';
        var keys = mk('div', 'wtsl-keys rp-skip'); keys.hidden = true; keys.setAttribute('role', 'dialog'); keys.setAttribute('aria-label', 'Keyboard shortcuts');
        [paused, loadEl, notice, toasts, legend, trends, card, drawer, fsb, keys].forEach(function (e) { stage.appendChild(e); });
        // HUD
        var hud = mk('div', 'wtsl-hud rp-skip'); hud.id = 'wtsl_hud'; hud.setAttribute('data-wts-ui', ''); hud.setAttribute('aria-label', 'Live readings');
        hud.innerHTML = hudHtml();
        var sr = mk('div', 'wtsl-sr rp-skip'); sr.id = 'wtsl_sr'; sr.setAttribute('aria-live', 'polite');

        // Order: toolbar, pill, stage, HUD, sr (the host canvas wrapper now lives in the stage)
        [tb, al, stage, hud, sr].forEach(function (e) { vizEl.appendChild(e); injected.push(e); });
        E = { tb: tb, alarm: al, stage: stage, view3d: v3, sheet: sh2, view2d: v2, cv: v2 ? v2.querySelector('canvas') : hostEl('wts_cv'),
            paused: paused, loading: loadEl, notice: notice, toasts: toasts, card: card, legend: legend, trends: trends,
            drawer: drawer, fsb: fsb, keys: keys, hud: hud, sr: sr,
            brand: q('.wtsl-brand', tb), brandT: q('.wtsl-brand .bt', tb), m3: q('[data-act=mode3d]', tb), m2: q('[data-act=mode2d]', tb),
            play: q('[data-act=play]', tb), speedchip: q('[data-act=speedcycle]', tb), esd: q('[data-act=esd]', tb),
            alarms: q('[data-act=alarms]', tb), badge: q('.wtsl-badge', tb), labels: q('[data-act=labels] small', tb),
            legendB: q('[data-act=legend]', tb), trendsB: q('[data-act=trends]', tb), maxB: q('.wtsl-maxb', tb) };
        E.speedBtns = Array.prototype.slice.call(tb.querySelectorAll('.wtsl-speeds [data-act=speed]'));
        if (E.cv && (!E.cv.getAttribute('aria-label') || E.cv.hasAttribute('data-a11y-auto'))) { E.cv.setAttribute('aria-label', 'Drawing of the well test spread'); E.cv.removeAttribute('data-a11y-auto'); }
        E.h = {};
        Array.prototype.forEach.call(hud.querySelectorAll('[data-h]'), function (e) { E.h[e.getAttribute('data-h')] = e; });
        buildRig(hostCard);
    }
    // ── Rig-up card: a page card right below the live view (outside the HMI) with one switch per item ──
    function buildRig(hostCard) {
        var parent = hostCard && hostCard.parentNode;
        if (!parent || !parent.insertBefore) return;
        var old = hostEl('wtsl_rigup'); if (old && old.parentNode) old.parentNode.removeChild(old);
        var c = mk('div', 'card wtsl-rig'); c.id = 'wtsl_rigup'; c.setAttribute('data-wts-ui', '');
        c.innerHTML = '<div class="card-title">Rig-up</div>' +
            '<div class="wtsl-rig-intro">Switch equipment in or out of the surface well-test spread. The flow path, pressures, temperatures, levels, rates, alarms and trips, ' +
            'the 2D schematic and the 3D view all follow. There is no pump between the surge tank and the gauge tank: the surge tanks transfer to the gauge tank on their own vessel pressure (LCV-201, LCV-202). ' +
            'Optional items (switched off by default) are added with their own switch.</div>' +
            '<div class="wtsl-rig-list"></div><div class="wtsl-rig-notes"></div>' +
            '<div class="wtsl-rig-foot"><button type="button" class="wtsl-rig-all" data-rig-act="all">Restore full rig-up</button></div>';
        parent.insertBefore(c, hostCard.nextSibling);
        E.rig = c; injected.push(c);
        on(c, 'click', onRigClick);
    }
    function onRigClick(ev) {
        var t = ev.target, b = t && t.closest ? t.closest('[data-rig],[data-rig-act]') : null;
        if (!b || b.disabled) return;
        if (b.getAttribute('data-rig-act') === 'all') { fullRig(); return; }
        rigToggle(b);
    }
    // the ONE rig-up change handler (Rig-up card switch and toolbar Rig-up menu row): flip the switch's request; a refused change
    // (an optional item's rule, e.g. T-202 the only open route) is toasted with the engine's reason and noted in the card
    function rigToggle(b) {
        var key = b && b.getAttribute('data-rig');
        if (!key || b.disabled) return false;
        var ok = setRig(key, b.getAttribute('aria-checked') !== 'true');
        if (ok === false) { var ru = (state() || {}).rigup, why = ru && typeof ru.refused === 'string' ? ru.refused : ''; if (why) toast('Rig-up change refused — ' + why, 'bad'); }
        refreshMenu();
        return ok;
    }
    // Rig-up rows model {it, inRig, asked, checked, dis, tip, txt, why} — the ONE place for the switch rules (locked items, CK-102 / T-202
    // needs, a refused T-202 removal, FS-401 with V-101 out); the Rig-up card and the toolbar Rig-up menu both render it
    function rigModel(st) {
        var ru = (st && st.rigup) || null, req = (_sim && typeof _sim.getRigup === 'function') ? _sim.getRigup() : null, items = rigItems();
        var refused = (ru && typeof ru.refused === 'string') ? ru.refused : '';
        // in / asked: core items are in unless false (older snapshots: in); optional items only when strictly true (older: out)
        var isIn = function (o, it) { return it.optional ? !!(o && o[it.key] === true) : (!o || o[it.key] !== false); };
        var nOut = 0, extras = [];
        var noSurge = !!(ru && ru.surge === false);
        var rows = items.map(function (it) {
            var inRig = isIn(ru, it), asked = isIn(req, it), dis = it.locked || !_sim, why = '';
            if (it.optional) {
                if (inRig) extras.push(it.tag);
                // release 4.1: under the chain rules T-202 may stand in for T-201 (RIGUP chainAlone), so its 'needs' does not disable it
                var alone = rigChain(st) && (it.chainAlone === true || it.key === 'surge2');
                if (it.needs && ru && ru[it.needs] === false && !alone) { dis = true; why = it.tag + ' needs ' + (TAG[it.needs] || it.needs) + ' in the rig-up'; }
                // §3.3: a refused T-202 removal (it is the only open route and T-201 cannot take the dumps) — the switch stays
                // disabled with the reason while the same change would still be refused
                if (it.key === 'surge2' && refused && inRig) { dis = true; why = refused; }
                var tipO = why || (asked ? 'Take ' + it.tag + ' out of the rig-up' : 'Add ' + it.tag + ' to the rig-up');
                // v1.5.0: CK-102 in the rig-up while the stream goes round H-101 (heater bypassed or H-101 out)
                var optTxt = inRig ? (it.key === 'heaterChoke' && ck2Bypassed(st) ? CK2_BYP : 'In service') : asked ? 'Out of line (see note)' : 'Not in the spread';
                return { it: it, inRig: inRig, asked: asked, checked: asked, dis: dis, tip: tipO, txt: optTxt, why: why };
            }
            if (!inRig) nOut++;
            var txt = it.locked ? 'In service (required)' : inRig ? (asked ? 'In service' : 'In service (kept, see note)')
                : asked ? 'Out of line (see note)' : (it.key === 'heater' || it.key === 'separator') ? 'Bypassed' : 'Out of rig-up';
            var tip = it.locked ? (it.why || 'Required') : (asked ? 'Take ' + it.tag + ' out of the rig-up' : 'Put ' + it.tag + ' back in the rig-up');
            // v1.5.0 (§8.3): the V-101 row follows the bypass destination; FS-401 may leave the rig-up with V-101 out only when the
            // whole stream goes to a production line (the tank relief then goes to vent)
            var sepOut = !!(ru && ru.separator === false), lineDest = sepByOf(st).dest === 'line';
            // release 4.1: the effective destination (rigup.dest: 'surge' falls back to 'flare' with no surge tank in); FS-401 is held in
            // only while the stream goes to the burner / flare line
            var effDest = ru && typeof ru.dest === 'string' ? ru.dest : sepByOf(st).dest, surgeDest = effDest === 'surge', rt = rigRoute(st, it.key);
            // review 4.1: with V-101 out and the stream to the burner / production line the tanks receive nothing — no route arrow on T-201
            var noTankFlow = it.key === 'surge' && sepOut && !surgeDest;
            if (!inRig && !asked && rt && it.key !== 'separator' && !noTankFlow) txt = (it.key === 'heater' ? 'Bypassed → ' : 'Out of rig-up → ') + rt;
            if (!inRig && !asked && noTankFlow) txt = 'Out of rig-up · no liquid to the tanks (V-101 out)';
            if (it.key === 'separator' && !inRig && !asked) txt = 'Bypassed → ' + (lineDest && !surgeDest ? 'production line' : surgeDest ? 'surge tank ' + (rt || surgeRecv(st)) : 'burner / flare line');
            if (it.key === 'flare') {
                if (sepOut && !lineDest && !surgeDest && inRig && !it.locked) { dis = true; tip = 'With V-101 out FS-401 stays in unless the well stream goes to a production line or the surge tank (choose it in the page input "With V-101 out, well stream to")'; }
                else if (sepOut && lineDest && !it.locked) { tip = asked ? 'Take FS-401 out: relief of the tanks goes to vent' : tip; if (!inRig && !asked) txt = 'Out of rig-up · relief of the tanks goes to vent'; }
                else if (sepOut && surgeDest && !it.locked) { tip = asked ? 'Take FS-401 out: the surge tank gas and relief go to the atmospheric vent (cold vent)' : tip; if (!inRig && !asked) txt = 'Out of rig-up · tank gas and relief go to vent (cold vent)'; }
            }
            return { it: it, inRig: inRig, asked: asked, checked: !!(it.locked || asked), dis: dis, tip: tip, txt: txt, why: it.locked ? (it.why || 'Required') : (dis ? tip : '') };
        });
        return { ru: ru, req: req, items: items, rows: rows, nOut: nOut, extras: extras, noSurge: noSurge, refused: refused };
    }
    function renderRig(st, force) {
        var c = E.rig; if (!c) return;
        var ru = (st && st.rigup) || null, req = (_sim && typeof _sim.getRigup === 'function') ? _sim.getRigup() : null;
        var xp = xferOf(st), items = rigItems();
        var tr = !xp ? '—' : rigOut(st, 'surge') ? 'not in use (no surge tank)' :
            'LCV-201 ' + xferShort(st) + (isNum(xp.dP_psi) ? ' · ΔP ' + fmtU(xp.dP_psi, 'pressure', 1) : '') + (boostOn(st) ? ' (surge tank pressure + P-201 booster)' : ' (surge tank pressure, no pump)');
        var x2s = rigIn(st, 'surge2') && st.surge2 && st.surge2.transfer;
        var refused = (ru && typeof ru.refused === 'string') ? ru.refused : '';
        var stDs = rigStatusDs(st), stU2 = rigStatusU2(st);           // status rows (only while the item is in; reach the page report)
        var sig = (ru ? ru.sig + '|' + (ru.notes || []).join('|') : '-') + '|' + JSON.stringify(req) + '|' + tr + '|' + !!_sim +
            (x2s ? '|' + [x2s.on, x2s.tripped, x2s.failed, isNum(x2s.dP_psi) ? fmtU(x2s.dP_psi, 'pressure', 1) : ''].join(',') : '') +
            '|' + refused + '|' + stDs + '|' + stU2 +
            '|' + ck2Bypassed(st) + '|' + rigOut(st, 'separator') + '|' + sepByOf(st).dest + '|' + sepByOf(st).P_psig + '|' + ventOn(st) + '|' + unitsSys();   // v1.5.0
        if (ru && (ru.routing || ru.routes || ru.dest)) sig += '|' + ru.routing + '|' + ru.dest + '|' + JSON.stringify(ru.routes || null) + '|' + sepByOf(st).recv;   // release 4.1 chain
        if (!force && c.__sig === sig) return;
        c.__sig = sig;
        var M = rigModel(st), nOut = M.nOut, extras = M.extras, noSurge = M.noSurge;
        var rows = M.rows.map(function (m) {
            var it = m.it;
            if (it.optional) {
                // out → rp-skip (not 'off'): a default page report keeps exactly the v3.3 rows
                return '<div class="rrow wtsl-rig-row opt' + (m.inRig ? '' : ' rp-skip') + '" data-k="' + esc(it.key) + '"><span class="rl">' + esc(it.tag) + ' · ' + esc(it.name) + '</span>' +
                    '<span class="rv">' + esc(m.txt) + '</span><button type="button" class="wtsl-sw" role="switch" data-rig="' + esc(it.key) + '" aria-checked="' + m.checked + '"' +
                    ' aria-label="' + esc(it.tag + ' ' + it.name + ' in the rig-up') + '" title="' + esc(m.tip) + '"' + (m.dis ? ' disabled' : '') + '><i></i></button></div>';
            }
            return '<div class="rrow wtsl-rig-row' + (m.inRig ? '' : ' off') + '" data-k="' + esc(it.key) + '"><span class="rl">' + esc(it.tag) + ' · ' + esc(it.name) + (it.old ? '<span class="wts-vh">' + esc(it.old) + '</span>' : '') + '</span>' +
                '<span class="rv">' + esc(m.txt) + '</span><button type="button" class="wtsl-sw" role="switch" data-rig="' + esc(it.key) + '" aria-checked="' + m.checked + '"' +
                ' aria-label="' + esc(it.tag + ' ' + it.name + ' in the rig-up') + '" title="' + esc(m.tip) + '"' + (m.dis ? ' disabled' : '') + '><i></i></button></div>';
        });
        rows.push('<div class="rrow wtsl-rig-row info"><span class="rl">Configuration</span><span class="rv">' + (nOut ? nOut + ' item' + (nOut > 1 ? 's' : '') + ' out of the rig-up' : 'Full rig-up') +
            (extras.length ? ' · with ' + esc(extras.join(' / ')) : '') + '</span></div>');
        rows.push('<div class="rrow wtsl-rig-row info"><span class="rl">' + (boostOn(st) ? 'T-201 → P-201 transfer' : 'T-201 → T-301 transfer') + '</span><span class="rv">' + esc(tr) + '</span></div>');
        if (rigIn(st, 'surge2') && !noSurge) {
            var x2 = st.surge2 && st.surge2.transfer;
            var tr2 = !x2 ? '—' : 'LCV-202 ' + (x2.failed ? 'STUCK SHUT' : x2.tripped ? 'TRIP' : x2.on ? 'OPEN' : 'SHUT') + (isNum(x2.dP_psi) ? ' · ΔP ' + fmtU(x2.dP_psi, 'pressure', 1) : '');
            rows.push('<div class="rrow wtsl-rig-row info"><span class="rl">T-202 → T-301 transfer (LCV-202)</span><span class="rv">' + esc(tr2) + '</span></div>');
        }
        if (stDs) rows.push('<div class="rrow wtsl-rig-row info" data-k="ds-status"><span class="rl">DS-101</span><span class="rv">' + esc(stDs) + '</span></div>');
        if (stU2) rows.push('<div class="rrow wtsl-rig-row info" data-k="t202-status"><span class="rl">T-202</span><span class="rv">' + esc(stU2) + '</span></div>');
        setHTML(q('.wtsl-rig-list', c), rows.join(''));
        var notes = ((ru && ru.notes) || []).slice();
        if (refused && notes.indexOf(refused) < 0) notes.push(refused);
        setHTML(q('.wtsl-rig-notes', c), notes.map(function (n) { return '<div class="wtsl-rig-note"><b>Note</b>' + esc(n) + '</div>'; }).join(''));
        // Full rig-up: every CORE item in (optional items are left as they are)
        var all = q('.wtsl-rig-all', c); if (all) all.disabled = !_sim || !!(ru && ru.full && (!req || items.filter(function (it) { return !it.optional; }).every(function (it) { return req[it.key] !== false; })));
    }
    function hudHtml() {
        function item(k, label, cls, tip) {
            return '<div class="wtsl-hi ' + (cls || '') + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><span class="wtsl-hl"><span data-h="' + k + 'L">' + label + '</span><i data-h="' + k + 'U"></i></span>' +
                '<span class="wtsl-hv' + (/^p/.test(k) ? ' p' : '') + '"><span data-h="' + k + '">—</span>' +
                (/^r/.test(k) ? '<span class="wtsl-ha" data-h="' + k + 'A"></span>' : '') + '</span></div>';
        }
        return '<div class="wtsl-hgrid">' +
            '<div class="wtsl-hg"><div class="wtsl-clock"><small>T+</small><span data-h="clock">00:00:00</span></div>' +
                '<div class="wtsl-hst">' + btn('speedcycle', '×10', { label: 'Simulation speed', title: 'Cycle simulation speed ([ / ])' }).replace('class="wtsl-b"', 'class="wtsl-b" data-h="spd"') +
                '<span class="wtsl-state" data-h="state" data-s="run">RUNNING</span></div></div>' +
            '<div class="wtsl-hg wtsl-hgb" role="button" tabindex="0" data-act="tile" data-v="press" aria-label="Pressures: details and Design vs live"><div class="wtsl-hrow">' + item('pWh', 'WHP') + item('pCk', 'Choke in→out') +
                '<div class="wtsl-hi wtsl-hsep"><span class="wtsl-hl"><span data-h="pSepL">Sep</span><i data-h="pSepU"></i></span><span class="wtsl-hv p"><span data-h="pSep">—</span></span>' +
                '<div class="wtsl-sepbar" data-h="sepbar" title="Separator pressure vs setpoint: green ±5 psi band, amber = PAH, red = PSHH"><div class="band"></div><div class="tk" style="background:#d29922"></div><div class="tk" style="background:#f85149"></div><div class="mk"></div></div></div>' +
                item('pSu', 'Surge') + '</div></div>' +
            '<div class="wtsl-hg wtsl-hgb" role="button" tabindex="0" data-act="tile" data-v="rates" aria-label="Rates: details and Design vs live"><div class="wtsl-hrow">' + item('rG', 'Gas', '', HUD_GAS_TIP) + item('rO', 'Oil') + item('rW', 'Water') + item('rR', 'GOR', 'h-gor', HUD_GOR_TIP) + item('rB', 'BS&amp;W', 'h-bsw') + '</div>' +
                '<div class="wtsl-hsub" data-h="rRs" hidden title="' + esc(HUD_GOR_TIP) + '"></div></div>' +
            '<div class="wtsl-hg g-cum" title="Totals since test start (T+0)"><div class="wtsl-hrow">' + item('cO', 'Cum oil') + item('cW', 'Water') + item('cG', 'Gas') + item('cF', 'Flared') +
                // v1.5.0: V-101 out to a production line / FS-401 out (hidden otherwise)
                (item('cL', 'To production line', 'h-line') + item('cV', 'To vent', 'h-vent')).replace(/<div class="wtsl-hi /g, '<div hidden class="wtsl-hi ') + '</div></div>' +
            '<div class="wtsl-hg"><div class="wtsl-tl" data-h="tSu">Surge —</div><div class="wtsl-tl" data-h="tGt">A — · B —</div>' +
                '<div class="wtsl-tl" data-h="tDs" hidden></div>' +
                '<div class="wtsl-tl" data-h="tCu" hidden></div>' +
                '<div class="wtsl-tl al" data-h="tAl">● No active alarms</div></div>' +
            '</div>' +
            '<div class="wtsl-tiles">' +
                tile('clock') + tile('press') + tile('rates') + tile('water') + tile('tanks') + tile('alarm') +
            '</div>';
    }
    var TILE_ARIA = { clock: 'Time and speed', press: 'Pressures', rates: 'Rates', water: 'Water', tanks: 'Tanks', alarm: 'Alarms' };
    function tile(g) {
        return '<div class="wtsl-tile" role="button" tabindex="0" data-act="tile" data-v="' + g + '" aria-label="' + TILE_ARIA[g] + ': details"><span class="wtsl-hl" data-h="t_' + g + 'L"></span>' +
            '<span class="v" data-h="t_' + g + '">—</span><span class="v2" data-h="t_' + g + '2"></span></div>';
    }

    function revert() {
        try {
            if (orig && orig.v2 && orig.parent) {
                orig.v2.classList.remove('wtsl-view2d');
                if (orig.next && orig.next.parentNode === orig.parent) orig.parent.insertBefore(orig.v2, orig.next);
                else orig.parent.appendChild(orig.v2);
            }
            injected.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); });
            injected = [];
            if (menu && menu.el && menu.el.parentNode) menu.el.parentNode.removeChild(menu.el);
            if (orig) {
                vizEl.className = orig.vizCls;
                if (orig.vizMode != null) vizEl.setAttribute('data-mode', orig.vizMode);
                if (orig.card) { orig.card.classList.remove('wtsl-card--live'); orig.card.style.padding = orig.cardPad; } if (orig.title) setText(orig.title, '');
            }
            if (cssInjected && cssInjected.parentNode) cssInjected.parentNode.removeChild(cssInjected);
        } catch (e) {}
    }

    // ── sim wiring ──────────────────────────────────────────────────
    function hookSim() {
        if (!_sim || simHooks.length) return;
        lastU2 = rigIn(state(), 'surge2');
        function h(evt, fn) { try { _sim.on(evt, fn); simHooks.push([evt, fn]); } catch (e) {} }
        h('alarm', function (p, s) {
            var list = (s && s.alarms) ? s.alarms.slice() : [];
            var present = false;
            for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === p.id) { present = true; break; }
            if (!present && p && p.id) list.push(p);
            _alarmMap = alarmReduce(_alarmMap, list, s ? s.t : 0, null);
            if (s) lastAlarmVersion = s.alarmVersion;
            poke(); refreshNow(s);
        });
        h('clear', function (p, s) { _alarmMap = alarmReduce(_alarmMap, (s && s.alarms) || [], s ? s.t : 0, null); poke(); refreshNow(s); });
        h('trip', function (p, s) {
            var why = p && p.manual ? '' : capWhy(s, p && p.cause);
            // with a new picture the alarm line stands beside the message and tells the same
            if (classicNow() || bp === 'sm') toast(p && p.manual ? 'ESD closed manually' : 'ESD TRIPPED — ' + (p && p.msg ? p.msg : '') + (why ? ' (' + why + ')' : ''), p && p.manual ? '' : 'bad');
            poke(); refreshNow(s);
        });
        h('esdReset', function (p, s) {
            // the separator dump route: T-201 inlets, or (no surge tank in the rig-up) the T-301 inlets
            var noSep = rigOut(s, 'separator'), noSurge = rigOut(s, 'surge'), C = s && s.surge && s.surge.comps, T = s && s.gauge && s.gauge.tanks;
            var shutU = !noSep && !noSurge && !!(C && C[0] && !C[0].inlet && !C[1].inlet), shutG = !noSep && noSurge && !rigOut(s, 'gauge') && !!(T && T[0] && !T[0].inlet && !T[1].inlet);
            toast('ESD reset — reopening' + (shutU ? ' · XV-201A/B still shut: open a T-201 inlet' : shutG ? ' · XV-301A/B still shut: open a T-301 inlet' : ''), shutU || shutG ? 'bad' : 'ok'); poke(); refreshNow(s);
        });
        h('switch', function (p) { toast('Gauge tank switched to ' + (p && p.tag ? p.tag : '') + (p && p.forced ? ' (manual)' : '')); poke(); });
        h('batch', function (p) {
            if (!p) return;
            toast('Batch ' + p.n + ' ' + (p.tag || '') + ': ' + fmtU(p.oil_stb, 'oilVolume') + ' · ' + fmtU(p.oilRate_stbd, 'oilRate'), 'ok');
            poke();
        });
        h('fault', function (p) {
            var arm = p && p.on ? faultArmed(state(), p.id) : '';
            toast(faultLabel(p && p.id) + ' ' + (p && p.on ? (arm ? 'armed: acts when ' + arm + ' is added to the rig-up' : 'ON') : 'OFF'), p && p.on && !arm ? 'bad' : '');
            poke();
        });
        // DS-101 dump sequence (start, each phase, held, resume, abort, end, fail)
        h('dump', function (p) {
            // one toast per dump event that needs the operator (start, held, resume, abort, failure, end); the steps in between are
            // shown by the card, the HUD and the inset, so they do not stack toasts over the card
            var bad = p && p.msg && (p.phase === 'held' || /fail|not bled|did not open/i.test(p.msg));
            if (p && p.msg && (bad || p.phase === 'idle' || /dump (started|resumed|aborted)/.test(p.msg))) toast(p.msg, bad ? 'bad' : p.phase === 'idle' ? 'ok' : '');
            poke(); resig();
        });
        h('reset', function (p) { _alarmMap = {}; toast('Test reset (' + (p && p.mode ? p.mode : 'steady') + ')'); poke(); });
        // v1.5.0 cushion unload (start, stall, un-stall, breakthrough, tail, done)
        h('cushion', function (p) { if (p && p.msg) toast(p.msg, p.phase === 'stalled' ? 'bad' : p.phase === 'done' ? 'ok' : ''); poke(); if (E.cush) E.cush.__sig = ''; });
        // lineup changes (manual or automatic) persist in the prefs; automatic diverts are announced
        h('control', function (p) { saveCtl(p); poke(); if (cardRefs && cardRefs.act) cardRefs.act.__sig = ''; });
        h('divert', function (p) { if (p && p.msg) toast(p.msg.replace(/^T-[23]01 /, '')); });
        h('suction', function (p) { if (p && p.msg) toast(p.msg, 'bad'); poke(); });
        h('pumpTrip', function (p) { toast((p && p.action ? p.action.replace(/transfer shut$/, 'transfer SHUT') : 'LCV-201 transfer SHUT') + ' (trip) — ' + (p && p.msg ? p.msg : ''), 'bad'); poke(); resig(); });
        h('pumpReset', function (p) { toast(p && p.msg ? p.msg : 'LCV-201 trip reset', 'ok'); poke(); resig(); });
        h('rigup', function (p) { if (p && p.rig && typeof _sim.getRigup === 'function') { try { writeRig(_sim.getRigup()); } catch (e) {} }
            if (p && p.rig) hostResults(p.rig);           // v1.5.0: display only — never calcWTS (no wts:calc, no setFlow; §4.5)
            // final pass: T-202 enters empty, XV-202 shut, route T-201 — say how to use it (an action opens its card)
            var u2 = rigIn(state(), 'surge2'), u2New = u2 && !lastU2; lastU2 = u2;
            if (u2New) toast(u2Dual(state()) ? U2_IN_TXT : U2_IN_TXT1, '', [['Open T-202', 'toast-card', 'surge2']], 8000);
            else if (p && p.msg) toast(rigMsgTxt(p.msg, state()));
            poke(); resig(); renderRig(state(), true); refreshMenu(); });
    }
    // review 4.1: the engine's FS-401 text is fixed ('gas to export'); under the chain it follows where the gas really goes
    function rigMsgTxt(msg, st) {
        var m = String(msg).replace(/^Rig-up: /, 'Rig-up — ');
        if (rigChain(st) && rigOut(st, 'flare')) {
            var fs = bypSurge(st) ? 'out of the rig-up (tank gas and relief to the atmospheric vent)'
                : rigOut(st, 'separator') ? 'out of the rig-up (relief of the tanks to vent)'
                : 'out of the rig-up (HP gas to export, LP / relief to vent)';
            m = m.replace('FS-401 out of the rig-up (gas to export)', 'FS-401 ' + fs);
        }
        return m;
    }
    function unhookSim() {
        if (_sim) simHooks.forEach(function (x) { try { _sim.off(x[0], x[1]); } catch (e) {} });
        simHooks = [];
    }
    function poke() { dirty2d = true; tHud = 0; }
    function resig() { if (cardRefs && cardRefs.act) cardRefs.act.__sig = ''; if (E.vin) E.vin.__sig = ''; }
    function saveCtl(p) {
        if (!_sim || typeof _sim.getControls !== 'function') return;
        // a hand change (not automatic; a line-up item, not a trip reset) marks its group as the operator's choice
        if (p && !p.auto && CTL_GROUPS.indexOf(p.eq) >= 0 && CTL_USER_WHAT[p.what]) { if (!prefs.ctlUser) prefs.ctlUser = {}; prefs.ctlUser[p.eq] = true; }
        if (!prefs.ctlUser) prefs.ctlUser = {};
        try {
            var c = _sim.getControls(), old = prefs.ctl;
            // v3.3.4: automatic changes (auto-divert, an LSHH-201 closure, a trip) do not persist: the saved part of that group
            // stays the operator's last hand line-up, so a reload restores what the operator chose, not where the automation left it
            // (a group never set by hand is not restored anyway, so its part simply follows the engine)
            // Per group: only a hand change to that group replaces its saved part; any other event (an automatic one, or a hand
            // change to another group) keeps the saved part as it was (review round 2: a later gauge toggle used to save the
            // auto-diverted T-201 line-up)
            // Only a hand line-up event (CTL_USER_WHAT: not a trip reset, a dump or an automatic change) is the group's own. A hand
            // 'options' / 'auto' change merges only its fields into the saved part (its saved inlets / suction / route / bypass stay:
            // after an auto-divert the live inlets are the automation's); 'inlet', 'suction', 'bypass', 'route' replace the whole
            // part.
            // A group with no saved part falls back to the line-up the run started from (_ctlBase), never to the live part: the first
            // event of a run may be an auto-divert, and a later hand 'options' / 'auto' change must not adopt the diverted inlets
            // (final review). Only an 'inlet' / 'suction' / 'bypass' / 'route' hand change takes the live part as it is.
            CTL_GROUPS.forEach(function (g) {
                var own = !!(p && !p.auto && p.eq === g && CTL_USER_WHAT[p.what]);
                var sv = old && typeof old === 'object' && old[g] && typeof old[g] === 'object' ? old[g]
                    : (_ctlBase && _ctlBase[g] && typeof _ctlBase[g] === 'object' ? _ctlBase[g] : null);
                if (!sv) return;
                if (!own) { c[g] = deepClone(sv); return; }
                var keys = CTL_MERGE_KEYS[p.what];
                if (keys && c[g] && typeof c[g] === 'object') {
                    var m = deepClone(sv);
                    keys.forEach(function (k) { mergeKey(m, c[g], k); });
                    c[g] = m;
                }
            });
            prefs.ctl = c; writePrefs(prefs);
        } catch (e) {}
    }
    // Valve / suction / auto-divert operations (3D tap, 2D click, info-card buttons)
    // valve operations go through the EQV lookup: an unknown eq (or the desander, which has no inlet valve) does nothing
    // T-202: the two-compartment entry while the snapshot says compartments 2, else the single XV-202 (eqvOf)
    function eqvKind(eq, st) { var e = eqvOf(eq, st === undefined ? state() : st); return e ? e.kind : null; }
    function valveTag(eq, i, st) { var e = eqvOf(eq, st === undefined ? state() : st); return e && e.valves ? (e.valves[i ? 1 : 0] || e.valves[0]) : ''; }
    function eqObj(st, eq) { return st ? (eq === 'surge' ? st.surge : eq === 'gauge' ? st.gauge : eq === 'surge2' ? st.surge2 : null) : null; }
    function toggleValve(eq, i) {
        var st = state(), k = eqvKind(eq, st);
        if (k === 'single') { toggleSingle(eq); return; }
        if (k !== 'comps' && k !== 'tanks') return;
        if (!_sim || !st || typeof _sim.setValve !== 'function') return;
        var arr = function (s) { var o = eqObj(s, eq); return (o && (eq === 'gauge' ? o.tanks : o.comps)) || []; };
        if (eqOut(st, eq)) { toast(valveTag(eq, i, st) + ': ' + outTxt(eq), 'bad'); return; }      // 6.3: every tank, not only T-202
        var A0 = arr(st), open = !!(A0[i] && A0[i].inlet);
        var ok = false; try { ok = _sim.setValve(eq, i, !open); } catch (e) {}
        if (!ok) {                                // refused by the open permissive (compartment at high-high / latched trip)
            var lg = state().alarmLog || [], le = lg[lg.length - 1];
            if (le && le.id === 'VALVE' && /refused/.test(le.msg)) toast(le.msg, 'bad');
            else if (eq === 'surge2') toast(valveTag(eq, i, st) + ' ' + (open ? 'close' : 'open') + ' refused', 'bad');
            return;
        }
        // T-202: both inlets shut is its standby line-up; only a route left with no open inlet blocks the dumps
        var s2 = state(), A2 = arr(s2), both = eq === 'surge2' ? !!(s2.surge2 && s2.surge2.route === 'none') : !!(A2[0] && !A2[0].inlet && !A2[1].inlet);
        var c2 = A2[i], moving = !!(c2 && c2.moving);
        toast(valveTag(eq, i, s2) + (open ? (moving ? ' closing' : ' closed') : (moving ? ' opening' : ' opened')) +
            (c2 && c2.hold ? ' — held open until ' + valveTag(eq, 1 - i, s2) + ' is fully open' : '') +
            (both ? (eq === 'surge' ? ' — both T-201 inlets shut: separator dumps blocked' : eq === 'surge2' ? ' — no inlet open: separator dumps blocked' :
                ' — both T-301 inlets shut: ' + (rigOut(s2, 'surge') ? 'separator dumps blocked' : 'LCV-201 transfer blocked')) : ''), both ? 'bad' : '');
        poke(); resig();
    }
    // T-202 inlet XV-202 (one valve, own travel; open refused at LSHH-202 or while T-202 is out)
    function toggleSingle(eq) {
        var st = state(), u = eqObj(st, eq); if (!_sim || !u || typeof _sim.setValve !== 'function') return;
        var tag = valveTag(eq, 0);
        if (eqOut(st, eq)) { toast(tag + ': ' + (TAG[eq] || eq) + ' is not in the rig-up', 'bad'); return; }
        var open = !!u.inlet, ok = false;
        try { ok = _sim.setValve(eq, 0, !open); } catch (e) {}
        if (!ok) {
            var lg = (state() || {}).alarmLog || [], le = lg[lg.length - 1];
            toast(le && le.id === 'VALVE' && /refused/.test(le.msg) ? le.msg : tag + ' ' + (open ? 'close' : 'open') + ' refused', 'bad');
            return;
        }
        var u2 = eqObj(state(), eq) || {}, mv = !!u2.moving;
        toast(tag + (open ? (mv ? ' closing' : ' closed') : (mv ? ' opening' : ' opened')));
        poke(); resig();
    }
    // T-202 inlet route (make-before-break in the engine): 'surge' (T-201) | 'surge2' (T-202) | 'both'
    function setRoute(mode) {
        if (!_sim || typeof _sim.setSurgeRoute !== 'function' || ['surge', 'surge2', 'both'].indexOf(mode) < 0) return;
        var r = null; try { r = _sim.setSurgeRoute(mode); } catch (e) {}
        if (r && r.ok) toast(r.msg || ('Separator dumps → ' + routeTxt(mode)));
        else {
            // review 4.1: the engine words a refused 'both' as a T-201 refusal — name the route that was asked for
            var rm = (r && r.msg) || ('Route to ' + routeTxt(mode) + ' refused');
            if (mode === 'both') rm = rm.replace(/^route to T-201 refused/i, 'route to both tanks refused');
            toast(rm, 'bad');
        }
        poke(); resig();
    }
    // latched LCV-202 dry-run trip (LSLL-202): operator reset once above LSL
    function resetXfer2() {
        if (!_sim || typeof _sim.resetTrip !== 'function') return;
        var r = null; try { r = _sim.resetTrip('XFER2_DRYRUN'); } catch (e) {}
        if (r && !r.ok) toast('Cannot reset LCV-202 — ' + (r.blocking || []).join('; ').replace(/XFER2_DRYRUN: /g, ''), 'bad');
        poke(); resig();
    }
    // DS-101: dump sequence (confirmed), resume / abort a held dump, bypass line-up, auto-dump
    function dsRefusal(st) {
        if (!_sim || typeof _sim.dumpDesander !== 'function') return 'Simulator not running';
        if (!rigIn(st, 'desander')) return 'DS-101 is not in the rig-up';
        if (esdState(st) !== 'open') return 'ESD tripped: reset the ESD first';
        if (dumpBusy(st.desander)) return st.desander.dump.phase === 'held' ? 'Dump held: resume or abort it' : 'A dump is running';
        return '';
    }
    function askDump(anchor) {
        var st = state(), why = dsRefusal(st);
        if (why) { toast('Dump sand: ' + why, 'bad'); return; }
        confirmBox(anchor || (cardRefs && cardRefs.act) || E.esd, 'Dump DS-101 sand to the skip?',
            'The accumulator is isolated, bled to below ' + fmtU(50, 'pressureG', 0) + ', flushed and equalised (about 17 min); the well keeps flowing.', 'Dump sand',
            function () { dsCmd('start'); }, 'ds-dump');
    }
    function dsCmd(cmd) {
        if (!_sim || typeof _sim.dumpDesander !== 'function') return;
        var r = null; try { r = _sim.dumpDesander(cmd); } catch (e) {}
        if (!r || !r.ok) toast((cmd === 'start' ? 'Dump sand' : cmd === 'resume' ? 'Resume dump' : 'Abort dump') + ' refused' + (r && r.msg ? ' — ' + r.msg : ''), 'bad');
        else track('wts_ds_dump', { action: cmd });
        poke(); resig(); updateAll(state());
    }
    function dsSet(o, msg) {
        if (!_sim || typeof _sim.setDesander !== 'function') return;
        var ok = false; try { ok = _sim.setDesander(o); } catch (e) {}
        if (msg) toast(ok ? msg : msg + ' — refused', ok ? '' : 'bad');
        poke(); resig();
    }
    function toggleDsBypass() {
        var st = state(), d = st && st.desander; if (!d) return;
        if (!rigIn(st, 'desander')) { toast('HV-104: DS-101 is not in the rig-up', 'bad'); return; }
        dsSet({ bypass: !d.bypass }, d.bypass ? 'DS-101 back in line (HV-104 shut)' : dumpBusy(d) && d.dump.phase !== 'held' ? 'DS-101 bypassed: HV-104 open; the running dump continues'
            : 'DS-101 bypassed: HV-104 open, DS-101 blocked in (it stays pressurised until bled)');
    }
    function toggleDsAuto() {
        var st = state(), a = st && st.desander && st.desander.auto; if (!a) return;
        dsSet({ auto: { on: !a.on } }, 'DS-101 auto-dump ' + (a.on ? 'OFF' : 'ON'));
    }
    function stepDsAutoSp(dl) {
        var st = state(), a = st && st.desander && st.desander.auto; if (!a) return;
        dsSet({ auto: { on: !!a.on, sp: clamp(Math.round((num(a.sp, 0.8) + dl) * 100) / 100, 0.5, 0.95) } });
    }
    // LCV-201 (eq 'surge', default) or LCV-202 (eq 'surge2', two-compartment T-202 only) suction outlet SV-20xA / B
    function toggleSuction(i, eq) {
        var st = state(); if (!_sim || !st || typeof _sim.setSuction !== 'function') return;
        var u2 = eq === 'surge2';
        if (u2 && eqvKind('surge2', st) !== 'comps') return;          // one compartment: no suction choice
        if (eqOut(st, u2 ? 'surge2' : 'surge')) { toast((u2 ? 'LCV-202' : 'LCV-201') + ' suction: ' + outTxt(u2 ? 'surge2' : 'surge'), 'bad'); return; }
        var lcv = u2 ? 'LCV-202' : 'LCV-201', sv = u2 ? 'SV-202' : 'SV-201';
        var cur = (u2 ? st.surge2.suction : st.surge.suction) || 'both', me = i ? 'B' : 'A', other = i ? 'A' : 'B', next;
        if (cur === 'both') next = other; else if (cur === me) { toast(lcv + ' needs one outlet open — open ' + sv + other + ' first'); return; } else next = 'both';
        var ok = false; try { ok = u2 ? _sim.setSuction(next, 'surge2') : _sim.setSuction(next); } catch (e) {}
        if (ok) { toast(lcv + ' suction ' + (next === 'both' ? 'A + B' : next)); poke(); resig(); }
    }
    // card buttons: data-v 'A' | 'B' | 'both' (LCV-201) or 'surge2:A' … (LCV-202)
    function setSuction(v) {
        if (!_sim || typeof _sim.setSuction !== 'function') return;
        var p = String(v == null ? '' : v).split(':');
        try { if (p.length > 1) { if (p[0] === 'surge2' && eqvKind('surge2') === 'comps') _sim.setSuction(p[1], 'surge2'); } else _sim.setSuction(v); } catch (e) {}
        poke(); resig();
    }
    // latched LCV-201 transfer trips (LSHH-301, low-low): operator reset once the permissive is met
    function resetXfer() {
        if (!_sim || typeof _sim.resetTrip !== 'function') return;
        var r = null; try { r = _sim.resetTrip(); } catch (e) {}
        if (r && !r.ok) toast('Cannot reset ' + (rigOut(state(), 'surge') ? 'the LSHH-301 trip' : 'LCV-201') + ' — ' + (r.blocking || []).join('; ').replace(/LSHH_GT: |PUMP_DRYRUN: /g, ''), 'bad');
        poke(); resig();
    }
    // v3.3.4 CK-101 leg in service: the host input #wts_ckLeg (the host recalculates and sends the new flow, as a bean change)
    function setLeg(leg) {
        if (leg !== 'adj' && leg !== 'fixed') return false;
        var el = hostEl('wts_ckLeg');
        if (!el) { toast('No "Choke in service" input on the page', 'bad'); return false; }
        var cur = String(el.value) === 'fixed' ? 'fixed' : 'adj';
        if (cur !== leg) { setHostInput('wts_ckLeg', leg, null, 'change'); toast('CK-101 in service: ' + CK_LEGS[leg] + SETTLE_TXT); }
        if (cardRefs && cardRefs.act) cardRefs.act.__sig = '';
        later(function () { renderCardActions(state()); }, 0);
        return true;
    }
    // rig-up toggles (Rig-up card): out-of-rig equipment is bypassed in the sim, the 2D schematic and the 3D view
    function setRig(key, on) {
        if (!_sim || typeof _sim.setRigup !== 'function') return;
        var o = {}, r = null; o[key] = !!on;
        try { r = _sim.setRigup(o); } catch (e) {}
        poke(); renderRig(state(), true);
        return r;
    }
    function fullRig() {
        if (!_sim || typeof _sim.setRigup !== 'function') return;
        var o = {}; rigItems().forEach(function (it) { if (!it.optional) o[it.key] = true; });   // core items in; optional items as they are
        try { _sim.setRigup(o); } catch (e) {}
        poke(); renderRig(state(), true); refreshMenu();
    }
    function valveOpt(eq, o) { if (_sim && typeof _sim.setValveOptions === 'function') { try { _sim.setValveOptions(eq, o); } catch (e) {} poke(); resig(); } }
    function stepStroke(eq, d) {
        if (!eqvKind(eq) || eq === 'desander') return;
        var st = state(); if (eq === 'surge2' && eqOut(st, 'surge2')) { toast('Valve stroke: T-202 is not in the rig-up', 'bad'); return; }
        var o = eqObj(st, eq); if (o) valveOpt(eq, { strokeS: Math.max(0, Math.min(60, num(o.strokeS, 6) + d)) });
    }
    function toggleInterrupt() {
        var st = state(), on = !(st && st.gauge && st.gauge.allowInterrupt);
        valveOpt('gauge', { allowInterrupt: on });
        toast(on ? 'Auto-divert MAY interrupt a settling / draining batch' : 'Batches protected — auto-divert waits for a ready compartment', on ? 'bad' : '');
    }
    // T-202 compartment auto-divert (eq 'surge2div'; the 'surge2' auto is the T-201 ↔ T-202 auto route)
    // why the T-201 ↔ T-202 auto route cannot act: T-202 out, or T-201 out (nothing to route between); '' when it can
    function u2AutoBlock(st) { return eqOut(st, 'surge2') ? 'T-202 is not in the rig-up' : rigOut(st, 'surge') ? 'T-201 is out of the rig-up — no tank to route to' : ''; }
    function u2Div(st) { var u = st && st.surge2; return u && u.divert && typeof u.divert === 'object' ? u.divert : null; }
    function toggleDivert2() {
        var st = state(), d = u2Div(st); if (!_sim || !d || typeof _sim.setAutoDivert !== 'function' || eqvKind('surge2', st) !== 'comps') return;
        if (eqOut(st, 'surge2')) { toast('T-202 auto-divert: T-202 is not in the rig-up', 'bad'); return; }
        var on = !d.on; try { _sim.setAutoDivert('surge2', on, { divert: true }); } catch (e) {}
        toast('T-202 auto-divert ' + (on ? 'ON' : 'OFF')); poke(); resig();
    }
    function toggleAuto(eq) {
        if (eq === 'surge2div') { toggleDivert2(); return; }
        if (!eqvKind(eq) || eq === 'desander') return;
        var st = state(), o = eqObj(st, eq); if (!_sim || !o || typeof _sim.setAutoDivert !== 'function') return;
        var lbl = eq === 'surge' ? 'Surge tank auto-divert' : eq === 'surge2' ? 'T-201 ↔ T-202 auto route' : 'Gauge tank auto-divert';
        var why = eq === 'surge2' ? u2AutoBlock(st) : '';
        if (why) { toast(lbl + ': ' + why, 'bad'); return; }
        var a = o.auto, on = !(a && a.on), ok = null;
        try { ok = _sim.setAutoDivert(eq, on); } catch (e) {}
        // review 4.1: toast the state the engine reports after the call, not the state that was asked for
        var cc = null; try { cc = typeof _sim.getControls === 'function' ? _sim.getControls() : null; } catch (e1) {}
        var now = cc && cc[eq] && typeof cc[eq].auto === 'boolean' ? cc[eq].auto : (ok === false ? !on : on);
        toast(lbl + ' ' + (now ? 'ON' : 'OFF') + (now !== on ? ' (not changed)' : ''), now !== on ? 'bad' : ''); poke(); resig();
    }
    function stepAutoSp(eq, d) {
        if (eq === 'surge2div') {
            var s0 = state(), dv = u2Div(s0); if (!_sim || !dv || typeof _sim.setAutoDivert !== 'function' || eqvKind('surge2', s0) !== 'comps') return;
            try { _sim.setAutoDivert('surge2', !!dv.on, { divert: true, sp: Math.round((num(dv.sp, 0.8) + d) * 100) / 100 }); } catch (e) {}
            poke(); resig(); return;
        }
        if (!eqvKind(eq) || eq === 'desander') return;
        var st = state(), o = eqObj(st, eq); if (!_sim || !o || typeof _sim.setAutoDivert !== 'function') return;
        if (eq === 'surge2' && u2AutoBlock(st)) { toast('T-201 ↔ T-202 auto route: ' + u2AutoBlock(st), 'bad'); return; }
        var a = o.auto; if (!a) return;
        try { _sim.setAutoDivert(eq, !!a.on, { sp: Math.round((num(a.sp, 0.8) + d) * 100) / 100 }); } catch (e) {}
        poke();
    }
    // Immediate chrome refresh for safety-relevant events (ESD trip / reset), independent of the 4 Hz cadence.
    function refreshNow(s) { try { s = s || state(); updateToolbar(s); updatePill(s); } catch (e) {} }
    function createSim(flow) {
        var S = G.WTS_sim;
        if (!S || typeof S.create !== 'function') return;
        _sim = S.create(flow, { mode: 'steady', seed: (Date.now() & 0x7fffffff), speed: SPEEDS.indexOf(prefs.speed) >= 0 ? prefs.speed : 10, rigup: readRig(),
            fmt: function (v, cat, dp) { return fmtU(v, cat, dp); } });      // alarm / log texts in the active unit system
        _rigPending = false;
        var rc = ctlRestore(prefs);                // only the groups the operator set by hand (v3.3.4)
        if (rc && typeof _sim.setControls === 'function') { try { _sim.setControls(rc, { initial: true }); } catch (e) {} }
        // the line-up the run starts from (restored hand parts + engine defaults): the base a group with no saved part falls back to
        try { _ctlBase = typeof _sim.getControls === 'function' ? deepClone(_sim.getControls()) : null; } catch (e) { _ctlBase = null; }
        _lastFlowObj = flow;
        _resetPending = false;
        _alarmMap = {};
        hookSim();
        try { _sim.play(); } catch (e) {}
        poke();
    }
    function applyFlow(flow) {
        if (!flowValid(flow)) return;
        if (!_sim) { createSim(flow); return; }
        var prev = _lastFlowObj;
        if (flow !== prev) {
            _lastFlowObj = flow;
            _sim.setFlow(flow);
            var d = inputsDiff(prev, flow, typeof _sim.getRigup === 'function' ? _sim.getRigup() : null);
            for (var i = 0; i < d.length; i++) { try { _sim.logEvent(d[i][0], d[i][1]); } catch (e) {} }
        }
        if (_rigPending && typeof _sim.setRigup === 'function') {      // project Open / New: the saved rig-up (none = full)
            _rigPending = false;
            var rq = readRig() || {}, all = {};
            // a missing key takes the item's default (core in, optional out); an optional item is in only when strictly true
            rigItems().forEach(function (it) {
                var has = Object.prototype.hasOwnProperty.call(rq, it.key);
                all[it.key] = has ? (it.optional ? rq[it.key] === true : rq[it.key] !== false) : !it.optional;
            });
            try { _sim.setRigup(all); } catch (e) {}
        }
        if (_resetPending) { _resetPending = false; _alarmMap = {}; _sim.reset('steady'); }
        poke();
    }
    // ── page inputs and the running simulator ───────────────────────
    // The page recalculates 250 ms after every key stroke, so 200 typed over 150 reached the running test as 2, 20 and 200 psig and
    // disturbed it (vessel blown down, velocity and surge tank alarms). The steady results on the page still follow the typing; the
    // running simulator takes the value when the entry is finished: the change event (Enter, Tab, leaving the field, a spinner step, a
    // select). typing = the page input with an unfinished entry; held = a flow was calculated meanwhile and not used.
    // When the window or the tab loses the focus in the middle of an entry, the browser sends change and focusout as if the field had been
    // left. It is still the active element then and the user comes back to it: the entry stays open (windowLeft).
    var typing = null, held = false;
    function isPageInput(t) { return !!(t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName || '') && t.closest && t.closest('#pgBody') && !t.hasAttribute('data-wts-ui')); }
    function onEntryInput(e) { if (isPageInput(e.target) && document.activeElement === e.target) typing = e.target; }
    function windowLeft(t) { return document.activeElement === t && typeof document.hasFocus === 'function' && !document.hasFocus(); }
    function onEntryDone(e) { if (isPageInput(e.target) && !windowLeft(e.target)) typing = null; }          // capture phase: before the page's own change listener recalculates
    function onEntryLeave(e) { if (typing && e.target === typing && !windowLeft(typing)) endEntry(); }
    function onEntryKey(e) {                                                        // Enter: normally the change event has ended the entry by the time this runs
        var t = typing;
        if (t && e.target === t && e.key === 'Enter' && t.tagName === 'INPUT') later(function () { if (typing === t) endEntry(); }, 0);
    }
    // finished without a change event: the value is back to what it was, or the browser has sent the event already when the window lost the focus
    function endEntry() {
        var t = typing; typing = null;
        if (held && t.isConnected && typeof G.calcWTS === 'function') { try { G.calcWTS(); } catch (err) { console.warn('[WTS] live flow', err); } }
    }
    function onCalc(e) {
        var L = e && e.detail;
        dirty2d = true;
        if (typing && !typing.isConnected) typing = null;
        if (typing && _sim) {
            if (!held) toast('Press Enter to send the new value to the running simulator');
            held = true; return;
        }
        held = false;
        if (L && L.flow) { try { applyFlow(L.flow); } catch (err) { console.warn('[WTS] live flow', err); } }
    }

    // ── mode logic, 3D mount, fallback, recovery (§6.8) ─────────────
    // 6.3 one way to a picture
    function picId(kind) { return kind === '2d' && failed2 ? 'classic2d' : forced[kind] || pickPic(kind, prefs); }
    function isClassic2d() { return picId('2d') === 'classic2d'; }
    function flat2() { return mode === '2d' && isClassic2d(); }                   // today's 2D drawing is on show
    function hNow() { return mode === '3d' ? h3 : isClassic2d() ? null : h2; }    // the handle of the picture on show
    function each(list, fn) { list.forEach(function (h) { if (h) { try { fn(h); } catch (e) { console.warn('[WTS] picture', e); } } }); }
    function both(fn) { each([h3, h2], fn); }
    // what the picture on show can do (its caps); the full lists while a 3D picture is not there yet, nothing for today's 2D drawing
    var CAPS3 = { views: VIEWS, overlays: OVERLAYS.map(function (x) { return x[0]; }), labels: LABEL_MODES.map(function (x) { return x[0]; }), quality: QUALS.map(function (x) { return x[0]; }), orbit: true, zoom: false, options: [] },
        CAPS0 = { views: [], overlays: [], labels: [], quality: [], orbit: false, zoom: false, options: [] };
    function capsNow() { var h = hNow(); return (h && h.caps) || (mode === '3d' ? CAPS3 : CAPS0); }
    function named(list, ids) { return list.filter(function (x) { return Array.prototype.indexOf.call(ids || [], x[0]) >= 0; }); }
    // The legend, never two: a new picture has its own, and the Legend button works that one (its switch 'legend'); the box of the page belongs to
    // today's pictures, and to a new one that has no legend of its own
    function classicNow() { return picId(mode) === 'classic' + mode; }
    function ownKey() { var h = hNow(); return !classicNow() && (!h || Array.prototype.some.call(h.caps.options, function (o) { return o[0] === 'legend'; })); }     // a new picture that is not there yet counts as one with its own
    function keyNow() { var l = null, h = hNow(); if (!ownKey()) return { on: !!prefs.legend, fixed: false }; try { l = h && h.legend(); } catch (e) {} return { on: !!(l && l.shown), fixed: !!(l && l.fixed) }; }
    function pageKey() { return !!prefs.legend && !ownKey(); }
    function syncKey() { var v = pageKey(); if (E.legend.hidden === v) { show(E.legend, v); E.legend.__sig = ''; if (v) renderLegend(state()); } }
    // the switch of a picture: the stored choice, else its start value (third entry of caps.options; its own legend is on from the start)
    function optOn(op) { var p = prefs.picOpt; return p && p[op[0]] !== undefined ? p[op[0]] === true : op[2] !== undefined ? op[2] === true : op[0] === 'legend'; }
    function applyCaps() {
        var c = capsNow(), any = false, has = { viewmenu: c.views.length > 0 || c.zoom || c.options.length > 0 || picList(mode).length > 0, colour: c.overlays.length > 1, labels: c.labels.length > 1, quality: c.quality.length > 1 };
        var sig = JSON.stringify(has); if (E.tb.__caps === sig) return; E.tb.__caps = sig;
        Object.keys(has).forEach(function (k) { any = any || has[k]; q('[data-act=' + k + ']', E.tb).classList.toggle('wtsl-nocap', !has[k]); });
        q('.wtsl-sep.wtsl-cap', E.tb).classList.toggle('wtsl-nocap', !any);
        return true;
    }
    function canDo3d() {
        if (supported3d === null) {
            var W = G.WTS_3d, V = door();
            try { supported3d = V ? V.isSupported(picId('3d')) : !!(W && typeof W.isSupported === 'function' && W.isSupported()); } catch (e) { supported3d = false; }
        }
        return supported3d;
    }
    function noThreeMsg() { return G.WTS_3d ? '3D needs WebGL 2, which isn’t available on this device' : '3D view unavailable'; }
    function applyModeDom() {
        vizEl.setAttribute('data-mode', mode);
        vizEl.setAttribute('data-pic', picId(mode));
        if (orig.title) setText(orig.title, classicNow() ? '' : 'Process view');          // the heading of a new picture in the report; today's views are printed under "Charts", as ever
        if (mode === '2d' && !flat2()) vizEl.setAttribute('data-sheet', ''); else vizEl.removeAttribute('data-sheet');
        E.m3.classList.toggle('on', mode === '3d'); E.m3.setAttribute('aria-pressed', mode === '3d' ? 'true' : 'false');
        E.m2.classList.toggle('on', mode === '2d'); E.m2.setAttribute('aria-pressed', mode === '2d' ? 'true' : 'false');
        E.m3.disabled = !canDo3d() || failed;
        E.m3.title = !canDo3d() ? noThreeMsg() : failed ? '3D unavailable — use Retry' : '3D view (V)';
        setText(E.brandT, mode === '3d' ? 'LIVE 3D' : 'LIVE 2D');
        if (flat2()) { show(E.trends, prefs.trends2d); E.trends.classList.add('inflow'); }
        else { E.trends.classList.remove('inflow'); show(E.trends, prefs.trends); }
        syncKey(); applyCaps();
        fitBar(); layout2dTrends();
        pushInsets();
    }
    function setMode(m, why) {
        if (ctl.disposed) return;
        closeMenu();
        if (m === '2d') {
            mode = '2d';
            each([h3], function (h) { h.setPaused(true); });
            if (why === 'user') { prefs.mode = '2d'; writePrefs(prefs); }
            if (why === 'cancel') { mountTok++; hideLoading(true); prefs.mode = '2d'; writePrefs(prefs); }
            applyModeDom();
            show2d();
            if (why === 'user' || why === 'cancel') track('wts_viz_mode', { mode: '2d' });
            return;
        }
        if (!canDo3d()) {
            if (why === 'user' || why === 'retry' || why === 'init' || why === 'picture') fallback(noThreeMsg(), true);
            return;
        }
        mode = '3d';
        each([h2], function (h) { h.setPaused(true); });
        if (why === 'user') { prefs.mode = '3d'; writePrefs(prefs); }
        applyModeDom();
        if (h3) {
            try { h3.setPaused(false); } catch (e) {}
            pushInsets();
            if (why === 'user') track('wts_viz_mode', { mode: '3d' });
            return;
        }
        if (loading) return;
        var W = G.WTS_3d, V = door();
        var nav = G.navigator;
        if (nav && nav.onLine === false && (V || typeof W.hasLocalCopy === 'function')) {
            var tokOff = ++mountTok;
            Promise.resolve().then(function () { return V ? V.hasLocalCopy(picId('3d')) : W.hasLocalCopy(); }).then(function (ok) {
                if (tokOff !== mountTok || ctl.disposed || mode !== '3d') return;
                if (ok) startMount('3d'); else fallback('3D engine not available offline');
            }, function () { if (tokOff === mountTok && !ctl.disposed) fallback('3D engine not available offline'); });
            return;
        }
        startMount('3d');
    }
    // the 2D picture on show: today's drawing (painted by the loop), or the new one, mounted when it is needed for the first time
    function show2d() {
        if (isClassic2d()) { size2d(); dirty2d = true; return; }
        if (h2) { each([h2], function (h) { h.setPaused(false); }); pushInsets(); }
        else if (!loading2) startMount('2d');
    }
    function msgFor(code) {
        return code === 'offline' ? '3D engine could not load (offline?)'
            : code === 'integrity' ? '3D engine failed an integrity check'
            : code === 'csp' ? '3D blocked by security policy'
            : code === 'timeout' ? '3D took too long to build'
            : code === 'no-webgl' ? '3D needs WebGL 2, which isn’t available on this device'
            : '3D view unavailable';
    }
    // kind '3d' (with the loading card) or '2d' (stands in under a second: no card)
    function startMount(kind) {
        var W = G.WTS_3d, V = door(), d3 = kind === '3d', id = picId(kind), classic = id === 'classic' + kind;
        var tok = d3 ? ++mountTok : ++mountTok2;
        var gone = function () { return tok !== (d3 ? mountTok : mountTok2) || ctl.disposed; };
        if (d3) { loading = true; loadingVisMs = 0; loadStep = 0; showLoading('Loading 3D engine…'); } else loading2 = true;
        if (d3) try {
            if (typeof W.loadThree === 'function') {
                Promise.resolve(W.loadThree()).then(function () {
                    if (tok === mountTok && loading && loadStep < 1) { loadStep = 1; loadStepT = 0; setLoadingText('Building equipment…'); }
                }, function () {});
            }
        } catch (e) {}
        var units = unitsOpt();
        var o = {
            host: 'sim', getState: state, options: prefs.picOpt || {},
            fmt: fmtU, fmtParts: fmtParts, units: units,
            onPick: function (id) { if (!ctl.disposed) onPick(id); },
            onAction: function (a) { if (!ctl.disposed && a) handleAction(a); },
            onError: function (err, fatal) { if (!ctl.disposed) { if (d3) on3dError(err, fatal, tok); else on2dError(err, fatal, tok); } },
            onStats: function (s) { if (!ctl.disposed && d3) onStats(s); },
            onProgress: function (step) {
                if (!d3 || tok !== mountTok || !loading) return;
                if (/build|equip/i.test(step)) { loadStep = Math.max(loadStep, 1); setLoadingText('Building equipment…'); }
                else if (/compile|fill|warm/i.test(step)) { loadStep = 2; setLoadingText('Filling vessels…'); }
            },
            quality: prefs.quality, labels: prefs.labels, overlay: prefs.overlay, orbit: prefs.orbit,
            reducedMotion: reduced, intro: ssGet('wts3d_intro') !== '1', insets: computeInsets()
        };
        var p;
        var box = d3 ? E.view3d : E.sheet;
        try { p = V ? V.mount(id, box, o) : W.mount(box, o); } catch (e) { p = Promise.reject(e); }
        Promise.resolve(p).then(function (h) {
            if (gone() || !h) { try { if (h) h.dispose(); } catch (e) {} return; }
            if (d3) { h3 = h; h3Tok = tok; loading = false; okSince = nowMs(); if (classic) ssSet('wts3d_intro', '1'); }
            else { h2 = h; loading2 = false; }
            each([h], function (x) { x.setInteraction({ max: isMax }); });
            each([h], function (x) { x.setPaused(mode !== kind); });
            if (cardId) each([h], function (x) { x.select(cardId); });
            applyCaps(); E.legend.__sig = ''; syncKey();
            pushInsets();
            if (!d3) return;
            hideLoading(false);
            track('wts_viz_mode', { mode: '3d' });
            var r = E.stage.getBoundingClientRect();
            if (classic && r.height > 0 && r.width / r.height < 1.2 && ssGet('wts3d_hint') !== '1') {
                ssSet('wts3d_hint', '1');
                later(function () { toast('Drag to see the wellhead'); }, 900);
            }
        }, function (e) {
            if (gone()) return;
            if (d3) { loading = false; hideLoading(true); } else loading2 = false;
            if (!classic && (!d3 || (e && /^(contract|build|timeout)$/.test(e.code)))) {
                // a new picture that is incomplete or cannot be built: today's one of the same kind for this visit, with a line that says so. What
                // stops today's 3D view as well (no WebGL, the library not there) goes the old way below: 2D with a notice
                if (d3) { forced['3d'] = 'classic3d'; supported3d = null; if (mode === '3d') setMode('3d', 'recover'); }
                else drop2d();
                sayInstead(id, 'could not start');
                return;
            }
            fallback(msgFor(e && e.code), !!(e && e.code === 'no-webgl'));
        });
    }
    // give up the new 2D picture for this page visit: today's drawing takes its place
    function drop2d() {
        var dead = h2; h2 = null; failed2 = true; loading2 = false; mountTok2++;
        each([dead], function (h) { h.dispose(); });
        if (mode === '2d') { applyModeDom(); show2d(); }
    }
    function on2dError(err, fatal, tok) {
        if (!fatal) { console.warn('[WTS] 2D', err); return; }
        if (tok === mountTok2) { var id = picId('2d'); drop2d(); sayInstead(id, 'stopped'); }
    }
    function sayInstead(id, what) { var V = door(), d = V && V.def(id); if (d && !ctl.disposed && !(d.kind === '3d' && failed)) showNotice('The ' + picName(id) + ' ' + what + '. ' + picName('classic' + d.kind) + ' is used instead.', false); }
    // Actions of the pictures (32 onAction and the new ones): equipment through EQV — an unknown eq does nothing; a surge2 tap never reaches a
    // T-201 / T-301 valve. The new pictures say how it was worked (a.via 'mouse' | 'touch' | 'key'): a finger opens the box with 44 px buttons
    // instead of moving a valve, and a change of the choke leg asks first. Today's 3D view sends no via and works as before.
    function handleAction(a) {
        if (a.type === 'ckleg' && a.via && a.via !== 'touch' && (a.leg === 'adj' || a.leg === 'fixed')) { askLeg(a.leg); return; }
        if (a.via === 'touch' && /^(valve|suction|dump|bypass|ckleg)$/.test(a.type)) { touchBox(a.type === 'ckleg' ? 'choke' : a.eq === undefined ? 'surge' : a.eq); return; }
        if (a.type === 'esd-trip') askTrip(E.esd);
        else if (a.type === 'esd-reset') doResetESD();                // a flag or an item card of a picture after a trip; as the toolbar button
        else if (a.type === 'valve') toggleValve(a.eq, a.idx ? 1 : 0);
        else if (a.type === 'suction') { var se = a.eq === undefined ? 'surge' : a.eq, sd = eqvOf(se, state()); if (sd && sd.suction) toggleSuction(a.idx ? 1 : 0, se); }
        else if (a.type === 'dump' && eqvKind(a.eq) === 'desander') askDump(null);
        else if (a.type === 'bypass' && eqvKind(a.eq) === 'desander') toggleDsBypass();
        // v1.5.0 (§7.3): CK-102 bean ±4 from the 3D handwheel; the cushion scenario start (saved form values) / stop
        else if (a.type === 'bean' && a.eq === 'heaterChoke' && (a.d === 4 || a.d === -4)) doAct('bean2', { getAttribute: function (k) { return k === 'data-v' ? String(a.d) : null; } });
        else if (a.type === 'cushion' && (a.cmd === 'start' || a.cmd === 'stop')) { if (a.cmd === 'start') startCush(); else stopCush(); }
        // v3.3.4: CK-101 manifold leg from the 3D choke bodies / leg gate valves ('ckleg:adj' | 'ckleg:fixed')
        else if (a.type === 'ckleg' && (a.eq === undefined || a.eq === 'choke') && (a.leg === 'adj' || a.leg === 'fixed')) setLeg(a.leg);
    }
    function touchBox(eq) {
        if (EQ_IDS.indexOf(eq) < 0) return;
        if (eqOut(state(), eq)) { toast(outTxt(eq), 'bad'); return; }
        if (VIN_EQ[eq]) { openVin(eq); return; }
        openCard(eq);
        // the finger asked for the buttons: on a phone they stand below the readings of the card, out of sight
        var act = cardRefs && cardRefs.act, body = act && q('.wtsl-cb', E.card);
        if (body) body.scrollTop += act.getBoundingClientRect().top - body.getBoundingClientRect().top;
    }
    function outTxt(eq) { return (TAG[eq] || eq) + ' is not in the rig-up'; }
    function askLeg(leg) {
        var st = state(), K = ckLegs(st), el = hostEl('wts_ckLeg'), b = K.has ? (leg === 'fixed' ? K.beanFix : K.beanAdj) : null;
        var nm = leg === 'fixed' ? 'positive leg' : 'adjustable leg';
        if (el && (String(el.value) === 'fixed' ? 'fixed' : 'adj') === leg) { toast('CK-101: the ' + nm + ' is in service'); return; }
        confirmBox(E.esd, 'Change CK-101 to the ' + nm + (isNum(b) ? ', ' + b + '/64″' : '') + '?',
            'The well flows through this leg after the change; the rate follows the new bean.', 'Change over', function () { setLeg(leg); }, 'ckleg');
    }
    function unitsOpt() {
        if (!E.units) E.units = { system: unitsSys(), conv: unitsConv };
        E.units.system = unitsSys();
        return E.units;
    }
    // noRetry: no WebGL on this device, trying again cannot help
    function fallback(msg, noRetry) {
        failed = true;
        mode = '2d';
        each([h3], function (h) { h.setPaused(true); });
        applyModeDom();
        show2d();
        showNotice(msg + ' — showing 2D schematic.', !noRetry);
        track('wts_viz_fallback', { reason: msg });
    }
    function retry3d() {
        failed = false; fails = []; hideNotice();
        applyModeDom();
        setMode('3d', 'retry');
    }
    function on3dError(err, fatal, tok) {
        if (!fatal) { console.warn('[WTS] 3D', err); return; }
        if (tok != null && tok !== mountTok && (!h3 || h3Tok !== tok)) return;
        var dead = h3; h3 = null;
        if (dead) { try { dead.dispose(); } catch (e) {} }
        loading = false;
        var t = nowMs();
        fails = fails.filter(function (x) { return t - x < 60000; });
        var lifecycle = !!(err && (err.code === 'context-lost' || err.message === 'context-lost') && appLifecycleLoss());
        if (!lifecycle) fails.push(t);
        if (fails.length >= 2) { fallback('3D stopped after repeated graphics errors'); return; }
        if (err && (err.code === 'context-lost' || err.message === 'context-lost')) {
            showNotice('3D paused — restoring graphics…', false);
            pendingRemount = true;
            if (!document.hidden && !appInBg) remountSoon();
        } else if (mode === '3d') setMode('3d', 'recover');
    }
    function remountSoon() {
        if (!pendingRemount) return;
        var go = function () {
            if (ctl.disposed || !pendingRemount || document.hidden || appInBg) return;
            pendingRemount = false;
            hideNotice();
            if (mode === '3d' && !h3) setMode('3d', 'recover');
        };
        // One animation frame (or 120 ms when frames are withheld), whichever comes first.
        if (typeof G.requestAnimationFrame === 'function') G.requestAnimationFrame(go);
        later(go, 120);
    }
    function onStats(s) {
        stats = s;
        var lp = !!(s && s.lowPerf);
        if (lp !== lastLowPerf) { lastLowPerf = lp; vizEl.classList.toggle('lowperf', lp); }
        if (!s || lowFpsShown) return;
        var t = nowMs();
        if (isNum(s.fps) && s.fps < 20 && s.quality === 'low' && !s.vsyncCapped) {
            if (!lowFpsSince) lowFpsSince = t;
            else if (t - lowFpsSince > 5000) {
                lowFpsShown = true;
                toast('3D is running slowly on this device.', '', [['Use 2D', 'use2d'], ['Keep 3D', 'toast-close']], 12000);
            }
        } else lowFpsSince = 0;
    }

    // ── loading / notice / toasts ────────────────────────────────────
    function showLoading(text) {
        vizEl.classList.add('loading3d'); vizEl.classList.toggle('back2d', isClassic2d());     // today's 2D drawing stands dim behind the card, a new one does not
        E.loading.classList.remove('out');
        show(E.loading, true);
        setLoadingText(text);
        show(q('.slow', E.loading), false);
        size2d(); dirty2d = true;
    }
    function setLoadingText(t) { setText(q('.st', E.loading), t); }
    function hideLoading(instant) {
        loading = false;
        if (instant) { show(E.loading, false); vizEl.classList.remove('loading3d'); return; }
        E.loading.classList.add('out');
        vizEl.classList.remove('loading3d');
        later(function () { if (!loading) { show(E.loading, false); E.loading.classList.remove('out'); } }, reduced ? 0 : 520);
    }
    function loadingTick(dtMs) {
        if (document.visibilityState && document.visibilityState !== 'visible') return;
        loadingVisMs += dtMs; loadStepT += dtMs;
        if (loadingVisMs > 8000) show(q('.slow', E.loading), true);
        if (loadStep === 1 && loadStepT > 1500) { loadStep = 2; setLoadingText('Filling vessels…'); }
    }
    function showNotice(msg, withRetry) {
        E.notice.innerHTML = '<span>' + esc(msg) + '</span>' +
            (withRetry ? '<button type="button" data-wts-ui class="wtsl-b acc" data-act="retry">Retry</button>' : '') +
            '<button type="button" data-wts-ui class="wtsl-b ic" data-act="notice-close" aria-label="Dismiss" title="Dismiss">' + ICON.x + '</button>';
        show(E.notice, true); noticed();
    }
    function hideNotice() { show(E.notice, false); noticed(); }
    function noticed() { shareBand(); if (bp === 'sm') pushInsets(); }
    // on a phone the sheet begins below a notice: it stays until it is closed, and the first tags stand at the top
    function noticePx() { return bp === 'sm' && mode === '2d' && !isClassic2d() && E.notice && !E.notice.hidden ? E.notice.offsetHeight + 6 : 0; }
    function toast(msg, kind, actions, ms) {
        if (!E.toasts) return;
        var t = mk('div', 'wtsl-toast' + (kind ? ' ' + kind : ''));
        t.innerHTML = '<span>' + esc(msg) + '</span>' + (actions || []).map(function (a) {
            return '<button type="button" data-wts-ui class="wtsl-b" data-act="' + esc(a[1]) + '"' + (a[2] != null ? ' data-v="' + esc(a[2]) + '"' : '') + '>' + esc(a[0]) + '</button>';
        }).join('');
        E.toasts.appendChild(t);
        while (E.toasts.children.length > (classicNow() ? 3 : 1)) E.toasts.removeChild(E.toasts.firstChild);     // the band over a new picture holds one message: the newest
        later(function () { t.classList.add('gone'); later(function () { if (t.parentNode) t.parentNode.removeChild(t); shareBand(); }, 320); }, ms || 4000);
        shareBand();
    }
    function shareBand() {
        var said = (E.toasts && E.toasts.children.length) || (E.notice && !E.notice.hidden);
        if (said && E.alarm && !E.alarm.hidden) setAttr(vizEl, 'data-share', ''); else vizEl.removeAttribute('data-share');
    }

    // The toolbar wraps to a second row where its buttons do not fit (3D view at 1280–1440 px: Labels, Legend, Trends, Quality and
    // Max were cut off). The overlays below it and the free area of the 3D view move down by that row (--tbx). In the 2D view that row
    // would take the place of the trend strip under the drawing: there View and Max drop their words first (data-short), then all buttons do
    // (data-tight), last the chip LIVE 2D goes (data-tight="2"); the icons and their titles stay, as in a narrower window.
    // Below 1000 px, where the words are gone already, the buttons move closer together, so that a trip (Reset ESD is wider than ESD) does not
    // make a second row and move the picture.
    var tbx = 0;
    function barExtra() {
        var mh = 0; try { mh = parseFloat(G.getComputedStyle(E.tb).minHeight) || 0; } catch (e) { mh = 0; }
        return mh > 0 ? Math.max(0, Math.round(num(E.tb.offsetHeight, 0) - mh)) : 0;
    }
    function fitBar() {
        if (!E.tb) return;
        ['data-tight', 'data-short'].forEach(function (a) { if (vizEl.hasAttribute(a)) vizEl.removeAttribute(a); });       // measured with its words
        if (mode === '2d' && bp === 'lg' && barExtra() > 0) {
            vizEl.setAttribute('data-short', '1');
            if (barExtra() > 0) { vizEl.removeAttribute('data-short'); vizEl.setAttribute('data-tight', '1'); if (barExtra() > 0) vizEl.setAttribute('data-tight', '2'); }
        } else if (bp !== 'lg' && barExtra() > 0) {                                                          // the buttons closer together; not when that is not enough either
            vizEl.setAttribute('data-tight', '1'); if (barExtra() > 0) vizEl.removeAttribute('data-tight');
        }
        var x = !flat2() && bp !== 'sm' ? barExtra() : 0;
        if (x !== tbx) { tbx = x; try { vizEl.style.setProperty('--tbx', x + 'px'); } catch (e2) {} }
    }
    // ── insets for 32 (D23) ──────────────────────────────────────────
    function computeInsets() {
        var overlay = !flat2() && bp !== 'sm';
        var coarse = !!(G.matchMedia && G.matchMedia('(pointer:coarse)').matches);
        var ins = { top: overlay ? (coarse ? 106 : 98) + tbx : 8, bottom: overlay ? 76 : 8, left: 0, right: 0, card: null };
        if (!classicNow() && E.trends && !E.trends.hidden) ins.bottom += E.trends.offsetHeight + 4;      // a new picture ends above the trends
        ins.top += noticePx();
        if (overlay) ins.band = 46;                                                                      // between the toolbar and the picture: messages come and go there
        var pbox = mode === '2d' && !isClassic2d() ? E.sheet : E.view3d;
        if (cardId && E.card && !E.card.hidden && pbox) {
            var r = E.card.getBoundingClientRect(), s = pbox.getBoundingClientRect();
            if (r.width > 0 && s.width > 0) ins.card = { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
        }
        return ins;
    }
    var trh = 0;
    function pushInsets() {
        fitBar();
        var t = (bp === 'sm' && !classicNow() && E.trends && !E.trends.hidden ? E.trends.offsetHeight + 4 : 0) + noticePx();
        if (t !== trh) { trh = t; try { vizEl.style.setProperty('--trh', t + 'px'); } catch (e) {} }
        if (h3 || h2) { var ins = computeInsets(); both(function (h) { h.setInsets(ins); }); }
    }

    // ── sizing ───────────────────────────────────────────────────────
    function onResize() {
        var w = vizEl.clientWidth;
        if (w > 0) {
            var nb = bpOf(w);
            if (nb !== bp) { bp = nb; vizEl.setAttribute('data-bp', bp); closeMenu(); closePop(); }
        }
        size2d(); fitBar(); layout2dTrends(); pushInsets();
        dirty2d = true;
    }
    function size2d() {
        var cv = E.cv, L = G.WTS_DIAG_LAYOUT;
        if (!cv || !L) return;                     // unpatched host: keep the fixed 1200×340 store
        var cssW = cv.clientWidth;
        if (cssW < 2) return;
        var dpr = clamp(num(G.devicePixelRatio, 1), 1, 3);
        lastDpr = dpr;
        var w = Math.round(cssW * dpr), h = Math.round(cssW * dpr * L.H / L.W);
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; dirty2d = true; if (!_sim) drawStatic2d(); }
    }
    var KEY_FIXED = 'The sheet has its legend at the foot';
    var room2d = true, NO_ROOM = 'Trends: no room under the drawing in this window';         // the trend strip fits under the 2D drawing
    function layout2dTrends() {
        if (!flat2() || !E.trends) return;
        var sh = E.stage.clientHeight, ch = E.view2d ? E.view2d.offsetHeight : 0, lh = E.legend && !E.legend.hidden ? E.legend.offsetHeight + 6 : 0;
        room2d = sh - ch - lh - 12 >= 90;
        show(E.trends, room2d && prefs.trends2d);
        if (!E.trends.hidden) drawTrends(state());
    }
    function drawStatic2d() {
        var L = G.WTS_lastCalc;
        if (L && L.nodes && L.segs && typeof G.wtsDrawDiag === 'function') { try { G.wtsDrawDiag(L.nodes, L.segs); } catch (e) {} }
    }

    // ── loop (§6.12) ─────────────────────────────────────────────────
    function frameReq(fn) {
        if (typeof G.requestAnimationFrame === 'function') { rafIsTimer = false; return G.requestAnimationFrame(fn); }
        rafIsTimer = true; return setTimeout(function () { fn(nowMs()); }, 16);
    }
    // Watchdog: when the page is visible but rAF is not being delivered (occluded embedded
    // web views, some hosts), drive the loop from a 2 Hz timer so the sim and HUD stay live.
    // It also (re)starts the loop if the page became visible without a visibilitychange event.
    var lastTick = 0, wd = 0, bgStopped = false;
    function watchdog() {
        if (ctl.disposed || document.hidden || bgStopped) return;
        if (!raf) { startLoop(); return; }
        if (nowMs() - lastTick > 1000) { cancelRaf(); loop(nowMs()); }
    }
    function cancelRaf() {
        if (!raf) return;
        if (rafIsTimer) clearTimeout(raf); else if (typeof G.cancelAnimationFrame === 'function') G.cancelAnimationFrame(raf);
        raf = 0;
    }
    function startLoop() {
        if (ctl.disposed || raf) return;
        last = 0; lastTick = nowMs();
        raf = frameReq(loop);
        startWatchdog();
    }
    function startWatchdog() { if (!wd && !ctl.disposed && typeof setInterval === 'function') wd = setInterval(watchdog, 500); }
    function stopLoop() { cancelRaf(); }
    function loop(ts) {
        raf = 0; lastTick = nowMs();
        if (ctl.disposed) return;
        if (!vizEl.isConnected) { dispose(); return; }
        raf = frameReq(loop);
        if (!isNum(ts)) ts = nowMs();
        var dtRaw = last ? (ts - last) / 1000 : 0;
        if (!(dtRaw > 0)) dtRaw = 0;
        var dt = Math.min(dtRaw, 0.1);
        last = ts;
        // 4.8 speed lag: a slow frame (0.1-1 s) goes to the engine as it is, so the engine clamps it and reports the sim time lost and
        // the speed achieved (health.speedLag / achievedSpeed); a longer gap (hidden tab, debugger) is a pause, not lag
        var hid = typeof document !== 'undefined' && !!document.hidden;   // a hidden page is not "falling behind"
        if (_sim) { try { _sim.step(dtRaw > 1 || hid ? dt : dtRaw); } catch (e) { if (!ctl.__simErr) { ctl.__simErr = 1; console.warn('[WTS] sim step', e); } } }
        var st = state();
        if (h3 && h3.disposed) h3 = null;
        if (h2 && h2.disposed) h2 = null;
        var hn = hNow();     // while 3D loads there is no handle for it yet; a new 2D picture goes on
        if (hn) {
            if (onScreen) { try { hn.frame(st, dt, null); } catch (e) { console.warn('[WTS] picture frame', e); } }
        } else if (onScreen && (mode === '2d' || loading) && isClassic2d()) {     // today's drawing; also dim behind the loading card of 3D
            var moving = (st && st.running) || flowGain > 0.001;
            if (moving ? ts - t2d > 100 : dirty2d) {
                var d2 = t2d ? Math.min((ts - t2d) / 1000, 0.25) : 0;
                t2d = ts; dirty2d = false;
                draw2dLive(st, d2);
            }
        }
        if (loading) loadingTick(dt * 1000);
        if (ts - tHud > 250) { tHud = ts; updateAll(st); }
        if (ts - tSlow > 1000) { tSlow = ts; updateSlow(st); }
        if (ts - tPub > 5000) { tPub = ts; publishSummary(st); }
        if (ts - tSr > 10000) { tSr = ts; updateSr(st); }
    }
    function publishSummary(st) {
        if (!st) return;
        try { G.WTS_state = G.WTS_state || {}; G.WTS_state.sim = summaryOf(st); } catch (e) {}
    }
    function updateSr(st) {
        if (!st || !E.sr) return;
        var c = alarmCount(st.alarms);
        // 6.3: the spread (items that are out), the ESD state and the first alarm in words, then the readings
        var out = ['heater', 'separator', 'surge', 'gauge', 'pump', 'flare'].filter(function (k) { return rigOut(st, k); }).map(function (k) { return TAG[k]; });
        var opt = ['desander', 'heaterChoke', 'surge2'].filter(function (k) { return rigIn(st, k); }).map(function (k) { return TAG[k]; });
        var es = esdState(st), al = worstAlarm(st);
        var s = (out.length ? 'Out of the rig-up: ' + out.join(', ') + '. ' : '') + (opt.length ? 'With ' + opt.join(', ') + '. ' : '') +
            (es === 'open' ? 'SDV-101 open. ' : 'ESD tripped' + (es === 'manual' ? ' by hand' : '') + ', SDV-101 shut. ') + (al ? 'First alarm: ' + al + '. ' : '') +
            'Separator ' + fmtU(st.sep && st.sep.P, 'pressureG') + ', liquid ' + pctStr(st.sep && st.sep.c1 && st.sep.c1.fracL) +
            '; surge ' + pctStr(st.surge && st.surge.frac) + '; ' + (c.n ? c.n + ' active alarm' + (c.n > 1 ? 's' : '') : 'no active alarms');
        setText(E.sr, s);
    }

    function worstAlarm(st) {
        var b = null; (st.alarms || []).forEach(function (a) { if (a && a.sev !== 'info' && (!b || (SEV_RANK[a.sev] || 0) > (SEV_RANK[b.sev] || 0))) b = a; });
        if (!b) return '';
        b = almShow(b, st); return (b.tag ? b.tag + ' ' : '') + alarmText(b);
    }

    // ── 4 Hz / 1 Hz updates ──────────────────────────────────────────
    function updateAll(st) {
        if (st) {
            if (st.alarmVersion !== lastAlarmVersion) {
                lastAlarmVersion = st.alarmVersion;
                _alarmMap = alarmReduce(_alarmMap, st.alarms || [], st.t, null);
            }
            if (st.health && st.health.flowInvalid && !lastFlowInvalid) toast('Inputs invalid — simulation holding the last valid flow', 'bad');
            lastFlowInvalid = !!(st.health && st.health.flowInvalid);
            var lgT = speedLagOf(st);                  // 4.8: one toast when the run starts falling behind the chosen speed
            if (lgT && !lastSpeedLag) toast(lgT.msg, 'bad');
            lastSpeedLag = !!lgT;
        }
        var dpr = num(G.devicePixelRatio, 1);
        if (flat2() && lastDpr && Math.abs(dpr - lastDpr) > 0.01) size2d();
        updateToolbar(st); updateHud(st); updatePill(st); updateCard(st, false); if (E.vin) renderVin(st); if (E.cush) renderCushion(st, false);
        if (popGroup) updatePop(st);
        show(E.paused, !!(st && !st.running)); if (st && !st.running) setAttr(vizEl, 'data-paused', ''); else vizEl.removeAttribute('data-paused');
        shareBand();
    }
    function updateSlow(st) {
        renderRig(st, false);
        if (menu && menu.key === 'rig') refreshMenu();      // a refused change / a rule that changed with the state (no rigup event)
        if (drawerOpen) renderDrawer(st, false);
        if (!E.trends.hidden) drawTrends(st);
        if (cardId) updateCard(st, true);
        if (!E.legend.hidden) renderLegend(st);
        var nowT = nowMs();
        if (h3 && okSince && fails.length && nowT - okSince > 30000) fails = [];
    }
    function esdState(st) {
        var e = st && st.esd;
        if (!e) return 'open';
        return e.tripped ? (e.manual ? 'manual' : 'closed') : 'open';
    }
    function updateToolbar(st) {
        var running = !!(st && st.running), es = esdState(st), sp = st ? num(st.speed, prefs.speed) : prefs.speed;
        setAttr(vizEl, 'data-esd', es);
        setAttr(E.brand, 'data-s', es === 'closed' ? 'trip' : es === 'manual' ? 'manual' : running ? 'run' : 'paused');
        if (es !== 'open') setText(E.brandT, 'ESD');
        else setText(E.brandT, mode === '3d' ? 'LIVE 3D' : 'LIVE 2D');
        setHTML(E.play, running ? ICON.pause : ICON.play);
        setAttr(E.play, 'aria-pressed', running ? 'true' : 'false');
        setAttr(E.play, 'aria-label', running ? 'Pause' : 'Play');
        setAttr(E.play, 'title', (running ? 'Pause' : 'Play') + ' (Space)');
        E.play.disabled = !_sim;
        for (var i = 0; i < E.speedBtns.length; i++) E.speedBtns[i].classList.toggle('on', +E.speedBtns[i].getAttribute('data-v') === sp);
        // 4.8: when the device cannot keep up, the chip shows the speed achieved (×600 → ×240) and says so in its title
        var lg = speedLagOf(st), spT = '×' + sp + (lg ? ' → ×' + lg.txt : '');
        // a phone has one row for the toolbar: the reached speed alone, in the same colour
        setText(E.speedchip, lg && vizEl.getAttribute('data-bp') === 'sm' ? '×' + lg.txt : spT); E.speedchip.classList.toggle('wtsl-lag', !!lg);
        setAttr(E.speedchip, 'title', lg ? lg.msg : 'Simulation speed ([ / ])');
        if (E.h.spd) { setText(E.h.spd, spT); E.h.spd.classList.toggle('wtsl-lag', !!lg); setAttr(E.h.spd, 'title', lg ? lg.msg : 'Cycle simulation speed ([ / ])'); }
        // ESD button
        if (es === 'open') {
            setText(E.esd, 'ESD'); E.esd.classList.remove('rst'); E.esd.disabled = !_sim;
            setAttr(E.esd, 'title', 'Trip the ESD valve SDV-101 (E)'); setAttr(E.esd, 'aria-label', 'ESD');
        } else {
            setText(E.esd, 'Reset ESD'); E.esd.classList.add('rst');
            var e = st.esd, can = !!e.canReset;
            E.esd.disabled = !can;
            setAttr(E.esd, 'title', can ? 'Reset the ESD and reopen SDV-101' : 'Active: ' + (e.blocking || []).map(tagOfAlarmId).join(', '));
            setAttr(E.esd, 'aria-label', 'Reset ESD');
        }
        // Alarms badge (D38)
        var c = alarmCount(st && st.alarms);
        show(E.badge, c.n > 0);
        setText(E.badge, String(c.n));
        setAttr(E.badge, 'data-l', c.level);
        E.alarms.classList.toggle('on', drawerOpen);
        // Display toggles
        if (applyCaps()) pushInsets();
        var lm = LABEL_MODES.filter(function (x) { return x[0] === prefs.labels; })[0];
        setText(E.labels, lm ? lm[1] : 'All');
        var ky = keyNow();                                             // the legend that is on show: of the picture, or of the page
        E.legendB.classList.toggle('on', ky.on); setAttr(E.legendB, 'aria-pressed', ky.on ? 'true' : 'false');
        E.legendB.disabled = ky.fixed; setAttr(E.legendB, 'title', ky.fixed ? KEY_FIXED : 'Legend');
        // the button says what is on screen: the strip under the drawing in 2D, the panel in 3D
        var fl = flat2(), trOn = fl ? prefs.trends2d && room2d : prefs.trends, trOff = fl && !room2d;
        E.trendsB.classList.toggle('on', !!trOn); setAttr(E.trendsB, 'aria-pressed', trOn ? 'true' : 'false');
        E.trendsB.disabled = trOff; setAttr(E.trendsB, 'title', trOff ? NO_ROOM + ' — use Max' : 'Trends');
        setHTML(E.maxB, isMax ? ICON.min + '<span class="wtsl-txt-md">Done</span>' : ICON.max + '<span class="wtsl-txt-md">Max</span>');
        setAttr(E.maxB, 'aria-label', isMax ? 'Done' : 'Max');
    }
    function tagOfAlarmId(id) {
        var S = _sim && _sim.getState();
        var A = S && S.alarms || [];
        for (var i = 0; i < A.length; i++) if (A[i].id === id) return A[i].tag || id;
        return id;
    }
    // the status line: a number keeps its form while it moves round 10 or 100, 9.998 is 10.0 and not 10.00 (the rule of the pictures, WTS_simRig.numText)
    function hudDp(v, cat, dp) { var R = G.WTS_simRig; return dp === undefined && isNum(v) && R && typeof R.steady === 'function' ? R.steady(v, cat, fmtU) : dp; }
    function hudU(v, cat) { return fmtU(v, cat, hudDp(v, cat)); }
    function hv(k, v, cat, dp) {
        var p = fmtParts(v, cat, hudDp(v, cat, dp));
        setText(E.h[k], p.v); setText(E.h[k + 'U'], p.u);
    }
    function trendArrow(key, v, span) {
        var b = trendBuf[key];
        if (!isNum(v)) { b.length = 0; return ''; }
        b.push(v); if (b.length > 8) b.shift();
        if (b.length < 8 || !(span > 0)) return '';
        var d = b[b.length - 1] - b[0];
        return d > 0.005 * span ? '▲' : d < -0.005 * span ? '▼' : '';
    }
    function updateHud(st) {
        if (!E.h.clock) return;
        var N = (st && st.nodes) || {}, R = (st && st.rates) || {}, C = (st && st.cum) || {}, I = (st && st.inputs) || {};
        var sep = (st && st.sep) || {}, su = (st && st.surge) || {}, ga = (st && st.gauge) || {};
        setText(E.h.clock, st ? (st.clock || fmtClockLocal(st.t)) : '--:--:--');
        var es = esdState(st), s = !st ? 'paused' : es === 'closed' ? 'trip' : es === 'manual' ? 'manual' : st.running ? 'run' : 'paused';
        setAttr(E.h.state, 'data-s', s);
        setText(E.h.state, !st ? 'WAITING' : s === 'trip' ? 'ESD TRIPPED' : s === 'manual' ? 'ESD CLOSED' : s === 'run' ? 'RUNNING' : 'PAUSED');
        // Pressures
        hv('pWh', N.wellhead && N.wellhead.P, 'pressureG');
        var ck = N.choke || {};
        var pin = fmtParts(ck.Pin, 'pressureG', hudDp(ck.Pin, 'pressureG')), pout = fmtParts(ck.P, 'pressureG', hudDp(ck.P, 'pressureG'));
        setText(E.h.pCk, pin.v + '→' + pout.v); setText(E.h.pCkU, pout.u);
        hv('pSep', sep.P, 'pressureG');
        setText(E.h.pSepL, isNum(sep.SPeff) ? 'Sep · SP ' + fmtParts(sep.SPeff, 'pressureG').v : 'Sep');
        sepBar(E.h.sepbar, sep, 120);
        // release 4.1 chain: with T-201 out and T-202 in, T-202 receives the dumps — the Surge reading follows it
        var u2alone = rigOut(st, 'surge') && rigIn(st, 'surge2') && st.surge2 ? st.surge2 : null;
        hv('pSu', (u2alone || su).P, 'pressureTank');
        if (E.h.pSuL) setText(E.h.pSuL, u2alone ? 'T-202' : 'Surge');
        // Rates
        var Qg = num(I.Qg, 10), Qo = num(I.Qo, 1000), Qw = num(I.Qw, 200);
        if (R.separated === false) R = { gas_mmscfd: NaN, oilMeter_stbd: NaN, waterMeter_bpd: NaN, gor_scf_stb: null, bsw_pct: null };   // V-101 bypassed: no meters
        hv('rG', R.gas_mmscfd, 'gasRate'); setText(E.h.rGA, trendArrow('gas', R.gas_mmscfd, 1.5 * Qg));
        var oil = num(R.oilMeter_stbd, R.oil_stbd), wat = num(R.waterMeter_bpd, R.water_bpd);
        hv('rO', oil, 'oilRate'); setText(E.h.rOA, trendArrow('oil', oil, 1.5 * Qo));
        hv('rW', wat, 'liquidRate'); setText(E.h.rWA, trendArrow('water', wat, 1.5 * Qw));
        // release 4.1: the headline is the total GOR; the sub-line 'G1 n · G2 n' (GOR1 separator · GOR2 tank) while the LP line is in service
        var gT = gorOf(st, 'tot'), gSpan = Qo > 0 ? 1.5 * Qg * 1e6 / Qo : 0;
        hv('rR', gT, 'gor'); setText(E.h.rRA, trendArrow('gor', gT, gSpan));
        var g2v = gorOf(st, 2), subOn = lpOn(st) && !(st.rates && st.rates.separated === false);
        trendArrow('gor2', g2v, gSpan);
        if (E.h.rRs) { show(E.h.rRs, subOn); if (subOn) setText(E.h.rRs, gorSub(st)); }
        hv('rB', R.bsw_pct, 'percent', 1); setText(E.h.rBA, trendArrow('bsw', R.bsw_pct, 100));
        // Cumulative
        hv('cO', C.oilIn_stb, 'oilVolume'); hv('cW', C.waterIn_bbl, 'volume'); hv('cG', C.gasIn_mmscf, 'gasVolume'); hv('cF', C.flare_mmscf, 'gasVolume');
        // v1.5.0: totals to the production line (V-101 out, destination line) and to vent (FS-401 out as well)
        var bl = bypLine(st), vo = ventOn(st);
        if (E.h.cL) {
            var wL = E.h.cL.closest ? E.h.cL.closest('.wtsl-hi') : null, wV = E.h.cV && E.h.cV.closest ? E.h.cV.closest('.wtsl-hi') : null;
            show(wL, bl); show(wV, vo);
            if (bl) { hv('cL', num(C.toLine_gas_mscf, 0) / 1000, 'gasVolume');
                setAttr(wL, 'title', 'To production line: gas ' + fmtU(num(C.toLine_gas_mscf, 0) / 1000, 'gasVolume') + ' · oil ' + fmtU(num(C.toLine_oil_stb, 0), 'oilVolume') +
                    ' · water ' + fmtU(num(C.toLine_water_bbl, 0), 'volume')); }
            if (vo) hv('cV', num(C.toVent_gas_mscf, 0) / 1000, 'gasVolume');
        }
        // Tanks and quality
        var ps2 = xferShort(st), SC = su.comps || [];
        var u2 = rigIn(st, 'surge2') && st.surge2 ? st.surge2 : null;      // T-202 part only while it is in the rig-up
        var t2 = u2 ? ' · ' + (u2.inlet ? '<span class="a">▸' : '<span>') + 'T-202 </span><b>' + pctStr(u2.frac) + '</b>' : '';
        E.h.tSu.__full = null;
        E.h.tSu.classList.toggle('u2', !!u2);
        if (rigOut(st, 'surge') && u2) {
            // release 4.1 chain: T-201 out, T-202 takes the dumps — its level (A / B halves) and LCV-202, T-201 named as out
            var C2h = u2Dual(st) ? u2.comps : null, cmp2 = function (on, lbl, fr) { return '<span' + (on ? ' class="a"' : '') + '>' + lbl + '</span> <b>' + pctStr(fr) + '</b>'; };
            setHTML(E.h.tSu, 'T-202 ' + (C2h ? cmp2(C2h[0].inlet, 'A', C2h[0].frac) + ' · ' + cmp2(C2h[1].inlet, 'B', C2h[1].frac) : '<b>' + pctStr(u2.frac) + '</b>') +
                ' · LCV-202 ' + esc(xfer2Short(st)));
            E.h.tSu.__full = 'T-201 out of rig-up · T-202 receives the dumps: ' + (C2h ? surgeRoles(C2h, u2, st, 'surge2') : (u2.inlet ? '▸' : '') + pctStr(u2.frac)) +
                ' · LCV-202 ' + xfer2Short(st);
        }
        else if (rigOut(st, 'surge')) setHTML(E.h.tSu, 'Surge tank <b>out of rig-up</b>');
        else if (u2) {
            // T-202 in: the short form fits the tank cell (an open inlet is highlighted, no ▸); the full line, with LCV-201, is
            // the tooltip
            var cmp = function (on, lbl, fr) { return '<span' + (on ? ' class="a"' : '') + '>' + lbl + '</span> <b>' + pctStr(fr) + '</b>'; };
            setHTML(E.h.tSu, (SC.length === 2 ? cmp(SC[0].inlet, 'A', SC[0].frac) + ' · ' + cmp(SC[1].inlet, 'B', SC[1].frac)
                : cmp(true, 'T-201', su.frac)) + ' · ' + cmp(u2.inlet, 'T2', u2.frac));   // final pass: 'T2' fits the 1280 px cell (title = full text)
            E.h.tSu.__full = 'Surge ' + (SC.length === 2 ? (SC[0].inlet ? '▸' : '') + 'A ' + pctStr(SC[0].frac) + (SC[0].suction ? '▾' : '') + ' · ' + (SC[1].inlet ? '▸' : '') + 'B ' + pctStr(SC[1].frac) + (SC[1].suction ? '▾' : '')
                : pctStr(su.frac)) + ' · ' + (u2.inlet ? '▸' : '') + 'T-202 ' + pctStr(u2.frac) + ' · LCV-201 ' + ps2 +
                (u2Dual(st) ? ' · T-202: ' + surgeRoles(u2.comps, u2, st, 'surge2') + ' · LCV-202 ' + xfer2Short(st) : '');
        } else {
            // v3.3.4 (independent compartments): ▸ = inlet open (that side fills), ▾ = LCV-201 suction (that side transfers to T-301)
            setHTML(E.h.tSu, SC.length === 2 ? 'Surge ' + [0, 1].map(function (i) {
                return (SC[i].inlet ? '<span class="a">▸' : '<span>') + (i ? 'B ' : 'A ') + '</span><b>' + pctStr(SC[i].frac) + '</b>' + (SC[i].suction ? '<span class="x">▾</span>' : '');
            }).join(' · ') + ' · LCV-201 ' + esc(ps2) : 'Surge <b>' + pctStr(su.frac) + '</b> · LCV-201 ' + esc(ps2));
            if (SC.length === 2) E.h.tSu.__full = 'Surge T-201: ' + surgeRoles(SC, su, st) + ' · LCV-201 ' + ps2;
        }
        // DS-101 line (only while in): sand in the accumulator, ΔP, dump state — a fourth line in the same 56 px HUD
        var dIn = rigIn(st, 'desander') && st.desander ? st.desander : null;
        if (E.h.tDs) {
            show(E.h.tDs, !!dIn);
            if (dIn) {
                var dsd = dIn.sand || {}, dph = dIn.dump && dIn.dump.phase;
                // the state word first, so it stays inside the tank cell (the line ends in an ellipsis; the tooltip has it all)
                var dsw = [dIn.bypass ? 'BYPASSED' : '', dumpBusy(dIn) ? (dph === 'held' ? 'DUMP HELD' : 'DUMPING') : ''].filter(Boolean);
                setHTML(E.h.tDs, 'DS-101 ' + (dsw.length ? '<span class="a">' + esc(dsw.join(' · ')) + '</span> · ' : '') + 'sand <b>' + pctStr(dsd.acc_frac) + '</b> · ΔP <b>' +
                    esc(fmtU(dIn.dP_psi, 'pressure', 1)) + '</b>');
            }
        }
        var T = ga.tanks || [], act = num(ga.active, 0);
        var gtxt = [0, 1].map(function (i) {
            var t = T[i] || {}, v = num(t.Vo_bbl, 0) + num(t.Vw_bbl, 0);
            var p = fmtParts(T[i] ? v : NaN, 'volume', 1);
            return ((t.inlet != null ? t.inlet : i === act) ? '<span class="a">▸' : '<span>') + (i ? 'B ' : 'A ') + '</span><b>' + p.v + '</b>';
        }).join(' · ') + ' ' + fmtParts(0, 'volume').u;
        var sh = R.shrink_pct;
        if (rigOut(st, 'gauge')) setHTML(E.h.tGt, 'Gauge tank <b>out of rig-up</b>');
        else setHTML(E.h.tGt, gtxt + (isNum(sh) ? ' · shr ' + numStr(sh, 1) + '%' : ''));
        // the tank cell is 172 / 158 px (lg / md): long lines end in an ellipsis, so each carries its full text as a tooltip
        // v1.5.0 cushion line (while a cushion exists): "Cushion: phase · recovered x / V bbl · q bbl/d"
        var cuOn = cushShown(st);
        if (E.h.tCu) { show(E.h.tCu, cuOn); if (cuOn) setText(E.h.tCu, cushText(st)); }
        var nL = 3 + (dIn ? 1 : 0) + (cuOn ? 1 : 0);
        E.hud.classList.toggle('ds4', nL >= 4); E.hud.classList.toggle('l5', nL >= 5);
        [E.h.tSu, E.h.tGt, E.h.tDs, E.h.tCu].forEach(function (el) { if (el && !el.hidden) setAttr(el, 'title', el.__full || el.textContent); });
        var c = alarmCount(st && st.alarms);
        setAttr(E.h.tAl, 'data-l', c.n ? c.level : 'ok');
        setText(E.h.tAl, c.n ? '⚠ ' + c.n + ' active' : '● No active alarms');
        // Phone tiles
        if (bp === 'sm') updateTiles(st);
    }
    function sepBar(el, sep, pxW) {
        if (!el) return;
        var sp = num(sep.SPeff, num(sep.SP, 150)), P = num(sep.P, sp);
        var psh = num(sep.psh, sp + 15), pshh = num(sep.pshh, sp + 30), psl = num(sep.psl, sp - 30);
        var lo = Math.min(psl, P) - 2, hi = Math.max(pshh, P) + 2, span = Math.max(hi - lo, 1);
        var x = function (v) { return (clamp((v - lo) / span, 0, 1) * 100).toFixed(1) + '%'; };
        var k = [lo.toFixed(0), hi.toFixed(0), P.toFixed(1), sp.toFixed(1)].join(',');
        if (el.__k === k) return;
        el.__k = k;
        var band = el.children[0], tA = el.children[1], tR = el.children[2], mkr = el.children[3];
        band.style.left = x(sp - 5); band.style.width = ((10 / span) * 100).toFixed(1) + '%';
        tA.style.left = x(psh); tR.style.left = x(pshh); mkr.style.left = x(P);
    }
    function updateTiles(st) {
        var N = (st && st.nodes) || {}, R = (st && st.rates) || {}, su = (st && st.surge) || {}, ga = (st && st.gauge) || {};
        var h = E.h;
        setText(h.t_clockL, 'Clock'); setText(h.t_clock, 'T+' + (st ? st.clock || fmtClockLocal(st.t) : '--:--:--'));
        setText(h.t_clock2, '×' + (st ? st.speed : prefs.speed) + ' ' + (h.state ? h.state.textContent : ''));
        setText(h.t_pressL, 'Pressures');
        setText(h.t_press, 'WHP ' + hudU(N.wellhead && N.wellhead.P, 'pressureG'));
        var sp0 = st && st.sep && st.sep.P;
        setText(h.t_press2, 'Sep ' + fmtParts(sp0, 'pressureG', 0).v + ' · Srg ' + fmtParts(su.P, 'pressureTank', isNum(su.P) && Math.abs(su.P) >= 10 ? 0 : 1).v);
        setText(h.t_ratesL, 'Gas / Oil');
        setText(h.t_rates, hudU(R.gas_mmscfd, 'gasRate'));
        setText(h.t_rates2, hudU(num(R.oilMeter_stbd, R.oil_stbd), 'oilRate'));
        setText(h.t_waterL, 'Water');
        setText(h.t_water, hudU(num(R.waterMeter_bpd, R.water_bpd), 'liquidRate'));
        setText(h.t_water2, 'BS&W ' + fmtU(R.bsw_pct, 'percent', 1));
        setText(h.t_tanksL, 'Tanks');
        setText(h.t_tanks, (su.comps && su.comps.length === 2 ? 'Surge ' + pctStr(su.comps[0].frac) + ' · ' + pctStr(su.comps[1].frac) : 'Surge ' + pctStr(su.frac)) +
            (rigIn(st, 'surge2') && st.surge2 ? ' · T-202 ' + pctStr(st.surge2.frac) : ''));
        var T = ga.tanks || [];
        setText(h.t_tanks2, 'A ' + fmtParts(T[0] ? num(T[0].Vo_bbl, 0) + num(T[0].Vw_bbl, 0) : NaN, 'volume', 0).v + ' · B ' +
            fmtParts(T[1] ? num(T[1].Vo_bbl, 0) + num(T[1].Vw_bbl, 0) : NaN, 'volume', 0).v + ' ' + fmtParts(0, 'volume').u);
        var c = alarmCount(st && st.alarms);
        setText(h.t_alarmL, 'Alarms');
        setText(h.t_alarm, c.n ? '⚠ ' + c.n + ' active' : '● None');
        setText(h.t_alarm2, 'Tap for details');
    }

    // ── alarm pill / banner (§6.5) ───────────────────────────────────
    // drawer 'Design warnings': flow.warnings (a golden base field) plus, while V-101 is out of the rig-up, the V-101-out block's own
    // warnings (flow.sepBy.warnings: surge-tank gas capacity, rating, …) — review round 2 ([32])
    function designWarnings(st, flow) {
        var F = flow || _lastFlowObj || {}, W = (F.warnings || []).slice(), sb = F.sepBy;
        if (rigOut(st, 'separator') && sb && sb.warnings && sb.warnings.length)
            sb.warnings.forEach(function (w) {          // the blocks write {t, msg}, the base list {t, m}
                var m = w && (typeof w.m === 'string' ? w.m : typeof w.msg === 'string' ? w.msg : null);
                if (m && !W.some(function (x) { return x && x.m === m; })) W.push({ t: w.t, m: m });
            });
        return W;
    }
    function updatePill(st) {
        var el = E.alarm, e = st && st.esd;
        if (e && e.tripped) {
            var manual = !!e.manual;
            var why = manual ? '' : capWhy(st, e.cause);
            var sig = 'b|' + manual + '|' + e.causeMsg + '|' + e.canReset + '|' + why;
            if (el.__sig !== sig) {
                el.__sig = sig;
                el.className = 'wtsl-alarm rp-skip banner ' + (manual ? 'manual' : 'trip');
                el.removeAttribute('data-sev');
                el.setAttribute('role', manual ? 'status' : 'alert');
                el.setAttribute('aria-live', manual ? 'polite' : 'assertive');
                el.innerHTML = '<span class="g">' + (manual ? '■' : '⚠') + '</span><span class="msg"' + (why ? ' title="' + esc((e.causeMsg || '') + ' — ' + why) + '"' : '') + '><b>' + (manual ? 'ESD CLOSED (manual)' : 'ESD TRIPPED') +
                    '</b> — ' + esc(e.causeMsg || '') + (why ? '<br><small>' + esc(why) + '</small>' : '') + '</span>' +
                    '<button type="button" data-wts-ui class="wtsl-b" data-act="esd-reset"' + (e.canReset ? '' : ' disabled title="' +
                    esc('Active: ' + (e.blocking || []).map(tagOfAlarmId).join(', ')) + '"') + '>Reset ESD</button>';
            }
            show(el, true);
            return;
        }
        var p = pillPick(_alarmMap);
        if (!p) { if (!el.hidden) { el.hidden = true; el.__sig = ''; } return; }
        p = almShow(p, st);
        var others = unackCount(_alarmMap) - (p.state === 'UNACK' ? 1 : 0);
        var sev = STATUS_MAP_LOCAL[p.sev] === 'alarm' ? 'alarm' : p.sev;
        var txt = alarmText(p);
        var sig2 = p.id + '|' + p.state + '|' + txt + '|' + others + '|' + sev;
        if (el.__sig !== sig2) {
            el.__sig = sig2;
            el.className = 'wtsl-alarm rp-skip' + (p.state === 'UNACK' && !reduced ? ' unack' : '') + (p.state === 'RTN' ? ' isrtn' : '');
            el.setAttribute('data-sev', sev);
            el.setAttribute('role', sev === 'alarm' ? 'alert' : 'status');
            el.setAttribute('aria-live', sev === 'alarm' ? 'assertive' : 'polite');
            el.setAttribute('data-act', 'alarms');
            var gl = sev === 'alarm' ? '⚠' : sev === 'warn' ? '▲' : '❄';
            el.innerHTML = '<span class="g">' + gl + (reduced && p.state === 'UNACK' ? '!' : '') + '</span><span class="eq">' + esc(eqAbbr(p.eq)) + '</span>' +
                '<span class="tg">· ' + esc(p.tag || p.id) + ' ·</span><span class="msg">' + esc(txt) + '</span>' +
                (p.state === 'RTN' ? '<span class="rtn">RTN</span>' : '') + (others > 0 ? '<span class="more">+' + others + '</span>' : '') +
                (p.state !== 'ACK' ? '<button type="button" data-wts-ui class="wtsl-b" data-act="ack" data-v="' + esc(p.id) + '">Ack</button>' : '');
        }
        show(el, true);
    }
    function eqAbbr(eq) {
        if (!eq) return '';
        if (EQ_ABBR[eq]) return EQ_ABBR[eq];
        if (/^seg:/.test(eq)) return 'LINE';
        return String(eq).toUpperCase();
    }
    function ack(ids) {
        var st = state();
        if (!ids || !ids.length) return;
        _alarmMap = alarmReduce(_alarmMap, (st && st.alarms) || [], st ? st.t : 0, ids);
        track('wts_alarm_ack', {});   // no payload: how many alarms were acknowledged is simulation data
        if (E.alarm) E.alarm.__sig = '';
        updatePill(st);
        if (drawerOpen) renderDrawer(st, true);
    }
    function ackAll() {
        var ids = [];
        for (var id in _alarmMap) if (Object.prototype.hasOwnProperty.call(_alarmMap, id) && _alarmMap[id].state !== 'ACK') ids.push(id);
        ack(ids);
    }

    // ── drawer (§6.5) ────────────────────────────────────────────────
    function toggleDrawer(onOff) {
        drawerOpen = onOff == null ? !drawerOpen : !!onOff;
        closeMenu();
        show(E.drawer, drawerOpen);
        drawerSig = '';
        if (drawerOpen) renderDrawer(state(), true);
        updateToolbar(state());
    }
    function renderDrawer(st, force) {
        var ids = Object.keys(_alarmMap).sort(function (a, b) {
            var x = _alarmMap[a], y = _alarmMap[b];
            return (SEV_RANK[y.sev] || 0) - (SEV_RANK[x.sev] || 0) || num(y.tOn, 0) - num(x.tOn, 0);
        });
        var log = (st && st.alarmLog) || [];
        var W = designWarnings(st);
        var sig = drawerTab + '|' + ids.map(function (i) { return i + _alarmMap[i].state + alarmText(almShow(_alarmMap[i], st)); }).join(',') + '|' + log.length + '|' +
            (log.length ? log[log.length - 1].t : 0) + '|' + W.length + unitsSys();
        if (!force && sig === drawerSig) return;
        drawerSig = sig;
        var nAl = ids.length;
        var h = '<div class="wtsl-dtabs" role="tablist"><button type="button" data-wts-ui role="tab" data-act="dtab" data-v="alarms" class="' + (drawerTab === 'alarms' ? 'on' : '') +
            '" aria-selected="' + (drawerTab === 'alarms') + '">Alarms (' + nAl + ')</button><button type="button" data-wts-ui role="tab" data-act="dtab" data-v="events" class="' +
            (drawerTab === 'events' ? 'on' : '') + '" aria-selected="' + (drawerTab === 'events') + '">Events</button></div><div class="wtsl-dbody">';
        if (drawerTab === 'alarms') {
            if (!nAl) h += '<div class="wtsl-empty">No active or unacknowledged alarms</div>';
            ids.forEach(function (id) {
                var a = almShow(_alarmMap[id], st);
                h += '<div class="wtsl-row ' + (a.state === 'UNACK' ? 'unack' : a.state === 'RTN' ? 'rtn' : '') + '" data-act="focus" data-v="' + esc(a.eq) + '">' +
                    '<span class="wtsl-sev" data-s="' + esc(a.sev) + '">' + esc(a.sev) + '</span><span class="t">T+' + esc((_sim && G.WTS_sim && G.WTS_sim.fmtClock ? G.WTS_sim.fmtClock(a.tOn) : fmtClockLocal(a.tOn))) + '</span>' +
                    '<span class="tg">' + esc(a.tag || a.id) + '</span><span class="m" title="' + esc(alarmText(a)) + '">' + esc(alarmText(a)) + '</span>' +
                    (a.state === 'ACK' ? '<span class="s">ACK</span>' : '<button type="button" data-wts-ui class="wtsl-b" data-act="ack" data-v="' + esc(a.id) + '">' + (a.state === 'RTN' ? 'Ack RTN' : 'Ack') + '</button>') + '</div>';
            });
            h += '<div class="wtsl-dh">Design warnings (steady calculation)</div>';
            if (!W.length) h += '<div class="wtsl-dw" style="color:#6e7681">None — the steady calculation is within limits.</div>';
            W.forEach(function (w) {
                var ic = w.t === 'error' || w.t === 'warn' ? '⚠' : w.t === 'info' ? '❄' : 'ℹ';
                h += '<div class="wtsl-dw">' + ic + ' ' + esc(w.m) + '</div>';
            });
        } else {
            if (!log.length) h += '<div class="wtsl-empty">No events yet</div>';
            for (var i = log.length - 1; i >= 0; i--) {
                var ev = log[i];
                h += '<div class="wtsl-ev"><span class="t">T+' + esc(fmtClockLocal(ev.t)) + '</span><span class="ty">' + esc(ev.type) + '</span><span>' +
                    esc((ev.tag ? ev.tag + ' · ' : '') + (ev.msg || '')) + '</span></div>';
            }
        }
        h += '</div><div class="wtsl-dfoot"><button type="button" data-wts-ui class="wtsl-b" data-act="ackall">Ack all</button>' +
            '<button type="button" data-wts-ui class="wtsl-b" data-act="drawer-close">Close</button></div>';
        var sc = q('.wtsl-dbody', E.drawer), top = sc ? sc.scrollTop : 0;
        E.drawer.innerHTML = h;
        var sc2 = q('.wtsl-dbody', E.drawer); if (sc2) sc2.scrollTop = top;
    }

    // ── info card (§6.6) ─────────────────────────────────────────────
    // Row spec: [label, getter(st) → string, cls, design(st, flow) → string|null]
    function cardSpec(id) {
        var P = function (v) { return fmtU(v, 'pressureG'); }, T = function (v) { return fmtU(v, 'temperature', 1); };
        var N = function (st, k) { return (st && st.nodes && st.nodes[k]) || {}; };
        var F = function (fl, path) { var o = fl; for (var i = 0; o && i < path.length; i++) o = o[path[i]]; return o; };
        switch (id) {
            case 'wellhead': return { rows: [
                ['Pressure', function (s) { return P(N(s, 'wellhead').P); }, 'p', function (s, f) { return isNum(F(f, ['inputs', 'Pwh'])) ? 'design ' + P(f.inputs.Pwh) : null; }],
                ['Temperature', function (s) { return T(N(s, 'wellhead').T); }, 't', function (s, f) { return isNum(F(f, ['inputs', 'Twh'])) ? 'design ' + T(f.inputs.Twh) : null; }],
                ['Hydrate T', function (s) { return T(N(s, 'wellhead').th); }, 't'],
                ['Gas', function (s) { return fmtU(num(s && s.inputs && s.inputs.Qg, NaN) * num(s && s.f, 1), 'gasRate'); }, ''],
                ['Oil', function (s) { return fmtU(num(s && s.inputs && s.inputs.Qo, NaN) * num(s && s.f, 1), 'oilRate'); }, ''],
                ['Water', function (s) { return fmtU(num(s && s.inputs && s.inputs.Qw, NaN) * num(s && s.f, 1), 'liquidRate'); }, ''],
                ['GOR', function (s) { return gorTxt(gorOf(s, 'tot')); }, '', function (s) { return lpOn(s) ? 'total (GOR1 + GOR2)' : null; }]],
                spark: [{ keys: ['Pwh'], label: 'WHP', cat: 'pressureG' }, { keys: ['Twh'], label: 'Wellhead T', cat: 'temperature' }] };
            case 'esd': return { rows: [
                ['State', function (s) { var e = s && s.esd; return !e ? '—' : e.tripped ? (e.manual ? 'CLOSED (manual)' : 'TRIPPED') : e.moving ? 'MOVING' : 'OPEN'; }, ''],
                ['Travel', function (s) { return pctStr(s && s.esd && s.esd.travel); }, ''],
                ['Upstream P', function (s) { return P(N(s, 'wellhead').P); }, 'p'],
                ['Downstream P', function (s) { return P(N(s, 'esd').P); }, 'p'],
                ['Cause', function (s) { var e = s && s.esd; return e && e.tripped ? (e.causeMsg || e.cause || '—') : '—'; }, '']],
                spark: [{ keys: ['Pwh', 'Pchoke'], label: 'WHP · choke out', cat: 'pressureG', indep: true }],
                widget: 'travel', actions: 'esd' };
            case 'choke': return { rows: [
                ['Upstream P', function (s) { return P(N(s, 'choke').Pin); }, 'p'],
                ['Downstream P', function (s) { return P(N(s, 'choke').P); }, 'p', function (s, f) { return isNum(F(f, ['choke', 'Pout'])) ? 'design ' + P(f.choke.Pout) : null; }],
                ['Regime', function (s) { var c = N(s, 'choke'); return (c.flowLimited ? 'LIMITED · ' : '') + String(c.regime || '—').toUpperCase(); }, ''],
                // v3.3.4: the in-service leg (rows only while the snapshot or the page has the two-leg manifold); Bean = the effective bean
                ['In service', function (s) { var K = ckLegs(s); return 'Leg ' + (K.leg === 'fixed' ? 'B · ' : 'A · ') + CK_LEGS[K.leg]; }, 'f', null, function (s) { return ckLegs(s).has; }],
                ['Bean', function (s) { var c = N(s, 'choke'); return isNum(c.bean) ? c.bean + '/64″' : '—'; }, 'f',
                    function (s) { var K = ckLegs(s); if (!K.has) return null; var f = function (v) { return isNum(v) ? v + '/64″' : '—'; };
                        return (K.leg === 'adj' ? '▸ ' : '') + 'Adjustable ' + f(K.beanAdj) + ' · ' + (K.leg === 'fixed' ? '▸ ' : '') + 'Positive ' + f(K.beanFix); }],
                ['ΔP', function (s) { var c = N(s, 'choke'); return fmtU(num(c.Pin, NaN) - num(c.P, NaN), 'pressureG'); }, 'p'],
                ['Outlet T', function (s) { return T(N(s, 'choke').T); }, 't'],
                ['J-T ΔT', function (s) { var v = N(s, 'choke').dTjt; return isNum(v) ? fmtU(v, 'tempDelta', 1) : '—'; }, 't'],
                ['Capacity', function (s) { return fmtU(N(s, 'choke').QmaxMMscfd, 'gasRate'); }, ''],
                // v3.3.1: sand reaching the bean and the steel-equivalent erosion screening (rows shown only while sand is on)
                ['Sand to choke', function (s) { return fmtS(s.sand.toChoke_lbd, 'massDay'); }, '', null, sandOn],
                ['Choke erosion', function (s) { return erosionTxt(s); }, '', function (s) { return erosionSub(s); }, sandOn]],
                spark: [{ keys: ['Pchoke'], label: 'Choke outlet P', cat: 'pressureG' }], widget: 'capacity', actions: 'bean' };
            case 'heater': return { rows: [
                ['Outlet P', function (s) { return P(N(s, 'heater').P); }, 'p'],
                ['Inlet T', function (s) { return T(N(s, 'heater').Tin); }, 't'],
                ['Outlet T', function (s) { return T(N(s, 'heater').T); }, 't', function (s, f) { return isNum(F(f, ['inputs', 'Thtr'])) ? 'setpoint ' + T(f.inputs.Thtr) : null; }],
                ['Firing', function (s) { var h = N(s, 'heater'); return h.bypass ? 'BYPASSED' : pctStr(h.firing); }, ''],
                ['Duty', function (s) { return fmtU(N(s, 'heater').dutyMMBtuHr, 'powerLarge'); }, '', function (s, f) { return isNum(F(f, ['heater', 'dutyMMBtuHr'])) ? 'design ' + fmtU(f.heater.dutyMMBtuHr, 'powerLarge') : null; }],
                ['Hydrate T', function (s) { return T(N(s, 'heater').th); }, 't'],
                // v1.5.0: CK-102 on the H-101 inlet (row only while CK-102 is in the rig-up)
                ['Heater choke', function (s) { var c = N(s, 'heaterChoke'); return ck2Bypassed(s) ? 'CK-102 · ' + CK2_BYP :
                    'CK-102 ' + (isNum(c.bean) && c.bean > 0 ? c.bean + '/64″ · ' : '') + String(c.regime || '—').toUpperCase(); }, '',
                    function (s) { var c = N(s, 'heaterChoke'); return ck2Active(s) ? fmtParts(c.Pin, 'pressureG').v + ' → ' + P(c.P) : null; },
                    function (s) { return rigIn(s, 'heaterChoke'); }]],
                actions: 'bypass' };
            case 'separator': return { rows: [
                ['Pressure', function (s) { return P(s && s.sep && s.sep.P); }, 'p'],
                ['Setpoint', function (s) { var p = s && s.sep; if (!p) return '—'; var a = P(p.SP); return isNum(p.SPeff) && Math.abs(p.SPeff - p.SP) > 0.5 ? a + ' (ramp ' + fmtParts(p.SPeff, 'pressureG').v + ')' : a; }, 'p'],
                ['Temperature', function (s) { return T(s && s.sep && s.sep.T); }, 't'],
                ['Liquid (inlet)', function (s) { return pctStr(s && s.sep && s.sep.c1 && s.sep.c1.fracL); }, ''],
                ['Interface', function (s) { return pctStr(s && s.sep && s.sep.c1 && s.sep.c1.fracW); }, ''],
                ['Oil bucket', function (s) { return pctStr(s && s.sep && s.sep.bucket && s.sep.bucket.frac); }, ''],
                ['Gas out', function (s) { return fmtU(s && s.sep && s.sep.gasOut_mmscfd, 'gasRate'); }, ''],
                // release 4.1: GOR1 = separator gas meter FE-101 ÷ oil meter (row only with an engine that splits the GOR)
                ['GOR1', function (s) { return gorTxt(gorOf(s, 1)); }, '', function () { return 'separator (FE-101 ÷ oil meter)'; }, lpHas],
                ['Residence', function (s) { var v = s && s.sep && s.sep.tRes_min; return isNum(v) && v < 9999 ? numStr(v, 1) + ' min' : '—'; }, ''],
                ['Oil dump', function (s) { var d = s && s.sep && s.sep.oilDump; return d ? fmtU(d.q_bpd, 'liquidRate') + (d.x > 0.02 ? ' · open' : '') : '—'; }, ''],
                ['Water dump', function (s) { var d = s && s.sep && s.sep.waterDump; return d ? fmtU(d.q_bpd, 'liquidRate') + (d.x > 0.02 ? ' · open' : '') : '—'; }, ''],
                // v3.3.1: sand carried into V-101 (accounting only; shown once any has arrived)
                ['Sand in V-101', function (s) { var p = s.sand.sep || {}; return fmtU(p.lb, 'mass', 0) + ' · ' + fmtS(p.ft3, 'volumeFt3') + ' bulk'; }, '',
                    function (s) { var p = s.sand && s.sand.sep; return p && isNum(p.frac) ? pctStr(p.frac) + ' of the water section below LSL' : null; },
                    function (s) { return !!(s && s.sand && s.sand.cum && s.sand.cum.toSep_lb > 0); }]],
                spark: [{ keys: ['Psep', 'PsepSP'], label: 'Pressure · SP', cat: 'pressureG', lim: 'sepP' },
                        { keys: ['bucketFrac', 'ifaceFrac'], label: 'Bucket · interface', cat: 'frac', lim: 'sepL' }],
                widget: 'sepgauge', actions: 'sp' };
            case 'surge': return { rows: [
                ['Level (A+B)', function (s) { return pctStr(s && s.surge && s.surge.frac); }, ''],
                // v3.3.4: the two compartments fill independently — which side fills (inlet open) and which transfers (LCV-201 suction)
                ['Line-up', function (s) { var C = s && s.surge && s.surge.comps; return C && C.length === 2 ? surgeRoles(C, s.surge, s) : '—'; }, 'f',
                    function (s) { return 'Each side has its own inlet; ▸ inlet open (filling) · ▾ LCV-201 suction (transferring to ' + xferDest(s) + ')'; }],
                ['T-201A', function (s) { return surgeRow(s, 0); }, 'f'],
                ['T-201B', function (s) { return surgeRow(s, 1); }, 'f'],
                ['Pressure', function (s) { return fmtU(s && s.surge && s.surge.P, 'pressureTank'); }, 'p', function (s, f) { return isNum(F(f, ['sim', 'surgeP_psig'])) ? 'SP ' + fmtU(f.sim.surgeP_psig, 'pressureTank') : null; }],
                ['Liquid', function (s) { var u = s && s.surge; return u ? fmtU(num(u.Vo_bbl, 0) + num(u.Vw_bbl, 0), 'volume') : '—'; }, '', function (s) { return s && s.surge && isNum(s.surge.cap_bbl) ? 'of ' + fmtU(s.surge.cap_bbl, 'volume') : null; }],
                ['Water cut', function (s) { var u = s && s.surge; return u && isNum(u.frac) && u.frac > 0.001 ? pctStr(num(u.fracW, 0) / u.frac) : '—'; }, ''],
                ['Transfer', function (s) { return xferTxt(s); }, '', function (s) { var p = xferOf(s); return p && isNum(p.q_bpd) && p.q_bpd > 0 ? fmtU(p.q_bpd, 'liquidRate') : null; }],
                // review round 2 (4.1): no transfer ΔP, tank gas, GOR2 or LP back P on the card of a T-201 that is out of the
                // rig-up (with T-202 standing in, those rows are on the T-202 card)
                ['Transfer ΔP', function (s) { var p = xferOf(s); return p && isNum(p.dP_psi) ? fmtU(p.dP_psi, 'pressure', 1) : '—'; }, 'p',
                    function (s) { var p = xferOf(s); return p ? (boostOn(s) ? 'LCV-201 by vessel pressure + P-201 booster' : 'LCV-201 by vessel pressure (no pump)') + (isNum(p.dPdesign_psi) ? ' · design ' + fmtU(p.dPdesign_psi, 'pressure', 1) : '') : null; },
                    function (s) { return !rigOut(s, 'surge'); }],
                ['Time to HH', function (s) { var v = s && s.surge && s.surge.tFull_s; return isNum(v) ? fmtClockLocal(v) : '—'; }, ''],
                ['Flash (calc, PVT)', function (s) { var v = s && s.surge && s.surge.flash_mscfd; return isNum(v) ? fmtU(v, 'gasRateSmall', 1) : '—'; }, ''],
                // release 4.1: the tank gas metered on the LP flare line (FT-201), GOR2 and the LP back pressure
                ['Tank gas FT-201', function (s) { return lpMeterTxt(s); }, '', function (s) { return lpNowTxt(s, true); }, lpU1],
                ['GOR2', function (s) { return gorTxt(gorOf(s, 2)); }, '', function () { return 'tank gas (FT-201 ÷ oil meter)'; }, lpU1],
                ['LP back P', function (s) { return P(s.lp.P_in_psig); }, 'p', function (s) { return s.lp.psvIn ? 'PSV lifting into the LP line' : null; }, lpU1],
                ['Auto-divert', function (s) { return autoTxt(s && s.surge && s.surge.auto); }, '']],
                spark: [{ keys: ['surgeFracA', 'surgeFracB'], label: 'A · B level', cat: 'frac', lim: 'surgeL' }, { keys: ['surgeP'], label: 'Pressure', cat: 'pressureG' }],
                widget: 'strap', actions: 'surge' };
            // P-201: downstream of the gauge tank (T-301 → export / burner); T-201 → T-301 runs on the surge tank pressure
            case 'pump': return { rows: [
                ['State', function (s) { return pumpShort(s); }, ''],
                ['Service', function (s) { return boostOn(s) ? 'T-201 → P-201 → export (booster)' : 'T-301 → export / burner'; }, ''],
                ['Rate', function (s) { var p = s && s.gauge && s.gauge.pump; return fmtU(p && p.q_bpd, 'liquidRate'); }, '', function (s) { var p = s && s.gauge && s.gauge.pump; return p && isNum(p.design_bpd) ? 'design ' + fmtU(p.design_bpd, 'liquidRate') : null; }],
                ['Draining', function (s) { var T = s && s.gauge && s.gauge.tanks; if (!T || !T[0]) return '—'; var d = [0, 1].filter(function (i) { return T[i].state === 'draining'; }).map(function (i) { return T[i].tag; }); return d.length ? d.join(' + ') : 'none'; }, '', null, function (s) { return !boostOn(s); }],
                ['Surge transfer', function (s) { return 'LCV-201 ' + xferShort(s) + (boostOn(s) ? ' → P-201 booster' : ' (no pump)'); }, '']] };
            case 'gauge': return { rows: [
                ['Inlet', function (s) { var g = s && s.gauge, T = g && g.tanks; if (!T || !T[0]) return '—'; if (T[0].inlet == null) return T[num(g.active, 0)].tag;
                    return g.blocked ? 'BLOCKED (both closed)' : [0, 1].filter(function (i) { return T[i].inlet; }).map(function (i) { return T[i].tag; }).join(' + '); }, ''],
                ['T-301A', function (s) { return gtRow(s, 0); }, ''],
                ['T-301B', function (s) { return gtRow(s, 1); }, ''],
                ['Last batch', function (s) { var r = s && s.rates; return fmtU(r && r.tank_stbd, 'oilRate'); }, ''],
                // 4.8 (audit simulator-improve-batch-vs-meter): one batch is biased by the surge-transfer cycle; the running figures are not
                ['Batch average', function (s) { var m = mfOf(s); return m ? fmtU(m.twaRate_stbd, 'oilRate') + ' · ' + m.n + ' batch' + (m.n === 1 ? '' : 'es') : '—'; }, ''],
                ['Meter factor', function (s) { var m = mfOf(s); return m && isNum(m.factor) ? fmtU(m.factor, "ratio", 3) + ' (tank ÷ oil meter)' : '—'; }, ''],
                ['BS&W', function (s) { var r = s && s.rates; return fmtU(r && r.bsw_pct, 'percent', 1); }, ''],
                ['Shrinkage', function (s) { var r = s && s.rates; return fmtU(r && r.shrink_pct, 'percent', 1); }, ''],
                ['Auto-divert', function (s) { return autoTxt(s && s.gauge && s.gauge.auto); }, '']],
                spark: [{ keys: ['gaugeFracA', 'gaugeFracB'], label: 'A · B level', cat: 'frac', lim: 'gauge' }],
                widget: 'gstrap', actions: 'swap' };
            case 'flare': return { rows: [
                ['Flared gas', function (s) { return fmtU(N(s, 'flare').qMMscfd, 'gasRate'); }, ''],
                ['Header P', function (s) { return P(N(s, 'flare').P); }, 'p', null, function (s) { return !bypLine(s); }],   // flare-only rows: hidden while bypLine
                ['Line P (u/s)', function (s) { return P(N(s, 'flare').Pline); }, 'p'],
                ['Line vel', function (s) { var g = s && s.segs && s.segs[4]; return g ? fmtU(g.vel, 'velocity') : '—'; }, '', null, function (s) { return !bypLine(s); }],
                ['Flared total', function (s) { return fmtU(s && s.cum && s.cum.flare_mmscf, 'gasVolume'); }, ''],
                // v1.5.0 V-101 out: the destination of the whole stream; with a production line the flame is out and the totals go
                // to the line (NRV-501 / XV-501 at the tie-in), with FS-401 out too the tank relief goes to vent
                ['Well stream to', function (s) { return bypLine(s) ? 'Production line' : bypSurge(s) ? 'Surge tank ' + surgeRecv(s) : 'Burner / flare line'; }, '', null, function (s) { return rigOut(s, 'separator'); }],
                ['Production line', function (s) { return P(sepByOf(s).P_psig); }, 'p', function () { return 'NRV-501 / XV-501 at the tie-in · PSHH-104 on the bypass path'; }, bypLine],
                ['To production line', function (s) { var c = (s && s.cum) || {}; return fmtU(num(c.toLine_gas_mscf, 0) / 1000, 'gasVolume'); }, '',
                    function (s) { var c = (s && s.cum) || {}; return 'oil ' + fmtU(num(c.toLine_oil_stb, 0), 'oilVolume') + ' · water ' + fmtU(num(c.toLine_water_bbl, 0), 'volume'); }, bypLine],
                ['To vent', function (s) { return fmtU(num(s && s.cum && s.cum.toVent_gas_mscf, 0) / 1000, 'gasVolume'); }, '', function () { return 'relief and vent gas of the tanks (FS-401 out)'; }, ventOn],
                // release 4.1: HP tip (separator gas) and LP tip (tank gas through FT-201) on FS-401
                ['HP tip', function (s) { return fmtU(N(s, 'flare').qHP_mmscfd, 'gasRate'); }, '', null, lpOn],
                ['LP tip', function (s) { return fmtU(N(s, 'flare').qLP_mmscfd, 'gasRate'); }, '', function (s) { return s.lp.to === 'vent' ? 'to the atmospheric vent (no LP flame)' : null; }, lpOn],
                ['LP line vel', function (s) { var l = s.lp; return fmtU(l.vel_fts, 'velocity') + (isNum(l.vPct) ? ' · ' + Math.round(l.vPct) + '%' : ''); }, '',
                    function (s) { return s.lp.vSt && s.lp.vSt !== 'OK' ? String(s.lp.vSt) : null; }, lpOn]],
                spark: [{ keys: ['qgFlare'], label: 'Flared gas', cat: 'gasRate' }], widget: 'linevel' };
            // v1.5.0 CK-102 heater inlet choke (on the H-101 inlet, downstream of the heater-bypass tee; in line only through H-101)
            case 'heaterChoke': {
                var K = function (s) { return N(s, 'heaterChoke'); };
                return { rows: [
                    ['Upstream P', function (s) { return P(K(s).Pin); }, 'p', function () { return 'between the chokes (PAH-102)'; }],
                    ['Downstream P', function (s) { return P(K(s).P); }, 'p'],
                    ['Regime', function (s) { var c = K(s); return (c.flowLimited ? 'LIMITED · ' : '') + String(c.regime || '—').toUpperCase(); }, ''],
                    ['Bean', function (s) { var c = K(s); return isNum(c.bean) && c.bean > 0 ? c.bean + '/64″' : '—'; }, ''],
                    ['Position', function (s) { return K(s).pos === 'midcoil' ? 'Between the coil passes' : 'On the heater inlet'; }, 'w'],
                    ['ΔP', function (s) { var c = K(s); return fmtU(num(c.Pin, NaN) - num(c.P, NaN), 'pressure'); }, 'p'],
                    ['J-T ΔT', function (s) { var v = K(s).dTjt; return isNum(v) ? fmtU(v, 'tempDelta', 1) : '—'; }, 't'],
                    ['Outlet T', function (s) { return T(K(s).T); }, 't', function (s) { var c = K(s); return isNum(c.Tin) ? 'inlet ' + T(c.Tin) : null; }],
                    ['Hydrate T / margin', function (s) { var c = K(s); return T(c.th) + (isNum(c.T) && isNum(c.th) ? ' · ' + fmtU(c.T - c.th, 'tempDelta', 1) : ''); }, 't',
                        function (s) { var c = K(s); return c.hyd ? '⚠ CK-102 outlet in the hydrate region' : null; }],
                    ['Pair capacity', function (s) { return fmtU(K(s).QmaxMMscfd, 'gasRate'); }, '', function () { return 'CK-101 and CK-102 in series'; }],
                    ['Limiter', function (s) { var l = K(s).limiter; return l === 'both' ? 'CK-101 + CK-102' : l || '—'; }, ''],
                    ['Design P (PAH-102)', function (s) { return P(num(K(s).designP_psig, 1440)); }, 'p',
                        function (s) { var d = num(K(s).designP_psig, 1440); return 'PAH-102 at 90 % = ' + P(0.9 * d) + (K(s).pos === 'midcoil' ? ' · line and H-101 pass 1' : ' · line CK-101 → CK-102'); }],
                    ['Note', function (s) { return K(s).note || ''; }, '', null, function (s) { return !!K(s).note; }]],
                    spark: [{ keys: ['Pck2'], label: 'Pressure between the chokes', cat: 'pressureG' }], actions: 'bean2',
                    note: 'CK-102 takes part of the pressure drop. It is in line only while the stream goes through H-101; with the heater ' +
                        'bypassed it is bypassed too. The rate stays set by the steady choke check (a subcritical CK-101 does not change the rate here).' };
            }
            // release 4.1: LP flare line — PCV-201 / PCV-203 and PSV-201 / PSV-202 through FT-201 to the LP tip on FS-401
            case 'lp': {
                var Lp = function (s) { return (s && s.lp) || {}; }, on = function (s) { return lpOn(s); };
                return { rows: [
                    ['Service', function (s) { var l = Lp(s); return !lpHas(s) ? '—' : !l.on ? 'Not in service' : l.to === 'vent' ? 'To the atmospheric vent (FS-401 out)' : 'To the LP tip on FS-401'; }, 'w',
                        function (s) { return lpHas(s) && !Lp(s).on ? 'tank gas to the HP flare header' : null; }],
                    ['Line', function (s) { var l = Lp(s); return (l.nps != null ? l.nps + '″' : '—') + (l.sch != null ? ' SCH ' + l.sch : '') + ' · ' + fmtU(l.L_ft, 'length', 0); }, 'f',
                        function (s) { var l = Lp(s); return isNum(l.ID_in) ? 'ID ' + fmtU(l.ID_in, 'lengthSmall', 3) : null; }, on],
                    // review 4.1: the instantaneous flow and the FT-201 reading (10-min average) are separate rows, each named
                    ['Flow (now)', function (s) { return fmtU(Lp(s).q_mscfd, 'gasRateSmall', 1); }, '', function (s) { return lpNowTxt(s); }, on],
                    ['FT-201 (10-min avg)', function (s) { return lpMeterTxt(s); }, '', function () { return 'the GOR2 basis'; }, on],
                    ['Meter', function (s) { var l = Lp(s); return (LP_METER_TXT[l.meterType] || String(l.meterType || '—')) + (l.unc_txt ? ' · ' + l.unc_txt : ''); }, 'w f',
                        function (s) { var l = Lp(s); return (l.turndown_txt ? 'turndown ' + lpTurndownTxt(l.turndown_txt) + ' · ' : '') + 'low-cut ' + lpCutTxt(l.lowCut_fts); }, on],
                    ['Inlet P', function (s) { return P(Lp(s).P_in_psig); }, 'p', function (s) { return 'tip ' + P(Lp(s).P0_psig); }, on],
                    ['ΔP', function (s) { return fmtU(Lp(s).dP_psi, 'pressure', 2); }, 'p', null, on],
                    ['Velocity', function (s) { var l = Lp(s); return fmtU(l.vel_fts, 'velocity') + (isNum(l.vPct) ? ' · ' + Math.round(l.vPct) + '%' : '') + (l.vSt && l.vSt !== 'OK' ? ' · ' + l.vSt : ''); }, '',
                        function (s) { var l = Lp(s); return 'limit ' + fmtU(l.ve_fts, 'velocity') + (isNum(l.mach) ? ' · Mach ' + numStr(l.mach, 2) : ''); }, on],
                    ['Sources', function (s) { return lpSrcTxt(Lp(s)); }, 'f', function (s) { return Lp(s).psvIn ? 'PSV lifting into the LP line' : null; }, on],
                    ['GOR1 (separator)', function (s) { return gorTxt(gorOf(s, 1)); }, '', null, on],
                    ['GOR2 (tank)', function (s) { return gorTxt(gorOf(s, 2)); }, '', null, on],
                    ['Total GOR', function (s) { return gorTxt(gorOf(s, 'tot')); }, '', function (s) { return s && s.rates && s.rates.separated === false ? 'V-101 out: no separator meters' : null; }, on],
                    ['Cumulative', function (s) { return fmtU(num(s && s.cum && s.cum.lpGas_mscf, 0) / 1000, 'gasVolume'); }, '', null, on],
                    ['Note', function (s) { return String(Lp(s).note || ''); }, 'w', null, function (s) { return !!Lp(s).note; }]],
                    spark: [{ keys: ['qgLP'], label: 'Tank gas (FT-201)', cat: 'gasRateSmall' }, { keys: ['gor1', 'gor2'], label: 'GOR1 · GOR2', cat: 'gor' }],
                    note: 'FT-201 meters the surge tank gas (PCV-201 / PCV-203) and PSV-201 / PSV-202 relief on the LP flare line. The meter uncertainty is a ' +
                        'display text, not a simulated bias. T-301 vents to atmosphere and is not metered.' };
            }
            // v3.3.1 DS-101 cyclonic desander (upstream of the choke)
            case 'desander': {
                var D = function (s) { return (s && s.desander) || {}; }, DS = function (s) { return D(s).sand || {}; }, DM = function (s) { return D(s).dump || {}; };
                var iso = function (s) { var p = DM(s).phase; return p === 'isolate' || p === 'bleed' || p === 'flush' || p === 'equalise' || p === 'held'; };
                return { rows: [
                    ['Inlet P', function (s) { return P(D(s).Pin); }, 'p'],
                    ['Outlet P', function (s) { return P(D(s).Pout); }, 'p'],
                    ['ΔP', function (s) { return fmtU(D(s).dP_psi, 'pressure', 1); }, 'p',
                        function (s) { var d = D(s); return 'clean ' + fmtParts(d.dPclean_psi, 'pressure', 1).v + ' · expected ' + fmtParts(d.dPexp_psi, 'pressure', 1).v + ' · design ' + fmtU(d.dPdesign_psi, 'pressure', 1); }],
                    ['Cut size', function (s) { var v = D(s).d50c_um; return isNum(v) && v > 0 ? Math.round(v) + ' µm' : '—'; }, ''],
                    ['Capture', function (s) { var v = D(s).eff; return isNum(v) ? numStr(v * 100, 1) + '%' : '—'; }, '',
                        function (s) { var v = D(s).effClean; return isNum(v) ? 'clean ' + numStr(v * 100, 1) + '%' : null; }],
                    ['Accumulator', function (s) { return pctStr(DS(s).acc_frac) + ' · ' + fmtU(DS(s).acc_lb, 'mass', 0); }, '',
                        function (s) { return isNum(DS(s).cap_lb) ? 'of ' + fmtU(DS(s).cap_lb, 'mass', 0) : null; }],
                    ['Buffer', function (s) { return pctStr(DS(s).buf_frac) + ' · ' + fmtU(DS(s).buf_lb, 'mass', 0); }, '',
                        function (s) { return isNum(DS(s).bufCap_lb) ? 'of ' + fmtU(DS(s).bufCap_lb, 'mass', 0) + ' (while isolated)' : null; }, iso],
                    ['Accumulator P', function (s) { return P(DM(s).Pacc); }, 'p', null, function (s) { return dumpBusy(D(s)); }],
                    ['Sand in', function (s) { return fmtS(DS(s).in_lbd, 'massDay'); }, ''],
                    ['Caught', function (s) { return fmtS(DS(s).capt_lbd, 'massDay'); }, ''],
                    ['To choke', function (s) { return fmtS(DS(s).out_lbd, 'massDay'); }, ''],
                    ['Choke erosion', function (s) { return erosionTxt(s); }, '', function (s) { return erosionSub(s); }],
                    ['Dump', function (s) { var m = DM(s), ph = m.phase || 'idle'; return (DUMP_TXT[ph] || String(ph).toUpperCase()) + (ph === 'held' && m.heldFrom ? ' (in ' + m.heldFrom + ')' : '') +
                        (ph !== 'idle' && ph !== 'held' && isNum(m.left_s) && m.left_s > 0 ? ' · ' + fmtClockLocal(m.left_s).replace(/^00:/, '') + ' left' : ''); }, '',
                        function (s) { var m = DM(s); return m.failed ? '✗ ' + (m.failMsg || 'dump failed') : null; }],
                    ['Last dump', function (s) { var m = DM(s); return isNum(m.lastT) ? 'T+' + fmtClockLocal(m.lastT) : 'none'; }, '',
                        function (s) { var m = DM(s); return isNum(m.count) ? m.count + ' dump' + (m.count === 1 ? '' : 's') : null; }],
                    ['Bypass', function (s) { return D(s).bypass ? 'ON · HV-104 open' : 'OFF'; }, ''],
                    ['Auto-dump', function (s) { var a = D(s).auto; return !a ? '—' : a.on ? 'ON · SP ' + Math.round(num(a.sp, 0.8) * 100) + '%' + (a.blocked ? ' · BLOCKED' : '') : 'OFF'; }, ''],
                    ['Rating', function (s) { var d = D(s); return fmtU(d.rating_psi, 'pressure', 0) + ' ' + (d.ratingOK === false || d.tempOK === false ? '✗' : dsSithpWeak(d) ? '⚠' : '✓'); }, '',
                        function (s) { var d = D(s); return (d.ratingOK === false ? '< ' : '≥ ') + 'max SITHP ' + fmtU(d.sithp_psi, 'pressureG', 0) + dsSithpNote(d) +
                            (d.tempOK === false ? ' · outside the temperature class' : ''); }]],
                    spark: [{ keys: ['dsAccFrac'], label: 'Accumulator sand', cat: 'frac', lim: 'dsAcc' }, { keys: ['dsDP'], label: 'Desander ΔP', cat: 'pressure' }],
                    widget: 'sandbar', actions: 'desander',
                    note: 'Choke erosion: steel-equivalent erosion (screening) — compares cases; hardened trims wear more slowly; not a bean life. ' +
                        'Auto-dump assumes an attended, interlocked dump system.' };
            }
            // v3.3.1 T-202 second surge tank (in parallel with T-201)
            case 'surge2': {
                var U = function (s) { return (s && s.surge2) || {}; };
                // release 4.1: two compartments A | B like T-201 (rows with the r[4] predicate); one compartment = the v3.3.1 rows
                var D2 = function (s) { return u2Dual(s); }, S1 = function (s) { return !u2Dual(s); }, dual0 = u2Dual(state());
                return { rows: [
                    ['Level', function (s) { return pctStr(U(s).frac); }, '', null, S1],
                    ['Level (A+B)', function (s) { return pctStr(U(s).frac); }, '', null, D2],
                    ['Line-up', function (s) { return surgeRoles(U(s).comps, U(s), s, 'surge2'); }, 'f',
                        function (s) { return 'Each side has its own inlet; ▸ inlet open (filling) · ▾ LCV-202 suction (transferring to ' + xferDest(s) + ')'; }, D2],
                    ['T-202A', function (s) { return surgeRow(s, 0, 'surge2'); }, 'f', null, D2],
                    ['T-202B', function (s) { return surgeRow(s, 1, 'surge2'); }, 'f', null, D2],
                    ['Pressure', function (s) { return fmtU(U(s).P, 'pressureTank'); }, 'p', function (s) { var u = U(s); return isNum(u.SPeff) ? 'SP ' + fmtU(u.SPeff, 'pressureTank') : null; }],
                    ['Liquid', function (s) { var u = U(s); return fmtU(num(u.Vo_bbl, 0) + num(u.Vw_bbl, 0), 'volume'); }, '', function (s) { return isNum(U(s).cap_bbl) ? 'of ' + fmtU(U(s).cap_bbl, 'volume') : null; }],
                    ['Water cut', function (s) { var u = U(s); return isNum(u.frac) && u.frac > 0.001 ? pctStr(num(u.fracW, 0) / u.frac) : '—'; }, ''],
                    ['Inlet XV-202', function (s) { var u = U(s); return u.moving ? (u.inlet ? 'OPENING ' : 'CLOSING ') + Math.round(num(u.pos, 0) * 100) + '%' : u.inlet ? 'OPEN' : 'SHUT'; }, '', null, S1],
                    ['Route', function (s) { return routeTxt(U(s).route); }, ''],
                    ['Share of dumps', function (s) { return pctStr(U(s).share); }, '', function (s) { var u = U(s); return isNum(u.Ph) ? 'header ' + fmtU(u.Ph, 'pressureTank') : null; }],
                    ['LCV-202', function (s) { var x = U(s).transfer || {}; return xfer2Short(s) + (isNum(x.q_bpd) && x.q_bpd > 0 ? ' · ' + fmtU(x.q_bpd, 'liquidRate') : ''); }, '',
                        function (s) { var x = U(s).transfer; return x && isNum(x.dP_psi) ? 'ΔP ' + fmtU(x.dP_psi, 'pressure', 1) + ' (vessel pressure, no pump)' : null; }],
                    ['Time to HH', function (s) { var v = U(s).tFull_s; return isNum(v) ? fmtClockLocal(v) : '—'; }, ''],
                    // review 4.1: on a par with T-201 — the same flash units and label, the LP line rows (PCV-203 / PSV-202 into FT-201),
                    // and FT-201 / GOR2 here while T-201 is out (T-202 is then the tank that is metered)
                    ['Flash (calc, PVT)', function (s) { var v = U(s).flash_mscfd; return isNum(v) ? fmtU(v, 'gasRateSmall', 1) : '—'; }, ''],
                    ['Tank gas FT-201', function (s) { return lpMeterTxt(s); }, '', function (s) { return lpNowTxt(s, true); }, function (s) { return lpOn(s) && rigOut(s, 'surge'); }],
                    ['GOR2', function (s) { return gorTxt(gorOf(s, 2)); }, '', function () { return 'tank gas (FT-201 ÷ oil meter)'; }, function (s) { return lpOn(s) && rigOut(s, 'surge'); }],
                    ['LP back P', function (s) { return P(s.lp.P_in_psig); }, 'p', function (s) { return s.lp.psvIn ? 'PSV lifting into the LP line' : null; }, function (s) { return lpOn(s) && rigIn(s, 'surge2'); }],
                    ['Auto-divert', function (s) { return autoTxt(U(s).divert); }, '', null, D2],
                    ['Auto route', function (s) { return autoTxt(U(s).auto); }, '']],
                    spark: [dual0 ? { keys: ['surge2FracA', 'surge2FracB'], alt: ['surge2Frac'], label: 'A · B level', cat: 'frac', lim: 'surge2L' }
                        : { keys: ['surge2Frac'], label: 'Level', cat: 'frac', lim: 'surge2L' }, { keys: ['surge2P'], label: 'Pressure', cat: 'pressureG' }],
                    widget: 'strap2', actions: 'surge2',
                    note: 'PSV-202 relieves blocked-outlet and gas blow-by cases, sized for the largest of blow-by through the larger dump valve, PCV-204 wide open, ' +
                        'the design flash with PCV-203 blocked and the minimum, at 10 % accumulation (PSV-201 keeps its v3.3 basis: blow-by through both dump valves at MAWP, so it is larger); ' +
                        'the fire case is not modelled.' };
            }
        }
        return { rows: [] };
    }
    function sandOn(s) { return !!(s && s.sand && s.sand.on); }
    function erosionTxt(s) {
        var c = s && s.sand && s.sand.choke;
        if (!c) return '—';
        return String(c.band || 'none').toUpperCase() + ' · ' + fmtS(c.erosion_mild, 'erosionDay');
    }
    function erosionSub(s) {
        var c = s && s.sand && s.sand.choke;
        return c ? fmtS(c.erosion_mpy, 'erosionRate') + ' · loss ' + fmtS(c.loss_mil, 'lossMil') + ' · screening' : null;
    }
    function surgeRow(s, i, eq) {
        var u = s && (eq === 'surge2' ? s.surge2 : s.surge), c = u && u.comps && u.comps[i];
        if (!c) return '—';
        return pctStr(c.frac) + (isNum(c.T) ? ' · ' + fmtU(c.T, 'temperature') : '') + ' · inlet ' + vState(c) + (c.suction ? ' · suction' : '');
    }
    // 'A filling · B transferring' (inlet open = filling, LCV-201 suction = transferring; both, or idle)
    // v3.3.4 review: the words come from the flows, not from the commands. 'filling' = inlet open and liquid reached that side
    // in the last FILL_HOLD_S of sim time (the separator dumps in batches, so fill_bpd is zero between dumps) while SDV-101 is
    // open; 'transferring' = LCV-201 suction on that side and LCV-201 open (drawing). A side lined up with no flow says what is
    // lined up instead: 'inlet open, no flow' (ESD, stopped well, no dump for a while) / 'suction, LCV-201 shut' (or stuck shut).
    // release 4.1: per tank (eq 'surge' = T-201 / LCV-201, 'surge2' = T-202 / LCV-202)
    var FILL_HOLD_S = 600, fillSeenK = { surge: [0, 0], surge2: [0, 0] }, fillSeenTK = { surge: Infinity, surge2: Infinity };
    function surgeRoles(C, su, st, eq) {
        var key = eq === 'surge2' ? 'surge2' : 'surge', xw = key === 'surge2' ? 'LCV-202' : 'LCV-201';
        if (!C || C.length !== 2) return '—';
        var pump = su && (su.transfer || su.pump), pOn = !pump || pump.on !== false;
        var t = st && isNum(st.t) ? st.t : null, esd = st && st.esd, shut = !!(esd && (esd.tripped || esd.open === false));
        if (t != null && t < fillSeenTK[key]) fillSeenK[key] = [t, t];   // a new run (reset / new sim): the run start counts as a dump
        if (t != null) fillSeenTK[key] = t;
        var fillSeen = fillSeenK[key];
        return [0, 1].map(function (i) {
            var c = C[i] || {}, r = [], fills, draws;
            if (isNum(c.fill_bpd)) {
                if (c.fill_bpd > 0.5 && t != null) fillSeen[i] = t;
                fills = !!c.inlet && !shut && (c.fill_bpd > 0.5 || (t != null && t - fillSeen[i] <= FILL_HOLD_S));
            } else fills = !!c.inlet && !shut;
            draws = !!c.suction && pOn && (!isNum(c.draw_bpd) || c.draw_bpd > 0.5);
            if (fills) r.push('filling'); else if (c.inlet) r.push('inlet open, no flow');
            if (draws) r.push('transferring');
            else if (c.suction) r.push(pump && pump.failed ? 'suction, ' + xw + ' stuck shut' : pOn ? 'suction, no draw' : 'suction, ' + xw + ' shut');
            return (i ? 'B ' : 'A ') + (r.length ? r.join(' + ') : 'idle') + ' ' + pctStr(c.frac);
        }).join(' · ');
    }
    // valve state text: commanded position, or travel with the actual opening while the valve strokes
    function vState(c) {
        if (!c) return '—';
        if (c.hold) return 'CLOSE HELD';
        if (c.moving) return (c.inlet ? 'OPENING ' : 'CLOSING ') + Math.round(num(c.pos, 0) * 100) + '%';
        return c.inlet ? 'OPEN' : 'CLOSED';
    }
    // LCV-201 surge → gauge transfer (no pump: the surge tank pressure drives the liquid)
    function xferTxt(s) {
        var p = xferOf(s);
        if (!p) return '—';
        if (rigOut(s, 'surge')) return 'OUT OF RIG-UP';
        return p.failed ? 'STUCK SHUT' : p.tripped ? 'TRIPPED' + tripTag(p.trip) : p.blocked ? 'BLOCKED' :
            p.on ? (p.lowDP ? 'OPEN · ΔP TOO LOW' : p.starved ? 'OPEN · STARVED' : 'OPEN') + (p.dest === 'export' ? ' → export' : '') : 'SHUT';
    }
    function tripTag(id) { return id === 'LSHH_GT' ? ' (LSHH-301)' : id === 'PUMP_DRYRUN' ? ' (LOW-LOW)' : ''; }
    function pumpSig(st) { var p = xferOf(st); return p ? (p.trip || '') + (p.canReset ? 'r' : '') : ''; }
    function pumpResetRow(st) {
        var p = xferOf(st);
        if (!p || !p.trip) return '';
        // no surge tank in the rig-up: LSHH-301 latched the T-301 inlet only (there is no LCV-201 in line)
        var nx = rigOut(st, 'surge');
        return '<div class="wtsl-actr"><span class="wtsl-hl">' + (nx ? 'LSHH-301 trip' : 'LCV-201 trip') + '</span><button type="button" data-wts-ui class="wtsl-b trip" data-act="xfer-reset"' +
            (p.canReset ? ' title="' + (nx ? 'Reset the latched LSHH-301 trip' : 'Reset the latched LCV-201 transfer trip') + '"' : ' disabled title="' + esc(p.resetBlock || 'permissive not met') + '"') + '>' +
            (nx ? 'Reset LSHH-301' : 'Reset LCV-201' + tripTag(p.trip)) + '</button></div>';
    }
    function strokeRow(eq, o, dis) {
        var v = Math.round(num(o && o.strokeS, 6));
        return '<div class="wtsl-actr"><span class="wtsl-hl">Valve stroke</span>' +
            '<button type="button" data-wts-ui class="wtsl-b" data-act="stroke" data-v="' + eq + ':-1" aria-label="Stroke time minus 1 s"' + (dis ? bAttr(dis) : ' title="Stroke − 1 s"') + '>−</button>' +
            '<span class="val" title="Divert valve full-stroke time">' + v + ' s</span>' +
            '<button type="button" data-wts-ui class="wtsl-b" data-act="stroke" data-v="' + eq + ':1" aria-label="Stroke time plus 1 s"' + (dis ? bAttr(dis) : ' title="Stroke + 1 s"') + '>+</button></div>';
    }
    function autoTxt(a) { return !a ? '—' : a.on ? 'ON · SP ' + Math.round(num(a.sp, 0) * 100) + '%' : 'OFF'; }
    function gtRow(s, i) {
        var t = s && s.gauge && s.gauge.tanks && s.gauge.tanks[i];
        if (!t) return '—';
        return fmtU(num(t.Vo_bbl, 0) + num(t.Vw_bbl, 0), 'volume', 1) + ' · ' + String(t.state || '').toUpperCase() + (t.hh ? ' · LSHH TRIP' : '') +
            (t.moving || t.hold ? ' · inlet ' + vState(t) : '');
    }
    function onPick(id) {
        if (id && EQ_IDS.indexOf(id) >= 0) openCard(id); else closeCard();
    }
    function openCard(id) {
        closeMenu(); closePop(); closeVin();          // a card and a tank box never stand on top of each other
        cardId = id;
        var spec = cardSpec(id), st = state();
        var h = '<div class="wtsl-grab"></div><div class="wtsl-ch"><span class="n">' + (stepMap(st)[id] || STEP[id] || '') + '</span><div class="tt"><b>' + TAG[id] + '</b><span>' + esc(NAME[id]) + '</span></div>' +
            '<span class="wtsl-chip" data-cref="chip">OK</span><button type="button" data-wts-ui class="wtsl-b ic" data-act="card-close" aria-label="Close" title="Close (Esc)">' + ICON.x + '</button></div>' +
            '<div class="wtsl-cb"><div class="wtsl-kv">';
        spec.rows.forEach(function (r, i) {
            var vis = true; if (r[4]) { try { vis = !!r[4](st); } catch (e) { vis = false; } }
            h += '<div data-cref="r' + i + '"' + (/(^| )f( |$)/.test(r[2] || '') ? ' class="f"' : '') + (vis ? '' : ' hidden') + '><div class="l">' + esc(r[0]) + '</div><div class="v ' + (r[2] || '') + '" data-cref="v' + i + '">—</div>' + (r[3] ? '<div class="d" data-cref="d' + i + '"></div>' : '') + '</div>';
        });
        h += '</div>';
        (spec.spark || []).forEach(function (sp, i) {
            h += '<div class="wtsl-sh">' + esc(sp.label) + '</div><canvas class="wtsl-sk" data-cref="sk' + i + '" width="280" height="56"></canvas>' +
                '<div class="wtsl-skl"><span data-cref="skt' + i + '"></span><span>now</span></div>';
        });
        if (spec.widget) h += '<div data-cref="wg"></div>';
        if (spec.actions) h += '<div class="wtsl-act" data-cref="act"></div>';
        h += '<div class="wtsl-rigout" data-cref="rigout" hidden></div>';
        if (spec.note) h += '<div class="wtsl-note">' + esc(spec.note) + '</div>';
        h += '</div><div class="wtsl-cf"><button type="button" data-wts-ui class="wtsl-link" data-act="card-edit">Edit inputs ↓</button></div>';
        E.card.innerHTML = h;
        cardRefs = { spec: spec };
        Array.prototype.forEach.call(E.card.querySelectorAll('[data-cref]'), function (e) { cardRefs[e.getAttribute('data-cref')] = e; });
        renderCardActions(st);
        show(E.card, true);
        vizEl.classList.add('card-open');
        both(function (h) { h.select(id); });
        updateCard(st, true);
        pushInsets();
    }
    function closeCard() {
        if (!cardId) return;
        cardId = null; cardRefs = null;
        show(E.card, false);
        vizEl.classList.remove('card-open');
        both(function (h) { h.select(null); });
        pushInsets();
    }
    function renderCardActions(st) {
        if (!cardRefs || !cardRefs.act) return;
        var a = cardRefs.spec.actions, h = '', sig;
        var es = esdState(st);
        if (a === 'esd') {
            sig = 'esd' + es + (st && st.esd && st.esd.canReset);
            h = es === 'open' ? '<button type="button" data-wts-ui class="wtsl-b wtsl-esd" data-act="card-trip">Trip ESD</button>'
                : '<button type="button" data-wts-ui class="wtsl-b wtsl-esd rst" data-act="esd-reset"' + (st.esd.canReset ? '' : ' disabled') + '>Reset ESD</button>';
        } else if (a === 'bean') {
            // v3.3.4 two-leg manifold: leg in service (#wts_ckLeg), adjustable bean ±4 (#wts_bean), positive bean ±2 (#wts_beanFix)
            var b = readHost('wts_bean'), K1 = ckLegs(st), hasLeg = !!hostEl('wts_ckLeg'), hasFix = !!hostEl('wts_beanFix');
            var bF = readHost('wts_beanFix'); if (!isNum(bF)) bF = K1.beanFix;
            var dLeg = hasLeg ? '' : 'No "Choke in service" input on the page', dFix = hasFix ? '' : 'No "Positive choke bean (64ths)" input on the page';
            sig = 'bean' + b + '|' + bF + '|' + K1.leg + dLeg + dFix + '|' + mode;
            h = '<div class="wtsl-actr"><span class="wtsl-hl">In service</span>' + ['adj', 'fixed'].map(function (lg) {
                    var on = K1.leg === lg;
                    return '<button type="button" data-wts-ui class="wtsl-b' + (on ? ' on' : '') + '" data-act="ckleg" data-v="' + lg + '" aria-pressed="' + on + '"' +
                        (dLeg ? bAttr(dLeg) : ' title="' + esc((on ? 'In service: ' : 'Put in service: ') + CK_LEGS[lg]) + '"') + '>' + (lg === 'adj' ? 'Adjustable' : 'Positive') + '</button>';
                }).join('') + '</div>' +
                ((mode === '3d' || hNow()) && !dLeg ? '<div class="wtsl-note" data-k="ckleg-hint">or tap a leg in the ' + (mode === '3d' ? '3D view' : 'P&amp;ID') + '</div>' : '') +   // final pass
                '<div class="wtsl-actr"><span class="wtsl-hl">Adjustable' + (K1.leg === 'adj' ? ' ▸' : '') + '</span>' +
                '<button type="button" data-wts-ui class="wtsl-b" data-act="bean" data-v="-4" aria-label="Smaller adjustable bean" title="Adjustable bean − 4/64″">−</button>' +
                '<span class="val">' + (isNum(b) ? b + '/64″' : '—') + '</span>' +
                '<button type="button" data-wts-ui class="wtsl-b" data-act="bean" data-v="4" aria-label="Larger adjustable bean" title="Adjustable bean + 4/64″">+</button></div>' +
                '<div class="wtsl-actr"><span class="wtsl-hl">Positive' + (K1.leg === 'fixed' ? ' ▸' : '') + '</span>' +
                '<button type="button" data-wts-ui class="wtsl-b" data-act="beanFix" data-v="-2" aria-label="Smaller positive bean"' + (dFix ? bAttr(dFix) : ' title="Positive bean − 2/64″"') + '>−</button>' +
                '<span class="val">' + (isNum(bF) ? bF + '/64″' : '—') + '</span>' +
                '<button type="button" data-wts-ui class="wtsl-b" data-act="beanFix" data-v="2" aria-label="Larger positive bean"' + (dFix ? bAttr(dFix) : ' title="Positive bean + 2/64″"') + '>+</button></div>';
        } else if (a === 'bean2') {
            // v1.5.0 CK-102 bean: host input wts_bean2 (-4 / +4, 4-128); the snapshot bean when the page has no input yet
            var b2 = readHost('wts_bean2'), has2 = !!hostEl('wts_bean2'), inR2 = rigIn(st, 'heaterChoke');
            var nb2 = st && st.nodes && st.nodes.heaterChoke ? st.nodes.heaterChoke.bean : NaN, bv = isNum(b2) ? b2 : (isNum(nb2) && nb2 > 0 ? nb2 : NaN);
            var dis2 = !inR2 ? 'CK-102 is not in the rig-up' : !has2 ? 'No "Heater choke CK-102 bean (64ths)" input on the page' : '';
            sig = 'bean2' + bv + dis2;
            h = '<span class="wtsl-hl" style="margin-right:4px">CK-102 bean</span>' +
                '<button type="button" data-wts-ui class="wtsl-b" data-act="bean2" data-v="-4" aria-label="Smaller CK-102 bean"' + (dis2 ? bAttr(dis2) : ' title="CK-102 bean − 4/64″"') + '>−</button>' +
                '<span class="val">' + (isNum(bv) ? bv + '/64″' : '—') + '</span>' +
                '<button type="button" data-wts-ui class="wtsl-b" data-act="bean2" data-v="4" aria-label="Larger CK-102 bean"' + (dis2 ? bAttr(dis2) : ' title="CK-102 bean + 4/64″"') + '>+</button>';
        } else if (a === 'bypass') {
            var el = hostEl('wts_bypass'), on = el && el.value === '1';
            // review 4.1: H-101 out of the rig-up already sends the stream round the heater — the page bypass input is not the control
            var hOut = rigOut(st, 'heater') ? 'H-101 is out of the rig-up — the stream already goes round the heater (see the Rig-up card)' : '';
            sig = 'byp' + on + hOut;
            h = '<button type="button" data-wts-ui class="wtsl-b' + (on ? ' on' : '') + '" data-act="bypass" aria-pressed="' + on + '"' + bAttr(hOut) + '>Bypass ' + (on ? 'ON' : 'OFF') + '</button>';
        } else if (a === 'sp') {
            var p = readHost('wts_Psep');
            sig = 'sp' + p + unitsSys();
            h = '<span class="wtsl-hl" style="margin-right:4px">PCV-101 SP</span><button type="button" data-wts-ui class="wtsl-b" data-act="sp" data-v="-5" aria-label="Setpoint minus 5 psi" title="− 5 psi">−</button>' +
                '<span class="val">' + fmtU(p, 'pressureG') + '</span>' +
                '<button type="button" data-wts-ui class="wtsl-b" data-act="sp" data-v="5" aria-label="Setpoint plus 5 psi" title="+ 5 psi">+</button>';
        } else if (a === 'swap') {
            var g = st && st.gauge, other = g && g.tanks && g.tanks[1 - num(g.active, 0)];
            var ready = other && other.state === 'ready', gT = (g && g.tanks) || [];
            var intr = !!(g && g.allowInterrupt);
            sig = 'swap' + ready + lineupSig(gT[0], gT[1], g && g.auto) + pumpSig(st) + intr + (g && g.strokeS);
            h = pumpResetRow(st) + '<div class="wtsl-actr"><span class="wtsl-hl">Inlet</span>' + valveBtns('gauge', gT[0], gT[1]) +
                '<button type="button" data-wts-ui class="wtsl-b" data-act="swap"' + (ready ? '' : ' disabled title="Standby compartment not ready"') + '>Swap tank</button></div>' +
                autoRow('gauge', g && g.auto) +
                '<div class="wtsl-actr"><span class="wtsl-hl">Batches</span><button type="button" data-wts-ui class="wtsl-b' + (intr ? ' on' : '') + '" data-act="interrupt" aria-pressed="' + intr +
                '" title="Allow auto-divert to open a compartment that is settling or draining (interrupts its batch)">' + (intr ? 'Interrupt ALLOWED' : 'Protected') + '</button></div>' +
                strokeRow('gauge', g);
        } else if (a === 'surge') {
            var su2 = (st && st.surge) || {}, C2 = su2.comps || [];
            sig = 'surge' + lineupSig(C2[0], C2[1], su2.auto) + su2.suction + pumpSig(st) + su2.strokeS;
            h = '<div class="wtsl-actr"><span class="wtsl-hl">Inlet</span>' + valveBtns('surge', C2[0], C2[1]) + '</div>' +
                suctionRow(su2.suction) + autoRow('surge', su2.auto) + strokeRow('surge', su2) + pumpResetRow(st);
        } else if (a === 'desander') {
            sig = dsActSig(st);
            h = dsActions(st, false);
        } else if (a === 'surge2') {
            sig = u2ActSig(st);
            h = u2Actions(st, false);
        }
        if (cardRefs.act.__sig !== sig) { cardRefs.act.__sig = sig; cardRefs.act.innerHTML = h; }
    }
    function lineupSig(a, b, au) {
        var mv = function (c) { return c && (c.moving || c.hold) ? 'm' + Math.round(num(c.pos, 0) * 20) + (c.hold ? 'h' : '') : ''; };
        return (a && a.inlet ? 1 : 0) + '' + (b && b.inlet ? 1 : 0) + mv(a) + mv(b) + (au ? (au.on ? 'on' : 'off') + au.sp : '');
    }
    function valveBtns(eq, a, b, dis) {
        return [a, b].map(function (c, i) {
            var open = !!(c && c.inlet), tag = valveTag(eq, i), mvg = !!(c && (c.moving || c.hold));
            return '<button type="button" data-wts-ui class="wtsl-b ' + (mvg ? 'vmove' : open ? 'vopen' : 'vshut') + '" data-act="valve" data-v="' + eq + ':' + i + '" aria-pressed="' + open +
                '"' + (dis ? bAttr(dis) : ' title="' + tag + ' — click to ' + (open ? 'close' : 'open') + '"') + '>' + (i ? 'B' : 'A') + ' ' + (mvg ? vState(c) : open ? 'OPEN' : 'SHUT') + '</button>';
        }).join('');
    }
    function suctionRow(x, eq, dis) {
        var u2 = eq === 'surge2';
        return '<div class="wtsl-actr"><span class="wtsl-hl">' + (u2 ? 'LCV-202' : 'LCV-201') + ' suction</span>' + [['A', 'A'], ['B', 'B'], ['both', 'A+B']].map(function (o) {
            return '<button type="button" data-wts-ui class="wtsl-b' + (x === o[0] ? ' on' : '') + '" data-act="suction" data-v="' + (u2 ? 'surge2:' : '') + o[0] + '" aria-pressed="' + (x === o[0]) + '"' +
                (dis ? bAttr(dis) : '') + '>' + o[1] + '</button>';
        }).join('') + '</div>';
    }
    function autoRow(eq, au, label, title, dis) {
        var on = !!(au && au.on), sp = Math.round(num(au && au.sp, eq === 'gauge' ? 0.9 : 0.8) * 100);
        return '<div class="wtsl-actr"><span class="wtsl-hl">' + esc(label || 'Auto-divert') + '</span><button type="button" data-wts-ui class="wtsl-b' + (on ? ' on' : '') + '" data-act="auto" data-v="' + eq +
            '" aria-pressed="' + on + '"' + (dis ? bAttr(dis) : ' title="' + esc(title || 'Switch the inlet to the other compartment at the high-level set point (open new, then close old)') + '"') + '>' + (on ? 'ON' : 'OFF') + '</button>' +
            '<button type="button" data-wts-ui class="wtsl-b" data-act="autosp" data-v="' + eq + ':-0.05" aria-label="Set point minus 5 %"' + (dis ? bAttr(dis) : ' title="Set point − 5 %"') + '>−</button>' +
            '<span class="val" title="High-level set point">' + sp + '%</span>' +
            '<button type="button" data-wts-ui class="wtsl-b" data-act="autosp" data-v="' + eq + ':0.05" aria-label="Set point plus 5 %"' + (dis ? bAttr(dis) : ' title="Set point + 5 %"') + '>+</button></div>';
    }
    // ── v3.3.1 DS-101 / T-202 action rows (info card and phone inset) ──
    function bAttr(dis) { return dis ? ' disabled title="' + esc(dis) + '"' : ''; }
    function dsActSig(st) {
        var d = (st && st.desander) || {}, a = d.auto || {}, m = d.dump || {};
        return 'ds' + rigIn(st, 'desander') + esdState(st) + (m.phase || '') + m.failed + d.bypass + a.on + a.sp + a.blocked + sandOn(st) + dsRefusal(st);
    }
    function dsActions(st, inset) {
        var d = st && st.desander; if (!d) return '';
        var inR = rigIn(st, 'desander'), out = inR ? '' : 'DS-101 is not in the rig-up', ph = (d.dump && d.dump.phase) || 'idle', h = '';
        if (inR && !sandOn(st)) h += '<div class="wtsl-hint">No sand in the well stream — set Sand rate in Dynamic Simulation or start Scenarios → Sand / proppant flow-back.</div>';
        if (ph === 'held') {
            var nr = out || (esdState(st) !== 'open' ? 'Reset the ESD first' : '');
            h += '<div class="wtsl-actr"><span class="wtsl-hl">Dump held</span>' +
                '<button type="button" data-wts-ui class="wtsl-b dump" data-act="ds-resume"' + (nr ? bAttr(nr) : ' title="Resume the interrupted phase (the interlocks still apply)"') + '>Resume dump</button>' +
                '<button type="button" data-wts-ui class="wtsl-b" data-act="ds-abort"' + (nr ? bAttr(nr) : ' title="Equalise and reopen; nothing more is released"') + '>Abort dump</button></div>';
        } else {
            var why = dsRefusal(st);
            h += '<div class="wtsl-actr"><span class="wtsl-hl">' + (inset ? 'Sand' : 'Accumulator') + '</span><button type="button" data-wts-ui class="wtsl-b dump" data-act="ds-dump"' +
                (why ? bAttr(why) : ' title="Isolate, bleed, flush (XV-103), equalise and reopen — the well keeps flowing"') + '>Dump sand</button></div>';
        }
        var a = d.auto || {}, on = !!a.on, sp = Math.round(num(a.sp, 0.8) * 100);
        h += '<div class="wtsl-actr"><span class="wtsl-hl">Auto-dump</span><button type="button" data-wts-ui class="wtsl-b' + (on ? ' on' : '') + '" data-act="ds-auto" aria-pressed="' + on + '"' +
            (out ? bAttr(out) : ' title="Start a dump at the accumulator set point (attended, interlocked dump system)"') + '>' + (on ? 'ON' : 'OFF') + '</button>' +
            '<button type="button" data-wts-ui class="wtsl-b" data-act="ds-autosp" data-v="-0.05" aria-label="Set point minus 5 %"' + (out ? bAttr(out) : ' title="Set point − 5 %"') + '>−</button>' +
            '<span class="val" title="Accumulator set point">' + sp + '%</span>' +
            '<button type="button" data-wts-ui class="wtsl-b" data-act="ds-autosp" data-v="0.05" aria-label="Set point plus 5 %"' + (out ? bAttr(out) : ' title="Set point + 5 %"') + '>+</button>' +
            (a.blocked ? '<span class="wtsl-note">blocked after a failed dump</span>' : '') + '</div>';
        h += '<div class="wtsl-actr"><span class="wtsl-hl">Bypass</span><button type="button" data-wts-ui class="wtsl-b' + (d.bypass ? ' on' : '') + '" data-act="ds-bypass" aria-pressed="' + !!d.bypass + '"' +
            (out ? bAttr(out) : ' title="HV-104 line-up: bypass open, DS-101 blocked in. DS-101 stays pressurised while bypassed until it is bled (Dump sand bleeds it)"') + '>Bypass ' + (d.bypass ? 'ON' : 'OFF') + '</button></div>';
        return h;
    }
    function u2ActSig(st) {
        var u = (st && st.surge2) || {}, x = u.transfer || {}, au = u.auto || {};
        var C = u.comps || [];
        return 'u2' + rigIn(st, 'surge2') + rigOut(st, 'surge') + u.route + u.inlet + (u.moving ? Math.round(num(u.pos, 0) * 20) : '') + au.on + au.sp + u.strokeS + (x.trip || '') + x.canReset + (x.resetBlock || '') +
            (u2Dual(st) ? '|d' + lineupSig(C[0], C[1], u.divert) + u.suction + u.compartments : '');
    }
    function u2Actions(st, inset) {
        var u = st && st.surge2; if (!u) return '';
        var out = rigIn(st, 'surge2') ? '' : 'T-202 is not in the rig-up', h = '';
        // review 4.1: with T-201 out (chain) only the T-202 route exists
        var no201 = rigOut(st, 'surge') ? 'T-201 is out of the rig-up — the dumps go to T-202 only' : '';
        h += '<div class="wtsl-actr"><span class="wtsl-hl">Route</span>' + [['surge', 'T-201'], ['surge2', 'T-202'], ['both', 'Both']].map(function (o) {
            var cur = u.route === o[0], dis = out || (o[0] !== 'surge2' ? no201 : '');
            return '<button type="button" data-wts-ui class="wtsl-b' + (cur ? ' on' : '') + '" data-act="s2route" data-v="' + o[0] + '" aria-pressed="' + cur + '"' +
                (dis ? bAttr(dis) : ' title="Route the separator dumps to ' + routeTxt(o[0]) + ' (make-before-break)"') + '>' + o[1] + '</button>';
        }).join('') + '</div>';
        var mv = !!u.moving, open = !!u.inlet, dual = u2Dual(st);
        if (dual) h += '<div class="wtsl-actr"><span class="wtsl-hl">Inlet</span>' + valveBtns('surge2', u.comps[0], u.comps[1], out) + '</div>' + suctionRow(u.suction, 'surge2', out);
        else h += '<div class="wtsl-actr"><span class="wtsl-hl">Inlet</span><button type="button" data-wts-ui class="wtsl-b ' + (mv ? 'vmove' : open ? 'vopen' : 'vshut') + '" data-act="valve" data-v="surge2:0" aria-pressed="' + open + '"' +
            (out ? bAttr(out) : ' title="XV-202 — click to ' + (open ? 'close' : 'open') + '"') + '>XV-202 ' + (mv ? (open ? 'OPENING ' : 'CLOSING ') + Math.round(num(u.pos, 0) * 100) + '%' : open ? 'OPEN' : 'SHUT') + '</button></div>';
        var x = u.transfer;
        if (x && x.trip) h += '<div class="wtsl-actr"><span class="wtsl-hl">LCV-202 trip</span><button type="button" data-wts-ui class="wtsl-b trip" data-act="xfer2-reset"' +
            (x.canReset ? ' title="Reset the latched LCV-202 dry-run trip"' : bAttr(x.resetBlock || 'permissive not met')) + '>Reset LCV-202</button></div>';
        if (!inset && dual) h += autoRow('surge2div', u.divert, 'Auto-divert', 'Switch the T-202 inlet to the other compartment at the high-level set point (open new, then close old)', out);
        if (!inset) h += autoRow('surge2', u.auto, 'Auto route', 'Route the dumps between T-201 and T-202 at the high-level set point (open new, then close old)', out || no201) + strokeRow('surge2', u, out);
        return h;
    }
    // v3.3.4 review: a key row that can still be cut (ellipsis) carries its full text as the tooltip
    function kvTitle(el, s) {
        s = s == null ? '' : String(s);
        if (!el || el.__tt === s || typeof el.setAttribute !== 'function') return;
        el.__tt = s;
        if (s) el.setAttribute('title', s); else if (typeof el.removeAttribute === 'function') el.removeAttribute('title');
    }
    function updateCard(st, slow) {
        if (!cardId || !cardRefs) return;
        var spec = cardRefs.spec, flow = _lastFlowObj;
        var optOut = !!st && isOptKey(cardId) && eqOut(st, cardId);    // DS-101 / T-202 taken out: no last live values, no live widget
        var ck2b = !!st && cardId === 'heaterChoke' && ck2Bypassed(st); // v1.5.0: CK-102 in the rig-up but bypassed with H-101
        for (var i = 0; i < spec.rows.length; i++) {
            var r = spec.rows[i], s;
            if (ck2b && r[4]) { show(cardRefs['r' + i], false); continue; }   // conditional rows (Note …) are hidden while bypassed
            if (optOut || ck2b) { setText(cardRefs['v' + i], '—'); if (cardRefs['d' + i]) setText(cardRefs['d' + i], ''); continue; }
            if (r[4]) { var vis = false; try { vis = !!(st && r[4](st)); } catch (e0) {} show(cardRefs['r' + i], vis); if (!vis) continue; }
            try { s = st ? r[1](st) : '—'; } catch (e) { s = '—'; }
            setText(cardRefs['v' + i], s); kvTitle(cardRefs['v' + i], s);
            if (r[3] && cardRefs['d' + i]) { var d = null; try { d = r[3](st, flow); } catch (e2) {} setText(cardRefs['d' + i], d || ''); kvTitle(cardRefs['d' + i], d || ''); }
        }
        var stt = st ? statusOf(cardId, st.alarms) : 'ok';
        if (cardId === 'esd' && st && st.esd && st.esd.manual && stt === 'evt') stt = 'warn';
        var out = eqOut(st, cardId);                                   // optional items (DS-101, T-202): out unless strictly in
        setAttr(cardRefs.chip, 'data-s', out || ck2b ? 'evt' : stt);
        setText(cardRefs.chip, out ? 'Out of rig-up' : ck2b ? 'Bypassed' : stt === 'ok' ? 'Normal' : stt === 'evt' ? 'Info' : stt === 'hyd' ? 'Hydrate' : stt);
        if (cardRefs.rigout) {
            show(cardRefs.rigout, out || ck2b);
            if (out) setText(cardRefs.rigout, (cardId === 'heater' ? 'Bypassed — the stream goes through the heater bypass straight to V-101' :
                cardId === 'separator' ? 'Bypassed — the well stream goes to the ' + destTxt(st) + (bypLine(st) ? ' through NRV-501 / XV-501' : '') :
                'Not in the rig-up') + ' — change it in the Rig-up card below the view.');
            else if (ck2b) setText(cardRefs.rigout, CK2_BYP + ' — CK-102 is back in line when the stream goes through H-101 again (Heater card: Bypass OFF).');
        }
        if (cardRefs.wg) show(cardRefs.wg, !optOut);
        renderCardActions(st);                                         // while out: shown disabled, with the reason
        if (slow && !optOut) {
            (spec.spark || []).forEach(function (sp, i) { drawCardSpark(cardRefs['sk' + i], cardRefs['skt' + i], sp, st); });
            renderWidget(st);
        }
    }
    function histOf(key, n) {
        if (!_sim || typeof _sim.getHistory !== 'function') return null;
        try { var h = _sim.getHistory(key, n); return h && h.t && h.t.length ? h : null; } catch (e) { return null; }
    }
    function drawCardSpark(cv, lbl, sp, st) {
        if (!cv) return;
        var series = [], cols = ['#e6edf3', '#6e7681'];
        sp.keys.forEach(function (k, i) { var h = histOf(k, 240); if (h) series.push({ t: h.t, y: h.y, c: cols[i] || '#8b949e', dash: i > 0 && !sp.indep }); });
        if (!series.length && sp.alt) sp.alt.forEach(function (k, i) { var h = histOf(k, 240); if (h) series.push({ t: h.t, y: h.y, c: cols[i] || '#8b949e', dash: i > 0 && !sp.indep }); });   // an engine without the keys
        var lims = [];
        if (st && sp.lim === 'sepP' && st.sep) lims = [[st.sep.psh, '#d29922'], [st.sep.pshh, '#f85149'], [st.sep.psl, '#d29922']];
        if (st && sp.lim === 'sepL' && st.sep && st.sep.oilDump) lims = [[st.sep.oilDump.lsl, '#d29922'], [st.sep.oilDump.lsh, '#d29922']];
        if (st && sp.lim === 'surgeL' && st.surge) lims = [[st.surge.lsl, '#d29922'], [st.surge.lsh, '#d29922'], [st.surge.lshh, '#f85149']];
        if (st && sp.lim === 'gauge' && st.gauge && st.gauge.tanks && st.gauge.tanks[0]) lims = [[st.gauge.tanks[0].switchFrac, '#d29922'], [st.gauge.tanks[0].lahh, '#f85149']];
        if (st && sp.lim === 'surge2L' && st.surge2) lims = [[st.surge2.lsl, '#d29922'], [st.surge2.lsh, '#d29922'], [st.surge2.lshh, '#f85149']];
        if (st && sp.lim === 'dsAcc' && st.desander && st.desander.sand) lims = [[st.desander.sand.lah, '#d29922'], [st.desander.sand.lahh, '#f85149']];
        spark(cv, series, lims, sp.cat === 'frac' ? [0, 1] : null, !!sp.indep);
        if (lbl && series.length) { var t = series[0].t; setText(lbl, '−' + fmtClockLocal(t[t.length - 1] - t[0]).replace(/^00:/, '')); }
    }
    // Generic sparkline: series [{t[], y[], c, dash}], limit lines [[y, colour]], fixed range or auto; indep = own y-scale per series.
    function spark(cv, series, lims, range, indep) {
        var dpr = clamp(num(G.devicePixelRatio, 1), 1, 3);
        var cw = cv.clientWidth || cv.width, ch = cv.clientHeight || cv.height;
        var W = Math.round(cw * dpr), H = Math.round(ch * dpr);
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
        var ctx = cv.getContext('2d'); if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cw, ch);
        if (!series.length) {
            ctx.fillStyle = '#6e7681'; ctx.font = '10px system-ui,sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('collecting history…', cw / 2, ch / 2 + 3); return;
        }
        var t0 = Infinity, t1 = -Infinity;
        series.forEach(function (s) { if (s.t.length) { t0 = Math.min(t0, s.t[0]); t1 = Math.max(t1, s.t[s.t.length - 1]); } });
        if (!(t1 > t0)) t1 = t0 + 1;
        function yr(ys) {
            var lo = Infinity, hi = -Infinity;
            for (var i = 0; i < ys.length; i++) if (isNum(ys[i])) { lo = Math.min(lo, ys[i]); hi = Math.max(hi, ys[i]); }
            if (!isFinite(lo)) { lo = 0; hi = 1; }
            if (hi - lo < 1e-6) { lo -= 0.5; hi += 0.5; }
            var pad = (hi - lo) * 0.12; return [lo - pad, hi + pad];
        }
        var shared = range;
        if (!shared && !indep) {
            var all = [];
            series.forEach(function (s) { all = all.concat(s.y); });
            (lims || []).forEach(function (l) { if (isNum(l[0])) all.push(l[0]); });
            shared = yr(all);
        }
        var X = function (t) { return 2 + (t - t0) / (t1 - t0) * (cw - 4); };
        var mkY = function (r) { return function (v) { return ch - 3 - (v - r[0]) / (r[1] - r[0]) * (ch - 6); }; };
        if (shared) {
            var Ys = mkY(shared);
            (lims || []).forEach(function (l) {
                if (!isNum(l[0])) return;
                var y = Ys(l[0]); if (y < 0 || y > ch) return;
                ctx.strokeStyle = l[1]; ctx.globalAlpha = 0.7; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
                ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke();
            });
            ctx.setLineDash([]); ctx.globalAlpha = 1;
        }
        series.forEach(function (s) {
            var Y = mkY(shared || yr(s.y));
            ctx.strokeStyle = s.c; ctx.lineWidth = 1.4; ctx.setLineDash(s.dash ? [4, 3] : []);
            ctx.beginPath();
            var started = false;
            for (var i = 0; i < s.t.length; i++) {
                if (!isNum(s.y[i])) continue;
                var x = X(s.t[i]), y = Y(s.y[i]);
                if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
            }
            ctx.stroke();
        });
        ctx.setLineDash([]);
    }
    function renderWidget(st) {
        var el = cardRefs && cardRefs.wg, w = cardRefs && cardRefs.spec.widget;
        if (!el || !st) return;
        var h = '';
        if (w === 'travel') {
            var tr = num(st.esd && st.esd.travel, 1);
            h = '<div class="wtsl-sh">Valve travel</div><div class="wtsl-bar" data-l="' + (tr < 0.99 ? 'warn' : 'ok') + '"><i style="width:' + (tr * 100).toFixed(1) + '%"></i></div>' +
                '<div class="wtsl-barl"><span>closed</span><span>' + pctStr(tr) + '</span><span>open</span></div>';
        } else if (w === 'capacity') {
            var ck = (st.nodes && st.nodes.choke) || {}, Q = num(st.inputs && st.inputs.Qg, 0) * num(st.f, 1), Qm = num(ck.QmaxMMscfd, 0);
            var fr = Qm > 0 ? Q / Qm : 0;
            h = '<div class="wtsl-sh">Choke capacity</div><div class="wtsl-bar" data-l="' + (ck.flowLimited ? 'alarm' : fr > 0.9 ? 'warn' : 'ok') + '"><i style="width:' + (clamp(fr, 0, 1) * 100).toFixed(1) + '%"></i></div>' +
                '<div class="wtsl-barl"><span>' + fmtU(Q, 'gasRate') + '</span><span>' + Math.round(fr * 100) + '% of ' + fmtU(Qm, 'gasRate') + '</span></div>';
        } else if (w === 'linevel') {
            var g = st.segs && st.segs[4], vp = num(g && g.vPct, 0);
            h = '<div class="wtsl-sh">Flare line velocity (API RP 14E)</div><div class="wtsl-bar" data-l="' + (vp >= 100 ? 'alarm' : vp >= 80 ? 'warn' : 'ok') + '"><i style="width:' + clamp(vp, 0, 100).toFixed(1) + '%"></i></div>' +
                '<div class="wtsl-barl"><span>0</span><span>' + Math.round(vp) + '% of limit</span><span>100%</span></div>';
        } else if (w === 'sandbar') {                       // DS-101 accumulator fill against LAH / LAHH
            var sd = (st.desander && st.desander.sand) || {}, fr = clamp(num(sd.acc_frac, 0), 0, 1), lah = num(sd.lah, 0.8), lahh = num(sd.lahh, 0.95);
            h = '<div class="wtsl-sh">Accumulator sand · LAH ' + pctStr(lah) + ' · LAHH ' + pctStr(lahh) + '</div><div class="wtsl-bar" data-l="' + (fr >= lahh ? 'alarm' : fr >= lah ? 'warn' : 'ok') +
                '"><i style="width:' + (fr * 100).toFixed(1) + '%"></i></div><div class="wtsl-barl"><span>' + esc(fmtU(sd.acc_lb, 'mass', 0)) + '</span><span>' + pctStr(fr) + ' of ' + esc(fmtU(sd.cap_lb, 'mass', 0)) + '</span></div>';
        } else if (w === 'sepgauge' || w === 'strap' || w === 'gstrap' || w === 'strap2') {
            if (!cardRefs.wgc) {
                el.innerHTML = '<div class="wtsl-sh">' + (w === 'sepgauge' ? 'Levels (fraction of ID)' : w === 'strap' || w === 'strap2' ? 'Strapping' : 'Strapping · compartments') + '</div>' +
                    '<canvas class="wtsl-cvs" width="296" height="' + (w === 'gstrap' ? 150 : 160) + '" style="width:100%;height:' + (w === 'gstrap' ? 150 : 160) + 'px"></canvas>' +
                    (w === 'gstrap' ? '<div data-cref2="bt"></div>' : '');
                cardRefs.wgc = el.querySelector('canvas'); cardRefs.bt = el.querySelector('[data-cref2=bt]');
            }
            drawGauge(cardRefs.wgc, w, st);
            if (cardRefs.bt) {
                var B = (st.gauge && st.gauge.batches) || [], rows = B.slice(Math.max(0, B.length - 5)).reverse();
                var sig = rows.map(function (b) { return b.n; }).join(',') + unitsSys();
                if (cardRefs.bt.__sig !== sig) {
                    cardRefs.bt.__sig = sig;
                    cardRefs.bt.innerHTML = rows.length ? '<table class="wtsl-bt"><tr><th>#</th><th>Tank</th><th>Oil</th><th>Rate</th><th>BS&amp;W</th><th title="tank ÷ oil meter over the batch">MF</th></tr>' + rows.map(function (b) {
                        return '<tr><td>' + b.n + '</td><td>' + esc(b.tag) + '</td><td>' + esc(fmtU(b.oil_stb, 'oilVolume', 1)) + '</td><td>' + esc(fmtU(b.oilRate_stbd, 'oilRate')) +
                            '</td><td>' + (isNum(b.bsw_pct) ? numStr(b.bsw_pct, 1) + '%' : '—') + '</td><td>' + (isNum(b.mf) ? esc(fmtU(b.mf, "ratio", 3)) : '—') + '</td></tr>';
                    }).join('') + '</table>' : '<div class="wtsl-empty" style="padding:6px">No batches yet — a batch is recorded after each compartment settles.</div>';
                }
            }
            return;
        }
        if (el.__h !== h) { el.__h = h; el.innerHTML = h; }
    }
    // Vertical gauges (separator), strap ruler (surge), compartment straps (gauge).
    function drawGauge(cv, kind, st) {
        var dpr = clamp(num(G.devicePixelRatio, 1), 1, 3), cw = cv.clientWidth || 296, ch = cv.clientHeight || 160;
        if (cv.width !== Math.round(cw * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
        var c = cv.getContext('2d'); if (!c) return;
        c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, cw, ch);
        var oil = oilCss(st.fluid && st.fluid.API || st.inputs && st.inputs.API), water = palCol('water');
        c.font = '10px system-ui,sans-serif';
        function bar(x, y, w, h, fW, fL, ticks, label, sub, accent) {
            c.fillStyle = '#161b22'; c.fillRect(x, y, w, h);
            if (isNum(fL) && fL > 0) { c.fillStyle = oil; c.globalAlpha = 0.85; c.fillRect(x, y + h * (1 - clamp(fL, 0, 1)), w, h * clamp(fL - num(fW, 0), 0, 1)); }
            if (isNum(fW) && fW > 0) { c.fillStyle = water; c.globalAlpha = 0.9; c.fillRect(x, y + h * (1 - clamp(fW, 0, 1)), w, h * clamp(fW, 0, 1)); }
            c.globalAlpha = 1;
            c.strokeStyle = accent ? '#f0883e' : '#484f58'; c.lineWidth = accent ? 1.5 : 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
            (ticks || []).forEach(function (t) {
                if (!isNum(t[0])) return;
                var yy = y + h * (1 - t[0]);
                c.strokeStyle = t[1]; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 5, yy); c.lineTo(x, yy); c.moveTo(x + w, yy); c.lineTo(x + w + 5, yy); c.stroke();
                if (t[2]) { c.fillStyle = t[1]; c.textAlign = 'left'; c.fillText(t[2], x + w + 7, yy + 3); }
            });
            c.fillStyle = '#e6edf3'; c.textAlign = 'center'; c.font = '600 11px ui-monospace,Menlo,monospace';
            c.fillText(label, x + w / 2, y + h + 13); c.font = '10px system-ui,sans-serif';
            if (sub) { c.fillStyle = '#6e7681'; c.fillText(sub, x + w / 2, y + h + 25); }
        }
        var A = '#d29922', R = '#f85149';
        if (kind === 'sepgauge') {
            var s = st.sep || {}, c1 = s.c1 || {}, bk = s.bucket || {}, od = s.oilDump || {}, wd = s.waterDump || {};
            bar(30, 6, 40, 118, c1.fracW, c1.fracL, [[wd.lsll, R, 'LL'], [wd.lsl, A, 'L'], [wd.lsh, A, 'H'], [wd.lshh, R, 'HH'], [s.lahhTotal, R, 'LAHH']], pctStr(c1.fracL), 'inlet · IF ' + pctStr(c1.fracW));
            bar(170, 6, 40, 118, bk.fracW, bk.frac, [[od.lsll, R, 'LL'], [od.lsl, A, 'L'], [od.lsh, A, 'H'], [od.lshh, R, 'HH']], pctStr(bk.frac), 'oil bucket');
        } else if (kind === 'strap') {
            var u = st.surge || {}, H = num(u.H, 19.86), UC = u.comps || [];
            if (UC.length === 2) {                  // twin compartments A | B: level, strap height, inlet / suction state
                [0, 1].forEach(function (i) {
                    var cp = UC[i] || {};
                    bar(i ? 118 : 30, 6, 40, 118, cp.fracW, cp.frac, [[u.lsll, R, i ? '' : 'LL'], [u.lsl, A, i ? '' : 'L'], [u.lsh, A, i ? '' : 'H'], [u.lshh, R, i ? '' : 'HH'],
                        [u.auto && u.auto.on ? u.auto.sp : null, '#58a6ff', i ? '' : 'SP']],
                        (i ? 'B ' : 'A ') + pctStr(cp.frac), (cp.inlet ? 'IN' : 'in shut') + (cp.suction ? ' · SUC' : ''), !!cp.inlet);
                });
            } else bar(40, 6, 46, 118, u.fracW, u.frac, [[u.lsll, R, 'LL'], [u.lsl, A, 'L'], [u.lsh, A, 'H'], [u.lshh, R, 'HH']], pctStr(u.frac), strapText(num(u.frac, 0) * H));
            c.fillStyle = '#6e7681'; c.textAlign = 'left';
            for (var k = 0; k <= 4; k++) { var yy = 6 + 118 * (1 - k / 4); c.fillText(strapText(H * k / 4), 200, yy + 3); c.fillRect(190, yy, 6, 1); }
        } else if (kind === 'strap2') {                     // T-202: two compartments A | B (release 4.1) or one
            var u2 = st.surge2 || {}, H2 = num(u2.H, 19.86), U2C = u2Dual(st) ? u2.comps : null, dv2 = u2.divert || {};
            if (U2C) [0, 1].forEach(function (i) {
                var cp = U2C[i] || {};
                bar(i ? 118 : 30, 6, 40, 118, cp.fracW, cp.frac, [[u2.lsll, R, i ? '' : 'LL'], [u2.lsl, A, i ? '' : 'L'], [u2.lsh, A, i ? '' : 'H'], [u2.lshh, R, i ? '' : 'HH'],
                    [dv2.on ? dv2.sp : null, '#58a6ff', i ? '' : 'SP']], (i ? 'B ' : 'A ') + pctStr(cp.frac), (cp.inlet ? 'IN' : 'in shut') + (cp.suction ? ' · SUC' : ''), !!cp.inlet);
            });
            else bar(40, 6, 46, 118, u2.fracW, u2.frac, [[u2.lsll, R, 'LL'], [u2.lsl, A, 'L'], [u2.lsh, A, 'H'], [u2.lshh, R, 'HH'], [u2.auto && u2.auto.on ? u2.auto.sp : null, '#58a6ff', 'SP']],
                pctStr(u2.frac), (u2.inlet ? 'IN' : 'in shut') + ' · ' + strapText(num(u2.frac, 0) * H2), !!u2.inlet);
            c.fillStyle = '#6e7681'; c.textAlign = 'left';
            for (var k2 = 0; k2 <= 4; k2++) { var y2 = 6 + 118 * (1 - k2 / 4); c.fillText(strapText(H2 * k2 / 4), 200, y2 + 3); c.fillRect(190, y2, 6, 1); }
        } else {
            var g = st.gauge || {}, T = g.tanks || [];
            [0, 1].forEach(function (i) {
                var t = T[i] || {}, Ht = num(t.H, 11.17), x = i ? 176 : 36;
                bar(x, 6, 46, 104, t.fracW, t.frac, [[t.switchFrac, A, i ? '' : 'SW'], [t.lahh, R, i ? '' : 'HH'], [g.auto && g.auto.on ? g.auto.sp : null, '#58a6ff', i ? '' : 'SP']],
                    (i ? 'B ' : 'A ') + strapText(num(t.frac, 0) * Ht), String(t.state || '').toUpperCase() + (t.inlet ? ' · IN' : ''), t.inlet != null ? !!t.inlet : i === num(g.active, 0));
            });
        }
    }
    function strapText(ft) { return unitsSys() === 'metric' ? fmtU(ft, 'length', 2) : ftIn(ft); }

    // ── legend and trends (§6.7) ─────────────────────────────────────
    function renderLegend(st) {
        var api = st && st.fluid && isNum(st.fluid.API) ? st.fluid.API : (st && st.inputs && st.inputs.API) || 35;
        var lg = null;
        var hp = hNow();
        if (hp && typeof hp.legend === 'function') { try { lg = hp.legend(); } catch (e) {} }
        var dsIn = rigIn(st, 'desander');
        var sig = api + '|' + mode + '|' + JSON.stringify(lg) + unitsSys() + dsIn;
        if (E.legend.__sig === sig) return;
        E.legend.__sig = sig;
        var sw = function (c, t) { return '<span class="li"><i class="sw" style="background:' + c + '"></i>' + t + '</span>'; };
        // a new picture names what it really uses; today's pictures give no such lists and keep the fixed one
        var own = !!(lg && ((lg.services && lg.services.length) || (lg.signs && lg.signs.length)));
        var h = own ? ownLegend(lg) : '<div class="lh">Fluids</div>' + sw(palCol('gas'), 'Gas') + sw(oilCss(api), 'Oil (' + Math.round(api) + '° API)') + sw(palCol('water'), 'Water') + sw(palCol('emulsion'), 'Emulsion') +
            (dsIn ? sw(palCol('sand'), 'Sand') : '') +
            '<div class="lh">Status</div>' + sw('#3fb950', 'Normal') + sw('#d29922', 'Warning') + sw('#f85149', 'Alarm') + sw('#58a6ff', 'Hydrate') + sw('#bc8cff', 'Info / event') + sw('#f0883e', 'Selected');
        if (lg && lg.mode && lg.mode !== 'phase' && lg.stops && lg.stops.length) {
            var grad = lg.stops.map(function (s) { return s.color + ' ' + (clamp(num(s.t, 0), 0, 1) * 100).toFixed(0) + '%'; }).join(',');
            var cat = lg.unit || 'pressureG';
            // a new picture gives the title (a logarithmic scale says so) and round values at their places on the bar
            var mk1 = Array.prototype.filter.call(lg.marks || [], function (m) { return isNum(m[0]) && m[0] >= 0 && m[0] <= 1; });
            h += '<div class="lh">' + esc(lg.title || OVERLAYS.filter(function (o) { return o[0] === lg.mode; }).map(function (o) { return o[1]; })[0] || lg.mode) + '</div>' +
                '<div class="cb" style="background:linear-gradient(90deg,' + grad + ')"></div>' + (mk1.length ? '<div class="cbm">' + mk1.map(function (m) { return '<i style="left:' + (m[0] * 100).toFixed(1) + '%">' + esc(m[1]) + '</i>'; }).join('') + '</div>' : '') + '<div class="cbl"><span>' + esc(lg.minText || fmtU(lg.min, cat)) + '</span><span>' + esc(lg.maxText || fmtU(lg.max, cat)) + '</span></div>';
        }
        if (mode === '3d') h += '<div class="note">Representative equipment · piping enlarged and distances compressed for clarity</div>';
        else if (own) h += '<div class="note">Representative equipment · schematic, not to scale</div>';
        E.legend.innerHTML = h;
    }
    var SIGN_SW = { pale: '<i class="ln" style="opacity:.35"></i>', dark: '<i class="sw" style="background:#20262b;border-color:#8b949e"></i>', '▣': '<i class="sw" style="background:#aab2b8;border:2px solid #6a4fb3"></i>' };
    function ownLegend(lg) {
        var h = '';
        if (lg.services && lg.services.length) h += '<div class="lh">Lines</div>' + Array.prototype.map.call(lg.services, function (s) { return '<span class="li"><i class="ln" style="background:' + esc(s.color) + '"></i>' + esc(s.label) + '</span>'; }).join('');
        if (lg.signs && lg.signs.length) h += '<div class="lh">Signs</div>' + Array.prototype.map.call(lg.signs, function (s) { return '<span class="li sg">' + (SIGN_SW[s.sign] || '<b>' + esc(s.sign) + '</b>') + esc(s.label) + '</span>'; }).join('');
        return h;
    }
    function drawTrends(st) {
        if (!E.trends || E.trends.hidden) return;
        var cells = E.trends.querySelectorAll('.wtsl-tr');
        var dIn = rigIn(st, 'desander') && !!(st && st.desander), u2In = rigIn(st, 'surge2') && !!(st && st.surge2);
        var was5 = E.trends.classList.contains('has5');
        E.trends.classList.toggle('has5', dIn);
        for (var i = 0; i < cells.length; i++) {
            var k = cells[i].getAttribute('data-k'), cv = cells[i].querySelector('canvas'), b = cells[i].querySelector('b');
            var ser = [], lims = [], range = null, val = '', indep = false;
            if (k === 'ds') { show(cells[i], dIn); if (!dIn) continue; }
            if (k === 'surge') setText(cells[i].querySelector('.l span'), u2In ? 'Surge A · B · T-202' : 'Surge A · B');
            if (k === 'sep') {
                var a = histOf('Psep', 180), c = histOf('PsepSP', 180);
                if (a) ser.push({ t: a.t, y: a.y, c: '#f0883e' }); if (c) ser.push({ t: c.t, y: c.y, c: '#8b949e', dash: true });
                if (st && st.sep) { lims = [[st.sep.psh, '#d29922'], [st.sep.pshh, '#f85149']]; val = fmtU(st.sep.P, 'pressureG'); }
            } else if (k === 'lvl') {
                var bk = histOf('bucketFrac', 180), ifc = histOf('ifaceFrac', 180);
                if (bk) ser.push({ t: bk.t, y: bk.y, c: oilCss(st && st.inputs && st.inputs.API) }); if (ifc) ser.push({ t: ifc.t, y: ifc.y, c: palCol('water') });
                range = [0, 0.6];
                if (st && st.sep && st.sep.bucket) val = pctStr(st.sep.bucket.frac) + ' · ' + pctStr(st.sep.c1 && st.sep.c1.fracW);
            } else if (k === 'surge') {
                var su = histOf('surgeFracA', 180) || histOf('surgeFrac', 180), sb2 = histOf('surgeFracB', 180);
                if (su) ser.push({ t: su.t, y: su.y, c: '#e6edf3' }); if (sb2) ser.push({ t: sb2.t, y: sb2.y, c: '#8b949e', dash: true });
                range = [0, 1];
                if (st && st.surge) { lims = [[st.surge.lsl, '#d29922'], [st.surge.lsh, '#d29922']];
                    val = st.surge.comps && st.surge.comps.length === 2 ? pctStr(st.surge.comps[0].frac) + ' · ' + pctStr(st.surge.comps[1].frac) : pctStr(st.surge.frac); }
                if (u2In) { var s2h = histOf('surge2Frac', 180); if (s2h) ser.push({ t: s2h.t, y: s2h.y, c: '#58a6ff' }); val += ' · ' + pctStr(st.surge2.frac); }
            } else if (k === 'ds') {
                var dah = histOf('dsAccFrac', 180), ddp = histOf('dsDP', 180);
                if (dah) ser.push({ t: dah.t, y: dah.y, c: palCol('sand') }); if (ddp) ser.push({ t: ddp.t, y: ddp.y, c: '#8b949e', dash: true });
                indep = true;
                val = pctStr(st.desander.sand && st.desander.sand.acc_frac) + ' · ' + fmtU(st.desander.dP_psi, 'pressure', 1);
            } else {
                var ga = histOf('gaugeFracA', 180), gb = histOf('gaugeFracB', 180);
                if (ga) ser.push({ t: ga.t, y: ga.y, c: '#e6edf3' }); if (gb) ser.push({ t: gb.t, y: gb.y, c: '#8b949e', dash: true });
                range = [0, 1];
                var T = st && st.gauge && st.gauge.tanks;
                if (T && T[0] && T[1]) val = pctStr(T[0].frac) + ' · ' + pctStr(T[1].frac);
            }
            spark(cv, ser, lims, range, indep);
            setText(b, val);
        }
        if (was5 !== dIn && !classicNow()) pushInsets();                                                    // one curve more or less: the row may have another height
    }

    // ── 2D live overlay (§6.10) ──────────────────────────────────────
    // v3.3.1 (plan §8.2 / §8.3): the host draws two fixed variants per row — the v3.3 row while DS-101 / T-202 are out of the
    // rig-up, the DS-101 / T-202 variant while they are in. lay2d(st) is the effective layout (host wtsDiagLayout); every 2D
    // table below (valves2d, zones2d, nearValve, the strip) is filtered by st.rigup, so an item that is out draws nothing and
    // has no zone or tap target.
    function lay2d(st) {
        var B = G.WTS_DIAG_LAYOUT, f = G.wtsDiagLayout, L = B;
        if (!B) return null;
        if (typeof f === 'function') { try { L = f(st && st.rigup) || B; } catch (e) { L = B; } }
        // review 4.1: chain with T-201 out and T-202 in — the host draws the base row (no T-202); the live overlay draws T-202 at its
        // slot (t2Alone: the T-201 → T-301 line on its right carries the LCV-202 transfer, the dumps come in over the T-201 slot)
        if (!L.t2On && t2Alone(st) && B.t202) L = Object.assign({}, L, { t2On: true, t2Alone: true });
        return L;
    }
    var T2_IN_X = 745;                                     // t2Alone: the dumps reach the T-202 inlet header here (clear of the T-201 slot)
    // v1.5.0 (docs/SIM-FOLLOWUP-PLAN.md §8.2): the CK-102 slot of the layout {x, cl} while CK-102 is in the rig-up with H-101 in
    // (the host draws it from liveNodes[10] under the same rule), else null; bypassed (heater bypass) keeps its slot, greyed by the host
    function k2of(L, st) {
        return (L && L.ck2 && isNum(L.ck2.x) && rigIn(st, 'heaterChoke') && !rigOut(st, 'heater')) ? L.ck2 : null;
    }
    // Calc-shaped nodes for the host diagram; DS-101 (nodes[8]) also carries ΔP, the LAH / LAHH set points and the state text
    function nodes2d(st) {
        var n = liveNodes(st), d = st && st.desander;
        // v3.3.4: CK-101 = the bean of the leg in service plus that leg; the host painter (wtsDrawDiag) prints the one prefix
        // ('positive 24/64"' while the positive leg is in service). The default adjustable leg keeps the plain v3.3 label ('32/64"'),
        // so the 2D frame is unchanged. The bean stays numeric here: a second prefix would read 'positive POS 24/64"'.
        var K = ckLegs(st);
        if (n[2]) n[2].leg = K.leg;
        if (n[8] && d && rigIn(st, 'desander')) {
            var dm = d.dump || {}, sd = d.sand || {}, lah = num(sd.lah, 0.8);
            n[8].dP = num(d.dP_psi, 0); n[8].lah = lah; n[8].lahh = num(sd.lahh, 0.95);
            n[8].status = dm.phase === 'held' ? 'HELD' : (dm.phase && dm.phase !== 'idle') ? 'DUMPING' : (isNum(sd.acc_frac) && sd.acc_frac >= lah) ? 'SAND HIGH' : '';
        }
        return n;
    }
    function draw2dLive(st, dt) {
        var draw = G.wtsDrawDiag, cv = E.cv;
        if (typeof draw !== 'function' || !cv) return;
        if (!st) { drawStatic2d(); return; }
        var target = st.running ? 1 : 0;
        flowGain = reduced ? target : clamp(flowGain + (target > flowGain ? 1 : -1) * dt / 0.4, 0, 1);
        try { draw(nodes2d(st), liveSegs(st), { rigup: st.rigup }); } catch (e) { return; }
        var L = lay2d(st);
        if (!L) return;
        var ctx = cv.getContext('2d'); if (!ctx) return;
        ctx.save();
        ctx.setTransform(cv.width / L.W, 0, 0, cv.height / L.H, 0, 0);
        var tx = L.tx, cy = L.cy, bx = L.bx, by = L.by, cl = L.cl;
        var api = st.fluid && isNum(st.fluid.API) ? st.fluid.API : num(st.inputs && st.inputs.API, 35);
        var OIL = oilCss(api), WATER = 'rgba(31,127,224,.85)';
        var sep = st.sep || {}, su = st.surge || {}, ga = st.gauge || {}, T = ga.tanks || [];
        // Separator capsule: C1 water/oil (left 75 %), bucket (right 25 %), weir
        (function () {
            var x = tx[4], y = cy, w = 52, h = 26, r = 13, x0 = x - w / 2, y0 = y - h / 2;
            ctx.save();
            ctx.beginPath(); ctx.moveTo(x0 + r, y0); ctx.lineTo(x0 + w - r, y0); ctx.arc(x0 + w - r, y, r, -Math.PI / 2, Math.PI / 2);
            ctx.lineTo(x0 + r, y0 + h); ctx.arc(x0 + r, y, r, Math.PI / 2, -Math.PI / 2); ctx.closePath();
            ctx.save(); ctx.clip();
            ctx.fillStyle = '#30363d'; ctx.fillRect(x0, y0, w, h);
            var c1 = sep.c1 || {}, bk = sep.bucket || {}, wW = w * num(sep.xWeirFrac, 0.75);
            var fL = clamp(num(c1.fracL, 0), 0, 1), fW = clamp(num(c1.fracW, 0), 0, fL);
            ctx.globalAlpha = 0.92; ctx.fillStyle = OIL; ctx.fillRect(x0, y0 + h * (1 - fL), wW, h * (fL - fW));
            ctx.fillStyle = WATER; ctx.fillRect(x0, y0 + h * (1 - fW), wW, h * fW);
            var bL = clamp(num(bk.frac, 0), 0, 1), bW = clamp(num(bk.fracW, 0), 0, bL);
            ctx.fillStyle = OIL; ctx.fillRect(x0 + wW, y0 + h * (1 - bL), w - wW, h * (bL - bW));
            ctx.fillStyle = WATER; ctx.fillRect(x0 + wW, y0 + h * (1 - bW), w - wW, h * bW);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = '#c9d1d9'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(x0 + wW, y0 + h); ctx.lineTo(x0 + wW, y0 + h * (1 - num(sep.hWeirFrac, 0.55))); ctx.stroke();
            ctx.restore();
            ctx.strokeStyle = '#e6edf3'; ctx.lineWidth = 2; ctx.stroke();
            ctx.restore();
        })();
        // Surge and gauge tank contents
        function tankFill(x, y, w, h, fW, fL) {
            var x0 = x - w / 2, y0 = y - h / 2;
            ctx.fillStyle = '#30363d'; ctx.fillRect(x0 + 1, y0 + 1, w - 2, h - 2);
            fL = clamp(num(fL, 0), 0, 1); fW = clamp(num(fW, 0), 0, fL);
            ctx.globalAlpha = 0.92;
            ctx.fillStyle = OIL; ctx.fillRect(x0 + 1, y0 + 1 + (h - 2) * (1 - fL), w - 2, (h - 2) * (fL - fW));
            ctx.fillStyle = WATER; ctx.fillRect(x0 + 1, y0 + 1 + (h - 2) * (1 - fW), w - 2, (h - 2) * fW);
            ctx.globalAlpha = 1;
        }
        // Twin compartments A | B (surge and gauge) with their inlet divert valves (click a valve to open / close it)
        var SC = su.comps || [];
        if (SC.length === 2) { tankFill(bx[0] - 8, by, 16, 38, SC[0].fracW, SC[0].frac); tankFill(bx[0] + 8, by, 16, 38, SC[1].fracW, SC[1].frac); }
        else tankFill(bx[0], by, 32, 38, su.fracW, su.frac);
        if (T.length === 2 && T[0].inlet != null) { tankFill(bx[1] - 9, by, 18, 36, T[0].fracW, T[0].frac); tankFill(bx[1] + 9, by, 18, 36, T[1].fracW, T[1].frac); }
        else { var at = T[num(ga.active, 0)] || {}; tankFill(bx[1], by, 36, 36, at.fracW, at.frac); }
        var t2 = L.t2On ? L.t202 : null, ds = L.dsOn ? L.ds : null, u2 = st.surge2 || {}, dsd = st.desander || {};
        var dsS = dsd.sand || {}, dsM = dsd.dump || {}, SAND = palCol('sand') || '#c4a46b';
        var U2C = u2Dual(st) ? u2.comps : null;            // release 4.1: T-202 halves A | B with a centre baffle
        // review round 2: T-202 standing in for T-201 sits on the host's T-201 → T-301 pipe; its inside is filled first so no pipe
        // shows between the A / B halves
        if (t2 && L.t2Alone) { ctx.fillStyle = '#30363d'; ctx.fillRect(t2.x - t2.w / 2, by - t2.h / 2, t2.w, t2.h); }
        if (t2 && U2C) { tankFill(t2.x - t2.w / 4, by, t2.w / 2, t2.h, U2C[0].fracW, U2C[0].frac); tankFill(t2.x + t2.w / 4, by, t2.w / 2, t2.h, U2C[1].fracW, U2C[1].frac); }
        else if (t2) tankFill(t2.x, by, t2.w, t2.h, u2.fracW, u2.frac);
        if (ds) {                                          // accumulator DS-101A: sand fill (bulk fraction of capacity)
            var af = clamp(num(dsS.acc_frac, 0), 0, 1);
            ctx.fillStyle = '#30363d'; ctx.fillRect(ds.x - 8, cy + 9, 16, 12);
            if (af > 0.001) { ctx.globalAlpha = 0.95; ctx.fillStyle = SAND; ctx.fillRect(ds.x - 8, cy + 9 + 12 * (1 - af), 16, 12 * af); ctx.globalAlpha = 1; }
        }
        ctx.strokeStyle = '#c9d1d9'; ctx.lineWidth = 1.2;
        if (SC.length === 2) { ctx.beginPath(); ctx.moveTo(bx[0], by - 16); ctx.lineTo(bx[0], by + 18); ctx.stroke(); }
        if (T.length === 2 && T[0].inlet != null) { ctx.beginPath(); ctx.moveTo(bx[1], by - 16); ctx.lineTo(bx[1], by + 17); ctx.stroke(); }
        ctx.fillStyle = '#e6edf3'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
        if (SC.length === 2) { ctx.fillText('A', bx[0] - 8, by + 3); ctx.fillText('B', bx[0] + 8, by + 3); }
        if (t2 && U2C) {
            ctx.beginPath(); ctx.moveTo(t2.x, by - 16); ctx.lineTo(t2.x, by + 18); ctx.stroke();
            ctx.fillText('A', t2.x - t2.w / 4, by + 3); ctx.fillText('B', t2.x + t2.w / 4, by + 3);
        }
        if (T.length === 2 && T[0].inlet != null) { ctx.fillText('A', bx[1] - 9, by + 3); ctx.fillText('B', bx[1] + 9, by + 3); }
        if (T.length === 2 && T[0].inlet != null) {        // fill header riser off the P-201 discharge line
            ctx.strokeStyle = '#8b949e'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bx[1] - 26, by); ctx.lineTo(bx[1] - 26, by - 40); ctx.stroke();
        }
        if (t2 && U2C) {                                    // review 4.1: T-202 A / B suction header → up to the LCV-202 outlet stub
            var shY = by + t2.h / 2 + 4, shR = t2.x + t2.w / 2 + 4, stubY = L.t2Alone ? by : by + t2.outY;
            ctx.save(); ctx.strokeStyle = '#8b949e'; ctx.lineWidth = 1.2; ctx.beginPath();
            ctx.moveTo(t2.x - t2.w / 4, shY); ctx.lineTo(shR, shY); ctx.lineTo(shR, stubY); ctx.stroke(); ctx.restore();
        }
        valves2d(L, st).forEach(function (vz) {
            if (vz.kind === 'dump' || vz.kind === 'bypass') { dsValve2d(vz); return; }
            if (vz.kind === 'suction' && vz.eq === 'surge2') {   // small marker in the gap above the T-201 header (no stem)
                var c2 = U2C ? U2C[vz.i] : null, o2 = !!(c2 && c2.suction), mx = vz.x + vz.w / 2, my = by + t2.h / 2;
                ctx.fillStyle = o2 ? '#3fb950' : 'rgba(13,17,23,.9)'; ctx.strokeStyle = o2 ? '#3fb950' : '#f85149'; ctx.lineWidth = 1.2;
                ctx.beginPath(); ctx.moveTo(mx - 3, my + 0.5); ctx.lineTo(mx + 3, my + 0.5); ctx.lineTo(mx, my + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
                return;
            }
            var vc = vz.kind === 'valve' ? (vz.eq === 'surge' ? SC[vz.i] : vz.eq === 'surge2' ? (U2C ? U2C[vz.i] : u2) : T[vz.i]) : null;
            var sc = vz.eq === 'surge2' ? (U2C ? U2C[vz.i] : null) : SC[vz.i];
            var open = vz.kind === 'valve' ? !!(vc && vc.inlet) : !!(sc && sc.suction), trav = !!(vc && (vc.moving || vc.hold));
            var cx = vz.x + vz.w / 2, cyv = vz.y + vz.h / 2;
            ctx.strokeStyle = '#8b949e'; ctx.lineWidth = 1.2; ctx.beginPath();
            if (vz.kind === 'valve') { ctx.moveTo(vz.hx, vz.hy); ctx.lineTo(cx, vz.hy); ctx.lineTo(cx, cyv - 5); ctx.moveTo(cx, cyv + 5); ctx.lineTo(cx, vz.ty); }
            else { ctx.moveTo(cx, vz.ty); ctx.lineTo(cx, cyv - 4); }
            ctx.stroke();
            ctx.fillStyle = trav ? '#d29922' : open ? '#3fb950' : 'rgba(13,17,23,.9)'; ctx.strokeStyle = trav ? '#d29922' : open ? '#3fb950' : '#f85149'; ctx.lineWidth = 1.4;
            ctx.beginPath();
            if (vz.kind === 'valve') { ctx.moveTo(cx - 4, cyv - 5); ctx.lineTo(cx + 4, cyv - 5); ctx.lineTo(cx - 4, cyv + 5); ctx.lineTo(cx + 4, cyv + 5); ctx.closePath(); }
            else { ctx.moveTo(cx - 4, cyv - 3); ctx.lineTo(cx + 4, cyv - 3); ctx.lineTo(cx, cyv + 4); ctx.closePath(); }
            ctx.fill(); ctx.stroke();
        });
        // XV-103 (dump: green open, amber while a dump sequence runs or is held, red shut) and HV-104 (bypass: green open)
        function dsValve2d(vz) {
            var cx = vz.x + vz.w / 2, cyv = vz.y + vz.h / 2, dump = vz.kind === 'dump';
            var open = dump ? !!dsM.open : !!dsd.bypass, trav = dump && !open && !!dsM.phase && dsM.phase !== 'idle';
            if (!dump && open) {                           // bypass line-up: the HV-104 path carries the stream
                ctx.save(); ctx.strokeStyle = '#d29922'; ctx.lineWidth = 2; ctx.beginPath();
                ctx.moveTo(ds.x - 24, cy); ctx.lineTo(ds.x - 24, cy - 29); ctx.lineTo(ds.x + 24, cy - 29); ctx.lineTo(ds.x + 24, cy); ctx.stroke(); ctx.restore();
            }
            ctx.fillStyle = trav ? '#d29922' : open ? '#3fb950' : 'rgba(13,17,23,.9)'; ctx.strokeStyle = trav ? '#d29922' : open ? '#3fb950' : '#f85149'; ctx.lineWidth = 1.4;
            ctx.beginPath();
            if (dump) { ctx.moveTo(cx - 5, cyv - 5); ctx.lineTo(cx - 5, cyv + 5); ctx.lineTo(cx + 5, cyv - 5); ctx.lineTo(cx + 5, cyv + 5); ctx.closePath(); }
            else { ctx.moveTo(cx - 5, cyv - 3); ctx.lineTo(cx - 5, cyv + 3); ctx.lineTo(cx + 5, cyv - 3); ctx.lineTo(cx + 5, cyv + 3); ctx.closePath(); }
            ctx.fill(); ctx.stroke();
            ctx.save(); ctx.fillStyle = '#8b949e'; ctx.font = '7px sans-serif'; ctx.textAlign = dump ? 'center' : 'left';
            if (dump) ctx.fillText('XV-103', cx, cyv + 13); else ctx.fillText('HV-104', ds.x + 27, cyv - 2);   // clear of the ΔP text above
            ctx.restore();                                 // the later T-201 / T-301 'AUTO' texts keep their v3.3 alignment
        }
        // 4.1: clear of the LP riser; review round 2: no T-201 'AUTO' tag while T-201 is out of the rig-up (it sat on the mask edge,
        // under the 'DUMPS → T-202' path)
        if (su.auto && su.auto.on && !rigOut(st, 'surge')) { ctx.fillStyle = '#58a6ff'; ctx.font = 'bold 7px sans-serif'; ctx.fillText('AUTO', bx[0] + (lpOn(st) ? 30 : 26), by - 26); }
        if (t2 && u2.auto && u2.auto.on) { ctx.fillStyle = '#58a6ff'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('AUTO', t2.x, by - 50); }   // above the LP line row (cy + 69)
        var xp = xferOf(st);
        if (xp && xp.tripped && !rigOut(st, 'surge')) {   // latched LCV-201 transfer trip flag on the transfer line
            ctx.fillStyle = '#f85149'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('LCV-201 TRIP' + tripTag(xp.trip), t2 ? (t2.seg5X + bx[1] - 20) / 2 : (bx[0] + bx[1]) / 2, t2 ? by + 44 : by + 14);
        }
        var xp2 = t2 ? (u2.transfer || {}) : null;
        if (xp2 && xp2.tripped) {                          // latched LCV-202 transfer trip
            ctx.fillStyle = '#f85149'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('LCV-202 TRIP' + tripTag(xp2.trip), (t2.seg5X + bx[1] - 20) / 2, by + 56);
        }
        if (ga.auto && ga.auto.on) { ctx.fillStyle = '#58a6ff'; ctx.font = 'bold 7px sans-serif'; ctx.fillText('AUTO', bx[1] + 28, by - 26); }
        // release 4.1: the LP flare line (dashed) from the surge tank top to the flare, with FT-201 — only while it is in service.
        // Review 4.1: routed in the free row under the P / T labels (cy + 69) and up a riser right of the flare labels, so it crosses
        // no text (the seg-4 pipe / ΔP labels sit at cy + 18 / cy + 30, the separator and flare P / T at cy + 50 / cy + 63)
        var lpSrc = !rigOut(st, 'surge') ? bx[0] + 14 : (t2 && L.t2Alone ? t2.x + t2.w / 2 - 1 : null);
        if (lpOn(st) && lpSrc != null) {
            var lpY = cy + 69, lpR = tx[5] + 28, lpJ = cy + 16, lpM = (lpSrc + lpR) / 2;
            ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = st.lp.vSt && st.lp.vSt !== 'OK' ? '#d29922' : '#8b949e'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(lpSrc, by - 19); ctx.lineTo(lpSrc, lpY); ctx.lineTo(lpR, lpY); ctx.lineTo(lpR, lpJ); ctx.lineTo(tx[5] + 2, lpJ); ctx.stroke(); ctx.restore();
            ctx.save(); ctx.fillStyle = '#0d1117'; ctx.strokeStyle = '#8b949e'; ctx.lineWidth = 1;   // FT-201 meter body on the line
            ctx.beginPath(); ctx.arc(lpM, lpY, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
            ctx.fillStyle = '#8b949e'; ctx.font = '7px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('FT-201', lpM, lpY - 5);
            ctx.textAlign = 'left'; ctx.fillText(st.lp.to === 'vent' ? 'LP → VENT' : 'LP', lpR + 4, cy + 44);
        }
        // ESD ball: green open, amber moving/manual, red tripped
        (function () {
            var e = st.esd || {}, x = tx[1], y = cy, trv = clamp(num(e.travel, 1), 0, 1);
            var col = e.tripped && !e.manual ? '#f85149' : (e.moving || e.manual || trv < 0.99) ? '#d29922' : '#3fb950';
            ctx.fillStyle = col; ctx.strokeStyle = '#e6edf3'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.save(); ctx.translate(x, y); ctx.rotate((1 - trv) * Math.PI / 2);
            ctx.strokeStyle = '#0d1117'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.stroke(); ctx.restore();
            ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = col;
            var cap = e.moving ? Math.round(trv * 100) + '% ' + (e.tripped ? 'CLOSING' : 'OPENING') : (trv > 0.5 ? 'OPEN' : 'CLOSED');
            ctx.fillText(cap, x, cy + 84);
        })();
        // Flow dashes (D18/D29): none when not flowing; ease to a stop on Pause
        var lines = st.lines || {}, segs = st.segs || [];
        function dashLine(i, x1, y1, x2, y2, vel, color) {
            if (!(vel > 0.01)) return;
            if (!isNum(dash[i])) dash[i] = 0;               // v3.3.1 paths use slots 8+
            dash[i] = (dash[i] - (4 + 18 * Math.log(1 + vel) / Math.LN10) * dt * flowGain) % 1600;
            ctx.save(); ctx.setLineDash([6, 10]); ctx.lineDashOffset = dash[i];
            ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
        }
        var k2 = k2of(L, st);
        for (var i = 0; i < 5; i++) {
            var sg = segs[i] || {}, v = num(sg.vel, 0), flowing = sg.flowing != null ? !!sg.flowing : v > 0.01;
            if (!flowing) continue;
            var dx1 = tx[i] + cl[i] + 3, dx2 = tx[i + 1] - cl[i + 1] - 3, DW = 'rgba(255,255,255,.38)';
            if (k2 && i === 2) { dashLine(2, dx1, cy, k2.x - k2.cl - 3, cy, v, DW); dashLine(14, k2.x + k2.cl + 3, cy, dx2, cy, v, DW); }   // CK-101 → CK-102 → H-101
            else if (ds && i === 1) {                           // ESD → DS-101 → choke, or round the HV-104 bypass
                if (dsd.bypass) { dashLine(1, dx1, cy, ds.x - 24, cy, v, DW); dashLine(12, ds.x - 24, cy - 29, ds.x + 24, cy - 29, v, DW); dashLine(13, ds.x + 24, cy, dx2, cy, v, DW); }
                else { dashLine(1, dx1, cy, ds.x - ds.cl - 3, cy, v, DW); dashLine(12, ds.x + ds.cl + 3, cy, dx2, cy, v, DW); }
            } else dashLine(i, dx1, cy, dx2, cy, v, DW);
        }
        var lo = lines.sep_oil || {}, lw = lines.sep_water || {};
        var liqVel = (lo.active ? num(lo.vel, 0) : 0) + (lw.active ? num(lw.vel, 0) : 0);
        if (liqVel > 0.01) dashLine(5, tx[4], cy + 14, tx[4], by - 22, liqVel, lo.active ? OIL : WATER);
        var sg5 = segs[5] || {}, v5 = num(sg5.vel, 0), f5 = sg5.flowing != null ? !!sg5.flowing : v5 > 0.01;
        if (f5 && !(t2 && L.t2Alone)) dashLine(6, t2 ? t2.seg5X : bx[0] + 18, by, bx[1] - 20, by, v5, OIL);
        if (t2) {
            var l2i = lines.sep_surge2 || {}, l2o = lines.surge2_gauge || {}, l1o = lines.surge_gauge || {};
            if (l2i.active) { dashLine(8, L.t2Alone ? T2_IN_X : bx[0], by - 40, t2.x, by - 40, Math.max(num(l2i.vel, 0), 0.5), lo.active ? OIL : WATER); }
            if (l2o.active) { if (L.t2Alone) dashLine(9, t2.x + t2.w / 2, by, bx[1] - 20, by, Math.max(num(l2o.vel, 0), 0.5), OIL);   // on the T-301 line
                else dashLine(9, t2.x + t2.w / 2, by + t2.outY, t2.riserX, by + t2.outY, Math.max(num(l2o.vel, 0), 0.5), OIL); }
            if (l1o.active) dashLine(10, bx[0] - 8, by + t2.hdrY, t2.riserX, by + t2.hdrY, Math.max(num(l1o.vel, 0), 0.5), OIL);
        }
        if (ds && lines.ds_dump && lines.ds_dump.active) dashLine(11, ds.x + 21, cy + 20, ds.x + 30, cy + 20, 1, SAND);   // tan dump line while flushing
        // Flare flame glyph scaled by the relative flame size (D19), pilot at 0
        (function () {
            var fl = (st.nodes && st.nodes.flare) || {}, x = tx[5], y = cy, s = num(fl.flame, 0);
            ctx.clearRect(x - 16, y - 45, 32, 26);         // review 4.1: the host flame (y − 42 … − 18) only; the title stays whole
            if (s > 0.001) {
                s = clamp(s, 0.25, 1.6);
                var fk = reduced ? 1 : 1 + 0.06 * Math.sin(nowMs() / 90) * Math.max(flowGain, 0.5);
                ctx.save(); ctx.translate(x, y - 18); ctx.scale(s, Math.min(s * fk, 1.15));   // tip ≤ y − 45.6, under the title
                ctx.fillStyle = '#f85149'; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.quadraticCurveTo(-13, -14, 0, -24); ctx.quadraticCurveTo(13, -14, 9, 0); ctx.closePath(); ctx.fill();
                ctx.fillStyle = '#f0883e'; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(-7, -10, 0, -17); ctx.quadraticCurveTo(7, -10, 5, 0); ctx.closePath(); ctx.fill();
                ctx.restore();
            } else {
                ctx.fillStyle = '#58a6ff'; ctx.beginPath(); ctx.arc(x, y - 21, 2.2, 0, Math.PI * 2); ctx.fill();
            }
            ctx.strokeStyle = '#e6edf3'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 6, y - 18); ctx.lineTo(x + 6, y - 18); ctx.stroke();
        })();
        // Heater firetube glyph scaled by firing
        (function () {
            var ht = (st.nodes && st.nodes.heater) || {}, x = tx[3], y = cy;
            if (ht.bypass) return;
            var f = clamp(num(ht.firing, 0), 0, 1);
            ctx.fillStyle = '#30363d'; ctx.fillRect(x - 22, y - 16, 44, 32);
            if (f > 0.01) {
                ctx.save(); ctx.translate(x, y + 10); ctx.scale(0.4 + 0.6 * f, 0.35 + 0.65 * f);
                ctx.fillStyle = '#f0883e'; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(-8, -14, 0, -23); ctx.quadraticCurveTo(8, -14, 5, 0); ctx.closePath(); ctx.fill();
                ctx.fillStyle = '#d29922'; ctx.beginPath(); ctx.moveTo(-2, -2); ctx.quadraticCurveTo(-4, -10, 0, -15); ctx.quadraticCurveTo(4, -10, 2, -2); ctx.closePath(); ctx.fill();
                ctx.restore();
            }
        })();
        // Alarm outlines (info ignored except ESD_MANUAL, D38)
        var pulse = reduced ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(nowMs() / 1000 * Math.PI));
        var zs = zones2d(L, st);
        for (var z = 0; z < zs.length; z++) {
            var Z = zs[z]; if (Z.strip) continue;
            var s2 = statusOf(Z.id, st.alarms);
            if (Z.id === 'esd' && st.esd && st.esd.manual) s2 = 'warn';
            if (s2 === 'alarm' || s2 === 'warn') {
                ctx.save(); ctx.globalAlpha = pulse; ctx.strokeStyle = s2 === 'alarm' ? '#f85149' : '#d29922'; ctx.lineWidth = 1.5;
                rrect(ctx, Z.x, Z.y, Z.w, Z.h, 8); ctx.stroke(); ctx.restore();
            } else if (s2 === 'hyd') {
                ctx.fillStyle = '#58a6ff'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('❄', Z.x + Z.w - 6, Z.y + 12);
            }
        }
        drawRig2d(ctx, L, st, OIL);
        // Sim clock (top right)
        ctx.textAlign = 'right'; ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#8b949e';
        ctx.fillText('SIM T+' + (st.clock || fmtClockLocal(st.t)) + ' · ×' + num(st.speed, 10) + (st.running ? '' : ' · PAUSED'), L.W - 14, 22);
        // Legend swatches (oil, water) on the host legend row
        ctx.textAlign = 'left'; ctx.font = '10px sans-serif';
        var ly = L.H - 8;
        ctx.fillStyle = OIL; ctx.fillRect(660, ly - 10, 10, 8); ctx.fillStyle = '#8b949e'; ctx.fillText('Oil (' + Math.round(api) + '° API)', 674, ly - 2);
        ctx.fillStyle = WATER; ctx.fillRect(820, ly - 10, 10, 8); ctx.fillStyle = '#8b949e'; ctx.fillText('Water', 834, ly - 2);
        drawStrip(ctx, L.strip || { x: 20, y: 215, w: 600, h: 103 }, st, OIL, WATER);
        ctx.restore();
    }
    // Rig-up on the 2D schematic (logical units). Always: the surge → gauge transfer valve LCV-201 (no pump — the
    // surge tank pressure drives it) on the transfer line and P-201 downstream of the gauge tank (→ export / burner).
    // Equipment out of the rig-up is greyed with its bypass drawn as an amber dashed line.
    var RIG2D = { lcvX: 758, pumpX: 1082, outX: 1188, lcvX2: 738, lcv2X: 805, lcv2AloneX: 915 };   // lcv2AloneX: T-202 standing in for T-201   // lcvX2 / lcv2X: T-202 variant (LCV-201 / LCV-202)
    function drawRig2d(ctx, L, st, OIL) {
        var tx = L.tx, cy = L.cy, bx = L.bx, by = L.by, ru = st.rigup || {};
        var off = function (k) { return ru[k] === false; };
        var AMB = '#d29922', GREY = '#6e7681';
        function mask(x, y, w, h, label, ly) {
            ctx.save();
            ctx.fillStyle = 'rgba(13,17,23,.9)'; ctx.fillRect(x, y, w, h);
            ctx.setLineDash([3, 3]); ctx.strokeStyle = GREY; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); ctx.setLineDash([]);
            if (label) { ctx.fillStyle = AMB; ctx.font = 'bold 7.5px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, ly != null ? ly : y + h / 2 + 3); }
            ctx.restore();
        }
        function bypass(pts, label, lx, ly, arrow) {
            ctx.save(); ctx.setLineDash([6, 4]); ctx.strokeStyle = AMB; ctx.lineWidth = 2; ctx.beginPath();
            ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); ctx.setLineDash([]);
            if (arrow) { var p = pts[pts.length - 1]; ctx.fillStyle = AMB; ctx.beginPath(); ctx.moveTo(p[0] + 4, p[1]); ctx.lineTo(p[0] - 5, p[1] - 5); ctx.lineTo(p[0] - 5, p[1] + 5); ctx.closePath(); ctx.fill(); }
            if (label) { ctx.fillStyle = AMB; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, lx, ly); }
            ctx.restore();
        }
        var xp = xferOf(st) || {}, gp = (st.gauge && st.gauge.pump) || {};
        var t2 = L.t2On ? L.t202 : null;
        // control valve glyph (bow-tie + actuator); tag above, ΔP below (or both to the right, `side`)
        function lcv(vx, vy, col, tag, sub, side) {
            ctx.save();
            ctx.fillStyle = 'rgba(13,17,23,.95)'; ctx.fillRect(vx - 9, vy - 7, 18, 14);
            ctx.fillStyle = col; ctx.strokeStyle = '#e6edf3'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(vx - 8, vy - 6); ctx.lineTo(vx, vy); ctx.lineTo(vx - 8, vy + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(vx + 8, vy - 6); ctx.lineTo(vx, vy); ctx.lineTo(vx + 8, vy + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(vx, vy - 11); ctx.stroke();
            ctx.beginPath(); ctx.arc(vx, vy - 13, 4, Math.PI, 0); ctx.closePath(); ctx.stroke();
            ctx.font = 'bold 8px sans-serif'; ctx.textAlign = side ? 'left' : 'center'; ctx.fillStyle = '#c9d1d9';
            ctx.fillText(tag, side ? vx - 11 : vx, side ? vy - 29 : vy - 20);
            ctx.font = '7.5px sans-serif'; ctx.fillStyle = GREY;
            ctx.fillText(sub, side ? vx - 11 : vx, side ? vy - 20 : vy + 16);
            ctx.restore();
        }
        // LCV-201 on the T-201 → T-301 line: green open, grey shut, red tripped / stuck (T-202 variant: on the outlet header)
        if (!off('surge')) {
            var col = xp.failed || xp.tripped ? '#f85149' : xp.on ? (xp.lowDP ? AMB : '#3fb950') : GREY;
            lcv(t2 ? RIG2D.lcvX2 : RIG2D.lcvX, t2 ? by + t2.hdrY : by, col, 'LCV-201', isNum(xp.dP_psi) ? 'ΔP ' + fmtU(xp.dP_psi, 'pressure', 1) : 'no pump');
        }
        // LCV-202 on the T-202 side outlet (its own vessel pressure, D13)
        if (t2) {
            var x2 = (st.surge2 && st.surge2.transfer) || {}, col2 = x2.failed || x2.tripped ? '#f85149' : x2.on ? (x2.lowDP ? AMB : '#3fb950') : GREY;
            if (L.t2Alone) lcv(RIG2D.lcv2AloneX, by, col2, 'LCV-202', isNum(x2.dP_psi) ? 'ΔP ' + fmtU(x2.dP_psi, 'pressure', 1) : '—');   // on the T-301 line, clear of its labels
            else lcv(RIG2D.lcv2X, by + t2.outY, col2, 'LCV-202', isNum(x2.dP_psi) ? 'ΔP ' + fmtU(x2.dP_psi, 'pressure', 1) : '—', true);
        }
        // P-201 downstream of T-301 → export / burner
        if (!off('gauge')) {
            var px = RIG2D.pumpX, py = by + 12, gravity = gp.mode === 'gravity';
            ctx.save();
            ctx.strokeStyle = GREY; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx[1] + 19, py); ctx.lineTo(px - 9, py); ctx.moveTo(px + 9, py); ctx.lineTo(RIG2D.outX - 6, py); ctx.stroke();
            ctx.fillStyle = GREY; ctx.beginPath(); ctx.moveTo(RIG2D.outX, py); ctx.lineTo(RIG2D.outX - 7, py - 4); ctx.lineTo(RIG2D.outX - 7, py + 4); ctx.closePath(); ctx.fill();
            if (gravity) {
                ctx.setLineDash([2, 2]); ctx.strokeStyle = GREY; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
                ctx.fillStyle = AMB; ctx.font = 'bold 7.5px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('GRAVITY DRAIN', px, py - 12);
            } else {
                var pc = gp.failed ? '#f85149' : gp.on ? '#3fb950' : '#8b949e';
                ctx.fillStyle = '#30363d'; ctx.strokeStyle = pc; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = pc; ctx.beginPath(); ctx.moveTo(px - 4, py - 5); ctx.lineTo(px + 6, py); ctx.lineTo(px - 4, py + 5); ctx.closePath(); ctx.fill();
                ctx.fillStyle = '#c9d1d9'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('P-201', px, py - 12);
            }
            ctx.fillStyle = GREY; ctx.font = '7.5px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('EXPORT / BURNER', (px + RIG2D.outX) / 2 + 6, py + 12);
            ctx.restore();
        }
        // T-202 standing in for T-201 (chain): the host draws no T-202 in that rig-up — outline, inlet header from the dumps, name,
        // pressure / temperature (the halves, valves and level are drawn by the overlay before this, at the same slot)
        // review round 2: with T-202 standing in, the host's T-201 → T-301 pipe carries the LCV-202 transfer, but the host still
        // labels it with the idle T-201 segment (0 ft/s, ΔP 0): its velocity and ΔP texts are replaced by the LCV-202 line state
        // (the pipe size label stays: the same 3" segment)
        function seg5As202(t) {
            var l2 = (st.lines && st.lines.surge2_gauge) || {}, mx = (bx[0] + bx[1]) / 2, on = !!l2.active;
            ctx.clearRect(mx - 34, by - 33, 68, 23);
            ctx.clearRect(mx - 34, by + 22, 68, 12);
            ctx.save(); ctx.textAlign = 'center';
            ctx.fillStyle = '#6e7681'; ctx.font = 'italic 9px sans-serif'; ctx.fillText('Liquid', mx, by - 25);   // above the velocity (not on it)
            ctx.fillStyle = on ? '#3fb950' : GREY; ctx.font = 'bold 10px sans-serif'; ctx.fillText(fmtU(on ? num(l2.vel, 0) : 0, 'velocity', 0), mx, by - 14);
            ctx.fillStyle = '#8b949e'; ctx.font = '9px sans-serif'; ctx.fillText('LCV-202 ' + fmtU(on ? num(l2.q, 0) : 0, 'liquidRate', 0), mx, by + 30);
            ctx.restore();
        }
        function drawT202Alone(t) {
            var u = st.surge2 || {}, n2 = (st.nodes && st.nodes.surge2) || {};
            ctx.save();
            ctx.strokeStyle = '#8b949e'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(T2_IN_X, by - 40); ctx.lineTo(t.x + (u2Dual(st) ? t.w / 4 : 0), by - 40); ctx.stroke();
            ctx.strokeStyle = '#e6edf3'; ctx.lineWidth = 1.5; ctx.strokeRect(t.x - t.w / 2, by - t.h / 2, t.w, t.h);
            ctx.fillStyle = '#3d444d'; ctx.beginPath(); ctx.ellipse(t.x, by - t.h / 2, t.w / 2, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.textAlign = 'center'; ctx.fillStyle = '#8b949e'; ctx.font = '10px sans-serif'; ctx.fillText('T-202', t.x, by + 38);
            ctx.fillStyle = '#f0883e'; ctx.font = 'bold 10px sans-serif'; ctx.fillText(fmtU(isNum(u.P) ? u.P : n2.P, 'pressureG', 0), t.x, by + 52);
            ctx.fillStyle = '#58a6ff'; ctx.font = '10px sans-serif'; ctx.fillText(isNum(n2.T) ? fmtU(n2.T, 'temperature', 1) : '—', t.x, by + 65);
            ctx.restore();
        }
        // equipment out of the rig-up
        if (off('heater')) {
            mask(tx[3] - 26, cy - 20, 52, 40, ''); bypass([[tx[3] - 30, cy], [tx[3] + 30, cy]], 'BYPASSED → V-101', tx[3], cy + 30);
            // no CK-102 mask: normRigup (31) sets heaterChoke false whenever heater is false, and the host draws CK-102 only
            // with H-101 in, so CK-102 goes out with H-101 and seg 3 is drawn full length here
        }
        if (off('separator')) {
            mask(tx[4] - 30, cy - 17, 60, 34, '');
            var toSurge = (st.sepBy || {}).dest === 'surge';
            if (!toSurge) mask(tx[4] - 7, cy + 18, 14, by - 13 - (cy + 18), '');   // release 4.1: with the stream to the surge tank the dump pipe carries it
            // v1.5.0 (§8.2): the label follows the destination; the production-line text sits lower (clear of the pipe labels)
            var sb = st.sepBy || {};
            // (with a seg-3 hydrate mark, ❄ at x ≈ 613 cy + 31…42, the label moves right so it starts after x 620)
            var hy3 = !!(st.segs && st.segs[3] && st.segs[3].hydR);
            // the separator P / T block and its liquid labels under the vessel are stale while it is bypassed: covered (as the 3D chip
            // shows BYPASSED), so the destination label has its own rows there (review rounds: it overlapped them). Review 4.1: the
            // cover is opaque and spans the whole P / T / Oil-Water block (cy + 33 … cy + 66, under the seg ΔP texts at cy + 30); with
            // the stream to the surge tank the label is two rows right of the dump pipe (x = tx[4]) that carries the stream down
            ctx.clearRect(tx[4] - 62, cy + 33, toSurge ? 186 : 124, 33);   // cleared to the page background (no lighter box)
            if (toSurge) {
                bypass([[tx[4] - 34, cy], [tx[4] - 34, cy + 24], [tx[4], cy + 24], [tx[4], by - 30]], '', 0, 0);
                bypass([[tx[4] + 34, cy], [tx[4] + 34, cy]], '', 0, 0);
                ctx.save(); ctx.fillStyle = AMB; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'left';
                ctx.fillText('BYPASSED → ' + (surgeRecv(st) === 'T-201' ? 'T-201' : surgeRecv(st)), tx[4] + 7, cy + 46);
                ctx.fillText('WHOLE STREAM · PSHH-104', tx[4] + 7, cy + 57); ctx.restore();
            } else if (sb.dest === 'line') bypass([[tx[4] - 34, cy], [tx[4] + 34, cy]], 'BYPASSED → PRODUCTION LINE (' + pStr(sb.P_psig) + ' psig) · NRV-501 / XV-501', tx[4] + (hy3 ? 60 : 0), cy + 40);
            else bypass([[tx[4] - 34, cy], [tx[4] + 34, cy]], 'BYPASSED → BURNER LINE', tx[4], cy + 27);
            // PSHH-104 on the bypass path (D16: trips SDV-101), tagged while V-101 is out
            if (!toSurge) { ctx.save(); ctx.fillStyle = GREY; ctx.font = 'bold 7.5px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('PSHH-104', tx[4], cy - 21); ctx.restore(); }
        }
        if (off('flare')) {
            mask(tx[5] - 18, cy - 44, 36, 68, '');
            // release 4.1 chain: HP separator gas to the export line, LP / relief gas to the vent
            bypass([[tx[5] - 20, cy], [tx[5] + 70, cy]], rigChain(st) ? 'HP GAS → EXPORT LINE · LP / RELIEF → VENT' : 'GAS → EXPORT LINE', tx[5] + 64, cy - 8, true);
            // V-101 and FS-401 out (dest 'line' only): relief and vent gas of the tanks still in the rig-up goes to vent (§6.2)
            if (st.sepBy && st.sepBy.vent === true && !rigChain(st)) {
                ctx.save(); ctx.fillStyle = AMB; ctx.font = 'bold 7.5px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('TANK RELIEF → VENT', tx[5], cy + 34); ctx.restore();
            }
        }
        if (off('surge')) {
            // review 4.1: the mask also covers the T-201 name and its stale P / T (by + 38 … by + 65); the tag stays readable
            ctx.clearRect(bx[0] - 30, by + 21, 60, 49);   // the stale name / P / T are not shown faintly through the mask
            mask(bx[0] - 30, by - 42, 60, 112, 'NOT IN RIG-UP');
            ctx.save(); ctx.fillStyle = GREY; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('T-201', bx[0], by + 38); ctx.restore();
            var t2a = t2 && L.t2Alone ? t2 : null;           // chain: T-202 takes the dumps at its own slot, LCV-202 on the T-301 line
            if (t2a) {
                mask(bx[0] + 31, by - 24, t2a.x - t2a.w / 2 - 3 - (bx[0] + 31), 44, '');
                drawT202Alone(t2a);
                seg5As202(t2a);
            } else mask(bx[0] + 31, by - 24, bx[1] - bx[0] - 62, 44, '');            // the T-201 → T-301 line is not in use
            if (!off('separator')) {
                // release 4.1 chain: T-202 in takes the dumps when T-201 is out
                if (t2a) {                                   // label above the path, clear of the riser and the separator T text
                    bypass([[tx[4] + 6, by - 30], [T2_IN_X, by - 30], [T2_IN_X, by - 40]], '', 0, 0);
                    ctx.save(); ctx.fillStyle = AMB; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('DUMPS → T-202', tx[4] + 16, by - 44); ctx.restore();
                }
                else if (rigIn(st, 'surge2') && rigChain(st)) { var x22 = t2 ? t2.x : bx[0] + 60; bypass([[tx[4] + 6, by - 30], [x22, by - 30], [x22, by - 40]], 'DUMPS → T-202', (tx[4] + x22) / 2, by - 35); }
                else if (!off('gauge')) bypass([[tx[4] + 6, by - 30], [bx[1] - 26, by - 30], [bx[1] - 26, by - 40]], 'DUMPS → T-301 (no surge tank)', (tx[4] + bx[1]) / 2, by - 35);
                else bypass([[tx[4] + 6, by - 30], [RIG2D.outX, by - 30]], 'DUMPS → EXPORT / BURNER', (tx[4] + bx[1]) / 2, by - 35, true);
            }
        }
        if (off('gauge')) {
            mask(bx[1] - 32, by - 44, 64, 82, 'NOT IN RIG-UP', by - 30);
            if (!off('surge')) {
                // release 4.1 chain: P-201 stays in as a booster on the transfer to export
                var boost = gp.mode === 'booster';
                // review 4.1: the label sits clear above the P-201 circle (top at by − 9.5), so its second arrow is not covered
                bypass([[bx[1] - 34, by], [RIG2D.outX, by]], boost ? 'T-201 → P-201 → EXPORT' : 'T-201 → EXPORT / BURNER', RIG2D.pumpX - 10, boost ? by - 13 : by - 8, true);
                if (boost) {
                    var bpx = RIG2D.pumpX, bpc = gp.failed ? '#f85149' : gp.on ? '#3fb950' : '#8b949e';
                    ctx.save(); ctx.fillStyle = '#30363d'; ctx.strokeStyle = bpc; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bpx, by, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = bpc; ctx.beginPath(); ctx.moveTo(bpx - 4, by - 5); ctx.lineTo(bpx + 6, by); ctx.lineTo(bpx - 4, by + 5); ctx.closePath(); ctx.fill();
                    ctx.fillStyle = '#c9d1d9'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('P-201', bpx, by + 20); ctx.restore();
                }
            }
        }
    }
    function pStr(v) { return isNum(v) ? String(Math.round(v * 10) / 10) : '—'; }   // line pressure in the label (untagged psig, Q3)
    function rrect(c, x, y, w, h, r) {
        c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r);
        c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
    }
    // Strip bars that are visible for this rig-up, in process order, with their x (pitch 55 px for ≤ 5 bars — the v3.3 strip —,
    // 46 px for 6, 42 px for 7). id = the equipment the bar opens; k = which bar of that equipment; out = greyed (out of rig-up).
    function stripBars(st, S) {
        S = S || { x: 20, y: 215, w: 600, h: 103 };
        var b = [], dIn = rigIn(st, 'desander'), uIn = rigIn(st, 'surge2') && (!rigOut(st, 'surge') || t2Alone(st));   // review 4.1: T-202 alone too
        if (dIn) b.push({ id: 'desander', k: 0, out: false });
        b.push({ id: 'separator', k: 0, out: rigOut(st, 'separator') }, { id: 'separator', k: 1, out: rigOut(st, 'separator') }, { id: 'surge', k: 0, out: rigOut(st, 'surge') });
        if (uIn) b.push({ id: 'surge2', k: 0, out: false });
        b.push({ id: 'gauge', k: 0, out: rigOut(st, 'gauge') }, { id: 'gauge', k: 1, out: rigOut(st, 'gauge') });
        var pitch = b.length <= 5 ? 55 : b.length === 6 ? 46 : 42;
        b.forEach(function (o, j) { o.x = S.x + 20 + pitch * j; o.pitch = pitch; });
        return b;
    }
    // "Levels & Pressures" strip in the empty lower-left region (K9).
    function drawStrip(ctx, S, st, OIL, WATER) {
        ctx.fillStyle = 'rgba(13,17,23,.6)'; rrect(ctx, S.x, S.y, S.w, S.h, 6); ctx.fill();
        ctx.fillStyle = '#6e7681'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('LEVELS & PRESSURES', S.x + 8, S.y + 12);
        if (lpOn(st)) { ctx.fillStyle = '#8b949e'; ctx.font = '8px sans-serif'; ctx.fillText(gorLine(st), S.x + 310, S.y + 11); }   // release 4.1
        var sep = st.sep || {}, c1 = sep.c1 || {}, bk = sep.bucket || {}, su = st.surge || {}, T = (st.gauge && st.gauge.tanks) || [], act = num(st.gauge && st.gauge.active, 0);
        var od = sep.oilDump || {}, wd = sep.waterDump || {};
        var A = '#d29922', R = '#f85149', top = S.y + 20, bh = 58, bw = 14;
        var gv = function (t) { return t ? fmtParts(num(t.Vo_bbl, 0) + num(t.Vw_bbl, 0), 'volume', 1).v : '—'; };
        var bars = stripBars(st, S), ofs = bars.map(function (b) { return b.out; });
        var dsd = st.desander || {}, dsS = dsd.sand || {}, u2 = st.surge2 || {};
        bars.forEach(function (b) {
            if (b.id === 'desander') { b.fW = 0; b.fL = dsS.acc_frac; b.ticks = [[dsS.lah, A], [dsS.lahh, R]]; b.val = pctStr(dsS.acc_frac); b.tag = 'DS-101'; b.fill = palCol('sand') || '#c4a46b'; }
            else if (b.id === 'separator' && b.k === 0) { b.fW = c1.fracW; b.fL = c1.fracL; b.ticks = [[wd.lsll, R], [wd.lsl, A], [wd.lsh, A], [wd.lshh, R], [sep.lahhTotal, R]]; b.val = pctStr(c1.fracL); b.tag = 'V-101'; }
            else if (b.id === 'separator') { b.fW = bk.fracW; b.fL = bk.frac; b.ticks = [[od.lsll, R], [od.lsl, A], [od.lsh, A], [od.lshh, R]]; b.val = pctStr(bk.frac); b.tag = 'BUCKET'; }
            else if (b.id === 'surge') { b.fW = su.fracW; b.fL = su.frac; b.ticks = [[su.lsll, R], [su.lsl, A], [su.lsh, A], [su.lshh, R]]; b.val = pctStr(su.frac); b.tag = 'T-201'; }
            else if (b.id === 'surge2') { b.fW = u2.fracW; b.fL = u2.frac; b.ticks = [[u2.lsll, R], [u2.lsl, A], [u2.lsh, A], [u2.lshh, R]]; b.val = pctStr(u2.frac); b.tag = 'T-202'; }
            else { var Tk = T[b.k]; b.fW = Tk && Tk.fracW; b.fL = Tk && Tk.frac; b.ticks = Tk ? [[Tk.switchFrac, A], [Tk.lahh, R]] : []; b.val = gv(Tk); b.tag = b.k ? 'T-301B' : 'T-301A'; b.acc = act === b.k; }
        });
        bars.forEach(function (b, bi) {
            ctx.save(); if (ofs[bi]) { ctx.globalAlpha = 0.3; b.acc = false; }
            ctx.fillStyle = '#161b22'; ctx.fillRect(b.x, top, bw, bh);
            var fL = clamp(num(b.fL, 0), 0, 1), fW = clamp(num(b.fW, 0), 0, fL);
            ctx.fillStyle = b.fill || OIL; ctx.fillRect(b.x, top + bh * (1 - fL), bw, bh * (fL - fW));
            ctx.fillStyle = WATER; ctx.fillRect(b.x, top + bh * (1 - fW), bw, bh * fW);
            if (fL > 0.005) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(b.x, top + bh * (1 - fL), bw, 1); }
            ctx.strokeStyle = b.acc ? '#f0883e' : '#484f58'; ctx.lineWidth = b.acc ? 1.5 : 1; ctx.strokeRect(b.x + 0.5, top + 0.5, bw - 1, bh - 1);
            b.ticks.forEach(function (t) {
                if (!isNum(t[0])) return;
                var y = top + bh * (1 - clamp(t[0], 0, 1));
                ctx.strokeStyle = t[1]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b.x - 4, y); ctx.lineTo(b.x, y); ctx.moveTo(b.x + bw, y); ctx.lineTo(b.x + bw + 4, y); ctx.stroke();
            });
            ctx.textAlign = 'center'; ctx.fillStyle = '#e6edf3'; ctx.font = 'bold 10px sans-serif';
            ctx.fillText(b.val, b.x + bw / 2, top + bh + 11);
            ctx.fillStyle = b.acc ? '#f0883e' : '#8b949e'; ctx.font = '8.5px sans-serif';
            ctx.fillText(b.tag, b.x + bw / 2, top + bh + 21);
            ctx.restore();
            if (ofs[bi]) { ctx.fillStyle = '#d29922'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('OUT', b.x + bw / 2, top + bh / 2 + 3); }
        });
        ctx.fillStyle = '#6e7681'; ctx.font = '8px sans-serif'; ctx.textAlign = 'center';
        var gA = null, gB = null;                          // centre the unit over the T-301A/B bars (S.x + 219 at the v3.3 pitch 55)
        bars.forEach(function (b) { if (b.id === 'gauge') { if (b.k) gB = b; else gA = b; } });
        ctx.fillText('(' + fmtParts(0, 'volume').u + ')', gA && gB ? (gA.x + gB.x + bw - 1) / 2 : S.x + 219, S.y + 12);
        // Pressure readouts 2×2
        var N = st.nodes || {}, ck = N.choke || {};
        var dIn = rigIn(st, 'desander'), uIn = rigIn(st, 'surge2') && !rigOut(st, 'surge'), u2a = t2Alone(st);
        var cells = [
            { l: dIn ? 'WHP · DS-101 ΔP' : 'WHP', p: (function () { var a = fmtParts(N.wellhead && N.wellhead.P, 'pressureG'); return dIn ? { v: a.v, u: a.u + ' · ΔP ' + fmtU(dsd.dP_psi, 'pressure', 1) } : a; })() },
            { l: 'CHOKE IN → OUT', p: (function () { var a = fmtParts(ck.Pin, 'pressureG'), b = fmtParts(ck.P, 'pressureG'); return { v: a.v + '→' + b.v, u: b.u }; })() },
            { l: 'SEPARATOR', p: fmtParts(sep.P, 'pressureG'), bar: true },
            { l: u2a ? 'SURGE T-202 (T-201 OUT)' : uIn ? 'SURGE T-201 · T-202' : 'SURGE TANK', p: (function () { if (u2a) return fmtParts(u2.P, 'pressureTank'); var a = fmtParts(su.P, 'pressureTank'); if (!uIn) return a; var b = fmtParts(u2.P, 'pressureTank'); return { v: a.v + ' · ' + b.v, u: b.u || a.u }; })() }
        ];
        cells.forEach(function (c, i) {
            var x = S.x + 310 + (i % 2) * 140, y = S.y + 14 + Math.floor(i / 2) * 44;
            ctx.textAlign = 'left'; ctx.fillStyle = '#8b949e'; ctx.font = '9px sans-serif'; ctx.fillText(c.l, x, y + 8);
            ctx.fillStyle = '#f0883e'; ctx.font = 'bold 15px sans-serif'; ctx.fillText(c.p.v, x, y + 25);
            var w = ctx.measureText(c.p.v).width;
            ctx.fillStyle = '#6e7681'; ctx.font = '9px sans-serif'; ctx.fillText(c.p.u, x + w + 4, y + 25);
            if (c.bar) {
                var sp = num(sep.SPeff, num(sep.SP, 150)), P = num(sep.P, sp), psh = num(sep.psh, sp + 15), pshh = num(sep.pshh, sp + 30), psl = num(sep.psl, sp - 30);
                var lo2 = Math.min(psl, P) - 2, hi2 = Math.max(pshh, P) + 2, X = function (v) { return x + 100 * clamp((v - lo2) / (hi2 - lo2), 0, 1); };
                var by2 = y + 31;
                ctx.fillStyle = '#21262d'; ctx.fillRect(x, by2, 100, 4);
                ctx.fillStyle = 'rgba(63,185,80,.6)'; ctx.fillRect(X(sp - 5), by2, X(sp + 5) - X(sp - 5), 4);
                ctx.fillStyle = A; ctx.fillRect(X(psh) - 1, by2 - 2, 2, 8);
                ctx.fillStyle = R; ctx.fillRect(X(pshh) - 1, by2 - 2, 2, 8);
                ctx.fillStyle = '#fff'; ctx.fillRect(X(P) - 1, by2 - 3, 3, 10);
            }
        });
    }
    // 2D operable valves (logical units): T-201 / T-301 inlet divert valves above each compartment, P-201 suctions below T-201.
    // hx/hy = header point the valve branch starts from, ty = compartment edge the branch ends at.
    // v3.3.1: valves2d(L, st) — filtered by st.rigup (D18): XV-202 only with T-202 in, XV-103 / HV-104 only with DS-101 in.
    function valves2d(L, st) {
        if (st === undefined) st = state();
        var E2 = lay2d(st) || L;
        var bx = L.bx, by = L.by, v = [];
        [0, 1].forEach(function (i) {
            v.push({ id: 'valve:surge:' + i, kind: 'valve', eq: 'surge', i: i, x: bx[0] - 8 + 16 * i - 6, y: by - 33, w: 12, h: 14, hx: bx[0], hy: by - 40, ty: by - 19 });
            v.push({ id: 'valve:gauge:' + i, kind: 'valve', eq: 'gauge', i: i, x: bx[1] - 9 + 18 * i - 6, y: by - 33, w: 12, h: 14, hx: bx[1] - 26, hy: by - 40, ty: by - 18 });
            v.push({ id: 'suction:surge:' + i, kind: 'suction', eq: 'surge', i: i, x: bx[0] - 8 + 16 * i - 6, y: by + 19, w: 12, h: 9, ty: by + 19 });
        });
        if (E2.t2On && E2.t202) { var t2 = E2.t202;      // XV-202 on the inlet header extension (by − 40) above T-202
            if (u2Dual(st)) {                            // release 4.1: XV-202A / XV-202B above each half, SV-202A / B below
                [0, 1].forEach(function (i) {
                    var hx = t2.x + (i ? 1 : -1) * t2.w / 4;
                    v.push({ id: 'valve:surge2:' + i, kind: 'valve', eq: 'surge2', i: i, x: hx - 6, y: by - 33, w: 12, h: 14, hx: E2.t2Alone ? T2_IN_X : bx[0], hy: by - 40, ty: by - t2.h / 2 });
                    v.push({ id: 'suction:surge2:' + i, kind: 'suction', eq: 'surge2', i: i, x: hx - 6, y: by + t2.h / 2, w: 12, h: 8, ty: by + t2.h / 2 });
                });
            } else v.push({ id: 'valve:surge2:0', kind: 'valve', eq: 'surge2', i: 0, x: t2.x - 6, y: by - 33, w: 12, h: 14, hx: E2.t2Alone ? T2_IN_X : bx[0], hy: by - 40, ty: by - t2.h / 2 }); }
        if (E2.dsOn && E2.ds) { var dx = E2.ds.x, cy = E2.cy;
            v.push({ id: 'dump:desander', kind: 'dump', eq: 'desander', i: 0, x: dx + 10, y: cy + 14, w: 12, h: 12 });          // XV-103
            v.push({ id: 'bypass:desander', kind: 'bypass', eq: 'desander', i: 0, x: dx - 6, y: cy - 33, w: 12, h: 8 }); }      // HV-104
        return v;
    }
    // 2D hit zones (logical units): equipment, strip bars and readouts → pick ids.
    // zones2d(L, st): the zones of the effective layout for st's rig-up (st defaults to the current state)
    function zones2d(L, st) {
        if (st === undefined) st = state();
        L = lay2d(st) || L;
        var z = [], ids = ['wellhead', 'esd', 'choke', 'heater', 'separator', 'flare'];
        for (var i = 0; i < 6; i++) z.push({ id: ids[i], x: L.tx[i] - 36, y: L.cy - 44, w: 72, h: 76 });
        if (L.dsOn) z.push({ id: 'desander', x: L.ds.x - 30, y: L.cy - 44, w: 60, h: 76 });          // DS-101: x 260…320
        var k2 = k2of(L, st);
        if (k2) z.push({ id: 'heaterChoke', x: k2.x - 22, y: L.cy - 44, w: 44, h: 76 });                // CK-102: x 448…492
        z.push({ id: 'surge', x: L.bx[0] - 28, y: L.by - 30, w: 56, h: 58 });
        if (L.t2On) z.push({ id: 'surge2', x: L.t202.x - L.t202.w / 2, y: L.by - 30, w: L.t202.w, h: 58 });   // T-202: x 760…790
        z.push({ id: 'gauge', x: L.bx[1] - 30, y: L.by - 30, w: 60, h: 58 });
        z.push({ id: 'pump', x: RIG2D.pumpX - 14, y: L.by - 4, w: 28, h: 30 });            // P-201 (downstream of T-301)
        if (!L.t2On) z.push({ id: 'surge', x: RIG2D.lcvX - 12, y: L.by - 26, w: 24, h: 34 });            // LCV-201 → the surge card (its controls)
        else {
            z.push({ id: 'surge', x: RIG2D.lcvX2 - 12, y: L.by + 16, w: 24, h: 24 });         // LCV-201 on the T-201 outlet header
            z.push({ id: 'surge2', x: RIG2D.lcv2X - 12, y: L.by - 2, w: 24, h: 24 });         // LCV-202 → the T-202 card
        }
        var S = L.strip || { x: 20, y: 215, w: 600, h: 103 };
        stripBars(st, S).forEach(function (b) { z.push({ id: b.id, x: b.x - 8, y: S.y + 16, w: Math.min(32, b.pitch - 4), h: 86, strip: true }); });
        var rd = ['wellhead', 'choke', 'separator', t2Alone(st) ? 'surge2' : 'surge'];
        for (var k = 0; k < 4; k++) z.push({ id: rd[k], x: S.x + 306 + (k % 2) * 140, y: S.y + 12 + Math.floor(k / 2) * 44, w: 136, h: 42, strip: true });
        var comps = !!(_sim && st && st.surge && st.surge.comps);
        if (_sim) valves2d(L, st).forEach(function (v) { if ((v.eq === 'surge' || v.eq === 'gauge') && !comps) return; z.push({ id: v.id, x: v.x - 2, y: v.y - 2, w: v.w + 4, h: v.h + 4, strip: true }); });
        return z;
    }
    // Touch targets on phones: the 2D valve glyphs are ~12 logical units (≈ 4 CSS px on a 375 px screen). On a small or
    // coarse-pointer view a tap within 22 CSS px of any valve glyph (a 44 px target, WCAG 2.5.5 / Apple HIG) opens a
    // zoomed inset of that tank with 44 × 44 px valve buttons instead of toggling a glyph directly.
    function coarse2d() { return bp === 'sm' || !!(G.matchMedia && G.matchMedia('(pointer:coarse)').matches); }
    // Equipment whose valves renderVin can show in the inset (surge / gauge; surge2 / desander since WP-I, with WP-L's inset).
    // A tap whose nearest valve belongs to anything else opens that equipment's card instead (never the T-301 inset for a
    // T-202 / DS-101 valve, and never a direct toggle of a small glyph); openVin refuses an item that is out of the rig-up.
    var VIN_EQ = { surge: true, gauge: true, surge2: true, desander: true };
    function nearValve(ev) {
        var L = G.WTS_DIAG_LAYOUT, cv = E.cv; if (!L || !cv || !_sim) return null;
        var r = cv.getBoundingClientRect(); if (!r.width || !r.height) return null;
        var sx = r.width / L.W, sy = r.height / L.H, best = null, bd = 1e9;
        valves2d(L, state()).forEach(function (v) {
            var dx = (ev.clientX - r.left) - (v.x + v.w / 2) * sx, dy = (ev.clientY - r.top) - (v.y + v.h / 2) * sy, d = Math.sqrt(dx * dx + dy * dy);
            if (d < bd) { bd = d; best = v.eq; }
        });
        return bd <= 22 ? best : null;
    }
    var vinEq = null;
    var VIN_ARIA = { surge: 'T-201 valves', gauge: 'T-301 valves', surge2: 'T-202 inlet valves, suction and route', desander: 'DS-101 desander sand dump' };
    function openVin(eq) {
        // equipment through EQV only; no inset for an optional item that is out of the rig-up (§8.0)
        if (!eqvKind(eq) || (isOptKey(eq) && !rigIn(state(), eq))) return;
        closeMenu(); closePop(); closeCard();
        if (!E.vin) { E.vin = mk('div', 'wtsl-vin rp-skip'); E.vin.id = 'wtsl_vin'; E.vin.setAttribute('data-wts-ui', ''); E.vin.setAttribute('role', 'dialog'); vizEl.appendChild(E.vin); }
        vinEq = eq; E.vin.__sig = ''; E.vin.setAttribute('aria-label', VIN_ARIA[eq]);
        renderVin(state());
    }
    function closeVin() { if (E.vin && E.vin.parentNode) E.vin.parentNode.removeChild(E.vin); E.vin = null; vinEq = null; }
    // ── v1.5.0 Scenarios → Cushion unload (docs/SIM-FOLLOWUP-PLAN.md D5, §6.3, §8.3) ──
    // A modal <dialog> (rp-skip, data-rp-nosnap, data-no-persist: not in reports, Quick Report snapshots or the page autosave);
    // the form values are device prefs (h2viz3d_prefs.cushion), never host inputs. showModal() when the browser has it (top
    // layer, page inert, Esc → cancel), else the open attribute. Controls carry ids with the prefix wtsl_cush_.
    var CUSH_FIELDS = [['V', 'Cushion volume (bbl)', 1, 500, 1], ['SG', 'Cushion SG', 0.8, 1.5, 0.01], ['q', 'Unload rate (bbl/d)', 100, 6000, 50],
        ['depth', 'Tubing depth (ft)', 500, 25000, 100]];
    function cushOpen() { return !!(E.cush && E.cush.parentNode); }
    function cushFieldId(k) { return 'wtsl_cush_' + k; }
    function openCushion(opener) {
        closeMenu(); closePop();
        if (cushOpen()) { renderCushion(state(), true); return E.cush; }
        var c = cushionPrefs(prefs.cushion), ov = mk('dialog', 'wtsl-cush-ov rp-skip');
        ov.id = 'wtsl_cush_dlg';
        ['data-rp-nosnap', 'data-no-persist', 'data-wts-ui'].forEach(function (a) { ov.setAttribute(a, ''); });
        ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
        ov.setAttribute('aria-labelledby', 'wtsl_cush_title'); ov.setAttribute('aria-describedby', 'wtsl_cush_lead');
        var f = CUSH_FIELDS.map(function (x) {
            return '<label for="' + cushFieldId(x[0]) + '">' + esc(x[1]) + '</label><input id="' + cushFieldId(x[0]) + '" type="number" inputmode="decimal" min="' + x[2] +
                '" max="' + x[3] + '" step="' + x[4] + '" value="' + esc(String(c[x[0]])) + '">';
        });
        f.splice(3, 0, '<label for="wtsl_cush_tbg">Tubing</label><select id="wtsl_cush_tbg">' + CUSH_TBG.map(function (t) {
            return '<option value="' + esc(t[0]) + '"' + (t[0] === c.tbg ? ' selected' : '') + '>' + esc(t[2]) + '</option>';
        }).join('') + '</select>');
        ov.innerHTML = '<div class="wtsl-cush" tabindex="-1"><div class="wtsl-cush-hd"><h3 id="wtsl_cush_title">' + esc(CUSH_SCEN) + '</h3>' +
            '<button type="button" data-wts-ui class="wtsl-b ic" id="wtsl_cush_x" data-act="cush-close" aria-label="Close" title="Close (Esc)">' + ICON.x + '</button></div>' +
            '<div class="wtsl-cush-bd"><p class="wtsl-cush-lead" id="wtsl_cush_lead">Unload the completion cushion (brine, water or a light oil) before the formation flows. ' +
            'The tubing column sets the wellhead pressure, the bean can limit the liquid rate, then comes gas breakthrough and the cushion tail. ' +
            'With V-101 in the cushion goes through the separator; with V-101 out it goes to the destination set on the page. The values are kept on this device.</p>' +
            '<p class="wtsl-cush-units" id="wtsl_cush_units" hidden>The scenario inputs are in field units (bbl, bbl/d, ft); the status line and the HUD follow the unit system.</p>' +
            '<div class="wtsl-cush-f">' + f.join('') + '</div>' +
            '<div class="wtsl-cush-st" id="wtsl_cush_status" role="status" aria-live="polite"></div><div class="wtsl-cush-warn" id="wtsl_cush_warn"></div></div>' +
            '<div class="wtsl-cush-ft"><button type="button" data-wts-ui class="wtsl-b" id="wtsl_cush_stop" data-act="cush-stop">Stop</button>' +
            '<button type="button" data-wts-ui class="wtsl-b pri" id="wtsl_cush_start" data-act="cush-start">Start</button></div></div>';
        vizEl.appendChild(ov);
        E.cush = ov; E.cushOpener = opener || null; ov.__sig = '';
        // listeners on the dialog itself (removed with it)
        ov.addEventListener('change', function (ev) { if (ev && ev.target && /^wtsl_cush_/.test(ev.target.id || '')) cushSave(false); });
        ov.addEventListener('cancel', function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); closeCushion(); });
        ov.addEventListener('click', function (ev) { if (ev && ev.target === ov) closeCushion(); });   // a click on the backdrop
        ov.addEventListener('keydown', function (ev) { if (ev && (ev.key === 'Escape' || ev.key === 'Esc')) { if (ev.preventDefault) ev.preventDefault(); if (ev.stopPropagation) ev.stopPropagation(); closeCushion(); } });
        var modal = false;
        if (typeof ov.showModal === 'function') { try { ov.showModal(); modal = true; } catch (e) { modal = false; } }
        if (!modal) ov.setAttribute('open', '');
        E.cushModal = modal;
        renderCushion(state(), true);
        var first = q('#' + cushFieldId('V'), ov); if (first && typeof first.focus === 'function') { try { first.focus(); } catch (e) {} }
        track('wts_cushion_form', {});
        return ov;
    }
    function closeCushion() {
        var ov = E.cush, op = E.cushOpener;
        E.cush = null; E.cushOpener = null;
        if (!ov) return false;
        if (E.cushModal && ov.open && typeof ov.close === 'function') { try { ov.close(); } catch (e) {} }
        if (ov.parentNode) ov.parentNode.removeChild(ov);
        // focus goes back to the opener (the Scenarios button or the overflow anchor); if it is gone, to the toolbar Scenarios button
        if (!op || op.isConnected === false) op = q('[data-act="scen"]', vizEl);
        if (op && op.isConnected !== false && typeof op.focus === 'function') { try { op.focus(); } catch (e) {} }
        return true;
    }
    // read the form (sanitised by cushionPrefs: clamped to WTS_sim.DEFAULTS.cushion.lim, unknown tubing → 3-1/2″), write the
    // sanitised values back into the form, keep them in the device prefs
    function cushSave(reflect) {
        var ov = E.cush, raw = {};
        if (!ov) return cushionPrefs(prefs.cushion);
        CUSH_FIELDS.forEach(function (x) { var el = q('#' + cushFieldId(x[0]), ov); var v = el ? parseFloat(el.value) : NaN; if (isNum(v)) raw[x[0]] = v; });
        var sel = q('#wtsl_cush_tbg', ov); if (sel) raw.tbg = sel.value;
        var c = cushionPrefs(raw);
        // review round: say which values were changed to fit the scenario's ranges (shown under the form on Start)
        var lim = cushionDefs().lim;
        E.cushNotes = [];
        CUSH_FIELDS.forEach(function (x) {
            var el = q('#' + cushFieldId(x[0]), ov), txt = el ? String(el.value).trim() : '', v = parseFloat(txt), m = /^(.*?) \((.*)\)$/.exec(x[1]), L = lim[x[0]] || [x[2], x[3]];
            if (txt !== '' && (!isNum(v) || Math.abs(v - c[x[0]]) > 1e-9))
                E.cushNotes.push((m ? m[1] : x[1]) + ' set to ' + c[x[0]] + (m ? ' ' + m[2] : '') + ' (range ' + L[0] + '–' + L[1] + ')');
        });
        prefs.cushion = c; writePrefs(prefs);
        if (reflect !== false) {
            CUSH_FIELDS.forEach(function (x) { var el = q('#' + cushFieldId(x[0]), ov); if (el && parseFloat(el.value) !== c[x[0]]) el.value = String(c[x[0]]); });
            if (sel && sel.value !== c.tbg) sel.value = c.tbg;
        }
        return c;
    }
    function cushText(st) {
        var c = cushOf(st);
        if (!c || c.phase === 'off') return '';
        return 'Cushion: ' + (CUSH_PHASE_TXT[c.phase] || c.phase) + ' · recovered ' + fmtParts(c.recovered_bbl, 'volume', 1).v + ' / ' + fmtU(c.V_bbl, 'volume', 1) +
            ' · ' + fmtU(c.q_bpd, 'liquidRate');
    }
    function renderCushion(st, force) {
        var ov = E.cush; if (!ov) return;
        var c = cushOf(st), on = !!(c && c.on), has = !!(_sim && typeof _sim.startCushion === 'function');
        var dest = rigOut(st, 'separator') ? 'Well stream to the ' + destTxt(st) + ' (V-101 out)' : 'Through V-101 (separator in)';
        var es = esdState(st), why = !has ? 'Not available in this simulator version' : es !== 'open' ? 'Reset the ESD first' : on ? 'A cushion unload is running' : '';
        var stat = (c && c.phase !== 'off' ? cushText(st) + (isNum(c.WHPtgt_psig) && c.WHPtgt_psig > 0 && on ? ' · WHP target ' + fmtU(c.WHPtgt_psig, 'pressureG') : '') + ' · ' : '') + dest;
        var sig = stat + '|' + why + '|' + on + '|' + unitsSys();
        if (!force && ov.__sig === sig) return;
        ov.__sig = sig;
        setText(q('#wtsl_cush_status', ov), stat);
        show(q('#wtsl_cush_units', ov), unitsSys() === 'metric');     // like #prism_units_note: the form stays in field units
        var bs = q('#wtsl_cush_start', ov), bx = q('#wtsl_cush_stop', ov);
        if (bs) { bs.disabled = !!why; bs.setAttribute('title', why || 'Start the cushion unload with these values'); }
        if (bx) { bx.disabled = !on; bx.setAttribute('title', on ? 'Stop the cushion unload' : 'No cushion unload running'); }
    }
    function startCush() {
        if (!_sim || typeof _sim.startCushion !== 'function') { toast('Cushion unload is not available in this simulator version', 'bad'); return null; }
        var c = cushSave(true), r = null;
        try { r = _sim.startCushion(cushionOpts(c)); } catch (e) { r = { ok: false, msg: String(e && e.message || e) }; }
        r = r || { ok: false, msg: '' };
        var w = E.cush ? q('#wtsl_cush_warn', E.cush) : null, notes = (E.cushNotes || []).join(' · ');
        setText(w, (notes ? notes + (r.ok && !r.warn ? '' : ' · ') : '') + (r.ok ? String(r.warn || '') : String(r.msg || 'Cushion unload refused')));
        if (r.ok) toast(String(r.msg || 'Cushion unload started') + (r.warn ? ' — ' + r.warn : ''), r.warn ? 'bad' : 'ok');
        else toast('Cushion unload: ' + String(r.msg || 'refused'), 'bad');
        track('wts_cushion', {});   // no payload (analytics allow list)
        poke(); renderCushion(state(), true);
        return r;
    }
    function stopCush() {
        if (!_sim || typeof _sim.stopCushion !== 'function') return false;
        var ok = false;
        try { ok = !!_sim.stopCushion(); } catch (e) { ok = false; }
        if (ok) toast('Cushion unload stopped');
        setText(E.cush ? q('#wtsl_cush_warn', E.cush) : null, '');
        poke(); renderCushion(state(), true);
        return ok;
    }
    function vinHead(t) {
        return '<h4><span>' + t + '</span><button type="button" data-wts-ui class="wtsl-b ic" data-act="vin-close" aria-label="Close" title="Close">' + ICON.x + '</button></h4>';
    }
    function renderVin(st) {
        if (!E.vin || !vinEq || !st) return;
        var eq = vinEq, sig2;
        if (eq === 'desander' || eq === 'surge2') {
            if (!rigIn(st, eq)) { closeVin(); return; }               // left the rig-up while the inset was open
            var d = st.desander || {}, u = st.surge2 || {};
            sig2 = eq === 'desander' ? dsActSig(st) + pctStr(d.sand && d.sand.acc_frac) + fmtU(d.dP_psi, 'pressure', 1) + unitsSys()
                : u2ActSig(st) + pctStr(u.frac) + pctStr(u.share) + xfer2Short(st) + (u2Dual(st) ? pctStr(u.comps[0].frac) + pctStr(u.comps[1].frac) : '');
            if (E.vin.__sig === sig2) return;
            E.vin.__sig = sig2;
            E.vin.innerHTML = eq === 'desander'
                ? vinHead('DS-101 desander · sand dump') +
                    '<div class="wtsl-actr"><span class="wtsl-hl">Accumulator</span><span class="val">' + pctStr(d.sand && d.sand.acc_frac) + ' · ' + esc(fmtU(d.sand && d.sand.acc_lb, 'mass', 0)) +
                    ' · ΔP ' + esc(fmtU(d.dP_psi, 'pressure', 1)) + (dumpBusy(d) ? ' · ' + esc(DUMP_TXT[d.dump.phase] || d.dump.phase) : '') + '</span></div>' +
                    dsActions(st, true) +
                    '<div class="wtsl-actr"><button type="button" data-wts-ui class="wtsl-b" data-act="focus" data-v="desander">Details ›</button></div>'
                : vinHead(u2Dual(st) ? 'T-202 surge tank · inlets, suction &amp; route' : 'T-202 surge tank · inlet &amp; route') +
                    '<div class="wtsl-actr"><span class="wtsl-hl">Level</span><span class="val">' + (u2Dual(st) ? 'A ' + pctStr(u.comps[0].frac) + ' · B ' + pctStr(u.comps[1].frac) : pctStr(u.frac)) + ' · share ' + pctStr(u.share) + ' · LCV-202 ' + esc(xfer2Short(st)) + '</span></div>' +
                    u2Actions(st, true) +
                    '<div class="wtsl-actr"><button type="button" data-wts-ui class="wtsl-b" data-act="focus" data-v="surge2">Details ›</button></div>';
            return;
        }
        var su = st.surge || {}, g = st.gauge || {}, C = (eq === 'surge' ? su.comps : g.tanks) || [];
        if (C.length < 2) return;
        var sig = eq + lineupSig(C[0], C[1], eq === 'surge' ? su.auto : g.auto) + (eq === 'surge' ? su.suction : '') + pumpSig(st) + Math.round(num(C[0].frac, 0) * 100) + '/' + Math.round(num(C[1].frac, 0) * 100);
        if (E.vin.__sig === sig) return;
        E.vin.__sig = sig;
        E.vin.innerHTML = '<h4><span>' + (eq === 'surge' ? 'T-201 surge tank · inlet &amp; suction' : 'T-301 gauge tank · inlet valves') + '</span>' +
            '<button type="button" data-wts-ui class="wtsl-b ic" data-act="vin-close" aria-label="Close" title="Close">' + ICON.x + '</button></h4>' +
            '<div class="wtsl-actr"><span class="wtsl-hl">Level</span><span class="val">A ' + pctStr(C[0].frac) + ' · B ' + pctStr(C[1].frac) + '</span></div>' +
            '<div class="wtsl-actr"><span class="wtsl-hl">Inlet</span>' + valveBtns(eq, C[0], C[1]) + '</div>' +
            (eq === 'surge' ? suctionRow(su.suction) : '') + pumpResetRow(st) +
            '<div class="wtsl-actr"><button type="button" data-wts-ui class="wtsl-b" data-act="focus" data-v="' + eq + '">Details ›</button></div>';
    }
    function hit2d(ev) {
        var L = G.WTS_DIAG_LAYOUT, cv = E.cv;
        if (!L || !cv) return null;
        var r = cv.getBoundingClientRect();
        if (!r.width || !r.height) return null;
        var x = (ev.clientX - r.left) / r.width * L.W, y = (ev.clientY - r.top) / r.height * L.H;
        var zs = zones2d(L);
        for (var i = zs.length - 1; i >= 0; i--) { var Z = zs[i]; if (x >= Z.x && x <= Z.x + Z.w && y >= Z.y && y <= Z.y + Z.h) return Z.id; }
        return null;
    }

    // ── menus, confirms, popovers ────────────────────────────────────
    function closeMenu() {
        if (!menu) return;
        if (menu.el && menu.el.parentNode) menu.el.parentNode.removeChild(menu.el);
        if (menu.anchor) menu.anchor.setAttribute('aria-expanded', 'false');
        menu = null;
        if (vizEl && vizEl.removeAttribute) vizEl.removeAttribute('data-menu');
    }
    function placeAt(el, anchor) {
        var vr = vizEl.getBoundingClientRect(), ar = anchor ? anchor.getBoundingClientRect() : { left: vr.left + 10, bottom: vr.top + 50, right: vr.left + 10 };
        el.style.visibility = 'hidden'; el.style.left = '0px'; el.style.top = '0px';
        vizEl.appendChild(el);
        var w = el.offsetWidth, h = el.offsetHeight;
        var left = clamp(ar.left - vr.left, 8, Math.max(8, vr.width - w - 8));
        // v3.3.4 review: a menu taller than the space below its anchor stays below it with max-height = the space left (it
        // scrolls), so it never covers its own toolbar button; it opens above only when there is clearly more room there
        var below = ar.bottom - vr.top + 6, room = vr.height - below - 8;
        var roomUp = ar.top != null ? ar.top - vr.top - 6 - 8 : -1;
        var top = below;
        if (h > room) {
            if (room >= Math.min(h, 160) || room >= roomUp) el.style.maxHeight = Math.max(80, room) + 'px';
            else { if (h > roomUp) el.style.maxHeight = Math.max(80, roomUp) + 'px'; top = Math.max(8, ar.top - vr.top - Math.min(h, roomUp) - 6); }
        }
        el.style.left = left + 'px'; el.style.top = top + 'px'; el.style.visibility = '';
        // the toast stack goes under an open menu (it is back on top when the menu closes): a toast never covers a menu row
        if (vizEl.setAttribute) vizEl.setAttribute('data-menu', '1');
    }
    function openMenu(anchor, items, key) {
        if (menu && menu.key === key) { closeMenu(); return; }
        closeMenu(); closePop();
        var el = mk('div', 'wtsl-menu rp-skip' + (key === 'rig' ? ' wtsl-menu--rig' : ''));
        el.setAttribute('role', 'menu'); el.setAttribute('data-wts-ui', '');
        if (anchor && anchor.getAttribute && anchor.getAttribute('aria-label')) el.setAttribute('aria-label', anchor.getAttribute('aria-label'));
        el.innerHTML = el.__h = menuHtml(items);
        menu = { el: el, key: key, anchor: anchor };
        if (anchor) anchor.setAttribute('aria-expanded', 'true');
        placeAt(el, anchor);
        var first = el.querySelector('button:not([disabled])');
        if (first && anchor && document.activeElement === anchor) first.focus();
    }
    function menuHtml(items) {
        return items.map(function (it) {
            if (it.h) return '<div class="wtsl-mh">' + esc(it.h) + '</div>';
            if (it.rig) {
                // a Rig-up row: tag, name, status / reason, in/out switch (the same data-rig + aria-checked as the card's switch)
                var m = it.rig, t = m.it;
                return '<button type="button" data-wts-ui role="menuitemcheckbox" class="wtsl-mi wtsl-mrig' + (t.optional ? ' opt' : '') + (t.locked ? ' lck' : '') + '" data-act="rig" data-v="' + esc(t.key) + '"' +
                    ' data-rig="' + esc(t.key) + '" aria-checked="' + m.checked + '" title="' + esc(m.tip) + '"' + (m.dis ? ' disabled' : '') + '>' +
                    '<span class="tg">' + esc(t.tag) + '</span><span class="nm"><span>' + esc(t.name) + (t.optional ? ' <em>optional</em>' : '') + '</span>' +
                    '<small>' + esc(m.dis && m.why ? m.why : m.txt) + '</small></span><span class="wtsl-msw" aria-hidden="true"><i></i></span></button>';
            }
            return '<button type="button" data-wts-ui role="' + (it.check != null ? 'menuitemcheckbox' : 'menuitem') + '" class="wtsl-mi' + (it.danger ? ' dng' : '') + '" data-act="' + it.act + '"' +
                (it.v != null ? ' data-v="' + esc(it.v) + '"' : '') + (it.check != null ? ' aria-checked="' + (!!it.check) + '"' : '') + (it.disabled ? ' disabled' : '') + (it.tip ? ' title="' + esc(it.tip) + '"' : '') + '>' +
                '<span class="ck">' + (it.check ? ICON.check : '') + '</span><span>' + esc(it.label) + '</span>' + (it.key ? '<span class="k">' + esc(it.key) + '</span>' : '') + '</button>';
        }).join('');
    }
    // re-render an open Rig-up menu (or the overflow menu, which lists the rig-up too) in place, keeping the focused row
    function refreshMenu() {
        if (!menu || !menu.el || (menu.key !== 'rig' && menu.key !== 'more')) return;
        var fo = document.activeElement, had = !!(fo && menu.el.contains(fo)), fa = had ? fo.getAttribute('data-act') : null, fv = had ? fo.getAttribute('data-v') : null;
        var h = menuHtml(menuItems(menu.key, state()));
        if (menu.el.__h === h) return;
        menu.el.innerHTML = h; menu.el.__h = h;
        if (had) {
            var bs = Array.prototype.slice.call(menu.el.querySelectorAll('button'));
            var n = bs.filter(function (b) { return b.getAttribute('data-act') === fa && b.getAttribute('data-v') === fv && !b.disabled; })[0] || bs.filter(function (b) { return !b.disabled; })[0];
            if (n) n.focus();
        }
    }
    function rigMenuItems(st) {
        var M = rigModel(st), it = [];
        M.rows.forEach(function (m) {
            // final pass: the T-202 row says where the separator dumps go (the card row keeps its text: page report unchanged)
            if (m.it.key === 'surge2' && m.inRig && st && st.surge2) { var m2 = {}; for (var k in m) if (Object.prototype.hasOwnProperty.call(m, k)) m2[k] = m[k]; m2.txt = m.txt + ' · route ' + routeTxt(st.surge2.route); m = m2; }
            it.push({ rig: m });
        });
        var core = M.items.filter(function (x) { return !x.optional; });
        var full = !!(M.ru && M.ru.full && (!M.req || core.every(function (x) { return M.req[x.key] !== false; })));
        it.push({ act: 'rigall', label: 'Restore full rig-up', disabled: !_sim || full });
        return it;
    }
    function confirmBox(anchor, text, sub, yesLabel, onYes, key) {
        closeMenu(); closePop();
        var el = mk('div', 'wtsl-menu rp-skip');
        el.setAttribute('role', 'alertdialog'); el.setAttribute('data-wts-ui', '');
        el.innerHTML = '<div class="wtsl-conf"><p>' + esc(text) + '</p>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') +
            '<div class="row"><button type="button" data-wts-ui class="wtsl-b" data-act="menu-close">Cancel</button>' +
            '<button type="button" data-wts-ui class="wtsl-b pri" data-act="confirm-yes">' + esc(yesLabel) + '</button></div></div>';
        menu = { el: el, key: key || 'confirm', anchor: anchor, onYes: onYes };
        placeAt(el, anchor);
        var y = el.querySelector('[data-act=confirm-yes]'); if (y) y.focus();
    }
    function menuItems(kind, st) {
        var it = [];
        if (kind === 'reset') {
            it.push({ act: 'reset', v: 'steady', label: 'Reset to steady', key: 'R' }, { act: 'reset', v: 'empty', label: 'Start from empty' });
        } else if (kind === 'scen') {
            var f = (st && st.faults) || {};
            faultList().forEach(function (x) { it.push({ act: 'fault', v: x[0], label: faultMenuLabel(st, x), check: !!f[x[0]] }); });
            it.push(cushItem(st));                                     // v1.5.0: after the existing entries (Q17)
        } else if (kind === 'rig') {
            it.push({ h: 'Rig-up · optional items are out by default' });
            it = it.concat(rigMenuItems(st));
        } else if (kind === 'view') {
            it = viewItems(true);
        } else if (kind === 'labels') {
            named(LABEL_MODES, capsNow().labels).forEach(function (o) { it.push({ act: 'labelset', v: o[0], label: o[1], check: prefs.labels === o[0] }); });
        } else if (kind === 'colour') {
            named(OVERLAYS, capsNow().overlays).forEach(function (o) { it.push({ act: 'overlay', v: o[0], label: o[1], check: prefs.overlay === o[0] }); });
        } else if (kind === 'quality') {
            named(QUALS, capsNow().quality).forEach(function (o) { it.push({ act: 'quality', v: o[0], label: o[1], check: prefs.quality === o[0] }); });
        } else if (kind === 'more') {
            it.push({ h: 'Test' }, { act: 'reset', v: 'steady', label: 'Reset to steady' }, { act: 'reset', v: 'empty', label: 'Start from empty' });
            it.push({ h: 'Scenarios' });
            var f2 = (st && st.faults) || {};
            faultList().forEach(function (x) { it.push({ act: 'fault', v: x[0], label: faultMenuLabel(st, x), check: !!f2[x[0]] }); });
            it.push(cushItem(st));
            it.push({ h: 'Rig-up' });
            it = it.concat(rigMenuItems(st));
            var c = capsNow(), vi = viewItems(false);
            if (vi.length) it = it.concat(vi[0].h ? [] : [{ h: 'View' }], vi);
            if (c.overlays.length > 1) it = it.concat([{ h: 'Colour' }], menuItems('colour', st));
            if (c.labels.length > 1) it = it.concat([{ h: 'Labels' }], menuItems('labels', st));
            var ky = keyNow(), tNo = flat2() && !room2d;                        // no room for the strip, as on the toolbar button (a phone has no Max button in 2D; upright it fits)
            it.push({ h: 'Display' }, { act: 'legend', label: 'Legend', check: ky.on, disabled: ky.fixed, tip: ky.fixed ? KEY_FIXED : '' }, { act: 'trends', label: 'Trends' + (tNo ? ' (no room here)' : ''), check: !!(flat2() ? prefs.trends2d && room2d : prefs.trends), disabled: tNo, tip: tNo ? NO_ROOM : '' },
                { act: 'dvl', label: 'Design vs live' });
            if (c.quality.length > 1) it = it.concat([{ h: 'Quality' }], menuItems('quality', st));
            it.push({ h: 'Help' }, { act: 'keys', label: 'Keyboard shortcuts', key: '?' });
        }
        return it;
    }
    // the View menu: the views of the picture, zoom, its own switches, and the choice of the picture
    function viewItems(keys) {
        var c = capsNow(), it = [], P = picList(mode), now = picId(mode);
        if (c === CAPS0 && !P.length && keys) c = CAPS3;              // nothing mounted and nothing to choose: the names as they are (the button is not shown)
        Array.prototype.forEach.call(c.views, function (v) { it.push({ act: 'view', v: v[0], label: v[1], key: keys ? v[2] : '' }); });
        if (c.orbit) it.push({ act: 'orbit', label: 'Auto-rotate', check: !!prefs.orbit, key: keys ? 'O' : '' });
        if (c.zoom) it.push({ act: 'zoom', v: '1.25', label: 'Zoom in', key: keys ? '+' : '' }, { act: 'zoom', v: '0.8', label: 'Zoom out', key: keys ? '−' : '' }, { act: 'fit', label: 'Fit the whole spread' });
        Array.prototype.forEach.call(c.options, function (o) { if (o[0] !== 'legend') it.push({ act: 'picopt', v: o[0], label: o[1], check: optOn(o) }); });      // the legend has its own button
        function rows(l, id) { l.forEach(function (p) { it.push({ act: 'picture', v: p.id, label: p.label, check: p.id === id }); }); }
        if (P.length) { it.push({ h: 'Picture' }); rows(P, now); }
        // 3D has given up and its button is off: its pictures stand here too, so that the other one can be tried
        var P3 = mode === '2d' && failed && canDo3d() ? picList('3d') : [];
        if (P3.length) { it.push({ h: 'Picture in 3D' }); rows(P3, picId('3d')); }
        return it;
    }
    function cushItem(st) { var c = cushOf(st); return { act: 'cush-open', label: CUSH_SCEN, check: !!(c && c.on) }; }
    function closePop() { if (E.pop && E.pop.parentNode) E.pop.parentNode.removeChild(E.pop); E.pop = null; popGroup = null; }
    function openPop(group, anchor) {
        if (popGroup === group) { closePop(); return; }
        // 4.8: the Design vs live button sits inside the pop it replaces — anchor the new pop where the old one was
        var inPop = !!(E.pop && anchor && E.pop.contains && E.pop.contains(anchor)), oldR = inPop ? E.pop.getBoundingClientRect() : null;
        closeMenu(); closePop();
        if (group === 'alarm') { toggleDrawer(true); return; }
        var el = mk('div', 'wtsl-pop rp-skip'); el.setAttribute('data-wts-ui', '');
        E.pop = el; popGroup = group;
        updatePop(state());
        var vr = vizEl.getBoundingClientRect(), ar = oldR ? { left: oldR.left, top: oldR.bottom } : anchor.getBoundingClientRect();
        el.style.visibility = 'hidden'; vizEl.appendChild(el);
        var w = el.offsetWidth, h = el.offsetHeight;
        el.style.left = clamp(ar.left - vr.left, 8, Math.max(8, vr.width - w - 8)) + 'px';
        el.style.top = Math.max(8, ar.top - vr.top - h - 6) + 'px';
        el.style.visibility = '';
    }
    function updatePop(st) {
        if (!E.pop || !popGroup) return;
        var N = (st && st.nodes) || {}, R = (st && st.rates) || {}, C = (st && st.cum) || {}, su = (st && st.surge) || {}, sep = (st && st.sep) || {}, rows = [];
        if (popGroup === 'clock') {
            var hlc = st && st.health, lgc = speedLagOf(st);
            rows = [['Sim time', 'T+' + (st ? st.clock : '--')], ['Speed', '×' + (st ? st.speed : prefs.speed)],
                ['Achieved', hlc && isNum(hlc.achievedSpeed) ? '×' + Math.round(hlc.achievedSpeed) + (lgc ? ' (falling behind)' : '') : '—'],
                ['Sim time lost', hlc && isNum(hlc.droppedSimSec) && hlc.droppedSimSec > 0.5 ? fmtClockLocal(hlc.droppedSimSec) : '0'],
                ['State', E.h.state ? E.h.state.textContent : '']];
        }
        else if (popGroup === 'press') {
            rows = [['Wellhead', fmtU(N.wellhead && N.wellhead.P, 'pressureG')], ['Choke in', fmtU(N.choke && N.choke.Pin, 'pressureG')],
                ['Choke out', fmtU(N.choke && N.choke.P, 'pressureG')], ['Separator', fmtU(sep.P, 'pressureG')], ['Sep setpoint', fmtU(sep.SPeff, 'pressureG')],
                ['Surge tank', rigOut(st, 'surge') ? 'T-201 out of rig-up' : fmtU(su.P, 'pressureTank')], ['Flare header', fmtU(N.flare && N.flare.P, 'pressureG')]];
            var pd = rigIn(st, 'desander') && st.desander;
            if (pd) rows.splice(1, 0, ['DS-101 in → out', fmtParts(pd.Pin, 'pressureG').v + ' → ' + fmtU(pd.Pout, 'pressureG')]);
            var hk = ck2Active(st) && N.heaterChoke;                   // v1.5.0: CK-102 in line (between the chokes → H-101 inlet)
            if (hk) rows.splice(rows.map(function (r) { return r[0]; }).indexOf('Choke out') + 1, 0, ['CK-102 in → out', fmtParts(hk.Pin, 'pressureG').v + ' → ' + fmtU(hk.P, 'pressureG')]);
            if (bypLine(st)) rows.push(['Production line', fmtU(sepByOf(st).P_psig, 'pressureG')]);
            if (rigIn(st, 'surge2') && st.surge2) rows.splice(rows.length - 1, 0, ['Surge tank 2 (T-202)', fmtU(st.surge2.P, 'pressureTank')]);
        }
        else if (popGroup === 'rates' || popGroup === 'water') rows = [['Gas', fmtU(R.gas_mmscfd, 'gasRate')], ['Oil', fmtU(num(R.oilMeter_stbd, R.oil_stbd), 'oilRate')],
            ['Water', fmtU(num(R.waterMeter_bpd, R.water_bpd), 'liquidRate')], ['GOR', fmtU(R.separated === false ? null : isNum(R.gorTot_scf_stb) ? R.gorTot_scf_stb : R.gor_scf_stb, 'gor')], ['BS&W', fmtU(R.bsw_pct, 'percent', 1)],
            ['Cum oil', fmtU(C.oilIn_stb, 'oilVolume')], ['Cum water', fmtU(C.waterIn_bbl, 'volume')], ['Cum gas', fmtU(C.gasIn_mmscf, 'gasVolume')], ['Flared', fmtU(C.flare_mmscf, 'gasVolume')]];
        if ((popGroup === 'rates' || popGroup === 'water') && lpOn(st)) {   // release 4.1: the GOR split by name (FT-201 on the LP line)
            var gi = rows.map(function (r) { return r[0]; }).indexOf('GOR');
            rows.splice(gi, 1, ['GOR1 (separator)', gorTxt(gorOf(st, 1))], ['GOR2 (tank)', gorTxt(gorOf(st, 2))], ['Total GOR', gorTxt(gorOf(st, 'tot'))]);
        }
        if (popGroup === 'tanks') {
            var T = (st && st.gauge && st.gauge.tanks) || [];
            var u2s = rigIn(st, 'surge2') && st.surge2 ? st.surge2 : null, alone2 = !!u2s && rigOut(st, 'surge');   // 4.1 chain: T-202 takes the dumps
            rows = alone2 ? [['Surge tank', 'T-201 out of rig-up · dumps → T-202']]
                : [['Surge level', pctStr(su.frac)], ['T-201A · B', su.comps ? surgeRow(st, 0) + ' · ' + surgeRow(st, 1) : '—'], ['LCV-201 transfer', xferShort(st)]];
            rows.push([boostOn(st) ? 'P-201 (booster → export)' : 'P-201 (T-301 → export)', pumpShort(st)]);
            var nHead = rows.length;
            rows.push(['T-301A', gtRow(st, 0)], ['T-301B', gtRow(st, 1)], ['Shrinkage', fmtU(R.shrink_pct, 'percent', 1)]);
            if (!T.length) rows.length = nHead;
            if (u2s) rows.splice(alone2 ? 1 : 2, 0, ['T-202', pctStr(u2s.frac) + ' · ' + fmtU(u2s.P, 'pressureTank') + ' · ' +
                (u2Dual(st) ? surgeRoles(u2s.comps, u2s, st, 'surge2') : 'inlet ' + (u2s.inlet ? 'OPEN' : 'SHUT')) + ' · LCV-202 ' + xfer2Short(st)]);
            if (rigIn(st, 'desander') && st.desander) { var ds0 = st.desander.sand || {}; rows.push(['DS-101 sand', pctStr(ds0.acc_frac) + ' · ' + fmtU(ds0.acc_lb, 'mass', 0)]); }
        }
        if (popGroup === 'design') {
            var dv = designVsLive(st, _sim, designOf());
            setHTML(E.pop, '<div class="wtsl-sh">Design vs live &middot; ' + esc(dv ? dv.basis : '—') + '</div>' + (dv ? '<table class="wtsl-bt wtsl-dvl"><tr><th></th><th>Design</th><th>Live</th><th>&Delta;</th></tr>' +
                dv.rows.map(function (r) { return '<tr><td>' + esc(r.label) + '</td><td>' + esc(fmtU(r.design, r.cat)) + '</td><td>' + esc(fmtU(r.live, r.cat)) + '</td><td>' + esc(r.dTxt) + '</td></tr>'; }).join('') +
                '</table><div class="wtsl-dvl-n">Live: pressures = the mean of the last 5 min of sim time, separator T now, rates = the separator meters (smoothed). Design: the steady calculation of this rig-up.</div>' : ''));
            return;
        }
        if (popGroup === 'rates' || popGroup === 'press') rows.push(['', '']);
        setHTML(E.pop, rows.map(function (r) { return r[0] === '' ? '<div class="r"><button type="button" data-wts-ui class="wtsl-b" data-act="tile" data-v="design">Design vs live &#9656;</button></div>' :
            '<div class="r"><span>' + esc(r[0]) + '</span><span>' + esc(r[1]) + '</span></div>'; }).join(''));
    }
    function showKeys(onOff) {
        keysOpen = onOff == null ? !keysOpen : !!onOff;
        if (keysOpen) {
            var c = hNow() ? capsNow() : CAPS3;
            var K = [['Space', 'Play / pause'], ['[  ]', 'Speed down / up'], ['R', 'Reset test'], ['E', 'Trip ESD'], ['1 – 5', 'Camera views'], ['0 / H', 'Overview'],
                ['V', 'Toggle 3D / 2D'], ['L', 'Cycle labels'], ['O', 'Auto-rotate'], ['F', 'Maximise'], ['A', 'Acknowledge all'], ['Esc', 'Close menu → card → Max'], ['?', 'This sheet']].filter(function (k) {
                return !(k[0] === 'L' && c.labels.length < 2) && !(k[0] === 'O' && !c.orbit);
            });
            if (c.zoom) K.splice(6, 0, ['+  −', 'Zoom in / out']);
            E.keys.innerHTML = '<h4>Keyboard shortcuts</h4>' + K.map(function (k) { return '<div class="kr"><span>' + esc(k[1]) + '</span><kbd>' + esc(k[0]) + '</kbd></div>'; }).join('') +
                '<div style="text-align:right;margin-top:8px"><button type="button" data-wts-ui class="wtsl-b" data-act="keys">Done</button></div>';
        }
        show(E.keys, keysOpen);
    }

    // ── actions ──────────────────────────────────────────────────────
    function askTrip(anchor) {
        if (!_sim) return;
        var st = state();
        if (st && st.esd && st.esd.tripped) return;
        confirmBox(anchor || E.esd, 'Trip ESD?', 'Closes SDV-101 and shuts in the well.', 'Trip', function () {
            try { _sim.tripESD('manual'); } catch (e) {}
            track('wts_esd', { action: 'trip' }); poke(); updateAll(state());
        }, 'esd');
    }
    function doResetESD() {
        if (!_sim) return;
        var r = null;
        try { r = _sim.resetESD(); } catch (e) {}
        if (r && !r.ok) toast('Cannot reset — active: ' + (r.blocking || []).map(tagOfAlarmId).join(', '), 'bad');
        else track('wts_esd', { action: 'reset' });
        poke(); updateAll(state());
    }
    function askReset(m, anchor) {
        if (!_sim) return;
        var go = function () { _alarmMap = {}; try { _sim.reset(m); } catch (e) {} poke(); updateAll(state()); };
        var st = state();
        if (st && st.t > 60) confirmBox(anchor || q('[data-act=resetmenu]', E.tb), 'Reset test?', 'Clears clock, totals and tank levels.', 'Reset', go, 'reset-confirm');
        else { closeMenu(); go(); }
    }
    function setSpeed(x) {
        if (!_sim || SPEEDS.indexOf(x) < 0) return;
        try { _sim.setSpeed(x); _sim.logEvent('Speed ×' + x, 'SIM'); } catch (e) {}
        prefs.speed = x; writePrefs(prefs);
        track('wts_sim_speed', { speed: x });
        poke(); updateToolbar(state());
    }
    function cycleSpeed(dir) {
        var st = state(), cur = st ? st.speed : prefs.speed, i = SPEEDS.indexOf(cur);
        if (i < 0) i = 1;
        i = dir < 0 ? Math.max(0, i - 1) : dir > 0 && dir !== 2 ? Math.min(SPEEDS.length - 1, i + 1) : (i + 1) % SPEEDS.length;
        setSpeed(SPEEDS[i]);
    }
    function togglePlay() {
        if (!_sim) return;
        try { if (_sim.isRunning()) _sim.pause(); else _sim.play(); } catch (e) {}
        if (_sim.isRunning()) { each([h3], function (h) { h.setPaused(mode !== '3d'); }); each([h2], function (h) { h.setPaused(mode !== '2d'); }); }
        poke(); updateAll(state());
    }
    function setLabels(m) {
        prefs.labels = m; writePrefs(prefs);
        both(function (h) { h.setLabels(m); });
        updateToolbar(state());
    }
    function cycleLabels() {
        var L = named(LABEL_MODES, capsNow().labels), i = 0;
        if (L.length < 2) return;
        for (var k = 0; k < L.length; k++) if (L[k][0] === prefs.labels) i = k;
        setLabels(L[(i + 1) % L.length][0]);
    }
    function view(name) {
        var h = hNow();
        if (!h) return;
        each([h], function (x) { x.view(name); });
        if (mode === '3d') track('wts_camera_view', { view: name });
    }
    // the keys 0 to 5 as the picture names them; H = its first view
    function viewKey(k) {
        var v = capsNow().views, i;
        for (i = 0; i < v.length; i++) if (k === 'h' ? i === 0 : v[i][2] === k) { view(v[i][0]); return; }
    }
    function zoom(f) { each([hNow()], function (h) { h.zoomBy(f); }); }
    function setPicOpt(name, want) {
        var op = capsNow().options.filter(function (x) { return x[0] === name; })[0]; if (!op) return;
        var on = want === undefined ? !optOn(op) : want, o = prefs.picOpt || {};
        o[name] = on; prefs.picOpt = o; writePrefs(prefs);
        both(function (h) { h.setOption(name, on); });
        E.legend.__sig = '';
    }
    // another picture behind a button: the old one ends, the new one is mounted in its place. Only this stores a picture; the row of the one that
    // stands there anyway stores nothing, so who never picked another one goes on with the standard of each release
    function choosePicture(id) {
        var V = door(), d = V && V.def(id); if (!d) return;
        var kind = d.kind, d3 = kind === '3d', was = picId(kind), gaveUp = d3 && failed;
        if (id === was && id === pickPic(kind, prefs) && !gaveUp) return;
        prefs['pic' + kind] = id; writePrefs(prefs);
        forced[kind] = ''; if (!d3) failed2 = false;
        hideNotice();
        if (picId(kind) !== was || gaveUp) {
            var dead = d3 ? h3 : h2;
            if (d3) { h3 = null; mountTok++; loading = false; hideLoading(true); supported3d = null; failed = false; fails = []; }
            else { h2 = null; mountTok2++; loading2 = false; }
            each([dead], function (h) { h.dispose(); });
            E.legend.__sig = '';
            setMode(kind, kind === mode ? 'picture' : 'user');
        }
        updateToolbar(state());
    }
    // go to an item; an item that is not in the spread is named (its card still opens and says the same)
    function focusOn(id) {
        var h = hNow(), r;
        if (!h) return;
        try { r = h.focus(id); } catch (e) { return; }
        if (r === false && (eqOut(state(), id) || id === 'lp')) toast(outTxt(id), 'bad');
    }
    function toggleOrbit() {
        prefs.orbit = !prefs.orbit; writePrefs(prefs);
        both(function (h) { h.setAutoOrbit(prefs.orbit); });
    }
    function toggleMax(v) {
        isMax = v == null ? !isMax : !!v;
        vizEl.classList.toggle('is-max', isMax);
        if (document.body) document.body.classList.toggle('wtsl-max', isMax);
        both(function (h) { h.setInteraction({ max: isMax }); h.resize(); });
        later(function () { onResize(); both(function (h) { h.resize(); }); }, 30);
        updateToolbar(state());
    }
    function setBool(k) {
        if (k === 'trends' && flat2()) { prefs.trends2d = !prefs.trends2d; writePrefs(prefs); layout2dTrends(); updateToolbar(state()); return; }
        if (k === 'legend' && ownKey()) { var ky = keyNow(); if (!ky.fixed) setPicOpt('legend', !ky.on); updateToolbar(state()); return; }
        prefs[k] = !prefs[k]; writePrefs(prefs);
        if (k === 'legend') { syncKey(); layout2dTrends(); }
        if (k === 'trends') { show(E.trends, prefs.trends); if (prefs.trends) drawTrends(state()); pushInsets(); }
        updateToolbar(state());
    }
    function doAct(act, el, ev) {
        var v = el && el.getAttribute('data-v');
        var st = state();
        switch (act) {
            case 'mode3d': setMode('3d', 'user'); break;
            case 'mode2d': setMode('2d', 'user'); break;
            case 'use2d': closeToast(el); setMode('2d', loading ? 'cancel' : 'user'); break;
            case 'play': togglePlay(); break;
            case 'speed': setSpeed(+v); break;
            case 'speedcycle': cycleSpeed(2); break;
            case 'resetmenu': openMenu(el, menuItems('reset', st), 'reset'); break;
            case 'reset': askReset(v, menu && menu.anchor); break;
            case 'esd': if (esdState(st) === 'open') askTrip(el); else doResetESD(); break;
            case 'card-trip': askTrip(el); break;
            case 'esd-reset': doResetESD(); break;
            case 'confirm-yes': { var f = menu && menu.onYes; closeMenu(); if (f) f(); break; }
            case 'menu-close': closeMenu(); break;
            case 'scen': openMenu(el, menuItems('scen', st), 'scen'); break;
            case 'fault': if (_sim && st) { var on = !(st.faults && st.faults[v]); try { _sim.setFault(v, on); } catch (e) {} track('wts_fault', { id: v, on: on });
                poke(); if (menu) { var anc = menu.anchor, key = menu.key; closeMenu(); openMenu(anc, menuItems(key, state()), key); } } break;
            case 'alarms': toggleDrawer(); break;
            case 'rigmenu': openMenu(el, menuItems('rig', st), 'rig'); break;
            case 'rig': rigToggle(el); break;           // the menu stays open: the row re-renders with the new state
            case 'rigall': fullRig(); break;
            case 'viewmenu': openMenu(el, menuItems('view', st), 'view'); break;
            case 'view': closeMenu(); view(v); break;
            case 'orbit': closeMenu(); toggleOrbit(); break;
            case 'zoom': zoom(+v || 1); break;          // the menu stays open: several steps in a row
            case 'fit': closeMenu(); each([hNow()], function (h) { h.fit(); }); break;
            case 'picopt': closeMenu(); setPicOpt(v); break;
            case 'picture': closeMenu(); choosePicture(v); break;
            case 'colour': openMenu(el, menuItems('colour', st), 'colour'); break;
            case 'overlay': closeMenu(); prefs.overlay = v; writePrefs(prefs); both(function (h) { h.setOverlay(v); }); E.legend.__sig = ''; break;
            case 'labels': openMenu(el, menuItems('labels', st), 'labels'); break;     // a menu like View / Colour; the L key cycles
            case 'labelset': closeMenu(); setLabels(v); break;
            case 'legend': closeMenu(); setBool('legend'); break;
            case 'trends': closeMenu(); setBool('trends'); break;
            case 'quality': if (el && el.classList.contains('wtsl-mi')) { closeMenu(); prefs.quality = v; writePrefs(prefs); both(function (h) { h.setQuality(v); }); }
                else openMenu(el, menuItems('quality', st), 'quality'); break;
            case 'max': closeMenu(); toggleMax(); break;
            case 'more': openMenu(el, menuItems('more', st), 'more'); break;
            case 'keys': closeMenu(); showKeys(); break;
            case 'retry': retry3d(); break;
            case 'notice-close': hideNotice(); break;
            case 'toast-close': closeToast(el); break;
            case 'toast-card': closeToast(el); if (v && EQ_IDS.indexOf(v) >= 0) { closeMenu(); closeVin(); focusOn(v); openCard(v); } break;
            case 'ack': if (ev) ev.stopPropagation(); ack([v]); break;
            case 'ackall': ackAll(); break;
            case 'dtab': drawerTab = v; renderDrawer(st, true); break;
            case 'drawer-close': toggleDrawer(false); break;
            case 'focus': if (v && EQ_IDS.indexOf(v) >= 0) { closeVin(); focusOn(v); openCard(v); } break;
            case 'card-close': closeCard(); break;
            case 'card-edit': editInputs(cardId); break;
            case 'bean': { var b = readHost('wts_bean'); if (isNum(b)) { var nb = clamp(b + (+v), 4, 128); setHostInput('wts_bean', nb, null, 'change'); toast('CK-101 adjustable bean ' + nb + '/64″' + SETTLE_TXT); } later(function () { renderCardActions(state()); }, 0); break; }
            case 'ckleg': setLeg(v); break;
            case 'beanFix': { var bx = readHost('wts_beanFix'); if (isNum(bx)) { var nx = clamp(bx + (+v), 4, 128); setHostInput('wts_beanFix', nx, null, 'change'); toast('CK-101 positive bean ' + nx + '/64″' + SETTLE_TXT); } later(function () { renderCardActions(state()); }, 0); break; }
            case 'bean2': { var b2 = readHost('wts_bean2'); if (isNum(b2) && rigIn(st, 'heaterChoke')) { setHostInput('wts_bean2', clamp(b2 + (+v), 4, 128), null, 'change'); } later(function () { renderCardActions(state()); }, 0); break; }
            case 'bypass': {
                if (rigOut(st, 'heater')) { toast('Heater bypass: H-101 is out of the rig-up — change it in the Rig-up card', 'bad'); break; }
                var bel = hostEl('wts_bypass'), bOn = !!(bel && bel.value === '1');
                var flipB = function () { var e2 = hostEl('wts_bypass'); if (e2) setHostInput('wts_bypass', e2.value === '1' ? '0' : '1', null, 'change'); renderCardActions(state()); };
                // v1.5.0: with CK-102 in line the heater bypass takes it out of line too — confirm first
                if (bel && !bOn && ck2Active(st)) confirmBox(el, 'Bypass H-101?', 'The well stream goes round the heater: CK-102 goes out of line with it.', 'Bypass', flipB, 'bypass');
                else flipB();
                break;
            }
            case 'cush-open': { var cAnc = (menu && menu.anchor) || null; closeMenu(); openCushion(cAnc || el); break; }   // the menu item goes with the menu: focus returns to its anchor
            case 'cush-start': startCush(); break;
            case 'cush-stop': stopCush(); break;
            case 'cush-close': closeCushion(); break;
            case 'sp': { var p = readHost('wts_Psep'); if (isNum(p)) setHostInput('wts_Psep', Math.max(5, p + (+v)), 'pressureG', 'change'); later(function () { renderCardActions(state()); }, 0); break; }
            case 'swap': if (_sim) { var ok = false; try { ok = _sim.switchGaugeTank(true); } catch (e) {} if (!ok) toast('Standby compartment not ready'); poke(); } break;
            // equipment comes from the EQV lookup: an unknown eq does nothing (never a T-301 valve for a T-202 click)
            case 'valve': { var vv = String(v || '').split(':'); toggleValve(vv[0], vv[1] === '1' ? 1 : 0); break; }
            case 'suction': setSuction(v); break;
            case 'xfer-reset': resetXfer(); break;
            case 'stroke': { var sv = String(v || '').split(':'); stepStroke(sv[0], +sv[1] || 0); break; }
            case 'interrupt': toggleInterrupt(); break;
            case 'vin-close': closeVin(); break;
            case 'auto': toggleAuto(v); break;
            case 'autosp': { var av = String(v || '').split(':'); stepAutoSp(av[0], +av[1] || 0); break; }
            // v3.3.1 DS-101 / T-202
            case 'ds-dump': askDump(el); break;
            case 'ds-resume': dsCmd('resume'); break;
            case 'ds-abort': dsCmd('abort'); break;
            case 'ds-bypass': toggleDsBypass(); break;
            case 'ds-auto': toggleDsAuto(); break;
            case 'ds-autosp': stepDsAutoSp(+v || 0); break;
            case 's2route': setRoute(v); break;
            case 'xfer2-reset': resetXfer2(); break;
            case 'tile': openPop(v, el); break;
            case 'dvl': closeMenu(); openPop('design', E.h.clock || el); break;   // 4.8 (More menu, small screens)
        }
    }
    function closeToast(el) { var t = el && el.closest && el.closest('.wtsl-toast'); if (t && t.parentNode) t.parentNode.removeChild(t); }
    // Only the page body scrolls: scrollIntoView also moved the whole app up on a phone (title and menu button out of the window).
    function scrollToCard(card) {
        var pg = card.closest('#pgBody'), sc = [document.scrollingElement, pg && pg.closest ? pg.closest('.main') : null];
        try {
            if (!pg) { card.scrollIntoView({ block: 'center' }); return; }
            sc.forEach(function (e) { if (e && e !== pg && e.scrollTop) e.scrollTop = 0; });
            var r = card.getBoundingClientRect(), p = pg.getBoundingClientRect(), y = Math.max(0, pg.scrollTop + r.top - p.top - Math.max(0, (pg.clientHeight - r.height) / 2));
            if (typeof pg.scrollTo === 'function') pg.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' }); else pg.scrollTop = y;
        } catch (e) { /* the card is lit all the same */ }
    }
    function editInputs(id) {
        var el = hostEl(INPUT_FOR[id] || 'wts_Pwh');
        var card = el && el.closest ? el.closest('.card') : null;
        if (!card) return;
        scrollToCard(card);
        var prev = card.style.boxShadow, prevB = card.style.borderColor;
        card.style.transition = 'box-shadow .2s, border-color .2s';
        card.style.boxShadow = '0 0 0 2px var(--accent,#f0883e)'; card.style.borderColor = 'var(--accent,#f0883e)';
        setTimeout(function () { card.style.boxShadow = prev; card.style.borderColor = prevB; }, 1200);
        if (isMax) toggleMax(false);
    }

    // ── input: clicks, keys, 2D picking, touch sheet ─────────────────
    function onClick(ev) {
        var t = ev.target;
        var el = t && t.closest ? t.closest('[data-act]') : null;
        if (el && vizEl.contains(el)) {
            if (el.disabled) return;
            doAct(el.getAttribute('data-act'), el, ev);
            return;
        }
        if (flat2() && E.cv && (t === E.cv)) {
            var vq = coarse2d() ? nearValve(ev) : null;
            if (vq) { if (VIN_EQ[vq]) openVin(vq); else openCard(vq); return; }   // phone / touch: ≥ 44 px target → zoomed inset (44 px buttons) or the card
            var id = hit2d(ev), vm2 = /^(valve|suction):(surge|surge2|gauge):([01])$/.exec(id || '');
            if (vm2) { if (vm2[1] === 'valve') toggleValve(vm2[2], +vm2[3]); else toggleSuction(+vm2[3], vm2[2]); }
            else if (id === 'dump:desander') doAct('ds-dump', null, ev);     // XV-103: the card's "Dump sand" (confirm first)
            else if (id === 'bypass:desander') openCard('desander');         // HV-104: the bypass line-up is set on the DS-101 card
            else if (id) openCard(id); else closeCard();
        }
    }
    function onDocPointerDown(ev) {
        var t = ev.target;
        if (menu && menu.el && !menu.el.contains(t) && !(menu.anchor && menu.anchor.contains(t))) closeMenu();
        if (E.pop && !E.pop.contains(t) && !(t.closest && (t.closest('.wtsl-tile') || t.closest('.wtsl-hgb')))) closePop();
    }
    function onKey(ev) {
        if (ctl.disposed || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
        var t = ev.target, tn = t && t.tagName;
        if (tn === 'INPUT' || tn === 'SELECT' || tn === 'TEXTAREA' || (t && t.isContentEditable)) return;
        var k = ev.key;
        if (cushOpen()) {                                           // v1.5.0: the cushion form takes the keys while it is open
            if (k === 'Escape' || k === 'Esc') { closeCushion(); ev.preventDefault(); return; }
            if (k === 'Tab' && !E.cushModal) {                      // no top layer: keep Tab inside the dialog
                var fs = Array.prototype.slice.call(E.cush.querySelectorAll('button,input,select')).filter(function (e) { return !e.disabled; });
                var ix = fs.indexOf(document.activeElement);
                if (fs.length && ev.shiftKey && ix <= 0) { fs[fs.length - 1].focus(); ev.preventDefault(); }
                else if (fs.length && !ev.shiftKey && (ix < 0 || ix === fs.length - 1)) { fs[0].focus(); ev.preventDefault(); }
            }
            return;
        }
        var inside = vizEl.contains(document.activeElement) || pointerInside || isMax;
        if (!inside) return;
        if (k === 'Escape') {
            if (keysOpen) showKeys(false);
            else if (menu) closeMenu();
            else if (E.pop) closePop();
            else if (E.vin) closeVin();
            else if (drawerOpen) toggleDrawer(false);
            else if (cardId) closeCard();
            else if (isMax) toggleMax(false);
            else return;
            ev.preventDefault(); return;
        }
        if ((k === 'Enter' || k === ' ') && t && t.classList && (t.classList.contains('wtsl-tile') || t.classList.contains('wtsl-hgb'))) { ev.preventDefault(); doAct('tile', t); return; }
        if (tn === 'BUTTON' && (k === ' ' || k === 'Enter')) return;
        if ((k === 'ArrowLeft' || k === 'ArrowRight') && t && E.tb.contains(t)) { roveToolbar(t, k === 'ArrowRight' ? 1 : -1); ev.preventDefault(); return; }
        if ((k === 'ArrowDown' || k === 'ArrowUp') && menu && menu.el.contains(t)) { roveMenu(t, k === 'ArrowDown' ? 1 : -1); ev.preventDefault(); return; }
        if (t && t.classList && t.classList.contains('wts3d-canvas') && /^(Arrow|\+|-|=)/.test(k)) return;   // 32 owns canvas keys
        var hit = true;
        switch (k) {
            case ' ': togglePlay(); break;
            case '[': cycleSpeed(-1); break;
            case ']': cycleSpeed(1); break;
            case 'r': case 'R': askReset('steady', q('[data-act=resetmenu]', E.tb)); break;
            case 'e': case 'E': askTrip(E.esd); break;
            case '0': case '1': case '2': case '3': case '4': case '5': viewKey(k); break;
            case 'h': case 'H': viewKey('h'); break;
            case '+': case '=': case '-': if (capsNow().zoom) zoom(k === '-' ? 0.8 : 1.25); else hit = false; break;
            case 'v': case 'V': setMode(mode === '3d' ? '2d' : '3d', 'user'); break;
            case 'l': case 'L': cycleLabels(); break;
            case 'o': case 'O': if (capsNow().orbit) toggleOrbit(); break;
            case 'f': case 'F': toggleMax(); break;
            case 'a': case 'A': ackAll(); break;
            case '?': showKeys(); break;
            default: hit = false;
        }
        if (hit) ev.preventDefault();
    }
    function roveToolbar(from, dir) {
        var bs = Array.prototype.filter.call(E.tb.querySelectorAll('button'), function (b) { return !b.disabled && b.offsetParent !== null; });
        var i = bs.indexOf(from);
        if (i < 0) return;
        var n = bs[(i + dir + bs.length) % bs.length]; if (n) n.focus();
    }
    function roveMenu(from, dir) {
        var bs = Array.prototype.filter.call(menu.el.querySelectorAll('button'), function (b) { return !b.disabled; });
        var i = bs.indexOf(from);
        var n = bs[(i + dir + bs.length) % bs.length]; if (n) n.focus();
    }
    function onCanvasMove(ev) {
        if (!flat2() || !E.cv) return;
        var id = hit2d(ev);
        E.cv.style.cursor = id ? 'pointer' : 'default';
    }
    var sheetY = null;
    function onCardPointerDown(ev) {
        if (bp !== 'sm') return;
        var t = ev.target;
        if (t.closest && (t.closest('.wtsl-grab') || t.closest('.wtsl-ch'))) sheetY = ev.clientY;
    }
    function onCardPointerUp(ev) {
        if (sheetY != null && ev.clientY - sheetY > 60) closeCard();
        sheetY = null;
    }

    // ── visibility / lifecycle ───────────────────────────────────────
    function onVisibility() {
        if (document.hidden) { stopLoop(); return; }
        bgStopped = false;
        startLoop();
        if (pendingRemount) remountSoon();
    }
    function onBackground() { bgStopped = true; stopLoop(); }
    // Native iOS shell only (ios-bridge.js fires these from Capacitor App.appStateChange; a browser
    // never does). WKWebView may not deliver visibilitychange/pageshow on an app resume, so the
    // foreground event is what restarts the loop, and iOS drops WebGL contexts of a backgrounded app:
    // a context loss while backgrounded or just after resuming is expected, not a graphics fault.
    var appFgAt = 0, appInBg = false;
    function onAppBackground() { appInBg = true; onBackground(); }
    function onAppForeground() { appInBg = false; appFgAt = nowMs(); onVisibility(); }
    function appLifecycleLoss() { return appInBg || (appFgAt > 0 && nowMs() - appFgAt < 10000); }
    function onPageShow() { bgStopped = false; if (!document.hidden) startLoop(); }
    function onUnits() {
        unitsOpt();
        both(function (h) { h.refreshUnits(); });
        if (E.alarm) E.alarm.__sig = '';
        if (E.legend) E.legend.__sig = '';
        drawerSig = '';
        if (cardId) openCard(cardId);
        poke(); updateAll(state());
    }
    function onPageChange() { if (!vizEl.isConnected) dispose(); }

    function dispose() {
        if (ctl.disposed) return;
        ctl.disposed = true;
        stopLoop();
        if (wd) { clearInterval(wd); wd = 0; }
        mountTok++; mountTok2++;
        listeners.forEach(function (l) { try { l[0].removeEventListener(l[1], l[2], l[3]); } catch (e) {} });
        listeners = [];
        timers.forEach(function (id) { clearTimeout(id); }); timers = [];
        if (E.ro) { try { E.ro.disconnect(); } catch (e) {} }
        if (E.io) { try { E.io.disconnect(); } catch (e) {} }
        if (E.mqR && E.mqRFn) { try { if (E.mqR.removeEventListener) E.mqR.removeEventListener('change', E.mqRFn); else E.mqR.removeListener(E.mqRFn); } catch (e) {} }
        var dead = [h3, h2]; h3 = h2 = null;
        each(dead, function (h) { h.dispose(); });
        unhookSim();
        closeMenu(); closePop(); closeCushion();
        if (isMax) { vizEl.classList.remove('is-max'); if (document.body) document.body.classList.remove('wtsl-max'); isMax = false; }
        publishSummary(state());
        if (_ctl === api) _ctl = null;
    }

    // ── init ─────────────────────────────────────────────────────────
    var api = {
        setMode: function (m) { if (m === '3d' || m === '2d') setMode(m, 'user'); },
        getMode: function () { return mode; },
        dispose: dispose,
        get disposed() { return ctl.disposed; },
        // Dev / QA hooks (not part of the contract; harmless in production).
        _debug: { state: state, handle: function () { return h3; }, handle2: function () { return h2; }, pic: picId, alarms: function () { return _alarmMap; }, openCard: openCard,
            closeCard: closeCard, prefs: function () { return prefs; }, loop: function () { return { raf: raf, wd: wd, lastTick: lastTick, now: nowMs(), mode: mode, h3: !!h3, loading: loading, onScreen: onScreen, disposed: ctl.disposed }; }, draw2d: function () { dirty2d = true; }, insets: computeInsets, hud: updateHud,
            // v3.3.1: the phone inset and the 3D / 2D action entry points (view tests)
            openVin: openVin, closeVin: closeVin, onAction: function (a) { if (a) handleAction(a); }, askDump: askDump,
            // v1.5.0: the Scenarios → Cushion unload form (view tests)
            openCushion: openCushion, closeCushion: closeCushion, startCush: startCush, stopCush: stopCush,
            // review round 2 (4.1): rig-up toast text, T-202 auto route / route refusals, drawer design warnings (view tests)
            rigMsgTxt: rigMsgTxt, toggleAuto: toggleAuto, setRoute: setRoute, designWarnings: designWarnings }
    };
    try {
        hookSession();
        injectCss();
        buildDom();
        bp = bpOf(vizEl.clientWidth || 1200);
        vizEl.setAttribute('data-bp', bp);
        try { if (G.matchMedia) { E.mqR = G.matchMedia('(prefers-reduced-motion: reduce)'); reduced = !!E.mqR.matches;
            E.mqRFn = function () { reduced = !!E.mqR.matches; both(function (h) { h.setReducedMotion(reduced); }); };
            if (E.mqR.addEventListener) E.mqR.addEventListener('change', E.mqRFn); else if (E.mqR.addListener) E.mqR.addListener(E.mqRFn); } } catch (e) {}
        // Sim: create or resync (D10)
        var flow = G.WTS_state && G.WTS_state.flow;
        if (!flowValid(flow) && G.WTS_lastCalc && flowValid(G.WTS_lastCalc.flow)) flow = G.WTS_lastCalc.flow;
        if (_sim) {
            hookSim();
            if (flowValid(flow) && flow !== _lastFlowObj) applyFlow(flow);
            else if (_resetPending && flowValid(flow)) applyFlow(flow);
            var s0 = _sim.getState();
            later(function () { toast('Resumed at T+' + (s0.clock || fmtClockLocal(s0.t))); }, 300);
        } else if (flowValid(flow)) createSim(flow);
        // v1.5.0 (docs/SIM-FOLLOWUP-PLAN.md §3.4, §4.5): the page's rig-dependent result rows follow the live rig-up (display only)
        if (_sim) hostResults(_sim.getState().rigup);
        // Listeners
        on(vizEl, 'click', onClick);
        on(vizEl, 'pointerenter', function () { pointerInside = true; });
        on(vizEl, 'pointerleave', function () { pointerInside = false; });
        if (E.cv) on(E.cv, 'pointermove', onCanvasMove);
        on(E.card, 'pointerdown', onCardPointerDown);
        on(E.card, 'pointerup', onCardPointerUp);
        on(document, 'pointerdown', onDocPointerDown, true);
        on(document, 'keydown', onKey);
        on(document, 'input', onEntryInput, true);
        on(document, 'change', onEntryDone, true);
        on(document, 'focusout', onEntryLeave, true);
        on(document, 'keydown', onEntryKey, true);
        on(document, 'wts:calc', onCalc);
        on(document, 'wts:unit-system-changed', onUnits);
        on(document, 'h2oil:pagechange', onPageChange);
        on(document, 'visibilitychange', onVisibility);
        on(document, 'app-backgrounded', onAppBackground);
        on(document, 'app-foregrounded', onAppForeground);
        on(G, 'pagehide', onBackground);
        on(G, 'pageshow', onPageShow);
        on(G, 'focus', function () { if (!document.hidden) { bgStopped = false; startLoop(); if (pendingRemount) remountSoon(); } });
        if (typeof G.ResizeObserver === 'function') { E.ro = new G.ResizeObserver(function () { if (!ctl.disposed && !E.roT) E.roT = later(function () { E.roT = 0; onResize(); }, 0); }); E.ro.observe(vizEl); E.ro.observe(E.tb); }
        else on(G, 'resize', onResize);
        if (typeof G.IntersectionObserver === 'function') {
            E.io = new G.IntersectionObserver(function (en) { for (var i = 0; i < en.length; i++) onScreen = en[i].isIntersecting; }, { threshold: 0.1 });
            E.io.observe(vizEl);
        }
        // Mode (prefs.mode || '3d') and loop
        mode = prefs.mode === '2d' ? '2d' : '3d';
        applyModeDom();
        if (mode === '3d') setMode('3d', 'init'); else show2d();
        onResize();
        updateAll(state());
        renderRig(state(), true);
        startWatchdog();
        if (!document.hidden) startLoop();
    } catch (err) {
        console.warn('[WTS] live mount failed', err);
        try { ctl.disposed = true; stopLoop(); if (wd) { clearInterval(wd); wd = 0; } listeners.forEach(function (l) { try { l[0].removeEventListener(l[1], l[2], l[3]); } catch (e) {} }); unhookSim(); } catch (e) {}
        revert();
        return null;
    }
    return api;
}

// ═══════════════════════════════════════════════════════════════════
// §F PUBLIC API
// ═══════════════════════════════════════════════════════════════════
function mount(vizEl, opts) {
    if (_ctl) { try { _ctl.dispose(); } catch (e) {} _ctl = null; }
    if (!vizEl || typeof document === 'undefined' || !G.WTS_sim || typeof G.WTS_sim.create !== 'function') return null;
    var c = null;
    try { c = createController(vizEl, opts || {}); } catch (e) { console.warn('[WTS] live mount failed', e); c = null; }
    _ctl = c;
    return c;
}

G.WTS_live = {
    version: VERSION,
    mount: mount,
    getSim: function () { return _sim; },
    // 6.3 the choice of the picture, one per kind for this page and Mini WellOS, kept on the device: the id to show; what can be chosen [{id, label, …}]; the user
    // picks one; the switches of the pictures he has set, and one of them set
    picture: function (kind) { return pickPic(kind === '2d' ? '2d' : '3d', readPrefs()); },
    pictures: function (kind) { return picList(kind === '2d' ? '2d' : '3d'); },
    pickPicture: function (id) { var V = door(), d = V && V.def(id), p = readPrefs(); if (d) { p['pic' + d.kind] = id; writePrefs(p); } },
    pictureOptions: function () { return readPrefs().picOpt || {}; },
    setPictureOption: function (name, on) { var p = readPrefs(), o = p.picOpt || {}; o[name] = on; p.picOpt = picOptions(o); writePrefs(p); },
    speedLagOf: speedLagOf, mfOf: mfOf, designVsLive: designVsLive,             // 4.8: speed lag and batch meter factor readers (HUD, T-301 card, summary)
    fmtU: fmtU,
    fmtParts: fmtParts,
    unitsConv: unitsConv,
    ftIn: ftIn,
    liveNodes: liveNodes,
    liveSegs: liveSegs,
    alarmReduce: alarmReduce,
    pillPick: pillPick,
    statusOf: statusOf,
    _internals: { ctl: function () { return _ctl; }, alarmCount: alarmCount, alarmText: alarmText, inputsDiff: inputsDiff, summaryOf: summaryOf, flowValid: flowValid,
        bpOf: bpOf, dpFor: dpFor, readPrefs: readPrefs, PREFS_KEY: PREFS_KEY, CSS: CSS, miniSnapshot: miniSnapshot,
        setHostInput: setHostInput, readHost: readHost, fmtClock: fmtClockLocal,
        RIG_KEY: RIG_KEY, readRig: readRig, writeRig: writeRig, rigItems: rigItems, rigOut: rigOut, xferShort: xferShort, pumpShort: pumpShort,
        // v3.3.1 foundation: optional rig-up items, equipment lookup, step numbers (WTS_sim.stepFor, STEP fallback)
        rigIn: rigIn, EQV: EQV, STEP: STEP, stepFor: stepFor, stepMap: stepMap, EQ_IDS: EQ_IDS, TAG: TAG, NAME: NAME, EQ_ABBR: EQ_ABBR,
        HOST_NM: HOST_NM, NODE_KEYS: NODE_KEYS, IMP: IMP, INPUT_FOR: INPUT_FOR, palCol: palCol,
        // v1.5.0 foundation (docs/SIM-FOLLOWUP-PLAN.md §3.4, §8.3)
        cushionPrefs: cushionPrefs, cushionCap: cushionCap, CUSH_TBG: CUSH_TBG, hostResults: hostResults, writePrefs: writePrefs,
        // release 4.1: T-202 twin (two compartments), prefs merge keys
        EQV_U2_SINGLE: EQV_U2_SINGLE, u2Dual: u2Dual, eqvOf: eqvOf, mergeKey: mergeKey, CTL_USER_WHAT: CTL_USER_WHAT, CTL_MERGE_KEYS: CTL_MERGE_KEYS,
        bypSurge: bypSurge, destTxt: destTxt, ventOn: ventOn, rigRoute: rigRoute, rigChain: rigChain,
        U2_IN_TXT: U2_IN_TXT, U2_IN_TXT1: U2_IN_TXT1, gorOf: gorOf, lpOn: lpOn, gorLine: gorLine, ALM_T: ALM_T, EQ_CAT: EQ_CAT,
        // review 4.1
        gorSub: gorSub, surgeDestTxt: surgeDestTxt, capWhy: capWhy, xferDest: xferDest, lpNowTxt: lpNowTxt, lpCutTxt: lpCutTxt, lpTurndownTxt: lpTurndownTxt, boostOn: boostOn, almShow: almShow, t2Alone: t2Alone,
        // test hooks: the current engine, and a recording stub for view tests (useSim(null) restores nothing — it clears)
        sim: function () { return _sim; },
        useSim: function (stub) { _sim = (stub && typeof stub === 'object') ? stub : null; return _sim; },
        _reset: function () { if (_ctl) { try { _ctl.dispose(); } catch (e) {} } _ctl = null; if (_sim) { try { _sim.dispose(); } catch (e) {} } _sim = null; _lastFlowObj = null; _resetPending = false; _alarmMap = {}; } }
};

})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var L = G.WTS_live;
    if (!L) return;
    var pass = 0, total = 0, fails = [];
    function t(name, fn) {
        total++;
        var ok = false;
        try { ok = fn() === true; } catch (e) { ok = false; fails.push(name + ' threw ' + (e && e.message)); }
        if (ok) pass++; else if (fails.indexOf(name) < 0) fails.push(name);
    }
    var savedU = G.WTS_units;
    try { delete G.WTS_units; } catch (e) { G.WTS_units = undefined; }
    // 1 fmtParts imperial fallback and NaN
    t('fmtParts imperial', function () {
        var a = L.fmtParts(150, 'pressureG');
        return a.v === '150' && a.u === 'psig' && L.fmtParts(NaN, 'pressureG').v === '—' && L.fmtParts(null, 'gasRate').v === '—';
    });
    // 2 ftIn
    t('ftIn', function () { return L.ftIn(12.375) === '12′ 4-½″' && L.ftIn(0) === '0′ 0″' && L.ftIn(1.0625) === '1′ ¾″'; });
    // 3 alarmReduce lifecycle
    t('alarmReduce', function () {
        var a = { id: 'PSH_SEP', tag: 'PAH-101', sev: 'alarm', eq: 'separator', msg: 'x', value: 170, limit: 165, since: 10 };
        var m1 = L.alarmReduce({}, [a], 12, null);
        if (!m1.PSH_SEP || m1.PSH_SEP.state !== 'UNACK' || !m1.PSH_SEP.active) return false;
        var m2 = L.alarmReduce(m1, [a], 13, ['PSH_SEP']);
        if (m2.PSH_SEP.state !== 'ACK') return false;
        var m3 = L.alarmReduce(m1, [], 14, null);                  // cleared while unacked → RTN
        if (!m3.PSH_SEP || m3.PSH_SEP.state !== 'RTN' || m3.PSH_SEP.active) return false;
        var m4 = L.alarmReduce(m3, [], 15, ['PSH_SEP']);           // ack RTN → removed
        if (m4.PSH_SEP) return false;
        var m5 = L.alarmReduce(m2, [], 16, null);                  // cleared after ack → removed
        if (m5.PSH_SEP) return false;
        var info = { id: 'ESD_MANUAL', tag: 'SDV-101', sev: 'info', eq: 'esd', msg: 'm', value: null, limit: null, since: 1 };
        var m6 = L.alarmReduce({}, [info], 1, null);
        return m6.ESD_MANUAL.state === 'ACK' && m1 !== m2 && m1.PSH_SEP.state === 'UNACK';   // prev never mutated
    });
    // 4 statusOf mapping and precedence
    t('statusOf', function () {
        var A = [{ id: 'a', eq: 'separator', sev: 'info' }, { id: 'b', eq: 'separator', sev: 'hyd' }, { id: 'c', eq: 'surge', sev: 'trip' },
            { id: 'd', eq: 'choke', sev: 'warn' }, { id: 'e', eq: 'choke', sev: 'hyd' }, { id: 'f', eq: 'flare', sev: 'info' }];
        return L.statusOf('surge', A) === 'alarm' && L.statusOf('flare', A) === 'evt' && L.statusOf('separator', A) === 'hyd' &&
            L.statusOf('choke', A) === 'warn' && L.statusOf('pump', A) === 'ok' && L.statusOf('x', []) === 'ok' &&
            L.statusOf('choke', A.concat([{ id: 'g', eq: 'choke', sev: 'alarm' }])) === 'alarm';
    });
    // 5 liveNodes / liveSegs on a sim state (or a local fixture)
    t('liveNodes/liveSegs', function () {
        var st = null, S = G.WTS_sim;
        if (S && typeof S.create === 'function' && S.SAMPLE_FLOW) { var sim = S.create(S.SAMPLE_FLOW, { seed: 3 }); sim.advance(30); st = sim.getState(); }
        else if (G.WTS_3d && G.WTS_3d._internals && typeof G.WTS_3d._internals.fakeSnapshot === 'function') st = G.WTS_3d._internals.fakeSnapshot(12.3);
        else st = L._internals.miniSnapshot();
        var n = L.liveNodes(st), s = L.liveSegs(st);
        // v1.5.0: 11 nodes (DS-101, T-202 and CK-102 appended; positional readers use the first 8), segments stay 6
        var names = ['Wellhead', 'SSV', 'Choke', 'Heater', 'Separator', 'Flare', 'Surge Tank', 'Atm Tank', 'Desander', 'Surge Tank 2', 'Heater Choke'];
        if (n.length !== 11 || s.length !== 6) return false;
        for (var i = 0; i < 11; i++) if (n[i].nm !== names[i] || !isFinite(n[i].P) || !isFinite(n[i].T)) return false;
        for (var j = 0; j < 6; j++) if (!isFinite(s[j].vel)) return false;
        var e = L.liveNodes(null);
        return e.length === 11 && isFinite(e[0].P) && typeof n[2].regime === 'string' && isFinite(n[2].Qmax) && isFinite(n[10].Pin);
    });
    // 6 mount contract
    t('mount(null)', function () { return typeof L.mount === 'function' && L.mount(null) === null; });
    // 7 pressureTank ATM
    t('pressureTank', function () {
        var a = L.fmtParts(0.3, 'pressureTank'), b = L.fmtParts(25, 'pressureTank');
        return a.v === 'ATM' && b.v === '25.0' && b.u === 'psig';
    });
    // 8 pillPick
    t('pillPick', function () {
        var info = { id: 'I', sev: 'info', state: 'ACK', active: true, tOn: 1 };
        if (L.pillPick({ I: info }) !== null) return false;
        var w = { id: 'W', sev: 'warn', state: 'ACK', active: true, tOn: 2 };
        if (L.pillPick({ I: info, W: w }) !== w) return false;
        var al = { id: 'A', sev: 'alarm', state: 'UNACK', active: true, tOn: 3 }, wu = { id: 'W2', sev: 'warn', state: 'UNACK', active: true, tOn: 9 };
        if (L.pillPick({ A: al, W2: wu }) !== al) return false;
        var r = { id: 'R', sev: 'alarm', state: 'RTN', active: false, tOn: 4 };
        return L.pillPick({ R: r }) === r && L.pillPick({}) === null;
    });
    // 9 unitsConv imperial and with a stub metric WTS_units
    t('unitsConv', function () {
        var a = L.unitsConv(150, 'pressureG');
        if (a.value !== 150 || a.unit !== 'psig') return false;
        G.WTS_units = { getSystem: function () { return 'metric'; }, format: function (v, c) { return c === 'pressureG' ? { value: v * 6.89476, unit: 'kPa', label: 'kPa(g)' } : { value: v, unit: '', label: '' }; } };
        var b = L.unitsConv(150, 'pressureG'), c = L.fmtParts(150, 'pressureG'), d = L.unitsConv(25, 'pressureTank'), g = L.fmtParts(12345, 'gor');
        return Math.abs(b.value - 1034.214) < 0.01 && b.unit === 'kPa(g)' && c.v === '1034' && c.u === 'kPa(g)' && d.unit === 'kPa(g)' && g.v === '12,345' && g.u === 'scf/STB';
    });
    if (savedU === undefined) { try { delete G.WTS_units; } catch (e) { G.WTS_units = undefined; } } else G.WTS_units = savedU;
    var msg = '[38-wts-live] self-test ' + pass + '/' + total + ' passed' + (fails.length ? ' — FAILED: ' + fails.join('; ') : '');
    if (typeof console !== 'undefined') console[pass === total ? 'log' : 'warn'](msg);
    if (pass !== total && typeof process !== "undefined" && process && process.versions && process.versions.node) process.exitCode = 1;
})();
