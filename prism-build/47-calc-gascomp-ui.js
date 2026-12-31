// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 page module (no route of its own): WTS_gascompUi — the tabs Composition and Mass and volume of Gas PVT (route gaspvt), the box
// that reads the table of a laboratory, and the values other pages take from the composition (release 6.8)
//
//   html()                  the cards of both tabs (46-calc-gaspvt.js puts them into its root)
//   table(T)                adds the tabs, the tool row and the results to the table of the page (48-calc-pk-utilities.js), before it is mounted
//   mounted(F)              listeners, first values
//   MAP[route]              {field there: value of WTS_gascomp.take() | function (g)} for the menu Take from of that page and for Send to here
//   taken(route) · why()    remembers when a page took values; why there is nothing to take
//   warmer(psia, gravity)   the yellow line of the pages that use the gravity curve of hydrates · sourLine()  the same without an analysis, from H2S and CO2 typed elsewhere · gravityNote(psia, gravity)  both, for a page without a choice
// Nothing calculates here: 40-calc-gascomp.js and 40-calc-hydcomp.js do. The fields of the analysis are kept in the store of WTS_gascomp and not with the page.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null, C = G.WTS_gascomp; if (!C) return;
    function $(id) { return D && D.getElementById ? D.getElementById(id) : null; }
    function kit() { return G.WTS_pageKit || null; }
    function UI() { return G.WTS_ui || null; }
    function PK() { return G.WTS_perfkit || null; }
    function U() { return G.WTS_units || null; }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function each(l, f) { [].forEach.call(l || [], f); }
    function fin(v) { return typeof v === 'number' && isFinite(v); }
    function metric() { var u = U(); return !!(u && u.getSystem && u.getSystem() === 'metric'); }
    function canon(fn) { var u = U(); return u && u.runCanonical ? u.runCanonical(fn) : fn(); }
    function num(v, d) { return !fin(v) ? '—' : G.WTS_fmtNum ? G.WTS_fmtNum(v, d, d) : v.toFixed(d); }
    function sig(v, s) { if (!fin(v)) return '—'; if (v === 0) return '0'; var d = Math.max(0, Math.min(8, s - 1 - Math.floor(Math.log(Math.abs(v)) / Math.LN10))); return G.WTS_fmtNum ? G.WTS_fmtNum(v, d, d) : v.toFixed(d); }
    function con(v, cat) { return metric() ? U().format(v, cat).value : v; }
    function lab(cat, imp) { return metric() ? U().format(1, cat).label : imp; }
    function u(v, cat, d, imp) { return fin(v) ? num(con(v, cat), d) + ' ' + lab(cat, imp) : '—'; }
    function us(v, cat, s, imp) { return fin(v) ? sig(con(v, cat), s) + ' ' + lab(cat, imp) : '—'; }
    function dT(v) { return fin(v) ? num(metric() ? v / 1.8 : v, 1) + (metric() ? ' °C' : ' °F') : '—'; }      // a difference
    function stored(id) { var e = $(id), v = ''; canon(function () { v = e ? String(e.value).trim() : ''; }); return v; }
    function val(id) { var s = stored(id); return s === '' ? NaN : Number(s); }
    function row(l, v) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    function box(t, h, x) { return '<div class="rbox"' + (x || '') + '><div class="rbox-title">' + t + '</div>' + h + '</div>'; }
    function warn(t) { return '<div style="color:var(--yellow)">⚠ ' + t + '</div>'; }
    function bad(t) { return '<div style="color:var(--red)">✗ ' + t + '</div>'; }

    var KEYS = C.ORDER, HC = KEYS.slice(0, 9), ELSE = KEYS.slice(9), IDS = KEYS.map(function (k) { return 'gk_' + k; }), OWN = IDS.concat(['gk_m7', 'gk_sg7', 'gk_name', 'gk_date']);
    var LABEL = { h2s: 'H2S', co2: 'CO2', n2: 'Nitrogen N2', h2o: 'Water vapour', h2: 'Hydrogen H2', he: 'Helium', o2: 'Oxygen O2', c7: 'Heptanes plus C7+', c6: 'Hexanes C6', c1: 'Methane C1', c2: 'Ethane C2', c3: 'Propane C3', ic4: 'i-Butane iC4', nc4: 'n-Butane nC4', ic5: 'i-Pentane iC5', nc5: 'n-Pentane nC5' };
    var CSS = '.pgk .gk-tb.fg.wts-line,.main[data-w=s] .pgk .gk-tb.fg.wts-line{grid-template-columns:repeat(auto-fill,minmax(148px,1fr));column-gap:14px}.pgk .gk-tb.wts-line>.fg-item{grid-template-columns:minmax(0,1fr) 72px}.pgk .gk-tb>.fg-item>:is(.wts-u,.wts-u0){display:none}.pgk .gk-tb input{width:100%;box-sizing:border-box}@media (max-height:700px) and (pointer:fine){.pgk .gk-tb.wts-line{row-gap:2px}.pgk .gk-tb.wts-line>.fg-item{min-height:24px}.pgk .gk-tb input{height:24px;min-height:0}}@media (pointer:coarse){.pgk .gk-tb.wts-line>.fg-item{grid-template-columns:minmax(0,1fr) 84px}}.gk-paste .wts-take{width:760px}.gk-paste textarea{width:100%;box-sizing:border-box;font:13px/1.4 monospace}.gk-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:12px}.main[data-w=s] .gk-two,.gk-paste .gk-two.is-one{grid-template-columns:minmax(0,1fr)}@media (max-width:700px){.gk-two{grid-template-columns:minmax(0,1fr)}}.gk-read{max-height:300px;overflow:auto;font-size:12.5px;line-height:1.45}.gk-read table{width:100%;border-collapse:collapse}.gk-read td{padding:1px 8px 1px 0;vertical-align:top}.gk-read td:last-child{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.gk-read .is-out>td{color:var(--text2);font-style:italic}.gk-read p{margin:0 0 5px}.gk-ask{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:0 0 6px;padding:6px 8px;border:1px solid var(--yellow);border-radius:6px}.gk-ask>span{flex:1 1 200px}' +
        '.main:not([data-w=s]):not([data-w=m]) .pgk #gk_res.pgk-flex>[data-gk-ch]{margin-top:8px}#gk_sum{font-size:12.5px;line-height:1.35;margin:6px 0 0;padding-top:6px;border-top:1px solid var(--border);color:var(--text2)}#gk_sum b{color:var(--text);font-variant-numeric:tabular-nums}#gk_sum.is-warn{color:var(--yellow)}#gk_sum.is-bad{color:var(--red)}.pgk .wts-line>.fg-item.gm-q{grid-template-columns:minmax(0,1fr) minmax(70px,104px) minmax(86px,108px)}.pgk .wts-line>.fg-item.gm-q>select{grid-column:3;grid-row:1;width:100%;box-sizing:border-box}.pgk .gk-out tr.is-from>td{background:rgba(240,136,62,.16);font-weight:600}.pgk .gk-out td:nth-child(2),.pgk .gk-comp td:nth-child(n+2),.pgk .gk-comp th:nth-child(n+2),.pgk .gk-out th:nth-child(2){text-align:right;font-variant-numeric:tabular-nums}.pgk table.gk-out{display:table;width:100%}.pgk .gk-comp td,.pgk .gk-comp th{padding:2px 8px 2px 0}' +
        '.main:not([data-w=s]):not([data-w=m]) .pgk :is(#gk_res,#gm_res).pgk-flex{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0;align-items:start}.main:not([data-w=s]):not([data-w=m]) .pgk :is(#gk_res,#gm_res).pgk-flex>*{margin:0;order:var(--pgk-o,90)}.main:not([data-w=s]):not([data-w=m]) .pgk :is(#gk_res,#gm_res)>:is(.pgk-wide,.val-error,.pgk-wait){grid-column:1/-1}.pgk :is(#gk_res,#gm_res)>.wts-pane-off{position:absolute}.main:not([data-w=s]):not([data-w=m]) .pgk #gk_res.pgk-flex{display:block;columns:2;column-gap:8px}.main:not([data-w=s]):not([data-w=m]) .pgk #gk_res.pgk-flex>*{margin:0 0 8px;break-inside:avoid}.main:not([data-w=s]):not([data-w=m]) .pgk #gk_res>:is(.pgk-wide,.val-error,.pgk-wait){column-span:all}.pgk .gk-say{font-size:12px;line-height:1.4;color:var(--text2);margin-top:5px}';

    // ── the cards ────────────────────────────────────────────────────
    function fg(id, label, o) { o = o || {}; return '<div class="fg-item' + (o.cls ? ' ' + o.cls : '') + '"' + (o.keep ? '' : ' data-no-persist') + '><label for="' + id + '">' + label + '</label>' + (o.raw || '<input type="' + (o.text ? 'text' : 'number') + '" id="' + id + '" value="' + (o.v || '') + '"' + (o.text ? ' maxlength="60"' : ' step="any"') + (o.ph ? ' placeholder="' + o.ph + '"' : '') + (o.min != null ? ' min="' + o.min + '" max="' + o.max + '"' : '') + '>') + (o.more || '') + '</div>'; }
    function list(id, l, v) { return '<select id="' + id + '">' + l.map(function (x) { x = typeof x === 'string' ? [x, x] : x; return '<option value="' + x[0] + '"' + (x[0] === v ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>'; }
    function html() {
        BOOT = true;
        var f = function (k) { return fg('gk_' + k, LABEL[k] + ' (mol %)', { min: 0, max: 100 }); };
        return '<div class="card" data-rp-example><div class="card-title">Gas Composition</div><div class="fg">' + HC.map(f).join('') + fg('gk_m7', 'C7+ molar mass (g/mol)', { ph: '100.2' }) + fg('gk_sg7', 'C7+ liquid gravity (water = 1)', { ph: '0.688' }) + ELSE.map(f).join('') + '</div><div id="gk_sum" class="rp-skip" role="status"></div></div>' +
            '<div class="card" data-rp-example><div class="card-title">Conditions of the Composition</div><div class="fg">' + fg('gk_p', 'Pressure, absolute (psia)', { keep: true }) + fg('gk_t', 'Temperature (°F)', { keep: true }) + '</div></div>' +
            '<div class="card" data-rp-example><div class="card-title">Sample</div><div class="fg">' + fg('gk_name', 'Sample', { text: true }) + fg('gk_date', 'Date of the sample', { text: true }) + '</div></div><div id="gk_res" data-rp-example></div>' +
            '<div class="card" data-rp-example><div class="card-title">Rate to Convert</div><div class="fg">' + fg('gm_q', 'Rate', { keep: true, cls: 'gm-q', v: '5', min: 0, more: list('gm_u', C.UNITS, 'MMscf/d') }) + fg('gm_src', 'Gas from', { keep: true, raw: list('gm_src', [['comp', 'Composition'], ['grav', 'Gravity']], 'grav') }) + fg('gm_sg', 'Gas gravity (air = 1)', { keep: true, v: '0.7' }) +
            fg('gm_vol', 'Standard volume means', { keep: true, raw: list('gm_vol', [['ideal', 'Ideal gas'], ['real', 'Real gas (metered)']], 'ideal') }) + '</div></div><div id="gm_res" data-rp-example></div>';
    }

    // ── what other pages take ────────────────────────────────────────
    function at(p, t, f, w) { return function (g) { var P = p(), T = t(); if (!fin(P) || !fin(T)) return { why: w || 'pressure or temperature is empty here' }; var r = g.at(P, T); return r && r.ok ? Number(f(r).toPrecision(5)) : { why: r && r.keys.indexOf('tpc') >= 0 ? 'part of this gas is liquid there' : 'not known at these conditions' }; }; }
    var N = function (id) { return function () { return val(id); }; }, atm = function (p, a) { return function () { return val(p) + (fin(val(a)) ? val(a) : 14.696); }; }, two = function (k) { return function (g) { return Number(g[k].toFixed(3)); }; }, sg = function (g) { return Number(g.sg.toFixed(4)); };
    function relief() { var ps = val('pg_ps'), op = parseFloat($('pg_op') ? $('pg_op').value : ''); return ps * (1 + (fin(op) ? op : 10) / 100) + 14.696; }
    // an oil burner on Flare Simulation: only the heating value of the gas burned with it counts, the fields of the gas flare are out of sight
    function oilFlare() { var e = $('fl_fuel'); return !!e && e.value === 'oil'; }
    function gasFlare(f) { return function (g) { return oilFlare() ? { skip: true } : f(g); }; }
    // H2S Safety works in ppm; an analysis without H2S leaves its fields alone
    function ppm(g) { return g.h2s > 0 ? Math.round(g.h2s * 1e4) : { why: 'no H2S in this analysis' }; }
    var MAP = {
        gaspvt: { gp_sg: sg, gp_co2: two('co2'), gp_h2s: two('h2s'), gp_n2: two('n2') },
        aga3: { a_SG: sg, a_sgb: function () { return 'ideal'; }, a_CO2: two('co2'), a_H2S: two('h2s'), a_N2: two('n2'), a_mu: at(atm('a_Ps', 'a_Patm'), N('a_Tf'), function (r) { return r.mu; }), a_k: at(atm('a_Ps', 'a_Patm'), N('a_Tf'), function (r) { return r.k0; }) },
        orifice: { op_SG: sg, op_sgb: function () { return 'ideal'; }, op_CO2: two('co2'), op_H2S: two('h2s'), op_N2: two('n2') },
        oilgas: { og_gg: function (g) { return Number(g.sgReal.toFixed(4)); } },
        prv: { pg_mw: function (g) { return Number(g.M.toFixed(3)); }, pg_k: at(relief, N('pg_t'), function (r) { return r.k0; }), pg_z: at(relief, N('pg_t'), function (r) { return r.z; }) },
        flare: { fl_mw: gasFlare(function (g) { return Number(g.M.toFixed(3)); }), fl_nhv: gasFlare(function (g) { return Number(g.lhv.toFixed(1)); }), fb_nhv: function (g) { return oilFlare() ? Number(g.lhv.toFixed(1)) : { skip: true }; } },
        flareghg: (function () { var o = {}; ['c1', 'c2', 'c3', 'ic4', 'nc4', 'ic5', 'nc5', 'c6', 'c7', 'co2', 'n2', 'h2s'].forEach(function (k) { o['fe_' + k] = function (g) { return g.comp.x[k] || 0; }; }); o.fe_c7n = function (g) { return g.comp.m7 ? Number(((g.comp.m7 - 2.016) / 14.027).toFixed(2)) : 7; }; return o; })(),
        flamearr: { fa_mw: function (g) { return Number(g.M.toFixed(3)); } },
        leakrate: { lr_sg: sg, lr_co2: two('co2'), lr_h2s: two('h2s'), lr_n2: two('n2') }, h2sroe: { hs_ppm: ppm, hs_fppm: ppm, hs_sin: function (g) { return g.h2s > 10 ? { why: 'this card ends at 100,000 ppm' } : ppm(g); } },
        // every gas source of the noise page that is in use: it is the gas of one well
        noise: [1, 2, 3, 4, 5, 6].reduce(function (o, n) { o['ns_s' + n + '_sg'] = function (g) { var e = $('ns_s' + n + '_kind'); return e && /^(choke|valve|psvline|vent)$/.test(e.value) ? sg(g) : { skip: true }; }; return o; }, {}),
        hydrate: { wts_hydrate_sg: sg }, cheminj: { cj_sg: sg, cj_co2: two('co2'), cj_h2s: function (g) { return Math.round(g.h2s * 1e4); }, cj_n2: two('n2') },
        // pages that know only the gravity, some with CO2, H2S and N2
        choke: { c_SG: sg }, chokeflow: { cf_sg: sg }, chokeperf: { ck_sg: sg, ck_co2: two('co2'), ck_h2s: two('h2s'), ck_n2: two('n2') }, sepqc: { sq_sgl: sg, sq_co2: two('co2'), sq_h2s: two('h2s'), sq_n2: two('n2') }, lineheat: { lh_sgg: sg }, flowline: { fl_sgg: sg }, heater: { ih_gsg: sg }, sephand: { sh_gsg: sg }, seprate: { sr_gsg: sg }, esdhi: { wts_esdhi_sg: sg }, esdlo: { wts_esdlo_sg: sg }, wellperf: { wp_sgg: sg, wp_co2: two('co2'), wp_h2s: two('h2s'), wp_n2: two('n2') }
    };
    // the inlet line of a relief valve: the gas at the relieving pressure of that tab and the temperature of the gas tab
    MAP.prvInlet = { pi_rho: at(function () { return val('pi_ps') * 1.1 + 14.696; }, N('pg_t'), function (r) { return r.rho; }, 'open the gas tab once: the temperature stands there') };
    // One row "Gas composition" at the end of the menu Take from of every page above, but for the three whose table names it (Gas PVT, Hydrate Management, Chemical Injection)
    function offer() {
        var T = G.WTS_takeFrom, K = kit(), S = K && K.SOURCES && K.SOURCES.comp; if (!T || !S || !K.rowsOf) return;
        Object.keys(MAP).forEach(function (r) {
            if (/^(gaspvt|hydrate|cheminj|prvInlet)$/.test(r)) return; var pane = function () { var l = r === 'prv' && G.WTS_panes && G.WTS_panes.list ? G.WTS_panes.list().filter(function (x) { return x.key === 'prv'; })[0] : null; return l ? l.id : 'gas'; }, map = function () { return pane() === 'inlet' ? MAP.prvInlet : MAP[r]; };
            T.register({ id: r + '_comp', page: null, label: S.label, hint: S.hint, to: [r], ready: function () { if (r === 'prv' && !/^(gas|inlet)$/.test(pane())) return { ok: false, why: 'Only for gas' }; var g = S.get(); return g ? { ok: true, when: g.name } : { ok: false, why: why() }; },
                rows: function () { var g = S.get() || {}, l = K.rowsOf(map(), g), n = S.not(g); return n && l.length ? l.concat(n) : l; }, done: function (n) { taken(r, n); } });
        });
        // the mass flow of the tab Mass and volume, also from the side of the relief valve
        T.register({ id: 'prv_mass', page: 'gaspvt', label: 'Gas PVT, mass and volume', hint: 'mass flow to relieve', to: ['prv'], ready: function () { var m = G.WTS_state && G.WTS_state.gasmass, l = G.WTS_panes && G.WTS_panes.list ? G.WTS_panes.list().filter(function (x) { return x.key === 'prv'; })[0] : null; if (l && l.id !== 'gas') return { ok: false, why: 'Only for gas' }; var c = C.get(), f = K.saved('gaspvt'); if (m && f.gm_src === 'comp' && !(c && c.ts <= m.ts)) return { ok: false, why: 'The composition was changed: open Gas PVT once' }; return m && m.ok && m.lbh > 0 && f.gm_on === '1' ? { ok: true } : { ok: false, why: 'No rate worked out there yet' }; }, rows: function () { return [K.row('pg_w', Number(G.WTS_state.gasmass.lbh.toPrecision(6)))]; } });
    }
    var USED = 'wts_gascomp_used';
    function used() { try { var o = JSON.parse(G.localStorage.getItem(USED) || 'null'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
    function taken(route, n) { var c = C.get(), o = used(); if (n > 0 && c) o[route] = c.ts; else delete o[route]; if (G.WTS_lsSet) G.WTS_lsSet(USED, JSON.stringify(o)); }
    function why() { var c = C.get(), s; if (!c) return 'No composition for this well yet'; s = C.sumState(c.x); return s.st === 'refused' ? 'The analysis adds up to ' + num(s.sum, 2) + ' mol %' : 'The composition is not complete'; }

    // the yellow line of a page that uses the gravity curve: the stored analysis gives hydrates at a warmer temperature. points: psia, one or more; null: nothing to say
    function warmer(points, g, grav) {
        var H = G.WTS_hydcomp, k = C.get() ? C.take() : null, T = G.WTS_hydrate_temp, best = null; if (!H || !k || (!grav && typeof T !== 'function')) return null;
        [].concat(points).forEach(function (p, i) { if (!(p > 14.7)) return; var h = H.thyd({ y: k.r.y, p_psia: p }), c = grav ? grav[i] : T(p, g); if (h.ok && h.t_F != null && fin(c) && h.t_F - c > 1 && (!best || h.t_F - c > best.d)) best = { d: h.t_F - c, t: h.t_F, p: p, i: i }; });
        if (best) best.text = '⚠ From the composition hydrates form at ' + u(best.t, 'temperature', 1, '°F') + (([].concat(points)).length > 1 ? ' at ' + u(best.p - 14.696, 'pressureG', 0, 'psig') : ' here') + ', ' + dT(best.d) + ' warmer than the curve in use.'; return best;
    }
    // H2S and CO2 that were typed on another page of this well, mol %, with the name of the page: what the gravity curve does not know. Nothing is typed: null
    function typed() {
        var S = function (r) { return kit() ? kit().saved(r) : {}; }, l = [], g = S('gaspvt'), a = S('aga3'), o = S('orifice'), c = S('cheminj'), t = null, put = function (n, h, k) { h = parseFloat(h); k = parseFloat(k); if (h > 0 || k > 0) l.push({ page: n, h2s: h > 0 ? h : 0, co2: k > 0 ? k : 0 }); };
        put('Gas PVT', g.gp_h2s, g.gp_co2); put('AGA-3 Gas Metering', a.a_H2S, a.a_CO2); put('Orifice Plate Selection', o.op_H2S, o.op_CO2); put('Chemical Injection', parseFloat(c.cj_h2s) / 1e4, c.cj_co2);
        g = S('gascloud'); if (g.gc_gas !== 'typed' && g.gc_gas !== 'well') put('Flammable Gas Cloud', g.gc_h2s, g.gc_co2); g = S('leakrate'); put('Leak Rate', g.lr_h2s, g.lr_co2); g = S('flareghg'); put('Flare Emissions', g.fe_h2s, g.fe_co2);
        g = parseFloat(S('h2sroe').hs_ppm); if (g > 0 && g !== 10000) put('H2S Safety', g / 1e4, 0);      // 10,000 ppm is the example that page opens with
        try { var wp = (JSON.parse(G.localStorage.getItem('wts_wellperf_model') || 'null') || {}).fluid; if (wp) put('Nodal Analysis', wp.yH2S, wp.yCO2); } catch (e) { /* no model */ }
        try { t = G.WTS_testlog_store && G.WTS_testlog_store.last ? (G.WTS_testlog_store.last() || {}).set : null; } catch (e) { t = null; } if (t) put('Test Data Sheet', t.h2s, t.co2);
        var y = C.get(), n = y ? C.sum(y.x) : 0; if (n > 0) put('the tab Composition of Gas PVT', 100 * (y.x.h2s || 0) / n, 100 * (y.x.co2 || 0) / n);      // read only when the analysis itself gives no curve (judged)
        var top = function (k) { return l.reduce(function (b, x) { return x[k] > (b ? b[k] : 0) ? x : b; }, null); }; return { h2s: top('h2s'), co2: top('co2') };
    }
    // does the stored analysis give a hydrate temperature at one of these pressures at least? One that is refused (sum, much N2 and CO2, above 10,000 psia) judges nothing
    function judged(points) { var H = G.WTS_hydcomp, k = C.get() ? C.take() : null; return !!(H && k && [].concat(points || 1000).some(function (p) { return p > 0 && H.thyd({ y: k.r.y, p_psia: p }).ok; })); }
    // the gravity curve is made for sweet gas: said when no analysis judges it and somebody typed more than 0.1 mol % H2S or 5 mol % CO2 (the limits of Chemical Injection)
    function sourLine(tail, points) {
        if (judged(points)) return ''; var x = typed(), h = x.h2s && x.h2s.h2s > 0.1 ? x.h2s : null, c = x.co2 && x.co2.co2 > 5 ? x.co2 : null, end = tail || (C.get() ? ' The analysis on Gas PVT gives no hydrate temperature: complete it, or use a laboratory value.' : ' Enter the analysis on Gas PVT and take the curve from the composition.');
        if (h) return '⚠ H2S is ' + num(h.h2s, 2) + ' mol % on ' + h.page + '. The gravity curve is made for sweet gas: with H2S hydrates form warmer, up to ' + num(metric() ? 11 : 20, 0) + (metric() ? ' °C' : ' °F') + '.' + end;
        return c ? '⚠ CO2 is ' + num(c.co2, 1) + ' mol % on ' + c.page + '. The gravity curve is made for gas with little CO2: it reads too warm here, which is the safe side, and asks for too much inhibitor.' + end : '';
    }

    // for the pages that have no choice of the curve (Line Heat Loss, Flowline & Flare Line, heater, Nodal Analysis, simulator): one of both lines, without its sign
    function gravityNote(points, g) { var w = warmer(points, g), t = w ? w.text + ' This page keeps the gravity curve: check the point on Hydrate Management.' : sourLine(C.get() ? ' The analysis on Gas PVT gives no hydrate temperature: complete it, or use a laboratory value.' : ' Enter the analysis on Gas PVT and check the points on Hydrate Management.', points); return t.replace(/^⚠ /, ''); }

    // ── reading and showing the analysis ─────────────────────────────
    function fields() { var o = { x: {}, name: $('gk_name').value, date: $('gk_date').value, m7: stored('gk_m7'), sg7: stored('gk_sg7') }; KEYS.forEach(function (k) { var v = stored('gk_' + k); if (v !== '') o.x[k] = Number(v); }); return o; }
    function fill() {                                 // the store → the fields, without an event
        var c = C.get(), w = U(), o = {}; if (!$('gk_c1')) return; KEYS.forEach(function (k) { o['gk_' + k] = c && c.x[k] ? String(c.x[k]) : ''; }); o.gk_m7 = c && c.m7 ? String(c.m7) : ''; o.gk_sg7 = c && c.sg7 ? String(c.sg7) : ''; o.gk_name = c ? c.name : ''; o.gk_date = c ? c.date : '';
        Object.keys(o).forEach(function (i) { var e = $(i); if (stored(i) === o[i]) return; if (o[i] !== '' && e.type === 'number' && w && w.applyCanonical && w.applyCanonical(e, Number(o[i])) !== null) return; if (w && w.typeInto && e.type === 'number') w.typeInto(e, o[i]); else e.value = o[i]; });
    }
    var SELF = false;
    function keep(src) { SELF = true; try { var r = C.set(fields(), { source: src || 'typed' }); if (!r.ok && UI()) UI().done(r.errors[0]); return r.ok; } finally { SELF = false; } }
    function sumLine() {
        var e = $('gk_sum'), s; if (!e) return; s = C.sumState(fields().x); e.className = 'rp-skip' + (s.st === 'far' ? ' is-warn' : s.st === 'refused' ? ' is-bad' : '');
        e.innerHTML = s.st === 'empty' ? esc(s.text) : s.st === 'ok' ? 'Sum <b>' + num(s.sum, 2) + ' mol %</b>' : (s.st === 'near' ? esc(s.text) : (s.st === 'far' ? '⚠ ' : '✗ ') + 'Sum <b>' + num(s.sum, 2) + ' mol %</b>');
    }

    // ── results: composition ─────────────────────────────────────────
    var BOOT = true;                                  // the page is drawn and its saved values are put back: no work of the user
    var LAST = null, MLAST = null, TF = 'These pages still use the gravity curve, which is ';
    function hyd(r, p) {
        var H = G.WTS_hydcomp, o = { t: null }; if (!H || !r.y) return null; var h = H.thyd({ y: r.y, p_psia: p }), g = G.WTS_hydrate_temp; o.h = h; o.a = H.allowance(r.y); o.grav = typeof g === 'function' ? g(p, Math.max(0.55, r.G)) : null; if (!fin(o.grav)) o.grav = null; o.d = h.ok && h.t_F != null && o.grav != null ? h.t_F - o.grav : null; return o;
    }
    G.calcGasComp = function () { return canon(function () {
        var R = $('gk_res'); if (!R) return null; var f = fields(), p = val('gk_p'), t = val('gk_t'); G.WTS_state = G.WTS_state || {}; sumLine();
        var r = C.compute({ x: f.x, m7: f.m7, sg7: f.sg7, p: p, t: t }); LAST = r; r.src = f; r.hyd = null; if (r.keys.indexOf('empty') >= 0) { R.innerHTML = '<div class="pgk-wait rp-skip">Paste an analysis or type the components.</div>'; delete G.WTS_state.gascomp; tools(); return r; }
        var h = '', E = r.errors.map(function (x, i) { return r.keys[i] === 'tpc' ? 'At this temperature part of this gas is liquid by the pseudo-critical rule (' + u(r.tpcF, 'temperature', 1, '°F') + '). Z is not worked out.' : r.keys[i] === 'p' ? 'Pressure has to be above 0 and not above ' + u(10000, 'pressureA', 0, 'psia') : r.keys[i] === 't' ? 'Temperature goes from ' + num(con(-40, 'temperature'), 0) + ' to ' + u(400, 'temperature', 0, '°F') : esc(x); });
        if (!r.M) { R.innerHTML = box('Not worked out', E.map(bad).join('')); G.WTS_state.gascomp = { ok: false, errors: r.errors.slice(), ts: Date.now() }; tools(); return r; }
        if (r.sumState.st === 'near' || r.sumState.st === 'far') h += (r.sumState.st === 'far' ? warn : function (x) { return '<div class="gk-say">' + x + '</div>'; })(esc(r.sumState.text)); h += E.map(bad).join('');
        r.warnings.forEach(function (w) { h += warn(esc(w.text)); });
        if (r.z) h += box('At pressure and temperature', row('Z from the composition', num(r.z, 4)) + (r.zGrav ? row('Z from the gravity', num(r.zGrav, 4) + ' (' + (r.zDiff >= 0 ? '+' : '') + num(r.zDiff, 1) + ' %)') : '') + row('Density', us(r.rho, 'density', 4, 'lb/ft³')) + row('Viscosity', us(r.mu, 'viscosity', 4, 'cp')) + row('Bg', sig(metric() ? r.bg * gk(r.base) : r.bg, 4) + (metric() ? ' rm³/Sm³' : ' ft³/scf')) + row('Heat ratio k, ideal gas', num(r.k0, 3)) + (r.kReal ? row('Heat ratio k, real gas', num(r.kReal, 3)) + row('Speed of sound', u(r.c, 'velocity', 0, 'ft/s')) : ''));
        var b = r.atBase, HV = function (v) { return u(v, 'heatingValue', metric() ? 2 : 1, 'Btu/scf'); };
        h += box('Burning', r.lfl ? row('Net heating value, ideal gas', HV(b.lhv)) + row('Net heating value, real gas', HV(b.lhvReal)) + row('Gross heating value, ideal gas', HV(b.hhv)) + row('Gross heating value, real gas', HV(b.hhvReal)) + row('Net heating value by mass', metric() ? num(r.lhvMass * 0.002326, 2) + ' MJ/kg' : num(r.lhvMass, 0) + ' Btu/lb') + row('Wobbe index, gross', HV(b.wobbe)) + row('Wobbe index, net', HV(b.wobbeNet)) + row('Lower flammable limit in air', num(r.lfl, 2) + ' vol %') + row('Air to burn it, by volume', num(r.air, 2) + (metric() ? ' m³/m³' : ' ft³/ft³')) + row('Air to burn it, by mass', num(r.airMass, 2) + (metric() ? ' kg/kg' : ' lb/lb')) : '<div class="gk-say">This gas does not burn.</div>');
        var q = hyd(r, p); r.hyd = q; if (q) {
            var k = q.h, w = q.d != null && q.d > 1;
            h += box('Hydrate', (k.ok ? row('Hydrates form at', k.t_F == null ? 'below ' + u(32, 'temperature', 0, '°F') : u(k.t_F, 'temperature', 1, '°F')) + (k.str ? row('Structure', k.str) : '') : k.errors.map(function (x) { return bad(esc(x)); }).join('')) + (q.grav != null ? row('Gravity curve', u(q.grav, 'temperature', 1, '°F')) : '') + (q.d != null ? row('Composition against gravity', q.d >= 0 ? dT(q.d) + ' warmer' : dT(-q.d) + ' colder') : '') + k.warnings.map(function (x) { return warn(esc(x)); }).join('') +
                (w ? warn(TF + dT(q.d) + ' colder for this gas: Line Heat Loss, Flowline &amp; Flare Line, the simulator, Nodal Analysis and the heater.') : ''));
        }
        h += box('This gas', row('Gravity, ideal gas', num(r.G, 4)) + row('Gravity, real gas at the base', num(r.Greal, 4)) + row('Molar mass', num(r.M, 3) + (metric() ? ' kg/kmol' : ' lb/lbmol')) + row('Gas that does not burn', num(100 * r.inert, 2) + ' mol %') + row('C7+', num(100 * (r.y.c7 || 0), 2) + ' mol %') + row('Tpc before the sour gas correction', u(r.T0, 'tempAbsolute', 1, '°R')) + row('Tpc after it', u(r.Tpc, 'tempAbsolute', 1, '°R')) + row('Ppc before the sour gas correction', u(r.P0, 'pressureA', 1, 'psia')) + row('Ppc after it', u(r.Ppc, 'pressureA', 1, 'psia')));
        if (r.z) h += box('Z against pressure at ' + u(t, 'temperature', 0, '°F'), '<div class="chart-wrap"><canvas id="gk_chart" width="600" height="280"></canvas></div>', ' data-gk-ch');
        h += box('Components', '<table class="dtable gk-comp" data-no-stack><thead><tr><th>Component</th><th>As entered, mol %</th><th>Taken, mol %</th><th>wt %</th><th>Molar mass</th><th>Heat, %</th></tr></thead><tbody>' + KEYS.filter(function (x) { return r.y[x]; }).map(function (x) { return '<tr><td>' + LABEL[x] + '</td><td>' + num(f.x[x], 3) + '</td><td>' + num(100 * r.y[x], 3) + '</td><td>' + num(r.wt[x], 3) + '</td><td>' + num(x === 'c7' ? r.row7.M : C.TABLE[x].M, 2) + '</td><td>' + num(r.heat[x], 2) + '</td></tr>'; }).join('') + '<tr><td><b>Sum</b></td><td>' + num(r.sum, 3) + '</td><td>' + num(100, 3) + '</td><td>' + num(100, 3) + '</td><td>' + num(r.M, 2) + '</td><td>' + num(r.hhv > 0 ? 100 : 0, 2) + '</td></tr></tbody></table>');
        h += '<div><b>Notes</b> Tc and Pc of the gas: mole-fraction rule with the correction of Wichert and Aziz, then Z of Dranchuk and Abou-Kassem. Within 2 % of the AGA 8 detail method up to a gravity of ' + num(0.8, 1) + ', 6 % off for rich gas near its dew point. Heating values are for ' + esc(G.WTS_baseConditions ? G.WTS_baseConditions.text(r.base) : '60 °F / 14.696 psia') + '. The ignition limit is for still, mixed air at ' + u(60, 'temperature', 0, '°F') + ' and 1 atm: hot gas or gas under pressure burns below it. The hydrate temperature is for fresh water, ' + dT(1) + ' off on average against 1,019 measured points; Hydrate Management adds ' + dT(5) + ', with 1 % H2S or more ' + dT(7) + '.</div>' +
            '<div><b>Notes</b> Liquid may drop out below the hydrocarbon dew point: this page treats all of it as gas. C7+ without a molar mass counts as n-heptane.</div>';
        R.innerHTML = h; G.WTS_state.gascomp = { ok: r.ok, z: r.z || null, G: r.G, M: r.M, lhv: r.lhv, hhv: r.hhv, lfl: r.lfl, tHyd_F: q && q.h.ok ? q.h.t_F : null, ts: Date.now() }; draw(r, p, t); tools(); return r;
    }); };
    function gk(b) { var g = U() && U().gasBasis, k = 1; try { k = g && g.k ? +g.k(b) : 1; } catch (e) { k = 1; } return k > 0 ? k : 1; }
    function draw(r, p, t) {
        var cv = $('gk_chart'); if (!cv || typeof drawLineChart !== 'function') return; var top = 1000; [1000, 1500, 2000, 3000, 5000, 7500, 10000, 15000].some(function (x) { top = x; return x >= 1.4 * p; });
        var l = C.curve({ x: r.src.x, m7: r.src.m7, sg7: r.src.sg7, t: t, pMax: top }), X = function (v) { return con(v, 'pressure'); }, ds = [{ label: 'Composition', color: '#f0883e', data: l.map(function (q) { return { x: X(q.p), y: q.z }; }), points: false, width: 2 }];
        if (l.some(function (q) { return q.zGrav; })) ds.push({ label: 'Gravity', color: '#58a6ff', data: l.filter(function (q) { return q.zGrav; }).map(function (q) { return { x: X(q.p), y: q.zGrav }; }), points: false, dash: [6, 4], width: 2 }); ds.push({ label: 'Given pressure', color: '#3fb950', data: [{ x: X(p), y: r.z }], points: true, width: 0.001 });
        var go = function (c) { drawLineChart(c, ds, { xLabel: 'Pressure (' + lab('pressureA', 'psia') + ')', yLabel: 'Z', xMin: 0, xDec: 0, yDec: 2 }); }; try { if (kit()) kit().chart(cv, go); else go(cv); } catch (e) { /* the picture is no result */ }
    }

    // ── results: mass and volume ─────────────────────────────────────
    G.calcGasMass = function () { return canon(function () {
        var R = $('gm_res'); if (!R) return null; var comp = $('gm_src').value === 'comp', c = comp ? C.take() : null, real = $('gm_vol').value === 'real', g = val('gm_sg'), M = null, pc = null, e = ''; G.WTS_state = G.WTS_state || {}; delete G.WTS_state.gasmass; MLAST = null;
        if (comp) { if (c) { M = c.M; pc = c.r; } else e = why() + '. Choose Gravity, or enter it on the tab Composition.'; } else if (!(g >= 0.55 && g <= 3)) e = 'Gas gravity goes from ' + num(0.55, 2) + ' to 3'; else { M = g * C.M_AIR; pc = G.WTS_gaspvt_pseudoCriticals ? G.WTS_gaspvt_pseudoCriticals(g, 0, 0, 0) : null; }
        var z = pc ? C.zBases(pc) : { zb: NaN }, r = e ? null : C.convert({ q: stored('gm_q'), unit: $('gm_u').value, M: M, basis: real ? 'real' : 'ideal', zb: z.zb, zs: z.zs, zn: z.zn }); if (r && !r.ok) e = r.errors[0];
        if (e) { R.innerHTML = box('Not worked out', bad(esc(e))); return null; } var m = C.convert({ q: stored('gm_q'), unit: $('gm_u').value, M: M, basis: real ? 'ideal' : 'real', zb: z.zb, zs: z.zs, zn: z.zn }), vol = !/^(lb\/h|kg\/h|t\/d|lbmol\/h|kmol\/h)$/.test($('gm_u').value), d = m.ok && r.lbh > 0 ? 100 * (m.lbh / r.lbh - 1) : null, B = G.WTS_baseConditions, gb = U() && U().gasBasis;
        R.innerHTML = box('The same gas in all units', '<table class="dtable gk-out" data-no-stack><thead><tr><th>Unit</th><th>Rate</th></tr></thead><tbody>' + r.rows.map(function (x) { return '<tr' + (x.from ? ' class="is-from"' : '') + '><td>' + x.unit + '</td><td>' + sig(x.value, x.value >= 1e5 ? 7 : 6) + '</td></tr>'; }).join('') + '</tbody></table>') +
            box('Gas and basis', row('Molar mass', num(M, 3) + (metric() ? ' kg/kmol' : ' lb/lbmol')) + row('Gas from', comp ? 'the composition, ' + esc(C.label()) : 'gravity ' + num(g, 3)) + row('Density at standard conditions', us(r.rho, 'density', 4, 'lb/ft³')) + (vol && d != null ? row(real ? 'As ideal gas it would be' : 'Real gas would be', num(Math.abs(d), 2) + ' % ' + (real ? 'lighter' : 'heavier')) : '') + row('Z at standard conditions', num(z.zb, 4)) +
                '<div class="gk-say">' + esc(B && B.note ? B.note(r.base) : '') + '</div><div class="gk-say">Sm³ of the table: ' + esc(gb && gb.text ? gb.text() : 'the scf base') + '. Nm³: 0 °C, ' + num(101.325, 3) + ' kPa.</div>') +
            '<div><b>Notes</b> Every unit goes through moles: one lbmol of ideal gas has ' + num(r.Vm, 2) + ' scf at the base. A meter gives the volume of the real gas; most rates in the app are taken as ideal gas, which is the choice above. All days have 24 hours.</div>';
        MLAST = r; G.WTS_state.gasmass = { ok: true, lbh: r.lbh, kgh: r.kgh, scfd: r.scfd, M: M, ts: Date.now() }; return r;
    }); };

    // ── the box that reads a report ──────────────────────────────────
    var READ = null, ANS = {}, BACK = null;
    function pasteBox() {
        return '<div class="wts-take-ov gk-paste rp-skip" id="gk_pastebox" data-rp-nosnap data-no-persist hidden><div class="wts-take" role="dialog" aria-modal="true" aria-labelledby="gk_paste_h" data-help="comp"><h3 class="wts-take-h" id="gk_paste_h">Paste an analysis</h3><div class="gk-two is-one"><div><div style="font-size:12.5px;line-height:1.4;color:var(--text2);margin-bottom:6px">Copy the table of the laboratory with its heading: names and mol %, one component per line or side by side.</div>' +
            '<textarea id="gk_text" rows="11" spellcheck="false" aria-label="Table of the laboratory" placeholder="Methane&#9;85.20&#10;Ethane&#9;6.10&#10;H2S&#9;120 ppm"></textarea></div><div class="gk-read" id="gk_read" aria-live="polite"></div></div><input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" tabindex="-1" aria-hidden="true" style="display:none"><div class="wts-take-f"><button type="button" class="wts-b" data-gk="file">Open a file…</button><span style="flex:1"></span><button type="button" class="wts-b" data-gk="x">Cancel</button><button type="button" class="wts-b wts-b--main" data-gk="go" disabled>Import</button></div></div></div>';
    }
    function preview() {
        var t = $('gk_text').value, o = $('gk_read'), go = $('gk_pastebox').querySelector('[data-gk=go]'), h = ''; o.parentNode.classList.toggle('is-one', !t.trim()); if (!t.trim()) { READ = null; o.innerHTML = ''; go.disabled = true; return; }
        READ = C.read(t, ANS); var r = READ, open = false;
        r.ask.forEach(function (a) { var v = a.value || a.preset || ''; if (!a.value) { if (a.preset) ANS[a.id] = a.preset; else open = true; } h += '<label class="gk-ask"><span>' + esc(a.text) + '</span><select data-ask="' + a.id + '">' + (v ? '' : '<option value="">Choose…</option>') + a.options.map(function (x) { return '<option value="' + esc(x.value) + '"' + (x.value === v ? ' selected' : '') + '>' + esc(x.label) + '</option>'; }).join('') + '</select></label>'; });
        if (r.ok) {
            var s = C.sumState(r.x), cl = s.st === 'far' ? 'var(--yellow)' : s.st === 'refused' ? 'var(--red)' : 'var(--text2)'; r.warnings.forEach(function (x) { h += '<p style="color:var(--yellow)">⚠ ' + esc(x) + '</p>'; }); if (s.st === 'refused') h += '<p style="color:' + cl + '">✗ ' + esc(s.text) + '</p>';
            h += '<table>' + r.rows.map(function (x) { return '<tr' + (x.key ? '' : ' class="is-out"') + '><td>' + esc(x.name) + '</td><td>' + (x.key ? '→ ' + LABEL[x.key] : 'not counted: ' + esc(x.out || '')) + '</td><td>' + num(x.value, x.value && x.value < 0.01 ? 4 : 3) + (x.wt ? ' wt %' : '') + '</td></tr>'; }).join('') + r.unread.map(function (x) { return '<tr class="is-out"><td>' + esc(x.name) + '</td><td>not read</td><td>' + esc(x.text || '') + '</td></tr>'; }).join('') + '<tr><td><b>Sum</b></td><td></td><td><b>' + num(r.sum, 2) + '</b> mol %</td></tr></table>' + r.notes.map(function (x) { return '<p style="margin-top:5px">' + esc(x) + '</p>'; }).join('');
        } else if (!r.ask.length) h += '<p style="color:var(--red)">✗ ' + esc(r.error.replace(/\.$/, '')) + '.</p>';
        o.innerHTML = h; go.disabled = !r.ok || open;
    }
    function openPaste() { var b = $('gk_pastebox'); if (!b) return; BACK = D.activeElement; ANS = {}; b.hidden = false; preview(); $('gk_text').focus({ preventScroll: true }); }
    function shutPaste() { var b = $('gk_pastebox'); if (!b || b.hidden) return; b.hidden = true; if (BACK && BACK.isConnected !== false && BACK.focus) BACK.focus({ preventScroll: true }); }
    function write(text, v, none) { return PK() ? PK().change(text, v, none || 'These values stand there already') : false; }
    function take(r) {                                // an analysis that was read → the fields, one entry, Undo
        var v = {}, m = r.m7 != null && r.m7 >= 95 && r.m7 <= 400 && r.x.c7 && r.sg7 != null && r.sg7 >= 0.65 && r.sg7 <= 1; KEYS.forEach(function (k) { v['gk_' + k] = r.x[k] ? String(r.x[k]) : ''; }); v.gk_m7 = m ? String(r.m7) : ''; v.gk_sg7 = m ? String(r.sg7) : ''; v.gk_name = r.name || ''; v.gk_date = r.date || '';
        PASTE = true; try { write(Object.keys(r.x).length + ' components read, sum ' + num(r.sum, 2) + ' mol %.' + (r.m7 && !m && r.x.c7 ? ' The report gives a molar mass of C7+ (' + num(r.m7, 1) + '): type it with its liquid gravity.' : '') + (r.unread.length ? ' Not read: ' + r.unread.slice(0, 3).map(function (q) { return q.name; }).join(', ') + (r.unread.length > 3 ? ' and ' + (r.unread.length - 3) + ' more' : '') + '.' : ''), v); } finally { PASTE = false; }
    }
    var PASTE = false;
    function wirePaste() {
        var b = $('gk_pastebox'), ta = $('gk_text'), fi = b.querySelector('input[type=file]'), t = 0;
        ['input', 'change'].forEach(function (n) { b.addEventListener(n, function (e) { e.stopPropagation(); if (e.target === ta && n === 'input') { ANS = {}; preview(); } else if (e.target.getAttribute('data-ask') && n === 'change') { ANS[e.target.getAttribute('data-ask')] = e.target.value; if (e.target.getAttribute('data-ask') === 'pick') delete ANS.h2s; preview(); var q = b.querySelector('[data-ask="' + t + '"]'); if (q) q.focus(); } else if (e.target === fi && n === 'change') { file(fi.files && fi.files[0]); fi.value = ''; } }); });
        function file(f) { var o = $('gk_read'), say = function (x) { o.parentNode.classList.remove('is-one'); o.innerHTML = '<p style="color:var(--red)">✗ ' + x + '</p>'; }; if (!f) return; if (/\.(xlsx?|ods|pdf|docx?)$/i.test(f.name)) { say('Only text files (.csv, .txt) are read here. In a workbook or a PDF mark the table, copy it and paste it here.'); return; } if (f.size > 1048576) { say('This file is larger than 1 MB: it is no analysis.'); return; } var R = new G.FileReader(); R.onload = function () { ta.value = String(R.result || ''); ANS = {}; preview(); }; R.onerror = function () { say('The file cannot be read.'); }; R.readAsText(f); }
        b.addEventListener('click', function (e) { var a = e.target.closest ? e.target.closest('[data-gk]') : null; a = a && a.getAttribute('data-gk'); if (a === 'x') shutPaste(); else if (a === 'file') fi.click(); else if (a === 'go' && READ && READ.ok) { var r = READ; shutPaste(); $('gk_text').value = ''; take(r); } });
        b.addEventListener('pointerdown', function (e) { if (e.target === b) shutPaste(); });
        b.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shutPaste(); return; } if (e.key !== 'Tab') return; var a = [].filter.call(b.querySelectorAll('textarea,button,select'), function (x) { return !x.disabled && x.getClientRects().length; }), n = a.indexOf(D.activeElement); if (a.length && n === (e.shiftKey ? 0 : a.length - 1)) { e.preventDefault(); a[e.shiftKey ? a.length - 1 : 0].focus(); } });
    }

    // ── the page ─────────────────────────────────────────────────────
    function tab() { var F = kit() && kit().get('gaspvt'); return F && F.panes ? F.panes.id() : 'gravity'; }
    function tools() {                                // Paste is the main button while the table is empty; Set to 100 % only when it has something to do
        var on = tab() === 'comp', s = C.sumState(fields().x), a = $('gk_paste'), b = $('gk_full'); if (a) { a.hidden = !on; a.classList.toggle('wts-b--main', s.st === 'empty'); } if (b) b.hidden = !on || s.st === 'empty' || s.st === 'ok';
    }
    // what may stand in a report: the composition once there is one, the conversion once it was used
    function count(F) {
        var c = !!C.get(), m = $('gm_on').value === '1', P = G.WTS_gridPaste, l = function (t) { return F.root.querySelectorAll('.wts-in>[data-wts-pane="' + t + '"]'); }; if (!P) return; P.example(l('comp'), !c); P.example(l('mass'), !m); P.example([$('gm_res')], !m); P.example([$('gk_res')], !c);
    }
    function run(F, force) {                          // a tab nobody opened and nobody used costs nothing
        var t = tab(); if (force || t === 'comp' || C.get()) { conditions(); G.calcGasComp(); } if (force || t === 'mass' || $('gm_on').value === '1') { source(); G.calcGasMass(); } F.after();
    }
    function conditions() { var w = U(); [['gk_p', 'gp_p', 1000, 10000], ['gk_t', 'gp_t', 100, 400]].forEach(function (x) { if (stored(x[0]) !== '') return; var v = val(x[1]), e = $(x[0]); if (!fin(v) || v > x[3]) v = x[2]; if (!(w && w.applyCanonical && w.applyCanonical(e, v) !== null)) e.value = String(v); }); }
    function source() {                               // until somebody uses the tab: the composition when there is one, and in Metric a rate in Sm³
        if ($('gm_on').value === '1') return; $('gm_src').value = C.get() ? 'comp' : 'grav'; var m = metric(), q = $('gm_q'); if (m && $('gm_u').value === 'MMscf/d' && q.value === '5') { $('gm_u').value = 'Sm³/d'; q.value = '140000'; } else if (!m && $('gm_u').value === 'Sm³/d' && q.value === '140000') { $('gm_u').value = 'MMscf/d'; q.value = '5'; }
    }
    function answers(F) {
        var t = F.panes ? F.panes.id() : 'gravity', a = function (l, v, title, st, w) { return { label: l, value: v, title: title || l, st: st || null, at: w || null }; };
        if (t === 'comp') { var r = LAST && LAST.M ? LAST : null, h = r && r.hyd; return [a('Gravity', r ? num(r.G, 4) : '—', 'Gravity of the ideal gas, air = 1'), a('Molar mass', r ? num(r.M, 2) : '—'), a('Z', r && r.z ? num(r.z, 4) : '—', 'Z from the composition at the pressure and temperature'), a('Net heat', r && r.lfl ? u(r.atBase.lhv, 'heatingValue', metric() ? 1 : 0, 'Btu/scf') : '—', 'Net heating value of the ideal gas'), a('LFL', r && r.lfl ? num(r.lfl, 2) + ' %' : '—', 'Lower flammable limit in air, vol %'),
            a('Hydrate', h && h.h.ok ? h.h.t_F == null ? 'below ' + u(32, 'temperature', 0, '°F') : u(h.h.t_F, 'temperature', 1, '°F') : '—', 'Hydrates form at this temperature, from the composition, at the pressure entered', h && h.d > 1 ? 'warn' : null)].concat(LAST && LAST.sumState && /far|refused/.test(LAST.sumState.st) ? [a('Sum', num(LAST.sum, 2) + ' %', 'Sum of the analysis as entered', LAST.sumState.st === 'far' ? 'warn' : 'bad', '#gk_sum')] : []); }
        if (t === 'mass') { var m = MLAST, v = function (n) { var x = m && m.rows.filter(function (y) { return y.unit === n; })[0]; return x ? sig(x.value, x.value >= 1e4 ? 5 : 4) : '—'; }, w = function (n) { return function () { return [].filter.call($('gm_res').querySelectorAll('td:first-child'), function (z) { return z.textContent === n; })[0].parentNode; }; }; return (metric() ? ['kg/h', 't/d', 'kmol/h', 'Sm³/d', 'MMscf/d'] : ['lb/h', 'kg/h', 't/d', 'lbmol/h', 'MMscf/d']).map(function (n) { return a(n, v(n), 'The rate in ' + n, null, m ? w(n) : null); }); }
        return [['Z', 'Z, Dranchuk'], ['Density', 'Gas density'], ['Viscosity', 'Viscosity (Lee'], ['Bg', 'Bg']].map(function (x) { return a(x[0], F.val(x[1]).replace(' rm³/Sm³', ' m³/m³'), x[0] === 'Bg' ? 'Bg: gas at the point per gas at standard conditions' : x[0]); });
    }
    function gasTab() { if (G.WTS_panes) G.WTS_panes.open('prv', 'gas'); }
    // the page is opened and its own row of Take from is pressed: viscosity, k and Z need the pressure and temperature that stand there
    function sends() { var w = function () { return C.take() ? null : why(); }, S = function (to, l, h, row) { return { to: to, label: l, hint: h, why: w, row: row || to + '_comp', open: to === 'prv' ? gasTab : null }; };
        return [S('aga3', 'AGA-3 Gas Metering', 'gravity, CO2, H2S, N2, viscosity, k'), S('oilgas', 'Oil & Gas Rate', 'gravity'), S('flare', 'Flare Simulation', 'molar mass, net heating value'), S('gascloud', 'Flammable Gas Cloud', 'the analysis', 'gascloud_gascomp'), S('flareghg', 'Flare Emissions', 'the analysis'), S('prv', 'Relief valve, gas', 'molar mass, k, Z'), S('h2sroe', 'H2S Safety', 'H2S'), S('hydrate', 'Hydrate Management', 'gravity, hydrate curve'), S('cheminj', 'Chemical Injection', 'gravity, CO2, H2S, N2, hydrate curve')]; }
    function table(T) {
        var im = ['', 0, 100, 'mol %', { blank: true }], G1 = 'gravity';
        T.left.forEach(function (x) { x.tab = G1; }); T.right = { gravity: T.right['*'], comp: ['At pressure', 'Hydrate', 'Burning', 'This gas', { box: 'Z against', wide: true }, { box: 'Components', wide: true }, 'Not worked'], mass: ['The same gas', 'Gas and basis', 'Not worked'] };
        T.tabs = [{ id: G1, label: 'Gravity', title: 'Z and the other properties from the gravity and CO2, H2S, N2', help: 'gaspvt' }, { id: 'comp', label: 'Composition', title: 'The analysis of a laboratory: properties, heating value, hydrates', help: 'comp' }, { id: 'mass', label: 'Mass and volume', title: 'A gas rate in all units: volume, mass, moles', help: 'mass' }];
        T.res = T.res.concat(['gk_res', 'gm_res']); T.width = '356px'; T.answers = answers;
        T.left = T.left.concat([{ tab: 'comp', head: 'Hydrocarbons, mol %', cols: 2, ids: HC.map(function (k) { return 'gk_' + k; }).concat(['gk_m7', 'gk_sg7']) }, { tab: 'comp', head: 'Other gases, mol %', cols: 2, ids: ELSE.map(function (k) { return 'gk_' + k; }) }, { tab: 'comp', el: '#gk_sum' }, { tab: 'comp', head: 'Conditions', cols: 2, ids: ['gk_p', 'gk_t'] }, { tab: 'comp', fold: 'Sample', key: 'sample', ids: ['gk_name', 'gk_date'], mark: [] },
            { tab: 'mass', head: 'Rate', ids: ['gm_q'] }, { tab: 'mass', head: 'Gas', ids: ['gm_src', 'gm_sg', 'gm_vol'] }]);
        KEYS.forEach(function (k) { T.short['gk_' + k] = LABEL[k].replace(/ (C\d\+?|[in]C\d)$/, ''); T.rules['gk_' + k] = [LABEL[k]].concat(im.slice(1)); }); Object.assign(T.short, { gk_c7: 'C7+', gk_m7: 'C7+ g/mol', gk_sg7: 'C7+ gravity', gk_n2: 'Nitrogen', gk_h2: 'Hydrogen', gk_o2: 'Oxygen', gk_h2o: 'Water', gk_p: 'Pressure', gk_date: 'Date', gm_vol: 'Volume means' });
        Object.assign(T.rules, { gk_m7: ['C7+ molar mass', 95, 400, 'g/mol', { blank: true }], gk_sg7: ['C7+ liquid gravity', 0.65, 1, '', { blank: true }], gk_p: ['Pressure', 0, 10000, 'psia', { above: true }], gk_t: ['Temperature', -40, 400, '°F'], gm_q: ['Rate', 0, 1e12, ''], gm_sg: ['Gas gravity', 0.55, 3, ''] });
        T.gate = [{ ids: ['gk_m7', 'gk_sg7'], on: function () { return val('gk_c7') > 0; }, why: 'Counts only with C7+' }, { ids: ['gk_p', 'gk_t'], on: function () { return C.sum(fields().x) > 0; }, why: 'Counts once there is a composition' }, { ids: ['gm_sg'], on: function () { return $('gm_src').value === 'grav'; }, why: 'Counts only when the gas is taken from its gravity' }];
        T.tables = [{ box: 'Components', cols: [0, 1, 3, 5] }];
        T.bar = { id: 'gp', tools: [{ id: 'gk_paste', label: 'Paste analysis…', brief: 'Paste', title: 'Reads the table of a laboratory or of a chromatograph', run: openPaste }, { id: 'gk_full', label: 'Set to 100 %', title: 'Spreads the rest over all components', run: function () { var f = C.full(fields().x), v = {}, s = C.sum(fields().x); Object.keys(f).forEach(function (k) { v['gk_' + k] = String(f[k]); }); write('Set to 100 %. It added up to ' + num(s, 2) + '.', v); } }],
            take: { comp: MAP.gaspvt, flareghg: { label: 'Flare Emissions', hint: 'its gas composition', why: 'Nothing entered there yet', get: function () { var f = kit().saved('flareghg'); return f.fe_c1 == null ? null : f; }, map: (function () { var o = {}; ['c1', 'c2', 'c3', 'ic4', 'nc4', 'ic5', 'nc5', 'c6', 'c7', 'n2', 'co2', 'h2s'].forEach(function (k) { o['gk_' + k] = 'fe_' + k; }); return o; })(), done: function (n) { if (n > 0) keep('flareghg'); } },
                oilgas: { label: 'Oil & Gas Rate', hint: 'gas rate', why: 'No rate worked out there yet', get: function () { var s = G.WTS_state && G.WTS_state.oilgas; return s && s.gas_mscfd != null ? s : null; }, map: { gm_q: function (g) { return g.gas_mscfd / 1000; }, gm_u: function () { return 'MMscf/d'; } } }, sheet: { gm_q: 'gas', gm_u: function (g) { return g.gas == null ? null : 'MMscf/d'; } }, sim: { gm_q: 'gas', gm_u: function (g) { return g.gas == null ? null : 'MMscf/d'; } } },
            takeFor: function (l) { var t = tab(), ok = { gravity: ['comp'], comp: ['flareghg'], mass: ['oilgas', 'sheet', 'sim'] }[t]; return l.filter(function (r) { return ok.indexOf(String(r.id).replace(/^gaspvt_/, '')) >= 0; }); },
            send: function () { var t = tab(); return t === 'mass' ? [{ to: 'prv', label: 'Relief valve, gas', hint: 'mass flow to relieve', open: gasTab, why: function () { return MLAST ? null : 'No result yet'; }, map: { pg_w: function () { return MLAST ? Number(MLAST.lbh.toPrecision(6)) : null; } } }] : sends(); },
            more: function () { var t = tab(), m = t === 'mass'; return [{ label: 'Copy the table', hint: m ? 'the rate in all units' : 'components, mol %, wt %', why: (m ? MLAST : LAST && LAST.M) ? null : 'No result yet', run: function () { kit().copyTable($(m ? 'gm_res' : 'gk_res').querySelector('table'), 'The table is on the clipboard'); } }].concat(m ? [] : [{ label: 'Clear the composition', why: C.get() ? null : 'There is none', run: function () { var F = kit().get('gaspvt'), v = {}; F.tab('comp'); OWN.forEach(function (i) { v[i] = ''; }); write('The composition is cleared.', v); } }]); } };
        T.onTab = function (t, F) { if (!F || !F.panes || !F.say) return; run(F); tools(); };
        return T;
    }
    function mounted(F) {
        // the box and the mark are no fields of the form: they come after it
        css(); if (!F) return; F.root.insertAdjacentHTML('beforeend', '<div class="rp-skip" style="display:none"><input type="text" id="gm_on" value="" aria-hidden="true" tabindex="-1"></div>' + pasteBox()); fill(); conditions(); wirePaste(); var w = U(); if (w && w.tagInput) { IDS.forEach(function (i) { w.tagInput(i, 'percent'); }); w.tagInput('gk_p', 'pressureA'); w.tagInput('gk_t', 'temperature'); }
        ['gk_c1', 'gk_n2'].forEach(function (i) { $(i).closest('.fg').classList.add('gk-tb'); });      // two columns, the unit stands in the heading
        $('gm_u').setAttribute('aria-label', 'Unit of the rate'); $('gm_q').title = 'The unit is chosen beside it';
        F.root.addEventListener('change', function (e) {
            var i = e.target && e.target.id || ''; if (!/^g[km]_/.test(i) || e.target.closest('.rp-skip')) return;
            if (BOOT) return; if (/^gm_/.test(i)) { $('gm_on').value = '1'; G.calcGasMass(); }
            else { if (OWN.indexOf(i) >= 0) keep(PASTE ? 'paste' : 'typed'); G.calcGasComp(); if ($('gm_on').value === '1' || tab() === 'mass') G.calcGasMass(); }
            count(F); F.after();
        });
        [['gk_res', 'comp'], ['gm_res', 'mass'], ['gp_res', 'gravity']].forEach(function (x) { $(x[0]).setAttribute('data-wts-pane', x[1]); }); if (F.panes) F.panes.refresh(); tools();
    }
    function css() { if (!D || !D.head || $('wts_gk_css')) return; var s = D.createElement('style'); s.id = 'wts_gk_css'; s.textContent = CSS; D.head.appendChild(s); }

        if (D && D.addEventListener) {
        D.addEventListener('h2oil:pagechange', function () { BOOT = false; offer(); var F = kit() && kit().get('gaspvt'); if (!F || !$('gk_res')) return; run(F); count(F); F.after(); });
        D.addEventListener('wts:gascomp-changed', function () {
            var F = kit() && kit().get('gaspvt'), n = Object.keys(used()); if (F && $('gk_res') && !SELF) { fill(); run(F); count(F); F.after(); }
            if (G.WTS_shell && G.WTS_shell.markStale) G.WTS_shell.markStale(n.filter(function (r) { return !(kit() && kit().get(r)); }), 'the gas composition was changed after these values were taken');
        });
        ['wts:unit-system-changed', 'wts:base-conditions-changed', 'wts:gas-basis-changed'].forEach(function (n) { D.addEventListener(n, function () { var F = kit() && kit().get('gaspvt'); if (F && $('gk_res')) run(F); }); });
    }
    G.WTS_gascompUi = { html: html, table: table, mounted: mounted, MAP: MAP, warmer: warmer, typed: typed, judged: judged, sourLine: sourLine, gravityNote: gravityNote, taken: taken, why: why, used: used, relief: relief, _open: openPaste, _last: function () { return { comp: LAST, mass: MLAST }; } };
})();
