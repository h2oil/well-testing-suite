// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 helper module (no page): WTS_burnerForm — what the page Flare Simulation shows for "Oil burner" (release 6.8). The host (renderFlare) draws
// the pictures and calls this for the fields, the results, the answers and the exports; the numbers come from WTS_burner_compute (40-calc-burner.js).
//
//   IDS, UNITS, RULES, SHORT, LEFT       the fields fb_* for the table of WTS_pageKit
//   fields()                             their markup (a card of its own)
//   show(root, oil)                      the fields of the fuel that burns stand on the page and in the report, the others in neither
//   input(read)                          the values of the fields → input of WTS_burner_compute; words(res) → its errors in the unit of the header
//   html(fp) · answers(fp) · csv(fp)     results (one form for screen and report), tiles, rows of the CSV file; fp = what flBurner() of the host returned
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, FT = 0.3048, KB = 0.003154, NOISE = 'No published noise figure for oil burners was found: measure it, or ask the supplier.';
    var IDS = ['fb_q', 'fb_api', 'fb_g', 'fb_nhv', 'fb_h', 'fb_deck', 'fb_boom', 'fb_F', 'fb_ang', 'fb_ws', 'fb_n', 'fb_apart', 'fb_side'], GAS = ['fl_flow', 'fl_nhv', 'fl_mw', 'fl_eff', 'fl_H', 'fl_D', 'fl_V', 'fl_F', 'fl_eta', 'fl_ambN'];
    var KEY = { q: 'fb_q', api: 'fb_api', qg: 'fb_g', nhv: 'fb_nhv', h: 'fb_h', deck: 'fb_deck', boom: 'fb_boom', F: 'fb_F', tau: 'fl_tau', ang: 'fb_ang', n: 'fb_n', ws: 'fb_ws' };
    var UNITS = { fb_q: ['liquidRate', 'BPD'], fb_g: ['gasRate', 'MMSCFD'], fb_nhv: ['heatingValue', 'BTU/SCF'], fb_h: ['length', 'm'], fb_deck: ['length', 'm'], fb_boom: ['length', 'm'] };
    var SHORT = { fl_fuel: 'What burns', fb_q: 'Oil rate', fb_api: 'Gravity', fb_g: 'Gas with it', fb_nhv: 'Gas NHV', fb_h: 'Head at', fb_deck: 'People at', fb_boom: 'To the rail', fb_F: 'Radiated F', fb_ang: 'Flame up', fb_ws: 'Water takes', fb_n: 'Heads', fb_apart: 'Flames apart', fb_side: 'Wind drawn' };
    var LEFT = [{ tab: 'rad noise', ids: ['fb_q', 'fb_api'] }, { tab: 'rad noise', ids: ['fb_g', 'fb_nhv'] }, { tab: 'rad noise', head: 'Burner and people', ids: ['fb_h', 'fb_deck', 'fb_boom'] }, { tab: 'rad noise', head: 'Flame', ids: ['fb_F', 'fb_ang', 'fb_ws'] }, { tab: 'rad noise', ids: ['fb_n', 'fb_apart'] }, { tab: 'rad noise', ids: ['fb_side'] }];
    var WIND = { toward: 'towards the rail', along: 'along the rail', away: 'away from the rail' };

    function $(id) { return typeof document !== 'undefined' && document.getElementById ? document.getElementById(id) : null; }
    function each(l, f) { [].forEach.call(l || [], f); }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function metric() { var U = G.WTS_units; return !!(U && U.getSystem && U.getSystem() === 'metric'); }
    function num(v, d) { return v == null || !isFinite(v) ? '—' : G.WTS_fmtNum ? G.WTS_fmtNum(v, d, d) : v.toFixed(d); }
    function u(v, cat, d, imp, dM) { var U = G.WTS_units; if (metric() && U.format) { var f = U.format(v, cat); return num(f.value, dM == null ? d : dM) + ' ' + f.label; } return num(v, d) + ' ' + imp; }
    function lenN(m) { return m == null ? 'not reached' : metric() ? num(m, 1) : num(m / FT, 0); }
    function len(m) { return m == null ? 'not reached' : lenN(m) + (metric() ? ' m' : ' ft'); }
    function heat(k) { var b = k / KB; return metric() ? num(k, 2) + ' kW/m²' : num(b > 1e4 ? Number(b.toPrecision(3)) : b, 0) + ' Btu/hr/ft²'; }
    function release(kW) { return metric() ? num(kW / 1000, 1) + ' MW' : num(kW * 3412.14 / 1e6, kW * 3412.14 >= 1e9 ? 0 : 1) + ' MMBtu/hr'; }
    function btu(t) { var m = !t.custom && /^(\d+) BTU/.exec(t.lbl); return m ? +m[1] : t.lev / KB; }
    function lev(t) { return metric() ? num(t.lev, 2) + ' kW/m²' : num(btu(t), 0) + ' Btu/hr/ft²'; }
    function name(t) { return (t.custom ? t.lbl : t.lbl.split('—')[1] || t.lbl).trim(); }
    function kit() { return G.WTS_pageKit || null; }

    var B = function () { return G.WTS_burner; };
    function fg(id, label, v, extra) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input type="number" id="' + id + '" value="' + v + '" step="any"' + (extra || '') + '></div>'; }
    function fuel() { return '<div class="fg-item"><label for="fl_fuel">What burns</label><select id="fl_fuel"><option value="gas" selected>Gas flare</option><option value="oil">Oil burner</option></select></div>'; }
    function fields() {
        return '<div class="card"><div class="card-title">Oil Burner</div><div class="fg">' + fg('fb_q', 'Oil to the burner (BPD)', 5000) + fg('fb_api', 'Oil gravity (°API)', 35) + fg('fb_g', 'Gas burned with it (MMSCFD)', 0) + fg('fb_nhv', 'Net heating value of this gas (BTU/SCF)', 1000) +
            fg('fb_h', 'Burner head above water or ground (m)', 20) + fg('fb_deck', 'People stand at, above the same level (m)', 20) + fg('fb_boom', 'Burner head to the rail (m)', 26) + fg('fb_F', 'Fraction radiated, oil', 0.5) + fg('fb_ang', 'Flame above horizontal, blown away from the rail (°)', 45) + fg('fb_ws', 'Water screen takes away (%)', 0) + fg('fb_n', 'Burner heads in use', 1) +
            '<div class="fg-item fe-tick"><label for="fb_apart">Flames stand apart</label><input type="checkbox" id="fb_apart"></div>' +
            '<div class="fg-item"><label for="fb_side">Wind in the drawing</label><select id="fb_side"><option value="toward" selected>Towards the rail</option><option value="along">Along the rail</option><option value="away">Away from the rail</option></select></div></div></div>';
    }
    var RULES = { fb_q: ['Oil to the burner', 0, 100000, '', { above: true }], fb_api: ['Oil gravity', 5, 90, '°API'], fb_g: ['Gas burned with it', 0, 500], fb_nhv: ['Net heating value', 0, 5000, '', { above: true }], fb_h: ['Burner head', 0, 200], fb_deck: ['Height of the people', 0, 200], fb_boom: ['Burner head to the rail', 0.5, 500], fb_F: ['Fraction radiated', 0, 1, '', { above: true }], fb_ang: ['Flame above horizontal', 0, 90, '°'], fb_n: ['Burner heads', 1, 12], fb_ws: ['Water screen', 0, 90, '%'] };

    // fields that do not count are neither on the page nor in the report
    function show(root, oil) {
        var set = function (id, off) { var e = $(id), f = e && e.closest && e.closest('.fg-item'); if (f) { f.hidden = off; f.classList.toggle('rp-skip', off); } };
        IDS.forEach(function (i) { set(i, !oil); }); GAS.forEach(function (i) { set(i, oil); }); var s = $('fl_fuel'), f = s && s.closest('.fg-item'); if (f) f.classList.toggle('rp-skip', !oil);
        if (!root) return; each(root.querySelectorAll('.pgk-box .fg'), function (g) { var l = g.querySelectorAll('.fg-item'); if (l.length) g.hidden = [].every.call(l, function (x) { return x.hidden; }); });
        each(root.querySelectorAll('.pgk-box>.fg-head'), function (h) { var n = h.nextElementSibling; h.hidden = !!n && n.hidden; });
    }
    function input(fv) { var o = {}; Object.keys(KEY).forEach(function (k) { var s = String(fv(KEY[k]) == null ? '' : fv(KEY[k])).trim(); o[k] = s === '' ? NaN : parseFloat(s); }); o.apart = fv('fb_apart') === '1'; return o; }
    // the errors of the engine; lengths in the unit of the header
    function words(r) { return r.errors.map(function (t, i) { var k = r.bad[i], L = B().LIMITS[k]; return /^(h|deck|boom)$/.test(k) && /goes from/.test(t) ? B().NAME[k] + ' goes from ' + lenN(L[0]) + ' to ' + len(L[1]) : t; }); }

    // ── results ──────────────────────────────────────────────────────
    function row(l, v) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    function say(st, t) { return '<div style="color:var(--' + { ok: 'green', warn: 'yellow', bad: 'red' }[st] + ')">' + { ok: '✓ ', warn: '⚠ ', bad: '✗ ' }[st] + t + '</div>'; }
    function passed(fp, k) { return fp.std.filter(function (t) { return k >= t.lev; }).sort(function (a, b) { return b.lev - a.lev; })[0] || null; }
    function checks(fp) {
        var r = fp.burner, v = r.v, o = [], R = r.rail;
        if (R.toward.flame) o.push(say('bad', 'With wind towards the rail the flame (' + len(r.L_m) + ') is longer than the boom (' + len(v.boom) + '). Do not burn in this wind.'));
        ['toward', 'along', 'away'].forEach(function (w) {
            var k = R[w].dry; if (k == null) return; var at = 'At the rail, wind ' + WIND[w] + ': ' + heat(k);
            o.push(k > 6.31 ? say('bad', at + '. Nobody can stay here.') : k > 1.58 ? say('warn', at + (k > 4.73 ? '. Only for up to 30 s of emergency action.' : '. Only for 2 to 3 min of emergency action.')) : say('ok', at + ': people may stay in normal clothing.'));
        });
        if (v.F < 0.35) o.push(say('warn', 'The fraction radiated is lower than on most large crude oil flames that were measured. Use it only with a figure of the burner supplier.'));
        if (v.ws > 0) o.push(say('warn', 'The distances with water count only while the water runs, on the whole width and in this wind. Pump stopped: the first lines count.'));
        if (r.Qgas > r.Qoil) o.push(say('warn', 'Mostly gas: compare with Gas flare.'));
        return o.join('');
    }
    function html(fp) {
        var r = fp.burner, v = r.v, U = metric() ? 'm' : 'ft', lv = fp.allThresh.slice().sort(function (a, b) { return b.lev - a.lev; }), rows = [], wet = v.ws > 0;
        lv.forEach(function (t) {
            var c = function (x) { return '<td class="' + (x.x == null ? 'fl-no' : 'fl-d') + '">' + lenN(x.x) + (x.flame && x.x != null ? '<span class="fb-sep">, </span><small class="fl-say">length of the flame</small>' : '') + '</td>'; }, at = function (w, water) { return r.reach(t.lev, w, water); };
            rows.push('<tr data-lev="' + (t.custom ? '' : t.lev) + '"><td><i style="background:' + esc(t.col) + '"></i><b>' + num(metric() ? t.lev : btu(t), metric() ? 2 : 0) + '</b><span class="fb-sep">, </span><small class="fl-say">' + esc(name(t)) + '</small></td>' + c(at('toward')) + c(at('along')) + c(at('away')) + '</tr>');
            if (wet) rows.push('<tr class="fb-wet"><td>with the water screen</td>' + c(at('toward', true)) + c(at('along', true)) + c(at('away', true)) + '</tr>');
        });
        var h = '<div class="rbox" id="fb_b_reach" data-wts-pane="rad"><div class="rbox-title">Oil Burner: How Far Each Level Reaches (' + U + ')</div><table class="dtable fl-tb fb-tb" data-no-stack><thead><tr><th>Level (' + (metric() ? 'kW/m²' : 'Btu/hr/ft²') + ')</th><th>Wind towards people</th><th>Wind along the rail</th><th>Wind away</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>' +
            '<div class="sh-note"><b>Notes</b> Distances from the burner head, not from the rail, at the height where people stand. The flame lies flat for wind towards and along, and stands ' + num(v.ang, 0) + '° up when it is blown away. Sunshine is not in the levels.</div>' + checks(fp) + '</div>';
        h += '<div class="rbox" id="fb_b_rail" data-wts-pane="rad"><div class="rbox-title">At the Rail, ' + len(v.boom) + ' From the Burner Head</div>' + ['toward', 'along', 'away'].map(function (w) { var x = r.rail[w], t = x.dry == null ? null : passed(fp, x.dry); return row('Wind ' + { toward: 'towards it', along: 'along it', away: 'away from it' }[w], x.flame ? 'in the flame' : heat(x.dry) + (t ? ', over ' + (metric() ? num(t.lev, 2) : num(btu(t), 0)) : ', under every level') + (wet ? '; with water ' + heat(x.wet) : '')); }).join('') + '</div>';
        h += '<div class="rbox" id="fb_b_heat" data-wts-pane="rad"><div class="rbox-title">Heat and Flame of the Oil Burner</div>' + row('Heat release', release(r.Q_kW)) + row('Of it from the oil', release(r.Q_kW * r.Qoil / r.Q_BTU_hr)) + row('Radiated heat', release(r.P_kW)) + row('Flame length', len(r.L_m) + (r.apart && v.n > 1 ? ', each of ' + v.n : '')) + row('Net heating value of the oil', metric() ? num(r.nhvOil * 0.002326, 1) + ' MJ/kg' : num(r.nhvOil, 0) + ' Btu/lb') +
            '<div class="sh-note"><b>Notes</b> Screening, provisional. All of the oil burns. Flame length by the curve of API 521; on published oil flames it was 1 to 1.4 times the measured one. Heat from the middle of the flame or from 20 points along it, for the full and for 3/4 of the length: the highest counts.</div>' +
            '<div class="sh-note"><b>Notes</b> Measured fractions radiated of large crude flames: ' + num(0.26, 2) + ' to ' + num(0.67, 2) + ', best fit ' + num(0.5, 1) + '. Small sprays with much atomising gas: ' + num(0.1, 2) + ' to ' + num(0.21, 2) + '. Two burners, one on each side: use the one from which the wind blows away from the installation.</div>' +
            '<div class="sh-note"><b>Notes</b> Black smoke or oil drops on the water mean poor atomising: too little air or gas, too much water in the oil, or too low a rate for the heads in use. The page does not work out smoke or fallout. ' + NOISE + '</div></div>';
        return h;
    }
    function answers(fp) {
        var r = fp && fp.burner, d = '—', at = function (w) { var x = r && r.rail[w]; return !x ? d : x.flame ? 'in the flame' : heat(x.dry); }, st = function (w) { var x = r && r.rail[w]; return !x ? null : x.flame || x.dry > 6.31 ? 'bad' : x.dry > 1.58 ? 'warn' : 'ok'; }, low = r ? r.reach(1.58, 'toward') : null;
        return [{ label: 'Heat release', value: r ? release(r.Q_kW) : d, open: 'rad', at: '#fb_b_heat .rrow' }, { label: r && r.rail.toward.flame ? 'Flame, reaches the rail' : 'Flame', value: r ? len(r.L_m) : d, st: r && r.rail.toward.flame ? 'bad' : null, open: 'rad', at: '#fb_b_heat .rrow:nth-of-type(4)', title: 'Length of the flame. It reaches the rail when the wind blows towards it' },
            { label: 'Rail, towards', value: at('toward'), st: st('toward'), open: 'rad', at: '#fb_b_rail .rrow', title: 'Heat at the rail without a water screen, wind from the burner to the rail' }, { label: 'Rail, along', value: at('along'), st: st('along'), open: 'rad', at: '#fb_b_rail .rrow:nth-of-type(2)', title: 'Heat at the rail without a water screen, wind along the rail' },
            { label: metric() ? '1.58 kW/m², at most' : '500 Btu, at most', value: low ? len(low.x) : d, open: 'rad', at: '#fb_b_reach tr[data-lev="1.58"]', title: 'Farthest distance from the burner head of 500 Btu/hr/ft² (1.58 kW/m²), wind towards the people, no water. Beyond it people may stay in normal clothing' }];
    }
    function csv(fp) {
        var r = fp.burner, o = [['Fuel', 'Oil burner', ''], ['Heat Release', (r.Q_kW / 1000).toFixed(2), 'MW'], ['Flame Length', r.L_m.toFixed(1), 'm'], ['Fraction Radiated', r.v.F, ''], ['Transmissivity', r.v.tau, ''], ['Burner head to the rail', r.v.boom, 'm']], W = { toward: 'wind towards the people', along: 'wind along', away: 'wind away' };
        fp.allThresh.forEach(function (t) { ['toward', 'along', 'away'].forEach(function (w) { [false].concat(r.v.ws > 0 ? [true] : []).forEach(function (wet) { var x = r.reach(t.lev, w, wet); o.push(['Radiation: ' + t.lbl + ' (from the burner head, ' + W[w] + (wet ? ', with the water screen' : '') + ')', x.x == null ? 'not reached' : x.x.toFixed(1), x.x == null ? '' : 'm']); }); }); });
        ['toward', 'along', 'away'].forEach(function (w) { var x = r.rail[w]; o.push(['At the rail, ' + W[w].replace('the people', 'it'), x.flame ? 'in the flame' : x.dry.toFixed(2), x.flame ? '' : 'kW/m2']); });
        return o;
    }
    // the notes of one box stand in one fold
    function oneFold() { var b = $('fb_b_heat'), l = b ? b.querySelectorAll('.wts-fold') : [], p = l[0] && l[0].querySelector('.wts-fold-p'), i; if (!p) return; for (i = 1; i < l.length; i++) { var q = l[i].querySelector('.wts-fold-p'); while (q && q.firstChild) p.appendChild(q.firstChild); l[i].parentNode.removeChild(l[i]); } }
    // the drawing never grows over the height of the window; with gas it takes the height of the table beside it, as before
    function after(F) { oneFold(); var o = F.out, k = G.WTS_ui, stack = o && F.inn && F.inn.getBoundingClientRect().bottom <= o.getBoundingClientRect().top + 1; F.table.chartMax = !F.oil || stack || !k || !k.room ? 1200 : Math.max(260, k.room() - 48); }
    function css() { if (typeof document === 'undefined' || !document.head || $('wts_burner_css')) return; var s = document.createElement('style'); s.id = 'wts_burner_css'; s.textContent = '.fb-sep{display:none}#fb_b_reach .fb-tb{table-layout:fixed}#fb_b_reach .fb-tb th:first-child{width:38%}#fb_b_reach .fb-tb td{overflow-wrap:break-word}.pgk .fb-wet>td{font-size:12px;color:var(--text2);padding-top:0}.pgk .fb-wet>td.fl-d{font-weight:600}.pgk .fb-tb .fl-no{white-space:normal}'; document.head.appendChild(s); }
    G.WTS_burnerForm = { after: after, css: css, IDS: IDS, GAS: GAS, UNITS: UNITS, RULES: RULES, SHORT: SHORT, LEFT: LEFT, WIND: WIND, NOISE: NOISE, fuel: fuel, fields: fields, show: show, input: input, words: words, html: html, answers: answers, csv: csv, len: len };
})();

// === SELF-TEST ===
(function () { /* checked by tests/burner-page.test.js */ })();
