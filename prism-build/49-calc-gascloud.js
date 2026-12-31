// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 plug-in calculator — Flammable Gas Cloud (gascloud, release 6.8)
//
// PURPOSE
//   "This gas comes out and does not burn. How far away can it catch fire?" Cold vent, flare without a flame, relief valve, leak: distances of 100, 50, 20 and
//   10 % of the lower flammable limit in the wind entered and in eight standard weathers. SCREENING ONLY, provisional. Engine: 40-calc-cloud.js.
//
// PAGE  ids gc_*; tabs cloud | weather | method; form by WTS_pageKit. Fields that do not count for the chosen source are out of sight and out of the report.
// PUBLIC (window.*)  renderGasCloud(root), calcGasCloud()
// STATE  WTS_state.gascloud = {ok, lfl_pct, m_lbhr, choked, reach_ft {l100, l50, l20, l10}, worst {l50_ft, weather}, atGrade50_ft, top50_ft, judged, why, ts, result}
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, FT = 0.3048, IN = 0.0254, MPH = 0.44704, LB = 0.45359237;
    var TITLE = 'Flammable Gas Cloud', SUB = 'How far gas that does not burn can still catch fire: cold vent, unlit flare, relief valve or leak, in the wind entered and in eight standard weathers. Screening, provisional';
    var COMP = [['c1', 'Methane C1', 85], ['c2', 'Ethane C2', 6], ['c3', 'Propane C3', 3], ['ic4', 'i-Butane iC4', 0.6], ['nc4', 'n-Butane nC4', 0.8], ['ic5', 'i-Pentane iC5', 0.3], ['nc5', 'n-Pentane nC5', 0.3], ['c6', 'Hexanes C6', 0.2], ['c7', 'Heptanes-plus C7+', 0.2], ['co2', 'Carbon dioxide CO2', 2], ['n2', 'Nitrogen N2', 1.5], ['h2s', 'Hydrogen sulphide H2S', 0.1]];
    var CIDS = COMP.map(function (c) { return 'gc_' + c[0]; });
    var UNITS = { gc_q: 'gasRate', gc_w: 'massRate', gc_d: 'lengthSmall', gc_h: 'length', gc_t: 'temperature', gc_p: 'pressureG', gc_hole: 'lengthSmall', gc_sg: 'sg', gc_lfl: 'percent', gc_u: 'windSpeed', gc_ta: 'temperature', gc_x: 'length', gc_xh: 'length' };
    CIDS.forEach(function (i) { UNITS[i] = 'percent'; });
    // which fields count for which source
    var FOR = { gc_q: 'vent flare', gc_w: 'prv', gc_d: 'vent flare prv', gc_p: 'leak', gc_hole: 'leak', gc_cd: 'leak', gc_block: 'leak' };
    var COL = ['#f85149', '#f0883e', '#d29922', '#8b949e'], drawn = 'own', LAST = null;

    // ── helpers ──────────────────────────────────────────────────────
    function $(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
    function str(id) { var e = $(id); return e ? String(e.value) : ''; }
    function val(id) { var s = str(id).trim(); return s === '' ? NaN : parseFloat(s); }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function metric() { var U = G.WTS_units; return !!(U && U.getSystem && U.getSystem() === 'metric'); }
    function fmt(v, d) { if (v == null || !isFinite(v)) return '—'; return G.WTS_fmtNum ? G.WTS_fmtNum(v, 0, d == null ? 2 : d) : String(Number(v.toFixed(d == null ? 2 : d))); }
    function fix(v, d) { if (v == null || !isFinite(v)) return '—'; return G.WTS_fmtNum ? G.WTS_fmtNum(v, d, d) : v.toFixed(d); }
    function u(v, cat, d, imp, dM) { var U = G.WTS_units; if (metric() && U.format) { var f = U.format(v, cat); return fmt(f.value, dM == null ? d : dM) + ' ' + f.label; } return fmt(v, d) + ' ' + imp; }
    function canon(fn) { var U = G.WTS_units; return U && U.runCanonical ? U.runCanonical(fn) : fn(); }
    function lenU() { return metric() ? 'm' : 'ft'; }
    function lenV(m) { return metric() ? m : m / FT; }
    function lenN(m) { var v = lenV(m); return fmt(v, v < 9.95 ? 1 : 0); }                 // metres in, number in the unit of the header
    function len(m) { return lenN(m) + ' ' + lenU(); }
    function wind(ms) { return u(ms / MPH, 'windSpeed', ms / MPH < 9.95 ? 1 : 0, 'mph', 1); }
    function wx(w) { return wind(w.u) + ', class ' + w.cls; }
    function level(f) { return fmt(f * 100, 0) + ' % LFL'; }
    function site() { var B = G.WTS_baseConditions, r = B && B.patm && B.patm.resolve ? B.patm.resolve(NaN) : null; return r && r.fromSetting && isFinite(r.psia) ? r.psia : 14.696; }
    function molVol() { var B = G.WTS_baseConditions; return B && B.resolve && B.molarVolume ? B.molarVolume(B.resolve(60, 14.696)) : 379.48; }
    function stored() { try { var C = G.WTS_gascomp; return C && C.get ? C.get() : null; } catch (e) { return null; } }
    // kg in, number in lb or kg; a little is not nothing
    function mass(kg) { var v = metric() ? kg : kg / LB; return v > 0 && v < 0.05 ? '< ' + fmt(0.1, 1) : fmt(v, v < 9.95 ? 1 : 0); }
    var KIND = { with: 'jet with the wind', across: 'jet across the wind', against: 'jet against the wind' };
    var WHY = {
        heavy: 'The cloud is heavier than air when it reaches the ground. It creeps and collects in low places. This page cannot say how far: a study for heavy gas is needed.',
        calm: 'In calm air the cloud stays and grows. How far it reaches in the wind entered is not judged; the eight standard weathers stand under Weather.',
        open: 'The gas is not thin enough before the end of the calculation. This page cannot say how far it reaches.'
    };

    // ── the page ─────────────────────────────────────────────────────
    function fg(id, label, v, extra) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input type="number" id="' + id + '" value="' + v + '" step="any"' + (extra || '') + '></div>'; }
    function sel(id, label, opts, v) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><select id="' + id + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === v ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>'; }
    function html() {
        return '<div id="gc_root"><div class="cols-2"><div>' +
            '<div class="card"><div class="card-title">Release</div><div class="fg">' +
            sel('gc_src', 'What releases the gas', [['vent', 'Cold vent'], ['flare', 'Flare without a flame'], ['prv', 'Relief valve'], ['leak', 'Leak']], 'flare') +
            fg('gc_q', 'Gas rate (MMSCFD)', 10) + fg('gc_w', 'Relief rate (lb/hr)', 20000) + fg('gc_d', 'Inside diameter of the tip or tail pipe (in)', 19.7) +
            fg('gc_p', 'Pressure at the leak (psig)', 1000) + fg('gc_hole', 'Size of the hole (in)', 0.375) + fg('gc_cd', 'Discharge coefficient', 0.85) +
            '<div class="fg-item"><label for="gc_block">The leak hits something</label><input type="checkbox" id="gc_block"></div>' +
            fg('gc_h', 'Height of the outlet above grade (ft)', 100) + sel('gc_dir', 'Direction of the outlet', [['up', 'Up'], ['level', 'Level'], ['down', 'Down']], 'up') + fg('gc_t', 'Gas temperature at the outlet (°F)', 60) +
            '</div></div>' +
            '<div class="card"><div class="card-title">Gas</div><div class="fg">' +
            sel('gc_gas', 'Gas', [['comp', 'Composition typed here'], ['well', 'Composition of this well'], ['typed', 'Gravity and LFL']], 'comp') +
            sel('gc_set', 'LFL values', [['low', 'Lower set (IEC 60079-20)'], ['usbm', 'Bureau of Mines 627']], 'low') +
            fg('gc_sg', 'Gas gravity (air = 1)', 0.68) + fg('gc_lfl', 'LFL of the gas (vol %)', 3.9) +
            COMP.map(function (c) { return fg('gc_' + c[0], c[1] + ' (%)', c[2]); }).join('') + '</div></div>' +
            '<div class="card"><div class="card-title">Weather</div><div class="fg">' +
            fg('gc_u', 'Wind at 10 m (mph)', 11) + sel('gc_cls', 'Stability class', [['A', 'A, very unstable'], ['B', 'B, unstable'], ['C', 'C, slightly unstable'], ['D', 'D, neutral'], ['E', 'E, slightly stable'], ['F', 'F, stable']], 'D') + fg('gc_ta', 'Air temperature (°F)', 68) +
            '</div></div>' +
            '<div class="card"><div class="card-title">A Point to Look At</div><div class="fg">' + fg('gc_x', 'Distance from the source (ft)', '') + fg('gc_xh', 'Height above grade (ft)', 6) + '</div></div>' +
            '</div><div><div id="gc_res"></div></div></div></div>';
    }
    function read() {
        var g = str('gc_gas'), s = g === 'well' ? stored() : null, x = {}, k; COMP.forEach(function (c) { x[c[0]] = str('gc_' + c[0]).trim() === '' ? 0 : val('gc_' + c[0]); });
        if (s && s.x) { x = {}; for (k in s.x) x[k] = s.x[k]; }
        return { src: str('gc_src'), q: val('gc_q'), w: val('gc_w'), d: val('gc_d'), h: val('gc_h'), dir: str('gc_dir'), t: val('gc_t'), p: val('gc_p'), hole: val('gc_hole'), cd: val('gc_cd'), block: !!($('gc_block') && $('gc_block').checked),
            gas: g === 'typed' ? 'typed' : 'comp', x: x, m7: s ? s.m7 : null, sg7: s ? s.sg7 : null, sg: val('gc_sg'), lfl: val('gc_lfl'), set: str('gc_set'), u: val('gc_u'), cls: str('gc_cls'), ta: val('gc_ta'), px: val('gc_x'), pxh: val('gc_xh'), patm: site(), vm: molVol(), well: g === 'well' };
    }
    // what counts for the case that is open
    function shows() {
        var s = str('gc_src'), g = str('gc_gas'), hide = function (id, off) { var e = $(id), f = e && e.closest && e.closest('.fg-item'); if (f) f.hidden = off; };
        Object.keys(FOR).forEach(function (id) { hide(id, FOR[id].split(' ').indexOf(s) < 0); });
        hide('gc_sg', g !== 'typed'); hide('gc_lfl', g !== 'typed'); hide('gc_set', g === 'typed'); CIDS.forEach(function (i) { hide(i, g !== 'comp'); }); var ph = $('gc_xh') && $('gc_xh').closest('.fg-item'); if (ph) ph.classList.toggle('rp-skip', !isFinite(val('gc_x')));      // no distance: the height alone says nothing in a report
        var w = $('gc_gas'); if (w) w.closest('.fg-item').classList.add('gc-gas'); var o = w && w.options && w.options[1], c = stored(), n = $('gc_wellsay'), f = $('gc_c1') && ($('gc_c1').closest('.wts-fold') || $('gc_c1').closest('.fg')); if (o) { o.disabled = !c && g !== 'well'; o.textContent = c ? 'Composition of this well' : 'No composition for this well yet'; } if (f) f.hidden = g !== 'comp';
        if (n) { var L = g === 'well' && c ? G.WTS_gascloud_lfl({ x: c.x, m7: c.m7, set: str('gc_set') }) : null; n.hidden = g !== 'well'; n.textContent = !c ? 'No composition for this well yet: enter it on Gas PVT, or choose another kind of gas.' : (c.name ? String(c.name).slice(0, 60) + ': ' : '') + (L && L.ok ? 'M ' + fmt(L.M, 2) + ', gravity ' + fix(L.M / 28.9647, 3) + ', LFL ' + fix(L.lfl, 2) + ' vol %' : 'this composition cannot be used here'); }
    }

    // ── results ──────────────────────────────────────────────────────
    function row(l, v) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    function say(st, t) { return '<div style="color:var(--' + { ok: 'green', warn: 'yellow', bad: 'red' }[st] + ')">' + { ok: '✓ ', warn: '⚠ ', bad: '✗ ' }[st] + t + '</div>'; }
    function note(t) { return '<div style="margin-top:8px;font-size:12px;color:var(--text2)"><b>Notes</b> ' + t + '</div>'; }
    function box(id, t, inner) { return '<div class="rbox" id="' + id + '"><div class="rbox-title">' + t + '</div>' + inner + '</div>'; }
    function tbl(head, rows, cls) { return '<div style="overflow-x:auto"><table class="dtable gc-t ' + (cls || '') + '" data-no-stack><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>'; }
    var BAD = { q: 'gc_q', w: 'gc_w', d: 'gc_d', h: 'gc_h', t: 'gc_t', p: 'gc_p', hole: 'gc_hole', cd: 'gc_cd', sg: 'gc_sg', lfl: 'gc_lfl', u: 'gc_u', cls: 'gc_cls', ta: 'gc_ta', px: 'gc_x', pxh: 'gc_xh', x: 'gc_c1' };
    // limits of a field in the unit of the header
    function limit(k, name) {
        var L = G.WTS_gascloud.LIMITS[k], c = UNITS[BAD[k]], U = G.WTS_units, w = function (v) { return c && metric() && U.format ? fmt(U.format(v, c).value, 2) : fmt(v, 3); }, un = c ? U && U.label ? U.label(c) : '' : ''; if (!L) return null;
        return name + (L[2] ? ' has to be above ' + w(L[0]) + ' and not more than ' : ' goes from ' + w(L[0]) + ' to ') + w(L[1]) + (un ? ' ' + un : '');
    }
    function refuse(r) {
        var seen = {}, li = r.errors.map(function (t, j) { var k = r.bad[j], e = $(BAD[k] || ('gc_' + k)); if (e && e.classList) e.classList.add('input-err'); if (seen[t]) return ''; seen[t] = 1; var m = /^(.*?) (?:goes from|has to be above)/.exec(t); return '<li>' + esc((m && limit(k, m[1])) || t) + '</li>'; }).join('');
        return '<div class="val-error"><strong>' + (r.errors.length === 1 ? 'One entry is not right:' : 'Please correct:') + '</strong><ul>' + li + '</ul></div>';
    }
    function cell(q, k) { if (!q.judged) return 'not judged'; var v = q[k]; return v == null ? 'none' : lenN(v); }
    function verdicts(r) {
        var o = [], S = { vent: 'This rate', flare: 'This rate', prv: 'This relief rate', leak: 'This leak' }[r.src];
        if (!r.judged) { if (r.weathers.some(function (w) { return w.levels[1].why === 'heavy'; })) o.push(say('bad', WHY.heavy)); if (r.own.levels[1].why === 'calm') o.push(say('bad', WHY.calm)); if (r.weathers.some(function (w) { return w.levels[1].why === 'open'; })) o.push(say('bad', WHY.open)); }
        if (r.grade50 != null) o.push(say('bad', 'Gas that can burn reaches grade' + (r.judged ? ' out to ' + len(r.grade50) + ' (' + wx(r.gradeW) + ')' : '') + '.'));
        else if (r.judged) o.push(say('ok', 'Gas above 50 % LFL does not come down to grade in any of the nine weathers.'));
        if (r.grade50 == null && r.low50 != null && r.low50 < 10 * FT) o.push(say('warn', 'The cloud passes ' + len(r.low50) + ' above grade: people and vehicles stand in its lower edge.'));
        if (r.point) { var p = r.point, at = 'At ' + len(r.V.px * FT) + ' and ' + len(r.V.pxh * FT) + ' height: ', pc = function (v) { return v < 10 ? 'less than 10 % LFL' : fmt(v, 0) + ' % LFL'; };      // the cloud is followed down to 9 % LFL at grade (run: 2·Cc under stop): below it there is still gas, and with H2S it can be poison
            var sour = r.h2sPpm == null ? 0 : r.h2sPpm / 50 * Math.max(10, p.worst), tox = sour < 10 ? '' : ' Up to ' + fmt(sour, 0) + ' ppm of H2S can be there: this line is about fire only, use SO2 / H2S Dispersion.';
            o.push(say(p.worst >= 50 ? 'bad' : p.worst >= 10 || !r.judged || tox ? 'warn' : 'ok', at + (r.judged && p.worst < 10 ? 'less than 10 % LFL in all nine weathers.' : r.judged ? pc(p.worst) + ' in the worst weather (' + wx(p.w) + '), ' + pc(p.own) + ' in the wind entered.' : p.worst >= 50 ? pc(p.worst) + ' or more.' : 'not judged.') + (r.judged ? tox : ''))); }
        if (r.h2sPpm != null && r.h2sPpm >= 10) o.push(say(r.h2sPpm >= 100 ? 'bad' : 'warn', r.h2sPpm >= 100 ? 'At the edge of the flammable cloud there is still ' + fmt(r.h2sPpm, 0) + ' ppm of H2S. The poison reaches farther than the fire: use SO2 / H2S Dispersion.' : 'At the edge of the flammable cloud (50 % LFL) there is ' + fmt(r.h2sPpm, 0) + ' ppm of H2S. Check it on SO2 / H2S Dispersion too.'));
        if (r.ex.choked && r.src !== 'leak') o.push(say('warn', 'The outlet is choked: this rate needs about ' + u(r.ex.P0 / 6894.757, 'pressureA', 1, 'psia', 0) + ' in the pipe. Check that the pipe and the valve can stand it.'));
        if (r.slow) o.push(say('warn', 'Slow outlet (' + u(r.u0_fts, 'velocity', 0, 'ft/s', 1) + '). A slow jet mixes badly and a heavy gas can sink. Above ' + u(100, 'velocity', 0, 'ft/s', 0) + ' it carries itself away.'));
        r.notes.forEach(function (n) {
            if (n.code === 'LEAK_Z') o.push(say('warn', 'At this pressure the formula for the rate of the leak is uncertain (Z ' + fix(n.v, 2) + '), and the real leak can be larger. Add to the hole size.'));
            if (n.code === 'SUM') o.push(say('warn', 'The components add up to ' + fmt(n.v, 2) + ' %: taken as 100 %.'));
            if (n.code === 'INERT') o.push(say('warn', 'With this much inert gas (' + fmt(n.v, 0) + ' %) the rule reads low, or the gas may not burn at all: ask for a laboratory value.'));
        });
        if (r.byApi) o.push(say('warn', 'The curve of API 521 gives a longer distance than this page: ' + len(r.api.max) + '. It counts.'));
        return o.join('');
    }
    function paint(r) {
        var R = $('gc_res'); if (!R) return; if (!r.ok) { R.innerHTML = refuse(r); return; }
        var S = r.src, U0 = lenU(), W = r.own, side = function (q) { var a = []; if (q.run && q.run.side) a.push(KIND[q.run.side].replace('jet ', '')); if (q.run && q.run.kind === 'quarter') a.push('at 25 % of the rate'); if (q.run && q.run.kind === 'block') a = ['blocked leak']; return a.join(', '); };
        var rate = S === 'prv' ? u(r.V.w, 'massRate', 0, 'lb/hr', 0) : S === 'leak' ? u(r.m_lbhr, 'massRate', 0, 'lb/hr', 0) + ' through ' + u(r.V.hole, 'lengthSmall', 3, 'in', 1) + ' at ' + u(r.V.p, 'pressureG', 0, 'psig', 0) : u(r.V.q, 'gasRate', 3, 'MMSCFD', 1) + ' = ' + u(r.m_lbhr, 'massRate', 0, 'lb/hr', 0);
        var rows = W.levels.map(function (q, i) { var J = q.judged, c = function (v) { return '<td>' + v + '</td>'; }; return '<tr data-lev="' + q.f * 100 + '"><td><i style="background:' + COL[i] + '"></i><b>' + level(q.f) + '</b><span class="gc-sep">, </span><small>' + ['mean value, not a safe distance', 'gas can burn in puffs up to here', 'usual high alarm', 'usual low alarm'][i] + '</small></td>' + c(fix(r.lfl * q.f, 2)) + '<td class="gc-d' + (J ? '' : ' gc-no') + '">' + (J ? lenN(q.reach) : 'not judged') + (J && side(q) ? '<span class="gc-sep">, </span><small>' + side(q) + '</small>' : '') + '</td>' + c(cell(q, 'grade')) + c(J ? lenN(q.low) : 'not judged') + c(J ? lenN(q.top) : 'not judged') + c(J ? lenN(q.half) : 'not judged') + c(J ? mass(q.mass) : 'not judged') + '</tr>'; });
        var h = box('gc_b_side', 'Side View', '<div class="gc-cap" id="gc_cap"></div><div class="chart-wrap"><canvas id="gc_side" width="900" height="360"></canvas></div>');
        h += box('gc_b_reach', 'How Far the Gas Reaches in the Wind Entered', row('Release', rate) + row('Wind entered', wx(W)) + row('Can burn out to, worst of nine weathers', r.judged ? len(r.worst50) + (r.byApi ? ', by the curve of API 521' : ' in ' + wx(r.worst)) : 'not judged') +
            tbl(['Level', 'Gas in the air (vol %)', 'Distance from the source (' + U0 + ')', 'Of it at grade (' + U0 + ')', 'Lowest point (' + U0 + ')', 'Highest point (' + U0 + ')', 'Half width (' + U0 + ')', 'Gas above this level (' + (metric() ? 'kg' : 'lb') + ')'], rows, 'gc-r') + verdicts(r) +
            note({ flare: 'This is the case without a flame. If the gas lights again, see Flare Simulation for the heat. ', vent: '', prv: 'Each weather is also worked out at a quarter of the relief rate: a slow jet falls earlier. ', leak: 'Gas only. A leak of oil, or of gas with droplets, carries much farther and rains out. ' }[S] + 'Distances are horizontal, from the source, in whichever direction the cloud goes.'));
        h += box('gc_b_only', 'Screening Only', row('Screening only', 'Flat open ground, steady wind, gas without liquid. No buildings, walls, pits or rooms.'));
        h += box('gc_b_wx', 'Worst Weather', tbl(['Weather', '100 % LFL (' + U0 + ')', '50 % LFL (' + U0 + ')', '10 % LFL (' + U0 + ')', '50 % LFL at grade (' + U0 + ')', 'Highest point of 50 % (' + U0 + ')'], r.weathers.map(function (w) {
            var a = w.levels, best = w === r.worst && r.judged, c = function (q) { return '<td>' + (q.judged ? lenN(q.reach) : 'not judged') + '</td>'; }; return '<tr class="' + (best ? 'is-on' : '') + '"' + (best ? ' id="gc_worst"' : '') + '><td>' + wx(w) + (w.own ? ', entered' : '') + (best ? ' <b>(farthest)</b>' : '') + '</td>' + c(a[0]) + c(a[1]) + c(a[3]) + '<td>' + cell(a[1], 'grade') + '</td><td>' + (a[1].judged ? lenN(a[1].top) : 'not judged') + '</td></tr>'; }), 'gc-w') +
            note('F is a clear night with little wind, D clouds or wind. A small fast jet reaches farthest in a strong wind, a large slow tip in a steady night wind of about ' + wind(3) + ' to ' + wind(5) + '.' + (r.block ? ' The leak against the obstacle and the free leak are both worked out: the farther one counts.' : '')));
        h += box('gc_b_line', 'Concentration on the Centre Line', '<div class="chart-wrap"><canvas id="gc_line" width="700" height="320"></canvas></div>');
        h += box('gc_b_out', 'Gas and Outlet', row('LFL of the gas', fix(r.lfl, 2) + ' vol %') + row('Molar mass', fmt(r.M, 2) + (metric() ? ' kg/kmol' : ' lb/lbmol')) + row('Gas gravity (air = 1)', fix(r.sg, 3)) + row('Cp/Cv at the outlet', fix(r.k, 2)) + (r.Z != null ? row('Z before the leak', fix(r.Z, 3)) : '') +
            row('Mass rate', u(r.m_lbhr, 'massRate', 0, 'lb/hr', 0)) + row('Speed at the outlet', u(r.u0_fts, 'velocity', 0, 'ft/s', 1) + (r.ex.choked ? ', choked (Mach 1)' : ', Mach ' + fix(r.ex.Mach, 2))) + (S !== 'leak' ? row('Pressure needed in the pipe', u(r.ex.P0 / 6894.757, 'pressureA', 1, 'psia', 0)) : '') + (r.h2sPpm != null ? row('H2S at the 50 % LFL edge', fmt(r.h2sPpm, r.h2sPpm < 9.95 ? 1 : 0) + ' ppm') : ''));
        var A = r.api, own = W.levels;
        h += box('gc_b_api', 'Compared With API 521', row('Curve of API 521, 100 % LFL', A && A.own ? len(A.own) : 'does not cover this case') + row('This page, 100 % LFL', own[0].judged ? len(own[0].reach) : 'not judged') + row('This page, 50 % LFL', own[1].judged ? len(own[1].reach) : 'not judged') +
            note('The curve of API 521 is for an outlet that points up, not choked, at ' + u(100, 'velocity', 0, 'ft/s', 0) + ' or more and at ten times the wind. Method: Le Chatelier for the LFL, inert gas counted as air. A jet that draws in air (Ricou and Spalding; centre line of Chen and Rodi), bent by the wind (Ooms), then spread by the Briggs curves for puffs of 18.75 s. Concentration in a cross wind has no published example behind it here: provisional. The straight jet was compared with Birch 1984, the bent path with Fan 1967.'));
        R.innerHTML = h; charts(r);
    }

    // ── drawings ─────────────────────────────────────────────────────
    function nice(span, n) { var raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10 + 1e-9)), f = raw / p; return (f <= 1.001 ? 1 : f <= 2.001 ? 2 : f <= 5.001 ? 5 : 10) * p; }
    function which(r) { return drawn === 'worst' ? r.worst : r.own; }
    // the print has the picture without the line above it: the axis names the weather
    function drawnFor(w, run) { return ', ' + (drawn === 'worst' ? 'worst weather: ' : 'wind entered: ') + wx(w) + (run && run.kind === 'quarter' ? ', a quarter of the relief rate' : ''); }
    function charts(r) {
        var put = function (id, f) { var c = $(id); if (!c || !c.getContext) return; try { if (G.WTS_pageKit) G.WTS_pageKit.chart(c, f); else f(c); } catch (e) { /* the table says it all */ } };
        put('gc_side', function (c) { side(c, r); }); put('gc_line', function (c) { line(c, r); });
        var w = which(r), q = w.levels[1], s = q.run && q.run.side, cap = $('gc_cap'); if (cap) cap.textContent = (drawn === 'worst' ? 'Worst weather: ' : 'Wind entered: ') + wx(w) + (q.run && q.run.kind === 'block' ? ', against the obstacle' : s ? ', ' + KIND[s] : '') + (q.run && q.run.kind === 'quarter' ? ', at a quarter of the relief rate' : '') + '. Same scale up and along.';
    }
    // a drawing on a closed tab has no size of its own: the report gets it in the size of the other one
    function paper() { var r = LAST; if (!r || !r.ok) return; [['gc_side', side], ['gc_line', line]].forEach(function (x) { var c = $(x[0]); if (c && c.getContext && c.closest && c.closest('.wts-pane-off') && c.width !== 900) { c.width = 900; c.height = 360; x[1](c, r); } }); }
    // the path in the vertical plane that points to the farthest place
    function plane(q) { var f = q.far || [1, 0], n = Math.sqrt(f[0] * f[0] + f[1] * f[1]) || 1, a = f[0] / n, b = f[1] / n; return function (p) { return { X: p.x * a + p.y * b, eX: p.ex * a + p.ey * b }; }; }
    function side(cv, r) {
        var ctx = cv.getContext('2d'); if (!ctx) return; var W = cv.width, H = cv.height, w = which(r), q50 = w.levels[1], run = q50.run, P = plane(q50), k = metric() ? 1 : 1 / FT, lf = r.lfl / 100, small = W < 480; ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, W, H); if (!run) return;
        var shapes = w.levels.map(function (q) {
            var a = [], b = [], c = q.f * lf; run.pts.forEach(function (p) { var C = Math.min(1, p.Cc * (1 + Math.exp(-2 * p.z * p.z / (p.sig * p.sig)))); if (C < c) return; var g = P(p), rr = p.sig * Math.sqrt(2 * Math.log(C / c)), eh = g.eX, n = Math.sqrt(p.ez * p.ez + eh * eh) || 1, e = Math.sqrt(Math.max(0, 1 - p.ez * p.ez)), ox = -p.ez * rr, oz = (eh / n < 0 ? -1 : 1) * e * rr; a.push([g.X + ox, Math.max(0, p.z + oz)]); b.push([g.X - ox, Math.max(0, p.z - oz)]); }); return a.concat(b.reverse());
        }), x0 = 0, x1 = 1, z1 = r.h, px = isFinite(r.V.px) ? r.V.px * FT : null, pz = isFinite(r.V.pxh) ? r.V.pxh * FT : 0;
        shapes.forEach(function (s) { s.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]); }); }); if (px != null && px < 3 * x1) { x1 = Math.max(x1, px * 1.03); z1 = Math.max(z1, pz * 1.1); } z1 = Math.max(z1 * 1.08, (x1 - x0) * 0.08);
        var names = w.levels.map(function (q, j) { return { label: level(q.f) + ' ' + (q.judged ? len(q.reach) : 'not judged'), color: COL[j] }; }), PK = G.WTS_perfkit, L = small ? 40 : 54, T = (PK ? PK.legend(ctx, W, names) : 0) + 8, B = 34, rt = 14, sc = Math.min((W - L - rt) / ((x1 - x0) * 1.04), (H - T - B) / z1), wide = (W - L - rt) / sc, xl = x0 - ((wide - (x1 - x0)) * (x0 < -0.3 * x1 ? 0.5 : 0.06)), X = function (x) { return L + (x - xl) * sc; }, Z = function (z) { return H - B - z * sc; }, step = nice(wide * k, small ? 4 : 8) / k, dec = step * k < 0.999 ? 1 : 0, i;
        ctx.strokeStyle = '#21262d'; ctx.lineWidth = 1; ctx.fillStyle = '#8b949e'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
        for (i = Math.ceil(xl / step); i * step <= xl + wide; i++) { ctx.beginPath(); ctx.moveTo(X(i * step), T); ctx.lineTo(X(i * step), H - B); ctx.stroke(); ctx.fillText(fmt(i * step * k || 0, dec), X(i * step), H - B + 15); }
        ctx.textAlign = 'right'; for (i = 0; i * step * sc <= H - T - B; i++) { ctx.beginPath(); ctx.moveTo(L, Z(i * step)); ctx.lineTo(W - rt, Z(i * step)); ctx.stroke(); ctx.fillText(fmt(i * step * k, dec), L - 6, Z(i * step) + 4); }
        ctx.textAlign = 'center'; ctx.fillText('Distance from the source (' + lenU() + ')' + (small ? '' : drawnFor(w, run)), L + (W - L - rt) / 2, H - 4); if (!small) { ctx.save(); ctx.translate(12, T + (H - T - B) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('Height (' + lenU() + ')', 0, 0); ctx.restore(); }
        ctx.save(); ctx.beginPath(); ctx.rect(L, T, W - L - rt, H - T - B); ctx.clip();
        for (i = 3; i >= 0; i--) { if (!shapes[i].length) continue; ctx.beginPath(); shapes[i].forEach(function (p, j) { ctx[j ? 'lineTo' : 'moveTo'](X(p[0]), Z(p[1])); }); ctx.closePath(); ctx.fillStyle = COL[i] + ['88', '5c', '40', '2e'][i]; ctx.fill(); ctx.strokeStyle = COL[i]; ctx.lineWidth = 1.2; ctx.stroke(); }
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#e6edf3'; ctx.lineWidth = 1; ctx.beginPath(); run.pts.forEach(function (p, j) { if (p.Cc * (1 + Math.exp(-2 * p.z * p.z / (p.sig * p.sig))) < 0.1 * lf) return; ctx[j ? 'lineTo' : 'moveTo'](X(P(p).X), Z(p.z)); }); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
        ctx.strokeStyle = '#8b6b4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L, Z(0)); ctx.lineTo(W - rt, Z(0)); ctx.stroke();
        var ph = Z(r.h); ctx.fillStyle = '#8b949e'; if (r.src !== 'leak' && r.h > 0) ctx.fillRect(X(0) - 2.5, ph, 5, Z(0) - ph); ctx.beginPath(); ctx.arc(X(0), ph, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#e6edf3'; ctx.fill();
        if (px != null && X(px) < W - rt) { ctx.strokeStyle = '#58a6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(px) - 6, Z(pz) - 6); ctx.lineTo(X(px) + 6, Z(pz) + 6); ctx.moveTo(X(px) - 6, Z(pz) + 6); ctx.lineTo(X(px) + 6, Z(pz) - 6); ctx.stroke(); }
        if (cv.setAttribute) { cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Side view of the cloud, ' + wx(w) + ': ' + w.levels.map(function (q) { return level(q.f) + ' out to ' + (q.judged ? len(q.reach) : 'not judged'); }).join('; ')); }
        cv.__shapes = shapes.map(function (s) { return s.length; });
    }
    function line(cv, r) {
        var ctx = cv.getContext('2d'); if (!ctx) return; var W = cv.width, H = cv.height, q = which(r).levels[3].run ? which(r).levels[1].run : null; ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, W, H); if (!q) return; var k = metric() ? 1 : 1 / FT, lf = r.lfl / 100;
        var D = q.pts.map(function (p) { return { x: p.s * k, y: Math.min(1, p.Cc) / lf * 100 }; }), x1 = D[D.length - 1].x, L = 62, T = 14, B = 42, rt = 90, st = nice(x1, W < 480 ? 4 : 7), lo = Math.log(5) / Math.LN10, hi = Math.ceil(Math.log(100 / lf) / Math.LN10 * 4) / 4, X = function (v) { return L + v / x1 * (W - L - rt); }, Y = function (v) { return T + (hi - Math.log(v) / Math.LN10) / (hi - lo) * (H - T - B); }, i;
        ctx.font = '11px sans-serif'; ctx.lineWidth = 1; ctx.textAlign = 'right'; [5, 10, 20, 50, 100, 200, 500, 1000, 2000].forEach(function (v) { if (Math.log(v) / Math.LN10 > hi) return; ctx.strokeStyle = '#21262d'; ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(W - rt, Y(v)); ctx.stroke(); ctx.fillStyle = '#8b949e'; ctx.fillText(fmt(v, 0) + ' %', L - 6, Y(v) + 4); });
        ctx.textAlign = 'center'; for (i = 0; i * st <= x1 * 1.0001; i++) { ctx.strokeStyle = '#21262d'; ctx.beginPath(); ctx.moveTo(X(i * st), T); ctx.lineTo(X(i * st), H - B); ctx.stroke(); ctx.fillStyle = '#8b949e'; ctx.fillText(fmt(i * st, st < 1 ? 1 : 0), X(i * st), H - B + 15); }
        ctx.fillText('Way along the cloud (' + lenU() + ')' + (W < 480 ? '' : drawnFor(which(r), q)), L + (W - L - rt) / 2, H - 8); ctx.save(); ctx.translate(13, T + (H - T - B) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('% of the LFL', 0, 0); ctx.restore();
        G.WTS_gascloud.LEVELS.forEach(function (f, j) { ctx.strokeStyle = COL[j]; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(L, Y(f * 100)); ctx.lineTo(W - rt, Y(f * 100)); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = COL[j]; ctx.textAlign = 'left'; ctx.fillText(level(f), W - rt + 6, Y(f * 100) + 4); });
        ctx.strokeStyle = '#58a6ff'; ctx.lineWidth = 2; ctx.beginPath(); D.forEach(function (p, j) { if (p.y < 5) return; ctx[j ? 'lineTo' : 'moveTo'](X(p.x), Y(p.y)); }); ctx.stroke();
        cv.__wtsSeries = { v: 1, w: W, h: H, datasets: [{ label: 'Centre line', color: '#58a6ff', data: D }].concat(G.WTS_gascloud.LEVELS.map(function (f, j) { return { label: level(f), color: COL[j], dash: [5, 4], data: [{ x: 0, y: f * 100 }, { x: x1, y: f * 100 }] }; })), xLabel: 'Way along the cloud (' + lenU() + ')', yLabel: '% of the LFL', xLog: false, yLog: true };
        if (cv.setAttribute) { cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Concentration on the centre line of the cloud against the way along it, in % of the LFL'); }
    }

    // ── calculation ──────────────────────────────────────────────────
    function calcIt() {
        var root = $('gc_root'); if (!root) return null; var l = root.querySelectorAll ? root.querySelectorAll('.input-err') : [], i; for (i = 0; i < l.length; i++) l[i].classList.remove('input-err');
        shows(); var inp = read(), r = inp.well && !stored() ? { ok: false, errors: ['No composition for this well yet: enter it on Gas PVT, or choose another kind of gas'], bad: ['gas'] } : G.WTS_gascloud_compute(inp); LAST = r;
        G.WTS_state = G.WTS_state || {}; var ft = function (m) { return m == null ? null : m / FT; };
        G.WTS_state.gascloud = r.ok ? { ok: true, lfl_pct: r.lfl, m_lbhr: r.m_lbhr, choked: r.ex.choked, reach_ft: { l100: r.own.levels[0].judged ? ft(r.own.levels[0].reach) : null, l50: r.own.levels[1].judged ? ft(r.own.levels[1].reach) : null, l20: r.own.levels[2].judged ? ft(r.own.levels[2].reach) : null, l10: r.own.levels[3].judged ? ft(r.own.levels[3].reach) : null },
            worst: { l50_ft: r.judged ? ft(r.worst50) : null, weather: r.judged ? fmt(r.worst.u, 1) + ' m/s ' + r.worst.cls : null }, atGrade50_ft: r.judged ? ft(r.grade50) : null, top50_ft: r.judged ? ft(r.top50) : null, h2s_lbhr: r.h2s_lbhr, judged: r.judged, why: r.why, ts: Date.now() } : { ok: false, ts: Date.now() };
        paint(r); return r;
    }
    G.calcGasCloud = function () { return canon(calcIt); };

    // a leak is low and blows sideways: said, and set only while the fields still hold what the page opened with
    function suggest(e) {
        if (!(e && (e.isTrusted || (e.detail && e.detail.user)))) return; var leak = str('gc_src') === 'leak', h = null, U = G.WTS_units; canon(function () { h = val('gc_h'); });
        var set = function (v, d) { var x = $('gc_h'); if (!(U && U.applyCanonical && U.applyCanonical(x, v) !== null)) x.value = String(v); $('gc_dir').value = d; [x, $('gc_dir')].forEach(function (y) { y.dispatchEvent(new Event('change', { bubbles: true })); }); };
        if (leak && Math.abs(h - 100) < 1e-6 && str('gc_dir') === 'up') { set(3.3, 'level'); if (G.WTS_ui && G.WTS_ui.done) G.WTS_ui.done('Leak: taken as level, ' + len(3.3 * FT) + ' above grade. Change them if it is elsewhere'); }
        else if (!leak && Math.abs(h - 3.3) < 1e-6 && str('gc_dir') === 'level') { set(100, 'up'); if (G.WTS_ui && G.WTS_ui.done) G.WTS_ui.done('Outlet taken as up again, ' + len(100 * FT) + ' above grade'); }
    }

    var CSS = '#gc_root .wts-line>.fg-item.gc-gas{grid-template-columns:auto minmax(0,1fr)}#gc_root .gc-gas>select{grid-column:2;width:100%}#gc_root .gc-comp.fg.wts-line,.main[data-w=s] #gc_root .gc-comp.fg.wts-line{grid-template-columns:repeat(4,minmax(0,1fr));gap:4px 6px;margin-top:2px}#gc_root .gc-comp.wts-line>.fg-item{grid-template-columns:minmax(0,1fr) auto;grid-template-rows:16px auto;gap:1px 2px;min-height:0}#gc_root .gc-comp.wts-line>.fg-item>label{white-space:nowrap;display:block;-webkit-line-clamp:none}#gc_root .gc-comp.wts-line>.fg-item>input{grid-column:1/-1;grid-row:2}#gc_root .gc-comp :is(.wts-u,.wts-u0){display:none}' +
        '#gc_root :is(.fg,.wts-fold)[hidden]{display:none!important}#gc_root input[type=checkbox]{width:18px!important;height:18px!important;margin:0!important;justify-self:start}.gc-wellsay{font-size:12px;line-height:1.4;color:var(--text2);margin:4px 0}#gc_b_only .rrow{border:0}#gc_b_only .rl{min-width:0!important;flex:none}#gc_b_only .rrow .rv{text-align:left;flex:1;max-width:none;font-weight:400;color:var(--text2)}.gc-cap{font-size:12px;color:var(--text2);margin:0 0 5px}' +
        '.gc-sep{display:none}.gc-t{max-width:none}.pgk .gc-t td{vertical-align:top;padding:4px 8px;font-variant-numeric:tabular-nums}.gc-t i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}.gc-t small{display:block;font-size:11px;line-height:1.3;color:var(--text2);font-weight:400}.gc-r td:first-child{white-space:nowrap}.gc-r td:first-child small{display:inline;margin-left:8px}.gc-r.is-tight td:first-child small{display:block;margin-left:15px;white-space:normal}.gc-t .gc-d{font-weight:700;font-size:13.5px}.gc-t .gc-no{color:var(--red);font-weight:600;font-size:12.5px}.pgk .gc-t tr.is-on>td{background:rgba(240,136,62,.16)}#gc_b_only>.rbox-title{display:none}' +
        '.main[data-w=s] .pgk .gc-t td{padding:4px 5px}';
    function css() { if (typeof document === 'undefined' || !document.head || !document.createElement || $('wts_gascloud_css')) return; var s = document.createElement('style'); s.id = 'wts_gascloud_css'; s.textContent = CSS; document.head.appendChild(s); }

    function form(root) {
        var K = G.WTS_pageKit; if (!K) return null; css(); var C = function (f) { return f == null || f === '' || !isFinite(+f) ? null : +f; }, F2 = function (c) { return C(c) == null ? null : +c * 1.8 + 32; }, L = G.WTS_gascloud.LIMITS, N = { q: 'Gas rate', w: 'Relief rate', d: 'Inside diameter', h: 'Height of the outlet', t: 'Gas temperature', p: 'Pressure at the leak', hole: 'Size of the hole', cd: 'Discharge coefficient', sg: 'Gas gravity', lfl: 'LFL of the gas', u: 'Wind at 10 m', ta: 'Air temperature' }, rules = { gc_x: ['Distance', 0, 30000, '', { blank: true }], gc_xh: ['Height', 0, 1000] };
        Object.keys(N).forEach(function (k) { rules['gc_' + k] = [N[k], L[k][0], L[k][1], ''].concat(L[k][2] ? [{ above: true }] : []); }); COMP.forEach(function (c) { rules['gc_' + c[0]] = [c[1], 0, 100, '%', { blank: true }]; });
        var short = { gc_src: 'Source', gc_d: 'Inside diameter', gc_hole: 'Hole size', gc_h: 'Outlet above grade', gc_dir: 'Outlet points', gc_t: 'Gas temperature', gc_block: 'It hits something', gc_u: 'Wind at 10 m', gc_x: 'Distance', gc_xh: 'Height', gc_lfl: 'LFL, vol %', gc_sg: 'Gas gravity', gc_p: 'Leak pressure' }; COMP.forEach(function (c) { short['gc_' + c[0]] = c[1].split(' ').pop(); });
        var S = function () { return LAST && LAST.ok ? LAST : null; }, state = function (k) { var s = G.WTS_state && G.WTS_state[k]; return s && s.ok !== false ? s : null; }, flare = function () { var f = K.saved('flare'); return f.fl_H == null || f.fl_fuel === 'oil' ? null : f; }, tight = function (F) { var w = F && F.out ? F.out.offsetWidth : 0; return w > 0 && w < 640; };
        // a rate counts for a vent or a flare only: with another source chosen the source goes with it, or the rate stays away
        var open = function () { return /^(vent|flare)$/.test(str('gc_src')); }, asSrc = function (v) { return function () { return open() ? { skip: true } : v; }; };
        // an open relief valve passes what its orifice lets through, not the load it was sized for (as on Noise and Pipe Vibration)
        var relief = function () { var g = (G._prvBy || {}).gas; return g && g.A_in2 > 0 && g.orifice && g.orifice.area_in2 >= g.A_in2 ? g : null; };
        // the page wants the gas at the outlet: cooled by the valve down to the air (real gas); colder gas is heavier and rises less
        var cooled = function (g) { var j = null; try { j = G.WTS_gaspvt_isenthalpic({ sg: g.M / 28.9647, p1: g.P1, t1: g.T - 460, p2: site() }); } catch (e) { j = null; } return j && j.ok && !j.clamped ? Number((g.T - 460 - j.cooling).toFixed(1)) : { why: 'type the temperature after the valve' }; };
        // a leak past a barrier that gets out at a vent: the most it can be (95 %). Leak Rate counts its scf at 60 °F and 14.696 psia, this page in the standard volume of the app
        var leaks = function () { var s = state('leakrate'), q = s && s.gas ? s.q + (s.U > 0 ? s.U : 0) : 0; return q > 0 ? { q: Number((q * 1440 / 1e6 * molVol() / (10.7316 * 519.67 / 14.696)).toPrecision(4)) } : null; };
        // a rate comes without its gas: the analysis of the well, when there is one and the composition here is still the one the page opened with
        var gasToo = function () { return stored() && str('gc_gas') === 'comp' && COMP.every(function (c) { return Math.abs(canon(function () { return val('gc_' + c[0]) || 0; }) - (+c[2] || 0)) < 1e-9; }) ? 'well' : { skip: true }; };
        var emis = {}; emis.gc_gas = function () { return 'comp'; }; emis.gc_q = function (f) { return open() ? f.fe_qg : { skip: true }; }; COMP.forEach(function (c) { emis['gc_' + c[0]] = 'fe_' + c[0]; });
        var nj = 'not judged', sg = null, T = {
            res: ['gc_res'], width: '330px', chartMin: 160, chartMax: 520, help: 'cloud', echo: ['Release', 'Wind entered', 'Can burn out to'], onTab: function (t) { if (!sg) return; sg.el.hidden = t === 'weather'; if (G.WTS_ui && G.WTS_ui.bar) G.WTS_ui.bar(sg.el.parentNode); },
            tabs: [{ id: 'cloud', label: 'Cloud', title: 'Drawing and distances in the wind entered' }, { id: 'weather', label: 'Weather', title: 'The wind entered and eight standard weathers' }, { id: 'method', label: 'Method', title: 'Centre line, state at the outlet, comparison, method' }],
            left: [{ head: 'Release', ids: ['gc_src', 'gc_q', 'gc_w', 'gc_d', 'gc_p', 'gc_hole', 'gc_cd', 'gc_block', 'gc_h', 'gc_dir', 'gc_t'] }, { head: 'Gas', ids: ['gc_gas', 'gc_set', 'gc_sg', 'gc_lfl'] }, { head: 'Weather', ids: ['gc_u', 'gc_cls', 'gc_ta'] }, { fold: 'Composition, mol %', key: 'comp', ids: CIDS }, { fold: 'A point to look at', key: 'pt', ids: ['gc_x', 'gc_xh'], mark: ['gc_x'] }],
            short: short, rules: rules,
            right: { cloud: [{ box: 'Side View', wide: true }, { box: 'How Far', wide: true }, { box: 'Screening', wide: true }], weather: [{ box: 'Worst Weather', wide: true }], method: [{ box: 'Concentration', wide: true }, 'Gas and Outlet', 'Compared'] },
            answers: function () {
                var r = S(), d = '—'; if (!r) return ['Can burn out to', 'In the wind entered', 'At grade', 'Top of the cloud', 'LFL of the gas'].map(function (l) { return { label: l, value: d }; }); var q = r.own.levels[1], J = r.judged;
                return [{ label: 'Can burn out to', value: J ? len(r.worst50) : nj, st: J ? 'warn' : 'bad', open: J ? 'weather' : 'cloud', at: J ? '#gc_worst' : '.pgk-say:not(.wts-pane-off) .pgk-l', title: J ? 'Keep flames, engines and hot work out of this distance. Worst of the entered and eight standard weathers' + (r.byApi ? '; by the curve of API 521' : ': ' + wx(r.worst)) : 'Not judged: ' + WHY[r.why] },
                    { label: 'In the wind entered', value: q.judged ? len(q.reach) : nj, st: q.judged ? null : 'bad', open: 'cloud', at: '#gc_b_reach tr[data-lev="50"]', title: 'Distance of 50 % LFL in ' + wx(r.own) },
                    { label: 'At grade', value: r.grade50 != null ? (J ? 'out to ' + len(r.grade50) : nj) : J ? 'not reached' : nj, st: r.grade50 != null || !J ? 'bad' : r.h2sPpm >= 100 ? null : 'ok', open: 'cloud', at: '.pgk-say:not(.wts-pane-off) .pgk-l', title: 'Farthest place where 50 % LFL touches the ground, in any of the weathers' },
                    { label: 'Top of the cloud', value: J ? len(r.top50) : nj, st: J ? null : 'bad', open: 'weather', at: '#gc_b_wx table', title: 'Greatest height of 50 % LFL in any of the weathers. In still air it rises higher' },
                    { label: 'LFL of the gas', value: fix(r.lfl, 2) + ' vol %', open: 'method', at: '#gc_b_out .rrow', title: 'Leanest mix of this gas and air that burns' }];
            },
            after: function (F) { shows(); paper(); var tb = root.querySelector('.gc-r'), nr = tight(F); if (tb) tb.classList.toggle('is-tight', nr); T.tables = nr ? [{ box: 'How Far', cols: [0, 2, 3, 5] }, { box: 'Worst Weather', cols: [0, 2, 4] }] : []; },
            bar: {
                take: {
                    flare: { label: 'Flare Simulation', hint: 'rate, tip, wind, air', get why() { return K.saved('flare').fl_fuel === 'oil' ? 'An oil burner stands there, not a gas flare' : 'Nothing entered there yet'; }, get: flare, map: { gc_src: function () { return 'flare'; }, gc_dir: function () { return 'up'; }, gc_q: 'fl_flow', gc_d: function (f) { return C(f.fl_D) == null ? null : +f.fl_D / IN; }, gc_h: function (f) { return C(f.fl_H) == null ? null : +f.fl_H / FT; }, gc_u: function (f) { return C(f.fl_W) == null ? null : +f.fl_W / MPH; }, gc_ta: function (f) { return F2(f.fl_Ta); }, gc_gas: gasToo } },
                    flareghg: { label: 'Flare Emissions', hint: 'composition and rate', why: 'Nothing entered there yet', get: function () { var f = K.saved('flareghg'); return f.fe_c1 == null ? null : f; }, map: emis },
                    gascomp: { label: 'Gas composition', hint: 'from Gas PVT', why: 'No composition for this well yet', get: function () { return stored(); }, map: { gc_gas: function () { return 'well'; } } },
                    prv: { page: 'prv', label: 'PRV / Relief Sizing', hint: 'what its orifice passes', why: 'The gas tab has no valve with an orifice large enough yet', get: relief, map: { gc_src: function () { return 'prv'; }, gc_w: function (g) { return Math.ceil(g.W * g.orifice.area_in2 / g.A_in2); }, gc_t: cooled, gc_sg: function (g) { return str('gc_gas') === 'typed' ? g.M / 28.9647 : { skip: true }; } } },
                    h2sroe: { label: 'H2S Safety, escape', hint: 'escape rate', why: 'No result on its radius card yet', get: function () { var s = state('h2sroe'), a = s && s.roe; return a && a.ok ? K.saved('h2sroe') : null; }, not: function (f) { return +f.hs_ppm > 0 ? { label: 'H2S', now: '', value: null, why: fmt(+f.hs_ppm, 0) + ' ppm there: enter it in the composition' } : null; }, map: { gc_src: asSrc('vent'), gc_q: 'hs_q' } },
                    leakrate: { page: 'leakrate', label: 'Leak Rate', hint: 'the most that can leak, out of a vent', why: 'No gas leak worked out there yet', get: leaks, map: { gc_src: function () { return 'vent'; }, gc_q: 'q', gc_gas: gasToo } },
                    sheet: { gc_src: asSrc('flare'), gc_q: 'gas', gc_gas: gasToo }, sim: { gc_src: asSrc('flare'), gc_q: 'gas', gc_gas: gasToo },
                    dispersion: { label: 'SO2 / H2S Dispersion', hint: 'height, wind, air', why: 'Nothing entered there yet', get: function () { var f = K.saved('dispersion'); return f.ds_hs == null ? null : f; }, map: { gc_h: 'ds_hs', gc_u: 'ds_u10', gc_cls: 'ds_cls', gc_ta: 'ds_ta' } }
                },
                send: [{ to: 'dispersion', label: 'SO2 / H2S Dispersion, cold vent', hint: 'the H2S in this gas', why: function () { var r = S(); return !r ? 'No result yet' : r.h2s_lbhr > 0 ? null : 'No H2S in this gas'; }, map: { ds_src: function () { return 'vent'; }, ds_so2: function () { return 0; }, ds_h2s: function () { return S().h2s_lbhr; }, ds_hs: '#gc_h', ds_u10: '#gc_u', ds_cls: '#gc_cls', ds_ta: '#gc_ta' } }],
                more: function (F) { var no = S() ? null : 'No result yet'; return [{ label: 'Copy the distances', why: no, run: function () { K.copyTable($(F.panes.id() === 'weather' ? 'gc_b_wx' : 'gc_b_reach').querySelector('table'), 'The distances are on the clipboard'); } }]; }
            }
        }, F = K.mount('gascloud', root, T); if (!F) return null;
        var words = function (id, fn) { F.folds.forEach(function (f) { if (!f.api || (f.o.ids || []).indexOf(id) < 0) return; var v = f.el.querySelector('.wts-fold-v'); f.api.sum = function () { v.textContent = fn(); }; f.api.sum(); }); };
        words('gc_c1', function () { var t = 0; canon(function () { CIDS.forEach(function (i) { var v = val(i); if (isFinite(v)) t += v; }); }); return 'C1 ' + fmt(canon(function () { return val('gc_c1'); }), 2) + ', total ' + fmt(t, 2); });
        words('gc_x', function () { return canon(function () { return isFinite(val('gc_x')) ? len(val('gc_x') * FT) + ', ' + len(val('gc_xh') * FT) + ' high' : 'none'; }); });
        var g = $('gc_c1').closest('.fg'); g.classList.add('gc-comp'); var n = document.createElement('div'); n.id = 'gc_wellsay'; n.className = 'gc-wellsay rp-skip'; n.hidden = true; $('gc_gas').closest('.fg').insertAdjacentElement('afterend', n);
        [['gc_cd', 'Sharp edge 0.61, rounded or torn hole 0.85, the safe choice 1'], ['gc_dir', 'Level: the wind from every side is tried, the farthest counts'], ['gc_t', 'For a relief valve the temperature after the valve'], ['gc_x', 'Empty: no point is worked out'], ['gc_block', 'A leak against a beam, a deck or a pipe loses its speed and mixes badly']].forEach(function (x) { $(x[0]).title = x[1]; });
        $('gc_x').placeholder = 'none'; $('gc_set').options[0].label = 'Lower set, IEC'; $('gc_set').options[1].label = 'Bureau of Mines';
        var bar = root.querySelector('.wts-bar'); if (bar && G.WTS_ui && G.WTS_ui.seg) { drawn = 'own'; sg = G.WTS_ui.seg(bar, { label: 'Weather in the drawing', short: true, items: [{ id: 'own', label: 'Wind entered' }, { id: 'worst', label: 'Worst' }], value: 'own', onPick: function (v) { drawn = v; if (S()) { charts(LAST); F.after(); } } }); bar.insertBefore(sg.el, bar.querySelector('.wts-sp')); }
        return F;
    }

    function render(body) {
        if (!body) return; var t = $('pgTitle'), s = $('pgSub'); if (t) t.textContent = TITLE; if (s) s.textContent = SUB; body.innerHTML = html(); LAST = null;
        if (G.WTS_units && G.WTS_units.tagInput) Object.keys(UNITS).forEach(function (i) { G.WTS_units.tagInput(i, UNITS[i]); });
        var root = $('gc_root'); form(root); if (root && root.addEventListener) root.addEventListener('change', function (e) { var id = e && e.target && e.target.id; if (!/^gc_/.test(id || '')) return; if (id === 'gc_src') suggest(e); G.calcGasCloud(); });
        G.calcGasCloud();
    }
    G.renderGasCloud = render;
    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    G.WTS_calcRegistry.gascloud = { key: 'gascloud', title: TITLE, navTitle: TITLE, sub: SUB, group: 'Flare & Relief', icon: '&#8779;', badge: 'Screening', bc: 'dc-b-orange',
        desc: 'How far unburned gas of a cold vent, an unlit flare, a relief valve or a leak can still catch fire: 100, 50, 20 and 10 % LFL in nine weathers.', render: function (b) { return G.renderGasCloud(b); } };
    if (typeof document !== 'undefined' && document.addEventListener) ['wts:unit-system-changed', 'wts:base-conditions-changed', 'wts:site-patm-changed', 'wts:gascomp-changed'].forEach(function (n) { document.addEventListener(n, function (e) {
        if ($('gc_root') && $('gc_res')) { G.calcGasCloud(); return; } var K = G.WTS_pageKit, own = n === 'wts:gascomp-changed';      // the page is closed: its kept result is marked as old
        if (!/gascomp|patm/.test(n) || (own && !(K && K.saved('gascloud').gc_gas === 'well'))) return; if (G.WTS_shell && G.WTS_shell.markStale) G.WTS_shell.markStale(['gascloud'], own ? 'gas composition' : 'site atmospheric pressure');
    }); });
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, e = G.WTS_calcRegistry && G.WTS_calcRegistry.gascloud;
    if (!e || typeof G.calcGasCloud !== 'function') { if (typeof console !== 'undefined') console.error('[gascloud page self-test] FAILED'); if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1; }
})();
