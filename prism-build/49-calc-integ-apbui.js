// =============================================================================
// WTS — 49-calc-integ-apbui.js  (Round 9; release 5.2 lane 5.2/L3 — tab ⑤ "Annulus pressure" of the Well Integrity page)
// helper module: does not add a page to window.WTS_calcRegistry (Round 9). It sorts BEFORE the page file 49-calc-integrity.js, so
// WTS_integrity_ext is merge-created here (the page never replaces it).
// -----------------------------------------------------------------------------
// The page extension WTS_integrity_ext.apb (docs/V5X-PLAN.md §5.2.4 / §5.2.5): {tabHtml(n), render(ctx), act(a, btn), change(el), notes(),
// csv(), reset()} plus worst() / last() for the page summary. Self-sufficient: it needs no context from the page host (ctx may be undefined),
// reads the well model through WTS_wp_model.read() and writes ONLY through WTS_integrity_page.write({apb}) (the one 5.2 sub-key writer).
//   • card "Annulus pressure — set-up" (page scalars, autosaved to wts_page_integrity): ig_apb_p0 (initial annulus pressure, pressureG),
//     ig_apb_t0 (initial mean annulus temperature, temperature; blank = the 'set' step of the annulus temperatures, else the geotherm),
//     ig_apb_gasz (gas cap z: real | ideal), ig_apb_gassg (gas cap gravity; blank = the well's gas gravity).
//   • card "Annuli and steps" (data-no-persist: model-backed, refilled from the stored record on every render): per annulus A / B / C
//     include, volume (blank = from the strings), fluid, α, c, gas cap volume, ballooning, open; the chain (heat ΔT, operating step, bleed to,
//     top up to), ≤ 20 rows, Add / Remove.
//   • results #ig_apb_res: rbox "Annulus pressure build-up" — per annulus the chain table, the limits (MAASP from the 5.0 card, outer burst,
//     inner collapse, allowable, margin) and one ✓ / ⚠ / ✗ verdict line; the provisional label and "screening — not a design certification".
// Units: pressures pressure / pressureG, temperatures temperature / tempDelta, volumes volume, c compressibility; α (1/°F ↔ 1/°C) converted
// here (no 22-units category). No timers, polling or function wrapping.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var STUB = 'WTS_integrity_ext.apb';
    var X = G.WTS_integrity_ext = G.WTS_integrity_ext || {};   // merge, never replace
    var NAMES = ['A', 'B', 'C'];
    var FLUIDS = [['water', 'Water'], ['brine', 'Brine (counts as water)'], ['oil', 'Base oil (enter α, c)'], ['custom', 'Custom (enter α, c)']];
    var BAL = [['thin', 'Thin wall (default)'], ['lame', 'Lamé thick wall (provisional)'], ['off', 'Off (rigid)']];
    var KINDS = [['heat', 'Heat / cool ΔT'], ['step', 'Operating step'], ['bleed', 'Bleed to'], ['topup', 'Top up to']];
    var MAXCH = 20;
    var last = null;

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _byId(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
    function _U() { return G.WTS_units || null; }
    function _metric() { var U = _U(); try { return !!U && (typeof U.getSystem === 'function' ? U.getSystem() : U.system) === 'metric'; } catch (e) { return false; } }
    // canonical (field) ↔ display for a category; 'alpha' = 1/°F ↔ 1/°C (×1.8)
    function _dv(v, cat) {
        if (!_fin(v)) return v;
        if (!_metric()) return v;
        if (cat === 'alpha') return v * 1.8;
        var U = _U(); return U && typeof U.convertCategory === 'function' ? U.convertCategory(v, cat, 'imperial', 'metric') : v;
    }
    function _fromD(v, cat) {
        if (!_fin(v) || !_metric()) return v;
        if (cat === 'alpha') return v / 1.8;
        var U = _U(); return U && typeof U.convertCategory === 'function' ? U.convertCategory(v, cat, 'metric', 'imperial') : v;
    }
    function _lab(cat, imp) {
        if (cat === 'alpha') return _metric() ? '1/°C' : '1/°F';
        var U = _U(); if (!U || typeof U.label !== 'function') return imp;
        var l = U.label(cat); return l || imp;
    }
    function _parse(s) {
        var t = String(s == null ? '' : s).trim(); if (!t) return null;
        var NF = G.WTS_numFormat, v = (NF && typeof NF.parse === 'function') ? NF.parse(t) : parseFloat(t.replace(',', '.'));
        return _fin(v) ? v : null;
    }
    function _fmt(v, dp) {
        if (!_fin(v)) return '—';
        var NF = G.WTS_numFormat;
        if (NF && typeof NF.format === 'function') { try { return NF.format(v, 0, dp); } catch (e) { /* plain */ } }
        return String(Math.round(v * Math.pow(10, dp)) / Math.pow(10, dp));
    }
    function _sci(v) { if (!_fin(v)) return '—'; var s = v.toExponential(4); var NF = G.WTS_numFormat; return (NF && typeof NF.decimalComma === 'function' && NF.decimalComma()) ? s.replace('.', ',') : s; }
    function _inVal(v, cat) { if (!_fin(v)) return ''; var d = _dv(v, cat); return Math.abs(d) > 0 && Math.abs(d) < 1e-3 ? _sci(d) : _fmt(Math.round(d * 1e6) / 1e6, 6).replace(/[   ]/g, ''); }

    function _model() { var M = G.WTS_wp_model; try { return M && typeof M.read === 'function' ? M.read() : null; } catch (e) { return null; } }
    function _apbRec() { var M = _model(), I = M && _isObj(M.integrity) ? M.integrity : {}; return _isObj(I.apb) ? _clone(I.apb) : { annuli: [], chain: [] }; }
    function _write(apbRec) {
        var P = G.WTS_integrity_page;
        if (!P || typeof P.write !== 'function') return { ok: false, code: 'MISSING_ENGINE', errors: ['the integrity writer is not loaded'] };
        return P.write({ apb: apbRec });
    }

    // ── markup ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _sel(id, opts, v, aria) { return '<select id="' + id + '" aria-label="' + _esc(aria) + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === v ? ' selected' : '') + '>' + _esc(o[1]) + '</option>'; }).join('') + '</select>'; }
    function _annRow(R, nm) { return (R.annuli || []).filter(function (a) { return _isObj(a) && a.name === nm; })[0] || null; }
    function _inc(R, nm) { return !!_annRow(R, nm) || (nm === NAMES[0] && !(R.annuli || []).length); }
    function _annTable(R, M) {
        var NS = G.WTS_wp_integrity || {}, geoF = NS.apb && NS.apb.geometry;
        var rows = [
            ['on', 'Include', null], ['V', 'Volume — blank = from the strings', 'volume'], ['fl', 'Fluid', null], ['al', 'Thermal expansion α', 'alpha'],
            ['c', 'Compressibility c', 'compressibility'], ['gas', 'Gas cap volume', 'volume'], ['bal', 'Ballooning', null], ['open', 'Open to the surface', null]];
        var head = '<tr><th>Annulus</th>' + NAMES.map(function (nm) { return '<th' + (_inc(R, nm) ? '' : ' class="ig-no"') + '>' + nm + '</th>'; }).join('') + '</tr>';
        var body = rows.map(function (f) {
            var lab = _esc(f[1]) + (f[2] ? ' <span class="wp-u">(' + _esc(_lab(f[2], f[2] === 'volume' ? 'bbl' : '1/psi')) + ')</span>' : '');
            return '<tr><td>' + lab + '</td>' + NAMES.map(function (nm, i) {
                var a = _annRow(R, nm) || {}, on = _inc(R, nm), no = on ? '' : ' class="ig-no"', id = 'ig_apb_' + f[0] + '_' + nm, aria = 'Annulus ' + nm + ', ' + f[1];
                if (f[0] === 'on') return '<td><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + ' aria-label="' + _esc(aria) + '"></td>';
                if (f[0] === 'open') return '<td' + no + '><input type="checkbox" id="' + id + '"' + (a.open ? ' checked' : '') + ' aria-label="' + _esc(aria) + '"></td>';
                if (f[0] === 'fl') return '<td' + no + '>' + _sel(id, FLUIDS, a.fluid || 'water', aria) + '</td>';
                if (f[0] === 'bal') return '<td' + no + '>' + _sel(id, BAL, a.ballooning || 'thin', aria) + '</td>';
                var key = { V: 'V_bbl', al: 'alpha', c: 'c', gas: 'gasV_bbl' }[f[0]], ph = '';
                if (f[0] === 'V' && typeof geoF === 'function' && M) { var g = geoF(M, nm, {}); if (g && g.ok) ph = _fmt(_dv(g.V_bbl, 'volume'), 1); }
                return '<td' + no + '><input type="text" inputmode="decimal" id="' + id + '" value="' + _esc(_inVal(a[key], f[2])) + '"' + (ph ? ' placeholder="' + _esc(ph) + '"' : '') + ' aria-label="' + _esc(aria) + '"></td>';
            }).join('') + '</tr>';
        }).join('');
        // an annulus that is not included keeps its fields (the report reads the table whole), out of sight and out of the order of the Tab key
        body = body.replace(/(<td class="ig-no"><(?:input|select))/g, '$1 tabindex="-1"');
        return '<div class="wp-tw"><table class="dtable" id="ig_apb_ann" data-no-stack><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
    }
    function _chainTable(R, M) {
        var steps = (M && _isObj(M.integrity) && Array.isArray(M.integrity.steps) ? M.integrity.steps : []).filter(_isObj);
        var ch = Array.isArray(R.chain) ? R.chain : [];
        var rows = ch.map(function (c, i) {
            var k = c.kind, v = '';
            if (k === 'step') {
                v = '<select id="ig_apb_sv_' + i + '" aria-label="Step ' + (i + 1) + ', operating step"><option value="">—</option>' + steps.map(function (s) { return '<option value="' + _esc(s.id) + '"' + (String(s.id) === String(c.stepId) ? ' selected' : '') + '>' + _esc(String(s.id) + ' (' + s.kind + ')') + '</option>'; }).join('') + '</select>';
            } else {
                var cat = k === 'heat' ? 'tempDelta' : 'pressureG', val = k === 'heat' ? c.dT : c.to_psig;
                v = '<input type="text" inputmode="decimal" id="ig_apb_v_' + i + '" value="' + _esc(_inVal(typeof val === 'number' ? val : null, cat)) + '" aria-label="Step ' + (i + 1) + ', value"> <span class="wp-u">' + _esc(_lab(cat, k === 'heat' ? '°F' : 'psig')) + '</span>';
            }
            return '<tr><td class="num">' + (i + 1) + '</td><td>' + _sel('ig_apb_k_' + i, KINDS, k, 'Step ' + (i + 1) + ', kind') + '</td><td>' + v + '</td>' +
                '<td><button type="button" class="btn btn-secondary" data-act="apb-del" data-i="' + i + '" aria-label="Remove chain step ' + (i + 1) + '">&#10005;</button></td></tr>';
        }).join('');
        return '<div class="wp-tw"><table class="dtable" id="ig_apb_chain" data-no-stack><thead><tr><th>#</th><th>Step</th><th>Value</th><th></th></tr></thead><tbody>' +
            (rows || '<tr><td colspan="4">No step yet — add a heating step.</td></tr>') + '</tbody></table></div>' +
            '<div class="btn-row"><button type="button" class="btn btn-secondary" data-act="apb-add"' + (ch.length >= MAXCH ? ' disabled' : '') + '>+ Add step</button></div>';
    }
    function tabHtml(n) {
        if (n !== 5) return null;
        var M = _model(), R = _apbRec();
        return '<div class="card" id="ig_apb_setup"><div class="card-title">Annulus pressure — set-up</div><div class="fg wts-line">' +
            '<div class="fg-item"><label for="ig_apb_p0" data-short="Initial pressure">Initial annulus pressure (psig)</label><input type="text" inputmode="decimal" id="ig_apb_p0" value="0" data-wts-unit-cat="pressureG"><span class="wts-u0 rp-skip" id="ig_apb_p0_u">' + _esc(_lab('pressureG', 'psig')) + '</span></div>' +
            '<div class="fg-item"><label for="ig_apb_t0" data-short="Initial mean T">Initial mean annulus temperature (°F) — blank = from the steps / geotherm</label><input type="text" inputmode="decimal" id="ig_apb_t0" value="" placeholder="from steps" title="Blank: from the steps or the geotherm" data-wts-unit-cat="temperature"><span class="wts-u0 rp-skip" id="ig_apb_t0_u">' + _esc(_lab('temperature', '°F')) + '</span></div>' +
            '<div class="fg-item ig-long"><label for="ig_apb_gasz">Gas cap z-factor</label><select id="ig_apb_gasz"><option value="real" selected>Real gas (gas PVT engine)</option><option value="ideal">Ideal gas (z = 1)</option></select></div>' +
            '<div class="fg-item"><label for="ig_apb_gassg" data-short="Gas cap gravity">Gas cap gravity — blank = the well gas</label><input type="text" inputmode="decimal" id="ig_apb_gassg" value="" placeholder="well gas" title="Blank: the gravity of the well gas"></div>' +
            '</div></div>' +
            '<div class="card" id="ig_apb_card" data-no-persist><div class="card-title">Annuli and steps</div>' + _annTable(R, M) + _chainTable(R, M) + '</div>' +
            '<div id="ig_apb_res">' + _resHtml(null) + '</div>';
    }

    // ── reading the scalars (canonical through the units layer) and the run ─────────────────────────────────────────────────────────
    function _scalar(id, cat) {
        var e = _byId(id); if (!e) return null;
        // the text on screen (display units, the app number format incl. the decimal comma), converted here — the units layer's canonical
        // reader parses a decimal comma in a text field as an integer part only
        var U = _U(), t = (U && typeof U.displayValue === 'function') ? U.displayValue(e) : e.value;
        var d = _parse(t); return cat ? _fromD(d, cat) : d;
    }
    function _opts() {
        var o = {};
        var p0 = _scalar('ig_apb_p0', 'pressureG'), t0 = _scalar('ig_apb_t0', 'temperature'), sg = _scalar('ig_apb_gassg', null), z = _byId('ig_apb_gasz');
        if (_fin(p0)) o.p0_psig = p0;
        if (_fin(t0)) o.T0_F = t0;
        o.gas = { z: z && z.value === 'ideal' ? 'ideal' : 'real' };
        if (_fin(sg) && sg > 0) o.gas.sg = sg;
        return o;
    }
    function run() {
        var NS = G.WTS_wp_integrity, f = NS && typeof NS.apb === 'function' && !NS.apb.NOT_BUILT ? NS.apb : null;
        if (!f) { last = null; return null; }
        var M = _model();
        if (!M) { last = null; return null; }
        var R = _isObj(M.integrity) && _isObj(M.integrity.apb) ? M.integrity.apb : null;
        try { last = f(M, R && Array.isArray(R.chain) ? R.chain : [], _opts()); } catch (e) { last = { ok: false, errors: [String(e && e.message || e)], warnings: [], annuli: [] }; }
        return last;
    }

    // ── results ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    var VERD = { ok: ['✓', 'pass', 'var(--green)'], warn: ['⚠', 'warn', 'var(--yellow)'], needsRating: ['⚠', 'warn', 'var(--yellow)'], fail: ['✗', 'fail', 'var(--red)'] };
    function _verdictText(a) {
        var L = a.limit || {};
        if (a.open) return 'Annulus ' + a.name + ' is open to the surface: no pressure build-up.';
        var p1 = _fmt(_dv(a.pMax_psig, 'pressureG'), 0) + ' ' + _lab('pressureG', 'psig'), l1 = _fmt(_dv(L.allowable, 'pressure'), 0) + ' ' + _lab('pressure', 'psi');
        if (L.allowable != null && L.allowable <= 0) return 'Annulus ' + a.name + ': the weight of the annulus fluid alone is more than the inner string holds in collapse' + (L.innerEmpty ? ' when it is empty' : '') + '. No pressure is allowed on this annulus.';
        if (a.verdict === 'fail') return 'Annulus ' + a.name + ': the build-up ' + _fmt(_dv(a.pMax_psig, 'pressureG'), 0) + ' ' + _lab('pressureG', 'psig') + ' is above the allowable ' + _fmt(_dv(L.allowable, 'pressure'), 0) + ' ' + _lab('pressure', 'psi') + ' (' + (L.allowableBasis || '') + ').';
        if (a.verdict === 'needsRating') return L.allowable == null ? 'Annulus ' + a.name + ': no limit to check against — enter the ratings or the annulus limits.' : 'Annulus ' + a.name + ': within the limits entered, but collapse rating needed for the inner string.';
        if (a.unsure) return 'Annulus ' + a.name + ': ' + p1 + ' worked out, ' + l1 + ' allowed: not confirmed. Read the lines below.';
        var t = 'Annulus ' + a.name + ': the build-up ' + _fmt(_dv(a.pMax_psig, 'pressureG'), 0) + ' ' + _lab('pressureG', 'psig') + ' is within the allowable ' + _fmt(_dv(L.allowable, 'pressure'), 0) + ' ' + _lab('pressure', 'psi') + ', margin ' + _fmt(_dv(L.margin_psi, 'pressure'), 0) + ' ' + _lab('pressure', 'psi') + '.';
        if (a.verdict === 'warn') t += ' Check the warnings.';
        return t;
    }
    // the engine texts are in field units; the ones with numbers are written again in the page units
    function _warnText(nm, w) {
        var v = w.v || {}, P = function (x, cat) { return _fmt(_dv(x, cat), 1) + ' ' + _lab(cat, cat === 'pressureG' ? 'psig' : 'psi'); };
        var D = function (x) { return _fmt(_dv(x, 'length'), 0) + ' ' + _lab('length', 'ft'); }, T = function (x) { return _fmt(_dv(x, 'temperature'), 1) + ' ' + _lab('temperature', '°F'); };
        switch (w.code) {
            case 'NEAR_LIMIT': if (_fin(v.p) && _fin(v.lim)) return 'Annulus ' + nm + ': the highest pressure ' + P(v.p, 'pressureG') + ' is within 10 % of the allowable ' + P(v.lim, 'pressure') + '.'; break;
            case 'VOLUME_TO_SHOE': if (_fin(v.md)) return 'Annulus ' + nm + ': the volume is taken to ' + D(v.md) + ' MD (the shallower shoe); the top of cement is not modelled — enter the volume if known.'; break;
            case 'NO_PACKER': if (_fin(v.md)) return 'Annulus A: no packer depth (integrity packer or the gas-lift packer) — the annulus is taken to the tubing bottom ' + D(v.md) + ' MD.'; break;
            case 'T0_DEFAULT': if (_fin(v.T)) return 'Annulus ' + nm + ': no initial temperature (enter it, or the geotherm / annulus temperatures) — ' + T(v.T) + ' is assumed.'; break;
            case 'PROPS_EXTRAPOLATED': if (_fin(v.T) && _fin(v.p)) return 'Annulus ' + nm + ': beyond the water data (T ≤ ' + T(v.T) + ', p ≤ ' + _fmt(_dv(v.p, 'pressureA'), 0) + ' ' + _lab('pressureA', 'psia') + '). The real pressure can be higher.'; break;
        }
        return w.msg;
    }
    function _resHtml(r) {
        var NS = G.WTS_wp_integrity || {}, prov = (NS.apb && NS.apb.PROVISIONAL) || 'provisional — not verified against a published example', scr = (NS.apb && NS.apb.LABEL) || 'screening — not a design certification';
        var h = '<div class="rbox"><div class="rbox-title">Annulus pressure build-up</div>';
        if (!r) h += '<div class="rrow"><span class="rl">Status</span><span class="rv">add the annuli and a heating step</span></div>';
        else {
            (r.annuli || []).forEach(function (a) {
                h += '<div class="rrow"><span class="rl">Annulus ' + _esc(a.name) + ' volume</span><span class="rv">' + _esc(_fmt(_dv(a.V_bbl, 'volume'), 2)) + ' ' + _esc(_lab('volume', 'bbl')) + ' (' + (a.Vsource === 'user' ? 'entered' : 'from the strings') + ')</span></div>';
                if (a.props) h += '<div class="rrow"><span class="rl">α / c / c_ann</span><span class="rv">' + _esc(_sci(_dv(a.props.alpha, 'alpha'))) + ' ' + _esc(_lab('alpha')) + ' · ' + _esc(_sci(_dv(a.props.c, 'compressibility'))) + ' · ' + _esc(_sci(_dv(a.c_ann, 'compressibility'))) + ' ' + _esc(_lab('compressibility', '1/psi')) + ' (' + (a.props.source === 'user' ? 'entered' : 'water, IAPWS-IF97') + ', ballooning ' + _esc(a.ballooning) + ')</span></div>';
                if ((a.steps || []).length) {
                    h += '<div class="wp-tw"><table class="dtable"><thead><tr><th>#</th><th>Step</th><th>ΔT (' + _esc(_lab('tempDelta', '°F')) + ')</th><th>T (' + _esc(_lab('temperature', '°F')) + ')</th><th>p (' + _esc(_lab('pressureG', 'psig')) + ')</th><th>Bleed (' + _esc(_lab('volume', 'bbl')) + ')</th><th>Top-up (' + _esc(_lab('volume', 'bbl')) + ')</th><th>Note</th></tr></thead><tbody>' +
                        a.steps.map(function (s, i) {
                            return '<tr><td class="num">' + (i + 1) + '</td><td>' + _esc(s.kind) + '</td><td class="num">' + _esc(_fmt(_dv(s.dT, 'tempDelta'), 1)) + '</td><td class="num">' + _esc(_fmt(_dv(s.T_F, 'temperature'), 1)) + '</td><td class="num">' + _esc(_fmt(_dv(s.p_psig, 'pressureG'), 1)) + '</td><td class="num">' + (s.bleed_bbl ? _esc(_fmt(_dv(s.bleed_bbl, 'volume'), 3)) : '') + '</td><td class="num">' + (s.topUp_bbl ? _esc(_fmt(_dv(s.topUp_bbl, 'volume'), 3)) : '') + '</td><td>' +
                                (s.vacuum ? 'vacuum — floored at 0 ' + _esc(_lab('pressureG', 'psig')) + ' (assumption)' : '') + '</td></tr>';
                        }).join('') + '</tbody></table></div>';
                }
                var L = a.limit;
                if (L) {
                    h += '<div class="rrow"><span class="rl">MAASP (Nodal Analysis, Annuli)</span><span class="rv">' + (L.maasp == null ? 'not entered' : _esc(_fmt(_dv(L.maasp, 'pressure'), 1)) + ' ' + _esc(_lab('pressure', 'psi')) + ' (' + _esc(L.governing || '') + ')') + '</span></div>' +
                        '<div class="rrow"><span class="rl">Outer string burst / inner string collapse</span><span class="rv">' + (L.burstOuter == null ? '—' : _esc(_fmt(_dv(L.burstOuter, 'pressure'), 0))) + ' / ' + (L.collapseInner == null ? 'collapse rating needed' : _esc(_fmt(_dv(L.collapseInner, 'pressure'), 0))) + ' ' + _esc(_lab('pressure', 'psi')) + '</span></div>' +
                        '<div class="rrow"><span class="rl">Allowable (governing)</span><span class="rv">' + (L.allowable == null ? '—' : _esc(_fmt(_dv(L.allowable, 'pressure'), 1)) + ' ' + _esc(_lab('pressure', 'psi')) + ' (' + _esc(L.allowableBasis || '') + ')') + '</span></div>';
                }
                if (a.verdict) { var v = VERD[a.verdict] || VERD.warn; h += '<div class="wp-v ' + v[1] + '" style="color:' + v[2] + '">' + v[0] + ' ' + _esc(_verdictText(a)) + '</div>'; }
                (a.warnings || []).forEach(function (w) { if (w.code !== 'COLLAPSE_RATING_NEEDED') h += '<div class="wp-v warn" style="color:var(--yellow)">⚠ ' + _esc(_warnText(a.name, w)) + '</div>'; });
            });
            (r.errors || []).forEach(function (e) { h += '<div class="wp-v fail" style="color:var(--red)">✗ ' + _esc(e) + '</div>'; });
        }
        // the report keeps a titled note only up to 600 characters: pack the lines whole into boxes of ≤ 580 (5.2 integration)
        var nb = [], nc = ''; notes().forEach(function (x) { if (nc && (nc + ' ' + x).length > 580) { nb.push(nc); nc = x; } else nc = nc ? nc + ' ' + x : x; }); if (nc) nb.push(nc);
        h += '<section class="wts-fold" data-ig-fold="apb"><button type="button" class="wts-fold-b"><span class="wts-fold-t">Method and limits</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">'; nb.forEach(function (x) { h += '<div style="margin-top:4px"><b>Notes</b> ' + _esc(x) + '</div>'; }); h += '</div></section>';
        h += '<div class="wp-v warn" style="color:var(--yellow)">⚠ ' + _esc(prov) + ' — ' + _esc(scr) + '.</div></div>';
        return h;
    }

    // ── extension hooks ────────────────────────────────────────────────────────────────────────────────────────────────────────────
    // render(ctx): on the page the results go into the host slot ctx.box('apb') (= #ig_apb_res moved into #ig_res, so they stay visible on every
    // tab and reach the report and the "Well Integrity Check" template) and the worst annulus is handed to WTS_state.integrity.apb.worst
    // (5.2 integration: the box sat in the hidden tab-⑤ pane and the worst value was never published); without a host the tab keeps its own box
    function render(ctx) {
        var hb = null;
        try { hb = ctx && typeof ctx.box === 'function' ? ctx.box('apb') : null; } catch (e) { hb = null; }
        if (hb) {
            var old = _byId('ig_apb_res');
            if (old && !(hb.contains && hb.contains(old)) && old.parentNode) old.parentNode.removeChild(old);
            if (!_byId('ig_apb_res')) hb.innerHTML = '<div id="ig_apb_res"></div>';
        }
        _render(false);
        if (ctx && ctx.state && typeof ctx.state === 'object') { try { ctx.state.apb = ctx.state.apb || {}; ctx.state.apb.worst = worst(); } catch (e) { /* the page publishes null */ } }
    }
    // force: rebuild the card even when a control inside it has the focus (structural edits: include, step kind, add / remove)
    function _render(force) {
        var card = _byId('ig_apb_card'); if (!card) return;
        var U = _U();
        if (U && typeof U.tagInput === 'function') { U.tagInput('ig_apb_p0', 'pressureG'); U.tagInput('ig_apb_t0', 'temperature'); }
        [['ig_apb_p0_u', 'pressureG', 'psig'], ['ig_apb_t0_u', 'temperature', '°F']].forEach(function (x) { var e = _byId(x[0]); if (e) e.textContent = _lab(x[1], x[2]); });      // these two take any text, so the kit puts no unit button beside them
        var M = _model(), R = _apbRec(), ae = (typeof document !== 'undefined') ? document.activeElement : null;
        if (force || !(ae && ae.id && ae.id.indexOf('ig_apb_') === 0 && card.contains && card.contains(ae))) card.innerHTML = '<div class="card-title">Annuli and steps</div>' + _annTable(R, M) + _chainTable(R, M);
        var box = _byId('ig_apb_res'); if (box) box.innerHTML = _resHtml(run());
        _dress();
    }
    function _dress() { var P = G.WTS_integrity_page; if (P && typeof P.dress === 'function') P.dress(); }
    function _rebuild() {
        // the stored rows from the controls (the one row edited is read; the others keep their stored canonical values)
        return _apbRec();
    }
    function _applyEdit(R, el) {
        var id = el.id, m;
        if (!Array.isArray(R.annuli)) R.annuli = [];
        if (!Array.isArray(R.chain)) R.chain = [];
        // nothing stored = annulus A implied (the engine default): make it explicit before the edit, so B joins A and A can be unticked
        if (!R.annuli.length) R.annuli = [{ name: 'A', V_bbl: null, fluid: 'water', alpha: null, c: null, gasV_bbl: 0, ballooning: 'thin', open: false }];
        if ((m = /^ig_apb_(on|V|fl|al|c|gas|bal|open)_([ABC])$/.exec(id))) {
            var f = m[1], nm = m[2], a = _annRow(R, nm);
            if (f === 'on') {
                if (el.checked && !a) { R.annuli.push({ name: nm, V_bbl: null, fluid: 'water', alpha: null, c: null, gasV_bbl: 0, ballooning: 'thin', open: false }); }
                else if (!el.checked && a) R.annuli = R.annuli.filter(function (x) { return x.name !== nm; });
                R.annuli.sort(function (x, y) { return NAMES.indexOf(x.name) - NAMES.indexOf(y.name); });
                return R;
            }
            if (!a) { a = { name: nm, V_bbl: null, fluid: 'water', alpha: null, c: null, gasV_bbl: 0, ballooning: 'thin', open: false }; R.annuli.push(a); R.annuli.sort(function (x, y) { return NAMES.indexOf(x.name) - NAMES.indexOf(y.name); }); }
            if (f === 'open') a.open = !!el.checked;
            else if (f === 'fl') a.fluid = FLUIDS.some(function (x) { return x[0] === el.value; }) ? el.value : 'water';
            else if (f === 'bal') a.ballooning = BAL.some(function (x) { return x[0] === el.value; }) ? el.value : 'thin';
            else {
                var cat = { V: 'volume', al: 'alpha', c: 'compressibility', gas: 'volume' }[f], key = { V: 'V_bbl', al: 'alpha', c: 'c', gas: 'gasV_bbl' }[f];
                var v = _parse(el.value); v = _fin(v) ? _fromD(v, cat) : null;
                a[key] = (_fin(v) && v >= 0) ? v : (f === 'gas' ? 0 : null);
            }
            return R;
        }
        if ((m = /^ig_apb_(k|v|sv)_(\d+)$/.exec(id))) {
            var i = +m[2], c = R.chain[i]; if (!c) return null;
            if (m[1] === 'k') { var k = KINDS.some(function (x) { return x[0] === el.value; }) ? el.value : 'heat'; R.chain[i] = { kind: k, dT: null, to_psig: k === 'bleed' || k === 'topup' ? 0 : null, stepId: null }; }
            else if (m[1] === 'sv') c.stepId = el.value ? String(el.value).slice(0, 40) : null;
            else { var pv = _parse(el.value); if (c.kind === 'heat') c.dT = _fin(pv) ? _fromD(pv, 'tempDelta') : null; else c.to_psig = _fin(pv) ? _fromD(pv, 'pressureG') : null; }
            return R;
        }
        return null;
    }
    function change(el) {
        if (!el || !el.id || el.id.indexOf('ig_apb_') !== 0) return false;
        if (/^ig_apb_(p0|t0|gasz|gassg)$/.test(el.id)) {
            // on the page the scalars change the worst annulus too: recalculate it (summary row, WTS_state.integrity.apb.worst; also after the autosave restore) — 5.2 integration
            var hs = _byId('ig_res'), box = _byId('ig_apb_res');
            if (hs && box && hs.contains && hs.contains(box) && typeof G.calcIntegrity === 'function') { G.calcIntegrity(); return true; }
            if (box) box.innerHTML = _resHtml(run()); return true;
        }
        // a text that is no number is said and the stored value comes back: it never counts as an empty field
        if (el.tagName === 'INPUT' && el.type === 'text' && String(el.value).trim() !== '' && _parse(el.value) === null) {
            var said = 'A number is needed here: “' + String(el.value).trim().slice(0, 24) + '” was not taken', id0 = el.id, UN = _U(); _render(true);
            var e2 = _byId(id0); if (e2 && UN && typeof UN.entryNote === 'function') UN.entryNote(e2, said); else if (G.WTS_ui && G.WTS_ui.done) G.WTS_ui.done(said); return true;
        }
        var R = _applyEdit(_rebuild(), el);
        if (!R) return true;
        var w = _write(R);
        var structural = /^ig_apb_(on_|k_)/.test(el.id);
        if (structural) _render(true);
        else { var b = _byId('ig_apb_res'); if (b) b.innerHTML = (w && w.ok === false ? '<div class="wp-v fail" style="color:var(--red)">✗ ' + _esc((w.errors || []).join(' ') || w.code) + '</div>' : '') + _resHtml(run()); _dress(); }
        return true;
    }
    function act(a, btn) {
        if (a !== 'apb-add' && a !== 'apb-del') return false;
        var R = _apbRec(); if (!Array.isArray(R.chain)) R.chain = []; if (!Array.isArray(R.annuli)) R.annuli = [];
        if (!R.annuli.length) R.annuli = [{ name: 'A', V_bbl: null, fluid: 'water', alpha: null, c: null, gasV_bbl: 0, ballooning: 'thin', open: false }];
        if (a === 'apb-add') { if (R.chain.length >= MAXCH) return true; R.chain.push({ kind: 'heat', dT: null, to_psig: null, stepId: null }); }
        else { var i = btn && btn.getAttribute ? parseInt(btn.getAttribute('data-i'), 10) : NaN; if (!(i >= 0 && i < R.chain.length)) return true;
            var gone = R.chain.splice(i, 1)[0], P = G.WTS_integrity_page; if (P && P.removed) P.removed('Step ' + (i + 1) + ' removed', 'steps removed', function () { var Q = _apbRec(); if (!Array.isArray(Q.chain)) Q.chain = []; Q.chain.splice(Math.min(i, Q.chain.length), 0, gone); _write(Q); _render(true); }); }
        _write(R); _render(true);
        return true;
    }
    function notes() {
        var pg = _lab('pressureG', 'psig'), rng = 'T ≤ ' + _fmt(_dv(600, 'temperature'), 0) + ' ' + _lab('temperature', '°F') + ', p ≤ ' + _fmt(_dv(14500, 'pressureA'), 0) + ' ' + _lab('pressureA', 'psia');
        return ['Annulus pressure build-up: dp = α·ΔT / (c + c_ann) per step; water α and c from IAPWS-IF97 (' + rng + '). Brine counts as water: a heavy brine is stiffer and gives more pressure, so enter its α and c. Base oil and custom fluids from the entered values;',
            'ballooning by the thin-wall convention (Lamé optional); a liquid-full annulus that cools below 0 ' + pg + ' is floored at 0 ' + pg + ' and the void is the top-up volume (assumption);',
            'the annuli are uncoupled, the temperatures are steady (no transient heat-up), the cement and formation are rigid.',
            'Checked against the annulus limit (MAASP of Nodal Analysis, Annuli) and the outer-string burst / inner-string collapse ratings, collapse less the weight of the annulus fluid with the inner string empty; no collapse rating = "collapse rating needed", never a pass.'];
    }
    function csv() {
        var r = last || run(); if (!r || !(r.annuli || []).length) return [];
        var L = ['Annulus pressure build-up (field units; ' + ((G.WTS_wp_integrity && G.WTS_wp_integrity.apb && G.WTS_wp_integrity.apb.PROVISIONAL) || 'provisional') + ')', 'Annulus,Step,Kind,dT (F),T (F),p (psig),Bleed (bbl),Top-up (bbl),Vacuum'];
        r.annuli.forEach(function (a) { (a.steps || []).forEach(function (s, i) { L.push([a.name, i + 1, s.kind, s.dT, s.T_F, s.p_psig, s.bleed_bbl, s.topUp_bbl, s.vacuum ? 'yes' : ''].join(',')); }); });
        L.push('Annulus,MAASP (psi),Outer burst (psi),Inner collapse (psi),Allowable (psi),Max p (psig),Verdict');
        r.annuli.forEach(function (a) { var l = a.limit || {}; L.push([a.name, l.maasp, l.burstOuter, l.collapseInner, l.allowable, a.pMax_psig, a.verdict].map(function (x) { return x == null ? '' : x; }).join(',')); });
        return L;
    }
    // reset(): the page calls it when ANOTHER writer changed the well model (well switch, project open, a Well Performance edit): drop the
    // cached run and repaint from the stored rows — never write (5.2 integration: clearing the rows here wiped a just-opened project's APB data)
    function reset() { last = null; _render(true); }
    function worst() { var r = last || run(); return r ? r.worst || null : null; }

    X.apb = { columns: function () { return [['V', 'Volume'], ['fl', 'Fluid'], ['al', 'Thermal expansion α'], ['c', 'Compressibility c'], ['gas', 'Gas cap volume'], ['bal', 'Ballooning'], ['open', 'Open to the surface']]; }, tab: 5, ownNotes: true, tabHtml: tabHtml, render: render, act: act, change: change, notes: notes, csv: csv, reset: reset, worst: worst, last: function () { return last; } };
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf(STUB); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_integrity_ext;
    if (!X || !X.apb || X.apb.NOT_BUILT) return;
    if (X.apb.tabHtml(4) !== null && typeof console !== 'undefined') console.warn('[49-calc-integ-apbui self-test] tab 4 is not this extension');
})();
