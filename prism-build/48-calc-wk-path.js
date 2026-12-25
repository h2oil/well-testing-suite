// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — the path of a well for the bullhead, from the well schematic (window.WTS_wk_path), release 6.2
// docs/V62-PLAN.md sections 3.1, 3.2 and 6.5. User: Well Kill & Bullhead (48-calc-wellkill.js; "Take from the schematic").
//
// PURPOSE
//   fromTake(T, M, o) turns what WTS_schem_take.path read (T) and the schematic model (M) into the sections that a bullhead fills: tubing to the packer, tailpipe,
//   casing to the plug-back depth, with one bore each, and the true vertical depths. It asks what the drawing leaves open, refuses what the page cannot work out,
//   and never fills in a value. Pure: T and M are read, never changed; no DOM, no storage. Field units (MD and TVD in ft, bores in inches).
//   M is needed because T holds only a part of what shuts the bore and not what is open in the wall of the pipe, and cannot tell "no survey" from "a survey that could not be used".
//   What shuts the way down, the end of the string or the well above the bottom perforation is refused with its name and depth: solid items of a string, closed valves, and the plugs
//   of the well list (above the end of the string too: they stand in the whole well). A plug below the perforations is where the hole ends: asked, and it takes the place of the PBTD.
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
    // a record: at most CAP bytes, and LIST answers and LIST remarks (the page reads no more). KEEP answers and ROOM bytes stay free for the values that are confirmed later on the page
    var EPS = 1e-6, FIT = 0.02, CAP = 6000, ROOM = 40, LIST = 60, KEEP = 3;

    // openings in the wall of a pipe, by drawing symbol: open or closed by the state of the row | always open | with a gas-lift valve
    var GATE = { sleeve: 1, icv: 1, circsub: 1, fracsleeve: 1, toevalve: 1, dvtool: 1 }, HOLES = { perfpup: 1, screen: 1, screen_mesh: 1, slotted: 1, icd: 1, esp_intake: 1, gasanchor: 1 };
    // valves in the bore (the list of 49-calc-schem-take.js), and what closes the end of a string, or its bore where it stands in it
    var VALVES = { sssv: 1, sssv_wr: 1, injv: 1, tester: 1, lubricator: 1, sstt: 1, shearout: 1 }, CLOSED_END = { bullplug: 1, tcpgun: 1, firinghead: 1, esp_sensor: 1, esp_motor: 1, bridgeplug: 1, retainer: 1, fish: 1, whipstock: 1 };
    // items that are drawn as a packer and are none, by their catalogue key: the inflatable bridge plug shuts the bore, the hang-off packer seals in the tubing around it
    var SOLID = { ibp: 1 }, NOT_PACKER = { ibp: 1, hangpack: 1 };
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
    function _name(S, r, role) { return _text(r.name) || S.kindInfo(r.kind, role).name; }
    function _closes(S, r, role) { return SOLID[r.kind] === 1 || CLOSED_END[_sym(S, r, role)] === 1; }

    function ports(M, F, fmt) { return _ports(M, F).map(function (p) { return { md: p.md, name: p.name, kind: p.kind, sid: p.sid, state: p.state }; }); }      // eslint-disable-line no-unused-vars
    // the same with the depth where the item ends (to)
    function _ports(M, F) {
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
                out.push({ md: D.byString[s.id].rows[i].top, name: _name(S, r, s.role), kind: r.kind, sid: s.id, state: st, to: D.byString[s.id].rows[i].bot });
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
        var pk = null, perfs = T.perfs, runs = S.flowRuns(M, { flow: T.flow, fmt: o.fmt }), D = S.depths(M, null), byId = {}, on = {}, tail = null, none = [];
        if (!runs.ok) return _no(runs.code, runs.text);
        M.strings.forEach(function (s) { byId[s.id] = s; });
        // the strings that hold the flow, and the one that ends deepest
        runs.runs.forEach(function (r) { on[r.sid] = 1; if (!tail || r.to > tail.to) tail = r; });
        M.strings.forEach(function (s) { if (on[s.id]) s.rows.forEach(function (r, i) { if (NOT_PACKER[r.kind] === 1) none.push(D.byString[s.id].rows[i].top); }); });
        var packers = T.packers.filter(function (p) { return p.set && !none.some(function (z) { return Math.abs(z - p.md) <= EPS; }); });
        if (!packers.length) return _no('NO_PACKER', 'No set packer on the tubing: this page bullheads below a packer.');
        if (!perfs.length) return _no('NO_PERFS', 'The schematic has no open perforations: there is no depth to displace the fluid to.');
        var top = Math.min.apply(null, perfs.map(function (p) { return p.top; })), bot = Math.max.apply(null, perfs.map(function (p) { return p.bot; }));
        // the string inside when the flow goes through it, the pipe rows from 0 to the end of the way down, and that end
        var flowIn = through ? M.strings.filter(function (s) { return s['in'] && on[s['in']] && !s.inject && s.rows.length; }) : [];
        var pipe = (through ? W.rows : T.tubing).map(function (g) {
            var mid = 0.5 * (g.from + g.to), n = through ? _at(T.inner, mid) : null, t = _at(T.tubing, mid);
            return { from: g.from, to: g.to, id_in: g.id_in, od_in: g.od_in, name: (n || t || g).name };
        });
        pipe.forEach(function (g, i) { if (i) g.from = pipe[i - 1].to; });      // end to end: the reader lets a gap of 0.01 ft pass
        var end = pipe[pipe.length - 1].to;
        var ends = [byId[tail.sid]].concat(flowIn), shut = null;
        ends.forEach(function (s) { var r = s.rows[s.rows.length - 1]; if (!shut && _closes(S, r, s.role)) shut = { name: _name(S, r, s.role), md: D.byString[s.id].rows[s.rows.length - 1].top, s: s }; });
        if (shut) return _no('END', place(shut) + ' closes the end of ' + _text(shut.s.name) + ': no fluid leaves there.');
        if (packers.length > 1) {
            pk = packers.filter(function (p) { return _fin(o.packer) && Math.abs(p.md - o.packer) <= FIT; })[0];
            if (!pk) return { ok: false, code: 'ASK', asks: [{ key: 'packer', text: 'The tubing has ' + packers.length + ' set packers: below which one is the well bullheaded?', choices: packers.map(function (p) { return { packer: p.md, text: place(p) }; }) }] };
        } else pk = packers[0];

        // ── what shuts the way, and what is open on it ──
        var shuts = T.closed.filter(function (p) { return !p.inner || through; });
        if (shuts.length) return _no('CLOSED', place(shuts[0]) + (shuts.length > 1 ? ' and ' + (shuts.length - 1) + ' more shut' : ' shuts') + ' the bore: the fluid is not pumped past it.');
        var cas = T.casing, pb = _fin(T.pbtd) ? T.pbtd : null, last = pb !== null ? pb : cas.reduce(function (a, g) { return Math.max(a, g.to); }, bot), stops = [];
        // the first depth between lo and hi where the fluid meets this item of a casing string (its string is the innermost casing there), else null
        function meets(p, lo, hi) {
            var a = Math.max(p.md, lo), b = Math.min(Math.max(p.to, p.md + 0.001), hi), g = cas.filter(function (z) { return z.name === _text(byId[p.sid].name) && Math.min(z.to, b) > Math.max(z.from, a) + EPS; })[0];
            return g ? Math.max(g.from, a) : null;
        }
        // valves in the bore whose state is not entered; what closes the bore though it is no plug of the nipples; pumps; a downhole choke. In the casing, below the string: what
        // shuts it above the bottom perforation is refused, what shuts it below is where the hole ends (stops)
        ends.concat(M.strings.filter(function (s) { return (on[s.id] && s.id !== tail.sid) || s.role === 'casing'; })).forEach(function (s) {
            s.rows.forEach(function (r, i) {
                var y = _sym(S, r, s.role), e = L && typeof L.entry === 'function' ? L.entry(r.kind) : null, z = D.byString[s.id].rows[i], p = { name: _name(S, r, s.role), md: z.top, to: z.bot, sid: s.id }, st = e && Array.isArray(e.states) ? e.states : null;
                var solid = _closes(S, r, s.role);
                p.casing = s.role === 'casing';
                if (p.casing && meets(p, end, last) === null) return;
                if (solid ? r.state !== 'unset' : p.casing && VALVES[y] === 1 && r.state === 'closed') { (p.casing && p.md >= bot - EPS ? stops : shuts).push(p); return; }
                if (solid) said.push(_clip(place(p) + ' is drawn unset: it is taken as letting the fluid down.'));
                if (y === 'choke_dh') said.push(place(p) + ' narrows the way: its pressure drop is not in the friction.');
                // a valve that the drawing shows closed until its state is entered is a question; one that it shows open is said
                if (VALVES[y] && r.state !== 'open' && r.state !== 'closed' && r.state !== 'unset') {
                    if (st && st[0] === 'closed') ask('valve:' + _r3(p.md), 'The drawing does not say whether ' + place(p) + ' is open or closed. It is taken as open.', place(p) + ' is taken as open: the drawing does not say.');
                    else said.push(_clip(place(p) + (st ? ' is taken as open: the drawing does not say.' : ' is taken as letting the fluid down.')));
                }
                if (PUMPS[y]) ask('pump:' + _r3(p.md), place(p) + ' stands in the way of the fluid. It is taken as letting the fluid down.');
            });
        });
        if (shuts.length) return _no('CLOSED', place(shuts[0]) + ' shuts the ' + (shuts[0].casing ? 'casing' : 'bore') + ': the fluid is not pumped past it.');
        // openings: in the strings of the way down, above or below the packer; in the casing below the packer. A long one (slotted pipe, a screen) that begins beside the
        // string and reaches below its end is met from that end on
        var P = _ports(M, runs), up = [], low = [];
        P.forEach(function (p) {
            if (byId[p.sid].role !== 'casing') { if (on[p.sid] || through) { p.at = p.md; (p.md < pk.md - EPS ? up : low).push(p); } return; }
            p.at = meets(p, end, top); if (p.at === null) p.at = meets(p, pk.md, Math.min(end, top));
            if (p.at !== null) low.push(p);
        });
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
            if (p.state === 'open') said.push(_clip('Fluid also leaves at ' + dep(p.at) + ' (' + p.name + '): the volume is taken to ' + to + '.'));
            else if (p.state === null && byId[p.sid].role !== 'casing' && p.kind !== 'spm') said.push(_clip('Fluid can also leave at ' + dep(p.md) + ' (' + p.name + ', the drawing does not say whether it is open): the volume is taken to ' + to + '.'));
        });
        // ── the perforations, the plug-back depth and what stands in the casing ──
        var over = perfs.filter(function (p) { return p.top < Math.max(pk.md, end) - EPS; })[0];
        if (over) return _no('PERFS', 'The open perforations at ' + dep(over.top) + ' to ' + dep(over.bot) + ' lie above ' + (over.top < pk.md - EPS ? 'the packer at ' + dep(pk.md) : 'the end of the tubing at ' + dep(end)) + ': fluid leaves there, and that is not worked out here.');
        if (perfs.length > 1) said.push(_clip('The schematic has ' + perfs.length + ' open intervals (' + perfs.slice(0, 5).map(function (p) { return dep(p.top) + ' to ' + dep(p.bot); }).join('; ') + (perfs.length > 5 ? ' \u2026' : '') + '): taken as one, ' + dep(top) + ' to ' + dep(bot) + '.'));
        if (pb !== null && pb < bot - EPS) return _no('PBTD', 'The plug-back depth of ' + dep(pb) + ' lies above the bottom of the open perforations at ' + dep(bot) + ': correct the schematic first.');
        // the plugs of the well list, those that do not lie below the plug-back depth, by depth
        var plugs = (Array.isArray(M.plugs) ? M.plugs : []).filter(function (p) { return p && PLUG_NAMES[p.kind] && _fin(p.top_ft) && p.top_ft < last - EPS; })
            .map(function (p) { return { kind: p.kind, name: _text(p.name) || PLUG_NAMES[p.kind], md: p.top_ft, to: _fin(p.bot_ft) ? p.bot_ft : null }; }).sort(function (a, b) { return a.md - b.md; });
        for (var j = 0; j < plugs.length; j++) {
            var g0 = plugs[j], loose = g0.kind === 'sand' || g0.kind === 'fish';
            if (g0.md >= bot - EPS) { stops.push(g0); continue; }
            if ((g0.to === null ? g0.md : g0.to) > end - EPS) return _no('PLUG', place(g0) + ' stands in the casing above the bottom perforation: the fluid is not pumped past it.');
            // above the end of the string: it shuts the well, tubing included. Sand on the packer or a lost tool can stand beside the tubing: asked
            if (!loose) return _no('PLUG', place(g0) + ' stands in the well above the end of the tubing at ' + dep(end) + ': the fluid is not pumped past it.');
            if (g0.kind === 'sand' && g0.to === null) return _no('PLUG', place(g0) + ' has no bottom depth, so it can reach over the end of the tubing at ' + dep(end) + ': enter its bottom on the schematic first.');
            ask('beside:' + _r3(g0.md), place(g0) + (g0.to === null ? '' : ' to ' + dep(g0.to)) + ' is taken as standing outside the tubing: the way down is free.');
        }
        // below the perforations the hole ends at the first plug, whatever the plug-back depth of the schematic says
        var stop = stops.sort(function (a, b) { return a.md - b.md; })[0];
        if (stop) { ask('ends:' + _r3(stop.md), place(stop) + ' stands below the perforations: the hole is taken to end there' + (pb === null ? '.' : ', not at the plug-back depth of ' + dep(pb) + '.')); pb = Math.max(stop.md, bot); }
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
            // the first station lies below the surface and is inclined already: the reader takes an even build from vertical above it. The true depths there can be up to z(1 - cos i) too great
            var s0 = (Array.isArray(rows) ? rows : []).map(function (s) { return Array.isArray(s) ? { md_ft: s[0], inc_deg: s[1] } : s; }).filter(function (s) { return s && _fin(s.md_ft) && _fin(s.inc_deg); }).sort(function (a, b) { return a.md_ft - b.md_ft; })[0];
            if (s0 && s0.md_ft * (1 - Math.cos(s0.inc_deg * Math.PI / 180)) > 1) ask('surveyStart', 'The survey starts at ' + dep(s0.md_ft) + ' with ' + F.fmt(s0.inc_deg, 0, 2) + '\u00b0: an even build from vertical at surface is taken above it (TVD of the top perforation ' + dep(tv(top)) + '). If the well builds higher up it is less deep than that, and needs a heavier kill fluid.');
            if (_fin(T.surveyTo) && T.surveyTo < top - 0.5) ask('surveyEnd', 'The survey ends at ' + dep(T.surveyTo) + '; the top perforation at ' + dep(top) + ' is reached by carrying its last direction on (TVD ' + dep(tv(top)) + ').');
        } else ask('vertical', 'Is the well vertical to ' + dep(top) + '? The schematic has no survey.', 'The well is taken as vertical to ' + dep(top) + ': the schematic has no survey.');

        // more than the page keeps is refused before anything is asked
        function much() { return _no('TOO_BIG', 'The schematic leaves more open than this page keeps (' + (said.length + asks.length) + ' questions and remarks): enter the states of its sleeves and valves first.'); }
        if (Math.max(kept.length + asks.length + KEEP, said.length + asks.length + T.said.length + 1) > LIST) return much();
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
            perfs.map(function (p) { return [_r3(p.top), _r3(p.bot)]; }), _r3(pb), T.closed.map(function (p) { return [_r3(p.md), p.inner ? 1 : 0]; }), P.map(function (p) { return [_r3(p.md), _r3(p.to), p.kind, p.sid, p.state]; }), T.survey, _r3(T.surveyTo),
            plugs.map(function (p) { return [p.kind, _r3(p.md), _r3(p.to)]; }), _r3(T.pbtd)]));
        if (!key) return _no('NO_ENGINE', 'The take cannot be recorded: the run-snapshot engine is not loaded.');
        var rec = { v: 1, name: _text(T.name, 80), flow: T.flow || null, packer: pk.md, confirmed: kept, key: key, path: path, said: said };
        if (_bytes(JSON.stringify(rec)) > CAP - ROOM) return _bytes(JSON.stringify([kept, said])) > CAP / 2 ? much() : _no('TOO_BIG', 'The schematic has too many sections for this page: nothing was taken.');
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
