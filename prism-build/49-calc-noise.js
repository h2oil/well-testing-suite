// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 plug-in calculator — Noise and Pipe Vibration (route noise, group Flare & Relief, release 6.8). The engine is 48-calc-noise-engine.js
// (WTS_noise); this file reads the fields, draws the results and takes values from other pages. ids ns_*:
//   ns_s<1–6>_<key>   sources: kind, name and what the kind needs; only one card stands on the screen (sub-list noise_src), the others stay in the page
//   ns_p<1–4>_…       places: name, d<source> distance, h hours a day; ns_bg, ns_rule, ns_margin
//   ns_hd_on|id|wt    common header behind the sources, ns_s<n>_hl length of pipe up to it
//   ns_l<1–8>_…       lines (od wt rv2 rho mu span f) · ns_v<1–3>_… liquid valves · ns_marks lines whose wall is a guess (g) or that slug (s): "g1,g2,s1"
// Screening, not a survey: a sound level meter on the job always wins. Nothing here is a design certificate.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null;
    var TITLE = 'Noise and Pipe Vibration', NAV = 'Noise & Vibration', FT = 0.3048, NS = 6, NP = 4, NL = 8, NV = 3;
    var SUB = 'How loud it is beside the choke, the gas valve, a relief valve and the flare, how long people may stay there, and whether sound or flow can crack the pipework. Screening, not a survey';
    function E() { return G.WTS_noise; }
    function P() { return G.WTS_pageKit || null; }
    function $(id) { return D ? D.getElementById(id) : null; }
    function each(l, f) { [].forEach.call(l || [], f); }
    function mk(t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function str(id) { var e = $(id); return e ? String(e.value).trim() : ''; }
    function num(id) { var s = str(id); return s === '' ? NaN : parseFloat(s); }
    function fin(x) { return typeof x === 'number' && isFinite(x); }
    function fmt(v, a, b) { if (!fin(v)) return '—'; return G.WTS_fmtNum ? G.WTS_fmtNum(v, a, b == null ? a : b) : v.toFixed(b == null ? a : b); }
    function dB(v) { return fmt(v, 1); }
    function u(v, cat, d, imp, dm) { var U = G.WTS_units; if (!fin(v)) return '—'; if (U && U.format && U.getSystem && U.getSystem() === 'metric') { var f = U.format(v, cat); return fmt(f.value, 0, dm == null ? d : dm) + ' ' + f.label; } return fmt(v, 0, d) + ' ' + imp; }
    function lab(cat, imp) { var U = G.WTS_units; return U && U.getSystem && U.getSystem() === 'metric' && U.CATEGORIES[cat] ? U.CATEGORIES[cat].metric.label : imp; }
    function ft(v) { return u(v, 'length', v < 10 ? 1 : 0, 'ft', v < 30 ? 1 : 0); }
    function canon(fn) { var U = G.WTS_units; return U && U.runCanonical ? U.runCanonical(fn) : fn(); }
    function time(h) { if (h == null) return '—'; if (h <= 0) return 'none'; if (h >= 24) return '24 h'; if (h >= 1) return fmt(h, 1) + ' h'; if (h * 60 >= 1) return fmt(Math.floor(h * 60 + 1e-6), 0) + '\u00a0min'; return '<\u00a01\u00a0min'; }      // rounded down: a stay is never said longer than it is
    function hrs(h) { return fmt(h, 0, 2) + ' h'; }

    // ── the fields ───────────────────────────────────────────────────
    var KINDS = [['off', 'Not used'], ['choke', 'Choke'], ['valve', 'Control valve'], ['psvline', 'Relief valve into a line'], ['vent', 'Relief valve or vent open to air'], ['flare', 'Flare'], ['level', 'Known sound level']];
    var LIQ = [['sepwater', 'Water from a separator'], ['water', 'Clean water'], ['oil', 'Oil from a separator'], ['other', 'Other']];
    // key: [label, start value of source 1, start value of the others, unit category]
    var SF = { q: ['Gas rate (MMSCFD)', '10', '', 'gasRate'], liq: ['Liquid in the stream (BPD)', '0', '', 'liquidRate'], sg: ['Gas gravity, air = 1', '0.7', '', 'sg'], p1: ['Pressure before (psig)', '500', '', 'pressureG'], p2: ['Pressure after (psig)', '90', '', 'pressureG'], t1: ['Temperature before (°F)', '95', '', 'temperature'], bean: ['Bean (64ths)', '40', ''], cv: ['Cv in use', '', ''],
        vd: ['Valve outlet bore (in)', '3', '', 'lengthSmall'], id: ['Pipe inside diameter, after (in)', '3.826', '', 'lengthSmall'], wt: ['Pipe wall, after (in)', '0.337', '', 'lengthSmall'], len: ['Bare pipe after it (ft)', '', '', 'length'], lag: ['Noise lagging takes off (dB)', '0', ''], pwl: ['Sound power (dB)', '', ''], lv: ['Level (dBA)', '', ''], lr: ['Measured at (ft)', '3.28', '3.28', 'length'],
        fl: ['Recovery factor F_L', '', ''], fd: ['Style factor F_d', '', ''], an: ['Efficiency exponent A_η', '', ''], st: ['Strouhal number', '', ''], cd: ['Bean discharge factor', '', ''], hl: ['Pipe to the header (ft)', '', '', 'length'] };
    var STREAM = ['q', 'liq', 'sg', 'p1', 'p2', 't1', 'bean', 'cv', 'pwl', 'lv', 'lr'], PIPE = ['vd', 'id', 'wt'], MORE = ['len', 'lag'], DATA = ['fl', 'fd', 'an', 'st', 'cd'];
    var TIP = { cv: 'Blank: the Cv this rate needs', liq: 'Oil and water in the gas. The noise method is for dry gas; the liquid counts for the pipe wall', len: 'Bare pipe that people can stand beside. Blank: endless', lag: 'What the supplier of the lagging says. It lowers what people hear, not the load on the wall', fl: 'Data of the valve maker. Blank: the usual value', vd: 'Inside diameter at the outlet flange of the valve or choke', hl: 'Blank: the header starts at the valve', pwl: 'Sound power in dB re 1 pW, as the Flare Simulation page gives it' };
    function fg(id, label, val, tip) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input type="number" id="' + id + '" value="' + val + '" step="any"' + (tip ? ' title="' + tip + '"' : '') + '></div>'; }
    function sel(id, label, opts, val) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><select id="' + id + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>'; }
    function txt(id, label, val, ph) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input type="text" id="' + id + '" value="' + val + '" maxlength="40" placeholder="' + (ph || '') + '" autocomplete="off"></div>'; }
    function sid(n, k) { return 'ns_s' + n + '_' + k; }
    function sourceCard(n) {
        var f = function (k) { return fg(sid(n, k), SF[k][0], SF[k][n === 1 ? 1 : 2], TIP[k]); };
        return '<div class="card"><div class="card-title">Source ' + n + '</div><div class="fg">' + sel(sid(n, 'kind'), 'Kind', KINDS, n === 1 ? 'valve' : 'off') + txt(sid(n, 'name'), 'Name', n === 1 ? 'Gas PCV' : '') + STREAM.concat(PIPE, MORE, DATA).map(f).join('') + '</div></div>';
    }
    function peopleTable() {
        var P0 = [['Choke manifold', 60, 1], ['Separator', 33, 2], ['Office', 330, 5], ['', '', '']], cell = function (id, v, name, type) { return '<td><input type="' + (type || 'number') + '" id="' + id + '" value="' + v + '"' + (type ? ' maxlength="30" autocomplete="off"' : ' step="any"') + ' aria-label="' + name + '" data-find="' + name + '"></td>'; }, h = '', k, n;
        h += '<tr><td>Place</td>'; for (k = 1; k <= NP; k++) h += cell('ns_p' + k + '_name', P0[k - 1][0], 'Place ' + k + ', name', 'text'); h += '</tr>';
        for (n = 1; n <= NS; n++) { h += '<tr id="ns_drow' + n + '"><td id="ns_dlab' + n + '">Distance to source ' + n + '</td>'; for (k = 1; k <= NP; k++) h += cell('ns_p' + k + '_d' + n, n === 1 ? P0[k - 1][1] : '', 'Place ' + k + ', distance to source ' + n); h += '</tr>'; }
        h += '<tr><td>Hours a day</td>'; for (k = 1; k <= NP; k++) h += cell('ns_p' + k + '_h', P0[k - 1][2], 'Place ' + k + ', hours a day'); h += '</tr>';
        return '<div style="overflow-x:auto"><table class="dtable ns-ppl" data-no-stack><thead><tr><th></th><th>1</th><th>2</th><th>3</th><th>4</th></tr></thead><tbody>' + h + '</tbody></table></div>';
    }
    var LF = [['name', 'Line'], ['od', 'Outside diameter', 'lengthSmall', 'in'], ['wt', 'Wall', 'lengthSmall', 'in'], ['rv2', 'ρv²', 'momentumFlux', 'lb/ft·s²'], ['rho', 'Density of the contents', 'density', 'lb/ft³'], ['mu', 'Gas viscosity, only gas', 'viscosity', 'cp'], ['span', 'Longest span', 'length', 'ft'], ['f', 'Measured frequency', null, 'Hz']];
    var VF = [['name', 'Valve'], ['liquid', 'Liquid'], ['p1', 'Pressure before', 'pressureG', 'psig'], ['p2', 'Pressure after', 'pressureG', 'psig'], ['t', 'Temperature', 'temperature', '°F'], ['cv', 'Cv'], ['fl', 'F_L'], ['fd', 'F_d'], ['pv', 'Vapour pressure', 'pressureA', 'psia'], ['pc', 'Critical pressure', 'pressureA', 'psia']];
    function table(pre, N, cols, rows0) {
        var h = '<div style="overflow-x:auto"><table class="dtable" id="ns_t' + pre + '"><thead><tr>' + cols.map(function (c) { return '<th>' + c[1] + (c[3] ? ' <span data-ns-u="' + (c[2] || '') + '" data-ns-i="' + c[3] + '">(' + c[3] + ')</span>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>', n;
        for (n = 1; n <= N; n++) h += '<tr>' + cols.map(function (c, i) { var id = 'ns_' + pre + n + '_' + c[0], v = (rows0[n - 1] || [])[i]; v = v == null ? '' : v; return '<td>' + (c[0] === 'name' ? '<input type="text" id="' + id + '" value="' + v + '" maxlength="40" autocomplete="off">' : c[0] === 'liquid' ? '<select id="' + id + '">' + LIQ.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select>' : '<input type="number" id="' + id + '" value="' + v + '" step="any">') + '</td>'; }).join('') + '</tr>';
        return h + '</tbody></table></div>';
    }

    // ── reading ──────────────────────────────────────────────────────
    function marks() { var o = {}; str('ns_marks').split(',').forEach(function (x) { if (/^[gs]\d$/.test(x)) o[x] = true; }); return o; }
    function setMarks(o) { var e = $('ns_marks'); if (!e) return; var t = Object.keys(o).filter(function (k) { return o[k]; }).sort().join(','); if (e.value === t) return; e.value = t; try { e.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) { /* no events here */ } }
    function read() {
        var o = { sources: [], places: [], lines: [], valves: [], rule: str('ns_rule') || '85/3', bg: num('ns_bg'), margin: num('ns_margin'), header: { on: str('ns_hd_on') === 'yes', id: num('ns_hd_id'), wt: num('ns_hd_wt') } }, n, k, m = marks();
        for (n = 1; n <= NS; n++) { var s = { n: n, kind: str(sid(n, 'kind')), name: str(sid(n, 'name')) }; Object.keys(SF).forEach(function (x) { s[x] = num(sid(n, x)); }); if (s.kind !== 'off' && s.kind) { if (!s.name) s.name = E().KIND[s.kind]; o.sources.push(s); } }
        var seen = {}; o.sources.forEach(function (s) { seen[s.name] = (seen[s.name] || 0) + 1; }); o.sources.forEach(function (s) { if (seen[s.name] > 1) s.name += ' (' + s.n + ')'; });
        for (k = 1; k <= NP; k++) { var p = { n: k, name: str('ns_p' + k + '_name'), h: num('ns_p' + k + '_h'), d: {} }; o.sources.forEach(function (s) { p.d[s.n] = num('ns_p' + k + '_d' + s.n); }); o.places.push(p); }
        for (k = 1; k <= NL; k++) { var l = { n: k, name: str('ns_l' + k + '_name'), guess: m['g' + k], slug: m['s' + k] }; LF.slice(1).forEach(function (c) { l[c[0]] = num('ns_l' + k + '_' + c[0]); }); o.lines.push(l); }
        for (k = 1; k <= NV; k++) { var v = { n: k, name: str('ns_v' + k + '_name'), liquid: str('ns_v' + k + '_liquid') }; VF.slice(2).forEach(function (c) { v[c[0]] = num('ns_v' + k + '_' + c[0]); }); o.valves.push(v); }
        return o;
    }
    // [name, lowest, highest, unit, {above, blank}] of a field, from the limits of the engine
    function rule(e) {
        var m = /^ns_([slv])(\d)_(\w+)$/.exec(e.id), L = null, who = '', un = '', x; if (m) { L = (m[1] === 's' ? E().LIM : m[1] === 'l' ? E().LLIM : E().VLIM)[m[3]]; who = m[1] === 's' ? '' : (m[1] === 'l' ? 'Line ' : 'Valve ') + m[2] + ': '; }
        if (L) { x = L[0]; un = { bean: '64ths', lag: 'dB', pwl: 'dB', lv: 'dBA', f: 'Hz' }[m[3]] || ''; return [who + x, L[1], L[2], un, Object.assign({}, L[3], { blank: true })]; }
        if (/^ns_p\d_d\d$/.test(e.id)) return ['Distance', 0, 30000, '', { blank: true }]; if (/^ns_p\d_h$/.test(e.id)) return ['Hours a day', 0, 24, 'h', { blank: true }];
        return { ns_bg: ['Background level', 0, 110, 'dBA'], ns_margin: ['Margin', 0, 10, 'dB'], ns_hd_id: ['Header inside diameter', 0.5, 60, '', { blank: true }], ns_hd_wt: ['Header wall', 0.05, 3, '', { blank: true }] }[e.id];
    }

    // ── drawing ──────────────────────────────────────────────────────
    var COL = ['#f0883e', '#58a6ff', '#3fb950', '#d2a8ff', '#39c5cf', '#e3b341'];
    function row(l, v) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    function line(st, t) { return '<div style="color:var(--' + { ok: 'green', warn: 'yellow', bad: 'red' }[st] + ')">' + { ok: '✓ ', warn: '⚠ ', bad: '✗ ' }[st] + t + '</div>'; }
    function note(t) { return '<div style="margin-top:10px;font-size:12px;color:var(--text2)"><b>Notes</b> ' + t + '</div>'; }
    function tbl(head, rows) { return '<div style="overflow-x:auto"><table class="dtable rt-n" data-no-stack><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'; }
    function verd(st, t) { return st ? '<span style="color:var(--' + { ok: 'green', warn: 'yellow', bad: 'red' }[st] + ')">' + { ok: '✓ ', warn: '⚠ ', bad: '✗ ' }[st] + t + '</span>' : t; }
    function box(title, html, attr) { return '<div class="rbox"' + (attr || '') + '><div class="rbox-title">' + title + '</div>' + html + '</div>'; }
    // the lines of what is not right, each leads to its field
    function place(id) { var m = /^p(\d)_/.exec(id); return m ? (str('ns_p' + m[1] + '_name') || 'Place ' + m[1]) + ': ' : ''; }
    function errs(tab, l) {
        return '<div class="val-error" data-wts-pane="' + tab + '"><strong>Please fix the following:</strong><ul>' + l.map(function (e) {
            var el = $('ns_' + e.id), t = e.msg, K = P(); if (el) el.classList.add('input-err'); if (el && e.lim && K && K._why && !e.blank) { var r = rule(el), w = K._why(el, r); if (w) t = (e.who && !/^(Line|Valve) \d/.test(r[0]) ? e.who + ': ' : '') + w + '.'; }
            if (e.near) t = place(e.id) + 'nearer than ' + u(3.28084, 'length', 1, 'ft', 0) + ' the method does not hold.'; if (e.far) t = place(e.id) + 'the distance goes up to ' + ft(30000) + '.';
            return '<li data-f="ns_' + e.id + '" class="is-go">' + esc(t) + '</li>'; }).join('') + '</ul></div>';
    }
    // what a warning of the engine says, its numbers in the format of the app
    function said(w) { if (w.code === 'CV') return 'Cv ' + fmt(w.a, 1) + ' and the rate do not fit together: the rate needs about ' + fmt(w.b, 1) + '. Check bean, pressures and rate.'; if (w.code === 'WIDEN') return 'The gas is fast in the pipe (Mach ' + fmt(w.v, 2) + '): the widening after the valve is a second source, it is counted.'; return w.text; }

    // a chart with a logarithmic x axis: {bars|series [{label, color, dash, pts [[x, y]]}], x0, x1, y0, y1, ticks [[x, text]], xLabel, yLabel}
    function plot(c, o) {
        var ctx = c.getContext('2d'), W = c.width, H = c.height; if (!ctx) return; var lg = function (x) { return Math.log(x) / Math.LN10; };
        ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, W, H); var top = o.bars || !G.WTS_perfkit ? 14 : G.WTS_perfkit.legend(ctx, W, o.series) + 8, L = 48, R = 12, B = 40, X = function (x) { return L + (lg(x) - lg(o.x0)) / (lg(o.x1) - lg(o.x0)) * (W - L - R); }, Y = function (y) { return top + (o.y1 - y) / (o.y1 - o.y0) * (H - top - B); };
        ctx.font = '11px sans-serif'; ctx.lineWidth = 1; ctx.strokeStyle = '#21262d'; ctx.fillStyle = '#8b949e'; ctx.textAlign = 'right';
        for (var y = o.y0; y <= o.y1 + 1e-9; y += 10) { if ((o.y1 - o.y0) / 10 > (H - top - B) / 16 && (y / 10) % 2) continue; ctx.beginPath(); ctx.moveTo(L, Y(y)); ctx.lineTo(W - R, Y(y)); ctx.stroke(); ctx.fillText(fmt(y, 0), L - 6, Y(y) + 4); }
        ctx.textAlign = 'center'; var last = -99; o.ticks.forEach(function (t) { if (t[0] < o.x0 * 0.999 || t[0] > o.x1 * 1.001) return; var x = X(t[0]); ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, H - B); ctx.stroke(); if (x - last > 34 && x < W - 8) { ctx.fillText(t[1], x, H - B + 15); last = x; } });
        ctx.fillText(o.xLabel, L + (W - L - R) / 2, H - 7); ctx.save(); ctx.translate(12, top + (H - top - B) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(o.yLabel, 0, 0); ctx.restore();
        ctx.save(); ctx.beginPath(); ctx.rect(L, top, W - L - R, H - top - B); ctx.clip();
        if (o.bars) { var bw = Math.max(2, (W - L - R) / 34 - 2); o.bars.forEach(function (p) { ctx.fillStyle = p[2] || COL[0]; if (p[1] > o.y0) ctx.fillRect(X(p[0]) - bw / 2, Y(p[1]), bw, Y(o.y0) - Y(p[1])); }); }
        (o.series || []).forEach(function (s) { ctx.strokeStyle = s.color; ctx.lineWidth = s.dash ? 1.2 : 2; ctx.setLineDash(s.dash || []); ctx.beginPath(); s.pts.forEach(function (p, i) { if (i) ctx.lineTo(X(p[0]), Y(p[1])); else ctx.moveTo(X(p[0]), Y(p[1])); }); ctx.stroke(); }); ctx.setLineDash([]); ctx.restore();
        var ser = o.series || [{ label: o.yLabel, color: COL[0], pts: o.bars }]; try { c.__wtsSeries = { v: 1, w: W, h: H, datasets: ser.map(function (s) { return { label: s.label, color: s.color, dash: s.dash, data: s.pts.map(function (p) { return { x: p[0], y: p[1] }; }) }; }), xLabel: o.xLabel, yLabel: o.yLabel, xLog: true, yLog: false }; } catch (x) { /* a picture then */ }
        if (c.setAttribute) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', o.say); }
    }
    function chart(id, o) { var cv = $(id), K = P(); if (!cv || !cv.getContext) return; var put = function (c) { plot(c, o); }; try { if (K) K.chart(cv, put); else put(cv); } catch (e) { /* the numbers stand in the tables */ } }
    var HZ = [[16, '16'], [31.5, '31.5'], [63, '63'], [125, '125'], [250, '250'], [500, '500'], [1000, '1k'], [2000, '2k'], [4000, '4k'], [8000, '8k'], [16000, '16k']];
    function charts(r) {
        r.src.list.forEach(function (s) {
            if (!s.piped || !s.done) return; var b = s.v.iec.bands, top = Math.ceil((Math.max.apply(null, b) + 2) / 10) * 10, y0 = top - 60, lag = s.v.lag;
            chart('ns_spec' + s.n, { bars: E().F.map(function (f, i) { return [f, b[i] - lag]; }), x0: 11, x1: 23000, y0: y0, y1: top, ticks: HZ.map(function (t) { return [t[0], t[1].replace('.', fmt(0.5, 1).charAt(1))]; }), xLabel: 'Frequency (Hz)', yLabel: 'dBA per third octave', say: 'Sound of ' + s.name + ' 1 m from the pipe by frequency, highest at ' + E().F[s.v.iec.peak] + ' Hz' });
        });
        if (!r.ppl.ok || !$('ns_dist')) return; var far = 100, U = G.WTS_units, met = U && U.getSystem && U.getSystem() === 'metric', k = met ? FT : 1; r.ppl.rows.forEach(function (p) { p.parts.forEach(function (x) { far = Math.max(far, x.d); }); });
        var ds = [], i, N = 60; for (i = 0; i <= N; i++) ds.push(3.28084 * Math.pow(far / 3.28084, i / N)); var ser = r.src.list.map(function (s, n) { return { label: s.name + (s.relief ? ' (when it blows)' : ''), color: COL[n % COL.length], pts: ds.map(function (d) { return [d * k, E().levelAt(s, d * FT)]; }) }; });
        if (ser.length > 1) ser.push({ label: 'All at the same distance', color: '#e6edf3', pts: ds.map(function (d, n) { return [d * k, E().sumdB(ser.slice(0, r.src.list.length).map(function (s) { return s.pts[n][1]; }).concat(r.bg > 0 ? [r.bg] : []))]; }) });
        var hi = -99; ser.forEach(function (s) { s.pts.forEach(function (p) { if (p[1] > hi) hi = p[1]; }); }); hi = Math.max(120, Math.ceil(hi / 10) * 10); [[r.rule === '90/5' ? 90 : 85, '#d29922'], [115, '#f85149']].forEach(function (x) { ser.push({ label: x[0] + ' dBA', color: x[1], dash: [6, 4], pts: [[ds[0] * k, x[0]], [far * k, x[0]]] }); });
        var tk = []; [1, 10, 100, 1000, 10000].forEach(function (a) { [1, 2, 5].forEach(function (b) { tk.push([a * b, fmt(a * b, 0)]); }); }); chart('ns_dist', { series: ser, x0: ds[0] * k, x1: far * k, y0: 50, y1: hi, ticks: tk, xLabel: 'Distance (' + (met ? 'm' : 'ft') + ')', yLabel: 'dBA', say: 'Level against distance for ' + r.src.list.length + ' sources, from 1 m to ' + ft(far) });
    }

    var KN = { choke: 'Choke', valve: 'Control valve', psvline: 'Relief valve into a line', vent: 'Relief valve or vent open to air', flare: 'Flare', level: 'Known sound level' };
    function paintSources(r) {
        var S = r.src, w = r.ppl.ok ? r.ppl.worst : null, h = '', share = function (s) { if (!w) return '—'; var p = w.parts.filter(function (x) { return x.s === s; })[0]; if (!p) return 'no distance'; return s.relief ? 'when it blows' : fmt(100 * p.share, 0) + ' %'; };
        h += box('Sources', tbl(['Source', 'Regime', 'Peak', '1 m from the pipe, dBA', 'At ' + ft(100) + ', dBA', 'Power in the pipe, dB', 'Share at the worst place'], S.list.map(function (s) {
            var i = s.piped ? s.v.iec : null; return ['<b>' + esc(s.name) + '</b>', i ? i.reg === 1 ? 'I' : ['', 'I', 'II', 'III', 'IV', 'V'][i.reg] : '—', i ? hz(i.fp) : '—', s.piped ? dB(s.L1) : '—', dB(s.L100), i ? dB(i.Lw) : '—', share(s)]; })) +
            S.list.map(function (s) { return s.warnings.map(function (x) { return line(x.st, esc(s.name) + ': ' + said(x).replace(/^[A-Z](?=[a-z ])(?!v )/, function (c) { return c.toLowerCase(); })); }).join('') + (s.relief ? line('warn', esc(s.name) + ': only while it blows. It does not count in the hours of a day.') : ''); }).join('') +
            note('Gas in a valve: IEC 60534-8-3, standard valve without low-noise trim. Relief valve or vent to the air: simple method of API Std 521, no direction counted. Levels are calculated, commonly good to ± 5 dB. A sound level meter on the job always wins.'));
        S.list.forEach(function (s) {
            var b = '', cv = '', d5 = '', v = s.v, i = v && v.iec; b += row('Kind', KN[s.kind]);
            if (s.piped) {
                b += row('Level 1 m from the pipe', dB(s.L1) + ' dBA' + (v.lag ? ' (lagging ' + fmt(v.lag, 0, 1) + ' dB off)' : '')) + row('Pressure before → after', u(s.p1, 'pressureG', 0, 'psig') + ' → ' + u(s.p2, 'pressureG', 0, 'psig')) + row('Drop ÷ pressure before, x', fmt(i.x, 3)) + row('Regime', v.regime) +
                    row('Gas temperature after', u(v.t2, 'temperature', 0, '°F')) + row('Z before / after', fmt(v.z1, 3) + ' / ' + fmt(v.z2, 3)) + row('Density before / after', u(v.rho1 / 16.018463, 'density', 2, 'lb/ft³', 1) + ' / ' + u(v.rho2 / 16.018463, 'density', 2, 'lb/ft³', 1)) + row('Heat capacity ratio k', fmt(v.k, 3)) + row('Speed of sound after', u(v.c2 / FT, 'velocity', 0, 'ft/s')) +
                    row('Speed in the pipe', u(i.U2 / FT, 'velocity', 0, 'ft/s') + ', Mach ' + fmt(i.M2, 2)) + row('Cv in use / needed for the rate', fmt(v.Cv, 1) + ' / ' + fmt(v.cvNeed, 1)) + row('Peak of the sound in the pipe', hz(i.fp)) + row('Loss through the wall at the loudest band', fmt(-i.lossPeak, 0) + ' dB'); cv = '<div class="chart-wrap"><canvas id="ns_spec' + s.n + '" width="600" height="240"></canvas></div>';
            } else if (s.kind === 'vent') b += row('Level at 30 m (98 ft)', dB(v.L30) + ' dB') + row('Pressure ratio to the air', fmt(v.rp, 1)) + row('Speed of sound before', u(v.c / FT, 'velocity', 0, 'ft/s'));
            else if (s.kind === 'flare') b += row('Sound power', dB(s.pwl) + ' dB'); else b += row('Measured level', dB(s.lv) + ' dBA at ' + ft(s.lr));
            [10, 33, 100, 330, 1000].forEach(function (d, n) { var x = [3, 10, 30, 100, 300][n] / FT; d = G.WTS_units && G.WTS_units.getSystem && G.WTS_units.getSystem() === 'metric' ? x : d; d5 += row('At ' + ft(d), dB(E().levelAt(s, d * FT)) + ' dBA'); });
            h += box('Source ' + s.n + ': ' + esc(s.name), '<div class="ns-two"><div>' + b + '</div><div>' + cv + d5 + '</div></div>', ' data-ns-src="' + s.n + '"');
        }); return h;
    }
    function hz(f) { return f >= 1000 ? fmt(f / 1000, 1) + ' kHz' : fmt(f, 0) + ' Hz'; }
    var RULE = { '85/3': '85 dBA for 8 h, half the time per 3 dB', '90/5': '90 dBA for 8 h, half the time per 5 dB', eu: 'daily exposure 80 / 85 / 87 dB(A)' };
    function names(l) { return l.map(function (r) { return esc(r.name); }).join(', '); }
    function paintPeople(r) {
        var R = r.ppl.rows, eu = r.rule === 'eu', rel = r.relief, h = '', v = '', W = r.ppl.worst, blow = r.src.list.filter(function (s) { return s.relief; });
        var head = ['Place', 'Level, dBA'].concat(rel ? ['When it blows'] : [], ['With margin', 'Longest stay', 'Planned', 'Verdict']);
        var W1 = { ok: 'within the limit', warn: 'measure first', bad: 'too long' };
        h += tbl(head, R.map(function (p) { return ['<b>' + esc(p.name) + '</b>', p.L == null ? 'no distance' : dB(p.L)].concat(rel ? [p.Lr == null ? '—' : dB(p.Lr)] : [], [p.Lp == null ? '—' : dB(p.Lp), '<span title="' + (p.stayBare == null ? '' : 'Without the margin: ' + time(p.stayBare)) + '">' + time(p.stay) + '</span>', p.h > 0 ? hrs(p.h) : '—', p.st ? verd(p.st, p.L >= 115 ? '115 dBA' : W1[p.st]) : 'no hours']); }));
        // one line per finding with all its places, the worst first
        var L = {}, add = function (k, t) { (L[k] = L[k] || []).push(t); }, B = esc(blow.map(function (s) { return s.name; }).join(', '));
        R.forEach(function (p) {
            var n = esc(p.name), j = p.j, at = n + ' ' + hrs(p.h || 0); if (p.L == null) { add('none', n); return; }
            if (p.L >= 115) add('l115', n); else if (p.Lp >= 115) add('n115', n);
            if (p.Lr != null && p.Lr >= 85) add(p.Lr >= 115 ? 'b115' : 'blow', n + ' ' + dB(p.Lr) + ' dBA' + (p.Lr >= 115 ? '' : ', longest ' + time(p.stayR))); if (!j) return;
            if (eu) { if (j.dp >= 80) add(j.d >= 85 ? 'eu85' : j.dp >= 85 ? 'euNear' : 'eu80', at + ', ' + dB(j.d) + ' dB(A), with the margin ' + dB(j.dp)); if (j.dp >= 87) L.eu87 = 1; } else if (j.d > 1) add('long', at + (p.L >= 115 ? '' : ', longest ' + time(p.stay))); else if (j.dp > 1) add('near', at);
            if (r.rule === '90/5' && j.dp > 0.5) add('half', n);
            if (p.st === 'ok') add('ok', at); else if (j.st === 'ok') add('but', at + ' (' + { missing: 'a source has no distance', sonic: 'a source is louder than shown', wet: 'there is liquid in a source', cold: 'a source is an estimate' }[p.why] + ')');
        });
        var miss = {}; R.forEach(function (p) { if (p.L != null) p.missing.forEach(function (m) { (miss[m] = miss[m] || []).push(p.name); }); }); miss = Object.keys(miss).map(function (m) { return esc(m) + ' (' + esc(miss[m].join(', ')) + ')'; }).join(', ');
        [['l115', 'bad', '115 dBA or more: @. Nobody goes there without hearing protection, for any time.'], ['b115', 'bad', 'While ' + B + ' blows: @. Nobody stays there without hearing protection, for any time.'], ['long', 'bad', 'Too long: @.'], ['eu85', 'bad', 'Hearing protection must be worn and a noise plan is needed: @.'],
            ['n115', 'warn', 'Can be above 115 dBA: @. Then nobody goes there without hearing protection, for any time.'], ['near', 'warn', 'Within the limit, but the calculation can be ' + fmt(r.margin, 0, 1) + ' dB low: @. Measure before people stay that long.'], ['euNear', 'warn', 'Protection must be offered, and from 85 dB(A) on worn: @. Measure first.'], ['eu80', 'warn', 'Protection must be offered: @.'], ['blow', 'warn', 'While ' + B + ' blows: @.'],
            ['but', 'warn', 'Within the limit for what is known, no ✓: @.'], ['none', 'warn', 'No distance to any source, so no level: @.'], ['half', 'warn', 'More than half of the dose of a day: @. The same rule asks for a hearing programme.'], ['ok', 'ok', 'Within the limit, also with the margin: @.']].forEach(function (x) { if (L[x[0]]) v += line(x[1], x[2].replace('@', function () { return L[x[0]].join('; '); })); });
        if (L.eu87) v += line('warn', 'The limit of 87 dB(A) counts under the protector. The page has no data of protectors.'); if (miss) v += line('warn', 'Sources without a distance: ' + miss + '. They count nothing there.');
        var ear = R.filter(function (p) { return p.L >= 85; }); if (ear.length) v += line('warn', 'Hearing protection area, 85 dBA or more: ' + names(ear) + '.');
        h = box('People', h + v + note('Limit: ' + RULE[r.rule] + ' (' + { '85/3': 'NIOSH 1998', '90/5': 'OSHA 29 CFR 1910.95, Table G-16', eu: 'Directive 2003/10/EC' }[r.rule] + '). Longest stay' + (eu ? ' up to 85 dB(A) of daily exposure' : '') + ' and verdict count with the margin of ' + fmt(r.margin, 0, 1) + ' dB on calculated sources. No credit for hearing protection. A person stands opposite the middle of the bare pipe; the ground is not counted.'));
        if (W) h += box('The worst place', row('Place', esc(W.name)) + row('Level', dB(W.L) + ' dBA') + (W.Lr != null ? row('With the relief valve blowing', dB(W.Lr) + ' dBA') : '') + row('Longest stay', time(W.stay)) + (W.stayR != null ? row('Longest stay while it blows', time(W.stayR)) : '') + W.parts.slice().sort(function (a, b) { return b.L - a.L; }).map(function (p) { return row(esc(p.s.name) + ', at ' + ft(p.d), dB(p.L) + ' dBA' + (p.share != null ? ', ' + fmt(100 * p.share, 0) + ' %' : ', when it blows')); }).join('') + (r.bg > 0 ? row('Background', dB(r.bg) + ' dBA') : ''));
        var Y = r.ppl.day; if (Y) h += box('The day of one person', row('Hours at ' + Y.n + ' places, one after the other', hrs(Y.hours)) + (eu ? row('Daily exposure', dB(Y.d) + ' dB(A)') + row('With the margin', dB(Y.dp) + ' dB(A)') : row('Dose (limit 1)', fmt(Y.d, 2)) + row('With the margin', fmt(Y.dp, 2))) + line(Y.st, 'One person at all these places in one day: ' + { ok: 'within the limit, also with the margin.', warn: 'measure before one person does all of it.', bad: 'too much for one day. Share the work.' }[Y.st]));
        return h + box('Level against distance', '<div class="chart-wrap"><canvas id="ns_dist" width="600" height="300"></canvas></div>');
    }
    function paintWalls(r) {
        var W = r.wall, bare = '<div class="info-bar">Can the sound inside the pipe crack a branch or a welded support after the valve? The numbers are dB of sound power inside the pipe, not dBA, and say nothing about hearing.</div>';
        if (!W.rows.length) return bare + box('Pipe walls', '<div>' + 'No choke, control valve or relief valve into a line among the sources.' + '</div>');
        var one = function (name, a, src) { var n = esc(name), t = '';
            if (a.st === 'bad') t += line('bad', n + ': above the limit. A crack at a branch or welded support is likely after a short time. Lower the pressure drop per stage, take a low-noise valve or a thicker pipe.');
            else if (a.st === 'near') t += line('warn', n + ': only with the addition for choked flow above the limit. Ask a specialist.'); else if (a.st === 'warn') t += line('warn', n + ': below the limit for the pipe, but above 155 dB. Every welded branch and support down to the next vessel needs its own check. Use forged tees or wrapped branches, no small welded branches near the valve.'); else t += line('ok', n + ': below 155 dB, no further check.');
            if (a.dt > 115) t += line('warn', n + ': D/t ' + fmt(a.dt, 0) + ' is thinner than any pipe in the data.'); if (src && src.kind === 'psvline') t += line('warn', n + ': the rate has to be what the valve passes when it is open, not the load it was sized for.'); return t; };
        var ST = { ok: 'below 155 dB', warn: 'check branches', near: 'ask a specialist', bad: 'above the limit' }, cell = function (n, a) { return ['<b>' + esc(n) + '</b>', fmt(a.dt, 1), dB(a.pwl) + ' dB', dB(a.pwlc) + ' dB', dB(a.lim) + ' dB', verd(a.st === 'near' ? 'warn' : a.st, ST[a.st])]; };
        var rows = W.rows.map(function (a) { return cell(a.s.name, a); }), v = W.rows.map(function (a) { return one(a.s.name, a, a.s); }).join(''); if (W.header) { rows.push(cell('Common header', W.header)); v += one('Common header', W.header); }
        var low = W.rows.filter(function (a) { return a.dt < 46; }); return bare + box('Pipe walls', tbl(['Source', 'D/t', 'Sound power', 'With choked flow', 'Limit', 'Verdict'], rows) + v + note('Sound power after Carucci and Mueller (1982), limit after Eisinger (1996), 3 dB below the line at failure. The addition of 6 dB for choked flow is an assumption: it can only turn a pass into a warning. Steel pipe. ' + (low.length ? 'Below D/t 46 the pipe is thicker than in the data: on the safe side. ' : '') + 'Provisional: no published example with all inputs. Flow can shake the line as well: see Line shaking.'));
    }
    function paintShake(r) {
        var R = r.shake.rows; if (!R.length) return '<div class="info-bar rp-skip" data-ns-p="shake">Is the flow strong enough to shake a line on its supports until something cracks, and how close do the supports have to be? Type a line above, or take the lines of the Flowline page.</div>'; var v = '', any = function (f) { return R.filter(f); };
        var ST = { LOW: 'holds', BRANCH: 'brace the branches', BRACE: 'brace the line', SHAKES: 'will shake', NOT_COVERED: 'not covered', TOO_LONG: 'span too long', NO_SPAN: 'no span' };
        R.forEach(function (x) { var n = esc(x.name);
            if (x.code === 'NO_SPAN') v += line('warn', n + ': type the longest distance between two supports, or a measured frequency.'); else if (x.code === 'TOO_LONG') v += line('bad', n + ': the span is far too long.');
            else if (x.code === 'NOT_COVERED') v += line('warn', n + ': not covered. For this pipe size the method has no confirmed numbers for so long a span. Supports every ' + ft1(x.spanMed_ft) + ' or closer make it medium stiff.');
            else if (x.code === 'SHAKES') v += line('bad', n + ': the line will shake. Supports closer, larger pipe or less flow.'); else if (x.code === 'BRACE') v += line('warn', n + ': brace the line and its small branches, look at it when flow starts.'); else if (x.code === 'BRANCH') v += line('warn', n + ': the main line holds. Check small branches (drains, gauges): brace them in two directions.'); else if (x.shown === 'ok') v += line('ok', n + ': the line holds.'); });
        var g = any(function (x) { return x.guess; }), s = any(function (x) { return x.slug; }); if (g.length) v += line('warn', 'The wall was worked out from the bore: check it. ' + names(g) + '.'); if (s.length) v += line('warn', 'Slugs in ' + names(s) + ': they hit the bends much harder than this check knows.');
        return box('Line shaking', tbl(['Line', 'Score', 'Verdict', 'Lowest frequency', 'Support', 'ρv²', 'Longest span, stiff', 'Longest span, medium stiff'], R.map(function (x) { return ['<b>' + esc(x.name) + '</b>', x.lof == null ? '—' : fmt(x.lof, 2), x.shown ? verd(x.shown, x.code === 'LOW' && x.shown === 'warn' ? (x.guess ? 'check the wall' : 'slugs') : ST[x.code]) : ST[x.code], x.f1 == null ? '—' : fmt(x.f1, 1) + ' Hz' + (x.measured ? ' (measured)' : ''), x.clsName || '—', u(x.rv2 / 1.488164, 'momentumFlux', 0, 'lb/ft·s²') + (x.strong ? ', strong flow' : ''), ft1(x.spanStiff_ft), ft1(x.spanMed_ft)]; })) + v +
            note('ρv² against a factor for size, wall and support (Energy Institute 2008 form). The score is no probability: below 0.3 the line holds, from 1 on it shakes. The support class comes from the lowest frequency of a straight span resting on both ends; a bend, a valve or a loose block makes it lower. Not covered: slugs, water hammer, wind, pumps and compressors, side branches that whistle, the small branches themselves, hoses, plastic pipe. No fatigue calculation.'));
    }
    function ft1(v) { return u(v, 'length', 1, 'ft', 1); }
    function paintLiquid(r) {
        var R = r.liq.rows; if (!R.length) return '<div class="info-bar rp-skip" data-ns-p="liq">Does a level control valve or another valve with liquid cavitate? Type pressures, temperature and Cv of a valve above.</div>'; var v = '', T = { FLASH: ['bad', 'flashing', 'flashing. Vapour stays in the line.'], FULL: ['bad', 'full cavitation', 'full cavitation. The valve can wear out in days.'], STARTS: ['warn', 'cavitation starts', 'cavitation starts: noise and wear. Take the drop in two steps or a hardened trim.'], GAS_OUT: ['warn', 'gas comes out', 'the pressure drop frees gas in the valve. This is flashing, not cavitation: expect noise and wear, size it for two phases.'], NO_PC: ['warn', 'not judged', 'type the critical pressure of the oil to judge cavitation.'], NONE: ['ok', 'no cavitation', 'no cavitation.'] };
        R.forEach(function (x) { var n = esc(x.name), t = T[x.code]; if (x.code !== 'NONE' || x.st === 'ok') v += line(t[0], n + ': ' + t[2]); if (x.gassy) v += line('warn', n + ': dissolved gas comes out in the valve. Noise and wear can start earlier than shown.'); });
        return box('Liquid valves', tbl(['Valve', 'Pressure drop', 'Vapour pressure', 'x_F', 'Starts at x_F', 'Full from a drop of', 'Verdict'], R.map(function (x) { return ['<b>' + esc(x.name) + '</b>', u(x.dp, 'pressure', 0, 'psi'), u(x.pv, 'pressureA', x.pv < 50 ? 2 : 0, 'psia', x.pv < 50 ? 1 : 0), x.xF == null ? '—' : fmt(x.xF, 3), x.xFz1 == null ? '—' : fmt(x.xFz1, 3), x.dpChoke == null ? '—' : u(x.dpChoke, 'pressure', 0, 'psi'), verd(x.code === 'NONE' ? x.st : T[x.code][0], x.code === 'NONE' && x.st !== 'ok' ? 'gas in the water' : T[x.code][1])]; })) + v +
            note('Start of cavitation after IEC 60534-8-4, full cavitation after IEC 60534-2-1; x_F = pressure drop ÷ (pressure before − vapour pressure). Water from a separator holds dissolved gas, oil from a separator is at its bubble point. No level in dB is given for liquids.'));
    }

    // ── one calculation ──────────────────────────────────────────────
    var SUBP = null;
    function show(r, inp) {                          // which fields the kinds need, the names of the sources in the table of people
        var used = {}; inp.sources.forEach(function (s) { used[s.n] = s; }); for (var n = 1; n <= NS; n++) (function (n) {
            var s = used[n], need = s ? E().NEED[s.kind] : [], kind = str(sid(n, 'kind')), vis = function (el, on) { if (el) el.hidden = !on; };
            STREAM.concat(PIPE, MORE, DATA, ['hl']).forEach(function (k) { var e = $(sid(n, k)); vis(e && e.closest('.fg-item'), need.indexOf(k) >= 0); }); vis($(sid(n, 'name')).closest('.fg-item'), !!s); $(sid(n, 'kind')).closest('.fg-item').classList.toggle('rp-skip', !s);
            var c = CARDS[n]; if (c) { each(c.querySelectorAll('.fg'), function (g) { var on = [].some.call(g.children, function (x) { return !x.hidden; }), hd = g.previousElementSibling, f = g.closest('.wts-fold'); if (f) f.hidden = !on; else { g.hidden = !on; if (hd && hd.classList.contains('fg-head')) hd.hidden = !on; } }); }
            var d = s && E().DEF[s.kind]; DATA.forEach(function (k) { var e = $(sid(n, k)); if (e) e.placeholder = d && d[k] != null ? fmt(d[k], 0, 2) : ''; }); var q = $(sid(n, 'name')); q.placeholder = s ? E().KIND[s.kind] : ''; var cv = $(sid(n, 'cv')); cv.placeholder = r.src.ok && s && s.kind !== 'choke' && E().NEED[s.kind].indexOf('cv') >= 0 ? fmt(r.src.list.filter(function (x) { return x.n === n; })[0].v.cvNeed, 1) : ''; $(sid(n, 'len')).placeholder = 'endless';
            var ql = $(sid(n, 'q')).closest('.fg-item').querySelector('label'); if (kind === 'psvline' || kind === 'vent') ql.setAttribute('data-short', 'Gas rate when open'); else ql.setAttribute('data-short', 'Gas rate'); $(sid(n, 'q')).title = kind === 'psvline' || kind === 'vent' ? 'The flow the valve passes when it is open, not the load it was sized for' : '';
            vis($('ns_drow' + n), !!s); if ($('ns_dlab' + n)) $('ns_dlab' + n).textContent = s ? 'To ' + s.name + ' (' + lab('length', 'ft') + ')' : ''; for (var k = 1; k <= NP; k++) if (s) { var x = $('ns_p' + k + '_d' + n), t = 'Place ' + k + ', distance to ' + s.name; x.setAttribute('aria-label', t); x.setAttribute('data-find', t); }
        })(n);
        each(D.querySelectorAll('#ns_root [data-ns-u]'), function (e) { var c = e.getAttribute('data-ns-u'), i = e.getAttribute('data-ns-i'); e.textContent = '(' + (c ? lab(c, i) : i) + ')'; });
        for (var j = 1; j <= NV; j++) { var o = str('ns_v' + j + '_liquid'), e1 = $('ns_v' + j + '_pv'), e2 = $('ns_v' + j + '_pc'), row1 = r.liq.rows.filter(function (x) { return x.n === j; })[0], U = G.WTS_units; e1.placeholder = row1 && isNaN(num('ns_v' + j + '_pv')) ? fmt(U && U.format ? U.format(row1.pv, 'pressureA').value : row1.pv, 0, 1) : ''; e2.placeholder = /water/.test(o) ? fmt(U && U.format ? U.format(3206.2, 'pressureA').value : 3206.2, 0) : ''; $('ns_v' + j + '_fl').placeholder = fmt(0.9, 0, 2); $('ns_v' + j + '_fd').placeholder = fmt(0.46, 0, 2); }
        if (SUBP) for (var m = 1; m <= NS; m++) { SUBP.badge(String(m), 0); var b = SUBP.list.querySelector('#wts_t_noise_src_' + m); if (b) { b.classList.toggle('ns-off', !used[m]); b.title = used[m] ? used[m].name : 'Source ' + m + ': not used'; } }
    }
    function _calc() {
        var root = $('ns_root'), res = $('ns_res'); if (!root || !res) return null; each(root.querySelectorAll('.input-err'), function (e) { e.classList.remove('input-err'); });
        var inp = read(), r = E().compute(inp), h = ''; show(r, inp);
        h += r.src.ok ? paintSources(r) : errs('src', r.src.errors); h += !r.src.ok ? '<div class="info-bar rp-skip" data-ns-p="people">The sources are not complete: see the tab Sources.</div>' : r.ppl.ok ? paintPeople(r) : errs('people', r.ppl.errors);
        h += !r.src.ok ? '<div class="info-bar rp-skip" data-ns-p="walls">The sources are not complete: see the tab Sources.</div>' : r.wall.ok ? paintWalls(r) : errs('walls', r.wall.errors); h += r.shake.ok ? paintShake(r) : errs('shake', r.shake.errors); h += r.liq.ok ? paintLiquid(r) : errs('liq', r.liq.errors);
        res.innerHTML = h; var ok = $('ns_wallok'), g = r.shake.ok && r.shake.rows.some(function (x) { return x.guess; }); if (ok) ok.hidden = !g;
        G.WTS_state = G.WTS_state || {}; G.WTS_state.noise = { ok: r.src.ok && r.ppl.ok, result: r, ts: Date.now() }; charts(r); res.setAttribute('data-done', '1'); return r;
    }
    G.calcNoise = function () { return canon(_calc); };
    function result() { var s = G.WTS_state && G.WTS_state.noise; return s ? s.result : null; }

    // ── the form of the page ─────────────────────────────────────────
    var CARDS = {}, PICK = '1';
    function top(l, pick) { var o = null; l.forEach(function (x) { var v = pick(x); if (v != null && (o === null || v > o.v)) o = { v: v, x: x }; }); return o; }
    var RANK = { bad: 3, near: 2, warn: 2, ok: 1 };
    function answers(F) {
        var r = result(), n = F.count || {}, S = r && r.src.ok ? r.src.list : [], loud = top(S, function (s) { return s.piped ? s.L1 : null; }), W = r && r.ppl.ok ? r.ppl.worst : null, a = r && r.wall.ok ? top(r.wall.rows.concat(r.wall.header ? [r.wall.header] : []), function (x) { return RANK[x.st]; }) : null, l = r && r.shake.ok ? top(r.shake.rows, function (x) { return RANK[x.shown] || 0; }) : null, w3 = { 3: 'no', 2: 'look', 1: 'ok' }, s3 = { 3: 'bad', 2: 'warn', 1: 'ok' };
        var fix = r ? [['src', 'src'], ['ppl', 'people'], ['wall', 'walls'], ['shake', 'shake'], ['liq', 'liq']].filter(function (x) { return !r[x[0]].ok && (r[x[0]].errors || []).length; }).map(function (x) { return x[1]; })[0] : null;      // a wrong or missing entry: no ✓ on the tile
        return [{ label: 'Loudest at 1 m', title: loud ? loud.x.name + ', 1 m from the pipe after it' : 'Only for a choke or valve into a pipe', value: loud ? dB(loud.v) + ' dBA' : '—', open: 'src' }, { label: 'Worst place', title: W ? W.name + ': ' + dB(W.L) + ' dBA, without the margin' : 'Type the distances', value: W ? dB(W.L) + ' dBA' : '—', st: W ? (W.L >= 115 ? 'bad' : W.L >= 85 ? 'warn' : null) : null, open: 'people' },
            { label: 'Longest stay there', title: W ? W.name + ', a day, with the margin' : '', value: W ? time(W.stay) : '—', open: 'people' }, { label: 'Pipe wall', title: 'Sound inside the pipe against the limit of the wall', value: a ? w3[a.v] : '—', st: a ? s3[a.v] : null, open: 'walls' }, { label: 'Line shaking', title: l && !l.v ? 'Type the spans between the supports' : 'Flow against the supports', value: l ? w3[l.v] || 'no span' : 'no line', st: l ? s3[l.v] || null : null, open: 'shake' },
            { label: 'Checks', value: !r ? '—' : fix ? 'entry to fix' : n.bad ? n.bad + ' not right' : n.warn ? n.warn + ' to look at' : 'all right', st: !r ? null : fix || n.bad ? 'bad' : n.warn ? 'warn' : 'ok', at: fix ? '.val-error:not(.wts-pane-off)' : '.pgk-say:not(.wts-pane-off) .pgk-l', open: fix || ['src', 'people', 'walls', 'shake', 'liq'].filter(function (t) { return ((F.saysBy || {})[t] || []).some(function (x) { return x.st === (n.bad ? 'bad' : 'warn'); }); })[0] || 'src' }];
    }
    var MAPS = [];                                   // the maps of Take from: their ids follow the source that is open
    function map(o) { var m = {}; MAPS.push({ m: m, o: o }); return m; }
    function aim() { MAPS.forEach(function (x) { Object.keys(x.m).forEach(function (k) { delete x.m[k]; }); Object.keys(x.o).forEach(function (k) { x.m[sid(PICK, k)] = x.o[k]; }); }); }
    function made(name) { var f = function () { var F = P() && P().get('noise'); if (F) F.tab('src'); }; f.nm = name; return f; }
    // the name comes with the values, so that Undo takes it back too; a name somebody typed stays
    function named(name) { var i = sid(PICK, 'name'), v = str(i); return !v || /^(Gas PCV|Choke|Choke \d|Relief valve|Flare)$/.test(v) ? v === name ? [] : [{ id: i, label: 'Source ' + PICK + ': name', now: v, next: name, value: name }] : []; }
    function stays(t) { return function () { return { why: t }; }; }
    function kindOf(k) { return function () { return k; }; }
    // a page whose result stands in the window: worked out aside once when it is not there
    var ASKED = {}; function worked(route, get) { var v = get(); if (v || ASKED[route] || typeof G.WTS_workOut !== 'function') return v; ASKED[route] = true; try { G.WTS_workOut(route); } catch (e) { /* stays empty */ } return get(); }
    function wallOf(id) { var w = E().wall(id); return w ? w.wt : { why: 'type the wall' }; }
    function saved(r) { return P() && P().saved ? P().saved(r) : {}; }
    function sim() { return P() && P().SOURCES ? P().SOURCES.sim.get() : null; }
    function takes() {
        MAPS = []; var FR = function () { return G.WTS_chokeTake && G.WTS_chokeTake.FROM || {}; }, tk = {}, BORE = stays('type the bore at the outlet of the valve'), PIPE_STAYS = stays('stays: not known there'), pg = function (g) { return g.patm > 0 ? g.patm : 14.696; };
        var liq = function (g) { return (g.oil || 0) + (g.water || 0); }, SIMP = function (n) { return function (g) { return P().simPipe(g, n, 'id'); }; }, SIMW = function (n) { return function (g) { return P().simPipe(g, n, 'wall'); }; };
        tk.simchoke = { page: 'wts', label: 'Simulator, choke', hint: 'steady results', why: 'Open the simulator once: it has no result yet', get: sim, done: made('Choke'), map: map({ kind: kindOf('choke'), q: 'gas', liq: liq, sg: 'sg', p1: 'whp', p2: 'p2', t1: 'wht', bean: 'bean', vd: BORE, id: SIMP('choke to heater'), wt: SIMW('choke to heater') }) };
        tk.simpcv = { page: 'wts', label: 'Simulator, gas valve', hint: 'of the separator', why: 'Open the simulator once: it has no result yet', get: sim, done: made('Gas PCV'), map: map({ kind: kindOf('valve'), q: 'gas', liq: kindOf(0), sg: 'sg', p1: 'psep', p2: 'pv', t1: 'tarr', vd: BORE, id: SIMP('flare'), wt: SIMW('flare') }) };
        tk.chokeperf = { page: 'chokeperf', label: 'Choke Performance', hint: 'gas through one bean', why: 'No gas result of yours there yet', done: made('Choke'), get: function () { var s = G.WTS_state && G.WTS_state.chokeperf, x = FR().chokeperf && FR().chokeperf.get(saved('chokeperf')); if (!s || !s.ok || !x || s.fluid !== 'gas' || !(s.q > 0)) return null; return Object.assign({}, x, { q: s.q / 1000 }); }, map: map({ kind: kindOf('choke'), q: 'q', liq: kindOf(0), sg: 'sg', p1: 'p1', p2: 'p2', t1: 't', bean: 'bean', cd: 'cd', vd: BORE, id: PIPE_STAYS, wt: PIPE_STAYS }) };
        var dual = function (k) { return function () { var c = worked('choke', function () { return G._chokeLast || null; }), x = FR().choke && FR().choke.get(saved('choke')); if (!c || !x || c.ft !== 'gas') return null; return { q: c.Qgas / 1000, sg: x.sg, t: k === 1 ? x.t : null, cd: x.cd, p1: k === 1 ? c.P1 : c.P2, p2: k === 1 ? c.P2 : c.P3, bean: k === 1 ? c.s1 : c.s2 }; }; };
        [1, 2].forEach(function (k) { tk['dual' + k] = { page: null, label: 'Dual Choke, ' + (k === 1 ? 'first' : 'second') + ' choke', hint: k === 1 ? 'P1 to P2' : 'P2 to P3', why: 'No gas result of yours there yet', done: made('Choke ' + k), get: dual(k), map: map({ kind: kindOf('choke'), q: 'q', liq: kindOf(0), sg: 'sg', p1: 'p1', p2: 'p2', t1: k === 1 ? 't' : stays('type the temperature after the first choke'), bean: 'bean', cd: 'cd', vd: BORE, id: PIPE_STAYS, wt: PIPE_STAYS }) }; });
        tk.chokeflow = { label: 'Choke Flow Rates', hint: 'pressures, bean, gas', why: 'Nothing was entered there yet', done: made('Choke'), get: function () { return FR().chokeflow ? FR().chokeflow.get(saved('chokeflow')) : null; }, map: map({ kind: kindOf('choke'), q: stays('type the rate, that page keeps none'), sg: 'sg', p1: 'p1', p2: 'p2', t1: 't', bean: 'bean', cd: 'cd', vd: BORE, id: PIPE_STAYS, wt: PIPE_STAYS }) };
        var lines = function () { var g = parseFloat(saved('sephand').sh_gqty); return g > 1 ? g : 1; };
        tk.sephand = { page: 'sephand', label: 'Separator Handling, gas valve', hint: 'rate of one gas line', why: 'No result there yet', done: made('Gas PCV'), get: function () { var k = worked('sephand', function () { return G._shKeep || null; }), i = k && k.inp, f = saved('sephand'); if (!i || !(i.Qg_MMSCFD > 0)) return null; return { q: i.Qg_MMSCFD / lines(), sg: i.gasSG, p1: i.P_psig, p2: i.Pd_psig, t: i.T_C * 1.8 + 32, vd: parseFloat(f.sh_gpcv) || 2, id: parseFloat(f.sh_gline) || 3 }; },
            not: function () { return lines() > 1 ? [{ label: 'This is one of ' + lines() + ' lines', now: '', value: null, why: 'enter the other as its own source' }] : null; }, map: map({ kind: kindOf('valve'), q: 'q', liq: kindOf(0), sg: 'sg', p1: 'p1', p2: 'p2', t1: 't', vd: 'vd', id: 'id', wt: stays('stays: not known there') }) };
        var flow = function () { var s = G.WTS_state && G.WTS_state.flowline; return s && s.ok && s.result ? s.result : null; }, note0 = function () { return [{ label: 'Pipe wall', now: '', value: null, why: 'worked out from the bore: check it' }]; };
        tk.flchoke = { page: 'flowline', label: 'Flowline, choke', hint: 'and the line after it', why: 'No result with gas there yet', done: made('Choke'), get: function () { var r = flow(), c = r && r.choke; if (!c || !c.deliver || !(r.fluid.qg > 0)) return null; return { q: r.fluid.qg, liq: r.fluid.qo + r.fluid.qw, sg: r.fluid.sgg, p1: c.whp, p2: c.p2, id: r.well.segments[0].id }; }, not: note0, map: map({ kind: kindOf('choke'), q: 'q', liq: 'liq', sg: 'sg', p1: 'p1', p2: 'p2', t1: stays('type the temperature before the choke'), bean: stays('type the bean'), vd: BORE, id: 'id', wt: function (g) { return wallOf(g.id); } }) };
        tk.flpcv = { page: 'flowline', label: 'Flowline, gas valve', hint: 'and the flare line', why: 'No result with a flare line there yet', done: made('Gas PCV'), get: function () { var r = flow(), c = r && r.pcv; if (!c || !c.passes) return null; return { q: r.fluid.qg, sg: r.fluid.sgg, p1: c.pIn, p2: c.pOut, t: c.tIn, id: r.flare.segments[0].id }; }, not: note0, map: map({ kind: kindOf('valve'), q: 'q', liq: kindOf(0), sg: 'sg', p1: 'p1', p2: 'p2', t1: 't', vd: BORE, id: 'id', wt: function (g) { return wallOf(g.id); } }) };
        tk.prv = { label: 'Relief Sizing, gas', hint: 'what its orifice passes', why: 'The gas tab has no valve with an orifice large enough yet', done: made('Relief valve'), get: function () { var g = worked('prv', function () { return (G._prvBy || {}).gas || null; }); if (!g || !(g.A_in2 > 0) || !g.orifice || g.orifice.area_in2 < g.A_in2) return null; var a = g.siteAtm > 0 ? g.siteAtm : 14.7, V = 379.484, back = g.P2 - a; return { q: g.W * g.orifice.area_in2 / g.A_in2 * 24 * V / g.M / 1e6, sg: g.M / 28.9647, p1: g.P1 - a, p2: back > 0.05 ? back : 0, t: g.T - 460, back: back > 0.05 }; },
            map: map({ kind: function (g) { return g.back ? 'psvline' : { why: 'choose: into a line, or open to the air' }; }, q: 'q', liq: kindOf(0), sg: 'sg', p1: 'p1', p2: 'p2', t1: 't', vd: BORE, id: PIPE_STAYS, wt: PIPE_STAYS }) };
        tk.flare = { label: 'Flare Simulation', hint: 'sound power', why: 'Open Flare Simulation once', done: made('Flare'), get: function () { var k = worked('flare', function () { return G._flKeep || null; }); return k && fin(k.PWL) ? { pwl: k.PWL } : null; }, map: map({ kind: kindOf('flare'), pwl: 'pwl' }) };
        Object.keys(tk).forEach(function (k) { var d = tk[k].done, was = tk[k].not; if (d && d.nm) tk[k].not = function () { return named(d.nm).concat(was ? was() : []); }; });
        aim(); return tk;
    }
    // the lines of the Flowline page → the table of Line shaking
    function registerLines() {
        var T = G.WTS_takeFrom; if (!T) return; var get = function () { var s = G.WTS_state && G.WTS_state.flowline, r = s && s.ok ? s.result : null, l = []; if (!r) return null; var dry = !(r.fluid.qo > 0) && !(r.fluid.qw > 0), max = function (a, b) { return Math.max(a || 0, b || 0); };
            [[r.well, dry, true], [r.flare, true, false]].forEach(function (q) { if (!q[0] || q[0].lost) return; var slug = q[2] && q[0].segments.some(function (x) { return x.patterns.indexOf('intermittent') >= 0; }); q[0].segments.forEach(function (x) { if (!x.in || !x.out) return; var f = function (g) { return g.rhoN * g.vm * g.vm; }; l.push({ name: x.name, id: x.id, rv2: max(f(x.in), f(x.out)), rho: max(x.in.rhoN, x.out.rhoN), mu: q[1] && x.in.props ? x.in.props.mug : null, slug: slug, w: E().wall(x.id) }); }); });
            return l.length ? l : null; };
        var five = function (v) { return Number((+v).toPrecision(5)); };
        T.register({ id: 'noise_lines', page: 'flowline', label: 'Flowline, all lines', hint: 'for Line shaking', to: ['noise'], ready: function () { return get() ? { ok: true } : { ok: false, why: 'No result there yet' }; }, run: function () {
            var l = (get() || []).slice(0, NL), rows = [], nam = function (n) { return function (r) { r.label = 'Line ' + n + ', ' + r.label; return r; }; }, R = P().row;
            l.forEach(function (x, i) { var n = i + 1, p = 'ns_l' + n + '_', e = $(p + 'name'), put = nam(n), one = function (k, w, v, why) { var r = R(p + k, v == null ? null : five(v)); r.label = w; if (v == null) r.why = why; if (v != null || r.now !== '') rows.push(put(r)); };
                rows.push({ id: p + 'name', label: 'Line ' + n + ', name', now: e.value, next: x.name, value: x.name }); one('od', 'outside diameter, from the bore: check', x.w && x.w.od, 'type outside diameter and wall'); one('wt', 'wall, from the bore: check', x.w && x.w.wt, 'type outside diameter and wall'); one('rv2', 'ρv²', x.rv2); one('rho', 'density', x.rho); one('mu', 'gas viscosity', x.mu, 'blank: gas with liquid'); });
            G.WTS_ui.take({ title: 'From Flowline, all lines', from: 'Flowline', rows: rows, done: function (c) {
                var m = marks(); if (c > 0) { canon(function () { l.forEach(function (x, i) { var n = i + 1; if (!x.w) { $('ns_l' + n + '_od').value = ''; $('ns_l' + n + '_wt').value = ''; } if (x.mu == null) $('ns_l' + n + '_mu').value = ''; m['g' + n] = !!x.w; m['s' + n] = x.slug; }); }); setMarks(m); } else { l.forEach(function (x, i) { m['g' + (i + 1)] = m['s' + (i + 1)] = false; }); setMarks(m); }
                G.calcNoise(); var F = P().get('noise'); if (F) { F.rowsNow(); F.tab('shake'); F.after(); } } });
        } });
    }
    var CSS = '.main:is([data-w=xl],[data-w=l]) #ns_root.ns-wide .wts-io{--wts-in:480px!important}.main:is([data-w=xl],[data-w=l]) #ns_root .ns-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 18px}#ns_root .ns-two>div>.rrow{max-width:none}#ns_root .ns-ppl input.input-err{border-color:var(--red);background:rgba(248,81,73,.06)}#ns_root .ns-pick{display:flex;align-items:center;gap:8px;margin:0 0 6px;font-size:12px;color:var(--text2)}#ns_root .ns-pick .wts-tabs{margin:0}#ns_root .ns-pick .wts-tab{min-width:34px;justify-content:center}#ns_root .ns-pick .wts-tab.ns-off:not([aria-selected=true]){font-weight:400;color:var(--text2)}#ns_root .ns-ppl td:first-child{font-size:12px;line-height:1.2;min-width:104px;max-width:150px}#ns_root .ns-ppl th{text-align:left}#ns_root .ns-ppl td.pgk-name{width:auto;min-width:66px}#ns_root .ns-ppl .pgk-name input{padding:2px 3px;font-size:11px;letter-spacing:-.2px}@media (max-height:700px){#ns_root .ns-pick{margin-bottom:3px}#ns_root .fg.wts-line{gap:0 16px}}' +
        '#ns_root .val-error li.is-go{cursor:pointer;text-decoration:underline}#ns_root :is(#ns_tl,#ns_tv) input[type=number]{min-width:74px}#ns_root #ns_tl input[id$=_rv2]{min-width:88px}#ns_root :is(#ns_tl,#ns_tv) .pgk-name{width:22%;min-width:150px}#ns_root #ns_tv select{min-width:176px}#ns_root .ns-ok{margin-top:6px}@media (pointer:coarse){#ns_root .ns-pick .wts-tab{min-width:44px}}#ns_root .ns-ppl :is(td,th):first-child{position:sticky;left:0;z-index:1;background:var(--bg3)}.main:is([data-w=m],[data-w=s]) #ns_root .ns-ppl td:first-child{min-width:62px;width:66px;overflow-wrap:break-word}.main:is([data-w=m],[data-w=s]) #ns_root .ns-ppl td.pgk-name{min-width:62px}@media (pointer:coarse){.main:is([data-w=m],[data-w=s]) #ns_root .ns-ppl td.pgk-name{min-width:70px}}.main:is([data-w=m],[data-w=s]) #ns_root .ns-ppl input{padding:2px;min-width:0;width:100%}';
    function css() { if (G.WTS_rowTable) G.WTS_rowTable.css(); if (!D.head || $('ns_css')) return; var s = D.createElement('style'); s.id = 'ns_css'; s.textContent = CSS; D.head.appendChild(s); }
    function form() {
        var left = [], n, own = function (l) { return function (k) { return sid(l, k); }; }; for (n = 1; n <= NS; n++) { var i = own(n); left.push({ tab: 'src', box: true, help: 'sources', ids: [i('kind'), i('name')] }, { tab: 'src', head: 'Stream', ids: STREAM.map(i) }, { tab: 'src', head: 'Outlet and pipe after it', ids: PIPE.map(i) }, { tab: 'src', fold: 'Bare pipe, lagging, valve data', key: 'data', help: 'sources', ids: MORE.concat(DATA).map(i), mark: DATA.map(i) }); }
        var short = { ns_rule: 'Limit', ns_margin: 'Margin on calculated levels', ns_bg: 'Background', ns_hd_on: 'In use', ns_hd_id: 'Header bore', ns_hd_wt: 'Header wall' }; for (n = 1; n <= NS; n++) { short[sid(n, 'liq')] = 'Liquid in it'; short[sid(n, 'sg')] = 'Gas gravity'; short[sid(n, 'id')] = 'Pipe bore after it'; short[sid(n, 'wt')] = 'Pipe wall after it'; short[sid(n, 'len')] = 'Bare pipe'; short[sid(n, 'lag')] = 'Lagging takes off'; short[sid(n, 'hl')] = 'Source ' + n + ' to header'; }
        return { res: ['ns_res'], width: '348px', uw: 62, chartMin: 180, chartMax: 380, help: 'sources',
            tabs: [{ id: 'src', label: 'Sources', help: 'sources' }, { id: 'people', label: 'People', help: 'people' }, { id: 'walls', label: 'Pipe walls', title: 'Can sound inside the pipe crack it (acoustically induced vibration)', help: 'walls' }, { id: 'shake', label: 'Line shaking', title: 'Does the flow shake the line (flow-induced vibration)', help: 'shaking' }, { id: 'liq', label: 'Liquid valves', title: 'Cavitation in a liquid valve', help: 'liquid' }],
            left: left.concat([{ tab: 'people', card: 'Places', help: 'people' }, { tab: 'people', card: 'Limits', help: 'people' }, { tab: 'walls', card: 'Common header', help: 'walls' }, { tab: 'shake', card: 'Lines', side: 'right', add: 'Add line', paste: true, what: 'lines', help: 'shaking' }, { tab: 'liq', card: 'Valves with liquid', side: 'right', add: 'Add valve', paste: true, what: 'valves', help: 'liquid' }]),
            short: short, rules: rule, answers: answers, right: { src: [{ box: 'Sources', wide: true }, { box: 'Source ', wide: true }], people: [{ box: 'People', wide: true }, 'The worst place', 'The day of one', { box: 'Level against', wide: true }], walls: [{ box: '.info-bar', wide: true }, { box: 'Pipe walls', wide: true }], shake: [{ box: 'Line shaking', wide: true }], liq: [{ box: 'Liquid valves', wide: true }] },
            gate: [{ ids: [1, 2, 3, 4, 5, 6].map(function (n) { return sid(n, 'hl'); }).concat(['ns_hd_id', 'ns_hd_wt']), on: function () { return str('ns_hd_on') === 'yes'; }, why: 'Counts only when the sources join in one header' }],
            onTab: function (t, F) { F.root.classList.toggle('rt-page', t === 'shake' || t === 'liq'); F.root.classList.toggle('ns-wide', t === 'people'); if (F.panes) F.after(); },
            after: function (F) {
                each($('ns_res').querySelectorAll('[data-ns-p]'), function (e) { e.setAttribute('data-wts-pane', e.getAttribute('data-ns-p')); }); each($('ns_res').querySelectorAll('.info-bar:not([data-ns-p])'), function (e) { e.setAttribute('data-wts-pane', 'walls'); }); if (SUBP) SUBP.refresh(); if (F.panes) F.panes.refresh();
                [['src', 'src'], ['ppl', 'people'], ['wall', 'walls'], ['shake', 'shake'], ['liq', 'liq']].forEach(function (x) { var r = result(); if (r && F.panes && r[x[0]].errors.length) F.panes.mark(x[1], 'bad', 'an entry is not right'); }); if (G.WTS_rowTable) G.WTS_rowTable.titles(F.root);
            },
            bar: { take: takes(), more: function () { var n = PICK, ids = ['kind', 'name'].concat(Object.keys(SF)).map(function (k) { return sid(n, k); }), used = str(sid(n, 'kind')) !== 'off'; return [{ label: 'Empty source ' + n, why: used ? null : 'It is not used', run: function () {
                var K = G.WTS_perfkit, was = K.vals(ids), none = {}; ids.forEach(function (i) { none[i] = ''; }); none[sid(n, 'kind')] = 'off'; none[sid(n, 'lr')] = '3.28'; K.put(none); G.WTS_ui.done('Source ' + n + ' is empty', { undo: function () { K.put(was); } }); } },
                { label: 'Copy the table of sources', why: result() && result().src.ok ? null : 'No result yet', run: function () { P().copyTable($('ns_res').querySelector('table'), 'The table of sources is on the clipboard'); } }]; } } };
    }
    function render(body) {
        if (!body) return; var t = $('pgTitle'), s = $('pgSub'), n, h = '', hl = ''; if (t) t.textContent = TITLE; if (s) s.textContent = SUB; css(); PICK = '1'; SUBP = null; ASKED = {};
        for (n = 1; n <= NS; n++) { h += sourceCard(n); hl += fg(sid(n, 'hl'), SF.hl[0], '', TIP.hl); }
        body.innerHTML = '<div id="ns_root">' + h + '<div class="card"><div class="card-title">Places</div>' + peopleTable() + '</div><div class="card"><div class="card-title">Limits</div><div class="fg">' + sel('ns_rule', 'Limit for a day', [['85/3', '85 dBA for 8 h, 3 dB (NIOSH)'], ['90/5', '90 dBA for 8 h, 5 dB (OSHA)'], ['eu', '80 / 85 / 87 dB(A) a day (EU)']], '85/3') + fg('ns_bg', 'Background level, 0 = none (dBA)', '60') + fg('ns_margin', 'Margin on calculated levels (dB)', '5') + '</div></div>' +
            '<div class="card"><div class="card-title">Common header</div><div class="fg">' + sel('ns_hd_on', 'Sources join in one header', [['no', 'No'], ['yes', 'Yes']], 'no') + fg('ns_hd_id', 'Header inside diameter (in)', '10.02') + fg('ns_hd_wt', 'Header wall (in)', '0.365') + hl + '</div></div>' +
            '<div class="card"><div class="card-title">Lines</div>' + table('l', NL, LF, []) + '</div><div class="card"><div class="card-title">Valves with liquid</div>' + table('v', NV, VF, []) + '</div>' +
            '<div class="btn-row"><button class="btn btn-primary" id="ns_calc" onclick="calcNoise()">Calculate</button></div><div id="ns_res"></div></div>';
        var U = G.WTS_units, tag = {}, k; for (n = 1; n <= NS; n++) { Object.keys(SF).forEach(function (x) { if (SF[x][3]) tag[sid(n, x)] = SF[x][3]; }); for (k = 1; k <= NP; k++) tag['ns_p' + k + '_d' + n] = 'length'; } tag.ns_hd_id = tag.ns_hd_wt = 'lengthSmall';
        for (n = 1; n <= NL; n++) LF.forEach(function (c) { if (c[2]) tag['ns_l' + n + '_' + c[0]] = c[2]; }); for (n = 1; n <= NV; n++) VF.forEach(function (c) { if (c[2]) tag['ns_v' + n + '_' + c[0]] = c[2]; }); if (U && U.tagInput) Object.keys(tag).forEach(function (i) { U.tagInput(i, tag[i]); });
        for (n = 1; n <= NS; n++) Object.keys(SF).forEach(function (x) { $(sid(n, x)).setAttribute('data-take', 'Source ' + n + ': ' + SF[x][0].replace(/\s*\([^()]*\)$/, '').replace(/^[A-Z](?=[a-z])/, function (c) { return c.toLowerCase(); })); }), $(sid(n, 'kind')).setAttribute('data-take', 'Source ' + n + ': kind');
        var root = $('ns_root'), K = P(), F = K ? K.mount('noise', root, form()) : null, hid = mk('div', 'rp-skip', '<input type="text" id="ns_marks" tabindex="-1" autocomplete="off" value="">'); hid.style.display = 'none'; hid.setAttribute('aria-hidden', 'true'); root.appendChild(hid);
        CARDS = {}; if (F && F.inn) {
            for (n = 1; n <= NS; n++) { var c = $(sid(n, 'kind')).closest('.card'); CARDS[n] = c; c.setAttribute('data-ns-src', n); }
            var pk = mk('div', 'ns-pick rp-skip', '<span>Source</span>'); pk.setAttribute('data-wts-pane', 'src'); pk.setAttribute('data-help', 'sources'); F.inn.insertBefore(pk, CARDS[1]);
            SUBP = G.WTS_panes(root, { key: 'noise_src', attr: 'data-ns-src', sub: true, remember: false, host: pk, label: 'Which source', start: '1', tabs: [1, 2, 3, 4, 5, 6].map(function (x) { return { id: String(x), label: String(x), title: 'Source ' + x, help: 'sources' }; }), onOpen: function (id) { PICK = id; aim(); if (F.out) F.after(); } }); pk.appendChild(SUBP.list);
            var ok = mk('button', 'wts-b ns-ok rp-skip', 'The walls are right'); ok.id = 'ns_wallok'; var tkl = mk('button', 'wts-b rp-skip', 'Take the lines of Flowline'); tkl.id = 'ns_takelines'; tkl.type = 'button'; tkl.style.marginLeft = '6px'; tkl.setAttribute('data-rp-nosnap', ''); $('ns_tl').closest('.card').appendChild(tkl); tkl.addEventListener('click', function () { var x = G.WTS_takeFrom.menu('noise').filter(function (q) { return q.id === 'noise_lines'; })[0]; if (x && x.why) G.WTS_ui.refuse(tkl, x.why + '. Open Flowline Pressure Drop first'); else if (x) x.run(); }); ok.type = 'button'; ok.hidden = true; ok.setAttribute('data-rp-nosnap', ''); ok.title = 'You have checked outside diameter and wall of these lines'; $('ns_tl').closest('.card').appendChild(ok); ok.addEventListener('click', function () { var m = marks(); Object.keys(m).forEach(function (x) { if (x.charAt(0) === 'g') m[x] = false; }); setMarks(m); G.calcNoise(); F.after(); });
            if (G.WTS_rowTable) [['ns_tl', 'Line '], ['ns_tv', 'Valve ']].forEach(function (x) { var tb = $(x[0]); tb.classList.add('rt'); G.WTS_rowTable.names(tb, function (r, i) { return x[1] + (i + 1); }); }); registerLines();
        }
        root.addEventListener('change', function (e) {
            var i = (e && e.target && e.target.id) || '', m; if (!/^ns_/.test(i) || i === 'ns_marks') return;
            if ((m = /^ns_l(\d)_(od|wt)$/.exec(i)) && marks()['g' + m[1]]) { var o = marks(); o['g' + m[1]] = false; setMarks(o); } if ((m = /^ns_l(\d)_rv2$/.exec(i)) && str(i) === '') { var q = marks(); q['s' + m[1]] = false; setMarks(q); }
            G.calcNoise();
        });
        root.addEventListener('click', function (e) { var l = e.target && e.target.closest ? e.target.closest('li[data-f]') : null, f = l && $(l.getAttribute('data-f')); if (f && G.WTS_panes) G.WTS_panes.reveal(f, { focus: true, ring: true }); });
        G.calcNoise();
    }
    G.renderNoise = render;

    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    G.WTS_calcRegistry.noise = { key: 'noise', title: TITLE, navTitle: NAV, sub: SUB, group: 'Flare & Relief', icon: '&#9836;', badge: 'Screening', bc: 'dc-b-orange', desc: 'Noise of chokes, gas valves, relief valves and the flare at the places where people work, how long they may stay, and whether sound or flow can crack the pipework.', render: function (body) { return G.renderNoise(body); } };
    if (D && D.addEventListener) D.addEventListener('wts:unit-system-changed', function () { var r = $('ns_res'); if (r && r.getAttribute && r.getAttribute('data-done') === '1') G.calcNoise(); });
    // gauge pressures are taken to absolute with the pressure of the site: worked out again when it changes, or marked when the page is closed
    if (D && D.addEventListener) D.addEventListener('wts:site-patm-changed', function () { if ($('ns_root')) G.calcNoise(); else if (G.WTS_shell && G.WTS_shell.markStale) G.WTS_shell.markStale(['noise'], 'site atmospheric pressure'); });
})();

// === SELF-TEST ===
(function () { var G = (typeof window !== 'undefined') ? window : globalThis, ok = !!(G.WTS_calcRegistry && G.WTS_calcRegistry.noise && typeof G.calcNoise === 'function'); if (typeof console !== 'undefined') console[ok ? 'log' : 'error']('[noise self-test] ' + (ok ? '1/1 checks passed' : 'FAILED')); if (!ok && typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1; })();
