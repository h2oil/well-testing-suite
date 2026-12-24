// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — the well schematic read for a calculation (window.WTS_schem_take), release 6.1
// docs/V61-PLAN.md sections 3.5 and 8. First user: Circulation hydraulics (49-calc-circ.js).
//
// PURPOSE
//   path(M, o) reads the stored schematic model and answers with the tubing, what hangs inside it, the casing around it and the survey, or refuses with a
//   sentence that names what is missing. It writes nothing, fills nothing from a guess and does not touch storage. Field units (ft, in, bbl).
//   Which strings form the tubing is WTS_schem.flowRuns, the one rule for it.
//
// INTERFACE
//   path(M, {flow: null | 'host' | <sid>, fmt})
//     → {ok:true, name, hash, flow, said:[text], tubing:[{from, to, id_in, od_in, name}], inner:[same shape, sid], innerAtSurface, inject:[{name, od_in,
//        top_ft, bot_ft}], casing:[{from, to, id_in, od_in, name}], packers:[{md, name, set}], closed:[{md, name, inner}],
//        perfs:[{top, bot}], pbtd | null, shoe:{md, name} | null,
//        end:{tubing, inner | null}, survey:[[md, tvd] …] | null, surveyTo | null, tvdAt | null}
//     → {ok:false, code, text, choices?}
//        codes: NO_STRING, NO_HEAD (flowRuns), ASK_FLOW (a string inside and no flow said: choices [{flow, text}]), BESIDE, NO_PIPE, NO_SIZE, NO_ENGINE
//     tubing   end to end from 0. Where one string stands inside the other (a join of flowRuns) a section has the ID of the inner and the OD of the outer pipe: the
//              annulus is the space around the outer one (said). A string that hangs in the wellhead starts at 0 (said); one that starts deeper than HEAD_ZONE_FT is refused
//     inner    every permanent string and every job string (coiled tubing) inside that tubing, whatever flow says; a size that is not entered is null, and refused
//              when flow is that string. An injection string (inject) is never in it: it is in `inject` and said with its share of the volume
//     casing   the innermost casing at each depth. Depths without a casing, or where the innermost one has no ID, are left out (the second is said)
//     packers  those on the tubing, md = the top of the packer, set:false when the schematic says that it is not set
//     closed   plugs and check valves, and valves drawn closed, in the tubing or (inner:true) in a string inside it: what shuts the bore
//     perfs: open ones only. pbtd: the plug-back depth entered
//     survey   ≤ 60 points from 0 to the deepest of the string ends and the last station; the ends are points of it. null without a survey: TVD = MD is
//              never filled in. surveyTo = the last station; below it the last direction is carried on (said)
//     hash     of the numbers of tubing, inner, inject, casing down to the string end, set packers, what is closed, and survey
//   through(p)    → {ok:true, rows:[{from, to, id_in, od_in}]}   down the string inside with the space around it shut: the smallest bore at each depth, the OD of
//                   the tubing (below the end of the tubing the pipe that is there) | {ok:false, code, text}
//   merge(rows)   → rows that follow on with one ID (and OD) made one
//   volume(rows)  → bbl: the sum of ID² L / 1029.4. Tools count as pipe of the run they stand in
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var EPS = 1e-6, HEAD_ZONE_FT = 200, HANG_FT = 1.5, POINTS = 60, BBL = 1029.4;

    // what shuts the bore: always, unless it is drawn unset | only when it is drawn closed (the rule of `blocks` in 49-calc-schem-checks.js)
    var PLUG_SYMS = { plug: 1, standing: 1, checkv: 1 }, VALVE_SYMS = { sssv: 1, sssv_wr: 1, injv: 1, tester: 1, lubricator: 1, sstt: 1, shearout: 1 };

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _r3(v) { return _fin(v) ? Math.round(v * 1000) / 1000 : null; }
    function _text(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n || 40); }
    function _no(code, text, choices) { var r = { ok: false, code: code, text: text.length > 299 ? text.slice(0, 296) + '\u2026' : text }; if (choices) r.choices = choices; return r; }
    function _F(o) { var f = o && o.fmt; if (!(f && typeof f.depth === 'function')) f = G.WTS_schem_fmt; return f && typeof f.depth === 'function' ? f : null; }
    function _hash(s) {
        var A = G.PRiSM_autoInterp, R = G.WTS_runSnap;
        if (A && typeof A.hash16 === 'function') return A.hash16(s);
        return R && typeof R.sha256 === 'function' ? R.sha256(s).slice(0, 16) : '';
    }
    function _noSize(a) {
        var od = a.some(function (g) { return !(g.od_in > 0); }), id = a.some(function (g) { return !(g.id_in > 0); });
        return od && id ? 'no OD and ID entered' : (od ? 'no OD entered' : (id ? 'no ID entered' : 'an ID that is not smaller than its OD'));
    }
    function _bad(g) { return !(g.id_in > 0 && g.od_in > g.id_in); }

    // the pipe sizes of one string from top to bottom: a tool counts as pipe of its run, a tool between two sizes belongs to the lower one
    function _sizes(S, s, d) {
        var out = [], cur = null, pend = null, P = s.pipe || {};
        s.rows.forEach(function (r, i) {
            var top = d.rows[i].top, od, id;
            if (!S.kindInfo(r.kind, s.role).pipe) { if (cur && pend === null) pend = top; return; }
            od = _fin(r.od_in) ? r.od_in : (_fin(P.od_in) ? P.od_in : null); id = _fin(r.id_in) ? r.id_in : (_fin(P.id_in) ? P.id_in : null);
            if (cur && cur.od_in === od && cur.id_in === id) { pend = null; return; }
            var from = cur ? (pend !== null ? pend : top) : d.top;
            if (cur) cur.to = from;
            cur = { from: from, to: d.bot, id_in: id, od_in: od, name: _text(s.name) }; out.push(cur); pend = null;
        });
        return out;
    }
    // one run of the flow path, cut where it stands inside the other string of a join: there the flow is in the inner pipe and the annulus around the outer one, so
    // the section has the ID of the inner and the OD of the outer pipe (review of 6.1, N1)
    function _around(S, D, byId, r, joins) {
        var out = [{ from: r.from, to: r.to, id_in: r.id_in, od_in: r.od_in, name: _text(r.name) }];
        joins.forEach(function (j) {
            if (j.inner !== r.sid) return;
            var o = byId[j.inner === j.upper ? j.lower : j.upper];
            _sizes(S, o, D.byString[o.id]).forEach(function (z) {
                var a = Math.max(z.from, j.from), b = Math.min(z.to, j.to);
                if (b > a + EPS) out = out.reduce(function (n, g) {
                    var lo = Math.max(a, g.from), hi = Math.min(b, g.to), put = function (from, to, od) { if (to > from + EPS) n.push({ from: from, to: to, id_in: g.id_in, od_in: od, name: g.name }); };
                    if (!(hi > lo + EPS)) { n.push(g); return n; }
                    put(g.from, lo, g.od_in); put(lo, hi, z.od_in); put(hi, g.to, g.od_in); return n;
                }, []);
            });
        });
        return out;
    }
    // the innermost casing at each depth, down to the deepest one
    function _casing(S, M, D, F, said) {
        var all = [], cut = [], out = [], miss = {};
        M.strings.forEach(function (s) {
            if (s.role !== 'casing' || !s.rows.length) return;
            var z = _sizes(S, s, D.byString[s.id]);
            // the casing hangs in the same wellhead as the tubing
            if (z.length && s.kind !== 'liner' && s.kind !== 'slotted' && z[0].from <= HEAD_ZONE_FT) z[0].from = 0;
            z.forEach(function (g) { all.push(g); cut.push(g.from, g.to); });
        });
        cut = cut.sort(function (a, b) { return a - b; }).filter(function (z, i, a) { return !i || z - a[i - 1] > EPS; });
        for (var k = 0; k + 1 < cut.length; k++) {
            var mid = 0.5 * (cut[k] + cut[k + 1]), best = null, w = Infinity;
            all.forEach(function (g) { if (g.from > mid || g.to < mid) return; var b = _fin(g.id_in) ? g.id_in : (_fin(g.od_in) ? g.od_in : Infinity); if (!best || b <= w) { best = g; w = b; } });
            if (!best) continue;
            if (!(best.id_in > 0)) { miss[best.name] = 1; continue; }
            var last = out[out.length - 1];
            if (last && Math.abs(last.to - cut[k]) <= EPS && last.id_in === best.id_in && last.od_in === best.od_in && last.name === best.name) last.to = cut[k + 1];
            else out.push({ from: cut[k], to: cut[k + 1], id_in: best.id_in, od_in: best.od_in, name: best.name });
        }
        Object.keys(miss).forEach(function (n) { said.push(n + ' has no ID entered: the casing is not known where it is the innermost one.'); });
        return out;
    }
    function _survey(S, M, ends, F, said) {
        var none = { pts: null, to: null, at: null };
        if (!_isObj(M.survey) || typeof S.ctxOf !== 'function') return none;
        var c = S.ctxOf(M, null), f = c.tvdAt, p = c.path || {}, td = _fin(p.tdMd) ? p.tdMd : 0, end = Math.max.apply(null, ends), far = Math.max(end, td), at = {}, k, st;
        if (typeof f !== 'function' || !ends.every(function (z) { return _fin(f(z)); })) { said.push('The survey of the schematic could not be used.'); return none; }
        function put(z) { var t = f(z); if (_fin(t)) at[_r3(z)] = _r3(t); }
        [0, far].concat(ends).forEach(put);
        st = Array.isArray(p.stations) ? p.stations.filter(function (z) { return z > 0 && z < far; }) : [];
        if (st.length <= 40) st.forEach(put);
        for (var n = POINTS - Object.keys(at).length, i = 1; i <= n; i++) put(far * i / (n + 1));
        k = Object.keys(at).map(Number).sort(function (a, b) { return a - b; });
        if (td > 0 && end > td + 0.5 && F) said.push('The survey ends at ' + F.depth(td) + ': below it its last direction is carried on.');
        return { pts: k.map(function (z) { return [z, at[z]]; }), to: td > 0 ? td : null, at: f };
    }

    function path(M, o) {
        o = o || {};
        var S = G.WTS_schem, F = _F(o), said = [], flow = o.flow == null || o.flow === '' ? null : o.flow;
        if (!S || typeof S.flowRuns !== 'function' || typeof S.depths !== 'function' || !F) return _no('NO_ENGINE', 'The well schematic engine is not loaded.');
        if (!_isObj(M) || !Array.isArray(M.strings) || !M.strings.length) return _no('NO_STRING', 'There is no well schematic yet.');
        function dep(z) { return F.depth(z); }
        var R = S.flowRuns(M, { flow: flow, fmt: o.fmt });
        if (!R.ok) return _no(R.code, R.text);
        var D = S.depths(M, null), byId = {}, on = {};
        M.strings.forEach(function (s) { byId[s.id] = s; });
        if (R.beside.length) {
            var b = byId[R.beside[0]], near = typeof S.nest === 'function' ? S.nest(M)[b.id] : null, a = R.runs[0].name;
            return _no('BESIDE', _text(b.name) + ' and ' + _text(near && byId[near.host] ? byId[near.host].name : a) + ' stand side by side in the drawing: this calculation takes one string.' +
                (near ? ' If one hangs inside the other, say so on the schematic.' : ''));
        }
        R.runs.forEach(function (r) { on[r.sid] = 1; });
        // the tubing from 0, end to end
        var tub = [], top;
        R.runs.forEach(function (r) { tub = tub.concat(_around(S, D, byId, r, R.joins)); });
        top = tub[0].from;
        R.joins.forEach(function (j) {
            var L = F.len(j.to - j.from);
            said.push(_text(byId[j.inner].name) + ' stands ' + L + ' inside ' + _text(byId[j.inner === j.upper ? j.lower : j.upper].name) + ': over the shared ' + L + ' the bore is that of the inner pipe and the annulus is the space around the outer one.');
        });
        if (top > HEAD_ZONE_FT) return _no('NO_PIPE', tub[0].name + ' starts at ' + dep(top) + ' and no string leads to it from the wellhead.');
        for (var i = 1; i < tub.length; i++) if (tub[i].from - tub[i - 1].to > 0.01) return _no('NO_PIPE', 'There is no pipe between ' + tub[i - 1].name + ', which ends at ' + dep(tub[i - 1].to) + ', and ' + tub[i].name + ', which starts at ' + dep(tub[i].from) + '.');
        if (top > 0.5) said.push(tub[0].name + ' hangs in the wellhead at ' + dep(top) + ': its first section is taken from 0.');
        tub[0].from = 0;
        // what hangs inside it
        var ins = [], inj = [], inner = [], atTop = false;
        M.strings.forEach(function (s) { if (s.role === 'tubing' && s.in && on[s.in] && s.rows.length) (s.inject ? inj : ins).push(s); });
        ins.sort(function (p, q) { return p.top_ft - q.top_ft; });
        if (flow && flow !== 'host' && !ins.some(function (s) { return s.id === flow; })) return _no('NO_STRING', 'There is no string "' + _text(flow, 20) + '" inside this tubing.');
        if (ins.length && !flow) return _no('ASK_FLOW', _text(ins[0].name) + ' stands inside ' + _text(byId[ins[0].in].name) + ': say whether the flow goes through it, or is worked out for the tubing alone.',
            ins.map(function (s) { return { flow: s.id, text: 'Through ' + _text(s.name) + ', the space around it is shut' }; }).concat([{ flow: 'host', text: 'The tubing alone' }]));
        for (i = 0; i < ins.length; i++) {
            var s = ins[i], d = D.byString[s.id], z = _sizes(S, s, d), up = d.top <= D.byString[s.in].top + HANG_FT && D.byString[s.in].top <= HEAD_ZONE_FT, miss = z.filter(_bad);
            if (!z.length) z = [{ from: d.top, to: d.bot, id_in: null, od_in: null, name: _text(s.name) }], miss = z;
            if (flow === s.id && miss.length) return _no('NO_SIZE', _text(s.name) + ' has ' + _noSize(miss) + ' from ' + dep(miss[0].from) + ' to ' + dep(miss[0].to) + ': enter it first.');
            if (up) { z[0].from = 0; atTop = true; }
            z.forEach(function (g) { g.sid = s.id; inner.push(g); });
        }
        var injected = inj.map(function (q) {
            var e = D.byString[q.id], od = _sizes(S, q, e).map(function (g) { return g.od_in; }), w = od.length && od.every(_fin) ? Math.max.apply(null, od) : null, x = { name: _text(q.name), od_in: w, top_ft: e.top, bot_ft: e.bot };
            said.push('The injection string ' + x.name + ', ' + dep(e.top) + ' to ' + dep(e.bot) + ', is not taken' + (w ? ': it takes up ' + _vol(w * w * (e.bot - e.top) / BBL) + ' of the tubing volume.' : ', and it has no OD entered.'));
            return x;
        });
        // casing, packers, perforations, plug-back depth, shoe
        var cas = _casing(S, M, D, F, said), packers = [], closed = [], shoe = null, pb = (Array.isArray(M.plugs) ? M.plugs : []).filter(function (p) { return p && p.kind === 'pbtd' && _fin(p.top_ft); })[0];
        M.strings.forEach(function (q) {
            var e = D.byString[q.id];
            var isIn = ins.indexOf(q) !== -1;
            if (on[q.id] || isIn) q.rows.forEach(function (r, j) {
                var I = S.kindInfo(r.kind, q.role), y = I.sym || r.kind, md = e.rows[j].top;
                if (on[q.id] && I.packer && I.seals) packers.push({ md: md, name: _text(r.name), set: r.state !== 'unset' });
                if (r.state !== 'unset' && (PLUG_SYMS[y] === 1 || (VALVE_SYMS[y] === 1 && r.state === 'closed'))) closed.push({ md: md, name: _text(r.name), inner: isIn });
            });
            if (q.role === 'casing' && q.rows.length && (!shoe || e.bot > shoe.md)) shoe = { md: e.bot, name: _text(q.name) };
        });
        packers.sort(function (p, q) { return p.md - q.md; }); closed.sort(function (p, q) { return p.md - q.md; });
        var perfs = (Array.isArray(M.perfs) ? M.perfs : []).filter(function (p) { return p && (p.status == null || p.status === 'open') && _fin(p.top_ft) && _fin(p.bot_ft); })
            .map(function (p) { return { top: p.top_ft, bot: p.bot_ft }; }).sort(function (p, q) { return p.top - q.top; });
        var end = { tubing: tub[tub.length - 1].to, inner: inner.length ? Math.max.apply(null, inner.map(function (g) { return g.to; })) : null }, ends = end.inner === null ? [end.tubing] : [end.tubing, end.inner], low = Math.max.apply(null, ends);
        var sv = _survey(S, M, ends, F, said);
        function key(a) { return a.map(function (g) { return [_r3(g.from), _r3(g.to), _r3(g.id_in), _r3(g.od_in)]; }); }
        var h = _hash(JSON.stringify([key(tub), key(inner), key(cas.filter(function (g) { return g.from < low; }).map(function (g) { return { from: g.from, to: Math.min(g.to, low), id_in: g.id_in, od_in: g.od_in }; })),
            injected.map(function (x) { return [_r3(x.od_in), _r3(x.top_ft), _r3(x.bot_ft)]; }), sv.pts,
            packers.filter(function (x) { return x.set; }).map(function (x) { return _r3(x.md); }), closed.map(function (x) { return [_r3(x.md), x.inner ? 1 : 0]; })]));
        return { ok: true, name: _text(_isObj(M.doc) && M.doc.title, 80) || 'Well schematic', hash: h, flow: ins.length ? flow : null, said: said, tubing: tub, inner: inner, innerAtSurface: atTop, inject: injected, casing: cas,
                 packers: packers, closed: closed, perfs: perfs, pbtd: pb ? pb.top_ft : null, shoe: shoe, end: end, survey: sv.pts, surveyTo: sv.to, tvdAt: sv.at };
    }
    // a volume in the unit of the reader
    function _vol(bbl) {
        var U = G.WTS_units, m = U && typeof U.getSystem === 'function' && U.getSystem() === 'metric', v = m ? bbl * 0.158987294928 : bbl;
        v = Math.round(v * 1000) / 1000;
        return (G.WTS_fmtNum ? G.WTS_fmtNum(v, 0, m ? 3 : 2) : v.toFixed(m ? 3 : 2)) + (m ? ' m\u00b3' : ' bbl');
    }
    function _at(a, mid) { var b = null; a.forEach(function (g) { if (g.from <= mid && g.to >= mid && (!b || g.id_in < b.id_in)) b = g; }); return b; }
    function through(p) {
        if (!p || !p.ok || !p.inner.length) return _no('NO_STRING', 'There is no string inside the tubing.');
        var miss = p.inner.filter(_bad);
        if (miss.length) return _no('NO_SIZE', miss[0].name + ' has ' + _noSize(miss) + ': enter it on the schematic first.');
        var cut = [], out = [];
        p.tubing.concat(p.inner).forEach(function (g) { cut.push(g.from, g.to); });
        cut = cut.sort(function (a, b) { return a - b; }).filter(function (z, i, a) { return !i || z - a[i - 1] > EPS; });
        for (var k = 0; k + 1 < cut.length; k++) {
            var mid = 0.5 * (cut[k] + cut[k + 1]), t = _at(p.tubing, mid), n = _at(p.inner, mid);
            if (!t && !n) return _no('NO_PIPE', 'There is no pipe at one depth of the string.');
            out.push({ from: cut[k], to: cut[k + 1], id_in: t && n ? Math.min(t.id_in, n.id_in) : (t || n).id_in, od_in: (t || n).od_in });
        }
        return { ok: true, rows: merge(out) };
    }
    function merge(rows) {
        var out = [];
        rows.forEach(function (g) {
            var l = out[out.length - 1];
            if (l && Math.abs(l.to - g.from) <= 0.01 && Math.abs(l.id_in - g.id_in) <= 0.0005 && Math.abs(l.od_in - g.od_in) <= 0.0005) l.to = g.to;
            else out.push({ from: g.from, to: g.to, id_in: g.id_in, od_in: g.od_in });
        });
        return out;
    }
    function volume(rows) { return rows.reduce(function (a, g) { return a + g.id_in * g.id_in / BBL * (g.to - g.from); }, 0); }

    G.WTS_schem_take = { VERSION: '1.0.0', POINTS: POINTS, path: path, through: through, merge: merge, volume: volume };
})();
// === SELF-TEST ===
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, T = G.WTS_schem_take;
    var v = T.volume([{ from: 0, to: 7600, id_in: 2.992, od_in: 3.5 }]);
    if (Math.abs(v - 66.09) > 0.01) console.error('[schem-take] self-test: ' + v);
    else console.log('[schem-take] self-test ok');
})();
