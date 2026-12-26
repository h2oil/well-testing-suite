// =============================================================================
// 61-modbus-surge.js — Live Data template "Surge tank with gauge tank and low gas skid" (short name "Surge tank")
// -----------------------------------------------------------------------------
// window.WTS_liveSpread (Round-10, 5.6.1):
//   TEMPLATES.surgeTank      (5.6.2) the plain "Surge tank" map: one Modbus TCP server modbus-1 (192.168.1.210:502, unit 1) and six
//                            Float32 CDAB holding registers WHP / WHT / STP / STT / STD / ANNP (HR40003 … HR40015) — the WellOS data
//                            sources map; tags and links only (no derived values, no spread binding, no demo device)
//   TEMPLATES.surgeGauge     the 13-point register map of a surge tank spread: well → ESD valve → choke → surge tank;
//                            gas off the top → low-pressure gas metering skid (orifice, AGA-3) → flare; liquid off the
//                            bottom → dual-compartment gauge tank A | B. Float32 CDAB holding registers + one ESD coil.
//   build(cfg, opts)         pure: a new Modbus config with the template device + tags (modes new / add / replaceSame);
//                            opts.template 'surgeGauge' (default) | 'surgeTank'
//   apply(opts) / undo(u)    save the built config and bind the spread (one-step undo object, in memory)
//   get / bind / unbind / saveSkid / saveGauge   the per-well settings key wts_live_spread (travels in project files)
//   fillRate / volume / cumulative helpers, validateSkid, derive(ctx) (the poll-loop deriver: gauge tank volumes and fill
//   rates, the skid gas rate through the host AGA-3 engine WTS_aga3_compute, cumulative gas, ESD state and alarm)
//   createDemoSlave(o)       the template's own read-only built-in simulator (registered as simulator profile 'surgeGauge')
//   orificeRate / orifice    (5.6.6) the surge tank gas rate through an orifice plate from the linked STP / STD / STT: the low gas
//                            skid's AGA-3 path on a small manual entry (key wts_live_orifice), deriver 'surgeOrifice' (CALC_ORF_*)
//
// Load-time rule: no DOM, storage, timers or listeners at load. The deriver runs only inside the existing Modbus poll loop
// and only for the device the spread is bound to (a strict no-op otherwise). Field units inside (psig, °F, inH2O, in, bbl,
// Mscf/d). Every method here is an assumption / screening estimate (D17): linear gauge-tank factor, 5-minute least-squares
// fill rate, trapezoid cumulative gas with 30 s gaps not bridged.
// =============================================================================
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var M = G.WTS_modbus;
if (!M || !M.createStation || !M.registerDeriver) return;

var KEY = 'wts_live_spread', KIND = 'surgeGauge', GAP_MS = 30000, FILL_WIN_MS = 300000, LOG_MAX = 50;
var INH2O_PSI = 27.707;            // inH2O at 60 °F per psi — the same constant as WTS_aga3_compute (N3) and 61 pressureD
function isNum(x) { return typeof x === 'number' && isFinite(x); }
function clone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
function str(x, n) { return String(x == null ? '' : x).replace(/[\u0000-\u001f]/g, ' ').slice(0, n || 80); }
function ls() { try { return G.localStorage || null; } catch (e) { return null; } }
function fire(type, detail) {
    var d = (typeof document !== 'undefined') ? document : null;
    try { if (d && typeof d.dispatchEvent === 'function' && typeof CustomEvent === 'function') d.dispatchEvent(new CustomEvent(type, { detail: detail })); } catch (e) {}
}

// ─── the template ────────────────────────────────────────────────────────────
// [role, tag name, description, table, PLC address, type, order, scale | null, unit, app variable, Live Data category]
var CDAB = 'CDAB', F32 = 'float32';
var POINTS = [
    ['esd', 'ESD_OPEN', 'ESD valve open (1 = open)', 'coil', 1, 'bool', '', null, '', 'esd_open', 'bool'],
    ['choke', 'CHOKE_SIZE', 'Choke size', 'holding', 40001, F32, CDAB, null, '1/64 in', 'choke_bean', 'choke'],
    ['whp', 'WHP', 'Wellhead pressure (upstream of the choke)', 'holding', 40003, F32, CDAB, null, 'psig', 'whp', 'pressureG'],
    ['wht', 'WHT', 'Wellhead temperature', 'holding', 40005, F32, CDAB, null, '°F', 'wht', 'temperature'],
    ['dnp', 'CHOKE_DN_P', 'Pressure downstream of the choke', 'holding', 40007, F32, CDAB, null, 'psig', 'choke_dn_p', 'pressureG'],
    ['surgeP', 'SURGE_P', 'Surge tank pressure', 'holding', 40009, F32, CDAB, null, 'psig', 'surge_p', 'pressureG'],
    ['surgeT', 'SURGE_T', 'Surge tank temperature', 'holding', 40011, F32, CDAB, null, '°F', 'surge_t', 'temperature'],
    ['surgeL', 'SURGE_LVL', 'Surge tank level (Int16 × 0.1 %)', 'holding', 40013, 'int16', '', { mode: 'gain', gain: 0.1, offset: 0 }, '%', '', 'percent'],
    ['gtA', 'GT_A_LVL', 'Gauge tank compartment A level', 'holding', 40015, F32, CDAB, null, 'in', '', 'level'],
    ['gtB', 'GT_B_LVL', 'Gauge tank compartment B level', 'holding', 40017, F32, CDAB, null, 'in', '', 'level'],
    ['dp', 'GAS_DP', 'Gas meter differential pressure (orifice)', 'holding', 40019, F32, CDAB, null, 'inH2O', '', 'pressureD'],
    ['ps', 'GAS_P', 'Gas meter static pressure', 'holding', 40021, F32, CDAB, null, 'psig', '', 'pressureG'],
    ['ts', 'GAS_T', 'Gas meter temperature', 'holding', 40023, F32, CDAB, null, '°F', '', 'temperature']
];
var ROLE = {}; POINTS.forEach(function (p) { ROLE[p[0]] = { role: p[0], name: p[1], desc: p[2], table: p[3], plc: p[4], type: p[5], order: p[6], scale: p[7], unit: p[8], link: p[9], cat: p[10] }; });
// derived samples (historian / CSV order): base name, label, unit
var CALC = [
    ['GT_A_VOL', 'Gauge tank A volume', 'bbl'], ['GT_B_VOL', 'Gauge tank B volume', 'bbl'], ['GT_VOL', 'Gauge tank total volume', 'bbl'],
    ['GT_A_RATE', 'Gauge tank A fill rate', 'bbl/d'], ['GT_B_RATE', 'Gauge tank B fill rate', 'bbl/d'], ['GT_RATE', 'Gauge tank total fill rate', 'bbl/d'],
    ['GAS_RATE', 'Low gas skid gas rate (AGA-3)', 'Mscf/d'], ['GAS_CUM', 'Low gas skid cumulative gas', 'Mscf']
];
var TEMPLATES = {
    surgeGauge: {
        key: KIND, title: 'Surge tank with gauge tank and low gas skid', short: 'Surge tank', device: 'Surge tank spread',
        points: POINTS.map(function (p) { return clone(ROLE[p[0]]); }), calc: CALC.map(function (c) { return { name: c[0], label: c[1], unit: c[2] }; }),
        defaults: { port: 502, unit: 1, pollMs: 1000, timeoutMs: 1000, retries: 1, factorA: 1.67, factorB: 1.67, heightIn: 60 }
    }
};
// 5.6.2: the plain "Surge tank" template — the WellOS data sources map (modbus-1, 192.168.1.210:502, unit 1, Float32 low word
// first = CDAB, holding registers). All six linked: WHP → whp, WHT → wht, STP → surge_p and (5.6.3) the live-only app variables
// STT → surge_t, STD → surge_dp (inH2O), ANNP → ann_p; no derived values.
var ST_KIND = 'surgeTank';
var ST_POINTS = [
    ['whp', 'WHP', 'Wellhead pressure', 'holding', 40003, F32, CDAB, null, 'psig', 'whp', 'pressureG'],
    ['wht', 'WHT', 'Wellhead temperature', 'holding', 40005, F32, CDAB, null, '°C', 'wht', 'temperature'],
    ['stp', 'STP', 'Surge tank pressure', 'holding', 40007, F32, CDAB, null, 'psig', 'surge_p', 'pressureG'],
    ['stt', 'STT', 'Surge tank temperature', 'holding', 40009, F32, CDAB, null, '°C', 'surge_t', 'temperature'],
    ['std', 'STD', 'Surge tank differential (inches of water)', 'holding', 40011, F32, CDAB, null, 'inH2O', 'surge_dp', 'pressureD'],
    ['annp', 'ANNP', 'Annulus pressure', 'holding', 40015, F32, CDAB, null, 'psig', 'ann_p', 'pressureG']
];
TEMPLATES[ST_KIND] = {
    key: ST_KIND, title: 'Surge tank', short: 'Surge tank', device: 'modbus-1', noDemo: true, bind: false,
    desc: 'WHP, WHT, STP, STT, STD and ANNP — matches the WellOS data sources map: modbus-1, 192.168.1.210:502, Float32 low word first (CDAB).',
    points: ST_POINTS.map(function (p) { return { role: p[0], name: p[1], desc: p[2], table: p[3], plc: p[4], type: p[5], order: p[6], scale: p[7], unit: p[8], link: p[9], cat: p[10] }; }),
    calc: [],
    defaults: { host: '192.168.1.210', port: 502, unit: 1, pollMs: 1000, timeoutMs: 1000, retries: 1 }
};
function tplOf(key) { return typeof key === 'string' && Object.prototype.hasOwnProperty.call(TEMPLATES, key) ? TEMPLATES[key] : TEMPLATES.surgeGauge; }
// address of a point in the config's addressing: base 1 = the PLC number as typed; base 0 = the protocol address
function addrFor(p, base) { return +base === 1 ? p.plc : p.plc - M.TABLES[p.table].plc * 10000 - 1; }
function calcName(prefix, base) { return 'CALC_' + (prefix || '') + base; }
function normPrefix(p) { return String(p == null ? '' : p).toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 12); }
function iosApp() {
    try {
        if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList.contains('ios-app')) return true;
        return !!(M.nativeTcpAvailable && M.nativeTcpAvailable());
    } catch (e) { return false; }
}
function defaultTransport() { return iosApp() ? 'ios' : 'ws'; }

