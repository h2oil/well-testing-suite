// =============================================================================
// WTS — 49-calc-integ-ctui.js  (Round 9; helper module: no page in window.WTS_calcRegistry)
// -----------------------------------------------------------------------------
// Release 6.1, lane L4 (docs/V61-PLAN.md section 10, item 4.1): the card "Coiled tubing or velocity string" on tab ④ of the Well Integrity page, as
// window.WTS_integrity_ext.wct = {tab:4, tabHtml, render, act, change, notes, csv, reset}. Engine: WTS_wp_integrity.ct (49-calc-wp-integ-ct.js).
// The one store is integrity.ct of the well model (section 3.7), written through WTS_integrity_page.write only; the card is data-no-persist. Without a
// record it is closed and .rp-skip and there is no result box. A value that cannot be used stays stored and is refused with its reason.
// "Copy from the well schematic / the well model": a copy on a press; several candidates are a list; a typed value is named before it is replaced;
// a size that is not known there stays blank. Values are shown in the display units and stored in field units. No timers.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var X = G.WTS_integrity_ext = G.WTS_integrity_ext || {};
    var ST = { open: false, msg: '', pick: null, ask: null, painted: null };
    var LABEL = 'screening — not a design certification', PROVISIONAL = 'provisional — not verified against a published example';
    // control → [record key, label, unit category, field unit]
    var F = [['top', 'topMd', 'Top of the string MD: 0 for a job, else the hang-off depth', 'length', 'ft'], ['bot', 'botMd', 'End depth MD', 'length', 'ft'], ['host', 'hostId_in', 'Smallest bore it runs through', 'lengthSmall', 'in'],
        ['yp', 'Yp_psi', 'Yield strength', 'pressure', 'psi'], ['coll', 'collapse_psi', 'Collapse rating of the certificate, blank = rating needed', 'pressure', 'psi'],
        ['inppg', 'inPpg', 'Fluid density inside', 'densityLiquid', 'ppg'], ['outppg', 'outPpg', 'Fluid density outside', 'densityLiquid', 'ppg'], ['pin', 'pIn_psig', 'Pressure inside at surface', 'pressureG', 'psig'],
        ['whp', 'whp_psig', 'Wellhead pressure outside', 'pressureG', 'psig'], ['bha', 'bha_lbf', 'Buoyed weight of the tools, blank = 0', 'force', 'lbf']];
    var TF = [['f1', 'F1_lbf', 'First pull', 'force', 'lbf'], ['f2', 'F2_lbf', 'Second pull', 'force', 'lbf'], ['st', 'stretch_in', 'Stretch measured between them', 'lengthSmall', 'in']];     // the pull test
    var SF = [['od', 'od_in', 'Outside diameter', 'lengthSmall', 'in'], ['wall', 'wall_in', 'Wall', 'lengthSmall', 'in'], ['len', 'len_ft', 'Length', 'length', 'ft']];

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _byId(id) { return (typeof document !== 'undefined' && document && document.getElementById) ? document.getElementById(id) : null; }
    function _clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function _U() { return G.WTS_units; }
    function _metric() { var U = _U(); return !!(U && typeof U.getSystem === 'function' && U.getSystem() === 'metric'); }
    function _has(c) { var U = _U(); return !!(U && U.CATEGORIES && U.CATEGORIES[c] && U.convertCategory); }
    function _dv(v, c) { return _fin(v) && c && _metric() && _has(c) ? _U().convertCategory(v, c, 'imperial', 'metric') : v; }
    function _fromD(v, c) { return _fin(v) && c && _metric() && _has(c) ? _U().convertCategory(v, c, 'metric', 'imperial') : v; }
    function _lab(c, imp) { return c && _metric() && _has(c) ? _U().CATEGORIES[c].metric.label : imp; }
    function _fmt(v, d) { return !_fin(v) ? '—' : typeof G.WTS_fmtNum === 'function' ? G.WTS_fmtNum(v, 0, d) : Number(v).toFixed(d); }
    function _u(v, c, imp, d, dm) { return _fin(v) ? _fmt(_dv(v, c), _metric() && dm != null ? dm : d) + ' ' + _lab(c, imp) : '—'; }
    function _wt(v) { return !_fin(v) ? '—' : _metric() ? _fmt(v * 1.48816394, 3) + ' kg/m' : _fmt(v, 3) + ' lb/ft'; }      // no unit category for a weight per length
    function _in(v, c) { return _fin(v) ? String(Math.round(_dv(v, c) * 1e6) / 1e6) : ''; }
    function _parse(s) { s = String(s == null ? '' : s).trim(); if (s === '') return null; var x = typeof G.WTS_parseNumber === 'function' ? G.WTS_parseNumber(s) : parseFloat(s.replace(',', '.')); return _fin(x) ? x : null; }
    function _model(ctx) { if (ctx && ctx.model) return ctx.model; var M = G.WTS_wp_model; try { return M && typeof M.read === 'function' ? M.read() : null; } catch (e) { return null; } }
    // the stored record in the shape of section 3.7 (read only, nothing is written): a damaged one shows with blanks and can be mended or removed
    function _rec(M) {
        var c = M && M.integrity && M.integrity.ct; if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
        var R = _blank(), num = function (o, k) { return o && _fin(o[k]) ? o[k] : null; }, str = function (x) { return typeof x === 'string' && x ? x : null; };
        F.forEach(function (f) { R[f[1]] = num(c, f[1]); });
        R.use = c.use === 'job' || c.use === 'hung' ? c.use : null; R.end = c.end === 'open' || c.end === 'closed' ? c.end : null; R.grade = str(c.grade); R.src = str(c.src) || 'user';
        R.sec = (Array.isArray(c.sec) && c.sec.length ? c.sec : [null]).map(function (s) { return { od_in: num(s, 'od_in'), wall_in: num(s, 'wall_in'), len_ft: num(s, 'len_ft') }; });
        // the pull test of 4.2; TF is looked up, so that item can be reverted on its own
        if (typeof TF !== 'undefined' && c.test && typeof c.test === 'object') { var t = {}; TF.forEach(function (f) { t[f[1]] = num(c.test, f[1]); }); if (TF.some(function (f) { return t[f[1]] !== null; })) R.test = t; }
        return R;
    }
    function _blank() { return { use: 'job', src: 'user', topMd: 0, botMd: null, sec: [{ od_in: null, wall_in: null, len_ft: null }], grade: null, Yp_psi: null, collapse_psi: null, hostId_in: null, end: null, inPpg: null, outPpg: null, pIn_psig: null, whp_psig: null, bha_lbf: null, test: null }; }
    function _write(r) {
        var P = G.WTS_integrity_page, w = null;
        try { w = P && typeof P.write === 'function' ? P.write({ ct: r }) : null; } catch (e) { w = null; }
        if (!w || !w.ok) ST.msg = '✗ Not stored: ' + ((w && w.errors && w.errors[0]) || 'the writer is not loaded') + '.';
        return !!(w && w.ok);
    }

    // ── the card ──
    var SHORT = { ig_ct_top: 'Top of the string MD', ig_ct_coll: 'Collapse (certificate)', ig_ct_bha: 'Buoyed tools', ig_ct_host: 'Smallest bore', ig_ct_whp: 'Wellhead P outside', ig_ct_pin: 'Pressure inside, top', ig_ct_st: 'Stretch between them' }, HINT = { ig_ct_top: '0 for a job, else the hang-off depth', ig_ct_coll: 'Blank: rating needed', ig_ct_bha: 'Blank: 0' };
    function _num(id, label, v, c, imp, extra) { return '<div class="fg-item"><label for="' + id + '"' + (SHORT[id] ? ' data-short="' + _esc(SHORT[id]) + '"' : '') + '>' + _esc(label) + ' (' + _esc(_lab(c, imp)) + ')</label><input type="number" step="any" inputmode="decimal" id="' + id + '" value="' + _esc(_in(v, c)) + '"' + (HINT[id] ? ' title="' + _esc(HINT[id]) + '"' : '') + (extra || '') + '><span class="wts-u0 rp-skip">' + _esc(_lab(c, imp)) + '</span></div>'; }
    function _sel(id, label, opts, cur) { return '<div class="fg-item"><label for="' + id + '">' + _esc(label) + '</label><select id="' + id + '">' + opts.map(function (o) { return '<option value="' + _esc(o[0]) + '"' + (o[0] === (cur || '') ? ' selected' : '') + '>' + _esc(o[1]) + '</option>'; }).join('') + '</select></div>'; }
    function _btn(act, text, more) { return '<button type="button" class="btn btn-secondary" data-act="' + act + '"' + (more || '') + '>' + _esc(text) + '</button> '; }
    function _inner(R) {
        var h = '<div class="card-title">Coiled tubing or velocity string</div>', C = G.WTS_ctpipe;
        if (!R && !ST.open) return h + '<div class="info-bar">Hanging load, weight at the injector and pull left of one string, on the well path of the well model.</div><div class="btn-row">' + _btn('wct-open', 'Open') + '</div>';
        R = R || _blank();
        var dl = function (id, a) { return '<datalist id="' + id + '">' + (a || []).map(function (v) { return '<option value="' + _esc(_in(v, 'lengthSmall')) + '"></option>'; }).join('') + '</datalist>'; };
        h += '<div class="btn-row">' + _btn('wct-schem', 'Copy from the well schematic') + _btn('wct-model', 'Copy from the well model') + (_rec(_model()) ? _btn('wct-del', 'Remove this check') : '') + '</div><div id="ig_ct_msg" class="rp-skip" style="font-size:12px;line-height:1.5" role="status" aria-live="polite">' + _msg() + '</div>';
        h += dl('ig_ct_ods', C && C.ODS) + dl('ig_ct_walls', C && C.WALLS) + '<div class="fg wts-line ig-cond" style="margin-top:8px">' + _sel('ig_ct_use', 'Used as', (R.use ? [] : [['', 'Not chosen']]).concat([['job', 'Job string on the injector'], ['hung', 'Hung in the well (velocity string)']]), R.use) +
            _sel('ig_ct_end', 'End of the string', [['', 'Not chosen'], ['open', 'Open'], ['closed', 'Closed (plug, motor, check valve)']], R.end) + '</div>';
        R.sec.forEach(function (s, i) {
            h += '<div class="fg wts-line ig-cond" style="margin-top:8px">' + SF.map(function (f) { return _num('ig_ct_s' + i + '_' + f[0], (R.sec.length > 1 ? 'Section ' + (i + 1) + ' from the top: ' : '') + (R.sec.length > 1 ? f[2].toLowerCase() : f[2]) + (f[0] === 'len' && i === R.sec.length - 1 ? ', blank = to the end' : ''), s[f[1]], f[3], f[4], f[0] === 'od' ? ' list="ig_ct_ods"' : f[0] === 'wall' ? ' list="ig_ct_walls"' : ''); }).join('') + '</div>';
        });
        h += '<div class="btn-row">' + (R.sec.length < 4 ? _btn('wct-add', 'Add a section below') : '') + (R.sec.length > 1 ? _btn('wct-cut', 'Remove the last section') : '') + '</div>';
        h += '<div class="fg wts-line ig-cond" style="margin-top:8px">' + _sel('ig_ct_grade', 'Grade', [['', 'Not chosen']].concat(Object.keys(C ? C.GRADES : {}).map(function (k) { return [k, k]; })), R.grade) + F.map(function (f) { return _num('ig_ct_' + f[0], f[2], R[f[1]], f[3], f[4]); }).join('') + '</div>' +
            '<div style="margin:10px 0 0;font-size:12px;color:var(--text2)">Pull test for the free length (optional)</div><div class="fg wts-line ig-cond" style="margin-top:8px">' + TF.map(function (f) { return _num('ig_ct_' + f[0], f[2], R.test ? R.test[f[1]] : null, f[3], f[4]); }).join('') + '</div>';
        return h + '<div class="info-bar">Sizes to confirm against the pipe certificate. A pair of an outside diameter and a wall is not claimed as made.</div>';
    }
    function _msg() {
        var h = _esc(ST.msg);
        if (ST.pick) h += ' ' + ST.pick.map(function (c, i) { return _btn('wct-pick', c.label, ' data-i="' + i + '"'); }).join('');
        if (ST.ask) h += ' ' + _btn('wct-fill', 'Replace');
        return h;
    }
    function tabHtml(n) {
        if (n !== 4) return null;
        var R = _rec(_model()); ST.painted = JSON.stringify(R);
        var h = _inner(R); return '<div class="card' + (R ? '' : ' rp-skip') + (_shut(h) ? ' ig-shut' : '') + '" id="ig_ct_card" data-no-persist>' + h + '</div>';
    }
    function _shut(h) { return !/class="fg/.test(h); }      // only its line and the button stand there
    function _paint(R) {
        var c = _byId('ig_ct_card'); if (!c) return;
        ST.painted = JSON.stringify(R || null); c.innerHTML = _inner(R || null);
        if (c.classList) { c.classList.toggle('rp-skip', !R); c.classList.toggle('ig-shut', _shut(_inner(R || null))); }
    }
    function _calc() { if (typeof G.calcIntegrity === 'function') G.calcIntegrity(); }

    // ── copies ──
    function _pct(a, b) { return Math.abs(a - b) / Math.abs(b); }
    function _size(od, wall) { return (_fin(od) ? _u(od, 'lengthSmall', 'in', 3) : '?') + ' × ' + (_fin(wall) ? _u(wall, 'lengthSmall', 'in', 3) : '?'); }
    // the bore of one row of the host: the smaller of its ID and its seal bore; the ID of the string counts for a row of pipe only (pipe given), never
    // for a tool.  A no-go nipple with a seal bore alone: its no-go is smaller and not known.  null = not known
    function _bore(r, pipe) {
        var id = _fin(r.id_in) ? r.id_in : (pipe && _fin(pipe.id_in) ? pipe.id_in : null), sb = _fin(r.sealBore_in) ? r.sealBore_in : null;
        if (id === null) return pipe || r.kind === 'nogo' ? null : sb;
        return sb === null ? id : Math.min(id, sb);
    }
    function _fromSchem() {
        var S = G.WTS_schem, M = null, out = [];
        if (!S || !S.store || typeof S.depths !== 'function') return null;
        try { M = S.store.read(); } catch (e) { M = null; }
        if (!M) return [];
        var D = S.depths(M);
        M.strings.forEach(function (s) {
            if (s.role !== 'tubing' || s.inject || !(s.in || (s.pipe && s.pipe.kind === 'ct')) || !D.byString[s.id] || !s.rows.length) return;
            var d = D.byString[s.id], P = s.pipe || {}, sec = [], note = '', drawn = [], why = null, G0 = (G.WTS_ctpipe && G.WTS_ctpipe.GRADES) || {}, gr = String(P.grade || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
            var size = function (r) { return { od: _fin(r.od_in) ? r.od_in : (_fin(P.od_in) ? P.od_in : null), id: _fin(r.id_in) ? r.id_in : (_fin(P.id_in) ? P.id_in : null), w: _fin(r.wt_ppf) ? r.wt_ppf : (_fin(P.wt_ppf) ? P.wt_ppf : null) }; };
            var pipeRow = function (r) { var k = typeof S.kindInfo === 'function' ? S.kindInfo(r.kind, s.role) : null; return !k || !!k.pipe; };
            var any = s.rows.some(pipeRow), lead = 0;
            s.rows.forEach(function (r) {            // tools count as pipe of the section above them (of the first section when they stand on top)
                if (any && !pipeRow(r)) { if (sec.length) sec[sec.length - 1].len_ft += r.len_ft; else lead += r.len_ft; return; }
                var z = size(r), wall = z.od !== null && z.id !== null ? Math.round((z.od - z.id) / 2 * 1e6) / 1e6 : null, l = sec[sec.length - 1];
                if (l && l.od_in === z.od && l.wall_in === wall) l.len_ft += r.len_ft; else { sec.push({ od_in: z.od, wall_in: wall, len_ft: r.len_ft + lead }); lead = 0; }
                if (z.w !== null && wall !== null && !drawn.some(function (x) { return x.w === z.w && x.od === z.od && x.wall === wall; })) drawn.push({ w: z.w, od: z.od, wall: wall });
            });
            if (G.WTS_ctpipe) drawn.forEach(function (x) {
                var p = G.WTS_ctpipe.props(x.od, x.wall);
                if (p.ok && _pct(x.w, p.wt_ppf) > 0.02) note += ' The schematic says ' + _wt(x.w) + (sec.length > 1 ? ' for ' + _size(x.od, x.wall) : '') + ', the size gives ' + _wt(p.wt_ppf) + ': the check uses the size.';
            });
            var host = s.in ? M.strings.filter(function (h) { return h.id === s.in; })[0] : null, bore = null;
            if (host) {
                var hd = D.byString[host.id], open = [], ids = [];
                host.rows.forEach(function (r, i) {
                    if (!(hd.rows[i] && hd.rows[i].top < d.bot - 1e-6 && hd.rows[i].bot > d.top + 1e-6)) return;
                    var k = typeof S.kindInfo === 'function' ? S.kindInfo(r.kind, host.role) : null, b = _bore(r, !k || k.pipe ? host.pipe : null);
                    if (b === null) { var n = String(r.name || (k && k.name) || r.kind || 'a tool').slice(0, 48); if (open.indexOf(n) === -1) open.push(n); } else ids.push(b);
                });
                // a string that reaches out below its host runs through that too: the bore there is not looked up, so it stays blank
                if (open.length) why = 'no ID in the schematic for ' + open.slice(0, 5).join(', ') + (open.length > 5 ? ' and ' + (open.length - 5) + ' more' : '');
                else if (!(d.bot <= hd.bot + 1e-6 && d.top >= hd.top - 1e-6)) why = 'it runs out of the string it stands in';
                else if (ids.length) bore = Math.min.apply(null, ids);
            }
            if (sec.length === 1) sec[0].len_ft = null; else sec[sec.length - 1].len_ft = null;
            out.push({ label: (s.name || 'String') + ', ' + _u(d.top, 'length', 'ft', 0, 1) + ' to ' + _u(d.bot, 'length', 'ft', 0, 1), src: 'schematic:' + s.id, note: note, boreWhy: why, many: sec.length > 4,
                val: { use: s.kind === 'work' ? 'job' : 'hung', topMd: d.top, botMd: d.bot, sec: sec, hostId_in: bore, grade: G0[gr] ? gr : null, Yp_psi: G0[gr] || null } });
        });
        return out;
    }
    function _fromModel() {
        var M = _model(), S = M && M.well && Array.isArray(M.well.strings) ? M.well.strings : [], WB = G.WTS_wp_well, inn = WB && typeof WB.innerTubing === 'function' ? WB.innerTubing(S) : [], out = [];
        S.forEach(function (s, i) {
            if (s.kind !== 'tubing' || (inn.length && inn.indexOf(i) === -1)) return;
            var od = +s.od, id = +s.id, ok = od > 0 && id > 0 && id < od, bores = S.filter(function (h, k) { return k !== i && +h.id > od && +h.topMd < +s.botMd && +h.botMd > +s.topMd; }).map(function (h) { return +h.id; });
            out.push({ label: 'Row ' + (i + 1) + ', ' + _u(+s.topMd, 'length', 'ft', 0, 1) + ' to ' + _u(+s.botMd, 'length', 'ft', 0, 1), src: 'model:' + i, note: '', many: false,
                val: { use: 'hung', topMd: +s.topMd, botMd: +s.botMd, sec: [{ od_in: od > 0 ? od : null, wall_in: ok ? Math.round((od - id) / 2 * 1e6) / 1e6 : null, len_ft: null }], hostId_in: bores.length ? Math.min.apply(null, bores) : null, grade: null, Yp_psi: null } });
        });
        return out;
    }
    var SAY = { topMd: ['top', 'length', 'ft', 0], botMd: ['end depth', 'length', 'ft', 0], hostId_in: ['smallest bore', 'lengthSmall', 'in', 3], Yp_psi: ['yield strength', 'pressure', 'psi', 0] };
    var USE = { job: 'job string', hung: 'hung string' };
    // a typed collapse rating is the one of the typed pipe: another size or yield takes it away
    function _otherPipe(R, v) {
        var k = function (s) { return JSON.stringify(s.map(function (x) { return [x.od_in, x.wall_in]; })); };
        return !!R && _fin(R.collapse_psi) && (k(R.sec) !== k(v.sec) || (_fin(R.Yp_psi) && _fin(v.Yp_psi) && Math.abs(R.Yp_psi - v.Yp_psi) > 0.5));
    }
    function _changes(R, v) {       // the typed values a copy would replace, by name
        var out = [];
        if (!R) return out;
        Object.keys(SAY).forEach(function (k) { if (_fin(R[k]) && _fin(v[k]) && Math.abs(R[k] - v[k]) > 1e-6) out.push(SAY[k][0] + ' ' + _u(R[k], SAY[k][1], SAY[k][2], SAY[k][3]) + ' by ' + _u(v[k], SAY[k][1], SAY[k][2], SAY[k][3])); });
        if (R.use && v.use && R.use !== v.use) out.push('used as ' + USE[R.use] + ' by ' + USE[v.use]);
        if (_fin(R.hostId_in) && !_fin(v.hostId_in)) out.push('smallest bore ' + _u(R.hostId_in, 'lengthSmall', 'in', 3) + ' by blank (not known there)');
        if (_otherPipe(R, v)) out.push('collapse rating ' + _u(R.collapse_psi, 'pressure', 'psi', 0) + ' by blank (it belongs to the certificate of the other pipe)');
        var z = function (s) { return s.map(function (x) { return _size(x.od_in, x.wall_in) + (_fin(x.len_ft) ? ' over ' + _u(x.len_ft, 'length', 'ft', 0) : ''); }).join(' + '); };
        if (R.sec.some(function (s) { return _fin(s.od_in) || _fin(s.wall_in) || _fin(s.len_ft); }) && JSON.stringify(R.sec) !== JSON.stringify(v.sec)) out.push('size ' + z(R.sec) + ' by ' + z(v.sec));
        if (R.grade && v.grade && R.grade !== v.grade) out.push('grade ' + R.grade + ' by ' + v.grade);
        return out;
    }
    function _copy(c, sure) {
        var R = _rec(_model()), ch = _changes(R, c.val);
        ST.pick = null; ST.ask = null;
        if (c.many) { ST.msg = c.label + ' has more than 4 sizes: enter the sections here.'; return; }
        if (ch.length && !sure) { ST.ask = { c: c, was: JSON.stringify(R) }; ST.msg = 'This replaces what is typed: ' + ch.join(', ') + '.'; return; }
        var N = _clone(R) || _blank(), keep = [], other = _otherPipe(R, c.val);
        Object.keys(c.val).forEach(function (k) { if (c.val[k] !== null) N[k] = _clone(c.val[k]); else if (k === 'hostId_in') { N[k] = null; keep.push('smallest bore' + (c.boreWhy ? ' (' + c.boreWhy + ')' : '')); } });
        if (other) { N.collapse_psi = null; keep.push('collapse rating of this pipe'); }
        if (c.val.sec.some(function (s) { return s.od_in === null || s.wall_in === null; })) keep.push('size');
        N.src = c.src; ST.open = true;
        ST.msg = 'Copied: ' + c.label + '.' + c.note + (keep.length ? ' Not known there, enter it: ' + keep.join(', ') + '.' : '') + ' Yield strength, collapse rating, densities, pressures and the end type are yours to check.';
        _write(N);
    }
    function act(a, btn) {
        if (typeof a !== 'string' || a.indexOf('wct-') !== 0) return false;
        var R = _rec(_model()), list;
        if (a === 'wct-open') { ST.open = true; ST.msg = ''; }
        else if (a === 'wct-del') { var all = _clone(R); ST.open = false; ST.msg = ''; ST.pick = ST.ask = null; if (_write(null) && all) _gone('The coiled tubing check is removed', 'checks removed', function () { _write(all); }); }
        else if (a === 'wct-add' || a === 'wct-cut') { R = _clone(R) || _blank(); if (a === 'wct-add') { if (R.sec.length < 4) R.sec.push({ od_in: null, wall_in: null, len_ft: null }); } else if (R.sec.length > 1) { var cut = R.sec.pop(); _gone('Section ' + (R.sec.length + 1) + ' removed', 'sections removed', function () { var T = _clone(_rec(_model())); if (!T || T.sec.length > 3) return; T.sec.push(cut); _write(T); }); } ST.msg = ''; R.src = 'user'; _write(R); }
        else if (a === 'wct-schem' || a === 'wct-model') {
            list = a === 'wct-schem' ? _fromSchem() : _fromModel(); ST.pick = ST.ask = null;
            if (!list) ST.msg = 'The well schematic is not available here.';
            else if (!list.length) ST.msg = a === 'wct-schem' ? 'The well schematic has no coiled tubing and no string inside the tubing.' : 'The well model has no tubing.';
            else if (list.length === 1) _copy(list[0]);
            else { ST.pick = list; ST.msg = 'Which one?'; }
        } else if (a === 'wct-pick') { var c = ST.pick && ST.pick[+(btn && btn.getAttribute ? btn.getAttribute('data-i') : -1)]; if (c) _copy(c); }
        else if (a === 'wct-fill') { if (ST.ask) _copy(ST.ask.c, ST.ask.was === JSON.stringify(R)); }
        _paint(_rec(_model())); _calc();
        return true;
    }
    // what is taken away comes back with Undo (6.6)
    function _gone(one, many, back) { var P = G.WTS_integrity_page; if (P && P.removed) P.removed(one, many, function () { back(); _paint(_rec(_model())); _calc(); }); }
    function change(el) {
        var id = String(el && el.id || ''); if (id.indexOf('ig_ct_') !== 0) return false;
        var k = id.slice(6), m = /^s(\d)_(od|wall|len)$/.exec(k), R0 = _rec(_model()), R = _clone(R0) || _blank(), whole = !R0;
        ST.msg = ''; ST.pick = ST.ask = null;
        var typed = function (c) { var t = String(el.value).trim(), v = _parse(t); if (t !== '' && v === null) ST.msg = 'Not a number: ' + t.slice(0, 20) + '.'; return v === null ? null : _fromD(v, c); };
        if (m) { var s = R.sec[+m[1]], f = SF.filter(function (x) { return x[0] === m[2]; })[0]; if (!s) return true; s[f[1]] = typed(f[3]); R.src = 'user'; }
        else if (k === 'use') { R.use = el.value === 'hung' ? 'hung' : 'job'; if (R.use === 'hung' && R.src === 'user' && R.topMd === 0) { R.topMd = null; whole = true; } else if (R.use === 'job' && R.topMd === null) { R.topMd = 0; whole = true; } }
        else if (k === 'end') R.end = el.value || null;
        else if (k === 'grade') {
            var g = (G.WTS_ctpipe && G.WTS_ctpipe.GRADES) || {}, old = R.grade ? g[R.grade] : null; R.grade = g[el.value] ? el.value : null;
            if (R.grade && (R.Yp_psi === null || (old && Math.abs(old - R.Yp_psi) < 0.5))) { R.Yp_psi = g[R.grade]; whole = true; }       // a yield typed by hand stays: the check asks
        } else if (TF.some(function (x) { return x[0] === k; })) {
            var tf = TF.filter(function (x) { return x[0] === k; })[0], t = R.test || { F1_lbf: null, F2_lbf: null, stretch_in: null }; t[tf[1]] = typed(tf[3]);
            R.test = TF.some(function (x) { return _fin(t[x[1]]); }) ? t : null;
        } else { var q = F.filter(function (x) { return x[0] === k; })[0]; if (!q) return true; R[q[1]] = typed(q[3]); }
        if (!whole) ST.painted = JSON.stringify(R);
        _write(R);
        if (whole) _paint(_rec(_model())); else { var b = _byId('ig_ct_msg'); if (b) b.innerHTML = _msg(); }
        _calc();
        return true;
    }

    // ── result ──
    // a factor that is just missed is not shown as the design factor: three decimals, rounded down (review of 6.1, N3)
    function _sf(c) { var t = _fmt(c.sf, 2); return c.sf < c.df && t === _fmt(c.df, 2) ? _fmt(Math.floor(c.sf * 1e3) / 1e3, 3) : t; }
    var SYM = { ok: '✓', warn: '⚠', needsRating: '⚠', fail: '✗' }, COL = { ok: 'var(--green)', warn: 'var(--yellow)', needsRating: 'var(--yellow)', fail: 'var(--red)' };
    var KN = { tension: 'Tension on the pipe body', triaxial: 'Von Mises, with bending', burst: 'Burst', collapse: 'Collapse' };
    function _row(l, v) { return '<div class="rrow" style="gap:12px"><span class="rl">' + _esc(l) + '</span><span class="rv">' + _esc(v) + '</span></div>'; }
    function _v(k, t) { return '<div class="wp-v" style="color:' + COL[k] + '">' + SYM[k] + ' ' + _esc(String(t).slice(0, 285)) + '</div>'; }
    function _opts(M) {
        var w = (M && M.well) || {}, deep = 0; (Array.isArray(w.strings) ? w.strings : []).forEach(function (s) { if (s && +s.botMd > deep) deep = +s.botMd; });
        if (_fin(w.perfBotMd) && w.perfBotMd > deep) deep = w.perfBotMd;
        return { survey: w.survey, deepest: deep > 0 ? deep : null, df: M && typeof (G.WTS_wp_integrity || {}).dfOf === 'function' ? G.WTS_wp_integrity.dfOf(M) : M && M.integrity && M.integrity.df };
    }
    function _compute(M) { var R = _rec(M), E = G.WTS_wp_integrity; return !R ? null : E && typeof E.ct === 'function' ? E.ct(R, _opts(M)) : { ok: false, code: 'MISSING_ENGINE', errors: ['The engine is not loaded.'] }; }
    function _box(R, r) {
        var f = function (v) { return _u(v, 'force', 'lbf', 0); }, ft = function (v) { return _u(v, 'length', 'ft', 0, 1); }, p = function (v) { return _u(v, 'pressure', 'psi', 0); }, pg = function (v) { return _u(v, 'pressureG', 'psig', 0); }, i3 = function (v) { return _u(v, 'lengthSmall', 'in', 3, 2); };
        var h = '<div class="rbox" id="ig_ct_box"><div class="rbox-title">Coiled tubing check</div>';
        if (!r.ok) {
            var G0 = G.WTS_ctpipe && G.WTS_ctpipe.GRADES;
            h += _v(r.code === 'REFUSED' ? 'fail' : 'warn', r.code === 'GRADE_YIELD' && G0 ? 'The grade ' + R.grade + ' has ' + p(G0[R.grade]) + ', but ' + p(R.Yp_psi) + ' is typed. Correct one of the two, or choose no grade.' : (r.errors || []).join(' '));
            return h + _row('Result', 'none until this is settled; the entries are kept') + '</div>';
        }
        var by = { bled: ', inside bled to 0 at surface', stripper: ', above the stripper with the atmosphere outside', entered: '' };
        h += _row('String', r.sections.map(function (s) { return i3(s.od_in) + ' × ' + i3(s.wall_in) + ', ' + _wt(s.w) + ', ' + ft(s.bot - s.top); }).join(' + ') + '; ' + (r.use === 'job' ? 'job string' : 'hung') + ', ' + (r.end === 'open' ? 'open end' : 'closed end') + ' at ' + ft(r.bot) + ' MD');
        h += _row('Inputs', (R.grade ? R.grade + ', ' : '') + 'yield ' + p(R.Yp_psi) + '; inside ' + _u(R.inPpg, 'densityLiquid', 'ppg', 2) + ' and ' + pg(R.pIn_psig) + ' at surface; outside ' + _u(R.outPpg, 'densityLiquid', 'ppg', 2) + ' and ' + pg(R.whp_psig) + '; tools ' + f(R.bha_lbf || 0) + '; smallest bore ' + i3(R.hostId_in));
        if (r.injector_lbf !== null) {
            h += _row('Weight at the injector', f(r.injector_lbf)) + _row('Balance depth: the string goes in by its own weight below', r.balance_ft === null ? 'not reached at the end depth' : ft(r.balance_ft) + ' MD');
        }
        h += _row(r.use === 'job' ? 'Axial force at the top of the pipe in the well' : 'Axial force at the hang-off', f(r.surface.Fa) + ' (effective ' + f(r.surface.Feff) + ')') + _row('Von Mises stress there', p(r.surface.vme));
        ['tension', 'triaxial', 'burst', 'collapse'].forEach(function (k) {
            var c = r.checks[k], open = c.verdict === 'needsRating';
            h += _row(KN[k], open ? '⚠ collapse rating needed' : c.sf === null ? 'no load' : SYM[c.verdict] + ' SF ' + _sf(c) + ' against ' + _fmt(c.df, 2) + ' at ' + ft(c.md) + ' MD' + by[c.state]);
        });
        if (r.pull) h += _row('Pull left', r.pull.left === null ? 'none: the pressure alone is over the von Mises limit' : (r.pull.left < 0 ? 'none: over the limit by ' + f(-r.pull.left) : f(r.pull.left)) + ' (at ' + ft(r.pull.md) + ' MD' + by[r.pull.state] + ')');
        h += _row('Stretch against its unloaded length, without temperature', _u(r.stretch_in, 'lengthSmall', 'in', 1, 0));
        if (r.test) h += _row('Free length from the pull test', r.test.ok ? ft(r.test.free_ft) + (r.test.short ? '; reads short because of friction (inclination above 20°)' : '') : 'no number. ' + r.test.text) + _row('Pull test', f(R.test.F1_lbf) + ' to ' + f(R.test.F2_lbf) + ', ' + _u(R.test.stretch_in, 'lengthSmall', 'in', 2, 1));
        h += _v(r.verdict, { ok: 'Every check is within its design factor', warn: 'The factors are met, but see the warnings: no pass is given', needsRating: 'Collapse rating needed: this check is open, never passed', fail: 'At least one check is below its design factor' }[r.verdict] + ' (' + LABEL + ').');
        r.warnings.forEach(function (w) { h += '<div class="wp-v">' + _esc(w.msg) + '</div>'; });
        return h + _row('Method', PROVISIONAL) + '</div>';
    }
    function render(ctx) {
        var M = _model(ctx), R = _rec(M), r = _compute(M), b = ctx && typeof ctx.box === 'function' ? ctx.box('wct') : null, ae = typeof document !== 'undefined' && document ? document.activeElement : null, card = _byId('ig_ct_card');
        if (b) b.innerHTML = r ? _box(R, r) : '';
        if (r && ctx && ctx.state) ctx.state.ct = { verdict: r.ok ? r.verdict : r.code === 'REFUSED' ? 'refused' : 'incomplete', governing: r.ok ? r.governing : null };
        if (card && ST.painted !== JSON.stringify(R) && !(ae && card.contains && card.contains(ae) && ae.id)) { if (!R) ST.open = false; _paint(R); }        // another writer changed it
        return r;
    }
    function notes() {
        return _rec(_model()) ? ['Coiled tubing check: ' + PROVISIONAL + '. Static weight and pressure on the well path, friction left out; a job string also above the stripper, with the atmosphere outside. Not in it: fatigue, bending on the reel and the guide arch, corrosion, welds, H2S, pumping friction, buckling and lock-up. The collapse rating is as entered, without tension and ovality.'] : [];
    }
    function csv() {
        var M = _model(), r = _compute(M); if (!r || !r.ok) return [];
        var n = function (v, d) { return _fin(v) ? String(Math.round(v * Math.pow(10, d)) / Math.pow(10, d)) : ''; };
        return ['Coiled tubing check (' + PROVISIONAL + '; field units)', 'MD ft,TVD ft,OD in,Wall in,p_i psig,p_o psig,Effective lbf,Axial lbf,VME psi'].concat(r.pts.map(function (p) { return [n(p.md, 1), n(p.z, 1), p.s.od_in, p.s.wall_in, n(p.pi, 1), n(p.po, 1), n(p.Feff, 1), n(p.Fa, 1), n(p.vme, 0)].join(','); }));
    }
    function reset() { ST.pick = ST.ask = null; ST.msg = ''; }

    function open() { ST.open = true; _paint(_rec(_model())); return _byId('ig_ct_card'); }
    X.wct = { open: open, tab: 4, tabHtml: tabHtml, render: render, act: act, change: change, notes: notes, csv: csv, reset: reset };
})();
