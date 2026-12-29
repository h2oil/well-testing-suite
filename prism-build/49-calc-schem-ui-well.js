// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 page module — Well Schematic Builder: well data, survey editor and start wizards (lane P3)
// docs/WELL-SCHEMATIC-PLAN.md sections 15 P3 and 17.3 (release 6.0, wave 2). Host contract: section 9 (WTS_schem_ext).
//
// PURPOSE
//   Everything about the well that is not a row of the string: depth reference, casing programme and open hole, perforations, plugs, formations,
//   reference depths, control lines, the directional survey, surface equipment, and the two explicit buttons to and from the Well Performance model
//   (plan D9). No engine here: every change is an operation of WTS_schem committed through api.commit (one undo step); numbers go through
//   WTS_schem_fmt; pipe sizes come from the pipe table of the app through WTS_schem_lib (plan D7).
//   Loads BEFORE 49-calc-schem.js: it only registers itself; the field handling comes from WTS_schem_ext.tally.kit at call time.
//
// REGISTERS (window.WTS_schem_ext)
//   wellview    slot view:well     the tab Well data (release 6.4): the panel `well` as a view; api.open('well', …) opens this tab at the section asked for
//   wellmenu    slot menu:well     one item per section, for a host that shows it as a menu (the page has the tab)
//   well        slot dialog        api.open('well', {sec, id})   sec: ref casing perfs plugs forms marks lines survey surface wp
//   startmenu   slot menu:file     "Start …" items; the header has one row, Start…, that opens the choice
//   start       slot dialog        api.open('start', {path})     path: casing string test describe wp examples ('' = the choice)
//
// SURVEY EDITOR
//   A draft table (measured depth, inclination, azimuth). The draft is checked as a whole and every problem is listed; TVD, north, east and dogleg
//   severity come from WTS_schem.ctxFromSurvey, the one caller of the minimum-curvature code, and WTS_wellbore.mc for the angle between two
//   stations. "Use this survey" stores the draft through op.setSurvey as one undo step; "Clear" is one undo step too. A draft that was not stored
//   lasts while the page is open; one that an import, a paste, Clear or Discard replaces comes back with "Bring back the rows typed before". readSurvey(text, o) reads pasted text: heading row and units row, tabs / semicolons / commas / spaces, decimal
//   comma, quadrant bearings (N 45 E); it refuses a table whose headings and values do not line up, and compares a pasted TVD column with the computed one.
//
// CASING
//   Each string is one line of fields that commit one at a time. Size and weight are lists from the pipe table with "Other size…" for the rest.
//   The fit mark uses the drift of the casing around it (pipe body only, screening). "Usual next string" is read from the casing layouts of the
//   catalogue, never from a number kept here.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var EPS = 1e-6, PAGE = 100, DLS_LOOK = 10;       // DLS_LOOK: °/100 ft above which a station is worth a second look (ASSUMED, a typing check)
    var SECS = [['ref', 'Depth reference'], ['casing', 'Casing and open hole'], ['perfs', 'Perforations'], ['plugs', 'Plugs'], ['forms', 'Formations'], ['marks', 'Reference depths'],
                ['lines', 'Control lines'], ['survey', 'Survey'], ['surface', 'Surface equipment'], ['wp', 'Nodal Analysis']];

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _S() { return G.WTS_schem; }
    function _L() { return G.WTS_schem_lib; }
    function K() { return G.WTS_schem_ext.tally.kit; }
    function _attr(n, k) { return (n && typeof n.getAttribute === 'function') ? n.getAttribute(k) : null; }
    function _entry(k) { var L = _L(); return L ? L.entry(k) : null; }
    function _str(M, sid) { var a = (M && M.strings) || []; for (var i = 0; i < a.length; i++) if (a[i].id === sid) return a[i]; return null; }
    function _mode(M) { return (M && M.view && M.view.keep === false) ? 'push' : 'fit'; }
    function _same(a, b) { return _fin(a) && _fin(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)); }
    function _has(M) { return !!(M && (M.strings.length || M.openHole || M.perfs.length || M.plugs.length || M.forms.length || M.marks.length || M.survey)); }
    function esc(s) { return K().esc(s); }

    // W: session state of the dialogs; nothing here is stored
    var W = { sec: 'casing', a: null, root: null, neu: {}, other: {}, add: null, addErr: {}, rm: null, ftext: '', fcols: {}, fokay: '', fopen: false, sv: null, svPrev: [], sp: null, sys: null, wpSend: null, wpFlow: null, sure: null, id: null, fit: null };
    function _clear() { W.fit = null; W.sure = null; W.neu = {}; W.other = {}; W.add = null; W.addErr = {}; W.rm = null; W.ftext = ''; W.fcols = {}; W.fokay = ''; W.fopen = false; W.sv = null; W.svPrev = []; W.sp = null; W.wpSend = null; W.wpFlow = null; FL().reset(); }

    // ── fields ─────────────────────────────────────────────────────────────────────────────────────────────
    // a typed value → {v} (null = blank) or {bad: reason}. Types: text, depth, len, size, num, spf, deg, psi, int
    function _parse(F, ty, txt, need) {
        var t = String(txt == null ? '' : txt).trim(), v, u = F.lab('length', 'ft');
        if (t === '') return need ? { bad: need } : { v: null };
        if (ty === 'text' || ty === 'sel') return { v: t };
        if (ty === 'depth') { v = K().qty(F, t, 'length'); return v === null || v < 0 ? { bad: 'Give the depth as a number of 0 or more, in ' + u + ' or with its unit.' } : (v > 60000 ? { bad: 'That depth is deeper than any well. Check the unit.' } : { v: v }); }
        if (ty === 'elev') { v = K().qty(F, t, 'length'); return v === null || Math.abs(v) > 30000 ? { bad: 'Give the elevation as a number, in ' + u + ' or with its unit.' } : { v: v }; }
        if (ty === 'size' || ty === 'bore') { v = K().size(F, t); return v === null || v > 60 ? { bad: 'That is not a size: write it as ' + (F.metric() ? '244.5, 244.5 mm or 9-5/8".' : '9-5/8, 9.625 or 244.5 mm.') } : { v: v }; }
        if (ty === 'wt') { v = K().qty(F, t, 'linearMass'); return v === null || !(v > 0) || v > 1000 ? { bad: 'Give the weight as a number in ' + F.lab('linearMass', 'lb/ft') + '.' } : { v: v }; }
        if (ty === 'psi') { v = K().qty(F, t, 'pressure'); return v === null || !(v > 0) ? { bad: 'Give the rating as a number in ' + F.lab('pressure', 'psi') + '.' } : { v: v }; }
        v = F.num(t);
        if (!_fin(v) || v < 0) return { bad: 'Give a number of 0 or more.' };
        if (ty === 'spf') return { v: F.metric() ? v * 0.3048 : v };
        if (ty === 'deg') return v > 360 ? { bad: 'Give an angle from 0 to 360\u00b0.' } : { v: v };
        if (ty === 'int') return Math.floor(v) === v && v >= 1 ? { v: v } : { bad: 'Give a whole number, 1 or more.' };
        return { v: v };
    }
    function _show(F, ty, v) {
        if (v == null || v === '') return '';
        if (ty === 'depth' || ty === 'elev') return K().short(F, v, 'length');
        if (ty === 'size') return F.metric() ? F.cellNum(v, 'lengthSmall') : F.sizeName(v).replace(/"$/, '');
        if (ty === 'bore') return K().short(F, v, 'lengthSmall', 3);      // a line: 9.525 mm, not 9.5
        if (ty === 'wt') return K().short(F, v, 'linearMass');
        if (ty === 'psi') return K().short(F, v, 'pressure', 1);
        if (ty === 'spf') return K().short(F, F.metric() ? v / 0.3048 : v, 'none');
        if (_fin(v)) return F.cellText(v, 'none');
        return String(v);
    }
    // The add forms and the start wizard hold typed text. When the unit system or the decimal mark changes, that text is written anew so it still says
    // the same: a number without a unit gets the new unit's value, anything with its own unit or a fraction stays. W.sys = what the text was typed in
    var UOLD = { depth: ['length', 'ft', 'm'], elev: ['length', 'ft', 'm'], size: ['lengthSmall', 'in', 'mm'], bore: ['lengthSmall', 'in', 'mm'], wt: ['linearMass', 'lb/ft', 'kg/m'], psi: ['pressure', 'psi', 'kPa'] };
    function _retype(F, ty, txt, was) {
        var t = String(txt == null ? '' : txt).trim(), now = F.metric() + '|' + ty + '|', k = was.met + '|' + ty + '|' + t, v = null, p, out;
        if (!t || !/\d/.test(t) || /^(text|sel)$/.test(ty)) return txt;
        if (was.dc !== F.dc()) {
            if (was.dc) { if (/,/.test(t)) t = t.replace(/\.(?=\d{3}(?!\d))/g, '').replace(/,/g, '.'); } else t = t.replace(/,(?=\d{3}(?!\d))/g, '');
            if (F.dc()) t = t.replace(/(\d)\.(?=\d)/g, '$1,');
        }
        if (was.met === F.metric() || !(UOLD[ty] || ty === 'spf') || !/^[-+\u2212]?[\d.,\s]+$/.test(t)) return t;
        if (W.mem && W.mem[k] && W.mem[k].met === F.metric() && was.dc === F.dc()) return W.mem[k].txt;          // back to the system it was typed in: the text as typed
        if (ty === 'spf') { v = F.num(t); v = _fin(v) ? (was.met ? v * 0.3048 : v) : null; }
        else { p = F.qty(t + ' ' + UOLD[ty][was.met ? 2 : 1], UOLD[ty][0]); v = p && _fin(p.v) ? p.v : null; if ((ty === 'size' || ty === 'bore') && v !== null) { p = F.parseSize(t + (was.met ? ' mm' : ' in')); v = p ? p.in : v; } }
        if (v === null) return t;
        out = ty === 'depth' || ty === 'elev' ? K().short(F, v, 'length', 3) : _show(F, ty, v);      // typed and not stored yet: a digit more
        W.mem = W.mem || Object.create(null); W.mem[now + out] = { met: was.met, txt: t };
        return out;
    }
    function _sys(a) {
        var F = a.fmt, now = { met: F.metric(), dc: F.dc() }, was = W.sys;
        W.sys = now;
        if (!was || (was.met === now.met && was.dc === now.dc)) return;
        Object.keys(LISTS).forEach(function (key) { var n = W.neu[key]; if (n) { n.err = null; LISTS[key].fields(F).forEach(function (q) { if (n[q.f] != null) n[q.f] = _retype(F, q.ty, n[q.f], was); }); } });
        if (W.neu.lines) [['od_in', 'bore'], ['id_in', 'bore'], ['set_psi', 'psi']].forEach(function (z) { var n = W.neu.lines; if (n[z[0]] != null) n[z[0]] = _retype(F, z[1], n[z[0]], was); });
        if (W.add) { W.addErr = {}; _addSpecs(a, W.add, a.M() || _S().blank()).forEach(function (q) { if (q[0] !== 'size' && q[0] !== 'wt' && W.add.t[q[0]] != null) W.add.t[q[0]] = _retype(F, q[2], W.add.t[q[0]], was); }); }
        Object.keys(A.d).forEach(function (k) { Object.keys(A.d[k]).forEach(function (f) { A.d[k][f] = _retype(F, 'depth', A.d[k][f], was); }); });
        if (A.bot) A.bot = _retype(F, 'depth', A.bot, was);
    }
    // the control of one field spec {f, label, ty, opts, need, w2, ph}
    function _ctl(F, k, sp, v, ctx, err) {
        var u = { depth: ['length', 'ft'], elev: ['length', 'ft'], size: ['lengthSmall', 'in'], bore: ['lengthSmall', 'in'], wt: ['linearMass', 'lb/ft'], psi: ['pressure', 'psi'] }[sp.ty], label = sp.label + (u && sp.ty !== 'size' ? ' (' + F.lab(u[0], u[1]) + ')' : (sp.ty === 'size' ? ' (' + F.lab(u[0], u[1]) + ')' : '')), aria = sp.label + (ctx ? ' of ' + ctx : ''), c;
        if (sp.ty === 'sel') c = K().pick(k, v == null ? '' : v, typeof sp.opts === 'function' ? sp.opts() : sp.opts, { aria: aria });
        else c = K().cell(k, sp.raw ? (v == null ? '' : v) : _show(F, sp.ty, v), { num: !/^(text|size)$/.test(sp.ty), aria: aria, err: err || FL().err[k], ph: sp.ph || '', max: sp.max || (sp.ty === 'text' ? 80 : 24) });
        return K().lab(label, c, { cls: sp.w2 ? 'wsb-w2' : '' });
    }
    function _errs(prefix) {
        var e = FL().err, out = [];
        Object.keys(e).forEach(function (k) { if (k.indexOf(prefix) === 0) out.push(e[k].msg); });
        return out.length ? '<div class="wsb-v wsb-v-bad wsb-full" role="alert">' + esc(out.join(' ')) + '</div>' : '';
    }
    // the size and weight lists of the pipe table, with a way out for everything that is not in it
    function _sizes(type) { var L = _L(), a = L && type ? L.sizes(type) : []; return Array.isArray(a) ? a : []; }
    function _sizeCtl(F, k, type, od, ctx) {
        var list = _sizes(type), known = list.some(function (x) { return _fin(od) && Math.abs(x.od_in - od) <= 0.002; });
        if (!list.length || W.other[k] || FL().err[k]) return K().lab('Size (' + F.lab('lengthSmall', 'in') + ')', K().cell(k, _show(F, 'size', od), { aria: 'Size of ' + ctx, err: FL().err[k], ph: F.metric() ? '244.5' : '9-5/8', max: 24 }));
        var o = [['', 'Pick\u2026']].concat(!known && _fin(od) ? [[String(od), F.sizeName(od)]] : [], list.slice().reverse().map(function (x) { return [String(x.od_in), x.name]; }), [['other', 'Other size\u2026']]);
        var val = known ? String(list.filter(function (x) { return Math.abs(x.od_in - od) <= 0.002; })[0].od_in) : (_fin(od) ? String(od) : '');
        return K().lab('Size', K().pick(k, val, o, { aria: 'Size of ' + ctx }));
    }
    function _wtCtl(F, k, type, od, wt, ctx) {
        var e = _sizes(type).filter(function (x) { return _fin(od) && Math.abs(x.od_in - od) <= 0.002; })[0], u = F.lab('linearMass', 'lb/ft'), known = !!e && e.weights.some(function (w) { return _fin(wt) && Math.abs(w - wt) <= 0.005; });
        if (!e || W.other[k] || FL().err[k]) return K().lab('Weight (' + u + ')', K().cell(k, _show(F, 'wt', wt), { num: true, aria: 'Weight of ' + ctx, err: FL().err[k], ph: 'blank', max: 24 }));
        var o = [['', 'Pick\u2026']].concat(!known && _fin(wt) ? [[String(wt), F.fmt(F.dv(wt, 'linearMass'), 0, 2)]] : [], e.weights.map(function (w) { return [String(w), F.fmt(F.dv(w, 'linearMass'), 0, 2)]; }), [['other', 'Other weight\u2026']]);
        return K().lab('Weight (' + u + ')', K().pick(k, _fin(wt) ? (known ? String(e.weights.filter(function (w) { return Math.abs(w - wt) <= 0.005; })[0]) : String(wt)) : '', o, { aria: 'Weight of ' + ctx }));
    }
    function _list(id, items) { return '<datalist id="' + id + '">' + items.map(function (x) { return '<option value="' + esc(x) + '"></option>'; }).join('') + '</datalist>'; }
    function _grades() { var g = G.WTS_wp_integrity && G.WTS_wp_integrity.GRADES; return g ? Object.keys(g) : []; }

    // the checks of the engine that belong to a section, with their fixes; every open one is listed
    var CK = { casing: ['CASING_ORDER', 'HOLE_TOO_SMALL', 'CASING_TOO_BIG', 'TOC_BAD', 'LINER_LAP', 'FLOAT_POS', 'OPENHOLE_IN_CASING', 'ROLE_MISMATCH'], perfs: ['PERF_NOT_CASED', 'PERF_ORPHAN', 'IN_PERFS'], plugs: ['BELOW_PBTD'],
               lines: ['LINE_NO_FEED', 'FEED_NOT_SET', 'VALVE_NO_LINE'], ref: ['REF_MISSING'] };
    function _checks(a, sec) {
        var S = _S(), M = a.M(), codes = CK[sec];
        if (!codes || !M || typeof S.checks !== 'function') return [];
        var list = [];
        try { list = S.checks(M, a.ctx(), { fmt: a.fmt }); } catch (e) { list = []; }
        return list.filter(function (c) {
            if (codes.indexOf(c.code) === -1) return false;
            var s = c.at && c.at.sid ? _str(M, c.at.sid) : null;
            return !(sec === 'casing' && c.code === 'ROLE_MISMATCH' && s && s.role !== 'casing');
        });
    }
    function _problems(a, sec, more) {
        var list = _checks(a, sec), h = '';
        (more || []).forEach(function (x) { h += K().verdict(x[0], x[1]); });
        list.forEach(function (c) {
            h += '<div class="wsb-prob" data-wsb-key="' + esc(c.key) + '">' + K().verdict(c.sev === 'error' ? 'bad' : (c.sev === 'warn' ? 'warn' : 'note'), c.text) +
                (c.fix && !c.fix.ask ? a.ui.btn(c.fix.label, 'ckfix', { v: c.key }) : '') + '</div>';
        });
        return h ? '<div class="wsb-probs"><div class="wsb-h">To look at (' + a.fmt.fmt(list.length + (more || []).length, 0, 0) + ')</div>' + h + '</div>' : '';
    }

    // ── casing ─────────────────────────────────────────────────────────────────────────────────────────────
    var CK_KINDS = [['conductor', 'Conductor'], ['surface', 'Surface casing'], ['intermediate', 'Intermediate casing'], ['production', 'Production casing'], ['liner', 'Liner'], ['tieback', 'Tie-back'], ['slotted', 'Slotted liner']];
    var CK_SHORT = CK_KINDS.map(function (q) { return [q[0], q[1].replace(/ casing$/, '')]; });      // in the casing table, where every line is casing
    function _pipeKind(kind) { return kind === 'liner' ? 'liner' : (kind === 'slotted' ? 'slotliner' : 'casing'); }
    function _table(pk) { var e = _entry(pk); return e && e.table ? e.table : null; }
    function _drift(p) { var L = _L(), t = (p && _fin(p.od_in) && _fin(p.wt_ppf)) ? L.pipeSpec(p.od_in, p.wt_ppf, _table(p.kind) || 'casing') : null; return t && _fin(t.drift_in) ? t.drift_in : null; }
    // the tightest casing pipe a string of size od runs through down to its bottom, section by section: {s, lim, what, blind} | null
    // blind = a casing string on the way whose bore is not known (nothing is said about that part)
    function _around(M, s, top, bot, od) {
        var best = null, blind = null;
        var mine = -1; M.strings.forEach(function (c, i) { if (s && c.id === s.id) mine = i; });
        M.strings.forEach(function (c, i) {
            var p = c.pipe || {}, d = c.top_ft, tie = _fin(p.od_in) && _fin(od) && Math.abs(p.od_in - od) <= 0.002;
            if (c.role !== 'casing' || (s && c.id === s.id) || (_fin(p.od_in) && _fin(od) && p.od_in < od - 0.002) || (tie && s && i > mine)) return;      // of two strings of one size the first listed is the outer one
            c.rows.forEach(function (r) {
                var t = d, e = _entry(r.kind), dr, lim;
                d += r.len_ft;
                if (!e || !e.pipe || !(t < bot - EPS) || (tie && !(d > top + EPS))) return;             // it starts below this string's shoe; a tie-back ends where its liner starts
                dr = _drift(r); lim = dr !== null ? dr : (_fin(r.id_in) ? r.id_in : null);
                if (lim === null) { if (!blind || (p.od_in || 99) < (blind.pipe.od_in || 99)) blind = c; return; }
                if (!best || lim < best.lim) best = { s: c, lim: lim, what: dr !== null ? 'drift' : 'bore' };
            });
        });
        if (blind && (!best || (blind.pipe.od_in || 99) <= (best.s.pipe.od_in || 99))) { best = best || { s: null, lim: null, what: '' }; best.blind = blind; }
        return best;
    }
    function _fitText(a, M, s) {
        var F = a.fmt, S = _S(), d = S.depths(M, null).byString[s.id], od = s.pipe ? s.pipe.od_in : null;
        if (!_fin(od) || !d || !s.rows.length) return ['note', 'Pick a size to see whether it passes.'];
        var c = _around(M, s, d.top, d.bot, od);
        if (!c) return ['note', 'No casing around it.'];
        if (c.blind) return ['warn', 'The bore of ' + c.blind.name + ' is not known all the way down (pick its weight or give its ID): the fit is not checked.'];
        var gap = c.lim - od;
        if (gap <= 0) return ['bad', 'Does not pass ' + c.s.name + ' (' + c.what + ' ' + F.dia(c.lim) + ').'];
        return [gap < S.FIT_TIGHT_IN ? 'warn' : 'ok', (gap < S.FIT_TIGHT_IN ? 'Close fit in ' : 'Passes ') + c.s.name + ': ' + F.dia(gap) + ' to the ' + c.what + ' (pipe body, screening).', F.fmt(F.dv(gap, 'lengthSmall'), F.metric() ? 1 : 3, F.metric() ? 1 : 3)];
    }
    var MARK = { ok: '\u2713', bad: '\u2717', warn: '\u26a0', note: '\u2013' };
    // the line under the table: the fit of the string being edited in words, and the usual next string
    function _fitLine(a, M) {
        var F = a.fmt, cs = _casingStrings(M), s = cs.filter(function (x) { return x.id === W.fit; })[0] || cs[cs.length - 1], h;
        if (!s) return '';
        var ft = _fitText(a, M, s), nx = _nextSize((s.pipe || {}).od_in, _drift(s.pipe || {}));
        h = '<b>' + esc(s.name) + '</b>' + (ft[0] === 'warn' || ft[0] === 'bad' ? '' : '<span class="wsb-v-' + ft[0] + '">' + esc((ft[0] === 'note' ? '' : MARK[ft[0]] + ' ') + ft[1]) + '</span>');      // a warning stands under its own line already
        if (nx) h += '<span>' + esc('Usual next string inside: ' + F.sizeName(nx.od_in) + (_fin(nx.hole_in) ? ' in ' + F.sizeName(nx.hole_in) + ' hole' : '') + '.') + '</span>';
        return h;
    }
    // the strings that follow a size in the casing layouts of the catalogue: {od_in, hole_in, wt_ppf} | null, the first that passes the drift
    function _nextSize(od, drift) {
        var L = _L(), n = {}, best = null;
        if (!_fin(od)) return null;
        Object.keys(L.LAYOUTS).forEach(function (k) {
            var r; try { r = L.LAYOUTS[k].build({ metric: false }); } catch (e) { r = null; }
            var a = (r && r.strings) || [];
            for (var i = 1; i < a.length; i++) if (Math.abs(a[i - 1].od_in - od) <= 0.002 && a[i].od_in < od && (!_fin(drift) || a[i].od_in < drift)) {
                var q = n[a[i].od_in] = n[a[i].od_in] || { n: 0, od_in: a[i].od_in, wt_ppf: a[i].wt_ppf, hole_in: a[i].hole_in };
                q.n++; if (!best || q.n > best.n) best = q;
            }
        });
        return best;
    }
    function _casingStrings(M) { return ((M && M.strings) || []).filter(function (s) { return s.role === 'casing'; }); }
    function _secsOf(s) {              // more than one pipe size or weight in the string: the intervals, for the line under it
        var out = [], d = s.top_ft;
        s.rows.forEach(function (r) {
            var e = _entry(r.kind), q = out[out.length - 1];
            if (e && e.pipe) { if (q && Math.abs((q.od || 0) - (r.od_in || 0)) <= 0.002 && Math.abs((q.wt || 0) - (r.wt_ppf || 0)) <= 0.005) q.bot = d + r.len_ft; else out.push({ od: r.od_in, wt: r.wt_ppf, bot: d + r.len_ft }); }
            d += r.len_ft;
        });
        return out;
    }
    function _casingHtml(a) {
        var S = _S(), F = a.fmt, ui = a.ui, M = a.M() || S.blank(), cs = _casingStrings(M), D = S.depths(M, null).byString, h = '', more = [];
        if (cs.length) h += '<div class="wsb-cgs"><div class="wsb-cgh" aria-hidden="true" title="One line per string, from the outside in. Sizes and weights come from the pipe table; ID and drift follow from them.">' +
            ['Name', 'Kind', 'Size', 'Wt (' + F.lab('linearMass', 'lb/ft') + ')', 'ID / drift', 'Grade', 'Conn.', 'Top (' + F.lab('length', 'ft') + ')', 'Shoe (' + F.lab('length', 'ft') + ')', 'Hole (' + F.lab('lengthSmall', 'in') + ')', 'Cement top', 'Fit (' + F.lab('lengthSmall', 'in') + ')', ''].map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>';
        cs.forEach(function (s) {
            var p = s.pipe || {}, k = 'c.' + s.id + '.', tb = _table(p.kind) || 'casing', dr = _drift(p), ft = _fitText(a, M, s), nm = s.name, iv = _secsOf(s);
            var f = function (sp, v) { return _ctl(F, k + sp.f, sp, v, nm); };
            h += '<div class="wsb-cg' + (W.id === s.id ? ' wsb-cg-on' : '') + '" data-wsb-key="cs:' + esc(s.id) + '" data-cs="' + esc(s.id) + '">' + f({ f: 'name', label: 'Name', ty: 'text', w2: 1 }, s.name) + f({ f: 'kind', label: 'Kind', ty: 'sel', opts: CK_SHORT, w2: 1 }, s.kind) +
                _sizeCtl(F, k + 'size', tb, p.od_in, nm) + _wtCtl(F, k + 'wt', tb, p.od_in, p.wt_ppf, nm) +
                (dr !== null ? K().lab('ID / drift', '<div class="wsb-ro">' + esc(F.fmt(F.dv(p.id_in, 'lengthSmall'), F.metric() ? 1 : 3, F.metric() ? 1 : 3) + ' / ' + F.fmt(F.dv(dr, 'lengthSmall'), F.metric() ? 1 : 3, F.metric() ? 1 : 3)) + '</div>', { cls: 'wsb-w2' }) : f({ f: 'id', label: 'ID', ty: 'size', ph: 'ID', w2: 1 }, p.id_in)) +
                f({ f: 'grade', label: 'Grade', ty: 'text', ph: '\u2013', max: 24 }, p.grade).replace(' value="', ' list="wsb_dl_gr" value="') + f({ f: 'conn', label: 'Connection', ty: 'text', ph: '\u2013', max: 24 }, p.conn) +
                f({ f: 'top', label: 'Top', ty: 'depth' }, s.top_ft) + f({ f: 'shoe', label: 'Shoe', ty: 'depth', ph: 'depth' }, s.rows.length ? D[s.id].bot : null) + f({ f: 'hole', label: 'Hole', ty: 'size', ph: '\u2013' }, s.hole_in) + f({ f: 'toc', label: 'Cement top', ty: 'depth', ph: '\u2013' }, s.toc_ft) +
                // it passes: a tick at the end of the line, the sentence on a press and as the tooltip; anything else also says it under the line
                '<button type="button" class="wsb-cg-f wsb-v-' + ft[0] + '" data-act="csfit" data-v="' + esc(s.id) + '" title="' + esc(ft[1]) + '" aria-label="' + esc('Fit of ' + nm + ': ' + ft[1]) + '">' + MARK[ft[0]] + (ft[2] ? ' ' + esc(ft[2]) : '') + '</button>' +
                ui.btn('\u2715', 'csrm', { v: s.id, aria: 'Delete ' + nm, title: 'Delete this string', cls: 'wsb-cg-x' }) +
                (W.rm === s.id ? '<div class="wsb-v wsb-v-warn wsb-full">' + esc('Delete ' + nm + (s.rows.length > 1 ? ' and its ' + K().plural(F, s.rows.length, 'row', 'rows') : '') + '? Undo brings it back.') + ' ' + ui.btn('Delete it', 'csdel', { v: s.id, aria: 'Delete ' + nm + ' now' }) + '</div>' : '') + _errs(k) +
                (ft[0] === 'warn' || ft[0] === 'bad' ? '<div class="wsb-v wsb-full wsb-v-' + ft[0] + '">' + esc(MARK[ft[0]] + ' ' + ft[1]) + '</div>' : '') +
                (iv.length > 1 ? '<div class="wsb-v wsb-full wsb-v-note">' + esc('Sections: ' + iv.map(function (x) { return (_fin(x.od) ? F.sizeName(x.od) : 'no size') + (_fin(x.wt) ? ' ' + F.fmt(F.dv(x.wt, 'linearMass'), 0, 2) + ' ' + F.lab('linearMass', 'lb/ft') : '') + ' to ' + F.depth(x.bot); }).join('; ') + '. The size and weight above are those of the main pipe; edit a section in the tally.') + '</div>' : '') + '</div>';
            if (!_fin(p.od_in)) more.push(['warn', nm + ' has no size.']); else if (!_fin(p.wt_ppf) && !_fin(p.id_in)) more.push(['warn', nm + ' has no weight and no ID, so nothing can be checked against its bore.']);
            if (!s.rows.length) more.push(['warn', nm + ' has no shoe depth.']);
            if (!_fin(s.hole_in) && s.kind !== 'tieback') more.push(['note', nm + ' has no hole size.']);
        });
        if (cs.length) h += '</div><div class="wsb-cg-n" data-wsb-key="fitline">' + _fitLine(a, M) + '</div>';
        if (!cs.length) h += '<p class="wsb-hint">No casing yet. Add a string below, or start from a finished layout.</p><div class="wsb-bar">' + ui.btn('Start from a casing layout\u2026', 'startcasing') + '</div>';
        h += _list('wsb_dl_gr', _grades());
        var oh = M.openHole;
        h += '<div class="wsb-oh"><div class="wsb-h">Open hole</div>';
        if (oh) h += _ctl(F, 'oh.dia', { label: 'Hole size', ty: 'size', ph: 'blank' }, oh.dia_in, 'the open hole') + _ctl(F, 'oh.td', { label: 'Total depth', ty: 'depth' }, oh.td_ft, 'the open hole') + ui.btn('Remove the open hole', 'ohdel') + '</div>' + _errs('oh.');
        else h += '<span class="wsb-sub">None: the well ends at the deepest shoe.</span></div>';
        h += _addHtml(a, M);
        return h + _problems(a, 'casing', more);
    }
    // the add menu: another string, a section of another weight or size, a liner with a lap, an open hole, an inner string
    var ADDS = [['casing', 'Casing string'], ['liner', 'Liner with a lap'], ['slotted', 'Slotted liner'], ['section', 'Another weight below a depth'], ['smaller', 'Crossover to a smaller size'], ['hole', 'Open hole'], ['inner', 'Tubing or work string']];
    function _rnd(F, ft) { var v = F.dv(ft, 'length'), st = F.metric() ? 5 : 10; return F.cellText(F.fromDisp(Math.round(v / st) * st, 'length'), 'length'); }
    function _addNew(a, kind) {
        var F = a.fmt, S = _S(), M = a.M() || S.blank(), cs = _casingStrings(M), D = S.depths(M, null), shoe = D.deepestShoe, last = null;
        cs.forEach(function (s) { if (s.rows.length && _fin(shoe) && Math.abs(D.byString[s.id].bot - shoe) <= EPS && (!last || (s.pipe.od_in || 99) < (last.pipe.od_in || 99))) last = s; });
        var nx = last ? _nextSize(last.pipe.od_in, _drift(last.pipe)) : null, x = { kind: kind, tried: false, t: {} };
        var sz = function (o) { if (o) { x.t.size = o.od_in; x.t.wt = _fin(o.wt_ppf) ? o.wt_ppf : null; if (_fin(o.hole_in)) x.t.hole = _show(F, 'size', o.hole_in); } };
        if (kind === 'casing') { x.t.ck = !cs.length ? 'surface' : (cs.length === 1 ? 'intermediate' : 'production'); x.t.top = '0'; sz(nx || (cs.length ? null : { od_in: 13.375, wt_ppf: null })); if (!cs.length) { x.t.size = null; x.t.hole = ''; } }
        if (kind === 'liner' || kind === 'slotted') { sz(nx); if (_fin(shoe)) x.t.top = _rnd(F, Math.max(0, shoe - (F.metric() ? 100 / 0.3048 : 300))); }
        if (kind === 'section' || kind === 'smaller') { var s0 = _str(M, a.sid()) || last || M.strings[0]; x.t.sid = s0 ? s0.id : ''; }
        if (kind === 'hole') { if (last && nx) x.t.dia = _show(F, 'size', nx.hole_in); }
        if (kind === 'inner') { x.t.ik = 'tubing'; if (_fin(shoe)) x.t.bot = ''; }
        return x;
    }
    function _addSpecs(a, x, M) {          // the fields of the add form, in order
        var pk = _pipeKind(x.kind === 'casing' ? x.t.ck : x.kind), tb = _table(pk);
        if (x.kind === 'casing') return [['ck', 'Kind', 'sel', CK_KINDS.filter(function (q) { return q[0] !== 'liner' && q[0] !== 'slotted'; })], ['size', '', tb], ['wt', '', tb], ['grade', 'Grade', 'text'], ['top', 'Top', 'depth'], ['shoe', 'Shoe', 'depth', 1], ['hole', 'Hole size', 'size'], ['toc', 'Cement top', 'depth']];
        if (x.kind === 'liner' || x.kind === 'slotted') return [['size', '', tb], ['wt', '', tb], ['grade', 'Grade', 'text'], ['top', 'Top (in the casing)', 'depth', 1], ['shoe', 'Shoe', 'depth', 1], ['hole', 'Hole size', 'size']].concat(x.kind === 'liner' ? [['toc', 'Cement top', 'depth']] : []);
        if (x.kind === 'hole') return [['dia', 'Hole size', 'size'], ['td', 'Total depth', 'depth', 1]];
        if (x.kind === 'inner') return [['ik', 'Kind', 'sel', [['tubing', 'Tubing'], ['long', 'Long string'], ['short', 'Short string'], ['work', 'Work string']]], ['size', '', x.t.ik === 'work' ? 'drillpipe' : 'tubing'], ['wt', '', x.t.ik === 'work' ? 'drillpipe' : 'tubing'], ['grade', 'Grade', 'text'], ['bot', 'Bottom', 'depth', 1]];
        var s = _str(M, x.t.sid), t2 = s ? _table(s.pipe.kind) || 'casing' : 'casing';
        var base = [['sid', 'String', 'sel', M.strings.map(function (q) { return [q.id, q.name]; })], ['at', 'From depth', 'depth', 1]];
        return base.concat(x.kind === 'smaller' ? [['size', '', t2]] : [], [['wt', '', t2], ['grade', 'Grade', 'text']]);
    }
    function _addHtml(a, M) {
        var F = a.fmt, ui = a.ui, x = W.add, h = '<div class="wsb-bar wsb-adds"><div class="wsb-h">Add</div>' + ADDS.map(function (q) {
            var on = !!x && x.kind === q[0], off = (q[0] === 'section' || q[0] === 'smaller') && !M.strings.some(function (s) { return s.rows.length; });
            return '<button type="button" class="wsb-btn" data-act="addkind" data-v="' + q[0] + '" aria-pressed="' + on + '"' + (off ? ' aria-disabled="true" title="There is no string yet"' : '') + '>' + esc(q[1]) + '</button>';
        }).join('') + '</div>';
        if (!x) return h;
        h += '<div class="wsb-addf" data-wsb-key="add:' + x.kind + '"><div class="wsb-fg">';
        _addSpecs(a, x, M).forEach(function (q) {
            var k = 'a.' + q[0], er = W.addErr[q[0]];
            if (q[0] === 'size') h += _sizeCtl(F, k, q[2], x.t.size, 'the new string');
            else if (q[0] === 'wt') { var s = x.kind === 'section' ? _str(M, x.t.sid) : null; h += _wtCtl(F, k, q[2], s ? s.pipe.od_in : x.t.size, x.t.wt, 'the new pipe'); }
            else h += _ctl(F, k, { label: q[1], ty: q[2], opts: q[3], raw: true }, x.t[q[0]], 'the new string', er ? { text: x.t[q[0]] || '', msg: er } : null);
        });
        h += '</div>';
        var bad = Object.keys(W.addErr).map(function (k) { return W.addErr[k]; });
        bad.forEach(function (t) { h += K().verdict('bad', t); });
        return h + '<div class="wsb-foot">' + ui.btn('Add ' + ({ casing: 'the string', liner: 'the liner', slotted: 'the liner', section: 'the section', smaller: 'the crossover and the pipe', hole: 'the open hole', inner: 'the string' })[x.kind], 'addgo', { pri: true }) + ui.btn('Cancel', 'addno') + '</div></div>';
    }
    function _addGo(a) {
        var F = a.fmt, S = _S(), M = a.M() || S.blank(), x = W.add, v = {}, err = {}, o = { fmt: F }, r = null, D = S.depths(M, null), label;
        if (!x) return;
        _addSpecs(a, x, M).forEach(function (q) {
            if (q[0] === 'size') { v.size = x.t.size; if (!_fin(v.size)) err.size = 'Pick a size.'; return; }
            if (q[0] === 'wt') { v.wt = _fin(x.t.wt) ? x.t.wt : null; return; }
            var p = _parse(F, q[2], x.t[q[0]], q[3] === 1 ? 'Give the ' + q[1].toLowerCase().replace(/ \(.*/, '') + (q[2] === 'depth' && !/depth/i.test(q[1]) ? ' depth' : '') + '.' : null);
            if (p.bad) err[q[0]] = q[1] + ': ' + p.bad; else v[q[0]] = p.v;
        });
        var pipe = function (kind) { var sp = _fin(v.wt) ? _L().pipeSpec(v.size, v.wt, _table(kind)) : null; return { kind: kind, od_in: v.size, wt_ppf: v.wt, id_in: sp && _fin(sp.id_in) ? sp.id_in : null, grade: v.grade || '' }; };
        if (/^(casing|liner|slotted)$/.test(x.kind)) {
            if (_fin(v.top) && _fin(v.shoe) && v.shoe <= v.top + EPS) err.shoe = 'The shoe must be below the top.';
            if (_fin(v.toc) && _fin(v.shoe) && v.toc >= v.shoe) err.toc = 'The cement top must be above the shoe.';
            if (_fin(v.hole) && _fin(v.size) && v.hole <= v.size) err.hole = 'The hole must be larger than the pipe (' + F.sizeName(v.size) + ').';
            if (_fin(v.size) && _fin(v.shoe)) { var ar = _around(M, null, v.top || 0, v.shoe, v.size); if (ar && ar.lim !== null && ar.lim <= v.size) err.size = 'A ' + F.sizeName(v.size) + ' string does not pass ' + ar.s.name + ' (' + ar.what + ' ' + F.dia(ar.lim) + ').'; }
            if (x.kind !== 'casing' && _fin(v.top) && _fin(D.deepestShoe) && v.top > D.deepestShoe + EPS) err.top = 'The liner top is below the deepest shoe (' + F.depth(D.deepestShoe) + '): it needs a lap inside the casing.';
        } else if (x.kind === 'hole') {
            if (_fin(v.td) && _fin(D.deepestShoe) && v.td <= D.deepestShoe + EPS) err.td = 'The open hole must end below the deepest shoe (' + F.depth(D.deepestShoe) + ').';
        } else if (x.kind === 'section' || x.kind === 'smaller') {
            var s = _str(M, v.sid), d = s ? D.byString[s.id] : null;
            if (!s || !s.rows.length) err.sid = 'Pick a string that has pipe.';
            else if (_fin(v.at) && !(v.at > d.top + EPS && v.at < d.bot - EPS)) err.at = 'The depth must be inside ' + s.name + ' (' + F.depth(d.top) + ' to ' + F.depth(d.bot) + ').';
            if (x.kind === 'smaller' && s && _fin(v.size) && _fin(s.pipe.od_in) && v.size >= s.pipe.od_in - 0.002) err.size = 'Pick a size smaller than ' + F.sizeName(s.pipe.od_in) + '.';
            if (x.kind === 'section' && !_fin(v.wt) && !v.grade) err.wt = 'Pick the weight, or give the grade that changes.';
        }
        W.addErr = err; x.tried = true;
        if (Object.keys(err).length) { _paint(a); return; }
        if (x.kind === 'casing' || x.kind === 'liner' || x.kind === 'slotted') {
            var kind = x.kind === 'casing' ? v.ck : x.kind;
            r = S.op.addString(M, { role: 'casing', kind: kind, top_ft: v.top || 0, pipe: pipe(_pipeKind(kind)), bot_ft: v.shoe, hole_in: v.hole || null, toc_ft: v.toc == null ? null : v.toc }, o);
            label = 'Add ' + F.sizeName(v.size) + ' ' + (CK_KINDS.filter(function (q) { return q[0] === kind; })[0][1]).toLowerCase() + ' to ' + F.depth(v.shoe);
        } else if (x.kind === 'hole') { r = S.op.setOpenHole(M, { dia_in: v.dia, td_ft: v.td }); label = 'Open hole to ' + F.depth(v.td); }
        else if (x.kind === 'inner') {
            r = S.op.addString(M, { role: 'tubing', kind: v.ik, pipe: pipe(v.ik === 'work' ? 'dp' : 'tubing'), bot_ft: v.bot }, o);
            label = 'Add a ' + F.sizeName(v.size) + ' string to ' + F.depth(v.bot);
        } else { r = _section(M, _str(M, v.sid), v, x.kind, pipe, o); label = (x.kind === 'section' ? 'Another weight' : 'Crossover to ' + F.sizeName(v.size)) + ' below ' + F.depth(v.at) + ' on ' + _str(M, v.sid).name; }
        if (!r.ok) { W.addErr = { all: r.error.text }; _paint(a); return; }
        W.add = null; W.addErr = {}; W.other = {};
        a.commit(r, label);
    }
    // the pipe below a depth becomes another weight (or a crossover and a smaller size); the tools below keep their place and the shoe stays
    function _section(M, s, v, kind, pipe, o) {
        var S = _S(), d = S.depths(M, null).byString[s.id], k = -1, i, W2 = M, r, sel = [], notes = [], spec, rows, run;
        for (i = 0; i < s.rows.length; i++) if (v.at >= d.rows[i].top - EPS && v.at < d.rows[i].bot - EPS) k = i;
        run = s.rows[k];
        if (!_entry(run.kind) || !_entry(run.kind).pipe) return { ok: false, error: { code: 'BAD_DEPTH', text: 'At that depth is ' + run.name + ', which is not pipe. Pick a depth inside a run of pipe.' } };
        if (run.lens_ft) return { ok: false, error: { code: 'BAD_DEPTH', text: 'That run has measured joints. Clear them first, or paste the tally with the new pipe.' } };
        spec = pipe(run.kind);
        if (kind === 'section') { spec.od_in = run.od_in; if (!_fin(v.wt)) { spec.wt_ppf = run.wt_ppf; spec.id_in = run.id_in; } else { var ps = _L().pipeSpec(run.od_in, v.wt, _table(run.kind)); spec.id_in = ps && _fin(ps.id_in) ? ps.id_in : null; } spec.grade = v.grade || run.grade || ''; }
        var g = [], len = 0;
        // every free pipe run from the depth down takes the new pipe
        rows = s.rows.slice(k);
        var topRun = d.rows[k].top, first = { kind: run.kind, len_ft: d.rows[k].bot - v.at };
        ['od_in', 'id_in', 'wt_ppf', 'grade'].forEach(function (f) { if (spec[f]) first[f] = spec[f]; });
        if (run.jt_ft) first.jt_ft = run.jt_ft;
        r = S.op.updateRow(W2, s.id, run.id, { len_ft: v.at - topRun }, { fmt: o.fmt, mode: 'push' });
        if (v.at - topRun <= EPS) r = { ok: true, M: W2 };
        if (!r.ok) return r;
        W2 = r.M;
        var ins = [], xo = _entry('xover');
        if (kind === 'smaller') { if (first.len_ft <= xo.len_ft + EPS) return { ok: false, error: { code: 'BAD_LEN', text: 'There is too little pipe below that depth for a crossover.' } }; ins.push({ kind: 'xover' }); first.len_ft -= xo.len_ft; }
        ins.push(first);
        i = v.at - topRun <= EPS ? k : k + 1;
        if (i === k) { r = S.op.deleteRows(W2, s.id, [run.id], { fmt: o.fmt, mode: 'push' }); if (!r.ok) return r; W2 = r.M; }
        r = S.op.insertAssembly(W2, s.id, i, ins, '', { fmt: o.fmt, mode: 'push' });
        if (!r.ok) return r;
        W2 = r.M; sel = r.sel; notes = r.notes.filter(function (n) { return n.code === 'NOMINAL_LEN'; });
        g = _str(W2, s.id).rows.filter(function (q) { return sel.indexOf(q.id) !== -1 && q.grp; });
        if (g.length) { r = S.op.ungroup(W2, s.id, g[0].grp); if (r.ok) W2 = r.M; }
        rows.slice(1).forEach(function (q) {
            var e = _entry(q.kind);
            if (!e || !e.pipe || q.lens_ft || len < 0 || Math.abs((q.od_in || 0) - (run.od_in || 0)) > 0.002) { if (e && e.pipe && Math.abs((q.od_in || 0) - (run.od_in || 0)) > 0.002) len = -1; return; }      // up to the next size
            var u = S.op.updateRow(W2, s.id, q.id, { od_in: spec.od_in, id_in: spec.id_in, wt_ppf: spec.wt_ppf, grade: spec.grade }, { fmt: o.fmt, mode: 'push' });
            if (u.ok) W2 = u.M;
        });
        return { ok: true, M: W2, sel: sel.filter(function (id) { return !!S.find(W2, id); }), notes: notes };
    }

    // ── the plain lists: perforations, plugs, formations, reference depths ─────────────────────────────────
    function _rocks() { var L = _L(); return [['', 'None']].concat(L.ROCK_GROUPS.map(function (g) { return { group: g.name, items: L.ROCKS.filter(function (r) { return r.group === g.key; }).map(function (r) { return [r.key, r.name]; }) }; })); }
    var LISTS = {
        perfs: { one: 'perforation interval', op: 'Perf', hint: 'Each interval by its top and bottom. Intervals of one status do not overlap; the names P1, P2 … follow the depth.', fields: function (F) {
            return [{ f: 'top_ft', label: 'Top', ty: 'depth', need: 'Give the top depth.' }, { f: 'bot_ft', label: 'Bottom', ty: 'depth', need: 'Give the bottom depth.' }, { f: 'spf', label: F.metric() ? 'Shots per metre' : 'Shots per foot', ty: 'spf', ph: 'blank' }, { f: 'phase', label: 'Phasing (\u00b0)', ty: 'deg', ph: 'blank' },
                    { f: 'status', label: 'Status', ty: 'sel', opts: [['open', 'Open'], ['squeezed', 'Squeezed'], ['planned', 'Planned']], def: 'open' }, { f: 'name', label: 'Zone or note', ty: 'text', w2: 1 }]; } },
        plugs: { one: 'plug', op: 'Plug', hint: 'Plugs, fill and the plug-back depth (PBTD). A bottom is only needed for cement and sand.', fields: function () {
            return [{ f: 'kind', label: 'Kind', ty: 'sel', opts: [['bridge', 'Bridge plug'], ['cement', 'Cement plug'], ['retainer', 'Cement retainer'], ['sand', 'Sand fill'], ['pbtd', 'PBTD'], ['fish', 'Fish']], def: 'bridge' }, { f: 'top_ft', label: 'Top', ty: 'depth', need: 'Give the top depth.' }, { f: 'bot_ft', label: 'Bottom', ty: 'depth', ph: 'blank' },
                    { f: 'name', label: 'Name', ty: 'text' }, { f: 'note', label: 'Note', ty: 'text', w2: 1, max: 300 }]; } },
        forms: { one: 'formation', op: 'Form', hint: 'Tops in measured depth. A formation without a bottom runs to the next top. A new top inside an entered interval splits it.', fields: function () {
            return [{ f: 'name', label: 'Name', ty: 'text', need: 'Give the name.', w2: 1 }, { f: 'top_ft', label: 'Top', ty: 'depth', need: 'Give the top depth.' }, { f: 'bot_ft', label: 'Bottom', ty: 'depth', ph: 'next top' }, { f: 'rock', label: 'Rock', ty: 'sel', opts: _rocks, def: '', w2: 1 }]; } },
        marks: { one: 'reference depth', op: 'Mark', hint: 'Depths worth a line on the drawing: kick-off point, contacts, a tag depth, the mudline.', fields: function () {
            return [{ f: 'name', label: 'Name', ty: 'text', need: 'Give the name.', w2: 1 }, { f: 'md_ft', label: 'Depth', ty: 'depth', need: 'Give the depth.' }]; } }
    };
    function _order(key, a) { return a.slice().sort(function (x, y) { return (key === 'marks' ? x.md_ft - y.md_ft : x.top_ft - y.top_ft); }); }
    function _listHtml(a, key) {
        var F = a.fmt, ui = a.ui, M = a.M() || _S().blank(), T = LISTS[key], sp = T.fields(F), items = _order(key, M[key] || []), names = key === 'perfs' ? _S().perfNames(M) : {}, h, neu = W.neu[key] = W.neu[key] || {};
        h = '<p class="wsb-hint" style="margin-top:0">' + esc(T.hint) + '</p>';
        items.forEach(function (x, i) {
            var k = 'l.' + key + '.' + x.id + '.', nm = names[x.id] || x.name || T.one + ' ' + (i + 1);
            h += '<div class="wsb-lg' + (W.id === x.id ? ' wsb-cg-on' : '') + '" data-wsb-key="li:' + esc(x.id) + '"><div class="wsb-lg-n">' + esc(names[x.id] || String(i + 1)) + '</div><div class="wsb-fg">' + sp.map(function (q) { return _ctl(F, k + q.f, q, x[q.f], nm); }).join('') + '</div><div class="wsb-cg-b">' +
                (key === 'forms' ? ui.btn('Split', 'fsplit', { v: x.id, aria: 'Split ' + nm + ' in two' }) + (i ? ui.btn('Merge up', 'lsdel', { v: 'forms.' + x.id, aria: 'Merge ' + nm + ' with the one above', title: 'The interval above takes it over' }) : '') : '') +
                ui.btn('\u2715', 'lsdel', { v: key + '.' + x.id, aria: 'Delete ' + nm, title: 'Delete' }) + '</div>' + _errs(k) + '</div>';
        });
        if (!items.length) h += '<p class="wsb-hint">None yet.</p>';
        h += '<div class="wsb-addf" data-wsb-key="new:' + key + '"><div class="wsb-h">Add a ' + esc(T.one) + '</div><div class="wsb-fg">' + sp.map(function (q) {
            var er = neu.err && neu.err[q.f];
            return _ctl(F, 'n.' + key + '.' + q.f, { label: q.label, ty: q.ty, opts: q.opts, ph: q.ph, w2: q.w2, max: q.max, raw: true }, neu[q.f] != null ? neu[q.f] : (q.def || ''), 'the new ' + T.one, er ? { text: neu[q.f] || '', msg: er } : null);
        }).join('') + '</div>' + (neu.err ? Object.keys(neu.err).map(function (f) { return K().verdict('bad', neu.err[f]); }).join('') : '') +
            '<div class="wsb-foot">' + ui.btn('Add', 'lsadd', { v: key, pri: true, aria: 'Add the ' + T.one }) + (key === 'forms' ? ui.btn(W.fopen ? 'Close the paste box' : 'Paste a list of tops\u2026', 'ftoggle') : '') + '</div></div>';
        if (key === 'forms' && W.fopen) h += _topsHtml(a, M);
        return h + _problems(a, key);
    }
    function _lsAdd(a, key) {
        var F = a.fmt, T = LISTS[key], neu = W.neu[key] || {}, spec = {}, err = {}, r;
        T.fields(F).forEach(function (q) {
            var p = _parse(F, q.ty, neu[q.f] != null ? neu[q.f] : (q.def || ''), q.need);
            if (p.bad) err[q.f] = q.label + ': ' + p.bad; else spec[q.f] = p.v;
        });
        if (!Object.keys(err).length) { r = _S().op['add' + T.op](a.M() || _S().blank(), spec); if (!r.ok) err.all = r.error.text; }
        if (Object.keys(err).length) { neu.err = err; W.neu[key] = neu; _paint(a); return false; }
        W.neu[key] = {};
        a.commit(r, 'Add ' + T.one + (spec.name ? ' ' + spec.name : '') + ' at ' + F.depth(key === 'marks' ? spec.md_ft : spec.top_ft));
        return true;
    }
    function _topsHtml(a, M) {
        var F = a.fmt, ui = a.ui, h = '<div class="wsb-addf" data-wsb-key="fpaste"><div class="wsb-h">Paste a list of tops</div>' + K().area('fp.text', W.ftext, { rows: 5, aria: 'Formation tops as text', ph: F.metric() ? 'Upper shale\t1200\nMain sand\t1310\t1352\tsandstone' : 'Upper shale\t3900\nMain sand\t4300\t4435\tsandstone' }), R;
        if (String(W.ftext).trim()) {
            R = _topsRead(a); var D = R.ok ? R.doubts : [], sure = !D.length || W.fokay === _topsKey(D), dt = D.map(function (d) { return d.text; });
            R.issues.forEach(function (x) { h += K().verdict('bad', (x.n && !/^Line \d/.test(x.text) ? 'Line ' + x.n + ': ' : '') + x.text); });
            var KN = { name: 'name', top: 'top', bot: 'bottom', rock: 'rock', no: 'line number', unit: 'unit' }, rd = R.columns.filter(function (c) { return c.key && KN[c.key]; });
            if (rd.length) h += '<div class="wsb-cap">' + esc('Columns read: ' + rd.map(function (c) { return c.src + ' as the ' + KN[c.key]; }).join(', ') + '.') + '</div>';
            h += K().reading(R.reading, { pre: 'ftr', keys: FT_KEYS, units: _depU });
            R.notes.forEach(function (n) { if (dt.indexOf(n) === -1) h += K().verdict('note', n); });
            if (R.tops.length) h += a.ui.table(['Name', { toString: function () { return 'Top (' + F.lab('length', 'ft') + ')'; } }, 'Bottom (' + F.lab('length', 'ft') + ')', 'Rock'], R.tops.map(function (t) { return [t.name, { text: F.fmt(F.dv(t.top_ft, 'length'), 2, 2), num: true }, { text: _fin(t.bot_ft) ? F.fmt(F.dv(t.bot_ft, 'length'), 2, 2) : 'next top', num: true }, (_L().ROCKS.filter(function (q) { return q.key === t.rock; })[0] || { name: '' }).name]; }));
            D.forEach(function (d) { h += K().verdict(sure ? 'note' : 'warn', d.text); });
            if (R.ok) h += K().verdict(sure ? 'ok' : 'note', K().plural(F, R.tops.length, 'formation', 'formations') + ' read, ' + F.depth(R.tops[0].top_ft) + ' to ' + F.depth(R.tops[R.tops.length - 1].top_ft) + (sure ? '.' : ', when the reading above is right.'));
            h += '<div class="wsb-foot">' + ui.btn(sure ? 'Add these tops' : K().sureText(D), 'ftadd', { pri: true, disabled: !R.ok || !R.tops.length }) + ((M.forms || []).length ? ui.btn((_asked(a, 'ftrep') ? 'Press again to replace the ' : 'Replace the ') + F.fmt(M.forms.length, 0, 0) + ' tops there are', 'ftrep', { disabled: !R.ok || !R.tops.length || !sure }) : '') + '</div>';
        }
        return h + '</div>';
    }
    var FT_KEYS = [['', 'Not used'], ['name', 'Name'], ['top', 'Top depth'], ['bot', 'Bottom depth'], ['rock', 'Rock'], ['no', 'Line number'], ['unit', 'Unit']];
    // the pasted tops with what was taken for granted; inside the well: no top below its total depth without a question (rule R-CLOSED, plan section 17.9)
    function _topsRead(a) {
        var F = a.fmt, M = a.M(), R = G.WTS_schem_cmd.readTops(W.ftext, { metric: F.metric(), fmt: F, ctx: a.ctx(), cols: W.fcols }), td = M && M.strings.length ? _S().depths(M, null).td : null, low = R.tops.filter(function (t) { return _fin(td) && td > 0 && t.top_ft > td + 1; })[0];
        if (low) R.doubts.push({ key: 'td', text: 'The top of ' + low.name + ' (' + F.depth(low.top_ft) + ') is below the total depth of the well (' + F.depth(td) + '). Check the unit of the depths.', say: 'the depths are right' });
        return R;
    }
    function _topsKey(D) { return D.map(function (d) { return d.text; }).join('|') + '|' + W.ftext; }
    function _topsGo(a, replace) {
        var S = _S(), F = a.fmt, M = a.M() || S.blank(), R = _topsRead(a), r = null, sel = [];
        if (!R.ok || !R.tops.length) return;
        if (R.doubts.length && W.fokay !== _topsKey(R.doubts)) { W.fokay = _topsKey(R.doubts); _paint(a); return; }
        if (replace) { M = S.clone(M); M.forms = []; }
        for (var i = 0; i < R.tops.length; i++) {
            var t = R.tops[i];
            r = S.op.addForm(M, { name: t.name, top_ft: t.top_ft, bot_ft: t.bot_ft, rock: t.rock }, { fmt: F });
            if (!r.ok) { a.flash(t.name + ': ' + r.error.text + ' Nothing was added.', 'error'); return; }
            M = r.M; sel.push(r.sel[0]);
        }
        W.ftext = ''; W.fopen = false;
        a.commit({ ok: true, M: M, sel: sel, notes: [] }, (replace ? 'Replace the formations by ' : 'Add ') + K().plural(F, sel.length, 'pasted top', 'pasted tops'));
    }

    // ── control lines ──────────────────────────────────────────────────────────────────────────────────────
    var LK = [['hyd', 'Hydraulic control line'], ['elec', 'Electric cable'], ['fibre', 'Fibre optic line'], ['chem', 'Chemical injection line']];
    var SIDE = [['L', 'Left'], ['R', 'Right']], CLAMP = [['cross', 'At every coupling'], ['mid', 'Mid-joint'], ['both', 'Couplings and mid-joint'], ['none', 'None']];
    function _ends(M, kind, cur) {         // the rows a line of this kind can end at: tools whose catalogue entry takes one
        var out = [], codes = _S().codes(M);
        M.strings.forEach(function (s) {
            if (s.role !== 'tubing') return;
            s.rows.forEach(function (r, i) {
                var e = _entry(r.kind);
                if ((e && e.endOfLine === kind) || r.id === cur) out.push([r.id, (codes[r.id] ? codes[r.id] + ' ' : '') + r.name + ' (row ' + (i + 1) + (M.strings.filter(function (x) { return x.role === 'tubing'; }).length > 1 ? ' of ' + s.name : '') + ')' + (e && e.endOfLine === kind ? '' : ': takes no such line')]);
            });
        });
        return out;
    }
    function _takers(kind) { var L = _L(); return Object.keys(L.ENTRIES).map(function (k) { return L.ENTRIES[k]; }).filter(function (e) { return e.endOfLine === kind; }).map(function (e) { return e.name.toLowerCase(); }); }
    function _kindName(k) { return (LK.filter(function (x) { return x[0] === k; })[0] || ['', 'line'])[1]; }
    // the size of a line and the opening pressure of its injection valve (release 6.1): the fields the engine keeps, the setting for a chemical line only
    function _lineNum(l) { return _S().INJECT !== 1 ? [] : [['od_in', 'OD', 'bore'], ['id_in', 'ID', 'bore']].concat(l.kind === 'chem' || _fin(l.set_psi) ? [['set_psi', 'Valve opens at', 'psi']] : []); }
    function _linesHtml(a) {
        var S = _S(), F = a.fmt, ui = a.ui, M = a.M() || S.blank(), h, n = W.neu.lines = W.neu.lines || { kind: 'hyd', side: 'L', clamp: 'cross', ch: '1' }, ends = _ends(M, n.kind, null);
        h = '<p class="wsb-hint" style="margin-top:0">Lines run from the top of the string to the tool they serve. A packer or hanger they pass needs a feed-through.</p>';
        var tools = {}; M.lines.forEach(function (l) { tools[l.toRow + l.kind] = 1; });
        M.lines.forEach(function (l, i) {
            var k = 'ln.' + l.id + '.', p = S.linePath(M, l.id), nm = l.name || _kindName(l.kind).toLowerCase() + ' ' + (i + 1), st = '';
            if (p) {
                var feed = (p.feed || []).map(function (id) { var f = S.find(M, id); return f ? f.obj.name + ' (row ' + (f.i + 1) + ')' : ''; }).filter(Boolean);
                st = F.len(p.len_ft) + ' long' + (p.hung && S.hungText ? ', ' + S.hungText(M, p, F) + '; it ends at ' : ', ends at ') + F.depth(p.end_ft) + ', passes ' + K().plural(F, p.rows.length, 'row', 'rows') + '. ' + (l.clamp === 'none' ? 'No protectors.' : K().plural(F, p.cross + p.mid, 'protector', 'protectors') + '.') + (feed.length ? ' Feed-through at ' + feed.join(', ') + '.' : ' No feed-through needed.');
            }
            h += '<div class="wsb-lg' + (W.id === l.id ? ' wsb-cg-on' : '') + '" data-wsb-key="ln:' + esc(l.id) + '"><div class="wsb-lg-n">' + (i + 1) + '</div><div class="wsb-fg">' +
                _ctl(F, k + 'kind', { label: 'Kind', ty: 'sel', opts: LK, w2: 1 }, l.kind, nm) + _ctl(F, k + 'name', { label: 'Name', ty: 'text', w2: 1 }, l.name, nm) + _ctl(F, k + 'toRow', { label: 'Ends at', ty: 'sel', opts: _ends(M, l.kind, l.toRow), w2: 1 }, l.toRow, nm) +
                _ctl(F, k + 'side', { label: 'Side', ty: 'sel', opts: SIDE }, l.side, nm) + _ctl(F, k + 'clamp', { label: 'Protectors', ty: 'sel', opts: CLAMP, w2: 1 }, l.clamp, nm) + _ctl(F, k + 'ch', { label: 'Channels', ty: 'int' }, l.ch, nm) +
                _lineNum(l).map(function (z) { return _ctl(F, k + z[0], { label: z[1], ty: z[2] }, l[z[0]], nm); }).join('') + '</div><div class="wsb-cg-b">' +
                ui.btn('\u2715', 'lndel', { v: l.id, aria: 'Delete ' + nm, title: 'Delete' }) + '</div>' + _errs(k) + '<div class="wsb-full wsb-cg-n"><span>' + esc(st) + '</span></div></div>';
        });
        if (!M.lines.length) h += '<p class="wsb-hint">None yet.</p>';
        h += '<div class="wsb-addf" data-wsb-key="new:lines"><div class="wsb-h">Add a line</div><div class="wsb-fg">' + _ctl(F, 'nl.kind', { label: 'Kind', ty: 'sel', opts: LK, w2: 1 }, n.kind, 'the new line') + _ctl(F, 'nl.name', { label: 'Name', ty: 'text', raw: true, w2: 1 }, n.name || '', 'the new line');
        if (ends.length) h += _ctl(F, 'nl.toRow', { label: 'Ends at', ty: 'sel', opts: ends, w2: 1 }, n.toRow && ends.some(function (x) { return x[0] === n.toRow; }) ? n.toRow : ends[0][0], 'the new line') + _ctl(F, 'nl.side', { label: 'Side', ty: 'sel', opts: SIDE }, n.side, 'the new line') + _ctl(F, 'nl.clamp', { label: 'Protectors', ty: 'sel', opts: CLAMP, w2: 1 }, n.clamp, 'the new line') + _ctl(F, 'nl.ch', { label: 'Channels', ty: 'int', raw: true }, n.ch, 'the new line') +
            _lineNum({ kind: n.kind }).map(function (z) { return _ctl(F, 'nl.' + z[0], { label: z[1], ty: z[2], raw: true }, n[z[0]] || '', 'the new line'); }).join('');
        h += '</div>' + (ends.length ? '' : K().verdict('note', 'No tool in the string takes ' + (n.kind === 'elec' ? 'an ' : 'a ') + _kindName(n.kind).toLowerCase() + '. Add one of these first: ' + _takers(n.kind).join(', ') + '.')) + (n.err ? K().verdict('bad', n.err) : '') +
            '<div class="wsb-foot">' + ui.btn('Add', 'lnadd', { pri: true, disabled: !ends.length, aria: 'Add the line' }) + '</div></div>';
        var pr = S.protectors(M);
        if (pr.lines.length) h += '<div class="wsb-tiles">' + K().tile('Protectors, all strings', F.fmt(pr.total, 0, 0)) + K().tile('At couplings', F.fmt(pr.cross, 0, 0)) + K().tile('Mid-joint', F.fmt(pr.mid, 0, 0)) + '</div><div class="wsb-cap">Lines on one side share a protector. A screening count from the joints of the runs.</div>';
        return h + _problems(a, 'lines');
    }
    function _lineBad(f, t) { return f === 'set_psi' ? t.replace('Give the rating', 'Give the opening pressure') : t; }
    function _lineAdd(a) {
        var S = _S(), F = a.fmt, M = a.M(), n = W.neu.lines, ends = M ? _ends(M, n.kind, null) : [], to = ends.some(function (x) { return x[0] === n.toRow; }) ? n.toRow : (ends[0] || [])[0], ch = _parse(F, 'int', n.ch || '1'), f = M && to ? S.find(M, to) : null, r;
        if (!f) return;
        if (ch.bad) { n.err = 'Channels: ' + ch.bad; _paint(a); return; }
        var spec = { kind: n.kind, name: n.name || '', sid: f.sid, toRow: to, side: n.side, clamp: n.clamp, ch: ch.v }, bad = null;
        _lineNum({ kind: n.kind }).forEach(function (z) { var q = _parse(F, z[2], n[z[0]] || ''); if (q.bad && !bad) bad = z[1] + ': ' + _lineBad(z[0], q.bad); if (_fin(q.v)) spec[z[0]] = q.v; });
        if (bad) { n.err = bad; _paint(a); return; }
        r = S.op.addLine(M, spec);
        if (!r.ok) { n.err = r.error.text; _paint(a); return; }
        W.neu.lines = null;
        a.commit(r, 'Add ' + _kindName(n.kind).toLowerCase() + ' to ' + f.obj.name);
    }

    // ── depth reference and surface equipment ──────────────────────────────────────────────────────────────
    var DATUM = [['RKB', 'RKB: rotary kelly bushing'], ['KB', 'KB: kelly bushing'], ['DF', 'DF: drill floor'], ['GL', 'GL: ground level'], ['MSL', 'MSL: mean sea level']];
    function _refHtml(a) {
        var F = a.fmt, M = a.M() || _S().blank(), r = M.ref, h;
        h = '<p class="wsb-hint" style="margin-top:0">Every depth of the schematic is measured along the hole from this reference. Changing it here renames the reference; it does not move anything.</p><div class="wsb-fg">' +
            _ctl(F, 'ref.datum', { label: 'Depths are measured from', ty: 'sel', opts: DATUM, w2: 1 }, r.datum) + _ctl(F, 'ref.name', { label: 'Rig or reference name', ty: 'text', w2: 1 }, r.name) +
            _ctl(F, 'ref.elev_ft', { label: 'Its elevation above sea level', ty: 'elev', ph: 'blank' }, r.elev_ft) + _ctl(F, 'ref.gl_ft', { label: r.offshore ? 'Seabed elevation' : 'Ground level', ty: 'elev', ph: 'blank' }, r.gl_ft) + (r.offshore ? _ctl(F, 'ref.water_ft', { label: 'Water depth', ty: 'depth', ph: 'blank' }, r.water_ft) : '') + '</div>' +
            '<div class="wsb-bar" style="margin-top:8px">' + K().tick('ref.offshore', r.offshore, 'Offshore well') + '</div>' + _errs('ref.');
        if (_fin(r.elev_ft) && r.offshore && _fin(r.water_ft)) h += K().verdict('note', 'The seabed is ' + F.len(r.elev_ft + r.water_ft) + ' below the reference.');
        else if (_fin(r.elev_ft) && _fin(r.gl_ft)) h += K().verdict(r.elev_ft >= r.gl_ft || !/^(?:RKB|KB|DF)$/.test(r.datum) ? 'note' : 'warn', 'Ground level is ' + F.len(r.elev_ft - r.gl_ft) + (r.elev_ft >= r.gl_ft ? ' below' : ' above') + ' the reference.');
        return h + _problems(a, 'ref');
    }
    var SURF = [['', 'None drawn'], ['tree', 'Production tree'], ['flowhead', 'Flowhead'], ['bop', 'Blowout preventer stack'], ['subsea', 'Subsea tree']];
    function _surfHtml(a) {
        var F = a.fmt, M = a.M() || _S().blank(), s = M.surface;
        return '<p class="wsb-hint" style="margin-top:0">Drawn above the reference. It is not part of the string and has no length in the tally.</p><div class="wsb-fg">' + _ctl(F, 'sf.kind', { label: 'Equipment', ty: 'sel', opts: SURF, w2: 1 }, s ? s.kind : '') +
            (s ? _ctl(F, 'sf.size', { label: 'Size', ty: 'text', ph: 'as on the nameplate', max: 24 }, s.size) + _ctl(F, 'sf.rating_psi', { label: 'Working pressure', ty: 'psi', ph: 'blank' }, s.rating_psi) + _ctl(F, 'sf.note', { label: 'Note', ty: 'text', w2: 1, max: 300 }, s.note) : '') + '</div>' + _errs('sf.');
    }

    // ── the survey editor ──────────────────────────────────────────────────────────────────────────────────
    // a draft row: {md, inc, azi} canonical numbers or null, bad:{<col>: text as typed}
    function _svRow(md, inc, azi) { return { md: _fin(md) ? md : null, inc: _fin(inc) ? inc : null, azi: _fin(azi) ? azi : null, bad: {} }; }
    function _svKey(M) { return JSON.stringify(M && M.survey ? M.survey.rows : null); }
    function _svDraft(a) {
        var M = a.M(), k = _svKey(M);
        if (!W.sv || (!W.sv.dirty && W.sv.key !== k)) {
            W.sv = { key: k, dirty: false, page: 0, src: M && M.survey ? M.survey.source : 'typed', tvd: null, rows: ((M && M.survey && M.survey.rows) || []).map(function (r) { return _svRow(r.md_ft, r.inc_deg, r.azi_deg); }) };
            if (!W.sv.rows.length) W.sv.rows = [_svRow(0, 0, null), _svRow(null, null, null)];
        }
        return W.sv;
    }
    // a draft that is about to be replaced or cleared before it was used is kept, so one press brings it back. What came from the Well Performance
    // model as it stands there is not: it can be taken again
    function _svHold() {
        var D = W.sv, n = D ? D.rows.filter(function (r) { return !_svBlank(r) && !(r.md === 0 && !r.inc && !r.azi && !Object.keys(r.bad).length); }).length : 0;
        if (!D || !D.dirty || !n || D.src === 'wellperf') return false;
        W.svPrev = W.svPrev.concat([D]).slice(-5);
        return true;
    }
    function _svBack() {                   // the last one kept; the draft it replaces is kept in its turn, behind the others
        var D = W.svPrev[W.svPrev.length - 1], had;
        if (!D) return;
        W.svPrev = W.svPrev.slice(0, -1);
        had = W.svPrev; W.svPrev = [];
        W.svPrev = _svHold() ? W.svPrev.concat(had) : had;
        W.sv = D;
    }
    function _svBlank(r) { return r.md === null && r.inc === null && r.azi === null && !Object.keys(r.bad).length; }
    // checkSurvey(rows, F) → {rows:[{md_ft, inc_deg, azi_deg}] (null when an error is open), errors, warns}: every problem of the table at once
    function checkSurvey(rows, F) {
        var err = [], warn = [], out = [], last = null, lastN = 0, noAz = [], n = 0;
        rows.forEach(function (r, i) {
            if (_svBlank(r)) return;
            var at = 'Row ' + (i + 1) + ': ', ok = true, no = function (t) { err.push({ row: i, text: at + t }); ok = false; };
            n++;
            if (r.bad.md != null) no('the measured depth \u201c' + r.bad.md + '\u201d is not a number.'); else if (r.md === null) no('the measured depth is missing.'); else if (r.md < 0) no('the measured depth is below 0.');
            else if (last !== null && !(r.md > last)) no('the measured depth ' + F.depth(r.md) + ' is not deeper than row ' + lastN + ' (' + F.depth(last) + ').');
            if (r.bad.inc != null) no('the inclination \u201c' + r.bad.inc + '\u201d is not a number.'); else if (r.inc === null) no('the inclination is missing.'); else if (r.inc < 0 || r.inc > 180) no('the inclination must be between 0 and 180\u00b0.');
            if (r.bad.azi != null) no('the azimuth \u201c' + r.bad.azi + '\u201d is not a number.'); else if (r.azi !== null && (r.azi < 0 || r.azi > 360)) no('the azimuth must be between 0 and 360\u00b0.');
            else if (r.azi === null && r.inc > 0) noAz.push(i + 1);
            if (r.md !== null && r.md >= 0 && (last === null || r.md > last)) { last = r.md; lastN = i + 1; }
            if (ok) out.push({ md_ft: r.md, inc_deg: r.inc, azi_deg: r.azi, i: i });
        });
        if (n > 2000) err.push({ row: 0, text: 'A survey holds up to 2,000 rows, and there are ' + F.fmt(n, 0, 0) + '.' });
        if (noAz.length) warn.push((noAz.length > 6 ? K().plural(F, noAz.length, 'inclined row has', 'inclined rows have') : 'Row' + (noAz.length > 1 ? 's ' : ' ') + noAz.join(', ') + (noAz.length > 1 ? ' have' : ' has')) + ' no azimuth: the azimuth of the nearest row is used, or north when there is none.');
        if (out.length && out[0].md_ft > 0 && out[0].inc_deg > 0) warn.push('The first row is at ' + F.depth(out[0].md_ft) + ' and not vertical: the well is drawn from vertical at the surface to it.');
        return { rows: err.length ? null : out, good: out, errors: err, warns: warn };
    }
    // TVD, north, east and dogleg severity per draft row, from the shared path of the engine
    function _svCalc(good) {
        var S = _S(), mc = G.WTS_wellbore && G.WTS_wellbore.mc, by = {}, sum = null;
        if (!good.length || !(good[good.length - 1].md_ft > 0)) return { by: by, sum: null };
        var p = S.ctxFromSurvey({ rows: good });
        if (!p.at) return { by: by, sum: null };
        var prev = { md: 0, q: p.at(0) }, mx = { inc: -1 }, dl = { v: -1 };
        good.forEach(function (r) {
            var q = p.at(r.md_ft), dls = null;
            if (!q) return;
            if (r.md_ft > prev.md && mc && typeof mc.dogleg === 'function') dls = mc.dogleg(prev.q.inc, prev.q.azi, q.inc, q.azi) * 180 / Math.PI / (r.md_ft - prev.md) * 100;
            by[r.i] = { tvd: q.tvd, n: q.n, e: q.e, dep: q.dep, dls: dls };
            if (r.inc_deg > mx.inc) mx = { inc: r.inc_deg, md: r.md_ft };
            if (_fin(dls) && dls > dl.v) dl = { v: dls, md: r.md_ft, i: r.i };
            prev = { md: r.md_ft, q: q };
        });
        sum = { md: prev.md, tvd: prev.q.tvd, dep: prev.q.dep, dir: ((Math.atan2(prev.q.e, prev.q.n) * 180 / Math.PI) + 360) % 360, inc: mx, dls: dl };
        return { by: by, sum: sum };
    }
    function _dlsUnit(F) { return F.metric() ? '\u00b0/30 m' : '\u00b0/100 ft'; }
    function _dls(F, v) { return _fin(v) ? F.fmt(F.metric() ? v * 30 / 30.48 : v, 2, 2) : '\u2014'; }
    function _svHtml(a) {
        var F = a.fmt, ui = a.ui, D = _svDraft(a), C = checkSurvey(D.rows, F), Q = _svCalc(C.good), lu = F.lab('length', 'ft'), M = a.M(), h, n = D.rows.length, pages = Math.max(1, Math.ceil(n / PAGE)), bad = {};
        var L = function (v) { return _fin(v) ? F.fmt(F.dv(v, 'length'), 2, 2) : '\u2014'; };
        D.page = Math.min(D.page, pages - 1);
        C.errors.forEach(function (e) { bad[e.row] = 1; });
        h = '<p class="wsb-hint" style="margin-top:0">Type the stations, paste them, or take those of Nodal Analysis. The schematic uses them once you press \u201cUse this survey\u201d.</p>' +
            '<div class="wsb-bar">' + ui.btn(W.sp ? 'Close the paste box' : 'Paste a survey\u2026', 'svpaste') + ui.btn('Take from Nodal Analysis', 'svwp') + ui.btn('Add a row', 'svadd') + ui.btn('Clear', 'svclear', { disabled: !(M && M.survey) && !D.dirty }) + (W.svPrev.length ? ui.btn('Bring back the rows typed before', 'svback') : '') + '</div>';
        if (W.sp) h += _svPasteHtml(a);
        // the tiles are there from the start, with a dash: they come before the table, and a field being typed in must keep its place
        var u = Q.sum, t0 = '\u2014';
        h += '<div class="wsb-tiles" data-wsb-key="svsum" style="margin:0 0 10px">' + K().tile('Last station', u ? F.depth(u.md) : t0) + K().tile('True vertical depth there', u ? F.depth(u.tvd) : t0) + K().tile('Largest inclination', u ? F.fmt(u.inc.inc, 0, 2) + '\u00b0 at ' + F.depth(u.inc.md) : t0) +
            K().tile('Largest dogleg severity', u && u.dls.v >= 0 ? _dls(F, u.dls.v) + _dlsUnit(F) + ' at ' + F.depth(u.dls.md) : t0) + K().tile('Closure', u ? F.len(u.dep) + (u.dep > 0.05 ? ' towards ' + F.fmt(u.dir, 1, 1) + '\u00b0' : '') : t0) + '</div>';
        h += '<div class="wsb-tw wsb-svb" data-no-stack><table class="dtable wsb-grid wsb-svt"><thead><tr><th>Row</th><th class="wsb-n">MD (' + esc(lu) + ')</th><th class="wsb-n">Inclination (\u00b0)</th><th class="wsb-n">Azimuth (\u00b0)</th><th class="wsb-n">TVD (' + esc(lu) + ')</th><th class="wsb-n">North (' + esc(lu) + ')</th><th class="wsb-n">East (' + esc(lu) + ')</th><th class="wsb-n">Dogleg (' + esc(_dlsUnit(F)) + ')</th><th></th></tr></thead><tbody>';
        D.rows.slice(D.page * PAGE, (D.page + 1) * PAGE).forEach(function (r, j) {
            var i = D.page * PAGE + j, q = Q.by[i] || {}, c = function (col, cat, name) {
                var txt = r.bad[col] != null ? r.bad[col] : (r[col] === null ? '' : (cat ? K().short(F, r[col], cat) : F.cellText(r[col], 'none')));
                return '<td class="wsb-ed1 wsb-n">' + K().cell('sv.' + i + '.' + col, txt, { num: true, aria: name + ' of row ' + (i + 1), max: 24, ph: col === 'azi' ? 'blank' : '', err: r.bad[col] != null ? { text: txt, msg: 'Not a number' } : null }) + '</td>';
            };
            h += '<tr' + (bad[i] ? ' class="wsb-svbad"' : '') + '><td>' + (i + 1) + '</td>' + c('md', 'length', 'Measured depth') + c('inc', null, 'Inclination') + c('azi', null, 'Azimuth') + '<td class="wsb-n">' + esc(L(q.tvd)) + '</td><td class="wsb-n">' + esc(L(q.n)) + '</td><td class="wsb-n">' + esc(L(q.e)) + '</td><td class="wsb-n' + (_fin(q.dls) && q.dls > DLS_LOOK ? ' wsb-v-warn' : '') + '">' + esc(_dls(F, q.dls)) + '</td>' +
                '<td><button type="button" class="wsb-exp" style="margin:0" data-act="svins" data-v="' + i + '" aria-label="Insert a row above row ' + (i + 1) + '" title="Insert a row above">+</button><button type="button" class="wsb-exp" data-act="svdel" data-v="' + i + '" aria-label="Delete row ' + (i + 1) + '" title="Delete this row">\u2715</button></td></tr>';
        });
        h += '</tbody></table></div>';
        if (pages > 1) h += '<div class="wsb-bar" style="margin-top:8px">' + ui.btn('Previous', 'svpg', { v: D.page - 1, disabled: D.page === 0 }) + '<span class="wsb-sub">' + esc('Rows ' + F.fmt(D.page * PAGE + 1, 0, 0) + ' to ' + F.fmt(Math.min(n, (D.page + 1) * PAGE), 0, 0) + ' of ' + F.fmt(n, 0, 0)) + '</span>' + ui.btn('Next', 'svpg', { v: D.page + 1, disabled: D.page >= pages - 1 }) + '</div>';
        C.errors.slice(0, 60).forEach(function (e) { h += K().verdict('bad', e.text); });
        if (C.errors.length > 60) h += K().verdict('bad', 'and ' + F.fmt(C.errors.length - 60, 0, 0) + ' more.');
        C.warns.forEach(function (t) { h += K().verdict('warn', t); });
        var hi = C.good.filter(function (r) { return Q.by[r.i] && Q.by[r.i].dls > DLS_LOOK; });
        if (hi.length) h += K().verdict('warn', 'Dogleg severity above ' + _dls(F, DLS_LOOK) + _dlsUnit(F) + ' at row' + (hi.length > 1 ? 's ' : ' ') + hi.slice(0, 8).map(function (r) { return r.i + 1; }).join(', ') + (hi.length > 8 ? ' and others' : '') + ': check the numbers typed there.');
        if (D.tvd && !C.errors.length) {
            var w = null; D.tvd.forEach(function (t) { var q = Q.by[t.i]; if (q && D.rows[t.i] && D.rows[t.i].md === t.md && (!w || Math.abs(t.tvd - q.tvd) > Math.abs(w.d))) w = { d: t.tvd - q.tvd, i: t.i }; });
            if (w) h += K().verdict(Math.abs(w.d) > 3.3 ? 'warn' : 'note', 'The pasted TVD column and the computed one differ by ' + F.len(Math.abs(w.d)) + ' at most (row ' + (w.i + 1) + ').');
        }
        var td = M ? _S().depths(M, null).td : null;
        if (Q.sum && _fin(td) && td > Q.sum.md + 1) h += K().verdict('note', 'The survey ends at ' + F.depth(Q.sum.md) + ' and the well at ' + F.depth(td) + ': below the last station the hole runs on in a straight line.');
        h += '<div class="wsb-foot">' + ui.btn('Use this survey', 'svgo', { pri: true, disabled: !D.dirty || !C.rows || !C.rows.length }) + ui.btn('Discard the changes', 'svundo', { disabled: !D.dirty }) + '<span class="wsb-sub">' + esc(C.errors.length ? K().plural(F, C.errors.length, 'problem', 'problems') + ' to correct first.' : (D.dirty ? 'Not in the schematic yet.' : (M && M.survey ? 'This survey is in the schematic.' : 'No survey: the well is drawn vertical.'))) + '</span></div>';
        return h + '<div class="wsb-cap">TVD, north, east and dogleg by minimum curvature.</div>';
    }
    // readSurvey(text, {metric, dc, fmt}) → {ok, rows:[{md, inc, azi, bad?}] (ft, degrees, null = blank; bad = the cells that are not numbers, as text), tvd:[{i, md, tvd}] | null, columns, header, unit, assumed, decimalComma, notes, issues}
    var HD = { md: /^(md|m d|measured depth|meas depth|mdepth|depth|dept|depth md|md depth|along hole depth|ahd|station|survey depth)$/, inc: /^(inc|incl|inclination|inclin|deviation|dev|devi|angle|hole angle|inc angle|drift|drift angle|i)$/,
               azi: /^(az|azi|azim|azimuth|direction|dir|hole direction|bearing|grid azimuth|true azimuth|azimuth grid|azimuth true|azi grid|azi true|a)$/, tvd: /^(tvd|true vertical depth|vertical depth|tvd rkb|tvd kb)$/ };
    // an azimuth under any of its short words, alone or with a word that says which north ("Azim Grid", "Azm (deg)", "HAZI", "Azi TN"); more than one is told apart below (type2-9)
    var AZ = /\b(?:h?azi|azim|azimut|azimuth|azm|azmth|azmt|haz|hazim|az)\b/g, AZ_PLAIN = /^(?:(?:grid|true|mag|magnetic|corrected|corr|raw|final|hole|survey|north|angle|direction|tn|gn|mn|gt|g|t|n) )*(?:h?azi|azim|azimut|azimuth|azm|azmth|azmt|haz|hazim|az)(?: (?:grid|true|mag|magnetic|corrected|corr|raw|final|hole|north|angle|direction|tn|gn|mn|gt|g|t|n))*$/;
    function _isAzi(n, loose) { return !OTHER.test(n) && !/closure|target|plan|section|displ|vs\b|dog/.test(n) && (loose ? (n.match(AZ) || []).length === 1 && !/\binc|dev|md\b/.test(n) : AZ_PLAIN.test(n)); }
    function _isHd(key, n) { return HD[key].test(n) || (key === 'azi' && _isAzi(n)); }
    // the azimuth that counts when there are several: a corrected one, then one without a word, the grid, the true, the magnetic one
    function _aziRank(n) { return /corr|final/.test(n) ? 0 : (/\b(?:mag|magnetic|mn|raw)\b/.test(n) ? 4 : (/\b(?:true|tn|t|gt)\b/.test(n) ? 3 : (/\b(?:grid|gn|g)\b/.test(n) ? 2 : 1))); }
    var OTHER = /^(?:\+?n \+?s|\+?e \+?w|north south|east west|vert(?:ical)? sect(?:ion)?|v sect?|dog ?leg(?: severity| rate)?|dog leg severity|build rate|turn rate|tool ?face(?: angle)?|closure (?:distance|direction|angle|azimuth)|survey (?:type|tool|no|number)|station (?:no|number)|tvd ?ss|sub ?sea(?: tvd)?)$/;
    function readSurvey(text, o) {
        o = o || {};
        var F = o.fmt || G.WTS_schem_fmt, out = { ok: false, rows: [], tvd: null, columns: [], header: false, unit: null, assumed: false, decimalComma: false, notes: [], issues: [], doubts: [], reading: [] }, own = o.cols && typeof o.cols === 'object' ? o.cols : {}, KT = G.WTS_schem_cmd.kit;
        function sureOf(key, t, say) { if (t && out.notes.indexOf(t) === -1) out.notes.push(t); KT.doubt(out, key, t, say); }
        var lines = String(text == null ? '' : text).replace(/^\ufeff/, '').split(/\r?\n/).map(function (l, i) { return { n: i + 1, t: l.replace(/\u00a0/g, ' ') }; }).filter(function (l) { return l.t.trim() && !/^\s*[#*]/.test(l.t); });
        if (!lines.length) { out.issues.push('Paste the survey: one station per line with its measured depth, inclination and azimuth.'); return out; }
        var body = lines.map(function (l) { return l.t; }), tab = body.filter(function (l) { return /\t/.test(l); }).length, semi = body.filter(function (l) { return /;/.test(l); }).length, comma = body.filter(function (l) { return /,/.test(l); }).length, d;
        var many = body.filter(function (l) { return (l.match(/,/g) || []).length >= 2 && !/\d,\d+[\s;\t]+-?\d+,\d/.test(l); }).length;
        d = tab >= body.length / 2 ? 'tab' : (semi >= body.length / 2 ? 'semicolon' : (comma >= body.length / 2 && many >= body.length / 2 ? 'comma' : 'space'));
        var SEP = { tab: '\t', semicolon: ';', comma: ',' }[d], quoted = false;
        // cells: a quoted cell may hold the separator ("1,050.0"); with spaces a cell starts at a number, and a bearing (N 45 E) is one cell
        function split(l) {
            if (!SEP) return l.trim().replace(/(^|\s)([NS])\s*([\d.,]+)\s*\u00b0?\s*([EW])(?=\s|$)/gi, '$1$2$3$4').split(/\s{2,}|\s+(?=[-+\d.(\[]|[NS][\d.,]+[EW](?:\s|$))/i);
            var c = [], rest = l, m, q;
            for (;;) {
                m = /^\s*"((?:[^"]|"")*)"\s*/.exec(rest);
                if (m && (m[0].length === rest.length || rest.charAt(m[0].length) === SEP)) { quoted = true; c.push(m[1].replace(/""/g, '"').trim()); rest = rest.slice(m[0].length); if (!rest) return c; rest = rest.slice(1); continue; }
                q = rest.indexOf(SEP);
                c.push((q < 0 ? rest : rest.slice(0, q)).trim());
                if (q < 0) return c;
                rest = rest.slice(q + 1);
            }
        }
        if (KT.bars(body) !== body) {      // cells between upright lines; titles above them stay as they are
            var bl = KT.bars(body), nb = lines;
            if (bl.bad) { out.issues.push(KT.barBad({ at: lines[bl.bad.at].n - 1, l: bl.bad.l, n: bl.bad.n, want: bl.bad.want })); return out; }
            lines = bl.map(function (t, i) { return { n: bl.at ? nb[bl.at[i]].n : nb[i].n, t: t }; });
            d = 'tab'; SEP = '\t';
        }
        var cells = lines.map(function (l) { return { n: l.n, c: split(l.t) }; }); cells.forEach(function (r, i) { r.at = i; });
        // feet and inches in one cell are refused in the words of the other readers
        for (var fq = 0; fq < cells.length; fq++) { var fiT = SEP ? cells[fq].c.map(function (x) { return KT.feetIn(x); }).filter(Boolean)[0] : KT.feetIn(lines[fq].t, 'inch'); if (fiT) { out.issues.push('Line ' + cells[fq].n + ': ' + fiT); return out; } }
        // decimal mark: a comma between digits, no point anywhere → comma. One comma group of three digits only ("1,250") → the app setting
        var all = []; cells.forEach(function (r) { r.c.forEach(function (x) { if (/^[-+]?[\d.,\s]*\d/.test(x)) all.push(x); }); });
        var pt = all.some(function (x) { return /\.\d/.test(x); }), cm = all.some(function (x) { return /\d,\d/.test(x); }), sure = all.some(function (x) { return /\d,(\d{1,2}|\d{4,})(?!\d)/.test(x); });
        var dc = typeof o.dc === 'boolean' ? o.dc : (d === 'comma' && !quoted ? false : (cm && !pt ? (sure ? true : F.dc()) : (cm && pt ? all.some(function (x) { return /\.\d{3},\d/.test(x); }) : false)));
        out.decimalComma = dc;
        if (typeof o.dc !== 'boolean' && ((cm && !pt && !sure && d !== 'comma') || all.some(function (x) { return /^\d{1,3}\.\d{3}$/.test(x.trim()); }) && !all.some(function (x) { return /\.(?:\d{1,2}|\d{4,})$/.test(x.trim()); }))) sureOf('dc', 'Numbers such as ' + (all.filter(function (x) { return /\d[.,]\d{3}$/.test(x); })[0] || '1,250').trim() + ' were read with a decimal ' + (dc ? 'comma.' : 'point.'), 'the numbers have a decimal ' + (dc ? 'comma' : 'point'));
        function num(x) {
            var s = String(x).replace(/[\u2212\u2013]/g, '-').replace(/\u00b0|deg(rees)?$/ig, '').trim(), m;
            if (s === '' || /^(-+|\u2014|n\/?a)$/i.test(s)) return null;
            s = dc ? s.replace(/[.\s](?=\d{3}(\D|$))/g, '').replace(',', '.') : s.replace(/[,\s](?=\d{3}(\D|$))/g, '');
            m = /^[-+]?(\d+(\.\d*)?|\.\d+)$/.exec(s);
            return m ? parseFloat(s) : NaN;
        }
        function bearing(x) { var m = /^([NS])\s*([\d.,]+)\s*\u00b0?\s*([EW])$/i.exec(String(x).trim()), v; if (!m) return NaN; v = num(m[2]); if (!_fin(v) || v > 90) return NaN; return m[1].toUpperCase() === 'N' ? (m[3].toUpperCase() === 'E' ? v : (360 - v) % 360) : (m[3].toUpperCase() === 'E' ? 180 - v : 180 + v); }
        function name(x) { return (/[(\[][^)\]]*(?:tvd|vertical)/i.test(x) && !/tvd|vertical/i.test(String(x).replace(/[(\[].*?[)\]]/g, '')) ? 'tvd ' : '') + String(x).toLowerCase().replace(/[(\[].*?[)\]]/g, ' ').replace(/[_.,:\/\-]+/g, ' ').replace(/\b(?:us ?(?:survey )?(?:ft|feet)|(?:ft|feet) us|usft|ftus|(?:m|ft)(?:rkb|kb|rt|brt|df|bdf)|m|mts|mtrs?|ft|feet|metres?|meters?|deg|degrees|rkb|brt)\b|\u00b0/g, ' ').replace(/\s+/g, ' ').trim(); }
        // the unit of a depth heading, read as for the tops and the tally (WTS_schem_cmd.heading): "MD (usft)", "MD (mBRT)", "MD ftKB"
        function _hd1(x) { return G.WTS_schem_cmd.heading(/^\s*[(\[]/.test(x) ? 'Depth ' + x : x); }
        function unitOf(x) { var u = _hd1(x).unit; return u && u.cat === 'length' && u.unit !== 'km' ? u : null; }      // inches and centimetres have another category: no depth of a survey
        // a unit in a depth heading that is no metre and no foot, and an angle that is not in degrees: never read as if nothing was written
        function oddUnit(x) { var h = _hd1(x); return !unitOf(x) && !!(h.bad || h.unit || h.left); }
        function angle(x) { var t = String(x).toLowerCase(); return /\bm?rad(?:ians?|s)?\b/.test(t) ? (/\bmrad/.test(t) ? null : 180 / Math.PI) : (/\bgrads?\b|\bgon\b|\bgradians?\b|%|percent/.test(t) ? null : 1); }
        var kInc = 1, kAzi = 1;
        // the heading: the first line that names a depth and an inclination; what stands above it (well name, dates) is left out
        var more = [], col = { md: -1, inc: -1, azi: -1, tvd: -1 }, hd = -1, uMd = null, uTvd = null, uT0 = null, i, j, k;
        function full(r) { var n = r.c.length; while (n && r.c[n - 1] === '') n--; return n; }
        // spaces between the columns: a heading of two words and a unit in brackets are not columns of their own. Two readings (cells two spaces
        // apart, or the longest heading known word by word); the one with as many columns as the rows have numbers counts
        function headings(l) {
            var t = l.trim().replace(/[(\[][^)\]]*[)\]]/g, function (x) { return x.replace(/\s+/g, '\u0001'); }).replace(/\s+(?=[(\[])/g, '\u0001'), w = t.split(/\s+/), a = [], n, p, back = function (x) { return x.replace(/\u0001/g, ' '); };
            for (var i2 = 0; i2 < w.length; i2 += n) {
                for (n = Math.min(4, w.length - i2); n > 1; n--) { p = name(back(w.slice(i2, i2 + n).join(' '))); if (name(back(w[i2])) !== '' && name(back(w[i2 + n - 1])) !== '' && !(/ true$/.test(p) && /^(?:vert|tvd)/i.test(w[i2 + n] || '')) && (OTHER.test(p) || (n === 2 && _isAzi(p)) || Object.keys(HD).some(function (key) { return HD[key].test(p); }))) break; }
                p = w.slice(i2, i2 + n).join(' ');
                if (a.length && name(back(p)) === '') a[a.length - 1] += ' ' + p; else a.push(p);
            }
            return [t.split(/\s{2,}/).map(back), a.map(back)];
        }
        for (i = 0; i < Math.min(cells.length, 40) && hd < 0; i++) {
            var rows2 = cells.slice(i + 1).filter(function (r) { return /\d/.test(r.c.join('')); }), nc = rows2.length ? full(rows2[0]) : 0, best = null;
            (SEP ? [cells[i].c] : headings(lines[i].t)).forEach(function (c) {
                var mk = Object.keys(own).filter(function (q) { return typeof own[q].key === 'string'; }), pinned = mk.length && c.length === nc && !c.some(function (x) { return _fin(num(x)); });
                var got = {}; c.forEach(function (x, q) { var nm = name(x); Object.keys(HD).forEach(function (key) { if (_isHd(key, nm) && (got[key] == null || (key === 'md' && name(c[got.md]) === 'station'))) got[key] = q; }); });      // a "Station" column is the depth only when no other is
                var az = c.map(function (x, q) { return { q: q, n: name(x), raw: String(x).toLowerCase().replace(/[^a-z]+/g, ' ').trim() }; }).filter(function (x) { return x.q !== got.md && x.q !== got.inc && x.q !== got.tvd && (_isHd('azi', x.n) || (SEP && _isAzi(x.n, true))); });
                az.sort(function (p, q) { return _aziRank(p.raw) - _aziRank(q.raw) || p.q - q.q; });
                if (az.length) { got.azi = az[0].q; got.az2 = az.slice(1).map(function (x) { return c[x.q]; }); }
                if (pinned) { mk.forEach(function (q) { Object.keys(got).forEach(function (key) { if (key !== 'az2' && key !== 'more' && got[key] === q - 1) delete got[key]; }); if (own[q].key) got[own[q].key] = q - 1; }); if (got.az2) delete got.az2; }
                if (!pinned) got.more = c.map(function (x, q) { var nm = name(x); return q !== got.md && q !== got.inc && q !== got.azi && q !== got.tvd ? (HD.md.test(nm) && nm !== 'station' ? { q: q, k: 'md' } : (HD.inc.test(nm) && !/^drift|^i$|^angle$/.test(nm) ? { q: q, k: 'inc' } : null)) : null; }).filter(Boolean);
                if (got.md != null && got.inc != null && (!best || (best.c.length !== nc && c.length === nc))) best = { c: c, got: got };
            });
            if (best) { hd = i; cells[i].c = best.c; Object.keys(best.got).forEach(function (key) { if (key !== 'az2' && key !== 'more') col[key] = best.got[key]; }); more = best.got.more || [];
                if (best.got.az2 && best.got.az2.length) sureOf('azi2', (best.got.az2.length > 1 ? 'There are ' + (best.got.az2.length + 1) : 'There are two') + ' azimuth columns: \u201c' + String(best.c[best.got.azi]).slice(0, 30) + '\u201d is used, \u201c' + best.got.az2.map(function (x) { return String(x).slice(0, 30); }).join('\u201d, \u201c') + '\u201d ' + (best.got.az2.length > 1 ? 'are' : 'is') + ' left out.', '\u201c' + String(best.c[best.got.azi]).slice(0, 30) + '\u201d gives the azimuth');
                out.rest = best.c.filter(function (x, q) { var nm = name(x); return String(x).trim() && q !== best.got.md && q !== best.got.inc && q !== best.got.azi && q !== best.got.tvd && nm !== '' && !OTHER.test(nm) && (best.got.az2 || []).indexOf(x) === -1 && !Object.keys(HD).some(function (key) { return HD[key].test(nm); }); }); }
        }
        var heads = hd >= 0 ? cells[hd].c.length : 0, allC = cells.slice(), uFrom = null; function cells0(k0) { return allC[k0].c; }
        if (hd > 0 && !lines.slice(0, hd).every(function (l) { return KT.above(l.t); })) out.issues.push('The lines above the headings look like rows of the table. Put the headings first.');
        if (hd >= 0) {
            out.header = true; uMd = unitOf(cells[hd].c[col.md]); uTvd = col.tvd >= 0 ? unitOf(cells[hd].c[col.tvd]) : null;
            if (hd > 0 && !uMd) { var tU = G.WTS_schem_cmd.titleUnit(lines.slice(0, hd).map(function (l) { return l.t; })); if (tU && tU.two) out.issues.push('The lines above the headings name metres and feet: write the unit in the heading of the depths.'); else if (tU) uT0 = tU.unit; }
            if (hd > 0) out.notes.push(hd === 1 ? 'One line above the headings was left out.' : hd + ' lines above the headings were left out.');
            [col.md].concat(col.tvd >= 0 ? [col.tvd] : []).forEach(function (q) { if (oddUnit(cells[hd].c[q])) out.issues.push('The unit in the heading \u201c' + String(cells[hd].c[q]).slice(0, 40) + '\u201d is not one of a depth: give the depths in ' + (o.metric ? 'metres' : 'feet or metres') + '.'); });
            kInc = angle(cells[hd].c[col.inc]); kAzi = col.azi >= 0 ? angle(cells[hd].c[col.azi]) : 1;
            if (kInc === null || kAzi === null) out.issues.push('The unit in the heading \u201c' + String(cells[hd].c[kInc === null ? col.inc : col.azi]).slice(0, 40) + '\u201d is not degrees: give the angles in degrees.');
            if (out.issues.length) return out;
            // "MD (x100 ft)": the numbers are not depths as they stand
            var fac = [col.md, col.inc, col.azi, col.tvd].filter(function (q) { return q >= 0 && KT.factor.test(cells[hd].c[q]); })[0];
            if (fac !== undefined) { out.issues.push('The heading \u201c' + String(cells[hd].c[fac]).slice(0, 40) + '\u201d holds a factor. Paste the depths as whole numbers in ' + (o.metric ? 'metres' : 'feet or metres') + '.'); return out; }
            // a second measured depth or inclination: the same one in another unit, or a second block of stations beside the first
            var twoMd = more.filter(function (x) { return x.k === 'md'; }), oneU = F.unitWord(o.metric ? 'm' : 'ft');
            if (twoMd.length) {
                var uA = uMd || oneU, same9 = null, dif9 = twoMd.filter(function (x) {
                    var uB = unitOf(cells[hd].c[x.q]) || uA, ne = cells.slice(hd + 1).some(function (r) { var p9 = num(r.c[col.md] == null ? '' : r.c[col.md]), q9 = num(r.c[x.q] == null ? '' : r.c[x.q]); return _fin(q9) && !(_fin(p9) && Math.abs(uA.toCanon(p9) - uB.toCanon(q9)) <= 0.5 + 0.0005 * Math.abs(uA.toCanon(p9))); });
                    if (!ne && uB.unit === oneU.unit && uA.unit !== uB.unit) same9 = { q: x.q, u: uB };
                    return ne;
                })[0];
                if (dif9 && more.some(function (x) { return x.k === 'inc'; })) { out.issues.push('Two blocks of stations stand side by side. Paste the second block below the first one.'); return out; }
                if (dif9) { out.issues.push('There are two columns with a measured depth, \u201c' + String(cells[hd].c[col.md]).slice(0, 30) + '\u201d and \u201c' + String(cells[hd].c[dif9.q]).slice(0, 30) + '\u201d, with other values. Keep one of them, or paste a second block below the first one.'); return out; }
                if (same9) { col.md = same9.q; uMd = same9.u; }      // the same depth in two units: the unit of the page
                out.notes.push('The measured depth stands there twice: \u201c' + String(cells[hd].c[col.md]).slice(0, 30) + '\u201d is used.');
            }
            var inc2 = more.filter(function (x) { return x.k === 'inc'; })[0];
            if (inc2 && cells.slice(hd + 1).some(function (r) { var p9 = num(r.c[col.inc] == null ? '' : r.c[col.inc]), q9 = num(r.c[inc2.q] == null ? '' : r.c[inc2.q]); return _fin(q9) && q9 !== p9; })) sureOf('inc2', 'There are two inclination columns: \u201c' + String(cells[hd].c[col.inc]).slice(0, 30) + '\u201d is used, \u201c' + String(cells[hd].c[inc2.q]).slice(0, 30) + '\u201d is left out.', '\u201c' + String(cells[hd].c[col.inc]).slice(0, 30) + '\u201d gives the inclination');
            if (uMd && hd > 0) { var tV = G.WTS_schem_cmd.titleUnit(lines.slice(0, hd).map(function (l) { return l.t; })); if (tV && tV.unit && tV.unit.unit !== uMd.unit && !o.unit) sureOf('ttlU', 'The lines above the headings say ' + (tV.unit.unit === 'm' ? 'metres' : 'feet') + ', and the heading \u201c' + String(cells[hd].c[col.md]).slice(0, 30) + '\u201d says ' + (uMd.unit === 'm' ? 'metres' : 'feet') + ': ' + (uMd.unit === 'm' ? 'metres' : 'feet') + ' are used.', 'depths are in ' + (uMd.unit === 'm' ? 'metres' : 'feet')); }
            if (kInc !== 1 || kAzi !== 1) out.notes.push('Angles in radians were turned into degrees.');
            cells = cells.slice(hd);
            out.columns = Object.keys(col).filter(function (key) { return col[key] >= 0; }).map(function (key) { return { key: key, src: cells[0].c[col[key]] }; });
            cells = cells.slice(1); var hdC = Object.keys(col).reduce(function (m, key) { if (col[key] >= 0) m[col[key]] = key; return m; }, {}), hdT = cells0(hd);
            // the headings again after a page break
            cells = cells.filter(function (r) { return r.c.join('\u0001') !== hdT.join('\u0001'); });
            // a units line under the headings
            if (cells.length && cells[0].c.every(function (x) { return !/\d/.test(String(x).replace(/[(\[][^)\]]*[)\]]|\/\s*\d+\s*[a-z]+/ig, '')); }) && cells[0].c.some(function (x) { return String(x).trim(); })) { var ur = d === 'space' ? cells[0].c.join(' ').split(/\s+/) : cells[0].c, uT = String(ur[col.md] || '').replace(/[()\[\]]/g, ''), u2 = uT ? unitOf('Depth (' + uT + ')') : null; if (u2 && u2.cat === 'length') { if (!uMd) uFrom = 'units row'; uMd = uMd || u2; uTvd = uTvd || u2; }
                else if (!uMd && oddUnit('(' + String(ur[col.md] || '').replace(/[()\[\]]/g, '') + ')')) out.issues.push('The unit \u201c' + String(ur[col.md]).slice(0, 20) + '\u201d under the heading is not one of a depth: give the depths in ' + (o.metric ? 'metres' : 'feet or metres') + '.');
                var a1 = angle(ur[col.inc] || ''), a2 = col.azi >= 0 ? angle(ur[col.azi] || '') : 1;
                if (a1 === null || a2 === null) out.issues.push('The unit under the heading of an angle is not degrees: give the angles in degrees.');
                else { if ((a1 !== 1 && kInc === 1) || (a2 !== 1 && kAzi === 1)) out.notes.push('Angles in radians were turned into degrees.'); if (a1 !== 1) kInc = a1; if (a2 !== 1) kAzi = a2; }
                if (out.issues.length) return out;
                cells = cells.slice(1); }
        } else {
            // words right above the numbers are headings, even when they are not the ones that are needed: say what is missing (type1-9)
            for (i = 0; i + 1 < cells.length && !cells[i + 1].c.some(function (x) { return _fin(num(x)); }); i++) { /* the last line of words */ }
            var up = cells[i] && !cells[i].c.some(function (x) { return _fin(num(x)); }) && cells[i + 1] ? cells[i] : null, upT = up ? lines[up.at].t.trim() : '';
            if (up && (up.c.filter(function (x) { return x !== ''; }).length > 1 || /\b(?:tvd|vertical|course|length|depth|md|inc|incl|inclination|azi|azimuth|north|east|dog ?leg|rad)\b/i.test(upT))) {
                var hc = (SEP ? [up.c] : headings(upT)).map(function (c) { return c.map(name); }), has = function (key) { return hc.some(function (c) { return c.some(function (x) { return HD[key].test(x); }); }); };
                var miss = [has('md') ? '' : 'measured depth', has('inc') ? '' : 'inclination'].filter(Boolean);
                out.reading = KT.readingOf(up.c.map(function (x) { return { src: x }; }), cells.slice(i + 1, i + 60).map(function (r) { return r.c; }), function () { return false; });
                out.issues.push('The headings \u201c' + upT.replace(/\s+/g, ' ').slice(0, 80) + '\u201d name no column for the ' + (miss.join(' and the ') || 'measured depth') + '. A survey needs measured depth, inclination and azimuth' + (has('tvd') || /length/i.test(upT) ? ': true vertical depths and course lengths cannot stand in for the measured depth' : '') + '. Head the columns MD (' + (o.metric ? 'm' : 'ft') + '), Inc, Azi.');
                return out;
            }
            while (cells.length && !/\d/.test(cells[0].c.join(''))) cells.shift();
            var width = cells.length ? cells[0].c.length : 0, lead = width >= 4 && cells.length > 1 && cells.every(function (r, q) { return num(r.c[0]) === num(cells[0].c[0]) + q; }) ? 1 : 0;      // a station number in front
            col.md = lead; col.inc = lead + 1; col.azi = lead + 2;
            Object.keys(own).forEach(function (q) { if (typeof own[q].key !== 'string') return; Object.keys(col).forEach(function (key) { if (col[key] === q - 1) col[key] = -1; }); if (own[q].key) col[own[q].key] = q - 1; });
            if (col.md < 0 || col.inc < 0) { out.issues.push('Say which column holds the measured depth and which the inclination.'); return out; }
            sureOf('cols', 'No headings were found: the columns are read as measured depth, inclination and azimuth' + (lead ? ', after a station number' : '') + '.', 'the columns are as shown');
        }
        // the columns must be told apart: with spaces every row has a value under every heading; with commas no row has more values than headings (a
        // thousands comma makes one more); a column that no row reaches is a misread heading
        var data = cells.filter(function (r) { return /\d/.test(r.c.join('')); }), odd = [], wide = 0, sizes = {};
        data.forEach(function (r) {
            var n = full(r); wide = Math.max(wide, n); sizes[n] = 1;
            if (heads ? (d === 'space' ? n !== heads : (d === 'comma' && n > heads)) : (d === 'comma' && /^\s*\d{1,3},\d{3}\.\d/.test(lines[r.at].t))) odd.push(r.n);
        });
        if (!heads && (d === 'comma' || d === 'space') && Object.keys(sizes).filter(function (n) { return +n >= 3; }).length > 1 && !odd.length) odd = data.map(function (r) { return r.n; });
        if (odd.length) out.issues.push((heads ? 'The headings give ' + heads + ' columns, and line ' + odd[0] + ' has ' + full(data.filter(function (r) { return r.n === odd[0]; })[0]) + ' values' : 'The lines do not have the same number of values') +
            (odd.length > 1 && heads ? ' (' + odd.length + ' lines like it)' : '') + ': the columns cannot be told apart.' + (d === 'comma' ? ' A comma inside a number splits it: put such numbers in quotes, or separate the columns with tabs.' : ' Separate the columns with tabs, or leave the heading line out and paste measured depth, inclination and azimuth only.'));
        else if (heads && data.length && Math.max(col.md, col.inc) >= wide && d !== 'space') out.issues.push('The headings give ' + heads + ' columns and the lines have ' + wide + ' values: the columns cannot be told apart.');
        if (out.issues.length) return out;                 // no rows: numbers under the wrong heading must not reach the table
        var cellU = null, tv = [], marked = [];
        // a column that says of each station if it counts (Use, Valid, OK, QC, Status): when its cells are not all the same, the station that differs is named
        if (heads) hdT.forEach(function (x, q) {
            if (q === col.md || q === col.inc || q === col.azi || q === col.tvd || !/\b(?:use|used|usable|valid|ok|okay|qc|qa|status|accept|accepted|good|pass|passed|flag|quality|include|included|active|approved|reject|rejected|bad)\b/i.test(String(x).replace(/[^a-z]+/ig, ' '))) return;
            var NO = /^(?:no|n|not .*|non.*|f|false|0|x|-+|fail.*|rej.*|bad|off|out|)$/, cl = data.map(function (r) { return { md: String(r.c[col.md] == null ? '' : r.c[col.md]).trim(), v: String(r.c[q] == null ? '' : r.c[q]).trim(), n: r.n }; }).filter(function (r) { return /\d/.test(r.md); }), by = {};
            cl.forEach(function (r) { var k9 = r.v.toLowerCase(); (by[k9] = by[k9] || []).push(r); });
            var ks9 = Object.keys(by).sort(function (a, b) { return NO.test(a) - NO.test(b) || by[b].length - by[a].length; }), odd9 = ks9.length > 1 ? cl.filter(function (r) { return r.v.toLowerCase() !== ks9[0]; }) : (ks9.length && ks9[0] !== '' && NO.test(ks9[0]) ? cl : []);
            if (!odd9.length) return;
            odd9.sort(function (a, b) { return (a.v === '') - (b.v === ''); });      // a word says more than an empty cell
            var w9 = odd9[0].v === '' ? 'nothing' : '\u201c' + odd9[0].v.slice(0, 30) + '\u201d';
            sureOf('use' + (q + 1), 'The column \u201c' + String(x).slice(0, 30) + '\u201d says ' + w9 + ' for the station at ' + odd9[0].md + (odd9.length > 1 ? ' (' + odd9.length + ' stations like it or without a word)' : '') + (ks9.length > 1 ? ', where the others say ' + (ks9[0] === '' ? 'nothing' : '\u201c' + cl.filter(function (r) { return r.v.toLowerCase() === ks9[0]; })[0].v.slice(0, 30) + '\u201d') : '') + '. Every station is taken. Take out the lines of stations that do not count.', 'every station counts');
        });
        cells.forEach(function (r) {
            // a station that its own line calls bad, rejected or not used
            if (heads) r.c.forEach(function (x, q) { var bw = q === col.md || q === col.inc || q === col.azi || q === col.tvd ? null : (KT.notRun.exec(x) || /\b(?:fail|failed|poor|suspect|doubtful|not ok|nok|no good|ignored?|unreliable|out of spec|interference)\b/i.exec(x)); if (bw && _fin(num(String(r.c[col.md] || '').replace(/\s*(?:m|ft)$/i, '')))) marked.push([String(r.c[col.md]).trim(), String(x).trim()]); });
            if (r.c.every(function (x) { return x === ''; })) return;
            var mdT = String(r.c[col.md] == null ? '' : r.c[col.md]), mu = /^(.*\d)\s*(m|ft)$/i.exec(mdT), md, inc = num(r.c[col.inc] == null ? '' : r.c[col.inc]), az = col.azi >= 0 && r.c[col.azi] != null ? num(r.c[col.azi]) : null, tx;
            if (mu) { cellU = cellU || F.unitWord(mu[2]); mdT = mu[1]; }
            md = num(mdT);
            if (az !== null && !_fin(az)) { var b = bearing(r.c[col.azi]); if (_fin(b)) az = b; }
            if (md === null && inc === null) return;
            if (Number.isNaN(md) && Number.isNaN(inc)) { out.notes.push('Line ' + r.n + ' has no numbers and was left out.'); return; }
            if (Number.isNaN(md) || md === null) out.issues.push('Line ' + r.n + ': the measured depth \u201c' + String(r.c[col.md] || '').slice(0, 20) + '\u201d is not a number.');
            if (Number.isNaN(inc) || inc === null) out.issues.push('Line ' + r.n + ': the inclination \u201c' + String(r.c[col.inc] || '').slice(0, 20) + '\u201d is not a number.');
            if (Number.isNaN(az)) out.issues.push('Line ' + r.n + ': the azimuth \u201c' + String(r.c[col.azi] || '').slice(0, 20) + '\u201d is not a number.');
            if (_fin(inc)) inc *= kInc;
            if (_fin(az) && !(b && _fin(b))) az *= kAzi;
            tx = col.tvd >= 0 ? num(String(r.c[col.tvd] == null ? '' : r.c[col.tvd]).replace(/\s*(m|ft)$/i, '')) : null;
            var y = { md: _fin(md) ? md : null, inc: _fin(inc) ? inc : null, azi: _fin(az) ? az : null }, bad = {};
            [['md', md], ['inc', inc], ['azi', az]].forEach(function (q) { if (Number.isNaN(q[1])) bad[q[0]] = String(r.c[col[q[0]]]).slice(0, 24); });
            if (Object.keys(bad).length) y.bad = bad;
            out.rows.push(y);
            if (_fin(tx) && _fin(md)) tv.push({ i: out.rows.length - 1, tvd: tx });
        });
        if (!uMd && !cellU && uT0 && !o.unit) { uMd = uT0; uTvd = uTvd || uT0; uFrom = 'title'; out.notes.push('The depths are read in ' + (uT0.unit === 'm' ? 'metres' : 'feet') + ', the unit in the lines above the headings.'); }
        var uw = own[col.md + 1] && own[col.md + 1].unit; if (uw && !o.unit) o = Object.assign({}, o, { unit: uw });
        var u = o.unit ? F.unitWord(o.unit) : (uMd || cellU); uFrom = o.unit ? 'yours' : (uFrom || (uMd ? 'heading' : (cellU ? 'cells' : 'assumed')));
        if (!u) { u = F.unitWord(o.metric ? 'm' : 'ft'); out.assumed = true; sureOf('unit', 'No depth unit was given: the depths are read in ' + (o.metric ? 'metres' : 'feet') + '.', 'depths are in ' + (o.metric ? 'metres' : 'feet')); }
        out.unit = u.unit;
        out.rows.forEach(function (r) { if (_fin(r.md)) r.md = u.toCanon(r.md); });
        if (marked.length) sureOf('marked', (marked.length === 1 ? 'The station at ' : marked.length + ' stations are marked, the first at ') + marked[0][0] + ' ' + u.unit + (marked.length === 1 ? ' says \u201c' : ': \u201c') + marked[0][1].slice(0, 30) + '\u201d. ' + (marked.length === 1 ? 'It is' : 'They are') + ' taken like the others. Take out the lines of stations that do not count.', 'every station counts');
        if (tv.length) out.tvd = tv.map(function (t) { return { i: t.i, md: out.rows[t.i].md, tvd: (uTvd && !o.unit ? uTvd : u).toCanon(t.tvd) }; });
        if (!out.rows.length) out.issues.push('No station was found: each line needs a measured depth and an inclination.');
        else if (col.azi < 0) sureOf('azi', 'There is no azimuth column' + (out.rest && out.rest.length ? ' that this reader knows (left out: ' + out.rest.slice(0, 5).map(function (x) { return String(x).slice(0, 24); }).join(', ') + ')' : '') + ': north is used until one is entered.', 'there is no azimuth');
        if (tv.length && out.tvd.some(function (t) { return t.tvd > t.md + Math.max(1, 0.0005 * t.md); })) sureOf('tvd', 'A true vertical depth is larger than the measured depth beside it. Check which column is which, and the units.', 'the depths are right');
        out.reading = KT.readingOf((heads ? hdT : (data[0] || { c: [] }).c.map(function () { return ''; })).map(function (x, q) { var key = Object.keys(col).filter(function (k2) { return col[k2] === q; })[0] || null, dep = key === 'md' || key === 'tvd'; return { src: x, key: key, guess: !heads, mine: !!own[q + 1], as: dep ? (key === 'tvd' && uTvd && !o.unit ? uTvd.unit : u.unit) : null, from: dep ? uFrom : null }; }), data.map(function (r) { return r.c; }), function (h) { return !!h.key; });
        // numbers under a heading that is not known are never dropped without a word
        (out.rest || []).forEach(function (x) { var r = out.reading.filter(function (q) { return q.src === x; })[0]; if (r && r.numeric && !(own[r.n] && typeof own[r.n].key === 'string') && !KT.known.test(name(x)) && !/^(?:no|nr|n|#|station|stn|sta|number|row|item|cl|course(?: length)?|delta md|vs|ns|n s|ew|e w|north|south|east|west|northings?|eastings?|dls|dogleg.*|br|tr|build|turn|tf|tfo|gtf|mtf|v sec|vsec|v sect|latitude|longitude|lat|long|x|y|z|closure|displacement|gravity|mag.*|dip|btotal|gtotal|temp.*|hole size|bit size)$/.test(name(x))) KT.doubt(out, 'col' + r.n, 'The column \u201c' + String(x).slice(0, 30) + '\u201d was left out: its heading is not known here.', 'the column \u201c' + String(x).slice(0, 24) + '\u201d is not needed'); });
        if (out.rest && out.rest.length && col.azi >= 0) out.notes.push('Left out: ' + out.rest.slice(0, 6).map(function (x) { return String(x).slice(0, 24); }).join(', ') + '.');
        delete out.rest;
        out.ok = out.issues.length === 0;
        return out;
    }
    function _svRead(a) { var F = a.fmt, p = W.sp; return readSurvey(p.text, { fmt: F, metric: F.metric(), unit: p.unit === 'auto' ? null : p.unit, dc: p.dc === 'auto' ? undefined : p.dc === 'comma', cols: p.cols }); }
    // the survey against the well that is drawn, and what was taken for granted: the button asks for it by name (rule R-CLOSED, plan section 17.9)
    function _svDoubts(a, R) {
        var F = a.fmt, M = a.M(), D = (R.doubts || []).slice(), td = M ? _S().depths(M, null).td : null, last = R.rows.reduce(function (m, r) { return _fin(r.md) && r.md > m ? r.md : m; }, 0);
        if (_fin(td) && td > 0 && last > 1.25 * td) D.push({ key: 'td', text: 'The survey goes to ' + F.depth(last) + ' and the well is drawn to ' + F.depth(td) + '. Check the unit of the depths.', say: 'the depths are right' });
        return D;
    }
    function _svAsk(D) { return D.map(function (d) { return d.text; }).join('|') + '|' + W.sp.text; }
    var SV_KEYS = [['', 'Not used'], ['md', 'Measured depth'], ['inc', 'Inclination'], ['azi', 'Azimuth'], ['tvd', 'True vertical depth']];
    function _depU(k) { return /^(?:md|tvd|top|bot)$/.test(k || '') ? [['m', 'Metres'], ['ft', 'Feet']] : null; }
    function _svPasteHtml(a) {
        var F = a.fmt, ui = a.ui, p = W.sp, h, R;
        h = '<div class="wsb-addf" data-wsb-key="svp" style="margin:0 0 12px">' + K().area('svp.text', p.text, { rows: 6, aria: 'The survey as text', ph: F.metric() ? 'MD (m)\tInc\tAzi\n0\t0\t0\n500\t0\t0\n530\t2.5\t118' : 'MD (ft)\tInc\tAzi\n0\t0\t0\n1500\t0\t0\n1600\t2.5\t118' }) +
            '<div class="wsb-fg" style="margin-top:8px">' + K().lab('Depth unit', K().pick('svp.unit', p.unit, [['auto', 'From the headings'], ['m', 'Metres'], ['ft', 'Feet']], { aria: 'Depth unit of the pasted survey' })) + K().lab('Decimal mark', K().pick('svp.dc', p.dc, [['auto', 'From the numbers'], ['point', 'Point: 2.5'], ['comma', 'Comma: 2,5']], { aria: 'Decimal mark of the pasted survey' })) +
            '<div class="wsb-lf"><span class="wsb-f-l">&nbsp;</span>' + ui.btn('Paste from the clipboard', 'svclip') + '</div></div>';
        if (String(p.text).trim()) {
            R = _svRead(a);
            R.issues.slice(0, 20).forEach(function (t) { h += K().verdict('bad', t); });
            var D = R.rows.length ? _svDoubts(a, R) : [], dt = D.map(function (q) { return q.text; }), sure = !D.length || p.okay === _svAsk(D);
            h += K().reading(R.reading, { pre: 'svr', keys: SV_KEYS, units: _depU });
            R.notes.forEach(function (t) { if (dt.indexOf(t) === -1) h += K().verdict('note', t); });
            D.forEach(function (q) { h += K().verdict(sure ? 'note' : 'warn', q.text); });
            var n = R.rows.length, f0 = R.rows[0], f1 = R.rows[n - 1];
            if (n) h += K().verdict(R.ok && sure ? 'ok' : 'note', K().plural(F, n, 'station', 'stations') + ' read' + (_fin(f0.md) && _fin(f1.md) ? ', ' + F.depth(f0.md) + ' to ' + F.depth(f1.md) : '') + (R.assumed ? '' : ' (depths in ' + (R.unit === 'm' ? 'metres' : (R.unit === 'ft' ? 'feet' : R.unit)) + ')') + '.');
            h += '<div class="wsb-foot">' + ui.btn(sure ? 'Put them in the table' : K().sureText(D), 'svput', { pri: true, disabled: !n }) + (_svDraft(a).rows.filter(function (r) { return !_svBlank(r); }).length > 1 ? ui.btn('Add below the rows there are', 'svapp', { disabled: !n || !sure }) : '') + '</div>';
        }
        return h + '</div>';
    }
    function _svPut(a, append) {
        var R = _svRead(a), D = _svDraft(a), rows;
        if (!R.rows.length) return;
        var ds = _svDoubts(a, R); if (ds.length && W.sp.okay !== _svAsk(ds)) { W.sp.okay = _svAsk(ds); _paint(a); return; }
        rows = R.rows.map(function (r) { var x = _svRow(r.md, r.inc, r.azi); if (r.bad) x.bad = r.bad; return x; });     // what could not be read stays in its cell, marked
        if (append) { var keep = D.rows.filter(function (r) { return !_svBlank(r); }); D.tvd = null; D.rows = keep.concat(rows); } else { _svHold(); W.sv = null; D = _svDraft(a); D.rows = rows; D.tvd = R.tvd; D.page = 0; }
        D.dirty = true; D.src = 'pasted'; W.sp = null;
        _paint(a);
    }
    // what is drawn now goes only at the second press, on the schematic it was asked for; any other press or edit takes the question back
    function _sure(a, key, paint) { if (_asked(a, key)) { W.sure = null; return true; } W.sure = { key: key, M: a.M() }; paint(a); return false; }
    function _asked(a, key) { return !!W.sure && W.sure.key === key && W.sure.M === a.M(); }
    function _wpModel() { var m = G.WTS_wp_model; try { return m && typeof m.read === 'function' ? m.read() : null; } catch (e) { return null; } }
    // the survey of the well model → draft rows, or the reason it cannot be used
    function _wpSurvey() {
        var m = _wpModel(), sv = m && m.well && Array.isArray(m.well.survey) ? m.well.survey : [];
        if (!sv.length || !(sv[sv.length - 1][0] > 0)) return { why: 'The Nodal Analysis model of this well has no survey.' };
        if (sv.every(function (r) { return r.length >= 3; })) return { rows: sv.map(function (r) { return _svRow(+r[0], +r[1], r[2] === null ? null : +r[2]); }) };
        if (sv.every(function (r) { return Math.abs(r[0] - r[1]) <= 0.01; })) return { rows: sv.map(function (r) { return _svRow(+r[0], 0, null); }), vert: true };
        return { why: 'The Nodal Analysis model holds depth pairs (measured and vertical) without inclination and azimuth, so there is no path to take. Enter the stations there or here.' };
    }

    // ── what goes along with the strings (6.6): the survey, and for Casing & Integrity the grades and the packer depth ──
    function _wpRatings(m) { return m && m.integrity && Array.isArray(m.integrity.ratings) ? m.integrity.ratings.filter(function (r) { return !!r; }) : []; }
    function _ratTyped(r) { return r.burst_psi > 0 || r.collapse_psi > 0 || r.tension_lbf > 0; }
    function _sameRows(a, b) { return Array.isArray(a) && a.length === b.length && a.every(function (r, i) { return r.kind === b[i].kind && Math.abs(r.od - b[i].od) <= 0.002 && Math.abs(r.id - b[i].id) <= 0.002; }); }
    function _wpMore(a, x) {
        var S = _S(), F = a.fmt, M = a.M(), m = _wpModel(), D = S.depths(M, null), w = m && m.well || {}, I = m && m.integrity || {}, out = { patch: {}, integ: {}, say: [], ask: [] };
        // survey: one per well there
        var st = M.survey && Array.isArray(M.survey.rows) ? M.survey.rows : [], old = Array.isArray(w.survey) ? w.survey : [], has = old.length && old[old.length - 1][0] > 0, noAz = st.some(function (r) { return !_fin(r.azi_deg) && r.inc_deg > 0.05; });
        var rows = st.map(function (r) { return [r.md_ft, r.inc_deg, _fin(r.azi_deg) ? (r.azi_deg % 360 + 360) % 360 : 0]; }), same = rows.length === old.length && rows.every(function (r, i) { return old[i].length >= 3 && Math.abs(r[0] - old[i][0]) <= 0.01 && Math.abs(r[1] - old[i][1]) <= 0.001 && (r[1] <= 0.05 || Math.abs(r[2] - old[i][2]) <= 0.001); }), end = function (l) { return K().plural(F, l.length, 'station', 'stations') + ' to ' + F.depth(l[l.length - 1][0]); };
        if (rows.length && rows[rows.length - 1][0] > 0) {
            if (same) out.say.push('The survey is the one that is there already.');
            else { out.patch.survey = rows; (has ? out.ask : out.say).push(has ? 'The survey there, ' + end(old) + ', is replaced by the one of this drawing, ' + end(rows) + '.' : 'The survey goes along: ' + end(rows) + '.' + (noAz ? ' Stations without an azimuth go as north.' : '')); }
        } else out.say.push(has ? 'This drawing has no survey: the one there, ' + end(old) + ', stays.' : 'This drawing has no survey: the well counts as vertical there.');
        if (!x.ok) return out;
        // grades: one for each row that is sent, when all its pipe has the same one of the list
        var GR = (G.WTS_wp_integrity || {}).GRADES || {}, rt = _wpRatings(m), keep = rt.length && _sameRows(w.strings, x.patch.strings), R = keep ? rt.map(function (r) { return Object.assign({}, r); }) : [], names = [], left = 0;
        x.patch.strings.forEach(function (q, i) {
            var g = []; M.strings.forEach(function (s) { if ((s.role === 'tubing') !== (q.kind === 'tubing') || s.inject) return; s.rows.forEach(function (r, k) { var z = D.byString[s.id].rows[k], od = _fin(r.od_in) ? r.od_in : s.pipe && s.pipe.od_in, id = _fin(r.id_in) ? r.id_in : s.pipe && s.pipe.id_in; if (!S.kindInfo(r.kind, s.role).pipe || Math.abs(od - q.od) > 0.002 || Math.abs(id - q.id) > 0.002 || !(z.top < q.botMd - 0.01 && z.bot > q.topMd + 0.01)) return; var t = String(r.grade || (s.pipe && s.pipe.grade) || '').toUpperCase().replace(/[\s-]/g, ''); if (g.indexOf(t) === -1) g.push(t); }); });
            var t = g.length === 1 && GR[g[0]] ? g[0] : '', was = R.filter(function (r) { return +r.str === i; })[0]; if (!t) { left++; return; }
            if (was && was.grade && was.grade !== t && _ratTyped(was)) { out.say.push('Row ' + (i + 1) + ' keeps the grade ' + was.grade + ' entered on Casing & Integrity (drawn here: ' + t + ').'); return; }
            if (!was) { was = { str: i, burst_psi: null, collapse_psi: null, source: 'barlow' }; R.push(was); } if (was.grade !== t) { was.grade = t; was.Yp_psi = GR[t]; } names.push(F.sizeName(q.od) + ' ' + t);
        });
        R.sort(function (p, q) { return p.str - q.str; }); if (JSON.stringify(R) !== JSON.stringify(rt)) out.integ.ratings = R.length ? R : null;
        // the packer: one set packer on the tubing that is sent
        var T = G.WTS_schem_take, P = null, pk = I.packer || {}; try { P = T && T.path ? T.path(M, { flow: 'host' }) : null; } catch (e) { P = null; }
        var set = P && P.ok ? P.packers.filter(function (p) { return p.set; }) : [];
        if (set.length === 1) { if (_fin(pk.md) && Math.abs(pk.md - set[0].md) > 0.02) out.ask.push('The packer depth on Casing & Integrity, ' + F.depth(pk.md) + ', is replaced by ' + F.depth(set[0].md) + '.'); if (!(_fin(pk.md) && Math.abs(pk.md - set[0].md) <= 0.02)) out.integ.packer = Object.assign({}, pk, { md: set[0].md }); }
        var go = (names.length ? ['the grades ' + names.join(', ')] : []).concat(set.length === 1 ? ['the packer at ' + F.depth(set[0].md)] : []); if (go.length) out.say.push('For Casing & Integrity go along: ' + go.join('; ') + '.');
        var no = (left ? ['the grade of ' + K().plural(F, left, 'row', 'rows') + ' (none, or more than one, on the drawing)'] : []).concat(set.length === 1 ? [] : [set.length ? 'the packer depth (the drawing has ' + set.length + ' set packers)' : 'a packer depth (none is set on the drawing)'], x.said.some(function (t) { return /^Perforations are not sent/.test(t); }) ? [] : ['the perforations'], ['collapse ratings']); out.say.push('Not sent: ' + no.join('; ') + '. Enter them there.');
        return out;
    }

    // ── the Well Performance buttons (plan D9) ─────────────────────────────────────────────────────────────
    // what would be sent (plan section 19.9): {x, choices, flow}. A string inside the tubing without a sealed hang-off leaves a question, which way the well
    // flows; the answer holds for the schematic it was given for and is not stored
    function _wpExport(a) {
        var S = _S(), M = a.M(), m = _wpModel(), rt = _wpRatings(m), o = { fmt: a.fmt, wp: rt.length ? Object.assign({}, m, { integrity: Object.assign({}, m.integrity, { ratings: [] }) }) : m }, x = S.wp.exportTo(M, o), ch = !x.ok && x.error && Array.isArray(x.error.choices) ? x.error.choices : null, flow = ch && W.wpFlow && W.wpFlow.M === M ? W.wpFlow.flow : null;
        if (flow !== null && ch.some(function (c) { return c.flow === flow; })) { o.flow = flow; x = S.wp.exportTo(M, o); } else flow = null;
        // ratings typed on Casing & Integrity belong to the pipe of their row: the strings go only when each of those rows keeps its pipe. Grades alone came from a drawing or a list and are written again
        if (x.ok && rt.some(_ratTyped) && !_sameRows(m.well.strings, x.patch.strings)) { o.wp = m; x = S.wp.exportTo(M, o); }
        return { x: x, choices: ch, flow: flow, ask: ch && flow === null ? x.error.text : '' };
    }
    function _wpAskHtml(q, first) {
        return '<div role="radiogroup" aria-label="Which way the well flows">' + (first ? '<div class="wsb-hint" style="margin:0 0 6px">' + esc(first) + '</div>' : '') + q.choices.map(function (c) {
            return '<div><label class="wsb-tick"><input type="radio" name="wsb-wpflow" data-act="wpflow" data-v="' + esc(c.flow) + '"' + (q.flow === c.flow ? ' checked' : '') + '><span>' + esc(c.text) + '</span></label></div>';
        }).join('') + '</div>';
    }
    function _wpHtml(a) {
        var S = _S(), F = a.fmt, ui = a.ui, m = _wpModel(), M = a.M(), h, rows = m && m.well && Array.isArray(m.well.strings) ? m.well.strings : [], sv = _wpSurvey(), send = !!(S.FEATURES && S.FEATURES.wpSend);
        h = '<p class="wsb-hint" style="margin-top:0">The schematic and the Nodal Analysis model are two records. Nothing passes between them by itself: these buttons copy once, when you press them.</p><div class="wsb-h">From the Nodal Analysis model</div>';
        if (!m) return h + K().verdict('note', 'The Nodal Analysis model is not loaded.');
        if (rows.length) h += ui.table(['Pipe', 'OD (' + F.lab('lengthSmall', 'in') + ')', 'ID (' + F.lab('lengthSmall', 'in') + ')', 'Top (' + F.lab('length', 'ft') + ')', 'Bottom (' + F.lab('length', 'ft') + ')'], rows.map(function (r) { var n = function (v, c, dd) { return { text: _fin(v) ? F.fmt(F.dv(v, c), dd, dd) : '\u2014', num: true }; }; return [String(r.kind).charAt(0).toUpperCase() + String(r.kind).slice(1), n(r.od, 'lengthSmall', F.metric() ? 1 : 3), n(r.id, 'lengthSmall', F.metric() ? 1 : 3), n(r.topMd, 'length', 2), n(r.botMd, 'length', 2)]; }), { cls: 'wsb-wpt' });
        else h += K().verdict('note', 'It has no strings yet.');
        if (rows.length && M && M.strings.length) h += K().verdict('warn', 'Taking them replaces ' + (M.strings.length === 1 ? 'the string' : 'all ' + F.fmt(M.strings.length, 0, 0) + ' strings') + ' drawn here, tools and lines included. Undo brings them back.');
        h += '<div class="wsb-bar" style="margin-top:8px">' + ui.btn(_asked(a, 'wpin') ? 'Press again to replace what is drawn' : 'Take the strings', 'wpin', { pri: true, disabled: !rows.length }) + ui.btn('Look at its survey', 'svwp', { disabled: !sv.rows }) + '</div>';
        if (sv.why) h += K().verdict('note', sv.why);
        if (!send) return h;
        h += '<div class="wsb-h" style="margin-top:14px">To the Nodal Analysis model</div>';
        var q = M && M.strings.length ? _wpExport(a) : null, x = q ? q.x : { ok: false, error: { text: 'There is nothing to send yet.' } };
        if (q && q.choices) h += _wpAskHtml(q, q.ask || 'Which way does the well flow?');
        if (q && q.ask) return h + '<div class="wsb-bar" style="margin-top:8px">' + ui.btn('Send the strings', 'wpout', { disabled: true }) + '</div>';
        var more = q ? _wpMore(a, x) : null, says = function () { return more.say.map(function (t) { return K().verdict('note', t); }).join('') + more.ask.map(function (t) { return K().verdict('warn', t); }).join(''); };
        if (!x.ok) return h + K().verdict(x.error.code === 'LOCKED' ? 'bad' : 'note', x.error.text) + (more && more.patch.survey ? says() : '') + '<div class="wsb-bar" style="margin-top:8px">' + ui.btn('Send the strings', 'wpout', { disabled: true }) + (more && more.patch.survey ? ui.btn(W.wpSend === M ? 'Press again to send it' : 'Send the survey only', 'wpsv', { pri: W.wpSend === M }) : '') + '</div>';
        h += ui.table(['Pipe', 'OD (' + F.lab('lengthSmall', 'in') + ')', 'ID (' + F.lab('lengthSmall', 'in') + ')', 'Top (' + F.lab('length', 'ft') + ')', 'Bottom (' + F.lab('length', 'ft') + ')'], x.patch.strings.map(function (r) { var n = function (v, c, dd) { return { text: F.fmt(F.dv(v, c), dd, dd), num: true }; }; return [String(r.kind).charAt(0).toUpperCase() + String(r.kind).slice(1), n(r.od, 'lengthSmall', F.metric() ? 1 : 3), n(r.id, 'lengthSmall', F.metric() ? 1 : 3), n(r.topMd, 'length', 2), n(r.botMd, 'length', 2)]; }), { cls: 'wsb-wpt' });
        x.said.forEach(function (t) { h += K().verdict('note', t.replace(/Well Performance model/g, 'Nodal Analysis model')); });
        h += says(); if (rows.length) h += K().verdict('warn', 'Sending replaces the strings of the Nodal Analysis model. Undo in the message brings them back.');
        return h + '<div class="wsb-bar" style="margin-top:8px">' + ui.btn(W.wpSend === M ? 'Press again to send them' : more.patch.survey ? 'Send the strings and the survey' : 'Send the strings', 'wpout', { pri: W.wpSend === M }) + '</div>';
    }
    function M0(a) { return a.M() || {}; }
    function _draws(M) { return !!(M && (M.strings || []).length); }
    function _wpIn(a) {
        var S = _S(), F = a.fmt, r = S.wp.importFrom(a.M() || S.blank(), _wpModel(), { fmt: F });
        if (!r.ok) { a.flash(r.error.text, 'error'); return false; }
        return a.commit(r, 'Take the strings of the Nodal Analysis model');
    }
    function _wpOut(a, only) {      // only: the survey alone, while the strings may not go
        var x = _wpExport(a).x, w, more, was = null, Mm = G.WTS_wp_model;
        if (!x.ok && !only) { a.flash(x.error.text, 'error'); return; }
        if (W.wpSend !== a.M()) { W.wpSend = a.M(); _paint(a); return; }      // the question holds for the schematic it was asked for
        W.wpSend = null; more = _wpMore(a, x);
        try { was = Mm.readRaw(); } catch (e) { was = null; }
        w = Mm.write(only ? more.patch : Object.assign({}, x.patch, more.patch));
        if (w && w.ok && !only && Object.keys(more.integ).length && G.WTS_integrity_page && G.WTS_integrity_page.write) G.WTS_integrity_page.write(more.integ);
        if (w && w.ok) {
            var gone = [].concat(more.patch.survey ? ['the survey'] : [], !only && more.integ.ratings ? ['grades'] : [], !only && more.integ.packer ? ['the packer depth'] : []), said = only ? 'The survey was sent to the Nodal Analysis model.' : K().plural(a.fmt, x.patch.strings.length, 'pipe interval', 'pipe intervals') + (gone.length ? gone.map(function (t, i) { return (i === gone.length - 1 ? ' and ' : ', ') + t; }).join('') : '') + (x.patch.strings.length === 1 && !gone.length ? ' was' : ' were') + ' sent to the Nodal Analysis model.' + (more.patch.survey || (M0(a).survey && M0(a).survey.rows && M0(a).survey.rows.length) || _wpSurvey().rows ? '' : ' It has no survey: the well counts as vertical there.');
            var back = was && (was.status === 'none' || was.status === 'ok') ? function () { var r = was.rec || {}; Mm.write({ strings: r.strings || [], survey: r.survey || [], integrity: r.integrity || null }); } : null;
            a.flash(said, 'ok'); if (back && G.WTS_ui && G.WTS_ui.done) G.WTS_ui.done(said, { undo: back });
        }
        else a.flash('The Nodal Analysis model did not take the strings' + (w && w.code ? ' (' + w.code + ')' : '') + '. It is unchanged.', 'error');
        _paint(a);
    }

    // ── commits of the field edits ─────────────────────────────────────────────────────────────────────────
    function _op(a, r, label) { if (!r.ok) return r.error.text; a.commit(r, label); return 'done'; }
    function _commitCasing(a, sid, f, txt, k) {
        var S = _S(), F = a.fmt, M = a.M(), s = _str(M, sid), p = s ? s.pipe : null, o = { fmt: F, mode: 'fit' }, q, D;
        if (!s) return null;
        if ((f === 'size' || f === 'wt') && txt === 'other') { W.other[k] = 1; return null; }
        if (f === 'name') { q = txt.trim(); if (!q) return 'A string needs a name.'; return q === s.name ? null : _op(a, S.op.updateString(M, sid, { name: q }, o), 'Rename ' + s.name + ' to ' + q); }
        if (f === 'kind') return txt === s.kind ? null : _op(a, S.op.updateString(M, sid, { kind: txt, pipe: Object.assign({}, p, { kind: _pipeKind(txt) }) }, o), 'Change the kind of ' + s.name);
        if (f === 'size') {
            q = /^\d+(\.\d+)?$/.test(txt) && !W.other[k] && !FL().err[k] ? { v: parseFloat(txt) } : _parse(F, 'size', txt);
            if (q.bad) return q.bad;
            if (q.v === null || _same(q.v, p.od_in)) return null;
            delete W.other[k];
            var sp = _L().pipeSpec(q.v, null, _table(p.kind) || 'casing');
            return _op(a, S.op.updateString(M, sid, { pipe: Object.assign({}, p, { od_in: q.v, wt_ppf: sp && _fin(sp.wt_ppf) ? sp.wt_ppf : null, id_in: sp && _fin(sp.id_in) ? sp.id_in : null }) }, o), 'Change the size of ' + s.name + ' to ' + F.sizeName(q.v));
        }
        if (f === 'wt') {
            q = /^\d+(\.\d+)?$/.test(txt) && !W.other[k] && !FL().err[k] && _sizes(_table(p.kind) || 'casing').some(function (x) { return Math.abs(x.od_in - p.od_in) <= 0.002; }) ? { v: parseFloat(txt) } : _parse(F, 'wt', txt);
            if (q.bad) return q.bad;
            if (_same(q.v, p.wt_ppf) || (q.v === null && p.wt_ppf == null)) return null;
            delete W.other[k];
            var t = _fin(q.v) && _fin(p.od_in) ? _L().pipeSpec(p.od_in, q.v, _table(p.kind) || 'casing') : null;
            var rw = S.op.updateString(M, sid, { pipe: Object.assign({}, p, { wt_ppf: q.v, id_in: t && _fin(t.id_in) ? t.id_in : null }) }, o); if (rw.ok && t && _fin(t.like) && _L().likeText) rw.notes = (rw.notes || []).concat({ code: 'LIKE', text: _L().likeText(t, F), ids: [] });
            return _op(a, rw, 'Change the weight of ' + s.name);
        }
        if (f === 'id') { q = _parse(F, 'size', txt); if (q.bad) return q.bad; if (_fin(q.v) && _fin(p.od_in) && q.v >= p.od_in) return 'The ID must be smaller than the OD (' + F.dia(p.od_in) + ').'; if (_same(q.v, p.id_in) || (q.v === null && p.id_in == null)) return null; return _op(a, S.op.updateString(M, sid, { pipe: Object.assign({}, p, { id_in: q.v }) }, o), 'Change the ID of ' + s.name); }
        if (f === 'grade' || f === 'conn') { q = txt.trim(); if (q === (p[f] || '')) return null; var pp = Object.assign({}, p); pp[f] = q; return _op(a, S.op.updateString(M, sid, { pipe: pp }, o), 'Change the ' + (f === 'grade' ? 'grade' : 'connection') + ' of ' + s.name); }
        if (f === 'hole') { q = _parse(F, 'size', txt); if (q.bad) return q.bad; if (_same(q.v, s.hole_in) || (q.v === null && s.hole_in == null)) return null; return _op(a, S.op.updateString(M, sid, { hole_in: q.v }, o), 'Change the hole size of ' + s.name); }
        q = _parse(F, 'depth', txt, f === 'toc' ? null : 'Give a depth.');
        if (q.bad) return q.bad;
        D = S.depths(M, null).byString[sid];
        if (f === 'toc') {
            if (_same(q.v, s.toc_ft) || (q.v === null && s.toc_ft == null)) return null;
            if (_fin(q.v) && s.rows.length && q.v >= D.bot) return 'The cement top must be above the shoe (' + F.depth(D.bot) + ').';
            return _op(a, S.op.updateString(M, sid, { toc_ft: q.v }, o), 'Change the cement top of ' + s.name);
        }
        if (f === 'top') { if (_same(q.v, s.top_ft)) return null; if (s.rows.length && q.v >= D.bot) return 'The top must be above the shoe (' + F.depth(D.bot) + ').'; return _op(a, S.op.updateString(M, sid, { top_ft: q.v }, o), 'Move the top of ' + s.name + ' to ' + F.depth(q.v)); }
        if (f === 'shoe') { if (s.rows.length && _same(q.v, D.bot)) return null; if (q.v <= s.top_ft) return 'The shoe must be below the top (' + F.depth(s.top_ft) + ').'; return _op(a, S.op.setBottom(M, sid, q.v, o), 'Set the shoe of ' + s.name + ' at ' + F.depth(q.v)); }
        return null;
    }
    function _commit(k, txt, el, a) {
        var S = _S(), F = a.fmt, M = a.M() || S.blank(), p = k.split('.'), q, sp, cur, patch = {}, D;
        if (p[0] === 'c') return _commitCasing(a, p[1], p[2], txt, k);
        if (p[0] === 'a') {
            if (!W.add) return null;
            if ((p[1] === 'size' || p[1] === 'wt')) {
                if (txt === 'other') { W.other[k] = 1; return null; }
                q = /^\d+(\.\d+)?$/.test(txt) && !W.other[k] && String(el.tagName).toUpperCase() === 'SELECT' ? { v: parseFloat(txt) } : _parse(F, p[1], txt);
                if (q.bad) return q.bad;
                W.add.t[p[1]] = q.v; if (p[1] === 'size') { W.add.t.wt = null; delete W.other['a.wt']; }
            } else W.add.t[p[1]] = txt;
            if (p[1] === 'ck' || p[1] === 'ik') { W.add.t.wt = p[1] === 'ik' ? null : W.add.t.wt; if (p[1] === 'ik') W.add.t.size = null; }
            delete W.addErr[p[1]]; delete W.addErr.all;
            return null;
        }
        if (p[0] === 'oh') {
            q = _parse(F, p[1] === 'dia' ? 'size' : 'depth', txt, p[1] === 'td' ? 'Give the total depth.' : null);
            if (q.bad) return q.bad;
            cur = M.openHole || {};
            if (p[1] === 'td' ? _same(q.v, cur.td_ft) : (_same(q.v, cur.dia_in) || (q.v === null && cur.dia_in == null))) return null;
            return _op(a, S.op.setOpenHole(M, { dia_in: p[1] === 'dia' ? q.v : cur.dia_in, td_ft: p[1] === 'td' ? q.v : cur.td_ft }), 'Change the open hole');
        }
        if (p[0] === 'ref') {
            if (p[1] === 'offshore') { patch.offshore = !!el.checked; return _op(a, S.op.setRef(M, patch), patch.offshore ? 'Offshore well' : 'Onshore well'); }
            q = p[1] === 'datum' || p[1] === 'name' ? { v: txt.trim() } : _parse(F, p[1] === 'water_ft' ? 'depth' : 'elev', txt);
            if (q.bad) return q.bad;
            if (q.v === M.ref[p[1]] || _same(q.v, M.ref[p[1]])) return null;
            patch[p[1]] = q.v;
            return _op(a, S.op.setRef(M, patch), 'Change the depth reference');
        }
        if (p[0] === 'sf') {
            cur = M.surface ? S.clone(M.surface) : null;
            if (p[1] === 'kind') { if (txt === (cur ? cur.kind : '')) return null; return _op(a, S.op.setSurface(M, txt ? Object.assign({ size: '', rating_psi: null, note: '' }, cur || {}, { kind: txt }) : null), txt ? 'Surface equipment' : 'Remove the surface equipment'); }
            q = p[1] === 'rating_psi' ? _parse(F, 'psi', txt) : { v: txt.trim() };
            if (q.bad) return q.bad;
            if (!cur || cur[p[1]] === q.v || _same(cur[p[1]], q.v)) return null;
            cur[p[1]] = q.v;
            return _op(a, S.op.setSurface(M, cur), 'Change the surface equipment');
        }
        if (p[0] === 'l') {
            sp = LISTS[p[1]].fields(F).filter(function (x) { return x.f === p[3]; })[0]; cur = (M[p[1]] || []).filter(function (x) { return x.id === p[2]; })[0];
            if (!sp || !cur) return null;
            q = _parse(F, sp.ty, txt, sp.need);
            if (q.bad) return sp.label + ': ' + q.bad;
            if (q.v === null && sp.ty === 'text') q.v = '';
            if (q.v === null && sp.ty === 'sel') q.v = '';
            if (q.v === cur[sp.f] || _same(q.v, cur[sp.f]) || (q.v === null && cur[sp.f] == null)) return null;
            patch[sp.f] = q.v;
            return _op(a, S.op['update' + LISTS[p[1]].op](M, p[2], patch), 'Change the ' + sp.label.toLowerCase().replace(/ \(.*/, '') + ' of ' + (cur.name || 'a ' + LISTS[p[1]].one));
        }
        if (p[0] === 'n') { W.neu[p[1]] = W.neu[p[1]] || {}; W.neu[p[1]][p[2]] = txt; if (W.neu[p[1]].err) { delete W.neu[p[1]].err[p[2]]; delete W.neu[p[1]].err.all; if (!Object.keys(W.neu[p[1]].err).length) W.neu[p[1]].err = null; } return null; }
        if (p[0] === 'nl') { W.neu.lines[p[1]] = txt; W.neu.lines.err = null; return null; }
        if (p[0] === 'ln') {
            cur = M.lines.filter(function (x) { return x.id === p[1]; })[0];
            if (!cur) return null;
            sp = _lineNum(cur).filter(function (z) { return z[0] === p[2]; })[0];
            if (sp) {
                q = _parse(F, sp[2], txt); if (q.bad) return _lineBad(p[2], q.bad);
                if (_same(q.v, cur[p[2]]) || (q.v === null && cur[p[2]] == null)) return null;
                patch[p[2]] = q.v; return _op(a, S.op.updateLine(M, p[1], patch), 'Change ' + (cur.name || 'a line'));
            }
            q = p[2] === 'ch' ? _parse(F, 'int', txt, 'Give the number of channels.') : { v: p[2] === 'name' ? txt.trim() : txt };
            if (q.bad) return q.bad;
            if (q.v === cur[p[2]]) return null;
            patch[p[2]] = q.v;
            if (p[2] === 'toRow') { var f = S.find(M, q.v); if (f) patch.sid = f.sid; }
            return _op(a, S.op.updateLine(M, p[1], patch), 'Change ' + (cur.name || 'a line'));
        }
        if (p[0] === 'fp') { if (W.ftext !== txt) W.fcols = {}; W.ftext = txt; return null; }
        if (p[0] === 'svp') { if (W.sp) { if (p[1] === 'text' && W.sp.text !== txt) W.sp.cols = {}; W.sp[p[1]] = txt; } return null; }
        if (p[0] === 'ftr') { K().readPick(W.fcols, k, txt); return null; }
        if (p[0] === 'svr') { if (W.sp) { W.sp.cols = W.sp.cols || {}; K().readPick(W.sp.cols, k, txt); } return null; }
        if (p[0] === 'sv') {
            D = _svDraft(a); cur = D.rows[+p[1]];
            if (!cur) return null;
            var t = txt.trim(), v = t === '' ? null : (p[2] === 'md' ? K().qty(F, t, 'length') : F.num(t.replace(/\u00b0$/, '')));
            if (t !== '' && !_fin(v)) { if (cur.bad[p[2]] !== t) { cur.bad[p[2]] = t; D.dirty = true; } return null; }
            if (cur.bad[p[2]] == null && (v === cur[p[2]] || _same(v, cur[p[2]]))) return null;
            delete cur.bad[p[2]]; cur[p[2]] = v; D.dirty = true; if (D.src !== 'typed') D.src = 'typed';
            return null;
        }
        return null;
    }
    function _typing(k, v, el, a) {
        if (k === 'fp.text') { if (W.ftext !== v) W.fcols = {}; W.ftext = v; _paint(a); }
        else if (k === 'svp.text' && W.sp) { if (W.sp.text !== v) W.sp.cols = {}; W.sp.text = v; _paint(a); }
        else if (/^n\./.test(k)) { var p = k.split('.'); W.neu[p[1]] = W.neu[p[1]] || {}; W.neu[p[1]][p[2]] = v; }
        else if (/^nl\.(name|ch|od_in|id_in|set_psi)$/.test(k)) W.neu.lines[k.slice(3)] = v;
        else if (/^a\./.test(k) && k !== 'a.size' && k !== 'a.wt' && W.add) W.add.t[k.slice(2)] = v;
    }
    function _enter(k, el, a) {
        if (/^n\./.test(k)) _lsAdd(a, k.split('.')[1]);
        else if (/^sv\./.test(k)) {        // Enter goes down the column; past the last row it adds one
            var p = k.split('.'), D = _svDraft(a), i = +p[1] + 1;
            if (i >= D.rows.length) { if (_svBlank(D.rows[D.rows.length - 1])) return; D.rows.push(_svRow(null, null, null)); }
            D.page = Math.floor(i / PAGE); _paint(a); K().focus(W.root, 'sv.' + i + '.' + p[2]);
        }
    }
    var FL0 = null;
    function FL() {
        if (!FL0) FL0 = K().Fields({ commit: _commit, typing: _typing, enter: _enter, repaint: function (a) { _paint(a); } });
        return FL0;
    }

    // ── the dialog "Well data" ─────────────────────────────────────────────────────────────────────────────
    function _secN(a, k) { var M = a.M(); return /^(?:perfs|plugs|forms|marks|lines)$/.test(k) && M && M[k] ? M[k].length : 0; }
    function _secsHtml(a) {
        return SECS.map(function (x) {
            var c = _secN(a, x[0]), on = x[0] === W.sec;
            return '<button type="button" role="tab" class="wsb-tab' + (W.view ? ' wts-tab' : '') + '" data-act="sec" data-v="' + x[0] + '" data-help="well" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '">' + esc(x[1]) + (c ? ' <span class="wsb-cnt">' + a.fmt.fmt(c, 0, 0) + '</span>' : '') + '</button>';
        }).join('');
    }
    function _secHtml(a) {
        var sec = W.sec;
        W.a = a; _sys(a);
        return '<div class="wsb-secb" data-wsb-key="sec:' + sec + '" data-sec="' + sec + '">' + (sec === 'ref' ? _refHtml(a) : (sec === 'casing' ? _casingHtml(a) : (sec === 'lines' ? _linesHtml(a) : (sec === 'survey' ? _svHtml(a) : (sec === 'surface' ? _surfHtml(a) : (sec === 'wp' ? _wpHtml(a) : _listHtml(a, sec))))))) + '</div>';
    }
    // the well as it is now, beside the form of a section (not beside the casing table, which takes the whole width): painted again only when something changed
    function _live(a) {
        var box = W.view ? W.view.parentNode.querySelector('.wsb-wl') : null, M = a.M(), D = G.WTS_schem_draw, w, h, key, r, tv;
        if (!box) return;
        box.style.display = W.sec === 'casing' || !_has(M) ? 'none' : '';
        w = box.clientWidth || 0; h = box.clientHeight || 0;
        if (!(w > 200) || !(h > 150) || !D) return;
        tv = !!M.survey && (W.sec === 'survey' || (M.view && M.view.mode === 'true')) && typeof D.trueView === 'function';
        key = [w, h, W.id || '', tv, a.fmt.metric(), a.fmt.dc()].join();
        if (W.liveM === M && W.liveK === key && box.firstChild) return;
        W.liveM = M; W.liveK = key;
        try { r = D[tv ? 'trueView' : 'svg'](M, a.ctx(), { theme: M.view && M.view.theme === 'paper' ? 'paper' : 'dark', width: w, height: h, sel: W.id ? [W.id] : [], fmt: a.fmt, uid: 'wsbw-', sid: a.sid() }); box.innerHTML = r.svg; } catch (e) { box.innerHTML = ''; }
    }
    function _wellHtml(a) { return '<div class="wsb-p3 wsb-wd"><div class="wsb-seg wsb-secs" role="tablist" aria-label="Well data">' + _secsHtml(a) + '</div>' + _secHtml(a) + '</div>'; }
    // the tab: its list of sections is a list of small tabs of the kit and slides where it is too long, so its buttons stay and only their state is written again
    function _paint(a) {
        if (!W.root) return;
        if (!W.view) { K().morph(W.root, _wellHtml(a)); return; }
        SECS.forEach(function (x) {
            var b = W.tabs.querySelector('[data-v="' + x[0] + '"]'), on = x[0] === W.sec, c = _secN(a, x[0]), h = esc(x[1]) + (c ? ' <span class="wsb-cnt">' + a.fmt.fmt(c, 0, 0) + '</span>' : '');
            if (!b) return;
            b.setAttribute('aria-selected', on ? 'true' : 'false'); b.setAttribute('tabindex', on ? '0' : '-1');
            if (b.__h !== h) { b.innerHTML = h; b.__h = h; }
        });
        K().morph(W.view, _secHtml(a)); W.view.parentNode.setAttribute('data-sec', W.sec); _live(a);
    }
    function _secOf(M, id) {
        var f = M && id ? _S().find(M, id) : null;
        return f ? ({ perf: 'perfs', plug: 'plugs', form: 'forms', mark: 'marks', line: 'lines', string: 'casing' })[f.type] : null;
    }
    function _goSec(a, sec) {
        if (!SECS.some(function (x) { return x[0] === sec; })) return;
        if (sec !== W.sec) { W.rm = null; W.wpSend = null; W.id = null; }
        var was = W.sec;
        W.sec = sec; _paint(a); _secShow();
        if (was !== sec && G.WTS_panes && typeof G.WTS_panes.changed === 'function') G.WTS_panes.changed('schematic_well', sec, was);
    }
    function _secShow() {      // the tab of the open section stands in the strip, which scrolls sideways on a phone
        var t = W.root ? W.root.querySelector('.wsb-secs [aria-selected="true"]') : null, box = W.root ? W.root.querySelector('.wsb-secs') : null;
        if (t && box && box.scrollWidth > box.clientWidth) box.scrollLeft = Math.max(0, (t.offsetParent === box ? t.offsetLeft : t.offsetLeft - box.offsetLeft) - 40);
        if (box && box.__slide) box.__slide();
    }
    function _act(name, el, a) {
        var S = _S(), F = a.fmt, v = _attr(el, 'data-v'), M = a.M() || S.blank(), D, p, r, x;
        if (name !== 'csrm' && name !== 'csdel') W.rm = null;
        if (name !== 'wpout' && name !== 'wpsv') W.wpSend = null;
        if (name !== 'wpin' && name !== 'ftrep') W.sure = null;
        switch (name) {
            case 'sec': _goSec(a, v); return true;
            case 'ckfix': x = S.checks(M, a.ctx(), { fmt: F }).filter(function (c) { return c.key === v; })[0]; if (x) a.commit(S.applyFix(M, x, { fmt: F }), x.fix.label); return true;
            case 'csrm': W.rm = v; W.fit = v; _paint(a); return true;
            case 'csfit': W.fit = v; _paint(a); return true;
            case 'csdel': W.rm = null; x = _str(M, v); if (x) a.commit(S.op.removeString(M, v, { fmt: F }), 'Delete ' + x.name); return true;
            case 'ohdel': a.commit(S.op.setOpenHole(M, null), 'Remove the open hole'); return true;
            case 'addkind': W.addErr = {}; W.other = {}; W.add = W.add && W.add.kind === v ? null : _addNew(a, v); _paint(a); return true;
            case 'addno': W.add = null; W.addErr = {}; _paint(a); return true;
            case 'addgo': _addGo(a); return true;
            case 'startcasing': a.open('start', { path: 'casing' }); return true;
            case 'lsadd': if (_lsAdd(a, v)) K().focus(W.root, 'n.' + v + '.' + LISTS[v].fields(F)[0].f); return true;
            case 'lsdel': p = v.split('.'); x = (M[p[0]] || []).filter(function (q) { return q.id === p[1]; })[0]; if (x) a.commit(S.op['remove' + LISTS[p[0]].op](M, p[1]), 'Delete ' + (x.name || 'a ' + LISTS[p[0]].one)); return true;
            case 'fsplit':
                D = _order('forms', M.forms); x = -1; D.forEach(function (q, i) { if (q.id === v) x = i; });
                if (x < 0) return true;
                p = _fin(D[x].bot_ft) ? D[x].bot_ft : (D[x + 1] ? D[x + 1].top_ft : null);
                if (p === null) { a.flash('Give ' + D[x].name + ' a bottom first: there is no top below it to split against.', 'error'); return true; }
                r = F.fromDisp(Math.round(F.dv((D[x].top_ft + p) / 2, 'length')), 'length');
                a.commit(S.op.addForm(M, { name: D[x].name + ' (2)', top_ft: r, rock: D[x].rock }), 'Split ' + D[x].name + ' at ' + F.depth(r));
                return true;
            case 'ftoggle': W.fopen = !W.fopen; _paint(a); if (W.fopen) K().focus(W.root, 'fp.text'); return true;
            case 'ftadd': _topsGo(a, false); return true;
            case 'ftrep': if (_sure(a, 'ftrep', _paint)) _topsGo(a, true); return true;
            case 'lnadd': _lineAdd(a); return true;
            case 'lndel': a.commit(S.op.removeLine(M, v), 'Delete a line'); return true;
            case 'wpin': if (!_draws(a.M()) || _sure(a, 'wpin', _paint)) _wpIn(a); return true;
            case 'wpout': _wpOut(a); return true;
            case 'wpsv': _wpOut(a, true); return true;
            case 'wpflow': W.wpFlow = { M: a.M(), flow: v }; _paint(a); return true;
            case 'svwp':
                x = _wpSurvey(); W.sec = 'survey';
                if (x.why) { _paint(a); a.flash(x.why, 'info'); return true; }
                p = _svHold(); W.sv = null; D = _svDraft(a); D.rows = x.rows; D.dirty = true; D.src = 'wellperf'; D.page = 0; D.tvd = null; W.sp = null; _paint(a);
                a.flash(K().plural(F, x.rows.length, 'station', 'stations') + ' taken from the Nodal Analysis model' + (x.vert ? ' (a vertical well)' : '') + '. Press \u201cUse this survey\u201d to put them in the schematic.' + (p ? ' The rows typed before are kept: \u201cBring back the rows typed before\u201d.' : ''), 'ok');
                return true;
            case 'svpaste': W.sp = W.sp ? null : { text: '', unit: 'auto', dc: 'auto' }; _paint(a); if (W.sp) K().focus(W.root, 'svp.text'); return true;
            case 'svclip': K().readClip(function (t) { if (W.sp) { W.sp.text = t; W.sp.cols = {}; _paint(a); } }, function () { a.flash('The browser does not let this page read the clipboard. Tap the box and paste there.', 'info'); K().focus(W.root, 'svp.text'); }); return true;
            case 'svput': _svPut(a, false); return true;
            case 'svapp': _svPut(a, true); return true;
            case 'svadd': D = _svDraft(a); D.rows.push(_svRow(null, null, null)); D.page = Math.floor((D.rows.length - 1) / PAGE); _paint(a); K().focus(W.root, 'sv.' + (D.rows.length - 1) + '.md'); return true;
            case 'svins': D = _svDraft(a); D.rows.splice(+v, 0, _svRow(null, null, null)); D.dirty = true; D.tvd = null; _paint(a); K().focus(W.root, 'sv.' + v + '.md'); return true;
            case 'svdel': D = _svDraft(a); D.rows.splice(+v, 1); if (!D.rows.length) D.rows.push(_svRow(null, null, null)); D.dirty = true; D.tvd = null; _paint(a); return true;
            case 'svpg': _svDraft(a).page = Math.max(0, +v); _paint(a); return true;
            case 'svundo': _svHold(); W.sv = null; _paint(a); return true;
            case 'svback': _svBack(); W.sp = null; _paint(a); a.flash('The rows typed before are back in the table.', 'ok'); return true;
            case 'svclear':
                p = _svHold(); W.sv = null;
                if (M.survey) a.commit(S.op.setSurvey(M, null), 'Clear the survey'); else { _paint(a); a.flash(p ? 'The table is empty. \u201cBring back the rows typed before\u201d undoes that.' : 'The table is empty.', 'info'); }
                return true;
            case 'svgo':
                D = _svDraft(a); x = checkSurvey(D.rows, F);
                if (!x.rows || !x.rows.length) return true;
                r = S.op.setSurvey(M, { rows: x.rows.map(function (q) { return { md_ft: q.md_ft, inc_deg: q.inc_deg, azi_deg: q.azi_deg }; }), source: D.src });
                if (!r.ok) { a.flash(r.error.text, 'error'); return true; }
                W.sv = null; p = W.svPrev; W.svPrev = [];          // what is used is in the schematic: Undo is the way back from here
                if (!a.commit(r, 'Survey of ' + K().plural(F, x.rows.length, 'station', 'stations'))) { W.sv = D; W.svPrev = p; _paint(a); }
                return true;
        }
        return false;
    }
    // several lines pasted into a cell of the survey table go to the reader
    function _bindWell(root, a) {
        K().css(); _css(); W.root = root; W.a = a;
        FL().bind(root, a);
        root.addEventListener('paste', function (ev) {
            var t = ev && ev.target, k = _attr(t, 'data-k') || '', cd = ev.clipboardData || G.clipboardData, text = '';
            if (!/^sv\./.test(k)) return;
            try { text = cd ? String(cd.getData('text/plain') || cd.getData('text') || '') : ''; } catch (e) { text = ''; }
            if (!/[\t\n]/.test(text.trim())) return;
            ev.preventDefault();
            W.sp = { text: text, unit: 'auto', dc: 'auto' }; _paint(a);
        });
        root.addEventListener('focusin', function (ev) {
            var g = ev && ev.target && typeof ev.target.closest === 'function' ? ev.target.closest('[data-cs]') : null, id = _attr(g, 'data-cs'), n;
            if (!id || id === W.fit) return;
            W.fit = id; n = root.querySelector('.wsb-cg-n'); if (n) n.innerHTML = _fitLine(a, a.M() || _S().blank());
        });
        root.addEventListener('keydown', function (ev) {
            var t = ev && ev.target;
            if (!t || _attr(t, 'role') !== 'tab' || !/^Arrow(Left|Right)$/.test(ev.key)) return;
            var i = -1; SECS.forEach(function (x, j) { if (x[0] === W.sec) i = j; });
            i = (i + (ev.key === 'ArrowRight' ? 1 : SECS.length - 1)) % SECS.length;
            ev.preventDefault(); ev.stopPropagation(); _goSec(a, SECS[i][0]);
            t = root.querySelector('.wsb-secs [aria-selected="true"]'); if (t) t.focus();
        });
    }
    var CSS = [
        '#wsb_root .wsb-pop .wsb-ext-b{display:flex;flex-direction:column;gap:4px}',
        '#wsb_root .wsb-secs.wsb-seg{display:flex;flex-wrap:wrap;margin-bottom:12px}#wsb_root .wsb-secs.wts-tabs{margin:0 0 8px}#wsb_root .wsb-cnt{font-size:10.5px;margin-left:2px}#wsb_root .wsb-secs .wsb-tab .wsb-cnt{color:inherit}',
        '#wsb_root .wsb-full{grid-column:1/-1}#wsb_root .wsb-ro{min-height:30px;display:flex;align-items:center;font-variant-numeric:tabular-nums;color:var(--text2);white-space:nowrap}',
        // the casing table: a heading row and one line of 36 px per string; on a tablet two lines per string with their labels, on a phone four
        '#wsb_root .wsb-cgs{border:1px solid var(--border);border-radius:8px;background:var(--bg2);overflow:hidden}#wsb_root :is(.wsb-cgh,.wsb-cg){display:grid;grid-template-columns:minmax(0,1.82fr) minmax(0,1.5fr) minmax(0,1.12fr) minmax(0,1.08fr) minmax(94px,1.12fr) minmax(0,.75fr) minmax(0,.62fr) minmax(72px,.88fr) minmax(72px,.92fr) minmax(0,.83fr) minmax(72px,.97fr) 60px 26px;gap:0 4px;align-items:center;padding:3px 6px}' +
            '#wsb_root .wsb-cgh{font-size:11px;font-weight:600;color:var(--text2);background:var(--bg3);padding-top:5px;padding-bottom:5px}#wsb_root .wsb-cgh span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-left:2px}#wsb_root .wsb-cg{border-top:1px solid var(--border)}#wsb_root .wsb-cg-on{background:var(--bg4)}#wsb_root .wsb-cg .wsb-f-l{display:none}#wsb_root .wsb-cg .wsb-ci{height:29px;min-height:29px;padding:3px 5px}#wsb_root .wsb-cg .wsb-ro{min-height:29px;font-size:12px}',
        '#wsb_root .wsb-cg-f{font:inherit;font-size:12px;font-variant-numeric:tabular-nums;background:none;border:0;padding:4px 2px;min-height:26px;text-align:left;cursor:pointer;white-space:nowrap}#wsb_root .wsb-cg-f:focus-visible{outline:2px solid var(--focus)}#wsb_root .wsb-cg .wsb-cg-x{padding:5px 0;text-align:center}#wsb_root .wsb-cg>.wsb-v{margin:2px 4px 3px}#wsb_root .wsb-cg>.wsb-v .wsb-btn{margin-left:8px;padding:3px 10px}',
        '#wsb_root .wsb-ed:is([data-form="m"],[data-form="s"]) .wsb-cgh{display:none}#wsb_root .wsb-ed:is([data-form="m"],[data-form="s"]) .wsb-cg{grid-template-columns:repeat(8,minmax(0,1fr));gap:4px 6px;padding:6px 8px;align-items:end}#wsb_root .wsb-ed:is([data-form="m"],[data-form="s"]) .wsb-cg .wsb-f-l{display:block;margin-bottom:2px}#wsb_root .wsb-ed:is([data-form="m"],[data-form="s"]) .wsb-cg .wsb-w2{grid-column:span 2}#wsb_root .wsb-ed.wsb-nar[data-form="m"] .wsb-cg{grid-template-columns:repeat(6,minmax(0,1fr))}#wsb_root .wsb-ed[data-form="s"] .wsb-cg{grid-template-columns:repeat(4,minmax(0,1fr))}#wsb_root .wsb-ed:is([data-form="m"],[data-form="s"]) .wsb-cg .wsb-cg-x{grid-column:-2/-1}',
        '#wsb_root .wsb-cg-n{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:12px;color:var(--text2);line-height:1.4;padding:6px 2px 0;min-height:17px}#wsb_root .wsb-cg-n b{color:var(--text)}#wsb_root .wsb-cg-b{display:flex;gap:4px;align-items:center;justify-content:flex-end}',
        '#wsb_root .wsb-oh{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin-top:9px;min-height:30px}#wsb_root .wsb-oh .wsb-lf{display:flex;align-items:center;gap:6px}#wsb_root .wsb-oh .wsb-f-l{margin:0}#wsb_root .wsb-oh .wsb-ci{width:92px;height:28px;min-height:28px}#wsb_root .wsb-p3 .wsb-adds{margin:8px 0 0;gap:6px}#wsb_root .wsb-adds .wsb-btn{padding:5px 9px}',
        // an interval, a plug, a depth on one line, a control line on two
        '#wsb_root .wsb-secb{--n:7}#wsb_root .wsb-secb[data-sec="plugs"]{--n:6}#wsb_root .wsb-secb[data-sec="forms"]{--n:6}#wsb_root .wsb-secb[data-sec="marks"]{--n:4}#wsb_root .wsb-secb[data-sec="lines"]{--n:6}#wsb_root .wsb-ed:not([data-form="s"]) .wsb-secb:is([data-sec="perfs"],[data-sec="plugs"],[data-sec="forms"],[data-sec="marks"],[data-sec="lines"]) .wsb-fg{grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:4px 6px;align-items:end}#wsb_root .wsb-ed:not([data-form="s"]) .wsb-secb[data-sec="forms"] .wsb-lg .wsb-fg{grid-template-columns:minmax(0,.7fr) minmax(0,.7fr) minmax(0,1fr) minmax(0,.95fr) minmax(0,.72fr) minmax(0,.72fr)}#wsb_root .wsb-ed:is(.wsb-nar,[data-form="s"]) .wsb-secb.wsb-secb:is([data-sec="perfs"],[data-sec="plugs"],[data-sec="forms"],[data-sec="marks"],[data-sec="lines"]) .wsb-lg .wsb-fg,#wsb_root .wsb-ed:is(.wsb-nar,[data-form="s"]) .wsb-secb.wsb-secb:is([data-sec="perfs"],[data-sec="plugs"],[data-sec="forms"],[data-sec="marks"],[data-sec="lines"]) .wsb-fg{grid-template-columns:repeat(4,minmax(0,1fr));gap:4px 6px}#wsb_root .wsb-ed[data-form="s"] .wsb-secb .wsb-lg{grid-template-columns:minmax(0,1fr)}#wsb_root .wsb-secb .wsb-lg{padding:5px 8px 7px;gap:3px 6px;grid-template-columns:22px minmax(0,1fr) auto}#wsb_root .wsb-secb .wsb-lg .wsb-f-l,#wsb_root .wsb-secb .wsb-addf .wsb-f-l{white-space:normal;margin-bottom:2px;line-height:1.2}#wsb_root .wsb-secb :is(.wsb-lg,.wsb-addf) .wsb-ci{height:28px;min-height:28px;padding:3px 6px}#wsb_root .wsb-secb .wsb-lg .wsb-btn{padding:6px 8px}#wsb_root .wsb-secb>.wsb-addf{padding:7px 10px;margin-top:6px}#wsb_root .wsb-secb>.wsb-addf .wsb-foot{margin-top:4px;padding:0}',
        // a section beside the drawing; the form has its own scroll box, so the page never scrolls (a phone has one column and does)
        '#wsb_root .wsb-wsp{display:grid;grid-template-columns:minmax(0,640px) minmax(0,1fr);gap:12px;align-items:start}#wsb_root .wsb-wsp[data-sec="survey"]{grid-template-columns:minmax(0,740px) minmax(0,1fr)}#wsb_root .wsb-wsp[data-sec="casing"],#wsb_root .wsb-none .wsb-wsp,#wsb_root .wsb-ed:is([data-form="m"],[data-form="s"]) .wsb-wsp{grid-template-columns:minmax(0,1fr)}#wsb_root .wsb-wdb{min-width:0;max-height:calc(var(--wsb-h,100000px) - 38px);overflow:auto;overscroll-behavior:contain}#wsb_root .wsb-ed[data-form="s"] .wsb-wdb{max-height:none}' +
            '#wsb_root .wsb-wl{height:calc(var(--wsb-h,300px) - 40px);border:1px solid var(--border);border-radius:8px;overflow:hidden;background:#0d1117;box-sizing:border-box}#wsb_root .wsb-wl svg{display:block;margin:0 auto}#wsb_root .wsb-ed:is([data-form="m"],[data-form="s"]) .wsb-wl{display:none}',
        '#wsb_root .wsb-lg{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:6px 8px;align-items:end;padding:8px;border:1px solid var(--border);border-radius:8px;background:var(--bg3);margin-bottom:6px}#wsb_root .wsb-lg-n{font-weight:700;font-size:12px;color:var(--text2);align-self:center}',
        '#wsb_root .wsb-addf{border:1px dashed var(--border-light);border-radius:8px;padding:10px;margin-top:8px}#wsb_root .wsb-addf>.wsb-h{margin-bottom:6px}#wsb_root .wsb-addf .wsb-foot{border-top:0;padding-top:0}',
        '#wsb_root .wsb-probs{margin-top:14px;padding-top:10px;border-top:1px solid var(--border)}#wsb_root .wsb-prob{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}',
        '#wsb_root .wsb-ed:not([data-form="s"]) .wsb-view .wsb-svb{max-height:max(190px,calc(var(--wsb-h,600px) - 236px));overflow:auto;border:1px solid var(--border);border-radius:6px}#wsb_root .wsb-svb th{position:sticky;top:0;z-index:2;height:18px;padding-top:5px;padding-bottom:5px}#wsb_root .wsb-secb[data-sec="survey"]>.wsb-tiles{display:flex;flex-wrap:wrap;gap:2px 16px}#wsb_root .wsb-secb[data-sec="survey"]>.wsb-tiles .wsb-tile{display:inline-flex;align-items:baseline;gap:5px;background:none;border:0;padding:0}#wsb_root .wsb-secb[data-sec="survey"]>.wsb-tiles b{font-size:12.5px;margin:0}#wsb_root .wsb-secb[data-sec="survey"]>.wsb-foot{margin-top:7px;padding-top:7px}',
        '#wsb_root .wsb-svt{min-width:600px}#wsb_root .wsb-svt td:first-child{width:30px}#wsb_root .wsb-svt :is(td,th){padding-left:6px;padding-right:6px}#wsb_root .wsb-svbad td:first-child{color:var(--red);font-weight:700}#wsb_root .wsb-svt .wsb-exp{min-width:25px;padding:0 5px}#wsb_root .wsb-svt td.wsb-ed1 .wsb-ci{min-width:70px;height:26px;min-height:26px;padding:2px 6px}#wsb_root .wsb-svt td{height:24px;padding-top:2px;padding-bottom:2px}',
        '#wsb_root .wsb-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}#wsb_root .wsb-card2{display:flex;flex-direction:column;gap:6px;align-items:stretch;text-align:left;font:inherit;color:var(--text);background:var(--bg3);border:1px solid var(--border);border-radius:10px;padding:10px;cursor:pointer;min-width:0}',
        '#wsb_root .wsb-card2:hover{border-color:var(--border-light)}#wsb_root .wsb-card2[aria-pressed="true"]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}#wsb_root .wsb-card2[aria-disabled="true"]{cursor:default;opacity:.6}#wsb_root .wsb-card2:focus-visible{outline:2px solid var(--focus);outline-offset:1px}',
        '#wsb_root .wsb-card2 b{font-size:13px}#wsb_root .wsb-card2 span{font-size:12px;color:var(--text2);line-height:1.4}#wsb_root .wsb-sk{display:flex;justify-content:center;border-radius:6px;overflow:hidden;background:#0d1117}#wsb_root .wsb-sk svg{display:block;max-width:100%;height:auto}',
        '#wsb_root .wsb-two{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:14px;align-items:start}#wsb_root .wsb-ed[data-form="m"] .wsb-two{grid-template-columns:minmax(0,1fr) 240px}#wsb_root .wsb-prev{position:sticky;top:0}#wsb_root .wsb-tls b{color:var(--text)}#wsb_root .wsb-step{font-size:12.5px;font-weight:700;margin:9px 0 5px}#wsb_root .wsb-step:first-child{margin-top:0}',
        // the start form: eight layouts as small cards, the completions as a list, the last line always in sight
        '#wsb_root .wsb-lay{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}#wsb_root .wsb-lay .wsb-card2{padding:5px 7px 6px;gap:4px;border-radius:7px}#wsb_root .wsb-lay .wsb-sk svg{height:86px;width:auto}#wsb_root .wsb-lay .wsb-sk text{display:none}#wsb_root .wsb-lay b{font-size:12px;text-align:center}#wsb_root .wsb-tls{margin:5px 0 0;min-height:1.4em}#wsb_root .wsb-dlg .wsb-p3>.wsb-bar{margin-bottom:4px}' +
            '#wsb_root .wsb-tl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 8px;margin-top:9px}#wsb_root .wsb-tli{display:block;font:inherit;text-align:left;color:var(--text);background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:5px 9px;min-width:0;cursor:pointer}#wsb_root .wsb-tli:hover{border-color:var(--border-light)}#wsb_root .wsb-tli[aria-pressed="true"]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}#wsb_root .wsb-tli[aria-disabled="true"]{cursor:default}#wsb_root .wsb-tli[aria-disabled="true"] b{color:var(--text2)}#wsb_root .wsb-tli:focus-visible{outline:2px solid var(--focus);outline-offset:1px}#wsb_root .wsb-tli>*{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#wsb_root .wsb-tli b{font-size:12.5px}#wsb_root .wsb-tli span{font-size:11.5px;color:var(--text2);line-height:1.35}#wsb_root .wsb-tli span.wsb-v-warn{color:var(--yellow)}' +
            '#wsb_root .wsb-ed.wsb-nar .wsb-lay{grid-template-columns:repeat(2,minmax(0,1fr))}#wsb_root .wsb-ed.wsb-nar .wsb-tl{grid-template-columns:minmax(0,1fr)}@media (max-height:760px){#wsb_root .wsb-lay .wsb-sk svg{height:72px}}#wsb_root .wsb-foot-s{position:sticky;bottom:-9px;z-index:2;background:var(--bg2);margin:8px -10px -8px;padding:8px 10px}#wsb_root .wsb-ed[data-form="s"] .wsb-foot-s{bottom:34px}',
        '#wsb_root .wsb-cg input::-webkit-calendar-picker-indicator{width:0;margin:0;padding:0}@media (pointer:coarse){#wsb_root .wsb-ed:not([data-form="s"]) .wsb-wdb{max-height:calc(var(--wsb-h,100000px) - 50px)}#wsb_root .wsb-wl{height:calc(var(--wsb-h,300px) - 52px)}#wsb_root .wsb-ed:is([data-form="xl"],[data-form="l"]) .wsb-wsp:not([data-sec="casing"]){grid-template-columns:minmax(0,740px) minmax(0,1fr)}#wsb_root .wsb-cg .wsb-ci,#wsb_root .wsb-oh .wsb-ci,#wsb_root .wsb-svt td.wsb-ed1 .wsb-ci{height:36px;min-height:36px;padding-left:4px;padding-right:4px}#wsb_root .wsb-cg .wsb-ro,#wsb_root .wsb-cg-f,#wsb_root .wsb-tli{min-height:36px}}',
        '@media (max-width:480px){#wsb_root .wsb-wpt :is(td,th){padding-left:5px;padding-right:5px}#wsb_root .wsb-wpt th{white-space:normal;letter-spacing:0}}',      // a phone: the depths of the last column are whole
        // a phone: sizes such as 13-3/8" are whole beside the arrow of their list; the narrowest one has three fields in a line, and depths in metres are whole
        '#wsb_root .wsb-ed[data-form="s"] .wsb-cg select.wsb-ci{padding-left:2px;padding-right:0}@media (max-width:340px){#wsb_root .wsb-ed[data-form="s"] .wsb-cg{grid-template-columns:repeat(6,minmax(0,1fr))}#wsb_root .wsb-ed[data-form="s"] .wsb-cg>*{grid-column:span 2}#wsb_root .wsb-ed[data-form="s"] .wsb-cg>:nth-child(-n+2){grid-column:span 3}#wsb_root .wsb-ed[data-form="s"] .wsb-cg>:nth-child(12){grid-column:span 4}#wsb_root .wsb-ed[data-form="s"] .wsb-cg>:nth-child(13){grid-column:5/-1}#wsb_root .wsb-ed[data-form="s"] .wsb-cg>.wsb-full{grid-column:1/-1}#wsb_root .wsb-ed[data-form="s"] .wsb-secb.wsb-secb.wsb-secb:is([data-sec="perfs"],[data-sec="plugs"],[data-sec="forms"],[data-sec="marks"],[data-sec="lines"]) .wsb-fg.wsb-fg{grid-template-columns:repeat(3,minmax(0,1fr))}}',
        '@media (max-width:760px){#wsb_root .wsb-secs.wsb-seg{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}#wsb_root .wsb-secs .wsb-tab{flex:0 0 auto;white-space:nowrap;min-height:40px}#wsb_root .wsb-lay{grid-template-columns:repeat(2,minmax(0,1fr))}#wsb_root .wsb-tl{grid-template-columns:minmax(0,1fr)}#wsb_root .wsb-lg{grid-template-columns:minmax(0,1fr)}#wsb_root .wsb-ro{min-height:40px}' +
            '#wsb_root .wsb-two{grid-template-columns:minmax(0,1fr)}#wsb_root .wsb-prev{position:static}#wsb_root .wsb-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}'
    ].join('\n');
    function _css() {
        var d = (typeof document !== 'undefined') ? document : null;
        if (!d || typeof d.createElement !== 'function' || d.getElementById('wsb_p3w_css')) return;
        var s = d.createElement('style'); s.id = 'wsb_p3w_css'; s.textContent = CSS;
        (d.head || d.documentElement || d.body).appendChild(s);
    }

    // ── the start wizards ──────────────────────────────────────────────────────────────────────────────────
    var A = { path: '', root: null, lay: 'land3', d: {}, tub: 'natflow', size: null, wt: null, bot: '', tpl: '', step: 1, text: '', cols: {}, okay: '', fresh: true, err: {}, sk: {} };
    var PATHS = [['casing', 'From the casing', 'Pick a casing layout, set the shoe depths, then choose the string inside.'], ['string', 'From the string', 'Tubing size, weight and depth, then a finished completion or bare pipe.'], ['test', 'From a test string', 'A work string with the test tools in place.'],
                 ['describe', 'Describe it', 'Type or paste the well line by line in plain words and watch it take shape.'], ['wp', 'From Nodal Analysis', 'Take the strings of the Nodal Analysis model of this well.'], ['examples', 'Example wells', 'Finished wells to look at or to change into yours.']];
    function _thumb(key, M, w, h) {
        var D = G.WTS_schem_draw, r;
        try { r = D.svg(M, {}, { compact: true, theme: 'dark', scale: 'fit', width: w, height: h, labels: 'off', rock: false, numbers: false, marks: false, tvd: false, sel: [], fmt: G.WTS_schem_fmt, uid: 'wst' + key + '-', aria: '' }); } catch (e) { return ''; }
        return '<div class="wsb-sk" aria-hidden="true">' + r.svg + '</div>';
    }
    function _layDepths(F, key) {          // the depths of a layout: what was typed, else its default in the display system
        var L = _L().LAYOUTS[key], t = A.d[key] = A.d[key] || {}, v = {}, err = {};
        L.inputs.forEach(function (q) {
            var txt = t[q.k] != null ? t[q.k] : K().short(F, F.metric() ? q.m / 0.3048 : q.ft, 'length'), p = _parse(F, 'depth', txt, 'Give the depth.');
            if (p.bad) err[q.k] = q.label + ': ' + p.bad; else v[q.k] = p.v;
            v['_' + q.k] = txt;
        });
        return { v: v, err: err };
    }
    function _baseCasing(a) {              // the well with the layout: {ok, M, sel, notes} | {ok:false}
        var S = _S(), F = a.fmt, d = _layDepths(F, A.lay), o = { metric: F.metric(), fmt: F };
        if (Object.keys(d.err).length) return { ok: false, error: { text: Object.keys(d.err).map(function (k) { return d.err[k]; }).join(' ') } };
        _L().LAYOUTS[A.lay].inputs.forEach(function (q) { o[q.k] = d.v[q.k]; });
        return S.op.applyLayout(a.M() || S.blank(), A.lay, o);
    }
    function _strDefaults(a, M, work) {    // a first size: the largest listed 3-1/2" or 2-7/8" of the table that passes the drift
        var type = work ? 'drillpipe' : 'tubing', want = [3.5, 2.875, 2.375], list = _sizes(type), D = M ? _S().depths(M, null) : null, lim = null;
        if (_fin(A.size)) return;
        if (M && _fin(D.deepestShoe)) { var ar = _around(M, null, 0, D.deepestShoe, 0); lim = ar ? ar.lim : null; }
        want.some(function (od) { var e = list.filter(function (x) { return Math.abs(x.od_in - od) <= 0.002; })[0]; if (!e || (lim !== null && od >= lim)) return false; A.size = e.od_in; A.wt = e.weights[Math.floor((e.weights.length - 1) / 2)]; return true; });
    }
    function _defBot(a, M) { var F = a.fmt, D = M ? _S().depths(M, null) : null; return D && _fin(D.deepestShoe) ? _rnd(F, D.deepestShoe * 0.94) : F.cellText(F.metric() ? 3000 / 0.3048 : 9800, 'length'); }
    // add an inner string with a template (or bare pipe) to a well
    function _withString(a, M, tpl, work) {
        var S = _S(), F = a.fmt, L = _L(), b = _parse(F, 'depth', A.bot === '' ? _defBot(a, M) : A.bot, 'Give the depth of the string bottom.'), r, sp, T = tpl ? L.TEMPLATES[tpl] : null, sid, notes = [];
        if (b.bad) return { ok: false, error: { text: 'String bottom: ' + b.bad } };
        if (!_fin(A.size)) return { ok: false, error: { text: 'Pick the size of the string.' } };
        sp = _fin(A.wt) ? L.pipeSpec(A.size, A.wt, work ? 'drillpipe' : 'tubing') : null;
        var pk = T && T.pipe && T.pipe !== 'dp' ? T.pipe : (work ? 'dp' : 'tubing');
        var pipe = { kind: pk, od_in: A.size, wt_ppf: _fin(A.wt) ? A.wt : null, id_in: sp && _fin(sp.id_in) ? sp.id_in : null };
        r = S.op.addString(M, { role: 'tubing', kind: T ? T.kind : (work ? 'work' : 'tubing'), pipe: pipe, bot_ft: b.v }, { fmt: F });
        if (!r.ok || !T) return r;
        sid = r.sel[0];
        r = S.op.applyTemplate(r.M, sid, tpl, { bottom_ft: b.v, metric: F.metric(), fmt: F });
        if (!r.ok) return r;
        notes = r.notes; M = r.M;
        if (T.pair === 'dualshort') {      // the short string of a dual completion lands in the dual packer
            var s = _str(M, sid), i = -1, d = S.depths(M, null).byString[sid], q;
            s.rows.forEach(function (x, j) { if (x.kind === 'dualpkr') i = j; });
            if (i >= 0) {
                q = d.rows[i].top + _entry('latch').len_ft;
                r = S.op.addString(M, { role: 'tubing', kind: 'short', pipe: pipe, bot_ft: q }, { fmt: F }); if (!r.ok) return r;
                r = S.op.applyTemplate(r.M, r.sel[0], 'dualshort', { bottom_ft: q, metric: F.metric(), fmt: F }); if (!r.ok) return r;
                M = r.M;
            }
        }
        return { ok: true, M: M, sel: [sid], notes: notes.filter(function (n) { return n.code !== 'NOMINAL_LEN'; }) };
    }
    // the finished completions as a plain list: name and one line; the whole text of the picked one under it
    function _tplCards(a, M, cur, work, act) {
        var F = a.fmt, L = _L(), keys = L.templateKeys().filter(function (k) { var nd = L.TEMPLATES[k].needs || {}; return (L.TEMPLATES[k].kind === 'work') === !!work && k !== 'dualshort' && nd.inTubing !== true; }), b = _parse(F, 'depth', A.bot === '' ? _defBot(a, M) : A.bot, '-'), said = '', nm = '';
        var h = '<div class="wsb-tl" role="group" aria-label="' + (work ? 'Test string' : 'Completion') + '">' + [['', 'Bare pipe', 'One run of pipe to the depth; add the tools yourself.']].concat(keys.map(function (k) { return [k, L.TEMPLATES[k].name, L.TEMPLATES[k].desc]; })).map(function (x) {
            var f = x[0] ? L.fits(x[0], M || _S().blank(), { od_in: A.size, bottom_ft: _fin(b.v) ? b.v : undefined, metric: F.metric() }) : { ok: true };
            if (cur === x[0]) { said = x[2]; nm = x[1]; }
            return '<button type="button" class="wsb-tli" data-act="' + act + '" data-v="' + x[0] + '" aria-pressed="' + (cur === x[0]) + '" title="' + esc(f.ok ? x[2] : f.text) + '"' + (f.ok ? '' : ' aria-disabled="true"') + '><b>' + esc(x[1]) + '</b><span' + (f.ok ? '' : ' class="wsb-v-warn"') + '>' + esc(f.ok ? x[2] : f.text) + '</span></button>';
        }).join('') + '</div>';
        return h + '<p class="wsb-hint wsb-tls"><b>' + esc(nm) + '</b>: ' + esc(said) + '</p>';
    }
    function _sizeRow(a, M, work) {
        var F = a.fmt, type = work ? 'drillpipe' : 'tubing';
        return '<div class="wsb-fg">' + _sizeCtl(F, 's.size', type, A.size, 'the string') + _wtCtl(F, 's.wt', type, A.size, A.wt, 'the string') + _ctl(F, 's.bot', { label: 'String bottom', ty: 'depth', raw: true }, A.bot === '' ? _defBot(a, M) : A.bot, '') + '</div>';
    }
    function _inner(M) { return ((M && M.strings) || []).filter(function (s) { return s.role === 'tubing' && !s.in; }); }
    function _startRes(a) {
        var S = _S(), M = a.M() || S.blank(), r, w;
        if (A.path === 'casing') {
            r = _baseCasing(a);
            if (!r.ok || A.tub === 'none' || _inner(r.M).length) return r;
            w = _withString(a, r.M, A.tub === 'bare' ? '' : A.tub, false);
            return w.ok ? { ok: true, M: w.M, sel: w.sel, notes: r.notes.concat(w.notes) } : w;
        }
        return _withString(a, M, A.tpl, A.path === 'test');
    }
    function _startHtml(a) {
        W.a = a; _sys(a);
        var S = _S(), F = a.fmt, ui = a.ui, M = a.M(), h = '<div class="wsb-p3">', r, L = _L();
        if (!A.path) return h + '<div class="wsb-cards">' + PATHS.map(function (p) { return '<button type="button" class="wsb-card2" data-act="path" data-v="' + p[0] + '"><b>' + esc(p[1]) + '</b><span>' + esc(p[2]) + '</span></button>'; }).join('') + '</div></div>';
        h += '<div class="wsb-bar">' + ui.btn('\u2190 Other ways to start', 'path', { v: '' }) + '<div class="wsb-h">' + esc(PATHS.filter(function (p) { return p[0] === A.path; })[0][1]) + '</div>' +
            (A.path === 'casing' && !_inner(M).length ? '<span class="wsb-sub">' + (A.step === 2 ? 'Step 2 of 2: the string' : 'Step 1 of 2: the casing') + '</span>' : '') + '</div>';
        if (A.path === 'examples') return h + '<div class="wsb-cards">' + Object.keys(L.SAMPLES).map(function (k) { var s = L.SAMPLES[k], id = 'x' + k; if (!A.sk[id]) { var m = s.build(); A.sk[id] = m ? _thumb(id, m, 190, 210) : ''; } return '<button type="button" class="wsb-card2" data-act="exload" data-v="' + k + '">' + A.sk[id] + '<b>' + esc(s.name + (s.what ? ' \u2014 ' + s.what : '')) + '</b><span>' + esc(_asked(a, 'exload.' + k) ? 'Press again to replace what is drawn now' : s.desc) + '</span></button>'; }).join('') + '</div>' + (_has(M) ? K().verdict('note', 'An example replaces what is drawn now; issued revisions and assembly records stay. Undo brings it back.') : '') + '</div>';
        if (A.path === 'wp') return h + _wpHtml(a) + '</div>';
        if (A.path === 'describe') {
            h += '<p class="wsb-hint" style="margin-top:0">One item per line. Depths take a unit, or the unit of the page. A casing programme copied from a spreadsheet, one string per line, is read too.</p><div class="wsb-two"><div>' + K().area('s.text', A.text, { rows: 11, aria: 'Description of the well', ph: F.metric() ? '9-5/8" casing to 2400 m\n7" liner from 2300 m to 3100 m\ntubing 3-1/2" to 2900 m\npacker at 2850 m\nnipple 20 m below the packer\nperforate 2960 m to 2975 m' : '9-5/8" casing to 8000 ft\n7" liner from 7700 ft to 10200 ft\ntubing 3-1/2" to 9500 ft\npacker at 9300 ft\nnipple 60 ft below the packer\nperforate 9700 ft to 9750 ft' });
            var P = _describe(a), pg = P && P.pg, psure = !pg || !pg.doubts.length || A.okay === _okKey(pg);
            if (_has(M)) h += '<div class="wsb-bar" style="margin-top:6px">' + K().tick('s.fresh', A.fresh, 'Start from an empty sheet (Undo brings back what is drawn now)') + '</div>';
            if (pg) h += K().prog.html(pg, F, 's', psure);
            else if (P) h += '<ul class="wsb-pv-l" style="margin-top:8px">' + P.lines.slice(0, 200).map(function (l) { return '<li class="wsb-pv-' + (/^(do|note|ask|error)$/.test(l.kind) ? l.kind : 'note') + '">' + esc(l.text) + '</li>'; }).join('') + '</ul>';
            h += '</div><div>' + (P && P.ok && P.M2 ? _thumb('desc', P.M2, 250, 380) : '<div class="wsb-hint">The drawing appears here once every line can be read.</div>') + '</div></div>';
            return h + '<div class="wsb-foot">' + ui.btn(_asked(a, 'stgo') ? 'Press again to replace what is drawn' : !psure && P.ok ? K().prog.sure(pg.doubts) : 'Draw this well', 'stgo', { pri: true, disabled: !(P && P.ok && P.M2) }) + (P && P.ask ? '<span class="wsb-sub">Check the names marked above first.</span>' : '') + '</div></div>';
        }
        var steps = '', repl = '', work = A.path === 'test', base = M, one, all;
        if (A.path === 'casing') {
            var two = !_inner(M).length;      // a string that is drawn already stays: nothing to ask in a second step
            if (!two) A.step = 1;
            steps += (A.step === 2 ? '<div style="display:none">' : '') + '<div class="wsb-step">Casing layout</div><div class="wsb-lay">' + Object.keys(L.LAYOUTS).map(function (k) {
                var q = L.LAYOUTS[k], id = k + (F.metric() ? 'm' : 'f'), m;
                if (!A.sk[id]) { m = S.op.applyLayout(S.blank(), k, { metric: F.metric() }); A.sk[id] = m.ok ? _thumb(id, m.M, 150, 170) : ''; }
                return '<button type="button" class="wsb-card2" data-act="lay" data-v="' + k + '" aria-pressed="' + (A.lay === k) + '" title="' + esc(q.desc) + '">' + A.sk[id] + '<b>' + esc(q.name) + '</b></button>';
            }).join('') + '</div><p class="wsb-hint wsb-tls">' + esc(L.LAYOUTS[A.lay].desc) + '</p><div class="wsb-step">Depths</div><div class="wsb-fg" data-wsb-key="dep:' + A.lay + '">';
            var d = _layDepths(F, A.lay);
            L.LAYOUTS[A.lay].inputs.forEach(function (q) { steps += _ctl(F, 's.d.' + q.k, { label: q.label, ty: 'depth', raw: true }, d.v['_' + q.k], '', d.err[q.k] ? { text: d.v['_' + q.k], msg: d.err[q.k] } : null); });
            steps += '</div>' + (A.step === 2 ? '</div>' : '');
            r = _baseCasing(a);
            if (r.ok) base = r.M;
            var old = _casingStrings(M).length;
            if (old) repl = K().verdict('warn', 'This replaces the ' + (old === 1 ? 'casing string' : F.fmt(old, 0, 0) + ' casing strings') + ' there ' + (old === 1 ? 'is' : 'are') + ' now' + (_inner(M).length ? '; the strings inside stay as they are' : '') + '. Undo brings the old casing back.');
            if (two) {
                _strDefaults(a, r.ok ? base : null, false);
                if (A.step === 2) steps += '<div class="wsb-bar">' + [['none', 'None yet'], ['str', 'Add a string']].map(function (x) { return '<button type="button" class="wsb-btn" data-act="tubon" data-v="' + x[0] + '" aria-pressed="' + ((A.tub === 'none') === (x[0] === 'none')) + '">' + x[1] + '</button>'; }).join('') + '</div>';
                if (A.step === 2 && A.tub !== 'none') steps += _sizeRow(a, base, false) + _tplCards(a, base, A.tub === 'bare' ? '' : A.tub, false, 'tub');
            }
        } else {
            _strDefaults(a, M, work);
            if (work && !_casingStrings(M).length) steps += K().verdict('note', 'No casing is drawn yet. The test strings for a cased hole need it first.') + '<div class="wsb-bar" style="margin:0 0 10px">' + ui.btn('From the casing', 'path', { v: 'casing' }) + '</div>';
            steps += '<div class="wsb-step">Pipe and depth</div>' + _sizeRow(a, M, work) + '<div class="wsb-step">' + (work ? 'Test string' : 'Completion') + '</div>' + _tplCards(a, M, A.tpl, work, 'tpl');
            if (_inner(M).length) steps += K().verdict('note', 'This adds a string beside ' + _inner(M).map(function (s) { return s.name; }).join(', ') + '.');
        }
        one = _startRes(a);
        all = one.ok ? S.checks(one.M, S.ctxOf(one.M), { fmt: F }).filter(function (c) { return c.sev === 'error'; }) : [];
        h += '<div class="wsb-two"><div>' + steps + '</div><div class="wsb-prev">' + (one.ok ? _thumb('prev', one.M, 280, _fin(G.innerHeight) && G.innerHeight < 760 ? 360 : 460) : '') + '</div></div>';
        if (!one.ok) h += K().verdict('bad', one.error.text);
        all.slice(0, 6).forEach(function (c) { h += K().verdict('warn', c.text); });
        h += repl;                                       // beside the button, where it is read
        var next = A.path !== 'casing' || !two ? '' : (A.step === 2 ? ui.btn('\u2190 Back: the casing', 'ststep', { v: 1 }) : ui.btn('Next: the string \u2192', 'ststep', { v: 2, disabled: !r.ok }));
        return h + '<div class="wsb-foot wsb-foot-s">' + next + ui.btn(_asked(a, 'stgo') ? 'Press again to replace the casing' : A.path === 'casing' ? 'Draw this well' : 'Add this string', 'stgo', { pri: true, disabled: !one.ok }) + '<span class="wsb-sub">Depths, weights and tool lengths are example values: change them to your well. One undo step.</span></div></div>';
    }
    function _describe(a) {
        var C = G.WTS_schem_cmd, M = a.M(), t = String(A.text).trim(), F = a.fmt;
        if (!t) return null;
        if (_has(M) && A.fresh) M = null;
        // the whole text is a casing programme (docs/V62-PLAN.md section 8): the reader of the paste dialog. It gets the text as it was pasted: a tab in front is an empty first heading.
        // typed: lines above the table that read as entries of their own are not titles here
        try { var pg = K().prog.read(A.text, { W: M, metric: F.metric(), cols: A.cols, fmt: F, ctx: M ? a.ctx() : null, typed: true }); if (pg) return pg.ok ? Object.assign({}, pg.B, { pg: pg, ask: false }) : { ok: false, M2: null, lines: [], pg: pg, ask: false }; } catch (e) { return null; }
        try { return C.plan(M, t, { metric: F.metric(), sid: M ? a.sid() : null, sel: [], ctx: M ? a.ctx() : null, fmt: F, mode: _mode(M) }); } catch (e) { return null; }
    }
    function _okKey(pg) { return pg.doubts.map(function (d) { return d.text; }).join('|') + '|' + A.text; }
    function _startPaint(a) { if (A.root) K().morph(A.root, _startHtml(a)); }
    var FS0 = null;
    function FS() {
        if (!FS0) FS0 = K().Fields({
            typing: function (k, v, el, a) { W.sure = null; if (k === 's.text') { A.text = v; A.cols = {}; A.okay = ''; _startPaint(a); } },
            commit: function (k, txt, el, a) {
                var F = a.fmt, p, f = k.slice(2);
                W.sure = null; A.okay = '';
                if (k === 's.text') A.text = txt;
                else if (K().readPick(A.cols, k, txt)) return null;
                else if (k === 's.fresh') A.fresh = !!el.checked;
                else if (k.indexOf('s.d.') === 0) { A.d[A.lay] = A.d[A.lay] || {}; A.d[A.lay][k.slice(4)] = txt; }
                else if (k === 's.bot') { p = _parse(F, 'depth', txt, 'Give the depth of the string bottom.'); if (p.bad) return p.bad; A.bot = txt; }
                else if (f === 'size' || f === 'wt') {
                    if (txt === 'other') { W.other[k] = 1; return null; }
                    p = String(el.tagName).toUpperCase() === 'SELECT' ? { v: txt === '' ? null : parseFloat(txt) } : _parse(F, f, txt);
                    if (p.bad) return p.bad;
                    A[f] = p.v;
                    if (f === 'size') { var e = _sizes(A.path === 'test' ? 'drillpipe' : 'tubing').filter(function (x) { return _fin(p.v) && Math.abs(x.od_in - p.v) <= 0.002; })[0]; A.wt = e && e.weights.length === 1 ? e.weights[0] : null; delete W.other['s.wt']; }
                }
                return null;
            },
            repaint: function (a) { _startPaint(a); }
        });
        return FS0;
    }
    function _startAct(name, el, a) {
        var v = _attr(el, 'data-v'), r, S = _S(), lab, P;
        if (!/^(?:wpin|exload|stgo)$/.test(name)) W.sure = null;
        if (name === 'ststep') { A.step = v === '2' ? 2 : 1; _startPaint(a); var bx = A.root && A.root.closest ? A.root.closest('.wsb-dlg') : null; if (bx) bx.scrollTop = 0; K().top(); return true; }
        if (name === 'path') { A.step = 1; A.path = v || ''; A.size = null; A.wt = null; A.bot = ''; W.other = {}; _startPaint(a); return true; }
        if (name === 'lay') { A.lay = v; A.size = null; A.bot = ''; _startPaint(a); return true; }
        if (name === 'tub') { A.tub = v || 'bare'; _startPaint(a); return true; }
        if (name === 'tubon') { A.tub = v === 'none' ? 'none' : 'natflow'; _startPaint(a); return true; }
        if (name === 'tpl') { A.tpl = v || ''; _startPaint(a); return true; }
        if (name === 'exload') {
            var s = _L().SAMPLES[v], m = s ? s.build() : null;
            if (m && _has(a.M()) && (!a.askOver || a.askOver(null, true)) && !_sure(a, 'exload.' + v, _startPaint)) return true;      // an untouched example asks nothing
            if (m) { a.commit({ ok: true, M: _keepRecords(m, a.M() || S.blank()), sel: [], notes: [] }, 'Load ' + s.name); if (a.asLoaded) a.asLoaded(); _done(a); }
            return true;
        }
        if (name === 'wpin') { if ((!_draws(a.M()) || _sure(a, 'wpin', _startPaint)) && _wpIn(a)) { _done(a); } return true; }
        if (name === 'wpout' || name === 'wpsv') { _wpOut(a, name === 'wpsv'); _startPaint(a); return true; }
        if (name === 'wpflow') { W.wpSend = null; W.wpFlow = { M: a.M(), flow: v }; _startPaint(a); return true; }
        if (name === 'svwp') { a.open('well', { sec: 'survey' }); return _act('svwp', el, a); }
        if (name !== 'stgo') return false;
        if (A.path === 'describe') {
            P = _describe(a);
            if (!P || !P.ok || !P.M2) return true;
            if (P.pg && P.pg.doubts.length && A.okay !== _okKey(P.pg)) { A.okay = _okKey(P.pg); _startPaint(a); return true; }      // what was taken for granted, confirmed first
            if (_has(a.M()) && A.fresh && !_sure(a, 'stgo', _startPaint)) return true;
            if (_has(a.M()) && A.fresh) P = { ok: true, M: _keepRecords(P.M2, a.M()), sel: P.sel, notes: [] };
            if (!a.commit(P, P.label && P.pg ? P.label : 'Draw the described well')) return true;
            A.text = ''; A.cols = {}; A.okay = '';
        } else {
            r = _startRes(a);
            if (!r.ok) { a.flash(r.error.text, 'error'); return true; }
            if (A.path === 'casing' && _casingStrings(a.M()).length && !_sure(a, 'stgo', _startPaint)) return true;
            lab = A.path === 'casing' ? 'Start from the layout ' + _L().LAYOUTS[A.lay].name : (A.tpl ? _L().TEMPLATES[A.tpl].name : 'Bare pipe') + ' on a new string';
            if (!a.commit(r, lab)) return true;
        }
        A.bot = ''; A.size = null; A.wt = null;
        _done(a);
        return true;
    }
    // the dialog closes, the drawing shows, and the page goes back to its top: the message, the numbers and the start of the drawing
    function _done(a) { a.close(); a.setView('drawing'); K().top(); }
    // a fresh sheet keeps what is not the drawing: issued revisions, assembly records and the drawing information
    function _keepRecords(M2, M) { var x = _S().clone(M2); x.revs = _S().clone(M.revs || []); x.asm = _S().clone(M.asm || []); if (M.asmNext) x.asmNext = M.asmNext; if (!x.doc.title && !x.doc.no) x.doc = _S().clone(M.doc); return x; }

    // ── registration ───────────────────────────────────────────────────────────────────────────────────────
    function _shut(el) { var d = (el && typeof el.closest === 'function') ? el.closest('details') : null; if (d) d.removeAttribute('open'); }
    function _item(act, v, label) { return '<button type="button" class="wsb-item" data-act="' + act + '" data-v="' + v + '">' + esc(label) + '</button>'; }
    var X = G.WTS_schem_ext = G.WTS_schem_ext || {};
    // Send the strings to Well Performance is on (plan D12): checked in the browser at the wave-2 merge, the refusal with integrity ratings too
    if (G.WTS_schem && G.WTS_schem.FEATURES) G.WTS_schem.FEATURES.wpSend = true;
    X.wellmenu = {
        key: 'wellmenu', order: 10, slot: 'menu:well', title: 'Well',
        html: function () { return SECS.map(function (x) { return _item('wellsec', x[0], x[1]); }).join(''); },
        act: function (name, el, a) { if (name !== 'wellsec') return false; _shut(el); a.open('well', { sec: _attr(el, 'data-v') }); return true; }
    };
    X.startmenu = {
        key: 'startmenu', order: 5, slot: 'menu:file', title: 'Start',
        html: function () { return PATHS.map(function (p) { return _item('startpath', p[0], 'Start: ' + p[1].charAt(0).toLowerCase() + p[1].slice(1) + '\u2026'); }).join(''); },
        rows: function () { return []; },
        act: function (name, el, a) { if (name !== 'startpath') return false; _shut(el); a.open('start', { path: _attr(el, 'data-v') }); return true; }
    };
    function _arg(a, arg) { if (arg && arg !== W.arg) { W.arg = arg; W.id = arg.id || null; var s = arg.sec || _secOf(a.M(), arg.id) || (typeof arg === 'string' ? arg : null); if (SECS.some(function (x) { return x[0] === s; })) W.sec = s; } }
    X.well = {
        key: 'well', order: 10, slot: 'dialog', title: 'Well data',
        html: function (a, arg) {
            _arg(a, arg);
            return _wellHtml(a);
        },
        bind: function (root, a) { W.view = null; W.tabs = null; _bindWell(root, a); },
        render: function (a, why) { if (why === 'open') _secShow(); if (why === 'units') FL().reset(); if (!/^(open|select|zoom|view)$/.test(why)) _paint(a); },
        act: _act, util: { retype: _retype },
        test: { state: W, readSurvey: readSurvey, checkSurvey: checkSurvey, nextSize: _nextSize, calc: _svCalc }
    };
    X.wellview = {
        key: 'wellview', order: 5, slot: 'view:well', title: 'Well data', secs: SECS,
        html: function (a) { W.view = true; var h = '<div class="wsb-p3 wsb-wd"><div class="wts-tabs wts-tabs--sub wsb-secs" role="tablist" aria-label="Well data">' + _secsHtml(a) + '</div><div class="wsb-wsp" data-sec="' + W.sec + '"><div class="wsb-wdb">' + _secHtml(a) + '</div><div class="wsb-wl" role="img" aria-label="The well as it is drawn now"></div></div></div>'; W.view = null; return h; },
        bind: function (root, a) {      // a new page: the drafts of the other one go
            _clear(); A.path = ''; A.text = ''; A.cols = {}; A.okay = ''; A.d = {}; A.bot = ''; A.size = null;
            _bindWell(root, a);
            W.tabs = root.querySelector('.wsb-secs'); W.view = root.querySelector('.wsb-wdb');
            if (W.tabs && G.WTS_ui && typeof G.WTS_ui.slide === 'function') G.WTS_ui.slide(W.tabs);
            // its sections are known to the search box and the help like every list of tabs
            if (G.WTS_panes && typeof G.WTS_panes.register === 'function') G.WTS_panes.register({ key: 'schematic_well', root: root, sub: true, ids: SECS.map(function (x) { return x[0]; }), id: function () { return W.sec; }, idOf: function () { return null; }, open: function (id) { _goSec(a, id); return true; } });
        },
        render: function (a, why) { if (why === 'units') FL().reset(); if (!/^(?:mount|select|zoom)$/.test(why)) { _paint(a); if (why === 'view') _secShow(); } else if (why === 'zoom') _live(a); },
        openAt: function (a, arg) { _arg(a, arg); _paint(a); _secShow(); },
        act: _act
    };
    X.start = {
        key: 'start', order: 10, slot: 'dialog', title: 'Start a schematic',
        html: function (a, arg) { if (arg && arg !== A.arg) { A.arg = arg; var p = typeof arg === 'string' ? arg : arg.path; A.path = PATHS.some(function (x) { return x[0] === p; }) ? p : ''; A.step = 1; A.size = null; A.bot = ''; } return _startHtml(a); },
        bind: function (root, a) { K().css(); _css(); A.root = root; FS().reset(); FS().bind(root, a); },
        render: function (a, why) { if (why === 'units') FS().reset(); if (!/^(open|select|zoom|view)$/.test(why)) _startPaint(a); },
        act: _startAct,
        test: { state: A }
    };
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_schem_ext || {}, fails = [];
    ['well', 'wellmenu', 'start', 'startmenu'].forEach(function (k) { if (!X[k] || typeof X[k].html !== 'function' || typeof X[k].act !== 'function') fails.push(k); });
    if (X.well && G.WTS_schem_fmt) {
        var r = X.well.test.readSurvey('MD (m)\tInc\tAzi\n0\t0\t0\n1000\t10\t45', { metric: false });
        if (!r.ok || r.rows.length !== 2 || Math.abs(r.rows[1].md - 1000 / 0.3048) > 1e-6 || r.rows[1].azi !== 45) fails.push('readSurvey');
    }
    if (fails.length && typeof console !== 'undefined') console.error('[schematic well-data self-test] FAILED: ' + fails.join(', '));
})();