// build(cfg, opts) → {config, device, roles, names, added[], renamed[], replaced[], linkSkipped[], errors[]}
//   opts: {mode 'new' | 'add' | 'replaceSame', prefix, transport ('ws' | 'ios' | 'sim'), name, host, port, unit, url, pollMs,
//          timeoutMs, retries, heightIn}
function build(cfgIn, opts) {
    opts = opts || {};
    var T = tplOf(opts.template), D = T.defaults, CALCS = T === TEMPLATES.surgeGauge ? CALC : [];
    var mode = /^(new|add|replaceSame)$/.test(opts.mode) ? opts.mode : 'add', prefix = normPrefix(opts.prefix);
    var src = M.normalizeConfig(cfgIn || M.defaultConfig()).config, errors = [], replaced = [], linkSkipped = [], added = [];
    var empty = !src.devices.length && !src.tags.length;
    var c = mode === 'new' ? M.defaultConfig() : src;
    if (mode === 'new') { c.sim = src.sim; c.writesEnabled = src.writesEnabled; }
    if (mode === 'new' || empty) c.base = 1;                   // the rows read like the device sheet (40001 …)
    var names = {}; T.points.forEach(function (p) { names[p.role] = prefix + p.name; });
    var newNames = {}; Object.keys(names).forEach(function (r) { newNames[names[r].toLowerCase()] = r; });
    if (mode === 'replaceSame') {
        c.tags = c.tags.filter(function (t) { if (newNames[t.name.toLowerCase()]) { replaced.push(t.name); return false; } return true; });
    } else if (mode === 'add') {
        var clash = c.tags.filter(function (t) { return newNames[t.name.toLowerCase()]; }).map(function (t) { return t.name; });
        if (clash.length) errors.push('Tag name' + (clash.length > 1 ? 's' : '') + ' already in use: ' + clash.join(', ') + ' — give a tag name prefix (e.g. ST_) or replace the tags with the same name');
    }
    var calcClash = c.tags.filter(function (t) { return CALCS.some(function (x) { return calcName(prefix, x[0]).toLowerCase() === t.name.toLowerCase(); }); }).map(function (t) { return t.name; });
    if (calcClash.length) errors.push('Calculated value name' + (calcClash.length > 1 ? 's' : '') + ' already used by a tag: ' + calcClash.join(', ') + ' — choose another prefix');
    var tr = /^(ws|ios|sim)$/.test(opts.transport) ? opts.transport : defaultTransport();
    var dev = M.defaultDevice();
    if (T.noDemo && tr === 'sim') { tr = defaultTransport(); errors.push('The ' + T.title + ' template has no demo device — choose the Modbus TCP connection'); }
    dev.name = str(opts.name || T.device, 40); dev.transport = tr; dev.host = str(opts.host != null ? opts.host : (D.host || ''), 120).trim();
    dev.port = isNum(+opts.port) && +opts.port > 0 ? Math.round(+opts.port) : D.port;
    dev.unit = isNum(+opts.unit) && opts.unit !== '' && opts.unit != null ? Math.round(+opts.unit) : D.unit;
    if (opts.url) dev.url = str(opts.url, 200).trim();
    dev.pollMs = isNum(+opts.pollMs) && +opts.pollMs > 0 ? Math.round(+opts.pollMs) : D.pollMs;
    dev.timeoutMs = isNum(+opts.timeoutMs) && +opts.timeoutMs > 0 ? Math.round(+opts.timeoutMs) : D.timeoutMs;
    dev.retries = isNum(+opts.retries) && opts.retries !== '' && opts.retries != null ? Math.round(+opts.retries) : D.retries;
    dev.order = CDAB;
    if (tr === 'sim') { dev.simProfile = KIND; dev.host = dev.host || '127.0.0.1'; }
    else if (!dev.host) errors.push('Host / IP address of the device is required (or choose the demo device)');
    var devNames = {}; c.devices.forEach(function (d) { devNames[d.name.toLowerCase()] = 1; });
    if (devNames[dev.name.toLowerCase()]) { var k = 2; while (devNames[(dev.name + ' ' + k).toLowerCase()]) k++; dev.name = str(dev.name + ' ' + k, 40); }
    var linked = {}; c.tags.forEach(function (t) { if (t.link) linked[t.link] = t.name; });
    var height = isNum(+opts.heightIn) && +opts.heightIn > 0 ? +opts.heightIn : D.heightIn;
    var roles = {}, tags = [];
    T.points.forEach(function (p) {
        var t = M.defaultTag();
        t.name = names[p.role]; t.desc = p.desc; t.device = dev.id; t.table = p.table; t.address = addrFor(p, c.base);
        t.type = p.type; t.order = p.order; t.unit = p.unit;
        if (p.cat === 'level') t.qty = 'level';   // explicit quantity: shown as a length (in / cm) everywhere, never as a choke size
        if (p.scale) { for (var s in p.scale) t.scale[s] = p.scale[s]; }
        t.deadband = 0; t.logDeadband = 0; t.log = true; t.flatS = 0;
        if (p.role === 'gtA' || p.role === 'gtB') { t.alarm.hi = +(0.90 * height).toFixed(4); t.alarm.hihi = +(0.95 * height).toFixed(4); }
        if (p.link) { if (linked[p.link]) linkSkipped.push({ role: p.role, name: t.name, link: p.link, by: linked[p.link] }); else { t.link = p.link; linked[p.link] = t.name; } }
        roles[p.role] = t.id; tags.push(t); added.push(t.name);
    });
    c.devices.push(dev); c.tags = c.tags.concat(tags);
    var n = M.normalizeConfig(c);
    var mine = {}; tags.forEach(function (t) { mine[t.id] = 1; });
    Object.keys(n.tagErrors || {}).forEach(function (id) { if (mine[id]) errors.push((tags.filter(function (t) { return t.id === id; })[0] || {}).name + ': ' + n.tagErrors[id].join('; ')); });
    return { ok: !errors.length, config: n.config, device: dev.id, deviceName: dev.name, roles: roles, names: names, prefix: prefix, added: added, renamed: [],
        replaced: replaced, linkSkipped: linkSkipped, linked: tags.filter(function (t) { return !!t.link; }).length, errors: errors, mode: mode, base: c.base, template: T.key };
}

