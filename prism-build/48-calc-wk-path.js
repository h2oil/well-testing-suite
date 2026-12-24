// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — the path of a well for the bullhead, from the well schematic (window.WTS_wk_path), release 6.2
// docs/V62-PLAN.md sections 3.1, 3.2 and 6.5. User: Well Kill & Bullhead (48-calc-wellkill.js; "Take from the schematic").
//
// PURPOSE
//   fromTake(T, M, o) turns what WTS_schem_take.path read (T) and the schematic model (M) into the sections that a bullhead fills: tubing to the packer, tailpipe,
//   casing to the plug-back depth, with one bore each, and the true vertical depths. It asks what the drawing leaves open, refuses what the page cannot work out,
//   and never fills in a value. Pure: T and M are read, never changed; no DOM, no storage. Field units (MD and TVD in ft, bores in inches).
//   M is needed because T holds only what shuts the bore, not what is open in the wall of the pipe, and cannot tell "no survey" from "a survey that could not be used".
//
// INTERFACE
//   fromTake(T, M, {flow, packer:<md> | null, confirmed:[key …], fmt})
//     → {ok:true, path, rec, said:[text]}                                  path = section 3.1 of the plan, rec = the record wk_path of section 3.2
//     → {ok:false, code:'ASK', asks:[{key, text, choices?}]}               every open question at once; a choice (string inside, packer) comes first, alone
//     → {ok:false, code, text}                                             refused. Codes: those of WTS_schem_take, NO_ENGINE, BOTH, NO_PACKER, NO_PERFS, END, CLOSED,
//                                                                          PORT, PERFS, PLUG, PBTD, CASING, FIT, SURVEY, TOO_BIG
//   ports(M, F, fmt) → [{md, name, kind, sid, state:'open' | 'live' | null}]   what is open, may be open or holds a gas-lift valve in the wall of the strings of the flow
//     path (F = WTS_schem.flowRuns(M, …)), of the strings inside them and of the casing; by depth. Closed ones and dummies are left out; null = the drawing does not say
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var EPS = 1e-6, FIT = 0.02, CAP = 6000;

    // openings in the wall of a pipe, by drawing symbol: open or closed by the state of the row | always open | with a gas-lift valve
    var GATE = { sleeve: 1, icv: 1, circsub: 1, fracsleeve: 1, toevalve: 1, dvtool: 1 }, HOLES = { perfpup: 1, screen: 1, screen_mesh: 1, slotted: 1, icd: 1, esp_intake: 1, gasanchor: 1 };
    // valves in the bore (the list of 49-calc-schem-take.js), and what closes the end of a string, or its bore where it stands in it
    var VALVES = { sssv: 1, sssv_wr: 1, injv: 1, tester: 1, lubricator: 1, sstt: 1, shearout: 1 }, CLOSED_END = { bullplug: 1, tcpgun: 1, firinghead: 1, esp_sensor: 1, esp_motor: 1, bridgeplug: 1, retainer: 1, fish: 1 };
    var PUMPS = { esp_pump: 1, rodpump: 1, pcp: 1, jetpump: 1, plunger: 1 }, PLUG_NAMES = { bridge: 'Bridge plug', cement: 'Cement plug', retainer: 'Cement retainer', sand: 'Sand plug', fish: 'Lost tool' };

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _r3(v) { return _fin(v) ? Math.round(v * 1000) / 1000 : null; }
    function _text(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n || 40); }
    // a report takes the warning lines under 300 characters, their mark included
    function _clip(t) { return t.length > 290 ? t.slice(0, 289) + '\u2026' : t; }
    function _no(code, text) { return { ok: false, code: code, text: _clip(text) }; }
    function _bytes(t) { try { return unescape(encodeURIComponent(t)).length; } catch (e) { return t.length * 3; } }
    function _capOf(id) { return G.WTS_tubulars.capacity(id); }
    function _hash(s) { var R = G.WTS_runSnap; return R && typeof R.sha256 === 'function' ? String(R.sha256(s)).slice(0, 16) : ''; }
    function _sym(S, r, role) { var I = S.kindInfo(r.kind, role); return I.sym || String(r.kind || '').toLowerCase(); }

    function ports(M, F, fmt) {      // eslint-disable-line no-unused-vars
        var S = G.WTS_schem, on = {}, out = [], D;
        if (!S || typeof S.depths !== 'function' || !_isObj(M) || !Array.isArray(M.strings) || !F || !F.ok) return out;
        F.runs.forEach(function (r) { on[r.sid] = 1; });
        D = S.depths(M, null);
        M.strings.forEach(function (s) {
            if (s.role === 'tubing' ? s.inject || !(on[s.id] || (s['in'] && on[s['in']])) : s.role !== 'casing') return;
            s.rows.forEach(function (r, i) {
                var y = _sym(S, r, s.role), st;
                if (HOLES[y]) st = 'open';
                else if (GATE[y]) { if (r.state === 'closed') return; st = r.state === 'open' ? 'open' : null; }
                else if (y === 'glm') { if (r.state === 'dummy') return; st = 'live'; }
                else if (y === 'spm') { if (r.state === 'dummy') return; st = r.state === 'live' ? 'live' : null; }
                else return;
                out.push({ md: D.byString[s.id].rows[i].top, name: _text(r.name) || S.kindInfo(r.kind, s.role).name, kind: r.kind, sid: s.id, state: st });
            });
        });
        return out.sort(function (a, b) { return a.md - b.md; });
    }

    // rows that follow on and are alike made one
    function _join(rows, keys) {
        var out = [];
        rows.forEach(function (g) { var l = out[out.length - 1]; if (l && Math.abs(l.to - g.from) <= EPS && keys.every(function (k) { return l[k] === g[k]; })) l.to = g.to; else out.push(Object.assign({}, g)); });
        return out;
    }
    function _cuts(a) { return a.sort(function (x, y) { return x - y; }).filter(function (z, i, b) { return !i || z - b[i - 1] > EPS; }); }
    function _at(rows, mid) { return rows.filter(function (g) { return g.from <= mid && g.to >= mid; })[0] || null; }

    function fromTake(T, M, o) {
        o = o || {};
        var S = G.WTS_schem, X = G.WTS_schem_take, L = G.WTS_schem_lib, F = o.fmt && typeof o.fmt.depth === 'function' ? o.fmt : G.WTS_schem_fmt, conf = Array.isArray(o.confirmed) ? o.confirmed : [], asks = [], kept = [], said = [];
        if (!S || !X || !F || !G.WTS_tubulars || typeof S.flowRuns !== 'function') return _no('NO_ENGINE', 'The well schematic engine is not loaded.');
        if (!T) return _no('NO_ENGINE', 'The well schematic could not be read.');
        function dep(z) { return F.fmt(F.dv(z, 'length'), 0, 2) + ' ' + F.lab('length', 'ft'); }
        function dia(z) { return F.dia(z); }
        function vol(z) { return F.fmt(F.dv(z, 'volume'), F.metric() ? 3 : 2, F.metric() ? 3 : 2) + ' ' + F.lab('volume', 'bbl'); }
        function place(p) { return p.name + ' at ' + dep(p.md); }
        // a statement that the user confirms; confirmed, it is an assumption of the record and the report
        function ask(key, text, taken) { if (conf.indexOf(key) === -1) asks.push({ key: key, text: _clip(text) }); else { kept.push(key); said.push(_clip(taken || text)); } }
        if (!T.ok) {
            if (T.code !== 'ASK_FLOW') return _no(T.code, T.text);
            return { ok: false, code: 'ASK', asks: [{ key: 'flow', text: T.text, choices: (T.choices || []).concat([{ flow: 'both', text: 'Down both, the space around it is open' }]) }] };
        }
        var inside = T.inner.length > 0, through = inside && T.flow !== 'host' && o.flow !== 'both', W = null, names = {};
        T.inner.forEach(function (g) { names[g.name] = 1; });
        var inn = Object.keys(names).join(' and ');
        if (through || o.flow === 'both') { W = X.through(T); if (!W.ok) return _no(W.code, W.text); }
        if (o.flow === 'both') {
            var c = [], sum = 0; T.tubing.concat(T.inner).forEach(function (g) { c.push(g.from, g.to); }); c = _cuts(c);
            for (var q = 0; q + 1 < c.length; q++) {
                var m0 = 0.5 * (c[q] + c[q + 1]), t0 = _at(T.tubing, m0), n0 = _at(T.inner, m0);
                sum += (c[q + 1] - c[q]) * (t0 ? _capOf(t0.id_in) + (n0 ? _capOf(n0.id_in) - _capOf(n0.od_in) : 0) : _capOf(n0.id_in));
            }
            return _no('BOTH', 'Down both, ' + inn + ' and the space around it, is not worked out here: the two ways hold ' + vol(sum) + ' to the end of the tubing, and how much goes down each is not known. Choose one of them.');
        }

        // ── the packer, the perforations and the end of the string ──
        var packers = T.packers.filter(function (p) { return p.set; }), pk = null, perfs = T.perfs, runs = S.flowRuns(M, { flow: T.flow, fmt: o.fmt }), D = S.depths(M, null), byId = {};
        if (!runs.ok) return _no(runs.code, runs.text);
        M.strings.forEach(function (s) { byId[s.id] = s; });
        if (!packers.length) return _no('NO_PACKER', 'No set packer on the tubing: this page bullheads below a packer.');
        if (!perfs.length) return _no('NO_PERFS', 'The schematic has no open perforations: there is no depth to displace the fluid to.');
        var top = Math.min.apply(null, perfs.map(function (p) { return p.top; })), bot = Math.max.apply(null, perfs.map(function (p) { return p.bot; }));
        // the strings that hold the flow (the string inside when the flow goes through it), the pipe rows from 0 to the end of the way down, and that end
        var on = {}, tail = null; runs.runs.forEach(function (r) { on[r.sid] = 1; if (!tail || r.to > tail.to) tail = r; });
        var flowIn = through ? M.strings.filter(function (s) { return s['in'] && on[s['in']] && !s.inject && s.rows.length; }) : [];
        var pipe = (through ? W.rows : T.tubing).map(function (g) {
            var mid = 0.5 * (g.from + g.to), n = through ? _at(T.inner, mid) : null, t = _at(T.tubing, mid);
            return { from: g.from, to: g.to, id_in: g.id_in, od_in: g.od_in, name: (n || t || g).name };
        });
        pipe.forEach(function (g, i) { if (i) g.from = pipe[i - 1].to; });      // end to end: the reader lets a gap of 0.01 ft pass
        var end = pipe[pipe.length - 1].to;
        var ends = [byId[tail.sid]].concat(flowIn), shut = null;
        ends.forEach(function (s) { var r = s.rows[s.rows.length - 1]; if (!shut && CLOSED_END[_sym(S, r, s.role)]) shut = { name: _text(r.name), md: D.byString[s.id].rows[s.rows.length - 1].top, s: s }; });
        if (shut) return _no('END', place(shut) + ' closes the end of ' + _text(shut.s.name) + ': no fluid leaves there.');
        if (packers.length > 1) {
            pk = packers.filter(function (p) { return _fin(o.packer) && Math.abs(p.md - o.packer) <= FIT; })[0];
            if (!pk) return { ok: false, code: 'ASK', asks: [{ key: 'packer', text: 'The tubing has ' + packers.length + ' set packers: below which one is the well bullheaded?', choices: packers.map(function (p) { return { packer: p.md, text: place(p) }; }) }] };
        } else pk = packers[0];

        // ── what shuts the way, and what is open on it ──
        var shuts = T.closed.filter(function (p) { return !p.inner || through; });
        if (shuts.length) return _no('CLOSED', place(shuts[0]) + (shuts.length > 1 ? ' and ' + (shuts.length - 1) + ' more shut' : ' shuts') + ' the bore: the fluid is not pumped past it.');
        var cas = T.casing, inCasing = function (p) { var g = _at(cas, p.md + EPS), s = byId[p.sid]; return s.role === 'casing' && p.md > end - EPS && p.md < top - EPS && g && g.name === _text(s.name); };
        // valves in the bore whose state is not entered and that are drawn closed; what closes the bore though it is no plug of the nipples; pumps; a downhole choke
        ends.concat(M.strings.filter(function (s) { return (on[s.id] && s.id !== tail.sid) || s.role === 'casing'; })).forEach(function (s) {
            s.rows.forEach(function (r, i) {
                var y = _sym(S, r, s.role), e = L && typeof L.entry === 'function' ? L.entry(r.kind) : null, p = { name: _text(r.name), md: D.byString[s.id].rows[i].top, sid: s.id };
                if (s.role === 'casing') { if (!inCasing(p)) return; if (VALVES[y] && r.state === 'closed') { p.casing = true; shuts.push(p); return; } }
                if (CLOSED_END[y] && r.state !== 'unset') { p.casing = s.role === 'casing'; shuts.push(p); return; }
                if (y === 'choke_dh') said.push(place(p) + ' narrows the way: its pressure drop is not in the friction.');
                if (VALVES[y] && r.state !== 'open' && r.state !== 'closed' && r.state !== 'unset' && e && Array.isArray(e.states) && e.states[0] === 'closed')
                    ask('valve:' + _r3(p.md), 'The drawing does not say whether ' + place(p) + ' is open or closed. It is taken as open.', place(p) + ' is taken as open: the drawing does not say.');
                if (PUMPS[y]) ask('pump:' + _r3(p.md), place(p) + ' stands in the way of the fluid. It is taken as letting the fluid down.');
            });
        });
        if (shuts.length) return _no('CLOSED', place(shuts[0]) + ' shuts the ' + (shuts[0].casing ? 'casing' : 'bore') + ': the fluid is not pumped past it.');
        var P = ports(M, runs, F), use = P.filter(function (p) { var s = byId[p.sid]; return s.role === 'casing' ? inCasing(p) : on[s.id] || through; }), up = use.filter(function (p) { return p.md < pk.md - EPS; }), low = use.filter(function (p) { return p.md >= pk.md - EPS; });
        var open = up.filter(function (p) { return p.state === 'open'; }), live = up.filter(function (p) { return p.state === 'live'; });
        if (open.length) return _no('PORT', place(open[0]) + ' is open: the fluid leaves the tubing there' + (open.length > 1 ? ' (and at ' + open.slice(1, 4).map(function (p) { return dep(p.md); }).join(', ') + (open.length > 4 ? ' and more' : '') + ')' : '') + '. That is not worked out here.');
        if (live.length) ask('live', live.length === 1 ? 'The gas-lift valve at ' + dep(live[0].md) + ' is taken as holding: its check valve stops fluid from the tubing.'
            : 'The gas-lift valves at ' + F.fmt(F.dv(live[0].md, 'length'), 0, 2) + ' to ' + dep(live[live.length - 1].md) + ' (' + live.length + ') are taken as holding: their check valves stop fluid from the tubing.');
        function unknown(p) { return p.kind === 'spm' ? ' holds a gas-lift valve or a dummy' : ' is open or closed'; }
        up.concat(low.filter(function (p) { return byId[p.sid].role === 'casing'; })).forEach(function (p) {
            if (p.state === null) ask('state:' + _r3(p.md), 'The drawing does not say whether ' + place(p) + unknown(p) + '. It is taken as closed.', place(p) + ' is taken as closed: the drawing does not say.');
        });
        low.forEach(function (p) {
            var to = byId[p.sid].role === 'casing' ? 'the top perforation' : 'the end of the tubing';
            if (p.state === 'open') said.push(_clip('Fluid also leaves at ' + dep(p.md) + ' (' + p.name + '): the volume is taken to ' + to + '.'));
            else if (p.state === null && byId[p.sid].role !== 'casing' && p.kind !== 'spm') said.push(_clip('Fluid can also leave at ' + dep(p.md) + ' (' + p.name + ', the drawing does not say whether it is open): the volume is taken to ' + to + '.'));
        });
        // ── the perforations, the plug-back depth and what stands in the casing ──
        var over = perfs.filter(function (p) { return p.top < Math.max(pk.md, end) - EPS; })[0], pb = _fin(T.pbtd) ? T.pbtd : null;
        if (over) return _no('PERFS', 'The open perforations at ' + dep(over.top) + ' to ' + dep(over.bot) + ' lie above ' + (over.top < pk.md - EPS ? 'the packer at ' + dep(pk.md) : 'the end of the tubing at ' + dep(end)) + ': fluid leaves there, and that is not worked out here.');
        if (perfs.length > 1) said.push(_clip('The schematic has ' + perfs.length + ' open intervals (' + perfs.slice(0, 5).map(function (p) { return dep(p.top) + ' to ' + dep(p.bot); }).join('; ') + (perfs.length > 5 ? ' \u2026' : '') + '): taken as one, ' + dep(top) + ' to ' + dep(bot) + '.'));
        if (pb !== null && pb < bot - EPS) return _no('PBTD', 'The plug-back depth of ' + dep(pb) + ' lies above the bottom of the open perforations at ' + dep(bot) + ': correct the schematic first.');
        var plug = (Array.isArray(M.plugs) ? M.plugs : []).filter(function (p) { return p && PLUG_NAMES[p.kind] && _fin(p.top_ft) && p.top_ft < bot - EPS && (_fin(p.bot_ft) ? p.bot_ft : p.top_ft) > end - EPS; })[0];
        if (plug) return _no('PLUG', (_text(plug.name) || PLUG_NAMES[plug.kind]) + ' at ' + dep(plug.top_ft) + ' stands in the casing above the bottom perforation: the fluid is not pumped past it.');
        if (pb === null) said.push('The schematic has no plug-back depth: enter the PBTD on this page.');

        // ── the casing from the end of the string to the plug-back depth, and around the string ──
        var below = [], at = end, floor = pb === null ? bot : pb;
        cas.forEach(function (g) { var a = Math.max(g.from, end), b = pb === null ? g.to : Math.min(g.to, pb); if (b > a + EPS && a <= at + 0.01) { below.push({ from: at, to: b, id_in: g.id_in, od_in: g.od_in, name: g.name }); at = b; } });
        if (pb !== null && below.length && Math.abs(at - pb) <= 0.01) below[below.length - 1].to = pb;
        if (at < floor - 0.01) return _no('CASING', 'The schematic has no casing with a known bore from ' + dep(at) + ' to ' + dep((cas.filter(function (g) { return g.from > at + 0.01; })[0] || { from: floor }).from) + ' (open hole, or a size that is not entered): the volume there is not known.');
        var ring = [], cut = [0, end]; pipe.concat(cas).forEach(function (g) { cut.push(g.from, g.to); }); cut = _cuts(cut.filter(function (z) { return z >= 0 && z <= end; }));
        for (var k = 0; k + 1 < cut.length; k++) { var mid = 0.5 * (cut[k] + cut[k + 1]), g2 = _at(cas, mid), g1 = _at(pipe, mid); ring.push({ from: cut[k], to: cut[k + 1], d2_in: g2 ? g2.id_in : null, d1_in: g1.od_in, casing: g2 ? g2.name : '', pipe: g1.name }); }
        var tight = ring.filter(function (g) { return g.d2_in !== null && !(g.d1_in < g.d2_in); })[0], bare = _join(ring.filter(function (g) { return g.d2_in === null; }), []);
        if (tight) return _no('FIT', tight.pipe + ' (OD ' + dia(tight.d1_in) + ') does not fit inside ' + tight.casing + ' (ID ' + dia(tight.d2_in) + ') at ' + dep(tight.from) + ': correct the schematic first.');
        if (bare.length) said.push(_clip('The casing around the tubing is not known from ' + bare.slice(0, 3).map(function (g) { return dep(g.from) + ' to ' + dep(g.to); }).join(', ') + ': the annulus volume and the fit of the tubing there are not known.'));

        // ── the true vertical depths ──
        var rows = _isObj(M.survey) ? M.survey.rows : M.survey, has = Array.isArray(rows) ? rows.length > 0 : !!M.survey, nodes = [pk.md, end, top, bot].concat(pb === null ? [] : [pb]), tv = function (z) { return z; }, pts = null;
        if (has) {
            if (!T.survey || typeof T.tvdAt !== 'function' || !nodes.every(function (z) { return _fin(T.tvdAt(z)); })) return _no('SURVEY', 'The survey of the schematic cannot be used: enter it again on the schematic.');
            tv = T.tvdAt;
            pts = T.survey.filter(function (p) { return !nodes.some(function (z) { return Math.abs(z - p[0]) <= 0.01; }); }).map(function (p) { return [p[0], p[1]]; }).concat(_cuts(nodes.slice()).map(function (z) { return [z, tv(z)]; })).sort(function (a, b) { return a[0] - b[0]; });
            if (_fin(T.surveyTo) && T.surveyTo < top - 0.5) ask('surveyEnd', 'The survey ends at ' + dep(T.surveyTo) + '; the top perforation at ' + dep(top) + ' is reached by carrying its last direction on (TVD ' + dep(tv(top)) + ').');
        } else ask('vertical', 'Is the well vertical to ' + dep(top) + '? The schematic has no survey.', 'The well is taken as vertical to ' + dep(top) + ': the schematic has no survey.');

        if (asks.length) return { ok: false, code: 'ASK', asks: asks };
        // ── what is said, the path and the record ──
        if (through) said.unshift(_clip('The flow goes through ' + inn + '; the space around it is taken as shut.')); else if (inside) said.unshift(_clip(inn + ' inside the tubing is left out: the numbers are for the tubing alone.'));
        T.said.forEach(function (t) { if (!/^The survey (ends|of)/.test(t)) said.push(_clip(t)); });
        var sec = [];
        pipe.forEach(function (g) {
            [[g.from, Math.min(g.to, pk.md), 'tubing'], [Math.max(g.from, pk.md), g.to, 'tailpipe']].forEach(function (z) { if (z[1] > z[0] + EPS) sec.push({ from: z[0], to: z[1], id_in: g.id_in, od_in: g.od_in, name: g.name, kind: z[2] }); });
        });
        sec = _join(sec.concat(below.map(function (g) { return { from: g.from, to: g.to, id_in: g.id_in, od_in: _fin(g.od_in) ? g.od_in : null, name: g.name, kind: 'casing' }; })), ['id_in', 'od_in', 'name', 'kind']);
        var path = { sections: sec, annulus: _join(ring.map(function (g) { return { from: g.from, to: g.to, d2_in: g.d2_in, d1_in: g.d1_in }; }), ['d2_in', 'd1_in']), packer: { md: pk.md, tvd: tv(pk.md) }, perfs: { top: top, bot: bot }, pbtd: pb,
                     tvd: { basis: pts ? 'survey' : 'vertical', pts: pts }, topTvd: tv(top) };
        // the key over everything that these numbers and these answers stand on: a change on the schematic is noticed by it
        var key = _hash(JSON.stringify([sec.map(function (g) { return [_r3(g.from), _r3(g.to), _r3(g.id_in), g.kind]; }), path.annulus.map(function (g) { return [_r3(g.from), _r3(g.to), _r3(g.d2_in), _r3(g.d1_in)]; }), packers.map(function (p) { return _r3(p.md); }),
            perfs.map(function (p) { return [_r3(p.top), _r3(p.bot)]; }), _r3(pb), T.closed.map(function (p) { return [_r3(p.md), p.inner ? 1 : 0]; }), P.map(function (p) { return [_r3(p.md), p.kind, p.sid, p.state]; }), T.survey, _r3(T.surveyTo)]));
        if (!key) return _no('NO_ENGINE', 'The take cannot be recorded: the run-snapshot engine is not loaded.');
        var rec = { v: 1, name: _text(T.name, 80), flow: T.flow || null, packer: pk.md, confirmed: kept, key: key, path: path, said: said };
        if (_bytes(JSON.stringify(rec)) > CAP) return _no('TOO_BIG', 'The schematic has too many sections for this page: nothing was taken.');
        return { ok: true, path: path, rec: rec, said: said };
    }

    G.WTS_wk_path = { VERSION: '1.0.0', MAX_BYTES: CAP, fromTake: fromTake, ports: ports };
    G.WTS_methods = G.WTS_methods || { queue: [] };
    (G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); })({
        key: 'wk.path.schematic', module: 'wellkill', title: 'Bullhead path taken from the well schematic (one bore per section, tools counted as pipe, gas-lift valves holding, a well without a survey vertical when confirmed)', status: 'assumption', kind: 'method',
        source: 'our own reading of the drawing (docs/V62-PLAN.md 6.5); volumes and friction are those of the bullhead', test: 'wellkill-path.test.js', usedBy: ['wellkill'], isDefault: false });
})();
// === SELF-TEST ===
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, W = G.WTS_wk_path;
    var r = W.fromTake(null, null, {});
    if (r.ok !== false && typeof console !== 'undefined') console.error('[wk-path self-test] nothing taken must be refused');
})();
