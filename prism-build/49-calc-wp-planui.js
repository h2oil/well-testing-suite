// =============================================================================
// WTS — 49-calc-wp-planui.js  (Round 9; helper module: no page in window.WTS_calcRegistry — a part of the Well Performance page)
// -----------------------------------------------------------------------------
// Release 5.4, lane 5.4/L2 — the "Well path plan" card on Well Performance step ③ Well (docs/V5X-PLAN.md section 5.4 §3.3, §8; Wave-0
// corrections W0-C2: control ids and actions wpv_pl_* — the page hands only wpv_* controls to an extension's change() / input(), wpl_* is the
// lab-match prefix — and the model-backed controls sit in a data-no-persist container; W0-C3 audit text; W0-C4 M.plan present only with the key;
// W0-C5 the page's _ext('targets') hook).
//
// Registered as window.WTS_wellperf_ext.plan (the page's extension hooks, called at call time in name order):
//   stepHtml(3)  the card. Without a plan (M.plan absent): an .rp-skip summary "No plan — start from Build-hold or S-well" and two template
//                buttons (no id'd control, so the report and the wts_page_wellperf autosave are unchanged). With a plan: the wp_pl_* model
//                scalars (planOpts.*, autosaved by the page like every wp_* control), the tie-in / slot / targets / legs editors (wpv_pl_*,
//                data-no-persist, written to M.plan through WTS_wp_model.write), the action buttons and the views Plan · Vertical section ·
//                DLS · Ladder (after a scan) · 3D on one canvas (WTS_wp_view.chart with spec.equalScale and pointXY target handles: a drag
//                re-designs live in memory; the end of the drag writes the plan).
//   resHtml()    '' without a plan; else the rbox "Well path plan" inside #wp_res (TD, maximum DLS, VS azimuth, legs, targets, checks, the
//                survey chip, the comparison and the offset scan)
//   render(live) re-design (WTS_wp_plan.design) after each solve, re-render the card only when its structure changed, redraw the view
//   act / change / input   wpv_pl_* only; marks() EOB / SOD / EOD 'tick' marks (only while the survey is the adopted plan; KOP is drawn by
//                o.deviation); targets() the plan targets for the schematic; csv() / notes(); reset() (a well switch, a project open) drops the
//                in-memory undo, scan, comparison and the 3D view; resize() redraws.
// "Use the plan as the survey": PLAN_SHORT check (string bottoms, perforations, restrictions, gas-lift valves, the packer, the pump), confirm
// when a survey exists, one WTS_wp_model.write({survey, plan}) (rule T1 keeps the survey above the tie: WTS_wp_plan.adoptRows), the audit
// entry kind 'well' (WTS_audit at call time, never failing the action) and an in-memory Undo (lost on a reload or a well switch).
// The engine is read only through the frozen API (§3.2); with the Wave-0 engine stub (NOT_BUILT) the card renders nothing at all.
// Field units in the engine and the model; display units on the card (lengths tagged / converted; DLS in °/100 ft, °/30 m beside it in Metric,
// owner decision P-O9). No timers, polling or function wrapping.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wellperf_ext.plan';
    var PROV = 'provisional — not verified against a published example';
    var SCREEN = 'screening, not an anti-collision approval';
    var LEG_T = { hold: 'Hold', curve: 'Curve', toTarget: 'Build to target', sTarget: 'S to target' };
    var S = { D: null, draft: null, sig: null, tab: 'plan', undo: null, scan: null, cmp: null, d3: null, msg: '', testWells: null, dragging: false };

    function P() { var p = G.WTS_wellperf_page; return p && p.ui ? (typeof p.ui === 'function' ? p.ui() : null) : null; }
    function _byId(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _num(v) { if (v === null || v === undefined || v === '') return null; var x = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return _fin(x) ? x : null; }
    function _clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function _E() { var E = G.WTS_wp_plan; return E && !E.NOT_BUILT && typeof E.design === 'function' ? E : null; }
    function _Mm() { return G.WTS_wp_model || null; }
    function _model() { var Mm = _Mm(); try { return Mm && typeof Mm.read === 'function' ? Mm.read() : null; } catch (e) { return null; } }
    function _M() { var p = P(); return (p && p.ST && p.ST.M) ? p.ST.M : _model(); }
    function _show(v) { return _fin(v) ? String(Math.round(v * 1e4) / 1e4) : ''; }
    function _dv(p, v, cat) { return (p && cat && _fin(v)) ? p.dv(v, cat) : v; }
    function _fromD(p, v, cat) { return (p && cat && _fin(v)) ? p.fromDisp(v, cat) : v; }
    function _lab(p, cat, imp) { return (p && cat) ? p.lab(cat, imp) : imp; }
    function _f(p, v, d) { return p ? p.fmt(v, d) : (_fin(v) ? String(Math.round(v * Math.pow(10, d)) / Math.pow(10, d)) : '—'); }
    function _len(p, v, d) { return p ? p.u(v, 'length', d == null ? 0 : d, 'ft') : (_fin(v) ? Math.round(v) + ' ft' : '—'); }
    function _dlsTxt(p, v) { if (!_fin(v)) return '—'; var t = _f(p, v, 2) + ' °/100 ft'; return (p && p.metric && p.metric()) ? t + ' (' + _f(p, v * 30 / 30.48, 2) + ' °/30 m)' : t; }
    function _hash(x) { var A = G.PRiSM_autoInterp; var s = JSON.stringify(x == null ? null : x); if (A && typeof A.hash16 === 'function') { try { return A.hash16(s); } catch (e) { /* fall through */ } } var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return ('0000000000000000' + h.toString(16)).slice(-16); }
    function _plan(M) { return M && M.plan && typeof M.plan === 'object' ? M.plan : null; }
    function _opts(M) { var o = (M && M.planOpts) || {}; return { step: _num(o.step) > 0 ? _num(o.step) : 100, dlsMax: _num(o.dlsMax) > 0 ? _num(o.dlsMax) : 10, dlsEquip: _num(o.dlsEquip), vsAzi: _num(o.vsAzi), unc: o.unc === true, allWells: o.allWells === true, sfWarn: _num(o.sfWarn) > 0 ? _num(o.sfWarn) : 1.5, od: _num(o.od) }; }
    function _datum(M) { var w = (M && M.well) || {}; return { datum: w.datum || 'RKB', datumOffset_ft: _fin(w.datumOffset_ft) ? w.datumOffset_ft : null }; }
    function _survey3(M) { var s = (M && M.well && M.well.survey) || []; return s.length && s[0].length >= 3 ? s : []; }
    function _surveyHash(M) { return _hash(((M && M.well && M.well.survey) || []).map(function (r) { return r.slice(); })); }
    // equipment depths for DLS_EQUIP and PLAN_SHORT: string bottoms, restrictions, perforations, gas-lift valves, the packer and the pump
    function _equip(M) {
        var w = (M && M.well) || {}, l = (M && M.lift) || {}, out = [];
        (w.strings || []).forEach(function (s, i) { if (_fin(s.botMd)) out.push({ md: s.botMd, label: 'string ' + (i + 1) + ' bottom', kind: 'string' }); });
        (w.restrictions || []).forEach(function (r, i) { var md = r && (_fin(r.md) ? r.md : (Array.isArray(r) ? r[0] : null)); if (_fin(md)) out.push({ md: md, label: 'restriction ' + (i + 1), kind: 'restriction' }); });
        ['perfTopMd', 'perfBotMd', 'midPerfMd'].forEach(function (k) { if (_fin(w[k])) out.push({ md: w[k], label: { perfTopMd: 'top perforation', perfBotMd: 'bottom perforation', midPerfMd: 'mid-perforation' }[k], kind: 'perf' }); });
        var gl = l.gl || {};
        (gl.valves || []).forEach(function (v, i) { if (v && _fin(v.md)) out.push({ md: v.md, label: 'gas-lift valve ' + (i + 1), kind: 'valve' }); });
        if (_fin(gl.packerMd)) out.push({ md: gl.packerMd, label: 'packer', kind: 'packer' });
        if (l.esp && _fin(l.esp.pumpMd)) out.push({ md: l.esp.pumpMd, label: 'pump', kind: 'pump' });
        return out;
    }

    // ── design (engine, frozen §3.2) ──────────────────────────────────────────────────────────────────────────────────────────────────
    function _design(M, plan) {
        var E = _E(); plan = plan || _plan(M); if (!E || !plan) return null;
        var o = _opts(M);
        try { return E.design(plan, { survey: (M.well && M.well.survey) || [], step: o.step, dlsMax: o.dlsMax, dlsEquip: o.dlsEquip, equip: _equip(M), vsAzi: o.vsAzi, datum: _datum(M) }); }
        catch (e) { return { ok: false, errors: [String(e && e.message)], warnings: [], checks: [], legs: [], targets: [], rows: [] }; }
    }
    function _datumState(M, plan) {
        var d = _datum(M), at = plan && plan.datumAt, slot = plan && plan.slot, out = [];
        var chg = at && (at.datum !== d.datum || (_num(at.datumOffset_ft) || 0) !== (_num(d.datumOffset_ft) || 0));
        if (d.datum === 'MSL' && slot && _fin(slot.datumElev_ft) && slot.datumElev_ft !== 0) out.push({ code: 'DATUM_MISMATCH', st: 'fail', t: '✗ DATUM_MISMATCH: the depth datum is mean sea level but the slot gives a datum elevation of ' + _len(P(), slot.datumElev_ft, 1) + (chg ? ' — choose "Keep targets in place" first (it moves the targets and sets the elevation to 0), or change the datum back.' : ' — set the elevation to 0 or change the datum.') });
        if (chg) out.push({ code: 'DATUM_CHANGED', st: 'warn', t: '⚠ DATUM_CHANGED: the targets were entered below ' + at.datum + (_fin(at.datumOffset_ft) ? ' (offset ' + _len(P(), at.datumOffset_ft, 1) + ')' : '') + '; the well now uses ' + d.datum + (_fin(d.datumOffset_ft) ? ' (offset ' + _len(P(), d.datumOffset_ft, 1) + ')' : '') + '. The targets are not moved until you choose "Keep targets in place".' });
        return out;
    }
    function _chip(M, plan) {
        if (!plan || !plan.adopted) return null;
        return _surveyHash(M) === plan.adopted.hash16 ? { on: true, t: 'survey = plan' } : { on: false, t: 'survey edited since the plan was used' };
    }

    // ── the card ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _sigOf(M) { var pl = _plan(M); return pl ? 'p' + (pl.legs || []).length + '.' + (pl.targets || []).length + '.' + (pl.legs || []).map(function (l) { return l && l.type; }).join(',') + '.' + (pl.tie && pl.tie.fromSurveyMd != null ? 's' : 'o') + (_datumState(M, pl).some(function (x) { return x.code === 'DATUM_CHANGED'; }) ? 'd' : '') + (S.scan ? 'k' : '') + (S.undo ? 'u' : '') + (_opts(M).unc ? 'q' : '') + (_metric() ? 'M' : 'I') : 'none'; }
    function _metric() { var p = P(); try { return !!(p && typeof p.metric === 'function' && p.metric()); } catch (e) { return false; } }
    function _cardHtml() {
        var p = P(), M = _M(), pl = _plan(M);
        if (!pl) {
            return '<div class="card rp-skip" id="wpv_pl_card" data-no-persist><div class="card-title">Well path plan</div>' +
                '<div class="wp-hint">No plan — start from Build-hold or S-well. A plan designs the well path to targets on minimum curvature; "Use the plan as the survey" then feeds the solve, Well Dynamics, DFIT and the integrity checks.</div>' +
                '<div class="wp-btns"><button type="button" class="wts-b" data-act="wpv_pl_tpl_bh">Build-hold</button><button type="button" class="wts-b" data-act="wpv_pl_tpl_s">S-well</button></div></div>';
        }
        var o = _opts(M), L = function (cat, imp) { return _esc(_lab(p, cat, imp)); };
        var num = function (id, label, v, extra) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input id="' + id + '" type="number" step="any" inputmode="decimal" value="' + _esc(_show(v)) + '"' + (extra || '') + '></div>'; };
        var chk = function (id, label, on) { return '<div class="fg-item wp-check"><label for="' + id + '"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '> ' + label + '</label></div>'; };
        var M0 = M.planOpts || {};
        var scal = '<div class="fg">' +
            num('wp_pl_step', 'Station spacing of the adopted survey (' + L('length', 'ft') + ')', _num(M0.step)) +   // canonical: tagged (page UNITS), shown in the display system by tagInput
            num('wp_pl_dlsMax', 'DLS limit (°/100 ft)', _num(M0.dlsMax)) +
            num('wp_pl_dlsEquip', 'DLS limit at equipment depths (°/100 ft, blank = off)', _num(M0.dlsEquip)) +
            num('wp_pl_vsAzi', 'Vertical-section azimuth (°, blank = last target)', _num(M0.vsAzi)) +
            num('wp_pl_od', 'Pipe OD for the bending stress (' + L('lengthSmall', 'in') + ', blank = deepest tubing)', _num(M0.od)) +
            chk('wp_pl_unc', 'Position uncertainty (provisional, your coefficients)', M0.unc === true) +
            chk('wp_pl_allWells', 'Scan all wells, not only the pad', M0.allWells === true) +
            num('wp_pl_sfWarn', 'Separation-factor warning band', _num(M0.sfWarn)) + '</div>';
        var tie = pl.tie || {}, fromSv = tie.fromSurveyMd != null, slot = pl.slot || {}, unc = pl.unc || {};
        var tin = function (id, v, al) { return '<input id="' + id + '" type="number" step="any" inputmode="decimal" aria-label="' + _esc(al) + '" value="' + _esc(_show(v)) + '">'; };
        var edit = '<div class="fg">' +
            '<div class="fg-item"><label for="wpv_pl_tie">Tie-in</label><select id="wpv_pl_tie"><option value="surface"' + (fromSv ? '' : ' selected') + '>At the surface (vertical)</option><option value="survey"' + (fromSv ? ' selected' : '') + '>At a station of the current survey</option></select></div>' +
            (fromSv ? '<div class="fg-item"><label for="wpv_pl_tiemd">Tie-in MD (' + L('length', 'ft') + ')</label>' + tin('wpv_pl_tiemd', _dv(p, _num(tie.fromSurveyMd), 'length'), 'Tie-in MD') + '</div>' : '') +
            '<div class="fg-item"><label for="wpv_pl_slotn">Slot north (' + L('length', 'ft') + ')</label>' + tin('wpv_pl_slotn', _dv(p, _num(slot.n_ft), 'length'), 'Slot north') + '</div>' +
            '<div class="fg-item"><label for="wpv_pl_slote">Slot east (' + L('length', 'ft') + ')</label>' + tin('wpv_pl_slote', _dv(p, _num(slot.e_ft), 'length'), 'Slot east') + '</div>' +
            '<div class="fg-item"><label for="wpv_pl_elev">Depth-datum elevation above MSL (' + L('length', 'ft') + ')</label>' + tin('wpv_pl_elev', _dv(p, _num(slot.datumElev_ft), 'length'), 'Datum elevation') + '</div></div>';
        var trows = (pl.targets || []).map(function (t, i) {
            return '<tr><td><input id="wpv_pl_t' + i + '_label" type="text" aria-label="Target ' + (i + 1) + ' label" value="' + _esc(t.label || t.id) + '"></td>' +
                ['n_ft', 'e_ft', 'tvd_ft', 'r_ft'].map(function (f) { return '<td>' + tin('wpv_pl_t' + i + '_' + f, _dv(p, _num(t[f]), 'length'), 'Target ' + (i + 1) + ' ' + { n_ft: 'north', e_ft: 'east', tvd_ft: 'TVD', r_ft: 'radius' }[f]) + '</td>'; }).join('') + '</tr>';
        }).join('');
        var lrows = (pl.legs || []).map(function (lg, i) {
            var fld = { hold: [['len', 'Length'], ['toMd', 'to MD'], ['toTvd', 'to TVD']], curve: [['dls', 'DLS'], ['tf', 'Toolface °'], ['len', 'Length'], ['toInc', 'to Inc °'], ['toAzi', 'to Azi °']], toTarget: [['dls', 'DLS']], sTarget: [['dls', 'Build DLS'], ['dropDls', 'Drop DLS'], ['incEnd', 'End Inc °']] }[lg.type] || [];
            var lenF = { len: 1, toMd: 1, toTvd: 1 };
            var cells = fld.map(function (f) { var v = lg[f[0]], cat = lenF[f[0]] ? 'length' : null; return '<label class="wp-u" style="white-space:nowrap">' + _esc(f[1]) + (cat ? ' (' + L('length', 'ft') + ')' : '') + ' ' + tin('wpv_pl_l' + i + '_' + f[0], cat ? _dv(p, _num(v), 'length') : _num(v), 'Leg ' + (i + 1) + ' ' + f[1]) + '</label>'; }).join(' ');
            var tg = (lg.type === 'toTarget' || lg.type === 'sTarget') ? ' <select id="wpv_pl_l' + i + '_target" aria-label="Leg ' + (i + 1) + ' target">' + (pl.targets || []).map(function (t) { return '<option value="' + _esc(t.id) + '"' + (t.id === lg.target ? ' selected' : '') + '>' + _esc(t.label || t.id) + '</option>'; }).join('') + '</select>' : '';
            return '<tr><td>' + (i + 1) + '</td><td>' + _esc(LEG_T[lg.type] || lg.type) + '</td><td>' + cells + tg + '</td></tr>';
        }).join('');
        var uncH = o.unc ? '<div class="fg">' + [['sigSurf_ft', 'Surface position σ (' + L('length', 'ft') + ')', 'length'], ['misalign_deg', 'Misalignment δm (°)'], ['azi_deg', 'Azimuth error δA (°)'], ['depthScale', 'Depth scale ε (–)'], ['k', 'Ellipse factor k (σ)']].map(function (f) {
            return '<div class="fg-item"><label for="wpv_pl_u_' + f[0] + '">' + f[1] + '</label>' + tin('wpv_pl_u_' + f[0], f[2] ? _dv(p, _num(unc[f[0]]), f[2]) : _num(unc[f[0]]), f[1]) + '</div>'; }).join('') +
            '</div><div class="wp-hint">Position uncertainty: ' + PROV + ' (reference pending, owner item); no coefficient defaults.</div>' : '';
        return '<div class="card" id="wpv_pl_card"><div class="card-title">Well path plan</div>' + scal +
            '<div class="rp-skip" data-no-persist id="wpv_pl_edit">' + edit + uncH +
            '<div class="wp-tw"><table class="dtable"><thead><tr><th>Target</th><th>N (' + L('length', 'ft') + ')</th><th>E (' + L('length', 'ft') + ')</th><th>TVD below ' + _esc(_datum(M).datum) + ' (' + L('length', 'ft') + ')</th><th>Radius (' + L('length', 'ft') + ')</th></tr></thead><tbody>' + trows + '</tbody></table></div>' +
            '<div class="wp-btns"><button type="button" class="wts-b" data-act="wpv_pl_tgt_add">+ Target</button>' + ((pl.targets || []).length > 1 ? '<button type="button" class="wts-b" data-act="wpv_pl_tgt_del">− Last target</button>' : '') + '</div>' +
            '<div class="wp-tw" data-no-stack><table class="dtable"><thead><tr><th>#</th><th>Leg</th><th>Settings (DLS in °/100 ft)</th></tr></thead><tbody>' + lrows + '</tbody></table></div>' +
            '<div class="wp-btns"><button type="button" class="wts-b" data-act="wpv_pl_leg_add" data-leg="hold">+ Hold</button><button type="button" class="wts-b" data-act="wpv_pl_leg_add" data-leg="curve">+ Curve</button><button type="button" class="wts-b" data-act="wpv_pl_leg_add" data-leg="toTarget">+ Build to target</button>' +
            ((pl.legs || []).length ? '<button type="button" class="wts-b" data-act="wpv_pl_leg_del">− Last leg</button>' : '') + '<button type="button" class="wts-b" data-act="wpv_pl_clear">Remove the plan</button></div>' +
            '<div class="wp-btns"><button type="button" class="wts-b" data-act="wpv_pl_design">Design</button><button type="button" class="wts-b" data-act="wpv_pl_adopt">Use the plan as the survey</button>' +
            (S.undo ? '<button type="button" class="wts-b" data-act="wpv_pl_undo">Undo</button>' : '') +
            '<button type="button" class="wts-b" data-act="wpv_pl_cmp">Compare survey to plan</button><button type="button" class="wts-b" data-act="wpv_pl_scan">Scan offset wells</button>' +
            '<button type="button" class="wts-b" data-act="wpv_pl_3d">Show 3D</button><button type="button" class="wts-b" data-act="wpv_pl_csv">CSV</button>' +
            (_datumState(M, pl).some(function (x) { return x.code === 'DATUM_CHANGED'; }) ? '<button type="button" class="wts-b" data-act="wpv_pl_datum_keep">Keep targets in place</button>' : '') + '</div>' +
            '<div id="wpv_pl_msg" role="status">' + (S.msg || '') + '</div><div id="wpv_pl_job"></div>' +
            '</div></div>';
    }
    // the views of the plan (right side): plan view, vertical section, DLS, ladder, 3D
    function _viewHtml() {
        if (!_plan(_M())) return '';
        var tabs = [['plan', 'Plan view'], ['sec', 'Vertical section'], ['dls', 'DLS'], ['ladder', 'Ladder'], ['3d', '3D']].filter(function (t) { return t[0] !== 'ladder' || (S.scan && S.scan.ok); });
        return '<div class="rp-skip wp-card-h"><span class="wp-tools"><span class="wp-seg" id="wpv_pl_tabs">' + tabs.map(function (t) { return '<button type="button" data-act="wpv_pl_tab" data-tab3="' + t[0] + '" class="' + (S.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</span></span></div>' +
            '<div class="chart-wrap"' + (S.tab === '3d' ? ' style="display:none"' : '') + '><canvas id="wpv_pl_cv" aria-label="Well path plan: plan view, vertical section, DLS or the separation ladder; drag a target to re-design"></canvas></div>' +
            '<div id="wpv_pl_3dhost" class="rp-skip"' + (S.tab === '3d' ? '' : ' style="display:none"') + '></div>';
    }
    function outHtml(n) { return n !== 3 || !_E() || !_Mm() ? null : '<div id="wpv_pl_view" class="wp-vblk" data-wts-view="plan">' + _viewHtml() + '</div>'; }
    // a page render replaces the 3D host: stepHtml frees the old view first
    function stepHtml(n) { if (n !== 3 || !_E() || !_Mm()) return null; _dispose3d(); S.sig = _sigOf(_M()); return '<div id="wpv_pl_wrap">' + _cardHtml() + '</div>'; }
    function _tagAll() {
        var U = G.WTS_units; if (!U || typeof U.tagInput !== 'function') return;
        if (_byId('wp_pl_step')) U.tagInput('wp_pl_step', 'length');
        if (_byId('wp_pl_od')) U.tagInput('wp_pl_od', 'lengthSmall');
    }
    function _remount() {
        var w = _byId('wpv_pl_wrap'); if (!w) return;
        _dispose3d();
        var M = _M();
        S.sig = _sigOf(M);
        var vw = _byId('wpv_pl_view'); if (vw) vw.innerHTML = _viewHtml();
        w.innerHTML = _cardHtml();             // the wp_pl_* values come from the live page scalars (M.planOpts, canonical)
        _tagAll();
    }

    // ── the result box ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _vline(p, st, t) { return p ? p.vHtml({ st: st, t: t }) : '<div class="wp-v ' + st + '">' + _esc(t) + '</div>'; }
    var FAIL_CODES = { TARGET_MISSED: 1, TARGET_INSIDE_TURN: 1, NOT_IN_PLANE: 1, TIE_BELOW_SURVEY: 1, TVD_UNREACHED: 1 };   // §8: ✗; DLS_OVER / DLS_EQUIP ⚠
    var CHK_T = { DLS_OVER: 'DLS above the limit', DLS_EQUIP: 'DLS above the equipment limit', TARGET_MISSED: 'target missed', TARGET_INSIDE_TURN: 'target inside the turn', NOT_IN_PLANE: 'start not in the target\'s vertical plane', TVD_UNREACHED: 'TVD cannot be reached', TIE_BELOW_SURVEY: 'tie-in below the survey' };
    function _inner() {
        var p = P(), M = _M(), pl = _plan(M), D = S.D; if (!pl || !D) return '';
        var row = function (l, v) { return '<div class="rrow"><span class="rl">' + _esc(l) + '</span><span class="rv">' + _esc(v) + '</span></div>'; };
        var ch = _chip(M, pl), h = '<div class="rbox" id="wpv_pl_rbox"><div class="rbox-title">Well path plan' + (ch ? ' <span class="wp-stalechip rp-skip" id="wpv_pl_chip" role="status">' + _esc(ch.t) + '</span>' : '') + '</div>';
        var dz = _datum(M).datum;
        if (_fin(D.tdMd)) h += row('Plan TD', _len(p, D.tdMd) + ' MD · ' + _len(p, D.tdTvd) + ' TVD below ' + dz);
        h += row('Maximum DLS', _dlsTxt(p, D.maxDls));
        if (_fin(D.vsAzi)) h += row('Vertical-section azimuth', _f(p, (D.vsAzi + 360) % 360, 1) + '°');
        if (pl.tie && pl.tie.fromSurveyMd != null) h += row('Tie-in', 'survey station at ' + _len(p, pl.tie.fromSurveyMd) + ' MD (survey above kept)');
        if (pl.adopted) h += row('Adopted', (pl.adopted.n || 0) + ' stations, plan ' + String(pl.adopted.hash16 || '').slice(0, 8));
        var legs = D.legs || [];
        if (legs.length) h += '<div class="wp-tw"><table class="dtable"><thead><tr><th>Leg</th><th>MD from (' + _esc(_lab(p, 'length', 'ft')) + ')</th><th>MD to</th><th>Inc / Azi end (°)</th><th>DLS (°/100 ft)</th><th>TVD end</th><th>N end</th><th>E end</th></tr></thead><tbody>' +
            legs.map(function (l) { return '<tr><td>' + _esc(LEG_T[l.type] || l.type) + '</td><td class="num">' + _f(p, _dv(p, l.md0, 'length'), 1) + '</td><td class="num">' + _f(p, _dv(p, l.md1, 'length'), 1) + '</td><td class="num">' + _f(p, l.inc1, 2) + ' / ' + _f(p, l.azi1, 2) + '</td><td class="num">' + _f(p, l.dls, 2) + '</td><td class="num">' + _f(p, _dv(p, l.tvd1, 'length'), 1) + '</td><td class="num">' + _f(p, _dv(p, l.n1, 'length'), 1) + '</td><td class="num">' + _f(p, _dv(p, l.e1, 'length'), 1) + '</td></tr>'; }).join('') + '</tbody></table></div>';
        var tg = D.targets || [];
        if (tg.length) h += '<div class="wp-tw"><table class="dtable"><thead><tr><th>Target</th><th>Closest MD (' + _esc(_lab(p, 'length', 'ft')) + ')</th><th>Miss (' + _esc(_lab(p, 'length', 'ft')) + ')</th><th>Hit</th></tr></thead><tbody>' +
            tg.map(function (t) { var T = (pl.targets || []).filter(function (x) { return x.id === t.id; })[0] || {}; return '<tr><td>' + _esc(T.label || t.id) + '</td><td class="num">' + _f(p, _dv(p, t.hitMd, 'length'), 1) + '</td><td class="num">' + _f(p, _dv(p, t.miss_ft, 'length'), 2) + '</td><td>' + (t.inside ? '✓' : '✗') + '</td></tr>'; }).join('') + '</tbody></table></div>';
        _datumState(M, pl).forEach(function (x) { h += _vline(p, x.st, x.t); });
        (D.checks || []).forEach(function (c) {
            var st = (c.sev === 'fail' || FAIL_CODES[c.code]) ? 'fail' : 'warn', mk = st === 'fail' ? '✗ ' : '⚠ ', t = mk + c.code + ': ' + (CHK_T[c.code] || '');
            if (c.code === 'DLS_OVER' || c.code === 'DLS_EQUIP') t += ' — ' + _dlsTxt(p, c.value) + ' against ' + _f(p, c.limit, 2) + ' between ' + _len(p, c.md0) + ' and ' + _len(p, c.md1) + ' MD' + (c.label ? ' (' + c.label + ')' : '');
            else if (c.code === 'TARGET_INSIDE_TURN') t += _fin(c.value) ? ' — a build rate of at least ' + _f(p, c.value, 2) + ' °/100 ft is needed (or move the target or the kick-off)' : ' — move the target or the kick-off';
            else if (c.code === 'TARGET_MISSED' && c.kind === 'turn') t += ' — the target lies behind the start: a turn of ' + _f(p, c.value, 0) + '° would be needed';
            else if (c.code === 'TARGET_MISSED' && c.kind === 'behind') t += ' — the target lies behind the start of the leg';
            else if (c.code === 'TARGET_MISSED') t += ' — ' + _len(p, c.value, 1) + ' from the target';
            else if (c.code === 'TIE_BELOW_SURVEY') t += ' — the tie-in MD is below the survey TD';
            h += _vline(p, st, t);
        });
        (D.errors || []).forEach(function (e) { h += _vline(p, 'fail', '✗ ' + e); });
        if (D.ok && !(D.checks || []).length && !_datumState(M, pl).length) h += _vline(p, 'ok', '✓ The plan reaches its targets within the DLS limits.');
        if (S.cmp) {
            h += row('Survey vs plan', S.cmp.n ? 'maximum distance ' + _len(p, S.cmp.max, 1) + ' at ' + _len(p, S.cmp.atMd) + ' MD (' + S.cmp.n + ' stations)' : 'no deviated survey to compare');
        }
        if (S.scan) h += _scanHtml(p);
        return h + '</div>';
    }
    function _scanHtml(p) {
        var r = S.scan, h = '<div class="rbox-title" style="margin-top:8px">Offset wells</div>';
        if (!r.ok) return h + _vline(p, 'fail', '✗ ' + ((r.errors || [])[0] || r.code || 'scan failed'));
        var rows = r.sep && r.sep.rows ? r.sep.rows : [];
        if (rows.length) h += '<div class="wp-tw"><table class="dtable"><thead><tr><th>Well</th><th>Closest centre-to-centre (' + _esc(_lab(p, 'length', 'ft')) + ')</th><th>At MD</th><th>Offset MD</th><th>SF min</th><th>Verdict</th></tr></thead><tbody>' +
            rows.map(function (x) {
                var sf = _fin(x.sfMin) ? x.sfMin : null, v = sf == null ? 'centre-to-centre only' : (sf < 1 ? '✗ ellipses overlap' : (sf < r.sfWarn ? '⚠ below ' + _f(p, r.sfWarn, 2) : '✓'));
                var src = ((r.off && r.off.wells) || []).filter(function (w) { return w.id === x.id; })[0];
                return '<tr><td>' + _esc(x.name || x.id) + (src && src.source === 'plan' ? ' (plan)' : '') + (x.uncFrom === 'ref' ? ' *' : '') + '</td><td class="num">' + _f(p, _dv(p, x.ccMin_ft, 'length'), 1) + '</td><td class="num">' + _f(p, _dv(p, x.atMd, 'length'), 0) + '</td><td class="num">' + _f(p, _dv(p, x.offMd, 'length'), 0) + '</td><td class="num">' + (sf == null ? '—' : _f(p, sf, 2)) + '</td><td>' + _esc(v) + '</td></tr>';
            }).join('') + '</tbody></table></div>';
        else h += _vline(p, 'info', 'ℹ No offset well with a slot and a survey (or a depth) was found.');
        if (((r.off && r.off.wells) || []).some(function (w) { return w.source === 'plan'; })) h += _vline(p, 'info', 'ℹ (plan) the well has no survey: screened on its designed plan');
        if (rows.some(function (x) { return x.uncFrom === 'ref'; })) h += _vline(p, 'info', 'ℹ * offset uncertainty taken from this well\'s inputs (UNC_FROM_REF)');
        ((r.sep && r.sep.warnings) || []).forEach(function (w) { if (w && w.code === 'UNC_INPUTS') h += _vline(p, 'warn', '⚠ UNC_INPUTS: ' + w.msg); });
        (r.excluded || []).forEach(function (x) { h += _vline(p, 'info', 'ℹ ' + (x.name || x.id) + ' not scanned: ' + x.code); });
        h += _vline(p, 'warn', '⚠ Separation factor: ' + PROV + '; ' + SCREEN + '.' + (r.unc ? '' : ' Without position uncertainty only the centre-to-centre distance is shown.'));
        return h;
    }
    function resHtml() { return (_E() && _plan(_M())) ? '<div id="wpv_pl_reswrap" data-wts-view="plan">' + _inner() + '</div>' : ''; }
    function _mountRes() {
        var w = _byId('wpv_pl_reswrap'), pl = _plan(_M());
        if (!pl || !_E()) { if (w && w.parentNode) w.parentNode.removeChild(w); return; }
        if (!w) {
            var anchor = _byId('wp_valid'); if (!anchor || !anchor.parentNode || typeof document === 'undefined') return;
            w = document.createElement('div'); w.id = 'wpv_pl_reswrap'; w.setAttribute('data-wts-view', 'plan'); if (anchor.parentNode.id !== 'wp_res') anchor = anchor.parentNode; anchor.parentNode.insertBefore(w, anchor);
        }
        w.innerHTML = _inner();
    }

    // ── views (WTS_wp_view.chart) ──────────────────────────────────────────────────────────────────────────────────────────────────────
    function _stations(D) { return D && D.mc && D.mc.ok && D.mc.stations ? D.mc.stations : []; }
    function _surveyStations(M) { var sv = _survey3(M), B = G.WTS_wellbore; if (!sv.length || !B || typeof B.surveyMC !== 'function') return []; try { var r = B.surveyMC(sv); return r && r.ok ? r.stations : []; } catch (e) { return []; } }
    function _drawView() {
        var cv = _byId('wpv_pl_cv'), V = G.WTS_wp_view, p = P(), M = _M(), pl = S.draft || _plan(M), D = S.D;
        if (!cv || !V || !pl || S.tab === '3d') return;
        var L = function (v) { return _dv(p, v, 'length'); }, ul = _lab(p, 'length', 'ft'), az = (D && _fin(D.vsAzi) ? D.vsAzi : 0) * Math.PI / 180;
        var vs = function (n, e) { return n * Math.cos(az) + e * Math.sin(az); };
        var st = _stations(D), sv = _surveyStations(M), tg = pl.targets || [], spec;
        var th = function (T) { return { key: 't:' + T.id, kind: 'pointXY', label: T.label || T.id, color: '#3fb950' }; };
        if (S.tab === 'plan' || S.tab === 'sec') {
            var plan = S.tab === 'plan';
            var xy = function (r) { return plan ? [L(r.e), L(r.n)] : [L(vs(r.n, r.e)), L(r.tvd)]; };
            var ser = [{ key: 'plan', label: 'Plan', color: '#f0883e', width: 2.5, pts: st.map(xy) }];
            if (sv.length) ser.push({ key: 'survey', label: 'Current survey', color: '#8b949e', dash: [5, 4], width: 1.5, pts: sv.map(xy) });
            ((S.scan && S.scan.off && S.scan.off.wells) || []).forEach(function (w, i) { ser.push({ key: 'off' + i, label: w.name || w.id, color: '#58a6ff', width: 1.2, pts: (w.pts || []).map(function (q) { var r2 = { n: q.n - ((pl.slot && pl.slot.n_ft) || 0), e: q.e - ((pl.slot && pl.slot.e_ft) || 0), tvd: q.tvd }; return xy(r2); }) }); });
            tg.forEach(function (T) { var r0 = _num(T.r_ft) || 0, c = []; for (var k = 0; k <= 24; k++) { var a = k / 24 * 2 * Math.PI; c.push(plan ? [L(T.e_ft + r0 * Math.sin(a)), L(T.n_ft + r0 * Math.cos(a))] : [L(vs(T.n_ft, T.e_ft) + r0 * Math.sin(a)), L(T.tvd_ft + r0 * Math.cos(a))]); } ser.push({ key: 'tc:' + T.id, label: null, legend: false, color: '#3fb950', width: 1, pts: c }); });
            spec = { key: 'wpv_pl_' + S.tab, aspect: plan ? 0.8 : 0.9, equalScale: true,
                x: { label: plan ? 'East (' + ul + ')' : 'Vertical section on ' + _f(p, (D && _fin(D.vsAzi) ? (D.vsAzi + 360) % 360 : 0), 1) + '° (' + ul + ')' }, y: { label: plan ? 'North (' + ul + ')' : 'TVD below ' + _datum(M).datum + ' (' + ul + ')', invert: !plan },
                series: ser, readout: 'near',
                handles: tg.map(function (T) { var h = th(T); var q = xy({ n: T.n_ft, e: T.e_ft, tvd: T.tvd_ft }); h.x = q[0]; h.value = q[1]; return h; }),
                empty: 'The plan has no stations yet.', onHandle: _onHandle };
        } else if (S.tab === 'dls') {
            var pts = []; st.forEach(function (r, i) { if (i) { pts.push([L(st[i - 1].md), r.dls]); pts.push([L(r.md), r.dls]); } });
            spec = { key: 'wpv_pl_dls', aspect: 0.5, x: { label: 'MD (' + ul + ')' }, y: { label: 'DLS (°/100 ft)', min: 0 }, series: [{ key: 'dls', label: 'Plan DLS', color: '#f0883e', width: 2, pts: pts }],
                hlines: [{ y: _opts(M).dlsMax, color: '#d29922', label: 'limit', dash: [5, 4] }] };
        } else if (S.tab === 'ladder') {
            var rows = (S.scan && S.scan.sep && S.scan.sep.rows) || [];
            spec = { key: 'wpv_pl_ladder', aspect: 0.55, x: { label: 'MD of this well (' + ul + ')' }, y: { label: 'Centre-to-centre distance (' + ul + ')', min: 0 },
                series: rows.map(function (x, i) { return { key: 'l' + i, label: x.name || x.id, color: ['#58a6ff', '#3fb950', '#d29922', '#bc8cff'][i % 4], width: 2, pts: (x.ladder || []).map(function (q) { return [L(q[0]), L(q[1])]; }) }; }), empty: 'Scan offset wells first.' };
        }
        if (spec) V.chart(cv, spec);
    }
    // a target drag: N / E on the plan view, displacement / TVD on the section (the target keeps its azimuth from the slot)
    function _onHandle(key, v, phase) {
        var p = P(), M = _M(), base = S.draft || _clone(_plan(M)); if (!base || !/^t:/.test(key)) return;
        var T = (base.targets || []).filter(function (t) { return 't:' + t.id === key; })[0]; if (!T) return;
        var x = _fromD(p, v.x, 'length'), y = _fromD(p, v.y, 'length');
        if (S.tab === 'plan') { T.e_ft = x; T.n_ft = y; }
        else {
            var az = Math.atan2(T.e_ft, T.n_ft), vz = ((S.D && _fin(S.D.vsAzi)) ? S.D.vsAzi : 0) * Math.PI / 180, c = Math.cos(az - vz);
            var hd = Math.abs(c) > 0.05 ? x / c : x; if (!(Math.hypot(T.n_ft, T.e_ft) > 1e-9)) az = vz;
            T.n_ft = hd * Math.cos(az); T.e_ft = hd * Math.sin(az); T.tvd_ft = y;
        }
        var cv = _byId('wpv_pl_cv'), ptr = !!(cv && cv._wp && cv._wp.drag && cv._wp.drag.handle != null);
        if (!ptr) phase = 'end';                // a keyboard step: written at once (a blur sends no 'end')
        S.draft = base; S.dragging = phase !== 'end';
        S.D = _design(M, base);
        if (phase === 'end') { S.draft = null; S.dragging = false; _write(base); return; }
        _drawView(); _mountRes();
    }

    // ── model writes ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _write(plan) {
        var Mm = _Mm(); if (!Mm || typeof Mm.write !== 'function') return { ok: false };
        var r = Mm.write({ plan: plan }), m = _byId('wpv_pl_msg');
        if (r && !r.ok) { S.msg = _vline(P(), 'fail', '✗ ' + ((r.errors || []).join(' ') || r.code)); if (m) m.innerHTML = S.msg; }
        return r;
    }
    function _newPlan(kind) {
        var M = _M(), mid = M && M.well && _fin(M.well.midPerfMd) ? M.well.midPerfMd : null, tvd = mid && mid > 3000 ? Math.round(mid / 100) * 100 : 9000;
        var s = kind === 's', disp = Math.round(tvd * (s ? 0.28 : 0.33) / 50) * 50, az = s ? 120 : 45, kop = Math.round(tvd * (s ? 0.19 : 0.22) / 100) * 100;
        var T = { id: 'T1', label: 'T1', n_ft: Math.round(disp * Math.cos(az * Math.PI / 180) * 1000) / 1000, e_ft: Math.round(disp * Math.sin(az * Math.PI / 180) * 1000) / 1000, tvd_ft: tvd, r_ft: 50 };
        var E = _E(), legs = s ? E.templates.sWell({ kopMd: kop, bur: 2.5, dropRate: 2, incEnd: 0, target: 'T1' }) : E.templates.buildHold({ kopMd: kop, bur: 3, target: 'T1' });
        if (!Array.isArray(legs)) return null;
        var dA = _datum(M); dA.datumOffset_ft = _num(dA.datumOffset_ft) || 0;   // what the model cleaner keeps (blank = 0)
        return { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: legs, targets: [T], datumAt: dA, slot: null, unc: null, adopted: null };
    }
    function _wellLabel() {
        var WS = G.WTS_wells, id = null, name = 'This well';
        try { id = WS && typeof WS.active === 'function' ? WS.active() : null; var l = WS && typeof WS.list === 'function' ? WS.list() : []; (l || []).forEach(function (w) { if (w && w.id === id) name = w.name; }); } catch (e) { /* single well */ }
        return { id: id, name: String(name || 'This well') };
    }
    // W0-C3: kind 'well', route 'wellperf', the well / n / hash in the text (≤ 200 characters: the name is shortened, the hash stays)
    function _journal(tail) {
        var A = G.WTS_audit; if (!A || A.NOT_BUILT || typeof A.append !== 'function') return;
        var w = _wellLabel(), idp = w.id ? ' (' + w.id + ')' : '', room = 200 - ("Well '" + "'" + idp + ': ' + tail).length, nm = w.name.length > room ? w.name.slice(0, Math.max(1, room - 1)) + '…' : w.name;
        try { A.append({ kind: 'well', route: 'wellperf', text: "Well '" + nm + "'" + idp + ': ' + tail }); } catch (e) { /* never fails the action */ }
    }
    function _adopt() {
        var p = P(), M = _M(), pl = _plan(M), E = _E(), Mm = _Mm(), m = _byId('wpv_pl_msg');
        var say = function (st, t) { S.msg = _vline(p, st, t); if (m) m.innerHTML = S.msg; };
        if (!pl || !E || !Mm) return;
        var D = _design(M, pl);
        if (!D || !D.ok || !(D.rows || []).length) { say('fail', '✗ The plan has failing checks or no stations — fix it before using it as the survey.'); return; }
        if (_datumState(M, pl).some(function (x) { return x.st === 'fail'; })) { say('fail', '✗ DATUM_MISMATCH: fix the depth datum or the slot elevation before using the plan as the survey.'); return; }   // 5.4 integration (review)
        var deep = _equip(M).filter(function (q) { return q.md > D.tdMd + 0.5; });
        var short = deep.length ? '⚠ PLAN_SHORT: the plan ends at ' + _len(p, D.tdMd) + ' MD, above ' + deep.map(function (q) { return q.label + ' ' + _len(p, q.md); }).join(', ') + '.' : '';
        var hasSv = ((M.well && M.well.survey) || []).length > 0;
        if ((hasSv || short) && typeof G.confirm === 'function' && !G.confirm((short ? short.replace('⚠ ', '') + ' ' : '') + (hasSv ? 'Replace the current survey (' + M.well.survey.length + ' stations) with the plan? Undo is available until you leave the well.' : 'Use the plan as the survey anyway?'))) { say('info', 'ℹ The survey was not changed.'); return; }
        var ad = E.adoptRows(D, { step: _opts(M).step });
        if (Array.isArray(ad)) ad = { ok: true, rows: ad };
        if (!ad || ad.ok === false || !Array.isArray(ad.rows) || !ad.rows.length) { say('fail', '✗ ' + ((ad && ad.errors || [])[0] || 'the plan rows could not be prepared')); return; }
        var prev = ((M.well && M.well.survey) || []).map(function (r) { return r.slice(); }), prevHash = _hash(prev);
        var v = typeof Mm.validate === 'function' ? Mm.validate({ survey: ad.rows }) : null, newSv = v && v.rec ? v.rec.survey : ad.rows, h16 = _hash(newSv);
        var np = _clone(pl); np.adopted = { at: new Date().toISOString(), hash16: h16, n: newSv.length, prevHash16: prevHash };
        var r = Mm.write({ survey: ad.rows, plan: np });
        if (!r || !r.ok) { say('fail', '✗ ' + ((r && r.errors || []).join(' ') || 'the survey could not be written')); return; }
        S.undo = { rows: prev, hash: prevHash, well: _wellLabel().id };
        _journal('survey replaced by plan ' + h16.slice(0, 8) + ' (' + newSv.length + ' stations)');
        say(short ? 'warn' : 'ok', (short ? short + ' ' : '✓ ') + 'The survey is now the plan (' + newSv.length + ' stations, MD · Inc · Azi). The solve, Well Dynamics, DFIT ("From the well model") and the integrity checks use it.');
        _remount(); _mountRes(); _drawView();
    }
    function _undo() {
        var p = P(), M = _M(), pl = _plan(M), Mm = _Mm(), m = _byId('wpv_pl_msg'); if (!S.undo || !Mm) return;
        var np = pl ? _clone(pl) : null; if (np) np.adopted = null;
        var patch = { survey: S.undo.rows }; if (np) patch.plan = np;
        var r = Mm.write(patch);
        if (!r || !r.ok) { S.msg = _vline(p, 'fail', '✗ ' + ((r && r.errors || []).join(' ') || 'undo failed')); if (m) m.innerHTML = S.msg; return; }
        _journal('survey restored ' + String(S.undo.hash).slice(0, 8));
        S.undo = null; S.msg = _vline(p, 'info', 'ℹ The previous survey is back.');
        _remount(); _mountRes(); _drawView();
    }
    function _compare() {
        var M = _M(), sv = _surveyStations(M), st = _stations(S.D), best = { max: 0, atMd: null, n: 0 };
        if (!sv.length || st.length < 2) { S.cmp = { n: 0 }; return; }
        sv.forEach(function (q) {
            var d = Infinity;
            for (var i = 0; i + 1 < st.length; i++) {
                var a = st[i], b = st[i + 1], ab = [b.n - a.n, b.e - a.e, b.tvd - a.tvd], aq = [q.n - a.n, q.e - a.e, q.tvd - a.tvd], l2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
                var f = l2 > 0 ? Math.max(0, Math.min(1, (aq[0] * ab[0] + aq[1] * ab[1] + aq[2] * ab[2]) / l2)) : 0, dx = aq[0] - f * ab[0], dy = aq[1] - f * ab[1], dz = aq[2] - f * ab[2];
                d = Math.min(d, Math.sqrt(dx * dx + dy * dy + dz * dz));
            }
            if (best.atMd == null || d > best.max) { best.max = d; best.atMd = q.md; }
            best.n++;
        });
        S.cmp = best;
    }
    function _scan() {
        var p = P(), M = _M(), pl = _plan(M), E = _E(), D = S.D; if (!pl || !E || !D) return;
        var o = _opts(M), slot = pl.slot || {}, sn = _num(slot.n_ft) || 0, se = _num(slot.e_ft) || 0;
        var why = _scanRefusal(M, pl);
        if (why) { S.scan = { ok: false, errors: [why.t], code: why.code }; return; }
        var off;
        try { off = E.offsets({ wells: S.testWells || undefined, allWells: o.allWells }); } catch (e) { off = { ok: false, errors: [String(e && e.message)] }; }
        if (!off || off.ok === false) { S.scan = { ok: false, errors: (off && off.errors) || ['the offset wells could not be read'], code: off && off.code }; return; }
        var ref, sep, wells, excluded;
        if (Array.isArray(off.offsets)) {
            // the 5.4/L1 engine (integration, L2-D2): offsets() lists every well with `excluded` inline and separation() takes the
            // reference() track ({kind, rows | depth, slot, Zd, unc}) with o.unc true / false; the drawing points are built here
            var refZd = 0;
            ref = typeof E.reference === 'function' ? E.reference(M, { D: D }) : null;
            if (!ref || ref.ok === false) { S.scan = { ok: false, errors: (ref && ref.errors) || ['this well has no path'], code: ref && ref.code }; return; }
            refZd = _num(ref.Zd) || 0;
            wells = []; excluded = [];
            off.offsets.forEach(function (w) {
                if (!w) return;
                if (w.excluded === 'SAME_WELL') return;                   // this well itself: not an offset, not listed
                if (w.excluded) { excluded.push({ id: w.id, name: w.name, code: w.excluded, reason: w.reason || '' }); return; }
                var sl = w.slot || {}, wn = _num(sl.n_ft) || 0, we = _num(sl.e_ft) || 0, dz = refZd - (_num(w.Zd) || 0), pts = [];
                if (w.kind === 'mc') {
                    var B = G.WTS_wellbore, r = null; try { r = B && typeof B.surveyMC === 'function' ? B.surveyMC(w.rows) : null; } catch (e3) { r = null; }
                    if (r && r.ok) pts = r.stations.map(function (q) { return { md: q.md, n: q.n + wn, e: q.e + we, tvd: q.tvd + dz }; });
                } else if (_fin(_num(w.depth))) pts = [{ md: 0, n: wn, e: we, tvd: dz }, { md: w.depth, n: wn, e: we, tvd: w.depth + dz }];
                wells.push(Object.assign({}, w, { pts: pts }));
            });
            try { sep = E.separation(ref, wells, { unc: !!o.unc, sfWarn: o.sfWarn }); } catch (e2) { sep = { ok: false, errors: [String(e2 && e2.message)] }; }
            if (sep && Array.isArray(sep.rows)) {
                sep.rows.filter(function (x) { return x && x.excluded; }).forEach(function (x) { excluded.push({ id: x.id, name: x.name, code: x.excluded, reason: x.reason || '' }); });
                sep.rows = sep.rows.filter(function (x) { return x && !x.excluded; });
            }
        } else {
            wells = off.wells || []; excluded = off.excluded || [];
            ref = { pts: _stations(D).map(function (r) { return { md: r.md, n: r.n + sn, e: r.e + se, tvd: r.tvd }; }), slot: pl.slot || null, datum: _datum(M), unc: o.unc ? (pl.unc || null) : null };
            try { sep = E.separation(ref, wells, { unc: o.unc ? (pl.unc || null) : null, k: pl.unc && _num(pl.unc.k), sfWarn: o.sfWarn }); } catch (e2) { sep = { ok: false, errors: [String(e2 && e2.message)] }; }
        }
        off = Object.assign({}, off, { wells: wells, excluded: excluded });
        S.scan = { ok: !!(sep && sep.ok !== false), off: off, sep: sep, excluded: excluded, sfWarn: o.sfWarn, unc: (sep && typeof sep.unc === 'boolean') ? sep.unc : o.unc, errors: sep && sep.errors };
        S.tab = 'ladder';
    }
    // 5.4 integration (review): this well is placed against the others only with its slot and datum elevation (rule V1) — the same defects
    // exclude another well from the scan (offsets()); before, a missing slot / elevation was taken as (0, 0) / 0 without a word
    function _scanRefusal(M, pl) {
        var d = _datum(M), slot = pl && pl.slot;
        if (!slot || !_fin(_num(slot.n_ft)) || !_fin(_num(slot.e_ft))) return { code: 'NO_SLOT', t: 'NO_SLOT: enter this well\'s slot (north / east) and its depth-datum elevation before scanning offset wells.' };
        if (d.datum !== 'MSL' && !_fin(_num(slot.datumElev_ft))) return { code: 'NO_DATUM', t: 'NO_DATUM: enter the elevation of the ' + d.datum + ' datum above MSL in the slot before scanning offset wells.' };
        var bad = _datumState(M, pl)[0];
        if (bad) return { code: bad.code, t: bad.code + (bad.code === 'DATUM_CHANGED' || _datumState(M, pl).length > 1 ? ': the targets were entered below another datum — choose "Keep targets in place" (or set the datum back) before scanning.' : ': set the slot elevation to 0 or change the datum before scanning.') };
        return null;
    }
    function _csvLines() {
        var M = _M(), pl = _plan(M), D = S.D; if (!pl || !D) return [];
        var q = function (v) { return _fin(v) ? String(Math.round(v * 1e4) / 1e4) : ''; }, dz = _datum(M).datum, p = P();
        var lv = function (v) { return _dv(p, v, 'length'); }, u = _lab(p, 'length', 'ft');   // 5.4 integration (review): lengths follow the unit system, as the page CSV
        var L = ['Well path plan', 'Quantity,Number,Unit', 'Plan TD MD,' + q(lv(D.tdMd)) + ',' + u, 'Plan TD TVD below ' + dz + ',' + q(lv(D.tdTvd)) + ',' + u, 'Maximum DLS,' + q(D.maxDls) + ',deg/100ft', 'Vertical-section azimuth,' + q(D.vsAzi) + ',deg',
            'MD (' + u + '),Inc (deg),Azi (deg),TVD (' + u + '),N (' + u + '),E (' + u + '),DLS (deg/100ft)'];
        _stations(D).forEach(function (r) { L.push([lv(r.md), r.inc, r.azi, lv(r.tvd), lv(r.n), lv(r.e), r.dls].map(q).join(',')); });
        return [L.join('\n')];
    }

    // ── 3D (WTS_wp_plan3d, §3.4) ───────────────────────────────────────────────────────────────────────────────────────────────────────
    function _dispose3d() { if (S.d3 && typeof S.d3.dispose === 'function') { try { S.d3.dispose(); } catch (e) { /* ignore */ } } S.d3 = null; S.d3Host = null; }
    function _show3d() {
        var host = _byId('wpv_pl_3dhost'), T3 = G.WTS_wp_plan3d, M = _M(), pl = _plan(M); if (!host || !T3 || !pl) return;
        _dispose3d();
        var slot = pl.slot || {}, sn = _num(slot.n_ft) || 0, se = _num(slot.e_ft) || 0, Zd = _datum(M).datum === 'MSL' ? 0 : (_num(slot.datumElev_ft) || 0);
        var pts = function (a) { return a.map(function (r) { return { md: r.md, n: r.n + sn, e: r.e + se, z: r.tvd - Zd }; }); };
        var data = { ref: { plan: pts(_stations(S.D)), survey: pts(_surveyStations(M)) },
            offsets: ((S.scan && S.scan.off && S.scan.off.wells) || []).map(function (w) { var row = ((S.scan.sep && S.scan.sep.rows) || []).filter(function (x) { return x.id === w.id; })[0]; return { name: w.name || w.id, pts: (w.pts || []).map(function (q) { return { md: q.md, n: q.n, e: q.e, z: q.tvd - Zd }; }), sfMin: row ? row.sfMin : null }; }),
            targets: (pl.targets || []).map(function (t) { return { id: t.id, label: t.label || t.id, n: t.n_ft + sn, e: t.e_ft + se, z: t.tvd_ft - Zd, r: _num(t.r_ft) || 0 }; }), ellipses: [] };
        S.d3Host = host;
        try { S.d3 = T3.mount(host, data, { lengthLabel: _lab(P(), 'length', 'ft'), toDisp: function (v) { return _dv(P(), v, 'length'); } }); } catch (e) { S.d3 = null; }
        if (S.d3 && S.d3.ok === false) S.d3 = null;
    }
    function _setTab(t) {
        S.tab = t;
        var cw = _byId('wpv_pl_cv'), h3 = _byId('wpv_pl_3dhost');
        if (cw && cw.parentNode && cw.parentNode.style) cw.parentNode.style.display = t === '3d' ? 'none' : '';
        if (h3 && h3.style) h3.style.display = t === '3d' ? '' : 'none';
        Array.prototype.forEach.call((typeof document !== 'undefined' && document.querySelectorAll) ? document.querySelectorAll('#wpv_pl_tabs [data-tab3]') : [], function (b) { if (b.classList) b.classList.toggle('on', b.getAttribute('data-tab3') === t); });
        if (t === '3d') _show3d(); else { _dispose3d(); _drawView(); }
    }

    // ── hooks ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function render(live) {
        if (live || S.dragging || !_E()) return;
        var M = _M(), pl = _plan(M);
        S.D = pl ? _design(M, pl) : null;
        if (_byId('wpv_pl_wrap') && _sigOf(M) !== S.sig) _remount();
        else if (_byId('wpv_pl_card')) _fill(M);
        _mountRes();
        if (S.d3 && S.d3Host !== _byId('wpv_pl_3dhost')) _dispose3d();            // the host was replaced (a page re-render)
        if (S.tab === '3d' && pl && !S.d3 && _byId('wpv_pl_3dhost')) _show3d();
        _drawView();
    }
    // re-fill the model-backed editors from M.plan in the display units (a unit switch, an Undo), except the control being edited
    function _fill(M) {
        var p = P(), pl = _plan(M); if (!pl) return;
        var ae = (typeof document !== 'undefined') ? document.activeElement : null, put = function (id, v) { var e = _byId(id); if (e && e !== ae) e.value = v; };
        var slot = pl.slot || {};
        put('wpv_pl_slotn', _show(_dv(p, _num(slot.n_ft), 'length'))); put('wpv_pl_slote', _show(_dv(p, _num(slot.e_ft), 'length'))); put('wpv_pl_elev', _show(_dv(p, _num(slot.datumElev_ft), 'length')));
        if (pl.tie && pl.tie.fromSurveyMd != null) put('wpv_pl_tiemd', _show(_dv(p, _num(pl.tie.fromSurveyMd), 'length')));
        (pl.targets || []).forEach(function (t, i) { ['n_ft', 'e_ft', 'tvd_ft', 'r_ft'].forEach(function (f) { put('wpv_pl_t' + i + '_' + f, _show(_dv(p, _num(t[f]), 'length'))); }); });
        (pl.legs || []).forEach(function (lg, i) { ['len', 'toMd', 'toTvd'].forEach(function (f) { if (lg[f] != null) put('wpv_pl_l' + i + '_' + f, _show(_dv(p, _num(lg[f]), 'length'))); }); });
    }
    function _patch(el, pl) {
        var p = P(), id = el.id, raw = String(el.value == null ? '' : el.value).trim(), v = raw === '' ? null : _num(raw), m;
        if (id === 'wpv_pl_tie') { pl.tie = el.value === 'survey' ? { fromSurveyMd: (function () { var sv = (_M().well.survey || []); return sv.length ? sv[sv.length - 1][0] : 0; })() } : { md: 0, inc: 0, azi: 0 }; return true; }
        if (id === 'wpv_pl_tiemd') { pl.tie = { fromSurveyMd: v == null ? 0 : _fromD(p, v, 'length') }; return true; }
        if (id === 'wpv_pl_slotn' || id === 'wpv_pl_slote' || id === 'wpv_pl_elev') {
            pl.slot = pl.slot || { n_ft: null, e_ft: null, datumElev_ft: null };
            pl.slot[{ wpv_pl_slotn: 'n_ft', wpv_pl_slote: 'e_ft', wpv_pl_elev: 'datumElev_ft' }[id]] = v == null ? null : _fromD(p, v, 'length');
            if (pl.slot.n_ft == null && pl.slot.e_ft == null && pl.slot.datumElev_ft == null) pl.slot = null;
            else { if (pl.slot.n_ft == null) pl.slot.n_ft = 0; if (pl.slot.e_ft == null) pl.slot.e_ft = 0; }   // the model keeps a slot only with N and E (5.4 integration)
            return true;
        }
        if ((m = /^wpv_pl_t(\d+)_(label|n_ft|e_ft|tvd_ft|r_ft)$/.exec(id))) {
            var t = (pl.targets || [])[+m[1]]; if (!t) return false;
            if (m[2] === 'label') t.label = String(el.value || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 24) || t.id; else t[m[2]] = v == null ? (m[2] === 'r_ft' ? 0 : t[m[2]]) : _fromD(p, v, 'length');
            return true;
        }
        if ((m = /^wpv_pl_l(\d+)_(len|toMd|toTvd|dls|tf|toInc|toAzi|dropDls|incEnd|target)$/.exec(id))) {
            var lg = (pl.legs || [])[+m[1]]; if (!lg) return false;
            if (m[2] === 'target') lg.target = el.value;
            else if (m[2] === 'len' || m[2] === 'toMd' || m[2] === 'toTvd') { if (lg.type === 'hold') { delete lg.len; delete lg.toMd; delete lg.toTvd; } lg[m[2]] = v == null ? null : _fromD(p, v, 'length'); }
            else if (m[2] === 'toInc' || m[2] === 'toAzi') {
                // end angles need both: the other one starts at the leg's current end (the model drops a curve with only one, 5.4 integration)
                var en = _legEnd(+m[1]), oth = m[2] === 'toInc' ? 'toAzi' : 'toInc';
                delete lg.tf; delete lg.len; lg[m[2]] = v;
                if (lg[oth] == null && en) lg[oth] = oth === 'toInc' ? en.inc1 : en.azi1;
            }
            else if (m[2] === 'tf') { var en2 = _legEnd(+m[1]); delete lg.toInc; delete lg.toAzi; lg.tf = v; if (lg.len == null) lg.len = en2 && en2.len > 0 ? en2.len : 300; }
            else lg[m[2]] = v;
            return true;
        }
        if ((m = /^wpv_pl_u_(sigSurf_ft|misalign_deg|azi_deg|depthScale|k)$/.exec(id))) { pl.unc = pl.unc || { sigSurf_ft: null, misalign_deg: null, azi_deg: null, depthScale: null, k: null }; pl.unc[m[1]] = v == null ? null : (m[1] === 'sigSurf_ft' ? _fromD(p, v, 'length') : v); return true; }
        return false;
    }
    // the summed length and the end angles of leg i in the last design (its pieces)
    function _legEnd(i) {
        var D = S.D, ps = D && (D.pieces || D.legs) || [], out = null;
        ps.forEach(function (q) { if (q && q.i === i) out = { inc1: q.inc1, azi1: q.azi1, len: (out ? out.len : 0) + (_num(q.len) || 0) }; });
        return out;
    }
    // an edit that the model's plan cleaner would drop (an incomplete leg or target, a slot without N / E) is not written: the typed value stays
    // and the card says why (5.4 integration: before, the row disappeared on the next re-render)
    function _dropped(pl) {
        var Mm = _Mm(); if (!Mm || typeof Mm.planClean !== 'function') return '';
        var c = null; try { c = Mm.planClean(pl); } catch (e) { return ''; }
        var o = c && (c.plan || c.rec || c);
        if (!o || !Array.isArray(o.legs)) return '';
        if (o.legs.length < (pl.legs || []).length) { for (var i = 0; i < (pl.legs || []).length; i++) if (!o.legs[i] || o.legs[i].type !== pl.legs[i].type) return 'leg ' + (i + 1) + ' is incomplete (a hold needs a length, an MD or a TVD; a curve a DLS and a toolface with a length, or both end angles)'; return 'a leg is incomplete'; }
        if (Array.isArray(o.targets) && o.targets.length < (pl.targets || []).length) return 'a target needs N, E and TVD';
        return '';
    }
    function change(el) {
        if (!el || !el.id || el.id.indexOf('wpv_pl_') !== 0) return false;   // W0-C2: the page calls every extension for every wpv_* control
        var pl = _clone(_plan(_M())); if (!pl || !_E()) return true;
        if (_patch(el, pl)) {
            var why = _dropped(pl), m = _byId('wpv_pl_msg');
            if (why) { S.msg = _vline(P(), 'warn', '⚠ Not saved: ' + why + '.'); if (m) m.innerHTML = S.msg; return true; }
            _write(pl);
        }
        return true;
    }
    function input(el) { return !!(el && el.id && el.id.indexOf('wpv_pl_') === 0); }
    function act(a, btn) {
        if (typeof a !== 'string' || a.indexOf('wpv_pl_') !== 0) return false;
        var E = _E(), M = _M(), pl = _clone(_plan(M)), m = _byId('wpv_pl_msg'); if (!E) return true;
        S.msg = ''; if (m) m.innerHTML = '';
        if (a === 'wpv_pl_tpl_bh' || a === 'wpv_pl_tpl_s') { var np = _newPlan(a === 'wpv_pl_tpl_s' ? 's' : 'bh'); if (np) _write(np); return true; }
        if (!pl) return true;
        if (a === 'wpv_pl_design') { S.D = _design(M, pl); _mountRes(); _drawView(); return true; }
        if (a === 'wpv_pl_adopt') { _adopt(); return true; }
        if (a === 'wpv_pl_undo') { _undo(); return true; }
        if (a === 'wpv_pl_cmp') { _compare(); _mountRes(); return true; }
        if (a === 'wpv_pl_scan') { _scan(); _remount(); _mountRes(); _drawView(); return true; }
        if (a === 'wpv_pl_3d') { _setTab('3d'); return true; }
        if (a === 'wpv_pl_tab') { _setTab(btn && btn.getAttribute ? btn.getAttribute('data-tab3') : 'plan'); return true; }
        if (a === 'wpv_pl_csv') {
            var csv = _csvLines().join('\n'); S.lastCsv = csv;
            try { var blob = new Blob([csv], { type: 'text/csv' }), an = document.createElement('a'); an.href = URL.createObjectURL(blob); an.download = 'well_path_plan_' + new Date().toISOString().slice(0, 10) + '.csv'; an.click(); if (URL.revokeObjectURL) URL.revokeObjectURL(an.href); } catch (e) { /* no download here */ }
            return true;
        }
        if (a === 'wpv_pl_datum_keep') { _keepTargets(M, pl); return true; }
        if (a === 'wpv_pl_tgt_add') { var k = (pl.targets || []).length + 1, id = 'T' + k; while ((pl.targets || []).some(function (t) { return t.id === id; })) id = 'T' + (++k); var last = (pl.targets || [])[(pl.targets || []).length - 1] || { n_ft: 0, e_ft: 0, tvd_ft: 5000 }; (pl.targets = pl.targets || []).push({ id: id, label: id, n_ft: last.n_ft, e_ft: last.e_ft, tvd_ft: last.tvd_ft + 500, r_ft: 50 }); _write(pl); return true; }
        if (a === 'wpv_pl_tgt_del') { if ((pl.targets || []).length > 1) { var gone = pl.targets.pop().id; pl.legs = (pl.legs || []).filter(function (l) { return l.target !== gone; }); _write(pl); } return true; }
        if (a === 'wpv_pl_leg_add') {
            var ty = btn && btn.getAttribute ? btn.getAttribute('data-leg') : 'hold', t0 = (pl.targets || [])[0];
            (pl.legs = pl.legs || []).push(ty === 'curve' ? { type: 'curve', dls: 3, tf: 0, len: 300 } : (ty === 'toTarget' && t0 ? { type: 'toTarget', target: t0.id, dls: 3 } : { type: 'hold', len: 500 }));
            _write(pl); return true;
        }
        if (a === 'wpv_pl_leg_del') { (pl.legs || []).pop(); _write(pl); return true; }
        if (a === 'wpv_pl_clear') { if (typeof G.confirm === 'function' && !G.confirm('Remove the well path plan of this well? The survey is not changed.')) return true; _dispose3d(); S.scan = null; S.cmp = null; S.tab = 'plan'; var Mm = _Mm(); if (Mm) Mm.write({ plan: null }); return true; }
        return true;
    }
    // "Keep targets in place" (L2-D5, extended at the 5.4 integration review): the same datum type → shift by the change of datumOffset_ft; another
    // type (RKB / GL / MSL) → keep z = TVD − Z_d: shift by Z_d(new) − Z_d(old), Z_d(MSL) = 0, the old one = the slot elevation, the new one asked
    // for (prompt) unless the new datum is MSL; the slot elevation is rewritten in the same write. Nothing known to shift by → refused, warning kept.
    function _keepTargets(M, pl) {
        var p = P(), d = _datum(M), at = pl.datumAt || d, say = function (st, t) { var m = _byId('wpv_pl_msg'); S.msg = _vline(p, st, t); if (m) m.innerHTML = S.msg; };
        var dd, newElev = null;
        if (at.datum === d.datum) dd = (_num(d.datumOffset_ft) || 0) - (_num(at.datumOffset_ft) || 0);
        else {
            var slot = pl.slot;
            if (!slot) { say('warn', '⚠ Enter the slot first: the targets cannot be moved to ' + d.datum + ' without it.'); return; }
            // both elevations are asked for (the old one offered from the slot, which the card may already have told the user to change), so
            // a shift is never taken silently from a field edited meanwhile; MSL is 0 and not asked
            var ul = _lab(p, 'length', 'ft'), ask = function (which, dn, def) {
                if (dn === 'MSL') return 0;
                if (typeof G.prompt !== 'function') return null;
                var ans = G.prompt('Elevation of the ' + which + ' ' + dn + ' datum above MSL in the slot (' + ul + '). The targets keep their depth below MSL.', _fin(def) ? _show(_dv(p, def, 'length')) : '');
                var zv = _num(ans); return _fin(zv) ? _fromD(p, zv, 'length') : null;
            };
            var zOld = ask('old', at.datum, _num(slot.datumElev_ft));
            if (!_fin(zOld)) { say('warn', '⚠ Enter the elevation of the old ' + at.datum + ' datum first: the targets were not moved.'); return; }
            var zNew = ask('new', d.datum, null);
            if (!_fin(zNew)) { say('warn', '⚠ Enter the elevation of the new ' + d.datum + ' datum first: the targets were not moved.'); return; }
            dd = zNew - zOld; newElev = zNew;
        }
        (pl.targets || []).forEach(function (t) { if (_fin(t.tvd_ft)) t.tvd_ft = t.tvd_ft + dd; });
        if (newElev != null) pl.slot.datumElev_ft = newElev;
        pl.datumAt = { datum: d.datum, datumOffset_ft: _num(d.datumOffset_ft) || 0 };
        var r = _write(pl);
        if (r && r.ok !== false) say('ok', '✓ Targets moved by ' + _len(p, dd, 1) + ' (now below ' + d.datum + ').');
    }
    function marks() {
        var M = _M(), pl = _plan(M), ch = _chip(M, pl), D = S.D; if (!pl || !D || !ch || !ch.on) return [];
        var out = [];
        (D.legs || []).forEach(function (l) {           // from the inclination trend of each leg (a hold keeps it)
            if (!_fin(l.inc0) || !_fin(l.inc1)) return;
            if (l.inc1 > l.inc0 + 1e-6) out.push({ md: l.md1, kind: 'tick', label: 'EOB', color: '#f0883e' });
            else if (l.inc1 < l.inc0 - 1e-6) { out.push({ md: l.md0, kind: 'tick', label: 'SOD', color: '#f0883e' }); out.push({ md: l.md1, kind: 'tick', label: 'EOD', color: '#f0883e' }); }
        });
        return out;
    }
    function targets() {
        var pl = _plan(_M()); if (!pl || !_E()) return [];
        var hit = {}; ((S.D && S.D.targets) || []).forEach(function (t) { hit[t.id] = t.inside; });
        return (pl.targets || []).filter(function (t) { return _fin(t.n_ft) && _fin(t.e_ft) && _fin(t.tvd_ft); }).map(function (t) { return { n: t.n_ft, e: t.e_ft, tvd: t.tvd_ft, r: _num(t.r_ft) || 0, label: t.label || t.id, hit: hit[t.id] }; });
    }
    function csv() { return _csvLines(); }
    function notes() {
        if (!_plan(_M()) || !_E()) return [];
        return ['Well path plan: legs and targets on minimum curvature (closed-form circular arcs; every station through the same minimum-curvature core as the survey), TVD below the well\'s depth datum, north / east from the slot. Position uncertainty and the separation factor are ' + PROV + '; the separation factor is ' + SCREEN + '. Using the plan as the survey carries its doglegs into the integrity bending check.'];
    }
    function reset() { S.undo = null; S.scan = null; S.cmp = null; S.draft = null; S.dragging = false; S.D = null; S.msg = ''; if (S.tab === 'ladder' || S.tab === '3d') S.tab = 'plan'; _dispose3d(); }
    function resize() { _drawView(); }

    var X = G.WTS_wellperf_ext = G.WTS_wellperf_ext || {};   // merge, never replace
    X.plan = { stepHtml: stepHtml, outHtml: outHtml, resHtml: resHtml, render: render, act: act, change: change, input: input, marks: marks, targets: targets, csv: csv, notes: notes, reset: reset, resize: resize,
        _test: { state: function () { return S; }, wells: function (list) { S.testWells = list || null; } } };
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf(NAME); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
    if (typeof document !== 'undefined' && document.addEventListener) {
        // the page has no step-change hook: a step button other than ③ drops the 3D view (its WebGL context) right away
        document.addEventListener('click', function (e) {
            var t = e && e.target, b = t && t.closest ? t.closest('#wp_steps [data-step]') : null;
            if (b && b.getAttribute('data-step') !== '3' && S.d3) { _dispose3d(); if (S.tab === '3d') S.tab = 'plan'; }
        });
    }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, E = G.WTS_wellperf_ext && G.WTS_wellperf_ext.plan;
    if (!(E && typeof E.stepHtml === 'function' && E.act('other') === false && E.change({ id: 'wpv_wcd_n' }) === false) && typeof console !== 'undefined') console.error('[wp-planui] extension malformed');
})();