// ─── settings (wts_live_spread; per well, project files) ────────────────────
function defaultSkid() { return { bore_in: null, pipeId_in: null, sg: null, sgBasis: 'ideal', pc: 'sutton', TbF: null, Pb_psia: null, patm_psia: null, tap: 'flange', mu_cp: 0.011, since: null }; }
function defaultGauge() { return { factorA: 1.67, factorB: 1.67, heightIn: 60 }; }
var _rc = { raw: undefined, obj: null };
function readRaw() { var s = ls(); try { return s ? s.getItem(KEY) : null; } catch (e) { return null; } }
function optN(x) { return x === '' || x == null || !isNum(+x) ? null : +x; }
function normSpread(o) {
    if (!o || typeof o !== 'object' || o.kind !== KIND || typeof o.device !== 'string') return null;
    var sk = defaultSkid(), g = defaultGauge(), s0 = o.skid || {}, g0 = o.gauge || {};
    ['bore_in', 'pipeId_in', 'sg', 'TbF', 'Pb_psia', 'patm_psia', 'since'].forEach(function (k) { sk[k] = optN(s0[k]); });
    sk.sgBasis = s0.sgBasis === 'real' ? 'real' : 'ideal'; sk.pc = s0.pc === 'standing' ? 'standing' : 'sutton';
    sk.mu_cp = optN(s0.mu_cp) > 0 ? +s0.mu_cp : 0.011;
    ['factorA', 'factorB', 'heightIn'].forEach(function (k) { var v = optN(g0[k]); if (v > 0) g[k] = v; });
    var roles = {}, names = {};
    Object.keys(ROLE).forEach(function (r) { if (o.roles && typeof o.roles[r] === 'string') roles[r] = o.roles[r]; if (o.names && typeof o.names[r] === 'string') names[r] = str(o.names[r], 40); });
    var log = Array.isArray(o.log) ? o.log.slice(-LOG_MAX).filter(function (x) { return x && isNum(+x.t); }).map(function (x) { return { t: +x.t, bore_in: optN(x.bore_in), pipeId_in: optN(x.pipeId_in), sg: optN(x.sg), note: str(x.note, 120) }; }) : [];
    return { v: 1, kind: KIND, device: o.device, roles: roles, names: names, prefix: normPrefix(o.prefix), gauge: g, skid: sk, log: log };
}
function get() {
    var raw = readRaw();
    if (raw === _rc.raw) return clone(_rc.obj);
    var o = null; try { o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
    _rc = { raw: raw, obj: normSpread(o) };
    return clone(_rc.obj);
}
function write(o) {
    var txt = JSON.stringify(o);
    M.lsWrite(KEY, txt);
    _rc = { raw: undefined, obj: null };
    fire('wts:live-spread-changed', { spread: clone(o) });
    return o;
}
function removeKey() {
    if (typeof G.WTS_lsRemove === 'function') { try { G.WTS_lsRemove(KEY); } catch (e) {} }
    else M.lsWrite(KEY, '');
    _rc = { raw: undefined, obj: null };
    fire('wts:live-spread-changed', { spread: null });
}
// bind({device, roles, names, prefix, gauge, skid}) — a new spread binding (the earlier one is replaced)
function bind(o) {
    o = o || {};
    var prev = get(), sp = normSpread({ kind: KIND, device: String(o.device || ''), roles: o.roles, names: o.names, prefix: o.prefix,
        gauge: Object.assign(defaultGauge(), o.gauge || {}), skid: Object.assign(defaultSkid(), (prev && prev.skid) || {}, o.skid || {}), log: prev ? prev.log : [] });
    if (!sp || !sp.device) return { ok: false, errors: ['No device to bind'] };
    if (o.skid && validateSkid(sp.skid).ok && sp.skid.since == null) sp.skid.since = Date.now();
    write(sp);
    return { ok: true, spread: clone(sp) };
}
function unbind() { removeKey(); return true; }
// validateSkid(skid) → {ok, errors[], beta, complete}. complete = bore, pipe ID and SG all entered.
function validateSkid(k) {
    k = k || {};
    var e = [], d = optN(k.bore_in), D = optN(k.pipeId_in), sg = optN(k.sg);
    if (d == null || D == null || sg == null) return { ok: false, complete: false, errors: ['No orifice plate / gas SG entered'], beta: null };
    if (!(d >= 0.05 && d <= 30)) e.push('The orifice bore must be 0.05–30 in');
    if (!(D >= 0.5 && D <= 48)) e.push('The pipe ID must be 0.5–48 in');
    if (D != null && d != null && !(D > d)) e.push('The pipe ID must be larger than the orifice bore — are they swapped?');
    var beta = D > 0 ? d / D : null;
    if (beta != null && D > d && !(beta >= 0.10 && beta <= 0.75)) e.push('Beta (bore ÷ pipe ID) is ' + beta.toFixed(3) + ': AGA-3 needs 0.10–0.75');
    if (!(sg >= 0.55 && sg <= 2.0)) e.push('The gas SG must be 0.55–2.0 (air = 1)');
    var pa = optN(k.patm_psia); if (pa != null && !(pa >= 4 && pa <= 16)) e.push('The local atmospheric pressure must be 4–16 psia');
    var pb = optN(k.Pb_psia); if (pb != null && !(pb > 0)) e.push('The base pressure must be above 0 psia');
    var tb = optN(k.TbF); if (tb != null && !(tb > -459.67)) e.push('The base temperature must be above absolute zero');
    return { ok: !e.length, complete: true, errors: e, beta: beta };
}
// saveSkid(patch, {note, t}) → {ok, errors, spread}: validated, applies from now, appended to the log (≤ 50 entries)
function saveSkid(patch, o) {
    o = o || {};
    var sp = get(); if (!sp) return { ok: false, errors: ['No surge tank spread is bound — apply the template on the Modbus page first'] };
    var sk = Object.assign({}, sp.skid, patch || {});
    ['bore_in', 'pipeId_in', 'sg', 'TbF', 'Pb_psia', 'patm_psia', 'mu_cp'].forEach(function (k2) { sk[k2] = optN(sk[k2]); });
    if (!(sk.mu_cp > 0)) sk.mu_cp = 0.011;
    sk.sgBasis = sk.sgBasis === 'real' ? 'real' : 'ideal'; sk.pc = sk.pc === 'standing' ? 'standing' : 'sutton';
    var v = validateSkid(sk);
    if (!v.ok) return { ok: false, errors: v.errors };
    var t = isNum(o.t) ? o.t : Date.now();
    sk.since = t; sp.skid = sk;
    sp.log = (sp.log || []).concat([{ t: t, bore_in: sk.bore_in, pipeId_in: sk.pipeId_in, sg: sk.sg, note: str(o.note, 120) }]).slice(-LOG_MAX);
    write(sp);
    return { ok: true, errors: [], spread: clone(sp), beta: v.beta };
}
function saveGauge(patch) {
    var sp = get(); if (!sp) return { ok: false, errors: ['No surge tank spread is bound'] };
    var g = Object.assign({}, sp.gauge), e = [];
    ['factorA', 'factorB', 'heightIn'].forEach(function (k) { if (patch && k in patch) { var v = optN(patch[k]); if (!(v > 0)) e.push((k === 'heightIn' ? 'The tank height' : 'The gauge tank factor ' + k.slice(-1)) + ' must be above 0'); else g[k] = v; } });
    if (e.length) return { ok: false, errors: e };
    sp.gauge = g; write(sp);
    return { ok: true, errors: [], spread: clone(sp) };
}

// apply(opts) → build() on the stored config, then save + bind; returns the result with `undo` (the two keys as they were)
function apply(opts) {
    opts = opts || {};
    var before = { cfg: (function () { var s = ls(); try { return s ? s.getItem(M.STORE_KEY) : null; } catch (e) { return null; } })(), spread: readRaw() };
    var r = build(M.getConfig(), opts);
    if (!r.ok) return r;
    var sv = M.saveConfig(r.config);
    if (!sv.ok) { r.ok = false; r.errors = sv.errors; return r; }
    if (tplOf(opts.template).bind === false) {             // 5.6.2 plain template: tags only — a bound spread is kept, unless
        var sp0 = get();                                   // its device is gone (Replace the whole configuration): then unbound
        if (sp0 && !(sv.config.devices || []).some(function (d) { return d.id === sp0.device; })) removeKey();
        before.plain = true; r.undo = before; r.config = sv.config;
        return r;
    }
    var tagIds = {}; (sv.config.tags || []).forEach(function (t) { tagIds[t.id] = 1; });
    bind({ device: r.device, roles: r.roles, names: r.names, prefix: r.prefix, gauge: { factorA: optN(opts.factorA) > 0 ? +opts.factorA : 1.67, factorB: optN(opts.factorB) > 0 ? +opts.factorB : 1.67, heightIn: optN(opts.heightIn) > 0 ? +opts.heightIn : 60 },
        skid: (optN(opts.bore_in) != null || optN(opts.pipeId_in) != null || optN(opts.sg) != null) ? { bore_in: optN(opts.bore_in), pipeId_in: optN(opts.pipeId_in), sg: optN(opts.sg) } : null });
    r.undo = before; r.config = sv.config;
    return r;
}
// undo(u) — both keys back as they were (a key that did not exist is removed), the running station rebuilt
function undo(u) {
    if (!u) return false;
    if (u.cfg == null) { if (typeof G.WTS_lsRemove === 'function') G.WTS_lsRemove(M.STORE_KEY); else M.lsWrite(M.STORE_KEY, ''); }
    else M.lsWrite(M.STORE_KEY, u.cfg);
    if (u.plain && readRaw() === u.spread) { /* 5.6.2 plain template: the spread key was not touched */ }
    else if (u.spread == null || u.spread === '') removeKey(); else { M.lsWrite(KEY, u.spread); _rc = { raw: undefined, obj: null }; fire('wts:live-spread-changed', { spread: get() }); }
    if (M.syncStation) M.syncStation();
    fire('wts:modbus-config-changed', { config: M.getConfig() });
    return true;
}

// ─── calculations (pure) ─────────────────────────────────────────────────────
// fillRate(t[], level_in[]) → {slope (in/h) | null, reason}: least squares over the last 5 min before the newest reading;
// at least 3 good points spanning ≥ 60 s; reported only when rising by more than max(0.05 in, 2 × the scatter)
function fillRate(ts, lv) {
    var t = [], v = [], i;
    for (i = 0; i < (ts || []).length; i++) if (isNum(ts[i]) && isNum(lv[i])) { t.push(ts[i]); v.push(lv[i]); }
    if (t.length < 3) return { slope: null, reason: 'not enough readings' };
    var since = t[t.length - 1] - FILL_WIN_MS, wt = [], wv = [];
    for (i = 0; i < t.length; i++) if (t[i] >= since) { wt.push(t[i]); wv.push(v[i]); }
    if (wt.length < 3) return { slope: null, reason: 'not enough readings' };
    var spanMs = wt[wt.length - 1] - wt[0];
    if (spanMs < 60000) return { slope: null, reason: 'less than 60 s of readings' };
    var t0 = wt[0], n = wt.length, sx = 0, sy = 0, sxx = 0, sxy = 0, x;
    for (i = 0; i < n; i++) { x = (wt[i] - t0) / 3600000; sx += x; sy += wv[i]; sxx += x * x; sxy += x * wv[i]; }
    var den = n * sxx - sx * sx;
    if (!(den > 0)) return { slope: null, reason: 'not enough readings' };
    var slope = (n * sxy - sx * sy) / den, icpt = (sy - slope * sx) / n, res = 0, e;
    for (i = 0; i < n; i++) { x = (wt[i] - t0) / 3600000; e = wv[i] - (icpt + slope * x); res += e * e; }
    var scatter = Math.sqrt(res / Math.max(1, n - 2)), rise = slope * (spanMs / 3600000);
    return slope > 0 && rise > Math.max(0.05, 2 * scatter) ? { slope: slope, reason: '' } : { slope: null, reason: 'not rising' };
}
function volume(levelIn, factor) { return isNum(levelIn) && isNum(factor) ? levelIn * factor : null; }
// baseFor(skid) → {TbF, Pb, Patm} with the site / Std settings as the defaults (60 °F / 14.73 psia; 14.696 psia atmosphere)
function baseFor(sk) {
    sk = sk || {};
    var B = G.WTS_baseConditions, b = null, pa = null;
    try { b = B && typeof B.resolve === 'function' ? B.resolve(60, 14.73) : null; } catch (e) { b = null; }
    try { pa = B && B.patm && typeof B.patm.resolve === 'function' ? B.patm.resolve(14.696) : null; } catch (e) { pa = null; }
    return { TbF: isNum(sk.TbF) ? sk.TbF : (b && isNum(+b.Tb_F) ? +b.Tb_F : 60), Pb: isNum(sk.Pb_psia) ? sk.Pb_psia : (b && isNum(+b.Pb_psia) ? +b.Pb_psia : 14.73),
        Patm: isNum(sk.patm_psia) ? sk.patm_psia : (pa && isNum(+pa.psia) ? +pa.psia : 14.696), patmFromSetting: !isNum(sk.patm_psia) && !!(pa && pa.fromSetting) };
}
// agaInput(skid, hw inH2O, Ps psig, TfF) → the WTS_aga3_compute input
function agaInput(sk, hw, ps, tf) {
    var b = baseFor(sk);
    return { D: sk.pipeId_in, d: sk.bore_in, hw: hw, Ps: ps, Patm: b.Patm, TfF: tf, SG: sk.sg, sgBasis: sk.sgBasis === 'real' ? 'real' : 'ideal',
        pc: sk.pc === 'standing' ? 'standing' : 'sutton', TbF: b.TbF, Pb: b.Pb, tap: 'flange', mu: isNum(sk.mu_cp) && sk.mu_cp > 0 ? sk.mu_cp : 0.011, k: 1.3 };
}
// gasRate(skid, hw, ps, tf[, opts]) → {v Mscf/d | null, q 'good' | 'nosetup' | 'bad', note, notes[], aga, warn[]}
//   opts.betaWarn (5.6.6, the surge tank orifice): a beta outside 0.10–0.75 is a warning (warn[]), not a refusal — the AGA-3
//   engine computes it and notes the range itself; the low gas skid (no opts) refuses it as before
function gasRate(sk, hw, ps, tf, opts) {
    var V = validateSkid(sk), warn = [];
    if (!V.ok && V.complete && opts && opts.betaWarn && V.errors.every(function (e) { return /^Beta /.test(e); })) { warn = V.errors.slice(); V = { ok: true, complete: true, errors: [], beta: V.beta }; }
    if (!V.ok) return { v: null, q: 'nosetup', note: V.complete ? V.errors[0] : 'No orifice plate / gas SG entered', notes: [], warn: warn };
    if (!isNum(hw) || !isNum(ps) || !isNum(tf)) return { v: null, q: 'bad', note: 'meter reading missing', notes: [], warn: warn };
    if (hw <= 0) return { v: 0, q: 'good', note: 'no flow (DP ≤ 0)', notes: [], warn: warn };
    var F = G.WTS_aga3_compute;
    if (typeof F !== 'function') return { v: null, q: 'bad', note: 'AGA-3 engine not loaded', notes: [], warn: warn };
    var r = null; try { r = F(agaInput(sk, hw, ps, tf)); } catch (e) { r = { ok: false, errors: [e.message] }; }
    if (!r || !r.ok) return { v: null, q: 'bad', note: (r && r.errors && r.errors[0]) || 'AGA-3 failed', notes: [], warn: warn };
    return { v: r.Qmscfd, q: 'good', note: '', notes: r.notes || [], aga: { beta: r.beta, Cd: r.Cd, Y1: r.Y1, Z: r.Z, Zb: r.Zb, Patm: r.Patm }, warn: warn };
}

// ─── the deriver (runs inside the Modbus poll of the bound device only) ─────
// holdMs(dev) — the longest interval the cumulative gas integrates across: GAP_MS, or the device's stale limit when its poll
// is slower (the station's staleMs: max(3 × poll, poll + timeout × (retries + 1))), so a 60 s poll still totals
function holdMs(dev) {
    var p = dev && isNum(+dev.pollMs) ? +dev.pollMs : 0, to = dev && isNum(+dev.timeoutMs) ? +dev.timeoutMs : 0, rt = dev && isNum(+dev.retries) ? +dev.retries : 0;
    return Math.max(GAP_MS, 3 * p, p + to * (rt + 1));
}
var Q_RANK = { good: 0, stale: 1, init: 2, bad: 3, unmapped: 3, nosetup: 3 };
function worst(qs) { var w = 'good'; qs.forEach(function (q) { if ((Q_RANK[q] || 0) > (Q_RANK[w] || 0)) w = q; }); return w; }
var LAST = null;
function resolveTags(sp, cfg) {
    var out = {}, byId = {}, byName = {};
    (cfg.tags || []).forEach(function (t) { if (t.device !== sp.device) return; byId[t.id] = t; byName[t.name.toLowerCase()] = t; });
    Object.keys(ROLE).forEach(function (r) { out[r] = byId[sp.roles[r]] || (sp.names[r] ? byName[sp.names[r].toLowerCase()] : null) || null; });
    return out;
}
// canonOf(role, tag, raw[, patm psia]) → the canonical value of a template point. The meter static pressure ('ps') is AGA-3's Ps,
// which WTS_aga3_compute turns into Pf1 = Ps + Patm with the skid / site atmosphere — so an ABSOLUTE tag (psia, kPa(a), bar(a),
// MPa(a), atm) is taken back to gauge against that same atmosphere (default: the bound skid's baseFor), never the fixed 14.696.
function canonOf(role, tg, raw, patm) {
    var P = ROLE[role];
    if (role === 'ps') {
        var c0 = M.toCanonical(raw, tg.unit, 'pressureG'), z = M.toCanonical(0, tg.unit, 'pressureG');
        if (!isNum(c0)) return null;
        if (isNum(z) && z < 0) {     // an absolute spelling: c0 = psia + z
            var pa = isNum(patm) ? patm : baseFor((get() || {}).skid).Patm;
            return (c0 - z) - pa;
        }
        return c0;
    }
    if (P.cat === 'bool') return raw ? 1 : 0;
    if (role === 'dp') {     // hw in inH2O at 60 °F: an inH2O tag passes through unchanged (bit-identical AGA-3 input)
        var u = String(tg.unit || '').trim().toLowerCase().replace(/\s+/g, ' ');
        if (/^(inh2o|in h2o|inwc|in wc|in\. h2o|"h2o)$/.test(u)) return raw;
        var psid = M.toCanonical(raw, tg.unit, 'pressureD');
        return isNum(psid) ? psid * INH2O_PSI : null;
    }
    var c = M.toCanonical(raw, tg.unit, P.cat);
    return isNum(c) ? c : null;
}
function derive(ctx) {
    var sp = get();
    if (!sp || !ctx || !ctx.dev || sp.device !== ctx.dev.id) return null;
    var tags = resolveTags(sp, ctx.cfg || {}), t = ctx.t, val = {}, q = {}, missing = [], patm = baseFor(sp.skid).Patm;
    Object.keys(ROLE).forEach(function (r) {
        var tg = tags[r];
        if (!tg) { val[r] = null; q[r] = 'unmapped'; missing.push(sp.names[r] || ROLE[r].name); return; }
        var x = ctx.value(tg.id);
        if (!x || x.q === 'init') { val[r] = null; q[r] = 'init'; return; }
        q[r] = x.q === 'bad' ? 'bad' : x.q;
        val[r] = x.q === 'bad' || !isNum(x.value) ? null : canonOf(r, tg, x.value, patm);
        if (val[r] == null && q[r] === 'good') q[r] = 'bad';
    });
    var g = sp.gauge, pre = sp.prefix || '', out = {}, dn = ctx.dev.name + ' (calculated)';
    function put(base, v, qq, note, extra) { out[calcName(pre, base)] = Object.assign({ v: isNum(v) ? v : null, q: qq, ts: t, unit: CALC.filter(function (c) { return c[0] === base; })[0][2], note: note || '' }, extra || {}); }
    // gauge tank
    var comp = {};
    ['A', 'B'].forEach(function (k) {
        var role = 'gt' + k, f = g['factor' + k], lv = val[role], qq = q[role], tg = tags[role], fr = { slope: null, reason: 'no level' };
        if (tg && qq !== 'unmapped') {
            var h = ctx.history(tg.id, t - FILL_WIN_MS - 1000), hv = h.v.map(function (y) { return isNum(y) ? canonOf(role, tg, y) : null; });
            fr = fillRate(h.t, hv);
        }
        var rate = fr.slope != null ? fr.slope * f * 24 : null;
        comp[k] = { level: lv, vol: volume(lv, f), rate: rate, reason: fr.slope != null ? '' : fr.reason, q: qq, pct: isNum(lv) && g.heightIn > 0 ? 100 * lv / g.heightIn : null };
        put('GT_' + k + '_VOL', comp[k].vol, qq, missing.indexOf(sp.names[role] || '') >= 0 ? 'tag ' + (sp.names[role] || ROLE[role].name) + ' not found — re-apply the template' : '');
        put('GT_' + k + '_RATE', rate, qq, comp[k].reason, { reason: comp[k].reason });
    });
    var volT = isNum(comp.A.vol) && isNum(comp.B.vol) ? comp.A.vol + comp.B.vol : null;
    var rateT = comp.A.rate == null && comp.B.rate == null ? null : (comp.A.rate || 0) + (comp.B.rate || 0);
    put('GT_VOL', volT, worst([q.gtA, q.gtB]));
    put('GT_RATE', rateT, worst([q.gtA, q.gtB]), rateT == null ? 'not rising' : '');
    // low gas skid
    var gq = worst([q.dp, q.ps, q.ts]), gr;
    if (gq === 'good' || gq === 'stale') { gr = gasRate(sp.skid, val.dp, val.ps, val.ts); if (gr.q === 'good' && gq === 'stale') gr.q = 'stale'; }
    else gr = { v: null, q: gq === 'unmapped' ? 'unmapped' : gq, note: gq === 'unmapped' ? 'meter tag not found — re-apply the template' : 'meter reading ' + gq, notes: [] };
    put('GAS_RATE', gr.v, gr.q, gr.note, { notes: gr.notes, aga: gr.aga || null });
    var totKey = 'calc:' + calcName(pre, 'GAS_RATE'), T = M.totals, tot = null;
    if (T && typeof T.add === 'function') tot = T.add(totKey, calcName(pre, 'GAS_RATE'), 'gasRate', t, isNum(gr.v) && (gr.q === 'good' || gr.q === 'stale') ? gr.v / 1000 : null, holdMs(ctx.dev), 'trap');
    var cum = tot ? tot.vol * 1000 : null, span = tot && isNum(tot.lastT) && isNum(tot.since) ? tot.lastT - tot.since : 0, covered = tot ? Math.max(0, span - (tot.gapMs || 0)) : 0;
    // nothing was ever added up and there is no rate now: no total, in the words of the rate ("0" would say no gas flowed)
    var none = !cum && !(covered > 0) && !isNum(gr.v);
    if (none) cum = null;
    put('GAS_CUM', cum, none ? gr.q : tot ? 'good' : 'bad', none ? gr.note : '', { coveredMs: covered, spanMs: span, gaps: tot ? tot.gaps : 0, since: tot ? tot.since : null });
    // ESD: alarm while the coil reads 0 with good quality; cleared when it reads open
    var esd = q.esd === 'good' || q.esd === 'stale' ? M.boolText('esd_open', val.esd) : null;
    if (ctx.alarms && q.esd === 'good') ctx.alarms.update('calc:esd', val.esd ? null : 'ALARM', { t: t, tag: sp.names.esd || 'ESD_OPEN', tagId: tags.esd.id, device: ctx.dev.name, value: val.esd, limit: null, unit: '', msg: val.esd ? '' : 'ESD valve closed' });
    // samples for the historian / 'wts:modbus-samples' (inputs never read yet → nothing logged)
    var samples = [];
    CALC.forEach(function (c) {
        var nm = calcName(pre, c[0]), x = out[nm];
        if (!x || x.q === 'init' || (x.q === 'unmapped' && x.v == null)) return;
        samples.push({ tag: nm, device: dn, t: t, v: x.v, q: x.q === 'nosetup' || x.q === 'unmapped' ? 'bad' : x.q, raw: null, unit: c[2], desc: c[1] + ' — Surge tank template, calculated' });
    });
    LAST = { t: t, device: sp.device, deviceName: ctx.dev.name, values: out, inputs: val, quality: q, missing: missing, comp: comp, volT: volT, rateT: rateT,
        gas: gr, cum: cum, coveredMs: covered, spanMs: span, esd: esd, tags: tags, skidOk: validateSkid(sp.skid).ok };
    G.WTS_state = G.WTS_state || {};
    G.WTS_state.liveSpread = { ok: !missing.length, device: sp.device, gas_mscfd: gr.v, cum_mscf: cum, volA_bbl: comp.A.vol, volB_bbl: comp.B.vol, vol_bbl: volT,
        rateA_bbl_d: comp.A.rate, rateB_bbl_d: comp.B.rate, esd: esd, ts: t };
    return { values: out, samples: samples };
}
M.registerDeriver(KIND, derive);

// ─── the template's own demo device (read-only built-in simulator) ──────────
// Pull-based: the values move when the slave is polled (no timer), dt clamped to 5 s. ESD open, choke 24/64, WHP ≈ 850 psig,
// WHT ≈ 95 °F, downstream 150 + 30·f psig, surge tank 150 psig / 85 °F, level 50 + 10·sin(2πt / 300 s) %, gauge tank A filling
// 0.1 in/min × f from 20 in until 55 in, then B (from 30 in) until 55 in, then A again from 5 in; DP 45·f² inH2O, static
// 145 psig, gas 80 °F. A trip / reset ramps the flow fraction f over 10 s. Noise from a seeded generator (stable help shots).
function createDemoSlave(o) {
    o = o || {};
    var clock = typeof o.now === 'function' ? o.now : function () { return Date.now(); };
    var slave = M.createSlave({ unit: 1, sizes: { coil: 1, discrete: 1, holding: 24, input: 1 }, readOnly: true, serve: ['coil', 'holding'], onRequest: function () { drive(false); } });
    var D = { esdOpen: true, flow: 1, levelA: 20, levelB: 30, fillingA: true, last: null, t0: null, seed: 20261210, freeze: false, values: {} };
    function rnd() { D.seed = (Math.imul(D.seed, 1664525) + 1013904223) >>> 0; return D.seed / 4294967296; }
    function noise(a) { return (rnd() * 2 - 1) * a; }
    function drive(force) {
        var tn = clock(); if (D.t0 == null) { D.t0 = tn; D.last = tn; }
        var dt = Math.max(0, Math.min(5, (tn - D.last) / 1000)), s = (tn - D.t0) / 1000;
        D.last = tn;
        if (D.freeze && !force && D.values.whp != null) { slave.coil[0] = D.esdOpen ? 1 : 0; return; }
        var target = D.esdOpen ? 1 : 0, step = dt / 10;
        D.flow = D.flow < target ? Math.min(target, D.flow + step) : Math.max(target, D.flow - step);
        var rise = 0.1 / 60 * dt * D.flow;
        if (D.fillingA) { D.levelA += rise; if (D.levelA >= 55) D.fillingA = false; }
        else { D.levelB += rise; if (D.levelB >= 55) { D.levelA = 5; D.fillingA = true; } }
        var f = D.flow, v = {
            choke: 24, whp: 850 + 150 * (1 - f) + noise(2), wht: 95 - 10 * (1 - f) + noise(0.2), dnp: 150 + 30 * f + noise(1),
            surgeP: 150 + noise(1), surgeT: 85 + noise(0.2), surgeL: 50 + 10 * Math.sin(2 * Math.PI * s / 300),
            gtA: D.levelA + noise(0.005), gtB: D.levelB + noise(0.005), dp: f <= 0 ? 0 : Math.max(0, 45 * f * f + noise(0.3)), ps: 145 + noise(0.5), ts: 80 + noise(0.2)
        };
        D.values = v;
        slave.coil[0] = D.esdOpen ? 1 : 0;
        POINTS.forEach(function (p) {
            var P = ROLE[p[0]]; if (P.table !== 'holding') return;
            var a = P.plc - 40001, x = v[P.role];
            if (P.type === 'int16') x = Math.max(-32768, Math.min(32767, Math.round(x / P.scale.gain)));
            slave.setValue('holding', a, P.type, P.order || 'ABCD', x);
        });
    }
    D.drive = function () { drive(true); };
    D.trip = function () { D.esdOpen = false; D.lastCommand = 'trip'; };
    D.reset = function () { D.esdOpen = true; D.lastCommand = 'reset'; };
    D.restart = function () { D.esdOpen = true; D.flow = 1; D.levelA = 20; D.levelB = 30; D.fillingA = true; D.last = null; D.t0 = null; D.seed = 20261210; D.values = {}; };
    slave.driver = D;
    return slave;
}
if (M.SIM_PROFILES) M.SIM_PROFILES[KIND] = function () { return createDemoSlave(); };

// 5.6.3: a configuration made with the 5.6.2 plain template has STT / STD / ANNP unlinked (no app variable then). liveLinks(cfg)
// → the unlinked tags that are those points — name = an optional template prefix + STT / STD / ANNP, a unit that converts to the
// variable, the variable not linked by another tag — as [{id, name, link, label}]; linkLive() links them in the stored
// configuration (one save, only on request; a configuration without such tags is never changed).
// SURGE_T is the same reading in the full template, which left it unlinked up to release 6.1.1.
var LIVE_LINKS = { STT: 'surge_t', STD: 'surge_dp', ANNP: 'ann_p', SURGE_T: 'surge_t' };
function liveLinks(cfgIn) {
    var c = cfgIn || M.getConfig(), used = {}, out = [];
    (c.tags || []).forEach(function (t) { if (t.link) used[t.link] = 1; });
    (c.tags || []).forEach(function (t) {
        if (!t || t.link) return;
        var m = /^([A-Z0-9_]{0,12}?)(STT|STD|ANNP|SURGE_T)$/i.exec(String(t.name || '')), key = m ? LIVE_LINKS[m[2].toUpperCase()] : null, V = key ? M.VAR_BY_KEY[key] : null;
        if (!V || used[key] || t.type === 'bool' || !M.unitFits(t.unit, V.cat) || !t.unit) return;
        used[key] = 1; out.push({ id: t.id, name: t.name, link: key, label: V.label });
    });
    return out;
}
function linkLive() {
    var c = M.getConfig(), l = liveLinks(c), by = {};
    if (!l.length) return { ok: false, linked: [] };
    l.forEach(function (x) { by[x.id] = x.link; });
    c.tags.forEach(function (t) { if (by[t.id]) t.link = by[t.id]; });
    M.saveConfig(c);
    return { ok: true, linked: l };
}
// ─── 5.6.6: surge tank gas through an orifice plate (AGA-3), from the linked STP / STD / STT ─────────────────────────────
// The plain "Surge tank" template links STP → surge_p (psig), STT → surge_t (°F once the station converts the tag unit) and
// STD → surge_dp (inH2O at 60 °F). With a small manual entry — orifice bore, meter run / pipe ID, gas SG (default 0.65), an
// optional atmosphere (default: the site setting, else 14.696 psia); flange taps fixed — the surge tank gas rate is the SAME
// AGA-3 path as the low gas skid: orificeRate() → gasRate() → agaInput() → WTS_aga3_compute (k 1.3, μ 0.011 cP, ideal SG,
// Sutton + DAK, base conditions from the Std setting). A beta outside 0.10–0.75 is a warning here (the engine computes it and
// notes the range). Per-well key wts_live_orifice (JSON; project files, switches with the well — not a JOB_KEY). A second
// poll-loop deriver ('surgeOrifice') runs on the poll of the device that carries the STD tag and only while the key exists:
// CALC_ORF_GAS_RATE (Mscf/d) and CALC_ORF_GAS_CUM (Mscf, trapezoids since the entry was saved, gaps over holdMs not bridged)
// for the historian, the Mini WellOS CSV log and station.derived(). Screening estimate — not a custody-transfer measurement.
var ORF_KEY = 'wts_live_orifice', ORF_KIND = 'surgeOrifice', ORF_SG = 0.65, ORF_RATE = 'CALC_ORF_GAS_RATE', ORF_CUM = 'CALC_ORF_GAS_CUM';
var ORF_CALC = [[ORF_RATE, 'Surge tank gas rate (orifice, AGA-3)', 'Mscf/d'], [ORF_CUM, 'Surge tank cumulative gas (orifice)', 'Mscf']];
var ORF_TOT = 'calc:' + ORF_RATE;
// the totalizer lives in the device-wide totals (wtspref_live_totals) while the entry is per well: ORF_TOTFOR (a device key) holds
// the `since` of the entry the total was started for; another entry (well switch, project open) restarts the total at its next poll
var ORF_TOTFOR = 'wtspref_live_orifice_tot';
function totForGet() { var s = ls(); try { return s ? s.getItem(ORF_TOTFOR) : null; } catch (e) { return null; } }
function totTag(since) { return isNum(since) ? String(since) : '-'; }      // an entry without a time (hand-edited) keeps one total
function totForSet(since) { try { M.lsWrite(ORF_TOTFOR, totTag(since)); } catch (e) {} }
function totFor(o) { return !!o && totForGet() === totTag(o.since); }
var _orc = { raw: undefined, obj: null }, ORF_LAST = null;
function orfRaw() { var s = ls(); try { return s ? s.getItem(ORF_KEY) : null; } catch (e) { return null; } }
function orfNorm(o) {
    if (!o || typeof o !== 'object') return null;
    var r = { v: 1, bore_in: optN(o.bore_in), pipeId_in: optN(o.pipeId_in), sg: optN(o.sg), patm_psia: optN(o.patm_psia), tap: 'flange', since: optN(o.since) };
    ['bore_in', 'pipeId_in', 'sg', 'patm_psia'].forEach(function (k) { if (r[k] != null && !(r[k] > 0)) r[k] = null; });
    return r;
}
function orfGet() {
    var raw = orfRaw();
    if (raw === _orc.raw) return clone(_orc.obj);
    var o = null; try { o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
    _orc = { raw: raw, obj: orfNorm(o) };
    return clone(_orc.obj);
}
// orfCheck(entry) → {errors[] (refused), warn[] (beta), beta}: the ranges of validateSkid; empty fields are allowed (the rate then
// says what is missing); the SG defaults to 0.65
function orfCheck(o) {
    var e = [], d = o.bore_in, D = o.pipeId_in, sg = o.sg == null ? ORF_SG : o.sg, pa = o.patm_psia;
    if (d != null && !(d >= 0.05 && d <= 30)) e.push('The orifice bore must be 0.05–30 in');
    if (D != null && !(D >= 0.5 && D <= 48)) e.push('The meter run / pipe ID must be 0.5–48 in');
    if (d != null && D != null && !(D > d)) e.push('The pipe ID must be larger than the orifice bore — are they swapped?');
    if (!(sg >= 0.55 && sg <= 2.0)) e.push('The gas SG must be 0.55–2.0 (air = 1)');
    if (pa != null && !(pa >= 4 && pa <= 16)) e.push('The atmospheric pressure must be 4–16 psia');
    var beta = d != null && D != null && D > 0 ? d / D : null, w = [];
    if (beta != null && D > d && !(beta >= 0.10 && beta <= 0.75)) w.push('Beta (bore ÷ pipe ID) is ' + beta.toFixed(3) + ': outside the AGA-3 range 0.10–0.75');
    return { errors: e, warn: w, beta: beta };
}
// orificeSave(patch, {t}) → {ok, errors[], warn[], entry}: every field a number or empty (NaN refused); applies from now and the
// cumulative surge tank gas restarts (the entry's `since`)
function orificeSave(patch, o) {
    o = o || {}; patch = patch || {};
    var bad = [];
    ['bore_in', 'pipeId_in', 'sg', 'patm_psia'].forEach(function (k) { var x = patch[k]; if (x !== '' && x != null && !isNum(+x)) bad.push(k); });
    if (bad.length) return { ok: false, errors: ['Enter numbers only (' + bad.map(function (k) { return { bore_in: 'orifice bore', pipeId_in: 'pipe ID', sg: 'gas SG', patm_psia: 'atmospheric pressure' }[k]; }).join(', ') + ')'], warn: [] };
    var t = isNum(o.t) ? o.t : Date.now();
    var en = orfNorm({ bore_in: patch.bore_in, pipeId_in: patch.pipeId_in, sg: patch.sg, patm_psia: patch.patm_psia, since: t });
    ['bore_in', 'pipeId_in', 'sg', 'patm_psia'].forEach(function (k) { var x = patch[k]; if (x !== '' && x != null && !(+x > 0)) bad.push(k); });
    var c = orfCheck(en);
    if (bad.length) c.errors.unshift('Values must be above 0');
    if (c.errors.length) return { ok: false, errors: c.errors, warn: c.warn };
    M.lsWrite(ORF_KEY, JSON.stringify(en));
    _orc = { raw: undefined, obj: null };
    if (M.totals && typeof M.totals.reset === 'function') { try { M.totals.reset(ORF_TOT); } catch (e) {} }
    totForSet(en.since);
    fire('wts:live-orifice-changed', { entry: clone(en) });
    return { ok: true, errors: [], warn: c.warn, beta: c.beta, entry: clone(en) };
}
function orificeClear() {
    if (typeof G.WTS_lsRemove === 'function') { try { G.WTS_lsRemove(ORF_KEY); } catch (e) {} } else M.lsWrite(ORF_KEY, '');
    _orc = { raw: undefined, obj: null };
    fire('wts:live-orifice-changed', { entry: null });
    return true;
}
// orificeRate({bore_in, pipeId_in, sg, patm_psia}, hw inH2O, Ps psig, Tf °F) → gasRate()'s result + beta: the low gas skid's AGA-3
// path on a skid built from the entry (flange taps, defaults of defaultSkid()), a beta outside 0.10–0.75 a warning
function orificeRate(o, hw, ps, tf) {
    o = o || {};
    var k = defaultSkid(), d = optN(o.bore_in), D = optN(o.pipeId_in);
    k.bore_in = d; k.pipeId_in = D; k.sg = optN(o.sg) != null ? +o.sg : ORF_SG; k.patm_psia = optN(o.patm_psia);
    var beta = d > 0 && D > 0 ? d / D : null;
    if (d == null) return { v: null, q: 'nosetup', note: 'enter the orifice bore', notes: [], warn: [], beta: beta };
    if (D == null) return { v: null, q: 'nosetup', note: 'enter the meter run / pipe ID', notes: [], warn: [], beta: beta };
    var r = gasRate(k, hw, ps, tf, { betaWarn: true });
    r.beta = beta;
    return r;
}
// orificeInputs(S) → the linked readings {dp, ps, tf} (station getVar shape + unit | null), their worst quality, missing[] and warn[].
// STP / STT are taken from the device of the tag linked to surge_dp (STD) — a tag linked on another device (e.g. the simulator demo's
// SURGE_P kept by the 5.6.2 linkSkipped rule beside a plain template added with 'add' / 'replaceSame') is used only with a warning,
// and never when that device is a built-in simulator (transport sim): the rate then names the link to change instead
function devOf(cfg, id) { return ((cfg && cfg.devices) || []).filter(function (d) { return d.id === id; })[0] || null; }
function tagOf(cfg, id) { return ((cfg && cfg.tags) || []).filter(function (t) { return t.id === id; })[0] || null; }
function linkedOn(S, cfg, key, dev) {
    var best = null;
    ((cfg && cfg.tags) || []).forEach(function (tg) {
        if (tg.link !== key || tg.device !== dev) return;
        var r = typeof S.value === 'function' ? S.value(tg.id) : null; if (!r) return;
        var c = { value: r.canon, q: r.unitErr ? 'bad' : r.q, ts: r.ts, tag: tg.name, tagId: tg.id, unit: tg.unit, unitErr: r.unitErr, err: r.unitErr ? (r.unitMsg || 'unit mismatch') : r.err };
        if (!best || (best.q !== 'good' && c.q === 'good')) best = c;
    });
    return best;
}
function orificeInputs(S) {
    var g = function (k) { try { return S && typeof S.getVar === 'function' ? S.getVar(k) : null; } catch (e) { return null; } };
    var cfg = null; try { cfg = S && typeof S.config === 'function' ? S.config() : null; } catch (e) { cfg = null; }
    var dp = g('surge_dp'), dpTag = dp && cfg ? tagOf(cfg, dp.tagId) : null, dpDev = dpTag ? devOf(cfg, dpTag.device) : null;
    if (dp) dp.unit = dpTag ? dpTag.unit : undefined;
    var I = { dp: dp, ps: null, tf: null }, q = [], miss = [], warn = [], refuse = [];
    var LAB = { ps: ['surge_p', 'STP (surge tank pressure)', 'Surge tank pressure (STP)'], tf: ['surge_t', 'STT (surge tank temperature)', 'Surge tank temperature (STT)'] };
    Object.keys(LAB).forEach(function (k) {
        var L = LAB[k], x = null;
        if (dpDev) x = linkedOn(S, cfg, L[0], dpDev.id);
        if (!x) {
            x = g(L[0]);
            var xt = x && cfg ? tagOf(cfg, x.tagId) : null, xd = xt ? devOf(cfg, xt.device) : null;
            if (x) x.unit = xt ? xt.unit : undefined;
            if (x && dpDev && xd && xd.id !== dpDev.id) {
                if (xd.transport === 'sim') {
                    refuse.push(L[2] + ' is linked to ' + x.tag + ' on the simulator device ' + xd.name + ' — link the ' + L[1].split(' ')[0] + ' tag of ' + dpDev.name + ' to it on the Modbus page');
                    x = null;
                } else warn.push(L[2] + ' comes from ' + x.tag + ' on ' + xd.name + ', not from ' + dpDev.name + ' (the STD device)');
            }
        }
        I[k] = x;
    });
    [['dp', 'STD (surge tank differential)'], ['ps', LAB.ps[1]], ['tf', LAB.tf[1]]].forEach(function (x) {
        var r = I[x[0]]; if (!r) { miss.push(x[1]); q.push('unmapped'); return; }
        q.push(r.q === 'init' ? 'init' : r.q);
    });
    return { I: I, q: worst(q), missing: miss, warn: warn, refuse: refuse };
}
// absGauge(unit, psig, patm) → a static pressure read from an ABSOLUTE tag (psia, kPa(a), bar(a) …: the station gauges it against the
// fixed 14.696 psia) taken back to gauge against the atmosphere AGA-3 uses (Pf1 = Ps + Patm) — as canonOf('ps') does for the skid
function absGauge(unit, ps, patm) {
    if (!isNum(ps) || unit == null) return ps;
    var z = null; try { z = M.toCanonical(0, unit, 'pressureG'); } catch (e) { z = null; }
    return isNum(z) && z < 0 && isNum(patm) ? (ps - z) - patm : ps;
}
// orificeEval(entry, S) → {v, q, note, warn[], notes[], beta, hw, ps, tf, missing[]} at the readings the station holds now (the
// quality follows its inputs, so a paused station turns the rate stale)
function orificeEval(o, S) {
    var X = orificeInputs(S), I = X.I, r;
    var hw = I.dp && isNum(I.dp.value) ? I.dp.value : null, ps = I.ps && isNum(I.ps.value) ? I.ps.value : null, tf = I.tf && isNum(I.tf.value) ? I.tf.value : null;
    if (I.ps) ps = absGauge(I.ps.unit, ps, baseFor({ patm_psia: o ? optN(o.patm_psia) : null }).Patm);
    if (X.refuse.length) r = { v: null, q: 'unmapped', note: X.refuse.join('; '), notes: [], warn: [] };
    else if (X.missing.length) r = { v: null, q: 'unmapped', note: 'link ' + X.missing.join(', ') + ' (Modbus page, + Add, From a template…, Surge tank)', notes: [], warn: [] };
    else if (X.q === 'good' || X.q === 'stale') { r = orificeRate(o, hw, ps, tf); if (r.q === 'good' && X.q === 'stale') r.q = 'stale'; }
    else r = { v: null, q: X.q, note: 'surge tank reading ' + (X.q === 'init' ? 'not read yet' : X.q), notes: [], warn: [] };
    if (r.beta === undefined) r.beta = o && o.bore_in > 0 && o.pipeId_in > 0 ? o.bore_in / o.pipeId_in : null;
    if (X.warn.length) r.warn = X.warn.concat(r.warn || []);
    r.hw = hw; r.ps = ps; r.tf = tf; r.missing = X.missing; r.tags = { dp: I.dp ? I.dp.tag : null, ps: I.ps ? I.ps.tag : null, tf: I.tf ? I.tf.tag : null };
    return r;
}
// the device of the tag linked to surge_dp (the deriver runs on that device's poll only)
function orfDevice(S, cfg) {
    var x = null; try { x = S && S.getVar ? S.getVar('surge_dp') : null; } catch (e) { x = null; }
    if (!x || !x.tagId) return null;
    var t = ((cfg && cfg.tags) || []).filter(function (tg) { return tg.id === x.tagId; })[0];
    return t ? t.device : null;
}
function orificeCum() {
    var T = M.totals, x = T && typeof T.get === 'function' ? T.get(ORF_TOT) : null;
    if (!x || !totFor(orfGet())) return null;          // no total, or the total of another entry (restarts at the next poll)
    var span = isNum(x.lastT) && isNum(x.since) ? x.lastT - x.since : 0;
    var cov = Math.max(0, span - (x.gapMs || 0)), lr = ORF_LAST && ORF_LAST.rate;
    return { mscf: !x.vol && !(cov > 0) && !(lr && isNum(lr.v)) ? null : x.vol * 1000, since: x.since, spanMs: span, coveredMs: cov, gaps: x.gaps || 0 };
}
function deriveOrifice(ctx) {
    var o = orfGet();
    if (!o || !ctx || !ctx.S || !ctx.dev || orfDevice(ctx.S, ctx.cfg) !== ctx.dev.id) return null;
    var t = ctx.t, r = orificeEval(o, ctx.S), T = M.totals, tot = null;
    if (T && typeof T.reset === 'function' && !totFor(o)) { try { T.reset(ORF_TOT, t); } catch (e) {} totForSet(o.since); }
    var good = isNum(r.v) && (r.q === 'good' || r.q === 'stale');
    if (T && typeof T.add === 'function') tot = T.add(ORF_TOT, ORF_RATE, 'gasRate', t, good ? r.v / 1000 : null, holdMs(ctx.dev), 'trap');
    var cum = tot ? tot.vol * 1000 : null, values = {};
    if (!cum && !isNum(r.v) && !(tot && tot.lastT - tot.since > (tot.gapMs || 0))) cum = null;       // nothing added up yet: no total
    values[ORF_RATE] = { v: isNum(r.v) ? r.v : null, q: r.q, ts: t, unit: 'Mscf/d', note: r.note || '', beta: r.beta, warn: r.warn || [], notes: r.notes || [] };
    values[ORF_CUM] = { v: cum, q: cum === null ? r.q === 'good' ? 'bad' : r.q : 'good', ts: t, unit: 'Mscf', note: '' };
    var dn = ctx.dev.name + ' (calculated)', samples = [];
    if (r.q !== 'nosetup' && r.q !== 'unmapped') ORF_CALC.forEach(function (c) {
        var x = values[c[0]]; samples.push({ tag: c[0], device: dn, t: t, v: x.v, q: x.q === 'init' ? 'bad' : x.q, raw: null, unit: c[2], desc: c[1] + ' — screening estimate, calculated' });
    });
    ORF_LAST = { t: t, rate: values[ORF_RATE], cum: cum, entry: o };
    G.WTS_state = G.WTS_state || {};
    G.WTS_state.liveOrifice = { gas_mscfd: values[ORF_RATE].v, q: r.q, beta: r.beta, cum_mscf: cum, ts: t };
    return { values: values, samples: samples };
}
M.registerDeriver(ORF_KIND, deriveOrifice);
var ORIFICE = {
    KEY: ORF_KEY, SG_DEFAULT: ORF_SG, RATE: ORF_RATE, CUM: ORF_CUM, TOTAL_KEY: ORF_TOT, CALC: ORF_CALC.map(function (c) { return { name: c[0], label: c[1], unit: c[2] }; }),
    get: orfGet, save: orificeSave, clear: orificeClear, check: function (o) { return orfCheck(orfNorm(o) || {}); }, rate: orificeRate, evaluate: orificeEval,
    inputs: orificeInputs, cumulative: orificeCum, derive: deriveOrifice,
    // linked(S | cfg) → surge_dp is linked to a tag (the card is offered); active(S) → linked and an entry is stored
    linked: function (S) { try { var c = S && typeof S.config === 'function' ? S.config() : (S && S.tags ? S : M.getConfig()); return (c.tags || []).some(function (t) { return t.link === 'surge_dp'; }); } catch (e) { return false; } },
    active: function (S) { return !!orfGet() && ORIFICE.linked(S); },
    // current(S) → orificeEval with the stored entry while active, else null (the callers then show exactly what they did before)
    current: function (S) { var o = orfGet(); return o && S && ORIFICE.linked(S) ? orificeEval(o, S) : null; },
    last: function () { return ORF_LAST ? clone(ORF_LAST) : null; }
};

// ─── 5.6.8: display unit of the surge tank / skid gas rate (imperial) ───────
// The engines stay in Mscf/d (and Mscf cumulative); the owner's default display is scf/d (scf). Device preference
// wtspref_gas_rate_unit: 'scfd' (default) | 'mscfd' | 'mmscfd'. Metric is untouched (the callers keep their metric path).
var GU_KEY = 'wtspref_gas_rate_unit';
var GU = { scfd: { u: 'scf/d', cu: 'scf', k: 1000, dp: 0 }, mscfd: { u: 'Mscf/d', cu: 'Mscf', k: 1, dp: null }, mmscfd: { u: 'MMscf/d', cu: 'MMscf', k: 0.001, dp: 4 } };
function gasUnit() { var s = ls(), v = null; try { v = s ? s.getItem(GU_KEY) : null; } catch (e) { v = null; } return GU[v] ? v : 'scfd'; }
function setGasUnit(k) { if (!GU[k]) return false; M.lsWrite(GU_KEY, k); return true; }
function gasNum(x, dp) {
    if (!isNum(x)) return '—';
    if (dp == null) return M.fmtLive ? M.fmtLive(x) : String(x);
    var NF = G.WTS_numFormat, dc = false; try { dc = !!(NF && NF.decimalComma && NF.decimalComma()); } catch (e) { dc = false; }
    var t = x.toFixed(dp), parts = t.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, dc ? ' ' : ',');
    return parts.join(dc ? ',' : '.');
}
// gasRateDisp(mscfd) → {t, u} in the chosen unit; gasCumDisp(mscf) → {t, u}
function gasRateDisp(mscfd) { var g = GU[gasUnit()]; return { t: isNum(mscfd) ? gasNum(mscfd * g.k, g.dp) : '—', u: g.u, v: isNum(mscfd) ? mscfd * g.k : null }; }
function gasCumDisp(mscf) { var g = GU[gasUnit()]; return { t: isNum(mscf) ? gasNum(mscf * g.k, g.dp) : '—', u: g.cu, v: isNum(mscf) ? mscf * g.k : null }; }

G.WTS_liveSpread = {
    gasUnit: gasUnit, setGasUnit: setGasUnit, gasRateDisp: gasRateDisp, gasCumDisp: gasCumDisp, GAS_UNITS: GU, GAS_UNIT_KEY: GU_KEY,
    VERSION: '1.0.0', KEY: KEY, KIND: KIND, TEMPLATES: TEMPLATES, TEMPLATE_KEYS: ['surgeGauge', ST_KIND], ROLES: ROLE, CALC: CALC.map(function (c) { return { name: c[0], label: c[1], unit: c[2] }; }),
    GAP_MS: GAP_MS, holdMs: holdMs, FILL_WINDOW_MS: FILL_WIN_MS, INH2O_PER_PSI: INH2O_PSI,
    build: build, apply: apply, undo: undo, get: get, bind: bind, unbind: unbind, saveSkid: saveSkid, saveGauge: saveGauge,
    validateSkid: validateSkid, defaultSkid: defaultSkid, defaultGauge: defaultGauge, fillRate: fillRate, volume: volume,
    baseFor: baseFor, agaInput: agaInput, gasRate: gasRate, derive: derive, calcName: calcName, addrFor: addrFor, resolveTags: resolveTags, canon: canonOf,
    defaultTransport: defaultTransport, createDemoSlave: createDemoSlave,
    liveLinks: liveLinks, linkLive: linkLive,
    orificeRate: orificeRate, orifice: ORIFICE,
    demoSlave: function () { return M.virtualSlave ? M.virtualSlave(KIND) : null; },
    last: function () { return LAST ? Object.assign({}, LAST) : null; },
    // active() → the bound spread when its device exists in the stored Modbus config, else null
    active: function () { var sp = get(); if (!sp) return null; var c = M.getConfig(); return c.devices.some(function (d) { return d.id === sp.device; }) ? sp : null; }
};
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, L = G.WTS_liveSpread;
    if (!L) return;
    var t = [], v = []; for (var i = 0; i <= 60; i++) { t.push(i * 5000); v.push(10 + 0.1 / 60 * i * 5); }
    var fr = L.fillRate(t, v), ok = L.TEMPLATES.surgeGauge.points.length === 13 && fr.slope != null && Math.abs(fr.slope * 1.67 * 24 - 240.48) < 1e-6;
    if (typeof console !== 'undefined') console[ok ? 'log' : 'warn']('[61-modbus-surge] self-test ' + (ok ? 'passed' : 'FAILED'));
})();
