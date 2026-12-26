// =============================================================================
// WTS — 49-calc-testcost-ui.js  (Round 9; helper module: no page in window.WTS_calcRegistry, no sidebar row, no route)
// -----------------------------------------------------------------------------
// Release 5.5, lane 5.5/L1 — the "⑦ Programme & cost" card (docs/V5X-PLAN.md §5.5-0 55-D1 / D3, §5.5-6 5.5/L1; fixture tests/_v5x-55-shapes.js).
//
//   WTS_testcostUi = { VERSION, mount(el, {host:'testlog'|'design'}), fromPlan(plan, {nav}) , read(), state(), reportBlocks(), hasEstimate(),
//                      estimateNow() }
// Mounted as step ⑦ of the Test Data Sheet through G.WTS_testlog_ext (pushed here at load; 49-calc-testlog.js runs the mount loop after ⑥),
// and reached from PRiSM → Tools → Test programme ("Cost this programme" → fromPlan(PLAN) → the testlog page; R55-C3 passed, so the
// design-tool host is only a fallback mount).
// Storage: ONE well-scoped key wts_testcost = {v:1, concepts:[PROG] (1–4), active, ruleSet: RULESET | null, recorded:[{at, name, P50, P90, hash16}] (≤ 20)},
// written through WTS_lsSet only after a user action (an edit, Estimate, From …, Record), ≤ 60 kB (a larger value is refused with a message);
// device pref wtspref_testcost_rules = user rule sets (≤ 10, ≤ 20 kB). Nothing is written by a mount, so a project without cost stays byte-equal
// (TC-ID-1). The root #tc_root carries data-no-persist (the host autosave skips it); while closed (no key) the card is .rp-skip / data-rp-nosnap,
// so the testlog report is unchanged.
// Money is untagged (the currency is a free label ≤ 8 characters, '' shows "cost", no conversion — OD55-9); durations are hours (units `time`).
// No money ships: every rate is 0 until the user enters it (OD55-2). Every result says "estimate from your rates and durations — not a quotation".
// Events: document 'wts:testcost-changed' {wellId, concept, P50} after an estimate; WTS_state.testcost = {ok, P50, P90, ml, eac, ts}; the card
// re-estimates on 'wts:testlog-changed' only when the actuals of its programme change (no timer, no polling).
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var VERSION = '1.0.0', KEY = 'wts_testcost', RKEY = 'wtspref_testcost_rules', MAXB = 60 * 1024, MAXRB = 20 * 1024;
    var LABEL = 'estimate from your rates and durations — not a quotation';
    var NOTES = 'Estimate from your rates and durations — not a quotation. Steps are sequential (overlapping operations are not modelled). ' +
        'Durations are triangular (your low / most likely / high) and independent unless "fully correlated" is chosen — the fully correlated run bounds the spread when delays share a cause. ' +
        'From the test design, the P10 / P90 objective times are used as the triangle ends (narrower than the plan\'s own spread) and the last-period ratios are reused for earlier periods; a period without an objective takes 0.9 / 1.3 × its duration. ' +
        'Time and cost percentiles are taken separately (the P90-cost sample is not the P90-time sample). Example durations are an example — replace them with your own. All methods are assumptions (no published worked example).';
    var KINDS = ['rigup', 'cleanup', 'flow', 'shutin', 'sampling', 'rigdown', 'standby', 'other'];
    var KL = { rigup: 'Rig-up', cleanup: 'Clean-up', flow: 'Flow', shutin: 'Shut-in', sampling: 'Sampling', rigdown: 'Rig-down', standby: 'Standby', other: 'Other' };
    var RK = ['equipment', 'crew', 'service', 'other'];
    var PENDING = '';   // a message for the next mount (the design-tool hand-off lands on the testlog page)
    var CUR = null;   // the mounted card {el, host, S, open, est, cmp, actSig, msg} — reset on every mount and on a well / project change

    function _doc() { return (typeof document !== 'undefined') ? document : null; }
    function $(id) { var d = _doc(); return d ? d.getElementById(id) : null; }
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _s(v, n) { v = v == null ? '' : String(v); return n && v.length > n ? v.slice(0, n) : v; }
    function _clone(o) { return JSON.parse(JSON.stringify(o)); }
    function _E() { var T = G.WTS_testcost; return (T && !T.NOT_BUILT && typeof T.estimate === 'function') ? T : null; }
    function _dc() { var N = G.WTS_numFormat; try { return !!(N && typeof N.decimalComma === 'function' && N.decimalComma()); } catch (e) { return false; } }
    function _parse(t) {
        var s = String(t == null ? '' : t).trim(); if (s === '') return null;
        var N = G.WTS_numFormat, v = (N && typeof N.parse === 'function') ? N.parse(s) : parseFloat(s.replace(',', '.'));
        return _fin(v) ? v : NaN;
    }
    function _in(v) { if (!_fin(v)) return ''; var s = String(Math.round(v * 1e6) / 1e6); return _dc() ? s.replace('.', ',') : s; }
    function _fmt(v, dp) {
        if (!_fin(v)) return '—';
        var N = G.WTS_numFormat;
        if (N && typeof N.format === 'function') { try { return N.format(v, dp, dp); } catch (e) { /* fall back */ } }
        var s = v.toFixed(dp); return _dc() ? s.replace('.', ',') : s;
    }
    function _hl() { var U = G.WTS_units; try { if (U && typeof U.label === 'function') { var l = U.label('time'); if (l) return l; } } catch (e) { /* ignore */ } return 'h'; }
    function _cur(c) { return (c && c.currency) ? c.currency : 'cost'; }
    function _wellId() { var W = G.WTS_wells; try { return (W && typeof W.active === 'function') ? W.active() : null; } catch (e) { return null; } }
    function _ls() { try { return G.localStorage || null; } catch (e) { return null; } }

    // ── storage ──────────────────────────────────────────────────────────
    function read() {
        var L = _ls(); if (!L) return null;
        var raw = null; try { raw = L.getItem(KEY); } catch (e) { return null; }
        if (!raw) return null;
        var o = null; try { o = JSON.parse(raw); } catch (e) { return null; }
        if (!o || o.v !== 1 || !Array.isArray(o.concepts) || !o.concepts.length) return null;
        o.concepts = o.concepts.slice(0, 4).map(_normProg);
        o.active = (_fin(o.active) && o.active >= 0 && o.active < o.concepts.length) ? Math.floor(o.active) : 0;
        o.recorded = Array.isArray(o.recorded) ? o.recorded.slice(-20) : [];
        o.ruleSet = (o.ruleSet && typeof o.ruleSet === 'object' && o.ruleSet.kinds) ? o.ruleSet : null;
        return o;
    }
    function _write(S) {
        var txt = JSON.stringify(S);
        if (txt.length > MAXB) return { ok: false, msg: 'Not saved: the programme is larger than 60 kB (' + Math.round(txt.length / 1024) + ' kB). Remove steps, resources or concepts.' };
        var ok = false;
        try { ok = typeof G.WTS_lsSet === 'function' ? G.WTS_lsSet(KEY, txt) !== false : (_ls() ? (_ls().setItem(KEY, txt), true) : false); } catch (e) { ok = false; }   /* ls-raw: fallback */
        return ok ? { ok: true } : { ok: false, msg: 'Not saved: device storage refused the programme.' };
    }
    function _userRules() {
        var L = _ls(), a = [];
        try { a = JSON.parse((L && L.getItem(RKEY)) || '[]'); } catch (e) { a = []; }
        return Array.isArray(a) ? a.filter(function (r) { return r && r.id && r.kinds; }).slice(0, 10) : [];
    }
    function _allRules() { var T = _E(); return (T ? T.rules() : []).concat(_userRules()); }
    function _activeRules(S) { return (S && S.ruleSet) || (_E() ? _E().rules('example-1') : null); }
    function _newProg(i) { return { v: 1, name: 'Concept ' + (i + 1), currency: '', steps: [], resources: [], sim: { n: 4000, seed: 1, corr: 'independent' } }; }
    function _normProg(p) {
        p = (p && typeof p === 'object') ? p : _newProg(0);
        return { v: 1, name: _s(p.name, 40), currency: _s(p.currency, 8), steps: Array.isArray(p.steps) ? p.steps.slice(0, 40) : [],
                 resources: Array.isArray(p.resources) ? p.resources.slice(0, 30) : [],
                 sim: { n: (p.sim && _fin(p.sim.n)) ? p.sim.n : 4000, seed: (p.sim && _fin(p.sim.seed)) ? p.sim.seed : 1, corr: (p.sim && p.sim.corr === 'full') ? 'full' : 'independent' } };
    }
    function _blank() { return { v: 1, concepts: [_newProg(0)], active: 0, ruleSet: null, recorded: [] }; }
    function _nextId(list, p) { var n = 1, ids = {}; list.forEach(function (x) { ids[x.id] = 1; }); while (ids[p + n]) n++; return p + n; }

    // ── actuals (testlog host only; W0-C1 periods from the page state) ───
    function _periods() { var s = G.WTS_state && G.WTS_state.testlog; return (s && Array.isArray(s.periods)) ? s.periods : []; }
    function _actFor(prog) {
        if (!CUR || CUR.host !== 'testlog') return null;
        var linked = prog.steps.some(function (s) { return s && (s.periodId || _fin(s.actual_h)); });
        if (!linked) return null;
        var P = _periods().map(function (p) { return { id: p.id, kind: p.kind, t0: p.t0, t1: p.t1 }; });
        return _E().actualsFrom(P, prog);
    }

    // ── estimate ─────────────────────────────────────────────────────────
    function _run() {
        var T = _E(); if (!T || !CUR) return null;
        var S = CUR.S, prog = S.concepts[S.active], act = _actFor(prog);
        CUR.actSig = JSON.stringify(act);
        CUR.est = T.estimate(prog, act ? { actuals: act } : {});
        CUR.cmp = S.concepts.length > 1 ? T.compare(S.concepts) : null;
        var e = CUR.est;
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.testcost = e.ok ? { ok: true, P50: e.p ? e.p.P50.cost : null, P90: e.p ? e.p.P90.cost : null, ml: e.ml.cost, eac: e.eac, ts: Date.now() } : { ok: false, ts: Date.now() };
        try {
            var d = _doc();
            if (d && typeof G.CustomEvent === 'function') d.dispatchEvent(new G.CustomEvent('wts:testcost-changed', { detail: { wellId: _wellId(), concept: S.active, P50: G.WTS_state.testcost.P50 == null ? null : G.WTS_state.testcost.P50 } }));
        } catch (x) { /* ignore */ }
        return e;
    }
    function estimateNow() { if (!CUR) return null; var e = _run(); _paintRes(); return e; }

    // the page kit is used on the Test Data Sheet only: the PRiSM drawer has tabs of its own
    function _kit() { return !!(CUR && CUR.host === 'testlog' && G.WTS_panes && G.WTS_ui && G.WTS_ui.layout); }
    function _frame(view) {
        var root = $('tc_root'), bar = $('tc_tabs'); if (!_kit() || !CUR.open || !root || !bar || !root.querySelector || !root.querySelector('[data-wts-view]')) return;
        CUR.views = G.WTS_panes(root, { key: 'testcost', sub: true, attr: 'data-wts-view', host: bar, label: 'Programme and estimate', remember: false, first: view || CUR.view || 'prog', tabs: [{ id: 'prog', label: 'Programme', help: 'cost' }, { id: 'est', label: 'Time & cost', help: 'cost' }], onOpen: function (id) { if (CUR) CUR.view = id; if (id === 'est') _chart(); } });
        _main();
    }
    // Estimate is the orange button until its numbers stand there
    function _main() { var b = $('tc_est'); if (b && b.classList && _kit()) b.classList.toggle('wts-b--main', !(CUR.est && CUR.est.ok)); }
    // a deletion can be taken back until the next change
    function _undo(text, was) {
        var k = G.WTS_ui, me = CUR; if (!k || !k.done || !_kit()) return; CUR.undo = true;
        k.done(text, { undo: function () { if (CUR !== me && !(CUR && CUR.el === me.el)) return; CUR.undo = false; CUR.S = JSON.parse(was); _stale(); _save(); _paint(); } });
    }

    // ── markup ───────────────────────────────────────────────────────────
    function _opt(v, label, cur) { return '<option value="' + _esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + _esc(label) + '</option>'; }
    // what a cell is called, for a reader of the screen and for the help (its id while it is used, see mount)
    var WORDS = { lo: 'Low', ml: 'Most likely', hi: 'High', actual_h: 'Actual', perHour: 'Per hour', fixed: 'Fixed', rate_day: 'Rate per day', mob: 'Mobilisation', demob: 'Demobilisation', from: 'From', to: 'To' };
    function _cell(k, j, v, w, attr) { return '<td><input type="text" inputmode="decimal" class="tc-in" data-' + attr + '="' + j + '" data-k="' + k + '" value="' + _esc(_in(v)) + '" style="width:' + (w || 5) + 'em" aria-label="' + _esc(WORDS[k]) + (attr === 'tc-s' ? ', step ' : ', resource ') + (j + 1) + '"></td>'; }
    function _stepsHtml(p) {
        var per = CUR.host === 'testlog' ? _periods() : [], hl = _esc(_hl());
        var h = '<div style="max-width:100%;overflow-x:auto"><table class="dtable" id="tc_steps" data-no-stack><thead><tr><th>#</th><th>Kind</th><th>Step</th><th>Low (' + hl + ')</th><th>Most likely (' + hl + ')</th><th>High (' + hl + ')</th><th>Source</th>' +
            (CUR.host === 'testlog' ? '<th>Test period</th><th>Actual (' + hl + ')</th>' : '') + '<th>Per hour</th><th>Fixed</th><th></th></tr></thead><tbody>';
        p.steps.forEach(function (s, j) {
            var d = s.dur || {};
            h += '<tr data-tc-row="' + j + '"><td>' + (j + 1) + '</td><td><select class="tc-in" data-tc-s="' + j + '" data-k="kind" aria-label="Kind, step ' + (j + 1) + '">' + KINDS.map(function (k) { return _opt(k, KL[k], s.kind); }).join('') + '</select></td>' +
                '<td><input type="text" class="tc-in" data-tc-s="' + j + '" data-k="label" maxlength="60" value="' + _esc(s.label || '') + '" style="width:9em" aria-label="Step ' + (j + 1) + '"></td>' +
                _cell('lo', j, d.lo, 4.5, 'tc-s') + _cell('ml', j, d.ml, 4.5, 'tc-s') + _cell('hi', j, d.hi, 4.5, 'tc-s') +
                '<td><span class="tc-chip">' + _esc(s.src === 'plan' ? 'plan' : (s.src === 'rule' ? 'rule' : 'user')) + '</span></td>';
            if (CUR.host === 'testlog') {
                var ids = per.map(function (x) { return String(x.id); }); if (s.periodId && ids.indexOf(String(s.periodId)) === -1) ids.push(String(s.periodId));
                h += '<td><select class="tc-in" data-tc-s="' + j + '" data-k="periodId" aria-label="Test period, step ' + (j + 1) + '">' + _opt('', '—', String(s.periodId || '')) + ids.map(function (x) { return _opt(x, x, String(s.periodId || '')); }).join('') + '</select></td>' +
                    _cell('actual_h', j, s.actual_h, 4.5, 'tc-s');
            }
            h += _cell('perHour', j, s.perHour || 0, 5, 'tc-s') + _cell('fixed', j, s.fixed || 0, 6, 'tc-s') +
                '<td><button type="button" class="btn btn-secondary" data-tc-act="delstep" data-tc-i="' + j + '" aria-label="Delete step ' + (j + 1) + '">×</button></td></tr>';
        });
        if (!p.steps.length) h += '<tr><td colspan="12">No steps yet: press "From the test design" or "From the rule set", or add a step.</td></tr>';
        return h + '</tbody></table></div>';
    }
    function _resHtml(p) {
        var so = p.steps.map(function (s, j) { return [s.id, (j + 1) + ' ' + (s.label || KL[s.kind] || s.kind)]; });
        var sel = function (i, k, v) { var n = so.filter(function (o) { return o[0] === v; })[0]; return '<select class="tc-in" data-tc-r="' + i + '" data-k="' + k + '" title="' + _esc(n ? n[1] : '') + '" aria-label="' + WORDS[k] + ', resource ' + (i + 1) + '">' + so.map(function (o) { return _opt(o[0], o[1], v); }).join('') + '</select>'; };
        var h = '<div style="max-width:100%;overflow-x:auto"><table class="dtable" id="tc_rtab" data-no-stack><thead><tr><th>Resource</th><th>Kind</th><th>Rate per day</th><th>From</th><th>To</th><th>Mobilisation</th><th>Demobilisation</th><th></th></tr></thead><tbody>';
        p.resources.forEach(function (r, i) {
            h += '<tr><td><input type="text" class="tc-in" data-tc-r="' + i + '" data-k="name" maxlength="60" value="' + _esc(r.name || '') + '" style="width:14em" aria-label="Resource ' + (i + 1) + '"></td>' +
                '<td><select class="tc-in" data-tc-r="' + i + '" data-k="kind" aria-label="Kind, resource ' + (i + 1) + '">' + RK.map(function (k) { return _opt(k, k, r.kind); }).join('') + '</select></td>' +
                _cell('rate_day', i, r.rate_day || 0, 6, 'tc-r') + '<td>' + sel(i, 'from', r.from) + '</td><td>' + sel(i, 'to', r.to) + '</td>' +
                _cell('mob', i, r.mob || 0, 6, 'tc-r') + _cell('demob', i, r.demob || 0, 6, 'tc-r') +
                '<td><button type="button" class="btn btn-secondary" data-tc-act="delres" data-tc-i="' + i + '" aria-label="Delete resource ' + (i + 1) + '">×</button></td></tr>';
        });
        if (!p.resources.length) h += '<tr><td colspan="8">No resources: add the equipment, crew and services with your day rates.</td></tr>';
        return h + '</tbody></table></div>';
    }
    function _html() {
        var open = CUR.open, h;
        if (!open) {
            return '<div class="card rp-skip" data-rp-nosnap id="tc_root" data-no-persist="1"><div class="card-title' + (_kit() ? ' wts-vh' : '') + '">⑦ Programme &amp; cost</div>' +
                '<div class="info-bar">Time and cost of the test programme: steps from rig-up to rig-down with your durations and day rates, P10 / P50 / P90, concepts side by side, cost to date. ' + _esc(LABEL.charAt(0).toUpperCase() + LABEL.slice(1)) + '.</div>' +
                '<div class="btn-row"><button type="button" class="btn btn-secondary" id="tc_open" data-tc-act="open">Open the programme</button></div></div>';
        }
        var S = CUR.S, p = S.concepts[S.active], rs = _allRules(), act = _activeRules(S);
        // On the Test Data Sheet (6.6): two small tabs, Programme and Estimate, the concepts beside them; in PRiSM the card stands as before
        var kit = _kit(), B = function (id, act, label, cls, more) { return '<button type="button" class="' + (kit ? 'wts-b' : 'btn ' + (cls || 'btn-secondary')) + '" id="' + id + '" data-tc-act="' + act + '"' + (more || '') + '>' + label + '</button>'; };
        h = '<div class="card" id="tc_root" data-no-persist="1"><div class="card-title' + (kit ? ' wts-vh' : '') + '">⑦ Programme &amp; cost</div>';
        h += '<div class="' + (kit ? 'wts-row2 tc-bar' : 'btn-row') + ' rp-skip" id="tc_tabs" style="flex-wrap:wrap">' + S.concepts.map(function (c, i) {
            return '<button type="button" class="' + (kit ? 'wts-b' : 'btn ' + (i === S.active ? 'btn-primary' : 'btn-secondary')) + '" data-tc-act="concept" data-tc-i="' + i + '" aria-pressed="' + (i === S.active) + '">' + _esc(c.name || ('Concept ' + (i + 1))) + '</button>';
        }).join('') + (S.concepts.length < 4 ? B('tc_addc', 'addc', '+ Concept') + B('tc_copyc', 'copyc', 'Copy concept') : '') + (S.concepts.length > 1 ? B('tc_delc', 'delc', 'Delete concept') : '') +
            (kit ? '<span class="wts-sp"></span>' + B('tc_est', 'est', 'Estimate') + B('tc_rec', 'rec', 'Record estimate') : '') + '</div>';
        h += '<div id="tc_msg" class="' + (kit ? 'tl-l' : 'info-bar') + ' rp-skip" data-rp-nosnap role="status" style="margin:0 0 6px;' + (CUR.msg ? '' : 'display:none') + '">' + _esc(CUR.msg || '') + '</div>';
        h += '<div data-wts-view="prog"' + (kit ? ' data-help="cost"' : '') + '><div class="fg' + (kit ? ' wts-line' : '') + '"><div class="fg-item"><label for="tc_cname">Concept name</label><input type="text" id="tc_cname" class="tc-in" data-k="name" maxlength="40" value="' + _esc(p.name) + '"></div>' +
            '<div class="fg-item"><label for="tc_cur"' + (kit ? ' data-short="Currency (no conversion)"' : '') + '>Currency label (≤ 8 characters; no conversion)</label><input type="text" id="tc_cur" class="tc-in" data-k="currency" maxlength="8" value="' + _esc(p.currency) + '"></div>' +
            '<div class="fg-item"><label for="tc_n">Samples (100 – ' + _fmt(20000, 0) + ')</label><input type="text" inputmode="decimal" id="tc_n" class="tc-in" data-k="n" value="' + _esc(_in(p.sim.n)) + '"></div>' +
            '<div class="fg-item"><label for="tc_seed">Seed</label><input type="text" inputmode="decimal" id="tc_seed" class="tc-in" data-k="seed" value="' + _esc(_in(p.sim.seed)) + '"></div>' +
            '<div class="fg-item"><label for="tc_corr">Step durations</label><select id="tc_corr" class="tc-in" data-k="corr">' + _opt('independent', 'Independent', p.sim.corr) + _opt('full', 'Fully correlated (upper bound of the spread)', p.sim.corr) + '</select></div>' +
            '<div class="fg-item"><label for="tc_rules">Rule set</label><select id="tc_rules" class="tc-in" data-k="rules" title="' + _esc(act ? act.name + ' — ' + (act.label || '') : '') + '">' + rs.map(function (r) { return kit ? '<option value="' + _esc(r.id) + '"' + (act && act.id === r.id ? ' selected' : '') + ' title="' + _esc(r.name + ', ' + (r.label || '')) + '">' + _esc(r.name.replace(/\s*\(.*\)$/, '')) + '</option>' : _opt(r.id, r.name + ' — ' + (r.label || ''), act ? act.id : ''); }).join('') + '</select></div></div>';
        h += '<div class="btn-row rp-skip" style="flex-wrap:wrap">' + B('tc_fromplan', 'fromplan', 'From the test design') + B('tc_fromrules', 'fromrules', 'From the rule set') + B('tc_saverules', 'saverules', 'Save durations as my rule set') +
            B('tc_addstep', 'addstep', '+ Step') + B('tc_addres', 'addres', '+ Resource') + (kit ? '' : B('tc_est', 'est', 'Estimate', 'btn-primary') + B('tc_rec', 'rec', 'Record estimate')) + '</div>';
        h += (kit ? '<div class="tc-slide">' : '') + '<div class="tc-h"><b>Steps</b></div>' + _stepsHtml(p) + '<div class="tc-h"><b>Resources</b> (rate per day in <span id="tc_rcur">' + _esc(_cur(p)) + '</span>)</div>' + _resHtml(p) + (kit ? '</div>' : '') + '</div>';
        h += '<div id="tc_res" data-wts-view="est"></div></div>';
        return h;
    }
    function _resBody() {
        var e = CUR.est, S = CUR.S, p = S.concepts[S.active], cur = _esc(_cur(p)), hl = _esc(_hl());
        if (!e) return '<div class="info-bar">Press Estimate for the most-likely, mean and P10 / P50 / P90 time and cost.</div>';
        if (!e.ok) return '<div class="rbox"><div class="rbox-title">Programme estimate</div>' + e.errors.map(function (x) { return '<div class="val-error">✗ ' + _esc(x.msg) + '</div>'; }).join('') + '</div>';
        var P = e.p, h = '<div class="rbox"><div class="rbox-title">Programme estimate — ' + _esc(p.name || 'Concept') + '</div>';
        var row = function (l, t, c) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + _fmt(t, 1) + ' ' + hl + ' · ' + _fmt(c, 0) + ' ' + cur + '</span></div>'; };
        h += row('Most likely', e.ml.time_h, e.ml.cost) + row('Mean', e.mean.time_h, e.mean.cost);
        if (P) { h += row('P10 (low)', P.P10.time_h, P.P10.cost) + row('P50', P.P50.time_h, P.P50.cost) + row('P90 (high)', P.P90.time_h, P.P90.cost); }
        if (e.sd) h += '<div class="rrow"><span class="rl">σ</span><span class="rv">' + _fmt(e.sd.time_h, 1) + ' ' + hl + ' · ' + _fmt(e.sd.cost, 0) + ' ' + cur + '</span></div>';
        h += '<div class="rrow"><span class="rl">One-off costs (mobilisation · demobilisation · fixed)</span><span class="rv">' + _fmt(e.fixed.mob, 0) + ' · ' + _fmt(e.fixed.demob, 0) + ' · ' + _fmt(e.fixed.steps, 0) + ' ' + cur + '</span></div>';
        h += '<div class="rrow"><span class="rl">Samples · seed · durations</span><span class="rv">' + e.n + ' · ' + e.seed + ' · ' + (e.corr === 'full' ? 'fully correlated' : 'independent') + '</span></div>';
        e.warnings.forEach(function (w) { h += '<div style="color:var(--yellow)">⚠ ' + _esc(w.msg) + '</div>'; });
        h += '<div style="color:var(--yellow)">⚠ ' + _esc(LABEL.charAt(0).toUpperCase() + LABEL.slice(1)) + '.</div></div>';
        if (e.toDate) {
            h += '<div class="rbox"><div class="rbox-title">Cost to date and estimate at completion</div>' +
                '<div class="rrow"><span class="rl">As of (test clock)</span><span class="rv">' + _fmt(e.toDate.asOf_h, 2) + ' ' + hl + '</span></div>' +
                '<div class="rrow"><span class="rl">Elapsed in the programme</span><span class="rv">' + _fmt(e.toDate.elapsed_h, 1) + ' ' + hl + '</span></div>' +
                '<div class="rrow"><span class="rl">Cost to date</span><span class="rv">' + _fmt(e.toDate.cost, 0) + ' ' + cur + '</span></div>' +
                '<div class="rrow"><span class="rl">At completion: most likely · mean</span><span class="rv">' + _fmt(e.eac.ml, 0) + ' · ' + _fmt(e.eac.mean, 0) + ' ' + cur + '</span></div>' +
                (e.eac.P50 != null ? '<div class="rrow"><span class="rl">At completion: P10 · P50 · P90</span><span class="rv">' + _fmt(e.eac.P10, 0) + ' · ' + _fmt(e.eac.P50, 0) + ' · ' + _fmt(e.eac.P90, 0) + ' ' + cur + '</span></div>' : '') +
                '</div>';
        }
        h += '<div class="rbox"><div class="rbox-title">Cost by step (most likely and mean)</div><div style="max-width:100%;overflow-x:auto"><table class="dtable" id="tc_bystep"><thead><tr><th>Step</th><th>Most likely (' + hl + ')</th><th>Rate per hour</th><th>Most likely (' + cur + ')</th><th>Mean (' + cur + ')</th><th>Share of the mean</th></tr></thead><tbody>' +
            e.byStep.map(function (b) { return '<tr><td>' + _esc(b.label) + '</td><td>' + _fmt(b.dur_ml, 1) + '</td><td>' + _fmt(b.rate_h, 2) + '</td><td>' + _fmt(b.cost_ml, 0) + '</td><td>' + _fmt(b.cost_mean, 0) + '</td><td>' + _fmt(100 * b.share_mean, 1) + ' %</td></tr>'; }).join('') +
            '</tbody></table></div>';
        if (e.byResource.length) {
            h += '<div style="max-width:100%;overflow-x:auto"><table class="dtable" id="tc_byres"><thead><tr><th>Resource</th><th>Days (most likely)</th><th>Day-rate cost (' + cur + ')</th><th>Mobilisation + demobilisation (' + cur + ')</th></tr></thead><tbody>' +
                e.byResource.map(function (b) { return '<tr><td>' + _esc(b.name) + '</td><td>' + _fmt(b.days_ml, 2) + '</td><td>' + _fmt(b.cost_ml, 0) + '</td><td>' + _fmt(b.mob + b.demob, 0) + '</td></tr>'; }).join('') + '</tbody></table></div>';
        }
        h += '<div class="chart-wrap" style="height:220px"><canvas id="tc_chart" aria-label="Cumulative cost against time at the most-likely durations"></canvas></div></div>';
        var C = CUR.cmp;
        if (C && C.ok) {
            h += '<div class="rbox"><div class="rbox-title">Concepts compared (paired samples, seed ' + C.seed + ', ' + C.n + ' samples)</div><div style="max-width:100%;overflow-x:auto"><table class="dtable" id="tc_cmp"><thead><tr><th>Rank</th><th>Concept</th><th>Most likely</th><th>Mean</th><th>P10</th><th>P50</th><th>P90</th><th>ΔP50 vs ' + _esc(C.rows[0].name) + '</th><th>P50 time (' + hl + ')</th></tr></thead><tbody>' +
                C.rows.map(function (r) { return '<tr><td>' + r.rank + '</td><td>' + _esc(r.name) + '</td><td>' + _fmt(r.ml, 0) + '</td><td>' + _fmt(r.mean, 0) + '</td><td>' + _fmt(r.P10, 0) + '</td><td>' + _fmt(r.P50, 0) + '</td><td>' + _fmt(r.P90, 0) + '</td><td>' + _fmt(r.dP50, 0) + '</td><td>' + _fmt(r.time_P50, 1) + '</td></tr>'; }).join('') +
                '</tbody></table></div>';
            if (C.pCheaper) {
                h += '<div style="max-width:100%;overflow-x:auto"><table class="dtable" id="tc_pcheap"><thead><tr><th>Row cheaper than column in</th>' + C.rows.map(function (r) { return '<th>' + _esc(r.name) + '</th>'; }).join('') + '</tr></thead><tbody>' +
                    C.rows.map(function (r, i) { return '<tr><td>' + _esc(r.name) + '</td>' + C.rows.map(function (x, j) { var v = C.pCheaper[j][i]; return '<td>' + (v == null ? '—' : _fmt(100 * v, 1) + ' %') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
            }
            C.warnings.forEach(function (w) { h += '<div style="color:var(--yellow)">⚠ ' + _esc(w.msg) + '</div>'; });
            h += '</div>';
        }
        h += '<div class="info-bar" style="margin-top:8px"><b>Notes</b> ' + _esc(NOTES) + '</div>';
        return h;
    }
    function _chart() {
        var cv = $('tc_chart'), e = CUR && CUR.est;
        if (!cv || !e || !e.ok || typeof drawLineChart !== 'function') return;   // eslint-disable-line no-undef
        var p = CUR.S.concepts[CUR.S.active], V = p.steps, t = 0, c = 0, pts = [{ x: 0, y: 0 }];
        var firstOf = {}; p.resources.forEach(function (r) { firstOf[r.from] = (firstOf[r.from] || 0) + (r.mob || 0); });
        e.byStep.forEach(function (b, j) {
            c += (firstOf[V[j].id] || 0) + ((V[j].fixed) || 0); pts.push({ x: t, y: c });
            t += b.dur_ml; c += b.rate_h * b.dur_ml; pts.push({ x: t, y: c });
        });
        c += e.fixed.demob; pts.push({ x: t, y: c });
        // at the size of its box: until 6.5 the picture was drawn 300 px wide, stretched, and hung out of its frame
        var K = G.WTS_perfkit, draw = function (c) { drawLineChart(c, [{ label: 'Cumulative cost, most-likely durations', color: '#58a6ff', data: pts, points: false, width: 2 }], { xLabel: 'Time (' + _hl() + ')', yLabel: 'Cost (' + _cur(p) + ')', xMin: 0, yMin: 0, xDec: 0, yDec: 0 }); };   // eslint-disable-line no-undef
        try { if (K && K.chart) K.chart(cv, 200, draw); else draw(cv); }
        catch (x) { /* the chart is cosmetic */ }
    }
    function _paintRes() { var r = $('tc_res'); if (r) { r.innerHTML = _resBody(); _chart(); _main(); } }
    function _paint() {
        if (!CUR || !CUR.el) return;
        CUR.el.innerHTML = _html();
        _paintRes(); _frame();
    }
    function _msg(t) { if (!CUR) return; CUR.msg = t || ''; var m = $('tc_msg'); if (m) { m.textContent = CUR.msg; m.style.display = CUR.msg ? '' : 'none'; } }
    function _save() { var w = _write(CUR.S); if (!w.ok) _msg(w.msg); return w.ok; }
    // every change of the programme drops the shown estimate (never new inputs beside old numbers): Estimate computes it again
    function _stale() { if (!CUR) return; CUR.est = null; CUR.cmp = null; if (G.WTS_state) G.WTS_state.testcost = null; }

    // ── editing ──────────────────────────────────────────────────────────
    function _fixRanges(p) {
        var ids = p.steps.map(function (s) { return s.id; });
        p.resources.forEach(function (r) {
            if (!ids.length) { r.from = r.to = ''; return; }
            if (ids.indexOf(r.from) === -1) r.from = ids[0];
            if (ids.indexOf(r.to) === -1) r.to = ids[ids.length - 1];
            if (ids.indexOf(r.from) > ids.indexOf(r.to)) r.to = r.from;
        });
    }
    function _ruleResources(p, rs) {
        if (p.resources.length || !rs || !Array.isArray(rs.resources) || !p.steps.length) return;
        rs.resources.slice(0, 30).forEach(function (x, i) { p.resources.push({ id: 'r' + (i + 1), name: _s(x.name, 60), kind: RK.indexOf(x.kind) !== -1 ? x.kind : 'other', rate_day: 0, from: p.steps[0].id, to: p.steps[p.steps.length - 1].id, mob: 0, demob: 0 }); });
    }
    // Numbers of the programme (6.6): the limits are those of the engine. Hours take a unit (90 min, 2 d, 2:30), money its own word behind it. What cannot be is refused at the cell
    // in words, the old value comes back, and Estimate never runs beside a wrong cell. Low, most likely and high out of order are said there too, once all three were typed.
    var LIMS = { lo: 1, ml: 1, hi: 1, actual_h: 1, n: [100, 20000], seed: [0, 4294967295] };
    WORDS.n = 'Samples'; WORDS.seed = 'Seed';
    function _model(t, p) {      // where the value of a cell stands → { o, k } | null
        var k = t.getAttribute('data-k'), j = t.getAttribute('data-tc-s'), i = t.getAttribute('data-tc-r'), s = j != null ? p.steps[+j] : null;
        if (j != null) return s ? /^(lo|ml|hi)$/.test(k) ? { o: s.dur || (s.dur = {}), k: k } : { o: s, k: k } : null; if (i != null) return p.resources[+i] ? { o: p.resources[+i], k: k } : null; return { o: p.sim, k: k };
    }
    function _readNum(k, txt, p) {      // → { v: number | null } | { why }
        txt = String(txt == null ? '' : txt).trim(); if (txt === '') return { v: null }; var L = LIMS[k], nm = WORDS[k], v = _parse(txt), U = G.WTS_units, m, cur = String(p.currency || '').trim().toLowerCase();
        if (!_fin(v) && L === 1) { m = /^(\d+):([0-5]\d)$/.exec(txt); if (m) v = +m[1] + (+m[2]) / 60; else if (U && typeof U.parseEntry === 'function') { var r = U.parseEntry('time', txt); v = r && _fin(r.value) ? r.value : NaN; } }
        else if (!_fin(v) && !L && cur && txt.toLowerCase().slice(-cur.length) === cur) v = _parse(txt.slice(0, -cur.length));
        if (!_fin(v)) return { why: nm + (L === 1 ? ' needs hours, or a time with its unit such as 90 min' : ' needs a number') + '; “' + _s(txt, 24) + '” is not one' };
        if (L === 1) return v >= 0 && v <= 2000 ? { v: v } : { why: nm + ' goes from 0 to ' + _fmt(2000, 0) + ' ' + _hl() }; if (!L) return v >= 0 ? { v: v } : { why: nm + ' cannot be below zero' };
        v = Math.floor(v); return v >= L[0] && v <= L[1] ? { v: v } : { why: nm + (L[1] > 1e6 ? ' is a whole number from 0 up' : ' go from ' + _fmt(L[0], 0) + ' to ' + _fmt(L[1], 0)) };
    }
    function _refuse(t, typed, why, rest) { var P = G.WTS_testlog_page; if (_kit() && P && P.refused) P.refused(t, typed, why, rest); else _msg(why + '. ' + rest); if (t.classList) t.classList.add('input-err'); t.__again = true; if (_doc().activeElement === t && t.select) t.select(); }
    function _order(t, s) {      // low ≤ most likely ≤ high; a value of 0 is not typed yet
        var d = s.dur || {}, bad = (d.lo > d.ml && d.ml > 0) ? ['lo', 'ml'] : (d.ml > d.hi && d.hi > 0) ? ['ml', 'hi'] : (d.lo > d.hi && d.hi > 0) ? ['lo', 'hi'] : null, tr = t.closest ? t.closest('tr') : null;
        if (tr) Array.prototype.slice.call(tr.querySelectorAll('[data-k="lo"],[data-k="ml"],[data-k="hi"]')).forEach(function (e) { if (e.classList) e.classList.toggle('input-err', !!bad && bad.indexOf(e.getAttribute('data-k')) !== -1); });
        if (bad && _kit() && G.WTS_units && G.WTS_units.entryNote && t.getClientRects().length) { G.WTS_units.entryNote(t, WORDS[bad[0]] + ' (' + _in(d[bad[0]]) + ' ' + _hl() + ') is above ' + WORDS[bad[1]].toLowerCase() + ' (' + _in(d[bad[1]]) + ' ' + _hl() + '). Estimate needs low, most likely, high in this order.'); if (t.classList) t.classList.add('input-err'); }
    }
    var NUMK = { lo: 1, ml: 1, hi: 1, actual_h: 1, perHour: 1, fixed: 1, rate_day: 1, mob: 1, demob: 1, n: 1, seed: 1 };
    function _onChange(ev) {
        var t = ev && ev.target; if (!t || !CUR || !CUR.open || !t.getAttribute) return;
        if (CUR.undo) { CUR.undo = false; if (G.WTS_ui) G.WTS_ui.done(null); }      // the way back is for the last deletion only
        var S = CUR.S, p = S.concepts[S.active], k = t.getAttribute('data-k'), sj = t.getAttribute('data-tc-s'), ri = t.getAttribute('data-tc-r');
        var NV = null, num = function () { return NV; };
        if (NUMK[k]) {   // a number that cannot be is not stored: the old one comes back and the cell says why
            var M = _model(t, p), old = M && _fin(M.o[M.k]) ? M.o[M.k] : null, X = _readNum(k, t.value, p); if (!M) return;
            if (X.why) { var typed = t.value; t.value = _in(old); _refuse(t, typed, X.why, t.value === '' ? 'The cell is empty again.' : 'It is still ' + t.value + '.'); return; }
            NV = X.v === null && !/^(lo|ml|hi|actual_h)$/.test(k) ? (k === 'n' ? 4000 : k === 'seed' ? 1 : 0) : X.v;      // an emptied field with a default gets it back at once
            if (t.classList) t.classList.remove('input-err'); t.value = _in(NV); t.__again = true; if (CUR.msg) _msg(''); if (_kit() && G.WTS_testlog_page && G.WTS_testlog_page.state) G.WTS_testlog_page.state().no = null; if (NV === old) { if (sj != null) _order(t, p.steps[+sj]); return; }
        }
        if (sj != null) {
            var s = p.steps[+sj]; if (!s) return;
            if (k === 'kind') s.kind = KINDS.indexOf(t.value) !== -1 ? t.value : 'other';
            else if (k === 'label') s.label = _s(t.value, 60);
            else if (k === 'lo' || k === 'ml' || k === 'hi') { s.dur = s.dur || {}; var v = num(); s.dur[k] = v === null ? null : v; s.src = 'user'; }
            else if (k === 'periodId') s.periodId = t.value || null;
            else if (k === 'actual_h') { var a = num(); s.actual_h = a === null ? null : a; }
            else if (k === 'perHour' || k === 'fixed') { var c = num(); s[k] = c === null ? 0 : c; }
            else return;
        } else if (ri != null) {
            var r = p.resources[+ri]; if (!r) return;
            if (k === 'name') r.name = _s(t.value, 60);
            else if (k === 'kind') r.kind = RK.indexOf(t.value) !== -1 ? t.value : 'other';
            else if (k === 'from' || k === 'to') r[k] = t.value;
            else if (k === 'rate_day' || k === 'mob' || k === 'demob') { var m = num(); r[k] = m === null ? 0 : m; }
            else return;
        } else if (k === 'name') { p.name = _s(t.value, 40); }
        else if (k === 'currency') { p.currency = _s(t.value, 8); }
        else if (k === 'n' || k === 'seed') { var q = num(); if (_fin(q)) p.sim[k] = Math.floor(q); }
        else if (k === 'corr') { p.sim.corr = t.value === 'full' ? 'full' : 'independent'; }
        else if (k === 'rules') { var R = _allRules().filter(function (x) { return x.id === t.value; })[0]; S.ruleSet = (R && R.id !== 'example-1') ? R : null; }
        else return;
        _save(); _stale(); if (sj != null && /^(lo|ml|hi)$/.test(k)) _order(t, p.steps[+sj]);
        if (k === 'name' || k === 'kind' || k === 'label' || k === 'currency') _names(p);
        _paintRes();
    }
    // the concept buttons and the from / to lists show names, the Resources heading the currency: written in place, so the field that gets the focus next stays
    function _names(p) {
        var r = $('tc_root'), e = $('tc_rcur'), all = function (q) { return r && r.querySelectorAll ? Array.prototype.slice.call(r.querySelectorAll(q)) : []; }; if (e) e.textContent = _cur(p);
        all('[data-tc-act="concept"]').forEach(function (b, i) { b.textContent = CUR.S.concepts[i].name || ('Concept ' + (i + 1)); });
        all('#tc_rtab select[data-k="from"],#tc_rtab select[data-k="to"]').forEach(function (s) { Array.prototype.slice.call(s.options).forEach(function (o, j) { var x = p.steps[j]; if (x) o.textContent = (j + 1) + ' ' + (x.label || KL[x.kind] || x.kind); }); });
    }
    // a cell that is still open when the browser goes, or when the project is saved by the keys, counts
    function _openCell() { var a = _doc().activeElement, r = $('tc_root'); if (CUR && CUR.open && r && r.contains && a && r.contains(a) && a.tagName === 'INPUT' && a.getAttribute('data-k') && a.value !== a.defaultValue) _onChange({ target: a }); }
    // the first press into a cell marks what stands there, so that the next digits take its place; a second one sets the caret, a drag marks what it marks (as the sheet does)
    function _down(ev) { var t = ev.target; PRESSED = t && t.matches && t.matches('input[inputmode="decimal"]') && (_doc().activeElement !== t || t.__again) ? { el: t, x: ev.clientX || 0, y: ev.clientY || 0 } : null; }
    function _up(ev) { var q = PRESSED; PRESSED = null; if (!q || q.el !== ev.target || _doc().activeElement !== q.el) return; q.el.__again = false; if (Math.abs((ev.clientX || 0) - q.x) < 5 && Math.abs((ev.clientY || 0) - q.y) < 5 && q.el.select) q.el.select(); }
    var PRESSED = null;
    // the cell in use has an id made of its column, one at a time: the help panel lights that line; a name pressed in the help finds the first cell of its column
    function _named(t) { if (!CUR) return; if (CUR.named) CUR.named.removeAttribute('id'); t.id = (t.getAttribute('data-tc-s') != null ? 'tc_s_' : 'tc_r_') + t.getAttribute('data-k'); CUR.named = t; }
    function _onClick(ev) {
        var t = ev && ev.target; if (!t || !t.getAttribute || !CUR) return;
        var b = (typeof t.closest === 'function') ? t.closest('[data-tc-act]') : t; if (!b || !b.getAttribute) return;
        var act = b.getAttribute('data-tc-act'); if (!act) return;
        var T = _E();
        if (act === 'open') { CUR.open = true; CUR.S = read() || _blank(); _paint(); return; }
        var S = CUR.S, p = S && S.concepts[S.active], i = +b.getAttribute('data-tc-i');
        if (!S) return; var was = JSON.stringify(S);
        if (act === 'concept') { if (S.concepts[i]) { S.active = i; _stale(); _save(); _paint(); } return; }
        if (act === 'addc' || act === 'copyc') {
            if (S.concepts.length >= 4) return _msg('At most 4 concepts.');
            var n = act === 'copyc' ? _clone(p) : _newProg(S.concepts.length);
            if (act === 'copyc') n.name = _s((p.name || 'Concept') + ' (copy)', 40);
            S.concepts.push(n); S.active = S.concepts.length - 1; _stale(); _save(); _paint(); return;
        }
        if (act === 'delc') {
            if (S.concepts.length < 2) return;
            if (typeof G.confirm === 'function' && !G.confirm('Delete concept "' + (p.name || '') + '"?')) return;
            S.concepts.splice(S.active, 1); S.active = Math.max(0, S.active - 1); _stale(); _save(); _paint(); _undo('The concept is deleted.', was); return;
        }
        if (act === 'addstep') {
            if (p.steps.length >= 40) return _msg('At most 40 steps.');
            p.steps.push({ id: _nextId(p.steps, 's'), kind: 'other', label: 'Step ' + (p.steps.length + 1), dur: { lo: 0, ml: 0, hi: 0 }, src: 'user', periodId: null, actual_h: null, perHour: 0, fixed: 0 });
            _fixRanges(p); _stale(); _save(); _paint(); return;
        }
        if (act === 'delstep') { p.steps.splice(i, 1); _fixRanges(p); if (!p.steps.length) p.resources = []; _stale(); _save(); _paint(); _undo('Step ' + (i + 1) + ' is deleted.', was); return; }
        if (act === 'addres') {
            if (!p.steps.length) return _msg('Add steps first: a resource runs from one step to another.');
            if (p.resources.length >= 30) return _msg('At most 30 resources.');
            p.resources.push({ id: _nextId(p.resources, 'r'), name: 'Resource ' + (p.resources.length + 1), kind: 'other', rate_day: 0, from: p.steps[0].id, to: p.steps[p.steps.length - 1].id, mob: 0, demob: 0 });
            _stale(); _save(); _paint(); return;
        }
        if (act === 'delres') { p.resources.splice(i, 1); _stale(); _save(); _paint(); _undo('The resource is deleted.', was); return; }
        if (act === 'fromplan') {
            var st = G.PRiSM_state, pl = st && st.design && st.design.plan;
            if (!pl) return _msg('No kept test design: in PRiSM, More, Test programme run the plan and press "Cost this programme" (or "Keep for the report").');
            var r1 = _applyPlan(pl); if (!r1.ok) return _msg(r1.msg || 'Not applied.');
            _paint(); return;
        }
        if (act === 'fromrules') {
            var rs = _activeRules(S); if (!rs || !T) return;
            var keep = p.steps.filter(function (s) { return s.kind === 'flow' || s.kind === 'shutin' || s.src === 'user' && ['rigup', 'cleanup', 'sampling', 'rigdown'].indexOf(s.kind) === -1; });
            var mk = function (k) { var d = rs.kinds && rs.kinds[k]; return d ? { kind: k, label: KL[k], dur: { lo: d.lo, ml: d.ml, hi: d.hi }, src: 'rule', periodId: null, actual_h: null, perHour: 0, fixed: 0 } : null; };
            var list = [mk('rigup'), mk('cleanup')].concat(keep).concat([mk('sampling'), mk('rigdown')]).filter(Boolean).slice(0, 40);
            var old = p.steps; p.steps = [];
            list.forEach(function (s) { var o = old.indexOf(s) !== -1 ? s : null; s.id = o ? o.id : null; p.steps.push(s); });
            p.steps.forEach(function (s) { if (!s.id) s.id = _nextId(p.steps.filter(function (x) { return x.id; }), 's'); });
            _ruleResources(p, rs); _fixRanges(p); _stale(); _save(); _paint(); _msg('Steps from the rule set "' + rs.name + '" (' + (rs.label || '') + ').'); if (old.length) _undo('The steps are those of the rule set.', was); return;
        }
        if (act === 'saverules') {
            var mine = _userRules(); if (mine.length >= 10) return _msg('At most 10 rule sets of your own.');
            var kinds = {}; ['rigup', 'cleanup', 'sampling', 'rigdown', 'standby'].forEach(function (k) { var s = p.steps.filter(function (x) { return x.kind === k && x.dur && _fin(x.dur.lo) && _fin(x.dur.ml) && _fin(x.dur.hi); })[0]; if (s) kinds[k] = { lo: s.dur.lo, ml: s.dur.ml, hi: s.dur.hi }; });
            if (!Object.keys(kinds).length) return _msg('No rig-up, clean-up, sampling, rig-down or standby step to save.');
            var nr = { id: 'user-' + (Date.now() % 1e9), name: _s('My rule set ' + (mine.length + 1), 40), label: 'your own durations', kinds: kinds, spreadNoObjective: { lo: 0.9, hi: 1.3 },
                       resources: p.resources.map(function (r) { return { name: r.name, kind: r.kind }; }).slice(0, 30) };
            var txt = JSON.stringify(mine.concat([nr]));
            if (txt.length > MAXRB) return _msg('Not saved: your rule sets would exceed 20 kB.');
            try { if (typeof G.WTS_lsSet === 'function') G.WTS_lsSet(RKEY, txt); } catch (x) { /* ignore */ }
            S.ruleSet = nr; _save(); _paint(); _msg('Saved as "' + nr.name + '" on this device.'); return;
        }
        // the press that left a wrong cell only says so: nothing is worked out with the old value behind the back of the user
        if (act === 'est' || act === 'rec') { var TP = G.WTS_testlog_page; if (_kit() && TP && TP.justRefused && TP.justRefused()) return; }
        if (act === 'est') { _msg(''); _save(); _run(); _paintRes(); if (CUR.views) CUR.views.open('est'); return; }
        if (act === 'rec') { _record(); return; }
    }
    // the button that was pressed went with the old card: the focus goes to the new row, else to the button that stands in its place
    function _focusOn(act, i, finger) {
        var d = _doc(), r = $('tc_root'), a = d.activeElement, q = function (x) { return r.querySelector(x); }, all; if (!r || !r.querySelector || finger || (a && a !== d.body && a.isConnected !== false)) return;
        if (!CUR || !CUR.S) return; var p = CUR.S.concepts[CUR.S.active], n = p.steps.length - 1, m = p.resources.length - 1, e = null;
        if (act === 'open') e = q('#tc_cname'); else if (act === 'addstep') e = q('[data-tc-s="' + n + '"][data-k="kind"]'); else if (act === 'addres') e = q('[data-tc-r="' + m + '"][data-k="name"]');
        else if (act === 'concept' || /^(addc|copyc|delc)$/.test(act)) e = q('[data-tc-act="concept"][aria-pressed="true"]'); else if (act === 'delstep' || act === 'delres') { all = r.querySelectorAll('[data-tc-act="' + act + '"]'); e = all[Math.min(i, all.length - 1)] || q(act === 'delstep' ? '#tc_addstep' : '#tc_addres'); }
        if (!e) e = q('[data-tc-act="' + act + '"]'); if (e && e.focus) { e.focus(); if (act === 'addres' && e.select) e.select(); }
    }
    function _hash16(o) {
        var R = G.WTS_runSnap, A = G.PRiSM_autoInterp;
        try { var txt = (A && typeof A.canon === 'function') ? JSON.stringify(A.canon(o, 'inputs')) : JSON.stringify(o); if (R && typeof R.sha256 === 'function') return String(R.sha256(txt)).slice(0, 16); } catch (e) { /* ignore */ }
        return '';
    }
    function _record() {
        var S = CUR.S, p = S.concepts[S.active];
        var e = _run();   // always the estimate of the programme being recorded
        if (!e || !e.ok || !e.p) { _paintRes(); return _msg('Nothing to record: the estimate has errors or no percentiles.'); }
        var rec = { at: new Date().toISOString(), name: _s(p.name || 'Concept', 40), P50: e.p.P50.cost, P90: e.p.P90.cost, hash16: _hash16(p) };
        S.recorded = (S.recorded || []).concat([rec]).slice(-20);
        if (!_save()) return;
        var A = G.WTS_audit, r = null, txt = ('Estimate recorded: ' + rec.name + ' P50 ' + _fmt(rec.P50, 0) + ' / P90 ' + _fmt(rec.P90, 0) + ' ' + _cur(p) + ' (' + LABEL + ')').slice(0, 200);
        try { if (A && typeof A.append === 'function') r = A.append({ kind: 'estimate', route: CUR.host === 'design' ? 'prism' : 'testlog', text: txt }, { journal: 'project' }); } catch (x) { r = null; }
        _paintRes(); if (CUR.views) CUR.views.open('est');
        _msg(r && r.ok ? 'Estimate recorded in the card and in the project journal (entry ' + r.entry.seq + ').' : 'Estimate recorded in the card only (the project journal of this build does not take estimates).');
        return r;
    }
    function _applyPlan(plan) {
        var T = _E(); if (!T) return { ok: false, msg: 'The time & cost engine is not loaded.' };
        var live = !!(CUR && CUR.S && CUR.el && $('tc_root'));
        var S = (live && CUR.S) || read() || _blank(), p = S.concepts[S.active];
        var r = T.fromPlan(plan, _activeRules(S));
        if (!r.ok) return { ok: false, code: r.code, msg: r.errors.map(function (x) { return x.msg; }).join('; ') };
        var touched = p.steps.some(function (s) { return s && (s.src === 'user' || s.periodId || _fin(s.actual_h) || s.perHour > 0 || s.fixed > 0); });
        if (touched && typeof G.confirm === 'function' && !G.confirm('Replace the steps of "' + (p.name || 'this concept') + '" with the steps of the test design?')) return { ok: false, code: 'CANCELLED', msg: 'Not applied.' };
        p.steps = r.steps; _ruleResources(p, _activeRules(S)); _fixRanges(p);
        var w = _write(S); if (!w.ok) return { ok: false, code: 'STORAGE', msg: w.msg };
        var m = 'Steps from the test design: ' + r.steps.length + ' steps.' + (r.warnings.length ? ' ⚠ ' + r.warnings.map(function (x) { return x.msg; }).join('; ') : '');
        if (G.WTS_state) G.WTS_state.testcost = null;
        if (live) { CUR.S = S; CUR.open = true; CUR.est = null; CUR.cmp = null; CUR.msg = m; } else PENDING = m;
        return { ok: true, steps: r.steps.length, warnings: r.warnings };
    }
    // the PRiSM test design hand-off ("Cost this programme"): steps into the active concept, then the Test Data Sheet, Programme & cost
    function fromPlan(plan, o) {
        o = o || {};
        var r = _applyPlan(plan);
        if (r.ok && o.nav !== false && typeof G.WTS_nav === 'function') { try { G.WTS_nav('testlog'); if (G.WTS_panes && G.WTS_panes.open) G.WTS_panes.open('testlog', 'cost'); } catch (x) { /* ignore */ } }
        else if (r.ok && CUR && $('tc_root')) _paint();
        return r;
    }

    // ── mount ────────────────────────────────────────────────────────────
    function mount(el, o) {
        if (!el) return { ok: false, code: 'NO_HOST' };
        o = o || {};
        var S = read();
        CUR = { el: el, host: o.host === 'design' ? 'design' : 'testlog', S: S, open: !!S, est: null, cmp: null, actSig: null, msg: PENDING };
        PENDING = '';
        el.innerHTML = _html();
        if (typeof el.addEventListener === 'function' && !el.__tcWired) {
            el.__tcWired = true;
            el.addEventListener('change', function (ev) { _onChange(ev); });
            el.addEventListener('pointerdown', _down); el.addEventListener('input', function (ev) { ev.target.__again = false; });
            el.addEventListener('click', function (ev) { _up(ev); var t = ev.target, b = t && t.closest ? t.closest('[data-tc-act]') : null, a = b && b.getAttribute('data-tc-act'), i = b && +b.getAttribute('data-tc-i'); _onClick(ev); if (a) _focusOn(a, i, ev.detail > 0 && !!(G.matchMedia && G.matchMedia('(pointer:coarse)').matches)); });
            el.addEventListener('keydown', function (ev) { if ((ev.ctrlKey || ev.metaKey) && String(ev.key).toLowerCase() === 's') _openCell(); });      // Save by the keys: the open cell is saved too
            el.addEventListener('focusin', function (ev) { var t = ev.target; if (t && t.getAttribute && !t.id && t.getAttribute('data-k')) _named(t); });
        }
        if (CUR.open && _E()) { var p = S.concepts[S.active]; if (p.steps.length) _run(); }
        _paintRes(); _frame();
        return { ok: true, open: CUR.open };
    }

    // ── report (PRiSM report section 'testcost' via 39) and the testlog status pass-through ──
    function _storedEstimate() {
        var S = read(), T = _E(); if (!S || !T) return null;
        var p = S.concepts[S.active]; if (!p.steps.length) return null;
        var e = T.estimate(p); return e.ok ? { e: e, p: p } : null;
    }
    function hasEstimate() { return !!_storedEstimate(); }
    function reportBlocks() {
        var x = _storedEstimate(); if (!x) return [];
        var e = x.e, cur = _cur(x.p), f = function (v, d) { return _fin(v) ? v.toFixed(d) : '—'; };
        var b = [{ kind: 'kv', pairs: [['Concept', x.p.name || 'Concept'], ['Most likely', f(e.ml.time_h, 1) + ' h · ' + f(e.ml.cost, 0) + ' ' + cur], ['Mean', f(e.mean.time_h, 1) + ' h · ' + f(e.mean.cost, 0) + ' ' + cur]]
            .concat(e.p ? [['P10 / P50 / P90 cost', f(e.p.P10.cost, 0) + ' / ' + f(e.p.P50.cost, 0) + ' / ' + f(e.p.P90.cost, 0) + ' ' + cur], ['P10 / P50 / P90 time', f(e.p.P10.time_h, 1) + ' / ' + f(e.p.P50.time_h, 1) + ' / ' + f(e.p.P90.time_h, 1) + ' h']] : []) }];
        b.push({ kind: 'table', title: 'Cost by step', head: ['Step', 'Most likely (h)', 'Most likely (' + cur + ')', 'Mean (' + cur + ')'], rows: e.byStep.map(function (s) { return [s.label, f(s.dur_ml, 1), f(s.cost_ml, 0), f(s.cost_mean, 0)]; }) });
        b.push({ kind: 'verdict', level: 'warn', text: LABEL.charAt(0).toUpperCase() + LABEL.slice(1) + '.' });
        b.push({ kind: 'notes', items: [NOTES] });
        return b;
    }
    function _status() {
        var S = read(); if (!S) return null;
        var t = G.WTS_state && G.WTS_state.testcost;
        return (t && t.ok && _fin(t.P50)) ? { text: 'cost P50 ' + _fmt(t.P50, 0) + ' ' + _cur(S.concepts[S.active]) } : null;
    }

    G.WTS_testlog_ext = Array.isArray(G.WTS_testlog_ext) ? G.WTS_testlog_ext : [];
    if (!G.WTS_testlog_ext.some(function (x) { return x && x.id === 'testcost'; })) {
        G.WTS_testlog_ext.push({ id: 'testcost', order: 10, render: function (el) { return mount(el, { host: 'testlog' }); }, status: _status });
    }
    var d0 = _doc();
    if (d0 && typeof d0.addEventListener === 'function') {
        d0.addEventListener('click', function (ev) {
            var b = ev.target && ev.target.closest ? ev.target.closest('[data-help-field^="tc_s_"],[data-help-field^="tc_r_"]') : null, id = b && b.getAttribute('data-help-field'); if (!b || !$('tc_root') || $(id)) return;
            var e = d0.querySelector('#tc_root [data-tc-' + id.charAt(3) + '][data-k="' + id.slice(5) + '"]'); if (e) _named(e);
        }, true);
        if (G.addEventListener) G.addEventListener('pagehide', _openCell);
        d0.addEventListener('wts:testlog-changed', function () {
            if (!CUR || !CUR.open || CUR.host !== 'testlog' || !CUR.est || !$('tc_root') || !_E()) return;
            var p = CUR.S.concepts[CUR.S.active], sig = JSON.stringify(_actFor(p));
            if (sig !== CUR.actSig) { _run(); _paintRes(); }
        });
        // the number format (1,5) and the unit system re-paint the open card (values are stored canonical; nothing is written)
        ['wts:number-format-changed', 'wts:unit-system-changed'].forEach(function (ty) { d0.addEventListener(ty, function () { if (CUR && CUR.el && $('tc_root')) _paint(); }); });
        // another well or project: the card on screen re-reads storage at once (a re-render of the page mounts it again anyway)
        ['wts:project-loaded', 'wts:project-new', 'wts:well-changed'].forEach(function (ty) {
            d0.addEventListener(ty, function () {
                if (G.WTS_state) G.WTS_state.testcost = null;
                var c = CUR; CUR = null;
                if (c && c.el && $('tc_root') && c.el.contains && c.el.contains($('tc_root'))) mount(c.el, { host: c.host });
            });
        });
    }

    G.WTS_testcostUi = { VERSION: VERSION, KEY: KEY, RULES_KEY: RKEY, mount: mount, fromPlan: fromPlan, read: read, estimateNow: estimateNow,
                         reportBlocks: reportBlocks, hasEstimate: hasEstimate, state: function () { return CUR; } };
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_testcostUi'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
})();
